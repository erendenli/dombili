/** Karşılaştırma için sadeleştirir: Türkçe küçük harf, noktalama yok, tek boşluk. */
export const sade = (s) => String(s ?? '').toLocaleLowerCase('tr').normalize('NFC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/** Aranan söz, metinde kelime başından başlayarak geçiyor mu? ("döner" -> "dönerin" evet, "pide" -> "lapide" hayır) */
export function geciyor(metin, aranan) {
  return say(metin, aranan) > 0
}
/** Kaç kez geçtiği. Son harfteki yumuşamayı tanır: "kebap" -> "kebabı", "keşkek" -> "keşkeği". */
export function say(metin, aranan) {
  const a = sade(aranan)
  if (a.length < 2) return 0
  const yumusak = { p: '[pb]', ç: '[çc]', t: '[td]', k: '[kğg]' }
  return (' ' + sade(metin)).match(new RegExp(' ' + a.slice(0, -1) + (yumusak[a.at(-1)] ?? a.at(-1)), 'g'))?.length ?? 0
}

/** Metindeki TL tutarları, yalnızca rakam olarak: "1.250,00 TL" -> "1250" */
export function tutarlar(metin) {
  const bul = [...String(metin ?? '').matchAll(/(?:₺\s*(\d[\d.]*(?:,\d+)?))|(\d[\d.]*(?:,\d+)?)\s*(?:₺|TL\b|lira)/gi)]
  return bul.map((m) => tutar(m[1] ?? m[2]))
}
export const tutar = (s) => String(s).replace(/,\d{1,2}$/, '').replace(/\.\d{2}$/, '').replace(/\D/g, '')
