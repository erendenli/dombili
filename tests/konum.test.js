import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { TURKIYE } from '../public/harita.js'
import { ILCELER } from '../public/ilceler.js'
import { konumOku, konumYaz } from '../src/ayar.js'
import { kaynakAc } from '../src/kaynak.js'
import { TURLER, uygulamaAc } from '../src/server.js'

const merkez = (il, ilce) => { const [ad, enlem, boylam] = TURKIYE.iller.find((i) => i.ad === il).ilceler.find((c) => c[0] === ilce); return { ad, enlem, boylam } }

test('Haritada 81 il ve 973 ilçe var; her ilçenin sınırı ve Türkiye içinde bir arama merkezi var', () => {
  assert.equal(TURKIYE.iller.length, 81)
  assert.equal(TURKIYE.iller.reduce((t, i) => t + i.ilceler.length, 0), 973)
  for (const i of TURKIYE.iller) {
    assert.ok(i.d && i.bolge, i.ad)
    assert.deepEqual(i.ilceler.map((c) => c[0]).sort(), ILCELER[i.ad].ilceler.map((c) => c.ad).sort())
    assert.equal(new Set(i.ilceler.map((c) => c[0])).size, i.ilceler.length, i.ad)
    // Adın yazılacağı yer bulunmuş olmalı; bulunamazsa ad köşeye düşer.
    for (const c of [i, ...ILCELER[i.ad].ilceler]) assert.ok(c.d && c.en > 0 && c.x > 0 && c.y > 0, `${i.ad}/${c.ad}`)
    for (const [ad, e, b] of i.ilceler) assert.ok(e > 35.8 && e < 42.2 && b > 25.6 && b < 44.9, `${i.ad}/${ad}`)
  }
})

test('Örnek mekânlar her ilçede aynı uzaklıkta', async () => {
  const uzak = async (il, ilce) => { const k = kaynakAc({ ornek: true, konum: merkez(il, ilce) }); return (await k.ara(TURLER.map((t) => t.aranan))).map((m) => [m.id, m.km]) }
  assert.deepEqual(await uzak('İstanbul', 'Kadıköy'), await uzak('Bursa', 'Nilüfer'))
})

test('Semt adayları adresiyle gelir, konum yuvarlanır, arama yeni konumdan yapılır', async () => {
  const istenen = []
  const k = kaynakAc({ konum: null, istek: async (a, konum) => { istenen.push([a, konum]); return { summary: '**Uydurma Meydan** [0] (4.5★ (9) · Örnek Mah., 34000 Uydurma/İstanbul) , meydandır.', places: [{ id: 'x', location: { latitude: 41.01234, longitude: 29.09876 }, googleMapsLinks: {} }] } } })
  await assert.rejects(k.ara(['pide']), /konum seçin/)
  const [a] = await k.konumBul('Uydurma Meydan', 'İstanbul')
  assert.deepEqual(a, { ad: 'Uydurma Meydan', adres: 'Örnek Mah., 34000 Uydurma/İstanbul', enlem: 41.01, boylam: 29.1 })
  k.konumDegistir(a); await k.ara(['pide'])
  assert.deepEqual(istenen, [['Uydurma Meydan, İstanbul, Türkiye', null], ['pide', { ad: 'Uydurma Meydan', enlem: 41.01, boylam: 29.1 }]])
})

test('Seçilen konum saklanır; geçersiz konum reddedilir, konum değişince liste yenilenir', async (t) => {
  const dosya = join(mkdtempSync(join(tmpdir(), 'neyesem-')), 'k.json')
  konumYaz({ ad: 'Kadıköy', enlem: 40.98765, boylam: 29.03 }, dosya)
  assert.deepEqual(konumOku(dosya), { ad: 'Kadıköy', enlem: 40.99, boylam: 29.03 })
  writeFileSync(dosya, 'bozuk'); assert.doesNotThrow(() => konumOku(dosya))
  let n = 0
  const kaynak = kaynakAc({ konum: null, istek: async () => { n++; return { summary: '**A** [0] (4★ (10)) x', places: [{ id: 'a', location: { latitude: 41, longitude: 29 }, googleMapsLinks: {} }] } } })
  const s = uygulamaAc({ ornek: false, claude: false, kaynak }); await new Promise((r) => s.listen(0, '127.0.0.1', r)); t.after(() => s.close())
  const kok = `http://127.0.0.1:${s.address().port}/api/`, sec = (g) => fetch(kok + 'konum', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(g) })
  const km = async () => (await (await fetch(kok + 'mekanlar?tur=kebap')).json())[0]?.km
  assert.equal((await sec({ ad: 'x', enlem: 'a' })).status, 400)
  await sec({ ad: 'Bir', enlem: 41, boylam: 29 }); assert.equal(await km(), 0); assert.equal(await km(), 0); assert.equal(n, 1)
  await sec({ ad: 'İki', enlem: 41.01, boylam: 29 }); assert.equal(await km(), 1.1)
})

test('Aynı yer ve tür ikinci kez Google\'a sorulmaz, hata saklanmaz', async () => {
  let n = 0
  const k = kaynakAc({ konum: { ad: 'A', enlem: 41, boylam: 29 }, istek: async () => { if (++n === 1) throw new Error('x'); return { summary: '**A** [0] (4★ (10)) x', places: [{ id: 'a', location: { latitude: 41, longitude: 29 }, googleMapsLinks: {} }] } } })
  await assert.rejects(k.ara(['pide']))
  await k.ara(['pide']); k.konumDegistir({ ad: 'B', enlem: 41.02, boylam: 29 }); await k.ara(['pide']); k.konumDegistir({ ad: 'A', enlem: 41, boylam: 29 })
  assert.equal((await k.ara(['pide'])).length, 1); assert.equal(n, 3); assert.ok(k.bilinen.has('a'))
})
