// vm3d.js - dedicated transparent WebGL first-person 3D viewmodel renderer
// Renders LMG (NS1), Grenade Launcher (NS1), and Flamethrower (NS2) with zero wall clipping and crisp lighting.
import * as THREE from 'three';

const VER = typeof __VERSION__ === 'string' ? __VERSION__ : '0';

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

export class VM3D {
  constructor() {
    const cv = this.cv = document.createElement('canvas');
    cv.id = 'vm3d';
    Object.assign(cv.style, {
      position: 'fixed', inset: '0', width: '100vw', height: '100vh',
      pointerEvents: 'none', display: 'none',                                // no z-index: it comes before the panels in the page, so ammo and radar stay readable on top of the gun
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

  load(id) {
    if (this.groups.has(id) || this.loading.has(id)) return;
    const p = fetch(`ns/${id}.json?v=${VER}`).then(r => r.json()).then(data => {
      const loader = new THREE.TextureLoader();
      const root = new THREE.Group();
      root.visible = false;

      if (data.game === 'ns1') {
        // GoldSrc v_*.mdl: authored directly around player eye (0,0,0) looking down -Z!
        for (const s of data.submeshes) {
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.BufferAttribute(b64ToF32(s.pos), 3));
          g.setAttribute('normal', new THREE.BufferAttribute(b64ToF32(s.norm), 3));
          g.setAttribute('uv', new THREE.BufferAttribute(b64ToF32(s.uv), 2));
          if (s.indexed && s.idx) g.setIndex(new THREE.BufferAttribute(b64ToU16(s.idx), 1));
          const map = loader.load(`${s.tex}?v=${VER}`);
          map.colorSpace = THREE.SRGBColorSpace;
          map.flipY = false;
          const mat = new THREE.MeshStandardMaterial({
            map, roughness: 0.58, metalness: 0.22, side: THREE.DoubleSide,
          });
          root.add(new THREE.Mesh(g, mat));
        }
        root.userData.kind = 'ns1';
      } else if (data.game === 'cod4') {
        // Call of Duty 4 viewmodel XModel: barrel runs along -Z, +X right, +Y up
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
          const map = loader.load(`${s.tex}?v=${VER}`);
          map.colorSpace = THREE.SRGBColorSpace;
          map.flipY = false;
          const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({
            map, roughness: 0.48, metalness: 0.42, side: THREE.DoubleSide,
          }));
          mesh.position.set(-cx, -cy, -cz);
          inner.add(mesh);
        }
        inner.scale.setScalar(1.58 / span);
        inner.rotation.set(0.01, 0.06, 0.0);
        inner.position.set(0.30, -0.32, -1.10);
        root.add(inner);
        root.userData.kind = 'cod4';
      } else {
        // NS2 Spark flamethrower.model: convert Z-up (+X fwd, +Y left, +Z up) -> WebGL (-y, z, -x)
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

        const map = loader.load(`${s.tex}?v=${VER}`);
        map.colorSpace = THREE.SRGBColorSpace;
        map.flipY = false;
        const matOpts = { map, roughness: 0.44, metalness: 0.45, side: THREE.DoubleSide };
        if (s.emi) {
          const emi = loader.load(`${s.emi}?v=${VER}`);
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
        // Verified forward-facing FPS angle: muzzle points forward-left toward crosshair!
        inner.rotation.set(0.02, 0.14, 0.0);
        inner.position.set(0.32, -0.34, -1.22);
        root.add(inner);
        root.userData.kind = 'ns2';
      }

      this.scene.add(root);
      this.groups.set(id, root);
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
      this.recoil = 0;
    }
    const grp = this.groups.get(id);
    for (const g of this.groups.values()) g.visible = g === grp;             // every frame: the model may arrive after the gun was picked, and it used to stay hidden then
    if (!grp) { this.ren.clear(); return; }                                  // nothing yet: not the gun before it either

    this.recoil *= Math.exp(-dt * 12);
    this.flash = Math.max(0, this.flash - dt * 11);
    this.bob += (moveAmt - this.bob) * Math.min(1, dt * 10);
    this.dip += (dipAmt - this.dip) * Math.min(1, dt * 10);

    const ph = time * 5.2;
    // NS1 / CS 1.6 GoldSrc viewmodels sit directly around (0,0,0) in larger units; CoD4 & NS2 are normalized
    const isNS1 = grp.userData.kind === 'ns1';
    this.cam.fov = isNS1 ? 74 : grp.userData.kind === 'cod4' ? 58 : 58;
    this.cam.near = isNS1 ? 0.5 : 0.08;
    this.cam.updateProjectionMatrix();

    if (isNS1) {
      const bx = Math.cos(ph) * this.bob * 0.42;
      const by = Math.abs(Math.sin(ph)) * this.bob * 0.34;
      grp.position.set(bx, -by - this.dip * 5.2, this.recoil * 2.2);
      grp.rotation.set(Math.max(0, this.recoil) * 0.08 - this.dip * 0.25, 0, 0);
      this.flashLight.position.set(4, -2, -16);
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
