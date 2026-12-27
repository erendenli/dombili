import { isIP } from 'node:net'
import { kartlariBul } from '../public/kartlar.js'
import { tutarlar } from './metin.js'

const EN_COK = 6000
const acikAdres = (u) => /^https?:$/.test(u.protocol) && !isIP(u.hostname.replace(/^\[|\]$/g, '')) && u.hostname.includes('.') && !/\.(local|internal|localhost|test)$/.test(u.hostname)
const kokAd = (h) => h.replace(/^www\./, '')

export function htmlMetni(html) {
  const adlar = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", uuml: 'ü', Uuml: 'Ü', ouml: 'ö', Ouml: 'Ö', ccedil: 'ç', Ccedil: 'Ç', '#8378': '₺' }
  return html
    .replace(/<(script|style|noscript|svg)\b[\s\S]*?<\/\1>|<!--[\s\S]*?-->/gi, ' ')
    .replace(/<\/?(?:p|div|li|tr|h\d|br|section|article|ul|table)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#?\w+);/g, (t, a) => adlar[a] ?? (/^#\d+$/.test(a) && +a.slice(1) < 0x110000 ? String.fromCodePoint(+a.slice(1)) : ' '))
    .replace(/[ \t\r\f\v]+/g, ' ').replace(/ ?\n[ \n]*/g, '\n').trim()
}

async function sayfa(adres) {
  let u = new URL(adres)
  for (let i = 0; i < 4; i++) {
    if (!acikAdres(u)) return null
    const y = await fetch(u, { redirect: 'manual', headers: { Accept: 'text/html' }, signal: AbortSignal.timeout(8000) })
    const yeni = y.status >= 300 && y.status < 400 && y.headers.get('location')
    if (yeni) { u = new URL(yeni, u); continue }
    if (!y.ok || !/text\/html/.test(y.headers.get('content-type') ?? '')) return null
    return { adres: u, html: (await y.text()).slice(0, 2_000_000) }
  }
  return null
}

async function yasaklar(site) {
  try {
    const y = await fetch(new URL('/robots.txt', site), { redirect: 'error', signal: AbortSignal.timeout(5000) })
    if (!y.ok) return []
    let bizim = false, onceki = '', liste = []
    for (const satir of (await y.text()).split('\n')) {
      const [, ad, deger] = satir.replace(/#.*/, '').match(/^\s*([\w-]+)\s*:\s*(.*?)\s*$/) ?? []
      if (!ad) continue
      const a = ad.toLowerCase()
      if (a === 'user-agent') bizim = (onceki === 'user-agent' && bizim) || deger === '*'
      else if (a === 'disallow' && bizim && deger) liste.push(deger.replace(/\*.*$/, ''))
      onceki = a
    }
    return liste.filter(Boolean)
  } catch { return [] }
}

/** Restoranın kendi sitesinde menüyü arar. Yalnızca aynı siteye, en çok altı sayfaya bakar. */
export async function menuBul(site) {
  try {
    const yasak = await yasaklar(site)
    const izinli = (u) => !yasak.some((y) => u.pathname.startsWith(y))
    if (!izinli(new URL(site))) return null
    const ilk = await sayfa(site)
    if (!ilk) return null
    const adaylar = new Map()
    for (const [, href, ic] of ilk.html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
      let u
      try { u = new URL(href.replace(/&amp;/g, '&'), ilk.adres) } catch { continue }
      const yazi = (u.pathname + ' ' + htmlMetni(ic)).toLocaleLowerCase('tr')
      if (kokAd(u.hostname) !== kokAd(ilk.adres.hostname) || u.href === ilk.adres.href || !izinli(u) || /\.(pdf|jpe?g|png|webp)$/i.test(u.pathname)) continue
      const deger = /fiyat/.test(yazi) ? 3 : /men[uü]|çeşit|cesit/.test(yazi) ? 2 : /lezzet|ürün|urun|yemek/.test(yazi) ? 1 : 0
      u.hash = ''
      u.hostname = ilk.adres.hostname // www'lu ve www'suz aynı sayfa iki kez okunmasın
      u.protocol = ilk.adres.protocol
      const ayni = u.href.replace(/\/$/, '') // sonu / ile biten ve bitmeyen aynı sayfadır
      if (deger) adaylar.set(ayni, { href: u.href, deger: Math.max(deger, adaylar.get(ayni)?.deger ?? 0) })
    }
    const sec = [...adaylar.values()].sort((a, b) => b.deger - a.deger).slice(0, 5)
    const okunan = await Promise.all(sec.map(async ({ href, deger }) => ({ ...(await sayfa(href).catch(() => null)), deger })))
    const sayfalar = [{ ...ilk, deger: 0 }, ...okunan].filter((s, i, hepsi) => s.html && hepsi.findIndex((d) => d.adres?.href === s.adres.href) === i)
      .map((s) => ({ kaynak: s.adres.href, metin: htmlMetni(s.html), deger: s.deger }))
    // Fiyat yazan sayfaların hepsi; hiçbirinde yoksa adı açıkça menü olan ilk sayfa.
    const fiyatli = sayfalar.filter((s) => tutarlar(s.metin).length)
    const secilen = fiyatli.length ? fiyatli : sayfalar.filter((s) => s.deger >= 2 || /\/(lezzet|urun)[^/]*\/?$/.test(s.kaynak)).slice(0, 1)
    if (!secilen.length) return null
    return { fiyatVar: fiyatli.length > 0, sayfalar: secilen.map(({ kaynak, metin }) => ({ kaynak, metin: metin.slice(0, EN_COK) })) }
  } catch { return null }
}

/** Restoranın ana sayfasında adı ya da logosu geçen yemek kartları. Sayfa okunamazsa boş döner. */
export async function siteKartlari(site) {
  try {
    const yasak = await yasaklar(site)
    if (yasak.some((y) => new URL(site).pathname.startsWith(y))) return []
    return kartlariBul((await sayfa(site))?.html)
  } catch { return [] }
}
