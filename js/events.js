/* Oathbound — story cards for the war seasons.
 * One is drawn at the start of each season after the first. Each choice
 * returns the text shown as its result. Cards can unlock clues that change
 * how the year ends. */
(function (OB) {
  'use strict';
  const add = OB.add, flag = OB.flag;
  const M = OB.MAP;

  const myLands = s => OB.Camp.owned(s.camp, 'player');
  const addTroops = (s, n, where) => {
    const c = s.camp; const id = where || c.knight || myLands(s)[0];
    if (id && c.owner[id] === 'player') { c.troops[id] = Math.max(1, c.troops[id] + n); OB.toast('troops', n); }
  };
  const ostryClue = s => ['noticedOstry', 'ostryRing', 'ostryLetter', 'emberWell', 'clothDyedNew'].filter(k => s.flags[k]).length;

  OB.EVENTS = [
    {
      id: 'refugees', title: 'Smoke on the Road', art: 'road',
      text: s => `Forty people come up the road at dawn: farmers, children, an old priest pushing a handcart. Their village was burned by soldiers in colors nobody could agree on. They ask for shelter behind your walls through the season.`,
      choices: [
        { t: 'Open the gates.', hint: 'Honor +1 · Silver −4 · a few volunteers', req: s => s.gold >= 4,
          fx: s => { add('gold', -4); add('honor', 1); addTroops(s, 2); return 'They fill every barn and stable. By the end of the season six of the young men have asked to carry spears for you.'; } },
        { t: 'Send them on to your liege.', hint: 'Your liege',
          fx: s => { add(OB.patronRel(), 1); return `${OB.patronName()} takes them in, and remembers that you sent them.`; } },
        { t: 'Turn them away. You can\'t feed them.', hint: 'Honor −1',
          fx: s => { add('honor', -1); return 'They go on down the road. The priest looks back once. You don\'t look away, though you want to.'; } }
      ]
    },
    {
      id: 'lanterns', title: 'The Grey Lanterns', art: 'sword',
      text: s => `A sellsword company rides in under a banner of a grey lantern: thirty hard men and women with good horses and bad manners. Their captain, a one-eyed woman named Hesk, offers you a season's service for twelve silver.`,
      choices: [
        { t: 'Pay her price.', hint: 'Silver −12 · Troops +5', req: s => s.gold >= 12,
          fx: s => { add('gold', -12); addTroops(s, 5); return 'Hesk bites the coin, grins, and the Grey Lanterns make camp in your yard.'; } },
        { t: 'Haggle.', hint: 'Wits check', check: { stat: 'wits', dc: 3 }, req: s => s.gold >= 6,
          pass: s => { add('gold', -6); addTroops(s, 5); return '"You\'re a cheap bastard, knight," Hesk says admiringly, and takes six.'; },
          fail: s => { return 'Hesk laughs in your face and rides on to sell her swords to someone who\'ll pay.'; } },
        { t: 'Send them away.', fx: s => 'The Grey Lanterns ride on. You hope they don\'t ride to your enemy.' }
      ]
    },
    {
      id: 'festival', title: 'The Harvest Fire', art: 'fire',
      text: s => `Your steward reminds you that it's the season of the Harvest Fire, when the lord of a holding lights a bonfire and feeds the village. Many lords have skipped it this year. There's a war on.`,
      choices: [
        { t: 'Light the fire and open the larders.', hint: 'Silver −5 · Renown +1 · Troops +1', req: s => s.gold >= 5,
          fx: s => { add('gold', -5); add('renown', 1); addTroops(s, 1); return 'The fire burns all night. They\'re singing a song about you in the village by morning. It\'s terrible, and you love it.'; } },
        { t: 'Not this year.', fx: s => 'The village is quiet that night. Nobody complains, at least not where you can hear it.' }
      ]
    },
    {
      id: 'hedge', title: 'A Knight at the Gate', art: 'shield',
      text: s => `A hedge knight rides up to your gate: young, threadbare, a shield painted over so many times nobody could say what was on it. He kneels in the mud and asks to swear his sword to you.${s.flags.edricAlive ? '\n\nEdric watches from the wall with an expression you can\'t read.' : '\n\nFor a moment you can\'t speak.'}`,
      choices: [
        { t: 'Take his oath.', hint: 'Troops +2 · Honor +1', fx: s => { addTroops(s, 2); add('honor', 1); flag('swornHedge'); return s.flags.edricAlive ? '"Treat him better than I treated you," Edric says later. "You treated me fine," you tell him. "Then treat him the same."' : 'His name is Ser Corin. He sleeps in the stable his first night, because he\'s used to it.'; } },
        { t: 'Give him silver and send him on.', hint: 'Silver −3', req: s => s.gold >= 3, fx: s => { add('gold', -3); return 'He thanks you, and rides on to find someone who needs him.'; } }
      ]
    },
    {
      id: 'well', title: 'The Glowing Well', art: 'flame',
      req: s => !s.flags.emberWell,
      text: s => `A farmer begs an audience. In his village the well has begun to glow at night, a deep forge-orange. A wandering preacher has come to the village saying the old fire is waking and that those who drink will be "kindled."

Three people have drunk. One of them lit a hayrick with a word.`,
      choices: [
        { t: 'Ride out and question the preacher.', hint: 'Wits check · clue', check: { stat: 'wits', dc: 3 },
          pass: s => { flag('emberWell'); add('wits', 1); return 'The preacher breaks under questioning. He was paid in violet-wrapped silver by "a scholar from the east" to spread the word. Before you can learn more, he goes to ash in his chair, from the inside, the way the king did.'; },
          fail: s => { flag('emberWell'); return 'By the time you arrive the preacher is gone. All he left behind is a violet ribbon caught on a nail by the well.'; } },
        { t: 'Seal the well and burn the preacher\'s tent.', hint: 'Renown +1 · Honor −1',
          fx: s => { add('renown', 1); add('honor', -1); return 'The well is filled with stones. The village is afraid of you now, which is a kind of peace.'; } },
        { t: 'Leave it. Stories are cheaper than soldiers.', fx: s => 'You have a war to fight. Later you\'ll remember that you had the chance.' }
      ]
    },
    {
      id: 'assassin', title: 'The Owl in the Dark', art: 'owl',
      req: s => s.camp.season >= 3 && !s.flags.ostryRing,
      text: s => `You wake in the dark because the floorboard by your door has stopped creaking. Someone is standing in your bedchamber, quite still, with something thin and bright in their hand.`,
      choices: [
        { t: 'Fight.', duel: 'assassin',
          win: s => { flag('ostryRing'); add('renown', 1); return 'The assassin dies on your floor. On their finger is a silver ring set with a tiny violet owl. Ostry. You keep the ring.'; },
          lose: s => { s.camp.knightWounded = 2; flag('ostryRing'); return 'The blade opens your side before your guards burst in. The assassin goes out the window and leaves only a ring behind, silver with a violet owl. You won\'t lead from the front for a while.'; } },
        { t: 'Shout for the guard.', hint: 'Guard check', check: { stat: 'guard', dc: 3 },
          pass: s => 'Your guards are fast. The intruder goes out the window and is gone into the night.',
          fail: s => { s.camp.knightWounded = 1; return 'The guards are slow. You take a cut across the arm before the intruder slips away into the dark.'; } }
      ]
    },
    {
      id: 'aid', title: 'A Summons', art: 'bell',
      text: s => `A rider in your liege's colors brings a sealed order. ${OB.patronName()} needs men for the main host and asks you to send three of your levies.`,
      choices: [
        { t: 'Send them.', hint: 'Troops −3 · Renown +1 · your liege', req: s => s.camp.troops[s.camp.knight || myLands(s)[0]] > 4,
          fx: s => { addTroops(s, -3); add('renown', 1); add(OB.patronRel(), 1); return 'Your men march off under your banner, and your liege\'s host is stronger for it.'; } },
        { t: 'Write back that you can\'t spare them.', hint: 'Your liege −1',
          fx: s => { add(OB.patronRel(), -1); return 'Your letter is answered with silence, which is its own kind of answer.'; } }
      ]
    },
    {
      id: 'rats', title: 'Rats in the Granary', art: 'tower',
      text: s => `Your steward brings bad news with a dead rat in a sack. The granary is infested. Half the winter grain will be gone by midseason.`,
      choices: [
        { t: 'Pay a ratcatcher and buy fresh grain.', hint: 'Silver −4', req: s => s.gold >= 4, fx: s => { add('gold', -4); return 'The ratcatcher is a terrifying old woman with nine dogs. The granary is clean within the week.'; } },
        { t: 'Make do.', hint: 'Troops −2', fx: s => { addTroops(s, -2); return 'The levies go hungry, and a few go home.'; } }
      ]
    },
    {
      id: 'merrow', title: 'A Merrow Factor', art: 'cup',
      text: s => `A soft-spoken factor from House Merrow arrives with ledgers instead of soldiers. The Saltreach, he says, will lend any lord fifteen silver against the next harvest. On generous terms.`,
      choices: [
        { t: 'Take the loan.', hint: 'Silver +15 · a debt', fx: s => { add('gold', 15); flag('merrowDebt'); return 'The factor bows, and writes your name in a very large book.'; } },
        { t: 'Decline. Debts outlive wars.', hint: 'Wits', fx: s => 'The factor smiles as if you\'ve said something clever, and moves on to the next lord.' }
      ]
    },
    {
      id: 'omen', title: 'Smoke over the Crownfell', art: 'wyrm',
      req: s => s.camp.season >= 4,
      text: s => `Every soldier in your holding stops to stare at the black mountain at the island's heart. For one hour at noon, a thin thread of smoke rises from its summit and then fades.${s.flags.wyrmRhyme ? '\n\n*While the six are one, the Wyrm will sleep.* The six have not been one for a year.' : ''}`,
      choices: [
        { t: 'Ride to the mountain\'s foot and look.', hint: 'Wits check · lore', check: { stat: 'wits', dc: 2 },
          pass: s => { flag('sawChains'); return 'At the foot of the Crownfell the rock is warm to the touch. In a cleft you find a great iron link as long as a horse, half buried, glowing faintly. One of the chains. It\'s cracked.'; },
          fail: s => 'The mountain\'s foot is just stone and scrub and silence. Your horse refuses to go any closer, and you can\'t blame it.' },
        { t: 'Order the men back to work.', fx: s => 'They go back to work, but they keep looking up all season.' }
      ]
    },
    {
      id: 'bram', title: 'A Flag of Parley', art: 'bramble',
      req: s => s.patron !== 'thorne' && !s.flags.bramMet,
      text: s => `A rider under a white flag waits at the edge of bowshot. When he takes off his helm you know him: Bram Thorne, knighted now and wearing Thorne red.${s.rel.bram >= 2 ? '\n\n"I came to warn you," he says quietly. "My uncle\'s marshals mean to hit your weakest wall before winter. Don\'t ask me why I\'m telling you."' : '\n\n"Fen mud," he calls up. "Come down and fight me. Just us. Let\'s settle the score from Emberhold."'}`,
      choices: s => s.rel.bram >= 2 ? [
        { t: 'Thank him, and ask what he knows of the king\'s death.', fx: s => { flag('bramMet'); flag('clothDyedNew'); add('bram', 1); return '"It wasn\'t us," Bram says. "My uncle\'s a brute, but he\'s not a poisoner. Ask who was serving the king\'s cup that night. It wasn\'t a Thorne." He rides away before you can ask more.'; } }
      ] : [
        { t: 'Ride down and fight him.', duel: 'bram2',
          win: s => { flag('bramMet'); add('renown', 2); add('bram', 1); return 'Bram yields in the mud, laughing through a split lip. "Twice," he says. "Damn you, twice." He rides off with his honor intact and yours a little brighter.'; },
          lose: s => { flag('bramMet'); add('bram', 1); return '"Even," Bram says, helping you up. "One each. We\'ll have to do it again sometime." He sounds pleased.'; } },
        { t: 'Refuse. You have an army to run.', fx: s => { flag('bramMet'); return 'Bram shouts something rude about fen mud and rides away.'; } }
      ]
    },
    // ---- liege-specific cards
    {
      id: 'maud_lord', title: 'The Regent\'s Order', art: 'bell',
      req: s => s.patron === 'halloran',
      text: s => `Princess Maud writes: a Heartvale lord named Osbert Fallow has refused to send his levies. *Bring him to heel,* she writes. *Burn his barns if you must. I'll not have the realm watch me be refused.*`,
      choices: [
        { t: 'Burn his barns.', hint: 'Troops +3 · Honor −2 · Princess Maud +1', fx: s => { addTroops(s, 3); add('honor', -2); add('maud', 1); return 'Fallow sends his levies the next morning, under your eyes, with smoke behind them.'; } },
        { t: 'Go and talk to him.', hint: 'Wits check', check: { stat: 'wits', dc: 3 },
          pass: s => { addTroops(s, 3); add('honor', 1); return 'Fallow is frightened, not disloyal. His sons are in Ostry\'s debt and Ostry told him to keep his men home. He sends them to you instead, and gives you the letter.'; },
          fail: s => { add('maud', -1); return 'Fallow bars his gates. Maud is not pleased with you.'; } }
      ]
    },
    {
      id: 'garrick_village', title: 'Thorne Justice', art: 'bramble',
      req: s => s.patron === 'thorne',
      text: s => `Lord Garrick's marshal brings an order: a fen village sheltered Halloran scouts. *Burn it,* the order reads, *so the next village thinks twice.*${s.flags.knowsEdricPast ? '\n\nYou think of Ashford.' : ''}`,
      choices: [
        { t: 'Obey.', hint: 'Renown +1 · Honor −3 · Lord Garrick +1', fx: s => { add('renown', 1); add('honor', -3); add('garrick', 1); flag('burnedVillage'); return 'The smoke can be seen from Thornhold. Lord Garrick sends you a cask of wine. You don\'t drink it.'; } },
        { t: 'Refuse to his face.', hint: 'Honor +2 · Lord Garrick −1', fx: s => { add('honor', 2); add('garrick', -1); flag('refusedGarrick'); return s.flags.garrickKnows ? 'Garrick reads your letter twice, then laughs. "My blood," he says to his marshal. "Mine, damn it." The village stands.' : 'Garrick roars for an hour, then lets the matter drop. The village stands.'; } }
      ]
    },
    {
      id: 'isolde_letter', title: 'A Letter for Owlspire', art: 'heron',
      req: s => s.patron === 'corvane',
      text: s => `Isolde sends a sealed letter by river-boat. She wants you to carry it to Magister Fenwick Ostry's envoy, who is waiting at the border under a flag of truce. *Deliver it unread,* she writes. *I trust you.*`,
      choices: [
        { t: 'Deliver it unread.', hint: 'Lady Isolde +1', fx: s => { add('isolde', 1); return 'The Ostry envoy takes the letter with ink-stained fingers and smiles too long. You ride home feeling as though you have done something wrong and right at the same time.'; } },
        { t: 'Lift the seal with a hot knife and read it first.', hint: 'Wits check · clue', check: { stat: 'wits', dc: 3 },
          pass: s => { flag('ostryLetter'); return 'Isolde has written: *I know what you did at the feast. I can prove it. Keep your fire away from my fens and I will keep your secret until the war is done.* So Isolde knows who killed the king, and she\'s bargaining with it.'; },
          fail: s => { flag('ostryLetter'); add('isolde', -1); return 'The seal cracks in half. You read the letter anyway. It mentions "the feast" and "proof", and then you have to explain the broken seal. Isolde\'s reply is very cold.'; } }
      ]
    }
  ];

  OB.drawEvent = function (s) {
    const c = s.camp;
    const pool = OB.EVENTS.filter(e => !c.eventsSeen.includes(e.id) && (!e.req || e.req(s)));
    if (!pool.length) return null;
    const personal = pool.filter(e => ['maud_lord', 'garrick_village', 'isolde_letter', 'assassin', 'well', 'bram', 'omen'].includes(e.id));
    const e = personal.length && Math.random() < 0.55 ? OB.pick(personal) : OB.pick(pool);
    c.eventsSeen.push(e.id);
    if (!OB.meta.seen['event:' + e.id]) OB.meta.seen['event:' + e.id] = true;
    return e.id;
  };

  OB.eventById = id => OB.EVENTS.find(e => e.id === id);
  OB.eventChoices = (e, s) => (typeof e.choices === 'function' ? e.choices(s) : e.choices).map((c, i) => Object.assign({ idx: i }, c));
  OB.ostryClues = ostryClue;
})(globalThis.OB = globalThis.OB || {});
