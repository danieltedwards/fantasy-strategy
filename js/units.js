// Oathbound — everything that walks and fights: the knight, followers,
// soldiers, bandits, archers, captains, champions. Real-time melee with
// telegraphed enemy attacks, blocking, parries, dodge rolls and knockback.
import * as THREE from 'three';
import { makeFigure, makeDummy, makeSpider, ghostify, mat } from './models.js';
import { heightAt, walkable, collides, freeSpot } from './terrain.js';

export const TYPES = {
  player:   { hp: 100, speed: 7.2, dmg: 16, range: 2.7, arc: 2.2 },
  follower: { hp: 50, speed: 7.0, dmg: 9, range: 2.4, windup: 0.4, recover: 0.5, cooldown: 1.1, block: 0, xp: 0, aggro: 13 },
  militia:  { hp: 34, speed: 4.6, dmg: 7, range: 2.4, windup: 0.5, recover: 0.6, cooldown: 1.4, block: 0.1, xp: 0, aggro: 12, look: { weapon: 'spear', shield: false } },
  soldier:  { hp: 40, speed: 4.8, dmg: 10, range: 2.5, windup: 0.55, recover: 0.6, cooldown: 1.4, block: 0.3, xp: 12, gold: 3, aggro: 13 },
  spearman: { hp: 34, speed: 4.6, dmg: 11, range: 3.4, windup: 0.62, recover: 0.7, cooldown: 1.6, block: 0, xp: 12, gold: 3, aggro: 13, look: { weapon: 'spear', shield: false } },
  archer:   { hp: 24, speed: 4.6, dmg: 8, range: 15, keep: 9, windup: 0.85, recover: 0.5, cooldown: 2.2, ranged: true, xp: 12, gold: 3, aggro: 18, look: { weapon: 'bow', shield: false, helm: false, hood: 0x4a5a3a } },
  bandit:   { hp: 26, speed: 5.4, dmg: 8, range: 2.4, windup: 0.45, recover: 0.55, cooldown: 1.2, block: 0, xp: 8, gold: 4, aggro: 12, look: { weapon: 'axe', shield: false, helm: false, hood: 0x5a4632, color: 0x6b5a44, trim: 0x3a2a1a } },
  captain:  { hp: 120, speed: 4.8, dmg: 15, range: 2.9, windup: 0.7, recover: 0.8, cooldown: 1.6, block: 0.35, slam: true, xp: 45, gold: 18, aggro: 15, scale: 1.25, look: { plume: 0xd6aa4a } },
  champion: { hp: 300, speed: 5.4, dmg: 19, range: 3.6, windup: 0.75, recover: 0.7, cooldown: 1.3, block: 0.3, slam: true, combo: 2, xp: 140, gold: 60, aggro: 18, scale: 1.45, boss: true, look: { weapon: 'greatsword', shield: false, plume: 0xa3311d } },
  dummy:    { hp: 24, speed: 0, dmg: 0, xp: 2, dummy: true },
  troll:    { hp: 280, speed: 3.8, dmg: 24, range: 3.6, windup: 0.9, recover: 1.0, cooldown: 1.9, slam: true, xp: 80, gold: 28, aggro: 16, scale: 1.9, heavy: true, look: { helm: false, skin: 0x7f9468, hair: 0x3a3a2a, color: 0x6f6a4a, trim: 0x4a3a2a, weapon: 'club', shield: false } },
  wraith:   { hp: 64, speed: 6.4, dmg: 13, range: 2.7, windup: 0.5, recover: 0.5, cooldown: 1.1, block: 0.15, xp: 26, gold: 6, aggro: 17, model: 'wraith', look: { weapon: 'sword', shield: false } },
  spider:   { hp: 42, speed: 7.4, dmg: 9, range: 2.3, windup: 0.35, recover: 0.6, cooldown: 1.0, xp: 16, gold: 3, aggro: 15, model: 'spider', scale: 1.1, beast: true },
  wyrmling: { hp: 30, speed: 6, dmg: 9, range: 2.2, windup: 0.4, recover: 0.6, cooldown: 1.2, xp: 10, gold: 2, aggro: 30, look: { weapon: 'staff', shield: false, helm: false, hood: 0x2a1a18, color: 0x3a2420, trim: 0xff6a2a } }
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
    this.max = Math.round(this.cfg.hp * (opts.hpMul ?? 1));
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
    else {
      this.mesh = makeFigure({ color: opts.color ?? look.color, trim: look.trim, ...look, color: opts.color ?? look.color ?? 0x777777 });
      if (this.cfg.model === 'wraith') ghostify(this.mesh);
    }
    this.parts = this.mesh.userData.parts;
    this.rig = this.mesh.userData.rig;
    this.mesh.position.set(this.x, heightAt(this.x, this.z), this.z);
    game.scene.add(this.mesh);
    this.tele = null;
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
        from.stagger(1.1);
        g.fx.text(this.x, 2.6, this.z, 'PARRY!', '#ffd24a', 1.3);
        g.fx.burst(this.x + Math.sin(this.face), 1.6, this.z + Math.cos(this.face), 0xffe08a, 14);
        g.audio.play('parry');
        g.shake(0.25);
        return false;
      }
      dmg *= this.isPlayer ? 0.2 : 0.25;
      if (this.isPlayer) { this.stamina -= 12 + dmg * 2; if (this.stamina <= 0) { this.stamina = 0; this.stagger(0.8); g.fx.text(this.x, 2.6, this.z, 'GUARD BROKEN', '#ff8a6a'); } }
      g.audio.play('clang');
      g.fx.burst(this.x + Math.sin(this.face) * 0.8, 1.4, this.z + Math.cos(this.face) * 0.8, 0xffffff, 6);
    } else {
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
    this.state = 'stagger'; this.t = s; this.telegraph(false);
  }

  die(killer) {
    this.state = 'dead'; this.t = 2.2; this.hp = 0;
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
      this.rig.rotation.x = Math.min(Math.PI / 2, this.rig.rotation.x + dt * 5);
      if (this.t < 0.8) this.mesh.position.y -= dt * 1.2;
      if (this.t <= 0) this.remove();
      return;
    }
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
      const T = this.slamming ? c.windup * 1.5 : c.windup;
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
        this.state = 'strike'; this.t = 0.18; this.combo = (this.combo || 0) + 1;
      }
      return;
    }
    if (this.state === 'strike') {
      this.t -= dt;
      if (this.t <= 0) {
        if (c.combo && this.combo < c.combo && !this.slamming && this.target && this.dist(this.target) < c.range + 1.5) {
          this.state = 'windup'; this.t = c.windup * 0.55; this.telegraph(true, 1.3);
        } else { this.state = 'recover'; this.t = c.recover * (this.enraged ? 0.6 : 1); this.combo = 0; this.slamming = false; }
      }
      return;
    }
    if (this.state === 'recover') { this.t -= dt; if (this.t <= 0) { this.state = 'idle'; this.cd = c.cooldown * (0.7 + Math.random() * 0.6) * (this.enraged ? 0.6 : 1); } return; }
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
      if (d <= c.range && this.cd <= 0) { this.state = 'windup'; this.t = c.windup; g.audio.play('draw', this); }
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

  animate(dt) {
    const P = this.parts, s = this.state;
    this.mesh.position.set(this.x, heightAt(this.x, this.z), this.z);
    this.mesh.rotation.y = this.face;
    if (this.cfg.dummy) { P.body.rotation.z = this.hitT > 0 ? Math.sin(this.hitT * 60) * 0.25 : 0; return; }
    this.walkT = (this.walkT || 0) + dt * (this.speedNow > 0.1 ? 4 + this.speedNow : 0);
    const sw = this.speedNow > 0.1 ? Math.sin(this.walkT * 1.6) * 0.7 : 0;
    if (P.legs) P.legs.forEach((l, i) => { l.rotation.y = this.speedNow > 0.1 ? Math.sin(this.walkT * 2.4 + i * 1.3) * 0.35 : 0; });
    if (this.cfg.beast) { P.body.rotation.x = s === 'windup' ? -0.35 : s === 'strike' ? 0.3 : 0; this.mesh.position.set(this.x, heightAt(this.x, this.z), this.z); this.mesh.rotation.y = this.face; const pop2 = this.hitT > 0 ? 1 + this.hitT * 1.2 : 1; this.mesh.scale.setScalar(pop2); return; }
    P.legL.rotation.x = sw; P.legR.rotation.x = -sw;
    let ar = -0.2 - sw * 0.3, ary = 0, al = 0, aly = 0, bodyX = 0;
    if (s === 'windup') { ar = this.cfg.ranged ? -1.5 : -2.6; bodyX = -0.12; if (this.slamming) { ar = -3; bodyX = -0.25; } }
    if (s === 'strike' || (s === 'attack' && this.atkPhase === 'hit')) { ar = 0.5; ary = -0.9; bodyX = 0.18; }
    if (s === 'attack' && this.atkPhase === 'wind') { ar = -2.2; ary = 0.6; }
    if (s === 'block') { al = -1.35; aly = 0.7; ar = -0.5; }
    if (s === 'stagger') { bodyX = -0.35; ar = 0.3; }
    const k = Math.min(1, dt * 18);
    P.armR.rotation.x += (ar - P.armR.rotation.x) * k;
    P.armR.rotation.y += (ary - P.armR.rotation.y) * k;
    P.armL.rotation.x += (al - P.armL.rotation.x) * k;
    P.armL.rotation.y += (aly - P.armL.rotation.y) * k;
    P.body.rotation.x += (bodyX - P.body.rotation.x) * k;
    if (s === 'roll') this.rig.rotation.x = (1 - this.t / 0.38) * Math.PI * 2; else this.rig.rotation.x = 0;
    this.rig.rotation.y = s === 'spin' ? Math.min(1, this.t / 0.4) * Math.PI * 2 : 0;
    if (s === 'spin') { P.armR.rotation.x = 0.2; P.armR.rotation.y = -1.4; }
    const pop = this.hitT > 0 ? 1 + this.hitT * 1.2 : 1;
    this.mesh.scale.setScalar(pop);
  }
}

export function turnToward(a, b, k) {
  const d = angDiff(b, a);
  return a + Math.max(-k, Math.min(k, d));
}

// ---------------------------------------------------------------- weapons
// dmg / spd are multipliers; combo is the number of hits in a full chain (the last is heavy).
export const WEAPONS = {
  sword:      { name: 'Arming Sword', icon: '🗡', dmg: 1.0, spd: 1.0, range: 2.7, arc: 2.2, combo: 3, cost: 0, model: 'sword', shield: true, note: 'Balanced. Fast 3-hit combo, shield for blocking.' },
  spear:      { name: 'War Spear', icon: '🔱', dmg: 0.9, spd: 1.1, range: 3.9, arc: 1.2, combo: 3, cost: 80, model: 'spear', shield: true, note: 'Long reach, narrow thrusts. Keep them at bay.' },
  axe:        { name: 'Bearded Axe', icon: '🪓', dmg: 1.45, spd: 0.78, range: 2.6, arc: 2.5, combo: 2, cost: 120, model: 'axe', shield: true, note: 'Slow, brutal, wide. Every second blow staggers.' },
  bow:        { name: 'Yew Longbow', icon: '🏹', dmg: 0.85, spd: 1.0, range: 24, ranged: true, cost: 140, model: 'bow', shield: false, note: 'Shoot from range. No blocking: roll instead.' },
  greatsword: { name: 'Greatsword', icon: '⚔', dmg: 1.75, spd: 0.68, range: 3.4, arc: 2.9, combo: 2, cost: 320, model: 'greatsword', shield: false, rank: 2, note: 'Two-handed. Huge sweeping blows. Parry with the blade.' }
};

// ---------------------------------------------------------------- the knight
export class Player extends Unit {
  constructor(game, opts) {
    super(game, 'player', { color: 0x2446a6, ...opts, team: 'player', look: { cape: 0x2446a6, plume: 0xd6aa4a, ...(opts.look || {}) } });
    this.isPlayer = true;
    this.stamina = 100; this.staminaMax = 100;
    this.blockStart = -9;
    this.comboN = 0; this.queued = false; this.shotCd = 0;
  }
  weapon() { return WEAPONS[this.game.S.weapon] || WEAPONS.sword; }
  attr(k) { return (this.game.S.attr || {})[k] || 0; }
  // rebuild the model: tabard colour, house trim, and the weapon in hand
  setLook(color, trim = 0xd6aa4a) {
    const prev = this.mesh;
    this.game.scene.remove(prev);
    const w = this.weapon();
    this.mesh = makeFigure({ color, trim, cape: color, plume: trim, weapon: w.model, shield: w.shield ? undefined : false, shieldColor: trim, scale: 1.15 });
    this.parts = this.mesh.userData.parts; this.rig = this.mesh.userData.rig;
    this.mesh.position.copy(prev.position);
    this.game.scene.add(this.mesh);
    prev.traverse(o => o.geometry && o.geometry.dispose());
  }
  stats() { return this.game.S.stats; }
  dmgMul() { return 1 + this.attr('prowess') * 0.06; }
  speedMul() { return 1 + this.attr('prowess') * 0.02; }

  control(dt, inp) {
    const g = this.game, st = this.stats(), W = this.weapon();
    this.speedNow = 0;
    if (this.state === 'dead') return;
    this.shotCd -= dt;
    if (this.state !== 'block' && this.state !== 'attack' && this.state !== 'roll' && this.state !== 'spin') {
      this.stamRegenDelay = (this.stamRegenDelay || 0) - dt;
      if (this.stamRegenDelay <= 0) this.stamina = Math.min(this.staminaMax, this.stamina + (32 + this.attr('fortitude') * 2) * dt);
    }
    // movement is relative to the camera, which the player can turn
    const yaw = g.camYaw || 0, c = Math.cos(yaw), s = Math.sin(yaw);
    const mx = c * inp.mx + s * inp.mz, mz = -s * inp.mx + c * inp.mz;
    const mag = Math.min(1, Math.hypot(mx, mz)), moving = mag > 0.1;
    const baseSpeed = (TYPES.player.speed + st.boots * 0.7) * (inp.sprint && this.stamina > 5 ? 1.45 : 1);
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
      if (this.t <= 0) this.state = 'idle';
      return;
    }
    if (this.state === 'spin') {
      this.t += dt;
      walk(0.5, 0);
      if (!this.didHit && this.t >= 0.16) {
        this.didHit = true;
        const dmg = (TYPES.player.dmg + st.sword * 6 + st.level * 1.5) * W.dmg * this.dmgMul() * 2.0;
        g.audio.play('heavy'); g.shake(0.25);
        g.fx.ring(this.x, this.z, W.range + 1.2, 0xffd24a);
        this.strikeArc(W.range + 1.0, Math.PI * 2, dmg, true);
      }
      if (this.t >= 0.5) this.state = 'idle';
      return;
    }
    if (inp.rollPressed && this.stamina >= 20 && (this.state !== 'attack' || this.didHit || W.ranged)) return this.startRoll(mx, mz, mag);
    if (this.state === 'attack') {
      this.t += dt * W.spd * this.speedMul();
      if (W.ranged) {
        walk(0.85, 0);
        this.atkPhase = this.t < 0.12 ? 'wind' : 'hit';
        if (this.t >= 0.28) this.state = 'idle';
        return;
      }
      walk(0.6, 5);
      const last = this.comboN === W.combo;
      const dur = last ? 0.46 : 0.32;
      const hitAt = last ? 0.2 : 0.12;
      this.atkPhase = this.t < hitAt ? 'wind' : 'hit';
      if (!this.didHit && this.t >= hitAt) {
        this.didHit = true;
        const heavy = last;
        const dmg = (TYPES.player.dmg + st.sword * 6 + st.level * 1.5) * W.dmg * this.dmgMul() * (heavy ? 1.7 : 1);
        g.audio.play(heavy ? 'heavy' : 'swing');
        this.tryMove(Math.sin(this.face) * 0.5, Math.cos(this.face) * 0.5);
        this.strikeArc(W.range + (heavy ? 0.4 : 0), heavy ? W.arc + 0.6 : W.arc, dmg, heavy);
        if (heavy) g.fx.ring(this.x + Math.sin(this.face) * 1.5, this.z + Math.cos(this.face) * 1.5, W.range * 0.8, 0xffe08a);
      }
      if (inp.attackPressed && this.t > 0.1) this.queued = true;
      if (this.t >= dur) {
        if (this.queued && this.comboN < W.combo && this.stamina >= 8) this.startAttack();
        else { this.state = 'idle'; this.comboN = 0; }
      }
      return;
    }
    const blocking = inp.block && this.stamina > 0 && !W.ranged;
    if (blocking && this.state !== 'block') { this.state = 'block'; this.blockStart = g.time; }
    if (!blocking && this.state === 'block') this.state = 'idle';
    if (inp.block && W.ranged && !this.warnedBow) { this.warnedBow = true; g.ui.hint('You can\'t block with a bow. Roll out of the way!', 3); }
    if (this.state === 'block') { this.stamRegenDelay = 0.4; walk(0.4, 0); }
    else walk(1, 14);
    if (moving && inp.sprint) { this.stamina = Math.max(0, this.stamina - 14 * dt); this.stamRegenDelay = 0.3; }
    if (W.ranged) {
      if ((inp.attackPressed || inp.attackHeld) && this.shotCd <= 0 && this.stamina >= 5) this.shoot();
    } else if (inp.attackPressed && this.stamina >= 8 && this.state !== 'block') { this.comboN = 0; this.startAttack(); }
  }

  startRoll(mx, mz, mag) {
    this.state = 'roll'; this.t = 0.38; this.stamina -= 20; this.stamRegenDelay = 0.5; this.comboN = 0;
    const d = mag > 0.1 ? { x: mx / mag, z: mz / mag } : { x: Math.sin(this.face), z: Math.cos(this.face) };
    this.rollDir = d; this.face = Math.atan2(d.x, d.z);
    this.game.audio.play('roll');
  }

  // hold attack to charge a spinning sweep; release to unleash it
  updateCharge(dt, inp, W) {
    const g = this.game;
    if (!this.chargeRing) {
      this.chargeRing = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 32), new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0, depthWrite: false }));
      this.chargeRing.rotation.x = -Math.PI / 2; g.scene.add(this.chargeRing);
    }
    const free = this.state !== 'roll' && this.state !== 'spin' && this.state !== 'block' && this.state !== 'stagger';
    if (!W.ranged && inp.attackHeld && free) this.holdT = (this.holdT || 0) + dt;
    else {
      if (!W.ranged && this.holdT >= 0.55 && !inp.attackHeld && this.stamina >= 20 && free) {
        this.state = 'spin'; this.t = 0; this.didHit = false; this.comboN = 0;
        this.stamina -= 25; this.stamRegenDelay = 0.7;
      }
      this.holdT = 0;
    }
    const k = Math.min(1, Math.max(0, ((this.holdT || 0) - 0.2) / 0.35));
    const r = this.chargeRing;
    r.material.opacity = k > 0 ? 0.35 + k * 0.5 : 0;
    r.material.color.setHex(k >= 1 ? 0xffffff : 0xffd24a);
    r.scale.setScalar(1 + k * (W.range + 0.6));
    r.position.set(this.x, heightAt(this.x, this.z) + 0.15, this.z);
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

  shoot() {
    const g = this.game, W = this.weapon(), st = this.stats();
    const t = this.nearestFoe(W.range, 1.0) || this.nearestFoe(10, Math.PI);
    if (t) this.face = Math.atan2(t.x - this.x, t.z - this.z);
    this.state = 'attack'; this.t = 0; this.atkPhase = 'wind';
    this.stamina -= 5; this.stamRegenDelay = 0.4;
    this.shotCd = 0.45 / this.speedMul();
    const dmg = (TYPES.player.dmg + st.sword * 6 + st.level * 1.5) * W.dmg * this.dmgMul();
    g.shootArrow(this, t, { dmg, speed: 30, dir: this.face, life: 1.0 });
  }

  startAttack() {
    const W = this.weapon();
    this.state = 'attack'; this.t = 0; this.didHit = false; this.queued = false;
    this.comboN = this.comboN + 1;
    this.stamina -= this.comboN === W.combo ? 16 : 9; this.stamRegenDelay = 0.6;
    const best = this.nearestFoe(Math.max(5.5, W.range + 2), 1.3);
    if (best) this.face = Math.atan2(best.x - this.x, best.z - this.z);
  }

  update(dt) {
    if (this.hitT > 0) this.hitT -= dt;
    if (Math.abs(this.kb.x) + Math.abs(this.kb.z) > 0.01) {
      this.tryMove(this.kb.x * dt, this.kb.z * dt);
      this.kb.x *= Math.pow(0.002, dt); this.kb.z *= Math.pow(0.002, dt);
    }
    if (this.state === 'dead') { this.rig.rotation.x = Math.min(Math.PI / 2, this.rig.rotation.x + dt * 4); this.mesh.position.set(this.x, heightAt(this.x, this.z), this.z); return; }
    this.control(dt, this.game.input.state);
    this.animate(dt);
  }
  die() { this.state = 'dead'; this.hp = 0; this.game.onPlayerDown(); }
}

// ---------------------------------------------------------------- effects
export class FX {
  constructor(scene, camera, layer) {
    this.scene = scene; this.camera = camera; this.layer = layer;
    this.parts = []; this.texts = []; this.rings = []; this.arrows = [];
    this.cubeGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
  }
  burst(x, y, z, color, n = 8) {
    const m = mat(color);
    for (let i = 0; i < n; i++) {
      const p = new THREE.Mesh(this.cubeGeo, m);
      p.position.set(x, y + heightAt(x, z), z);
      p.userData.v = new THREE.Vector3((Math.random() - 0.5) * 7, Math.random() * 6 + 2, (Math.random() - 0.5) * 7);
      p.userData.life = 0.5 + Math.random() * 0.3;
      this.scene.add(p); this.parts.push(p);
    }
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
      p.rotation.x += dt * 8;
      if (p.userData.life <= 0) { this.scene.remove(p); this.parts.splice(i, 1); }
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
