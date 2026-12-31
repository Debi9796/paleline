// A find for those who look into rooms: on a few storeys small machines with a face do the office work. Which storeys, seats and faces follows from the building's seed.
import * as T from './lib/three.module.min.js';
import { MB } from './gfx/mb.js';
import { worldI as WI } from './gfx/mats.js';
import { lin } from './world.js';
import { hash, clamp, damp, wrap, smooth, lerp } from './util.js';
const V = T.Vector3, SEAT = { chair: 0.51, stool: 0.78 }, TOP = { desk: 0.74, counter: 1.1, bar: 1.05, bench: 0.92 }, MAX = 12, ARM = 0.3;
const CREAM = lin([0.93, 0.90, 0.83]), INK = lin([0.10, 0.12, 0.16]), CORAL = lin([0.93, 0.42, 0.33]), MINT = lin([0.47, 0.80, 0.70]), PINK = lin([0.95, 0.60, 0.58]), SUN = lin([0.96, 0.76, 0.30]), SKY = [[0.36, 0.56, 0.86], [0.52, 0.70, 0.93], [0.72, 0.84, 0.97]].map(lin), COVER = [CORAL, MINT, SKY[0], SUN];
// where the eyes sit: half the gap, height, depth
const EYE = [[0.075, 0.33, 0.176], [0.09, 0.35, 0.187], [0.085, 0.31, 0.2]];
export const SAY = [
  ['The people went home at five. I do not have a five.', 'Do you have an appointment? The roof is not an appointment.', 'I read every form twice. Somebody has to.'],
  ['They asked me to fix the printer. Now I am the printer.', 'Four thousand letters today. All of them from me.', 'I file things. Then I file where I filed them.'],
  ['Good day, how may I help? No, really, how? Nobody told me.', 'Please hold. I love to say that.', 'Next time, try the door. It is lovely. It opens.'],
];
export const FEAR = ['Under the desk! Under the desk!', 'Save the file first! Save the file!', 'This was not in my training!'], CALM = ['Is it over? Good. Back to work.', 'I will need a form for that.', 'I counted to three. That is safe, yes?'];
// who works on a storey, worked out once per floor plan. Nobody at all on most of them
export function crew(P) {
  if (P.crew) return P.crew; const { s, f } = P, L = (P.crew = []); if (P.kind === 'lounge' || hash(s.seed, f, 71) > (P.kind === 'lobby' ? 0.14 : 0.06)) return L; const seats = P.items.filter((q) => SEAT[q.k]), k0 = Math.floor(hash(s.seed, f, 72) * 60);
  for (let i = 0; i < seats.length && L.length < 4; i++) {
    const q = seats[(i + k0) % seats.length]; let w = null;
    for (const t of P.items) { if (!TOP[t.k]) continue; const b = t.b, dx = Math.max(b[0] - q.x, 0) - Math.max(q.x - b[3], 0), dz = Math.max(b[2] - q.z, 0) - Math.max(q.z - b[5], 0), d = Math.abs(dx + dz); if ((dx && dz) || !d || d > 0.75 || (w && d >= w.d)) continue; w = { d, fx: Math.sign(dx), fz: Math.sign(dz), top: TOP[t.k], deep: t.k === 'desk' ? 0.36 : -0.19, pc: t.k === 'desk' }; }
    if (!w || L.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 0.9)) continue; const seat = SEAT[q.k], y = Math.max(seat, w.top - 0.25), e = 0.12; // the chair stands a little off the desk, so they sit on its front edge
    q.kept = true; L.push({ x: q.x + w.fx * e, z: q.z + w.fz * e, y: P.fy + y, floor: P.fy + 0.02, lift: y - seat, top: P.fy + w.top, d: w.d - e, deep: w.deep, pc: w.pc, fx: w.fx, fz: w.fz, yaw: Math.atan2(w.fx, w.fz), kind: (k0 + L.length) % 3, n: L.length, t: q.v * 9, duck: 0, look: 0, turn: 0, hide: 0, cd: 0 });
  } return L;
}
// what they need to work, built into the room: books to sit on, and a small computer where the desk has none
export function props(g, P) {
  for (const w of crew(P)) {
    g.m = new T.Matrix4().makeRotationY(w.yaw).setPosition(w.x, 0, w.z); const n = Math.round(w.lift / 0.06); for (let i = 0; i < n; i++) { const y = w.y - w.lift + (i * w.lift) / n, h = w.lift / n, o = (hash(i, w.n) - 0.5) * 0.05; g.mat(COVER[(i + w.n) & 3], 0.6).box(-0.19 + o, y, -0.16, 0.19 + o, y + h * 0.88, 0.14); g.mat(CREAM, 0.8).box(-0.18 + o, y + h * 0.15, -0.165, 0.18 + o, y + h * 0.7, 0.145); }
    if (!w.pc) { const y = w.top + 0.002, z = w.d + 0.06; g.mat(CREAM, 0.4).box(-0.16, y, z, 0.16, y + 0.018, z + 0.2); g.quad([-0.16, y + 0.018, z + 0.2], [0.16, y + 0.018, z + 0.2], [0.16, y + 0.2, z + 0.28], [-0.16, y + 0.2, z + 0.28]); g.quad([0.16, y + 0.018, z + 0.196], [-0.16, y + 0.018, z + 0.196], [-0.16, y + 0.2, z + 0.276], [0.16, y + 0.2, z + 0.276]); g.mat([0, 0, 0], 0.12, 0, 0.3, 'screen', (w.n * 60 + 20) & 255); g.quad([0.145, y + 0.03, z + 0.197], [-0.145, y + 0.03, z + 0.197], [-0.145, y + 0.188, z + 0.266], [0.145, y + 0.188, z + 0.266]); }
  } g.m = null;
}
/* ---- the three of them, about 70 cm tall, feet at zero, looking along +z */
const UPR = new T.Matrix4().makeRotationZ(Math.PI / 2), turned = (g, p, s = 24) => { g.m = UPR; g.lathe(p, s, { angle: 50 }); g.m = null; };
const smile = (g, y, z, w = 0.035) => { g.mat(INK, 0.5, 0, 0, 'plastic'); for (let i = 0; i < 6; i++) { const p = (k) => { const u = k / 3 - 1; return [u * w, y + u * u * w * 0.55, z - u * u * 0.006]; }; g.tube(p(i), p(i + 1), 0.0065, 0.0065, 6); } }, cheeks = (g, x, y, z) => { g.mat(PINK, 0.8, 0, 0, 'plastic'); for (const o of [-1, 1]) g.tube([o * x, y, z - 0.03], [o * x * 1.02, y, z], 0.026, 0.022, 12); };
const BODY = [
  // Wick: a lamp that never goes home
  (g) => { g.mat(CREAM, 0.45, 0, 0, 'plastic'); turned(g, [[0, 0.001], [0.004, 0.13], [0.03, 0.17], [0.1, 0.185], [0.25, 0.18], [0.4, 0.165], [0.47, 0.14], [0.5, 0.001]]); g.mat(CORAL, 0.55, 0, 0, 'cloth'); turned(g, [[0.43, 0.262], [0.435, 0.27], [0.5, 0.235], [0.6, 0.165], [0.67, 0.12], [0.69, 0.1], [0.692, 0.001]]); g.mat([1, 0.72, 0.38], 0.4, 0, 1.3, 'glow'); g.m = UPR; g.lathe([[0.44, 0.001], [0.44, 0.255]].reverse(), 24); g.m = null; g.mat(SUN, 0.4, 0, 0, 'plastic'); turned(g, [[0.43, 0.266], [0.43, 0.278], [0.448, 0.276], [0.45, 0.262]]); g.tube([0, 0.69, 0], [0, 0.73, 0], 0.018, 0.018, 10); turned(g, [[0.72, 0.001], [0.728, 0.025], [0.75, 0.033], [0.772, 0.025], [0.78, 0.001]], 12); smile(g, 0.255, 0.181); cheeks(g, 0.12, 0.275, 0.146); },
  // Pile: three trays of paper that began to think
  (g) => { [[0, 0.21, 0.2, 0.02], [0.2, 0.19, 0.185, -0.012], [0.44, 0.2, 0.17, 0.012]].forEach(([y, w, d, o], i) => { const h = i === 1 ? 0.225 : i ? 0.15 : 0.185; g.mat(SKY[i], 0.45, 0, 0, 'plastic').bev(-w + o, y, -d, w + o, y + h, d, 0.05, 3); if (i < 2) g.mat(CREAM, 0.85).box(-w * 0.86, y + h - 0.01, -d * 0.86, w * 0.86, y + h + 0.03, d * 0.86); }); g.mat(CREAM, 0.85); for (let i = 0; i < 3; i++) { const a = i * 0.35 - 0.3, c = Math.cos(a) * 0.12, s = Math.sin(a) * 0.12, y = 0.592 + i * 0.006; g.quad([-c - s, y, c - s], [c - s, y, c + s], [c + s, y, s - c], [s - c, y, -c - s]); } g.mat(SUN, 0.8).box(-0.15, 0.47, 0.171, -0.06, 0.56, 0.175); smile(g, 0.275, 0.187); cheeks(g, 0.14, 0.295, 0.189); },
  // Ringo: a pear on the phone all day
  (g) => { g.mat(MINT, 0.45, 0, 0, 'plastic'); turned(g, [[0, 0.001], [0.004, 0.14], [0.04, 0.195], [0.12, 0.222], [0.2, 0.22], [0.3, 0.2], [0.42, 0.178], [0.52, 0.155], [0.6, 0.11], [0.645, 0.05], [0.655, 0.001]]); g.mat(INK, 0.4, 0, 0, 'plastic'); let p = null; for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI, q = [Math.cos(a) * 0.205, 0.4 + Math.sin(a) * 0.272, -0.01]; if (p) g.tube(p, q, 0.016, 0.016, 8); p = q; } for (const o of [-1, 1]) { g.mat(SUN, 0.45, 0, 0, 'plastic').tube([o * 0.165, 0.39, -0.01], [o * 0.225, 0.39, -0.01], 0.07, 0.062, 18); g.mat(INK, 0.5, 0, 0, 'plastic').tube([o * 0.225, 0.39, -0.01], [o * 0.232, 0.39, -0.01], 0.035, 0.03, 14); } g.tube([0.2, 0.36, 0.02], [0.19, 0.26, 0.17], 0.008, 0.008, 6).tube([0.19, 0.26, 0.17], [0.1, 0.225, 0.235], 0.008, 0.008, 6); g.mat(CORAL, 0.6, 0, 0, 'plastic').tube([0.105, 0.226, 0.232], [0.07, 0.222, 0.246], 0.017, 0.015, 10); smile(g, 0.24, 0.214, 0.03); cheeks(g, 0.13, 0.262, 0.166); },
];
const eyeGeo = (g) => { g.mat(INK, 0.12, 0, 0, 'plastic'); g.m = new T.Matrix4().makeScale(1, 1.3, 1).multiply(new T.Matrix4().makeRotationY(-Math.PI / 2)); g.lathe([[-0.012, 0.034], [0, 0.033], [0.007, 0.026], [0.012, 0.014], [0.0135, 0.001]], 18, { angle: 60 }); g.m = null; g.mat([1, 1, 1], 0.3, 0, 0.9, 'glow').tube([-0.01, 0.016, 0.008], [-0.01, 0.016, 0.0145], 0.009, 0.008, 8).tube([0.009, -0.014, 0.01], [0.009, -0.014, 0.0142], 0.005, 0.004, 6); };
const armGeo = (g) => { g.mat(INK, 0.6, 0, 0, 'rubber').tube([0, 0, 0], [0, 0, ARM - 0.03], 0.017, 0.017, 8, 0); g.mat(CREAM, 0.5, 0, 0, 'plastic'); g.m = new T.Matrix4().makeRotationY(-Math.PI / 2); g.lathe([[ARM - 0.06, 0.001], [ARM - 0.05, 0.026], [ARM - 0.02, 0.04], [ARM + 0.01, 0.034], [ARM + 0.025, 0.001]], 12, { angle: 60 }); g.m = null; };
const M = new T.Matrix4(), A = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(0, 0, 0, 'YXZ'), p0 = new V(), p1 = new V(), S = new V(), FWD = new V(0, 0, 1);
export class Mascots {
  constructor(G) { this.G = G; this.list = []; this.meshes = null; this.said = 0; }
  // the meshes are only in the scene while one of them is near
  show(on) {
    if (!!this.meshes === on) return; const W = this.G.world; if (!on) { for (const m of this.meshes) { this.G.scene.remove(m); m.dispose(); const i = W.casters.indexOf(m); if (i >= 0) W.casters.splice(i, 1); } this.meshes = null; return; }
    this.geo ||= [...BODY, eyeGeo, armGeo].map((f) => MB.run(W.low, () => { const g = new MB(2000); f(g); return g.geo(); }));
    this.meshes = this.geo.map((q, i) => { const m = new T.InstancedMesh(q, WI, i < 3 ? MAX : MAX * 2); m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(T.DynamicDrawUsage); return W.add(m, i === 3 ? { cast: false } : { casc: 0 }); });
  }
  // a shot, a blast or a breaking window: down they go. Nothing in the game can hurt them
  scare(p, r) { for (const w of this.list) if (Math.abs(w.y - p.y) < 6 && Math.hypot(w.x - p.x, w.z - p.z) < Math.min(r, 24)) { if (!w.hide && w.n === 0) this.say(w, FEAR, true); w.hide = 2.6 + w.n * 0.5 + Math.random(); } }
  say(w, L, force) { const G = this.G; if (this.said > 0 && !force) return false; this.said = 3; w.pos ||= { x: w.x, y: w.y + 0.28, z: w.z }; const s = L[Math.floor(Math.random() * L.length)], T = G.audio?.speak?.(w.pos, s, 'b', 0.95 + w.kind * 0.05) || 0; this.said = Math.max(3, T); G.hud?.bark({ pos: w.pos }, s, Math.max(force ? 2 : 3.6, T + 0.3)); if (!T) for (let i = 0; i < 4; i++) { const f = 520 + w.kind * 130 + Math.random() * 260; G.audio?.tone({ p: w.pos, r: 16, f, f2: f * (0.8 + Math.random() * 0.6), t: 0.07, a: 0.01, g: 0.12, d: i * 0.1, type: 'triangle' }); } return true; }
  update(dt) {
    const G = this.G, P = G.player, L = this.list; this.said -= dt; L.length = 0; for (const a of G.interiors.on.values()) for (const w of crew(a.P)) if (L.length < MAX) L.push(w); this.show(L.length > 0); if (!L.length) return; const N = [0, 0, 0, 0, 0], put = (i, m) => this.meshes[i].setMatrixAt(N[i]++, m);
    for (const w of L) {
      w.t += dt; w.cd -= dt; const dx = P.p.x - w.x, dz = P.p.z - w.z, d = Math.hypot(dx, dz), near = d < 5.5 && Math.abs(P.p.y - w.y) < 2.2 && !P.dead; if (w.hide > 0) { w.hide -= dt; if (w.hide <= 0) { w.hide = 0; if (near && w.n === 0) this.say(w, CALM); } }
      w.duck = damp(w.duck, w.hide > 0 ? 1 : 0, w.hide > 0 ? 9 : 4, dt); w.look = damp(w.look, near && !w.hide ? 1 : 0, 6, dt); w.turn = near ? w.turn + wrap(Math.atan2(dx, dz) - w.yaw - w.turn) * (1 - Math.exp(-7 * dt)) : damp(w.turn, 0, 4, dt); w.turn = wrap(w.turn);
      if (near && d < 4.5 && w.look > 0.7 && w.cd <= 0 && this.said <= 0 && G.phys.sees({ x: P.p.x, y: P.p.y + 1.6, z: P.p.z }, { x: w.x, y: w.y + 0.6, z: w.z }) && this.say(w, SAY[w.kind])) w.cd = 25;
      // off the chair first, then in under the desk
      const down = smooth(0, 0.6, w.duck), under = smooth(0.4, 1, w.duck), t = w.t, k = w.look, go = under * (w.d + w.deep), type = (1 - k) * (1 - down), pit = type * 0.16 - k * clamp(Math.atan2(P.p.y + 1.55 - w.y - 0.35, Math.max(d, 0.6)), 0, 0.42) + down * 0.12, sq = 1 + Math.sin(t * 2.3) * 0.012 - down * 0.17, yaw = w.yaw + w.turn * k;
      E.set(pit, yaw + Math.sin(t * 0.9) * 0.05 * type, Math.sin(t * 3.1) * 0.05 * k + Math.sin(t * 34) * 0.012 * down); M.compose(p0.set(w.x + w.fx * go, lerp(w.y + Math.abs(Math.sin(t * 4)) * 0.012 * k, w.floor, down), w.z + w.fz * go), Q.setFromEuler(E), S.set(2 - sq, sq, 2 - sq)); put(w.kind, M);
      const blink = down > 0.3 || (t + w.n * 1.7) % 3.7 < 0.13 ? 0.14 : 1 + k * 0.12, e = EYE[w.kind]; for (const o of [-1, 1]) {
        A.compose(p0.set(o * e[0], e[1] - type * 0.008, e[2]), Q.setFromAxisAngle(p1.set(0, 1, 0), o * (w.kind === 1 ? 0 : 0.36)), S.set(1, blink, 1)); put(3, A.premultiply(M));
        // hands on the keys, one up to say hello, both over the head when it gets loud
        const tap = Math.max(0, Math.sin(t * 13 + o * 1.4 + Math.sin(t * 1.7) * 2)) * 0.035, wave = o > 0 ? k : 0, z = w.d + (w.pc ? 0.2 : 0.1);
        p0.set(o * 0.18, 0.24, 0.05).applyMatrix4(M); const kx = w.x + w.fx * z + w.fz * o * 0.1, kz = w.z + w.fz * z - w.fx * o * 0.1, ky = w.top + 0.05 + tap;
        p1.set(o * lerp(0.25, 0.36, wave) + wave * Math.sin(t * 9) * 0.07, lerp(0.05, 0.5, wave), 0.1).lerp(S.set(o * 0.13, 0.62, 0.17), down).applyMatrix4(M).lerp(S.set(kx, ky, kz), type); p1.sub(p0); const l = p1.length(); A.compose(p0, Q.setFromUnitVectors(FWD, p1.divideScalar(l)), S.set(1, 1, l / ARM)); put(4, A);
      }
    }
    this.meshes.forEach((m, i) => { m.count = N[i]; m.visible = N[i] > 0; m.instanceMatrix.needsUpdate = true; });
  }
}
