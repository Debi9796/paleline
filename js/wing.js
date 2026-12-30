// The wingsuit: how it opens, the cloth between arms, body and legs, where the arms go while you fly, and how all of it moves your view.
// The opening has four beats: arms cross the chest (tuck), swing out wide (sweep), the cells fill from the armpit outwards and the skin snaps tight (snap), then a glide. It is stiff latex and metal: once open it stays open and does not flap.
// None of this touches how you fly. player.js moves you, this only shows it.
import * as T from './lib/three.module.min.js';
import { cloth, U } from './gfx/mats.js';
import { damp, clamp, smooth, lerp, wrap, PI } from './util.js';
import { lin } from './world.js';
import { SET } from './main.js';
const V = T.Vector3, Q = T.Quaternion;
const _a = new V(), _b = new V(), _c = new V(), _d = new V(), _e = new V(), _g = new V(), _r = new V(), _u = new V(), _f = new V(), _t = new V(), _q = new Q(), _iq = new Q();
const TUCK = 0.2, OUT = 0.58, SNAP = 0.56, CALM = 1; // when each beat ends, in seconds, at the normal pace
// a weight on a spring, in steps small enough for a slow machine
const spring = (o, w, z, dt) => { const n = Math.max(1, Math.ceil((dt * w) / 0.25)), h = dt / n; for (let i = 0; i < n; i++) { o.v += (-w * w * o.x - 2 * z * w * o.v) * h; o.x += o.v * h; } return o.x; };
// a curve from a to c that is pulled towards b on its way
const arc = (a, b, c, t) => { const s = 1 - t; return s * s * a + 2 * s * t * b + t * t * c; };
// smooth, never repeating, about -1 to 1
const gust = (t) => Math.sin(t) * 0.5 + Math.sin(t * 1.73 + 1.1) * 0.3 + Math.sin(t * 2.91 + 4.2) * 0.2;
// how a hand gets there, right side: right, up, forward; where the fingers point; where the thumb points
const CROSS = [-0.07, -0.25, 0.35, -0.8, 0.42, 0.42, 0.15, 0.85, -0.35], REACH = [0.2, 0.17, 0.74, 0.05, 1.1, 0.9, -1, 0.35, 0.1], WIDE = [0.58, 0.0, 0.38, 0.8, 0.16, 0.6, -0.6, -0.05, 0.8];
export class Wing {
  constructor(body) {
    const G = (this.G = body.G); this.body = body; this.mesh = new T.Mesh(new T.BufferGeometry(), cloth); this.build(SET?.quality === 'phone'); const m = this.mesh; m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.layers.enable(1); m.userData.casc = 1; G.scene.add(m); G.world.casters.push(m);
    this.t = 9; this.pace = 1; this.hard = 0; this.fill = 0; this.w = 0; this.on = false; this.was = ''; this.snapped = true; this.swept = true; this.side = 1;
    this.v = 0; this.q = 0; this.slow = 0; this.turn = 0; this.lean = 0; this.dive = 0; this.flare = 0; this.load = 0; this.hang = 0; this.flut = 0; this.clock = 0; this.fine = 0; this.gt = 2; this.air = 0; this.puff = 0; this.yaw = null; this.pv = new V();
    const s = () => ({ x: 0, v: 0 }); this.sp = s(); this.sr = s(); this.sy = s(); this.sz = s(); this.su = s(); this.sf = s(); this.jerk = s(); this.hiss = 0;
    this.o = { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0, fov: 0 };
  }
  // ---- the cloth. Each side panel is a row of air cells between ribs. A rib is its own thin strip, so its edges stay sharp
  build(small) {
    this.small = small; const cells = small ? 3 : 5, W = [...lin([0.20, 0.22, 0.26]), 0], S = [...lin([0.62, 0.65, 0.70]), 1], A = [...lin([0.86, 0.72, 0.52]), 1], D = [...lin([0.74, 0.77, 0.82]), 1]; // dark latex, with ribs, one cell and the hem in metal. The last number says how much metal
    // along the arm: place, how far between two ribs, colour
    const us = []; for (let c = 0; c < cells; c++) { const a = c / cells, b = (c + 1) / cells, e = 0.009, k = c === cells - 2 ? S : W, mid = small ? [0.5] : [0.22, 0.5, 0.78]; us.push([a + (c ? e : 0), 0, k]); for (const m of mid) us.push([lerp(a, b, m), m, k]); us.push([b - (c < cells - 1 ? e : 0), 1, k]); if (c < cells - 1) us.push([b - e, 1, D], [b + e, 0, D]); }
    // from the arm to the hem
    const vs = small ? [[0, D], [0.1, D], [0.1, 0], [0.45, 0], [0.9, 0], [0.9, A], [1, A]] : [[0, D], [0.09, D], [0.09, 0], [0.26, 0], [0.45, 0], [0.64, 0], [0.8, 0], [0.92, 0], [0.92, A], [1, A]];
    const n = (this.n = us.length), m = (this.m = vs.length), N = n * m * 3, g = new T.BufferGeometry(), C = new Float32Array(N * 4), I = [];
    this.us = Float64Array.from(us, (q) => q[0]); this.cell = Float64Array.from(us, (q) => Math.sin(q[1] * PI)); this.vs = Float64Array.from(vs, (q) => q[0]); this.wp = new Float32Array(N * 3); this.wn = new Float32Array(N * 3); this.P = new Float64Array(n * m * 3);
    // the next line of points that is really somewhere else, for the normals
    const step = (L, i, d) => { let j = i + d; while (j >= 0 && j < L.length && Math.abs(L[j] - L[i]) < 0.03) j += d; return clamp(j, 0, L.length - 1); }; this.un = Int32Array.from(us, (_, i) => step(this.us, i, 1)); this.ub = Int32Array.from(us, (_, i) => step(this.us, i, -1)); this.vn = Int32Array.from(vs, (_, i) => step(this.vs, i, 1)); this.vb = Int32Array.from(vs, (_, i) => step(this.vs, i, -1));
    for (let k = 0; k < 3; k++) for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = (k * m + j) * n + i; C.set(vs[j][1] || us[i][2], a * 4); if (i < n - 1 && j < m - 1) I.push(a, a + 1, a + n + 1, a, a + n + 1, a + n); }
    g.setAttribute('position', new T.BufferAttribute(this.wp, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('normal', new T.BufferAttribute(this.wn, 3).setUsage(T.DynamicDrawUsage)); const uv = new Float32Array(N * 2); for (let a = 0; a < N; a++) { uv[a * 2] = us[a % n][0] * 0.85; uv[a * 2 + 1] = vs[Math.floor(a / n) % m][0] * 0.9 + Math.floor(a / n / m) * 3; } g.setAttribute('uv', new T.BufferAttribute(uv, 2)); /* metres along the cloth, for its weave */ g.setAttribute('aC', new T.BufferAttribute(C, 4)); g.setAttribute('aM', new T.BufferAttribute(new Float32Array(N * 4), 4)); g.setIndex(I); this.mesh.geometry.dispose(); this.mesh.geometry = g;
  }
  // ---- once a frame, before the camera is placed: where the opening is, what the air does, and what your head makes of it
  view(dt) {
    const P = this.G.player, o = this.o, s = P.state, v = P.v, G = this.G; if (s === 'suit' && this.was !== 'suit') this.open(P); else if (s !== 'suit' && this.was === 'suit') this.leave(s); this.was = s; const on = (this.on = s === 'suit');
    if (!on && this.rest) { this.pv.set(v.x, v.y, v.z); this.yaw = P.yaw; return o; } dt = Math.max(dt, 1e-5); this.clock += dt; this.t += dt / this.pace; const t = this.t;
    if (on) this.fly(dt, P); else { this.q = damp(this.q, 0, 5, dt); this.slow = damp(this.slow, 0, 8, dt); this.turn = damp(this.turn, 0, 8, dt); this.load = damp(this.load, 0, 8, dt); this.flut = damp(this.flut, 0, 9, dt); } this.w = damp(this.w, on ? smooth(SNAP, 1.3, t) : 0, on ? 30 : 7, dt);
    // the cells fill, and empty again when the arms come in
    this.fill = on ? Math.max(this.fill * Math.exp(-9 * dt), smooth(0.4, 0.66, t)) : damp(this.fill, 0, s === 'chute' ? 6 : 14, dt);
    let dip = 0; if (on) {
      const A = this.hard; dip = smooth(0, TUCK, t) * (1 - smooth(0.3, 0.58, t)) * (0.6 + 0.4 * A) * this.bow; if (!this.swept && t > 0.27) { this.swept = true; G.audio?.wing?.('sweep', A); }
      if (!this.snapped && t > SNAP) { this.snapped = true; const k = 0.62 + 0.6 * A; this.sp.v += 2.5 * k; this.sr.v += this.side * 1.35 * k; this.sz.v -= 1.5 * k; this.su.v += 1.0 * k; this.sf.v += 105 * k; this.jerk.v += 15 * k; this.hiss = k; this.fine = 0; G.audio?.wing?.('snap', A); }
    }
    spring(this.sp, 11.5, 0.4, dt); spring(this.sr, 13, 0.24, dt); spring(this.sy, 9, 0.7, dt); spring(this.sz, 11, 0.45, dt); spring(this.su, 10, 0.5, dt); spring(this.sf, 8, 0.6, dt); spring(this.jerk, 17, 0.75, dt); this.hiss *= Math.exp(-7.5 * dt);
    const q = this.q, w = this.w, L = this.slow * w, T1 = this.clock, F = (this.fine += dt * lerp(8, 13, q)), buzz = q * q * w * (0.35 + 0.65 * this.air) + 0.35 * this.load * w, h = this.hiss;
    // slow: the body breathes and sinks. Fast: a fine tremble that comes and goes with the gusts
    const roll = L * 0.013 * Math.sin(T1 * 1.9) + q * w * 0.009 * gust(T1 * 6.1) + buzz * 0.0028 * Math.sin(F * 5.1), pitch = L * 0.009 * Math.sin(T1 * 2.7 + 0.8) + q * w * 0.0045 * gust(T1 * 5.3 + 3) + buzz * 0.0022 * Math.sin(F * 6.3 + 1), up = L * 0.026 * Math.sin(T1 * 2.7) + q * w * 0.007 * gust(T1 * 7.7 + 1) + buzz * 0.0022 * Math.sin(F * 5.7 + 2);
    const m = (SET.bob ?? 0.8) * 1.25 * lerp(0.4, 1, SET.motion ?? 1); if (!(m > 0)) o.x = o.y = o.z = o.pitch = o.yaw = o.roll = o.fov = 0; else {
      o.pitch = m * (-0.2 * dip + this.sp.x + pitch - 0.05 * this.load * w + h * 0.009 * Math.sin(T1 * 113)); o.roll = m * (this.sr.x + roll + h * 0.012 * Math.sin(T1 * 97 + 1)); o.yaw = m * (this.sy.x + h * 0.006 * Math.sin(T1 * 121 + 2));
      o.y = m * (-0.07 * dip + this.su.x + up - 0.045 * this.load * w); o.z = m * (0.06 * dip + this.sz.x); o.x = m * (this.sr.x * -0.16 + 0.01 * L * Math.sin(T1 * 1.35)); o.fov = m * (-3.5 * dip + this.sf.x); }
    this.rest = !on && this.fill < 0.02 && this.w < 0.003 && Math.abs(this.sp.x) + Math.abs(this.sr.x) + Math.abs(this.sz.x) + Math.abs(this.su.x) + Math.abs(this.sy.x) < 4e-4 && Math.abs(this.sp.v) + Math.abs(this.sr.v) + Math.abs(this.sz.v) < 0.004 && Math.abs(this.sf.x) < 0.02; if (this.rest) { o.x = o.y = o.z = o.pitch = o.yaw = o.roll = o.fov = 0; for (const k of [this.sp, this.sr, this.sy, this.sz, this.su, this.sf, this.jerk]) k.x = k.v = 0; }
    return o;
  }
  // how it opens depends on how you left: a long fall cracks harder, close to the ground it is quicker, off a launch pad you hang for a moment first
  open(P) {
    const v = P.v, alt = this.G.alt ?? 99, fall = smooth(9, 38, -v.y), pad = P.launch && v.y > -8; this.rest = false; this.t = 0; this.hard = pad ? 0.12 : lerp(0.35, 1, fall); this.pace = pad ? 1.12 : alt < 34 ? lerp(0.66, 0.9, smooth(9, 34, alt)) : 1; this.bow = pad ? 0.55 : alt < 20 ? 0.7 : 1; this.fill = P.prev === 'chute' ? 0.2 : 0; this.w = 0; this.swept = this.snapped = false; this.side = Math.random() < 0.5 ? -1 : 1; this.gt = 1.6; this.dive = this.flare = this.load = 0; this.G.audio?.wing?.('tuck', this.hard); }
  leave(s) { if (s === 'chute') { this.sp.v -= 0.5; this.sf.v -= 25; } this.G.audio?.wing?.('fold', 0.5); }
  fly(dt, P) {
    const v = P.v, G = this.G, V1 = (this.v = Math.hypot(v.x, v.y, v.z)), k = 1 / dt; this.q = damp(this.q, smooth(13, 48, V1), 4, dt); this.slow = damp(this.slow, 1 - smooth(13, 27, V1), 2.5, dt);
    const r = clamp(wrap(P.yaw - (this.yaw ?? P.yaw)) * k, -3, 3); this.yaw = P.yaw; const turn = clamp(-r * 0.5 + (G.I?.mx || 0) * 0.75, -1, 1), was = this.turn; this.turn = damp(this.turn, turn, 5, dt); const swing = clamp((this.turn - was) * k * 0.22, -1, 1);
    // the head comes round a little late
    this.sy.v -= swing * 0.55 * dt * 9; this.sr.v -= swing * 0.9 * dt * 9;
    const path = Math.asin(clamp(v.y / Math.max(V1, 1), -1, 1)); this.dive = damp(this.dive, smooth(0.45, 1.05, -P.pitch), 4.5, dt); this.flare = damp(this.flare, smooth(0.12, 0.7, P.pitch - path) * smooth(-0.3, 0.1, P.pitch), 4, dt);
    // how heavy you are: what bends your path upwards, in g
    const n = clamp(((v.y - this.pv.y) * k + 9.8) * Math.cos(path) / 9.8 - 1.1, 0, 5); this.pv.set(v.x, v.y, v.z); this.load = damp(this.load, n / (1 + 0.45 * n), n > this.load ? 5 : 2.6, dt);
    this.air = clamp(0.5 + 0.8 * gust(this.clock * 0.9 + 7) + 0.4 * gust(this.clock * 2.3)); if ((this.gt -= dt * lerp(0.35, 1, this.q)) < 0) { this.gt = 0.9 + Math.random() * 2.2; const a = this.q * (0.4 + Math.random() * 0.6), b = Math.random() < 0.5 ? -1 : 1; this.sr.v += b * 0.24 * a; this.sp.v += (Math.random() - 0.35) * 0.3 * a; this.su.v += 0.16 * a; }
    this.flut = damp(this.flut, 0.12 * this.q, 8, dt); this.streaks(dt, P, V1);
  }
  // thin lines of air at the edges of the picture, and now and then a wisp of haze high up. They hang in the air, you pass them
  streaks(dt, P, V1) {
    const F = this.G.fx, c = this.G.cam; if (!F?.add || this.t < SNAP) return; const k = smooth(26, 50, V1), few = this.small ? 0.4 : 1; this.puff += dt * k * 26 * few; const ux = P.v.x / V1, uy = P.v.y / V1, uz = P.v.z / V1; let n = 0;
    while (this.puff > 1 && n++ < 3) { this.puff--; const a = Math.random() * 2 * PI, r = 2 + Math.random() * 1.6, cloud = Math.random() < 0.05 && P.p.y > 70, d = cloud ? 26 : 9 + Math.random() * 6, l = cloud ? 3.4 : r; _a.set(Math.cos(a) * l * 1.5, Math.sin(a) * l, 0).applyQuaternion(c.quaternion); const x = c.position.x + ux * d + _a.x, y = c.position.y + uy * d + _a.y, z = c.position.z + uz * d + _a.z; if (y < 1) continue;
      if (cloud) F.add({ x, y, z, vx: 0, vy: 0, vz: 0, s0: 2.6, s1: 3.6, r: a, t: 0, T: 0.9, c: [0.86, 0.9, 0.94], a: 0.1, ty: 0, drag: 0 }); else F.add({ x, y, z, vx: -ux * 2, vy: -uy * 2, vz: -uz * 2, s0: 0.013, s1: 0.013, r: 0, t: 0, T: (d / V1) * 1.1, c: [0.8, 0.9, 1], a: (0.35 + 0.45 * k) * (1 - 0.88 * U.uNight.value), ty: 2, drag: 0, len: 40 + 45 * k }); }
  }
  // ---- where an arm goes. g: the goal in body.js, sg: 1 right, -1 left
  reach(g, sg, P) {
    if (sg > 0) this.limbs(P); const t = this.t, W = this.G.feel?.W || 0, i = sg > 0 ? 0 : 1, c = this.clock, a = smooth(TUCK - 0.02, OUT, t), w = smooth(0.5, CALM, t), q = this.q, tu = this.turn * sg, D = this.dive, F = this.flare * (1 - D), J = this.jerk.x, S = this.slow;
    // a narrow picture (a phone held upright) wants the arms closer, so that you still see them
    const vw = this.G.view, edge = Math.tan((vw.fov * PI) / 360) * vw.aspect, tall = smooth(1.1, 0.6, edge), far = lerp(0.45, 0.54, tall), x0 = lerp(clamp(edge * 0.41, 0.2, 0.55), 0.55, W * (1 - tall));
    // gliding: once open the arms stay out. A turn drops the inside arm and lifts the other, a flare presses both down a little
    const gx = x0 - 0.02 * D - 0.04 * F - 0.02 * Math.max(0, tu), gy = -0.05 - 0.09 * tu - 0.03 * D - 0.05 * F + 0.008 * S * Math.sin(c * 1.9 + 0.5) - 0.02 * this.load, gz = far - 0.03 * D + 0.05 * F - 0.03 * tu;
    const p = (n, l) => arc(CROSS[n], REACH[n], n === 0 ? lerp(WIDE[0], 0.23, tall) : n === 2 ? lerp(WIDE[2], 0.52, tall) : WIDE[n], a) * (1 - w) + l * w, k = i * (1 - a), low = 0.22 * W; // the chest camera sits a little ahead of the eyes, level with the ground
    g.at('wing', p(0, gx) + 0.03 * J, p(1, gy) + 0.06 * J + 0.055 * k - 0.21 * W * a - low * Math.sin(P.pitch), p(2, gz) - 0.055 * J - 0.05 * k - low * (1 - Math.cos(P.pitch)), p(3, 0.64 - 0.15 * F), p(4, 0.3 - 0.25 * tu + 0.55 * F + 0.3 * J), p(5, 0.85 - 0.2 * F), p(6, -0.85), p(7, 0.1 + 0.2 * tu + 0.25 * F), p(8, 0.4), 0);
    // fists on the chest, open hands through the picture, then the thumbs hook the loops
    const hold = smooth(0.42, 0.62, t); g.f = lerp(lerp(0.62, 0.02, smooth(0.12, 0.3, t)), 0.08 + 0.12 * J, hold); g.flat = lerp(smooth(0.12, 0.3, t), 0.35, hold); g.bend = 0.85; g.look = 1; g.loose = 0.45;
    // the arm grows out of the shoulder of the body that is really there
    const r = this.body.rig, cam = this.G.cam, eye = 0.35 - 0.21 * P.eye; _a.copy(r.wp[r.ik[sg > 0 ? 'R' : 'L'].u]).sub(cam.position).applyQuaternion(_iq.copy(cam.quaternion).invert()); g.sk = 1; g.sh[0] = clamp(_a.x * sg, 0.12, 0.26); g.sh[1] = clamp(_a.y - (0.03 + eye) * W, -0.45, -0.05); g.sh[2] = clamp(-_a.z - 0.22 * W, -0.32, 0.16);
    g.pole[0] = 0.75 - 0.3 * (1 - a); g.pole[1] = lerp(-0.9, -0.55, w); g.pole[2] = -0.5;
  }
  // for body.js, in the parachute state after its own goal: the right hand reaches back and throws the small parachute, the left one goes straight up to the lines
  throw(g, sg, P) { if (P.t > 0.42 || P.prev !== 'suit') return; const t = P.t, a = smooth(0.02, 0.17, t), b = smooth(0.17, 0.36, t); if (sg > 0) g.at('throw', lerp(lerp(0.42, 0.3, a), 0.45, b), lerp(lerp(-0.2, -0.32, a), 0.12, b), lerp(lerp(0.3, 0.08, a), 0.36, b), lerp(-0.1, 0.55, b), lerp(-0.7, 0.8, b), lerp(-0.5, 0.05, b), -0.5, 0.2, 0.8, lerp(0.8, 0.02, b)); else g.at('throw', 0.32, lerp(-0.18, 0.04, a), 0.36, 0.1, 0.9, 0.35, -0.7, 0, -0.6, 0.15); g.look = 0.8; }
  // the body behind the arms: face down, tilting with the air, legs apart to spread the tail. When you look straight down they come into the picture
  limbs(P) {
    const r = this.body.rig, cam = this.G.cam, [fx, fz] = P.fwd, dt = this.body.dt || 0.016, t = this.t, c = this.clock, tuck = 1 - smooth(0.2, 0.6, t); this.hang = damp(this.hang, smooth(0.85, 1.25, -P.pitch), 6, dt); const W = this.G.feel?.W || 0, h0 = this.hang, back = lerp(0.14, 0.32, h0) - 0.2 * W, down = lerp(0.2, 0.12, h0);
    const nose = 0.1 + 0.25 * this.flare - 0.2 * tuck - 0.25 * this.dive * (1 - this.hang) + 1.45 * this.hang + 0.02 * this.jerk.x; _r.set(-fz, 0, fx); _f.set(fx, 0, fz);
    r.rot.premultiply(_q.setFromAxisAngle(_r, nose)).premultiply(_q.setFromAxisAngle(_f, -P.tilt * 0.8)); r.fk(); const at = r.wp[4]; r.pos.x += cam.position.x - fx * back - at.x; r.pos.y += cam.position.y - down - at.y; r.pos.z += cam.position.z - fz * back - at.z; r.fk();
    // down the body, out of its belly, to its right
    _u.copy(r.wp[0]).sub(r.wp[3]).normalize(); _e.crossVectors(_u, _r).normalize(); const open = lerp(0.03, 0.27, smooth(0.25, 0.7, t)) * (1 - 0.35 * this.dive) * 1.25, q = this.q;
    for (let s = 1; s > -2; s -= 2) { const n = s > 0 ? 'R' : 'L', h = r.wp[s > 0 ? 19 : 15], shake = 0.004 + 0.008 * q; _a.copy(h).addScaledVector(_u, 0.8 - 0.1 * tuck).addScaledVector(_r, s * open + 0.05 * this.turn).addScaledVector(_e, 0.05 * tuck + 0.05 * this.turn * s + Math.sin(this.fine * 4.4 + s) * shake + 0.02 * this.slow * Math.sin(c * 2.7 + s)); _b.copy(_u).addScaledVector(_r, s * 0.25).addScaledVector(_e, 0.25); _c.copy(_e).addScaledVector(_r, s * 0.3); r.leg(n, _a, _b, _c); }
  }
  // ---- after both arms are in place: stretch the cloth. All places are measured from the camera, so that far from the middle of the city nothing trembles by itself
  update(P, cam, dt) {
    const M = this.mesh; M.visible = P.state === 'suit' || (this.fill > 0.03 && P.state !== 'drive' && P.state !== 'ladder'); if (!M.visible) return; const small = SET.quality === 'phone'; if (small !== this.small) this.build(small);
    const r = this.body.rig, W = r.wp, c = cam.position, q = this.q, feel = this.G.feel?.W || 0; _r.set(1, 0, 0).applyQuaternion(cam.quaternion); _u.set(0, 1, 0).applyQuaternion(cam.quaternion); _f.set(0, 0, -1).applyQuaternion(cam.quaternion);
    // everything as you see it: right, up, towards you. So the cloth stays with you when you turn, and only the air moves it
    const to = (v) => { const x = v.x - c.x, y = v.y - c.y, z = v.z - c.z; return v.set(x * _r.x + y * _r.y + z * _r.z, x * _u.x + y * _u.y + z * _u.z, -(x * _f.x + y * _f.y + z * _f.z)); };
    for (let k = 0; k < 2; k++) {
      const sg = k ? -1 : 1, K = r.ik[k ? 'L' : 'R'], S = to(_a.copy(W[K.u])), E = to(_b.copy(W[K.f])), H = to(_c.copy(W[K.h])), D = this.dive;
      // the hem runs from the thumb loop in a curve below you to the waist. Fast air pulls it tight
      const deep = 0.23 - 0.06 * q - 0.02 * D; to(_d.copy(W[1])); _d.x += sg * 0.13; _d.y -= 0.04; _e.copy(H).lerp(S, 0.35); _e.x -= sg * (0.1 - 0.03 * q); _e.y += -deep + 0.04 + 0.1 * feel; _e.z -= 0.29 + 0.08 * (1 - q); to(r.hand(k ? 'L' : 'R', _g)).lerp(H, 0.45); _g.y -= 0.035;
      this.panel(k, S, E, H, _d, _e, _g, sg, q);
    }
    this.tail(W, to, q); const g = M.geometry.attributes; g.position.needsUpdate = g.normal.needsUpdate = true; cloth.uniforms.uFlap.value = 0; M.position.copy(c); M.quaternion.copy(cam.quaternion); M.updateMatrix(); M.updateMatrixWorld(true);
  }
  // S, E, H: shoulder, elbow, wrist. A, B, C: the hem from the waist to the hand
  panel(k, S, E, H, A, B, C, sg, q) {
    const { n, m, us, vs, cell, P, fill } = this, big = 0.5 * this.jerk.x * 0.05, bx = -sg * 0.35, by = 0.55, bz = 0.65;
    const calm = (u, v, f, out, o) => { const s = 1 - u, e = clamp((f * 1.7 - u) / 0.7), in1 = e * e * (3 - 2 * e), near = u < 0.5, l = near ? u * 2 : u * 2 - 1, X = near ? S : E, Y = near ? E : H, a = s * s, b = 2 * s * u, c = u * u, ax = X.x + (Y.x - X.x) * l, ay = X.y + (Y.y - X.y) * l, az = X.z + (Y.z - X.z) * l, vv = v * lerp(0.16, 1, in1); out[o] = ax + (a * A.x + b * B.x + c * C.x - ax) * vv; out[o + 1] = ay + (a * A.y + b * B.y + c * C.y - ay) * vv; out[o + 2] = az + (a * A.z + b * B.z + c * C.z - az) * vv; return in1; };
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const u = us[i], v = vs[j], o = (j * n + i) * 3, in1 = calm(u, v, fill, P, o), d = (0.011 + 0.004 * q + big * 0.5) * (0.3 + 0.7 * cell[i]) * in1 * Math.sin(PI * Math.min(1, v * 0.96 + 0.02)); P[o] += bx * d; P[o + 1] += by * d; P[o + 2] += bz * d; } // the cells between the ribs, filled from the armpit outwards
    this.store(k);
  }
  // the sheet between the legs
  tail(W, to, q) {
    const { n, m, us, vs, cell, P, fill } = this, H = to(_a.copy(W[0])), Rk = to(_b.copy(W[20])), Ra = to(_c.copy(W[21])), Lk = to(_d.copy(W[16])), La = to(_e.copy(W[17])), N = _g.copy(Ra).sub(H).cross(_t.copy(La).sub(H)).normalize();
    const calm = (u, vv, f, out, o) => { const v = vv * lerp(0.35, 1, f), a = v < 0.5, l = a ? v * 2 : v * 2 - 1, A = a ? H : Lk, B = a ? Lk : La, C = a ? H : Rk, D = a ? Rk : Ra; let x = A.x + (B.x - A.x) * l, y = A.y + (B.y - A.y) * l, z = A.z + (B.z - A.z) * l; x += (C.x + (D.x - C.x) * l - x) * u; y += (C.y + (D.y - C.y) * l - y) * u; z += (C.z + (D.z - C.z) * l - z) * u; out[o] = x; out[o + 1] = y; out[o + 2] = z; };
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const u = us[i], v = vs[j], o = (j * n + i) * 3, d = Math.sin(PI * u) * v * 0.014 * fill * (0.4 + 0.6 * cell[i]); calm(u, v, fill, P, o); P[o] += N.x * d; P[o + 1] += N.y * d; P[o + 2] += N.z * d; }
    this.store(2);
  }
  // hand the sheet over, with normals from its own neighbours
  store(k) {
    const { n, m, P, wp, wn, un, ub, vn, vb } = this, base = k * n * m * 3; for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      const o = (j * n + i) * 3, a = (j * n + un[i]) * 3, b = (j * n + ub[i]) * 3, c = (vn[j] * n + i) * 3, d = (vb[j] * n + i) * 3, ux = P[a] - P[b], uy = P[a + 1] - P[b + 1], uz = P[a + 2] - P[b + 2], vx = P[c] - P[d], vy = P[c + 1] - P[d + 1], vz = P[c + 2] - P[d + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = 1 / Math.max(1e-9, Math.hypot(x, y, z)), q = base + o; wp[q] = P[o]; wp[q + 1] = P[o + 1]; wp[q + 2] = P[o + 2]; wn[q] = x * l; wn[q + 1] = y * l; wn[q + 2] = z * l; }
  }
}

