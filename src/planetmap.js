import { layerAt, layersFor, layerColors } from './layers.js';
// planetmap.js - interactive 3D internal planet X-ray map: excavated tunnels, player trail, Gnosis core, depth plumb line, zoom & orbit
import * as THREE from 'three';
import { S } from './main.js';
import * as DG from './dig.js';
import { dirOf } from './ephem.js';
import * as F from './fmt.js';
import * as FI from './find.js';
import { mp } from './mp.js';
import * as WD from './deep.js';
import * as FLOW from './flow.js';
import { WORLDS } from './cores/worlds/index.js';
const Y = new THREE.Vector3(0, 1, 0), tq = new THREE.Quaternion();

const V = THREE.Vector3, QU = THREE.Quaternion;
const clamp = THREE.MathUtils.clamp;
const FONT = '"JetBrains Mono",ui-monospace,Consolas,monospace';
const MAX_TRAIL = 4000;

export const trails = new Map(); // body.key -> [{x,y,z,u}] (body-fixed km, u=underground)

export function recordTrail(bodyKey, p, underground, R) {
  if (!bodyKey || !p) return;
  let i = Math.max(0.01, R || 1e3), s = Math.hypot(p.x, p.y, p.z);
  if (s > i * 1.015) return;
  let a = p.x, r = p.y, l = p.z;
  if (!underground && s > i * 1.003 && s > 1e-6) {
    let d = i * 1.003 / s;
    a *= d, r *= d, l *= d;
  }
  let arr = trails.get(bodyKey);
  arr || trails.set(bodyKey, arr = []);
  let minDist = underground ? 15e-4 : Math.max(2e-3, i * 8e-4), last = arr[arr.length - 1];
  if (last) {
    let dx = a - last.x, dy = r - last.y, dz = l - last.z;
    if (last.u === !!underground && dx * dx + dy * dy + dz * dz < minDist * minDist) return;
  }
  arr.push({ x: a, y: r, z: l, u: !!underground }), arr.length > MAX_TRAIL && arr.splice(0, arr.length - MAX_TRAIL);
}

export function clearTrail(bodyKey) {
  if (bodyKey) trails.delete(bodyKey);
  else trails.clear();
}

export class PlanetMap3D {
  constructor(cv, lb, api) {
    this.cv = cv, this.lb = lb, this.api = api, this.az = 0.7, this.el = 0.42, this.dist = 3.2, this.distT = 3.2, this.up = new THREE.Quaternion(), this.target = new V(), this.targetT = new V(), this.followMe = false, this.xrayMode = 0, this.active = false, this.bodyKey = null, this.R = 1, this.tunnelSig = "", this.pt = /* @__PURE__ */ new Map(), this.dirty = true, this.badge = null, this.people = [], this.input();
  }
  initScene() {
    if (this.scene) return;
    this.scene = new THREE.Scene(), this.cam = new THREE.PerspectiveCamera(42, 1, 5e-4, 100), this.root = new THREE.Group(), this.scene.add(this.root), this.scene.add(new THREE.AmbientLight(8959192, 0.7));
    let t = new THREE.DirectionalLight(16777215, 1.4);
    t.position.set(5, 3, 4), this.scene.add(t);
    let n = new THREE.SphereGeometry(1, 48, 32);
    this.shellMat = new THREE.MeshPhongMaterial({ color: 1722726, emissive: 399654, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, shininess: 35 }), this.shell = new THREE.Mesh(n, this.shellMat), this.shell.renderOrder = 1, this.root.add(this.shell), this.wireMat = new THREE.MeshBasicMaterial({ color: 3462900, wireframe: true, transparent: true, opacity: 0.085, depthWrite: false }), this.wire = new THREE.Mesh(new THREE.SphereGeometry(1.001, 24, 16), this.wireMat), this.wire.renderOrder = 2, this.root.add(this.wire);
    let o = [];
    for (let p = 0; p <= 96; p++) {
      let m = p / 96 * Math.PI * 2;
      o.push(new V(Math.cos(m) * 1.005, 0, Math.sin(m) * 1.005));
    }
    this.eqLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(o), new THREE.LineBasicMaterial({ color: 5687541, transparent: true, opacity: 0.42 })), this.root.add(this.eqLine), this.coreGrp = new THREE.Group(), this.coreGrp.visible = false;
    let i = new THREE.Mesh(new THREE.SphereGeometry(0.45, 32, 20), new THREE.MeshBasicMaterial({ color: 10181119, transparent: true, opacity: 0.18, wireframe: true, depthWrite: false })), s = new THREE.Mesh(new THREE.SphereGeometry(0.445, 28, 18), new THREE.MeshBasicMaterial({ color: 2887764, transparent: true, opacity: 0.28, depthWrite: false })), shaftGeo = dirOf(80, 20, new V()), cn = new THREE.BufferGeometry().setFromPoints([shaftGeo.clone().multiplyScalar(0.45), shaftGeo.clone().multiplyScalar(1.02)]), l = new THREE.Line(cn, new THREE.LineBasicMaterial({ color: 13666559, transparent: true, opacity: 0.7 }));
    this.coreGrp.add(s, i, l), this.root.add(this.coreGrp), this.layerRingsGrp = new THREE.Group();
    let c = new THREE.SphereGeometry(1, 20, 12);
    for (let p = 1; p <= 8; p++) {
      let m = 1 - p * 0.1, g = p >= 6, y = new THREE.MeshBasicMaterial({ color: g ? 16726552 : 3462900, wireframe: true, transparent: true, opacity: g ? 0.075 : 0.035, depthWrite: false }), v = new THREE.Mesh(c, y);
      v.scale.setScalar(m), this.layerRingsGrp.add(v);
    }
    this.root.add(this.layerRingsGrp), this.anyCoreGrp = new THREE.Group(), this.anyCoreMat = new THREE.MeshBasicMaterial({ color: 16721952, transparent: true, opacity: 0.85, depthTest: false, depthWrite: false }), this.anyCoreMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), this.anyCoreMat), this.anyCoreMesh.renderOrder = 8, this.anyCoreRingMat = new THREE.MeshBasicMaterial({ color: 16750640, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthTest: false, depthWrite: false }), this.anyCoreRing = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.68, 36), this.anyCoreRingMat), this.anyCoreRing.renderOrder = 9, this.anyCoreGrp.add(this.anyCoreMesh, this.anyCoreRing), this.root.add(this.anyCoreGrp), this.coreLineGeo = new THREE.BufferGeometry().setFromPoints([new V(), new V()]), this.coreLine = new THREE.Line(this.coreLineGeo, new THREE.LineDashedMaterial({ color: 16764500, dashSize: 0.03, gapSize: 0.02, transparent: true, opacity: 0.85, depthTest: false })), this.coreLine.renderOrder = 7, this.root.add(this.coreLine), this.axesGrp = new THREE.Group();
    let u = (p, m) => {
      let g = new THREE.BufferGeometry().setFromPoints([p.clone().multiplyScalar(-1.28), p.clone().multiplyScalar(1.38)]);
      return new THREE.Line(g, new THREE.LineBasicMaterial({ color: m, transparent: true, opacity: 0.55 }));
    };
    this.axesGrp.add(u(new V(1, 0, 0), 16735838), u(new V(0, 1, 0), 5697690), u(new V(0, 0, 1), 3462900)), this.root.add(this.axesGrp), this.tunnelGrp = new THREE.Group(), this.root.add(this.tunnelGrp), this.tunnelGeo = new THREE.SphereGeometry(1, 14, 10), this.tunnelMat = new THREE.MeshBasicMaterial({ color: 16747563, transparent: true, opacity: 0.72, depthWrite: false }), this.tunnelWireMat = new THREE.MeshBasicMaterial({ color: 16765050, wireframe: true, transparent: true, opacity: 0.48, depthWrite: false }), this.trailSurfBuf = new Float32Array(MAX_TRAIL * 6), this.trailSurfGeo = new THREE.BufferGeometry();
    let h = new THREE.BufferAttribute(this.trailSurfBuf, 3);
    h.setUsage(THREE.DynamicDrawUsage), this.trailSurfGeo.setAttribute("position", h), this.trailSurfGeo.setDrawRange(0, 0), this.trailSurfLine = new THREE.LineSegments(this.trailSurfGeo, new THREE.LineBasicMaterial({ color: 3462900, transparent: true, opacity: 0.85, depthTest: false })), this.trailSurfLine.frustumCulled = false, this.trailSurfLine.renderOrder = 6, this.root.add(this.trailSurfLine), this.trailUnderBuf = new Float32Array(MAX_TRAIL * 6), this.trailUnderGeo = new THREE.BufferGeometry();
    let d = new THREE.BufferAttribute(this.trailUnderBuf, 3);
    d.setUsage(THREE.DynamicDrawUsage), this.trailUnderGeo.setAttribute("position", d), this.trailUnderGeo.setDrawRange(0, 0), this.trailUnderLine = new THREE.LineSegments(this.trailUnderGeo, new THREE.LineBasicMaterial({ color: 16762949, transparent: true, opacity: 0.96, depthTest: false })), this.trailUnderLine.frustumCulled = false, this.trailUnderLine.renderOrder = 7, this.root.add(this.trailUnderLine), this.trailSig = "", this._pn = new V(), this._dir = new V(), this._top = new V(), this._hd = new V(), this._zero = new V(), this._axQ = new QU(), this._qTmp = new QU(), this.plumbGeo = new THREE.BufferGeometry().setFromPoints([new V(), new V()]), this.plumbLine = new THREE.Line(this.plumbGeo, new THREE.LineDashedMaterial({ color: 16743129, dashSize: 0.02, gapSize: 0.015, transparent: true, opacity: 0.85, depthTest: false })), this.plumbLine.renderOrder = 8, this.root.add(this.plumbLine), this.meMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 16732067, depthTest: false })), this.meMesh.renderOrder = 10, this.root.add(this.meMesh), this.meRing = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.62, 32), new THREE.MeshBasicMaterial({ color: 16777215, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthTest: false })), this.meRing.renderOrder = 10, this.root.add(this.meRing), this.headGeo = new THREE.BufferGeometry().setFromPoints([new V(), new V(0, 0, 1)]), this.headLine = new THREE.Line(this.headGeo, new THREE.LineBasicMaterial({ color: 16777215, depthTest: false })), this.headLine.renderOrder = 11, this.root.add(this.headLine);
  }
  input() {
    let from = this.cv, P = this.pt, o = 0;
    from.addEventListener("pointerdown", (c) => {
      this.active && (from.setPointerCapture(c.pointerId), P.set(c.pointerId, [c.clientX, c.clientY]), o = 0);
    }), from.addEventListener("pointermove", (a) => {
      if (!this.active) return;
      let e = P.get(a.pointerId);
      if (!e) return;
      let c = a.clientX - e[0], c2 = a.clientY - e[1];
      if (e[0] = a.clientX, e[1] = a.clientY, P.size === 2) {
        let [p, h] = [...P.values()], d = Math.hypot(p[0] - h[0], p[1] - h[1]);
        o && this.zoom(o / d), o = d;
        return;
      }
      this.az -= c * 7e-3, this.el = clamp(this.el + c2 * 6e-3, -1.48, 1.48);
    }), from.addEventListener("contextmenu", (a) => {
      this.active && (a.preventDefault(), a.stopImmediatePropagation(), this.ask(a));
    });
    let i = null;
    from.addEventListener("pointerdown", (a) => {
      i = [a.clientX, a.clientY];
    }), from.addEventListener("pointerup", (e) => {
      this.active && i && e.button === 0 && Math.hypot(e.clientX - i[0], e.clientY - i[1]) < 5 && this.ask(e);
    });
    let s = (e) => {
      P.delete(e.pointerId);
    };
    from.addEventListener("pointerup", s), from.addEventListener("pointercancel", s), from.addEventListener("wheel", (c) => {
      this.active && (c.preventDefault(), c.stopImmediatePropagation(), this.zoom(Math.exp(clamp(c.deltaY / 100, -3, 3) * 0.22)));
    }, { passive: false, capture: true });
  }
  ask(t) {
    let n = this.cv.getBoundingClientRect(), r = t.clientX - n.left, i = t.clientY - n.top, s = null, px = 30;
    for (let [r2, l, c, u] of this.people) {
      let id = Math.hypot(Math.max(0, r - l - u, l - r), i - c);
      id < px && (px = id, s = r2);
    }
    s && FI.openMenu(s, t.clientX, t.clientY);
  }
  zoom(t) {
    this.distT = clamp(this.distT * t, 0.09 / this.R, 6);
  }
  applyXray() {
    this.shellMat && (this.xrayMode === 0 ? (this.shellMat.opacity = 0.16, this.wireMat.opacity = 0.14, this.shell.visible = true) : this.xrayMode === 1 ? (this.shell.visible = false, this.wireMat.opacity = 0.28) : (this.shellMat.opacity = 0.42, this.wireMat.opacity = 0.2, this.shell.visible = true));
  }
  cycleXray() {
    return this.xrayMode = (this.xrayMode + 1) % 3, this.applyXray(), ["GHOST", "WIREFRAME", "SHELL"][this.xrayMode];
  }
  centerOnMe() {
    let t = S.F.b || S.nav;
    if (!t) return;
    this.bodyKey = t.key, this.R = t.R || 1;
    let n = S.mode === "WALK" || S.mode === "EVA" ? S.man.pos : S.pos;
    this.targetT.copy(n).divideScalar(this.R), this.followMe = true;
    let o = Math.max(60, S.under) / 1e3;
    for (let i of mp.others.values()) i.s && i.body === t && i.mode === 2 && i.apart < Math.max(3e3, S.under * 6) && (o = Math.max(o, i.apart / 1e3));
    this.distT = S.under > 2 ? clamp(o * 3.1 / this.R, 1e-4, 3.2) : clamp(o * 4 / this.R, 4e-4, 0.45), this.el = 0.22;
  }
  wholePlanet() {
    this.followMe = false, this.targetT.set(0, 0, 0), this.distT = 3.7, this.el = 0.42;
  }
  open() {
    this.initScene(), this.active = true;
    let b = S.F.b || S.nav;
    if (b && b.key !== this.bodyKey && (this.bodyKey = b.key, this.R = Math.max(0.01, b.R || 1), this.tunnelSig = "", this.trailSig = ""), this.coreGrp.visible = b?.key === "gnosis", this.anyCoreGrp.visible = !!b && b.key !== "gnosis", this.anyCoreMat.color.set("#ff2418"), this.anyCoreRingMat.color.set("#ffaa38"), b) {
      let n = b.d?.color ? new THREE.Color(...b.d.color) : new THREE.Color(2056066);
      this.shellMat.color.copy(n);
    }
    if (this.applyXray(), this.mountShop(), this.wholePlanet(), S.under > 2 && b) {
      let n = S.mode === "WALK" || S.mode === "EVA" ? S.man.pos : S.pos;
      n && n.lengthSq() > 1e-8 && (this.az = Math.atan2(n.x, n.z) + 0.55, this.el = clamp(Math.asin(clamp(n.y / n.length(), -0.85, 0.85)) + 0.18, -1.1, 1.1)), this.distT = 2.95;
    }
    this.dist = this.distT * 1.1, this.target.copy(this.targetT);
  }
  close() {
    this.active = false, this.shop && (this.shop.querySelector(":focus")?.blur?.(), this.shop.classList.add("off"));
  }
  mountShop() {
    if (document.body) {
      if (!this.shop) {
        let t = document.createElement("style");
        t.textContent = '#dshop{position:fixed;right:max(18px,3vw);top:116px;bottom:auto;z-index:55;width:224px;max-height:calc(100dvh - 208px);overflow-y:auto;background:rgba(6,13,22,.92);border:1px solid #28597f;border-radius:7px;padding:8px 9px;font:600 10px/1.3 "JetBrains Mono",monospace;color:#d6e9f6;box-shadow:0 12px 34px rgba(0,0,0,.65);pointer-events:auto}#dshop.off{display:none}#dshop header{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;padding-bottom:5px;border-bottom:1px solid #16344d}#dshop header b{font-size:10.5px;color:#fff;letter-spacing:.1em}#dshop header span{color:#ffce54;font-weight:800}#dshop button{width:100%;display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:4px;padding:5px 7px;border:1px solid #1f4a6b;border-radius:4px;background:#0a1929;color:#cfe4f1;font:inherit;cursor:pointer;text-align:left}#dshop button:hover:not(:disabled){border-color:#56f09a;background:#10293d;color:#fff}#dshop button:disabled{opacity:.48;cursor:default}#dshop button small{display:block;font-size:9px;color:#7fa3ba;font-weight:500}#dshop button em{font-style:normal;font-weight:800;color:#ffce54;white-space:nowrap}@media(max-width:700px){#map.map-inside .cols{grid-template-rows:minmax(0,1fr) min(36dvh,300px)!important}#dshop{top:auto;bottom:8px;left:10px;right:10px;width:auto;max-height:none;height:calc(min(36dvh,300px) - 16px)}}', document.head.append(t);
        let n = Object.assign(document.createElement("div"), { id: "dshop" });
        n.addEventListener("pointerdown", (o) => o.stopPropagation()), n.addEventListener("wheel", (el) => el.stopPropagation()), document.body.append(n), this.shop = n;
      }
      this.shop.classList.remove("off"), this.renderShop();
    }
  }
  renderShop() {
    if (!this.shop) return;
    let t = WD.activeDrill(), n = WD.drillProg, o = WD.DRILLS.map((s, a) => {
      let r = a <= n.unlocked, l = a === n.equipped, c = a === 0 ? "Starter" : `Unlock: ${s.needLayers} layers or ${s.needMeters}m`;
      return `<button data-dr="${a}" ${r ? "" : "disabled"} style="${l ? "border-color:#34d6f4;background:#10344d;color:#fff" : ""}"><div><b>${s.mk} ${s.name}</b>${s.pull ? ' <span style="color:#38f0ff">[PULL]</span>' : ""}<small>${r ? s.desc : c}</small></div><em>${l ? "ACTIVE" : r ? "EQUIP" : "LOCKED"}</em></button>`;
    }).join(""), i = WD.UPGRADES.map((s) => {
      let lv = WD.upgrades[s.id] || 0, u = WD.upCost(s.id), l = !Number.isFinite(u), c = !l && WD.score.gems >= u;
      return `<button data-up="${s.id}" ${c ? "" : "disabled"}><div><b>${s.name}</b> <span style="color:#56f09a">Lv.${lv}/${s.costs.length}</span><small>${s.desc}</small></div><em>${l ? "MAX" : `\u25C6 ${u}`}</em></button>`;
    }).join("");
    this.shop.innerHTML = `<header><b>DRILL BAY \xB7 ${t.mk}</b><span>\u25C6 ${WD.score.gems}</span></header><div style="font-size:9px;color:#7fa3ba;letter-spacing:.12em;margin:2px 0 3px">DRILL RIGS (PRESS 6 TO CYCLE)</div>` + o + '<div style="font-size:9px;color:#7fa3ba;letter-spacing:.12em;margin:8px 0 3px;padding-top:6px;border-top:1px solid #16344d">CORE SALVAGE UPGRADES</div>' + i, this.shop.querySelectorAll("[data-dr]").forEach((s) => s.addEventListener("click", () => {
      WD.selectDrill(+s.dataset.dr) && this.renderShop();
    })), this.shop.querySelectorAll("[data-up]").forEach((s) => s.addEventListener("click", () => {
      WD.buyUpgrade(s.dataset.up).ok && this.renderShop();
    }));
  }
  rebuildTunnels(t) {
    for (; this.tunnelGrp.children.length; ) this.tunnelGrp.children.pop().geometry?.dispose?.();
    let b = DG.D.worlds.get(t.key);
    if (!b) {
      this.tunnelCount = 0;
      return;
    }
    let sc = b.F?.list?.length ? b.F.list.map((d) => [d.x, d.y, d.z, d.r * 1e3]) : (b.ev || []).filter((d) => d[5] & 1).map((d) => [d[0], d[1], d[2], d[3]]);
    if (this.tunnelCount = sc.length, !sc.length) return;
    let i = t.R || 1, pos = new THREE.InstancedMesh(this.tunnelGeo, this.tunnelMat, sc.length), e = new THREE.Matrix4(), r = new QU(), l = new V(), list = new V(), u = this.dist * 45e-4, pts = [];
    for (let y = 0; y < sc.length; y++) {
      let [q, m2, m, y2] = sc[y];
      list.set(q / i, m2 / i, m / i);
      let v = Math.max(y2 / 1e3 / i, u);
      if (l.setScalar(v), e.compose(list, r, l), pos.setMatrixAt(y, e), y > 0) {
        let [w, M, A] = sc[y - 1];
        Math.hypot(q - w, m2 - M, m - A) < 0.25 && pts.push(new V(w / i, M / i, A / i), list.clone());
      }
    }
    if (pos.instanceMatrix.needsUpdate = true, pos.renderOrder = 5, this.tunnelGrp.add(pos), pts.length) {
      let R = new THREE.BufferGeometry().setFromPoints(pts), p = new THREE.LineSegments(R, new THREE.LineBasicMaterial({ color: 16757575, transparent: true, opacity: 0.9, depthTest: false }));
      p.renderOrder = 6, this.tunnelGrp.add(p);
    }
  }
  rebuildTrail(line) {
    let n = trails.get(line.key) || [], b = n.length, i2 = n[b - 1], s = `${line.key}:${b}:${i2 ? i2.x.toFixed(4) + "," + i2.y.toFixed(4) + "," + i2.z.toFixed(4) : ""}`;
    if (s === this.trailSig) return b;
    this.trailSig = s;
    let a = line.R || 1, R = this.trailSurfBuf, arr = this.trailUnderBuf, c = a * 0.12 * (a * 0.12), u = 0, i = 0;
    for (let sig = 1; sig < b; sig++) {
      let ui = n[sig - 1], si = n[sig];
      if (Math.hypot(ui.x, ui.y, ui.z) > a * 1.015 || Math.hypot(si.x, si.y, si.z) > a * 1.015) continue;
      let g = si.x - ui.x, y = si.y - ui.y, v = si.z - ui.z;
      g * g + y * y + v * v > c || (ui.u || si.u ? i + 6 <= arr.length && (arr[i++] = ui.x / a, arr[i++] = ui.y / a, arr[i++] = ui.z / a, arr[i++] = si.x / a, arr[i++] = si.y / a, arr[i++] = si.z / a) : u + 6 <= R.length && (R[u++] = ui.x / a, R[u++] = ui.y / a, R[u++] = ui.z / a, R[u++] = si.x / a, R[u++] = si.y / a, R[u++] = si.z / a));
    }
    return this.trailSurfGeo.attributes.position.needsUpdate = true, this.trailSurfGeo.setDrawRange(0, u / 3), this.trailUnderGeo.attributes.position.needsUpdate = true, this.trailUnderGeo.setDrawRange(0, i / 3), b;
  }
  frame(t, b, h) {
    if (!this.active || !h || !this.scene) return;
    let i = S.F.b || S.nav;
    if (!i) return;
    let ui = this.cv, a = ui.getBoundingClientRect(), renderer = a.width, box = a.height;
    if (renderer < 10) return;
    let w = Math.min(1.25, devicePixelRatio || 1);
    (this.w !== renderer || this.h !== box) && (this.w = renderer, this.h = box, h.setPixelRatio(w), h.setSize(renderer, box, false), this.cam.aspect = renderer / box, this.cam.updateProjectionMatrix(), this.lb.width = renderer * w, this.lb.height = box * w), this.R = Math.max(0.01, i.R || 1);
    let u = S.mode === "WALK" || S.mode === "EVA" ? S.man.pos : S.pos, mScale = this._pn.copy(u).divideScalar(this.R);
    this.followMe && this.targetT.copy(mScale).multiplyScalar(1 + Math.max(0, S.under) / 2e3 / Math.max(1e-6, u.length()));
    let d = 1 - Math.exp(-t * 7);
    this.dist += (this.distT - this.dist) * d, this.target.lerp(this.targetT, d);
    let p = DG.D.worlds.get(i.key), m = p?.F?.list?.length || p?.ev?.length || 0, g = Math.round(Math.log2(Math.max(1e-6, this.dist)) * 2), W = `${i.key}:${m}:${g}`;
    W !== this.tunnelSig && (this.tunnelSig = W, this.rebuildTunnels(i));
    let v2 = this.rebuildTrail(i), w2 = 1 + 0.14 * Math.sin(b * 5), M = this.dist * 85e-4;
    this.meMesh.position.copy(mScale), this.meMesh.scale.setScalar(M * w2), this.meRing.position.copy(mScale), this.meRing.quaternion.copy(this.cam.quaternion), this.meRing.scale.setScalar(M * (1.2 + b * 0.8 % 1 * 1.4)), this.meRing.material.opacity = 1 - b * 0.8 % 1;
    let pn = (S.mode === "WALK" ? this._hd.copy(S.man.h) : this._hd.set(0, 0, -1).applyQuaternion(S.q)).normalize(), S2 = this.headGeo.attributes.position.array;
    S2[0] = mScale.x, S2[1] = mScale.y, S2[2] = mScale.z, S2[3] = mScale.x + pn.x * M * 3.8, S2[4] = mScale.y + pn.y * M * 3.8, S2[5] = mScale.z + pn.z * M * 3.8, this.headGeo.attributes.position.needsUpdate = true;
    let x2 = this._dir.copy(mScale);
    x2.lengthSq() < 1e-10 && x2.set(0, 1, 0), x2.normalize();
    let b2 = this._top.copy(x2).multiplyScalar(1);
    if (this.plumbLine.visible = S.under > 2 && mScale.length() < 1.005, this.plumbLine.visible) {
      let Te = this.plumbGeo.attributes.position.array;
      Te[0] = mScale.x, Te[1] = mScale.y, Te[2] = mScale.z, Te[3] = b2.x, Te[4] = b2.y, Te[5] = b2.z, this.plumbGeo.attributes.position.needsUpdate = true, this.plumbLine.computeLineDistances();
    }
    if (this.coreLine.visible = this.anyCoreGrp.visible || this.coreGrp.visible, this.coreLine.visible) {
      let Te = this.coreLineGeo.attributes.position.array;
      Te[0] = mScale.x, Te[1] = mScale.y, Te[2] = mScale.z, Te[3] = 0, Te[4] = 0, Te[5] = 0, this.coreLineGeo.attributes.position.needsUpdate = true, this.coreLine.computeLineDistances();
    }
    if (this.anyCoreGrp.visible) {
      let Te = Math.max((WORLDS[i.key]?.chamber?.R || 60) / 1e3 / this.R, this.dist * 0.022), cr = 1 + 0.14 * Math.sin(b * 4.5);
      this.anyCoreMesh.scale.setScalar(Te * cr), this.anyCoreRing.quaternion.copy(this.cam.quaternion), this.anyCoreRing.scale.setScalar(Te * (1.25 + b * 0.6 % 1 * 1.1)), this.anyCoreRingMat.opacity = (1 - b * 0.6 % 1) * 0.9;
    }
    i.qInv ? this.axesGrp.quaternion.copy(i.qInv) : this.axesGrp.quaternion.identity(), this.up.slerp(this.followMe ? tq.setFromUnitVectors(Y, x2) : tq.identity(), d), this.cam.up.copy(Y).applyQuaternion(this.up), this.cam.near = this.dist * 0.02, this.cam.far = this.dist * 4 + 8, this.cam.updateProjectionMatrix(), this.cam.position.set(Math.sin(this.az) * Math.cos(this.el), Math.sin(this.el), Math.cos(this.az) * Math.cos(this.el)).applyQuaternion(this.up).multiplyScalar(this.dist).add(this.target), this.cam.lookAt(this.target), this.cam.updateMatrixWorld(), h.render(this.scene, this.cam);
    let v = this.lb.getContext("2d");
    v.setTransform(w, 0, 0, w, 0, 0), v.clearRect(0, 0, renderer, box);
    let E = (Te) => {
      let x = Te.clone().project(this.cam);
      return x.z > 1 || x.z < -1 ? null : [(x.x * 0.5 + 0.5) * renderer, (0.5 - x.y * 0.5) * box];
    }, used = [[0, 0, 385, 48], [16, 56, 180, 56 + Math.min(360, Math.max(210, box - 110))]], R = (Te, bold, q, je = 0, ce = 4) => {
      let dy = E(Te);
      if (!dy) return;
      // a label never lies on another one, on the buttons or on the depth chart: it steps up or down, or stays away
      v.font = `${je ? 800 : 600} ${je ? 12 : 10.5}px ${FONT}`;
      let x0 = dy[0] + 7, x1 = dy[0] + 13 + v.measureText(bold).width, o = [0, 15, -15, 30, -30, 45, -45].find((o) => !used.some((q2) => x0 < q2[2] && x1 > q2[0] && dy[1] + ce + o - 11 < q2[3] && dy[1] + ce + o + 4 > q2[1]));
      if (o === undefined) return;
      ce += o, used.push([x0, dy[1] + ce - 11, x1, dy[1] + ce + 4]);
      dy && ( v.lineWidth = 3, v.strokeStyle = "rgba(3,8,15,.85)", v.strokeText(bold, dy[0] + 10, dy[1] + ce), v.fillStyle = q, v.fillText(bold, dy[0] + 10, dy[1] + ce));
    }, k = i.qInv || new QU();
    let Y2 = S.under > 2 ? S.under : 0, _ = FLOW.layerProgress(Y2), L = layerAt(i.key, _.frac), P = Math.round(clamp(_.frac * 100, 0, 100)), U = Y2 >= 1e3 ? (Y2 / 1e3).toFixed(2) + " km deep" : Math.round(Y2) + " m deep";
    if (R(mScale, Y2 > 2 ? `YOU \xB7 L${_.idx + 1} (${P}%)` : "YOU (SURFACE)", "#ff7ac8", 1, 14), Y2 > 4 && this.plumbLine.visible && R(b2, "ENTRY SURFACE", "#34d6f4", 0, -10), i.key === "gnosis") R(dirOf(80, 20, new V()).multiplyScalar(1.04), "CORE SHAFT", "#d088ff"), R(new V(0, 0, 0), "\u2622 CORE NUKE & HOLLOW", "#ff5252", 1, -8);
    else if (this.anyCoreGrp.visible) {
      let Te = Math.max(0, u.length() * 1e3);
      R(new V(0, 0, 0), `\u2622 CORE NUKE \xB7 ${F.dist(Te / 1e3)}`, "#ff5252", 1, -8);
    }
    R(new V(1.42, 0, 0).applyQuaternion(k), "+X", "#ff5e5e", 1), R(new V(0, 1.42, 0).applyQuaternion(k), "+Y", "#56f09a", 1), R(new V(0, 0, 1.42).applyQuaternion(k), "+Z", "#34d6f4", 1);          // last: YOU and the core come first
    let W2 = 16, z = 56, H = 164, I = Math.min(360, Math.max(210, box - 110)), F2 = layersFor(i.key), G = layerColors(i.key);
    v.fillStyle = "rgba(5,12,22,0.88)", v.strokeStyle = "rgba(52,214,244,0.42)", v.lineWidth = 1.2, v.fillRect(W2, z, H, I), v.strokeRect(W2, z, H, I), v.font = `800 10px ${FONT}`, v.fillStyle = "#eaf6ff", v.fillText(`${i.name.toUpperCase()} DEPTH`, W2 + 10, z + 18), v.font = `600 9.5px ${FONT}`, v.fillStyle = "#62e8ff", v.fillText(Y2 > 2 ? `L${_.idx + 1}/10 \xB7 ${P}% (${U})` : "ON SURFACE (0%)", W2 + 10, z + 32);
    let j = W2 + 10, q2 = z + 42, Q = H - 20, fe = I - 74, de = fe / 10;
    for (let Te = 0; Te < 10; Te++) {
      let Ke = q2 + Te * de, De = Y2 > 2 && Te === _.idx;
      v.fillStyle = Te === 9 ? "rgba(180,12,24,0.85)" : Te >= 6 ? "rgba(130,36,12,0.65)" : G[Te] || "#24526e", v.globalAlpha = De ? 0.95 : 0.42, v.fillRect(j, Ke, Q, de - 1), v.globalAlpha = 1, De && (v.strokeStyle = "#ffffff", v.lineWidth = 1.8, v.strokeRect(j, Ke, Q, de - 1)), v.font = `${De ? 800 : 600} 9px ${FONT}`, v.fillStyle = De ? "#ffffff" : Te === 9 ? "#ff9494" : "#cfe4f1";
      let je = Te === 9 ? "L10 \u2622 NUKE CORE" : `L${Te + 1} ${F2[Te]?.short || ""}`.slice(0, 18);
      v.fillText(je, j + 5, Ke + de * 0.66);
    }
    let ae = q2 + clamp(_.frac, 0, 1) * fe;
    v.strokeStyle = "#ff4fa3", v.lineWidth = 2.5, v.beginPath(), v.moveTo(j - 4, ae), v.lineTo(j + Q + 4, ae), v.stroke(), v.fillStyle = "#ff4fa3", v.beginPath(), v.arc(j + Q + 3, ae, 4.5, 0, Math.PI * 2), v.fill(), v.fillStyle = "#ffffff", v.beginPath(), v.arc(j + Q + 3, ae, 2, 0, Math.PI * 2), v.fill(), v.font = `700 9px ${FONT}`, v.fillStyle = "#8ae6ff";
    let K = _.idx < 9 ? `NEXT L${_.idx + 2}: ${F.dist(_.distToNextM / 1e3)}` : "AT CENTER CORE!";
    v.fillText(K, W2 + 10, z + I - 18), v.fillStyle = "#ff9470", v.fillText(`CORE: ${F.dist(Math.max(0, u.length()))}`, W2 + 10, z + I - 6), this.people.length = 0, FI.onMap(i, (tag, Ke, De, q, ce) => {
      let x = Ke.clone().divideScalar(this.R), col = E(x);
      if (!col) return;
      let $ = E(x.clone().normalize());
      if (!tag) {
        v.strokeStyle = q, v.globalAlpha = 0.8, v.lineWidth = 2, v.beginPath(), v.moveTo(col[0], col[1]), v.lineTo(col[0], col[1] - 22), v.stroke(), v.fillStyle = q, v.fillRect(col[0], col[1] - 22, 10, 7), v.globalAlpha = 1, De && R(x, De, q, 0, -20);
        return;
      }
      ce && $ && (v.strokeStyle = q, v.globalAlpha = 0.5, v.setLineDash([4, 4]), v.beginPath(), v.moveTo(col[0], col[1]), v.lineTo($[0], $[1]), v.stroke(), v.setLineDash([]), v.globalAlpha = 1);
      let s = (b * 0.9 + tag * 0.37) % 1;
      v.strokeStyle = q, v.lineWidth = 2, v.globalAlpha = 1 - s, v.beginPath(), v.arc(col[0], col[1], 6 + s * 18, 0, 7), v.stroke(), v.globalAlpha = 1, v.fillStyle = "#04101a", v.beginPath(), v.arc(col[0], col[1], 7.5, 0, 7), v.fill(), v.fillStyle = q, v.beginPath(), v.arc(col[0], col[1], 5.5, 0, 7), v.fill(), R(x, De, q, 1), this.people.push([tag, col[0], col[1], 14 + De.length * 7.3]);
    }), this.api.caption?.(`<b>${i.name}</b> \xB7 ${Y2 > 2 ? U : "SURFACE"} \xB7 ${this.tunnelCount || 0} nodes \xB7 <span style="color:#ff5e5e">X</span>${u.x.toFixed(1)} <span style="color:#56f09a">Y</span>${u.y.toFixed(1)} <span style="color:#34d6f4">Z</span>${u.z.toFixed(1)} km`);
  }
}

// Corner hint badge when deep underground
export function updateUnderBadge() {
  if (!document.body) return;
  let el = document.getElementById("under-hint");
  el || (el = document.createElement("button"), el.id = "under-hint", el.className = "off", el.innerHTML = "<b>INTERNAL MAP</b><span>TAB</span>", el.addEventListener("click", () => window.AX?.hud?.open("inside")), document.body.append(el));
  let show = S.mode === "WALK" && S.under > 12 && !S.dead && S.ui !== false && !window.AX?.hud?.isOpen;
  if (el.classList.toggle("off", !show), document.body.classList.toggle("under", show), show) {
    let o = `<b>MAP</b><span>${S.under >= 1e3 ? `${(S.under / 1e3).toFixed(1)}km` : `${Math.round(S.under)}m`} \xB7 M</span>`;
    el._h !== o && (el._h = o, el.innerHTML = o);
  }
}
