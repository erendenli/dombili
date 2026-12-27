import assert from 'node:assert/strict'
import test from 'node:test'
import { butceDurumu, sirala } from '../public/sirala.js'

const l = [
  { id: 'a', puan: 4.6, puanlayan: 900, km: 3, kisiBasi: '400–600 TL' },
  { id: 'b', puan: 5, puanlayan: 3, km: 1.5, kisiBasi: null },
  { id: 'c', puan: 4.1, puanlayan: 3000, km: 0.5, kisiBasi: '1200–1400 TL' },
  { id: 'd', puan: null, puanlayan: 0, km: 2, kisiBasi: null },
  { id: 'e', puan: 4.6, puanlayan: 1000, km: 4, kisiBasi: '200+ TL' },
]
const idler = (s) => sirala(l, s).map((m) => m.id).join('')

test('Sıralama seçenekleri', () => {
  assert.equal(idler(), 'abcde')
  assert.equal(idler({ sira: 'puan' }), 'beacd')
  assert.equal(idler({ sira: 'cok' }), 'ceabd')
  assert.equal(idler({ sira: 'yakin' }), 'cbdae')
  assert.equal(idler({ sira: 'ucuz' }), 'eacbd')
})
test('Uzaklık ve puan süzgeci', () => {
  assert.equal(idler({ km: 2 }), 'bcd')
  assert.equal(idler({ puan: 4.5, sira: 'yakin' }), 'bae')
})
test('Bütçe: üst sınırı içinde olan uyar, yalnızca alt sınırı içinde olan belki, fiyatsız olan gösterilmez', () => {
  assert.deepEqual(['a', 'b', 'c', 'e'].map((id) => butceDurumu(l.find((m) => m.id === id), 600)), ['uyar', 'bilinmiyor', 'hayir', 'belki'])
  assert.equal(idler({ butce: 600 }), 'ae')
  assert.equal(idler({ butce: 300 }), 'e')
  assert.equal(idler({ butce: 100 }), '')
})
