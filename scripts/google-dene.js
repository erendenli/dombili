// Google harita servisini dener. Yanıtlar yalnızca ekrana yazılır, dosyaya kaydedilmez.
// Kullanım: node scripts/google-dene.js
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const envYolu = fileURLToPath(new URL('../.env', import.meta.url))
if (existsSync(envYolu)) process.loadEnvFile(envYolu)

const anahtar = process.env.GOOGLE_MAPS_API_KEY?.trim()
const enlem = Number(process.env.KONUM_ENLEM)
const boylam = Number(process.env.KONUM_BOYLAM)
if (!anahtar) {
  console.error('GOOGLE_MAPS_API_KEY boş. Anahtarı .env dosyasına yapıştırıp kaydedin.')
  process.exit(1)
}
if (!enlem || !boylam) {
  console.error('KONUM_ENLEM ve KONUM_BOYLAM boş.')
  process.exit(1)
}

const denemeler = [
  { ad: 'Temel arama', textQuery: 'en iyi restoranlar', pageSize: 3, includeExtendedDetails: false },
  { ad: 'Yemek ayrıntılı arama', textQuery: 'kebapçı', pageSize: 10, includeExtendedDetails: true },
  { ad: 'Yemek ayrıntılı arama, ikinci tür', textQuery: 'dönerci', pageSize: 10, includeExtendedDetails: true },
]

let hata = false
for (const { ad, ...istek } of denemeler) {
  console.log(`\n=== ${ad} ===`)
  const basla = Date.now()
  try {
    const yanit = await fetch('https://mapstools.googleapis.com/v1:searchText', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': anahtar },
      body: JSON.stringify({
        ...istek,
        languageCode: 'tr',
        regionCode: 'TR',
        locationBias: { circle: { center: { latitude: enlem, longitude: boylam }, radiusMeters: 5000 } },
      }),
      signal: AbortSignal.timeout(60000),
    })
    const govde = await yanit.json()
    console.log(`Durum: ${yanit.status}, süre: ${((Date.now() - basla) / 1000).toFixed(1)} sn`)
    if (!yanit.ok) {
      hata = true
      console.log(govde.error?.status, govde.error?.message)
      continue
    }
    console.log(govde.summary)
    console.log(`Mekân sayısı: ${govde.places?.length ?? 0}`)
    for (const p of govde.places ?? []) console.log('-', p.googleMapsLinks?.placeUrl)
  } catch (e) {
    hata = true
    console.log('Bağlantı hatası:', e.message)
  }
}
process.exitCode = hata ? 1 : 0
