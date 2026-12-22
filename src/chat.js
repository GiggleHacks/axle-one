// chat.js v1.0 - talking to everyone who is flying. Lines sit low on the left and fade away, and hang over the speaker's head for a moment.
import * as snd from './audio.js';
const $ = s => document.querySelector(s), now = () => performance.now(); let tx = () => { }, me = () => null, onOpen = () => { }, last = 0; export const bubble = new Map();   // pilot id -> { m, t }
const muted = new Set(); try { for (const n of JSON.parse(localStorage.getItem('axle.mute') || '[]')) muted.add(n); } catch { }
export const isMuted = n => muted.has(String(n).toLowerCase()), mute = n => { n = String(n).toLowerCase(); if (!muted.delete(n)) muted.add(n); try { localStorage.setItem('axle.mute', JSON.stringify([...muted].slice(-200))); } catch { } };
export const isOpen = () => !$('#say').classList.contains('off');
function line(parts, cls = '') { const L = $('#lines'), e = document.createElement('div'); e.className = 'cl ' + cls; for (const [t, c] of parts) { const s = document.createElement(c ? 'b' : 'span'); s.textContent = t; if (c) s.style.color = c; e.append(s); } L.append(e); while (L.children.length > 40) L.firstChild.remove(); L.scrollTop = 1e6; setTimeout(() => e.classList.add('old'), 9000 + parts.reduce((n, p) => n + p[0].length, 0) * 45); }
export const sys = (t, c) => line(c ? [['\u25cf ', c], [t]] : [[t]], 'sys');
export function got(id, name, c, m) { if (isMuted(name)) return; line([[name + '  ', c], [m]]); bubble.set(id, { m, t: now() }); if (now() - last > 700 && id !== me()?.id) { last = now(); snd.play('ping', .3, 1.25); } }
export const slow = () => sys('Too fast. Wait a moment, then say it again.');
export function open() { if (isOpen()) return; $('#say').classList.remove('off'); $('#chat').classList.add('on'); const i = $('#ci'); i.value = ''; i.focus(); onOpen(); }
export function close() { $('#say').classList.add('off'); $('#chat').classList.remove('on'); $('#ci').blur(); }
function send() { const m = $('#ci').value.trim(); if (m) { if (!tx({ t: 'say', m })) sys('Not connected right now, so nobody would hear that.'); } close(); }
export function init(send_, me_, opened) { tx = send_; me = me_; onOpen = opened; const i = $('#ci'); i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); send(); } else if (e.key === 'Escape') { e.preventDefault(); close(); } }); i.addEventListener('blur', () => setTimeout(() => { if (isOpen() && document.activeElement !== i) close(); }, 150)); $('#cs').addEventListener('pointerdown', e => { e.preventDefault(); send(); }); }
