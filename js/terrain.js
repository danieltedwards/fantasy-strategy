// Oathbound — the island of Hallowmere as walkable 3D terrain.
// Built from the canon map (js/map.js): coastline, territory sites, roads
// between neighbouring territories, and the Crownfell volcano at the heart.
import * as THREE from 'three';

const MAP = globalThis.OB.MAP;
export const SCALE = 2.5;                       // map pixels per world unit
export const toWorld = (mx, my) => ({ x: mx / SCALE - 200, z: my / SCALE - 260 });
export const W = 400, D = 520;                 // world extent (x: -200..200, z: -260..260)
const STEP = 1.6;                               // heightmap cell size
const NX = Math.round(W / STEP) + 1, NZ = Math.round(D / STEP) + 1;
const DENS = (STEP / 2) ** 2;                  // keeps scatter density independent of grid size

export const SITES = MAP.SITES.map(s => ({ ...s, ...toWorld(s.x, s.y) }));
export const siteById = Object.fromEntries(SITES.map(s => [s.id, s]));
export const CROWN = siteById.crownfell;
const COAST = MAP.coast.map(([x, y]) => toWorld(x, y));

// ---------------------------------------------------------------- noise
function hash(x, y) {
  let h = x * 374761393 + y * 668265263;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const s = t => t * t * (3 - 2 * t);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * s(xf) + (c - a) * s(yf) + (a - b - c + d) * s(xf) * s(yf);
}
export const fbm = (x, y) => vnoise(x, y) * 0.55 + vnoise(x * 2.1, y * 2.1) * 0.3 + vnoise(x * 4.3, y * 4.3) * 0.15;

// ---------------------------------------------------------------- coast distance
function coastDist(x, z) {
  let inside = false, best = 1e9;
  for (let i = 0, j = COAST.length - 1; i < COAST.length; j = i++) {
    const a = COAST[i], b = COAST[j];
    if ((a.z > z) !== (b.z > z) && x < (b.x - a.x) * (z - a.z) / (b.z - a.z) + a.x) inside = !inside;
    const dx = b.x - a.x, dz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    const ex = a.x + t * dx - x, ez = a.z + t * dz - z;
    const d = ex * ex + ez * ez;
    if (d < best) best = d;
  }
  best = Math.sqrt(best);
  return inside ? best : -best;
}

// ---------------------------------------------------------------- roads
export const ROADS = [];
(() => {
  const seen = new Set();
  for (const [a, list] of Object.entries(MAP.adjacency)) {
    for (const b of list) {
      const key = [a, b].sort().join('|');
      if (seen.has(key) || a === 'crownfell' || b === 'crownfell') continue;
      seen.add(key);
      ROADS.push([siteById[a], siteById[b]]);
    }
  }
})();
function roadDist(x, z) {
  let best = 1e9;
  for (const [a, b] of ROADS) {
    const dx = b.x - a.x, dz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    // gentle wiggle so roads don't look ruled
    const wig = Math.sin(t * Math.PI * 3 + a.x) * 3 * Math.sin(t * Math.PI);
    const ex = a.x + t * dx - x + (-dz / Math.hypot(dx, dz)) * wig, ez = a.z + t * dz - z + (dx / Math.hypot(dx, dz)) * wig;
    const d = Math.hypot(ex, ez);
    if (d < best) best = d;
  }
  return best;
}

// ---------------------------------------------------------------- regions
const REGION_GRASS = {
  heartvale: [0.47, 0.62, 0.27], fenmarch: [0.30, 0.46, 0.33], highmoors: [0.50, 0.50, 0.32],
  gatelands: [0.42, 0.48, 0.30], ashcliffs: [0.44, 0.50, 0.40], saltreach: [0.52, 0.64, 0.36], crownfell: [0.35, 0.33, 0.30]
};
export function nearestSite(x, z, skipWild = false) {
  let best = null, bd = 1e9;
  for (const s of SITES) {
    if (skipWild && s.wild) continue;
    const d = (s.x - x) ** 2 + (s.z - z) ** 2;
    if (d < bd) { bd = d; best = s; }
  }
  return best;
}

// ---------------------------------------------------------------- heightmap
const H = new Float32Array(NX * NZ);
const COAST_D = new Float32Array(NX * NZ);
const ROAD_D = new Float32Array(NX * NZ);
export const CROWN_R = 44;

function rawHeight(x, z, d, rd) {
  if (d < 0) return -1.5 - Math.min(-d, 12) * 0.35;
  const beach = Math.min(1, d / 5);
  let h = beach * 1.1;
  const hills = fbm(x * 0.03 + 11, z * 0.03 + 7);
  h += Math.max(0, hills - 0.45) * 9 * Math.min(1, d / 18);
  // highlands are higher
  const n = nearestSite(x, z);
  if (n.region === 'highmoors' || n.region === 'ashcliffs') h += Math.max(0, hills - 0.35) * 4 * Math.min(1, d / 18);
  if (n.region === 'fenmarch') h *= 0.55;
  // the Crownfell
  const r = Math.hypot(x - CROWN.x, z - CROWN.z);
  if (r < CROWN_R) {
    const m = 1 - r / CROWN_R;
    h += Math.pow(m, 1.5) * 30;
    if (r < 7) h -= (7 - r) * 1.6;
  }
  // flatten roads and the ground around strongholds
  if (rd < 4) h = h * (0.35 + 0.65 * rd / 4) + 0.6 * (1 - rd / 4);
  for (const s of SITES) {
    if (s.wild) continue;
    const sd = Math.hypot(x - s.x, z - s.z);
    if (sd < 16) { const k = sd / 16; h = h * k * k + 1.0 * (1 - k * k); }
  }
  return h;
}

for (let j = 0; j < NZ; j++) {
  for (let i = 0; i < NX; i++) {
    const x = -200 + i * STEP, z = -260 + j * STEP;
    const k = j * NX + i;
    const d = coastDist(x, z);
    const rd = d > 0 ? roadDist(x, z) : 99;
    COAST_D[k] = d; ROAD_D[k] = rd;
    H[k] = rawHeight(x, z, d, rd);
  }
}

function sample(arr, x, z) {
  const fx = (x + 200) / STEP, fz = (z + 260) / STEP;
  const i = Math.max(0, Math.min(NX - 2, Math.floor(fx))), j = Math.max(0, Math.min(NZ - 2, Math.floor(fz)));
  const u = Math.min(1, Math.max(0, fx - i)), v = Math.min(1, Math.max(0, fz - j));
  const a = arr[j * NX + i], b = arr[j * NX + i + 1], c = arr[(j + 1) * NX + i], d = arr[(j + 1) * NX + i + 1];
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}
// ---------------------------------------------------------------- Skarrow, the isle to the north
// A second, colder island across the strait. Its own heightfield; heightAt() switches over.
export const SKARROW = { cx: 0, cz: -470, R: 104, x0: -150, z0: -610, W: 300, D: 290 };
export const SK_LANDING = { x: 0, z: -372 };
export const SK_THRONE = { x: 4, z: -534 };
export const SK_FORTS = [
  { id: 'frostgate', name: 'Frostgate', x: -58, z: -446 },
  { id: 'ashmoor', name: 'Ashmoor', x: 58, z: -458 },
  { id: 'blackspire', name: 'Blackspire', x: -30, z: -500 }
];
const SK_ROADS = [[SK_LANDING, SK_FORTS[0]], [SK_LANDING, SK_FORTS[1]], [SK_FORTS[0], SK_FORTS[2]], [SK_FORTS[1], SK_FORTS[2]], [SK_FORTS[2], SK_THRONE], [SK_FORTS[1], SK_THRONE]];
const SNX = Math.round(SKARROW.W / STEP) + 1, SNZ = Math.round(SKARROW.D / STEP) + 1;
const SH = new Float32Array(SNX * SNZ), SC = new Float32Array(SNX * SNZ), SR = new Float32Array(SNX * SNZ);
export const THRONE_R = 17;
function skCoast(x, z) {
  const dx = x - SKARROW.cx, dz = (z - SKARROW.cz) * 1.12, a = Math.atan2(dz, dx);
  const r = SKARROW.R * (0.78 + 0.42 * fbm(Math.cos(a) * 1.6 + 31, Math.sin(a) * 1.6 + 17));
  return r - Math.hypot(dx, dz);
}
function skRoad(x, z) {
  let best = 1e9;
  for (const [a, b] of SK_ROADS) {
    const dx = b.x - a.x, dz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(a.x + t * dx - x, a.z + t * dz - z));
  }
  return best;
}
function skRaw(x, z, d, rd) {
  if (d < 0) return -1.5 - Math.min(-d, 12) * 0.35;
  let h = Math.min(1, d / 5) * 1.0;
  const hills = fbm(x * 0.035 + 71, z * 0.035 + 3);
  h += Math.max(0, hills - 0.4) * 13 * Math.min(1, d / 16);
  // the Cinder Throne: a broken cone with a flat, black caldera floor
  const r = Math.hypot(x - SK_THRONE.x, z - SK_THRONE.z);
  if (r < 44) h += Math.pow(1 - r / 44, 1.2) * 30;
  const floor = Math.pow(1 - THRONE_R / 44, 1.2) * 30 + 1;
  if (r < THRONE_R + 3) { const k = Math.max(0, (r - THRONE_R) / 3); h = floor * (1 - k) + h * k; }
  if (rd < 4.5 && r >= 44) h = h * (0.35 + 0.65 * rd / 4.5) + 0.8 * (1 - rd / 4.5);
  for (const f of SK_FORTS) { const fd = Math.hypot(x - f.x, z - f.z); if (fd < 15) { const k = fd / 15; h = h * k * k + 1.2 * (1 - k * k); } }
  const ld = Math.hypot(x - SK_LANDING.x, z - SK_LANDING.z); if (ld < 10) { const k = ld / 10; h = h * k + 0.9 * (1 - k); }
  return h;
}
// the road up the mountain climbs steadily instead of flattening to sea level
function skHeight(x, z) {
  const i = (x - SKARROW.x0) / STEP, j = (z - SKARROW.z0) / STEP;
  const ii = Math.max(0, Math.min(SNX - 2, Math.floor(i))), jj = Math.max(0, Math.min(SNZ - 2, Math.floor(j)));
  const u = Math.min(1, Math.max(0, i - ii)), v = Math.min(1, Math.max(0, j - jj));
  const A = SH[jj * SNX + ii], B = SH[jj * SNX + ii + 1], C = SH[(jj + 1) * SNX + ii], E = SH[(jj + 1) * SNX + ii + 1];
  return A * (1 - u) * (1 - v) + B * u * (1 - v) + C * (1 - u) * v + E * u * v;
}
for (let j = 0; j < SNZ; j++) for (let i = 0; i < SNX; i++) {
  const x = SKARROW.x0 + i * STEP, z = SKARROW.z0 + j * STEP, k = j * SNX + i;
  const d = skCoast(x, z), rd = d > 0 ? skRoad(x, z) : 99;
  SC[k] = d; SR[k] = rd;
  let h = skRaw(x, z, d, rd);
  // ramp: on the throne road the ground rises evenly toward the caldera
  const r = Math.hypot(x - SK_THRONE.x, z - SK_THRONE.z);
  if (rd < 4.5 && r < 44 && r > THRONE_R) { const ramp = Math.pow(1 - THRONE_R / 44, 1.2) * 30 * (1 - (r - THRONE_R) / (44 - THRONE_R)) + 1; const k2 = 1 - rd / 4.5; h = h * (1 - k2) + ramp * k2; }
  SH[k] = h;
}
export const inSkarrow = (x, z) => z < -300;
export const heightAt = (x, z) => z < -300 ? skHeight(x, z) : sample(H, x, z);
export const onRoad = (x, z) => z < -300 ? sampleSk(SR, x, z) < 2.6 : sample(ROAD_D, x, z) < 2.6;
function sampleSk(arr, x, z) {
  const i = Math.round((x - SKARROW.x0) / STEP), j = Math.round((z - SKARROW.z0) / STEP);
  if (i < 0 || j < 0 || i >= SNX || j >= SNZ) return 99;
  return arr[j * SNX + i];
}

// Can a unit stand here? Water and the high slopes of the Crownfell are closed
// (the mountain opens in the last act).
export const world = { crownOpen: false };
export function walkable(x, z) {
  if (z < -300) {
    if (x < SKARROW.x0 + 1 || x > SKARROW.x0 + SKARROW.W - 1 || z < SKARROW.z0 + 1) return false;
    const hs = heightAt(x, z);
    if (hs < 0.25) return false;
    // steep crags are closed; the caldera and the road up are open
    const r = Math.hypot(x - SK_THRONE.x, z - SK_THRONE.z);
    if (r < THRONE_R + 1) return true;
    return hs < 15 || sampleSk(SR, x, z) < 4;
  }
  if (x < -199 || x > 199 || z < -259 || z > 259) return false;
  const h = heightAt(x, z);
  if (h < 0.25) return false;
  const r = Math.hypot(x - CROWN.x, z - CROWN.z);
  if (r < CROWN_R - 4 && !world.crownOpen) return false;
  if (h > 14 && !world.crownOpen) return false;
  return true;
}

// ---------------------------------------------------------------- meshes
// ---------------------------------------------------------------- colliders
// Solid things (walls, towers, posts, houses, trunks, rocks) as circles and
// capsules in a spatial hash. Units can't walk into them.
const CELL = 8;
const grid = new Map();
const key = (i, j) => i * 10007 + j;
export function addCollider(c) {
  let x0, x1, z0, z1;
  if (c.t === 'c') { x0 = c.x - c.r; x1 = c.x + c.r; z0 = c.z - c.r; z1 = c.z + c.r; }
  else { x0 = Math.min(c.ax, c.bx) - c.r; x1 = Math.max(c.ax, c.bx) + c.r; z0 = Math.min(c.az, c.bz) - c.r; z1 = Math.max(c.az, c.bz) + c.r; }
  for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++)
    for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) {
      const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(c);
    }
}
export function collides(x, z, rad = 0.45) {
  const list = grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
  if (!list) return false;
  for (const c of list) {
    if (c.t === 'c') { const dx = x - c.x, dz = z - c.z, r = c.r + rad; if (dx * dx + dz * dz < r * r) return true; }
    else {
      const dx = c.bx - c.ax, dz = c.bz - c.az, L = dx * dx + dz * dz;
      const t = L ? Math.max(0, Math.min(1, ((x - c.ax) * dx + (z - c.az) * dz) / L)) : 0;
      const ex = c.ax + t * dx - x, ez = c.az + t * dz - z, r = c.r + rad;
      if (ex * ex + ez * ez < r * r) return true;
    }
  }
  return false;
}
// Find a free spot near (x, z).
export function freeSpot(x, z, rad = 0.5) {
  if (walkable(x, z) && !collides(x, z, rad)) return { x, z };
  for (let k = 1; k < 40; k++) {
    const a = k * 2.4, r = 0.6 * Math.sqrt(k) * 2;
    const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
    if (walkable(px, pz) && !collides(px, pz, rad)) return { x: px, z: pz };
  }
  return { x, z };
}

// ---------------------------------------------------------------- landmarks
// Monster lairs and windmills, chosen once from the terrain (same every game).
const LAIR_KIND = { highmoors: 'troll', gatelands: 'troll', fenmarch: 'spider', heartvale: 'barrow', saltreach: 'barrow', ashcliffs: 'crystal' };
export const LAIRS = [];
export const MILLS = [];
(() => {
  const cands = [];
  for (let j = 4; j < NZ - 4; j += 4) for (let i = 4; i < NX - 4; i += 4) {
    const k = j * NX + i, x = -200 + i * STEP, z = -260 + j * STEP;
    if (COAST_D[k] < 12 || H[k] > 6 || H[k] < 0.8) continue;
    if (Math.hypot(x - CROWN.x, z - CROWN.z) < CROWN_R + 8) continue;
    let near = 1e9; for (const s of SITES) if (!s.wild) near = Math.min(near, Math.hypot(x - s.x, z - s.z));
    if (ROAD_D[k] > 9 && near > 30) cands.push({ x, z, w: hash(i * 11, j * 7), road: ROAD_D[k], near });
    if (ROAD_D[k] > 5 && ROAD_D[k] < 12 && near > 20 && near < 34) {
      const reg = nearestSite(x, z).region;
      if (reg === 'heartvale' || reg === 'saltreach' || reg === 'fenmarch') MILLS.push({ x, z, w: hash(j * 5, i * 3) });
    }
  }
  cands.sort((a, b) => b.w - a.w);
  for (const c of cands) {
    if (LAIRS.length >= 11) break;
    if (LAIRS.some(l => Math.hypot(l.x - c.x, l.z - c.z) < 50)) continue;
    const region = nearestSite(c.x, c.z).region;
    LAIRS.push({ id: 'lair' + LAIRS.length, x: c.x, z: c.z, region, kind: LAIR_KIND[region] || 'barrow' });
  }
  MILLS.sort((a, b) => b.w - a.w);
  const keep = [];
  for (const m of MILLS) { if (keep.length >= 7) break; if (keep.some(q => Math.hypot(q.x - m.x, q.z - m.z) < 45)) continue; keep.push(m); }
  MILLS.length = 0; MILLS.push(...keep);
})();
const reserved = () => [...LAIRS.map(l => ({ x: l.x, z: l.z, r: 15 })), ...MILLS.map(m => ({ x: m.x, z: m.z, r: 11 }))];

export function buildTerrain(scene) {
  const geo = new THREE.PlaneGeometry(W, D, NX - 1, NZ - 1);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const sand = [0.86, 0.78, 0.55], dirt = [0.62, 0.50, 0.33], rock = [0.45, 0.42, 0.40], ash = [0.22, 0.20, 0.20], sea = [0.55, 0.62, 0.55];
  for (let k = 0; k < pos.count; k++) {
    const x = pos.getX(k), z = pos.getZ(k);
    const i = Math.round((x + 200) / STEP), j = Math.round((z + 260) / STEP);
    const idx = j * NX + i;
    const h = H[idx];
    pos.setY(k, h);
    const d = COAST_D[idx], rd = ROAD_D[idx];
    let c;
    if (d < 0) c = sea;
    else if (d < 3.5) c = sand;
    else {
      const n = nearestSite(x, z);
      c = REGION_GRASS[n.region].slice();
      const v = fbm(x * 0.08, z * 0.08) * 0.18 - 0.09 + (hash(i * 3, j * 5) - 0.5) * 0.05;
      c = c.map(ch => ch + v);
      if (rd < 2.2) c = dirt;
      else if (rd < 3.2) c = c.map((ch, q) => (ch + dirt[q]) / 2);
    }
    const r = Math.hypot(x - CROWN.x, z - CROWN.z);
    if (r < CROWN_R && h > 3) { const t = Math.min(1, (h - 3) / 10); c = c.map((ch, q) => ch * (1 - t) + rock[q] * t); }
    if (h > 20) c = ash;
    if (r < 7) c = [0.75, 0.22, 0.08];
    col[k * 3] = c[0]; col[k * 3 + 1] = c[1]; col[k * 3 + 2] = c[2];
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  scene.add(mesh);

  // sea
  const seaTex = waterTexture();
  const water = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1600), new THREE.MeshPhongMaterial({ color: 0x2d6f8c, map: seaTex, transparent: true, opacity: 0.9, shininess: 80, specular: 0x9ec8d8 }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.05;
  scene.add(water);

  // crater glow
  const glow = new THREE.PointLight(0xff5a1f, 0, 60, 1.6);
  glow.position.set(CROWN.x, heightAt(CROWN.x, CROWN.z) + 6, CROWN.z);
  scene.add(glow);

  scatter(scene);
  const skarrow = buildSkarrow(scene);
  return { mesh, water, seaTex, glow, skarrow };
}

function waterTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(160,200,215,0.9)'; g.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const x = (i * 37) % 128, y = (i * 53) % 128;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8, y - 4, x + 16, y); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(70, 80);
  t.anisotropy = 4;
  return t;
}

// trees and rocks, as instanced meshes
function scatter(scene) {
  const trunks = [], crowns = [], pines = [], rocks = [], bushes = [], grass = [], flowers = [];
  const RES = reserved();
  for (let j = 0; j < NZ; j += 1) {
    for (let i = 0; i < NX; i += 1) {
      const x = -200 + i * STEP + (hash(i, j) - 0.5) * 1.8, z = -260 + j * STEP + (hash(j, i) - 0.5) * 1.8;
      const idx = j * NX + i;
      const h = H[idx], d = COAST_D[idx], rd = ROAD_D[idx];
      if (d < 5 || rd < 2.6 || h < 0.6) continue;
      const r = Math.hypot(x - CROWN.x, z - CROWN.z);
      if (r < 8) continue;
      let nearSite = false;
      for (const s of SITES) if (!s.wild && Math.hypot(x - s.x, z - s.z) < 18) { nearSite = true; break; }
      if (nearSite) continue;
      if (RES.some(q => Math.hypot(x - q.x, z - q.z) < q.r)) continue;
      const forest = fbm(x * 0.025 + 40, z * 0.025 - 13);
      const roll = hash(i * 7 + 3, j * 13 + 1);
      if (r < CROWN_R) { if (roll < 0.012 * DENS) rocks.push([x, h, z, 0.8 + hash(i, j + 9) * 1.6]); continue; }
      if (forest > 0.56 && roll < (forest - 0.5) * 0.9 * DENS) {
        const n = nearestSite(x, z);
        const s = 0.8 + hash(i + 5, j) * 0.7;
        if (n.region === 'highmoors' || n.region === 'gatelands' || h > 5) pines.push([x, h, z, s]);
        else { trunks.push([x, h, z, s]); crowns.push([x, h, z, s]); }
      } else if (roll < 0.004 * DENS) rocks.push([x, h, z, 0.6 + hash(i, j + 3) * 1.2]);
      else if (roll < 0.004 * DENS + 0.05 * DENS && h < 9) bushes.push([x, h, z, 0.5 + hash(i + 2, j) * 0.6]);
      else if (roll < 0.25 * DENS && h < 10) {
        const fl = hash(i + 9, j + 4);
        if (fl < 0.12) flowers.push([x, h, z, fl < 0.04 ? 0 : fl < 0.08 ? 1 : 2]); else grass.push([x, h, z, 0.6 + fl * 0.8]);
      }
    }
  }
  const lam = c => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
  const place = (geo, mat, list, fn) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    const o = new THREE.Object3D();
    list.forEach((p, k) => { fn(o, p, k); o.updateMatrix(); m.setMatrixAt(k, o.matrix); });
    m.castShadow = true;
    scene.add(m);
    return m;
  };
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.26, 1.6, 5); trunkGeo.translate(0, 0.8, 0);
  const crownGeo = new THREE.IcosahedronGeometry(1.15, 0); crownGeo.translate(0, 2.3, 0);
  const pineGeo = new THREE.ConeGeometry(1.0, 3.4, 6); pineGeo.translate(0, 2.1, 0);
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  trunks.forEach(p => addCollider({ t: 'c', x: p[0], z: p[2], r: 0.32 * p[3] }));
  pines.forEach(p => addCollider({ t: 'c', x: p[0], z: p[2], r: 0.45 * p[3] }));
  rocks.forEach(p => addCollider({ t: 'c', x: p[0], z: p[2], r: 0.8 * p[3] }));
  place(trunkGeo, lam(0x6b4a2b), trunks, (o, p) => { o.position.set(p[0], p[1], p[2]); o.scale.setScalar(p[3]); o.rotation.set(0, p[0], 0); });
  const cm = place(crownGeo, lam(0x3f7a35), crowns, (o, p) => { o.position.set(p[0], p[1], p[2]); o.scale.setScalar(p[3]); o.rotation.set(0, p[2], 0); });
  crowns.forEach((p, k) => cm.setColorAt(k, new THREE.Color().setHSL(0.27 + hash(k, 1) * 0.07, 0.45, 0.28 + hash(k, 2) * 0.1)));
  place(pineGeo, lam(0x2f5a3a), pines, (o, p) => { o.position.set(p[0], p[1], p[2]); o.scale.setScalar(p[3]); });
  const bushGeo = new THREE.IcosahedronGeometry(0.9, 0); bushGeo.scale(1, 0.7, 1); bushGeo.translate(0, 0.45, 0);
  const bm = place(bushGeo, lam(0x4f7a3a), bushes, (o, p) => { o.position.set(p[0], p[1], p[2]); o.scale.setScalar(p[3]); o.rotation.set(0, p[0] * 3, 0); });
  bushes.forEach((p, k) => bm.setColorAt(k, new THREE.Color().setHSL(0.25 + hash(k, 5) * 0.08, 0.4, 0.3 + hash(k, 6) * 0.1)));
  const tuftGeo = new THREE.ConeGeometry(0.22, 0.7, 3); tuftGeo.translate(0, 0.32, 0);
  const tm = place(tuftGeo, lam(0x6f9a45), grass, (o, p) => { o.position.set(p[0], p[1], p[2]); o.scale.set(p[3], p[3] * (0.8 + (p[0] % 1) * 0.6), p[3]); o.rotation.set((p[2] % 1) * 0.4, p[0], 0); });
  tm.castShadow = false;
  grass.forEach((p, k) => tm.setColorAt(k, new THREE.Color().setHSL(0.2 + hash(k, 7) * 0.08, 0.45, 0.32 + hash(k, 8) * 0.12)));
  const flowerGeo = new THREE.IcosahedronGeometry(0.16, 0); flowerGeo.translate(0, 0.35, 0);
  const fm = place(flowerGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), flowers, (o, p) => { o.position.set(p[0], p[1], p[2]); });
  fm.castShadow = false;
  const FC = [0xf2e46a, 0xe86a8a, 0xb88ae8];
  flowers.forEach((p, k) => fm.setColorAt(k, new THREE.Color(FC[p[3]])));
  place(rockGeo, lam(0x8a857c), rocks, (o, p) => { o.position.set(p[0], p[1] + p[3] * 0.3, p[2]); o.scale.set(p[3], p[3] * 0.7, p[3]); o.rotation.set(p[0], p[2], 0); });
}

// A small top-down image of the island, coloured by owner, for the minimap and map screen.
export function paintIsland(ctx, w, h, ownerColor) {
  const img = ctx.createImageData(w, h);
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const x = -200 + (px / w) * W, z = -260 + (py / h) * D;
      const i = Math.round((x + 200) / STEP), j = Math.round((z + 260) / STEP);
      const idx = Math.min(NZ - 1, j) * NX + Math.min(NX - 1, i);
      const d = COAST_D[idx];
      let c;
      if (d < 0) c = [38, 96, 122];
      else if (d < 2) c = [214, 196, 140];
      else {
        const s = nearestSite(x, z);
        const oc = ownerColor(s);
        c = oc;
        if (ROAD_D[idx] < 1.6) c = [c[0] * 0.75 + 40, c[1] * 0.75 + 30, c[2] * 0.75 + 15];
        if (H[idx] > 12) c = [90, 84, 80];
      }
      const o = (py * w + px) * 4;
      img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

// A detailed map: hillshade, coastline, territory borders, owner tints.
export function paintIslandHD(ctx, w, h, ownerColor) {
  const img = ctx.createImageData(w, h);
  const owner = new Int16Array(w * h);
  const sites = SITES;
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    const x = -200 + (px / w) * W, z = -260 + (py / h) * D;
    let best = 0, bd = 1e9;
    for (let k = 0; k < sites.length; k++) { const d = (sites[k].x - x) ** 2 + (sites[k].z - z) ** 2; if (d < bd) { bd = d; best = k; } }
    owner[py * w + px] = best;
  }
  const colors = sites.map(s => ownerColor(s));
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    const x = -200 + (px / w) * W, z = -260 + (py / h) * D;
    const d = sample(COAST_D, x, z), hh = sample(H, x, z);
    let c;
    if (d < 0) {
      const deep = Math.min(1, -d / 30);
      c = [64 - deep * 30, 118 - deep * 40, 140 - deep * 35];
      if (-d < 3) c = [118, 160, 170];
      else if ((Math.sin(x * 0.9 + z * 0.3) + Math.sin(z * 1.1)) > 1.7 && -d < 20) c = c.map(v => v + 14);
    } else {
      const o = owner[py * w + px];
      c = colors[o].slice();
      if (d < 2.5) c = [222, 204, 150];
      if (sample(ROAD_D, x, z) < 1.3) c = c.map(v => v * 0.7 + 50);
      if (hh > 11) { const t = Math.min(1, (hh - 11) / 12); c = c.map((v, q) => v * (1 - t) + [110, 100, 92][q] * t); }
      if (Math.hypot(x - CROWN.x, z - CROWN.z) < 6) c = [230, 90, 30];
      // hillshade from the north-west
      const e = 1.2;
      const shade = (sample(H, x - e, z - e) - sample(H, x + e, z + e)) * 0.11;
      c = c.map(v => v * (1 + Math.max(-0.35, Math.min(0.35, shade))));
      // territory borders
      const right = px < w - 1 ? owner[py * w + px + 1] : o, down = py < h - 1 ? owner[(py + 1) * w + px] : o;
      if ((right !== o || down !== o)) c = c.map(v => v * 0.45);
    }
    // coastline ink
    if (Math.abs(d) < 0.55) c = [40, 32, 24];
    const i4 = (py * w + px) * 4;
    img.data[i4] = c[0]; img.data[i4 + 1] = c[1]; img.data[i4 + 2] = c[2]; img.data[i4 + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}

// ---------------------------------------------------------------- Skarrow meshes
function buildSkarrow(scene) {
  const geo = new THREE.PlaneGeometry(SKARROW.W, SKARROW.D, SNX - 1, SNZ - 1);
  geo.rotateX(-Math.PI / 2);
  geo.translate(SKARROW.x0 + SKARROW.W / 2, 0, SKARROW.z0 + SKARROW.D / 2);
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
  const black = [0.22, 0.21, 0.22], frost = [0.56, 0.63, 0.6], snow = [0.9, 0.93, 0.97], ash = [0.27, 0.25, 0.25], basalt = [0.16, 0.14, 0.14], path = [0.42, 0.38, 0.34], sea = [0.4, 0.5, 0.52];
  for (let k = 0; k < pos.count; k++) {
    const x = pos.getX(k), z = pos.getZ(k);
    const i = Math.round((x - SKARROW.x0) / STEP), j = Math.round((z - SKARROW.z0) / STEP), idx = j * SNX + i;
    const h = SH[idx], d = SC[idx], rd = SR[idx];
    pos.setY(k, h);
    let c;
    if (d < 0) c = sea;
    else if (d < 4) c = black;
    else {
      const v = fbm(x * 0.09, z * 0.09) * 0.16 - 0.08 + (hash(i * 5, j * 3) - 0.5) * 0.05;
      c = frost.map(q => q + v);
      const sn = Math.min(1, Math.max(0, (h - 5) / 5 + (fbm(x * 0.05 + 9, z * 0.05) - 0.5) * 1.2));
      c = c.map((q, n) => q * (1 - sn) + snow[n] * sn);
      if (rd < 2.4) c = path; else if (rd < 3.4) c = c.map((q, n) => (q + path[n]) / 2);
    }
    const r = Math.hypot(x - SK_THRONE.x, z - SK_THRONE.z);
    if (r < 44 && d > 0) { const t = Math.min(1, (44 - r) / 14); c = c.map((q, n) => q * (1 - t) + ash[n] * t); }
    if (r < THRONE_R + 1) c = basalt;
    if (r < THRONE_R + 3 && r > THRONE_R + 0.5) c = [0.55, 0.18, 0.06];
    col[k * 3] = c[0]; col[k * 3 + 1] = c[1]; col[k * 3 + 2] = c[2];
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  mesh.receiveShadow = true;
  scene.add(mesh);
  // snowy pines, dead trees, rocks and ice
  const pines = [], dead = [], rocks = [], ice = [];
  for (let j = 0; j < SNZ; j++) for (let i = 0; i < SNX; i++) {
    const idx = j * SNX + i, h = SH[idx], d = SC[idx], rd = SR[idx];
    if (d < 5 || rd < 3 || h < 0.6) continue;
    const x = SKARROW.x0 + i * STEP + (hash(i + 77, j) - 0.5) * 1.6, z = SKARROW.z0 + j * STEP + (hash(j, i + 77) - 0.5) * 1.6;
    if (SK_FORTS.some(f => Math.hypot(x - f.x, z - f.z) < 18) || Math.hypot(x - SK_LANDING.x, z - SK_LANDING.z) < 14) continue;
    const r = Math.hypot(x - SK_THRONE.x, z - SK_THRONE.z);
    if (r < THRONE_R + 4) continue;
    const roll = hash(i * 13 + 5, j * 7 + 9), forest = fbm(x * 0.03 - 20, z * 0.03 + 50);
    if (r < 44) { if (roll < 0.03 * DENS) rocks.push([x, h, z, 0.8 + hash(i, j) * 1.8]); else if (roll < 0.045 * DENS) dead.push([x, h, z, 0.8 + hash(j, i) * 0.6]); continue; }
    if (forest > 0.52 && roll < (forest - 0.45) * 1.1 * DENS) pines.push([x, h, z, 0.8 + hash(i + 3, j) * 0.8]);
    else if (roll < 0.008 * DENS) rocks.push([x, h, z, 0.6 + hash(i, j + 4) * 1.4]);
    else if (roll < 0.012 * DENS) ice.push([x, h, z, 0.6 + hash(i + 1, j) * 0.9]);
    else if (roll < 0.016 * DENS) dead.push([x, h, z, 0.7 + hash(j + 2, i) * 0.5]);
  }
  const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...o });
  const place = (geo, m, list, fn) => {
    const im = new THREE.InstancedMesh(geo, m, Math.max(1, list.length)); im.count = list.length;
    const o = new THREE.Object3D();
    list.forEach((p, k) => { fn(o, p, k); o.updateMatrix(); im.setMatrixAt(k, o.matrix); });
    im.castShadow = true; scene.add(im); return im;
  };
  const pineGeo = new THREE.ConeGeometry(1.05, 3.6, 7); pineGeo.translate(0, 2.2, 0);
  const capGeo = new THREE.ConeGeometry(0.62, 1.5, 7); capGeo.translate(0, 3.45, 0);
  const skirtGeo = new THREE.ConeGeometry(1.2, 0.5, 7); skirtGeo.translate(0, 1.0, 0);
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 1.2, 5); trunkGeo.translate(0, 0.6, 0);
  const tf = (o, p) => { o.position.set(p[0], p[1], p[2]); o.scale.setScalar(p[3]); o.rotation.set(0, p[0], 0); };
  place(trunkGeo, lam(0x4a3626), pines, tf);
  place(pineGeo, lam(0x24453a), pines, tf);
  place(capGeo, lam(0xeef2f6), pines, tf);
  place(skirtGeo, lam(0xdfe6ec), pines, tf);
  // dead trees: a bare trunk with two crooked limbs
  const deadGeo = new THREE.CylinderGeometry(0.1, 0.22, 3.0, 5); deadGeo.translate(0, 1.5, 0);
  const limbGeo = new THREE.CylinderGeometry(0.05, 0.09, 1.4, 4); limbGeo.translate(0, 0.7, 0); limbGeo.rotateZ(0.9); limbGeo.translate(0, 1.9, 0);
  const limb2 = limbGeo.clone(); limb2.rotateY(2.4); limb2.scale(1, 0.8, 1);
  place(deadGeo, lam(0x2e2622), dead, tf); place(limbGeo, lam(0x2e2622), dead, tf); place(limb2, lam(0x2e2622), dead, tf);
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  place(rockGeo, lam(0x5a5452), rocks, (o, p) => { o.position.set(p[0], p[1] + p[3] * 0.3, p[2]); o.scale.set(p[3], p[3] * 0.75, p[3]); o.rotation.set(p[0], p[2], 0); });
  const iceGeo = new THREE.OctahedronGeometry(0.6, 0); iceGeo.scale(0.6, 2.0, 0.6); iceGeo.translate(0, 1.0, 0);
  const iceM = lam(0xbfe6ff, { emissive: 0x4a8ab0, emissiveIntensity: 0.5, transparent: true, opacity: 0.85 });
  place(iceGeo, iceM, ice, (o, p) => { o.position.set(p[0], p[1], p[2]); o.scale.setScalar(p[3]); o.rotation.set(0.2 * Math.sin(p[0]), p[2], 0.25 * Math.cos(p[2])); });
  pines.forEach(p => addCollider({ t: 'c', x: p[0], z: p[2], r: 0.45 * p[3] }));
  dead.forEach(p => addCollider({ t: 'c', x: p[0], z: p[2], r: 0.25 * p[3] }));
  rocks.forEach(p => addCollider({ t: 'c', x: p[0], z: p[2], r: 0.8 * p[3] }));
  // the throne's glow
  const glow = new THREE.PointLight(0xff4a1a, 3, 70, 1.4);
  glow.position.set(SK_THRONE.x, skHeight(SK_THRONE.x, SK_THRONE.z) + 8, SK_THRONE.z);
  scene.add(glow);
  return { mesh, glow };
}

// a small map of Skarrow for the minimap
export function paintSkarrow(ctx, w, h) {
  const img = ctx.createImageData(w, h);
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    const x = SKARROW.x0 + (px / w) * SKARROW.W, z = SKARROW.z0 + (py / h) * SKARROW.D;
    const d = sampleSk(SC, x, z), hh = skHeight(x, z);
    let c;
    if (d < 0) c = [38, 80, 104]; else if (d < 2.5) c = [70, 66, 66];
    else {
      c = hh > 8 ? [228, 232, 238] : [140, 158, 152];
      if (sampleSk(SR, x, z) < 1.6) c = [120, 104, 88];
      if (Math.hypot(x - SK_THRONE.x, z - SK_THRONE.z) < 44) c = [80, 74, 72];
      if (Math.hypot(x - SK_THRONE.x, z - SK_THRONE.z) < THRONE_R) c = [170, 60, 30];
      const e = 1.2, shade = (skHeight(x - e, z - e) - skHeight(x + e, z + e)) * 0.1;
      c = c.map(v => v * (1 + Math.max(-0.35, Math.min(0.35, shade))));
    }
    if (Math.abs(d) < 0.6) c = [30, 26, 22];
    const o = (py * w + px) * 4;
    img.data[o] = c[0]; img.data[o + 1] = c[1]; img.data[o + 2] = c[2]; img.data[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
}
