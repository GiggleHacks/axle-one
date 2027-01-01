// townworker.js v1.0 - fetches one hand made place and gets it ready for the graphics card, off the main thread
import { unpack } from './hull.js'; import { ready } from './junglepack.js';
const get = async u => { const r = await fetch(u); if (!r.ok) throw u + ' ' + r.status; return r; };
onmessage = async e => {
  const { key, low, skip } = e.data; try {
    let b = await (await get(`town/${key}.bin`)).arrayBuffer(); const u = new Uint8Array(b, 0, 2); if (u[0] === 0x1f && u[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    if (key === 'jungle') { const [o, give] = await ready(unpack(b), low, async (f, v) => createImageBitmap(await (await get('town/' + f + v)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })); return postMessage(o, give); } const { head, a } = unpack(b); if (skip) { head.cars = head.inst.filter(t => skip.includes(t.m)).map(t => [...t.o, t.a[0], [0, 0, 1, 2, 1, 0][t.m - 35] ?? 0]); head.inst = head.inst.filter(t => !skip.includes(t.m)); } const k = low ? 2 : 1, tex = [], V = '?' + head.stamp;
    const lb = await createImageBitmap(await (await get('town/' + head.light + V)).blob(), { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    for (const t of head.tex) {                                // each picture is a tower of textures, exactly how an array of them lies in memory
      const w = t.w / k, h = t.h / k, d = new Uint8Array(w * h * 4 * t.n); let at = 0; if (t.n) for (const [f, n] of t.files) { const im = await createImageBitmap(await (await get('town/' + f + V)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(w, h * n), x = c.getContext('2d', { willReadFrequently: true }); for (let i = 0; i < n; i++) x.drawImage(im, 0, i * t.h, t.w, t.h, 0, i * h, w, h); im.close(); d.set(x.getImageData(0, 0, w, h * n).data, at); at += w * h * 4 * n; }
      tex.push({ w, h, n: t.n, d });
    }
    const props = furniture(head, a), o = { key, low, head, a: { ...a }, tex, light: lb, props }; for (const n of ['ppos', 'puv', 'pidx']) delete o.a[n];
    for (const n in o.a) o.a[n] = o.a[n].slice(); postMessage(o, [lb, ...tex.map(t => t.d.buffer), ...Object.values(o.a).map(v => v.buffer), ...props.flatMap(p => Object.values(p.a).map(v => v.buffer))]);
  } catch (err) { postMessage({ key, err: String(err) }); }
};
// every chair and parked car in its place, joined into one mesh per texture size
function furniture(head, a) {
  const G = new Map(), D = Math.PI / 180;
  for (const it of head.inst) {
    const [yaw, pit, rol] = it.a.map(x => x * D), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit), cr = Math.cos(rol), sr = Math.sin(rol), M = [cy * cp, cy * sp * sr - sy * cr, cy * sp * cr + sy * sr, sy * cp, sy * sp * sr + cy * cr, sy * sp * cr - cy * sr, -sp, cp * sr, cp * cr];
    for (const s of head.models[it.m]) { const k = s.tex * 2 + s.cut; let g = G.get(k); if (!g) G.set(k, g = { tex: s.tex, cut: s.cut, L: [], nv: 0, ni: 0, r: [] }); g.L.push([it, s, M]); g.nv += s.v[1]; g.ni += s.i[1]; }
  }
  return [...G.values()].map(g => {
    const pos = new Float32Array(g.nv * 3), uv = new Float32Array(g.nv * 2), nor = new Int8Array(g.nv * 4), col = new Uint8Array(g.nv * 4), aT = new Uint16Array(g.nv * 2), idx = new Uint32Array(g.ni), N = new Float32Array(g.nv * 3); let v = 0, i = 0;
    for (const [it, s, M] of g.L) {
      const v0 = v, i0 = i; for (let k = 0; k < s.v[1]; k++, v++) { const q = (s.v[0] + k) * 3, x = a.ppos[q] * it.s, y = a.ppos[q + 1] * it.s, z = a.ppos[q + 2] * it.s; pos[v * 3] = M[0] * x + M[1] * y + M[2] * z + it.o[0]; pos[v * 3 + 1] = M[3] * x + M[4] * y + M[5] * z + it.o[1]; pos[v * 3 + 2] = M[6] * x + M[7] * y + M[8] * z + it.o[2]; uv[v * 2] = a.puv[(s.v[0] + k) * 2]; uv[v * 2 + 1] = a.puv[(s.v[0] + k) * 2 + 1]; aT[v * 2] = s.layer; aT[v * 2 + 1] = s.glow + 63 * 1024; for (let c = 0; c < 3; c++) col[v * 4 + c] = Math.min(255, it.c[c] * 200); col[v * 4 + 3] = 255; nor[v * 4 + 3] = it.y * 127; }
      for (let k = 0; k < s.i[1]; k++) idx[i++] = a.pidx[s.i[0] + k] + v0;
      g.r.push([it.o[0], it.o[1], it.o[2], i0, i - i0]); for (let k = i0; k < i; k += 3) { const [A, B, C] = [idx[k] * 3, idx[k + 1] * 3, idx[k + 2] * 3], ux = pos[B] - pos[A], uy = pos[B + 1] - pos[A + 1], uz = pos[B + 2] - pos[A + 2], wx = pos[C] - pos[A], wy = pos[C + 1] - pos[A + 1], wz = pos[C + 2] - pos[A + 2], nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; for (const q of [A, B, C]) { N[q] += nx; N[q + 1] += ny; N[q + 2] += nz; } }
    }
    for (let k = 0; k < g.nv; k++) { const l = Math.hypot(N[k * 3], N[k * 3 + 1], N[k * 3 + 2]) || 1; for (let c = 0; c < 3; c++) nor[k * 4 + c] = N[k * 3 + c] / l * 127; }
    return { tex: g.tex, cut: g.cut, r: g.r, a: { pos, uv, nor, col, aT, idx } };
  });
}
