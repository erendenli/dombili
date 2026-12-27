import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { yaklasik } from '../src/ayar.js'
import { onerileriDenetle, metinDogru } from '../src/denetim.js'
import { hafizaAc } from '../src/hafiza.js'
import { kaynakAc, yanitiAyir } from '../src/kaynak.js'
import { htmlMetni, menuBul } from '../src/menu.js'
import { geciyor, tutarlar } from '../src/metin.js'

const konum = { enlem: 39, boylam: 35 }
const yer = (id, enlem = 39.01, boylam = 35) => ({ id, location: { latitude: enlem, longitude: boylam }, googleMapsLinks: { placeUrl: 'https://example.com/' + id } })

test('Google özeti mekânlara ayrılır, adresteki parantez karıştırmaz', () => {
  const m = yanitiAyir({
    summary: '**Uydurma A** [0] (4.7★ (1,168) · Örnek Mah. (Eski Çarşı) No:1 · TRY_400-600 · https://example.com/ · Mon: 10AM) , döneriyle (yaprak) bilinir.\n\n**Uydurma ( B ) Salonu** [1] (4.5★ (89) · TRY_2000+) Balıkçıdır.',
    places: [yer('a'), yer('b')],
  }, konum)
  assert.deepEqual(m.map((x) => [x.ad, x.puan, x.puanlayan, x.kisiBasi, x.site]), [['Uydurma A', 4.7, 1168, '400–600 TL', 'https://example.com/'], ['Uydurma ( B ) Salonu', 4.5, 89, '2000+ TL', null]])
  assert.equal(m[0].aciklama, 'döneriyle (yaprak) bilinir.')
  assert.equal(m[0].km, 1.1)
})

test('Boş yanıt bir kez yinelenir, uzaktaki elenir, tekrarlar birleşir', async () => {
  let sayi = 0
  const k = kaynakAc({ konum, istek: async () => ++sayi === 1 ? {} : { summary: '**A** [0] (4★ (10)) x\n**Uzak** [1] (5★ (999)) y\n**A** [2] (4★ (10)) daha uzun açıklama', places: [yer('a'), yer('u', 40), yer('a')] } })
  const m = await k.ara(['kebapçı'])
  assert.equal(sayi, 2)
  assert.deepEqual(m.map((x) => [x.id, x.aciklama]), [['a', 'daha uzun açıklama']])
})

test('Bir arama hata verirse ötekiler kalır, hepsi hata verirse hata iletilir', async () => {
  const istek = async (a) => { if (a === 'bozuk') throw new Error('olmadı'); return { summary: '**A** [0] (4★ (10)) x', places: [yer('a')] } }
  assert.equal((await kaynakAc({ konum, istek }).ara(['bozuk', 'pide'])).length, 1)
  await assert.rejects(kaynakAc({ konum, istek }).ara(['bozuk']), /olmadı/)
})

test('Çok puanlanan mekân, 6 kişinin 5 verdiği mekândan önce gelir', async () => {
  const m = await kaynakAc({ ornek: true }).ara(['döner'])
  assert.deepEqual(m.map((x) => x.id), ['ornek-4', 'ornek-5'])
})

test('Konum yuvarlanır', () => assert.deepEqual(yaklasik({ enlem: 39.123456, boylam: 35.98765 }), { enlem: 39.12, boylam: 35.99 }))

test('Yemek adı ekli hâliyle bulunur, kelime ortasında bulunmaz', () => {
  assert.ok(geciyor('Dönerin lezzeti İYİ', 'döner'))
  assert.ok(!geciyor('lapide var', 'pide'))
  assert.ok(geciyor('Adana kebabını övüyorlar', 'Adana kebap'))
  assert.deepEqual(tutarlar('Döner 750.00 TL, ₺1.250,50 ve 90 lira'), ['750', '1250', '90'])
})

const bilinen = new Map([['a', { id: 'a', ad: 'A', puan: 4.5, puanlayan: 100, km: 1, kisiBasi: '400–900 TL', baglanti: 'https://example.com/a', aciklama: 'Kebapçıdır. Ziyaretçiler patlıcan kebabını övmektedir. Menüde Lahmacun yer alır. Bazı ziyaretçiler ciğer dürümü kuru bulmaktadır.', menu: { sayfalar: [{ kaynak: 'https://example.com/a/menu', metin: 'Patlıcan Kebabı\n620 TL\nLahmacun 120 TL' }] } }]])
const o = (x) => ({ mekan_id: 'a', yemek: 'Lahmacun', dayanak: 'one_cikan', alinti: 'Menüde Lahmacun yer alır', sikayet: null, fiyat: null, neden: null, ...x })

test('Denetim: kaynakta olmayan yemek, alıntı, mekân ve fiyat geçmez', () => {
  const y = (x) => onerileriDenetle([o(x)], bilinen)
  assert.equal(y({}).gecen[0].yemek, 'Lahmacun')
  assert.equal(y({ yemek: 'Künefe' }).gecen[0].yemek, null)
  assert.equal(y({ yemek: 'Künefe', alinti: 'Künefe çok övülüyor' }).gecen[0].yemek, null)
  assert.equal(y({ mekan_id: 'yok' }).gecen.length, 0)
  assert.equal(y({ fiyat: '120 TL' }).gecen[0].fiyat, '120 TL')
  assert.equal(y({ fiyat: '620 TL' }).gecen[0].fiyat, null)
  assert.equal(y({ yemek: 'patlıcan keba', alinti: 'patlıcan kebabını övmektedir', dayanak: 'yorum', fiyat: '620 TL' }).gecen[0].fiyat, '620 TL')
})

test('Denetim: şikâyet edilen yemek önerilmez, övgü iddiası kaynağa bakar', () => {
  const s = onerileriDenetle([o({ yemek: 'ciğer dürüm', alinti: 'ciğer dürümü kuru', sikayet: 'ciğer dürümü kuru bulmaktadır' })], bilinen)
  assert.equal(s.gecen[0].yemek, null)
  assert.equal(s.elenen.length, 1)
  assert.equal(onerileriDenetle([o({ dayanak: 'yorum' })], bilinen).gecen[0].dayanak, 'one_cikan')
  assert.equal(onerileriDenetle([o({ sikayet: 'servis çok yavaş' })], bilinen).gecen[0].sikayet, null)
  assert.ok(metinDogru('Lahmacun 120 TL', bilinen))
  assert.ok(!metinDogru('Lahmacun 95 TL', bilinen))
})

test('Hafıza kaydeder, günceller; bozuk dosyanın üzerine yazmaz', () => {
  const dosya = join(mkdtempSync(join(tmpdir(), 'neyesem-')), 'alt', 'hafiza.json')
  const h = hafizaAc(dosya)
  h.mekanKaydet({ ad: 'Uydurma A', durum: 'gitmek_istiyorum' })
  h.mekanKaydet({ id: 'a', ad: 'UYDURMA A', durum: 'gittim', yemek: 'Pide', begendi: false })
  h.tercihEkle('acı yemiyor'); h.tercihEkle('Acı yemiyor')
  const v = hafizaAc(dosya).oku()
  assert.equal(v.mekanlar.length, 1)
  assert.equal(v.tercihler.length, 1)
  assert.match(hafizaAc(dosya).ozet(), /Gitti: Uydurma A: Pide \(beğenmedi\)/)
  writeFileSync(dosya, '{bozuk')
  assert.throws(() => hafizaAc(dosya), /okunamadı/)
  assert.equal(readFileSync(dosya, 'utf8'), '{bozuk')
})

test('Menü: fiyatlı sayfa seçilir, yerel ağ adresine gidilmez, robots kuralına uyulur', async (t) => {
  const istenen = []
  const html = (s) => new Response(s, { headers: { 'content-type': 'text/html' } })
  t.mock.method(globalThis, 'fetch', async (u) => {
    u = String(u); istenen.push(u)
    if (u.endsWith('/robots.txt')) return new Response('User-agent: *\nDisallow: /gizli')
    if (u.endsWith('/menu')) return html('<li>D&ouml;ner <b>750 TL</b></li><script>1 TL</script>')
    if (/tatli-cesitleri\/?$/.test(u)) return html('<p>Künefe 210 TL</p>')
    if (u.endsWith('nerede-yenir')) return html('Güzel yemek yazısı')
    return html('<a href="/tatli-cesitleri">Tatlılar</a><a href="/tatli-cesitleri/">Tatlılar</a><a href="/en-iyi-yemek-nerede-yenir">Yazı</a><a href="/menu">Menü</a><a href="https://www.lokanta.example.com/menu">Menü</a><a href="/gizli/fiyat">Fiyat</a><a href="https://baska.example.org/menu">Menü</a>')
  })
  const m = await menuBul('https://lokanta.example.com/')
  assert.deepEqual(m, { fiyatVar: true, sayfalar: [{ kaynak: 'https://lokanta.example.com/tatli-cesitleri/', metin: 'Künefe 210 TL' }, { kaynak: 'https://lokanta.example.com/menu', metin: 'Döner 750 TL' }] })
  assert.ok(!istenen.some((u) => /gizli|baska/.test(u)))
  t.mock.method(globalThis, 'fetch', async (u) => String(u).endsWith('nerede-yenir') ? html('Güzel yemek yazısı') : html('<a href="/en-iyi-yemek-nerede-yenir">Yazı</a>'))
  assert.equal(await menuBul('https://lokanta.example.com/'), null)
  t.mock.method(globalThis, 'fetch', async (u) => { istenen.push(String(u)); return html('x') })
  istenen.length = 0
  for (const u of ['http://127.0.0.1/', 'http://localhost/', 'http://[::1]/', 'file:///c:/x']) assert.equal(await menuBul(u), null)
  assert.ok(istenen.every((u) => u.endsWith('robots.txt')))
  assert.equal(htmlMetni('a&#304;<br>b'), 'aİ\nb')
})
