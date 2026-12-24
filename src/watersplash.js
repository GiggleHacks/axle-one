// watersplash.js - massive nuclear-like ocean impact wave explosion: blinding flash, towering geyser column, mushroom spray crown, concentric wave rings, ballistic water droplets
import * as THREE from 'three';
import { S, low, toW, camF } from './main.js';
import * as snd from './audio.js';

const V = THREE.Vector3, QU = THREE.Quaternion, Y = new V(0, 1, 0);
const R = Math.random, clamp = THREE.MathUtils.clamp, sm = THREE.MathUtils.smoothstep;
const t1 = new V(), t2 = new V();

let world = null, grp = null;
const blasts = [];
const MAX_BLASTS = 3;
const MAX_DROPS = low ? 260 : 620;

const sprayTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.32, 'rgba(218,246,255,0.88)');
  g.addColorStop(0.68, 'rgba(130,210,240,0.34)');
  g.addColorStop(1, 'rgba(80,175,215,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
})();

export function init(w) {
  world = w;
  grp = new THREE.Group();
  grp.renderOrder = 12;
  w.scene.add(grp);
  w.hide?.push(grp);
}

// power: impact speed m/s (e.g. 5 to 600+)
export function trigger(posKm, upDir, power = 120) {
  if (!grp || !world) return null;
  const b = S.F.b;
  if (!b) return null;

  // Dramatic nuclear-scale water explosion even for moderate ocean slams
  const scale = clamp(0.65 + Math.sqrt(Math.max(4, power)) * 0.11, 0.75, 2.8);
  const root = new THREE.Group();
  const up = upDir.clone().normalize();
  const qLocal = new QU().setFromUnitVectors(Y, up);

  // 1. Blinding steam/flash dome
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0xe8fbff,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const flash = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), flashMat);
  flash.scale.setScalar(18 * scale);
  root.add(flash);

  // 2. Towering central vertical water column / geyser plume
  const colGeo = new THREE.CylinderGeometry(0.45, 1.35, 1, 24, 10, true);
  colGeo.translate(0, 0.5, 0);
  const colMat = new THREE.MeshLambertMaterial({
    color: 0xcbeeff,
    emissive: 0x3b7fa0,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const column = new THREE.Mesh(colGeo, colMat);
  root.add(column);

  // Inner bright core jet
  const coreGeo = new THREE.CylinderGeometry(0.24, 0.72, 1, 18, 6, true);
  coreGeo.translate(0, 0.5, 0);
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const core = new THREE.Mesh(coreGeo, coreMat);
  root.add(core);

  // 3. Flaring mushroom spray crown at top of column
  const crownGeo = new THREE.TorusGeometry(1, 0.48, 16, 36);
  crownGeo.rotateX(Math.PI / 2);
  const crownMat = new THREE.MeshLambertMaterial({
    color: 0xeaf8ff,
    emissive: 0x5ca8cc,
    emissiveIntensity: 0.5,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const crown = new THREE.Mesh(crownGeo, crownMat);
  root.add(crown);

  // Wide billowing vapor cap dome
  const capGeo = new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const capMat = new THREE.MeshLambertMaterial({
    color: 0xf4fcff,
    emissive: 0x70bce0,
    emissiveIntensity: 0.42,
    transparent: true,
    opacity: 0.86,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const cap = new THREE.Mesh(capGeo, capMat);
  root.add(cap);

  // 4. Multiple expanding concentric shock/wave foam rings racing outward
  const rings = [];
  for (let i = 0; i < 4; i++) {
    const rGeo = new THREE.RingGeometry(0.76, 1.0, 48);
    rGeo.rotateX(-Math.PI / 2);
    const rMat = new THREE.MeshBasicMaterial({
      color: i === 0 ? 0xffffff : 0xbceeff,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: i === 0 ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    const ring = new THREE.Mesh(rGeo, rMat);
    ring.position.y = 1.2 + i * 0.4;
    root.add(ring);
    rings.push({ m: ring, delay: i * 0.36, speed: (120 + i * 40) * scale, maxR: (420 + i * 190) * scale });
  }

  // 5. Standing wave wall skirt rushing outward
  const wallGeo = new THREE.CylinderGeometry(1.06, 0.94, 1, 44, 1, true);
  wallGeo.translate(0, 0.5, 0);
  const wallMat = new THREE.MeshLambertMaterial({
    color: 0x86d6f5,
    emissive: 0x2f7ea6,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const wall = new THREE.Mesh(wallGeo, wallMat);
  root.add(wall);

  // 6. Ballistic water spray droplets & billowing mist puffs
  const n = MAX_DROPS;
  const dPos = new Float32Array(n * 3);
  const dVel = new Float32Array(n * 3);
  const dLife = new Float32Array(n);
  const dMax = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2;
    const isPlume = i < n * 0.55;
    const r0 = (isPlume ? R() * 20 : 12 + R() * 44) * scale;
    dPos[i * 3] = Math.cos(a) * r0;
    dPos[i * 3 + 1] = 2 + R() * 14 * scale;
    dPos[i * 3 + 2] = Math.sin(a) * r0;
    const outSp = (isPlume ? 18 + R() * 68 : 48 + R() * 145) * scale;
    const upSp = (isPlume ? 65 + R() * 135 : 22 + R() * 68) * scale;
    dVel[i * 3] = Math.cos(a) * outSp;
    dVel[i * 3 + 1] = upSp;
    dVel[i * 3 + 2] = Math.sin(a) * outSp;
    dMax[i] = 3.2 + R() * 6.5;
    dLife[i] = dMax[i];
  }
  const dropGeo = new THREE.BufferGeometry();
  dropGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  const dropMat = new THREE.PointsMaterial({
    map: sprayTex,
    color: 0xe6f8ff,
    size: 26 * scale,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const drops = new THREE.Points(dropGeo, dropMat);
  drops.frustumCulled = false;
  root.add(drops);

  // Local point light flash
  const light = new THREE.PointLight(0xb8ecff, 220 * scale, 1200 * scale, 1.2);
  light.position.set(0, 45 * scale, 0);
  root.add(light);

  grp.add(root);
  const entry = {
    b,
    at: posKm.clone(),
    qLocal,
    root,
    flash,
    column,
    core,
    crown,
    cap,
    rings,
    wall,
    drops,
    dPos,
    dVel,
    dLife,
    dMax,
    light,
    scale,
    age: 0,
    dur: 12.5,
  };
  blasts.push(entry);
  while (blasts.length > MAX_BLASTS) dispose(blasts.shift());

  // Hydro-nuclear audio & screen shake
  S.shake = Math.max(S.shake, clamp(2.2 + scale * 1.1, 2.2, 4.5));
  snd.play('boom_deep1', 1.0, 0.42);
  snd.play('crash_boom', 0.95, 0.58);
  setTimeout(() => snd.play('boom_deep2', 0.9, 0.36), 140);
  setTimeout(() => snd.play('h_splat', 0.95, 0.28), 220);

  return entry;
}

function dispose(e) {
  e.root.removeFromParent();
  e.root.traverse(o => {
    o.geometry?.dispose?.();
    if (Array.isArray(o.material)) o.material.forEach(m => m.dispose?.());
    else o.material?.dispose?.();
  });
}

export function update(dt) {
  if (!blasts.length) return;
  const fq = S.F.rot ? S.F.b?.q : null;
  for (let i = blasts.length - 1; i >= 0; i--) {
    const e = blasts[i];
    e.age += dt;
    if (e.age >= e.dur || e.b !== S.F.b) {
      dispose(e);
      blasts.splice(i, 1);
      continue;
    }

    const t = e.age;
    const s = e.scale;
    const fade = 1 - sm(t, e.dur * 0.55, e.dur);

    // Anchor relative to camera (metres)
    toW(t1.copy(e.at).sub(camF), t2).multiplyScalar(1000);
    e.root.position.copy(t2);
    if (fq) e.root.quaternion.copy(fq).multiply(e.qLocal);
    else e.root.quaternion.copy(e.qLocal);

    // 1. Initial blinding flash
    const fk = 1 - sm(t, 0, 1.1);
    e.flash.visible = fk > 0.01;
    if (e.flash.visible) {
      e.flash.scale.setScalar((18 + t * 210) * s);
      e.flash.material.opacity = fk * 0.92;
    }
    e.light.intensity = 240 * s * fk * fk;

    // 2. Towering central column rising fast and widening as it falls back
    const colH = (22 + 250 * (1 - Math.exp(-t * 1.15)) - Math.max(0, t - 4.2) * 18) * s;
    const colW = (24 + t * 14) * s;
    e.column.scale.set(colW, Math.max(6, colH), colW);
    e.column.material.opacity = 0.92 * fade;

    e.core.scale.set(colW * 0.55, Math.max(6, colH * 1.06), colW * 0.55);
    e.core.material.opacity = 0.8 * Math.max(0, 1 - sm(t, 0.5, 4.8));

    // 3. Mushroom spray crown & vapor cap
    const crownT = sm(t, 0.25, 1.4);
    const crownR = (16 + Math.pow(t, 0.72) * 115) * s;
    const crownY = Math.max(12, colH * 0.9);
    e.crown.visible = crownT > 0.01;
    e.crown.position.y = crownY;
    e.crown.scale.set(crownR, (18 + t * 12) * s, crownR);
    e.crown.material.opacity = 0.88 * fade * crownT;

    e.cap.visible = crownT > 0.01;
    e.cap.position.y = crownY * 0.94;
    e.cap.scale.set(crownR * 1.12, (28 + t * 24) * s, crownR * 1.12);
    e.cap.material.opacity = 0.82 * fade * crownT;

    // 4. Concentric expanding wave / shock rings
    for (const r of e.rings) {
      const rt = t - r.delay;
      if (rt <= 0) { r.m.visible = false; continue; }
      r.m.visible = true;
      const rad = (20 * s) + rt * r.speed;
      const k = 1 - sm(rad, r.maxR * 0.35, r.maxR);
      r.m.scale.setScalar(rad);
      r.m.material.opacity = k * 0.9 * fade;
      if (k <= 0.01) r.m.visible = false;
    }

    // 5. Standing tsunami wall skirt rushing outward
    const wRad = (24 + t * 105) * s;
    const wH = Math.max(1, (38 + 42 * Math.exp(-t * 0.45)) * s * (1 - sm(t, 3.5, 10.5)));
    e.wall.scale.set(wRad, wH, wRad);
    e.wall.material.opacity = 0.76 * (1 - sm(t, 2.5, 10.0));

    // 6. Ballistic water spray droplets
    const g = 30;
    const p = e.dPos, v = e.dVel, L = e.dLife, M = e.dMax;
    for (let j = 0; j < L.length; j++) {
      L[j] -= dt;
      if (L[j] <= 0) {
        p[j * 3 + 1] = -9999;
        continue;
      }
      const k = j * 3;
      v[k] *= 1 - dt * 0.14;
      v[k + 2] *= 1 - dt * 0.14;
      v[k + 1] -= g * dt;
      p[k] += v[k] * dt;
      p[k + 1] += v[k + 1] * dt;
      p[k + 2] += v[k + 2] * dt;
      if (p[k + 1] < 0) { p[k + 1] = 0; v[k + 1] = 0; v[k] *= 0.6; v[k + 2] *= 0.6; }
    }
    e.drops.geometry.attributes.position.needsUpdate = true;
    e.drops.material.opacity = 0.88 * fade;
  }
}

export const count = () => blasts.length;
