// keys.js v1.0 - the buttons that matter where you are now, in words, down the left side whenever you are on a world. The / key folds it away.
import { S, touch, near } from './main.js'; import { label as any, keysFor, show } from './cmd.js'; import { B } from './build.js';
const label = (c, none = '') => { const k = c === '+attack' ? null : keysFor(c).find(k => !/^m(ouse|wheel)/.test(k)); return k ? show(k) : any(c, none); };          // the keyboard key first, if there is one
const FOOT = [
  [() => ['+forward', '+moveleft', '+back', '+moveright'].map(c => label(c)).join(''), 'walk'], ['+jump', 'jump, keep holding: jetpack'], ['+attack', 'shoot'], [() => '1-0', 'your guns (I: the ones you found)'], [() => 'G', 'drop a found gun'], ['gun digging', 'the digging gun: hold it on the ground to burrow'], ['reload', 'reload'], [() => S.battle ? label('go') : '', 'air strike, when the bar is full'],
  ['use', 'get in the ship, or into a car'], ['callship', 'call the ship to you'], ['build', 'build sentry guns and walls'], ['sentry', 'drop a sentry gun'], ['torch', 'flashlight'], ['nightvision', 'night vision, in the dark'], ['view', 'see yourself, or not'], [() => S.hook && S.F.b?.key !== 'earth' ? label('grapple') : '', 'grappling hook, jump lets go'],
], CITY = FOOT0 => [...FOOT0.slice(0, 6), ['grapple', 'grappling hook, jump lets go'], ...FOOT0.slice(6)], FLY = [
  ['+jump', 'up'], ['+movedown', 'down'], [() => ['+forward', '+back'].map(c => label(c)).join(' '), 'forward, back'], [() => ['+moveleft', '+moveright'].map(c => label(c)).join(' '), 'turn'], ['+speed', 'hold: faster'], ['+attack', 'shoot'], ['use', 'jump out, with a parachute'], ['view', 'inside or outside'],
], FALL = [
  ['+jump', 'open the parachute, or cut it loose'], [() => ['+forward', '+back'].map(c => label(c)).join(' '), 'dive, or float'], [() => ['+moveleft', '+moveright'].map(c => label(c)).join(' '), 'steer'], ['+jet', 'hold: fly with the jetpack'], ['grapple', 'grappling hook'],
], DRIVE = [
  [() => ['+forward', '+back'].map(c => label(c)).join(' '), 'drive, reverse'], [() => ['+moveleft', '+moveright'].map(c => label(c)).join(' '), 'steer'], ['+speed', 'hold: go faster'], ['+attack', 'fire the lasers'], ['+jump', 'take off'], ['+movedown', 'brake'], ['torch', 'high beams'], ['nightvision', 'night vision, in the dark'], ['use', 'get out and walk'], ['eva', 'jump out'], ['impulse 1', 'stand up and shoot'], ['view', 'inside or outside'], ['map', 'star map'],
], CAR = [
  [() => ['+forward', '+back'].map(c => label(c)).join(' '), 'drive, reverse'], [() => ['+moveleft', '+moveright'].map(c => label(c)).join(' '), 'steer'], ['+jump', 'handbrake'], ['+speed', 'hold: floor it'], ['help', 'horn'], ['radio', 'radio'], ['torch', 'headlights'], ['+attack', 'shoot out of the window'], ['use', 'get out, moving or not'], ['view', 'inside or outside'],
], RIDE = [
  [() => ['+forward', '+back'].map(c => label(c)).join(' '), 'go, reverse'], [() => ['+moveleft', '+moveright'].map(c => label(c)).join(' '), 'steer'], ['+speed', 'hold: really go'], ['+jump', 'jump. It bounces'], ['+attack', 'shoot while you ride'], ['use', 'jump off, at any speed'], ['view', 'inside or outside'],
], SWIM = [
  [() => ['+forward', '+moveleft', '+back', '+moveright'].map(c => label(c)).join(''), 'swim where you look'], ['+jump', 'up'], ['+movedown', 'down'], ['+speed', 'hold: swim faster'], ['+attack', 'shoot'], [() => '1-0', 'choose a gun'], ['torch', 'flashlight'], ['use', 'back to the ship, or call it'],
];
const FLOAT = [[() => ['+forward', '+moveleft', '+back', '+moveright'].map(c => label(c)).join(''), 'swim'], ['+movedown', 'dive: a whole world is down there'], ['use', 'back to the ship, or call it'], ['view', 'see yourself, or not']];
const TOWN = CITY(FOOT); let e, was = '', open = true;
export function init() {
  try {
    open = localStorage.getItem("axle.keys") !== "0";
  } catch {
  }
  let css = document.createElement("style");
  css.textContent = `#keys{position:fixed;left:var(--pad);top:128px;z-index:3;font:500 11px/1.75 "JetBrains Mono",monospace;color:#cfe1ee;text-shadow:0 1px 2px #000,0 0 6px rgba(0,0,0,.7);pointer-events:none;opacity:.86}
.out #keys{top:46px}#keys div{display:flex;gap:9px;align-items:baseline}#keys b{min-width:34px;font-weight:700;font-size:10px;line-height:15px;text-align:center;color:#eaf5fc;background:rgba(8,19,31,.72);border:1px solid var(--line2);border-radius:3px;padding:0 5px}#keys p{margin:5px 0 0;color:#9dbdd0;font-size:10px}
@media(max-height:620px){#keys{line-height:1.45;font-size:10px}}`, document.head.append(css), e = Object.assign(document.createElement("div"), { id: "keys" }), document.body.append(e);
}
export function toggle() { open = !open; was = ''; try { localStorage.setItem('axle.keys', open ? '1' : '0'); } catch { } }
export const list = () => S.sea ? SWIM : S.mode === 'WALK' ? S.rv ? RIDE : S.car ? S.car.fly ? FLY : CAR : S.hop ? null : near.sea ? FLOAT : S.F.b?.key === 'earth' && !S.sea ? S.bail ? FALL : TOWN : FOOT : S.mode === 'LANDED' && !S.stand ? DRIVE : null;
export function update() {
  if (!e || touch) return; const L = S.ui && !S.dead && !B.on && !S.racing ? list() : null, k = L ? `${open}${L === FOOT ? S.hook ? 'h' : 'f' : L === TOWN ? 't' : L === FLY ? 'y' : L === FALL ? 'p' : L === CAR ? 'c' : L === RIDE ? 'r' : L === SWIM ? 's' : L === FLOAT ? 'w' : 'd'}` : ''; if (k === was) return; was = k; e.style.display = L ? 'block' : 'none'; if (!L) return;
  const K = label('keys', '/'); e.innerHTML = open ? L.map(([c, t]) => [typeof c === 'function' ? c() : label(c), t]).filter(x => x[0]).map(([a, t]) => `<div><b>${a}</b>${t}</div>`).join('') + `<p>${K} hides this, ${label('help')} shows every key</p>` : `<p>${K} shows the keys</p>`;
}
