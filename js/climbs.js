// Launch pads as you see them: a low round housing with a plate on a coil that kicks up when it throws you. And the canopy after you have let it go.
import * as T from './lib/three.module.min.js';
import { MB } from './gfx/mb.js';
import { world as WM, worldI } from './gfx/mats.js';
import { COL } from './world.js';
import { smooth } from './util.js';

const { WHITE, DARK, AMBER, STEEL } = COL;
export class Climbs {
  constructor(G) {
    this.G = G; const P = (this.pads = G.city.pads), g = new MB(4000), seg = G.world.low ? 16 : 32;
    for (const p of P) { const r = p.r; g.mat(DARK, 0.5, 0.3, 0, 'metal').tube([p.x, p.y, p.z], [p.x, p.y + 0.07, p.z], r + 0.12, r + 0.12, seg); g.mat(AMBER, 0.4, 0, 2.6, 'glow').tube([p.x, p.y + 0.071, p.z], [p.x, p.y + 0.085, p.z], r + 0.07, r + 0.05, seg);
      for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.283 + 0.785, c = Math.cos(a) * (r + 0.02), s = Math.sin(a) * (r + 0.02); g.mat(STEEL, 0.35, 0.6, 0, 'metal').box(p.x + c - 0.07, p.y, p.z + s - 0.07, p.x + c + 0.07, p.y + 0.11, p.z + s + 0.07, 63 - 4); } }
    G.world.add(new T.Mesh(g.geo(), WM), { cube: true });
    const q = new MB(3000), r = 1.0; q.mat(WHITE, 0.32, 0.1, 0, 'panel').tube([0, 0.09, 0], [0, 0.15, 0], r, r, seg); q.mat(DARK, 0.5, 0.4, 0, 'metal'); for (const h of [-0.02, 0.03, 0.07]) q.tube([0, h, 0], [0, h + 0.025, 0], r * 0.72, r * 0.72, seg); q.mat(AMBER, 0.4, 0, 3.2, 'glow'); // two chevrons and a ring on the plate
    const y = 0.153; for (const k of [-0.34, 0.12]) for (const s of [-1, 1]) q.quad([0, y, k - 0.02], [s * 0.42, y, k + 0.34], [s * 0.42, y, k + 0.48], [0, y, k + 0.12]).quad([0, y, k + 0.12], [s * 0.42, y, k + 0.48], [s * 0.42, y, k + 0.34], [0, y, k - 0.02]);
    for (let i = 0; i < seg; i++) { const a = (i / seg) * 6.2832, b = ((i + 1) / seg) * 6.2832, at = (t, d) => [Math.cos(t) * d, y, Math.sin(t) * d]; q.quad(at(a, 0.8), at(b, 0.8), at(b, 0.87), at(a, 0.87)).quad(at(a, 0.87), at(b, 0.87), at(b, 0.8), at(a, 0.8)); }
    this.plate = new T.InstancedMesh(q.geo(), worldI, P.length); this.plate.frustumCulled = false; this.M = new T.Matrix4(); this.k = P.map(() => 0); this.v = P.map(() => 0); P.forEach((p, i) => this.plate.setMatrixAt(i, this.M.makeTranslation(p.x, p.y, p.z))); this.plate.instanceMatrix.needsUpdate = true; G.world.add(this.plate, { cube: true }); this.busy = false;
  }
  kick(p) { const i = this.pads.indexOf(p); if (i >= 0) { this.v[i] = 9; this.busy = true; } }
  // the canopy after you: it sinks down behind you and lies flat for a moment. One that was cut folds up and drifts away
  drop(cut) {
    const G = this.G, src = G.body?.can, P = G.player; if (!src?.visible) return;
    if (!this.old) { const m = (this.old = new T.Mesh(src.geometry, src.material)); m.frustumCulled = false; m.matrixAutoUpdate = false; m.layers.enable(1); m.userData.casc = 1; G.scene.add(m); G.world.casters?.push(m); this.op = new T.Vector3(); this.oq = new T.Quaternion(); this.os = new T.Vector3(); this.back = new T.Vector3(); this.tip = new T.Quaternion(); this.ax = new T.Vector3(1, 0, 0); }
    src.matrix.decompose(this.op, this.oq, this.os); this.back.set(0, 0, -1).applyQuaternion(this.oq); const w = G.wx?.wind || { x: 0, z: 0 }; this.o = { t: 0, cut: !!cut, k: this.os.x, vx: P.v.x * 0.3 + w.x * 0.5, vz: P.v.z * 0.3 + w.z * 0.5, y: 0 }; this.old.visible = true; this.fall(0); }
  fall(dt) {
    const o = this.o, m = this.old, p = m.position, k = o.k; o.t += dt; const life = o.cut ? 4.5 : 3.6, e = smooth(0, o.cut ? 1.4 : 1.25, o.t), out = 1 - smooth(life - 0.7, life, o.t), slow = Math.exp(-0.7 * dt); o.vx *= slow; o.vz *= slow; if (o.cut || e < 1) { this.op.x += o.vx * dt; this.op.z += o.vz * dt; } if (o.cut) o.y -= (0.8 + 2.6 * e) * dt;
    const go = o.cut ? 0 : 1.6 * e; p.set(this.op.x + this.back.x * go, this.op.y + o.y - (o.cut ? 0 : 0.42 * e), this.op.z + this.back.z * go); m.quaternion.copy(this.oq).multiply(this.tip.setFromAxisAngle(this.ax, o.cut ? e * 0.35 * Math.sin(o.t * 1.9) : -0.16 * Math.sin(e * 3.14)));
    m.scale.set(k * out * (1 - (o.cut ? 0.5 : 0.12) * e), this.os.y * (o.cut ? out * (1 - 0.25 * e) : 1 - 0.88 * e) + 1e-3, k * out * (1 - 0.15 * e)); m.updateMatrix(); m.updateMatrixWorld(true); if (o.t > life) { m.visible = false; this.o = null; } }
  update(dt) { if (this.o) this.fall(dt); if (!this.busy) return; let on = false; this.pads.forEach((p, i) => { if (!this.v[i] && !this.k[i]) return; this.v[i] += (-this.k[i] * 420 - this.v[i] * 9) * dt; this.k[i] += this.v[i] * dt; if (Math.abs(this.k[i]) < 0.002 && Math.abs(this.v[i]) < 0.05) this.k[i] = this.v[i] = 0; else on = true; this.plate.setMatrixAt(i, this.M.makeTranslation(p.x, p.y + this.k[i], p.z)); }); this.plate.instanceMatrix.needsUpdate = true; this.busy = on; }
}

