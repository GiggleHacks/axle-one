// satworker.js v1.0 - SGP4 for every active satellite, off the main thread
import { twoline2satrec } from '../node_modules/satellite.js/dist/io.js'; import { propagate } from '../node_modules/satellite.js/dist/propagation/propagate.js';
let recs = [];
onmessage = e => {
  const m = e.data;
  if (m.tle) { const L = m.tle.split('\n'), names = [], ids = [], kind = []; recs = []; for (let i = 0; i + 2 < L.length; i += 3) { try { const r = twoline2satrec(L[i + 1], L[i + 2]); if (r.error) continue; recs.push(r); const n = L[i].trim(); names.push(n); ids.push(L[i + 1].slice(2, 7).trim()); const rev = r.no * 1440 / (2 * Math.PI); kind.push(n.startsWith('STARLINK') ? 1 : rev < 1.1 && rev > .9 ? 2 : rev < 2.6 ? 3 : 0); } catch { } } postMessage({ names, ids, kind }); return; }
  if (m.t) { const n = recs.length, o = new Float32Array(n * 6), d = new Date(m.t); for (let i = 0; i < n; i++) { let p = null; try { p = propagate(recs[i], d); } catch { } if (!p || !p.position || !isFinite(p.position.x)) { o[i * 6] = 1e9; continue; } const a = p.position, v = p.velocity; o[i * 6] = a.x; o[i * 6 + 1] = a.z; o[i * 6 + 2] = -a.y; o[i * 6 + 3] = v.x; o[i * 6 + 4] = v.z; o[i * 6 + 5] = -v.y; } postMessage({ t: m.t, o }, [o.buffer]); }
};
