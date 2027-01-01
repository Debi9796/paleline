// Street things that a car goes through: light poles, phone boxes, newspaper stands, planters, wooden seats. Each is an instance of its own, so it can be knocked over and lie in the road.
// Stone benches, trees and walls hold. They stand again once you are far away
import * as T from './lib/three.module.min.js';
import { MB } from './gfx/mb.js';
import { worldI } from './gfx/mats.js';
import { LAMPS } from './gfx/fog.js';
import { furnish } from './fixtures.js';
import { clamp } from './util.js';
const V = T.Vector3, UP = new V(0, 1, 0), PI = Math.PI;
// what is left of the car's speed afterwards, and how fast it has to be going, m/s
export const BREAK = { lamp: [0.86, 6], kiosk: [0.84, 5], booth: [0.86, 4], news: [0.95, 2.5], planter: [0.90, 4.5], seat: [0.93, 3] };
const turnOf = (b) => (b.k !== 'lamp' ? (b.k === 'news' || b.k === 'seat' ? (b.x1 - b.x0 < b.z1 - b.z0 ? PI / 2 : 0) : 0) : b.diag ? (b.sd > 0 ? 0 : PI) : b.ax ? (b.sd < 0 ? 0 : PI) : b.sd < 0 ? PI / 2 : -PI / 2);
const lampOf = (b) => b.k === 'lamp';
const SHAPES = { planter: 4, kiosk: 5 }; // how many different ones of a kind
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
    const l = this.list.filter((b) => b.k === k), b = l[s % l.length], t = turnOf(b), o = [(b.x0 + b.x1) / 2, b.y0, (b.z0 + b.z1) / 2]; if (W.lite || !furnish(W, b, g, g, g)) W.prop(b, g, g); const q = g.geo(); q.translate(-o[0], -o[1], -o[2]); if (t) q.rotateY(-t); return q;
  }
  // a car at this speed (vx, vz) runs into it. True when it gives way
  hit(b, vx, vz, G) {
    const o = b.brk, K = BREAK[b.k], v = Math.hypot(vx, vz); if (!o || b.dead || v < K[1]) return false; b.dead = true; const lamp = b.k === 'lamp', u = clamp(v / 22, 0.25, 1);
    Object.assign(o, { q: new T.Quaternion().setFromAxisAngle(UP, o.a), p: new V(o.x, o.y, o.z), v: new V(vx * (lamp ? 0.95 : 0.8), lamp ? 0.8 + 1.4 * u : 1.2 + 3 * u, vz * (lamp ? 0.95 : 0.8)), ax: new V(vz / v, 0, -vx / v), w: lamp ? -1.6 - 1.8 * u : 3 + 5 * u * Math.random(), th: 0, base: null, t: 0, r: lamp ? 0.1 : Math.min(b.x1 - b.x0, b.z1 - b.z0) / 2, h: b.y1 - b.y0 }); o.base = o.q.clone(); this.down.push(o);
    const at = { x: o.x, y: o.y + 0.5, z: o.z }; G.audio?.crash?.(0.25 + 0.4 * u); G.shake = Math.max(G.shake || 0, 0.25 + 0.4 * u); G.fx?.dust?.(o.x, o.y + 0.1, o.z, 10, 1.2);
    if (lamp) { const i = o.light; o.ly = LAMPS[i + 1]; LAMPS[i + 1] = -9999; G.fx?.spark?.({ x: LAMPS[i], y: 6, z: LAMPS[i + 2] }, { x: 0, y: -1, z: 0 }, 22); } else for (let i = 0; i < 14; i++) G.fx?.chip?.(at.x, at.y + Math.random() * 0.8, at.z, vx * 0.5 * Math.random() + (Math.random() - 0.5) * 5, 1 + Math.random() * 4, vz * 0.5 * Math.random() + (Math.random() - 0.5) * 5, 0.03 + Math.random() * 0.07, 3, b.k === 'planter' ? [0.12, 0.2, 0.08] : [0.6, 0.62, 0.65], 0.02);
    if (b.k === 'news') G.papers?.burst(at, vx, vz); if (b.k === 'kiosk' || b.k === 'booth') G.fx?.shatter?.({ ax: false, a: o.x - 0.4, b: o.x + 0.4, y0: o.y + 0.4, y1: o.y + 2, n: o.z }, { x: vx * 0.6, z: vz * 0.6 }); return true;
  }
  update(dt, P) {
    const M = (this.M ||= new T.Matrix4()), one = new V(1, 1, 1); for (let i = this.down.length - 1; i >= 0; i--) { const o = this.down[i]; o.t += dt;
      if (o.t > 20 && Math.hypot(o.x - P.x, o.z - P.z) > 170) { o.b.dead = false; if (o.ly !== undefined) { LAMPS[o.light + 1] = o.ly; o.ly = undefined; } this.W.G.jolt.drop(o.j); o.j = null; o.m.setMatrixAt(o.i, M.makeRotationY(o.a).setPosition(o.x, o.y, o.z)); o.m.instanceMatrix.needsUpdate = true; this.down.splice(i, 1); continue; }
      const J = this.W.G.jolt; if (J.ok) { const b = o.b, hy = o.h / 2; if (!o.j) { const s = lampOf(b) ? [0.09, 0.09] : [(b.x1 - b.x0) / 2, (b.z1 - b.z0) / 2], t = Math.abs(Math.sin(o.a)) > 0.7; o.j = J.add({ x: o.p.x, y: o.p.y + hy + 0.05, z: o.p.z }, o.q, { x: s[t ? 1 : 0], y: hy, z: s[t ? 0 : 1] }, o.v, { x: o.ax.x * o.w, y: 0, z: o.ax.z * o.w }, lampOf(b) ? 70 : 40); } if (!o.j.on && o.t > 0.2) continue; o.q.copy(o.j.q); o.p.set(0, -hy, 0).applyQuaternion(o.q).add(o.j.p); o.m.setMatrixAt(o.i, M.compose(o.p, o.q, one)); o.m.instanceMatrix.needsUpdate = true; continue; }
      if (o.done) continue; const flat = PI / 2, lamp = o.b.k === 'lamp'; o.v.y -= 9.8 * dt; o.p.addScaledVector(o.v, dt);
      // it turns about its foot: a pole hit low falls back over the car, anything else rolls on ahead
      o.th += o.w * dt; const s = Math.abs(Math.sin(o.th)), c = Math.cos(o.th), low = -Math.min(0, c * o.h) + s * o.r; if (o.p.y < low) { o.p.y = low; if (o.v.y < 0) o.v.y *= -0.22; const f = Math.exp(-3.4 * dt); o.v.x *= f; o.v.z *= f; const n = lamp ? -flat : Math.max(1, Math.round(o.th / flat)) * flat; o.w += ((n - o.th) * 60 - o.w * 5) * dt; if (Math.abs(n - o.th) < 0.03 && Math.abs(o.w) < 0.3 && Math.hypot(o.v.x, o.v.z) < 0.15) { o.th = n; o.done = true; } }
      o.q.setFromAxisAngle(o.ax, o.th).multiply(o.base); o.m.setMatrixAt(o.i, M.compose(o.p, o.q, one)); o.m.instanceMatrix.needsUpdate = true; }
  }
}
