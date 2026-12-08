// Oathbound — the quest line, from squire to the Hollow Wyrm.
// Story is delivered in short spoken lines and quick two- or three-button
// choices; everything else is played.
import * as THREE from 'three';
import { siteById, heightAt, walkable, world, CROWN } from './terrain.js';
import { Unit } from './units.js';
import { makeCarriage, makeArenaFence, makeWyrm, makeChain, mat } from './models.js';
import { HOLDING, TARGET, HOUSES } from './conquest.js';
import { Matriarch } from './isle.js';
import { SK_FORTS, SK_THRONE, THRONE_R } from './terrain.js';

export const RANKS = ['Squire', 'Knight', 'Lord', 'Warlord', 'King'];
const PATRON_NAME = { halloran: 'Princess Maud', thorne: 'Lord Garrick', corvane: 'Lady Isolde' };

// a walkable spot near (x, z), at roughly distance r in direction a
function spotNear(x, z, r, a = 0) {
  for (let k = 0; k < 24; k++) {
    const aa = a + k * 0.5, rr = r + (k % 3) * 2;
    const px = x + Math.sin(aa) * rr, pz = z + Math.cos(aa) * rr;
    if (walkable(px, pz) && heightAt(px, pz) < 4) return { x: px, z: pz };
  }
  return { x, z };
}

export class Story {
  constructor(game) {
    this.game = game;
    this.props = [];
    this.npcs = {};
  }
  get S() { return this.game.S; }

  // ---------------------------------------------------------------- helpers
  npc(key, kind, opts) {
    const g = this.game;
    const u = new Unit(g, kind, { team: 'npc', ...opts });
    u.npc = true;
    g.units.push(u);
    this.npcs[key] = u;
    return u;
  }
  prop(obj, x, z, rot = 0) { obj.position.set(x, heightAt(x, z), z); obj.rotation.y = rot; this.game.scene.add(obj); this.props.push(obj); return obj; }
  clearProps() { this.props.forEach(p => this.game.scene.remove(p)); this.props = []; }
  spawn(kind, x, z, opts = {}) { const u = new Unit(this.game, kind, { x, z, ...opts }); this.game.units.push(u); return u; }
  alive(list) { return list.filter(u => u.alive && u.state !== 'dead'); }
  say(lines, choices) { return this.game.ui.dialog(lines, choices); }

  edric() {
    const g = this.game;
    let e = this.npcs.edric;
    if (e && e.alive) return e;
    const p = g.player;
    e = new Unit(g, 'follower', { team: 'player', x: p.x - 2, z: p.z - 2, name: 'Ser Edric', color: 0x8a8476, look: { plume: 0x8a8476 }, follow: true, slot: 0, cfg: { hp: 90, dmg: 12 } });
    e.isEdric = true;
    g.units.push(e);
    this.npcs.edric = e;
    return e;
  }

  // ---------------------------------------------------------------- flow
  begin(step) {
    this.S.quest = step;
    this.data = {};
    const fn = this['enter_' + step];
    if (fn) fn.call(this);
    this.game.save();
  }
  resume() {
    // re-enter the current step after loading a save
    const step = this.S.quest;
    if (['dummies', 'spar', 'start'].includes(step)) return this.begin('start');
    if (step === 'arena' || step === 'escape') return this.begin(step === 'arena' ? 'tourney' : 'feast');
    if (this.S.flags.edricJoined && !this.S.flags.edricDead) this.edric();
    this.begin(step);
  }
  update(dt) {
    const fn = this['update_' + this.S.quest];
    if (fn) fn.call(this, dt);
  }
  objective() {
    const o = this['obj_' + this.S.quest];
    return o ? o.call(this) : null;
  }
  onKill(u) { if (this.data && this.data.onKill) this.data.onKill(u); }
  onYield(u) { if (this.data && this.data.onYield) this.data.onYield(u); }
  onPlayerDown() { if (this.data && this.data.onDown) { this.data.onDown(); return true; } return false; }
  onCapture(id, prev, house) { if (this.data && this.data.onCapture) this.data.onCapture(id, prev, house); }

  // ================================================================ ACT I
  enter_start() {
    const g = this.game, b = siteById.brackwater;
    const p = spotNear(b.x, b.z, 14, Math.PI);
    g.placePlayer(p.x, p.z);
    const e = this.npc('edric', 'soldier', { x: p.x + 5, z: p.z + 3, name: 'Ser Edric', color: 0x8a8476, look: { plume: 0x8a8476 } });
    e.face = Math.PI;
    this.data = { stage: 'meet' };
    g.addInteract({ id: 'edric', unit: e, label: 'Talk', use: () => this.talkEdric() });
    if (!this.S.flags.introShown) {
      this.S.flags.introShown = true;
      g.ui.caption(['Hallowmere, the isle of six houses.', 'You are a nobody from the fen village of Brackwater.', 'Today, a knight came looking for a squire.']).then(() => g.ui.hint('Move with WASD or the stick. Walk to Ser Edric and press F (or USE). Drag a finger on the world to look around; with a mouse, click the world and the mouse steers the camera (Esc frees it).', 6));
    }
  }
  obj_start() {
    const d = this.data;
    if (d.stage === 'meet') return { text: 'Talk to Ser Edric', at: this.npcs.edric };
    if (d.stage === 'dummies') return { text: `Strike the straw men (${3 - this.alive(d.dummies).length}/3)`, at: this.alive(d.dummies)[0] };
    if (d.stage === 'spar') return { text: 'Spar with Ser Edric', at: this.npcs.edric };
    return null;
  }
  async talkEdric() {
    const g = this.game, d = this.data;
    if (d.stage !== 'meet') return;
    g.removeInteract('edric');
    await this.say([
      { who: 'Ser Edric', text: 'So you want to be a squire. Words are wind.' },
      { who: 'Ser Edric', text: 'Show me with a blade. Knock down those straw men.' }
    ]);
    const e = this.npcs.edric;
    d.dummies = [0, 1, 2].map(i => this.spawn('dummy', e.x - 6 + i * 3, e.z + 6, { team: 'dummy' }));
    d.stage = 'dummies';
    g.ui.hint('Attack: J, left click, or the sword button. Tap again quickly for a 3-hit combo.', 6);
  }
  update_start() {
    const g = this.game, d = this.data;
    if (d.stage === 'dummies' && !this.alive(d.dummies).length && !d.busy) {
      d.busy = true;
      this.say([
        { who: 'Ser Edric', text: 'Good. Now me.' },
        { who: 'Ser Edric', text: 'When you see red under my feet, I am about to strike. Block it (K / shield), or roll away (Space).' }
      ]).then(() => {
        const e = this.npcs.edric;
        e.team = 'spar'; e.npc = false; e.nonlethal = true;
        e.cfg = { ...e.cfg, aggro: 30, dmg: 7, windup: 0.6, cooldown: 1.5, block: 0.25 };
        e.max = e.hp = 90;
        g.ui.bossBar(e);
        d.stage = 'spar'; d.busy = false;
        d.onYield = u => { if (u === e) this.sparWon(); };
        d.onDown = () => {
          g.player.hp = Math.round(g.player.max * 0.5); g.player.state = 'idle'; g.player.rig.rotation.x = 0;
          e.hp = e.max;
          g.ui.toast('"Again. Watch for the red."');
          return true;
        };
      });
    }
  }
  async sparWon() {
    const g = this.game, e = this.npcs.edric;
    this.data.onYield = null; this.data.onDown = null;
    e.team = 'npc'; e.state = 'idle'; e.npc = true;
    g.ui.bossBar(null);
    g.addXP(40);
    await this.say([
      { who: 'Ser Edric', text: 'Ha! Seven years since anyone put me on my back.' },
      { who: 'Ser Edric', text: 'You\'ll do. We ride for Emberhold and the Ember Tourney. Follow the road east.' }
    ]);
    e.remove();
    g.units = g.units.filter(u => u.alive);
    this.S.flags.edricJoined = true;
    this.npcs.edric = null;
    this.edric();
    this.begin('road');
  }

  enter_road() {
    const a = siteById.brackwater, b = siteById.kestrel;
    this.data = { at: { x: a.x + (b.x - a.x) * 0.62, z: a.z + (b.z - a.z) * 0.62 }, stage: 'go' };
  }
  obj_road() {
    const d = this.data;
    if (d.stage === 'go') return { text: 'Take the road east toward Kestrel Keep', at: d.at };
    if (d.stage === 'fight') return { text: `Save the carriage! Brigands left: ${this.alive(d.foes).length}`, at: this.alive(d.foes)[0] };
    return null;
  }
  update_road() {
    const g = this.game, d = this.data, p = g.player;
    if (d.stage === 'go' && Math.hypot(p.x - d.at.x, p.z - d.at.z) < 16) {
      d.stage = 'fight';
      this.prop(makeCarriage(), d.at.x + 2, d.at.z, 0.4);
      const iso = this.npc('isolde', 'follower', { x: d.at.x + 4, z: d.at.z + 1, name: 'Lady Isolde', color: 0x6d7a7a, look: { helm: false, skirt: true, shield: false, weapon: 'none', hair: 0x1a1410 } });
      iso.cfg = { ...iso.cfg, speed: 0, aggro: 0 };
      d.foes = [];
      for (let i = 0; i < 5; i++) { const a = i * 1.3; d.foes.push(this.spawn('bandit', d.at.x + Math.sin(a) * 7, d.at.z + Math.cos(a) * 7, { team: 'bandit' })); }
      d.foes.push(this.spawn('captain', d.at.x - 4, d.at.z + 4, { team: 'bandit', name: 'Brigand Captain', look: { color: 0x5a4632, trim: 0x3a2a1a, helm: false, hood: 0x3a2a1a, weapon: 'axe', shield: false } }));
      g.ui.bossBar(d.foes[5]);
      g.ui.banner('Ambush on the King\'s Road!');
    }
    if (d.stage === 'fight' && !this.alive(d.foes).length && !d.busy) {
      d.busy = true;
      g.ui.bossBar(null);
      this.say([{ who: 'Lady Isolde', text: 'Isolde Corvane, of Heronmere. I owe you my life. A purse, or a favour?' }],
        ['Take the purse (+40 gold)', 'Take her heron brooch (her favour)']).then(c => {
        if (c === 0) g.addGold(40); else { this.S.flags.isoldeFavor = true; g.ui.toast('Lady Isolde will remember you.'); }
        const iso = this.npcs.isolde; if (iso) iso.remove();
        this.clearProps();
        this.begin('tourney');
      });
    }
  }

  // ---------------------------------------------------------------- tourney
  arenaPos() {
    const e = siteById.emberhold, b = siteById.bellford;
    return spotNear(e.x, e.z, 26, Math.atan2(b.x - e.x, b.z - e.z));
  }
  enter_tourney() { this.data = { at: this.arenaPos(), stage: 'go' }; }
  obj_tourney() {
    const d = this.data;
    if (d.stage === 'go') return { text: 'Ride to the Ember Tourney at Emberhold', at: d.at };
    if (d.stage === 'fight') return { text: `Squires' melee: bout ${d.wave + 1} of 3`, at: this.alive(d.foes)[0] };
    return null;
  }
  update_tourney() {
    const g = this.game, d = this.data, p = g.player;
    if (d.stage === 'go' && Math.hypot(p.x - d.at.x, p.z - d.at.z) < 14 && !d.busy) {
      d.busy = true;
      this.prop(makeArenaFence(12), d.at.x, d.at.z);
      g.placePlayer(d.at.x, d.at.z - 6);
      const e = this.edric(); e.follow = false; e.x = d.at.x + 15; e.z = d.at.z; e.team = 'npc';
      this.say([{ who: 'Herald', text: 'The squires\' melee! Three bouts. The last against the champion of the lists, Bram Thorne!' }]).then(() => {
        d.stage = 'fight'; d.wave = -1; d.busy = false;
        d.onYield = u => { u.remove(); g.units = g.units.filter(x => x.alive); };
        d.onDown = () => {
          g.player.hp = g.player.max; g.player.state = 'idle'; g.player.rig.rotation.x = 0;
          this.alive(d.foes).forEach(u => u.remove()); g.units = g.units.filter(x => x.alive);
          g.placePlayer(d.at.x, d.at.z - 6);
          d.wave--; d.foes = [];
          g.ui.toast('You\'re carried off the sand. The bout begins again.');
          return true;
        };
        d.foes = [];
      });
    }
    if (d.stage === 'fight' && !this.alive(d.foes).length && !d.busy) {
      d.wave++;
      const c = d.at;
      if (d.wave === 0) d.foes = [0, 1].map(i => this.spawn('soldier', c.x - 3 + i * 6, c.z + 6, { team: 'arena', nonlethal: true, color: 0x9a7a3a }));
      else if (d.wave === 1) d.foes = [0, 1, 2].map(i => this.spawn(i === 1 ? 'spearman' : 'soldier', c.x - 5 + i * 5, c.z + 6, { team: 'arena', nonlethal: true, color: 0x4f7596 }));
      else if (d.wave === 2) {
        const bram = this.spawn('captain', c.x, c.z + 7, { team: 'arena', nonlethal: true, name: 'Bram Thorne', color: 0xa3311d, cfg: { hp: 170, dmg: 12 } });
        d.foes = [bram]; g.ui.bossBar(bram);
      } else {
        d.busy = true; d.stage = 'won';
        g.ui.bossBar(null);
        g.addGold(60); g.addXP(80); this.S.renown = (this.S.renown || 0) + 1;
        g.ui.banner('Champion of the squires\' lists!');
        this.say([{ who: 'Prince Aurel', text: 'Magnificent! Come, champion. Feast with us tonight.' }]).then(() => { this.clearProps(); this.begin('feast'); });
      }
      if (d.wave <= 2 && d.wave >= 0) g.ui.banner(['Bout one', 'Bout two', 'Final bout: Bram Thorne'][d.wave]);
    }
  }

  // ---------------------------------------------------------------- the feast
  async enter_feast() {
    const g = this.game;
    this.data = { stage: 'cut' };
    await g.ui.caption(['The Feast of Embers.', 'King Osric raises his cup to the six houses, and drinks.', 'Fire shows beneath his skin. He burns from within, without a sound.', '"THORNE!" screams Princess Maud. "Thorne poisoned him!"']);
    const c = await this.say([{ who: 'Ser Edric', text: 'The doors are barred! Choose. Now!' }], [
      'Save the princess (House Halloran)', 'Defend Lord Garrick (House Thorne)', 'Follow Lady Isolde (House Corvane)'
    ]);
    const patron = ['halloran', 'thorne', 'corvane'][c];
    this.S.patron = patron;
    g.chron(['You saved the Halloran heirs from the burning hall.', 'You stood with Lord Garrick Thorne against the Ember Guard.', 'You followed Lady Isolde Corvane out by a secret stair.'][c]);
    this.begin('escape');
  }
  obj_feast() { return null; }
  enter_escape() {
    const g = this.game, e = siteById.emberhold;
    const at = spotNear(e.x, e.z, 3, 0);
    g.placePlayer(at.x, at.z);
    const ed = this.edric(); ed.follow = true; ed.team = 'player'; ed.x = at.x + 2; ed.z = at.z;
    const foes = [];
    for (let i = 0; i < 5; i++) { const a = i * 1.25; foes.push(this.spawn(i === 4 ? 'captain' : 'soldier', at.x + Math.sin(a) * 8, at.z + Math.cos(a) * 8, { team: 'emberguard', color: 0xd6aa4a, name: i === 4 ? 'Captain of the Ember Guard' : null, look: { trim: 0xa3311d } })); }
    g.ui.bossBar(foes[4]);
    g.ui.banner('Fight your way out!');
    this.data = { foes };
    this.data.onDown = () => {
      g.player.hp = Math.round(g.player.max * 0.6); g.player.state = 'idle'; g.player.rig.rotation.x = 0;
      g.ui.toast('Edric hauls you to your feet. "Up! We\'re not done!"');
      return true;
    };
  }
  obj_escape() { return { text: `Escape the hall! Ember Guard left: ${this.alive(this.data.foes || []).length}`, at: this.alive(this.data.foes || [])[0] }; }
  update_escape() {
    const d = this.data;
    if (d.foes && !this.alive(d.foes).length && !d.busy) { d.busy = true; this.game.ui.bossBar(null); this.begin('knighted'); }
  }
  async enter_knighted() {
    const g = this.game, P = this.S.patron;
    this.data = {};
    await g.ui.caption(['Three days later...']);
    const v = await this.say([
      { who: PATRON_NAME[P], text: 'You saved what could be saved. Kneel.' },
      { who: PATRON_NAME[P], text: 'Every knight swears a vow. Speak yours.' }
    ], ['Mercy: shield the weak', 'Glory: be remembered', 'Truth: find the king\'s killer']);
    this.S.vow = ['mercy', 'glory', 'truth'][v];
    const hold = siteById[HOLDING[P]];
    await this.say([
      { who: PATRON_NAME[P], text: `Rise, Ser ${this.S.name}. I give you ${hold.name}.` },
      { who: PATRON_NAME[P], text: `War has come to Hallowmere. Take ${siteById[TARGET[P]].name} for me.` }
    ]);
    this.S.rank = 1; this.S.act = 2; this.S.warOn = true;
    g.setPatronLook();
    g.conquest.capture(HOLDING[P], 'player');
    this.S.terr[HOLDING[P]].garrison = 5;
    g.addGold(50);
    g.ui.banner(`Ser ${this.S.name}, Knight of ${hold.name}`);
    g.chron(`Knighted by ${PATRON_NAME[P]} and granted ${hold.name}.`);
    this.begin('holding');
  }

  // ================================================================ ACT II
  enter_holding() { this.data = {}; }
  obj_holding() { const h = siteById[HOLDING[this.S.patron]]; return { text: `Ride to your holding: ${h.name}`, at: h }; }
  update_holding() {
    const g = this.game, h = siteById[HOLDING[this.S.patron]], p = g.player;
    if (Math.hypot(p.x - h.x, p.z - h.z) < 9 && !this.data.busy) {
      this.data.busy = true;
      this.say([
        { who: 'Ser Edric', text: 'Your banner. Stand by it to raise men, buy arms, and strengthen the walls.' },
        { who: 'Ser Edric', text: 'Enemy banners have a ring at their foot. Beat the guards, stand in the ring, and the land is yours.' }
      ]).then(() => this.begin('target'));
    }
  }
  enter_target() { this.data = {}; }
  obj_target() {
    const t = siteById[TARGET[this.S.patron]];
    const n = this.game.conquest.owned('player').length;
    return { text: `Take ${t.name} for ${PATRON_NAME[this.S.patron]} · your lands: ${n}`, at: t };
  }
  update_target() {
    const g = this.game;
    if (this.S.terr[TARGET[this.S.patron]].owner === 'player' && !this.data.busy) {
      this.data.busy = true;
      this.S.rank = 2; this.S.act = 3;
      this.say([
        { who: 'Ser Edric', text: 'Look here. In the captain\'s chest: a letter sealed in violet wax, with an owl.' },
        { who: 'Ser Edric', text: 'House Ostry. The scholars. They poisoned the king to set the houses at each other\'s throats.' },
        { who: PATRON_NAME[this.S.patron], text: `Lord ${this.S.name}. Now break the great houses, before Ostry finishes what it started.` }
      ]).then(() => {
        g.ui.banner(`You are now a Lord`);
        g.chron(`Took ${siteById[TARGET[this.S.patron]].name} and learned House Ostry poisoned the king.`);
        this.begin('seats');
      });
    }
  }

  // ================================================================ ACT III
  enter_seats() { this.data = {}; }
  seatsTaken() { return Object.keys(this.S.terr).filter(id => siteById[id].seat && this.S.terr[id].owner === 'player').length; }
  obj_seats() {
    const g = this.game, p = g.player;
    const seats = Object.keys(this.S.terr).filter(id => siteById[id].seat && this.S.terr[id].owner !== 'player' && g.conquest.hostileHouses('player', this.S.terr[id].owner));
    seats.sort((a, b) => Math.hypot(siteById[a].x - p.x, siteById[a].z - p.z) - Math.hypot(siteById[b].x - p.x, siteById[b].z - p.z));
    return { text: `Storm two great castles (champions guard them): ${this.seatsTaken()}/2`, at: seats[0] ? siteById[seats[0]] : null };
  }
  update_seats() {
    if (this.seatsTaken() >= 2 && !this.data.busy) {
      this.data.busy = true; this.S.rank = 3;
      this.game.ui.banner('You are now a Warlord');
      this.game.chron('Stormed two great castles.');
      this.say([{ who: 'Ser Edric', text: 'Two great houses broken. The rest will bend the knee, or break. Rule the island.' }]).then(() => this.begin('dominion'));
    }
  }
  enter_dominion() { this.data = {}; }
  // lands still held by houses you are at war with
  rivalLands() { const g = this.game; return Object.keys(this.S.terr).filter(id => this.S.terr[id].owner !== 'player' && g.conquest.hostileHouses('player', this.S.terr[id].owner)); }
  nearestOf(ids) { const p = this.game.player; return ids.slice().sort((a, b) => Math.hypot(siteById[a].x - p.x, siteById[a].z - p.z) - Math.hypot(siteById[b].x - p.x, siteById[b].z - p.z))[0]; }
  obj_dominion() {
    const left = this.rivalLands();
    return { text: `Break the rival houses: ${left.length} of their lands left`, at: left.length ? siteById[this.nearestOf(left)] : null };
  }
  update_dominion() {
    const g = this.game;
    if (!this.rivalLands().length && !this.data.busy) {
      this.data.busy = true;
      g.chron('Broke the rival houses of Hallowmere.');
      this.begin('oath');
    }
  }

  // ================================================================ ACT IV: the Broken Oath
  async enter_oath() {
    const g = this.game, S = this.S, P = S.patron;
    this.data = {};
    if (S.flags.betrayed) return;
    this.data.busy = true;
    S.act = 4;
    await g.ui.caption(['A rider comes under a white flag, wearing your own patron\'s colours.']);
    await this.say([
      { who: PATRON_NAME[P], text: `You have grown too strong, ${S.name}. A realm cannot have two masters.` },
      { who: PATRON_NAME[P], text: 'Give your lands back to the crown, or every house on the island will take them from you.' },
      { who: 'Ser Edric', text: 'They\'ve closed the roads. Every banner on Hallowmere is against us now.' }
    ]);
    S.flags.betrayed = true;
    // your old allies dig in: full garrisons and champions back on their walls
    for (const [id, t] of Object.entries(S.terr)) {
      if (t.owner === 'player') continue;
      t.garrison = Math.max(t.garrison, siteById[id].seat ? 11 : 8) + 2;
      if (siteById[id].seat) t.champion = true; else t.captain = true;
      const sh = g.conquest.sh[id];
      if (sh.live) { g.conquest.despawnGarrison(id); g.conquest.spawnGarrison(id); }
    }
    g.ui.dirty = true;
    g.ui.banner('The Broken Oath');
    g.chron(`${PATRON_NAME[P]} broke faith. Every house rose against you.`);
    this.data.busy = false;
  }
  obj_oath() {
    if (!this.S.flags.betrayed) return null;
    const total = Object.keys(this.S.terr).length, n = this.game.conquest.owned('player').length;
    const left = Object.keys(this.S.terr).filter(id => this.S.terr[id].owner !== 'player');
    return { text: `Take all of Hallowmere: ${n}/${total} lands`, at: left.length ? siteById[this.nearestOf(left)] : null };
  }
  update_oath() {
    const g = this.game, S = this.S;
    if (!S.flags.betrayed || this.data.busy) return;
    if (g.conquest.owned('player').length >= Object.keys(S.terr).length) {
      this.data.busy = true;
      S.act = 5;
      g.chron('Held every land on Hallowmere.');
      g.ui.caption(['Every banner on Hallowmere is yours.', 'Then the ground shakes.', 'For the first time in three hundred years, fire pours from the Crownfell.', 'The Hollow Wyrm wakes.']).then(() => this.begin('wyrm'));
    }
  }

  // ================================================================ ACT V
  enter_wyrm() {
    world.crownOpen = true; this.S.flags.crownOpen = true;
    if (this.S.stats.sword < 4) setTimeout(() => this.game.ui.hint('Ser Edric: "Its hide turns cheap steel. Forge your weapon at a smithy (4 stars or more) before you climb."', 7), 2500);
    this.game.terrainFx.glow.intensity = 4;
    this.data = { stage: 'climb' };
    this.game.ui.banner('The Crownfell is open');
  }
  obj_wyrm() {
    const sw = this.S.stats.sword;
    if (this.data.stage === 'climb') return { text: sw < 4 ? `Forge your blade (★${sw}, need ★4+), then face the Wyrm` : 'Climb the Crownfell. Face the Hollow Wyrm.', at: CROWN };
    return { text: 'Slay the Hollow Wyrm', at: this.data.boss && this.data.boss.alive ? this.data.boss : null };
  }
  update_wyrm(dt) {
    const g = this.game, d = this.data, p = g.player;
    if (d.stage === 'climb' && Math.hypot(p.x - CROWN.x, p.z - CROWN.z) < 26) {
      d.stage = 'fight';
      d.boss = new Wyrm(g, CROWN.x, CROWN.z);
      g.units.push(d.boss);
      g.ui.bossBar(d.boss);
      g.ui.banner('THE HOLLOW WYRM');
      g.audio.play('roar');
      d.onDown = () => {
        g.player.hp = g.player.max; g.player.state = 'idle'; g.player.rig.rotation.x = 0;
        const s = spotNear(CROWN.x, CROWN.z, 22, Math.PI);
        g.placePlayer(s.x, s.z);
        d.boss.hp = Math.min(d.boss.max, d.boss.hp + d.boss.max * 0.35);
        g.ui.toast('You are thrown down the slope. Get up. Again.');
        return true;
      };
    }
    if (d.stage === 'fight' && d.boss && d.boss.state === 'dead' && !d.busy) {
      d.busy = true;
      g.ui.bossBar(null);
      this.S.rank = 4;
      this.afterWyrm();
    }
  }
  async afterWyrm() {
    const g = this.game, S = this.S;
    g.chron('Slew the Hollow Wyrm and was crowned ruler of Hallowmere.');
    await g.ui.caption(['The Hollow Wyrm falls into the fire it came from.', `The houses of Hallowmere kneel to ${S.name}, Wyrmslayer.`, 'But as it dies, its last flame streams north, over the sea, toward Skarrow.']);
    S.act = 6;
    await this.say([
      { who: 'Ser Edric', text: 'Skarrow. The isle no ship comes back from.' },
      { who: 'Ser Edric', text: 'Something called that beast awake. Whatever it is, it is still calling.' }
    ]);
    g.ui.banner(`King ${S.name}`);
    this.begin('voyage');
  }

  // ================================================================ ACT VI: Skarrow
  enter_voyage() {
    const g = this.game;
    this.data = {};
    g.skarrow.setupShips();
    if (!this.S.flags.voyageHint) { this.S.flags.voyageHint = true; g.ui.hint(`A longship waits at ${g.skarrow.home.name}. Walk onto the pier and press F (USE) to sail.`, 6); }
  }
  obj_voyage() { const h = this.game.skarrow.home; return h ? { text: `Take ship north from ${h.name}`, at: h.land } : null; }
  async enter_isle() {
    const g = this.game, S = this.S;
    this.data = {};
    g.skarrow.setupShips();
    if (S.flags.isleIntro) return;
    S.flags.isleIntro = true;
    g.ui.banner('Skarrow');
    await this.say([
      { who: 'Ser Edric', text: 'Three forts, three fires. Those totems are feeding something up on that mountain.' },
      { who: 'Ser Edric', text: 'Break them, and we go up. Mind the cold. There\'s no banner here to rest by.' }
    ]);
  }
  obj_isle() {
    const sk = this.game.skarrow, p = this.game.player;
    const left = sk.forts.filter(f => !sk.st.broken[f.id]).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
    return { text: `Break the Ember Totems of Skarrow (${3 - left.length}/3)`, at: left[0] || null };
  }
  update_isle() {
    const g = this.game;
    if (g.skarrow.broken() >= 3 && !this.data.busy) {
      this.data.busy = true;
      g.ui.caption(['The last totem shatters.', 'Up on the mountain, something vast unfolds its wings.']).then(() => this.begin('throne'));
    }
  }
  enter_throne() { this.data = { stage: 'climb' }; this.game.skarrow.setupShips(); }
  obj_throne() {
    const d = this.data, sw = this.S.stats.sword;
    if (d.stage === 'climb') return { text: sw < 5 ? `Climb the Cinder Throne (blade ★${sw}: forge it to ★5 if you can)` : 'Climb the Cinder Throne', at: SK_THRONE };
    return { text: 'Slay the Ashen Matriarch', at: d.boss && d.boss.alive ? d.boss : null };
  }
  update_throne() {
    const g = this.game, d = this.data, p = g.player;
    if (d.stage === 'climb' && Math.hypot(p.x - SK_THRONE.x, p.z - SK_THRONE.z) < THRONE_R + 2) {
      d.stage = 'fight';
      d.boss = new Matriarch(g, SK_THRONE.x, SK_THRONE.z);
      g.units.push(d.boss);
      g.ui.bossBar(d.boss);
      g.ui.banner('THE ASHEN MATRIARCH');
      g.audio.play('roar');
      d.onDown = () => {
        g.player.hp = g.player.max; g.player.state = 'idle'; g.player.rig.rotation.x = 0;
        const a = Math.atan2(p.x - SK_THRONE.x, p.z - SK_THRONE.z);
        g.placePlayer(SK_THRONE.x + Math.sin(a) * (THRONE_R + 6), SK_THRONE.z + Math.cos(a) * (THRONE_R + 6));
        d.boss.hp = Math.min(d.boss.max, d.boss.hp + d.boss.max * 0.3);
        g.ui.toast('You are flung from the caldera. Climb back. Again.');
        return true;
      };
    }
    if (d.stage === 'fight' && d.boss && d.boss.state === 'dead' && !d.busy) {
      d.busy = true;
      g.ui.bossBar(null);
      g.chron('Slew the Ashen Matriarch on the Cinder Throne.');
      this.ending();
    }
  }
  async ending() {
    const g = this.game, S = this.S;
    const vow = { mercy: 'You open the granaries and pardon the defeated houses. They call you the Gentle King, and the island has its first long peace in a generation.', glory: 'Your name is carved over every gate on the island. Songs of the Wyrmslayer are sung in six dialects, and none of them are quite true.', truth: 'You put House Ostry on trial before all the island, and the truth about the Feast of Embers is written down at last.' }[S.vow];
    await g.ui.caption(['The Ashen Matriarch falls, and the fires of Skarrow go out one by one.', `No wyrm will wake again. Two isles kneel to ${S.name}.`, vow]);
    g.ui.ending();
  }
}

// ---------------------------------------------------------------- the Hollow Wyrm
class Wyrm {
  constructor(game, cx, cz) {
    this.game = game; this.team = 'wyrm'; this.kind = 'wyrm'; this.name = 'The Hollow Wyrm';
    this.cfg = { scale: 2.4, boss: true, hp: 2600 };
    this.max = this.hp = 2600;
    this.cx = cx; this.cz = cz;
    this.a = 0; this.x = cx + 9; this.z = cz;
    this.alive = true; this.state = 'idle'; this.t = 2; this.kb = { x: 0, z: 0 };
    this.mesh = makeWyrm(); game.scene.add(this.mesh);
    this.trail = [];
    this.tele = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xff3a1a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    this.tele.rotation.x = -Math.PI / 2; game.scene.add(this.tele);
    this.circles = [];
    this.chains = [0, 1, 2, 3].map(i => { const c = makeChain(); const a = i * Math.PI / 2 + 0.4; c.position.set(cx + Math.cos(a) * 15, heightAt(cx + Math.cos(a) * 15, cz + Math.sin(a) * 15), cz + Math.sin(a) * 15); c.rotation.y = -a; game.scene.add(c); return c; });
  }
  dist(o) { return Math.hypot(o.x - this.x, o.z - this.z); }
  hurt(dmg, from, heavy) {
    if (this.state === 'dead') return false;
    const g = this.game;
    const stuck = this.state === 'stuck';
    // only well-forged steel bites through its hide
    const gear = 0.3 + 0.14 * Math.min(5, g.S.stats.sword);
    dmg = Math.round(dmg * (stuck ? 2 : 0.6) * gear);
    this.hp -= dmg;
    g.fx.text(this.x, 6, this.z, String(dmg), stuck ? '#ffd24a' : '#ffffff', stuck ? 1.4 : 1);
    g.fx.burst(this.x, 3, this.z, 0xff6a2a, 8);
    g.audio.play('hit');
    if (this.hp <= 0) { this.hp = 0; this.state = 'dead'; this.t = 3; g.audio.play('roar'); g.shake(0.8); g.onKill(this, from); }
    return true;
  }
  stagger() {}
  remove() { this.alive = false; const s = this.game.scene; s.remove(this.mesh); s.remove(this.tele); this.chains.forEach(c => s.remove(c)); this.circles.forEach(c => s.remove(c.m)); }
  update(dt) {
    const g = this.game, p = g.player;
    const head = this.mesh.userData.head, segs = this.mesh.userData.segs;
    const groundY = (x, z) => Math.max(heightAt(x, z), 0);
    if (this.state === 'dead') {
      this.t -= dt;
      head.position.y -= dt * 4; segs.forEach(s => s.position.y -= dt * 3);
      if (this.t <= 0) this.remove();
      return;
    }
    const phase2 = this.hp < this.max / 2;
    this.t -= dt;
    const toP = Math.atan2(p.x - this.x, p.z - this.z);
    if (this.state === 'idle') {
      this.a += dt * 0.6;
      const tx = this.cx + Math.cos(this.a) * 10, tz = this.cz + Math.sin(this.a) * 10;
      this.x += (tx - this.x) * dt * 2; this.z += (tz - this.z) * dt * 2;
      if (this.t <= 0) {
        const r = Math.random();
        if (r < 0.4) { this.state = 'aimLunge'; this.t = phase2 ? 0.8 : 1.1; this.lungeDir = toP; }
        else if (r < 0.72) { this.state = 'aimBreath'; this.t = 1.0; this.breathDir = toP; }
        else { this.state = 'rain'; this.t = 1.3; this.dropRain(phase2 ? 8 : 5); }
        const wave = this.hp < this.max * 0.2 ? 2 : phase2 ? 1 : 0;
        if (wave > (this.summoned || 0)) { this.summoned = wave; for (let i = 0; i < 5; i++) { const u = new Unit(g, 'wyrmling', { team: 'wyrm', x: this.cx + Math.cos(i * 1.25) * 12, z: this.cz + Math.sin(i * 1.25) * 12 }); g.units.push(u); } g.ui.banner('The Wyrm calls its kindled!'); }
      }
    } else if (this.state === 'aimLunge') {
      this.lungeDir = this.lungeDir + Math.max(-dt, Math.min(dt, ((toP - this.lungeDir + Math.PI * 3) % (Math.PI * 2)) - Math.PI));
      this.showTele(this.x, this.z, this.lungeDir, 26, 3.2, 0.2 + (1 - this.t) * 0.5);
      if (this.t <= 0) { this.state = 'lunge'; this.t = 0.45; this.hidTele(); g.audio.play('roar'); this.hitThis = false; }
    } else if (this.state === 'lunge') {
      const sp = 52;
      const nx = this.x + Math.sin(this.lungeDir) * sp * dt, nz = this.z + Math.cos(this.lungeDir) * sp * dt;
      if (Math.hypot(nx - this.cx, nz - this.cz) < 24) { this.x = nx; this.z = nz; }
      if (!this.hitThis && this.dist(p) < 4) { this.hitThis = true; p.hurt(42, this, true); }
      if (this.t <= 0) { this.state = 'stuck'; this.t = phase2 ? 1.4 : 2.0; g.shake(0.5); g.fx.ring(this.x, this.z, 5, 0xff7a3a); g.ui.hint('Its head is stuck in the rock! Strike now!', 2); }
    } else if (this.state === 'stuck') {
      if (this.t <= 0) { this.state = 'idle'; this.t = phase2 ? 1.2 : 1.8; }
    } else if (this.state === 'aimBreath') {
      this.showTele(this.x, this.z, this.breathDir, 20, 9, 0.2 + (1 - this.t) * 0.4);
      if (this.t <= 0) { this.state = 'breath'; this.t = 1.6; g.audio.play('fire'); }
    } else if (this.state === 'breath') {
      this.showTele(this.x, this.z, this.breathDir, 20, 9, 0.55, 0xffa040);
      if (Math.random() < 0.7) { const r = Math.random() * 18; g.fx.burst(this.x + Math.sin(this.breathDir) * r, 1.5, this.z + Math.cos(this.breathDir) * r, Math.random() < 0.5 ? 0xff6a1a : 0xffc04a, 2); }
      const dx = p.x - this.x, dz = p.z - this.z;
      const along = dx * Math.sin(this.breathDir) + dz * Math.cos(this.breathDir), across = Math.abs(dx * Math.cos(this.breathDir) - dz * Math.sin(this.breathDir));
      if (along > 0 && along < 20 && across < 4.5 && p.state !== 'roll') { this.burnT = (this.burnT || 0) - dt; if (this.burnT <= 0) { this.burnT = 0.3; p.hurt(phase2 ? 13 : 10, null); } }
      if (this.t <= 0) { this.state = 'idle'; this.t = 1.6; this.hidTele(); }
    } else if (this.state === 'rain') {
      if (this.t <= 0) { this.landRain(); this.state = 'idle'; this.t = 1.4; }
    }
    // body: head leads, segments trail
    head.position.set(this.x, groundY(this.x, this.z) + (this.state === 'stuck' ? 1.5 : 4), this.z);
    head.rotation.y = this.state === 'aimLunge' || this.state === 'lunge' ? this.lungeDir : this.state.includes('reath') ? this.breathDir : toP;
    this.mesh.userData.jaw.rotation.x = this.state === 'breath' ? 0.5 : this.state === 'aimBreath' ? 0.25 : 0.05;
    this.trail.unshift({ x: this.x, z: this.z });
    if (this.trail.length > 200) this.trail.pop();
    segs.forEach((s, i) => {
      const q = this.trail[Math.min(this.trail.length - 1, (i + 1) * 5)] || this;
      s.position.set(q.x, groundY(q.x, q.z) + 2.6 - i * 0.12 + Math.sin(g.time * 3 + i) * 0.3, q.z);
    });
    for (const c of this.circles) { c.m.material.opacity = Math.min(0.7, c.m.material.opacity + dt * 0.6); }
  }
  showTele(x, z, dir, len, width, op, color = 0xff3a1a) {
    this.tele.visible = true;
    this.tele.scale.set(width, len, 1);
    this.tele.position.set(x + Math.sin(dir) * len / 2, heightAt(x, z) + 0.3, z + Math.cos(dir) * len / 2);
    this.tele.rotation.set(-Math.PI / 2, 0, -dir + Math.PI);
    this.tele.rotation.z = dir; // plane length runs along local y
    this.tele.rotation.set(-Math.PI / 2, 0, dir);
    this.tele.material.color.setHex(color);
    this.tele.material.opacity = op;
  }
  hidTele() { this.tele.visible = false; this.tele.material.opacity = 0; }
  dropRain(n) {
    const p = this.game.player;
    for (let i = 0; i < n; i++) {
      const x = p.x + (Math.random() - 0.5) * 14 * (i ? 1 : 0), z = p.z + (Math.random() - 0.5) * 14 * (i ? 1 : 0);
      const m = new THREE.Mesh(new THREE.CircleGeometry(2.6, 20), new THREE.MeshBasicMaterial({ color: 0xff3a1a, transparent: true, opacity: 0.1, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.set(x, heightAt(x, z) + 0.2, z);
      this.game.scene.add(m); this.circles.push({ m, x, z });
    }
  }
  landRain() {
    const g = this.game, p = g.player;
    for (const c of this.circles) {
      g.fx.burst(c.x, 1, c.z, 0xff7a1a, 10); g.fx.ring(c.x, c.z, 3, 0xffa040);
      if (Math.hypot(p.x - c.x, p.z - c.z) < 2.8) p.hurt(30, null, true);
      g.scene.remove(c.m); c.m.geometry.dispose(); c.m.material.dispose();
    }
    g.shake(0.4); g.audio.play('slam');
    this.circles = [];
  }
}
