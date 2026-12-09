// Oathbound — keyboard, mouse and touch input, merged into one state object.
export class Input {
  constructor() {
    this.keys = new Set();
    this.state = { mx: 0, mz: 0, attackPressed: false, rollPressed: false, usePressed: false, block: false, sprint: false };
    this.pressed = { attack: false, roll: false, use: false, map: false, pause: false };
    this.yawAcc = 0; this.pitchAcc = 0; this.zoomAcc = 1;
    // mouse look: the game sets lookOK when the close camera is on and nothing is open
    this.lookOK = false; this.unlockAt = -1e9;
    try { this.sens = +localStorage.getItem('oathbound.sens') || 1; this.invertY = localStorage.getItem('oathbound.invertY') === '1'; } catch (e) { this.sens = 1; this.invertY = false; } this.touches = new Map(); this.gesture = null;
    this.stick = { x: 0, z: 0, id: null };
    this.touchBlock = false; this.mouseBlock = false;
    this.enabled = true;
    addEventListener('keydown', e => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      const k = e.key.toLowerCase();
      if (!this.keys.has(k)) {
        if (k === 'j') this.pressed.attack = true;
        if (k === ' ' || k === 'l') this.pressed.roll = true;
        if (k === 'f' || k === 'enter') this.pressed.use = true;
        if (k === 'c') this.pressed.char = true;
        if (k === 'r') this.pressed.weaponNext = true;
        if (k >= '1' && k <= '5') this.pressed.slot = +k - 1;
        if (k === 'm' || k === 'tab') this.pressed.map = true;
        if (k === 'v') this.pressed.view = true;
        // Esc first frees a captured mouse; only a second Esc opens the pause menu
        if (k === 'p' || (k === 'escape' && !this.locked() && performance.now() - this.unlockAt > 300)) this.pressed.pause = true;
      }
      this.keys.add(k);
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(k)) e.preventDefault();
    });
    addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => { this.keys.clear(); this.mouseBlock = false; });
  }

  locked() { return !!this.canvas && document.pointerLockElement === this.canvas; }
  lockMouse() { if (this.canvas && this.canvas.requestPointerLock && !this.locked()) { try { const r = this.canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) { /* not allowed here */ } } }
  freeMouse() { if (this.locked()) document.exitPointerLock(); }
  setSens(v) { this.sens = v; try { localStorage.setItem('oathbound.sens', String(v)); } catch (e) { /* storage unavailable */ } }
  setInvertY(v) { this.invertY = v; try { localStorage.setItem('oathbound.invertY', v ? '1' : '0'); } catch (e) { /* storage unavailable */ } }

  bindCanvas(canvas) {
    this.canvas = canvas;
    document.addEventListener('pointerlockchange', () => {
      if (!this.locked()) { this.unlockAt = performance.now(); this.mouseAttack = false; this.mouseBlock = false; }
      else { this.lockFailed = false; if (this.onLock) this.onLock(); }
    });
    // some browsers refuse the capture (or need a moment after Esc); free look still works
    document.addEventListener('pointerlockerror', () => { this.lockFailed = true; });
    canvas.addEventListener('mousedown', e => {
      // the first click captures the mouse (and does not swing)
      if (e.button === 0 && this.lookOK && !this.locked() && !this.touchedRecently()) { e.preventDefault(); this.lockMouse(); return; }
      if (e.button === 0) { this.pressed.attack = true; this.mouseAttack = true; }
      if (e.button === 2) this.mouseBlock = true;
      if (e.button === 1) { e.preventDefault(); this.midDrag = e.clientX; }
    });
    addEventListener('mousemove', e => {
      if (this.locked()) {
        const k = 0.0022 * this.sens;
        this.yawAcc -= e.movementX * k;
        this.pitchAcc += e.movementY * k * (this.invertY ? -1 : 1);
        return;
      }
      if (this.midDrag != null) { this.yawAcc -= (e.clientX - this.midDrag) * 0.008; this.midDrag = e.clientX; return; }
      // not captured yet: moving the mouse over the world still steers the camera,
      // it just stops at the edge of the screen until you click to capture it
      if (this.lookOK && e.target === canvas && !this.touchedRecently() && Math.abs(e.movementX) + Math.abs(e.movementY) < 200) {
        const k = 0.0022 * this.sens;
        this.yawAcc -= e.movementX * k;
        this.pitchAcc += e.movementY * k * (this.invertY ? -1 : 1);
      }
    });
    addEventListener('mouseup', e => { if (e.button === 1) this.midDrag = null; });
    canvas.addEventListener('wheel', e => { e.preventDefault(); this.zoomAcc *= Math.exp(e.deltaY * 0.0012); }, { passive: false });
    // two fingers on the world: twist to turn the camera, pinch to zoom. No panning.
    const info = () => {
      const [a, b] = [...this.touches.values()];
      return { ang: Math.atan2(b.y - a.y, b.x - a.x), dist: Math.hypot(b.x - a.x, b.y - a.y) };
    };
    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'touch') return;
      this.lastTouch = performance.now();
      this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.touches.size === 2) this.gesture = info();
    });
    canvas.addEventListener('pointermove', e => {
      if (!this.touches.has(e.pointerId)) return;
      const prev = this.touches.get(e.pointerId);
      this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
      this.lastTouch = performance.now();
      // one finger dragged across the world steers the camera. The stick and the
      // buttons are their own elements, so their touches never reach this.
      if (this.touches.size === 1) {
        let dx = e.clientX - prev.x, dy = e.clientY - prev.y;
        if (document.body.classList.contains('rot')) [dx, dy] = [dy, -dx];
        const k = 0.006 * this.sens;
        this.yawAcc -= dx * k;
        this.pitchAcc += dy * k * (this.invertY ? -1 : 1);
      }
      if (this.touches.size === 2 && this.gesture) {
        const now = info();
        let da = now.ang - this.gesture.ang;
        if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2;
        this.yawAcc += da;
        if (this.gesture.dist > 10 && now.dist > 10) this.zoomAcc *= this.gesture.dist / now.dist;
        this.gesture = now;
      }
    });
    const up = e => { this.touches.delete(e.pointerId); this.gesture = this.touches.size === 2 ? info() : null; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    addEventListener('mouseup', e => { if (e.button === 2) this.mouseBlock = false; if (e.button === 0) this.mouseAttack = false; });
    canvas.addEventListener('contextmenu', e => e.preventDefault());
  }

  bindTouch(root) {
    const pad = root.querySelector('#stick'), knob = root.querySelector('#knob');
    const R = 48;
    const setKnob = () => { knob.style.transform = `translate(${this.stick.x * R}px, ${this.stick.z * R}px)`; };
    const move = t => {
      const r = pad.getBoundingClientRect();
      const dx = t.clientX - (r.left + r.width / 2), dy = t.clientY - (r.top + r.height / 2);
      // when the game is drawn turned 90°, screen right is the game's up
      const rot = document.body.classList.contains('rot');
      let x = (rot ? dy : dx) / R, z = (rot ? -dx : dy) / R;
      const m = Math.hypot(x, z); if (m > 1) { x /= m; z /= m; }
      this.stick.x = x; this.stick.z = z; setKnob();
    };
    pad.addEventListener('touchstart', e => { e.preventDefault(); const t = e.changedTouches[0]; this.stick.id = t.identifier; move(t); }, { passive: false });
    pad.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) if (t.identifier === this.stick.id) move(t); }, { passive: false });
    const end = e => { for (const t of e.changedTouches) if (t.identifier === this.stick.id) { this.stick = { x: 0, z: 0, id: null }; setKnob(); } };
    pad.addEventListener('touchend', end); pad.addEventListener('touchcancel', end);
    const btn = (sel, down, up) => {
      const el = root.querySelector(sel);
      el.addEventListener('touchstart', e => { e.preventDefault(); el.classList.add('down'); down(); }, { passive: false });
      el.addEventListener('touchend', e => { e.preventDefault(); el.classList.remove('down'); up && up(); }, { passive: false });
      el.addEventListener('mousedown', e => { e.preventDefault(); down(); });
      el.addEventListener('mouseup', () => up && up());
    };
    btn('#b-attack', () => { this.pressed.attack = true; this.touchAttack = true; }, () => { this.touchAttack = false; });
    btn('#b-roll', () => { this.pressed.roll = true; });
    btn('#b-block', () => { this.touchBlock = true; }, () => { this.touchBlock = false; });
    btn('#b-use', () => { this.pressed.use = true; });
    btn('#b-weapon', () => { this.pressed.weaponNext = true; });
  }

  touchedRecently() { return performance.now() - (this.lastTouch || -1e9) < 800; }
  consumePitch() { const p = this.pitchAcc; this.pitchAcc = 0; return p; }
  consumeYaw() { const y = this.yawAcc; this.yawAcc = 0; return y; }
  consumeZoom() { const z = this.zoomAcc; this.zoomAcc = 1; return z; }

  // called once per frame
  poll() {
    const k = this.keys, s = this.state;
    let mx = 0, mz = 0;
    if (k.has('a') || k.has('arrowleft')) mx -= 1;
    if (k.has('d') || k.has('arrowright')) mx += 1;
    if (k.has('w') || k.has('arrowup')) mz -= 1;
    if (k.has('s') || k.has('arrowdown')) mz += 1;
    if (this.stick.id !== null) { mx = this.stick.x; mz = this.stick.z; }
    const on = this.enabled;
    s.mx = on ? mx : 0; s.mz = on ? mz : 0;
    s.attackPressed = on && this.pressed.attack;
    s.rollPressed = on && this.pressed.roll;
    s.usePressed = on && this.pressed.use;
    s.block = on && (k.has('k') || this.mouseBlock || this.touchBlock);
    s.attackHeld = on && (k.has('j') || this.mouseAttack || this.touchAttack);
    s.sprint = on && k.has('shift');
    s.mapPressed = this.pressed.map;
    s.pausePressed = this.pressed.pause;
    s.charPressed = !!this.pressed.char;
    s.viewPressed = !!this.pressed.view;
    s.weaponNext = on && !!this.pressed.weaponNext;
    s.weaponSlot = on && this.pressed.slot != null ? this.pressed.slot : null;
    s.turn = (k.has('q') ? -1 : 0) + (k.has('e') ? 1 : 0);
    this.pressed = { attack: false, roll: false, use: false, map: false, pause: false };
  }
}
