// What keeps the flying cars up: a fan in each of the four rings, which you can see turn, the blue fire under it, and two thrusters in the tail. They light up when somebody gets in
import * as T from './lib/three.module.min.js';
import { MB } from './gfx/mb.js';
import { beamOf } from './gfx/air.js';
import { damp, clamp, PI } from './util.js';
export const NOZZLE = (t) => [0.36, 0.34, -t.l / 2 - 0.10]; // the mouth of the left one
export const ring = (t) => [t.tr / 2 - 0.20, 0.10, t.wr + 0.07]; // how far out the middle of a ring is, its height, its radius
const M = new T.Matrix4(), N = new T.Matrix4(), O = new T.Matrix4(), HOT = 3;
// one fan, one across: nine blades set at an angle round a hub
function fanGeo() {
  const g = new MB(900); g.mat([0.30, 0.33, 0.36], 0.35, 1, 0, 'steel'); for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2, p = (r, u, y) => [Math.cos(a + u) * r, y, Math.sin(a + u) * r], q = [p(0.16, -0.12, 0.07), p(0.98, -0.07, 0.03), p(0.98, 0.17, -0.03), p(0.16, 0.34, -0.07)]; g.quad(...q); g.quad(...q.reverse()); }
  return g.geo();
}
export class Jets {
  constructor(tr) { const G = (this.tr = tr).G; this.list = tr.parked.filter((c) => c.t.fly); this.fans = tr.inst(fanGeo(), 4 * (this.list.length + 6), {}); this.fire = Array.from({ length: HOT * 6 }, () => { const m = new T.Mesh(this.cone ||= new T.CylinderGeometry(0.45, 1, 1, 14, 1, true).translate(0, 0.5, 0), (this.blue ||= beamOf([0.35, 0.85, 2.2], 0.75))); m.matrixAutoUpdate = m.frustumCulled = m.visible = false; m.renderOrder = 15; G.scene.add(m); return m; }); this.T = 0; }
  update() {
    const tr = this.tr, G = tr.G, D = G.drive, P = G.cam.position, dt = clamp(G.time - this.T, 0, 0.05), F = this.fans; this.T = G.time; let n = 0, h = 0;
    for (const l of [this.list, tr.friends || []]) for (const c of l) {
      if (!c.t.fly) continue; const own = D?.car === c, on = (own || l !== this.list) && !c.dead, w = c.fan ||= { k: 0, a: 0, s: 0 }; if (on && w.k < 0.02) { w.s = 0; if (own) G.audio?.noise?.({ f: 300, f2: 2600, q: 0.6, t: 1.1, a: 0.25, g: 0.35, type: 'bandpass' }); } w.s += dt; w.k = damp(w.k, on ? 1 : 0, on ? 1.9 : 0.8, dt); if (!on && w.k < 0.004) w.k = 0; w.a += w.k * 38 * dt;
      if (Math.hypot(c.x - P.x, c.z - P.z) > 110 || n + 4 > F.instanceMatrix.count) continue; if (own && D.mat) O.copy(D.mat); else O.makeRotationY(c.a).setPosition(c.x, c.y || 0, c.z); const t = c.t, [x, y, R] = ring(t), gas = own ? Math.max(0, c.gas || 0) : clamp(Math.abs(c.v || 0) / 25), up = own ? c.lift || 0 : 0;
      // it catches with a few bangs before it burns steadily
      const spit = w.s < 1.1 && on ? (Math.sin(w.s * 47) * Math.sin(w.s * 23 + 1) > 0.1 ? 1.5 : 0.1) : 1, f = Math.min(1, w.k * 1.3) * spit * (0.9 + 0.1 * Math.sin(G.time * 61 + c.x)), lit = w.k > 0.03 && h < HOT * 6;
      for (const z of t.wz) for (const s of [1, -1]) { N.makeRotationY(w.a * s).setPosition(x * s, y + 0.13, z); N.scale(V3.set(R - 0.065, 1, R - 0.065)); F.setMatrixAt(n++, M.multiplyMatrices(O, N)); if (lit) this.flame(h++, x * s, y + 0.03, z, R * 0.72, f * (0.5 + 0.28 * up), PI); }
      if (lit) for (const s of [1, -1]) { const q = NOZZLE(t); this.flame(h++, q[0] * s, q[1], q[2] + 0.02, 0.085, f * (0.35 + 1.5 * gas), -PI / 2); }
      if (own && w.k > 0.05) G.lights.push({ x: c.x, y: (c.y || 0) + 0.05, z: c.z, r: 5, c: [0.3, 0.7, 1], i: 2.2 * f, t: dt + 0.01, T: 0.01 });
    }
    F.count = n; F.visible = n > 0; F.instanceMatrix.needsUpdate = true; for (let i = 0; i < this.fire.length; i++) this.fire[i].visible = i < h;
  }
  flame(i, x, y, z, r, l, tip) { const m = this.fire[i]; if (!m) return; N.makeRotationX(tip).setPosition(x, y, z).scale(V3.set(r, Math.max(0.01, l), r)); m.matrix.multiplyMatrices(O, N); m.matrixWorld.copy(m.matrix); }
}
const V3 = new T.Vector3();
