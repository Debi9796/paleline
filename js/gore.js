// Gore: whoever of the gangs or wardens is hit by a shotgun from close by, a rocket or a fast car bursts in a cloud of blood. Bullets draw a little. Off in the settings: they fall as they used to.
// Nothing here knows a passer-by: those are never hurt
import * as T from './lib/three.module.min.js';
import { MB } from './gfx/mb.js';
import { world as WM } from './gfx/mats.js';
import { KIND as K } from './gfx/parts.js';
const V = T.Vector3, R = Math.random, S = () => R() - 0.5, RED = [0.20, 0.004, 0.005], DARK = [0.085, 0.002, 0.003], MAX = 110, LIFE = 22, FAST = 13.5, _m = new T.Matrix4(), _q = new T.Quaternion(), _q2 = new T.Quaternion(), _p = new V(), _s = new V(), _n = new V(), Z = new V(0, 1, 0);
// a splash on a surface that faces up: a blob with arms, and drops round it
function splat() { const g = new MB(200); g.mat([0.042, 0.0008, 0.001], 0.42, 0, 0, 'plain'); const N = 64, arm = Array.from({ length: 7 }, () => [R() * 6.28, 0.15 + R() * 0.5, 5 + R() * 14]), r = Array.from({ length: N }, (_, i) => { const a = (i / N) * 6.283; return 0.42 + 0.05 * Math.sin(a * 3 + 1) + 0.04 * Math.sin(a * 5) + arm.reduce((s, [b, h, k]) => s + h * Math.exp(k * (Math.cos(a - b) - 1)), 0); }), at = (i, k = 1) => { const a = (i / N) * Math.PI * 2; return [Math.cos(a) * r[i % N] * k, 0, Math.sin(a) * r[i % N] * k]; }; for (let i = 0; i < N; i += 2) g.quad(at(i + 2), at(i + 1), at(i), [0, 0, 0]); for (let k = 0; k < 9; k++) { const a = R() * 6.28, d = 0.75 + R() * 0.7, s = 0.03 + R() * 0.07, x = Math.cos(a) * d, z = Math.sin(a) * d; g.quad([x - s, 0, z + s * 0.7], [x + s, 0, z + s], [x + s * 0.8, 0, z - s], [x - s, 0, z - s * 0.8]); } return g.geo(); }
// what is left of somebody: pieces in the colour of the clothes, red where they came apart
const PIECES = [[0.055, 0.34], [0.05, 0.28], [0.075, 0.40], [0.065, 0.36], [0.13, 0.26], [0.12, 0.2], [0.05, 0.1], [0.06, 0.08]];
export class Gore {
  constructor(G) { this.G = G; this.i = 0; this.bits = []; this.mesh = null; }
  get on() { return this.G.set.gore !== false; }
  // from how close a shotgun does it, and how fast a car has to be: 49 km/h
  bursts(how, far, v) { return this.on && (how === 'blast' || (how === 'pellets' && far < 11) || (how === 'car' && v > FAST)); }
  stain(p, n, s) {
    if (!this.mesh) { this.mesh = this.G.world.add(new T.InstancedMesh(splat(), WM, MAX), { cast: false }); this.mesh.frustumCulled = false; this.mesh.count = 0; } const i = this.i++ % MAX; _q.setFromUnitVectors(Z, _n.set(n.x, n.y, n.z)).multiply(_q2.setFromAxisAngle(Z, R() * 6.28)); _m.compose(_p.set(p.x + n.x * 0.011, p.y + n.y * (0.011 + (i % 9) * 0.0009), p.z + n.z * 0.011), _q, _s.set(s * (0.8 + R() * 0.4), 1, s * (0.8 + R() * 0.4))); this.mesh.setMatrixAt(i, _m); this.mesh.count = Math.min(MAX, this.i); this.mesh.instanceMatrix.needsUpdate = true;
  }
  drops(p, d, n, sp, wide) { const F = this.G.fx, f = F.floorAt(p.x, p.y, p.z); for (let i = F.num(n); i > 0; i--) { const v = sp * (0.25 + R()); F.parts.put(K.drop, p.x + S() * 0.2, p.y + S() * 0.3, p.z + S() * 0.2, d.x * v + S() * wide, d.y * v + R() * wide * 0.45, d.z * v + S() * wide, 1.1 + R() * 0.7, 0.010 + R() * 0.018, 0.008, 0.5, 9.8, RED, 0.95, 0.1, 0, f); } }
  // an ordinary bullet: a short puff and a few drops out of the back
  graze(p, d) { if (!this.on) return false; const F = this.G.fx; F.puff(p.x, p.y, p.z, d.x * 1.1, 0.2, d.z * 1.1, 0.55, 0.10, 0.5, RED, 0.85, { g: 0.6 }); this.drops(p, d, 14, 3.4, 2.2); if (R() < 0.35) this.splash(p, d, 1, 3.2, 0.22); return true; }
  // blood on what stands behind, and under the feet
  splash(p, d, n, far, s) { const G = this.G; for (let i = 0; i < n; i++) { const q = _v.set(d.x + S() * 0.9, d.y + S() * 0.7 - 0.12, d.z + S() * 0.9).normalize(), h = G.phys.ray(p, q, far, { pass: (b) => b.k === 'rail' || b.k === 'car' || b.k === 'glass' || b.k === 'lift' }); if (h) this.stain(h.p, h.n, s * (0.6 + R() * 0.8)); } }
  explode(f, d, v = 9) {
    const G = this.G, F = G.fx, h = f.h, w = h.rig.wp, c = new V(w[0].x, w[0].y + 0.25, w[0].z), l = Math.hypot(d.x, d.z) || 1, dir = { x: (d.x / l) * 0.9, y: 0.25, z: (d.z / l) * 0.9 }; f.gone = true; f.fling = null; h.show(false);
    for (let i = F.num(36); i > 0; i--) { const a = R() * 6.28, q = 0.8 + R() * 4.6; F.puff(c.x + S() * 0.5, c.y + S() * 0.9, c.z + S() * 0.5, Math.cos(a) * q + dir.x * v * 0.28, S() * 2.4 + 0.5, Math.sin(a) * q + dir.z * v * 0.28, 0.7 + R() * 0.9, 0.3, 1.1 + R() * 1.2, i % 3 ? RED : DARK, 0.75, { drag: 3.2, g: 0.5 }); } this.drops(c, dir, 150, v * 0.8, 9);
    for (let i = F.num(16); i > 0; i--) F.chip(c.x + S() * 0.3, c.y + S() * 0.7, c.z + S() * 0.3, dir.x * v * 0.5 + S() * 6, 1 + R() * 5, dir.z * v * 0.5 + S() * 6, 0.02 + R() * 0.04, 7, DARK, F.floorAt(c.x, c.y, c.z));
    const g0 = G.phys.ray(c, { x: 0, y: -1, z: 0 }, 4); if (g0) this.stain(g0.p, g0.n, 1.15); this.splash(c, dir, 7, 6, 0.55); this.splash(c, { x: 0, y: -0.9, z: 0 }, 5, 4, 0.4);
    const cloth = h.rig.av?.tint || [0.05, 0.055, 0.07]; for (const [r, len] of PIECES) { const g = new MB(120); g.mat(cloth.map((q) => q * (0.7 + R() * 0.6)), 0.9, 0, 0, 'plain'); if (r > 0.1) g.bev(-r, -len / 2, -r * 0.7, r, len / 2, r * 0.7, 0.05); else g.tube([0, -len / 2, 0], [0, len / 2, 0], r, r * 0.8, 8, 0); g.mat(DARK, 0.25, 0, 0, 'plain'); for (const s of [-1, 1]) g.tube([0, (s * len) / 2 - s * 0.02, 0], [0, (s * len) / 2 + s * 0.025, 0], r * 0.94, r * 0.55, 8, 1);
      const b = G.smash.add({ g: G.smash.still(g.geo()), h: new V(r, len / 2 + 0.02, r), lump: 0.1 }, c.clone().add(_v.set(S() * 0.3, S() * 0.9, S() * 0.3)), new V(dir.x * v * (0.3 + R() * 0.5) + S() * 5, 2 + R() * 4, dir.z * v * (0.3 + R() * 0.5) + S() * 5)); b.cracked = true; b.rang = true; b.wet = 0; this.bits.push(b); }
    G.audio?.noise?.({ f: 380, f2: 160, q: 0.7, t: 0.34, g: 0.9, p: c }); G.audio?.thud?.(c); G.audio?.noise?.({ f: 1500, f2: 600, q: 0.5, t: 0.16, g: 0.5, p: c }); G.shake = Math.min(1, (G.shake || 0) + 0.18); G.event('burst', f);
  }
  // pieces trail drops while they fly, leave one mark where they come down, and are cleared away after a while
  update(dt) { const G = this.G, all = G.smash.bits; for (let i = this.bits.length; i--; ) { const b = this.bits[i]; if (!all.includes(b)) { this.bits.splice(i, 1); continue; } if (b.age > LIFE) { G.smash.lose(b); this.bits.splice(i, 1); continue; } if (b.age < 1.6 && !b.still && R() < dt * 30) this.drops(b.p, _v.copy(b.v).multiplyScalar(0.1), 1, 1, 0.5); if (!b.wet && b.age > 0.5 && b.v.lengthSq() < 9) { b.wet = 1; const h = G.phys.ray(b.p, { x: 0, y: -1, z: 0 }, 0.5); if (h) this.stain(h.p, h.n, 0.18 + R() * 0.15); } } }
}
const _v = new V();
