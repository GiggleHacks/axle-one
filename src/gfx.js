// gfx.js v1.0 - how good it looks against how fast it runs. Three ready-made choices and every switch on its own, kept with the other settings (axle.cfg).
// No graphics and no page needed, so it can be tested. r_detail is read before the game is built (how many things there are, how fine the ground is): it takes a restart. The rest works at once
import { cv, cvar, set } from './cvar.js';
export const CFG = 'axle.cfg', NAMES = ['fastest', 'fast', 'best'];
export const PRESETS = {
  fastest: { r_scale: .5, r_fps: 100, r_detail: 0, r_shadows: 0, r_bloom: 0, r_ao: 0, r_aa: 0 },          // for a laptop of ten years ago
  fast: { r_scale: .75, r_fps: 100, r_detail: 0, r_shadows: 0, r_bloom: 0, r_ao: 0, r_aa: 1 },
  best: { r_scale: 1, r_fps: 60, r_detail: 1, r_shadows: 1, r_bloom: 1, r_ao: 1, r_aa: 1 },              // as the game always was
};
const B = PRESETS.best, sw = { min: 0, max: 1, save: 1 };
cvar('r_scale', B.r_scale, 'how sharp the picture is, 0.3 to 1. The strongest switch of all on a slow graphics card', { min: .3, max: 1, save: 1 });
cvar('r_fps', B.r_fps, 'pictures a second to aim for. The picture gets softer before it gets slower. Your screen sets the limit: a 60 Hz screen shows 60', { min: 30, max: 240, save: 1 });
cvar('r_detail', B.r_detail, '0: fewer cars, trees, people and sparks, coarser ground. Needs a restart', sw); cvar('r_shadows', B.r_shadows, '0: no shadows', sw); cvar('r_bloom', B.r_bloom, '0: bright things do not glow', sw); cvar('r_ao', B.r_ao, '0: no shade in corners', sw); cvar('r_aa', B.r_aa, '0: no smooth edges', sw);
// which choice these values are, or '' for a mix of your own
export const which = (v = cv) => NAMES.find(n => Object.entries(PRESETS[n]).every(([k, x]) => Math.abs((v[k] ?? B[k]) - x) < .001)) || '';
// the same out of the saved text and back into it, for the moment before the settings have been read. Only what differs from the default is written, as cmd.js does
export const read = t => { const o = { ...B }; for (const m of String(t || '').matchAll(/^(r_\w+) "([-\d.]+)"$/gm)) if (m[1] in B && Number.isFinite(+m[2])) o[m[1]] = +m[2]; return o; };
export const write = (t, o) => [...String(t || '').split('\n').filter(l => l && !(l.split(' ')[0] in B)), ...Object.entries({ ...read(t), ...o }).filter(([k, v]) => v !== B[k]).map(([k, v]) => `${k} "${v}"`)].join('\n');
const load = () => { try { return localStorage.getItem(CFG) || ''; } catch { return ''; } }, store = t => { try { localStorage.setItem(CFG, t); } catch { } };
// what the game is being built with. ?gfx=fastest in the address picks one, and it stays picked
const ask = typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('gfx') || ''; if (PRESETS[ask]) { store(write(load(), PRESETS[ask])); const u = new URL(location.href); u.searchParams.delete('gfx'); history.replaceState(null, '', u); }          // out of the address again, or it would undo what you pick later
export const start = typeof localStorage === 'undefined' ? { ...B } : read(load());
Object.assign(cv, start);          // so that the very first picture is already right
export function pick(n) { const p = PRESETS[n]; if (!p) return false; store(write(load(), p)); for (const k in p) set(k, p[k]); return true; }          // set() saves too, once the settings have been read
// the graphics card gave up (too much for it: the picture is gone and nothing brings it back). Start again with the least there is
export function rescue(canvas) {
  canvas.addEventListener('webglcontextlost', () => { if (document.querySelector('#quit')) return; const was = which() === 'fastest'; store(write(load(), PRESETS.fastest)); document.exitPointerLock?.();
    const e = document.createElement('div'); e.id = 'quit'; e.innerHTML = `<div><h1>The graphics card stopped</h1><p>${was ? 'The picture is gone. Starting again usually brings it back.' : 'It was too much for it. Graphics are now set to FASTEST.'}</p><button>START AGAIN</button></div>`; e.querySelector('button').onclick = () => location.reload(); document.body.append(e); });
}
export const restart = (v = cv) => (v.r_detail ? 1 : 0) !== (start.r_detail ? 1 : 0);          // is the game still running with the other amount of things?
