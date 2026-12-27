import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { kartlariBul } from '../public/kartlar.js'
import { hafizaAc } from '../src/hafiza.js'
import { uygulamaAc } from '../src/server.js'

test('Kart adları metinde ve logo adresinde bulunur', () => {
  assert.deepEqual(kartlariBul('<img src="/img/multinet-logo.png"> Sodexo geçerlidir'), ['pluxee', 'multinet'])
  assert.deepEqual(kartlariBul('Kredi kartı ve nakit. Set menü, card yok.'), [])
})

test('İşaretlenen kart saklanır, geri alınır ve sunucu yalnızca bilinen kartları kabul eder', async (t) => {
  const dosya = join(mkdtempSync(join(tmpdir(), 'neyesem-')), 'h.json')
  const s = uygulamaAc({ ornek: true, claude: false, hafiza: hafizaAc(dosya) })
  await new Promise((r) => s.listen(0, '127.0.0.1', r)); t.after(() => s.close())
  const kok = `http://127.0.0.1:${s.address().port}/api/`
  const al = async (yol, g) => { const y = await fetch(kok + yol, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(g) }); return { kod: y.status, govde: await y.json() } }
  await fetch(kok + 'mekanlar?tur=kebap')
  assert.deepEqual((await al('kartlar', { idler: ['ornek-1', 'yok'] })).govde, { 'ornek-1': ['pluxee', 'multinet'] })
  const kart = (kart, gecer) => al('hafiza', { is: 'kart', id: 'ornek-1', ad: 'A', kart, gecer })
  await kart('setcard', true); await kart('pluxee', false)
  assert.deepEqual(hafizaAc(dosya).oku().kartlar, [{ id: 'ornek-1', ad: 'A', setcard: true, pluxee: false }])
  assert.match(hafizaAc(dosya).ozet(), /A: setcard geçiyor, pluxee geçmiyor/)
  await kart('setcard', null); await kart('pluxee', null)
  assert.deepEqual(hafizaAc(dosya).oku().kartlar, [])
  assert.equal((await kart('id', true)).kod, 400)
  assert.equal((await kart('pluxee', 'evet')).kod, 400)
})
