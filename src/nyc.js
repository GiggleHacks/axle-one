// nyc.js v1.0 - seamless integration of the full BikeNYC offline New York City world on Earth.
// Mounts the authentic BikeNYC engine (public/nyc/) with all original assets, map, shaders, cars, pedestrians and interiors.
import * as geo from './geo.js';
import * as snd from './audio.js';
import { dirOf, bodies } from './ephem.js';
import * as M from './main.js';
import { S } from './main.js';

// Exact bounds of the BikeNYC Manhattan map (world/manifest.json origin 40.7233, -74.0003)
export const NYC_ORIGIN = { lat: 40.7233, lon: -74.0003 };
export const NYC_BOUNDS = {
  // Core area: auto-enter when descending very low over Manhattan
  core: { lat0: 40.695, lat1: 40.872, lon0: -74.028, lon1: -73.918 },
  // Outer area: show prompt button when flying nearby
  outer: { lat0: 40.665, lat1: 40.895, lon0: -74.060, lon1: -73.880 },
};

// Famous NYC spots aligned with BikeNYC's own landmarks
export const NYC_SITES = [
  ['earth', 'New York City', 40.7411, -73.9897, 2.2],
  ['earth', 'Manhattan, New York', 40.7579, -73.9855, 2.2],
  ['earth', 'Flatiron Building, New York', 40.7411, -73.9897, 1.2],
  ['earth', 'Times Square, New York', 40.7579, -73.9855, 1.2],
  ['earth', 'Central Park, New York', 40.7681, -73.9816, 1.4],
  ['earth', 'Wall Street, New York', 40.7072, -74.0105, 1.2],
  ['earth', 'Brooklyn Bridge, New York', 40.7130, -74.0042, 1.2],
  ['earth', 'Grand Central, New York', 40.7520, -73.9773, 1.2],
  ['earth', 'SoHo, New York', 40.7246, -73.9987, 1.2],
  ['earth', 'West Village, New York', 40.7352, -74.0046, 1.2],
  ['earth', 'Midtown, New York', 40.7587, -73.9787, 1.2],
  ['earth', 'High Line, New York', 40.7397, -74.0071, 1.2],
  ['earth', 'Chinatown, New York', 40.7157, -73.9981, 1.2],
  ['earth', 'East Village, New York', 40.7286, -73.9873, 1.2],
  ['earth', 'Harlem, New York', 40.8101, -73.9500, 1.4],
];

const LANDMARK_NAMES = new Set(NYC_SITES.map(s => s[1]));

export const isNYCSite = name => !!name && (LANDMARK_NAMES.has(name) || /^(new york|new york city|manhattan)$/i.test(String(name).trim()));

export function inBox(lat, lon, box) {
  return lat >= box.lat0 && lat <= box.lat1 && lon >= box.lon0 && lon <= box.lon1;
}

export function overNYC(lat = S.lat, lon = S.lon, alt = S.navAlt, nav = S.nav) {
  if (!nav || nav.key !== 'earth' || S.sea || S.mode === 'TITLE') return false;
  return alt < 12 && inBox(lat, lon, NYC_BOUNDS.outer);
}

export function overCoreNYC(lat = S.lat, lon = S.lon, alt = S.navAlt, nav = S.nav) {
  if (!nav || nav.key !== 'earth' || S.sea || S.mode === 'TITLE') return false;
  return inBox(lat, lon, NYC_BOUNDS.core);
}

// Compute BikeNYC's local (x, z) metres from WGS84 lat/lon (matching BikeNYC's UTM Zone 18N projection)
const D = Math.PI / 180;
const K0 = 0.9996;
const LON0 = -75 * D;
const FE = 5e5;
const F = 1 / 298.257223563;
const N = F / (2 - F);
const E1 = Math.sqrt(F * (2 - F));
const A1 = (6378137 / (1 + N)) * (1 + N * N / 4 + N ** 4 / 64) * K0;
const ALPHA = [
  N / 2 - (2 / 3) * N * N + (5 / 16) * N ** 3,
  (13 / 48) * N * N - (3 / 5) * N ** 3,
  (61 / 240) * N ** 3,
];
function toUTM(lat, lon) {
  const phi = lat * D;
  const lam = lon * D - LON0;
  const t = Math.sinh(Math.atanh(Math.sin(phi)) - E1 * Math.atanh(E1 * Math.sin(phi)));
  const xi = Math.atan(t / Math.cos(lam));
  const eta = Math.atanh(Math.sin(lam) / Math.sqrt(1 + t * t));
  let xiSum = xi;
  let etaSum = eta;
  for (let j = 0; j < 3; j++) {
    const k = 2 * (j + 1);
    xiSum += ALPHA[j] * Math.sin(k * xi) * Math.cosh(k * eta);
    etaSum += ALPHA[j] * Math.cos(k * xi) * Math.sinh(k * eta);
  }
  return [FE + A1 * etaSum, A1 * xiSum];
}
const [ORIGIN_E, ORIGIN_N] = toUTM(NYC_ORIGIN.lat, NYC_ORIGIN.lon);
export function latLonToXZ(lat, lon) {
  const [e, n] = toUTM(lat, lon);
  return [e - ORIGIN_E, ORIGIN_N - n];
}

// Local NYC decimal hour (0..24) from Galaxy-Dolly's current universe timestamp
export function nycHour(ms = S.ms) {
  try {
    const lt = geo.localTime?.(NYC_ORIGIN.lat, NYC_ORIGIN.lon, ms);
    if (lt?.t) {
      const m = /^(\d{1,2}):(\d{2})/.exec(lt.t);
      if (m) return +(Number(m[1]) + Number(m[2]) / 60).toFixed(2);
    }
  } catch { }
  // Fallback: approximate EST (UTC-5) / EDT (UTC-4) from S.ms
  const d = new Date(ms);
  return +(((d.getUTCHours() - 5 + 24) % 24) + d.getUTCMinutes() / 60).toFixed(2);
}

let wrap = null;
let frame = null;
let badge = null;
let active = false;
let busy = false;
let cooldownUntil = 0;
let prevTouchOff = true;
let prevBg = '';
let onStateChange = null;
let keyHandler = null;
let poseTimer = null;

export const state = {
  get active() { return active; },
  get busy() { return busy; },
  get frame() { return frame; },
  get cooldownUntil() { return cooldownUntil; },
};

export function init(opts = {}) {
  onStateChange = opts.onStateChange || null;
  if (wrap) return;
  wrap = document.createElement('div');
  wrap.id = 'nyc-wrap';
  wrap.className = 'off';
  wrap.innerHTML = `<div id="nyc-bar"><button id="nyc-exit" type="button" title="Return to Earth orbit (Shift+Esc)">&larr; RETURN TO EARTH</button><span id="nyc-loc">NEW YORK CITY</span></div>`;
  document.body.appendChild(wrap);
  badge = wrap.querySelector('#nyc-loc');
  wrap.querySelector('#nyc-exit').addEventListener('click', () => exit());
  keyHandler = e => {
    if (active && e.key === 'Escape' && e.shiftKey) {
      e.preventDefault();
      e.stopPropagation();
      exit();
    }
  };
  window.addEventListener('keydown', keyHandler, true);
}

function fadeEl() {
  return document.getElementById('fade');
}

function setGalaxyAudioPaused(paused) {
  const g = snd.graph?.();
  const ac = g?.ac;
  if (!ac) return;
  try {
    if (paused && ac.state === 'running') ac.suspend?.().catch(() => { });
    else if (!paused && ac.state === 'suspended') ac.resume?.().catch(() => { });
  } catch { }
}

function buildUrl(opts = {}) {
  const params = new URLSearchParams();
  const tod = Number.isFinite(opts.tod) ? opts.tod : nycHour();
  params.set('tod', String(tod));
  if (opts.ride) params.set('ride', '1');
  if (opts.gl) params.set('gl', '1');
  if (opts.q) params.set('q', opts.q);
  if (opts.hud === false) params.set('hud', '0');
  return `nyc/index.html?${params.toString()}`;
}

function scheduleLandmarkPose(win, opts) {
  if (!opts || (!Number.isFinite(opts.lat) && !opts.ride)) return;
  // Default "New York City" opens BikeNYC's authentic aerial overlook unchanged
  const isDefaultOverview = !opts.name || /^(new york|new york city|manhattan)$/i.test(opts.name);
  if (isDefaultOverview && !opts.forcePose) return;

  const [x, z] = latLonToXZ(opts.lat, opts.lon);
  let tries = 0;
  clearInterval(poseTimer);
  poseTimer = setInterval(() => {
    tries++;
    if (!active || !frame || tries > 180) {
      clearInterval(poseTimer);
      poseTimer = null;
      return;
    }
    try {
      const fw = win.__fw;
      const ctx = fw?.ctx;
      if (!ctx?.world || !ctx.rider || !ctx.camera) return;
      if (!fw.ready && !fw.shown && tries < 40) return;
      clearInterval(poseTimer);
      poseTimer = null;
      const y = ctx.world.groundY ? ctx.world.groundY(x, z) : 0;
      if (ctx.rider.state === 'riding' || opts.ride) {
        ctx.rider.at.set(x, y, z);
        if (ctx.rider.velocity) ctx.rider.velocity.set(0, 0, 0);
        if (Number.isFinite(opts.yaw)) ctx.rider.yaw = opts.yaw;
        ctx.bus?.send?.('jump', { x, z, yaw: ctx.rider.yaw ?? 0 });
      } else if (ctx.bus?.send) {
        ctx.rider.at.set(x, y, z);
        ctx.bus.send('pick', { x, z, name: opts.name });
      }
    } catch { }
  }, 250);
}

export function enter(opts = {}) {
  if (active || busy) return false;
  if (!wrap) init();
  busy = true;
  active = true;
  clearInterval(poseTimer);
  poseTimer = null;

  // Release pointer lock and stop autopilot/landing cleanly
  try { document.exitPointerLock?.(); } catch { }
  S.ap = null;
  S.land = null;
  S.cruise = false;
  S.vel?.set?.(0, 0, 0);
  S.k = 0;
  S.boost = 0;
  S.warp = 0;

  if (badge) {
    const label = opts.name && !/^new york/i.test(opts.name)
      ? opts.name.replace(/,\s*new york$/i, '').toUpperCase() + ' · NYC'
      : 'NEW YORK CITY';
    badge.textContent = label;
  }

  const fade = fadeEl();
  if (fade) {
    fade.style.transition = 'opacity .35s';
    fade.style.opacity = '1';
  }

  setTimeout(() => {
    if (!active) { busy = false; return; }
    // Pause Galaxy-Dolly audio & hide Galaxy-Dolly UI overlays
    setGalaxyAudioPaused(true);
    document.body.classList.add('in-nyc');
    const touchEl = document.getElementById('touch');
    if (touchEl) {
      prevTouchOff = touchEl.classList.contains('off');
      touchEl.classList.add('off');
    }
    prevBg = document.body.style.background;
    document.body.style.background = '#84949e';

    // Remove any stale iframe before creating a fresh one
    if (frame) {
      try { frame.src = 'about:blank'; } catch { }
      frame.remove();
      frame = null;
    }

    const ifr = document.createElement('iframe');
    ifr.id = 'nyc-frame';
    ifr.title = 'New York City';
    ifr.setAttribute('allow', 'autoplay; fullscreen');
    ifr.src = buildUrl(opts);
    ifr.addEventListener('load', () => {
      try {
        const w = ifr.contentWindow;
        w?.addEventListener('keydown', keyHandler, true);
        if (w) scheduleLandmarkPose(w, opts);
      } catch { }
    });
    wrap.insertBefore(ifr, wrap.firstChild);
    wrap.classList.remove('off');
    frame = ifr;

    // Fade back in to reveal BikeNYC immediately (its own cover animates seamlessly!)
    requestAnimationFrame(() => {
      if (fade) fade.style.opacity = '0';
      busy = false;
      try { ifr.focus(); } catch { }
    });
    onStateChange?.(true);
  }, 320);
  return true;
}

export function exit() {
  if (!active || busy) return false;
  busy = true;
  clearInterval(poseTimer);
  poseTimer = null;

  const fade = fadeEl();
  if (fade) {
    fade.style.transition = 'opacity .3s';
    fade.style.opacity = '1';
  }

  setTimeout(() => {
    // Fully unmount iframe so WebGL/WebGPU context and workers are freed cleanly
    if (frame) {
      try {
        frame.contentWindow?.removeEventListener('keydown', keyHandler, true);
        frame.src = 'about:blank';
      } catch { }
      frame.remove();
      frame = null;
    }
    if (wrap) wrap.classList.add('off');
    document.body.classList.remove('in-nyc');
    document.body.style.background = prevBg;
    const touchEl = document.getElementById('touch');
    if (touchEl && !prevTouchOff) touchEl.classList.remove('off');

    // Reposition player hovering above Manhattan so they can fly right back to orbit
    const e = bodies.earth;
    if (e) {
      S.F = { b: e, rot: true };
      const up = dirOf(NYC_ORIGIN.lat, NYC_ORIGIN.lon, S.pos.clone()).normalize();
      S.pos.copy(up).multiplyScalar(e.R + 2.6);
      // Tangent looking slightly north across Manhattan from above
      const east = { x: -up.z, y: 0, z: up.x };
      const eLen = Math.hypot(east.x, east.z) || 1;
      east.x /= eLen; east.z /= eLen;
      const nx = up.y * east.z - up.z * east.y;
      const ny = up.z * east.x - up.x * east.z;
      const nz = up.x * east.y - up.y * east.x;
      const fwd = up.clone().set(nx * 0.88 - up.x * 0.47, ny * 0.88 - up.y * 0.47, nz * 0.88 - up.z * 0.47).normalize();
      M.lookQ(fwd, up, S.q);
      S.vis.copy(S.q);
      S.camQ.copy(S.q);
      S.vel.set(0, 0, 0);
      S.k = 0;
      S.boost = 0;
      S.warp = 0;
      S.mode = 'FLY';
      S.ap = null;
      S.land = null;
      S.cut = true;
    }

    cooldownUntil = performance.now() + 15000;
    setGalaxyAudioPaused(false);
    active = false;

    requestAnimationFrame(() => {
      if (fade) fade.style.opacity = '0';
      busy = false;
    });
    onStateChange?.(false);
  }, 280);
  return true;
}

// Called every frame while flying on Earth: auto-enter if descending very low directly over Manhattan
export function update() {
  if (active || busy) return;
  if (performance.now() < cooldownUntil) return;
  if (S.mode === 'TITLE' || S.dead || S.sea || S.racing) return;
  if (S.nav?.key !== 'earth' || !S.F.rot) return;
  // Don't interrupt active combat/autopilot; arrive() handles autopilot
  if (S.ap) return;
  if (S.navAlt < 0.65 && overCoreNYC(S.lat, S.lon, S.navAlt, S.nav)) {
    enter({ name: 'New York City' });
  }
}

export function canPrompt() {
  return !active && !busy && S.mode !== 'TITLE' && overNYC(S.lat, S.lon, S.navAlt, S.nav);
}
