// Uygulamanın ekranlarını çeker, kurulu Chrome'u kullanır. --gercek yoksa yalnızca örnek veri kullanılır.
// --gercek --deneme: gerçek video akışını Google'a istek göndermeden örnek veriyle dener.
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright-core'
import { hafizaAc } from '../src/hafiza.js'
import { uygulamaAc } from '../src/server.js'
import { tur, varlik } from './ortak.js'

const gercek = tur === 'gercek', yerler = {}
if (gercek) try { process.loadEnvFile(import.meta.dirname + '/../.env') } catch { /* Anahtar yoksa uygulama hata verir. */ }
const app = uygulamaAc({ ornek: !gercek || process.argv.includes('--deneme'), claude: false, hafiza: hafizaAc(join(mkdtempSync(join(tmpdir(), 'neyesem-')), 'h.json')) })
await new Promise((r) => app.listen(0, '127.0.0.1', r))
const tarayici = await chromium.launch({ channel: 'chrome' })
// Ölçüler (yer) yap.js'teki yakınlaşma ve tıklama noktaları içindir: [orta x, orta y, en, boy].
const s = await tarayici.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2, reducedMotion: 'reduce' }) // Logo hareketi videoda ayrıca yapılır.
const cek = (n) => s.screenshot({ path: `${varlik}${n}.png` })
const kaydir = (l, pay = 20) => l.evaluate((n, pay) => scrollTo(0, n.getBoundingClientRect().top + scrollY - pay), pay)
const yer = async (ad, l) => { const k = await l.boundingBox(); yerler[ad] = [k.x + k.width / 2, k.y + k.height / 2, k.width, k.height].map(Math.round) }
await s.goto(`http://127.0.0.1:${app.address().port}`)
await s.waitForSelector('#harita path')
const iste = 'path[aria-label="İstanbul"]', ilceye = 'path[aria-label="Çekmeköy"]'
await yer('İstanbul', s.locator(iste)); await cek('turkiye')
await s.hover(iste); await cek('turkiye2')
await s.click(iste); await s.waitForSelector(ilceye); await s.mouse.move(5, 5); await s.waitForTimeout(400)
await yer('Çekmeköy', s.locator(ilceye)); await cek('istanbul')
await s.click(ilceye); await s.waitForSelector('#panel .sira', { timeout: 60000 }); await s.waitForFunction(() => !document.querySelector('#panel .bekle'), null, { timeout: 60000 }); await s.mouse.move(5, 5); await s.waitForTimeout(400)
await s.evaluate(() => document.activeElement.blur()); await yer('panel', s.locator('#panel')); await cek('panel1')
await s.locator('#panel').evaluate((p) => { p.scrollTop += p.querySelector('.grup, .siralar').getBoundingClientRect().top - p.getBoundingClientRect().top - 46 }); await s.waitForTimeout(200); await cek('panel2')
await s.locator('#panel').evaluate((p) => { p.scrollTop += 330 }); await s.waitForTimeout(200); await cek('panel3')
await s.click('#panel-tum'); await s.waitForSelector('#liste .kart'); await s.evaluate(() => document.activeElement.blur()); await s.waitForTimeout(300)
if (gercek) {
  const suz = s.locator('#sonuclar .suz'), butce = s.locator('#sonuclar .butce'), bitti = () => s.waitForFunction(() => !document.querySelector('#liste .bekle'), null, { timeout: 90000 })
  await bitti(); await kaydir(suz, 60); await yer('sira', suz.locator('select').first()); await cek('sira1')
  await suz.locator('select').first().selectOption('cok'); await bitti(); await s.evaluate(() => document.activeElement.blur()); await kaydir(suz, 60); await cek('sira2')
  const kart = s.locator('#liste .kart').filter({ has: s.locator('.ye .ozet, .ye .kalem') }).first()
  await kaydir(kart, 60); await yer('kart', kart); await cek('kart')
  await kaydir(butce, 60); await yer('butce', butce); await yer('bul', butce.locator('button').first()); await butce.locator('input').fill('600'); await cek('butce1')
  await butce.locator('button').first().click(); await bitti(); await s.evaluate(() => document.activeElement.blur()); await kaydir(butce, 60); await cek('butce2')
} else {
  const gruplar = s.locator('#liste .grup'), kart = s.locator('#liste .kart').first()
  await kaydir(gruplar.first()); await yer('kart', kart); await yer('menuAc', kart.getByRole('button', { name: 'Menü ve fiyat' })); await cek('liste')
  await kart.getByRole('button', { name: 'Menü ve fiyat' }).click()
  await kart.locator('.menu li').first().waitFor(); await s.mouse.move(5, 5); await cek('fiyat')
  await s.evaluate(() => scrollTo(0, 0))
  const soru = 'Akşam balık yemek istiyorum, ne önerirsin?', ust = s.locator('#soru')
  await kaydir(ust, 130); await yer('sor', s.locator('#soru button'))
  await s.fill('#s', soru.slice(0, 14)); await cek('yaz1')
  await s.fill('#s', soru.slice(0, 29)); await cek('yaz2')
  await s.fill('#s', soru); await cek('yaz3')
  await s.click('#soru button'); await s.waitForSelector('#yanit .kart'); await s.evaluate(() => document.activeElement.blur())
  await kaydir(s.locator('#yanit')); await cek('yanit')
  await kart.getByRole('button', { name: 'Gittim' }).click(); await kaydir(kart, -90); await s.evaluate(() => document.activeElement.blur()); await yer('begenmedim', kart.getByRole('button', { name: 'Beğenmedim' })); await cek('gittim')
  await kart.getByRole('button', { name: 'Beğenmedim' }).click(); await s.waitForTimeout(300)
  await s.reload(); await s.waitForSelector('#liste .uyari, #harita path'); await s.waitForTimeout(500)
  await kaydir(gruplar.first()); await s.locator('#liste .uyari').first().waitFor(); await yer('uyari', s.locator('#liste .uyari').first()); await cek('hatirla')
}
writeFileSync(varlik + 'yerler.json', JSON.stringify(yerler, null, 1))
await tarayici.close(); app.close()
