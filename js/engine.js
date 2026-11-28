/* Oathbound — story engine: state, saves, scenes, checks, and the chronicle of
 * pages seen across every playthrough (the replay memory). */
(function (OB) {
  'use strict';

  const SAVE_KEY = 'oathbound.save.v1';
  const CHECKPOINT_KEY = 'oathbound.checkpoint.v1';
  const META_KEY = 'oathbound.meta.v1';

  OB.SCENES = {};
  OB.S = function (id, def) { def.id = id; OB.SCENES[id] = def; };

  OB.STAT_NAMES = { might: 'Might', guard: 'Guard', wits: 'Wits', horse: 'Horsemanship' };
  OB.REL_NAMES = {
    edric: 'Ser Edric Vane', isolde: 'Lady Isolde Corvane', aurel: 'Prince Aurel',
    maud: 'Princess Maud', garrick: 'Lord Garrick Thorne', bram: 'Bram Thorne'
  };

  OB.newState = function () {
    return {
      v: 1,
      scene: 'prologue',
      name: 'Wren',
      origin: null,
      st: { might: 1, guard: 1, wits: 1, horse: 1 },
      renown: 0,
      honor: 0,
      gold: 10,
      rel: { edric: 0, isolde: 0, aurel: 0, maud: 0, garrick: 0, bram: 0 },
      flags: {},
      log: [],
      patron: null,
      vow: null,
      last: null,     // outcome of the last duel / joust / check
      camp: null,
      started: Date.now()
    };
  };

  OB.state = OB.newState();

  function readJSON(key) {
    try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  function writeJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* storage unavailable: play on */ }
  }
  function removeKey(key) { try { localStorage.removeItem(key); } catch (e) { /* ignore */ } }

  OB.meta = Object.assign({ seen: {}, picks: {}, endings: {}, runs: 0 }, readJSON(META_KEY) || {});
  OB.saveMeta = () => writeJSON(META_KEY, OB.meta);
  OB.save = () => writeJSON(SAVE_KEY, OB.state);
  OB.hasSave = () => !!readJSON(SAVE_KEY);
  OB.load = () => { const s = readJSON(SAVE_KEY); if (s) OB.state = Object.assign(OB.newState(), s); return !!s; };
  OB.checkpoint = () => writeJSON(CHECKPOINT_KEY, OB.state);
  OB.hasCheckpoint = () => !!readJSON(CHECKPOINT_KEY);
  OB.loadCheckpoint = () => { const s = readJSON(CHECKPOINT_KEY); if (s) OB.state = Object.assign(OB.newState(), s); return !!s; };
  OB.wipeSave = () => { removeKey(SAVE_KEY); removeKey(CHECKPOINT_KEY); };

  // ---- small helpers used by story content ----
  OB.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  OB.rand = () => Math.random();
  OB.pick = arr => arr[Math.floor(Math.random() * arr.length)];

  OB.stat = k => OB.state.st[k] || 0;
  OB.add = function (k, n) {
    const s = OB.state;
    if (k in s.st) s.st[k] = OB.clamp(s.st[k] + n, 0, 8);
    else if (k === 'gold') s.gold = Math.max(0, s.gold + n);
    else if (k === 'renown') s.renown = Math.max(0, s.renown + n);
    else if (k === 'honor') s.honor = OB.clamp(s.honor + n, -10, 10);
    else if (k in s.rel) s.rel[k] = OB.clamp(s.rel[k] + n, -5, 5);
    OB.toast(k, n);
  };
  OB.flag = (k, v = true) => { OB.state.flags[k] = v; };
  OB.has = k => !!OB.state.flags[k];
  OB.chron = line => { OB.state.log.push(line); };

  // Patron helpers
  OB.patronName = () => ({ halloran: 'Princess Maud', thorne: 'Lord Garrick', corvane: 'Lady Isolde' })[OB.state.patron] || 'your liege';
  OB.patronRel = () => ({ halloran: 'maud', thorne: 'garrick', corvane: 'isolde' })[OB.state.patron];

  // Chance for a stat check: dc is the stat value that gives an even chance.
  OB.chance = function (check) {
    const v = check.stat === 'renown' ? Math.floor(OB.state.renown / 2) : OB.stat(check.stat);
    return OB.clamp(0.5 + 0.15 * (v - check.dc), 0.08, 0.95);
  };

  // Toasts are drawn by the UI; the engine only queues them.
  OB.pendingToasts = [];
  OB.toast = function (k, n) {
    if (!n) return;
    const label = OB.STAT_NAMES[k] || OB.REL_NAMES[k] ||
      ({ gold: 'Silver', renown: 'Renown', honor: 'Honor', troops: 'Troops' })[k] || k;
    OB.pendingToasts.push({ label, n, rel: k in OB.REL_NAMES });
  };

  OB.text = function (v) { return typeof v === 'function' ? v(OB.state) : (v || ''); };

  OB.visibleChoices = function (scene) {
    const list = OB.text(scene.choices) || [];
    return list.map((c, i) => Object.assign({ idx: i }, c))
      .filter(c => !c.show || c.show(OB.state));
  };

  OB.choiceKey = (scene, c) => scene.id + ':' + (c.k || c.idx);

  // Resolve a choice; returns the next scene id.
  OB.choose = function (scene, c) {
    const s = OB.state;
    const key = OB.choiceKey(scene, c);
    OB.meta.picks[key] = OB.meta.picks[key] || (s.run || 1);
    if (c.cost) { s.gold -= c.cost; OB.toast('gold', -c.cost); }
    if (c.log) OB.chron(OB.text(c.log));
    if (c.fx) c.fx(s);
    let next = c.go;
    if (c.check) {
      const ok = Math.random() < OB.chance(c.check);
      s.last = { kind: 'check', ok, stat: c.check.stat };
      if (ok && c.pass) c.pass(s);
      if (!ok && c.fail) c.fail(s);
      next = ok ? (c.onPass || c.go) : (c.onFail || c.go);
    }
    return typeof next === 'function' ? next(s) : next;
  };

  OB.enter = function (id) {
    const scene = OB.SCENES[id];
    if (!scene) throw new Error('No scene: ' + id);
    OB.state.scene = id;
    if (!OB.meta.seen[id]) OB.meta.seen[id] = true;
    if (scene.onEnter) scene.onEnter(OB.state);
    if (scene.checkpoint) OB.checkpoint();
    if (scene.ending) {
      OB.meta.endings[scene.ending] = true;
    }
    OB.save();
    OB.saveMeta();
    return scene;
  };

  // Pages that count toward the chronicle total (story pages, not menus)
  OB.storyPages = () => Object.values(OB.SCENES).filter(s => !s.noCount);
  OB.seenCount = () => OB.storyPages().filter(s => OB.meta.seen[s.id]).length;
})(globalThis.OB = globalThis.OB || {});
