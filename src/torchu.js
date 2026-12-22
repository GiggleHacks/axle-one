// torchu.js - the flashlight numbers every planet material shares
import * as THREE from 'three';
export const TORCH = { uTorchP: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uTorchD: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(0, 0, 1)) } };   // shared by every planet material
