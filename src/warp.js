// warp.js v1.1 - what great speed looks like: faint lines rush past at the edges of the view. The middle stays clear, so you can see where you are going.
import * as THREE from 'three'; import { FAR } from './frame.js';
const VS = `varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*vec4((viewMatrix*vec4(position,0.)).xyz*1000.,1.); ${FAR} }`;
const FS = /* glsl */`
uniform mat3 uM; uniform float uF, uT, uA, uJ; varying vec3 d;
float h1(float x){ return fract(sin(x*127.1)*43758.5453); }
void main(){
  vec3 n = normalize(d)*uM; float c = -n.z, r = max(length(n.xy),1e-3), a = atan(n.y,n.x)/6.2831853+.5, s = c/r;      // s: how far along the tunnel this ray leaves it, in tunnel widths
  vec3 o = vec3(0.); float f2 = uF*uF;
  for(int i=0;i<LAY;i++){
    float q = float(i), N = 46.+q*41., x = a*N, id = floor(x), h = h1(id+q*91.7), g = h1(id*1.7+q*13.3+4.); if(h > .12+uF*.38) continue;
    float per = 3.+g*5., k = s/per+uT*(.55+g*.6)+h*7.+q*.37, px = fwidth(s)/per, m = fract(k), len = mix(.03,.45,f2)*(.45+.55*g);
    float w = abs(fract(x)-.5)*2.*6.2831853*r/N/uJ, edge = (1.-smoothstep(0.,len,m))*smoothstep(0.,.02+px,m), line = 1.-smoothstep(.25,1.6,w*(900.-q*90.));
    float fade = 1./(1.+px*px*90.)*smoothstep(.15,.75,r); vec3 tint = g < .16 ? vec3(1.,.62,.95) : g < .45 ? vec3(.5,.92,1.) : g < .8 ? vec3(.62,.78,1.) : vec3(1.,.95,.86);
    o += tint*edge*line*fade*(.7+1.5*h1(id+q*7.))*mix(1.,.45,smoothstep(.2,-.9,c));
  }
  o *= .12+uF*.3;
  gl_FragColor = vec4(o*uA,1.);
}`;
let mesh, u; const m4 = new THREE.Matrix4();
export function init(scene, low) {
  u = { uM: { value: new THREE.Matrix3() }, uF: { value: 0 }, uT: { value: 0 }, uA: { value: 1 }, uJ: { value: 1 } };
  mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ defines: { LAY: low ? 2 : 3 }, uniforms: u, side: THREE.BackSide, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, vertexShader: VS, fragmentShader: FS })); mesh.frustumCulled = false; mesh.renderOrder = -7; mesh.visible = false; scene.add(mesh);
}
// q: turns -z into the way you are going (in the drawing's own axes). fast: 0 to 1
export function update(dt, q, fast, dim) {
  if (!u) return; const f = THREE.MathUtils.smoothstep(fast, .04, .96); mesh.visible = f > .004; u.uM.value.setFromMatrix4(m4.makeRotationFromQuaternion(q)); u.uF.value = f; u.uA.value = dim * Math.min(1, f * 5); u.uT.value = (u.uT.value + dt * (.12 + fast * fast * 1.4)) % 4096;
}
