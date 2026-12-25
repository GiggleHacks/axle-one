// city.js v1.3 - the real buildings and streets of the world (OpenStreetMap, gaps filled from Overture Maps), around the player only: drawing, roofs and walls
import * as THREE from 'three';
import { latOf, lonOf } from './ephem.js';
import { Sites } from './site.js'; import { aerial, empty } from './aerial.js'; import { country } from './geo.js'; import { still, Mosaic, Strips } from './frame.js'; import * as NYC from './nyc.js';
const BRICK = { US: .3, CA: .3, GB: .55, IE: .5, NL: .6, BE: .45, DK: .5, DE: .22, CO: .4, FR: .04, ES: .1, IT: .06, JP: .05, TW: .06, TH: .04, GR: 0, AE: 0, EG: .1 };
const now = () => performance.now(), V = THREE.Vector3, D = Math.PI / 180, E = 4096, N = 16384, G = 32, SRC = 'https://tiles.openfreemap.org/planet';
export { E, uOf, vOf }; const uOf = lon => (lon + 180) / 360 * N, vOf = lat => (1 - Math.asinh(Math.tan(lat * D)) / Math.PI) / 2 * N, opt = { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
export const C = { r: 2.6, near: 1.1, n: 9, cap: 30000, road: 2048 }; // km loaded around the player, km with the sharpest roofs, most tiles kept, buildings in a tile above which none are added, how fine the picture of the streets is
export class City {
  constructor(planet, demTile) { this.P = planet; this.dem = demTile; this.t = new Map(); this.id = 0; this.job = new Map(); this.busy = 0; this.on = false; this.imgs = 0; this.count = 0; this.sites = new Sites(planet, () => { for (const t of [...this.t.values()]) if (t.cut !== undefined && t.cut !== this.cuts(t).length) this.kill(t); }); }
  cuts(t) { return this.sites.cuts(90 - (90 - Math.atan(Math.sinh(Math.PI * (1 - 2 * (t.y + .5) / N))) / D), (t.x + .5) / N * 360 - 180); }
  start() { if (this.w) return; this.w = new Worker('cityworker.js'); this.w.onmessage = e => { const d = e.data, t = this.job.get(d.id); if (d.st) { if (t && !t.dead) this.pave(t, d); return; } if (!d.second) this.busy--; if (!d.more) this.job.delete(d.id); if (!t || t.dead) return; if (d.err) { t.st = 0; t.wait = performance.now() + 9000; return; } this.add(t, d); }; fetch(SRC).then(r => r.json()).then(j => this.url = j.tiles[0]).catch(() => setTimeout(() => { this.w.terminate(); this.w = null; }, 15000)); }
  update(cam, alt, now) {
    this.sites.update(cam, now); for (const t of this.t.values()) if (t.road && !t.road.done) { t.road.step(); break; }
    const on = alt < 7; if (!on) { if (this.on && alt > 12) { this.on = false; for (const t of [...this.t.values()]) this.kill(t); } return; } this.on = true; this.start(); if (!this.url || now - (this.ut || 0) < 200) return; this.ut = now;
    const la = latOf(cam), lo = lonOf(cam); if (Math.abs(la) > 80) return; const u = uOf(lo), v = vOf(la), km = 40075 / N * Math.cos(la * D), k = Math.ceil(C.r / km), want = [];
    for (let y = Math.floor(v) - k; y <= Math.floor(v) + k; y++) for (let x = Math.floor(u) - k; x <= Math.floor(u) + k; x++) { const d = Math.hypot(Math.max(x - u, 0, u - x - 1), Math.max(y - v, 0, v - y - 1)) * km; if (d < C.r) want.push([d, x, y]); } want.sort((a, b) => a[0] - b[0]); want.length = Math.min(want.length, C.n);
    for (const [d, x, y] of want) { const key = x + '/' + y; let t = this.t.get(key); if (!t) this.t.set(key, t = { x, y, st: 0, key, wait: 0 }); t.d = d; t.seen = now; if (!t.st && now > t.wait && this.busy < 2) { const q = this.dem(13, x >> 1, y >> 1); if (q.d) { t.st = 1; const id = ++this.id, cut = this.cuts(t); t.cut = cut.length; this.job.set(id, t); this.busy++; this.w.postMessage({ id, url: this.url.replace('{z}', 14).replace('{x}', x).replace('{y}', y), x, y, dem: q.d, cut, f: this.P.b.axes[2], cap: C.cap, road: C.road }); } } if (t.mesh) this.roofs(t); }
    for (const t of [...this.t.values()]) if (now - t.seen > 5000) this.kill(t);
  }
  // the streets of a tile. Their picture goes to the graphics card strip by strip, and is shown when it is complete
  pave(t, d) { t.lat ??= 90 - (90 - Math.atan(Math.sinh(Math.PI * (1 - 2 * (t.y + .5) / N))) / D); t.lon ??= (t.x + .5) / N * 360 - 180; t.mu ??= d.mu; const s = new Strips(d.pic, d.size); s.anisotropy = 4; t.road?.dispose(); t.road = s; t.st1 = { cars: d.cars, trees: d.trees, lamps: d.lamps, lanes: d.lanes, props: d.props || [], ramps: d.ramps || [], roads: d.roads || [] }; t.yel = /^(US|CA|MX|BR|AR|CL|CO|PE|JP|TH|KR|TW|CN|ZA)$/.test(country(t.lat, t.lon)?.i || '') ? 1 : 0; this.pav = (this.pav || 0) + 1; }
  road(x, y) { const r = this.t.get(x + '/' + y); return r?.road?.done ? r : null; }
  add(t, d) {
    t.st = 2; if (!d.n || d.n === t.n) return; const old = t.mesh; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(d.nor, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(d.uv, 2)); g.setAttribute('aW', new THREE.BufferAttribute(d.aW, 4)); g.setAttribute('aC', new THREE.BufferAttribute(d.aC, 3)); g.setIndex(new THREE.BufferAttribute(d.idx, 1)); g.computeBoundingSphere();
    for (const a of Object.values(g.attributes)) a.onUpload(function () { this.array = null; });                 // the graphics card has it now. The list of triangles stays here: broken buildings are taken out of it
    const P = this.P, m = old?.material || P.cityMat(), u = m.uniforms, la = i => 90 - Math.atan(Math.sinh(Math.PI * (1 - 2 * i / N))) / D; u.uCG.value.set(t.x / N, la(t.y) / 180, 1 / N, (la(t.y + 1) - la(t.y)) / 180); u.uCD.value.set((t.x % 64) * E * d.mu, -(t.y % 64) * E * d.mu, E * d.mu, -E * d.mu);
    if (old) { C.ru?.drop(t); this.count -= t.n; P.group.remove(old); old.geometry.dispose(); } t.mesh = new THREE.Mesh(g, m); t.mesh.position.set(...d.c); still(t.mesh); t.mesh.renderOrder = 1; P.group.add(t.mesh); t.ring = d.ring; t.start = d.start; t.top = d.top; t.bot = d.bot; t.cs = d.cs; t.ci = d.ci; t.mu = d.mu; t.n = d.n; t.lat = 90 - la(t.y + .5); t.lon = (t.x + .5) / N * 360 - 180; this.count += d.n; u.uBrick.value = BRICK[country(t.lat, t.lon)?.i] ?? .12; t.is = d.is; t.meta = d.meta; t.hr = d.hr; t.hs = d.hs; t.hb = d.hb; C.ru?.tile(t); this.roofs(t);
  }
  // roof colours: first the satellite map, then a mosaic of aerial photos, finer for the tiles close by
  roofs(t) {
    if (!t.sat) { t.sat = 1; this.pic(this.P.img.url(14, t.x, t.y)).then(b => { if (t.dead || !t.mesh) return b.close?.(); const x = new THREE.Texture(b); this.tune(x); t.satT = x; const u = t.mesh.material.uniforms; u.uTileB.value = x; if (!t.pz) { u.uTile.value = x; u.uTileOn.value = 1; } }).catch(() => { }); }
    if (this.imgs || now() < (t.pw || 0)) return; const s = t.src === undefined ? t.src = aerial(t.lat, t.lon) : t.src; if (!s) return; const z = Math.min(s.max, t.d < C.near && t.pz ? 17 : 16); if (z <= (t.pz || 0)) return; this.imgs = 1;
    const n = 2 ** (z - 14), T = new Mosaic(n); this.tune(T); let ok = 0, left = n * n; const q = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) q.push([i, j]);
    const done = () => { this.imgs = 0; if (ok < n * n * .6 && !t.dead && (t.fail = (t.fail || 0) + 1) < 3) { t.pw = now() + 6000; T.dispose(); return; } t.pz = z; if (t.dead || !t.mesh || ok < n * n * .6) return T.dispose(); const u = t.mesh.material.uniforms; T.finish(); t.big?.dispose(); t.big = T; u.uTile.value = T; u.uTileOn.value = 1; u.uMatch.value = t.satT ? 1 : 0; u.uMatchL.value = Math.log2(16384 / T.image.width); };
    const next = () => { const a = q.pop(); if (!a) return; if (t.dead) { q.length = 0; this.imgs = 0; T.dispose(); return; } this.pic(s.u(z, t.x * n + a[0], t.y * n + a[1])).then(b => { if (!empty(b)) { if (!t.dead) T.put(b, a[0], a[1]); ok++; } b.close?.(); }).catch(() => { }).finally(() => { if (--left === 0) done(); else next(); }); }; for (let i = 0; i < 5; i++) next();
  }
  tune(x) { x.flipY = false; x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 4; x.needsUpdate = true; }
  pic(u) { return fetch(u).then(r => { if (!r.ok) throw r.status; return r.blob(); }).then(b => createImageBitmap(b, opt)); }
  kill(t) { t.dead = true; C.ru?.drop(t); this.t.delete(t.key); if (t.mesh) { this.count -= t.n; this.P.group.remove(t.mesh); t.mesh.geometry.dispose(); t.mesh.material.dispose(); t.mesh = null; } t.satT?.dispose(); t.big?.dispose(); if (t.road) { t.road.dispose(); t.road = t.st1 = null; this.pav++; } }
  // every building whose outline is within pad metres of a point: fn(tile, index, inside, distance in tile units, nearest edge normal)
  each(p, pad, fn) {
    if (!this.count) return; const U = uOf(lonOf(p)), W = vOf(latOf(p));
    for (const t of this.t.values()) { if (!t.top) continue; const u = (U - t.x) * E, v = (W - t.y) * E, far = pad > 25, m = Math.max(400, pad / t.mu + 400); if (u < -m || v < -m || u > E + m || v > E + m) continue; const f = a => Math.max(0, Math.min(G - 1, Math.floor(a / E * G))), c = f(v) * G + f(u), pu = pad / t.mu;
      for (let q = far ? 0 : t.cs[c], z = far ? t.start.length - 1 : t.cs[c + 1]; q < z; q++) { const i = far ? q : t.ci[q], a = t.start[i],          // the squares only know the houses close to them: a wide circle asks every house, the ones out of reach by one corner
 b = t.start[i + 1], R = t.ring; if (far && Math.hypot(R[a * 2] - u, R[a * 2 + 1] - v) > pu + 600) continue; let ins = false, best = 1e9, nx = 0, ny = 0;
        for (let k = a, j = b - 1; k < b; j = k++) { const x1 = R[j * 2], y1 = R[j * 2 + 1], x2 = R[k * 2], y2 = R[k * 2 + 1]; if ((y1 > v) !== (y2 > v) && u < (x2 - x1) * (v - y1) / (y2 - y1) + x1) ins = !ins; if (!pad) continue; const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy || 1, s = Math.max(0, Math.min(1, ((u - x1) * dx + (v - y1) * dy) / l)), ex = u - x1 - dx * s, ey = v - y1 - dy * s, d = Math.hypot(ex, ey); if (d < best) { best = d; if (d > 1e-3) { nx = ex / d; ny = ey / d; } else { const L = Math.sqrt(l); nx = dy / L; ny = -dx / L; } } }
        if (ins || (pad && best < pu)) fn(t, i, ins, best, nx, ny); } }
  }
  // is this a built-up place? counts buildings within about 200 m
  town(p) { if (this.sites.at(p)) return 99; const nt = NYC.town(p); if (nt) return nt; if (!this.count) return 0; const U = uOf(lonOf(p)), W = vOf(latOf(p)), t = this.t.get(Math.floor(U) + '/' + Math.floor(W)); if (!t?.cs) return 0; const i = (U - t.x) * G | 0, j = (W - t.y) * G | 0; let n = 0; for (let y = Math.max(0, j - 3); y <= Math.min(G - 1, j + 3); y++) n += t.cs[y * G + Math.min(G - 1, i + 3) + 1] - t.cs[y * G + Math.max(0, i - 3)]; return n; }
  // the highest roof under a point (km from the centre), 0 if none. from: how high the mover was a moment ago
  roof(p, len, from = len, min = 0) { const m = Math.max(len, from) + .001; let r = Math.max(C.ru?.floor(p, m, min) || 0, NYC.roof(p, len, from)); this.each(p, 0, (t, i) => { if (t.ru?.has(i)) return; const h = t.top[i]; if (h <= m && h > r) r = h; }); return r; }
  by(p, r) { if (NYC.isLoaded() && NYC.town(p) > 0 && !NYC.isWater(p)) return true; let y = false; if (this.count) this.each(p, r, () => { y = true; }); return y; }
  inside(p) { const s = this.sites.at(p); if (s?.inside(p)) return true; if (NYC.inside(p)) return true; const l = p.length(); let r = !!C.ru?.solid(p); if (!r) this.each(p, 0, (t, i) => { if (!t.ru?.has(i) && l < t.top[i] && l > t.bot[i]) r = true; }); return r; }
  // pushes a point out of walls. pad: radius in metres, lo/hi: body extent below/above in km. Returns the outward direction or null
  struck(p, pad, lo, hi) {                                     // is a standing building of the map here: one that a fast ship takes down
    if (NYC.struck(p, pad, lo, hi)) return true;
    const l = p.length(); let y = false; this.each(p, pad, (t, i, ins, d) => { if (t.meta && !t.ru?.get(i)?.b.down && !(t.top[i] < l - lo || t.bot[i] > l + hi) && (ins || d * t.mu < pad)) y = true; }); return y;
  }
  wall(p, pad, lo, hi, fast) {                                 // fast: what has been knocked down does not stop a ship at that speed
    const s = this.sites.near(p, pad / 1000), o = s?.wall(p, pad, lo, hi); if (o) return o;
    const nw = NYC.wall(p, pad, lo, hi, fast); if (nw) return nw;
    let out = null; for (let n = 0; n < 2; n++) { const l = p.length(); let best = null, bd = 0; this.each(p, pad, (t, i, ins, d, nx, ny) => { if (pad < 1 && t.ru?.has(i) || fast && t.ru?.get(i)?.b.down) return; if (t.top[i] < l - lo || t.bot[i] > l + hi) return; const m = ins ? d * t.mu + pad : pad - d * t.mu; if (m > bd) { bd = m; const s = ins ? -1 : 1; best = [nx * s, ny * s]; } }); if (!best) break;
      const la = latOf(p) * D, lo2 = lonOf(p) * D, e = new V(-Math.sin(lo2), 0, -Math.cos(lo2)), no = new V(-Math.sin(la) * Math.cos(lo2), Math.cos(la), Math.sin(la) * Math.sin(lo2)); out = e.multiplyScalar(best[0]).addScaledVector(no, -best[1]).normalize(); p.addScaledVector(out, bd / 1000 + 1e-6); p.setLength(l); } return out;
  }
}
