// Oathbound — the living, fantastical island: monster lairs with treasure,
// rune circles, glowing fungus groves, crystal ruins, troll caves, windmills
// and farms, will-o'-wisps, a dragon's bones, Ostry's mage spire, and a
// day/night cycle.
import * as THREE from 'three';
import { LAIRS, MILLS, heightAt, addCollider, siteById, CROWN, CROWN_R, walkable } from './terrain.js';
import { makeStandingStones, makeMushrooms, makeCrystals, makeTrollCave, makeChest, makeWindmill, makeField, makeDragonBones, makeMageSpire } from './models.js';
import { Unit } from './units.js';
import { setCharacterLight } from './rig.js';

const LAIR_NAME = { troll: 'Troll Cave', spider: 'Spider Hollow', barrow: 'Haunted Barrow', crystal: 'Crystal Ruins' };
const SPAWN_R = 60, DESPAWN_R = 90, RESPAWN = 420;
export { LAIR_NAME };

export class World {
  constructor(game) {
    this.game = game;
    this.lairs = LAIRS.map(l => ({ ...l, name: LAIR_NAME[l.kind] }));
    this.anim = { runes: [], caps: [], crystals: [], fires: [], sails: [], spire: null, wisps: [], torches: [] };
    let seed = 99; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const place = (built, x, z, rot = 0) => {
      const g = built.group || built;
      g.position.set(x, heightAt(x, z), z); g.rotation.y = rot; game.scene.add(g);
      const c = Math.cos(rot), s = Math.sin(rot);
      const T = (px, pz) => ({ x: x + px * c + pz * s, z: z - px * s + pz * c });
      for (const col of built.cols || []) {
        if (col.t === 'c') { const p = T(col.x, col.z); addCollider({ t: 'c', x: p.x, z: p.z, r: col.r }); }
        else { const a = T(col.ax, col.az), b = T(col.bx, col.bz); addCollider({ t: 's', ax: a.x, az: a.z, bx: b.x, bz: b.z, r: col.r }); }
      }
      return g;
    };
    for (const l of this.lairs) {
      const built = l.kind === 'troll' ? makeTrollCave(rng) : l.kind === 'spider' ? makeMushrooms(rng) : l.kind === 'crystal' ? makeCrystals(rng) : makeStandingStones();
      const g = place(built, l.x, l.z, rng() * 6.28);
      if (g.userData.runes) this.anim.runes.push(...g.userData.runes);
      if (g.userData.caps) this.anim.caps.push(...g.userData.caps);
      if (g.userData.crystals) this.anim.crystals.push(...g.userData.crystals);
      if (g.userData.fire) this.anim.fires.push(g.userData.fire);
      l.group = g;
    }
    // farms and windmills
    MILLS.forEach((m, i) => {
      const mill = makeWindmill();
      const toRoad = Math.atan2(siteById.emberhold.x - m.x, siteById.emberhold.z - m.z);
      place({ group: mill, cols: [{ t: 'c', x: 0, z: 0, r: 2.4 }] }, m.x, m.z, toRoad);
      this.anim.sails.push(mill.userData.sails);
      [[6, 0], [-6, 2], [0, -7]].forEach(([fx, fz], k) => {
        const px = m.x + fx * Math.cos(toRoad) + fz * Math.sin(toRoad), pz = m.z - fx * Math.sin(toRoad) + fz * Math.cos(toRoad);
        if (!walkable(px, pz)) return;
        place(makeField(5, 6, [0xd8b84a, 0x8aa84a, 0xc89a3a][(i + k) % 3]), px, pz, toRoad);
      });
    });
    // the bones of an old dragon on the Crownfell's southern slope
    const bx = CROWN.x + 8, bz = CROWN.z + CROWN_R + 2;
    place(makeDragonBones(), bx, bz, 0.5);
    // Ostry's mage spire beside Owlspire
    const ow = siteById.owlspire;
    const sp = makeMageSpire();
    place(sp, ow.x + 15, ow.z - 9);
    this.anim.spire = sp.group.userData.crystal;
    // will-o'-wisps drifting near the lairs and in the fens
    const wispGeo = new THREE.SphereGeometry(0.18, 6, 4);
    const wispMat = new THREE.MeshBasicMaterial({ color: 0xb8fff0, transparent: true, opacity: 0.9 });
    for (const l of this.lairs) for (let k = 0; k < 4; k++) {
      const w = new THREE.Mesh(wispGeo, wispMat);
      const a = rng() * 6.28, r = 10 + rng() * 16;
      w.userData = { x: l.x + Math.cos(a) * r, z: l.z + Math.sin(a) * r, ph: rng() * 6.28 };
      game.scene.add(w); this.anim.wisps.push(w);
    }
    this.wispMat = wispMat;
    // markers on the lairs
    for (const l of this.lairs) {
      const st = this.state(l.id);
      l.cleared = st.cleared;
    }
    this.dayT = 0.3;
  }

  state(id) {
    const S = this.game.S;
    S.lairs = S.lairs || {};
    return S.lairs[id] = S.lairs[id] || { cleared: false, clearedAt: 0, looted: false, runeTaken: false };
  }

  // ---------------------------------------------------------------- lairs
  spawnLair(l) {
    const g = this.game, act = g.S.act;
    const list = [];
    const add = (kind, dx, dz, o = {}) => { const u = new Unit(g, kind, { team: 'monster', x: l.x + dx, z: l.z + dz, home: { x: l.x, z: l.z, r: 12 }, lair: l.id, hpMul: 1 + (act - 1) * 0.25, ...o }); u.lair = l.id; g.units.push(u); list.push(u); return u; };
    if (l.kind === 'troll') { const t = add('troll', 0, 0, { name: 'Cave Troll' }); t.isLeader = true; if (act >= 2) add('troll', 4, 3); if (act >= 3) add('troll', -4, 3); }
    else if (l.kind === 'spider') { for (let i = 0; i < 4 + act; i++) add('spider', Math.cos(i) * 6, Math.sin(i) * 6); const b = add('spider', 0, 0, { name: 'Broodmother', cfg: { hp: 240, scale: 2.2, dmg: 17, slam: true, xp: 90, gold: 30, range: 3.2 } }); b.isLeader = true; }
    else if (l.kind === 'barrow') { for (let i = 0; i < 3 + act; i++) add('wraith', Math.cos(i * 1.6) * 6, Math.sin(i * 1.6) * 6); const b = add('wraith', 0, 2, { name: 'The Barrow King', cfg: { hp: 220, scale: 1.5, dmg: 19, slam: true, combo: 2, xp: 100, gold: 30, boss: true }, look: { weapon: 'greatsword', crown: true } }); b.isLeader = true; }
    else { for (let i = 0; i < 2 + act; i++) add(i % 2 ? 'spider' : 'wraith', Math.cos(i * 1.3) * 7, Math.sin(i * 1.3) * 7); const b = add('wraith', 0, 0, { name: 'Crystal Warden', cfg: { hp: 200, scale: 1.4, dmg: 17, slam: true, xp: 90, gold: 28, boss: true }, look: { weapon: 'staff' } }); b.isLeader = true; }
    l.live = list;
  }
  despawnLair(l) { l.live.forEach(u => u.alive && u.remove()); this.game.units = this.game.units.filter(u => u.alive); l.live = null; }

  lairCleared(l) {
    const g = this.game, st = this.state(l.id);
    st.cleared = true; st.clearedAt = g.S.playTime || 0; st.looted = false;
    l.cleared = true;
    g.ui.banner(`${l.name} cleared!`);
    g.audio.play('capture');
    this.placeChest(l);
  }
  placeChest(l) {
    const g = this.game;
    const chest = makeChest();
    chest.position.set(l.x, heightAt(l.x, l.z), l.z + 2);
    g.scene.add(chest); l.chest = chest;
    g.addInteract({ id: 'chest-' + l.id, unit: { x: l.x, z: l.z + 2, alive: true }, label: 'Open chest', use: () => this.loot(l) });
  }

  loot(l) {
    const g = this.game, st = this.state(l.id);
    if (st.looted) return;
    st.looted = true;
    g.removeInteract('chest-' + l.id);
    if (l.chest) { g.scene.remove(l.chest); l.chest = null; }
    const gold = 50 + g.S.act * 40 + Math.floor(Math.random() * 40);
    g.addGold(gold, 'Treasure');
    g.addXP(40 + g.S.act * 20);
    if (!st.runeTaken) {
      st.runeTaken = true;
      g.S.points = (g.S.points || 0) + 1;
      g.ui.banner('Rune of Power! +1 attribute point');
      g.audio.play('level');
      g.chron(`Cleared the ${l.name} and claimed its rune.`);
    }
    g.save();
  }

  // ---------------------------------------------------------------- per frame
  update(dt) {
    const g = this.game, p = g.player, t = g.time;
    const night = this.updateDay(dt);
    // ambient life
    const glowK = 0.6 + night * 0.9;
    for (const m of this.anim.runes) m.opacity = (0.45 + 0.4 * Math.sin(t * 2)) * (0.6 + night * 0.4);
    for (const m of this.anim.caps) m.emissiveIntensity = (0.35 + 0.25 * Math.sin(t * 1.5)) * glowK;
    for (const m of this.anim.crystals) m.emissiveIntensity = (0.5 + 0.3 * Math.sin(t * 2.3)) * glowK;
    for (const f of this.anim.fires) { f.scale.set(1 + Math.sin(t * 13) * 0.12, 1 + Math.sin(t * 9) * 0.2, 1); }
    for (const s of this.anim.sails) s.rotation.z -= dt * 0.8;
    if (this.anim.spire) { this.anim.spire.rotation.y += dt; this.anim.spire.position.y = 30 + Math.sin(t * 1.3) * 0.6; }
    this.wispMat.opacity = 0.35 + night * 0.6;
    for (const w of this.anim.wisps) { const u = w.userData; w.position.set(u.x + Math.sin(t * 0.4 + u.ph) * 3, heightAt(u.x, u.z) + 1.6 + Math.sin(t * 1.7 + u.ph) * 0.5, u.z + Math.cos(t * 0.33 + u.ph) * 3); }
    if (!p) return;
    // lairs wake as you come near
    for (const l of this.lairs) {
      const st = this.state(l.id);
      if (st.cleared && (g.S.playTime || 0) - st.clearedAt > RESPAWN && !l.live) { st.cleared = false; l.cleared = false; }
      const d = Math.hypot(p.x - l.x, p.z - l.z);
      if (!st.cleared && !l.live && d < SPAWN_R) this.spawnLair(l);
      else if (l.live && d > DESPAWN_R) this.despawnLair(l);
      if (l.live && !st.cleared && !l.live.some(u => u.alive && u.state !== 'dead')) { l.live = null; this.lairCleared(l); }
      if (l.live && l.live[l.live.length - 1] && d < 24 && !l.announced) { l.announced = true; g.ui.toast(`☠ ${l.name}`); const boss = l.live.find(u => u.isLeader && u.alive); if (boss) g.ui.bossBar(boss); }
      if (d > 40) l.announced = false;
      if (st.cleared && !st.looted && !l.chest) this.placeChest(l);
    }
  }

  // A full day takes six minutes. Returns how dark it is (0 day .. 1 night).
  updateDay(dt) {
    const g = this.game;
    this.dayT = (this.dayT + dt / 360) % 1;
    const sunUp = Math.sin(this.dayT * Math.PI * 2);      // >0 day, <0 night
    const night = Math.max(0, Math.min(1, -sunUp * 2.2 + 0.15)) * 0.85;
    const dusk = Math.max(0, 1 - Math.abs(sunUp) * 4);
    const day = new THREE.Color(0x9fc4d6), duskC = new THREE.Color(0xe0a07a), nightC = new THREE.Color(0x3a4a72);
    const sky = day.clone().lerp(duskC, dusk * 0.7).lerp(nightC, night);
    g.scene.background.copy(sky); g.scene.fog.color.copy(sky);
    g.sun.intensity = 1.7 * (1 - night) + 0.8 * night;
    g.sun.color.setHex(night > 0.5 ? 0x9ab4ff : 0xfff0d0).lerp(new THREE.Color(0xffb080), dusk * 0.6);
    g.hemi.intensity = 1.15 * (1 - night) + 0.9 * night;
    g.hemi.color.setHex(0xf2ecd8).lerp(new THREE.Color(0x9aaee0), night);
    setCharacterLight(1 - night * 0.75);
    return night;
  }
  isNight() { return Math.sin(this.dayT * Math.PI * 2) < -0.15; }
}
