// log.js v1.0 - flight plan and passport, kept in this browser only
const K = 'axle-one-log'; let L = { v: {}, l: {}, s: {}, m: {} }; try { L = { ...L, ...JSON.parse(localStorage.getItem(K) || '{}') }; } catch { }
const save = () => { try { localStorage.setItem(K, JSON.stringify(L)); } catch { } };
export const MISSIONS = [
  ['thailand', 'Fly over Thailand', 'place:Thailand'], ['iss', 'Visit the International Space Station', 'sat25544'], ['eva', 'Take a spacewalk', null, 'press {eva} to jump out'], ['fix', 'Repair a satellite', 'sat20580', 'float up to one and press {use}'], ['moonwalk', 'Walk on the Moon', 'moon', 'fly down, press {use} to land, {use} again to step out'], ['flag', 'Find an American flag on the Moon', 'place:Flag of Apollo 17, Taurus-Littrow'],
  ['mars', 'Drive across Mars', 'mars', 'land, then use W and S'], ['rings', 'Cross the rings of Saturn', 'saturn'], ['io', 'See the volcano moon Io', 'io'], ['sunwalk', 'Walk on the Sun', 'sun', 'yes, really'], ['star', 'Reach another star', 'proxima'], ['hole', 'Look into a black hole', 'sgra'], ['galaxy', 'See the whole Milky Way from outside', 'outside'],
];
export const log = L; export const has = (k, id) => !!L[k][id]; export function add(k, id) { if (L[k][id]) return false; L[k][id] = Date.now(); save(); return true; }
export const count = k => Object.keys(L[k]).length; export const next = () => MISSIONS.find(m => !L.m[m[0]]);
export const reset = () => { L.v = {}; L.l = {}; L.s = {}; L.m = {}; save(); };
