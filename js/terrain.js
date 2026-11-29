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
export const heightAt = (x, z) => sample(H, x, z);
export const onRoad = (x, z) => sample(ROAD_D, x, z) < 2.6;

// Can a unit stand here? Water and the high slopes of the Crownfell are closed
// (the mountain opens in the last act).
export const world = { crownOpen: false };
export function walkable(x, z) {
  if (x < -199 || x > 199 || z < -259 || z > 259) return false;
  const h = heightAt(x, z);
  if (h < 0.25) return false;
  const r = Math.hypot(x - CROWN.x, z - CROWN.z);
  if (r < CROWN_R - 4 && !world.crownOpen) return false;
  if (h > 14 && !world.crownOpen) return false;
  return true;
}

// ---------------------------------------------------------------- meshes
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
  return { mesh, water, seaTex, glow };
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
