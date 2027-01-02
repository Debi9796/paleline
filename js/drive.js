// Cars you can take: getting in, driving from the seat, getting out. Motorbikes share the doors in and out of here, and ride by the rules in bikes.js.
import { BREAK } from './breaks.js';
import * as T from './lib/three.module.min.js';
import { MB } from './gfx/mb.js';
import { world as WM, glass as GM, worldI, U } from './gfx/mats.js';
import { mk, MODEL } from './gfx/core.js';
import { rainPane, SWEEP, WIPE } from './gfx/walls.js';
import { lin, COL } from './world.js';
import { OUTLINE, STAND, UPRIGHT, TYPES, paint, taxiMarks, lowerBody, carLamps, TUM, extras, FLY, SHAPE } from './traffic.js';
import { BIKES, Gearbox, Moto } from './bikes.js';
import { HUE, Lights, levels } from './gfx/bloom.js';
import { rod, box } from './fingers.js';
import { WEIGHT } from './wreck.js';
import { Chassis } from './chassis.js';
import { fly, under, aloft } from './fly.js';
import { clamp, damp, lerp, smooth, wrap, PI } from './util.js';
import { tune } from './tune.js';
const V = T.Vector3, Q = T.Quaternion, E = T.Euler, GR = 9.81;
const NAV = { value: null }, navMat = mk('ownNav', { vdecl: 'out vec2 vUv;', vs: `${MODEL}vUv=uv;`, u: { uNav: NAV }, o: { shadow: false }, fs: `in vec2 vUv;uniform sampler2D uNav;
void main(){vec3 c=pow(texture(uNav,vUv).rgb,vec3(2.2));put(c*mix(1.15,.6,uNight)+.004,normalize(vN),.3,0.);}` });
const { DARK, AMBER, PALE } = COL, BLACK = [0.018, 0.021, 0.026], SOFT = lin([0.30, 0.34, 0.39]), LINING = lin([0.72, 0.75, 0.78]);
// A0: pull from standing, top: m/s, turn: how hard it is to swing round, eye: where your eyes are (you sit on the right), wheel: middle of the steering wheel
const SPEC = {
  coupe: { A0: 6.4, top: 43.0, turn: 1.9, eye: [-0.37, 1.035, -0.10], wheel: [-0.37, 0.715, 0.43], tilt: 0.42, head: 0.07, roll: 0.0088 },
  taxi: { A0: 5.2, top: 36.0, turn: 1.75, eye: [-0.39, 1.24, 0.0], wheel: [-0.39, 0.90, 0.53], tilt: 0.36, head: 0.24, roll: 0.0125 },
  pod: { A0: 5.0, top: 34.0, turn: 1.6, eye: [-0.37, 1.115, 0.05], wheel: [-0.37, 0.785, 0.58], tilt: 0.38, head: 0.27, roll: 0.0112 },
  // push: the share of its weight a car can put on the road when it pulls away, grip: how well it holds the road
  hawk: { A0: 8.2, top: 52.0, turn: 1.7, eye: [-0.38, 0.945, -0.06], wheel: [-0.38, 0.635, 0.47], tilt: 0.44, head: 0.12, roll: 0.0062, push: 0.72, grip: 1.10 },
  muscle: { A0: 7.4, top: 47.0, turn: 2.05, eye: [-0.38, 1.085, -0.12], wheel: [-0.38, 0.765, 0.41], tilt: 0.42, head: 0.04, roll: 0.0105, push: 0.60, grip: 0.95 },
  rally: { A0: 7.0, top: 44.0, turn: 1.65, eye: [-0.38, 1.160, 0.0], wheel: [-0.38, 0.825, 0.53], tilt: 0.38, head: 0.20, roll: 0.0098, push: 0.74, grip: 1.03 },
  crest: { A0: 5.6, top: 38.0, turn: 1.95, eye: [-0.39, 1.345, 0.0], wheel: [-0.39, 1.005, 0.53], tilt: 0.36, head: 0.24, roll: 0.0135, push: 0.66, grip: 0.95 },
  shuttle: { A0: 5.0, top: 37.0, turn: 2.2, eye: [-0.42, 1.51, 0.0], wheel: [-0.42, 1.15, 0.53], tilt: 0.34, head: 0.36, roll: 0.0145, push: 0.66, grip: 0.95 } };
for (const k in OUTLINE) if (SPEC[k]) SPEC[k].head += (STAND[k] || UPRIGHT)[0];
for (const [k, A0, top] of [['dart', 13, 62], ['gale', 11, 54], ['nomad', 9, 46]]) SPEC[k] = { ...SPEC[FLY[k]], A0, top };
for (const k in BIKES) SPEC[k] = { ...BIKES[k], turn: 0.75 };
// what the Dev studio can change, for every car alike
export const CAR = { pull: 1, top: 1, grip: 1, brake: 1, turn: 1 };
tune('Cars', 'car', CAR, [['pull', 'Pull', 0.2, 4, 0.05, 'x'], ['top', 'Top speed', 0.2, 3, 0.05, 'x'], ['grip', 'Grip of the tyres', 0.2, 3, 0.05, 'x'], ['brake', 'Brakes', 0.1, 3, 0.05, 'x'], ['turn', 'Turning in', 0.3, 3, 0.05, 'x']]);
// getting in and out, in seconds: the door opens, you move, the door closes behind you
export const GET_IN = 1.75, GET_OUT = 0.60;
const QUICK = GET_IN / 0.8; // who jumps in, off the street or out of the air, has no time for all of this
// getting in one thing after another, in seconds: you lean in and take hold of the wheel, the leg next to it goes in, you let yourself down after your hand, the other leg follows, and the free hand pulls the door shut (openness). The same for you and for how friends see you
export const entry = (q) => ({ head: 0.56 * smooth(0, 0.42, q) + 0.44 * smooth(0.66, 1.24, q), lean: smooth(0.05, 0.42, q) * (1 - smooth(0.70, 1.2, q)), near: smooth(0.46, 0.90, q), far: smooth(0.86, 1.28, q), drop: smooth(1.02, 1.20, q) * (1 - smooth(1.20, 1.55, q)), glance: smooth(1.0, 1.22, q) * (1 - smooth(1.5, GET_IN, q)) });
// which hand takes the wheel while you still stand outside: the one away from the hinge side, if the wheel is on this side of the car
export const firstHand = (ty, d) => (d !== 'R' && d !== 'L' ? null : sideOf(d) === Math.sign(eyeAt(ty)[0]) ? (d === 'R' ? 'L' : 'R') : null);
const SWING = 1.08, DOOR = 0.75, pillar = (S) => S.eye[2] - 0.42;
const RIM = 0.178, TUBE = 0.0145, HOME = { R: PI + 0.3, L: -0.3 }, NAMES = ['R', 'L']; // the rim, half its thickness, and where the hands lie on it: just under nine and three, nearest to you. FOLLOW: how far they go along with it, in radians
const LK = new T.Matrix4(), UPV = new V(0, 1, 0), M0 = new V(), M3 = new V(), v1 = new V(), v4 = new V(), v2 = new V(), v3 = new V(), q1 = new Q(), q2 = new Q(), e1 = new E(), M1 = new T.Matrix4(), M2 = new T.Matrix4(), IN = { th: 0, br: 0, steer: 0, hand: 0 };
// ---- how the tyres hold: slip angle to share of the grip, with a soft peak and less beyond it
const tyre = (a) => 1.1 * Math.sin(1.45 * Math.atan(11 * a));
// before you sit: to the handle, fingers under it, the door comes open, you step out of its way and round it. PULL: whoever sits there is taken by the shoulders first. In seconds
export const WALK = 1.15;
const PULL = 2.1, SCISSOR = new Set(['hawk', 'dart']);
const FAST = new Set(['hawk', 'crest', 'coupe', 'muscle', 'rally']);
// four seats, or two in the ones with no room behind. The first number says which side: right-hand drive, so the front passenger sits on the left
const FOUR = new Set(['taxi', 'pod', 'rally', 'crest', 'nomad']);
export const seatsOf = (ty) => (SPEC[ty] ? (ty === 'shuttle' ? 6 : FOUR.has(ty) ? 4 : 2) : 1);
// a door by its name: R and L in front, r and l behind them, T the tailgate. Which one belongs to a seat
export const doorFor = (ty, n) => (n > 3 ? 'T' : n > 1 ? (n % 2 ? 'r' : 'l') : n ? 'L' : 'R');
export const DOORS = ['R', 'L', 'r', 'l', 'T'];
export const sideOf = (d) => (d === 'R' || d === 'r' ? -1 : 1), span = (ty, d) => (d === 'r' || d === 'l' ? rearDoor(ty) : [pillar(SPEC[ty]), DOOR]);
export const eyeAt = (ty, n = 0) => { const [x, y, z] = SPEC[ty].eye; return n ? [n > 1 && n % 2 ? x : -x, y, z - (n > 3 ? 1.76 : n > 1 ? 0.86 : 0)] : [x, y, z]; };
// where a passenger's hand rests: on the ledge of the window beside them. In the space of the car
export const ledge = (ty, n) => { const [x, , z] = eyeAt(ty, n), B = shell(ty), s = Math.sign(x), u = z + 0.27; return [s * (B.half(u) * 0.955 - 0.06), B.waist(u) + 0.035, u, s]; };
// how far a door is open while somebody uses it. q: seconds as in `in`, or 100 and more on the way out. pre: how long they stood outside first
export const openness = (q, pre) => (q >= 100 ? smooth(0, 0.26, q - 100) : (pre ? smooth(0.6, 1.0, q + pre) : smooth(0, 0.26, q)) * (1 - smooth(1.36, GET_IN, q)));
// the way of the head from where you stand to beside the open door, in the space of the car: to the handle, back from the door as it swings, round to the opening. The same for you and for how friends see you
export function approach(ty, d, t, pull, from, out) {
  const W = TYPES[ty].w / 2, L = TYPES[ty].l / 2, s = sideOf(d), [a, b] = span(ty, d), y = 1.6, H = TYPES[ty].h, P = from.y > H + 0.9 && d !== 'T' ? /* off the roof: down on your knees at its edge, a hand on the door below, and in with a swing */ [[s * (W - 0.15), H + 0.62, a + 0.2], [s * (W + 0.2), H + 0.42, a], [s * (W + 0.62), y - 0.1, pull ? a : a + 0.3 * (b - a)]] : d === 'T' ? [[0.2, y, -L - 0.62], [0.35, y, -L - 1.15], [0.1, y - 0.1, -L - 0.55]] : [[s * (W + 0.6), y, a - 0.12], [s * (W + 1), y, a - 0.75], [s * (W + (pull ? 0.72 : 0.78)), y - (pull ? 0.12 : 0), pull ? a - 0.3 : a + 0.1 * (b - a)]], k = [smooth(0, 0.38, t), smooth(0.55, 0.88, t), smooth(0.85, 1.12, t)];
  out.copy(from); P.forEach((p, i) => { out.x = lerp(out.x, p[0], k[i]); out.y = lerp(out.y, p[1], k[i]); out.z = lerp(out.z, p[2], k[i]); }); return out;
}
// the middle of the way in: through the opening, clear of the pillar
export const gate = (ty, d) => { const e = SPEC[ty].eye[1], [a, b] = span(ty, d); return d === 'T' ? [0.05, e - 0.12, -TYPES[ty].l / 2 + 0.2] : [sideOf(d) * (TYPES[ty].w / 2 + 0.12), e - 0.1, a + 0.65 * (b - a)]; };
export const handle = (ty, d) => { const B = shell(ty), [a] = span(ty, d); return d === 'T' ? [0, 1.02, -TYPES[ty].l / 2 - 0.03] : [sideOf(d) * (B.half(a + 0.1) + 0.035), B.waist(a) - 0.085, a + 0.125]; };
export const rimAt = (ty) => SPEC[ty].wheel;
export class Drive {
  constructor(G) {
    this.G = G; this.car = null; this.in = 9; this.out = null; this.roll = []; this.cabins = {}; this.swing = 0; this.quiet = 0; this.hitT = 0; this.near0 = null; this.lamp = [0, 1].map(() => ({ x: 0, y: 0, z: 0, c: [0.86, 0.94, 1], i: 0, t: 0, T: 1, r: 1 })); this.seat = new V(); this.look = 0;
    this.road = new Chassis(this); this.glow = { x: 0, y: 0, z: 0, c: [1, 1, 1], i: 0, t: 0, T: 1, r: 1.5 }; this.lv = {}; this.touches = []; this.peopleT = 0; this.out3 = 0; this.ch = null; this.moto = new Moto(this); this.kn = { v: 0, x: 0, z: 0, nx: 0, nz: 0, px: 0, pz: 0 };  this.doorK = 0; this.doorS = 'R'; this.hold = { R: { p: new V(), d: new V(), u: new V() }, L: { p: new V(), d: new V(), u: new V() } };
  }
  get low() { return this.G.world.low; }
  // the nearest car you may take: a parked one, or one that stands still in the traffic
  near(p) {
    const t = this.G.traffic, P = this.G.player, air = P.state === 'air'; if (this.car) return null; let best = null, bd = 9; // one that moves is easier to reach, also from its own roof
    for (const l of [t.parked, t.cars]) for (const c of l) { const go = this.busy(c), dy = p.y - (c.y || 0); /* a flying car: caught in the air from a good way off, or from its own roof */ if (c.t.fly && !c.dead && (air || dy > 0.7)) { const d = Math.hypot(c.x - p.x, dy, c.z - p.z) - (air ? this.reach(P) : 2.4); if (d < 0 && d < bd) { bd = d; best = c; } continue; } if (!c.t.drive || dy < -0.7 || dy > 2.4 || Math.abs(c.x - p.x) > 5 || Math.abs(c.z - p.z) > 5) continue; const s = Math.sin(c.a), k = Math.cos(c.a), dx = p.x - c.x, dz = p.z - c.z, f = dx * s + dz * k, r = dx * k - dz * s, d = Math.hypot(Math.max(0, Math.abs(f) - c.hl + 0.4), Math.max(0, Math.abs(r) - c.t.w / 2)); if (d < bd && d < (go ? 1.7 : 1.15) && (go || dy < 0.7 || (Math.abs(f) < c.hl && Math.abs(r) < c.t.w / 2))) { bd = d; best = c; } }
    return best;
  }
  // ---- in a friend's car: they drive, you sit
  seatOf(f) { for (let n = 1; n < seatsOf(f.car.ty); n++) if (!this.G.race.list.some((q) => q.st === 'drive' && q.with?.id === f.id && q.with.n === n)) return n; return 0; }
  lift(p) { const R = this.G.race; if (this.car || !R.city) return null; const P = this.G.player, air = P.state === 'air'; return R.list.find((f) => { const c = f.st === 'drive' && f.car; if (c && c.t.fly && air) return Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) < this.reach(P) && this.seatOf(f); return c && !c.bike && Math.abs(c.v) < 7 && Math.abs(c.y - p.y) < 1.5 && Math.hypot(c.x - p.x, c.z - p.z) < c.t.l / 2 + 1.2 && this.seatOf(f); }) || null; }
  board(f) {
    const G = this.G, P = G.player, c = f.car, n = this.seatOf(f); if (this.car || P.dead || !n) return false; Object.assign(c, { inside: true, w: 0, ax: 0, al: 0, hw: 0, slip: 0, vx: 0, vz: 0, tilt: { y: c.y, vy: 0, p: 0, vp: 0, r: 0, vr: 0 }, box: new Gearbox(c.ty, SPEC[c.ty].top) });
    this.car = c; this.guest = { f, n }; this.kit = this.cabin(c); this.figures(); this.doorS = doorFor(c.ty, n); this.doorK = 0; this.slam = false; this.from = { p: G.cam.position.clone(), q: G.cam.quaternion.clone() }; this.walked = Math.abs(c.v) < 1 && P.state === 'ground'; this.in = this.walked ? -WALK : 0; this.start = this.from; this.pre = WALK; this.pull = null; this.out = null; this.head = { x: 0, z: 0 }; P.set('drive'); P.ground = null; P.riding = false; P.h = 1; P.skipRef = null; P.v.y = 0; P.flow = 0; this.gr = null; this.look = clamp(wrap(P.yaw - c.a - PI), -2.2, 2.2); this.lastYaw = null; this.quiet = 0.4; const A = G.arms; if (A?.cur && !A.busy) A.pick(A.cur);
    this.show(true); this.place(); this.sit(); G.audio?.engine?.(true, 0, 0, this.sound(c)); G.audio?.carDoor?.(); G.event('carIn'); G.hud.toast(`${f.name} is driving`, 2); return true;
  }
  along(dt, I) {
    const G = this.G, c = this.car, { f, n } = this.guest, R = G.race, there = R.list.includes(f) && f.st === 'drive' && f.car === c; if (G.arms?.cur && !G.arms.busy) G.arms.pick(G.arms.cur);
    if (!there) { /* they got out, so you do too */ c.v = c.vx = c.vz = 0; if (!this.out && !this.exit()) { this.out = { t: 0, ...G.safe }; } } else { c.vx = f.v.x; c.vz = f.v.z; if (!this.out && R.list.some((q) => q.st === 'drive' && q.with?.id === f.id && q.with.n === n && q.id < R.me)) { /* two took the same seat at once: the later name moves over */ const m = this.seatOf(f); if (m) this.guest.n = m; else this.exit(); } }
    c.tilt.y = c.y; c.box.step(dt, c.v, 0.4, 0, true); this.place(); this.sit(); this.gaze(dt, I); G.audio?.engine?.(true, Math.abs(c.v), 0.4, this.sound(c), c.box); this.readout(c);
  }
  get phase() { return this.out ? 100 + this.out.t : this.in; }
  get eye() { return eyeAt(this.car.ty, this.guest?.n); }
  // the hand on the window side goes up on to its ledge once you sit, and stays there
  rest(n) {
    const g = this.guest; if (!g || this.out || this.in < GET_IN + 0.7) return null; const [x, y, z, s] = ledge(this.car.ty, g.n); if ((s > 0 ? 'L' : 'R') !== n) return null; const h = (this.rh ||= { p: new V(), d: new V(), u: new V(), f: 0.25, swing: 0.5, rad: 0, rate: 5 });
    h.p.set(x, y, z).applyMatrix4(this.mat); h.d.set(-s * 0.12, -0.05, 1).normalize().transformDirection(this.mat); h.u.set(-s, 0.25, 0).normalize().transformDirection(this.mat); return h;
  }
  reach(P) { return 6 + clamp(-P.v.y, 0, 40) * 0.12; } // the faster you fall, the shorter the moment
  // beyond driving: burnt out, badly smashed, or a wheel short
  broken(c) { return !!c.dead || (!c.tough /* derby.js: runs until it falls apart */ && ((c.dmg || 0) > 0.62 || !!c.wk?.wh?.some(Boolean))); }
  // somebody is driving it
  busy(c) { return !!c.rider || Math.abs(c.v) > 0.6; }
  // ---- getting in and out
  enter(c) {
    const G = this.G, P = G.player, t = G.traffic; if (this.car || !c || P.dead || this.broken(c)) return false; const top = (P.state === 'ground' || (P.state === 'air' && Math.abs(P.v.y) < 3)) && !c.bike && !c.t.fly && P.p.y > (c.y || 0) + 0.9 && P.p.y < (c.y || 0) + c.t.h + 0.5 /* from its own roof, by the rear door where there is one */, slow = top || (Math.abs(c.v) < 7 /* the driver brakes for you */ && P.state === 'ground' && !c.bike && (c.y || 0) > P.p.y - 0.6), driven = !c.bike && !!c.lane && c.who !== undefined, jack = this.busy(c) || driven, v0 = jack ? c.v : 0, side = jack && this.way(c); this.fold(c); { const s = Math.sin(c.a), k = Math.cos(c.a); this.doorS = (P.p.x - c.x) * k - (P.p.z - c.z) * s > 0 ? 'L' : 'R'; if (top && rearDoor(c.ty)) this.doorS = this.doorS.toLowerCase(); this.doorK = 0; this.slam = false; } if (!c.free) { t.stand(c); c.taken = true; } const i = this.roll.indexOf(c); if (i >= 0) this.roll.splice(i, 1);
    this.car = c; c.inside = true; c.vx = Math.sin(c.a) * v0; c.vz = Math.cos(c.a) * v0; c.w = 0; c.v = v0; c.rider = false; if (!c.t.fly) c.y = Math.max(0, t.ground(c.x, c.z)); c.st = 0; c.tilt = { y: c.y, vy: 0, p: 0, vp: 0, r: 0, vr: 0 }; c.wy = c.wy || [c.y, c.y, c.y, c.y]; c.ax = c.al = 0; this.kit = c.bike ? null : this.cabin(c); this.figures(); if (!c.bike) c.box = new Gearbox(c.ty, SPEC[c.ty].top * CAR.top);
    this.from = { p: G.cam.position.clone(), q: G.cam.quaternion.clone() }; this.in = slow ? -WALK - (jack ? PULL : 0) : 0; this.start = this.from; this.walked = slow; this.pre = -this.in; this.pull = null; this.out = null; this.head = { x: 0, z: 0 }; P.set('drive'); P.ground = null; P.riding = false; P.h = 1; P.skipRef = null; P.v.y = 0; P.flow = 0; this.gr = null; this.look = wrap(P.yaw - c.a - PI); if (Math.abs(this.look) > 2.2) this.look = Math.sign(this.look) * 2.2; this.lastYaw = null; this.quiet = 0.4; const A = G.arms; if (A?.cur && !A.busy) A.pick(A.cur);
    this.show(true); if (c.bike) { c.stood = false; c.thud = 0; this.moto.enter(c); this.moto.place(c); this.moto.sit(c); } else { this.place(); this.sit(); } G.audio?.engine?.(true, 0, 0, this.sound(c)); G.event(c.bike ? 'bikeOn' : 'carIn'); G.race.note(c, 1); if (jack && slow) this.seize(c); else if (jack) this.jacked(c, side); return true;
  }
  // ---- pulled out by the shoulders. The driver becomes a real person for it
  gang(c) { const G = this.G; return FAST.has(c.ty) && Math.random() < 0.35 && !G.race.on && G.gangs.list.length < G.gangs.max; }
  seize(c) {
    const G = this.G, [x, y, z] = eyeAt(c.ty), at = new V(x, y, z).applyMatrix4(this.mat), k = Math.cos(c.a), s = Math.sin(c.a), sd = sideOf(this.doorS), d = { x: k * sd, z: -s * sd }; let f = null, p = null; if (this.gang(c)) { f = G.gangs.add(at.x, c.y, at.z, c.a); G.foes.list.splice(G.foes.list.indexOf(f), 1); f.owner = c; } else p = G.peds.take({ x: at.x, y: c.y, z: at.z }, d); if (!f && !p) return; if (p) p.st = 'held'; this.pull = { f, p, h: (f || p).h, d, done: false }; this.pull.h.show(true); this.haul(0);
  }
  // u: how far, 0 sitting, 1 let go
  haul(dt) {
    const q = this.pull; if (!q || q.done) return; const c = this.car, h = q.h, u = clamp((this.in + PULL + 0.12) / (PULL * 0.7)), E = eyeAt(c.ty), s = sideOf(this.doorS), back = this.doorS === 'r' || this.doorS === 'l' ? gate(c.ty, this.doorS)[2] : -0.05, v = smooth(0.38, 0.86, u);
    if (v < 0.25) { h.pos.set(...E).applyMatrix4(this.mat); h.yaw = c.a; h.animate(dt, { idle: 'sit', speed: 0, face: c.a, dir: c.a, seat: { eye: h.pos, side: 'L', at: h.pos, w: 0 } }); }
    else { const a = v1.set(E[0], 0.05, E[2] - 0.1).applyMatrix4(this.mat), b = v2.set(s * (c.t.w / 2 + 0.75), 0, back).applyMatrix4(this.mat); h.pos.lerpVectors(a, b, v); if (back < -0.1) { /* over the seat first, then out by the rear door */ const o = v3.set(0, 0.2, back).applyMatrix4(this.mat); h.pos.set(a.x * (1 - v) ** 2 + 2 * o.x * v * (1 - v) + b.x * v * v, 0, a.z * (1 - v) ** 2 + 2 * o.z * v * (1 - v) + b.z * v * v); } h.pos.y = lerp(a.y, b.y, v); h.yaw = Math.atan2(-q.d.x, -q.d.z) + PI * (1 - v) * 0.4; h.tilt = -0.25 * (1 - v); h.animate(dt, { idle: 'cower', speed: 0, face: h.yaw, dir: h.yaw }); }
    if (u >= 1) this.letGo();
  }
  letGo() { const q = this.pull, G = this.G; if (!q || q.done) return; q.done = true; q.h.tilt = 0; q.h.pos.y = Math.max(0, G.traffic.ground(q.h.pos.x, q.h.pos.z)); G.race.tell('x', '', [q.h.pos.x, q.h.pos.y, q.h.pos.z, q.d.x, q.d.z]); if (q.p) G.peds.shoved(q.p, q.d); else { const f = q.f; f.home = { x: q.h.pos.x, y: q.h.pos.y, z: q.h.pos.z }; G.foes.list.push(f); f.h.play('getup', { in: 0.1 }); f.cd = 1.8; f.see = 1; } G.audio?.thud?.(q.h.pos); G.shake = Math.min(1, (G.shake || 0) + 0.2); }
  // one of a gang wants his car back: he comes to the door of a car that stands, and drags you out
  owner(dt) { const G = this.G, c = this.car, P = G.player; if (!c || this.guest || this.in < GET_IN + 0.5 || this.out || Math.abs(c.v) > 2.5) return; const f = G.gangs.list.find((q) => q.owner === c && !q.dead && q.h && q.h.over?.clip !== 'getup'); if (!f) return; f.cover = null; f.cvT = 1; f.adv = 1; const s = this.eye[0] > 0 ? 1 : -1, d = v1.set(s * (c.t.w / 2 + 0.5), 0, 0).applyMatrix4(this.mat), x = d.x - f.h.pos.x, z = d.z - f.h.pos.z, l = Math.hypot(x, z); if (l > 25) return; if (l > 0.7) { G.melee.shift(f, (x / l) * 3.6 * dt, (z / l) * 3.6 * dt); f.tug = 0; return; } if ((f.tug = (f.tug || 0) + dt) > 1.1) { f.tug = 0; G.hud.toast('He drags you out of the car', 2); P.hurt(8, 'gang'); this.exit(); } }
  // in through the window, and whoever drove lands in the road
  jacked(c, w) { const G = this.G, s = Math.sin(c.a), k = Math.cos(c.a), sd = this.doorS === 'L' ? 1 : -1; if (c.bike) { /* shoved out of the saddle, over the far side */ const d = { x: -k * sd, z: s * sd }, p = G.peds.take({ x: c.x + d.x * 0.75, y: Math.max(0, c.y || 0), z: c.z + d.z * 0.75 }, d); if (p) { G.peds.shoved(p, d); G.race.tell('x', '', [p.h.pos.x, p.h.pos.y, p.h.pos.z, d.x, d.z]); } G.audio?.thud?.(c); return; } { const ax = Math.abs(s) < 0.7, x = c.x + k * sd * c.t.w / 2, z = c.z - s * sd * c.t.w / 2, m = ax ? z : x; G.fx.shatter({ ax, n: ax ? x : z, a: m - 0.45, b: m + 0.45, y0: c.y + 0.85, y1: c.y + 1.25 }, { x: -k * sd * 2, z: s * sd * 2 }); } G.shake = Math.min(1, (G.shake || 0) + 0.4); if (w) { const dx = w.x - c.x, dz = w.z - c.z, l = Math.hypot(dx, dz) || 1; /* a fast car sometimes belongs to a gang: he gets up and fights */ if (this.gang(c)) { const f = G.gangs.add(w.x, w.y, w.z, Math.atan2(-dx, -dz)); f.owner = c; f.h.play('getup', { in: 0.05 }); f.cd = 1.8; f.see = 1; } else { G.peds.dragged(w, { x: dx / l, z: dz / l }); G.race.tell('x', '', [w.x, w.y, w.z, dx / l, dz / l]); } } }
  // a free place beside the car, the driver's side first
  way(c) { const door = this.guest && doorFor(c.ty, this.guest.n), back = door === 'T' ? -c.t.l / 2 + 0.3 : door === 'l' || door === 'r' ? -0.8 : 0, mine = this.guest && this.eye[0] > 0 ? -1 : 1, ph = this.G.phys, t = this.G.traffic, s = Math.sin(c.a), k = Math.cos(c.a), own = (b) => b.ref?.car === c; for (const out of [0.42, 0.7, 1.05, 1.6]) for (const [sd, us] of [...(door === 'T' ? [[0, [-1]]] : []), [-1, [0, -0.7, 0.7, -1.4, 1.4]], [1, [0, -0.7, 0.7, -1.4, 1.4]], [0, [-1, 1]]]) for (const u of us) { const f = sd ? u + back : u * ((c.hl || c.t.l / 2) + out), r = mine * sd * (c.t.w / 2 + out), x = c.x + s * f + k * r, z = c.z + k * f - s * r, y = (c.t.fly ? under(this, c).floor : Math.max(0, t.ground(x, z))) + 0.01; if (!ph.free(x - 0.31, y + 0.18, z - 0.31, x + 0.31, y + 1.82, z + 0.31)) continue; const dx = x - c.x, dz = z - c.z, l = Math.hypot(dx, dz); if (ph.ray({ x: c.x, y: c.y + 0.9, z: c.z }, { x: dx / l, y: 0, z: dz / l }, l, { pass: own })) continue; return { x, y, z, sd: mine * (sd || -1) }; } return null; }
  sound(c) { return c.bike ? 'bike' : c.ty === 'taxi' ? 'taxi' : 'car'; }
  ownDoor(w) { const d = this.guest && doorFor(this.car.ty, this.guest.n); return d && (d === 'T' || sideOf(d) === w.sd) ? d : d === 'l' || d === 'r' ? (w.sd > 0 ? 'l' : 'r') : w.sd > 0 ? 'L' : 'R'; }
  exit() {
    const G = this.G, P = G.player, c = this.car; if (!c || this.out) return false; if (c.bike) return this.moto.exit(); const sp = Math.abs(c.v), up = c.t.fly && aloft(this, c), w = up ? { x: c.x - Math.cos(c.a) * 1.7, y: c.y + 0.2, z: c.z + Math.sin(c.a) * 1.7, sd: -1 } : this.way(c); // out of a flying car you jump, and the wingsuit is yours
    if (sp > 6 || up) { // bail out: you leave with the car's speed and roll it off, the car brakes for itself
      if (!w) return false; const s = Math.sin(c.a), k = Math.cos(c.a), q = Math.min(1, 17 / Math.hypot(c.vx, c.vz)); const vx = c.vx * q, vz = c.vz * q; this.doorS = this.ownDoor(w); this.doorK = 1; this.release(); P.p.x = w.x; P.p.y = w.y + 0.25; P.p.z = w.z; P.v.x = vx + k * w.sd * 2.6; P.v.z = vz - s * w.sd * 2.6; P.v.y = 1.6; P.h = 1; P.peak = P.p.y; P.set('air'); this.bail = up ? 0 : 1; if (sp > 13 && !up) P.hurt(Math.min(30, (sp - 13) * 1.5), 'fall'); G.audio?.carDoor?.(); G.event('carOut', { n: sp }); G.camYaw = P.yaw; return true;
    }
    if (!w) { G.hud?.toast?.('No room to get out here', 1.6); return false; } this.out = { t: 0, x: w.x, y: w.y, z: w.z }; this.doorS = this.ownDoor(w); this.G.audio?.carDoor?.(); return true;
  }
  // a hard stop at speed, and nobody wears a belt: out through the windscreen, over the bonnet, with the speed the car had
  thrown(c) {
    const G = this.G, P = G.player, k = this.kn, s = Math.sin(c.a), q = Math.cos(c.a), f = k.px * s + k.pz * q; if (this.out || this.in < GET_IN || c.t.fly || f < 9 || k.nx * s + k.nz * q > -0.5) return false; const B = shell(c.ty), z = B.z1 + 0.15, x = c.x + s * z + q * this.eye[0], y = (c.y || 0) + B.waist(z) + 0.12, w = c.z + q * z - s * this.eye[0]; if (!G.phys.free(x - 0.3, y, w - 0.3, x + 0.3, y + 0.95, w + 0.3, (b) => b.ref?.car === c)) return false;
    const v = Math.min(f, 26), pane = { ax: Math.abs(s) > 0.7, y0: y - 0.1, y1: y + 0.6 }; pane.n = pane.ax ? x : w; pane.a = (pane.ax ? w : x) - 0.65; pane.b = pane.a + 1.3; G.fx.shatter(pane, { x: s * v * 0.7, z: q * v * 0.7 }); this.release(); Object.assign(P.p, { x, y, z: w }); Object.assign(P.v, { x: s * v * 0.82, y: 3.2 + v * 0.09, z: q * v * 0.82 }); P.h = 0.95; P.peak = y; P.set('air'); this.bail = 1; this.tumble = 1; P.hurt(8 + v * 0.7, 'car'); G.shake = 1; G.slowdown(0.45, 0.35); G.event('carOut', { n: v }); G.camYaw = P.yaw; return true;
  }
  // the dive button: head first off a moving bike, or out of the car as with the use button
  bailOut() { const c = this.car; if (!c) return false; return c.bike && Math.abs(c.v) > 4 && !this.out && this.in > 0.5 ? this.moto.leap(2) : this.exit(); }
  // the car is nobody's again. It stays where it is; if it still rolls it brakes by itself
  release() { const c = this.car, G = this.G; if (!c) return; this.road.drop(); if (this.pull && !this.pull.done) this.letGo(); this.pull = null; if (this.flap) this.flap.visible = false; if (this.out3 > 0) { this.out3 = 0; G.pipe.cut = G.pipe.reset = true; } this.ch = null; c.inside = false; if (this.doorK > 0.05 && !c.bike) { (c.dk ||= {})[this.doorS] = this.doorK; if (!(this.loose ||= []).includes(c)) this.loose.push(c); } if (this.guest) { this.guest = this.car = this.out = null; this.show(false); if (U.uSelf) U.uSelf.value = 1.15; G.audio?.engine?.(false, 0, 0, this.sound(c)); return; } this.car = null; this.out = null; if (this.kit && !c.bike) G.traffic.wreck.cabin(this.kit, null); G.race.note(c, 0); c.wy = null; c.box = null; this.glow.t = 0; if (c.bike) { c.inside = false; this.roll.push(c); } else if (c.t.fly || Math.abs(c.v) > 0.05) this.roll.push(c); else this.settle(c); this.show(false); if (U.uSelf) U.uSelf.value = 1.15; G.audio?.engine?.(false, 0, 0, this.sound(c)); G.audio?.skid?.(0); for (const l of this.lamp) l.t = 0; G.traffic.fit(c); }
  settle(c) { this.lay(c); if (c.sid) this.G.race.note(c, 0); }
  lay(c) { c.ghost = 0; c.vx = c.vz = c.v = c.w = 0; if (c.t.fly) { c.vy = 0; const h = c.home; if (Math.hypot(c.x - h.x, c.z - h.z) < 0.1) c.y = h.y ?? 0.155; return; } c.y = c.home && Math.hypot(c.x - c.home.x, c.z - c.home.z) < 0.6 ? 0.155 : Math.max(0, this.G.traffic.ground(c.x, c.z)); }
  // ---- every step of the world
  update(dt, I) {
    const G = this.G, P = G.player, c = this.car, t = G.traffic; this.hitT -= dt;
    if (c && P.state !== 'drive') this.release(); // a mission started, or you were put somewhere else
    if (this.tumble) { this.tumble = this.bail ? this.tumble + dt : 0; } if (this.bail) { if (P.state === 'air' && !P.dead) this.bail += dt; else { if (!P.dead && (P.state === 'ground' || P.state === 'slide')) { P.h = 1; P.clean = true; P.set('roll'); P.stats.rolls++; P.ev('roll', { fall: 1, clean: true }); } this.bail = 0; } }
    if (this.car) this.ride(dt, I || IN); this.owner(dt);
    for (let i = this.roll.length - 1; i >= 0; i--) { const q = this.roll[i]; let still = false; this.kn.v = 0; if (q.bike) still = this.moto.alone(q, dt); else { IN.th = 0; IN.br = 1; IN.steer = 0; IN.hand = 0; if (q.t.fly) { fly(this, q, dt, IN, SPEC[q.ty], false); still = !q.vy && q.y <= this.gap.floor + 0.02; } else { this.move(q, dt, IN); still = true; } } if (this.blow(q)) continue; this.people(q, dt); t.fit(q); this.bump(q); if (still && (q.bike || Math.hypot(q.vx, q.vz) < 0.15)) { this.roll.splice(i, 1); this.settle(q); t.fit(q); } }
    for (const q of t.parked) if (q.roll) { q.roll = false; if (!q.inside && !this.roll.includes(q)) { q.w = q.w || 0; this.roll.push(q); } }
    this.others(dt); this.wipers(dt); this.gps(this.car, dt);
    // cars the traffic has to watch for
    const o = t.obst; o.length = 0; for (const q of t.parked) if ((q.y || 0) < 2 && (q.inside || !q.home || Math.abs(q.x - q.home.x) + Math.abs(q.z - q.home.z) > 0.4)) o.push(q); if ((this.tidyT = (this.tidyT || 0) + dt) > 2) { this.tidyT = 0; this.tidy(o); } t.wreck.blocks(o); if (this.car && this.kit && !this.car.dead) t.wreck.cabin(this.kit, this.car); if (this.car?.wk) t.wreck.draw();
  }
  // Cars you left far behind, out of sight: they drive themselves, so they go back to their charging place or into the traffic
  tidy(o) { const G = this.G, t = G.traffic, P = G.player.p; for (const c of o) { if (c.inside || c.derby || this.roll.includes(c) || (c.sid && G.race.city) /* friends see it standing here */) continue; const d = Math.hypot(c.x - P.x, c.z - P.z), lane = t.ground(c.x, c.z) < 0.1; if (d < (lane ? 70 : 240) || (d < 300 && G.inView?.(c.x, 1, c.z))) continue; if (c.home) { if (this.broken(c) && !c.dead) { /* repaired while nobody looks */ if (c.wk) t.wreck.free(c.wk); c.dmg = 0; c.told = false; } const h = c.home; if (Math.hypot(h.x - P.x, h.z - P.z) < 60 || t.parked.some((q) => q !== c && Math.hypot(q.x - h.x, q.z - h.z) < 5.2)) continue; c.x = h.x; c.z = h.z; c.a = h.a; this.settle(c); t.fit(c); } else { const L = t.lanes.find((l) => l.i > 0 && l.i < 9 && !l.cars.some((q) => q.s * l.d < -t.E + 24) && Math.hypot((l.ax ? -t.E * l.d : l.c) - P.x, (l.ax ? l.c : -t.E * l.d) - P.z) > 120); if (!L) continue; t.parked.splice(t.parked.indexOf(c), 1); c.v = 8; t.join(c, L, -t.E * L.d); } break; } }
  ride(dt, I) {
    if (this.car.bike) return this.moto.ride(dt, I); let dt0 = dt; const G = this.G, P = G.player, c = this.car, was = this.in, t0 = this.in + this.pre; /* first the car stops, then you run to the handle no faster than people run */ if (this.in < 0 && !this.guest && t0 < 0.38) { if (Math.abs(c.v) > 0.8) { dt0 = 0; this.start.l = null; } else dt0 *= clamp(2 / Math.max(1, this.start.far || 1), 0.3, 1); } /* in from the other side you slide across to the wheel */ this.in += this.in >= 0 && this.in < GET_IN ? (this.walked ? dt / (this.doorS === 'T' || sideOf(this.doorS) === Math.sign(this.eye[0]) ? 1 : 1.4) : dt * QUICK) : dt0; if (this.in < 0) { if (was + this.pre < 0.45 && this.in + this.pre >= 0.45) G.audio?.click?.(0.5); if (this.pull) this.haul(dt); } if (this.out) { this.out.t += dt; if (this.out.t > GET_OUT) { this.leave(); return; } } this.doorK = c.dead ? 0 : openness(this.phase, this.walked ? this.pre : 0); if (!this.out && !this.slam && this.in > GET_IN) { this.slam = true; G.audio?.carDoor?.(); }
    if (this.guest) return this.along(dt, I);
    if (G.arms?.cur && !G.arms.busy) G.arms.pick(G.arms.cur); const on = this.in > 1.36 && !this.out && !P.dead; IN.th = IN.br = IN.steer = IN.hand = 0;
    // stick and keys: forward pulls, back brakes and then reverses
    const f = c.vx * Math.sin(c.a) + c.vz * Math.cos(c.a); if (on) { const y = Math.abs(I.my) < 0.08 ? 0 : I.my; if (y > 0) f < -0.6 ? (IN.br = y) : (IN.th = y); else if (y < 0) f > 0.6 ? (IN.br = -y) : (IN.th = y); IN.steer = clamp(I.mx, -1, 1); IN.hand = I.jumpHeld ? 1 : 0; } else IN.br = 1; IN.up = on ? (I.jumpHeld ? 1 : 0) - (I.downHeld ? 1 : 0) : 0;
    if (this.broken(c) && !c.dead) { IN.th = 0; IN.up = c.t.fly ? -1 : 0; if (!c.told) { c.told = true; G.hud.toast('The motor is finished. Find another car', 3); } }
    const safe = this.people(c, dt); if (safe > IN.br) { IN.br = safe; IN.th = 0; }
    this.kn.v = 0; const hit = c.dead ? 0 : c.t.fly ? fly(this, c, dt, IN, SPEC[c.ty], true) : this.road.fits(c) ? this.road.move(c, dt, IN, SPEC[c.ty] || SPEC.pod, CAR, WEIGHT[c.ty] || 1) : this.move(c, dt, IN); G.traffic.fit(c); const broke = !c.dead && this.blow(c); this.kitT = (this.kitT || 0) + dt;
    if (broke || (hit > 1.6 && (this.hitT <= 0 || hit > 8))) { this.hitT = 0.3; G.event('carHit', { n: hit }); G.audio?.crash?.(clamp(hit / 18)); G.shake = Math.min(1, (G.shake || 0) + clamp(hit / 12) * 0.9); if (hit > 6) P.hurt(Math.min(34, (hit - 6) * 1.3), 'car'); if (!this.car || P.dead) return; if (hit > 11 && this.thrown(c)) return; }
    { const b = c.box; b.step(dt, c.v, IN.th, IN.br, on); if (b.nod) { c.tilt.vp += b.nod * (b.nod > 0 ? 0.075 * IN.th : 0.03); G.audio?.gear?.(b.nod, this.sound(c)); G.event('gear', { g: b.g, up: b.nod > 0 }); } }
    if (this.road.c === c) this.kerb(c); else if (!c.t.fly) this.suspend(c, dt); this.place(); this.hands(dt); this.sit(); this.gaze(dt, I); this.lights(); const load = Math.abs(IN.th); G.audio?.engine?.(true, Math.abs(c.v), load, this.sound(c), c.box); const sk = clamp((c.slip - 0.12) * 3) * smooth(2, 6, Math.hypot(c.vx, c.vz)); if (sk > 0.02 || this.skd) G.audio?.skid?.(sk); this.skd = sk > 0.02; this.readout(c);
  }
  // what the last step knocked against goes to the wreck: dents, loose panels, or the end of the car. True when it fell apart
  blow(c) { const k = this.kn; if (k.v < 2.2) return false; const y = (c.y || 0) + 0.55; c.pv = { x: k.px, z: k.pz }; const r = this.G.traffic.wreck.crash(c, { x: k.x, y, z: k.z }, { x: k.nx, y: 0, z: k.nz }, k.v); c.pv = null; return r; }
  // the car around you broke apart: you end up standing beside it, on free ground
  wrecked(c) {
    const G = this.G, t = G.traffic; if (this.car !== c) return; let w = this.way(c); for (let r = 2; !w && r < 9; r += 0.7) for (let i = 0; i < 12 && !w; i++) { const a = c.a + 0.3 + (i / 12) * PI * 2, x = c.x + Math.sin(a) * r, z = c.z + Math.cos(a) * r, y = Math.max(0, t.ground(x, z)) + 0.01; if (G.phys.free(x - 0.31, y + 0.18, z - 0.31, x + 0.31, y + 1.82, z + 0.31) && !G.phys.ray({ x: c.x, y: 0.9, z: c.z }, { x: Math.sin(a), y: 0, z: Math.cos(a) }, r, { pass: (b) => b.k === 'car' })) w = { x, y, z, sd: -1 }; } w ||= { ...G.safe, sd: -1 };
    this.show(false); t.wreck.cabin(this.kit, null); this.doorK = 0; this.slam = true; this.out = { t: 0, x: w.x, y: w.y, z: w.z }; this.doorS = w.sd > 0 ? 'L' : 'R'; this.in = Math.max(this.in, GET_IN);
  }
  leave() { const P = this.G.player, o = this.out, bike = this.car.bike; P.p.x = o.x; P.p.y = o.y; P.p.z = o.z; P.v.x = P.v.y = P.v.z = 0; P.h = 1.8; P.eye = 1.66; P.eyeLag = 0; P.dip = P.dipV = 0; P.tilt = 0; P.peak = o.y; P.flow = 0; P.set('ground'); this.release(); this.G.camYaw = P.yaw; this.G.camPit = P.pitch; this.G.event(bike ? 'bikeOff' : 'carOut', { n: 0 }); }
  // ---- the car itself, as long as Jolt (chassis.js) is not there: two axles, tyres with a limit, weight that moves about. Returns the hardest knock of this step
  move(c, dt, I) {
    if (c.bike) return this.moto.move(c, dt, I); const S = SPEC[c.ty] || SPEC.pod, wz = c.t.wz, L = wz[1] - wz[0], b = L / 2, wet = this.G.wx?.wet || 0, mu = 0.97 * CAR.grip * (S.grip || 1) * (1 - 0.38 * wet), n = Math.max(1, Math.ceil(dt * 120 - 0.01)), h = dt / n; let knock = 0; const box = this.gather(c, dt);
    const sp0 = Math.hypot(c.vx, c.vz), slow = 1 - smooth(7, 24, sp0), hold = mu * (1 + 0.6 * slow); /* tight and light in the hand at low speed, heavy at high speed */ const reach = Math.min(0.56 + 0.14 * slow, Math.atan((L * GR * hold) / Math.max(sp0 * sp0, 1)) + 0.05 + 0.02 * wet + clamp(Math.abs(c.drift || 0) - 0.08, 0, 0.34)); c.st = c.st ?? 0; /* hands off, the front wheels follow the slide by themselves, which straightens the car */ const want = clamp(-I.steer + (I.hand ? 0 : clamp((c.drift || 0) / reach, -1, 1) * 0.8 * smooth(0.06, 0.2, Math.abs(c.drift || 0)) * (1 - 0.6 * Math.abs(I.steer))), -1, 1), rate = (Math.abs(want) < Math.abs(c.st) || want * c.st < 0 ? 7 : lerp(2.6, 6.5, slow)) * (I.soft || 1); c.st += clamp(want - c.st, -rate * dt, rate * dt); c.w = c.w || 0; let axs = 0, als = 0; c.slip = 0;
    for (let i = 0; i < n; i++) {
      const s = Math.sin(c.a), k = Math.cos(c.a); let f = c.vx * s + c.vz * k, l = c.vx * k - c.vz * s; const d = (c.steer = c.st * reach), v = Math.abs(f), g0 = Math.sign(f);
      let pull = 0, stop = 0; if (I.th > 0) pull = S.A0 * CAR.pull * I.th * Math.max(0, 1 - Math.pow(v / (S.top * CAR.top), 2)); else if (I.th < 0) pull = S.A0 * 0.7 * I.th * Math.max(0, 1 - v / 8); else stop = 0.5; pull = clamp(pull, -mu * GR * 0.55, mu * GR * (S.push || 0.55)) * (c.box ? c.box.k : 1); stop += I.br * mu * GR * 0.985 * CAR.brake + I.hand * mu * GR * 0.30; stop = Math.min(stop, mu * GR * Math.max(1, CAR.brake)) + 0.00035 * v * v * (I.th > 0 ? 0 : 1);
      const ax = pull - g0 * stop, Nf = GR * 0.5 - (ax * 0.48) / L, Nr = GR * 0.5 + (ax * 0.48) / L, kin = 1 - smooth(3, 8, v);
      const pw = I.th > 0 ? clamp(pull / (mu * GR * (S.push || 0.55) * 1.02)) : 0, tail = (1 - 0.70 * I.hand) * (1 - (0.34 - 0.24 * wet) * pw * pw * smooth(2, 7, v)); const af = Math.atan2(l + b * c.w, Math.max(v, 0.5)) - d * (g0 || 1), ar = Math.atan2(l - b * c.w, Math.max(v, 0.5)), use = Math.min(0.94, Math.abs(ax) / (mu * GR)), left = Math.sqrt(1 - use * use * 0.82);
      let Ff = -tyre(af) * hold * Nf * left, Fr = -tyre(ar) * hold * Nr * left * tail; c.drift = v > 4 ? Math.atan2(l, v) : 0; if (kin > 0) { Ff *= 1 - kin; Fr *= 1 - kin; } c.slip = Math.max(c.slip, Math.abs(ar) * (1 - kin), Math.abs(af) * 0.7 * (1 - kin), I.br > 0.9 && v > 6 ? 0.2 + 0.1 * wet : 0, I.hand && v > 3 ? 0.35 : 0, pw > 0.9 && v < 7 && v > 0.6 ? 0.17 : 0);
      const f1 = f + ax * h, stopped = stop > 0 && Math.abs(pull) < 0.01 && f1 * f <= 0; f = stopped ? 0 : f1; l += (Ff * Math.cos(d) + Fr) * h; c.w += ((b * Ff * Math.cos(d) - b * Fr) * CAR.turn / S.turn - c.w * (0.55 + 1.5 * smooth(0.25, 0.8, Math.abs(ar)) * (1 - I.hand))) * h;
      if (kin > 0) { const q = 1 - Math.exp(-14 * kin * h); l -= l * q; c.w += ((f * Math.tan(d)) / L - c.w) * (1 - Math.exp(-18 * kin * h)); } if (stopped && Math.abs(l) < 0.4) { l = 0; c.w *= 0.8; }
      c.vx = f * s + l * k; c.vz = f * k - l * s; c.a += c.w * h; c.x += c.vx * h; c.z += c.vz * h; axs += ax; als += Ff + Fr + f * c.w * kin; c.spin += ((I.hand ? 0 : f) * h) / c.t.wr; knock = Math.max(knock, this.meet(c, box)); c.v = f; }
    if (c.a > PI * 4 || c.a < -PI * 4) c.a = wrap(c.a); c.ax = damp(c.ax || 0, axs / n, 14, dt); c.al = damp(c.al || 0, als / n, 12, dt); return knock;
  }
  // everything solid within reach during this step
  gather(c, dt) { const m = Math.hypot(c.vx, c.vz) * dt + c.hl + 0.25, y = c.y || 0, L = this.G.phys.gather(c.x - m, y + 0.34, c.z - m, c.x + m, y + 1.25, c.z + m, (this.L ||= { a: [], n: 0, reset() { this.n = 0; return this; }, push: this.G.phys.L.push })), o = this.touches; o.length = 0; for (let i = 0; i < L.n; i++) { const b = L.a[i]; if (b.y1 < y + 0.36 || b.y0 > y + 1.2 || (b.k === 'car' && b.ref.car === c)) continue; b.gone = false; o.push(b); } return o; }
  // the car as round posts along its edge: push out of what they touch and take the knock
  meet(c, box) {
    if (!box.length) return 0; const r = 0.34, w = c.t.w / 2 - r, e = c.hl - r; let worst = 0; const inert = (SPEC[c.ty]?.turn || 1.8) * 1.6; // a knock turns it less than it stops it
    for (let i = 0; i < 10; i++) {
      const u = i < 8 ? (((i >> 1) - 1.5) / 1.5) * e : i === 8 ? e : -e, q = i < 8 ? (i & 1 ? w : -w) : 0;
      for (let j = 0; j < box.length; j++) { const b = box[j]; if (b.gone || b.ref?.car?.dead) continue; const s = Math.sin(c.a), k = Math.cos(c.a), px = c.x + s * u + k * q, pz = c.z + k * u - s * q; if (px < b.x0 - r || px > b.x1 + r || pz < b.z0 - r || pz > b.z1 + r) continue;
        let nx = px - clamp(px, b.x0, b.x1), nz = pz - clamp(pz, b.z0, b.z1), d = Math.hypot(nx, nz), dep; if (d >= r) continue;
        if (d > 1e-5) { nx /= d; nz /= d; dep = r - d; } else { const a0 = px - b.x0, a1 = b.x1 - px, a2 = pz - b.z0, a3 = b.z1 - pz, m = Math.min(a0, a1, a2, a3); nx = m === a0 ? -1 : m === a1 ? 1 : 0; nz = nx ? 0 : m === a2 ? -1 : 1; dep = m + r; }
        const rx = px - nx * r - c.x, rz = pz - nz * r - c.z, moving = b.k === 'car' ? b.ref : null, m2 = moving ? WEIGHT[moving.car.ty] || 1 : 1, part = moving ? m2 / (m2 + (WEIGHT[c.ty] || 1)) : 1, vx = c.vx + c.w * rz - (moving ? moving.vx : 0), vz = c.vz - c.w * rx - (moving ? moving.vz : 0), vn = vx * nx + vz * nz;
        if (BREAK[b.k] && b.ref?.brk && this.G.world.breaks.hit(b.ref, c.vx, c.vz, this.G)) { b.gone = true; const q = BREAK[b.k][0]; c.vx *= q; c.vz *= q; worst = Math.max(worst, 2.4); continue; }
        if ((b.k === 'glass' || b.k === 'partition') && vn < -5) { this.G.breakPane?.(b, { x: c.vx, y: 0, z: c.vz }); this.G.event?.('smash', { sp: -vn }); b.gone = true; c.vx *= 0.88; c.vz *= 0.88; worst = Math.max(worst, 3); continue; }
        c.x += nx * dep; c.z += nz * dep; if (vn >= 0) continue; { const K = this.kn, kv = -vn * (moving ? 0.6 : 1); if (kv > K.v) { K.v = kv; K.x = px - nx * r; K.z = pz - nz * r; K.nx = nx; K.nz = nz; K.px = c.vx; K.pz = c.vz; } } const arm = rz * nx - rx * nz, J = (-(1 + (vn < -2 ? 0.16 : 0)) * vn) / (1 + (arm * arm) / inert) * (moving ? Math.min(1, 1.25 * part) : 1); let fx = nx * J, fz = nz * J; const tx = -nz, tz = nx, vt = vx * tx + vz * tz, F = -Math.sign(vt) * Math.min(Math.abs(vt), J * 0.3); fx += tx * F; fz += tz * F; c.vx += fx; c.vz += fz; c.w += (rz * fx - rx * fz) / inert; worst = Math.max(worst, -vn * (moving ? 0.6 : 1)); if (moving && vn < -0.8) this.G.traffic.hit(b.ref.car, -nx, -nz, Math.min(3.5, -vn * 0.6 * (1 - part))); /* by weight: a parked car gives half a metre or so */ if (moving && vn < -3 && !b.ref.car.inside) this.G.traffic.wreck.crash(b.ref.car, { x: px - nx * r, y: (c.y || 0) + 0.55, z: pz - nz * r }, { x: -nx, y: 0, z: -nz }, -vn * (c.bike ? 0.35 : 0.72)); }
    } return worst;
  }
  // a rolling car moves you aside
  bump(c) { const P = this.G.player, p = P.p; if (P.state === 'drive' || p.y > c.y + 1.2) return; const s = Math.sin(c.a), k = Math.cos(c.a), dx = p.x - c.x, dz = p.z - c.z, f = dx * s + dz * k, r = dx * k - dz * s, w = c.t.w / 2 + 0.33; if (Math.abs(f) > c.hl + 0.33 || Math.abs(r) > w) return; const m = (r < 0 ? -1 : 1) * (w - Math.abs(r)); this.G.phys.move(p, 0.3, P.h, k * m, 0, -s * m, { skip: (b) => b.k === 'car' }); }
  // No passer-by is ever run over. People see the car coming and step out of its way; the car brakes for those who cannot. Returns how hard it wants to brake, 0 to 1
  people(c, dt) {
    const G = this.G, s = Math.sin(c.a), k = Math.cos(c.a), f0 = c.vx * s + c.vz * k, dir = f0 < 0 ? -1 : 1, v = Math.abs(f0), w = c.t.w / 2, mu = 1 - 0.38 * (G.wx?.wet || 0); let br = 0;
    const one = (p, h) => { const o = h.pos; if (Math.abs(o.y - c.y) > 1.6) return; const dx = o.x - c.x, dz = o.z - c.z; if (Math.abs(dx) > 40 || Math.abs(dz) > 40) return; const f = (dx * s + dz * k) * dir, r = dx * k - dz * s, gap = f - c.hl, turn = v > 1 ? ((c.w || 0) / v) * f * f * 0.5 * dir : 0, side = r - turn, clear = w + 0.42;
      if (Math.abs(f) < c.hl + 0.3 && Math.abs(r) < w + 0.28) { const m = Math.min(w + 0.3 - Math.abs(r), 14 * dt + 0.02), e = (r < 0 ? -1 : 1) * m; o.x += k * e; o.z -= s * e; if (v > 1) br = 1; return; } // too close: a quick hop to the side
      const quick = v * dt * 2 + 0.3; if (gap > -0.4 && gap < quick && Math.abs(r) < w + 0.1) { const q = clamp((gap - 0.08) / quick); c.vx *= q; c.vz *= q; br = 1; } // the last safeguard: it stops dead
      if (gap > 0 && gap < v * 0.4 && Math.abs(side) < clear) { const m = Math.min(clear - Math.abs(side), 11 * dt), e = (side < 0 ? -1 : 1) * m; if (G.phys.free(o.x + k * e * 9 - 0.2, o.y + 0.4, o.z - s * e * 9 - 0.2, o.x + k * e * 9 + 0.2, o.y + 1.5, o.z - s * e * 9 + 0.2)) { o.x += k * e; o.z -= s * e; } }
      if (v < 0.8 || gap < -0.5 || gap > v * 1.7 + 3 || Math.abs(side) > clear) return;
      if (p && !p.far && p.st !== 'down') { const up = p.st === 'dodge' && p.jumpT > 0; if (!up) { let e = side < 0 ? -1 : 1; const need = clear + 0.35 - Math.abs(side), at = (q) => G.phys.free(o.x + k * q - 0.25, o.y + 0.4, o.z - s * q - 0.25, o.x + k * q + 0.25, o.y + 1.6, o.z - s * q + 0.25); let m = need; if (!at(e * m)) { const m2 = clear + 0.35 + Math.abs(side); if (at(-e * m2)) { e = -e; m = m2; } else m = 0.2; } p.st = 'dodge'; p.t = 0; p.jumpT = 0.5; p.ex = (k * e * m) / 0.765; p.ez = (-s * e * m) / 0.765; p.dodged = true; if (h.play) h.play('hitchest', { upper: true, speed: 0.7 }); G.peds.say?.(p, 'dodge'); G.event('pedDodge'); } else p.jumpT -= dt; }
      const room = Math.max(0.05, gap - 1.1), need = (v * v) / (2 * room * mu * GR); if (need > 0.5 || gap < 1.6) br = Math.max(br, clamp(need * 1.15)); };
    for (const p of G.peds?.list || []) if (!p.far && p.h) one(p, p.h); return br; /* gangs and wardens do not get this courtesy: foes.js, run() */
  }
  // a kerb or a hole under a wheel
  kerb(c) { if (c.jump < 0.035 || Math.abs(c.v) < 2 || this.bumpT > this.G.time) return; this.bumpT = this.G.time + 0.25; this.G.shake = Math.max(this.G.shake || 0, clamp(Math.abs(c.v) / 26) * 0.3); this.G.audio?.thud?.(c); }
  // springs: the body dips, leans and rides up kerbs
  suspend(c, dt) {
    const t = this.G.traffic, z = c.tilt, S = SPEC[c.ty], s = Math.sin(c.a), k = Math.cos(c.a), wz = c.t.wz, w = c.t.tr / 2 - 0.1, y = c.wy; let bump = 0; for (let i = 0; i < 4; i++) { const u = wz[i >> 1], q = i & 1 ? -w : w, g = Math.max(0, t.ground(c.x + s * u + k * q, c.z + k * u - s * q)), d = g - y[i]; if (Math.abs(d) > 0.05) bump = Math.max(bump, Math.abs(d)); y[i] += clamp(d, -1.6 * dt, Math.max(1.2, Math.abs(c.v)) * 0.55 * dt); }
    const L = wz[1] - wz[0], hy = (y[0] + y[1] + y[2] + y[3]) / 4, hp = Math.atan2((y[0] + y[1] - y[2] - y[3]) / 2, L), hr = Math.atan2((y[0] + y[2] - y[1] - y[3]) / 2, w * 2), n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n, tp = hp - clamp(c.ax, -11, 7) * 0.0098, tr = hr + clamp(c.al, -11, 11) * S.roll * 1.45; z.vy += Math.sin(this.G.time * 23 + c.x) * Math.sin(this.G.time * 14.3) * smooth(4, 30, Math.abs(c.v)) * 1.6 * dt; /* it dives, squats and leans on soft springs, and the road is never quite flat */
    for (let i = 0; i < n; i++) { z.vy += ((hy - z.y) * 170 - z.vy * 21) * h; z.y += z.vy * h; z.vp += ((tp - z.p) * 52 - z.vp * 8.6) * h; z.p += z.vp * h; z.vr += ((tr - z.r) * 44 - z.vr * 7.8) * h; z.r += z.vr * h; } c.y = z.y; if (bump > 0.05 && Math.abs(c.v) > 2 && !(this.bumpT > this.G.time)) { this.bumpT = this.G.time + 0.25; this.G.shake = Math.max(this.G.shake || 0, clamp(Math.abs(c.v) / 26) * 0.42); this.G.audio?.thud?.(c); }
  }
  place(c = this.car, K = this.kit) { this.mat = this.own ||= new T.Matrix4(); this.q ||= new Q(); this.set(c, K, this.mat, this.q); if (this.digits && c.inside) { this.digits.matrix.copy(this.mat); this.digits.matrixWorld.copy(this.mat); } }
  // a car made of separate parts, with every door as far open as those who use it have it. Yours goes by your own time, the others by what they say (c.dk)
  set(c, K, m, q) {
    const z = c.tilt; q.setFromEuler(e1.set(z?.p || 0, c.a, z?.r || 0, 'YXZ')); m.compose(v1.set(c.x, z ? z.y : c.y, c.z), q, v2.set(1, 1, 1)); for (const o of [K.hull, K.panes]) if (o) { o.matrix.copy(m); o.matrixWorld.copy(m); } K.wheel.matrix.multiplyMatrices(m, K.base).multiply(M1.makeRotationZ(this.turned(c))); K.wheel.matrixWorld.copy(K.wheel.matrix);
    for (const n in K.doors) this.swingDoor(K, n, Math.max(c.dk?.[n] || 0, c === this.car && n === this.doorS ? this.doorK : 0), m);
  }
  // turn a door about its hinge at the front. Scissors: the back edge goes up. The tailgate: up about the edge of the roof
  swingDoor(K, n, k, m = this.mat) {
    const D = K.doors[n], s = sideOf(n), tail = n === 'T', up = K.up && !tail; if (tail) M1.makeRotationX(k * 1.45); else if (up) M1.makeRotationX(k * 1.15).premultiply(M2.makeRotationY(-s * k * 0.16)); else M1.makeRotationY(-s * k * SWING);
    const x = tail ? 0 : D.x, y = tail ? K.top : up ? 0.55 : 0, z = tail ? K.back : D.z; M2.makeTranslation(x, y, z).multiply(M1).multiply(M1.makeTranslation(-x, -y, -z)).premultiply(m); for (const o of D.m) if (o) { o.matrix.copy(M2); o.matrixWorld.copy(M2); }
  }
  // ---- every other car with a door open: friends getting in and out, and doors falling shut behind them. Those are drawn from parts too
  others(dt) {
    const G = this.G, R = G.race, T0 = G.traffic, use = new Map(); if (R.city) for (const f of R.list) { const c = f.st === 'drive' && f.rides(); if (c && !c.bike && f.door) { if (!use.has(c)) use.set(c, {}); use.get(c)[f.door] = Math.max(use.get(c)[f.door] || 0, openness(f.q, f.pre)); } }
    for (const c of [...use.keys(), ...(this.loose ||= [])]) { if (this.loose.includes(c) && use.has(c)) this.loose.splice(this.loose.indexOf(c), 1); }
    for (const c of [...use.keys(), ...this.loose]) {
      const w = use.get(c) || {}, k = (c.dk ||= {}); let most = 0; for (const n of DOORS) { k[n] = w[n] !== undefined ? w[n] : Math.max(0, (k[n] || 0) - dt / 0.3); most = Math.max(most, k[n]); }
      if (c === this.car) { if (!use.has(c) && !most) this.loose.splice(this.loose.indexOf(c), 1); continue; } const on = most > 0.001 && !c.wk && !c.dead && Math.hypot(c.x - G.player.p.x, c.z - G.player.p.z) < 90;
      if (on) { if (!c.parts) { let i = 1; while (T0.parked.concat(T0.friends || []).some((q) => q.parts === '#' + i && q.key === c.key)) i++; c.parts = '#' + i; } const K = this.cabin(c, c.parts); if (!c.shut) this.show(true, K); c.shut = true; this.set(c, K, (this.om ||= new T.Matrix4()), (this.oq ||= new Q())); } else { this.fold(c); if (!use.has(c)) this.loose.splice(this.loose.indexOf(c), 1); }
    }
    for (const c of this.had || []) if (!use.has(c) && !this.loose.includes(c)) { if (Object.values(c.dk || {}).some((v) => v > 0) && (T0.parked.includes(c) || T0.friends?.includes(c))) this.loose.push(c); else this.fold(c); } this.had = [...use.keys()];
  }
  // ---- wipers: two arms on the windscreen of every car near you. They rest at its foot and sweep in the rain, and what they swept stays clear for a moment (rainPane in walls.js)
  wipers(dt) {
    const G = this.G, P = G.player.p, rain = G.wx?.rain || 0, on = rain > 0.04; this.wipeT = (this.wipeT || 0) + dt; if (!this.arms2) { const g = new MB(80); g.mat(BLACK, 0.5, 0, 0, 'plastic').box(-0.009, 0, 0.012, 0.009, 0.62, 0.028).box(-0.006, 0.14, -0.004, 0.006, 1, 0.012).tube([0, 0, -0.01], [0, 0, 0.034], 0.02, 0.018, 8, 1); const m = (this.arms2 = new T.InstancedMesh(g.geo(), worldI, 96)); m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); G.world.add(m, { cast: false }); }
    const M = this.arms2, A = new T.Matrix4(), C = new T.Matrix4(), Z = new T.Matrix4(); let n = 0; const put = (c, B) => { const F = screen(c.ty), ph = ((this.wipeT / WIPE + (c.inside ? 0 : (Math.abs(c.home?.x || c.off || 0) * 7.3) % 1)) % 1), go = on && (c.inside || Math.abs(c.v) > 0.05 || c.who), a = SWEEP[0] + (SWEEP[1] - SWEEP[0]) * (go ? 0.5 - 0.5 * Math.cos(ph * PI * 2) : 0); for (const s of [1, -1]) { if (n > 95) return; Z.makeRotationZ(PI / 2 - a).scale(v1.set(1, F.L, 1)); A.makeBasis(F.x, F.y, F.n).setPosition(F.o.x + s * F.p, F.o.y, F.o.z); C.multiplyMatrices(B, A).multiply(Z); M.setMatrixAt(n++, C); } return go ? ph : -1; };
    const c = this.car, own = c && !c.bike && !c.dead && c.inside && this.mat; let ph = -1; if (own && !c.wk?.gone) ph = put(c, this.mat); const at = new T.Matrix4(); for (const l of [G.traffic.cars, G.traffic.parked, G.traffic.friends || []]) for (const q of l) { if (q === c || q.bike || q.dead || q.wk || Math.abs(q.x - P.x) > 38 || Math.abs(q.z - P.z) > 38) continue; put(q, at.makeRotationY(q.a).setPosition(q.x, q.y || 0, q.z)); } M.count = n; M.instanceMatrix.needsUpdate = true;
    const show = !!(own && on && !c.wk && OUTLINE[c.ty]); if (show) { const K = (this.wet3 ||= {}), F = screen(c.ty); if (!K[c.ty]) { K[c.ty] = G.world.add(new T.Mesh(screenGeo(c.ty), rainPane), { cast: false }); K[c.ty].frustumCulled = false; K[c.ty].matrixAutoUpdate = K[c.ty].matrixWorldAutoUpdate = false; K[c.ty].renderOrder = 12; } const e = K[c.ty]; e.matrix.copy(this.mat); e.matrixWorld.copy(this.mat); rainPane.uniforms.uWp.value.set(ph, F.L, F.p, -smooth(6, 22, Math.abs(c.v)) * 2.2 + 0.25); this.wetNow = e; } for (const k in this.wet3 || {}) this.wet3[k].visible = show && this.wet3[k] === this.wetNow;
  }
  fold(c) { if (c.parts) { this.show(false, this.cabin(c, c.parts)); c.parts = null; } c.shut = false; }
  turned(c) { return -1.7 * Math.tanh((c.steer || 0) * 2.3); } // steering wheel, clockwise when you steer right: quick about the middle, a good quarter turn at the lock, so that both hands can stay where they hold it
  // the player sits in the car: feet on its floor, moving at its speed
  sit() { const c = this.car, P = this.G.player, E = this.eye; v1.set(E[0], 0.24, E[2] - 0.08).applyMatrix4(this.mat); P.p.x = v1.x; P.p.y = v1.y; P.p.z = v1.z; P.v.x = c.vx; P.v.y = 0; P.v.z = c.vz; P.peak = P.p.y; P.h = 1; this.seat.copy(v1); }
  // looking around: the mouse turns the view inside the car, and it drifts back to the road
  gaze(dt, I) {
    const P = this.G.player, c = this.car, base = c.a + PI, seen = this.lastYaw === null ? 0 : wrap(P.yaw - this.lastYaw); this.look = this.out3 > 0 ? wrap(this.look + seen) : clamp(this.look + seen, -2.6, 2.6); const pit = P.pitch - (this.lastPit ?? P.pitch); if (Math.abs(seen) + Math.abs(pit) > 0.0004) this.quiet = 0.9; else this.quiet -= dt; void I;
    const k = this.quiet > 0 ? 0 : Math.min(1, 0.25 + Math.abs(c.v) / 9), going = this.walked && this.in < GET_IN, aim = this.out3 > 0 ? -0.13 : (this.G.W < this.G.H ? -0.04 : -0.125) - (c.bike ? 0.165 : 0); this.look = damp(this.look, 0, going && this.quiet <= 0 ? 2.4 * smooth(0.2, 0.8, this.in) : 2.6 * k, dt); P.pitch = clamp(damp(P.pitch, aim, 2.2 * k, dt), -1.0, this.out3 > 0 ? 0.35 : 0.75); P.yaw = wrap(base + this.look); this.lastYaw = P.yaw; this.lastPit = P.pitch;
  }
  // ---- the camera behind the car. It hangs back a little: it follows where the car goes and not where its nose points, so a slide shows the side of the car
  swap() { const S = this.G.set; S.chase = S.chase === false; this.G.save(); this.G.hud.toast(S.chase ? 'View from behind' : 'First person view', 1.6); }
  chase(v, dt) {
    const G = this.G, c = this.car, P = G.player, B = G.body, on = G.set.chase !== false && this.in > (c.bike ? 0.02 : this.walked && !this.guest ? 0.05 - this.pre : GET_IN) && !P.dead, was = this.out3; this.out3 = clamp(was + (on ? dt : -dt) / 0.45); const k = smooth(0, 1, this.out3), far = this.out3 > 0.12;
    if ((was > 0.12) !== far) G.pipe.reset = true; B.whole(far); if (this.glass3) this.glass3.visible = false; if (!this.out3) { this.ch = null; return; }
    const sp = Math.hypot(c.vx, c.vz), m = G.set.motion ?? 1, nose = c.a, go = c.v > 3 ? Math.atan2(c.vx, c.vz) : nose, mid = nose + clamp(wrap(go - nose), -0.7, 0.7) * 0.55 * smooth(3, 9, sp); let q = this.ch;
    if (!q) this.beside = this.in < GET_IN ? 1 : 0; if (!q) q = this.ch = { yaw: nose, d: 0, y: c.y, ax: 0 }; q.yaw = wrap(q.yaw + wrap(mid - q.yaw) * (1 - Math.exp(-(2.6 + sp * 0.11) * dt))); q.y = damp(q.y, c.y, 9, dt); q.ax = damp(q.ax, clamp(c.ax || 0, -9, 7), 4, dt);
    const h = c.bike ? 1.15 : c.t.h * 0.78, want = (c.bike ? 3.5 : c.t.l * 0.5 + (c.t.fly ? 4.2 : 3.0)) + q.ax * 0.11 * m + smooth(5, 38, sp) * 0.7, side = (!c.bike && !this.walked) || this.guest ? 0 : (this.beside = damp(this.beside, this.in < (c.bike ? 0.5 : GET_IN - 0.35) || this.out ? 1 : 0, 3.2, dt)) * sideOf(this.doorS), yaw = q.yaw + PI + this.look * (1 - Math.abs(side)) - side * (c.bike ? 0.9 : 0.72), pit = lerp(clamp(P.pitch, -1, 0.35), -0.2, Math.abs(side)), cp = Math.cos(pit), fx = -Math.sin(yaw) * cp, fy = Math.sin(pit), fz = -Math.cos(yaw) * cp;
    const o = { x: c.x, y: q.y + h + 0.35, z: c.z }, hit = G.phys.ray(o, { x: -fx, y: -fy, z: -fz }, want + 0.35, { pass: (b) => b.k === 'lamp' || b.k === 'car' || b.k === 'rail' || b.k === 'trunk' || b.ref?.car }), room = Math.max(1.2, (hit ? hit.t : want + 0.35) - 0.35); q.d = q.d === 0 || room < q.d ? Math.min(room, q.d || room) : damp(q.d, room, 3, dt);
    const T0 = G.time, sk = (G.shake || 0) ** 2 * m, n = (i) => Math.sin(T0 * (31 + i * 7) + i * 2) * Math.sin(T0 * (17 + i * 5) + i), buzz = smooth(22, 40, sp) * 0.006 * m; v1.set(o.x - fx * q.d, Math.max(o.y - fy * q.d, G.traffic.ground(c.x, c.z) + 0.4), o.z - fz * q.d); v1.y += n(1) * (0.12 * sk + buzz); v1.x += n(2) * 0.1 * sk; q2.setFromEuler(e1.set(pit - 0.02 + n(3) * 0.02 * sk, yaw, clamp((c.al || 0) * -0.0016, -0.018, 0.018) * m + n(4) * 0.02 * sk, 'YXZ'));
    v.position.lerp(v1, k); v.quaternion.slerp(q2, k); v.fov = lerp(v.fov, (G.W < G.H ? 74 : 62) + smooth(10, 40, sp) * 10 * m, k); if (far && U.uSelf) U.uSelf.value = q.d + c.t.l * 0.5 + 0.3; if (far && !c.bike) this.windows(c);
  }
  // the glass of the car, which you only see from outside: from the seat it would wash out the road
  windows(c) { const K = this.kit; if (!K) return; if (!K.front) { const g = new MB(60); g.mat([0.7, 0.85, 0.9], 0.1); const S = SPEC[c.ty], B = shell(c.ty), z1 = B.z1, hz = S.head, zm = lerp(z1, hz, 0.42), Pp = (z, s) => { const [x, y] = B.rail(z); return [s * x, y, z]; }, F = (z, s) => [s * B.half(z) * 0.955, B.waist(z), z]; g.quad(F(z1, 1), F(z1, -1), Pp(zm, -1), Pp(zm, 1)); g.quad(Pp(zm, 1), Pp(zm, -1), Pp(hz, -1), Pp(hz, 1)); const e = (K.front = this.G.world.add(new T.Mesh(g.geo(), GM), { cast: false })); e.frustumCulled = false; e.matrixAutoUpdate = e.matrixWorldAutoUpdate = false; e.renderOrder = 11; } this.glass3 = K.front; K.front.visible = true; K.front.matrix.copy(this.mat); K.front.matrixWorld.copy(this.mat); }
  // how far the view narrows at the wheel: as wide as on foot, the cabin looks like cardboard and the road far away
  get narrow() { return 1 - (this.car?.bike ? 0.08 : 0.15) * smooth(0, GET_IN, this.in) * (this.out ? 0 : 1); }
  // ---- called by feel.js: where the driver's eyes are
  cam(cam, dt) {
    const c = this.car; if (!c) return false; const keep = this.look; if (this.out3 > 0.12) this.look = 0; const r = c.bike ? this.moto.cam(cam, dt) : this.eyes(cam, dt); this.look = keep; return r;
  }
  eyes(cam, dt) {
    const c = this.car, G = this.G, P = G.player, E = this.eye, m = G.set?.motion ?? 1, h = this.head, t = c.tilt, at = Math.abs(c.v);
    // your head hangs on your neck like a weight on a spring: thrown outwards in a bend, forward when you brake, up and down with the road. You look into the bend before the car gets there
    sway(h, 'x', clamp(-c.al * 0.0085, -0.085, 0.085) * m, 8, 0.5, dt); sway(h, 'z', clamp(-c.ax * 0.009, -0.07, 0.10) * m, 7, 0.5, dt); sway(h, 'y', clamp(-t.vy * 0.05, -0.05, 0.05) * m, 11, 0.4, dt); sway(h, 'nod', clamp(c.ax * 0.0055, -0.055, 0.03) * m, 7, 0.45, dt); sway(h, 'tip', clamp(-c.al * 0.006, -0.05, 0.05) * m, 6, 0.6, dt); sway(h, 'bend', clamp((c.w || 0) * 0.3, -0.34, 0.34) * smooth(2, 9, at) * m, 5.5, 1, dt);
    if (U.uSelf) U.uSelf.value = this.in < 1.4 || this.out ? 1.15 : c.t.l * 0.5 + 0.55; const T0 = G.time, v = Math.abs(c.v), buzz = (0.0007 + 0.0016 * smooth(8, 38, v) + 0.0012 * Math.min(1, c.slip || 0)) * m * smooth(1, 5, v), sk = (G.shake || 0) ** 2 * m, n = (k) => Math.sin(T0 * (31 + k * 7) + k * 2) * Math.sin(T0 * (17 + k * 5) + k);
    const ahead = h.bend * (1 - Math.min(1, Math.abs(this.look) * 2)), road = Math.sin(T0 * 41) * 0.5 + Math.sin(T0 * 67 + 1.3) * Math.sin(T0 * 9.1); v1.set(E[0] + h.x + Math.sin(this.look) * 0.05, E[1] + h.y + road * buzz + n(1) * 0.03 * sk, E[2] + h.z + n(2) * 0.03 * sk).applyMatrix4(this.mat);
    q2.setFromEuler(e1.set(P.pitch + h.nod - t.p * 0.5 * m + road * buzz * 0.6 + n(3) * 0.03 * sk, PI + this.look + ahead + n(1) * 0.025 * sk, n(2) * 0.035 * sk - t.r * (0.3 + 0.3 * m) + h.tip, 'YXZ')); q1.copy(this.q).multiply(q2);
    if (this.in < 0) this.walk(cam, c);
    else if (this.in < GET_IN) { const e = entry(this.in), k = this.walked ? e.head : smooth(0.2, GET_IN, this.in); this.through(cam.position, this.from.p, v1, k); cam.quaternion.slerpQuaternions(this.from.q, q1, k); if (this.walked) { /* the near shoulder goes in first, then the rest of you */ const w = Math.sin(k * PI), s = -sideOf(this.doorS); if (firstHand(c.ty, this.doorS)) cam.position.add(v2.set(...rimAt(c.ty)).applyMatrix4(this.mat).sub(cam.position).multiplyScalar(0.44 * e.lean)); cam.position.y -= 0.06 * w + 0.045 * e.drop; cam.quaternion.multiply(q2.setFromEuler(e1.set(-0.34 * w - 0.05 * e.drop - 0.12 * e.glance, -s * 0.5 * e.glance, s * 0.16 * w, 'YXZ'))); } }
    else if (this.out) { const o = this.out, k = smooth(0.12, GET_OUT, o.t); v2.set(o.x, o.y + 1.66, o.z); this.through(cam.position, v1, v2, k); q2.setFromEuler(e1.set(P.pitch, P.yaw, 0, 'YXZ')); cam.quaternion.slerpQuaternions(q1, q2, k); } else { cam.position.copy(v1); cam.quaternion.copy(q1); }
    cam.updateMatrixWorld(true); return true;
  }
  // outside the car, in seconds since you took hold of it: to the handle, back from the door as it swings, round to the opening
  walk(cam, c) {
    const t = this.in + this.pre, d = this.doorS, s = sideOf(d), S = SPEC[c.ty], [a] = span(c.ty, d), B = shell(c.ty), P = this.G.player, pull = !!this.pull, E = this.eye, H = handle(c.ty, d); if (!this.start.l) { const l = (this.start.l = this.start.p.clone().applyMatrix4(M1.copy(this.mat).invert())); this.start.far = Math.hypot(l.x - s * (c.t.w / 2 + 0.6), l.z - a) * 1.6; }
    const p = approach(c.ty, d, t, pull, this.start.l, cam.position).applyMatrix4(this.mat), look = M0.set(H[0], H[1] + 0.03, H[2]).applyMatrix4(this.mat), to = M3.set(E[0], E[1] - 0.2, E[2] - 0.1).applyMatrix4(this.mat); look.lerp(to, smooth(0.6, 1.0, t)); if (pull) look.lerp(M3.copy(this.pull.h.rig.wp[3]), smooth(1.0, 1.2, t) * (1 - smooth(-0.4, -0.05, this.in))); // and you watch where they land
    LK.lookAt(p, look, UPV); q2.setFromRotationMatrix(LK); cam.quaternion.slerpQuaternions(this.start.q, q2, smooth(0, 0.35, t)); this.from = { p: p.clone(), q: cam.quaternion.clone() }; e1.setFromQuaternion(cam.quaternion, 'YXZ'); this.look = clamp(wrap(e1.y - c.a - PI), -2.6, 2.6); P.yaw = wrap(e1.y); P.pitch = e1.x; this.lastYaw = P.yaw; this.lastPit = P.pitch; this.quiet = 0;
    // the handle itself: a small lever that comes out with your fingers
    if (!this.flap) { const g = new MB(40); g.mat([0.62, 0.64, 0.66], 0.28, 1, 0, 'steel').rbox(-0.008, -0.014, -0.085, 0.012, 0.014, 0.085, 0.005, 2); this.flap = this.G.world.add(new T.Mesh(g.geo(), WM), { casc: 1 }); this.flap.frustumCulled = false; this.flap.matrixAutoUpdate = this.flap.matrixWorldAutoUpdate = false; }
    const pullOut = this.lever(t), m = this.kit.doors[d].m[0].matrixWorld; void S; this.flap.visible = d !== 'T'; this.flap.matrix.makeRotationZ(s * 0.55 * pullOut).setPosition(s * (B.half(a + 0.1) + 0.012 + 0.02 * pullOut), B.waist(a) - 0.072, a + 0.125).premultiply(m); this.flap.matrixWorld.copy(this.flap.matrix);
  }
  lever(t) { return smooth(0.4, 0.55, t) * (1 - smooth(0.85, 1.0, t)); }
  // your hands before you sit: one under the handle, then both on the shoulders of whoever is in your seat
  outer(n) {
    const t = this.in + this.pre, s = sideOf(this.doorS), h = (this.dh ||= { p: new V(), d: new V(), u: new V(), f: 0.7, swing: 0.6, rad: 0.05 }), q = this.pull;
    if (q && !q.done && t > 1.0) { const o = (this.sh ||= { R: { p: new V(), d: new V(), u: new V(), f: 0.55, swing: 0.6, rad: 0, rate: 16 }, L: { p: new V(), d: new V(), u: new V(), f: 0.55, swing: 0.6, rad: 0, rate: 16 } })[n], w = q.h.rig.wp, c = this.G.cam, r = v1.set(1, 0, 0).applyQuaternion(c.quaternion), A = w[8], B = w[12], right = (A.x - B.x) * r.x + (A.z - B.z) * r.z > 0 ? A : B, g = n === 'R' ? right : right === A ? B : A; o.p.copy(g); o.p.y += 0.05; o.d.copy(g).sub(c.position).normalize(); o.u.set(0, 1, 0).addScaledVector(r, n === 'R' ? -0.5 : 0.5).normalize(); return o; }
    if (n !== (s < 0 ? 'L' : 'R') || t < 0.12 || t > 1.0) return null; const H = handle(this.car.ty, this.doorS), k = this.lever(t), m = this.kit.doors[this.doorS].m[0].matrixWorld, T1 = this.doorS === 'T'; h.shape = null; h.p.set(H[0] + (T1 ? 0 : s * 0.03 * k), H[1], H[2] - (T1 ? 0.03 * k : 0)).applyMatrix4(m); h.d.set(T1 ? 0 : -s, 0.55, T1 ? 1 : 0.05).normalize().transformDirection(m); h.u.set(T1 ? -1 : 0, 0.1, T1 ? 0 : 1).normalize().transformDirection(m); h.rad = 0.012; h.amount = 0.6; return h;
  }
  // the way in and out for your head: by way of the open door, clear of its pillar
  through(out, a, b, k) {
    if (!this.guest && !this.out && (this.doorS === 'r' || this.doorS === 'l')) { /* on to the back seat, and between the seats to the wheel */ const E = eyeAt(this.car.ty, this.doorS === 'r' ? 3 : 2), m = v4.set(E[0] * 0.55, E[1] - 0.03, E[2] + 0.12).applyMatrix4(this.mat); if (k > 0.6) return out.lerpVectors(m, b, smooth(0.6, 1, k)); b = m; k /= 0.6; }
    v3.set(...gate(this.car.ty, this.doorS)).applyMatrix4(this.mat); const i = (1 - k) * (1 - k), j = 2 * k * (1 - k), l = k * k; return out.set(a.x * i + v3.x * j + b.x * l, a.y * i + v3.y * j + b.y * l, a.z * i + v3.z * j + b.z * l); }
  // ---- hands on the rim, each at the place nearest to you on its own side, and there they stay. They go along with the wheel a little way, then the rim slides through the fingers
  // off: how far both have gone along, in radians round the rim, k: 0 to 1 while a hand sets out for the wheel
  hands(dt) {
    void dt; (this.gr ||= { off: 0 }).off = this.turned(this.car); // the hands hold the rim and go exactly where it goes
  }
  // what body.js asks for: the hands from the moment they set out
  grab() { return this.car?.bike ? this.moto.reach() : this.wheel(); }
  // Hands on the rim. p: middle of the grip on the rim, d: where the fingers point before they close (away from you), u: where the thumb points (up along the rim), shape: the piece of the rim they close on
  wheel() {
    const c = this.car; if (c?.bike) return this.moto.wheel(); const first = this.walked && firstHand(c.ty, this.doorS); if (!c || this.guest || this.in < (first ? 0.06 : 1.1) || this.out || !this.gr) return null; const K = this.kit, H = this.hold, W = (this.two ||= {}), out = this.doorS, M = M1.multiplyMatrices(this.mat, K.base), v = (x, y, z) => new V(x, y, z).applyMatrix4(M);
    for (const n of NAMES) {
      const g = this.gr, h = H[n], s = n === 'R' ? -1 : 1; if (n === out && this.in < GET_IN + 0.05) { W[n] = null; continue; } W[n] = h;
      // the palm turns with the rim, less the last bit, which the elbow gives
      const a = HOME[n] + g.off, b = HOME[n] + g.off * 0.72, x = Math.cos(b), y = Math.sin(b); h.p.set(Math.cos(a) * RIM, Math.sin(a) * RIM, 0).applyMatrix4(M); h.u.set(-y * s, x * s, 0).transformDirection(M); h.d.set(-x * 0.3, -y * 0.3, 1).normalize().transformDirection(M);
      const P = (q) => v(Math.cos(a + q) * RIM, Math.sin(a + q) * RIM, 0); h.shape = [rod(P(-0.36), P(-0.12), TUBE), rod(P(-0.12), P(0.12), TUBE), rod(P(0.12), P(0.36), TUBE)]; h.rad = TUBE; h.swing = 0.12; h.lean = 0.3; h.amount = 1; h.f = 0.9; h.rate = 34; h.pose = 'rim';
    }
    return W;
  }
  // the hand on the door side pulls it shut from the seat, and pushes it open to get out
  door(n) {
    const c = this.car; if (c && !c.bike && this.kit && this.in < 0) return this.outer(n); if (!c || c.bike || !this.kit || this.doorS === 'T' || n !== this.doorS.toUpperCase()) return null; const pull = !this.out && this.in > (this.walked ? 1.0 : 0.6) && this.in < GET_IN + 0.05, push = this.out && this.out.t < 0.34; if (!pull && !push) return null; const D = this.kit.doors[this.doorS], dz = D.z - DOOR, B = shell(c.ty), s = n === 'R' ? -1 : 1, h = (this.dh ||= { p: new V(), d: new V(), u: new V(), f: 0.7, swing: 0.6, rad: 0.05 }), y = B.waist(0.2) * 0.66, x = s * (B.W - 0.13), m = D.m[0].matrixWorld;
    M1.makeTranslation(x, y - 0.025, 0.07 + dz).premultiply(m); h.shape = [box(M1, 0.055, 0.025, 0.35, 0.01)]; h.p.set(x - s * 0.02, y - 0.02, 0.27 + dz).applyMatrix4(m); h.d.set(s * 0.75, push ? 0.1 : -0.35, 0.65).normalize().transformDirection(m); h.u.set(-s * 0.55, 0.25, 0.8).normalize().transformDirection(m); h.rad = 0.02; h.amount = push ? 0.45 : 0.9; return h;
  }
  // boots on the pegs of a motorbike, null in a car. chest: where the camera on your chest is while you ride
  feet() { return this.car?.bike ? this.moto.feet() : null; }
  chest(view, dt) { return this.car?.bike ? this.moto.chest(view, dt) : false; }
  // two pools of light on the road ahead after dark
  lights() {
    const G = this.G, c = this.car, n = clamp(Math.max((G.day?.night || 0) * 1.4, (G.wx?.storm || 0) * 0.6)), s = Math.sin(c.a), k = Math.cos(c.a); if (n > 0.05 && (this.beamN = (this.beamN || 0) + 1) % 4 === 1) { const h = G.phys.ray({ x: c.x, y: c.y + 0.8, z: c.z }, { x: s, y: 0, z: k }, 20, { pass: (b) => b.ref?.car === c || b.k === 'lamp' }); this.beam = (h ? h.t : 20) - c.hl; }
    this.lamp.forEach((l, i) => { if (n < 0.05) { l.t = 0; return; } const f = c.hl + Math.max(0.3, Math.min([3.6, 11.5][i], (this.beam ?? 20) - [1.6, 2.6][i])); l.x = c.x + s * f; l.y = c.y + [1.2, 2.1][i]; l.z = c.z + k * f; l.i = n * [11, 42][i]; l.r = [8, 19][i]; l.t = l.T = 1; if (!G.lights.includes(l)) G.lights.push(l); });
  }
  // ---- what you see from the seat. Built the first time you sit in that kind of car
  show(on, K = this.kit) { if (this.digits && K === this.kit) this.digits.visible = on; if (!K) return; for (const o of [K.hull, K.panes, K.wheel, ...Object.values(K.doors).flatMap((d) => d.m)]) if (o) o.visible = on; }
  cabin(c, tag = '') {
    let K = this.cabins[c.key + tag]; if (K) return K; const add = (g, m, o) => { const e = this.G.world.add(new T.Mesh(g, m), o); e.frustumCulled = false; e.matrixAutoUpdate = e.matrixWorldAutoUpdate = false; return e; }, S = SPEC[c.ty], ty = c.ty, low = this.low, B = shell(ty), RD = rearDoor(ty);
    // the shapes are made once for each kind and colour; a second car of the same kind only gets its own meshes
    const U0 = ((this.shapes ||= {})[c.key] ||= MB.run(low, () => ({ hull: hullGeo(ty, c.c, S, low), wheel: rimGeo(low), panes: low ? null : paneGeo(ty, S), doors: Object.fromEntries([['R', -1], ['L', 1], ...(RD ? [['r', -1], ['l', 1]] : []), ...(ty === 'shuttle' ? [['T', 0]] : [])].map(([n, s]) => { const rear = n === 'r' || n === 'l', z = rear ? RD[1] : DOOR; return [n, { x: s * (B.half(z) - 0.02), z, g: n === 'T' ? [tailGeo(ty, c.c, low), low ? null : tailPane(ty)] : [doorGeo(ty, c.c, S, low, s, rear && RD), low ? null : rear ? rearPane(ty, s) : doorPane(ty, S, s)] }]; })) })));
    K = this.cabins[c.key + tag] = { hull: add(U0.hull, WM, { casc: 1 }), wheel: add(U0.wheel, WM, { casc: 0 }), panes: U0.panes && add(U0.panes, GM, { cast: false }), doors: Object.fromEntries(Object.entries(U0.doors).map(([n, d]) => [n, { x: d.x, z: d.z, m: [add(d.g[0], WM, { casc: 1 }), d.g[1] && add(d.g[1], GM, { cast: false })] }])), up: SCISSOR.has(ty), top: B.rail(B.back)[1], back: B.back }; for (const o of [K.panes, ...Object.values(K.doors).map((d) => d.m[1])]) if (o) o.renderOrder = 11;
    K.base = new T.Matrix4().makeBasis(new V(1, 0, 0), new V(0, Math.cos(S.tilt), Math.sin(S.tilt)), new V(0, -Math.sin(S.tilt), Math.cos(S.tilt))).setPosition(...S.wheel); return K;
  }
  // everything on the instruments that gives light, shared by all you can drive
  figures() { if (!this.cells) { this.cells = new Lights(this.G.world); this.digits = this.cells.mesh; } }
  // speed, gear, shift lights. The colour of the last shift light that is on, and on a change of gear one flare: blue going up, amber coming down
  readout(c) {
    const G = this.G, L = this.cells, b = c.box, q = levels(G, this.lv), p = b.pulse, hot = b.dir > 0 ? HUE.sky : HUE.amber; L.gain = q.lit; L.begin(); c.bike ? this.moto.dash(L, c, q, p, hot) : this.dash(L, c, q, p, hot); L.end();
    // the same light falls on the hands and the wheel
    const l = this.glow, n = q.n; l.i = 0.08 * n + p * (0.4 + 0.65 * n); if (l.i < 0.02) { l.t = 0; return; } const S = SPEC[c.ty]; if (c.bike) v1.set(0, S.dash[1] + 0.10, S.dash[2] - 0.16); else { const [x, y, z] = gauge(c.ty, S); v1.set(x, y + 0.03, z - 0.14); } v1.applyMatrix4(this.mat); l.x = v1.x; l.y = v1.y; l.z = v1.z; for (let i = 0; i < 3; i++) l.c[i] = lerp(HUE.ice[i], hot[i], p); l.t = l.T = 1; if (!G.lights.includes(l)) G.lights.push(l);
  }
  row(...a) { shiftRow(...a); }
  // the screen in the middle: the map, drawn twelve times a second (hud.js, gps())
  gps(c, dt) {
    const M = this.nav, on = !!c && c.inside && !c.bike && !!SPEC[c.ty] && !c.dead; if (M) M.visible = on; if (!on) return; const S = SPEC[c.ty];
    if (!M) { const v = document.createElement('canvas'); v.width = 512; v.height = 188; const t = (NAV.value = new T.CanvasTexture(v)); t.colorSpace = T.NoColorSpace; t.generateMipmaps = false; t.minFilter = T.LinearFilter; const m = (this.nav = new T.Mesh(new T.PlaneGeometry(0.34, 0.125), navMat)); m.frustumCulled = m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; this.G.world.add(m, { cast: false }); this.navT = 0; this.navC = v.getContext('2d'); return this.gps(c, dt); }
    M.matrix.makeRotationY(PI).setPosition(0.02, dashTop(shell(c.ty), S) - 0.0125, S.wheel[2] + 0.1555).premultiply(this.mat); M.matrixWorld.copy(M.matrix); if ((this.navT -= dt) < 0) { this.navT = 1 / 12; this.G.hud.gps(this.navC, 512, 188, c); NAV.value.needsUpdate = true; }
  }
  dash(L, c, q, p, hot) {
    const S = SPEC[c.ty], [X, Y, Z] = gauge(c.ty, S), b = c.box, kmh = String(Math.round(Math.abs(c.v) * 3.6)), H = q.halo, F = q.pulse * p, cool = HUE.white, name = b.name; L.at(X, Y, Z - 0.013);
    shiftRow(L, 12, 0.0245, 0.0093, 0.0046, (u) => 0.0585 - 0.34 * u * u, b.fill, q, p, hot);
    // gear in its ring, speed, engine speed, and where the selector stands
    L.glyph(name, -0.108, -0.008, 0.044, 0.0038, p > 0.05 ? hot : cool, 0.85 + 0.3 * p, H * 0.3 + F * 0.2); L.ring(-0.108, -0.008, 0.0375, 0.0018 + 0.0014 * p, p > 0.02 ? hot : HUE.ice, 0.8 + 0.7 * p, H * 0.6 + F * 1.3);
    for (let i = 0; i < kmh.length; i++) L.glyph(kmh[i], 0.062 + (i - kmh.length + 0.5) * 0.036, 0.003, 0.044, 0.0031, cool, 0.75, H * 0.15);
    for (let i = 0; i < 20; i++) { const on = i < b.turn * 20; L.bar(-0.046 + i * 0.0056, -0.037, 0.0017, i % 5 ? 0.0032 : 0.0046, i > 17 ? HUE.red : HUE.ice, on ? 0.9 : 0.10, on ? H * 0.2 : 0); }
    for (let i = 0; i < 4; i++) { const on = 'PRND'[i] === b.mode; L.glyph('PRND'[i], 0.128, 0.028 - i * 0.0205, 0.0125, 0.0011, on ? HUE.ice : cool, on ? 1.2 : 0.14, on ? H * 0.5 + F * 0.4 : 0); if (on) L.dot(0.112, 0.028 - i * 0.0205, 0.0022, HUE.amber, 1.1, H * 0.6); }
    // paddles behind the rim: right for up, left for down. The one at work lights up
    const [wx, wy, wz] = S.wheel, st = Math.sin(S.tilt), ct = Math.cos(S.tilt), d = 0.034; L.at(wx, wy - st * d, wz + ct * d, S.tilt); for (const s of [1, -1]) { const a = s === b.dir ? p : 0, h = s > 0 ? HUE.ice : HUE.amber; L.bar(s * 0.121, 0.046, 0.0016, 0.030, h, 0.45 + 1.4 * a, H * 0.3 + F * (a ? 1 : 0), -s * 0.10); L.bar(s * 0.103, 0.046, 0.0065, 0.0012, h, 0.5 + 1.2 * a, H * 0.3); if (s > 0) L.bar(s * 0.103, 0.046, 0.0012, 0.0065, h, 0.5 + 1.2 * a, H * 0.3); }
    // the selector in the middle: a ring round its foot and a band on the knob
    const [lx, ly, lz] = lever(c.ty, S); L.at(lx, ly + 0.0025, lz, PI / 2); L.ring(0, 0, 0.036, 0.0024 + 0.0014 * p, p > 0.02 ? hot : HUE.ice, 0.9 + 1.1 * p, H * 0.8 + F); L.at(lx, ly + 0.088, lz - 0.0235, 0.1); L.bar(0, 0, 0.011, 0.0016, p > 0.02 ? hot : HUE.ice, 0.9 + p, H * 0.6 + F * 0.7);
  }
}
const sway = (o, k, to, w, z, dt) => { const v = k + 'V', n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; let x = o[k] || 0, s = o[v] || 0; for (let i = 0; i < n; i++) { s += ((to - x) * w * w - 2 * z * w * s) * h; x += s * h; } o[k] = x; o[v] = s; };
// a row of shift lights: green, then amber, red and blue, filling as the engine nears the change, all of them flaring when it comes (amber on the way down)
const ROW = (k) => (k < 0.45 ? HUE.green : k < 0.70 ? HUE.amber : k < 0.88 ? HUE.red : HUE.blue);
function shiftRow(L, n, step, w, h, y, fill, q, p, hot) { for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * step, k = i / (n - 1), on = fill * n > i, f = p > 0.12; L.bar(u, y(u), w, h, f && hot === HUE.amber ? hot : ROW(k), f ? 1 + 0.5 * p : on ? 1 : 0.07, f ? q.halo + q.pulse * p : on ? q.halo : 0, Math.atan((y(u + 0.001) - y(u - 0.001)) / 0.002)); } }
// ---- building the cabin inside the outline of the body
const along = (st, z, i) => { let k = 0; while (k < st.length - 2 && st[k + 1][0] < z) k++; const a = st[k], b = st[k + 1]; return lerp(a[i], b[i], clamp((z - a[0]) / (b[0] - a[0]))); };
// lines of the glasshouse: where the glass begins at the bonnet and ends at the back, and its upper edge at any z
// the stretches along a car that swing open. TAIL: only the very back
const FRONT = (ty) => SHAPE[ty].doors.slice(0, 2), rearDoor = (ty) => { const q = SHAPE[ty].doors; return q.length > 2 ? [q[2], q[0]] : null; }, TAIL = (ty) => [-9, -TYPES[ty].l / 2 + 0.035];
function shell(ty) { const st = OUTLINE[ty], W = TYPES[ty].w / 2, roof = st.filter((q) => q[3] > 0), z0 = st[st.indexOf(roof[0]) - 1][0], z1 = st[st.indexOf(roof[roof.length - 1]) + 1][0]; const top = st.map((q) => [q[0], 0, 0, q[3] || q[2] + 0.02]), rail = (z) => { const a = W * along(st, z, 4) * 0.955, y0 = along(st, z, 2), h = along(top, z, 3) - y0; return [a * lerp(1, TUM[ty], clamp(h / 0.55)) * 0.95, y0 + h * 0.95]; }; return { st, W, z0, z1, rail, waist: (z) => along(st, z, 2), floor: (z) => along(st, z, 1), half: (z) => W * along(st, z, 4), back: roof[0][0] }; }
// the plane of a windscreen: foot, across, up, outwards; L: length of a wiper, p: where it turns. Vans and buses have a flat front
const SCREEN = {}, screen = (ty) => { if (SCREEN[ty]) return SCREEN[ty]; let o, y, W; if (OUTLINE[ty]) { const B = shell(ty), S = SPEC[ty] || SPEC.pod, [, ry] = B.rail(S.head), q = B.waist(B.z1); o = new V(0, q, B.z1); y = new V(0, ry - q, S.head - B.z1); W = B.half(B.z1) * 0.95; } else { const t = TYPES[ty]; o = new V(0, t.h * 0.52, t.l / 2 + 0.02); y = new V(0, t.h * 0.34, 0); W = t.w / 2 - 0.1; } const H = y.length(); y.normalize(); const x = new V(1, 0, 0), n = new V().crossVectors(x, y); return (SCREEN[ty] = { o: o.addScaledVector(n, 0.012), x, y, n, L: Math.min(H * 0.92, W * 0.86), p: W * 0.36, W, H }); };
function screenGeo(ty) { const B = shell(ty), S = SPEC[ty], hz = S.head, zm = lerp(B.z1, hz, 0.42), P = [], N = [], T2 = [], R = [[B.half(B.z1) * 0.955, B.waist(B.z1), B.z1], [...B.rail(zm), zm], [...B.rail(hz), hz]]; let v = 0; const F = screen(ty); R.forEach(([x, y, z], i) => { if (i) v += Math.hypot(y - R[i - 1][1], z - R[i - 1][2]); for (const s of [1, -1]) { P.push(s * x, y + F.n.y * 0.004, z + F.n.z * 0.004); N.push(F.n.x, F.n.y, F.n.z); T2.push(s * x, v); } }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(T2, 2)); g.setIndex([0, 1, 3, 0, 3, 2, 2, 3, 5, 2, 5, 4]); return g; }
// low on the dashboard, but above the rim as you see it from the seat
const gauge = (ty, S) => { const B = shell(ty), z = S.wheel[2] + 0.36, over = S.eye[1] + ((S.wheel[1] + RIM * Math.cos(S.tilt) - S.eye[1]) / (S.wheel[2] + RIM * Math.sin(S.tilt) - S.eye[2])) * (z - S.eye[2]) + 0.055; return [S.wheel[0], Math.max(dashTop(B, S) + 0.045, S.eye[1] - 0.2, over), z]; };
const lever = (ty, S) => [0.092, dashTop(shell(ty), S) - 0.215, S.wheel[2] + 0.015]; // foot of the gear selector
const dashTop = (B, S) => Math.min(B.waist(1) + 0.045, S.eye[1] - 0.245);
function hullGeo(ty, ci, S, low) {
  const g = new MB(9000), B = shell(ty), { st, W, z0, z1 } = B, col = paint(ty, ci), t = TYPES[ty], ex = S.eye[0], pair = [1, -1];
  // outside: bonnet, tail, doors, roof
  // the same shell as the car you saw from outside, without the two front doors
  const fine = low ? 1 : 2, bp0 = pillar(S); const RD = rearDoor(ty), TG = ty === 'shuttle'; lowerBody(g, ty, col, fine, 'hull', 1, [FRONT(ty), ...(RD ? [RD] : []), ...(TG ? [TAIL(ty)] : [])]); carLamps(g, ty, fine, TG ? 1 : 0); extras(g, ty, col, fine);
  // the frame of the door openings
  g.mat(BLACK, 0.7, 0, 0, 'plastic'); for (const s of pair) for (const [z, d] of [[bp0, 1], [DOOR, -1], ...(RD ? [[RD[0], 1], [RD[1], -1]] : [])]) { const x = B.half(z) - 0.022, y0 = B.floor(z) + 0.01, y1 = B.waist(z) - 0.01, i = x - 0.09, q = [[s * i, y0, z], [s * x, y0, z], [s * x, y1, z], [s * i, y1, z]]; s * d > 0 ? g.quad(...q) : g.quad(q[1], q[0], q[3], q[2]); } g.mat(col, 0.34, 0, 0, 'paint'); for (const s of pair) { const x = B.half(0.1) - 0.022; g.box(Math.min(s * x, s * (x - 0.10)), B.floor(0.1) - 0.005, bp0, Math.max(s * x, s * (x - 0.10)), B.floor(0.1) + 0.06, DOOR); if (RD) g.box(Math.min(s * x, s * (x - 0.10)), B.floor(RD[1]) - 0.005, RD[0], Math.max(s * x, s * (x - 0.10)), B.floor(RD[1]) + 0.06, RD[1]); }
  if (ty === 'taxi') taxiMarks(g, ci === 0, true, [[-2.0, pillar(S)], [DOOR, 1.95]], pair, false);
  const hz = S.head, bk = B.back, RZ = [bk, lerp(bk, hz, 0.33), lerp(bk, hz, 0.7), hz], cross = (z, d) => { const [x, y] = B.rail(z), h = 0.045; return [[x, y - d, z], [x * 0.72, y + h - d, z], [0, y + h * 1.25 - d, z], [-x * 0.72, y + h - d, z], [-x, y - d, z]]; };
  g.mat(col, 0.34, 0, 0, 'paint'); g.loft(RZ.map((z) => cross(z, 0)), false); g.mat(LINING, 0.85, 0, 0, 'cloth'); g.loft([...RZ].reverse().map((z) => cross(z, 0.03)), false);
  { const [x, y] = B.rail(hz); g.mat(SOFT, 0.7, 0, 0, 'plastic').box(-x, y - 0.055, hz - 0.05, x, y + 0.045, hz + 0.02); g.mat(LINING, 0.8, 0, 0, 'cloth').bev(0.2, y - 0.045, hz - 0.17, 0.54, y - 0.025, hz - 0.03, 0.008); g.mat([0.8, 0.92, 1], 0.4, 0, 0.9, 'glow').box(-0.09, y - 0.058, hz - 0.045, 0.09, y - 0.055, hz - 0.005, 4); }
  // pillars and roof rails
  for (const s of pair) { const P = (z) => { const [x, y] = B.rail(z); return [s * x, y, z]; }, foot = (z) => [s * B.half(z) * 0.955, B.waist(z) - 0.02, z], n = low ? 6 : 10; g.mat(SOFT, 0.55, 0, 0, 'plastic'); const zm = lerp(z1, hz, 0.42); g.tube(foot(z1 - 0.02), P(zm), 0.030, 0.029, n, 0).tube(P(zm), P(hz), 0.029, 0.031, n, 0).tube(P(hz), P(lerp(bk, hz, 0.5)), 0.031, 0.031, n, 0).tube(P(lerp(bk, hz, 0.5)), P(bk), 0.031, 0.033, n, 0).tube(P(bk), foot(z0 + 0.03), 0.035, 0.04, n, 0); g.mat(col, 0.34, 0, 0, 'paint'); { const O = (p, y = 0.012) => [p[0] + s * 0.014, p[1] + y, p[2]]; /* their painted outer side, for those who look on */ g.tube(O(foot(z1 - 0.02)), O(P(zm)), 0.030, 0.029, n, 0).tube(O(P(zm)), O(P(hz)), 0.029, 0.031, n, 0).tube(O(P(hz)), O(P(bk)), 0.031, 0.033, n, 0).tube(O(P(bk)), O(foot(z0 + 0.03)), 0.035, 0.04, n, 0); } g.mat(SOFT, 0.55, 0, 0, 'plastic'); const bp = S.eye[2] - 0.42; g.tube(foot(bp - 0.04), P(bp), 0.05, 0.04, n, 0); }
  // floor, doors from the inside, sills
  g.mat(BLACK, 0.95, 0, 0, 'plastic').box(-W + 0.08, 0.2, z0, W - 0.08, 0.235, z1 - 0.2, 8); const dz0 = z0 + 0.35, dz1 = z1 - 0.28; for (const s of pair) { trim(g, B, s, dz0, RD ? Math.max(dz0 + 0.05, RD[0]) : bp0); if (dz1 > DOOR) trim(g, B, s, DOOR, dz1); }
  // dashboard: one long soft shape under the windscreen, a pale lower half and a thin line of light
  const dh = dashTop(B, S), dz = S.wheel[2] + 0.17, hw = B.half(dz) - 0.075, he = B.half(z1) - 0.09; const prof = [[z1 - 0.03, B.waist(z1) - 0.07], [z1 - 0.26, B.waist(z1 - 0.26) - 0.045], [Math.min(z1 - 0.46, lerp(z1, dz, 0.55)), dh - 0.012], [dz + 0.10, dh], [dz + 0.03, dh - 0.012], [dz, dh - 0.05]], low1 = [[dz, dh - 0.05], [dz + 0.035, dh - 0.062], [dz + 0.04, dh - 0.10], [dz + 0.02, dh - 0.12], [dz + 0.03, dh - 0.19], [dz + 0.12, dh - 0.30], [dz + 0.34, 0.24]];
  const sheet = (p) => g.loft([1, -1].map((s) => p.map(([z, y]) => [s * lerp(hw, he, clamp((z - dz) / (z1 - dz))), y, z])), false); g.mat(BLACK, 0.82, 0, 0, 'plastic'); sheet(prof); g.mat(SOFT, 0.7, 0, 0, 'plastic'); sheet(low1); g.mat([0.7, 0.88, 1], 0.4, 0, 0.9, 'glow').box(-hw, dh - 0.086, dz + 0.034, hw, dh - 0.080, dz + 0.040, 16); g.mat(AMBER, 0.45).box(-hw, dh - 0.124, dz + 0.012, hw, dh - 0.118, dz + 0.03, 16 + 4);
  // panel of the speed readout, and the screen in the middle
  { const [x, y, z] = gauge(ty, S); g.mat(BLACK, 0.12, 0, 0, 'cglass').bev(x - 0.160, y - 0.054, z - 0.01, x + 0.160, y + 0.074, z + 0.012, 0.010); g.mat(DARK, 0.6, 0, 0, 'plastic').box(x - 0.05, y - 0.10, z, x + 0.05, y - 0.05, z + 0.02); g.mat(BLACK, 0.7, 0, 0, 'plastic').bev(x - 0.166, y + 0.072, z - 0.040, x + 0.166, y + 0.079, z + 0.014, 0.003); }
  // paddles behind the steering wheel, and the gear selector on its own raised foot
  { const [x, y, z] = S.wheel; g.m = new T.Matrix4().makeRotationX(S.tilt).setPosition(x, y, z); for (const s of pair) { g.mat(BLACK, 0.6, 0, 0, 'plastic').bev(Math.min(s * 0.055, s * 0.126), 0.012, 0.036, Math.max(s * 0.055, s * 0.126), 0.080, 0.041, 0.003); } g.m = null; }
  { const [x, y, z] = lever(ty, S); g.mat(SOFT, 0.7, 0, 0, 'plastic').bev(x - 0.075, 0.42, z - 0.085, x + 0.075, y, dz + 0.10, 0.02); g.mat(BLACK, 0.12, 0, 0, 'cglass').tube([x, y - 0.002, z], [x, y + 0.0015, z], 0.046, 0.046, 24); g.mat([0.62, 0.64, 0.66], 0.28, 1, 0, 'steel').tube([x, y, z], [x, y + 0.062, z - 0.006], 0.0105, 0.0085, 12, 0); g.mat(BLACK, 0.12, 0, 0, 'cglass').bev(x - 0.019, y + 0.055, z - 0.022, x + 0.019, y + 0.106, z + 0.016, 0.011); }
  { const x = 0.02, w = 0.17, y = dh - 0.075, h = 0.125, z = dz - 0.012; g.mat(BLACK, 0.12, 0, 0, 'cglass').bev(x - w - 0.012, y - 0.012, z, x + w + 0.012, y + h + 0.012, z + 0.03, 0.008); g.mat([0, 0, 0], 0.12, 0, 0.0, 'screen', 51).quad([x + w, y, z - 0.001], [x - w, y, z - 0.001], [x - w, y + h, z - 0.001], [x + w, y + h, z - 0.001]); }
  for (const s of pair) { g.mat(DARK, 0.5, 0, 0, 'plastic').box(s * (hw - 0.17) - 0.075, dh - 0.112, dz + 0.012, s * (hw - 0.17) + 0.075, dh - 0.09, dz + 0.04, 16 + 4 + 8); }
  g.mat(DARK, 0.6, 0, 0, 'plastic').tube([ex, S.wheel[1] - 0.02, S.wheel[2] + 0.04], [ex, S.wheel[1] - 0.10, dz + 0.12], 0.035, 0.045, 10, 0); for (const s of pair) g.mat(BLACK, 0.5, 0, 0, 'plastic').tube([ex, S.wheel[1] - 0.02, S.wheel[2] + 0.07], [ex + s * 0.15, S.wheel[1] + 0.02, S.wheel[2] + 0.075], 0.009, 0.006, 6);
  // console and seats
  g.mat(SOFT, 0.7, 0, 0, 'plastic').bev(-0.12, 0.22, -0.55, 0.12, 0.44, dz + 0.08, 0.04); g.mat(BLACK, 0.4, 0, 0, 'plastic').box(-0.085, 0.441, -0.1, 0.085, 0.444, 0.36, 8); g.mat([0.7, 0.88, 1], 0.4, 0, 0.8, 'glow').box(-0.09, 0.442, 0.365, 0.09, 0.446, 0.372, 8);
  // cushions with raised sides: cages pulled round by subdivision
  const LE = [PALE, 0.52, 0, 0, 'leather'], dish = (w, up) => (p) => { const u = Math.abs(p[0]) / w; if (up) p[1] += p[1] > 0.12 ? (u > 0.8 ? 0.035 : u < 0.5 ? -0.012 : 0) : 0; return p; }, seat = (x, z, w, h) => {
    g.m = new T.Matrix4().setPosition(x, 0.24, z - 0.06); g.mat(...LE).pillow(-w, 0, 0, w, 0.18, 0.50, { cuts: [5, 1, 3], pad: 0.02, level: 1, shape: dish(w, true) }); g.m = new T.Matrix4().makeRotationX(-0.22).setPosition(x, 0.38, z - 0.06); g.pillow(-w, 0, -0.09, w, h, 0.05, { cuts: [5, 4, 1], pad: 0.02, level: 1, shape: (p) => { const u = Math.abs(p[0]) / w; if (p[2] > 0) p[2] += u > 0.8 ? 0.04 : 0; if (p[1] > h * 0.7) p[0] *= 0.90; return p; } });
    g.mat(SOFT, 0.85, 0, 0, 'cloth').pillow(-w * 0.55, 0.05, 0.03, w * 0.55, h - 0.07, 0.064, { cuts: [2, 4, 1], pad: 0.008, level: 1 }); g.mat(AMBER, 0.6, 0, 0, 'cloth').box(-w * 0.5, h - 0.055, 0.045, w * 0.5, h - 0.047, 0.066, 32); g.mat(...LE).pillow(-0.12, h + 0.03, -0.07, 0.12, h + 0.17, 0.02, { cuts: [2, 1, 1], pad: 0.022, level: 1 }); if (!low) g.mat([0.62, 0.64, 0.66], 0.28, 1, 0, 'steel').tube([-0.06, h - 0.02, -0.03], [-0.06, h + 0.06, -0.03], 0.006, 0.006, 8, 0).tube([0.06, h - 0.02, -0.03], [0.06, h + 0.06, -0.03], 0.006, 0.006, 8, 0); g.m = null; }; const sh = S.eye[1] - 0.52; seat(0.38, S.eye[2] - 0.32, 0.235, sh); seat(ex, S.eye[2] - 0.40, 0.235, sh);
  if (ty === 'shuttle') for (const s of pair) seat(s * 0.42, S.eye[2] - 1.26, 0.235, sh); if (ty !== 'coupe' || !low) g.mat(...LE).rbox(-W + 0.2, 0.24, z0 + 0.42, W - 0.2, 0.42, z0 + 0.95, 0.06, 3).rbox(-W + 0.2, 0.38, z0 + 0.32, W - 0.2, B.waist(z0) - 0.04, z0 + 0.48, 0.05, 3); g.mat(BLACK, 0.9, 0, 0, 'plastic').quad([-W + 0.12, B.waist(z0) - 0.02, z0 + 0.45], [W - 0.12, B.waist(z0) - 0.02, z0 + 0.45], [W - 0.12, B.waist(z0) - 0.02, z0], [-W + 0.12, B.waist(z0) - 0.02, z0]);
  // mirrors
  if (!low) { const M = [[0.36, 0.41, 0.46], 0.03, 1, 0, 'chrome'], y = B.rail(hz)[1] - 0.115; g.mat(SOFT, 0.6, 0, 0, 'plastic').tube([0, y + 0.02, hz + 0.02], [0, y + 0.09, hz + 0.0], 0.01, 0.01, 6, 0).bev(-0.115, y - 0.033, hz + 0.005, 0.115, y + 0.033, hz + 0.03, 0.012); g.mat(...M).quad([0.107, y - 0.026, hz + 0.0035], [-0.107, y - 0.026, hz + 0.0045], [-0.107, y + 0.026, hz + 0.0035], [0.107, y + 0.026, hz + 0.0025]); }
  return g.geo();
}
function trim(g, B, s, a, b) { const xa = s * (B.half(a) - 0.075), xb = s * (B.half(b) - 0.075), ya = B.waist(a), yb = B.waist(b), q = (y0, y1, e0, e1) => { const p = [xb - s * e0, y0 * yb, b], r = [xa - s * e0, y0 * ya, a], u = [xa - s * e1, y1 * ya, a], v = [xb - s * e1, y1 * yb, b]; s > 0 ? g.quad(r, p, v, u) : g.quad(p, r, u, v); }; g.mat(SOFT, 0.8, 0, 0, 'plastic'); q(0.25, 0.62, 0.02, 0.05); g.mat(PALE, 0.55, 0, 0, 'plastic'); q(0.62, 0.66, 0.05, 0.05); g.mat([0.045, 0.052, 0.062], 0.6, 0, 0, 'leather'); q(0.66, 1, 0.05, 0); const o = [s * B.half(a) * 0.995, ya, a], w = [s * B.half(b) * 0.995, yb, b], x0 = [xa, ya, a], x1 = [xb, yb, b]; s > 0 ? g.quad(x0, x1, w, o) : g.quad(x1, x0, o, w); }
// a front door: skin, lining, armrest, edges and the mirror. s: 1 left, -1 right
function doorGeo(ty, ci, S, low, s, rear) {
  const g = new MB(500), B = shell(ty), { W, z1 } = B, col = paint(ty, ci), [a, b] = rear || [pillar(S), DOOR]; lowerBody(g, ty, col, low ? 1 : 2, 'door', s, rear && [rear]); if (ty === 'taxi') taxiMarks(g, ci === 0, false, [[a, b]], [s], true); trim(g, B, s, a, b);
  const y = B.waist(0.2) * 0.66; if (!rear) g.mat(BLACK, 0.8, 0, 0, 'plastic').bev(s * (W - 0.13) - 0.055, y - 0.05, -0.28, s * (W - 0.13) + 0.055, y, 0.42, 0.02); g.mat(AMBER, 0.4).box(s * (W - 0.13) - 0.03, y, 0.24, s * (W - 0.13) + 0.03, y + 0.006, 0.36, 8);
  g.mat(DARK, 0.55, 0, 0, 'plastic'); for (const [z, d] of [[a, -1], [b, 1]]) { const x = B.half(z), i = x - 0.095, q = [[s * i, 0.25 * B.waist(z), z], [s * x, B.floor(z), z], [s * x, B.waist(z), z], [s * (x - 0.075), B.waist(z), z]]; s * d > 0 ? g.quad(...q) : g.quad(q[1], q[0], q[3], q[2]); } { const q = [[s * (B.half(a) - 0.095), 0.25 * B.waist(a), a], [s * B.half(a), B.floor(a), a], [s * B.half(b), B.floor(b), b], [s * (B.half(b) - 0.095), 0.25 * B.waist(b), b]]; s > 0 ? g.quad(...q) : g.quad(q[1], q[0], q[3], q[2]); }
  g.mat(BLACK, 0.5, 0, 0, 'plastic').box(Math.min(s * (B.half(a + 0.1) - 0.004), s * (B.half(a + 0.1) + 0.008)), B.waist(a) - 0.085, a + 0.05, Math.max(s * (B.half(a + 0.1) - 0.004), s * (B.half(a + 0.1) + 0.008)), B.waist(a) - 0.06, a + 0.2);
  if (!low && !rear) { const M = [[0.36, 0.41, 0.46], 0.03, 1, 0, 'chrome'], z = Math.min(z1 - 0.62, b - 0.10), y0 = B.waist(z) + 0.02, x = s * (B.half(z) + 0.13); g.mat(col, 0.34, 0, 0, 'paint').rbox(x - 0.1, y0, z, x + 0.1, y0 + 0.125, z + 0.09, 0.035, 3); g.mat(BLACK, 0.5, 0, 0, 'plastic').box(Math.min(x, s * B.half(z)), y0 - 0.005, z + 0.03, Math.max(x, s * B.half(z)), y0 + 0.02, z + 0.07); const n = s * 0.012; g.mat(...M).quad([x + 0.088, y0 + 0.012, z - 0.004 + n], [x - 0.088, y0 + 0.012, z - 0.004 - n], [x - 0.088, y0 + 0.113, z - 0.004 - n], [x + 0.088, y0 + 0.113, z - 0.004 + n]); } return g.geo();
}
function rimGeo(low) { const g = new MB(2500), n = low ? 16 : 32; g.mat(BLACK, 0.62, 0, 0, 'plastic'); for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2, b = ((i + 1.04) / n) * PI * 2; g.tube([Math.cos(a) * RIM, Math.sin(a) * RIM, 0], [Math.cos(b) * RIM, Math.sin(b) * RIM, 0], 0.0145, 0.0145, 9, 0); } g.mat(AMBER, 0.45).tube([-0.012, RIM, 0], [0.012, RIM, 0], 0.0155, 0.0155, 9, 0); g.mat(SOFT, 0.5, 0, 0, 'plastic').bev(-0.062, -0.045, 0.006, 0.062, 0.04, 0.045, 0.02); g.mat([0.62, 0.64, 0.66], 0.34, 1, 0, 'steel'); for (const s of [1, -1]) g.box(Math.min(s * 0.05, s * 0.17), -0.014, 0.012, Math.max(s * 0.05, s * 0.17), 0.012, 0.022); g.box(-0.014, -0.17, 0.012, 0.014, -0.04, 0.022); g.mat([0.8, 0.92, 1], 0.4, 0, 1.2, 'glow').box(-0.02, -0.004, 0.0045, 0.02, 0.0, 0.006, 16); return g.geo(); }
// the side and rear windows; the windscreen stays open, because its reflections wash out the road
function paneGeo(ty, S) { const g = new MB(200), B = shell(ty), { z0, z1 } = B, hz = S.head, zm = lerp(z1, hz, 0.42); g.mat([0.7, 0.85, 0.9], 0.1); const P = (z, s) => { const [x, y] = B.rail(z); return [s * x, y, z]; }, F = (z, s) => [s * B.half(z) * 0.955, B.waist(z), z]; const bp = pillar(S); for (const s of [1, -1]) { g.quad(F(z1, s), F(DOOR, s), P(Math.min(DOOR, zm), s), P(zm, s)); const RD = rearDoor(ty), u = RD ? Math.max(RD[0], B.back + 0.05) : bp; g.quad(F(u, s), F(z0 + 0.1, s), P(B.back, s), P(u, s)); } if (ty !== 'shuttle') g.quad(F(z0, 1), F(z0, -1), P(B.back, -1), P(B.back, 1)); return g.geo(); }
// the window of a rear door, and the tailgate of the van: its skin with the lamps, a lining, the glass
function rearPane(ty, s) { const g = new MB(20), B = shell(ty), [a, b] = rearDoor(ty), u = Math.max(a, B.back + 0.05); g.mat([0.7, 0.85, 0.9], 0.1); const P = (z) => { const [x, y] = B.rail(z); return [s * x, y, z]; }, F = (z) => [s * B.half(z) * 0.955, B.waist(z), z]; g.quad(F(b), F(u), P(u), P(b)); return g.geo(); }
function tailGeo(ty, ci, low) { const g = new MB(900), B = shell(ty), fine = low ? 1 : 2, L = TYPES[ty].l / 2, w = B.half(-L + 0.1) - 0.1, y = B.waist(-L + 0.1); lowerBody(g, ty, paint(ty, ci), fine, 'door', 0, [TAIL(ty)]); carLamps(g, ty, fine, -1); g.mat(SOFT, 0.8, 0, 0, 'plastic').box(-w, 0.5, -L + 0.05, w, y, -L + 0.07); g.mat(SOFT, 0.55, 0, 0, 'plastic'); const P = B.rail(B.back); for (const s of [1, -1]) g.tube([s * w, y, B.z0 + 0.02], [s * P[0] * 0.95, P[1], B.back - 0.02], 0.03, 0.03, 6, 0); return g.geo(); }
function tailPane(ty) { const g = new MB(20), B = shell(ty), P = (s) => { const [x, y] = B.rail(B.back); return [s * x, y, B.back]; }, F = (s) => [s * B.half(B.z0) * 0.955, B.waist(B.z0), B.z0]; g.mat([0.7, 0.85, 0.9], 0.1); g.quad(F(1), F(-1), P(-1), P(1)); return g.geo(); }

function doorPane(ty, S, s) { const g = new MB(20), B = shell(ty), hz = S.head, zm = lerp(B.z1, hz, 0.42), a = pillar(S), b = Math.min(DOOR, zm); g.mat([0.7, 0.85, 0.9], 0.1); const P = (z) => { const [x, y] = B.rail(z); return [s * x, y, z]; }, F = (z) => [s * B.half(z) * 0.955, B.waist(z), z]; g.quad(F(DOOR), F(hz), P(hz), P(b)); g.quad(F(hz), F(a), P(a), P(hz)); return g.geo(); }
