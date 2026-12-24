// watersplash.js - massive nuclear-like ocean impact wave explosion with procedural GLSL turbulent foam/steam shaders
import * as THREE from 'three';
import { S, low, toW, camF } from './main.js';
import * as snd from './audio.js';

const V = THREE.Vector3, QU = THREE.Quaternion, Y = new V(0, 1, 0);
const R = Math.random, clamp = THREE.MathUtils.clamp, sm = THREE.MathUtils.smoothstep;
const t1 = new V(), t2 = new V();

let world = null, grp = null;
const blasts = [];
const MAX_BLASTS = 3;
const MAX_DROPS = low ? 340 : 780;

const NOISE = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x), mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; for(int i=0;i<4;i++){ v += a*vn(p); p *= 2.07; a *= .5; } return v; }
`;

const sprayTex = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(220,245,255,0.82)');
  g.addColorStop(0.65, 'rgba(135,205,235,0.22)');
  g.addColorStop(1, 'rgba(80,175,215,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
})();

function makeColumnMat(u) {
  return new THREE.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `${NOISE}
      uniform float uTime;
      varying vec2 vUv; varying vec3 vN; varying float vDisp;
      void main(){
        vUv = uv;
        float flare = 1. + pow(uv.y, 2.2) * .72 + pow(max(0., .35 - uv.y), 2.) * 2.8;
        float n = fbm(vec2(uv.x * 7., uv.y * 5. - uTime * 1.45));
        float billow = (n - .35) * (.28 + .42 * sin(uv.y * 3.14159));
        vec3 p = position;
        p.xz *= max(.15, flare + billow);
        vDisp = n;
        vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `${NOISE}
      uniform float uTime, uFade;
      varying vec2 vUv; varying vec3 vN; varying float vDisp;
      void main(){
        float n1 = fbm(vec2(vUv.x * 9., vUv.y * 7. - uTime * 2.2));
        float n2 = fbm(vec2(vUv.x * 16. + 3.1, vUv.y * 12. - uTime * 3.1));
        float streak = smoothstep(.18, .85, n1 * .65 + n2 * .55);
        float topFade = smoothstep(1.0, 0.72, vUv.y);
        float botFade = smoothstep(0.0, 0.08, vUv.y);
        vec3 deep = vec3(.22, .52, .72);
        vec3 foam = vec3(.90, .97, 1.0);
        vec3 col = mix(deep, foam, streak * (.55 + .45 * vUv.y) + .18 * vDisp);
        float alpha = clamp((.38 + .72 * streak) * topFade * botFade * uFade, 0., .96);
        gl_FragColor = vec4(col, alpha);
      }`,
  });
}

function makeCrownMat(u) {
  return new THREE.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `${NOISE}
      uniform float uTime;
      varying vec2 vUv; varying float vN;
      void main(){
        vUv = uv;
        float n = fbm(vec2(uv.x * 6. + uTime * .25, uv.y * 5. - uTime * .4));
        vec3 p = position + normal * (n - .4) * .48;
        vN = n;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `${NOISE}
      uniform float uTime, uFade, uShow;
      varying vec2 vUv; varying float vN;
      void main(){
        float n = fbm(vec2(vUv.x * 10. - uTime * .35, vUv.y * 8. + uTime * .45));
        float shade = smoothstep(.15, .88, n * .7 + vN * .45);
        vec3 shadow = vec3(.42, .62, .76);
        vec3 bright = vec3(.96, .99, 1.0);
        vec3 col = mix(shadow, bright, shade);
        float edge = smoothstep(0., .22, vUv.y) * smoothstep(1., .65, vUv.y);
        gl_FragColor = vec4(col, clamp((.45 + .55 * shade) * edge * uFade * uShow, 0., .92));
      }`,
  });
}

function makeRingMat(u, delay, speed, maxR) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: u.uTime, uFade: u.uFade, uDelay: { value: delay }, uOp: { value: 1.0 } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `${NOISE}
      uniform float uTime, uFade, uOp;
      varying vec2 vP;
      void main(){
        float r = length(vP);
        float a = atan(vP.y, vP.x);
        float n = fbm(vec2(a * 8., r * 14. - uTime * 2.5));
        float crest = smoothstep(.62, .92, r + (n - .5) * .16) * smoothstep(1.02, .82, r + (n - .5) * .14);
        float wake = smoothstep(.35, .85, r) * (.32 + .68 * n) * (1. - smoothstep(.9, 1.05, r));
        vec3 col = mix(vec3(.45, .78, .95), vec3(.96, .99, 1.0), crest);
        float alpha = clamp((crest * .95 + wake * .55) * uOp * uFade, 0., .94);
        if (alpha < .02) discard;
        gl_FragColor = vec4(col, alpha);
      }`,
  });
}

export function init(w) {
  world = w;
  grp = new THREE.Group();
  grp.renderOrder = 12;
  w.scene.add(grp);
  w.hide?.push(grp);
}

export function trigger(posKm, upDir, power = 120) {
  if (!grp || !world) return null;
  const b = S.F.b;
  if (!b) return null;

  const scale = clamp(0.68 + Math.sqrt(Math.max(4, power)) * 0.11, 0.78, 2.8);
  const root = new THREE.Group();
  const up = upDir.clone().normalize();
  const qLocal = new QU().setFromUnitVectors(Y, up);
  const u = { uTime: { value: 0 }, uFade: { value: 1 }, uShow: { value: 0 } };

  // 1. Blinding hydro-flash dome
  const flash = new THREE.Mesh(
    new THREE.SphereGeometry(1, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshBasicMaterial({ color: 0xeefcff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
  );
  root.add(flash);

  // 2. Turbulent boiling central water column (segmented for vertex billowing!)
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 1.25, 1, 36, 20, true).translate(0, 0.5, 0), makeColumnMat(u));
  root.add(column);

  // Inner bright pressurized water core
  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.58, 1, 20, 8, true).translate(0, 0.5, 0),
    new THREE.MeshBasicMaterial({ color: 0xf4fcff, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false })
  );
  root.add(core);

  // 3. Billowing mushroom spray crown & vapor cap
  const crown = new THREE.Mesh(new THREE.TorusGeometry(1, 0.52, 20, 44).rotateX(Math.PI / 2), makeCrownMat(u));
  root.add(crown);

  const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.62), makeCrownMat(u));
  root.add(cap);

  // 4. Multiple ragged foaming concentric tsunami shockwave rings
  const rings = [];
  for (let i = 0; i < 4; i++) {
    const rMat = makeRingMat(u, i * 0.35, (118 + i * 38) * scale, (440 + i * 210) * scale);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 1.0, 64, 4).rotateX(-Math.PI / 2), rMat);
    ring.position.y = 1.4 + i * 0.5;
    root.add(ring);
    rings.push({ m: ring, delay: i * 0.35, speed: (118 + i * 38) * scale, maxR: (440 + i * 210) * scale });
  }

  // 5. Standing foaming tsunami wave wall
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(1.08, 0.92, 1, 48, 8, true).translate(0, 0.5, 0), makeColumnMat(u));
  root.add(wall);

  // 6. Crisp high-velocity ballistic water spray droplets
  const n = MAX_DROPS;
  const dPos = new Float32Array(n * 3);
  const dVel = new Float32Array(n * 3);
  const dLife = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2;
    const isPlume = i < n * 0.6;
    const r0 = (isPlume ? R() * 18 : 16 + R() * 48) * scale;
    dPos[i * 3] = Math.cos(a) * r0;
    dPos[i * 3 + 1] = 2 + R() * 16 * scale;
    dPos[i * 3 + 2] = Math.sin(a) * r0;
    const outSp = (isPlume ? 24 + R() * 78 : 58 + R() * 165) * scale;
    const upSp = (isPlume ? 80 + R() * 155 : 28 + R() * 78) * scale;
    dVel[i * 3] = Math.cos(a) * outSp;
    dVel[i * 3 + 1] = upSp;
    dVel[i * 3 + 2] = Math.sin(a) * outSp;
    dLife[i] = 2.8 + R() * 6.2;
  }
  const dropGeo = new THREE.BufferGeometry();
  dropGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  const dropMat = new THREE.PointsMaterial({
    map: sprayTex,
    color: 0xeaf9ff,
    size: 7.5 * scale,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
  });
  const drops = new THREE.Points(dropGeo, dropMat);
  drops.frustumCulled = false;
  root.add(drops);

  const light = new THREE.PointLight(0xc2f0ff, 190 * scale, 1200 * scale, 1.2);
  light.position.set(0, 45 * scale, 0);
  root.add(light);

  grp.add(root);
  const entry = { b, at: posKm.clone(), qLocal, root, u, flash, column, core, crown, cap, rings, wall, drops, dPos, dVel, dLife, light, scale, age: 0, dur: 12.5 };
  blasts.push(entry);
  while (blasts.length > MAX_BLASTS) dispose(blasts.shift());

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
    if (e.age >= e.dur || e.b !== S.F.b) { dispose(e); blasts.splice(i, 1); continue; }

    const t = e.age, s = e.scale, fade = 1 - sm(t, e.dur * 0.55, e.dur);
    e.u.uTime.value = t;
    e.u.uFade.value = fade;

    toW(t1.copy(e.at).sub(camF), t2).multiplyScalar(1000);
    e.root.position.copy(t2);
    if (fq) e.root.quaternion.copy(fq).multiply(e.qLocal);
    else e.root.quaternion.copy(e.qLocal);

    const fk = 1 - sm(t, 0, 0.95);
    e.flash.visible = fk > 0.01;
    if (e.flash.visible) {
      e.flash.scale.setScalar((18 + t * 220) * s);
      e.flash.material.opacity = fk * 0.85;
    }
    e.light.intensity = 210 * s * fk * fk;

    const colH = (24 + 260 * (1 - Math.exp(-t * 1.15)) - Math.max(0, t - 4.2) * 18) * s;
    const colW = (24 + t * 14) * s;
    e.column.scale.set(colW, Math.max(6, colH), colW);

    e.core.scale.set(colW * 0.5, Math.max(6, colH * 1.04), colW * 0.5);
    e.core.material.opacity = 0.65 * Math.max(0, 1 - sm(t, 0.4, 4.4));

    const crownT = sm(t, 0.22, 1.25);
    e.u.uShow.value = crownT;
    const crownR = (18 + Math.pow(t, 0.72) * 118) * s;
    const crownY = Math.max(12, colH * 0.9);
    e.crown.visible = crownT > 0.01;
    e.crown.position.y = crownY;
    e.crown.scale.set(crownR, (20 + t * 14) * s, crownR);

    e.cap.visible = crownT > 0.01;
    e.cap.position.y = crownY * 0.92;
    e.cap.scale.set(crownR * 1.15, (28 + t * 26) * s, crownR * 1.15);

    for (const r of e.rings) {
      const rt = t - r.delay;
      if (rt <= 0) { r.m.visible = false; continue; }
      r.m.visible = true;
      const rad = (20 * s) + rt * r.speed;
      const k = 1 - sm(rad, r.maxR * 0.35, r.maxR);
      r.m.scale.setScalar(rad);
      r.m.material.uniforms.uOp.value = k;
      if (k <= 0.01) r.m.visible = false;
    }

    const wRad = (24 + t * 105) * s;
    const wH = Math.max(1, (36 + 44 * Math.exp(-t * 0.45)) * s * (1 - sm(t, 3.5, 10.5)));
    e.wall.scale.set(wRad, wH, wRad);

    const g = 34, p = e.dPos, v = e.dVel, L = e.dLife;
    for (let j = 0; j < L.length; j++) {
      L[j] -= dt;
      if (L[j] <= 0) { p[j * 3 + 1] = -9999; continue; }
      const k = j * 3;
      v[k] *= 1 - dt * 0.12;
      v[k + 2] *= 1 - dt * 0.12;
      v[k + 1] -= g * dt;
      p[k] += v[k] * dt;
      p[k + 1] += v[k + 1] * dt;
      p[k + 2] += v[k + 2] * dt;
      if (p[k + 1] < 0) { p[k + 1] = 0; v[k + 1] = 0; v[k] *= 0.55; v[k + 2] *= 0.55; }
    }
    e.drops.geometry.attributes.position.needsUpdate = true;
    e.drops.material.opacity = 0.88 * fade;
  }
}

export const count = () => blasts.length;
