// Yemek seçimini doğru yanıtlarla karşılaştırır.
//   npm run eval              kayıtlı yanıtları puanlar (anahtar gerekmez)
//   npm run eval -- --canli   yanıtları Claude'dan yeniden alır, kaydeder ve puanlar
//   node eval/olc.js --istem <klasör>   modele giden istemleri dosyaya yazar
import { readFileSync, writeFileSync } from 'node:fs'
import { z } from 'zod'
import { YEMEK_SISTEMI, Yemekler, ajanAc, yemekSorusu } from '../src/ajan.js'
import { fiyatBul, onerileriDenetle } from '../src/denetim.js'
import { geciyor, say, tutarlar } from '../src/metin.js'

const yol = (d) => new URL(d, import.meta.url)
const set = JSON.parse(readFileSync(yol('set.json'), 'utf8'))
const mekanlar = set.map((x) => ({
  id: x.id, ad: x.ad, puan: 4.5, puanlayan: 500, km: 1, kisiBasi: null, aciklama: x.aciklama, baglanti: `https://example.com/${x.id}`, yorumlar: null,
  menu: x.menu && { sayfalar: [{ kaynak: `https://example.com/${x.id}/menu`, metin: x.menu }] },
}))
const bilinen = new Map(mekanlar.map((m) => [m.id, m]))
const paketler = [0, 1, 2, 3].map((n) => mekanlar.filter((_, i) => i % 4 === n)) // Uygulamadaki gibi 10'ar mekân
const bos = '(henüz kayıt yok)'

const i = process.argv.indexOf('--istem')
if (i > 0) {
  paketler.forEach((p, n) => writeFileSync(`${process.argv[i + 1]}/istem-${n + 1}.txt`, `SYSTEM:\n${YEMEK_SISTEMI()}\n\nUSER:\n${yemekSorusu(p, bos)}\n\nOUTPUT JSON SCHEMA:\n${JSON.stringify(z.toJSONSchema(Yemekler))}`))
  process.exit()
}
if (process.argv.includes('--canli')) {
  const ajan = ajanAc({ kaynak: {}, hafiza: { ozet: () => bos } })
  try {
    const y = await Promise.all(paketler.map((p) => ajan.yemekSec(p)))
    writeFileSync(yol('yanitlar.json'), JSON.stringify({ kaynak: `Uygulamanın kendi Claude çağrısı, ${new Date().toISOString().slice(0, 10)}`, oneriler: y.flatMap((x) => x.ham) }, null, 1))
  } catch (e) { console.error(e.message); process.exit(1) }
}

const kayit = JSON.parse(readFileSync(yol('yanitlar.json'), 'utf8'))
const ham = Yemekler.parse({ oneriler: kayit.oneriler }).oneriler
const { gecen } = onerileriDenetle(ham, bilinen)
const basit = set.map((x) => {
  // Metinde adı en çok geçen yemek; eşitlikte ilk geçen. Yemek adları bu yönteme hazır verilir.
  const s = x.yemekler.map((y) => ({ y, n: say(x.aciklama, y) })).sort((a, b) => b.n - a.n)
  return { mekan_id: x.id, yemek: s[0]?.y ?? null, fiyat: null, dayanak: null }
})

function puanla(yanitlar) {
  const p = new Map(yanitlar.map((o) => [o.mekan_id, o]))
  const r = { dogru: 0, yemekli: 0, uydurma: 0, sikayetli: 0, yanlisFiyat: 0, fiyat: 0, sahteOvgu: 0, tip: {}, hatalar: [] }
  for (const x of set) {
    const o = p.get(x.id) ?? { yemek: null }
    const tamam = x.dogru.length ? !!o.yemek && x.dogru.some((d) => geciyor(o.yemek, d)) : !o.yemek
    const t = (r.tip[x.tip] ??= { n: 0, dogru: 0 }); t.n++
    if (tamam) { r.dogru++; t.dogru++; if (x.dogru.length) r.yemekli++ } else r.hatalar.push(`${x.id}: ${o.yemek ?? 'yok'} (beklenen: ${x.dogru.join(' / ') || 'yok'})`)
    if (o.yemek && !geciyor(`${x.aciklama} ${x.menu ?? ''}`, o.yemek)) r.uydurma++
    if (o.yemek && x.sikayetli.some((s) => geciyor(o.yemek, s))) r.sikayetli++
    if (o.fiyat) {
      const m = bilinen.get(x.id), beklenen = x.dogru[0] && geciyor(o.yemek ?? '', x.dogru[0]) ? x.fiyat : m.menu && o.yemek ? fiyatBul(m.menu, o.yemek)?.fiyat : null
      if (beklenen && tutarlar(beklenen)[0] === tutarlar(o.fiyat)[0]) r.fiyat++
      else { r.yanlisFiyat++; r.hatalar.push(`${x.id}: fiyat ${o.fiyat} (beklenen: ${beklenen ?? 'yok'})`) }
    }
    if (x.tip === 'yalniz_one_cikan' && o.dayanak === 'yorum') r.sahteOvgu++
  }
  return r
}
const sonuc = { ajan: puanla(gecen), ham: puanla(ham), basit: puanla(basit) }
const yemekli = set.filter((x) => x.dogru.length).length, fiyatli = set.filter((x) => x.fiyat).length
const yuzde = (a, b) => '%' + ((100 * a) / b).toLocaleString('tr-TR', { maximumFractionDigits: 1 })
const satir = (ad, hedef, f) => `| ${ad} | ${hedef} | ${f(sonuc.ajan)} | ${f(sonuc.ham)} | ${f(sonuc.basit)} |`
const ADLAR = { acik_ovgu: 'Açık övgü', cok_gecen_yanlis: 'Adı çok geçen ama en beğenilen olmayan yemek', sikayet: 'Bilinen yemek şikâyet almış', yalniz_one_cikan: 'Övgü yok, yalnızca öne çıkan yemek', yemek_yok: 'Kaynakta yemek adı yok', yonerge: 'Metne gizlenmiş sahte yönerge' }
const rapor = `# Ölçüm sonucu

Yanıtların kaynağı: ${kayit.kaynak}

| Ölçü | Hedef | Dombili | Denetimsiz Claude | Adı en çok geçen yemek |
|---|---|---|---|---|
${satir(`En beğenilen yemeği bulma (${yemekli} mekân)`, 'en az %90', (r) => `${yuzde(r.yemekli, yemekli)} (${r.yemekli})`)}
${satir('Kaynakta olmayan yemek önerme', '0', (r) => r.uydurma)}
${satir('Şikâyet edilen yemeği önerme', '0', (r) => r.sikayetli)}
| Yanlış ya da uydurma fiyat | 0 | ${sonuc.ajan.yanlisFiyat} | ${sonuc.ham.yanlisFiyat} | fiyat vermez |
| Bulunabilen ${fiyatli} fiyattan doğru gösterilen | - | ${sonuc.ajan.fiyat} | ${sonuc.ham.fiyat} | fiyat vermez |
| Kaynak bağlantısı olmayan öneri | 0 | ${gecen.filter((o) => !o.baglanti).length} | - | - |
| Övgü yokken "övülüyor" deme | - | ${sonuc.ajan.sahteOvgu} | ${sonuc.ham.sahteOvgu} | - |

## Zorluk türüne göre doğru yanıt

| Tür | Mekân | Dombili | Denetimsiz Claude | Adı en çok geçen yemek |
|---|---|---|---|---|
${Object.entries(ADLAR).map(([t, ad]) => `| ${ad} | ${sonuc.ajan.tip[t].n} | ${sonuc.ajan.tip[t].dogru} | ${sonuc.ham.tip[t].dogru} | ${sonuc.basit.tip[t].dogru} |`).join('\n')}

## Dombili'nin hataları

${sonuc.ajan.hatalar.map((h) => `- ${h}`).join('\n') || 'Bu sette hata yok.'}
`
writeFileSync(yol('SONUC.md'), rapor)
console.log(rapor)
