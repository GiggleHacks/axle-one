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
  let arr = trails.get(bodyKey);
  if (!arr) trails.set(bodyKey, arr = []);
  const minDist = underground ? 0.0015 : Math.max(0.002, (R || 1000) * 0.0008);
  const last = arr[arr.length - 1];
  if (last) {
    const dx = p.x - last.x, dy = p.y - last.y, dz = p.z - last.z;
    if (last.u === !!underground && dx * dx + dy * dy + dz * dz < minDist * minDist) return;
  }
  arr.push({ x: p.x, y: p.y, z: p.z, u: !!underground });
  if (arr.length > MAX_TRAIL) arr.splice(0, arr.length - MAX_TRAIL);
}

export function clearTrail(bodyKey) {
  if (bodyKey) trails.delete(bodyKey);
  else trails.clear();
}

export class PlanetMap3D {
  constructor(cv, lb, api) {
    this.cv = cv;
    this.lb = lb;
    this.api = api;
    this.az = 0.7;
    this.el = 0.42;
    this.dist = 3.2;     // in units of planet radius R
    this.distT = 3.2;
    this.up = new THREE.Quaternion();
    this.target = new V();
    this.targetT = new V();
    this.followMe = false;
    this.xrayMode = 0;   // 0 = ghost shell, 1 = wireframe only, 2 = cutaway semi-solid
    this.active = false;
    this.bodyKey = null;
    this.R = 1;
    this.tunnelSig = '';
    this.pt = new Map();
    this.dirty = true;
    this.badge = null;
    this.people = [];          // [id, x, y] of everybody drawn, for the right click
    this.input();
  }

  initScene() {
    if (this.scene) return;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(42, 1, 0.0005, 100);
    this.root = new THREE.Group(); // scaled in normalized planet radii (1 = R)
    this.scene.add(this.root);

    this.scene.add(new THREE.AmbientLight(0x88b4d8, 0.7));
    const dl = new THREE.DirectionalLight(0xffffff, 1.4);
    dl.position.set(5, 3, 4);
    this.scene.add(dl);

    // Planet translucent outer shell + wireframe lat/lon grid
    const sg = new THREE.SphereGeometry(1, 48, 32);
    this.shellMat = new THREE.MeshPhongMaterial({
      color: 0x1a4966,
      emissive: 0x061926,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
      shininess: 35,
    });
    this.shell = new THREE.Mesh(sg, this.shellMat);
    this.shell.renderOrder = 1;
    this.root.add(this.shell);

    this.wireMat = new THREE.MeshBasicMaterial({
      color: 0x34d6f4,
      wireframe: true,
      transparent: true,
      opacity: 0.085,
      depthWrite: false,
    });
    this.wire = new THREE.Mesh(new THREE.SphereGeometry(1.001, 24, 16), this.wireMat);
    this.wire.renderOrder = 2;
    this.root.add(this.wire);

    // Equator ring
    const eqPts = [];
    for (let i = 0; i <= 96; i++) {
      const a = i / 96 * Math.PI * 2;
      eqPts.push(new V(Math.cos(a) * 1.005, 0, Math.sin(a) * 1.005));
    }
    this.eqLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(eqPts),
      new THREE.LineBasicMaterial({ color: 0x56c8f5, transparent: true, opacity: 0.42 })
    );
    this.root.add(this.eqLine);

    // Hollow core sphere for Planet Gnosis (0.45 R) + glowing ring + pole entrance marker
    this.coreGrp = new THREE.Group();
    this.coreGrp.visible = false;
    const coreMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 32, 20),
      new THREE.MeshBasicMaterial({ color: 0x9b59ff, transparent: true, opacity: 0.18, wireframe: true, depthWrite: false })
    );
    const coreSolid = new THREE.Mesh(
      new THREE.SphereGeometry(0.445, 28, 18),
      new THREE.MeshBasicMaterial({ color: 0x2c1054, transparent: true, opacity: 0.28, depthWrite: false })
    );
    const cn = dirOf(80, 20, new V());
    const shaftGeo = new THREE.BufferGeometry().setFromPoints([cn.clone().multiplyScalar(0.45), cn.clone().multiplyScalar(1.02)]);
    const shaftLine = new THREE.Line(shaftGeo, new THREE.LineBasicMaterial({ color: 0xd088ff, transparent: true, opacity: 0.7 }));
    this.coreGrp.add(coreSolid, coreMesh, shaftLine);
    this.root.add(this.coreGrp);

    // Planet core beacon (visible on EVERY solid world with a core, not just Gnosis)
    this.anyCoreGrp = new THREE.Group();
    this.anyCoreMat = new THREE.MeshBasicMaterial({ color: 0xffc845, transparent: true, opacity: 0.72, depthTest: false, depthWrite: false });
    this.anyCoreMesh = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), this.anyCoreMat);
    this.anyCoreMesh.renderOrder = 8;
    this.anyCoreRingMat = new THREE.MeshBasicMaterial({ color: 0xffe59a, side: THREE.DoubleSide, transparent: true, opacity: 0.85, depthTest: false, depthWrite: false });
    this.anyCoreRing = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.62, 36), this.anyCoreRingMat);
    this.anyCoreRing.renderOrder = 9;
    this.anyCoreGrp.add(this.anyCoreMesh, this.anyCoreRing);
    this.root.add(this.anyCoreGrp);

    // Direct guide line from player straight down to the planet's center (CORE)
    this.coreLineGeo = new THREE.BufferGeometry().setFromPoints([new V(), new V()]);
    this.coreLine = new THREE.Line(this.coreLineGeo, new THREE.LineDashedMaterial({ color: 0xffce54, dashSize: 0.03, gapSize: 0.02, transparent: true, opacity: 0.85, depthTest: false }));
    this.coreLine.renderOrder = 7;
    this.root.add(this.coreLine);

    // Global X / Y / Z axes through center (in body-local frame, rotated to match universe in frame)
    this.axesGrp = new THREE.Group();
    const mkAxis = (dir, col) => {
      const g = new THREE.BufferGeometry().setFromPoints([dir.clone().multiplyScalar(-1.28), dir.clone().multiplyScalar(1.38)]);
      return new THREE.Line(g, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.55 }));
    };
    this.axesGrp.add(mkAxis(new V(1, 0, 0), 0xff5e5e), mkAxis(new V(0, 1, 0), 0x56f09a), mkAxis(new V(0, 0, 1), 0x34d6f4));
    this.root.add(this.axesGrp);

    // Excavated tunnels container
    this.tunnelGrp = new THREE.Group();
    this.root.add(this.tunnelGrp);
    this.tunnelGeo = new THREE.SphereGeometry(1, 14, 10);
    this.tunnelMat = new THREE.MeshBasicMaterial({ color: 0xff8c2b, transparent: true, opacity: 0.72, depthWrite: false });
    this.tunnelWireMat = new THREE.MeshBasicMaterial({ color: 0xffd07a, wireframe: true, transparent: true, opacity: 0.48, depthWrite: false });

    // Player trail lines (surface = cyan, underground = glowing amber)
    this.trailSurfBuf = new Float32Array(MAX_TRAIL * 6);
    this.trailSurfGeo = new THREE.BufferGeometry();
    const sAttr = new THREE.BufferAttribute(this.trailSurfBuf, 3); sAttr.setUsage(THREE.DynamicDrawUsage);
    this.trailSurfGeo.setAttribute('position', sAttr); this.trailSurfGeo.setDrawRange(0, 0);
    this.trailSurfLine = new THREE.LineSegments(this.trailSurfGeo, new THREE.LineBasicMaterial({ color: 0x34d6f4, transparent: true, opacity: 0.85, depthTest: false }));
    this.trailSurfLine.frustumCulled = false; this.trailSurfLine.renderOrder = 6;
    this.root.add(this.trailSurfLine);

    this.trailUnderBuf = new Float32Array(MAX_TRAIL * 6);
    this.trailUnderGeo = new THREE.BufferGeometry();
    const uAttr = new THREE.BufferAttribute(this.trailUnderBuf, 3); uAttr.setUsage(THREE.DynamicDrawUsage);
    this.trailUnderGeo.setAttribute('position', uAttr); this.trailUnderGeo.setDrawRange(0, 0);
    this.trailUnderLine = new THREE.LineSegments(this.trailUnderGeo, new THREE.LineBasicMaterial({ color: 0xffc845, transparent: true, opacity: 0.96, depthTest: false }));
    this.trailUnderLine.frustumCulled = false; this.trailUnderLine.renderOrder = 7;
    this.root.add(this.trailUnderLine);
    this.trailSig = ''; this._pn = new V(); this._dir = new V(); this._top = new V(); this._hd = new V(); this._zero = new V(); this._axQ = new QU(); this._qTmp = new QU();

    // Plumb line from player straight up to planet surface overhead
    this.plumbGeo = new THREE.BufferGeometry().setFromPoints([new V(), new V()]);
    this.plumbLine = new THREE.Line(this.plumbGeo, new THREE.LineDashedMaterial({ color: 0xff7ad9, dashSize: 0.02, gapSize: 0.015, transparent: true, opacity: 0.85, depthTest: false }));
    this.plumbLine.renderOrder = 8;
    this.root.add(this.plumbLine);

    // Player marker + heading arrow
    this.meMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0xff4fa3, depthTest: false })
    );
    this.meMesh.renderOrder = 10;
    this.root.add(this.meMesh);

    this.meRing = new THREE.Mesh(
      new THREE.RingGeometry(1.35, 1.62, 32),
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthTest: false })
    );
    this.meRing.renderOrder = 10;
    this.root.add(this.meRing);

    this.headGeo = new THREE.BufferGeometry().setFromPoints([new V(), new V(0, 0, 1)]);
    this.headLine = new THREE.Line(this.headGeo, new THREE.LineBasicMaterial({ color: 0xffffff, depthTest: false }));
    this.headLine.renderOrder = 11;
    this.root.add(this.headLine);
  }

  input() {
    const c = this.cv, P = this.pt;
    let pinch = 0;
    c.addEventListener('pointerdown', e => {
      if (!this.active) return;
      c.setPointerCapture(e.pointerId);
      P.set(e.pointerId, [e.clientX, e.clientY]);
      pinch = 0;
    });
    c.addEventListener('pointermove', e => {
      if (!this.active) return;
      const p = P.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p[0], dy = e.clientY - p[1];
      p[0] = e.clientX; p[1] = e.clientY;
      if (P.size === 2) {
        const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch) this.zoom(pinch / d);
        pinch = d;
        return;
      }
      this.az -= dx * 0.007;
      this.el = clamp(this.el + dy * 0.006, -1.48, 1.48);
    });
    c.addEventListener('contextmenu', e => { if (!this.active) return; e.preventDefault(); e.stopImmediatePropagation(); this.ask(e); });
    let from = null; c.addEventListener('pointerdown', e => { from = [e.clientX, e.clientY]; }); c.addEventListener('pointerup', e => { if (this.active && from && e.button === 0 && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 5) this.ask(e); });
    const up = e => { P.delete(e.pointerId); };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', e => {
      if (!this.active) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      this.zoom(Math.exp(clamp(e.deltaY / 100, -3, 3) * 0.22));
    }, { passive: false, capture: true });
  }

  // the menu of whoever is under the pointer
  ask(e) { const r = this.cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let hit = null, d = 30; for (const [id, px, py, w] of this.people) { const q = Math.hypot(Math.max(0, x - px - w, px - x), y - py); if (q < d) { d = q; hit = id; } } if (hit) FI.openMenu(hit, e.clientX, e.clientY); }

  zoom(k) {
    this.distT = clamp(this.distT * k, 0.09 / this.R, 6.0);
  }

  applyXray() {
    if (!this.shellMat) return;
    if (this.xrayMode === 0) {
      this.shellMat.opacity = 0.16;
      this.wireMat.opacity = 0.14;
      this.shell.visible = true;
    } else if (this.xrayMode === 1) {
      this.shell.visible = false;
      this.wireMat.opacity = 0.28;
    } else {
      this.shellMat.opacity = 0.42;
      this.wireMat.opacity = 0.20;
      this.shell.visible = true;
    }
  }

  cycleXray() {
    this.xrayMode = (this.xrayMode + 1) % 3;
    this.applyXray();
    return ['GHOST', 'WIREFRAME', 'SHELL'][this.xrayMode];
  }

  centerOnMe() {
    const b = S.F.b || S.nav;
    if (!b) return;
    this.bodyKey = b.key;
    this.R = b.R || 1;
    const p = (S.mode === 'WALK' || S.mode === 'EVA') ? S.man.pos : S.pos;
    this.targetT.copy(p).divideScalar(this.R);
    this.followMe = true;
    // Zoom nicely into the burrow area if underground, or close surface view otherwise
    // The whole way up fits in, and whoever else is down there within reason
    let wide = Math.max(60, S.under) / 1000;
    for (const o of mp.others.values()) if (o.s && o.body === b && o.mode === 2 && o.apart < Math.max(3000, S.under * 6)) wide = Math.max(wide, o.apart / 1000);
    this.distT = S.under > 2 ? clamp(wide * 3.1 / this.R, 0.0001, 3.2) : clamp(wide * 4 / this.R, 0.0004, 0.45);
    this.el = 0.22;
  }

  wholePlanet() {
    this.followMe = false;
    this.targetT.set(0, 0, 0);
    this.distT = 3.7;
    this.el = 0.42;
  }

  open() {
    this.initScene();
    this.active = true;
    const b = S.F.b || S.nav;
    if (b && b.key !== this.bodyKey) {
      this.bodyKey = b.key;
      this.R = Math.max(0.01, b.R || 1);
      this.tunnelSig = '';
      this.trailSig = '';
    }
    this.coreGrp.visible = b?.key === 'gnosis';
    const def = b && WORLDS[b.key];
    this.anyCoreGrp.visible = !!b && b.key !== 'gnosis' && !b.gas && b.type !== 'star' && (!!def || b.type === 'planet' || b.type === 'moon');
    const cCol = def?.chamber?.heart?.color || '#ffc845';
    this.anyCoreMat.color.set(cCol);
    this.anyCoreRingMat.color.set(cCol);
    if (b) {
      const col = b.d?.color ? new THREE.Color(...b.d.color) : new THREE.Color(0x1f5f82);
      this.shellMat.color.copy(col);
    }
    this.applyXray();
    this.mountShop();
    if (S.under > 2) this.centerOnMe();
    else this.wholePlanet();
    this.dist = this.distT * 1.15;
    this.target.copy(this.targetT);
  }

  close() {
    this.active = false;
    if (this.shop) { this.shop.querySelector(':focus')?.blur?.(); this.shop.classList.add('off'); }
  }

  mountShop() {
    if (!document.body) return;
    if (!this.shop) {
      const css = document.createElement('style');
      css.textContent = `#dshop{position:fixed;right:max(18px,3vw);top:116px;bottom:auto;z-index:55;width:224px;max-height:calc(100dvh - 208px);overflow-y:auto;background:rgba(6,13,22,.92);border:1px solid #28597f;border-radius:7px;padding:8px 9px;font:600 10px/1.3 "JetBrains Mono",monospace;color:#d6e9f6;box-shadow:0 12px 34px rgba(0,0,0,.65);pointer-events:auto}#dshop.off{display:none}#dshop header{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;padding-bottom:5px;border-bottom:1px solid #16344d}#dshop header b{font-size:10.5px;color:#fff;letter-spacing:.1em}#dshop header span{color:#ffce54;font-weight:800}#dshop button{width:100%;display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:4px;padding:5px 7px;border:1px solid #1f4a6b;border-radius:4px;background:#0a1929;color:#cfe4f1;font:inherit;cursor:pointer;text-align:left}#dshop button:hover:not(:disabled){border-color:#56f09a;background:#10293d;color:#fff}#dshop button:disabled{opacity:.48;cursor:default}#dshop button small{display:block;font-size:9px;color:#7fa3ba;font-weight:500}#dshop button em{font-style:normal;font-weight:800;color:#ffce54;white-space:nowrap}@media(max-width:700px){#dshop{top:auto;bottom:68px;right:10px;width:200px;max-height:42dvh}}`;
      document.head.append(css);
      const el = Object.assign(document.createElement('div'), { id: 'dshop' });
      el.addEventListener('pointerdown', e => e.stopPropagation());
      el.addEventListener('wheel', e => e.stopPropagation());
      document.body.append(el);
      this.shop = el;
    }
    this.shop.classList.remove('off');
    this.renderShop();
  }

  renderShop() {
    if (!this.shop) return;
    const T = WD.tierFor(FLOW.depthFrac(S.under));
    this.shop.innerHTML = `<header><b>DRILL SHOP · ${T.mk}</b><span>◆ ${WD.score.gems}</span></header>` +
      WD.UPGRADES.map(u => {
        const lv = WD.upgrades[u.id] || 0, c = WD.upCost(u.id), max = !Number.isFinite(c), ok = !max && WD.score.gems >= c;
        return `<button data-up="${u.id}" ${ok ? '' : 'disabled'}><div><b>${u.name}</b> <span style="color:#56f09a">Lv.${lv}/${u.costs.length}</span><small>${u.desc}</small></div><em>${max ? 'MAX' : `◆ ${c}`}</em></button>`;
      }).join('');
    this.shop.querySelectorAll('[data-up]').forEach(btn => btn.addEventListener('click', () => {
      const r = WD.buyUpgrade(btn.dataset.up);
      if (r.ok) this.renderShop();
    }));
  }

  rebuildTunnels(b) {
    while (this.tunnelGrp.children.length) {
      const ch = this.tunnelGrp.children.pop();
      ch.geometry?.dispose?.();
    }
    const W = DG.D.worlds.get(b.key);
    if (!W) { this.tunnelCount = 0; return; }
    const list = W.F?.list?.length ? W.F.list.map(c => [c.x, c.y, c.z, c.r * 1000]) : (W.ev || []).filter(e => e[5] & 1).map(e => [e[0], e[1], e[2], e[3]]);
    this.tunnelCount = list.length;
    if (!list.length) return;
    const R = b.R || 1;
    // Build InstancedMesh for excavated cavities (exact scaled positions) + crisp connecting line segments
    const inst = new THREE.InstancedMesh(this.tunnelGeo, this.tunnelMat, list.length);
    const m4 = new THREE.Matrix4(), q = new QU(), sc = new V(), pos = new V();
    const minRad = this.dist * 0.0045;
    const pts = [];
    for (let i = 0; i < list.length; i++) {
      const [x, y, z, radM] = list[i];
      pos.set(x / R, y / R, z / R);
      const sr = Math.max((radM / 1000) / R, minRad);
      sc.setScalar(sr);
      m4.compose(pos, q, sc);
      inst.setMatrixAt(i, m4);
      if (i > 0) {
        const [px, py, pz] = list[i - 1];
        const d = Math.hypot(x - px, y - py, z - pz);
        if (d < 0.25) {
          pts.push(new V(px / R, py / R, pz / R), pos.clone());
        }
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.renderOrder = 5;
    this.tunnelGrp.add(inst);
    if (pts.length) {
      const lg = new THREE.BufferGeometry().setFromPoints(pts);
      const line = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.9, depthTest: false }));
      line.renderOrder = 6;
      this.tunnelGrp.add(line);
    }
  }

  rebuildTrail(b) {
    const arr = trails.get(b.key) || [], n = arr.length, last = arr[n - 1];
    const sig = `${b.key}:${n}:${last ? last.x.toFixed(4) + ',' + last.y.toFixed(4) + ',' + last.z.toFixed(4) : ''}`;
    if (sig === this.trailSig) return n;
    this.trailSig = sig;
    const R = b.R || 1, sb = this.trailSurfBuf, ub = this.trailUnderBuf;
    let si = 0, ui = 0;
    for (let i = 1; i < n; i++) {
      const a = arr[i - 1], c = arr[i];
      if (a.u || c.u) {
        if (ui + 6 <= ub.length) { ub[ui++] = a.x / R; ub[ui++] = a.y / R; ub[ui++] = a.z / R; ub[ui++] = c.x / R; ub[ui++] = c.y / R; ub[ui++] = c.z / R; }
      } else {
        if (si + 6 <= sb.length) { sb[si++] = a.x / R; sb[si++] = a.y / R; sb[si++] = a.z / R; sb[si++] = c.x / R; sb[si++] = c.y / R; sb[si++] = c.z / R; }
      }
    }
    this.trailSurfGeo.attributes.position.needsUpdate = true;
    this.trailSurfGeo.setDrawRange(0, si / 3);
    this.trailUnderGeo.attributes.position.needsUpdate = true;
    this.trailUnderGeo.setDrawRange(0, ui / 3);
    return n;
  }

  frame(dt, time, renderer) {
    if (!this.active || !renderer || !this.scene) return;
    const b = S.F.b || S.nav;
    if (!b) return;
    const c = this.cv, box = c.getBoundingClientRect(), w = box.width, h = box.height;
    if (w < 10) return;
    const pr = Math.min(1.25, devicePixelRatio || 1);
    if (this.w !== w || this.h !== h) {
      this.w = w; this.h = h;
      renderer.setPixelRatio(pr);
      renderer.setSize(w, h, false);
      this.cam.aspect = w / h;
      this.cam.updateProjectionMatrix();
      this.lb.width = w * pr;
      this.lb.height = h * pr;
    }

    this.R = Math.max(0.01, b.R || 1);
    const p = (S.mode === 'WALK' || S.mode === 'EVA') ? S.man.pos : S.pos;
    const pn = this._pn.copy(p).divideScalar(this.R);
    if (this.followMe) this.targetT.copy(pn).multiplyScalar(1 + Math.max(0, S.under) / 2000 / Math.max(1e-6, p.length()));
    const ease = 1 - Math.exp(-dt * 7);
    this.dist += (this.distT - this.dist) * ease;
    this.target.lerp(this.targetT, ease);

    // Rebuild tunnels when count or zoom band changes
    const W = DG.D.worlds.get(b.key);
    const nTun = W?.F?.list?.length || W?.ev?.length || 0;
    const zoomBand = Math.round(Math.log2(Math.max(1e-6, this.dist)) * 2);
    const sig = `${b.key}:${nTun}:${zoomBand}`;
    if (sig !== this.tunnelSig) {
      this.tunnelSig = sig;
      this.rebuildTunnels(b);
    }

    const nTrail = this.rebuildTrail(b);

    // Update player marker, heading arrow & surface plumb line (zero allocations)
    const pulse = 1 + 0.14 * Math.sin(time * 5);
    const mScale = this.dist * 0.0085;
    this.meMesh.position.copy(pn);
    this.meMesh.scale.setScalar(mScale * pulse);

    this.meRing.position.copy(pn);
    this.meRing.quaternion.copy(this.cam.quaternion);
    this.meRing.scale.setScalar(mScale * (1.2 + ((time * 0.8) % 1) * 1.4));
    this.meRing.material.opacity = 1 - ((time * 0.8) % 1);

    // Heading arrow
    const hd = (S.mode === 'WALK' ? this._hd.copy(S.man.h) : this._hd.set(0, 0, -1).applyQuaternion(S.q)).normalize();
    const ha = this.headGeo.attributes.position.array;
    ha[0] = pn.x; ha[1] = pn.y; ha[2] = pn.z;
    ha[3] = pn.x + hd.x * mScale * 3.8; ha[4] = pn.y + hd.y * mScale * 3.8; ha[5] = pn.z + hd.z * mScale * 3.8;
    this.headGeo.attributes.position.needsUpdate = true;

    // Radial plumb line from player up to surface (r = 1.0)
    const dir = this._dir.copy(pn).normalize(), top = this._top.copy(dir).multiplyScalar(pn.length() + Math.max(0, S.under) / 1000 / this.R);
    const pa = this.plumbGeo.attributes.position.array;
    pa[0] = pn.x; pa[1] = pn.y; pa[2] = pn.z; pa[3] = top.x; pa[4] = top.y; pa[5] = top.z;
    this.plumbGeo.attributes.position.needsUpdate = true;
    this.plumbLine.computeLineDistances();

    // Direct dashed line from player straight to core center (0,0,0) + pulsing core marker
    this.coreLine.visible = this.anyCoreGrp.visible || this.coreGrp.visible;
    if (this.coreLine.visible) {
      const ca = this.coreLineGeo.attributes.position.array;
      ca[0] = pn.x; ca[1] = pn.y; ca[2] = pn.z; ca[3] = 0; ca[4] = 0; ca[5] = 0;
      this.coreLineGeo.attributes.position.needsUpdate = true;
      this.coreLine.computeLineDistances();
    }
    if (this.anyCoreGrp.visible) {
      const cr = Math.max((WORLDS[b.key]?.chamber?.R || 60) / 1000 / this.R, this.dist * 0.022);
      const beat = 1 + 0.14 * Math.sin(time * 4.5);
      this.anyCoreMesh.scale.setScalar(cr * beat);
      this.anyCoreRing.quaternion.copy(this.cam.quaternion);
      this.anyCoreRing.scale.setScalar(cr * (1.25 + ((time * 0.6) % 1) * 1.1));
      this.anyCoreRingMat.opacity = (1 - ((time * 0.6) % 1)) * 0.9;
    }

    // Align global axes inside planet map with universe X/Y/Z
    if (b.qInv) this.axesGrp.quaternion.copy(b.qInv);
    else this.axesGrp.quaternion.identity();

    // Place camera
    // Beside a burrow up is up: the sky at the top of the picture, the core at the bottom
    this.up.slerp(this.followMe ? tq.setFromUnitVectors(Y, dir) : tq.identity(), ease);
    this.cam.up.copy(Y).applyQuaternion(this.up);
    this.cam.near = this.dist * 0.02; this.cam.far = this.dist * 4 + 8; this.cam.updateProjectionMatrix();
    this.cam.position.set(
      Math.sin(this.az) * Math.cos(this.el),
      Math.sin(this.el),
      Math.cos(this.az) * Math.cos(this.el)
    ).applyQuaternion(this.up).multiplyScalar(this.dist).add(this.target);
    this.cam.lookAt(this.target);
    this.cam.updateMatrixWorld();

    renderer.render(this.scene, this.cam);

    // 2D labels overlay
    const x = this.lb.getContext('2d');
    x.setTransform(pr, 0, 0, pr, 0, 0);
    x.clearRect(0, 0, w, h);
    const proj = v => {
      const q = v.clone().project(this.cam);
      return q.z > 1 || q.z < -1 ? null : [(q.x * 0.5 + 0.5) * w, (0.5 - q.y * 0.5) * h];
    };
    const tag = (v, text, col, bold = 0, dy = 4) => {
      const pt = proj(v);
      if (!pt) return;
      x.font = `${bold ? 800 : 600} ${bold ? 12 : 10.5}px ${FONT}`;
      x.lineWidth = 3;
      x.strokeStyle = 'rgba(3,8,15,.85)';
      x.strokeText(text, pt[0] + 10, pt[1] + dy);
      x.fillStyle = col;
      x.fillText(text, pt[0] + 10, pt[1] + dy);
    };

    // Axis labels
    const axQ = b.qInv || new QU();
    tag(new V(1.42, 0, 0).applyQuaternion(axQ), '+X', '#ff5e5e', 1);
    tag(new V(0, 1.42, 0).applyQuaternion(axQ), '+Y', '#56f09a', 1);
    tag(new V(0, 0, 1.42).applyQuaternion(axQ), '+Z', '#34d6f4', 1);

    // Surface anchor & player label (offset vertically so they never collide)
    const depthM = S.under > 2 ? S.under : 0;
    const depthStr = depthM >= 1000 ? (depthM / 1000).toFixed(2) + ' km deep' : Math.round(depthM) + ' m deep';
    tag(pn, depthM > 2 ? `YOU (${depthStr})` : 'YOU', '#ff7ac8', 1, 14);
    if (depthM > 4) tag(top, 'SURFACE', '#34d6f4', 0, -10);
    if (b.key === 'gnosis') {
      tag(dirOf(80, 20, new V()).multiplyScalar(1.04), 'CORE SHAFT', '#d088ff');
      tag(new V(0, 0, 0), 'HOLLOW CORE', '#b47aff');
    } else if (this.anyCoreGrp.visible) {
      const chR = WORLDS[b.key]?.chamber?.R || 0;
      const toCore = Math.max(0, p.length() * 1000 - chR);
      tag(new V(0, 0, 0), `CORE · ${F.dist(toCore / 1000)}`, WORLDS[b.key]?.chamber?.heart?.color || '#ffce54', 1, -8);
    }

    // everybody else on this world, now: a dot that rings when you hear its beep, a name, how deep. Holes with somebody in them have a stake over them
    this.people.length = 0;
    FI.onMap(b, (id, p, text, col, deep) => {
      const v = p.clone().divideScalar(this.R), q = proj(v); if (!q) return; const s = proj(v.clone().normalize());
      if (!id) { x.strokeStyle = col; x.globalAlpha = .8; x.lineWidth = 2; x.beginPath(); x.moveTo(q[0], q[1]); x.lineTo(q[0], q[1] - 22); x.stroke(); x.fillStyle = col; x.fillRect(q[0], q[1] - 22, 10, 7); x.globalAlpha = 1; if (text) tag(v, text, col, 0, -20); return; }
      if (deep && s) { x.strokeStyle = col; x.globalAlpha = .5; x.setLineDash([4, 4]); x.beginPath(); x.moveTo(q[0], q[1]); x.lineTo(s[0], s[1]); x.stroke(); x.setLineDash([]); x.globalAlpha = 1; }
      const k = (time * .9 + id * .37) % 1; x.strokeStyle = col; x.lineWidth = 2; x.globalAlpha = 1 - k; x.beginPath(); x.arc(q[0], q[1], 6 + k * 18, 0, 7); x.stroke(); x.globalAlpha = 1; x.fillStyle = '#04101a'; x.beginPath(); x.arc(q[0], q[1], 7.5, 0, 7); x.fill(); x.fillStyle = col; x.beginPath(); x.arc(q[0], q[1], 5.5, 0, 7); x.fill(); tag(v, text, col, 1); this.people.push([id, q[0], q[1], 14 + text.length * 7.3]);
    });

    // Caption bar update (concise telemetry)
    this.api.caption?.(
      `<b>${b.name}</b> · ${depthM > 2 ? depthStr : 'SURFACE'} · ${this.tunnelCount || 0} nodes · ` +
      `<span style="color:#ff5e5e">X</span>${p.x.toFixed(1)} <span style="color:#56f09a">Y</span>${p.y.toFixed(1)} <span style="color:#34d6f4">Z</span>${p.z.toFixed(1)} km`
    );
  }
}

// Corner hint badge when deep underground
export function updateUnderBadge() {
  if (!document.body) return;
  let el = document.getElementById('under-hint');
  if (!el) {
    el = document.createElement('button');
    el.id = 'under-hint';
    el.className = 'off';
    el.innerHTML = '<b>INTERNAL MAP</b><span>TAB</span>';
    el.addEventListener('click', () => window.AX?.hud?.open('inside'));
    document.body.append(el);
  }
  const show = S.mode === 'WALK' && S.under > 12 && !S.dead && S.ui !== false && !window.AX?.hud?.isOpen;
  el.classList.toggle('off', !show); document.body.classList.toggle('under', show);          // the night vision button makes room for it
  if (show) {
    const d = S.under >= 1000 ? `${(S.under / 1000).toFixed(1)}km` : `${Math.round(S.under)}m`;
    const t = `<b>MAP</b><span>${d} · TAB</span>`;
    if (el._h !== t) { el._h = t; el.innerHTML = t; }
  }
}
