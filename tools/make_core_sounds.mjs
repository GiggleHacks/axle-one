// make_core_sounds.mjs v1.0 - the sounds of the cores: whatever a world definition (src/cores/worlds) asks for and public/snd does not have yet, from ElevenLabs.
// Key from the ELEVENLABS_API_KEY environment variable only. Existing files are kept (delete one to have it made again). node tools/make_core_sounds.mjs [all|key,key,...] [--list]
import fs from 'fs'; import { execFileSync } from 'child_process'; import { LIST, COMMON } from '../src/cores/worlds/index.js';
const args = process.argv.slice(2), list = args.includes('--list'), which = args.find(a => !a.startsWith('--')) || 'all', KEY = process.env.ELEVENLABS_API_KEY;
const keys = which === 'all' ? null : which.split(','), want = [...Object.entries(COMMON).map(([k, s]) => [`core_${k}`, s]), ...LIST.filter(d => !keys || keys.includes(d.key)).flatMap(d => Object.entries(d.sounds).map(([k, s]) => [`core_${d.key}_${k}`, s]))];
const todo = want.filter(([n]) => !fs.existsSync(`public/snd/${n}.mp3`)); console.log(`${want.length} sounds asked for, ${todo.length} to make${todo.length ? ': ' + todo.map(t => t[0]).join(' ') : ''}`);
if (list) process.exit(0);
fs.mkdirSync('raw/core', { recursive: true }); fs.mkdirSync('public/snd', { recursive: true });          // raw/core, not raw/snd: make_sounds.mjs levels everything it finds there its own way
const post = async body => { for (let a = 0; a < 4; a++) { const r = await fetch('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128', { method: 'POST', headers: { 'xi-api-key': KEY, 'content-type': 'application/json' }, body: JSON.stringify(body) }); if (r.ok) return Buffer.from(await r.arrayBuffer()); const t = await r.text(); if (r.status === 429 && a < 3) { await new Promise(s => setTimeout(s, 4000 * (a + 1))); continue; } throw new Error(`${r.status} ${t.slice(0, 220)}`); } };
let failed = 0;
for (const [n, s] of todo) {
  const raw = `raw/core/${n}.mp3`;
  if (!fs.existsSync(raw)) {
    if (!KEY) throw new Error('set ELEVENLABS_API_KEY');
    try { fs.writeFileSync(raw, await post({ text: s.prompt, duration_seconds: s.sec, prompt_influence: .45, ...(s.loop ? { loop: true, model_id: 'eleven_text_to_sound_v2' } : {}) })); console.log('made', n); } catch (e) { failed++; console.log('FAILED', n, e.message); if (/^(401|402|403)/.test(e.message)) break; continue; }
  }
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-threads', '8', '-i', raw, '-af', `highpass=f=24,loudnorm=I=${s.lufs ?? -24}:TP=-2:LRA=9`, '-ar', '44100', ...(s.loop ? [] : ['-ac', '1']), '-b:a', s.loop ? '104k' : '72k', `public/snd/${n}.mp3`]);
}
fs.writeFileSync('public/snd/index.json', JSON.stringify(fs.readdirSync('public/snd').filter(f => f.endsWith('.mp3')).map(f => f.slice(0, -4)))); console.log('public/snd', fs.readdirSync('public/snd').length - 1, 'files');
if (failed) process.exitCode = 1;
