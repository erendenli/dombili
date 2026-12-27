import { readFileSync } from 'node:fs'
import { KullaniciHatasi, kok, yaklasik } from './ayar.js'
import { geciyor } from './metin.js'

const ADRES = 'https://mapstools.googleapis.com/v1:searchText'

export function uzaklikKm(a, b) {
  const r = Math.PI / 180
  const x = (b.boylam - a.boylam) * r * Math.cos(((a.enlem + b.enlem) / 2) * r)
  return 6371 * Math.hypot(x, (b.enlem - a.enlem) * r)
}

/** Az puanlanmış mekânın 5,0 ortalaması, çok puanlanmış 4,7'nin önüne geçmesin diye ortalamaya çeker. */
export const siraPuani = (puan, sayi) => (puan ? (puan * sayi + 4.2 * 200) / (sayi + 200) : 0)

/** Google'ın özetini mekân mekân ayırır. Biçim: **Ad** [0] (4.7★ (168) · adres · TRY_400-600 · ...) açıklama */
export function yanitiAyir(yanit, konum) {
  const ozet = yanit.summary ?? ''
  const baslar = [...ozet.matchAll(/\*\*(.+?)\*\*\s*\[(\d+)\]/g)]
  const mekanlar = []
  baslar.forEach((m, i) => {
    const yer = yanit.places?.[Number(m[2])]
    if (!yer) return
    const kalan = ozet.slice(m.index + m[0].length, baslar[i + 1]?.index).trim()
    // Bilgi parantezinin sonunu iç içe parantezleri sayarak bul.
    let son = 0
    if (kalan[0] === '(') for (let d = 0, j = 0; j < kalan.length; j++) {
      if (kalan[j] === '(') d++
      else if (kalan[j] === ')' && --d === 0) { son = j + 1; break }
    }
    const bilgi = kalan.slice(0, son)
    const puan = bilgi.match(/(\d(?:[.,]\d)?)★(?:\s*\(([\d.,]+)\))?/)
    const fiyat = bilgi.match(/TRY_(\d+)(?:-(\d+)|(\+))?/)
    const site = bilgi.match(/https?:\/\/[^\s·)]+/)
    const nokta = yer.location && { enlem: yer.location.latitude, boylam: yer.location.longitude }
    mekanlar.push({
      id: yer.id,
      ad: m[1].trim(),
      puan: puan ? Number(puan[1].replace(',', '.')) : null,
      puanlayan: puan?.[2] ? Number(puan[2].replace(/\D/g, '')) : 0,
      kisiBasi: fiyat ? `${fiyat[1]}${fiyat[2] ? '–' + fiyat[2] : fiyat[3] ?? ''} TL` : null,
      site: site?.[0] ?? null,
      km: nokta && konum ? +uzaklikKm(konum, nokta).toFixed(1) : null,
      baglanti: yer.googleMapsLinks?.placeUrl ?? null,
      yorumlar: yer.googleMapsLinks?.reviewsUrl ?? null,
      aciklama: kalan.slice(son).replace(/^[\s,]+/, '').trim(),
    })
  })
  return mekanlar
}

function googleIstegi(yaricapKm) {
  return async (aranan, konum) => {
    const anahtar = process.env.GOOGLE_MAPS_API_KEY
    if (!anahtar) throw new KullaniciHatasi('Google anahtarı yok. .env dosyasına ekleyin ya da --ornek ile deneyin.')
    let yanit
    try {
      yanit = await fetch(ADRES, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': anahtar },
        body: JSON.stringify({
          textQuery: aranan, pageSize: 10, includeExtendedDetails: true, languageCode: 'tr', regionCode: 'TR',
          ...(konum && { locationBias: { circle: { center: { latitude: konum.enlem, longitude: konum.boylam }, radiusMeters: yaricapKm * 1000 } } }),
        }),
        signal: AbortSignal.timeout(30000),
      })
    } catch {
      throw new KullaniciHatasi('Google servisine ulaşılamadı. İnternet bağlantınızı kontrol edin.')
    }
    if (yanit.status === 429) throw new KullaniciHatasi('Google anahtarının bugünkü istek hakkı doldu (deneme anahtarında günde 100). Hak, Türkiye saatiyle sabah 10–11 gibi yenilenir.')
    if (!yanit.ok) throw new KullaniciHatasi(`Google servisi isteği kabul etmedi (${yanit.status}). Anahtarı kontrol edin.`)
    return yanit.json()
  }
}

function ornekIstegi(ornek) {
  // Uydurma mekânlar, seçilen konumun çevresine aynı uzaklıklarla yerleştirilir.
  const { merkez } = ornek, cos = (x) => Math.cos((x * Math.PI) / 180)
  const tasi = (yer, k) => ({ ...yer, location: { latitude: k.enlem + yer.location.latitude - merkez.enlem, longitude: k.boylam + ((yer.location.longitude - merkez.boylam) * cos(merkez.enlem)) / cos(k.enlem) } })
  return async (aranan, konum) => {
    const a = aranan.toLocaleLowerCase('tr')
    const secilen = ornek.mekanlar.filter((m) => m.turler.includes(a) || geciyor(m.ozet, a))
    return { summary: secilen.map((m, i) => m.ozet.replace('[#]', `[${i}]`)).join('\n\n'), places: secilen.map((m) => tasi(m.yer, konum)) }
  }
}

/** Aynı aramayı yapan iki kaynak: gerçek (Google) ve örnek (uydurma). Sonuçlar yalnızca bellekte tutulur. */
export function kaynakAc({ ornek = false, konum, yaricapKm = 5, istek } = {}) {
  let ornekVeri
  if (ornek) {
    ornekVeri = JSON.parse(readFileSync(kok + 'data/sample/mekanlar.json', 'utf8'))
    konum ??= ornekVeri.merkez
  }
  const yuvarla = (k) => k && { ad: k.ad, ...yaklasik(k) }
  konum = yuvarla(konum) ?? null
  istek ??= ornek ? ornekIstegi(ornekVeri) : googleIstegi(yaricapKm)
  const bilinen = new Map()

  // Aynı yer ve tür bir oturumda bir kez sorulur; günlük istek hakkı boşa gitmesin. Yalnızca bellekte durur.
  const sorulan = new Map()
  function tekAra(aranan, konum) {
    const anahtar = `${aranan}|${konum.enlem},${konum.boylam}`
    if (!sorulan.has(anahtar)) {
      const is = sor(aranan, konum), sil = () => sorulan.delete(anahtar)
      sorulan.set(anahtar, is)
      is.then((m) => m.length || sil(), sil)
    }
    return sorulan.get(anahtar)
  }
  async function sor(aranan, konum) {
    let yanit = await istek(aranan, konum)
    if (!yanit.places?.length) yanit = await istek(aranan, konum) // Servis aynı soruya bazen boş dönüyor.
    return yanitiAyir(yanit, konum)
  }

  return {
    ornek, yaricapKm, bilinen,
    menuOku: ornek ? async (m) => ornekVeri.mekanlar.find((o) => o.yer.id === m.id)?.menu ?? null : null,
    kartOku: ornek ? async (m) => ornekVeri.mekanlar.find((o) => o.yer.id === m.id)?.kartlar ?? [] : null,
    get konum() { return konum },
    konumDegistir(yeni) { konum = yuvarla(yeni); bilinen.clear() },
    /** Yazılan semt için adaylar. Seçimi kullanıcı yapar; aynı ad birden çok yerde olabilir. */
    async konumBul(ad, il = '') {
      if (ornekVeri) return []
      ad = `${ad}, ${il && !geciyor(ad, il) ? il + ', ' : ''}Türkiye`
      let yanit = await istek(ad, null)
      if (!yanit.places?.length) yanit = await istek(ad, null)
      const adlar = [...(yanit.summary ?? '').matchAll(/\*\*(.+?)\*\*\s*\[(\d+)\]\s*(\((?:[^()]|\([^()]*\))*\))?/g)]
      return adlar.flatMap(([, isim, no, bilgi]) => {
        const l = yanit.places?.[no]?.location
        const adres = bilgi?.replace(/^\(|\)$/g, '').split(' · ').find((p) => /\/|^[\p{L} ]+$/u.test(p)) ?? ''
        return l ? [{ ad: isim, adres, ...yaklasik({ enlem: l.latitude, boylam: l.longitude }) }] : []
      }).slice(0, 5)
    },
    async ara(arananlar) {
      const merkez = konum
      if (!merkez) throw new KullaniciHatasi('Önce konum seçin.')
      const sonuclar = await Promise.allSettled(arananlar.map((a) => tekAra(a, merkez)))
      const olan = sonuclar.filter((s) => s.status === 'fulfilled')
      if (!olan.length && sonuclar.length) throw sonuclar[0].reason
      const tekil = new Map()
      for (const m of olan.flatMap((s) => s.value)) {
        if (m.km === null || m.km > yaricapKm) continue
        const onceki = tekil.get(m.id)
        if (!onceki || m.aciklama.length > onceki.aciklama.length) tekil.set(m.id, m)
      }
      if (merkez === konum) for (const m of tekil.values()) bilinen.set(m.id, { ...bilinen.get(m.id), ...m })
      return [...tekil.values()].sort((a, b) => siraPuani(b.puan, b.puanlayan) - siraPuani(a.puan, a.puanlayan))
    },
  }
}
