// Oathbound — every sound is synthesised in the browser. Nothing is sampled.
export class Audio {
  constructor() { this.ctx = null; this.on = true; this.musicOn = true; this.last = {}; }
  init() {
    if (this.ctx) return;
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ctx = null; return; }
    this.master = this.ctx.createGain(); this.master.gain.value = 0.5; this.master.connect(this.ctx.destination);
    this.sfx = this.ctx.createGain(); this.sfx.gain.value = 0.8; this.sfx.connect(this.master);
    this.music = this.ctx.createGain(); this.music.gain.value = 0.22; this.music.connect(this.master);
    this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.startMusic();
    this.watchBackground();
  }

  // Phones keep a home-screen app alive in the background, so silence
  // everything the moment the page is hidden and bring it back on return.
  watchBackground() {
    this.bg = document.hidden;
    const hide = () => {
      this.bg = true;
      if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
    };
    const show = () => {
      if (document.hidden) return;
      this.bg = false;
      if (this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed') this.ctx.resume().catch(() => {});
    };
    document.addEventListener('visibilitychange', () => (document.hidden ? hide() : show()));
    addEventListener('pagehide', hide);
    addEventListener('pageshow', show);
    // iOS can refuse to resume until the next touch, so retry on any tap.
    addEventListener('pointerdown', show, true);
    addEventListener('touchend', show, true);
    if (this.bg) hide();
  }
  setMusic(on) { this.musicOn = on; if (this.music) this.music.gain.value = on ? 0.22 : 0; }

  tone(f, dur, type = 'triangle', vol = 0.3, slide = 0, when = 0, out) {
    const c = this.ctx, t = c.currentTime + when;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(out || this.sfx); o.start(t); o.stop(t + dur + 0.02);
  }
  hiss(dur, freq, vol = 0.3, q = 1, when = 0, type = 'bandpass') {
    const c = this.ctx, t = c.currentTime + when;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.sfx); s.start(t, Math.random() * 0.5); s.stop(t + dur);
  }

  play(name) {
    if (!this.ctx || !this.on || this.bg) return;
    const now = this.ctx.currentTime;
    if (this.last[name] && now - this.last[name] < 0.04) return;
    this.last[name] = now;
    switch (name) {
      case 'swing': this.hiss(0.16, 1800, 0.25, 0.8); break;
      case 'hit': this.tone(140, 0.12, 'square', 0.18, -60); this.hiss(0.08, 900, 0.3, 2); break;
      case 'heavy': this.tone(90, 0.25, 'square', 0.25, -40); this.hiss(0.18, 600, 0.4, 1.5); break;
      case 'clang': this.tone(1240, 0.25, 'triangle', 0.15); this.tone(1860, 0.2, 'sine', 0.1); break;
      case 'parry': this.tone(1500, 0.4, 'triangle', 0.22); this.tone(2250, 0.35, 'sine', 0.14); this.tone(750, 0.3, 'sine', 0.1); break;
      case 'roll': this.hiss(0.22, 500, 0.18, 0.7); break;
      case 'slam': this.tone(60, 0.5, 'sine', 0.5, -30); this.hiss(0.4, 300, 0.4, 0.8, 0, 'lowpass'); break;
      case 'draw': this.tone(300, 0.5, 'sawtooth', 0.05, 200); break;
      case 'arrow': this.hiss(0.2, 3000, 0.12, 3); break;
      case 'coin': this.tone(1320, 0.08, 'square', 0.08); this.tone(1980, 0.12, 'square', 0.06, 0, 0.06); break;
      case 'level': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.35, 'triangle', 0.18, 0, i * 0.09)); break;
      case 'capture': [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.5, 'sawtooth', 0.09, 0, i * 0.12)); this.tone(196, 0.9, 'triangle', 0.2); break;
      case 'lost': [392, 330, 262].forEach((f, i) => this.tone(f, 0.5, 'triangle', 0.15, 0, i * 0.18)); break;
      case 'horn': this.tone(220, 0.9, 'sawtooth', 0.12, 8); this.tone(330, 0.9, 'sawtooth', 0.06, 4, 0.1); break;
      case 'roar': this.tone(80, 1.4, 'sawtooth', 0.35, -40); this.hiss(1.2, 250, 0.5, 0.6, 0, 'lowpass'); break;
      case 'fire': this.hiss(1.6, 700, 0.35, 0.4, 0, 'lowpass'); break;
      case 'ui': this.tone(880, 0.06, 'triangle', 0.1); break;
      case 'hurt': this.tone(200, 0.2, 'sawtooth', 0.2, -100); break;
    }
  }

  // a slow modal tune on a plucked voice over a drone: original, generated
  startMusic() {
    const c = this.ctx;
    const drone = c.createOscillator(), dg = c.createGain();
    drone.type = 'sawtooth'; drone.frequency.value = 73.4;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300;
    dg.gain.value = 0.18; drone.connect(lp); lp.connect(dg); dg.connect(this.music); drone.start();
    const scale = [293.7, 329.6, 349.2, 392, 440, 493.9, 523.3, 587.3]; // D dorian
    let step = 0;
    const phrase = [0, 2, 4, 3, 2, 1, 0, -1, 0, 4, 5, 4, 3, 2, 4, 0];
    const tick = () => {
      if (!this.ctx) return;
      const n = phrase[step % phrase.length];
      if (n >= 0 && this.musicOn && !this.bg && this.ctx.state === 'running') {
        const f = scale[n] / (step % 32 < 16 ? 1 : 2);
        this.tone(f, 0.9, 'triangle', 0.25, 0, 0, this.music);
        if (step % 4 === 0) this.tone(f / 2, 1.6, 'sine', 0.2, 0, 0, this.music);
      }
      step++;
      setTimeout(tick, 420);
    };
    tick();
  }
}
