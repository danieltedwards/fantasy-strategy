// Oathbound — articulated characters. Every humanoid is one skinned mesh on a
// real skeleton (hips, spine, chest, neck, head, two 3-bone arms, two 3-bone
// legs, a 3-bone cape, tabard flaps, a plume and a shield mount). All shapes
// are built here in code: lathed helmets and torsos, plated limbs, mail,
// cloth. Arms and legs are posed with two-bone IK by anim.js, so hands follow
// real arcs and feet stay planted while the hips shift.
import * as THREE from 'three';

// ---------------------------------------------------------------- material
// One material per character: vertex colours, plus a per-vertex "metal"
// attribute that makes steel shiny and cloth matte in the same draw call.
const charMats = new Set();
let envK = 1;
export function setCharacterLight(k) { envK = k; charMats.forEach(m => { m.envMapIntensity = 0.55 * k; }); }
export function charMaterial(extra = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.55 * envK, ...extra });
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'attribute float metal;\nvarying float vMetal;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vMetal = metal;');
    sh.fragmentShader = 'varying float vMetal;\n' + sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.3, vMetal);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(metalness, 0.82, vMetal);');
  };
  m.customProgramCacheKey = () => 'oath-char';
  charMats.add(m);
  return m;
}
export function releaseMaterial(m) { charMats.delete(m); m.dispose(); }

// ---------------------------------------------------------------- skeleton
export const B = { hips: 0, spine: 1, chest: 2, neck: 3, head: 4, upperR: 5, foreR: 6, handR: 7, upperL: 8, foreL: 9, handL: 10,
  thighR: 11, shinR: 12, footR: 13, thighL: 14, shinL: 15, footL: 16, capeA: 17, capeB: 18, capeC: 19, tabF: 20, tabB: 21, plume: 22, shield: 23 };
const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15, 2, 17, 18, 0, 0, 4, 9];

// Body proportions (model units; the whole rig is scaled by the unit's size).
export function dims(build) {
  const D = { H: 1.0, spine: 0.13, chest: 0.24, neck: 0.25, head: 0.08, sx: 0.215, sy: 0.17, upper: 0.3, fore: 0.27, grip: 0.075,
    pw: 0.1, thigh: 0.44, shin: 0.43, ankle: 0.09, bulk: 1, hunch: 0 };
  if (build === 'troll') Object.assign(D, { H: 0.92, spine: 0.15, chest: 0.27, neck: 0.22, head: 0.06, sx: 0.31, sy: 0.12, upper: 0.4, fore: 0.38, grip: 0.1, pw: 0.14, thigh: 0.4, shin: 0.38, bulk: 1.38, hunch: 0.45 });
  if (build === 'slim') Object.assign(D, { sx: 0.19, bulk: 0.88 });
  D.H = D.thigh + D.shin + D.ankle + 0.04 - (build === 'troll' ? 0.02 : 0);
  return D;
}
function bindPositions(D) {
  const P = [];
  P[B.hips] = [0, D.H, 0]; P[B.spine] = [0, D.spine, 0]; P[B.chest] = [0, D.chest, 0]; P[B.neck] = [0, D.neck, 0]; P[B.head] = [0, D.head, 0];
  P[B.upperR] = [-D.sx, D.sy, 0]; P[B.foreR] = [0, -D.upper, 0]; P[B.handR] = [0, -D.fore, 0];
  P[B.upperL] = [D.sx, D.sy, 0]; P[B.foreL] = [0, -D.upper, 0]; P[B.handL] = [0, -D.fore, 0];
  P[B.thighR] = [-D.pw, -0.04, 0]; P[B.shinR] = [0, -D.thigh, 0]; P[B.footR] = [0, -D.shin, 0];
  P[B.thighL] = [D.pw, -0.04, 0]; P[B.shinL] = [0, -D.thigh, 0]; P[B.footL] = [0, -D.shin, 0];
  P[B.capeA] = [0, D.sy + 0.02, -0.16 * D.bulk]; P[B.capeB] = [0, -0.42, -0.02]; P[B.capeC] = [0, -0.42, -0.01];
  P[B.tabF] = [0, 0.02, 0.12 * D.bulk]; P[B.tabB] = [0, 0.02, -0.12 * D.bulk];
  P[B.plume] = [0, 0.3, -0.02]; P[B.shield] = [0.085, -0.15, 0];
  return P;
}
function modelPositions(P) {
  const M = [];
  for (let i = 0; i < P.length; i++) { const p = PARENT[i] < 0 ? [0, 0, 0] : M[PARENT[i]]; M[i] = [p[0] + P[i][0], p[1] + P[i][1], p[2] + P[i][2]]; }
  return M;
}

// ---------------------------------------------------------------- geometry
const V = new THREE.Vector3(), C = new THREE.Color();
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _mm = new THREE.Matrix4();
function place(geo, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], order = 'XYZ') {
  _mm.compose(_p.set(...p), _q.setFromEuler(_e.set(r[0], r[1], r[2], order)), _s.set(...s));
  geo.applyMatrix4(_mm);
  return geo;
}
const lathe = (pts, seg = 16, ps = 0, pl = Math.PI * 2) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0005, r), y)), seg, ps, pl);
const ell = (rx, ry, rz, ws = 14, hs = 10) => new THREE.SphereGeometry(1, ws, hs).scale(rx, ry, rz);
const cap = (rx, ry, rz, t0, t1, ws = 14, hs = 5) => new THREE.SphereGeometry(1, ws, hs, 0, Math.PI * 2, t0, t1).scale(rx, ry, rz);
const tube = (r1, r2, len, seg = 12, open = false) => new THREE.CylinderGeometry(r1, r2, len, seg, 1, open).translate(0, -len / 2, 0);
const capsule = (r, len, seg = 12) => new THREE.CapsuleGeometry(r, len, 4, seg).translate(0, -len / 2 - r, 0);
const rbox = (w, h, d) => new THREE.BoxGeometry(w, h, d, 2, 2, 2);

// Collects coloured, weighted pieces and merges them into one skinned geometry.
class Builder {
  constructor(M) { this.M = M; this.pos = []; this.nrm = []; this.col = []; this.met = []; this.si = []; this.sw = []; this.idx = []; this.n = 0; }
  // geo is in the bone's local space at bind (bind frames are unrotated);
  // w: a bone index, or a function (modelPos) -> [[bone, weight], ...]
  add(geo, color, w, metal = 0, colorFn = null, at) {
    if (at === undefined && typeof w === 'number') at = w;
    const base = at >= 0 ? this.M[at] : null;
    if (base) geo.translate(base[0], base[1], base[2]);
    const g = geo.index ? geo : geo;
    const pa = g.attributes.position, na = g.attributes.normal || (g.computeVertexNormals(), g.attributes.normal);
    const c0 = new THREE.Color(color);
    for (let i = 0; i < pa.count; i++) {
      V.fromBufferAttribute(pa, i);
      this.pos.push(V.x, V.y, V.z);
      this.nrm.push(na.getX(i), na.getY(i), na.getZ(i));
      const cc = colorFn ? (C.set(colorFn(V) ?? color)) : c0;
      this.col.push(cc.r, cc.g, cc.b);
      this.met.push(typeof metal === 'function' ? metal(V) : metal);
      let ws;
      if (typeof w === 'function') ws = w(V);
      else if (Array.isArray(w)) ws = w; else ws = [[w, 1]];
      const si = [0, 0, 0, 0], sw = [0, 0, 0, 0];
      let tot = 0; ws.slice(0, 4).forEach(([b, x], k) => { si[k] = b; sw[k] = x; tot += x; });
      for (let k = 0; k < 4; k++) sw[k] /= tot || 1;
      this.si.push(...si); this.sw.push(...sw);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(this.n + g.index.getX(i));
    else for (let i = 0; i < pa.count; i++) this.idx.push(this.n + i);
    this.n += pa.count;
    g.dispose();
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('metal', new THREE.Float32BufferAttribute(this.met, 1));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.sw, 4));
    g.setIndex(this.n > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    return g;
  }
}

const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const ABS = b => [[b, 1]];   // a part given in model coordinates, rigid to bone b
const STEEL = 0xb4bcc6, DSTEEL = 0x7c848e, MAIL = 0x8d939a, LEATHER = 0x5e4128, DLEATHER = 0x3b291a, HOSE = 0x3a3330, SKIN = 0xd9a77c, DARK = 0x16120f;

// ---------------------------------------------------------------- the body
function buildBody(o) {
  const D = dims(o.build), M = modelPositions(bindPositions(D)), b = new Builder(M);
  const H = D.H, K = D.bulk, armor = o.armor;
  const plate = armor === 'plate', mail = armor === 'mail', leather = armor === 'leather', robe = armor === 'robe', gown = armor === 'gown', troll = o.build === 'troll';
  const color = o.color, trim = o.trim, skin = o.skin ?? SKIN, hair = o.hair ?? 0x4a3020;
  const clothArm = plate || mail ? MAIL : leather ? (o.sleeve ?? 0x6d5a40) : color;
  // weights for a torso vertex: hips -> spine -> chest, by height
  const torsoW = v => {
    const y = v.y;
    const wc = sstep(M[B.chest][1] - 0.1, M[B.chest][1] + 0.06, y), ws = sstep(H - 0.02, H + 0.12, y) * (1 - wc);
    return [[B.chest, wc], [B.spine, ws], [B.hips, Math.max(0, 1 - wc - ws)]];
  };
  // a skirt vertex follows the hips at the waist and the thighs lower down
  const skirtW = (top, len, k = 0.65) => v => {
    const t = Math.max(0, Math.min(1, (top - v.y) / len)) * k, s = sstep(-0.07, 0.07, v.x);
    return [[B.hips, 1 - t], [B.thighL, t * s], [B.thighR, t * (1 - s)]];
  };

  // ---- torso
  const tX = 1.16 * K, tZ = 0.8 * (troll ? 1.15 : 1) * K;
  const torsoProf = troll
    ? [[0.17, -0.02], [0.2, 0.08], [0.24, 0.2], [0.24, 0.33], [0.22, 0.45], [0.2, 0.52], [0.11, 0.58], [0.07, 0.6]]
    : [[0.16, -0.02], [0.152, 0.1], [0.162, 0.2], [0.185, 0.3], [0.2, 0.39], [0.2, 0.46], [0.165, 0.53], [0.1, 0.58], [0.07, 0.6]];
  const torso = place(lathe(torsoProf, 20), [0, H, 0], [0, 0, 0], [tX, 1, tZ]);
  const shoulderY = M[B.upperR][1];
  const torsoColor = v => {
    if (troll) return v.y > H + 0.38 && v.z < 0 ? skin : skin;
    if (plate) return (Math.abs(v.x) > 0.15 * K && v.y > shoulderY - 0.12) ? MAIL : color;
    if (mail) return (Math.abs(v.x) > 0.16 * K && v.y > shoulderY - 0.14) ? MAIL : color;
    return color;
  };
  b.add(torso, color, torsoW, v => (plate || mail) && Math.abs(v.x) > 0.15 * K && v.y > shoulderY - 0.14 ? 0.55 : 0, torsoColor);
  if (troll) {
    // pot belly and hump
    b.add(place(ell(0.2, 0.17, 0.16), [0, H + 0.13, 0.07]), skin, torsoW);
    b.add(place(ell(0.2, 0.13, 0.13), [0, H + 0.48, -0.08]), skin, ABS(B.chest));
    b.add(place(lathe([[0.2, 0.05], [0.24, -0.05], [0.3, -0.3]], 12), [0, H, 0], [0, 0, 0], [1.1, 1, 0.95]), 0x5a4630, skirtW(H, 0.3, 0.5));
    // bone necklace
    for (let i = 0; i < 7; i++) { const a = -1.2 + i * 0.4; b.add(place(new THREE.ConeGeometry(0.02, 0.09, 5), [Math.sin(a) * 0.15, H + 0.53, Math.cos(a) * 0.13 + 0.02], [Math.PI, 0, 0]), 0xe8dcc0, ABS(B.chest)); }
  }
  // chest emblem (a chevron in the trim colour) and a hem stripe
  if ((plate || mail) && !troll) {
    const z = 0.163 * tZ + 0.006;
    [-1, 1].forEach(s => b.add(place(rbox(0.13, 0.03, 0.012), [s * 0.05, H + 0.37, z], [0, 0, s * 0.6]), trim, ABS(B.chest)));
    b.add(place(rbox(0.028, 0.16, 0.012), [0, H + 0.2, 0.15 * tZ + 0.012]), trim, torsoW);
  }
  if (plate) {
    // gorget: three steel rings at the neck
    b.add(lathe([[0.075, H + 0.62], [0.12, H + 0.58], [0.19, H + 0.52], [0.2, H + 0.5]], 18).scale(1.08, 1, 0.92), STEEL, ABS(B.chest), 1);
    b.add(lathe([[0.07, H + 0.67], [0.085, H + 0.62], [0.1, H + 0.6]], 14), STEEL, ABS(B.neck), 1);
  }
  if (leather) {
    // laced jerkin front and a shoulder mantle
    b.add(place(rbox(0.02, 0.32, 0.012), [0, H + 0.3, 0.165 * tZ + 0.004]), DLEATHER, torsoW);
    if (!o.hood) b.add(lathe([[0.09, H + 0.6], [0.2, H + 0.54], [0.26, H + 0.44]], 16).scale(1.05, 1, 0.9), o.mantle ?? DLEATHER, ABS(B.chest));
  }

  // ---- belt
  if (!robe && !gown) {
    b.add(new THREE.TorusGeometry(0.163, 0.022, 6, 22).rotateX(Math.PI / 2).scale(tX, 1, tZ).translate(0, H + 0.06, 0), LEATHER, torsoW);
    b.add(place(rbox(0.06, 0.05, 0.02), [0, H + 0.06, 0.165 * tZ + 0.01]), troll ? 0x8a7a5a : 0xd6b25a, torsoW, 0.8);
    if (!troll) b.add(place(rbox(0.07, 0.09, 0.05), [0.13 * K, H + 0.0, 0.08], [0, 0.6, 0]), LEATHER, ABS(B.hips));
  }

  // ---- skirts below the waist
  if (plate || mail) {
    b.add(lathe([[0.168 * K, H + 0.07], [0.18 * K, H - 0.04], [0.21 * K, H - 0.18], [0.235 * K, H - 0.3]], 20), MAIL, skirtW(H, 0.34), 0.5);
    // surcoat flaps, front and back, slit at the sides, trimmed at the hem
    const flap = (front) => {
      const ps = front ? -1.05 : Math.PI - 1.05, len = 2.1;
      const bone = front ? B.tabF : B.tabB, bz = M[bone];
      const g = lathe([[0.172 * K, H + 0.04], [0.19 * K, H - 0.1], [0.23 * K, H - 0.3], [0.245 * K, H - 0.37], [0.246 * K, H - 0.375], [0.255 * K, H - 0.43]], 10, ps, len);
      g.translate(0, 0, 0);
      b.add(g, color, v => [[bone, sstep(H + 0.05, H - 0.1, v.y)], [B.hips, 1 - sstep(H + 0.05, H - 0.1, v.y)]], 0, v => v.y < H - 0.372 ? trim : color);
      void bz;
    };
    flap(true); flap(false);
  } else if (leather) {
    b.add(lathe([[0.168 * K, H + 0.07], [0.19 * K, H - 0.08], [0.23 * K, H - 0.26]], 18), o.color, skirtW(H, 0.28), 0, v => v.y < H - 0.22 ? DLEATHER : o.color);
  } else if (robe || gown) {
    // a long robe or gown down to the ankles; hem is ragged for wraiths
    const prof = gown ? [[0.15, H + 0.08], [0.2, H - 0.1], [0.3, H - 0.5], [0.345, 0.13], [0.346, 0.12], [0.36, 0.02]] : [[0.16, H + 0.08], [0.19, H - 0.1], [0.25, H - 0.5], [0.29, 0.17], [0.291, 0.16], [0.3, 0.06]];
    const g = lathe(prof, 22, 0, Math.PI * 2);
    if (o.ragged) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.2) p.setY(i, p.getY(i) + (Math.sin(i * 2.7) * 0.5 + 0.5) * 0.2); }
    b.add(g, color, v => { const t = Math.max(0, Math.min(1, (H - v.y) / 0.9)) * 0.75, s = sstep(-0.1, 0.1, v.x); return [[B.hips, 1 - t], [B.thighL, t * s], [B.thighR, t * (1 - s)]]; }, 0, v => v.y < 0.165 - (gown ? 0.04 : 0) + (o.ragged ? 0.2 : 0) ? trim : color);
    b.add(new THREE.TorusGeometry(0.155, 0.02, 6, 20).rotateX(Math.PI / 2).scale(tX, 1, tZ).translate(0, H + 0.07, 0), trim, torsoW);
  } else if (troll) {
    // loincloth flaps
    b.add(place(rbox(0.2, 0.32, 0.02), [0, -0.16, 0], [0, 0, 0]), 0x5a4630, B.tabF);
    b.add(place(rbox(0.24, 0.3, 0.02), [0, -0.15, 0]), 0x5a4630, B.tabB);
  }

  // ---- arms
  [[B.upperR, B.foreR, B.handR, -1], [B.upperL, B.foreL, B.handL, 1]].forEach(([u, f, h, s]) => {
    const ur = (troll ? 0.085 : 0.058) * (troll ? 1 : K);
    b.add(capsule(ur, D.upper - ur * 1.2), troll ? skin : clothArm, u, plate || mail ? 0.45 : 0);
    b.add(place(ell(ur * 1.25, ur * 1.1, ur * 1.25), [0, -0.01, 0]), troll ? skin : clothArm, [[u, 0.7], [B.chest, 0.3]], plate || mail ? 0.45 : 0, null, u);
    b.add(capsule(ur * 0.88, D.fore - ur * 1.1), troll ? skin : leather || robe || gown ? clothArm : MAIL, f, plate || mail ? 0.45 : 0);
    if (plate) {
      // layered pauldron, rerebrace, couter with a side fan, vambrace
      for (let i = 0; i < 3; i++) b.add(place(cap(0.118 - i * 0.006, 0.085, 0.112 - i * 0.004, i ? 0.6 : 0, i ? 0.75 : 1.4, 16, 6), [s * 0.022, 0.035 - i * 0.045, 0], [0, 0, -s * 0.38]), i ? DSTEEL : STEEL, u, 1);
      b.add(tube(0.068, 0.062, 0.15, 12, true).translate(0, -0.1, 0), STEEL, u, 1);
      b.add(place(ell(0.058, 0.058, 0.058), [0, 0.005, -0.012]), STEEL, f, 1);
      b.add(place(new THREE.CylinderGeometry(0.06, 0.06, 0.012, 12), [s * 0.04, 0.005, -0.01], [0, 0, Math.PI / 2]), DSTEEL, f, 1);
      b.add(tube(0.058, 0.05, 0.19, 12, true).translate(0, -0.05, 0), STEEL, f, 1);
    } else if (mail) {
      b.add(tube(0.06, 0.054, 0.12, 10, true).translate(0, -0.12, 0), LEATHER, f, 0);
    } else if (robe || gown) {
      b.add(tube(0.07, 0.11, 0.18, 12, true).translate(0, -0.1, 0), color, f, 0, () => color);
    }
    // hand: gauntlet or bare
    const gaunt = plate || mail;
    const hc = troll ? skin : gaunt ? (plate ? STEEL : LEATHER) : leather ? DLEATHER : skin;
    const hk = troll ? 1.7 : 1;
    b.add(place(tube(0.05, 0.066, 0.07, 12, true), [0, 0.035, 0]), gaunt ? hc : hc, h, plate ? 1 : 0);
    b.add(place(ell(0.045 * hk, 0.055 * hk, 0.05 * hk), [0, -0.045 * hk, 0.008]), hc, h, plate ? 1 : 0);
    b.add(place(ell(0.048 * hk, 0.03 * hk, 0.052 * hk), [0, -0.085 * hk, 0.012]), plate ? DSTEEL : hc, h, plate ? 1 : 0);
    b.add(place(capsule(0.016 * hk, 0.03 * hk, 6), [0, -0.03 * hk, 0.05 * hk], [-0.9, 0, 0]), hc, h, plate ? 1 : 0);
    if (troll) [-1, 0, 1].forEach(k => b.add(place(new THREE.ConeGeometry(0.014, 0.05, 5), [k * 0.03, -0.17, 0.02], [Math.PI, 0, 0]), 0xd8cbb0, h));
  });

  // ---- legs
  [[B.thighR, B.shinR, B.footR, -1], [B.thighL, B.shinL, B.footL, 1]].forEach(([t, sh, ft, s]) => {
    const tr = (troll ? 0.115 : 0.078) * (troll ? 1 : K);
    const legC = troll ? skin : plate ? 0x55504a : mail ? MAIL : leather ? (o.legs ?? 0x4a3d30) : HOSE;
    b.add(capsule(tr, D.thigh - tr * 1.3), legC, t, mail ? 0.4 : 0);
    b.add(place(ell(tr * 1.2, tr * 1.1, tr * 1.2), [0, -0.01, 0]), legC, [[t, 0.6], [B.hips, 0.4]], 0, null, t);
    b.add(capsule(tr * 0.78, D.shin - tr * 0.9), legC, sh, mail ? 0.4 : 0);
    if (plate) {
      b.add(lathe([[0.087, 0], [0.09, -0.14], [0.08, -0.3], [0.072, -0.34]], 12, -2.3, 4.6).translate(0, -0.03, 0.004), STEEL, t, 1);
      b.add(place(ell(0.062, 0.06, 0.055), [0, 0.0, 0.03]), STEEL, sh, 1);
      b.add(place(new THREE.CylinderGeometry(0.05, 0.05, 0.012, 12), [s * 0.055, 0, 0.012], [0, 0, Math.PI / 2]), DSTEEL, sh, 1);
      b.add(tube(0.068, 0.054, 0.37, 12, true).translate(0, -0.05, 0), STEEL, sh, 1);
    } else if (!troll && !robe && !gown) {
      // boots up to the calf
      b.add(tube(0.066, 0.058, 0.2, 12).translate(0, -D.shin + 0.21, 0), leather ? DLEATHER : LEATHER, sh);
      b.add(place(new THREE.TorusGeometry(0.066, 0.014, 5, 14), [0, -D.shin + 0.21, 0], [Math.PI / 2, 0, 0]), leather ? DLEATHER : LEATHER, sh);
      if (mail) b.add(tube(0.07, 0.06, 0.16, 12, true).translate(0, -0.1, 0.004), STEEL, sh, 1);
    }
    // foot
    const fc = troll ? skin : plate ? STEEL : leather ? DLEATHER : LEATHER;
    const fk = troll ? 1.5 : 1;
    if (plate) {
      for (let i = 0; i < 3; i++) b.add(place(cap(0.056, 0.05, 0.075, 0, 1.5, 12, 5), [0, -0.045, 0.03 + i * 0.045], [0, 0, 0], [1 - i * 0.06, 1 - i * 0.12, 1]), i % 2 ? DSTEEL : STEEL, ft, 1);
      b.add(place(ell(0.05, 0.025, 0.06), [0, -0.075, 0.13]), STEEL, ft, 1);
      b.add(place(ell(0.055, 0.05, 0.06), [0, -0.03, -0.01]), DSTEEL, ft, 1);
    } else {
      b.add(place(ell(0.055 * fk, 0.05 * fk, 0.12 * fk), [0, -0.045, 0.06 * fk]), fc, ft, 0);
      b.add(place(rbox(0.1 * fk, 0.02, 0.22 * fk), [0, -0.085, 0.06 * fk]), troll ? skin : DLEATHER, ft);
      if (troll) [-1, 0, 1].forEach(k => b.add(place(ell(0.025, 0.025, 0.03), [k * 0.045, -0.07, 0.22]), 0xd8cbb0, ft));
    }
  });

  // ---- head
  const hb = B.head;
  const face = (opts = {}) => {
    const hs = troll ? 1.25 : 1;
    b.add(place(ell(0.105 * hs, 0.125 * hs, 0.115 * hs), [0, 0.13, 0.005]), skin, hb);
    b.add(place(ell(0.085 * hs, 0.06 * hs, 0.09 * hs), [0, 0.06, 0.03]), skin, hb);           // jaw
    b.add(place(new THREE.ConeGeometry(0.022 * hs, 0.06 * hs, 6), [0, 0.12, 0.125 * hs], [Math.PI / 2 - 0.25, 0, 0]), skin, hb); // nose
    [-1, 1].forEach(s => {
      b.add(place(ell(0.017, 0.012, 0.01), [s * 0.04 * hs, 0.145, 0.105 * hs]), troll ? 0xffd24a : DARK, hb);
      b.add(place(ell(0.035, 0.01, 0.015), [s * 0.04 * hs, 0.168, 0.106 * hs], [0, 0, -s * 0.15]), troll ? 0x3a3a2a : (o.hair ?? 0x4a3020), hb);
      b.add(place(ell(0.018, 0.032, 0.02), [s * 0.105 * hs, 0.13, 0]), skin, hb);
      if (troll) b.add(place(new THREE.ConeGeometry(0.018, 0.08, 6), [s * 0.04, 0.06, 0.12], [-0.4, 0, s * 0.2]), 0xe8dcc0, hb);
    });
    if (!opts.noHair) b.add(place(cap(0.118 * hs, 0.11 * hs, 0.125 * hs, 0, 1.55, 16, 6), [0, 0.15, -0.008], [-0.25, 0, 0]), hair, hb);
    if (o.beard) b.add(place(ell(0.07, 0.07, 0.06), [0, 0.04, 0.07]), hair, hb);
    if (o.longHair) b.add(place(ell(0.12, 0.2, 0.08), [0, 0.02, -0.07]), hair, [[hb, 0.5], [B.neck, 0.5]], 0, null, hb);
  };
  const greatHelm = () => {
    const hm = o.helmColor ?? STEEL;
    b.add(place(lathe([[0.0, 0.33], [0.06, 0.32], [0.11, 0.285], [0.138, 0.225], [0.146, 0.14], [0.143, 0.06], [0.135, 0.0], [0.125, -0.04]], 20), [0, 0, 0], [0, 0, 0], [0.94, 1, 1.1]), hm, hb, 1);
    b.add(place(new THREE.ConeGeometry(0.105, 0.11, 12, 1, true), [0, 0.11, 0.135], [Math.PI / 2, 0, 0], [1, 1, 0.75]), DSTEEL, hb, 1); // visor snout
    b.add(place(new THREE.TorusGeometry(0.152, 0.011, 4, 18, 1.5), [0, 0.18, 0], [Math.PI / 2, 0, Math.PI / 2 - 0.75], [0.95, 1.12, 1]), DARK, hb, 0); // eye slit
    for (let i = 0; i < 3; i++) for (let j = -1; j <= 1; j += 2) b.add(place(ell(0.006, 0.006, 0.004), [j * (0.025 + i * 0.012), 0.08 + i * 0.012, 0.185]), DARK, hb);
    b.add(place(new THREE.TorusGeometry(0.15, 0.012, 5, 16, Math.PI), [0, 0.165, 0], [0, Math.PI / 2, 0], [1, 1.1, 1.08]), o.trim, hb, 1); // crest
    b.add(lathe([[0.125, -0.02], [0.15, -0.08], [0.2, -0.13]], 16).scale(1.05, 1, 0.95), MAIL, B.neck, 0.5);
  };
  const nasalHelm = () => {
    face({ noHair: true });
    const hm = o.helmColor ?? STEEL;
    b.add(lathe([[0.0, 0.34], [0.05, 0.31], [0.1, 0.25], [0.128, 0.19], [0.135, 0.15], [0.14, 0.145]], 18).scale(1, 1, 1.08), hm, hb, 1);
    b.add(new THREE.TorusGeometry(0.135, 0.012, 5, 20).rotateX(Math.PI / 2).scale(1, 1, 1.08).translate(0, 0.15, 0), DSTEEL, hb, 1);
    b.add(place(rbox(0.018, 0.08, 0.012), [0, 0.12, 0.148]), hm, hb, 1);
    // mail coif around the face and neck
    b.add(lathe([[0.135, 0.16], [0.135, 0.06], [0.13, 0.0], [0.15, -0.07], [0.2, -0.13]], 18, 0.75, Math.PI * 2 - 1.5).scale(1, 1, 1.05), MAIL, v => v.y > M[hb][1] ? [[hb, 1]] : [[B.neck, 1]], 0.5, null, hb);
  };
  const kettleHelm = () => {
    face({ noHair: false });
    b.add(cap(0.13, 0.13, 0.14, 0, 1.5, 18, 6).translate(0, 0.17, 0), o.helmColor ?? DSTEEL, hb, 1);
    b.add(lathe([[0.13, 0.18], [0.2, 0.15], [0.215, 0.13]], 20).scale(1, 1, 1.06), o.helmColor ?? DSTEEL, hb, 1);
  };
  const hood = () => {
    face({ noHair: true });
    const hc = o.hood;
    b.add(lathe([[0.0, 0.31], [0.08, 0.3], [0.135, 0.25], [0.155, 0.15], [0.15, 0.05], [0.16, -0.04], [0.2, -0.1]], 18, 0.85, Math.PI * 2 - 1.7).scale(1, 1, 1.08), hc, v => v.y > M[hb][1] - 0.02 ? [[hb, 1]] : [[B.neck, 0.5], [hb, 0.5]], 0, null, hb);
    b.add(place(new THREE.ConeGeometry(0.06, 0.16, 8), [0, 0.18, -0.15], [-2.2, 0, 0]), hc, hb); // hood tail
    b.add(lathe([[0.1, H + 0.62], [0.2, H + 0.56], [0.28, H + 0.43], [0.3, H + 0.36]], 18).scale(1.08 * K, 1, 0.92 * K), hc, ABS(B.chest));
  };
  if (troll) {
    face({ noHair: true });
    b.add(place(ell(0.13, 0.04, 0.07), [0, 0.2, 0.1]), new THREE.Color(skin).multiplyScalar(0.8).getHex(), hb);   // heavy brow
    b.add(place(cap(0.1, 0.05, 0.1, 0, 1.2, 10, 4), [0, 0.215, -0.05], [-0.5, 0, 0]), hair, hb);                     // a scrubby tuft
  }
  else if (o.hood) hood();
  else if (o.helm === false) face();
  else if (o.helmStyle === 'kettle') kettleHelm();
  else if (o.helmStyle === 'nasal') nasalHelm();
  else greatHelm();
  if (o.crown) {
    const cy = o.helm === false || o.hood ? 0.25 : 0.27;
    b.add(new THREE.CylinderGeometry(0.135, 0.13, 0.05, 16, 1, true).translate(0, cy, 0), 0xe0b84a, hb, 1);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; b.add(place(new THREE.ConeGeometry(0.022, 0.06, 4), [Math.sin(a) * 0.135, cy + 0.05, Math.cos(a) * 0.135]), 0xe0b84a, hb, 1); }
  }
  if (o.plume && o.helm !== false && !o.hood && o.helmStyle !== 'nasal' && o.helmStyle !== 'kettle') {
    // a feather tuft that trails back from the crest
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      b.add(place(ell(0.045 - t * 0.012, 0.03, 0.07), [0, 0.02 + Math.sin(t * 2.2) * 0.08 - t * t * 0.1, -t * 0.26], [0.4 + t * 0.8, 0, 0]), o.plume, B.plume);
    }
  }
  if (!o.hood && o.helm !== false && !troll) {
    // neck under the helm
    b.add(tube(0.06, 0.07, 0.12, 10).translate(0, 0.1, 0), plate ? STEEL : MAIL, B.neck, 0.6);
  } else b.add(tube(0.055 * (troll ? 1.8 : 1), 0.065 * (troll ? 1.8 : 1), 0.13, 10).translate(0, 0.1, 0), skin, B.neck);

  // ---- cape
  if (o.cape) {
    const top = M[B.capeA][1], bot = 0.36, rows = 14, cols = 8;
    const g = new THREE.PlaneGeometry(1, 1, cols, rows);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i), v = p.getY(i) + 0.5;   // v: 0 bottom .. 1 top
      const y = bot + (top - bot) * v, w = (0.17 + (1 - v) * 0.09) * K;
      const x = u * 2 * w, z = M[B.capeA][2] + 0.01 + (1 - Math.cos(u * Math.PI)) * 0.06 * K - (1 - v) * 0.02;
      p.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    const yA = M[B.capeA][1], yB = M[B.capeB][1], yC = M[B.capeC][1];
    b.add(g, o.cape, v => {
      if (v.y > yB) { const t = (v.y - yB) / (yA - yB); return [[B.capeA, t], [B.capeB, 1 - t]]; }
      if (v.y > yC) { const t = (v.y - yC) / (yB - yC); return [[B.capeB, t], [B.capeC, 1 - t]]; }
      return [[B.capeC, 1]];
    }, 0, v => v.y < bot + 0.04 ? o.trim : o.cape);
    b.add(place(ell(0.035, 0.035, 0.02), [-0.17 * K, top - 0.02, M[B.capeA][2] + 0.03]), 0xd6b25a, ABS(B.chest), 1);
    b.add(place(ell(0.035, 0.035, 0.02), [0.17 * K, top - 0.02, M[B.capeA][2] + 0.03]), 0xd6b25a, ABS(B.chest), 1);
  }
  // ---- quiver on the back
  if (o.quiver) {
    b.add(place(tube(0.05, 0.045, 0.5, 10), [0.08, H + 0.62, -0.2], [0.35, 0, -0.3]), LEATHER, ABS(B.chest));
    for (let i = 0; i < 4; i++) b.add(place(new THREE.ConeGeometry(0.02, 0.08, 4), [0.12 + (i % 2) * 0.03 - 0.015, H + 0.68 + (i >> 1) * 0.02, -0.23 - (i % 2) * 0.02], [0.35, 0, -0.3]), 0xe8e0cc, ABS(B.chest));
  }

  // ---- shield (skinned to its own bone, faces +X at bind)
  if (o.shield !== false) {
    const sh = new THREE.Shape();
    const w = 0.28, top = 0.36;
    sh.moveTo(-w, top); sh.lineTo(w, top); sh.lineTo(w, 0.02); sh.quadraticCurveTo(w * 0.85, -0.3, 0, -0.44); sh.quadraticCurveTo(-w * 0.85, -0.3, -w, 0.02); sh.closePath();
    const bend = g => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setX(i, p.getX(i) + 0.055 * (1 - (z / w) ** 2)); } g.computeVertexNormals(); return g; };
    const mk = (s, d, off, scale = 1) => bend(place(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 6 }), [off, 0, 0], [0, Math.PI / 2, 0], [scale, scale, 1]));
    b.add(mk(sh, 0.03, -0.01, 1.06), DSTEEL, B.shield, 1);                     // steel rim
    b.add(mk(sh, 0.035, 0.0), o.shieldColor ?? o.trim, B.shield, 0.1);           // field
    // the house colour as a cross over the field
    const cross = new THREE.Shape(); const cw = 0.055;
    cross.moveTo(-cw, top - 0.02); cross.lineTo(cw, top - 0.02); cross.lineTo(cw, 0.12); cross.lineTo(w - 0.03, 0.12); cross.lineTo(w - 0.03, 0.12 - cw * 2); cross.lineTo(cw, 0.12 - cw * 2); cross.lineTo(cw, -0.38); cross.lineTo(-cw, -0.38); cross.lineTo(-cw, 0.12 - cw * 2); cross.lineTo(-w + 0.03, 0.12 - cw * 2); cross.lineTo(-w + 0.03, 0.12); cross.lineTo(-cw, 0.12); cross.closePath();
    b.add(mk(cross, 0.01, 0.034), color, B.shield, 0.1);
    b.add(place(cap(0.05, 0.03, 0.05, 0, 1.5, 12, 4), [0.1, 0.02, 0], [0, 0, -Math.PI / 2]), STEEL, B.shield, 1);
    b.add(place(rbox(0.03, 0.2, 0.05), [-0.02, 0.02, 0]), LEATHER, B.shield);    // the arm straps
  }
  const geo = b.geometry();
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.9 * K);
  geo.boundingBox = new THREE.Box3(new THREE.Vector3(-1.2 * K, -0.2, -1.2 * K), new THREE.Vector3(1.2 * K, 2.4, 1.2 * K));
  return { geo, D, M };
}

// ---------------------------------------------------------------- weapons
// Built along +Z (the blade), edge plane Y–Z, grip at the origin.
function buildWeapon(kind, o) {
  const b = new Builder([[0, 0, 0]]);
  const trim = o.trim ?? 0xd6aa4a, blade = 0xd2d9e0, wood = 0x6b4a2b;
  const tip = new THREE.Vector3(0, 0, 1), base = new THREE.Vector3(0, 0, 0.1);
  const bladeGeo = (len, w, th, z0) => {
    // a diamond-section blade that tapers to a point
    const g = new THREE.CylinderGeometry(1, 1, len, 4, 6);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / len + 0.5;            // 0 at the guard, 1 at the point
      const k = y > 0.86 ? Math.max(0.02, (1 - y) / 0.14) : 1 - y * 0.25;
      p.setXYZ(i, p.getX(i) * th * k, p.getZ(i) * w * k, z0 + y * len);
    }
    g.computeVertexNormals();
    return g;
  };
  if (kind === 'sword' || kind === 'greatsword') {
    const G = kind === 'greatsword';
    const len = G ? 1.35 : 0.98, gl = G ? 0.28 : 0.16;
    b.add(new THREE.CylinderGeometry(0.02, 0.022, gl, 8).rotateX(Math.PI / 2).translate(0, 0, gl / 2 - 0.08), 0x3a2618, 0);
    b.add(place(ell(0.034, 0.034, 0.03), [0, 0, -0.1]), trim, 0, 1);
    b.add(place(rbox(0.035, G ? 0.36 : 0.24, 0.035), [0, 0, gl - 0.07]), trim, 0, 1);
    [-1, 1].forEach(s => b.add(place(ell(0.024, 0.024, 0.024), [0, s * (G ? 0.18 : 0.12), gl - 0.07]), trim, 0, 1));
    b.add(bladeGeo(len, G ? 0.058 : 0.046, 0.012, gl - 0.05), blade, 0, 1);
    b.add(place(rbox(0.004, 0.012, len * 0.7), [0.009, 0, gl + len * 0.35 - 0.05]), 0x8a929c, 0, 1);
    b.add(place(rbox(0.004, 0.012, len * 0.7), [-0.009, 0, gl + len * 0.35 - 0.05]), 0x8a929c, 0, 1);
    tip.set(0, 0, gl - 0.05 + len); base.set(0, 0, gl);
  } else if (kind === 'axe') {
    b.add(new THREE.CylinderGeometry(0.02, 0.024, 0.95, 8).rotateX(Math.PI / 2).translate(0, 0, 0.3), wood, 0);
    const s = new THREE.Shape();
    s.moveTo(0, 0.03); s.lineTo(-0.07, 0.05); s.quadraticCurveTo(-0.2, 0.08, -0.25, 0.14); s.quadraticCurveTo(-0.3, 0.0, -0.25, -0.18); s.quadraticCurveTo(-0.14, -0.14, -0.06, -0.06); s.lineTo(0, -0.04); s.closePath();
    // shape x -> along -Y (edge), shape y -> along +Z
    b.add(place(new THREE.ExtrudeGeometry(s, { depth: 0.018, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 1 }), [-0.009, 0, 0.66], [0, -Math.PI / 2, -Math.PI / 2]), blade, 0, 1);
    b.add(place(rbox(0.05, 0.06, 0.08), [0, 0, 0.7]), DSTEEL, 0, 1);
    tip.set(0, -0.25, 0.7); base.set(0, 0, 0.3);
  } else if (kind === 'spear') {
    b.add(new THREE.CylinderGeometry(0.018, 0.02, 2.1, 8).rotateX(Math.PI / 2).translate(0, 0, 0.45), wood, 0);
    b.add(place(new THREE.ConeGeometry(0.04, 0.3, 4), [0, 0, 1.65], [Math.PI / 2, 0, 0], [0.4, 1, 1]), blade, 0, 1);
    b.add(place(new THREE.ConeGeometry(0.04, 0.08, 4), [0, 0, 1.47], [-Math.PI / 2, 0, 0], [0.4, 1, 1]), blade, 0, 1);
    b.add(place(new THREE.CylinderGeometry(0.024, 0.024, 0.06, 8), [0, 0, 1.44], [Math.PI / 2, 0, 0]), DSTEEL, 0, 1);
    tip.set(0, 0, 1.8); base.set(0, 0, 1.0);
  } else if (kind === 'club') {
    const g = new THREE.CylinderGeometry(0.11, 0.035, 1.0, 9, 4).rotateX(Math.PI / 2).translate(0, 0, 0.42);
    b.add(g, 0x6a5038, 0);
    for (let i = 0; i < 6; i++) { const a = i * 1.7; b.add(place(ell(0.045, 0.045, 0.045), [Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.7 + (i % 3) * 0.08]), 0x5a4430, 0); }
    tip.set(0, 0, 0.92); base.set(0, 0, 0.3);
  } else if (kind === 'staff') {
    b.add(new THREE.CylinderGeometry(0.02, 0.024, 1.7, 8).rotateX(Math.PI / 2).translate(0, 0, 0.35), 0x4a3a5a, 0);
    for (let i = 0; i < 3; i++) b.add(place(new THREE.TorusGeometry(0.05, 0.012, 5, 10), [0, 0, 1.12 + i * 0.03], [0, 0, i]), trim, 0, 1);
    tip.set(0, 0, 1.3); base.set(0, 0, 0.6);
  } else if (kind === 'bow') {
    // limbs along Z, string on the +Y side (towards the archer)
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.08, -0.62), new THREE.Vector3(0, -0.22, 0), new THREE.Vector3(0, 0.08, 0.62));
    b.add(new THREE.TubeGeometry(curve, 16, 0.017, 6), 0x7a5232, 0);
    b.add(new THREE.CylinderGeometry(0.003, 0.003, 1.24, 3).rotateX(Math.PI / 2).translate(0, 0.08, 0), 0xe8e0cc, 0);
    b.add(place(tube(0.026, 0.026, 0.12, 8), [0, -0.05, 0.06], [Math.PI / 2, 0, 0]), LEATHER, 0);
    tip.set(0, 0.08, 0.6); base.set(0, 0, 0);
  }
  if (b.n === 0) return null;
  const g = b.geometry();
  g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight');
  g.computeBoundingSphere();
  return { geo: g, tip, base };
}

// ---------------------------------------------------------------- the rig
const geoCache = new Map(), wpnCache = new Map();
export const BONE_NAMES = Object.keys(B);

// opts: { color, trim, armor: plate|mail|leather|robe|gown, build: human|troll|slim,
//   helm, helmStyle: great|nasal|kettle, hood, crown, plume, cape, shield, weapon,
//   skin, hair, beard, longHair, quiver, ragged, scale }
export function makeCharacter(o) {
  const key = JSON.stringify({ ...o, weapon: 0, scale: 0 });
  let body = geoCache.get(key);
  if (!body) { body = buildBody(o); geoCache.set(key, body); }
  const { geo, D } = body;
  const P = bindPositions(D);
  const bones = P.map((p, i) => { const bn = new THREE.Bone(); bn.name = BONE_NAMES[i]; bn.position.set(...p); return bn; });
  bones.forEach((bn, i) => { if (PARENT[i] >= 0) bones[PARENT[i]].add(bn); });
  const root = new THREE.Group(), rig = new THREE.Group();
  root.add(rig); rig.add(bones[0]);
  rig.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);
  const material = charMaterial();
  const mesh = new THREE.SkinnedMesh(geo, material);
  mesh.castShadow = true;
  // fixed bounds (skipping a per-vertex skinning pass on first cull)
  mesh.boundingSphere = geo.boundingSphere.clone(); mesh.boundingBox = geo.boundingBox.clone();
  rig.add(mesh);
  mesh.bind(skeleton, new THREE.Matrix4());
  const ch = new CharRig(root, rig, bones, D, mesh, material, o);
  ch.setWeapon(o.weapon ?? 'sword', o);
  rig.scale.setScalar((o.scale ?? 1) * 1.1);
  root.userData.rig = rig; root.userData.char = ch;
  return root;
}

const tv = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const tq = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
const tm = new THREE.Matrix4(), te = new THREE.Euler();
const UP = new THREE.Vector3(0, 1, 0);
const qE = (q, x, y, z, order = 'YXZ') => q.setFromEuler(te.set(x, y, z, order));

// Sets a bone's model-space orientation from a limb running p -> q, bending about m.
function limbQuat(out, p, q, m) {
  const Y = tv[5].subVectors(p, q).normalize();
  const X = tv[6].copy(m); const Z = tv[7].crossVectors(X, Y).normalize(); X.crossVectors(Y, Z);
  tm.makeBasis(X, Y, Z); return out.setFromRotationMatrix(tm);
}

export class CharRig {
  constructor(root, rig, bones, D, mesh, material, o) {
    Object.assign(this, { root, rig, bones, D, mesh, material, o });
    this.q = { hips: new THREE.Quaternion(), spine: new THREE.Quaternion(), chest: new THREE.Quaternion(), upperR: new THREE.Quaternion(), foreR: new THREE.Quaternion(), handR: new THREE.Quaternion(), upperL: new THREE.Quaternion(), foreL: new THREE.Quaternion(), handL: new THREE.Quaternion(), thighR: new THREE.Quaternion(), shinR: new THREE.Quaternion(), thighL: new THREE.Quaternion(), shinL: new THREE.Quaternion(), neck: new THREE.Quaternion() };
    this.pHips = new THREE.Vector3(); this.pChest = new THREE.Vector3(); this.pSpine = new THREE.Vector3();
    this.gripR = new THREE.Vector3(); this.bladeR = new THREE.Vector3(0, 0, 1);
    this.thighAng = { L: 0, R: 0 };
    this.hasShield = o.shield !== false;
    this.armK = (D.upper + D.fore) / 0.57;
    this.legK = (D.thigh + D.shin) / 0.87;
  }
  setWeapon(kind, o = this.o) {
    if (this.wpn) { this.wpn.parent.remove(this.wpn); this.wpn = null; }
    if (this.glow) { this.glow.parent && this.glow.parent.remove(this.glow); this.glow = null; }
    this.weaponKind = kind;
    const ck = kind + (o.trim ?? '');
    let w = wpnCache.get(ck);
    if (w === undefined) { w = buildWeapon(kind, o); wpnCache.set(ck, w); }
    this.twoHand = kind === 'greatsword' || (kind === 'spear' && !this.hasShield);
    this.bow = kind === 'bow';
    if (!w) return;
    const m = new THREE.Mesh(w.geo, this.material); m.castShadow = true;
    m.position.set(0, -this.D.grip, 0.01);
    const hand = this.bow ? this.bones[B.handL] : this.bones[B.handR];
    hand.add(m); this.wpn = m;
    this.tip = new THREE.Object3D(); this.tip.position.copy(w.tip); m.add(this.tip);
    this.base = new THREE.Object3D(); this.base.position.copy(w.base); m.add(this.base);
    if (kind === 'staff') {
      this.glow = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 1), new THREE.MeshBasicMaterial({ color: 0xff8a3a }));
      this.glow.position.set(0, 0, 1.24); m.add(this.glow);
    }
  }

  // Applies a pose (see anim.js for the channels) to the skeleton.
  apply(P, sec = {}) {
    const D = this.D, bn = this.bones, Q = this.q;
    // ---- trunk (forward kinematics, model space)
    const hipsPos = this.pHips.set(P.hx, D.H + P.hy, P.hz);
    qE(Q.hips, P.hpitch, P.hyaw, P.hroll);
    bn[B.hips].position.copy(hipsPos); bn[B.hips].quaternion.copy(Q.hips);
    qE(tq[0], P.spitch + D.hunch * 0.5, P.syaw, P.sroll); bn[B.spine].quaternion.copy(tq[0]);
    Q.spine.multiplyQuaternions(Q.hips, tq[0]);
    this.pSpine.set(0, D.spine, 0).applyQuaternion(Q.hips).add(hipsPos);
    qE(tq[1], P.cpitch + D.hunch * 0.5, P.cyaw, P.croll); bn[B.chest].quaternion.copy(tq[1]);
    Q.chest.multiplyQuaternions(Q.spine, tq[1]);
    const chestPos = this.pChest.set(0, D.chest, 0).applyQuaternion(Q.spine).add(this.pSpine);
    // head: neck takes a third of the turn; the head keeps level-ish against the hunch
    qE(tq[2], P.npitch * 0.35 - D.hunch * 0.4, P.nyaw * 0.35, 0); bn[B.neck].quaternion.copy(tq[2]);
    Q.neck.multiplyQuaternions(Q.chest, tq[2]);
    qE(tq[3], P.npitch * 0.65 - D.hunch * 0.5, P.nyaw * 0.65, P.nroll || 0); bn[B.head].quaternion.copy(tq[3]);

    // ---- arms (two-bone IK in model space)
    const AK = this.armK;
    const arm = (side, tx, ty, tz, by, bp, pole, upI, foI, haI, qU, qF, qH) => {
      tx *= AK; ty *= AK; tz *= AK;
      const S = tv[0].set(side * D.sx, D.sy, 0).applyQuaternion(Q.chest).add(chestPos);
      const T = tv[1].set(tx, ty, tz).applyQuaternion(Q.chest).add(chestPos);
      const blade = tv[2].set(Math.sin(by) * Math.cos(bp), Math.sin(bp), Math.cos(by) * Math.cos(bp)).applyQuaternion(Q.chest);
      // elbows hang back and out; "pole" swings them round the shoulder-hand axis
      const pl = tv[3].set(side * 0.55, -0.35, -1).normalize().applyQuaternion(Q.chest);
      this.solveLimb(S, T, D.upper, D.fore, pl, pole, 1, qU, qF);
      const E = tv[4];
      // hand: blade along +Z, fingers continue the forearm
      const F = tv[5].subVectors(T, E).normalize();
      const Y = tv[6].copy(F).addScaledVector(blade, -F.dot(blade)).negate();
      if (Y.lengthSq() < 1e-4) Y.set(0, 1, 0); Y.normalize();
      const Z = tv[7].copy(blade).normalize(); const X = tv[3].crossVectors(Y, Z).normalize(); Y.crossVectors(Z, X);
      tm.makeBasis(X, Y, Z); qH.setFromRotationMatrix(tm);
      bn[upI].quaternion.copy(Q.chest).invert().multiply(qU);
      bn[foI].quaternion.copy(qU).invert().multiply(qF);
      bn[haI].quaternion.copy(qF).invert().multiply(qH);
      return T;
    };
    const Tr = arm(-1, P.rx, P.ry, P.rz, P.rby, P.rbp, P.rpole, B.upperR, B.foreR, B.handR, Q.upperR, Q.foreR, Q.handR);
    // the grip point and blade direction of the right hand, for two-handed weapons
    this.gripR.set(0, -D.grip, 0).applyQuaternion(Q.handR).add(Tr);
    this.bladeR.set(0, 0, 1).applyQuaternion(Q.handR);
    let lx = P.lx, ly = P.ly, lz = P.lz, lby = P.lby, lbp = P.lbp;
    const two = this.twoHand && (P.two ?? 1) > 0.01;
    if (two) {
      // left hand slides onto the grip below the right
      const k = P.two ?? 1;
      const g = tv[0].copy(this.gripR).addScaledVector(this.bladeR, this.weaponKind === 'spear' ? -0.38 : -0.14);
      // into chest space
      g.sub(chestPos).applyQuaternion(tq[4].copy(Q.chest).invert());
      g.multiplyScalar(1 / this.armK);
      const bl = tv[1].copy(this.bladeR).applyQuaternion(tq[4]);
      lx += (g.x - lx) * k; ly += (g.y - ly) * k; lz += (g.z - lz) * k;
      lby += (Math.atan2(bl.x, bl.z) - lby) * k; lbp += (Math.asin(Math.max(-1, Math.min(1, bl.y))) - lbp) * k;
    }
    arm(1, lx, ly, lz, lby, lbp, P.lpole, B.upperL, B.foreL, B.handL, Q.upperL, Q.foreL, Q.handL);
    // shield: faces out from the forearm, kept upright
    if (this.hasShield) {
      // facing out to the side when slung, to the front when guarding
      const k = Math.max(0, Math.min(1, P.shf || 0));
      const n = tv[0].set(1, 0, 0.35).normalize().applyQuaternion(Q.chest);
      n.lerp(tv[2].set(0.15, 0.05, 1).applyQuaternion(Q.chest), k).normalize();
      const up = tv[1].copy(UP).addScaledVector(n, -n.y);
      if (up.lengthSq() < 1e-3) up.set(0, -1, 0).applyQuaternion(Q.foreL);
      up.normalize();
      const z = tv[2].crossVectors(n, up);
      tm.makeBasis(n, up, z); tq[5].setFromRotationMatrix(tm);
      bn[B.shield].quaternion.copy(Q.foreL).invert().multiply(tq[5]);
    }

    // ---- legs
    const leg = (side, fx, fy, fz, fp, fa, thI, shI, ftI, qT, qS, key) => {
      const S = tv[0].set(side * D.pw, -0.04, 0).applyQuaternion(Q.hips).add(hipsPos);
      const LK = this.legK;
      const T = tv[1].set(side * D.pw + fx * LK, D.ankle + fy * LK, fz * LK);
      const yaw = P.hyaw * 0.6 + fa;
      const pl = tv[3].set(Math.sin(yaw) + side * 0.12, 0, Math.cos(yaw)).normalize();
      this.solveLimb(S, T, D.thigh, D.shin, pl, 0, -1, qT, qS);
      bn[thI].quaternion.copy(Q.hips).invert().multiply(qT);
      bn[shI].quaternion.copy(qT).invert().multiply(qS);
      qE(tq[0], fp, yaw, 0);
      bn[ftI].quaternion.copy(qS).invert().multiply(tq[0]);
      // how far the thigh swings forward (for the tabard and skirt)
      const d = tv[2].subVectors(tv[4], S);
      this.thighAng[key] = Math.atan2(d.z * Math.cos(P.hyaw) - d.x * Math.sin(P.hyaw), -d.y);
    };
    leg(-1, P.frx, P.fry, P.frz, P.frp, P.fra, B.thighR, B.shinR, B.footR, Q.thighR, Q.shinR, 'R');
    leg(1, P.flx, P.fly, P.flz, P.flp, P.fla, B.thighL, B.shinL, B.footL, Q.thighL, Q.shinL, 'L');

    // ---- secondary: cape, tabard, plume (angles come from the animator's springs)
    bn[B.capeA].quaternion.setFromEuler(te.set(sec.capeA ?? 0.1, 0, sec.capeZ ?? 0));
    bn[B.capeB].quaternion.setFromEuler(te.set(sec.capeB ?? 0.05, 0, 0));
    bn[B.capeC].quaternion.setFromEuler(te.set(sec.capeC ?? 0.05, 0, 0));
    const fwd = Math.max(this.thighAng.L, this.thighAng.R, 0), back = Math.min(this.thighAng.L, this.thighAng.R, 0);
    bn[B.tabF].quaternion.setFromEuler(te.set(-fwd * 0.85 + (sec.tabF ?? 0), 0, 0));
    bn[B.tabB].quaternion.setFromEuler(te.set(-back * 0.85 + (sec.tabB ?? 0), 0, 0));
    bn[B.plume].quaternion.setFromEuler(te.set(sec.plume ?? 0, 0, sec.plumeZ ?? 0));
  }

  // Two-bone IK: S root, T target, lengths a, b. Writes the elbow/knee to tv[4].
  solveLimb(S, T, a, b, pole, twist, sign, qA, qB) {
    const d = tv[5].subVectors(T, S);
    let dist = d.length();
    const dir = d.multiplyScalar(1 / (dist || 1));
    dist = Math.max(Math.abs(a - b) + 0.01, Math.min(a + b - 0.002, dist));
    const cosA = (a * a + dist * dist - b * b) / (2 * a * dist), sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    const n = tv[6].copy(pole).addScaledVector(dir, -pole.dot(dir));
    if (n.lengthSq() < 1e-5) n.set(0, 0, sign > 0 ? -1 : 1).addScaledVector(dir, -dir.z);
    n.normalize();
    if (twist) n.applyAxisAngle(dir, twist);
    const E = tv[4].copy(S).addScaledVector(dir, a * cosA).addScaledVector(n, a * sinA);
    const Tc = tv[7].copy(S).addScaledVector(dir, dist);
    const m = tv[3].crossVectors(dir, n).multiplyScalar(sign).normalize();
    const mm = new THREE.Vector3().copy(m), e = new THREE.Vector3().copy(E), tc = new THREE.Vector3().copy(Tc), s0 = new THREE.Vector3().copy(S);
    limbQuat(qA, s0, e, mm);
    limbQuat(qB, e, tc, mm);
    tv[4].copy(e); T.copy(tc);
  }

  // world-space blade points for trails and glints
  bladeWorld(outBase, outTip) {
    if (!this.tip) return false;
    this.base.getWorldPosition(outBase); this.tip.getWorldPosition(outTip); return true;
  }
  flash(k) {
    if (!this.baseEm) this.baseEm = this.material.emissive.clone();
    this.material.emissive.copy(this.baseEm); this.material.emissive.r += k; this.material.emissive.g += k * 0.85; this.material.emissive.b += k * 0.7;
  }
  dispose() { releaseMaterial(this.material); }
}

// A soft sky-and-ground environment for the steel to reflect.
export function makeEnvironment(renderer) {
  const pm = new THREE.PMREMGenerator(renderer);
  const sc = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vP;
      void main(){
        float y = vP.y;
        vec3 sky = mix(vec3(0.75,0.82,0.86), vec3(0.32,0.52,0.75), smoothstep(0.0, 0.8, y));
        vec3 ground = mix(vec3(0.32,0.3,0.24), vec3(0.18,0.2,0.14), smoothstep(0.0, -0.6, y));
        vec3 c = y > 0.0 ? sky : ground;
        float sun = pow(max(dot(vP, normalize(vec3(0.4,0.8,0.35))), 0.0), 64.0);
        c += vec3(1.6,1.4,1.1) * sun;
        gl_FragColor = vec4(c, 1.0);
      }`
  });
  sc.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), mat));
  const tex = pm.fromScene(sc, 0.03).texture;
  pm.dispose();
  return tex;
}
