/* Oathbound — Act II: The Holding (opening).
 * The knight becomes a lord. The story now runs alongside the war map: each
 * season draws a story card, and how the year ends depends on the war. */
(function (OB) {
  'use strict';
  const S = OB.S, add = OB.add, flag = OB.flag;

  const TARGET = { halloran: 'Redmoor Tower', thorne: 'Kestrel Keep', corvane: 'Kestrel Keep' };

  S('act2_title', {
    chapter: 'Act II · The Holding',
    art: 'tower',
    checkpoint: true,
    text: s => `ACT II

A knight with a holding is a small lord, and a small lord in a war is a target.

${s.flags.holdingName} is yours: its walls, its granary, its frightened farmers, and the handful of levies who stand to watch you ride in. ${s.flags.edricAlive ? 'Ser Edric rides beside you, stiff in the saddle, surveying the walls like a man pricing a horse.' : 'You ride in alone. Nobody is there to tell you what Edric would have done.'}

From the gatehouse roof you can see half of Hallowmere. To the north are the Highmoors, red with Thorne banners. To the west lie the fens, grey with Corvane herons, and to the south the gold of the Heartvale. Above everything stands the black cone of the Crownfell, where nothing grows and no one goes.

Your charge: take ${TARGET[s.patron]} and hold it before the second winter ends. A tower you can't keep is only a place where your men died.`,
    choices: [{ t: 'Unroll the war map', go: 'campaign_help' }]
  });

  S('campaign_help', {
    chapter: 'Act II · The Holding',
    art: 'map',
    noCount: true,
    text: `How the war works:

Each **season** you have a few **orders**. You can raise levies in a territory you hold (5 silver for 3 troops), fortify its walls (8 silver), march troops between your own lands, or attack a neighbouring enemy.

Moving **your knight** is free once a season. Where your knight stands, your army fights harder, and you may challenge the enemy's champion to single combat before the battle.

Every battle begins with a choice of tactic. **Charge** breaks a flank, **holding the line** breaks a charge, and a **flank** turns a held line.

Land you leave lightly guarded will not stay yours. When you end the season, every rival house moves. Then silver comes in and a story card is drawn. The world doesn't wait for you.`,
    choices: [{ t: 'To war', go: 'campaign' }]
  });

  S('campaign', { chapter: 'Act II · The Holding', type: 'campaign', noCount: true });

  // ------------------------------------------------------------ the end of the year
  const REVEAL = s => {
    const clues = ['noticedOstry', 'ostryRing', 'ostryLetter', 'emberWell', 'clothDyedNew'].filter(k => s.flags[k]).length;
    if (clues >= 3) return `Among the dead commander's things is a sealed letter. The wax is violet, stamped with an owl. The hand is Magister Fenwick Ostry's, and it is addressed to no one. It reads: *The six are already none. When the last oath breaks, the chains break with it. Keep the fires low until the mountain wakes.*

You think of the rhyme. *While the six are one, the Wyrm will sleep.* Somebody poisoned a king to set six houses at each other's throats. They didn't do it for a throne. They did it to wake the thing beneath the Crownfell.`;
    if (clues >= 1) return `Among the dead commander's things is a small violet vial, empty, that smells of hot iron. You've smelled that smell once before, in the great hall at Emberhold, as a king burned. Whatever this war is, it didn't start at the Thorne table.`;
    return `Among the dead commander's things is a letter in a scholar's hand, half burned, full of Ostry court-cipher. You can't read it. You keep it anyway. Something about it makes your skin crawl.`;
  };

  S('act2_victory', {
    chapter: 'Act II · The Holding', art: 'crown',
    ending: 'victory',
    text: s => `${TARGET[s.patron]} falls in the ${OB.Camp.seasonLabel(s.camp).split(',')[0].toLowerCase()}. Your banner goes up over its gate, and the farmers in the fields below look up to see whose it is this time.

${s.patron === 'halloran' ? 'Princess Maud\'s letter arrives within the week. It\'s three lines long, and the last is: *My father would have made you a lord. I intend to do better.*' : s.patron === 'thorne' ? 'Lord Garrick rides down from Thornhold himself to see it. He walks the walls, then grips your shoulder hard enough to bruise. "Daylight," he says. "That\'s how it\'s done."' : 'Isolde writes in her own hand, which she does for no one. *I said we would be the ones still standing. I didn\'t say I\'d expected it to be you holding the door.*'}

${REVEAL(s)}

That night the ground shakes. Just once, like something enormous turning over in its sleep. In the morning, smoke is rising from the summit of the Crownfell for the first time in three hundred years.`,
    onEnter: s => { add('renown', 3); OB.chron(`Took ${TARGET[s.patron]} for ${OB.patronName()}.`); OB.chron('Saw smoke rise from the Crownfell.'); },
    choices: [{ t: 'Close the chronicle\'s first volume', go: 'volume_end' }]
  });

  S('act2_stalemate', {
    chapter: 'Act II · The Holding', art: 'tower',
    ending: 'stalemate',
    text: s => `The second winter closes the roads with snow, and ${TARGET[s.patron]} still flies its old banner. The war has bled every house and decided nothing.

${OB.patronName()} sends word: *Hold what you have. Spring will come.* It isn't a rebuke. It isn't praise either.

${s.flags.ostryRing || s.flags.ostryLetter ? 'You turn the violet owl-seal over in your fingers by the fire and think about who has gained from this war. The answer keeps coming back the same, and it isn\'t any house with an army in the field.' : 'By the fire you think about the burning king, and about who has actually gained from a war that nobody is winning.'}

On the longest night of the year, the ground shakes. In the morning there's smoke over the Crownfell.`,
    onEnter: s => OB.chron(`Held ${s.flags.holdingName} through two winters of war.`),
    choices: [{ t: 'Close the chronicle\'s first volume', go: 'volume_end' }]
  });

  S('act2_fallen', {
    chapter: 'Act II · The Holding', art: 'flame',
    ending: 'fallen',
    text: s => `Your last wall falls in the night. You get out through a sally port with a handful of loyal men and the clothes you're wearing. Behind you, ${s.flags.holdingName} burns.

A knight without land is a sword with a name. You're that again now, the way Edric was. ${s.flags.edricAlive ? 'Edric, limping beside you in the dark, says only: "I\'ve been here. It isn\'t the end. It only feels like it."' : 'You can almost hear Edric: *Unhorsed is not beaten. Get your sword.*'}

From the hills you watch the smoke. Not just from your holding, but from the summit of the Crownfell, for the first time in three hundred years.`,
    onEnter: s => OB.chron(`Lost ${s.flags.holdingName} and fled into the hills.`),
    choices: [
      { t: 'Return to the start of Act II and try again', go: '__checkpoint' },
      { t: 'Close the chronicle\'s first volume', go: 'volume_end' }
    ]
  });

  S('volume_end', { chapter: 'End of Volume I', type: 'end', noCount: true });
})(globalThis.OB = globalThis.OB || {});
