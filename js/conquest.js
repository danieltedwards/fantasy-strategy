// Oathbound — the war for the island, in real time.
// Every territory has a stronghold with a banner and a garrison. Beat the
// guards and stand at the banner to take it. Rival houses raise men and send
// war bands marching down the roads to take land from each other and from you.
import * as THREE from 'three';
import { SITES, siteById, heightAt, addCollider, walkable, collides } from './terrain.js';
import { BUILDINGS, bl, makeMarket, makeBarracks, makeArcherTower, makeGatehouse, makeStoneRing, makeGreatKeep, drum } from './town.js';
import { makeStronghold, waveFlag, setProgress } from './models.js';
import { Unit } from './units.js';

const MAP = globalThis.OB.MAP;
export const HOUSES = MAP.HOUSES;
export const ADJ = MAP.adjacency;
const hex = c => parseInt(c.slice(1), 16);
export const houseColor = h => hex((HOUSES[h] || HOUSES.wild).color);

export const BLOCS = {
  halloran: [['halloran', 'merrow', 'player'], ['thorne', 'dunmore'], ['corvane', 'ostry']],
  thorne:   [['thorne', 'dunmore', 'player'], ['halloran', 'merrow'], ['corvane', 'ostry']],
  corvane:  [['corvane', 'ostry', 'player'], ['halloran', 'merrow'], ['thorne', 'dunmore']]
};
export const HOLDING = { halloran: 'kestrel', thorne: 'greystone', corvane: 'brackwater' };
export const TARGET = { halloran: 'redmoor', thorne: 'kestrel', corvane: 'kestrel' };

const SPAWN_R = 70, DESPAWN_R = 95, CAPTURE_R = 4.2, CAPTURE_TIME = 3;
const WAR_TICK = 32, INCOME_TICK = 20;

export class Conquest {
  constructor(game) {
    this.game = game;
    this.sh = {};             // id -> { group, flag, ring, prog, site }
    this.gates = [];
    this.bands = [];
    this.warT = WAR_TICK * 0.6; this.incomeT = INCOME_TICK;
    let seed = 7;
    const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const s of SITES) {
      if (s.wild) continue;
      const built = makeStronghold(s.seat ? 'castle' : 'keep', rng);
      built.group.position.set(s.x, heightAt(s.x, s.z), s.z);
      built.group.rotation.y = Math.atan2(-s.x, -s.z); // gates face the island's heart
      game.scene.add(built.group);
      const ry = built.group.rotation.y, cy = Math.cos(ry), sy = Math.sin(ry);
      const T = (x, z) => ({ x: s.x + x * cy + z * sy, z: s.z - x * sy + z * cy });
      for (const c of built.cols) {
        if (c.t === 'c') { const p = T(c.x, c.z); addCollider({ t: 'c', x: p.x, z: p.z, r: c.r }); }
        else { const a = T(c.ax, c.az), b = T(c.bx, c.bz); addCollider({ t: 's', ax: a.x, az: a.z, bx: b.x, bz: b.z, r: c.r }); }
      }
      // give each stronghold its own materials so it can turn see-through
      const solid = [], mats = [];
      built.group.traverse(o => {
        if (!o.isMesh || o === built.ring || o === built.prog) return;
        let q = o, inFlag = false; while (q) { if (q === built.flag) { inFlag = true; break; } q = q.parent; }
        if (inFlag) return;
        o.material = o.material.clone(); mats.push(o.material); solid.push(o);
      });
      this.sh[s.id] = { ...built, site: s, capture: 0, solid, mats, town: [], cols: new Set(), towers: [], slots: null };
      if (s.seat) {
        // the gate faces +z in the castle's own frame
        const gx = Math.sin(built.group.rotation.y), gz = Math.cos(built.group.rotation.y);
        this.gates.push({ x: s.x, z: s.z, R: 11.5, gi: { x: s.x + gx * 8, z: s.z + gz * 8 }, go: { x: s.x + gx * 15, z: s.z + gz * 15 } });
      }
    }
    this.buildAllTowns();
  }

  get T() { return this.game.S.terr; }

  // ---------------------------------------------------------------- building
  // local stronghold coordinates (gate toward +z) to world
  toWorld(sh, x, z) {
    const s = sh.site, ry = sh.group.rotation.y, c = Math.cos(ry), n = Math.sin(ry);
    return { x: s.x + x * c + z * n, z: s.z - x * n + z * c };
  }
  // building plots outside the walls that are on dry, open ground
  townSlots(sh) {
    if (sh.slots) return sh.slots;
    const cand = [[15, 3], [-16, 1], [16, -11], [-16, -11], [0, -20], [12, 15], [-12, 15]];
    sh.slots = cand.filter(([x, z]) => {
      for (const [dx, dz] of [[0, 0], [-4, -2], [4, -2], [-4, 4], [4, 4]]) { const w = this.toWorld(sh, x + dx, z + dz); if (!walkable(w.x, w.z)) return false; }
      return true;
    });
    return sh.slots;
  }
  place(sh, obj, x, z, rot = 0, sink = 0.15) {
    const w = this.toWorld(sh, x, z);
    obj.position.set(w.x, heightAt(w.x, w.z) - sink, w.z);
    obj.rotation.y = sh.group.rotation.y + rot;
    obj.traverse(o => { if (o.isMesh) o.castShadow = true; });
    this.game.scene.add(obj);
    // its own materials, so it can turn see-through when it hides the knight
    const mats = [], solid = [];
    obj.traverse(o => { if (o.isMesh && !o.userData.torch) { o.material = o.material.clone(); mats.push(o.material); solid.push(o); } });
    obj.updateMatrixWorld(true);
    sh.town.push({ obj, mats, solid, fade: 1, box: new THREE.Box3().setFromObject(obj).expandByScalar(0.8) });
    return w;
  }
  col(sh, key, c) {
    if (sh.cols.has(key)) return;
    sh.cols.add(key);
    if (c.t === 'c') { const p = this.toWorld(sh, c.x, c.z); addCollider({ t: 'c', x: p.x, z: p.z, r: c.r }); }
    else { const a = this.toWorld(sh, c.ax, c.az), b = this.toWorld(sh, c.bx, c.bz); addCollider({ t: 's', ax: a.x, az: a.z, bx: b.x, bz: b.z, r: c.r }); }
  }
  buildTown(id) {
    const sh = this.sh[id], t = this.T[id], s = sh.site, g = this.game;
    sh.town.forEach(p => g.scene.remove(p.obj)); sh.town = []; sh.towers = [];
    if (!t) return;
    const slots = this.townSlots(sh);
    const color = this.colorOf(id);
    let si = 0;
    const plot = () => slots[si++];
    // market and barracks take the first two clear plots
    if (bl(t, 'market')) { const p = plot(); if (p) { this.place(sh, makeMarket(bl(t, 'market')), p[0], p[1], 0); this.col(sh, 'mk1', { t: 's', ax: p[0] - 2.8, az: p[1], bx: p[0] + 3.4, bz: p[1], r: 1.0 }); if (bl(t, 'market') >= 2) this.col(sh, 'mk2', { t: 's', ax: p[0] - 2.2, az: p[1] - 5.2, bx: p[0] + 2.2, bz: p[1] - 5.2, r: 1.9 }); } } else si++;
    if (bl(t, 'barracks')) { const p = plot(); if (p) { this.place(sh, makeBarracks(bl(t, 'barracks')), p[0], p[1], 0); this.col(sh, 'bk', { t: 's', ax: p[0] - 3.4, az: p[1], bx: p[0] + 3.4, bz: p[1], r: 2.1 }); } }
    // archer towers: a pair before the gate, then a pair behind
    const tw = bl(t, 'towers');
    const tpos = [[-7.5, 16], [7.5, 16], [-14, -16], [14, -16]].slice(0, tw * 2);
    tpos.forEach(([x, z], i) => {
      const w = this.toWorld(sh, x, z);
      if (!walkable(w.x, w.z)) return;
      const m = makeArcherTower(color);
      this.place(sh, m, x, z, 0, 0.3);
      this.col(sh, 'tw' + i, { t: 'c', x, z, r: 1.9 });
      sh.towers.push({ x: w.x, z: w.z, y: heightAt(w.x, w.z) + 7.4, cd: 1 + i * 0.4, pen: m.userData.pennant });
    });
    const posts = 24, a0 = Math.PI * 0.6, a21 = (21 / posts) * Math.PI * 2 + a0;
    if (!s.seat) {
      if (t.fort >= 2) {
        const ring = makeStoneRing(10.6, a0 - Math.PI * 2 + Math.PI * 2, a21, 18);
        this.place(sh, ring, 0, 0, 0, 0.2);
        // place() rotates by the stronghold's yaw; the ring was built in local coordinates
        for (let i = 0; i < 18; i++) {
          const aa = a0 + (i / 18) * (a21 - a0), ab = a0 + ((i + 1) / 18) * (a21 - a0);
          this.col(sh, 'sr' + i, { t: 's', ax: Math.cos(aa) * 10.6, az: Math.sin(aa) * 10.6, bx: Math.cos(ab) * 10.6, bz: Math.sin(ab) * 10.6, r: 0.55 });
        }
      }
      if (bl(t, 'gate')) {
        const c = (a21 + a0 + Math.PI * 2) / 2, half = ((a0 + Math.PI * 2) - a21) / 2;
        const hw = 10 * Math.sin(half) - 0.9;
        const gx = Math.cos(c) * 10.2, gz = Math.sin(c) * 10.2;
        this.place(sh, makeGatehouse(hw), gx, gz, Math.PI / 2 - c, 0.1);
        for (const k of [-1, 1]) this.col(sh, 'gh' + k, { t: 'c', x: Math.cos(c + k * half) * 10, z: Math.sin(c + k * half) * 10, r: 1.5 });
      }
      if (bl(t, 'castle')) {
        const keep = makeGreatKeep(); keep.scale.setScalar(1.15);
        this.place(sh, keep, -6, -6, 0, 0.1);
        [1.15, 1.5, 1.85].forEach((f, i) => {
          const a = f * Math.PI, d = drum(1.6, 6.2);
          this.place(sh, d, Math.cos(a) * 10.6, Math.sin(a) * 10.6, 0, 0.1);
          this.col(sh, 'ct' + i, { t: 'c', x: Math.cos(a) * 10.6, z: Math.sin(a) * 10.6, r: 1.7 });
        });
      }
    } else if (bl(t, 'gate')) {
      this.place(sh, makeGatehouse(3.3), 0, 11.2, 0, 0.1);
      for (const k of [-1, 1]) this.col(sh, 'gh' + k, { t: 'c', x: k * 4.4, z: 11.2, r: 1.3 });
    }
  }
  buildAllTowns() { for (const id of Object.keys(this.sh)) this.buildTown(id); }
  // can this land have this building next?
  canBuild(id, k) {
    const t = this.T[id], B = BUILDINGS[k], s = siteById[id], lvl = bl(t, k);
    if (lvl >= B.max) return { ok: false, why: 'Built' };
    if (B.keepOnly && s.seat) return { ok: false, why: 'Already a castle' };
    if (B.needsFort && t.fort < B.needsFort) return { ok: false, why: 'Needs stone walls first' };
    if ((k === 'market' || k === 'barracks') && !bl(t, k)) {
      const used = (bl(t, 'market') ? 1 : 0) + (bl(t, 'barracks') ? 1 : 0);
      if (this.townSlots(this.sh[id]).length <= used) return { ok: false, why: 'No room to build' };
    }
    return { ok: true, cost: B.cost[lvl] };
  }
  build(id, k) {
    const t = this.T[id];
    t.b = t.b || {};
    t.b[k] = (t.b[k] || 0) + 1;
    this.buildTown(id);
    const sh = this.sh[id];
    if (sh.live && t.owner === 'player') { this.despawnGarrison(id); this.spawnGarrison(id); }
  }
  // how hard this land is to take
  defence(t) { return 1 + 0.3 * t.fort + 0.25 * bl(t, 'towers') + 0.5 * bl(t, 'gate') + 0.4 * bl(t, 'castle'); }
  garrisonCap(t) { return 4 + t.fort * 2 + bl(t, 'barracks') * 2 + bl(t, 'gate') * 2 + bl(t, 'castle') * 3; }

  // archer towers loose arrows at anyone hostile to their owner
  updateTowers(dt) {
    const g = this.game, p = g.player;
    if (!p || g.S.act < 2) return;
    for (const [id, sh] of Object.entries(this.sh)) {
      if (!sh.towers.length || Math.hypot(sh.site.x - p.x, sh.site.z - p.z) > 60) continue;
      const owner = this.T[id].owner;
      const team = owner;
      const dmg = owner === 'player' ? 12 + this.game.attr('command') : 10 * g.enemyScale(owner);
      for (const tw of sh.towers) {
        if (tw.pen) tw.pen.rotation.y = Math.sin(g.time * 3 + tw.x) * 0.4;
        tw.cd -= dt;
        if (tw.cd > 0) continue;
        let best = null, bd = 21;
        for (const u of g.units) {
          if (!u.alive || u.state === 'dead' || u.cfg.dummy || u.kind === 'wyrm') continue;
          if (!g.hostile({ team }, u)) continue;
          const d = Math.hypot(u.x - tw.x, u.z - tw.z);
          if (d < bd) { bd = d; best = u; }
        }
        if (!best) { tw.cd = 0.4; continue; }
        tw.cd = 1.7 + Math.random() * 0.6;
        g.shootArrow({ x: tw.x, z: tw.z, face: 0, team, isPlayer: false, cfg: { dmg } }, best, { y0: tw.y, dmg, speed: 24, life: 1.3 });
      }
    }
  }

  // Route through a castle gate when one end of a walk is inside the walls and the other outside.
  waypoint(x, z, tx, tz) {
    for (const c of this.gates) {
      const inA = Math.hypot(x - c.x, z - c.z) < c.R, inB = Math.hypot(tx - c.x, tz - c.z) < c.R;
      if (inA === inB) continue;
      // position along the gate axis and across it
      const ux = (c.go.x - c.x) / 15, uz = (c.go.z - c.z) / 15;
      const along = (x - c.x) * ux + (z - c.z) * uz, across = Math.abs((x - c.x) * uz - (z - c.z) * ux);
      const lined = across < 3.2;
      if (inA) return lined && along > 6.5 ? c.go : c.gi;
      // outside and not in front of the gate: walk round the walls toward it
      const au = Math.atan2(x - c.x, z - c.z), ag = Math.atan2(ux, uz);
      let diff = ag - au; while (diff > Math.PI) diff -= Math.PI * 2; while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) > 0.6) { const an = au + Math.sign(diff) * 0.7; return { x: c.x + Math.sin(an) * (c.R + 6), z: c.z + Math.cos(an) * (c.R + 6) }; }
      return lined && along > 11 && along < 17 ? c.gi : c.go;
    }
    return null;
  }

  // fresh state for a new game
  static initial() {
    const terr = {};
    for (const s of SITES) {
      if (s.wild) continue;
      const owner = Object.keys(HOUSES).find(h => HOUSES[h].region === s.region);
      terr[s.id] = { owner, garrison: s.seat ? 8 : 5, captain: !s.seat, champion: !!s.seat, fort: s.seat ? 1 : 0 };
    }
    return terr;
  }

  blocs() { return BLOCS[this.game.S.patron] || null; }
  allied(a, b) {
    if (a === b) return true;
    // after the Broken Oath every house on the island stands together against you
    if (this.game.S.flags && this.game.S.flags.betrayed) return a !== 'player' && b !== 'player';
    const bl = this.blocs();
    if (!bl) return false;
    return bl.some(x => x.includes(a) && x.includes(b));
  }
  hostileHouses(a, b) { return a !== b && !this.allied(a, b); }
  owned(h) { return Object.keys(this.T).filter(id => this.T[id].owner === h); }
  colorOf(id) { const o = this.T[id].owner; return o === 'player' ? this.game.playerColor() : houseColor(o); }

  refreshFlags() {
    for (const [id, sh] of Object.entries(this.sh)) {
      sh.flag.userData.cloth.material.color.setHex(this.colorOf(id));
    }
  }

  // ---------------------------------------------------------------- per frame
  update(dt) {
    const g = this.game, S = g.S, p = g.player;
    for (const sh of Object.values(this.sh)) waveFlag(sh.flag, g.time + sh.site.x);
    if (!p) return;

    // garrisons appear when you come near and go back to being a number when you leave
    for (const [id, sh] of Object.entries(this.sh)) {
      const s = sh.site, t = this.T[id];
      const d = Math.hypot(p.x - s.x, p.z - s.z);
      if (d < SPAWN_R && !sh.live) this.spawnGarrison(id);
      else if (d > DESPAWN_R && sh.live) this.despawnGarrison(id);
      if (sh.live) this.updateCapture(id, dt, d);
    }

    if (!S.warOn) return;
    // the war goes on
    this.warT -= dt;
    if (this.warT <= 0) { this.warT = WAR_TICK * (0.8 + Math.random() * 0.4); this.warTick(); }
    this.incomeT -= dt;
    if (this.incomeT <= 0) { this.incomeT = INCOME_TICK; this.income(); }
    for (const b of this.bands.slice()) this.updateBand(b, dt);
    this.updateTowers(dt);
  }

  guardKind(owner, i, t) {
    if (owner === 'player') { const b = bl(t, 'barracks') + bl(t, 'castle'); return b && i % 3 === 0 ? 'archer' : b >= 2 && i % 3 === 1 ? 'soldier' : 'militia'; }
    const r = (i * 7919) % 10;
    return r < 2 ? 'archer' : r < 4 ? 'spearman' : 'soldier';
  }

  spawnGarrison(id) {
    const g = this.game, sh = this.sh[id], t = this.T[id], s = sh.site;
    sh.live = []; sh.capture = 0;
    const n = Math.min(t.garrison, t.owner === 'player' ? 6 + (t.fort || 0) + bl(t, 'castle') * 2 : g.S.act >= 4 ? 11 : 9);
    const team = t.owner;
    const color = t.owner === 'player' ? g.playerColor() : houseColor(t.owner);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.3, r = 4 + (i % 3) * 2.2;
      const u = new Unit(g, this.guardKind(t.owner, i, t), { team, x: s.x + Math.cos(a) * r, z: s.z + Math.sin(a) * r, color, home: { x: s.x, z: s.z, r: 9 }, terr: id, hpMul: 1 + (t.fort || 0) * 0.15 });
      g.units.push(u); sh.live.push(u);
    }
    if (t.owner !== 'player' && (t.captain || t.champion) && g.S.act >= 2) {
      const boss = new Unit(g, t.champion ? 'champion' : 'captain', { team, x: s.x, z: s.z - 2, color, home: { x: s.x, z: s.z, r: 7 }, terr: id, name: t.champion ? g.championName(t.owner) : 'Captain' });
      boss.isLeader = true;
      g.units.push(boss); sh.live.push(boss);
      if (t.champion && this.hostileHouses('player', t.owner)) g.ui.bossBar(boss);
    }
  }

  despawnGarrison(id) {
    const sh = this.sh[id], t = this.T[id];
    if (!sh.live) return;
    const alive = sh.live.filter(u => u.alive && u.state !== 'dead' && !u.isLeader);
    // unspawned men (beyond the cap) are still in the garrison
    const spawnedGuards = sh.live.filter(u => !u.isLeader).length;
    t.garrison = Math.max(alive.length, 0) + Math.max(0, t.garrison - spawnedGuards);
    if (t.garrison < 1 && t.owner !== 'player') t.garrison = 1;
    sh.live.forEach(u => u.alive && u.remove());
    this.game.units = this.game.units.filter(u => u.alive);
    sh.live = null;
  }

  liveDefenders(id) {
    const sh = this.sh[id];
    if (!sh.live) return 0;
    return sh.live.filter(u => u.alive && u.state !== 'dead').length;
  }

  updateCapture(id, dt, dPlayer) {
    const g = this.game, sh = this.sh[id], t = this.T[id];
    const canCapture = g.S.act >= 2 && t.owner !== 'player' && this.hostileHouses('player', t.owner);
    sh.ring.visible = canCapture;
    if (!canCapture) { sh.prog.visible = false; return; }
    const s = sh.site, p = g.player;
    // only this stronghold's own defenders, standing near the banner, can stop a capture
    const guards = sh.live.filter(u => u.alive && u.state !== 'dead');
    const near = guards.filter(u => Math.hypot(u.x - s.x, u.z - s.z) < 11);
    // when you go for the banner, the whole garrison comes to stop you
    if (dPlayer < 16) for (const u of guards) { u.target = p; if (u.home) u.home.r = 30; }
    const T = g.captureTime();
    if (dPlayer < CAPTURE_R && !near.length && p.state !== 'dead') {
      sh.capture += dt;
      sh.prog.visible = true;
      setProgress(sh.prog, sh.capture / T);
      if (sh.capture >= T) { this.capture(id, 'player'); g.ui.capInfo = null; return; }
    } else if (sh.capture > 0) {
      sh.capture = Math.max(0, sh.capture - dt * 1.5);
      setProgress(sh.prog, sh.capture / T);
      if (sh.capture === 0) sh.prog.visible = false;
    }
    // tell the player exactly what is going on at this banner
    if (dPlayer < 28) {
      g.ui.capInfo = {
        name: s.name, id,
        left: guards.length, near: near.length,
        prog: sh.capture / T, inRing: dPlayer < CAPTURE_R
      };
      g.ui.capInfoT = g.time;
    }
  }


  capture(id, house) {
    const g = this.game, t = this.T[id], sh = this.sh[id];
    const prev = t.owner;
    t.owner = house;
    t.captain = false; t.champion = false;
    t.garrison = house === 'player' ? 3 : Math.max(2, t.garrison);
    sh.capture = 0; sh.prog.visible = false;
    // the banner changes colour; garrisons are rebuilt
    if (sh.live) { sh.live.forEach(u => { if (u.alive && u.state !== 'dead') u.remove(); }); g.units = g.units.filter(u => u.alive); sh.live = null; }
    this.refreshFlags();
    // losing land makes a house angry: its neighbouring strongholds call up more men
    if (house === 'player' && g.S.act >= 2) {
      for (const n of ADJ[id] || []) { const tt = this.T[n]; if (tt && this.hostileHouses('player', tt.owner) && !this.sh[n].live) tt.garrison = Math.min(14, tt.garrison + 2); }
    }
    g.onCapture(id, prev, house);
  }

  // ---------------------------------------------------------------- economy
  income() {
    const g = this.game;
    const mine = this.owned('player');
    if (!mine.length) return;
    const gold = Math.round(mine.reduce((sum, id) => sum + siteById[id].income * 3 * (1 + 0.45 * bl(this.T[id], 'market')), 0) * g.titheMul());
    g.addGold(gold, 'Taxes from your lands');
    // your garrisons slowly grow
    for (const id of mine) { const t = this.T[id]; if (t.garrison < this.garrisonCap(t) && !this.sh[id].live) t.garrison = Math.min(this.garrisonCap(t), t.garrison + 1 + bl(t, 'barracks')); }
  }

  // ---------------------------------------------------------------- AI houses
  warTick() {
    const g = this.game;
    const houses = Object.keys(HOUSES).filter(h => h !== 'player' && h !== 'wild');
    for (const h of houses) {
      const mine = this.owned(h);
      const cap = g.S.act >= 4 ? 13 : g.S.act >= 3 ? 11 : 10;
      for (const id of mine) { const t = this.T[id]; if (t.garrison < cap && !this.sh[id].live) t.garrison += g.S.act >= 4 ? 2 : 1; }
    }
    // from Act III the houses build archer towers on their walls, great castles first
    if (g.S.act >= 3) {
      for (const h of houses) {
        if (Math.random() > (g.S.act >= 4 ? 0.5 : 0.25)) continue;
        const ids = this.owned(h).filter(id => bl(this.T[id], 'towers') < 2 && !this.sh[id].live).sort((a, b) => (siteById[b].seat ? 1 : 0) - (siteById[a].seat ? 1 : 0));
        if (ids.length) { const t = this.T[ids[0]]; t.b = t.b || {}; t.b.towers = (t.b.towers || 0) + 1; this.buildTown(ids[0]); }
      }
    }
    // a few war bands per tick across the island; more as your realm grows
    const lands = this.owned('player').length;
    const maxBands = 2 + Math.floor(lands / 6) + (g.S.act >= 4 ? 1 : 0);
    const options = [];
    for (const h of houses) {
      if (this.bands.filter(b => b.house === h).length) continue;
      for (const id of this.owned(h)) {
        const t = this.T[id];
        if (t.garrison < 7 || this.sh[id].live) continue;
        for (const n of ADJ[id]) {
          const tt = this.T[n];
          if (!tt || !this.hostileHouses(h, tt.owner)) continue;
          const def = tt.garrison * this.defence(tt);
          const vsPlayer = tt.owner === 'player';
          if (vsPlayer && g.S.act < 2) continue;
          if (t.garrison - 2 > def * (vsPlayer ? (g.S.act >= 3 ? 0.9 : 1.1) : 1.25)) options.push({ h, from: id, to: n, score: (t.garrison - def) + (vsPlayer ? 3 + lands * 0.4 : 0) + Math.random() * 3 });
        }
      }
    }
    options.sort((a, b) => b.score - a.score);
    const used = new Set();
    for (const o of options) {
      if (used.has(o.h) || used.size >= maxBands) continue;
      used.add(o.h);
      this.launch(o.h, o.from, o.to);
    }
  }

  launch(house, from, to) {
    const g = this.game, t = this.T[from];
    const size = Math.max(3, t.garrison - 2);
    t.garrison -= size;
    const a = siteById[from], b = siteById[to];
    const band = { house, from, to, size, x: a.x, z: a.z, tx: b.x, tz: b.z, units: null, id: Math.random() };
    this.bands.push(band);
    if (this.T[to].owner === 'player') g.ui.alert(`${HOUSES[house].name} marches on ${siteById[to].name}!`, b);
  }

  updateBand(b, dt) {
    const g = this.game, p = g.player;
    const near = p && Math.hypot(p.x - b.x, p.z - b.z) < SPAWN_R;
    if (near && !b.units) {
      b.units = [];
      const n = Math.min(b.size, g.S.act >= 4 ? 10 : 8);
      for (let i = 0; i < n; i++) {
        const u = new Unit(g, i === 0 && b.size >= 6 ? 'captain' : this.guardKind(b.house, i + 3), { team: b.house, x: b.x + (i % 3 - 1) * 2, z: b.z + Math.floor(i / 3) * 2, color: houseColor(b.house), band: b, slot: i });
        g.units.push(u); b.units.push(u);
      }
    } else if (!near && b.units && p && Math.hypot(p.x - b.x, p.z - b.z) > DESPAWN_R) {
      const alive = b.units.filter(u => u.alive && u.state !== 'dead');
      b.size = alive.length + Math.max(0, b.size - b.units.length);
      alive.forEach(u => u.remove()); g.units = g.units.filter(u => u.alive);
      b.units = null;
    }
    if (b.units) {
      const alive = b.units.filter(u => u.alive && u.state !== 'dead');
      if (!alive.length) { b.size -= b.units.length; b.units = null; if (b.size <= 0) return this.endBand(b, 'routed'); }
      else { b.x = alive.reduce((s, u) => s + u.x, 0) / alive.length; b.z = alive.reduce((s, u) => s + u.z, 0) / alive.length; }
    } else {
      const d = Math.hypot(b.tx - b.x, b.tz - b.z);
      const step = Math.min(d, 2.6 * dt);
      b.x += (b.tx - b.x) / (d || 1) * step; b.z += (b.tz - b.z) / (d || 1) * step;
    }
    const dt2 = Math.hypot(b.tx - b.x, b.tz - b.z);
    if (dt2 < 9) this.arrive(b, dt);
  }

  arrive(b, dt = 0) {
    const g = this.game, t = this.T[b.to];
    // the target may have changed hands while they marched
    if (!this.hostileHouses(b.house, t.owner)) { t.garrison += b.size; return this.endBand(b, 'joined'); }
    const sh = this.sh[b.to];
    // your lands are besieged first: you have time to ride to their aid
    if (t.owner === 'player' && !sh.live) {
      if (b.siege == null) { b.siege = 45; g.ui.alert(`${siteById[b.to].name} is under siege! Ride to its aid.`, siteById[b.to]); }
      b.siege -= dt;
      if (b.siege > 0) return;
    }
    if (sh.live) {
      // a live fight: the band's men are already here. When the defenders are all down, the band takes it.
      const defenders = this.liveDefenders(b.to);
      if (defenders === 0) {
        const alive = b.units ? b.units.filter(u => u.alive && u.state !== 'dead').length : b.size;
        if (alive > 0) { this.capture(b.to, b.house); this.T[b.to].garrison = alive; this.endBand(b, 'took'); }
      }
      return;
    }
    // resolved off-screen
    const att = b.size * (0.8 + Math.random() * 0.5);
    const def = t.garrison * this.defence(t) * (0.8 + Math.random() * 0.5) + (t.owner === 'player' ? 1 : 0);
    if (att > def) {
      const left = Math.max(1, Math.round(b.size - def * 0.7));
      this.capture(b.to, b.house);
      this.T[b.to].garrison = left;
      this.endBand(b, 'took');
    } else {
      t.garrison = Math.max(1, Math.round(t.garrison - att * 0.6));
      this.endBand(b, 'repelled');
      if (t.owner === 'player') g.ui.toast(`${siteById[b.to].name} held against ${HOUSES[b.house].short}!`);
    }
  }

  endBand(b, why) {
    const g = this.game;
    if (b.units) { b.units.forEach(u => { if (u.alive && u.state !== 'dead') u.remove(); }); g.units = g.units.filter(u => u.alive); }
    this.bands = this.bands.filter(x => x !== b);
    if (why === 'routed' && this.T[b.to].owner === 'player') g.ui.toast('You broke the war band!');
  }

  serialiseBands() { return this.bands.map(b => ({ house: b.house, from: b.from, to: b.to, size: b.size, x: b.x, z: b.z, tx: b.tx, tz: b.tz, siege: b.siege })); }
  restoreBands(list) { this.bands = (list || []).map(b => ({ ...b, units: null, id: Math.random() })); }
}
