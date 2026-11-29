// Oathbound — HUD, minimap, war map, dialogs, menus.
import * as THREE from 'three';
import { SITES, siteById, paintIsland, W, D } from './terrain.js';
import { HOUSES, houseColor } from './conquest.js';
import { RANKS } from './story.js';
import { WEAPONS } from './units.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const rgb = n => [(n >> 16) & 255, (n >> 8) & 255, n & 255];
const tmp = new THREE.Vector3();

export class UI {
  constructor(game) {
    this.game = game;
    this.mini = $('#minimap'); this.mctx = this.mini.getContext('2d');
    this.isle = document.createElement('canvas'); this.isle.width = 200; this.isle.height = 260;
    this.boss = null;
    this.modalOpen = false;
    this.dirty = true;
    $('#b-map').onclick = () => this.openMap();
    $('#b-pause').onclick = () => this.openPause();
    $('#b-char').onclick = () => this.openCharacter();
    $('#w-chip').onclick = () => this.game.cycleWeapon(1);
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
    // use prompt
    const it = g.nearInteract;
    const ub = $('#b-use');
    ub.hidden = !it; if (it) $('#use-label').textContent = it.label;
    $('#use-hint').hidden = !it || g.touch; if (it) $('#use-hint').textContent = `F · ${it.label}`;
    this.drawMini();
  }

  paintIsle() {
    const g = this.game;
    const ctx = this.isle.getContext('2d');
    paintIsland(ctx, 200, 260, s => {
      if (s.wild) return [88, 80, 72];
      const t = g.S.terr[s.id];
      const c = rgb(t.owner === 'player' ? g.playerColor() : houseColor(t.owner));
      return [c[0] * 0.55 + 80, c[1] * 0.55 + 80, c[2] * 0.55 + 70];
    });
    this.dirty = false;
  }

  drawMini() {
    const g = this.game, p = g.player, c = this.mctx;
    if (this.dirty) this.paintIsle();
    const w = this.mini.width, h = this.mini.height;
    c.clearRect(0, 0, w, h);
    c.drawImage(this.isle, 0, 0, w, h);
    const X = x => (x + W / 2) / W * w, Z = z => (z + D / 2) / D * h;
    for (const s of SITES) {
      if (s.wild) continue;
      const t = g.S.terr[s.id];
      c.fillStyle = t.owner === 'player' ? '#' + g.playerColor().toString(16).padStart(6, '0') : HOUSES[t.owner].color;
      c.strokeStyle = '#f4ead0'; c.lineWidth = 1;
      c.beginPath(); c.arc(X(s.x), Z(s.z), s.seat ? 3.6 : 2.6, 0, 7); c.fill(); c.stroke();
    }
    for (const b of g.conquest.bands) {
      c.fillStyle = HOUSES[b.house].color; c.strokeStyle = '#000';
      c.beginPath(); c.moveTo(X(b.x), Z(b.z) - 4); c.lineTo(X(b.x) + 3.5, Z(b.z) + 3); c.lineTo(X(b.x) - 3.5, Z(b.z) + 3); c.closePath(); c.fill(); c.stroke();
    }
    const obj = g.story.objective();
    if (obj && obj.at && obj.at.x !== undefined) {
      c.strokeStyle = '#ffd24a'; c.lineWidth = 2;
      c.beginPath(); c.arc(X(obj.at.x), Z(obj.at.z), 5 + Math.sin(g.time * 5), 0, 7); c.stroke();
    }
    c.save(); c.translate(X(p.x), Z(p.z)); c.rotate(-p.face + Math.PI);
    c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(0, -6); c.lineTo(4, 4); c.lineTo(-4, 4); c.closePath(); c.fill(); c.stroke();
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
    el.hidden = false; this.modalOpen = true; this.game.pauseWorld(true);
    el.onclick = e => { if (e.target === el) this.close(); };
    const x = el.querySelector('.close'); if (x) x.onclick = () => this.close();
    return el.querySelector('.sheet');
  }
  close() { const el = $('#panel'); el.hidden = true; el.innerHTML = ''; this.modalOpen = false; this.game.pauseWorld(false); }

  openMuster(id) {
    const g = this.game, S = g.S, t = S.terr[id], s = siteById[id], st = S.stats;
    const cap = g.followerCap(), men = g.followers().length;
    const smith = s.seat || id === g.holdingId();
    const up = [
      ['sword', 'Weapon forging', 'More damage with every weapon'], ['armor', 'Armour', '+20 health'], ['shield', 'Shield', '+20 stamina, stronger blocks'], ['boots', 'Riding boots', 'Faster on your feet']
    ];
    const cost = k => g.price(40 * (st[k] + 1));
    const sh = this.panel(`
      <button class="close" aria-label="Close">✕</button>
      <p class="eyebrow">Your banner</p>
      <h2>${esc(s.name)}</h2>
      <p class="sub">Garrison ${t.garrison} · walls ${['none', 'palisade', 'stone'][t.fort]} · ${s.income * 3} gold per tithe</p>
      <div class="grid">
        <button class="tile" data-a="rest"><b>Rest</b><small>Heal to full</small></button>
        <button class="tile" data-a="recruit" ${S.gold < g.recruitCost() || men >= cap ? 'disabled' : ''}><b>Recruit a man-at-arms</b><small>${g.recruitCost()} gold · ${men}/${cap} follow you</small></button>
        <button class="tile" data-a="reinforce" ${S.gold < 25 ? 'disabled' : ''}><b>Reinforce garrison</b><small>25 gold · +3 defenders</small></button>
        <button class="tile" data-a="fortify" ${S.gold < 60 || t.fort >= 2 ? 'disabled' : ''}><b>Fortify walls</b><small>${t.fort >= 2 ? 'Walls at full strength' : '60 gold · tougher defenders'}</small></button>
      </div>
      ${smith ? `<p class="eyebrow">Armoury</p><div class="grid">${Object.entries(WEAPONS).filter(([k]) => k !== 'sword').map(([k, w]) => {
        const own = S.weapons.includes(k), locked = w.rank && S.rank < w.rank, c = g.price(w.cost);
        return `<button class="tile" data-w="${k}" ${own ? (S.weapon === k ? 'disabled' : '') : (S.gold < c || locked ? 'disabled' : '')}><b>${w.icon} ${w.name}</b><small>${own ? (S.weapon === k ? 'Equipped' : 'Owned · tap to equip') : locked ? 'Sold to Lords and above' : `${c} gold · ${w.note}`}</small></button>`;
      }).join('')}</div>
      <p class="eyebrow">Smithy</p><div class="grid">${up.map(([k, n, d]) => `<button class="tile" data-u="${k}" ${st[k] >= 5 || S.gold < cost(k) ? 'disabled' : ''}><b>${n} ${'★'.repeat(st[k])}${'☆'.repeat(5 - st[k])}</b><small>${st[k] >= 5 ? 'Mastered' : `${cost(k)} gold · ${d}`}</small></button>`).join('')}</div>` : '<p class="sub">A smithy stands at your first holding and at every great castle you hold.</p>'}
    `, 'muster');
    sh.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { g.musterAction(id, b.dataset.a); this.openMuster(id); });
    sh.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { g.upgrade(b.dataset.u, 40 * (st[b.dataset.u] + 1)); this.openMuster(id); });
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
      <p class="eyebrow">The isle of Hallowmere</p>
      <div class="map-wrap"><canvas id="bigmap" width="400" height="520"></canvas></div>
      <div class="legend">${Object.entries(HOUSES).filter(([k]) => k !== 'wild' && k !== 'player').map(([k, h]) => `<span><i style="background:${h.color}"></i>${h.short}${S.patron && g.conquest.allied('player', k) ? ' (ally)' : ''}</span>`).join('')}<span><i style="background:#${g.playerColor().toString(16).padStart(6, '0')}"></i>You</span></div>
      <p class="sub">${S.act >= 2 ? 'Tap one of your banners to ride there.' : ''}</p>
    `, 'map');
    const cv = sh.querySelector('#bigmap'), c = cv.getContext('2d');
    c.imageSmoothingEnabled = false;
    c.drawImage(this.isle, 0, 0, 400, 520);
    const X = x => (x + W / 2) / W * 400, Z = z => (z + D / 2) / D * 520;
    c.font = '600 11px system-ui, sans-serif'; c.textAlign = 'center';
    for (const s of SITES) {
      if (s.wild) continue;
      const t = S.terr[s.id];
      c.fillStyle = t.owner === 'player' ? '#' + g.playerColor().toString(16).padStart(6, '0') : HOUSES[t.owner].color;
      c.strokeStyle = '#fff8e0'; c.lineWidth = 2;
      c.beginPath(); c.arc(X(s.x), Z(s.z), s.seat ? 9 : 7, 0, 7); c.fill(); c.stroke();
      c.fillStyle = '#fff'; c.fillText(t.garrison, X(s.x), Z(s.z) + 4);
      c.fillStyle = '#1b1510'; c.strokeStyle = 'rgba(255,248,224,.85)'; c.lineWidth = 3;
      c.strokeText(s.name, X(s.x), Z(s.z) + 20); c.fillText(s.name, X(s.x), Z(s.z) + 20);
    }
    for (const b of g.conquest.bands) {
      const to = siteById[b.to];
      c.strokeStyle = HOUSES[b.house].color; c.lineWidth = 3; c.setLineDash([6, 4]);
      c.beginPath(); c.moveTo(X(b.x), Z(b.z)); c.lineTo(X(to.x), Z(to.z)); c.stroke(); c.setLineDash([]);
      c.fillStyle = HOUSES[b.house].color; c.beginPath(); c.arc(X(b.x), Z(b.z), 6, 0, 7); c.fill();
      c.fillStyle = '#fff'; c.fillText(b.size, X(b.x), Z(b.z) + 4);
    }
    const p = g.player;
    c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 2;
    c.beginPath(); c.arc(X(p.x), Z(p.z), 6, 0, 7); c.fill(); c.stroke();
    cv.onclick = e => {
      if (S.act < 2) return;
      // offsetX/Y are in the canvas's own (unrotated) coordinates
      const mx = e.offsetX / cv.clientWidth * 400, my = e.offsetY / cv.clientHeight * 520;
      for (const s of SITES) {
        if (s.wild || S.terr[s.id].owner !== 'player') continue;
        if (Math.hypot(X(s.x) - mx, Z(s.z) - my) < 14) { this.close(); g.travel(s.id); return; }
      }
    };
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
        <button class="btn" data-a="title">Save and quit to title</button>
      </div>
      <div class="controls"><b>Keyboard</b> Move WASD · Attack J / click · Block K / right-click · Roll Space · Sprint Shift · Use F · Map M · Character C · Weapons 1–5 or R · Turn camera Q/E or middle-drag · Zoom wheel<br><b>Touch</b> Stick to move · ⚔ attack (tap fast for a combo) · 🛡 hold to block · ↻ roll · weapon button switches · two fingers twist to turn, pinch to zoom</div>
    `);
    sh.querySelector('[data-a="resume"]').onclick = () => this.close();
    sh.querySelector('[data-a="music"]').onclick = e => { g.audio.setMusic(!g.audio.musicOn); e.target.textContent = `Music: ${g.audio.musicOn ? 'on' : 'off'}`; };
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
      <h2>${esc(S.name)} the Wyrmslayer</h2>
      <ol class="chron">${(S.chron || []).map(l => `<li>${esc(l)}</li>`).join('')}</ol>
      <p class="sub">Level ${S.stats.level} · ${g.conquest.owned('player').length} lands · ${S.kills} foes felled · ${mins} minutes</p>
      <p>Play again and serve another house: a different holding, different allies, a different war.</p>
      <div class="col"><button class="btn primary" id="e-new">New game</button></div>`, 'ending');
    $('#e-new').onclick = () => { localStorage.removeItem('oathbound.v2'); location.reload(); };
  }
}
