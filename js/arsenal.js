// Weapons that lie about the city: floating over roofs and beyond their edges, each under a thin ray to the sky. And what the big ones fire: shells, rockets, guided missiles, and how those go off.
import * as T from './lib/three.module.min.js';
import { beamOf } from './gfx/air.js';
import { world as WM } from './gfx/mats.js';
import { GUNS, FOUND, gunMesh, warhead } from './guns.js';
import { rng, clamp } from './util.js';
const V = T.Vector3, TAKE = 2.3, BACK = 30, SEE = 140; // how near you have to be, seconds until a taken one is back, how far the weapon itself is drawn
const RAY = { ar: [0.25, 0.7, 1], akimbo: [1, 0.25, 0.7], rocket: [1, 0.35, 0.12], mortar: [0.45, 1, 0.3], laser: [1, 0.08, 0.08] }, _d = new V(), _p = new V();
// on top of the little house over the stairs, out in the air a jump away from a roof's edge, or at the end of a crane. The same for everyone
export function spots(C, phys) {
  const L = [], R = rng(4021), free = (x, y, z) => phys.free(x - 0.7, y - 0.7, z - 0.7, x + 0.7, y + 0.7, z + 0.7);
  [...C.blocks, ...(C.extra || [])].forEach((bl, n) => { if (!bl.walled && (n + (n / 9 | 0)) % 3) return; const s = bl.secs.filter((q) => q.core?.roof && !q.above.length && q.y1 > 8 && q.y1 < 95).sort((a, b) => b.y1 - a.y1)[0]; if (!s) return; const mx = (s.x0 + s.x1) / 2, mz = (s.z0 + s.z1) / 2, out = 3.1, edge = [[mx, s.z0 - out], [s.x1 + out, mz], [mx, s.z1 + out], [s.x0 - out, mz]], hut = [s.core.x0 + 1.7, s.y1 + 4, (s.core.z0 + s.core.z1) / 2];
    const A = edge.map(([x, z]) => [x, s.y1 + 1.6, z]).filter((q) => free(...q)), q = L.length % 2 && A.length ? A[Math.floor(R() * A.length)] : free(...hut) ? hut : A[0]; if (q) L.push({ x: q[0], y: q[1], z: q[2], roof: s }); });
  for (const c of C.cranes) { const y = c.h + 2.8; if (free(c.x - 41, y, c.z)) L.push({ x: c.x - 41, y, z: c.z }); }
  L.forEach((s, i) => { s.i = i; s.k = FOUND[i % FOUND.length]; s.off = 0; }); return L;
}
export class Arsenal {
  constructor(G) { this.G = G; this.list = spots(G.city, G.phys); this.fly = []; this.t = 0; const ray = new T.CylinderGeometry(1, 1, 1, 8, 1, true), mats = Object.fromEntries(FOUND.map((k) => [k, beamOf(RAY[k].map((v) => v * 2.4), 0.85)]));
    const put = (m) => { m.frustumCulled = false; G.scene.add(m); return m; }; for (const s of this.list) { s.ray = put(new T.Mesh(ray, mats[s.k])); s.ray.renderOrder = 15; s.ray.scale.set(0.3, 420, 0.3); s.ray.position.set(s.x, s.y + 210, s.z); s.m = gunMesh(s.k); s.m.layers.set(0); s.m.visible = false; put(s.m); }
    this.dot = put(new T.Mesh(ray, mats.laser)); this.dot.renderOrder = 15; this.dot.visible = false; this.shell = warhead(); }
  // ---- picking up
  take(s) { s.off = BACK; s.ray.visible = s.m.visible = false; }
  update(dt) {
    const G = this.G, P = G.player, p = P.p, A = G.arms; this.t += dt;
    for (const s of this.list) { if (s.off > 0) { if ((s.off -= dt) > 0) continue; s.ray.visible = true; } const d = Math.hypot(s.x - p.x, s.y - p.y - 1, s.z - p.z); s.ray.scale.x = s.ray.scale.z = clamp(d * 0.0032, 0.03, 0.6); s.m.visible = d < SEE; if (!s.m.visible) continue; s.m.matrix.makeRotationY(this.t * 1.3).scale(_p.setScalar(2.2)).setPosition(s.x, s.y + Math.sin(this.t * 2 + s.i) * 0.12, s.z); s.m.matrixWorld.copy(s.m.matrix);
      if (d < TAKE && !P.dead && P.state !== 'drive') { this.take(s); G.race.tell('g', '', s.i); A.gain(s.k); G.audio?.ui('ok'); G.hud.toast(GUNS[s.k].name + ', ' + GUNS[s.k].sub, 3); } }
    for (const m of [...this.fly]) this.move(m, dt); this.point(); }
  // the guided one shows where it will go
  point() { const G = this.G, A = G.arms, m = this.dot, q = G.aimPoint, on = A.cur === 'laser' && !A.busy && !A.re && A.sw <= 0 && !!q; m.visible = on; if (!on) return; const a = A.muzzle(); _d.copy(q).sub(a); const l = _d.length() || 1; m.position.copy(a).addScaledVector(_d, 0.5); m.quaternion.setFromUnitVectors(_p.set(0, 1, 0), _d.divideScalar(l)); m.scale.set(0.006, l, 0.006); m.updateMatrixWorld(); }
  // ---- in flight. mine: this player fired it, so this player says where it goes off
  launch(k, p, d, mine = true, id = '') {
    const g = GUNS[k], G = this.G, m = new T.Mesh(this.shell, WM); m.frustumCulled = false; G.scene.add(m); const c = mine ? G.player.v : { x: 0, y: 0, z: 0 }, v = new V(d.x, d.y, d.z).normalize().multiplyScalar(g.boom.v); if (g.boom.g) v.add(_p.set(c.x, 0, c.z)); this.fly.push({ k, g, m, p: new V(p.x, p.y, p.z), v, t: 0, mine, id });
    if (mine) G.race.tell('m', '', [k, ...[p.x, p.y, p.z, v.x, v.y, v.z].map((q) => Math.round(q * 100) / 100)]); }
  drop(m) { this.G.scene.remove(m.m); this.fly.splice(this.fly.indexOf(m), 1); }
  move(m, dt) {
    const G = this.G, b = m.g.boom, F = G.fx; m.t += dt; if (b.g) m.v.y -= b.g * dt; if (b.turn && m.mine && G.arms.cur === m.k && G.aimPoint) { const s = m.v.length(); _d.copy(G.aimPoint).sub(m.p); if (_d.lengthSq() > 4) m.v.addScaledVector(_d.normalize(), s * b.turn * dt).setLength(s); }
    const l = m.v.length() * dt; _d.copy(m.v).normalize(); const h = G.phys.ray(m.p, _d, l, { pass: (q) => q.k === 'rail' }), f = m.t > 0.03 && G.foes.hit(m.p, _d, h ? h.t : l), s = f ? f.t : h ? h.t : l, thin = !f && h && (h.k === 'glass' || h.k === 'partition'); /* panes do not stop it, the wall behind them does */ if (thin && m.mine) { G.breakPane(h.box, { x: _d.x * 8, y: 0, z: _d.z * 8 }); G.player.stats.glass++; } m.p.addScaledVector(_d, thin ? s + 0.12 : f || h ? Math.max(0, s - 0.15) : l);
    m.m.quaternion.setFromUnitVectors(_p.set(0, 0, 1), _d); m.m.position.copy(m.p); if (F.rate('fly' + m.k, b.g ? 25 : 70, dt)) { F.smoke(m.p.x - _d.x * 0.3, m.p.y - _d.y * 0.3, m.p.z - _d.z * 0.3, 0, 0.2, 0, 1.3, 0.1, 0.6, [0.7, 0.7, 0.72], 0.4); if (!b.g) F.flash(m.p, 0.22, [1, 0.6, 0.25]); }
    // someone else's goes on until they say where it went off
    if (f || (h && !thin) || m.t > 9 || m.p.y < -5) { const p = m.p.clone(); /* to the centimetre, as the others hear it: the same walls break for all */ for (const k of 'xyz') p[k] = Math.round(p[k] * 100) / 100; this.drop(m); if (m.mine) { this.blast(p, m.k, true); G.race.tell('b', '', [m.k, p.x, p.y, p.z]); } } }
  // ---- going off. Only the one who fired hurts others; everybody looks after themselves
  blast(p, k, mine, id = '') {
    if (!mine) { const m = this.fly.find((q) => !q.mine && q.id === id && q.k === k); if (m) this.drop(m); }
    const G = this.G, g = GUNS[k], R = g.boom.r, F = G.fx, P = G.player, up = { x: 0, y: 1, z: 0 }, far = (q) => Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z), soft = (d) => clamp(1 - d / R), sees = (q) => G.phys.sees(_p.set(p.x, p.y + 0.3, p.z), q);
    F.flash(p, R * 0.6, [1, 0.7, 0.35]); F.spark(p, up, 40, [1, 0.6, 0.25], 14); F.embers(p, 30); F.dust(p.x, p.y, p.z, 26, R * 0.5, [0.35, 0.33, 0.32]); for (let i = 0; i < 14; i++) { const a = i * 2.4, u = R * 0.09 * (1 + (i % 4)), v = 1.5 + (i % 3) * 1.5; F.add({ x: p.x + Math.cos(a) * u, y: p.y + 0.3 + (i % 5) * R * 0.07, z: p.z + Math.sin(a) * u, vx: Math.cos(a) * v * 1.4, vy: 1.5 + v, vz: Math.sin(a) * v * 1.4, T: 0.35 + (i % 4) * 0.12, s0: R * 0.22, s1: R * 0.5, c: [1, 0.55, 0.2], a: 0.8, ty: 1, drag: 2 }); }
    for (let i = 0; i < 18; i++) { const a = i * 0.63; F.smoke(p.x + Math.cos(a) * R * 0.2, p.y + 0.4, p.z + Math.sin(a) * R * 0.2, Math.cos(a) * 2, 2 + (i % 3), Math.sin(a) * 2, 2.5 + (i % 4) * 0.5, R * 0.22, R * 0.7, [0.13, 0.13, 0.14], 0.95); }
    G.light?.(p, [1, 0.6, 0.28], 14, 0.4, R * 5); G.audio?.boom(p); G.audio?.shot('sawed', p, 1.4); G.peds.scare(p, 60, 'gun'); G.shake = Math.min(1, (G.shake || 0) + clamp(1 - far(P.p) / (R * 6))); G.foes.alarm(p, 80);
    G.smash.blast(p, R); if (!G.holes.blast(p, R)) for (const e of [[0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]]) { const h = G.phys.ray(p, { x: e[0], y: e[1], z: e[2] }, 1.3); if (!h || h.k === 'glass' || h.k === 'partition' || h.k === 'car') continue; F.crater(h.p, h.n, R * 0.36); F.hit('stone', h.p, h.n, { x: e[0], y: e[1], z: e[2] }); break; }
    G.jolt.blow(p, R);
    // windows all round
    const L = G.phys.gather(p.x - R * 0.7, p.y - R * 0.7, p.z - R * 0.7, p.x + R * 0.7, p.y + R * 0.7, p.z + R * 0.7), W = []; for (let i = 0; i < L.n && W.length < 14; i++) { const b = L.a[i]; if (b.k === 'glass' || b.k === 'partition') W.push({ k: b.k, ref: b.ref, s: b.s, b: b.b, f: b.f, x: (b.x0 + b.x1) / 2 - p.x, z: (b.z0 + b.z1) / 2 - p.z }); } for (const b of W) { const l = Math.hypot(b.x, b.z) || 1; G.breakPane(b, { x: (b.x / l) * 6, y: 1, z: (b.z / l) * 6 }); }
    for (const c of [...G.traffic.cars, ...G.traffic.parked]) { const q = { x: c.x, y: (c.y || 0) + 0.7, z: c.z }, e = soft(Math.max(0, far(q) - 1.5)); if (!e || c.dead) continue; const l = Math.hypot(c.x - p.x, c.z - p.z) || 1; G.traffic.wreck.crash(c, { x: p.x, y: q.y, z: p.z }, { x: (c.x - p.x) / l, y: 0, z: (c.z - p.z) / l }, 12 + 40 * e); }
    for (const q of G.peds.list) if (q.near && far(q.h.pos) < R * 0.8) G.peds.struck(q, { x: q.h.pos.x - p.x, y: 0, z: q.h.pos.z - p.z }, 'body');
    // friends in a team are only hurt with friendly fire on, by rockets too; your own always counts
    const eye = new V(P.p.x, P.p.y + 1.1, P.p.z), d = far(eye); if (mine && d < R && sees(eye)) { P.hurt(Math.round(g.boom.dmg * 0.45 * soft(d)), 'blast'); if (P.state === 'ground' || P.state === 'air') { const l = d || 1, u = 9 * soft(d); P.v.x += ((eye.x - p.x) / l) * u; P.v.z += ((eye.z - p.z) / l) * u; } }
    if (!mine) return; let any = null; const hurt = (f, q) => { const e = far(q); if (e > R || !sees(q)) return; const n = g.boom.dmg * (0.25 + 0.75 * soft(e)); G.foes.hurt({ f, n: 'body', t: e }, n, _d.set(q.x - p.x, 1, q.z - p.z).normalize(), 'blast'); any = f; };
    for (const f of [...G.foes.list]) if (!f.dead) hurt(f, f.h ? new V(f.h.pos.x, f.h.pos.y + 1.1, f.h.pos.z) : f.p); if (G.race.hot) for (const f of [...G.race.list]) if (!f.dead && !G.race.safe(f) && (f.bot || !G.race.mates)) hurt(f, new V(f.pos.x, f.pos.y + 1.1, f.pos.z)); if (any) G.hud?.hitmark?.(any.dead ? 'kill' : 'hit'); }
  clear() { for (const m of [...this.fly]) this.drop(m); for (const s of this.list) s.off = Math.min(s.off, 0.01); }
}
