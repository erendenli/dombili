// Kullanım: node src/cli.js [--ornek] "Yakında iyi lahmacun nerede?"
import { KullaniciHatasi, konumOku, kok } from './ayar.js'
import { ajanAc } from './ajan.js'
import { hafizaAc } from './hafiza.js'
import { kaynakAc } from './kaynak.js'

const ornek = process.argv.includes('--ornek')
const soru = process.argv.slice(2).filter((a) => a !== '--ornek').join(' ').trim()
const DAYANAK = { yorum: 'yorumlarda övülüyor', one_cikan: 'öne çıkan yemek', menu: 'menüde var' }
try {
  if (!soru) throw new KullaniciHatasi('Bir soru yazın. Örnek: npm run sor -- "Yakında iyi lahmacun nerede?"')
  const kaynak = kaynakAc({ ornek, konum: ornek ? null : konumOku() })
  const hafiza = hafizaAc(kok + `data/private/${ornek ? 'ornek-' : ''}hafiza.json`)
  const y = await ajanAc({ kaynak, hafiza }).sor(soru)
  console.log(`\n${y.metin}\n`)
  for (const o of y.oneriler) {
    console.log(`${o.ad}  ${o.puan ?? '-'}★ (${o.puanlayan})  ${o.km} km  ${o.kisiBasi ? 'kişi başı ' + o.kisiBasi : ''}`)
    if (o.yemek) console.log(`  Burada bunu ye: ${o.yemek} (${DAYANAK[o.dayanak]})  Fiyat: ${o.fiyat ? `${o.fiyat}, ${o.fiyatKaynagi}` : 'bulunamadı'}`)
    if (o.sikayet) console.log(`  Şikâyet: ${o.sikayet}`)
    console.log(`  ${ornek ? 'Örnek kayıt' : 'Google Maps'}: ${o.baglanti}`)
  }
  console.log('\nAraçlar:', y.izler.map((i) => `${i.arac} ${i.ms} ms`).join(', ') || 'yok', y.elenen.length ? `| denetimde elenen: ${y.elenen.length}` : '')
} catch (e) {
  if (!(e instanceof KullaniciHatasi)) throw e
  console.error(e.message)
  process.exitCode = 1
}
