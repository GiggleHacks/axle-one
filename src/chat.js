// chat.js v1.1 - talking to everyone who is flying. Lines sit low on the left and fade away, and hang over the speaker's head for a moment.
import * as snd from './audio.js';
const $ = s => document.querySelector(s), now = () => performance.now(); let tx = () => { }, me = () => null, onOpen = () => { }, last = 0; export const bubble = new Map();   // pilot id -> { m, t }
const muted = new Set(); try { for (const n of JSON.parse(localStorage.getItem('axle.mute') || '[]')) muted.add(n); } catch { }
export const isMuted = n => muted.has(String(n).toLowerCase()), mute = n => { n = String(n).toLowerCase(); if (!muted.delete(n)) muted.add(n); try { localStorage.setItem('axle.mute', JSON.stringify([...muted].slice(-200))); } catch { } };
export const isOpen = () => !$('#say').classList.contains('off');
function line(parts, cls = '') { const L = $('#lines'), e = document.createElement('div'); e.className = 'cl ' + cls; for (const [t, c] of parts) { const s = document.createElement(c ? 'b' : 'span'); s.textContent = t; if (c) s.style.color = c; e.append(s); } L.append(e); while (L.children.length > 40) L.firstChild.remove(); L.scrollTop = 1e6; setTimeout(() => e.classList.add('old'), 9000 + parts.reduce((n, p) => n + p[0].length, 0) * 45); }
export const sys = (t, c) => line(c ? [['\u25cf ', c], [t]] : [[t]], 'sys');
export function got(id, name, c, m) { if (isMuted(name)) return; line([[name + '  ', c], [m]]); bubble.set(id, { m, t: now() }); if (now() - last > 120) { last = now(); snd.play('q_talk', id === me()?.id ? .45 : .6); } }          // Quake's own sound for a message, for mine too
// somebody else is typing: three dots over the head and the same sound, softly
export function typing(id, name) { if (isMuted(name)) return; const b = bubble.get(id); if (b && now() - b.t < 4000 && b.m !== '...') return; if (!b || b.m !== '...' || now() - b.t > 6000) snd.play('q_talk', .16, 1.12); bubble.set(id, { m: '...', t: now() }); }
let keyT = 0, toldT = 0; function key(e) { const t = now(); if (t - keyT > 55) { keyT = t; snd.play('q_talk', .13, e.inputType?.startsWith('delete') ? .8 : 1.1 + Math.random() * .12); } if (t - toldT > 3000 && $('#ci').value.trim()) { toldT = t; tx({ t: 'typ' }); } }
export const slow = () => sys('Too fast. Wait a moment, then say it again.');
export function open() { if (isOpen()) return; $('#say').classList.remove('off'); $('#chat').classList.add('on'); const i = $('#ci'); i.value = ''; i.focus(); onOpen(); }
export function close() { $('#say').classList.add('off'); $('#chat').classList.remove('on'); $('#ci').blur(); }
function send() { const m = $('#ci').value.trim(); toldT = 0; if (m) { if (!tx({ t: 'say', m })) sys('Not connected right now, so nobody would hear that.'); } close(); }
export function init(send_, me_, opened) { tx = send_; me = me_; onOpen = opened; const i = $('#ci'); i.addEventListener('input', key); i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); send(); } else if (e.key === 'Escape') { e.preventDefault(); close(); } }); i.addEventListener('blur', () => setTimeout(() => { if (isOpen() && document.activeElement !== i) close(); }, 150)); $('#cs').addEventListener('pointerdown', e => { e.preventDefault(); send(); }); }
