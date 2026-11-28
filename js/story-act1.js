/* Oathbound — Act I: The Squire.
 * From a nobody in Brackwater to a knight sworn to one of three houses.
 * Every choice that matters writes a line in the chronicle (log) and sets
 * flags that later acts read. */
(function (OB) {
  'use strict';
  const S = OB.S, add = OB.add, flag = OB.flag, has = OB.has;

  const ORIGIN_LINE = {
    forge: 'You smell of coal smoke. You always will.',
    abbey: 'The grey sisters taught you letters and patience. You have more of the first.',
    bastard: 'You have the Thorne red in your hair. Nobody in Brackwater says so to your face.'
  };

  // ------------------------------------------------------------ Prologue
  S('prologue', {
    chapter: 'Prologue',
    art: 'wyrm',
    text: s => `Three hundred years ago the Hollow Wyrm was chained beneath the Crownfell, and six great houses divided the isle of Hallowmere between them. They called the division peace.

The peace is ending. Nobody in the fen village of Brackwater knows it yet.

You are seventeen. You own a pair of boots, a knife, and a name no one important has ever spoken aloud. By the end of this chronicle, every house on the island will know it.`,
    choices: [{ t: 'Open the chronicle', go: 'origin' }]
  });

  S('origin', {
    chapter: 'Prologue',
    art: 'quill',
    text: `Every chronicle begins with a question the scribe must answer honestly.

Who were you, before the road found you?`,
    choices: [
      { t: 'A smith\'s child, raised beside the Brackwater forge.', hint: 'Might +2 · Guard +1',
        fx: s => { s.origin = 'forge'; add('might', 2); add('guard', 1); }, log: 'Born to the forge at Brackwater.', go: 'naming' },
      { t: 'A foundling, raised by the grey sisters of the fen abbey.', hint: 'Wits +2 · Guard +1',
        fx: s => { s.origin = 'abbey'; add('wits', 2); add('guard', 1); }, log: 'Raised by the grey sisters of the fen abbey.', go: 'naming' },
      { t: 'The unclaimed bastard of Lord Garrick Thorne.', hint: 'Horsemanship +2 · Might +1 · a secret',
        fx: s => { s.origin = 'bastard'; add('horse', 2); add('might', 1); add('renown', 1); }, log: 'Born the unclaimed child of Lord Garrick Thorne.', go: 'naming' }
    ]
  });

  S('naming', {
    chapter: 'Prologue',
    type: 'name',
    art: 'quill',
    text: s => `${ORIGIN_LINE[s.origin]}

What name will the chronicle carry?`,
    go: 'edric1'
  });

  // ------------------------------------------------------------ Chapter I
  S('edric1', {
    chapter: 'I · The Hedge Knight',
    art: 'shield',
    text: s => `The knight who rides into Brackwater on a grey mare is older than any knight in the songs. His mail is patched with boiled leather. His shield has been painted over so many times you can't tell what the sigil used to be. He pays for his ale in copper.

His name is Ser Edric Vane, and by supper the whole village knows he is looking for a squire. By moonrise three boys have tried for the place. All three went home with bruises.

You find him in the stable, brushing down the mare. He doesn't turn around.

"Well?" he says. "Convince me."`,
    choices: [
      { t: 'Heave his armor chest onto the cart. One-handed.', check: { stat: 'might', dc: 2 },
        pass: s => { add('edric', 1); flag('edricHow', 'might'); }, fail: s => flag('edricHow', 'mightFail'),
        go: 'edric2' },
      { t: 'Tell him his mare is favouring her left fore, and why.', check: { stat: 'wits', dc: 2 },
        pass: s => { add('edric', 1); flag('edricHow', 'wits'); }, fail: s => flag('edricHow', 'witsFail'),
        go: 'edric2' },
      { t: 'Tell him the truth: you will work for nothing but the chance.', hint: 'Honor +1',
        fx: s => { add('honor', 1); add('edric', 1); flag('edricHow', 'honest'); }, go: 'edric2' }
    ]
  });

  S('edric2', {
    chapter: 'I · The Hedge Knight',
    art: 'shield',
    text: s => {
      const how = {
        might: 'The chest lands on the cart with a crack that startles the mare. Edric looks at it, then at you, for a long moment. "Strong," he says. "Good. Strength is the easy part to teach."',
        mightFail: 'The chest slips. Edric catches it before it takes your foot off. "Strong enough to try, and fool enough to try it one-handed," he says. "That\'s most of knighthood. You\'ll do."',
        wits: 'He lifts the hoof, finds the stone you knew would be there, and pries it free. "Most boys look at the knight," he says. "You looked at the horse. That\'s rarer."',
        witsFail: 'He lifts the hoof. Nothing there. He checks the other one anyway. "Wrong leg," he says, "but you looked. Most boys only look at the knight."',
        honest: 'He laughs, short and surprised, the first laugh you\'ve heard from him. "Nothing is what I can afford," he says. "Nobody\'s ever offered it so politely."'
      }[s.flags.edricHow];
      return `${how}

"We ride at dawn. In spring there's a tourney at Emberhold, the Ember Tourney, the king's own. There's a purse for the squires' lists. If you're any good by then, you'll win it, and I'll eat something other than oat porridge."

You don't sleep that night. In the morning Brackwater gets smaller behind you until it disappears into the reeds.`;
    },
    choices: [{ t: 'Ride with Ser Edric', log: 'Took service as squire to Ser Edric Vane, a hedge knight.', go: 'train1' }]
  });

  // ------------------------------------------------------------ Chapter II
  const FOCUS = [
    { k: 'blade', t: 'The blade: cut, thrust, and never stop moving.', hint: 'Might +1', stat: 'might', line: 'drilled with the blade until your palms bled' },
    { k: 'shield', t: 'The shield: the man who lives is the man who wins.', hint: 'Guard +1', stat: 'guard', line: 'took a thousand blows on the shield' },
    { k: 'saddle', t: 'The saddle: a knight is half horse.', hint: 'Horsemanship +1', stat: 'horse', line: 'rode until the mare knew you better than Edric' },
    { k: 'letters', t: 'Letters and lineages: know who you are bowing to.', hint: 'Wits +1', stat: 'wits', line: 'learned every house\'s lineage by firelight' }
  ];

  function focusChoices(next) {
    return s => FOCUS.filter(f => !s.flags['focus_' + f.k]).map(f => ({
      k: f.k, t: f.t, hint: f.hint,
      fx: () => { add(f.stat, 1); flag('focus_' + f.k); s.flags.lastFocus = f.line; },
      go: next
    }));
  }

  S('train1', {
    chapter: 'II · Steel and Straw',
    art: 'sword',
    text: `The winter is long and wet. Edric takes service where he can find it: guarding a salt merchant, collecting a debt for a minor lord, standing behind a hedge-lord's chair at a wedding where nobody speaks to him.

In between, he teaches you. He's a hard teacher and a fair one, and he never praises anything twice.

"Pick one thing to be good at first," he says. "A squire who tries to learn everything at once learns nothing."`,
    choices: focusChoices('train2')
  });

  S('train2', {
    chapter: 'II · Steel and Straw',
    art: 'sword',
    text: s => `By midwinter you've ${s.flags.lastFocus}. Edric grunts, which you have learned is approval.

"Now the second thing," he says.`,
    choices: focusChoices('spar')
  });

  S('spar', {
    chapter: 'II · Steel and Straw',
    art: 'sword',
    text: s => `On the first dry morning of the thaw, Edric tosses you a blunted practice sword and takes up his own.

"Words are wind," he says. "Show me what you've learned. And watch my feet. A man's feet tell you what his blade is about to do, if you have the wits to read them."`,
    choices: [{ t: 'Raise your blade', go: 'spar_duel' }]
  });

  S('spar_duel', {
    chapter: 'II · Steel and Straw',
    type: 'duel', foe: 'edric', tutorial: true,
    win: 'spar_after', lose: 'spar_after'
  });

  S('spar_after', {
    chapter: 'II · Steel and Straw',
    art: 'fire',
    text: s => `${s.last && s.last.won
      ? 'Edric picks himself up out of the mud and stares at you. Then he laughs until he has to sit down. "Seven years," he says. "Seven years since anyone put me on my back. Don\'t let it go to your head."'
      : 'You end up on your back in the mud with a blunted point resting on your collar. "Better," Edric says, offering you a hand. "You lasted longer than I did, my first time."'}

That night you camp in the lee of a ruined watchtower. Edric is in a talking mood, which happens about once a season.`,
    onEnter: s => { if (s.last && s.last.won) { add('edric', 1); add('renown', 1); } },
    choices: [
      { t: 'Ask him what used to be painted on his shield.', show: s => !s.flags.askedShield, fx: s => flag('askedShield'), go: 'edric_past' },
      { t: 'Ask him whether the Hollow Wyrm was real.', show: s => !s.flags.askedWyrm, fx: s => flag('askedWyrm'), go: 'wyrm_lore' },
      { t: 'Sleep. Emberhold is ten days\' ride.', go: 'road1' }
    ]
  });

  S('edric_past', {
    chapter: 'II · Steel and Straw',
    art: 'shield',
    text: `Edric is quiet a long time. Then he scrapes at the edge of his shield with his thumbnail until a fleck of old gold paint shows under the brown.

"A bell," he says. "Gold on red. I was Ember Guard once. The king's own sworn shield."

"Twelve years ago the king sent us to a village called Ashford. Somebody there had been practicing embercraft, the old fire-craft, the kind you get from the Wyrm's blood. The order was to burn the whole village. Every house, so nothing could hide."

He puts another stick on the fire.

"I wouldn't do it. So the king took my bell, and Ashford burned anyway. I've been a hedge knight since. Now you know why nobody at court speaks to me."`,
    onEnter: s => { flag('knowsEdricPast'); add('edric', 1); },
    choices: [
      { t: 'Ask him whether he regrets it.', go: 'edric_past2' },
      { t: 'Say nothing. Sit with him.', fx: s => add('edric', 1), go: 'spar_after_more' }
    ]
  });

  S('edric_past2', {
    chapter: 'II · Steel and Straw',
    art: 'shield',
    text: `"Refusing? Never," he says. "Failing to stop it? Every day."

"Remember this, squire. A vow is easy on a feast day. You find out what it's worth when your lord gives you an order you can't stomach."`,
    onEnter: s => flag('edricLesson'),
    choices: [{ t: 'Remember it', go: 'spar_after_more' }]
  });

  S('wyrm_lore', {
    chapter: 'II · Steel and Straw',
    art: 'wyrm',
    text: s => `"Real as you," Edric says. "Or so the Ostry scholars swear. A great worm of fire that came out of the sea and made this island its nest. The first kings bled it and bound it beneath the Crownfell with chains of iron and oath."

"Its blood is where embercraft comes from. Fire that obeys a word. The houses banned it three hundred years ago, because every man who ever used it went mad or went to ash."
${s.origin === 'abbey' ? `
You remember something the grey sisters taught you, the old rhyme they made the children chant at vespers: *While the six are one, the Wyrm will sleep. When the six are none, the Wyrm will keep.* Keep what, you always wondered.

"The sisters say the binding holds while the houses keep faith with each other," you tell him.

Edric looks at you strangely. "Then we'd best hope the houses keep faith," he says.` : `
"They say it sleeps as long as the six houses keep faith with each other," he adds. "Which is a comfort, if you've never met the six houses."`}`,
    onEnter: s => { flag('wyrmLore'); if (s.origin === 'abbey') flag('wyrmRhyme'); },
    choices: [{ t: 'Watch the fire burn down', go: 'spar_after_more' }]
  });

  S('spar_after_more', {
    chapter: 'II · Steel and Straw',
    art: 'fire',
    noCount: true,
    text: 'The fire burns low. An owl calls somewhere in the ruin above you.',
    choices: [
      { t: 'Ask him what used to be painted on his shield.', show: s => !s.flags.askedShield, fx: s => flag('askedShield'), go: 'edric_past' },
      { t: 'Ask him whether the Hollow Wyrm was real.', show: s => !s.flags.askedWyrm, fx: s => flag('askedWyrm'), go: 'wyrm_lore' },
      { t: 'Sleep. Emberhold is ten days\' ride.', go: 'road1' }
    ]
  });

  // ------------------------------------------------------------ Chapter III
  S('road1', {
    chapter: 'III · The King\'s Road',
    art: 'road',
    text: `Spring comes in green and all at once. Three days out from Emberhold, where the King's Road bends through Ashwood, you hear a woman scream.

Around the bend a carriage lies on its side in the ditch. The banner on it is a black heron on grey: House Corvane, the marsh lords of the Fenmarch. Six men in mismatched mail are hauling a guard off the driver's bench. Two more guards are already dead in the road.

Edric's sword is out before you've finished counting.

"Six," he says. "Squire—"`,
    choices: [
      { t: 'Charge in at Edric\'s side.', log: 'Charged the brigands on the King\'s Road beside Ser Edric.', go: 'road_duel' },
      { t: 'Slip through the trees and take them from behind.', check: { stat: 'wits', dc: 3 },
        log: 'Flanked the brigands on the King\'s Road.',
        onPass: 'road_flank', onFail: 'road_flank_fail' },
      { t: 'Ride back for the guards at the waystation.', hint: 'Honor −1',
        fx: s => { add('honor', -1); add('edric', -1); flag('edricWounded'); flag('ranFromRoad'); },
        log: 'Rode for help on the King\'s Road, and left Ser Edric to fight alone.',
        go: 'road_run' }
    ]
  });

  S('road_duel', {
    chapter: 'III · The King\'s Road',
    type: 'duel', foe: 'brigand',
    win: 'road_won', lose: 'road_lost'
  });

  S('road_flank', {
    chapter: 'III · The King\'s Road',
    art: 'road',
    text: `You go through the ash trees low and quiet, the way you used to stalk herons in the reeds as a child. Edric draws them toward him with a bellow. When the last of them turns his back on you, you're already there.

Two go down before they understand they've been flanked. The rest run for the woods, and their captain runs fastest.`,
    onEnter: s => { add('renown', 1); add('edric', 1); },
    choices: [{ t: 'See to the carriage', go: 'road_isolde' }]
  });

  S('road_flank_fail', {
    chapter: 'III · The King\'s Road',
    art: 'road',
    text: `A branch cracks under your boot. The brigand captain spins round, a broad man with a notched axe and a grin full of gaps.

"Here's a little one," he says, and comes at you.`,
    choices: [{ t: 'Fight', go: 'road_duel' }]
  });

  S('road_won', {
    chapter: 'III · The King\'s Road',
    art: 'road',
    text: `The captain goes down hard and stays down. When the others see it they break and scatter into Ashwood. Edric, breathing hard, wipes his blade on a dead man's cloak.

"Not bad," he says. "Keep that up and you'll be unbearable."`,
    onEnter: s => { add('renown', 1); add('edric', 1); },
    choices: [{ t: 'See to the carriage', go: 'road_isolde' }]
  });

  S('road_lost', {
    chapter: 'III · The King\'s Road',
    art: 'road',
    text: `The axe-haft catches your temple and the world tips sideways. You come round in the ditch with Edric standing over you. Three dead brigands lie around him and he's bleeding from a cut along his jaw.

"The rest ran," he says. "You held their captain long enough for me to finish the others. That counts. Get up."`,
    onEnter: s => add('edric', 1),
    choices: [{ t: 'See to the carriage', go: 'road_isolde' }]
  });

  S('road_run', {
    chapter: 'III · The King\'s Road',
    art: 'road',
    text: `You ride harder than you've ever ridden. By the time you bring back the four waystation guards it's over. The brigands are gone, and Edric is sitting against the carriage wheel with his hand pressed to a deep wound in his side.

He doesn't say anything. He doesn't have to.

"Six against one," a guard says, looking at the bodies. "The old man killed four of them."

Edric will heal, mostly. He'll ride stiffly for the rest of his life.`,
    choices: [{ t: 'See to the carriage', go: 'road_isolde' }]
  });

  S('road_isolde', {
    chapter: 'III · The King\'s Road',
    art: 'heron',
    text: s => `The woman who climbs out of the overturned carriage is perhaps twenty. She's in grey riding silk, and she has a small knife in her fist with blood on the blade. She looks at the bodies before she looks at you.

"Isolde Corvane," she says. "Of Heronmere. I'd curtsey, but I've just stabbed a man and my knees are telling me to sit down."

While Edric sees to her surviving guard, you search the dead brigand captain. Under his brigandine he wears a strip of cloth knotted around his arm, dyed a deep bramble red.

Thorne red. The color of the Highmoor lords.`,
    choices: [
      { t: 'Show the cloth to Lady Isolde.', fx: s => { add('isolde', 1); flag('isoldeSawCloth'); }, go: 'road_isolde2' },
      { t: 'Pocket it quietly. Evidence is worth more unseen.', hint: 'Wits', fx: s => flag('hasCloth'), log: 'Kept a strip of Thorne-red cloth taken from a brigand\'s arm.', go: 'road_reward' },
      { t: 'Leave it. The quarrels of great houses are no squire\'s business.', go: 'road_reward' }
    ]
  });

  S('road_isolde2', {
    chapter: 'III · The King\'s Road',
    art: 'heron',
    text: `Isolde turns the cloth over in her fingers. On the inside, where nobody would see it, the dye is patchy and new.

"Thorne red," she says. "Or someone who wants it to look that way, and dyed it last week. Lord Garrick's men wear their colors on their shields, where you can see them coming. That's what I find most irritating about him."

She tucks it into her sleeve. "Someone wanted a Corvane dead on the King's Road with a Thorne cloth beside her. I'd like to know who."`,
    onEnter: s => flag('clothDyedNew'),
    choices: [{ t: 'Help her mount', go: 'road_reward' }]
  });

  S('road_reward', {
    chapter: 'III · The King\'s Road',
    art: 'heron',
    text: s => `Lady Isolde rides the rest of the way to Emberhold on your mare, and you walk at her stirrup. At the city gate she stops.

"I pay my debts," she says. "I can give you a purse, which you look like you need. Or I can give you this." She unpins a brooch from her collar, a heron feather in silver. "Show it at any Corvane door and you'll be let in. A purse runs out. A favor keeps."`,
    choices: [
      { t: 'Take the purse.', hint: 'Silver +12', fx: s => add('gold', 12), log: 'Accepted a purse from Lady Isolde Corvane.', go: 'tourney1' },
      { t: 'Take the heron brooch.', hint: 'Lady Isolde\'s favor', fx: s => { add('isolde', 1); flag('isoldeToken'); }, log: 'Accepted the heron brooch of Lady Isolde Corvane.', go: 'tourney1' },
      { t: 'Refuse both. A knight doesn\'t take payment for doing what\'s right.', hint: 'Honor +1',
        fx: s => { add('honor', 1); add('isolde', 1); add('edric', 1); }, log: 'Refused any reward for saving Lady Isolde Corvane.', go: 'tourney1_refused' }
    ]
  });

  S('tourney1_refused', {
    chapter: 'III · The King\'s Road',
    art: 'heron',
    noCount: true,
    text: `Isolde studies you as if you were a lineage she hadn't heard of.

"Then I owe you," she says, "and I hate owing people. You've made yourself memorable, squire."

Behind you, Edric is trying very hard not to smile.`,
    choices: [{ t: 'Enter Emberhold', go: 'tourney1' }]
  });

  // ------------------------------------------------------------ Chapter IV
  const WARES = [
    { k: 'lance', t: 'An ash lance with a true grain', cost: 8, hint: 'Horsemanship +1', stat: 'horse' },
    { k: 'whet', t: 'A whetstone, and an hour\'s lesson from a sellsword', cost: 6, hint: 'Might +1', stat: 'might' },
    { k: 'brig', t: 'A riveted brigandine, only slightly bloodstained', cost: 9, hint: 'Guard +1', stat: 'guard' },
    { k: 'book', t: 'A battered chronicle of the Wyrm Wars', cost: 5, hint: 'Wits +1 · lore', stat: 'wits' }
  ];

  S('tourney1', {
    chapter: 'IV · The Ember Tourney',
    art: 'bell',
    text: s => `Emberhold is the biggest place you've ever seen. Every roof is red tile, and the great bell-tower of House Halloran rings the hours over all of it. Atop the hill stands the keep where the Ember Throne sits. It's a chair of black iron, said to be forged from the Wyrm's own chains.

The tourney field is ringed with pavilions, one for every house: Halloran gold, Corvane grey, Thorne red, Merrow silver, Ostry violet, Dunmore iron. Edric registers you for the squires' lists, then hands you what little silver he has.

"Spend it on something that keeps you alive," he says.

The market under the walls is full of things that might.`,
    choices: s => [
      ...WARES.filter(w => !s.flags['bought_' + w.k]).map(w => ({
        k: w.k, t: w.t, hint: `${w.cost} silver · ${w.hint}`, cost: w.cost,
        disabled: s.gold < w.cost ? 'Not enough silver' : null,
        fx: () => { add(w.stat, 1); flag('bought_' + w.k); if (w.k === 'book') flag('hasBook'); },
        go: 'tourney1'
      })),
      { k: 'done', t: 'Go to the lists.', go: 'tourney2' }
    ]
  });

  S('tourney2', {
    chapter: 'IV · The Ember Tourney',
    art: 'bell',
    text: s => `At the squires' lists a young man in gold velvet is handing out ribbons to whoever asks. It's Prince Aurel Halloran, the king's heir, and he's drunk, generous, and delighted with everything. Behind him, under the royal canopy, his elder sister Princess Maud sits reading a ledger and not delighted with anything.

A tall squire in Thorne red shoulders past you on the way to the lists. That's Bram Thorne, Lord Garrick's nephew, and the favorite to win.${s.origin === 'bastard'
      ? ` He stops dead when he sees your face.

"Seven hells," Bram says. "You've got my uncle's jaw."`
      : ` He looks you up and down. "Fen mud on your boots," he says. "They let anyone in this year."`}`,
    choices: [
      { t: 'Bow to Prince Aurel and accept his ribbon.', fx: s => add('aurel', 1), go: 'tourney2_aurel' },
      { t: 'Ask Princess Maud what she\'s reading.', fx: s => add('maud', 1), go: 'tourney2_maud' },
      { t: 'Answer Bram.', go: 'tourney2_bram' }
    ]
  });

  S('tourney2_aurel', {
    chapter: 'IV · The Ember Tourney', art: 'bell',
    text: `"A fen squire!" Prince Aurel pins a gold ribbon to your shoulder. "Wonderful. Win, and I'll drink to you. Lose, and I'll drink to you anyway. I'm going to drink regardless, you understand. Nothing personal."

He means it kindly. You find you like him, and you wonder whether anyone has ever told him no.`,
    choices: [{ t: 'To the lists', go: 'joust' }]
  });

  S('tourney2_maud', {
    chapter: 'IV · The Ember Tourney', art: 'bell',
    text: `Maud doesn't look up. "Grain tallies from the Heartvale," she says. "We're short a fifth on last year. Merrow's ships want twice the price to bring it in. Ostry has offered a loan, which they've never once done in a century."

Then she does look up, and her eyes are sharper than her brother's will ever be. "The realm starves on paper first, squire. Then in the streets. Then everyone acts surprised. Go and win your tourney."`,
    onEnter: s => flag('maudGrain'),
    choices: [{ t: 'To the lists', go: 'joust' }]
  });

  S('tourney2_bram', {
    chapter: 'IV · The Ember Tourney', art: 'bramble',
    text: s => `You could laugh it off, or you could rise to it.`,
    choices: [
      { t: '"Then the mud will be the last thing you see on your way down."', fx: s => { add('bram', -1); add('renown', 1); flag('bramRival'); }, go: 'tourney2_bram2' },
      { t: '"Good luck in the lists, Thorne." Offer your hand.', fx: s => { add('bram', 1); add('honor', 1); }, go: 'tourney2_bram2' }
    ]
  });

  S('tourney2_bram2', {
    chapter: 'IV · The Ember Tourney', art: 'bramble', noCount: true,
    text: s => s.flags.bramRival
      ? `Bram grins like a wolf. "Oh, I like you," he says. "I'll enjoy this." The squires nearby start taking bets.`
      : `Bram blinks, then takes your hand in a grip like a vice. "Huh," he says. "Manners. Good luck yourself, fen squire. You'll need it."`,
    choices: [{ t: 'To the lists', go: 'joust' }]
  });

  S('joust', {
    chapter: 'IV · The Ember Tourney',
    type: 'joust', foe: 'rennick',
    win: 'joust_won', lose: 'joust_lost'
  });

  S('joust_won', {
    chapter: 'IV · The Ember Tourney', art: 'lance',
    text: `Rennick Dunmore goes over his horse's tail with a clatter of iron, and the crowd roars. You hear your own name shouted from the stands by people who didn't know it an hour ago.

Prince Aurel waves a wine cup at you from the royal box. Edric nods once, which from him is a parade.

The squires' melee is next. There's one name left on the board opposite yours: Bram Thorne.`,
    onEnter: s => { add('renown', 2); s.flags.joustWon = true; },
    choices: [{ t: 'Take up your sword', go: 'melee_intro' }]
  });

  S('joust_lost', {
    chapter: 'IV · The Ember Tourney', art: 'lance',
    text: `The ground hits you like a wall. When the stars clear, Rennick Dunmore is circling the lists with his visor up, and the crowd is cheering someone else's name.

Edric hauls you up by the collar. "Unhorsed is not beaten," he says. "The melee counts double. Get your sword."

There's one name on the board opposite yours: Bram Thorne.`,
    choices: [{ t: 'Take up your sword', go: 'melee_intro' }]
  });

  S('melee_intro', {
    chapter: 'IV · The Ember Tourney', art: 'bramble',
    text: s => `Bram Thorne is the best squire on the island. Everyone says so, including Bram. He's already won four bouts today without breaking a sweat.

${s.flags.bramRival ? '"Fen mud," he says as you step onto the sand, and grins.' : '"No hard feelings, fen squire," he says as you step onto the sand.'}

${s.origin === 'bastard' ? 'In the Thorne pavilion a big grey-bearded man has risen to his feet to watch. Lord Garrick Thorne is staring at you, not at his nephew.' : 'In the Thorne pavilion Lord Garrick Thorne leans forward to watch his nephew finish the day.'}`,
    choices: [{ t: 'Fight Bram Thorne', go: 'melee' }]
  });

  S('melee', {
    chapter: 'IV · The Ember Tourney',
    type: 'duel', foe: 'bram',
    win: 'tourney_victor', lose: 'tourney_defeat'
  });

  S('tourney_victor', {
    chapter: 'IV · The Ember Tourney', art: 'crown',
    text: s => `Bram yields with your blunted point at his throat. For a heartbeat the whole field is silent. Then it isn't.

Prince Aurel himself comes down to the sand to hand you the squires' purse. He pumps your hand. "Magnificent! Ask a boon. Anything within reason, and a few things outside it."`,
    onEnter: s => { add('renown', 3); add('gold', 10); flag('tourneyChampion'); OB.chron('Won the squires\' melee at the Ember Tourney, defeating Bram Thorne.'); },
    choices: [
      { t: '"A seat at the high table tonight for Ser Edric Vane."', hint: 'Edric', fx: s => { add('edric', 2); flag('edricHonored'); }, go: 'victor_edric' },
      { t: '"Your purse is plenty, Highness. Perhaps a second one?"', hint: 'Silver +15', fx: s => { add('gold', 15); add('aurel', 1); }, go: 'feast1' },
      { t: '"Give Bram Thorne a place in your household. He fought better than the score says."', hint: 'Bram · Honor', fx: s => { add('bram', 2); add('honor', 1); flag('bramOwes'); }, go: 'victor_bram' }
    ]
  });

  S('victor_edric', {
    chapter: 'IV · The Ember Tourney', art: 'crown',
    text: `Prince Aurel's smile falters, just for a moment, when he hears the name. Somewhere behind him a courtier murmurs *Ashford*.

Then the prince shrugs. "Done! My father will hate it. That's half the fun."

Edric doesn't say a word when you tell him. He goes very still, then turns away to see to the horses. He's gone a long time.`,
    choices: [{ t: 'Dress for the feast', go: 'feast1' }]
  });

  S('victor_bram', {
    chapter: 'IV · The Ember Tourney', art: 'bramble',
    text: `Bram stares at you as though you'd sprouted wings. Then he barks a laugh. "A place with the Hallorans? My uncle will have kittens."

He sobers. "But I'll remember it, fen squire. Thornes don't forget a debt, either way."`,
    choices: [{ t: 'Dress for the feast', go: 'feast1' }]
  });

  S('tourney_defeat', {
    chapter: 'IV · The Ember Tourney', art: 'bramble',
    text: s => `Bram's blade turns yours, and then you're on your knees with the taste of sand in your mouth. The marshal calls it.

Bram pulls off his helm, sweat-soaked and grinning, and offers you his hand.`,
    choices: [
      { t: 'Take it.', fx: s => { add('bram', 1); add('honor', 1); }, go: 'defeat_take' },
      { t: 'Get up on your own.', fx: s => { add('bram', -1); flag('bramRival'); }, go: 'defeat_refuse' }
    ]
  });

  S('defeat_take', {
    chapter: 'IV · The Ember Tourney', art: 'bramble', noCount: true,
    text: `"Best bout I've had all year," Bram says, hauling you up. He means it. "Come find me at the feast. I'll pour you something better than you deserve."`,
    choices: [{ t: 'Dress for the feast', go: 'feast1' }]
  });

  S('defeat_refuse', {
    chapter: 'IV · The Ember Tourney', art: 'bramble', noCount: true,
    text: `Bram lets his hand fall. "Suit yourself," he says. "Next time, fen squire." He doesn't say it like a threat. More like a promise he's looking forward to.`,
    choices: [{ t: 'Dress for the feast', go: 'feast1' }]
  });

  // ------------------------------------------------------------ Chapter V
  S('feast1', {
    chapter: 'V · The Feast of Embers',
    art: 'cup',
    text: s => `The great hall of Emberhold is lit by a thousand candles and a hearth big enough to stable a horse in. King Osric Halloran sits on the Ember Throne. He's old, thin as a heron, and his hands shake.

All six houses are here. Lord Garrick Thorne is loud at one table. Lady Isolde sits with her ailing father at another. Countess Sabeth Merrow wears more silver than the royal treasury holds. Magister Fenwick Ostry, the scholar-lord of the Ashcliffs, is soft-spoken in violet. Lord Dunmore of the Iron Key says nothing to anyone.

${s.flags.edricHonored ? 'Edric sits at the high table, stiff as a lance, in a borrowed doublet. Half the hall is pretending not to stare at him.' : 'Edric stands with the other hedge knights by the door, where nobody has to look at him.'}

Squires serve at the feast. The steward tells you to pick a table and keep the cups full.`,
    choices: [
      { t: 'Pour for the Thorne table.', go: 'feast_thorne' },
      { t: 'Pour for the Corvane table.', go: 'feast_corvane' },
      { t: 'Pour for the royal dais.', go: 'feast_royal' }
    ]
  });

  S('feast_thorne', {
    chapter: 'V · The Feast of Embers', art: 'bramble',
    text: s => s.origin === 'bastard'
      ? `Lord Garrick Thorne holds out his cup without looking at you. Then he does look at you, and the cup stops in the air.

"Your mother," he says quietly, under the noise of the hall. "Was her name Ailsa? Of Brackwater?"

You nod. You can't do anything else.

He's quiet a long moment. "I was a younger man and a worse one," he says. "I'd have come back for her. My father had other plans." He drinks. "We'll talk after this. You and I. I owe you more than one conversation."

Then he turns away, loud again, and roars at a joke he didn't hear.`
      : `Lord Garrick Thorne is a big man with a big laugh, and he drinks like the Highmoors are on fire. "The fen squire," he says when he sees you. "You gave my nephew a lesson. Good. Bram needs those."

He leans in, wine-sour. "They'll tell you Thornes are brutes, squire. Maybe so. But when a Thorne wants a man dead, he tells him so to his face, and then he does it in daylight. Remember that."`,
    onEnter: s => { add('garrick', 1); if (s.origin === 'bastard') flag('garrickKnows'); },
    choices: [{ t: 'The king rises to speak', go: 'feast_poison' }]
  });

  S('feast_corvane', {
    chapter: 'V · The Feast of Embers', art: 'heron',
    text: s => `${s.flags.isoldeToken ? 'Lady Isolde sees the heron brooch on your collar and smiles behind her cup.' : 'Lady Isolde recognizes you at once.'} "My rescuer," she says. "Sit, pour, and look as if you're doing neither. I want you to watch something for me."

She nods toward the Ostry table. "Magister Fenwick. He's lifted his cup to every toast tonight and never once drunk from it. And his cupbearer has just gone up to the dais with a fresh flagon. Ostry cupbearers don't serve the king."
${s.flags.isoldeSawCloth || s.flags.hasCloth ? `
"And your Thorne-red brigands on the King's Road," she adds softly. "That's two odd things in one week. I don't like two odd things."` : ''}`,
    onEnter: s => { add('isolde', 1); flag('noticedOstry'); },
    choices: [{ t: 'The king rises to speak', go: 'feast_poison' }]
  });

  S('feast_royal', {
    chapter: 'V · The Feast of Embers', art: 'bell',
    text: s => `The royal dais is a sea of gold plate. Prince Aurel waves you over for more wine, then more again. Princess Maud covers her own cup with her hand.

"Watch the cupbearers," she says to you, very low, without moving her lips. "Not mine. That one." A thin man in violet has just set a fresh flagon at her father's elbow. "Ostry livery. Ostry doesn't serve this table. Why is Ostry serving this table?"

Before you can answer, the king's steward strikes the floor three times with his staff.`,
    onEnter: s => { add('maud', 1); flag('noticedOstry'); },
    choices: [{ t: 'The king rises to speak', go: 'feast_poison' }]
  });

  S('feast_poison', {
    chapter: 'V · The Feast of Embers',
    art: 'flame',
    text: s => `King Osric rises, trembling, and lifts his cup.

"To the houses of Hallowmere," he says. "Six and one."${s.flags.tourneyChampion ? ` He nods at you. "And to the fen squire who humbled the Highmoors today."` : ''}

He drinks.

For a moment nothing happens. Then light shows under his skin, threads of orange fire, like a forge seen through paper. The king opens his mouth and smoke comes out of it. He burns from the inside, standing on the dais in front of every great house in the realm, and doesn't make a sound.

Then the screaming starts.

"Thorne!" Princess Maud is on her feet with her father's ashes on her sleeves. "That cup came from the Thorne table! Seize him!"

The Ember Guard draw steel and go for Lord Garrick. Thorne men overturn tables. The great doors are barred from outside. In the chaos you see Lady Isolde slip behind a tapestry that shouldn't have a door behind it. Prince Aurel stands frozen, staring at the empty throne.

Edric is at your shoulder, sword drawn. ${s.flags.edricWounded ? 'He\'s favouring his wounded side.' : ''}

"Whatever you're going to do," he says, "do it now."`,
    onEnter: s => OB.chron('Witnessed the death of King Osric Halloran by embercraft at the Feast of Embers.'),
    choices: [
      { t: 'Get the prince and princess out through the kitchens.', hint: 'Side with House Halloran',
        fx: s => { s.patron = 'halloran'; add('maud', 1); add('aurel', 1); },
        log: 'Saved Prince Aurel and Princess Maud from the burning hall.', go: 'escape_halloran' },
      { t: s => s.flags.garrickKnows ? 'Stand between your father and the Ember Guard.' : 'Stand between Lord Garrick and the Ember Guard. He didn\'t do this.', hint: 'Side with House Thorne',
        fx: s => { s.patron = 'thorne'; add('garrick', 2); },
        log: s => s.flags.garrickKnows ? 'Stood with your father, Lord Garrick Thorne, against the Ember Guard.' : 'Stood with Lord Garrick Thorne against the Ember Guard.', go: 'escape_thorne' },
      { t: 'Follow Lady Isolde behind the tapestry.', hint: 'Side with House Corvane',
        fx: s => { s.patron = 'corvane'; add('isolde', 1); },
        log: 'Followed Lady Isolde Corvane out of the hall by a hidden stair.', go: 'escape_corvane' }
    ]
  });

  // escapes: each ends at the stair where Edric holds the line
  S('escape_halloran', {
    chapter: 'V · The Feast of Embers', art: 'bell',
    text: `You grab Prince Aurel by his velvet collar and haul. Maud doesn't need hauling. She's already moving, her skirts gathered in her fists. You go through the servants' door, down past the kitchen fires and the screaming cooks, toward the old postern stair that leads to the stables.

Behind you the Ember Guard are fighting their way through the kitchens. Some are hunting Thornes, and some are hunting anyone at all. Edric stops at the top of the narrow stair and turns around.

"Go," he says. "It's a narrow stair. One man can hold it a while."`,
    choices: s => edricChoices('hold')
  });

  S('escape_thorne', {
    chapter: 'V · The Feast of Embers', art: 'bramble',
    text: s => `You plant yourself in front of Lord Garrick with a carving knife in your fist and no idea what you're doing. Bram is on one side of you and Edric on the other. Garrick bellows. "Thornes! To me! We go out the north gate or not at all!"

You fight your way to the north stair, a knot of red cloaks around one old lord. ${s.origin === 'bastard' && s.flags.garrickKnows ? 'Twice Garrick pulls you out of a blow\'s way with a hand on your collar, the way a father might.' : 'Garrick fights like a bear, roaring with every swing.'}

At the head of the north stair Edric stops and turns around.

"Go," he says. "It's a narrow stair. One man can hold it a while."`,
    choices: s => edricChoices('hold')
  });

  S('escape_corvane', {
    chapter: 'V · The Feast of Embers', art: 'heron',
    text: `Behind the tapestry is a passage only a hand wide. Isolde moves through it as if she's done this before, which you suspect she has.

"Every great hall has a way out that the steward doesn't know about," she says over her shoulder. "Corvanes make it our business to know."

The passage comes out on a servants' stair above the river gate. Behind you, boots. The Ember Guard have found the tapestry. Edric squeezes through last and turns around in the narrow way.

"Go," he says. "One man can hold a hole like this all night."`,
    choices: s => edricChoices('hold')
  });

  function edricChoices() {
    return [
      { t: 'Go. Get your charge to safety.', hint: 'Your liege\'s trust',
        fx: s => { add(OB.patronRel(), 1); flag('edricDead'); },
        log: 'Left Ser Edric Vane holding the stair, and did not look back.', go: 'stair_left' },
      { t: 'Turn back. You won\'t leave him.', hint: 'Fight the Ember Guard captain',
        log: 'Turned back on the stair for Ser Edric Vane.', go: 'stair_duel' }
    ];
  }

  S('stair_left', {
    chapter: 'V · The Feast of Embers', art: 'shield',
    text: s => `You go. Behind you, steel rings on steel, again and again, longer than any one man should be able to stand.

Then it stops.

${s.patron === 'halloran' ? 'You get the Halloran heirs onto horses in the stable yard and out through the postern gate into the dark.' : s.patron === 'thorne' ? 'You get Lord Garrick through the north gate, where his riders are waiting with torches.' : 'You and Isolde take a fisherman\'s boat from the river gate and let the current carry you out into the dark.'}

At dawn, from a hill a league away, you see the smoke still rising over Emberhold. Somewhere in it is the old knight who took a fen nobody for his squire and never asked for anything back.`,
    onEnter: s => OB.chron('Ser Edric Vane died holding the stair at Emberhold.'),
    choices: [{ t: 'Ride on', go: 'knighting' }]
  });

  S('stair_duel', {
    chapter: 'V · The Feast of Embers',
    type: 'duel', foe: s => s.flags.edricWounded ? 'captain_hard' : 'captain',
    win: 'stair_saved', lose: 'stair_lost'
  });

  S('stair_saved', {
    chapter: 'V · The Feast of Embers', art: 'shield',
    text: s => `The Ember Guard captain goes down the stair head over heels and takes two of his men with him. The rest hesitate, and that's all you need. You get Edric's arm over your shoulder and run.

"Fool," he gasps, half laughing. "Fool squire. I'd have held."

"I know," you tell him. "I couldn't let you."

${s.patron === 'halloran' ? 'Princess Maud waited for you at the stable gate. She looks at you as if she\'s working out a sum and doesn\'t like the answer. "You left me to go back for a hedge knight," she says. Then: "Get on a horse."' : s.patron === 'thorne' ? 'Lord Garrick waited for you at the north gate, roaring at his riders to hold. "Went back for your knight!" he shouts. "Mad. Mad as a Thorne. Mount up!"' : 'Isolde waited for you in the fisherman\'s boat, oars in her hands. "I almost left," she says. "I want you to know that I almost left." She didn\'t.'}`,
    onEnter: s => { flag('edricAlive'); add('edric', 3); add('honor', 1); add(OB.patronRel(), -1); OB.chron('Saved Ser Edric Vane on the stair at Emberhold.'); },
    choices: [{ t: 'Ride on', go: 'knighting' }]
  });

  S('stair_lost', {
    chapter: 'V · The Feast of Embers', art: 'shield',
    text: s => `The captain's blade opens your arm, and you go down on the stair. You'd be dead, except Edric steps over you.

You don't remember much of what comes after: steel, shouting, and an old man holding a doorway as though he were twenty again. Then hands drag you away. When you look back he's still standing. That's the last you see of him.

You wake on a cart under the stars with your arm bound. ${s.patron === 'halloran' ? 'Princess Maud is riding beside you.' : s.patron === 'thorne' ? 'Bram Thorne is driving.' : 'Isolde is holding the bandage.'}

"He held," they tell you. "Long enough for all of us. He held."`,
    onEnter: s => { flag('edricDead'); add('honor', 1); OB.chron('Ser Edric Vane died holding the stair at Emberhold, after you turned back for him.'); },
    choices: [{ t: 'Ride on', go: 'knighting' }]
  });

  // ------------------------------------------------------------ Chapter VI
  S('knighting', {
    chapter: 'VI · Oathbound',
    art: 'sword',
    text: s => {
      const where = {
        halloran: `Three days later, in the walled manor at Goldfield, Princess Maud Halloran names herself regent for her brother. Prince Aurel doesn't argue. He hasn't been sober since the feast. Half the Ember Guard rode out with her, and Merrow's ships already lie in Bellford harbor.

"Thorne killed my father," she says to her lords. "Everyone in that hall saw it. We'll take the Highmoors apart stone by stone." Then she calls your name.`,
        thorne: `Three days later, in the black stone hall of Thornhold, Lord Garrick Thorne stands before his bannermen and the iron lords of Dunmore. Word has come that Princess Maud has named herself regent and called him a kingslayer before the realm.

"I've killed men," Garrick says. "Never by poison and never in the dark. If the Hallorans want a war, I'll give them one in daylight." Then he calls your name.`,
        corvane: `Three days later, in the drowned halls of Heronmere, Isolde's father dies of the fever that's been eating him all year. She becomes Lady of the Fenmarch with river mud still on her hem. Within the hour a rider comes from Owlspire. Magister Fenwick Ostry offers alliance, scholars and silver.

"Halloran will blame Thorne, and Thorne will blame Halloran," Isolde says. "Let them bleed each other. We'll be the ones still standing." Then she calls your name.`
      }[s.patron];
      const blade = s.flags.edricAlive
        ? `\n\nBut it isn't the ${s.patron === 'thorne' ? 'lord' : 'lady'} who draws the sword. Ser Edric Vane limps forward with his old blade in his hand. "Any knight may make a knight," he says. "That's the oldest law there is. Let me do this one thing right."\n\nYou kneel before your master in front of the whole hall.`
        : `\n\nYou kneel on cold stone. You think of a painted-over shield and an old man on a narrow stair.`;
      return where + blade + `\n\n"Every knight swears a vow," the ${s.flags.edricAlive ? 'old knight' : s.patron === 'thorne' ? 'lord' : 'lady'} says. "Speak yours."`;
    },
    choices: [
      { t: 'The Vow of Mercy: to shield those who cannot shield themselves.', fx: s => { s.vow = 'mercy'; add('honor', 1); }, log: 'Swore the Vow of Mercy.', go: 'knighted' },
      { t: 'The Vow of Glory: that your name will outlast the stones.', fx: s => { s.vow = 'glory'; add('renown', 2); }, log: 'Swore the Vow of Glory.', go: 'knighted' },
      { t: 'The Vow of Truth: to find who killed the king, whatever it costs.', fx: s => { s.vow = 'truth'; add('wits', 1); }, log: 'Swore the Vow of Truth.', go: 'knighted' }
    ]
  });

  S('knighted', {
    chapter: 'VI · Oathbound',
    art: 'crown',
    text: s => {
      const hold = {
        halloran: { place: 'Kestrel Keep', where: 'on the Heartvale\'s western edge, where the fen meets the farmland', why: 'Your home village of Brackwater lies just past its walls, and the Corvanes have closed their gates to us. Beyond Brackwater lies Redmoor Tower, the Thornes\' southern fortress.', task: 'Take Redmoor Tower. Show the realm what happens to kingslayers.' },
        thorne:   { place: 'Greystone', where: 'on the Highmoors\' southern slope, looking down on the fens', why: 'The Hallorans have garrisoned Kestrel Keep on the Heartvale border. From there they can strike the fens or the moors.', task: 'Take Kestrel Keep. Break the door to the Heartvale.' },
        corvane:  { place: 'Brackwater', where: 'the fen village where you were born', why: 'Halloran and Thorne both have castles on its borders, and both will want it. Kestrel Keep is the Halloran door into the Fenmarch.', task: 'Hold Brackwater, and take Kestrel Keep before the Hallorans can use it.' }
      }[s.patron];
      s.flags.holdingName = hold.place;
      return `"Rise, Ser ${s.name}."

You stand up a knight.

"A knight needs land and men, or they're only a sword with a name," your liege says. "I give you ${hold.place}, ${hold.where}. ${hold.why}"

"${hold.task}"

Outside, the war banners are going up all over Hallowmere.`;
    },
    onEnter: s => OB.chron(`Knighted and granted ${({ halloran: 'Kestrel Keep', thorne: 'Greystone', corvane: 'Brackwater' })[s.patron]} by ${OB.patronName()}.`),
    choices: [{ t: 'Turn the page to Act II', go: 'act2_title' }]
  });
})(globalThis.OB = globalThis.OB || {});
