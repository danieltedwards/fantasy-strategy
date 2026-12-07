// Oathbound — low-poly models, all built from code.
import * as THREE from 'three';

const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshLambertMaterial({ color, flatShading: true, ...opts }));
  return matCache.get(key);
}
const box = (w, h, d, c) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c));
const cyl = (rt, rb, h, c, s = 6) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, s), mat(c));
const shadow = m => { m.traverse(o => { if (o.isMesh) o.castShadow = true; }); return m; };

const SKIN = 0xd9a77c, STEEL = 0xa9b0b8, DARK = 0x3a3330, LEATHER = 0x6b4a2b;

// Banner on a pole. The cloth is a separate mesh so its colour can change.
export function makeFlag(color = 0xaaaaaa, height = 7) {
  const g = new THREE.Group();
  const pole = cyl(0.12, 0.15, height, 0x5b4630); pole.position.y = height / 2; g.add(pole);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 4), mat(0xd6aa4a)); knob.position.y = height + 0.1; g.add(knob);
  const clothGeo = new THREE.PlaneGeometry(2.6, 1.6, 8, 2); clothGeo.translate(1.3, 0, 0);
  const cloth = new THREE.Mesh(clothGeo, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, flatShading: true }));
  cloth.position.y = height - 0.9; g.add(cloth);
  g.userData.cloth = cloth;
  g.userData.base = clothGeo.attributes.position.array.slice();
  return shadow(g);
}

export function waveFlag(flag, t) {
  const cloth = flag.userData.cloth, base = flag.userData.base;
  const p = cloth.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = base[i * 3];
    p.setZ(i, Math.sin(t * 4 + x * 1.6) * 0.18 * (x / 2.6));
  }
  p.needsUpdate = true;
}

function house(w, d, wall = 0xe8dcc0, roof = 0x8a3b26) {
  const g = new THREE.Group();
  const b = box(w, 1.8, d, wall); b.position.y = 0.9; g.add(b);
  const r = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.78, 1.5, 4), mat(roof));
  r.position.y = 2.5; r.rotation.y = Math.PI / 4; r.scale.set(w / Math.max(w, d), 1, d / Math.max(w, d)); g.add(r);
  const door = box(0.5, 0.9, 0.05, 0x4a3020); door.position.set(0, 0.45, d / 2 + 0.01); g.add(door);
  return g;
}

function tower(r, h, c = 0xb9b2a4) {
  const g = new THREE.Group();
  const t = cyl(r, r * 1.08, h, c, 8); t.position.y = h / 2; g.add(t);
  for (let i = 0; i < 8; i++) {
    const m = box(0.5, 0.6, 0.5, c); const a = (i / 8) * Math.PI * 2;
    m.position.set(Math.cos(a) * r * 0.9, h + 0.3, Math.sin(a) * r * 0.9); g.add(m);
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(r * 1.05, r * 1.6, 8), mat(0x5c3b2e)); roof.position.y = h + r * 0.8 + 0.4; g.add(roof);
  return g;
}

// A stronghold: a castle for a house seat, a fortified keep for other lands.
// Returns { group, flag } — the flag stands at the local origin (the capture point).
export function makeStronghold(kind, rng) {
  const g = new THREE.Group();
  const stone = 0xb9b2a4;
  const cols = [];   // solid shapes in local coordinates: circles and capsules
  const C = (x, z, r) => cols.push({ t: 'c', x, z, r });
  const Sg = (ax, az, bx, bz, r) => cols.push({ t: 's', ax, az, bx, bz, r });
  if (kind === 'castle') {
    const R = 11;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const t = tower(1.8, 7, stone); t.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); g.add(t);
      C(Math.cos(a) * R, Math.sin(a) * R, 2.0);
    }
    // curtain walls with a gap (the gate) facing +z
    const walls = [[0, -R, 2 * R * 0.72, 0], [R, 0, 2 * R * 0.72, Math.PI / 2], [-R, 0, 2 * R * 0.72, Math.PI / 2]];
    walls.forEach(([x, z, len, rot]) => { const w = box(len, 4.5, 1.2, stone); w.position.set(x, 2.25, z); w.rotation.y = rot; g.add(w); });
    Sg(-R, -R, R, -R, 0.7); Sg(R, -R, R, R, 0.7); Sg(-R, -R, -R, R, 0.7);
    [-1, 1].forEach(s => { const w = box(R * 0.55, 4.5, 1.2, stone); w.position.set(s * R * 0.62, 2.25, R); g.add(w); Sg(s * R * 0.345, R, s * R, R, 0.7); });
    const keep = box(6, 9, 6, 0xa8a090); keep.position.set(0, 4.5, -5.5); g.add(keep);
    Sg(-1.2, -5.5, 1.2, -5.5, 3.1);
    // torches either side of the gate
    [-1, 1].forEach(s => { const f = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.7, 5), new THREE.MeshBasicMaterial({ color: 0xffa040 })); f.position.set(s * R * 0.36, 5.2, R + 0.4); f.userData.torch = true; g.add(f); });
    const kr = new THREE.Mesh(new THREE.ConeGeometry(4.6, 3.4, 4), mat(0x5c3b2e)); kr.position.set(0, 10.7, -5.5); kr.rotation.y = Math.PI / 4; g.add(kr);
  } else {
    const t = tower(2.2, 8, stone); t.position.set(-6, 0, -6); g.add(t); C(-6, -6, 2.5);
    // palisade ring with an opening
    for (let i = 0; i < 22; i++) {
      const a = (i / 24) * Math.PI * 2 + Math.PI * 0.6;
      const p = cyl(0.25, 0.3, 2.6, 0x7a5a38, 5); p.position.set(Math.cos(a) * 10, 1.3, Math.sin(a) * 10); g.add(p);
      const a2 = ((i + 1) / 24) * Math.PI * 2 + Math.PI * 0.6;
      C(Math.cos(a) * 10, Math.sin(a) * 10, 0.38); void a2;
    }
    for (let i = 0; i < 4; i++) {
      const a = rng() * Math.PI * 2, r = 5 + rng() * 3;
      if (Math.abs(Math.sin(a)) > 0.9 && Math.cos(a) > 0) continue;
      const hw = 2 + rng() * 1.5, hd = 2 + rng();
      const h = house(hw, hd, 0xe8dcc0, [0x8a3b26, 0x6b5a3a, 0x7a4a2a][i % 3]);
      const hx = Math.cos(a) * r, hz = Math.sin(a) * r, th = -a + Math.PI / 2;
      h.position.set(hx, 0, hz); h.rotation.y = th; g.add(h);
      const ex = Math.cos(th) * (hw / 2 - hd / 2), ez = -Math.sin(th) * (hw / 2 - hd / 2);
      Sg(hx - ex, hz - ez, hx + ex, hz + ez, hd / 2 + 0.05);
    }
  }
  const flag = makeFlag(0xaaaaaa, kind === 'castle' ? 9 : 7);
  g.add(flag);
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.6, 4, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08; g.add(ring);
  const prog = new THREE.Mesh(new THREE.RingGeometry(3.6, 4, 32, 1, 0, 0.001), new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.9, depthWrite: false }));
  prog.rotation.x = -Math.PI / 2; prog.position.y = 0.1; g.add(prog);
  C(0, 0, 0.3); // the banner pole
  return { group: shadow(g), flag, ring, prog, cols };
}

export function setProgress(prog, f) {
  prog.geometry.dispose();
  prog.geometry = new THREE.RingGeometry(3.6, 4.1, 32, 1, Math.PI / 2, Math.max(0.001, f * Math.PI * 2));
}

export function makeDummy() {
  const g = new THREE.Group();
  const post = cyl(0.12, 0.12, 2.2, LEATHER); post.position.y = 1.1; g.add(post);
  const bar = box(1.4, 0.12, 0.12, LEATHER); bar.position.y = 1.6; g.add(bar);
  const sack = cyl(0.38, 0.44, 1.0, 0xd6b25a, 7); sack.position.y = 1.35; g.add(sack);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 6, 4), mat(0xd6b25a)); head.position.y = 2.1; g.add(head);
  const rig = new THREE.Group(); rig.add(...g.children.slice()); g.add(rig);
  g.userData.rig = rig; g.userData.parts = { body: rig };
  return shadow(g);
}

export function makeCarriage() {
  const g = new THREE.Group();
  const b = box(2.4, 1.6, 3.6, 0x3a4a4a); b.position.y = 1.4; b.rotation.z = 0.5; g.add(b);
  const roof = box(2.6, 0.2, 3.8, 0x2a3434); roof.position.set(-0.4, 2.3, 0); roof.rotation.z = 0.5; g.add(roof);
  [[-1.3, -1.2], [1.3, -1.2], [-1.3, 1.2], [1.3, 1.2]].forEach(([x, z]) => {
    const w = cyl(0.6, 0.6, 0.15, LEATHER, 10); w.rotation.z = Math.PI / 2; w.position.set(x, 0.6, z); g.add(w);
  });
  return shadow(g);
}

export function makeArenaFence(radius = 12) {
  const g = new THREE.Group();
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const p = cyl(0.12, 0.14, 1.4, 0x7a5a38, 5); p.position.set(Math.cos(a) * radius, 0.7, Math.sin(a) * radius); g.add(p);
    const r = box(0.08, 0.1, (Math.PI * 2 * radius) / 36 + 0.1, 0xd6aa4a); r.position.set(Math.cos(a + Math.PI / 36) * radius, 1.2, Math.sin(a + Math.PI / 36) * radius); r.rotation.y = -a - Math.PI / 36; g.add(r);
  }
  [0, 1, 2, 3].forEach(i => {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const tent = new THREE.Mesh(new THREE.ConeGeometry(2.4, 3.4, 6), mat([0xb98a1e, 0xa3311d, 0x4f7596, 0x2f5552][i]));
    tent.position.set(Math.cos(a) * (radius + 5), 1.7, Math.sin(a) * (radius + 5)); g.add(tent);
  });
  return shadow(g);
}

// The Hollow Wyrm: a chain of segments that follows its head.
export function makeWyrm() {
  const g = new THREE.Group();
  const segs = [];
  for (let i = 0; i < 14; i++) {
    const r = 2.4 - i * 0.13;
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), mat(i % 2 ? 0x3a2a26 : 0x4a3028));
    const spike = new THREE.Mesh(new THREE.ConeGeometry(r * 0.35, r * 1.1, 4), mat(0x221a18)); spike.position.y = r * 0.9; s.add(spike);
    g.add(s); segs.push(s);
  }
  const head = new THREE.Group();
  const skull = box(3, 2, 4, 0x4a3028); head.add(skull);
  const jaw = box(2.6, 0.6, 3.4, 0x3a2420); jaw.position.set(0, -1.1, 0.4); head.add(jaw);
  [-1, 1].forEach(sx => {
    const eye = box(0.5, 0.3, 0.3, 0xff7a1a); eye.material = new THREE.MeshBasicMaterial({ color: 0xffa040 }); eye.position.set(sx * 0.9, 0.5, 1.9); head.add(eye);
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.35, 2.4, 5), mat(0xd8cbb0)); horn.position.set(sx * 1.1, 1.6, -1.2); horn.rotation.x = -0.9; head.add(horn);
  });
  g.add(head);
  g.userData.segs = segs; g.userData.head = head; g.userData.jaw = jaw;
  return shadow(g);
}

export function makeChain() {
  const g = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const link = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.28, 5, 8), mat(0x4a4440));
    link.position.set(i * 1.5, 0.6, 0); link.rotation.y = i % 2 ? Math.PI / 2 : 0; g.add(link);
  }
  return shadow(g);
}


// ---------------------------------------------------------------- fantasy
const glow = (c, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o });

// Giant spider: a glossy, bristled body on eight jointed legs (hip, knee,
// shin and claw). Same named parts as a figure, plus legs for the gait.
export function makeSpider(scale = 1) {
  const root = new THREE.Group(), rig = new THREE.Group(); root.add(rig);
  const chitin = new THREE.MeshStandardMaterial({ color: 0x2a2226, roughness: 0.35, metalness: 0.1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x18121a, roughness: 0.5 });
  const hair = new THREE.MeshStandardMaterial({ color: 0x4a3a34, roughness: 0.9 });
  const body = new THREE.Group(); body.position.y = 0.75; rig.add(body);
  const abd = new THREE.Mesh(new THREE.SphereGeometry(0.72, 20, 14), chitin); abd.position.set(0, 0.28, -0.82); abd.scale.set(1, 0.85, 1.25); body.add(abd);
  // a glowing hourglass mark and banded stripes on the abdomen
  const mark = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), glow(0xc04af0)); mark.position.set(0, 0.86, -0.82); mark.scale.set(1, 0.25, 1.8); body.add(mark);
  for (let i = 0; i < 3; i++) { const band = new THREE.Mesh(new THREE.TorusGeometry(0.62 - i * 0.12, 0.035, 6, 24), hair); band.position.set(0, 0.28, -0.62 - i * 0.34); band.scale.set(1, 0.85, 1); body.add(band); }
  const thx = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 12), chitin); thx.position.set(0, 0.1, 0.15); thx.scale.set(1, 0.75, 1.15); body.add(thx);
  const head = new THREE.Group(); head.position.set(0, 0.12, 0.6); body.add(head);
  const hd = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), chitin); hd.scale.set(1, 0.8, 1); head.add(hd);
  [[-0.1, 0.1, 0.17, 0.05], [0.1, 0.1, 0.17, 0.05], [-0.05, 0.16, 0.18, 0.035], [0.05, 0.16, 0.18, 0.035], [-0.16, 0.06, 0.12, 0.03], [0.16, 0.06, 0.12, 0.03]].forEach(([x, y, z, r]) => { const e = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), glow(0xff3a3a)); e.position.set(x, y, z); head.add(e); });
  [-1, 1].forEach(sx => {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.28, 8), new THREE.MeshStandardMaterial({ color: 0xd8cbb0, roughness: 0.4 }));
    f.position.set(sx * 0.08, -0.16, 0.16); f.rotation.set(Math.PI - 0.3, 0, sx * 0.2); head.add(f);
    const palp = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.16, 3, 6), dark); palp.position.set(sx * 0.17, -0.06, 0.2); palp.rotation.x = 1.2; head.add(palp);
  });
  const legs = [];
  const seg = (r1, r2, len, m) => { const g = new THREE.CylinderGeometry(r2, r1, len, 8); g.translate(0, len / 2, 0); g.rotateZ(-Math.PI / 2); return new THREE.Mesh(g, m); }; // along +X
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1, k = i % 4;
    const hip = new THREE.Group(); hip.position.set(side * 0.3, 0.05, 0.38 - k * 0.22);
    hip.rotation.y = side < 0 ? Math.PI + (k - 1.5) * 0.42 : -(k - 1.5) * 0.42;   // fan out from the body
    const femurJ = new THREE.Group(); femurJ.rotation.z = 0.75; hip.add(femurJ);
    const femur = seg(0.07, 0.055, 0.75, chitin); femurJ.add(femur);
    femurJ.add(new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), chitin));
    const knee = new THREE.Group(); knee.position.x = 0.75; knee.rotation.z = -1.95; femurJ.add(knee);
    knee.add(new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), dark));
    const tibia = seg(0.055, 0.03, 0.95, dark); knee.add(tibia);
    for (let h = 0; h < 4; h++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.09, 4), hair); sp.position.set(0.15 + h * 0.18, 0.04, 0); sp.rotation.z = -0.5; knee.add(sp); }
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.14, 6), dark); claw.position.x = 1.0; claw.rotation.z = -Math.PI / 2; knee.add(claw);
    hip.userData = { femurJ, knee, side, base: hip.rotation.y };
    body.add(hip); legs.push(hip);
  }
  const dummy = () => { const g = new THREE.Group(); body.add(g); return g; };
  root.userData.rig = rig;
  root.userData.parts = { body, head, armR: dummy(), armL: dummy(), legL: dummy(), legR: dummy(), weapon: dummy(), legs };
  rig.scale.setScalar(scale);
  return shadow(root);
}

export function makeStandingStones(n = 7, R = 7) {
  const g = new THREE.Group(), cols = [];
  const runes = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const h = 3 + (i % 3) * 0.8;
    const st = box(1.1, h, 0.7, 0x8a8478); st.position.set(Math.cos(a) * R, h / 2, Math.sin(a) * R); st.rotation.y = -a; st.rotation.z = (i % 2 ? 0.06 : -0.05); g.add(st);
    const rune = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.2), glow(0x6af0ff, 0.9)); rune.position.set(Math.cos(a) * (R - 0.37), h * 0.55, Math.sin(a) * (R - 0.37)); rune.rotation.y = -a - Math.PI / 2; g.add(rune); runes.push(rune.material);
    cols.push({ t: 'c', x: Math.cos(a) * R, z: Math.sin(a) * R, r: 0.75 });
  }
  const alt = box(2.4, 0.8, 1.4, 0x6a665e); alt.position.y = 0.4; g.add(alt); cols.push({ t: 'c', x: 0, z: 0, r: 1.2 });
  g.userData.runes = runes;
  return { group: shadow(g), cols };
}

export function makeMushrooms(rng) {
  const g = new THREE.Group(), cols = [], caps = [];
  for (let i = 0; i < 9; i++) {
    const a = rng() * Math.PI * 2, r = 4 + rng() * 9, h = 2 + rng() * 4.5, cr = 1 + rng() * 1.8;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const stem = cyl(0.25 * cr, 0.35 * cr, h, 0xe8e0cc, 7); stem.position.set(x, h / 2, z); g.add(stem);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(cr, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: [0x7a3ac0, 0x3a8ac0, 0xc04a8a][i % 3], emissive: [0x5a1aa0, 0x1a5aa0, 0xa01a6a][i % 3], emissiveIntensity: 0.6, flatShading: true }));
    cap.position.set(x, h, z); g.add(cap); caps.push(cap.material);
    cols.push({ t: 'c', x, z, r: 0.35 * cr + 0.1 });
  }
  for (let i = 0; i < 6; i++) { const a = rng() * Math.PI * 2, r = 2 + rng() * 10; const web = new THREE.Mesh(new THREE.CircleGeometry(1.4, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, side: THREE.DoubleSide, wireframe: true })); web.position.set(Math.cos(a) * r, 1.5 + rng() * 2, Math.sin(a) * r); web.rotation.y = rng() * 3; g.add(web); }
  g.userData.caps = caps;
  return { group: shadow(g), cols };
}

export function makeCrystals(rng) {
  const g = new THREE.Group(), cols = [], mats = [];
  for (let i = 0; i < 11; i++) {
    const a = rng() * Math.PI * 2, r = 3 + rng() * 9, h = 1.5 + rng() * 4.5;
    const m = new THREE.MeshLambertMaterial({ color: 0x8af0ff, emissive: 0x2a9ab0, transparent: true, opacity: 0.85, flatShading: true });
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.6 + rng() * 0.6, 0), m);
    c.scale.set(1, h, 1); c.position.set(Math.cos(a) * r, h * 0.5, Math.sin(a) * r); c.rotation.set(rng() * 0.4, rng() * 3, rng() * 0.4); g.add(c); mats.push(m);
    cols.push({ t: 'c', x: Math.cos(a) * r, z: Math.sin(a) * r, r: 0.8 });
  }
  const ruin = box(6, 3, 0.9, 0x9a9488); ruin.position.set(0, 1.5, -6); g.add(ruin); cols.push({ t: 's', ax: -3, az: -6, bx: 3, bz: -6, r: 0.6 });
  const arch = box(0.9, 5, 0.9, 0x9a9488); arch.position.set(-3, 2.5, -6); g.add(arch);
  g.userData.crystals = mats;
  return { group: shadow(g), cols };
}

export function makeTrollCave(rng) {
  const g = new THREE.Group(), cols = [];
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * 0.85 + (i / 8) * Math.PI * 1.3, r = 9;
    const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(2 + rng() * 1.5, 0), mat(0x7a746a)); rk.position.set(Math.cos(a) * r, 1.4, Math.sin(a) * r); rk.scale.y = 1.2 + rng(); g.add(rk);
    cols.push({ t: 'c', x: Math.cos(a) * r, z: Math.sin(a) * r, r: 2.2 });
  }
  const mouth = new THREE.Mesh(new THREE.CircleGeometry(2.4, 12), mat(0x0a0806)); mouth.position.set(0, 2.2, -8.2); g.add(mouth);
  const fire = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.4, 6), glow(0xff8a2a)); fire.position.set(0, 0.7, 0); g.add(fire); g.userData.fire = fire;
  for (let i = 0; i < 6; i++) { const b = box(0.15, 0.15, 1.2, 0xe8dcc0); b.position.set((rng() - 0.5) * 8, 0.1, (rng() - 0.5) * 8); b.rotation.y = rng() * 3; g.add(b); }
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.35, 6, 4), mat(0xe8dcc0)); skull.position.set(2, 0.3, 2); g.add(skull);
  return { group: shadow(g), cols };
}

export function makeChest() {
  const g = new THREE.Group();
  const b = box(1.2, 0.7, 0.8, 0x7a4a22); b.position.y = 0.35; g.add(b);
  const lid = box(1.24, 0.3, 0.84, 0x8a5a2a); lid.position.y = 0.85; g.add(lid);
  [-0.4, 0.4].forEach(x => { const band = box(0.1, 1.05, 0.86, 0xd6aa4a); band.position.set(x, 0.52, 0); g.add(band); });
  const shine = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 4), glow(0xffe08a)); shine.position.y = 1.3; g.add(shine); g.userData.shine = shine;
  return shadow(g);
}

export function makeWindmill() {
  const g = new THREE.Group();
  const base = cyl(1.6, 2.3, 7, 0xe8dcc0, 8); base.position.y = 3.5; g.add(base);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2, 2.4, 8), mat(0x8a3b26)); roof.position.y = 8.2; g.add(roof);
  const door = box(0.9, 1.5, 0.1, 0x4a3020); door.position.set(0, 0.75, 2.2); g.add(door);
  const sails = new THREE.Group(); sails.position.set(0, 6.6, 2.1); g.add(sails);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group(); arm.rotation.z = i * Math.PI / 2; sails.add(arm);
    const spar = box(0.14, 5.4, 0.1, 0x6b4a2b); spar.position.y = 2.7; arm.add(spar);
    const cloth = box(1.1, 4.2, 0.04, 0xf2ead8); cloth.position.set(0.62, 3.0, 0); arm.add(cloth);
  }
  g.userData.sails = sails;
  return shadow(g);
}

export function makeField(w, d, color) {
  const g = new THREE.Group();
  const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d, 1, 1), mat(color));
  f.rotation.x = -Math.PI / 2; f.position.y = 0.06; f.receiveShadow = true; g.add(f);
  for (let i = 0; i < Math.floor(d / 1.2); i++) { const row = box(w * 0.96, 0.18, 0.25, new THREE.Color(color).multiplyScalar(0.8).getHex()); row.position.set(0, 0.12, -d / 2 + 0.6 + i * 1.2); g.add(row); }
  return g;
}

export function makeDragonBones() {
  const g = new THREE.Group(), cols = [];
  const bone = 0xe8dcc0;
  for (let i = 0; i < 9; i++) {
    const z = -i * 2.2, r = 4.5 - Math.abs(i - 3) * 0.4;
    const rib = new THREE.Mesh(new THREE.TorusGeometry(r, 0.28, 5, 12, Math.PI), mat(bone)); rib.position.set(0, 0, z); rib.rotation.y = Math.PI / 2; rib.rotation.z = 0.12 * (i % 2 ? 1 : -1); g.add(rib);
    cols.push({ t: 'c', x: 0, z: z, r: 0.4 });
  }
  const spine = cyl(0.35, 0.25, 22, bone, 6); spine.rotation.x = Math.PI / 2; spine.position.set(0, 4.4, -9); g.add(spine);
  const skull = new THREE.Group(); skull.position.set(0, 1.4, 5);
  const s1 = box(2.4, 1.6, 3.6, bone); skull.add(s1);
  const jaw = box(2, 0.4, 3, 0xd8ccb0); jaw.position.set(0, -1.1, 0.6); jaw.rotation.x = 0.3; skull.add(jaw);
  [-1, 1].forEach(sx => { const h = new THREE.Mesh(new THREE.ConeGeometry(0.3, 2.6, 5), mat(bone)); h.position.set(sx * 0.9, 1.4, -1.2); h.rotation.x = -0.8; skull.add(h); const e = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 4), mat(0x1a1410)); e.position.set(sx * 0.7, 0.3, 1.5); skull.add(e); });
  g.add(skull); cols.push({ t: 'c', x: 0, z: 5, r: 1.8 });
  return { group: shadow(g), cols };
}

export function makeMageSpire() {
  const g = new THREE.Group();
  const t = cyl(1.2, 2.2, 22, 0x5a4a72, 8); t.position.y = 11; g.add(t);
  const band = cyl(1.5, 1.5, 0.6, 0xd6aa4a, 8); band.position.y = 18; g.add(band);
  const top = new THREE.Mesh(new THREE.ConeGeometry(1.7, 5, 8), mat(0x3a2a52)); top.position.y = 24.5; g.add(top);
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.2, 0), new THREE.MeshLambertMaterial({ color: 0xd08aff, emissive: 0x8a2ad0, flatShading: true }));
  crystal.position.y = 30; g.add(crystal); g.userData.crystal = crystal;
  return { group: shadow(g), cols: [{ t: 'c', x: 0, z: 0, r: 2.3 }] };
}
