// cores.test.mjs v1.0 - the worlds' cores: every definition is whole, the layers harden, the seal holds until it is broken the right way, the vault is worth the trip, and the geometry closes
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import * as R from '../src/cores/rules.js';
import * as G from '../src/cores/geom.js';
import * as A from '../src/cores/art.js';
import { TWIST } from '../src/cores/twists.js';
import { LIST, WORLDS, COMMON } from '../src/cores/worlds/index.js';
import { BODIES, EXO } from '../src/data.js';
const ARMS = JSON.parse(fs.readFileSync(new URL('../public/arsenal/weapons.json', import.meta.url))), WEAPONS = Array.isArray(ARMS) ? ARMS : ARMS.list || ARMS.weapons;
const flat = () => 0;
test('every core definition is whole, and on a world that exists', () => {
  assert.ok(['moon', 'mars', 'mercury'].every(k => WORLDS[k]));
  assert.equal(new Set(LIST.map(d => d.key)).size, LIST.length); assert.equal(new Set(LIST.map(d => d.name)).size, LIST.length); for (const k of [...Object.keys(BODIES), ...Object.keys(EXO)]) if (k !== 'gnosis' && (BODIES[k]?.R || EXO[k])) assert.ok(WORLDS[k], k + ' has no core');
  for (const d of LIST) {
    assert.deepEqual(R.validate(d), [], d.key); assert.ok(BODIES[d.key] || EXO[d.key], `no world called ${d.key}`);
    for (const t of d.twists) if (t.sound) assert.ok(d.sounds[t.sound], `${d.key}: twist ${t.use} wants a sound it does not have: ${t.sound}`);
    for (const i of d.vault.on || []) assert.ok(d.platforms?.[i], `${d.key}: vault on a platform that is not there`);
  }
  for (const [k, s] of Object.entries(COMMON)) assert.ok(s.prompt.length > 10 && s.sec >= .5, k);
});
test('a broken definition says what is wrong', () => {
  const d = structuredClone(WORLDS.moon); d.chamber.R = 20; d.strata[1].hard = .5; d.twists.push({ use: 'nothing' });
  const bad = R.validate(d).join('; '); assert.match(bad, /chamber\.R/); assert.match(bad, /hardness/); assert.match(bad, /twist nothing/);
});
test('the rock gets harder and the holes smaller on the way down', () => {
  for (const d of LIST) {
    let last = 2; for (let depth = 0; depth < R.sealDepth(d) + 60; depth += 5) { assert.ok(R.digScale(d, depth) <= last); last = R.digScale(d, depth); }
    assert.ok(R.digScale(d, R.sealDepth(d) - 1) <= .5, d.key + ': the bottom layer should be at least twice as hard');
    assert.equal(R.plugs(d).length, d.strata.length - 1);
  }
});
test('the further down, the more waits there, and the better the caches', () => {
  for (const d of LIST) {
    const by = (L, i) => L.filter(k => k.stratum === i), p = R.pockets(d), c = R.cachePlan(d);
    for (let i = 1; i < d.strata.length; i++) {
      assert.ok(by(p, i).reduce((n, k) => n + k.n, 0) >= by(p, i - 1).reduce((n, k) => n + k.n, 0));
      assert.ok(by(c, i).length >= by(c, i - 1).length); assert.ok(Math.min(...by(c, i).map(k => k.tier)) >= Math.max(...by(c, i - 1).map(k => k.tier)));
    }
  }
});
test('the vault: the same every time, nothing poor, the best on a hard world', () => {
  assert.ok(WEAPONS.length >= 4);
  for (const d of LIST) {
    const v = R.vaultLoot(WEAPONS, d); assert.equal(v.length, d.vault.count, d.key); assert.ok(new Set(v).size >= Math.min(3, v.length)); assert.ok(!v.some(w => w.kind === 'ripper'), 'the Ripper is not loot');
    assert.ok(v.every(w => R.tierOf(w) >= 2), d.key); if (d.difficulty >= 3) assert.ok(v.some(w => R.tierOf(w) === 3), d.key);
    assert.deepEqual(R.vaultLoot(WEAPONS, d).map(w => w.idx), v.map(w => w.idx));
  }
});
test('seal: the Moon wants its masonry worn through, then all four bolts', () => {
  const d = WORLDS.moon, st = R.newSeal();
  assert.deepEqual(R.hitSeal(d, st, 's1n0', 1e4), [], 'a later stage cannot be hit');
  R.hitSeal(d, st, 's0', 1000); assert.equal(R.stageOf(d, st), 0, 'bullets do half');
  R.hitSeal(d, st, 's0', 1000, { explosive: true }); assert.equal(R.stageOf(d, st), 1);
  for (let i = 0; i < 4; i++) { assert.equal(R.isOpen(d, st), false); R.hitSeal(d, st, 's1n' + i, 1e4, { explosive: true }); }
  assert.ok(R.isOpen(d, st)); assert.equal(R.objective(d, st), 'The seal is open');
});
test('seal: Mercury vents on both sides within the window, or seals again', () => {
  const d = WORLDS.mercury, st = R.newSeal(), w = d.seal.stages[0].window;
  R.hitSeal(d, st, 's0n0', 1e4, { t: 100 }); assert.equal(R.tickSeal(d, st, 100 + w - 1), null); assert.equal(R.tickSeal(d, st, 100 + w + 1).e, 'reseal'); assert.match(R.objective(d, st), /0\/2/);
  R.hitSeal(d, st, 's0n0', 1e4, { t: 200 }); R.hitSeal(d, st, 's0n1', 1e4, { t: 205 }); assert.ok(R.isOpen(d, st)); assert.equal(R.tickSeal(d, st, 999), null);
});
test('seal: a seam ignores bullets, a lattice wants the beat', () => {
  const d = structuredClone(WORLDS.moon); d.seal.stages = [{ type: 'seam', label: 'seam', hp: 100 }, { type: 'rhythm', label: 'lattice', period: 1, hits: 3 }]; const st = R.newSeal();
  assert.equal(R.hitSeal(d, st, 's0', 500)[0].e, 'resist'); R.hitSeal(d, st, 's0', 60, { explosive: true }); assert.equal(R.stageOf(d, st), 1);
  R.hitSeal(d, st, 's1', 1, { t: 10 }); R.hitSeal(d, st, 's1', 1, { t: 11 }); assert.equal(R.hitSeal(d, st, 's1', 1, { t: 11.5 })[0].e, 'offbeat');
  for (const t of [20, 21, 22]) R.hitSeal(d, st, 's1', 1, { t }); assert.ok(R.isOpen(d, st));
});
test('plugs take damage, explosives more; only what is real merges from the others', () => {
  const d = WORLDS.mars, st = R.newSeal(), p = R.plugs(d)[2];
  R.hitSeal(d, st, p.id, p.hp - 1); assert.equal(st.broken.has(p.id), false); R.hitSeal(d, st, p.id, 1); assert.ok(st.broken.has(p.id));
  assert.deepEqual(R.mergeSeal(d, st, ['p0', 'p0', 'p9', 's7', 'junk', p.id, 's0']), ['p0', 's0']); assert.ok(R.isOpen(d, st));
});
test('the way down reaches from the surface to the chamber without cutting into it', () => {
  for (const d of LIST) {
    const D = G.descent(d, flat), P = D.path, first = P[0], last = P[P.length - 1];
    assert.ok(first.y > 0, d.key + ': the mouth is above ground'); assert.ok(Math.hypot(last.x, last.y - D.yc, last.z) < D.R, 'it ends inside');
    assert.ok(D.yc + D.R < -25, 'there is rock over the chamber');
    for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; assert.ok(Math.atan2(Math.abs(b.y - a.y), Math.hypot(b.x - a.x, b.z - a.z)) < 35 * Math.PI / 180, 'walkable'); if (b.x > D.R + 14) assert.ok(Math.hypot(b.x, b.y - D.yc, b.z) > D.R + b.r); }
    for (const q of R.plugs(d)) { const at = G.atDepth(P, flat, q.depth); assert.ok(Math.abs(-at.y - q.depth) < 1, d.key + ': plug at its depth'); }
  }
});
test('local places go to the world and back; the air knows its inside', () => {
  const F = G.frame(14, -56, 1737), p = G.toWorld(F, 10, -200, 30, {}), l = G.toLocal(F, p, {});
  assert.ok(Math.hypot(l.x - 10, l.y + 200, l.z - 30) < 1e-6);
  const air = new G.Air(F, { a: { x: 0, y: -100, z: 0 }, b: { x: 40, y: -100, z: 0 }, r: 5 }), m = G.toWorld(F, 20, -100, 0, {}), up = G.dirBody(F, 0, 1, 0);
  assert.ok(air.has(m.x, m.y, m.z)); const far = G.toWorld(F, 20, -90, 0, {}); assert.equal(air.has(far.x, far.y, far.z), false);
  assert.ok(Math.abs(air.exit(m.x, m.y, m.z, up.x, up.y, up.z) * 1000 - 5) < .01);
  const n = air.normal(null, {}); assert.ok(n.x * up.x + n.y * up.y + n.z * up.z < -.99, 'the wall looks inward');
});
test('solid things carry you, stop you and stop your shots', () => {
  const S = [{ t: 'box', x: 0, y: 0, z: 0, hx: 5, hy: .5, hz: 5 }, { t: 'ring', x: 0, y: 10, z: 0, r0: 4, r1: 8, h: 1 }, { t: 'ball', x: 30, y: 2, z: 0, r: 3 }];
  assert.equal(G.floorUnder(S, 1, 1, .6).top, .5); assert.equal(G.floorUnder(S, 0, 0, 30).top, .5, 'through the middle of a ring'); assert.equal(G.floorUnder(S, 6, 0, 30).top, 11);
  const p = { x: 30, y: 0, z: 2 }; assert.ok(G.pushOut(S, p)); assert.ok(Math.hypot(p.x - 30, p.z) > 2); assert.equal(G.pushOut(S, { x: 50, y: 0, z: 0 }), null);
  const h = G.segHit(S, { x: -20, y: 0, z: 0 }, { x: 20, y: 0, z: 0 }); assert.equal(h.on, S[0]); assert.ok(Math.abs(h.k - .375) < 1e-6); assert.equal(G.segHit(S, { x: 0, y: 5, z: 0 }, { x: 0, y: 30, z: 0 }), null);
});
test('every twist a definition may name is there', () => { assert.deepEqual(R.TWISTS.filter(n => typeof TWIST[n] !== 'function'), []); assert.deepEqual(Object.keys(TWIST).filter(n => !R.TWISTS.includes(n)), []); });
test('walls, furniture and platforms of every core can be built', () => {
  const finite = g => { const a = g.attributes.position.array; assert.ok(a.length > 0); for (let i = 0; i < a.length; i += 101) assert.ok(Number.isFinite(a[i])); };
  for (const d of LIST) {
    const D = G.descent(d, flat), tubes = G.tubes(D.path), ball = { a: { x: 0, y: D.yc, z: 0 }, r: D.R }, U = A.lights(d.theme);
    finite(A.tunnel(D.path, flat, d.strata, [ball], d.key)); finite(A.shell(D.R, D.yc, d.theme, tubes, d.key));
    for (const p of d.platforms || []) if (p.shape !== 'steps') { const o = A.platform(U, p, D.R, d.theme); finite(o.geo); assert.ok(o.solid.t); }
    for (const [i, s] of (d.props || []).entries()) { const k = A.kit(U, s, D.R, -.72 * D.R, d.key + i); assert.equal(k.mesh.count, s.n); assert.ok(k.mesh.instanceMatrix.array.every(Number.isFinite)); }
    assert.ok(A.heart(U, d.chamber.heart, d.theme).group.children.length);
  }
});
