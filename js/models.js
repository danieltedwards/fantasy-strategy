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

// A humanoid rig. Named parts are animated by units.js:
// body, head, armR (weapon arm, pivots at shoulder), armL (shield arm), legL, legR, weapon.
// opts: { color, trim, helm, shield, weapon: 'sword'|'axe'|'spear'|'bow'|'staff', scale, cape, plume, skirt }
export function makeFigure(opts = {}) {
  const color = opts.color ?? 0x2446a6, trim = opts.trim ?? 0xd6aa4a;
  const root = new THREE.Group();
  const rig = new THREE.Group(); root.add(rig); root.userData.rig = rig;

  const legL = new THREE.Group(), legR = new THREE.Group();
  [legL, legR].forEach((g, i) => {
    const l = box(0.28, 0.8, 0.3, opts.skirt ? color : DARK); l.position.y = -0.4; g.add(l);
    const b = box(0.32, 0.2, 0.44, LEATHER); b.position.set(0, -0.76, 0.06); g.add(b);
    if (opts.helm !== false) { const knee = box(0.3, 0.14, 0.1, STEEL); knee.position.set(0, -0.36, 0.16); g.add(knee); }
    g.position.set(i ? 0.18 : -0.18, 0.85, 0);
    rig.add(g);
  });
  const body = new THREE.Group(); body.position.y = 0.85; rig.add(body);
  const torso = box(0.72, 0.85, 0.42, color); torso.position.y = 0.45; body.add(torso);
  const belt = box(0.74, 0.12, 0.44, LEATHER); belt.position.y = 0.1; body.add(belt);
  const buckle = box(0.14, 0.12, 0.05, trim); buckle.position.set(0, 0.1, 0.23); body.add(buckle);
  const collar = cyl(0.3, 0.36, 0.14, opts.helm === false ? color : STEEL, 8); collar.position.y = 0.92; body.add(collar);
  if (opts.helm !== false) [-1, 1].forEach(sx => { const pd = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), mat(STEEL)); pd.position.set(sx * 0.42, 0.78, 0); pd.scale.set(1, 0.8, 1.1); body.add(pd); });
  const stripe = box(0.16, 0.86, 0.44, trim); stripe.position.y = 0.45; body.add(stripe);
  if (opts.skirt) { const sk = cyl(0.3, 0.55, 0.7, color, 7); sk.position.y = -0.25; body.add(sk); }

  const head = new THREE.Group(); head.position.y = 1.08; body.add(head);
  if (opts.helm === false) {
    const face = box(0.42, 0.44, 0.42, SKIN); face.position.y = 0.2; head.add(face);
    const hair = box(0.46, 0.18, 0.46, opts.hair ?? 0x4a3020); hair.position.y = 0.42; head.add(hair);
    if (opts.hood) { const hd = box(0.52, 0.5, 0.5, opts.hood); hd.position.set(0, 0.26, -0.04); head.add(hd); const f = box(0.36, 0.3, 0.1, SKIN); f.position.set(0, 0.18, 0.22); head.add(f); }
  } else {
    const helm = cyl(0.24, 0.27, 0.5, opts.helmColor ?? STEEL, 10); helm.position.y = 0.22; head.add(helm);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), mat(opts.helmColor ?? STEEL)); dome.position.y = 0.46; head.add(dome);
    const visor = box(0.3, 0.05, 0.06, DARK); visor.position.set(0, 0.28, 0.25); head.add(visor);
    const breath = box(0.04, 0.16, 0.05, DARK); breath.position.set(0, 0.14, 0.26); head.add(breath);
    const ridge = box(0.05, 0.08, 0.5, trim); ridge.position.set(0, 0.68, 0); head.add(ridge);
    if (opts.plume) { const p = box(0.08, 0.32, 0.4, opts.plume); p.position.set(0, 0.6, -0.04); head.add(p); }
  }
  if (opts.crown) { const cr = cyl(0.27, 0.27, 0.12, 0xe0b84a, 7); cr.position.y = 0.5; head.add(cr); }

  const armR = new THREE.Group(); armR.position.set(0.48, 0.78, 0); body.add(armR);
  const ar = box(0.22, 0.7, 0.24, color); ar.position.y = -0.3; armR.add(ar);
  const hand = box(0.24, 0.22, 0.24, opts.helm === false ? SKIN : STEEL); hand.position.y = -0.7; armR.add(hand);
  const cuff = box(0.26, 0.1, 0.26, opts.helm === false ? LEATHER : STEEL); cuff.position.y = -0.56; armR.add(cuff);
  const weapon = new THREE.Group(); weapon.position.set(0, -0.72, 0.05); armR.add(weapon);
  const w = opts.weapon ?? 'sword';
  if (w === 'sword') {
    const blade = box(0.1, 0.05, 1.25, 0xc8d0d8); blade.position.z = 0.76; weapon.add(blade);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 4), mat(0xc8d0d8)); tip.rotation.x = Math.PI / 2; tip.position.z = 1.48; weapon.add(tip);
    const fuller = box(0.03, 0.06, 1.0, 0x8a929a); fuller.position.z = 0.7; weapon.add(fuller);
    const guard = box(0.46, 0.08, 0.08, trim); guard.position.z = 0.12; weapon.add(guard);
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), mat(trim)); pommel.position.z = -0.12; weapon.add(pommel);
  } else if (w === 'greatsword') {
    const blade = box(0.14, 0.1, 2.1, STEEL); blade.position.z = 1.2; weapon.add(blade);
    const guard = box(0.6, 0.1, 0.1, trim); guard.position.z = 0.16; weapon.add(guard);
  } else if (w === 'axe') {
    const haft = box(0.07, 0.07, 1.2, LEATHER); haft.position.z = 0.55; weapon.add(haft);
    const headA = box(0.08, 0.45, 0.32, STEEL); headA.position.set(0, 0.12, 1.05); weapon.add(headA);
  } else if (w === 'spear') {
    const haft = box(0.07, 0.07, 2.4, LEATHER); haft.position.z = 0.8; weapon.add(haft);
    const tip = box(0.1, 0.1, 0.4, STEEL); tip.position.z = 2.1; weapon.add(tip);
  } else if (w === 'bow') {
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.04, 4, 10, Math.PI), mat(LEATHER)); bow.rotation.set(0, Math.PI / 2, Math.PI / 2); bow.position.z = 0.2; weapon.add(bow);
  } else if (w === 'staff') {
    const st = box(0.08, 0.08, 1.8, 0x5a4a6a); st.position.z = 0.5; weapon.add(st);
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), mat(0xff6a2a, { emissive: 0xff3a00 })); orb.position.z = 1.45; weapon.add(orb);
  }
  weapon.rotation.x = -Math.PI / 2 + 0.3;

  const armL = new THREE.Group(); armL.position.set(-0.48, 0.78, 0); body.add(armL);
  const al = box(0.22, 0.7, 0.24, color); al.position.y = -0.3; armL.add(al);
  if (opts.shield !== false) {
    // a heater shield: flat top, pointed bottom, rimmed, with the house colour quartered over trim
    const shape = new THREE.Shape();
    shape.moveTo(-0.36, 0.42); shape.lineTo(0.36, 0.42); shape.lineTo(0.36, 0.02); shape.quadraticCurveTo(0.3, -0.36, 0, -0.52); shape.quadraticCurveTo(-0.3, -0.36, -0.36, 0.02); shape.closePath();
    const sg = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.02, bevelSegments: 1 });
    const sh = new THREE.Mesh(sg, mat(opts.shieldColor ?? trim)); sh.position.set(-0.1, -0.42, 0.18); armL.add(sh);
    const band = box(0.12, 0.86, 0.04, color); band.position.set(-0.1, -0.47, 0.3); armL.add(band);
    const band2 = box(0.66, 0.12, 0.04, color); band2.position.set(-0.1, -0.3, 0.3); armL.add(band2);
    armL.userData.shield = sh;
  }
  if (opts.cape) {
    const cape = box(0.66, 1.1, 0.06, opts.cape); cape.position.set(0, 0.25, -0.26); body.add(cape); body.userData.cape = cape;
  }
  root.userData.parts = { body, head, armR, armL, legL, legR, weapon };
  rig.scale.setScalar(opts.scale ?? 1);
  return shadow(root);
}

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
  if (kind === 'castle') {
    const R = 11;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const t = tower(1.8, 7, stone); t.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); g.add(t);
    }
    // curtain walls with a gap (the gate) facing +z
    const walls = [[0, -R, 2 * R * 0.72, 0], [R, 0, 2 * R * 0.72, Math.PI / 2], [-R, 0, 2 * R * 0.72, Math.PI / 2]];
    walls.forEach(([x, z, len, rot]) => { const w = box(len, 4.5, 1.2, stone); w.position.set(x, 2.25, z); w.rotation.y = rot; g.add(w); });
    [-1, 1].forEach(s => { const w = box(R * 0.55, 4.5, 1.2, stone); w.position.set(s * R * 0.62, 2.25, R); g.add(w); });
    const keep = box(6, 9, 6, 0xa8a090); keep.position.set(0, 4.5, -5.5); g.add(keep);
    const kr = new THREE.Mesh(new THREE.ConeGeometry(4.6, 3.4, 4), mat(0x5c3b2e)); kr.position.set(0, 10.7, -5.5); kr.rotation.y = Math.PI / 4; g.add(kr);
  } else {
    const t = tower(2.2, 8, stone); t.position.set(-6, 0, -6); g.add(t);
    // palisade ring with an opening
    for (let i = 0; i < 22; i++) {
      const a = (i / 24) * Math.PI * 2 + Math.PI * 0.6;
      const p = cyl(0.25, 0.3, 2.6, 0x7a5a38, 5); p.position.set(Math.cos(a) * 10, 1.3, Math.sin(a) * 10); g.add(p);
    }
    for (let i = 0; i < 4; i++) {
      const a = rng() * Math.PI * 2, r = 5 + rng() * 3;
      if (Math.abs(Math.sin(a)) > 0.9 && Math.cos(a) > 0) continue;
      const h = house(2 + rng() * 1.5, 2 + rng(), 0xe8dcc0, [0x8a3b26, 0x6b5a3a, 0x7a4a2a][i % 3]);
      h.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); h.rotation.y = -a + Math.PI / 2; g.add(h);
    }
  }
  const flag = makeFlag(0xaaaaaa, kind === 'castle' ? 9 : 7);
  g.add(flag);
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.6, 4, 32), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08; g.add(ring);
  const prog = new THREE.Mesh(new THREE.RingGeometry(3.6, 4, 32, 1, 0, 0.001), new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.9, depthWrite: false }));
  prog.rotation.x = -Math.PI / 2; prog.position.y = 0.1; g.add(prog);
  return { group: shadow(g), flag, ring, prog };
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
