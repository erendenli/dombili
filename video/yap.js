// Sahneleri seslendirmenin süresine göre dizer; index.html ve sesler için zaman.json üretir.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs'
import { klasor, tur, varlik } from './ortak.js'

const Y = JSON.parse(readFileSync(varlik + 'yerler.json')), OLCEK = 1520 / 1280
const logo = readFileSync(import.meta.dirname + '/../public/logo.svg', 'utf8').trim()
const logoYap = (n) => logo.replaceAll('yay"', `yay${n}"`).replaceAll('daire', `daire${n}`).replace(/role="img" aria-label="[^"]*"/, `class="logo" id="logo${n}"`)
const sesSure = (n) => { const b = readFileSync(`${varlik}ses-${tur}-${n}.wav`); return (b.length - 44) / b.readUInt32LE(28) }
const TAM = [1, 640, 360]
/** Kutuyu kareye sığdıran yakınlaşma; ust: kutunun üstünü göster */
const kutu = ([x, y, w, h], enCok = 1.8, ust = false) => { const k = Math.min(enCok, 1240 / w); return [k, x, ust && h * k > 640 ? y - h / 2 + 330 / k : y] }
const zil = (n, t) => ({ js: `zilCal('#logo${n}', ${t.toFixed(2)});`, sesler: [0, 0.25, 0.5, 0.75].map((d) => ['zil', t + d]) })

// t: sahnenin başlangıcı, s: süresi. Her olay sahne başına göre verilir.
const o = { swap: (id, d, sure = 0.4) => ({ swap: [id, d, sure] }), cam: (d, a, b, sure = 1.2) => ({ cam: [d, a, b, sure] }), tik: (yer, d) => ({ tik: [yer, d] }), tus: (d) => ({ tus: d }) }
const ekran = (cap, resimler, olaylar, enAz) => ({ cap, resimler, olaylar, enAz, bekle: 0.6 })
const yazi = (baslik, metin, bekle = 1.5) => ({ baslik, metin, bekle, enAz: 4 })
const ac = yazi('Burada ne yesem?', 'Yanıt, mekân mekân okunacak yorumların içinde.')
const harita = ekran('Haritadan ilinizi, sonra ilçenizi seçin.', ['turkiye', 'turkiye2', 'istanbul', 'panel1'], [o.tik(Y['İstanbul'], 1.3), o.swap('turkiye2', 1.75, 0.15), o.swap('istanbul', 2.6, 0.5), o.cam(3.3, TAM, [1.35, Y['Çekmeköy'][0], 520]), o.tik(Y['Çekmeköy'], 4.8), o.cam(5.8, [1.35, Y['Çekmeköy'][0], 520], TAM), o.swap('panel1', 6, 0.5)], 8)
const panel = ekran('İlçenin en iyilerini yemek türüne göre sıralar.', ['panel1', 'panel2', 'panel3'], [o.cam(0.9, TAM, [1.85, ...Y.panel.slice(0, 2)], 1.4), o.swap('panel2', 3, 0.5), o.swap('panel3', 5.6, 0.5)], 8)
const SAHNELER = {
  ornek: () => [ac, harita, panel,
    ekran('Yorumlarda övülen yemeği söyler, menüden fiyatını bulur.', ['liste', 'fiyat'], [o.cam(0.8, TAM, [1.75, Y.kart[0], 330]), o.tik(Y.menuAc, 2.4), o.swap('fiyat', 3)], 6.6),
    ekran('Sorun, kaynağıyla yanıtlasın.', ['yaz1', 'yaz2', 'yaz3', 'yanit'], [o.cam(0.6, TAM, [1.3, 500, 190]), o.tus(0.8), o.tus(1.3), o.swap('yaz2', 1.3, 0.1), o.tus(2), o.swap('yaz3', 2, 0.1), o.cam(2.4, [1.3, 500, 190], TAM, 0.5), o.tik(Y.sor, 2.9), o.swap('yanit', 3.6), o.cam(3.6, TAM, [1.45, 440, 250], 1.4)], 8.4),
    ekran('Beğenmediğiniz yemeği hatırlar.', ['gittim', 'hatirla'], [o.cam(0.7, TAM, [1.6, Y.begenmedim[0], Y.begenmedim[1]], 1), o.tik(Y.begenmedim, 2), o.swap('hatirla', 3.1), o.cam(3, [1.6, Y.begenmedim[0], Y.begenmedim[1]], [1.75, Y.kart[0], 250], 0.9)], 6.6),
    { olcum: true, bekle: 0.6, enAz: 5 },
    yazi('Dombili', 'Videodaki bütün mekânlar, yorumlar ve fiyatlar uydurmadır; yanıtlar önceden kaydedildi.')],
  gercek: () => [ac, harita, panel,
    ekran('En çok yorum ve puan alanları öne alın.', ['sira1', 'sira2'], [o.cam(0.8, TAM, [1.3, 440, 250]), o.tik(Y.sira, 2.2), o.swap('sira2', 2.9), o.cam(3.6, [1.3, 440, 250], [1.3, 440, 420])], 7),
    ekran('Google özetinde geçen yemekleri gösterir.', ['kart'], [o.cam(0.9, TAM, kutu(Y.kart, 1.75, true))], 7),
    ekran('Bütçenizi yazın, uyan yerleri bulsun.', ['butce1', 'butce2'], [o.cam(0.7, TAM, [1.35, 440, 200]), o.tus(1.2), o.tik(Y.bul, 1.9), o.swap('butce2', 2.6), o.cam(3.4, [1.35, 440, 200], [1.35, 440, 420])], 7.5),
    yazi('Dombili', `Veriler: Google Haritalar, ${new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })}.`)],
}
let t = 0, html = '', js = '', tikNo = 0, logoNo = 0
const sesler = [], konusma = [], r = (x) => +x.toFixed(2)
const sahneler = SAHNELER[tur]()
sahneler.forEach((sh, i) => {
  const n = i + 1, son = n === sahneler.length, ses = sesSure(n), sure = r(Math.max(sh.enAz, sh.bekle + ses + 0.6)), top = r(sure + (son ? 0 : 0.6))
  const sec = (sinif, ic) => `  <section id="s${n}" class="clip scene ${sinif}" data-start="${t}" data-duration="${top}" data-track-index="${i % 2}">${ic}</section>\n`
  konusma.push({ dosya: `ses-${tur}-${n}.wav`, t: r(t + sh.bekle) })
  if (i) js += `slide('#s${n}', ${t});\n`
  if (sh.baslik) {
    const z = zil(++logoNo, t + 0.4); js += z.js; sesler.push(...z.sesler)
    html += sec('words red', `${logoYap(logoNo)}<div class="yazi"><h1 id="t${n}">${sh.baslik}</h1><p id="p${n}">${sh.metin}</p></div>`)
    js += `enter('#t${n}', ${r(t + 0.2)}); enter('#p${n}', ${r(t + 1)});\n`
  } else if (sh.olcum) {
    html += sec('words', `<h2 id="t${n}">En beğenilen yemeği doğru bulma</h2><div class="nums"><div class="old" id="n1"><b>%27,8</b><span>Adı en çok geçen yemeği seçmek</span></div><div id="n2"><b>%100</b><span>Dombili</span></div></div><p id="p${n}">36 uydurma mekânlık test setinde ölçüldü.</p>`)
    js += `enter('#t${n}', ${r(t + 0.2)}); enter('#n2', ${r(t + 1.6)}); enter('#p${n}', ${r(t + 2.2)}); enter('#n1', ${r(t + 5)});\n`
  } else {
    let tikler = ''
    js += `enter('#c${n}', ${r(t + 0.5)});\n`
    for (const x of sh.olaylar) {
      if (x.swap) js += `swap('#r${n}-${x.swap[0]}', ${r(t + x.swap[1])}, ${x.swap[2]});\n`
      if (x.cam) js += `cam('#cam${n}', ${r(t + x.cam[0])}, ${JSON.stringify(x.cam[1])}, ${JSON.stringify(x.cam[2])}, ${x.cam[3]});\n`
      if (x.tus) for (let k = 0; k < 4; k++) sesler.push(['tus', r(t + x.tus + k * 0.11)])
      if (x.tik) {
        const [[px, py], d] = x.tik
        tikler += `<i class="tik" id="tik${++tikNo}" style="left:${Math.round(px * OLCEK)}px;top:${Math.round(py * OLCEK)}px"></i>`
        js += `tikla('#tik${tikNo}', ${r(t + d)});\n`; sesler.push(['klik', r(t + d + 0.5)])
      }
    }
    html += sec('', `<div class="frame"><div class="cam" id="cam${n}">${sh.resimler.map((a) => `<img id="r${n}-${a}" src="assets/${a}.png" alt="">`).join('')}${tikler}</div></div><p class="cap" id="c${n}">${sh.cap}</p>`)
  }
  if (!son) js += `cut('#s${n}', ${r(t + sure)});\n`
  t = r(t + sure)
})
const sablon = readFileSync(import.meta.dirname + '/sablon.txt', 'utf8')
writeFileSync(klasor + '/index.html', sablon.replaceAll('__SURE__', String(t)).replace('__SAHNELER__', () => html).replace('__HAREKET__', () => js))
writeFileSync(varlik + 'zaman.json', JSON.stringify({ sure: t, sesler, konusma }, null, 1))
copyFileSync(import.meta.dirname + '/node_modules/gsap/dist/gsap.min.js', varlik + 'gsap.min.js')
console.log(`${tur}: ${sahneler.length} sahne, ${t} saniye`)
