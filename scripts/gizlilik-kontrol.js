// Herkese açık depoya anahtar, konum, kişisel kayıt ya da Google verisi girmesini engeller.
//   node scripts/gizlilik-kontrol.js            git'in izleyebileceği bütün dosyalar
//   node scripts/gizlilik-kontrol.js --staged   yalnızca commit'e hazırlananlar (pre-commit)
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseEnv } from 'node:util'

const kok = fileURLToPath(new URL('..', import.meta.url))
const oku = (d) => { try { return readFileSync(kok + d, 'utf8') } catch { return '' } }

/** Bu bilgisayara özgü yasaklar: .env değerleri ve data/private/yasakli.txt satırları. Hiçbiri depoda durmaz. */
export function yerelYasaklar(env = parseEnv(oku('.env')), liste = oku('data/private/yasakli.txt')) {
  return {
    anahtarlar: Object.entries(env).filter(([a, v]) => /KEY|TOKEN|SECRET/.test(a) && v.trim().length > 7).map(([, v]) => v.trim()),
    konum: [env.KONUM_ENLEM, env.KONUM_BOYLAM].every((v) => v?.trim()) ? [env.KONUM_ENLEM, env.KONUM_BOYLAM].map((v) => Number(v).toFixed(2)) : null,
    sozler: liste.split('\n').map((s) => s.trim().toLocaleLowerCase('tr')).filter((s) => s.length > 2),
  }
}

/** Metinde bulunan sorunlar. İletiler gizli değerin kendisini yazmaz. */
export function sorunlar(metin, yasak = yerelYasaklar()) {
  const s = []
  if (/\b(sk-ant-[\w-]{10,}|AIza[\w-]{30,}|gh[pousr]_\w{30,}|github_pat_\w{20,})/.test(metin) || yasak.anahtarlar.some((a) => metin.includes(a))) s.push('API anahtarı')
  // İki koordinat yan yana aranır: ilçe listesindeki tek tek sayılar konum sayılmaz.
  if (yasak.konum && new RegExp(`(?<![\\d.])${yasak.konum.map((k) => k.replace('.', '\\.') + '\\d*').join('\\D{1,20}')}`).test(metin)) s.push('aramada kullanılan konum')
  const kucuk = metin.toLocaleLowerCase('tr')
  if (yasak.sozler.some((k) => kucuk.includes(k))) s.push('data/private/yasakli.txt içindeki bir söz')
  if (/\bChIJ[\w-]{20,}|maps\.google\.com\/\?cid=\d/.test(metin)) s.push('gerçek Google Maps verisi')
  for (const m of metin.matchAll(/[\w.+-]+@([\w-]+(?:\.[\w-]+)+)/g)) if (!/(^|\.)example\.(com|org|net)$/.test(m[1]) && m[0] !== 'noreply@anthropic.com') { s.push('e-posta adresi'); break }
  return s
}
export const yasakDosya = (d) => /^data\/private\//.test(d) || /(^|\/)\.env($|\.(?!example$))/.test(d)

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const git = (...a) => execFileSync('git', a, { cwd: kok, maxBuffer: 1e8 })
  const hazir = process.argv.includes('--staged')
  const dosyalar = git(...(hazir ? ['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'] : ['ls-files', '-co', '--exclude-standard', '-z'])).toString().split('\0').filter(Boolean)
  const yasak = yerelYasaklar(), bulunan = []
  for (const d of dosyalar) {
    if (yasakDosya(d)) { bulunan.push(`${d}: bu dosya depoya giremez`); continue }
    if (/\.(png|jpe?g|mp4|wav|woff2?)$/.test(d) || /(^|\/)(package-lock\.json|gsap\.min\.js)$/.test(d)) continue
    let metin
    try { metin = hazir ? git('show', ':' + d).toString() : readFileSync(kok + d, 'utf8') } catch (e) { if (e.code === 'ENOENT') continue; throw e }
    for (const s of sorunlar(metin, yasak)) bulunan.push(`${d}: ${s}`)
  }
  if (bulunan.length) { console.error('Gizlilik kontrolü başarısız:\n  ' + bulunan.join('\n  ')); process.exit(1) }
  console.log(`Gizlilik kontrolü temiz: ${dosyalar.length} dosya.`)
}
