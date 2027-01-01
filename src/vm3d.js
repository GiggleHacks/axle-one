// vm3d.js v3.0 - the gun in your own hands: its own small picture over the game, so that it is always sharp, well lit and never sticks into a wall. The guns themselves are made in armory/
import * as THREE from 'three'; import { cv } from './cvar.js'; import { start as GFX } from './gfx.js'; import { build, hands, place, studio, MODELS } from './armory/index.js';
const V = THREE.Vector3, RAD = Math.PI / 180, R = Math.random, ex = (dt, k) => 1 - Math.exp(-dt * k), clamp = THREE.MathUtils.clamp; export const FOV = 52;
// the flash at the mouth: a star of light, painted once
const star = () => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), G = g.createRadialGradient(64, 64, 0, 64, 64, 64); G.addColorStop(0, 'rgba(255,255,255,1)'); G.addColorStop(.18, 'rgba(255,255,255,.85)'); G.addColorStop(.42, 'rgba(255,255,255,.22)'); G.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = G; g.fillRect(0, 0, 128, 128); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 7; i++) { g.save(); g.translate(64, 64); g.rotate(i / 7 * 6.283 + (i % 2) * .2); const l = 40 + (i * 37 % 23), H = g.createLinearGradient(0, 0, l, 0); H.addColorStop(0, 'rgba(255,255,255,.9)'); H.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = H; g.beginPath(); g.moveTo(0, -7); g.lineTo(l, 0); g.lineTo(0, 7); g.fill(); g.restore(); } return new THREE.CanvasTexture(c); };
export class VM3D {
  constructor() {
    this.cv = document.createElement("canvas"), this.cv.id = "vm3d", Object.assign(this.cv.style, { position: "fixed", inset: "0", width: "100%", height: "100%", pointerEvents: "none", zIndex: "2", display: "none" }), (document.querySelector("#ov") || document.body.firstChild).before(this.cv), this.ren = new THREE.WebGLRenderer({ canvas: this.cv, alpha: true, antialias: !!GFX.r_detail, powerPreference: "high-performance" }), this.ren.setClearColor(0, 0), this.ren.toneMapping = THREE.ACESFilmicToneMapping, this.sc = new THREE.Scene(), this.cam = new THREE.PerspectiveCamera(FOV, 1.6, 0.02, 12);
    let t = studio(this.sc, this.ren);
    this.L = [t.a, t.b], this.base = [2.2, 1.1], this.fl = new THREE.PointLight(16760944, 0, 4, 1.6), this.sc.add(this.fl), this.glow = new THREE.PointLight(16777215, 0, 3, 1.8), this.sc.add(this.glow);
    let n = new THREE.MeshBasicMaterial({ map: star(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    this.fx = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), n), this.fx.visible = false, this.fx.renderOrder = 9, this.sc.add(this.fx), this.made = /* @__PURE__ */ new Map(), this.id = null, this.rec = 0, this.kk = 0, this.dip = 1, this.bob = 0, this.sw = new V(), this.look = null, this.flash = 0, this.power = 0, this.t = 0, this.st = { t: 0, dt: 0, spin: 0, kick: 0, cyc: 0, charge: 0, full: 1, loaded: true, shots: 0, shots0: 3, drillTier: 0, pulling: 0, sparking: 0 }, this.want = { spin: 0, charge: 0 }, this.cy = null, this.shown = false, this.w = this.h = 0, this.eye = [0, 0, 0];
  }
  get(o) {
    let n = this.made.get(o);
    if (n) return n;
    let h = new THREE.Group(), i = build(o), s = i.userData.model;
    return h.add(i), hands(h, s), h.visible = false, this.sc.add(h), this.made.set(o, n = { h: h, g: i, m: s }), this.ren.compile(this.sc, this.cam), n;
  }
  warm() {
    let t = MODELS.find((m) => !this.made.has(m.id));
    if (!t) return false;
    let o = this.get(t.id), o2 = o.h.visible;
    return o.h.visible = true, this.ren.compile(this.sc, this.cam), o.h.visible = o2, true;
  }
  kick(t = 1, n = 16760944, power = 10) {
    this.rec = Math.min(2.2, this.rec + t), this.kk = 1, this.st.shots++, power && (this.flash = 1, this.power = power, this.fl.color.set(n), this.fx.material.color.set(n).lerp(new THREE.Color(1, 1, 1), 0.35), this.fx.rotation.z = R() * 6.28);
  }
  cycle(t) {
    this.cy = { t: 0, d: t };
  }
  muzzle(t, n) {
    let o = this.made.get(this.id);
    if (!o || !this.shown) return null;
    t.set(...o.m.muz).applyMatrix4(o.g.matrixWorld);
    let i = Math.tan(n * RAD / 2) / Math.tan(this.cam.fov * RAD / 2);
    return t.x *= i, t.y *= i, t;
  }
  render(t, o, o3, k, o2, e = 1, { q: time = null, tint: l = null, full: c = 1, loaded: u = true, shots0: h2 = 3, air: d = 0, drillTier: p = 0, pulling: m = 0, sparking: g = 0 } = {}) {
    let at = this.get(t), s = this.st;
    if (this.id !== t) {
      let U = this.made.get(this.id);
      U && (U.h.visible = false), this.id = t, at.h.visible = true, this.rec = 0, this.dip = Math.max(this.dip, 0.8), this.cy = null, this.want.spin = this.want.charge = 0, s.charge = s.spin = 0;
    }
    let w = innerWidth, M = innerHeight, A = Math.min(devicePixelRatio || 1, 1.5) * Math.max(.6, cv.r_scale);
    if ((w !== this.w || M !== this.h || A !== this.pr) && (this.w = w, this.h = M, this.pr = A, this.ren.setPixelRatio(A), this.ren.setSize(w, M, false), this.cam.aspect = w / M, this.cam.fov = w / M < 1 ? 64 : FOV, this.cam.updateProjectionMatrix()), this.shown || (this.shown = true, this.cv.style.display = "block"), this.rec *= Math.exp(-o * 9), this.kk = Math.max(0, this.kk - o * 5.5), this.dip += (o2 - this.dip) * ex(o, 13), this.bob += (k - this.bob) * ex(o, 8), this.t += o * (6 + 5 * this.bob), this.cy && (this.cy.t += o) >= this.cy.d && (this.cy = null), s.t = o3, s.dt = o, s.kick = this.kk, s.cyc = this.cy ? this.cy.t / this.cy.d : 0, s.spin += (this.want.spin - s.spin) * ex(o, this.want.spin > s.spin ? 7 : 2.4), s.charge += (this.want.charge - s.charge) * ex(o, 18), s.full = c, s.loaded = u, s.shots0 = h2, s.drillTier = p, s.pulling = m, s.sparking = g, at.m.move?.(at.g, s), time) {
      if (this.look) {
        let U = time.clone().premultiply(this.look.clone().invert()), W = Math.min(1, 0.016 / Math.max(4e-3, o));
        this.sw.x += (clamp(U.y * 1.1 * W, -0.05, 0.05) - this.sw.x) * ex(o, 10), this.sw.y += (clamp(-U.x * 1.1 * W, -0.05, 0.05) - this.sw.y) * ex(o, 10);
      }
      this.look = (this.look || time.clone()).copy(time);
    }
    let S = this.bob, b = s.charge, b2 = 16e-4 * (b + s.spin * (at.m.id === "mg" ? 0.5 : 1) + g * 1.8 + m * 0.8), T = Math.sin(this.t) * 0.011 * S + this.sw.x * 0.7 + (R() - 0.5) * b2 * 2, E = -Math.abs(Math.cos(this.t)) * 0.012 * S + Math.sin(o3 * 1.4) * 22e-4 + this.sw.y * 0.6 - d * 0.02 + (R() - 0.5) * b2 * 2, h = this.rec;
    place(at.h, at.m, [T + (w / M < 1 ? -0.05 : 0), E - this.dip * 0.34, h * 0.055 + b * 0.02]), at.h.rotation.x += h * 0.085 - this.dip * 0.75 + this.sw.y * 0.8, at.h.rotation.y += this.sw.x * 1.4 - this.dip * 0.25, at.h.rotation.z += Math.sin(this.t) * 0.012 * S + this.sw.x * 1.2, at.h.updateMatrixWorld(true);
    let k2 = clamp(e, 0.3, 1);
    this.sc.environmentIntensity = 0.95 * k2, this.L.forEach((U, W) => {
      U.intensity = this.base[W] * k2, U.color.setRGB(...l && W ? l : [1, W ? 0.97 : 0.95, W ? 1 : 0.88]);
    }), this.flash *= Math.exp(-o * 26);
    let Y = this.flash, gl = this.fx.position.set(...at.m.muz).applyMatrix4(at.g.matrixWorld);
    this.fl.position.copy(gl), this.fl.position.z -= 0.05, this.fl.intensity = Y * this.power * 0.22, this.fx.visible = Y > 0.08;
    let f = (0.14 + this.power * 0.012) * (0.5 + Y * 0.7);
    this.fx.scale.set(f, f, 1), this.fx.material.opacity = Math.min(1, Y * 1.5);
    let P = at.m.id === "drill" && (m > 0.1 || g > 0.1 || p >= 2) ? g > 0.2 ? [1, 0.75, 0.25, 0.85 * g] : m > 0.1 ? [0.25, 0.9, 1, 0.95 * m] : p >= 4 ? [1, 0.2, 0.25, 0.55] : p >= 3 ? [1, 0.5, 0.12, 0.45] : [0.22, 0.88, 1, 0.35] : { bfg: [0.2, 1, 0.4, 0.5], ripper: [0.8, 0.45, 1, 0.9], lance: [1, 0.65, 0.25, 0.8], breaker: [1, 0.45, 0.1, 0.35], thumper: [0.75, 0.25, 1, 0.4] }[at.m.id];
    P ? (this.glow.color.setRGB(P[0], P[1], P[2]), this.glow.position.copy(gl), this.glow.position.z += 0.16, this.glow.intensity = P[3] * (0.35 + 1.6 * b + 0.8 * s.spin)) : this.glow.intensity = 0, this.ren.render(this.sc, this.cam);
  }
  hide() {
    this.shown && (this.shown = false, this.cv.style.display = "none");
  }
}
