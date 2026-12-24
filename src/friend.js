// friend.js - two pilots on foot, face to face, get one small prompt: Friend. When both take it they cannot hurt each other any more. The server holds the friendship (server/mp.mjs), this is the asking
import * as THREE from 'three'; import { S } from './main.js'; import { mp, tx } from './mp.js'; import { faceToFace } from './net.js'; import * as snd from './audio.js';
export const friends = new Set(), asked = new Map(), mine = new Map();          // ids: friends; who asked me and when; whom I asked and when
const V = THREE.Vector3, f = new V(), LIVE = 30; let box = null, who = 0, shown = '', lost = 0;
const nm = id => mp.others.get(id)?.name || 'Someone';
export function reset() { friends.clear(); asked.clear(); mine.clear(); who = 0; draw(); }
export function got(m) {
  if (m.t === 'asked') { if (!asked.has(m.id)) snd.play('friend_ask', .6); asked.set(m.id, S.time); }
  else if (m.t === 'friends') { friends.add(m.id); asked.delete(m.id); mine.delete(m.id); snd.play('friend_made', .7); }
}
export function choose() { const o = mp.others.get(who); if (!o || friends.has(who) || S.time - (mine.get(who) ?? -99) < 3) return false; mine.set(who, S.time); tx({ t: 'friend', id: who }); draw(); return true; }
// ask somebody on the same world, however far off (the map's menu)
export function ask(id) { const o = mp.others.get(id); if (!o || friends.has(id) || o.body !== S.F.b) return false; mine.set(id, S.time); tx({ t: 'friend', id }); return true; }
// how near o is in metres if the two of us could become friends now, else 0
function near(o) {
  if (!o.s || o.mode !== 2 || o.away || o.dead > performance.now() || o.body !== S.F.b || !!o.s[2] !== S.F.rot || friends.has(o.id)) return 0;
  const d = o.man.distanceTo(S.man.pos) * 1000; if (S.time - (asked.get(o.id) ?? -99) < LIVE) return d; if (d > 6) return 0;          // they asked: no need to stare at each other
  return d < (o.id === who ? 6 : 4) && faceToFace(S.man.pos, S.man.h, o.man, f.set(0, 0, 1).applyQuaternion(o.mq), o.id === who ? .35 : .65) ? d : 0;
}
export function update() {
  let best = 0, bd = 1e9; if (mp.on && S.mode === 'WALK' && !S.car && !S.dead && !S.arrest) for (const o of mp.others.values()) { const d = near(o); if (d && d < bd) { bd = d; best = o.id; } }
  if (best) { who = best; lost = S.time; } else if (who && (S.time - lost > .8 || friends.has(who) || S.dead || S.arrest)) who = 0; draw();
}
function draw() {
  const waiting = who && S.time - (mine.get(who) ?? -99) < LIVE, theirs = who && S.time - (asked.get(who) ?? -99) < LIVE, text = !who ? '' : waiting ? `Waiting for ${nm(who)}` : theirs ? `${nm(who)} wants to be friends` : nm(who);
  const key = text + '|' + !!waiting; if (key === shown) return; shown = key; if (!box) return; box.classList.toggle('off', !who); box.firstElementChild.textContent = text; box.lastElementChild.classList.toggle('off', !!waiting);
}
export function init() {
  box = document.getElementById('friend'); if (!box) return; box.lastElementChild.addEventListener('click', e => { e.stopPropagation(); choose(); });
  addEventListener('keydown', e => { if (e.code !== 'KeyY' || e.repeat || !who || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName)) return; if (choose()) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
}
