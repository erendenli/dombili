// Kendi sesinizle seslendirme. node kayit.js: kayıt sayfası. node kayit.js --yerlestir [--gercek]: kayıtları videoya hazırlar.
// Kayıtlar data/private/sesim içinde kalır, depoya girmez.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { tur, varlik } from './ortak.js'

const anlatim = JSON.parse(readFileSync(import.meta.dirname + '/anlatim.json')), kasa = process.env.SES_KLASORU ?? resolve(import.meta.dirname, '../data/private/sesim')
const metinler = [...new Set([...anlatim.ornek, ...anlatim.gercek])]
const dosya = (i) => `${kasa}/${i + 1}.webm`
mkdirSync(kasa, { recursive: true })

/** Konuşmanın başı ve sonu (saniye). Kısılan son hece de konuşmadır: eşik düşük tutulur, sonda pay bırakılır. Tek başına kısa ses (düğme) sayılmaz. */
function sinir(v) {
  const w = 800, n = Math.floor(v.length / w), dolu = []
  for (let i = 0; i < n; i++) { let t = 0; for (let k = 0; k < w; k++) t += v[i * w + k] ** 2; dolu.push(10 * Math.log10(t / w + 1e-9)) }
  const dizi = (i, esik) => [0, 1, 2, 3].every((k) => dolu[i + k] > esik)
  let b = 0, s = n - 4
  while (b < n - 4 && !dizi(b, -40)) b++
  while (s > b && !dizi(s, -56)) s--
  return [Math.max(0, b * 0.05 - 0.12), Math.min(v.length / 16000, (s + 4) * 0.05 + 0.3)]
}

if (process.argv.includes('--yerlestir')) {
  const ffmpeg = createRequire(import.meta.url)('ffmpeg-static')
  anlatim[tur].forEach((m, n) => {
    const i = metinler.indexOf(m)
    if (!existsSync(dosya(i))) { console.error(`Eksik kayıt: ${i + 1}. ${m}`); process.exitCode = 1; return }
    const ham = spawnSync(ffmpeg, ['-v', 'error', '-i', dosya(i), '-af', 'highpass=f=80', '-ar', '16000', '-ac', '1', '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }).stdout
    const [bas, son] = sinir(new Float32Array(ham.buffer.slice(ham.byteOffset, ham.byteOffset + (ham.length & ~3))))
    const sure = son - bas
    const r = spawnSync(ffmpeg, ['-y', '-v', 'error', '-i', dosya(i), '-af', `highpass=f=80,atrim=${bas}:${son},asetpts=PTS-STARTPTS,afade=t=in:d=0.04,afade=t=out:st=${sure - 0.12}:d=0.12,apad=pad_dur=0.1`, '-ar', '44100', '-ac', '1', '-c:a', 'pcm_s16le', '-bitexact', '-map_metadata', '-1', `${varlik}ses-${tur}-${n + 1}.wav`], { encoding: 'utf8' })
    if (r.status) { console.error(r.stderr); process.exitCode = 1 }
  })
} else {
  const kapi = Number(process.env.PORT ?? 4324), adres = `http://localhost:${kapi}`
  createServer(async (q, y) => {
    const son = (kod, govde = '', tip = 'text/plain; charset=utf-8') => { y.writeHead(kod, { 'Content-Type': tip, 'Cache-Control': 'no-store' }); y.end(govde) }
    if (q.headers.host !== `localhost:${kapi}` || (q.method !== 'GET' && q.headers.origin !== adres)) return son(403)
    if (q.url === '/') return son(200, readFileSync(import.meta.dirname + '/kayit.html'), 'text/html; charset=utf-8')
    if (q.url === '/metinler') return son(200, JSON.stringify(metinler.map((metin, i) => ({ metin, var: existsSync(dosya(i)) }))), 'application/json')
    const i = Number(q.url.match(/^\/ses\/(\d+)$/)?.[1] ?? NaN)
    if (!(i < metinler.length)) return son(404)
    if (q.method === 'GET') return existsSync(dosya(i)) ? son(200, readFileSync(dosya(i)), 'audio/webm') : son(404)
    const p = []; let boy = 0
    for await (const c of q) { boy += c.length; if (boy > 2e7) return son(413); p.push(c) }
    writeFileSync(dosya(i), Buffer.concat(p)); son(200, 'tamam')
  }).listen(kapi, '127.0.0.1', () => console.log(`Kayıt sayfası: ${adres}`))
}
