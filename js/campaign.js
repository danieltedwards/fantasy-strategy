/* Oathbound — the war for Hallowmere (campaign rules).
 * Each season you get a handful of orders: raise levies, fortify, march, and
 * attack. Then every rival house takes its turn, silver comes in, and a story
 * card is drawn. The world moves whether or not you do. */
(function (OB) {
  'use strict';
  const M = OB.MAP;

  const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
  const TACTICS = {
    charge: { name: 'Charge', beats: 'flank', note: 'Breaks a flanking move.' },
    hold:   { name: 'Hold the line', beats: 'charge', note: 'Breaks a charge.' },
    flank:  { name: 'Flank', beats: 'hold', note: 'Turns a held line.' }
  };

  const PATHS = {
    halloran: { holding: 'kestrel', target: 'redmoor', blocs: [['halloran', 'merrow', 'player'], ['thorne', 'dunmore'], ['corvane', 'ostry']] },
    thorne:   { holding: 'greystone', target: 'kestrel', blocs: [['thorne', 'dunmore', 'player'], ['halloran', 'merrow'], ['corvane', 'ostry']] },
    corvane:  { holding: 'brackwater', target: 'kestrel', lands: 4, blocs: [['corvane', 'ostry', 'player'], ['halloran', 'merrow'], ['thorne', 'dunmore']] }
  };

  const RECRUIT_COST = 5, RECRUIT_N = 3, FORT_COST = 8, MAX_FORT = 2, MAX_SEASON = 8, AI_CAP = 14, LANDS_TO_WIN = 3;

  OB.Camp = {
    TACTICS, SEASONS, LANDS_TO_WIN, RECRUIT_COST, RECRUIT_N, FORT_COST, MAX_FORT, MAX_SEASON,

    init(s) {
      const path = PATHS[s.patron];
      const c = {
        season: 1, owner: {}, troops: {}, fort: {}, treasury: {},
        holding: path.holding, target: path.target, blocs: path.blocs, landsToWin: path.lands || LANDS_TO_WIN,
        knight: path.holding, knightWounded: 0, ridden: false,
        orders: 0, dispatches: [], eventsSeen: [], pendingEvent: null,
        won: 0, lost: 0, taken: [], phase: 'orders'
      };
      M.SITES.forEach(t => {
        c.owner[t.id] = t.wild ? 'wild' : M.HOUSES[houseOfRegion(t.region)] ? houseOfRegion(t.region) : 'wild';
        c.troops[t.id] = t.wild ? 14 : t.seat ? 7 : 4;
        c.fort[t.id] = t.seat ? 2 : 0;
      });
      Object.keys(M.HOUSES).forEach(h => { c.treasury[h] = 6; });
      c.owner[c.holding] = 'player';
      c.troops[c.holding] = 7;
      c.fort[c.holding] = 1;
      // the charge is defended: a strong garrison, larger where it borders your holding directly
      const nearHome = M.adjacency[c.holding].includes(c.target);
      c.troops[c.target] = nearHome ? 9 : 7;
      c.fort[c.target] = 1;
      s.gold += 10;
      s.camp = c;
      c.orders = OB.Camp.ordersPerSeason(s);
      return c;
    },

    ordersPerSeason(s) { return 3 + (s.renown >= 10 ? 1 : 0); },
    seasonLabel(c) { return `${SEASONS[(c.season - 1) % 4]}, Year ${301 + Math.floor((c.season - 1) / 4)}`; },
    isWinter(c) { return (c.season - 1) % 4 === 3; },

    allied(c, a, b) {
      if (a === b) return true;
      return c.blocs.some(bl => bl.includes(a) && bl.includes(b));
    },
    hostile(c, a, b) { return a !== 'wild' && b !== 'wild' && !OB.Camp.allied(c, a, b); },
    adj: id => M.adjacency[id],
    owned(c, house) { return Object.keys(c.owner).filter(id => c.owner[id] === house); },

    income(c, house) {
      return OB.Camp.owned(c, house).reduce((sum, id) => sum + M.site(id).income, 0) + (house === 'player' ? 4 : 1);
    },

    // ---- player orders ----
    canRecruit(s, id) { const c = s.camp; return c.owner[id] === 'player' && c.orders > 0 && s.gold >= RECRUIT_COST; },
    recruit(s, id) {
      const c = s.camp; if (!OB.Camp.canRecruit(s, id)) return false;
      s.gold -= RECRUIT_COST; c.troops[id] += RECRUIT_N; c.orders--; return true;
    },
    canFortify(s, id) { const c = s.camp; return c.owner[id] === 'player' && c.orders > 0 && s.gold >= FORT_COST && c.fort[id] < MAX_FORT; },
    fortify(s, id) {
      const c = s.camp; if (!OB.Camp.canFortify(s, id)) return false;
      s.gold -= FORT_COST; c.fort[id]++; c.orders--; return true;
    },
    canRide(s, id) { const c = s.camp; return c.owner[id] === 'player' && !c.ridden && c.knight !== id; },
    ride(s, id) { const c = s.camp; if (!OB.Camp.canRide(s, id)) return false; c.knight = id; c.ridden = true; return true; },
    canMove(s, from, to) {
      const c = s.camp;
      return c.owner[from] === 'player' && c.owner[to] === 'player' && OB.Camp.adj(from).includes(to) && c.troops[from] > 1 && c.orders > 0;
    },
    move(s, from, to, n) {
      const c = s.camp; if (!OB.Camp.canMove(s, from, to)) return false;
      n = OB.clamp(n, 1, c.troops[from] - 1);
      c.troops[from] -= n; c.troops[to] += n; c.orders--;
      return true;
    },
    canAttack(s, from, to) {
      const c = s.camp;
      return c.owner[from] === 'player' && OB.Camp.adj(from).includes(to) && c.troops[from] > 1 && c.orders > 0 &&
        c.owner[to] !== 'player' && c.owner[to] !== 'wild' && OB.Camp.hostile(c, 'player', c.owner[to]);
    },
    attackBlockedReason(s, from, to) {
      const c = s.camp, o = c.owner[to];
      if (o === 'wild') return 'The Crownfell is closed. Something sleeps beneath it, and no army will march up that mountain yet.';
      if (o !== 'player' && OB.Camp.allied(c, 'player', o)) return `${M.HOUSES[o].name} is your ally.`;
      if (c.troops[from] <= 1) return 'You need at least one soldier left behind to hold the ground.';
      if (c.orders <= 0) return 'No orders left this season.';
      return null;
    },

    // ---- battle ----
    power(n, tacticWin, fort, extras = 0) {
      return n * (1 + (tacticWin ? 0.3 : 0)) * (1 + 0.25 * fort) + extras;
    },
    aiTactic(defending) {
      const r = Math.random();
      if (defending) return r < 0.45 ? 'hold' : r < 0.75 ? 'charge' : 'flank';
      return r < 0.45 ? 'charge' : r < 0.75 ? 'flank' : 'hold';
    },

    // Resolve a battle. opts: { atkTactic, defTactic, atkKnight, defKnight, duel: 'won'|'lost'|null }
    battle(c, from, to, opts) {
      const atkHouse = c.owner[from], defHouse = c.owner[to];
      let a = c.troops[from] - 1, d = c.troops[to];
      const a0 = a, d0 = d;
      const fort = c.fort[to];
      const atkWin = TACTICS[opts.atkTactic].beats === opts.defTactic;
      const defWin = TACTICS[opts.defTactic].beats === opts.atkTactic;
      let atkMod = 1, defMod = 1;
      if (OB.Camp.isWinter(c)) atkMod *= 0.85;
      if (opts.duel === 'won') { d = Math.max(0, d - Math.ceil(d * 0.25)); atkMod *= 1.1; }
      if (opts.duel === 'lost') atkMod *= 0.85;
      const rounds = [];
      for (let r = 0; r < 6 && a > 0 && d > 0; r++) {
        const pa = OB.Camp.power(a, atkWin, 0, opts.atkKnight ? 3 : 0) * atkMod;
        const pd = OB.Camp.power(d, defWin, fort, (M.site(to).seat ? 2 : 0) + (opts.defKnight ? 3 : 0)) * defMod;
        const lossD = Math.min(d, Math.max(1, Math.round(pa * 0.26 * (0.7 + Math.random() * 0.6))));
        const lossA = Math.min(a, Math.max(1, Math.round(pd * 0.26 * (0.7 + Math.random() * 0.6))));
        d -= lossD; a -= lossA;
        rounds.push({ a, d, lossA, lossD });
        if (a <= Math.ceil(a0 * 0.3) && d > 0) break; // the attack breaks
      }
      const taken = d <= 0 && a > 0;
      c.troops[from] = 1 + (taken ? 0 : Math.max(0, a));
      if (taken) {
        c.owner[to] = atkHouse;
        c.troops[to] = a;
        c.fort[to] = Math.max(0, c.fort[to] - 1);
        if (c.knight === to && defHouse === 'player') c.knight = null;
      } else {
        c.troops[to] = Math.max(1, d);
      }
      return { from, to, atkHouse, defHouse, a0, d0, aLeft: Math.max(0, a), dLeft: Math.max(0, d), taken, rounds, atkWin, defWin, opts };
    },

    // ---- the rival houses take their turn ----
    aiTurn(s) {
      const c = s.camp;
      const notes = [];
      const houses = Object.keys(M.HOUSES).filter(h => h !== 'player' && h !== 'wild');
      houses.sort(() => Math.random() - 0.5);
      houses.forEach(h => {
        const mine = OB.Camp.owned(c, h);
        if (!mine.length) return;
        c.treasury[h] += OB.Camp.income(c, h) - 1;
        // levies go where the threat is
        const threat = id => OB.Camp.adj(id).filter(n => OB.Camp.hostile(c, h, c.owner[n]))
          .reduce((t, n) => t + c.troops[n], 0) - c.troops[id];
        let recruits = 0;
        const limit = 1 + (c.treasury[h] >= 16 ? 1 : 0);
        while (c.treasury[h] >= RECRUIT_COST && recruits < limit) {
          const border = mine.filter(id => OB.Camp.adj(id).some(n => OB.Camp.hostile(c, h, c.owner[n])));
          const pool = border.length ? border : mine;
          pool.sort((x, y) => threat(y) - threat(x));
          const where = pool.find(id => c.troops[id] < AI_CAP);
          if (!where) break;
          c.treasury[h] -= RECRUIT_COST; c.troops[where] += RECRUIT_N; recruits++;
        }
        // attacks: only clear advantages, and the player's lands only when the odds are very good
        let attacks = 0;
        mine.slice().sort(() => Math.random() - 0.5).forEach(id => {
          if (attacks >= 1 || c.owner[id] !== h || c.troops[id] < 5) return;
          const options = OB.Camp.adj(id).filter(n => OB.Camp.hostile(c, h, c.owner[n]))
            .map(n => {
              const def = c.troops[n] * (1 + 0.25 * c.fort[n]) + (M.site(n).seat ? 2 : 0) + (c.knight === n && c.owner[n] === 'player' ? 3 : 0);
              return { n, ratio: (c.troops[id] - 1) / def };
            })
            .filter(o => o.ratio > (c.owner[o.n] === 'player' ? 1.7 : 1.35))
            .sort((x, y) => y.ratio - x.ratio);
          if (!options.length || Math.random() < 0.35) return;
          const n = options[0].n;
          const defHouse = c.owner[n];
          const r = OB.Camp.battle(c, id, n, {
            atkTactic: OB.Camp.aiTactic(false), defTactic: OB.Camp.aiTactic(true),
            atkKnight: false, defKnight: defHouse === 'player' && c.knight === n
          });
          attacks++;
          const involved = defHouse === 'player' || OB.Camp.allied(c, 'player', defHouse) || OB.Camp.allied(c, 'player', h);
          notes.push({
            from: id, to: n, house: h, taken: r.taken,
            mine: defHouse === 'player',
            near: involved,
            text: `${M.HOUSES[h].short} attacked ${M.site(n).name} (${M.HOUSES[defHouse].short}) with ${r.a0}. ` +
              (r.taken ? `${M.site(n).name} fell.` : `The attack was thrown back.`)
          });
          if (defHouse === 'player') { r.taken ? c.lost++ : c.won++; }
        });
      });
      return notes;
    },

    endSeason(s) {
      const c = s.camp;
      const notes = OB.Camp.aiTurn(s);
      const inc = OB.Camp.income(c, 'player');
      s.gold += inc;
      c.season++;
      c.orders = OB.Camp.ordersPerSeason(s);
      c.ridden = false;
      if (c.knightWounded > 0) c.knightWounded--;
      if (!c.knight || c.owner[c.knight] !== 'player') {
        const home = OB.Camp.owned(c, 'player')[0];
        c.knight = home || null;
      }
      c.dispatches = notes;
      if (c.owner[c.target] === 'player' && OB.Camp.owned(c, 'player').length >= (c.landsToWin || LANDS_TO_WIN)) c.result = 'victory';
      return { notes, income: inc };
    },

    outcome(s) {
      const c = s.camp;
      if (!OB.Camp.owned(c, 'player').length) return 'fallen';
      if (c.result === 'victory') return 'victory';
      if (c.season > MAX_SEASON) return 'stalemate';
      return null;
    }
  };

  function houseOfRegion(region) {
    return Object.keys(M.HOUSES).find(h => M.HOUSES[h].region === region);
  }
})(globalThis.OB = globalThis.OB || {});
