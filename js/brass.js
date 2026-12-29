// Things a gun leaves behind: spent cartridges, shells and empty magazines that fall, bounce, roll and lie there.
import * as T from './lib/three.module.min.js';
import { MB } from './gfx/mb.js';
import { worldI as WI } from './gfx/mats.js';
import { lin } from './world.js';
import { magGeo } from './guns.js';
const V = T.Vector3, Q = T.Quaternion, UP = new V(0, 1, 0);
const GOLD = lin([0.93, 0.72, 0.34]), HULL = lin([0.93, 0.44, 0.10]), DARK = [0.012, 0.012, 0.014], GLASS = lin([0.93, 0.97, 1]);
// a spent case stands on its base along y, middle at zero. A little larger than life, or nobody would see it
export function caseGeo() { const g = new MB(200), r = 0.0062, h = 0.0125; g.mat(GOLD, 0.26, 1, 0, 'chrome'); g.tube([0, -h, 0], [0, -h + 0.0022, 0], r * 1.06, r * 1.06, 10).tube([0, -h + 0.0022, 0], [0, -h + 0.004, 0], r * 0.86, r * 0.86, 10, 0).tube([0, -h + 0.004, 0], [0, h, 0], r, r * 0.97, 10, 0); g.mat(DARK, 0.9).tube([0, h - 0.0014, 0], [0, h - 0.001, 0], r * 0.96, r * 0.96, 10); g.mat(lin([0.6, 0.45, 0.25]), 0.35, 1, 0, 'chrome').tube([0, -h - 0.0002, 0], [0, -h, 0], r * 0.4, r * 0.4, 6); return g.geo(); }
export function shellGeo(spent) { const g = new MB(260), r = 0.0106, h = 0.033; g.mat(GOLD, 0.28, 1, 0, 'chrome').tube([0, -h, 0], [0, -h + 0.003, 0], r * 1.12, r * 1.12, 12).tube([0, -h + 0.003, 0], [0, -h + 0.018, 0], r * 1.015, r * 1.015, 12, 0); g.mat(HULL, 0.42, 0, 0, 'gunp').tube([0, -h + 0.018, 0], [0, h, 0], r, r * (spent ? 1.05 : 1), 12, 0); g.mat(spent ? DARK : lin([0.8, 0.35, 0.08]), 0.7).tube([0, h - 0.004, 0], [0, h - (spent ? 0.003 : 0.0005), 0], r * 0.97, r * 0.97, 12); g.mat(lin([0.6, 0.45, 0.25]), 0.35, 1, 0, 'chrome').tube([0, -h - 0.0003, 0], [0, -h, 0], r * 0.36, r * 0.36, 6); return g.geo(); }
// a star of thin cracks around a bullet hole, facing +z, one metre wide
function crackGeo() { const g = new MB(400); g.mat(GLASS, 0.35, 0, 0.35, 'glow'); const bar = (a, r0, r1, w) => { const c = Math.cos(a), s = Math.sin(a), p = (r, k) => [c * r - s * k, s * r + c * k, 0]; g.quad(p(r0, -w), p(r1, -w * 0.25), p(r1, w * 0.25), p(r0, w)); }; const n = 11; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + Math.sin(i * 7.1) * 0.22, l = 0.3 + 0.2 * Math.abs(Math.sin(i * 3.7)); bar(a, 0.012, l * 0.55, 0.0085); bar(a + 0.12 * Math.sin(i * 5), l * 0.5, l, 0.0055); } for (const r of [0.09, 0.2]) for (let i = 0; i < n; i++) { if ((i * 5 + (r > 0.1 ? 1 : 0)) % 3 === 0) continue; const a = (i / n) * 6.283, b = ((i + 1) / n) * 6.283, p = (t, q) => [Math.cos(t) * q, Math.sin(t) * q, 0]; g.quad(p(a, r), p(a, r + 0.008), p(b, r * 1.05 + 0.008), p(b, r * 1.05)); } g.mat([0.02, 0.025, 0.03], 0.9); for (let i = 0; i < 6; i++) { const p = (k) => [Math.cos(k * 1.047) * 0.012, Math.sin(k * 1.047) * 0.012, 0.001]; g.quad([0, 0, 0.001], p(i), p(i + 1), [0, 0, 0.001]); } return g.geo(); }
// r: how far the middle lies above the floor at rest, len: half its length, e: bounce, life in seconds
const KIND = { brass: { r: 0.0064, len: 0.0125, e: 0.42, life: 20 }, shell: { r: 0.0112, len: 0.033, e: 0.34, life: 24 }, pistol: { r: 0.012, len: 0.05, e: 0.2, life: 26, mag: 1 }, smg: { r: 0.012, len: 0.095, e: 0.2, life: 26, mag: 1 } };
const _d = new V(), _q = new Q(), _q2 = new Q(), _a = new V(), _m = new T.Matrix4(), _s = new V(), _p = new V(), ONE = new V(1, 1, 1), DOWN = { x: 0, y: -1, z: 0 };
const SOFT = new Set(['plant', 'chair', 'sofa', 'bed']);
export class Brass {
  constructor(G) { this.G = G; this.sets = {}; const low = !!G.world?.low; const mk = (k, geo, n) => { const m = new T.InstancedMesh(geo, WI, n); m.frustumCulled = false; m.count = n; m.visible = false; _m.makeScale(0, 0, 0); for (let i = 0; i < n; i++) m.setMatrixAt(i, _m); G.scene.add(m); this.sets[k] = { m, n, i: 0, live: 0, a: Array(n).fill(null) }; };
    mk('brass', caseGeo(), low ? 24 : 60); mk('shell', shellGeo(true), low ? 6 : 14); mk('pistol', magGeo('pistol'), low ? 3 : 6); mk('smg', magGeo('smg'), low ? 3 : 6); mk('crack', crackGeo(), low ? 8 : 16); }
  get count() { let n = 0; for (const k in this.sets) n += this.sets[k].live; return n; }
  put(k, o) { const s = this.sets[k], i = s.i++ % s.n; if (!s.a[i]) s.live++; s.a[i] = o; s.m.visible = true; this.draw(s, i, o, 1); return o; }
  draw(s, i, o, k) { _m.compose(o.p, o.q, _s.copy(ONE).multiplyScalar(k * (o.size || 1))); s.m.setMatrixAt(i, _m); s.m.instanceMatrix.needsUpdate = true; }
  drop(k, pos, vel, q, spin) { const o = { p: new V(pos.x, pos.y, pos.z), v: new V(vel.x, vel.y, vel.z), q: new Q(), w: spin || new V((Math.random() - 0.5) * 30, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 30), t: 0, n: 0, st: 0 }; if (q) o.q.copy(q); else o.q.setFromEuler(new T.Euler(Math.random() * 6, Math.random() * 6, 0)); return this.put(k, o); }
  // one empty case or shell leaves the gun
  eject(kind, pos, vel, q) { return this.drop(kind === 'sawed' || kind === 'shell' ? 'shell' : 'brass', pos, vel, q); }
  mag(kind, pos, vel, rounds, q) { void rounds; return this.drop(kind === 'smg' ? 'smg' : 'pistol', pos, vel, q, new V((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 2, 2 + Math.random() * 3)); }
  // cracks around a hole in a window; the caller takes them away when the pane goes
  crack(p, n, size = 0.8) { return this.put('crack', { p: new V(p.x + n.x * 0.012, p.y + n.y * 0.012, p.z + n.z * 0.012), q: new Q().setFromUnitVectors(new V(0, 0, 1), new V(n.x, n.y, n.z)).multiply(new Q().setFromAxisAngle(new V(0, 0, 1), Math.random() * 6)), t: 0, st: 9, size, life: 9 }); }
  update(dt) { if (!this.count) return; for (const k in this.sets) { const s = this.sets[k]; if (!s.live) { s.m.visible = false; continue; } const K = KIND[k]; for (let i = 0; i < s.n; i++) { const o = s.a[i]; if (!o) continue; o.t += dt; const life = o.life ?? K.life;
    if (o.gone || o.t > life) { const f = o.gone ? 0 : 1 - (o.t - life) / 0.35; if (f <= 0) { s.a[i] = null; s.live--; this.draw(s, i, o, 0); } else this.draw(s, i, o, f); continue; }
    if (o.st === 9) continue; if (o.st === 3) { // lying on something that can drive or ride away
      const b = o.on; if (b) { const x = b.x0 + o.ox, y = b.y1 + o.oy, z = b.z0 + o.oz; if (Math.abs(x - o.p.x) + Math.abs(z - o.p.z) > 0.004) { if (b.k === 'car' && Math.hypot(x - o.p.x, z - o.p.z) / Math.max(dt, 1e-3) > 2.5) { o.v.set((x - o.p.x) / dt * 0.7, 0.5, (z - o.p.z) / dt * 0.7); o.on = null; o.st = 0; o.w.set(9, 2, 7); } else { o.p.set(x, y, z); this.draw(s, i, o, 1); } } else if (Math.abs(y - o.p.y) > 0.001) { o.p.y = y; this.draw(s, i, o, 1); } } continue; }
    this.fly(o, K, k, dt); this.draw(s, i, o, 1); } } }
  fly(o, K, k, dt) { const G = this.G;
    if (o.st === 0) { o.v.y -= 9.8 * dt; const sp = o.v.length(), len = sp * dt; const w = o.w.length(); if (w > 0.01) o.q.premultiply(_q.setFromAxisAngle(_a.copy(o.w).divideScalar(w), w * dt)).normalize();
      if (sp > 0.01) { _d.copy(o.v).divideScalar(sp); const h = G.phys.ray(o.p, _d, len + K.r, { pass: (b) => b.k === 'rail' || b.dead }); if (h) { const n = h.n; if (h.t === 0) { o.p.addScaledVector(_d, -0.02); o.p.x += n.x * 0.02; o.p.y += 0.004; o.p.z += n.z * 0.02; }
        else o.p.set(h.p.x + n.x * K.r, h.p.y + n.y * K.r, h.p.z + n.z * K.r); const vn = o.v.x * n.x + o.v.y * n.y + o.v.z * n.z, e = SOFT.has(h.k) ? 0.08 : K.e; if (vn < 0) { o.v.x -= n.x * vn * (1 + e); o.v.y -= n.y * vn * (1 + e); o.v.z -= n.z * vn * (1 + e); const f = n.y > 0.5 ? 0.66 : 0.85; o.v.x *= f; o.v.z *= f; o.w.multiplyScalar(0.62); if (!K.mag) { o.w.x += (Math.random() - 0.5) * 12; o.w.z += (Math.random() - 0.5) * 12; } }
        if (vn < -0.6) { if (o.n++ === 0) { if (K.mag) { G.audio?.magDrop?.(o.p); G.event('magDrop', { k }); } else G.audio?.brass?.(o.p, k); } } if (n.y > 0.5 && Math.abs(vn) < 0.75) this.lie(o, h, K); } else o.p.addScaledVector(o.v, dt); }
      if (o.p.y < -30) o.gone = true; return; }
    // st 1: it falls onto its side and rolls out
    o.s += dt; const roll = Math.hypot(o.v.x, o.v.z), k2 = Math.exp(-(K.mag ? 9 : 3.2) * dt); o.v.x *= k2; o.v.z *= k2; if (!K.mag && roll > 0.02) o.r += (o.v.x * o.sx + o.v.z * o.sz) * dt / K.r; _q2.setFromAxisAngle(UP, o.yaw).multiply(_q.setFromAxisAngle(_a.set(0, 0, 1), Math.PI / 2)); if (!K.mag) _q2.multiply(_q.setFromAxisAngle(UP, o.r)); o.q.slerp(_q2, Math.min(1, dt * 22));
    if (roll > 0.02) { _d.set(o.v.x / roll, 0, o.v.z / roll); const h = G.phys.ray(o.p, _d, roll * dt + K.r, { pass: (b) => b.k === 'rail' }); if (h && h.t > 0) { o.v.x *= h.n.x ? -0.3 : 0.6; o.v.z *= h.n.z ? -0.3 : 0.6; } else { o.p.x += o.v.x * dt; o.p.z += o.v.z * dt; } if ((o.c = (o.c || 0) + dt) > 0.06) { o.c = 0; const g = G.phys.ray({ x: o.p.x, y: o.p.y + 0.02, z: o.p.z }, DOWN, 0.06); if (!g) { o.st = 0; o.w.set(6, 0, 6); return; } } }
    if (o.s > 0.35 && roll < 0.03) { o.q.copy(_q2); o.st = 3; if (o.on) { o.ox = o.p.x - o.on.x0; o.oy = o.p.y - o.on.y1; o.oz = o.p.z - o.on.z0; } } }
  lie(o, h, K) { o.st = 1; o.s = 0; o.r = 0; o.p.y = h.p.y + K.r; o.v.y = 0; if (K.mag) { o.v.x *= 0.5; o.v.z *= 0.5; } o.on = h.ref && (h.k === 'car' || h.k === 'lift') ? h.ref : null; // it can only roll across its own length
    const l = Math.hypot(o.v.x, o.v.z); _a.set(0, 1, 0).applyQuaternion(o.q); o.yaw = l > 0.15 && !K.mag ? Math.atan2(o.v.x, o.v.z) + (Math.random() - 0.5) * 0.7 : Math.atan2(-_a.z, _a.x) + Math.PI; o.sx = Math.sin(o.yaw); o.sz = Math.cos(o.yaw); }
  clear() { for (const k in this.sets) for (const o of this.sets[k].a) if (o) o.gone = true; }
}
void _p;
