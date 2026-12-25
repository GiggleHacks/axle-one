// two pilots on a real server: the other one sees my golden trail from far off, then my crash, hears it, and finds the hole after a reconnect. Server URL in argv[2]
import { rig, ok } from './rig.mjs'; const g = await rig(2, { mp: process.argv[2], query: '&noaliens' }), [a, b] = g.P, W = ms => a.waitForTimeout(ms);
for (const p of g.P) { await p.evaluate(() => { const s = WebSocket.prototype.send; WebSocket.prototype.send = function (d) { if (!/"t":"zone"/.test(d)) s.call(this, d); }; const st = AudioBufferSourceNode.prototype.start; window.played = []; AudioBufferSourceNode.prototype.start = function (...x) { if (this.buffer) played.push(Math.round(this.buffer.duration * 10) / 10); return st.apply(this, x); }; }); await p.click('#go'); }
await W(2000); ok('both online', await a.evaluate(() => AX.mp.on) && await b.evaluate(() => AX.mp.on));
// watch from a point dist km to one side of a spot and height km up, looking at look km above it. planetLeft: tilt so the world fills the left of the picture
const watch = (p, o) => p.evaluate(o => { const { S, M, bodies } = AX, b = bodies[o.body], V = S.pos.constructor, D = Math.PI / 180, u = new V(Math.cos(o.lat * D) * Math.cos(o.lon * D), Math.sin(o.lat * D), -Math.cos(o.lat * D) * Math.sin(o.lon * D)), n = new V(0, 1, 0).addScaledVector(u, -u.y).normalize(), e = new V().crossVectors(n, u).normalize(); S.F = { b, rot: true }; S.mode = 'FLY'; S.ap = S.land = null; S.vel.set(0, 0, 0); S.k = S.boost = 0; const R = o.alt0 !== undefined ? b.R + o.alt0 : AX.world.planets.get(b)?.terrain(u.clone().multiplyScalar(b.R)) || b.R, at = u.clone().multiplyScalar(R);
  S.pos.copy(at).addScaledVector(e, o.side || 0).addScaledVector(n, -(o.back || 0)).addScaledVector(u, o.height); const d = at.clone().addScaledVector(u, o.look || 0).addScaledVector(n, o.ahead || 0).sub(S.pos).normalize(); let up = u.clone(); if (o.planetLeft) { const c = S.pos.clone().negate().normalize(); c.addScaledVector(d, -c.dot(d)).normalize(); up = c.negate().cross(d).normalize(); } M.lookQ(d, up, S.q); S.camQ.copy(S.q); S.vis.copy(S.q); S.cut = true; document.querySelector('#toasts').style.display = 'none'; }, o);
const bs = () => b.evaluate(() => ({ ...AX.IM.seen(), craters: AX.DG.D.worlds.get('moon')?.F?.list.filter(c => !c.core).length || 0, pilots: AX.mp.others.size }));

// 1. from out in space, over the night side of the Earth, somewhere with city lights
const night = [36, -96];
await watch(b, { body: 'earth', lat: night[0], lon: night[1], alt0: 300, side: 2600, back: 300, height: 1500, ahead: 250, planetLeft: true });
await a.evaluate(n => tpl('earth', n[0] - 2, n[1], 700, -.22), night); await W(2500); await a.keyboard.down('KeyW'); await W(2200); await b.snap('far-trail-1'); await W(1600); await b.snap('far-trail-2'); const t = await bs(); await a.keyboard.up('KeyW');
ok('the other sees my golden trail from thousands of km', t.trails.some(x => x.on && x.k > .8), t);

// 2. a crash into the Moon, watched from 4 km away, out of its reach
const at = await a.evaluate(() => { const s = sub('moon'); return [s[0] + 8, s[1] + 38]; }), hit = [at[0] + 3 / 30.3, at[1]];
await a.evaluate(at => tpl('moon', at[0], at[1], 9, -1.25), at); await watch(b, { body: 'moon', lat: hit[0], lon: hit[1], side: 3.4, back: 1.2, height: 1.9, look: .5 }); await W(6000); await watch(b, { body: 'moon', lat: hit[0], lon: hit[1], side: 3.4, back: 1.2, height: 1.9, look: .5 }); await W(1500);
const dive = async (name, during) => { await b.evaluate(() => { played.length = 0; }); await a.keyboard.down('ShiftLeft'); await a.keyboard.down('KeyW'); let shot = false; for (let i = 0; i < 160; i++) { await W(120); const s = await a.evaluate(() => ({ dead: AX.S.dead, alt: AX.S.navAlt })); if (!shot && s.alt < during) { shot = true; await b.snap(name + '-0-incoming'); } if (s.dead > 0) break; } await a.keyboard.up('KeyW'); await a.keyboard.up('ShiftLeft'); for (const [ms, k] of [[350, 1], [1100, 2], [2600, 3]]) { await W(ms); await b.snap(name + '-' + k); } };
await b.snap('witness-before'); await dive('witness', 4.5);
const w = await bs(), pos = await b.evaluate(() => { const c = AX.DG.D.worlds.get('moon')?.F?.list.find(c => !c.core); if (!c) return null; const V = AX.S.pos.constructor; return new V(c.x, c.y, c.z).distanceTo(AX.S.pos); });
ok('the other gets the crater, about where they watch', w.craters === 1 && pos < 7, [w, pos]); ok('  and the blast', w.blasts === 1 && w.puffs > 100, w);
const snd = await b.evaluate(() => played.slice()); ok('  and hears the new explosion', snd.some(d => d > 25 && d < 27), snd);
ok('  and lives, this far off', !(await b.evaluate(() => AX.S.dead))); ok('  and is told', /crashed into/.test(await b.evaluate(() => document.body.innerText)));

// 3. and again from 30 km up, when the first pilot is back
await W(14500); const at2 = [at[0] - 1.4, at[1] + 1], hit2 = [at2[0] + 3 / 30.3, at2[1]];
await a.evaluate(at => tpl('moon', at[0], at[1], 9, -1.25), at2); await watch(b, { body: 'moon', lat: hit2[0], lon: hit2[1], side: 22, back: 12, height: 24 }); await W(6000); await dive('distant', 5); const w2 = await bs(); ok('a second crash is a second crater', w2.craters === 2, w2);

// 4. and once with the other pilot right beside it
await W(13000); const at3 = [at[0] + 1.6, at[1] - 1], hit3 = [at3[0] + 3 / 30.3, at3[1]]; await a.evaluate(at => tpl('moon', at[0], at[1], 9, -1.25), at3); await watch(b, { body: 'moon', lat: hit3[0], lon: hit3[1], side: .5, back: .2, height: .4 }); await W(5000); await dive('beside', 5); const d3 = await b.evaluate(() => [AX.S.dead, document.body.innerText.match(/[^\n]*(crashing ship|MEGA|crashed)[^\n]*/i)?.[0]]); ok('whoever is beside it dies in it', d3[0] > 0, d3);
await b.say('disconnect'); await W(500); await b.say('reconnect'); await W(2500); const r = await bs(); ok('after a reconnect the holes are still three', r.craters === 3, r);
await g.end();
