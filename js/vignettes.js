/* Oathbound — animated miniatures: a living illustration at the head of every page.
 * Each is an ink-and-wash SVG scene with CSS animation (see css/anim.css).
 * Story pages name an `art` key; ART_TO_SCENE maps it to a vignette. */
(function (OB) {
  'use strict';

  const r = (a, b) => a + Math.random() * (b - a);
  const stars = (n, h = 90) => Array.from({ length: n }, (_, i) =>
    `<circle cx="${r(10, 590).toFixed(0)}" cy="${r(8, h).toFixed(0)}" r="${r(0.8, 2).toFixed(1)}" class="star" style="animation-delay:${r(0, 4).toFixed(2)}s"/>`).join('');
  const sparks = (x, y, n, cls = 'spark') => Array.from({ length: n }, () =>
    `<circle cx="${(x + r(-14, 14)).toFixed(0)}" cy="${y}" r="${r(1.2, 2.6).toFixed(1)}" class="${cls}" style="--dx:${r(-30, 30).toFixed(0)}px;animation-delay:${r(0, 2.4).toFixed(2)}s;animation-duration:${r(1.6, 2.8).toFixed(2)}s"/>`).join('');
  const flame = (x, y, s, d = 0) => `<g transform="translate(${x} ${y}) scale(${s})"><g class="flame" style="animation-delay:${d}s">
      <path d="M0 0c-22-4-26-26-12-44 0 10 8 12 8 4 0-12 8-18 8-26 18 18 18 58-4 66z" class="fl-outer"/>
      <path d="M0 0c-8-3-9-13-2-20 1 5 6 5 6 0 7 6 6 17-4 20z" class="fl-inner"/></g></g>`;
  const smoke = (x, y, n, big = 1) => Array.from({ length: n }, (_, i) =>
    `<circle cx="${x}" cy="${y}" r="${(8 * big).toFixed(0)}" class="smoke-puff" style="animation-delay:${(i * 1.1).toFixed(1)}s;--dx:${r(10, 40).toFixed(0)}px"/>`).join('');
  const bird = (x, y, d) => `<path d="M${x} ${y}q6-6 12 0q6-6 12 0" class="bird" style="animation-delay:${d}s"/>`;
  const banner = (x, y, col, d = 0, h = 60) => `<g transform="translate(${x} ${y})"><path d="M0 0V${h}" class="ink-line"/><g class="pennant" style="animation-delay:${d}s"><path d="M0 2h34l-8 9 8 9H0z" style="fill:${col}" class="flag"/></g></g>`;
  const cloud = (x, y, s, d) => `<g class="cloud" style="animation-delay:${d}s"><g transform="translate(${x} ${y}) scale(${s})"><path d="M0 20c-12 0-12-16 2-16 2-10 18-12 22-2 6-6 18-2 16 8 10 0 10 10 0 10z" class="cloud-shape"/></g></g>`;

  const V = {
    campfire: () => `
      <rect width="600" height="200" class="sky night"/>${stars(28)}
      <circle cx="520" cy="38" r="16" class="moon"/>
      <path d="M40 160V70l14-12 10 10v-20l18 16v96" class="ruin"/><path d="M48 96h10M68 112h10" class="ink-line"/>
      <path d="M0 160c120-8 480-8 600 0v40H0z" class="ground"/>
      <circle cx="300" cy="150" r="46" class="glow"/>
      ${flame(300, 156, 1.1, 0)}${flame(288, 158, .6, .3)}${flame(314, 158, .7, .6)}
      <path d="M266 162l70-10M268 152l68 12" class="log"/>
      ${sparks(300, 120, 9)}
      <g class="sitter"><path d="M210 162c0-18 6-30 16-30s16 12 16 30z" class="figure"/><circle cx="226" cy="124" r="9" class="figure"/></g>
      <g class="sitter b"><path d="M372 162c0-20 7-34 18-34s18 14 18 34z" class="figure"/><circle cx="390" cy="118" r="10" class="figure"/><path d="M372 150l-20-30" class="ink-line"/></g>`,
    road: () => `
      <rect width="600" height="200" class="sky day"/>
      ${cloud(40, 30, 1.2, 0)}${cloud(260, 18, .9, -9)}${cloud(420, 40, 1.4, -18)}
      <path d="M0 120c80-30 160-10 240-24s200-30 360 4v100H0z" class="hill far"/>
      <path d="M0 150c100-20 200 0 300-8s200-18 300 0v58H0z" class="hill"/>
      <path d="M250 200L292 120M350 200L308 120" class="road-edge"/><path d="M300 196v-10M300 176v-8M300 160v-6M300 146v-4" class="road-mark"/>
      ${[[90, 150, 1.2, 0], [150, 140, .9, .5], [470, 148, 1.1, .2], [530, 156, 1.3, .8]].map(([x, y, s, d]) => `<g transform="translate(${x} ${y}) scale(${s})"><g class="tree" style="animation-delay:${d}s"><path d="M0 0v-40" class="ink-line"/><path d="M0-36c-22-2-24-26-6-30 0-14 20-16 24-4 14-2 18 18 6 26-2 10-16 12-24 8z" class="leaf-mass"/></g></g>`).join('')}
      ${bird(-30, 60, 0)}${bird(-60, 50, 1.2)}${bird(-20, 72, 2.1)}`,
    fen: () => `
      <rect width="600" height="200" class="sky dawn"/>
      <circle cx="120" cy="70" r="26" class="sun"/>
      <path d="M0 128h600v72H0z" class="water"/>
      ${[0, 1, 2, 3].map(i => `<ellipse cx="${330 + i * 40}" cy="${160 + (i % 2) * 14}" rx="18" ry="4" class="ripple-ring" style="animation-delay:${i * .9}s"/>`).join('')}
      <g class="mist"><path d="M-100 120c60-8 120 6 200 0s140-10 220 0 160 6 300-2v14H-100z" class="mist-band"/></g>
      ${Array.from({ length: 22 }, (_, i) => { const x = i < 11 ? 20 + i * 14 : 420 + (i - 11) * 15; return `<g transform="translate(${x} 150)"><g class="reed" style="animation-delay:${(i * .17).toFixed(2)}s"><path d="M0 0c0-30 4-50 ${r(-4, 8).toFixed(0)}-${r(50, 75).toFixed(0)}" class="ink-line"/><ellipse cx="${r(0, 5).toFixed(0)}" cy="-${r(50, 70).toFixed(0)}" rx="2.5" ry="8" class="reed-head"/></g></g>`; }).join('')}
      <g transform="translate(320 70)" class="heron"><path d="M0 76l2-34M8 76l-2-34" class="ink-line"/><path d="M-14 30c6-12 26-12 36-2-8 12-26 14-36 2z" class="bird-body"/><g class="heron-neck"><path d="M18 26c6-14-6-20-2-30" class="ink-line thick"/><path d="M16-4l18 4-18 2" class="beak"/></g></g>`,
    castle: () => `
      <rect width="600" height="200" class="sky day"/>
      ${cloud(60, 40, 1, -4)}${cloud(380, 22, 1.3, -14)}
      <path d="M0 170c120-40 220-60 300-60s200 20 300 60v30H0z" class="hill"/>
      <g class="keep-shape"><path d="M220 120v-50h20v-10h10v10h10v-10h10v10h10v-10h10v10h20v-10h10v10h10v-10h10v10h10v50" class="wall"/>
      <path d="M206 130V44h12v-8h8v8h8v-8h8v8h4v94M354 130V44h-4v-8h-8v8h-8v-8h-8v8h-4v94" class="wall"/>
      <path d="M290 130v-22c0-14 20-14 20 0v22" class="gate"/><path d="M226 60v12M342 60v12" class="ink-line"/></g>
      <path d="M200 132h160" class="ink-line"/>
      ${banner(212, -16, 'var(--gold)', 0, 52)}${banner(348, -16, 'var(--gold)', .4, 52)}${banner(300, 4, 'var(--rubric)', .8, 56)}
      ${bird(-30, 70, 0)}${bird(-50, 56, 1.5)}`,
    tourney: () => `
      <rect width="600" height="200" class="sky day"/>
      ${cloud(120, 26, 1, -6)}${cloud(440, 34, 1.1, -16)}
      <path d="M0 150h600v50H0z" class="ground"/>
      ${[[70, 'var(--gold)'], [190, 'var(--rubric)'], [410, 'var(--verdigris)'], [530, 'var(--lapis)']].map(([x, c], i) => `
        <g transform="translate(${x} 150)"><path d="M-40 0l40-70 40 70z" class="tent"/><path d="M-20 0l20-70 20 70" style="fill:${c}" class="tent-stripe"/>
        <path d="M0 0v-14" class="ink-line"/>${banner(0, -100, c, i * .3, 32)}</g>`).join('')}
      <path d="M150 168h300" class="tilt"/><path d="M160 168v-14M220 168v-14M280 168v-14M340 168v-14M400 168v-14M440 168v-14" class="ink-line"/>
      ${Array.from({ length: 16 }, (_, i) => `<circle cx="${250 + i * 7}" cy="${140 + (i % 2) * 4}" r="3.4" class="crowd" style="animation-delay:${(i * .13).toFixed(2)}s"/>`).join('')}`,
    hall: () => `
      <rect width="600" height="200" class="sky hall-bg"/>
      ${[80, 200, 320, 440, 560].map(x => `<path d="M${x - 50} 200V70c0-40 100-40 100 0v130" class="arch"/>`).join('')}
      ${[140, 260, 380, 500].map((x, i) => `<g transform="translate(${x} 18)"><g class="hang" style="animation-delay:${i * .4}s"><path d="M-14 0h28v56l-14-10-14 10z" style="fill:${['var(--gold)', 'var(--rubric)', 'var(--verdigris)', 'var(--lapis)'][i]}" class="flag"/></g></g>`).join('')}
      <path d="M270 140v-48c0-14 60-14 60 0v48" class="throne"/>
      <path d="M40 160h520v10H40z" class="table"/><path d="M60 170v26M540 170v26" class="ink-line"/>
      ${[90, 150, 210, 390, 450, 510].map((x, i) => `<path d="M${x} 160v-16" class="candle"/>${flame(x, 144, .28, i * .2)}`).join('')}
      ${[120, 180, 420, 480].map(x => `<path d="M${x - 8} 160l4-12h8l4 12" class="cup-shape"/>`).join('')}`,
    burning: () => `
      <rect width="600" height="200" class="sky blaze"/>
      <circle cx="300" cy="140" r="110" class="glow big"/>
      ${[80, 200, 400, 520].map(x => `<path d="M${x - 50} 200V80c0-40 100-40 100 0v120" class="arch dark"/>`).join('')}
      ${smoke(300, 70, 4, 2)}
      ${flame(300, 190, 2.4, 0)}${flame(240, 196, 1.4, .25)}${flame(360, 196, 1.6, .5)}${flame(180, 198, .9, .7)}${flame(420, 198, 1, .4)}
      <g class="burning-king"><path d="M290 150c0-20 4-40 10-40s10 20 10 40z" class="figure king"/><circle cx="300" cy="102" r="7" class="figure king"/><path d="M293 96l3-8 4 6 4-6 3 8" class="crown-line"/></g>
      ${sparks(300, 140, 16, 'ember')}`,
    mountain: () => `
      <rect width="600" height="200" class="sky dusk"/>${stars(14, 60)}
      <circle cx="300" cy="62" r="40" class="glow"/>
      ${smoke(300, 58, 5, 1.6)}
      <path d="M120 170L262 60l18 12 16-16 20 14 16-10 168 120z" class="mountain-shape"/>
      <path d="M262 60l-30 60M296 56l-6 50M332 60l30 54" class="ink-line"/>
      <path d="M278 70c8-6 14 6 22-2s12 4 18-2" class="crater"/>
      <path d="M0 170h600v30H0z" class="water"/>
      <g class="serpent">${[0, 1, 2].map(i => `<path d="M${80 + i * 34} 176c4-22 26-22 30 0" class="hump" style="animation-delay:${i * .35}s"/>`).join('')}<path d="M184 176c6-30 22-32 28-20l8-4-6 10" class="hump head" style="animation-delay:1.05s"/></g>
      ${[0, 1, 2, 3].map(i => `<path d="M${400 + i * 46} 186q10-6 20 0" class="wave" style="animation-delay:${i * .5}s"/>`).join('')}`,
    knight: () => `
      <rect width="600" height="200" class="sky day"/>
      ${cloud(20, 30, 1.2, -3)}${cloud(400, 20, 1, -12)}
      <path d="M0 170c150-16 450-16 600 0v30H0z" class="ground"/>
      ${[0, 1, 2, 3, 4].map(i => `<path d="M${-60 + i * 30} ${50 + i * 22}h60" class="wind" style="animation-delay:${i * .7}s"/>`).join('')}
      <g transform="translate(300 170)">
        <g class="cloak"><path d="M-6-96c-24 10-34 50-36 96h40z" class="cloak-shape"/></g>
        <path d="M-12 0l4-50M12 0l-4-50" class="ink-line thick"/>
        <path d="M-18-50c0-30 6-46 18-46s18 16 18 46z" class="tabard"/>
        <path d="M-10-96c0-20 20-20 20 0v14h-20z" class="helm"/><path d="M-8-88h16" class="ink-line"/>
        <path d="M22-80l18 6c0 18-6 28-18 34-12-6-18-16-18-34z" class="shield-shape"/>
        <path d="M-26-70v66" class="ink-line thick"/><path d="M-30-6h8" class="ink-line"/>
      </g>
      ${banner(420, 60, 'var(--lapis)', 0, 110)}`,
    yard: () => `
      <rect width="600" height="200" class="sky day"/>
      ${cloud(140, 30, 1, -7)}
      <path d="M0 168h600v32H0z" class="ground"/>
      <path d="M60 168v-60h200v60M60 128h200M60 148h200" class="fence"/>
      <g transform="translate(380 168)"><path d="M0 0v-90" class="ink-line thick"/><g class="quintain"><path d="M-40-80h80" class="ink-line thick"/><path d="M-40-80v14l-12 0v-14z" class="dummy"/><circle cx="40" cy="-70" r="9" class="sandbag"/></g></g>
      <g transform="translate(250 168)" class="squire"><path d="M-6 0l4-42M8 0l-2-42" class="ink-line thick"/><path d="M-12-42c0-24 4-34 12-34s12 10 12 34z" class="tabard"/><circle cx="0" cy="-84" r="8" class="figure"/>
        <g class="swing"><path d="M6-62l30-30" class="blade"/></g></g>
      <g class="impact">${[0, 1, 2, 3, 4].map(i => `<path d="M346 ${86 + i * 6}l${r(-16, -6).toFixed(0)} ${r(-10, 10).toFixed(0)}" class="straw-bit" style="--a:${i}"/>`).join('')}</g>`,
    scriptorium: () => `
      <rect width="600" height="200" class="sky hall-bg"/>
      <path d="M40 200V40c0-30 80-30 80 0v160" class="arch"/><path d="M60 80h40M80 50v70" class="ink-line"/>
      <path d="M170 170c40-10 90-10 130 0 40-10 90-10 130 0V60c-40-10-90-10-130 0-40-10-90-10-130 0z" class="book"/>
      <path d="M300 60v110" class="ink-line"/>
      ${[0, 1, 2, 3, 4].map(i => `<path d="M190 ${84 + i * 16}h90" class="ink-line faint"/>`).join('')}
      <path d="M320 90h90" class="ink-write w1"/><path d="M320 106h86" class="ink-write w2"/><path d="M320 122h90" class="ink-write w3"/>
      <rect x="196" y="78" width="22" height="22" class="illum"/>
      <g class="quill-move"><path d="M420 40c-20 10-34 30-40 54" class="ink-line"/><path d="M420 40c-4 20-18 36-34 42" class="quill-feather"/></g>
      <path d="M470 170v-20h24v20z" class="inkpot"/>${flame(520, 150, .3, 0)}<path d="M520 170v-20" class="candle"/>`,
    owl: () => `
      <rect width="600" height="200" class="sky night"/>${stars(30)}
      <circle cx="460" cy="60" r="30" class="moon"/>
      <path d="M0 140c80 0 200-10 300 0s200 14 300 6" class="branch"/><path d="M160 136c20-20 40-24 60-22M420 144c10-14 30-20 44-18" class="branch thin"/>
      <g transform="translate(300 140)" class="owl-body"><path d="M-22-60l6 8M22-60l-6 8"  class="ink-line"/><path d="M-22-60c0 40 6 58 22 60 16-2 22-20 22-60-12 6-32 6-44 0z" class="bird-body"/>
        <circle cx="-9" cy="-42" r="7" class="owl-eye"/><circle cx="9" cy="-42" r="7" class="owl-eye"/><circle cx="-9" cy="-42" r="2.5" class="pupil"/><circle cx="9" cy="-42" r="2.5" class="pupil"/>
        <g class="lids"><rect x="-17" y="-50" width="16" height="16" class="lid"/><rect x="1" y="-50" width="16" height="16" class="lid"/></g><path d="M0-36l-3 6h6z" class="beak"/></g>`
  };

  const ART_TO_SCENE = {
    fire: 'campfire', road: 'road', heron: 'fen', bell: 'castle', crown: 'castle', tower: 'castle',
    lance: 'tourney', bramble: 'tourney', cup: 'hall', flame: 'burning', wyrm: 'mountain', map: 'mountain',
    shield: 'knight', sword: 'yard', quill: 'scriptorium', owl: 'owl'
  };

  OB.vignette = function (art, cls = '') {
    const key = ART_TO_SCENE[art] || 'castle';
    return `<div class="vignette ${cls}"><svg viewBox="0 0 600 200" class="vig vig-${key}" aria-hidden="true">${V[key]()}</svg></div>`;
  };
})(globalThis.OB = globalThis.OB || {});
