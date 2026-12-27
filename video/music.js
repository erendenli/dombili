// Müziği, klik ve zil sesini kodla üretir, seslendirmeyle karıştırır. Konuşma sırasında müzik kısılır.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { varlik } from './ortak.js';
const ffmpeg = createRequire(import.meta.url)('ffmpeg-static');
const Z = JSON.parse(readFileSync(varlik + 'zaman.json'));
const RATE = 44100, LEN = Z.sure, N = Math.round(RATE * LEN), L = new Float64Array(N), R = new Float64Array(N);
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
function note(t, m, dur, gain, pan, soft) {
  const s = Math.floor(t * RATE), f = hz(m);
  for (let i = 0; i < dur * RATE && s + i < N; i++) {
    const x = i / RATE, env = soft ? Math.min(1, x / 0.9) * Math.min(1, (dur - x) / 1.2) : Math.min(1, x / 0.006) * Math.exp(-x * 3.2);
    const w = 2 * Math.PI * f * x, v = gain * env * (Math.sin(w) + (soft ? 0.25 * Math.sin(w * 1.003) : 0.3 * Math.sin(2 * w) * Math.exp(-x * 5)));
    L[s + i] += v * (1 - pan); R[s + i] += v * pan;
  }
}
const chords = [[43, 55, 59, 62, 66], [40, 55, 59, 64, 67], [48, 55, 60, 64, 67], [38, 54, 57, 62, 66]], bar = 2;
for (let b = 0; b * bar < LEN; b++) {
  const c = chords[b % 4], t = b * bar;
  c.slice(1).forEach((m, i) => note(t, m, bar + 1, 0.045, 0.3 + i * 0.13, true));
  note(t, c[0], 2.2, 0.16, 0.5, false);
  if (b) [1, 3, 2, 4, 3, 1, 4, 2].forEach((k, i) => note(t + (i * bar) / 8, c[k] + 12, 1.2, 0.075, i % 2 ? 0.68 : 0.32, false));
}
// Efektler ve konuşma ayrı kanalda toplanır; müzik konuşmaya göre kısılır.
const E = new Float64Array(N), S = new Float64Array(N), kis = new Float64Array(N);
const ekle = (t, sure, f) => { const s = Math.floor(t * RATE); for (let i = 0; i < sure * RATE && s + i < N; i++) E[s + i] += f(i / RATE); };
let tohum = 7; const gurultu = () => ((tohum = (tohum * 16807) % 2147483647) / 1073741823.5) - 1;
const vurus = (t, g, f) => ekle(t, 0.05, (x) => g * Math.exp(-x * 260) * (0.55 * gurultu() + Math.sin(2 * Math.PI * f * x)));
const efekt = {
  klik: (t) => { vurus(t, 0.5, 1900); vurus(t + 0.085, 0.3, 2500); },
  tus: (t) => vurus(t, 0.13, 1300),
  zil: (t) => ekle(t, 1.2, (x) => [[1, 0.13], [2.76, 0.07], [5.4, 0.035]].reduce((a, [o, g]) => a + g * Math.min(1, x / 0.002) * Math.exp(-x * (4 + o)) * Math.sin(2 * Math.PI * 1318.5 * o * x), 0)),
};
for (const [ad, t] of Z.sesler) efekt[ad](t);
for (const { dosya, t } of Z.konusma) {
  const { stdout } = spawnSync(ffmpeg, ['-v', 'error', '-i', varlik + dosya, '-af', 'highpass=f=80,equalizer=f=3000:t=q:w=1:g=2,acompressor=threshold=-20dB:ratio=3:attack=5:release=80', '-ar', String(RATE), '-ac', '1', '-f', 'f32le', '-'], { maxBuffer: 1 << 28 });
  const v = new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + (stdout.length & ~3)));
  if (!v.length) throw new Error(dosya + ' okunamadı');
  // Cümleler aynı yükseklikte duyulsun: yalnızca konuşulan anların ortalaması eşitlenir.
  let t2 = 0, say = 0, tepe = 0; const s = Math.floor(t * RATE);
  for (const x of v) { const a = Math.abs(x); if (a > tepe) tepe = a; if (a > 0.01) { t2 += x * x; say++; } }
  const kat = Math.min(0.19 / Math.sqrt(t2 / say), 0.9 / tepe);
  for (let i = 0; i < v.length && s + i < N; i++) S[s + i] += v[i] * kat;
  for (let i = Math.max(0, s - 0.35 * RATE); i < Math.min(N, s + v.length); i++) kis[Math.floor(i)] = 1;
}
const buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(RATE, 24); buf.writeUInt32LE(RATE * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
let k = 0;
for (let i = 0; i < N; i++) {
  k += (kis[i] - k) / (0.12 * RATE);
  const t = i / RATE, fade = Math.min(1, t / 0.5) * Math.min(1, (LEN - t) / 3);
  for (const [k, ch] of [L, R].entries()) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, Math.tanh(ch[i] * 3) * fade * (0.42 - 0.31 * k) + E[i] * 0.6 + S[i])) * 32000), 44 + i * 4 + k * 2);
}
writeFileSync(varlik + 'ses.wav', buf);
