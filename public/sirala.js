/** Sıralama ve süzme seçenekleri. Sunucudan gelen sıra "Önerilen"dir: az kişinin verdiği 5,0, çok kişinin verdiği 4,7'nin önüne geçmez. */
const fiyat = (m) => Number(m.kisiBasi?.match(/\d+/)?.[0] ?? Infinity)
/** Kişi başı aralık bütçeyle karşılaştırılır: uyar (üst sınır da içinde), belki (yalnızca alt sınır içinde), hayir, bilinmiyor. */
export function butceDurumu(m, butce) {
  if (!m.kisiBasi) return 'bilinmiyor'
  const [alt, ust = m.kisiBasi.includes('+') ? Infinity : alt] = m.kisiBasi.match(/\d+/g).map(Number)
  return ust <= butce ? 'uyar' : alt <= butce ? 'belki' : 'hayir'
}
const fark = (a, b) => (a === b ? 0 : a - b) // Fiyatı olmayanlar sona kalır (Infinity - Infinity = NaN olmasın).
export const SIRALAMA = {
  onerilen: ['Önerilen', null],
  puan: ['En yüksek puan', (a, b) => (b.puan ?? 0) - (a.puan ?? 0) || b.puanlayan - a.puanlayan],
  cok: ['En çok yorum ve puan alan', (a, b) => b.puanlayan - a.puanlayan],
  yakin: ['En yakın', (a, b) => a.km - b.km],
  ucuz: ['En uygun fiyat', (a, b) => fark(fiyat(a), fiyat(b)) || a.km - b.km],
}
export function sirala(liste, { sira = 'onerilen', km = 99, puan = 0, butce = null } = {}) {
  let l = liste.filter((m) => m.km <= km && (m.puan ?? 0) >= puan)
  if (butce) {
    l = l.filter((m) => ['uyar', 'belki'].includes(butceDurumu(m, butce)))
    // Önerilen sırada bütçeye kesin uyanlar öne geçer.
    if (sira === 'onerilen') l = l.toSorted((a, b) => (butceDurumu(a, butce) === 'belki') - (butceDurumu(b, butce) === 'belki'))
  }
  const olcut = SIRALAMA[sira]?.[1]
  return olcut ? l.toSorted(olcut) : l
}
