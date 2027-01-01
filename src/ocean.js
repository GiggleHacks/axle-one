import { burst } from './debris.js'; import { bleed, gibs } from './blood.js'; import { drive, B as B2, note } from './burrow.js'; import { blast } from './dig.js';
// ocean.js v1.0 - under the sea. Crash into the ocean, or dive from the surface, and there is a whole world down there: reefs, kelp, a trench that glows, fish, whales, ruins.
// It is a flat piece of sea around the place where you went in: x and z along the bottom, y up, 0 at the surface, in metres. Only you see your fish.
import * as THREE from 'three';
import * as M from './main.js'; import { S, toF, mpx, low, touch } from './main.js'; import { FLORA, FISH, BIG, SITES } from './reef.js'; import * as GO from './gore.js'; import * as CR from './creatures.js'; import * as geoData from './geo.js'; import * as snd from './audio.js'; import { call } from './calls.js'; import { I, axis } from './input.js'; import { label } from './cmd.js'; import * as WS from './watersplash.js'; import * as NYC from './nyc.js';
const V = THREE.Vector3, QU = THREE.Quaternion, R = Math.random, rnd = a => (R() - .5) * 2 * a, clamp = THREE.MathUtils.clamp, sm = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp, ex = (dt, k) => 1 - Math.exp(-dt * k), Y = new V(0, 1, 0), X = new V(1, 0, 0), t1 = new V(), t2 = new V(), t3 = new V(), qa = new QU(), qb = new QU(), m4 = new THREE.Matrix4(), one = new V(1, 1, 1);
const CH = 32, NC = 20, RAD = low ? 2 : 3;                    // size of a piece of sea bed, how finely it is cut, how many pieces in every direction
export const O = { on: false, phase: '', t: 0, depth: 0, kills: 0, fish: [], big: [], sites: [], chunks: new Map(), pops: 0 };
let hud, world, grp, veil, veilV = 0, ready = false, U, A = null, E = { x: 0, z: 0 }, flora = {}, mats = {}, floorMat, dome, top, rays, snow, bub, B = [], bi = 0, jelly, dirty = false, fogC, hid = [], vel = new V(), look = 0;

// ---------------------------------------------------------------- the shape of the bottom
const h2 = (x, z) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const vn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g); return lerp(lerp(h2(i, j), h2(i + 1, j), u), lerp(h2(i, j + 1), h2(i + 1, j + 1), u), w); };
function lay(x, z) {                                         // height, how much reef, how much trench
  const near = Math.exp(-((x - E.x) ** 2 + (z - E.z) ** 2) / 5400), r = 1 - Math.abs(2 * vn(x / 150 + 31.4, z / 150 + 7.7) - 1), tr = sm(r, .84, .985) * (1 - near), reef = Math.max(sm(vn(x / 46 + 9.2, z / 46 + 3.1), .5, .74), near * .8) * (1 - tr);
  let h = lerp(-23 - 15 * vn(x / 120 + 2, z / 120 + 5), -27, near) - tr * 36 + reef * (2 + 4.5 * vn(x / 17, z / 17)) + (vn(x / 7, z / 7) - .5) * (.7 + reef * 1.8) + (vn(x / 2.6, z / 2.6) - .5) * .28; for (const s of O.sites) { const d = Math.hypot(x - s.x, z - s.z); if (d < 26) h = lerp(s.y, h, sm(d, 13, 26)); } return [Math.min(-11, h), reef, tr];
}
export const bed = (x, z) => lay(x, z)[0];
const toL = (p, o) => { const d = t3.copy(p).sub(A.o), x = d.dot(A.e), y = d.dot(A.u), z = d.dot(A.z); return o.set(x, y, z).multiplyScalar(1000); };
const fromL = (l, o) => { const { x, y, z } = l; return o.copy(A.o).addScaledVector(A.e, x / 1000).addScaledVector(A.u, y / 1000).addScaledVector(A.z, z / 1000); }, dirF = (l, o) => { const { x, y, z } = l; return o.set(0, 0, 0).addScaledVector(A.e, x).addScaledVector(A.u, y).addScaledVector(A.z, z); };
const lq = new V(); export const floorAt = (p) => A ? (toL(p, lq), A.R + (bed(lq.x, lq.z) + (lq.x * lq.x + lq.z * lq.z) / (2e3 * A.R)) / 1e3) : S.F.b?.R || 6371;
let nearBed = (e) => !O.on || !A ? false : (toL(e, lq), lq.y <= bed(lq.x, lq.z) + 3.5);
let bulletKick = () => O.on ? 1 + clamp((vel.length() - 14) / 90, 0, 0.48) : 1;
export function wet() {                                       // is there open sea right below?
  const n = S.nav; if (n?.key !== 'earth' || S.F.b !== n || !S.F.rot) return false; const P = world.planets.get(n), p = S.mode === 'WALK' ? S.man.pos : S.pos; if (!P || S.under > 1) return false; if (P.city?.sites.at(p)?.p.isle) return false; if (NYC.isWater(p)) return true; if (P.terrain(p) - n.R > .0005) return false; return M.near.sea || !(geoData.ready() && geoData.country(S.lat, S.lon));
}

// ---------------------------------------------------------------- light in the water
const SEA = `uniform vec3 uUpC, uMid, uLow, uSun, uSunD, uCam; uniform float uT, uDay, uNight;
float h31(vec3 p){ p = fract(p*.3183099+vec3(.1,.17,.13)); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x), mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y), mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x), mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y), f.z); }
vec3 sea(vec3 d){ vec3 c = mix(uMid,uUpC,pow(max(d.y,0.),.78)); c = mix(c,uLow,smoothstep(.04,-.72,d.y)); float s = max(dot(d,uSunD),0.); return c+uSun*(pow(s,6.)*.32+pow(s,48.)*.85); }
float caus1(vec2 p){ p = mod(p*.44,6.2831853)-250.; vec2 i = p; float c = 1.; for(int n=0;n<4;n++){ float t = uT*.58*(1.-3.4/float(n+1)); i = p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x)); c += 1./length(vec2(p.x/(sin(i.x+t)/.0052),p.y/(cos(i.y+t)/.0052))); } c = 1.16-pow(c/4.,1.42); return min(pow(abs(c),7.5),3.2); }
vec3 causRGB(vec2 p){ float r = caus1(p + vec2(.04, .02)), g = caus1(p), b = caus1(p - vec2(.04, .03)); return vec3(r*.88, g*1.04, b*1.12); }`;
const SWAY = { reef: 'transformed.xz += vec2(sin(uT*1.1+fract(ip.x*.17)*9.+position.y*1.6),cos(uT*.9+fract(ip.z*.13)*9.+position.y*1.3))*position.y*position.y*.05;', soft: 'transformed.xz += vec2(sin(uT*1.5+ip.x*.6+position.y*2.),cos(uT*1.2+ip.z*.6+position.y*2.4))*position.y*.2;', kelp: 'transformed.xz += vec2(sin(uT*.7+ip.x*.12+position.y*.32),cos(uT*.55+ip.z*.12+position.y*.27))*position.y*.075;', fish: 'transformed.x += sin(position.z*5.-uT*13.+float(gl_InstanceID)*1.7)*.09*smoothstep(-.3,.6,position.z)*uAlive;', shark: 'transformed.x += sin(position.z*1.1-uT*3.4)*.2*smoothstep(-1.5,2.4,position.z)*uAlive;', whale: 'transformed.y += sin(position.z*.28-uT*1.05)*.75*smoothstep(-5.,9.,position.z)*uAlive;', manta: 'float ax = abs(position.x); transformed.y += sin(uT*1.7-ax*.75)*ax*ax*.13*uAlive;', jelly: 'float jq = sin(uT*2.1+float(gl_InstanceID)*2.3); transformed.xz *= 1.+(.13*jq)*step(-.1,position.y); transformed.y += jq*.05; float jd = max(0.,-position.y); transformed.xz += vec2(sin(jd*2.2-uT*1.8+float(gl_InstanceID)),cos(jd*1.8-uT*1.5+float(gl_InstanceID)*1.3))*jd*.13;' };
function mat(sway = "", o = {}, sand = 0) {
  let m = sway === "fish" || sway === "shark" || sway === "whale" || sway === "manta", i = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: m ? 0.26 : sand ? 0.86 : 0.74, metalness: m ? 0.24 : 0.04, ...o }), s = i.alive = { value: 1 };
  return i.fog = false, i.customProgramCacheKey = () => "seapbr_" + sway + "_" + sand, i.onBeforeCompile = (a) => {
    Object.assign(a.uniforms, U, { uAlive: s }), a.vertexShader = a.vertexShader.replace("#include <common>", `#include <common>
uniform float uT, uAlive; uniform mat4 uInv; varying vec3 vL;`).replace("#include <begin_vertex>", `#include <begin_vertex>
#ifdef USE_INSTANCING
vec3 ip = instanceMatrix[3].xyz;
#else
vec3 ip = vec3(0.);
#endif
${SWAY[sway] || ""}`).replace("#include <project_vertex>", `#include <project_vertex>
vec4 wq = vec4(transformed,1.);
#ifdef USE_INSTANCING
wq = instanceMatrix*wq;
#endif
vL = (uInv*(modelMatrix*wq)).xyz;`);
    let r = sand ? "float r1 = sin(vL.x*3.6+vL.z*5.4+sin(vL.x*.7)*2.2+sin(vL.z*.9)*1.7); float r2 = vn3(vL*2.4)*0.65 + vn3(vL*9.5)*0.35; sH = r1*0.14 + r2*0.22; diffuseColor.rgb *= (.84 + .16*r1) * (.82 + .34*r2);" : m ? "float sc = vn3(vL*18.)*0.5 + vn3(vL*42.)*0.5; sH = sc*0.08; diffuseColor.rgb *= (.88 + .22*sc);" : "float gr = vn3(vL*1.8)*0.55 + vn3(vL*7.2)*0.45; sH = gr*0.24; diffuseColor.rgb *= (.78 + .42*gr);";
    a.fragmentShader = a.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vL; uniform vec3 uUpV; float sH;
${SEA}`).replace("#include <color_fragment>", `#include <color_fragment>
  { ${r} }
  float gw = max(max(vColor.r,vColor.g),vColor.b);
  if(gw>1.7) diffuseColor.rgb *= .52/gw;
  // Naturalize overly bright vertex colors & apply Beer-Lambert vertical red-light absorption with depth
  float depthM = max(0., -vL.y);
  vec3 vAbsorb = exp(-depthM * vec3(.026, .009, .0045));
  if(gw <= 1.7) diffuseColor.rgb *= mix(vec3(1.), vAbsorb, .65);`).replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
  { vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); float dhx = dFdx(sH), dhy = dFdy(sH); vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float dt = dot(dpx, r1);
    if(abs(dt) > 1e-6) normal = normalize(abs(dt)*normal - sign(dt)*(dhx*r1+dhy*r2)*${sand ? "1.35" : m ? "0.65" : "1.45"}); }`).replace("#include <opaque_fragment>", `
  float up1 = dot(normal,uUpV);
  float cFade = exp(vL.y*.032) * max(0., .22 + .78*up1);
  vec3 cWeb = causRGB(vL.xz + vL.y*.28);
  outgoingLight += diffuseColor.rgb * uSun * cWeb * cFade * 1.65;
  // Wet Fresnel rim scatter & iridescent sheen on swimming marine life
  float ndv = clamp(dot(normalize(normal), normalize(vViewPosition)), 0., 1.);
  float rim = pow(1. - ndv, 3.2);
  outgoingLight += (uUpC * .45 + uSun * .28 * cFade) * rim * ${m ? "0.85" : "0.28"};
  if(gw>1.7) outgoingLight += vColor.rgb*(.24+uNight*.42)*(.8+.2*sin(uT*1.6+vL.x*.7+vL.z*.5));
  #include <opaque_fragment>`).replace("#include <fog_fragment>", "vec3 fd = vL-uCam; float fl = length(fd); vec3 fT = exp(-fl*vec3(.062,.024,.0145)); gl_FragColor.rgb = gl_FragColor.rgb*fT+sea(fd/max(fl,.001))*(1.-fT);");
  }, i;
}
const LV = '#include <common>\n#include <logdepthbuf_pars_vertex>\n', LF = '#include <common>\n#include <logdepthbuf_pars_fragment>\n', shader = (v, f, o) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: LV + v.replace('END', '\n#include <logdepthbuf_vertex>\n'), fragmentShader: LF + SEA + f.replace('BEGIN', '\n#include <logdepthbuf_fragment>\n'), ...o });

function make() {
  ready = true, U = { uT: { value: 0 }, uDay: { value: 1 }, uNight: { value: 0 }, uUpC: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uSun: { value: new THREE.Color() }, uSunD: { value: new V(0, 1, 0) }, uCam: { value: new V() }, uInv: { value: new THREE.Matrix4() }, uUpV: { value: new V() }, uPx: { value: 1 } }, fogC = new THREE.Color(), floorMat = mat("", { side: THREE.FrontSide }, 1);
  let e = low ? 0.45 : 1;
  for (let [u, k] of Object.entries(FLORA)) {
    let d = Math.round(({ grass: 3600, rock: 900, kelp: 420 }[u] || 700) * e), p = flora[u] = new THREE.InstancedMesh(k(), mat({ kelp: "kelp", grass: "soft", anemone: "soft", fan: "reef", bulb: "reef" }[u] || ""), d);
    p.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(d * 3).fill(1), 3), p.count = 0, p.frustumCulled = false, grp.add(p);
  }
  FISH.forEach((u, s) => {
    u.i = s, u.n = Math.round(u.n * (low ? 0.5 : 1));
    let d = u.n * 2, p = u.m = new THREE.InstancedMesh(u.geo(), mat("fish"), d);
    p.frustumCulled = false, p.instanceMatrix.setUsage(THREE.DynamicDrawUsage), p.count = 0, grp.add(p);
  }), jelly = new THREE.InstancedMesh(BIG.jelly(), mat("jelly", { transparent: true, opacity: 0.62, depthWrite: false }), low ? 8 : 20), jelly.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(jelly.count * 3).fill(1), 3), jelly.frustumCulled = false, jelly.renderOrder = 4, grp.add(jelly), dome = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 20), shader("varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);END}", "varying vec3 vD; void main(){BEGIN gl_FragColor = vec4(sea(normalize(vD)),1.); }", { side: THREE.BackSide, depthWrite: false })), dome.renderOrder = -20, dome.frustumCulled = false, grp.add(dome), top = new THREE.Mesh(new THREE.PlaneGeometry(800, 800).rotateX(Math.PI / 2), shader("varying vec3 vP; uniform mat4 uInv; void main(){ vec4 w = modelMatrix*vec4(position,1.); vP = (uInv*w).xyz; gl_Position = projectionMatrix*viewMatrix*w;END}", `varying vec3 vP; float wv(vec2 p){ return sin(p.x*.9+uT*1.3)+.7*sin(p.y*1.3-uT*1.1+p.x*.4)+.5*sin(p.x*2.3+p.y*1.9+uT*2.1)+.3*sin(p.y*4.1-p.x*2.7-uT*2.9); }
void main(){BEGIN vec3 d = vP-uCam; float l = length(d); d /= l; vec2 e = vec2(.08,0.); float f = 1./(1.+l*.03), h = wv(vP.xz); vec2 g = vec2(wv(vP.xz+e)-h,wv(vP.xz+e.yx)-h)/.08; vec3 n = normalize(vec3(-g.x*.085*f,1.,-g.y*.085*f)); float c = dot(d,n), w = smoothstep(.56,.76,c);
vec3 sky = mix(vec3(.08,.36,.52),vec3(.36,.68,.84),smoothstep(.64,1.,c))*(.04+uDay*1.12); float sp = pow(max(dot(normalize(d+vec3(n.x,0.,n.z)*.7),uSunD),0.),110.); vec3 m = sea(vec3(d.x,-d.y*.38,d.z))*1.12; vec3 k = mix(m,sky,w)+uSun*(sp*9.+caus1(vP.xz*.8)*.28*(1.-w*.5)); vec3 T = exp(-l*vec3(.052,.019,.013)); gl_FragColor = vec4(k*T+sea(d)*(1.-T),1.); }`, { side: THREE.DoubleSide })), top.frustumCulled = false, grp.add(top);
  let t = low ? 16 : 44, n = new THREE.InstancedBufferGeometry(), o = new THREE.PlaneGeometry(1, 1, 1, 8);
  n.index = o.index, n.setAttribute("position", o.attributes.position);
  let i = new Float32Array(t * 4);
  for (let u = 0; u < i.length; u++) i[u] = R();
  n.setAttribute("sd", new THREE.InstancedBufferAttribute(i, 4)), n.instanceCount = t, rays = new THREE.Mesh(n, shader("attribute vec4 sd; uniform vec3 uCam, uSunD; uniform float uT; uniform mat4 uInv; varying vec2 vU; varying float vK; void main(){ float k = 46.; vec2 c = (fract(sd.xy-uCam.xz/(k*2.))-.5)*k*2.; float y = position.y+.5; vec3 b = vec3(uCam.x+c.x,0.,uCam.z+c.y), a = normalize(vec3(uSunD.x*.9,-1.*uSunD.y,uSunD.z*.9)*vec3(-1.,1.,-1.)); float len = 24.+sd.w*26.; vec3 p = b+a*(1.-y)*len; vec3 s = normalize(cross(a,uCam-p)); p += s*position.x*(1.2+sd.z*3.8)*(1.+(1.-y)*1.1); vU = vec2(position.x*2.,y); float r = length(c); vK = (.35+.65*pow(.5+.5*sin(uT*(.25+sd.z*.4)+sd.w*20.),2.))*smoothstep(k,k*.55,r)*smoothstep(1.5,8.,r); gl_Position = projectionMatrix*viewMatrix*(modelMatrix*vec4(p,1.));END}", "varying vec2 vU; varying float vK; void main(){BEGIN float a = pow(max(0.,1.-abs(vU.x)),1.6)*smoothstep(0.,.75,vU.y)*vK*(.8+.2*sin(vU.x*9.+uT)); gl_FragColor = vec4(uSun*vec3(.55,.95,1.)*a*.2,1.); }", { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })), rays.frustumCulled = false, rays.renderOrder = 6, grp.add(rays);
  let s2 = low ? 500 : 1700, a = new THREE.BufferGeometry(), N = new Float32Array(s2 * 3);
  for (let u = 0; u < N.length; u++) N[u] = R();
  a.setAttribute("position", new THREE.BufferAttribute(N, 3)), snow = new THREE.Points(a, shader("uniform vec3 uCam; uniform float uT, uPx; varying float vK, vS; void main(){ float k = 15.; vec3 p = (fract(position+vec3(sin(uT*.2+position.z*30.)*.02,-uT*.007,uT*.006)-uCam/(k*2.))-.5)*k*2.+uCam; vec4 m = viewMatrix*(modelMatrix*vec4(p,1.)); float d = max(.2,-m.z); gl_Position = projectionMatrix*m; vS = fract(position.x*91.); gl_PointSize = clamp((.012+vS*.022)*uPx/d,1.,14.); vK = smoothstep(k,k*.4,d)*smoothstep(.2,1.4,d)*step(p.y,-.1);END}", "varying float vK, vS; void main(){BEGIN float r = length(gl_PointCoord*2.-1.); if(r>1.) discard; vec3 c = mix(uMid*2.4+uSun*.22,vec3(.15,1.5,1.3)*(.5+.5*sin(uT*2.+vS*60.)),uNight*step(.6,vS)); gl_FragColor = vec4(c*(1.-r*r)*vK,1.); }", { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })), snow.frustumCulled = false, snow.renderOrder = 7, grp.add(snow);
  let l = low ? 300 : 900, c = new THREE.BufferGeometry();
  B = Array.from({ length: l }, () => ({ l: 0, p: new V(), v: new V(), s: 0.1, w: 0 })), c.setAttribute("position", new THREE.BufferAttribute(new Float32Array(l * 3), 3)), c.setAttribute("s", new THREE.BufferAttribute(new Float32Array(l), 1)), bub = new THREE.Points(c, shader("attribute float s; uniform float uPx; varying float vK; void main(){ vec4 m = viewMatrix*(modelMatrix*vec4(position,1.)); gl_Position = s > 0. ? projectionMatrix*m : vec4(2.,2.,2.,1.); float d = max(.15,-m.z); gl_PointSize = clamp(s*2.*uPx/d,1.5,160.); vK = exp(-d*.03)*smoothstep(.15,.5,d);END}", "varying float vK; void main(){BEGIN vec2 p = gl_PointCoord*2.-1.; float r = length(p); if(r>1.) discard; float e = smoothstep(.55,1.,r)*(1.-smoothstep(.93,1.,r)), g = smoothstep(.3,0.,length(p-vec2(-.36,-.4))); gl_FragColor = vec4((uUpC*1.6+.05)*(e*.9+.08)+(uSun*.8+uUpC*1.5)*g,1.)*vK; }", { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })), bub.frustumCulled = false, bub.renderOrder = 8, grp.add(bub);
}
export function bubble(p, n = 1, sp = .2, s = .05, v) { for (let i = 0; i < n; i++) { const b = B[bi = (bi + 1) % B.length]; b.l = 14; b.p.set(p.x + rnd(sp), p.y + rnd(sp), p.z + rnd(sp)); b.s = s * (.35 + R() * R() * 1.6); b.v.set(rnd(.4), 0, rnd(.4)); if (v) b.v.add(v); b.w = R() * 6; } }

// ---------------------------------------------------------------- pieces of sea bed with what grows on them
const PAL = { coral: [[0.74, 0.46, 0.32], [0.68, 0.54, 0.34], [0.58, 0.44, 0.38], [0.62, 0.34, 0.28], [0.72, 0.62, 0.42], [0.38, 0.48, 0.38], [0.66, 0.48, 0.42], [0.52, 0.46, 0.36]], grass: [[0.18, 0.34, 0.14], [0.24, 0.38, 0.16], [0.14, 0.28, 0.18]], bulb: [[0.18, 0.92, 0.88], [0.26, 0.48, 1.05], [0.82, 0.28, 0.78], [0.28, 0.95, 0.42]] };
function chunk(cx, cz) {
  const s = CH / NC, w = NC + 1, pos = new Float32Array(w * w * 3), nor = new Float32Array(w * w * 3), col = new Float32Array(w * w * 3), ix = [], H = [], K = []; for (let j = -1; j <= w; j++) for (let i = -1; i <= w; i++) { const l = lay(cx * CH + i * s, cz * CH + j * s); H.push(l[0]); K.push(l); } const W = w + 2, at = (i, j) => H[(j + 1) * W + i + 1];
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const n = (j * w + i) * 3, h = at(i, j), [, reef, tr] = K[(j + 1) * W + i + 1], g = vn((cx * CH + i * s) / 3, (cz * CH + j * s) / 3); pos.set([cx * CH + i * s, h, cz * CH + j * s], n); t1.set(at(i - 1, j) - at(i + 1, j), 2 * s, at(i, j - 1) - at(i, j + 1)).normalize(); nor.set([t1.x, t1.y, t1.z], n); const k = Math.min(1, reef * 1.1 * (.55 + g * .8)); col.set([lerp(lerp(.86, .42, k), .22, tr), lerp(lerp(.78, .36, k), .24, tr), lerp(lerp(.58, .36, k), .34, tr)], n); if (i < NC && j < NC) { const a = j * w + i; ix.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(ix); const m = new THREE.Mesh(geo, floorMat); m.receiveShadow = true; grp.add(m);
  let q = (cx * 73856093 ^ cz * 19349663) >>> 0 || 1; const r = () => (q = (Math.imul(q, 48271) >>> 0) % 2147483647) / 2147483647, inst = {}, solid = []; const put = (k, x, y, z, s, c, tilt = .15, sy = 1) => { (inst[k] ||= []).push([m4.compose(t1.set(x, y, z), qa.setFromEuler(new THREE.Euler((r() - .5) * tilt, r() * 6.283, (r() - .5) * tilt)), t2.set(s, s * sy, s)).toArray(), c]); }, shade = (c, a = .25) => { const k = 1 - a / 2 + r() * a; return c.map(v => v * k); }, any = L => L[Math.floor(r() * L.length)];
  for (let i = 0, n = low ? 70 : 170; i < n; i++) {
    const x = (cx + r()) * CH, z = (cz + r()) * CH, [y, reef, tr] = lay(x, z), a = r(), b = r(); if (O.sites.some(s => Math.hypot(x - s.x, z - s.z) < 12) && a < .8) continue; const kelp = sm(vn(x / 60 + 77, z / 60), .58, .72) * (1 - tr) * (1 - Math.exp(-((x - E.x) ** 2 + (z - E.z) ** 2) / 700));
    if (tr > .35) { if (a < .3) put('bulb', x, y, z, .8 + b * 1.4, shade(any(PAL.bulb))); else if (a < .42) { const s = .6 + b * 2.4; put('rock', x, y, z, s, shade([.3, .32, .42])); if (s > 1.2) solid.push([x, y, z, s * .95]); } else if (a < .5) put('tubes', x, y, z, .8 + b, shade([1.3, .35, .3])); continue; }
    if (kelp > .3 && a < .17 * kelp) { put('kelp', x, y - .1, z, .75 + b * .35, shade([1, 1, 1], .4), .05); continue; }
    if (reef > .3 && r() < .25 + reef) { const c = shade(any(PAL.coral)), k = r(); if (k < .2) put('stag', x, y, z, .9 + b * 1.5, c); else if (k < .33) put('table', x, y, z, .8 + b * 1.6, c); else if (k < .47) { const s = .5 + b * 1.5; put('brain', x, y, z, s, c); if (s > 1.1) solid.push([x, y + s * .2, z, s * .75]); } else if (k < .62) put('fan', x, y, z, .8 + b * 1.4, c, .3); else if (k < .75) put('tubes', x, y, z, .6 + b * 1.1, c); else if (k < .88) put('anemone', x, y, z, .8 + b * 1.1, c); else { const s = .6 + b * b * 3; put('rock', x, y, z, s, shade([.62, .55, .55])); if (s > 1.1) solid.push([x, y, z, s * .95]); } }
    else if (a < .62) { for (let j = 0; j < 3; j++) { const X = x + (r() - .5) * 2.4, Z = z + (r() - .5) * 2.4; put('grass', X, bed(X, Z), Z, .7 + r() * .9, shade(any(PAL.grass), .5)); } } else if (a < .69) put('star', x, y, z, .8 + b, shade(any(PAL.coral)), .1); else if (a < .75) { const s = .3 + b * b * 2.6; put('rock', x, y, z, s, shade([.75, .7, .62])); if (s > 1.1) solid.push([x, y, z, s * .95]); } else if (a < .755) put('bulb', x, y, z, .6 + b * .5, shade(any(PAL.bulb)));
  }
  dirty = true; return { cx, cz, m, inst, solid };
}
const REACH = { grass: 1, star: 1, anemone: 1, stag: 2, tubes: 2, fan: 2, brain: 2, bulb: 2 };          // small things are not worth drawing far away
function fill() { dirty = false; const n = {}; for (const c of O.chunks.values()) for (const k in c.inst) { if (Math.max(Math.abs(c.cx - O.cx), Math.abs(c.cz - O.cz)) > (REACH[k] ?? 3)) continue; const o = flora[k], cap = o.instanceMatrix.count; for (const [m, q] of c.inst[k]) { const i = n[k] = n[k] || 0; if (i >= cap) break; o.instanceMatrix.array.set(m, i * 16); o.instanceColor.array.set(q, i * 3); n[k]++; } } for (const k in flora) { const o = flora[k]; o.count = n[k] || 0; o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true; } }
function around(l, all) {
  const cx = Math.floor(l.x / CH), cz = Math.floor(l.z / CH); if (cx !== O.cx || cz !== O.cz) { O.cx = cx; O.cz = cz; dirty = true; } for (const [k, c] of O.chunks) if (Math.max(Math.abs(c.cx - cx), Math.abs(c.cz - cz)) > RAD + 1) { c.m.removeFromParent(); c.m.geometry.dispose(); O.chunks.delete(k); dirty = true; }
  let n = 0; for (let r = 0; r <= RAD; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const k = `${cx + i},${cz + j}`; if (O.chunks.has(k)) continue; O.chunks.set(k, chunk(cx + i, cz + j)); if (++n >= (all ? 99 : 1)) return fill(); } if (dirty) fill();
}
function site(kind, x, z) {
  let s = SITES[kind](), y = bed(x, z), a = R() * 6.28, c = Math.cos(a), k = Math.sin(a);
  s.geo.rotateY(a), s.geo.translate(x, y, z);
  let m = new THREE.Mesh(s.geo, mats.site ||= mat());
  m.castShadow = m.receiveShadow = true, m.frustumCulled = false, grp.add(m);
  let c2 = ([h, d, X, Yy]) => [x + h * c + X * k, y + d, z - h * k + X * c, Yy], u = { kind: kind, x: x, y: y, z: z, m: m, hp: 28, gone: 0, solid: s.solid.map(c2), jets: (s.jets || []).map(c2) };
  u.target = { sea: 1, structure: 1, local: 1, tame: true, siteObj: u, l: new V(x, y + 3.5, z), p: fromL(new V(x, y + 3.5, z), new V()), r: 6.5, hp: 28, blood: [0.55, 0.5, 0.42] }, O.sites.push(u);
}

// ---------------------------------------------------------------- the animals
function animal(kind, far = 30) {
  const DEF = { shark: { r: 1.1, hp: 22, v: 3.2, len: 1 }, manta: { r: 1.5, hp: 16, v: 1.9, len: 1 }, turtle: { r: .8, hp: 12, v: 1, len: 1.2 }, whale: { r: 2.6, hp: 90, v: 2.6, len: 1 } }[kind], g = new THREE.Group(), body = new THREE.Mesh(BIG[kind](), mat(kind)); body.castShadow = true; body.frustumCulled = false; g.add(body); const o = { sea: 1, big: 1, local: 1, tame: kind !== 'shark', kind, m: g, mat: body.material, limbs: [], ...DEF, hp0: DEF.hp, p: new V(), l: new V(), h: new V(0, 0, 1), goal: null, t: R() * 9, roll: 0, blood: [.6, .02, .03] };
  if (kind === 'turtle') for (const [x, z, s, k] of [[.42, -.5, 1, 1.25], [-.42, -.5, -1, 1.25], [.36, .5, 1, .7], [-.36, .5, -1, .7]]) { const f = new THREE.Mesh(BIG.flipper(), body.material); f.position.set(x, 0, z); f.scale.set(s * k, 1, k); f.frustumCulled = false; g.add(f); o.limbs.push([f, s, k]); }
  g.scale.setScalar(DEF.len); const me = toL(S.man.pos, new V()), a = R() * 6.28; o.l.set(me.x + Math.cos(a) * far, 0, me.z + Math.sin(a) * far); o.l.y = clamp(bed(o.l.x, o.l.z) + 5 + R() * 5, -60, -4); fromL(o.l, o.p); grp.add(g); O.big.push(o); return o;
}
function stock() {
  const me = toL(S.man.pos, new V()); for (const s of FISH) for (let k = 0; k < 2; k++) { const c = new V(me.x + rnd(24), 0, me.z + rnd(24)); c.y = bed(c.x, c.z) + 2 + R() * 6; const sc = { s, c, goal: c.clone(), t: 0, panic: 0, ring: s.n > 40 }; for (let i = 0; i < s.n; i++) { const w = Math.cbrt(s.n) * s.len * 1.5, off = new V(rnd(w), rnd(w * .55), rnd(w)); O.fish.push({ sea: 1, fish: 1, local: 1, tame: true, sc, s, off, l: c.clone().add(off), v: new V(rnd(1), 0, rnd(1)), p: new V(), size: s.len * (.75 + R() * .5), r: Math.max(.2, s.len * .55), hp: 1, ph: R() * 6.28, roll: 0 }); } }
  animal('shark', 34); animal('turtle', 13); animal('manta', 22); if (!low) { animal('shark', 48); animal('turtle', 26); animal('manta', 38); } animal('whale', 58);
  for (let i = 0; i < jelly.instanceMatrix.count; i++) { const l = new V(me.x + rnd(40), 0, me.z + rnd(40)); l.y = clamp(bed(l.x, l.z) + 4 + R() * 12, -60, -2.5); const s = .8 + R() * 1.6, o = { sea: 1, jel: 1, local: 1, tame: true, i, l, t: R() * 9, p: new V(), r: .5 * s, size: s, hp: 3, ph: R() * 6, blood: [.7, .4, 1] }; O.big.push(o); new THREE.Color(...[[1, .4, .9], [.35, .8, 1.2], [1.1, .6, .3], [.6, .5, 1.3]][i % 4]).toArray(jelly.instanceColor.array, i * 3); } jelly.instanceColor.needsUpdate = true;
}
const cloud = (p, col, n, s) => { for (let i = 0; i < n; i++) M.emit(t1.copy(p).addScaledVector(t2.set(rnd(1), rnd(1), rnd(1)), s * .00025), t3.set(rnd(1), rnd(1), rnd(1)).multiplyScalar(s * .0008).clone(), s * (.35 + R() * .6), 1.6 + R() * 2.6, col, .55); };
function chunks(o, n, cols, size) { const g = new THREE.Group(); for (let i = 0; i < n; i++) { const c = cols[i % cols.length], k = c.join(), m = new THREE.Mesh(chunks.g ||= new THREE.IcosahedronGeometry(1, 0), (chunks.m ||= {})[k] ||= new THREE.MeshLambertMaterial({ color: new THREE.Color(...c), emissive: new THREE.Color(...c).multiplyScalar(.12) })); m.position.set(rnd(size), rnd(size), rnd(size)); m.scale.set(size * (.15 + R() * .3), size * (.12 + R() * .2), size * (.15 + R() * .35)); g.add(m); } g.position.copy(o.l); grp.add(g); g.updateMatrixWorld(true); GO.apart(g, o.p, .5, null, o.blood || [.6, .03, .04], n, 1); g.removeFromParent(); }
function V4e(e, t) {
  if (!e || e.gone) return;
  e.gone = 1, e.target.gone = 1, e.solid.length = 0, e.jets.length = 0;
  let n = e.target.p.clone();
  chunks({ l: e.target.l, p: n, blood: [0.55, 0.5, 0.42] }, 22, [[0.62, 0.56, 0.46], [0.45, 0.42, 0.36], [0.28, 0.35, 0.32], [0.75, 0.68, 0.54]], 4.2), burst(n, t ? t.clone().multiplyScalar(14) : null, { n: low ? 16 : 36, size: 0.85, speed: 18, mix: [6, 1], glow: 0, tint: [0.58, 0.52, 0.44] }), cloud(n, [0.58, 0.54, 0.44], 28, 3.4), bubble(e.target.l, 55, 3.5, 0.14), snd.play("crumble", 0.95, 0.65), snd.play("boom_deep2", 0.75, 0.9), S.shake = Math.max(S.shake, 1.6), e.m.removeFromParent(), e.m.geometry.dispose();
}
export function hurt(o, w, n = 1, d = CR.power(w, n), i = null) {
  if (!(d > 0)) return;
  if (o.structure && o.siteObj) {
    if (o.gone) return;
    o.hp -= d, cloud(o.p, [0.55, 0.5, 0.42], 10, 1.8), bubble(o.l, 12, 1.2, 0.08), snd.play("crumble", 0.5, 1.1 + R() * 0.3), o.hp <= 0 && V4e(o.siteObj, i);
    return;
  }
  let heavy = w === 2 || w === 12 || w === 13 || w === 8 || w === 26 || w === 30 || d >= 8;
  if (o.gone) return;
  o.hp -= d;
  let a = o.blood || [0.72, 0.02, 0.03];
  cloud(o.p, a, o.big ? 14 : 9, o.big && !o.jel ? 1.6 : 0.85), bleed(o.p, a, i || new V(rnd(1), rnd(1), rnd(1)), o.big ? 1.6 : 1), bubble(o.l, 8, 0.35, 0.05), S.time - (hurt.t || 0) > 0.05 && (hurt.t = S.time, snd.play("h_splat", 0.45, 1.1 + R() * 0.5));
  for (let f of O.fish) !f.dead && f.l.distanceToSquared(o.l) < 220 && (f.sc.panic = 3.2);
  if (o.hp > 0) {
    o.kind === "shark" ? o.angry = 14 : o.kind && (o.flee = 6);
    return;
  }
  if (o.dead) {
    if (d < 2) return;
    o.gone = 1;
  } else O.kills++, o.dead = S.time;
  if (o.fish) {
    o.gone = 1, O.pops++, chunks(o, heavy ? 8 : 6, [[0.85, 0.06, 0.05], o.s.i === 1 ? [0.08, 0.3, 1] : o.s.i === 2 ? [0.7, 0.8, 0.9] : [1.1, 0.6, 0.15]], o.size * 0.65), gibs(o.p, a, i || new V(rnd(1), 1, rnd(1)), Math.max(0.7, o.size * 0.9)), cloud(o.p, [0.82, 0.02, 0.03], 18, 1.1), bubble(o.l, 16, 0.45, 0.06), snd.play("h_boom", 0.35, 1.55 + R() * 0.3);
    return;
  }
  if (o.jel) {
    o.gone = 1, chunks(o, 8, [[0.9, 0.45, 1.2], [0.5, 0.95, 1.2]], o.size * 0.65), cloud(o.p, [0.8, 0.45, 1.3], 28, 1.6), bubble(o.l, 22, 0.7, 0.08), snd.play("h_splat", 0.65, 0.7);
    return;
  }
  heavy || o.kind !== "whale" ? (o.gone = 1, O.pops++, chunks(o, o.kind === "whale" ? 28 : 18, [[0.82, 0.06, 0.05], [0.9, 0.85, 0.8], [0.4, 0.45, 0.5], [0.65, 0.04, 0.04]], o.r * 1.2), gibs(o.p, a, i || new V(rnd(1), 1, rnd(1)), clamp(o.r * 0.9, 1, 2.6)), cloud(o.p, [0.82, 0.02, 0.03], o.kind === "whale" ? 60 : 42, o.kind === "whale" ? 4 : 2.8), bubble(o.l, 55, 1.8, 0.11), snd.play("h_boom", 0.88, 0.78), snd.play("boom_deep2", 0.55, 1.1), S.shake = Math.max(S.shake, o.kind === "whale" ? 2.2 : 1.1)) : (cloud(o.p, [0.72, 0.02, 0.03], 26, 2.4), call("whale", 0.8, 0, 10, 0.6));
}
const fq = () => S.F.rot ? S.F.b.q : new QU(), face = (v, roll, o) => { M.lookQ(t1.copy(v).normalize().clone(), Y, o); return roll ? o.multiply(qa.setFromAxisAngle(t1.set(0, 0, 1), roll)) : o; };
function school(dt, me, mv) {
  let seen = /* @__PURE__ */ new Set();
  for (let o of O.fish) {
    let c = o.sc;
    if (!seen.has(c)) {
      if (seen.add(c), c.panic = Math.max(0, c.panic - dt), (c.t -= dt) < 0 || c.c.distanceTo(c.goal) < 1.5) {
        c.t = 6 + R() * 8;
        let a = R() * 6.28, d = 6 + R() * 20;
        c.goal.set(me.x + Math.cos(a) * d + mv.x * 2, 0, me.z + Math.sin(a) * d + mv.z * 2);
        let y = bed(c.goal.x, c.goal.z);
        c.goal.y = clamp(me.y + rnd(6), y + 1.4, Math.min(-1.5, y + 16));
      }
      let p = t1.copy(c.goal).sub(c.c), l = p.length();
      l > 70 ? c.c.copy(c.goal) : c.c.addScaledVector(p.normalize(), Math.min(l, c.s.v * (c.panic ? 1.8 : 0.55)) * dt), c.c.y = Math.max(c.c.y, bed(c.c.x, c.c.z) + 1.2), c.a = (c.a || 0) + dt * (c.ring ? 0.9 : 0.25);
    }
    if (o.gone) continue;
    if (o.dead) {
      o.roll += (Math.PI - o.roll) * ex(dt, 1.4), o.v.multiplyScalar(1 - ex(dt, 1.2)), o.v.y += (0.34 - o.v.y) * ex(dt, 0.8), o.l.addScaledVector(o.v, dt), R() < dt * 5 && cloud(o.p, [0.55, 0.02, 0.03], 1, 0.5), (S.time - o.dead > 16 || o.l.y > -0.3) && (o.gone = 1), fromL(o.l, o.p);
      continue;
    }
    let ca = Math.cos(c.a), sa = Math.sin(c.a), wob = Math.sin(S.time * 1.1 + o.ph) * 0.25;
    t1.set(c.c.x + o.off.x * ca - o.off.z * sa + wob, c.c.y + o.off.y + wob * 0.5, c.c.z + o.off.x * sa + o.off.z * ca).sub(o.l);
    let far = t1.length();
    far > 60 && (o.l.add(t1), t1.set(0, 0, 0));
    let want = t1.multiplyScalar(Math.min(1, 1 / Math.max(far, 0.3)) * o.s.v * (0.35 + Math.min(1.2, far * 0.35)));
    t2.copy(o.l).sub(me);
    let dm = t2.length();
    if (!o.dead && dm < o.r + 1.15 && mv.length() > 6.8) {
      hurt(o, 12, 1, 999, vel.clone().normalize()), S.shake = Math.max(S.shake, 0.35);
      continue;
    }
    dm < 2.6 && want.addScaledVector(t2, (2.6 - dm) * 2.4 / Math.max(dm, 0.2)), c.panic && want.addScaledVector(t2.set(Math.sin(o.ph * 7), Math.sin(o.ph * 3) * 0.5, Math.cos(o.ph * 5)), o.s.v * 1.7), o.v.lerp(want, ex(dt, c.panic ? 5 : 2.6)), o.l.addScaledVector(o.v, dt), ((o.f = (o.f || 0) + 1) % 4 === 0 || o.fy === void 0) && (o.fy = bed(o.l.x, o.l.z)), o.l.y = clamp(o.l.y, o.fy + 0.35, -0.5), fromL(o.l, o.p);
  }
  let n = new Array(FISH.length).fill(0);
  for (let o of O.fish) o.gone || (t2.copy(o.v), t2.lengthSq() < 25e-4 && t2.set(Math.cos(o.ph), 0, Math.sin(o.ph)), t2.y *= 0.55, o.q || (o.q = new QU()), face(t2, 0, qb), o.q.slerp(qb, ex(dt, o.dead ? 0.4 : 7)), qb.copy(o.q), o.roll && qb.multiply(qa.setFromAxisAngle(t1.set(0, 0, 1), o.roll)), m4.compose(o.l, qb, t3.setScalar(o.size)), m4.toArray(o.s.m.instanceMatrix.array, n[o.s.i]++ * 16));
  if (FISH.forEach((s, i) => {
    s.m.count = n[i], s.m.instanceMatrix.needsUpdate = true;
  }), O.fish.some((s) => s.gone) && (O.fish = O.fish.filter((s) => !s.gone)), O.fish.length < (low ? 150 : 330) && R() < dt * 0.8) {
    let s = FISH[Math.floor(R() * FISH.length)], a = O.fish.find((r) => r.s === s && !r.dead)?.sc;
    if (a && O.fish.filter((r) => r.s === s).length < s.m.instanceMatrix.count) {
      let r = R() * 6.28, l = new V(me.x + Math.cos(r) * 45, me.y, me.z + Math.sin(r) * 45);
      O.fish.push({ sea: 1, fish: 1, local: 1, tame: true, sc: a, s, off: new V(rnd(1.4), rnd(0.8), rnd(1.4)), l, v: new V(), p: new V(), size: s.len * (0.75 + R() * 0.5), r: Math.max(0.2, s.len * 0.55), hp: 1, ph: R() * 6.28, roll: 0 });
    }
  }
}
function beasts(dt, me, n) {
  let o2 = n ? n.length() : 0;
  for (let o of [...O.big]) {
    if (o.gone) {
      O.big.splice(O.big.indexOf(o), 1), o.jel ? m4.makeScale(0, 0, 0).toArray(jelly.instanceMatrix.array, o.i * 16) : (o.m.removeFromParent(), O.again = O.again || [], O.again.push([S.time + 40 + R() * 40, o.kind]));
      continue;
    }
    o.t += dt;
    let s2 = o.l.distanceTo(me);
    if (!o.dead && o2 > 8.5 && s2 < o.r + 1.5 && (hurt(o, 12, 1, Math.max(30, o2 * 3.5), vel.clone().normalize()), S.shake = Math.max(S.shake, 0.95), o.gone)) continue;
    if (o.jel) {
      o.l.y += (Math.sin(S.time * 2.1 + o.i * 2.3 + 1) * 0.35 + Math.sin(o.t * 0.13 + o.ph) * 0.25) * dt, o.l.x += Math.sin(o.t * 0.1 + o.ph) * 0.2 * dt, o.l.z += Math.cos(o.t * 0.08 + o.ph) * 0.2 * dt;
      for (let k of ["x", "z"]) Math.abs(o.l[k] - me[k]) > 46 && (o.l[k] = me[k] - Math.sign(o.l[k] - me[k]) * 45, o.l.y = bed(o.l.x, o.l.z) + 4 + R() * 9);
      o.l.y = clamp(o.l.y, bed(o.l.x, o.l.z) + 2.6 * o.size, -1.5), fromL(o.l, o.p), m4.compose(o.l, qa.setFromEuler(new THREE.Euler(Math.sin(o.t * 0.3 + o.ph) * 0.2, o.ph, Math.cos(o.t * 0.25 + o.ph) * 0.2)), t3.setScalar(o.size)).toArray(jelly.instanceMatrix.array, o.i * 16);
      continue;
    }
    let to = t1.copy(me).sub(o.l).clone(), d = to.length(), fl = bed(o.l.x, o.l.z), v = o.v;
    if (o.dead) o.roll += (Math.PI - o.roll) * ex(dt, 0.7), o.mat.alive.value *= 1 - ex(dt, 1), o.l.y = Math.max(fl + o.r * 0.55, o.l.y - 0.8 * dt), R() < dt * 9 && cloud(o.p, [0.6, 0.02, 0.03], 1, 1.4), S.time - o.dead > 45 && (o.gone = 1), v = 0;
    else {
      if (o.angry = Math.max(0, (o.angry || 0) - dt), o.flee = Math.max(0, (o.flee || 0) - dt), o.angry ? ((o.goal ||= new V()).copy(me), v = 8.5, d < 2.4 && (CR.bite({ p: o.p }, 14), cloud(S.man.pos, [0.6, 0.02, 0.03], 10, 0.7), o.angry = Math.max(0, o.angry - 4), o.goal = null, o.flee = 2.5)) : o.flee && (v = o.v * 2.6), !o.goal || o.l.distanceTo(o.goal) < (o.kind === "whale" ? 12 : 3) || o.t > 22) {
        o.t = 0;
        let a = Math.atan2(o.l.z - me.z, o.l.x - me.x) + 0.9 + R() * 1.6, q = { shark: 9 + R() * 16, turtle: 5 + R() * 12, manta: 7 + R() * 16, whale: 24 + R() * 14 }[o.kind] * (o.flee ? 2.4 : 1);
        o.goal = new V(me.x + Math.cos(a) * q, 0, me.z + Math.sin(a) * q);
        let y = bed(o.goal.x, o.goal.z);
        o.goal.y = o.kind === "whale" ? Math.max(y + 7, -11) : clamp(me.y + rnd(5), y + 2.2, -2.2);
      }
      t2.copy(o.goal).sub(o.l).normalize(), o.kind !== "whale" && d < 3.4 && !o.angry && t2.addScaledVector(to, -0.6 / Math.max(d, 0.5)).normalize(), d > 130 && (o.l.set(me.x + rnd(50), -8, me.z + rnd(50)), o.l.y = Math.max(bed(o.l.x, o.l.z) + 5, -20));
      let was = Math.atan2(o.h.x, o.h.z);
      o.h.lerp(t2, ex(dt, o.angry ? 3.5 : o.kind === "whale" ? 0.22 : 0.8)).normalize();
      let turn = Math.atan2(o.h.x, o.h.z) - was;
      turn > 3.14 && (turn -= 6.283), turn < -3.14 && (turn += 6.283), o.roll += (clamp(turn / Math.max(dt, 4e-3) * 0.7, -0.7, 0.7) - o.roll) * ex(dt, 2), o.l.addScaledVector(o.h, v * dt), o.l.y = clamp(o.l.y, fl + (o.kind === "whale" ? 4.5 : 1), o.kind === "whale" ? -3.4 : -1), o.kind === "whale" && (o.say = (o.say ?? 6) - dt) < 0 && (o.say = 11 + R() * 12, call("whale", 0.9, clamp(to.dot(t3.set(1, 0, 0)) / -40, -0.8, 0.8), d, 0.8 + R() * 0.5)), o.kind === "shark" && d < 12 && !o.met && (o.met = 1, call("heart", 0.7));
    }
    fromL(o.l, o.p), o.m.position.copy(o.l), face(t2.copy(o.h).setY(o.h.y * 0.7), o.roll, o.m.quaternion);
    for (let [f, s, k] of o.limbs) {
      let a = Math.sin(S.time * (o.flee ? 5 : 2) + (k < 1 ? 1.6 : 0)) * (o.dead ? 0 : 0.55);
      f.rotation.z = a * s, f.rotation.y = -s * 0.25 * Math.cos(S.time * 2);
    }
  }
  jelly.instanceMatrix.needsUpdate = true, O.again?.length && O.again[0][0] < S.time && animal(O.again.shift()[1], 62);
}

// ---------------------------------------------------------------- going in, coming out
function anchor(p) {
  const b = S.F.b, D = Math.PI / 180, u = p.clone().normalize(), la = Math.round(Math.asin(u.y) / D / .02) * .02, k = .02 / Math.max(.05, Math.cos(la * D)), lo = Math.round(Math.atan2(-u.z, u.x) / D / k) * k, o = new V(Math.cos(la * D) * Math.cos(lo * D), Math.sin(la * D), -Math.cos(la * D) * Math.sin(lo * D)), e = new V().crossVectors(Y, o).normalize(), z = new V().crossVectors(e, o);
  A = { b, R: b.R, u: o, o: o.clone().multiplyScalar(b.R), e, z, q: new QU().setFromRotationMatrix(new THREE.Matrix4().makeBasis(e, o, z)) };
}
function open(p, h) {
  if (!ready) make(); clear(); anchor(p); const l = toL(p, new V()); E = { x: l.x, z: l.z }; const dx = h.dot(A.e), dz = h.dot(A.z), k = Math.max(.01, Math.hypot(dx, dz)), F = [dx / k, dz / k], at = (f, s) => [l.x + F[0] * f - F[1] * s, l.z + F[1] * f + F[0] * s]; const L = ['temple', 'wreck', 'bones', 'vents'], i = O.visits = (O.visits ?? -1) + 1; [[31, -4], [-14, 60], [80, 44], [22, -64]].forEach((a, j) => site(L[(i + j) % 4], ...at(...a)));
  S.sea = true; O.on = true; O.kills = O.pops = 0; O.in = S.time; around(l, true); world.scene.fog = new THREE.FogExp2(0x06324a, .021); world.scene.background = fogC; snd.helmet(true); grp.visible = true;
}
function clear() { for (const c of O.chunks.values()) { c.m.removeFromParent(); c.m.geometry.dispose(); } O.chunks.clear(); for (const s of O.sites) { s.m.removeFromParent(); s.m.geometry.dispose(); } O.sites = []; for (const o of O.big) o.m?.removeFromParent(); O.big = []; O.fish = []; O.again = []; for (const b of B) b.l = 0; GO.clear(); if (jelly) { jelly.instanceMatrix.array.fill(0); jelly.instanceMatrix.needsUpdate = true; } }
function shut(e = false) {
  O.on = false, S.sea = false, O.phase = "", clear(), grp.visible = false, world.scene.fog = null, world.scene.background = null, snd.helmet(false), show(), M.near.clear(), e || (S.cut = true);
}
const splash = (v = 1) => {
  veilV = Math.max(veilV, Math.min(0.72, v * 0.65)), snd.play("h_splat", 0.55 * v, 0.42), snd.play("boom_deep2", 0.85 * v, 1.15), snd.splash?.(v);
};
function splashdown(e, t, n) {
  let o = n > 14, i = Math.max(n * 1.4, o ? 115 : 40);
  o && WS.trigger(e.clone(), t, i), S.shake = Math.max(S.shake, clamp(n * 0.06, 0.7, 3.6)), splash(clamp(n / 22, 0.65, 1.4));
  let s = o ? low ? 40 : 95 : 28;
  for (let a = 0; a < s; a++) M.emit(t1.copy(e).addScaledVector(t2.set(rnd(1), rnd(1), rnd(1)), 4e-3), t2.set(rnd(1), rnd(1), rnd(1)).multiplyScalar(0.012 + Math.min(0.04, n * 4e-4)).addScaledVector(t, 6e-3 + R() * 0.028), 0.45 + R() * 0.9, 1.4 + R() * 2.2, [0.82, 0.94, 1], 0.85);
  o && (snd.play("bd_explode1", clamp(n / 60, 0.4, 1), 0.68), snd.play("boom_deep2", clamp(n / 40, 0.5, 1), 0.75));
}
export function plunge(up, v, n = null) {
  let h = S.pos.clone().setLength(S.F.b.R), i = n ? n.clone().multiplyScalar(1e3) : S.vel.clone().multiplyScalar(1e3), s = -i.dot(up);
  s < Math.max(12, v) && i.addScaledVector(up, -(Math.max(12, v) - s));
  let a = Math.max(v, i.length(), 22), hard = i.clone().addScaledVector(up, -i.dot(up));
  hard.lengthSq() < 1e-6 && M.fwdOf(S.q, hard).addScaledVector(up, -hard.dot(up)), hard.lengthSq() < 1e-6 && hard.set(1, 0, 0).cross(up), hard.normalize(), S.ap = S.land = null, S.cruise = false, S.k = S.boost = S.warp = S.loose = S.imp = 0, M.stand(false), S.pos.copy(h).addScaledVector(up, -4e-3), open(h, hard);
  let l = S.man;
  l.pos.copy(h).addScaledVector(up, -22e-4), l.h.copy(hard), l.face.copy(hard), l.dir.copy(hard);
  let c = i.clone().normalize();
  l.pitch = clamp(Math.asin(clamp(c.dot(up), -1, 1)), -1.42, 0.45), S.view = 1;
  let u = clamp(a * 0.82, 26, 220);
  vel.copy(c).multiplyScalar(u), swimmer(false), splashdown(h, up, a), bubble(toL(l.pos, new V()), low ? 45 : 110, 2.8, 0.16, toLd(vel, new V()).multiplyScalar(0.3));
}
export function dive(deep = 0.9, t = null) {
  let m = S.man, up = m.pos.clone().normalize(), i = m.pos.clone().setLength(S.F.b.R), s = t ? t.clone() : up.clone().multiplyScalar(-Math.max(4, deep * 3.5)), a = s.length();
  open(i, m.h), m.pos.copy(i).addScaledVector(up, -Math.max(1e-3, deep / 1e3));
  let r = clamp(a * 0.9, Math.max(5, deep * 2.5), 220);
  vel.copy(s.lengthSq() > 1e-6 ? s.normalize().multiplyScalar(r) : up.clone().multiplyScalar(-r)), swimmer(false), a > 10 ? (splashdown(i, up, a), bubble(toL(m.pos, new V()), low ? 35 : 85, 2.2, 0.14, toLd(vel, new V()).multiplyScalar(0.25))) : (splash(0.65), bubble(toL(m.pos, new V()), 24, 0.8, 0.08));
}
function swimmer(e = false) {
  let m = S.man;
  S.mode = "WALK", S.gun = true, S.hop = null, S.bail = 0, O.phase = "swim", m.st = "swim", m.air = true, m.vz = m.mv = 0, m.v.set(0, 0, 0), S.vel.set(0, 0, 0), S.speed = vel.length() / 1e3, e && (S.cut = true), stock();
}


export function rise() { if (O.phase !== 'swim') return; O.phase = 'rise'; O.t = 0; S.mode = 'FLY'; S.view = 3; S.zoom = 15; S.lookY = .5; S.lookP = .1; S.cut = true; S.rec = null; O.vy = 0; snd.play('close', .8); snd.play('ignite', .8, .8); M.fwdOf(S.vis, O.head ||= new V()); const up = S.pos.clone().normalize(); O.head.addScaledVector(up, -O.head.dot(up)).normalize(); }
function sail(dt) {
  O.t += dt, I.mx = I.my = 0;
  let up = S.pos.clone().normalize(), l = toL(S.pos, new V());
  if (S.shake = Math.max(S.shake, 0.5), O.vy = Math.min(34, O.vy + dt * (10 + O.t * 14)), S.pos.addScaledVector(up, O.vy * dt / 1e3).addScaledVector(O.head, O.vy * 0.25 * dt / 1e3), bubble(l, low ? 3 : 9, 2, 0.15), M.lookQ(t1.copy(O.head).addScaledVector(up, 0.55).normalize().clone(), up, qb), S.q.slerp(qb, ex(dt, 1.8)), S.vis.copy(S.q), l.y > 0.5) {
    shut(), splash(1), S.pos.setLength(S.F.b.R + 6e-3), S.vel.copy(up).multiplyScalar(0.032).addScaledVector(O.head, 0.014), S.liftT = 1.4;
    for (let i = 0; i < 80; i++) M.emit(t1.copy(S.pos).addScaledVector(up, -4e-3), t2.set(rnd(1), rnd(1), rnd(1)).multiplyScalar(0.011).addScaledVector(up, 6e-3 + R() * 0.02).clone(), 0.3 + R() * 0.8, 1 + R() * 1.4, [0.8, 0.92, 1], 0.8);
  }
  S.speed = Math.abs(O.vy) / 1e3, M.measure();
}
function swim(dt) {
  let m = S.man, a = axis(), [mx, my] = M.mouseTurn(dt, 22e-4 / M.gun.zs), up = m.pos.clone().normalize();
  S.navPos = m.pos, M.measure2(m.pos), M.recall(dt), m.h.applyAxisAngle(up, -mx), m.h.addScaledVector(up, -m.h.dot(up)).normalize(), m.pitch = clamp(m.pitch - my, -1.56, 1.56);
  let f = m.h.clone().multiplyScalar(Math.cos(m.pitch)).addScaledVector(up, Math.sin(m.pitch)), r = new V().crossVectors(m.h, up), on = a.fwd || a.side || a.up;
  if (drive(m, dt, () => {
  })) {
    let w2 = toL(m.pos, new V()), A = bed(w2.x, w2.z);
    if (R() < dt * 45 && bubble(w2, 2, 0.6, 0.09), S.speed = (B2.drill?.speed || 0) / 1e3, O.depth = -w2.y, m.mv = B2.drill?.speed || 0, m.armed = S.gun, w2.y < A - 2.4) {
      shut(true), S.under = Math.max(4, (S.F.b.R - m.pos.length()) * 1e3), note("BROKE THROUGH THE OCEAN FLOOR!", 3.2);
      return;
    }
    school(dt, w2, toLd(vel, new V())), beasts(dt, w2, toLd(vel, new V())), around(w2, false);
    return;
  }
  let c = vel.length(), w = f.clone().multiplyScalar(a.fwd).addScaledVector(r, a.side * 0.85).addScaledVector(up, a.up * 0.9);
  w.lengthSq() > 1 && w.normalize();
  let h = a.boost ? 26 : 11;
  c > h + 4 ? (vel.multiplyScalar(Math.exp(-dt * 1.05)), on && vel.addScaledVector(w, 28 * dt), S.shake = Math.max(S.shake, clamp((c - 16) * 0.018, 0.08, 0.9))) : vel.lerp(w.multiplyScalar(h), ex(dt, on ? 3.2 : 1.1)), vel.addScaledVector(up, Math.sin(S.time * 0.9) * 0.05 * dt), m.pos.addScaledVector(vel, dt / 1e3);
  let l = toL(m.pos, new V()), fl = bed(l.x, l.z) + 0.75, fix = 0;
  if (l.y < fl) {
    let M2 = -vel.dot(up);
    M2 > 16 && (blast(m.pos.clone(), up.clone().negate(), 26, clamp(M2 / 22, 1, 2.5)), burst(m.pos.clone(), up.clone().multiplyScalar(14), { n: low ? 18 : 40, size: 0.45, speed: 22, mix: [6], glow: 0, tint: [0.65, 0.58, 0.44] }), cloud(m.pos, [0.62, 0.56, 0.42], 24, 3), bubble(l, 55, 2.5, 0.14), snd.play("boom_deep2", 0.85, 0.85), snd.play("crumble", 0.8, 0.75), S.shake = Math.max(S.shake, 2)), l.y = fl, fix = 1;
    let v = vel.dot(up);
    v < 0 && vel.addScaledVector(up, -v * 1.12);
  }
  let push = ([x, y, z, q], b) => {
    t1.set(l.x - x, l.y - y, l.z - z);
    let d = t1.length(), k = q + 0.45;
    if (d < k && d > 0.01) {
      if (b && c > 14) {
        V4e(b, vel.clone().normalize());
        return;
      }
      l.addScaledVector(t1, (k - d) / d), fix = 1;
    }
  };
  for (let s of O.sites) !s.gone && Math.hypot(s.x - l.x, s.z - l.z) < 22 && s.solid.forEach((A) => push(A, s));
  if (O.chunks.get(`${Math.floor(l.x / CH)},${Math.floor(l.z / CH)}`)?.solid.forEach((push2) => push(push2, null)), fix && fromL(l, m.pos), l.y > -0.35 && (a.up > 0 || vel.dot(up) > 0.8)) {
    let M2 = vel.clone(), A = vel.dot(up);
    m.pos.setLength(S.F.b.R + 6e-4), shut(), splash(clamp(A / 14, 0.6, 1.2)), m.st = A > 8 ? "jump" : "swim", m.v.copy(M2).addScaledVector(up, -A).multiplyScalar(32), m.vz = Math.max(0, A * 32), m.air = A > 5;
    return;
  }
  let v2 = vel.length();
  S.speed = v2 / 1e3, O.depth = -l.y, m.mv = v2, m.air = true, m.st = "swim", m.armed = S.gun, m.face.lerp(m.h, ex(dt, 12)).normalize(), m.lean = lerp(m.lean || 0, a.fwd > 0 || v2 > 12 ? 1 : 0.2, ex(dt, 3)), M.lookQ(f, Math.abs(f.dot(up)) > 0.98 ? m.h.clone().multiplyScalar(-Math.sign(f.dot(up))) : up, qb), qb.multiply(qa.setFromAxisAngle(Y, Math.PI)).multiply(qa.setFromAxisAngle(X, 1.35 * m.lean)), m.body.slerp(qb, ex(dt, 5)), M.pilot.update(dt, a.fwd > 0 || v2 > 10 ? "swim" : "float", { speed: clamp(v2 / 5.2, 0.3, 3.2) });
  let w3 = toLd(vel, new V());
  v2 > 14 && bubble(l, low ? 3 : 8, 0.55, 0.07 + clamp(v2 / 400, 0, 0.08), w3.clone().multiplyScalar(-0.22)), (O.breath = (O.breath ?? 2) - dt) < 0 && (O.breath = 3.4 + R() * 1.6, O.puff = 0.8, snd.play("jet", 0.12, 0.5)), (O.puff = (O.puff || 0) - dt) > 0 && R() < dt * 34 && bubble(t1.copy(l).add(toLd(f, t2).multiplyScalar(0.5)).add(t2.set(0, -0.25, 0)), 1, 0.16, 0.05), a.boost && on && R() < dt * 40 && bubble(l, 1, 0.4, 0.035), I.lmb && m.armed && R() < dt * 60 && bubble(t1.copy(l).add(toLd(f, t2).multiplyScalar(0.9 + R() * 7)), 1, 0.12, 0.035), school(dt, l, w3), beasts(dt, l, w3), around(l, false);
}
const toLd = (v, o) => { const x = v.dot(A.e), y = v.dot(A.u), z = v.dot(A.z); return o.set(x, y, z); };

export function init(e, up) {
  hud = e, world = up, grp = new THREE.Group(), grp.visible = false, up.scene.add(grp), up.hide.push(grp), veil = Object.assign(document.createElement("div"), { id: "splash" }), document.body.append(veil), veil.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:2;opacity:0;background:radial-gradient(ellipse at 50% 55%,rgba(255,255,255,.96),rgba(190,238,248,.93) 38%,rgba(60,160,190,.9) 78%,rgba(16,80,120,.95))";
  let n = mpx.drones, o = mpx.dhit;
  mpx.drones = () => O.on ? [...O.fish, ...O.big, ...O.sites.filter((m) => !m.gone).map((m) => m.target)].filter((i) => !i.gone) : n(), mpx.dhit = (i, s, m) => i.sea ? hurt(i, s, m) : o(i, s, m);
}
// the step of the player while he is down there. true: nothing else moves him
export function step(dt) {
  if (show(), !O.on) return false;
  if (S.dead || S.F.b !== A.b || !S.F.rot || (O.phase === "swim" ? S.man.pos : S.pos).distanceTo(A.o) > 8) return shut(), false;
  if (O.phase === "swim") {
    if (S.mode !== "WALK") return shut(), false;
    swim(dt);
  } else sail(dt);
  return true;
}
function show() { for (const o of hid) o.visible = true; hid = []; }
const hide = o => { if (o?.visible) { o.visible = false; hid.push(o); } };
// after the world is drawn up: take the sky away and put the sea in its place
export function update(dt) {
  if ((veilV > 0 || veil.style.opacity !== "0") && (veilV = Math.max(0, veilV - dt * 1.15), veil.style.opacity = Math.min(1, veilV * 1.3).toFixed(2)), snd.deep?.(O.on ? 1 : 0), !O.on) return;
  hide(world.sky.group), hide(world.dots);
  for (let p of world.planets.values()) hide(p.group);
  for (let g of world.glows.values()) hide(g);
  hide(world.hole), hide(world.borders), hide(M.near.g), hide(M.near.steps);
  let f = fq(), k = world.day || 0;
  grp.quaternion.copy(f).multiply(A.q), M.gun.toCam(A.o, grp.position), grp.updateMatrixWorld(true), U.uInv.value.copy(grp.matrixWorld).invert(), toL(M.camF, U.uCam.value);
  let o = U.uCam.value, i = Math.max(0, -o.y);
  U.uT.value = S.time % 3e3, U.uDay.value = k, U.uNight.value = Math.max(1 - k, sm(i, 34, 58)), U.uPx.value = M.env.H * M.env.pr / (2 * Math.tan(M.cam.fov * Math.PI / 360));
  let r = Math.exp(-i * 0.026), a = 1 - k, r2 = (d, u, m, g, b, v, G) => d.value.setRGB(lerp(b, u * r, k), lerp(v, m * r, k), lerp(G, g * (r * 0.8 + 0.2), k));
  r2(U.uUpC, 0.06, 0.44, 0.58, 5e-3, 0.028, 0.065), r2(U.uMid, 8e-3, 0.12, 0.22, 2e-3, 0.012, 0.035), r2(U.uLow, 2e-3, 0.025, 0.065, 1e-3, 4e-3, 0.014), fogC.copy(U.uMid.value), world.scene.fog.color.copy(fogC);
  let l = t1.copy(Y).applyQuaternion(grp.quaternion).clone(), c = t2.copy(world.sunDir).multiplyScalar(0.55).addScaledVector(l, 1.1).normalize().clone();
  U.uUpV.value.copy(l).transformDirection(M.cam.matrixWorldInverse), toLd(S.F.rot ? t3.copy(c).applyQuaternion(S.F.b.qInv) : t3.copy(c), U.uSunD.value), U.uSun.value.setRGB(0.95, 0.96, 0.88).multiplyScalar(k * Math.exp(-i * 0.014) + a * 0.03), world.sun.position.copy(world.sun.target.position).addScaledVector(c, 60), world.sun.intensity = (2.6 * k + 0.12 * a) * Math.exp(-i * 0.022), world.sun.color.setRGB(0.76, 0.95, 1), world.amb.position.copy(l), world.amb.intensity = 0.68 * k * (r * 0.72 + 0.28) + 0.16, world.amb.color.setRGB(0.38, 0.66, 0.78), world.amb.groundColor.setRGB(0.05, 0.12, 0.18), world.shine.intensity = 0, world.lamp.intensity = Math.max(world.lamp.intensity * 0.5, U.uNight.value * 4.5), world.lamp.position.copy(l).multiplyScalar(1.4), M.R.toneMappingExposure += (0.96 - M.R.toneMappingExposure) * ex(dt, 3), dome.position.copy(o), top.position.set(o.x, 0, o.z), rays.visible = k > 0.05 && i < 60;
  for (let d of O.sites) for (let [p, x, y] of d.jets) R() < dt * 9 && Math.hypot(p - o.x, y - o.z) < 60 && bubble(t1.set(p, x, y), 1, 0.15, 0.09);
  if (R() < dt * 1.6) {
    let d = o.x + rnd(26), x = o.z + rnd(26);
    bubble(t1.set(d, bed(d, x), x), 7, 0.3, 0.05);
  }
  let u2 = bub.geometry.attributes.position.array, h = bub.geometry.attributes.s.array;
  B.forEach((d, b) => {
    d.l > 0 && (d.l -= dt, d.v.x *= 1 - ex(dt, 1.4), d.v.z *= 1 - ex(dt, 1.4), d.v.y += (1.1 + d.s * 9 - d.v.y) * ex(dt, 3), d.p.addScaledVector(d.v, dt), d.p.y > -0.05 && (d.l = 0), d.w += dt * 5), u2[b * 3] = d.p.x + Math.sin(d.w) * 0.05, u2[b * 3 + 1] = d.p.y, u2[b * 3 + 2] = d.p.z + Math.cos(d.w * 0.8) * 0.05, h[b] = d.l > 0 ? d.s : 0;
  }), bub.geometry.attributes.position.needsUpdate = bub.geometry.attributes.s.needsUpdate = true;
}
export const at = (x, y, z) => fromL(new V(x, y, z), new V());
export { nearBed, bulletKick };
