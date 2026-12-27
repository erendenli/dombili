import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { kok } from './ayar.js'
import { sade } from './metin.js'

const BOS = { mekanlar: [], tercihler: [], kartlar: [] }

/** Gidilen yerler ve tercihler. Yalnızca bu bilgisayardaki dosyada durur. */
export function hafizaAc(dosya = kok + 'data/private/hafiza.json') {
  let veri = structuredClone(BOS)
  try { veri = { ...veri, ...JSON.parse(readFileSync(dosya, 'utf8')) } }
  catch (e) { if (e.code !== 'ENOENT') throw new Error(`Hafıza dosyası okunamadı, üzerine yazılmadı: ${dosya}`) }
  const yaz = () => {
    mkdirSync(dirname(dosya), { recursive: true })
    writeFileSync(dosya + '.yeni', JSON.stringify(veri, null, 2))
    renameSync(dosya + '.yeni', dosya)
  }
  return {
    oku: () => structuredClone(veri),
    /** durum: gittim | gitmek_istiyorum ; begendi: true | false | null */
    mekanKaydet({ id = null, ad, durum, yemek = null, begendi = null }) {
      let k = veri.mekanlar.find((m) => (id && m.id === id) || sade(m.ad) === sade(ad))
      if (!k) veri.mekanlar.push(k = { id, ad, durum, yemekler: [] })
      k.id ??= id
      k.durum = durum
      k.tarih = new Date().toISOString().slice(0, 10)
      if (yemek) k.yemekler = [...k.yemekler.filter((y) => sade(y.ad) !== sade(yemek)), { ad: yemek, begendi }]
      yaz()
      return structuredClone(k)
    },
    mekanSil(ad) { veri.mekanlar = veri.mekanlar.filter((m) => sade(m.ad) !== sade(ad)); yaz() },
    /** gecer: true | false | null (bilinmiyor) */
    kartKaydet({ id = null, ad, kart, gecer }) {
      let k = veri.kartlar.find((m) => (id && m.id ? m.id === id : sade(m.ad) === sade(ad)))
      if (!k) veri.kartlar.push(k = { id, ad })
      if (gecer === null) delete k[kart]
      else k[kart] = gecer
      if (Object.keys(k).length === 2) veri.kartlar = veri.kartlar.filter((m) => m !== k)
      yaz()
    },
    tercihEkle(metin) { if (!veri.tercihler.some((t) => sade(t) === sade(metin))) { veri.tercihler.push(metin); yaz() } },
    tercihSil(metin) { veri.tercihler = veri.tercihler.filter((t) => sade(t) !== sade(metin)); yaz() },
    ozet() {
      const s = veri.tercihler.map((t) => `- Tercih: ${t}`)
      for (const m of veri.mekanlar) {
        const y = m.yemekler.map((y) => `${y.ad} (${y.begendi === true ? 'beğendi' : y.begendi === false ? 'beğenmedi' : 'yorumsuz'})`).join(', ')
        s.push(`- ${m.durum === 'gittim' ? 'Gitti' : 'Gitmek istiyor'}: ${m.ad}${y ? ': ' + y : ''}`)
      }
      for (const { id, ad, ...k } of veri.kartlar) s.push(`- Yemek kartı, ${ad}: ${Object.entries(k).map(([kart, g]) => `${kart} ${g ? 'geçiyor' : 'geçmiyor'}`).join(', ')}`)
      return s.join('\n') || '(henüz kayıt yok)'
    },
  }
}
