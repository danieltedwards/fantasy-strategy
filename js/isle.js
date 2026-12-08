// Oathbound — Act VI: Skarrow, the cold isle north of Hallowmere. Ships across
// the strait, the Kindled forts and their Ember Totems, and the Ashen Matriarch
// on the Cinder Throne.
import * as THREE from 'three';
import { heightAt, walkable, addCollider, siteById, SK_LANDING, SK_THRONE, SK_FORTS, THRONE_R } from './terrain.js';
import { mat } from './models.js';
import { Unit } from './units.js';

const box = (w, h, d, c) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c));
const cyl = (rt, rb, h, c, s = 8) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, s), mat(c));
const at = (m, x, y, z, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; return m; };
const shadow = o => { o.traverse(m => { if (m.isMesh) m.castShadow = true; }); return o; };
const fire = (s = 1) => { const f = new THREE.Mesh(new THREE.ConeGeometry(0.3 * s, 0.9 * s, 6), new THREE.MeshBasicMaterial({ color: 0xff8a2a })); f.userData.fire = true; return f; };
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

// ---------------------------------------------------------------- models
export function makeLongship(sail = 0x2446a6, trim = 0xd6aa4a) {
  const g = new THREE.Group();
  // hull: overlapping strakes that taper to a raised prow and stern
  for (let i = 0; i < 4; i++) {
    const w = 3.4 - i * 0.5, y = 0.25 + i * 0.42;
    const strake = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, 13 - i * 0.6, 12, 1, true, Math.PI / 2, Math.PI), mat(i % 2 ? 0x6e4a2c : 0x5a3c24, { side: THREE.DoubleSide }));
    strake.rotation.x = Math.PI / 2; strake.scale.set(1, 1, 0.55 + i * 0.08); strake.position.y = 1.6 - y * 0.2; g.add(strake);
  }
  g.add(at(box(2.8, 0.12, 11, 0x7a5636), 0, 1.15, 0));
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.18, 6, 10, Math.PI * 1.2), mat(0x5a3c24));
    post.rotation.y = Math.PI / 2; post.position.set(0, 2.6, s * 6.4); post.rotation.z = s > 0 ? 0.2 : Math.PI - 0.2; g.add(post);
    for (let i = 0; i < 5; i++) { const sh = cyl(0.42, 0.42, 0.08, i % 2 ? sail : trim, 10); sh.rotation.z = Math.PI / 2; g.add(at(sh, s * 1.45, 1.9, -3.6 + i * 1.8)); }
    for (let i = 0; i < 6; i++) { const oar = cyl(0.04, 0.04, 4.2, 0x8a6a42, 4); oar.rotation.z = s * 1.2; g.add(at(oar, s * 2.6, 1.0, -4 + i * 1.6)); }
  }
  g.add(at(cyl(0.14, 0.16, 8.5, 0x5a3c24, 6), 0, 5.2, 0.5));
  g.add(at(box(5.2, 0.14, 0.14, 0x5a3c24), 0, 8.6, 0.5));
  for (let i = 0; i < 5; i++) { const st = box(5.0 / 5, 5.0, 0.06, i % 2 ? sail : 0xe8e0c8); g.add(at(st, -2.0 + i * 1.0, 6.0, 0.55)); }
  return shadow(g);
}

export function makePier() {
  const g = new THREE.Group();
  g.add(at(box(3, 0.2, 9, 0x8a6a44), 0, 0.9, 0));
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) g.add(at(cyl(0.16, 0.18, 3, 0x4a3424, 5), s * 1.4, -0.4, -4 + i * 2.6));
  for (let i = 0; i < 9; i++) g.add(at(box(3.1, 0.06, 0.08, 0x5a4026), 0, 1.01, -4.2 + i * 1.05));
  return shadow(g);
}

function makeFort() {
  const g = new THREE.Group(), cols = [];
  // a ring of split basalt pillars with a gap toward the south
  for (let i = 0; i < 14; i++) {
    const a = (i / 16) * Math.PI * 2 + Math.PI * 0.62;
    const h = 3.2 + ((i * 7) % 5) * 0.5;
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, h, 5), mat(0x2a2628));
    p.position.set(Math.cos(a) * 12, h / 2 - 0.2, Math.sin(a) * 12); p.rotation.set(0.06 * Math.sin(i), i, 0.08 * Math.cos(i * 3)); g.add(p);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.0, 5), mat(0x2a2628)); tip.position.set(p.position.x, h - 0.2 + 0.45, p.position.z); tip.rotation.y = i; g.add(tip);
    cols.push({ x: Math.cos(a) * 12, z: Math.sin(a) * 12, r: 0.9 });
    if (i % 3 === 0) { const sk = new THREE.Mesh(new THREE.SphereGeometry(0.26, 6, 5), mat(0xd8cfb8)); sk.position.set(p.position.x * 1.02, h - 0.4, p.position.z * 1.02); g.add(sk); }
  }
  // braziers
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4, x = Math.cos(a) * 6.5, z = Math.sin(a) * 6.5;
    g.add(at(cyl(0.6, 0.3, 0.6, 0x2a2a2a, 8), x, 1.3, z));
    for (let k = 0; k < 3; k++) { const leg = cyl(0.05, 0.05, 1.3, 0x2a2a2a, 4); leg.rotation.z = 0.25; leg.rotation.y = k * 2.1; g.add(at(leg, x + Math.cos(k * 2.1) * 0.3, 0.6, z + Math.sin(k * 2.1) * 0.3)); }
    g.add(at(fire(1.2), x, 1.9, z));
    cols.push({ x, z, r: 0.6 });
  }
  // tattered banners of the Kindled
  for (const s of [-1, 1]) {
    const pole = cyl(0.08, 0.1, 6, 0x2e2622, 5); g.add(at(pole, s * 4, 3, 9));
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.6, 1, 4), new THREE.MeshLambertMaterial({ color: 0x6a1a12, side: THREE.DoubleSide }));
    const pa = cloth.geometry.attributes.position; for (let k = 0; k < pa.count; k++) if (pa.getY(k) < -1.2) pa.setX(k, pa.getX(k) * (0.6 + 0.4 * Math.sin(k * 3)));
    g.add(at(cloth, s * 4 + 0.7, 4.4, 9));
    cols.push({ x: s * 4, z: 9, r: 0.2 });
  }
  return { group: shadow(g), cols };
}

// an obsidian obelisk with burning runes and an ember crystal turning above it
function makeTotem() {
  const g = new THREE.Group();
  g.add(at(cyl(1.6, 1.9, 0.6, 0x1e1a1c, 6), 0, 0.3, 0));
  const ob = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.9, 5.2, 4), mat(0x151214, { emissive: 0x000000 }));
  ob.position.y = 3.2; ob.rotation.y = Math.PI / 4; g.add(ob);
  const runeM = new THREE.MeshBasicMaterial({ color: 0xff6a1a });
  for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) {
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.38, 0.05), runeM);
    const a = i * Math.PI / 2, rr = 0.83 - k * 0.1;
    r.position.set(Math.sin(a) * rr * 0.72, 1.4 + k * 1.05, Math.cos(a) * rr * 0.72); r.rotation.y = a; g.add(r);
  }
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), new THREE.MeshLambertMaterial({ color: 0xff7a2a, emissive: 0xff4a0a, emissiveIntensity: 0.9 }));
  crystal.scale.set(0.8, 1.4, 0.8); crystal.position.y = 7.0; g.add(crystal);
  const light = new THREE.PointLight(0xff5a1a, 2.5, 22, 1.6); light.position.y = 6.5; g.add(light);
  g.userData.crystal = crystal; g.userData.runeM = runeM; g.userData.light = light;
  return shadow(g);
}

// ---------------------------------------------------------------- the Ember Totem, a target that fights back by calling its guards
class Totem {
  constructor(game, f) {
    this.game = game; this.team = 'wyrm'; this.kind = 'totem'; this.name = `Ember Totem of ${f.name}`;
    this.cfg = { scale: 1.6, boss: true, heavy: true, static: true, xp: 120, gold: 60 };
    this.max = this.hp = 650; this.fort = f;
    this.x = f.x; this.z = f.z; this.face = 0; this.alive = true; this.state = 'idle'; this.kb = { x: 0, z: 0 };
    this.mesh = makeTotem(); this.mesh.position.set(f.x, heightAt(f.x, f.z), f.z); game.scene.add(this.mesh);
    addCollider({ t: 'c', x: f.x, z: f.z, r: 1.4 });
    this.flash = 0;
  }
  dist(o) { return Math.hypot(o.x - this.x, o.z - this.z); }
  tryMove() { return false; }
  hurt(dmg, from, heavy) {
    if (this.state === 'dead') return false;
    const g = this.game;
    dmg = Math.max(1, Math.round(dmg));
    this.hp -= dmg; this.flash = 0.15;
    g.fx.text(this.x, 5, this.z, String(dmg), '#ffffff', heavy ? 1.3 : 1);
    g.fx.burst(this.x, 3, this.z, 0xff7a2a, heavy ? 10 : 5);
    g.audio.play(heavy ? 'heavy' : 'clang');
    if (this.hp <= 0) { this.hp = 0; this.state = 'dead'; this.t = 1.2; g.shake(0.6); g.fx.ring(this.x, this.z, 8, 0xff7a2a); g.audio.play('roar'); g.onKill(this, from); }
    return true;
  }
  stagger() {}
  remove() { this.alive = false; this.game.scene.remove(this.mesh); }
  update(dt) {
    const u = this.mesh.userData, t = this.game.time;
    if (this.state === 'dead') {
      this.t -= dt; u.crystal.position.y -= dt * 4; u.crystal.scale.multiplyScalar(1 - dt * 2); u.light.intensity = Math.max(0, u.light.intensity - dt * 4);
      if (this.t <= 0) { this.alive = false; this.game.scene.remove(this.mesh); }
      return;
    }
    u.crystal.rotation.y += dt * 1.4; u.crystal.position.y = 7 + Math.sin(t * 2) * 0.3;
    this.flash = Math.max(0, this.flash - dt);
    u.runeM.color.setHex(this.flash > 0 ? 0xffffff : 0xff6a1a);
    u.light.intensity = 2.2 + Math.sin(t * 7) * 0.4;
  }
}

// ---------------------------------------------------------------- the Ashen Matriarch
function wingGeo(span, depth) {
  // a membrane between the arm and three finger bones, scalloped at the trailing edge
  const P = [[0, 0, 0], [span * 0.45, 0.6, -0.4], [span, 1.6, 0.6], [span * 0.82, 0.2, depth * 0.55], [span * 0.55, -0.2, depth * 0.8], [span * 0.25, -0.2, depth * 0.75], [0, -0.1, depth * 0.45]];
  const v = []; const tri = (a, b, c) => v.push(...P[a], ...P[b], ...P[c]);
  tri(0, 1, 6); tri(1, 5, 6); tri(1, 4, 5); tri(1, 2, 3); tri(1, 3, 4);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
  return { g, P };
}
export function makeMatriarch() {
  const root = new THREE.Group();
  const SC = 0x2b2a31, BELLY = 0x8a3c1e, HORN = 0xd8cbb0;
  const body = new THREE.Group(); root.add(body);
  const chest = new THREE.Mesh(new THREE.IcosahedronGeometry(2.3, 1), mat(SC)); chest.scale.set(1.15, 1.0, 1.35); chest.position.set(0, 3.6, 1.4); body.add(chest);
  const belly = new THREE.Mesh(new THREE.IcosahedronGeometry(2.1, 1), mat(BELLY)); belly.scale.set(1.0, 0.75, 1.5); belly.position.set(0, 3.0, 0); body.add(belly);
  const hips = new THREE.Mesh(new THREE.IcosahedronGeometry(1.9, 1), mat(SC)); hips.scale.set(1.05, 0.95, 1.3); hips.position.set(0, 3.3, -2.0); body.add(hips);
  for (let i = 0; i < 9; i++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.32, 1.3 - Math.abs(i - 3) * 0.1, 4), mat(0x1a181c)); sp.position.set(0, 5.4 - Math.abs(i - 3) * 0.12, 2.6 - i * 0.65); sp.rotation.x = -0.4; body.add(sp); }
  // legs: thigh, shin, three claws
  const legs = [];
  for (const [sx, sz] of [[-1, 1.6], [1, 1.6], [-1, -2.0], [1, -2.0]]) {
    const hip = new THREE.Group(); hip.position.set(sx * 1.7, 3.2, sz); body.add(hip);
    const th = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 2.2, 6), mat(SC)); th.position.set(0, -1.0, 0.2); th.rotation.x = 0.35; hip.add(th);
    const knee = new THREE.Group(); knee.position.set(0, -2.0, 0.6); hip.add(knee);
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 1.8, 6), mat(SC)); sh.position.set(0, -0.8, -0.25); sh.rotation.x = -0.35; knee.add(sh);
    for (let c = -1; c <= 1; c++) { const cl = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.7, 4), mat(HORN)); cl.position.set(c * 0.28, -1.65, 0.1); cl.rotation.x = Math.PI / 2 + 0.3; knee.add(cl); }
    legs.push({ hip, knee, ph: (sx > 0 ? 0 : Math.PI) + (sz > 0 ? 0 : Math.PI) });
  }
  // neck: a chain of plates the head pulls along
  // neck, head and tail live in world space (a sibling group) so they can trail and reach freely
  const free = new THREE.Group();
  const neck = [];
  for (let i = 0; i < 7; i++) { const n = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95 - i * 0.06, 0), mat(i % 2 ? SC : 0x34323a)); free.add(n); neck.push(n); const sp = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.7, 4), mat(0x1a181c)); sp.position.y = 0.8; n.add(sp); }
  // head
  const head = new THREE.Group(); free.add(head);
  const skull = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), mat(SC)); skull.scale.set(1.0, 0.75, 2.0); skull.position.z = 0.6; head.add(skull);
  const brow = box(1.7, 0.4, 1.2, 0x1e1c22); brow.position.set(0, 0.55, 0.2); head.add(brow);
  const jaw = new THREE.Group(); jaw.position.set(0, -0.35, -0.3); head.add(jaw);
  const jm = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), mat(0x24222a)); jm.scale.set(0.8, 0.35, 1.7); jm.position.z = 1.1; jaw.add(jm);
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 3), mat(0xf0e8d8)); tooth.position.set(s * (0.45 - i * 0.05), 0.15, 0.4 + i * 0.35); jaw.add(tooth); }
  const eyeM = new THREE.MeshBasicMaterial({ color: 0xffb040 });
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 4), eyeM); eye.position.set(s * 0.6, 0.32, 0.9); head.add(eye);
    for (let k = 0; k < 2; k++) { const horn = new THREE.Mesh(new THREE.ConeGeometry(0.22 - k * 0.06, 2.2 - k * 0.7, 5), mat(HORN)); horn.position.set(s * (0.55 + k * 0.3), 0.6 - k * 0.2, -0.7 - k * 0.2); horn.rotation.set(-1.05 + k * 0.2, 0, s * (0.3 + k * 0.3)); head.add(horn); }
  }
  const maw = new THREE.PointLight(0xff6a1a, 0, 14, 1.6); maw.position.set(0, -0.2, 1.8); head.add(maw);
  // wings
  const wings = [];
  for (const s of [-1, 1]) {
    const pivot = new THREE.Group(); pivot.position.set(s * 1.3, 5.0, 1.2); body.add(pivot);
    const { g, P } = wingGeo(9, 6);
    const mem = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x5a1e1a, side: THREE.DoubleSide, flatShading: true }));
    mem.scale.x = s; pivot.add(mem);
    const bone = (a, b) => { const A = new THREE.Vector3(...P[a]), B = new THREE.Vector3(...P[b]); A.x *= s; B.x *= s; const len = A.distanceTo(B); const m = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, len, 5), mat(0x1e1c22)); m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); pivot.add(m); };
    bone(0, 1); bone(1, 2); bone(1, 3); bone(1, 4); bone(1, 5);
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.6, 4), mat(HORN)); claw.position.set(s * 4.05, 0.9, -0.4); pivot.add(claw);
    wings.push({ pivot, s });
  }
  // tail segments (placed in world space by the update)
  const tail = [];
  for (let i = 0; i < 11; i++) { const r = 1.2 - i * 0.09; const t = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), mat(i % 2 ? SC : 0x34323a)); free.add(t); tail.push(t); if (i % 2 === 0) { const sp = new THREE.Mesh(new THREE.ConeGeometry(r * 0.3, r, 4), mat(0x1a181c)); sp.position.y = r * 0.9; t.add(sp); } }
  const blade = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.8, 4), mat(0x1a181c)); blade.rotation.x = -Math.PI / 2; tail[10].add(blade);
  shadow(free);
  root.userData = { body, legs, neck, head, jaw, wings, tail, maw, free };
  return shadow(root);
}

export class Matriarch {
  constructor(game, cx, cz) {
    this.game = game; this.team = 'wyrm'; this.kind = 'wyrm'; this.name = 'The Ashen Matriarch';
    this.cfg = { scale: 3, boss: true, hp: 4200 };
    this.max = this.hp = 4200;
    this.cx = cx; this.cz = cz;
    this.x = cx; this.z = cz - 8; this.face = 0; this.alive = true; this.state = 'intro'; this.t = 2.4; this.kb = { x: 0, z: 0 };
    this.lift = 0; this.trail = [];
    this.mesh = makeMatriarch(); game.scene.add(this.mesh); game.scene.add(this.mesh.userData.free);
    const tm = () => new THREE.MeshBasicMaterial({ color: 0xff3a1a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
    this.cone = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), tm()); this.cone.rotation.x = -Math.PI / 2; game.scene.add(this.cone);
    this.ring = new THREE.Mesh(new THREE.CircleGeometry(1, 32), tm()); this.ring.rotation.x = -Math.PI / 2; game.scene.add(this.ring);
    this.circles = [];
  }
  dist(o) { return Math.hypot(o.x - this.x, o.z - this.z); }
  tryMove() { return false; }
  get aloft() { return this.lift > 2.5; }
  hurt(dmg, from, heavy) {
    if (this.state === 'dead') return false;
    const g = this.game;
    if (this.aloft) { if (Math.random() < 0.3) g.fx.text(this.x, 6, this.z, 'Out of reach', '#cccccc', 0.8); return false; }
    const downed = this.state === 'downed';
    const gear = 0.3 + 0.14 * Math.min(5, g.S.stats.sword);
    dmg = Math.round(dmg * (downed ? 2 : 0.7) * gear);
    this.hp -= dmg;
    g.fx.text(this.x, 7, this.z, String(dmg), downed ? '#ffd24a' : '#ffffff', downed ? 1.4 : 1);
    g.fx.burst(this.x, 3.5, this.z, 0xff6a2a, 8);
    g.audio.play(heavy ? 'heavy' : 'hit');
    if (this.hp <= 0) { this.hp = 0; this.state = 'dead'; this.t = 4; this.hideTele(); g.audio.play('roar'); g.shake(1); g.onKill(this, from); }
    return true;
  }
  stagger() {}
  remove() { this.alive = false; const s = this.game.scene; s.remove(this.mesh); s.remove(this.mesh.userData.free); s.remove(this.cone); s.remove(this.ring); this.circles.forEach(c => s.remove(c.m)); }
  showCone(dir, len, width, op, color = 0xff3a1a) {
    const c = this.cone; c.visible = true; c.scale.set(width, len, 1);
    c.position.set(this.x + Math.sin(dir) * 2, heightAt(this.x, this.z) + 0.25, this.z + Math.cos(dir) * 2);
    c.rotation.set(-Math.PI / 2, 0, dir + Math.PI); c.material.color.setHex(color); c.material.opacity = op;
  }
  showRing(x, z, r, op) { const m = this.ring; m.visible = true; m.scale.set(r, r, 1); m.position.set(x, heightAt(x, z) + 0.3, z); m.material.opacity = op; }
  hideTele() { this.cone.visible = false; this.ring.visible = false; }
  inCone(p, dir, len, half) {
    const dx = p.x - this.x, dz = p.z - this.z, d = Math.hypot(dx, dz);
    return d < len && Math.abs(angDiff(Math.atan2(dx, dz), dir)) < half;
  }
  summon(n) {
    const g = this.game;
    for (let i = 0; i < n; i++) {
      const a = i * (Math.PI * 2 / n) + 0.4, x = this.cx + Math.cos(a) * (THRONE_R - 3), z = this.cz + Math.sin(a) * (THRONE_R - 3);
      const u = new Unit(g, i % 2 ? 'wyrmling' : 'ashknight', { team: 'wyrm', x, z });
      g.units.push(u);
    }
    g.ui.banner('The Matriarch calls her Kindled!');
  }
  update(dt) {
    const g = this.game, p = g.player, U = this.mesh.userData;
    const ground = heightAt(this.x, this.z);
    if (this.state === 'dead') {
      this.t -= dt; this.lift = Math.max(-1.5, this.lift - dt * 2);
      this.mesh.rotation.z = Math.min(1.2, this.mesh.rotation.z + dt * 0.6);
      U.wings.forEach(w => { w.pivot.rotation.z = w.s * -0.2; });
      this.pose(dt, ground);
      if (this.t <= 0) this.remove();
      return;
    }
    const phase2 = this.hp < this.max / 2;
    if (phase2 && !this.called1) { this.called1 = true; this.summon(4); }
    if (this.hp < this.max * 0.2 && !this.called2) { this.called2 = true; this.summon(4); }
    const toP = Math.atan2(p.x - this.x, p.z - this.z);
    const turn = (goal, rate) => { this.face += Math.max(-rate * dt, Math.min(rate * dt, angDiff(goal, this.face))); };
    const sp = phase2 ? 1.25 : 1;
    this.t -= dt * sp;
    switch (this.state) {
      case 'intro':
        turn(toP, 2); U.jaw.rotation.x = 0.6; U.maw.intensity = 4;
        if (this.t <= 0) { this.state = 'stalk'; this.t = 2; U.jaw.rotation.x = 0.05; U.maw.intensity = 0; }
        break;
      case 'stalk': {
        turn(toP, 1.6);
        const d = this.dist(p);
        if (d > 7) this.step(this.face, 5.2 * sp, dt);
        if (this.t <= 0 || d < 8) {
          const behind = Math.abs(angDiff(toP, this.face)) > 2.0;
          const r = Math.random();
          if (behind && d < 11) { this.state = 'aimTail'; this.t = 0.9; }
          else if (d < 9 && r < 0.55) { this.state = 'aimClaw'; this.t = 0.8; this.aim = toP; }
          else if (r < 0.75 || d > 14) { this.state = 'aimBreath'; this.t = 1.0; this.aim = toP - 0.6; }
          else { this.state = 'rise'; this.t = 1.1; g.audio.play('roar'); }
        }
        break;
      }
      case 'aimClaw':
        this.showCone(this.aim, 10, 8, 0.15 + (0.8 - this.t) * 0.6);
        if (this.t <= 0) { this.hideTele(); this.state = 'claw'; this.t = 0.35; this.hit = false; g.audio.play('heavy'); }
        break;
      case 'claw':
        this.step(this.aim, 9, dt);
        if (!this.hit && this.inCone(p, this.aim, 10.5, 0.75)) { this.hit = true; p.hurt(34, this, true); }
        if (this.t <= 0) { this.state = 'stalk'; this.t = 1.0 + Math.random(); }
        break;
      case 'aimTail':
        this.showRing(this.x, this.z, 9.5, 0.12 + (0.9 - this.t) * 0.5);
        if (this.t <= 0) { this.hideTele(); this.state = 'tail'; this.t = 0.6; this.hit = false; this.spinFrom = this.face; g.audio.play('heavy'); g.shake(0.3); }
        break;
      case 'tail':
        this.face = this.spinFrom + (1 - this.t / 0.6) * Math.PI * 2;
        if (!this.hit && this.dist(p) < 10 && p.state !== 'roll') { this.hit = true; p.hurt(28, this, true); }
        if (this.t <= 0) { this.face = this.spinFrom; this.state = 'stalk'; this.t = 1.2; }
        break;
      case 'aimBreath':
        turn(this.aim, 1);
        this.showCone(this.aim, 22, 9, 0.12 + (1 - this.t) * 0.4);
        U.jaw.rotation.x = 0.25; U.maw.intensity = 2 + (1 - this.t) * 4;
        if (this.t <= 0) { this.state = 'breath'; this.t = 2.0; g.audio.play('fire'); this.burnT = 0; }
        break;
      case 'breath': {
        // the stream sweeps across, so roll through it or get behind her
        this.aim += dt * 0.6 * sp; this.face = this.aim;
        this.showCone(this.aim, 22, 9, 0.5, 0xffa040);
        U.jaw.rotation.x = 0.6; U.maw.intensity = 6;
        for (let k = 0; k < 2; k++) { const r = 3 + Math.random() * 18; g.fx.burst(this.x + Math.sin(this.aim) * r, 1.5 + this.lift, this.z + Math.cos(this.aim) * r, Math.random() < 0.5 ? 0xff6a1a : 0xffc04a, 2); }
        this.burnT -= dt;
        if (this.burnT <= 0 && this.inCone(p, this.aim, 22, 0.32) && p.state !== 'roll') { this.burnT = 0.3; p.hurt(phase2 ? 14 : 11, null); }
        if (this.t <= 0) { this.hideTele(); this.state = 'stalk'; this.t = 1.4; U.jaw.rotation.x = 0.05; U.maw.intensity = 0; }
        break;
      }
      case 'rise':
        this.lift += dt * 9;
        if (this.t <= 0) { this.state = 'circle'; this.t = 2.6; this.orb = Math.atan2(this.x - this.cx, this.z - this.cz); this.rain(phase2 ? 9 : 5); }
        break;
      case 'circle':
        this.lift = Math.min(12, this.lift + dt * 4);
        this.orb += dt * 0.9;
        this.x += (this.cx + Math.sin(this.orb) * 14 - this.x) * dt * 2; this.z += (this.cz + Math.cos(this.orb) * 14 - this.z) * dt * 2;
        turn(this.orb + Math.PI / 2, 3);
        if (this.t <= 0) { this.state = 'aimDive'; this.t = 1.4; this.target = { x: p.x, z: p.z }; }
        break;
      case 'aimDive':
        this.target.x += (p.x - this.target.x) * dt * 1.5; this.target.z += (p.z - this.target.z) * dt * 1.5;
        this.showRing(this.target.x, this.target.z, 6.5, 0.15 + (1.4 - this.t) * 0.4);
        turn(Math.atan2(this.target.x - this.x, this.target.z - this.z), 3);
        if (this.t <= 0) { this.state = 'dive'; this.t = 0.4; this.from = { x: this.x, z: this.z, l: this.lift }; }
        break;
      case 'dive': {
        const k = 1 - this.t / 0.4;
        this.x = this.from.x + (this.target.x - this.from.x) * k; this.z = this.from.z + (this.target.z - this.from.z) * k; this.lift = this.from.l * (1 - k);
        if (this.t <= 0) {
          this.hideTele(); this.lift = 0;
          g.shake(0.9); g.fx.ring(this.x, this.z, 7, 0xff7a3a); g.audio.play('heavy');
          if (this.dist(p) < 6.8 && p.state !== 'roll') p.hurt(46, this, true);
          this.state = 'downed'; this.t = phase2 ? 2.2 : 2.8;
          g.ui.hint('She has crashed down! Strike now!', 2);
        }
        break;
      }
      case 'downed':
        this.mesh.rotation.z = Math.sin(g.time * 9) * 0.03;
        if (this.t <= 0) { this.mesh.rotation.z = 0; this.state = 'stalk'; this.t = 1.0; }
        break;
    }
    // ember rain landing
    for (const c of this.circles.slice()) {
      c.t -= dt; c.m.material.opacity = Math.min(0.7, c.m.material.opacity + dt * 0.6);
      if (c.t <= 0) {
        g.fx.burst(c.x, 1, c.z, 0xff6a1a, 10); g.fx.ring(c.x, c.z, 2.6, 0xffa040);
        if (Math.hypot(p.x - c.x, p.z - c.z) < 2.8 && p.state !== 'roll') p.hurt(26, null, true);
        g.scene.remove(c.m); this.circles.splice(this.circles.indexOf(c), 1);
      }
    }
    // keep her inside the caldera
    const dc = Math.hypot(this.x - this.cx, this.z - this.cz);
    if (dc > THRONE_R - 2 && !this.aloft) { const a = Math.atan2(this.x - this.cx, this.z - this.cz); this.x = this.cx + Math.sin(a) * (THRONE_R - 2); this.z = this.cz + Math.cos(a) * (THRONE_R - 2); }
    this.pose(dt, heightAt(this.x, this.z));
  }
  step(dir, speed, dt) { this.x += Math.sin(dir) * speed * dt; this.z += Math.cos(dir) * speed * dt; this.walk = (this.walk || 0) + speed * dt; }
  rain(n) {
    const g = this.game, p = g.player;
    for (let i = 0; i < n; i++) {
      const x = i === 0 ? p.x : this.cx + (Math.random() - 0.5) * THRONE_R * 1.6, z = i === 0 ? p.z : this.cz + (Math.random() - 0.5) * THRONE_R * 1.6;
      const m = new THREE.Mesh(new THREE.CircleGeometry(2.6, 20), new THREE.MeshBasicMaterial({ color: 0xff5a1a, transparent: true, opacity: 0, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.set(x, heightAt(x, z) + 0.3, z); g.scene.add(m);
      this.circles.push({ m, x, z, t: 1.6 + i * 0.15 });
    }
  }
  // place the body, legs, neck, head, wings and tail
  pose(dt, ground) {
    const U = this.mesh.userData, t = this.game.time;
    const flying = this.lift > 0.5;
    this.mesh.position.set(this.x, ground + this.lift, this.z);
    this.mesh.rotation.y = this.face;
    U.body.position.y = flying ? Math.sin(t * 6) * 0.4 : Math.sin(t * 1.5) * 0.08;
    const w = this.walk || 0;
    U.legs.forEach(l => {
      const s = Math.sin(w * 0.55 + l.ph);
      l.hip.rotation.x = flying ? 0.9 : s * 0.35; l.knee.rotation.x = flying ? -1.2 : Math.max(0, -s) * 0.6;
    });
    const flapRate = flying ? 7 : this.state === 'rise' ? 10 : 1.2, flapAmp = flying ? 0.8 : this.state === 'intro' ? 0.5 : 0.12;
    U.wings.forEach(wg => { wg.pivot.rotation.z = wg.s * (Math.sin(t * flapRate) * flapAmp + (flying ? 0.1 : -0.55)); wg.pivot.rotation.y = wg.s * (flying ? 0 : 0.9); });
    // head reaches toward where she is looking; the neck curves to meet it
    const cy = Math.cos(this.face), sy = Math.sin(this.face);
    const toW = (lx, ly, lz) => new THREE.Vector3(this.x + lx * cy + lz * sy, ground + this.lift + ly, this.z - lx * sy + lz * cy);
    const low = this.state === 'breath' || this.state === 'aimBreath' ? -1.2 : this.state === 'downed' ? -3 : 0;
    const headL = toW(Math.sin(t * 0.9) * 0.4, 7.2 + low + U.body.position.y, 6.2 + (this.state === 'claw' ? 1 : 0));
    const base = toW(0, 4.6 + U.body.position.y, 2.8);
    U.head.position.copy(headL);
    U.head.rotation.set(low < 0 ? 0.35 : -0.1, this.face, 0);
    U.neck.forEach((n, i) => {
      const k = (i + 1) / (U.neck.length + 1);
      n.position.lerpVectors(base, headL, k); n.position.y += Math.sin(k * Math.PI) * 1.2;
    });
    // tail trails behind along her path
    const root = toW(0, 3.2 + U.body.position.y, -3.6);
    this.trail.unshift(root.clone()); if (this.trail.length > 90) this.trail.pop();
    U.tail.forEach((s, i) => {
      const back = toW(Math.sin(t * 1.6 + i * 0.5) * 0.25 * i, 3.0 - i * 0.22, -3.6 - i * 1.15);
      const q = this.trail[Math.min(this.trail.length - 1, (i + 1) * 3)] || back;
      s.position.lerpVectors(back, q, 0.35);
      s.position.y = Math.max(s.position.y, heightAt(s.position.x, s.position.z) + 0.4);
    });
  }
}

// ---------------------------------------------------------------- the isle itself: ships, forts, weather
const FORT_GUARD = {
  frostgate: [['frosttroll', 2], ['icewraith', 4], ['kindarcher', 2]],
  ashmoor: [['ashknight', 3], ['wyrmling', 4], ['kindarcher', 2]],
  blackspire: [['ashknight', 3], ['frosttroll', 1], ['icewraith', 3], ['kindarcher', 2]]
};
const SPAWN_R = 70, DESPAWN_R = 100;

export class Skarrow {
  constructor(game) {
    this.game = game;
    this.forts = SK_FORTS.map(f => ({ ...f }));
    this.props = [];
    for (const f of this.forts) {
      const built = makeFort();
      built.group.position.set(f.x, heightAt(f.x, f.z), f.z);
      game.scene.add(built.group);
      for (const c of built.cols) addCollider({ t: 'c', x: f.x + c.x, z: f.z + c.z, r: c.r });
      f.fires = []; built.group.traverse(o => { if (o.userData.fire) f.fires.push(o); });
    }
    this.landing = this.dock(SK_LANDING.x, SK_LANDING.z, 0);   // the shore lies south of the landing
    this.ships = [];
    this.snow = this.makeSnow();
  }
  get st() { const S = this.game.S; return (S.isle = S.isle || { broken: {} }); }

  // walk from (x, z) in direction dir until the water: the pier goes there, the ship beyond it
  dock(x, z, dir) {
    let lx = x, lz = z;
    for (let r = 0; r < 80; r += 1) {
      const px = x + Math.sin(dir) * r, pz = z + Math.cos(dir) * r;
      if (heightAt(px, pz) < 0.3) return { land: { x: lx, z: lz }, pier: { x: px + Math.sin(dir) * 3, z: pz + Math.cos(dir) * 3 }, ship: { x: px + Math.sin(dir) * 11, z: pz + Math.cos(dir) * 11 }, dir };
      if (walkable(px, pz)) { lx = px; lz = pz; }
    }
    return { land: { x, z }, pier: { x, z }, ship: { x, z }, dir };
  }
  // Hallowmere's harbour: your northernmost land
  harbourSite() {
    const mine = this.game.conquest.owned('player').map(id => siteById[id]);
    return mine.sort((a, b) => a.z - b.z)[0] || siteById.brackwater;
  }
  setupShips() {
    if (this.ships.length) return;
    const g = this.game;
    const hs = this.harbourSite();
    this.home = this.dock(hs.x, hs.z, Math.PI);
    this.home.name = hs.name;
    for (const d of [this.home, this.landing]) {
      const pier = makePier(); pier.position.set(d.pier.x, 0, d.pier.z); pier.rotation.y = d.dir; g.scene.add(pier);
      const ship = makeLongship(g.playerColor(), 0xd6aa4a); ship.position.set(d.ship.x, -0.2, d.ship.z); ship.rotation.y = d.dir + Math.PI / 2; g.scene.add(ship);
      this.ships.push(ship); this.props.push(pier);
    }
    g.addInteract({ id: 'sail-north', unit: { x: this.home.land.x, z: this.home.land.z, alive: true }, label: 'Sail to Skarrow', use: () => this.sail(true) });
    g.addInteract({ id: 'sail-home', unit: { x: this.landing.land.x, z: this.landing.land.z, alive: true }, label: 'Sail home', use: () => this.sail(false) });
  }
  sail(north) {
    const g = this.game;
    const busy = g.units.some(u => u.alive && u.state !== 'dead' && g.hostile(g.player, u) && u.dist(g.player) < 18);
    if (busy) { g.ui.toast('Not with enemies at your back.'); return; }
    g.ui.caption([north ? 'Three days north, through sleet and falling ash...' : 'Home across the strait...']).then(() => {
      const d = north ? this.landing : this.home;
      g.placePlayer(d.land.x - Math.sin(d.dir) * 4, d.land.z - Math.cos(d.dir) * 4);
      if (north) { g.S.flags.onIsle = true; if (g.S.quest === 'voyage') g.story.begin('isle'); else g.ui.banner('Skarrow'); }
      else { g.S.flags.onIsle = false; g.ui.banner('Hallowmere'); }
      g.ui.dirty = true;
      g.save();
    });
  }
  broken() { return this.forts.filter(f => this.st.broken[f.id]).length; }
  leaveRuin(f) {
    // a broken fort becomes a camp: rest there
    const g = this.game;
    g.addInteract({ id: 'camp-' + f.id, unit: { x: f.x + 2, z: f.z + 4, alive: true }, label: 'Rest', use: () => { g.musterAction(null, 'rest'); g.ui.toast('You rest by the cold fire.'); } });
  }
  spawnFort(f) {
    const g = this.game;
    f.live = [];
    if (!this.st.broken[f.id]) {
      f.totem = new Totem(g, f); g.units.push(f.totem); f.live.push(f.totem);
    }
    if (this.st.broken[f.id]) return;
    let i = 0;
    for (const [kind, n] of FORT_GUARD[f.id]) for (let k = 0; k < n; k++, i++) {
      const a = (i / 10) * Math.PI * 2, r = 4 + (i % 3) * 2.5;
      const u = new Unit(g, kind, { team: 'wyrm', x: f.x + Math.cos(a) * r, z: f.z + Math.sin(a) * r, home: { x: f.x, z: f.z, r: 11 } });
      g.units.push(u); f.live.push(u);
    }
    if (f.id === 'blackspire') {
      const h = new Unit(g, 'ashknight', { team: 'wyrm', x: f.x, z: f.z + 4, home: { x: f.x, z: f.z, r: 9 }, name: 'The Ash Herald', cfg: { hp: 520, dmg: 22, scale: 1.45, boss: true, combo: 3, xp: 200, gold: 90 } });
      g.units.push(h); f.live.push(h); g.ui.bossBar(h);
    }
  }
  despawnFort(f) {
    // don't leave a fort leader's health bar on screen after riding away
    const g = this.game; if (g.ui.boss && f.live.includes(g.ui.boss)) g.ui.bossBar(null);
    f.live.forEach(u => { if (u.alive) u.remove(); });
    this.game.units = this.game.units.filter(u => u.alive);
    f.live = null; f.totem = null;
  }
  onKill(u) {
    if (u.kind !== 'totem') return;
    const g = this.game, f = u.fort;
    this.st.broken[f.id] = true;
    g.ui.banner(`The totem of ${f.name} is broken`);
    g.chron(`Broke the Ember Totem of ${f.name} on Skarrow.`);
    f.fires.forEach(o => { o.visible = false; });
    g.save();
  }
  update(dt) {
    const g = this.game, p = g.player;
    if (!p) return;
    const t = g.time;
    for (const f of this.forts) {
      for (const o of f.fires) o.scale.set(1 + Math.sin(t * 13 + f.x) * 0.15, 1 + Math.sin(t * 9 + f.z) * 0.25, 1);
      if (this.st.broken[f.id] && f.fires[0] && f.fires[0].visible) { f.fires.forEach(o => { o.visible = false; }); }
      if (this.st.broken[f.id] && !f.camp) { f.camp = true; this.leaveRuin(f); }
      if (g.S.act < 6) continue;
      const d = Math.hypot(p.x - f.x, p.z - f.z);
      if (d < SPAWN_R && !f.live && !this.st.broken[f.id]) this.spawnFort(f);
      else if (f.live && d > DESPAWN_R) this.despawnFort(f);
    }
    for (const s of this.ships) s.rotation.z = Math.sin(t * 0.8 + s.position.x) * 0.03;
    this.updateSnow(dt, p);
  }
  makeSnow() {
    const N = 1400, pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 70; pos[i * 3 + 1] = Math.random() * 30; pos[i * 3 + 2] = (Math.random() - 0.5) * 70; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const cv = document.createElement('canvas'); cv.width = cv.height = 32; const cx = cv.getContext('2d');
    const gr = cx.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 32, 32);
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.28, map: new THREE.CanvasTexture(cv), transparent: true, opacity: 0.9, depthWrite: false }));
    pts.visible = false; pts.frustumCulled = false; this.game.scene.add(pts);
    return pts;
  }
  updateSnow(dt, p) {
    const on = p.z < -330;
    this.snow.visible = on;
    if (!on) return;
    const a = this.snow.geometry.attributes.position, t = this.game.time;
    for (let i = 0; i < a.count; i++) {
      let y = a.getY(i) - dt * (2.2 + (i % 5) * 0.3);
      if (y < 0) y += 30;
      a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(t + i) * dt * 0.4);
    }
    a.needsUpdate = true;
    const near = Math.hypot(p.x - SK_THRONE.x, p.z - SK_THRONE.z) < 50;
    this.snow.material.color.setHex(near ? 0x6a5a56 : 0xffffff);   // ash falls instead of snow by the mountain
    this.snow.position.set(p.x, heightAt(p.x, p.z) - 4, p.z);
  }
}
