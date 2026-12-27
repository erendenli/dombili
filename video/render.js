// HyperFrames'i yerel ffmpeg ile çalıştırır: denetler, sonra MP4 üretir.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
import { klasor, tur } from './ortak.js';
const env = { ...process.env, HYPERFRAMES_FFMPEG_PATH: require('ffmpeg-static'), HYPERFRAMES_FFPROBE_PATH: require('ffprobe-static').path };
const ek = process.argv.slice(2).filter((a) => a !== '--gercek');
const args = ek.length ? ek : ['render', '--output', tur === 'gercek' ? 'gercek.mp4' : '../docs/demo.mp4', '--crf', '20'];
const program = import.meta.dirname + '/node_modules/.bin/hyperframes';
process.exit(spawnSync(`"${program}"`, args, { stdio: 'inherit', env, shell: true, cwd: klasor }).status ?? 1);
