import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { sorunlar, yerelYasaklar } from '../scripts/gizlilik-kontrol.js'

const kok = fileURLToPath(new URL('..', import.meta.url))
const sahte = 'AIza' + 'x'.repeat(35)
const yasak = yerelYasaklar({ X_API_KEY: 'gizli-deger-123', KONUM_ENLEM: '12.3456', KONUM_BOYLAM: '65.4321' }, 'Uydurma Sitesi\n')

test('Anahtar, konum, yasaklı söz, Google verisi ve e-posta bulunur', () => {
  assert.deepEqual(sorunlar(sahte, yasak), ['API anahtarı'])
  assert.deepEqual(sorunlar('x=gizli-deger-123', yasak), ['API anahtarı'])
  assert.deepEqual(sorunlar('enlem: 12.35, boylam: 65.43', yasak), ['aramada kullanılan konum'])
  assert.deepEqual(sorunlar('yalnız 12.35', yasak), [])
  assert.deepEqual(sorunlar('UYDURMA SİTESİ önü', yasak), ['data/private/yasakli.txt içindeki bir söz'])
  assert.deepEqual(sorunlar('ChIJ' + 'a'.repeat(23), yasak), ['gerçek Google Maps verisi'])
  assert.deepEqual(sorunlar('biri' + '@' + 'sirket.com.tr ve a@example.com', yasak), ['e-posta adresi'])
})

test('Gerçek bir depoda commit durdurulur, temiz dosya geçer', (t) => {
  const d = mkdtempSync(join(tmpdir(), 'neyesem-git-'))
  t.after(() => rmSync(d, { recursive: true, force: true }))
  for (const f of ['scripts/gizlilik-kontrol.js', '.githooks', 'package.json']) cpSync(kok + f, join(d, f), { recursive: true })
  const git = (...a) => spawnSync('git', ['-c', 'user.name=a', '-c', 'user.email=a@example.com', '-c', 'core.hooksPath=.githooks', ...a], { cwd: d, encoding: 'utf8' })
  git('init'); writeFileSync(join(d, 'a.txt'), sahte); git('add', '.')
  const y = git('commit', '-m', 'x')
  assert.notEqual(y.status, 0); assert.match(y.stderr, /a\.txt: API anahtarı/); assert.ok(!y.stderr.includes(sahte))
  writeFileSync(join(d, 'a.txt'), 'temiz'); git('add', '.')
  assert.equal(git('commit', '-m', 'x').status, 0)
  mkdirSync(join(d, 'data/private'), { recursive: true }); writeFileSync(join(d, 'data/private/h.json'), '{}'); git('add', '-f', '.')
  assert.match(git('commit', '-m', 'x').stderr, /depoya giremez/)
})

test('Claude Code hook\'u gizli bilgiyi ve kontrolsüz commit\'i engeller', () => {
  const cagir = (tool_name, tool_input) => spawnSync(process.execPath, [kok + '.claude/hooks/gizlilik.js'], { input: JSON.stringify({ tool_name, tool_input }) }).status
  assert.equal(cagir('Write', { file_path: kok + 'README.md', content: sahte }), 2)
  assert.equal(cagir('Write', { file_path: kok + '.env', content: sahte }), 0)
  assert.equal(cagir('Write', { file_path: kok + 'README.md', content: 'merhaba' }), 0)
  assert.equal(cagir('Bash', { command: 'git commit --no-verify -m x' }), 2)
  assert.equal(cagir('Bash', { command: 'ls' }), 0)
  assert.equal(spawnSync(process.execPath, [kok + '.claude/hooks/gizlilik.js'], { input: 'bozuk' }).status, 2)
})
