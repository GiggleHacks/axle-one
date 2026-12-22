// cmd.js v1.0 - Quake's command line without the screen: commands, aliases, binds, +buttons, wait. No page needed, so it can be tested.
import { cv, info, get, set } from './cvar.js';
export const cmds = new Map(), alias = new Map(), binds = new Map(), DEFAULTS = new Map(), btn = {}; let out = () => { }, buf = [], pause = 0, onBind = () => { }, forward = null, depth = 0;
export const init = o => { out = o.print || out; onBind = o.bound || onBind; forward = o.unknown || null; }, print = t => out(String(t));
export const cmd = (name, help, fn) => cmds.set(name, { name, help, fn });
// ---------------------------------------------------------------- keys, under Quake's names
const N = { Space: 'space', Tab: 'tab', Enter: 'enter', NumpadEnter: 'kp_enter', Escape: 'escape', Backspace: 'backspace', ArrowUp: 'uparrow', ArrowDown: 'downarrow', ArrowLeft: 'leftarrow', ArrowRight: 'rightarrow', AltLeft: 'alt', AltRight: 'alt', ControlLeft: 'ctrl', ControlRight: 'ctrl', ShiftLeft: 'shift', ShiftRight: 'shift', Insert: 'ins', Delete: 'del', PageDown: 'pgdn', PageUp: 'pgup', Home: 'home', End: 'end', Pause: 'pause', CapsLock: 'capslock', Semicolon: ';', Quote: "'", Backquote: '`', IntlBackslash: '<', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Comma: ',', Period: '.', Slash: '/', NumpadAdd: 'kp_plus', NumpadSubtract: 'kp_minus', NumpadMultiply: 'kp_multiply', NumpadDivide: 'kp_slash', NumpadDecimal: 'kp_del' };
export const keyName = code => N[code] || (/^Key[A-Z]$/.test(code) ? code[3].toLowerCase() : /^Digit\d$/.test(code) ? code[5] : /^Numpad\d$/.test(code) ? 'kp_' + code[6] : /^F\d+$/.test(code) ? code.toLowerCase() : null);
const EXTRA = ['mouse1', 'mouse2', 'mouse3', 'mouse4', 'mouse5', 'mwheelup', 'mwheeldown'], ALL = new Set([...Object.values(N), ...EXTRA, ...'abcdefghijklmnopqrstuvwxyz0123456789', ...Array.from({ length: 10 }, (_, i) => 'kp_' + i), ...Array.from({ length: 12 }, (_, i) => 'f' + (i + 1))]);
export const toKey = s => { s = String(s).toLowerCase(); s = { semicolon: ';', tilde: '`', '~': '`', control: 'ctrl', esc: 'escape', return: 'enter', spacebar: 'space', up: 'uparrow', down: 'downarrow', left: 'leftarrow', right: 'rightarrow' }[s] || s; return ALL.has(s) ? s : null; };
const SHOW = { space: 'SPACE', backspace: 'BACKSPACE', uparrow: '\u2191', downarrow: '\u2193', leftarrow: '\u2190', rightarrow: '\u2192', mouse1: 'LEFT CLICK', mouse2: 'RIGHT MOUSE', mouse3: 'MIDDLE MOUSE', mwheelup: 'WHEEL UP', mwheeldown: 'WHEEL DOWN' }; export const show = k => SHOW[k] || k.toUpperCase();
export const parts = s => split(s).map(t => t.trim()).filter(Boolean);
export const keysFor = c => [...binds].filter(([, b]) => parts(b).some(p => p.toLowerCase() === c)).map(([k]) => k), label = (c, none = '') => { const k = keysFor(c); return k.length ? show(k[0]) : none; };
export function bind(k, c, quiet) { if (c) binds.set(k, c); else { release(k); binds.delete(k); } if (!quiet) onBind(); }
export const defaults = L => { for (const [k, c] of L) { DEFAULTS.set(k, c); binds.set(k, c); } };
// ---------------------------------------------------------------- text into commands
function split(t) { const o = []; let q = false, s = ''; for (let i = 0; i < t.length; i++) { const c = t[i]; if (c === '"') q = !q; if (!q && c === '/' && t[i + 1] === '/' && (!s || /\s$/.test(s))) { while (i < t.length && t[i] !== '\n') i++; o.push(s); s = ''; continue; } if (c === '\n' || c === '\r' || (c === ';' && !q)) { o.push(s); s = ''; q = false; continue; } s += c; } o.push(s); return o; }
export const words = s => [...s.matchAll(/"([^"]*)"?|(\S+)/g)].map(m => m[1] ?? m[2]);
export const add = t => { buf.push(...parts(t)); if (buf.length > 5000) { buf.length = 0; out('Too many commands at once, all dropped.'); } }, insert = t => buf.unshift(...parts(t));
export function run() { if (pause > 0) { pause--; return; } let n = 0; while (buf.length && !pause) { if (++n > 2000) { buf.length = 0; out('That never ends. Stopped.'); return; } one(buf.shift()); } }
export const exec = t => { const old = buf, p = pause; buf = []; pause = 0; add(t); run(); const rest = buf, q = pause; buf = [...old, ...rest]; pause = Math.max(p, q); };          // right now, for keys and buttons
export function one(line, src) {
  const a = words(line), raw = line.slice(a.length ? line.indexOf(a[0]) + a[0].length : 0).trim(); if (!a.length) return; const n = a[0].toLowerCase(); a.shift();
  if ((n[0] === '+' || n[0] === '-') && n.length > 1) { const b = n.slice(1); if (b in btn) { const s = btn[b], w = src || 'con'; if (n[0] === '+') s.add(w); else if (src) s.delete(w); else s.clear(); const h = cmds.get(n); h?.fn(a, raw); return; } }
  const c = cmds.get(n); if (c) return c.fn(a, raw); if (alias.has(n)) { if (++depth > 400) { depth = 0; buf.length = 0; return out(`Alias "${n}" calls itself. Stopped.`); } return insert(alias.get(n)); }
  if (info.has(n)) { const i = info.get(n); if (!a.length) return out(`"${n}" is "${fmt(get(n))}"`); const e = set(n, a[0]); if (e) out(e); return; } if (forward?.(n, a, raw)) return; out(`Unknown command "${n}"`);
}
export const fmt = v => typeof v === 'number' ? String(+v.toFixed(5)) : String(v);
export const frame = () => { depth = 0; run(); };
// ---------------------------------------------------------------- keys and +buttons
export const buttons = L => { for (const b of L) btn[b] ||= new Set(); }, on = b => btn[b]?.size ? 1 : 0;
export function key(k, down) {                              // true when the key did something
  const b = binds.get(k); if (!b) { if (!down) release(k); return false; } const P = parts(b); if (!down) { release(k); return true; } for (const p of P) { if (p[0] === '+' && p.slice(1).toLowerCase() in btn) one(p, k); else exec(p); } return true;
}
export function release(k) { for (const b in btn) if (btn[b].delete(k)) cmds.get('-' + b)?.fn([]); }
export const releaseAll = () => { for (const b in btn) if (btn[b].size) { btn[b].clear(); cmds.get('-' + b)?.fn([]); } };
// ---------------------------------------------------------------- the config file: only what differs from the defaults, so new keys in a later version still arrive
const q = s => `"${s}"`; export function config(full) {
  const L = []; if (full) L.push('unbindall'); for (const [k, c] of binds) if (full || DEFAULTS.get(k) !== c) L.push(`bind ${q(k)} ${q(c)}`); if (!full) for (const k of DEFAULTS.keys()) if (!binds.has(k)) L.push(`unbind ${q(k)}`); for (const [n, t] of alias) L.push(`alias ${n} ${q(t)}`); for (const i of info.values()) if (i.save && (full || get(i.name) !== i.def)) L.push(`${i.name} ${q(fmt(get(i.name)))}`); return L.join('\n');
}
export const complete = s => { s = s.toLowerCase(); return [...cmds.keys(), ...info.keys(), ...alias.keys()].filter(n => n.startsWith(s) && n[0] !== '-').sort(); };
// ---------------------------------------------------------------- the commands every Quake has
cmd('bind', 'bind <key> <command>: what a key does', a => { if (!a.length) return out('bind <key> [command] : attach a command to a key'); const k = toKey(a[0]); if (!k) return out(`"${a[0]}" isn't a valid key`); if (a.length < 2) return out(binds.has(k) ? `"${k}" = "${binds.get(k)}"` : `"${k}" is not bound`); bind(k, a.slice(1).join(' ')); });
cmd('unbind', 'unbind <key>', a => { if (!a.length) return out('unbind <key> : remove commands from a key'); const k = toKey(a[0]); if (!k) return out(`"${a[0]}" isn't a valid key`); bind(k, ''); });
cmd('unbindall', 'every key does nothing. The console key ` always works', () => { for (const k of [...binds.keys()]) bind(k, '', 1); onBind(); });
cmd('bindlist', 'what every key does', () => { for (const [k, c] of [...binds].sort()) out(`   ${k} "${c}"`); out(`${binds.size} bindings`); });
cmd('resetbinds', 'all keys back to how they came', () => { releaseAll(); binds.clear(); for (const [k, c] of DEFAULTS) binds.set(k, c); onBind(); out('Keys are back to the defaults.'); });
cmd('alias', 'alias <name> <commands>: your own command', a => { if (!a.length) { for (const [n, t] of alias) out(`   ${n} : ${t}`); return out(`${alias.size} aliases`); } const n = a[0].toLowerCase(); if (a.length < 2) return out(alias.has(n) ? `   ${n} : ${alias.get(n)}` : `No alias "${n}"`); if (cmds.has(n)) return out(`"${n}" is a command already`); alias.set(n, a.slice(1).join(' ')); onBind(); }); cmd('unalias', 'unalias <name>', a => { alias.delete(String(a[0]).toLowerCase()); onBind(); });
cmd('wait', 'the rest of the line runs one picture later', () => { pause = 1; }); cmd('echo', 'write a line in the console', a => out(a.join(' ')));
cmd('cmdlist', 'every command, or those that start with <text>', a => { const L = [...cmds.values()].filter(c => c.name.startsWith(a[0] || '') && c.name[0] !== '-').sort((x, y) => x.name < y.name ? -1 : 1); for (const c of L) out(`   ${c.name.padEnd(16)} ${c.help}`); out(`${L.length} commands`); });
cmd('cvarlist', 'every variable, or those that start with <text>', a => { const L = [...info.values()].filter(c => c.name.startsWith(a[0] || '')).sort((x, y) => x.name < y.name ? -1 : 1); for (const c of L) out(`${c.save ? '*' : ' '}${c.lock ? 's' : ' '} ${c.name.padEnd(18)} "${fmt(get(c.name))}"  ${c.help}`); out(`${L.length} variables. * is remembered, s is locked while you are online`); });
cmd('toggle', 'toggle <variable>', a => { if (!info.has(a[0])) return out('toggle <variable>'); const e = set(a[0], get(a[0]) ? 0 : 1); if (e) out(e); }); cmd('inc', 'inc <variable> [amount]', a => { if (!info.has(a[0])) return out('inc <variable> [amount]'); const e = set(a[0], get(a[0]) + (a[1] === undefined ? 1 : +a[1] || 0)); if (e) out(e); }); cmd('reset', 'reset <variable>: back to its default', a => { const i = info.get(a[0]); if (!i) return out('reset <variable>'); const e = set(a[0], i.def); if (e) out(e); });
