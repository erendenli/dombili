import { TURKIYE } from '/harita.js'
import { KARTLAR } from '/kartlar.js'
import { SIRALAMA, butceDurumu, sirala } from '/sirala.js'

const $ = (s) => document.querySelector(s)
/** Metin her zaman textContent ile yazılır; dışarıdan gelen veri HTML olarak işlenmez. */
function el(ad, oz = {}, ...ic) {
  const n = document.createElement(ad)
  for (const [k, v] of Object.entries(oz)) k.startsWith('on') ? n.addEventListener(k.slice(2), v) : v !== null && v !== false && n.setAttribute(k, v === true ? '' : v)
  n.append(...ic.flat(2).filter((x) => x !== null && x !== undefined && x !== false))
  return n
}
async function api(yol, govde) {
  let y
  try { y = await fetch('/api/' + yol, govde && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(govde) }) }
  catch { throw new Error('Uygulamaya ulaşılamadı. Uygulamayı yeniden başlatın.') }
  const v = await y.json()
  if (!y.ok) throw new Error(v.hata)
  return v
}
const bag = (href, yazi) => (/^https?:\/\//.test(href ?? '') ? el('a', { href, target: '_blank', rel: 'noopener noreferrer' }, yazi) : null)
const sayi = (n) => n.toLocaleString('tr-TR')
const buyut = (s) => s.charAt(0).toLocaleUpperCase('tr') + s.slice(1)
const sade = (s) => s.toLocaleLowerCase('tr').trim()

let durum, secili = 'hepsi', tumTurler = false
const SIK = 10 // Her zaman görünen tür sayısı
const listeler = new Map(), yemekler = new Map(), menuler = new Map(), kartBilgi = new Map()
const ILK = 4 // Google istek sınırını korumak için açılışta yalnızca ilk dört tür aranır.
const DAYANAK = { yorum: 'Yorumlarda övülüyor', one_cikan: 'Öne çıkan yemek (yorumlarda övgü bilgisi yok)', menu: 'Yalnızca menüde geçiyor' }

const kayitliMekan = (m) => durum.hafiza.mekanlar.find((k) => (k.id && k.id === m.id) || sade(k.ad) === sade(m.ad))
/** Önce sizin işaretiniz, sonra restoranın sitesi. true: geçiyor, false: geçmiyor, 'site': sitesinde yazıyor, null: bilinmiyor */
function kartDurumu(m, kart) {
  const k = durum.hafiza.kartlar.find((k) => (k.id && m.id ? k.id === m.id : sade(k.ad) === sade(m.ad)))
  return k?.[kart] ?? (kartBilgi.get(m.id)?.includes(kart) ? 'site' : null)
}
const kartUyar = (m, secilen) => { const l = (secilen === 'herhangi' ? Object.keys(KARTLAR) : [secilen]).map((k) => kartDurumu(m, k)); return l.some(Boolean) ? 'evet' : l.includes(null) ? 'bilinmiyor' : 'hayir' }
function kartYazisi(m) {
  const adlar = (d) => Object.keys(KARTLAR).filter((k) => kartDurumu(m, k) === d).map((k) => KARTLAR[k].ad).join(', ')
  const siz = adlar(true), site = adlar('site')
  return [siz, site && `${site} (sitesinde yazıyor)`].filter(Boolean).join(' · ')
}
function kartBolumu(m) {
  const kutu = el('details', { class: 'ozet' })
  const ciz = () => kutu.replaceChildren(
    el('summary', {}, `Yemek kartı: ${kartYazisi(m) || (Object.keys(KARTLAR).every((k) => kartDurumu(m, k) === false) ? 'geçmiyor' : 'bilgi yok')}`),
    el('div', { class: 'kart-sec' }, Object.entries(KARTLAR).map(([k, { ad, ara }]) => {
      const d = kartDurumu(m, k), site = kartBilgi.get(m.id)?.includes(k)
      return el('div', {}, el('label', {}, ad, el('select', { onchange: async (e) => {
        try { await kaydet({ is: 'kart', id: m.id, ad: m.ad, kart: k, gecer: { evet: true, hayir: false, yok: null }[e.target.value] }); ciz(); kutu.querySelectorAll('select')[Object.keys(KARTLAR).indexOf(k)].focus() }
        catch (x) { kutu.append(el('p', { class: 'uyari', role: 'alert' }, x.message)) }
      } }, [['yok', site ? 'Sitesinde yazıyor' : 'Bilmiyorum'], ['evet', 'Geçiyor'], ['hayir', 'Geçmiyor']].map(([v, y]) => el('option', { value: v, selected: v === (d === true ? 'evet' : d === false ? 'hayir' : 'yok') }, y)))), bag(ara, 'Resmî aramada bak'))
    })))
  ciz()
  return kutu
}
async function kaydet(g) {
  durum.hafiza = await api('hafiza', g)
  if (!durum.kayitli && g.is !== 'kart') yemekler.clear()
  defterSayisi()
}

/** Claude anahtarı yokken yemek seçilmez; Google özetinin yemekten söz eden cümlesi olduğu gibi gösterilir. */
const yemekCumlesi = (metin) => {
  const c = (metin ?? '').split(/(?<=[.!?])\s+/)
  const b = c.find((x) => /öne çıkan (?:\S+ ){0,3}(?:lezzet|tat|yemek)|lezzet|imza tabak/i.test(x))
  return b ? buyut(b) : null
}
function kart(m, o) {
  const kutu = el('article', { class: 'kart' })
  const ciz = () => {
    const ozetten = yemekCumlesi(m.aciklama), k = kayitliMekan(m), menu = menuler.get(m.id), fiyat = o?.fiyat ?? menu?.yemekFiyati?.fiyat
    const yemek = o === undefined ? el('p', { class: 'bekle' }, 'Yemek seçiliyor…')
      : o === null ? (durum.claude || durum.kayitli ? el('p', { class: 'yok' }, 'Yemek seçilemedi.')
          : ozetten ? [el('small', {}, 'Google özetinde yemekler'), el('p', { class: 'ozet' }, ozetten)] : el('p', { class: 'yok' }, 'Google özetinde öne çıkan yemek yazmıyor.'))
        : o.yemek ? [
            el('div', { class: 'kalem' }, el('strong', {}, buyut(o.yemek)), fiyat && el('i'), fiyat && el('span', {}, fiyat)),
            el('p', { class: 'dayanak' }, DAYANAK[o.dayanak]),
          ] : el('p', { class: 'yok' }, 'Kaynakta öne çıkan yemek bulunamadı.')
    kutu.replaceChildren(
      el('h3', {}, m.ad),
      el('p', { class: 'kunye' }, m.puan ? [el('b', {}, `${m.puan.toLocaleString('tr-TR', { minimumFractionDigits: 1 })} ★`), ` ${sayi(m.puanlayan)} kişi puanladı · `] : 'Puan yok · ', `${m.km.toLocaleString('tr-TR')} km`, m.kisiBasi && [' · ', el('span', { class: 'tek' }, `kişi başı ${m.kisiBasi}`)]),
      secim.butce && BUTCE[butceDurumu(m, secim.butce)] ? el('p', { class: 'butce-not' }, BUTCE[butceDurumu(m, secim.butce)]) : '',
      el('div', { class: 'ye' }, o?.yemek && el('small', {}, 'Burada bunu ye'), yemek,
        o?.begenilmedi && el('p', { class: 'uyari' }, 'Geçen sefer bunu beğenmediğinizi yazmıştınız.'),
        o?.sikayet && el('p', { class: 'uyari' }, `Şikâyet: “${o.sikayet}”`)),
      o?.neden ? el('p', { class: 'ozet' }, o.neden) : m.aciklama ? el('details', { class: 'ozet' }, el('summary', {}, durum.ornek ? 'Özetin tamamı' : 'Google özetinin tamamı'), el('p', {}, buyut(m.aciklama))) : '',
      el('div', { class: 'baglar' }, bag(m.baglanti, durum.ornek ? 'Örnek kaynak' : 'Google Maps'), bag(m.yorumlar, durum.ornek ? 'Örnek yorumlar' : 'Google Maps yorumları')),
      kartBolumu(m),
      menu ? menuBolumu(menu, o) : '',
      el('div', { class: 'isler' },
        !menu && el('button', { type: 'button', class: 'duz', onclick: menuAc }, secim.butce ? `${sayi(secim.butce)} TL ile ne yiyebilirim?` : 'Menü ve fiyat'),
        el('button', { type: 'button', class: 'duz', 'aria-pressed': String(k?.durum === 'gitmek_istiyorum'), onclick: () => isle(k?.durum === 'gitmek_istiyorum' ? { is: 'mekan_sil', ad: k.ad } : { is: 'mekan', id: m.id, ad: m.ad, durum: 'gitmek_istiyorum' }) }, 'Gitmek istiyorum'),
        el('button', { type: 'button', class: 'duz', 'aria-pressed': String(k?.durum === 'gittim'), onclick: gittimAc }, 'Gittim')),
    )
  }
  const hata = (e) => kutu.append(el('p', { class: 'uyari', role: 'alert' }, e.message))
  const isle = async (g) => { try { await kaydet(g); ciz() } catch (e) { hata(e) } }
  async function menuAc(e) {
    e.target.disabled = true; e.target.textContent = 'Menü aranıyor…'
    try { menuler.set(m.id, await api(`menu?${new URLSearchParams({ id: m.id, yemek: o?.yemek ?? '', butce: secim.butce ?? '' })}`)); ciz() } catch (x) { ciz(); hata(x) }
  }
  function gittimAc() {
    if (kutu.querySelector('.gittim')) return
    const ne = el('input', { value: o?.yemek ? buyut(o.yemek) : '', maxlength: 120, 'aria-label': 'Ne yediniz?' })
    const bitir = (begendi) => isle({ is: 'mekan', id: m.id, ad: m.ad, durum: 'gittim', yemek: ne.value, begendi })
    kutu.append(el('div', { class: 'gittim' }, el('label', {}, 'Ne yediniz, beğendiniz mi?'), ne,
      el('div', { class: 'satir' }, el('button', { type: 'button', onclick: () => bitir(true) }, 'Beğendim'), el('button', { type: 'button', class: 'duz', onclick: () => bitir(false) }, 'Beğenmedim'))))
    ne.focus()
  }
  ciz()
  return kutu
}
function menuBolumu(menu, o) {
  if (!menu.bulundu) return el('p', { class: 'menu yok' }, 'Menü bulunamadı.')
  return el('div', { class: 'menu' },
    o?.yemek && !o.fiyat && !menu.yemekFiyati && el('p', {}, `${buyut(o.yemek)} için fiyat bulunamadı.`),
    menu.butce && menu.satirlar.length > 0 && el('b', {}, `${sayi(menu.butce)} TL ile yiyebilecekleriniz`),
    menu.satirlar.length ? el('ul', {}, menu.satirlar.map((s) => el('li', {}, s))) : el('p', {}, menu.butce && menu.okunan ? 'Menüde bu bütçeye uyan yemek bulunamadı.' : menu.fiyatVar ? 'Menüdeki fiyatlar okunamadı. Menü sayfasından bakabilirsiniz.' : 'Menüde fiyat yazmıyor.'),
    el('p', {}, bag(menu.kaynaklar[0], 'Restoranın menü sayfası')))
}

/* Açılış: Türkiye haritası, il haritası ve arama */
const sadeAd = (x) => x.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu, '').replace(/ı/g, 'i').replace(/\s+/g, ' ').trim()
const ilceTamAd = (ad, il) => (ad === 'Merkez' ? `${il} Merkez` : `${ad}, ${il}`)
const YERLER = [
  ...TURKIYE.iller.map((i) => ({ ad: i.ad, alt: 'il', il: i.ad, sec: () => ilAc(i.ad) })),
  ...TURKIYE.iller.flatMap((i) => i.ilceler.map((c) => ({ ad: c[0] === 'Merkez' ? `${i.ad} Merkez` : c[0], alt: i.ad, il: i.ad, sec: () => ilceSec(i, c) }))),
]
const adresIli = () => { const [, ad] = location.hash.match(/^#il\/(.+)$/) ?? []; try { return TURKIYE.iller.find((i) => i.ad === decodeURIComponent(ad ?? '')) ?? null } catch { return null } }
const ilYolu = (il) => (il ? '#il/' + encodeURIComponent(il) : '#')
let sinirlar, buyuk = innerWidth < 700
let panel = null // Sağdaki listenin ait olduğu yer: { il, ilce }. il boşsa liste Türkiye haritasının yanında durur.
const mesaj = (m) => { $('#ara-mesaj').textContent = m }
function git(yol) { if ((location.hash || '#') === yol) return goster(); location.hash = yol }
function ilAc(il) { $('#yer').value = ''; $('#adaylar').replaceChildren(); mesaj(''); git(ilYolu(il)) }
async function konumSec(k, il = '', ilce = '') {
  mesaj(`${k.ad} seçiliyor…`)
  try {
    durum.konum = (await api('konum', { ad: k.ad, enlem: k.enlem, boylam: k.boylam })).konum
    listeler.clear(); yemekler.clear(); menuler.clear(); kartBilgi.clear(); acik.clear()
    $('#yanit').hidden = true; $('#s').value = ''; $('#yer').value = ''; $('#adaylar').replaceChildren(); secili = 'hepsi'
    mesaj('')
    panel = { il, ilce }
    await git(ilYolu(il))
  } catch (e) { mesaj(e.message) }
}
const ilceSec = (il, [ad, enlem, boylam]) => konumSec({ ad: ilceTamAd(ad, il.ad), enlem, boylam }, il.ad, ad)
const panelAcik = () => !!panel && panel.il === (adresIli()?.ad ?? '')

function haritaCiz() {
  const svg = $('#harita'), il = adresIli(), c = il ? sinirlar[il.ad] : { ...TURKIYE, ilceler: TURKIYE.iller }
  const k = il && buyuk && c.yakin ? c.yakin : { x: 0, y: 0, w: c.w, h: c.h }, pay = k.w / 150
  const ns = (ad, oz, yazi) => { const n = document.createElementNS('http://www.w3.org/2000/svg', ad); for (const [a, v] of Object.entries(oz)) n.setAttribute(a, v); if (yazi) n.textContent = yazi; return n }
  svg.setAttribute('viewBox', `${k.x - pay} ${k.y - pay} ${k.w + 2 * pay} ${k.h + 2 * pay}`)
  svg.setAttribute('aria-label', il ? `${il.ad} ilçe haritası` : 'Türkiye il haritası')
  svg.classList.toggle('genis', !il)
  const piksel = Math.max(k.w / (svg.clientWidth || 1100), k.h / (svg.clientHeight || 500)) // bir ekran pikselinin haritadaki karşılığı
  const adlar = [] // Adlar bütün şekillerin üstüne çizilir, komşu örtmesin.
  const sekiller = c.ilceler.map((i) => {
    const sec = () => (il ? ilceSec(il, il.ilceler.find((x) => x[0] === i.ad)) : ilAc(i.ad))
    const secilen = il && panelAcik() && panel.ilce === i.ad
    const p = ns('path', { d: i.d, tabindex: 0, role: 'button', 'aria-label': i.ad, class: `b-${(il ?? i).bolge}${secilen ? ' secilen' : ''}` })
    p.append(ns('title', {}, i.ad))
    p.addEventListener('click', sec)
    p.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sec() } })
    // Ad, şeklin içine sığacak en büyük boyda yazılır; okunmayacak kadar küçülürse yalnızca üzerine gelince görünür.
    const boy = Math.min((il ? 17 : 14) * piksel, (i.en * 0.94) / (i.ad.length * 0.52))
    const kucuk = boy < (il ? 9 : 8) * piksel
    const t = ns('text', { x: i.x, y: i.y, 'font-size': (kucuk ? 14 * piksel : boy).toFixed(1), class: (kucuk ? 'gizli' : '') + (secilen ? ' secili' : '') }, i.ad)
    if (!secilen) for (const [olay, ac] of [['mouseenter', 1], ['focus', 1], ['mouseleave', 0], ['blur', 0]]) p.addEventListener(olay, () => t.classList.toggle('secili', !!ac))
    adlar.push(t)
    return p
  })
  svg.replaceChildren(...sekiller, ...adlar)
  $('#yakinlas').hidden = !c.yakin
  $('#yakinlas').textContent = buyuk ? 'Bütün İstanbul' : 'Merkezi büyüt'
  $('#geri').hidden = !il
}
const yenile = () => goster()
function acilisKur() {
  const yer = $('#yer'), kutu = $('#adaylar')
  const satir = (ad, alt, sec) => el('button', { type: 'button', onclick: sec }, ad, alt && el('small', {}, alt))
  // Önce iller, sonra açık olan ilin ilçeleri, sonra ötekiler.
  const eslesen = () => { const a = sadeAd(yer.value), il = adresIli()?.ad; return a ? YERLER.filter((y) => sadeAd(y.ad).startsWith(a) || sadeAd(`${y.ad}, ${y.alt}`) === a).sort((x, y) => (y.alt === 'il') - (x.alt === 'il') || (y.il === il) - (x.il === il)) : [] }
  const goster = (l) => kutu.replaceChildren(...l.slice(0, 7).map((y) => satir(y.ad, y.alt, y.sec)))
  yer.addEventListener('input', () => { mesaj(''); goster(eslesen()) })
  $('#ara').addEventListener('submit', async (e) => {
    e.preventDefault()
    const a = sadeAd(yer.value), l = eslesen(), il = adresIli()?.ad
    if (!a) return mesaj('Bir il, ilçe ya da semt yazın.')
    const tam = l.filter((y) => [sadeAd(y.ad), sadeAd(`${y.ad}, ${y.alt}`)].includes(a))
    const tek = tam.find((y) => y.alt === 'il') ?? tam.find((y) => y.il === il) ?? (tam.length === 1 ? tam[0] : l.length === 1 ? l[0] : null)
    if (tek) return tek.sec()
    if (tam.length) { mesaj('Hangisi?'); return goster(tam) }
    if (durum.ornek) return mesaj('Örnek modda il ve ilçe seçebilirsiniz. Semt araması için Google anahtarı gerekir.')
    kutu.replaceChildren(); mesaj('Aranıyor…')
    try {
      const { adaylar } = await api('konum-bul', { ad: yer.value, il })
      mesaj(adaylar.length ? 'Hangisi?' : 'Bulunamadı. İlçesiyle birlikte yazın, örneğin “Moda, Kadıköy”.')
      const ili = (adres) => TURKIYE.iller.find((i) => sadeAd(adres.split('/').at(-1)) === sadeAd(i.ad))?.ad
      kutu.replaceChildren(...adaylar.map((k) => satir(k.ad, k.adres, () => konumSec(k, ili(k.adres)))))
    } catch (x) { mesaj(x.message) }
  })
  yer.addEventListener('keydown', (e) => { if (e.key === 'Escape') kutu.replaceChildren() })
  $('#yakinlas').onclick = () => { buyuk = !buyuk; haritaCiz() }
  $('#geri').onclick = () => ilAc('')
  $('#panel-kapat').onclick = () => { panel = null; yenile() }
  $('#panel-tum').onclick = () => { location.hash = 'liste' }
  $('#buradan').onclick = () => {
    if (!navigator.geolocation) return mesaj('Tarayıcınız konum vermiyor. İlçe seçin.')
    mesaj('Konumunuz alınıyor…')
    // Konum, tarayıcıdan çıkmadan yaklaşık 1 km'ye yuvarlanır.
    navigator.geolocation.getCurrentPosition(({ coords }) => konumSec({ ad: 'Bulunduğum yer', enlem: +coords.latitude.toFixed(2), boylam: +coords.longitude.toFixed(2) }),
      () => mesaj('Konum alınamadı. Tarayıcıda izin verin ya da ilçe seçin.'), { timeout: 15000 })
  }
  let bekle; addEventListener('resize', () => { clearTimeout(bekle); bekle = setTimeout(() => !$('#acilis').hidden && haritaCiz(), 150) })
}
async function goster() {
  const liste = location.hash === '#liste' && !!durum.konum, il = adresIli()
  if (il) sinirlar ??= (await import('/ilceler.js')).ILCELER
  $('#acilis').hidden = liste; $('#sonuclar').hidden = !liste
  document.body.classList.toggle('acilista', !liste)
  if (liste) { scrollTo(0, 0); $('#konum-ad').textContent = durum.konum; $('#haritaya').href = ilYolu(panel?.il); return listele() }
  sira++
  const acikMi = panelAcik()
  $('#duzen').classList.toggle('panelli', acikMi); $('#panel').hidden = !acikMi
  $('#ara label').textContent = il ? `${il.ad}: hangi ilçe?` : 'Nerede yiyeceksiniz?'
  $('#son').hidden = !durum.konum || acikMi; $('#son').textContent = `Son seçim: ${durum.konum}`
  haritaCiz()
  if (!acikMi) return
  $('#panel-ad').textContent = durum.konum
  const is = listele()
  $('#panel').scrollTop = 0
  if (innerWidth < 900) $('#panel').scrollIntoView({ behavior: 'smooth' })
  return is
}

/* Paneldeki satır: ad, puan, ne yeneceği. Tıklayınca mekânın kartı altında açılır. */
const acik = new Set()
function satirCiz(m) {
  const o = yemekler.get(m.id), li = el('li')
  const ciz = () => li.replaceChildren(
    el('button', { type: 'button', class: 'sira', 'aria-expanded': String(acik.has(m.id)), onclick: () => { acik.has(m.id) ? acik.delete(m.id) : acik.add(m.id); ciz(); li.firstChild.focus() } },
      el('span', { class: 'sira-ad' }, el('b', {}, m.ad), el('i'), el('span', { class: 'puan' }, m.puan ? `${m.puan.toLocaleString('tr-TR', { minimumFractionDigits: 1 })} ★` : 'puansız')),
      (kartYazisi(m) || secim.kart) && el('small', { class: 'butce-not' }, `Yemek kartı: ${kartYazisi(m) || 'bilgi yok'}`),
      secim.butce && el('small', { class: 'butce-not' }, `${BUTCE[butceDurumu(m, secim.butce)] ?? ''} · kişi başı ${m.kisiBasi}`),
      el('small', {}, [o?.yemek && `Ne yenir: ${buyut(o.yemek)}`, m.puanlayan && `${sayi(m.puanlayan)} kişi puanladı`, `${m.km.toLocaleString('tr-TR')} km`].filter(Boolean).join(' · ')),
      o === null && !durum.claude && !durum.kayitli && yemekCumlesi(m.aciklama) && el('small', { class: 'kisa' }, yemekCumlesi(m.aciklama))),
    acik.has(m.id) ? kart(m, o) : '')
  ciz()
  return li
}

/* Aynı seçimler haritanın yanındaki panelde ve liste sayfasında geçerlidir. */
const secim = { sira: 'onerilen', km: 99, puan: 0, butce: null, kart: '', kartsizlar: false }
const BUTCE = { uyar: 'Bütçenize uyar', belki: 'Seçtiğinize göre yetebilir' }
function butceSec(tutar) {
  secim.butce = tutar; menuler.clear()
  for (const f of document.querySelectorAll('.butce')) { f.querySelector('input').value = tutar ?? ''; f.querySelector('.duz').hidden = !tutar; if (!tutar) f.querySelector('p').textContent = '' }
  listele()
}
function butceKur() {
  for (const f of document.querySelectorAll('.butce')) {
    f.addEventListener('submit', (e) => { e.preventDefault(); const t = Number(f.querySelector('input').value); butceSec(t > 0 ? t : null) })
    f.querySelector('.duz').onclick = () => { butceSec(null); f.querySelector('input').focus() }
  }
}
function suzCiz() {
  const kutu = (ad, alan, secenekler) => el('label', {}, ad, el('select', { onchange: (e) => { secim[alan] = ['sira', 'kart'].includes(alan) ? e.target.value : Number(e.target.value); secim.kartsizlar = false; suzCiz(); listele() } },
    secenekler.map(([d, yazi]) => el('option', { value: d, selected: secim[alan] === d }, yazi))))
  for (const s of document.querySelectorAll('.suz')) {
    const odak = [...s.querySelectorAll('select')].indexOf(document.activeElement)
    s.replaceChildren(
      kutu('Sırala', 'sira', Object.entries(SIRALAMA).map(([d, [yazi]]) => [d, yazi])),
      kutu('Uzaklık', 'km', [[99, 'Hepsi'], [1, '1 km içinde'], [2, '2 km içinde'], [3, '3 km içinde']]),
      kutu('Puan', 'puan', [[0, 'Hepsi'], [4, '4,0 ve üstü'], [4.5, '4,5 ve üstü']]),
      kutu('Yemek kartı', 'kart', [['', 'Hepsi'], ...Object.entries(KARTLAR).map(([k, { ad }]) => [k, ad]), ['herhangi', 'Herhangi biri']]))
    if (odak >= 0) s.querySelectorAll('select')[odak].focus()
  }
}
const listeAl = (tur) => { if (!listeler.has(tur)) listeler.set(tur, api('mekanlar?tur=' + tur).catch((e) => { listeler.delete(tur); throw e })); return listeler.get(tur) }

let sira = 0
async function listele() {
  const no = ++sira, tek = secili !== 'hepsi'
  // Aynı liste iki yerde gösterilir: haritanın yanında satır satır, kendi sayfasında kart kart.
  const yan = !$('#acilis').hidden, yer = $(yan ? '#panel-liste' : '#liste'), nav = $(yan ? '#panel-turler' : '#turler')
  const gizli = durum.turler.slice(SIK)
  const gorunen = [{ id: 'hepsi', ad: 'Hepsi' }, ...durum.turler.slice(0, SIK), ...(tumTurler ? gizli : gizli.filter((t) => t.id === secili))]
  nav.replaceChildren(...gorunen.map((t) => el('button', { type: 'button', class: 'duz', 'aria-pressed': String(t.id === secili), onclick: () => { secili = t.id; listele() } }, t.ad)),
    el('button', { type: 'button', class: 'dahasi', 'aria-expanded': String(tumTurler), onclick: () => { tumTurler = !tumTurler; listele(); nav.querySelector('.dahasi').focus() } }, tumTurler ? 'Daha az göster' : `Diğer türler (${gizli.length})`))
  const turler = tek ? durum.turler.filter((t) => t.id === secili) : durum.ornek ? durum.turler.slice(0, SIK) : durum.turler.slice(0, ILK)
  if (!turler.every((t) => listeler.has(t.id))) yer.replaceChildren(el('p', { class: 'bekle' }, 'Mekânlar aranıyor…'))
  const gelen = await Promise.allSettled(turler.map((t) => listeAl(t.id)))
  if (no !== sira) return
  if (secim.kart) {
    const bakilacak = [...new Set(gelen.flatMap((g) => (g.value ?? []).map((m) => m.id)))].filter((id) => !kartBilgi.has(id))
    if (bakilacak.length) {
      yer.replaceChildren(el('p', { class: 'bekle' }, 'Restoranların sitelerinde yemek kartı bilgisi aranıyor…'))
      try { for (const [id, l] of Object.entries(await api('kartlar', { idler: bakilacak }))) kartBilgi.set(id, l) } catch { /* Site bilgisi alınamazsa yalnızca sizin işaretleriniz kullanılır. */ }
      if (no !== sira) return
    }
  }
  const kartsiz = new Set()
  const kartSuz = (l) => (!secim.kart ? l : l.filter((m) => { const d = kartUyar(m, secim.kart); if (d === 'bilinmiyor') kartsiz.add(m.id); return d === 'evet' || (d === 'bilinmiyor' && secim.kartsizlar) }))
  const gosterilen = new Set()
  const gruplar = turler.map((t, i) => {
    if (gelen[i].status === 'rejected') return { t, hata: gelen[i].reason.message }
    // "Hepsi" görünümünde bir mekân yalnızca ilk bulunduğu türde görünür.
    const l = kartSuz(sirala(gelen[i].value, secim)).filter((m) => tek || !gosterilen.has(m.id))
    const g = tek ? l : l.slice(0, 3)
    g.forEach((m) => gosterilen.add(m.id))
    return { t, l: g, fazla: l.length > g.length }
  })
  if (secim.butce) {
    const hepsi = new Map(gelen.flatMap((g) => (g.value ?? []).map((m) => [m.id, m]))), bilinmeyen = [...hepsi.values()].filter((m) => !m.kisiBasi).length
    for (const p of document.querySelectorAll('.butce p')) p.textContent = 'Fiyatlar Google’daki kişi başı aralıktır.' + (bilinmeyen ? ` Fiyatı bilinmeyen ${bilinmeyen} mekân gösterilmiyor.` : '')
  }
  const ciz = () => {
    if (no !== sira) return
    const hatalar = [...new Set(gruplar.map((g) => g.hata).filter(Boolean))]
    yer.replaceChildren(
      ...hatalar.map((h) => el('p', { class: 'hata', role: 'alert' }, h)),
      ...gruplar.filter((g) => !g.hata && (tek || g.l.length)).map(({ t, l, fazla }) => el('section', { class: 'grup' },
        el('div', { class: 'grup-bas' }, el('h2', {}, t.ad), fazla && el('button', { type: 'button', class: 'duz', onclick: () => { secili = t.id; listele(); yan ? ($('#panel').scrollTop = 0) : scrollTo(0, 0) } }, 'Hepsini göster')),
        l.length ? (yan ? el('ol', { class: 'siralar' }, l.map(satirCiz)) : el('div', { class: 'kartlar' }, l.map((m) => kart(m, yemekler.get(m.id))))) : el('p', { class: 'yok' }, secim.km < 99 || secim.puan || secim.butce || secim.kart ? 'Bu seçimlere uyan mekân yok.' : durum.ornek ? 'Örnek veride bu türden mekân yok.' : 'Sonuç bulunamadı.'))),
      !tek && !hatalar.length && !gruplar.some((g) => g.l?.length) ? el('p', { class: 'yok' }, 'Bu seçimlere uyan mekân yok.') : '',
      kartsiz.size ? el('p', { class: 'yok kartsiz' }, `${kartsiz.size} mekânda ${KARTLAR[secim.kart]?.ad ?? 'yemek kartı'} bilgisi yok. `, el('button', { type: 'button', class: 'duz', onclick: () => { secim.kartsizlar = !secim.kartsizlar; listele() } }, secim.kartsizlar ? 'Onları gizle' : 'Onları da göster')) : '',
      !tek && !durum.ornek ? el('p', { class: 'yok' }, 'Diğer türler için yukarıdan seçin.') : '')
  }
  ciz()
  const eksik = gruplar.flatMap((g) => g.l ?? []).filter((m) => !yemekler.has(m.id)).map((m) => m.id)
  if (!eksik.length) return
  let mesaj
  try { for (const o of (await api('yemekler', { idler: eksik })).oneriler) yemekler.set(o.mekan_id, o) } catch (e) { mesaj = e.message }
  for (const id of eksik) if (!yemekler.has(id)) yemekler.set(id, null)
  ciz()
  if (mesaj) { eksik.forEach((id) => yemekler.get(id) === null && yemekler.delete(id)); if (no === sira) yer.prepend(el('p', { class: 'hata', role: 'alert' }, mesaj)) }
}

async function sor(soru) {
  const y = $('#yanit'), d = $('#soru button')
  y.hidden = false; d.disabled = true
  y.replaceChildren(el('p', { class: 'bekle' }, 'Çevrenize bakıyorum…'))
  try {
    const c = await api('sor', { soru })
    if (c.hafiza) { durum.hafiza = c.hafiza; defterSayisi() }
    y.replaceChildren(c.kayitli ? el('p', { class: 'kaynakli' }, 'Önceden kaydedilmiş örnek yanıt') : '', el('p', {}, c.metin), el('div', { class: 'kartlar' }, c.oneriler.map((o) => kart({ ...o, id: o.mekan_id }, o))))
  } catch (e) { y.replaceChildren(el('p', { class: 'hata', role: 'alert' }, e.message)) }
  d.disabled = false
}

const defterSayisi = () => { const n = durum.hafiza.mekanlar.length + durum.hafiza.tercihler.length; $('#defter-sayi').textContent = n ? `(${n})` : '' }
function defterCiz() {
  const { mekanlar, tercihler } = durum.hafiza
  const sil = (g) => el('button', { type: 'button', class: 'duz', onclick: async () => { await kaydet(g); defterCiz() } }, 'Sil')
  const bolum = (ad, d) => { const l = mekanlar.filter((m) => m.durum === d); return [el('h3', {}, ad), l.length ? el('ul', {}, l.map((m) => el('li', {}, el('div', {}, m.ad, m.yemekler.length ? el('p', {}, m.yemekler.map((y) => y.ad + (y.begendi === true ? ' (beğendim)' : y.begendi === false ? ' (beğenmedim)' : '')).join(', ')) : ''), sil({ is: 'mekan_sil', ad: m.ad })))) : el('p', {}, 'Henüz yok.')] }
  const yeni = el('input', { maxlength: 120, placeholder: 'Örneğin: acı yemiyorum', 'aria-label': 'Yeni tercih' })
  $('#defter').replaceChildren(
    el('div', { class: 'ust' }, el('h2', { id: 'defter-baslik' }, 'Defterim'), el('button', { type: 'button', class: 'duz', onclick: () => $('#defter').close() }, 'Kapat')),
    el('p', {}, 'Bilgisayarınızda saklanır. Öneri istediğinizde özeti Claude’a gönderilir.'),
    el('h3', {}, 'Tercihlerim'),
    tercihler.length ? el('ul', {}, tercihler.map((t) => el('li', {}, t, sil({ is: 'tercih_sil', tercih: t })))) : '',
    el('form', { class: 'satir', onsubmit: async (e) => { e.preventDefault(); if (yeni.value.trim()) { await kaydet({ is: 'tercih', tercih: yeni.value }); defterCiz() } } }, yeni, el('button', {}, 'Ekle')),
    ...bolum('Gitmek istediklerim', 'gitmek_istiyorum'), ...bolum('Gittiklerim', 'gittim'))
}

try {
  durum = await api('durum')
  defterSayisi()
  const not = durum.ornek ? 'Örnek veri: buradaki bütün mekânlar, yorumlar ve fiyatlar uydurmadır.' + (durum.kayitli ? ' Yemek seçimleri ve yanıtlar önceden kaydedildi.' : '')
    : durum.claude ? '' : 'Mekânlar, puanlar ve özetler Google Haritalar’dan gelir. “Burada bunu ye” önerisi ve soru kutusu için Claude anahtarı eklenmeli.'
  $('#bildirim').hidden = !not; $('#bildirim').textContent = not
  $('.ornek-not').hidden = !durum.ornek
  $('#hazir').replaceChildren(...(durum.sorular ?? ['Yakında iyi lahmacun nerede?', 'Akşam balık yemek istiyorum', 'Bugün ne yesem?']).map((s) => el('button', { type: 'button', class: 'duz', onclick: () => { $('#s').value = s; sor(s) } }, s)))
  $('#soru').addEventListener('submit', (e) => { e.preventDefault(); if ($('#s').value.trim()) sor($('#s').value) })
  suzCiz(); butceKur()
  $('#son').onclick = () => { location.hash = 'liste' }
  $('#defter-ac').onclick = () => { defterCiz(); $('#defter').showModal() }
  $('#defter').onclose = () => { if (!$('#sonuclar').hidden || panelAcik()) listele() }
  acilisKur()
  addEventListener('hashchange', goster)
  await goster()
} catch (e) { $('#genel-hata').hidden = false; $('#genel-hata').textContent = e.message }
