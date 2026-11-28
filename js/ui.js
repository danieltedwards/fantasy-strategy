/* Oathbound — the page. Renders story pages, duels, the joust, the war map,
 * and the chronicle. Plain DOM, no framework. */
(function (OB) {
  'use strict';
  const M = OB.MAP;
  let $app, $top;
  let flash = null;                 // one-shot banner for the next page (check results)
  const ui = { sel: null, modal: null };

  // ---------------------------------------------------------------- helpers
  const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
  function inline(s) {
    return esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>');
  }
  function prose(text, dropCap = true) {
    const paras = String(text).trim().split(/\n\s*\n/);
    return paras.map((p, i) => {
      const t = p.trim();
      if (/^ACT [IVX]+$/.test(t)) return `<p class="act-head">${esc(t)}</p>`;
      let html = inline(t).replace(/\n/g, '<br>');
      if (i === 0 && dropCap) {
        html = html.replace(/^((?:&quot;|<em>|[“'‘])*)([A-Za-z])/, (m, pre, ch) => `${pre}<span class="initial">${ch}</span>`);
        return `<p class="first">${html}</p>`;
      }
      return `<p>${html}</p>`;
    }).join('');
  }
  const S = () => OB.state;
  const pct = x => Math.round(x * 100) + '%';
  const statLabel = k => OB.STAT_NAMES[k] || ({ renown: 'Renown' })[k] || k;
  function scrollTop() { try { window.scrollTo({ top: 0, behavior: 'auto' }); } catch (e) { window.scrollTo(0, 0); } }

  function knightTitle() {
    const s = S();
    const knighted = ['knighted', 'act2_title', 'campaign_help', 'campaign', 'act2_victory', 'act2_stalemate', 'act2_fallen', 'volume_end'].includes(s.scene) || s.camp;
    return (knighted ? 'Ser ' : '') + s.name;
  }

  // ---------------------------------------------------------------- toasts
  function flushToasts() {
    const box = document.getElementById('toasts');
    if (!box) return;
    OB.pendingToasts.splice(0).forEach((t, i) => {
      const el = document.createElement('div');
      el.className = 'toast ' + (t.n > 0 ? 'up' : 'down');
      el.textContent = t.rel
        ? `${t.label} ${t.n > 0 ? 'thinks better of you' : 'thinks less of you'}`
        : `${t.label} ${t.n > 0 ? '+' : '−'}${Math.abs(t.n)}`;
      el.style.animationDelay = (i * 120) + 'ms';
      box.appendChild(el);
      setTimeout(() => el.remove(), 3200 + i * 120);
    });
  }

  // ---------------------------------------------------------------- top bar
  function renderTop(show) {
    $top.hidden = !show;
    if (!show) return;
    const s = S();
    $top.innerHTML = `
      <button class="tb-mark" id="tb-menu" aria-label="Menu">Oathbound</button>
      <div class="tb-right">
        <button class="tb-btn" id="tb-sheet">${esc(knightTitle())}</button>
        <button class="tb-btn" id="tb-chron">Chronicle</button>
      </div>`;
    $top.querySelector('#tb-menu').onclick = () => openOverlay('menu');
    $top.querySelector('#tb-sheet').onclick = () => openOverlay('sheet');
    $top.querySelector('#tb-chron').onclick = () => openOverlay('chronicle');
  }

  // ---------------------------------------------------------------- routing
  OB.go = function (id) {
    if (id === '__checkpoint') {
      if (OB.loadCheckpoint()) { ui.sel = null; render(); return; }
      id = 'act2_title';
    }
    OB.enter(id);
    ui.sel = null;
    render();
    scrollTop();
  };

  function render() {
    const s = S();
    const scene = OB.SCENES[s.scene];
    if (!scene) { renderTitle(); return; }
    renderTop(true);
    const type = scene.type || 'page';
    if (type === 'name') renderName(scene);
    else if (type === 'duel') renderDuelScene(scene);
    else if (type === 'joust') renderJoustScene(scene);
    else if (type === 'campaign') renderCampaign();
    else if (type === 'end') renderEnd();
    else renderPage(scene);
    flushToasts();
  }
  OB.render = render;

  // ---------------------------------------------------------------- title
  function renderTitle() {
    renderTop(false);
    const hasSave = OB.hasSave();
    const total = totalPages(), seen = seenPages();
    $app.innerHTML = `
      <section class="title-leaf">
        <div class="title-map">${mapSVG(null, { mini: true })}</div>
        <div class="title-words">
          <p class="eyebrow">A chronicle of the isle of Hallowmere</p>
          <h1 class="wordmark"><span class="initial big">O</span>athbound</h1>
          <p class="tagline">Rise from a squire to a knight, and a knight to a lord. Then decide who rules the island, if anyone survives what sleeps beneath it.</p>
          <div class="title-actions">
            ${hasSave ? '<button class="btn primary" id="t-continue">Continue the chronicle</button>' : ''}
            <button class="btn ${hasSave ? '' : 'primary'}" id="t-new">${hasSave ? 'Begin a new chronicle' : 'Begin the chronicle'}</button>
            ${OB.meta.runs > 0 ? '<button class="btn ghost" id="t-book">The Book of Chronicles</button>' : ''}
          </div>
          <div id="t-confirm"></div>
          ${OB.meta.runs > 0 ? `<p class="title-progress">${seen} of ${total} pages illuminated across all your chronicles · ${Object.keys(OB.meta.endings).length} of 3 endings to Volume I found</p>` : '<p class="title-progress">Volume I: Acts I and II · about 1 to 2 hours · your choices change the story</p>'}
        </div>
      </section>`;
    const c = $app.querySelector('#t-continue');
    if (c) c.onclick = () => { OB.load(); render(); scrollTop(); };
    $app.querySelector('#t-new').onclick = () => {
      if (!hasSave) return newGame();
      $app.querySelector('#t-confirm').innerHTML = `
        <div class="confirm"><p>Begin again? Your current chronicle will be closed. Everything you've discovered in the Book of Chronicles is kept.</p>
        <div class="row"><button class="btn primary" id="t-yes">Begin anew</button><button class="btn ghost" id="t-no">Keep playing</button></div></div>`;
      $app.querySelector('#t-yes').onclick = newGame;
      $app.querySelector('#t-no').onclick = () => { $app.querySelector('#t-confirm').innerHTML = ''; };
    };
    const b = $app.querySelector('#t-book');
    if (b) b.onclick = () => openOverlay('chronicle', { bookOnly: true });
  }

  function newGame() {
    OB.wipeSave();
    OB.state = OB.newState();
    OB.meta.runs++;
    OB.state.run = OB.meta.runs;
    OB.saveMeta();
    OB.go('prologue');
  }

  // ---------------------------------------------------------------- story page
  function renderPage(scene) {
    const s = S();
    const text = OB.text(scene.text);
    const choices = OB.visibleChoices(scene);
    const banner = flash; flash = null;
    $app.innerHTML = `
      <article class="leaf" aria-live="polite">
        <header class="folio"><span>${esc(scene.chapter || '')}</span></header>
        ${banner ? `<p class="check-banner ${banner.ok ? 'ok' : 'no'}">${esc(banner.text)}</p>` : ''}
        <div class="miniature">${OB.glyph(scene.art)}</div>
        <div class="prose">${prose(text)}</div>
        <ol class="choices">${choices.map(c => choiceHTML(scene, c)).join('')}</ol>
      </article>`;
    $app.querySelectorAll('.choice').forEach(btn => {
      btn.onclick = () => {
        const c = choices.find(x => String(x.idx) === btn.dataset.i);
        if (!c || c.disabled) return;
        const before = c.check ? OB.chance(c.check) : null;
        const next = OB.choose(scene, c);
        if (c.check) {
          const ok = S().last.ok;
          flash = { ok, text: `${statLabel(c.check.stat)} check (${pct(before)}): ${ok ? 'success' : 'it goes against you'}` };
        }
        OB.go(next);
      };
    });
  }

  function choiceHTML(scene, c) {
    const s = S();
    const label = OB.text(c.t);
    const meta = [];
    if (c.hint) meta.push(esc(c.hint));
    if (c.check) meta.push(`${statLabel(c.check.stat)} check · ${pct(OB.chance(c.check))}`);
    const pk = OB.meta.picks[OB.choiceKey(scene, c)];
    const known = pk && pk < (s.run || 1);
    const disabled = c.disabled ? OB.text(c.disabled) : null;
    return `<li><button class="choice${known ? ' known' : ''}" data-i="${c.idx}" ${disabled ? 'disabled aria-disabled="true"' : ''}>
      <span class="pil" aria-hidden="true">¶</span>
      <span class="ct">${inline(label)}</span>
      ${meta.length || disabled || known ? `<span class="cmeta">${disabled ? `<b>${esc(disabled)}</b> · ` : ''}${meta.join(' · ')}${known ? `${meta.length ? ' · ' : ''}<span class="gilt">✦ a path you have walked before</span>` : ''}</span>` : ''}
    </button></li>`;
  }

  // ---------------------------------------------------------------- naming
  function renderName(scene) {
    const s = S();
    $app.innerHTML = `
      <article class="leaf">
        <header class="folio"><span>${esc(scene.chapter)}</span></header>
        <div class="miniature">${OB.glyph(scene.art)}</div>
        <div class="prose">${prose(OB.text(scene.text))}</div>
        <form class="name-form" id="name-form" autocomplete="off">
          <label for="name-input" class="eyebrow">Your name</label>
          <input id="name-input" maxlength="18" value="${esc(s.name)}" spellcheck="false">
          <button class="btn primary" type="submit">Write it in the chronicle</button>
        </form>
      </article>`;
    const input = $app.querySelector('#name-input');
    input.focus({ preventScroll: true }); input.select();
    $app.querySelector('#name-form').addEventListener('submit', e => {
      e.preventDefault();
      const v = input.value.replace(/[^\p{L}\p{M}' -]/gu, '').trim().slice(0, 18);
      S().name = v ? v[0].toUpperCase() + v.slice(1) : 'Wren';
      OB.go(scene.go);
    });
  }

  // ---------------------------------------------------------------- duel
  function renderDuelScene(scene) {
    const foe = typeof scene.foe === 'function' ? scene.foe(S()) : scene.foe;
    runDuel($app, foe, { tutorial: scene.tutorial, chapter: scene.chapter }, won => {
      S().last = { kind: 'duel', won };
      OB.go(won ? scene.win : scene.lose);
    });
  }

  function bar(cur, max, cls) {
    let out = '';
    for (let i = 0; i < max; i++) out += `<i class="${i < cur ? 'on' : ''}"></i>`;
    return `<span class="bar ${cls}" role="img" aria-label="${cur} of ${max}">${out}</span>`;
  }

  // Generic duel driver. host: element to render into. done(won) is called once.
  function runDuel(host, foeId, opts, done) {
    const d = OB.Duel.create(foeId, opts);
    if (opts.foeName) d.foe.name = opts.foeName;
    const teach = opts.tutorial || !OB.meta.duelTaught;
    function draw() {
      const s = S();
      host.innerHTML = `
        <section class="leaf duel">
          <header class="folio"><span>${esc(opts.chapter || 'Single combat')}</span></header>
          <h2 class="duel-title">${esc(knightTitle())} <em>against</em> ${esc(d.foe.name)}</h2>
          ${teach && !d.over ? `<div class="lesson"><p><b>Strike</b> beats a feint. <b>Guard</b> beats a strike. <b>Feint</b> beats a guard.</p>
            <p>Striking costs stamina (the gilt marks), and guarding wins it back. Before each exchange your foe shows a <i>tell</i>. Your Wits decide how often the tell is true.</p></div>` : ''}
          <div class="combatants">
            <div class="fighter you"><span class="fname">${esc(knightTitle())}</span>${bar(d.you.hp, d.you.max, 'hp')}<span class="fnum">${d.you.hp} / ${d.you.max} · stamina</span>${bar(d.you.sta, 3, 'sta')}</div>
            <div class="fighter them"><span class="fname">${esc(d.foe.name)}</span>${bar(d.them.hp, d.them.max, 'hp')}<span class="fnum">${d.them.hp} / ${d.them.max} · stamina</span>${bar(d.them.sta, 3, 'sta')}</div>
          </div>
          ${d.over ? `
            <div class="duel-result ${d.won ? 'ok' : 'no'}">
              <p class="act-head small">${d.won ? 'Victory' : 'Defeat'}</p>
              <p>${d.won ? `${esc(d.foe.name)} is down.` : 'You are down.'}</p>
              <button class="btn primary" id="duel-done">Continue</button>
            </div>` : `
            <p class="tell"><span class="eyebrow">Exchange ${d.round}</span><br><em>${esc(d.tell)}</em><br><span class="read">${OB.Duel.readLabel()}</span></p>
            <div class="moves">
              ${['strike', 'guard', 'feint'].map(m => `
                <button class="move" data-m="${m}" ${m === 'strike' && d.you.sta === 0 ? 'disabled' : ''}>
                  <span class="mname">${OB.Duel.MOVES[m].name}</span>
                  <span class="mnote">${m === 'strike' && d.you.sta === 0 ? 'No stamina. Guard to recover.' : OB.Duel.MOVES[m].note}</span>
                </button>`).join('')}
            </div>`}
          <ol class="exlog">${d.log.slice(0, 4).map(l => `<li><span class="eyebrow">${l.r}</span> ${esc(l.line)}</li>`).join('')}</ol>
        </section>`;
      host.querySelectorAll('.move').forEach(b => b.onclick = () => { OB.Duel.exchange(d, b.dataset.m); draw(); });
      const fin = host.querySelector('#duel-done');
      if (fin) fin.onclick = () => { OB.meta.duelTaught = true; OB.saveMeta(); done(d.won); };
    }
    draw();
    scrollTop();
  }

  // ---------------------------------------------------------------- joust
  function renderJoustScene(scene) {
    const j = OB.Joust.create(scene.foe);
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let aim = null, last = null, anim = null;
    function draw(phase) {
      const z = aim ? OB.Joust.zone(aim) : null;
      $app.innerHTML = `
        <section class="leaf joust">
          <header class="folio"><span>${esc(scene.chapter)}</span></header>
          <h2 class="duel-title">The squires' lists <em>against</em> ${esc(j.foe.name)}</h2>
          <p class="score"><span>${esc(S().name)} <b>${j.you}</b></span><span class="eyebrow">Pass ${Math.min(j.pass, 3)} of 3</span><span><b>${j.them}</b> ${esc(j.foe.he)}</span></p>
          ${!OB.meta.joustTaught ? `<div class="lesson"><p>Choose your aim, then <b>lower your lance</b> as the marker crosses the gilded mark. The shield is a wide mark worth 1. The helm is narrow and worth 2, and a perfect helm strike unhorses your foe. Horsemanship widens the mark.</p></div>` : ''}
          <div class="lane">
            <div class="track" id="track">
              ${z ? `<span class="zone" style="left:${z.from * 100}%;width:${z.width * 100}%"></span><span class="zone-core" style="left:${(z.center - z.width * 0.22) * 100}%;width:${z.width * 44}%"></span>` : ''}
              <span class="marker" id="marker"></span>
            </div>
          </div>
          ${last ? `<p class="pass-report">${esc(OB.Joust.describe(last, j.foe))}</p>` : ''}
          <div class="joust-actions" id="jact"></div>
        </section>`;
      const act = $app.querySelector('#jact');
      if (j.over) {
        act.innerHTML = `<div class="duel-result ${j.won ? 'ok' : 'no'}"><p class="act-head small">${j.won ? 'Victory' : 'Defeat'}</p><button class="btn primary" id="j-done">Continue</button></div>`;
        act.querySelector('#j-done').onclick = () => { OB.meta.joustTaught = true; OB.saveMeta(); S().last = { kind: 'joust', won: j.won }; OB.go(j.won ? scene.win : scene.lose); };
        return;
      }
      if (phase === 'aim') {
        act.innerHTML = `
          <p class="eyebrow">Choose your aim</p>
          <div class="moves two">
            <button class="move" data-a="shield"><span class="mname">The shield</span><span class="mnote">Wide mark · 1 point</span></button>
            <button class="move" data-a="helm"><span class="mname">The helm</span><span class="mnote">Narrow mark · 2 points · can unhorse</span></button>
          </div>`;
        act.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { aim = b.dataset.a; draw('ready'); });
      } else if (phase === 'ready') {
        act.innerHTML = `<button class="btn primary wide" id="j-go">Spur the horse</button>`;
        act.querySelector('#j-go').onclick = () => charge();
      }
    }
    function charge() {
      const act = $app.querySelector('#jact');
      act.innerHTML = `<button class="btn primary wide lance-btn" id="j-lance">Lower your lance</button>`;
      const marker = $app.querySelector('#marker');
      const T = reduce ? 2200 : (1700 - OB.stat('horse') * 40);
      const t0 = performance.now();
      let pos = 0, done = false;
      function frame(now) {
        if (done) return;
        const t = Math.min(1, (now - t0) / T);
        pos = Math.pow(t, 1.5);
        marker.style.left = (pos * 100) + '%';
        if (t >= 1) { finish(null); return; }
        anim = requestAnimationFrame(frame);
      }
      function finish(at) {
        if (done) return; done = true;
        cancelAnimationFrame(anim);
        document.removeEventListener('keydown', onKey);
        last = OB.Joust.resolve(j, aim, at);
        aim = null;
        draw(j.over ? 'over' : 'aim');
      }
      function onKey(e) { if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); finish(pos); } }
      document.addEventListener('keydown', onKey);
      act.querySelector('#j-lance').onclick = () => finish(pos);
      anim = requestAnimationFrame(frame);
    }
    draw('aim');
  }

  // ---------------------------------------------------------------- the map
  const pathD = pts => 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L') + 'Z';
  function smoothD(pts) {
    // closed Catmull-Rom through the coast points, for an inked coastline
    const n = pts.length; let d = '';
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      if (i === 0) d += `M${p1[0].toFixed(1)} ${p1[1].toFixed(1)}`;
      const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
      const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
      d += `C${c1[0].toFixed(1)} ${c1[1].toFixed(1)} ${c2[0].toFixed(1)} ${c2[1].toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
    }
    return d + 'Z';
  }
  const COAST = smoothD(M.coast);

  function ownerOf(c, t) {
    if (c) return c.owner[t.id];
    if (t.wild) return 'wild';
    return Object.keys(M.HOUSES).find(h => M.HOUSES[h].region === t.region);
  }

  function mapSVG(c, opts = {}) {
    const s = S();
    const sel = opts.sel;
    const adjSel = sel ? M.adjacency[sel] : [];
    const uid = opts.mini ? 'm' : 'w';
    const cells = M.SITES.map(t => {
      const o = ownerOf(c, t);
      const col = M.HOUSES[o].color;
      const cls = ['cell', o === 'player' ? 'mine' : '', t.wild ? 'wild' : '', sel === t.id ? 'sel' : '',
        sel && adjSel.includes(t.id) && c && c.owner[sel] === 'player' ? (c.owner[t.id] === 'player' ? 'can-move' : OB.Camp.hostile(c, 'player', c.owner[t.id]) ? 'can-hit' : '') : ''].join(' ');
      return `<path d="${pathD(M.cells[t.id])}" class="${cls}" style="--house:${col}" data-id="${t.id}"><title>${esc(t.name)}</title></path>`;
    }).join('');
    const labels = Object.entries(M.REGIONS).filter(([k]) => k !== 'crownfell')
      .map(([k, r]) => `<text x="${r.label[0]}" y="${r.label[1]}" class="region-label">${esc(r.name.replace('The ', ''))}</text>`).join('');
    const mountain = (() => { const t = M.site('crownfell'); return `<g class="mountain" transform="translate(${t.x} ${t.y + 12})"><path d="M-62 34L-22 -34L0 -6L18 -40L64 34Z"/><path d="M-22 -34L-12 6M18 -40L26 4M-40 4L-30 20M40 4L48 22"/><path d="M14 -46c-4-10 6-14 0-24" class="smoke"/></g>`; })();
    const seals = !c ? '' : M.SITES.filter(t => !t.wild).map(t => {
      const o = c.owner[t.id];
      const isTarget = t.id === c.target;
      const kn = c.knight === t.id;
      return `<g class="seal ${o === 'player' ? 'mine' : ''}" transform="translate(${t.x} ${t.y})" style="--house:${M.HOUSES[o].color}">
        ${isTarget ? '<circle r="34" class="target-ring"/>' : ''}
        ${t.seat ? '<path d="M-14 -24v-10h6v4h5v-4h6v4h5v-4h6v10z" class="keep"/>' : ''}
        <circle r="21" class="wax"/>
        <text y="7" class="troops">${c.troops[t.id]}</text>
        <text y="40" class="tname">${esc(t.name)}</text>
        ${c.fort[t.id] ? `<text x="-30" y="-14" class="walls">${'▮'.repeat(c.fort[t.id])}</text>` : ''}
        ${kn ? `<g class="knight-pin" transform="translate(20 -24)"><path d="M0 -14l11 4c0 10-4 16-11 20-7-4-11-10-11-20z"/><text y="4">${c.knightWounded ? '✚' : 'K'}</text></g>` : ''}
      </g>`;
    }).join('');
    const miniNames = c ? '' : M.SITES.filter(t => t.seat).map(t => `<g transform="translate(${t.x} ${t.y})"><path d="M-14 -10v-10h6v4h5v-4h6v4h5v-4h6v10z" class="keep mini"/><text y="18" class="tname">${esc(t.name)}</text></g>`).join('');
    return `<svg class="isle${opts.mini ? ' mini' : ''}" viewBox="0 0 ${M.W} ${M.H}" role="img" aria-label="Map of the isle of Hallowmere">
      <defs>
        <pattern id="${uid}-sea" width="26" height="18" patternUnits="userSpaceOnUse"><path d="M0 9q6.5-5 13 0t13 0" class="sea-wave"/></pattern>
        <clipPath id="${uid}-land"><path d="${COAST}"/></clipPath>
      </defs>
      <rect x="0" y="0" width="${M.W}" height="${M.H}" class="sea"/>
      <rect x="0" y="0" width="${M.W}" height="${M.H}" fill="url(#${uid}-sea)" class="sea-lines"/>
      <path d="${COAST}" class="ripple r1"/><path d="${COAST}" class="ripple r2"/>
      <path d="${COAST}" class="land"/>
      <g clip-path="url(#${uid}-land)">${cells}${mountain}</g>
      <path d="${COAST}" class="coastline"/>
      <g class="labels">${labels}</g>
      ${miniNames}${seals}
      <g class="cartouche" transform="translate(40 60)"><text class="cart-title">Hallowmere</text><text y="26" class="cart-sub">the isle of six houses</text></g>
      <g class="compass" transform="translate(905 1210)"><circle r="34"/><path d="M0 -46L8 0L0 46L-8 0Z"/><path d="M-46 0L0 -6L46 0L0 6Z" class="ew"/><text y="-52">N</text></g>
    </svg>`;
  }
  OB.mapSVG = mapSVG;

  // ---------------------------------------------------------------- campaign
  function renderCampaign() {
    const s = S();
    if (!s.camp) OB.Camp.init(s), OB.save();
    const c = s.camp;
    const out = OB.Camp.outcome(s);
    if (out) { OB.go('act2_' + out); return; }
    const sel = ui.sel;
    const st = sel ? M.site(sel) : null;
    $app.innerHTML = `
      <section class="war">
        <header class="war-head">
          <div class="wh-season"><span class="eyebrow">Season ${Math.min(c.season, OB.Camp.MAX_SEASON)} of ${OB.Camp.MAX_SEASON}</span><b>${OB.Camp.seasonLabel(c)}</b>${OB.Camp.isWinter(c) ? '<span class="winter">Winter: attackers fight at a disadvantage</span>' : ''}</div>
          <dl class="wh-stats">
            <div><dt>Silver</dt><dd>${s.gold}</dd></div>
            <div><dt>Orders</dt><dd>${'●'.repeat(c.orders)}${'○'.repeat(Math.max(0, OB.Camp.ordersPerSeason(s) - c.orders))}</dd></div>
            <div><dt>Renown</dt><dd>${s.renown}</dd></div>
            <div><dt>Lands</dt><dd>${OB.Camp.owned(c, 'player').length}</dd></div>
          </dl>
          <p class="objective"><span class="eyebrow">Your charge</span> Take <b>${esc(M.site(c.target).name)}</b> and hold it, with ${c.landsToWin || OB.Camp.LANDS_TO_WIN} lands under your banner when a season ends, before the second winter is out.${c.owner[c.target] === 'player' ? ` <span class="badge">${esc(M.site(c.target).name)} is yours</span>` : ''}</p>
        </header>
        <div class="war-map" id="war-map">${mapSVG(c, { sel })}</div>
        <div class="war-panel">${panelHTML(s, sel, st)}</div>
        <div class="war-foot">
          <div class="legend">${Object.entries(M.HOUSES).filter(([k]) => k !== 'wild').map(([k, h]) => `<span><i style="--house:${h.color}"></i>${esc(k === 'player' ? 'You' : h.short)}${k !== 'player' && OB.Camp.allied(c, 'player', k) ? ' (ally)' : ''}</span>`).join('')}</div>
          <button class="btn primary wide" id="end-season">End the season</button>
        </div>
      </section>
      <div id="modal-root"></div>`;
    $app.querySelector('#war-map').onclick = e => {
      const p = e.target.closest('[data-id]');
      if (!p) return;
      onTerritory(p.dataset.id);
    };
    $app.querySelectorAll('[data-act]').forEach(b => b.onclick = () => panelAction(b.dataset.act, b.dataset));
    $app.querySelector('#end-season').onclick = endSeason;
    // resume an interrupted season change
    if (c.phase === 'dispatch') showDispatches();
    else if (c.phase === 'event' && c.pendingEvent) showEvent(c.pendingEvent);
  }

  function panelHTML(s, sel, st) {
    const c = s.camp;
    if (!st) {
      return `<p class="hint">Tap one of your territories (the blue seals) to give it orders. Then tap a neighbouring territory to march or attack. ${c.knightWounded ? '<br><b>You are wounded</b> and can\'t challenge champions for ' + c.knightWounded + ' more season' + (c.knightWounded > 1 ? 's' : '') + '.' : ''}</p>`;
    }
    const o = c.owner[sel];
    const house = M.HOUSES[o];
    const mine = o === 'player';
    const rows = [
      ['Held by', mine ? 'You' : house.name + (o !== 'wild' && OB.Camp.allied(c, 'player', o) ? ' · your ally' : o === 'wild' ? '' : ' · at war with you')],
      ['Troops', c.troops[sel]],
      ['Walls', ['None', 'Palisade', 'Stone walls'][c.fort[sel]] + (st.seat ? ' · a great house\'s seat' : '')],
      ['Silver each season', st.income]
    ];
    let actions = '';
    if (mine) {
      actions = `
        <div class="actions">
          <button class="btn" data-act="recruit" ${OB.Camp.canRecruit(s, sel) ? '' : 'disabled'}>Raise levies<small>+${OB.Camp.RECRUIT_N} troops · ${OB.Camp.RECRUIT_COST} silver · 1 order</small></button>
          <button class="btn" data-act="fortify" ${OB.Camp.canFortify(s, sel) ? '' : 'disabled'}>Fortify<small>${c.fort[sel] >= OB.Camp.MAX_FORT ? 'Walls at their strongest' : `${OB.Camp.FORT_COST} silver · 1 order`}</small></button>
          <button class="btn" data-act="ride" ${OB.Camp.canRide(s, sel) ? '' : 'disabled'}>${c.knight === sel ? 'Your knight is here' : 'Ride here'}<small>${c.knight === sel ? 'Leads attacks from here' : c.ridden ? 'Already rode this season' : 'Free · once a season'}</small></button>
        </div>
        <p class="hint">Tap a neighbour: <span class="k-move">gold edges</span> to march, <span class="k-hit">red edges</span> to attack.</p>`;
    } else if (st.wild) {
      actions = `<p class="hint">${esc(OB.Camp.attackBlockedReason(s, sel, sel))}</p>`;
    }
    return `
      <div class="terr">
        <h3>${esc(st.name)} <span class="eyebrow">${esc(M.REGIONS[st.region].name)}</span>${sel === c.target ? ' <span class="badge">Your charge</span>' : ''}</h3>
        <dl class="terr-rows">${rows.map(r => `<div><dt>${r[0]}</dt><dd>${esc(r[1])}</dd></div>`).join('')}</dl>
        ${actions}
      </div>`;
  }

  function onTerritory(id) {
    const s = S(), c = s.camp;
    const sel = ui.sel;
    if (sel && sel !== id && c.owner[sel] === 'player' && M.adjacency[sel].includes(id)) {
      if (c.owner[id] === 'player') { if (OB.Camp.canMove(s, sel, id)) return openMove(sel, id); }
      else if (OB.Camp.canAttack(s, sel, id)) return openBattle(sel, id);
      else {
        const why = OB.Camp.attackBlockedReason(s, sel, id);
        if (why && c.owner[id] !== 'player') { ui.sel = id; renderCampaign(); notice(why); return; }
      }
    }
    ui.sel = ui.sel === id ? null : id;
    renderCampaign();
  }

  function notice(text) {
    const p = $app.querySelector('.war-panel');
    if (p) p.insertAdjacentHTML('afterbegin', `<p class="notice">${esc(text)}</p>`);
  }

  function panelAction(act) {
    const s = S(), id = ui.sel;
    if (act === 'recruit') OB.Camp.recruit(s, id);
    if (act === 'fortify') OB.Camp.fortify(s, id);
    if (act === 'ride') OB.Camp.ride(s, id);
    OB.save(); renderCampaign();
  }

  function modal(html, cls = '') {
    const root = $app.querySelector('#modal-root') || document.body;
    root.innerHTML = `<div class="scrim"><div class="sheet ${cls}" role="dialog" aria-modal="true">${html}</div></div>`;
    const el = root.querySelector('.sheet');
    const f = el.querySelector('button, input');
    if (f) f.focus({ preventScroll: true });
    return el;
  }
  function closeModal() { const r = $app.querySelector('#modal-root'); if (r) r.innerHTML = ''; }

  function openMove(from, to) {
    const s = S(), c = s.camp;
    const max = c.troops[from] - 1;
    const half = Math.max(1, Math.floor(max / 2));
    const el = modal(`
      <h3>March from ${esc(M.site(from).name)} to ${esc(M.site(to).name)}</h3>
      <p>${max} troops can march. One must stay behind to hold the ground. Marching costs 1 order.</p>
      <div class="row">
        <button class="btn primary" data-n="${max}">March ${max}</button>
        ${half !== max ? `<button class="btn" data-n="${half}">March ${half}</button>` : ''}
        <button class="btn ghost" data-n="0">Cancel</button>
      </div>`);
    el.querySelectorAll('[data-n]').forEach(b => b.onclick = () => {
      const n = +b.dataset.n;
      if (n > 0) { OB.Camp.move(s, from, to, n); ui.sel = to; OB.save(); }
      closeModal(); renderCampaign();
    });
  }

  const CHAMPIONS = {
    halloran: 'Ser Lyle of the Bell', thorne: 'Ser Hask the Wall', corvane: 'Ser Odo Reedwater',
    merrow: 'Ser Gaspard Salt', ostry: 'The Ash Warden', dunmore: 'Ser Pell Ironside'
  };

  function oddsLabel(r) {
    return r > 1.6 ? 'Your marshal likes these odds.' : r > 1.1 ? 'Your marshal thinks it can be done.' : r > 0.8 ? 'Your marshal calls it a coin toss.' : 'Your marshal thinks this is a grave mistake.';
  }

  function openBattle(from, to) {
    const s = S(), c = s.camp;
    const a = c.troops[from] - 1, d = c.troops[to];
    const defHouse = c.owner[to];
    const knight = c.knight === from;
    const canDuel = knight && !c.knightWounded;
    const est = (a * (OB.Camp.isWinter(c) ? 0.85 : 1) + (knight ? 3 : 0)) / (d * (1 + 0.25 * c.fort[to]) + (M.site(to).seat ? 2 : 0));
    let duel = false;
    const el = modal(`
      <p class="eyebrow">Battle</p>
      <h3>Attack ${esc(M.site(to).name)}</h3>
      <dl class="terr-rows">
        <div><dt>Your host</dt><dd>${a} from ${esc(M.site(from).name)}${knight ? ', led by you' : ''}</dd></div>
        <div><dt>Defenders</dt><dd>${d} of ${esc(M.HOUSES[defHouse].name)}</dd></div>
        <div><dt>Walls</dt><dd>${['None', 'Palisade', 'Stone walls'][c.fort[to]]}</dd></div>
      </dl>
      <p class="odds">${oddsLabel(est)}${OB.Camp.isWinter(c) ? ' Winter slows the attack.' : ''}${!knight ? ' Ride your knight here first and your host fights harder.' : ''}</p>
      ${canDuel ? `<label class="challenge"><input type="checkbox" id="chk-duel"> Challenge their champion, ${esc(CHAMPIONS[defHouse])}, to single combat first. Win, and the defenders lose heart. Lose, and your host does.</label>` : knight && c.knightWounded ? '<p class="hint">You are too badly wounded to fight a champion.</p>' : ''}
      <p class="eyebrow">Choose your tactic</p>
      <div class="moves">
        ${Object.entries(OB.Camp.TACTICS).map(([k, t]) => `<button class="move" data-t="${k}"><span class="mname">${t.name}</span><span class="mnote">${t.note}</span></button>`).join('')}
      </div>
      <button class="btn ghost" id="b-cancel">Call off the attack</button>`, 'battle');
    const chk = el.querySelector('#chk-duel');
    if (chk) chk.onchange = () => { duel = chk.checked; };
    el.querySelector('#b-cancel').onclick = () => { closeModal(); };
    el.querySelectorAll('[data-t]').forEach(b => b.onclick = () => {
      const tactic = b.dataset.t;
      const fight = duelResult => {
        c.orders--;
        const r = OB.Camp.battle(c, from, to, { atkTactic: tactic, defTactic: OB.Camp.aiTactic(true), atkKnight: knight, defKnight: false, duel: duelResult });
        if (duelResult === 'lost') c.knightWounded = 2;
        if (r.taken) { c.taken.push(to); add('renown', to === c.target ? 2 : 1); ui.sel = to; if (knight) c.knight = to; }
        OB.save();
        renderCampaign();
        showBattleReport(r);
      };
      if (duel) {
        closeModal();
        const host = $app.querySelector('.war');
        runDuel(host, 'champion', { foeName: CHAMPIONS[defHouse], chapter: `Before the walls of ${M.site(to).name}` }, won => fight(won ? 'won' : 'lost'));
      } else { fight(null); }
    });
  }
  const add = (k, n) => OB.add(k, n);

  function showBattleReport(r) {
    const T = OB.Camp.TACTICS;
    const el = modal(`
      <p class="eyebrow">Battle of ${esc(M.site(r.to).name)}</p>
      <h3>${r.taken ? 'The walls are yours' : 'The attack is thrown back'}</h3>
      <p>You chose <b>${T[r.opts.atkTactic].name}</b>, and they answered with <b>${T[r.opts.defTactic].name}</b>. ${r.atkWin ? 'Your tactic won the day.' : r.defWin ? 'They read you well, and it cost you.' : 'Neither side gained an edge.'}${r.opts.duel === 'won' ? ' Your victory over their champion broke their nerve.' : r.opts.duel === 'lost' ? ' Your defeat in single combat shook your men.' : ''}</p>
      <ol class="rounds">${r.rounds.map((x, i) => `<li><span class="eyebrow">Clash ${i + 1}</span> You lost ${x.lossA}, they lost ${x.lossD}.</li>`).join('')}</ol>
      <p>${r.taken ? `${r.aLeft} of your ${r.a0} march in to hold ${esc(M.site(r.to).name)}.` : `${r.aLeft} of your ${r.a0} make it back to ${esc(M.site(r.from).name)}. ${r.dLeft} defenders still hold the walls.`}</p>
      <button class="btn primary" id="br-ok">Continue</button>`);
    el.querySelector('#br-ok').onclick = () => { closeModal(); renderCampaign(); flushToasts(); };
    flushToasts();
  }

  function endSeason() {
    const s = S(), c = s.camp;
    const res = OB.Camp.endSeason(s);
    c.lastIncome = res.income;
    c.phase = 'dispatch';
    OB.save();
    renderCampaign();
  }

  function showDispatches() {
    const s = S(), c = s.camp;
    const notes = c.dispatches || [];
    const mine = notes.filter(n => n.mine), near = notes.filter(n => !n.mine && n.near), far = notes.filter(n => !n.mine && !n.near);
    const list = [...mine, ...near, ...far].slice(0, 6);
    const el = modal(`
      <p class="eyebrow">Dispatches · ${esc(OB.Camp.seasonLabel(c))}</p>
      <h3>The season turns</h3>
      <p>Your lands bring in <b>${c.lastIncome || 0} silver</b>.</p>
      ${list.length ? `<ul class="dispatch">${list.map(n => `<li class="${n.mine ? 'mine' : ''}">${esc(n.text)}</li>`).join('')}</ul>` : '<p>The other houses kept to their walls this season, gathering strength.</p>'}
      <button class="btn primary" id="d-ok">Continue</button>`);
    el.querySelector('#d-ok').onclick = () => {
      const out = OB.Camp.outcome(s);
      if (out) { c.phase = 'orders'; closeModal(); OB.go('act2_' + out); return; }
      const ev = OB.drawEvent(s);
      if (ev) { c.phase = 'event'; c.pendingEvent = ev; OB.save(); OB.saveMeta(); showEvent(ev); }
      else { c.phase = 'orders'; OB.save(); closeModal(); renderCampaign(); }
    };
  }

  function showEvent(id) {
    const s = S(), c = s.camp;
    const e = OB.eventById(id);
    if (!e) { c.phase = 'orders'; c.pendingEvent = null; return; }
    const choices = OB.eventChoices(e, s);
    const el = modal(`
      <div class="miniature small">${OB.glyph(e.art)}</div>
      <p class="eyebrow">A story of the season</p>
      <h3>${esc(e.title)}</h3>
      <div class="prose">${prose(OB.text(e.text), false)}</div>
      <ol class="choices">${choices.map(ch => {
        const blocked = ch.req && !ch.req(s);
        const meta = [ch.hint, ch.check ? `${statLabel(ch.check.stat)} check · ${pct(OB.chance(ch.check))}` : null, ch.duel ? 'Single combat' : null].filter(Boolean);
        return `<li><button class="choice" data-i="${ch.idx}" ${blocked ? 'disabled' : ''}><span class="pil">¶</span><span class="ct">${inline(ch.t)}</span>${meta.length || blocked ? `<span class="cmeta">${blocked ? '<b>Not possible right now</b> · ' : ''}${esc(meta.join(' · '))}</span>` : ''}</button></li>`;
      }).join('')}</ol>`, 'event');
    el.querySelectorAll('.choice').forEach(b => b.onclick = () => {
      const ch = choices.find(x => String(x.idx) === b.dataset.i);
      const finish = text => {
        c.pendingEvent = null; c.phase = 'orders';
        OB.meta.picks['event:' + e.id + ':' + ch.idx] = OB.meta.picks['event:' + e.id + ':' + ch.idx] || (s.run || 1);
        OB.save(); OB.saveMeta();
        renderCampaign();
        const r = modal(`<p class="eyebrow">${esc(e.title)}</p><div class="prose">${prose(text, false)}</div><button class="btn primary" id="ev-ok">Back to the war</button>`, 'event');
        r.querySelector('#ev-ok').onclick = () => { closeModal(); renderCampaign(); };
        flushToasts();
      };
      if (ch.duel) {
        closeModal();
        runDuel($app.querySelector('.war'), ch.duel, { chapter: e.title }, won => finish((won ? ch.win : ch.lose)(s)));
      } else if (ch.check) {
        const p = OB.chance(ch.check), ok = Math.random() < p;
        const text = (ok ? ch.pass : ch.fail)(s);
        finish(`*${statLabel(ch.check.stat)} check (${pct(p)}): ${ok ? 'success' : 'it goes against you'}.*\n\n${text}`);
      } else {
        finish(ch.fx(s));
      }
    });
  }

  // ---------------------------------------------------------------- end of volume
  function totalPages() { return OB.storyPages().length + OB.EVENTS.length; }
  function seenPages() {
    return OB.storyPages().filter(p => OB.meta.seen[p.id]).length + OB.EVENTS.filter(e => OB.meta.seen['event:' + e.id]).length;
  }

  function renderEnd() {
    const s = S();
    const endings = { victory: 'The Taken Tower', stalemate: 'The Long Winter', fallen: 'The Burned Holding' };
    const lieges = { halloran: 'the Golden Bell', thorne: 'the Red Bramble', corvane: 'the Black Heron' };
    $app.innerHTML = `
      <article class="leaf end">
        <header class="folio"><span>End of Volume I</span></header>
        <div class="miniature">${OB.glyph('crown')}</div>
        <h2 class="end-title">The Chronicle of Ser ${esc(s.name)}</h2>
        <ol class="life">${s.log.map(l => `<li>${esc(l)}</li>`).join('')}</ol>
        <div class="tally">
          <div><span class="eyebrow">Pages illuminated</span><b>${seenPages()} / ${totalPages()}</b><small>across all your chronicles</small></div>
          <div><span class="eyebrow">Endings to Volume I</span><b>${Object.keys(OB.meta.endings).length} / 3</b><small>${Object.keys(endings).map(k => OB.meta.endings[k] ? esc(endings[k]) : '???').join(' · ')}</small></div>
          <div><span class="eyebrow">You served</span><b>${esc(lieges[s.patron] || '—')}</b><small>two other houses would have told this story differently</small></div>
        </div>
        <div class="prose"><p class="first"><span class="initial">T</span>he chronicle continues. In Volume II, <em>The War of Six Crowns</em>, the houses learn what woke beneath the Crownfell, and who woke it. Your vow, your liege, and the people you saved or abandoned will all be remembered.</p>
        <p>Begin a new chronicle to walk another road: a different birth, a different liege, a different night on the stair. The gilt marks ✦ show you which paths you've walked before.</p></div>
        <div class="row center">
          <button class="btn primary" id="e-new">Begin a new chronicle</button>
          <button class="btn ghost" id="e-title">Return to the title page</button>
        </div>
      </article>`;
    $app.querySelector('#e-new').onclick = newGame;
    $app.querySelector('#e-title').onclick = () => { OB.wipeSave(); OB.state = OB.newState(); renderTitle(); scrollTop(); };
  }

  // ---------------------------------------------------------------- overlays
  function openOverlay(kind, opts = {}) {
    const s = S();
    const root = document.getElementById('overlay');
    let body = '';
    if (kind === 'sheet') {
      const rel = Object.entries(s.rel).filter(([k, v]) => v !== 0 || ['edric'].includes(k));
      const relWord = v => v >= 4 ? 'Devoted' : v >= 2 ? 'Warm' : v >= 1 ? 'Friendly' : v === 0 ? 'Neutral' : v >= -2 ? 'Cool' : 'Hostile';
      body = `
        <p class="eyebrow">The knight</p>
        <h3>${esc(knightTitle())}</h3>
        <p class="sub">${esc({ forge: 'Forge-born of Brackwater', abbey: 'Foundling of the fen abbey', bastard: 'Unclaimed blood of House Thorne' }[s.origin] || 'Of no house')}${s.vow ? ' · sworn to the Vow of ' + s.vow[0].toUpperCase() + s.vow.slice(1) : ''}${s.patron ? ' · in the service of ' + esc(OB.patronName()) : ''}</p>
        <dl class="stats">${Object.keys(OB.STAT_NAMES).map(k => `<div><dt>${OB.STAT_NAMES[k]}</dt><dd>${bar(s.st[k], 8, 'stat')}<span>${s.st[k]}</span></dd></div>`).join('')}
          <div><dt>Renown</dt><dd><span>${s.renown}</span></dd></div>
          <div><dt>Honor</dt><dd><span>${s.honor > 0 ? '+' : ''}${s.honor}</span></dd></div>
          <div><dt>Silver</dt><dd><span>${s.gold}</span></dd></div></dl>
        <p class="eyebrow">What they think of you</p>
        <ul class="rels">${rel.map(([k, v]) => `<li><span>${esc(OB.REL_NAMES[k])}${k === 'edric' && s.flags.edricDead ? ' <em>(fallen)</em>' : ''}</span><b>${relWord(v)}</b></li>`).join('')}</ul>
        <p class="hint">Might adds to your blows. Guard gives you more blood to lose. Wits make tells truer and checks likelier. Horsemanship widens the mark in the lists.</p>`;
    } else if (kind === 'chronicle') {
      body = `
        <p class="eyebrow">${opts.bookOnly ? 'The Book of Chronicles' : 'Your chronicle so far'}</p>
        ${!opts.bookOnly ? `<ol class="life">${s.log.map(l => `<li>${esc(l)}</li>`).join('') || '<li>Nothing has been written yet.</li>'}</ol>` : ''}
        <div class="tally one">
          <div><span class="eyebrow">Pages illuminated</span><b>${seenPages()} / ${totalPages()}</b><small>across all your chronicles</small></div>
          <div><span class="eyebrow">Endings to Volume I</span><b>${Object.keys(OB.meta.endings).length} / 3</b></div>
          <div><span class="eyebrow">Chronicles begun</span><b>${OB.meta.runs}</b></div>
        </div>`;
    } else if (kind === 'menu') {
      body = `
        <p class="eyebrow">Menu</p>
        <div class="col">
          <button class="btn" id="m-title">Return to the title page</button>
          ${s.camp || OB.SCENES[s.scene]?.chapter?.startsWith('Act II') ? '<button class="btn" id="m-ckpt">Restart Act II from the beginning</button>' : ''}
          <button class="btn" id="m-theme">Theme: ${themeName()}</button>
        </div>
        <p class="hint">Your chronicle is saved after every page, in this browser.</p>`;
    }
    root.innerHTML = `<div class="scrim" id="ov-scrim"><div class="sheet" role="dialog" aria-modal="true">${body}<button class="btn primary" id="ov-close">Close</button></div></div>`;
    root.hidden = false;
    const close = () => { root.innerHTML = ''; root.hidden = true; };
    root.querySelector('#ov-close').onclick = close;
    root.querySelector('#ov-scrim').onclick = e => { if (e.target.id === 'ov-scrim') close(); };
    const t = root.querySelector('#m-title'); if (t) t.onclick = () => { close(); renderTitle(); scrollTop(); };
    const k = root.querySelector('#m-ckpt'); if (k) k.onclick = () => { close(); OB.go('__checkpoint'); };
    const th = root.querySelector('#m-theme'); if (th) th.onclick = () => { cycleTheme(); th.textContent = 'Theme: ' + themeName(); };
    root.querySelector('#ov-close').focus({ preventScroll: true });
  }

  // theme: system → light (vellum) → dark (candlelight)
  function themeName() { const t = document.documentElement.dataset.theme; return t === 'light' ? 'Vellum' : t === 'dark' ? 'Candlelight' : 'Match my device'; }
  function cycleTheme() {
    const el = document.documentElement; const t = el.dataset.theme;
    const next = !t ? 'light' : t === 'light' ? 'dark' : null;
    if (next) el.dataset.theme = next; else delete el.dataset.theme;
    try { next ? localStorage.setItem('oathbound.theme', next) : localStorage.removeItem('oathbound.theme'); } catch (e) { /* ignore */ }
  }

  // ---------------------------------------------------------------- boot
  OB.boot = function () {
    $app = document.getElementById('app');
    $top = document.getElementById('topbar');
    try { const t = localStorage.getItem('oathbound.theme'); if (t) document.documentElement.dataset.theme = t; } catch (e) { /* ignore */ }
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') { const o = document.getElementById('overlay'); if (o && !o.hidden) { o.innerHTML = ''; o.hidden = true; } }
    });
    renderTitle();
  };
})(globalThis.OB = globalThis.OB || {});
