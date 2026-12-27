import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { KullaniciHatasi } from '../src/ayar.js'
import { fiyatBul, fiyatliSatirlar } from '../src/denetim.js'
import { hafizaAc } from '../src/hafiza.js'
import { TURLER, uygulamaAc } from '../src/server.js'

async function ac(t, oz = {}) {
  const s = uygulamaAc({ ornek: true, claude: false, hafiza: hafizaAc(join(mkdtempSync(join(tmpdir(), 'neyesem-')), 'h.json')), ...oz })
  await new Promise((r) => s.listen(0, '127.0.0.1', r))
  t.after(() => s.close())
  const kok = `http://127.0.0.1:${s.address().port}`
  const al = async (yol, govde) => { const y = await fetch(kok + yol, govde && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(govde) }); return { kod: y.status, ...(await y.json()) } }
  return { kok, al, port: s.address().port }
}

test('Anahtarsız örnek: liste, yemek seçimi, menü fiyatı ve hazır soru çalışır', async (t) => {
  const { kok, al } = await ac(t)
  const d = await al('/api/durum')
  assert.ok(d.kayitli && d.sorular.length)
  const l = await (await fetch(kok + '/api/mekanlar?tur=pide')).json()
  assert.ok(l.length && l.every((m) => m.baglanti && !('menu' in m)))
  const { oneriler } = await al('/api/yemekler', { idler: l.map((m) => m.id) })
  assert.equal(oneriler.length, l.length)
  assert.ok(oneriler.every((o) => o.yemek))
  const o = oneriler.find((o) => o.mekan_id === 'ornek-6')
  assert.equal((await al(`/api/menu?id=ornek-6&yemek=${encodeURIComponent(o.yemek)}`)).yemekFiyati.fiyat, '110 TL')
  for (const soru of d.sorular) { const y = await al('/api/sor', { soru }); assert.ok(y.kayitli && y.oneriler.length && y.oneriler.every((o) => o.yemek), soru) }
  assert.match((await al('/api/sor', { soru: 'başka bir şey' })).hata, /hazır sorular/)
})

test('Beğenilmeyen yemek yeniden önerilirse uyarı çıkar', async (t) => {
  const { al } = await ac(t)
  await al('/api/mekanlar?tur=pide')
  const { oneriler: [o] } = await al('/api/yemekler', { idler: ['ornek-6'] })
  await al('/api/hafiza', { is: 'mekan', id: 'ornek-6', ad: o.ad, durum: 'gittim', yemek: o.yemek, begendi: false })
  assert.equal((await al('/api/yemekler', { idler: ['ornek-6'] })).oneriler[0].begenilmedi, true)
  assert.equal((await al('/api/hafiza', { is: 'mekan', ad: 'x', durum: 'baska' })).kod, 400)
})

test('Başka siteden gelen istek ve yol dışına çıkma reddedilir', async (t) => {
  const { kok, port } = await ac(t)
  const kod = await new Promise((r) => request({ port, host: '127.0.0.1', path: '/api/durum', headers: { Host: 'kotu.example.com' } }, (y) => { y.resume(); r(y.statusCode) }).end())
  assert.equal(kod, 403)
  assert.equal((await fetch(kok + '/api/hafiza', { method: 'POST', body: '{}' })).status, 415)
  for (const y of ['/../.env', '/%2e%2e/.env', '/data/private/hafiza.json']) assert.equal((await fetch(kok + y)).status, 404)
})

test('Hatalı arama saklanmaz, yeniden denenebilir', async (t) => {
  let n = 0
  const kaynak = { bilinen: new Map(), yaricapKm: 5, ara: async () => { if (++n === 1) throw new KullaniciHatasi('sınır doldu'); return [{ id: 'a', ad: 'A', km: 1 }] } }
  const { kok, al } = await ac(t, { ornek: false, kaynak })
  assert.equal((await al('/api/mekanlar?tur=kebap')).hata, 'sınır doldu')
  assert.equal((await (await fetch(kok + '/api/mekanlar?tur=kebap')).json()).length, 1)
  assert.match((await al('/api/sor', { soru: 'x' })).hata, /ANTHROPIC_API_KEY/)
})

test('Fiyat yalnızca aynı adlı satırdan okunur', () => {
  const m = (metin) => ({ sayfalar: [{ kaynak: 'k', metin }] })
  assert.equal(fiyatBul(m('Şöbiyet (porsiyon) 280 TL'), 'şöbiyet').fiyat, '280 TL')
  assert.equal(fiyatBul(m('Kumru\n210 TL'), 'kumru').fiyat, '210 TL')
  assert.equal(fiyatBul(m('Kaşarlı Köfte 350 TL'), 'köfte'), null)
  assert.equal(fiyatBul(m('Köfte\nKaşarlı Köfte 350 TL'), 'köfte'), null)
  assert.equal(fiyatBul(m('Döner 200 TL 350 TL'), 'döner'), null)
})

test('Tür kimlikleri tekildir ve örnekte çiğköfte köfteciyle karışmaz', async (t) => {
  assert.equal(new Set(TURLER.map((t) => t.id)).size, TURLER.length)
  assert.ok(TURLER.every((t) => /^[a-z-]+$/.test(t.id)))
  const { kok } = await ac(t), al = async (tur) => (await (await fetch(kok + '/api/mekanlar?tur=' + tur)).json()).map((m) => m.id)
  assert.deepEqual(await al('cigkofte'), [])
  assert.ok((await al('kunefe')).includes('ornek-14'))
})

test('Bütçeyle menü: yalnızca parası yeten yemekler, pahalıdan ucuza', async (t) => {
  const { al } = await ac(t)
  await al('/api/mekanlar?tur=kebap')
  const y = await al('/api/menu?id=ornek-1&butce=400')
  assert.deepEqual(y.satirlar.slice(0, 2), ['Adana Dürüm 340 TL', 'Ciğer Dürüm 330 TL'])
  assert.ok(!y.satirlar.some((s) => s.includes('620')))
  assert.deepEqual(fiyatliSatirlar({ sayfalar: [{ metin: 'Kumru\n210 TL\n99 TL\nÇay 20 TL\nPide 100 TL 150 TL' }] }), [{ yazi: 'Kumru 210 TL', tutar: 210 }, { yazi: 'Çay 20 TL', tutar: 20 }])
})
