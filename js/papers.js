// Old newspapers that the wind drives through some of the streets: they slide, lift, turn over and settle again. Cars and explosions throw them about, rain glues them to the road
import * as T from './lib/three.module.min.js';
import { MB } from './gfx/mb.js';
import { worldI } from './gfx/mats.js';
import { lineAt, N } from './city.js';
import { hash, clamp } from './util.js';
const R = Math.random, S = () => R() - 0.5, V = T.Vector3, FAR = 42;
function sheet() {
  const g = new MB(600), W = 0.29, H = 0.41, ink = [0.05, 0.05, 0.055], at = (u, v, o) => { const x = (u - 0.5) * W * 2, b = Math.abs(u - 0.5) * 2; return [x * 0.97, 0.05 * b * b + 0.018 * Math.sin(v * 5 + u * 3) + o, (v - 0.5) * H]; }, q = (u0, v0, u1, v1, o, c) => { g.mat(c, 0.92, 0, 0, 'plain'); const n = Math.max(1, Math.round((u1 - u0) * 8)); for (let i = 0; i < n; i++) { const a = u0 + ((u1 - u0) * i) / n, b = u0 + ((u1 - u0) * (i + 1)) / n, p = [at(a, v1, o), at(b, v1, o), at(b, v0, o), at(a, v0, o)]; o < 0 ? g.quad(p[3], p[2], p[1], p[0]) : g.quad(...p); } };
  for (const o of [0.0008, -0.0008]) { for (let j = 0; j < 4; j++) q(0, j / 4, 1, (j + 1) / 4, o, [0.62, 0.60, 0.53]); const e = o * 2; for (const s of [0.03, 0.53]) { q(s, 0.05, s + 0.44, 0.12, e, ink); q(s, 0.16, s + 0.26, 0.42, e, [0.2, 0.2, 0.21]); for (let k = 0; k < 3; k++) for (let j = 0; j < 9; j++) { if (k < 2 && j < 4) continue; q(s + k * 0.15, 0.17 + j * 0.088, s + k * 0.15 + 0.13, 0.17 + j * 0.088 + 0.03, e, [0.26, 0.26, 0.26]); } } } return g.geo();
}
export class Papers {
  constructor(G) { this.G = G; const n = (this.n = G.world.low ? 16 : 44); this.m = new T.InstancedMesh(sheet(), worldI, n); this.m.frustumCulled = false; this.m.instanceMatrix.setUsage(T.DynamicDrawUsage); G.world.add(this.m, { cast: !G.world.low, casc: 0 }); this.l = Array.from({ length: n }, (_, i) => ({ p: new V(0, -50, 0), v: new V(), q: new T.Quaternion().random(), w: new V(), ph: i * 1.7, far: true })); this.one = new V(1, 1, 1); }
  // not in every street: about two in five are the empty, blown out ones
  street(a, i, j) { return hash(i * 3 + a, j * 7, 91) < 0.4; }
  place(o, P) {
    const a = R() < 0.5 ? 0 : 1, c = a ? P.x : P.z, i = Math.round((c - lineAt(0)) / 82), w = this.G.wx?.wind, t = (a ? P.z : P.x) + S() * FAR * 1.5 - clamp((a ? w?.z : w?.x) || 0, -1, 1) * 14 /* from where the wind comes */, j = Math.floor((t - lineAt(0)) / 82); if (i < 0 || i > N || j < 0 || j >= N || !this.street(a, i, j)) return; const u = lineAt(i) + S() * 14; const x = a ? u : t, z = a ? t : u; if (Math.hypot(x - P.x, z - P.z) < 26 && P.y < 6 && this.G.inView?.(x, 0.3, z)) return; if (!this.G.phys.free(x - 0.2, 0.3, z - 0.2, x + 0.2, 0.8, z + 0.2)) return; o.p.set(x, 0.17, z); o.v.set(0, 0, 0); o.far = false;
  }
  burst(at, vx, vz) { let k = 0; for (const o of this.l) { if (k > 9) break; if (!o.far && o.p.distanceTo(at) < 25) continue; o.p.set(at.x + S(), at.y + 0.4 + R(), at.z + S()); o.v.set(vx * 0.5 * R() + S() * 5, 2 + R() * 5, vz * 0.5 * R() + S() * 5); o.far = false; k++; } }
  update(dt) {
    const G = this.G, P = G.player.p, W = G.wx?.wind, wx = W?.x || 1, wz = W?.z || 0, wet = G.wx?.wet || 0, t = G.time, dq = (this.dq ||= new T.Quaternion()), M = (this.M ||= new T.Matrix4()), cars = G.drive?.car ? [G.drive.car, ...G.traffic.cars] : G.traffic.cars; let i = 0, d;
    for (const o of this.l) { d = Math.hypot(o.p.x - P.x, o.p.z - P.z); if (o.far || d > FAR) { o.far = true; o.p.y = -50; if (R() < 0.12) this.place(o, P); } else {
      const floor = o.p.y < 1 ? (G.fx?.floorAt?.(o.p.x, o.p.y + 0.3, o.p.z) ?? 0) + 0.02 : -9, low = o.p.y < floor + 0.03, gust = Math.max(0, Math.sin(t * 0.7 + o.p.x * 0.05 + o.p.z * 0.04) + 0.35 * Math.sin(t * 2.3 + o.ph)), dry = 1 - clamp(wet * 1.2), k = (low ? 1.1 : 1.9) * dry, l = Math.hypot(wx, wz) || 1, sp = (1.5 + 4.2 * gust) * clamp(0.5 + l * 0.35, 0.5, 1.8);
      o.v.x += ((wx / l) * sp + 1.3 * Math.sin(t * 1.9 + o.ph * 3) - o.v.x) * k * dt; o.v.z += ((wz / l) * sp + 1.3 * Math.cos(t * 1.6 + o.ph * 5) - o.v.z) * k * dt; if (low && gust < 0.35) { o.v.x *= 1 - 2.5 * dt; o.v.z *= 1 - 2.5 * dt; }
      o.v.y += (low ? (gust > 0.75 && R() < dt * 2.2 * dry ? 46 : 0) : -1.6 - o.v.y * 1.4 + 2.3 * Math.sin(t * 1.3 + o.ph * 2) * (o.p.y < 5 ? dry : 0)) * (low && gust > 0.75 ? 1 / 60 / Math.max(dt, 1e-3) : 1) * dt;
      for (const c of cars) { const q = Math.abs(c.v || 0); if (q > 4 && Math.abs(c.x - o.p.x) < 3 && Math.abs(c.z - o.p.z) < 3 && o.p.y < 2.5) { const s = Math.sin(c.a) * c.v, e = Math.cos(c.a) * c.v; o.v.x += (s * 0.35 + S() * q - o.v.x) * 6 * dt; o.v.z += (e * 0.35 + S() * q - o.v.z) * 6 * dt; o.v.y += q * 0.5 * dt * dry * 3; } }
      const x = o.p.x + o.v.x * dt, z = o.p.z + o.v.z * dt; if ((i + (this.f = (this.f || 0) + 1)) % 3 === 0 && !G.phys.free(x - 0.12, o.p.y + 0.12, z - 0.12, x + 0.12, o.p.y + 0.3, z + 0.12, (b) => b.k === 'road' || b.k === 'walk')) { o.v.x *= -0.3; o.v.z *= -0.3; o.p.y += 0.02; if ((o.hit = (o.hit || 0) + 1) > 25) { o.hit = 0; o.far = true; } } else { o.p.x = x; o.p.z = z; } o.p.y += o.v.y * dt; if (o.p.y < floor) { o.p.y = floor; o.v.y = Math.max(0, o.v.y * -0.1); }
      const v = Math.hypot(o.v.x, o.v.z); if (o.p.y > floor + 0.06) { const w = 1.2 + v * 0.9; o.w.set(o.v.z / (v + 0.1) + 0.4 * Math.sin(t * 3 + o.ph), 0.5 * Math.sin(t + o.ph), -o.v.x / (v + 0.1)).multiplyScalar(w * dt * 0.5); dq.set(o.w.x, o.w.y, o.w.z, 1).normalize(); o.q.premultiply(dq).normalize(); } else { /* flat on the ground, one edge lifting */ const up = this.up.set(0, 1, 0).applyQuaternion(o.q), s = up.y < 0 ? -1 : 1; dq.setFromUnitVectors(up, this.to.set(0.10 * Math.sin(t * 7 + o.ph) * clamp(v / 3) * dry, s, 0).normalize()); o.q.premultiply(this.id.identity().slerp(dq, Math.min(1, 9 * dt))); } }
      this.m.setMatrixAt(i++, M.compose(o.p, o.q, this.one)); }
    this.m.instanceMatrix.needsUpdate = true;
  }
  up = new V(); to = new V(); id = new T.Quaternion();
}
