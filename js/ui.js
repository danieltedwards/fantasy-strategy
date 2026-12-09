// Oathbound — HUD, minimap, war map, dialogs, menus.
import * as THREE from 'three';
import { SITES, siteById, paintIslandHD, W, D, CROWN, SKARROW, SK_FORTS, SK_THRONE, paintSkarrow } from './terrain.js';
import { HOUSES, houseColor } from './conquest.js';
import { RANKS } from './story.js';
import { WEAPONS } from './units.js';
import { BUILDINGS, bl } from './town.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const rgb = n => [(n >> 16) & 255, (n >> 8) & 255, n & 255];
const tmp = new THREE.Vector3();

export class UI {
  constructor(game) {
    this.game = game;
    this.mini = $('#minimap'); this.mctx = this.mini.getContext('2d');
    this.isle = document.createElement('canvas'); this.isle.width = 440; this.isle.height = 572;
    this.boss = null;
    this.modalOpen = false;
    this.dirty = true;
    $('#b-map').onclick = () => this.openMap();
    $('#b-pause').onclick = () => this.openPause();
    $('#b-char').onclick = () => this.openCharacter();
    $('#w-chip').onclick = () => this.openArsenal();
    document.querySelector('.hud-tl').onclick = () => this.openCharacter();
    $('#gold-chip').onclick = () => this.openTreasury();
    $('#men-chip').onclick = () => this.openCompany();
    this.mini.onclick = () => this.openMap();
    $('#objective').onclick = () => this.openQuest();
  }

  // ---------------------------------------------------------------- per frame
  update(dt) {
    const g = this.game, S = g.S, p = g.player;
    if (!p) return;
    const st = S.stats;
    $('#hp-fill').style.width = (100 * Math.max(0, p.hp) / p.max) + '%';
    $('#hp-num').textContent = `${Math.max(0, Math.ceil(p.hp))}/${p.max}`;
    $('#st-fill').style.width = (100 * p.stamina / p.staminaMax) + '%';
    $('#xp-fill').style.width = (100 * S.xp / g.xpNext()) + '%';
    $('#who').textContent = `${RANKS[S.rank]} ${S.name}`;
    $('#lvl').textContent = `Lv ${st.level}`;
    $('#gold').textContent = Math.floor(S.gold);
    $('#men').textContent = g.followers().length;
    const W = WEAPONS[S.weapon] || WEAPONS.sword;
    $('#w-icon').textContent = W.icon; $('#b-weapon').textContent = W.icon;
    $('#b-weapon').hidden = S.weapons.length < 2;
    $('#b-attack').textContent = W.ranged ? '🏹' : '⚔';
    $('#pts').hidden = !(S.points > 0); $('#pts').textContent = S.points;
    // boss bar
    const bb = $('#bossbar');
    if (this.boss && (!this.boss.alive || this.boss.state === 'dead')) this.boss = null;
    bb.hidden = !this.boss;
    if (this.boss) { $('#boss-name').textContent = this.boss.name || 'Champion'; $('#boss-fill').style.width = (100 * Math.max(0, this.boss.hp) / this.boss.max) + '%'; }
    // objective
    const obj = g.story.objective();
    const ob = $('#objective'), mk = $('#marker');
    if (obj) {
      $('#obj-text').textContent = obj.text;
      ob.hidden = false;
      const at = obj.at;
      if (at && at.x !== undefined) {
        const d = Math.hypot(at.x - p.x, at.z - p.z);
        $('#obj-dist').textContent = d > 8 ? `${Math.round(d)} paces` : '';
        tmp.set(at.x, g.heightAt(at.x, at.z) + 5, at.z).project(g.camera);
        const w = g.vw, h = g.vh;
        let sx = (tmp.x + 1) / 2 * w, sy = (1 - tmp.y) / 2 * h;
        const behind = tmp.z > 1;
        const m = 36;
        const off = behind || sx < m || sx > w - m || sy < 110 || sy > h - m;
        if (behind) { sx = w - sx; sy = h - sy; }
        if (off) {
          const cx = w / 2, cy = h / 2;
          const ang = Math.atan2(sy - cy, sx - cx);
          const rx = w / 2 - m, ry = h / 2 - m - 40;
          const k = Math.min(Math.abs(rx / Math.cos(ang)), Math.abs(ry / Math.sin(ang)));
          sx = cx + Math.cos(ang) * k; sy = cy + Math.sin(ang) * k + 20;
          mk.className = 'marker edge'; mk.style.setProperty('--rot', (ang * 180 / Math.PI + 90) + 'deg');
        } else mk.className = 'marker';
        mk.hidden = d < 3;
        mk.style.transform = `translate(${sx.toFixed(0)}px, ${sy.toFixed(0)}px)`;
      } else { mk.hidden = true; $('#obj-dist').textContent = ''; }
    } else { ob.hidden = true; mk.hidden = true; }
    // capture status at an enemy banner
    const cb = $('#capbox'), ci = this.capInfo;
    if (ci && g.time - (this.capInfoT || 0) < 0.4) {
      cb.hidden = false;
      const txt = ci.near > 0 ? `⚔ ${ci.name}: defeat the ${ci.near} defender${ci.near > 1 ? 's' : ''} by the banner` : ci.inRing ? `⚑ Taking ${ci.name}...` : `⚑ ${ci.name}: stand in the ring at the banner to take it`;
      cb.innerHTML = `<span>${esc(txt)}</span>${ci.prog > 0 ? `<i style="width:${Math.round(ci.prog * 100)}%"></i>` : ''}`;
      cb.classList.toggle('go', ci.near === 0);
    } else cb.hidden = true;
    // use prompt
    const it = g.nearInteract;
    const ub = $('#b-use');
    ub.hidden = !it; if (it) $('#use-label').textContent = it.label;
    $('#use-hint').hidden = !it || g.touch; if (it) $('#use-hint').textContent = `F · ${it.label}`;
    this.drawMini();
  }

  ownerRGB(id) {
    const g = this.game, t = g.S.terr[id];
    const c = rgb(t.owner === 'player' ? g.playerColor() : houseColor(t.owner));
    return [c[0] * 0.45 + 120, c[1] * 0.45 + 115, c[2] * 0.45 + 95];
  }
  paintIsle() {
    const ctx = this.isle.getContext('2d');
    paintIslandHD(ctx, this.isle.width, this.isle.height, s => s.wild ? [96, 88, 80] : this.ownerRGB(s.id));
    this.dirty = false;
  }

  // icons, armies, lairs and the knight, drawn over the painted island
  drawLayer(c, w, h, big) {
    const g = this.game, p = g.player, S = g.S;
    const X = x => (x + W / 2) / W * w, Z = z => (z + D / 2) / D * h;
    const k = big ? 2.5 : 0.8;
    const hexOf = id => S.terr[id].owner === 'player' ? '#' + g.playerColor().toString(16).padStart(6, '0') : HOUSES[S.terr[id].owner].color;
    // the Crownfell
    c.font = `${Math.round(12 * k)}px serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    // lairs
    for (const l of g.world.lairs) {
      const x = X(l.x), y = Z(l.z), r = 5 * k;
      c.fillStyle = l.cleared ? 'rgba(80,70,60,.6)' : '#5a2a7a'; c.strokeStyle = '#f4ead0'; c.lineWidth = 1.2 * k;
      c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke();
      c.fillStyle = '#fff'; c.font = `${Math.round(7 * k)}px sans-serif`; c.fillText(l.cleared ? '✓' : '☠', x, y + 0.5);
    }
    // strongholds
    for (const s of SITES) {
      if (s.wild) continue;
      const x = X(s.x), y = Z(s.z), col = hexOf(s.id);
      c.fillStyle = col; c.strokeStyle = '#1b1510'; c.lineWidth = 1.2 * k;
      c.beginPath();
      if (s.seat) {
        const u = 3.2 * k;
        c.moveTo(x - 2 * u, y + 1.4 * u); c.lineTo(x - 2 * u, y - 1.2 * u); c.lineTo(x - 1.2 * u, y - 1.2 * u); c.lineTo(x - 1.2 * u, y - 0.4 * u);
        c.lineTo(x - 0.4 * u, y - 0.4 * u); c.lineTo(x - 0.4 * u, y - 1.8 * u); c.lineTo(x + 0.4 * u, y - 1.8 * u); c.lineTo(x + 0.4 * u, y - 0.4 * u);
        c.lineTo(x + 1.2 * u, y - 0.4 * u); c.lineTo(x + 1.2 * u, y - 1.2 * u); c.lineTo(x + 2 * u, y - 1.2 * u); c.lineTo(x + 2 * u, y + 1.4 * u); c.closePath();
      } else { const u = 2.6 * k; c.moveTo(x - u, y + 1.3 * u); c.lineTo(x - u, y - 0.8 * u); c.lineTo(x, y - 1.6 * u); c.lineTo(x + u, y - 0.8 * u); c.lineTo(x + u, y + 1.3 * u); c.closePath(); }
      c.fill(); c.stroke();
      if (big) {
        c.font = `700 ${Math.round(8.5 * k)}px system-ui, sans-serif`;
        c.lineWidth = 5; c.strokeStyle = 'rgba(244,234,208,.9)'; c.fillStyle = '#1b1510';
        const label = `${s.name} · ${S.terr[s.id].garrison}`;
        c.strokeText(label, x, y + 9 * k); c.fillText(label, x, y + 9 * k);
      }
    }
    // armies on the march
    for (const b of g.conquest.bands) {
      const to = siteById[b.to], x = X(b.x), y = Z(b.z), a = Math.atan2(Z(to.z) - y, X(to.x) - x);
      if (big) { c.strokeStyle = HOUSES[b.house].color; c.lineWidth = 2; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(x, y); c.lineTo(X(to.x), Z(to.z)); c.stroke(); c.setLineDash([]); }
      c.save(); c.translate(x, y); c.rotate(a);
      c.fillStyle = HOUSES[b.house].color; c.strokeStyle = '#1b1510'; c.lineWidth = 1;
      c.beginPath(); c.moveTo(6 * k, 0); c.lineTo(-4 * k, 4 * k); c.lineTo(-2 * k, 0); c.lineTo(-4 * k, -4 * k); c.closePath(); c.fill(); c.stroke();
      c.restore();
    }
    // the quest marker
    const obj = g.story.objective();
    if (obj && obj.at && obj.at.x !== undefined) {
      const x = X(obj.at.x), y = Z(obj.at.z), r = (6 + Math.sin(g.time * 5) * 1.2) * k;
      c.strokeStyle = '#ffd24a'; c.lineWidth = 2 * k; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke();
    }
    // the knight, pointing the way you face
    c.save(); c.translate(X(p.x), Z(p.z)); c.rotate(-p.face + Math.PI);
    c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(0, -6 * k); c.lineTo(4 * k, 4 * k); c.lineTo(0, 2 * k); c.lineTo(-4 * k, 4 * k); c.closePath(); c.fill(); c.stroke();
    c.restore();
  }

  drawMini() {
    const c = this.mctx;
    const w = this.mini.width, h = this.mini.height;
    if (this.game.player.z < -300) return this.drawSkarrowMini(c, w, h);
    if (this.dirty) this.paintIsle();
    c.clearRect(0, 0, w, h);
    c.imageSmoothingEnabled = true;
    c.drawImage(this.isle, 0, 0, w, h);
    this.drawLayer(c, w, h, false);
  }

  // on Skarrow the minimap shows the cold isle, its forts and the Cinder Throne
  drawSkarrowMini(c, w, h) {
    const g = this.game, p = g.player, k = 0.8;
    if (!this.skImg) { this.skImg = document.createElement('canvas'); this.skImg.width = 150; this.skImg.height = 145; paintSkarrow(this.skImg.getContext('2d'), 150, 145); }
    const X = x => (x - SKARROW.x0) / SKARROW.W * w, Z = z => (z - SKARROW.z0) / SKARROW.D * h;
    c.clearRect(0, 0, w, h); c.drawImage(this.skImg, 0, 0, w, h);
    const st = (g.S.isle && g.S.isle.broken) || {};
    c.font = `${Math.round(9 * k)}px sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const f of SK_FORTS) {
      c.fillStyle = st[f.id] ? 'rgba(80,70,60,.8)' : '#c0401a'; c.strokeStyle = '#f4ead0'; c.lineWidth = 1;
      c.beginPath(); c.arc(X(f.x), Z(f.z), 5 * k, 0, 7); c.fill(); c.stroke();
      c.fillStyle = '#fff'; c.fillText(st[f.id] ? '✓' : '♦', X(f.x), Z(f.z) + 0.5);
    }
    const obj = g.story.objective();
    if (obj && obj.at && obj.at.x !== undefined && obj.at.z < -300) { const r = (6 + Math.sin(g.time * 5) * 1.2) * k; c.strokeStyle = '#ffd24a'; c.lineWidth = 2 * k; c.beginPath(); c.arc(X(obj.at.x), Z(obj.at.z), r, 0, 7); c.stroke(); }
    c.save(); c.translate(X(p.x), Z(p.z)); c.rotate(-p.face + Math.PI);
    c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(0, -6 * k); c.lineTo(4 * k, 4 * k); c.lineTo(0, 2 * k); c.lineTo(-4 * k, 4 * k); c.closePath(); c.fill(); c.stroke();
    c.restore();
  }

  // ---------------------------------------------------------------- messages
  toast(text) {
    const el = document.createElement('div'); el.className = 'toast'; el.textContent = text;
    $('#toasts').appendChild(el); setTimeout(() => el.remove(), 3200);
    while ($('#toasts').children.length > 4) $('#toasts').firstChild.remove();
  }
  hint(text, secs = 3) {
    const el = $('#hint'); el.textContent = text; el.hidden = false; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    clearTimeout(this.hintT); this.hintT = setTimeout(() => { el.hidden = true; }, secs * 1000);
  }
  banner(text) {
    const el = $('#banner'); el.innerHTML = `<span>${esc(text)}</span>`; el.hidden = false;
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    clearTimeout(this.banT); this.banT = setTimeout(() => { el.hidden = true; }, 2600);
  }
  alert(text) { this.toast('⚔ ' + text); this.game.audio.play('horn'); }
  bossBar(u) { this.boss = u; }

  // short spoken lines, one at a time. Resolves with the chosen index (or -1).
  dialog(lines, choices) {
    const g = this.game;
    return new Promise(resolve => {
      const box = $('#dialog');
      let i = 0;
      g.pauseWorld(true);
      const show = () => {
        const l = lines[i];
        const last = i === lines.length - 1;
        box.innerHTML = `<div class="dlg"><div class="who">${esc(l.who)}</div><p>${esc(l.text)}</p>
          ${last && choices ? `<div class="choices">${choices.map((c, k) => `<button class="btn ch" data-k="${k}">${esc(c)}</button>`).join('')}</div>` : `<button class="btn next">${last ? 'OK' : 'Next ▸'}</button>`}</div>`;
        box.hidden = false;
        const done = k => { box.hidden = true; box.innerHTML = ''; g.pauseWorld(false); g.audio.play('ui'); resolve(k); };
        const nx = box.querySelector('.next');
        if (nx) { nx.focus(); nx.onclick = () => { g.audio.play('ui'); if (last) done(-1); else { i++; show(); } }; }
        box.querySelectorAll('.ch').forEach(b => b.onclick = () => done(+b.dataset.k));
        const f = box.querySelector('.ch'); if (f) f.focus();
      };
      show();
    });
  }

  // full-screen captions for the big story moments
  caption(lines) {
    const g = this.game;
    return new Promise(resolve => {
      const el = $('#caption');
      let i = 0;
      g.pauseWorld(true);
      const show = () => {
        el.innerHTML = `<p>${esc(lines[i])}</p><span class="tap">tap to continue</span>`;
        el.hidden = false; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
      };
      const next = () => { i++; if (i >= lines.length) { el.hidden = true; el.onclick = null; removeEventListener('keydown', key); g.pauseWorld(false); resolve(); } else show(); };
      const key = e => { if (e.key === ' ' || e.key === 'Enter' || e.key === 'f') { e.preventDefault(); next(); } };
      el.onclick = next; addEventListener('keydown', key);
      show();
    });
  }

  // ---------------------------------------------------------------- panels
  panel(html, cls = '') {
    const el = $('#panel');
    el.innerHTML = `<div class="sheet ${cls}">${html}</div>`;
    // re-rendering an open panel (muster, arsenal...) must not pause the world a second time,
    // or closing it leaves the pause count above zero and the player frozen
    el.hidden = false; if (!this.modalOpen) { this.modalOpen = true; this.game.pauseWorld(true); }
    el.onclick = e => { if (e.target === el) this.close(); };
    const x = el.querySelector('.close'); if (x) x.onclick = () => this.close();
    return el.querySelector('.sheet');
  }
  close() { const el = $('#panel'); el.hidden = true; el.innerHTML = ''; if (this.modalOpen) { this.modalOpen = false; this.game.pauseWorld(false); } }

  openMuster(id) {
    const g = this.game, S = g.S, t = S.terr[id], s = siteById[id], st = S.stats;
    const cap = g.followerCap(), men = g.followers().length;
    const smith = s.seat || id === g.holdingId() || bl(t, 'castle');
    const bk = bl(t, 'barracks');
    const troop = (k, n, d) => `<button class="tile" data-a="recruit:${k}" ${S.gold < g.troopCost(k) || men >= cap ? 'disabled' : ''}><b>${n}</b><small>${g.troopCost(k)} gold · ${d} · ${men}/${cap} follow you</small></button>`;
    const builds = Object.entries(BUILDINGS).filter(([k, B]) => !(B.keepOnly && s.seat)).map(([k, B]) => {
      const lvl = bl(t, k), cb = g.conquest.canBuild(id, k), c = cb.ok ? g.price(cb.cost) : 0;
      const stars = B.max > 1 ? ' ' + '★'.repeat(lvl) + '☆'.repeat(B.max - lvl) : '';
      return `<button class="tile" data-a="build:${k}" ${!cb.ok || S.gold < c ? 'disabled' : ''}><b>${B.icon} ${B.name}${stars}</b><small>${cb.ok ? `${c} gold · ${B.desc[lvl]}` : lvl >= B.max ? B.desc[B.max - 1] : cb.why}</small></button>`;
    }).join('');
    const up = [
      ['sword', 'Weapon forging', 'More damage with every weapon'], ['armor', 'Armour', '+20 health'], ['shield', 'Shield', '+20 stamina, stronger blocks'], ['boots', 'Riding boots', 'Faster on your feet']
    ];
    const cost = k => g.price(g.smithBase(st[k]));
    const sh = this.panel(`
      <button class="close" aria-label="Close">✕</button>
      <p class="eyebrow">Your banner</p>
      <h2>${esc(s.name)}</h2>
      <p class="sub">Garrison ${t.garrison}/${g.conquest.garrisonCap(t)} · walls ${['none', 'palisade', 'stone'][t.fort]} · ${Math.round(s.income * 3 * (1 + 0.45 * bl(t, 'market')))} gold per tithe</p>
      <div class="grid">
        <button class="tile" data-a="rest"><b>Rest</b><small>Heal to full</small></button>
        ${troop('man', 'Recruit a man-at-arms', 'sword and shield')}
        ${bk >= 1 ? troop('archer', 'Recruit an archer', 'shoots from range') : ''}
        ${bk >= 2 ? troop('knight', 'Recruit a knight', 'heavy plate, hits hard') : ''}
        <button class="tile" data-a="reinforce" ${S.gold < 25 ? 'disabled' : ''}><b>Reinforce garrison</b><small>25 gold · +3 defenders</small></button>
        <button class="tile" data-a="fortify" ${S.gold < 60 || t.fort >= 2 ? 'disabled' : ''}><b>Fortify walls</b><small>${t.fort >= 2 ? 'Stone walls' : t.fort ? '60 gold · stone walls, tougher defenders' : '60 gold · tougher defenders'}</small></button>
      </div>
      <p class="eyebrow">Build</p><div class="grid">${builds}</div>
      ${smith ? `<p class="eyebrow">Armoury</p><div class="grid">${Object.entries(WEAPONS).filter(([k]) => k !== 'sword').map(([k, w]) => {
        const own = S.weapons.includes(k), locked = w.rank && S.rank < w.rank, c = g.price(w.cost);
        return `<button class="tile" data-w="${k}" ${own ? (S.weapon === k ? 'disabled' : '') : (S.gold < c || locked ? 'disabled' : '')}><b>${w.icon} ${w.name}</b><small>${own ? (S.weapon === k ? 'Equipped' : 'Owned · tap to equip') : locked ? 'Sold to Lords and above' : `${c} gold · ${w.note}`}</small></button>`;
      }).join('')}</div>
      <p class="eyebrow">Smithy</p><div class="grid">${up.map(([k, n, d]) => `<button class="tile" data-u="${k}" ${st[k] >= 5 || S.gold < cost(k) ? 'disabled' : ''}><b>${n} ${'★'.repeat(st[k])}${'☆'.repeat(5 - st[k])}</b><small>${st[k] >= 5 ? 'Mastered' : `${cost(k)} gold · ${d}`}</small></button>`).join('')}</div>` : '<p class="sub">A smithy stands at your first holding and at every great castle you hold.</p>'}
    `, 'muster');
    sh.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { g.musterAction(id, b.dataset.a); this.openMuster(id); });
    sh.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { g.upgrade(b.dataset.u, g.smithBase(st[b.dataset.u])); this.openMuster(id); });
    sh.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { const k = b.dataset.w; if (S.weapons.includes(k)) g.equip(k); else g.buyWeapon(k); this.openMuster(id); });
  }

  openCharacter() {
    const g = this.game, S = g.S, p = g.player;
    if (this.modalOpen) this.close();
    const A = [
      ['prowess', 'Prowess', '⚔', '+6% damage and quicker strikes per point. A wider parry window.'],
      ['fortitude', 'Fortitude', '🛡', '+12 health and +8 stamina per point. Faster stamina recovery.'],
      ['command', 'Command', '⚑', 'Lead more men (+1 per 2 points). Your men hit harder, garrisons grow faster, recruits cost less.'],
      ['honor', 'Honor', '✦', 'Larger tithes, lower prices, and lands surrender faster when you stand at their banner.']
    ];
    const W = WEAPONS[S.weapon];
    const sh = this.panel(`
      <button class="close" aria-label="Close">✕</button>
      <p class="eyebrow">${RANKS[S.rank]} · level ${S.stats.level}</p>
      <h2>${esc(S.name)}</h2>
      <p class="sub">${p.max} health · ${p.staminaMax} stamina · ${g.followers().length}/${g.followerCap()} men · wielding the ${W.name}</p>
      <p class="pts-line">${S.points > 0 ? `<b>${S.points}</b> point${S.points > 1 ? 's' : ''} to spend. You earn 1 each level and 2 each new rank.` : 'You earn 1 point each level and 2 each new rank.'}</p>
      <div class="attrs">${A.map(([k, n, ic, d]) => `
        <div class="attr"><span class="ic">${ic}</span><div class="ad"><b>${n} <span class="lv">${S.attr[k]}/10</span></b><small>${d}</small>
          <span class="dots">${Array.from({ length: 10 }, (_, i) => `<i class="${i < S.attr[k] ? 'on' : ''}"></i>`).join('')}</span></div>
          <button class="plus" data-k="${k}" ${S.points > 0 && S.attr[k] < 10 ? '' : 'disabled'} aria-label="Raise ${n}">+</button></div>`).join('')}</div>
      <p class="eyebrow">Weapons</p>
      <div class="weps">${S.weapons.map((k, i) => `<button class="wep ${S.weapon === k ? 'on' : ''}" data-w="${k}"><span>${WEAPONS[k].icon}</span><small>${i + 1} · ${WEAPONS[k].name}</small></button>`).join('')}</div>
      <p class="sub small">Buy new weapons and forge better ones at the smithy by your banners.</p>`, 'char');
    sh.querySelectorAll('.plus').forEach(b => b.onclick = () => { g.spendPoint(b.dataset.k); this.openCharacter(); });
    sh.querySelectorAll('.wep').forEach(b => b.onclick = () => { g.equip(b.dataset.w); this.openCharacter(); });
  }

  openMap() {
    const g = this.game, S = g.S;
    if (this.modalOpen) return this.close();
    if (this.dirty) this.paintIsle();
    const sh = this.panel(`
      <button class="close" aria-label="Close">✕</button>
      <div class="map-head"><h2>Hallowmere</h2><span class="sub">${S.act >= 2 ? 'Tap one of your castles to ride there.' : 'The isle of six houses.'}</span></div>
      <div class="map-wrap"><canvas id="bigmap" width="880" height="1144"></canvas></div>
      <div class="legend">${Object.entries(HOUSES).filter(([k]) => k !== 'wild' && k !== 'player').map(([k, h]) => `<span><i style="background:${h.color}"></i>${h.short}${S.patron && g.conquest.allied('player', k) ? ' (ally)' : ''}</span>`).join('')}<span><i style="background:#${g.playerColor().toString(16).padStart(6, '0')}"></i>You</span><span><i style="background:#5a2a7a"></i>Monster lair</span></div>
    `, 'map');
    const cv = sh.querySelector('#bigmap'), c = cv.getContext('2d');
    c.imageSmoothingEnabled = true;
    c.drawImage(this.isle, 0, 0, cv.width, cv.height);
    // region names
    c.font = 'italic 600 46px Cinzel, Georgia, serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(27,21,16,.35)';
    const MAPR = globalThis.OB.MAP.REGIONS;
    for (const [k, r] of Object.entries(MAPR)) { if (k === 'crownfell') continue; c.fillText(r.name.replace('The ', '').toUpperCase(), r.label[0] / 1000 * cv.width, r.label[1] / 1300 * cv.height); }
    this.drawLayer(c, cv.width, cv.height, true);
    // compass
    c.save(); c.translate(cv.width - 70, cv.height - 80); c.fillStyle = '#a8351b'; c.strokeStyle = '#1b1510'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, -40); c.lineTo(9, 0); c.lineTo(0, 40); c.lineTo(-9, 0); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#1b1510'; c.font = '700 20px Cinzel, serif'; c.fillText('N', 0, -48); c.restore();
    cv.onclick = e => {
      if (S.act < 2) return;
      const mx = e.offsetX / cv.clientWidth * W - W / 2, mz = e.offsetY / cv.clientHeight * D - D / 2;
      for (const s of SITES) {
        if (s.wild || S.terr[s.id].owner !== 'player') continue;
        if (Math.hypot(s.x - mx, s.z - mz) < 12) { this.close(); g.travel(s.id); return; }
      }
    };
  }

  openTreasury() {
    const g = this.game, S = g.S;
    const mine = g.conquest.owned('player');
    const per = mine.reduce((sum, id) => sum + siteById[id].income * 3, 0);
    const sh = this.panel(`
      <button class="close" aria-label="Close">✕</button>
      <p class="eyebrow">Treasury</p><h2>${Math.floor(S.gold)} gold</h2>
      <p class="sub">${mine.length ? `Your lands pay <b>${Math.round(per * g.titheMul())} gold</b> every ${20} seconds${g.attr('honor') ? ` (Honor adds ${Math.round((g.titheMul() - 1) * 100)}%)` : ''}.` : 'You hold no land yet. Gold comes from foes, treasure and quests.'}</p>
      ${mine.length ? `<div class="rows">${mine.map(id => `<div><span>${esc(siteById[id].name)}${siteById[id].seat ? ' ♜' : ''}</span><b>${siteById[id].income * 3} · garrison ${S.terr[id].garrison}</b></div>`).join('')}</div>` : ''}
      <p class="sub small">Spend gold at your banners: men-at-arms, weapons, armour and walls.</p>`);
  }

  openCompany() {
    const g = this.game, S = g.S;
    const men = g.followers();
    const ed = g.units.find(u => u.isEdric && u.alive);
    this.panel(`
      <button class="close" aria-label="Close">✕</button>
      <p class="eyebrow">Your company</p><h2>${men.length} of ${g.followerCap()} men-at-arms</h2>
      <div class="rows">
        ${S.flags.edricJoined ? `<div><span>Ser Edric Vane</span><b>${ed ? `${Math.ceil(ed.hp)}/${ed.max}` : S.flags.edricDown ? 'Wounded. Rest at a banner.' : 'Away'}</b></div>` : ''}
        ${men.map((m, i) => `<div><span>${{ archer: 'Archer', knight: 'Knight' }[m.fkind] || 'Man-at-arms'} ${i + 1}</span><b>${Math.ceil(m.hp)}/${m.max}</b></div>`).join('') || '<div><span>No men yet</span><b></b></div>'}
      </div>
      <p class="sub small">Recruit men at any of your banners (${g.recruitCost()} gold each). Build barracks to train archers and knights and to lead more men. Command raises how many follow you and how hard they hit.</p>`);
  }

  openArsenal() {
    const g = this.game, S = g.S;
    const sh = this.panel(`
      <button class="close" aria-label="Close">✕</button>
      <p class="eyebrow">Arsenal</p><h2>${WEAPONS[S.weapon].icon} ${WEAPONS[S.weapon].name}</h2>
      <p class="sub">Weapon forging ${'★'.repeat(S.stats.sword)}${'☆'.repeat(5 - S.stats.sword)} · hold attack to charge a spinning sweep</p>
      <div class="weps">${Object.entries(WEAPONS).map(([k, w]) => { const own = S.weapons.includes(k); return `<button class="wep ${S.weapon === k ? 'on' : ''}" data-w="${k}" ${own ? '' : 'disabled'}><span>${w.icon}</span><small>${w.name}</small><small class="note">${own ? w.note : `Not owned · ${g.price(w.cost)} gold at the armoury`}</small></button>`; }).join('')}</div>`, 'arsenal');
    sh.querySelectorAll('.wep[data-w]').forEach(b => b.onclick = () => { g.equip(b.dataset.w); this.openArsenal(); });
  }

  openQuest() {
    const g = this.game, S = g.S;
    const obj = g.story.objective();
    const cleared = g.world.lairs.filter(l => l.cleared).length;
    this.panel(`
      <button class="close" aria-label="Close">✕</button>
      <p class="eyebrow">Quest · Act ${S.act}</p><h2>${esc(obj ? obj.text : 'Explore Hallowmere')}</h2>
      <p class="sub">Lands held: ${g.conquest.owned('player').length} · Lairs cleared: ${cleared}/${g.world.lairs.length} · Foes felled: ${S.kills || 0}</p>
      <p class="sub small">Side quest: monster lairs (☠ on the map) hide a chest. The first time you clear each one, it gives a Rune of Power worth +1 attribute point.</p>
      ${(S.chron || []).length ? `<p class="eyebrow">Your story so far</p><ol class="chron">${S.chron.map(l => `<li>${esc(l)}</li>`).join('')}</ol>` : ''}`);
  }

  openPause() {
    const g = this.game;
    if (this.modalOpen) return this.close();
    const sh = this.panel(`
      <button class="close" aria-label="Close">✕</button>
      <p class="eyebrow">Paused</p>
      <h2>Oathbound</h2>
      <div class="col">
        <button class="btn primary" data-a="resume">Resume</button>
        <button class="btn" data-a="music">Music: ${g.audio.musicOn ? 'on' : 'off'}</button>
        <button class="btn" data-a="cam">Camera: ${g.camMode === 'near' ? 'close (behind the shoulder)' : 'high (overhead)'}</button>
        <label class="slider">Look sensitivity <output data-a="sensv">${g.input.sens.toFixed(1)}</output><input type="range" min="0.2" max="3" step="0.1" value="${g.input.sens}" data-a="sens"></label>
        <button class="btn" data-a="inv">Invert look up/down: ${g.input.invertY ? 'on' : 'off'}</button>
        <button class="btn" data-a="title">Save and quit to title</button>
      </div>
      <div class="controls"><b>Keyboard and mouse</b> Move WASD · Look: move the mouse over the world, or click to lock it to the camera (Esc frees it) · Attack J / left-click · Block K / right-click · Roll Space · Sprint Shift · Use F · Map M · Character C · Weapons 1–5 or R · Turn camera Q/E · Zoom wheel · Camera view V<br><b>Touch</b> Stick to move · drag one finger on the world to look · ⚔ attack (tap fast for a combo) · 🛡 hold to block · ↻ roll · weapon button switches · pinch to zoom</div>
    `);
    sh.querySelector('[data-a="resume"]').onclick = () => this.close();
    sh.querySelector('[data-a="music"]').onclick = e => { g.audio.setMusic(!g.audio.musicOn); e.target.textContent = `Music: ${g.audio.musicOn ? 'on' : 'off'}`; };
    sh.querySelector('[data-a="cam"]').onclick = e => { g.setCamMode(g.camMode === 'near' ? 'high' : 'near'); e.target.textContent = `Camera: ${g.camMode === 'near' ? 'close (behind the shoulder)' : 'high (overhead)'}`; };
    const sens = sh.querySelector('[data-a="sens"]');
    sens.oninput = () => { g.input.setSens(+sens.value); sh.querySelector('[data-a="sensv"]').textContent = (+sens.value).toFixed(1); };
    sh.querySelector('[data-a="inv"]').onclick = e => { g.input.setInvertY(!g.input.invertY); e.target.textContent = `Invert look up/down: ${g.input.invertY ? 'on' : 'off'}`; };
    sh.querySelector('[data-a="title"]').onclick = () => { g.save(); location.reload(); };
  }

  title(hasSave, onNew, onContinue) {
    const el = $('#title');
    el.hidden = false;
    el.innerHTML = `
      <div class="title-card">
        <p class="eyebrow">The isle of Hallowmere</p>
        <h1>Oathbound</h1>
        <p class="tag">Rise from squire to king. Conquer the island. Slay the Wyrm.</p>
        ${hasSave ? '<button class="btn primary big" id="t-cont">Continue</button>' : ''}
        <div class="newrow">
          <input id="t-name" maxlength="16" placeholder="Your name" value="Wren" aria-label="Your name">
          <button class="btn ${hasSave ? '' : 'primary'} big" id="t-new">${hasSave ? 'New game' : 'Begin'}</button>
        </div>
        <p class="small">Best with sound on · WASD + J/K/Space, or touch</p>
      </div>`;
    const cont = el.querySelector('#t-cont');
    if (cont) cont.onclick = () => { el.hidden = true; onContinue(); };
    el.querySelector('#t-new').onclick = () => {
      const v = el.querySelector('#t-name').value.replace(/[^\p{L}\p{M}' -]/gu, '').trim().slice(0, 16) || 'Wren';
      el.hidden = true; onNew(v[0].toUpperCase() + v.slice(1));
    };
  }

  ending() {
    const g = this.game, S = g.S;
    const mins = Math.round((S.playTime || 0) / 60);
    this.panel(`
      <p class="eyebrow">The end</p>
      <h2>${esc(S.name)}, King of Two Isles</h2>
      <ol class="chron">${(S.chron || []).map(l => `<li>${esc(l)}</li>`).join('')}</ol>
      <p class="sub">Level ${S.stats.level} · ${g.conquest.owned('player').length} lands · ${S.kills} foes felled · ${mins} minutes</p>
      <p>Play again and serve another house: a different holding, different allies, a different war.</p>
      <div class="col"><button class="btn primary" id="e-new">New game</button></div>`, 'ending');
    $('#e-new').onclick = () => { localStorage.removeItem('oathbound.v2'); location.reload(); };
  }
}
