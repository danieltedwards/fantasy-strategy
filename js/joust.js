/* Oathbound — the joust. Three passes. Before each, choose where to aim:
 * the shield (wide target, 1 point) or the helm (narrow target, 2 points,
 * and a perfect helm strike unhorses). Then lower the lance as the marker
 * crosses the gilded mark. Horsemanship widens the mark. */
(function (OB) {
  'use strict';

  OB.JOUSTERS = {
    rennick: { name: 'Rennick Dunmore', he: 'Rennick', hit: 0.58, helm: 0.3 },
    knight:  { name: 'A Knight of the Lists', he: 'The knight', hit: 0.66, helm: 0.35 }
  };

  OB.Joust = {
    create(foeId) {
      return { foe: OB.JOUSTERS[foeId], pass: 1, you: 0, them: 0, passes: [], over: false, won: null, unhorsed: null };
    },

    zone(aim) {
      const h = OB.stat('horse');
      const width = aim === 'helm' ? 0.06 + 0.017 * h : 0.12 + 0.03 * h;
      const center = 0.74;
      return { from: center - width / 2, to: center + width / 2, center, width };
    },

    // pos: where the marker stood (0..1) when the lance came down, or null for no strike.
    resolve(j, aim, pos) {
      const z = OB.Joust.zone(aim);
      let you = 0, quality = 'miss';
      if (pos !== null && pos >= z.from && pos <= z.to) {
        const perfect = Math.abs(pos - z.center) <= z.width * 0.22;
        quality = perfect ? 'perfect' : 'hit';
        you = aim === 'helm' ? 2 : 1;
      }
      const foe = j.foe;
      let them = 0, theirAim = Math.random() < foe.helm ? 'helm' : 'shield';
      if (Math.random() < foe.hit - (quality !== 'miss' ? 0.12 : 0)) them = theirAim === 'helm' ? 2 : 1;

      let unhorsed = null;
      if (aim === 'helm' && quality === 'perfect') unhorsed = 'them';
      else if (theirAim === 'helm' && them === 2 && quality === 'miss' && Math.random() < 0.45 - 0.05 * OB.stat('guard')) unhorsed = 'you';

      j.you += you; j.them += them;
      j.passes.push({ aim, quality, you, them, theirAim, unhorsed });
      j.pass++;
      if (unhorsed || j.pass > 3) {
        j.over = true;
        if (unhorsed) j.won = unhorsed === 'them';
        else if (j.you !== j.them) j.won = j.you > j.them;
        else j.won = j.passes.some(p => p.quality === 'perfect'); // judges favor the cleaner lance
        j.unhorsed = unhorsed;
      }
      return j.passes[j.passes.length - 1];
    },

    describe(p, foe) {
      const mine = {
        perfect: p.aim === 'helm' ? 'Your lance takes him square in the helm.' : 'Your lance bursts on the center of his shield.',
        hit: p.aim === 'helm' ? 'Your point glances off his helm. It still counts.' : 'Your lance catches his shield and shatters.',
        miss: 'Your lance skids past him into empty air.'
      }[p.quality];
      const theirs = p.them === 0 ? `${foe.he}'s lance goes wide.` :
        p.theirAim === 'helm' ? `${foe.he}'s lance rings off your helm and fills your skull with bells.` : `${foe.he}'s lance cracks against your shield.`;
      let end = '';
      if (p.unhorsed === 'them') end = ` ${foe.he} goes over his horse's tail!`;
      if (p.unhorsed === 'you') end = ' The sky and the ground change places. You are unhorsed.';
      return `${mine} ${theirs}${end}`;
    }
  };
})(globalThis.OB = globalThis.OB || {});
