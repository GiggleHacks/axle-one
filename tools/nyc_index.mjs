// tools/nyc_index.mjs - generates public/nyc/assets.json indexing the exact BikeNYC map/building/landmark/tree/texture files.
import fs from 'fs';
import path from 'path';

const filesDir = path.resolve('public/nyc/files');
const outPath = path.resolve('public/nyc/assets.json');
const files = fs.readdirSync(filesDir).sort();

const pick = re => files.find(f => re.test(f)) || null;
const pickAll = re => files.filter(f => re.test(f)).sort();

const packs = {};
for (const f of files) {
  const m = /^world__p(-?\d+)_(-?\d+)-/.exec(f);
  if (m) packs[`${m[1]},${m[2]}`] = f;
}

// Extract exact byte ranges for hue-near.avif and hue-west.avif inside far-*.crate
const farCrate = pick(/^far-[0-9a-f]+\.crate$/);
const crateBuf = farCrate ? fs.readFileSync(path.join(filesDir, farCrate)) : null;
const avifOffsets = [];
if (crateBuf) {
  for (let i = 0; i < crateBuf.length - 8; i++) {
    if (crateBuf[i + 4] === 0x66 && crateBuf[i + 5] === 0x74 && crateBuf[i + 6] === 0x79 && crateBuf[i + 7] === 0x70) {
      avifOffsets.push(i);
    }
  }
}
let hueNear = [0, 253463];
let hueWest = [253472, 46345];
if (avifOffsets.length >= 2 && crateBuf) {
  hueNear = [avifOffsets[0], avifOffsets[1] - avifOffsets[0]];
  hueWest = [avifOffsets[1], crateBuf.length - avifOffsets[1]];
}

// Read origin from world__manifest-*.json
const manifestFile = pick(/^world__manifest-/);
const manifest = manifestFile ? JSON.parse(fs.readFileSync(path.join(filesDir, manifestFile), 'utf8')) : {};

// Extract building IDs replaced by pre-baked far__landmarks.bin.gz (so far/pack geometry doesn't double up)
const replacesSet = new Set();
const codeDir = fs.existsSync(path.resolve('public/nyc/code'))
  ? path.resolve('public/nyc/code')
  : 'D:/vibe/bikenyc-offline/code';
if (fs.existsSync(codeDir)) {
  for (const f of fs.readdirSync(codeDir)) {
    if (!f.startsWith('places-')) continue;
    const s = fs.readFileSync(path.join(codeDir, f), 'utf8');
    for (const m of s.matchAll(/replaces:\[([0-9,\s]+)\]/g)) {
      for (const num of m[1].split(',')) {
        const v = Number(num.trim());
        if (v > 0) replacesSet.add(v);
      }
    }
  }
}

const index = {
  origin: manifest.origin || { lat: 40.7233, lon: -74.0003, e: 584427.569, n: 4508522.032, zone: 18 },
  manifest: manifestFile,
  city: pick(/^world__city-/),
  far: pickAll(/^world__far-\d/),
  shore: pickAll(/^world__shore-\d/),
  shoreSmall: pickAll(/^world__shore-small-\d/),
  landmarks: pick(/^far__landmarks\.bin/),
  photoNear: pick(/^far__photo-near-/),
  photoWest: pick(/^far__photo-west-/),
  farCrate,
  hueNear,
  hueWest,
  lakes: pick(/^green__lakes-/),
  canopy: pick(/^green__canopy-/),
  farTrees: pick(/^far__trees-/),
  // Photographic PBR material sheets, interior rooms, foliage & Times Square billboards
  sheetsIndex: pick(/^phone__tex__sheets__index-/),
  solid0: pick(/^phone__tex__sheets__solid-0\.c-/),
  solid1: pick(/^phone__tex__sheets__solid-1\.c-/),
  solid4: pick(/^phone__tex__sheets__solid-4\.c-/),
  solid5: pick(/^phone__tex__sheets__solid-5\.c-/),
  rooms0: pick(/^phone__tex__sheets__rooms-0-/),
  rooms1: pick(/^phone__tex__sheets__rooms-1-/),
  treeSprays: pick(/^green__sprays-/),
  treeFar: pick(/^green__far-/),
  greenCrate: pick(/^green-[0-9a-f]+\.crate$/),
  tsCuts: pick(/^places__times-square__cuts-/),
  tsWords: pick(/^places__times-square__words-/),
  tsPics: pick(/^places__times-square__pics-/),
  replaces: [...replacesSet].sort((a, b) => a - b),
  packs,
};

fs.writeFileSync(outPath, JSON.stringify(index, null, 2) + '\n');
console.log(`Wrote ${outPath} (${Object.keys(packs).length} packs, ${index.far.length} far, ${index.shore.length} shore, ${index.replaces.length} landmark replaces)`);
