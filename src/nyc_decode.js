// nyc_decode.js - Pure JS decoders for BikeNYC binary world/landmark/canopy files,
// Earth ellipsoidal tangent-plane projection, coastline water test, and Manhattan building collider.
// Zero DOM / Three.js dependencies so unit tests run directly in Node.

export const NYC_ORIGIN = { lat: 40.7233, lon: -74.0003 };
export const NYC_BOUNDS = {
  core: { lat0: 40.695, lat1: 40.872, lon0: -74.028, lon1: -73.918 },
  outer: { lat0: 40.665, lat1: 40.895, lon0: -74.060, lon1: -73.880 },
  // Exact suppression rectangle where BikeNYC far + shore buildings replace generic OSM buildings
  suppress: { lat0: 40.678, lat1: 40.882, lon0: -74.052, lon1: -73.898 },
};

// Famous NYC spots aligned with BikeNYC's own landmarks (pure static data; safe to import anywhere without circular deps)
export const NYC_SITES = [
  ['earth', 'New York City', 40.7411, -73.9897, 2.2],
  ['earth', 'Manhattan, New York', 40.7579, -73.9855, 2.2],
  ['earth', 'Flatiron Building, New York', 40.7411, -73.9897, 1.2],
  ['earth', 'Empire State Building, New York', 40.7484, -73.9857, 1.2],
  ['earth', 'Times Square, New York', 40.7579, -73.9855, 1.2],
  ['earth', 'Central Park, New York', 40.7681, -73.9816, 1.4],
  ['earth', 'Wall Street, New York', 40.7072, -74.0105, 1.2],
  ['earth', 'One World Trade Center, New York', 40.7127, -74.0134, 1.2],
  ['earth', 'Brooklyn Bridge, New York', 40.7130, -74.0042, 1.2],
  ['earth', 'Grand Central, New York', 40.7520, -73.9773, 1.2],
  ['earth', 'SoHo, New York', 40.7246, -73.9987, 1.2],
  ['earth', 'West Village, New York', 40.7352, -74.0046, 1.2],
  ['earth', 'Midtown, New York', 40.7587, -73.9787, 1.2],
  ['earth', 'High Line, New York', 40.7397, -74.0071, 1.2],
  ['earth', 'Chinatown, New York', 40.7157, -73.9981, 1.2],
  ['earth', 'East Village, New York', 40.7286, -73.9873, 1.2],
  ['earth', 'Harlem, New York', 40.8101, -73.9500, 1.4],
];

const LANDMARK_NAMES = new Set(NYC_SITES.map(s => s[1]));
export const isNYCSite = name => !!name && (LANDMARK_NAMES.has(name) || /^(new york|new york city|manhattan)$/i.test(String(name).trim()));

// Aerial ground photo bounds in BikeNYC local metres [x0, z0, x1, z1]
export const PHOTO_NEAR_BOUNDS = [-2400, -17557.97, 8100, 2922.03];
export const PHOTO_WEST_BOUNDS = [-10900, -17557.97, -2400, 2922.03];

// ------------------------------------------------------------------ UTM Zone 18N projection (exact match to BikeNYC)
const D = Math.PI / 180;
const K0 = 0.9996;
const LON0 = -75 * D;
const FE = 5e5;
const F_WGS = 1 / 298.257223563;
const N_WGS = F_WGS / (2 - F_WGS);
const E1 = Math.sqrt(F_WGS * (2 - F_WGS));
const A1 = (6378137 / (1 + N_WGS)) * (1 + N_WGS * N_WGS / 4 + N_WGS ** 4 / 64) * K0;
const ALPHA = [
  N_WGS / 2 - (2 / 3) * N_WGS * N_WGS + (5 / 16) * N_WGS ** 3,
  (13 / 48) * N_WGS * N_WGS - (3 / 5) * N_WGS ** 3,
  (61 / 240) * N_WGS ** 3,
];
const BETA = [
  N_WGS / 2 - (2 / 3) * N_WGS * N_WGS + (37 / 96) * N_WGS ** 3,
  (1 / 48) * N_WGS * N_WGS + (1 / 15) * N_WGS ** 3,
  (17 / 480) * N_WGS ** 3,
];
const DELTA = [
  2 * N_WGS - (2 / 3) * N_WGS * N_WGS - 2 * N_WGS ** 3,
  (7 / 3) * N_WGS * N_WGS - (8 / 5) * N_WGS ** 3,
  (56 / 15) * N_WGS ** 3,
];

export function toUTM(lat, lon) {
  const phi = lat * D;
  const lam = lon * D - LON0;
  const t = Math.sinh(Math.atanh(Math.sin(phi)) - E1 * Math.atanh(E1 * Math.sin(phi)));
  const xi = Math.atan(t / Math.cos(lam));
  const eta = Math.atanh(Math.sin(lam) / Math.sqrt(1 + t * t));
  let xiSum = xi;
  let etaSum = eta;
  for (let j = 0; j < 3; j++) {
    const k = 2 * (j + 1);
    xiSum += ALPHA[j] * Math.sin(k * xi) * Math.cosh(k * eta);
    etaSum += ALPHA[j] * Math.cos(k * xi) * Math.sinh(k * eta);
  }
  return [FE + A1 * etaSum, A1 * xiSum];
}

export function fromUTM(e, n) {
  const xi = n / A1;
  const eta = (e - FE) / A1;
  let xiP = xi;
  let etaP = eta;
  for (let j = 0; j < 3; j++) {
    const k = 2 * (j + 1);
    xiP -= BETA[j] * Math.sin(k * xi) * Math.cosh(k * eta);
    etaP -= BETA[j] * Math.cos(k * xi) * Math.sinh(k * eta);
  }
  const chi = Math.asin(Math.sin(xiP) / Math.cosh(etaP));
  let phi = chi;
  for (let j = 0; j < 3; j++) {
    phi += DELTA[j] * Math.sin(2 * (j + 1) * chi);
  }
  const lam = LON0 + Math.atan2(Math.sinh(etaP), Math.cos(xiP));
  return [phi / D, lam / D];
}

const [ORIGIN_E, ORIGIN_N] = toUTM(NYC_ORIGIN.lat, NYC_ORIGIN.lon);

export function latLonToXZ(lat, lon) {
  const [e, n] = toUTM(lat, lon);
  return [e - ORIGIN_E, ORIGIN_N - n];
}

export function xzToLatLon(x, z) {
  return fromUTM(ORIGIN_E + x, ORIGIN_N - z);
}

export function inBox(lat, lon, box) {
  return lat >= box.lat0 && lat <= box.lat1 && lon >= box.lon0 && lon <= box.lon1;
}

export function inNYCFootprint(lat, lon) {
  return inBox(lat, lon, NYC_BOUNDS.suppress);
}

// ------------------------------------------------------------------ Earth ellipsoidal tangent-plane projection
// Sub-metre alignment across all 20 km of Manhattan AND exact y=0 sea-level flushness on Earth's oblate ellipsoid.
const EARTH_R0 = 6371;
const EARTH_F = 1 - 1 / 298.257223563; // matches bodies.earth.axes[2] in ephem.js

function dirArr(lat, lon) {
  const la = lat * D, lo = lon * D, c = Math.cos(la);
  return [c * Math.cos(lo), Math.sin(la), -c * Math.sin(lo)];
}

export function earthBaseRadius(ux, uy, uz, R0 = EARTH_R0, f = EARTH_F) {
  return R0 / Math.sqrt(ux * ux + uz * uz + (uy / f) * (uy / f));
}

export function makeNYCBasis(R0 = EARTH_R0, f = EARTH_F) {
  const up = dirArr(NYC_ORIGIN.lat, NYC_ORIGIN.lon);
  const r0 = earthBaseRadius(up[0], up[1], up[2], R0, f);
  const proj = (la, lo) => {
    const u = dirArr(la, lo);
    const sc = r0 / (u[0] * up[0] + u[1] * up[1] + u[2] * up[2]);
    return [(u[0] * sc - up[0] * r0) * 1000, (u[1] * sc - up[1] * r0) * 1000, (u[2] * sc - up[2] * r0) * 1000];
  };
  const dLa = 0.01, dLo = 0.01;
  const [dx1, dz1] = latLonToXZ(NYC_ORIGIN.lat, NYC_ORIGIN.lon + dLo);
  const [dx2, dz2] = latLonToXZ(NYC_ORIGIN.lat + dLa, NYC_ORIGIN.lon);
  const p1 = proj(NYC_ORIGIN.lat, NYC_ORIGIN.lon + dLo);
  const p2 = proj(NYC_ORIGIN.lat + dLa, NYC_ORIGIN.lon);
  const det = dx1 * dz2 - dz1 * dx2;
  const E = [0, 1, 2].map(i => (dz2 * p1[i] - dz1 * p2[i]) / det);
  const S = [0, 1, 2].map(i => (-dx2 * p1[i] + dx1 * p2[i]) / det);
  const EE = E[0] * E[0] + E[1] * E[1] + E[2] * E[2];
  const ES = E[0] * S[0] + E[1] * S[1] + E[2] * S[2];
  const SS = S[0] * S[0] + S[1] * S[1] + S[2] * S[2];
  const mdet = EE * SS - ES * ES;
  const invE = [0, 1, 2].map(i => (SS * E[i] - ES * S[i]) / mdet);
  const invS = [0, 1, 2].map(i => (-ES * E[i] + EE * S[i]) / mdet);
  // Unit east/south/up for rotating normals
  const eLen = Math.hypot(E[0], E[1], E[2]);
  const sLen = Math.hypot(S[0], S[1], S[2]);
  const eUnit = [E[0] / eLen, E[1] / eLen, E[2] / eLen];
  const sUnit = [S[0] / sLen, S[1] / sLen, S[2] / sLen];
  return { R0, f, r0, up, E, S, invE, invS, eUnit, sUnit, origin: [up[0] * r0, up[1] * r0, up[2] * r0] };
}

export const DEFAULT_BASIS = makeNYCBasis();

// Convert BikeNYC (x, y, z) metres -> Earth body-fixed (X, Y, Z) km
export function nycToEarth(x, y, z, basis = DEFAULT_BASIS, out = [0, 0, 0]) {
  const { r0, up, E, S, R0, f } = basis;
  const vx = up[0] * r0 + (E[0] * x + S[0] * z) * 0.001;
  const vy = up[1] * r0 + (E[1] * x + S[1] * z) * 0.001;
  const vz = up[2] * r0 + (E[2] * x + S[2] * z) * 0.001;
  const vl = Math.hypot(vx, vy, vz);
  const ux = vx / vl, uy = vy / vl, uz = vz / vl;
  const rSea = earthBaseRadius(ux, uy, uz, R0, f);
  const r = rSea + y * 0.001;
  out[0] = ux * r;
  out[1] = uy * r;
  out[2] = uz * r;
  return out;
}

// Convert BikeNYC (x, y, z) metres -> Earth body-fixed offset relative to basis.origin (in km)
// Keeping vertex positions relative to basis.origin avoids Float32 precision jitter!
export function nycToEarthRel(x, y, z, basis = DEFAULT_BASIS, out = [0, 0, 0]) {
  nycToEarth(x, y, z, basis, out);
  out[0] -= basis.origin[0];
  out[1] -= basis.origin[1];
  out[2] -= basis.origin[2];
  return out;
}

// Convert Earth body-fixed (px, py, pz) km -> BikeNYC (x, y, z) metres (exact inverse of nycToEarth!)
export function earthToNyc(px, py, pz, basis = DEFAULT_BASIS, out = [0, 0, 0]) {
  const { r0, up, invE, invS, R0, f } = basis;
  const len = Math.hypot(px, py, pz);
  if (len < 1e-6) { out[0] = out[1] = out[2] = 0; return out; }
  const ux = px / len, uy = py / len, uz = pz / len;
  const dot = ux * up[0] + uy * up[1] + uz * up[2];
  if (dot <= 0.1) { out[0] = out[1] = out[2] = 1e9; return out; }
  const sc = r0 / dot;
  const dx = (ux * sc - up[0] * r0) * 1000;
  const dy = (uy * sc - up[1] * r0) * 1000;
  const dz = (uz * sc - up[2] * r0) * 1000;
  const rSea = earthBaseRadius(ux, uy, uz, R0, f);
  out[0] = dx * invE[0] + dy * invE[1] + dz * invE[2];
  out[1] = (len - rSea) * 1000;
  out[2] = dx * invS[0] + dy * invS[1] + dz * invS[2];
  return out;
}

// Rotate a BikeNYC normal (nx, ny, nz) into Earth body-fixed frame
export function nycNormalToEarth(nx, ny, nz, basis = DEFAULT_BASIS, out = [0, 0, 0]) {
  const { eUnit, up, sUnit } = basis;
  const x = eUnit[0] * nx + up[0] * ny + sUnit[0] * nz;
  const y = eUnit[1] * nx + up[1] * ny + sUnit[1] * nz;
  const z = eUnit[2] * nx + up[2] * ny + sUnit[2] * nz;
  const l = Math.hypot(x, y, z) || 1;
  out[0] = x / l;
  out[1] = y / l;
  out[2] = z / l;
  return out;
}

// ------------------------------------------------------------------ BikeNYC WorldFile binary decoder
export const WORLD_MAGIC = 860051270;

export const SCHEMA_CITY = {
  coast: { point: 'first:coastPoints' },
  coastPoints: { xz: '~i32*2' },
  relief: { origin: 'i32*2', step: 'u16', cols: 'u16', rows: 'u16', y: 'first:reliefY' },
  reliefY: { y: '~i16' },
  decks: { name: 'string', kind: 'u8', width: 'u16', edge: 'u32', point: 'first:deckPoints' },
  deckPoints: { xyz: '~i32*3' },
  places: { xz: '~i32*2', name: 'string', kind: 'u8' },
};

export const SCHEMA_FAR = {
  blocks: {
    id: 'u32', tile: '~i32', base: 'i32', top: 'i32', roofH: 'u16',
    roof: 'u8', wall: 'u8', style: 'u8', floors: 'u8', year: 'u16',
    use: 'u8', known: 'u32', wallRGB: 'u8*3', roofRGB: 'u8*3', point: 'first:blockPoints',
  },
  blockPoints: { xz: '~i32*2' },
  lands: { kind: 'u8', y: 'i16', ring: 'first:landRings' },
  landRings: { point: 'first:landPoints' },
  landPoints: { xz: '~i32*2' },
};

export const SCHEMA_PACK = {
  terrain: { y: '~i16*289' },
  buildings: {
    tile: 'tiles', id: 'u32', parent: 'u32', row: 'u32', flags: 'u16',
    baseY: 'i32', bottom: 'u32', top: 'u32', roofH: 'u16', floors: 'u8',
    groundH: 'u16', year: 'u16', use: 'u8', style: 'u8', wall: 'u8',
    roof: 'u8', roofDir: 'u8', wallRGB: 'u8*3', roofRGB: 'u8*3', known: 'u32',
    name: 'string', ring: 'first:rings',
  },
  rings: { point: 'first:ringPoints' },
  ringPoints: { xz: '~i32*2', edge: 'u8', hidden: 'u16', setback: 'u8', street: 'string', houseNo: 'u16' },
  areas: { tile: 'tiles', kind: 'u8', surface: 'u8', layer: 'u8', cut: 'u8', ring: 'first:areaRings' },
  areaRings: { point: 'first:areaPoints' },
  areaPoints: { xz: '~i32*2' },
  lines: { tile: 'tiles', kind: 'u8', sub: 'u8', width: 'u16', a: 'u16', point: 'first:linePoints' },
  linePoints: { xz: '~i32*2' },
  points: { tile: 'tiles', kind: 'u8', sub: 'u8', xz: '~i32*2', yaw: 'u16', a: 'u16', b: 'u16', name: 'string' },
};

const TYPED = {
  u8: Uint8Array, i8: Int8Array,
  u16: Uint16Array, i16: Int16Array,
  u32: Uint32Array, i32: Int32Array,
};
const SPEC_CACHE = new Map();

function parseSpec(spec) {
  let s = SPEC_CACHE.get(spec);
  if (!s) {
    const [, tilde, name, per, child] = /^(~?)(\w+?)(?:\*(\d+)|:(\w+))?$/.exec(spec);
    const role = (name === 'tiles' || name === 'first' || name === 'string') ? name : 'plain';
    s = {
      role,
      per: Number(per ?? 1),
      child: child ?? '',
      make: role === 'plain' ? TYPED[name] : Uint32Array,
      differenced: tilde === '~' || role === 'tiles' || role === 'first',
    };
    SPEC_CACHE.set(spec, s);
  }
  return s;
}

function untranspose(bytes, off, count, Ctor) {
  const bpe = Ctor.BYTES_PER_ELEMENT;
  const buf = new ArrayBuffer(count * bpe);
  const out = new Uint8Array(buf);
  for (let b = 0; b < bpe; b++) {
    const src = off + b * count;
    for (let i = 0, dst = b; i < count; i++, dst += bpe) {
      out[dst] = bytes[src + i];
    }
  }
  return new Ctor(buf);
}

function unzigzag(arr, mask) {
  for (let i = 0; i < arr.length; i++) {
    const v = arr[i] & mask;
    arr[i] = (v >>> 1) ^ -(v & 1);
  }
}

function decodeCol(bytes, off, count, spec, mode = 0, extra = 0) {
  if (mode === 3) {
    const idx = untranspose(bytes, off, count / 2, Uint32Array);
    const tbl = untranspose(bytes, off + count * 2, extra * 2, Int32Array);
    unzigzag(tbl, -1);
    for (let i = 2; i < tbl.length; i++) tbl[i] += tbl[i - 2];
    const out = new spec.make(new ArrayBuffer(count * 4));
    for (let i = 0, t = 0, n = 0; i < idx.length; i++) {
      const r = idx[i] - 1;
      t = r < 0 ? n++ : t + ((r >>> 1) ^ -(r & 1));
      out[i * 2] = tbl[t * 2];
      out[i * 2 + 1] = tbl[t * 2 + 1];
    }
    return out;
  }
  const arr = untranspose(bytes, off, count, spec.make);
  if (mode) {
    unzigzag(arr, arr.BYTES_PER_ELEMENT === 4 ? -1 : (1 << (8 * arr.BYTES_PER_ELEMENT)) - 1);
  }
  if (mode === 2) {
    for (let base = 0; base < count; base += spec.per) {
      for (let t = 0; t < spec.per; t++) {
        if (t % extra) arr[base + t] += arr[base + t - 1];
      }
      for (let t = extra; t < spec.per; t++) {
        arr[base + t] += arr[base + t - extra];
      }
    }
    return arr;
  }
  if (spec.differenced) {
    for (let i = spec.per; i < count; i++) arr[i] += arr[i - spec.per];
  }
  return arr;
}

export function decodeWorldFile(bytes, schema) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (dv.getUint32(0, true) !== WORLD_MAGIC) throw new Error('Invalid BikeNYC worldFile magic');
  if (dv.getUint32(4, true) !== 1) throw new Error('Unsupported BikeNYC worldFile version');
  const dataStart = 16 + dv.getUint32(8, true);
  const header = JSON.parse(new TextDecoder().decode(u8.subarray(16, dataStart)));
  const t = {};
  const tiles = {};
  for (const tblName in schema) {
    const tblMeta = header.tables[tblName];
    if (!tblMeta) continue;
    const out = t[tblName] = { rows: tblMeta.rows };
    for (const colName in schema[tblName]) {
      const colMeta = tblMeta.cols[colName];
      if (!colMeta) continue;
      const spec = parseSpec(schema[tblName][colName]);
      const [count, offset, mode, extra] = colMeta;
      const arr = decodeCol(u8, dataStart + offset, count, spec, mode, extra);
      if (spec.role === 'tiles') tiles[tblName] = arr;
      else out[colName] = arr;
    }
  }
  return { header, strings: header.strings, t, tiles };
}

// ------------------------------------------------------------------ Landmarks binary decoder (far__landmarks.bin.gz)
const LM_CTORS = { Int8Array, Uint8Array, Int16Array, Uint16Array, Uint32Array };
const lmRowWidth = key => key === 'index' ? 3 : key === 'cuts' ? 1 : 4;

function unpackDelta(u8, off, out, width) {
  const count = out.length / width;
  const bpe = out.BYTES_PER_ELEMENT;
  for (let lane = 0; lane < width; lane++) {
    const s = off + lane * bpe * count;
    let acc = 0;
    for (let i = 0; i < count; i++) {
      const delta = bpe === 1
        ? u8[s + i]
        : bpe === 2
          ? (u8[s + i] | (u8[s + count + i] << 8))
          : (u8[s + i] | (u8[s + count + i] << 8) | (u8[s + 2 * count + i] << 16) | (u8[s + 3 * count + i] << 24));
      acc += delta;
      out[i * width + lane] = acc;
    }
  }
}

export function decodeLandmarks(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const dataStart = 4 + dv.getUint32(0, true);
  const meta = JSON.parse(new TextDecoder().decode(u8.subarray(4, dataStart)));
  const walk = obj => {
    const res = {};
    for (const [k, v] of Object.entries(obj)) {
      if (v && typeof v === 'object') {
        if ('kind' in v) {
          const out = new LM_CTORS[v.kind](v.length);
          unpackDelta(u8, dataStart + v.at, out, lmRowWidth(k));
          res[k] = out;
        } else {
          res[k] = walk(v);
        }
      } else {
        res[k] = v;
      }
    }
    return res;
  };
  return meta.map(walk);
}

// ------------------------------------------------------------------ Tree canopy decoder (far__trees / green__canopy)
export function decodeCanopy(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const tileCount = dv.getInt16(0, true);
  const kindCount = dv.getInt16(2, true);
  let total = 0;
  const tiles = new Int16Array(tileCount * 3);
  for (let i = 0; i < tileCount; i++) {
    const tx = dv.getInt16(4 + i * 6, true);
    const tz = dv.getInt16(4 + i * 6 + 2, true);
    const cnt = dv.getInt16(4 + i * 6 + 4, true);
    tiles[i * 3] = tx;
    tiles[i * 3 + 1] = tz;
    tiles[i * 3 + 2] = cnt;
    total += cnt;
  }
  const base = 4 + tileCount * 6;
  const kind = u8.subarray(base, base + total);
  const rx = u8.subarray(base + total, base + total * 2);
  const rz = u8.subarray(base + total * 2, base + total * 3);
  const sc = u8.subarray(base + total * 3, base + total * 4);
  const outX = new Float32Array(total);
  const outZ = new Float32Array(total);
  const outS = new Float32Array(total);
  const outY = new Float32Array(total); // yaw
  let idx = 0;
  for (let i = 0; i < tileCount; i++) {
    const tx = tiles[i * 3], tz = tiles[i * 3 + 1], cnt = tiles[i * 3 + 2];
    for (let j = 0; j < cnt; j++, idx++) {
      outX[idx] = (tx + (rx[idx] + 0.5) / 256) * 128;
      outZ[idx] = (tz + (rz[idx] + 0.5) / 256) * 128;
      outS[idx] = sc[idx] / 100;
      outY[idx] = ((rx[idx] * 37 + rz[idx] * 91) & 255) * 0.02454369;
    }
  }
  return { count: total, kindCount, kind, x: outX, z: outZ, scale: outS, yaw: outY };
}

// ------------------------------------------------------------------ Relief elevation sampler (metres)
export function buildReliefSampler(cityT) {
  const rel = cityT.relief;
  const ry = cityT.reliefY.y;
  const ox = rel.origin[0] / 100;
  const oz = rel.origin[1] / 100;
  const step = rel.step[0] / 100;
  const cols = rel.cols[0];
  const rows = rel.rows[0];
  const y0 = rel.y[0];
  return function sampleRelief(x, z) {
    const fx = (x - ox) / step;
    const fz = (z - oz) / step;
    if (fx < 0 || fz < 0 || fx > cols - 1 || fz > rows - 1) return 0;
    const i = Math.min(cols - 2, fx | 0);
    const j = Math.min(rows - 2, fz | 0);
    const u = fx - i, v = fz - j;
    const a = y0 + j * cols + i;
    const h00 = ry[a], h10 = ry[a + 1], h01 = ry[a + cols], h11 = ry[a + cols + 1];
    return ((h00 * (1 - u) + h10 * u) * (1 - v) + (h01 * (1 - u) + h11 * u) * v) * 0.01;
  };
}

// ------------------------------------------------------------------ Coastline land/water index
export function buildCoastIndex(cityT) {
  const coast = cityT.coast;
  const pts = cityT.coastPoints.xz;
  const rings = [];
  for (let i = 0; i < coast.rows; i++) {
    const a = coast.point[i], b = coast.point[i + 1];
    const n = b - a;
    if (n < 3) continue;
    const xy = new Float32Array(n * 2);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let k = 0; k < n; k++) {
      const px = pts[(a + k) * 2] * 0.01;
      const pz = pts[(a + k) * 2 + 1] * 0.01;
      xy[k * 2] = px;
      xy[k * 2 + 1] = pz;
      if (px < x0) x0 = px;
      if (px > x1) x1 = px;
      if (pz < z0) z0 = pz;
      if (pz > z1) z1 = pz;
    }
    rings.push({ xy, n, x0, x1, z0, z1 });
  }
  const extraLand = [];
  function pointInRing(r, x, z) {
    if (x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1) return false;
    const xy = r.xy, n = r.n;
    let ins = false;
    for (let k = 0, j = n - 1; k < n; j = k++) {
      const x1 = xy[j * 2], z1 = xy[j * 2 + 1];
      const x2 = xy[k * 2], z2 = xy[k * 2 + 1];
      if ((z1 > z) !== (z2 > z) && x < ((x2 - x1) * (z - z1)) / (z2 - z1) + x1) ins = !ins;
    }
    return ins;
  }
  return {
    rings,
    addLandRing(xy) {
      const n = xy.length >> 1;
      if (n < 3) return;
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (let k = 0; k < n; k++) {
        const px = xy[k * 2], pz = xy[k * 2 + 1];
        if (px < x0) x0 = px;
        if (px > x1) x1 = px;
        if (pz < z0) z0 = pz;
        if (pz > z1) z1 = pz;
      }
      extraLand.push({ xy, n, x0, x1, z0, z1 });
    },
    isLand(x, z) {
      for (let i = 0; i < rings.length; i++) if (pointInRing(rings[i], x, z)) return true;
      for (let i = 0; i < extraLand.length; i++) if (pointInRing(extraLand[i], x, z)) return true;
      return false;
    },
    isWater(x, z) {
      // Only authoritative inside BikeNYC's water-bounded area (Hudson, East River, Upper Bay, Harlem River)
      if (x < -3800 || x > 8600 || z < -18000 || z > 3400) return false;
      return !this.isLand(x, z);
    },
  };
}

// ------------------------------------------------------------------ Manhattan Building Spatial Collider + Destruction
const CELL = 64; // metres per spatial hash cell

export class NYCCollider {
  constructor() {
    this.cells = new Map();       // "cx,cz" -> array of block records
    this.byTile = new Map();      // tileKey -> array of block records
    this.byId = new Map();        // building id -> array of block records (multi-part buildings share id)
    this.holes = [];              // { x, y, z, r, ram } spherical blast holes in metres
    this.collapsed = new Map();   // blockId -> { rubbleY, topY, cx, cz, rx, rz, sink }
    this.chips = [];
    this.count = 0;
  }

  _key(cx, cz) { return `${cx},${cz}`; }

  addBlock(rec, tileKey = 'far') {
    const { ring } = rec;
    const n = ring.length >> 1;
    if (n < 3) return;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, cx = 0, cz = 0;
    for (let i = 0; i < n; i++) {
      const px = ring[i * 2], pz = ring[i * 2 + 1];
      cx += px; cz += pz;
      if (px < x0) x0 = px;
      if (px > x1) x1 = px;
      if (pz < z0) z0 = pz;
      if (pz > z1) z1 = pz;
    }
    rec.x0 = x0; rec.x1 = x1; rec.z0 = z0; rec.z1 = z1;
    rec.cx = cx / n; rec.cz = cz / n;
    rec.tileKey = tileKey;
    rec.hp = Math.max(12, (rec.top - rec.base) * 0.45);
    const c0 = Math.floor(x0 / CELL), c1 = Math.floor(x1 / CELL);
    const r0 = Math.floor(z0 / CELL), r1 = Math.floor(z1 / CELL);
    rec._cells = [];
    for (let j = r0; j <= r1; j++) {
      for (let i = c0; i <= c1; i++) {
        const k = this._key(i, j);
        let arr = this.cells.get(k);
        if (!arr) { arr = []; this.cells.set(k, arr); }
        arr.push(rec);
        rec._cells.push(k);
      }
    }
    let tl = this.byTile.get(tileKey);
    if (!tl) { tl = []; this.byTile.set(tileKey, tl); }
    tl.push(rec);
    if (rec.id) {
      let idl = this.byId.get(rec.id);
      if (!idl) { idl = []; this.byId.set(rec.id, idl); }
      idl.push(rec);
    }
    this.count++;
  }

  removeTile(tileKey) {
    const tl = this.byTile.get(tileKey);
    if (!tl) return;
    const dead = new Set(tl);
    const touched = new Set();
    for (const rec of tl) {
      for (const k of rec._cells) touched.add(k);
      if (rec.id) {
        const idl = this.byId.get(rec.id);
        if (idl) {
          const next = idl.filter(r => !dead.has(r));
          if (next.length) this.byId.set(rec.id, next);
          else this.byId.delete(rec.id);
        }
      }
    }
    for (const k of touched) {
      const arr = this.cells.get(k);
      if (!arr) continue;
      const next = arr.filter(r => !dead.has(r));
      if (next.length) this.cells.set(k, next);
      else this.cells.delete(k);
    }
    this.count -= tl.length;
    this.byTile.delete(tileKey);
  }

  inHole(x, y, z, shrink = 0) {
    for (let i = 0; i < this.holes.length; i++) {
      const h = this.holes[i];
      const r = h.r - shrink;
      if (r <= 0.1) continue;
      const dx = x - h.x, dy = y - h.y, dz = z - h.z;
      if (dx * dx + dy * dy + dz * dz < r * r) return true;
    }
    return false;
  }

  blockTop(b) {
    const col = b.id ? this.collapsed.get(b.id) : null;
    if (col) return col.rubbleY;
    return b.top;
  }

  _query(x, z, pad, fn) {
    const c0 = Math.floor((x - pad) / CELL), c1 = Math.floor((x + pad) / CELL);
    const r0 = Math.floor((z - pad) / CELL), r1 = Math.floor((z + pad) / CELL);
    const seen = new Set();
    for (let j = r0; j <= r1; j++) {
      for (let i = c0; i <= c1; i++) {
        const arr = this.cells.get(this._key(i, j));
        if (!arr) continue;
        for (let q = 0; q < arr.length; q++) {
          const b = arr[q];
          if (seen.has(b)) continue;
          seen.add(b);
          if (x + pad < b.x0 || x - pad > b.x1 || z + pad < b.z0 || z - pad > b.z1) continue;
          fn(b);
        }
      }
    }
  }

  _polyTest(ring, x, z, needDist) {
    const n = ring.length >> 1;
    let ins = false, best = 1e9, nx = 0, nz = 0;
    for (let k = 0, j = n - 1; k < n; j = k++) {
      const x1 = ring[j * 2], z1 = ring[j * 2 + 1];
      const x2 = ring[k * 2], z2 = ring[k * 2 + 1];
      if ((z1 > z) !== (z2 > z) && x < ((x2 - x1) * (z - z1)) / (z2 - z1) + x1) ins = !ins;
      if (!needDist) continue;
      const dx = x2 - x1, dz = z2 - z1;
      const l2 = dx * dx + dz * dz || 1;
      const s = Math.max(0, Math.min(1, ((x - x1) * dx + (z - z1) * dz) / l2));
      const ex = x - x1 - dx * s, ez = z - z1 - dz * s;
      const d = Math.hypot(ex, ez);
      if (d < best) {
        best = d;
        if (d > 1e-4) { nx = ex / d; nz = ez / d; }
        else { const l = Math.sqrt(l2); nx = dz / l; nz = -dx / l; }
      }
    }
    return { ins, best, nx, nz };
  }

  inside(x, y, z) {
    if (this.inHole(x, y, z, 0.25)) return false;
    let hit = false;
    this._query(x, z, 0.5, b => {
      if (hit) return;
      const top = this.blockTop(b);
      if (y < b.base || y > top) return;
      if (this._polyTest(b.ring, x, z, false).ins) hit = true;
    });
    return hit;
  }

  roof(x, y, z, fromY = y) {
    const cap = Math.max(y, fromY) + 1.2;
    let best = -1e9;
    this._query(x, z, 0.5, b => {
      const top = this.blockTop(b);
      if (top > cap || top <= best) return;
      if (this.inHole(x, top - 0.3, z, 0.2)) return;
      if (this._polyTest(b.ring, x, z, false).ins) best = top;
    });
    return best;
  }

  // Returns { x, z, nx, nz } after pushing (x,z) out of solid walls, or null if no collision.
  // pad, lo, hi in metres.
  wall(x, y, z, pad, lo, hi, fast = false) {
    if (this.inHole(x, y + (hi - lo) * 0.5, z, pad * 0.5)) return null;
    let curX = x, curZ = z, outNx = 0, outNz = 0, hit = false;
    for (let iter = 0; iter < 2; iter++) {
      let bd = 0, bx = 0, bz = 0;
      this._query(curX, curZ, pad + 1, b => {
        if (fast && b.id && this.collapsed.has(b.id)) return;
        const top = this.blockTop(b);
        if (top < y - lo || b.base > y + hi) return;
        const t = this._polyTest(b.ring, curX, curZ, true);
        if (!t.ins && t.best >= pad) return;
        const m = t.ins ? t.best + pad : pad - t.best;
        if (m > bd) {
          bd = m;
          const sg = t.ins ? -1 : 1;
          bx = t.nx * sg;
          bz = t.nz * sg;
        }
      });
      if (bd <= 0) break;
      hit = true;
      curX += bx * (bd + 0.002);
      curZ += bz * (bd + 0.002);
      outNx = bx;
      outNz = bz;
    }
    return hit ? { x: curX, z: curZ, nx: outNx, nz: outNz } : null;
  }

  struck(x, y, z, pad, lo, hi) {
    let found = false;
    this._query(x, z, pad + 1, b => {
      if (found) return;
      if (b.id && this.collapsed.has(b.id)) return;
      if (b.top < y - lo || b.base > y + hi) return;
      const t = this._polyTest(b.ring, x, z, true);
      if (t.ins || t.best < pad) found = true;
    });
    return found;
  }

  reach(x, y, z, r) {
    let found = false;
    this._query(x, z, r + 1, b => {
      if (found) return;
      const top = this.blockTop(b);
      if (top < y - r || b.base > y + r) return;
      const t = this._polyTest(b.ring, x, z, true);
      if (t.ins || t.best <= r) found = true;
    });
    return found;
  }

  // Record a blast or ram at (x, y, z) with radius r (metres)
  blast(x, y, z, r, isRam = false) {
    const hitBlocks = [];
    this._query(x, z, r + 2, b => {
      const top = this.blockTop(b);
      if (top < y - r - 1 || b.base > y + r + 1) return;
      const t = this._polyTest(b.ring, x, z, true);
      if (t.ins || t.best <= r + 0.5) hitBlocks.push(b);
    });
    if (!hitBlocks.length) return null;

    const hole = { x, y, z, r: Math.max(1.2, r * 1.1), ram: !!isRam };
    this.holes.push(hole);
    if (this.holes.length > 64) this.holes.shift();

    const collapsed = [];
    const dmg = isRam ? r * 6.5 : r * 2.2;
    const doneId = new Set();
    for (const b of hitBlocks) {
      const id = b.id;
      if (!id || this.collapsed.has(id) || doneId.has(id)) continue;
      doneId.add(id);
      const parts = this.byId.get(id) || [b];
      let maxTop = -1e9, minBase = 1e9, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const p of parts) {
        p.hp -= dmg;
        if (p.top > maxTop) maxTop = p.top;
        if (p.base < minBase) minBase = p.base;
        if (p.x0 < x0) x0 = p.x0;
        if (p.x1 > x1) x1 = p.x1;
        if (p.z0 < z0) z0 = p.z0;
        if (p.z1 > z1) z1 = p.z1;
      }
      const lowHit = y < minBase + Math.max(30, (maxTop - minBase) * 0.55);
      const shouldCollapse = (isRam && r >= 5) || (b.hp <= 0 && lowHit) || r >= 12;
      if (shouldCollapse) {
        const h = Math.max(4, maxTop - minBase);
        const rubbleY = minBase + Math.min(8, Math.max(2.2, h * 0.08));
        const rec = {
          id,
          baseY: minBase,
          topY: maxTop,
          rubbleY,
          cx: (x0 + x1) * 0.5,
          cz: (z0 + z1) * 0.5,
          rx: Math.max(4, (x1 - x0) * 0.5),
          rz: Math.max(4, (z1 - z0) * 0.5),
          sink: 0,
        };
        this.collapsed.set(id, rec);
        collapsed.push(rec);
      }
    }
    return { hole, hitBlocks, collapsed };
  }

  chip(x, y, z, hard) {
    if (!this.reach(x, y, z, 1.5)) return 0;
    let entry = this.chips.find(c => Math.hypot(c.x - x, c.y - y, c.z - z) < 2.2);
    if (!entry) {
      entry = { x, y, z, n: 0 };
      this.chips.push(entry);
      if (this.chips.length > 32) this.chips.shift();
    }
    entry.n += Math.max(1, hard || 1);
    if (entry.n < 3) return 1; // glass/facade shatter
    entry.n = 0;
    return 2; // structural wall chunk
  }
}
