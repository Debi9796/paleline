// What the runners behind the menu do: training on the spot when you play alone, finger guns and "I am watching you" when it is one against the other.
// A move gives where the parts of the body are at second t, in metres, for the left side (q = 1) and the right one (q = -1): up, how far the hips are off their height, foot(q) [out, up, ahead] from under the hips, hand(q) the same from the shoulder
import * as T from './lib/three.module.min.js';
import { fist } from './rig.js';
import { clamp, smooth, PI } from './util.js';
const V = T.Vector3, UP = new V(0, 1, 0), _q = new T.Quaternion(), _a = new T.Quaternion(), ID = new T.Quaternion(), TAU = PI * 2;
export const TRAIN = {
  // knees up in turn, a quarter of a metre off the ground
  jog(t) { const p = t * TAU * 1.3, s = (q) => Math.max(0, q * Math.sin(p)); return { up: 0.035 * Math.abs(Math.sin(p)) - 0.03, lean: 0.05, curl: 1, foot: (q) => [0.09, 0.25 * s(q), 0.04 + 0.10 * s(q)], hand: (q) => [0.04, -0.28 + 0.13 * s(-q) - 0.05 * s(q), 0.20 + 0.16 * s(-q) - 0.14 * s(q)] }; },
  jacks(t) { const p = t * TAU * 0.85, u = 0.5 - 0.5 * Math.cos(p), a = -1.35 + 2.75 * u, hop = 0.07 * Math.abs(Math.sin(p)); return { up: hop - 0.02 - 0.05 * u, foot: () => [0.09 + 0.29 * u, hop, 0], hand: () => [Math.cos(a) * 0.53, Math.sin(a) * 0.53, 0.04 + 0.06 * (1 - u)], out: 1 }; },
  squats(t) { const u = 0.5 - 0.5 * Math.cos(t * TAU * 0.42), d = 0.40 * u; return { up: -d - 0.02, ahead: -0.16 * u, lean: 0.62 * u, foot: () => [0.17, 0, 0.02], toe: 0.35, hand: () => [-0.02, -0.44 + 0.42 * u, 0.12 + 0.36 * u] }; },
  // on the balls of the feet, left, right, left, and a breath
  boxing(t) { const c = (t * 1.5) % 4, n = Math.floor(c), h = Math.sin(clamp((c - n) * 1.7) * PI), on = n < 3 ? (n % 2 ? -1 : 1) : 0, b = Math.abs(Math.sin(t * TAU * 1.1)); return { up: 0.03 * b - 0.07, lean: 0.08, turn: -on * h * 0.42, curl: 1, foot: (q) => [0.13, 0.03 * b, q * 0.15], hand: (q) => (q === on ? [-0.05 - 0.05 * h, 0.01, 0.20 + 0.33 * h] : [-0.05, 0.01, 0.20]) }; },
};
// gestures for the hands alone. tell(n): n 'R' or 'L'; at from the shoulder or, near 1, from the eyes; d where the fingers point [out, up, ahead]; open: how many fingers stay straight
export const TAUNT = {
  // one shot with each hand, and the smoke is blown off in the mind of whoever watches
  guns(t) { const c = t % 2.4, kick = (q) => { const s = c - (q < 0 ? 0.5 : 0.95); return s > 0 ? Math.exp(-7 * s) : 0; }, k = smooth(0, 0.35, t); return { hand: (q) => { const r = kick(q); return { w: k, at: [-0.09, -0.02 + 0.10 * r, 0.42 - 0.07 * r], d: [-0.12, 0.03 + 0.75 * r, 1], up: [0.1, 1, 0], open: 1, thumb: 1 }; } }; },
  // two fingers at your own eyes, then at the other one
  eyes(t) { const c = t % 4.2, near = smooth(0.1, 0.5, c) * (1 - smooth(1.5, 1.9, c)), far = smooth(1.55, 2.0, c) * (1 - smooth(3.3, 3.8, c)), nod = Math.sin(clamp((c - 2.1) / 0.8) * TAU) * 0.03; return { nod: near * 0.05, hand: (q) => (q > 0 ? null : { w: Math.max(near, far), near: near / Math.max(0.01, near + far), at: [-0.06, 0.06 + nod, 0.43 + nod], d: [0.05, 0.02, 1], eye: [0.03, -0.10, 0.19], eyeD: [-0.10, 0.52, -0.84], up: [0.9, 0.25, 0], open: 2 }) }; },
};
const _s = new V(), _e = new V();
// h: the Human, a: { name, t, w } from the stage
export function act(h, a, face) {
  const r = h.rig, M = (TRAIN[a.name] || TAUNT[a.name])(a.t), w = a.w ?? 1, f = new V(Math.sin(face), 0, Math.cos(face)), l = new V(f.z, 0, -f.x), off = (o, u, b) => new V().addScaledVector(l, o).addScaledVector(UP, u).addScaledVector(f, b), bend = (i, k, ax = l) => k && r.twist(i, _q.setFromAxisAngle(ax, k * w));
  if (M.foot) { r.pos.y += M.up * w; r.pos.addScaledVector(f, (M.ahead || 0) * w); r.fk(); bend(1, (M.lean || 0) * 0.5); bend(2, (M.lean || 0) * 0.5); bend(2, M.turn || 0, UP); bend(4, -(M.lean || 0) * 0.6);
    for (const [n, q] of [['L', 1], ['R', -1]]) { const [o, u, b] = M.foot(q); r.leg(n, off(q * o, 0.10 + u, b - 0.03).add(h.pos), off(q * (M.toe || 0.12), -Math.min(0.5, u * 1.6), 1).normalize(), off(q * (M.toe || 0.1), 0.35, 1).normalize(), w); } }
  if (M.nod) bend(5, M.nod);
  for (const [n, q] of [['L', 1], ['R', -1]]) { const g = M.hand(q); if (!g) continue; const sh = r.wp[n === 'L' ? 8 : 12]; if (Array.isArray(g)) { const d = off(q * (M.out ? g[0] : -0.1), M.out ? g[1] : 0.35, M.out ? 0.05 : 1).normalize(); r.arm(n, off(q * g[0], g[1], g[2]).add(sh), d, off(M.out ? 0 : -q * 0.4, M.out ? 0 : 1, M.out ? 1 : 0).normalize(), off(q * 0.5, -1, M.out ? -0.4 : -0.3), w); curl(r, n, M.curl ? 0 : 4, !M.curl, w); continue; }
    const at = _s.copy(off(q * g.at[0], g.at[1], g.at[2])).add(sh), d = off(q * g.d[0], g.d[1], g.d[2]).normalize(); if (g.near) { const e = _e.copy(r.wp[5]).addScaledVector(UP, 0.085); at.lerp(off(q * g.eye[0], g.eye[1], g.eye[2]).add(e), g.near); d.lerp(off(q * g.eyeD[0], g.eyeD[1], g.eyeD[2]), g.near).normalize(); } r.arm(n, at, d, off(-q * g.up[0], g.up[1], g.up[2]).normalize(), off(q * 0.7, -0.8, -0.1), g.w * w); curl(r, n, g.open, g.thumb, g.w * w); }
}
// the first `open` fingers straight, the rest in the palm
function curl(r, n, open, thumb, w) { const K = r.ik[n], q = r.pose.q, F = fist(n).q; for (let i = -1; i < 4; i++) for (let j = 0; j < 3; j++) { const b = (K.k + 3 + i * 3 + j) * 4, straight = i < 0 ? thumb : i < open; _q.fromArray(q, b).slerp(straight ? ID : _a.fromArray(F, b), w * (i < 0 && !thumb ? 0.8 : 0.95)).toArray(q, b); } r.sub(K.h); }
