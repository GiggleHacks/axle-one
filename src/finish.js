// finish.js v1.0 - the last touches to every picture: shade where things meet (worked out from the depth of every pixel), smooth edges, and the contrast and grain of a film camera
import * as THREE from 'three'; import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
const V = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', mat = (f, u) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false });
// CENTRE: this picture has half as many dots, whose middles fall right between two of the big one: without it every other column shades itself and walls get stripes
// metres from the camera, out of a reversed depth buffer: 1 is the near plane, 0 is endless
const DEPTH = 'uniform highp sampler2D tDepth; uniform vec2 uPx, uTan; uniform float uNear; float zAt(vec2 p){ return uNear/max(texture2D(tDepth,p).x, 1e-12); } vec3 posAt(vec2 p, float z){ return vec3((p*2.-1.)*uTan*z, -z); }';
const AO = `varying vec2 vUv; ${DEPTH}
#define CENTRE(p) ((floor((p)/uPx-.25)+.5)*uPx)
void main(){
  vec2 vUv = CENTRE(vUv); float z = zAt(vUv); if(z > 2500.){ gl_FragColor = vec4(1.,0.,0.,1.); return; }
  vec3 P = posAt(vUv, z), l = posAt(vUv-vec2(uPx.x,0.), zAt(vUv-vec2(uPx.x,0.))), r = posAt(vUv+vec2(uPx.x,0.), zAt(vUv+vec2(uPx.x,0.))), d = posAt(vUv-vec2(0.,uPx.y), zAt(vUv-vec2(0.,uPx.y))), u = posAt(vUv+vec2(0.,uPx.y), zAt(vUv+vec2(0.,uPx.y)));
  vec3 dx = abs(l.z-P.z) < abs(r.z-P.z) ? P-l : r-P, dy = abs(d.z-P.z) < abs(u.z-P.z) ? P-d : u-P, N = normalize(cross(dx,dy));
  float rad = .28+min(z*.035,9.), sr = rad/(z*uTan.y)*.5; sr = clamp(sr, 4.*uPx.y, .16); float a = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))))*6.2832, sum = 0.;
  for(int i = 0; i < TAPS; i++){ float k = (float(i)+.5)/float(TAPS), an = a+float(i)*2.3999632; vec2 q = vUv + vec2(cos(an)*uPx.x/uPx.y, sin(an))*sr*sqrt(k)*k; q = CENTRE(q); float zz = zAt(q); vec3 v = posAt(q, zz)-P; float vv = dot(v,v); sum += max(0., dot(v,N)-.012*z*.12-.01)/(vv+.02*rad*rad)*rad*.42*max(0., 1.-vv/(rad*rad*2.2)); }
  float o = clamp(1.-sum*2.1/float(TAPS), 0., 1.); gl_FragColor = vec4(mix(o, 1., smoothstep(900.,2500.,z)), 0., 0., 1.);
}`;
const MIXF = `varying vec2 vUv; uniform sampler2D tDiffuse, tAO; uniform vec2 uAPx; uniform float uK; ${DEPTH}
void main(){
  vec4 c = texture2D(tDiffuse, vUv); float z = zAt(vUv), s = 0., w = 0.; 
  for(int j = -1; j <= 2; j++) for(int i = -1; i <= 2; i++){ vec2 q = vUv+(vec2(float(i),float(j))-.5)*uAPx; float k = exp(-abs(zAt(q)-z)/(z*.03+.05)); s += texture2D(tAO,q).x*k; w += k; }
  float o = w > .01 ? s/w : 1., lum = dot(c.rgb, vec3(.25,.65,.1)); o = mix(1., o, uK*(1.-smoothstep(.9,2.5,lum)));
  gl_FragColor = vec4(c.rgb*mix(vec3(o), pow(vec3(o), vec3(.86,.97,1.1)), .6), c.a);          // what little light gets in there has bounced, so it is a touch warmer
}`;
const EDGE = `varying vec2 vUv; uniform sampler2D tDiffuse; uniform vec2 uPx; uniform float uT, uG;
float L(vec3 c){ return dot(c, vec3(.299,.587,.114)); } vec3 S(vec2 p){ return texture2D(tDiffuse, p).rgb; }
void main(){
  vec4 m4 = texture2D(tDiffuse, vUv); vec3 m = m4.rgb; vec3 nw = S(vUv+vec2(-1.,-1.)*uPx), ne = S(vUv+vec2(1.,-1.)*uPx), sw = S(vUv+vec2(-1.,1.)*uPx), se = S(vUv+uPx); float a = L(nw), b = L(ne), c = L(sw), d = L(se), e = L(m), lo = min(e,min(min(a,b),min(c,d))), hi = max(e,max(max(a,b),max(c,d))); vec3 o = m;
  if(hi-lo > max(.035, hi*.11)){ vec2 g = vec2(-((a+b)-(c+d)), (a+c)-(b+d)); float k = max((a+b+c+d)*.03125, .0078); g = clamp(g/(min(abs(g.x),abs(g.y))+k), -8., 8.)*uPx; vec3 A = .5*(S(vUv-g/6.)+S(vUv+g/6.)), B = A*.5+.25*(S(vUv-g*.5)+S(vUv+g*.5)); float l = L(B); o = l < lo || l > hi ? A : B; }
  else o = max(vec3(0.), m + (m-(nw+ne+sw+se)*.25)*.34);          // no edge here: a little crisper
  o = mix(o, o*o*(3.-2.*o), .2); vec2 q = vUv-.5; o *= 1.-dot(q,q)*.3; float n = fract(sin(dot(gl_FragCoord.xy+fract(uT)*91., vec2(12.9898,78.233)))*43758.5453)-.5; o += n*.017*uG*(1.-L(o)*.6);
  gl_FragColor = vec4(o, m4.a);
}`;
export class Shade extends Pass {
  constructor(cam, taps) {
    super(); this.cam = cam; this.rt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, type: THREE.UnsignedByteType }); const u = () => ({ tDepth: { value: null }, uPx: { value: new THREE.Vector2() }, uTan: { value: new THREE.Vector2() }, uNear: { value: .05 } });
    this.ao = mat(AO, u()); this.ao.defines = { TAPS: taps }; this.mix = mat(MIXF, { ...u(), tDiffuse: { value: null }, tAO: { value: this.rt.texture }, uAPx: { value: new THREE.Vector2() }, uK: { value: 1 } }); this.q = new FullScreenQuad(this.ao);
  }
  setSize(w, h) { const a = Math.max(2, Math.ceil(w / 2)), b = Math.max(2, Math.ceil(h / 2)); this.rt.setSize(a, b); this.mix.uniforms.uAPx.value.set(1 / a, 1 / b); for (const m of [this.ao, this.mix]) m.uniforms.uPx.value.set(1 / w, 1 / h); }
  render(R, out, inn) {
    const c = this.cam, t = Math.tan(c.fov * Math.PI / 360) / (c.zoom || 1); for (const m of [this.ao, this.mix]) { m.uniforms.tDepth.value = inn.depthTexture; m.uniforms.uTan.value.set(t * c.aspect, t); m.uniforms.uNear.value = c.near; } this.mix.uniforms.tDiffuse.value = inn.texture;
    R.setRenderTarget(this.rt); this.q.material = this.ao; this.q.render(R); R.setRenderTarget(this.renderToScreen ? null : out); this.q.material = this.mix; this.q.render(R);
  }
}
export class Edge extends Pass {
  constructor() { super(); this.m = mat(EDGE, { tDiffuse: { value: null }, uPx: { value: new THREE.Vector2() }, uT: { value: 0 }, uG: { value: 1 } }); this.q = new FullScreenQuad(this.m); }
  setSize(w, h) { this.m.uniforms.uPx.value.set(1 / w, 1 / h); }
  render(R, out, inn) { this.m.uniforms.tDiffuse.value = inn.texture; this.m.uniforms.uT.value = performance.now() / 1000 % 60; R.setRenderTarget(this.renderToScreen ? null : out); this.q.render(R); }
}
// stone, for everything that is a rock: layers, cracks, grain and dust on top, none of which needs a picture
const N3 = `float rh(vec3 p){ p = fract(p*.3183099+.1); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float rn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(rh(i),rh(i+vec3(1,0,0)),f.x),mix(rh(i+vec3(0,1,0)),rh(i+vec3(1,1,0)),f.x),f.y),mix(mix(rh(i+vec3(0,0,1)),rh(i+vec3(1,0,1)),f.x),mix(rh(i+vec3(0,1,1)),rh(i+vec3(1,1,1)),f.x),f.y),f.z); }
float rockH(vec3 p, float w){ float a = rn(p*1.1), b = rn(p*3.7), c = rn(p*vec3(11.,13.,11.)); float lay = rn(vec3(a*1.5, p.y*5.+b*1.1, 4.)), cr = 1.-smoothstep(0.,.07,abs(rn(p*2.1+5.)-.5)); return a*.35+b*.3+c*.16*w+lay*.3-cr*.32; }`;
export const stone = m => { m.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRk; varying float vRw;').replace('#include <begin_vertex>', `#include <begin_vertex>
  { float k = 1.; vec3 o = vec3(0.);
  #ifdef USE_INSTANCING
  k = length(instanceMatrix[1].xyz); o = fract(instanceMatrix[3].xyz*.0137)*40.;
  #endif
  vRk = position*max(k,.25) + o; vRw = k; }`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRk; varying float vRw; float rkH; ${N3}`).replace('#include <color_fragment>', `#include <color_fragment>
  float rkF = 1.-smoothstep(14.,90.,length(vViewPosition)); rkH = rockH(vRk, rkF); diffuseColor.rgb *= .5+.95*rkH+.25*rkF*(rn(vRk*31.)-.5); diffuseColor.rgb *= mix(vec3(1.), vec3(1.09,.99,.9), rn(vRk*.8+7.));`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); float hx = dFdx(rkH), hy = dFdy(rkH); vec3 r1 = cross(dpy,normal), r2 = cross(normal,dpx); float dt = dot(dpx,r1); vec3 g = sign(dt)*(hx*r1+hy*r2); normal = normalize(max(abs(dt),1e-9)*normal - g*.2*min(1.,.35+vRw)*(1.-smoothstep(40.,260.,length(vViewPosition)))); }`);
}; m.customProgramCacheKey = () => 'stone1'; return m; };
