// axes.js - compact global universe X/Y/Z axis & orientation indicator on the HUD
import * as THREE from 'three';
import { S, cam } from './main.js';
import * as NYC from './nyc.js';

const V = THREE.Vector3, QU = THREE.Quaternion;
const invQ = new QU(), t1 = new V(), sunV = new V();
const AXES = [
  { v: new V(1, 0, 0), label: 'X', col: '#ff5e5e' },
  { v: new V(0, 1, 0), label: 'Y', col: '#56f09a' },
  { v: new V(0, 0, 1), label: 'Z', col: '#34d6f4' },
];
const NEG = [
  { v: new V(-1, 0, 0), col: 'rgba(255,94,94,.28)' },
  { v: new V(0, -1, 0), col: 'rgba(86,240,154,.28)' },
  { v: new V(0, 0, -1), col: 'rgba(52,214,244,.28)' },
];

let el, cv, cx, rd, world, hud, DPR = 1, lastTxt = '';
const SIZE = 92;

export function init(h, w) {
  hud = h; world = w;
  el = document.createElement('div');
  el.id = 'axes';
  el.className = 'off';
  cv = document.createElement('canvas');
  DPR = Math.min(2, devicePixelRatio || 1);
  cv.width = cv.height = SIZE * DPR;
  cv.style.width = cv.style.height = SIZE + 'px';
  cx = cv.getContext('2d');
  rd = document.createElement('div');
  rd.className = 'ax-rd';
  el.append(cv, rd);
  document.body.append(el);
}

const fmt = v => {
  const a = Math.abs(v);
  if (a >= 1e6) return (v / 1e6).toFixed(1) + 'M';
  if (a >= 1e3) return (v / 1e3).toFixed(1) + 'k';
  if (a >= 10) return v.toFixed(0);
  return v.toFixed(2);
};

export function update() {
  if (!el) return;
  const show = S.mode !== 'TITLE' && S.ui !== false && !NYC.state.active && !hud?.isOpen && !S.dead;
  el.classList.toggle('off', !show);
  if (!show) return;

  invQ.copy(cam.quaternion).invert();
  const c = SIZE / 2, R = 31;
  cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx.clearRect(0, 0, SIZE, SIZE);

  // Subtle compass disc & ring
  cx.beginPath();
  cx.arc(c, c, R + 10, 0, Math.PI * 2);
  cx.fillStyle = 'rgba(5,12,22,.56)';
  cx.fill();
  cx.strokeStyle = 'rgba(52,214,244,.22)';
  cx.lineWidth = 1;
  cx.stroke();

  // Subtle equatorial crosshairs
  cx.beginPath();
  cx.arc(c, c, R * .52, 0, Math.PI * 2);
  cx.strokeStyle = 'rgba(188,215,232,.08)';
  cx.stroke();

  // Dashed negative axes behind
  cx.setLineDash([2, 2]);
  cx.lineWidth = 1;
  for (const a of NEG) {
    t1.copy(a.v).applyQuaternion(invQ);
    cx.strokeStyle = a.col;
    cx.beginPath();
    cx.moveTo(c, c);
    cx.lineTo(c + t1.x * R * .72, c - t1.y * R * .72);
    cx.stroke();
  }
  cx.setLineDash([]);

  // Sort positive axes + Sun direction back-to-front by view Z (more negative z = closer to viewer in right-handed? No, camera looks down -Z, so +z points toward viewer!)
  const items = AXES.map(a => {
    const p = a.v.clone().applyQuaternion(invQ);
    return { kind: 'axis', label: a.label, col: a.col, x: p.x, y: p.y, z: p.z };
  });
  if (world?.sunDir && world.sunDir.lengthSq() > .01) {
    sunV.copy(world.sunDir).normalize().applyQuaternion(invQ);
    items.push({ kind: 'sun', label: '☉', col: '#ffd97a', x: sunV.x, y: sunV.y, z: sunV.z });
  }
  items.sort((a, b) => a.z - b.z);

  for (const it of items) {
    const px = c + it.x * R, py = c - it.y * R;
    const depth = THREE.MathUtils.clamp((it.z + 1) * .5, 0, 1);
    const alpha = .38 + .62 * depth;
    cx.globalAlpha = alpha;
    if (it.kind === 'sun') {
      cx.strokeStyle = 'rgba(255,217,122,.45)';
      cx.lineWidth = 1;
      cx.beginPath();
      cx.moveTo(c, c);
      cx.lineTo(px, py);
      cx.stroke();
      cx.fillStyle = it.col;
      cx.beginPath();
      cx.arc(px, py, 3.2 + depth * 1.2, 0, Math.PI * 2);
      cx.fill();
      cx.font = '700 8px "JetBrains Mono",monospace';
      cx.textAlign = 'center';
      cx.textBaseline = 'middle';
      cx.fillStyle = '#0a0800';
      cx.fillText('S', px, py + .3);
    } else {
      cx.strokeStyle = it.col;
      cx.lineWidth = 1.6 + depth * 1.1;
      cx.beginPath();
      cx.moveTo(c, c);
      cx.lineTo(px, py);
      cx.stroke();
      // Endpoint dot
      cx.fillStyle = it.col;
      cx.beginPath();
      cx.arc(px, py, 2.2 + depth * .9, 0, Math.PI * 2);
      cx.fill();
      // Label pushed slightly outward
      const lx = c + it.x * (R + 9), ly = c - it.y * (R + 9);
      cx.font = '800 9.5px "JetBrains Mono",monospace';
      cx.textAlign = 'center';
      cx.textBaseline = 'middle';
      cx.strokeStyle = 'rgba(3,8,15,.9)';
      cx.lineWidth = 2.6;
      cx.strokeText(it.label, lx, ly);
      cx.fillStyle = it.col;
      cx.fillText(it.label, lx, ly);
    }
  }
  cx.globalAlpha = 1;

  // Origin dot
  cx.fillStyle = '#eaf5fc';
  cx.beginPath();
  cx.arc(c, c, 2, 0, Math.PI * 2);
  cx.fill();

  // Live coordinates readout in current body/universe frame (km)
  const p = (S.mode === 'WALK' || S.mode === 'EVA') ? S.man.pos : S.pos;
  const tag = S.F.b ? S.F.b.name.toUpperCase().slice(0, 7) : 'UNIV';
  const txt = `${tag}\n<i class="ax-x">X</i>${fmt(p.x)} <i class="ax-y">Y</i>${fmt(p.y)} <i class="ax-z">Z</i>${fmt(p.z)}`;
  if (txt !== lastTxt) {
    lastTxt = txt;
    rd.innerHTML = `<div class="ax-b">${tag} km</div><div><b class="ax-x">X</b>${fmt(p.x)}</div><div><b class="ax-y">Y</b>${fmt(p.y)}</div><div><b class="ax-z">Z</b>${fmt(p.z)}</div>`;
  }
}
