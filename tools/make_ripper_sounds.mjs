// make_ripper_sounds.mjs v1.0 - the long sounds of the Black Hole Ripper: the spin-up, the shot, the breath before it, and the seventy seconds of a world going. Pieces from ElevenLabs, stretched and laid over each other by ffmpeg
// Key from the ELEVENLABS_API_KEY environment variable only. Raw pieces are kept in raw/ripsnd (delete one to have it made again). node tools/make_ripper_sounds.mjs
import fs from 'fs'; import { execFileSync } from 'child_process'; const KEY = process.env.ELEVENLABS_API_KEY, DIR = 'raw/ripsnd'; fs.mkdirSync(DIR, { recursive: true });
const L = {
  spin: ['A colossal machine spins up from standstill: heavy rotor turning slowly, faster and faster, deep turbine whine rising into a screaming howl, metal rattling, electricity crackling, unbearable tension', 10],
  spin2: ['Gigantic gyroscope and electric turbine winding up, sub bass throb getting faster and faster, rising pitch siren', 10],
  fire: ['Doomsday cannon fires: monstrous distorted bass blast that tears reality open, then a long slow warping roar with metallic screaming, bending downward in pitch, huge echo', 14],
  suck: ['Reversed explosion, everything sucked inwards into one point, violent rising whoosh that suddenly stops dead', 3.5],
  crack: ['The loudest explosion ever, cataclysmic nuclear blast, razor sharp crack then gigantic sub bass, close perspective, no music', 12],
  roll: ['Enormous nuclear explosion rolling and roaring on and on, endless deep thunder, shockwave rumbling through mountains, no music', 22],
  water: ['Underwater nuclear test: gigantic column of water thrown into the sky, tremendous roaring white water and deep boom, massive wave crashing down, no music', 22],
  crust: ['The crust of a planet tearing apart, continents cracking, colossal rock breaking and grinding, deep and huge, no music', 20],
  groan: ['Cosmic groan of a dying planet, very low eerie howling metal and whale like bending tones, long decay', 20],
  maw: ['A gigantic black hole devouring a planet, endless inward sucking roar, deep warping gravity drone bending space, terrifying, no music', 22],
  swirl: ['Massive cosmic whirlpool spinning faster and faster, colossal rushing vortex wind circling around, deep and rising, no music', 22],
  jet: ['Continuous gigantic plasma beam blasting into space, roaring electric energy jet, deep and distorted, no music', 15],
  debris: ['Endless storm of giant boulders and burning debris flying past, whooshes, deep impacts near and far', 20],
};
const post = async body => { for (let a = 0; a < 4; a++) { const r = await fetch('https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128', { method: 'POST', headers: { 'xi-api-key': KEY, 'content-type': 'application/json' }, body: JSON.stringify(body) }); if (r.ok) return Buffer.from(await r.arrayBuffer()); const t = await r.text(); if (r.status === 429 && a < 3) { await new Promise(s => setTimeout(s, 4000 * (a + 1))); continue; } throw new Error(`${r.status} ${t.slice(0, 220)}`); } };
const f = n => `${DIR}/${n}.mp3`, todo = Object.entries(L).filter(([n]) => !fs.existsSync(f(n))); if (todo.length && !KEY) throw new Error('set ELEVENLABS_API_KEY');
for (let i = 0; i < todo.length; i += 3) await Promise.all(todo.slice(i, i + 3).map(async ([n, [text, sec]]) => { fs.writeFileSync(f(n), await post({ text, duration_seconds: sec, prompt_influence: .5 })); console.log('made', n); }));
// parts: [piece, start s, volume, speed (below 1: longer and deeper), fade in s, fade out at s, fade out s]. A ~ in front of the name: backwards
const mix = (out, len, lufs, parts, post = '', gain = 1) => { if (process.env.ONLY && process.env.ONLY !== out) return;          // ONLY=rip_fall makes just that one again
  const lab = parts.map((_, i) => `[p${i}]`).join(''), g = parts.map(([n, at, v, sp = 1, fi = 0, fo = 0, fd = 1], i) => `[${i}]aresample=44100,aformat=channel_layouts=stereo,silenceremove=start_periods=1:start_threshold=-40dB:start_silence=0.004${n[0] === '~' ? ',areverse' : ''},asetrate=${Math.round(44100 * sp)},aresample=44100${fi ? `,afade=t=in:d=${fi}` : ''}${fo ? `,afade=t=out:st=${fo}:d=${fd}` : ''},volume=${v},adelay=${Math.round(at * 1000)}:all=1[p${i}]`).join(';');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-threads', '8', ...parts.flatMap(([n]) => ['-i', f(n.replace('~', ''))]), '-filter_complex', `${g};${lab}amix=inputs=${parts.length}:normalize=0:duration=longest,apad,atrim=0:${len},highpass=f=22${post},loudnorm=I=${lufs}:TP=-1:LRA=18,volume=${gain},alimiter=limit=0.95`, '-ar', '44100', '-b:a', len > 30 ? '96k' : '112k', `public/snd/${out}.mp3`]); console.log(out, len, 's', Math.round(fs.statSync(`public/snd/${out}.mp3`).size / 1024), 'KB');
};
mix('rip_charge', 8.4, -14, [['spin', 0, 1], ['spin2', 0, .8]], ',volume=\'0.35+0.65*min(1,t/7)\':eval=frame,afade=t=out:st=7.9:d=0.12');
mix('rip_fire', 15, -11, [['fire', 0, 1], ['crack', 0, .7, .7, 0, 5, 6], ['groan', 1.5, .45, 1.3, 1, 8, 5]], ',afade=t=out:st=11:d=4');
mix('rip_suck', 3, -14, [['suck', 0, 1], ['spin', 0, .35, 1.4, .5, 2.2, .3]], ',afade=t=out:st=2.72:d=0.1');
// a world going: the crack, then the water going up on all sides, the core at 9 s, the crust, blow after blow, and at 58 s the last one
mix('rip_boom', 74, -12, [['crack', 0, 1.5], ['crack', .05, 1.2, .5], ['water', .8, 1, .62, .4, 26, 9], ['roll', 2, .9, .6, 1, 28, 8], ['crack', 9, 1.4, .72], ['crust', 9.5, .9, .7, .3, 20, 8], ['roll', 24, .8, .5, 4, 34, 10], ['debris', 14, .6, .8, 3, 18, 6], ['crack', 21, .7, .85], ['crack', 30, .6, .62], ['groan', 26, .7, .55, 5, 28, 8], ['crust', 36, .6, .55, 2, 26, 10], ['crack', 41, .5, .8], ['debris', 40, .4, .6, 4, 24, 8], ['crack', 58, 1.2, .45]], ',afade=t=out:st=66:d=8', 2);
// a giant being eaten: the crust cracks, everything is drawn in, wave after wave comes in backwards, the beams light at 9 s, faster and faster until it shuts at 58 s
mix('rip_fall', 74, -12, [['crack', 0, 1.1, .5, 0, 9, 6], ['crust', .4, 1, .6, .2, 24, 8], ['maw', 1, 1, .7, 2, 26, 5], ['groan', 3, .8, .6, 2, 26, 6], ['~crack', 2, .8, .75], ['jet', 9, 1, .62, .1, 18, 6], ['~roll', 12, .7, 1], ['swirl', 18, .8, .75, 4, 24, 5], ['~crack', 24, .9, .7], ['crust', 28, .8, .7, 2, 22, 6], ['maw', 32, 1.1, .85, 3, 24, 1.6], ['~roll', 36, .9, 1], ['swirl', 40, 1, 1.15, 3, 16.6, 1], ['spin', 48.4, .9, 1.05], ['suck', 54.6, 1.3, 1], ['crack', 58, 1.7, .5], ['fire', 58.05, 1, .6], ['groan', 60, .5, .5, 1, 9, 5]], ',afade=t=out:st=66:d=8', 1.8);
// a ship that hits a world at full speed (impact.js): the crack, the long roll, rock and wreckage raining down
mix('crash_nuke', 26, -11, [['crack', 0, 1.5], ['crack', .04, 1.3, .5], ['water', .5, .7, .7, .2, 9, 8], ['roll', .8, 1, .7, .5, 14, 9], ['crust', 1.5, .8, .8, .3, 10, 7], ['debris', 3, .9, .85, 1.5, 13, 7], ['crack', 6, .5, .7]], ',afade=t=out:st=20:d=6');
fs.writeFileSync('public/snd/index.json', JSON.stringify(fs.readdirSync('public/snd').filter(f => f.endsWith('.mp3')).map(f => f.slice(0, -4))));
