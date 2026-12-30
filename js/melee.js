// Fighting with bare hands. Fire punches, and the third in a row lands hard. Aim holds up your guard: raised just before a fist arrives it is a parry, and whoever swung stands open.
// The dive key steps aside while someone is close. A parry or a step at the right moment slows time down. Nobody starts with a weapon: what the others carry is yours once they are down or open.
import * as T from './lib/three.module.min.js';
import { GUNS } from './guns.js';
import { clamp, wrap } from './util.js';
import { tune } from './tune.js';
const V = T.Vector3, R = Math.random, HITS = 0.42, SWING = 0.95, flat = new T.Quaternion().setFromEuler(new T.Euler(0, 0, Math.PI / 2));
// what the Dev studio can change
export const FIST = { punch: 30, third: 52, cool: 0.42, parry: 0.3, evade: 0.4, step: 6.4, slowT: 1.7, slow: 0.22, hit: 12, kick: 17, stun: 2, wait: 0.6 };
tune('Fists', 'fist', FIST, [['punch', 'Your punch, damage', 1, 200, 1, ''], ['third', 'Third punch in a row, damage', 1, 200, 1, ''], ['cool', 'Time between your punches', 0.1, 2, 0.02, 's'], ['parry', 'Parry, how early the guard may go up', 0.05, 1, 0.01, 's'], ['stun', 'Parry, how long they stand open', 0.3, 6, 0.1, 's'], ['evade', 'Stepping aside, how long you are safe', 0.1, 1.5, 0.05, 's'], ['step', 'Stepping aside, speed', 2, 15, 0.1, 'm/s'], ['slowT', 'Slow motion, how long', 0.4, 6, 0.1, 's'], ['slow', 'Slow motion, speed of the world', 0.05, 1, 0.01, 'x'], ['hit', 'Their punch, damage', 0, 100, 1, ''], ['kick', 'Their kick, damage', 0, 100, 1, ''], ['wait', 'Their pause between punches', 0.1, 4, 0.1, 's']]);
export class Melee {
  constructor(G) { this.G = G; this.since = 9; this.up = false; this.evade = 0; this.cd = 0; this.turn = 0; this.n = 0; this.nT = 9; this.stats = { parry: 0, dodge: 0, taken: 0 }; }
  get bare() { const P = this.G.player; return !this.G.arms.out && !P.dead && (P.state === 'ground' || P.state === 'air'); }
  // the one nearest to you, and how far away
  close(r) { const P = this.G.player.p; let b = null; for (const f of this.G.foes.list) { if (f.dead || !f.h || Math.abs(f.h.pos.y - P.y) > 1.2) continue; const d = Math.hypot(f.h.pos.x - P.x, f.h.pos.z - P.z); if (d < r && (!b || d < b.d)) b = { f, d }; } return b; }
  slow() { const G = this.G; if (G.race.on || G.gangs.cam) return; G.dodging = true; G.slowT = FIST.slowT; G.event('slowmo'); }
  // ---- you. Called before you move, so that a step aside takes the place of a dive
  act(dt, I) {
    const G = this.G, P = G.player; this.cd -= dt; this.evade -= dt; this.nT += dt; this.turn -= dt; this.since += dt; const up = this.bare && !!I.aim; if (up && !this.up) this.since = 0; this.up = up;
    if (!I.dive || P.state !== 'ground' || !this.bare) return; const c = this.close(4); if (!c) return; I.dive = false; if (this.cd > 0) return;
    const [wx, wz, wl] = P.wish(I), q = c.f.h.pos, l = Math.hypot(P.p.x - q.x, P.p.z - q.z) || 1, x = wl > 0.2 ? wx / wl : (P.p.x - q.x) / l, z = wl > 0.2 ? wz / wl : (P.p.z - q.z) / l; P.v.x = x * FIST.step; P.v.z = z * FIST.step; P.pace = 0; P.thrown = 0.24; this.cd = 0.65; this.evade = FIST.evade; G.audio?.swing(); G.shake = Math.min(1, (G.shake || 0) + 0.08);
    if (G.foes.list.some((f) => f.sw && f.sw.t < HITS)) { this.stats.dodge++; this.slow(); }
  }
  // how hard this punch is, and who gets it when the aim is only roughly right
  punch() { this.n = this.nT < 0.95 ? (this.n % 3) + 1 : 1; this.nT = 0; return this.n === 3 ? FIST.third : FIST.punch; }
  help(d) { const c = this.close(2); if (!c) return null; const p = this.G.player.p, q = c.f.h.pos, l = Math.max(c.d, 0.1); return ((q.x - p.x) * d.x + (q.z - p.z) * d.z) / l > 0.6 && this.G.phys.sees(this.G.cam.position, { x: q.x, y: q.y + 1.3, z: q.z }) ? { f: c.f, n: 'chest', t: c.d } : null; }
  // ---- them. true: this one fights with its hands now and foes.js leaves it alone
  brawl(f, dt, d, m) {
    const G = this.G, P = G.player, h = f.h, q = h.pos, dy = Math.abs(P.p.y - q.y), near = d < 2.5 && dy < 1.2; f.stun = Math.max(0, (f.stun || 0) - dt); if (!(f.stun || f.sw || !f.w || (near && f.los))) return false;
    const ax = f.lx - q.x, az = f.lz - q.z, a = Math.atan2(ax, az); f.hitCd = (f.hitCd ?? 0.3) - dt; if (!f.stun) h.yaw += wrap(a - h.yaw) * Math.min(1, dt * (f.sw ? 4 : 8)); m.face = h.yaw; m.look = (f.lk ||= new V()).set(P.p.x, P.p.y + P.h * 0.85, P.p.z); h.tilt = f.stun ? Math.sin(f.stun * 9) * 0.07 : 0;
    if (f.stag > 0) { f.stag -= dt; this.shift(f, f.sx * 2.6 * dt, f.sz * 2.6 * dt); return true; } if (f.stun) return true;
    if (f.sw) { const s = f.sw; s.t += dt; if (s.t < HITS && d > 1.25) this.shift(f, Math.sin(h.yaw) * 1.9 * dt, Math.cos(h.yaw) * 1.9 * dt); if (!s.done && s.t >= HITS) { s.done = true; this.land(f, d, dy, s); } if (s.t > SWING) { f.sw = null; f.hitCd = FIST.wait + R() * 0.8; } return true; }
    // one swings at a time, the others wait around you
    if (d < 1.85 && near && f.hitCd <= 0 && this.turn <= 0 && Math.cos(wrap(a - h.yaw)) > 0.8 && !P.dead && P.state !== 'drive') { this.turn = 0.75; f.sw = { t: 0, kick: R() < 0.3 }; h.play(f.sw.kick ? 'kick' : 'punch', { upper: !f.sw.kick, in: 0.1, speed: f.sw.kick ? 1.35 : 1.15 }); G.audio?.swing(); G.fx.flash({ x: q.x + Math.sin(h.yaw) * 0.3, y: q.y + (f.sw.kick ? 0.7 : 1.45), z: q.z + Math.cos(h.yaw) * 0.3 }, 0.12, [1, 0.2, 0.1]); return true; }
    f.mvT -= dt; if (f.mvT <= 0) { f.mvT = 0.8 + R() * 1.4; f.mv = R() < 0.4 ? 0 : R() < 0.5 ? 1 : -1; } const want = f.hitCd < 0.4 && this.turn < 0.3 ? 1.35 : 2.7, go = clamp((Math.hypot(ax, az) - want) / 0.5, -1, 1); let x = Math.sin(a) * go + Math.cos(a) * f.mv * 0.5, z = Math.cos(a) * go - Math.sin(a) * f.mv * 0.5;
    for (const o of G.foes.list) if (o !== f && o.h && !o.dead) { const ox = q.x - o.h.pos.x, oz = q.z - o.h.pos.z, l = ox * ox + oz * oz; if (l < 2.5 && l > 0.01) { x += ox / l; z += oz / l; } }
    const l = Math.hypot(x, z), v = d > 4 ? 3.9 : 2.3; if (l > 0.15 && this.shift(f, (x / l) * v * dt, (z / l) * v * dt)) { m.speed = v; m.dir = Math.atan2(x, z); } return true;
  }
  // a step that never leaves the floor or the ground they keep
  shift(f, x, z) { const G = this.G, q = f.h.pos, p = (this.q ||= {}), l = Math.hypot(x, z) || 1; p.x = q.x; p.y = q.y; p.z = q.z; if (!G.phys.ray({ x: q.x + (x / l) * 0.5, y: q.y + 0.6, z: q.z + (z / l) * 0.5 }, { x: 0, y: -1, z: 0 }, 1.1) || Math.hypot(q.x + x - f.home.x, q.z + z - f.home.z) > (f.leash || 13)) return false; G.phys.move(p, 0.3, 1.8, x, -0.1, z, { step: 0.4 }); q.x = p.x; q.y = p.y; q.z = p.z; return true; }
  land(f, d, dy, s) {
    const G = this.G, P = G.player, q = f.h.pos, l = Math.hypot(P.p.x - q.x, P.p.z - q.z) || 1, x = (P.p.x - q.x) / l, z = (P.p.z - q.z) / l; if (d > 2.15 || dy > 1.2 || P.dead || P.state === 'drive' || this.evade > 0 || P.state === 'roll' || P.state === 'slide') return;
    const [fx, fz] = P.fwd, seen = -(fx * x + fz * z) > 0.3, at = { x: P.p.x - x * 0.45, y: P.p.y + 1.35, z: P.p.z - z * 0.45 };
    if (this.up && seen && this.since < FIST.parry) { f.stun = FIST.stun; f.stag = 0.25; f.sx = -x; f.sz = -z; f.sw = null; f.h.play('hithead', { upper: true }); this.stats.parry++; this.cd = 0; G.arms.cd = 0; G.fx.spark(at, { x: -x, y: 0.4, z: -z }, 14, [1, 0.85, 0.5], 5); G.audio?.hand?.(); G.audio?.thud(at); G.hud?.toast?.(f.w ? 'Parried. Hit back, or take the weapon.' : 'Parried. Hit back.', 1.4); this.slow(); return; }
    const kick = s.kick ? FIST.kick : FIST.hit, n = this.up && seen ? Math.min(3, kick) : kick; G.audio?.thud(P.p); G.fx.dust(at.x, at.y, at.z, 2, 0.3, [0.6, 0.57, 0.54]); P.recoil({ x: -x, y: 0, z: -z }, n > 3 ? 3 : 1.4); G.shake = Math.min(1, (G.shake || 0) + n * 0.035); P.hurt(n, 'fist');
  }
  // ---- what they carried
  loot() { const p = this.G.player.p; let b = null; for (const f of this.G.foes.list) { if (!f.w || !f.h || !(f.dead ? f.lie : f.stun > 0)) continue; const q = f.dead ? f.lie : f.h.pos, d = Math.hypot(q.x - p.x, q.z - p.z); if (d < 2 && Math.abs(q.y - p.y) < 1.3 && (!b || d < b.d)) b = { f, d }; } return b?.f || null; }
  take(f) { const G = this.G, k = f.w; f.w = ''; f.h.bare = true; f.h.gun.visible = false; f.burst = 0; this.stats.taken++; G.arms.gain(k); G.hud?.toast?.(`${GUNS[k].name}, ${GUNS[k].sub}`, 2); }
  // after everybody has moved: the guns of the fallen lie beside them
  update() { const G = this.G; for (const f of G.foes.list) { if (!f.dead || !f.h || !f.w || f.hold || f.t < 0.45) continue; const g = f.h.gun; if (!f.lie) { const q = f.h.pos, a = f.h.yaw + 1.2, x = q.x + Math.sin(a) * 0.55, z = q.z + Math.cos(a) * 0.55, r = G.phys.ray({ x, y: q.y + 0.6, z }, { x: 0, y: -1, z: 0 }, 1.6); f.lie = r ? { x, y: r.p.y, z } : { x: q.x, y: q.y, z: q.z }; } g.visible = f.h.mesh.visible; g.position.set(f.lie.x, f.lie.y + 0.03, f.lie.z); g.quaternion.copy(flat); g.updateMatrix(); g.updateMatrixWorld(true); } }
}
