// Örnek veri üzerinde bir ajan aracını elle çalıştırır (Claude anahtarı gerekmez).
// node scripts/arac-dene.js mekan_ara "lahmacun" "pide"   |   node scripts/arac-dene.js menu_getir ornek-6
import { sunulan } from '../src/ajan.js'
import { kaynakAc } from '../src/kaynak.js'
const [arac, ...girdi] = process.argv.slice(2)
const k = kaynakAc({ ornek: true })
if (arac === 'mekan_ara') console.log(JSON.stringify((await k.ara(girdi)).map(sunulan), null, 1))
else if (arac === 'menu_getir') console.log(JSON.stringify((await k.menuOku({ id: girdi[0] })) ?? 'Menü bulunamadı.'))
else console.log('Araçlar: mekan_ara, menu_getir')
