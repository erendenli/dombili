import assert from 'node:assert/strict'
import { mkdtempSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import Anthropic from '@anthropic-ai/sdk'
import { ajanAc } from '../src/ajan.js'
import { hafizaAc } from '../src/hafiza.js'
import { kaynakAc } from '../src/kaynak.js'

// Claude'un yerine geçen yerel sunucu: sıradaki yanıtı verir, gelen istekleri saklar.
async function kur(t, yanitlar) {
  const istekler = []
  const s = createServer(async (q, r) => {
    let g = ''; for await (const p of q) g += p
    istekler.push(JSON.parse(g))
    const y = yanitlar.shift()
    r.writeHead(y.kod ?? 200, { 'content-type': 'application/json' })
    r.end(JSON.stringify(y.kod ? { type: 'error', error: { type: 'authentication_error', message: 'x' } } : {
      id: 'msg_' + istekler.length, type: 'message', role: 'assistant', model: 'claude-opus-5-6', stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 },
      stop_reason: y.arac ? 'tool_use' : y.dur ?? 'end_turn',
      content: y.arac ? y.arac.map(([name, input], i) => ({ type: 'tool_use', id: `toolu_${istekler.length}_${i}`, name, input })) : [{ type: 'text', text: JSON.stringify(y.son) }],
    }))
  })
  await new Promise((ok) => s.listen(0, '127.0.0.1', ok))
  t.after(() => s.close())
  const client = new Anthropic({ apiKey: 'deneme', baseURL: `http://127.0.0.1:${s.address().port}`, maxRetries: 0 })
  const hafiza = hafizaAc(join(mkdtempSync(join(tmpdir(), 'neyesem-')), 'h.json'))
  return { istekler, hafiza, ajan: ajanAc({ kaynak: kaynakAc({ ornek: true }), hafiza, client }) }
}
const oneri = (x) => ({ mekan_id: 'ornek-6', yemek: 'lahmacun', dayanak: 'yorum', alinti: 'Ziyaretçiler lahmacunun çıtır hamurunu övmektedir', sikayet: null, fiyat: null, neden: null, ...x })

test('Ajan arar, menüye bakar, hafızaya yazar ve denetlenmiş yanıt verir', async (t) => {
  const { istekler, hafiza, ajan } = await kur(t, [
    { arac: [['mekan_ara', { arananlar: ['lahmacun'] }], ['hafizaya_yaz', { tur: 'tercih', mekan: null, yemek: null, begendi: null, tercih: 'acı yemiyor' }]] },
    { arac: [['menu_getir', { mekan_id: 'ornek-6' }]] },
    { son: { metin: 'Lahmacun 110 TL.', oneriler: [oneri({ fiyat: '110 TL' })] } },
  ])
  const y = await ajan.sor('Acı yemem, lahmacun nerede?')
  assert.equal(y.metin, 'Lahmacun 110 TL.')
  assert.deepEqual([y.oneriler[0].yemek, y.oneriler[0].fiyat, y.oneriler[0].dayanak, y.oneriler[0].baglanti], ['lahmacun', '110 TL', 'yorum', 'https://example.com/ornek-6'])
  assert.deepEqual(y.izler.map((i) => i.arac).sort(), ['hafizaya_yaz', 'mekan_ara', 'menu_getir'])
  assert.deepEqual(hafiza.oku().tercihler, ['acı yemiyor'])
  assert.equal(istekler.length, 3)
  assert.ok(istekler.every((i) => i.model === 'claude-opus-5-6' && !('thread' in i) && i.output_config.format.type === 'json_schema'))
})

test('Uydurulan yemek ve fiyat kullanıcıya ulaşmaz', async (t) => {
  const { ajan } = await kur(t, [
    { arac: [['mekan_ara', { arananlar: ['lahmacun'] }]] },
    { son: { metin: 'Buranın mantısı 95 TL ve harika.', oneriler: [oneri({ yemek: 'mantı', alinti: 'mantısı harika', fiyat: '95 TL' })] } },
  ])
  const y = await ajan.sor('Ne yesem?')
  assert.ok(!/mantı|95/.test(JSON.stringify([y.metin, y.oneriler])))
  assert.equal(y.elenen.length, 1)
})

test('Liste için yemek seçimi tek istekle yapılır', async (t) => {
  const { ajan, istekler } = await kur(t, [{ son: { oneriler: [oneri()] } }])
  const mekanlar = await kaynakAc({ ornek: true }).ara(['lahmacun'])
  assert.equal((await ajan.yemekSec(mekanlar)).oneriler[0].yemek, 'lahmacun')
  assert.equal(istekler.length, 1)
})

test('Geçersiz anahtar ve yarım yanıt anlaşılır hata verir', async (t) => {
  const { ajan } = await kur(t, [{ kod: 401 }, { son: {}, dur: 'max_tokens' }])
  await assert.rejects(ajan.sor('x'), /anahtarı geçersiz/)
  await assert.rejects(ajan.sor('x'), /tamamlayamadı/)
})
