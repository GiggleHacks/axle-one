// cave-maze.js v2.0 - the plan of the hollow middle of Planet Gnosis, in metres: a terraced maze 240 m across stepping down to a lake, an island with a rock tower, bridges over it all,
// giant mushrooms to stand on, rivers, and the sealed room you fall into first. What the floor is, what is solid, and the way to anyone. Pure, so node can test it
export const N = 1, E = 2, So = 4, W = 8, CELL = 16, SIDE = 15, HALF = SIDE * CELL / 2, THICK = .8, WALL = 9, STEP_UP = 1.3, LEVEL = 7;
export const SANCT = 40, LAKE = [17, 31], TOWER = { r: 7, h: 12 }, ANTE = { x1: HALF + 34, w: 11 };          // the sealed room lies outside the east wall
export const DOOR = 5.5;          // half the width of the seal
const STEP = [[0, -1, N, So], [1, 0, E, W], [0, 1, So, N], [-1, 0, W, E]], clamp = (x, a, b) => x < a ? a : x > b ? b : x, sm = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const centre = (m, x, z) => [(x + .5) * CELL - HALF, (z + .5) * CELL - HALF];
export const cellOf = (m, x, z) => clamp(Math.floor((z + HALF) / CELL), 0, SIDE - 1) * SIDE + clamp(Math.floor((x + HALF) / CELL), 0, SIDE - 1);
const ring = (x, z) => Math.max(Math.abs(x - 7), Math.abs(z - 7)), levelAt = (x, z) => ring(x, z) >= 6 ? 2 : ring(x, z) >= 3 ? 1 : 0;

export function maze(seed = 7) {
  const n = SIDE, wall = new Uint8Array(n * n).fill(15), R = rng(seed), c = 7;
  const open = (x, z, d) => { const [dx, dz, a, b] = STEP[d], X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= n || Z >= n) return; wall[z * n + x] &= ~a; wall[Z * n + X] &= ~b; };
  const seen = new Uint8Array(n * n), stack = [[c, c]]; seen[c * n + c] = 1;          // every cell reached once: a way from anywhere to anywhere
  while (stack.length) { const [x, z] = stack[stack.length - 1], next = []; STEP.forEach(([dx, dz], d) => { const X = x + dx, Z = z + dz; if (X >= 0 && Z >= 0 && X < n && Z < n && !seen[Z * n + X]) next.push([X, Z, d]); }); if (!next.length) { stack.pop(); continue; } const [X, Z, d] = next[Math.floor(R() * next.length)]; open(x, z, d); seen[Z * n + X] = 1; stack.push([X, Z]); }
  const room = (r, s) => { for (let dx = -s; dx <= s; dx++) for (let dz = -s; dz <= s; dz++) { if (dx < s) open(r.x + dx, r.z + dz, 1); if (dz < s) open(r.x + dx, r.z + dz, 2); } };
  const rooms = [{ k: 'sanctum', x: c, z: c }, { k: 'grove', x: 3, z: 3 }, { k: 'crystal', x: 11, z: 3 }, { k: 'armory', x: 3, z: 11 }, { k: 'spring', x: 11, z: 11 }];
  rooms.forEach((r, i) => room(r, i ? 1 : 2));
  open(7, 4, 2); open(7, 9, 2);          // the two high bridges come through here
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { if (R() < .13) open(x, z, 1); if (R() < .13) open(x, z, 2); }          // some ways round, so nobody is cornered
  const vaults = []; for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) { let w = 0; for (let d = 0; d < 4; d++) if (wall[z * n + x] & STEP[d][2]) w++; if (w >= 3 && ring(x, z) < 7) vaults.push([x, z]); }          // dead ends
  return { n, wall, rooms, vaults, mouths: [[c, 0], [n - 1, c], [c, n - 1], [0, c]] };          // mouths: where things come in from outside
}
export function flow(m, to) {          // for every cell, the next one on the shortest way to cell `to`
  const next = new Int16Array(m.n * m.n).fill(-1), q = [to]; next[to] = to;
  for (let h = 0; h < q.length; h++) { const k = q[h], x = k % m.n, z = (k - x) / m.n; for (const [dx, dz, a] of STEP) { if (m.wall[k] & a) continue; const X = x + dx, Z = z + dz; if (X < 0 || Z < 0 || X >= m.n || Z >= m.n) continue; const j = Z * m.n + X; if (next[j] < 0) { next[j] = k; q.push(j); } } }
  return next;
}
export function base(x, z) {          // the terraces: high at the rim, down to the lake, joined by slopes
  const fx = clamp((x + HALF) / CELL - .5, 0, SIDE - 1.001), fz = clamp((z + HALF) / CELL - .5, 0, SIDE - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = sm(fx - i, .1, .9), v = sm(fz - j, .1, .9), h = (a, b) => levelAt(a, b) * LEVEL;
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v;
}
export const ceiling = (x, z) => x > HALF + 1 ? base(x, z) + 13 : Math.max(base(x, z) + 24, 72 - 30 * (x * x + z * z) / (HALF * HALF));          // a dome over it all

export function core(seed = 7) {
  const m = maze(seed), R = rng(seed + 5);
  const path = from => { const next = flow(m, 7 * SIDE + 7), L = [centre(m, ...from)]; let k = from[1] * SIDE + from[0]; while (next[k] !== k) { k = next[k]; const p = centre(m, k % SIDE, (k - k % SIDE) / SIDE); if (Math.hypot(...p) < LAKE[1]) break; L.push(p); } const [a, b] = L[L.length - 1], l = Math.hypot(a, b) || 1; L.push([a / l * (LAKE[1] - 1), b / l * (LAKE[1] - 1)]); return L; };
  const rivers = [path(m.mouths[0]), path(m.mouths[3])];          // from a fall at the north and the west wall down to the lake
  const bridges = [];          // a, b: [x, y, z] ends. w wide, rise: how much it arches
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a); bridges.push({ a: [c * 34, 0, s * 34], b: [c * 14, 0, s * 14], w: 4.2, rise: 2.2 }); }
  for (const s of [-1, 1]) bridges.push({ a: [0, LEVEL, s * 56], b: [0, TOWER.h, s * (TOWER.r - .8)], w: 3.6, rise: 2.5 });
  const pads = [];          // mushroom caps you can stand on. bounce: they throw you
  const free = (x, z, d) => pads.every(p => Math.hypot(p.x - x, p.z - z) > d) && bridges.every(b => Math.abs(toSeg(b, x, z).d) > 4) && !wetAt(x, z) && !wallNear(x, z, 2);
  const wetAt = (x, z) => { const r = Math.hypot(x, z); return r > LAKE[0] - 1.5 && r < LAKE[1] + 1.5 || rivers.some(L => lineDist(L, x, z) < 4); };
  const wallNear = (x, z, d) => { let hit = false; around(m, x, z, (px, pz, l) => { if (l < d) hit = true; }); return hit; };
  const put = (n, cx, cz, span, make) => { let k = 0; for (let i = 0; i < 600 && k < n; i++) { const x = cx + (R() * 2 - 1) * span, z = cz + (R() * 2 - 1) * span; if (Math.abs(x) > HALF - 5 || Math.abs(z) > HALF - 5 || Math.hypot(x, z) < TOWER.r + 4 || !free(x, z, 7)) continue; pads.push({ x, z, ...make(base(x, z), k++) }); } };
  for (const r of m.rooms.slice(1)) { const [x, z] = centre(m, r.x, r.z); put(3, x, z, 19, g => ({ y: g + 2 + R() * .8, r: 2.6, bounce: 1 })); }
  put(5, 0, 0, 38, g => ({ y: g + 2.2, r: 2.6, bounce: 1 }));
  { const [x, z] = centre(m, 3, 3); put(5, x, z, 20, (g, k) => ({ y: g + 8 + k * 2.5, r: 3.6, bounce: 0 })); }          // the grove's giants
  put(8, 0, 0, HALF - 20, g => ({ y: g + 10 + R() * 8, r: 3.2, bounce: 0 }));
  return { m, rivers, bridges, pads, open: false };
}
function around(m, x, z, fn) {          // the walls near a point: fn(nearest x, nearest z, distance, top of that wall)
  const k = cellOf(m, x, z), cx = k % SIDE, cz = (k - cx) / SIDE;
  for (let j = Math.max(0, cz - 1); j <= Math.min(SIDE - 1, cz + 1); j++) for (let i = Math.max(0, cx - 1); i <= Math.min(SIDE - 1, cx + 1); i++) {
    const w = m.wall[j * SIDE + i], a = i * CELL - HALF, b = j * CELL - HALF;
    for (const [bit, x0, z0, x1, z1] of [[N, a, b, a + CELL, b], [W, a, b, a, b + CELL], [So, a, b + CELL, a + CELL, b + CELL], [E, a + CELL, b, a + CELL, b + CELL]]) if (w & bit) {
      if (bit === E && i === SIDE - 1 && j === 7) continue;          // the east mouth is where the seal is
      const px = clamp(x, x0, x1), pz = clamp(z, z0, z1); fn(px, pz, Math.hypot(x - px, z - pz), wallTop(x0, z0, x1, z1));
    }
  }
}
export const wallTop = (x0, z0, x1, z1) => Math.max(base(x0, z0), base(x1, z1), base((x0 + x1) / 2, (z0 + z1) / 2)) + WALL;
export function segments(m) {          // every wall once, as [x0, z0, x1, z1]
  const L = []; for (let z = 0; z < SIDE; z++) for (let x = 0; x < SIDE; x++) { const w = m.wall[z * SIDE + x], a = x * CELL - HALF, b = z * CELL - HALF; if (w & N) L.push([a, b, a + CELL, b]); if (w & W) L.push([a, b, a, b + CELL]); if (z === SIDE - 1 && w & So) L.push([a, b + CELL, a + CELL, b + CELL]); if (x === SIDE - 1 && w & E && z !== 7) L.push([a + CELL, b, a + CELL, b + CELL]); } return L;
}
export function toSeg(b, x, z) {          // a point against a bridge seen from above: how far along (0..1) and how far off
  const dx = b.b[0] - b.a[0], dz = b.b[2] - b.a[2], l2 = dx * dx + dz * dz, t = clamp(((x - b.a[0]) * dx + (z - b.a[2]) * dz) / l2, 0, 1); return { t, d: Math.hypot(x - b.a[0] - dx * t, z - b.a[2] - dz * t) };
}
export const deck = (b, t) => b.a[1] + (b.b[1] - b.a[1]) * t + b.rise * Math.sin(Math.PI * t);
function lineDist(L, x, z) { let d = 1e9; for (let i = 1; i < L.length; i++) { const [ax, az] = L[i - 1], [bx, bz] = L[i], dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return d; }
export function water(c, x, z) {          // null when dry, else { surf, bed }: the top of the water and what is under it
  if (x > HALF) return null; const r = Math.hypot(x, z); let d = 0;
  if (r > LAKE[0] && r < LAKE[1]) d = 3.2 * sm(Math.min(r - LAKE[0], LAKE[1] - r), 0, 3);
  for (const L of c.rivers) { const l = lineDist(L, x, z); if (l < 3.4) d = Math.max(d, 1.9 * (1 - (l / 3.4) ** 2)); }
  if (d < .05) return null; const surf = base(x, z) - .35; return { surf, bed: surf - d };
}
// the height to stand on for someone whose feet are at y: the ground, deep water you float in, or a cap, bridge or tower top that is under them or a step up
export function floor(c, x, z, y) {
  const w = water(c, x, z); let f = w ? Math.max(w.bed, w.surf - 1.3) : base(x, z); const up = h => { if (h > f && y >= h - STEP_UP) f = h; };
  if (Math.hypot(x, z) < TOWER.r) up(TOWER.h);
  for (const p of c.pads) if (Math.abs(x - p.x) < p.r && Math.abs(z - p.z) < p.r && Math.hypot(x - p.x, z - p.z) < p.r) up(p.y);
  for (const b of c.bridges) { const s = toSeg(b, x, z); if (s.d < b.w / 2) up(deck(b, s.t)); }
  return f;
}
export function push(c, x, z, y, r) {          // where something r wide, feet at y, ends up when the rock has had its say
  const gap = c.open && Math.abs(z) < DOOR, edge = HALF + THICK + r;
  if (x > HALF && !(gap && x < edge)) return [Math.min(Math.max(x, gap ? HALF : edge), ANTE.x1 - r), clamp(z, -(ANTE.w - r), ANTE.w - r)];          // in the sealed room
  if (gap && x > HALF - THICK - r) return [x, clamp(z, -(DOOR - r), DOOR - r)];          // in the hole blown through it
  const H = HALF - r - THICK; x = clamp(x, -H, H); z = clamp(z, -H, H); const wr = Math.min(r, CELL / 2 - THICK - .1);
  for (let k = 0; k < 2; k++) around(c.m, x, z, (px, pz, d, top) => { if (y > top - .6) return; const now = Math.hypot(x - px, z - pz); if (now < wr + THICK && now > 1e-6) { const s = (wr + THICK - now) / now; x += (x - px) * s; z += (z - pz) * s; } });
  const t = Math.hypot(x, z); if (t < TOWER.r + r && y < TOWER.h - STEP_UP && t > 1e-6) { x *= (TOWER.r + r) / t; z *= (TOWER.r + r) / t; }
  return [x, z];
}
export function solid(c, x, y, z) {          // rock or air (water is air)
  if (y > ceiling(x, z)) return true;
  if (x > HALF - THICK && Math.abs(z) < ANTE.w) { if (x > ANTE.x1 || y < base(HALF, z) - .05) return true; return x < HALF + THICK && !(c.open && Math.abs(z) < DOOR); }          // the sealed room, and the seal
  if (Math.abs(x) > HALF || Math.abs(z) > HALF) return true;
  const w = water(c, x, z); if (y < (w ? w.bed : base(x, z)) - .05) return true;
  if (y < TOWER.h - .05 && Math.hypot(x, z) < TOWER.r) return true;
  let hit = false; around(c.m, x, z, (a, b, d, top) => { if (d < THICK && y < top) hit = true; }); return hit;
}
