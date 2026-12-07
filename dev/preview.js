// Dev-only: a turntable for the characters and their moves (not part of the game).
import * as THREE from 'three';
import { makeCharacter, makeEnvironment } from '../js/rig.js';
import { Animator, styleFor } from '../js/anim.js';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setPixelRatio(1); r.setSize(innerWidth, innerHeight); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
r.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(r.domElement);
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9fc4d6);
scene.environment = makeEnvironment(r);
scene.add(new THREE.HemisphereLight(0xf2ecd8, 0x4a5a3a, 1.15));
const sun = new THREE.DirectionalLight(0xfff0d0, 1.6); sun.position.set(6, 12, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10 }); scene.add(sun);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshLambertMaterial({ color: 0x8aa060 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const cam = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.1, 200);
const chars = [];
window.add = (o, x = 0, z = 0, face = 0) => {
  const m = makeCharacter(o); m.position.set(x, 0, z); m.rotation.y = face; scene.add(m);
  const a = new Animator(m.userData.char, styleFor(o.weapon ?? 'sword', o.shield !== false));
  const c = { m, a, o, s: { speed: 0, vx: 0, vz: 1, combat: true }, spin: 0 }; chars.push(c); return c;
};
window.clear = () => { chars.forEach(c => scene.remove(c.m)); chars.length = 0; };
window.camAt = (x, y, z, tx = 0, ty = 1.4, tz = 0, fov = 35) => { cam.fov = fov; cam.updateProjectionMatrix(); cam.position.set(x, y, z); cam.lookAt(tx, ty, tz); r.render(scene, cam); };
camAt(0, 3, 7);
// step the simulation deterministically
window.step = (secs, fn) => { const dt = 1 / 60; for (let i = 0; i < secs * 60; i++) { fn && fn(i * dt); chars.forEach(c => c.a.update(dt, c.s)); } r.render(scene, cam); };
window.render = () => r.render(scene, cam);
window.chars = chars;
window.THREE = THREE; window.scene = scene;
window.ready = true;
