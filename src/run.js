// run.js v1.0 - one run of the horde: what it counts, the health the heads take, how it ends, the summary, and what this browser remembers of it
import * as M from './main.js'; import { S } from './main.js'; import { CV, DEF } from './quake.js'; import { label } from './cmd.js'; import { UPGRADES, readRecords, better } from './rules.js';
export const RUN = { on: false, wave: 0, kills: 0, combo: 0, best: 0, lv: {}, cheat: false, ended: null };      // combo: the streak going now. best: the longest
const KEY = 'axle.horde', onFoot = () => S.mode === 'WALK' && !S.hop && !S.dead;
const load = () => { try { return localStorage.getItem(KEY); } catch { return null; } }, store = t => { try { t === null ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, t); } catch { } };      // a browser with no storage still plays
let hud, hooks, hurtEl, sumEl, up = null, old = null, set = 'other', world = '', before = null, wrote = null, told = false, comboT = 0;      // old: the record as this run found it
export function init(h, hk) {
  hud = h; hooks = hk; hurtEl = Object.assign(document.createElement('div'), { id: 'hhurt' }); sumEl = Object.assign(document.createElement('div'), { id: 'hsum', className: 'off' }); document.body.append(hurtEl, sumEl);
}

// ---------------------------------------------------------------- what the rest of the game asks
export const val = id => RUN.on && RUN.lv[id] ? UPGRADES[id].v[RUN.lv[id] - 1] : null;
export const paused = () => RUN.on && !onFoot();
export const shown = () => Math.max(0, S.hp - (S.bit || 0));                   // head damage is kept apart, so the server's number never gives health back
export const showing = () => !!up;
export const bestWave = () => old ? RUN.cheat ? old.wave : Math.max(old.wave, RUN.wave) : 0;

// ---------------------------------------------------------------- cheats
const cheating = () => !!(S.god || S.noclip) || Object.keys(DEF).some(k => k.startsWith('sv_') && CV[k] !== DEF[k]);
export function cheated() { if (!RUN.on || RUN.cheat) return; RUN.cheat = true; if (wrote !== null && load() === wrote) store(before); }      // what this run already saved is taken back
const check = () => { if (cheating()) cheated(); };

// ---------------------------------------------------------------- start, count, end
export function begin() {
  hide(); Object.assign(RUN, { on: true, wave: 0, kills: 0, combo: 0, best: 0, lv: {}, cheat: false, ended: null }); comboT = 0; told = false; wrote = null;
  set = S.F.b.key === 'uranus' ? 'uranus' : 'other'; world = S.F.b.name; old = readRecords(load())[set]; check();      // the world now: a run can end by leaving it
}
function save() {
  check(); if (RUN.cheat || !RUN.wave) return; const was = load(); if (wrote === null || was !== wrote) before = was;
  wrote = JSON.stringify(better(readRecords(was), set, { wave: RUN.wave, kills: RUN.kills, combo: RUN.best, world }).recs); store(wrote);
}
export function wave(w) {                                  // saved as each one starts, so a closed tab loses nothing. True once, when it passes the old best
  if (!RUN.on) return false; RUN.wave = w; save(); if (told || RUN.cheat || !old || w <= old.wave) return false; return told = true;
}
export function popped(mine) {
  RUN.kills++; if (!mine) return;                          // counted with no run going too, begin() starts again from nothing
  RUN.combo = comboT > 0 ? RUN.combo + 1 : 1; comboT = 1.6; RUN.best = Math.max(RUN.best, RUN.combo);
}
export function end(how) {
  if (!RUN.on) return; save(); RUN.on = false; RUN.ended = how; hooks.over(); const w = RUN.wave || 1;
  if (how !== 'left') return show(how, w);
  const best = RUN.cheat ? old?.wave : Math.max(old?.wave || 0, RUN.wave); hud.toast(`Run over at wave ${w}`, best ? `Your best is ${best}.` : RUN.cheat ? 'Not counted.' : '');
}

// ---------------------------------------------------------------- health
export function bite(n) {
  if (S.god || S.dead) return; S.bit = (S.bit || 0) + n * (val('suit') ?? 1); S.hpT = S.time; S.shake = Math.max(S.shake, 1.2); hurtEl.style.opacity = 1; if (shown() <= 0) fell();
}
// The server never hears of bites or of the pause, so it may have healed when we have not. Then only what this hit did comes off, never its number
export function served(hp) {                               // the server's health after a hit, made into ours
  const now = performance.now(), healed = hp > S.srv || now - S.srvAt > (hp === S.srv ? 5000 : 6000), was = healed ? 100 : S.srv ?? 100; S.srv = hp; S.srvAt = now;      // it heals 6 s after its last hit
  return S.bit || S.held ? Math.max(S.bit ? 0 : 1, S.hp - (was - hp)) : hp;      // at 0 only the heads kill, and the server says it is alive
}
export function fell() {                                   // killed by heads: up again where you fell
  S.hp = 100; S.bit = 0; const f = document.querySelector('#fade'); f.style.opacity = 1; setTimeout(() => f.style.opacity = 0, 260); if (RUN.on) end('heads'); else hooks.lost();
}

// ---------------------------------------------------------------- the summary
function show(how, w) {
  const side = RUN.cheat ? 'not counted' : !RUN.wave ? old ? `your best is ${old.wave}` : '' : !old ? 'your first record' : RUN.wave > old.wave ? `NEW RECORD, best was ${old.wave}` : `your best is ${old.wave}`;
  const ups = Object.entries(RUN.lv).map(([id, n]) => `${UPGRADES[id].name} ${n}`).join(' · '), key = M.touch ? '' : label('nextgoal');
  sumEl.innerHTML = `<h2>${how === 'heads' ? 'THE HEADS GOT YOU' : 'YOUR RUN IS OVER'}</h2><p>WAVE <b>${w}</b> <span>${side}</span></p><p>popped <b>${RUN.kills}</b> <span>best combo x${RUN.best}</span></p>${ups ? `<p>${ups}</p>` : ''}<button data-a="again">${key ? `[${key}] ` : ''}AGAIN</button>`;
  sumEl.classList.remove('off'); up = { t: 0, from: null, foot: S.mode === 'WALK' };
}
export function hide() { up = null; sumEl?.classList.add('off'); }

// ---------------------------------------------------------------- every frame
export function tick(dt) {
  if ((comboT -= dt) <= 0) RUN.combo = 0;
  if (RUN.on) check();
  if (paused()) { S.hpT = (S.hpT || 0) + dt; if (S.hp < 100) S.held = 1; }      // the ship is no place to heal, whatever the server thinks
  if (+hurtEl.style.opacity > 0) hurtEl.style.opacity = Math.max(0, +hurtEl.style.opacity - dt * 1.8);
  if (!up) return; const foot = S.mode === 'WALK'; if (onFoot()) up.from ||= S.man.pos.clone();      // from: where you first stood with it up
  if ((up.t += dt) > 15 || (up.foot && !foot) || (onFoot() && S.man.pos.distanceTo(up.from) > .01)) hide(); else up.foot = foot;
}
