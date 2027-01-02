// Your own body, seen from inside it: arms reach for what you are doing, legs run underneath you.
import * as T from './lib/three.module.min.js';
import { wear, hemOf } from './wardrobe.js';
import { Rig, Pose, fist, FLAT, FR, FL, loadAvatar, dress, ANIM, maskOf } from './rig.js';
import { MB } from './gfx/mb.js';
import { world as WM } from './gfx/mats.js';
import { damp, clamp, smooth, lerp, wrap, PI } from './util.js';
import { lin, COL } from './world.js';
import { GUNS } from './guns.js';
import { RUNG } from './ladders.js';
import { ease } from './player.js';
import * as FINGERS from './fingers.js';
import { QUALITY } from './gfx/pipeline.js';
import { Wing } from './wing.js';
import { Chute, Sleeves, Hem } from './cloth.js';
import { entry, GET_IN } from './drive.js';
const { Grip, rod, box, flat, model, turns } = FINGERS, V = T.Vector3, Q = T.Quaternion, UP = new V(0, 1, 0);
// the chest camera sits lower and further forward than the eyes, so the arms move with it: right, up, forward
const ZERO3 = { x: 0, y: 0, z: 0 }, ZERO = [0, 0, 0], LOWER = { ground: [0, -0.26, 0.08], mantle: [0, -0.3, 0], ladder: ZERO, drive: ZERO, zip: ZERO, chute: [0, -0.28, 0.16], suit: [0, 0.03, 0.22], dive: [0, -0.23, 0], gun: [-0.015, -0.28, 0.13] };
// aiming, seen from the chest: the gun is up at the eyes, above the camera, so the place you aim at stays free under it
const RAISED = { pistol: [0.02, -0.40, 0.18], smg: [0.02, -0.42, 0.175], sawed: [0.02, -0.41, 0.08] };
const _f = new V(), _w1 = new V(), _w2 = new V(), _w3 = new V(), _w5 = new V(), _m = new T.Matrix4(), _fq = new Q();
const X = new V(1, 0, 0), _p = new V(), _d = new V(), _u = new V(), _s = new V(), _e = new V(), _k = new V(), _q = new Q(), _iq = new Q(), _lq = new Q(), _r = new Q(), _m4 = new T.Matrix4();
// fingers of a flat hand, a little apart
const SPREAD = [0, -0.06, -0.01, 0.04, 0.1];
// the pointing hand: thumb, index straight, the others closed
const POINT = [[0.4, 0.5, 0.6], [0.06, 0.1, 0.08], 0.9, 0.95, 0.95];
// a hand at rest bends most at the middle joints, the thumb lies beside it
const KNUCK = [-0.12, 0.3, 0.1], THUMB = [-0.35, -0.1, 0.1];
// the skin of the palm is this far from the line of the bones, and a held bar presses into it a little
const PALM = 0.0225, FOLD = 0.66, LEAN = 0.16;
// ---- where a hand wants to be. Written for the right hand, mirrored for the left: right, up, forward
class Goal {
  constructor() { this.p = [0, 0, 0]; this.d = [0, 0, 1]; this.u = [0, 1, 0]; this.sh = [0, 0, 0]; this.pole = [0, 0, 0]; this.key = ''; this.at('rest', ...REST); }
  // key names the move. When it changes the hand carries on from where it was, with the speed it had
  at(key, px, py, pz, dx, dy, dz, ux, uy, uz, f) { const p = this.p, d = this.d, u = this.u; p[0] = px; p[1] = py; p[2] = pz; d[0] = dx; d[1] = dy; d[2] = dz; u[0] = ux; u[1] = uy; u[2] = uz; this.f = f; this.key = key; this.sk = 0.4; this.flat = 0; this.bend = 0.75; this.sh[0] = 0.175; this.sh[1] = -0.25; this.sh[2] = -0.03; this.pole[0] = 0.5; this.pole[1] = -0.9; this.pole[2] = -0.35; this.look = 0.75; this.turn = 0; this.loose = 1; this.y = 19; this.shape = this.fix = this.spread = null; this.amount = 1; this.rate = 26; this.rad = 0; this.swing = 0; this.lean = LEAN; this.top = null; this.ready = 0.3; this.world = this.gun = this.grip = this.old = this.exact = false; this.tilt = this.roll = 0; return this; }
  set(o) { return Object.assign(this, o); }
  // the hand closes round a bar. rad: how thick the bar is where the palm lies on it, swing: how far the hand may turn round it to spare the wrist, in radians
  round(shape, rad, swing = 1.1, pose = null) { this.grip = this.world = true; this.shape = shape; if (shape && pose) { shape.pose = pose; this.ready = 0.08; } this.rad = rad; this.swing = swing; return this; }
  // from the guns: plain lists, in front of the eyes
  from(key, o) { this.at(key, ...o.p, ...o.d, ...o.u, o.f ?? 1); this.look = o.look ?? 1; this.loose = o.loose ?? (o.gun ? 0.35 : 0.5); this.exact = !!o.exact; this.y = o.y ?? 26; this.gun = !!o.gun; this.grip = !!(o.gun || o.grip); this.old = o.tilt !== undefined; this.tilt = o.tilt || 0; this.roll = o.roll || 0; if (o.sh) for (let i = 0; i < 3; i++) this.sh[i] = o.sh[i]; if (o.pole) for (let i = 0; i < 3; i++) this.pole[i] = o.pole[i]; if (o.flat) this.flat = o.flat; this.bend = o.bend ?? (o.gun ? 9 : 0.9); return this; }
}
const REST = [0.25, -0.7, 0.05, -0.05, -0.9, 0.35, -0.5, 0.2, 0.8, 0.3];
// ---- a hand that never jumps: it follows its goal exactly, plus what is left of the last change, which fades like a damped spring
const SPAN = [1, 1, 1, 0.7, 0.7, 0.7, 0.8, 0.8, 0.8, 1.3, 1.3, 1];
class Hand {
  constructor() { const n = SPAN.length, a = () => new Float64Array(n); this.o = a(); this.t = a(); this.tl = a(); this.tv = a(); this.x = a(); this.v = a(); this.key = null; this.fresh = 0; this.y = 19; this.q = new Q(); this.ql = new Q(); this.qt = new Q(); this.r = new V(); this.rv = new V(); this.w = new V(); this.el = new V(0.4, -0.8, -0.3); this.ov = a(); }
  step(key, y, dt, still) {
    const { o, ov, t, tl, tv, x, v } = this, n = t.length; if (dt < 1e-5) dt = 1e-5; let jump = key !== this.key; const first = this.key === null; this.key = key;
    if (!jump && !still && !this.fresh) { let e = 0; for (let i = 0; i < 3; i++) e += Math.abs(t[i] - tl[i] - tv[i] * dt); if (e > 0.06) jump = true; } if (jump) this.y = y; else this.y += (y - this.y) * Math.min(1, dt * 4);
    if (first) { o.fill(0); ov.fill(0); v.fill(0); tv.fill(0); this.q.copy(this.qt); this.ql.copy(this.qt); this.r.set(0, 0, 0); this.rv.set(0, 0, 0); this.w.set(0, 0, 0); x.set(t); tl.set(t); return; }
    if (jump) { for (let i = 0; i < n; i++) { const c = i < 3 ? clamp(v[i], -9, 9) : i < 9 ? clamp(v[i], -4, 4) : 0; o[i] = x[i] + c * dt - t[i]; ov[i] = c; tv[i] = 0; } spun(_q.copy(this.q).multiply(_r.copy(this.qt).invert()), this.r); this.rv.copy(this.w).clampLength(0, 9); this.r.addScaledVector(this.rv, dt); this.fresh = 1; }
    else { for (let i = 0; i < n; i++) { const k = (t[i] - tl[i]) / dt; if (this.fresh) ov[i] -= clamp(k, -9, 9); tv[i] = k; } if (this.fresh) { spun(_q.copy(this.qt).multiply(_r.copy(this.ql).invert()), _s); this.rv.addScaledVector(_s.clampLength(0, 9 * dt), -1 / dt); this.fresh = 0; } }
    for (let i = 0; i < n; i++) { const w = this.y * SPAN[i], j = ov[i] + o[i] * w, e = Math.exp(-w * dt); if (!jump) { o[i] = e * (o[i] + j * dt); ov[i] = e * (ov[i] - j * w * dt); } const nx = t[i] + o[i]; v[i] = (nx - x[i]) / dt; x[i] = nx; }
    if (!jump) { const w = this.y, e = Math.exp(-w * dt); _s.copy(this.rv).addScaledVector(this.r, w); this.r.addScaledVector(_s, dt).multiplyScalar(e); this.rv.addScaledVector(_s, -w * dt).multiplyScalar(e); }
    _r.copy(this.q); const l = this.r.length(); if (l > 1e-5) this.q.setFromAxisAngle(_e.copy(this.r).multiplyScalar(1 / l), l).multiply(this.qt); else this.q.copy(this.qt); spun(_q.copy(this.q).multiply(_r.invert()), this.w).multiplyScalar(1 / dt); tl.set(t); this.ql.copy(this.qt);
  }
}
// a turn as an axis times an angle, the short way round
const spun = (q, out) => { const s = q.w < 0 ? -1 : 1, l = Math.hypot(q.x, q.y, q.z); if (l < 1e-7) return out.set(0, 0, 0); const a = (2 * Math.atan2(l, q.w * s) * s) / l; return out.set(q.x * a, q.y * a, q.z * a); };
// ---- running arms: speed, upper arm at rest, its swing, elbow at rest, its swing, hand out to the side, fist
const ARM = [[0, 0.55, 0, 1.72, 0, 0.215], [1.4, 0.16, 0.2, 1.4, 0.1, 0.23], [3.2, 0.08, 0.42, 1.28, 0.15, 0.226], [6.2, 0.1, 0.6, 1.42, 0.13, 0.215], [9.3, 0.2, 0.74, 1.6, 0.08, 0.205], [17, 0.3, 0.88, 1.65, 0.08, 0.2]];
// A table read as one smooth curve through its rows, column j at speed v: no corner where one row ends and the next begins, and never beyond the rows on either side
export const along = (T, v, j) => {
  const n = T.length - 1; if (v <= T[0][0]) return T[0][j]; if (v >= T[n][0]) return T[n][j]; let i = 0; while (v > T[i + 1][0]) i++;
  const s = (q) => (T[q + 1][j] - T[q][j]) / (T[q + 1][0] - T[q][0]), m = (q) => { if (q === 0) return s(0); if (q === n) return 0; const a = s(q - 1), b = s(q); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); }; const h = T[i + 1][0] - T[i][0], u = (v - T[i][0]) / h, w = 1 - u;
  return T[i][j] * w * w * (1 + 2 * u) + m(i) * h * u * w * w + T[i + 1][j] * u * u * (3 - 2 * u) - m(i + 1) * h * u * u * w; };
// ---- legs by speed: speed the clip looks right at, its name, the moment in it when the left foot lands, and how much later than half a turn the right one does
const LEGS = [[0.15, 'idle', 0, 0], [1.4, 'walk', 0.2, -0.02], [3.2, 'run', 0.31, 0.02], [5.9, 'runfast', 0.8, 0.02], [8.8, 'sprint', 0.02, 0.08]], long = (c) => (ANIM.clips[c].n - 1) / ANIM.clips[c].fps;
const row = (T, v) => { let i = 0; while (i < T.length - 2 && v > T[i + 1][0]) i++; return i; };
// The clips hold 30 poses a second. Read in straight lines the hips and knees change speed at every one of them, which shows as a rattle in a fast stride, so your own body follows a curve through them
const BODY = 23, _a4 = [0, 0, 0, 0];
class Flow extends Pose {
  glide(name, t) {
    const c = ANIM.clips[name], m = c.n - 1; let f = t * c.fps; if (c.loop) f = ((f % m) + m) % m; else f = clamp(f, 0, m - 0.001); const a = Math.floor(f), u = f - a, w = 1 - u, k = c.loop ? (i) => ((i % m) + m) % m : (i) => clamp(i, 0, m), K = _a4, W = this.w4 ||= [0, 0, 0, 0], S = ANIM.Q, H = ANIM.H, q = this.q;
    for (let i = 0; i < 4; i++) K[i] = c.o + k(a + i - 1); W[0] = (w * w * w) / 6; W[1] = (3 * u * u * u - 6 * u * u + 4) / 6; W[2] = (3 * w * w * w - 6 * w * w + 4) / 6; W[3] = (u * u * u) / 6; const N = q.length;
    for (let i = 0; i < N; i += 4) { const o = K[1] * N + i, rx = S[o], ry = S[o + 1], rz = S[o + 2], rw = S[o + 3]; let x = 0, y = 0, z = 0, v = 0; for (let j = 0; j < 4; j++) { const p = K[j] * N + i, g = S[p] * rx + S[p + 1] * ry + S[p + 2] * rz + S[p + 3] * rw < 0 ? -W[j] : W[j]; x += S[p] * g; y += S[p + 1] * g; z += S[p + 2] * g; v += S[p + 3] * g; } const l = 1 / Math.sqrt(x * x + y * y + z * z + v * v); q[i] = x * l; q[i + 1] = y * l; q[i + 2] = z * l; q[i + 3] = v * l; }
    for (let i = 0; i < 3; i++) this.p[i] = H[K[0] * 3 + i] * W[0] + H[K[1] * 3 + i] * W[1] + H[K[2] * 3 + i] * W[2] + H[K[3] * 3 + i] * W[3]; return this; }
  // a stride: ph 0 is the left foot on the ground, one half the right foot, in every clip
  stride(name, ph, off, late) { return this.glide(name, (ph + off + late * 0.5 * (1 - Math.cos(ph * 2 * PI))) * long(name)); }
}
// the legs of somebody who falls. face: where the chest points, w: how much of it. Lying on the air: thighs out to the sides, shins up into the wind, as skydivers hold them
const _f1 = new V(), _f2 = new V(), _f3 = new V();
// a rider on a motorbike, you or a friend. F: from pegs() in bikes.js. The bike leans, the chest goes a little further in, and the head stays upright and looks through the bend
export function saddle(r, F, lean) {
  const a = F.R.toe, b = F.L.toe, x = a.x + b.x, z = a.z + b.z, d = Math.hypot(x, z) || 1, fx = x / d, fz = z / d, bow = clamp(F.lean, 0, 1.25) * 0.8 + 0.1, l = F.turn || 0, side = new V(-fz, 0, fx), ahead = new V(fx, 0, fz);
  r.rot.setFromAxisAngle(UP, Math.atan2(fx, fz)).premultiply(_q.setFromAxisAngle(side, -bow * 0.55)).premultiply(_q.setFromAxisAngle(ahead, lean)); r.fk();
  for (let i = 1; i < 4; i++) { r.twist(i, _q.setFromAxisAngle(side, -bow / 3)); r.twist(i, _q.setFromAxisAngle(ahead, 0.05 * l)); } for (const i of [4, 5]) { r.twist(i, _q.setFromAxisAngle(side, bow * 0.62)); r.twist(i, _q.setFromAxisAngle(ahead, -lean * 0.34 - 0.07 * l)); r.twist(i, _q.setFromAxisAngle(UP, -0.17 * l)); }
  r.pos.add(F.hip).sub(r.wp[0]); r.fk(); for (const n of ['R', 'L']) { const h = F[n]; _p.copy(h.p); _p.x -= h.toe.x * 0.11; _p.z -= h.toe.z * 0.11; _p.y += 0.09; r.leg(n, _p, _u.copy(h.toe), _k.copy(h.knee)); }
}
export function prone(r, face, t, w) { const fx = Math.sin(face), fz = Math.cos(face); for (const [n, q, b] of [['L', 1, 17], ['R', -1, 21]]) { const h = r.wp[b - 2], j = 0.03 * Math.sin(t * 17 + q) + 0.04 * Math.sin(t * 2.1 + q * 2), at = (o, u, a, v) => v.set(fz * o * q + fx * a, u, -fx * o * q + fz * a); r.leg(n, at(0.30 + j, 0.20 + j, -0.56, _f1).add(h), at(0.1, 0.55, -0.8, _f2).normalize(), at(0.35, -1, -0.15, _f3).normalize(), w); } }
// treading air: both legs run without a floor, out of step with each other
export function kick(r, face, t, w) { const fx = Math.sin(face), fz = Math.cos(face); for (const [n, q, b] of [['L', 1, 17], ['R', -1, 21]]) { const h = r.wp[b - 2], p = t * 10.5 + (q > 0 ? 0 : 2.6), o = 0.16 + 0.12 * Math.sin(t * 6.3 + q), at = (o, u, a, v) => v.set(fz * o * q + fx * a, u, -fx * o * q + fz * a); r.leg(n, at(o, -0.58 + 0.20 * Math.sin(p), 0.10 + 0.36 * Math.cos(p), _f1).add(h), at(0.1 * Math.sin(p * 0.7), -0.5 + 0.5 * Math.sin(p + 1), 0.9, _f2).normalize(), at(0.3, 0.35, 1, _f3).normalize(), w); } }
// When the legs change to another move they carry on from the pose they had, at the speed they had. What is left of it fades out; nothing is ever held still
class Carry {
  constructor() { const a = (n) => new Float64Array(n); this.r = a(BODY * 3); this.rv = a(BODY * 3); this.p = a(3); this.pv = a(3); this.last = new Pose(); this.old = new Pose(); this.raw = new Pose(); this.dt = 0; this.n = 0; this.w = 18; this.fresh = 0; this.live = 0; }
  // the legs as they really were, with the feet on their rungs
  see(A) { for (let i = 60; i < 92; i++) this.last.q[i] = A.q[i]; }
  step(A, jump, w, dt) {
    const { r, rv, p, pv, last, old, raw } = this, turn = (a, b, i) => spun(_q.fromArray(a.q, i * 4).multiply(_r.fromArray(b.q, i * 4).invert()), _s);
    if (jump && this.n > 1) { this.w = w; this.live = 1; this.fresh = 1; const h = 1 / Math.max(this.dt, 1e-4);
      for (let i = 0; i < BODY; i++) { turn(last, old, i).clampLength(0, 14 * this.dt); const x = _s.x * h, y = _s.y * h, z = _s.z * h; turn(last, A, i); r[i * 3] = _s.x + x * dt; r[i * 3 + 1] = _s.y + y * dt; r[i * 3 + 2] = _s.z + z * dt; rv[i * 3] = x; rv[i * 3 + 1] = y; rv[i * 3 + 2] = z; }
      for (let i = 0; i < 3; i++) { pv[i] = clamp((last.p[i] - old.p[i]) * h, -2, 2); p[i] = last.p[i] + pv[i] * dt - A.p[i]; } }
    else if (this.live) {
      if (this.fresh) { this.fresh = 0; for (let i = 0; i < BODY; i++) { turn(A, raw, i).clampLength(0, 14 * dt); rv[i * 3] -= _s.x / dt; rv[i * 3 + 1] -= _s.y / dt; rv[i * 3 + 2] -= _s.z / dt; } for (let i = 0; i < 3; i++) pv[i] -= clamp((A.p[i] - raw.p[i]) / dt, -2, 2); }
      const q = this.w, e = Math.exp(-q * dt), f = (x, v) => { for (let i = 0; i < x.length; i++) { const j = v[i] + x[i] * q; x[i] = e * (x[i] + j * dt); v[i] = e * (v[i] - j * q * dt); } }; f(r, rv); f(p, pv); }
    raw.copy(A); if (this.live) { let most = 0; for (let i = 0; i < BODY; i++) { const x = r[i * 3], y = r[i * 3 + 1], z = r[i * 3 + 2], l = Math.hypot(x, y, z); if (l > most) most = l; if (l > 1e-5) _q.setFromAxisAngle(_s.set(x / l, y / l, z / l), l).multiply(_r.fromArray(A.q, i * 4)).toArray(A.q, i * 4); } for (let i = 0; i < 3; i++) A.p[i] += p[i]; if (most < 1e-3 && !this.fresh) this.live = 0; }
    this.dt = dt; this.n++; old.copy(last); last.copy(A); }
}
// How a hand lies round a bar, worked out once by a script that closes each finger on it: degrees for the thumb (5) and the four fingers (4 each, see turns() in fingers.js).
// b12: the toggles, b14: rungs, b17: zipline bar and rubber grips, rim: the steering wheel, rail: the flat side rail of a ladder
const BARS = {
  isa: { b12: [18, -1, 28, -3, 53, 3, 69, 66, 46, 0, 64, 66, 62, -4, 54, 57, 46, -7, 22, 52, 35], b14: [24, -3, 30, 2, 33, 2, 65, 60, 42, 1, 61, 60, 58, -4, 52, 51, 41, -8, 20, 46, 31], b17: [25, -2, 30, -8, 52, 4, 60, 50, 38, -1, 58, 50, 53, -3, 49, 39, 42, -7, 17, 36, 26], rim: [22, -8, 30, -8, 37, 1, 65, 52, 47, 0, 61, 59, 56, -1, 51, 44, 44, -7, 24, 21, 21], rail: [-33, 35, -28, 48, 24, 6, 21, 61, 0, 2, 27, 55, 0, -5, 20, 41, 15, -8, -15, 29, 33] },
  ren: { b12: [11, -11, 27, -8, 23, 3, 49, 55, 40, -1, 53, 57, 58, -3, 38, 52, 47, -7, 10, 50, 27], b14: [14, -8, 23, -8, 32, 4, 48, 48, 41, 0, 50, 52, 53, -3, 36, 46, 43, -8, 9, 44, 25], b17: [21, -7, 26, -4, 28, 3, 44, 42, 33, 1, 47, 45, 46, -2, 34, 39, 38, -7, 8, 36, 22], rim: [16, -10, 25, -8, 22, 1, 48, 43, 40, 1, 50, 52, 52, -1, 38, 35, 53, -6, 16, 20, 20], rail: [-42, 34, -30, 54, 33, 3, 12, 41, 28, -4, 18, 47, 14, 0, 7, 32, 46, -8, -15, 9, 18] } };
// An empty hand, in the same degrees: thumb (5), then four fingers (4 each). OPEN: a runner's open palm. SHUT: how far it closes by itself when you stand still, well short of a fist
const OPEN = [4, 8, 6, 4, 8, 2, 5, 9, 6, 0, 7, 12, 8, -1, 10, 15, 9, -3, 12, 17, 10], SHUT = [16, 0, 14, 10, 18, 1, 22, 30, 16, 0, 28, 36, 20, -1, 33, 40, 22, -2, 36, 42, 23];
// how quickly each finger follows, thumb first, 1/s, and how much of a movement each of its joints takes
const QUICK = [9, 13, 11.5, 10, 9], SHARE = [0, 0.8, 1, 0.55];
const POSES = {}, _t3 = [new Q(), new Q(), new Q()], _x5 = [0, 0, 0, 0, 0];
// how quickly a hand gives up its old place for each move, 1/s
const EASE = { hook: 30,  hands: 24, halo: 7, dead: 10, loco: 15, crouch: 13, air: 13, fall: 9, brace: 13, slide: 15, roll: 20, dive: 15, jet: 12, launch: 11, vault: 25, over: 14, mantle: 25, push: 20, wall: 22, zip: 19, suit: 11, chute: 13, ladder: 20, rail: 20, wheel: 16, punch: 40, guard: 17, touch: 18, bring: 13, brace: 22, door: 13, lap: 7, post: 20 };
// what you see of yourself has no head or neck. The whole body still casts the shadow
// how hard the hands work in each move, 0 to 1
const SD = ['R', 'L'], HEAVY = { ladder: 1, rail: 0.8, post: 0.8, zip: 1, chute: 0.7, mantle: 0.9, vault: 0.7, over: 0.7, push: 0.7, punch: 1, guard: 0.7, brace: 0.8, door: 0.5, bring: 0.5 };
const headless = (g) => {
  const J = g.attributes.joints.array, W = g.attributes.weights.array, I = g.index.array, out = [], n = new T.BufferGeometry(), gone = (v) => J[v * 4] >= 4 && J[v * 4] <= 6 && W[v * 4] > 0.45 * 255;
  for (const k in g.attributes) n.setAttribute(k, g.attributes[k]);
  for (const q of g.groups) { const s = out.length; for (let i = q.start; i < q.start + q.count; i += 3) if (!gone(I[i]) && !gone(I[i + 1]) && !gone(I[i + 2])) out.push(I[i], I[i + 1], I[i + 2]); if (out.length > s) n.addGroup(s, out.length - s, q.materialIndex); }
  n.setIndex(new T.BufferAttribute(new Uint16Array(out), 1)); return n;
};
// finger and thumb directions back out of a hand's turn
const fingers = (q, d, u) => { d.set(1, 0, 0).applyQuaternion(q); u.set(0, 1, 0).applyQuaternion(q).negate(); };
export class Body {
  constructor(G) {
    this.G = G; this.rig = null; this.a = new Flow(); this.b = new Flow(); this.c = new Flow(); this.carry = new Carry(); this.ph = 0; this.t = 0; this.v = 0; this.av = 0; this.push = 0; this.goal = { R: new Goal(), L: new Goal() }; this.goal.R.sd = 'R'; this.goal.L.sd = 'L'; this.hands = { R: new Hand(), L: new Hand() }; this.two = new Goal(); this.t2 = new Float64Array(12); this.q2 = new Q(); this.fm = { R: maskOf(), L: maskOf() }; this.grips = { R: new Grip('R'), L: new Grip('L') }; this.legs = 'loco'; this.lt = 0; this.back = 0.15; this.dy = 0; this.crouch = 0; this.hip = null; this.lag = 0; this.yaw = null; this.rate = 0;
    this.sag = new V(); this.sagV = new V(); this.pv = new V(); this.guard = 0; this.side = 1; this.foot = 0; this.lad = { on: false, sway: 0, tug: 0, R: this.hold(), L: this.hold(), fR: this.hold(), fL: this.hold() }; this.plant = new V(); this.led = null; this.tap = null; this.brace = 0; this.lw3 = [0, 0, 0]; this.wing = new Wing(this); this.cloth();
  }
  // seen from outside you have a head, from your own eyes you do not
  whole(on) { const r = this.rig; if (!r || r.whole === on) return; r.whole = on; r.uni('uHide', on ? 0 : 1); this.seen.geometry = on ? r.mesh.geometry : r.av.seen; for (const q of r.gear || []) q.visible = on; }
  hold() { return { i: 0, k: 1, T: 0.2, from: new V(), at: new V(), f: 1 }; }
  async load(sex, size) {
    const G = this.G, C = G.world.casters, av = await loadAvatar(sex, size); await dress(av, QUALITY[G.set?.quality]); const old = this.rig; if (old) { G.scene.remove(old.mesh); for (const m of old.casters) { const i = C.indexOf(m); if (i >= 0) C.splice(i, 1); } old.dispose(); }
    const r = (this.rig = new Rig(av)), m = r.mesh; r.shape(G.set.build); r.whole = false; this.sex = sex; r.uni('uHide', 1); G.scene.add(m); C.push(...r.casters); m.layers.set(1);
    // the headless copy is what you see, the whole body casts the shadow
    const seen = this.seen = new T.Mesh((av.seen ||= headless(m.geometry)), m.material); seen.frustumCulled = false; seen.matrixAutoUpdate = false; m.add(seen); await this.dress(G.set?.wear);
  }
  // an outfit that will not load is no reason to stop
  async dress(id) { try { await wear(this.rig, id); } catch (e) { console.warn('These clothes did not load', id, e.message); return false; } this.hem.dye(hemOf(this.rig.look)); return true; }
  cloth() { 
    const rod = this.rodGeo(); this.rods = [0, 1].map(() => { const m = new T.Mesh(rod, WM); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.layers.enable(1); m.userData.casc = 1; this.G.scene.add(m); this.G.world.casters.push(m); return m; });
    [this.gear, this.bar] = this.handle(); this.pulls = this.grip2();
    this.chute = new Chute(this.G, this.G.set?.quality === 'phone'); this.can = this.chute.dummy; this.sleeves = new Sleeves(); this.hem = new Hem(this.G); }
  // the zipline handle. The trolley: two grooved wheels on the cable between side plates. The bar: a stem, a swivel and a grip for two hands, its middle at zero, 0.3 below the cable
  handle() {
    const A = lin([0.95, 0.55, 0.06]), S = lin([0.62, 0.66, 0.7]), D = lin([0.13, 0.15, 0.18]), g = new MB(900), b = new MB(900);
    for (const z of [-0.075, 0.075]) { g.mat(S, 0.28, 0.75); for (const s of [-1, 1]) g.tube([s * 0.012, 0.052, z], [s * 0.021, 0.052, z], 0.03, 0.036, 16); g.mat(D, 0.6).tube([-0.013, 0.052, z], [0.013, 0.052, z], 0.027, 0.027, 14, 0); g.mat(S, 0.3, 0.7).tube([-0.034, 0.052, z], [0.034, 0.052, z], 0.007, 0.007, 8); }
    for (const s of [-1, 1]) { g.mat(A, 0.35, 0.1).bev(Math.min(s * 0.024, s * 0.03), 0.018, -0.115, Math.max(s * 0.024, s * 0.03), 0.088, 0.115, 0.002); g.bev(Math.min(s * 0.024, s * 0.03), -0.07, -0.035, Math.max(s * 0.024, s * 0.03), 0.03, 0.035, 0.002); } g.mat(S, 0.3, 0.7).tube([-0.036, -0.055, 0], [0.036, -0.055, 0], 0.008, 0.008, 10);
    b.mat(D, 0.45, 0.4).tube([0, 0.012, 0], [0, 0.24, 0], 0.011, 0.011, 10); b.mat(S, 0.3, 0.7).tube([0, 0.17, 0], [0, 0.21, 0], 0.018, 0.018, 12); b.mat(S, 0.32, 0.6).tube([-0.225, 0, 0], [0.225, 0, 0], 0.0125, 0.0125, 12); b.mat(D, 0.85); for (const s of [-1, 1]) b.tube([s * 0.055, 0, 0], [s * 0.205, 0, 0], 0.0165, 0.0165, 14); b.mat(A, 0.4); for (const s of [-1, 1]) b.tube([s * 0.205, 0, 0], [s * 0.225, 0, 0], 0.022, 0.022, 14).tube([s * 0.045, 0, 0], [s * 0.055, 0, 0], 0.02, 0.02, 14); b.bev(-0.03, -0.018, -0.018, 0.03, 0.02, 0.018, 0.004);
    return [g, b].map((q) => { const m = new T.Mesh(q.geo(), WM); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.layers.enable(1); m.userData.casc = 1; this.G.scene.add(m); this.G.world.casters.push(m); return m; });
  }
  // a parachute toggle: a short soft bar, its loop of cord comes together 0.12 above it
  grip2() { const g = new MB(200); g.mat(lin([0.95, 0.55, 0.06]), 0.7).tube([-0.058, 0, 0], [0.058, 0, 0], 0.0125, 0.0125, 12); g.mat(lin([0.2, 0.24, 0.29]), 0.8); for (const s of [-1, 1]) g.tube([s * 0.054, 0, 0], [s * 0.004, 0.12, 0], 0.0035, 0.0035, 5, 0); const o = g.geo(); return [0, 1].map(() => { const m = new T.Mesh(o, WM); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.layers.enable(1); m.userData.casc = 1; this.G.scene.add(m); this.G.world.casters.push(m); return m; }); }
  rodGeo() { const g = new MB(200); g.mat(COL.DARK, 0.4, 0.4).tube([0, 0, 0], [0, 1, 0], 0.011, 0.011, 8); return g.geo(); }
  // ---- before the camera moves: how far through a stride you are, and which rung each hand is on
  step(dt) {
    const P = this.G.player, s = P.state, v = P.speed; this.t += dt; this.foot = 0; const top = s === 'wall' ? Math.max(v, 5) : v; ease(this, 'v', top, 16, dt); ease(this, 'av', top, 8, dt); /* the arms come up a little later than the legs */
    const f = Math.floor(P.stride); if (f !== this.was2) { if ((s === 'ground' || s === 'wall') && this.was2 !== undefined && this.v > 0.6) this.foot = ((f % 2) + 2) % 2 ? -1 : 1; /* 1 = left foot down, -1 = right foot */ this.was2 = f; } this.ph = (((P.stride / 2) % 1) + 1) % 1; // the player counts the steps, see walk() there
    if (s === 'ladder' && P.lad) this.climb(dt, P); else this.lad.on = false; this.glass(dt, P);
  }
  // running or jumping at a window: the forearms are up before it breaks
  glass(dt, P) {
    this.brace = Math.max(0, this.brace - dt); const s = P.state; if ((s !== 'ground' && s !== 'air') || P.speed < 3.6 || P.dive > 0.12) { if (s !== 'ground' && s !== 'air') this.brace = 0; return; }
    const o = (this.go ||= { x: 0, y: 0, z: 0 }), d = (this.gd ||= { x: 0, y: 0, z: 0 }), v = P.speed; o.x = P.p.x; o.y = P.p.y + 1.25; o.z = P.p.z; d.x = P.v.x / v; d.z = P.v.z / v; const h = this.G.phys.ray(o, d, 0.4 + v * 0.27); if (h && (h.k === 'glass' || h.k === 'partition')) this.brace = 0.3;
  }
  // hand over hand: each hand stays on its rung until it is low enough, then goes to one two or more higher
  climb(dt, P) {
    const l = P.lad, A = this.lad, vy = P.climbV ?? P.v.y, top = Math.floor((l.y1 - l.y0) / RUNG + 0.01), rail = top + 3, chest = (P.p.y - l.y0 + 1.42) / RUNG, sole = (P.p.y - l.y0) / RUNG, slide = vy < (A.slide || this.G.I?.downHeld ? -1.2 : -4.9), fz = -l.nz, fx = -l.nx; if (A.slide && !slide) A.on = false; A.slide = slide; A.rx = -fz; A.rz = fx; A.l = l;
    if (!A.on) { A.on = true; const i = Math.floor(chest + 0.35); this.take(A.R, clamp(i + 1, 0, top), 1); this.take(A.L, clamp(i, 0, top), 1); const j = Math.max(0, Math.round(sole)); this.take(A.fL, clamp(j + 1, 0, top), 1); this.take(A.fR, clamp(j, 0, top), 1); A.shut = 2; }
    A.top = top; const T = clamp(0.46 - Math.abs(vy) * 0.075, 0.145, 0.42), hands = [A.R, A.L], feet = [A.fL, A.fR];
    if (!slide) for (const [H, mid, lo, hi, reach] of [[hands, chest, -0.75, 1.15, 1.35], [feet, sole, 0.25 + 0.2 * Math.max(0, vy), 1.95, 2.1 + 0.05 * Math.max(0, vy)]]) {
      const [a, b] = H, low = a.i <= b.i ? a : b, high = low === a ? b : a, far = 1.6, gate = H === feet && vy > 3 ? 0.55 : lerp(0.72, 0.45, clamp(vy / 4));
      if (vy > 0.15) { if (low.k >= 1 && low.i - mid < lo && (high.k > gate || low.i - mid < lo - far)) { const max = H === hands ? rail : top, to = Math.min(max, Math.max(low.i + 2, Math.floor(mid + reach + (vy * T) / RUNG))); if (to > low.i) this.take(low, to === high.i ? Math.min(max, to + 1) : to, H === feet ? T * 0.88 : T); } }
      else if (vy < -0.15) { const up = H === feet ? hi : Math.max(0.2, hi + (vy * T * 0.75) / RUNG); if (high.k >= 1 && high.i - mid > up && (low.k > 0.72 || high.i - mid > up + far)) { const to = Math.max(0, Math.min(high.i - 2, Math.ceil(mid + (H === feet ? 0.3 : -1.2) + (vy * T) / RUNG))); if (to < high.i) this.take(high, to === low.i ? Math.max(0, to - 1) : to, T); } }
      else for (const h of H) if (h.k >= 1 && (h.i - mid < lo - 0.35 || h.i - mid > hi + 0.35) && (h === a ? b : a).k >= 1) this.take(h, clamp(Math.round(mid + (h === high ? 0.9 : -0.1)), 0, top), T);
    }
    for (const h of [A.R, A.L, A.fL, A.fR]) { const was = h.k; h.k = Math.min(1, h.k + dt / h.T); h.y = l.y0 + h.i * RUNG; h.w = damp(h.w ?? 0, h.i > top ? 1 : 0, 16, dt); if (was < 0.88 && h.k >= 0.88 && (h === A.R || h === A.L)) { if (A.shut > 0) A.shut--; A.tug = 1; A.last = h === A.R ? 1 : -1; this.G.event('rung', { v: vy }); } }
    A.tug *= Math.exp(-9 * dt); A.sway = damp(A.sway, slide ? 0 : clamp((A.R.i - A.L.i) * 0.5, -1, 1), 5 + Math.abs(vy), dt);
  }
  take(h, i, T) { h.fromY = h.y ?? 0; h.i = i; h.k = T === 1 ? 0.999 : 0; h.T = T === 1 ? 0.12 : T; }
  // the world position of a hand (or foot) that is holding a rung or on its way to the next, and how open the fingers are
  rung(h, sg, side, out) {
    const A = this.lad, l = A.l, k = h.k, q = clamp((k - 0.1) / 0.8), e = q * q * (3 - 2 * q), arc = Math.sin(PI * q); h.f = k >= 0.999 ? 1 : 1 - Math.min(smooth(0, 0.18, k), smooth(1, 0.86, k)); const w = lerp(side + arc * 0.018, l.w, (h.w || 0) * (h === A.R || h === A.L ? 1 : 0)), o = arc * 0.07;
    return out.set(l.x + A.rx * w * sg + l.nx * o, lerp(h.fromY, h.y, e) + arc * 0.012, l.z + A.rz * w * sg + l.nz * o);
  }
  // ---- legs
  strideLegs(P, dt, A) {
    const v = this.v, i = row(LEGS, v), a = LEGS[i], b = LEGS[i + 1], k = smooth(a[0], b[0], v); if (i) A.copy(this.b.stride(a[1], this.ph, a[2], a[3])); else A.copy(this.b.glide('idle', this.t)); if (k > 0) A.mix(this.c.stride(b[1], this.ph, b[2], b[3]), k);
    ease(this, 'crouch', P.h < 1.5 ? 1 : 0, 17, dt); if (this.crouch > 0.01) { this.c.glide('crouch', this.t); const w = smooth(0, 1.6, v); if (w > 0) this.c.mix(this.b.stride('crouchwalk', this.ph, 0.05, 0), w); A.mix(this.c, this.crouch); }
  }
  kind(P) { const s = P.state; return P.dead ? (s === 'ground' ? 'loco' : 'freefall') : s === 'swim' ? 'fly' : s === 'ground' ? 'loco' : s === 'scale' ? 'wall' : s === 'wall' || s === 'slide' || s === 'ladder' || (s === 'drive' && !(this.G.drive.in < 0)) || s === 'roll' ? s : s === 'drive' ? 'loco' : s === 'suit' ? 'fly' : s === 'air' && P.dive > 0.2 ? 'fly' : s === 'air' && P.peak - P.p.y > 5 ? 'freefall' : 'jumpair'; }
  posture(P, dt) {
    let jump = 0; const k = this.kind(P), A = this.rig.pose; if (this.legs === 'ladder') this.carry.see(A); const C = this.a, s = P.state; if (k !== this.legs) { jump = k === 'roll' || k === 'ladder' ? 26 : k === 'loco' ? 19 : k === 'freefall' ? 9 : 16; this.legs = k; this.lt = 0; } this.lt += dt;
    if (k === 'loco') this.strideLegs(P, dt, A); else if (k === 'wall') A.copy(C.stride('wallrun', this.ph, 0.1, 0)); else if (k === 'roll') A.copy(C.glide('crouch', this.t)); else if (k === 'ladder') A.copy(C.glide('idle', this.t)); else if (k === 'slide') A.copy(C.glide(k, this.lt * 0.6)); else A.copy(C.glide(k, this.lt * (s === 'chute' || s === 'zip' || s === 'hook' ? 0.8 : 1.1)));
    if (k === 'fly' || k === 'jumpair' || k === 'freefall' || k === 'wall') { const h = k === 'fly' ? 0.98 : 0.92; A.p[0] *= 0.2; A.p[2] *= 0.2; A.p[1] = clamp(A.p[1], h - 0.12, h + 0.06); } else { A.p[0] *= 0.6; A.p[2] = 0; }
    this.carry.step(A, jump, jump, dt);
  }
  // ---- where each hand goes. sg: 1 right, -1 left. low: you look down at yourself, and the arms hang at your sides instead of coming up with your eyes
  swing(g, sg, P) {
    const v = this.av, m = (j) => along(ARM, v, j), th = this.ph * 2 * PI + (sg > 0 ? 0 : PI) + 0.25, sw = Math.cos(th) + 0.1 * Math.cos(2 * th), run = clamp(v / 9), n = this.t * (0.55 + 0.1 * sg);
    const still = 1 - smooth(1.2, 3.4, v), low = Math.max(smooth(0.3, 0.8, -P.pitch), still), /* standing or strolling, they hang at your sides, out of sight unless you look down */ calm = low * (1 - run), up = lerp(m(1) + m(2) * sw, 0.02 + 0.6 * m(2) * sw, calm), el = lerp(m(3) + m(4) * Math.cos(th - 0.5), 0.3, calm), c = up + el, lu = 0.253, lf = 0.24, y = -0.25 - lu * Math.cos(up) - lf * Math.cos(c), z = -0.03 + lu * Math.sin(up) + lf * Math.sin(c), wob = Math.sin(n) * 0.006 + Math.sin(n * 2.7 + sg) * 0.004, br = this.breath || 0, lag = 0.2 * run * Math.sin(th - 0.4);
    g.at('loco', m(5) + 0.055 * calm - clamp(z / 0.33) * 0.1 * run + clamp(-z / 0.2) * 0.02 + wob, y + br * 0.4 + sg * 0.006, z + wob - 0.3 * low, -0.12 - 0.12 * run, -Math.cos(c - 0.12 + lag), Math.sin(c - 0.12 + lag), -0.28 - 0.1 * sg - 0.35 * (1 - clamp(v / 3)), Math.sin(c) * 0.9 + 0.1, Math.cos(c) * 0.9, 0.3); g.look = 0.5 * (1 - low); g.sk = 0.4 * (1 - low); g.pole[0] = 0.34; g.pole[1] = -0.5; g.pole[2] = -0.8; g.bend = 0.5; g.sh[2] = -0.03 + 0.035 * sw * run - 0.29 * low; return sw;
  }
  reach(g, sg, P, dt) {
    const s = P.state, t = this.t, lead = sg === this.side, G = this.G;
    if (s === 'ground') { this.swing(g, sg, P); if (this.crouch > 0.5) { const q = Math.cos(this.ph * 2 * PI + (sg > 0 ? 0 : PI)) * clamp(this.v / 2); g.at('crouch', 0.23, -0.36 + 0.02 * sg, 0.24 + 0.07 * q, -0.2, 0.05, 0.95, -0.55, 0.75, 0, 0.35); g.look = 0.6; } if (P.wallHold > 0 && P.front) this.wallHands(g, sg, P); if (P.dead) g.at('dead', 0.5, -0.45, 0.1, 0.8, -0.3, 0.3, -0.3, 0.2, 0.9, 0.2); }
    else if (s === 'air') {
      const drop = P.peak - P.p.y, vy = P.v.y, land = vy < -3 && G.alt !== undefined ? smooth(0.42, 0.12, G.alt / -vy) : 0, w = t * 7.5 + (lead ? 0 : 2.6);
      if (P.dive > 0.12) { const o = smooth(0.35, 0.9, P.t) * (1 - smooth(0.6, 0.2, (G.alt ?? 9) / Math.max(1, -vy))); g.at('dive', 0.035 + 0.15 * o, -0.09 - 0.02 * o + 0.006 * Math.sin(t * 19 + sg), 0.5, -0.06 + 0.3 * o, 0.12, 1, -0.9, 0.35, 0, 0.06); g.flat = 0.7; g.look = 1; g.sh[1] = -0.2; g.sh[2] = 0.04; g.pole[1] = -0.7; }
      else if (P.jet > 0.08) { const j = clamp(P.jet), b = 0.004 * Math.sin(t * 41 + sg * 2) * j; g.at('jet', 0.33 + 0.03 * j, -0.25 + b, 0.36, 0.35, -0.3, 0.85, -0.75, 0.55, 0.2, 0.45); g.look = 0.6; g.loose = 1.5; }
      else if (P.vaultT > 0 && !lead) { g.at('over', 0.21, -0.34, 0.4, -0.1, 0.1, 0.95, -0.95, 0.1, 0, 0); g.flat = 1; g.bend = 1.3; }
      else if (P.launch && vy > -4) { const q = smooth(16, 0, vy); g.at('launch', 0.36 + 0.08 * q + 0.01 * Math.sin(w), -0.27 + 0.06 * q, 0.34, 0.35, -0.3 + 0.5 * q, 0.85, -0.7, 0.6, 0.1, 0.12); g.look = 0.7; }
      else if (P.halo > 0.3) { const j = 0.012 * Math.sin(t * 21 + sg) + 0.02 * Math.sin(t * 1.9 + sg * 2); g.at('halo', 0.44, -0.06 + j - 0.06 * land, 0.44, 0.12, 0.42 + j * 3, 0.9, -0.95, 0.15, 0.1, 0.1); g.look = 1; g.spread = SPREAD; g.pole[0] = 1.1; g.pole[1] = -0.3; } // the box: elbows out, hands level with the head, lying on the air
      else if (P.panic > 0.3) { const q = t * 12.5 + (lead ? 0 : 2.3), b = t * 8.1 + sg; g.at('panic', 0.3 + 0.13 * Math.cos(q * 0.8), -0.14 + 0.2 * Math.sin(q), 0.4 + 0.13 * Math.cos(q), 0.35 * Math.sin(b), 0.45 + 0.5 * Math.sin(q + 1), 0.8, -0.8, 0.5, 0.3 * Math.cos(b), 0.05 + 0.25 * (0.5 + 0.5 * Math.sin(b))); g.look = 0.9; g.spread = SPREAD; g.y = 24; return; }
      else if (drop > 3.2) { const q = smooth(3.2, 9, drop) * (1 - land); g.at('fall', 0.4 + 0.03 * Math.cos(w * 0.7), -0.3 + 0.1 * q * Math.sin(w) - 0.05 * land, 0.27 + 0.08 * q * Math.cos(w) + 0.07 * land, 0.3 - 0.4 * land, 0.12, 0.9, -0.7, 0.65, 0.1, 0.12); g.look = 0.7; g.loose = 1.4; }
      else { const q = smooth(4, -3, vy); lead ? g.at('air', lerp(0.27, 0.35, q), lerp(-0.22, -0.3, q), lerp(0.4, 0.34, q), 0.02, 0.32, 0.9, -0.6, 0.75, 0, 0.18) : g.at('air', lerp(0.4, 0.37, q), lerp(-0.42, -0.33, q), lerp(0.16, 0.3, q), 0.25, 0.05, 0.9, -0.7, 0.65, 0.1, 0.22); g.p[1] -= 0.05 * land; g.look = 0.7; }
    } else if (s === 'vault' && P.mv) {
      const m = P.mv, k = P.t / m.T; if (sg < 0 && k < 0.72) this.press(g, sg, m.ux, m.uz, this.plant, 0.2, 'vault', smooth(0.5, 0.72, k)); else sg < 0 ? g.at('over', 0.33, -0.5, 0.02, 0.1, -0.5, 0.75, -0.8, 0.4, 0.2, 0.25) : g.at('over', 0.33, -0.3, 0.3, 0.12, 0.25, 0.9, -0.55, 0.8, 0, 0.3);
    } else if (s === 'mantle' && P.mv) {
      const m = P.mv, k = P.t / m.T; if (m.ladder && k < 0.58) this.stepOff(g, sg, m, k); else if (m.swing && k < 0.4) { sg > 0 ? g.at('punch', 0.12, -0.12, 0.3 + 0.24 * smooth(0, 0.16, k), -0.15, 0.25, 1, -0.9, 0.35, 0, 1) : g.at('guard', 0.1, -0.1, 0.3, -0.45, 0.8, 0.35, -0.3, 0.35, -0.8, 0.9); g.look = 1; }
      else if (k < 0.78 && !m.ladder && !m.swing) this.press(g, sg, m.ux, m.uz, this.plant, 0.21 + 0.01 * sg, 'mantle', smooth(0.62, 0.78, k), 1 - smooth(0.16, 0.42, k)); else { g.at('push', 0.24, -0.5, 0.2, -0.05, -0.2, 0.95, -0.9, 0.35, 0.1, 0.25); g.look = 0.6; }
    } else if (s === 'ladder' && this.lad.on) this.climbing(g, sg, P);
    else if (s === 'scale') this.upWall(g, sg, P);
    else if (s === 'wall') { const near = Math.sign(P.fwd[0] * P.wall.nz - P.fwd[1] * P.wall.nx) !== sg; if (near && P.wall.top > P.p.y + P.eye - 0.8) this.onWall(g, sg, P); else { const c = Math.cos(this.ph * 2 * PI + (sg > 0 ? 0 : PI)); /* the free arm: out to the side in an arch, for balance */ g.at('arch', 0.4 + 0.02 * c, -0.17 + 0.025 * c, 0.42 + 0.03 * c, -0.3, 0.3, 0.9, -0.85, 0.42, -0.3, 0.2); g.spread = SPREAD; g.look = 0.75; g.pole[0] = 1.1; g.pole[1] = -0.35; g.pole[2] = -0.2; g.sh[1] = -0.2; g.y = EASE.wall; } }
    else if (s === 'slide') { sg < 0 ? g.at('slide', 0.4, -0.5, 0.22, 0.35, -0.12, 0.9, -0.92, 0.35, 0, 0.05) : g.at('slide', 0.3, -0.27, 0.36, 0.05, 0.4, 0.9, -0.55, 0.8, 0, 0.28); g.look = 0.6; }
    else if (s === 'roll') { const q = smooth(0.06, 0.24, P.t) * (1 - smooth(0.5, 0.72, P.t)); g.at('roll', lerp(0.17, 0.12, q), lerp(-0.24, -0.33, q) + 0.02 * sg, lerp(0.42, 0.25, q), lerp(-0.1, -0.6, q), lerp(0.5, 0.15, q), lerp(0.9, 0.7, q), lerp(-0.95, -0.2, q), lerp(0.1, 0.95, q), 0, lerp(0.05, 0.55, q)); g.flat = 0.6 * (1 - q); g.look = 1; }
    else if (s === 'zip' && P.zip) G.arms.out && sg > 0 ? g.at('rest', ...REST) : this.hang(g, sg, P);
    else if (s === 'swim') { const q = ((P.wash || 0) / 2.4 + (P.speed > 0.6 ? 0 : t * 0.35)) * 2 * PI, o = 0.5 - 0.5 * Math.cos(q), f = Math.sin(q) > 0 ? o : o * 0.6; g.at('swim', 0.12 + 0.36 * f, -0.22 - 0.1 * o, 0.52 - 0.24 * o, 0.1 + 0.5 * f, 0, 0.9, -0.55, 0.8, 0, 0.08); g.look = 0.6; }
    else if (s === 'suit') { this.wing.reach(g, sg, P); const w = clamp((g.pole[1] + 0.9) / 0.35); g.pole[1] = lerp(-0.4, 0.2, w); g.pole[2] = -0.95; /* the elbows point at your feet, not at the ground */ }
    else if (s === 'chute') this.toggle(g, sg, P);
    else if (s === 'drive') {
      const D = G.drive, n = sg > 0 ? 'R' : 'L', w = D?.car && D.grab(), h = w && w[n], o = !h && D?.car && D.door?.(n), e = !h && !o && D?.rest?.(n); if (h) { this.wheel(g, h); if (D.car.bike) { g.pole[0] = 1; g.pole[1] = -0.2; g.pole[2] = -0.45; } } else if (e) { this.wheel(g, e, 'door'); g.pole[0] = 1.1; g.pole[1] = -0.15; } else if (o) this.wheel(g, o, 'door'); else if (w || (D?.guest && D.in > 1.8)) { g.at('lap', 0.13, -0.6, 0.24, -0.25, -0.3, 0.92, -0.9, 0.25, -0.1, 0.32); g.look = 0; } else g.at('rest', ...REST); }
    else g.at('rest', ...REST); g.y = EASE[g.key] ?? 19;
  }
  // hanging from the handle: both hands around the bar, or the left one alone while the right holds a gun
  hang(g, sg, P) {
    const Z = this.trolley(P), one = !!this.G.arms.out, a = one ? -0.118 : 0.13 * sg, f = Z.f, q = P.zip.brake ? 1 : 0, j = q * Math.sin(this.t * 47 + sg) * 0.0012; g.at('zip', Z.bar.x + Z.r.x * a, Z.bar.y + Z.r.y * a + j, Z.bar.z + Z.r.z * a, f.x * 0.62, 0.76, f.z * 0.62, -Z.r.x * sg, -Z.r.y * sg, -Z.r.z * sg, 1);
    g.round([rod(_s.copy(Z.bar).addScaledVector(Z.r, -0.205), _e.copy(Z.bar).addScaledVector(Z.r, 0.205), 0.0165)], 0.0165 - 0.0015 * q, 1.4, this.pose(g.sd, 'b17')); g.amount = 0.96 + 0.04 * q; g.sh[0] = 0.2; g.sh[1] = -0.13; g.pole[0] = 0.42; g.pole[1] = -0.6; g.lean = 0.05; g.bend = 1.2; g.loose = 0;
  }
  // the trolley on the cable and the bar that hangs from it. It swings a little, and turns with you on its swivel
  trolley(P) {
    const Z = (this.tz ||= { at: new V(), bar: new V(), r: new V(), f: new V(), up: new V(), sx: { x: 0, v: 0 }, sz: { x: 0, v: 0 }, sy: { x: 0, v: 0 }, t: -1 }); if (Z.t === this.t) return Z; if (this.t - Z.t > 0.3) { Z.sx.v = 0.8; Z.sz.v = -2.6; Z.sy.v = 1.5; Z.sx.x = Z.sz.x = Z.sy.x = 0; } Z.t = this.t;
    const z = P.zip, A = z.z.a, [fx, fz] = P.fwd, w = this.G.feel?.W || 0, away = 0.3 + 0.26 * w, h = Math.min(this.dt, 0.05), n = 4; const push = P.zip.brake ? 14 : 0; for (const o of [Z.sx, Z.sz]) for (let i = 0; i < n; i++) { o.v += ((o === Z.sz ? push : 0) - 30 * o.x - 2.2 * o.v) * (h / n); o.x += o.v * (h / n); } for (let i = 0; i < n; i++) { Z.sy.v += (-240 * Z.sy.x - 9 * Z.sy.v) * (h / n); Z.sy.x += Z.sy.v * (h / n); }
    const gx = P.p.x + fx * away, gz = P.p.z + fz * away, k = (gx - A.x) * z.ux + (gz - A.z) * z.uz, l = z.ux * z.ux + z.uz * z.uz, m = k / Math.max(l, 1e-4), sway = Math.sin(this.t * 2.3) * 0.012 + Z.sx.x * 0.12; Z.at.set(A.x + z.ux * m, A.y + z.uy * m, A.z + z.uz * m);
    Z.r.set(-fz, 0, fx); Z.f.set(fx, 0, fz); if (this.G.arms.out) { Z.r.y = 0.1; Z.r.normalize(); } const drop = 0.27 + 0.13 * w; Z.bar.set(Z.at.x + (gx - Z.at.x) * 0.7 + Z.r.x * sway - fx * Z.sz.x * 0.1, Z.at.y - drop - Z.sy.x * 0.35 + Math.sin(this.t * 34) * 0.0025, Z.at.z + (gz - Z.at.z) * 0.7 + Z.r.z * sway - fz * Z.sz.x * 0.1); return Z;
  }
  // A hand on top of an edge, the palm flat and the fingers bent to what is under them. off: 0 to 1 pushing away, the wrist comes up first. hang: 1 while you still hang from it, the wrist below and outside, the fingers hooked over
  press(g, sg, ux, uz, at, side, key, off = 0, hang = 0) {
    const L = this.led, ax = L ? L.ux : ux, az = L ? L.uz : uz, c = -uz * side * sg, d = ux * side * sg, h = L ? hang : 0, y = lerp(at.y + 0.026 + 0.05 * off, at.y - 0.035, h * h * h), b = -0.065 * smooth(0, 0.5, h) + 0.02 * off; /* over the edge first, then in */ g.at(key, at.x + c + ax * b, y, at.z + d + az * b, ux * 0.95 + uz * 0.14 * sg, lerp(-0.1 - 0.55 * off, 0.75, h), uz * 0.95 - ux * 0.14 * sg, uz * sg, 0, -ux * sg, 0.1);
    g.world = true; g.flat = 0.85; g.bend = 1.5; g.pole[0] = 0.4; g.pole[1] = -0.3; g.pole[2] = -1; g.top = L; g.shape = L ? L.shape : [flat(_s.copy(at), UP)]; g.amount = lerp(1, 0.4, off); g.spread = SPREAD; g.rate = 30; g.sh[1] = -0.25 - 0.15 * (1 - h); g.sh[2] = 0.05; // the shoulder comes down over the hand
  }
  climbing(g, sg, P) {
    const A = this.lad, l = A.l, h = sg > 0 ? A.R : A.L, fx = -l.nx, fz = -l.nz, ix = -A.rx * sg, iz = -A.rz * sg;
    // the side rails are flat bars, 44 by 70 mm. Sliding, they run through loose hands
    const onRail = (y, key, amount) => { const x = l.x + A.rx * sg * l.w, z = l.z + A.rz * sg * l.w; g.at(key, x, y, z, fx, 0.08, fz, 0, 1, 0, 0.85); _m4.makeBasis(_s.set(A.rx, 0, A.rz), UP, _e.set(l.nx, 0, l.nz)).setPosition(x, y, z); g.round([box(_m4, 0.022, 0.4, 0.035, 0.004)], 0.022, 0.75, this.pose(g.sd, 'rail')); g.amount = amount; g.lean = 0.04; };
    if (A.slide) { const r = clamp(-(P.climbV || 0) / 10), j = Math.sin(this.t * 61 + sg) * Math.sin(this.t * 23 + sg * 2) * 0.004 * r; onRail(P.p.y + 1.5 + 0.06 * sg + j, 'rail', 0.9 + j * 4); }
    else if (h.i > A.top) { const p = this.rung(h, sg, 0.145, _p), y = p.y, ox = p.x - (l.x + A.rx * sg * l.w), oz = p.z - (l.z + A.rz * sg * l.w); onRail(y, 'post', h.f); g.p[0] += ox; g.p[2] += oz; }
    else {
      const p = this.rung(h, sg, 0.145, _p), r = clamp((p.y - P.p.y - 1.42) / 0.45, -1, 1); g.at('ladder', p.x, p.y, p.z, fx * (0.8 - 0.25 * r), 0.62 + 0.42 * r, fz * (0.8 - 0.25 * r), ix, 0, iz, h.f);
      const y = h.k < 0.5 ? h.fromY : h.y; g.round([rod(_s.set(l.x + A.rx * 0.21, y, l.z + A.rz * 0.21), _e.set(l.x - A.rx * 0.21, y, l.z - A.rz * 0.21), 0.014)], 0.014, 1.3, this.pose(g.sd, 'b14')); g.amount = h.f; g.rate = 34 + 5 * Math.abs(P.climbV || 0); }
    g.bend = 1.2; g.pole[0] = 0.75; g.pole[1] = -0.75; g.pole[2] = -0.15; g.sh[2] = 0.02; g.sh[1] = -0.24;
  }
  // stepping off at the top: the hands stay on the rails while you go through between them, then push off
  stepOff(g, sg, m, k) {
    const l = m.ladder, rx = l.nz, rz = -l.nx, x = l.x + rx * sg * l.w, z = l.z + rz * sg * l.w, y = l.y1 + 0.78 - 0.1 * k + 0.04 * sg; g.at('post', x, y, z, -l.nx, -0.1, -l.nz, 0, 1, 0, 0.85); _m4.makeBasis(_s.set(rx, 0, rz), UP, _e.set(l.nx, 0, l.nz)).setPosition(x, y, z); g.round([box(_m4, 0.022, 0.3, 0.035, 0.004)], 0.022, 1.1, this.pose(g.sd, 'rail')); g.amount = 1 - smooth(0.42, 0.56, k); g.bend = 1.2; g.pole[0] = 0.8; g.pole[1] = -0.6; g.pole[2] = -0.6;
  }
  // steering wheel, handlebar or door: the car says where the hand is, what it closes on and how far
  wheel(g, h, key = 'wheel') { const p = h.p, d = h.d, u = h.u; g.at(key, p.x, p.y, p.z, d.x, d.y, d.z, u.x, u.y, u.z, h.f ?? 0.85); g.round(h.shape || null, h.rad || 0, h.swing ?? 0.9, h.pose && this.pose(g.sd, h.pose, h.first)); g.open1 = !!h.first; g.amount = h.amount ?? 1; if (h.fix) g.fix = h.fix; if (h.lean !== undefined) g.lean = h.lean; if (h.rate) g.rate = h.rate; g.bend = 1.2; g.pole[0] = 0.6; if (this.G.drive.car.bike) { g.sk = 0; const low = this.G.drive.car.bow || 0.4; g.sh[0] = 0.19; g.sh[1] = -0.31; g.sh[2] = 0.13 * low - 0.01; g.pole[0] = 1.0 - 0.75 * low; g.pole[1] = -0.75; } else { const K = this.rig.ik[g.sd]; g.sh[2] -= Math.max(0, K.lu + K.lf - 0.5) * 2; /* longer arms sit further back */ } }
  // the two toggles of the parachute: a short bar on a loop of cord. Where they hang now, in the world
  toggles(P) {
    const G = this.G, Z = (this.tg ||= { R: new V(), L: new V(), pR: 0, pL: 0, y: { x: 0, v: 0 }, t: -1, r: new V(), last: -9 }); if (Z.t === this.t) return Z; if (this.t - Z.last > 0.3) { Z.y.x = 0; Z.y.v = 2.4; Z.pR = Z.pL = 0; } Z.t = Z.last = this.t;
    const h = Math.min(this.dt, 0.05), I = G.I || ZERO, both = I.my < -0.2 || (P.chAlt ?? 9) < 2.6 ? 0.27 : 0, w = G.feel?.W || 0, [fx, fz] = P.fwd, k = P.canopy, n = 4; for (let i = 0; i < n; i++) { Z.y.v += (-130 * Z.y.x - 7 * Z.y.v) * (h / n); Z.y.x += Z.y.v * (h / n); }
    Z.pR = damp(Z.pR, Math.max(both, Math.max(0, I.mx || 0) * 0.22), 7, h); Z.pL = damp(Z.pL, Math.max(both, Math.max(0, -(I.mx || 0)) * 0.22), 7, h); Z.r.set(-fz, 0, fx);
    for (const sg of [1, -1]) { const n = sg > 0 ? 'R' : 'L', a = sg * ((G.view.aspect < 1 ? 0.165 : 0.245) - 0.02 * Z['p' + n]) + Math.sin(this.t * 1.3) * 0.012, up = P.eye + P.eyeLag + 0.13 + 0.05 * k - Z['p' + n] + Z.y.x * 0.45 + Math.sin(this.t * 1.7 + sg) * 0.006 - 0.26 * w, f = 0.35 + 0.12 * w + Z.y.x * 0.1; Z[n].set(P.p.x - fz * a + fx * f, P.p.y + up, P.p.z + fx * a + fz * f); } return Z;
  }
  toggle(g, sg, P) {
    const Z = this.toggles(P), p = sg > 0 ? Z.R : Z.L, [fx, fz] = P.fwd, r = Z.r; g.at('chute', p.x, p.y, p.z, fx * 0.4, 1, fz * 0.4, -r.x * sg, 0, -r.z * sg, 1); g.round([rod(_s.copy(p).addScaledVector(r, -0.056), _e.copy(p).addScaledVector(r, 0.056), 0.0125)], 0.0125, 0.9, this.pose(g.sd, 'b12'));
    g.sh[0] = 0.21; g.sh[1] = -0.17; g.pole[0] = 0.7; g.pole[1] = -0.5; g.bend = 1.2; g.look = 0.6;
  }
  // ---- a quick use of the nearest hand: a finger on a button, a palm on a panel, a hand round a thing, an open hand in greeting. It is only seen: whatever it is for has already happened.
  // p, n: the place and the way it faces, in the world. kind: press, push, grab, turn or greet. hold: call it every frame while the button is held down
  touch({ p, n, kind = 'press', side = null, hold = false }) {
    const G = this.G, P = G.player, A = G.arms, s = P.state; if (P.dead || (s !== 'ground' && s !== 'air') || A.rel > 0 || A.ads > 0.5 || this.guard > 0.3) return false; const o = this.tap; if (o && hold && o.kind === kind) { o.p.copy(p); if (n) o.n.copy(n); o.keep = 0.12; return true; }
    const [fx, fz] = P.fwd, dx = p.x - P.p.x, dz = p.z - P.p.z, sd = A.out ? 'L' : side || (-dx * fz + dz * fx > -0.04 ? 'R' : 'L'); this.tap = { sd, kind, t: 0, keep: hold ? 0.12 : 0, p: new V(p.x, p.y, p.z), n: new V(n?.x ?? -fx, n?.y ?? 0, n?.z ?? -fz).normalize() }; return true;
  }
  tapping(dt, cam) {
    const o = this.tap; if (!o) return; const P = this.G.player, s = P.state, k = o.kind, long = k === 'greet' ? 0.75 : k === 'grab' ? 0.5 : 0.34; if ((s !== 'ground' && s !== 'air') || P.dead) { this.tap = null; return; } o.t += dt; if (o.keep > 0) { o.keep -= dt; o.t = Math.min(o.t, 0.27); } if (o.t > long) { this.tap = null; return; }
    const sg = o.sd === 'R' ? 1 : -1, g = this.goal[o.sd], [fx, fz] = P.fwd, rx = -fz * sg, rz = fx * sg, n = o.n, q = smooth(0.08, 0.25, o.t);
    if (k === 'greet') { g.at('touch', 0.3, -0.17 + 0.02 * Math.sin(o.t * 13), 0.42, 0.12 * Math.sin(o.t * 13), 1, 0.12, -0.95, 0, -0.3, 0.12); g.flat = 0.5; g.look = 0.6; g.bend = 0.68; g.y = 13; g.spread = SPREAD; return; }
    if (k === 'grab' && o.t > 0.29) { g.at('bring', 0.17, -0.42, 0.24, -0.45, -0.35, 0.8, -0.5, 0.6, 0.3, 0.95); g.look = 0.5; g.y = EASE.bring; return; }
    // no further than the arm goes: a thing out of reach is only pointed at
    const S = _w1.set(P.p.x + rx * 0.175, cam.position.y - 0.25, P.p.z + rz * 0.175), at = _w2.copy(o.p), to = _w3.copy(at).sub(S), ahead = to.x * fx + to.z * fz; if (ahead < 0.3) { at.x += fx * (0.3 - ahead); at.z += fz * (0.3 - ahead); to.copy(at).sub(S); } const l = to.length(), most = k === 'press' ? 0.66 : 0.6, near = l < most; to.multiplyScalar(1 / Math.max(l, 1e-3)); if (!near) at.copy(S).addScaledVector(to, most);
    if (k === 'press') { const d = to.clone().addScaledVector(n, -0.9).normalize(), b = 0.186 + 0.055 * (1 - q); g.at('touch', at.x - d.x * b, at.y - d.y * b, at.z - d.z * b, d.x, d.y, d.z, -rx * 0.75, 0.65, -rz * 0.75, 0.9); g.fix = POINT; g.shape = [flat(at, n)]; g.world = true; g.bend = 0.7; }
    else if (k === 'push') { const b = 0.024 + 0.05 * (1 - q); g.at('touch', at.x + n.x * b - to.x * 0.05, at.y + n.y * b - 0.055, at.z + n.z * b - to.z * 0.05, -n.x * 0.55, 0.85, -n.z * 0.55, -rx, 0.1, -rz, 0.05); g.world = true; g.flat = 0.8; g.bend = 1.0; g.shape = [flat(at, n)]; g.spread = SPREAD; }
    else { const w = k === 'turn' ? 1.1 * smooth(0.2, 0.34, o.t) * sg : 0, u = _u.set(-rx, 0.8, -rz).applyAxisAngle(_d.copy(n), w); g.at('touch', at.x, at.y, at.z, to.x - n.x, to.y - n.y, to.z - n.z, u.x, u.y, u.z, 0.8); g.round([rod(_s.copy(at).addScaledVector(u, -0.04), _e.copy(at).addScaledVector(u, 0.04), 0.016)], 0.016, 0.6, this.pose(g.sd, 'b17')); g.bend = 0.8; }
    g.y = EASE.touch;
  }
  // the forearms in front of the face, one a little higher than the other
  shield(R, L, one) { for (const [g, sg] of [[R, 1], [L, -1]]) { if (one && sg > 0) continue; g.at('brace', 0.075 + 0.02 * sg, -0.085 + 0.045 * sg, 0.27 + 0.045 * sg, -0.8, 0.52, 0.12, -0.15, 0.35, -0.9, 1); g.look = 1; g.pole[0] = 1.2; g.pole[1] = -0.55; g.pole[2] = 0.35; g.sh[2] = 0.03; g.bend = 0.6; g.y = EASE.brace; } }
  // the hand nearest the wall brushes along it, a little further ahead on every stride
  // running straight up it: palm after palm against the wall, and at the top both reach for an edge
  upWall(g, sg, P) {
    const w = P.wall, q = smooth(0.45, 0.75, P.t), sw = Math.cos(P.stride * PI + (sg > 0 ? 0 : PI)), a = w.face + (w.nx + w.nz) * 0.03, c = sg * 0.24, y = P.p.y + P.eye + lerp(-0.12 + 0.2 * sw, 0.34, q), off = (1 - q) * 0.1 * Math.max(0, -sw), f = a + (w.nx + w.nz) * off;
    g.at('wall', w.nx ? f : P.p.x + w.nz * c, y, w.nx ? P.p.z - w.nx * c : f, -w.nx * 0.15, 0.97, -w.nz * 0.15, -w.nz * sg, 0.1, w.nx * sg, 0.08); g.world = true; g.flat = 0.8; g.bend = 1.3; g.shape = [flat(_s.set(w.nx ? w.face : 0, 0, w.nx ? 0 : w.face), _e.set(w.nx, 0, w.nz))]; g.spread = SPREAD; g.pole[0] = 0.7; g.pole[1] = -0.9; g.pole[2] = 0; g.y = 26;
  }
  onWall(g, sg, P) {
    const w = P.wall, sw = Math.cos(this.ph * 2 * PI + (sg > 0 ? 0 : PI)), v = P.speed || 1, tx = P.v.x / v, tz = P.v.z / v, a = w.face + (w.nx + w.nz) * 0.03, f = 0.42 + 0.05 * sw, y0 = P.p.y + P.eye - (0.2 + 0.2 * (this.G.feel?.W || 0)) + 0.02 * sw, px = P.p.x + tx * f, pz = P.p.z + tz * f, q = w.face - (w.nx + w.nz) * 0.11, over = w.top < y0 + 0.13; // a wall that ends below the hand: the palm slides along its top
    over ? g.at('wall', w.nx ? q : px, w.top + 0.03, w.nx ? pz : q, tx, 0.05, tz, w.nx, 0, w.nz, 0.08) : g.at('wall', w.nx ? a : px, y0, w.nx ? pz : a, tx * 0.62, 0.78, tz * 0.62, tx * 0.78, -0.62, tz * 0.78, 0.06);
    g.world = true; g.flat = 0.7; g.bend = 1.0; g.shape = [over ? flat(_s.set(0, w.top, 0), _e.set(0, 1, 0)) : flat(_s.set(w.nx ? w.face : 0, 0, w.nx ? 0 : w.face), _e.set(w.nx, 0, w.nz))]; g.spread = SPREAD; g.pole[0] = 0.4; g.pole[1] = -1; g.pole[2] = 0;
  }
  // a fist on something hard: the hand flies back, hangs and is shaken out. The head jerks with it
  ouch() { this.hurtS = this.fist || 1; this.hurtT = 1.25; const F = this.G.feel; F.jk.v -= 1.5; F.jr.v += this.hurtS * 1.3; this.G.shake = Math.min(1, (this.G.shake || 0) + 0.35); }
  shake(R, L, dt) {
    if (!(this.hurtT > 0)) return; this.hurtT -= dt; const t = 1.25 - this.hurtT, s = this.G.player.state; if (t < 0.14 || this.G.arms.out || (s !== 'ground' && s !== 'air')) return; const sg = this.hurtS, g = sg > 0 ? R : L, a = smooth(0.14, 0.3, t) * (1 - smooth(0.95, 1.25, t)), w = Math.sin((t - 0.2) * 30) * a;
    g.at('ouch', 0.14 + 0.05 * w, -0.13 - 0.04 * Math.abs(w), 0.42, -0.25 + 0.75 * w, 0.25 - 0.5 * a, 0.9, -0.6, 0.75, 0.25 * w, lerp(0.8, 0.12, a)); g.look = 1; g.y = 30; g.bend = 1.3; g.spread = SPREAD; const o = sg > 0 ? L : R; o.at('hold', 0.11, -0.27, 0.34, -0.75, 0.25, 0.6, -0.4, 0.7, 0.2, 0.35); o.look = 0.8; }
  // the arm with the grappling hook points at where it goes, while it flies and while it pulls
  hooked(R, L, P) {
    const H = this.G.hook; if (this.G.arms.out || P.state === 'drive' || P.dead || (H.st !== 'fly' && H.st !== 'pull')) return; const g = H.side === 'R' ? R : L, sg = H.side === 'R' ? 1 : -1, v = _s.copy(H.tip).sub(this.G.cam.position), q = _q.copy(this.G.cam.quaternion).invert(); v.applyQuaternion(q).normalize(); const x = v.x * sg, z = Math.max(0.25, -v.z), y = clamp(v.y, -0.8, 0.9), k = H.st === 'pull' ? 0.02 * Math.sin(this.t * 37) : -0.06 * smooth(0.12, 0, H.t);
    g.at('hook', 0.13 + 0.34 * x, -0.13 + 0.42 * y + k * 0.3, 0.3 + 0.28 * z + k, x, y + 0.05, z, -0.85, 0.5, 0.1, 0.85); g.look = 1; g.y = 30; g.bend = 1.1; }
  // both palms on the wall you ran into
  wallHands(g, sg, P) {
    const w = P.front, [fx, fz] = P.fwd, a = w.face + (w.nx + w.nz) * 0.03, o = 0.23 * sg, x = P.p.x - fz * o, z = P.p.z + fx * o, y = Math.min(P.p.y + P.eye - 0.13 - 0.02 * sg, w.top - 0.1), rx = -fz * sg, rz = fx * sg; g.at('hands', w.nx ? a : x, y - 0.06, w.nx ? z : a, -w.nx * 0.5, 0.86, -w.nz * 0.5, -rx, 0.1, -rz, 0.05);
    g.world = true; g.flat = 0.8; g.bend = 1.2; g.shape = [flat(_s.set(w.nx ? w.face : 0, 0, w.nx ? 0 : w.face), _e.set(w.nx, 0, w.nz))]; g.spread = SPREAD; g.pole[0] = 0.55; g.pole[1] = -0.9; g.pole[2] = -0.3; }
  fight(R, L, dt) {
    const A = this.G.arms, on = A.punch > 0; if (on && !(this.lastPunch > 0)) this.fist = this.guard > 0.35 ? -(this.fist || 1) : 1; this.lastPunch = A.punch || 0; this.guard = on || this.G.melee.up ? 1 : Math.max(0, this.guard - dt / 0.9); if (this.guard <= 0) return; const st = this.G.player.state; if (st !== 'ground' && st !== 'air') return;
    for (const sg of [1, -1]) { const g = sg > 0 ? R : L; if (on && sg === this.fist) { const k = clamp(1 - A.punch / 0.3), hit = smooth(0.1, 0.42, k) * (1 - smooth(0.5, 1, k)), cock = smooth(0, 0.12, k) * (1 - smooth(0.12, 0.3, k)); g.at('punch', 0.19 - 0.15 * hit, -0.28 + 0.17 * hit, 0.31 - 0.03 * cock + 0.26 * hit, -0.05, 0.06, 1, -0.55 - 0.4 * hit, 0.8 - 0.6 * hit, 0, 1); g.sh[2] = 0.01 + 0.07 * hit; g.look = 1; g.y = EASE.punch; g.bend = 0.25; /* a fist that hits is in line with the forearm */ } else if (this.guard > 0.25) { g.at('guard', 0.15, -0.23 + 0.012 * sg, 0.27, -0.22, 0.62, 0.7, -0.35, 0.6, -0.5, 0.85); g.look = 1; g.y = EASE.guard; g.bend = 0.5; } }
  }
  arm(P, R, L, swR) {
    const G = this.G, A = G.arms, s = P.state, run = s === 'ground' || s === 'wall' ? clamp(P.speed / 9) * (1 - A.ads) : 0, o = A.pose ? A.pose(P, swR, run) : this.oldPose(P, A, swR, run); if (!o) return; if (o.R) R.from('gun' + (A.show || A.cur), o.R); if (o.L && !A.leftAt && !L.world) L.from('gunL', o.L);
  }
  oldPose(P, A, sw, run) { const g = GUNS[A.cur], ad = A.ads, kk = A.kick, s = P.state, rl = A.rel > 0 ? Math.sin(clamp(1 - A.rel / g.reload) * PI) : 0, dr = A.sw / 0.28; const R = { p: [0.155 * (1 - ad) + 0.006 * sw * run, (-0.165 + 0.012 * Math.abs(sw) * run) * (1 - ad) - g.sight * ad - rl * 0.1 - dr * 0.25 + kk * 0.012, 0.47 + 0.05 * ad - kk * 0.055 - (s === 'wall' ? 0.03 : 0)], d: [0, 0, 1], u: [0, 1, 0], f: 1, gun: 1, tilt: rl * 0.9 - dr * 0.6, roll: rl * 0.5 }; return { R, L: rl > 0.02 ? { p: [-0.02 + 0.08 * (1 - rl), -0.3 - 0.06 * rl, 0.38], d: [-0.4, 0.6, 0.6], u: [-0.3, 0.4, 0.8], f: 0.6 } : null }; }
  // the hands are heavy: they drop a little late when you land, float when you fall, and trail behind a quick turn
  weigh(dt, P) {
    const v = P.v, [fx, fz] = P.fwd, k = 1 / Math.max(dt, 1e-4), S = this.sag, W = this.sagV, a = clamp(v.y - this.pv.y, -14, 9), mx = v.x - this.pv.x, mz = v.z - this.pv.z, world = this.goal.R.world && this.goal.L.world; this.pv.set(v.x, v.y, v.z);
    if (!world) { W.y -= a * 0.16; W.z -= clamp(mx * fx + mz * fz, -4, 4) * 0.05; W.x -= clamp(-mx * fz + mz * fx, -4, 4) * 0.06; }
    const w = 11.5; for (const q of ['x', 'y', 'z']) { W[q] += (-S[q] * w * w - W[q] * 1.25 * w) * dt; S[q] = clamp(S[q] + W[q] * dt, -0.12, 0.12); }
    const y = P.yaw, r = clamp(wrap(y - (this.yaw ?? y)) * k, -9, 9); this.yaw = y; this.rate = damp(this.rate, r, 16, dt); this.lag = damp(this.lag, clamp(-this.rate * 0.028, -0.16, 0.16), 13, dt);
  }
  // ---- after the camera has moved
  update(dt, cam) {
    const G = this.G, P = G.player, r = this.rig, s = P.state; if (!r) return; if (!(dt > 0)) dt = 1e-4; this.dt = dt; if (s !== this.was) this.enter(P); this.posture(P, dt); const A = r.pose;
    // the hips turn towards where you are going, the chest stays with your eyes
    const face = s === 'chute' ? P.yaw + clamp(wrap((P.heading ?? P.yaw) - P.yaw), -0.6, 0.6) : s === 'drive' && this.G.drive?.out3 > 0 ? this.G.drive.car.a + PI : P.yaw; let go = 0; if (s === 'ground' && P.speed > 0.6) { go = wrap(Math.atan2(-P.v.x, -P.v.z) - face); if (Math.abs(go) > 1.9) go = wrap(go + PI); go = clamp(go, -1.1, 1.1) * clamp(P.speed / 2); } this.hip = this.hip === null ? face : this.hip + wrap(face + go - this.hip) * (1 - Math.exp(-(s === 'ground' ? 11 : 20) * dt)); const tw = clamp(wrap(face - this.hip), -1.2, 1.2); this.hip = face - tw;
    const fx = -Math.sin(face), fz = -Math.cos(face), dip = G.feel?.sq ?? P.dip; let back = 0.18, dy = 0; if (s === 'ground') back += 0.13 * smooth(4, 8, this.v) + clamp(-P.pitch - 0.4) * 0.22; else if (s === 'suit') { back = 0.85; dy = -0.35; } else if (s === 'mantle' || s === 'vault' || s === 'scale') { back = 0.62; dy = -0.12; } /* only the arms go ahead, the body follows behind the eyes */ else if (s === 'ladder') back = 0.1 + (G.back || 0); else if (s === 'roll') dy = -0.25; else if (this.legs === 'fly') back = 0.6; else if (s === 'chute' || this.legs === 'freefall') back += 0.14 * (G.feel?.W || 0); /* clear of the camera on the chest */ this.back = damp(this.back, back, back > 0.6 && back < 0.63 ? 40 : this.was === 'ground' ? 7 : 13, dt); this.dy = damp(this.dy, dy, 13, dt);
    r.rot.setFromAxisAngle(UP, this.hip + PI); if (P.dead && s === 'ground') { const k = smooth(0, 0.25, G.deadT || 0); r.rot.multiply(_q.setFromAxisAngle(X, 1.5 * k)); this.dy = 0.14 * k; } r.pos.set(P.p.x - fx * this.back, P.p.y + this.dy + Math.min(0, dip) * 0.6, P.p.z - fz * this.back); if (s === 'drive') this.G.drive?.car?.bike ? this.ride(cam) : (this.seat(cam), r.fk(), this.pedals()); else { ease(this, 'push', s === 'ground' && P.h > 1.5 ? clamp((P.ax || 0) * 0.011, -0.12, 0.13) : 0, 11, dt); if (Math.abs(this.push) > 1e-3) { /* the body leans into a push and back from a stop. The head stays where it is and the feet go the other way */ const q = _q.setFromAxisAngle(_e.set(-fz, 0, fx), -this.push), h = 1.35; r.rot.premultiply(q); _s.set(0, h, 0).applyQuaternion(q); r.pos.x -= _s.x; r.pos.y += h - _s.y; r.pos.z -= _s.z; } r.fk(); } if (s === 'roll') this.tumble(P, cam); else if (s === 'air' && !P.dead) this.plunge(P, cam); if (Math.abs(tw) > 0.02) for (let i = 1; i < 4; i++) r.twist(i, _q.setFromAxisAngle(UP, tw / 3)); if (s === 'ladder' && this.lad.on) this.feet(P);
    if (P.dead) { /* the arms reach for places in front of the camera, and that has left the body */ r.fk(); r.upload(); if (r.arms) { r.arms.update(dt, 0); this.sleeves.update(r.arms, dt, ZERO3, true); } this.hem.update(r, P, dt, G.wx?.wind || ZERO3, G.indoor); return; }
    this.weigh(dt, P); const R = this.goal.R, L = this.goal.L, arms = G.arms, armed = arms.out && !arms.busy && s !== 'drive' && s !== 'ladder'; this.reach(R, 1, P, dt); this.reach(L, -1, P, dt); if (this.brace > 0 && (s === 'ground' || (s === 'air' && !(P.dive > 0.12)))) this.shield(R, L, !!arms.out); if (!arms.out) this.fight(R, L, dt); this.shake(R, L, dt); this.hooked(R, L, P); if (armed) this.arm(P, R, L, Math.cos(this.ph * 2 * PI + 0.25)); this.tapping(dt, cam); const free = this.tap?.sd === 'L' || (this.brace > 0 && L.key === 'brace');
    this.place('R', dt, cam, arms); this.weapon(cam, arms, armed); this.wrap('R', dt, armed && this.held && !(this.fetch > 0) ? arms.shapes?.('R') : null); const part = free || (armed && P.dive > 0.12) ? null : armed && arms.leftAt?.(); this.place('L', dt, cam, arms, part); this.wrap('L', dt, part ? arms.shapes?.('L') : null);
    if (s === 'ground' && !P.dead && P.p.y > -2 && G.fx) r.feet(dt, P.p, P.speed, (x, y, z) => G.fx.floorAt(x, y, z)); else r.ft = null;
    r.upload(); if (r.arms) { this.muscle(r.arms, P, arms, dt); this.sleeves.update(r.arms, dt, G.wx?.wind || ZERO3, G.indoor || s === 'drive'); } this.hem.update(r, P, dt, G.wx?.wind || ZERO3, G.indoor || s === 'drive'); this.fabric(P, cam, dt);
  }
  // how hard each hand works now, for the muscles under the skin, and the knocks they feel
  muscle(M, P, A, dt) {
    const s = P.state, g = this.goal, run = clamp(this.v / 9), D = this.G.drive?.car, armed = A.out && !A.busy, kick = Math.min(1, Math.abs(A.kick || 0));
    for (const n of SD) { const o = M.side[n], k = g[n].key; let w = 0.12 + 0.3 * run; if (HEAVY[k]) w = HEAVY[k]; else if (k === 'wheel') w = D?.bike ? 0.55 : 0.3; if (armed && (n === 'R' || A.lw > 0.5)) w = Math.max(w, 0.42 + 0.15 * A.ads + 0.45 * kick); o.load = Math.max(w, o.load * Math.exp(-2.5 * dt)); }
    let t = 0; if (this.foot && s === 'ground') t = 0.05 + 0.09 * run; const fall = this.fell || 0; this.fell = s === 'air' ? -P.v.y : 0; if (fall > 1.5 && s !== 'air') t = Math.min(0.28, 0.05 + fall * 0.025); M.wet(this.G.wx, this.G.indoor, dt); M.update(dt, t);
  }
  enter(P) {
    const s = P.state; this.was = s; if (s === 'air') this.side = Math.cos(this.ph * 2 * PI) >= 0 ? 1 : -1; const m = P.mv; if (!m) return;
    if (s === 'vault') { const far = 0.62 + (m.over ? clamp((Math.hypot(m.x1 - m.x0, m.z1 - m.z0) - 1) * 0.6, 0.08, 0.4) : 0.1); this.plant.set(m.x0 + m.ux * far, m.y1 - 0.02, m.z0 + m.uz * far); this.edge(m, this.plant, 0.07); } if (s === 'mantle' && !m.ladder && !m.swing) { this.plant.set(m.x1 - m.ux * 0.42, m.y1 - 0.02, m.z1 - m.uz * 0.42); this.edge(m, this.plant, 0.045); }
  }
  // the thing under your hands: its real edge, for the palms and fingers. inn: how far in from the edge the wrist goes
  edge(m, at, inn) {
    const y = m.y1 - 0.02, L = this.G.phys.gather(at.x - 0.4, y - 0.12, at.z - 0.4, at.x + 0.4, y + 0.02, at.z + 0.4, (this.eL ||= { a: [], n: 0, reset() { this.n = 0; return this; }, push: this.G.phys.L.push })), S = []; let b = null, bd = 9; this.led = null;
    for (let i = 0; i < L.n; i++) { const q = L.a[i]; if (q.k === 'rail' || Math.abs(q.y1 - y) > 0.03) continue; const d = Math.hypot(at.x - clamp(at.x, q.x0, q.x1), at.z - clamp(at.z, q.z0, q.z1)); _m4.makeTranslation((q.x0 + q.x1) / 2, (q.y0 + q.y1) / 2, (q.z0 + q.z1) / 2); S.push(box(_m4, (q.x1 - q.x0) / 2, (q.y1 - q.y0) / 2, (q.z1 - q.z0) / 2, 0.003)); if (d < bd) { bd = d; b = q; } } if (!b || bd > 0.35) return;
    const ax = Math.abs(m.ux) > Math.abs(m.uz), ux = ax ? Math.sign(m.ux) : 0, uz = ax ? 0 : Math.sign(m.uz), wide = ax ? b.x1 - b.x0 : b.z1 - b.z0, e = Math.min(inn, wide * 0.5); if (m.over && wide < 0.9 && wide > 0.3) { at.x = clamp(at.x, b.x0 + (ax ? 0.06 : -9), b.x1 - (ax ? 0.12 : -9)); at.z = clamp(at.z, b.z0 + (ax ? -9 : 0.06), b.z1 - (ax ? -9 : 0.12)); } else if (ax) at.x = ux > 0 ? b.x0 + e : b.x1 - e; else at.z = uz > 0 ? b.z0 + e : b.z1 - e; at.y = b.y1; this.led = { shape: S, ux, uz };
  }
  // a long fall: in a HALO jump the body lies on the air behind your head, in a panic the legs kick about under you
  plunge(P, cam) {
    const r = this.rig, w = smooth(0, 1, P.halo), k = P.dive > 0.2 || P.jet > 0.08 ? 0 : P.panic * (1 - w); if (w > 0.01) { r.rot.multiply(_q.setFromAxisAngle(X, 1.3 * w)); r.fk(); const o = _s.set(0, -0.10, -0.12).applyQuaternion(r.rot).add(cam.position).sub(r.wp[5]); r.pos.addScaledVector(o, w); r.fk(); for (const i of [4, 5]) r.twist(i, _q.setFromAxisAngle(_e.set(Math.cos(this.hip), 0, -Math.sin(this.hip)), 0.45 * w)); prone(r, this.hip + PI, this.t, w); }
    if (k > 0.01) kick(r, this.hip + PI, this.t, k);
  }
  // in a roll the whole body turns over with your head
  tumble(P, cam) { const r = this.rig, w = Math.min(smooth(0, 0.1, P.t), 1 - smooth(0.6, 0.72, P.t)); r.rot.multiply(_q.setFromAxisAngle(X, -P.camPitch)); r.fk(); const o = _s.set(0, -0.12, -0.16).applyQuaternion(r.rot).add(cam.position).sub(r.wp[5]); r.pos.addScaledVector(o, w); r.fk(); }
  // astride a motorbike: the body leans with it, the chest comes down over the tank, the feet are on the pegs
  ride(cam) { const D = this.G.drive, F = D.feet?.(); if (F) saddle(this.rig, F, D.car.lean || 0); void cam; }
  // sit so that the head is where the camera is
  seat(cam) { const r = this.rig; r.fk(); r.pos.x += cam.position.x - r.wp[5].x - Math.sin(this.hip) * -0.1; r.pos.y += cam.position.y - 0.1 - r.wp[5].y; r.pos.z += cam.position.z - r.wp[5].z - Math.cos(this.hip) * -0.1; }
  // both feet on the floor of the car, so that nothing of you comes out underneath it
  pedals() {
    const D = this.G.drive, m = D?.mat, r = this.rig; if (!m || !D.car) return; const st = (this.stood ||= { R: new V(), L: new V() }); if (D.in < 0) { /* where the feet stand before they go in */ _m.copy(m).invert(); st.L.copy(r.wp[17]).applyMatrix4(_m); st.R.copy(r.wp[21]).applyMatrix4(_m); return; } const going = D.walked && !D.out && D.in < GET_IN ? entry(D.in) : null, near = D.doorS === 'L' || D.doorS === 'l' ? 'R' : 'L', fx = Math.sin(this.hip + PI), fz = Math.cos(this.hip + PI); const p = this.G.player.p, o = _s.setFromMatrixPosition(m), at = (x, y, z, v) => v.set(x, y, z).applyMatrix4(m).sub(o);
    for (const [n, sg] of [['R', -1], ['L', 1]]) { const toe = at(0, 0.35, 1, _u), knee = at(sg * 0.15, 1, 0.3, _k); at(sg * 0.11, 0.12, 0.72, _p); _p.set(_p.x + p.x, _p.y + p.y, _p.z + p.z); if (going) { const k = n === near ? going.near : going.far; if (k < 1) { _p.lerp(_w5.copy(st[n]).applyMatrix4(m), 1 - k); _p.y += 0.34 * Math.sin(k * PI); toe.lerp(_w5.set(fx, 0.05, fz), 1 - k); knee.lerp(_w5.set(fx, 0.5 * k, fz), 1 - k); } } r.leg(n, _p, toe, knee); }
  }
  feet(P) {
    const A = this.lad, l = A.l, r = this.rig, knee = _k.set(-l.nx, 0.35, -l.nz), toe = _u.set(-l.nx, 0.12, -l.nz);
    for (const [n, h, sg] of [['R', A.fR, 1], ['L', A.fL, -1]]) { let p; if (A.slide) p = _p.set(l.x + A.rx * sg * 0.25, P.p.y + 0.16, l.z + A.rz * sg * 0.25); else p = this.rung(h, sg, 0.1, _p); knee.set(-l.nx + A.rx * sg * 0.35, 0.3, -l.nz + A.rz * sg * 0.35); r.leg(n, p.set(p.x + l.nx * 0.1, p.y + 0.105, p.z + l.nz * 0.1), toe, knee); }
  }
  // how much further down and forward the arms are drawn for the chest camera
  lower(g, s, A) { if (!g.gun && g.key !== 'gunL') return LOWER[g.key === 'dive' ? 'dive' : s] || LOWER.ground; const k = A.ads, a = LOWER.gun, b = RAISED[A.show || A.cur] || a, o = (this.lo3 ||= [0, 0, 0]); for (let i = 0; i < 3; i++) o[i] = lerp(a[i], b[i], k); return o; }
  // a goal as numbers in front of the camera: wrist, shoulder, elbow side, fingers, and the turn of the hand
  local(g, sd, sg, cam, arms, t, qt) {
    const G = this.G, r = this.rig, cq = cam.quaternion, s = G.player.state, iq = _iq.copy(cq).invert(), w = G.feel?.W ?? (G.bodycam ? 1 : 0), lo = w > 0 ? this.lower(g, s, arms) : ZERO, low = this.lw3, gap = lo === ZERO ? 0 : 0.35 - 0.21 * G.player.eye; low[0] = lo[0] * w; low[1] = (lo[1] + gap) * w; low[2] = lo[2] * w; if (g.exact && w > 0) { const q = G.player.pitch, dn = 0.21 * G.player.eye; low[1] += (dn - dn * Math.cos(q) - 0.17 * Math.sin(q)) * w; low[2] += (0.17 * Math.cos(q) - 0.17 - dn * Math.sin(q)) * w; } /* the chest camera does not tilt with your eyes around the neck: keep the gun where it is in its picture */ const ads = g.gun || g.key === 'gunL' ? 1 - arms.ads : 1;
    const frame = (k, lag) => { const q = _lq.setFromAxisAngle(X, -(1 - k) * G.player.pitch); if (lag) q.multiply(_r.setFromAxisAngle(UP, lag)); if (g.turn) q.premultiply(_r.copy(iq).multiply(_q.setFromAxisAngle(UP, g.turn)).multiply(cq)); return q; };
    const p = _p.set(g.p[0], g.p[1], g.p[2]), d = _d.set(g.d[0], g.d[1], g.d[2]), u = _u.set(g.u[0], g.u[1], g.u[2]);
    if (g.world) { p.sub(cam.position).applyQuaternion(iq); d.applyQuaternion(iq); u.applyQuaternion(iq); } else {
      const L = g.loose * ads, q = frame(g.look, this.lag * L); p.x *= sg; d.x *= sg; u.x *= sg; p.z *= -1; d.z *= -1; u.z *= -1; p.x += this.sag.x * L; p.y += this.sag.y * L; p.z -= this.sag.z * L; p.applyQuaternion(q); d.applyQuaternion(q); u.applyQuaternion(q); const off = G.feel?.off; if (off) p.addScaledVector(_s.copy(off).applyQuaternion(iq), -0.55 * L); p.x += low[0]; p.y += low[1]; p.z -= low[2];
      if (g.old) { _q.setFromAxisAngle(X, -g.tilt * 0.6 + arms.kick * 0.16); d.applyQuaternion(_q); u.applyQuaternion(_q); }
    }
    d.normalize(); u.normalize(); _s.set(g.sh[0] * sg, g.sh[1], -g.sh[2]).applyQuaternion(frame(g.exact ? 1 : g.gun || g.key === 'gunL' ? 0.7 : g.sk, 0)); t[3] = _s.x + low[0]; t[4] = _s.y + low[1]; t[5] = _s.z - low[2]; const up = ads < 1 && !g.exact ? (1 - ads) * w : 0; if (up > 0) { t[3] += (0.17 * sg - t[3]) * up; t[4] += (gap - 0.52 - t[4]) * up; t[5] += (0.06 - t[5]) * up; } _s.set(lerp(g.pole[0], 0.5, up) * sg, lerp(g.pole[1], -1, up), -g.pole[2]).normalize(); if (!g.world) _s.applyQuaternion(_lq); t[6] = _s.x; t[7] = _s.y; t[8] = _s.z;
    if (g.swing) this.spare(sd, p, d, u, t, g); r.face(d, u, qt); if (g.grip) p.sub(this.fistAt(sd, d, u, g.rad, _s)); t[0] = p.x; t[1] = p.y; t[2] = p.z; t[9] = g.f; t[10] = g.flat; t[11] = Math.min(g.bend, 3);
  }
  bones(sd) { const r = this.rig, K = r.ik[sd]; return turns ? (r.av['bar' + sd] ||= model(r.bd.slice(K.k, K.k + 15).map((p) => p.clone().sub(r.bd[K.h])))) : null; }
  // the turns of all 15 joints for a bar of that kind. first: other angles for the first finger, for example on a lever
  pose(sd, kind, first) {
    if (!turns) return null; const r = this.rig, who = BARS[r.av.key] ? r.av.key : 'isa', id = who + sd + kind, m = this.bones(sd);
    const put = (f, x, out, o) => turns(m, f, x, _t3).forEach((q, j) => q.toArray(out, o + j * 4)); let P = POSES[id]; if (!P) { P = POSES[id] = new Float32Array(60); const a = BARS[who][kind], th = a.slice(0, 5); if (sd === 'R') th[2] *= -1; /* worked out for the left hand, and the right thumb rolls the other way */ put(0, th, P, 0); for (let f = 1; f < 5; f++) put(f, a.slice(1 + f * 4, 5 + f * 4), P, f * 12); }
    if (!first) return P; const own = ((this.fp ||= {})[sd] ||= new Float32Array(60)); own.set(P); put(1, first, own, 12); return own;
  }
  // from the wrist to the middle of what the hand holds
  fistAt(sd, d, u, rad, out) { return this.inHand(sd, rad, out).applyQuaternion(this.rig.face(d, u, _fq).multiply(this.rig.ik[sd].bh)); }
  // the same in the hand's own space. rad 0: a loose fist, as in rig.js, otherwise a bar of that thickness that lies on the palm
  inHand(sd, rad, out) {
    const K = this.rig.ik[sd]; if (!rad) return out.copy(K.grip); if (!K.palm) { const b = this.rig.bd, d = b[K.k + 6].clone().sub(b[K.h]), l = d.length(); d.multiplyScalar(1 / l); const kn = b[K.k + 12].clone().sub(b[K.k + 3]); kn.addScaledVector(d, -kn.dot(d)).normalize(); const n = b[K.k + 5].clone().sub(b[K.k + 3]); n.addScaledVector(d, -n.dot(d)); n.addScaledVector(kn, -n.dot(kn)).normalize(); K.along = d.multiplyScalar(0.86 * l); K.palm = n; }
    return out.copy(K.along).addScaledVector(K.palm, PALM + rad);
  }
  // A wrist does not like to fold. The hand first turns round the bar it holds, as far as that helps, then lets the bar lie a little aslant in the palm
  spare(sd, p, d, u, t, g) {
    const K = this.rig.ik[sd], f = _f, E = _k, W = _w1, pl = _w2; let sw = 0, le = 0;
    for (let i = 0; i < 4; i++) {
      W.copy(p).sub(this.fistAt(sd, d, u, g.rad, _w3)); W.x -= t[3]; W.y -= t[4]; W.z -= t[5]; let L = W.length(); f.copy(W).multiplyScalar(1 / Math.max(L, 1e-4)); if (L > 0.44) L -= 0.15 * (1 - Math.exp((0.44 - L) / 0.15)); const L1 = L; L = clamp(L, 0.12, (K.lu + K.lf) * 0.99);
      const ca = clamp((K.lu * K.lu + L * L - K.lf * K.lf) / (2 * K.lu * L), -1, 1); pl.set(t[6], t[7], t[8]); pl.addScaledVector(f, -pl.dot(f)).normalize(); E.copy(f).multiplyScalar(ca * K.lu).addScaledVector(pl, Math.sqrt(1 - ca * ca) * K.lu); f.multiplyScalar(L).sub(E).normalize(); void L1;
      const a = Math.acos(clamp(f.dot(d), -1, 1)); if (a <= FOLD) return; const up = f.dot(u); pl.copy(f).addScaledVector(u, -up); if (pl.length() > 0.12) { pl.normalize(); const c = E.crossVectors(d, pl).dot(u), an = Math.atan2(c, d.dot(pl)), q = clamp(sw + Math.sign(an) * Math.min(Math.abs(an), a - FOLD + 0.03), -g.swing, g.swing) - sw; sw += q; d.applyAxisAngle(u, q); }
      const b = Math.acos(clamp(f.dot(d), -1, 1)); if (b > FOLD && le < g.lean) { const q = Math.min(b - FOLD + 0.01, g.lean - le); le += q; E.crossVectors(d, f).normalize(); d.applyAxisAngle(E, q); u.applyAxisAngle(E, q); }
    }
  }
  // work out one arm: the goal in front of the camera, eased, then the elbow and the fingers
  place(sd, dt, cam, arms, part) {
    const g = this.goal[sd], H = this.hands[sd], r = this.rig, sg = sd === 'R' ? 1 : -1, cq = cam.quaternion, t = H.t; this.local(g, sd, sg, cam, arms, t, H.qt);
    if (part) { // a hand on the gun: the gun says where, and how firmly
      const w = part.w ?? 1, G2 = this.two, t2 = this.t2; G2.at('gunL', part.x, part.y, part.z, part.d.x, part.d.y, part.d.z, part.u.x, part.u.y, part.u.z, part.f ?? 0.8); G2.world = G2.grip = true; G2.bend = 1.3; if (part.sh) { G2.sh[0] = -part.sh[0]; G2.sh[1] = part.sh[1]; G2.sh[2] = part.sh[2]; } if (part.pole) for (let i = 0; i < 3; i++) G2.pole[i] = part.pole[i]; G2.exact = !!part.exact; this.local(G2, sd, sg, cam, arms, t2, this.q2); for (let i = 0; i < 12; i++) t[i] += (t2[i] - t[i]) * w; H.qt.slerp(this.q2, w);
    }
    H.step(g.key, g.y, dt, g.gun || part || g.key === 'ladder' || g.key === 'post' || g.key === 'rail' || g.key === 'wheel' || g.key === 'zip' || g.key === 'door'); const x = H.x, T = _p.set(x[0], x[1], x[2]), S = _s.set(x[3], x[4], x[5]);
    // the shoulder follows a long reach, and the elbow keeps its side
    const far = T.distanceTo(S); if (far > 0.44) S.addScaledVector(_e.copy(T).sub(S).multiplyScalar(1 / far), 0.15 * (1 - Math.exp((0.44 - far) / 0.15)) * (g.exact ? 0 : part?.exact ? 1 - part.w : 1)); _e.copy(T).sub(S).normalize(); const pl = _k.set(x[6], x[7], x[8]); pl.addScaledVector(_e, -pl.dot(_e)); const el = H.el; el.addScaledVector(_e, -el.dot(_e)); const pw = pl.length(); if (el.lengthSq() < 1e-4) el.copy(pl); el.normalize().multiplyScalar(1e-3 + Math.exp(-20 * dt * pw)).addScaledVector(pl, (1 - Math.exp(-20 * dt * pw)) / Math.max(pw, 1e-3)).normalize();
    const m = sd === 'R' ? FR : FL, A = r.pose, F = this.free(sd, sg, g, x[9], dt); if (x[10] > 0.01) A.mix(FLAT, clamp(x[10]), m); const gun = g.gun && this.held && !(this.fetch > 0), firm = gun || part ? 1 : 0; F.firm = damp(F.firm, firm, 16, dt); const f = lerp(g.grip && g.shape ? 0 : smooth(0.55, 0.95, x[9]), x[9], F.firm); if (f > 0.003) A.mix(fist(sd, gun), 1, this.curl(sd, sg, f, gun));
    r.shrug(sd, S.applyQuaternion(cq).add(cam.position)); T.applyQuaternion(cq).add(cam.position); if (g.top && (T.x - this.plant.x) * g.top.ux + (T.z - this.plant.z) * g.top.uz > -0.05) T.y = Math.max(T.y, this.plant.y + 0.022); /* on its way the hand goes over the edge, not through it */ _k.copy(el).applyQuaternion(cq); fingers(H.q, _d, _u); r.arm(sd, T, _d.applyQuaternion(cq), _u.applyQuaternion(cq), _k, 1, x[11] > 2.9 ? 9 : x[11], 0.035);
  }
  // the fingers close on the thing itself, where there is one. h: what the guns say this hand holds, otherwise the goal's own shape
  // shape: list of shapes in the world (fingers.js), amount: how far the hand may close, fix: fingers that are told what to do, such as the one on the trigger
  wrap(sd, dt, h) {
    const g = this.goal[sd], s = h || g; if (!h && g.shape && g.grip) { /* open on the way, shut on arrival */ const r = this.rig, K = r.ik[sd], at = this.inHand(sd, g.rad, _s).applyQuaternion(r.wq[K.h]).add(r.wp[K.h]), far = Math.hypot(at.x - g.p[0], at.y - g.p[1], at.z - g.p[2]); g.off = far; g.amount *= lerp(g.ready, 1, smooth(0.085, 0.022, far)); }
    this.grips[sd].apply(this.rig, s.shape || null, { amount: s.amount ?? 1, fix: s.fix, spread: s.spread, rate: s.rate ?? 26, dt, gun: !!(h && s.gun) });
  }
  // An empty hand. Every joint has its own goal in degrees and its own spring, so no two fingers ever move as one. Open on the run, slowly shut when you stand, and never quite still
  free(sd, sg, g, f, dt) {
    const F = ((this.fr ||= {})[sd] ||= { a: Float64Array.from(SHUT), v: new Float64Array(21), shut: 1, firm: 0 }), t = this.t, h = Math.min(dt, 0.05), loco = g.key === 'loco' || g.key === 'rest', run = loco ? clamp(this.av / 7) : 0, want = loco ? 1 - smooth(0.3, 2.6, this.av) : clamp((f - 0.05) * 1.7);
    F.shut += (want - F.shut) * (1 - Math.exp(-(want > F.shut ? (loco ? 1.3 : 6) : 7) * h)); const c = F.shut, th = this.ph * 2 * PI + (sg > 0 ? 0 : PI), a = F.a, v = F.v, x = _x5;
    for (let j = 0; j < 5; j++) {
      // slow drift, now and then one finger after the other bends a little, and in a stride the fingers trail behind the arm
      const o = j * 1.7 + sg * 2.3, drift = 3.2 * Math.sin(t * (0.62 + j * 0.13) + o) + 1.8 * Math.sin(t * (1.45 + j * 0.21) + o * 2), wave = Math.max(0, Math.sin(t * 0.52 + sg * 0.8 + j * 0.28)) ** 6 * 11, m = (drift + wave) * (0.35 + 0.65 * c) + run * (5.5 * Math.sin(th - 0.9 - j * 0.22) + 2 * Math.sin(2 * th + j * 0.3)), n = j ? 4 : 5, i0 = j ? 1 + j * 4 : 0, w = QUICK[j];
      for (let i = 0; i < n; i++) { const q = i0 + i, to = lerp(OPEN[q], SHUT[q], c) + (j ? m * SHARE[i] + (i ? 0 : run * 0.8 * Math.sin(th + j)) : i > 2 ? m * 0.55 : i ? 0 : m * 0.3), k = w * (1 - (j && i ? i - 1 : 0) * 0.12), d = v[q] + (a[q] - to) * k, e = Math.exp(-k * h); a[q] = to + (a[q] - to + d * h) * e; v[q] = (v[q] - d * k * h) * e; x[i] = a[q]; }
      if (!j && sd === 'R') x[2] *= -1; const M = this.bones(sd); if (!M) continue; const q = this.rig.pose.q, b = (this.rig.ik[sd].k + j * 3) * 4; turns(M, j, x, _t3); for (let i = 0; i < 3; i++) _t3[i].toArray(q, b + i * 4);
    } return F;
  }
  // every finger closes by its own amount and none of them keeps quite still
  curl(sd, sg, f, gun) {
    const m = this.fm[sd], b = sd === 'R' ? 38 : 23, t = this.t, loose = gun ? 0 : clamp(4 * f * (1 - f)); for (let j = 0; j < 5; j++) { const o = j * 1.9 + sg * 2.2, w = f + loose * ((j - 2) * 0.075 + 0.04 * Math.sin(o) + 0.035 * Math.sin(t * (0.5 + j * 0.11) + o) + 0.022 * Math.sin(t * (1.7 + j * 0.23) + o * 2)); for (let i = 0; i < 3; i++) m[b + j * 3 + i] = clamp(w * (1 + loose * (j ? KNUCK[i] : THUMB[i]))); } return m; }
  weapon(cam, A, armed) {
    const g = this.goal.R, H = this.hands.R, cur = A.out && (A.show || A.cur), m = cur && A.meshes[cur]; if (m) m.visible = !!armed; if (!armed && !A.place) return; const pos = this.rig.hand('R', (this.gp ||= new V())), q = (this.gq ||= new Q()).copy(cam.quaternion), l = H.r.length(); if (l > 1e-4) q.multiply(_q.setFromAxisAngle(_e.copy(H.r).multiplyScalar(1 / l), l));
    const k = armed ? cur : null; if (k && !this.held) this.fetch = 0.2; this.held = k; this.fetch = H.x[1] - this.lw3[1] < -0.42 ? 0 : Math.max(0, (this.fetch || 0) - this.dt);
    if (A.gq) q.multiply(A.gq); else q.multiply(_q.setFromAxisAngle(UP, PI)).multiply(_q.setFromAxisAngle(X, -A.kick * 0.13 + g.tilt * 0.9)).multiply(_q.setFromAxisAngle(_e.set(0, 0, 1), g.roll)); if (A.place) { A.place(pos, q); if (m && (!armed || this.fetch > 0)) m.visible = false; } else { m.position.copy(pos); m.quaternion.copy(q); m.updateMatrix(); m.updateMatrixWorld(true); if (this.fetch > 0) m.visible = false; }
  }
  // the parachute over you, and what is left of it once you have let it go. A jump to another place takes it away
  canopy(P, s) {
    const C = this.chute, dt = this.dt, low = this.G.set?.quality === 'phone'; if (low !== C.low && !C.on && !C.fall) C.build(low); const p = P.p, far = C.on && Math.hypot(p.x - C.at.x, p.y - C.at.y, p.z - C.at.z) > 6;
    if (s === 'chute') { if (far) C.on = false; if (P.canopy > 0.02 || C.on) C.fly(P, dt, (P.heading ?? P.yaw) + PI, P.tilt); return; } if (C.on) { if (far || P.dead || s === 'drive') C.hide(); else C.drop(P, s !== 'ground' && s !== 'roll' && s !== 'slide'); } if (C.fall) C.down(dt); }
  // stretch a unit rod between two points
  rod(m, a, b) { const d = new V().subVectors(b, a), l = d.length() || 1; m.position.copy(a); m.quaternion.setFromUnitVectors(UP, d.divideScalar(l)); m.scale.set(1, l, 1); m.updateMatrix(); m.updateMatrixWorld(true); }
  fabric(P, cam) {
    const s = P.state; this.wing.update(P, cam, this.dt); this.canopy(P, s); this.G.hook.pose(this);
    for (const m of this.rods) m.visible = s === 'chute' || s === 'zip'; for (const m of this.pulls) m.visible = false;
    const [bar, stem] = this.rods;
    this.gear.visible = this.bar.visible = false; if (s === 'zip' && P.zip) {
      const Z = this.trolley(P), z = P.zip; bar.visible = stem.visible = false; this.gear.visible = this.bar.visible = true; const up = Z.up.copy(Z.at).sub(Z.bar), len = up.length(); up.divideScalar(len);
      _m4.makeBasis(_e.set(-z.uz, 0, z.ux).normalize(), _k.set(z.ux, z.uy, z.uz).cross(_e).negate(), _u.set(z.ux, z.uy, z.uz)); this.gear.matrix.copy(_m4).setPosition(Z.at); this.gear.updateMatrixWorld(true); _d.copy(Z.r).cross(up).normalize(); _e.copy(up).cross(_d).normalize(); this.bar.matrix.makeBasis(_e, up, _d).setPosition(Z.bar); this.bar.matrix.scale(_s.set(1, len / 0.3, 1)); this.bar.updateMatrixWorld(true);
    }
    if (s === 'chute') {
      // brake toggles in the fists
const Z = this.toggles(P); ['R', 'L'].forEach((n, i) => { const m = this.pulls[i], up = _u.set(i ? 1.1 : -1.1, 5.6, -0.9).applyMatrix4(this.can.matrixWorld), top = _w2.copy(up).sub(Z[n]).normalize(); m.visible = true; _e.copy(Z.r).addScaledVector(top, -Z.r.dot(top)).normalize(); _d.crossVectors(_e, top); m.matrix.makeBasis(_e, top, _d).setPosition(Z[n]); m.updateMatrixWorld(true); top.multiplyScalar(0.12).add(Z[n]); this.rod(this.rods[i], top, up.lerp(top, 0.55)); this.rods[i].scale.set(0.4, this.rods[i].scale.y, 0.4); this.rods[i].updateMatrix(); this.rods[i].updateMatrixWorld(true); });
    }
  }
}
