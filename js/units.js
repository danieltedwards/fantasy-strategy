// Oathbound — everything that walks and fights: the knight, followers,
// soldiers, bandits, archers, captains, champions. Real-time melee with
// telegraphed enemy attacks, blocking, parries, dodge rolls and knockback.
import * as THREE from 'three';
import { makeDummy, makeSpider, mat } from './models.js';
import { makeCharacter } from './rig.js';
import { Animator, CLIPS, styleFor } from './anim.js';
import { heightAt, walkable, collides, freeSpot } from './terrain.js';

export const TYPES = {
  player:   { hp: 100, speed: 7.2, dmg: 16, range: 2.7, arc: 2.2 },
  follower: { hp: 50, speed: 7.0, dmg: 9, range: 2.4, windup: 0.4, recover: 0.5, cooldown: 1.1, block: 0, xp: 0, aggro: 13, look: { armor: 'mail', helmStyle: 'nasal' } },
  militia:  { hp: 34, speed: 4.6, dmg: 7, range: 2.4, windup: 0.5, recover: 0.6, cooldown: 1.4, block: 0.1, xp: 0, aggro: 12, look: { weapon: 'spear', shield: false, armor: 'leather', helmStyle: 'kettle' } },
  soldier:  { hp: 40, speed: 4.8, dmg: 10, range: 2.5, windup: 0.55, recover: 0.6, cooldown: 1.4, block: 0.3, xp: 12, gold: 3, aggro: 13, look: { armor: 'mail', helmStyle: 'nasal' } },
  spearman: { hp: 34, speed: 4.6, dmg: 11, range: 3.4, windup: 0.62, recover: 0.7, cooldown: 1.6, block: 0, xp: 12, gold: 3, aggro: 13, look: { weapon: 'spear', shield: false, armor: 'mail', helmStyle: 'kettle' } },
  archer:   { hp: 24, speed: 4.6, dmg: 8, range: 15, keep: 9, windup: 0.85, recover: 0.5, cooldown: 2.2, ranged: true, xp: 12, gold: 3, aggro: 18, look: { weapon: 'bow', shield: false, helm: false, hood: 0x4a5a3a, armor: 'leather', quiver: true } },
  bandit:   { hp: 26, speed: 5.4, dmg: 8, range: 2.4, windup: 0.45, recover: 0.55, cooldown: 1.2, block: 0, xp: 8, gold: 4, aggro: 12, look: { weapon: 'axe', shield: false, helm: false, hood: 0x5a4632, color: 0x6b5a44, trim: 0x3a2a1a, armor: 'leather', beard: true } },
  captain:  { hp: 120, speed: 4.8, dmg: 15, range: 2.9, windup: 0.7, recover: 0.8, cooldown: 1.6, block: 0.35, slam: true, xp: 45, gold: 18, aggro: 15, scale: 1.25, look: { plume: 0xd6aa4a, armor: 'plate' } },
  champion: { hp: 300, speed: 5.4, dmg: 19, range: 3.6, windup: 0.75, recover: 0.7, cooldown: 1.3, block: 0.3, slam: true, combo: 3, xp: 140, gold: 60, aggro: 18, scale: 1.45, boss: true, look: { weapon: 'greatsword', shield: false, plume: 0xa3311d, armor: 'plate' } },
  dummy:    { hp: 24, speed: 0, dmg: 0, xp: 2, dummy: true },
  troll:    { hp: 280, speed: 3.8, dmg: 24, range: 3.6, windup: 0.9, recover: 1.0, cooldown: 1.9, slam: true, xp: 80, gold: 28, aggro: 16, scale: 1.9, heavy: true, look: { build: 'troll', armor: 'none', helm: false, skin: 0x7f9468, hair: 0x5d6e4c, color: 0x6f6a4a, trim: 0x4a3a2a, weapon: 'club', shield: false } },
  wraith:   { hp: 64, speed: 6.4, dmg: 13, range: 2.7, windup: 0.5, recover: 0.5, cooldown: 1.1, block: 0.15, xp: 26, gold: 6, aggro: 17, model: 'wraith', look: { weapon: 'sword', shield: false, armor: 'robe', helm: false, hood: 0x2a3a40, color: 0x2a3a40, trim: 0x5a8a9a, ragged: true } },
  spider:   { hp: 42, speed: 7.4, dmg: 9, range: 2.3, windup: 0.35, recover: 0.6, cooldown: 1.0, xp: 16, gold: 3, aggro: 15, model: 'spider', scale: 1.1, beast: true },
  wyrmling: { hp: 30, speed: 6, dmg: 9, range: 2.2, windup: 0.4, recover: 0.6, cooldown: 1.2, xp: 10, gold: 2, aggro: 30, look: { weapon: 'staff', shield: false, helm: false, hood: 0x2a1a18, color: 0x3a2420, trim: 0xff6a2a, armor: 'robe' } },
  // the Kindled of Skarrow
  ashknight:  { hp: 150, speed: 5.0, dmg: 18, range: 3.4, windup: 0.7, recover: 0.7, cooldown: 1.4, block: 0.3, slam: true, combo: 2, xp: 50, gold: 14, aggro: 17, scale: 1.15, look: { weapon: 'greatsword', shield: false, armor: 'plate', color: 0x2a2426, trim: 0xff6a2a, plume: 0xff5a1a, cape: 0x3a1210 } },
  frosttroll: { hp: 380, speed: 3.9, dmg: 28, range: 3.8, windup: 0.95, recover: 1.0, cooldown: 1.8, slam: true, xp: 100, gold: 30, aggro: 17, scale: 2.0, heavy: true, look: { build: 'troll', armor: 'none', helm: false, skin: 0x9ab4c4, hair: 0xe8f0f6, color: 0x5a6a78, trim: 0x3a4a58, weapon: 'club', shield: false } },
  icewraith:  { hp: 80, speed: 6.6, dmg: 15, range: 2.8, windup: 0.5, recover: 0.5, cooldown: 1.0, block: 0.15, xp: 30, gold: 7, aggro: 18, model: 'wraith', look: { weapon: 'sword', shield: false, armor: 'robe', helm: false, hood: 0x4a6a80, color: 0x3a5a70, trim: 0xbfe6ff, ragged: true } },
  kindarcher: { hp: 44, speed: 4.8, dmg: 12, range: 16, keep: 9, windup: 0.8, recover: 0.5, cooldown: 2.0, ranged: true, xp: 18, gold: 5, aggro: 20, look: { weapon: 'bow', shield: false, helm: false, hood: 0x2a1a18, color: 0x3a2420, trim: 0xff6a2a, armor: 'leather', quiver: true } }
};

let NEXT = 1;
const tmp = new THREE.Vector3();
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

export class Unit {
  constructor(game, kind, opts = {}) {
    this.id = NEXT++;
    this.game = game;
    this.kind = kind;
    this.cfg = { ...TYPES[kind], ...(opts.cfg || {}) };
    this.team = opts.team ?? kind;
    this.name = opts.name ?? null;
    this.x = opts.x ?? 0; this.z = opts.z ?? 0;
    if (!opts.noNudge) { const f = freeSpot(this.x, this.z, 0.5); this.x = f.x; this.z = f.z; }
    this.face = opts.face ?? 0;
    // house soldiers grow tougher as the war goes on and as your realm grows
    const es = game.enemyScale ? game.enemyScale(this.team) : 1;
    if (es !== 1 && this.cfg.dmg) this.cfg.dmg = this.cfg.dmg * (1 + (es - 1) * 0.75);
    this.max = Math.round(this.cfg.hp * (opts.hpMul ?? 1) * es);
    this.hp = this.max;
    this.state = 'idle'; this.t = 0; this.cd = Math.random();
    this.home = opts.home ?? null;          // { x, z, r }: guards stay near home
    this.tag = opts.tag ?? null;
    this.terr = opts.terr ?? null;
    this.band = opts.band ?? null;
    this.nonlethal = !!opts.nonlethal;
    this.follow = !!opts.follow;
    this.slot = opts.slot ?? 0;
    this.alive = true;
    this.kb = { x: 0, z: 0 };
    this.vx = 0; this.vz = 0; this.speedNow = 0;
    const look = { ...(this.cfg.look || {}), ...(opts.look || {}) };
    look.scale = (this.cfg.scale || 1) * 1.15;
    if (this.cfg.dummy) this.mesh = makeDummy();
    else if (this.cfg.model === 'spider') this.mesh = makeSpider(this.cfg.scale || 1);
    else this.buildBody(charLook({ ...look, color: opts.color ?? look.color ?? 0x777777 }));
    this.parts = this.mesh.userData.parts;
    this.rig = this.mesh.userData.rig;
    this.mesh.position.set(this.x, heightAt(this.x, this.z), this.z);
    game.scene.add(this.mesh);
    this.tele = null;
  }

  // a detailed, skinned body with its own animator
  buildBody(o) {
    this.look = o;
    this.mesh = makeCharacter(o);
    this.char = this.mesh.userData.char;
    this.anim = new Animator(this.char, styleFor(o.weapon ?? 'sword', o.shield !== false));
    if (this.cfg.model === 'wraith') {
      // see-through and glowing: the barrow dead
      const m = this.char.material;
      m.transparent = true; m.opacity = 0.72; m.depthWrite = false; m.emissive.setHex(0x2a7a8c); m.color.setHex(0xaad8e0);
      this.char.mesh.castShadow = false;
      const eyes = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 4), new THREE.MeshBasicMaterial({ color: 0x8affff }));
      [-1, 1].forEach(sx => { const e = eyes.clone(); e.position.set(sx * 0.04, 0.145, 0.11); this.char.bones[4].add(e); });
      this.hover = true;
    }
  }

  get pos() { return { x: this.x, z: this.z }; }
  dist(o) { return Math.hypot(o.x - this.x, o.z - this.z); }

  telegraph(on, radius = 1.3, big = false) {
    if (on && !this.tele) {
      this.tele = new THREE.Mesh(new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: big ? 0xff3a1a : 0xff5a3a, transparent: true, opacity: 0, depthWrite: false }));
      this.tele.rotation.x = -Math.PI / 2;
      this.game.scene.add(this.tele);
    }
    if (this.tele) {
      this.tele.visible = on;
      if (on) { this.tele.scale.setScalar(radius); this.tele.position.set(this.x, heightAt(this.x, this.z) + 0.12, this.z); }
    }
  }

  remove() {
    this.alive = false;
    this.game.scene.remove(this.mesh);
    if (this.char) this.char.dispose();
    if (this.trail) this.trail.dispose();
    if (this.tele) { this.game.scene.remove(this.tele); this.tele.geometry.dispose(); this.tele.material.dispose(); this.tele = null; }
  }

  // ---------------------------------------------------------------- damage
  hurt(dmg, from, heavy = false) {
    if (!this.alive || this.state === 'dead') return false;
    const g = this.game;
    if (this.state === 'roll' && this.isPlayer) return false;
    const facingFrom = from ? Math.abs(angDiff(Math.atan2(from.x - this.x, from.z - this.z), this.face)) < 1.25 : false;
    if (this.state === 'block' && facingFrom) {
      if (this.isPlayer && g.time - this.blockStart < 0.22 + this.attr('prowess') * 0.008 && from && !from.isPlayer) {
        from.stagger(1.3);
        this.parryT = 0.4; this.riposteT = 1.2;
        g.hitStop = 0.12;
        g.fx.text(this.x, 2.6, this.z, 'PARRY!', '#ffd24a', 1.3);
        g.fx.ring(this.x, this.z, 2.4, 0xffe08a);
        g.fx.burst(this.x + Math.sin(this.face), 1.6, this.z + Math.cos(this.face), 0xffe08a, 14);
        g.audio.play('parry');
        g.shake(0.25);
        return false;
      }
      dmg *= this.isPlayer ? 0.2 : 0.25;
      if (this.anim) this.anim.jolt(1);
      if (this.isPlayer) { this.stamina -= 12 + dmg * 2; if (this.stamina <= 0) { this.stamina = 0; this.stagger(0.8); g.fx.text(this.x, 2.6, this.z, 'GUARD BROKEN', '#ff8a6a'); } }
      g.audio.play('clang');
      g.fx.burst(this.x + Math.sin(this.face) * 0.8, 1.4, this.z + Math.cos(this.face) * 0.8, 0xffffff, 6);
    } else {
      if (this.anim) this.anim.flinch(heavy ? 1.6 : 1);
      g.fx.burst(this.x, 1.4, this.z, this.cfg.dummy ? 0xd6b25a : 0xb02a1a, heavy ? 12 : 7);
      g.audio.play(heavy ? 'heavy' : 'hit');
    }
    dmg = Math.max(1, Math.round(dmg));
    this.hp -= dmg;
    this.hitT = 0.15;
    g.fx.text(this.x, 2.4 + (this.cfg.scale || 1), this.z, String(dmg), this.isPlayer || this.team === 'player' ? '#ff6a5a' : '#ffffff', heavy ? 1.3 : 1);
    if (from) {
      const a = Math.atan2(this.x - from.x, this.z - from.z);
      const k = (heavy ? 9 : 5) / (this.cfg.scale || 1) / (this.cfg.boss || this.cfg.heavy ? 3 : 1);
      this.kb.x += Math.sin(a) * k; this.kb.z += Math.cos(a) * k;
    }
    if (this.isPlayer) g.shake(0.2);
    if (heavy && !this.cfg.boss && this.state !== 'block') this.stagger(0.45);
    if (this.hp <= 0) {
      if (this.nonlethal) { this.hp = 1; g.onYield(this, from); return true; }
      this.die(from);
    } else if (!this.isPlayer && this.state === 'idle' && from) { this.target = from; }
    return true;
  }

  stagger(s) {
    if (!this.alive || this.state === 'dead') return;
    this.state = 'stagger'; this.t = s; this.telegraph(false); this.atkE = null; this.slamming = false;
  }

  die(killer) {
    this.state = 'dead'; this.t = 2.2; this.hp = 0; this.deadE = 0;
    this.telegraph(false);
    this.game.onKill(this, killer);
  }

  // ---------------------------------------------------------------- AI
  findTarget() {
    const g = this.game;
    let best = null, bd = this.cfg.aggro ?? 12;
    if (this.target && this.target.alive && this.target.state !== 'dead' && this.dist(this.target) < bd * 1.6) return this.target;
    for (const u of g.units) {
      if (u === this || !u.alive || u.state === 'dead' || u.cfg.dummy) continue;
      if (!g.hostile(this, u)) continue;
      const d = this.dist(u);
      if (d < bd) { bd = d; best = u; }
    }
    return best;
  }

  moveToward(tx, tz, speed, dt, stopAt = 0) {
    const way = this.game.conquest && this.game.conquest.waypoint(this.x, this.z, tx, tz);
    if (way) { tx = way.x; tz = way.z; stopAt = 0; }
    const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz);
    if (d <= stopAt) { this.speedNow = 0; return d; }
    const step = Math.min(speed * dt, d - stopAt);
    // steer around walls, trees and rocks: try straight, then fan out, keeping to one side
    const base = Math.atan2(dx, dz);
    let moved = false, ang = base;
    const side = this.avoidSide || (this.id % 2 ? 1 : -1);
    for (const k of [0, 0.45, 0.9, 1.35, 1.8, -0.45, -0.9, -1.35]) {
      ang = base + k * side;
      const nx = this.x + Math.sin(ang) * step, nz = this.z + Math.cos(ang) * step;
      if (this.canStand(nx, nz)) {
        this.x = nx; this.z = nz; moved = true;
        if (k !== 0) { this.avoidT = 1.2; this.avoidSide = side; } else if ((this.avoidT -= dt) <= 0) this.avoidSide = 0;
        break;
      }
    }
    if (!moved) this.avoidSide = -side;
    this.face = turnToward(this.face, moved ? ang : base, dt * 10);
    this.speedNow = speed;
    return d;
  }

  // terrain and solid objects both block; a unit already stuck inside something may move out
  canStand(x, z) {
    if (!walkable(x, z)) return false;
    if (this.ghost) return true;
    const rad = 0.42 * (this.cfg.scale || 1);
    return !collides(x, z, rad) || collides(this.x, this.z, rad);
  }
  tryMove(mx, mz) {
    const nx = this.x + mx, nz = this.z + mz;
    if (this.canStand(nx, nz)) { this.x = nx; this.z = nz; return true; }
    if (this.canStand(nx, this.z)) { this.x = nx; return true; }
    if (this.canStand(this.x, nz)) { this.z = nz; return true; }
    return false;
  }

  strikeArc(range, arc, dmg, heavy) {
    const g = this.game;
    let hitAny = false;
    for (const u of g.units) {
      if (u === this || !u.alive || u.state === 'dead') continue;
      if (!g.hostile(this, u) && !(u.cfg.dummy && this.isPlayer)) continue;
      const d = this.dist(u);
      const reach = range + 0.5 * (u.cfg.scale || 1);
      if (d > reach) continue;
      const a = Math.atan2(u.x - this.x, u.z - this.z);
      if (Math.abs(angDiff(a, this.face)) > arc / 2 && d > 1.2) continue;
      if (u.hurt(dmg * (0.85 + Math.random() * 0.3), this, heavy)) hitAny = true;
    }
    if (hitAny && this.isPlayer) g.hitStop = heavy ? 0.09 : 0.045;
    return hitAny;
  }

  update(dt) {
    const g = this.game;
    if (this.hitT > 0) this.hitT -= dt;
    // knockback
    if (Math.abs(this.kb.x) + Math.abs(this.kb.z) > 0.01) {
      this.tryMove(this.kb.x * dt, this.kb.z * dt);
      this.kb.x *= Math.pow(0.002, dt); this.kb.z *= Math.pow(0.002, dt);
    }
    if (this.state === 'dead') {
      this.t -= dt;
      if (this.char) this.animate(dt);
      else this.rig.rotation.x = Math.min(Math.PI / 2, this.rig.rotation.x + dt * 5);
      if (this.t < 0.8) this.mesh.position.y = heightAt(this.x, this.z) - (0.8 - this.t) * 1.2;
      if (this.t <= 0) this.remove();
      return;
    }
    if (this.atkE != null) this.atkE += dt;
    this.cd -= dt;
    if (!this.isPlayer) this.think(dt);
    this.animate(dt);
  }

  think(dt) {
    const g = this.game, c = this.cfg;
    this.speedNow = 0;
    if (c.dummy) return;
    if (this.state === 'stagger') { this.t -= dt; if (this.t <= 0) this.state = 'idle'; return; }
    if (this.state === 'windup') {
      this.t -= dt;
      // a glint on the blade just before it falls: block now to parry
      if (!this.glinted && !c.ranged && this.t < 0.24 && this.char) { this.glinted = true; this.game.fx.glint(this); }
      const T = this.windT || c.windup;
      const prog = 1 - Math.max(0, this.t) / T;
      if (this.tele) this.tele.material.opacity = 0.15 + prog * 0.45;
      if (this.target && !this.slamming) this.face = turnToward(this.face, Math.atan2(this.target.x - this.x, this.target.z - this.z), dt * 3);
      if (this.t <= 0) {
        this.telegraph(false);
        if (c.ranged) {
          if (this.target) g.shootArrow(this, this.target);
        } else if (this.slamming) {
          g.fx.ring(this.x, this.z, 4.6, 0xff7a3a);
          g.shake(0.35);
          g.audio.play('slam');
          for (const u of g.units) if (u !== this && u.alive && u.state !== 'dead' && g.hostile(this, u) && this.dist(u) < 4.6) u.hurt(c.dmg * 1.4, this, true);
        } else {
          g.audio.play('swing');
          this.strikeArc(c.range, 1.9, c.dmg, false);
        }
        this.state = 'strike'; this.t = 0.18; this.combo = (this.combo || 0) + 1; this.atkE = 0;
      }
      return;
    }
    if (this.state === 'strike') {
      this.t -= dt;
      if (this.t <= 0) {
        if (c.combo && this.combo < c.combo && !this.slamming && this.target && this.dist(this.target) < c.range + 1.5) {
          this.state = 'windup'; this.t = c.windup * 0.55; this.windT = this.t; this.atkClip = this.pickClip(); this.glinted = false; this.atkE = null; this.telegraph(true, 1.3);
        } else { this.state = 'recover'; this.t = c.recover * (this.enraged ? 0.6 : 1); this.combo = 0; this.slamming = false; }
      }
      return;
    }
    if (this.state === 'recover') { this.t -= dt; if (this.t <= 0) { this.state = 'idle'; this.atkE = null; this.cd = c.cooldown * (0.7 + Math.random() * 0.6) * (this.enraged ? 0.6 : 1); } return; }
    if (this.state === 'block') { this.t -= dt; if (this.t <= 0) this.state = 'idle'; return; }

    // following the knight
    const p = g.player;
    if (this.follow && p) {
      const enemy = this.findTarget();
      const nearP = enemy && enemy.dist(p) < 16;
      if (!nearP) {
        this.target = null;
        const a = p.face + Math.PI + (this.slot - 1.5) * 0.55;
        const r = 2.6 + Math.floor(this.slot / 4) * 1.6;
        const tx = p.x + Math.sin(a) * r, tz = p.z + Math.cos(a) * r;
        const d = Math.hypot(tx - this.x, tz - this.z);
        if (d > 70) { this.x = tx; this.z = tz; return; }
        if (d > 0.8) this.moveToward(tx, tz, Math.min(c.speed * 1.25, Math.max(2.5, d * 1.8)), dt);
        return;
      }
    }

    const t = this.findTarget();
    this.target = t;
    if (!t) {
      // walk home or along a march
      if (this.band) {
        const b = this.band;
        const tx = b.tx + (this.slot % 3 - 1) * 2, tz = b.tz + Math.floor(this.slot / 3) * 2;
        this.moveToward(tx, tz, c.speed * 0.6, dt, 1.5);
      } else if (this.home) {
        const d = Math.hypot(this.home.x - this.x, this.home.z - this.z);
        if (d > this.home.r) this.moveToward(this.home.x, this.home.z, c.speed * 0.7, dt, this.home.r * 0.5);
        else if (Math.random() < dt * 0.15) this.wander = { x: this.home.x + (Math.random() - 0.5) * this.home.r * 1.4, z: this.home.z + (Math.random() - 0.5) * this.home.r * 1.4 };
        if (this.wander && d <= this.home.r) { if (this.moveToward(this.wander.x, this.wander.z, 1.6, dt, 0.5) < 0.6) this.wander = null; }
      }
      return;
    }
    // leash
    if (this.home && !this.band && Math.hypot(this.home.x - this.x, this.home.z - this.z) > this.home.r + 26) {
      this.target = null; this.moveToward(this.home.x, this.home.z, c.speed, dt, 2); return;
    }
    const d = this.dist(t);
    if (c.ranged) {
      if (d < c.keep) {
        const a = Math.atan2(this.x - t.x, this.z - t.z);
        this.tryMove(Math.sin(a) * c.speed * dt, Math.cos(a) * c.speed * dt);
        this.face = Math.atan2(t.x - this.x, t.z - this.z);
        this.speedNow = c.speed;
      } else if (d > c.range) this.moveToward(t.x, t.z, c.speed, dt);
      else this.face = turnToward(this.face, Math.atan2(t.x - this.x, t.z - this.z), dt * 8);
      if (d <= c.range && this.cd <= 0) { this.state = 'windup'; this.t = c.windup; this.windT = this.t; this.atkClip = 'draw'; this.atkE = null; g.audio.play('draw', this); }
      return;
    }
    // shield up when the knight swings close by
    if (c.block && t.isPlayer && t.state === 'attack' && d < 3.4 && Math.random() < c.block * dt * 6) {
      this.state = 'block'; this.t = 0.7; this.face = Math.atan2(t.x - this.x, t.z - this.z); return;
    }
    if (d > c.range * 0.85) { this.moveToward(t.x, t.z, c.speed * (this.enraged ? 1.25 : 1), dt, c.range * 0.75); return; }
    this.face = turnToward(this.face, Math.atan2(t.x - this.x, t.z - this.z), dt * 8);
    if (this.cd <= 0) {
      this.slamming = c.slam && Math.random() < (this.enraged ? 0.45 : 0.3);
      this.state = 'windup';
      this.t = this.slamming ? c.windup * 1.5 : c.windup * (this.enraged ? 0.75 : 1);
      this.windT = this.t; this.combo = 0; this.atkClip = this.pickClip(); this.glinted = false; this.atkE = null;
      this.telegraph(true, this.slamming ? 4.6 : 1.3 * (c.scale || 1), this.slamming);
    } else {
      // circle the target while waiting
      const a = Math.atan2(this.x - t.x, this.z - t.z) + (this.id % 2 ? 1 : -1) * dt * 0.7;
      const r = Math.max(c.range * 0.8, d);
      this.tryMove(t.x + Math.sin(a) * r - this.x, t.z + Math.cos(a) * r - this.z);
      this.speedNow = 1.5;
    }
    if (c.boss && !this.enraged && this.hp < this.max / 2) {
      this.enraged = true;
      g.fx.text(this.x, 4.5, this.z, 'ENRAGED', '#ff5a3a', 1.4);
      g.shake(0.3);
    }
  }

  // which swing an enemy throws next
  pickClip() {
    const c = this.cfg, w = (this.look && this.look.weapon) || 'sword', n = this.combo || 0;
    if (c.ranged) return 'draw';
    if (this.slamming) return w === 'greatsword' ? 'finisher' : 'chop';
    if (w === 'spear') return 'thrust';
    if (w === 'staff') return 'cast';
    if (w === 'axe' || w === 'club') return (n + this.id) % 2 ? 'chop' : 'slash1';
    if (w === 'greatsword') return ['slash1', 'slash2', 'slash3'][n % 3];
    return (n + this.id) % 2 ? 'slash2' : 'slash1';
  }
  // the clip and time an enemy is showing right now
  enemyAct() {
    const c = this.cfg, s = this.state, clip = this.atkClip;
    if (!clip || !CLIPS[clip]) return null;
    const hit = CLIPS[clip].hit;
    if (s === 'windup') {
      const T = this.windT || c.windup, p = Math.min(1, 1 - Math.max(0, this.t) / T);
      // coil quickly, then hang at the top of the swing: that pause is the tell
      return { clip, t: (1 - Math.pow(1 - p, 2.4)) * (hit - 0.08) };
    }
    if (this.atkE != null && (s === 'strike' || s === 'recover')) {
      const e = this.atkE, t = e < 0.07 ? hit - 0.08 + (e / 0.07) * 0.08 : hit + (e - 0.07) / (0.22 + c.recover * 0.7) * (1 - hit);
      return t < 1 ? { clip, t } : null;
    }
    return null;
  }
  combatNow() {
    if (this.isPlayer) return this.inCombat;
    return !!(this.target && this.target.alive && this.target.state !== 'dead') || this.state === 'windup' || this.state === 'block';
  }

  animate(dt) {
    const P = this.parts, s = this.state;
    this.mesh.position.set(this.x, heightAt(this.x, this.z) - (s === 'dead' && this.t < 0.8 ? (0.8 - this.t) * 1.2 : 0), this.z);
    this.mesh.rotation.y = this.face;
    if (this.cfg.dummy) { P.body.rotation.z = this.hitT > 0 ? Math.sin(this.hitT * 60) * 0.25 : 0; return; }
    if (!this.char) {
      // beasts keep their own simple motion
      this.walkT = (this.walkT || 0) + dt * (this.speedNow > 0.1 ? 4 + this.speedNow : 0);
      const mv = Math.min(1, this.speedNow / 2);
      if (P.legs) P.legs.forEach((l, i) => {
        const set = ((i % 4) + (i < 4 ? 0 : 1)) % 2, ph = this.walkT * 2.2 + set * Math.PI, u = l.userData;
        l.rotation.y = u.base + Math.sin(ph) * 0.32 * mv * u.side;
        u.femurJ.rotation.z = 0.75 + Math.max(0, Math.cos(ph)) * 0.35 * mv + (s === 'windup' && i % 4 === 0 ? 0.9 : 0);
        u.knee.rotation.z = -1.95 - Math.max(0, Math.cos(ph)) * 0.2 * mv;
      });
      this.bodyX = (this.bodyX || 0) + ((s === 'windup' ? -0.35 : s === 'strike' ? 0.3 : s === 'stagger' ? -0.2 : 0) - (this.bodyX || 0)) * Math.min(1, dt * 14);
      P.body.rotation.x = this.bodyX;
      P.body.position.y = 0.75 + Math.abs(Math.sin(this.walkT * 2.2)) * 0.05 * mv;
      if (s === 'dead') this.rig.rotation.z = Math.min(Math.PI, this.rig.rotation.z + dt * 6);
      const pop2 = this.hitT > 0 ? 1 + this.hitT * 1.2 : 1; this.mesh.scale.setScalar(pop2);
      return;
    }
    // how the body is actually moving, in its own frame
    const lx = this.lastX ?? this.x, lz = this.lastZ ?? this.z, lf = this.lastFace ?? this.face;
    this.lastX = this.x; this.lastZ = this.z; this.lastFace = this.face;
    const idt = 1 / Math.max(dt, 1e-4);
    let vx = (this.x - lx) * idt, vz = (this.z - lz) * idt;
    if (Math.hypot(vx, vz) > 30) { vx = 0; vz = 0; }     // a teleport, not a stride
    const sp = Math.hypot(vx, vz);
    this.spS = (this.spS || 0) + (sp - (this.spS || 0)) * Math.min(1, dt * 12);
    const c = Math.cos(this.face), sn = Math.sin(this.face);
    let lvx = vx * c - vz * sn, lvz = vx * sn + vz * c;
    const lm = Math.hypot(lvx, lvz); if (lm > 0.01) { lvx /= lm; lvz /= lm; } else { lvx = 0; lvz = 1; }
    this.lv = this.lv || { x: 0, z: 1 };
    this.lv.x += (lvx - this.lv.x) * Math.min(1, dt * 10); this.lv.z += (lvz - this.lv.z) * Math.min(1, dt * 10);
    const yawRate = angDiff(this.face, lf) * idt;
    const st = { speed: s === 'roll' || s === 'dead' ? 0 : this.spS, vx: this.lv.x, vz: this.lv.z, yawRate, combat: this.combatNow(), act: null, pose: null, hover: this.hover };
    const foe = this.isPlayer ? this.lookAt : this.target;
    if (foe && foe.alive && s !== 'dead') st.lookYaw = angDiff(Math.atan2(foe.x - this.x, foe.z - this.z), this.face);
    // what the body is doing
    if (s === 'dead') st.pose = 'dead';
    else if (s === 'roll') st.pose = 'roll';
    else if (s === 'stagger') st.pose = 'stagger';
    else if (this.isPlayer) st.act = this.playerAct();
    else st.act = this.enemyAct();
    if (!st.act && !st.pose && s === 'block') st.pose = 'block';
    this.anim.update(dt, st);
    // whole-body moves: the roll, the spin, the fall
    const rig = this.rig;
    rig.position.set(0, 0, 0); rig.rotation.set(0, 0, 0);
    if (s === 'roll') {
      const th = (1 - this.t / 0.38) * Math.PI * 2, h = 0.75;
      rig.rotation.x = th; rig.position.set(0, h - h * Math.cos(th), -h * Math.sin(th));
    } else if (s === 'spin') {
      rig.rotation.y = this.spinAngle || 0;
    } else if (s === 'dead') {
      this.deadE = (this.deadE || 0) + dt;
      const k = Math.min(1, Math.max(0, (this.deadE - 0.22) / 0.42));
      rig.rotation.x = -k * k * 1.42 + (k >= 1 ? Math.sin(Math.min(1, (this.deadE - 0.64) * 6) * Math.PI) * 0.06 : 0);
    }
    const fl = this.hitT > 0 ? this.hitT * 2.2 : 0;
    if (fl !== this.lastFlash) { this.char.flash(fl); this.lastFlash = fl; }
  }
}

export function turnToward(a, b, k) {
  const d = angDiff(b, a);
  return a + Math.max(-k, Math.min(k, d));
}

// Fills in what a look leaves out: armour, helmet and build.
export function charLook(look) {
  const o = { ...look };
  if (o.skirt) { o.armor = 'gown'; o.build = 'slim'; o.longHair = true; o.shield = false; }
  if (!o.armor) o.armor = o.helm === false ? 'leather' : (o.plume || o.crown) ? 'plate' : 'mail';
  if (o.armor === 'mail' && o.plume && o.helm !== false && !o.hood) { o.armor = 'plate'; o.helmStyle = 'great'; }   // a plume marks a knight
  if (o.armor === 'plate' && !o.helmStyle) o.helmStyle = 'great';
  if (o.armor === 'mail' && !o.helmStyle) o.helmStyle = 'nasal';
  if (o.weapon === 'none') o.shield = false;
  delete o.skirt;
  return o;
}

// ---------------------------------------------------------------- weapons
// dmg / spd are multipliers. chain: the swings of a full combo, in order. Each
// swing names its clip (anim.js), its length in seconds, how far it carries
// you forward, its damage, arc and extra reach. The last swing is heavy.
const S = (clip, dur, step, dmg, arc, o = {}) => ({ clip, dur, step, dmg, arc, ...o });
export const WEAPONS = {
  sword:      { name: 'Arming Sword', icon: '🗡', dmg: 1.0, spd: 1.0, range: 2.7, arc: 2.2, cost: 0, model: 'sword', shield: true, note: 'Balanced. A flowing 4-hit combo ending in a leaping slam. Shield for blocking and parries.',
    chain: [S('slash1', 0.42, 0.45, 1.0, 2.3), S('slash2', 0.4, 0.45, 1.0, 2.3), S('slash3', 0.46, 0.85, 1.15, 2.9, { reach: 0.3 }), S('finisher', 0.62, 0.9, 1.9, 2.5, { heavy: true, ring: true, reach: 0.4 })] },
  spear:      { name: 'War Spear', icon: '🔱', dmg: 0.9, spd: 1.1, range: 3.9, arc: 1.2, cost: 80, model: 'spear', shield: true, note: 'Long reach. Two quick thrusts, a sweep, then a driving lunge.',
    chain: [S('thrust', 0.36, 0.35, 1.0, 1.1), S('thrust', 0.36, 0.35, 1.0, 1.1), S('slash3', 0.48, 0.5, 1.0, 2.6, { reach: -0.6 }), S('thrust', 0.5, 1.5, 1.8, 1.2, { heavy: true, reach: 0.5 })] },
  axe:        { name: 'Bearded Axe', icon: '🪓', dmg: 1.45, spd: 0.78, range: 2.6, arc: 2.5, cost: 120, model: 'axe', shield: true, note: 'Slow, brutal, wide. Two cleaving swings, then a staggering overhead chop.',
    chain: [S('slash1', 0.46, 0.45, 1.0, 2.6), S('slash2', 0.44, 0.45, 1.0, 2.6), S('chop', 0.6, 0.7, 1.7, 2.0, { heavy: true, ring: true })] },
  bow:        { name: 'Yew Longbow', icon: '🏹', dmg: 0.85, spd: 1.0, range: 24, ranged: true, cost: 140, model: 'bow', shield: false, note: 'Shoot from range. No blocking: roll instead.' },
  greatsword: { name: 'Greatsword', icon: '⚔', dmg: 1.75, spd: 0.68, range: 3.4, arc: 2.9, cost: 320, model: 'greatsword', shield: false, rank: 2, note: 'Two-handed. Huge sweeping blows ending in a leaping cleave. Parry with the blade.',
    chain: [S('slash1', 0.56, 0.5, 1.0, 3.0), S('slash2', 0.54, 0.5, 1.0, 3.0), S('finisher', 0.74, 1.0, 1.8, 2.6, { heavy: true, ring: true, reach: 0.4 })] }
};
for (const w of Object.values(WEAPONS)) w.combo = w.chain ? w.chain.length : 1;
// moves outside the chain
const RIPOSTE = S('thrust', 0.42, 1.3, 3.0, 1.6, { heavy: true, reach: 0.6, riposte: true });
const DASH = S('slash3', 0.5, 2.6, 1.5, 2.6, { reach: 0.4, dash: true });

// ---------------------------------------------------------------- the knight
export class Player extends Unit {
  constructor(game, opts) {
    super(game, 'player', { color: 0x2446a6, ...opts, team: 'player', look: { cape: 0x2446a6, plume: 0xd6aa4a, armor: 'plate', helmStyle: 'great', ...(opts.look || {}) } });
    this.isPlayer = true;
    this.stamina = 100; this.staminaMax = 100;
    this.blockStart = -9;
    this.comboN = 0; this.queued = false; this.shotCd = 0;
    this.trail = new Trail(game.scene);
  }
  weapon() { return WEAPONS[this.game.S.weapon] || WEAPONS.sword; }
  attr(k) { return (this.game.S.attr || {})[k] || 0; }
  // rebuild the model: tabard colour, house trim, and the weapon in hand
  setLook(color, trim = 0xd6aa4a) {
    const prev = this.mesh, prevChar = this.char;
    this.game.scene.remove(prev);
    const w = this.weapon();
    this.buildBody(charLook({ color, trim, cape: color, plume: trim, armor: 'plate', helmStyle: 'great', weapon: w.model, shield: w.shield ? undefined : false, shieldColor: trim, scale: 1.15 }));
    this.parts = this.mesh.userData.parts; this.rig = this.mesh.userData.rig;
    this.mesh.position.copy(prev.position);
    this.game.scene.add(this.mesh);
    if (prevChar) prevChar.dispose();
  }
  stats() { return this.game.S.stats; }
  dmgMul() { return 1 + this.attr('prowess') * 0.06; }
  speedMul() { return 1 + this.attr('prowess') * 0.02; }
  baseDmg() { const st = this.stats(); return (TYPES.player.dmg + st.sword * 6 + st.level * 1.5) * this.weapon().dmg * this.dmgMul(); }

  // what the animator should show for the knight right now
  playerAct() {
    const s = this.state;
    if (s === 'attack' && this.weapon().ranged) return { clip: 'draw', t: 0.45 + Math.min(1, this.t / 0.28) * 0.55 };
    if (s === 'attack' && this.atk) return { clip: this.atk.clip, t: Math.min(0.999, this.t / this.atk.dur) };
    if (s === 'spin') return { clip: 'spin', t: Math.min(0.99, this.t / this.spinDur) };
    if (this.parryT > 0) return { clip: 'parry', t: 1 - this.parryT / 0.4 };
    return null;
  }

  control(dt, inp) {
    const g = this.game, W = this.weapon();
    this.speedNow = 0;
    if (this.state === 'dead') return;
    this.shotCd -= dt; this.parryT = Math.max(0, (this.parryT || 0) - dt); this.riposteT = Math.max(0, (this.riposteT || 0) - dt);
    this.sinceRoll = (this.sinceRoll ?? 9) + dt; this.comboGrace = Math.max(0, (this.comboGrace || 0) - dt);
    // who to look at, and whether to hold a fighting stance
    this.scanT = (this.scanT || 0) - dt;
    if (this.scanT <= 0) { this.scanT = 0.25; this.lookAt = this.nearestFoe(14, Math.PI); this.inCombat = !!this.lookAt && !this.lookAt.cfg.dummy || this.state === 'block'; if (this.lookAt && this.lookAt.cfg.dummy) this.inCombat = this.dist(this.lookAt) < 6; }
    if (this.state !== 'block' && this.state !== 'attack' && this.state !== 'roll' && this.state !== 'spin') {
      this.stamRegenDelay = (this.stamRegenDelay || 0) - dt;
      if (this.stamRegenDelay <= 0) this.stamina = Math.min(this.staminaMax, this.stamina + (32 + this.attr('fortitude') * 2) * dt);
    }
    // movement is relative to the camera, which the player can turn
    const yaw = g.camYaw || 0, c = Math.cos(yaw), s = Math.sin(yaw);
    const mx = c * inp.mx + s * inp.mz, mz = -s * inp.mx + c * inp.mz;
    const mag = Math.min(1, Math.hypot(mx, mz)), moving = mag > 0.1;
    this.moveMag = mag;
    const sprinting = inp.sprint && this.stamina > 5 && moving;
    const baseSpeed = (TYPES.player.speed + this.stats().boots * 0.7) * (sprinting ? 1.45 : 1);
    const walk = (k, turn) => {
      if (!moving) return;
      this.tryMove(mx / Math.max(1, mag) * baseSpeed * k * dt, mz / Math.max(1, mag) * baseSpeed * k * dt);
      if (turn) this.face = turnToward(this.face, Math.atan2(mx, mz), dt * turn);
      this.speedNow = baseSpeed * k * mag;
    };
    this.updateCharge(dt, inp, W);

    if (this.state === 'stagger') { this.t -= dt; if (this.t <= 0) this.state = 'idle'; return; }
    if (this.state === 'roll') {
      this.t -= dt;
      this.tryMove(this.rollDir.x * 15 * dt, this.rollDir.z * 15 * dt);
      if (this.t <= 0) { this.state = 'idle'; this.sinceRoll = 0; }
      return;
    }
    if (this.state === 'spin') return this.updateSpin(dt, walk, W);
    // roll out of an attack once the blow has landed (or any time with the bow)
    if (inp.rollPressed && this.stamina >= 20 && (this.state !== 'attack' || this.didHit || W.ranged)) return this.startRoll(mx, mz, mag);
    if (this.state === 'attack') {
      this.t += dt * W.spd * this.speedMul();
      if (W.ranged) {
        walk(0.85, 0);
        this.atkPhase = this.t < 0.12 ? 'wind' : 'hit';
        if (this.t >= 0.28) this.state = 'idle';
        return;
      }
      const A = this.atk, f = this.t / A.dur, hit = CLIPS[A.clip].hit;
      walk(0.3, 3);
      // the swing carries you forward: weight goes into the blow
      const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
      const span = [0.12, hit + 0.06];
      const k0 = ease((this.prevF - span[0]) / (span[1] - span[0])), k1 = ease((f - span[0]) / (span[1] - span[0]));
      if (k1 > k0) this.tryMove(Math.sin(this.face) * A.step * (k1 - k0), Math.cos(this.face) * A.step * (k1 - k0));
      this.prevF = f;
      this.atkPhase = f < hit ? 'wind' : 'hit';
      if (!this.didHit && f >= hit) this.landBlow(A, W);
      if (inp.attackPressed && f > 0.15) this.queued = true;
      // chain into the next swing as soon as this one has followed through
      const cancelAt = Math.min(0.92, hit + 0.2);
      const chainLen = W.chain.length;
      if (f >= cancelAt && this.queued && !A.riposte && !A.dash && this.comboN < chainLen && this.stamina >= 8) return this.startAttack();
      if (f >= cancelAt && this.queued && (A.riposte || A.dash) && this.stamina >= 8) { this.comboN = 1; return this.startAttack(); }
      if (f >= 1) { this.state = 'idle'; this.comboGrace = this.comboN < chainLen ? 0.3 : 0; if (!this.comboGrace) this.comboN = 0; }
      return;
    }
    const blocking = inp.block && this.stamina > 0 && !W.ranged;
    if (blocking && this.state !== 'block') { this.state = 'block'; this.blockStart = g.time; }
    if (!blocking && this.state === 'block') this.state = 'idle';
    if (inp.block && W.ranged && !this.warnedBow) { this.warnedBow = true; g.ui.hint('You can\'t block with a bow. Roll out of the way!', 3); }
    if (this.state === 'block') { this.stamRegenDelay = 0.4; walk(0.4, 0); if (this.lookAt) this.face = turnToward(this.face, Math.atan2(this.lookAt.x - this.x, this.lookAt.z - this.z), dt * 6); }
    else walk(1, 14);
    if (sprinting) { this.stamina = Math.max(0, this.stamina - 14 * dt); this.stamRegenDelay = 0.3; }
    if (W.ranged) {
      if ((inp.attackPressed || inp.attackHeld) && this.shotCd <= 0 && this.stamina >= 5) this.shoot();
    } else if (inp.attackPressed && this.stamina >= 8 && this.state !== 'block') {
      if (!this.comboGrace) this.comboN = 0;
      // sprinting or fresh out of a roll: a running sweep
      this.dashNext = sprinting || this.sinceRoll < 0.3;
      this.startAttack();
    }
  }

  landBlow(A, W) {
    const g = this.game;
    this.didHit = true;
    const heavy = !!A.heavy;
    const dmg = this.baseDmg() * A.dmg;
    g.audio.play(heavy || A.riposte ? 'heavy' : 'swing');
    const hitAny = this.strikeArc(W.range + (A.reach || 0), A.arc, dmg, heavy || A.riposte);
    if (A.ring) { g.fx.ring(this.x + Math.sin(this.face) * 1.5, this.z + Math.cos(this.face) * 1.5, W.range * 0.9, 0xffe08a); g.shake(0.22); }
    if (A.riposte && hitAny) { g.fx.text(this.x, 3.2, this.z, 'RIPOSTE!', '#ffe08a', 1.5); g.hitStop = 0.16; g.shake(0.3); }
    if (A.dash && hitAny) g.shake(0.15);
  }

  startRoll(mx, mz, mag) {
    this.state = 'roll'; this.t = 0.38; this.stamina -= 20; this.stamRegenDelay = 0.5; this.comboN = 0; this.queued = false;
    const d = mag > 0.1 ? { x: mx / mag, z: mz / mag } : { x: Math.sin(this.face), z: Math.cos(this.face) };
    this.rollDir = d; this.face = Math.atan2(d.x, d.z);
    this.game.audio.play('roll');
  }

  // hold attack to charge; release for a spinning sweep, or hold longer for a
  // whirling three-turn tempest that you can steer
  updateCharge(dt, inp, W) {
    const g = this.game;
    if (!this.chargeRing) {
      this.chargeRing = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0, depthWrite: false }));
      this.chargeRing.rotation.x = -Math.PI / 2; g.scene.add(this.chargeRing);
    }
    const free = this.state !== 'roll' && this.state !== 'spin' && this.state !== 'block' && this.state !== 'stagger';
    if (!W.ranged && inp.attackHeld && free) {
      const before = this.holdT || 0;
      this.holdT = before + dt;
      if (before < 1.3 && this.holdT >= 1.3) { g.audio.play('parry'); g.fx.ring(this.x, this.z, 2, 0x9ad8ff); }
    } else {
      if (!W.ranged && this.holdT >= 0.55 && !inp.attackHeld && this.stamina >= 20 && free) {
        const big = this.holdT >= 1.3 && this.stamina >= 35;
        this.state = 'spin'; this.t = 0; this.hits = 0; this.comboN = 0; this.queued = false;
        this.spinTurns = big ? 3 : 1; this.spinDur = big ? 1.05 : 0.5; this.spinAngle = 0;
        this.stamina -= big ? 40 : 25; this.stamRegenDelay = 0.8;
        if (big) g.fx.text(this.x, 3, this.z, 'TEMPEST!', '#9ad8ff', 1.3);
      }
      this.holdT = 0;
    }
    const k = Math.min(1, Math.max(0, ((this.holdT || 0) - 0.2) / 0.35)), k2 = Math.min(1, Math.max(0, ((this.holdT || 0) - 0.55) / 0.75));
    const r = this.chargeRing;
    r.material.opacity = k > 0 ? 0.35 + k * 0.5 : 0;
    r.material.color.setHex(k2 >= 1 ? 0x9ad8ff : k >= 1 ? 0xffffff : 0xffd24a);
    r.scale.setScalar(1 + k * (W.range + 0.6) + k2 * 1.4);
    r.position.set(this.x, heightAt(this.x, this.z) + 0.15, this.z);
  }

  updateSpin(dt, walk, W) {
    const g = this.game;
    this.t += dt;
    const f = Math.min(1, this.t / this.spinDur);
    // fast through the middle, easing at the ends
    const e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
    this.spinAngle = e * Math.PI * 2 * this.spinTurns;
    walk(this.spinTurns > 1 ? 0.75 : 0.45, 0);
    const hitsDue = this.spinTurns > 1 ? [0.22, 0.5, 0.78] : [0.4];
    if (this.hits < hitsDue.length && f >= hitsDue[this.hits]) {
      this.hits++;
      const dmg = this.baseDmg() * (this.spinTurns > 1 ? 1.4 : 2.0);
      g.audio.play('heavy'); g.shake(0.2);
      g.fx.ring(this.x, this.z, W.range + 1.2, this.spinTurns > 1 ? 0x9ad8ff : 0xffd24a);
      this.strikeArc(W.range + 1.0, Math.PI * 2, dmg, true);
    }
    if (f >= 1) { this.state = 'idle'; this.spinAngle = 0; }
  }

  nearestFoe(maxD, cone) {
    const g = this.game;
    let best = null, bs = 1e9;
    for (const u of g.units) {
      if (u === this || !u.alive || u.state === 'dead') continue;
      if (!g.hostile(this, u) && !u.cfg.dummy) continue;
      const d = this.dist(u);
      if (d > maxD) continue;
      const a = Math.abs(angDiff(Math.atan2(u.x - this.x, u.z - this.z), this.face));
      if (a > cone) continue;
      const score = d + a * 4;
      if (score < bs) { bs = score; best = u; }
    }
    return best;
  }

  // in the close view you fight where the camera looks
  camAim(always) {
    const g = this.game;
    if (g.camMode !== 'near') return false;
    if (!always && (this.moveMag || 0) > 0.1) return false;
    const yaw = g.camYaw || 0;
    this.face = Math.atan2(-Math.sin(yaw), -Math.cos(yaw));
    return true;
  }

  shoot() {
    const g = this.game, W = this.weapon();
    const aimed = this.camAim(true);
    const t = aimed ? this.nearestFoe(W.range, 0.3) : this.nearestFoe(W.range, 1.0) || this.nearestFoe(10, Math.PI);
    if (t) this.face = Math.atan2(t.x - this.x, t.z - this.z);
    this.state = 'attack'; this.t = 0; this.atkPhase = 'wind'; this.atk = null;
    this.stamina -= 5; this.stamRegenDelay = 0.4;
    this.shotCd = 0.45 / this.speedMul();
    g.shootArrow(this, t, { dmg: this.baseDmg(), speed: 30, dir: this.face, life: 1.0 });
  }

  startAttack() {
    const W = this.weapon();
    let A;
    if (this.riposteT > 0) { A = RIPOSTE; this.riposteT = 0; this.comboN = 0; }
    else if (this.dashNext) { A = DASH; this.comboN = 0; }
    else { A = W.chain[this.comboN % W.chain.length]; this.comboN = this.comboN % W.chain.length + 1; }
    this.dashNext = false;
    this.atk = A;
    this.state = 'attack'; this.t = 0; this.prevF = 0; this.didHit = false; this.queued = false;
    this.stamina -= A.heavy ? 16 : A.dash ? 14 : 9; this.stamRegenDelay = 0.6;
    this.camAim(false);
    const best = this.nearestFoe(Math.max(5.5, W.range + 2 + (A.dash ? 3 : 0)), 1.3);
    if (best) this.face = Math.atan2(best.x - this.x, best.z - this.z);
  }

  update(dt) {
    if (this.hitT > 0) this.hitT -= dt;
    if (Math.abs(this.kb.x) + Math.abs(this.kb.z) > 0.01) {
      this.tryMove(this.kb.x * dt, this.kb.z * dt);
      this.kb.x *= Math.pow(0.002, dt); this.kb.z *= Math.pow(0.002, dt);
    }
    if (this.state === 'dead') { this.t = 9; this.animate(dt); return; }
    this.deadE = 0;
    this.control(dt, this.game.input.state);
    this.animate(dt);
    // a ribbon of light follows the blade through each blow
    if (this.char && this.char.tip) {
      const A = this.atk, f = A ? this.t / A.dur : 0, hit = A ? CLIPS[A.clip].hit : 0;
      const on = (this.state === 'attack' && A && f > hit - 0.2 && f < hit + 0.2) || this.state === 'spin';
      this.mesh.updateMatrixWorld(true);
      this.trail.update(dt, this.char, on, this.state === 'spin' && this.spinTurns > 1 ? 0x9ad8ff : A && (A.heavy || A.riposte) ? 0xffe08a : 0xffffff);
    }
  }
  die() { this.state = 'dead'; this.hp = 0; this.deadE = 0; this.game.onPlayerDown(); }
}

// A fading ribbon between the blade's base and its tip.
class Trail {
  constructor(scene) {
    this.N = 18; this.pts = [];
    this.geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(this.N * 2 * 3); this.col = new Float32Array(this.N * 2 * 3);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const idx = []; for (let i = 0; i < this.N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    this.geo.setIndex(idx);
    this.mesh = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    this.mesh.frustumCulled = false; this.scene = scene; scene.add(this.mesh);
    this.b = new THREE.Vector3(); this.t = new THREE.Vector3(); this.c = new THREE.Color();
  }
  update(dt, ch, on, color) {
    for (const p of this.pts) p.age += dt;
    if (on && ch.bladeWorld(this.b, this.t)) {
      // pull the inner edge toward the tip so the ribbon hugs the blade's edge
      this.b.lerp(this.t, 0.5);
      this.pts.unshift({ b: this.b.clone(), t: this.t.clone(), age: 0, c: color });
    }
    while (this.pts.length > this.N || (this.pts.length && this.pts[this.pts.length - 1].age > 0.14)) this.pts.pop();
    const n = this.pts.length;
    for (let i = 0; i < this.N; i++) {
      const p = this.pts[Math.min(i, n - 1)];
      if (!p) { this.pos.fill(0); this.col.fill(0); break; }
      const k = i < n ? Math.max(0, 1 - p.age / 0.14) * (1 - i / this.N) : 0;
      this.c.setHex(p.c).multiplyScalar(k * 0.42);
      this.pos.set([p.b.x, p.b.y, p.b.z, p.t.x, p.t.y, p.t.z], i * 6);
      this.col.set([this.c.r * 0.25, this.c.g * 0.25, this.c.b * 0.25, this.c.r, this.c.g, this.c.b], i * 6);
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true;
    this.mesh.visible = n > 1;
  }
  dispose() { this.scene.remove(this.mesh); this.geo.dispose(); this.mesh.material.dispose(); }
}

// ---------------------------------------------------------------- effects
export class FX {
  constructor(scene, camera, layer) {
    this.scene = scene; this.camera = camera; this.layer = layer;
    this.parts = []; this.texts = []; this.rings = []; this.arrows = []; this.glints = [];
    this.dropGeo = new THREE.SphereGeometry(0.06, 7, 5); this.dropMats = new Map();
  }
  burst(x, y, z, color, n = 8) {
    if (!this.dropMats.has(color)) this.dropMats.set(color, color === 0xffffff || color === 0xffe08a ? new THREE.MeshBasicMaterial({ color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }) : new THREE.MeshStandardMaterial({ color, roughness: 0.25 }));
    const m = this.dropMats.get(color);
    for (let i = 0; i < n; i++) {
      const p = new THREE.Mesh(this.dropGeo, m);
      p.scale.setScalar(0.6 + Math.random() * 0.8);
      p.position.set(x, y + heightAt(x, z), z);
      p.userData.v = new THREE.Vector3((Math.random() - 0.5) * 7, Math.random() * 6 + 2, (Math.random() - 0.5) * 7);
      p.userData.life = 0.5 + Math.random() * 0.3;
      this.scene.add(p); this.parts.push(p);
    }
  }
  // a star of light on an enemy's blade: the moment to block for a parry
  glint(u) {
    if (!this.glintTex) {
      const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,240,190,0.8)'); g.addColorStop(1, 'rgba(255,220,140,0)');
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      x.fillStyle = 'rgba(255,255,255,0.9)'; x.fillRect(30, 2, 4, 60); x.fillRect(2, 30, 60, 4);
      this.glintTex = new THREE.CanvasTexture(c);
    }
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glintTex, transparent: true, blending: THREE.AdditiveBlending, depthTest: false }));
    const p = new THREE.Vector3(), q = new THREE.Vector3();
    u.mesh.updateMatrixWorld(true);
    if (!u.char || !u.char.bladeWorld(q, p)) p.set(u.x, heightAt(u.x, u.z) + 2.2, u.z);
    sp.position.copy(p); sp.userData = { life: 0.3, u, s: 0.55 * Math.sqrt(u.cfg.scale || 1) };
    this.scene.add(sp); this.glints.push(sp);
  }
  ring(x, z, r, color) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, heightAt(x, z) + 0.15, z);
    m.userData = { life: 0.4, max: r };
    this.scene.add(m); this.rings.push(m);
  }
  text(x, y, z, str, color = '#fff', size = 1) {
    const el = document.createElement('div');
    el.className = 'ftext'; el.textContent = str; el.style.color = color; el.style.fontSize = (18 * size) + 'px';
    this.layer.appendChild(el);
    this.texts.push({ el, x, y: y + heightAt(x, z), z, life: 1.0 });
  }
  update(dt, w, h) {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.userData.life -= dt;
      p.userData.v.y -= 22 * dt;
      p.position.addScaledVector(p.userData.v, dt);
      p.lookAt(tmp.copy(p.position).add(p.userData.v)); p.scale.z = p.scale.x * 2.4;
      if (p.userData.life <= 0) { this.scene.remove(p); this.parts.splice(i, 1); }
    }
    for (let i = this.glints.length - 1; i >= 0; i--) {
      const sp = this.glints[i], d = sp.userData;
      d.life -= dt;
      const k = 1 - d.life / 0.3;
      sp.scale.setScalar(d.s * Math.sin(Math.min(1, k) * Math.PI) * 1.4);
      sp.material.rotation = k * 1.5;
      if (d.u.char && d.u.char.tip) d.u.char.tip.getWorldPosition(sp.position);
      if (d.life <= 0) { this.scene.remove(sp); sp.material.dispose(); this.glints.splice(i, 1); }
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.userData.life -= dt;
      const k = 1 - r.userData.life / 0.4;
      r.scale.setScalar(0.5 + k * r.userData.max);
      r.material.opacity = 0.9 * (1 - k);
      if (r.userData.life <= 0) { this.scene.remove(r); r.geometry.dispose(); r.material.dispose(); this.rings.splice(i, 1); }
    }
    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.life -= dt; t.y += dt * 1.6;
      tmp.set(t.x, t.y, t.z).project(this.camera);
      t.el.style.transform = `translate(${((tmp.x + 1) / 2 * w).toFixed(0)}px, ${((1 - tmp.y) / 2 * h).toFixed(0)}px) translate(-50%, -50%)`;
      t.el.style.opacity = Math.min(1, t.life * 2.5);
      if (t.life <= 0) { t.el.remove(); this.texts.splice(i, 1); }
    }
  }
}
