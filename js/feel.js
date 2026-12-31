// Where you look from, and how your weight shows in it: steps, landings, leaning, breathing and shaking.
// The place you aim at stays exactly where the mouse put it: steps only move the head and tilt it a little, they never turn it.
import * as T from './lib/three.module.min.js';
import { clamp, damp, wrap, smooth, lerp, PI } from './util.js';
import { SET } from './main.js';
import { CAM, BEND, eye as sensor } from './gfx/final.js';
import { U } from './gfx/mats.js';
import { along } from './body.js';
import { ease } from './player.js';
const V = T.Vector3, Q = T.Quaternion, _v1 = new V(), _v2 = new V(), _v3 = new V(), _v4 = new V(), _q1 = new Q(), _m1 = new T.Matrix4();
const SWAP = 0.3; // seconds from the eyes to the chest camera and back
// a weight on a spring: x where it is, v how fast it goes
const spring = (o, w, z, dt) => { const n = Math.max(1, Math.ceil((dt * w) / 0.25)), h = dt / n; for (let i = 0; i < n; i++) { o.v += (-w * w * o.x - 2 * z * w * o.v) * h; o.x += o.v * h; } return o.x; };
// speed, how far the head goes up and down, side to side, how much it tilts, and how hard a foot lands
const GAIT = [[0, 0, 0, 0, 0], [1.4, 0.01, 0.012, 0.0035, 0.07], [3.2, 0.016, 0.014, 0.0055, 0.16], [6.2, 0.022, 0.017, 0.008, 0.26], [9.3, 0.027, 0.021, 0.011, 0.35], [17, 0.032, 0.025, 0.013, 0.42]];
const STILL = { x: 0, y: 0, z: 0, pitch: 0, yaw: 0, roll: 0, fov: 0 };
export class Feel {
  constructor(G) { this.G = G; this.g = [0, 0, 0, 0]; this.sole = 0; this.wide = 0; this.on = 0; this.sq = 0; this.sqV = 0; this.hit = 0; this.hitV = 0; this.side = 0; this.sideV = 0; this.out = 0; this.br = 0; this.pv = new V(); this.ax = 0; this.az = 0; this.tip = 0; this.lx = 0; this.lz = 0; this.off = new V(); this.was = 'ground'; this.twist = 0; this.lad = 0; this.W = 0; this.cp = new V(); this.cq = new Q(); this.ce = new T.Euler(); this.cf = 104; this.rp = { x: 0, v: 0 }; this.ry = { x: 0, v: 0 }; this.rr = { x: 0, v: 0 }; this.hum = this.yv = this.pvv = this.sqW = this.wy = this.wp = this.ta = this.te = this.mv = this.wbS = this.wbC = 0; this.fw = 0; this.cw = 0.17; this.jk = { x: 0, v: 0 }; this.jr = { x: 0, v: 0 }; this.fk = 0; }
  // the parachute opens: the harness jerks you upright, your head goes down and swings back
  yank(v) { const k = clamp(0.5 + v / 45, 0.5, 1.5); this.jk.v -= 4.2 * k; this.jr.v += (Math.random() < 0.5 ? -1 : 1) * 2.2 * k; this.fk = 9 * k; }
  // a push on the knees, in m/s. They give, and come back a touch too far
  press(v) { this.sqV -= v; }
  body(dt) {
    const G = this.G, P = G.player, s = P.state, B = G.body, v = P.speed, vy = P.v.y, pv = this.pv, [fx, fz] = P.fwd; const ground = s === 'ground' || s === 'wall';
    // steps
    const w = B.v || 0; for (let j = 0; j < 4; j++) this.g[j] = along(GAIT, w, j + 1); this.on = damp(this.on, ground && v > 0.4 ? 1 : 0, ground ? 9 : 14, dt);
    if (B.foot && ground) { const h = this.g[3] * (0.85 + 0.3 * Math.abs(Math.sin(P.steps * 12.9898))) * (P.h < 1.5 ? 0.4 : 1); this.sole += h; this.soleS = B.foot; } const give = this.sole * (1 - Math.exp(-42 * dt)); this.sole -= give; this.hitV -= give; this.sideV -= (this.soleS || 0) * give * 0.35; // a foot takes the weight over a few hundredths of a second, it does not hit like a hammer
    // landing: the harder you hit, the deeper the knees go
    const air = this.was === 'air' || this.was === 'chute' || this.was === 'suit' || this.was === 'zip'; if (air && s !== this.was && (ground || s === 'slide' || s === 'roll')) { const n = Math.max(0, -pv.y); this.press(Math.min(3.6, 0.35 + n * 0.21) * (s === 'ground' ? 1 : 0.55)); this.twist += (Math.sin(G.time * 7.3) > 0 ? 1 : -1) * Math.min(0.035, n * 0.003); } if (vy - pv.y > 3.5 && s === 'air' && this.was !== 'air') this.press(-Math.min(0.9, vy * 0.09)); if (s === 'ladder' && this.was !== 'ladder') this.press(0.5);
    this.was = s;
    this.sqV += (-this.sq * 125 - this.sqV * 12.5) * dt; this.sq = clamp(this.sq + this.sqV * dt, -0.42, 0.12); this.hitV += (-this.hit * 620 - this.hitV * 24) * dt; this.hit = clamp(this.hit + this.hitV * dt, -0.05, 0.03); this.sideV += (-this.side * 260 - this.sideV * 17) * dt; this.side = clamp(this.side + this.sideV * dt, -0.03, 0.03); this.twist *= Math.exp(-6 * dt);
    // leaning into speeding up, slowing down and turning
    const q = 1 / Math.max(dt, 1e-4), wx = clamp((v - Math.hypot(pv.x, pv.z)) * q, -30, 30), wz = clamp((-(P.v.x - pv.x) * fz + (P.v.z - pv.z) * fx) * q, -30, 30); this.ax = damp(this.ax, wx, 7, dt); this.az = damp(this.az, wz, 7, dt); const ax = ground || s === 'slide' ? P.ax ?? this.ax : 0, az = ground || s === 'slide' ? P.az ?? this.az : 0; this.lx = damp(this.lx, clamp(ax * 0.006, -0.05, 0.06), 6, dt); this.lz = damp(this.lz, clamp(az * 0.006, -0.05, 0.05), 6, dt); pv.set(P.v.x, vy, P.v.z);
    // breath: slow at rest, deep after a sprint
    const work = ground && v > 3 ? smooth(3, 4.6, v) : s === 'ladder' && Math.abs(vy) > 2 ? 0.8 : 0; this.out = damp(this.out, work, work > this.out ? 0.16 : 0.1, dt); this.br += dt * lerp(1.5, 4.4, this.out); B.breath = Math.sin(this.br) * lerp(0.004, 0.017, this.out) * (1 - 0.7 * this.on);
    this.tip = damp(this.tip, s === 'air' ? smooth(0, 1, P.dive || 0) : 0, 8, dt); this.lad = damp(this.lad, s === 'ladder' ? 1 : 0, 9, dt); if (s === 'ladder' && B.lad.tug > 0.75 && !this.tug) { this.tug = 1; this.hitV -= 0.3 + 0.05 * Math.abs(vy); this.press(vy > 0.1 ? 0.28 : 0.1); } if (B.lad.tug < 0.6) this.tug = 0;
  }
  aim(dt) {
    const G = this.G, P = G.player, c = G.cam, v = G.view, m = SET.motion, s = P.state, B = G.body; B.step(dt); this.body(dt); const ads = G.arms.ads, drive = s === 'drive' && G.drive?.car && G.drive.cam;
    G.runK = damp(G.runK || 0, s === 'ground' || s === 'wall' ? clamp(P.speed / 9) : 0, 8, dt); G.shake = Math.max(0, G.shake - dt * 2.4); const sk = G.shake * G.shake * m, n = (k) => Math.sin(G.time * (31 + k * 7) + k * 2) * Math.sin(G.time * (17 + k * 5) + k), [fx, fz] = P.fwd;
    // a flat figure of eight: down just after each foot lands, over to the foot that carries you
    const bob = SET.bob ?? 0.8, k = bob * 1.25 * this.on * (1 - 0.75 * ads) * (s === 'wall' ? 0.8 : 1) * (P.h < 1.5 ? 0.6 : 1), h = bob * 1.25 * (1 - 0.7 * ads), g = this.g, ph = B.ph * 2 * PI, up = -(Math.cos(2 * ph - 1) + 0.24 * Math.cos(4 * ph - 2.6)) * g[0] * k, over = -Math.sin(ph + 0.15) * g[1] * k, tilt = Math.sin(ph + 0.5) * g[2] * k, L = this.lad, A = B.lad;
    const by = up + this.hit * h + (B.breath || 0) * bob * (1 - 0.8 * ads) + L * (-0.012 * bob), bx = over + this.side * h + A.sway * L * 0.026 * bob, lean = 1 - 0.7 * ads; const off = this.off.set(-fz * (bx + this.lz * lean * bob) + fx * this.lx * lean * bob, by, fx * (bx + this.lz * lean * bob) + fz * this.lx * lean * bob), sq = this.sq * lerp(0.35, 1, m);
    // the wingsuit: how it opens and how the air shakes you (wing.js)
    const E = B.wing?.view?.(dt) || STILL, roll = s === 'roll' && m > 0.3 && !P.flat ? P.camPitch : 0; this.fw = damp(this.fw, s === 'suit' ? 0.25 : 0, 8, dt); this.cw = damp(this.cw, s === 'suit' ? 0.5 : 0.17, 8, dt); const fwd = Math.max(this.fw, this.tip * 0.22); const mv = P.mv, w = s === 'mantle' && mv ? [-mv.ux, -mv.uz] : s === 'ladder' && P.lad ? [P.lad.nx, P.lad.nz] : P.wallHold > 0 ? [P.front.nx, P.front.nz] : null; G.back = damp(G.back || 0, w ? (s === 'ladder' ? 0.06 : P.wallHold > 0 ? 0.17 : 0.2) : 0, w ? 9 : 12, dt); if (w) this.bk = w; const kx = (this.bk?.[0] || 0) * G.back, kz = (this.bk?.[1] || 0) * G.back;
    const eye = Math.max(0.3, P.eye + P.eyeLag * 0.9 + sq), tip = -this.tip * (P.flat ? 0.1 : 0.5) * (m > 0.3 ? 1 : 0.4), pit = clamp(P.pitch + tip, -1.54, 1.54); off.x += fx * E.z - fz * E.x; off.z += fz * E.z + fx * E.x;
    // panic and the wind of a long fall, the jerk of the parachute, a fist on a wall
    spring(this.jk, 8, 0.2, dt); spring(this.jr, 6.5, 0.22, dt); this.fk = damp(this.fk, 0, 3, dt); const pn = P.panic * m, wd = P.halo * m, tt = G.time, jp = (this.jk.x + 0) * m + pn * (0.05 * Math.sin(tt * 7.3) + 0.03 * Math.sin(tt * 11.9)) + wd * (0.006 * Math.sin(tt * 23) + 0.012 * Math.sin(tt * 1.7)), jl = this.jr.x * m + pn * (0.09 * Math.sin(tt * 5.1 + 1) + 0.03 * Math.sin(tt * 13)) + wd * (0.02 * Math.sin(tt * 1.3) + 0.005 * Math.sin(tt * 29)), jy = pn * 0.05 * Math.sin(tt * 6.1 + 2);
    if (drive) { G.drive.cam(c, dt); off.set(0, 0, 0); c.updateMatrixWorld(true); }
    else { const tb = G.drive?.tumble || 0, tw = tb ? smooth(1, 1.12, tb) * (1 - smooth(1.5, 2.3, tb)) * m : 0; /* thrown out of a car */ c.position.set(P.p.x + fx * fwd + off.x + kx, P.p.y + eye + by + E.y + this.jk.x * 0.3 * m, P.p.z + fz * fwd + off.z + kz); c.rotation.set(clamp(pit + E.pitch + jp, -1.56, 1.56) + roll - tw * (0.55 + 0.35 * Math.sin((tb - 1) * 9)) + sq * 0.14 * m * (G.arms.cur ? 0.4 : 1) + n(1) * 0.035 * sk + G.arms.vp.x * m, P.yaw + E.yaw + jy + n(2) * 0.03 * sk, tw * 0.8 * Math.sin((tb - 1) * 6.5) + P.tilt * lerp(0.35, 1, m) + (tilt - this.lz * 0.75 * lean * bob - A.sway * L * 0.014 * bob) * lerp(0.3, 1, m) + this.twist * m + E.roll + jl + n(3) * 0.04 * sk + G.arms.vr.x * m, 'YXZ'); c.updateMatrixWorld(true); }
    // the view opens a little, late in the run-up
    ease(this, 'wide', s === 'ground' || s === 'wall' || s === 'air' ? 4.5 * smooth(4.8, 9.6, B.v) : 0, 5, dt); const f0 = SET.fov / 1.26, want = (f0 + (P.power === 'surge' ? 10 : 0) * m + this.wide * m + smooth(9, 40, Math.hypot(P.v.x, P.v.y, P.v.z)) * 12 * m) * (1 - 0.22 * ads) * (drive ? G.drive.narrow : 1); this.fovS = damp(this.fovS || want, want, 7, dt); G.fovN = this.fovS + E.fov + this.fk * m; G.body01 = clamp(G.body01 + (G.bodycam ? dt : -dt) / SWAP); this.W = drive ? 0 : smooth(0, 1, G.body01); B.update(dt, c);
    // the picture: from the eyes, or from the camera on the chest. Changing over is a short move, never a jump
    v.position.copy(c.position); v.quaternion.copy(c.quaternion); v.fov = G.fovN; const W = (this.W = drive ? 0 : smooth(0, 1, G.body01));
    if (W > 0) { this.chest(dt, P, E, kx, kz, by, sq, roll, sk, n, ads, ph, pit, f0); if (W < 1) { v.position.lerp(this.cp, W); v.quaternion.slerp(this.cq, W); } else { v.position.copy(this.cp); v.quaternion.copy(this.cq); } v.fov = lerp(G.fovN, this.cf, W); } else { this.cy = this.lyaw = null; } if (drive && G.bodycam && G.drive.chest?.(v, dt)) v.fov = 100; if (drive) G.drive.chase(v, dt); else if (B.rig?.whole) B.whole(false);
    if (P.dead && G.deadT && !G.race.hunt) this.last(v, P); G.gangs?.view(v); this.lens(dt, P); v.updateProjectionMatrix(); v.updateMatrixWorld(true); const d = c.getWorldDirection((G._d ||= new V())), hit = W > 0 ? G.phys.ray(c.position, d, 120) : null; G.aimPoint = (this.ap ||= new V()).copy(c.position).addScaledVector(d, hit ? hit.t : 120);
  }
  // the last look: out of your eyes and round the body. From above after a fall, from the side after a wall, slowly round it otherwise
  last(v, P) {
    const G = this.G, t = G.deadT, k = smooth(0, 0.8, t), [fx, fz] = P.fwd, B = G.body; if (!B.rig?.whole) { B.whole(true); G.pipe.reset = true; }
    const at = _v1.set(P.p.x, P.p.y + 0.35, P.p.z), a = P.yaw + 0.5 + t * 0.22, d = G.deadHow === 'fall' ? _v2.set(-fx * 1.3 + fz * 0.5, 3.1 + t * 0.35, -fz * 1.3 - fx * 0.5) : G.deadHow === 'crash' ? _v2.set(-fz * 2.6 - fx, 1.1, fx * 2.6 - fz) : _v2.set(Math.sin(a) * 2.5, 1.5 + t * 0.15, Math.cos(a) * 2.5), l = d.length(); d.divideScalar(l);
    const h = G.phys.ray(at, d, l + 0.25), r = Math.max(0.7, h ? h.t - 0.25 : l); _v3.copy(at).addScaledVector(d, r); _m1.lookAt(_v3, at, _v4.set(0, 1, 0)); v.position.lerp(_v3, k); v.quaternion.slerp(_q1.setFromRotationMatrix(_m1), k); v.fov = lerp(v.fov, 68, k); }
  // ---- the camera clipped to the front of the jacket: it goes where the chest goes, a little late, and rattles in its clip
  chest(dt, P, E, kx, kz, by, sq, roll, sk, n, ads, ph, pit, f0) {
    const G = this.G, m = SET.motion, bob = SET.bob ?? 0.8, s = P.state, A = G.arms, B = G.body, [fx, fz] = P.fwd, off = this.off, amt = bob * 1.25 * lerp(0.35, 1, m), calm = 1 - 0.65 * ads, fresh = this.cy === null || this.cy === undefined;
    if (fresh || Math.abs(wrap(P.yaw - G.camYaw)) > 1.6) { G.camYaw = P.yaw; G.camPit = pit * 0.9; this.yv = this.pvv = 0; this.lyaw = P.yaw; this.shots = A.shots; for (const o of [this.rp, this.ry, this.rr]) o.x = o.v = 0; } this.cy = 1;
    // the chest turns after the head: late at first, then a touch too far
    const rate = clamp(wrap(P.yaw - this.lyaw) / Math.max(dt, 1e-4), -12, 12), w = lerp(15, 26, ads), z = lerp(1, 0.74, clamp(amt) * calm), k = Math.max(1, Math.ceil(dt * 120)), h = dt / k; this.lyaw = P.yaw;
    for (let i = 0; i < k; i++) { this.yv += (w * w * wrap(P.yaw - G.camYaw) + 2 * z * w * (rate * 0.55 - this.yv)) * h; G.camYaw += this.yv * h; this.pvv += (w * w * (pit * 0.9 - G.camPit) - 2 * z * w * this.pvv) * h; G.camPit += this.pvv * h; }
    // knocks: every step, a landing, a shot
    if (B.foot) { const f = this.g[3] * amt * calm; this.rp.v -= 1.5 * f; this.rr.v += B.foot * 1.1 * f; this.ry.v += B.foot * 0.5 * f; } const v = this.sqV; if (v - this.sqW < -0.6) this.rp.v -= Math.min(2.4, (this.sqW - v) * 0.8) * amt; this.sqW = v;
    if (A.shots !== this.shots) { this.shots = A.shots; const g = Math.min(1.5, A.kick) * m; this.rp.v += 1.15 * g; this.rr.v += (Math.random() - 0.5) * 1.4 * g; this.ry.v += (Math.random() - 0.5) * 0.9 * g; this.hum = Math.min(1, this.hum + 0.55 * g); }
    spring(this.rp, 52, 0.26, dt); spring(this.ry, 44, 0.3, dt); spring(this.rr, 47, 0.28, dt); this.hum = Math.max(clamp(sk), this.hum * Math.exp(-7 * dt));
    // the chest twists against the hips at every stride, breathes, and is pushed back by the gun
    const q = this.on * amt * calm * (0.35 + 0.65 * G.runK), st = Math.sin(ph * 2 - 0.4) * 0.013 * q, sw = Math.sin(ph) * 0.03 * q, br = Math.sin(this.br), air = lerp(0.0035, 0.012, this.out) * bob * calm, kick = Math.min(1.6, A.kick) * m, f = this.cw - 0.014 * kick, left = -0.03;
    this.cp.set(P.p.x + fx * f - fz * left + off.x + kx, P.p.y + P.eye * 0.79 + sq * 0.9 + P.eyeLag + by + (this.cw - 0.17) * 0.36 + E.y, P.p.z + fz * f + fx * left + off.z + kz);
    const pitch = G.camPit + E.pitch * 0.9 + st + br * air + this.rp.x + 0.016 * kick + roll + n(1) * 0.05 * sk + sq * 0.3 * m, yaw = G.camYaw + E.yaw + sw + this.ry.x + n(4) * 0.03 * sk, tilt = 0.024 + P.tilt * 1.1 + E.roll * 1.15 + sw * 0.75 + this.rr.x - this.lz * 0.8 * amt + clamp(this.yv * 0.012, -0.05, 0.05) * amt + Math.sin(G.time * 0.61) * 0.006 * bob + n(3) * 0.05 * sk;
    this.cq.setFromEuler(this.ce.set(pitch, yaw, tilt, 'YXZ')); this.cf = clamp(104 + (G.fovN - f0) * 0.4, 88, 110);
    // the sensor is read line by line, so a quick turn leans the picture and a knock makes it wobble
    const rt = 1 / Math.max(dt, 1e-3), a = fresh ? 0 : clamp(wrap(yaw - this.wy) * rt, -9, 9), e = fresh ? 0 : clamp((pitch - this.wp) * rt, -9, 9); this.wy = yaw; this.wp = pitch; this.ta = damp(this.ta, a, 30, dt); this.te = damp(this.te, e, 30, dt); const R = CAM.uRoll.value, sh = clamp(m + 0.2); R.set(clamp(this.ta * 0.0085, -0.05, 0.05) * sh, clamp(this.te * 0.012, -0.05, 0.05) * sh, 0.0036 * this.hum * sh, (G.time * 71) % 628.3);
  }
  // what the small camera makes of the light: how round it draws, what its white balance gets wrong, how much of the picture moves
  lens(dt, P) {
    const G = this.G, b = G.body01, on = b > 0; CAM.uBend.value.set(BEND[0] * b, BEND[1] * b); const night = U.uNight.value, here = G.indoor ? 1 : 0.55 * night; if (!on) { this.wbS = this.wbC = here; if (this.warm > 2) return; } this.warm = (this.warm || 0) + 1;
    this.wbS = damp(this.wbS, here, 5, dt); this.wbC = damp(this.wbC, this.wbS, 0.75, dt); const t = G.time, e = (this.wbS - this.wbC) * 1.15 + 0.10 * Math.sin(t * 0.23) + 0.07 * Math.sin(t * 0.57 + 1.3) + 0.22 * night, g = 0.03 * Math.sin(t * 0.31 + 2), move = clamp(smooth(0.5, 6, Math.hypot(this.ta, this.te)) * 0.75 + smooth(5, 22, Math.hypot(P.v.x, P.v.y, P.v.z)) * 0.35 + this.hum * 0.4);
    this.mv = damp(this.mv, move, move > this.mv ? 14 : 4, dt); CAM.uWB.value.set(1 + 0.12 * e, 1 + 0.02 * e + g * 0.5, 1 - 0.17 * e, this.mv); if (!on) CAM.uRoll.value.set(0, 0, 0, 0); if (G.pipe?.go) sensor.step(G.pipe, dt / (G.slow || 1));
  }
}
