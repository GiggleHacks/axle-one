// torchu.js v1.1 - the flashlights and the street lamps every planet material shares
import * as THREE from 'three';
export const NSL = 12, TORCH = { uTorchP: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uTorchD: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(0, 0, 1)) }, uNV: { value: 0 }, uSL: { value: Array.from({ length: NSL }, () => new THREE.Vector4()) } };
// the lights underground (lamps.js): where, how far they reach (m), what colour
export const NG = 8, GLOW = { uGlowP: { value: Array.from({ length: NG }, () => new THREE.Vector4()) }, uGlowC: { value: Array.from({ length: NG }, () => new THREE.Vector3()) } };
// uSL: the closest street lamps, metres from the camera, and how bright. The first dark one ends the list
export const LAMPS = `uniform vec4 uSL[${NSL}]; vec3 streetL(vec3 p, vec3 n, vec3 up){ vec3 L = vec3(0.); for(int i = 0; i < ${NSL}; i++){ float w = uSL[i].w; if(w <= 0.) break; vec3 v = uSL[i].xyz-p; float q = dot(v,v); if(q > 784.) continue; float d = sqrt(q); vec3 l = v/d; float k = 1.-q/784.; L += w*smoothstep(.12,.72,dot(l,up))*max(dot(n,l)*.78+.22,0.)*k*k/(1.+q*.012); } return L*vec3(1.,.74,.44); }
`;
