// overture.js v1.0 - one tile of Overture Maps buildings. They keep only the last two monthly releases online, so the newest is looked up
import { PMTiles } from 'pmtiles'; import { VectorTile } from '@mapbox/vector-tile'; import { PbfReader } from 'pbf';
const CAT = 'https://stac.overturemaps.org/catalog.json', TILES = r => `https://overturemaps-extras-us-west-2.s3.us-west-2.amazonaws.com/tiles/${r}/buildings.pmtiles`;
const late = (p, ms) => { let t; return Promise.race([p, new Promise((_, no) => t = setTimeout(() => no(new Error('too slow')), ms))]).finally(() => clearTimeout(t)); };
export const newest = c => [...new Set((c.links || []).filter(l => l.rel === 'child').map(l => /(\d{4}-\d\d-\d\d\.\d+)/.exec(l.href)?.[1]).filter(Boolean))].sort().reverse();
let src = null, rest = 0;
async function open() {
  const r = await fetch(CAT, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw r.status;
  for (const n of newest(await r.json()).slice(0, 2)) { const p = new PMTiles(TILES(n)); try { await late(p.getHeader(), 8000); return p; } catch { } } throw new Error('no Overture tiles');      // a release is announced before its tiles are up
}
// null when there is nothing or anything goes wrong: the game is fine without
export async function overture(z, x, y) {
  if (Date.now() < rest) return null;
  try { const p = await (src ??= open()), t = await p.getZxy(z, x, y, AbortSignal.timeout(20000)); return t ? new VectorTile(new PbfReader(new Uint8Array(t.data))).layers.building || null : null; } catch { src = null; rest = Date.now() + 60000; return null; }
}
