// rules.js v1.0 - what a planet's core is made of, as plain numbers: the layers on the way down, the seal, who waits in the dark and what lies in the vault. No graphics and no page, so it can be tested.
export const STAGES = ['wall', 'nodes', 'seam', 'rhythm'];
export const REVERBS = ['cavernous', 'metallic', 'underwater', 'crystalline', 'cathedral'];
export const STEPS = ['dust', 'rock', 'sand', 'snow', 'ice', 'grass', 'mud', 'metal', 'street', 'cave'];          // step_<name>1..3 in public/snd
export const TWISTS = ['wind', 'windloop', 'pads', 'heartbeat', 'ice', 'shootables', 'mirror', 'sweep', 'curtains', 'split', 'tilt', 'particles', 'stillDust', 'recoil', 'tornado', 'arcs', 'lichen', 'footsteps', 'pressureWave', 'flipShot', 'falls'];
export const SHAPES = ['slab', 'disc', 'ring', 'gear', 'island', 'steps'];
export const KITS = ['prism', 'spike', 'rock', 'column', 'arch', 'torus', 'plate', 'mushroom', 'bulb', 'pipe'];
export const PLACES = ['shell', 'floor', 'volume', 'ring', 'ceil'];
export const KINDS = ['grenade', 'beam', 'vortex', 'bfg', 'homing', 'rocket', 'rail', 'hitscan', 'nova', 'plasma', 'bullet', 'melee', 'blade', 'drill', 'nuke', 'slam', 'mole'];          // of the found weapons
const lerp = (a, b, t) => a + (b - a) * t;
export function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
export function rng(seed) { let a = (typeof seed === 'string' ? hash(seed) : seed) >>> 0; return () => { a = a + 0x6D2B79F5 >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// ---------------------------------------------------------------- the way down. depth: metres under the surface
export const sealDepth = def => def.strata[def.strata.length - 1].to;
export function stratumAt(def, depth) { const L = def.strata; for (let i = 0; i < L.length; i++) if (depth < L[i].to) return i; return L.length - 1; }
export const hardness = (def, depth) => depth <= 0 ? 1 : def.strata[stratumAt(def, depth)].hard;
export const digScale = (def, depth) => 1 / hardness(def, depth);          // how much smaller a hole gets
export const climate = (def, depth) => { const s = def.strata[stratumAt(def, depth)]; return { name: s.name, temp: s.temp, atm: s.atm ?? 1, hazard: s.hazard || null }; };
// health lost a second to the air of a layer. Never deadly on its own: see HP_FLOOR
export const HP_FLOOR = 20;
export function drain(hazard, difficulty) { return hazard === 'heat' || hazard === 'cold' ? .25 * difficulty : hazard === 'pressure' ? .18 * difficulty : 0; }
// ---------------------------------------------------------------- barriers across the tunnel between one layer and the next
export const plugs = def => def.strata.slice(0, -1).map((s, i) => ({ id: 'p' + i, depth: s.to, hp: Math.round(90 * s.hard * s.hard + 60), stratum: i }));
// ---------------------------------------------------------------- who waits down there. More, meaner and rarer the deeper
export function pockets(def) {
  const out = [], n = def.strata.length, d = def.difficulty; let from = 0;
  def.strata.forEach((s, i) => {
    const deep = i + (4 - n), many = 1 + (deep >= 2 ? 1 : 0);
    for (let k = 0; k < many; k++) out.push({ id: `k${i}_${k}`, stratum: i, depth: lerp(from, s.to, .35 + .4 * (k + .5) / many), n: Math.min(5, 1 + deep + (k ? 0 : 1)), hab: deep < 2 ? 'underground' : 'deep', rare: deep >= 3 && d >= 2 && !k, hpMul: +(.45 + .17 * deep + .09 * d).toFixed(2), spdMul: +(1 + .05 * deep).toFixed(2) });
    from = s.to;
  });
  return out;
}
export const guardians = def => ({ n: 2 + def.difficulty, hab: 'deep', rare: def.difficulty >= 2, hpMul: +(1 + .15 * def.difficulty).toFixed(2), spdMul: 1.15 });
// ---------------------------------------------------------------- weapons. Tier 0 common .. 3 legendary
export const tierOf = w => w.tier ?? (w.op ? 3 : Math.max(0, Math.min(3, w.cr | 0)));
export function cachePlan(def) {
  const out = [], n = def.strata.length, hard = def.difficulty >= 4 ? 1 : 0; let from = 0;
  def.strata.forEach((s, i) => {
    const deep = i + (4 - n), many = [1, 1, 2, 3][deep] ?? 1;
    for (let k = 0; k < many; k++) out.push({ id: 'c' + out.length, stratum: i, depth: lerp(from, s.to, .2 + .7 * (k + .5) / many), tier: Math.min(3, Math.max(0, i + hard)), side: k % 2 ? -1 : 1 });
    from = s.to;
  });
  return out;
}
export const vaultTier = def => def.difficulty >= 4 ? 3 : 2;
// n weapons for a place, always the same ones for the same seed. Wanted tier and kinds first, then other kinds, never below min
export function pickLoot(list, { n = 1, tier = 2, kinds = null, seed = '', min = 0 } = {}) {
  const R = rng(seed), out = [], take = pool => { const L = pool.filter(w => !out.includes(w)); while (L.length && out.length < n) out.push(L.splice(Math.floor(R() * L.length), 1)[0]); };
  const ok = w => !kinds || kinds.includes(w.kind);
  take(list.filter(w => tierOf(w) === tier && ok(w)));
  for (let t = 3; t >= min && out.length < n; t--) take(list.filter(w => tierOf(w) === t && ok(w)));
  take(list.filter(w => tierOf(w) >= min));
  return out;
}
// the vault: digging relics, the best first on a hard world. There are fewer kinds than places, so some lie there twice: their fuel adds up. The Ripper stands apart, see treasure() in index.js
export function vaultLoot(all, def) {
  const list = all.filter(w => w.kind !== 'ripper');
  const n = def.vault.count, seed = def.key + ':vault', top = def.difficulty >= 3 ? pickLoot(list, { n: 1, tier: 3, kinds: def.vault.kinds, seed: seed + ':top', min: 3 }) : [];
  const out = [...top]; for (let k = 0; out.length < n && k < 9; k++) out.push(...pickLoot(list.filter(w => k || !top.includes(w)), { n: n - out.length, tier: vaultTier(def), seed: seed + (k || ''), min: 2 })); return out;
}
// ---------------------------------------------------------------- the seal. Stages one after another; what is broken for good is in st.broken (ids p0.. plugs, s0.. stages), which is all that is shared
export const newSeal = () => ({ broken: new Set(), hp: {}, nodes: {}, first: {}, beat: {} });
export const stageCount = def => def.seal.stages.length;
export function stageOf(def, st) { const n = stageCount(def); for (let i = 0; i < n; i++) if (!st.broken.has('s' + i)) return i; return n; }
export const isOpen = (def, st) => stageOf(def, st) >= stageCount(def);
export const nodeIds = (def, i) => Array.from({ length: def.seal.stages[i].n || 0 }, (_, j) => `s${i}n${j}`);
const stageBroken = (def, st, i, ev) => { st.broken.add('s' + i); ev.push({ e: 'stage', i }); if (isOpen(def, st)) ev.push({ e: 'open' }); };
// a hit on the barrier id (p0.. a plug, s0.. a wall, seam or lattice, s0n1.. a node). dmg: hit points, explosive: from a blast, t: seconds
export function hitSeal(def, st, id, dmg, { explosive = false, t = 0 } = {}) {
  const ev = [];
  if (id[0] === 'p') {
    const p = plugs(def)[+id.slice(1)]; if (!p || st.broken.has(id)) return ev;
    st.hp[id] = (st.hp[id] ?? p.hp) - dmg * (explosive ? 3 : 1); ev.push({ e: 'hit', id }); if (st.hp[id] <= 0) { st.broken.add(id); ev.push({ e: 'plug', id }); }
    return ev;
  }
  const m = /^s(\d+)(?:n(\d+))?$/.exec(id); if (!m) return ev; const i = +m[1], s = def.seal.stages[i]; if (!s || i !== stageOf(def, st)) return ev;
  const armor = explosive ? 1 : s.bullets ?? (s.type === 'seam' ? 0 : 1); if (armor <= 0) { ev.push({ e: 'resist', id }); return ev; }
  if (s.type === 'nodes') {
    if (m[2] === undefined || +m[2] >= s.n || st.nodes[id]) return ev;
    st.hp[id] = (st.hp[id] ?? s.hp) - dmg * armor; ev.push({ e: 'hit', id }); if (st.hp[id] > 0) return ev;
    st.nodes[id] = true; ev.push({ e: 'node', id }); if (st.first[i] === undefined) st.first[i] = t;
    if (nodeIds(def, i).every(n => st.nodes[n])) stageBroken(def, st, i, ev);
    return ev;
  }
  if (m[2] !== undefined) return ev;
  if (s.type === 'rhythm') {
    if (explosive) { st.hp[id] = (st.hp[id] ?? s.splash ?? 1600) - dmg; ev.push({ e: 'hit', id }); if (st.hp[id] <= 0) stageBroken(def, st, i, ev); return ev; }
    const b = st.beat[i] ||= { n: 0, k: -1 }, k = Math.round(t / s.period), off = Math.abs(t - k * s.period);
    if (off > (s.tol ?? .22)) { b.n = 0; b.k = -1; ev.push({ e: 'offbeat', id }); return ev; }
    if (k === b.k) return ev; b.n = k === b.k + 1 || b.k < 0 ? b.n + 1 : 1; b.k = k; ev.push({ e: 'beat', id, n: b.n }); if (b.n >= s.hits) stageBroken(def, st, i, ev);
    return ev;
  }
  st.hp[id] = (st.hp[id] ?? s.hp) - dmg * armor * (explosive ? s.boost ?? 2 : 1); ev.push({ e: 'hit', id }); if (st.hp[id] <= 0) stageBroken(def, st, i, ev);
  return ev;
}
// nodes that must go together grow back if the last one takes too long
export function tickSeal(def, st, t) {
  const i = stageOf(def, st), s = def.seal.stages[i]; if (!s?.window || st.first[i] === undefined || t - st.first[i] <= s.window) return null;
  const ids = nodeIds(def, i); for (const id of ids) { delete st.nodes[id]; delete st.hp[id]; } delete st.first[i]; return { e: 'reseal', i };
}
// what somebody else broke. Returns the new ids
export function mergeSeal(def, st, ids) {
  const good = new Set([...plugs(def).map(p => p.id), ...def.seal.stages.map((_, i) => 's' + i)]), out = [];
  for (const id of ids || []) if (good.has(id) && !st.broken.has(id)) { st.broken.add(id); out.push(id); }
  return out;
}
export function objective(def, st) {
  const i = stageOf(def, st), s = def.seal.stages[i]; if (!s) return 'The seal is open';
  if (s.type === 'nodes') { const done = nodeIds(def, i).filter(n => st.nodes[n]).length; return `${s.goal || 'Destroy the ' + s.label} ${done}/${s.n}`; }
  if (s.type === 'rhythm') return `${s.goal || 'Strike the ' + s.label + ' on the beat'} ${st.beat[i]?.n || 0}/${s.hits}`;
  return s.goal || (s.type === 'seam' ? `Explosives into the ${s.label}` : `Break through the ${s.label}`);
}
// ---------------------------------------------------------------- is a definition whole? Returns what is wrong with it
export function validate(d) {
  const bad = [], need = (c, m) => { if (!c) bad.push(m); }, num = (v, a, b) => typeof v === 'number' && v >= a && v <= b, hex = v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v), v3 = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
  need(typeof d.key === 'string' && /^[a-z0-9]+$/.test(d.key), 'key'); need(d.key !== 'gnosis', 'gnosis has its own core'); need(typeof d.name === 'string' && d.name, 'name');
  need(Array.isArray(d.site) && num(d.site[0], -85, 85) && num(d.site[1], -180, 180), 'site [lat, lon]'); need(Number.isInteger(d.difficulty) && num(d.difficulty, 1, 5), 'difficulty 1..5');
  for (const k of ['rock', 'rock2', 'vein', 'fog', 'amb', 'light']) need(hex(d.theme?.[k]), `theme.${k}`);
  need(Array.isArray(d.strata) && d.strata.length >= 3 && d.strata.length <= 4, '3 or 4 strata');
  let to = 0; for (const s of d.strata || []) { need(s.name && num(s.to, to + 25, 600), `stratum depth ${s.name}`); need(num(s.hard, 1, 8) && s.hard >= (d.strata[d.strata.indexOf(s) - 1]?.hard ?? 1), `stratum hardness must not fall: ${s.name}`); need(hex(s.color), `stratum color ${s.name}`); need(Number.isFinite(s.temp), `stratum temp ${s.name}`); to = s.to; }
  const R = d.chamber?.R; need(num(R, 60, 225), 'chamber.R 60..225'); need(to >= R + 40, 'the last stratum must reach chamber.R + 40'); need(num(d.chamber?.gravity, .1, 12), 'chamber.gravity');
  const h = d.chamber?.heart; need(h && num(h.r, 3, R / 3) && hex(h.color), 'chamber.heart {r, color}');
  const S = d.seal?.stages; need(Array.isArray(S) && S.length >= 1 && S.length <= 4, 'seal.stages');
  for (const s of S || []) { need(STAGES.includes(s.type), 'stage type ' + s.type); need(s.label, 'stage label'); if (s.type === 'nodes') need(Number.isInteger(s.n) && num(s.n, 1, 8) && s.hp > 0, 'nodes n, hp'); else if (s.type === 'rhythm') need(s.period > .3 && s.hits > 0, 'rhythm period, hits'); else need(s.hp > 0, 'stage hp'); }
  need(num(d.vault?.count, 2, 8), 'vault.count 2..8'); need((d.vault?.kinds || []).length && d.vault.kinds.every(k => KINDS.includes(k)), 'vault.kinds');
  need(REVERBS.includes(d.reverb), 'reverb'); need(STEPS.includes(d.footstep), 'footstep');
  for (const k of ['amb', 'boom']) need(d.sounds?.[k]?.prompt, `sounds.${k}`); for (const [k, s] of Object.entries(d.sounds || {})) need(/^[a-z0-9]+$/.test(k) && s.prompt?.length > 10 && s.prompt.length <= 450 && num(s.sec, .5, 22), 'sound ' + k);
  need(Array.isArray(d.twists) && d.twists.length, 'twists'); for (const t of d.twists || []) need(TWISTS.includes(t.use), 'twist ' + t.use);
  for (const p of d.platforms || []) { need(SHAPES.includes(p.shape), 'platform shape ' + p.shape); need(p.shape === 'steps' ? v3(p.from) && v3(p.to) && p.n > 0 : v3(p.at), 'platform place'); }
  for (const p of d.props || []) { need(KITS.includes(p.kit), 'prop kit ' + p.kit); need(PLACES.includes(p.where), 'prop where ' + p.where); need(num(p.n, 1, 1500), 'prop n'); }
  return bad;
}
