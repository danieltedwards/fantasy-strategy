// Oathbound — character animation. Poses are sets of channels: hip offset and
// turn, spine/chest/head turns, each hand's target (in chest space) with its
// blade direction, and each foot's target on the ground. rig.js solves arms
// and legs with IK, so a pose moves the hips while the feet stay planted, and
// a swing is a path the hand travels while the torso winds and unwinds.
// Clips are keyframed poses sampled with Catmull-Rom splines. Every channel
// then runs through a damped spring, which blends states, adds follow-through
// and settles the body after each blow.

export const CH = ['hx', 'hy', 'hz', 'hyaw', 'hpitch', 'hroll', 'syaw', 'spitch', 'sroll', 'cyaw', 'cpitch', 'croll', 'nyaw', 'npitch',
  'rx', 'ry', 'rz', 'rby', 'rbp', 'rpole', 'lx', 'ly', 'lz', 'lby', 'lbp', 'lpole', 'two', 'shf',
  'flx', 'fly', 'flz', 'flp', 'fla', 'frx', 'fry', 'frz', 'frp', 'fra'];
const LOWER = new Set(['hx', 'hy', 'hz', 'hroll', 'flx', 'fly', 'flz', 'flp', 'fla', 'frx', 'fry', 'frz', 'frp', 'fra']);
// spring stiffness per channel: hands fast, trunk weighty, head lazy, feet exact
const OMEGA = {};
CH.forEach(c => { OMEGA[c] = /^[rl][xyz]$|^[rl]b[yp]$/.test(c) ? 30 : /^f/.test(c) ? 0 : /^n/.test(c) ? 9 : c === 'two' || c === 'shf' ? 18 : 15; });

const NEUTRAL = {
  hx: 0, hy: -0.03, hz: 0, hyaw: 0, hpitch: 0.02, hroll: 0, syaw: 0, spitch: 0.02, sroll: 0, cyaw: 0, cpitch: 0.02, croll: 0, nyaw: 0, npitch: 0,
  rx: -0.25, ry: -0.42, rz: 0.08, rby: 0.15, rbp: -0.6, rpole: 0, lx: 0.25, ly: -0.42, lz: 0.05, lby: 0, lbp: -0.4, lpole: 0, two: 0, shf: 0,
  flx: 0.01, fly: 0, flz: 0.03, flp: 0, fla: 0.12, frx: -0.01, fry: 0, frz: -0.03, frp: 0, fra: -0.12
};
const P = o => ({ ...NEUTRAL, ...o });

// fighting stances per weapon style
const GUARD = {
  sword: P({ hy: -0.08, hyaw: -0.22, hpitch: 0.07, syaw: 0.06, cyaw: 0.12, cpitch: 0.06, rx: -0.24, ry: -0.2, rz: 0.26, rby: 0.35, rbp: 0.55, lx: 0.16, ly: -0.15, lz: 0.27, lby: 0, lbp: 0.3, shf: 0.55,
    flx: 0.03, flz: 0.17, fla: 0.15, frx: -0.06, frz: -0.17, fra: -0.6 }),
  axe: P({ hy: -0.09, hyaw: -0.25, hpitch: 0.08, syaw: 0.06, cyaw: 0.14, cpitch: 0.06, rx: -0.27, ry: -0.18, rz: 0.2, rby: 0.3, rbp: 0.95, lx: 0.12, ly: -0.12, lz: 0.28, lbp: 0.3, shf: 0.75,
    flx: 0.03, flz: 0.17, fla: 0.15, frx: -0.06, frz: -0.17, fra: -0.6 }),
  great: P({ hy: -0.1, hyaw: -0.35, hpitch: 0.08, syaw: 0.1, cyaw: 0.2, cpitch: 0.05, rx: -0.1, ry: -0.24, rz: 0.27, rby: 0.15, rbp: 0.8, two: 1,
    flx: 0.06, flz: 0.2, fla: 0.2, frx: -0.08, frz: -0.2, fra: -0.7 }),
  spear: P({ hy: -0.1, hyaw: -0.45, hpitch: 0.06, syaw: 0.12, cyaw: 0.2, rx: -0.2, ry: -0.18, rz: 0.06, rby: 0.35, rbp: 0.12, two: 1,
    flx: 0.06, flz: 0.2, fla: 0.25, frx: -0.08, frz: -0.2, fra: -0.8 }),
  spearShield: P({ hy: -0.08, hyaw: -0.2, hpitch: 0.06, cyaw: 0.1, rx: -0.3, ry: -0.18, rz: 0.12, rby: 0.08, rbp: 0.1, lx: 0.1, ly: -0.1, lz: 0.3, lbp: 0.3, shf: 0.75,
    flx: 0.03, flz: 0.17, fla: 0.15, frx: -0.06, frz: -0.17, fra: -0.6 }),
  bow: P({ hy: -0.05, rx: -0.24, ry: -0.36, rz: 0.12, rby: 0.2, rbp: -0.6, lx: 0.22, ly: -0.28, lz: 0.22, lby: 0.2, lbp: 1.1, flz: 0.1, frz: -0.1, fra: -0.4 }),
  staff: P({ hy: -0.06, hyaw: -0.15, cyaw: 0.1, rx: -0.22, ry: -0.18, rz: 0.2, rby: 0.05, rbp: 1.2, two: 0, lx: 0.25, ly: -0.2, lz: 0.2, flz: 0.12, frz: -0.12, fra: -0.4 }),
  club: P({ hy: -0.1, hyaw: -0.2, hpitch: 0.1, cyaw: 0.1, rx: -0.3, ry: -0.22, rz: 0.18, rby: 0.5, rbp: 0.7, lx: 0.3, ly: -0.3, lz: 0.2, flz: 0.15, frz: -0.15, fra: -0.4, flx: 0.04, frx: -0.04 }),
  unarmed: P({ hy: -0.06, rx: -0.2, ry: -0.2, rz: 0.22, lx: 0.2, ly: -0.2, lz: 0.22, flz: 0.1, frz: -0.1 })
};

// ---------------------------------------------------------------- clips
// keys: [t (0..1 of the clip), overrides]; missing channels fall back to the
// style's guard. hit: the fraction where the blow lands. lower: how much the
// clip owns the legs (0 = legs keep walking).
export const CLIPS = {
  // forehand diagonal: high right down to low left
  slash1: { hit: 0.45, lower: 0.9, keys: [
    [0.28, { hyaw: -0.5, syaw: -0.22, cyaw: -0.38, cpitch: -0.05, hy: -0.1, hz: -0.03, rx: -0.38, ry: 0.3, rz: 0.02, rby: -2.0, rbp: 0.85, rpole: 0.3, lx: 0.26, ly: -0.04, lz: 0.24, flz: 0.2, frz: -0.18 }],
    [0.45, { hyaw: 0.15, syaw: 0.1, cyaw: 0.2, cpitch: 0.18, hy: -0.13, hz: 0.08, rx: -0.12, ry: 0.0, rz: 0.52, rby: -0.15, rbp: 0.05, lx: 0.24, ly: -0.12, lz: 0.16, flz: 0.24, frz: -0.16 }],
    [0.64, { hyaw: 0.35, syaw: 0.2, cyaw: 0.42, cpitch: 0.22, hy: -0.14, hz: 0.1, rx: 0.22, ry: -0.3, rz: 0.36, rby: 1.5, rbp: -0.65, lx: 0.3, ly: -0.2, lz: 0.0, flz: 0.24, frz: -0.16 }],
    [0.82, { hyaw: 0.1, cyaw: 0.2, hy: -0.11, hz: 0.06, rx: 0.0, ry: -0.3, rz: 0.36, rby: 0.9, rbp: -0.2 }]] },
  // backhand rising: low left up to high right
  slash2: { hit: 0.43, lower: 0.9, keys: [
    [0.25, { hyaw: 0.35, syaw: 0.15, cyaw: 0.38, cpitch: 0.14, hy: -0.11, rx: 0.18, ry: -0.24, rz: 0.3, rby: 2.1, rbp: -0.4, rpole: -0.5, lx: 0.32, ly: -0.2, lz: 0.0 }],
    [0.43, { hyaw: -0.05, syaw: 0, cyaw: -0.05, cpitch: 0.1, hy: -0.12, hz: 0.07, rx: -0.12, ry: -0.02, rz: 0.54, rby: -0.25, rbp: 0.3, flz: 0.22, frz: -0.18 }],
    [0.63, { hyaw: -0.38, syaw: -0.16, cyaw: -0.42, cpitch: -0.02, hy: -0.1, hz: 0.06, rx: -0.42, ry: 0.24, rz: 0.24, rby: -1.75, rbp: 0.85, lx: 0.22, ly: -0.04, lz: 0.3, flz: 0.22, frz: -0.18 }],
    [0.82, { hyaw: -0.3, cyaw: -0.1, rx: -0.3, ry: 0.05, rz: 0.3, rby: -0.6, rbp: 0.9 }]] },
  // a wide horizontal sweep with a step in
  slash3: { hit: 0.46, lower: 0.95, keys: [
    [0.28, { hyaw: -0.6, syaw: -0.3, cyaw: -0.42, hy: -0.13, hz: -0.04, rx: -0.44, ry: 0.05, rz: -0.04, rby: -2.3, rbp: 0.15, rpole: 0.2, lx: 0.3, ly: 0.0, lz: 0.22, flz: 0.14, frz: -0.24 }],
    [0.46, { hyaw: 0.15, syaw: 0.1, cyaw: 0.16, hy: -0.16, hz: 0.13, rx: -0.05, ry: 0.0, rz: 0.57, rby: 0.0, rbp: 0.08, flz: 0.32, frz: -0.22, fra: -0.3 }],
    [0.68, { hyaw: 0.48, syaw: 0.26, cyaw: 0.52, hy: -0.16, hz: 0.13, rx: 0.42, ry: -0.02, rz: 0.28, rby: 2.1, rbp: 0.0, lx: 0.2, ly: -0.2, lz: -0.05, flz: 0.32, frz: -0.22, fra: -0.3 }],
    [0.84, { hyaw: 0.3, cyaw: 0.3, hy: -0.13, hz: 0.08, rx: 0.2, ry: -0.15, rz: 0.36, rby: 1.4, rbp: 0.2, flz: 0.26, frz: -0.2 }]] },
  // the finisher: a leaping two-handed overhead slam
  finisher: { hit: 0.56, lower: 1, keys: [
    [0.2, { hy: -0.22, cpitch: -0.15, hpitch: -0.04, hyaw: -0.1, rx: -0.22, ry: 0.32, rz: 0.0, rby: -2.6, rbp: 0.9, lx: 0.36, ly: 0.04, lz: 0.2, flz: 0.12, frz: -0.12, flx: 0.05, frx: -0.05 }],
    [0.4, { hy: 0.07, fly: 0.24, fry: 0.3, flz: 0.08, frz: -0.06, cpitch: -0.32, hpitch: -0.12, spitch: -0.1, rx: -0.12, ry: 0.46, rz: -0.06, rby: 3.0, rbp: 1.25, lx: 0.4, ly: 0.26, lz: 0.15 }],
    [0.56, { hy: -0.27, hz: 0.1, cpitch: 0.38, hpitch: 0.2, spitch: 0.1, fly: 0, fry: 0, flz: 0.28, frz: -0.22, flx: 0.06, frx: -0.06, rx: -0.06, ry: -0.3, rz: 0.46, rby: 0.0, rbp: -0.85, lx: 0.3, ly: -0.2, lz: 0.1 }],
    [0.78, { hy: -0.22, hz: 0.1, cpitch: 0.28, hpitch: 0.14, spitch: 0.06, flz: 0.28, frz: -0.22, flx: 0.06, frx: -0.06, rx: -0.07, ry: -0.33, rz: 0.44, rby: 0.0, rbp: -0.9, lx: 0.32, ly: -0.22, lz: 0.08 }]] },
  // a lunging thrust (riposte, dash strike, spear jabs)
  thrust: { hit: 0.42, lower: 1, keys: [
    [0.22, { hyaw: -0.5, syaw: -0.2, cyaw: -0.36, hy: -0.1, hz: -0.06, rx: -0.33, ry: 0.0, rz: -0.12, rby: 0.05, rbp: 0.05, rpole: 0.4, lx: 0.3, ly: 0.0, lz: 0.3, flz: 0.14, frz: -0.16 }],
    [0.42, { hyaw: 0.15, syaw: 0.15, cyaw: 0.26, hy: -0.23, hz: 0.27, hpitch: 0.22, cpitch: 0.15, rx: -0.06, ry: 0.02, rz: 0.6, rby: 0.02, rbp: 0.0, lx: 0.36, ly: -0.05, lz: -0.15, flz: 0.5, frz: -0.36, fla: 0.0, fra: -0.5 }],
    [0.72, { hyaw: 0.12, syaw: 0.12, cyaw: 0.22, hy: -0.22, hz: 0.25, hpitch: 0.2, cpitch: 0.12, rx: -0.08, ry: 0.0, rz: 0.56, rby: 0.02, rbp: 0.0, lx: 0.34, ly: -0.06, lz: -0.12, flz: 0.5, frz: -0.36, fla: 0.0, fra: -0.5 }]] },
  // an overhead chop (axes, clubs, enemy slams)
  chop: { hit: 0.5, lower: 0.9, keys: [
    [0.3, { hy: -0.12, cpitch: -0.25, hpitch: -0.05, hyaw: -0.25, cyaw: -0.15, rx: -0.3, ry: 0.36, rz: -0.06, rby: -2.8, rbp: 1.0, lx: 0.32, ly: 0.0, lz: 0.25, flz: 0.18, frz: -0.16 }],
    [0.5, { hy: -0.2, hz: 0.08, cpitch: 0.42, hpitch: 0.2, hyaw: 0.1, cyaw: 0.1, rx: -0.1, ry: -0.22, rz: 0.48, rby: 0.0, rbp: -0.7, lx: 0.3, ly: -0.2, lz: 0.05, flz: 0.24, frz: -0.2 }],
    [0.75, { hy: -0.18, hz: 0.06, cpitch: 0.35, hpitch: 0.15, rx: -0.12, ry: -0.3, rz: 0.4, rby: 0.0, rbp: -0.9, flz: 0.24, frz: -0.2 }]] },
  // spin: the pose the knight holds while the whole body turns
  spin: { hit: 0.3, lower: 1, keys: [
    [0.15, { hy: -0.17, hpitch: 0.14, cpitch: 0.14, rx: -0.5, ry: 0.02, rz: 0.12, rby: -1.45, rbp: -0.05, rpole: 0.5, lx: 0.46, ly: 0.04, lz: 0.05, lbp: 0.3, flx: 0.08, frx: -0.08, flz: 0.1, frz: -0.1, two: 0 }],
    [0.85, { hy: -0.17, hpitch: 0.14, cpitch: 0.14, rx: -0.5, ry: 0.02, rz: 0.12, rby: -1.45, rbp: -0.05, rpole: 0.5, lx: 0.46, ly: 0.04, lz: 0.05, lbp: 0.3, flx: 0.08, frx: -0.08, flz: 0.1, frz: -0.1, two: 0 }]] },
  // shield punch after a perfect block
  parry: { hit: 0.3, lower: 0.8, keys: [
    [0.3, { hy: -0.1, hz: 0.06, hyaw: 0.0, cyaw: 0.3, cpitch: 0.12, lx: 0.02, ly: 0.04, lz: 0.47, lbp: 0.4, shf: 1, rx: -0.34, ry: 0.0, rz: 0.04, rby: -0.4, rbp: 1.0 }],
    [0.6, { hy: -0.1, cyaw: 0.15, lx: 0.04, ly: 0.0, lz: 0.38, shf: 1, rx: -0.3, ry: -0.05, rz: 0.1, rby: -0.2, rbp: 0.9 }]] },
  // bow: draw to the cheek, loose
  draw: { hit: 0.75, lower: 0.6, keys: [
    [0.35, { hyaw: -0.2, cyaw: 1.0, syaw: 0.2, lx: -0.25, ly: 0.22, lz: 0.4, lby: -0.7, lbp: 1.45, rx: -0.05, ry: 0.15, rz: 0.2, rby: 0.0, rbp: -0.2, flz: 0.14, frz: -0.14, fla: 0.6, fra: 0.2 }],
    [0.72, { hyaw: -0.2, cyaw: 1.0, syaw: 0.2, lx: -0.27, ly: 0.24, lz: 0.42, lby: -0.7, lbp: 1.45, rx: 0.06, ry: 0.27, rz: -0.02, rby: 0.0, rbp: -0.2, flz: 0.14, frz: -0.14, fla: 0.6, fra: 0.2 }],
    [0.8, { hyaw: -0.2, cyaw: 1.0, syaw: 0.2, lx: -0.27, ly: 0.24, lz: 0.42, lby: -0.7, lbp: 1.45, rx: 0.2, ry: 0.28, rz: -0.12, rby: 0.4, rbp: 0.1, flz: 0.14, frz: -0.14, fla: 0.6, fra: 0.2 }]] },
  // staff: thrust the orb at the foe
  cast: { hit: 0.5, lower: 0.7, keys: [
    [0.35, { cpitch: -0.15, rx: -0.2, ry: 0.2, rz: 0.0, rby: 0.1, rbp: 1.4, lx: 0.3, ly: 0.1, lz: 0.2 }],
    [0.5, { cpitch: 0.2, hz: 0.06, hy: -0.1, rx: -0.1, ry: 0.05, rz: 0.5, rby: 0.0, rbp: 0.6, lx: 0.2, ly: 0.05, lz: 0.4, flz: 0.2, frz: -0.16 }]] }
};
// static poses
const POSES = {
  block: { hy: -0.13, hz: -0.03, hpitch: 0.1, cpitch: 0.06, cyaw: 0.1, lx: 0.02, ly: 0.02, lz: 0.33, lby: 0, lbp: 0.4, shf: 1, rx: -0.33, ry: -0.02, rz: 0.04, rby: -0.4, rbp: 1.0, flx: 0.05, frx: -0.07 },
  blockTwo: { hy: -0.13, hz: -0.03, hpitch: 0.1, rx: -0.14, ry: 0.06, rz: 0.36, rby: 1.35, rbp: 0.3, two: 1, flx: 0.05, frx: -0.07 },
  stagger: { hy: -0.13, hz: -0.08, hpitch: -0.18, cpitch: -0.3, spitch: -0.1, npitch: -0.3, cyaw: 0.15, rx: -0.42, ry: 0.0, rz: 0.0, rby: -1.2, rbp: 0.4, lx: 0.4, ly: 0.0, lz: 0.05, shf: 0.2, two: 0, flz: 0.16, frz: -0.22 },
  roll: { hy: -0.48, hz: 0.05, hpitch: 0.9, cpitch: 0.5, spitch: 0.4, npitch: 0.6, rx: -0.15, ry: -0.36, rz: 0.32, rby: 0.0, rbp: 0.4, lx: 0.15, ly: -0.32, lz: 0.32, shf: 0, two: 0, fly: 0.34, fry: 0.28, flz: 0.32, frz: 0.26 },
  dead: { hy: -0.36, hpitch: -0.25, cpitch: -0.35, spitch: -0.1, npitch: -0.4, rx: -0.45, ry: 0.15, rz: -0.05, rby: -1.5, rbp: 0.2, lx: 0.45, ly: 0.15, lz: -0.05, lbp: 0.2, shf: 0, two: 0, flz: 0.2, frz: 0.12, fla: 0.4, fra: -0.4 }
};

const cache = new Map();
function keysFor(clip, style) {
  const ck = clip + '|' + style;
  if (cache.has(ck)) return cache.get(ck);
  const g = GUARD[style] || GUARD.sword, c = CLIPS[clip];
  const two = style === 'great' || style === 'spear';
  const ks = [[0, { ...g }]];
  for (const [t, o] of c.keys) {
    const k = { ...g, ...o };
    // while swinging, the shield swings out to the side for balance
    if (o.shf == null && clip !== 'parry') k.shf = 0.12;
    if (two) { k.rx *= 0.55; k.two = o.two ?? 1; k.rpole = (o.rpole || 0) * 0.5; }
    if (style === 'spear' || style === 'spearShield') { if (clip !== 'thrust') { k.rbp = Math.max(-0.4, Math.min(0.5, k.rbp)); } }
    ks.push([t, k]);
  }
  ks.push([1, { ...g }]);
  cache.set(ck, ks);
  return ks;
}
function sample(clip, style, t, out) {
  const ks = keysFor(clip, style);
  t = Math.max(0, Math.min(1, t));
  let i = 0; while (i < ks.length - 2 && t > ks[i + 1][0]) i++;
  const a = ks[Math.max(0, i - 1)][1], b = ks[i][1], c = ks[i + 1][1], d = ks[Math.min(ks.length - 1, i + 2)][1];
  const u = (t - ks[i][0]) / Math.max(1e-4, ks[i + 1][0] - ks[i][0]);
  const u2 = u * u, u3 = u2 * u;
  for (const ch of CH) {
    const p0 = a[ch], p1 = b[ch], p2 = c[ch], p3 = d[ch];
    out[ch] = 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
  }
  return out;
}

export function styleFor(weapon, shield) {
  if (weapon === 'greatsword') return 'great';
  if (weapon === 'spear') return shield ? 'spearShield' : 'spear';
  if (GUARD[weapon]) return weapon;
  if (weapon === 'none') return 'unarmed';
  return 'sword';
}

// ---------------------------------------------------------------- animator
export class Animator {
  constructor(ch, style) {
    this.ch = ch; this.style = style;
    this.x = { ...(GUARD[style] || NEUTRAL) }; this.v = {}; CH.forEach(c => { this.v[c] = 0; });
    this.tgt = { ...this.x }; this.tmp = {};
    this.phase = Math.random(); this.t = Math.random() * 10;
    this.sec = { capeA: 0.03, capeB: 0.06, capeC: 0.06, capeZ: 0, plume: -0.1, plumeZ: 0, tabF: 0, tabB: 0 };
    this.secV = {}; for (const k in this.sec) this.secV[k] = 0;
    this.combatK = 0;
    this.flinchV = 0;
  }
  setStyle(s) { this.style = s; }
  // the body jolts back from a blow
  flinch(k = 1) { this.v.cpitch -= 5 * k; this.v.spitch -= 3 * k; this.v.hy -= 0.8 * k; this.v.npitch -= 6 * k; this.v.hz -= 0.8 * k; }
  // a blocked blow knocks the shield arm back
  jolt(k = 1) { this.v.lz -= 3 * k; this.v.ly += 1.5 * k; this.v.cpitch -= 2 * k; this.v.hz -= 0.6 * k; }

  // s: { speed (world/s), vx, vz (velocity in the unit's facing frame, normalised),
  //      combat, act: { clip, t }, pose: 'block'|'stagger'|'roll'|'dead', lookYaw, yawRate, hover }
  update(dt, s) {
    this.t += dt;
    const ch = this.ch, sc = ch.rig.scale.x || 1;
    const T = this.tgt, g = GUARD[this.style] || GUARD.sword;
    // ---- base: relaxed or on guard
    this.combatK += ((s.combat ? 1 : 0) - this.combatK) * Math.min(1, dt * 4);
    const ck = this.combatK;
    for (const c of CH) T[c] = NEUTRAL[c] + (g[c] - NEUTRAL[c]) * ck;
    // breathing
    const br = Math.sin(this.t * 2.2);
    T.cpitch += br * 0.015; T.ry += br * 0.006; T.ly += br * 0.006;

    // ---- locomotion
    const v = (s.speed || 0) / sc;
    const wLoc = Math.min(1, v / 1.6);
    if (wLoc > 0.001) this.gait(dt, v, s.vx ?? 0, s.vz ?? 1, wLoc, T, s);

    // ---- an action (attack clip) or a held pose
    if (s.act) {
      const A = sample(s.act.clip, s.act.style || this.style, s.act.t, this.tmp);
      const lw = (CLIPS[s.act.clip].lower ?? 1) * (1 - 0.8 * wLoc);
      for (const c of CH) {
        const w = LOWER.has(c) ? lw : 1;
        T[c] += (A[c] - T[c]) * w;
      }
    } else if (s.pose) {
      const pz = POSES[s.pose === 'block' && (this.style === 'great' || this.style === 'spear' || !ch.hasShield) ? 'blockTwo' : s.pose];
      if (pz) for (const c in pz) {
        const w = LOWER.has(c) ? (s.pose === 'block' ? 1 - 0.85 * wLoc : 1) : 1;
        T[c] += (pz[c] - T[c]) * w;
      }
    }
    if (s.hover) { T.hy += 0.12 + Math.sin(this.t * 2.6) * 0.04; T.fly += 0.12; T.fry += 0.12; T.flz += 0.06; T.frz -= 0.06; T.flp = 0.5; T.frp = 0.5; }
    // head turns to the foe
    if (s.lookYaw != null) {
      const chestYaw = T.hyaw + T.syaw + T.cyaw;
      T.nyaw += Math.max(-1.0, Math.min(1.0, s.lookYaw - chestYaw));
    }

    // ---- springs: every channel eases toward its target, with a little overshoot
    const steps = dt > 0.02 ? 2 : 1, h = dt / steps;
    const X = this.x, Vv = this.v;
    // during a swing the hands and trunk track the clip tightly; blends between states stay soft
    const boost = s.act ? 1.9 : 1;
    for (let k = 0; k < steps; k++) {
      for (const c of CH) {
        const w = s.snap ? 0 : OMEGA[c] * (OMEGA[c] >= 30 ? boost : OMEGA[c] >= 15 ? Math.sqrt(boost) : 1);
        if (!w) { X[c] = T[c]; Vv[c] = 0; continue; }
        const a = w * w * (T[c] - X[c]) - 2 * 0.82 * w * Vv[c];
        Vv[c] += a * h; X[c] += Vv[c] * h;
      }
    }
    // ---- secondary motion: cape, plume and tabard swing behind the body
    const S = this.sec, SV = this.secV, yr = s.yawRate || 0;
    const spin = s.act && s.act.clip === 'spin' ? 1 : 0;
    const flutter = Math.min(1, v / 3);
    const st = {
      capeA: 0.03 + 0.08 * v + spin * 0.9 + Math.max(0, X.hpitch) * 0.6,
      capeB: 0.05 + 0.04 * v + spin * 0.4 + Math.sin(this.t * 7) * 0.05 * flutter,
      capeC: 0.05 + 0.04 * v + spin * 0.3 + Math.sin(this.t * 9 + 1) * 0.08 * flutter,
      capeZ: Math.max(-0.6, Math.min(0.6, -yr * 0.07)),
      plume: -0.1 - 0.05 * v - X.cpitch * 0.5 + Math.sin(this.t * 6) * 0.03 * flutter,
      plumeZ: Math.max(-0.7, Math.min(0.7, -yr * 0.06)),
      tabF: -0.03 * v, tabB: 0.05 * v
    };
    for (const k in st) {
      const w = k.startsWith('plume') ? 11 : k.startsWith('cape') ? 8 : 12, z = k.startsWith('plume') ? 0.3 : 0.45;
      const a = w * w * (st[k] - S[k]) - 2 * z * w * SV[k];
      SV[k] += a * dt; S[k] += SV[k] * dt;
    }
    ch.apply(X, S);
  }

  // feet travel along the ground; hips bob, sway and lean; arms counter-swing
  gait(dt, v, vx, vz, w, T, s) {
    const run = Math.max(0, Math.min(1, (v - 2) / 3));
    let f = 0.85 + 0.13 * v;
    const duty = 0.62 - 0.27 * run;
    let L = duty * v / f;
    if (L > 1.05) { L = 1.05; f = duty * v / L; }
    this.phase = (this.phase + f * dt) % 1;
    const lift = 0.08 + 0.16 * run;
    const foot = (ph) => {
      let along, up = 0, pitch;
      if (ph < duty) { const u = ph / duty; along = L * (0.5 - u); pitch = u > 0.65 ? (u - 0.65) / 0.35 * 0.6 : 0; }
      else { const u = (ph - duty) / (1 - duty); along = L * (-0.5 + (1 - Math.cos(Math.PI * u)) / 2); up = lift * Math.sin(Math.PI * u) + 0.06 * run * Math.sin(Math.PI * Math.min(1, u * 1.6)); pitch = 0.7 * (1 - u) - 0.35 * u; }
      return [along, up, pitch];
    };
    const [aL, uL, pL] = foot(this.phase), [aR, uR, pR] = foot((this.phase + 0.5) % 1);
    const mix = (c, val) => { T[c] += (val - T[c]) * w; };
    mix('flx', vx * aL + 0.01); mix('flz', vz * aL); mix('fly', uL); mix('flp', pL); mix('fla', 0.08 + vx * 0.2);
    mix('frx', vx * aR - 0.01); mix('frz', vz * aR); mix('fry', uR); mix('frp', pR); mix('fra', -0.08 + vx * 0.2);
    const ph = this.phase * Math.PI * 2;
    const bob = (0.02 + 0.04 * run) * (0.5 + 0.5 * Math.cos(2 * (ph - Math.PI * duty)));
    T.hy += (-0.04 - 0.04 * run - bob - T.hy) * w * 0.8;
    T.hz += (vz * 0.04 * run - T.hz) * w * 0.5;
    const fwd = Math.max(0, vz);
    T.hpitch += (0.05 + 0.16 * run) * fwd * w;
    T.hroll += 0.05 * Math.sin(ph) * w;
    const sway = Math.cos(ph) * (0.12 + 0.06 * run) * w;
    T.hyaw += sway * fwd; T.cyaw -= sway * 1.3 * fwd;
    // arms: swing opposite to the legs (less when holding a guard or blocking)
    const free = s.pose === 'block' ? 0.1 : s.act ? 0.15 : 1 - this.combatK * 0.6;
    const as = Math.cos(ph) * (0.1 + 0.12 * run) * w * free;
    T.rz -= as; T.lz += as; T.ry += Math.abs(as) * 0.3; T.ly += Math.abs(as) * 0.3;
    if (run > 0 && free > 0.5) { T.rx -= 0.04 * run; T.lx += 0.04 * run; T.rbp += 0.4 * run * free * (1 - this.combatK); }
  }
}
