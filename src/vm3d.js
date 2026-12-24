// vm3d.js - dedicated transparent WebGL first-person 3D viewmodel renderer
// Renders all non-Doom 3D guns: existing public/ns/*.json models plus all 209 packed 3D arsenal models.
import * as THREE from 'three';

const VER = typeof __VERSION__ === 'string' ? __VERSION__ : '0';
const TRUE_VIEWMODEL_GAMES = new Set(['cs16', 'hl1', 'dod', 'ns1', 'bq', 'q1', 'q1hip', 'q1rog', 'q15']);
const PLUS_X_FORWARD_GAMES = new Set(['css', 'ns2']);
const MAX_CACHED_PACKED = 18;

function b64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
const b64ToF32 = b => new Float32Array(b64ToBytes(b).buffer);
const b64ToU16 = b => new Uint16Array(b64ToBytes(b).buffer);

function computeBounds(pos) {
  let mnx = 1e9, mny = 1e9, mnz = 1e9, mxx = -1e9, mxy = -1e9, mxz = -1e9;
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2];
    if (x < mnx) mnx = x; if (x > mxx) mxx = x;
    if (y < mny) mny = y; if (y > mxy) mxy = y;
    if (z < mnz) mnz = z; if (z > mxz) mxz = z;
  }
  return [[mnx, mny, mnz], [mxx, mxy, mxz]];
}

function decodePackedSubmesh(sm) {
  const geo = new THREE.BufferGeometry();
  const nv = sm.nv;
  const pq = new Uint16Array(b64ToBytes(sm.p).buffer);
  const pos = new Float32Array(nv * 3);
  const [x0, y0, z0] = sm.mn, [x1, y1, z1] = sm.mx;
  const dx = (x1 - x0) / 65535, dy = (y1 - y0) / 65535, dz = (z1 - z0) / 65535;
  for (let i = 0; i < nv; i++) {
    const j = i * 3;
    pos[j] = x0 + pq[j] * dx; pos[j + 1] = y0 + pq[j + 1] * dy; pos[j + 2] = z0 + pq[j + 2] * dz;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (sm.n) {
    const nq = new Int8Array(b64ToBytes(sm.n).buffer);
    const nrm = new Float32Array(nq.length);
    for (let i = 0; i < nq.length; i++) nrm[i] = nq[i] / 127;
    geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  } else geo.computeVertexNormals();
  if (sm.u) {
    const uq = new Uint16Array(b64ToBytes(sm.u).buffer);
    const uv = new Float32Array(nv * 2);
    const [u0, v0] = sm.un, [u1, v1] = sm.ux;
    const du = (u1 - u0) / 65535, dv = (v1 - v0) / 65535;
    for (let i = 0; i < nv; i++) {
      const j = i * 2;
      uv[j] = u0 + uq[j] * du; uv[j + 1] = v0 + uq[j + 1] * dv;
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  if (sm.i) {
    const ib = b64ToBytes(sm.i).buffer;
    geo.setIndex(new THREE.BufferAttribute(sm.i32 ? new Uint32Array(ib) : new Uint16Array(ib), 1));
  }
  return geo;
}

function disposeGroup(grp) {
  grp.traverse(o => {
    if (o.isMesh) {
      o.geometry?.dispose?.();
      if (Array.isArray(o.material)) o.material.forEach(m => m?.dispose?.());
      else o.material?.dispose?.();
    }
  });
}

export class VM3D {
  constructor() {
    const cv = this.cv = document.createElement('canvas');
    cv.id = 'vm3d';
    Object.assign(cv.style, {
      position: 'fixed', inset: '0', width: '100vw', height: '100vh',
      pointerEvents: 'none', zIndex: '2', display: 'none',
    });
    const ov = document.querySelector('#ov');
    if (ov) ov.before(cv); else document.body.append(cv);

    this.ren = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, powerPreference: 'high-performance' });
    this.ren.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.ren.setClearColor(0x000000, 0);
    this.ren.outputColorSpace = THREE.SRGBColorSpace;
    this.ren.toneMapping = THREE.ACESFilmicToneMapping;
    this.ren.toneMappingExposure = 1.25;

    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(74, innerWidth / innerHeight, 0.05, 200);

    // Crisp studio + world-matched lighting so 3D guns pop in space, caves, and daylight
    this.hemi = new THREE.HemisphereLight(0xd8ebff, 0x3b4858, 1.35);
    this.scene.add(this.hemi);
    this.key = new THREE.DirectionalLight(0xfff4e0, 1.9);
    this.key.position.set(2.5, 4.0, 3.0);
    this.scene.add(this.key);
    this.rim = new THREE.DirectionalLight(0x7fd4ff, 0.85);
    this.rim.position.set(-3.0, 1.2, -2.5);
    this.scene.add(this.rim);
    this.flashLight = new THREE.PointLight(0xffaa44, 0, 18);
    this.flashLight.position.set(0.3, -0.1, -1.6);
    this.scene.add(this.flashLight);

    this.groups = new Map();
    this.loading = new Map();
    this.texCache = new Map();
    this.lru = [];
    this.loader = new THREE.TextureLoader();
    this.vis = false;
    this.activeId = null;
    this.recoil = 0;
    this.flash = 0;
    this.bob = 0;
    this.dip = 0;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.ren.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }

  getTex(url) {
    let t = this.texCache.get(url);
    if (t) return t;
    t = this.loader.load(`${url}?v=${VER}`);
    t.colorSpace = THREE.SRGBColorSpace;
    t.flipY = false;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = Math.min(4, this.ren.capabilities.getMaxAnisotropy());
    this.texCache.set(url, t);
    return t;
  }

  touchLru(id) {
    const idx = this.lru.indexOf(id);
    if (idx >= 0) this.lru.splice(idx, 1);
    this.lru.push(id);
    while (this.lru.length > MAX_CACHED_PACKED) {
      const old = this.lru[0];
      if (old === this.activeId) { this.lru.push(this.lru.shift()); break; }
      this.lru.shift();
      const g = this.groups.get(old);
      if (g) {
        this.scene.remove(g);
        disposeGroup(g);
        this.groups.delete(old);
        this.loading.delete(old);
      }
    }
  }

  load(id) {
    if (this.groups.has(id) || this.loading.has(id)) return;
    const isPath = id.includes('/');
    const url = isPath ? `${id}?v=${VER}` : `ns/${id}.json?v=${VER}`;
    const p = fetch(url).then(r => {
      if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`);
      return r.json();
    }).then(data => {
      const root = new THREE.Group();
      root.visible = false;

      if (data.game === 'packed3d') {
        const inner = new THREE.Group();
        for (const s of data.s) {
          const g = decodePackedSubmesh(s);
          const map = s.tex ? this.getTex(s.tex) : null;
          const mat = new THREE.MeshStandardMaterial({
            map,
            color: map ? 0xffffff : 0x9ab0c4,
            roughness: 0.56,
            metalness: 0.26,
            side: THREE.DoubleSide,
            alphaTest: s.alpha ? 0.35 : 0,
          });
          inner.add(new THREE.Mesh(g, mat));
        }
        const box = new THREE.Box3().setFromObject(inner);
        const center = new THREE.Vector3(), size = new THREE.Vector3();
        box.getCenter(center); box.getSize(size);
        const gid = data.gid || '';
        const holder = new THREE.Group();
        if (TRUE_VIEWMODEL_GAMES.has(gid)) {
          const span = Math.max(size.x, size.y, size.z, 1);
          const k = 1.0 / (span * 0.045);
          inner.scale.setScalar(k);
          inner.position.set(0, 0, 0);
          if (gid === 'q1' || gid === 'q1hip' || gid === 'q1rog' || gid === 'q15') inner.position.set(0, 0.22, 0);
          holder.add(inner);
          const nb = new THREE.Box3().setFromObject(holder);
          const back = Math.max(0, nb.max.z + 0.35);
          holder.position.set(0, 0, -back);
          root.add(holder);
          root.userData.kind = 'packed_vm';
          root.userData.fov = 62;
          root.userData.basePos = [0, 0, -back];
        } else {
          const maxDim = Math.max(size.x, size.y, size.z, 0.001);
          const scale = 2.15 / maxDim;
          inner.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
          inner.scale.setScalar(scale);
          if (PLUS_X_FORWARD_GAMES.has(gid)) inner.rotation.y = Math.PI / 2;
          holder.rotation.y = 0.05;
          holder.position.set(0.46, -0.44, -1.65);
          holder.add(inner);
          root.add(holder);
          root.userData.kind = 'packed_norm';
          root.userData.fov = 56;
          root.userData.basePos = [0.46, -0.44, -1.65];
        }
      } else if (data.game === 'ns1') {
        for (const s of data.submeshes) {
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.BufferAttribute(b64ToF32(s.pos), 3));
          g.setAttribute('normal', new THREE.BufferAttribute(b64ToF32(s.norm), 3));
          g.setAttribute('uv', new THREE.BufferAttribute(b64ToF32(s.uv), 2));
          if (s.indexed && s.idx) g.setIndex(new THREE.BufferAttribute(b64ToU16(s.idx), 1));
          const map = this.loader.load(`${s.tex}?v=${VER}`);
          map.colorSpace = THREE.SRGBColorSpace;
          map.flipY = false;
          root.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({
            map, roughness: 0.58, metalness: 0.22, side: THREE.DoubleSide,
          })));
        }
        root.userData.kind = 'ns1';
        root.userData.fov = 74;
        root.userData.basePos = [0, 0, 0];
      } else if (data.game === 'cod4') {
        const [[mx0, my0, mz0], [mx1, my1, mz1]] = data.bounds;
        const cx = (mx0 + mx1) * 0.5, cy = (my0 + my1) * 0.5, cz = (mz0 + mz1) * 0.5;
        const span = Math.max(mx1 - mx0, my1 - my0, mz1 - mz0, 1e-4);
        const inner = new THREE.Group();
        for (const s of data.submeshes) {
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.BufferAttribute(b64ToF32(s.pos), 3));
          g.setAttribute('normal', new THREE.BufferAttribute(b64ToF32(s.norm), 3));
          g.setAttribute('uv', new THREE.BufferAttribute(b64ToF32(s.uv), 2));
          if (s.indexed && s.idx) g.setIndex(new THREE.BufferAttribute(b64ToU16(s.idx), 1));
          const map = this.loader.load(`${s.tex}?v=${VER}`);
          map.colorSpace = THREE.SRGBColorSpace;
          map.flipY = false;
          const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({
            map, roughness: 0.48, metalness: 0.42, side: THREE.DoubleSide,
          }));
          mesh.position.set(-cx, -cy, -cz);
          inner.add(mesh);
        }
        inner.scale.setScalar(1.56 / span);
        inner.rotation.set(0.01, 0.06, 0.0);
        inner.position.set(0.25, -0.20, -0.70);
        root.add(inner);
        root.userData.kind = 'cod4';
        root.userData.fov = 64;
        root.userData.basePos = [0, 0, 0];
      } else {
        const s = data.submeshes[0];
        const rawP = b64ToF32(s.pos), rawN = b64ToF32(s.norm);
        const pos = new Float32Array(rawP.length), norm = new Float32Array(rawN.length);
        for (let i = 0; i < rawP.length; i += 3) {
          pos[i] = -rawP[i + 1]; pos[i + 1] = rawP[i + 2]; pos[i + 2] = -rawP[i];
          norm[i] = -rawN[i + 1]; norm[i + 1] = rawN[i + 2]; norm[i + 2] = -rawN[i];
        }
        const [mn, mx] = computeBounds(pos);
        const cx = (mn[0] + mx[0]) * 0.5, cy = (mn[1] + mx[1]) * 0.5, cz = (mn[2] + mx[2]) * 0.5;
        const span = Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2], 1e-4);
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
        g.setAttribute('uv', new THREE.BufferAttribute(b64ToF32(s.uv), 2));
        g.setIndex(new THREE.BufferAttribute(b64ToU16(s.idx), 1));
        const map = this.loader.load(`${s.tex}?v=${VER}`);
        map.colorSpace = THREE.SRGBColorSpace;
        map.flipY = false;
        const matOpts = { map, roughness: 0.44, metalness: 0.45, side: THREE.DoubleSide };
        if (s.emi) {
          const emi = this.loader.load(`${s.emi}?v=${VER}`);
          emi.colorSpace = THREE.SRGBColorSpace;
          emi.flipY = false;
          matOpts.emissive = new THREE.Color(0xffffff);
          matOpts.emissiveMap = emi;
          matOpts.emissiveIntensity = 1.6;
        }
        const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial(matOpts));
        mesh.position.set(-cx, -cy, -cz);
        const inner = new THREE.Group();
        inner.add(mesh);
        inner.scale.setScalar(1.38 / span);
        inner.rotation.set(0.02, 0.14, 0.0);
        inner.position.set(0.32, -0.34, -1.22);
        root.add(inner);
        root.userData.kind = 'ns2';
        root.userData.fov = 58;
        root.userData.basePos = [0, 0, 0];
      }

      root.visible = this.activeId === id;
      this.scene.add(root);
      this.groups.set(id, root);
      if (isPath) this.touchLru(id);
    }).catch(err => console.warn('vm3d load failed', id, err));
    this.loading.set(id, p);
  }

  kick(amt = 1, flashColor = 0xffbb55, flashPower = 6) {
    this.recoil = Math.min(1.5, this.recoil + amt);
    if (flashPower > 0) {
      this.flash = 1;
      this.flashLight.color.setHex(flashColor);
      this.flashLight.intensity = flashPower;
    }
  }

  render(id, dt, time, moveAmt, dipAmt, worldLit = 1, flamethrowerHot = 0) {
    if (!id) {
      if (this.vis) { this.cv.style.display = 'none'; this.vis = false; }
      this.activeId = null;
      return;
    }
    this.load(id);
    if (!this.vis) { this.cv.style.display = 'block'; this.vis = true; }
    if (this.activeId !== id) {
      this.activeId = id;
      for (const [k, grp] of this.groups) grp.visible = k === id;
      if (id.includes('/')) this.touchLru(id);
      this.recoil = 0;
    }
    const grp = this.groups.get(id);
    if (!grp) return;

    this.recoil *= Math.exp(-dt * 12);
    this.flash = Math.max(0, this.flash - dt * 11);
    this.bob += (moveAmt - this.bob) * Math.min(1, dt * 10);
    this.dip += (dipAmt - this.dip) * Math.min(1, dt * 10);

    const ph = time * 5.2;
    const kind = grp.userData.kind;
    const isNS1 = kind === 'ns1';
    this.cam.fov = grp.userData.fov || 58;
    this.cam.near = isNS1 ? 0.5 : 0.05;
    this.cam.updateProjectionMatrix();

    if (isNS1) {
      const bx = Math.cos(ph) * this.bob * 0.42;
      const by = Math.abs(Math.sin(ph)) * this.bob * 0.34;
      grp.position.set(bx, -by - this.dip * 5.2, this.recoil * 2.2);
      grp.rotation.set(Math.max(0, this.recoil) * 0.08 - this.dip * 0.25, 0, 0);
      this.flashLight.position.set(4, -2, -16);
    } else if (kind === 'packed_vm') {
      const bx = Math.cos(ph) * this.bob * 0.014;
      const by = Math.abs(Math.sin(ph)) * this.bob * 0.011;
      grp.position.set(bx, -by - this.dip * 0.26, this.recoil * 0.12);
      grp.rotation.set(Math.max(0, this.recoil) * 0.11 - this.dip * 0.32, 0, 0);
      this.flashLight.position.set(0.28, -0.1, -1.3);
    } else if (kind === 'packed_norm') {
      const bx = Math.cos(ph) * this.bob * 0.018;
      const by = Math.abs(Math.sin(ph)) * this.bob * 0.014;
      grp.position.set(bx, -by - this.dip * 0.30, this.recoil * 0.14);
      grp.rotation.set(Math.max(0, this.recoil) * 0.14 - this.dip * 0.38, 0, 0);
      this.flashLight.position.set(0.32, -0.15, -1.7);
    } else {
      const bx = Math.cos(ph) * this.bob * 0.018;
      const by = Math.abs(Math.sin(ph)) * this.bob * 0.014;
      grp.position.set(bx, -by - this.dip * 0.32, this.recoil * 0.14);
      grp.rotation.set(Math.max(0, this.recoil) * 0.16 - this.dip * 0.42, 0, 0);
      this.flashLight.position.set(0.32, -0.15, -1.7);
    }

    const amb = 0.65 + 0.55 * Math.min(1, worldLit);
    this.hemi.intensity = amb * 1.3;
    this.key.intensity = amb * 1.85;
    if (flamethrowerHot > 0) {
      this.flashLight.color.setHex(0xff6618);
      this.flashLight.intensity = 4 + Math.random() * 6;
    } else {
      this.flashLight.intensity = this.flash * (isNS1 ? 18 : 6);
    }

    this.ren.render(this.scene, this.cam);
  }

  hide() {
    if (this.vis) { this.cv.style.display = 'none'; this.vis = false; }
    this.activeId = null;
  }
}
