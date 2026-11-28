/* Oathbound — the duel.
 * Strike beats Feint, Guard beats Strike, Feint beats Guard.
 * Striking costs stamina; guarding restores it. The foe shows a tell before
 * every exchange, and your Wits decide how often the tell is true. */
(function (OB) {
  'use strict';

  const MOVES = {
    strike: { name: 'Strike', beats: 'feint', note: 'Beats a feint. Costs 1 stamina.' },
    guard:  { name: 'Guard',  beats: 'strike', note: 'Beats a strike. Restores stamina.' },
    feint:  { name: 'Feint',  beats: 'guard',  note: 'Beats a guard. Drains their stamina.' }
  };
  const COUNTER = { strike: 'guard', guard: 'feint', feint: 'strike' };

  const TELLS = {
    strike: ['draws the blade back past the shoulder', 'shifts weight onto the front foot', 'grips the hilt two-handed, knuckles white', 'drops a shoulder and leans in'],
    guard:  ['sets both feet and brings the shield up', 'settles back on the heels, watching', 'tucks the chin behind the shield rim', 'breathes slow and goes very still'],
    feint:  ['lets the eyes flick toward your left side', 'keeps the blade dancing, too light, too quick', 'rolls the wrist, the point drawing circles', 'takes a half-step that goes nowhere']
  };

  OB.FOES = {
    edric:   { name: 'Ser Edric Vane', he: 'Edric', him: 'Edric', hp: 11, might: 2, style: { strike: .34, guard: .33, feint: .33 }, adapt: .15 },
    brigand: { name: 'The Brigand Captain', he: 'The captain', him: 'the captain', hp: 10, might: 2, style: { strike: .5, guard: .2, feint: .3 }, adapt: .1 },
    bram:    { name: 'Bram Thorne', he: 'Bram', him: 'Bram', hp: 13, might: 3, style: { strike: .42, guard: .28, feint: .30 }, adapt: .3 },
    captain: { name: 'Captain of the Ember Guard', he: 'The captain', him: 'the captain', hp: 13, might: 3, style: { strike: .33, guard: .42, feint: .25 }, adapt: .3 },
    captain_hard: { name: 'Captain of the Ember Guard', he: 'The captain', him: 'the captain', hp: 15, might: 4, style: { strike: .33, guard: .42, feint: .25 }, adapt: .35 },
    bram2:   { name: 'Ser Bram Thorne', he: 'Bram', him: 'Bram', hp: 15, might: 4, style: { strike: .40, guard: .30, feint: .30 }, adapt: .4 },
    champion:{ name: 'Enemy Champion', he: 'The champion', him: 'the champion', hp: 13, might: 3, style: { strike: .36, guard: .34, feint: .30 }, adapt: .3 },
    assassin:{ name: 'The Owl in the Dark', he: 'The assassin', him: 'the assassin', hp: 9, might: 4, style: { strike: .30, guard: .15, feint: .55 }, adapt: .25 }
  };

  function weightedPick(w) {
    const total = w.strike + w.guard + w.feint;
    let r = Math.random() * total;
    for (const k of ['strike', 'guard', 'feint']) { r -= w[k]; if (r <= 0) return k; }
    return 'feint';
  }

  OB.Duel = {
    MOVES,
    // Build a new duel. opts.foe may be a foe id or an object.
    create(foeId, opts = {}) {
      const s = OB.state;
      const base = typeof foeId === 'object' ? foeId : OB.FOES[foeId];
      const foe = Object.assign({}, base, opts.foeOverride || {});
      const youHp = 8 + 2 * OB.stat('guard') + (opts.hpBonus || 0);
      const d = {
        foe,
        you: { hp: youHp, max: youHp, sta: 3 },
        them: { hp: foe.hp, max: foe.hp, sta: 3 },
        history: [],
        log: [],
        round: 1,
        over: false,
        won: null,
        tutorial: !!opts.tutorial
      };
      OB.Duel.prepare(d);
      return d;
    },

    // Foe decides its move for the coming exchange and shows a tell.
    prepare(d) {
      const foe = d.foe;
      let move;
      const recent = d.history.slice(-3);
      if (recent.length >= 2 && Math.random() < foe.adapt) {
        const counts = { strike: 0, guard: 0, feint: 0 };
        recent.forEach(m => counts[m]++);
        const fav = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
        move = COUNTER[fav];
      } else {
        const w = Object.assign({}, foe.style);
        if (d.you.sta === 0) { w.feint *= 1.6; w.strike *= 0.7; } // you can't strike: guard is the only answer to a feint
        if (d.them.sta <= 1) { w.guard *= 1.5; }
        move = weightedPick(w);
      }
      if (move === 'strike' && d.them.sta === 0) move = Math.random() < .5 ? 'guard' : 'feint';
      d.foeMove = move;
      const acc = OB.Duel.accuracy();
      const truthful = Math.random() < acc;
      const shown = truthful ? move : OB.pick(['strike', 'guard', 'feint'].filter(m => m !== move));
      d.tell = `${foe.he} ${OB.pick(TELLS[shown])}.`;
      d.tellMove = shown;
    },

    accuracy() { return OB.clamp(0.5 + 0.09 * OB.stat('wits'), 0.5, 0.92); },
    readLabel() {
      const a = OB.Duel.accuracy();
      return a >= 0.8 ? 'You read it clearly.' : a >= 0.65 ? 'You think you can read it.' : 'You can\'t be sure what it means.';
    },

    dmg(might) { return 2 + Math.ceil(might / 2); },

    // Resolve one exchange.
    exchange(d, mine) {
      if (d.over) return;
      if (mine === 'strike' && d.you.sta === 0) return;
      const theirs = d.foeMove;
      const youMight = OB.stat('might');
      const myStrike = OB.Duel.dmg(youMight), theirStrike = OB.Duel.dmg(d.foe.might);
      const myFeint = 1 + Math.floor(youMight / 3), theirFeint = 1 + Math.floor(d.foe.might / 3);
      const you = d.you, them = d.them, he = d.foe.he;
      let line;

      if (mine === 'strike') you.sta--;
      if (theirs === 'strike') them.sta--;

      if (mine === theirs) {
        if (mine === 'strike') {
          const a = Math.max(1, myStrike - 1), b = Math.max(1, theirStrike - 1);
          them.hp -= a; you.hp -= b;
          line = `Steel meets steel. You both land a blow (you deal ${a}, take ${b}).`;
        } else if (mine === 'guard') {
          you.sta = Math.min(3, you.sta + 1); them.sta = Math.min(3, them.sta + 1);
          line = 'You circle each other behind your shields, catching your breath.';
        } else {
          line = 'Two feints, two flinches. Nobody commits.';
        }
      } else if (MOVES[mine].beats === theirs) {
        if (mine === 'strike') { them.hp -= myStrike + 1; line = `${he} feints, and you cut straight through it for ${myStrike + 1}.`; }
        if (mine === 'guard') { them.hp -= 1; you.sta = Math.min(3, you.sta + 1); line = `You catch the blow on your shield and slam the rim back into ${d.foe.him} for 1.`; }
        if (mine === 'feint') { them.hp -= myFeint; them.sta = Math.max(0, them.sta - 1); line = `${he} turtles up, and your feint slips round the shield for ${myFeint} and knocks the wind out of ${d.foe.him}.`; }
      } else {
        if (theirs === 'strike') { you.hp -= theirStrike + 1; line = `You feint, and ${d.foe.him} cuts straight through it. You take ${theirStrike + 1}.`; }
        if (theirs === 'guard') { you.hp -= 1; them.sta = Math.min(3, them.sta + 1); line = `${he} takes your blow on the shield and punches back with the rim. You take 1.`; }
        if (theirs === 'feint') { you.hp -= theirFeint; you.sta = Math.max(0, you.sta - 1); line = `You brace for a blow that never comes. The feint slips round your shield for ${theirFeint}, and you lose your wind.`; }
      }

      d.history.push(mine);
      d.log.unshift({ r: d.round, mine, theirs, line });
      d.round++;
      if (them.hp <= 0 || you.hp <= 0) {
        d.over = true;
        // both fall in the same exchange: whoever is left standing taller wins
        d.won = you.hp > 0 ? true : them.hp > 0 ? false : you.hp >= them.hp;
        them.hp = Math.max(0, them.hp); you.hp = Math.max(0, you.hp);
      } else {
        OB.Duel.prepare(d);
      }
    }
  };
})(globalThis.OB = globalThis.OB || {});
