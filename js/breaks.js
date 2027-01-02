// Street things that a car goes through: light poles, phone boxes, newspaper stands, planters, wooden seats. Each is an instance of its own, so it can be knocked over and lie in the road.
// Stone benches, trees and walls hold. They stand again once you are far away
import * as T from './lib/three.module.min.js';
import { MB } from './gfx/mb.js';
import { worldI } from './gfx/mats.js';
import { LAMPS } from './gfx/fog.js';
import { furnish } from './fixtures.js';
import { clamp, hash } from './util.js';
import { N, lineAt, blockOrigin } from './city.js';
const V = T.Vector3, UP = new V(0, 1, 0), PI = Math.PI;
// what is left of the car's speed afterwards, and how fast it has to be going, m/s
export const BREAK = { cone: [0.995, 0.9, 3], barrier: [0.97, 2, 14], post: [0.95, 3.5, 22], // the third number: what it weighs for Jolt, 40 if there is none
  lamp: [0.86, 6], kiosk: [0.84, 5], booth: [0.86, 4], news: [0.95, 2.5], planter: [0.90, 4.5], seat: [0.93, 3] };
const turnOf = (b) => (b.turn !== undefined ? b.turn : b.k !== 'lamp' ? (b.k === 'news' || b.k === 'seat' ? (b.x1 - b.x0 < b.z1 - b.z0 ? PI / 2 : 0) : 0) : b.diag ? (b.sd > 0 ? 0 : PI) : b.ax ? (b.sd < 0 ? 0 : PI) : b.sd < 0 ? PI / 2 : -PI / 2);
const lampOf = (b) => b.k === 'lamp';
// cones, barriers and road signs, standing on 0, the face along +z. s: which sign
function works(k, s) {
  const g = new MB(1500), O = [0.93, 0.16, 0.02], W = [0.80, 0.81, 0.80], D = [0.03, 0.03, 0.035], R = [0.72, 0.02, 0.02], B = [0.02, 0.12, 0.52], Y = [0.92, 0.55, 0.02];
  if (k === 'cone') { g.mat(D, 0.8, 0, 0, 'rubber').bev(-0.19, 0, -0.19, 0.19, 0.035, 0.19, 0.012); const r = (y) => 0.135 - 0.105 * (y / 0.72), t = (a, b, c, e = 0) => g.mat(c, 0.45, 0, e, 'plain').tube([0, a, 0], [0, b, 0], r(a), r(b), 18, b > 0.7 ? 1 : 0); t(0.03, 0.26, O); t(0.26, 0.38, W, 0.12); t(0.38, 0.47, O); t(0.47, 0.57, W, 0.12); t(0.57, 0.72, O); return g.geo(); }
  if (k === 'barrier') { g.mat(D, 0.6); for (const x of [-0.38, 0.38]) g.box(x - 0.025, 0, -0.2, x + 0.025, 0.05, 0.2).box(x - 0.02, 0.05, -0.02, x + 0.02, 0.95, 0.02); for (const y of [0.34, 0.66]) { g.mat(W, 0.4, 0, 0.1).bev(-0.45, y, 0.02, 0.45, y + 0.2, 0.05, 0.008); g.mat(R, 0.4, 0, 0.1); for (const z of [0.053, 0.017]) for (let i = 0; i < 4; i++) { const a = -0.43 + i * 0.22, q = [[a, y + 0.005, z], [a + 0.11, y + 0.005, z], [a + 0.2, y + 0.195, z], [a + 0.09, y + 0.195, z]]; z < 0.03 ? g.quad(...q.reverse()) : g.quad(...q); } } for (const x of [-0.38, 0.38]) { g.mat(Y, 0.3).box(x - 0.05, 0.9, -0.04, x + 0.05, 0.97, 0.04); g.mat([1, 0.5, 0.05], 0.4, 0, 3.5, 'glow').tube([x, 1.04, -0.045], [x, 1.04, 0.045], 0.065, 0.065, 12, 1); } return g.geo(); }
  g.mat([0.45, 0.47, 0.48], 0.35, 0.6, 0, 'metal').tube([0, 0, 0], [0, 2.9, 0], 0.035, 0.035, 10, 1).tube([0, 0, 0], [0, 0.05, 0], 0.09, 0.07, 10, 1);
  const y = 2.5, shape = (n, r, c, z, turn = 0, e = 0.14) => { g.mat(c, 0.4, 0, e, 'plain'); const p = Array.from({ length: n }, (_, i) => { const a = turn + (i / n) * PI * 2; return [Math.sin(-a) * r, y + Math.cos(a) * r, z]; }); for (let i = 1; i < n - 1; i++) g.quad(p[0], p[i], p[i + 1], p[i + 1]); }, back = (n, r, turn = 0) => { g.mat([0.5, 0.52, 0.53], 0.5, 0.3, 0, 'metal').tube([0, y, 0.036], [0, y, 0.05], r, r, n, 1); void turn; }, bar = (x0, y0, x1, y1, c, z = 0.062) => { g.mat(c, 0.4, 0, 0.14, 'plain').quad([x0, y + y0, z], [x1, y + y0, z], [x1, y + y1, z], [x0, y + y1, z]); }, poly = (c, ...p) => { g.mat(c, 0.4, 0, 0.14, 'plain'); for (let i = 1; i < p.length - 1; i++) g.quad(...[p[0], p[i], p[i + 1], p[i + 1]].map(([a, b]) => [a, y + b, 0.066])); };
  if (s === 0) { back(8, 0.34); shape(8, 0.38, W, 0.055, PI / 8); shape(8, 0.35, R, 0.058, PI / 8); [[[0, 4, 3, 5], [0, 2, 1, 4], [0, 2, 3, 3], [2, 1, 3, 2], [0, 0, 3, 1]], [[0, 4, 3, 5], [1, 0, 2, 4]], [[0, 0, 1, 5], [2, 0, 3, 5], [1, 4, 2, 5], [1, 0, 2, 1]], [[0, 0, 1, 5], [1, 4, 3, 5], [2, 2, 3, 4], [1, 2, 3, 3]]].forEach((l, i) => l.forEach(([a, c, e, f]) => bar(-0.255 + i * 0.136 + a * 0.034, -0.09 + c * 0.036, -0.255 + i * 0.136 + e * 0.034, -0.09 + f * 0.036, W))); } // stop
  else if (s === 1) { back(24, 0.34); shape(28, 0.36, R, 0.055); bar(-0.26, -0.055, 0.26, 0.055, W); } // no entry
  else if (s === 2) { back(3, 0.2); shape(3, 0.44, R, 0.055, PI); shape(3, 0.30, W, 0.058, PI); } // give way
  else if (s === 3) { back(24, 0.34); shape(28, 0.36, R, 0.055); shape(28, 0.29, W, 0.058); for (const [a, b, c, e] of [[-0.19, 0.1, -0.03, 0.15], [-0.19, -0.02, -0.03, 0.03], [-0.19, -0.15, -0.03, -0.1], [-0.19, 0.02, -0.14, 0.12], [-0.08, -0.12, -0.03, 0.0], [0.04, 0.1, 0.19, 0.15], [0.04, -0.15, 0.19, -0.1], [0.04, -0.12, 0.09, 0.12], [0.14, -0.12, 0.19, 0.12]]) bar(a, b, c, e, D); } // fifty
  else if (s === 4) { bar(-0.34, -0.34, 0.34, 0.34, B, 0.055); g.mat([0.5, 0.52, 0.53], 0.5, 0.3, 0, 'metal').box(-0.34, y - 0.34, 0.03, 0.34, y + 0.34, 0.05); poly(W, [0, 0.27], [-0.28, -0.24], [0.28, -0.24]); shape(10, 0.045, D, 0.07); bar(-0.03, -0.14, 0.03, -0.03, D, 0.07); bar(-0.1, -0.2, -0.03, -0.14, D, 0.07); bar(0.03, -0.2, 0.1, -0.14, D, 0.07); } // crossing
  else if (s === 5) { g.mat([0.5, 0.52, 0.53], 0.5, 0.3, 0, 'metal').box(-0.5, y - 0.16, 0.03, 0.5, y + 0.16, 0.05); bar(-0.5, -0.16, 0.5, 0.16, B, 0.055); bar(-0.38, -0.035, 0.2, 0.035, W); poly(W, [0.4, 0], [0.16, 0.12], [0.16, -0.12]); } // one way
  else { g.mat([0.5, 0.52, 0.53], 0.5, 0.3, 0, 'metal').tube([0, y, 0.036], [0, y, 0.05], 0.34, 0.34, 4, 1); shape(4, 0.46, D, 0.055); shape(4, 0.43, Y, 0.058); poly(D, [-0.16, -0.18], [-0.04, -0.18], [-0.1, 0.02]); poly(D, [0.02, -0.2], [0.12, -0.2], [0.05, 0.12], [-0.03, 0.08]); shape(10, 0.05, D, 0.066); } // men at work
  return g.geo();
}
const SHAPES = { post: 7, planter: 4, kiosk: 5 }; // how many different ones of a kind
// Called once everything else has its place, so that nothing moves for it. ways: the courses of the vehicle races (derby.js), which stay clear
export function roadworks(C, ph, ways) {
  const raced = (ax, i, j) => ways.some((w) => w.some(([a, b], k) => { const [c, d] = w[(k + 1) % w.length]; return ax ? b === d && b === i && j >= Math.min(a, c) && j < Math.max(a, c) : a === c && a === i && j >= Math.min(b, d) && j < Math.max(b, d); }));
  // a row of cones that closes the edge of the road, with a barrier at each end, now and then a few cones on their own; and road signs on the pavement before the crossings, facing whoever drives up
  for (let i = 1; i < N; i++) for (let j = 0; j < N; j++) for (const ax of [0, 1]) for (const sd of [-1, 1]) {
    const q = (k) => hash(i * 31 + j, ax * 2 + sd + 5, k), put = (u, o, w, l, h, k, turn) => { const a = lineAt(i) + sd * o, b = blockOrigin(j) + u, x = ax ? b : a, z = ax ? a : b, [m, n] = ax ? [l, w] : [w, l]; if (C.nearLift(x, z, 2) || C.pads.some((p) => p.y < 1 && Math.hypot(p.x - x, p.z - z) < p.r + 3) || C.boxes.some((e) => e.y0 < 1 && e.x0 < x + m + 0.1 && e.x1 > x - m - 0.1 && e.z0 < z + n + 0.1 && e.z1 > z - n - 0.1)) return; const b0 = { x0: x - m, y0: o > 5 ? 0.15 : 0, z0: z - n, x1: x + m, y1: (o > 5 ? 0.15 : 0) + h, z1: z + n, k, turn }; C.boxes.push(ph.addBox(b0)); };
    const along = ax ? (sd > 0 ? Math.PI / 2 : -Math.PI / 2) : sd > 0 ? Math.PI : 0, r = q(1), u0 = 12 + q(2) * 26; // along: what a sign on this side looks at
    if (r < 0.17 && !raced(ax, i, j)) { const n = 7 + Math.floor(q(3) * 4); for (let k = 0; k < n; k++) put(u0 + k * 1.9, 4.5 - 0.55 * Math.min(1, k / 2, (n - 1 - k) / 2), 0.17, 0.17, 0.72, 'cone', k); for (const e of [-1.6, n * 1.9 - 0.3]) put(u0 + e, 4.45, 0.45, 0.22, 1.0, 'barrier', along); }
    else if (r >= 0.17 && r < 0.4) for (let k = 0; k < 2 + q(4) * 3; k++) put(u0 + k * (0.7 + q(5 + k)), 5.5 + q(9 + k) * 0.5, 0.17, 0.17, 0.72, 'cone', k * 2);
    for (const e of [6.5, 57.5]) if (q(20 + e) < 0.62) put(e, 5.75, 0.06, 0.06, 2.9, 'post', along); }
}
export class Breaks {
  constructor(W) { this.W = W; this.list = []; this.down = []; }
  add(b) { this.list.push(b); }
  build() {
    const W = this.W, sets = new Map(), seen = {}; this.list.forEach((b) => { const n = (seen[b.k] = (seen[b.k] || 0) + 1) - 1, s = b.diag ? 9 : n % (SHAPES[b.k] || 1), key = `${b.k}|${s}|${Math.floor((b.x0 + 500) / 260)},${Math.floor((b.z0 + 500) / 260)}`; (sets.get(key) || sets.set(key, []).get(key)).push(b); });
    const geos = {}, M = new T.Matrix4(); for (const [key, l] of sets) {
      const [k, s] = key.split('|'), g = (geos[k + s] ||= this.shape(k, +s)), m = new T.InstancedMesh(g, worldI, l.length); m.name = 'break'; m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      l.forEach((b, i) => { const o = (b.brk = { b, m, i, x: (b.x0 + b.x1) / 2, y: b.y0, z: (b.z0 + b.z1) / 2, a: turnOf(b) }); if (k === 'lamp') { o.light = LAMPS.length; const e = b.diag ? 2.12 : 1.7; LAMPS.push(o.x + Math.sin(o.a + (b.diag ? -PI * 0.75 : 0)) * e, 6.1, o.z + Math.cos(o.a + (b.diag ? -PI * 0.75 : 0)) * e); } m.setMatrixAt(i, M.makeRotationY(o.a).setPosition(o.x, o.y, o.z)); }); m.computeBoundingSphere(); m.boundingSphere.radius += 12; W.add(m, { cube: true, casc: 1 }); }
  }
  // one of a kind, standing on 0, looking along +z
  shape(k, s) {
    const g = new MB(4000), W = this.W; if (k === 'lamp') { const H = 6.2, r = s === 9 ? -PI * 0.75 : 0; g.mat([0.72, 0.75, 0.78], 0.35, 0.2).tube([0, 0, 0], [0, H, 0], 0.085, 0.055, 9, 0); g.tube([0, 0, 0], [0, 0.5, 0], 0.125, 0.105, 12, 0).tube([0, 0.5, 0], [0, 0.56, 0], 0.105, 0.075, 12, 0); g.m = new T.Matrix4().makeRotationY(r); const e = s === 9 ? 2.12 : 1.7; g.tube([0, H - 0.05, 0], [0, H, e], 0.045, 0.035, 6, 0); g.mat([0.8, 0.82, 0.84], 0.4).box(-0.13, H - 0.03, e - 0.45, 0.13, H + 0.05, e + 0.45); g.mat([0.7, 0.7, 0.68], 0.5, 0, 3, 'lamp').box(-0.11, H - 0.10, e - 0.43, 0.11, H - 0.03, e + 0.43); g.m = null; return g.geo(); }
    if (k === 'cone' || k === 'barrier' || k === 'post') return works(k, s); const l = this.list.filter((b) => b.k === k), b = l[s % l.length], t = turnOf(b), o = [(b.x0 + b.x1) / 2, b.y0, (b.z0 + b.z1) / 2]; if (W.lite || !furnish(W, b, g, g, g)) W.prop(b, g, g); const q = g.geo(); q.translate(-o[0], -o[1], -o[2]); if (t) q.rotateY(-t); return q;
  }
  // a car at this speed (vx, vz) runs into it. True when it gives way
  hit(b, vx, vz, G) {
    const o = b.brk, K = BREAK[b.k], v = Math.hypot(vx, vz); if (!o || b.dead || v < K[1]) return false; b.dead = true; const lamp = b.k === 'lamp', u = clamp(v / 22, 0.25, 1);
    Object.assign(o, { q: new T.Quaternion().setFromAxisAngle(UP, o.a), p: new V(o.x, o.y, o.z), v: new V(vx * (lamp ? 0.95 : 0.8), lamp ? 0.8 + 1.4 * u : 1.2 + 3 * u, vz * (lamp ? 0.95 : 0.8)), ax: new V(vz / v, 0, -vx / v), w: lamp ? -1.6 - 1.8 * u : 3 + 5 * u * Math.random(), th: 0, base: null, t: 0, r: lamp ? 0.1 : Math.min(b.x1 - b.x0, b.z1 - b.z0) / 2, h: b.y1 - b.y0 }); o.base = o.q.clone(); this.down.push(o);
    const at = { x: o.x, y: o.y + 0.5, z: o.z }; if (b.k === 'cone') { o.w *= 1.6; G.audio?.thud?.(at); return true; } G.audio?.crash?.(0.25 + 0.4 * u); G.shake = Math.max(G.shake || 0, 0.25 + 0.4 * u); G.fx?.dust?.(o.x, o.y + 0.1, o.z, 10, 1.2);
    if (lamp) { const i = o.light; o.ly = LAMPS[i + 1]; LAMPS[i + 1] = -9999; G.fx?.spark?.({ x: LAMPS[i], y: 6, z: LAMPS[i + 2] }, { x: 0, y: -1, z: 0 }, 22); } else for (let i = 0; i < 14; i++) G.fx?.chip?.(at.x, at.y + Math.random() * 0.8, at.z, vx * 0.5 * Math.random() + (Math.random() - 0.5) * 5, 1 + Math.random() * 4, vz * 0.5 * Math.random() + (Math.random() - 0.5) * 5, 0.03 + Math.random() * 0.07, 3, b.k === 'planter' ? [0.12, 0.2, 0.08] : [0.6, 0.62, 0.65], 0.02);
    if (b.k === 'news') G.papers?.burst(at, vx, vz); if (b.k === 'kiosk' || b.k === 'booth') G.fx?.shatter?.({ ax: false, a: o.x - 0.4, b: o.x + 0.4, y0: o.y + 0.4, y1: o.y + 2, n: o.z }, { x: vx * 0.6, z: vz * 0.6 }); return true;
  }
  update(dt, P) {
    { const v = this.W.G.player.v, s = Math.hypot(v.x, v.z); if (s > 0.9 && this.W.G.player.state !== 'drive') for (const b of (this.cones ||= this.list.filter((q) => q.k === 'cone'))) if (!b.dead && Math.abs(b.x0 + 0.17 - P.x) < 0.62 && Math.abs(b.z0 + 0.17 - P.z) < 0.62 && Math.abs(P.y - b.y0) < 0.8) this.hit(b, v.x, v.z, this.W.G); } // you kick them over on foot
    const M = (this.M ||= new T.Matrix4()), one = new V(1, 1, 1); for (let i = this.down.length - 1; i >= 0; i--) { const o = this.down[i]; o.t += dt;
      if (o.t > 20 && Math.hypot(o.x - P.x, o.z - P.z) > 170) { o.b.dead = false; if (o.ly !== undefined) { LAMPS[o.light + 1] = o.ly; o.ly = undefined; } this.W.G.jolt.drop(o.j); o.j = null; o.m.setMatrixAt(o.i, M.makeRotationY(o.a).setPosition(o.x, o.y, o.z)); o.m.instanceMatrix.needsUpdate = true; this.down.splice(i, 1); continue; }
      const J = this.W.G.jolt; if (J.ok) { const b = o.b, hy = o.h / 2; if (!o.j) { const s = lampOf(b) ? [0.09, 0.09] : [(b.x1 - b.x0) / 2, (b.z1 - b.z0) / 2], t = Math.abs(Math.sin(o.a)) > 0.7; o.j = J.add({ x: o.p.x, y: o.p.y + hy + 0.05, z: o.p.z }, o.q, { x: s[t ? 1 : 0], y: hy, z: s[t ? 0 : 1] }, o.v, { x: o.ax.x * o.w, y: 0, z: o.ax.z * o.w }, lampOf(b) ? 70 : BREAK[b.k][2] || 40); } if (!o.j.on && o.t > 0.2) continue; o.q.copy(o.j.q); o.p.set(0, -hy, 0).applyQuaternion(o.q).add(o.j.p); o.m.setMatrixAt(o.i, M.compose(o.p, o.q, one)); o.m.instanceMatrix.needsUpdate = true; continue; }
      if (o.done) continue; const flat = PI / 2, lamp = o.b.k === 'lamp'; o.v.y -= 9.8 * dt; o.p.addScaledVector(o.v, dt);
      // it turns about its foot: a pole hit low falls back over the car, anything else rolls on ahead
      o.th += o.w * dt; const s = Math.abs(Math.sin(o.th)), c = Math.cos(o.th), low = -Math.min(0, c * o.h) + s * o.r; if (o.p.y < low) { o.p.y = low; if (o.v.y < 0) o.v.y *= -0.22; const f = Math.exp(-3.4 * dt); o.v.x *= f; o.v.z *= f; const n = lamp ? -flat : Math.max(1, Math.round(o.th / flat)) * flat; o.w += ((n - o.th) * 60 - o.w * 5) * dt; if (Math.abs(n - o.th) < 0.03 && Math.abs(o.w) < 0.3 && Math.hypot(o.v.x, o.v.z) < 0.15) { o.th = n; o.done = true; } }
      o.q.setFromAxisAngle(o.ax, o.th).multiply(o.base); o.m.setMatrixAt(o.i, M.compose(o.p, o.q, one)); o.m.instanceMatrix.needsUpdate = true; }
  }
}
