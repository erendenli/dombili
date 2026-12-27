/** Yemek kartları. Bağlantılar şirketlerin kendi üye iş yeri arama sayfalarıdır; listeleri kopyalanmaz. */
export const KARTLAR = {
  pluxee: { ad: 'Pluxee', iz: /pluxee|sodexo/i, ara: 'https://www.pluxee.com.tr/uye-isyerleri' }, // Pluxee'nin eski adı Sodexo'dur.
  setcard: { ad: 'Setcard', iz: /setcard/i, ara: 'https://www.setcard.com.tr/setcard-kullanim-noktalari' },
  multinet: { ad: 'Multinet', iz: /multinet/i, ara: 'https://multinet.com.tr/kart-kullanim-noktalari' },
}
export const kartlariBul = (metin) => Object.keys(KARTLAR).filter((k) => KARTLAR[k].iz.test(metin ?? ''))
