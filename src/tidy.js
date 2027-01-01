// tidy.js v1.0 - no panel ever lies on another one. Every panel keeps the place its own css gives it while that is free. When it is not, the less important one
// slides to the nearest free spot, the key list gets shorter, and what fits nowhere is hidden until there is room. New panels are found by themselves:
// anything fixed in <body> or inside #hud counts, unless it is in SKIP
const $ = s => document.querySelector(s), GAP = 6, EDGE = 4;
const MODAL = ['#map', '#help', '#gamemenu', '#arsenal', '#quit'], SKIP = new Set(['hud', 'gl', 'ov', 'gv', 'map', 'help', 'gamemenu', 'arsenal', 'quit', 'title', 'fade', 'touch', 'nukeui', 'hit', 'scope', 'lock', 'dlock', 'mhurt', 'dread', 'bdark', 'splash', 'ripf', 'ripv', 'dshop']);
// the most important first: these get their place before the ones after them. What is not named here comes at the end
const ORDER = ['con', 'who', 'sound', 'stick', 'pad', 'nk-x', 'nk-b', 'tab-players', 'hp', 'ammo', 'fly', 'b-menu', 'tl', 'nuke-hud', 'wavebar', 'race', 'build', 'bar', 'wprompt', 'dhook', 'rope', 'prompt', 'tr', 'bmap', 'radar', 'core-hud', 'horde', 'contact', 'toasts', 'chat', 'keys', 'stars', 'axes', 'where', 'tc', 'card', 'ripl', 'under-hint', 'ars-btn', 'nv', 'feed', 'fury', 'furybig', 'jump', 'nestline', 'meter'];
const FIXED = new Set(['con', 'who', 'sound', 'stick', 'pad', 'nk-x', 'nk-b', 'tab-players']), TIED = new Set(['core-mark']);          // FIXED never move. TIED belong to a place in the world: they hide, they do not move
const PARTS = { 'nk-x': 'i', toasts: '.toast.go', feed: '.fl.go', chat: '.cl:not(.old),#say:not(.off)' };          // boxes that are wider than what you see in them
const rank = new Map(ORDER.map((id, i) => [id, i])), moved = new Map(), seen = new Set(); let list = [], sig = '', dirty = true, last = 0, ro;
export const rects = () => list, T = { on: true };          // T.on = false: as it was without this file, for the tests

const hits = (a, b, g = 0) => a.l < b.r + g && a.r > b.l - g && a.t < b.b + g && a.b > b.t - g;
// the nearest free place for box r among the boxes B, or null. near: where it stood the last time, kept while that is about as good, so nothing hops about
export function place(r, B, W, H, near = null, stay = false) {
  const w = r.r - r.l, h = r.b - r.t, at = (x, y) => ({ l: x, t: y, r: x + w, b: y + h }), free = (x, y) => { const q = at(x, y); return !B.some(b => hits(q, b, b.soft ? 0 : GAP - .5)); };
  const X0 = Math.max(EDGE, Math.min(r.l, W - w - EDGE)), Y0 = Math.max(EDGE, Math.min(r.t, H - h - EDGE)); if (w > W || h > H) return null;
  if (!B.some(b => !b.soft && hits(at(X0, Y0), b))) return at(X0, Y0);          // its own place is free
  const xs = [X0], ys = [Y0]; if (!stay) xs.push(EDGE * 3, W - w - EDGE * 3); ys.push(EDGE * 3, H - h - EDGE * 3);
  for (const b of B) { if (!stay) xs.push(b.l - w - GAP, b.r + GAP); ys.push(b.t - h - GAP, b.b + GAP); }
  const cost = (x, y) => Math.abs(x - X0) * 1.3 + Math.abs(y - Y0), fits = (x, y) => x >= EDGE && y >= EDGE && x + w <= W - EDGE + .5 && y + h <= H - EDGE + .5; let best = null, bc = 1e9;
  for (const x of xs) for (const y of ys) { const c = cost(x, y); if (c < bc && fits(x, y) && free(x, y)) { best = at(x, y); bc = c; } }
  if (best && near) { const x = r.l + near[0], y = r.t + near[1]; if (fits(x, y) && cost(x, y) < bc + 60 && free(x, y)) return at(x, y); }
  return best;
}

const shown = e => { if (e.classList.contains('off')) return false; const s = getComputedStyle(e); return s.display !== 'none' && +s.opacity > .04 && (e.className === 'nk-x panel' || s.position === 'fixed' || s.position === 'absolute'); };
function box(e, id) {          // where its css wants it: what is on the screen, less what was added here
  const talk = id === 'chat' && e.classList.contains('on'), L = PARTS[id] && !talk ? [...e.querySelectorAll(PARTS[id])] : [e]; let o = null; const [dx, dy] = moved.get(e) || [0, 0];
  for (const k of L) { const q = k.getBoundingClientRect(); if (q.width < 2 || q.height < 2) continue; o = o ? { l: Math.min(o.l, q.left), t: Math.min(o.t, q.top), r: Math.max(o.r, q.right), b: Math.max(o.b, q.bottom) } : { l: q.left, t: q.top, r: q.right, b: q.bottom }; }
  return o && { l: o.l - dx, t: o.t - dy, r: o.r - dx, b: o.b - dy };
}
function put(e, dx, dy, hide) {
  const a = moved.get(e) || [0, 0]; dx = Math.round(dx); dy = Math.round(dy); if (a[0] !== dx || a[1] !== dy) { e.style.translate = dx || dy ? `${dx}px ${dy}px` : ''; moved.set(e, [dx, dy]); } e.classList.toggle('noroom', !!hide);
}
function rows(e, n) { const L = e.children; for (let i = 0; i < L.length - 1; i++) L[i].hidden = i >= n; }          // the key list: its first n lines, and always the last one, that says how to see them all

export function arrange() {
  if (!T.on) { for (const e of seen) put(e, 0, 0, false); const k = $('#keys'); if (k) rows(k, 99); list = []; sig = ''; return; }
  const W = innerWidth, H = innerHeight, modal = MODAL.some(s => { const e = $(s); return e && !e.classList.contains('off') && getComputedStyle(e).display !== 'none'; }); document.body.classList.toggle('modal', modal);
  const E = [...document.body.children, ...($('#hud')?.children || []), $('#stick'), $('#pad'), $('#nukeui .nk-x'), $('#nukeui .nk-b')].filter(e => e && !/^(CANVAS|SCRIPT|STYLE)$/.test(e.tagName) && !SKIP.has(e.id)), P = [];
  for (const e of E) {
    if (!seen.has(e)) { seen.add(e); e.classList.add('panel'); ro?.observe(e); } if (!shown(e) || !e.offsetParent && getComputedStyle(e).position !== 'fixed') continue; const id = e.id || (/nk-[bx]/.exec(e.className)?.[0] || ''), keys = id === 'keys' && e.children.length > 1;
    if (keys) rows(e, 99); const r = box(e, id); if (!r || (r.r - r.l) * (r.b - r.t) > W * H * .7) continue; P.push({ e, id, r, keys, k: FIXED.has(id) ? -1 : id === 'chat' && e.classList.contains('on') ? rank.get('ammo') + .5 : TIED.has(id) ? 99 : rank.get(id) ?? 90 });
  }
  const s = modal + ' ' + W + 'x' + H + P.map(p => p.id + [p.r.l, p.r.t, p.r.r, p.r.b].map(Math.round)).join('|');
  if (s === sig) { for (const p of P) if (p.keys) rows(p.e, p.e._rows ?? 99); return; } sig = s;
  P.sort((a, b) => a.k - b.k); const B = [{ l: W / 2 - 45, r: W / 2 + 45, t: H / 2 - 40, b: H / 2 + 40, soft: 1 }];          // nothing is moved onto the crosshair
  const mid = { l: W * .28, r: W * .72, t: H * .28, b: H * .72, soft: 1 }, minor = rank.get('stars');          // the small extras stay out of the whole middle: better gone than in the way
  list = [];
  for (const p of P) {
    const near = moved.get(p.e); let q = null;
    if (p.k < 0) q = p.r; else if (p.id === 'core-mark') q = B.some(b => !b.soft && hits(p.r, b)) ? null : p.r;
    else if (p.keys) {
      const all = p.e.children.length - 1, one = p.e.children[0].getBoundingClientRect().height, full = p.r.b - p.r.t, cut = n => ({ ...p.r, b: p.r.t + full - (all - n) * one });
      for (const stay of [true, false]) { for (let n = all; n >= (stay ? Math.min(all, 6) : 0) && !q; n--) { q = place(cut(n), B, W, H, near, stay); p.e._rows = n; } if (q) break; } rows(p.e, q ? p.e._rows : 99);
    } else q = place(p.r, p.k >= minor ? [...B, mid] : B, W, H, near && (near[0] || near[1]) ? near : null);
    if (!q) { put(p.e, 0, 0, true); continue; }
    put(p.e, p.k < 0 ? 0 : q.l - p.r.l, p.k < 0 ? 0 : q.t - p.r.t, false); B.push(q); if (!modal) list.push(q);
  }
}
export function init() {
  const css = document.createElement('style'); css.textContent = '.panel.noroom,body.modal .panel{visibility:hidden!important;pointer-events:none!important}.panel.noroom *,body.modal .panel *{visibility:hidden!important;pointer-events:none!important}#keys [hidden]{display:none!important}'; document.head.append(css);
  ro = new ResizeObserver(() => { dirty = true; }); new MutationObserver(() => { dirty = true; }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] }); addEventListener('resize', () => { dirty = true; });
  const tick = t => { requestAnimationFrame(tick); if (!dirty && t - last < 150) return; if (t - last < 30) return; dirty = false; last = t; arrange(); dirty = false; }; requestAnimationFrame(tick);
}
