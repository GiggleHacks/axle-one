// sites.js v1.0 - real places that were made by hand and stand in the globe where they belong. Shared by the ground, the online buildings and the maps themselves.
const D = Math.PI / 180, R0 = 6371, MU = .0254;                 // MU: metres in one map unit (12 to a foot)
// at: the map point that lies on lat, lon. z: the map height that is level with the land around it. up: metres above the sea. half: metres from the middle to the edges, for downtown as far as one can walk. hole: the ground under it is open. cut: online buildings inside make way
export const PLACES = [
  { key: 'downtown', name: 'Downtown Bakersfield', lat: 35.3766968, lon: -119.0205636, at: [-6360, -334], z: 0, up: 123.5, half: [194.7, 177.3], blend: 90, hole: 1, cut: 1 },
  { key: 'sign', name: 'Bakersfield Sign', lat: 35.386142, lon: -119.04282, at: [0, 0], z: 0, up: 124.2, half: [9, 19], blend: 30 },
  { key: 'clock', name: 'Beale Memorial Clock Tower', lat: 35.39308, lon: -119.01915, at: [0, 0], z: 0, up: 125.8, half: [9, 9], blend: 30, cut: 1 },
  // the jungle house: an island of its own in the open Pacific, far from any real place. isle: src/jungle.js draws it, the sea bed round it stays as it is. half: the land with the water it stands in
  { key: 'jungle', name: 'Jungle House', lat: 8.5, lon: -148, at: [0, 0], z: 0, up: 1, half: [380, 415], blend: 0, isle: 1 },
];
const ISLE = PLACES.find(s => s.isle);
export const mx = lat => 2 * Math.PI * R0 * 1000 * Math.cos(lat * D) / 360, my = 2 * Math.PI * R0 * 1000 / 360;       // metres in a degree of longitude, of latitude
export const off = (s, lat, lon) => [(lon - s.lon) * mx(s.lat), (lat - s.lat) * my];
export const hides = (s, lat, lon) => { const [x, y] = off(s, lat, lon); return Math.abs(x) < s.half[0] && Math.abs(y) < s.half[1]; };
// nobody digs here: the place brings its own ground, whether it is loaded or not, so that everybody sees the same. Downtown is open ground (hole): it can be blown up, and the place gives way. p: a position on Earth, km
export const kept = p => { const lat = Math.atan2(p.y, Math.hypot(p.x, p.z)) / D; if (Math.abs(lat - PLACES[0].lat) > .1 && Math.abs(lat - ISLE.lat) > .1) return false; const lon = Math.atan2(-p.z, p.x) / D; return PLACES.some(s => !s.hole && hides(s, lat, lon)); };
// levels the land in an elevation tile to meet the places in it. d: metres, 256 x 256. radius(lat, lon): km to sea level. Gives back d itself where there is nothing to do
export function level(d, z, x, y, radius) {
  const n = 2 ** z, px = 40030174 / n / 256; let o = d; if (px > 90) return d; const lonAt = i => (x + (i + .5) / 256) / n * 360 - 180, latAt = j => Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + (j + .5) / 256) / n))) / D;
  for (const s of PLACES) { if (s.isle) continue;
    const m = 25 + s.blend, W = s.half[0] + m, H = s.half[1] + m, a = off(s, latAt(-1), lonAt(-1)), b = off(s, latAt(256), lonAt(256)); if (a[0] > W || b[0] < -W || b[1] > H || a[1] < -H) continue; if (o === d) o = Float32Array.from(d); const plane = radius(s.lat, s.lon) + (s.up - .06) / 1000;
    for (let j = 0; j < 256; j++) { const la = latAt(j), v = Math.max(0, Math.abs((la - s.lat) * my) - s.half[1] - 25); if (v >= s.blend) continue; const want = (plane - radius(la, s.lon)) * 1000; for (let i = 0; i < 256; i++) { const u = Math.max(0, Math.abs((lonAt(i) - s.lon) * mx(s.lat)) - s.half[0] - 25), t = Math.min(1, Math.hypot(u, v) / s.blend), w = 1 - t * t * (3 - 2 * t); if (w > 0) o[j * 256 + i] += (want - o[j * 256 + i]) * w; } }
  }
  // Native New York City (Manhattan + Hudson/East Rivers): flatten coarse AWS DEM to sea level (0m) so BikeNYC relief/streets sit cleanly with zero z-fighting
  const laTop = latAt(-1), laBot = latAt(256), loLeft = lonAt(-1), loRight = lonAt(256);
  if (laTop >= 40.660 && laBot <= 40.900 && loRight >= -74.068 && loLeft <= -73.872) {
    if (o === d) o = Float32Array.from(d);
    for (let j = 0; j < 256; j++) {
      const la = latAt(j);
      const dy = la < 40.672 ? (40.672 - la) / 0.012 : la > 40.888 ? (la - 40.888) / 0.012 : 0;
      if (dy >= 1) continue;
      for (let i = 0; i < 256; i++) {
        const lo = lonAt(i);
        const dx = lo < -74.054 ? (-74.054 - lo) / 0.014 : lo > -73.886 ? (lo - -73.886) / 0.014 : 0;
        const t = Math.min(1, Math.hypot(dx, dy));
        if (t < 1) { const w = 1 - t * t * (3 - 2 * t); o[j * 256 + i] *= (1 - w); }
      }
    }
  }
  return o;
}
// the solid blocks of downtown that make way for buildings with an inside (tools/build_downtown.mjs). Gives { open(x, y), B, keep, names, ... }, or null
let bl = null; export const blocks = () => bl ||= fetch('town/blocks.json').then(r => r.ok ? r.json() : null).then(j => { if (!j) return null; const m = new Uint8Array(j.W * j.Q); let i = 0, v = 0; for (const n of j.mask) { if (v) m.fill(1, i, i + n); i += n; v = 1 - v; } j.m = m; j.open = (x, y) => { const a = Math.floor((x - j.x0) / j.S), b = Math.floor((y - j.y0) / j.S); return a >= 0 && b >= 0 && a < j.W && b < j.Q && m[b * j.W + a] === 1; }; return j; }).catch(() => { bl = null; return null; });
export { MU };
