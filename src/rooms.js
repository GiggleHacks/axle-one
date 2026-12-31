// rooms.js - walkable, 60fps-friendly multi-layer chamber rooms across all 42 worlds.
// Pooled/instanced Three.js meshes with zero per-frame allocations; Layer 10 hosts the giant glowing nuke.
import * as THREE from 'three';
import * as M from './main.js';
import { S, mpx, toW } from './main.js';
import * as DG from './dig.js';
import * as WD from './deep.js';
import * as FL from './flow.js';
import * as BW from './burrow.js';
import * as snd from './audio.js';
import { layersFor } from './layers.js';
import { rocket as makeRocket } from './riprocket.js';

const V = THREE.Vector3, Q = THREE.Quaternion, C = THREE.Color, M4 = THREE.Matrix4;
const TAU = Math.PI * 2, clamp = THREE.MathUtils.clamp, R = Math.random;

const MAX_PROPS = 48, MAX_MONSTERS = 18, MAX_SHOOTABLES = 20, WX_COUNT = 220;
const PROP_KITS = ['pillar', 'crystal', 'mushroom', 'arch', 'totem', 'orb', 'pipe', 'ring', 'vine', 'boulder'];
const TARGET_KINDS = ['geode', 'beacon', 'pod', 'node', 'barrel'];

export const RM = { layerIdx: -1, layer: null, roomOpen: false, nukeGroup: null, shootables: [], monsters: [] };

// Pre-allocated scratch math objects (zero GC pressure inside update/hitRay)
const _v1 = new V(), _v2 = new V();
const _q1 = new Q(), _m4 = new M4(), _c1 = new C(), _c2 = new C(), _c3 = new C();
const _yAxis = new V(0, 1, 0), _roomBasis = new M4();
const _up = new V(), _east = new V(), _north = new V();
const _anchor = new V(), _roomQ = new Q();
const _crimson = new C('#ff1e1e'), _crimsonFog = new C('#3a0408');

let hud = null, world = null, root = null, bodyKey = '';
let shellMesh, shellGeo, shellMat, floorMesh, floorMat, floorRing, ceilRing, hazRings = [];
let propMeshes = {}, propMat, propGlowMat, propGlowMesh;
let monPool = [], monBodyMat, monEyeMat;
let targetPool = [], targetMats = {};
let wxPoints, wxGeo, wxMat, wxPos, wxVel, wxPhase;
let nukeState = null;
let roomR = 46, roomH = 34, clock = 0, lastAutoIdx = -1, manualLayer = -1, nukeForced = false, hasAnchor = false;
let ambSaved = null, ambTinted = false;

// Seeded deterministic PRNG for clean repeatable room layouts per (planet, layer)
function rng(seed) {
  let s = seed | 0;
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function hashStr(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

// Convert room-local metres (x, y, z) -> body km coordinates stored in `out`
function localToBody(x, y, z, out) {
  return out.copy(_anchor)
    .addScaledVector(_east, x / 1000)
    .addScaledVector(_up, y / 1000)
    .addScaledVector(_north, z / 1000);
}

// Set anchor + orthonormal tangent frame at `pos` (body km)
function setAnchor(pos) {
  _anchor.copy(pos);
  if (_anchor.lengthSq() < 1e-10) _anchor.set(0, 1, 0);
  _up.copy(_anchor).normalize();
  _east.set(-_up.z, 0, _up.x);
  if (_east.lengthSq() < 1e-6) _east.set(1, 0, 0);
  _east.normalize();
  _north.crossVectors(_east, _up).normalize();
  _roomBasis.makeBasis(_east, _up, _north);
  _roomQ.setFromRotationMatrix(_roomBasis);
  hasAnchor = true;
}

// Build low-poly prop geometries ONCE
function buildPropGeo(kit) {
  switch (kit) {
    case 'pillar': { const g = new THREE.CylinderGeometry(.55, .72, 1, 7); g.translate(0, .5, 0); return g; }
    case 'crystal': { const g = new THREE.ConeGeometry(.42, 1, 5); g.translate(0, .5, 0); return g; }
    case 'mushroom': { const g = new THREE.SphereGeometry(.46, 8, 5, 0, TAU, 0, Math.PI * .65); g.translate(0, .58, 0); return g; }
    case 'arch': { const g = new THREE.TorusGeometry(.5, .09, 5, 14, Math.PI); return g; }
    case 'totem': { const g = new THREE.BoxGeometry(.38, 1, .38); g.translate(0, .5, 0); return g; }
    case 'orb': return new THREE.IcosahedronGeometry(.38, 1);
    case 'pipe': { const g = new THREE.CylinderGeometry(.18, .18, 1, 6); g.rotateZ(Math.PI / 2); return g; }
    case 'ring': { const g = new THREE.TorusGeometry(.52, .055, 5, 18); g.rotateX(Math.PI / 2); return g; }
    case 'vine': { const g = new THREE.CylinderGeometry(.06, .16, 1, 5); g.translate(0, -.5, 0); return g; }
    default: { const g = new THREE.DodecahedronGeometry(.52, 0); g.translate(0, .38, 0); return g; }
  }
}

function buildTargetGeo(kind) {
  switch (kind) {
    case 'geode': return new THREE.OctahedronGeometry(.85, 0);
    case 'beacon': return new THREE.ConeGeometry(.62, 1.85, 6);
    case 'pod': return new THREE.SphereGeometry(.75, 8, 6);
    case 'node': return new THREE.IcosahedronGeometry(.78, 1);
    default: return new THREE.CylinderGeometry(.55, .58, 1.45, 8);
  }
}

function makeRoomShell() {
  // Inverted open chamber shell: walls + dome roof (vertex colors painted per layer in-place)
  shellGeo = new THREE.CylinderGeometry(1, 1.02, 1, 20, 4, true);
  shellGeo.translate(0, .5, 0);
  const count = shellGeo.attributes.position.count;
  shellGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  shellMat = new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.BackSide, transparent: true, opacity: .78, depthWrite: false, fog: false,
  });
  shellMesh = new THREE.Mesh(shellGeo, shellMat);
  shellMesh.frustumCulled = false;
  shellMesh.renderOrder = 0;
  root.add(shellMesh);

  floorMat = new THREE.MeshBasicMaterial({
    color: '#221414', transparent: true, opacity: .55, depthWrite: false, side: THREE.DoubleSide,
  });
  floorMesh = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), floorMat);
  floorMesh.position.y = .06;
  floorMesh.frustumCulled = false;
  root.add(floorMesh);

  floorRing = new THREE.Mesh(
    new THREE.RingGeometry(.84, .96, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ff6644', transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  floorRing.position.y = .12;
  floorRing.frustumCulled = false;
  root.add(floorRing);

  ceilRing = new THREE.Mesh(
    new THREE.TorusGeometry(.72, .022, 6, 32).rotateX(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: '#ffaa55', transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  ceilRing.frustumCulled = false;
  root.add(ceilRing);

  // Layer 10 pulsing crimson hazard rings on the chamber floor
  hazRings = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(.92, 1.0, 40).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: i === 1 ? '#ff8a1e' : '#ff1e1e', transparent: true, opacity: .65, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    m.position.y = .16 + i * .03;
    m.visible = false;
    m.frustumCulled = false;
    root.add(m);
    hazRings.push(m);
  }
}

function makePropPool() {
  propMat = new THREE.MeshLambertMaterial({ color: '#886655', emissive: '#220a0a', emissiveIntensity: .35 });
  propGlowMat = new THREE.MeshBasicMaterial({ color: '#ffaa44', transparent: true, opacity: .72, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const kit of PROP_KITS) {
    const mesh = new THREE.InstancedMesh(buildPropGeo(kit), propMat, MAX_PROPS);
    mesh.count = 0;
    mesh.visible = false;
    mesh.frustumCulled = false;
    root.add(mesh);
    propMeshes[kit] = mesh;
  }
  propGlowMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(.22, 0), propGlowMat, MAX_PROPS);
  propGlowMesh.count = 0;
  propGlowMesh.visible = false;
  propGlowMesh.frustumCulled = false;
  root.add(propGlowMesh);
}

function makeMonsterPool() {
  const bodyGeo = new THREE.IcosahedronGeometry(.62, 0);
  const headGeo = new THREE.DodecahedronGeometry(.36, 0);
  const limbGeo = new THREE.BoxGeometry(.18, .9, .18);
  const eyeGeo = new THREE.SphereGeometry(.11, 6, 4);
  monBodyMat = new THREE.MeshLambertMaterial({ color: '#ff5555', emissive: '#440808', emissiveIntensity: .5 });
  monEyeMat = new THREE.MeshBasicMaterial({ color: '#fff3a0' });

  monPool = [];
  for (let i = 0; i < MAX_MONSTERS; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(bodyGeo, monBodyMat); body.position.y = 1.05; g.add(body);
    const head = new THREE.Mesh(headGeo, monBodyMat); head.position.set(0, 1.68, .28); g.add(head);
    const eyeL = new THREE.Mesh(eyeGeo, monEyeMat); eyeL.position.set(-.15, 1.72, .56); g.add(eyeL);
    const eyeR = new THREE.Mesh(eyeGeo, monEyeMat); eyeR.position.set(.15, 1.72, .56); g.add(eyeR);
    const legL = new THREE.Mesh(limbGeo, monBodyMat); legL.position.set(-.45, .58, 0); g.add(legL);
    const legR = new THREE.Mesh(limbGeo, monBodyMat); legR.position.set(.45, .58, 0); g.add(legR);
    const wingL = new THREE.Mesh(limbGeo, monBodyMat); wingL.position.set(-.65, 1.25, -.1); wingL.rotation.z = 1.1; wingL.scale.set(1.2, 1.1, .6); g.add(wingL);
    const wingR = new THREE.Mesh(limbGeo, monBodyMat); wingR.position.set(.65, 1.25, -.1); wingR.rotation.z = -1.1; wingR.scale.set(1.2, 1.1, .6); g.add(wingR);
    g.visible = false;
    g.traverse(o => { o.frustumCulled = false; });
    root.add(g);
    monPool.push({
      room: true, kind: 'monster', idx: i, g, body, legL, legR, wingL, wingR,
      alive: false, hp: 3, maxHp: 3, gems: 4, scale: 1,
      angle: 0, speed: .4, orbitR: 12, baseY: 0, bobAmp: .4, bobFreq: 2, phase: 0,
      lx: 0, ly: 0, lz: 0, hitT: 0,
      p: new V(), r: 1.5,
    });
  }
}

function makeTargetPool() {
  targetPool = [];
  const geos = {};
  for (const k of TARGET_KINDS) {
    geos[k] = buildTargetGeo(k);
    targetMats[k] = new THREE.MeshBasicMaterial({ color: '#ffce54' });
  }
  const ringGeo = new THREE.TorusGeometry(1.12, .06, 5, 16);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .65, blending: THREE.AdditiveBlending, depthWrite: false });
  for (let i = 0; i < MAX_SHOOTABLES; i++) {
    const g = new THREE.Group();
    const meshes = {};
    for (const k of TARGET_KINDS) {
      const m = new THREE.Mesh(geos[k], targetMats[k]);
      m.visible = false; m.frustumCulled = false;
      g.add(m); meshes[k] = m;
    }
    const halo = new THREE.Mesh(ringGeo, ringMat);
    halo.frustumCulled = false;
    g.add(halo);
    g.visible = false;
    root.add(g);
    targetPool.push({
      room: true, kind: 'shootable', idx: i, g, meshes, halo, activeKind: 'geode',
      alive: false, hp: 1, gems: 5, lx: 0, ly: 0, lz: 0, phase: 0,
      p: new V(), r: 1.8,
    });
  }
}

function makeWeatherPool() {
  wxGeo = new THREE.BufferGeometry();
  wxPos = new Float32Array(WX_COUNT * 3);
  wxVel = new Float32Array(WX_COUNT * 3);
  wxPhase = new Float32Array(WX_COUNT);
  for (let i = 0; i < WX_COUNT; i++) {
    wxPos[i * 3] = (R() - .5) * 2;
    wxPos[i * 3 + 1] = R();
    wxPos[i * 3 + 2] = (R() - .5) * 2;
    wxPhase[i] = R() * TAU;
  }
  wxGeo.setAttribute('position', new THREE.BufferAttribute(wxPos, 3));
  wxMat = new THREE.PointsMaterial({
    color: '#ffffff', size: .55, transparent: true, opacity: .75,
    depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
  });
  wxPoints = new THREE.Points(wxGeo, wxMat);
  wxPoints.frustumCulled = false;
  wxPoints.visible = false;
  root.add(wxPoints);
}

// Lazily build the GIANT glowing nuke centerpiece reusing riprocket.js
function ensureNuke() {
  if (nukeState) return nukeState;
  const grp = new THREE.Group();
  const rk = makeRocket();
  // Rotate so nose points straight up (+Y) above the glowing pedestal rings
  rk.rotation.x = Math.PI / 2;
  const len = 36;
  rk.scale.setScalar(len);
  grp.add(rk);

  const outer = new THREE.Mesh(
    new THREE.SphereGeometry(12.5, 18, 12),
    new THREE.MeshBasicMaterial({ color: '#ff1e1e', transparent: true, opacity: .22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  const inner = new THREE.Mesh(
    new THREE.SphereGeometry(7.2, 16, 10),
    new THREE.MeshBasicMaterial({ color: '#ffae2b', transparent: true, opacity: .32, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  outer.frustumCulled = inner.frustumCulled = false;
  grp.add(outer, inner);

  const rings = [];
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(11 + i * 4.6, .48, 6, 48),
      new THREE.MeshBasicMaterial({ color: i === 1 ? '#ffae2b' : '#ff1e1e', transparent: true, opacity: .78 - i * .15, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    ring.rotation.set(i * .85 + .35, i * .6, i * .45);
    ring.frustumCulled = false;
    grp.add(ring);
    rings.push(ring);
  }
  grp.position.y = 19;
  grp.visible = false;
  root.add(grp);
  nukeState = { group: grp, rocket: rk, outer, inner, rings };
  RM.nukeGroup = grp;
  return nukeState;
}

function paintShell(layer) {
  const pos = shellGeo.attributes.position, col = shellGeo.attributes.color;
  _c1.set(layer.rock || '#261818');
  _c2.set(layer.rock2 || '#180d0d');
  _c3.set(layer.vein || '#ff5522');
  if (layer.nuke) { _c1.lerp(_crimsonFog, .65); _c2.lerp(_crimson, .32); _c3.copy(_crimson); }
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const band = Math.sin(pos.getX(i) * 5 + y * 9) * .5 + .5;
    const r = THREE.MathUtils.lerp(_c2.r, _c1.r, y) + _c3.r * band * (layer.nuke ? .26 : .12);
    const g = THREE.MathUtils.lerp(_c2.g, _c1.g, y) + _c3.g * band * (layer.nuke ? .12 : .12);
    const b = THREE.MathUtils.lerp(_c2.b, _c1.b, y) + _c3.b * band * (layer.nuke ? .1 : .12);
    col.setXYZ(i, clamp(r, 0, 1), clamp(g, 0, 1), clamp(b, 0, 1));
  }
  col.needsUpdate = true;
}

function configureWeather(layer) {
  const w = layer.weather || 'none';
  if (w === 'none') { wxPoints.visible = false; return; }
  wxPoints.visible = true;
  const col = layer.nuke ? '#ff3a2a' : (layer.light || layer.vein || '#ffffff');
  wxMat.color.set(col);
  wxMat.size = w === 'snow' || w === 'spores' ? .75 : w === 'rain' ? .42 : w === 'static' ? .9 : .58;
  wxMat.opacity = w === 'dust' ? .42 : w === 'static' ? .85 : .72;
  const pr = rng(hashStr(bodyKey + ':wx:' + layer.idx));
  for (let i = 0; i < WX_COUNT; i++) {
    const a = pr() * TAU, rad = Math.sqrt(pr()) * roomR * .9;
    wxPos[i * 3] = Math.cos(a) * rad;
    wxPos[i * 3 + 1] = pr() * roomH;
    wxPos[i * 3 + 2] = Math.sin(a) * rad;
    wxPhase[i] = pr() * TAU;
    if (w === 'rain') { wxVel[i * 3] = 0; wxVel[i * 3 + 1] = -22 - pr() * 10; wxVel[i * 3 + 2] = 0; }
    else if (w === 'snow') { wxVel[i * 3] = (pr() - .5) * 1.4; wxVel[i * 3 + 1] = -2.2 - pr() * 1.5; wxVel[i * 3 + 2] = (pr() - .5) * 1.4; }
    else if (w === 'embers' || w === 'sparks') { wxVel[i * 3] = (pr() - .5) * 3; wxVel[i * 3 + 1] = 4 + pr() * 7; wxVel[i * 3 + 2] = (pr() - .5) * 3; }
    else if (w === 'ash') { wxVel[i * 3] = (pr() - .5) * 2.5; wxVel[i * 3 + 1] = -1.2 - pr() * 1.2; wxVel[i * 3 + 2] = (pr() - .5) * 2.5; }
    else if (w === 'spores') { wxVel[i * 3] = (pr() - .5) * 1.2; wxVel[i * 3 + 1] = (pr() - .5) * .9; wxVel[i * 3 + 2] = (pr() - .5) * 1.2; }
    else if (w === 'rings') { wxVel[i * 3] = .35 + pr() * .5; wxVel[i * 3 + 1] = (pr() - .5) * .4; wxVel[i * 3 + 2] = rad; }
    else { wxVel[i * 3] = 1.6 + pr() * 1.4; wxVel[i * 3 + 1] = (pr() - .5) * .8; wxVel[i * 3 + 2] = (pr() - .5) * 1.4; }
  }
  wxGeo.attributes.position.needsUpdate = true;
}

function buildLayerRoom(key, idx) {
  const list = layersFor(key);
  const layer = list[clamp(idx | 0, 0, list.length - 1)];
  if (!layer) return null;
  bodyKey = key;
  RM.layerIdx = layer.idx;
  RM.layer = layer;
  roomR = clamp(32 + (layer.tall || 40) * .42, 36, 88);
  roomH = clamp((layer.tall || 40) * .72, 24, 82);

  // Scale chamber shell & rings
  shellMesh.scale.set(roomR, roomH, roomR);
  paintShell(layer);
  floorMesh.scale.set(roomR, 1, roomR);
  floorMat.color.set(layer.nuke ? '#3a0408' : (layer.rock2 || layer.rock || '#201515'));
  floorRing.scale.set(roomR * .92, 1, roomR * .92);
  floorRing.material.color.set(layer.nuke ? '#ff1e1e' : (layer.light || layer.vein || '#ffaa55'));
  ceilRing.scale.set(roomR * .78, 1, roomR * .78);
  ceilRing.position.y = roomH * .88;
  ceilRing.material.color.set(layer.nuke ? '#ff2424' : (layer.vein || layer.light || '#ffaa55'));

  for (let i = 0; i < hazRings.length; i++) {
    hazRings[i].visible = !!layer.nuke;
    if (layer.nuke) {
      const s = 14 + i * 9;
      hazRings[i].scale.set(s, 1, s);
    }
  }

  // Props: hide all kits, enable active kit with instanced scatter
  for (const k of PROP_KITS) { propMeshes[k].visible = false; propMeshes[k].count = 0; }
  const ps = layer.props || { kit: 'pillar', count: 12, color: '#665544', glow: 0 };
  const kit = PROP_KITS.includes(ps.kit) ? ps.kit : 'pillar';
  const pm = propMeshes[kit];
  const nProps = clamp(ps.count | 0, 8, MAX_PROPS);
  pm.count = nProps;
  pm.visible = true;
  propMat.color.set(ps.color || layer.rock || '#665544');
  propMat.emissive.set(layer.nuke ? '#ff1414' : (layer.vein || '#220a0a'));
  propMat.emissiveIntensity = layer.nuke ? .65 : clamp((ps.glow || 0) * .55, .12, .9);
  propGlowMat.color.set(layer.nuke ? '#ff2a1e' : (layer.light || layer.vein || '#ffaa44'));
  propGlowMesh.count = nProps;
  propGlowMesh.visible = (ps.glow || 0) > .15 || !!layer.nuke;

  const pr = rng(hashStr(key + ':props:' + layer.idx));
  const minR = layer.nuke ? 21 : 12;
  for (let i = 0; i < nProps; i++) {
    const a = (i / nProps) * TAU + (pr() - .5) * .28;
    const rad = minR + pr() * Math.max(4, roomR * .84 - minR);
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
    const s = 2.6 + pr() * 5.2;
    let y = 0, sy = s * (1.2 + pr() * 1.4);
    if (kit === 'vine') { y = roomH; sy = 7 + pr() * Math.min(18, roomH * .45); }
    else if (kit === 'orb') { y = 4 + pr() * (roomH * .55); sy = s * .75; }
    else if (kit === 'ring') { y = 5 + pr() * (roomH * .48); sy = s * .9; }
    else if (kit === 'arch') { sy = s * 1.3; }
    else if (kit === 'pipe') { y = 2.5 + pr() * 12; sy = s * .7; }
    _q1.setFromAxisAngle(_yAxis, a + pr() * Math.PI);
    _v1.set(x, y, z);
    _v2.set(s * .85, sy, s * .85);
    _m4.compose(_v1, _q1, _v2);
    pm.setMatrixAt(i, _m4);

    // Accent glow gem/cap aligned to prop
    const gy = kit === 'vine' ? y - sy * .85 : kit === 'orb' || kit === 'ring' ? y : y + sy * .82;
    _v1.set(x, gy, z);
    _v2.setScalar(.8 + pr() * 1.2);
    _m4.compose(_v1, _q1, _v2);
    propGlowMesh.setMatrixAt(i, _m4);
  }
  pm.instanceMatrix.needsUpdate = true;
  propGlowMesh.instanceMatrix.needsUpdate = true;

  // Monsters pool
  RM.monsters.length = 0;
  const ms = layer.monsters || { count: 0, color: '#ff5555', scale: 1 };
  const nMon = clamp(ms.count | 0, 0, MAX_MONSTERS);
  monBodyMat.color.set(ms.color || '#ff5555');
  monBodyMat.emissive.set(layer.nuke ? '#ff1818' : (ms.color || '#440808'));
  monBodyMat.emissiveIntensity = layer.nuke ? .65 : .38;
  monEyeMat.color.set(layer.nuke ? '#ffdd55' : (layer.light || '#fff3a0'));
  const mr = rng(hashStr(key + ':mon:' + layer.idx));
  for (let i = 0; i < MAX_MONSTERS; i++) {
    const m = monPool[i];
    if (i < nMon) {
      m.alive = true;
      m.scale = clamp((ms.scale || 1) * (.82 + mr() * .45), .7, 3.6);
      m.maxHp = 2 + Math.floor(layer.idx * .45);
      m.hp = m.maxHp;
      m.gems = 3 + layer.idx * 2;
      m.angle = (i / Math.max(1, nMon)) * TAU + mr() * .4;
      m.speed = (.28 + mr() * .35) * (mr() < .5 ? 1 : -1) * (1 + layer.idx * .06);
      m.orbitR = (layer.nuke ? 19 : 11) + mr() * Math.max(5, roomR * .58 - (layer.nuke ? 19 : 11));
      m.baseY = mr() < .3 ? 2.5 + mr() * 6 : .0;
      m.bobAmp = m.baseY > 0 ? 1.1 : .2;
      m.bobFreq = 1.6 + mr() * 1.8;
      m.phase = mr() * TAU;
      m.hitT = 0;
      m.r = 1.45 * m.scale;
      m.g.scale.setScalar(m.scale);
      m.g.visible = true;
      RM.monsters.push(m);
    } else {
      m.alive = false;
      m.g.visible = false;
    }
  }

  // Shootables pool
  RM.shootables.length = 0;
  const ss = layer.shootables || { count: 0, kind: 'geode', color: '#ffce54', gems: 5 };
  const nShot = clamp(ss.count | 0, 0, MAX_SHOOTABLES);
  const tKind = TARGET_KINDS.includes(ss.kind) ? ss.kind : 'geode';
  targetMats[tKind].color.set(ss.color || '#ffce54');
  const sr = rng(hashStr(key + ':shot:' + layer.idx));
  for (let i = 0; i < MAX_SHOOTABLES; i++) {
    const t = targetPool[i];
    if (i < nShot) {
      t.alive = true;
      t.activeKind = tKind;
      t.hp = 1;
      t.gems = Math.max(2, ss.gems || (4 + layer.idx * 2));
      const a = (i / Math.max(1, nShot)) * TAU + sr() * .4;
      const rad = (layer.nuke ? 17 : 9) + sr() * Math.max(4, roomR * .58 - (layer.nuke ? 17 : 9));
      t.lx = Math.cos(a) * rad;
      t.ly = 1.4 + sr() * 4.2;
      t.lz = Math.sin(a) * rad;
      t.phase = sr() * TAU;
      t.r = 2.0;
      for (const k of TARGET_KINDS) t.meshes[k].visible = k === tKind;
      t.g.position.set(t.lx, t.ly, t.lz);
      t.g.visible = true;
      RM.shootables.push(t);
    } else {
      t.alive = false;
      t.g.visible = false;
    }
  }

  configureWeather(layer);

  // Layer 10 (center) activates the giant glowing nuke centerpiece!
  if (layer.nuke || nukeForced) {
    ensureNuke().group.visible = true;
  } else if (nukeState) {
    nukeState.group.visible = false;
  }

  return layer;
}

function awardAndBurst(target, isKill) {
  const n = isKill ? target.gems : 0;
  if (n > 0) {
    if (typeof WD.shootLoot === 'function') WD.shootLoot(n);
    else WD.loot(n);
  }
  const col = target.kind === 'monster' ? (RM.layer?.monsters?.color || '#ff5555') : (RM.layer?.shootables?.color || '#ffce54');
  _c1.set(col);
  const rgb = [_c1.r, _c1.g, _c1.b];
  const count = isKill ? 24 : 8;
  for (let i = 0; i < count; i++) {
    _v2.set((R() - .5) * .014, (R() - .2) * .014, (R() - .5) * .014);
    _v1.copy(target.p).addScaledVector(_v2, .35);
    M.emit(_v1, _v2, .35 + R() * .45, (.45 + R() * .55) * (isKill ? 1.3 : .8), rgb, .95);
  }
  if (isKill) {
    target.alive = false;
    target.g.visible = false;
    snd.play?.(target.kind === 'monster' ? 'h_splat' : 'bd_explode1', .65, .95 + R() * .25);
    S.shake = Math.max(S.shake || 0, target.kind === 'monster' ? .8 : 1.1);
    // Shootable targets also grant a brief speed/surge boost & cooling!
    if (target.kind === 'shootable') {
      FL.FL.rush = Math.max(FL.FL.rush, 4.0);
      FL.FL.surge = Math.min(1, FL.FL.surge + .18);
      FL.FL.heat = Math.max(0, FL.FL.heat - .35);
      BW.note?.(`+${n}◆ BOOST`, 1.4);
    } else {
      BW.note?.(`+${n}◆`, 1.1);
    }
  } else {
    target.hitT = .14;
    snd.play?.('clang', .35, 1.35 + R() * .3);
  }
}

function damageTarget(target, dmg = 1) {
  if (!target?.alive) return false;
  target.hp -= Math.max(1, dmg);
  const killed = target.hp <= 0;
  awardAndBurst(target, killed);
  return true;
}

// Public ray hit helper: origin (body km), dir (unit vec), maxDist (metres)
export function hitRay(origin, dir, maxDist = 180) {
  if (!RM.roomOpen) return null;
  let best = null, bestT = maxDist;
  const check = t => {
    if (!t.alive) return;
    _v1.copy(t.p).sub(origin).multiplyScalar(1000); // metres from origin
    const proj = _v1.dot(dir);
    if (proj < 0 || proj > bestT) return;
    const d2 = _v1.lengthSq() - proj * proj;
    const r = t.r || 1.6;
    if (d2 <= r * r && proj < bestT) { bestT = proj; best = t; }
  };
  for (let i = 0; i < RM.monsters.length; i++) check(RM.monsters[i]);
  for (let i = 0; i < RM.shootables.length; i++) check(RM.shootables[i]);
  if (!best) return null;
  const killed = best.hp - 1 <= 0;
  damageTarget(best, 1);
  return { kind: best.kind, dist: bestT, killed, gems: killed ? best.gems : 0 };
}

function applyRoomTint(layer, dt) {
  if (!layer) return;
  const k = 1 - Math.exp(-dt * 3.5);
  const D = DG.D.dark;
  _c1.set(layer.nuke ? '#3a0408' : (layer.fog || '#0a0810'));
  _c2.set(layer.nuke ? '#ff1e1e' : (layer.light || layer.vein || '#ffaa44'));
  _c3.set(layer.nuke ? '#ff2424' : (layer.amb || '#221418'));

  if (D) {
    D.col[0] += (_c1.r * (layer.nuke ? .32 : .18) - D.col[0]) * k;
    D.col[1] += (_c1.g * (layer.nuke ? .08 : .18) - D.col[1]) * k;
    D.col[2] += (_c1.b * (layer.nuke ? .08 : .18) - D.col[2]) * k;
    D.ringC[0] += (_c2.r - D.ringC[0]) * k;
    D.ringC[1] += (_c2.g - D.ringC[1]) * k;
    D.ringC[2] += (_c2.b - D.ringC[2]) * k;
    D.ring = Math.max(D.ring || 0, layer.nuke ? .22 : .11);
    D.fog = Math.max(D.fog || 0, (layer.fogD || .006) * .45);
  }
  if (world?.amb) {
    if (!ambTinted) {
      ambSaved = { c: world.amb.color.clone(), i: world.amb.intensity };
      ambTinted = true;
    }
    world.amb.color.lerp(_c3, clamp(dt * 3, 0, .5));
    world.amb.intensity = Math.max(world.amb.intensity, layer.nuke ? .52 : .34);
  }
}

function restoreTint() {
  if (ambTinted && ambSaved && world?.amb) {
    world.amb.color.copy(ambSaved.c);
    world.amb.intensity = ambSaved.i;
  }
  ambTinted = false;
}

function closeRoom() {
  RM.roomOpen = false;
  manualLayer = -1;
  nukeForced = false;
  if (root) root.visible = false;
  if (nukeState) nukeState.group.visible = false;
  restoreTint();
}

export function enterLayer(idx) {
  if (!root) return null;
  const key = S.F.b?.key || 'earth';
  const clamped = clamp(idx | 0, 0, 9);
  manualLayer = clamped;
  const pos = S.man?.pos || M.camF;
  if (pos) setAnchor(pos);
  const layer = buildLayerRoom(key, clamped);
  if (!layer) return null;
  RM.roomOpen = true;
  root.visible = true;
  syncTargetWorldPos();
  if (nukeForced || layer.nuke) ensureNuke().group.visible = true;
  BW.note?.(`L${clamped + 1} · ${layer.name.toUpperCase()}`, 2.6);
  hud?.toast?.(`L${clamped + 1} · ${layer.name}`, layer.nuke ? 'CRITICAL CORE ZONE' : '', layer.nuke ? 'bad' : '');
  FL.FL.onLayerEnter?.(clamped, layer);
  return layer;
}

export function showNuke(on = true) {
  nukeForced = !!on;
  if (!root) return null;
  const nk = ensureNuke();
  nk.group.visible = nukeForced || !!RM.layer?.nuke;
  if (nukeForced && !RM.roomOpen) {
    if (!hasAnchor && (S.man?.pos || M.camF)) setAnchor(S.man?.pos || M.camF);
    root.visible = true;
  }
  return nk.group;
}

function syncTargetWorldPos() {
  if (!hasAnchor) return;
  for (let i = 0; i < RM.monsters.length; i++) {
    const m = RM.monsters[i];
    if (!m.alive) continue;
    localToBody(m.lx, m.ly + 1.0 * m.scale, m.lz, m.p);
  }
  for (let i = 0; i < RM.shootables.length; i++) {
    const t = RM.shootables[i];
    if (!t.alive) continue;
    localToBody(t.lx, t.ly, t.lz, t.p);
  }
}

export function init(h, w) {
  hud = h;
  world = w;
  root = new THREE.Group();
  root.visible = false;
  root.frustumCulled = false;
  w.scene.add(root);
  w.hide.push(root);

  makeRoomShell();
  makePropPool();
  makeMonsterPool();
  makeTargetPool();
  makeWeatherPool();

  // Hook into existing gun target ray/blast system so ANY weapon damages room monsters & shootables
  const prevDrones = mpx.drones, prevDhit = mpx.dhit;
  mpx.drones = () => {
    const d = prevDrones ? prevDrones() : [];
    if (!RM.roomOpen) return d;
    let out = null;
    for (let i = 0; i < RM.monsters.length; i++) {
      const m = RM.monsters[i];
      if (m.alive) (out ||= d.slice()).push(m);
    }
    for (let i = 0; i < RM.shootables.length; i++) {
      const t = RM.shootables[i];
      if (t.alive) (out ||= d.slice()).push(t);
    }
    return out || d;
  };
  mpx.dhit = (o, w2, n) => {
    if (o?.room) { damageTarget(o, Math.max(1, n || 1)); return; }
    return prevDhit?.(o, w2, n);
  };
}

export function update(dt) {
  if (!root) return;
  clock += dt;
  const b = S.F.b;
  if (!b || !S.F.rot) { if (RM.roomOpen || root.visible) closeRoom(); lastAutoIdx = -1; return; }
  if (b.key !== bodyKey && bodyKey) {
    lastAutoIdx = -1;
    if (manualLayer < 0) closeRoom();
  }

  const under = S.under || 0;
  const frac = FL.depthFrac(under);
  const autoIdx = clamp(Math.floor(frac * 10), 0, 9);

  // Automatic 10% layer room transitions while drilling/exploring underground
  if (manualLayer >= 0) {
    if (hasAnchor && S.man?.pos) {
      const distM = S.man.pos.distanceTo(_anchor) * 1000;
      if (distM > roomR * 2.2) { manualLayer = -1; }
    }
  }
  if (manualLayer < 0) {
    if (under > 8) {
      if (autoIdx !== lastAutoIdx || !RM.roomOpen || b.key !== bodyKey) {
        lastAutoIdx = autoIdx;
        if (S.man?.pos) setAnchor(S.man.pos);
        const layer = buildLayerRoom(b.key, autoIdx);
        RM.roomOpen = true;
        root.visible = true;
        syncTargetWorldPos();
        if (layer) {
          BW.note?.(`L${autoIdx + 1} · ${layer.name.toUpperCase()}`, 2.4);
          FL.FL.onLayerEnter?.(autoIdx, layer);
        }
      }
    } else if (RM.roomOpen && !nukeForced) {
      lastAutoIdx = -1;
      closeRoom();
      return;
    } else if (!nukeForced) {
      return;
    }
  }

  if (!hasAnchor) setAnchor(S.man?.pos || M.camF);
  root.visible = RM.roomOpen || nukeForced;
  if (!root.visible) return;

  // Place room root relative to floating camera origin (M.camF) in metres
  _v1.copy(_anchor).sub(M.camF);
  toW(_v1, root.position).multiplyScalar(1000);
  root.quaternion.copy(b.q).multiply(_roomQ);

  const layer = RM.layer;
  if (layer && RM.roomOpen) applyRoomTint(layer, dt);

  // Pulse floor/ceiling glow rings & Layer 10 hazard rings
  if (layer) {
    const pulse = .5 + .5 * Math.sin(clock * (layer.nuke ? 4.4 : 2.1));
    floorRing.material.opacity = (layer.nuke ? .52 : .34) + pulse * .25;
    ceilRing.material.opacity = (layer.nuke ? .45 : .28) + pulse * .2;
    if (layer.nuke) {
      for (let i = 0; i < hazRings.length; i++) {
        const w = .5 + .5 * Math.sin(clock * 4.5 - i * 1.1);
        hazRings[i].material.opacity = .35 + w * .5;
        const sc = 13 + i * 8.5 + w * 1.2;
        hazRings[i].scale.set(sc, 1, sc);
      }
    }
  }

  // Animate pooled monsters
  for (let i = 0; i < RM.monsters.length; i++) {
    const m = RM.monsters[i];
    if (!m.alive) continue;
    m.angle += m.speed * dt;
    m.lx = Math.cos(m.angle) * m.orbitR;
    m.lz = Math.sin(m.angle) * m.orbitR;
    m.ly = m.baseY + Math.sin(clock * m.bobFreq + m.phase) * m.bobAmp;
    m.g.position.set(m.lx, m.ly, m.lz);
    m.g.rotation.y = -m.angle + (m.speed >= 0 ? Math.PI : 0);
    const step = Math.sin(clock * (5.5 + i * .2) + m.phase);
    m.legL.rotation.x = step * .55;
    m.legR.rotation.x = -step * .55;
    m.wingL.rotation.z = 1.05 + step * .4;
    m.wingR.rotation.z = -1.05 - step * .4;
    if (m.hitT > 0) {
      m.hitT -= dt;
      m.g.scale.setScalar(m.scale * (1 + m.hitT * 1.1));
    } else {
      m.g.scale.setScalar(m.scale);
    }
    localToBody(m.lx, m.ly + 1.0 * m.scale, m.lz, m.p);
  }

  // Animate pooled shootables
  for (let i = 0; i < RM.shootables.length; i++) {
    const t = RM.shootables[i];
    if (!t.alive) continue;
    t.g.rotation.y += dt * 1.4;
    const by = t.ly + Math.sin(clock * 2.4 + t.phase) * .45;
    t.g.position.set(t.lx, by, t.lz);
    t.halo.rotation.x = clock * 2.2 + t.phase;
    t.halo.rotation.y = clock * 1.6;
    localToBody(t.lx, by, t.lz, t.p);
  }

  // Update single pooled weather buffer in-place
  if (wxPoints.visible && layer) {
    const w = layer.weather;
    const half = roomR * .92;
    for (let i = 0; i < WX_COUNT; i++) {
      const ix = i * 3;
      if (w === 'rings') {
        const a = clock * wxVel[ix] + wxPhase[i], rad = wxVel[ix + 2];
        wxPos[ix] = Math.cos(a) * rad;
        wxPos[ix + 2] = Math.sin(a) * rad;
        wxPos[ix + 1] = (wxPos[ix + 1] + wxVel[ix + 1] * dt + roomH) % roomH;
      } else if (w === 'static') {
        if (R() < dt * 8) {
          wxPos[ix] = (R() - .5) * half * 2;
          wxPos[ix + 1] = R() * roomH;
          wxPos[ix + 2] = (R() - .5) * half * 2;
        }
      } else {
        wxPos[ix] += wxVel[ix] * dt + (w === 'snow' || w === 'spores' ? Math.sin(clock * 1.5 + wxPhase[i]) * .8 * dt : 0);
        wxPos[ix + 1] += wxVel[ix + 1] * dt;
        wxPos[ix + 2] += wxVel[ix + 2] * dt;
        if (wxPos[ix + 1] < 0) wxPos[ix + 1] += roomH;
        else if (wxPos[ix + 1] > roomH) wxPos[ix + 1] -= roomH;
        if (wxPos[ix] > half) wxPos[ix] = -half;
        else if (wxPos[ix] < -half) wxPos[ix] = half;
        if (wxPos[ix + 2] > half) wxPos[ix + 2] = -half;
        else if (wxPos[ix + 2] < -half) wxPos[ix + 2] = half;
      }
    }
    wxGeo.attributes.position.needsUpdate = true;
  }

  // Animate giant glowing nuke centerpiece
  if (nukeState?.group.visible) {
    nukeState.group.rotation.y += dt * .42;
    const p = 1 + .15 * Math.sin(clock * 3.8);
    nukeState.outer.scale.setScalar(p);
    nukeState.outer.material.opacity = .18 + .1 * Math.sin(clock * 4.5);
    nukeState.inner.scale.setScalar(1 + .22 * Math.sin(clock * 6 + 1));
    const fl = nukeState.rocket.userData.fl;
    for (let i = 0; i < fl.length; i++) fl[i].material.uniforms.uT.value = clock;
    for (let i = 0; i < nukeState.rings.length; i++) {
      const r = nukeState.rings[i];
      r.rotation.x += dt * (.65 + i * .3) * (i % 2 ? -1 : 1);
      r.rotation.z += dt * (.4 + i * .22);
    }
  }
}
