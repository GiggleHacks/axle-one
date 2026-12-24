// cores-engine.test.mjs v1.0 - the whole core engine run without a browser: the game around it is stood in for, and a man is put at the mouth, at the seal and in the chamber of every core
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import * as esbuild from 'esbuild';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const STUBS = {
  main: `import { Vector3, PerspectiveCamera } from 'three'; export const S = { log: [] }, mpx = {}, cam = new PerspectiveCamera(), camF = new Vector3(); export const toW = (v, o) => S.F.rot ? o.copy(v).applyQuaternion(S.F.b.q) : o.copy(v); export const groundAt = p => S.floor(p); export const gun = { on: true, toCam: (p, o) => o.copy(p).sub(camF).multiplyScalar(1000), S: { boom() { }, smoke() { } } };`,
  input: `export const I = { lmb: false, hold: {} };`, mp: `export const sent = [], mp = { on: true }, tx = m => sent.push(m);`,
  dig: `import { Field } from '${path.join(root, 'src/carve.js').replaceAll('\\', '/')}'; export const D = {}; const W = new Map(); export const field = b => { if (!W.has(b)) W.set(b, { sv: 1, F: new Field(p => b.R) }); return W.get(b); };`,
  audio: `export const heard = new Set(); const n = k => heard.add(Array.isArray(k) ? k[0] : k); export const at = n, loop = n, play = n, preload = () => { }, room = () => { }, muffle = () => { };`,
  monsters: `import { Object3D } from 'three'; export const MON = { ready: true, live: [], list: ['underground', 'deep', 'ultra_rare'].map(hab => ({ hab, name: hab })) }; export function spawnMonster(def, p) { const m = { def, p: p.clone(), m: new Object3D(), spd: .006, hostile: true, fly: false, dead: false }; MON.live.push(m); return m; }`,
  arsenal: `import fs from 'fs'; const list = JSON.parse(fs.readFileSync('${path.join(root, 'public/arsenal/weapons.json').replaceAll('\\', '/')}')); export const AR = { ready: true, list: Array.isArray(list) ? list : list.list || list.weapons, drops: [], found: new Set() }; AR.by = []; for (const w of AR.list) AR.by[w.idx] = w; export function spawnGroundDrop(wid, ammo, p) { const d = { wid, p: p.clone() }; AR.drops.push(d); return d; }`,
};
const out = path.join(root, 'node_modules/.cache/cores-engine.mjs');
await esbuild.build({
  stdin: { contents: `export * from './src/cores/index.js'; export * as M from './src/main.js'; export { WORLDS, LIST } from './src/cores/worlds/index.js'; export { bodies, dirOf, init as ephemInit } from './src/ephem.js'; export * as DG from './src/dig.js'; export * as MON from './src/monsters.js'; export * as AR from './src/arsenal.js'; export * as SND from './src/audio.js'; export * as NET from './src/mp.js'; export * as G from './src/cores/geom.js'; export * as THREE from 'three';`, resolveDir: root },
  bundle: true, format: 'esm', platform: 'node', outfile: out, external: ['three', 'three/*', 'astronomy-engine'], logLevel: 'error',
  plugins: [{ name: 'stubs', setup(b) { b.onResolve({ filter: /\/(main|input|mp|dig|audio|monsters|arsenal)\.js$/ }, a => ({ path: a.path.match(/(\w+)\.js$/)[1], namespace: 'stub' })); b.onLoad({ filter: /.*/, namespace: 'stub' }, a => ({ contents: STUBS[a.path], loader: 'js', resolveDir: root })); } }],
});
const E = await import(pathToFileURL(out).href); E.ephemInit(JSON.parse(fs.readFileSync(path.join(root, 'public/data/ephem.json'))));
const { THREE, M, G, CO } = E, S = M.S, V = THREE.Vector3;
const toasts = [], world = { scene: new THREE.Scene(), hide: [], planets: new Map() };
for (const d of E.LIST) { const b = E.bodies[d.key]; world.planets.set(b, { ready: true, dig: null, terrain: () => b.R }); }
E.init({ toast: a => toasts.push(a) }, world);
const run = (n = 30, dt = 1 / 30, each) => { for (let i = 0; i < n; i++) { S.time += dt; S.ms += dt * 1000; each?.(i); E.update(dt); } };
function arrive(def) {
  E.MON.MON.live.length = 0;          // as the game does on the way to another world
  const b = E.bodies[def.key], pos = E.dirOf(def.site[0], def.site[1], new V()).multiplyScalar(b.R);
  Object.assign(S, { F: { b, rot: true }, mode: 'WALK', time: 100, ms: 1e6, hp: 100, shake: 0, under: 0, ui: true, navAlt: 0, gun: true, torchOn: true, turn: 0, man: { pos, v: new V(), vz: 0, h: new V(), dir: new V(), face: new V(), pitch: 0, air: false } });
  S.floor = p => { const W = E.DG.field(b), l = p.length(); return Math.min(b.R, W.F.ground(p.x, p.y, p.z, b.R, 0) ?? b.R) || l; };
  run(3); return b;
}
const solidWorld = k => !E.bodies[k].gas && k !== 'sun', at = (c, x, y, z) => G.toWorld(c.F, x, y, z, new V());
for (const def of E.LIST.filter(d => solidWorld(d.key))) test(`${def.key}: the core is at the middle of the world, and digging is the way in`, () => {
  const b = arrive(def), c = CO.cur, m = S.man, R = def.chamber.R, W = E.DG.field(b); assert.ok(c && c.def === def && c.mid, 'laid out as soon as you are on the world'); assert.ok(!c.vis, 'not drawn from the surface');
  const o = at(c, 0, 0, 0); assert.ok(o.length() < 1e-9, 'its middle is the middle of the world');
  for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [.6, -.6, .5]]) { const n = Math.hypot(...d), u = d.map(v => v / n); assert.equal(W.F.rock(...Object.values(at(c, ...u.map(v => v * (R + 40))))), true, 'rock round the chamber, on every side'); assert.equal(W.F.rock(...Object.values(at(c, ...u.map(v => v * (R - 8))))), false, 'air inside'); }
  // dig sizes: small at the top, far bigger on a big world's way down, small again at the roof
  const hole = (r, deep) => { S.time += .7; return E.DG.D.core(b, at(c, 0, r, 0), 2, deep) * 1000; }; assert.ok(hole(b.R * 1000, 0) <= 4); assert.ok(hole(b.R * 500, b.R / 2) >= (b.R < 200 ? 1.8 : Math.min(60000, b.R * .2)), 'a big world goes by fast enough'); assert.ok(hole(R + 10, b.R - R / 1000) < 20);
  // in from each of six sides: you come down on something, and it holds you
  for (const u of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { at(c, ...u.map(v => v * (R - 6))); G.toWorld(c.F, ...u.map(v => v * (R - 6)), m.pos); const f = M.mpx.floor(m.pos, 0); assert.ok(f * 1000 >= def.chamber.heart.r - .01 && f * 1000 < R - 5.3, `floor at ${f * 1000} m for ${u}`); G.toWorld(c.F, ...u.map(v => v * (f * 1000 - .05)), m.pos); M.mpx.walls({ pos: m.pos, vz: 0 }); assert.ok(m.pos.length() >= f - .0006, 'not sunk into it'); }
  assert.ok(E.visit('chamber')); run(200); assert.ok(c.vis, 'drawn'); const i = E.info(); assert.ok(i.open && i.far < R + 1, 'inside, nothing shut ' + JSON.stringify([i.inside, i.open, i.far, R, i.local]));
  assert.equal(E.AR.AR.drops.filter(d => d.spotKey.startsWith(`core:${def.key}:v`)).length, def.vault.count, 'the vault is filled'); assert.ok(E.AR.AR.drops.some(d => d.spotKey.startsWith(`core:${def.key}:c`)), 'caches too');
  for (const d of E.AR.AR.drops.filter(d => d.spotKey.startsWith(`core:${def.key}:`))) assert.ok(d.p.length() * 1000 < R, 'all of it at the middle');
  G.toWorld(c.F, 0, R / 2, 0, m.pos); assert.ok(M.mpx.gee(m.pos, 9.8) === def.chamber.gravity * (c.gk ?? 1)); if (c.mid) { assert.ok(!E.MON.MON.live.some(x => x.core), 'it is quiet when you break in'); S.time += 95; run(3); } assert.ok(E.MON.MON.live.some(x => x.core), 'something lives here'); M.mpx.step(1); M.mpx.wind(m.pos, new V(1, 0, 0), .03);
  assert.ok(M.mpx.inside(o), 'the heart is solid'); assert.ok(M.mpx.wallRay(at(c, 0, R - 2, 0), o), 'and a shot meets it');
  for (const s of c.solids.filter(s => !s.off)) M.mpx.struck({ core: s }, o, new V(1, 0, 0), 3); for (const t of [...M.mpx.drones()]) if (t.coreT) M.mpx.dhit(t, 17, 1); run(90);
  S.F = { b, rot: false }; run(2); assert.equal(world.scene.children.length, 0); assert.equal(world.hide.length, 0); assert.equal(CO.cur, null);
  arrive(def); run(5); assert.ok(CO.cur.mid); E.visit('chamber'); run(10); assert.ok(CO.cur.vis, 'and back'); S.F = { b, rot: false }; run(2);
  assert.ok(E.SND.heard.has(`core_${def.key}_amb`)); for (const n of E.SND.heard) if (n && n.startsWith('core_')) assert.ok(fs.existsSync(path.join(root, 'public/snd', n + '.mp3')), 'sound missing: ' + n);
});
for (const def of E.LIST.filter(d => !solidWorld(d.key))) test(`${def.key}: in at the mouth, through the seal, over the middle and out again`, () => {
  const b = arrive(def), c = CO.cur, m = S.man; assert.ok(c && c.def === def, 'the core is laid out when you are near'); assert.ok(c.vis, 'and drawn');
  assert.ok(E.visit('mouth')); run(10);
  // the whole way down is air (a man's middle, a metre up), from below the lip to the chamber
  const W = E.DG.field(b); let checked = 0; for (let i = 1; i < c.path.length; i++) for (const k of [.25, .75]) { const a = c.path[i - 1], q = c.path[i], x = a.x + (q.x - a.x) * k, y = a.y + (q.y - a.y) * k, z = a.z + (q.z - a.z) * k; if (c.groundY(x, z) - y < 8) continue; const p = G.toWorld(c.F, x, y - q.r + 1, z, new V()); assert.equal(W.F.rock(p.x, p.y, p.z), false, `rock in the way at run ${i}`); checked++; }
  assert.ok(checked > 40);
  // a barrier stops you, a shot and a hole; it gives way to fire
  const q = c.plugs[0], at = G.toWorld(c.F, q.at.x, q.at.y - 3, q.at.z, new V()); assert.ok(M.mpx.inside(G.toWorld(c.F, q.at.x, q.at.y, q.at.z, new V())));
  const body = { pos: at.clone(), vz: 0 }; assert.ok(M.mpx.walls(body), 'pushed out of the plug');
  { const s = E.DG.D.soft(b, G.toWorld(c.F, 0, c.yc + c.R, 0, new V()), .005); assert.ok(s >= .45 && s <= 1, 'the roof of the chamber can be dug'); } assert.ok(E.DG.D.soft(b, G.toWorld(c.F, -300, -100, 0, new V()), .005) < 1, 'hard rock, small holes');
  assert.ok(E.visit('p0')); run(20);
  for (const p of c.plugs) { E.fire(p.id); assert.ok(c.st.broken.has(p.id)); }
  assert.ok(!M.mpx.inside(G.toWorld(c.F, q.at.x, q.at.y, q.at.z, new V())), 'the way is clear');
  assert.ok(E.visit('seal')); run(40);
  const door = G.toWorld(c.F, c.seal.x, c.yc, 0, new V()); assert.ok(M.mpx.inside(door), 'the door is shut');
  // the seal, stage by stage, by the hooks the guns use
  for (let s = 0; s < def.seal.stages.length; s++) {
    const stage = def.seal.stages[s]; run(2);
    if (stage.type === 'nodes') { const targets = M.mpx.drones().filter(t => t.tame && t.id?.startsWith('s' + s)); assert.equal(targets.length, stage.n); for (const t of targets) M.mpx.dhit(t, 15, 100); }
    else { const h = M.mpx.wallRay(G.toWorld(c.F, c.seal.x + 14, c.yc, 0, new V()), door); assert.ok(h, 'a shot meets the door'); for (let k = 0; k < 60 && !c.st.broken.has('s' + s); k++) M.mpx.blast(G.toWorld(c.F, c.seal.x + 3, c.yc, 0, new V()), 4.7, 34); }
    assert.ok(c.st.broken.has('s' + s), 'stage ' + s);
  }
  run(120); assert.ok(!M.mpx.inside(door), 'the door is down'); assert.ok(E.NET.sent.some(s => s.t === 'core' && s.b === def.key && s.o.length), 'the others are told');
  assert.ok(E.AR.AR.drops.some(d => d.spotKey.startsWith(`core:${def.key}:c`)), 'caches on the way');
  // in the chamber
  assert.ok(E.visit('chamber')); run(200); const i = E.info(); assert.ok(i.inside, 'inside'); assert.equal(E.AR.AR.drops.filter(d => d.spotKey.startsWith(`core:${def.key}:v`)).length, def.vault.count, 'the vault is filled');
  assert.ok(M.mpx.gee(m.pos, 9.8) === def.chamber.gravity); assert.equal(M.mpx.gee(E.dirOf(0, 0, new V()).multiplyScalar(b.R), 9.8), 9.8);
  if (c.mid) { assert.ok(!E.MON.MON.live.some(x => x.core), 'it is quiet when you break in'); S.time += 95; run(3); } assert.ok(E.MON.MON.live.some(x => x.core), 'something lives here'); M.mpx.step(1); M.mpx.wind(m.pos, new V(1, 0, 0), .03);
  // a man on the floor is carried by it; over the middle, down turns over
  const f = M.mpx.floor(G.toWorld(c.F, 0, c.yc - .7 * c.R, 0, new V()), b.R - 1); assert.ok(Number.isFinite(f));
  if (def.chamber.invert !== false) { m.air = true; G.toWorld(c.F, c.R * .45, c.yc + 30, 8, m.pos); run(1); assert.equal(c.flip, true, 'past the middle'); assert.ok(G.toLocal(c.F, m.pos, {}).y < c.yc); }
  run(150); m.air = false; run(30);
  assert.ok(G.toLocal(c.F, m.pos, {}).y < c.yc + 12);
  // shots at every solid thing, and at the middle
  for (const s of c.solids.filter(s => !s.off)) M.mpx.struck({ core: s }, G.toWorld(c.F, s.x, s.y, s.z, new V()), new V(1, 0, 0), 3);
  for (const t of [...M.mpx.drones()]) if (t.coreT) M.mpx.dhit(t, 17, 1);
  run(60);
  // and away: everything it made is gone again
  S.F = { b, rot: false }; run(2); assert.equal(world.scene.children.length, 0); assert.equal(world.hide.length, 0); assert.equal(CO.cur, null);
  arrive(def); run(5); assert.ok(CO.cur.vis && CO.cur.st.broken.size, 'and back, still open'); S.F = { b, rot: false }; run(2);
  assert.ok(E.SND.heard.has(`core_${def.key}_amb`)); for (const n of E.SND.heard) if (n && n.startsWith('core_')) assert.ok(fs.existsSync(path.join(root, 'public/snd', n + '.mp3')), 'sound missing: ' + n);
});
