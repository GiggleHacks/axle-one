// flames.js - smooth procedural GLSL volumetric fire, billowing smoke, and glowing ember particles.
// Uses multi-octave animated FBM noise and a physically-based blackbody color ramp — zero pixelation.
import * as THREE from 'three';

const V = THREE.Vector3;
const R = Math.random;
const t1 = new V(), t2 = new V();

export class RealFire {
  constructor(scene, low = false) {
    this.scene = scene;
    this.low = low;
    this.maxF = low ? 550 : 1200;
    this.list = [];

    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
      -1, -1, 0,  1, -1, 0,  1, 1, 0,  -1, 1, 0,
    ]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);

    // iPos: (camX, camY, camZ, size)
    // iMeta: (ageNorm 0..1, seed, kind: 0=flame, 1=smoke, 2=ember, 3=jet, stretchY)
    // iDir: (dirX, dirY, dirZ, lengthStretch) in camera-relative world axes (used by kind=3 jet flames)
    this.iPos = new THREE.InstancedBufferAttribute(new Float32Array(this.maxF * 4), 4);
    this.iMeta = new THREE.InstancedBufferAttribute(new Float32Array(this.maxF * 4), 4);
    this.iDir = new THREE.InstancedBufferAttribute(new Float32Array(this.maxF * 4), 4);
    this.iPos.setUsage(THREE.DynamicDrawUsage);
    this.iMeta.setUsage(THREE.DynamicDrawUsage);
    this.iDir.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', this.iPos);
    g.setAttribute('iMeta', this.iMeta);
    g.setAttribute('iDir', this.iDir);
    g.instanceCount = 0;

    // Separate additive fire layer and normal alpha-blended smoke layer for ultra-realistic depth!
    this.uTime = { value: 0 };

    const vs = `#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 iPos;
attribute vec4 iMeta;
attribute vec4 iDir;
varying vec2 vUV;
varying vec4 vMeta;
void main() {
  vUV = position.xy;
  vMeta = iMeta;
  vec4 mv = modelViewMatrix * vec4(iPos.xyz, 1.0);
  if (iMeta.z > 2.5) {
    // Velocity-aligned straight flamethrower jet puff (horizontal/aim-aligned, never stuck vertical!)
    vec3 vd = (modelViewMatrix * vec4(iDir.xyz, 0.0)).xyz;
    float plen = length(vd.xy);
    vec2 fwd = plen > 0.001 ? vd.xy / plen : vec2(0.0, 1.0);
    vec2 right = vec2(fwd.y, -fwd.x);
    float alongAmt = smoothstep(0.06, 0.45, plen);
    vec2 axX = mix(vec2(1.0, 0.0), right, alongAmt);
    vec2 axY = mix(vec2(0.0, 1.0), fwd, alongAmt);
    float w = iPos.w;
    float l = iPos.w * (1.0 + alongAmt * iDir.w);
    mv.xy += axX * (position.x * w) + axY * (position.y * l);
  } else {
    vec2 sz = vec2(iPos.w, iPos.w * iMeta.w);
    mv.xy += position.xy * sz;
  }
  gl_Position = projectionMatrix * mv;
#include <logdepthbuf_vertex>
}`;

    const fsFlame = `#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uTime;
varying vec2 vUV;
varying vec4 vMeta;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.05 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

// Physically-based blackbody-inspired fire gradient
vec3 fireColor(float heat) {
  vec3 soot   = vec3(0.10, 0.02, 0.005);
  vec3 red    = vec3(0.92, 0.14, 0.015);
  vec3 orange = vec3(1.18, 0.42, 0.04);
  vec3 amber  = vec3(1.35, 0.78, 0.16);
  vec3 core   = vec3(1.55, 1.38, 0.85);
  vec3 c = mix(soot, red, smoothstep(0.05, 0.30, heat));
  c = mix(c, orange, smoothstep(0.26, 0.56, heat));
  c = mix(c, amber, smoothstep(0.52, 0.80, heat));
  c = mix(c, core, smoothstep(0.78, 1.00, heat));
  return c;
}

void main() {
#include <logdepthbuf_fragment>
  float age = vMeta.x;
  float seed = vMeta.y;
  float kind = vMeta.z;

  if (kind > 2.5) {
    // Straight pressurized flamethrower jet flame: radial/axial fireball advected along jet axis (+Y), never vertical teardrop
    vec2 p = vUV;
    float t = uTime * 7.5 + seed * 13.7;
    float warp = fbm(vec2(p.x * 2.2, p.y * 1.8 - t) + seed * 4.3) - 0.5;
    float n = fbm(vec2(p.x * 2.8 + warp * 1.1, p.y * 2.2 - t * 1.35) + seed * 7.1);
    // Elongated oval along the stream axis (symmetric left/right, sleek bright core)
    float r = length(vec2(p.x * 1.12, p.y * 0.92)) + (n - 0.5) * (0.48 + 0.25 * age);
    float lifeFade = smoothstep(0.0, 0.08, age) * (1.0 - smoothstep(0.35, 1.0, age));
    float density = smoothstep(0.98, 0.08, r) * lifeFade;
    if (density < 0.008) discard;
    float core = (1.0 - smoothstep(0.0, 0.72, length(p))) * (1.0 - age * 0.65);
    float heat = clamp(density * 0.95 + core * 0.48 + (n - 0.4) * 0.28 - age * 0.32, 0.0, 1.0);
    vec3 col = fireColor(heat);
    float alpha = pow(density, 1.15) * 0.80;
    gl_FragColor = vec4(col * alpha * 1.18, alpha * 0.82);
    return;
  }

  if (kind > 1.5) {
    // Glowing hot ember spark
    float r = length(vUV);
    float glow = exp(-r * r * 6.5) * (1.0 - age);
    if (glow < 0.01) discard;
    vec3 col = mix(vec3(1.2, 0.35, 0.04), vec3(1.8, 1.4, 0.7), glow);
    gl_FragColor = vec4(col * glow * 1.4, glow);
    return;
  }

  // Organic teardrop flame silhouette rising from bottom (-1) to flickering tip (+1)
  vec2 p = vUV;
  float y01 = clamp(p.y * 0.5 + 0.5, 0.0, 1.0); // 0 bottom, 1 top

  // Advected FBM turbulence
  float t = uTime * 3.2 + seed * 17.3;
  vec2 q = vec2(p.x * 2.1, p.y * 1.4 - t * 1.15);
  float warp = fbm(q + vec2(seed * 3.1, 0.0)) - 0.5;
  float n = fbm(vec2(p.x * 2.6 + warp * 1.35, p.y * 1.9 - t * 1.55) + seed * 5.7);

  // Taper width smoothly toward the top for realistic licking flame tongues
  float taper = mix(1.05, 0.16, pow(y01, 0.92));
  float dx = (p.x + warp * (0.28 + 0.52 * y01)) / max(0.08, taper);
  float dy = (y01 - 0.34) * 1.18;
  float dist = length(vec2(dx, dy));

  float lifeFade = smoothstep(0.0, 0.12, age) * (1.0 - smoothstep(0.45, 1.0, age));
  float shape = smoothstep(1.08, 0.12, dist + (n - 0.5) * (0.62 + 0.35 * y01));
  vec2 rim = 1.0 - smoothstep(0.55, 0.98, abs(p));                           // gone before the edge of its square: no straight cuts
  float density = shape * lifeFade * rim.x * rim.y;

  if (kind > 0.5) {
    // Dark billowing soot smoke
    float smk = smoothstep(1.02, 0.18, length(p) + (n - 0.5) * 0.58) * lifeFade * 0.42 * rim.x * rim.y;
    if (smk < 0.008) discard;
    vec3 scol = mix(vec3(0.08, 0.06, 0.05), vec3(0.24, 0.21, 0.19), n * 0.8 + y01 * 0.3);
    gl_FragColor = vec4(scol * smk, smk);                                    // the blend wants it already multiplied: without, smoke was a pale paper cut-out
    return;
  }

  if (density < 0.008) discard;
  // Hotter near bottom core, cooler crimson-orange toward wispy tips and older age
  float heat = clamp(density * (1.18 - y01 * 0.58) * (1.15 - age * 0.52) + n * 0.22 - 0.06, 0.0, 1.0);
  vec3 col = fireColor(heat);
  // Subtle edge softness so overlapping flames blend into a volumetric inferno instead of flat rings
  float alpha = pow(density, 1.25) * 0.72;
  gl_FragColor = vec4(col * alpha * 1.08, alpha * 0.92);
}`;

    // Use normal premultiplied-alpha style blend for flames so they keep rich saturated oranges/reds
    // instead of clipping straight to flat solid white when stacked densely!
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uTime: this.uTime },
      vertexShader: vs,
      fragmentShader: fsFlame,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      side: THREE.DoubleSide,
    });

    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 14;
    this.scene.add(this.mesh);
    this.F = null;
  }

  spawn(p, v, size, life, kind = 0, stretchY = 1.35, grow = 1.2, dir = null) {
    if (this.list.length >= this.maxF) this.list.shift();
    this.list.push({
      p: p.clone(),
      v: v ? v.clone() : new V(),
      dir: dir ? dir.clone() : null,
      size,
      grow,
      life,
      age: 0,
      kind, // 0=flame, 1=smoke, 2=ember, 3=jet
      seed: R() * 100,
      stretchY,
    });
  }

  // Spawn a dense, organic flame tongue at a ground fire pool
  poolTick(p, up, scale = 1, fade = 1) {
    const jx = (R() - 0.5) * 0.00095 * scale;
    const jy = (R() - 0.5) * 0.00095 * scale;
    const jz = (R() - 0.5) * 0.00095 * scale;
    const at = t1.copy(p).addScaledVector(t2.set(jx, jy, jz), 1);

    // Rising licking flame tongue
    const vFlame = new V((R() - 0.5) * 0.9, (R() - 0.5) * 0.9, (R() - 0.5) * 0.9)
      .addScaledVector(up, 2.2 + R() * 2.8);
    this.spawn(
      at, vFlame,
      (0.55 + R() * 0.55) * scale * (0.45 + 0.55 * fade),
      0.52 + R() * 0.45,
      0,
      1.35 + R() * 0.75,
      0.85,
    );

    // Billowing soot smoke above the flame
    if (R() < 0.36) {
      const sAt = at.clone().addScaledVector(up, 0.00075 * scale);
      const vSmk = new V((R() - 0.5) * 1.1, (R() - 0.5) * 1.1, (R() - 0.5) * 1.1)
        .addScaledVector(up, 3.0 + R() * 2.2);
      this.spawn(sAt, vSmk, (0.75 + R() * 0.6) * scale, 1.35 + R() * 0.85, 1, 1.05, 1.8);
    }

    // Glowing fluttering embers
    if (R() < 0.45) {
      const vEmb = new V((R() - 0.5) * 3.2, (R() - 0.5) * 3.2, (R() - 0.5) * 3.2)
        .addScaledVector(up, 3.8 + R() * 4.5);
      this.spawn(at, vEmb, 0.075 + R() * 0.06, 0.9 + R() * 0.9, 2, 1.0, 0.4);
    }
  }

  // Spawn a tight, velocity-aligned volumetric puff along the straight flamethrower jet
  jetPuff(p, dir, ageNorm) {
    const d = dir.clone().normalize();
    const sz = 0.14 + ageNorm * 0.54;
    const v = d.clone().multiplyScalar(5.5 + R() * 2.5);
    this.spawn(p, v, sz, 0.14 + R() * 0.08, 3, 1.35 + (1 - ageNorm) * 0.65, 1.18, d);
    if (ageNorm > 0.62 && R() < 0.14) {
      this.spawn(p, d.clone().multiplyScalar(2.4), sz * 1.1, 0.38 + R() * 0.22, 1, 1.0, 1.45);
    }
    if (R() < 0.28) {
      const ev = d.clone().multiplyScalar(10 + R() * 5).add(new V((R() - 0.5) * 1.4, (R() - 0.5) * 1.4, (R() - 0.5) * 1.4));
      this.spawn(p, ev, 0.045 + R() * 0.04, 0.26 + R() * 0.2, 2, 1.0, 0.35);
    }
  }

  update(dt, F, toCam, toCamDir = null) {
    if (this.F !== F) { this.F = F; this.list.length = 0; }
    this.uTime.value += dt;

    const P = this.iPos.array;
    const M = this.iMeta.array;
    const D = this.iDir.array;
    let n = 0;

    // Draw smoke first (behind flames), then ground flames, then jet flames, then embers
    const alive = [];
    for (let i = 0; i < this.list.length; i++) {
      const o = this.list[i];
      o.age += dt;
      if (o.age >= o.life) continue;
      o.p.addScaledVector(o.v, dt / 1000);
      o.v.multiplyScalar(Math.exp(-dt * (o.kind === 1 ? 0.55 : o.kind === 3 ? 0.35 : 0.9)));
      alive.push(o);
    }
    this.list = alive;

    // Sort strictly by kind: smoke (1) -> flame (0) -> jet (3) -> ember (2)
    const order = [1, 0, 3, 2];
    for (const k of order) {
      for (let i = 0; i < alive.length && n < this.maxF; i++) {
        const o = alive[i];
        if (o.kind !== k) continue;
        const an = o.age / o.life;
        const sz = o.size * (1.0 + an * (o.grow - 1.0));
        toCam(o.p, t1);
        const j = n++ * 4;
        P[j] = t1.x; P[j + 1] = t1.y; P[j + 2] = t1.z; P[j + 3] = sz;
        M[j] = an; M[j + 1] = o.seed; M[j + 2] = o.kind; M[j + 3] = o.stretchY;
        if (o.dir) {
          if (toCamDir) toCamDir(o.dir, t2); else t2.copy(o.dir);
          t2.normalize();
          D[j] = t2.x; D[j + 1] = t2.y; D[j + 2] = t2.z; D[j + 3] = o.stretchY;
        } else {
          D[j] = 0; D[j + 1] = 0; D[j + 2] = -1; D[j + 3] = 1;
        }
      }
    }

    this.mesh.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    if (n > 0) {
      this.iPos.clearUpdateRanges();
      this.iPos.addUpdateRange(0, n * 4);
      this.iPos.needsUpdate = true;
      this.iMeta.clearUpdateRanges();
      this.iMeta.addUpdateRange(0, n * 4);
      this.iMeta.needsUpdate = true;
      this.iDir.clearUpdateRanges();
      this.iDir.addUpdateRange(0, n * 4);
      this.iDir.needsUpdate = true;
    }
  }
}
