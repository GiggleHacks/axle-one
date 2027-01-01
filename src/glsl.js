// glsl.js v1.1 - shared shader code. Lengths inside atmosphere code are in planet radii.
import { LAMPS } from './torchu.js'; import { TABLE, SHOP, DH } from './fit.js'; const V4 = L => `vec4[](${L.map(v => `vec4(${v.map(x => x.toFixed(3)).join()})`).join()})`;
export const ATM_U = /* glsl */`
uniform vec3 uSun, uCam, uBR, uBM, uBO, uOzCol, uHz; uniform vec4 uAtm; uniform float uSunI, uOz, uSunSoft;   // uAtm: top radius, HR, HM, mie g
`;
export const ATM = /* glsl */`
#ifdef ATMO
float chap(float x, float c){ float k = sqrt(1.5707963*x); if(c >= 0.) return k/((k-1.)*c+1.); float s = sqrt(max(0.,1.-c*c)); return min(2.*k*sqrt(s)*exp(min(60.,x-x*s)) - k/((k-1.)*(-c)+1.), 1e6); }
float ozd(float h){ return max(0., 1. - abs(h - uOzCol.x)/uOzCol.y); }
vec3 sunTau(vec3 p){ float r = length(p), h = max(r-1.,0.), c = dot(p,uSun)/r;
  float a = exp(-h/uAtm.y)*uAtm.y*chap(r/uAtm.y,c), b = exp(-h/uAtm.z)*uAtm.z*chap(r/uAtm.z,c);
  float o = uOzCol.y*clamp((uOzCol.x+uOzCol.y-h)/(2.*uOzCol.y),0.,1.)*min(chap(r/uAtm.y,c),40.);
  return uBR*a + uBM*1.1*b + uBO*o; }
#ifdef LITE
// the same for a weak graphics card, close to the ground: how strong the sun is down there is worked out once a picture (uSTau, planet.js), and the haze on the way in one go instead of step by step
uniform vec3 uSTau;
#define sunTau(p) uSTau
float way(float a, float b, float H, float l){ float d = b-a; return abs(d) < H*.01 ? exp(-a/H)*l : H*(exp(-a/H)-exp(-b/H))*l/d; }
vec3 scatter(vec3 ro, vec3 rd, float tMax, float jit, out vec3 T){
  float a = max(length(ro)-1.,0.), b = max(length(ro+rd*tMax)-1.,0.), dr = way(a,b,uAtm.y,tMax), dm = way(a,b,uAtm.z,tMax); vec3 tau = uBR*dr + uBM*1.1*dm, at = exp(-tau*.5-uSTau); T = exp(-tau);
  float mu = dot(rd,uSun), g = uAtm.w, g2 = g*g, pr = .0596831*(1.+mu*mu), pm = .1193662*(1.-g2)*(1.+mu*mu)/((2.+g2)*pow(max(1e-3,1.+g2-2.*g*mu),1.5));
  return uSunI*at*(dr*uBR*(pr+.02) + dm*uBM*uHz*(pm+.012)); }
#else
// The nearer the end point, the fewer steps it takes. Returns in-scattered light, T = transmittance to the end point
vec3 scatter(vec3 ro, vec3 rd, float tMax, float jit, out vec3 T){
  T = vec3(1.); float b = dot(ro,rd), c = dot(ro,ro) - uAtm.x*uAtm.x, d = b*b - c; if(d <= 0.) return vec3(0.);
  d = sqrt(d); float t0 = max(0., -b-d), t1 = min(tMax, -b+d); if(t1 <= t0) return vec3(0.);
  int n = int(clamp(3.+(t1-t0)/uAtm.z*1.2, 3., float(STEPS))); float ds = (t1-t0)/float(n); vec3 tau = vec3(0.), R = vec3(0.), M = vec3(0.), O = vec3(0.);
  for(int i=0;i<STEPS;i++){ if(i >= n) break; vec3 p = ro + rd*(t0 + ds*(float(i)+jit)); float h = max(length(p)-1.,0.);
    float dr = exp(-h/uAtm.y)*ds, dm = exp(-h/uAtm.z)*ds, dz = ozd(h)*ds; vec3 st = uBR*dr + uBM*1.1*dm + uBO*dz; tau += st;
    vec3 at = exp(-(tau - st*.5) - sunTau(p)); R += dr*at; M += dm*at; O += dz*(at.g*.9+.05); }
  T = exp(-tau); float mu = dot(rd,uSun), g = uAtm.w, g2 = g*g;
  float pr = .0596831*(1.+mu*mu), pm = .1193662*(1.-g2)*(1.+mu*mu)/((2.+g2)*pow(max(1e-3,1.+g2-2.*g*mu),1.5));
  return uSunI*(R*uBR*(pr+.02) + M*uBM*uHz*(pm+.012)) + O*uOz*vec3(.35,1.5,1.9)*22.; }
#endif
#else
vec3 sunTau(vec3 p){ return vec3(0.); }
vec3 scatter(vec3 ro, vec3 rd, float tMax, float jit, out vec3 T){ T = vec3(1.); return vec3(0.); }
#endif
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
`;
export const VN = /* glsl */`float h3(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
export const SURF_V = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
#ifdef CITY
attribute vec4 aW; attribute vec3 aC; uniform vec4 uCG, uCD, uTileT; varying vec2 vP; flat varying vec4 vW; flat varying vec3 vC;
#elif !defined(BASE)
attribute vec2 aG, aDet;
#ifdef GAS
attribute float aH;
#endif
#endif
varying float vH;
uniform float uInv; varying vec3 vRel, vN, vUp; varying vec2 vG, vUv, vDet;
void main(){
  #ifdef BASE
  vG = vec2(uv.x, 1.-uv.y); vDet = vec2(0.); vUv = vec2(0.); vUp = normal;
  #elif defined(CITY)
  vG = uCG.xy + uv*uCG.zw; vDet = uCD.xy + uv*uCD.zw; vUv = uv; vUp = vec3(0.); vP = aW.xy; vW = aW; vC = fract(aW.w) > .01 && aW.w > 1. && aW.w < 2. ? aC : vec3(aC.xy*uTileT.zw + uTileT.xy, aC.z);
  #else
  vG = aG; vDet = aDet; vUv = uv; vUp = vec3(0.);
  #endif
  vH = 0.;
  #if defined(GAS) && !defined(BASE) && !defined(CITY)
  vH = aH;
  #endif
  vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv;
  vRel = (vec4(mv.xyz,0.)*viewMatrix).xyz*uInv; vN = mat3(modelMatrix)*normal;
  #include <logdepthbuf_vertex>
}`;
export const SURF_F = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform mat4 uSite; uniform vec2 uSiteS;          // the rectangle where a hand made place brings its own ground
#if !defined(BASE) && !defined(CITY)
uniform sampler2D uHole; uniform float uHoleOn;
#ifdef NIGHT
uniform sampler2D uRoad; uniform vec4 uRoadT; uniform float uRoadOn;
#endif
#endif
uniform vec4 uShine; uniform sampler2D uMap, uNight, uTile, uDetT; uniform vec4 uTileT; uniform float uTileOn, uDetA, uTime, uAmb, uSea, uGas, uFade, uBump, uInv, uExp; uniform vec3 uTint, uNorth, uTileTint; uniform vec4 uRing, uLamp, uTileBT, uTorchP[4]; uniform vec3 uTorchD[4]; uniform float uMatch, uMatchL; uniform sampler2D uTileB; uniform vec2 uNite; uniform sampler2D uRingT;
varying vec3 vRel, vN, vUp; varying vec2 vG, vUv, vDet; varying float vH;
#ifdef CITY
varying vec2 vP; flat varying vec4 vW; flat varying vec3 vC; uniform float uBrick, uDust; float h1(float x){ return fract(sin(x*127.1)*43758.5); } float h2(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5); }
// Bakersfield (fit.js). F1: wall beside a window, sill, head, 1 for a glass front + 2 for blank other sides. F2: door width
const vec4 F1[15] = ${V4(TABLE.map(t => [t[2], t[3], t[4], t[5] + 2 * t[6]]))}; const float F2[15] = float[](${TABLE.map(t => t[7].toFixed(2)).join()});
vec3 lookC(float v){ float r = floor(v/131072.), g = floor(mod(v,131072.)/2048.), b = floor(mod(v,2048.)/32.); vec3 c = vec3(r,g,b)/63.; return c*c*(.35+.65*c)*.50; }
#endif
${LAMPS}${ATM_U}${ATM}
vec3 det(vec2 p){ return texture2D(uDetT,p).rgb; }
#ifdef GAS
${VN}
#endif
void main(){
  #include <logdepthbuf_fragment>
#ifndef CITY
  if(uSiteS.x > 0.){ vec3 q = (uSite*vec4(vRel*6371000.,1.)).xyz; if(abs(q.x) < uSiteS.x && abs(q.y) < uSiteS.y && abs(q.z) < 900.) discard; }      // a hand made place brings its own ground
  #endif
  float dist = length(vRel); vec3 rd = vRel/dist, pw = uCam + vRel, up = normalize(pw), N = normalize(vN);
  vec2 g = vG; 
  #ifdef GAS
  { float l = (vG.y-.5)*3.14159; vec2 w = vec2(sin(vG.y*90.+uTime*.004)+sin(vG.y*37.-uTime*.003), 0.)*.0006; vec3 q = det(vG*vec2(24.,12.)+vec2(uTime*.0008,0.)); g += w + (q.xy-.5)*.0016; }
  #endif
  float burn = 0.;
  #if !defined(BASE) && !defined(CITY)
  if(uHoleOn > 0.){ float s = (texture2D(uHole, (vUv*(uHoleOn-1.)+.5)/uHoleOn).r*255.-128.)/24.; if(s > .05) discard; burn = smoothstep(-3.6,-.2,s+(det(vDet/3.7).b-.5)*2.4); }          // a hole somebody blew: no ground here, and scorched earth around it
  #endif
  vec3 col = texture2D(uMap, g).rgb*uTint; float wet = 0.;
  #ifdef GAS
  { vec3 q = up*vec3(1.,2.6,1.), u0 = vec3(vn3(q*38.),vn3(q*38.+9.1),vn3(q*38.+4.7)); float px = dist*.0011, f = 34., k = .34, s = 0.; for(int i=0;i<COCT+2;i++){ s += (vn3(q*f+u0*1.7+uTime*.0006*float(i))-.5)*k*smoothstep(.6/f,.1/f,px); f *= 2.7; k *= .9; } float z = smoothstep(1.2,.05,dist); col *= 1.+s*(.5+.9*z); col = mix(col, col*col*1.25, z*.6); }
  #endif
  vec3 wc = col; float glow = 0.;
  if(uTileOn > 0.){ vec2 q = vUv*uTileT.zw + uTileT.xy; vec3 t = texture2D(uTile, q).rgb;
    #ifdef NIGHT
    if(uMatch > 0.){ vec3 m = textureLod(uTile, q, 6.).rgb, b = textureLod(uTileB, vUv*uTileBT.zw + uTileBT.xy, uMatchL).rgb; t *= mix(vec3(1.), clamp((b+.012)/(m+.012), .45, 1.5), mix(.35,.85,smoothstep(1000.,8000.,dist/uInv))); wc = b*uTileTint; }   // sharp local photos, in the colours of the satellite map around them
    #endif
    t *= uTileTint;
    #ifdef NIGHT
    { if(uMatch > 0.) t *= .82; float l = dot(t,vec3(.3,.6,.1)); t *= min(1., (.30+.45*(1.-exp(-max(l-.30,0.)*1.6)))/max(l,.30)); }
    #endif
    #ifndef NIGHT
    { const vec3 W = vec3(.3,.6,.1); t = col*clamp(dot(t,W)/max(dot(col,W),.01), .5, 1.7); }   // other worlds: the photo only gives light and dark, the colour is always the map's, so nothing changes colour on the way down
    #endif
    col = mix(col, t, uTileOn); if(uMatch <= 0.) wc = col; }
  #ifdef CITY
  wc = vec3(1.,0.,0.); float inn = 0., sky1 = 0., own = fract(vW.w), lamp0 = 0.; if(own > .01 || vW.w > 5.5){                                  // a building of Bakersfield: its own colour, its own plan
    int kd = int(own*32.); float dm = dist/uInv, s = fract(vW.z*.6180339), side = abs(dot(N,up)); vec2 dp = vP*vec2(vW.w > .5 && vW.w < 1.5 ? vC.x : 1., 1.); float n1 = (det(dp/7.3).b+det(dp.yx/2.9+.37).b)*.5, n2 = det(dp.yx/1.13).b; if(vW.w > .5 && vW.w < 2.5){ n1 = mix(.5,n1,.55); n2 = mix(.5,n2,.4); } vec3 base = lookC(vW.z);
    if(vW.w > 5.5){ float c = vW.z; vec3 q = vec3(floor(c/65536.), floor(mod(c,65536.)/256.), mod(c,256.))/255.; col = q*q*(.75+.4*n2); inn = 1.; }                                   // furniture
    else if(vW.w > 4.5){ vec2 f = abs(fract(vP/vec2(3.6,2.4))-.5), t = abs(fract(vP/.6)-.5); float lamp = kd == 0 || kd == 1 ? step(length(f*vec2(3.6,2.4)),.2) : step(f.x,.17)*step(f.y,.07); col = vec3(.62,.60,.55)*(.86+.2*n1)*(kd > 2 && dm < 40. ? .82+.18*step(max(t.x,t.y),.48) : 1.); inn = 1.; glow = lamp; }
    else if(vW.w > 3.5){ vec3 wood = mix(vec3(.20,.115,.055), vec3(.33,.20,.10), fract(s*3.7)), tile = mix(vec3(.30,.29,.27), vec3(.20,.24,.27), fract(s*5.3)); if(kd == 0 || kd == 6 || kd == 9){ float pl = floor(vP.y/.16); col = wood*(.78+.44*h1(pl+s*9.))*(.8+.35*n2)*(1.-.5*smoothstep(.45,.5,abs(fract(vP.y/.16)-.5))*(1.-smoothstep(8.,30.,dm))); } else if(kd == 5 || kd == 1) col = vec3(.24,.235,.225)*(.7+.6*n1); else { vec2 f = floor(vP/.6), g = abs(fract(vP/.6)-.5); col = tile*(.85+.3*mod(f.x+f.y,2.))*(.85+.25*n1)*(1.-.35*step(.485,max(g.x,g.y))*(1.-smoothstep(10.,35.,dm))); } inn = 1.; }
    else if(vW.w > 1.5){ vec3 t = mix(vec3(.60,.56,.47), vec3(.50,.55,.54), fract(s*7.1)); if(fract(s*4.3) > .7) t = mix(t, base, .6); col = t*(.88+.2*n1)*mix(.62,1.,smoothstep(0.,.5,vP.y)); col = mix(col, vec3(.50,.48,.44), step(vP.y,.12)); inn = 1.; }
    else if(vW.w < .5){ col *= mix(.95,1.05,s); if(dot(N,up) < .995 && dot(N,up) > .1){ float h = vP.y; float r = fract(h/.17); col *= mix(1., .80+.28*r, 1.-smoothstep(25.,80.,dm)); } if(dot(N,up) < 0.) col = base*.6; }
    else {
      vec4 ft = F1[kd]; float cd = vC.y, H = vC.z, nS = floor(cd/4096.); cd -= nS*4096.; float door = floor(cd/16.)-1., fb = cd-(door+1.)*16., fh = H/nS, q = clamp(floor(vP.y/fh),0.,nS-1.), z = vP.y-q*fh, ci = floor(vP.x), fx = vP.x-ci, cw = vC.x, mx = vP.x*cw; bool front = mod(fb,2.) > .5, none = mod(floor(fb/2.),2.) > .5, gar = fb > 3.5, sh = mod(ft.w,2.) > .5 && front && q < .5, isd = q < .5 && ci == door, isg = gar && q < .5 && ci < .5;
      vec3 rg = sh ? vec3(${SHOP.map(v => v.toFixed(3)).join()}) : ft.xyz; rg.z = min(rg.z, fh-.35); float aa = max(fwidth(mx)+fwidth(vP.y)*.0, fwidth(vP.y))*.8+.006, dx = min(fx-rg.x, 1.-rg.x-fx)*cw, dz = min(z-rg.y, rg.z-z); bool has = !none && kd != 1 && !isd && !isg && !(ft.w > 1.5 && q < .5 && !sh) && vP.y > 0.; float wd = has ? min(dx,dz) : -9., win = smoothstep(-aa,aa,wd);
      vec3 trim = mix(vec3(.40,.385,.35), base*.55, step(.6,s)); float br = kd == 3 || kd == 4 || kd == 9 || kd == 14 ? step(.62,fract(s*9.7)) : 0.; vec3 w = base*(.86+.26*n1)*(1.-.10*n2); if(br > 0.){ vec2 b = vec2(mx/.42, vP.y/.13); b.x += .5*mod(floor(b.y),2.); vec2 f = abs(fract(b)-.5); float k = 1.-smoothstep(9.,28.,dm); w *= (1.-.30*k*step(.44,max(f.x*.93,f.y)))*(1.+(h2(floor(b))-.5)*.35*k); } else if(kd < 2 && fract(s*6.1) > .72) w *= 1.-.22*smoothstep(.40,.5,abs(fract(vP.y/.2)-.5))*(1.-smoothstep(12.,45.,dm)); if(kd == 5) w *= .92+.14*smoothstep(.2,.5,abs(fract(mx/.35)-.5))*(1.-smoothstep(20.,70.,dm));
      w *= mix(.60,1.,smoothstep(-.1,1.1,vP.y)); w = mix(w, trim, smoothstep(-.12-aa,-.12+aa,wd)*(kd == 5 ? .0 : 1.)*(1.-win)); if(kd > 1 && kd != 6) w = mix(w, trim*.9, smoothstep(H-.42-aa,H-.42+aa,vP.y));
      vec3 acc = mix(mix(vec3(.42,.06,.045), vec3(.05,.12,.28), step(.33,s)), vec3(.05,.20,.12), step(.66,s)); if(sh && kd != 4 && kd != 12){ float a = smoothstep(2.82-aa,2.82+aa,z)*(1.-smoothstep(3.35-aa,3.35+aa,z)); w = mix(w, kd == 3 && s > .5 ? mix(acc, vec3(.42,.40,.37), step(.5,fract(mx/.9))) : acc, a); lamp0 = a*.35; }
      if(isd){ float hw = min(F2[kd], cw*.92)*.5, d = min(hw-abs(fx-.5)*cw, ${DH.toFixed(2)}-z), k = smoothstep(-aa,aa,d); w = mix(w, trim, smoothstep(-.1-aa,-.1+aa,d)*(1.-k)); vec3 dc = kd == 0 || kd == 2 ? mix(acc, vec3(.20,.11,.06), step(.4,fract(s*3.1))) : vec3(.05,.06,.065); w = mix(w, dc*(1.-.4*smoothstep(.09,.06,abs(abs(fx-.5)*cw-hw*.55))), k); lamp0 = k*.25; }
      if(isg){ float d = min(min(1.38,cw*.46)-abs(fx-.5)*cw, 2.15-z), k = smoothstep(-aa,aa,d)*step(0.,z); w = mix(w, trim*(.95-.35*smoothstep(.45,.5,abs(fract(z/.54)-.5))), k); }
      vec3 rf = reflect(rd,N); float sky = clamp(dot(rf,up)*.5+.55,0.,1.); vec2 id = vec2(ci+vC.y*.013,q); vec3 gl = mix(vec3(.018,.024,.030), vec3(.16,.23,.32), sky*sky*(.35+.65*pow(1.-max(dot(-rd,N),0.),2.)))*mix(.75,1.25,h2(id+s*91.)); if(!sh) gl = mix(gl, vec3(.22,.21,.18), step(.72,h2(id*3.1+s))*.55); gl = mix(gl, trim*.7, (1.-smoothstep(.02,.05,abs(abs(fx-.5)*cw-(sh ? cw*.25 : 0.))))*(1.-smoothstep(20.,60.,dm)));
      col = mix(w, gl, win); glow = win*(sh ? .9 : step(h2(id*1.7+s*37.), kd == 0 || kd == 11 ? .55 : .34)*.85); }
  } else if(vW.w > 1.5){                                       // the inside of a building somebody shot open. 2 wall, 3 broken concrete, 4 floor, 5 ceiling
    float s = vW.z, H = vC.z, tall = smoothstep(28.,70.,H), k1 = h1(s+.3), k2 = h1(s+.7), n1 = det(vP/3.1).b, n2 = det(vP.yx/.83).b, dm = dist/uInv;
    if(vW.w < 2.5){ col = mix(vec3(.44,.41,.36), vec3(.34,.38,.40), k1)*(.82+.3*n1); float fh = mix(3.1,3.7,tall), glass = step(.45,k1)*tall, cw = mix(2.4+k2*1.6, 1.5, glass); vec2 p = vec2(vP.x/cw, vP.y/fh), f = fract(p); float mg = mix(.24,.07,glass), mv = mix(.26,.10,glass); vec2 e = fwidth(p)*.7+.015; float win = smoothstep(mg-e.x,mg+e.x,f.x)*smoothstep(1.-mg+e.x,1.-mg-e.x,f.x)*smoothstep(mv-e.y,mv+e.y,f.y)*smoothstep(1.-mv*.7+e.y,1.-mv*.7-e.y,f.y)*step(.6,vP.y)*step(vP.y,H-.7); sky1 = win*(1.-.7*step(.965,fract(p.x*2.))); col *= mix(.55,1.,smoothstep(.0,.14,f.y)); inn = 1.; }
    else if(vW.w < 3.5){ col = vec3(.30,.285,.265)*(.45+.75*n1+.35*n2)*mix(.75,1.2,s); inn = .25; }
    else if(vW.w < 4.5){ vec2 f = fract(vP/1.2); float g1 = step(.02,f.x)*step(.02,f.y); col = mix(mix(vec3(.20,.13,.075), vec3(.17,.18,.20), step(.5,k2)), vec3(.27,.25,.22), step(.75,k1))*(.7+.55*n1)*mix(.6,1.,g1); inn = 1.; }
    else { vec2 f = abs(fract(vP/vec2(3.6,2.4))-.5); float lamp = step(f.x,.17)*step(f.y,.07); col = vec3(.42,.41,.38)*(.8+.3*n1); inn = 1.; glow = lamp*step(.5,h2(floor(vP/vec2(3.6,2.4))+s*17.)); }
  } else if(vW.w > .5){                                                          // a wall: plaster, brick, concrete or glass, with rows of windows
    float s = vW.z, H = vC.z, tall = smoothstep(28.,70.,H), k1 = h1(s+.3), k2 = h1(s+.7); vec3 tn = textureLod(uTile, vC.xy, 3.).rgb*uTileTint; float lum = dot(tn,vec3(.3,.6,.1));
    vec3 w = mix(vec3(.40,.37,.32), vec3(.30,.30,.30), k1); w = mix(w, vec3(.33,.17,.115), step(1.-uBrick,k2)*(1.-tall)); w = mix(w, vec3(.50,.47,.42), step(k2,.25)); w = mix(w, w*(tn/max(lum,.03)), .45)*mix(.8,1.15,k1); float glass = step(.45,k1)*tall;
    float fh = mix(3.1,3.7,tall), cw = mix(2.4+k2*1.6, 1.5, glass); vec2 p = vec2(vP.x/cw, vP.y/fh), f = fract(p), id = floor(p), aw = fwidth(p); float mg = mix(.24,.07,glass), mv = mix(.26,.10,glass); vec2 e = aw*.7+.015; float win = smoothstep(mg-e.x,mg+e.x,f.x)*smoothstep(1.-mg+e.x,1.-mg-e.x,f.x)*smoothstep(mv-e.y,mv+e.y,f.y)*smoothstep(1.-mv*.7+e.y,1.-mv*.7-e.y,f.y); float avg = (1.-2.*mg)*(1.-1.7*mv); float far = smoothstep(.3,.8,max(aw.x,aw.y)); win = mix(win, avg, far); win *= step(.6,vP.y)*step(vP.y,H-.7);
    vec3 rf = reflect(rd,N); float sky = clamp(dot(rf,up)*.5+.55,0.,1.); vec3 gl = mix(vec3(.018,.024,.030), vec3(.16,.23,.32), sky*sky*(.35+.65*pow(1.-max(dot(-rd,N),0.),2.)))*mix(mix(.75,1.25,h2(id+s*91.)),1.,far); col = mix(w, gl, win); col *= mix(.55,1.,smoothstep(0.,5.,vP.y)); glow = win*mix(step(h2(id*1.7+s*37.), .30+.25*tall), (.30+.25*tall)*.42, far);
  } else col *= mix(.92,1.06,vW.z);
  #endif
  float road = 0.;
  #if defined(NIGHT) && !defined(BASE) && !defined(CITY)
  if(uRoadOn > 0.){                                                // the streets: asphalt, pavements, kerbs and paint. The picture says how far it is to the kerb, the middle line and the next crossing (roads.js)
    vec4 r = texture2D(uRoad, vUv*uRoadT.zw+uRoadT.xy); float dm = dist/uInv, sd = r.r*18.-6., c = (r.g-.5)*18., j = r.a*25.5, hw = abs(c)+sd, aa = max(fwidth(vDet.x)+fwidth(vDet.y), .012)*.6;
    float st = smoothstep(-aa,aa,sd), pv = smoothstep(-3.2-aa,-3.2+aa,sd)*(1.-st)*smoothstep(2.7,3.,hw), n1 = det(vDet/7.3).b, n2 = det(vDet.yx/1.7).b, n3 = det(vDet/41.).b;
    if(st+pv > .002){
      float keep = 1.-smoothstep(700.,2600.,dm); if(uMatch > 0.) keep *= mix(.92,.30,smoothstep(120.,700.,dm));          // where there are sharp photos the street is already in them, from high up
      vec3 as = vec3(.098,.100,.104)*(.72+.42*n1+.3*(n3-.5)); as *= 1.-.16*smoothstep(.9,.2,abs(abs(c)-hw*.5)-.0)*step(3.,hw); as += (n2-.5)*.035; vec3 sl = vec3(.33,.325,.31)*(.80+.34*n1);
      { vec2 f = abs(fract(vDet/1.5)-.5); sl *= 1.-.28*smoothstep(.47,.495,max(f.x,f.y))*(1.-smoothstep(25.,70.,dm)); } sl = mix(sl, vec3(.46,.455,.44), smoothstep(-.34-aa,-.34+aa,sd));
      float mk = 0., yl = 0., big = step(5.05,hw), two = step(3.3,hw), far = 1.-smoothstep(260.,700.,dm), w = max(.085, aa*.9), un = min(1., .085/w*1.35);
      if(far > 0. && two > 0.){ float run = smoothstep(6.1,6.4,j), dash = smoothstep(.42,.46,r.b), ln = smoothstep(w+aa,w,abs(abs(c)-.17))*big + smoothstep(w+aa,w,abs(c))*(1.-big)*dash; yl = ln*run*un; mk = smoothstep(w+aa,w,abs(abs(c)-hw*.52))*dash*big*run*un; mk = max(mk, smoothstep(w+aa,w,abs(sd-.45))*big*run*un*.8);
        float z = smoothstep(1.2,1.4,j)*smoothstep(4.4,4.2,j); mk = max(mk, z*mix(smoothstep(.22,.28,abs(fract(c/1.15)-.5)), .5, smoothstep(.25,.7,aa))*smoothstep(.2,.35,sd)*.95); mk = max(mk, smoothstep(5.2-aa,5.2,j)*smoothstep(5.65+aa,5.65,j)*.9*step(3.3,hw)); mk *= far*(.62+.5*n2); yl *= far*(.7+.4*n2); }
      vec3 rc = mix(as, sl, pv/(st+pv+1e-4)); rc = mix(rc, vec3(.56,.56,.54), clamp(mk,0.,1.)*st); rc = mix(rc, uRoadOn > 1.5 ? vec3(.56,.38,.055) : vec3(.56,.56,.54), clamp(yl,0.,1.)*st);
      road = clamp(st+pv,0.,1.)*keep; col = mix(col, rc, road); }
  }
  #endif
  if(uSea > 0.) wet = smoothstep(.0,.05, wc.b - wc.r*1.25)*smoothstep(.34,.12,wc.r)*uSea*(1.-road);
  float land = 0.;
  #ifdef GAS
  #ifndef BASE
  land = clamp(uDetA/.9, 0., 1.);
  if(land > 0.){                                                   // close up: soil, grass, bare rock and snow, like home
    float dm = dist/uInv; vec2 warp = det(vDet/611.).rg-.5; float a = det(vDet/1024.+warp*.3).b, b = det(vDet/173.+warp*1.7+.3).b, c = det(vDet/19.+warp*9.).b, d = det(vDet.yx/2.7).b, slope = 1.-max(dot(N,up),0.);
    c = mix(.5, c, 1.-smoothstep(60.,450.,dm)); d = mix(.5, d, 1.-smoothstep(15.,120.,dm));              // fine grain fades out before it can repeat
    vec3 s = mix(vec3(.052,.096,.020), vec3(.105,.125,.030), smoothstep(.3,.7,b));
    s = mix(s, vec3(.170,.105,.052), smoothstep(.50,.66,a*.55+b*.45));
    s = mix(s, mix(vec3(.150,.132,.115), vec3(.245,.215,.180), c), smoothstep(.022,.075,slope+(b-.5)*.035));
    s = mix(s, vec3(.34,.36,.40), smoothstep(.46,.62,vH+(b-.5)*.16));
    s *= .55 + .9*(c*.55+d*.45);
    col = mix(col, s, land); }
  #endif
  #endif
  if(uDetA > 0.){
    vec3 e = normalize(cross(uNorth, up)), n = cross(up, e); float near = smoothstep(6e4,2e3,dist/uInv);
    #ifdef GAS
    vec3 b = det(vDet/61.), c = det(vDet/6.3), d = det(vDet.yx/1.4); N = normalize(N + (e*((b.r-.5)*.5+(c.r-.5)*.7+(d.r-.5)*.5)+n*((b.g-.5)*.5+(c.g-.5)*.7+(d.g-.5)*.5))*uDetA*smoothstep(3e4,2e2,dist/uInv));
    #else
    float dm = dist/uInv; vec4 fw = vec4(1.-smoothstep(5e3,3e4,dm),1.-smoothstep(1.2e3,8e3,dm),1.-smoothstep(200.,1500.,dm),1.-smoothstep(30.,260.,dm)); vec3 a = mix(vec3(.5),det(vDet/2048.+.31*det(vDet.yx/7300.).rg),fw.x), b = mix(vec3(.5),det(vDet/256.+.2*a.rg),fw.y), c = mix(vec3(.5),(det(vDet.yx/31.3)+det(vec2(.8*vDet.x-.6*vDet.y,.6*vDet.x+.8*vDet.y)/19.7+b.rg*.1)-1.)*.8+.5,fw.z), d = mix(vec3(.5),(det(vDet/4.1)+det(vec2(.6*vDet.x+.8*vDet.y,.6*vDet.y-.8*vDet.x)/2.9)-1.)*.8+.5,fw.w); 
    if(wet > .3){ vec3 w1 = det(vDet/64.+vec2(uTime*.011,uTime*.007)), w2 = det(vDet.yx/23.27-vec2(uTime*.02,-uTime*.013)); N = normalize(up + (e*(w1.r+w2.r-1.)+n*(w1.g+w2.g-1.))*.16*near); }
    else { float s = (a.b-.5)*.5+(b.b-.5)*.6+(c.b-.5)*.6+(d.b-.5)*.5; float da = uDetA*(1.-.82*road)*(uMatch > 0. ? mix(1.25,.35,smoothstep(12.,220.,dm)) : 1.); col *= 1.+s*da; vec2 q = ((b.rg-.5)*.8+(c.rg-.5)*1.1+(d.rg-.5)*.9)*da*uBump; N = normalize(N + e*q.x + n*q.y);
      #ifndef GAS
      float cl = (1.-smoothstep(16.,60.,dm))*uDetA*step(uMatch,0.)*(1.-road);          // at your feet: sand with grains in it, gravel, and bare stone with layers where it is steep
      if(cl > .01){ float steep = smoothstep(.05,.2,1.-max(dot(N,up),0.)); vec2 r1 = mat2(.8,.6,-.6,.8)*vDet, r2 = mat2(.28,.96,-.96,.28)*vDet; vec3 g1 = .5*(det(r1/2.37+b.rg*.15)+det(r2/1.61)), g2 = .5*(det(r2/.83)+det(r1/.57)); float fine = 1.-smoothstep(3.,14.,dm); col *= 1.+cl*((g1.b-.5)*.5+(g2.b-.5)*.55*fine); N = normalize(N + (e*((g1.r-.5)+(g2.r-.5)*fine)+n*((g1.g-.5)+(g2.g-.5)*fine))*cl*.5);
        col *= 1.+cl*steep*(det(vec2(vH*900.+b.b*1.6, a.b)).b-.5)*1.1; float bed = smoothstep(.42,.66,c.b*.6+b.b*.4);
        for(int k = 0; k < 3; k++){ float s = k == 0 ? .62 : k == 1 ? .27 : .115; float fa = cl*(1.-smoothstep(s*45.,s*130.,dm)); if(fa < .01) continue; vec2 w = (k == 1 ? r1 : r2)/s + float(k)*7.3, id = mod(floor(w),1024.), f = fract(w); vec3 r = fract(sin(vec3(dot(id,vec2(12.99,78.23)),dot(id,vec2(39.35,11.14)),dot(id,vec2(73.16,52.24))))*43758.5); if(r.x > (k == 0 ? .1 : .16)+.45*bed) continue;
          float rad = .1+.17*r.y*r.y+.05*r.z; vec2 o = f-(.5+(r.zy-.5)*(.9-2.*rad)), su = vec2(dot(uSun,e),dot(uSun,n)); float an = atan(o.y,o.x), rr = rad*(1.+.13*sin(an*3.+r.z*9.)+.08*sin(an*5.+r.x*40.)), l = length(o), in1 = 1.-smoothstep(rr-.03,rr,l); vec2 oo = o+su*rad*.55/max(.35,dot(uSun,up)); float sh = (1.-smoothstep(rr*.75,rr*1.15,length(oo)))*(1.-in1); col *= 1.-.68*sh*fa; float h = sqrt(max(0.,1.-l*l/(rr*rr)));
          col = mix(col, mix(vec3(dot(col,vec3(.33))),col,.7)*(.42+.5*r.z)*(.55+.5*h)*(.8+.4*g2.b), in1*fa); N = normalize(mix(N, normalize(up*(.35+h)+(e*o.x+n*o.y)/rad*.85), in1*fa*.85)); } }
      #endif
    }
    #endif
  }
  if(burn > 0.){ vec3 e = normalize(cross(uNorth, up)), n = cross(up, e); vec2 q = det(vDet/1.9).rg-.5; N = normalize(N + (e*q.x+n*q.y)*burn*1.3); col = mix(col, col*(.22+.5*det(vDet/1.3).b)+vec3(.012,.009,.007), burn*.9); wet *= 1.-burn; }
  float sl = dot(N,uSun), day = smoothstep(-.1,.12,dot(up,uSun)); vec3 sT = exp(-sunTau(pw*max(1.,1.00005/length(pw))));
  float lit = max(sl,0.); 
  #ifdef BARE
  { float mu = max(dot(N,-rd), .16), ls = 1.7*lit/(lit+mu+.02), a = acos(clamp(dot(-rd,uSun),-1.,1.)); lit = mix(lit, min(ls,1.), .55)*(.80+.40*exp(-a/.11)); }          // dust without air: light comes straight back at you, so a full moon is flat and bright to its very edge, and the ground around your own shadow glows
  #endif
  #ifdef GAS
  lit = mix(pow(clamp(sl*.96+.04,0.,1.),.85), lit, land);
  #endif
  #ifdef RING
  { float k = dot(uSun,uNorth); vec3 q = pw - uSun*dot(pw,uNorth)/k; float rr = length(q), on = step(0., -dot(pw,uNorth)/k); float a = texture2D(uRingT, vec2((rr-uRing.x)/(uRing.y-uRing.x),.5)).a*step(uRing.x,rr)*step(rr,uRing.y); lit *= 1.-a*on*.82; }
  #endif
  #ifdef CITY
  lit *= 1.-inn;
  #endif
  vec3 L = sT*lit*3.0 + uAmb*(.25+day);
  #ifdef BARE
  L += vec3(.62,.80,1.10)*uShine.w*max(dot(N,uShine.xyz)*.9+.1,0.);          // earthshine
  #endif
  #ifdef ATMO
  L += uBR/max(max(uBR.r,uBR.g),max(uBR.b,1e-4))*day*.18*min(1.,uAtm.y*uBR.b);
  #endif
  #ifdef CITY
  L += vec3(.75,.88,1.05)*day*.17*min(vW.w,1.); L = mix(L, L*.62+vec3(.05,.047,.042), inn); if(inn > .5 && (own > .01 || vW.w > 5.5)){ vec3 e = normalize(cross(uNorth, up)); L = vec3(1.,.90,.74)*(.50+.16*max(dot(N,up),0.)+.10*dot(N,e)+.07*dot(N,cross(up,e))) ; L = L*mix(.46,1.,day) + day*vec3(.10,.12,.15); }
  #endif
  if(uLamp.w > 0.){ vec3 lv = uLamp.xyz - vRel/uInv; float ld = length(lv); L += vec3(1.,.95,.86)*uLamp.w*max(dot(N,lv/ld)*.8+.2,0.)*pow(max(0.,1.-ld/70.),2.)/(1.+ld*ld*.006); }
  for(int i = 0; i < 4; i++){ if(uTorchP[i].w <= 0.) continue; vec3 lv = uTorchP[i].xyz - vRel/uInv; float hi = step(6., uTorchP[i].w), ld = length(lv)/(1.+hi*2.); if(ld > 110.) continue; vec3 l = normalize(lv); L += vec3(1.,.94,.82)*(uTorchP[i].w-hi*6.)*smoothstep(.885-hi*.09,.975,dot(-l,uTorchD[i]))*max(dot(N,l)*.65+.35,0.)*(1.-smoothstep(55.,110.,ld))/(1.+ld*ld*.0017); }   // flashlights
  #if defined(NIGHT) && !defined(BASE)
  if(uSL[0].w > 0.){ float k = 1.; 
  #ifdef CITY
  k = 1.-inn;
  #endif
  L += streetL(vRel/uInv, N, up)*k; }
  #endif
  vec3 o = col*L*mix(uExp, 1.0, land);
  #ifdef CITY
  o += vec3(.62,.74,.9)*sky1*(day*.62+.012); if(vW.w > 4.5 && vW.w < 5.5) o += vec3(1.,.9,.72)*glow*(own > .01 ? 1.6 : .5);
  #endif
  if(wet > 0.){ vec3 h = normalize(uSun - rd); float s = pow(max(dot(N,h),0.), uDetA>0.?380.:90.)*day; float fr = pow(1.-max(dot(-rd,N),0.),5.); o += wet*sT*(s*(uDetA>0.?7.:.9) + fr*.12*day); }
  #ifdef NIGHT
  { float dk = 1.-smoothstep(-.12,.06,dot(up,uSun)); vec3 nl = texture2D(uNight,vG).rgb; nl = max(nl-vec3(.035),0.); o += nl*nl*vec3(9.,6.6,4.2)*dk*uNite.x;   // the glow of cities, seen from space only
    { float s = dot(up,uSun), tw = smoothstep(-.2,.0,s)*(1.-smoothstep(.12,.42,s)); o += col*uExp*vec3(.40,.40,.46)*(.6+.4*max(dot(N,up),0.))*tw*uNite.y; }          // the sky still lights the streets while the sun is low
    if(uNite.y > 0. && dk > 0.){ o += col*uExp*vec3(.15,.19,.27)*(.55+.45*max(dot(N,up),0.))*uNite.y*dk;                                                        // moonlight, so the ground can be seen
      float dm = dist/uInv; vec2 q = vDet/32., id = mod(floor(q),256.); vec3 r = fract(sin(vec3(dot(id,vec2(12.99,78.23)),dot(id,vec2(39.35,11.14)),dot(id,vec2(73.16,52.24))))*43758.5); vec2 f = fract(q)-.2-.6*r.yz; float w = 1.+dm*.0012; float lamp = exp(-dot(f,f)*260./(w*w))/w*step(r.x,.14*smoothstep(.02,.4,nl.g));
      #ifndef CITY
      o += vec3(1.,.72,.38)*lamp*1.5*uNite.y*dk*(1.-smoothstep(9e3,2.4e4,dm))*(1.-wet);
      #endif
      #ifdef CITY
      if(vW.w < 1.5) o += mix(vec3(1.,.66,.33),vec3(.85,.92,1.),step(.8,own > .01 ? fract(vW.z*.37) : h1(vW.z+.11)))*glow*(own > .01 ? .95 : .55)*uNite.y*dk;
      if(own > .01 && vW.w > 1. && vW.w < 1.5) o += col*vec3(1.,.70,.40)*(1.5*exp(-max(vP.y,0.)*.32)*(mod(vC.y,2.) > .5 ? 1. : .35)+.10)*uNite.y*dk + col*lamp0*vec3(1.,.8,.55)*uNite.y*dk*3.;          // light from the street lamps on the walls, lit signs and doors
      #endif
    } }
  #endif
  vec3 T; vec3 S = scatter(uCam, rd, dist, .5, T); 
  #ifdef NIGHT
  { float dk = uNite.y*(1.-smoothstep(-.12,.06,dot(up,uSun))); T = mix(T, vec3(dot(T,vec3(.3333))), dk*.85); S += vec3(.010,.016,.030)*(1.-T)*dk; }
  #endif
  gl_FragColor = vec4(o*T + S, uFade);
}`;
export const SKY_V = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uInv; varying vec3 vRel;
void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv; vRel = (vec4(mv.xyz,0.)*viewMatrix).xyz*uInv;
  #include <logdepthbuf_vertex>
}`;
export const SKY_F = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vRel; ${ATM_U}${ATM}
void main(){
  #include <logdepthbuf_fragment>
  vec3 T, rd = normalize(vRel); vec3 S = scatter(uCam, rd, 1e5, ign(gl_FragCoord.xy), T); gl_FragColor = vec4(S, 1.-dot(T,vec3(.3333)));
}`;
export const CLOUD_F = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform sampler2D uMap, uDetT; uniform float uTime, uFade, uDetA; varying vec3 vRel, vN, vUp; varying vec2 vG, vUv, vDet; uniform float uInv; ${ATM_U}${ATM}${VN}
void main(){
  #include <logdepthbuf_fragment>
  float c = texture2D(uMap,vG).r; { vec3 q = normalize(uCam+vRel); vec3 u0 = vec3(vn3(q*70.),vn3(q*70.+9.1),vn3(q*70.+4.7)); float px = length(vRel)*.0011, f = 60., k = .30, n = 0.; for(int i=0;i<COCT;i++){ n += (vn3(q*f+u0*1.3)-.5)*k*smoothstep(.6/f,.12/f,px); f *= 2.63; k *= .92; } c = clamp(c + n*uDetA*1.5*smoothstep(.0,.35,c)*(1.25-c*.6),0.,1.); }
  c = smoothstep(.06,.95,c);
  float dist = length(vRel); vec3 rd = vRel/dist, pw = uCam+vRel, up = normalize(pw); float s = dot(up,uSun); vec3 sT = exp(-sunTau(pw*1.0008));
  vec3 o = vec3(1.)*(sT*pow(clamp(s*.9+.1,0.,1.),.8)*2.1 + .02 + .2*smoothstep(-.1,.2,s)*vec3(.55,.7,1.)); vec3 T; vec3 S = scatter(uCam,rd,dist,.5,T);
  gl_FragColor = vec4(o*T+S, c*.94*uFade);
}`;
export const RING_F = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform sampler2D uRingT, uDetT; uniform vec4 uRing; uniform vec3 uSun, uCam, uNorth; uniform float uThin; varying vec3 vRel, vN, vUp; varying vec2 vG, vUv, vDet;
void main(){
  #include <logdepthbuf_fragment>
  vec3 p = uCam+vRel; float r = length(p), u = (r-uRing.x)/(uRing.y-uRing.x); if(u<0.||u>1.) discard;
  vec4 t; if(uThin > .5){ float e = abs(r - uRing.z); t = vec4(vec3(.5), smoothstep(.0012,.0,e)*.45 + smoothstep(.0004,.0,abs(r-uRing.z*.93))*.12 + smoothstep(.0004,.0,abs(r-uRing.z*.86))*.12); } else t = texture2D(uRingT, vec2(u,.5));
  float b = dot(p,uSun), d2 = dot(p,p)-b*b; float sh = b < 0. ? smoothstep(.97,1.01,sqrt(d2)) : 1.;
  float same = sign(dot(uSun,uNorth))*sign(dot(-vRel,uNorth)); float lit = same>0.? 1. : .32; float fw = pow(max(dot(normalize(vRel),uSun),0.),12.)*.8;
  float near = smoothstep(.02,.0005,length(vRel)); vec3 g = texture2D(uDetT, p.xz*900.).rgb; float a = t.a*mix(1.,.45+g.b*.9,near);
  gl_FragColor = vec4(t.rgb*(lit+fw)*sh*3.3 + t.rgb*.004, a);
}`;
export const SUN_F = `
${VN}
#include <common>
#include <logdepthbuf_pars_fragment>
#ifndef BASE
uniform sampler2D uHole; uniform float uHoleOn;
#endif
uniform sampler2D uMap, uDetT; uniform vec3 uCol; uniform float uTime, uDetA, uInv; varying vec3 vRel, vN, vUp; varying vec2 vG, vUv, vDet; uniform vec3 uCam;
void main(){
  #include <logdepthbuf_fragment>
  #ifndef BASE
  if(uHoleOn > 0.){ float s = (texture2D(uHole, (vUv*(uHoleOn-1.)+.5)/uHoleOn).r*255.-128.)/24.; if(s > .05) discard; }
  #endif
  float t = uTime; vec3 up = normalize(uCam+vRel), rd = normalize(vRel); float mu = clamp(dot(up,-rd),0.,1.);
  vec3 w = vec3(vn3(up*9.+t*.01),vn3(up*9.+7.3-t*.012),vn3(up*9.+3.1)); float tex = texture2D(uMap,vG+(w.xy-.5)*.006).g; float px = length(vRel)*.0012; float n = .5, am = 0.; { float s = 0., f = 26., k = .24; for(int i=0;i<COCT+4;i++){ float v = smoothstep(.55/f,.1/f,px); s += (vn3(up*f+w*1.6+t*(.02+.012*float(i)))-.5)*k*v; am += k*v; f *= 2.35; k *= 1.04; } n = .5 + s*1.1; }
  if(uDetA>0.){ vec3 e = texture2D(uDetT,vDet/2048.+t*.006).rgb, f = texture2D(uDetT,vDet/512.-t*.012+e.rg*.12).rgb, g = texture2D(uDetT,vDet/96.+vec2(t,-t)*.03+f.rg*.2).rgb, h = texture2D(uDetT,vDet/16.-t*.06+g.rg*.3).rgb; n = mix(n, e.b*.25+f.b*.3+g.b*.28+h.b*.17, uDetA*(1.-smoothstep(1.5e3,2e4,length(vRel)/uInv))); }
  float cell = smoothstep(.28,.72,n); vec3 hot = uCol*vec3(1.15,1.05,.95), cool = uCol*vec3(.95,.55,.28); float nr = smoothstep(.05,.0002,length(vRel)); cool = mix(cool, uCol*vec3(.9,.26,.05), nr); hot = mix(hot, uCol*vec3(1.1,.72,.3), nr); cell = mix(cell, smoothstep(.36,.62,n), nr);
  vec3 o = mix(cool*.55, hot*1.9, cell*.75+tex*.35); o *= mix(.42,1.,pow(mu,.5)); o = mix(o, o*vec3(1.05,.72,.45), (1.-mu)*.6);
  gl_FragColor = vec4(o*1.15,1.);
}`;
export const GLOW_F = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uCol; uniform float uK, uTime, uPix; varying vec2 vP;
void main(){
  #include <logdepthbuf_fragment>
  float r = length(vP); if(r>1.) discard; float a = atan(vP.y,vP.x); float edge = uK; float x = max(r-edge,0.)/(1.-edge);
  float ray = .75+.25*sin(a*7.+sin(a*3.+uTime*.05)*2.)*sin(a*13.-uTime*.03); float g = pow(1.-x,5.)*.9 + pow(1.-x,18.)*2.5*ray; g *= smoothstep(1.,.7,r);
  float core = uPix*exp(-r*r*900.)*30.; gl_FragColor = vec4(uCol*(g*mix(1.,.35,uPix)*smoothstep(edge*.9,edge,r) + core + uPix*pow(1.-r,9.)*.35),1.);
}`;
export const GLOW_V = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 vP; uniform float uSize;
void main(){ vP = position.xy; vec4 mv = modelViewMatrix*vec4(0.,0.,0.,1.); vec3 f = normalize(mv.xyz), x = normalize(cross(f, vec3(0.,1.,.001))), y = cross(x,f); mv.xyz += (x*position.x+y*position.y)*uSize; gl_Position = projectionMatrix*mv;
  #include <logdepthbuf_vertex>
}`;
