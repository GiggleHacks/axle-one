import { steelMat, coreMat } from '../pbr.js';
// relics.js v1.0 - what glows in a box deep underground: five digging tools far too big to be sensible. forge.js has the parts, guns.js says how a gun is described
import * as THREE from 'three';
import { Kit, box, lathe, rod, pipe, plate, torus, ball, cable, spring, bit, grip, bolts, fins, sticker } from './forge.js';
const PI = Math.PI, TAU = PI * 2, n = (g, k) => g.getObjectByName(k);
const halo = (c, r, o = .3) => new THREE.MeshBasicMaterial({ name: 'halo' + c + r, color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
const pulseScale = (o, s, base, amp, freq) => { if (!o) return; const t = (o.userData.pt = (o.userData.pt || 0) + (s.dt || .016)); o.scale.setScalar(base + Math.sin(t * freq) * amp); };
const gauge = (k, p, c = 'glow:ff7a18:.9', r = .024, tilt = -.9) => { k.add(rod(r * 1.2, .012, 28), 'bright', p, [tilt, 0, 0]); k.add(rod(r, .014, 28), 'white', p, [tilt, 0, 0]); k.add(box(.003, .002, r * 1.5, 0), c, [p[0], p[1] + .007, p[2] + .005], [tilt + PI / 2, 0, .6]); };
// ---------------------------------------------------------------- 8 Big Bertha: a colossal twin-bank V8 drill. Three oversized counter-rotating bits with glowing heated tips
function bertha() {
  const k = new Kit('bertha'), y = .13; grip(k, 'poly', { z: .1, big: 1.1 }); k.add(plate([[.26, .025], [.26, .215], [.19, .25], [-.07, .25], [-.14, .22], [-.14, .045], [-.08, .018], [.11, .025]], .19, .026), 'red'); k.both(plate([[.22, .055], [.22, .205], [-.09, .205], [-.09, .055]], .015, .004), 'gun', [.096, 0, 0]);
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) { const z = .15 - i * .06; k.add(rod(.024, .08, 20), 'steel', [s * .072, .28, z], [PI / 2, 0, 0]); k.add(box(.056, .022, .048, .004), 'gun', [s * .073, .325, z]); fins(k, 4, .012, box(.056, .003, .05, .001), 'bright', [s * .072, .26, z], 1); k.add(rod(.007, .024, 6), 'white', [s * .073, .344, z], [PI / 2, 0, 0]); k.add(cable([[s * .073, .354, z], [s * .044, .372, z - .01], [s * .014, .348, .06]], .0036), i % 2 ? 'wire:f02020' : 'wire:f0c010'); k.add(cable([[s * .1, .29, z], [s * .142, .282, z + .022], [s * .148, .218, z + .052], [s * .136, .175, .21 + i * .014]], .014), 'heat'); }
  k.add(box(.058, .056, .22, .01), 'dark', [0, .285, .06]); k.add(lathe([[0, .046], [.04, .046], [.05, .0], [.05, -.034], [0, -.034]], 24), 'bright', [0, .352, .06], [-PI / 2, 0, 0]); for (const s of [1, -1]) for (let i = 0; i < 3; i++) { k.add(pipe(.023, .018, .072, 18), 'steel', [s * .136, .174 - i * .038, .28]); k.add(ball(.014, 12), 'glow:ff6a18:1.8', [s * .136, .174 - i * .038, .316]); }
  k.add(lathe([[.06, -.095], [.122, -.118], [.136, -.132], [.136, -.198], [.12, -.212], [.12, -.228], [.138, -.24], [.138, -.278], [.118, -.292], [0, -.292]], 44), 'steel', [0, y, 0]); k.add(pipe(.142, .135, .026, 44), 'hazard', [0, y, -.255]); k.add(torus(.14, .006, 44), 'glow:ff7a18:1.6', [0, y, -.276]); k.ring(16, .136, (x, q, a) => k.add(rod(.008, .014, 6), 'bright', [x, q + y, -.165], [0, PI / 2, a]));
  const a = k.sub('spinA', [0, y, -.29]); a.add(lathe([[0, 0], [.128, 0], [.144, -.016], [.144, -.058], [.128, -.068], [0, -.068]], 40), 'dark'); a.ring(10, .128, (x, q, w) => a.add(plate([[0, -.012], [-.012, .036], [-.094, .028], [-.106, -.01]], .026, .004), 'gold', [x, q, 0], [0, 0, w - PI / 2])); a.add(bit(.142, .3, { flutes: 5, turns: .9, deep: .34, sharp: .55, tip: .56, rows: 42 }), 'steel', [0, 0, -.062]); a.add(torus(.138, .005, 36), 'glow:ff8820:1.5', [0, 0, -.11]);
  const b = k.sub('spinB', [0, y, -.58]); b.add(bit(.098, .38, { flutes: 3, turns: 1.4, deep: .44, sharp: .72, tip: .36, rows: 52 }), 'bright'); b.ring(4, .082, (x, q, w) => b.add(plate([[0, -.005], [-.012, .024], [-.056, .015], [-.064, -.005]], .017, .002), 'gold', [x, q, -.024], [0, 0, w - PI / 2])); b.add(torus(.078, .004, 28), 'glow:ffb020:1.8', [0, 0, -.2]);
  const c = k.sub('spinC', [0, y, -.92]); c.add(bit(.045, .28, { flutes: 3, turns: 1.6, deep: .42, sharp: .72, tip: .08 }), 'gold'); c.add(ball(.02, 14), 'glow:ffd040:2.6', [0, 0, -.275]); const h = c.sub('berthaHalo', [0, 0, -.27]); h.add(ball(.052, 16), halo(0xff6a18, 1, .42)); h.add(ball(.088, 16), halo(0xffc040, 2, .22));
  k.add(rod(.015, .17, 18), 'rubber', [-.158, .15, -.05], [PI / 2, 0, 0]); for (const q of [.075, .225]) k.add(cable([[-.09, q, -.05], [-.134, q, -.05], [-.158, q > .15 ? q - .004 : q + .004, -.05]], .011), 'dark'); gauge(k, [.0, .26, .21]); gauge(k, [-.062, .254, .21], 'glow:ff2020:1.2', .019); sticker(k, 'BIG BERTHA', .2, .038, [.104, .15, .06], [0, PI / 2, 0], { bg: '#111', fg: '#ffd23a' }); sticker(k, 'BIG BERTHA', .2, .038, [-.104, .15, .06], [0, -PI / 2, 0], { bg: '#111', fg: '#ffd23a' }); sticker(k, 'HOLD WITH\nBOTH HANDS', .09, .04, [-.104, .085, .11], [0, -PI / 2, 0], { bg: '#f4d21f' }); return k.done();
}
// ---------------------------------------------------------------- 9 the Pocket Nuke: a beefier glowing bomb on a stick with pulsing warhead core halo
function nuke() {
  const k = new Kit('nuke'), y = .1; grip(k, 'poly'); k.add(rod(.034, .54, 28), 'olive', [0, y, .02]); k.add(plate([[.15, .03], [.15, .096], [-.17, .096], [-.19, .042], [-.1, .03]], .056, .009), 'olive'); k.add(lathe([[.032, .22], [.054, .3], [.068, .37], [.06, .37], [.046, .3], [.028, .24]], 32), 'dark', [0, y, 0]); k.add(lathe([[.0, -.18], [.068, -.18], [.098, -.205], [.108, -.235], [.098, -.235], [.07, -.212], [0, -.212]], 32), 'steel', [0, y, 0]); k.ring(4, .098, (x, q, a) => k.add(plate([[-.19, -.012], [-.35, -.007], [-.35, .005], [-.19, .01]], .016, .002), 'steel', [x, q + y, 0], [0, 0, a - PI / 2]), PI / 4);
  const b = k.sub('round', [0, y, -.37]); b.add(lathe([[0, .12], [.038, .12], [.064, .084], [.118, .026], [.128, -.024], [.118, -.084], [.082, -.144], [.04, -.176], [0, -.185]], 40), 'yellow'); b.add(lathe([[.1285, -.004], [.132, -.01], [.132, -.04], [.1285, -.046]], 40), 'gun'); b.add(pipe(.129, .124, .02, 36), 'glow:ff2218:1.8', [0, 0, -.025]); b.ring(4, .064, (x, q, a) => b.add(plate([[.175, .048], [.14, .058], [.072, .036], [.036, -.012], [.14, -.012], [.175, -.005]], .01, .002), 'red', [x * .72, q * .72, 0], [0, 0, a - PI / 2]), PI / 4); b.add(pipe(.106, .098, .036, 36), 'red', [0, 0, .16]); b.add(rod(.02, .026, 18), 'glow:ff2410:2.4', [0, 0, -.188]); b.ring(10, .12, (x, q, a) => b.add(rod(.005, .008, 6), 'bright', [x * 1.04, q * 1.04, -.025], [0, PI / 2, a])); sticker(b, '☢', .076, .076, [-.126, .016, .014], [0, -PI / 2, 0], { bg: '#f0a70c', edge: false, font: '400' }); sticker(b, 'SMALL', .084, .026, [.128, .036, .0], [0, PI / 2 - .1, 0], { bg: '#f0a70c', edge: false });
  const nh = b.sub('nukeHalo', [0, 0, -.03]); nh.add(ball(.165, 18), halo(0xff2020, 1, .28)); nh.add(ball(.21, 18), halo(0xffaa20, 2, .16)); nh.add(torus(.17, .006, 32), halo(0xff3020, 3, .52), [0, 0, -.02], [PI / 2, 0, 0]);
  k.add(box(.064, .054, .12, .006), 'gun', [0, .156, .02]); k.add(box(.048, .032, .003, .001), 'glow:40ff70:1.1', [0, .16, .082]); k.add(cable([[.032, .154, .0], [.066, .134, -.05], [.054, .1, -.12], [.032, .1, -.18]], .0055), 'wire:f02020'); k.add(cable([[-.032, .154, .0], [-.066, .134, -.05], [-.054, .1, -.12], [-.032, .1, -.18]], .0055), 'wire:2060f0'); k.add(cable([[-.022, .154, -.03], [-.048, .164, -.08], [-.032, .12, -.18]], .0055), 'wire:f0d020'); k.add(plate([[-.05, .035], [-.09, .035], [-.1, -.05], [-.075, -.055]], .032, .007), 'poly'); k.add(rod(.016, .018, 20), 'red', [0, .192, .04], [PI / 2, 0, 0]); k.add(pipe(.022, .017, .013, 20), 'hazard', [0, .186, .04], [PI / 2, 0, 0]); sticker(k, 'POINT AWAY\nFROM MOON', .076, .028, [-.028, .064, .06], [0, -PI / 2, 0], { bg: '#dfe4e8' }); return k.done();
}
function giantNuke2(e = 14) {
  let t = new THREE.Group();
  t.name = "giantNuke";
  let n = nuke();
  n.rotation.set(PI / 2, 0, 0), n.scale.setScalar(e), n.position.y = e * 0.16, n.traverse((y) => {
    y.frustumCulled = false;
  }), t.add(n);
  let o = steelMat({ color: 8160398, roughness: 0.36, metalness: 0.88, rep: 2 }), i = steelMat({ color: 3883080, roughness: 0.48, metalness: 0.84, rep: 2 }), s = new THREE.Mesh(new THREE.CylinderGeometry(e * 0.46, e * 0.56, e * 0.14, 8), i);
  s.position.y = e * 0.02, t.add(s);
  let a = new THREE.Mesh(new THREE.TorusGeometry(e * 0.44, e * 0.034, 10, 32), o);
  a.rotation.x = PI / 2, a.position.y = e * 0.1, t.add(a);
  for (let y = 0; y < 4; y++) {
    let v = y / 4 * TAU + PI / 4, w = new THREE.Mesh(new THREE.BoxGeometry(e * 0.065, e * 0.42, e * 0.14), o);
    w.position.set(Math.cos(v) * e * 0.38, e * 0.24, Math.sin(v) * e * 0.38), w.rotation.y = -v, w.rotation.z = 0.18, t.add(w);
  }
  let r = e * 0.5, l = new THREE.Group();
  l.name = "halo", l.position.y = r;
  let c = coreMat({ boost: 1.25 }), u = new THREE.Mesh(new THREE.SphereGeometry(e * 0.25, 24, 16), c), h = new THREE.Mesh(new THREE.SphereGeometry(e * 0.38, 24, 16), coreMat({ boost: 0.55 }));
  l.add(u, h), t.add(l);
  let d = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.72, 0.14), transparent: true, opacity: 0.88, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), m = [[e * 0.44, e * 0.02, [0.35, 0, 0.18]], [e * 0.56, e * 0.016, [-0.52, 0.4, -0.28]], [e * 0.68, e * 0.014, [PI / 2, 0, 0]]].map(([y, v, w], M) => {
    let A = new THREE.Group();
    A.name = "ring" + M, A.position.y = r, A.rotation.set(...w);
    let S = new THREE.Mesh(new THREE.TorusGeometry(y, v, 10, 48), o), x = new THREE.Mesh(new THREE.TorusGeometry(y, v * 0.42, 8, 48), d);
    return A.add(S, x), t.add(A), A;
  }), g = new THREE.Mesh(new THREE.TorusGeometry(e * 0.52, e * 0.018, 8, 48), d);
  return g.rotation.x = PI / 2, g.position.y = e * -0.02, t.add(g), t.traverse((y) => {
    y.frustumCulled = false;
  }), t.userData.tick = (y = 0.016, v = 0) => {
    let w = 1 + 0.09 * Math.sin(v * 3.8);
    n.rotation.z = v * 0.28, l.scale.setScalar(w), m[0].rotation.y = v * 0.75, m[0].rotation.z = 0.18 + Math.sin(v * 1.1) * 0.1, m[1].rotation.y = -v * 0.52, m[1].rotation.x = -0.52 + Math.cos(v * 0.9) * 0.12, m[2].rotation.z = v * 0.38;
  }, t;
}
// ---------------------------------------------------------------- giantNuke: colossal glowing crimson/gold nuke centerpiece built from nuke() for Layer 10 & Core Chambers
export function giantNuke(scale = 14) {
  const g = new THREE.Group(); g.name = 'giantNuke';
  const bomb = nuke();
  bomb.rotation.set(PI / 2, 0, 0);          // stand upright: glowing warhead nose pointing straight UP (+y)
  bomb.scale.setScalar(scale);
  bomb.position.y = scale * .14;
  bomb.traverse(o => { o.frustumCulled = false; });
  g.add(bomb);
  const coreY = scale * .48;
  const hMat = new THREE.MeshBasicMaterial({ color: 0xff1e24, transparent: true, opacity: .28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const gMat = new THREE.MeshBasicMaterial({ color: 0xffb824, transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const haloGrp = new THREE.Group(); haloGrp.name = 'halo'; haloGrp.position.y = coreY;
  const inner = new THREE.Mesh(new THREE.SphereGeometry(scale * .28, 20, 14), hMat);
  const outer = new THREE.Mesh(new THREE.SphereGeometry(scale * .46, 20, 14), gMat);
  haloGrp.add(inner, outer); g.add(haloGrp);
  const ringDefs = [
    [scale * .42, scale * .018, 0xff2020, .75, [.35, 0, .18]],
    [scale * .56, scale * .014, 0xffaa20, .65, [-.52, .4, -.28]],
    [scale * .70, scale * .012, 0xff1030, .52, [PI / 2, 0, 0]],
  ];
  const rings = ringDefs.map(([R, r, col, op, rot], i) => {
    const m = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(R, r, 10, 48), m);
    mesh.name = 'ring' + i; mesh.position.y = coreY; mesh.rotation.set(...rot); mesh.frustumCulled = false;
    g.add(mesh); return mesh;
  });
  const baseMat = new THREE.MeshBasicMaterial({ color: 0xff2418, transparent: true, opacity: .45, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const base = new THREE.Mesh(new THREE.TorusGeometry(scale * .52, scale * .026, 8, 48), baseMat);
  base.rotation.x = PI / 2; base.position.y = scale * -.04; base.frustumCulled = false; g.add(base);
  g.traverse(o => { o.frustumCulled = false; });
  g.userData.tick = (dt = .016, t = 0) => {
    const pulse = 1 + .14 * Math.sin(t * 3.8);
    bomb.rotation.z = t * .32;
    haloGrp.scale.setScalar(pulse);
    rings[0].rotation.y = t * .85; rings[0].rotation.z = .18 + Math.sin(t * 1.1) * .12;
    rings[1].rotation.y = -t * .6; rings[1].rotation.x = -.52 + Math.cos(t * .9) * .15;
    rings[2].rotation.z = t * .45;
  };
  return g;
}
// ---------------------------------------------------------------- 10 the Sunlance: thicker blazing solar beam, twin additive halos, and larger focusing mirror array
function lance() {
  const k = new Kit('lance'), y = .1; grip(k, 'poly'); k.add(plate([[.21, .03], [.21, .14], [.14, .17], [-.05, .17], [-.09, .145], [-.09, .058], [-.04, .034]], .088, .015), 'white'); k.both(plate([[.18, .058], [.18, .132], [-.035, .132], [-.055, .07]], .012, .003), 'gold', [.046, 0, 0]); k.add(box(.054, .106, .022, .007), 'rubber', [0, .09, .212]);
  k.add(pipe(.044, .04, .38, 36), 'glass', [0, y, -.27]); k.add(rod(.02, .38, 20), 'glow:ffd048:2.8', [0, y, -.27]); k.add(rod(.038, .37, 20), halo(0xff9220, 1, .42), [0, y, -.27]); k.add(rod(.056, .35, 18), halo(0xff4210, 2, .22), [0, y, -.27]); for (let i = 0; i < 6; i++) k.add(pipe(.052, .042, .014, 6), i % 5 ? 'gold' : 'dark', [0, y, -.09 - i * .07], [0, 0, i * .2]); k.ring(3, .055, (x, q) => k.add(rod(.006, .4, 12), 'bright', [x, q + y, -.27]), PI / 2);
  const s = k.sub('spin', [0, y, -.48]); s.add(pipe(.086, .07, .024, 6), 'white'); s.ring(6, .078, (x, q, a) => { s.add(plate([[0, -.02], [0, .02], [-.115, .005], [-.15, -.028], [-.112, -.024]], .017, .003), 'white', [x, q, 0], [0, 0, a - PI / 2]); s.add(plate([[-.012, -.0205], [-.115, -.0255], [-.145, -.0285], [-.112, -.028], [-.012, -.0235]], .01, .0006), 'glow:ffa820:1.9', [x, q, 0], [0, 0, a - PI / 2]); }); k.add(ball(.034, 20), 'glow:ffe89a:2.6', [0, y, -.49]);
  const lh = k.sub('lanceHalo', [0, y, -.49]); lh.add(ball(.064, 16), halo(0xffa820, 1, .38)); lh.add(ball(.11, 16), halo(0xff5210, 2, .2));
  for (const a of [.95, 1.57, 2.19]) { const x = Math.cos(a) * .056, q = Math.sin(a) * .056; k.add(plate([[.13, 0], [.054, .014], [.0, .066], [-.012, .066], [.032, 0]], .007, .002), 'gold', [x, q * .8 + y + .03, .02], [0, 0, a - PI / 2]); } k.add(cable([[.044, .06, .12], [.076, .03, .04], [.066, .06, -.06], [.046, .1, -.09]], .008), 'copper'); k.add(cable([[-.044, .06, .12], [-.076, .03, .04], [-.066, .06, -.06], [-.046, .1, -.09]], .008), 'copper'); gauge(k, [0, .175, .1], 'glow:ff7a18:1.2', .02); k.add(plate([[-.1, .066], [-.14, .066], [-.15, -.02], [-.125, -.026]], .03, .007), 'poly'); sticker(k, 'SPF 5000', .076, .02, [-.052, .092, .06], [0, -PI / 2, 0], { bg: '#dfe4e8', fg: '#b86a00', edge: false }); return k.done();
}
// ---------------------------------------------------------------- 11 the Thumper: beefier seismic hammerhead with glowing violet shockwave rings
function thumper() {
  const k = new Kit('thumper'), y = .11; grip(k, 'poly', { z: .04 }); k.add(plate([[.2, .028], [.2, .185], [.13, .218], [-.05, .218], [-.09, .185], [-.09, .04]], .14, .022), 'purple'); k.both(plate([[.17, .055], [.17, .18], [-.06, .18], [-.06, .055]], .014, .003), 'gun', [.071, 0, 0]); for (const s of [1, -1]) for (const [q, r] of [[.02, .054], [.126, .036]]) { k.add(lathe([[r, .014], [r * 1.14, .012], [r * 1.14, -.004], [r, -.004]], 28), 'bright', [s * .08, .112, q - .01], [0, s * PI / 2, 0]); k.add(lathe([[0, .001], [r * .3, .003], [r * .34, -.004], [r * .94, .01]], 28), 'rubber', [s * .078, .112, q - .01], [0, s * PI / 2, 0]); k.add(rod(r * .28, .014, 16), 'glow:d040ff:1.8', [s * .078, .112, q - .01], [0, PI / 2, 0]); }
  k.add(box(.104, .034, .142, .006), 'gun', [0, .228, .05]); for (let i = 0; i < 9; i++) for (let j = 0; j < 1 + (i * 7 % 5); j++) k.add(box(.008, .0045, .002, 0), j > 2 ? 'glow:ff4040:1.4' : 'glow:40ffb0:1.2', [-.04 + i * .01, .218 + j * .006, .122]); k.add(lathe([[.058, -.08], [.088, -.092], [.088, -.136], [.07, -.148], [0, -.148]], 8), 'steel', [0, y, 0], [0, 0, PI / 8]); k.add(rod(.054, .11, 28), 'dark', [0, y, -.19]);
  const r = k.sub('ram', [0, y, -.2]); r.add(rod(.038, .18, 28), 'bright', [0, 0, -.02]); r.add(lathe([[.038, -.09], [.112, -.1], [.132, -.116], [.132, -.186], [.116, -.2], [0, -.2]], 8), 'gun', [0, 0, 0], [0, 0, PI / 8]); r.ring(8, .082, (x, q, a) => r.add(lathe([[0, 0], [.024, 0], [.005, -.068], [0, -.072]], 4), 'steel', [x, q, -.198], [0, 0, a])); r.add(lathe([[0, 0], [.04, 0], [.008, -.12], [0, -.125]], 6), 'gold', [0, 0, -.198]); r.add(lathe([[.1325, -.134], [.136, -.138], [.136, -.166], [.1325, -.17]], 8), 'glow:d040ff:1.9', [0, 0, 0], [0, 0, PI / 8]);
  const th = r.sub('thumperHalo', [0, 0, -.19]); th.add(torus(.138, .009, 32), halo(0xd040ff, 1, .48)); th.add(ball(.085, 16), halo(0xa030ff, 2, .22), [0, 0, -.08]);
  for (const x of [-.048, .048]) k.add(spring(.02, .004, .11, 6), 'purple', [x, .214, -.12]); k.add(rod(.015, .17, 16), 'rubber', [-.154, .11, 0]); k.add(cable([[-.07, .13, .07], [-.126, .12, .09], [-.154, .11, .07]], .011), 'dark'); k.add(cable([[-.07, .13, -.08], [-.126, .12, -.1], [-.154, .11, -.07]], .011), 'dark'); sticker(k, 'BASS', .1, .03, [.079, .196, .04], [0, PI / 2, 0], { bg: '#17191c', fg: '#d070ff', edge: false }); return k.done();
}
// ---------------------------------------------------------------- 12 the Mole Torpedo: beefier autonomous rock-eater with oversized glowing spiral auger
function mole() {
  const k = new Kit('mole'), y = .115; grip(k, 'poly', { z: .03 }); k.add(lathe([[.084, .23], [.095, .225], [.095, .1], [.1, .095], [.1, .06], [.095, .055], [.095, -.21], [.106, -.22], [.106, -.265], [.092, -.27], [.082, -.265], [.082, .22]], 40, PI * .78, PI * 2.22), 'blue', [0, y, 0]); k.add(plate([[.13, .026], [.13, .064], [-.17, .064], [-.19, .038], [-.1, .026]], .068, .009), 'gun'); for (const z of [.17, -.13]) k.add(torus(.097, .006, 40), 'bright', [0, y, z]);
  const r = k.sub('round', [0, y, -.02]); r.add(lathe([[0, .21], [.038, .21], [.045, .185], [.066, .16], [.078, .125], [.078, -.18], [.072, -.19], [0, -.19]], 36), 'white'); r.add(lathe([[.0785, .024], [.081, .02], [.081, -.036], [.0785, -.04]], 36), 'orange'); r.ring(4, .072, (x, q, a) => r.add(plate([[.21, .0], [.196, .036], [.142, .024], [.098, -.005], [.21, -.005]], .01, .002), 'orange', [x, q, 0], [0, 0, a - PI / 2]), PI / 4); r.add(rod(.028, .012, 20), 'glow:40d8ff:2.2', [0, 0, .212]);
  const d = r.sub('spin', [0, 0, -.19]); d.add(rod(.084, .026, 36), 'dark', [0, 0, -.004]); d.add(bit(.092, .34, { flutes: 4, turns: 1.4, deep: .44, sharp: .7 }), 'bright', [0, 0, -.014]); d.ring(4, .078, (x, q, a) => d.add(plate([[0, -.005], [-.012, .022], [-.044, .013], [-.05, -.005]], .015, .002), 'gold', [x, q, -.014], [0, 0, a - PI / 2])); d.add(ball(.02, 14), 'glow:40d8ff:2.4', [0, 0, -.34]); const mh = d.sub('moleHalo', [0, 0, -.33]); mh.add(ball(.048, 16), halo(0x38d8ff, 1, .38));
  r.add(ball(.019, 18), 'white', [-.042, .054, -.14]); r.add(ball(.019, 18), 'white', [.042, .054, -.14]); r.add(ball(.009, 12), 'bore', [-.044, .062, -.154]); r.add(ball(.009, 12), 'bore', [.044, .062, -.154]);
  k.add(plate([[-.05, .035], [-.09, .035], [-.1, -.05], [-.075, -.055]], .032, .007), 'poly'); sticker(k, 'GOOD BOY', .1, .028, [.098, .115, -.02], [0, PI / 2, 0], { bg: '#1c4fa0', fg: '#fff', edge: false }); sticker(k, 'GOOD BOY', .1, .028, [-.098, .115, -.02], [0, -PI / 2, 0], { bg: '#1c4fa0', fg: '#fff', edge: false }); return k.done();
}
export const RELICS = [
  { id: 'bertha', make: bertha, muz: [0, .13, -1.19], fore: [-.158, .15, -.05, .3, 0, 0], eye: [.24, -.36, -.54], turn: [.12, .3, 0], move(g, s) { const w = s.dt * (1.2 + 42 * s.spin); n(g, 'spinA').rotation.z -= w * .65; n(g, 'spinB').rotation.z += w * 1.1; n(g, 'spinC').rotation.z -= w * 1.9; pulseScale(n(g, 'berthaHalo'), s, 1 + .25 * s.spin, .18, 9); } },
  { id: 'nuke', make: nuke, muz: [0, .1, -.56], fore: [0, -.01, -.075, .15, 0, -.12], eye: [.19, -.26, -.5], turn: [.05, .16, 0], move(g, s) { const r = n(g, 'round'); r.visible = s.loaded && s.kick < .5; if (r.visible) pulseScale(n(g, 'nukeHalo'), s, 1, .12, 5.5); } },
  { id: 'lance', make: lance, muz: [0, .1, -.61], fore: [0, .02, -.128, .2, 0, -.12], eye: [.17, -.24, -.46], turn: [.05, .16, 0], move(g, s) { n(g, 'spin').rotation.z += s.dt * (.8 + 28 * s.spin); pulseScale(n(g, 'lanceHalo'), s, 1 + .2 * s.spin, .16, 8); } },
  { id: 'thumper', make: thumper, muz: [0, .11, -.54], fore: [-.154, .11, 0, 1.3, 0, -.4], eye: [.21, -.31, -.5], turn: [.08, .24, 0], move(g, s) { n(g, 'ram').position.z = -.2 + s.charge * .08 - Math.sin(Math.min(1, s.kick) * PI) * .15; pulseScale(n(g, 'thumperHalo'), s, 1 + .3 * s.charge, .14, 7); } },
  { id: 'mole', make: mole, muz: [0, .115, -.55], fore: [0, -.01, -.075, .15, 0, -.12], eye: [.19, -.28, -.52], turn: [.06, .18, 0], move(g, s) { const r = n(g, 'round'); r.visible = s.loaded && s.kick < .5; n(g, 'spin').rotation.z -= s.dt * (1.4 + 24 * s.spin); pulseScale(n(g, 'moleHalo'), s, 1, .15, 8.5); } },
];
export { giantNuke2 };
