// Oathbound — boot, game state, the main loop, camera, saving.
import * as THREE from 'three';
import { buildTerrain, heightAt, walkable, siteById, SITES, world, CROWN, SK_LANDING } from './terrain.js';
import { Player, Unit, FX, WEAPONS } from './units.js';
import { makeEnvironment } from './rig.js';
import { Conquest, HOUSES, HOLDING, BLOCS, houseColor } from './conquest.js';
import { BUILDINGS, bl } from './town.js';
import { Story, RANKS } from './story.js';
import { UI } from './ui.js';
import { World } from './world.js';
import { Skarrow } from './isle.js';
import { Input } from './input.js';
import { Audio } from './audio.js';

const SAVE_KEY = 'oathbound.v2';
const PLAYER_COLOR = 0x2446a6;
const CHAMPIONS = { halloran: 'Ser Lyle of the Bell', thorne: 'Ser Hask the Wall', corvane: 'Ser Odo Reedwater', merrow: 'Ser Gaspard Salt', ostry: 'The Ash Warden', dunmore: 'Ser Pell Ironside' };

// an arrow: ash shaft, steel head, goose fletching (shared geometry)
let ARROW = null;
function makeArrow(mine) {
  if (!ARROW) {
    const shaft = new THREE.CylinderGeometry(0.025, 0.025, 1.1, 6).rotateX(Math.PI / 2);
    const head = new THREE.ConeGeometry(0.06, 0.2, 6).rotateX(Math.PI / 2).translate(0, 0, 0.64);
    const fl = new THREE.PlaneGeometry(0.14, 0.24); 
    ARROW = { shaft, head, fl, wood: new THREE.MeshStandardMaterial({ color: 0x8a6a42, roughness: 0.7 }), steel: new THREE.MeshStandardMaterial({ color: 0xc8d0d8, metalness: 0.8, roughness: 0.3 }),
      featherP: new THREE.MeshStandardMaterial({ color: 0xf0e8d0, side: THREE.DoubleSide }), featherE: new THREE.MeshStandardMaterial({ color: 0x3a2a1a, side: THREE.DoubleSide }) };
  }
  const g = new THREE.Group();
  g.add(new THREE.Mesh(ARROW.shaft, ARROW.wood), new THREE.Mesh(ARROW.head, ARROW.steel));
  [0, Math.PI / 2].forEach(r => { const f = new THREE.Mesh(ARROW.fl, mine ? ARROW.featherP : ARROW.featherE); f.position.z = -0.48; f.rotation.set(0, Math.PI / 2, r); g.add(f); });
  g.scale.setScalar(1.15);
  return g;
}

class Game {
  constructor() {
    this.canvas = document.getElementById('view');
    this.touch = matchMedia('(pointer: coarse)').matches;
    document.body.classList.toggle('touch', this.touch);
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9fc4d6);
    this.scene.fog = new THREE.Fog(0x9fc4d6, 70, 160);
    this.scene.environment = makeEnvironment(this.renderer);   // what the knights' steel reflects
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.5, 400);
    const hemi = new THREE.HemisphereLight(0xf2ecd8, 0x4a5a3a, 1.15); this.scene.add(hemi); this.hemi = hemi;
    this.sun = new THREE.DirectionalLight(0xfff0d0, 1.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera; sc.left = -45; sc.right = 45; sc.top = 45; sc.bottom = -45; sc.near = 1; sc.far = 160;
    this.sun.shadow.bias = -0.0008;
    this.scene.add(this.sun); this.scene.add(this.sun.target);
    this.terrainFx = buildTerrain(this.scene);
    this.heightAt = heightAt;

    this.input = new Input(); this.input.bindCanvas(this.canvas); this.input.bindTouch(document.getElementById('touch'));
    this.audio = new Audio();
    this.fx = new FX(this.scene, this.camera, document.getElementById('ftext'));
    this.units = []; this.arrows = []; this.interacts = [];
    this.time = 0; this.paused = 0; this.shakeT = 0;
    this.camYaw = 0; this.camPitch = 0.5; this.camZoom = 1; this.camFocus = null;
    // 'near' = low, over-the-shoulder; 'high' = the old overhead view
    try { this.camMode = localStorage.getItem('oathbound.cam') || 'near'; } catch (e) { this.camMode = 'near'; }
    this.raycaster = new THREE.Raycaster(); this.fadeT = 0;
    this.S = null;
    this.conquest = null; this.story = null; this.ui = null;
    const re = () => { this.resize(); setTimeout(() => this.resize(), 250); setTimeout(() => this.resize(), 800); };
    addEventListener('resize', re); addEventListener('orientationchange', re);
    if (window.visualViewport) visualViewport.addEventListener('resize', re);
    if (screen.orientation) screen.orientation.addEventListener('change', re);
    this.resize();
    const unlock = () => { this.audio.init(); removeEventListener('pointerdown', unlock); removeEventListener('keydown', unlock); };
    addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
    addEventListener('visibilitychange', () => { if (document.hidden && this.S && this.player) this.save(); });
  }

  // Phones and tablets play sideways. If the browser is still upright (for
  // example the phone's rotation lock is on), the whole game is drawn turned
  // 90°, so turning the phone sideways shows it the right way up.
  resize() {
    const vw = innerWidth, vh = innerHeight;
    const rot = this.touch && vh > vw;
    const w = rot ? vh : vw, h = rot ? vw : vh;
    const b = document.body;
    b.classList.toggle('rot', rot);
    b.classList.toggle('land', w > h);
    b.classList.toggle('compact', w > h && h <= 500);
    b.style.setProperty('--sw', w + 'px'); b.style.setProperty('--sh', h + 'px'); b.style.setProperty('--vw0', vw + 'px');
    this.vw = w; this.vh = h; this.rotated = rot;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 55 : 40;
    this.camera.updateProjectionMatrix();
  }

  // ---------------------------------------------------------------- state
  static fresh(name) {
    return {
      v: 2, name, act: 1, rank: 0, quest: 'start', patron: null, vow: null,
      gold: 20, xp: 0, stats: { level: 1, sword: 0, armor: 0, shield: 0, boots: 0 },
      attr: { prowess: 0, fortitude: 0, command: 0, honor: 0 }, points: 0, weapon: 'sword', weapons: ['sword'],
      terr: Conquest.initial(), flags: {}, followers: 0, warOn: false, chron: [], kills: 0, renown: 0, playTime: 0, pos: null, bands: []
    };
  }
  save() {
    if (!this.S || !this.player) return;
    this.S.pos = { x: this.player.x, z: this.player.z };
    this.S.followers = this.followers().length;
    this.S.company = this.followers().map(f => f.fkind || 'man');
    this.S.bands = this.conquest.serialiseBands();
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.S)); } catch (e) { /* storage unavailable */ }
  }
  static loadSave() { try { const s = localStorage.getItem(SAVE_KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; } }

  start(S) {
    S.attr = S.attr || { prowess: 0, fortitude: 0, command: 0, honor: 0 };
    S.points = S.points || 0; S.weapon = S.weapon || 'sword'; S.weapons = S.weapons || ['sword'];
    this.S = S;
    this.lastRank = S.rank;
    this.conquest = new Conquest(this);
    this.world = new World(this);
    this.skarrow = new Skarrow(this);
    this.story = new Story(this);
    this.ui = new UI(this);
    this.conquest.refreshFlags();
    const start = S.pos || { x: siteById.brackwater.x, z: siteById.brackwater.z + 12 };
    this.player = new Player(this, { x: start.x, z: start.z });
    this.units.push(this.player);
    this.setPatronLook();
    this.applyStats(true);
    if (S.quest === 'wyrm' || S.flags.crownOpen) { world.crownOpen = true; this.terrainFx.glow.intensity = 4; }
    this.conquest.restoreBands(S.bands);
    (S.company || Array(S.followers || 0).fill('man')).forEach(k => this.addFollower(true, k));
    if (S.act >= 6) this.skarrow.setupShips();
    if (S.quest === 'start' && !S.pos) this.story.begin('start'); else this.story.resume();
    document.getElementById('hud').hidden = false;
    document.getElementById('touch').hidden = !this.touch;
    this.saveT = 15;
  }

  // ---------------------------------------------------------------- rules
  hostile(a, b) {
    const ta = a.team, tb = b.team;
    if (ta === tb) return false;
    if (ta === 'npc' || tb === 'npc' || ta === 'dummy' || tb === 'dummy') return false;
    const special = t => ['bandit', 'arena', 'spar', 'emberguard', 'wyrm', 'monster'].includes(t);
    if (special(ta) || special(tb)) {
      const other = special(ta) ? tb : ta;
      if (other === 'player') return true;
      const wild = t => t === 'bandit' || t === 'wyrm' || t === 'monster';
      return (wild(ta) || wild(tb)) && !special(other) && other !== 'npc';
    }
    if ((ta === 'player' || tb === 'player') && this.S.act < 2) return false;
    return this.conquest.hostileHouses(ta, tb);
  }
  playerColor() { return PLAYER_COLOR; }
  // how hard house troops hit and how much they take, by act and by how much of the island you hold
  enemyScale(team) {
    const S = this.S;
    if (!S || S.act < 2 || !HOUSES[team] || team === 'player' || team === 'wild') return 1;
    const base = { 2: 1, 3: 1.2, 4: 1.45 }[S.act] ?? 1.6;
    return base + this.conquest.owned('player').length * 0.025;
  }
  smithBase(lvl) { return Math.round(55 * Math.pow(lvl + 1, 1.6) / 5) * 5; }
  holdingId() { return this.S.patron ? HOLDING[this.S.patron] : null; }
  championName(h) { return CHAMPIONS[h] || 'Champion'; }
  setPatronLook() { this.player.setLook(PLAYER_COLOR, this.S.patron ? houseColor(this.S.patron) : 0xd6aa4a); }
  equip(w) {
    if (!this.S.weapons.includes(w)) return;
    this.S.weapon = w; this.setPatronLook();
    this.ui.toast(`${WEAPONS[w].icon} ${WEAPONS[w].name}`);
    this.audio.play('ui');
  }
  cycleWeapon(dir = 1) {
    const list = this.S.weapons, i = list.indexOf(this.S.weapon);
    this.equip(list[(i + dir + list.length) % list.length]);
  }
  buyWeapon(w) {
    const W = WEAPONS[w], cost = this.price(W.cost);
    if (this.S.weapons.includes(w) || this.S.gold < cost || (W.rank && this.S.rank < W.rank)) return;
    this.S.gold -= cost; this.S.weapons.push(w); this.equip(w);
    this.audio.play('level'); this.save();
  }
  attr(k) { return this.S.attr[k] || 0; }
  price(n) { return Math.round(n * (1 - this.attr('honor') * 0.04)); }
  recruitCost() { return Math.max(12, 30 - this.attr('command') * 2); }
  titheMul() { return 1 + this.attr('honor') * 0.08; }
  captureTime() { return 3 * (1 - this.attr('honor') * 0.06); }
  spendPoint(k) {
    const S = this.S;
    if (S.points <= 0 || S.attr[k] >= 10) return;
    S.points--; S.attr[k]++;
    this.applyStats(false);
    if (k === 'fortitude') this.player.hp = Math.min(this.player.max, this.player.hp + 12);
    if (k === 'command') this.followers().forEach(f => { f.max = Math.round(50 * (1 + S.attr.command * 0.08)); });
    this.audio.play('level'); this.save();
  }
  chron(line) { (this.S.chron = this.S.chron || []).push(line); }
  xpNext() { return 60 + (this.S.stats.level - 1) * 45; }
  followers() { return this.units.filter(u => u.follow && u.alive && u.state !== 'dead' && !u.isEdric); }
  followerCap() { return 2 + this.S.rank * 2 + Math.floor(this.attr('command') / 2) + Math.min(6, this.conquest.owned('player').reduce((n, id) => n + bl(this.S.terr[id], 'barracks'), 0)); }
  troopCost(k) { const rc = this.recruitCost(); return k === 'knight' ? rc * 2 + 25 : k === 'archer' ? rc + 10 : rc; }

  applyStats(heal) {
    const st = this.S.stats, p = this.player;
    p.max = 100 + st.armor * 20 + (st.level - 1) * 8 + this.attr('fortitude') * 12;
    p.staminaMax = 100 + st.shield * 20 + this.attr('fortitude') * 8;
    if (heal) { p.hp = p.max; p.stamina = p.staminaMax; }
  }

  addGold(n, why) {
    this.S.gold += n;
    this.audio.play('coin');
    if (this.player) this.fx.text(this.player.x, 3.2, this.player.z, `+${n} gold`, '#ffd24a', 0.9);
    if (why) this.ui.toast(`${why}: +${n} gold`);
  }
  addXP(n) {
    const S = this.S;
    S.xp += n;
    while (S.xp >= this.xpNext()) {
      S.xp -= this.xpNext();
      S.stats.level++;
      this.applyStats(true);
      S.points = (S.points || 0) + 1;
      this.ui.banner(`Level ${S.stats.level}! +1 attribute point`);
      this.audio.play('level');
      this.fx.ring(this.player.x, this.player.z, 4, 0xffd24a);
    }
  }

  addFollower(silent, kind = 'man') {
    const p = this.player;
    const n = this.followers().length;
    const cm = this.attr('command'), k = 1 + cm * 0.08;
    const trim = this.S.patron ? houseColor(this.S.patron) : 0xd6aa4a;
    const TROOP = {
      man: { cfg: { dmg: 9 * k }, hpMul: k, look: { trim } },
      archer: { cfg: { dmg: 9 * k, ranged: true, range: 15, keep: 7, windup: 0.8, recover: 0.5, cooldown: 1.9, aggro: 18 }, hpMul: 0.75 * k, look: { trim, weapon: 'bow', shield: false, helm: false, hood: 0x2a3a5a, armor: 'leather', quiver: true } },
      knight: { cfg: { dmg: 16 * k, block: 0.35, range: 2.7 }, hpMul: 2.2 * k, look: { trim, armor: 'plate', plume: trim } }
    }[kind] || {};
    const u = new Unit(this, 'follower', { team: 'player', hpMul: TROOP.hpMul, cfg: TROOP.cfg, x: p.x - 2 + Math.random() * 4, z: p.z - 2 + Math.random() * 4, color: PLAYER_COLOR, follow: true, slot: n + 1, look: TROOP.look });
    u.fkind = kind;
    this.units.push(u);
    if (!silent) { this.ui.toast({ man: 'A man-at-arms joins you.', archer: 'An archer joins you.', knight: 'A knight joins you.' }[kind]); this.audio.play('horn'); }
    return u;
  }

  musterAction(id, a) {
    const S = this.S, t = S.terr[id];
    if (a === 'rest') { this.player.hp = this.player.max; this.player.stamina = this.player.staminaMax; this.followers().forEach(f => f.hp = f.max); if (S.flags.edricDown) { S.flags.edricDown = false; this.story.edric(); this.ui.toast('Ser Edric is back on his feet.'); } this.ui.toast('You rest by your banner.'); }
    const rc = this.recruitCost();
    if (a.startsWith('recruit')) {
      const kind = a.split(':')[1] || 'man', c = this.troopCost(kind);
      const ok = kind === 'man' || (kind === 'archer' && bl(t, 'barracks') >= 1) || (kind === 'knight' && bl(t, 'barracks') >= 2);
      if (ok && S.gold >= c && this.followers().length < this.followerCap()) { S.gold -= c; this.addFollower(false, kind); }
    }
    if (a.startsWith('build:')) {
      const k = a.slice(6), cb = this.conquest.canBuild(id, k);
      if (cb.ok && S.gold >= this.price(cb.cost)) { S.gold -= this.price(cb.cost); this.conquest.build(id, k); this.ui.banner(`${BUILDINGS[k].name} built at ${siteById[id].name}`); this.audio.play('level'); }
    }
    if (a === 'reinforce' && S.gold >= 25) { S.gold -= 25; t.garrison += 3 + Math.floor(this.attr('command') / 3); const sh = this.conquest.sh[id]; if (sh.live) { this.conquest.despawnGarrison(id); this.conquest.spawnGarrison(id); } this.ui.toast(`${siteById[id].name}: garrison ${t.garrison}`); }
    if (a === 'fortify' && S.gold >= 60 && t.fort < 2) { S.gold -= 60; t.fort++; this.conquest.buildTown(id); this.ui.toast(`${siteById[id].name}'s walls are stronger.`); }
    this.audio.play('coin');
    this.save();
  }
  upgrade(k, cost) {
    const S = this.S;
    cost = this.price(cost);
    if (S.gold < cost || S.stats[k] >= 5) return;
    S.gold -= cost; S.stats[k]++;
    this.applyStats(false);
    if (k === 'armor') this.player.hp = Math.min(this.player.max, this.player.hp + 20);
    this.audio.play('level');
    this.ui.toast(`${{ sword: 'Sword', armor: 'Armour', shield: 'Shield', boots: 'Boots' }[k]} improved!`);
    this.save();
  }

  // ---------------------------------------------------------------- events
  onKill(u, killer) {
    const p = this.player;
    if (u.isEdric) { this.S.flags.edricDown = true; this.ui.toast('Ser Edric is wounded and leaves the field. Rest at a banner to bring him back.'); return; }
    if (u.team === 'player') return;
    const near = Math.hypot(u.x - p.x, u.z - p.z) < 30;
    if (killer && (killer.team === 'player') || near) {
      const c = u.cfg || {};
      if (c.xp) this.addXP(c.xp);
      if (c.gold) { const gld = Math.round(c.gold * (0.6 + Math.random() * 0.8)); this.S.gold += gld; this.fx.text(u.x, 2.2, u.z, `+${gld}`, '#ffd24a', 0.8); this.audio.play('coin'); }
      this.S.kills = (this.S.kills || 0) + 1;
    }
    if (u.isLeader && u.terr) { const t = this.S.terr[u.terr]; if (t) { if (u.kind === 'champion') { t.champion = false; this.ui.banner(`${u.name} has fallen!`); } else t.captain = false; } }
    if (this.skarrow) this.skarrow.onKill(u);
    this.story.onKill(u);
  }
  onYield(u) { this.story.onYield(u); }
  onPlayerDown() {
    if (this.story.onPlayerDown()) return;
    const S = this.S;
    this.pauseWorld(true);
    const lost = Math.floor(S.gold * 0.25);
    S.gold -= lost;
    // half your company scatters when you fall
    const fl = this.followers();
    const gone = Math.ceil(fl.length / 2);
    fl.slice(0, gone).forEach(u => u.remove());
    this.units = this.units.filter(u => u.alive);
    setTimeout(() => {
      const mine = this.conquest.owned('player');
      let best = siteById.brackwater;
      if (this.player.z < -300) {
        const sk = this.skarrow, camps = sk.forts.filter(f => sk.st.broken[f.id]).map(f => ({ name: f.name, x: f.x, z: f.z - 6 }));
        best = [{ name: 'the landing', x: sk.landing.land.x, z: sk.landing.land.z - 8 }, ...camps].sort((a, b) => Math.hypot(a.x - this.player.x, a.z - this.player.z) - Math.hypot(b.x - this.player.x, b.z - this.player.z))[0];
      } else if (mine.length) best = mine.map(id => siteById[id]).sort((a, b) => Math.hypot(a.x - this.player.x, a.z - this.player.z) - Math.hypot(b.x - this.player.x, b.z - this.player.z))[0];
      this.player.state = 'idle'; this.player.rig.rotation.x = 0; this.applyStats(true);
      this.placePlayer(best.x, best.z + 8);
      this.pauseWorld(false);
      this.ui.toast(`You wake at ${best.name}. You lost ${lost} gold${gone ? ` and ${gone} of your men scattered` : ''}.`);
    }, 1400);
    this.ui.banner('You have fallen');
    this.audio.play('lost');
  }
  onCapture(id, prev, house) {
    this.ui.dirty = true;
    const name = siteById[id].name;
    if (house === 'player') {
      this.ui.banner(`${name} is yours!`);
      this.audio.play('capture');
      this.addXP(50);
      this.addGold(15 + siteById[id].income * 5);
      if (!this.S.flags['took_' + id]) { this.S.flags['took_' + id] = true; this.chron(`Took ${name}${prev && HOUSES[prev] ? ' from ' + HOUSES[prev].name : ''}.`); }
      this.save();
    } else if (prev === 'player') {
      this.ui.toast(`${name} has fallen to ${HOUSES[house].name}!`);
      this.audio.play('lost');
    }
    this.story.onCapture(id, prev, house);
  }

  placePlayer(x, z) {
    const p = this.player;
    p.x = x; p.z = z; p.kb = { x: 0, z: 0 };
    this.units.filter(u => u.follow).forEach((u, i) => { u.x = x - 2 + (i % 3) * 2; u.z = z - 3 - Math.floor(i / 3) * 2; });
    this.snapCamera = true;
  }
  travel(id) {
    const s = siteById[id];
    const busy = this.units.some(u => u.alive && u.state !== 'dead' && this.hostile(this.player, u) && u.dist(this.player) < 18);
    if (busy) { this.ui.toast('You cannot ride away in the middle of a fight.'); return; }
    this.ui.caption([`You ride for ${s.name}...`]).then(() => {});
    setTimeout(() => this.placePlayer(s.x, s.z + 8), 50);
  }

  // projectiles
  shootArrow(from, target, o = {}) {
    const a = target ? Math.atan2(target.x - from.x, target.z - from.z) : (o.dir ?? from.face);
    const sp = o.speed || 20;
    const m = makeArrow(from.isPlayer);
    m.position.set(from.x, heightAt(from.x, from.z) + 1.6, from.z); m.rotation.y = a;
    this.scene.add(m);
    this.arrows.push({ m, x: from.x, z: from.z, vx: Math.sin(a) * sp, vz: Math.cos(a) * sp, life: o.life || 1.2, life0: o.life || 1.2, y0: o.y0, from, dmg: o.dmg || from.cfg.dmg });
    this.audio.play('arrow');
  }
  updateArrows(dt) {
    for (let i = this.arrows.length - 1; i >= 0; i--) {
      const ar = this.arrows[i];
      ar.x += ar.vx * dt; ar.z += ar.vz * dt; ar.life -= dt;
      let ay = heightAt(ar.x, ar.z) + 1.4;
      // arrows from a tower drop from the platform onto their mark
      if (ar.y0 != null) { const k = Math.min(1, (ar.life0 - ar.life) / (ar.life0 * 0.6)); ay = ar.y0 + (ay - ar.y0) * k; ar.m.rotation.x = (1 - k) * 0.5; }
      ar.m.position.set(ar.x, ay, ar.z);
      let hit = false;
      for (const u of this.units) {
        if (!u.alive || u.state === 'dead' || !this.hostile(ar.from, u)) continue;
        if (Math.hypot(u.x - ar.x, u.z - ar.z) < 0.9 * (u.cfg.scale || 1)) { u.hurt(ar.dmg, ar.from); hit = true; break; }
      }
      if (hit || ar.life <= 0) { this.scene.remove(ar.m); this.arrows.splice(i, 1); }
    }
  }

  // ---------------------------------------------------------------- interactions
  addInteract(it) { this.interacts = this.interacts.filter(x => x.id !== it.id); this.interacts.push(it); }
  removeInteract(id) { this.interacts = this.interacts.filter(x => x.id !== id); }
  findInteract() {
    const p = this.player;
    let best = null, bd = 1e9;
    for (const it of this.interacts) {
      const u = it.unit; if (!u || !u.alive) continue;
      const d = Math.hypot(u.x - p.x, u.z - p.z);
      if (d < 3.6 && d < bd) { bd = d; best = it; }
    }
    if (!best && this.S.act >= 2) {
      for (const id of this.conquest.owned('player')) {
        const s = siteById[id];
        const d = Math.hypot(s.x - p.x, s.z - p.z);
        if (d < 6 && d < bd) { bd = d; best = { id: 'muster', label: 'Muster', use: () => this.ui.openMuster(id) }; }
      }
    }
    return best;
  }

  // a small chip at the bottom of the screen says how to take the camera with the mouse,
  // and a dot marks the centre while the mouse is captured
  updateLookChip(lookOK) {
    if (!this.lookChip) {
      this.lookChip = document.createElement('div'); this.lookChip.id = 'lookchip'; document.body.appendChild(this.lookChip);
      this.lookDot = document.createElement('div'); this.lookDot.id = 'lookdot'; document.body.appendChild(this.lookDot);
    }
    const inp = this.input, mouse = matchMedia('(pointer: fine)').matches && !inp.touchedRecently();
    const locked = inp.locked();
    const showChip = lookOK && mouse && !locked;
    const text = inp.lockFailed ? 'Mouse steers the camera · click again to lock it (Esc frees it)' : 'Click to lock the mouse to the camera · Esc frees it';
    if (this.lookChip.textContent !== text) this.lookChip.textContent = text;
    this.lookChip.hidden = !showChip;
    this.lookDot.hidden = !(lookOK && locked && this.camMode === 'near');
  }

  setCamMode(m) {
    this.camMode = m;
    try { localStorage.setItem('oathbound.cam', m); } catch (e) { /* storage unavailable */ }
  }

  pauseWorld(on) { this.paused = Math.max(0, this.paused + (on ? 1 : -1)); this.input.enabled = this.paused === 0; }
  shake(s) { this.shakeT = Math.max(this.shakeT, s); }

  // ---------------------------------------------------------------- loop
  tick(dt) {
    this.input.poll();
    const inp = this.input.state;
    if (this.S && this.player) {
      if (inp.mapPressed) this.ui.openMap();
      if (inp.charPressed) this.ui.openCharacter();
      if (inp.viewPressed && !this.ui.modalOpen) { this.setCamMode(this.camMode === 'near' ? 'high' : 'near'); this.ui.toast(this.camMode === 'near' ? 'Camera: close, behind the shoulder' : 'Camera: high, overhead'); }
      if (inp.weaponNext && !this.ui.modalOpen) this.cycleWeapon(1);
      if (inp.weaponSlot != null && this.S.weapons[inp.weaponSlot]) this.equip(this.S.weapons[inp.weaponSlot]);
      if (inp.pausePressed) this.ui.modalOpen ? this.ui.close() : this.ui.openPause();
    }
    // camera: mouse look (either view), one-finger drag, twist and pinch (touch), wheel and Q/E
    const lookOK = !!this.player && this.paused === 0 && !this.ui.modalOpen;
    this.input.lookOK = lookOK;
    if (!lookOK) this.input.freeMouse();
    this.updateLookChip(lookOK);
    this.camYaw += this.input.consumeYaw() + inp.turn * dt * 2;
    const dp = this.input.consumePitch();
    if (this.camMode === 'near') this.camPitch = Math.min(0.95, Math.max(0.12, this.camPitch + dp));
    this.camZoom = Math.min(1.9, Math.max(0.45, this.camZoom * this.input.consumeZoom()));
    if (this.S && this.player && this.S.rank !== this.lastRank) {
      if (this.S.rank > this.lastRank) { this.S.points = (this.S.points || 0) + 2; this.ui.toast('New rank: +2 attribute points'); }
      this.lastRank = this.S.rank;
    }
    if (this.paused === 0 && this.S && this.player) {
      this.time += dt;
      this.S.playTime = (this.S.playTime || 0) + dt;
      const p = this.player;
      const hpBefore = p.hp;
      // a sliver of hit-stop on every blow you land
      let simDt = dt;
      if (this.hitStop > 0) { this.hitStop -= dt; simDt = dt * 0.08; }
      for (const u of this.units.slice()) if (u.alive) u.update(u.isPlayer ? Math.max(simDt, dt * 0.5) : simDt);
      this.units = this.units.filter(u => u.alive);
      if (p.hp < hpBefore) { this.lastHurt = this.time; }
      // regeneration out of combat, faster by your own banners
      if (p.state !== 'dead' && this.time - (this.lastHurt || -99) > 5) {
        const home = this.S.act >= 2 && this.conquest.owned('player').some(id => Math.hypot(siteById[id].x - p.x, siteById[id].z - p.z) < 14);
        p.hp = Math.min(p.max, p.hp + dt * (home ? 14 : 2.5));
      }
      this.separate();
      this.updateArrows(dt);
      this.conquest.update(dt);
      this.world.update(dt);
      this.skarrow.update(dt);
      this.story.update(dt);
      this.nearInteract = this.findInteract();
      if (inp.usePressed && this.nearInteract) this.nearInteract.use();
      this.saveT -= dt;
      if (this.saveT <= 0) { this.saveT = 15; this.save(); }
    } else if (this.S) {
      for (const sh of Object.values(this.conquest.sh)) {}
    }
    this.terrainFx.seaTex.offset.x = (performance.now() / 40000) % 1;
    this.terrainFx.seaTex.offset.y = (performance.now() / 55000) % 1;
    this.updateCamera(dt);
    if (this.ui && this.player) this.ui.update(dt);
    this.fx.update(dt, this.vw, this.vh);
    this.renderer.render(this.scene, this.camera);
  }

  separate() {
    const us = this.units;
    for (let i = 0; i < us.length; i++) {
      const a = us[i]; if (a.state === 'dead' || a.cfg.dummy || a.cfg.static || a.kind === 'wyrm') continue;
      for (let j = i + 1; j < us.length; j++) {
        const b = us[j]; if (b.state === 'dead' || b.cfg.dummy || b.cfg.static || b.kind === 'wyrm') continue;
        const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
        const min = 0.75 * ((a.cfg.scale || 1) + (b.cfg.scale || 1));
        if (d > 0 && d < min) {
          const push = (min - d) / 2, nx = dx / d, nz = dz / d;
          if (!a.isPlayer) a.tryMove(-nx * push, -nz * push); else a.tryMove(-nx * push * 0.3, -nz * push * 0.3);
          if (!b.isPlayer) b.tryMove(nx * push, nz * push); else b.tryMove(nx * push * 0.3, nz * push * 0.3);
        }
      }
    }
  }

  updateCamera(dt) {
    const cam = this.camera;
    if (!this.player) {
      // title: a slow flight around the island
      const t = performance.now() / 1000 * 0.05;
      cam.position.set(Math.sin(t) * 190, 120, Math.cos(t) * 230);
      cam.lookAt(0, 0, 0);
      this.sun.position.set(80, 140, 60); this.sun.target.position.set(0, 0, 0);
      this.scene.fog.near = 260; this.scene.fog.far = 520; cam.far = 700; cam.updateProjectionMatrix();
      return;
    }
    const p = this.player;
    // pull back smoothly when something huge is in the fight, so you can see it whole
    const big = this.ui && this.ui.boss && this.ui.boss.alive && this.ui.boss.cfg.scale >= 2.4 && Math.hypot(this.ui.boss.x - p.x, this.ui.boss.z - p.z) < 40;
    this.bossPull = (this.bossPull || 1) + ((big ? 1.55 : 1) - (this.bossPull || 1)) * Math.min(1, dt * 1.5);
    const z = this.camZoom * (this.vw < this.vh ? 1.25 : 1) * this.bossPull;
    const near = this.camMode === 'near';
    const fogN = Math.round((near ? 85 : 70) * z), fogF = Math.round((near ? 230 : 165) * z);
    if (this.scene.fog.near !== fogN) { this.scene.fog.near = fogN; this.scene.fog.far = fogF; cam.far = near ? 480 : 420; cam.updateProjectionMatrix(); }
    const y = heightAt(p.x, p.z);
    if (!this.camFocus || this.snapCamera) this.camFocus = new THREE.Vector3(p.x, y, p.z);
    this.snapCamera = false;
    const k = Math.min(1, dt * 7);
    this.camFocus.x += (p.x - this.camFocus.x) * k; this.camFocus.y += (y - this.camFocus.y) * k; this.camFocus.z += (p.z - this.camFocus.z) * k;
    const f = this.camFocus, yaw = this.camYaw;
    const sx = Math.sin(yaw), cz = Math.cos(yaw);
    let lookY = f.y + 1.4, lookAhead = 0;
    if (near) {
      // behind and a little above: the knight sits in the lower third, the land ahead
      // fills the frame. Mouse (or a finger) tilts it up and down between ~7° and ~55°.
      const D = 15 * z, pitch = this.camPitch;
      const back = D * Math.cos(pitch), height = 1.6 + D * Math.sin(pitch);
      cam.position.set(f.x + sx * back, f.y + height, f.z + cz * back);
      // never sink the camera into a hillside behind you
      const ground = heightAt(cam.position.x, cam.position.z) + 1.6;
      if (cam.position.y < ground) cam.position.y += (ground - cam.position.y);
      this.camLift = (this.camLift || 0) + ((cam.position.y - (f.y + height)) - (this.camLift || 0)) * Math.min(1, dt * 5);
      cam.position.y = Math.max(f.y + height + this.camLift, ground - 0.4);
      lookY = f.y + 2.0; lookAhead = 3.5 * Math.cos(pitch);
    } else {
      // closer in = a lower, more over-the-shoulder angle
      const height = 22 * z * (0.75 + 0.25 * z), back = 16 * z;
      cam.position.set(f.x + sx * back, f.y + height, f.z + cz * back);
    }
    if (this.shakeT > 0) { this.shakeT -= dt; const s = this.shakeT * 1.4; cam.position.x += (Math.random() - 0.5) * s; cam.position.y += (Math.random() - 0.5) * s; }
    cam.lookAt(f.x - sx * lookAhead, lookY, f.z - cz * lookAhead);
    this.sun.position.set(p.x + 30, y + 60, p.z + 20);
    this.sun.target.position.set(p.x, y, p.z);
    this.fadeBuildings(dt);
  }

  // Buildings between the camera and the knight turn see-through, and so do
  // the walls of any stronghold you are fighting inside.
  fadeBuildings(dt) {
    if (!this.conquest) return;
    const p = this.player, cam = this.camera;
    this.fadeT -= dt;
    const doRay = this.fadeT <= 0;
    if (doRay) this.fadeT = 0.08;
    const head = new THREE.Vector3(p.x, heightAt(p.x, p.z) + 1.6, p.z);
    for (const sh of Object.values(this.conquest.sh)) {
      const s = sh.site;
      const d = Math.hypot(s.x - p.x, s.z - p.z);
      if (d > 50) { if (sh.fade !== 1 && sh.fade !== undefined) this.setFade(sh, 1); continue; }
      if (doRay) {
        let hide = d < (s.seat ? 15 : 12);
        if (!hide) {
          const dir = head.clone().sub(cam.position); const len = dir.length(); dir.normalize();
          this.raycaster.set(cam.position, dir); this.raycaster.far = len - 0.5;
          hide = this.raycaster.intersectObjects(sh.solid, false).length > 0;
        }
        sh.fadeGoal = hide ? 0.22 : 1;
      }
      // town buildings fade one by one when they stand between you and the camera
      if (doRay) for (const part of sh.town) {
        const dir = head.clone().sub(cam.position); const len = dir.length(); dir.normalize();
        this.raycaster.set(cam.position, dir); this.raycaster.far = len - 0.5;
        const hit = this.raycaster.ray.intersectBox(part.box, this.tmpV || (this.tmpV = new THREE.Vector3()));
        part.goal = part.box.containsPoint(cam.position) || (hit && hit.distanceTo(cam.position) < len) ? 0.25 : 1;
      }
      for (const part of sh.town) {
        const gl = part.goal ?? 1;
        if (Math.abs(part.fade - gl) > 0.01) { part.fade += (gl - part.fade) * Math.min(1, dt * 8); for (const m of part.mats) { const tr = part.fade < 0.99; if (m.transparent !== tr) m.needsUpdate = true; m.opacity = part.fade; m.transparent = tr; m.depthWrite = !tr; } }
      }
      const cur = sh.fade ?? 1, goal = sh.fadeGoal ?? 1;
      if (Math.abs(cur - goal) > 0.01) this.setFade(sh, cur + (goal - cur) * Math.min(1, dt * 8));
    }
  }
  setFade(sh, v) {
    sh.fade = v;
    for (const m of sh.mats) { const tr = v < 0.99; if (m.transparent !== tr) m.needsUpdate = true; m.opacity = v; m.transparent = tr; m.depthWrite = !tr; }
  }
}

// ---------------------------------------------------------------- boot
const game = new Game();
window.OATH = game;
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  game.tick(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
document.getElementById('loading').remove();

const save = Game.loadSave();
const ui0 = new UI(game);
// test hook: ?jump=act2|act3|act4&patron=thorne starts partway through
const params = new URLSearchParams(location.search);
function freshFor(name) {
  const S = Game.fresh(name), jump = params.get('jump');
  if (!jump) return S;
  const patron = params.get('patron') || 'thorne';
  Object.assign(S, { patron, act: 2, rank: 1, warOn: true, quest: 'holding', gold: 300, vow: 'truth', flags: { introShown: true, edricJoined: true } });
  S.stats.level = 5;
  S.terr[HOLDING[patron]] = { owner: 'player', garrison: 5, fort: 0 };
  const h = siteById[HOLDING[patron]]; S.pos = { x: h.x, z: h.z + 10 };
  if (jump === 'act3' || jump === 'act4') { S.act = 3; S.rank = 2; S.quest = 'seats'; S.stats.level = 9; S.stats.sword = 3; S.stats.armor = 3; }
  if (jump === 'act4') {
    // the Broken Oath: every rival land already taken
    Object.assign(S, { act: 3, rank: 3, quest: 'dominion', gold: 900 }); Object.assign(S.stats, { level: 13, sword: 3, armor: 3, shield: 2 });
    const bl = BLOCS[patron][0];
    for (const id of Object.keys(S.terr)) if (!bl.includes(S.terr[id].owner)) S.terr[id] = { owner: 'player', garrison: 4, fort: 0 };
  }
  if (jump === 'act5') { S.act = 5; S.rank = 3; S.quest = 'wyrm'; S.flags.betrayed = true; S.flags.crownOpen = true; S.stats.level = 14; S.stats.sword = 5; S.stats.armor = 5; S.stats.shield = 4; S.pos = { x: CROWN.x, z: CROWN.z + 60 }; }
  if (jump === 'act6' || jump === 'skarrow') {
    Object.assign(S, { act: 6, rank: 4, quest: jump === 'act6' ? 'voyage' : 'isle', gold: 1500 }); S.flags.betrayed = true; S.flags.crownOpen = true;
    Object.assign(S.stats, { level: 20, sword: 5, armor: 5, shield: 4, boots: 3 });
    for (const id of Object.keys(S.terr)) S.terr[id] = { owner: 'player', garrison: 6, fort: 1 };
    if (jump === 'skarrow') { S.flags.onIsle = true; S.pos = { x: SK_LANDING.x, z: SK_LANDING.z - 8 }; }
  }
  return S;
}
function goLandscape() {
  if (!game.touch) return;
  const el = document.documentElement;
  const req = el.requestFullscreen || el.webkitRequestFullscreen;
  try { const r = req && req.call(el); if (r && r.then) r.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {}); } catch (e) { /* not supported */ }
}
ui0.title(!!save, name => { goLandscape(); game.audio.init(); game.start(freshFor(name)); }, () => { goLandscape(); game.audio.init(); game.start(save); });
