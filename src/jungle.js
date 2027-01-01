// jungle.js v1.0 - the jungle house on its island: house, yard, palm grove, beach, village and school, in real metres. Packed by tools/build_jungle.py from the Godot project, whose surfaces are worked out here the same way
// Inside: x east, y up, z south, metres. Walls and floors: brush.js. site.js treats it like the other hand made places
import * as THREE from 'three';
import { ATM, ATM_U } from './glsl.js'; import { cv } from './cvar.js'; import { LAMPS } from './torchu.js'; import { Q } from './planet.js'; import { R } from './main.js'; import { MU } from './sites.js'; import { make } from './brush.js'; import { solid, trace, floorAt } from './hull.js';
const V = THREE.Vector3, v1 = new V(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), Y = new V(0, 1, 0), s3 = new V(), KU = MU / 1000, SEA = -1, WADE = .3, ALL = new THREE.Sphere(new V(), 900);          // WADE: how deep one walks into the water. The prints on walls and floors were laid out for a house 1.2 times as large: hence the 1.2 in the shaders
const COMMON = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
precision highp sampler2DArray;
uniform sampler2D uGrain, uCover, uPics, uSh; uniform sampler2DArray uTiles, uBumps; uniform mat4 uShM; uniform vec3 uShS; uniform float uInv, uTime; uniform vec4 uLamp, uTorchP[4]; uniform vec3 uTorchD[4]; uniform vec2 uNite; uniform mat4 modelMatrix;
varying vec3 vRel, vW, vN; varying vec4 vC; varying vec2 vUv;
${LAMPS}${ATM_U}${ATM}
float shade(vec3 w, vec3 n){                    // how much sun gets here: the picture the sun sees, looked up nine times
  vec3 q = (uShM*vec4(w + n*uShS.y*1.6,1.)).xyz; vec2 e = abs(q.xy-.5)*2.; float far = smoothstep(.86,.99,max(e.x,e.y)); if(far >= 1.) return 1.;
  #ifdef LITE
  return mix(step(texelFetch(uSh, ivec2(clamp(q.xy*uShS.x,vec2(0.),vec2(uShS.x-1.))), 0).r, q.z+uShS.z), 1., far);
  #else
  vec2 p = q.xy*uShS.x-.5, b = floor(p), f = p-b; float s = 0., z = q.z + uShS.z; for(int j=-1;j<=2;j++) for(int i=-1;i<=2;i++){ vec2 k = vec2(float(i),float(j)); float a = step(texelFetch(uSh, ivec2(clamp(b+k,vec2(0.),vec2(uShS.x-1.))), 0).r, z); vec2 g = vec2(i == -1 ? 1.-f.x : i == 2 ? f.x : 1., j == -1 ? 1.-f.y : j == 2 ? f.y : 1.); s += a*g.x*g.y; } return mix(s/9., 1., far);
  #endif
}
vec3 skyC(float y){ return y < 0. ? mix(vec3(.62,.74,.84), vec3(.2,.17,.12), min(-y*5.,1.)) : mix(vec3(.72,.8,.88), vec3(.16,.3,.6), 1.-exp(-y*3.)); }
const vec4 LP[8] = vec4[8](vec4(-1.8,2.7,2.6,6.5),vec4(-1.9,2.6,5.6,5.),vec4(-2.3,2.6,9.,5.5),vec4(-3.,2.6,-2.,5.5),vec4(-6.4,2.45,14.4,5.5),vec4(-2.7,2.4,13.6,4.5),vec4(-4.7,2.5,1.8,4.),vec4(-4.7,2.5,5.3,4.));
const vec4 LC[8] = vec4[8](vec4(.95,.965,1.,.8),vec4(1.,.95,.88,.5),vec4(1.,.965,.917,1.3),vec4(.94,.97,1.,.6),vec4(1.,.965,.9,1.1),vec4(1.,.93,.867,.55),vec4(1.,.94,.88,.6),vec4(1.,.94,.88,.6));
// alb: colour. n: the way it faces, here. fn: the same without its relief. back: light that shines through from behind
vec4 light(vec3 alb, vec3 n, vec3 fn, float rough, float metal, float spec, float ao, float sunk, bool room, vec3 back, float alpha){
  float dist = length(vRel); vec3 rd = vRel/dist, pw = uCam + vRel, up = normalize(pw), N = normalize(mat3(modelMatrix)*n), F = normalize(mat3(modelMatrix)*fn); float s = dot(up,uSun), day = smoothstep(-.12,.16,s);
  vec3 sT = exp(-sunTau(pw*max(1.,1.00005/length(pw)))), sun = sT*smoothstep(-.03,.05,s)*3.5; float nl = dot(N,uSun), sh = nl > -.5 && s > -.05 ? shade(vW, fn*(dot(F,uSun) < 0. ? -1. : 1.))*sunk : 1.;
  float h = dot(N,up); vec3 sky = mix(mix(vec3(.5,.52,.55), vec3(.2,.19,.16), clamp(-h,0.,1.)), vec3(.56,.64,.78), clamp(h,0.,1.))*2.1*day*mix(vec3(1.), sT*1.5, (1.-smoothstep(.0,.35,s))*.5);
  vec3 dif = sun*max(nl,0.)*sh + sky*ao, hv = normalize(uSun-rd); float nv = max(dot(N,-rd),1e-3), nh = max(dot(N,hv),0.), a = max(rough*rough,.02), a2 = a*a, d = nh*nh*(a2-1.)+1.; vec3 f0 = mix(vec3(.08*spec), alb, metal), fr = f0 + (1.-f0)*pow(1.-max(dot(hv,-rd),0.),5.);
  vec3 o = alb*(1.-metal)*dif + back*(sun*max(-nl,0.)*sh*.8); o += sun*sh*max(nl,0.)*fr*min(a2/(d*d),60.)*.25/max(.25,nv+nl);
  vec3 rr = reflect(rd,N), fe = f0 + (max(vec3((1.-rough)*min(1.,spec*2.)),f0)-f0)*pow(1.-nv,5.); o += fe*skyC(dot(rr,up))*day*ao*mix(1.,.45,rough);
  vec3 X = vec3(0.); if(room) for(int i = 0; i < 8; i++){ vec3 l = LP[i].xyz-vW; float q = length(l), k = q/LP[i].w; if(k >= 1.) continue; k = 1.-k*k*k*k; X += LC[i].rgb*LC[i].w*k*k*pow(max(q*1.2,.05),-1.2)*max(dot(n,l/q),0.); } o += alb*X;
  float dk = (1.-smoothstep(-.12,.06,s))*uNite.y; o += alb*(vec3(.15,.19,.27)*.5+vec3(.03,.025,.02))*(.5+.4*max(h,0.))*dk*ao*.55; o += alb*streetL(vRel/uInv, N, up)*.42*dk;
  X = vec3(0.); if(uLamp.w > 0.){ vec3 lv = uLamp.xyz - vRel/uInv; float ld = length(lv); X += vec3(1.,.95,.86)*uLamp.w*max(dot(N,lv/ld)*.8+.2,0.)*pow(max(0.,1.-ld/70.),2.)/(1.+ld*ld*.006); }
  for(int i = 0; i < 4; i++){ if(uTorchP[i].w <= 0.) continue; vec3 lv = uTorchP[i].xyz - vRel/uInv; float hi = step(6., uTorchP[i].w), ld = length(lv)/(1.+hi*2.); if(ld > 110.) continue; vec3 l = normalize(lv); X += vec3(1.,.94,.82)*(uTorchP[i].w-hi*6.)*smoothstep(.885-hi*.09,.975,dot(-l,uTorchD[i]))*max(dot(N,l)*.65+.35,0.)*(1.-smoothstep(55.,110.,ld))/(1.+ld*ld*.0017); } o += alb*X*.6;
  vec3 T, S = scatter(uCam, rd, dist, .5, T); { float m = uNite.y*(1.-smoothstep(-.12,.06,s)); T = mix(T, vec3(dot(T,vec3(.3333))), m*.85); S += vec3(.010,.016,.030)*(1.-T)*m; }
  { float q = min(dist/uInv,600.)*1.2, hz = (1.-exp(-min(q,70.)*.0042-q*.0011))*exp(-max((length(uCam)-1.)/uInv-60.,0.)*.01); o = mix(o, vec3(.56,.67,.77)*(.9+.9*pow(max(dot(rd,uSun),0.),4.))*day*(.6+.4*sT), hz); }          // the damp air under the palms
  o = mix(vec3(dot(o,vec3(.25,.65,.1))), o, .88); return vec4(o*GAIN*T + S, alpha); }
float roomAt(vec3 p){ vec3 s = p; if(all(greaterThan(s,vec3(-6.15,.2,.05))) && all(lessThan(s,vec3(-.05,4.4,12.1)))) return .42; if(all(greaterThan(s,vec3(-8.7,.2,12.2))) && all(lessThan(s,vec3(-.95,2.85,16.5)))) return .62; if(all(greaterThan(s,vec3(-6.15,.2,-4.))) && all(lessThan(s,vec3(0.,4.4,.04)))) return .8; return 0.; }
`;
const VERT = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 aN, aC; uniform float uInv, uTime, uQ; uniform vec3 uLo, uEye; varying vec3 vRel, vW, vN; varying vec4 vC; varying vec2 vUv;
#ifdef LIES
attribute vec4 aLift;
#endif
#ifdef SOLID
varying vec3 vAt; flat varying float vK; uniform mat4 uDoor;
#else
varying float vTone;
#endif
void main(){
  vec3 p = position*uQ + uLo, n = aN.xyz; vC = aC; vUv = uv;
  #ifdef SOLID
    vAt = p; vK = floor(aC.a*255.+.5);
    #ifdef DOOR
    p = (uDoor*vec4(p,1.)).xyz; n = mat3(uDoor)*n;
    #endif
    vN = aN.xyz;
  #else
    vec3 root = vec3(0.);
    #ifdef LIES
    { vec2 f = clamp(p.xz/6.+.5,0.,1.); p.y += mix(mix(aLift.x,aLift.y,f.x), mix(aLift.z,aLift.w,f.x), f.y); }
    #endif
    #ifdef USE_INSTANCING
    root = instanceMatrix[3].xyz; p = (instanceMatrix*vec4(p,1.)).xyz; n = normalize(mat3(instanceMatrix)*n);
    #endif
    #ifdef LIES
    p.y -= smoothstep(18.,27.,distance(p,uEye))*.6; { vec2 w = p.xz; if(w.x > -6.3 && w.x < .1 && w.y > -4.1 && w.y < 12.2 || w.x > -8.85 && w.x < -.8 && w.y > 12. && w.y < 16.65) p.y -= 1.; }          // nothing grows through the floor of the house
    #endif
    float t = uTime*1.1 + p.x*.25 + p.z*.2, g = .6+.4*sin(uTime*.37+p.x*.036); p += vec3(sin(t), sin(t*1.7+p.y)*.5, cos(t*.83))*aN.w*.083*g;
    vTone = .86+.28*fract(sin(dot(root.xz,vec2(12.9,78.2)))*437.5); vN = n;
  #endif
  vW = p; vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; vRel = (vec4(mv.xyz,0.)*viewMatrix).xyz*uInv;
  #include <logdepthbuf_vertex>
}`;
// every solid surface. The number of its kind: 0 broken, 1-13 a layer of tiles, 14 gloss, 15 metal, 16 open ground, 17 sand, 18 rusty sheets, 19 worn concrete, 20 light, 21 grass, 22 pebbles, 31 a picture
const SOLID = COMMON + /* glsl */`
varying vec3 vAt; flat varying float vK; uniform mat4 uDoor;
const float SPAN[20] = float[20](1.,2.4,2.6,3.4,2.6,.96,1.1,1.5,1.2,1.3,1.2,1.8,.9,.7,3.4,2.6,2.9,2.2,1.7,3.2);
const float RELIEF[20] = float[20](0.,.5,1.1,1.,.7,1.,.7,1.2,1.3,1.1,.8,.1,.6,1.,.9,1.4,1.3,.8,1.3,.7);
#define GR(p) texture(uGrain,p).r
void main(){
  #include <logdepthbuf_fragment>
  vec3 at = vAt*1.2, fc = normalize(vN), side = abs(fc); bool up = side.y > .7; vec2 uv = up ? at.xz : side.x > side.z ? at.zy : at.xy; vec3 tx = up || side.x <= side.z ? vec3(1.,0.,0.) : vec3(0.,0.,1.), ty = up ? vec3(0.,0.,1.) : vec3(0.,1.,0.);
  vec2 dx = dFdx(uv), dy = dFdy(uv); float blur = max(length(dx),length(dy)), kind = vK; vec3 base = pow(vC.rgb, vec3(2.2)); float wide = GR(uv*.05), fine = GR(uv*.8), far = length(vRel)/uInv*1.2;
  int la = 2; if(kind > .5 && kind < 13.5) la = int(kind+.5); else if(kind == 16.) la = 3; else if(kind == 17.) la = 14; else if(kind == 18.) la = 18; else if(kind == 19.) la = 19; else if(kind == 21.) la = 17; else if(kind == 22.) la = 15;
  float rough = .92, shine = .3, metal = 0.; vec2 pl = (vW.xz-vec2(-258.,-92.))/vec2(356.,194.); vec4 over = texture(uCover, pl); { vec2 o = max(abs(pl-.5)*2.-1.,0.)*vec2(178.,97.); float k = smoothstep(0.,16.,max(o.x,o.y)); over = mix(over, vec4(0.,.25,0.,.3), k); }          // past the edge of the plan: thin grass
  if(kind == 16.){ float rg = (wide-.5)*.7+(fine-.5)*.5, lv = smoothstep(.34,.6,over.a*.75+rg*.75)*(1.-over.b);
    if(over.b+rg*.4 > .5){ la = 14; base = vec3(.245,.213,.185); } if(lv > .5){ la = 16; base = vec3(.155,.125,.09); } if(over.g+rg*.8 > .5){ la = 17; base = vec3(.13,.17,.05)*mix(.7,1.2,wide); } if(over.r+rg*.8 > .5){ la = 15; base = vec3(.24,.235,.225); } base *= mix(.78,1.2,GR(uv*.013)); }
  vec2 su = vec2(uv.x,-uv.y)/SPAN[la], gx = dx*vec2(1.,-1.)/SPAN[la], gy = dy*vec2(1.,-1.)/SPAN[la]; vec3 tile = textureGrad(uTiles, vec3(su,float(la-1)), gx, gy).rgb*2.;
  if((kind > 15.5 && kind < 18.5) || (kind > 20.5 && kind < 23.)){ vec3 b = textureLod(uTiles, vec3(su.yx*.31+.37,float(la-1)), max(log2(blur/SPAN[la]*.31*float(textureSize(uTiles,0).x)),0.)).rgb*2.; tile = mix(tile, b, .3+.25*smoothstep(6.,30.,far)); }          // seen from further off a second, larger print breaks up the repeats
  vec3 col = base*tile*tile, glow = vec3(0.); float rel = RELIEF[la];
  if(kind == 0.){ col = base*mix(.5,1.2,wide*.5+fine*.5)*mix(vec3(1.),tile,.5); rough = 1.; }
  else if(kind == 10. || kind == 11.){ col = base*tile; rough = mix(.22,.5,smoothstep(.35,.75,wide*.6+fine*.4)); }
  else if(kind == 8. || kind == 18.){ col = base*tile*mix(.82,1.06,wide); float cl = smoothstep(.16,.05,abs(tile.r-tile.b)); metal = .35*cl; rough = mix(.85,.42,cl)+fine*.15; shine = .5; }
  else if(kind == 14.){ col = base*mix(.88,1.04,fine); rough = .3+.3*wide; shine = .5; rel = 0.; }
  else if(kind == 15.){ col = base*mix(.8,1.05,fine); rough = .25+.4*wide; metal = .85; rel = 0.; }
  else if(kind == 20.){ col = base; glow = base*2.2; rel = 0.; }
  else if(kind == 31.){ col = base*4.595*texture(uPics,vUv).rgb; rough = .7; rel = 0.; }
  if(kind == 19. && up){ vec2 e = abs(fract(at.xz/3.6)-.5)*3.6; float gap = smoothstep(1.77-blur,1.79,max(e.x,e.y))*clamp(1.-blur*8.,0.,1.), sl = fract(sin(dot(floor(at.xz/3.6),vec2(12.99,78.23)))*437.5), st = smoothstep(.38,.7,GR(uv*.021+.4)); col *= (.88+.16*sl)*mix(1.,.7,st)*mix(.84,1.06,wide)*(1.-gap*.6); }
  if(kind == 14. || kind == 15. || kind == 8.){ float se = smoothstep(.3,.75,wide*.5+fine*.5)*(kind == 8. ? .3 : .16+.4*clamp(fc.y,0.,1.)); col = mix(col,vec3(.2,.17,.13),se); rough = mix(rough,.95,se); metal *= 1.-se; }          // dust settles on paint, chrome and sheet metal
  if(!up && (kind == 1. || kind == 4. || kind == 5.)){ float sk = GR(vec2(uv.x*.55,uv.y*.045)); col *= mix(.86,1.05,smoothstep(.3,.65,sk*.45+wide*.55)); float ft = 1.-smoothstep(.05,.9,at.y+(fine-.5)*.7+(wide-.5)*.5); col = mix(col,vec3(.12,.095,.07),ft*.45); }          // rain streaks, and splashed earth along the foot
  float wet = smoothstep(.75,.25,(vW.y+1.)*1.2+(wide-.5)*.3); if((kind == 16. || kind == 17.) && wet > 0.){ col *= mix(1.,.45,wet); rough = mix(rough,.3,wet); rel *= 1.-.7*wet; }
  vec3 bent = fc; float cl = clamp(1.-blur*14.,0.,1.); if(rel > 0. && cl > 0.){ vec2 n = textureGrad(uBumps, vec3(su,float(la-1)), gx, gy).rg*2.-1.; bent += (tx*n.x+ty*n.y)*rel*cl; }
  float low = clamp(1.3-vW.y*.19,0.,1.), gaps = smoothstep(.35,.65,GR(vW.xz*.19)), ao = 1.-.5*over.a*low, dp = smoothstep(uShS.x*uShS.y*.3,uShS.x*uShS.y*.5,far/1.2)*smoothstep(.1,.5,over.a)*low; ao = min(ao,1.-dp*mix(.86,.35,gaps)); float rm = roomAt(vW+fc*.1); if(rm > 0.) ao = rm;
  #ifdef DOOR
  fc = mat3(uDoor)*fc; bent = mat3(uDoor)*bent; ao = .5;
  #endif
  gl_FragColor = light(col, normalize(bent), fc, rough, metal, shine, ao, 1.-dp*mix(.86,.35,gaps), rm > 0. || ROOMY, vec3(0.), 1.); gl_FragColor.rgb += glow*GAIN;
}`;
// leaves, fronds and the bark that goes with them: cut-out pictures that sway
const LEAF = COMMON + /* glsl */`
varying float vTone;
void main(){
  #include <logdepthbuf_fragment>
  vec2 ts = vec2(textureSize(uPics,0)), dx = dFdx(vUv*ts), dy = dFdy(vUv*ts); float lod = .5*log2(max(dot(dx,dx),dot(dy,dy))+1e-6); vec4 c = texture(uPics, vUv); if(c.a*(1.+max(lod,0.)*.3) < .42) discard;
  float leaf = step(.5,vC.a), far = length(vRel)/uInv*1.2, off = smoothstep(18.,60.,far); vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n;
  gl_FragColor = light(c.rgb*pow(vC.rgb,vec3(2.2))*mix(.8,.84*vTone,leaf), n, n, mix(mix(.95,.62,leaf),.95,off), 0., mix(.2,.14,leaf)*(1.-off*.85), mix(.35,1.,clamp(vC.g*1.15,0.,1.)), 1., false, c.rgb*vec3(.75,.8,.3)*leaf, 1.);
}`;
const GLASS = COMMON + /* glsl */`void main(){
  #include <logdepthbuf_fragment>
  vec3 n = normalize(vN), rd = normalize(vRel), N = normalize(mat3(modelMatrix)*n); if(dot(N,rd) > 0.) n = -n; float f = pow(1.-abs(dot(N,rd)),4.); gl_FragColor = light(vec3(.2,.34,.38)*.5, n, n, .08, 0., .8, 1., 1., false, vec3(0.), .16+.5*f);
}`;
// where the waves run up the sand in front of the house. Further out it is the planet's own sea
const SURF = COMMON + /* glsl */`void main(){
  #include <logdepthbuf_fragment>
  float out_ = (vW.x-76.-6.*sin(vW.z*.0252+.6))*1.2, t = uTime; vec2 p = vW.xz*1.2; float foam = 0., e = texture(uGrain,p*.11+t*.01).r; for(int i=0;i<3;i++){ float w = fract(t*.045+float(i)/3.), cr = mix(11.,-1.5,w); foam = max(foam, smoothstep(1.6,0.,abs(out_-cr+(e-.5)*3.5))*sin(w*3.14)*smoothstep(.42,.62,texture(uGrain,p*.33+float(i)).r+w*.2)); }
  float a = smoothstep(-16.,-10.,out_)*.78*(1.-smoothstep(8.,40.,out_))*(1.-smoothstep(250.,330.,abs(vW.z))); gl_FragColor = light(mix(vec3(.12,.17,.13),vec3(.62,.64,.62),foam), vec3(0.,1.,0.), vec3(0.,1.,0.), mix(.25,.9,foam), 0., .5, 1., 1., false, vec3(0.), max(a,foam*.9*(1.-smoothstep(250.,330.,abs(vW.z)))));
}`;
// what the sun sees: how near to it things are, 1 next to it, 0 nothing there
const SHV = /* glsl */`attribute vec4 aN; uniform float uQ; uniform vec3 uLo; uniform mat4 uShM, uDoor; varying vec2 vUv; varying float vD; void main(){ vec3 p = position*uQ+uLo; vUv = uv;
  #ifdef DOOR
  p = (uDoor*vec4(p,1.)).xyz;
  #endif
  #ifdef USE_INSTANCING
  p = (instanceMatrix*vec4(p,1.)).xyz;
  #endif
  vec3 q = (uShM*vec4(p,1.)).xyz; vD = q.z; gl_Position = vec4(q.xy*2.-1., REV ? q.z : 1.-2.*q.z, 1.); }`;
const SHF = /* glsl */`varying vec2 vUv; varying float vD; uniform sampler2D uPics; void main(){
  #ifdef CUT
  if(texture(uPics,vUv).a < .42) discard;
  #endif
  gl_FragColor = vec4(vD,0.,0.,1.); }`;
export const isle = Site => class extends Site {
  constructor(p, P) { super(p, P); this.g.matrix.makeBasis(this.e, this.up, this.n.clone().negate()).scale(s3.set(.001, .001, .001)); this.g.matrix.setPosition(this.c); }
  groundCuts() { }
  m(p, o = v1) { const q = this.loc(p); return o.set(q[0] * MU, q[2] * MU, -q[1] * MU); }          // a place on the planet, in the metres of the house
  world(x, y, z) { return this.pos([x / MU, -z / MU, y / MU], new V()); }
  land(x, z) { const L = this.head?.land; if (!L) return -9; const u = (x - L.x) / L.s, v = (z - L.z) / L.s, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= L.w - 1 || j >= L.h - 1) return -9; const H = this.lh, k = j * L.w + i, a = u - i, b = v - j; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + L.w] * (1 - a) + H[k + L.w + 1] * a) * b; }
  has(p, m = 0) { if (!super.has(p, m)) return false; if (m > .02) return true; const u = this.up, k = this.r / p.dot(u), x = p.dot(this.e) * k * 1000, z = -p.dot(this.n) * k * 1000; return this.land(x, z) > SEA - WADE - m * 1000 * .1; }          // the water round the island is the planet's own
  real(q) { return super.real(q) && this.land(q[0] * MU, -q[1] * MU) > SEA - WADE - .2; }
  park(p, h) { const q = this.m(p).clone(), r = 190; let b = null, bd = 1e9; for (let i = -14; i <= 14; i++) for (let j = -14; j <= 14; j++) { const x = q.x + i * 5, z = q.z + j * 5, d = Math.hypot(i, j) * 5; if (d < 9 || d >= bd || this.land(x, z) < -.3) continue; const X = x / MU, Y = -z / MU, f = floorAt(this.H, X, Y, this.land(x, z) / MU + 30, 4, this.bot); if (f === null || f !== f) continue; const o = [X, Y, f + 40]; if (solid(this.H, o) || trace(this.H, o, [X, Y, this.top]).f < 1) continue; let ok = true; for (let k = 0; k < 16 && ok; k++) for (const t of [0, 90]) if (trace(this.H, [X, Y, f + 40 + t], [X + Math.cos(k * .3927) * r, Y + Math.sin(k * .3927) * r, f + 40 + t]).f < 1) { ok = false; break; } if (ok) { bd = d; b = this.pos([X, Y, f + h / KU], new V()); } } return b; }
  build(d) {
    const h = this.head = d.head, a = d.a, P = this.P, gone = b => { b.onUpload(function () { this.array = null; }); return b; }; this.lh = a.land; this.H = make(d.br.P, d.br.S, d.br.B); this.M = make(d.br.P, d.br.S, d.br.B, [12, 45, 24]); this.top = 62 / MU; this.bot = -12 / MU; this.cars = []; this.holes = [];
    const tex = (im, srgb, rep) => { const t = new THREE.Texture(im); t.flipY = false; t.premultiplyAlpha = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = rep ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }, arr = (x, w) => { const t = new THREE.DataArrayTexture(x, w, w, d.N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
    const photos = tex(d.photos, 1), leaves = tex(d.leaves, 1), cover = tex(d.cover), grain = tex(d.grain, 0, 1), tiles = arr(d.tiles, d.w), bumps = arr(d.bumps, d.b), n = Q.steps < 10 ? 1536 : 3072, half = 62;
    const sh = this.sh = { n, half, rt: new THREE.WebGLRenderTarget(n, n, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), scene: new THREE.Scene(), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), m: new THREE.Matrix4(), at: new V(1e9, 0, 0), sun: new V() }; sh.scene.matrixWorldAutoUpdate = false;
    this.free0 = [photos, leaves, cover, grain, tiles, bumps, sh.rt]; const U = this.U = { ...P.u, uGrain: { value: grain }, uCover: { value: cover }, uTiles: { value: tiles }, uBumps: { value: bumps }, uSh: { value: sh.rt.texture }, uShM: { value: sh.m }, uShS: { value: new V(n, half * 2 / n, .0006) }, uEye: { value: new V() } }, def = { STEPS: Math.min(8, P.def.STEPS), ATMO: 1, ...(Q.steps < 10 ? { LITE: 1 } : {}), GAIN: '.60', ROOMY: 'false' };
    const own = (c, pic) => ({ ...U, uPics: { value: pic }, uQ: { value: c ? c.q : 1 }, uLo: { value: new V(...(c ? c.lo : [0, 0, 0])) }, uDoor: { value: new THREE.Matrix4() } }), rev = R.capabilities.reversedDepthBuffer ? 'true' : 'false';
    const mat = (f, u, D = {}, o = {}) => { const m = new THREE.ShaderMaterial({ defines: { ...def, ...D }, uniforms: u, vertexShader: VERT, fragmentShader: f, ...o }); this.free0.push(m); return m; }, dark = (u, D) => { const m = new THREE.ShaderMaterial({ defines: { REV: rev, ...D }, uniforms: u, vertexShader: SHV, fragmentShader: SHF, side: THREE.DoubleSide, blending: THREE.NoBlending }); this.free0.push(m); return m; };
    const B = (x, w, norm) => gone(new THREE.BufferAttribute(x, w, norm)), geo = c => { const g = new THREE.BufferGeometry(), [v, n] = c.v, s = (x, w) => x.slice(v * w, (v + n) * w); g.setAttribute('position', B(s(a.pos, 3), 3)); g.setAttribute('uv', B(s(a.uv, 2), 2, true)); g.setAttribute('aN', B(s(a.nor, 4), 4, true)); g.setAttribute('aC', B(s(a.col, 4), 4, true)); g.setIndex(B(n < 65536 ? new Uint16Array(a.idx.slice(c.i[0], c.i[0] + c.i[1])) : a.idx.slice(c.i[0], c.i[0] + c.i[1]), 1)); this.free0.push(g); const b = c.box; g.boundingSphere = new THREE.Sphere(new V((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2), Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) / 2 + .3); return g; };
    const show = (x, ro = 1) => { x.matrixAutoUpdate = false; x.renderOrder = ro; this.g.add(x); return x; }, cast = x => { x.matrixAutoUpdate = false; x.frustumCulled = false; sh.scene.add(x); return x; };
    for (const c of h.chunks) { const g = geo(c), leaf = c.k === 1, u = own(c, leaf ? leaves : photos); show(new THREE.Mesh(g, leaf ? mat(LEAF, u, {}, { side: THREE.DoubleSide }) : mat(SOLID, u, { SOLID: 1 }, { side: THREE.DoubleSide }))); const s = cast(new THREE.Mesh(g, dark(u, leaf ? { CUT: 1 } : {}))); s.userData.b = c.box; }
    this.doors = h.doors.map(c => { const g = geo(c), u = own(c, photos); const x = show(new THREE.Mesh(g, mat(SOLID, u, { SOLID: 1, DOOR: 1, ROOMY: 'true' }, { side: THREE.DoubleSide }))); x.frustumCulled = false; cast(new THREE.Mesh(g, dark(u, { DOOR: 1 }))); const o = { ...c, m: u.uDoor.value, open: 0, mid: new V(c.at[0] + Math.sin(c.shut) * c.size[2] / 2, c.at[1] + .9, c.at[2] + Math.cos(c.shut) * c.size[2] / 2) }; this.hang(o); return o; });
    // trees: how many of each kind, and room for all of them near and far
    const PL = a.plants, N = h.nplants, per = h.kinds.map(() => []); this.trees = []; for (let i = 0; i < N; i++) { const q = i * 7; m4.compose(v1.set(PL[q + 1], PL[q + 2], PL[q + 3]), q4.setFromAxisAngle(Y, PL[q + 4]), s3.set(PL[q + 5], PL[q + 6], PL[q + 5])); per[PL[q]].push([PL[q + 1], PL[q + 3], Float32Array.from(m4.elements)]); }
    const inst = (c, n, D, pic, drk) => { const g = geo(c), u = own(c, pic), x = new THREE.InstancedMesh(g, mat(LEAF, u, D, { side: THREE.DoubleSide }), n); x.frustumCulled = false; x.boundingSphere = ALL; x.instanceMatrix.setUsage(THREE.DynamicDrawUsage); show(x); let y = null; if (drk) { y = cast(new THREE.InstancedMesh(g, dark(u, { CUT: 1 }), 1)); y.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(n * 16), 16); y.instanceMatrix.setUsage(THREE.DynamicDrawUsage); y.count = 0; y.boundingSphere = ALL; } x.count = 0; this.free0.push(x); return [x, y]; };
    h.kinds.forEach((k, i) => { if (per[i].length) this.trees.push({ L: per[i], tall: i < 10, near: inst(k[0], per[i].length, {}, leaves, 1), far: inst(k[1], per[i].length, {}, leaves, 1) }); });
    this.weeds = h.patches.map((c, k) => { const L = []; for (let i = 0; i < h.npatch; i++) { const q = i * 9, T = a.patch; if (T[q] !== k) continue; m4.compose(v1.set(T[q + 1], T[q + 2], T[q + 3]), q4.setFromAxisAngle(Y, T[q + 4]), s3.set(1, 1, 1)); L.push([T[q + 1], T[q + 3], Float32Array.from(m4.elements), T.slice(q + 5, q + 9)]); } const [x] = inst(c, L.length, { LIES: 1 }, leaves, 0), at = new THREE.InstancedBufferAttribute(new Float32Array(L.length * 4), 4); x.geometry.setAttribute('aLift', at); return { L, x, at }; });
    { const g = new THREE.BufferGeometry(), p = [], n = [], ix = []; for (const [x, y, z, w, t, l] of h.panes) { const b = new THREE.BoxGeometry(w, t, l).translate(x, y, z), o = p.length / 3; p.push(...b.attributes.position.array); for (let i = 0; i < 24; i++) n.push(b.attributes.normal.getX(i) * 127, b.attributes.normal.getY(i) * 127, b.attributes.normal.getZ(i) * 127, 0); for (const i of b.index.array) ix.push(i + o); } const c = p.length / 3; g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(c * 2), 2)); g.setAttribute('aN', new THREE.Int8BufferAttribute(n, 4, true)); g.setAttribute('aC', new THREE.Uint8BufferAttribute(new Uint8Array(c * 4), 4, true)); g.setIndex(ix); this.free0.push(g); show(new THREE.Mesh(g, mat(GLASS, own(null, photos), { PANE: 1 }, { transparent: true, depthWrite: false, side: THREE.FrontSide })), 4); }
    { const g = new THREE.PlaneGeometry(60, 660, 20, 110).rotateX(-Math.PI / 2).translate(98, SEA + .03, 0), c = g.attributes.position.count; g.setAttribute('aN', new THREE.Int8BufferAttribute(Int8Array.from({ length: c * 4 }, (_, i) => i % 4 === 1 ? 127 : 0), 4, true)); g.setAttribute('aC', new THREE.Uint8BufferAttribute(new Uint8Array(c * 4), 4, true)); this.free0.push(g); show(new THREE.Mesh(g, mat(SURF, own(null, photos), {}, { transparent: true, depthWrite: false })), 3); }
    this.todo = [tiles, bumps, photos, leaves, cover, grain]; this.lod = null;
  }
  hang(o) { const k = o.open * o.open * (3 - 2 * o.open); o.m.makeRotationY(o.shut + o.swing * k).setPosition(...o.at); }
  // every frame while you are close: doors, which trees are drawn in full, and the shadows
  tick(cam, d, low) {
    if (d > 14 || this.st !== 2) return; const e = this.m(cam, this.U.uEye.value), now = performance.now(), dt = Math.min(.1, (now - (this.was || now)) / 1000); this.was = now; let moved = false;
    for (const o of this.doors) { const near = o.mid.distanceTo(e) < 2.3; if (near) o.till = now + 800; const k = Math.max(0, Math.min(1, o.open + (now < (o.till || 0) ? 1 : -1) * dt * 4.5)); if (k !== o.open) { o.open = k; this.hang(o); moved = k === 0 || k === 1; } }
    if (!this.lod || this.lod.distanceToSquared(e) > 9) { (this.lod ||= new V()).copy(e); moved = this.sort(e, low) || moved; } this.sun(e, moved);
  }
  sort(e, low) {
    const NEAR = (low ? 26 : 48) ** 2, SH = 82 ** 2, y2 = Math.max(0, e.y - 12) ** 2; for (const t of this.trees) { const [a, as] = t.near, [b, bs] = t.far; let i = 0, j = 0, k = 0, l = 0; for (const [x, z, m] of t.L) { const q = (x - e.x) ** 2 + (z - e.z) ** 2, near = q + y2 < NEAR; if (near) a.instanceMatrix.array.set(m, i++ * 16); else if (t.tall || q + y2 < 4e4) b.instanceMatrix.array.set(m, j++ * 16); if (q < SH) if (near) as.instanceMatrix.array.set(m, k++ * 16); else bs.instanceMatrix.array.set(m, l++ * 16); } for (const [x, n] of [[a, i], [b, j], [as, k], [bs, l]]) { x.count = n; x.instanceMatrix.clearUpdateRanges(); x.instanceMatrix.addUpdateRange(0, n * 16); x.instanceMatrix.needsUpdate = true; } }
    for (const w of this.weeds) { let i = 0; for (const [x, z, m, c] of w.L) if ((x - e.x) ** 2 + (z - e.z) ** 2 + y2 < 1000) { w.x.instanceMatrix.array.set(m, i * 16); w.at.array.set(c, i++ * 4); } w.x.count = i; w.x.instanceMatrix.needsUpdate = w.at.needsUpdate = true; } return true;
  }
  sun(e, moved) {
    const S = this.sh, on = !!cv.r_shadows; if (on !== S.on) moved = true; else if (!on) return; S.on = on;          // without shadows the picture of them stays empty
    const w = this.g.matrixWorld.elements, s = this.P.u.uSun.value, l = v1.set(s.x * w[0] + s.y * w[1] + s.z * w[2], s.x * w[4] + s.y * w[5] + s.z * w[6], s.x * w[8] + s.y * w[9] + s.z * w[10]).normalize(); if (l.y < -.04) return; const far = (e.x - S.at.x) ** 2 + (e.z - S.at.z) ** 2 > 64; if (!far && !moved && l.dot(S.sun) > .999996) return;
    if (far) S.at.set(Math.round(e.x / 4) * 4, 2, Math.round(e.z / 4) * 4); S.sun.copy(l); const x = s3.set(0, 0, 1).cross(l).normalize(), y = new V().crossVectors(l, x), h = S.half, D = 130, c = S.at; S.m.set(x.x / h / 2, x.y / h / 2, x.z / h / 2, .5 - x.dot(c) / h / 2, y.x / h / 2, y.y / h / 2, y.z / h / 2, .5 - y.dot(c) / h / 2, l.x / D / 2, l.y / D / 2, l.z / D / 2, .5 - l.dot(c) / D / 2, 0, 0, 0, 1);
    const r = h * 1.5 + 30; for (const o of S.scene.children) if (o.userData.b) { const b = o.userData.b; o.visible = b[3] > c.x - r && b[0] < c.x + r && b[5] > c.z - r && b[2] < c.z + r; }
    const t = R.getRenderTarget(), col = R.getClearColor(new THREE.Color()).clone(), al = R.getClearAlpha(), ac = R.autoClear; R.setRenderTarget(S.rt); R.setClearColor(0, 0); R.autoClear = true; R.clear(true, true, false); if (on) R.render(S.scene, S.cam); R.autoClear = ac; R.setClearColor(col, al); R.setRenderTarget(t); this.drawn = (this.drawn || 0) + 1;
  }
  drop() { super.drop(); this.trees = this.weeds = this.doors = null; this.sh = this.lod = null; }
};
