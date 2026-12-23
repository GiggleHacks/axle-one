// warp.js v1.0 - what great speed looks like: the stars crowd together ahead of you, stretch into lines and rush past, and at the top you fly down a tunnel of light.
import * as THREE from 'three'; import { FAR } from './frame.js';
const VS = `varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*vec4((viewMatrix*vec4(position,0.)).xyz*1000.,1.); ${FAR} }`;
const FS = /* glsl */`
uniform mat3 uM; uniform float uF, uT, uA, uJ; varying vec3 d;
float h1(float x){ return fract(sin(x*127.1)*43758.5453); }
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float ns(vec2 p, float w){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); vec2 j = vec2(mod(i.x,w), mod(i.x+1.,w)); return mix(mix(h2(vec2(j.x,i.y)),h2(vec2(j.y,i.y)),f.x),mix(h2(vec2(j.x,i.y+1.)),h2(vec2(j.y,i.y+1.)),f.x),f.y); }
void main(){
  vec3 n = normalize(d)*uM; float c = -n.z, r = max(length(n.xy),1e-3), a = atan(n.y,n.x)/6.2831853+.5, s = c/r;      // s: how far along the tunnel this ray leaves it, in tunnel widths
  vec3 o = vec3(0.); float f2 = uF*uF;
  for(int i=0;i<LAY;i++){
    float q = float(i), N = 46.+q*41., x = a*N, id = floor(x), h = h1(id+q*91.7), g = h1(id*1.7+q*13.3+4.); if(h > .16+uF*.74) continue;
    float per = 3.+g*5., k = s/per+uT*(.55+g*.6)+h*7.+q*.37, px = fwidth(s)/per, m = fract(k), len = mix(.03,.82,f2)*(.45+.55*g);
    float w = abs(fract(x)-.5)*2.*6.2831853*r/N/uJ, edge = (1.-smoothstep(0.,len,m))*smoothstep(0.,.02+px,m), line = 1.-smoothstep(.25,1.6,w*(900.-q*90.));
    float fade = 1./(1.+px*px*90.)*smoothstep(.02,.22,r); vec3 tint = g < .16 ? vec3(1.,.62,.95) : g < .45 ? vec3(.5,.92,1.) : g < .8 ? vec3(.62,.78,1.) : vec3(1.,.95,.86);
    o += tint*edge*line*fade*(.7+1.5*h1(id+q*7.))*mix(1.,.45,smoothstep(.2,-.9,c));
  }
  o *= .35+uF*1.35;
  // the light between them, once you are really moving
  float t = smoothstep(.45,1.,uF); if(t > 0.){ float y = log(max(s+4.2,.05))*2.2, v = ns(vec2(a*14.+0.,y*2.-uT*-1.5),14.)*.6+ns(vec2(a*31.,y*5.+uT*3.1),31.)*.4; v = smoothstep(.42,.95,v); o += mix(vec3(.05,.16,.55),vec3(.32,.12,.55),ns(vec2(a*5.,y*.7+uT*.6),5.))*v*t*.85*smoothstep(-.95,.3,c); }
  float gl = exp(-(1.-c)*mix(140.,26.,uF)); o += vec3(.55,.75,1.)*gl*f2*.9+vec3(1.)*exp(-(1.-c)*900.)*f2*1.2;
  gl_FragColor = vec4(o*uA,1.);
}`;
let mesh, u; const m4 = new THREE.Matrix4();
export function init(scene, low) {
  u = { uM: { value: new THREE.Matrix3() }, uF: { value: 0 }, uT: { value: 0 }, uA: { value: 1 }, uJ: { value: 1 } };
  mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ defines: { LAY: low ? 3 : 6 }, uniforms: u, side: THREE.BackSide, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, vertexShader: VS, fragmentShader: FS })); mesh.frustumCulled = false; mesh.renderOrder = -7; mesh.visible = false; scene.add(mesh);
}
// q: turns -z into the way you are going (in the drawing's own axes). fast: 0 to 1. sky: the star field, bent forward by the same speed
export function update(dt, q, fast, dim, sky) {
  if (!u) return; const f = THREE.MathUtils.smoothstep(fast, .04, .96); mesh.visible = f > .004; u.uM.value.setFromMatrix4(m4.makeRotationFromQuaternion(q)); u.uF.value = f; u.uA.value = dim * Math.min(1, f * 5); u.uT.value = (u.uT.value + dt * (.12 + fast * fast * 3.4)) % 4096;
  sky.bend(m4.elements, fast * .8);
}
