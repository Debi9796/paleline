// The grappling hook on your forearm: find it near the start and fire it at anything within 75 metres. It pulls you along the line to where it holds, and from there you swing outwards. Under a bridge you hang on the rope and swing. In flight, at something about as high as you, you swing under it to and fro. Hold the key on the rope to brake and climb it. Pulled up, you fly on past the edge, and time slows down for a second.
import * as T from './lib/three.module.min.js';
import { MB } from './gfx/mb.js';
import { world as WM } from './gfx/mats.js';
import { beamOf } from './gfx/air.js';
import { K } from './player.js';
import { clamp, PI } from './util.js';
const V = T.Vector3, TAKE = 2.4, OUT = 150, HOME = 0.35; // reach of your hand, speed of the hook on its way out, seconds until it is back
const DARK = [0.06, 0.065, 0.07], STEEL = [0.5, 0.52, 0.55], AMBER = [1, 0.62, 0.12], _a = new V(), _b = new V(), _c = new V(), _d = new V(), _q = new T.Quaternion(), _m = new T.Matrix4(), UP = new V(0, 1, 0);
const GLASS = new Set(['glass', 'partition']);
const FROM = new Set(['ground', 'air', 'wall', 'slide', 'suit', 'chute', 'hook', 'swim']);
// both parts point along +z, towards the hand, with +y away from the arm
function box() {
  const g = new MB(1200); g.mat(DARK, 0.55, 0, 0, 'plastic').bev(-0.024, 0, -0.07, 0.024, 0.014, 0.06, 0.005); g.mat(STEEL, 0.3, 1, 0, 'plain').tube([-0.02, 0.03, -0.036], [0.02, 0.03, -0.036], 0.021, 0.021, 18); g.mat(DARK, 0.4, 0.4).tube([-0.024, 0.03, -0.036], [-0.02, 0.03, -0.036], 0.025, 0.025, 18).tube([0.02, 0.03, -0.036], [0.024, 0.03, -0.036], 0.025, 0.025, 18);
  g.mat(DARK, 0.35, 0.7).tube([0, 0.027, -0.01], [0, 0.027, 0.062], 0.013, 0.013, 14); g.mat(AMBER, 0.4, 0, 1.5, 'plain').tube([0, 0.027, 0.056], [0, 0.027, 0.06], 0.0145, 0.0145, 14).box(-0.0245, 0.005, -0.02, 0.0245, 0.009, 0.03);
  for (const z of [-0.05, 0.04]) { g.mat(DARK, 0.85); for (let i = 0; i < 20; i++) { const p = (k) => [Math.sin((k / 20) * 2 * PI) * 0.047, -0.041 + Math.cos((k / 20) * 2 * PI) * 0.044]; const [x, y] = p(i), [u, v] = p(i + 1); g.quad([x, y, z + 0.011], [u, v, z + 0.011], [u, v, z - 0.011], [x, y, z - 0.011]); } }
  return g.geo();
}
function claw() { const g = new MB(500); g.mat(STEEL, 0.25, 1, 0, 'plain').tube([0, 0, -0.03], [0, 0, 0.03], 0.006, 0.006, 10).tube([0, 0, 0.03], [0, 0, 0.052], 0.006, 0.0006, 10); for (let i = 0; i < 3; i++) { const a = (i / 3) * 2 * PI + PI / 2, x = Math.cos(a), y = Math.sin(a); g.tube([x * 0.004, y * 0.004, 0.026], [x * 0.023, y * 0.023, 0.012], 0.0032, 0.0028, 7).tube([x * 0.023, y * 0.023, 0.012], [x * 0.029, y * 0.029, -0.012], 0.0028, 0.0006, 7); } return g.geo(); }
const UPN = { x: 0, y: 1, z: 0 };
export class Hook {
  constructor(G) {
    this.G = G; this.have = false; this.cd = 0; this.st = 'idle'; this.t = 0; this.near = false; this.look = 0; this.at = new V(); this.tip = new V(); this.mz = new V(); this.dir = new V(0, 0, 1);
    const put = (m) => { m.frustumCulled = m.matrixAutoUpdate = m.visible = false; m.layers.set(0); G.scene.add(m); return m; }, B = box(), C = claw();
    this.box = put(new T.Mesh(B, WM)); this.claw = put(new T.Mesh(C, WM)); { const g = new MB(200); g.mat(DARK, 0.6).tube([0, 0, 0], [0, 1, 0], 0.005, 0.005, 6); this.line = put(new T.Mesh(g.geo(), WM)); }
    this.show = put(new T.Mesh(B, WM)); this.show.add(Object.assign(new T.Mesh(C, WM), { frustumCulled: false })); this.show.children[0].position.set(0, 0.027, 0.07); this.ray = put(new T.Mesh(new T.CylinderGeometry(1, 1, 1, 8, 1, true), beamOf([0.5, 2, 2.4], 0.85))); this.ray.renderOrder = 15; this.spot = null;
  }
  get side() { return this.G.set.hook === 'R' ? 'R' : 'L'; }
  // where it lies: a few steps in front of the start
  lay(c) { const ph = this.G.phys; this.spot = null; if (this.have) return; for (const r of [3.5, 2.5, 5, 1.5]) for (const o of [0, 0.5, -0.5, 1, -1, 1.7, -1.7, 2.5, -2.5, PI]) { const x = c.x - Math.sin(c.yaw + o) * r, z = c.z - Math.cos(c.yaw + o) * r, g = ph.ray({ x, y: c.y + 1.2, z }, { x: 0, y: -1, z: 0 }, 1.7); if (g && ph.free(x - 0.5, g.p.y + 0.2, z - 0.5, x + 0.5, g.p.y + 1.9, z + 0.5) && ph.sees({ x: c.x, y: c.y + 1.2, z: c.z }, { x, y: g.p.y + 1.2, z })) return void (this.spot = new V(x, g.p.y + 1.15, z)); } this.spot = new V(c.x, c.y + 1.15, c.z); }
  take() { const G = this.G; this.have = true; this.spot = null; this.wear(); G.audio?.ui('done'); G.hud.toast(`Grappling hook. ${G.input.name('hook')} fires it at anything within ${Math.round(K.hookR)} metres`, 5); }
  // the arm that carries it goes bare below the elbow. Also after another hand was chosen
  wear() { const r = this.G.body.rig; if (!r) return; const n = this.have ? this.side : null; if (r.hooked !== n) { r.hooked = n; r.arms?.sleeves(); } }
  aim() { const c = this.G.cam; c.getWorldDirection(_d); return this.G.phys.ray(c.position, _d, K.hookR, { pass: (b) => b.k === 'car' || b.k === 'lift' }); }
  fire() {
    const G = this.G, P = G.player; if (this.st === 'pull') { /* on the rope, holding the key climbs it: swing() in player.js */ if (!P.hk?.free) P.letGo(); return; } if (!this.have || this.st !== 'idle' || this.cd > 0 || P.dead || !FROM.has(P.state)) return; const h = this.aim(); this.hit = h; if (h) this.at.set(h.p.x, h.p.y, h.p.z); else this.at.copy(G.cam.position).addScaledVector(_d, K.hookR);
    this.st = 'fly'; this.t = 0; this.len = 0; this.tip.copy(this.mz); G.audio?.click(0.45); G.shake = Math.min(1, G.shake + 0.12);
  }
  // something to hang from: a bridge or the arm of a crane, with nothing but air beneath
  hangs(h) { const n = h.n || { x: 0, z: 0 }, x = h.p.x - n.x * 0.4, z = h.p.z - n.z * 0.4; return ['bridge', 'jib', 'rail'].includes(h.k) && this.G.phys.free(x - 0.2, h.p.y - 7, z - 0.2, x + 0.2, h.p.y - 1.8, z + 0.2); }
  // back to the hand, whatever it was doing
  home() { if (this.st === 'idle' || this.st === 'back') return; this.st = 'back'; this.t = 0; this.cd = K.hookCd; this.at.copy(this.tip); }
  update(dt, I) {
    const G = this.G, P = G.player; this.t += dt; this.cd -= dt; if (I.hook) this.fire(); if (this.spot && !P.dead && Math.hypot(P.p.x - this.spot.x, P.p.y + 1 - this.spot.y, P.p.z - this.spot.z) < TAKE && P.state !== 'drive') this.take();
    if (this.have && (this.look -= dt) <= 0) { this.look = 0.12; this.near = this.st === 'idle' && this.cd <= 0 && FROM.has(P.state) && !GLASS.has(this.aim()?.k ?? 'glass'); }
    if (this.st === 'fly') {
      const l = this.at.distanceTo(this.mz) || 1; this.len += OUT * dt; if (P.dead || !FROM.has(P.state)) { this.home(); return; } if (this.len < l) { this.tip.lerpVectors(this.mz, this.at, this.len / l); return; } this.tip.copy(this.at); if (!this.hit) { this.home(); return; }
      // glass does not hold: it breaks, and the rope snaps back at you
      if (GLASS.has(this.hit.k)) { const d = this.dir; G.breakPane(this.hit, { x: d.x * 5, y: d.y * 5, z: d.z * 5 }); P.stats.glass++; G.event('smash', { sp: 5 }); G.feel.yank(20); P.hurt(5, 'glass'); this.home(); return; }
      this.st = 'pull'; this.up = false; G.audio?.rung(); G.fx?.dust?.(this.at.x, this.at.y, this.at.z, 5, 0.4); const car = this.hit.ref?.car; this.tow = car && !car.dead && !car.inside ? car : null; if (this.tow) { P.pullTo(this.at, UPN); P.hk.car = car; } else if (!(this.hangs(this.hit) && P.swingFrom(this.at, this.hit.n)) && !P.lineFrom(this.at, this.hit.n)) P.pullTo(this.at, this.hit.n); this.tug = false; if (P.hk.free && !this.told) { this.told = true; G.hud.toast(`${G.input.name('jump')} lets go. hold ${G.input.name('hook')} to slow down and climb the rope`, 5); }
    } else if (this.st === 'pull') { const w = this.tow; if (w && P.hk) { /* a car: the hook rides along, and you come down on its roof */ this.at.set(w.x, (w.y || 0) + w.t.h - 0.05, w.z); P.hk.x = w.x; P.hk.z = w.z; P.hk.y = this.at.y + 2.3; } this.tip.copy(this.at); if (!P.hk.free) G.audio?.zip(true, 26); if (P.hk.free && !this.tug) { this.tug = true; G.feel.yank(30); G.audio?.rung(); } if (P.state !== 'hook') { /* thrown up from below: time to look for the next hold */ if ((P.hookUp || P.hk.up) && P.state === 'air' && !P.dead) G.slowdown(1.2, 0.3); P.hookUp = false; this.home(); } }
    else if (this.st === 'back' && this.t >= HOME) { this.st = 'idle'; G.audio?.click(0.8); this.up = false; }
  }
  // after the arms are where they will be drawn
  pose(R) {
    const on = this.have && !this.G.player.dead && !!R.rig && R.rig.mesh && this.G.mode === 'play', s = this.G.mode === 'play' && this.spot, G = this.G; this.show.visible = this.ray.visible = !!s;
    if (s) { const k = G.time, d = s.distanceTo(G.player.p); this.show.matrix.makeRotationY(k * 1.3).multiply(_m.makeRotationX(-0.5)).scale(_a.setScalar(3)).setPosition(s.x, s.y + Math.sin(k * 2) * 0.08, s.z); this.show.updateMatrixWorld(true); const w = clamp(d * 0.0032, 0.03, 0.4); this.ray.matrix.makeScale(w, 60, w).setPosition(s.x, s.y + 30, s.z); this.ray.updateMatrixWorld(true); }
    this.box.visible = this.claw.visible = on; this.line.visible = on && this.st !== 'idle'; if (!on) return;
    this.wear(); const r = R.rig, n = this.side, i = r.ik[n], a = r.wp[i.f], b = r.wp[i.h], roll = r.arms?.side[n].roll || 0; _a.subVectors(b, a).normalize(); _q.copy(r.wq[i.f]); if (r.arms) _q.multiply(_qr.setFromAxisAngle(r.arms.side[n].df, roll * 0.4)); _b.copy(UP).applyQuaternion(_q); _b.addScaledVector(_a, -_b.dot(_a)).normalize(); _c.crossVectors(_b, _a);
    this.box.matrix.makeBasis(_c, _b, _a).setPosition(_d.lerpVectors(a, b, 0.56).addScaledVector(_b, 0.038)); this.box.updateMatrixWorld(true); this.mz.set(0, 0.027, 0.07).applyMatrix4(this.box.matrix);
    if (this.st === 'idle') { this.claw.matrix.copy(this.box.matrix).setPosition(this.mz); this.claw.updateMatrixWorld(true); return; }
    if (this.st === 'back') { const k = clamp(this.t / HOME); this.tip.lerpVectors(this.at, this.mz, k * k * (3 - 2 * k)); } _a.subVectors(this.tip, this.mz); const l = _a.length(); if (l > 1e-3) _a.divideScalar(l); else _a.copy(this.dir); this.dir.copy(_a);
    _b.set(0, 1, 0).addScaledVector(_a, -_a.y); if (_b.lengthSq() < 1e-4) _b.set(1, 0, 0); _b.normalize(); _c.crossVectors(_b, _a); const big = 1 + clamp(l / 12) * 2.2; /* a real one would not be seen from far away */ this.claw.matrix.makeBasis(_c, _b, _a).scale(_d.setScalar(big)).setPosition(this.tip); this.claw.updateMatrixWorld(true);
    this.line.matrix.compose(this.mz, _qr.setFromUnitVectors(UP, _a), _d.set(clamp(0.5 + l / 60, 0.5, 1.4), Math.max(l, 1e-3), clamp(0.5 + l / 60, 0.5, 1.4))); this.line.updateMatrixWorld(true);
  }
}
const _qr = new T.Quaternion();
