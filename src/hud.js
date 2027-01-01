// hud.js v1.1 - instruments, labels, star map
import { label } from './cmd.js'; import { bodies, list } from './ephem.js'; import * as F from './fmt.js'; import * as geo from './geo.js'; import { BODIES, STARS, EXO, CRAFT, SATS, AU, LY } from './data.js'; import * as log from './log.js'; import { Map3D } from './map3d.js'; import { PlanetMap3D } from './planetmap.js'; import { NYC_SITES } from './nyc_decode.js'; import * as FK from './folk.js';
const keyed = t => t?.replace(/\{(\w+)\}/g, (_, c) => esc(label(c)));      // {use} becomes the key that does it
export const $ = s => document.querySelector(s); const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h !== undefined) e.innerHTML = h; return e; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); const set = (e, h) => { if (e._h !== h) { e._h = h; e.innerHTML = h; } }; const show = (e, on) => { if (e._s !== on) { e._s = on; e.classList.toggle('off', !on); } };
const cv = $('#ov'), cx = cv.getContext('2d'); let W = 0, H = 0, R = 1; export function size(w, h, r) { W = w; H = h; R = Math.min(2, r); cv.width = w * R; cv.height = h * R; }
const FONT = '"JetBrains Mono",ui-monospace,Consolas,monospace';
export const SITES = [                                    // famous spots, all real coordinates
  ['earth', 'Mount Everest', 27.988, 86.925, 40], ['earth', 'Grand Canyon', 36.1, -112.1, 40], ['earth', 'Great Pyramid of Giza', 29.979, 31.134, 12], ['earth', 'Great Barrier Reef', -18.29, 147.7, 120], ['earth', 'Amazon River at Manaus', -3.1, -60.0, 120], ['earth', 'Jungle House', 8.4999, -147.9999, .4], ['earth', 'Mount Fuji', 35.36, 138.73, 40],
  ...NYC_SITES,
  ['earth', 'Downtown Bakersfield', 35.3757, -119.0206, 1.4], ['earth', 'Fox Theater, Bakersfield', 35.37756, -119.02159, 1.4], ['earth', 'Bakersfield Sign', 35.386142, -119.04282, 1.4], ['earth', 'Beale Memorial Clock Tower', 35.39308, -119.01915, 1.4],
  ['moon', 'Apollo 11 landing site', .67416, 23.47314, .5], ['moon', 'Flag of Apollo 12', -3.0128, -23.4219, .5], ['moon', 'Flag of Apollo 14', -3.64589, -17.47194, .5], ['moon', 'Flag of Apollo 15, Hadley Rille', 26.13239, 3.6333, .5], ['moon', 'Flag of Apollo 16, Descartes', -8.9734, 15.5011, .5], ['moon', 'Tycho crater', -43.3, -11.36, 160], ['moon', 'Flag of Apollo 17, Taurus-Littrow', 20.1911, 30.7723, .5], ['moon', 'Chandrayaan-3, Shiv Shakti', -69.373, 32.319, 30],
  ['mars', 'Olympus Mons', 18.65, -133.8, 500], ['mars', 'Valles Marineris', -13.9, -59.2, 500], ['mars', 'Curiosity rover, Gale Crater', -4.6, 137.4, 60], ['mars', 'Perseverance rover, Jezero', 18.44, 77.45, 40],
];
export const mine = { places: () => [], log: () => '' };          // places of your own: beacons
export function resolvePlace(name) { const own = mine.places().find(x => x.name === name); if (own) return own; const s = SITES.find(x => x[1] === name); if (s) return { place: 1, body: bodies[s[0]], name: s[1], lat: s[2], lon: s[3], alt: s[4] }; const c = geo.countries().find(x => x.n === name); if (c) return { place: 1, body: bodies.earth, name: c.n, lat: c.la, lon: c.lo, alt: Math.max(260, Math.min(1500, c.pop ? 700 : 500)), country: c }; const p = geo.places().find(x => x[0] === name); if (p) return { place: 1, body: bodies.earth, name: p[0], sub: p[1], lat: p[2], lon: p[3], alt: 45 }; return null; }

// what you have come across underground (folk.js). Not a thing is listed before you have met it
const finds = () => { const J = FK.journal(), row = (name, text, where) => `<div class="row seen"><b>${esc(name)}</b><i>${esc(where)}</i><u></u><small style="grid-column:1/-1;width:100%;opacity:.7">${esc(text)}</small></div>`;
  return `<h4>Underground finds · ${J.count} of ${J.of}</h4>` + (J.count || J.villages.length ? J.villages.map(v => row(v.name, 'A secret village of small people.', `${v.world}, ${v.depth} m down`)).join('') + J.found.map(c => row(c.name, c.line, c.at)).join('') : '<p style="opacity:.6;margin:6px 10px">Nobody yet. They are very rare. Burrow with the saw and look around.</p>'); };
export class Hud {
  constructor(api) { this.isOpen = false; this.api = api; this.tq = []; this.key = null; this.tab = 'solar'; this.mode = 'star'; this.lab = []; this.map(); }
  // ---------------------------------------------------------------- frame
  frame(s) {
    const on = s.ui; document.body.classList.toggle('fp', s.view === 1 && (s.mode === 'FLY' || s.mode === 'LANDED')); show($('#hud'), on); if (!on) return;
    const [v, u] = F.speed(s.speed); set($('#spd'), `<b>${v}</b><i>${u}</i>`); set($('#alt'), s.altLabel); $('#thr').style.width = Math.round(s.thr * 100) + '%'; document.body.classList.toggle('boost', s.boost > .5);
    set($('#mode'), s.modeText); const d = new Date(s.ms); set($('#clock'), d.toISOString().slice(11, 19) + ' UTC'); set($('#date'), d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })); set($('#live'), s.rate === 1 && Math.abs(s.ms - Date.now()) < 3000 ? '<span class="dot"></span>LIVE' : s.rate === 1 ? 'TIME SHIFTED' : `TIME x${s.rate.toLocaleString('en-US')}`); $('#live').classList.toggle('warp', s.rate !== 1);
    set($('#where'), s.where.map((x, i) => `<div class="${i ? 'r' : 'h'}">${x}</div>`).join('')); show($('#where'), s.where.length > 0);
    show($('#prompt'), !!s.prompt); if (s.prompt) set($('#prompt'), s.prompt.map(p => `<button data-a="${p[2]}"><kbd>${p[0]}</kbd>${p[1]}</button>`).join('')); show($('#bar'), s.progress > 0); $('#bar i').style.width = s.progress * 100 + '%';
    const m = log.next(); set($('#next'), m ? `<span>NEXT</span> ${m[1]}${m[3] ? ` <em>${keyed(m[3])}</em>` : ''}` : '<span>PLAN</span> All done. The universe is yours.');
  }
  card(t, info) {                                         // what am I looking at
    const e = $('#card'); show(e, !!t); if (!t) return; set($('#c-name'), esc(t.name)); set($('#c-kind'), esc(t.kind)); set($('#c-dist'), info.dist); set($('#c-light'), info.light || ''); set($('#c-body'), info.rows.map(r => `<div><span>${r[0]}</span><b>${r[1]}</b></div>`).join('')); set($('#c-fact'), info.fact ? esc(info.fact) : ''); set($('#c-act'), info.act); e.classList.toggle('lock', !!info.lock); e.classList.toggle('brief', !!info.brief);
  }
  hint() { }                                                 // silent on purpose since v1.12.3: the game shows what happens, it does not say it in pop-ups
  toast() { }
  // ---------------------------------------------------------------- overlay canvas: brackets, names, reticle
  begin(panels = []) { this.panels = panels; cx.setTransform(R, 0, 0, R, 0, 0); cx.clearRect(0, 0, W, H); cx.lineJoin = 'round'; this.lab.length = 0; for (const p of panels) this.lab.push([p.l, p.t, p.r, p.b]); }
  cut() { for (const p of this.panels) cx.clearRect(p.l, p.t, p.r - p.l, p.b - p.t); }          // marks in the world go behind the panels, never through them
  fit(x, y, w, h) { for (const l of this.lab) if (x < l[2] && x + w > l[0] && y < l[3] && y + h > l[1]) return false; this.lab.push([x, y, x + w, y + h]); return true; }
  text(x, y, s, o = {}) { cx.font = `${o.w || 500} ${o.s || 11}px ${FONT}`; const w = cx.measureText(s).width, X = o.c ? x - w / 2 : x; if (o.force && (o.s || 11) < 13) { const d = [0, 15, -15, 30, -30].find(d => !this.lab.some(l => X - 3 < l[2] && X + w + 3 > l[0] && y + d - 10 < l[3] && y + d + 4 > l[1])) || 0; y += d; this.lab.push([X - 3, y - 10, X + w + 3, y + 4]); } if (o.force ? this.panels.some(p => X < p.r && X + w > p.l && y - 10 < p.b && y + 4 > p.t) : !this.fit(X - 3, y - 10, w + 6, 14)) return false; cx.globalAlpha = o.a ?? .85; cx.lineWidth = 3; cx.strokeStyle = 'rgba(3,8,15,.75)'; cx.strokeText(s, X, y); cx.fillStyle = o.f || '#bcd7e8'; cx.fillText(s, X, y); cx.globalAlpha = 1; return true; }
  tick(x, y, r, f, a = .8) { cx.globalAlpha = a; cx.strokeStyle = f; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(x - r, y); cx.lineTo(x, y - r); cx.lineTo(x + r, y); cx.lineTo(x, y + r); cx.closePath(); cx.stroke(); cx.globalAlpha = 1; }
  bracket(x, y, r, f) { const k = Math.min(16, r * .4 + 5); cx.strokeStyle = f; cx.lineWidth = 1.5; cx.beginPath(); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { cx.moveTo(x + a * r, y + b * (r - k)); cx.lineTo(x + a * r, y + b * r); cx.lineTo(x + a * (r - k), y + b * r); } cx.stroke(); }
  ring(x, y, r, f, a, from = 0, to = 6.2832) { cx.globalAlpha = a; cx.strokeStyle = f; cx.lineWidth = 1.2; cx.beginPath(); cx.arc(x, y, r, from, to); cx.stroke(); cx.globalAlpha = 1; }
  arrow(x, y, a, f) { cx.save(); cx.translate(x, y); cx.rotate(a); cx.fillStyle = f; cx.beginPath(); cx.moveTo(13, 0); cx.lineTo(-5, -7); cx.lineTo(-1, 0); cx.lineTo(-5, 7); cx.fill(); cx.restore(); }
  cross(x, y, g, f) { cx.globalAlpha = .85; cx.strokeStyle = 'rgba(3,8,15,.6)'; for (const w of [3.5, 1.5]) { cx.lineWidth = w; cx.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { cx.moveTo(x + a * g, y + b * g); cx.lineTo(x + a * (g + 8), y + b * (g + 8)); } cx.stroke(); cx.strokeStyle = f; } cx.globalAlpha = 1; }
  hitmark(x, y) { cx.strokeStyle = '#ff6a3a'; cx.lineWidth = 2.2; cx.beginPath(); for (const [a, b] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { cx.moveTo(x + a * 7, y + b * 7); cx.lineTo(x + a * 14, y + b * 14); } cx.stroke(); }
  life(h, ship) { const e = $('#hp'), n = Math.max(0, Math.round(h)); show(e, !ship || n < 100); $('#hp i').style.width = n + '%'; set($('#hp span'), ship ? 'SHIP HEALTH' : 'HEALTH'); set($('#hp b'), String(n)); e.classList.toggle('ship', !!ship); e.classList.toggle('mid', n <= 60 && n > 30); e.classList.toggle('low', n <= 30); }
  dot(x, y, f) { cx.fillStyle = f; cx.fillRect(x - 1, y - 1, 2, 2); }
  // ---------------------------------------------------------------- star map
  map() {
    const m = $('#map'); m.addEventListener('click', e => { const mu = e.target.closest('[data-mute]'); if (mu) { this.api.mute(mu.dataset.mute); return this.fill(); } const fo = e.target.closest('[data-follow]'); if (fo) { this.close(); return void this.api.follow(+fo.dataset.follow); } if (e.target.closest('[data-rename]')) { const n = this.api.rename($('#m-name').value); this._l = ''; this.fill(); if (n) this.toast(`You are ${n} now`); return; } const g = e.target.closest('[data-go]'), t = e.target.closest('[data-tab]'); if (g) { const k = g.dataset.go; this.close(); this.api.go(k, !e.shiftKey); } else if (t) { this.tab = t.dataset.tab; this.fill(); } else if (e.target.closest('#m-x')) this.close(); else if (e.target.closest('#m-reset')) { log.reset(); this.fill(); } });
    $('#q').addEventListener('input', () => this.fill()); $('#q').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); this.close(); } if (e.key === 'Enter' && $('#q').value.trim()) { const g = $('#m-list [data-go]'); if (g) g.click(); } });
    this.m3 = new Map3D($('#orr'), $('#orl'), { me: this.api.me, pilots: this.api.pilots, bases: () => mine.places(), go: k => { if (k === 'me') return; this.close(); this.api.go(k, true); }, selected: k => this.picked(k) });
    this.pm = new PlanetMap3D($('#orr'), $('#orl'), { caption: h => set($('#m-cap'), h) });
    $('#m-all').addEventListener('click', () => this.m3.whole()); $('#m-me').addEventListener('click', () => { this.m3.select('me'); this.m3.dT = 5; }); $('#m-fly').addEventListener('click', () => { const k = this.pk; if (k) { this.close(); if (k.startsWith('pilot:')) this.api.follow(+k.slice(6)); else this.api.go(k, true); } });
    $('#m-inside').addEventListener('click', () => this.setMode(this.mode === 'inside' ? 'star' : 'inside'));
    $('#m-center').addEventListener('click', () => this.pm.centerOnMe());
    $('#m-wholep').addEventListener('click', () => this.pm.wholePlanet());
    $('#m-xray').addEventListener('click', () => { $('#m-xray').textContent = 'X-RAY: ' + this.pm.cycleXray(); });
    $('#m-list').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.target.blur(); if (e.target.id === 'm-name') $('[data-rename]').click(); } if (e.key === 'Escape') { e.target.blur(); this.close(); } });
  }
  setMode(mode) {
    this.mode = mode === 'inside' ? 'inside' : 'star';
    const inn = this.mode === 'inside', m = $('#map');
    m.classList.toggle('map-inside', inn);
    $('#m-inside').textContent = inn ? 'STAR MAP' : 'INSIDE PLANET';
    $('#m-inside').classList.toggle('on', inn);
    m.querySelector('header b').textContent = inn ? 'PLANET INTERIOR' : 'STAR MAP';
    m.querySelector('.ob-star').classList.toggle('off', inn);
    m.querySelector('.ob-in').classList.toggle('off', !inn);
    $('#m-fly').classList.toggle('off', inn || !this.pk || this.pk === 'me');
    if (inn) { if (!this.m3.r) this.m3.make(); this.pm.open(); }
    else { this.pm.close(); this.m3.open(); this.picked(this.m3.sel); }
  }
  open(tab) {
    this.isOpen = true;
    const goIn = tab === 'inside';
    if (tab && !goIn) this.tab = tab;
    $('#map').classList.remove('off'); $('#q').value = ''; this.fill();
    this.setMode(goIn ? 'inside' : 'star');
    this.iv = setInterval(() => { if (this.tab === 'pilots' && !$('#q').value) this.fill(); }, 1500);
    if (!goIn && this.tab !== 'pilots' && !matchMedia('(pointer:coarse)').matches) $('#q').focus(); else $('#q').blur();
  }
  close() { if (!this.isOpen) return; this.isOpen = false; this.pm.close(); $('#map').classList.add('off'); clearInterval(this.iv); $('#q').blur(); this.api.closed(); }
  row(k, name, sub, d, cls = '') { return `<button class="row ${cls}" data-go="${esc(k)}"><b>${esc(name)}</b><i>${esc(sub)}</i><u>${d === null ? '' : F.dist(d)}</u></button>`; }
  fill() {
    const q = $('#q').value.trim().toLowerCase(), D = k => { const b = bodies[k]; return b ? this.api.dist(b) : null; }, seen = k => log.has('v', k) ? 'seen' : ''; let h = ''; const B = (k, d) => this.row(k, d.name, d.kind, D(k), seen(k) + (d.parent && d.parent !== 'sun' ? ' sub' : ''));
    for (const t of document.querySelectorAll('[data-tab]')) t.classList.toggle('on', !q && t.dataset.tab === this.tab);
    if (q) { const hit = (n) => n.toLowerCase().includes(q), a = []; for (const [S, pre] of [[BODIES, ''], [STARS, ''], [EXO, ''], [CRAFT, ''], [SATS, 'sat']]) for (const k in S) if (hit(S[k].name)) a.push(this.row(pre + k, S[k].name, S[k].kind || 'Exoplanet', D(pre + k), seen(pre + k))); for (const s of SITES) if (hit(s[1])) a.push(this.row('place:' + s[1], s[1], 'Place on ' + bodies[s[0]].name, null)); for (const c of geo.countries()) if (hit(c.n)) a.push(this.row('place:' + c.n, c.n, 'Country, ' + c.c, null)); for (const p of [...geo.places()].sort((x, y) => y[4] - x[4])) { if (a.length > 40) break; if (hit(p[0])) a.push(this.row('place:' + p[0], p[0], 'City, ' + p[1], null)); } for (const s of this.api.findStars(q)) a.push(this.row('hyg:' + s.i, s.name, 'Star, ' + s.sp, s.d)); for (const s of this.api.findSats(q)) a.push(this.row('norad:' + s.id, s.name, 'Satellite', null)); h = a.slice(0, 60).join('') || '<p>Nothing by that name. Try a planet, country, city, star or satellite.</p>'; }
    else if (this.tab === 'solar') { const L = [['sun', BODIES.sun]]; for (const k in BODIES) if (BODIES[k].parent === 'sun') { L.push([k, BODIES[k]]); for (const j in BODIES) if (BODIES[j].parent === k) L.push([j, BODIES[j]]); } h = L.map(x => B(...x)).join(''); }
    else if (this.tab === 'pilots') { const L = this.api.pilots().sort((a, b) => b.pts - a.pts), m = this.api.me(), g = this.api.play(), pt = n => `${n} point${n === 1 ? '' : 's'}`; h = '<h4>Players</h4>' + `<div class="nm"><label for="m-name">Your name</label><input id="m-name" maxlength="16" autocomplete="off" spellcheck="false" value="${esc(m?.name || '')}"><button data-rename>SAVE</button></div>` + (m?.id ? `<div class="row"><b>You</b><i>${esc(m.where || '')}</i><u>${pt(g.pts)}</u></div>` : '') + (L.length ? L.map(p => `<div class="rw"><button class="row" data-go="pilot:${p.id}"><b style="color:${esc(p.c)}">${esc(p.name)}</b><i>${esc(p.where)}${p.d < 1e30 ? ', ' + F.dist(p.d) + ' away' : ''}</i><u>${pt(p.pts)}</u></button><button class="mu fo" data-follow="${p.id}">FOLLOW</button><button class="mu${g.isMuted(p.name) ? ' on' : ''}" data-mute="${esc(p.name)}">${g.isMuted(p.name) ? 'MUTED' : 'MUTE'}</button></div>`).join('') + '<p>FOLLOW puts you right beside them. Click a name and the autopilot flies there.</p>' : `<p>${this.api.online() ? 'Nobody else is flying right now. Send a friend the link: galaxy.larrywew.fun' : 'Not connected to the other pilots. Trying again by itself.'}</p>`) + '<h4>Ring races</h4>' + g.races.map(r => `<button class="row" data-go="race:${r.k}"><b>${esc(r.name)}</b><i>${esc(r.sub)}${r.best ? ` Fastest today: ${esc(r.best.name)}, ${g.clock(r.best.ms)}.` : ''}</i><u>${r.mine ? 'you ' + g.clock(r.mine) : 'START'}</u></button>`).join(''); }
    else if (this.tab === 'places') { const B = mine.places(); h = (B.length ? [['Beacons', B.filter(b => !b.nest)], ['Nests', B.filter(b => b.nest)]].map(([t, L]) => L.length ? `<h4>${t}</h4>` + L.map(b => this.row('place:' + b.name, b.name, b.sub || b.body.name, null)).join('') : '').join('') + '<h4>Places</h4>' : '') + SITES.map(s => this.row('place:' + s[1], s[1], bodies[s[0]].name, null)).join('') + '<h4>Countries</h4>' + geo.countries().filter(c => c.pop > 1e5).sort((a, b) => a.n < b.n ? -1 : 1).map(c => this.row('place:' + c.n, c.n, c.c, null)).join(''); }
    else if (this.tab === 'craft') { h = '<h4>Around Earth</h4>' + Object.keys(SATS).map(k => B('sat' + k, SATS[k])).join('') + '<h4>Deep space</h4>' + Object.keys(CRAFT).filter(k => bodies[k]).map(k => B(k, CRAFT[k])).join(''); }
    else if (this.tab === 'stars') { h = Object.keys(STARS).map(k => B(k, STARS[k]) + Object.keys(EXO).filter(e => EXO[e].star === k).map(e => this.row(e, EXO[e].name, 'Exoplanet, artistic', D(e), 'sub ' + seen(e))).join('')).join('') + this.row('outside', 'Outside the Milky Way', 'A view nobody has ever had', null); }
    else { const n = log.MISSIONS.filter(m => log.has('m', m[0])).length; h = `<div class="stats"><div><b>${log.count('v')}</b>worlds and craft visited</div><div><b>${log.count('l')}</b>worlds walked on</div><div><b>${log.count('s')}</b>satellites repaired</div><div><b>${n}/${log.MISSIONS.length}</b>flight plan</div></div>` + mine.log() + log.MISSIONS.map(m => `<button class="row ${log.has('m', m[0]) ? 'seen' : ''}" ${m[2] ? `data-go="${m[2]}"` : 'disabled'}><b>${m[1]}</b><i>${log.has('m', m[0]) ? 'done' : keyed(m[3]) || 'set course'}</i><u></u></button>`).join('') + '<button id="m-reset" class="lnk">Clear my log</button>' + finds(); }
    if (document.activeElement?.id === 'm-name') return;          /* somebody is typing a name in it */ if (this._l !== h) { this._l = h; $('#m-list').innerHTML = h; }
  }
  // who got whom, top right
  kill(a, ca, how, b, cb, w = '') { const e = el('div', 'fl', `<b style="color:${esc(ca)}">${esc(a)}</b> ${esc(how)} <b style="color:${esc(cb || '#fff')}">${esc(b)}</b>${w ? `<em>${esc(w)}</em>` : ''}`), T = $('#feed'); while (T.children.length > 4) T.firstChild.remove(); T.append(e); setTimeout(() => e.classList.add('go'), 30); setTimeout(() => { e.classList.remove('go'); setTimeout(() => e.remove(), 600); }, 7000); }
  picked(k) {                                               // the strip under the map
    const f = $('#m-fly'), b = bodies[k]; this.pk = k; if (!k) { f.classList.add('off'); return set($('#m-cap'), 'Drag to turn, scroll to zoom, click a world or a pilot. Directions are real, distances are squeezed to fit.'); } f.classList.toggle('off', k === 'me'); const p = k.startsWith('pilot:') ? this.api.pilots().find(o => 'pilot:' + o.id === k) : null, pl = k.startsWith('place:') ? k.slice(6) : ''; set($('#m-cap'), k === 'me' ? 'This is you, right now.' : p ? `<b>${esc(p.name)}</b> ${esc(p.where)}` : b ? `<b>${b.name}</b> ${b.d.kind || ''}, ${F.dist(this.api.dist(b))} from you` : pl ? `<b>${esc(pl)}</b>` : ''); set(f, `${p ? 'FOLLOW' : 'FLY TO'} ${esc((p?.name || b?.name || pl || '').toUpperCase())}`);
  }
}
