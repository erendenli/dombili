// Yerel arayüz. Kullanım: node src/server.js [--ornek] [--acma]
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { ajanAc } from './ajan.js'
import { KullaniciHatasi, claudeVar, konumGecerli, konumOku, konumYaz, kok } from './ayar.js'
import { fiyatBul, fiyatliSatirlar, onerileriDenetle } from './denetim.js'
import { hafizaAc } from './hafiza.js'
import { kaynakAc } from './kaynak.js'
import { KARTLAR, kartlariBul } from '../public/kartlar.js'
import { menuBul, siteKartlari } from './menu.js'
import { sade } from './metin.js'

// [kimlik, ekrandaki ad, Google'da aranan söz]. İlk 10 tür her zaman görünür, kalanı "Diğer türler" altındadır.
export const TURLER = [
  ['kebap', 'Kebap', 'kebapçı'], ['doner', 'Döner', 'dönerci'], ['pide', 'Pide ve lahmacun', 'pideci'], ['balik', 'Balık', 'balık restoranı'],
  ['kofte', 'Köfte', 'köfteci'], ['ev', 'Ev yemekleri', 'ev yemekleri'], ['kahvalti', 'Kahvaltı', 'kahvaltı'],
  ['burger', 'Hamburger', 'hamburger'], ['pizza', 'Pizza', 'pizza'], ['tatli', 'Tatlı', 'tatlıcı'],
  ['kafe', 'Kafe', 'kafe'], ['dunya-mutfagi', 'Dünya mutfağı', 'dünya mutfağı restoranı'], ['firin', 'Fırın', 'fırın'], ['pastane', 'Pastane', 'pastane'], ['borek', 'Börek', 'börekçi'],
  ['cigkofte', 'Çiğköfte', 'çiğköfte'], ['meyhane', 'Meyhane', 'meyhane'], ['esnaf-lokantasi', 'Esnaf lokantası', 'esnaf lokantası'], ['sandvic-ve-tost', 'Sandviç ve tost', 'tost ve sandviç'], ['tavuk', 'Tavuk', 'tavuk restoranı'],
  ['dondurma', 'Dondurma', 'dondurmacı'], ['et', 'Et', 'et restoranı'], ['durum', 'Dürüm', 'dürümcü'], ['waffle', 'Waffle', 'waffle'], ['pilav', 'Pilav', 'pilavcı'],
  ['baklava', 'Baklava', 'baklavacı'], ['ocakbasi', 'Ocakbaşı', 'ocakbaşı'], ['kokorec', 'Kokoreç', 'kokoreççi'], ['corba', 'Çorba', 'çorbacı'], ['manti', 'Mantı', 'mantıcı'],
  ['tantuni', 'Tantuni', 'tantuni'], ['lahmacun', 'Lahmacun', 'lahmacun'], ['izgara', 'Izgara', 'ızgara restoranı'], ['ciger', 'Ciğer', 'ciğerci'], ['yoresel', 'Yöresel', 'yöresel yemekler'],
  ['kunefe', 'Künefe', 'künefe'], ['cikolata', 'Çikolata', 'çikolatacı'], ['cag-kebap', 'Cağ kebap', 'cağ kebabı'], ['sushi', 'Sushi', 'sushi'], ['iskembe', 'İşkembe', 'işkembeci'],
  ['profiterol', 'Profiterol', 'profiterol'], ['iskender', 'İskender', 'iskender'], ['fast-food', 'Fast food', 'fast food'], ['kadayif', 'Kadayıf', 'kadayıf'], ['makarna', 'Makarna', 'makarna'],
  ['kavurma', 'Kavurma', 'kavurma'], ['gozleme', 'Gözleme', 'gözleme'], ['helva', 'Helva', 'helva'], ['bosnak-boregi', 'Boşnak böreği', 'boşnak böreği'], ['meze', 'Meze', 'meze'],
  ['simit', 'Simit', 'simitçi'], ['etli-ekmek', 'Etli ekmek', 'etli ekmek'], ['muhallebi', 'Muhallebi', 'muhallebici'], ['kuru-fasulye', 'Kuru fasulye', 'kuru fasulye'], ['kelle-paca', 'Kelle paça', 'kelle paça'],
  ['kumpir', 'Kumpir', 'kumpir'], ['saglikli', 'Sağlıklı', 'sağlıklı yemek'], ['ekler', 'Ekler', 'ekler'], ['sakatat', 'Sakatat', 'sakatatçı'], ['midye', 'Midye', 'midyeci'],
  ['sutlac', 'Sütlaç', 'sütlaç'], ['buryan', 'Büryan', 'büryan'], ['beyran', 'Beyran', 'beyran'], ['sirdan', 'Şırdan', 'şırdan'], ['aspava', 'Aspava', 'aspava'],
  ['lokma', 'Lokma', 'lokma tatlısı'], ['sogus', 'Söğüş', 'söğüş'], ['katmer', 'Katmer', 'katmer'], ['alabalik', 'Alabalık', 'alabalık'],
].map(([id, ad, aranan]) => ({ id, ad, aranan }))

const DOSYALAR = { '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/harita.js': ['harita.js', 'text/javascript'], '/ilceler.js': ['ilceler.js', 'text/javascript'], '/simge.svg': ['simge.svg', 'image/svg+xml'], '/kartlar.js': ['kartlar.js', 'text/javascript'], '/sirala.js': ['sirala.js', 'text/javascript'], '/style.css': ['style.css', 'text/css'] }
const json = (y) => JSON.parse(readFileSync(y, 'utf8'))

export function uygulamaAc({ ornek, konum, kaynak, hafiza, ajan, claude = claudeVar(), izDosyasi = null, konumKaydet = () => {} }) {
  kaynak ??= kaynakAc({ ornek, konum })
  hafiza ??= hafizaAc(kok + `data/private/${ornek ? 'ornek-' : ''}hafiza.json`)
  const ajanGetir = () => (ajan ??= ajanAc({ kaynak, hafiza }))
  // Örnek modda Claude anahtarı yoksa önceden alınmış yanıtlar gösterilir. Bunlar da denetimden geçer.
  const kayitYolu = kok + 'data/sample/yanitlar.json'
  const kayit = ornek && !claude && existsSync(kayitYolu) ? json(kayitYolu) : null
  const listeler = new Map(), secimler = new Map()

  const menuGetir = async (m) => {
    if (m.menu === undefined) m.menu = await (kaynak.menuOku ? kaynak.menuOku(m) : m.site ? menuBul(m.site) : null)
    return m.menu
  }
  const disari = ({ menu, kartlar, aciklama, ...m }) => ({ ...m, aciklama })
  const uyar = (o) => {
    const eski = hafiza.oku().mekanlar.find((m) => m.id === o.mekan_id || sade(m.ad) === sade(o.ad))
    const begenilmedi = !!o.yemek && !!eski?.yemekler.some((y) => y.begendi === false && sade(y.ad) === sade(o.yemek))
    return { ...o, begenilmedi }
  }
  const izYaz = (i) => {
    if (!izDosyasi) return
    mkdirSync(kok + 'data/private', { recursive: true })
    appendFileSync(izDosyasi, JSON.stringify({ zaman: new Date().toISOString(), ...i }) + '\n')
  }

  const yollar = {
    'GET /api/durum': () => ({ ornek: !!ornek, claude, kayitli: !!kayit, yaricapKm: kaynak.yaricapKm, turler: TURLER.map(({ id, ad }) => ({ id, ad })), sorular: kayit?.sorular.map((s) => s.soru) ?? null, konum: kaynak.konum?.ad ?? null, hafiza: hafiza.oku() }),

    async 'POST /api/konum-bul'(_, { ad, il }) {
      ad = String(ad ?? '').trim().slice(0, 100)
      if (ad.length < 2) throw new KullaniciHatasi('Bir semt ya da meydan adı yazın.')
      return { adaylar: await kaynak.konumBul(ad, String(il ?? '').trim().slice(0, 40)) }
    },

    'POST /api/konum'(_, { ad, enlem, boylam }) {
      ad = String(ad ?? '').trim().slice(0, 100)
      const k = { ad, enlem, boylam }
      if (!ad || !konumGecerli(k)) throw new KullaniciHatasi('Bu konum kullanılamadı.')
      kaynak.konumDegistir(k)
      konumKaydet(k)
      listeler.clear(); secimler.clear()
      return { konum: ad }
    },

    async 'GET /api/mekanlar'({ tur }) {
      const t = TURLER.find((t) => t.id === tur)
      if (!t) throw new KullaniciHatasi('Bu yemek türü yok.')
      if (!listeler.has(tur)) {
        const is = kaynak.ara([t.aranan])
        listeler.set(tur, is)
        const sil = () => listeler.get(tur) === is && listeler.delete(tur)
        is.then((m) => m.length || sil(), sil) // Boş ya da hatalı arama yeniden denenebilsin.
      }
      return (await listeler.get(tur)).map(disari)
    },

    async 'POST /api/yemekler'(_, { idler }) {
      if (!Array.isArray(idler) || idler.length > 30) throw new KullaniciHatasi('Liste okunamadı.')
      const mekanlar = [...new Set(idler)].map((id) => kaynak.bilinen.get(id)).filter(Boolean)
      const eksik = mekanlar.filter((m) => !secimler.has(m.id))
      if (eksik.length) {
        const basla = Date.now()
        let sonuc
        if (kayit) sonuc = onerileriDenetle(kayit.yemekler.filter((o) => eksik.some((m) => m.id === o.mekan_id)), kaynak.bilinen)
        else if (!claude && !ajan) return { oneriler: [], anahtarYok: true }
        else sonuc = await ajanGetir().yemekSec(eksik)
        for (const o of sonuc.gecen ?? sonuc.oneriler) secimler.set(o.mekan_id, o)
        if (!kayit) izYaz({ is: 'yemek_sec', mekan: eksik.length, elenen: sonuc.elenen.map((e) => e.neden), ms: Date.now() - basla })
      }
      return { oneriler: mekanlar.map((m) => secimler.get(m.id)).filter(Boolean).map(uyar) }
    },

    // Restoranın kendi sitesinde ya da Google özetinde adı geçen yemek kartları. Google'a istek gitmez.
    async 'POST /api/kartlar'(_, { idler }) {
      if (!Array.isArray(idler) || idler.length > 200) throw new KullaniciHatasi('Liste okunamadı.')
      const mekanlar = [...new Set(idler)].map((id) => kaynak.bilinen.get(id)).filter(Boolean)
      await Promise.all(mekanlar.map(async (m) => {
        m.kartlar ??= [...new Set([...kartlariBul(m.aciklama), ...(kaynak.kartOku ? await kaynak.kartOku(m) : m.site ? await siteKartlari(m.site) : [])])]
      }))
      return Object.fromEntries(mekanlar.map((m) => [m.id, m.kartlar]))
    },

    async 'GET /api/menu'({ id, yemek, butce }) {
      const m = kaynak.bilinen.get(id)
      if (!m) throw new KullaniciHatasi('Bu mekân bilinmiyor.')
      const menu = await menuGetir(m)
      if (!menu) return { bulundu: false }
      let satirlar = fiyatliSatirlar(menu)
      const b = Number(butce) || null, okunan = satirlar.length > 0
      if (b) satirlar = satirlar.filter((s) => s.tutar > 0 && s.tutar <= b).sort((x, y) => y.tutar - x.tutar)
      return { bulundu: true, fiyatVar: menu.fiyatVar, kaynaklar: menu.sayfalar.map((s) => s.kaynak), yemekFiyati: yemek ? fiyatBul(menu, yemek) : null, butce: b, okunan, satirlar: satirlar.slice(0, 12).map((s) => s.yazi) }
    },

    async 'POST /api/sor'(_, { soru }) {
      soru = String(soru ?? '').trim().slice(0, 500)
      if (!soru) throw new KullaniciHatasi('Bir soru yazın.')
      if (kayit) {
        const k = kayit.sorular.find((s) => sade(s.soru) === sade(soru))
        if (!k) throw new KullaniciHatasi('Örnek modda Claude anahtarı olmadan yalnızca hazır sorular yanıtlanır. Kendi sorunuz için .env dosyasına anahtar ekleyin.')
        await kaynak.ara(TURLER.map((t) => t.aranan))
        for (const o of k.oneriler) if (o.fiyat) await menuGetir(kaynak.bilinen.get(o.mekan_id) ?? {})
        return { metin: k.metin, oneriler: onerileriDenetle(k.oneriler, kaynak.bilinen).gecen.map(uyar), kayitli: true }
      }
      if (!claude && !ajan) throw new KullaniciHatasi('Soru sormak için .env dosyasındaki ANTHROPIC_API_KEY satırına Claude anahtarınızı ekleyin, sonra uygulamayı yeniden başlatın.')
      const basla = Date.now()
      const y = await ajanGetir().sor(soru)
      izYaz({ is: 'soru', araclar: y.izler, elenen: y.elenen.map((e) => e.neden), metinDegisti: y.metinDegisti, ms: Date.now() - basla })
      return { metin: y.metin, oneriler: y.oneriler.map(uyar), hafiza: hafiza.oku() }
    },

    'POST /api/hafiza'(_, g) {
      const yazi = (s) => (typeof s === 'string' && s.trim() ? s.trim().slice(0, 120) : null)
      const ad = yazi(g.ad), tercih = yazi(g.tercih)
      if (g.is === 'mekan' && ad && ['gittim', 'gitmek_istiyorum'].includes(g.durum)) {
        hafiza.mekanKaydet({ id: yazi(g.id), ad, durum: g.durum, yemek: yazi(g.yemek), begendi: typeof g.begendi === 'boolean' ? g.begendi : null })
      } else if (g.is === 'mekan_sil' && ad) hafiza.mekanSil(ad)
      else if (g.is === 'kart' && ad && Object.hasOwn(KARTLAR, g.kart) && [true, false, null].includes(g.gecer)) { hafiza.kartKaydet({ id: yazi(g.id), ad, kart: g.kart, gecer: g.gecer }); return hafiza.oku() }
      else if (g.is === 'tercih' && tercih) hafiza.tercihEkle(tercih)
      else if (g.is === 'tercih_sil' && tercih) hafiza.tercihSil(tercih)
      else throw new KullaniciHatasi('Kaydedilemedi: bilgi eksik.')
      if (!kayit) secimler.clear() // Yeni zevk bilgisi sonraki seçimlere yansısın.
      return hafiza.oku()
    },
  }

  return createServer(async (q, r) => {
    const yaz = (kod, govde, tur = 'application/json') => {
      r.writeHead(kod, {
        'Content-Type': tur + '; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      })
      r.end(tur === 'application/json' ? JSON.stringify(govde) : govde)
    }
    try {
      // Başka bir site tarayıcı üzerinden bu uygulamaya istek atamasın.
      if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(q.headers.host ?? '')) return yaz(403, { hata: 'İzin yok.' })
      const u = new URL(q.url, 'http://localhost')
      if (q.method === 'GET' && DOSYALAR[u.pathname]) {
        const [ad, tur] = DOSYALAR[u.pathname]
        return yaz(200, readFileSync(kok + 'public/' + ad), tur)
      }
      const is = yollar[`${q.method} ${u.pathname}`]
      if (!is) return yaz(404, { hata: 'Bulunamadı.' })
      let govde = {}
      if (q.method === 'POST') {
        if (!/^application\/json/.test(q.headers['content-type'] ?? '')) return yaz(415, { hata: 'İstek okunamadı.' })
        let m = ''
        for await (const p of q) if ((m += p).length > 20000) return yaz(413, { hata: 'İstek çok uzun.' })
        try { govde = JSON.parse(m) ?? {} } catch { return yaz(400, { hata: 'İstek okunamadı.' }) }
      }
      yaz(200, await is(Object.fromEntries(u.searchParams), govde))
    } catch (e) {
      if (!(e instanceof KullaniciHatasi)) console.error(e)
      yaz(e instanceof KullaniciHatasi ? 400 : 500, { hata: e instanceof KullaniciHatasi ? e.message : 'Beklenmeyen bir hata oldu.' })
    }
  })
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  // Google anahtarı yoksa uygulama örnek veriyle açılır.
  let ornek = process.argv.includes('--ornek')
  if (!ornek && !process.env.GOOGLE_MAPS_API_KEY) { console.log('Google anahtarı yok. Örnek veri gösteriliyor.'); ornek = true }
  const port = Number(process.env.PORT) || 4322
  const s = uygulamaAc({ ornek, konum: ornek ? null : konumOku(), konumKaydet: ornek ? undefined : konumYaz, izDosyasi: kok + 'data/private/izler.jsonl' })
  s.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `${port} numaralı kapı dolu. Uygulama başka bir terminalde açık olabilir: http://localhost:${port}\nYeniden başlatmak için önce o terminalde Ctrl+C'ye basın.` : e.message); process.exit(1) })
  s.listen(port, '127.0.0.1', () => {
    const adres = `http://localhost:${port}`
    console.log(`Dombili hazır: ${adres}${ornek ? ' (örnek veri)' : ''}`)
    if (process.argv.includes('--acma')) return
    const [k, a] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', adres]] : process.platform === 'darwin' ? ['open', [adres]] : ['xdg-open', [adres]]
    spawn(k, a, { stdio: 'ignore', detached: true }).on('error', () => {}).unref()
  })
}
