// Oathbound — what you build around your holdings: markets, barracks, archer
// towers, gatehouses and the stone works that turn a keep into a castle.
// Every building is code-built and sits on the ground outside (or on) the walls.
import * as THREE from 'three';
import { mat } from './models.js';

export const BUILDINGS = {
  market:   { name: 'Market', icon: '⚖', max: 2, cost: [120, 260], desc: ['+45% tithe from this land', '+90% tithe from this land'] },
  barracks: { name: 'Barracks', icon: '⚔', max: 2, cost: [150, 320], desc: ['Recruit archers here · +1 man in your company · garrison grows faster', 'Recruit knights here · +1 more man in your company'] },
  towers:   { name: 'Archer towers', icon: '🏹', max: 2, cost: [140, 300], desc: ['Two towers shoot at anyone who attacks this land', 'Four towers'] },
  gate:     { name: 'Gatehouse', icon: '⛫', max: 1, cost: [200], desc: ['Stone gate towers · sieges go much harder for the attacker'] },
  castle:   { name: 'Raise a castle', icon: '♜', max: 1, cost: [550], keepOnly: true, needsFort: 2, desc: ['Stone towers and a great keep · bigger garrison · a smithy and armoury'] }
};
export const bl = (t, k) => (t && t.b && t.b[k]) || 0;

const box = (w, h, d, c) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c));
const cyl = (rt, rb, h, c, s = 8) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, s), mat(c));
const at = (m, x, y, z, ry = 0) => { m.position.set(x, y, z); m.rotation.y = ry; return m; };

const TIMBER = 0x4a3424, PLASTER = 0xe6dcc4, STONE = 0xb4ad9f, STONE_D = 0x8f897c, THATCH = 0x9a7a44, SLATE = 0x4e4a52, SHINGLE = 0x6b3e2a;

// a gabled roof: a three-sided prism lying along x, eaves at y = 0, ridge at y = h
function gable(len, w, h, c) {
  const r = w / Math.sqrt(3);
  const g = new THREE.CylinderGeometry(r, r, len, 3, 1);
  g.rotateZ(Math.PI / 2); g.rotateX(-Math.PI / 2);
  g.scale(1, h / (1.5 * r), 1); g.translate(0, h / 3, 0);
  return new THREE.Mesh(g, mat(c));
}

// timber framing on a plastered wall face (local: wall spans x, faces +z)
function framing(g, w, h, d) {
  const beams = Math.max(2, Math.round(w / 1.4));
  for (let i = 0; i <= beams; i++) {
    const x = -w / 2 + (i / beams) * w;
    for (const s of [-1, 1]) g.add(at(box(0.16, h, 0.08, TIMBER), x, h / 2, s * (d / 2 + 0.02)));
  }
  for (const s of [-1, 1]) {
    g.add(at(box(w + 0.1, 0.16, 0.1, TIMBER), 0, h - 0.08, s * (d / 2 + 0.03)));
    g.add(at(box(w + 0.1, 0.16, 0.1, TIMBER), 0, h * 0.5, s * (d / 2 + 0.03)));
    g.add(at(box(0.1, h, d + 0.1, TIMBER), s * (w / 2 + 0.02), h / 2, 0));
  }
  // diagonal braces on the front
  for (let i = 0; i < beams; i += 2) {
    const x = -w / 2 + ((i + 0.5) / beams) * w, br = box(0.12, h * 0.55, 0.06, TIMBER);
    at(br, x, h * 0.25 + 0.2, d / 2 + 0.04); br.rotation.z = 0.6; g.add(br);
  }
}

function barrel(c = 0x7a5232) {
  const g = new THREE.Group();
  g.add(at(cyl(0.32, 0.28, 0.8, c, 10), 0, 0.4, 0));
  for (const y of [0.15, 0.65]) g.add(at(cyl(0.335, 0.335, 0.06, 0x3a3a3a, 10), 0, y, 0));
  return g;
}
function crate(s = 0.6) {
  const g = new THREE.Group();
  g.add(at(box(s, s, s, 0x9a7448), 0, s / 2, 0));
  for (const z of [-1, 1]) { const b = box(s * 1.05, 0.08, 0.04, 0x5a4026); b.rotation.z = 0.78; g.add(at(b, 0, s / 2, z * s / 2)); }
  return g;
}

function stall(cloth) {
  const g = new THREE.Group();
  for (const [x, z] of [[-1.1, -0.6], [1.1, -0.6], [-1.1, 0.6], [1.1, 0.6]]) g.add(at(cyl(0.06, 0.07, 2.2, TIMBER, 5), x, 1.1, z));
  g.add(at(box(2.3, 0.12, 1.1, 0x8a6a44), 0, 0.95, 0.15));
  g.add(at(box(2.3, 0.9, 0.08, 0x6e5236), 0, 0.45, 0.68));
  // striped awning, tilted toward the street
  for (let i = 0; i < 6; i++) {
    const s = box(0.42, 0.05, 1.6, i % 2 ? 0xf0e6d0 : cloth);
    s.rotation.x = -0.32; g.add(at(s, -1.05 + i * 0.42, 2.3, 0.15));
  }
  // goods on the counter
  const goods = [0xd0452a, 0xe0b040, 0x6a9a3a, 0x8a5a9a];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), mat(goods[i % 4]));
    g.add(at(m, -0.85 + i * 0.34, 1.1, 0.25 + (i % 2) * 0.2));
  }
  g.add(at(barrel(), 1.5, 0, -0.4));
  g.add(at(crate(0.55), -1.6, 0, 0.2, 0.4));
  return g;
}

export function makeMarket(level) {
  const g = new THREE.Group();
  g.add(at(stall(0xb03a2a), -2.6, 0, 0, 0.15));
  g.add(at(stall(0x2f6a8a), 0.4, 0, -0.8, -0.1));
  g.add(at(stall(0xc08a20), 3.3, 0, 0.2, -0.3));
  // a cart of hay
  const cart = new THREE.Group();
  cart.add(at(box(1.6, 0.5, 1.0, 0x7a5a36), 0, 0.75, 0));
  cart.add(at(box(1.4, 0.6, 0.9, THATCH), 0, 1.2, 0));
  for (const s of [-1, 1]) { const w = cyl(0.45, 0.45, 0.1, 0x4a3424, 10); w.rotation.x = Math.PI / 2; cart.add(at(w, 0, 0.45, s * 0.58)); }
  const shaft = box(1.4, 0.08, 0.08, TIMBER); cart.add(at(shaft, -1.4, 0.6, 0.3));
  g.add(at(cart, 1.2, 0, 2.6, 0.6));
  if (level >= 2) {
    // a timber guildhall and a well in the square
    const hall = new THREE.Group();
    hall.add(at(box(5.6, 0.5, 3.6, STONE_D), 0, 0.25, 0));
    hall.add(at(box(5.4, 2.6, 3.4, PLASTER), 0, 1.8, 0));
    const fr = new THREE.Group(); framing(fr, 5.4, 2.6, 3.4); fr.position.y = 0.5; hall.add(fr);
    hall.add(at(box(5.8, 2.0, 3.8, PLASTER), 0, 4.1, 0));
    const fr2 = new THREE.Group(); framing(fr2, 5.8, 2.0, 3.8); fr2.position.y = 3.1; hall.add(fr2);
    const roof = gable(6.4, 4.4, 2.2, SHINGLE); hall.add(at(roof, 0, 5.1, 0));
    hall.add(at(box(0.9, 1.6, 0.1, 0x3a2618), 0, 1.3, 1.74));
    for (const x of [-1.8, 1.8]) hall.add(at(box(0.7, 0.8, 0.1, 0x2a3440), x, 2.2, 1.74));
    hall.add(at(box(0.5, 1.4, 0.5, STONE_D), 2.2, 6.6, -0.6));
    g.add(at(hall, 0, 0, -5.2));
    const well = new THREE.Group();
    well.add(at(cyl(0.8, 0.85, 0.8, STONE, 10), 0, 0.4, 0));
    for (const s of [-1, 1]) well.add(at(box(0.12, 1.6, 0.12, TIMBER), s * 0.7, 1.3, 0));
    well.add(at(gable(1.8, 1.0, 0.5, SHINGLE), 0, 2.05, 0));
    g.add(at(well, -4.6, 0, 2.8));
  }
  return g;
}

function dummy() {
  const g = new THREE.Group();
  g.add(at(cyl(0.07, 0.08, 1.9, TIMBER, 5), 0, 0.95, 0));
  g.add(at(box(1.1, 0.08, 0.08, TIMBER), 0, 1.4, 0));
  g.add(at(cyl(0.3, 0.34, 0.8, 0xc8a85a, 7), 0, 1.25, 0));
  g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.24, 7, 5), mat(0xc8a85a)), 0, 1.85, 0));
  return g;
}

export function makeBarracks(level) {
  const g = new THREE.Group();
  const W = 7.5, D = 3.8, H = 2.6;
  g.add(at(box(W + 0.4, 0.5, D + 0.4, STONE_D), 0, 0.25, 0));
  g.add(at(box(W, H, D, PLASTER), 0, 0.5 + H / 2, 0));
  const fr = new THREE.Group(); framing(fr, W, H, D); fr.position.y = 0.5; g.add(fr);
  g.add(at(gable(W + 0.8, D + 1.0, 2.0, SLATE), 0, 0.5 + H, 0));
  g.add(at(box(1.1, 1.8, 0.1, 0x3a2618), 0, 1.4, D / 2 + 0.06));
  for (const x of [-2.4, 2.4]) g.add(at(box(0.8, 0.7, 0.1, 0x2a3440), x, 2.0, D / 2 + 0.06));
  g.add(at(box(0.6, 1.6, 0.6, STONE_D), -W / 2 + 0.8, 0.5 + H + 1.6, -0.6));
  // weapon rack with spears and shields by the door
  const rack = new THREE.Group();
  rack.add(at(box(2.0, 0.1, 0.3, TIMBER), 0, 0.5, 0)); rack.add(at(box(2.0, 0.1, 0.3, TIMBER), 0, 1.5, 0));
  for (let i = 0; i < 5; i++) { const s = cyl(0.03, 0.03, 2.6, 0x8a6a42, 4); s.rotation.z = 0.12; rack.add(at(s, -0.8 + i * 0.4, 1.3, 0)); rack.add(at(new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.25, 4), mat(0xc8d0d8)), -0.8 + i * 0.4 + 0.16, 2.6, 0)); }
  for (const x of [-0.6, 0.6]) { const sh = cyl(0.42, 0.42, 0.08, 0x2446a6, 10); sh.rotation.x = Math.PI / 2; rack.add(at(sh, x, 0.9, 0.22)); }
  g.add(at(rack, 2.4, 0, D / 2 + 1.0));
  // the training yard
  g.add(at(dummy(), -1.8, 0, D / 2 + 3.0));
  g.add(at(dummy(), 0.4, 0, D / 2 + 3.4));
  for (let i = 0; i < 7; i++) g.add(at(cyl(0.07, 0.08, 1.0, TIMBER, 5), -3.6 + i * 1.2, 0.5, D / 2 + 5.0));
  g.add(at(box(7.4, 0.08, 0.08, TIMBER), -0.0, 0.85, D / 2 + 5.0));
  if (level >= 2) {
    // a stable wing and archery butts
    const st = new THREE.Group();
    st.add(at(box(3.4, 2.0, 3.2, 0x7a5a3a), 0, 1.0, 0));
    st.add(at(gable(3.8, 3.8, 1.4, THATCH), 0, 2.0, 0));
    for (let i = 0; i < 3; i++) st.add(at(box(0.9, 1.2, 0.08, 0x3a2618), -1.1 + i * 1.1, 0.6, 1.62));
    g.add(at(st, W / 2 + 2.4, 0, -0.2));
    for (let i = 0; i < 2; i++) {
      const butt = new THREE.Group();
      butt.add(at(cyl(0.7, 0.7, 0.5, THATCH, 12), 0, 1.1, 0)); butt.children[0].rotation.x = Math.PI / 2;
      for (const [r, c] of [[0.55, 0xf0e8d0], [0.38, 0xb03a2a], [0.2, 0xf0e8d0], [0.08, 0xe0b040]]) { const d = cyl(r, r, 0.02, c, 14); d.rotation.x = Math.PI / 2; butt.add(at(d, 0, 1.1, 0.27)); }
      butt.add(at(box(0.08, 1.2, 0.08, TIMBER), -0.4, 0.6, -0.3)); butt.add(at(box(0.08, 1.2, 0.08, TIMBER), 0.4, 0.6, -0.3));
      g.add(at(butt, -W / 2 - 1.8 - i * 1.8, 0, D / 2 + 2.0, 0.3));
    }
  }
  return g;
}

// an archer tower: stone footing, timber shaft, a crenellated fighting platform
export function makeArcherTower(color) {
  const g = new THREE.Group();
  g.add(at(cyl(1.7, 1.9, 1.4, STONE, 8), 0, 0.7, 0));
  g.add(at(box(2.4, 5.2, 2.4, 0x7a5a3a), 0, 4.0, 0));
  for (const [x, z] of [[-1.2, -1.2], [1.2, -1.2], [-1.2, 1.2], [1.2, 1.2]]) g.add(at(box(0.22, 5.4, 0.22, TIMBER), x, 4.0, z));
  for (const y of [2.6, 4.6]) for (const r of [0, Math.PI / 2]) { const b = box(3.1, 0.14, 0.14, TIMBER); b.rotation.z = 0.9; const h = new THREE.Group(); h.add(b); h.rotation.y = r; g.add(at(h, 0, y, 0)); }
  g.add(at(box(3.4, 0.3, 3.4, TIMBER), 0, 6.75, 0));
  for (let i = 0; i < 12; i++) {
    const side = Math.floor(i / 3), k = (i % 3) - 1;
    const m = box(0.55, 0.7, 0.2, 0x8a6a44);
    const ang = side * Math.PI / 2;
    m.position.set(Math.sin(ang) * 1.6 + Math.cos(ang) * k * 1.1, 7.25, Math.cos(ang) * 1.6 - Math.sin(ang) * k * 1.1);
    m.rotation.y = ang; g.add(m);
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.5, 2.2, 4), mat(SHINGLE)); roof.rotation.y = Math.PI / 4; g.add(at(roof, 0, 9.3, 0));
  for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) g.add(at(box(0.14, 1.6, 0.14, TIMBER), x, 7.6, z));
  const pen = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6), new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }));
  g.add(at(pen, 0, 10.2, 0.4)); g.add(at(cyl(0.04, 0.04, 1.4, TIMBER, 4), 0, 10.2, 0));
  g.userData.pennant = pen;
  return g;
}

export function drum(r, h) {
  const g = new THREE.Group();
  g.add(at(cyl(r, r * 1.1, h, STONE, 10), 0, h / 2, 0));
  g.add(at(cyl(r * 1.12, r * 1.12, 0.4, STONE_D, 10), 0, h + 0.2, 0));
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; if (i % 2) continue; g.add(at(box(0.5, 0.6, 0.4, STONE), Math.cos(a) * r * 1.05, h + 0.7, Math.sin(a) * r * 1.05, -a)); }
  for (let i = 0; i < 3; i++) { const a = i * 2.1; g.add(at(box(0.16, 0.6, 0.1, 0x221a14), Math.cos(a) * r * 1.02, h * 0.6, Math.sin(a) * r * 1.02, -a + Math.PI / 2)); }
  return g;
}

// gate towers either side of a gap of half-width hw at local z, with an arch and a portcullis
export function makeGatehouse(hw) {
  const g = new THREE.Group();
  for (const s of [-1, 1]) g.add(at(drum(1.5, 5.6), s * (hw + 0.9), 0, 0));
  g.add(at(box(hw * 2 + 1.6, 1.4, 1.6, STONE), 0, 5.0, 0));
  for (let i = 0; i < 5; i++) g.add(at(box(0.5, 0.6, 0.4, STONE), -hw + i * (hw * 2) / 4, 6.0, 0.6));
  // portcullis, raised
  for (let i = 0; i < 6; i++) g.add(at(box(0.08, 1.3, 0.08, 0x2a2a2a), -hw * 0.8 + i * (hw * 1.6) / 5, 3.75, 0.5));
  g.add(at(box(hw * 1.7, 0.08, 0.08, 0x2a2a2a), 0, 3.4, 0.5));
  // braziers
  for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.7, 5), new THREE.MeshBasicMaterial({ color: 0xffa040 })); f.userData.torch = true; g.add(at(f, s * (hw + 0.9), 6.7, 1.6)); }
  return g;
}

// stone curtain along a keep's palisade arc (angles a0..a1, radius r)
export function makeStoneRing(r, a0, a1, n) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const aa = a0 + (i / n) * (a1 - a0), ab = a0 + ((i + 1) / n) * (a1 - a0), am = (aa + ab) / 2;
    const len = 2 * r * Math.sin((ab - aa) / 2) + 0.3;
    const w = box(len, 3.2, 0.9, STONE); w.position.set(Math.cos(am) * r, 1.6, Math.sin(am) * r); w.rotation.y = -am + Math.PI / 2; g.add(w);
    if (i % 2 === 0) { const m = box(0.5, 0.5, 0.95, STONE); m.position.set(Math.cos(am) * r, 3.45, Math.sin(am) * r); m.rotation.y = -am + Math.PI / 2; g.add(m); }
  }
  return g;
}

export function makeGreatKeep() {
  const g = new THREE.Group();
  g.add(at(box(5.2, 1.0, 5.2, STONE_D), 0, 0.5, 0));
  g.add(at(box(4.6, 9.5, 4.6, STONE), 0, 5.2, 0));
  for (const [x, z] of [[-2.3, -2.3], [2.3, -2.3], [-2.3, 2.3], [2.3, 2.3]]) g.add(at(cyl(0.7, 0.7, 11, STONE, 8), x, 5.5, z));
  for (const [x, z] of [[-2.3, -2.3], [2.3, -2.3], [-2.3, 2.3], [2.3, 2.3]]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.6, 8), mat(SLATE)); g.add(at(c, x, 11.8, z)); }
  for (let i = 0; i < 4; i++) for (let k = -1; k <= 1; k++) { const a = i * Math.PI / 2; g.add(at(box(0.6, 0.7, 0.4, STONE), Math.sin(a) * 2.3 + Math.cos(a) * k * 1.3, 10.3, Math.cos(a) * 2.3 - Math.sin(a) * k * 1.3, a)); }
  for (let y = 0; y < 2; y++) for (const x of [-1, 1]) g.add(at(box(0.25, 0.9, 0.1, 0x221a14), x, 4 + y * 3, 2.32));
  g.add(at(box(1.2, 2.0, 0.12, 0x3a2618), 0, 2.0, 2.32));
  return g;
}
