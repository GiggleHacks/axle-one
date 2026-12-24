// nyc.test.mjs - Unit tests for native BikeNYC binary decoders, Earth projection, coastline, collision & destruction.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {
  NYC_ORIGIN, SCHEMA_CITY, SCHEMA_FAR, SCHEMA_PACK,
  latLonToXZ, xzToLatLon, inNYCFootprint,
  makeNYCBasis, nycToEarth, earthToNyc, earthBaseRadius,
  decodeWorldFile, decodeLandmarks, decodeCanopy,
  buildReliefSampler, buildCoastIndex, NYCCollider,
} from '../src/nyc_decode.js';
import { level } from '../src/sites.js';

const assets = JSON.parse(fs.readFileSync('public/nyc/assets.json', 'utf8'));
const readGunzip = f => {
  const b = fs.readFileSync(`public/nyc/files/${f}`);
  return (b[0] === 0x1f && b[1] === 0x8b) ? zlib.gunzipSync(b) : b;
};

test('UTM projection round-trip and Manhattan landmarks', () => {
  const [ox, oz] = latLonToXZ(NYC_ORIGIN.lat, NYC_ORIGIN.lon);
  assert.ok(Math.abs(ox) < 1e-6 && Math.abs(oz) < 1e-6);

  const spots = [
    [40.7579, -73.9855], // Times Square
    [40.7127, -74.0134], // One WTC
    [40.7484, -73.9857], // Empire State
    [40.8677, -73.9212], // Inwood
  ];
  for (const [lat, lon] of spots) {
    const [x, z] = latLonToXZ(lat, lon);
    const [lat2, lon2] = xzToLatLon(x, z);
    assert.ok(Math.abs(lat2 - lat) < 1e-5, `lat round-trip failed for ${lat}`);
    assert.ok(Math.abs(lon2 - lon) < 1e-5, `lon round-trip failed for ${lon}`);
  }
  assert.equal(inNYCFootprint(40.7579, -73.9855), true);
  assert.equal(inNYCFootprint(35.3767, -119.0206), false); // Bakersfield
});

test('Earth ellipsoidal tangent-plane projection is flush at y=0 and exact round-trip', () => {
  const basis = makeNYCBasis();
  const samples = [
    [0, 0, 0],
    [1205.5, 14.5, -3855.2],     // Times Square
    [1200.8, 443.0, -2800.4],    // Empire State top
    [6483.1, 0, -16108.7],       // Inwood at sea level
    [-1385.5, 0, 2236.1],        // Battery Park at sea level
  ];
  for (const [x, y, z] of samples) {
    const e = nycToEarth(x, y, z, basis);
    const len = Math.hypot(e[0], e[1], e[2]);
    const rSea = earthBaseRadius(e[0] / len, e[1] / len, e[2] / len, basis.R0, basis.f);
    assert.ok(Math.abs((len - rSea) * 1000 - y) < 1e-4, `altitude mismatch for (${x},${y},${z})`);
    const back = earthToNyc(e[0], e[1], e[2], basis);
    assert.ok(Math.hypot(back[0] - x, back[1] - y, back[2] - z) < 1e-4, `round-trip mismatch for (${x},${y},${z})`);
  }
});

test('Decode real BikeNYC world__city, coastline water check, and relief sampler', () => {
  const city = decodeWorldFile(readGunzip(assets.city), SCHEMA_CITY);
  assert.ok(city.t.coast.rows >= 4);
  assert.ok(city.t.relief.cols[0] > 100 && city.t.relief.rows[0] > 100);

  const relief = buildReliefSampler(city.t);
  const coast = buildCoastIndex(city.t);

  const [tsx, tsz] = latLonToXZ(40.7579, -73.9855); // Times Square (land)
  const [hudx, hudz] = latLonToXZ(40.7579, -74.015); // Hudson River (water)
  const [erx, erz] = latLonToXZ(40.7579, -73.958);   // East River (water)

  assert.ok(relief(tsx, tsz) > 8 && relief(tsx, tsz) < 25, `Times Sq relief=${relief(tsx, tsz)}`);
  assert.equal(coast.isLand(tsx, tsz), true);
  assert.equal(coast.isWater(tsx, tsz), false);
  assert.equal(coast.isWater(hudx, hudz), true);
  assert.equal(coast.isWater(erx, erz), true);
});

test('Decode real BikeNYC far, pack, landmarks, and canopy binary files', () => {
  const far0 = decodeWorldFile(readGunzip(assets.far[0]), SCHEMA_FAR);
  assert.ok(far0.t.blocks.rows > 15000);
  assert.ok(far0.t.blockPoints.rows > 50000);

  const p00 = decodeWorldFile(readGunzip(assets.packs['0,0']), SCHEMA_PACK);
  assert.ok(p00.t.buildings.rows > 1000);
  assert.ok(p00.t.areas.rows > 1000);
  assert.equal(p00.t.terrain.y.length, 64 * 289);

  const lms = decodeLandmarks(readGunzip(assets.landmarks));
  assert.equal(lms.length, 12);
  let totalTris = 0;
  for (const sq of lms) totalTris += sq.faces.index.length / 3;
  assert.ok(totalTris > 400000);
  assert.ok(assets.replaces.includes(2380178585)); // Empire State Building ID replaced by landmark mesh

  const trees = decodeCanopy(readGunzip(assets.farTrees));
  assert.ok(trees.count > 40000);
});

test('NYCCollider handles walls, rooftops, blast holes, and skyscraper collapse', () => {
  const col = new NYCCollider();
  // 40m x 40m skyscraper centered at (100, 200), height 0..180m
  const ring = new Float32Array([80, 180, 120, 180, 120, 220, 80, 220]);
  col.addBlock({ id: 42, ring, base: 0, top: 180 }, 'test');

  // Inside / roof / wall
  assert.equal(col.inside(100, 50, 200), true);
  assert.equal(col.inside(100, 190, 200), false);
  assert.equal(col.inside(60, 50, 200), false);
  assert.equal(col.roof(100, 181, 200, 181), 180);

  const push = col.wall(79.5, 10, 200, 1.0, 0, 2, false);
  assert.ok(push && push.x < 79.05, `expected push west, got ${JSON.stringify(push)}`);
  assert.equal(col.struck(80.5, 20, 200, 4.5, 0, 3), true);

  // Blast hole carves an opening through the wall
  assert.equal(col.reach(80, 20, 200, 8), true);
  const b1 = col.blast(80, 20, 200, 4, false);
  assert.ok(b1 && b1.hitBlocks.length === 1);
  assert.equal(col.inside(80.5, 20, 200), false, 'blast hole should open wall interior');

  // High-speed ship ram collapses the skyscraper down to rubble height
  const b2 = col.blast(100, 25, 200, 12, true);
  assert.ok(b2 && b2.collapsed.length === 1);
  assert.ok(col.roof(100, 15, 200, 20) < 12, 'collapsed building roof should drop to rubble heap');
  assert.equal(col.inside(100, 100, 200), false, 'collapsed upper floors should be open air');
});

test('sites.js level() flattens Earth DEM inside Manhattan to sea level', () => {
  const z = 13;
  const n = 2 ** z;
  const tx = Math.floor((-73.9855 + 180) / 360 * n);
  const ty = Math.floor((1 - Math.asinh(Math.tan(40.7579 * Math.PI / 180)) / Math.PI) / 2 * n);
  const raw = new Float32Array(256 * 256).fill(42);
  const out = level(raw, z, tx, ty, () => 6371);
  assert.notEqual(out, raw);
  assert.ok(out[128 * 256 + 128] < 0.01, `expected flattened DEM=0, got ${out[128 * 256 + 128]}`);
});
