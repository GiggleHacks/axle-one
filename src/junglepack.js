// junglepack.js v1.0 - gets the jungle house ready off the main thread: solids in map units, pictures as raw pixels, and the relief of every surface worked out from how light it is
import { MU } from './sites.js';
const px = (im, w, h, y = 0) => { const c = new OffscreenCanvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, y, im.width, im.width * h / w, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; };
export function solids(a, mu = MU) {                           // from metres (x east, y up, z south) to the map's measure (x east, y north, z up)
  const n = a.bp.length / 4, P = new Float32Array(n * 4), m = a.bb.length / 6, B = new Float32Array(m * 6); for (let i = 0; i < n; i++) { const q = i * 4; P[q] = a.bp[q]; P[q + 1] = -a.bp[q + 2]; P[q + 2] = a.bp[q + 1]; P[q + 3] = a.bp[q + 3] / mu; }
  for (let i = 0; i < m; i++) { const q = i * 6, b = a.bb; B[q] = b[q] / mu; B[q + 1] = -b[q + 5] / mu; B[q + 2] = b[q + 1] / mu; B[q + 3] = b[q + 3] / mu; B[q + 4] = -b[q + 2] / mu; B[q + 5] = b[q + 4] / mu; } return { P, S: a.bs, B };
}
export async function ready({ head, a }, low, img) {
  const v = '?' + head.stamp, [T, photos, leaves, cover, grain] = await Promise.all(['tiles', 'photos', 'leaves', 'cover', 'grain'].map(f => img('jungle_' + f + '.webp', v))), N = T.height / T.width, w = low ? 256 : 512, tiles = new Uint8Array(w * w * 4 * N), b = low ? 128 : 256, bumps = new Uint8Array(b * b * 4 * N);
  for (let i = 0; i < N; i++) {
    tiles.set(px(T, w, w, i * T.width), i * w * w * 4); const h = px(T, b, b, i * T.width), at = i * b * b * 4; for (let y = 0; y < b; y++) for (let x = 0; x < b; x++) { const r = (X, Y) => h[((Y % b) * b + X % b) * 4] / 255, c = r(x, y), nx = (c - r(x + 1, y)) * 2.6, ny = (r(x, y + 1) - c) * 2.6, l = Math.hypot(nx, ny, 1), q = at + (y * b + x) * 4; bumps[q] = 127.5 + nx / l * 127.5; bumps[q + 1] = 127.5 + ny / l * 127.5; bumps[q + 2] = 255; bumps[q + 3] = 255; }
  } T.close(); const o = { key: 'jungle', head, a: {}, N, w, b, tiles, bumps, photos, leaves, cover, grain, br: solids(a) }; for (const k in a) if (!['bp', 'bb', 'bs'].includes(k)) o.a[k] = a[k].slice(); o.br.S = o.br.S.slice();
  return [o, [tiles.buffer, bumps.buffer, photos, leaves, cover, grain, ...Object.values(o.a).map(x => x.buffer), o.br.P.buffer, o.br.S.buffer, o.br.B.buffer]];
}
