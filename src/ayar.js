import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

export const kok = fileURLToPath(new URL('..', import.meta.url))
const env = kok + '.env'
if (existsSync(env)) process.loadEnvFile(env)
// Boş bırakılmış satırlar "anahtar yok" demektir.
for (const ad of ['ANTHROPIC_API_KEY', 'GOOGLE_MAPS_API_KEY']) if (!process.env[ad]?.trim()) delete process.env[ad]

export const claudeVar = () => ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_PROFILE'].some((a) => process.env[a]?.trim())

/** Kullanıcıya olduğu gibi gösterilebilecek hata. */
export class KullaniciHatasi extends Error {}

/** Konumu yaklaşık 1 km'lik bir noktaya yuvarlar; tam adres hiçbir zaman dışarı gitmez. */
export const yaklasik = ({ enlem, boylam }) => ({ enlem: +(+enlem).toFixed(2), boylam: +(+boylam).toFixed(2) })

const KONUM_DOSYASI = kok + 'data/private/konum.json'

/** Ekranda seçilen konum, yoksa .env'deki konum, o da yoksa null. */
export function konumOku(dosya = KONUM_DOSYASI) {
  try {
    const k = JSON.parse(readFileSync(dosya, 'utf8'))
    if (konumGecerli(k)) return { ad: String(k.ad), ...yaklasik(k) }
  } catch { /* dosya yok ya da bozuk: .env'e bak */ }
  const k = { enlem: Number(process.env.KONUM_ENLEM), boylam: Number(process.env.KONUM_BOYLAM) }
  return k.enlem && k.boylam && konumGecerli(k) ? { ad: 'Kayıtlı konumunuz', ...yaklasik(k) } : null
}
export function konumYaz(k, dosya = KONUM_DOSYASI) {
  mkdirSync(dirname(dosya), { recursive: true })
  writeFileSync(dosya, JSON.stringify({ ad: k.ad, ...yaklasik(k) }))
}
export const konumGecerli = (k) => Number.isFinite(k?.enlem) && Number.isFinite(k?.boylam) && Math.abs(k.enlem) <= 90 && Math.abs(k.boylam) <= 180
