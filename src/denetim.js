import { geciyor, sade, tutar, tutarlar } from './metin.js'

const ZIYARETCI = /ziyaretçi|yorum|müşteri|misafir|konuk|değerlendirme/i

/**
 * Modelin önerisini kaynak metinle karşılaştırır. Kaynakta bulunmayan yemek, alıntı ya da fiyat geçmez.
 * Mekânın puanı, uzaklığı ve bağlantısı modelden değil, kaynaktan alınır.
 */
export function onerileriDenetle(oneriler, bilinen) {
  const gecen = [], elenen = []
  for (const o of oneriler) {
    const m = bilinen.get(o.mekan_id)
    const ele = (neden) => elenen.push({ mekan_id: o.mekan_id, yemek: o.yemek, neden })
    if (!m) { ele('mekân kaynakta yok'); continue }
    if (!m.baglanti) { ele('kaynak bağlantısı yok'); continue }
    const ozet = m.aciklama, sayfalar = m.menu?.sayfalar ?? []
    const alintiVar = (a, metin) => sade(a).length > 3 && sade(metin).includes(sade(a))

    let sikayet = o.sikayet && alintiVar(o.sikayet, ozet) ? o.sikayet : null
    let { yemek, dayanak } = o
    if (yemek) {
      const nerede = alintiVar(o.alinti, ozet) ? 'ozet' : sayfalar.some((s) => alintiVar(o.alinti, s.metin)) ? 'menu' : null
      if (!nerede || !geciyor(o.alinti, yemek)) { ele('yemek kaynakta geçmiyor'); yemek = null }
      else if (sikayet && geciyor(sikayet, yemek)) { ele('yemek hakkında şikâyet var'); yemek = null }
      else if (nerede === 'menu') dayanak = 'menu'
      else if (dayanak === 'yorum' && !ZIYARETCI.test(cumle(ozet, o.alinti))) dayanak = 'one_cikan'
    }
    const fiyatSayfasi = yemek && o.fiyat ? sayfalar.find((s) => fiyatDogru(s.metin, yemek, o.fiyat)) : null
    const fiyat = fiyatSayfasi ? o.fiyat : null
    gecen.push({
      mekan_id: m.id, ad: m.ad, puan: m.puan, puanlayan: m.puanlayan, km: m.km, kisiBasi: m.kisiBasi,
      yemek: yemek ?? null, dayanak: yemek ? dayanak : null, alinti: yemek ? o.alinti : null, sikayet,
      fiyat, fiyatKaynagi: fiyatSayfasi?.kaynak ?? null, neden: o.neden ?? null, baglanti: m.baglanti, yorumlar: m.yorumlar,
    })
  }
  return { gecen, elenen }
}

function cumle(metin, alinti) {
  return metin.split(/(?<=[.!?])\s+/).find((c) => sade(c).includes(sade(alinti))) ?? alinti
}

/** Fiyat, menüde yemeğin adıyla aynı ya da hemen sonraki satırda geçmeli. */
function fiyatDogru(menu, yemek, fiyat) {
  const istenen = tutar(String(fiyat).replace(/[^\d.,]/g, ''))
  const satirlar = menu.split('\n')
  return !!istenen && satirlar.some((s, i) => geciyor(s, yemek) &&
    (tutarlar(s).length ? tutarlar(s) : tutarlar(satirlar[i + 1])).includes(istenen))
}

/** Seçilen yemeğin fiyatını menüden okur. Yalnızca aynı adlı satırda tek fiyat varsa döner; benzer yemeğin fiyatını almaz. */
export function fiyatBul(menu, yemek) {
  const ad = (s) => sade(s.replace(/₺\s*[\d.,]+|[\d.,]+\s*(?:₺|TL\b|lira)/gi, ' ').replace(/\([^)]*\)|\b\d+\s*(?:gr?|adet)\b/gi, ' '))
  for (const { kaynak, metin } of menu?.sayfalar ?? []) {
    const satirlar = metin.split('\n')
    for (const [i, s] of satirlar.entries()) {
      if (ad(s) !== sade(yemek)) continue
      const t = tutarlar(s).length ? tutarlar(s) : ad(satirlar[i + 1] ?? '') === '' ? tutarlar(satirlar[i + 1]) : []
      if (t.length === 1) return { fiyat: `${t[0]} TL`, kaynak }
    }
  }
  return null
}

/** Menüde tek fiyatı olan satırlar. Fiyat ayrı satırdaysa üstteki adla birleştirilir. */
export function fiyatliSatirlar(menu) {
  const bulunan = new Map()
  for (const { metin } of menu?.sayfalar ?? []) {
    const satirlar = metin.split('\n').map((s) => s.trim())
    for (const [i, s] of satirlar.entries()) {
      const t = tutarlar(s)
      if (t.length !== 1) continue
      const yalniz = !/\p{L}/u.test(s.replace(/TL|lira/gi, '')), ust = satirlar[i - 1] ?? ''
      if (yalniz && (!/\p{L}/u.test(ust) || tutarlar(ust).length)) continue
      const yazi = yalniz ? `${ust} ${s}` : s
      if (yazi.length < 90) bulunan.set(yazi, Number(t[0]))
    }
  }
  return [...bulunan].map(([yazi, tutar]) => ({ yazi, tutar }))
}

/** Serbest metindeki her TL tutarı kaynaklarda bulunmalı. */
export function metinDogru(metin, bilinen) {
  const kaynak = new Set()
  for (const m of bilinen.values()) {
    for (const s of m.menu?.sayfalar ?? []) for (const t of tutarlar(s.metin)) kaynak.add(t)
    for (const t of (m.kisiBasi ?? '').match(/\d+/g) ?? []) kaynak.add(t)
  }
  return tutarlar(metin).every((t) => kaynak.has(t))
}
