// aerial.js v1.1 - open aerial photos, sharper than the 10 m satellite map, where a country publishes them for everyone
import { country, ready } from './geo.js';
const S = [
  { c: ['US', 'PR'], max: 16, b: [[-125, 24, -66.5, 49.6], [-180, 51, -129, 71.6], [-161, 18.5, -154, 22.6], [-67.6, 17.6, -65.1, 18.7]], u: (z, x, y) => `https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/${z}/${y}/${x}`, n: 'USGS' },
  { c: ['FR'], max: 18, b: [[-5.3, 41.2, 9.7, 51.2]], u: (z, x, y) => `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&TILEMATRIXSET=PM&FORMAT=image/jpeg&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}`, n: 'IGN France' },
  { c: ['ES'], max: 18, b: [[-9.5, 35.9, 4.4, 43.9], [-18.3, 27.5, -13.3, 29.5]], u: (z, x, y) => `https://www.ign.es/wmts/pnoa-ma?service=WMTS&request=GetTile&version=1.0.0&layer=OI.OrthoimageCoverage&style=default&tilematrixset=GoogleMapsCompatible&format=image/jpeg&TileMatrix=${z}&TileRow=${y}&TileCol=${x}`, n: 'PNOA, IGN Spain' },
  { c: ['CH', 'LI'], max: 18, b: [[5.9, 45.8, 10.5, 47.85]], u: (z, x, y) => `https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/${z}/${x}/${y}.jpeg`, n: 'swisstopo' },
  { c: ['NL'], max: 18, b: [[3.3, 50.7, 7.25, 53.6]], u: (z, x, y) => `https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0/Actueel_ortho25/EPSG:3857/${z}/${x}/${y}.jpeg`, n: 'PDOK' },
  { c: ['AT'], max: 18, b: [[9.5, 46.3, 17.2, 49.1]], u: (z, x, y) => `https://mapsneu.wien.gv.at/basemap/bmaporthofoto30cm/normal/google3857/${z}/${y}/${x}.jpeg`, n: 'basemap.at' },
  { c: ['EE'], max: 18, b: [[21.7, 57.5, 28.3, 59.8]], u: (z, x, y) => `https://tiles.maaamet.ee/tm/tms/1.0.0/foto@GMC/${z}/${x}/${2 ** z - 1 - y}.png&ASUTUS=MAAAMET&KESKKOND=LIVE&IS=XYZ`, n: 'Maa-amet' },
  { c: ['JP'], max: 18, b: [[122.8, 24, 146, 45.6]], u: (z, x, y) => `https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/${z}/${x}/${y}.jpg`, n: 'GSI Japan' },
  { c: ['TW'], max: 18, b: [[119.3, 21.8, 122.1, 25.4]], u: (z, x, y) => `https://wmts.nlsc.gov.tw/wmts/PHOTO2/default/GoogleMapsCompatible/${z}/${y}/${x}`, n: 'NLSC Taiwan' },
];
// which service covers this spot (null: none). At a coast the simplified borders may miss, so the box decides
export function aerial(lat, lon) { if (!ready()) return null; const c = S.filter(s => s.b.some(b => lon > b[0] && lat > b[1] && lon < b[2] && lat < b[3])); if (!c.length) return null; const k = country(lat, lon); return k ? c.find(s => s.c.includes(k.i)) || null : c[0]; }
const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(8, 8) : Object.assign(document.createElement('canvas'), { width: 8, height: 8 }), cx = cv.getContext('2d', { willReadFrequently: true });
// services answer with an empty white or grey picture outside their area
export function empty(im) { cx.drawImage(im, 0, 0, 8, 8); const d = cx.getImageData(0, 0, 8, 8).data; let w = 0; for (let i = 0; i < 256; i += 4) if ((d[i] > 243 && d[i + 1] > 243 && d[i + 2] > 243) || d[i] + d[i + 1] + d[i + 2] < 6) w++; return w > 20; }
