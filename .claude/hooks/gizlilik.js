// Claude Code hook'u: agent gizli bilgiyi izlenen dosyaya yazmadan ve kontrol geçmeden commit/push yapmadan önce durdurur.
import { execFileSync } from 'node:child_process'
import { relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { sorunlar, yasakDosya } from '../../scripts/gizlilik-kontrol.js'

const kok = fileURLToPath(new URL('../..', import.meta.url))
const dur = (m) => { console.error(m); process.exit(2) } // 2: aracı engelle, iletiyi agent'a göster
try {
  let g = ''
  for await (const p of process.stdin) g += p
  const { tool_name: arac, tool_input: girdi = {} } = JSON.parse(g)
  if (arac === 'Write' || arac === 'Edit') {
    const dosya = relative(kok, girdi.file_path ?? '').replaceAll('\\', '/')
    if (!dosya.startsWith('..') && !/^[a-z]:/i.test(dosya) && !yasakDosya(dosya)) {
      const s = sorunlar(girdi.content ?? girdi.new_string ?? '')
      if (s.length) dur(`Engellendi: ${dosya} herkese açık depoya girer ve şunu içeriyor: ${s.join(', ')}.`)
    }
  } else if (/\bgit\b[^\n|;&]*\b(commit|push)\b/.test(girdi.command ?? '')) {
    if (/--no-verify\b/.test(girdi.command)) dur('Engellendi: gizlilik kontrolü atlanamaz.')
    try { execFileSync(process.execPath, [kok + 'scripts/gizlilik-kontrol.js'], { stdio: 'pipe' }) } catch (e) { dur(String(e.stderr)) }
  }
} catch (e) { dur('Gizlilik kontrolü çalışamadı: ' + e.message) }
