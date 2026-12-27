// Türkiye haritasını üretir: node scripts/harita-yap.js <TUR-ADM1.geojson> <TUR-ADM2.geojson> <osm-merkezler.json>
// Sınırlar geoBoundaries (gbOpen TUR ADM1 ve ADM2), ilçe merkezleri Overpass; hepsinin kaynağı © OpenStreetMap katkıda bulunanları.
// Overpass sorgusu:
//   [out:json];area["ISO3166-1"="TR"][admin_level=2]->.a;rel(area.a)[boundary=administrative][admin_level=6]->.r;
//   node(r.r:"admin_centre")->.m;.m out;.r out body;node(area.a)[place~"^(city|town|suburb)$"];out;
import { readFileSync, writeFileSync } from 'node:fs'

const BOLGE = {
  marmara: 'Balıkesir Bilecik Bursa Çanakkale Edirne İstanbul Kırklareli Kocaeli Sakarya Tekirdağ Yalova',
  ege: 'Afyonkarahisar Aydın Denizli İzmir Kütahya Manisa Muğla Uşak',
  akdeniz: 'Adana Antalya Burdur Hatay Isparta Kahramanmaraş Mersin Osmaniye',
  ic: 'Aksaray Ankara Çankırı Eskişehir Karaman Kayseri Kırıkkale Kırşehir Konya Nevşehir Niğde Sivas Yozgat',
  karadeniz: 'Amasya Artvin Bartın Bayburt Bolu Çorum Düzce Giresun Gümüşhane Karabük Kastamonu Ordu Rize Samsun Sinop Tokat Trabzon Zonguldak',
  dogu: 'Ağrı Ardahan Bingöl Bitlis Elazığ Erzincan Erzurum Hakkari Iğdır Kars Malatya Muş Tunceli Van',
  guneydogu: 'Adıyaman Batman Diyarbakır Gaziantep Kilis Mardin Siirt Şanlıurfa Şırnak',
}
const bolgesi = Object.fromEntries(Object.entries(BOLGE).flatMap(([b, l]) => l.split(' ').map((il) => [il, b])))
// Kaynakta İngilizce ya da eksik harfli yazılmış adlar
const DUZELT = { 'Hakkâri': 'Hakkari', 'Prince Islands': 'Adalar', Imbros: 'Gökçeada', Ulukisla: 'Ulukışla', Ayvacik: 'Ayvacık', 'İbradi': 'İbradı', 'Karakeçeli': 'Karakeçili', 'Şarkîkaraağaç': 'Şarkikaraağaç', 'Gediz Merkez': 'Gediz' }
const ilceAdi = (ad, il) => DUZELT[ad] ?? (ad === il || /merkez|district/i.test(ad) ? 'Merkez' : ad)

// İstanbul'un merkezleri elle yazıldı: çoğu ilçede OpenStreetMap noktası belediye binası, burada çarşı. Değerler yaklaşıktır.
const ISTANBUL = {
  Adalar: [40.87, 29.13], Arnavutköy: [41.18, 28.74], Ataşehir: [40.99, 29.12], Avcılar: [40.98, 28.72], Bağcılar: [41.04, 28.85], Bahçelievler: [41.0, 28.86],
  Bakırköy: [40.98, 28.87], Başakşehir: [41.09, 28.8], Bayrampaşa: [41.04, 28.91], Beşiktaş: [41.05, 29.01], Beykoz: [41.13, 29.1], Beylikdüzü: [41.0, 28.64],
  Beyoğlu: [41.03, 28.98], Büyükçekmece: [41.02, 28.58], Çatalca: [41.14, 28.46], Çekmeköy: [41.04, 29.18], Esenler: [41.04, 28.88], Esenyurt: [41.03, 28.68],
  Eyüpsultan: [41.05, 28.93], Fatih: [41.02, 28.95], Gaziosmanpaşa: [41.06, 28.91], Güngören: [41.02, 28.88], Kadıköy: [40.99, 29.03], Kağıthane: [41.08, 28.97],
  Kartal: [40.89, 29.19], Küçükçekmece: [41.0, 28.78], Maltepe: [40.93, 29.13], Pendik: [40.88, 29.23], Sancaktepe: [41.0, 29.23], Sarıyer: [41.17, 29.05],
  Silivri: [41.07, 28.25], Sultanbeyli: [40.97, 29.26], Sultangazi: [41.11, 28.87], Şile: [41.17, 29.61], Şişli: [41.06, 28.99], Tuzla: [40.82, 29.3],
  Ümraniye: [41.02, 29.1], Üsküdar: [41.02, 29.02], Zeytinburnu: [40.99, 28.9],
}
const sade = (s) => s.toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu, '').replace(/ı/g, 'i')
const halkalar = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map((p) => p[0])
const icinde = ([x, y], h) => h.reduce((s, [ax, ay], i) => { const [bx, by] = h[(i || h.length) - 1]; return (ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax ? !s : s }, false)
const oku = (n) => JSON.parse(readFileSync(process.argv[n], 'utf8'))
const kutusu = (hh) => hh.flat().reduce(([a, b, c, d], [x, y]) => [Math.min(a, x), Math.min(b, y), Math.max(c, x), Math.max(d, y)], [Infinity, Infinity, -Infinity, -Infinity])
const sekil = (f) => { const h = halkalar(f.geometry); return { ad: f.properties.shapeName, h, k: kutusu(h) } }
const kapsar = (s, p) => p[0] >= s.k[0] && p[0] <= s.k[2] && p[1] >= s.k[1] && p[1] <= s.k[3] && s.h.some((h) => icinde(p, h))

/** Halkanın yatayda en geniş yeri: ad oraya yazılır, en oraya sığabilecek genişliktir. */
function genisYer(hh) {
  let en = 0, x = 0, y = 0
  for (const n of hh) {
    const [, ust, , alt] = kutusu([n])
    for (let o = 0.3; o <= 0.71; o += 0.05) {
      const Y = ust + (alt - ust) * o + (alt - ust) * 1e-4
      const kesim = n.flatMap(([ax, ay], i) => { const [bx, by] = n[(i + 1) % n.length]; return (ay > Y) !== (by > Y) ? [ax + ((bx - ax) * (Y - ay)) / (by - ay)] : [] }).sort((a, b) => a - b)
      for (let k = 0; k + 1 < kesim.length; k += 2) if (kesim[k + 1] - kesim[k] > en) { en = kesim[k + 1] - kesim[k]; x = (kesim[k + 1] + kesim[k]) / 2; y = Y }
    }
  }
  return { x, y, en }
}

function ciz(sekiller, w, enCokH = Infinity) {
  const [b0, e0, b1, e1] = kutusu(sekiller.flatMap((s) => s.h)), kx = Math.cos(((e0 + e1) / 2) * (Math.PI / 180))
  const olcek = Math.min(w / ((b1 - b0) * kx), enCokH / (e1 - e0))
  const nokta = ([x, y]) => [Math.round((x - b0) * kx * olcek), Math.round((e1 - y) * olcek)]
  const parcalar = sekiller.map((s) => {
    // Bütün şekiller aynı ızgaraya yuvarlandığı için komşu sınırlar arasında boşluk kalmaz.
    const hh = s.h.map((r) => {
      const n = r.map(nokta).filter((p, i, a) => !i || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1])
      return n.filter((p, i) => { const a = n[i - 1], c = n[i + 1]; return !a || !c || (p[0] - a[0]) * (c[1] - p[1]) !== (p[1] - a[1]) * (c[0] - p[0]) })
    }).filter((n) => n.length > 3)
    const { x, y, en } = genisYer(hh)
    return { ad: s.ad, d: hh.map((n) => 'M' + n[0].join(' ') + n.slice(1).map((p, i) => 'l' + (p[0] - n[i][0]) + ' ' + (p[1] - n[i][1])).join('') + 'z').join(''), x: Math.round(x), y: Math.round(y), en: Math.round(en) }
  })
  return { w: Math.round((b1 - b0) * kx * olcek), h: Math.round((e1 - e0) * olcek), parcalar, nokta }
}

const iller = oku(2).features.map(sekil).map((s) => ({ ...s, ad: DUZELT[s.ad] ?? s.ad, ilceler: [] })).sort((a, b) => a.ad.localeCompare(b.ad, 'tr'))
for (const s of oku(3).features.map(sekil)) {
  const { x, y } = genisYer(s.h), il = iller.find((i) => kapsar(i, [x, y]))
  if (!il) throw new Error('İli bulunamadı: ' + s.ad)
  il.ilceler.push({ ...s, ad: ilceAdi(s.ad, il.ad), orta: [x, y] })
}

const osm = oku(4).elements, dugum = new Map(osm.filter((e) => e.type === 'node').map((n) => [n.id, { p: [n.lon, n.lat], ad: n.tags?.name ?? '', tur: n.tags?.place }]))
const resmi = osm.filter((e) => e.type === 'relation').flatMap((r) => r.members.filter((m) => m.role === 'admin_centre').map((m) => dugum.get(m.ref))).filter(Boolean)
const yerler = [...dugum.values()], say = { elle: 0, resmi: 0, yerlesim: 0, orta: [] }
for (const il of iller) for (const i of il.ilceler) {
  const aranan = sade(i.ad === 'Merkez' ? il.ad : i.ad), ic = (l) => l.filter((n) => kapsar(i, n.p))
  let p
  if (il.ad === 'İstanbul') { const [e, b] = ISTANBUL[i.ad]; p = [b, e]; say.elle++ }
  else {
    const r = ic(resmi)
    p = (r.find((n) => sade(n.ad) === aranan) ?? r[0])?.p
    if (p) say.resmi++
    else {
      const y = ic(yerler)
      p = (y.find((n) => sade(n.ad) === aranan) ?? y.find((n) => n.tur === 'city') ?? y.find((n) => n.tur === 'town'))?.p
      if (p) say.yerlesim++
      else { p = i.orta; say.orta.push(il.ad + '/' + i.ad) }
    }
  }
  i.merkez = [+p[1].toFixed(2), +p[0].toFixed(2)]
}

const tr = ciz(iller, 2000), ilceler = {}
for (const il of iller) {
  const buyuk = il.ad === 'İstanbul', c = ciz(il.ilceler, buyuk ? 2400 : 1100, buyuk ? Infinity : 620)
  ilceler[il.ad] = { w: c.w, h: c.h, ilceler: c.parcalar }
  // İstanbul'un merkez ilçeleri bütün haritada okunmaz; ekrandaki "Merkezi büyüt" bu kutuyu gösterir.
  if (buyuk) { const [x, y] = c.nokta([28.5, 41.2]), [x2, y2] = c.nokta([29.32, 40.8]); ilceler[il.ad].yakin = { x, y, w: x2 - x, h: y2 - y } }
}
const not = '// scripts/harita-yap.js üretti. Veri © OpenStreetMap katkıda bulunanları, ODbL 1.0 (sınırlar geoBoundaries aracılığıyla).\n'
const yaz = (ad, s) => writeFileSync(new URL('../public/' + ad, import.meta.url), not + s)
yaz('harita.js', `/** Her ilçe: [ad, arama merkezinin enlemi, boylamı] */\nexport const TURKIYE = ${JSON.stringify({ w: tr.w, h: tr.h, iller: tr.parcalar.map((p, n) => ({ ...p, bolge: bolgesi[p.ad], ilceler: iller[n].ilceler.map((i) => [i.ad, ...i.merkez]).sort((a, b) => a[0].localeCompare(b[0], 'tr')) })) })}\n`)
yaz('ilceler.js', `export const ILCELER = ${JSON.stringify(ilceler)}\n`)
console.log(iller.length, 'il,', iller.reduce((t, i) => t + i.ilceler.length, 0), 'ilçe. Merkezler:', JSON.stringify(say))
console.log('Bölgesiz il:', tr.parcalar.filter((p) => !bolgesi[p.ad]).map((p) => p.ad).join(', ') || 'yok')
for (const i of iller) { const l = i.ilceler.map((x) => x.ad), c = l.filter((a, n) => l.indexOf(a) !== n); if (c.length) console.log('Çift ad:', i.ad, c) }
