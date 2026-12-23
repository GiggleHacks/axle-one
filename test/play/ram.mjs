// ram.mjs v1.0 - the ship against real buildings: slow it bounces off, fast the building blows apart. In flight, on wheels and onto a roof. node test/play/ram.mjs
import { rig, ok } from './rig.mjs'; const g = await rig(1, { query: '&noaliens' }), p = g.pg, W = ms => p.waitForTimeout(ms), E = (f, a) => p.evaluate(f, a); await p.click('#go'); await W(500);
await E(async () => {
  const { S, M } = AX, V = S.pos.constructor; S.freeze = Date.UTC(2026, 11, 23, 17) - Date.now(); tpl('earth', 40.7545, -73.9845, .12); S.god = 1; document.querySelector('#toasts').style.display = 'none';
  const P = () => AX.world.planets.get(S.F.b); for (let i = 0; i < 150 && (!P()?.city.count || AX.net.busy); i++) await zz(100); await zz(2000);
  const used = [], home = S.pos.clone();          // every test gets a building of its own, well away from those already hit
  const frame = q => { const up = q.clone().normalize(), la = Math.asin(up.y), lo = Math.atan2(-up.z, up.x), e = new V(-Math.sin(lo), 0, -Math.cos(lo)); return { up, e, n: new V().crossVectors(up, e) }; };
  window.pick = () => {          // a low enough building near the start, with a wall whose approach is open
    const F = frame(home);
    for (let r = 0; r <= 800; r += 30) for (let k = 0; k < 16; k++) {
      const q = home.clone().addScaledVector(F.e, Math.cos(k * .3927) * r / 1000).addScaledVector(F.n, Math.sin(k * .3927) * r / 1000); let found = null;
      P().city.each(q, 40, (t, i, ins, d, nx, ny) => {
        const H = t.meta?.[i * 5 + 3]; if (found || ins || !(H > 8 && H < 45) || t.ru?.get(i)?.b.down) return; const s = d * t.mu; if (s < .5) return;
        const out = F.e.clone().multiplyScalar(nx).addScaledVector(F.n, -ny).normalize(), wall = q.clone().addScaledVector(out, -s / 1000), at = h => wall.clone().addScaledVector(out, h / 1000).setLength(t.top[i] - H / 1000 / 2);
        if (used.some(u => u.distanceTo(wall) < .09)) return; for (let h = 3; h <= 21; h += 3) if (P().city.inside(at(h))) return; found = { t, i, H, wall, out };
      });
      if (found) return found;
    }
    return null;
  };
  window.aim = (b, back, h) => {          // out from the wall by back metres, h metres up its side, nose at it
    used.push(b.wall.clone()); return { at: b.wall.clone().addScaledVector(b.out, back / 1000).setLength(b.t.top[b.i] - (b.H - h) / 1000), dir: b.out.clone().negate() };
  };
  window.fly = (o, v, ms) => new Promise(done => { const { at, dir } = o, t0 = performance.now(); S.mode = 'FLY'; S.ap = S.land = null; S.pos.copy(at); S.lastR = at.length(); M.lookQ(dir, at.clone().normalize(), S.q); S.k = 0; S.boost = 0; S.loose = 0; const key = k => dispatchEvent(new KeyboardEvent(k, { code: 'KeyW', key: 'w' })), own = v > 60; if (own) { S.k = 1; S.vel.copy(dir).multiplyScalar(v / 1000); key('keydown'); }          // fast and level: her own engine, not a forced speed
    const f = () => { if (!own) S.vel.copy(dir).multiplyScalar(v / 1000); if (performance.now() - t0 < ms) requestAnimationFrame(f); else { key('keyup'); S.k = 0; S.vel.set(0, 0, 0); done(S.pos.clone().sub(at).dot(dir) * 1000); } }; f(); });
  window.state = b => { const r = b.t.ru?.get(b.i); return { down: !!r?.b.down, blasts: AX.IM.seen().blasts, dead: !!S.dead }; };
});
const run = (name, f) => E(f).then(r => { if (!r) ok(name + ': a building to hit', false); return r; });
let r = await run('slow', async () => { const b = pick(); if (!b) return null; window.B = b; const went = await fly(aim(b, 14, b.H / 2), 25, 1200); return { went: Math.round(went), ...state(b) }; }); ok('slow: the ship bumps into the wall and the building stands', r && !r.down && r.went < 14, r); await p.snap('ram0');
r = await run('fast', async () => { const b = pick(); if (!b) return null; window.B = b; const went = await fly(aim(b, 20, b.H / 2), 120, 400); return { went: Math.round(went), ...state(b) }; }); ok('fast: the building blows apart', r?.down && r.blasts > 0, r); ok('  and the ship goes through', r && r.went > 40 && !r.dead, r); await W(250); await p.snap('ram1'); await W(1200); await p.snap('ram2');
await W(3000);
r = await run('wheels', async () => { const b = pick(); if (!b) return null; const { S, M } = AX, o = aim(b, 16, 2), up = o.at.clone().normalize(); S.mode = 'FLY'; S.pos.copy(o.at); S.lastR = o.at.length(); M.lookQ(o.dir, up, S.q); S.vel.set(0, 0, 0); M.touchdown(up, 2); S.heading.copy(o.dir); const from = S.pos.clone(), t0 = performance.now(); await new Promise(done => { const f = () => { S.vt.copy(o.dir).multiplyScalar(80); S.ws = 80; if (performance.now() - t0 < 500) requestAnimationFrame(f); else done(); }; f(); }); const went = S.pos.clone().sub(from).dot(o.dir) * 1000; S.vt.set(0, 0, 0); S.ws = 0; return { went: Math.round(went), ...state(b) }; }); ok('on wheels: the building blows apart and the ship drives on', r?.down && r.went > 25, r); await p.snap('ram3');
await W(3000);
r = await run('roof', async () => { const b = pick(); if (!b) return null; const { S } = AX, o = aim(b, -5, b.H + 10), up = o.at.clone().normalize(), dir = up.clone().negate().addScaledVector(o.dir, .2).normalize(); await fly({ at: o.at, dir }, 55, 500); return state(b); }); ok('onto a roof: it comes down, and that is not the end of the ship', r?.down && !r.dead, r); await p.snap('ram4');
await W(3000);
r = await run('news', async () => { const b = pick(); if (!b) return null; const o = aim(b, -2, 3), c = o.at; AX.DG.got({ t: 'dig', b: 'earth', d: [+c.x.toFixed(6), +c.y.toFixed(6), +c.z.toFixed(6), 9, 4711, 6] }); await zz(600); return state(b); }); ok('somebody else ramming one is seen here too', r?.down && r.blasts > 0, r);
await g.end();
