// Fingers that close on what they hold. Each finger bends joint by joint until it touches the shape, and stays there.
import * as T from './lib/three.module.min.js';
import { Pose, fist, FLAT } from './rig.js';
import { clamp } from './util.js';
const V = T.Vector3, Q = T.Quaternion, X = new V(), _a = new V(), _b = new V(), _q = new Q(), _w = [new Q(), new Q(), new Q(), new Q()], _p = [new V(), new V(), new V(), new V()];
// how thick the flesh is under each of the three bones of a finger, thumb and the others, in metres. old: the arms that come with the body
const mm = (L) => L.map((f) => f.map((x) => x / 1000)), THICK = { isa: mm([[9, 10.3, 10.8], [7.2, 6.3, 5.2], [7, 6.2, 6], [6.7, 6.1, 5.3], [6.4, 5.1, 5.1]]), ren: mm([[10, 12.2, 12.6], [10.5, 7.6, 6.6], [10.3, 7.5, 7.1], [9.8, 7.9, 6.6], [9.1, 6.3, 6]]), old: mm([[12.5, 10.5, 9], [9.5, 8.5, 7.5], [9.8, 8.8, 7.8], [9.2, 8.2, 7.3], [8, 7.2, 6.5]]) };
const thick = (rig) => (rig.arms && THICK[rig.av.key]) || THICK.old;
export const THUMB = 0, INDEX = 1, MIDDLE = 2, RING = 3, LITTLE = 4;

// ---- shapes, in the world: how far a point is from the surface, negative inside
// a round bar from a to b
export const rod = (a, b, r) => ({ k: 'rod', a: a.clone(), b: b.clone(), r });
// a box: m turns its own space (centre at zero, half sizes h, edges rounded by r) into the world
export const box = (m, hx, hy, hz, r = 0.002) => ({ k: 'box', i: new T.Matrix4().copy(m).invert(), h: new V(hx - r, hy - r, hz - r), r });
// a pillar with an oval cross-section along its own y: half width w along x, half depth d along z, half length l
export const oval = (m, w, d, l) => ({ k: 'oval', i: new T.Matrix4().copy(m).invert(), w, d, l });
// a flat surface through p, facing n
export const flat = (p, n) => ({ k: 'flat', p: p.clone(), n: n.clone().normalize() });
export function gap(s, p) {
  if (s.k === 'rod') { _a.copy(s.b).sub(s.a); const t = clamp(_b.copy(p).sub(s.a).dot(_a) / Math.max(_a.lengthSq(), 1e-9)); return p.distanceTo(_b.copy(s.a).addScaledVector(_a, t)) - s.r; }
  if (s.k === 'flat') return _a.copy(p).sub(s.p).dot(s.n);
  _a.copy(p).applyMatrix4(s.i);
  if (s.k === 'box') { const x = Math.abs(_a.x) - s.h.x, y = Math.abs(_a.y) - s.h.y, z = Math.abs(_a.z) - s.h.z, o = Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)); return o + Math.min(Math.max(x, y, z), 0) - s.r; }
  const e = Math.hypot(_a.x / s.w, _a.z / s.d), side = e < 1e-4 ? -Math.min(s.w, s.d) : (e - 1) * Math.hypot(_a.x, _a.z) / e, end = Math.abs(_a.y) - s.l; return end > 0 && side > 0 ? Math.hypot(side, end) : Math.max(side, end);
}
const near = (S, p) => { let g = 9; for (const s of S) { const v = gap(s, p); if (v < g) g = v; } return g; };
// is one bone of a finger, from a to b, closer than its own thickness?
const hits = (S, a, b, t) => { for (let i = 1; i <= 3; i++) if (near(S, X.copy(a).lerp(b, i / 3)) < t) return true; return false; };

// a hand's grip. One for each hand: it remembers how far every joint is closed, so nothing jumps
export class Grip {
  constructor(side) { this.side = side; this.w = new Float32Array(15); this.want = new Float32Array(15); this.on = 0; this.open = new Pose(); this.shut = null; this.got = new Uint8Array(5); this.q = new Float32Array(60); this.was = null; this.x = 0; }
  // rig: after its arm is in place. shapes: list of the above in the world, or null for a free hand.
  // amount 0..1: how far the hand may close now, 0 while it is still on its way. fix: for each finger a list of three weights (or one number) that it takes without looking, or null
  // rate: how fast the fingers follow, per second. The rest of the pose (base) is what the fingers hold when free
  apply(rig, shapes, { amount = 1, fix = null, rate = 26, dt = 1 / 60, gun = false, spread = null } = {}) {
    const K = rig.ik[this.side], k0 = K.k, q = rig.pose.q, bd = rig.bd, shut = fist(this.side, gun).q, open = FLAT.q, W = this.want, TK = thick(rig);
    this.on += ((shapes ? 1 : 0) - this.on) * (1 - Math.exp(-14 * dt)); if (!shapes && this.on < 0.01) { this.on = 0; this.was = null; return; }
    const P = shapes ? shapes.pose || null : this.was; if (P) { this.told(rig, K, P, amount, rate, dt); return; } if (this.was) { this.was = null; this.x = 1; }
    if (shapes) for (let f = 0; f < 5; f++) {
      const o = f * 3, F = fix && fix[f]; if (F !== null && F !== undefined && F !== false) { for (let j = 0; j < 3; j++) W[o + j] = Array.isArray(F) ? F[j] : F; this.got[f] = 2; continue; }
      const b0 = k0 + o, th = TK[f], N = 16; let done = 0; const w = [0, 0, 0]; this.got[f] = 0;
      for (let n = 1; n <= N && done < 3; n++) {
        const was = [w[0], w[1], w[2]]; for (let j = done; j < 3; j++) w[j] = Math.min(1.12, w[j] + 1.12 / N);
        // where the finger is now
        let pw = rig.wq[K.h], pp = rig.wp[K.h], pb = K.h; for (let j = 0; j < 3; j++) { const b = b0 + j; _p[j].copy(bd[b]).sub(bd[pb]).applyQuaternion(pw).add(pp); mixq(open, shut, b * 4, w[j], _q); _w[j].copy(pw).multiply(_q); pw = _w[j]; pp = _p[j]; pb = b; }
        const len = j2(bd, b0) * 0.85; _p[3].copy(bd[b0 + 2]).sub(bd[b0 + 1]).normalize().multiplyScalar(len).applyQuaternion(_w[2]).add(_p[2]);
        let hit = -1; for (let j = 2; j >= done; j--) if (hits(shapes, _p[j], _p[j + 1], th[j])) { hit = j; break; }
        if (hit >= 0) { for (let j = done; j <= hit; j++) w[j] = was[j]; for (let j = hit + 1; j < 3; j++) w[j] = was[j]; done = hit + 1; this.got[f] = 1; }
      }
      if (!this.got[f]) for (let j = 0; j < 3; j++) w[j] = Math.min(w[j], 0.8); // nothing there: a loose fist
      for (let j = 0; j < 3; j++) W[o + j] = w[j] * amount;
    }
    const r = 1 - Math.exp(-rate * dt), on = this.on; for (let i = 0; i < 15; i++) { this.w[i] += (W[i] - this.w[i]) * r; const b = (k0 + i) * 4; mixq(open, shut, b, this.w[i], _q); if (spread && i % 3 === 0 && spread[i / 3]) _q.premultiply(_w[3].setFromAxisAngle(X.set(0, 0, 1), spread[i / 3])); const s = q[b] * _q.x + q[b + 1] * _q.y + q[b + 2] * _q.z + q[b + 3] * _q.w < 0 ? -1 : 1, x = q[b] + (_q.x * s - q[b]) * on, y = q[b + 1] + (_q.y * s - q[b + 1]) * on, z = q[b + 2] + (_q.z * s - q[b + 2]) * on, v = q[b + 3] + (_q.w * s - q[b + 3]) * on, l = 1 / Math.hypot(x, y, z, v); q[b] = x * l; q[b + 1] = y * l; q[b + 2] = z * l; q[b + 3] = v * l; }
    if (this.x > 0.01) { this.x *= Math.exp(-rate * dt); for (let i = 0; i < 60; i += 4) { const b = k0 * 4 + i; _q.set(this.q[i], this.q[i + 1], this.q[i + 2], this.q[i + 3]); mixin(q, b, _q, this.x); } }
    rig.sub(K.h);
  }
  // fingers that know what to do: P holds the turns of all 15 joints (hold() below). They go there from wherever they are now
  told(rig, K, P, amount, rate, dt) { const q = rig.pose.q, c = this.q, o = K.k * 4, on = this.on, r = 1 - Math.exp(-rate * dt), fresh = this.was === null; this.was = P; this.x = 0;
    for (let i = 0; i < 60; i += 4) { if (fresh) for (let j = 0; j < 4; j++) c[i + j] = q[o + i + j]; blend(FLAT.q, o + i, P, i, 0.25 + 0.75 * amount, _q); mixin(c, i, _q, r); _q.set(c[i], c[i + 1], c[i + 2], c[i + 3]); mixin(q, o + i, _q, on); }
    rig.sub(K.h); }
  // how deep the worst fingertip sits in the shapes, and how far away the nearest is: for tests
  check(rig, shapes) { const K = rig.ik[this.side], TK = thick(rig), out = []; for (let f = 0; f < 5; f++) { let g = 9; for (let j = 0; j < 3; j++) { const b = K.k + f * 3 + j, a = rig.wp[b], e = j < 2 ? rig.wp[b + 1] : a; for (let i = 0; i <= 2; i++) g = Math.min(g, near(shapes, X.copy(a).lerp(e, i / 2)) - TK[f][j]); } out.push(+(g * 1000).toFixed(1)); } return out; }
}
// a turn in list A at i, moved towards the one in list B at j by w
function blend(A, i, B, j, w, out) { const s = A[i] * B[j] + A[i + 1] * B[j + 1] + A[i + 2] * B[j + 2] + A[i + 3] * B[j + 3] < 0 ? -1 : 1; return out.set(A[i] + (B[j] * s - A[i]) * w, A[i + 1] + (B[j + 1] * s - A[i + 1]) * w, A[i + 2] + (B[j + 2] * s - A[i + 2]) * w, A[i + 3] + (B[j + 3] * s - A[i + 3]) * w).normalize(); }
function mixin(A, i, q, w) { const s = A[i] * q.x + A[i + 1] * q.y + A[i + 2] * q.z + A[i + 3] * q.w < 0 ? -1 : 1, x = A[i] + (q.x * s - A[i]) * w, y = A[i + 1] + (q.y * s - A[i + 1]) * w, z = A[i + 2] + (q.z * s - A[i + 2]) * w, v = A[i + 3] + (q.w * s - A[i + 3]) * w, l = 1 / Math.hypot(x, y, z, v); A[i] = x * l; A[i + 1] = y * l; A[i + 2] = z * l; A[i + 3] = v * l; }
// ---- a hand worked out once for what it holds. Everything in the frame the hand was modelled in, wrist at zero.
// b: the 15 joints. d: towards the middle knuckle, n: out of the palm, t: to the thumb side. The same for left and right
export function model(b) {
  const d = b[6].clone().normalize(), kn = b[12].clone().sub(b[3]), n = b[5].clone().sub(b[3]); kn.addScaledVector(d, -kn.dot(d)).normalize(); n.addScaledVector(d, -n.dot(d)).addScaledVector(kn, -n.dot(kn)).normalize(); const t = kn.clone().negate(), F = [];
  const to = (dir, v) => { const a = v.clone().addScaledVector(dir, -v.dot(dir)); return new V().crossVectors(dir, a).normalize(); }; // the axis that turns dir towards v
  for (let f = 0; f < 5; f++) { const o = f * 3, dir = b[o + 2].clone().sub(b[o]).normalize(), len = b[o + 2].distanceTo(b[o + 1]), end = b[o + 2].clone().sub(b[o + 1]).multiplyScalar(0.78); F.push({ o, end, len, flex: f ? to(dir, n) : to(b[2].clone().sub(b[1]).normalize(), new V().addScaledVector(d, 0.28).addScaledVector(n, -0.25).addScaledVector(t, -0.88)), out: f ? to(dir, t) : null, dir: b[o + 1].clone().sub(b[o]).normalize(), toN: to(dir, n), toT: to(dir, t) }); }
  return { b, d, n, t, F };
}
const RAD = Math.PI / 180, _r = [new Q(), new Q(), new Q(), new Q()];
// the three turns of finger f. x in degrees: fingers sideways, then the three joints; thumb out of the palm, away from the fingers, around itself, then two joints
export function turns(m, f, x, out) { const F = m.F[f]; if (f) { out[0].setFromAxisAngle(F.out, x[0] * RAD).multiply(_q.setFromAxisAngle(F.flex, x[1] * RAD)); out[1].setFromAxisAngle(F.flex, x[2] * RAD); out[2].setFromAxisAngle(F.flex, x[3] * RAD); } else { out[0].setFromAxisAngle(F.toN, x[0] * RAD).multiply(_q.setFromAxisAngle(F.toT, x[1] * RAD)).multiply(_q.setFromAxisAngle(F.dir, x[2] * RAD)); out[1].setFromAxisAngle(F.flex, x[3] * RAD); out[2].setFromAxisAngle(F.flex, x[4] * RAD); } return out; }
// where that puts its joints and its tip
export function reach(m, f, x, out) { const o = m.F[f].o, b = m.b; turns(m, f, x, _r); out[0].copy(b[o]); _w[0].copy(_r[0]); out[1].copy(b[o + 1]).sub(b[o]).applyQuaternion(_w[0]).add(out[0]); _w[0].multiply(_r[1]); out[2].copy(b[o + 2]).sub(b[o + 1]).applyQuaternion(_w[0]).add(out[1]); _w[0].multiply(_r[2]); out[3].copy(m.F[f].end).applyQuaternion(_w[0]).add(out[2]); return out; }
const j2 = (bd, b) => bd[b + 2].distanceTo(bd[b + 1]);
// between open and shut, past shut when w is over one
function mixq(A, B, i, w, out) { const s = A[i] * B[i] + A[i + 1] * B[i + 1] + A[i + 2] * B[i + 2] + A[i + 3] * B[i + 3] < 0 ? -1 : 1; return out.set(A[i] + (B[i] * s - A[i]) * w, A[i + 1] + (B[i + 1] * s - A[i + 1]) * w, A[i + 2] + (B[i + 2] * s - A[i + 2]) * w, A[i + 3] + (B[i + 3] * s - A[i + 3]) * w).normalize(); }
// how one hand holds one thing, ready for use: p, d, u is the hand in the space of the thing (middle of the fist, fingers, thumb side), pose the turns of all joints,
// inv takes the hand back to the thing, wrist is where it folds. The right hands know two more places for the first finger: on the trigger and pulling it
const STAND = new V(), _x = new V();
export const stand = (p, d, u, o) => o.makeBasis(STAND.copy(u).addScaledVector(d, -u.dot(d)).normalize().cross(d), _x.copy(u).addScaledVector(d, -u.dot(d)).normalize(), d).setPosition(p);
const RIGHT = new Set(['pistol', 'smg', 'sawed']), made = {}, kin = (key) => key.replace(/^(ar|rocket|mortar|laser)(?=$|L|M|P|R)/, 'smg').replace(/^akimbo$/, 'smg'); // the found weapons are all built around the grip and the magazine of the machine pistol
export function hold(rig, key) {
  key = kin(key); const who = HOLDS[rig.av.key] ? rig.av.key : 'isa', id = who + key; if (made[id]) return made[id]; const a = key === 'akimboL' ? HOLDS[who].smg.map((v, i) => (i === 0 || i === 3 || i === 6 ? -v : v)) : HOLDS[who][key], right = RIGHT.has(key), K = rig.ik[right ? 'R' : 'L'], m = (rig.av['hand' + right] ||= model(rig.bd.slice(K.k, K.k + 15).map((p) => p.clone().sub(rig.bd[K.h])))), t = [new Q(), new Q(), new Q()], pose = new Float32Array(60);
  const put = (f, at, out, o) => { turns(m, f, a.slice(at), t); t.forEach((q, j) => q.toArray(out, o + j * 4)); }; put(0, 9, pose, 0); for (let f = 1; f < 5; f++) put(f, 10 + f * 4, pose, f * 12);
  const h = { key, p: new V(...a), d: new V(a[3], a[4], a[5]).normalize(), u: new V(a[6], a[7], a[8]).normalize(), pose, m }; h.mat = stand(h.p, h.d, h.u, new T.Matrix4()); h.inv = h.mat.clone().invert(); h.wrist = h.p.clone().sub(rig.reach(right ? 'R' : 'L', h.d, h.u)); if (right) { h.trig = new Float32Array(12); h.pull = new Float32Array(12); put(1, 30, h.trig, 0); put(1, 34, h.pull, 0); }
  return (made[id] = h);
}
export { blend };
// The table. For each runner and each thing: place of the fist, fingers, thumb side, then degrees for thumb (5) and four fingers (4 each), then the two trigger places. Made by a script that closes each finger on the real shapes
// HOLDS begin
export const HOLDS = {
  isa: {
    pistol: [-0.0065, -0.0141, 0.002, -0.363, 0.109, 0.925, 0.155, 0.986, -0.056, 60, 7, -44, 67, 6, 14, 16, -1, -11, -17, 21, 52, 42, -1, 24, 46, 30, 1, 6, 41, 29, -6, 16, 22, 32, -6, 11, 35, 34],
    smg: [-0.0063, -0.0238, -0.0001, -0.341, 0.129, 0.931, 0.206, 0.977, -0.06, 14, -21, -52, -4, 21, 9, 8, -1, -3, -5, 19, 54, 39, -6, 34, 35, 41, -3, 14, 35, 36, 2, 11, 25, 31, 1, 8, 34, 34],
    sawed: [-0.0076, -0.0147, -0.0188, -0.287, -0.064, 0.956, 0.176, 0.977, 0.118, 19, 8, -39, 3, 26, 17, 5, -1, -4, -1, 41, 68, 51, 0, 45, 50, 38, 1, 27, 39, 29, 6, 12, 17, 19, 6, 12, 21, 23],
    pistolL: [0.0096, -0.0335, 0.0206, -0.308, -0.148, 0.94, 0.187, 0.959, 0.213, -40, -6, -46, -6, -8, -16, 12, 50, 46, -14, 16, 66, 34, -4, 26, 46, 22, 11, 2, 62, 24],
    smgL: [0.0056, -0.0232, 0.1394, -0.323, 0.115, 0.94, 0.142, 0.987, -0.072, -29, 6, -10, 53, -15, 11, 28, 80, 37, 3, 41, 88, 29, 9, 33, 75, 43, -10, 30, 80, 41],
    sawedL: [0.003, 0.0348, 0.2115, -0.623, 0.092, 0.776, 0.778, -0.027, 0.628, 7, 6, -4, 11, 3, -4, -6, 30, 29, 10, 5, 40, 31, 16, 1, 51, 29, 16, 22, 28, 14],
    pistolMag: [-0.006, -0.1031, 0.0137, -0.424, 0.253, 0.87, 0.904, 0.172, 0.391, 12, -1, -20, 17, -8, -16, 52, 34, 0, -2, 67, 8, 6, 2, 86, 51, 32, -19, 88, 61, 37],
    pistolPush: [-0.0105, -0.1032, 0.0104, -0.616, 0.117, 0.779, 0.788, 0.082, 0.61, -6, 14, 0, 8, 4, 4, 2, 6, 6, 1, 4, 8, 7, -1, 6, 10, 8, -4, 8, 12, 9],
    smgMag: [-0.006, -0.2011, 0.0137, -0.424, 0.253, 0.87, 0.904, 0.172, 0.391, 12, 0, -20, 17, -7, -19, 51, 33, 0, -2, 66, 11, 5, 2, 86, 51, 32, -19, 88, 61, 37],
    smgPush: [-0.0105, -0.2012, 0.0104, -0.616, 0.117, 0.779, 0.788, 0.082, 0.61, -6, 14, 0, 8, 4, 4, 2, 6, 6, 1, 4, 8, 7, -1, 6, 10, 8, -4, 8, 12, 9],
    pistolRack: [0.0025, 0.0726, -0.013, -0.769, 0.393, 0.504, -0.28, 0.502, -0.818, -23, 1, -10, 41, 72, -23, 65, 54, 35, -18, 18, 87, 50, 1, 4, 79, 35, -17, 89, 28, 33],
    smgRack: [0.0542, 0.073, 0.0691, -0.704, -0.101, 0.704, 0.135, 0.953, 0.271, -6, -2, -4, 23, 32, 0, 13, 109, 55, -20, 70, 110, 73, 1, 48, 103, 61, 0, 34, 57, 35],
    shell: [0.0216, -0.0082, 0.0247, -0.753, 0.211, -0.623, 0.255, -0.78, -0.572, 8, 12, 5, 22, 23, -4, 7, 67, 40, 8, -22, 87, 51, -8, 21, 109, 72, 11, -27, -1, 0] },
  ren: {
    pistol: [-0.0089, -0.0241, 0.0014, -0.359, 0.126, 0.925, 0.194, 0.979, -0.058, 5, -13, -38, -7, 9, 18, 5, 1, 0, -8, 18, 47, 39, -3, 20, 41, 35, -1, 12, 28, 30, -1, 5, 23, 28, -2, 8, 18, 35],
    smg: [-0.0089, -0.0241, 0.0014, -0.359, 0.126, 0.925, 0.194, 0.979, -0.058, 14, -24, -32, -1, 13, 10, 3, -3, -4, -8, 18, 46, 40, -3, 20, 41, 36, -3, 13, 29, 33, -1, 5, 23, 28, -2, 8, 18, 35],
    sawed: [-0.0083, -0.0183, -0.0199, -0.298, -0.101, 0.949, 0.173, 0.972, 0.158, 11, 8, -29, -1, 21, 20, -6, 3, 1, 1, 30, 63, 43, 1, 31, 47, 35, -3, 18, 31, 23, 7, 7, 8, 16, 7, 7, 10, 18],
    pistolL: [0.0107, -0.0319, 0.0298, -0.254, -0.174, 0.951, 0.19, 0.955, 0.226, -36, -4, -76, 0, -11, -23, 8, 43, 44, -14, 11, 65, 26, -3, 21, 42, 17, 12, -12, 62, 17],
    smgL: [0.0064, -0.0236, 0.1441, -0.308, 0.121, 0.944, 0.106, 0.99, -0.092, -39, -12, -7, 52, -8, 5, 29, 64, 39, 0, 43, 70, 39, 1, 31, 65, 40, -4, 15, 69, 40],
    sawedL: [0.0033, 0.0343, 0.2127, -0.615, 0.09, 0.784, 0.785, -0.031, 0.619, 1, -2, 37, 22, -10, -9, -12, 17, 25, 6, -6, 38, 28, 10, -6, 51, 29, 9, 23, 26, 12],
    pistolMag: [-0.0065, -0.1033, 0.0128, -0.422, 0.263, 0.868, 0.905, 0.17, 0.389, 15, -11, -2, 10, -14, -17, 39, 40, 0, -7, 52, 33, -4, 9, 66, 86, 51, -19, 86, 56, 37],
    pistolPush: [-0.0036, -0.1008, 0.0133, -0.622, 0.086, 0.778, 0.78, 0.144, 0.608, -6, 14, 0, 8, 4, 4, 2, 6, 6, 1, 4, 8, 7, -1, 6, 10, 8, -4, 8, 12, 9],
    smgMag: [-0.0065, -0.2013, 0.0128, -0.422, 0.263, 0.868, 0.905, 0.17, 0.389, 15, -11, -2, 10, -13, -17, 39, 40, 0, -8, 51, 34, -5, 8, 65, 87, 52, -19, 86, 56, 37],
    smgPush: [-0.0036, -0.1988, 0.0133, -0.622, 0.086, 0.778, 0.78, 0.144, 0.608, -6, 14, 0, 8, 4, 4, 2, 6, 6, 1, 4, 8, 7, -1, 6, 10, 8, -4, 8, 12, 9],
    pistolRack: [0.0052, 0.0727, -0.0164, -0.695, 0.454, 0.558, -0.285, 0.539, -0.793, -12, 2, -13, 17, 29, 0, 61, 43, 26, 3, 43, 57, 28, 7, -12, 70, 48, -18, 72, 57, 56],
    smgRack: [0.0531, 0.0728, 0.0701, -0.704, -0.101, 0.704, 0.135, 0.953, 0.271, -13, -13, 3, 27, 16, -4, -7, 108, 64, -29, 57, 109, 73, 1, 31, 66, 39, 0, 34, 57, 36],
    shell: [0.0205, -0.0079, 0.0237, -0.753, 0.211, -0.623, 0.255, -0.78, -0.572, -4, 1, 0, 19, 26, 0, 0, 55, 40, 23, -34, 85, 45, -15, 15, 109, 72, 14, -22, 7, -1] } };
// HOLDS end
