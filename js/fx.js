// Dust, smoke, sparks, tracers, broken glass, stone chips, spray, leaves and bullet marks. The particles themselves live on the graphics card (gfx/parts.js); this file decides what is thrown, where and how much.
import * as T from './lib/three.module.min.js';
import { worldI as WM } from './gfx/mats.js';
import { U } from './gfx/core.js';
import { Parts, KIND as K } from './gfx/parts.js';
import { MB } from './gfx/mb.js';
import { clamp, smooth } from './util.js';
const MAXD = 90, V = T.Vector3, R = Math.random, S = () => Math.random() - 0.5, DOWN = { x: 0, y: -1, z: 0 };
// how many for each one that is asked for
const MANY = { phone: 0.7, low: 1, medium: 1.6, high: 2.4, ultra: 3.4 };
const STONE = [0.74, 0.76, 0.79], WATER = [0.92, 0.96, 1], HOT = [1, 0.75, 0.4], LEAF = [[0.22, 0.30, 0.08], [0.34, 0.33, 0.09], [0.42, 0.26, 0.07], [0.16, 0.24, 0.07]];
const NOCAR = { pass: (b) => b.k === 'car' || b.k === 'rail' || b.dead };
const METAL = new Set(['duct', 'ac', 'bridge', 'car', 'lift', 'container', 'jib', 'tank', 'crane', 'pipe', 'solar', 'pad', 'ladder']);
const LIE = 30; // seconds that broken glass stays on the ground
export class Fx {
  constructor(G) {
    this.G = G; this.parts = new Parts(G.scene); this.kt = {}; this.due = {}; G.canvas?.addEventListener?.('webglcontextrestored', () => { this.parts.clear(); this.lost = true; });
    const d = new MB(64); d.mat([0.015, 0.018, 0.02], 0.9); const n = 9, c0 = []; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, r = 0.5 * (0.7 + 0.3 * Math.sin(i * 5.3)); c0.push([Math.cos(a) * r, Math.sin(a) * r, 0]); } for (let i = 1; i < n - 1; i++) d.quad(c0[0], c0[i], c0[i + 1], c0[i + 1]); this.dec = new T.InstancedMesh(d.geo(), WM, MAXD); this.dec.frustumCulled = false; this.dec.count = 0; this.di = 0; G.scene.add(this.dec); this.M = new T.Matrix4(); this.Q = new T.Quaternion(); this.S = new V(); this.P = new V(); this.f = new V();
    // pieces of glass given one by one (car windows)
    this.shards = { length: 0, push: (s) => this.shard(s.x, s.y, s.z, s.vx, s.vy, s.vz, s.s * 1.15, LIE + R() * 4, this.floorAt(s.x, s.y + 0.1, s.z)) };
  }
  // a number of times that may have a fraction: 2.3 is two, and sometimes three
  num(n) { return Math.floor(n * (this.many ?? 1) + R()); }
  // so many a second, spread over the steps
  rate(k, n, dt) { const a = (this.due[k] || 0) + n * (this.many ?? 1) * dt, i = Math.min(40, Math.floor(a)); this.due[k] = Math.min(a - i, 1); return i; }
  // the floor below a spot, looked up once for each half metre and kept for a second. The card uses it only where a roof is above; in the open it knows the streets and roofs by itself
  floorAt(x, y, z) { const G = this.G; if (!G.phys) return 0; if (y + 0.4 > (G.wx?.map?.at(x, z) ?? -3)) return G.wx?.map?.at(x, z) ?? 0; const k = Math.round(x * 2) + ',' + Math.round(y) + ',' + Math.round(z * 2), q = this.kt[k]; if (q && this.parts.t - q.t < 1) return q.y; const h = G.phys.ray({ x, y, z }, DOWN, 40, NOCAR), f = h ? h.p.y + 0.02 : -3 /* indoors the floor and rugs are drawn that much higher */; if ((this.ktn = (this.ktn || 0) + 1) > 400) { this.kt = {}; this.ktn = 0; } this.kt[k] = { t: this.parts.t, y: f }; return f; }
  get wet() { return this.G.wx?.wet || 0; }
  // dry: 1 where dust can rise, near 0 on ground that the rain reaches
  dry(x, y, z) { const w = this.wet; return w < 0.05 || !this.G.wx.open(x, y + 0.2, z) ? 1 : 1 - 0.88 * w; }
  // ---- single kinds
  puff(x, y, z, vx, vy, vz, T, s0, s1, c, a, o = {}) { this.parts.put(o.k ?? K.dust, x, y, z, vx, vy, vz, T, s0, s1, o.drag ?? 2.5, o.g ?? 0, c, a, o.wind ?? 0.35, 0, o.floor ?? this.floorAt(x, y + 0.1, z)); }
  smoke(x, y, z, vx, vy, vz, T, s0, s1, c, a) { this.parts.put(K.smoke, x, y, z, vx, vy, vz, T, s0, s1, 0.9, -0.75, c, a, 0.55, 0, -3); }
  drop(x, y, z, vx, vy, vz, s, T, a = 0.9, floor) { this.parts.put(K.drop, x, y, z, vx, vy, vz, T, s, s * 0.8, 0.35, 9.8, WATER, a, 0.25, 0, floor ?? this.floorAt(x, y + 0.1, z)); }
  shard(x, y, z, vx, vy, vz, s, T, floor) { this.parts.put(K.glass, x, y, z, vx, vy, vz, T, s, s, 0.25, 10.5, [0.62, 0.78, 0.84], 1, 0.05, S() * 22, floor); }
  chip(x, y, z, vx, vy, vz, s, T, c, floor) { this.parts.put(K.chip, x, y, z, vx, vy, vz, T, s, s, 0.2, 10.5, c, 1, 0.02, S() * 34, floor); }
  glit(x, y, z, vx, vy, vz, T, c, a = 0.8, floor) { this.parts.put(K.glitter, x, y, z, vx, vy, vz, T, 0.011 + R() * 0.012, 0.008, 0.9, 8, c, a, 0.15, 0, floor ?? this.floorAt(x, y + 0.1, z)); }
  hot(x, y, z, vx, vy, vz, T, s, c, a, floor) { this.parts.put(K.spark, x, y, z, vx, vy, vz, T, s, s * 0.6, 0.7, 9.8, c, a, 0.1, 0, floor); }
  // ---- the old door for a single particle. ty 0 puff or drop, 1 glow, 2 streak; g weight, len a tracer
  add(p) {
    const { x, y, z, vx, vy, vz, s0, s1, c, a, T, g = 0, drag = 0 } = p, P = this.parts;
    if (p.ty === 0) { if (g > 4) return this.drop(x, y, z, vx, vy, vz, s0, T + 0.5, a); if (drag < 1.6 && vy > 0.5) return this.smoke(x, y, z, vx, vy, vz, T * 1.25, s0 * 1.1, s1 * 1.35, c, Math.min(0.75, a * 1.35)); return this.puff(x, y, z, vx, vy, vz, T * 1.2, s0, s1 * 1.15, c, a * 1.15 * (c[2] > c[0] * 1.05 ? 1 : this.dry(x, y, z)), { drag, wind: drag > 0 ? 0.35 : 0, floor: drag > 0 ? undefined : -99 }); }
    if (p.ty === 1) { if (g > 2) return this.glit(x, y, z, vx, vy, vz, T * 2.2, c, a); const fire = vy > 0.8 && drag > 0; P.put(fire ? K.flame : K.flash, x, y, z, vx, vy, vz, T, s0, s1, drag, 0, c, a, fire ? 0.3 : 0, 0, -99); if (fire && R() < 0.35 * (this.many || 1)) this.embers(p, 1); return; }
    if (p.len) return P.put(K.tracer, x, y, z, vx, vy, vz, T, s0, s1, 0, 0, c, a, 0, 0, -99, p.len);
    this.hot(x, y, z, vx, vy, vz, T * 1.25, Math.min(s0, 0.09), c, a, this.floorAt(x, y + 0.1, z));
  }
  dust(x, y, z, n = 8, s = 1, c = [0.75, 0.77, 0.8]) { const k = this.dry(x, y, z), f = this.floorAt(x, y + 0.3, z); n = Math.min(60, this.num(n * 0.75) + 1); for (let i = 0; i < n; i++) { const a = R() * 6.28, v = (0.4 + R() * 1.6) * s; this.puff(x + Math.cos(a) * 0.1 * s, y + 0.05 + R() * 0.12 * s, z + Math.sin(a) * 0.1 * s, Math.cos(a) * v, R() * 0.8 * s, Math.sin(a) * v, 0.6 + R() * 0.7, 0.14 * s, (0.6 + 0.6 * R()) * s, c, 0.42 * k, { drag: 3.2, floor: f }); } if (k < 0.6) this.wetPuff(x, y, z, n * 0.6, s, f); }
  wetPuff(x, y, z, n, s, f) { for (let i = 0; i < n; i++) { const a = R() * 6.28, v = (0.8 + R() * 2) * s; this.drop(x, y + 0.04, z, Math.cos(a) * v, 0.8 + R() * 1.6 * s, Math.sin(a) * v, 0.008 + R() * 0.008, 0.9, 0.8, f); } }
  // hot colours give real sparks, bluish ones splinters of glass, dull ones crumbs of whatever was hit
  spark(p, n, k = 8, c = HOT, sp = 6) {
    if (!Array.isArray(c)) c = HOT; const f = this.floorAt(p.x + n.x * 0.3, p.y + n.y * 0.3 + 0.05, p.z + n.z * 0.3), m = this.num(k * (k > 16 ? 0.8 : 1)), hot = c[0] > 0.85 && c[0] > c[2] * 1.25, ice = !hot && c[2] >= 0.95;
    for (let i = 0; i < m; i++) { const e = 0.35 + 0.75 * R(), vx = (n.x * R() + S()) * sp, vy = (n.y * R() + (R() - 0.3) * 0.8) * sp, vz = (n.z * R() + S()) * sp, x = p.x + n.x * 0.02, y = p.y + n.y * 0.02, z = p.z + n.z * 0.02; if (hot) this.hot(x, y, z, vx, vy, vz, 0.18 + R() * R() * 1.1, 0.007 + 0.006 * R(), c, e, f); else if (ice) this.glit(x, y, z, vx, vy, vz, 0.4 + R() * 0.8, c, 0.8, f); else this.chip(x, y, z, vx * 0.75, vy * 0.75, vz * 0.75, 0.011 + 0.036 * R() * R(), 1.4 + R() * 2.4, [c[0] * 0.55, c[1] * 0.55, c[2] * 0.55], f); }
  }
  // Dharavi: incense at the temples, kitchens and kilns. Only what is close is worth a particle
  fumes(p, dt, w) {
    const C = this.G.city; if ((this.fumeT = (this.fumeT || 0) - dt) < 0) { this.fumeT = 0.5; const d = (q) => Math.hypot(q[0] - p.x, q[2] - p.z); this.close = [...(C.fumes || []), ...C.dh.flatMap((b) => (b.full && b.air) || [])].filter((q) => d(q) < 60).sort((a, b) => d(a) - d(b)).slice(0, 14); }
    for (const [i, [x, y, z, k]] of (this.close || []).entries()) { const [n, T, a, s0, s1, up, c] = { incense: [7, 3.2, 0.2, 0.02, 0.34, 0.5, [0.80, 0.84, 0.92]], kitchen: [4, 4.5, 0.13, 0.12, 1.5, 0.8, [0.72, 0.72, 0.74]], kiln: [6, 5.5, 0.24, 0.35, 2.6, 1.2, [0.42, 0.40, 0.40]], lamp: [0] }[k]; for (let j = this.rate('fu' + i, n, dt); j > 0; j--) this.smoke(x + S() * s0, y, z + S() * s0, w.x * 0.25 + S() * 0.06, up * (0.8 + 0.4 * R()), w.z * 0.25 + S() * 0.06, T * (0.7 + 0.6 * R()), s0, s1, c, a); if (k === 'kiln') this.embers({ x, y, z }, this.rate('fe' + i, 4, dt)); }
  }
  embers(p, n) { for (let i = 0; i < n; i++) this.parts.put(K.ember, p.x + S() * 0.3, p.y, p.z + S() * 0.3, S() * 0.8, 0.8 + R() * 1.6, S() * 0.8, 0.9 + R() * 1.5, 0.010, 0.006, 1.1, -0.6, HOT, 0.8, 0.5, 0, -3); }
  flash(p, s = 0.5, c = [1, 0.78, 0.45]) { this.parts.put(K.flash, p.x, p.y, p.z, 0, 0, 0, 0.05, s, s * 1.3, 0, 0, c, 1, 0, 0, -99); this.G.light?.(p, c, 9, 0.07, 22); }
  tracer(a, b, c = [1, 0.72, 0.36]) { const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); if (d < 3) return; const u = 170 / d; this.parts.put(K.tracer, a.x, a.y, a.z, (b.x - a.x) * u, (b.y - a.y) * u, (b.z - a.z) * u, Math.max(0.02, (d - 4) / 170), 0.02, 0.02, 0, 0, c, 0.7, 0, 0, -99, 4); }
  // where a rocket met something too solid to break: one big bite with smaller ones round it, and rubble
  crater(p, n, s) { const f = Math.abs(n.y) > 0.6, w = (r, a) => (f ? { x: p.x + Math.cos(a) * r, y: p.y, z: p.z + Math.sin(a) * r } : { x: p.x + n.z * Math.cos(a) * r, y: p.y + Math.sin(a) * r, z: p.z - n.x * Math.cos(a) * r }); this.mark(p, n, s); for (let i = 0; i < 6; i++) this.mark(w(s * (0.35 + R() * 0.4), i + R()), n, s * (0.25 + R() * 0.3)); this.spark(p, n, 24, [0.5, 0.5, 0.5], 7); }
  mark(p, n, s = 0.09) { const i = this.di++ % MAXD; this.Q.setFromUnitVectors(new V(0, 0, 1), new V(n.x, n.y, n.z)); this.M.compose(this.P.set(p.x + n.x * 0.012, p.y + n.y * 0.012, p.z + n.z * 0.012), this.Q, this.S.set(s, s, s)); this.dec.setMatrixAt(i, this.M); this.dec.count = Math.min(MAXD, this.di); this.dec.instanceMatrix.needsUpdate = true; }
  // a bullet meets metal, pulp (wood, cloth) or stone. d: the way it flew
  hit(k, p, n, d) {
    const b = 2 * (d.x * n.x + d.y * n.y + d.z * n.z), o = { x: d.x - n.x * b, y: d.y - n.y * b, z: d.z - n.z * b }, x = p.x + n.x * 0.03, y = p.y + n.y * 0.03, z = p.z + n.z * 0.03;
    if (k === 'metal') { this.spark(p, { x: n.x * 0.5 + o.x * 0.7, y: n.y * 0.5 + o.y * 0.7 + 0.1, z: n.z * 0.5 + o.z * 0.7 }, 13, [1, 0.8, 0.45], 7); this.flash(p, 0.09, [1, 0.8, 0.5]); this.puff(x, y, z, n.x * 0.8, 0.3, n.z * 0.8, 0.5, 0.03, 0.22, [0.6, 0.62, 0.65], 0.14, { drag: 3 }); return; }
    const pulp = k === 'pulp', c = pulp ? [0.55, 0.42, 0.28] : [0.62, 0.64, 0.68], dust = pulp ? [0.62, 0.52, 0.42] : STONE, f = this.floorAt(p.x + n.x * 0.4, p.y + 0.05, p.z + n.z * 0.4), w = this.dry(x, y, z), m = this.num(pulp ? 1.4 : 2.4) + 1; this.spark(p, n, pulp ? 9 : 11, c, pulp ? 3.4 : 4.4);
    // powder in a narrow jet out of the hole, then a slow cloud that sinks
    for (let j = 0; j < m; j++) { const u = j / m, v = (0.8 + 3.8 * u) * (pulp ? 0.5 : 1); this.puff(x, y, z, n.x * v + S() * 0.9 + o.x * 0.4, n.y * v + 0.25 + S() * 0.8, n.z * v + S() * 0.9 + o.z * 0.4, 0.55 + 0.9 * R(), 0.035 + 0.03 * u, (0.36 + 0.6 * R()) * (pulp ? 0.6 : 1), dust, (0.62 - 0.26 * u) * (0.45 + 0.55 * w), { drag: 4.2, g: 0.25, wind: 0.25, floor: f }); }
  }
  // a pane comes down: long splinters from the hole, small ones among them, and glitter in the air
  shatter(r, dir) {
    const w = r.b - r.a, h = r.y1 - r.y0, A = w * h, dx = dir ? dir.x : 0, dz = dir ? dir.z : 0, at = (o, u) => (r.ax ? [r.n + o, u] : [u, r.n + o]), q = { x: r.ax ? r.n : (r.a + r.b) / 2, y: (r.y0 + r.y1) / 2, z: r.ax ? (r.a + r.b) / 2 : r.n }, L = Math.hypot(dx, dz) || 1, f = this.floorAt(q.x + (dx / L) * 1.2, q.y, q.z + (dz / L) * 1.2), sides = [-1, 1].map((e) => (r.ax ? this.floorAt(q.x + e * 0.8, q.y, q.z) : this.floorAt(q.x, q.y, q.z + e * 0.8))) /* the floor on either side of the pane */, n = Math.min(1500, this.num(A * 30)), m = Math.min(420, this.num(A * 10));
    for (let i = 0; i < n; i++) { const [x, z] = at(0, r.a + R() * w), y = r.y0 + R() * h, k = 0.25 + R() * 0.7, b = Math.pow(R(), 2.6), s = 0.022 + b * 0.34; const vx = dx * k + S() * 2.4, vz = dz * k + S() * 2.4; this.shard(x, y, z, vx, (R() - 0.25) * 2.4, vz, s, LIE + R() * 4, sides[(r.ax ? vx : vz) > 0 ? 1 : 0]); }
    for (let i = 0; i < m; i++) { const [x, z] = at(0, r.a + R() * w), k = 0.4 + R() * 0.8; this.glit(x, r.y0 + R() * h, z, dx * k + S() * 3.4, R() * 2.2, dz * k + S() * 3.4, 0.5 + R() * 1.3, [0.75, 0.92, 1], 0.9, f); }
    for (let i = this.num(3) + 2; i > 0; i--) { const [x, z] = at(0, r.a + R() * w); this.puff(x, r.y0 + R() * h, z, dx * 0.4 + S(), R() * 0.4, dz * 0.4 + S(), 0.6 + R() * 0.5, 0.2, 1, [0.82, 0.88, 0.92], 0.13, { floor: f }); }
    this.G.audio?.glass(q, w * h, 'pane');
  }
  // dust pushed out to all sides along the ground where somebody lands or rolls; water when it is wet
  ring(x, y, z, s = 1, vx = 0, vz = 0) {
    const f = this.floorAt(x, y + 0.4, z), k = this.dry(x, y, z), n = this.num(6 + 5 * s) + 3; for (let i = 0; i < n; i++) { const a = ((i + R()) / n) * 6.283, c = Math.cos(a), d = Math.sin(a), v = (1.6 + 1.5 * R()) * (0.6 + 0.5 * s); this.puff(x + c * 0.22, y + 0.06, z + d * 0.22, c * v + vx * 0.2, 0.12 + 0.35 * R() * s, d * v + vz * 0.2, 0.55 + 0.6 * R(), 0.10, 0.42 + 0.34 * s * R() + 0.12 * s, STONE, (0.20 + 0.10 * Math.min(s, 1.6)) * k, { drag: 3.4, g: 0.1, wind: 0.2, floor: f }); }
    if (k < 0.6) { for (let i = this.num(16 * s); i > 0; i--) { const a = R() * 6.283, v = (1 + 2.2 * R()) * (0.6 + 0.4 * s); this.drop(x + Math.cos(a) * 0.15, y + 0.04, z + Math.sin(a) * 0.15, Math.cos(a) * v + vx * 0.2, 0.9 + 1.9 * R() * Math.min(s, 1.6), Math.sin(a) * v + vz * 0.2, 0.007 + 0.010 * R(), 1, 0.85, f); } }
    else if (s > 0.8) for (let i = this.num(3 * s); i > 0; i--) { const a = R() * 6.283, v = 1 + 2 * R(); this.chip(x, y + 0.03, z, Math.cos(a) * v, 0.8 + R(), Math.sin(a) * v, 0.006 + 0.012 * R(), 1.4, [0.4, 0.41, 0.43], f); }
  }
  // what the game reports (main.js, event)
  on(n, d) {
    const P = this.G.player, p = P.p; if (!this.parts.data) return;
    if (n === 'land') { if (d.fall > 1.1) this.ring(p.x, p.y, p.z, clamp(0.35 + d.fall * 0.11, 0.35, 2.2), P.v.x, P.v.z); } else if (n === 'roll') this.ring(p.x, p.y, p.z, 0.9, P.v.x * 2, P.v.z * 2); else if (n === 'pad') this.ring(p.x, p.y, p.z, 1.5); else if (n === 'slide') this.ring(p.x, p.y, p.z, 0.5, P.v.x * 2, P.v.z * 2);
    else if (n === 'step') { const sp = Math.hypot(P.v.x, P.v.z); if (sp < 4.5 || this.G.indoor) return; const k = this.dry(p.x, p.y, p.z), b = 0.15 / sp, x = p.x - P.v.x * b, z = p.z - P.v.z * b, f = p.y; if (k < 0.6) { for (let i = this.num(3 * smooth(4, 8, sp)); i > 0; i--) this.drop(x, p.y + 0.03, z, P.v.x * 0.35 + S() * 2.2, 0.7 + R() * 1.3, P.v.z * 0.35 + S() * 2.2, 0.006 + 0.007 * R(), 0.9, 0.8, f); } else for (let i = this.num(0.8); i > 0; i--) this.puff(x + S() * 0.1, p.y + 0.05, z + S() * 0.1, P.v.x * 0.15 + S() * 0.5, 0.15 + 0.25 * R(), P.v.z * 0.15 + S() * 0.5, 0.45 + 0.35 * R(), 0.05, 0.28 + 0.2 * R(), STONE, 0.15, { drag: 3, floor: f }); }
  }
  // ---- what goes on by itself: scrapes, jets, wheels, dust in the sun, leaves in the wind
  wheel(c, dt, mine) {
    const wet = this.wet, dead = c.dead, sn = Math.sin(c.a), cs = Math.cos(c.a), vx = c.vx || (c.v ? sn * c.v : 0), vz = c.vz || (c.v ? cs * c.v : 0), v = Math.hypot(vx, vz); if (dead || v < 3 && !(c.spun > 0.5) || (c.y || 0) > 0.6 || c.air) return; const w = c.bike ? 0 : (c.t?.w || 1.8) * 0.42, l = (c.hl || 2.2) * 0.66, slip = mine ? Math.max(c.slip || 0, 0) : 0;
    const smoke = mine ? clamp((slip - 0.14) * 3.2) * smooth(2, 7, v) * (1 - 0.8 * wet) : 0, spray = wet > 0.2 && this.G.wx.open(c.x, (c.y || 0) + 1.8, c.z) ? wet * smooth(4, 15, v) : 0; if (smoke < 0.03 && spray < 0.03) return; const y = (c.y || 0) + 0.06, id = mine ? 'm' : 'w', far = mine ? 1 : 0.6;
    for (let i = this.rate(id + 's', smoke * 42, dt); i > 0; i--) { const s = (i & 1 ? 1 : -1) * w, x = c.x - sn * l + cs * s, z = c.z - cs * l - sn * s; this.puff(x + S() * 0.2, y + 0.05, z + S() * 0.2, vx * 0.22 + S() * 0.9, 0.35 + 0.5 * R(), vz * 0.22 + S() * 0.9, 1.0 + 0.9 * R(), 0.22, 1.5 + R(), [0.80, 0.81, 0.83], 0.13 + 0.17 * smoke, { drag: 1.9, g: -0.12, wind: 0.5, floor: 0 }); }
    for (let i = this.rate(id + 'p', spray * 60 * far, dt); i > 0; i--) { const s = (R() < 0.5 ? 1 : -1) * w, b = R() < 0.7 ? -l : l * 0.9, x = c.x + sn * b + cs * s, z = c.z + cs * b - sn * s; this.parts.put(K.spray, x, y + 0.08, z, vx * 0.45 + S() * 1.4 + cs * Math.sign(s) * 0.8, 0.9 + 0.09 * v * R(), vz * 0.45 + S() * 1.4 - sn * Math.sign(s) * 0.8, 0.45 + 0.5 * R(), 0.16, 0.7 + 0.045 * v, 2.3, 1.6, WATER, 0.10 + 0.13 * spray, 0.4, 0, 0); }
    for (let i = this.rate(id + 'd', spray * 140 * far, dt); i > 0; i--) { const s = (R() < 0.5 ? 1 : -1) * w, b = R() < 0.7 ? -l : l * 0.9, x = c.x + sn * b + cs * s, z = c.z + cs * b - sn * s; this.drop(x, y, z, vx * (0.2 + 0.4 * R()) + S() * 2.4 + cs * Math.sign(s) * 1.6 * R(), 0.8 + (1 + 0.12 * v) * R(), vz * (0.2 + 0.4 * R()) + S() * 2.4 - sn * Math.sign(s) * 1.6 * R(), 0.008 + 0.010 * R(), 1.1, 0.7, 0); }
  }
  around(dt) {
    const G = this.G, P = G.player, p = P.p, v = P.v, sp = Math.hypot(v.x, v.z), wx = G.wx; if (!wx) return;
    if (P.state === 'slide' && sp > 2.5) { const k = this.dry(p.x, p.y, p.z), n = this.rate('sl', 22, dt), f = p.y; for (let i = 0; i < n; i++) { const x = p.x + S() * 0.4, z = p.z + S() * 0.4; if (k < 0.6) { this.drop(x, p.y + 0.04, z, v.x * 0.5 + S() * 3, 0.6 + 1.7 * R(), v.z * 0.5 + S() * 3, 0.008 + 0.008 * R(), 1, 0.85, f); if (i & 1) this.parts.put(K.spray, x, p.y + 0.08, z, v.x * 0.4 + S(), 0.5, v.z * 0.4 + S(), 0.5, 0.1, 0.7, 3, 0.5, WATER, 0.14, 0.2, 0, f); } else this.puff(x, p.y + 0.06, z, v.x * 0.3 + S() * 0.8, 0.25 + 0.3 * R(), v.z * 0.3 + S() * 0.8, 0.6 + 0.5 * R(), 0.08, 0.55 + 0.3 * R(), STONE, 0.17, { drag: 2.8, floor: f }); }
      if (METAL.has(P.ground?.k)) for (let i = this.rate('sm', 40, dt); i > 0; i--) this.hot(p.x + S() * 0.3, p.y + 0.03, p.z + S() * 0.3, v.x * 0.6 + S() * 2.4, 0.4 + 1.8 * R(), v.z * 0.6 + S() * 2.4, 0.2 + 0.4 * R(), 0.007, HOT, 0.9, f); }
    if (P.state === 'suit' && sp > 12 && (G.alt ?? 9) < 1.3) { const f = p.y - (G.alt || 0); for (let i = this.rate('ws', 90, dt); i > 0; i--) this.hot(p.x + S() * 1.2, f + 0.04, p.z + S() * 1.2, v.x * 0.6 + S() * 4, 0.6 + 2.4 * R(), v.z * 0.6 + S() * 4, 0.25 + 0.5 * R(), 0.008, HOT, 1, f); for (let i = this.rate('wd', 14, dt); i > 0; i--) this.puff(p.x + S(), f + 0.1, p.z + S(), v.x * 0.2 + S(), 0.5, v.z * 0.2 + S(), 0.8, 0.15, 1.2, STONE, 0.2 * this.dry(p.x, f, p.z), { floor: f }); }
    if (P.jet > 0.05 && !P.dead) { const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), j = P.jet; for (let i = this.rate('jf', 70 * j, dt); i > 0; i--) { const s = i & 1 ? 0.2 : -0.2, u = R() * dt, x = p.x - fx * 0.28 - fz * s - v.x * u, y = p.y + 0.85 - v.y * u, z = p.z - fz * 0.28 + fx * s - v.z * u; this.parts.put(K.flame, x, y, z, v.x + S() * 0.8, v.y - 9 - 3 * R(), v.z + S() * 0.8, 0.09 + 0.07 * R(), 0.10, 0.05, 0, 0, [0.62, 0.80, 1.35], 0.34, 0, 0, -99); }
      for (let i = this.rate('js', 26 * j, dt); i > 0; i--) { const s = i & 1 ? 0.2 : -0.2; this.puff(p.x - fx * 0.3 - fz * s, p.y + 0.2, p.z - fz * 0.3 + fx * s, v.x * 0.6 + S(), v.y * 0.4 - 5, v.z * 0.6 + S(), 0.7 + 0.5 * R(), 0.10, 0.75, [0.84, 0.86, 0.89], 0.13, { drag: 2.4, wind: 0.6, floor: -99 }); } for (let i = this.rate('je', 14 * j, dt); i > 0; i--) this.hot(p.x - fx * 0.28, p.y + 0.8, p.z - fz * 0.28, v.x + S() * 1.6, v.y - 7 * R() - 2, v.z + S() * 1.6, 0.25 + 0.4 * R(), 0.007, HOT, 0.9, -3);
      if ((G.alt ?? 9) < 4.5) { const f = p.y - G.alt, k = 1 - G.alt / 4.5, m = this.dry(p.x, f, p.z); for (let i = this.rate('jg', 34 * j * k, dt); i > 0; i--) { const a = R() * 6.283, q = 3 + 4 * R(); this.puff(p.x + Math.cos(a) * 0.4, f + 0.08, p.z + Math.sin(a) * 0.4, Math.cos(a) * q, 0.3, Math.sin(a) * q, 0.7 + 0.4 * R(), 0.15, 1.1, STONE, 0.16 * m + 0.04, { drag: 2.6, floor: f }); } } }
    // wheels: your own car always, others on wet streets close by
    const D = G.drive; if (D?.car) this.wheel(D.car, dt, true); if (this.wet > 0.2 && G.traffic) { const c = G.view.position; for (const q of G.traffic.cars) { if (q === D?.car || Math.abs(q.x - c.x) > 42 || Math.abs(q.z - c.z) > 42 || c.y > 40) continue; this.wheel(q, dt, false); } }
    // indoors fine dust hangs in the sun. The card shows it only where the sun reaches
    const slum = p.x < -393; if ((G.indoor || (slum && p.y < 9)) && U.uSunC.value.x > 0.5 && U.uSun.value.y > 0.03 && (wx.sun ?? 1) > 0.3) for (let i = this.rate('mo', 14, dt); i > 0; i--) { const a = R() * 6.283, r = 0.8 + 5 * Math.sqrt(R()); this.parts.put(K.mote, p.x + v.x * 1.2 + Math.cos(a) * r, p.y + 0.2 + 2.5 * R(), p.z + v.z * 1.2 + Math.sin(a) * r, 0, 0, 0, 4 + 3 * R(), 0.0035 + 0.003 * R(), 0.004, 2, 0.01, [1, 0.97, 0.9], 0.8, 0.02, 0, p.y); }
    if (slum) this.fumes(p, dt, wx.wind);
    // a few leaves and now and then a sheet of paper, more of them the harder it blows
    const wd = Math.hypot(wx.wind.x, wx.wind.z), gy = wx.map.at(p.x, p.z); if (!G.indoor && wd > 1 && p.y - gy < 14 && gy > -1) for (let i = this.rate('lf', 0.10 + 0.34 * smooth(1.2, 5, wd) + 0.9 * smooth(6, 12, wd), dt); i > 0; i--) { const b = 5 + 9 * R(), e = S() * 18, ux = wx.wind.x / wd, uz = wx.wind.z / wd, x = p.x - ux * b - uz * e, z = p.z - uz * b + ux * e, y0 = wx.map.at(x, z); if (y0 < -1 || Math.abs(y0 - gy) > 4) continue; const paper = R() < 0.14, s = paper ? 0.19 : 0.05 + 0.045 * R(); this.parts.put(paper ? K.paper : K.leaf, x, y0 + 0.05 + (R() < 0.6 ? 0.1 : 3.2 * R()), z, wx.wind.x * 0.7, 0.3, wx.wind.z * 0.7, 7 + 5 * R(), s, s, paper ? 2.6 : 2.1, 1.7, paper ? [0.80, 0.81, 0.82] : LEAF[Math.floor(R() * 4)], 1, paper ? 0.55 : 0.8, S() * 9, y0); }
  }
  // as many particles as this picture level can carry. Gives back the shader that moves them, so that it can be made while loading
  fit() { const X = this.parts, pipe = this.G.pipe; if (X.qn !== pipe.qn) { X.level(this.G.r, pipe.qn, !!pipe.phone?.fmt.ldr); this.many = MANY[pipe.qn] ?? 1; } return X.mStep; }
  // the clock of the particles: it stands still in a pause and slows down with everything else
  update(dt) {
    const G = this.G, X = this.parts, pipe = G.pipe; if (!pipe) return; this.fit(); pipe.parts = X;
    if (X.t - X.t0 > 0.045) X.flow(pipe); X.t += dt; const w = G.wx; X.blow.value.set(w ? w.wind.x * 0.7 : 0, w ? w.wind.z * 0.7 : 0, this.wet, w?.rain || 0); { const P = G.player, on = P && G.mode === 'play' && (P.state === 'ground' || P.state === 'slide' || P.state === 'roll'); if (on) { X.foot.value.set(P.p.x, P.p.y, P.p.z, P.state === 'ground' ? 0.42 : 0.6); X.kick.value.set(P.v.x, P.v.z, 0, 0); } else X.kick.value.set(0, 0, 0, 0); } if (G.mode === 'play') this.around(dt);
  }
}
