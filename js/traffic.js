// Moving vehicles: somebody sits at the wheel, they keep left, obey the lights, turn at the crossings and so go round the city without end, brake for people, and can be vaulted, ridden or run across. Some stand at the kerb, waiting to be taken.
import { Jets, NOZZLE } from './jets.js';
import * as T from './lib/three.module.min.js';
import { MB } from './gfx/mb.js';
import { world as WM, worldI, glass as GM } from './gfx/mats.js';
import { lineAt, HALF, N, PITCH } from './city.js';
import { doorBay } from './plan.js';
import { lin, COL } from './world.js';
import { Fleet, BIKES, BIKE_KEYS, bikeType, findStands, wander } from './bikes.js';
import { Wreck } from './wreck.js';
import { DRIVERS, SEAT, driverGeo, cabGeo, openUp } from './drivers.js';
import { spotNear } from './fly.js';
import { LABELS } from './sea.js';
import { rng, clamp, lerp, damp, smooth, PI } from './util.js';
import { tune } from './tune.js';
// what the Dev studio can change
export const STREET = { cars: 1, pace: 1, people: 1 };
tune('Streets', 'street', STREET, [['cars', 'Cars in the traffic', 0, 1, 0.05, 'x'], ['pace', 'Speed of the traffic', 0.1, 3, 0.05, 'x'], ['people', 'People on foot', 0, 1, 0.05, 'x']]);
const { WHITE, GREY, DARK, AMBER, PALE } = COL; const GLASS = [0.012, 0.018, 0.024];
// what drivers shout when you stand in the way
export const SHOUT = ['Get off the road!', 'Move! I have a green!', 'Are you asleep? Move!', 'Pavement! That is what it is for!', 'Come on, come on!', 'I nearly hit you, you know that?', 'Out of the way!', 'Some of us have a job to get to!'];
// parts: solid boxes along the length. wz: axles, wr: wheel radius, tr: track. drive: you can take it
export const TYPES = {
  pod: { l: 4.3, w: 1.86, h: 1.42, parts: [[-2.15, 2.15, 1.38]], wz: [-1.32, 1.34], wr: 0.33, tr: 1.86, drive: true },
  coupe: { l: 4.9, w: 1.94, h: 1.28, parts: [[-2.45, 2.45, 1.24]], wz: [-1.5, 1.5], wr: 0.34, tr: 1.94, drive: true },
  taxi: { l: 4.5, w: 1.9, h: 1.6, parts: [[-2.25, 2.25, 1.55]], wz: [-1.42, 1.42], wr: 0.34, tr: 1.9, drive: true },
  // four more shapes of our own: a low car with its engine behind you, a long bonnet with a short tail, a rally hatch and a tall one for rough ground
  hawk: { l: 4.6, w: 2.0, h: 1.18, parts: [[-2.3, 2.3, 1.14]], wz: [-1.36, 1.38], wr: 0.35, tr: 2.0, drive: true },
  muscle: { l: 4.86, w: 1.98, h: 1.36, parts: [[-2.43, 2.43, 1.3]], wz: [-1.42, 1.56], wr: 0.36, tr: 1.98, drive: true },
  rally: { l: 4.54, w: 1.96, h: 1.47, parts: [[-2.27, 2.27, 1.42]], wz: [-1.36, 1.38], wr: 0.35, tr: 1.96, drive: true },
  crest: { l: 4.66, w: 2.0, h: 1.72, parts: [[-2.33, 2.33, 1.66]], wz: [-1.42, 1.44], wr: 0.41, tr: 2.0, drive: true },
  shuttle: { l: 5.38, w: 2.06, h: 2.04, parts: [[-2.69, 2.69, 1.96]], wz: [-1.74, 1.72], wr: 0.41, tr: 2.04, drive: true }, // six seats, four doors and a tailgate
  flat: { l: 8.6, w: 2.3, h: 2.5, parts: [[-4.3, 2.2, 1.12], [2.2, 4.3, 2.4]], wz: [-3.2, -2.1, 3.2], wr: 0.44, tr: 2.25 },
  van: { l: 5.6, w: 2.06, h: 2.15, parts: [[-2.8, 2.8, 2.12]], wz: [-1.8, 1.75], wr: 0.36, tr: 2.06 },
  bus: { l: 11, w: 2.5, h: 3.0, parts: [[-5.5, 5.5, 3.0]], wz: [-3.6, 3.7], wr: 0.46, tr: 2.44 } };
for (const k in BIKES) TYPES[k] = bikeType(k);
// flying cars: each is built on the body of a car on the ground, see fly.js
export const FLY = { dart: 'hawk', gale: 'coupe', nomad: 'crest' };
// what each kind sounds like
const VOICE = { hawk: 'car', muscle: 'car', rally: 'car', crest: 'car', shuttle: 'car', pod: 'car', coupe: 'car', taxi: 'taxi', van: 'van', flat: 'truck', bus: 'truck', naked: 'bike', sport: 'bike', scoot: 'bike' };
// side outlines of the cars you can drive; the cabin in drive.js is built inside the same lines
export const OUTLINE = {
  hawk: [[-2.26, 0.36, 0.80, 0, 0.91], [-2.05, 0.28, 0.88, 0, 0.98], [-1.5, 0.17, 0.91, 0.99, 1], [-0.45, 0.16, 0.84, 1.16, 1], [0.35, 0.15, 0.77, 1.12, 1], [1.2, 0.16, 0.71, 0.81, 0.99], [1.85, 0.19, 0.66, 0, 0.96], [2.26, 0.25, 0.46, 0, 0.82]],
  muscle: [[-2.39, 0.36, 0.86, 0, 0.93], [-2.2, 0.28, 0.95, 0, 0.98], [-1.5, 0.20, 0.97, 1.08, 1], [-0.55, 0.19, 0.93, 1.34, 1], [0.15, 0.19, 0.91, 1.32, 1], [0.95, 0.19, 0.89, 1.00, 1], [1.55, 0.2, 0.88, 0, 1], [2.1, 0.23, 0.84, 0, 0.98], [2.39, 0.30, 0.70, 0, 0.92]],
  rally: [[-2.23, 0.36, 0.92, 0, 0.94], [-2.08, 0.28, 0.98, 0, 0.98], [-1.72, 0.2, 1.0, 1.20, 1], [-0.8, 0.19, 0.97, 1.45, 1], [0.3, 0.19, 0.94, 1.43, 1], [1.12, 0.2, 0.89, 1.10, 1], [1.7, 0.24, 0.84, 0, 0.98], [2.23, 0.30, 0.66, 0, 0.90]],
  crest: [[-2.29, 0.46, 1.00, 0, 0.94], [-2.12, 0.38, 1.07, 0, 0.98], [-1.72, 0.31, 1.10, 1.38, 1], [-0.8, 0.30, 1.07, 1.68, 1], [0.35, 0.30, 1.05, 1.66, 1], [1.15, 0.31, 1.0, 1.28, 1], [1.75, 0.35, 0.95, 0, 0.98], [2.29, 0.44, 0.78, 0, 0.91]],
  shuttle: [[-2.66, 0.44, 1.08, 0, 0.95], [-2.56, 0.36, 1.13, 1.78, 0.985], [-1.6, 0.31, 1.14, 1.97, 1], [-0.6, 0.30, 1.12, 1.99, 1], [0.45, 0.30, 1.10, 1.94, 1], [1.38, 0.31, 1.05, 1.42, 1], [2.0, 0.35, 0.98, 0, 0.98], [2.65, 0.44, 0.80, 0, 0.91]],
  pod: [[-2.1, 0.34, 0.72, 0, 0.90], [-1.95, 0.26, 0.84, 0, 0.97], [-1.35, 0.2, 0.90, 1.18, 1], [-0.5, 0.19, 0.89, 1.40, 1], [0.5, 0.19, 0.87, 1.38, 1], [1.25, 0.2, 0.83, 1.05, 1], [1.75, 0.24, 0.77, 0, 0.97], [2.1, 0.32, 0.62, 0, 0.86]],
  coupe: [[-2.4, 0.36, 0.74, 0, 0.88], [-2.2, 0.28, 0.82, 0, 0.96], [-1.3, 0.18, 0.86, 1.02, 1], [-0.45, 0.17, 0.84, 1.26, 1], [0.3, 0.17, 0.82, 1.22, 1], [1.15, 0.18, 0.76, 0.86, 1], [1.9, 0.22, 0.70, 0, 0.97], [2.4, 0.30, 0.55, 0, 0.84]],
  taxi: [[-2.2, 0.34, 0.80, 0, 0.90], [-2.05, 0.26, 0.92, 0, 0.97], [-1.55, 0.2, 0.98, 1.30, 1], [-0.75, 0.19, 0.97, 1.57, 1], [0.35, 0.19, 0.95, 1.55, 1], [1.2, 0.2, 0.90, 1.18, 1], [1.75, 0.24, 0.84, 0, 0.97], [2.2, 0.32, 0.68, 0, 0.86]] };
// The windscreens stand steeper than the outlines above were drawn: the edge of the roof comes forward, the foot of the glass goes back
export const STAND = { hawk: [0.26, 0.24], coupe: [0.34, 0.28], shuttle: [0.34, 0.26] }, UPRIGHT = [0.38, 0.30];
for (const k in OUTLINE) { const st = OUTLINE[k], i = st.findLastIndex((r) => r[3] > 0), [f, b] = STAND[k] || UPRIGHT, R = st[i - 1], F = st[i + 1]; R[0] += f; F[0] -= b; st[i][0] = (R[0] + F[0]) / 2; st[i][3] = (R[3] + F[2]) / 2 + 0.03; }
export const TUM = { pod: 0.8, coupe: 0.78, taxi: 0.84, hawk: 0.74, muscle: 0.80, rally: 0.84, crest: 0.84, shuttle: 0.90 };
// ---- how vehicles are built. d: 2 close up, 1 close up on weak machines and phones, 0 far away. The outline is the same in all three, so nobody sees the change
const PLAS = [0.020, 0.022, 0.026], MID = lin([0.42, 0.46, 0.51]), sq = (v) => v * v, bell = (v) => Math.exp(-v * v);
// what the parts are made of: paint has a clear coat, see gfx/things.js
export const PARTS = (col) => ({ paint: [col, 0.34, 0, 0, 'paint'], glass: [GLASS, 0.05, 0, 0, 'cglass'], trim: [PLAS, 0.62, 0, 0, 'plastic'], black: [[0.010, 0.011, 0.013], 0.10, 0, 0, 'cglass'], gap: [[0.004, 0.004, 0.005], 0.9, 0, 0, 'rubber'], lip: [[0.012, 0.013, 0.015], 0.7, 0, 0, 'rubber'], amber: [AMBER, 0.34, 0, 0, 'paint'], steel: [MID, 0.36, 1, 0, 'steel'], lens: [[0.9, 0.96, 1], 0.4, 0, 5, 'glow'], tail: [[1, 0.07, 0.04], 0.4, 0, 4, 'glow'] });
// numbers of each body. nose, tail: height of the light bars. arch: gap around the tyre. fr, ba: where the painted roof starts and ends. doors: lines between the doors. belt: how far the cabin stands in from the shoulder
export const SHAPE = {
  hawk: { nose: 0.42, tail: 0.72, lw: 0.88, arch: 0.030, fr: 0.12, ba: -0.62, doors: [-0.46, 0.75], belt: 0.94, lamp: 'split' }, muscle: { nose: 0.63, tail: 0.76, lw: 0.86, arch: 0.034, fr: 0.04, ba: -0.80, doors: [-0.52, 0.75], belt: 0.95, lamp: 'quad' },
  rally: { nose: 0.60, tail: 0.80, lw: 0.88, arch: 0.045, fr: 0.20, ba: -1.42, doors: [-0.42, 0.75, -1.0], belt: 0.955, lamp: 'claw', clad: true }, crest: { nose: 0.72, tail: 0.90, lw: 0.88, arch: 0.07, fr: 0.24, ba: -1.42, doors: [-0.42, 0.75, -1.0], belt: 0.955, lamp: 'claw', clad: true },
  shuttle: { nose: 0.74, tail: 0.98, lw: 0.88, arch: 0.07, fr: 0.34, ba: -2.28, doors: [-0.42, 0.75, -1.42], belt: 0.96, lamp: 'claw', clad: true },
  pod: { nose: 0.56, tail: 0.70, lw: 0.87, arch: 0.042, fr: 0.27, ba: -0.95, doors: [-0.37, 0.75, -0.91], belt: 0.955 }, coupe: { nose: 0.50, tail: 0.70, lw: 0.86, arch: 0.034, fr: 0.07, ba: -0.72, doors: [-0.52, 0.75], belt: 0.955 }, taxi: { nose: 0.60, tail: 0.76, lw: 0.87, arch: 0.04, fr: 0.24, ba: -1.05, doors: [-0.42, 0.75, -1.0], belt: 0.955 },
  van: { nose: 0.60, tail: 0.98, lw: 0.86, arch: 0.05, fr: 1.32, ba: -9, doors: [0.42, 1.31], belt: 0.985, box: true } };
for (const k in OUTLINE) SHAPE[k].fr += (STAND[k] || UPRIGHT)[0];
for (const k in FLY) { const b = FLY[k]; TYPES[k] = { ...TYPES[b], fly: true }; OUTLINE[k] = OUTLINE[b]; TUM[k] = TUM[b]; SHAPE[k] = SHAPE[b]; SEAT[k] = SEAT[b]; VOICE[k] = 'taxi'; }
const VAN = [[-2.75, 0.32, 1.06, 2.10, 1], [-2.6, 0.26, 1.08, 2.13, 1], [0.6, 0.24, 1.08, 2.12, 1], [1.5, 0.24, 1.05, 1.92, 1], [2.3, 0.26, 0.98, 1.12, 0.985], [2.75, 0.34, 0.8, 0, 0.93]];
// one value of the outline at any z, as a soft curve through the stations
const curve = (P) => { const n = P.length, m = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); }); return (z) => { if (z <= P[0][0]) return P[0][1]; if (z >= P[n - 1][0]) return P[n - 1][1]; let i = 0; while (P[i + 1][0] < z) i++; const h = P[i + 1][0] - P[i][0], t = (z - P[i][0]) / h, u = 1 - t; return u * u * (1 + 2 * t) * P[i][1] + t * t * (3 - 2 * t) * P[i + 1][1] + h * t * u * (u * m[i] - t * m[i + 1]); }; };
const forms = {};
export function form(k) {
  if (forms[k]) return forms[k]; const t = TYPES[k], q = SHAPE[k], st = OUTLINE[k] || VAN, L = t.l / 2 - 0.005, W = t.w / 2, e = st[st.length - 1], s0 = st[0], wh = t.wz.map((z) => ({ z, y: t.wr, R: t.wr + q.arch })), RE = 0.20, RP = 0.085;
  const lift = (p, i, v) => p.map((r, j) => (j === i ? [r[0], Math.max(r[1], v)] : r)), up = curve(lift(lift(st.map((r) => [r[0], r[2]]), 0, q.tail + 0.105), st.length - 1, q.nose + 0.105)), fl = curve(st.map((r) => [r[0], r[1]])), wd = curve(st.map((r) => [r[0], r[4]])), roofs = st.filter((r) => r[3] > r[2] + 0.02), i0 = Math.max(0, st.indexOf(roofs[0]) - (q.box ? 0 : 1)), i1 = st.indexOf(roofs[roofs.length - 1]) + 1, z0 = q.box ? -L : st[i0][0], z1 = st[i1][0], rf = curve(st.slice(i0, i1 + 1).map((r) => [r[0], Math.max(r[3], up(r[0]))]));
  const end = (z) => { const u = clamp((Math.abs(z) - (L - RE)) / RE); return 1 - Math.sqrt(1 - u * u); }, half = (z) => W * wd(z) - RP * end(z);
  // side of the body: [x, y] from the inside of the sill up over the shoulder to the middle of the bonnet
  const side = (z, open = 0) => { const c = end(z), a = half(z); let y0 = fl(z) + 0.06 * c, top = up(z) - 0.055 * c, ar = 0, near = 0, bump = 0; for (const w of wh) { const d = z - w.z; if (Math.abs(d) <= w.R + 1e-6 && !(open && Math.abs(d) > w.R - 1e-3)) { y0 = Math.max(y0, w.y + Math.sqrt(Math.max(0, w.R * w.R - d * d))); ar = 1; } near = Math.max(near, bell(d / (w.R * 1.25))); bump = Math.max(bump, (w.y + w.R + 0.080 - up(w.z)) * bell(d / 0.42)); }
    const ts = Math.max(top, top + Math.max(0, bump)), yb = y0 + 0.042, H = ts - yb, s = (1 - near) * (Math.abs(z) < 1.6 ? 1 : 0.3) * 0.012; return [[ar ? 0.02 : a - 0.13, y0 + (ar ? 0.004 : 0)], [a - 0.014, y0], [a - s * 0.6, yb], [a - s * 1.25, yb + H * 0.30], [a - s * 0.75, yb + H * 0.56], [a, yb + H * 0.76], [a - 0.012, Math.max(yb + H * 0.80, ts - 0.052)], [a - 0.040, Math.max(yb + H * 0.92, ts - 0.014)], [a - 0.095, ts], [a * 0.62, top + 0.014], [a * 0.52, top + 0.008], [0, top + 0.024 * (1 - c)]]; };
  const xAt = (z, y) => { const p = side(z); for (let i = 1; i < 8; i++) if (y <= p[i + 1][1]) return lerp(p[i][0], p[i + 1][0], clamp((y - p[i][1]) / Math.max(1e-4, p[i + 1][1] - p[i][1]))); return p[8][0]; };
  // where the front (d 1) or the tail (d -1) is at x
  const nose = (x, d) => { x = Math.abs(x); if (half(d * L) >= x) return d * L; let a = L - 0.9, b = L; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; half(d * m) > x ? (a = m) : (b = m); } return d * a; };
  return (forms[k] = { t, q, st, L, W, wh, up, fl, half, side, xAt, nose, z0, z1, rf, box: q.box });
}
// the painted lower half. part: 'all', 'hull' (without the two front doors) or 'door' (only the one on side s: 1 left, -1 right)
// zs: the stretches along the car that belong to a door, front one unless told otherwise. s 0: both sides, for the tailgate
export function lowerBody(g, k, col, d, part = 'all', s = 1, zs) {
  const f = form(k), { q, L, wh, z0, z1 } = f, Z = [], cols = d ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] : [0, 1, 3, 5, 7, 8, 11], gaps = d > 1 || part !== 'all' ? q.doors : [], cut = zs || [[q.doors[0], q.doors[1]]];
  for (const e of [1, -1]) for (const u of d > 1 ? [1, 0.97, 0.86, 0.62, 0.3, 0] : d ? [1, 0.9, 0.6, 0] : [1, 0.75, 0]) Z.push([e * (L - 0.20 + 0.20 * u), 0]); for (const w of wh) { const n = [4, 6, 10][d]; for (let i = 0; i <= n; i++) Z.push([w.z - Math.cos((i / n) * PI) * w.R, 0]); Z.push([w.z - w.R, -1], [w.z + w.R, 1]); }
  const inside = (a, b) => cut.some(([u, v]) => a > u - 1e-4 && b < v + 1e-4); for (const z of gaps) { const e = z === q.doors[1] ? 1 : -1; Z.push([z, 2], [z + e * 0.009, 2]); } const lo = wh[0].z + wh[0].R, hi = wh[1].z - wh[1].R, n = d ? 5 : 1; for (let i = 1; i < n + (d ? 0 : 1); i++) { const z = lerp(lo, hi, i / (n + (d ? 0 : 1))); if (!gaps.some((u) => Math.abs(u - z) < 0.09)) Z.push([z, 0]); }
  Z.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const rows = Z.map(([z, o]) => { const p = f.side(z, o === -1 || o === 1), P = cols.map((i) => [p[i][0], p[i][1], z]); return [...P, ...P.slice(0, -1).reverse().map((v) => [-v[0], v[1], z])]; }), m = rows[0].length;
  for (const r of [rows[0], rows[rows.length - 1]]) r[0][0] = r[m - 1][0] = 0; const squash = (r, e, w, dz) => { const y = (f.side(e)[1][1] + f.up(e)) / 2; return r.map((p) => [p[0] * w, y + (p[1] - y) * w, e + dz]); }, A = rows[0], B = rows[rows.length - 1]; Z.unshift([-L - 1, 0], [-L - 1, 0]); Z.push([L + 1, 0], [L + 1, 0]); rows.unshift(squash(A, -L, 0, -0.005), squash(A, -L, 0.6, -0.004)); rows.push(squash(B, L, 0.6, 0.004), squash(B, L, 0, 0.005));
  const mid = (m - 1) / 2, ns = d ? 8 : 5; g.sheet(rows, { angle: 42, inset: { gap: 0.014 }, pick: PARTS(col), tag: (i, j) => { const a = Z[i][0], b = Z[i + 1][0], z = (a + b) / 2, e = j < mid ? j : m - 2 - j, sd = j < mid ? 1 : -1; if (z > z0 + 0.12 && z < z1 - 0.3 && e >= ns) return null; if (part !== 'all') { const in1 = inside(a, b); if (part === 'hull' ? in1 : !in1 || (s && sd !== s)) return null; } if (Z[i][1] === 2 && Z[i + 1][1] === 2 && b - a < 0.012 && e > 0 && e < ns) return 'gap'; if (Math.abs(z) > L) return 'paint'; if (e === 0) return 'gap'; if (e === 1 || (q.clad && d && e === 2)) return 'trim'; return 'paint'; } });
  if (part === 'door') return g; if (part === 'all') g.mat([0.008, 0.009, 0.010], 0.95, 0, 0, 'rubber').box(-f.W + 0.27, f.fl(0) - 0.02, -L + 0.16, f.W - 0.27, 0.52, L - 0.16, part === 'all' ? 55 : 7); return g;
}
// a band that follows the round front (e 1) or tail (e -1): from x0 to x1, y0 to y1, standing off by o
function band(g, f, e, x0, x1, y0, y1, o, n, mat, soft = 0.008) { const C = []; for (let i = 0; i <= n; i++) { const x = (n > 5 ? (x0 + x1) / 2 + ((x1 - x0) / 2) * Math.sin((i / n - 0.5) * PI) : lerp(x0, x1, i / n)) * e, h = 0.004, z = f.nose(x, e), za = f.nose(x - h, e), zb = f.nose(x + h, e), dx = 2 * h, dz = zb - za, l = Math.hypot(dx, dz); C.push([x, z, (-dz / l) * e, (dx / l) * e]); } const at = (y, w) => C.map(([x, z, a, b]) => [x + a * w, y, z + b * w]); g.mat(...mat); g.sheet(MB.low || !soft ? [at(y0, o), at(y1, o)] : [at(y0, -0.004), at(y0 + soft * 0.3, o * 0.7), at(y0 + soft, o), at(y1 - soft, o), at(y1 - soft * 0.3, o * 0.7), at(y1, -0.004)], { angle: 60 }); }
// the lamps of the newer shapes. split: a hair line above two blocks, quad: two pairs behind and angled bars in front, claw: a hook at each corner
function signature(g, f, e, w, y, m, d, kind) {
  const seg = (a, b, y0, y1) => { for (const s of [1, -1]) band(g, f, e, Math.min(s * a, s * b) * w, Math.max(s * a, s * b) * w, y + y0, y + y1, 0.017, d ? 5 : 2, m, d ? 0.005 : 0); };
  if (kind === 'split') { band(g, f, e, -w, w, y + 0.046, y + 0.058, 0.016, d ? 14 : 6, m, 0); seg(0.60, 1, -0.018, 0.018); } else if (kind === 'quad') { if (e < 0) { seg(0.36, 0.60, -0.018, 0.050); seg(0.70, 0.94, -0.018, 0.050); } else { seg(0.52, 1, 0.034, 0.052); seg(0.60, 0.74, -0.020, 0.016); seg(0.80, 0.94, -0.020, 0.016); } }
  else { seg(0.56, 1, 0.038, 0.056); seg(0.56, 0.615, -0.020, 0.040); seg(0.56, 0.90, -0.024, -0.006); if (d && e < 0) band(g, f, e, -w * 0.5, w * 0.5, y + 0.044, y + 0.052, 0.014, 6, m, 0); }
}
// wings, scoops, stripes, rails: what makes each of the newer shapes its own
export function extras(g, k, col, d) {
  if (FLY[k]) { rings(g, k, d); k = FLY[k]; }
  if (!SHAPE[k]?.lamp) return g; const f = form(k), M = PARTS(col), { L, W } = f, low = d < 1, top = (z, x = 0) => { const p = f.side(z), a = p[10], b = p[11]; return lerp(b[1], a[1], clamp(Math.abs(x) / Math.max(0.01, a[0]))); }, bx = (m, x0, y0, z0, x1, y1, z1, r = 0.012) => { g.mat(...m); low ? g.box(x0, y0, z0, x1, y1, z1) : g.rbox(x0, y0, z0, x1, y1, z1, r); }, both = (fn) => { for (const s of [1, -1]) fn(s); };
  const pair = (m, a, b, y0, z0, y1, z1, r) => both((s) => bx(m, Math.min(s * a, s * b), y0, z0, Math.max(s * a, s * b), y1, z1, r));
  const run = (m, x0, x1, z0, z1, o) => { g.mat(...m); const n = low ? 3 : 8, rows = []; for (let i = 0; i <= n; i++) { const z = lerp(z0, z1, i / n); rows.push([[x1, top(z, x1) + o, z], [x0, top(z, x0) + o, z]]); } g.sheet(rows, { angle: 70 }); };
  const yf = f.side(L - 0.04)[1][1], yb = f.side(-L + 0.04)[1][1], lip = (z = 0.034) => bx(M.trim, -W * 0.80, yf - 0.014, L - 0.26, W * 0.80, yf + 0.010, L + z, 0.008);
  const fins = (n, w) => { if (!low) for (let i = 0; i < n; i++) { const x = lerp(-w, w, i / (n - 1)); bx(M.trim, x - 0.008, yb - 0.055, -L - 0.022, x + 0.008, yb + 0.055, -L + 0.16, 0.004); } };
  if (k === 'hawk') {
    const y = f.up(-L + 0.2) + 0.15; bx(M.trim, -W * 0.84, y, -L + 0.0, W * 0.84, y + 0.022, -L + 0.27, 0.01); pair(M.trim, W * 0.82, W * 0.84, y - 0.10, -L + 0.0, y + 0.05, -L + 0.28, 0.006); pair(M.trim, 0.42, 0.45, y - 0.16, -L + 0.10, y + 0.01, -L + 0.20, 0.006);
    g.mat(...M.black); stripe(g, k, -0.98, -0.60, 0.44, 0.70, 0.004); g.mat(...M.black); stripe(g, k, 0.55, 0.86, 0.40, 0.46, 0.004); if (!low) for (let i = 0; i < 4; i++) bx(M.trim, -0.42, top(-1.62 - i * 0.09, 0.4) + 0.006, -1.66 - i * 0.09, 0.42, top(-1.62 - i * 0.09, 0.4) + 0.028, -1.61 - i * 0.09, 0.006); lip(); fins(6, W * 0.6);
  } else if (k === 'muscle') {
    const c = lum(col) > 0.2 ? PARTS(DARK).paint : PARTS(AMBER).paint; both((s) => { run(c, Math.min(s * 0.09, s * 0.33), Math.max(s * 0.09, s * 0.33), f.z1 + 0.06, L - 0.16, low ? 0.012 : 0.004); run(c, Math.min(s * 0.09, s * 0.33), Math.max(s * 0.09, s * 0.33), -L + 0.14, f.z0 - 0.04, low ? 0.012 : 0.004); });
    const z = 1.72; bx(M.paint, -0.36, top(z) - 0.03, z - 0.20, 0.36, top(z) + 0.055, z + 0.22, 0.03); bx(M.gap, -0.30, top(z) + 0.012, z + 0.205, 0.30, top(z) + 0.040, z + 0.226, 0.004); const y = f.up(-L + 0.16); bx(M.paint, -W * 0.80, y - 0.02, -L + 0.03, W * 0.80, y + 0.055, -L + 0.17, 0.02); lip(0.02);
    g.mat(...M.black); stripe(g, k, 0.92, 1.10, 0.50, 0.72, 0.004); fins(4, 0.5);
  } else if (k === 'rally') {
    const y = 1.50; bx(M.paint, -W * 0.72, y, -2.06, W * 0.72, y + 0.030, -1.74, 0.012); pair(M.trim, W * 0.71, W * 0.735, y - 0.16, -2.08, y + 0.05, -1.72, 0.008); pair(M.trim, 0.42, 0.455, f.rf(-1.62) - 0.05, -1.80, y + 0.01, -1.58, 0.008);
    const z = 1.80; bx(M.paint, -0.30, top(z) - 0.05, z - 0.22, 0.30, top(z) + 0.075, z + 0.12, 0.03); bx(M.gap, -0.25, top(z) + 0.004, z + 0.105, 0.25, top(z) + 0.055, z + 0.126, 0.004); lip(); g.mat(...M.amber); stripe(g, k, -0.90, 0.86, 0.325, 0.345, 0.008); fins(5, 0.55);
  } else {
    const y0 = f.rf(-0.3) + 0.012; both((s) => { const x = W * 0.70; bx(M.steel, Math.min(s * x, s * (x + 0.035)), y0 + 0.035, -1.05, Math.max(s * x, s * (x + 0.035)), y0 + 0.065, 0.12, 0.012); for (const z of [-1.0, -0.45, 0.06]) bx(M.trim, Math.min(s * x, s * (x + 0.035)), y0 - 0.06, z - 0.03, Math.max(s * x, s * (x + 0.035)), y0 + 0.04, z + 0.03, 0.006); }); bx(M.steel, -0.42, yf - 0.03, L - 0.16, 0.42, yf + 0.075, L + 0.014, 0.02); bx(M.steel, -0.42, yb - 0.03, -L - 0.014, 0.42, yb + 0.075, -L + 0.16, 0.02); const y = f.rf(-1.5); bx(M.paint, -W * 0.70, y - 0.02, -1.86, W * 0.70, y + 0.02, -1.50, 0.012);
  }
  return g;
}
// the chassis: a closed tray from sill to sill, arched over the fans, with a keel down the middle, and the two thrusters it carries at the back
function belly(g, k, d) {
  const t = TYPES[k], f = form(k), L = f.L - 0.03, M = PARTS(WHITE), zs = []; for (let z = -L; z < L; z += d ? 0.12 : 0.3) zs.push(z); for (const w of f.wh) for (const e of [-1, 1]) zs.push(w.z + e * (w.R + 0.03), w.z + e * (w.R - 0.03)); zs.push(L); zs.sort((a, b) => a - b);
  const rows = zs.map((z) => { const a = f.half(z), y = f.side(z)[1][1], e = smooth(L - 0.5, L, Math.abs(z)), over = f.wh.some((w) => Math.abs(z - w.z) < w.R), h = [over ? 0.47 : f.fl(z) - 0.02, lerp(0.15, f.fl(z), e)], P = over ? [[a - 0.05, y + 0.01], [a - 0.07, h[0] + 0.03], [0.24, h[0]], [0.17, h[1] + 0.03], [0.13, h[1]]] : [[a - 0.03, y + 0.012], [a - 0.10, h[0]], [Math.min(a * 0.6, a - 0.12), Math.min(h[0], h[1] + 0.05)], [0.17, h[1] + 0.012], [0.13, h[1]]]; return [...P.map(([x, v]) => [x, v, z]), ...P.reverse().map(([x, v]) => [-x, v, z])].reverse(); });
  g.mat([0.075, 0.08, 0.088], 0.55, 0.4, 0, 'plastic'); g.sheet(rows, { angle: 30 }); if (d) { g.mat(...M.steel); for (const z of [-0.7, 0, 0.7]) g.box(-0.62, f.fl(z) - 0.045, z - 0.03, 0.62, f.fl(z) - 0.015, z + 0.03); }
  const was = g.m, n = [8, 14, 22][d], [x, y, z] = NOZZLE(t); for (const s of [1, -1]) { g.m = new T.Matrix4().makeRotationY(PI / 2).setPosition(s * x, y, z); g.mat(...M.steel).lathe([[-0.34, 0.07], [-0.22, 0.125], [-0.04, 0.12], [0, 0.10], [-0.02, 0.085], [-0.16, 0.07]], n, { angle: 40 }); g.mat([0.35, 0.8, 1], 0.4, 0, 3, 'glow').lathe([[-0.15, 0.07], [-0.15, 0]], n); } g.m = was;
}
// lift rings in the four corners, the light under them, fins at the tail and a line of light along the sill
function rings(g, k, d) {
  const t = TYPES[k], f = form(k), n = [12, 20, 32][d], M = PARTS(WHITE), ICE = [[0.45, 0.85, 1], 0.4, 0, 6, 'glow'], was = g.m;
  for (const z of t.wz) for (const s of [1, -1]) {
    const x = s * (t.tr / 2 - 0.20), R = t.wr + 0.07, Y = 0.10; g.m = new T.Matrix4().makeRotationZ(PI / 2).setPosition(x, Y, z);
    g.mat(...M.paint).lathe([[0.02, R - 0.09], [0, R - 0.05], [0.04, R], [0.17, R], [0.22, R - 0.06], [0.25, R - 0.12]], n, { angle: 40 }); /* open at both ends: the fan turns in it (jets.js) */ g.mat(...M.trim).lathe([[0.25, R - 0.12], [0.23, R - 0.07], [0.02, R - 0.065]], n, { angle: 40 }).lathe([[0.03, 0], [0.05, 0.075], [0.24, 0.075], [0.29, 0]], n, { angle: 40 }); g.mat(...ICE).lathe([[0.045, R - 0.19], [0.045, R - 0.12]], n).lathe([[0.045, R - 0.12], [0.045, R - 0.19]], n).lathe([[0.095, R + 0.004], [0.115, R + 0.004]], n);
    // the arm that carries it, out of the middle of the car
    g.m = was; g.mat(...M.trim).box(Math.min(s * 0.16, x + s * (R - 0.06)), Y + 0.22, z - 0.035, Math.max(s * 0.16, x + s * (R - 0.06)), Y + 0.27, z + 0.035); }
  belly(g, k, d);
  g.m = was; const L = f.L, y = f.up(-L + 0.4), W = f.W; for (const s of [1, -1]) { g.mat(...M.trim); const x = s * W * 0.80, p = (dx, h, z) => [x + s * dx, y + h, z]; for (const o of [0, 0.03]) { const q = [p(o, -0.04, -L + 0.85), p(o, -0.04, -L + 0.12), p(o + 0.10, 0.34, -L - 0.06), p(o + 0.10, 0.34, -L + 0.24)]; g.quad(...(s > 0 === o > 0 ? q.reverse() : q)); g.quad(...q.reverse()); } g.mat(...ICE).box(Math.min(s * (W - 0.02), s * (W + 0.008)), 0.300, t.wz[0] + 0.55, Math.max(s * (W - 0.02), s * (W + 0.008)), 0.318, t.wz[1] - 0.55); }
}
const lum = (c) => c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1;
// lamps, grille, bumper, number plates
export function carLamps(g, k, d, only = 0) {
  const f = form(k), { q } = f, w = f.W * q.lw, n = [6, 10, 16][d], M = PARTS(WHITE); for (const [e, y, m] of [[1, q.nose, M.lens], [-1, q.tail, M.tail]]) { if (only && e !== only) continue;
    if (d) band(g, f, e, -w - 0.03, w + 0.03, y - 0.032, y + 0.066, 0.008, n, M.black); if (q.lamp) signature(g, f, e, w, y, m, d, q.lamp); else band(g, f, e, -w, w, y + 0.002, y + (e > 0 ? 0.040 : 0.036), 0.016, n, m, 0.006); if (d && !q.lamp) for (const s of [1, -1]) { const a = s * w * 0.68, b = s * w; band(g, f, e, Math.min(a, b), Math.max(a, b), y - 0.020, y - 0.008, 0.017, 6, m, 0); if (d > 1) for (let i = 0; i < 3; i++) { const x = s * w * (0.73 + i * 0.085); band(g, f, e, Math.min(x, x + s * 0.035), Math.max(x, x + s * 0.035), y + 0.040, y + 0.053, 0.017, 2, m, 0); } }
    const lo = f.side(e * f.L)[1][1]; band(g, f, e, -w * 0.80, w * 0.80, lo + 0.012, lo + (e > 0 ? 0.090 : 0.062), 0.006, d ? n : 4, M.trim); if (d > 1) { if (e > 0) { M.gap[1] = 0.6; for (let i = 0; i < 3; i++) band(g, f, e, -w * 0.62, w * 0.62, lo + 0.022 + i * 0.021, lo + 0.031 + i * 0.021, 0.009, 8, [[0.05, 0.055, 0.062], 0.4, 1, 0, 'steel'], 0); }
      const py = e > 0 ? lo + 0.105 : lo + 0.10, z = f.nose(0.2, e) + e * 0.006; g.mat([0.78, 0.80, 0.80], 0.45, 0, 0, 'plastic').rbox(-0.2, py, Math.min(z, z + e * 0.012), 0.2, py + 0.085, Math.max(z, z + e * 0.012), 0.006); } } return g;
}
// glass house: windows sunk into the painted frame, curved screens
export function upperBody(g, k, col, d) {
  const f = form(k), { q, W, L, z0, z1, rf, up } = f, tum = TUM[k] || 0.93, c3 = d ? [0, 1, 2, 3, 4, 5, 6] : [0, 2, 4, 6], zb = q.doors[0], back = f.st.find((r) => r[3] > r[2] + 0.02)[0], Z = [z0, z1, q.fr], van = f.box; if (!van) Z.push(q.ba, back); if (d) { Z.push(zb - 0.035, zb + 0.035, z1 - 0.30, z1 - 0.12); if (van) Z.push(-L + 0.05, -L + 0.2, -0.95, -0.85, 1.28, z1 - 0.62); else Z.push(z0 + 0.30, z0 + 0.12); }
  const n = [4, 9, 13][d]; for (let i = 1; i < n; i++) { const z = lerp(z0, z1, i / n); if (!Z.some((u) => Math.abs(u - z) < 0.09)) Z.push(z); } Z.sort((a, b) => a - b); const roofZ = Math.min(...[q.fr]);
  const ring = (z) => { const y0 = up(z), h = Math.max(0.004, rf(z) - y0), c = van && z < 0 ? 1 - Math.sqrt(1 - sq(clamp((-z - (L - 0.2)) / 0.2))) : 0, a = f.half(z) * q.belt, t = a * lerp(1, tum, clamp(h / 0.55)) - c * 0.02, y1 = y0 + h - c * 0.05, H = y1 - y0, P = [[a, y0 - (f.wh.some((w) => Math.abs(z - w.z) < w.R + 0.06) ? 0.006 : 0.045)], [lerp(a, t, 0.05), y0 + Math.min(0.03, H * 0.1)], [lerp(a, t, 0.74), y0 + H * 0.76], [t * 0.968, y0 + H * 0.875], [t * 0.885, y0 + H * 0.955], [t * 0.58, y0 + H * 0.995], [0, y0 + H * 1.008]], w1 = clamp((z - roofZ) / (z1 - roofZ)), w0 = van ? 0 : clamp((q.ba - z) / (q.ba - z0)); const pt = ([x, y], i) => [x, y, z + (i > 0 ? (0.10 * w1 - 0.08 * w0) * (1 - sq(x / a)) : 0)]; const R = c3.map((i) => pt(P[i], i)); return [...R, ...R.slice(0, -1).reverse().map((v) => [-v[0], v[1], v[2]])]; };
  const rows = Z.map(ring), m = rows[0].length, mid = (m - 1) / 2; if (van) { const a = rows[0], sh = (w, dz) => a.map((p) => [p[0] * w, 1.55 + (p[1] - 1.55) * w, -L - dz]); rows.unshift(sh(0, 0.006), sh(0.7, 0.005)); Z.unshift(-L, -L); }
  const G1 = d ? 1 : 0, G2 = d ? 2 : 1, RT = d ? 4 : 2; g.sheet(rows, { angle: 40, inset: { glass: 0.012, press: 0.010 }, pick: { ...PARTS(col), press: PARTS(col).paint, lip: PARTS(col)[van ? 'paint' : 'lip'] }, tag: (i, j) => { const a = Z[i], b = Z[i + 1], z = (a + b) / 2, e = j < mid ? j : m - 2 - j; if (e >= RT) return z > q.fr || (!van && z < q.ba) ? 'glass' : 'paint'; if (e >= G1 && e < G2) { if (van) { if (z > zb && z < z1 - 0.11) return d && z < zb + 0.07 && z > zb ? 'paint' : d && z > 1.28 && z < 1.34 ? 'black' : 'glass'; return d && i > 1 && ((z > -L + 0.2 && z < -0.95) || (z > -0.85 && z < zb - 0.05)) ? 'press' : 'paint'; } if (d && z > zb - 0.036 && z < zb + 0.036) return 'black'; return z > z0 + 0.29 && z < z1 - 0.11 ? 'glass' : 'paint'; } return 'paint'; } }); return g;
}
// handles, mirrors, wipers and the seams that a drawing would show
function carBits(g, k, col, d) {
  const f = form(k), { q, z1 } = f, M = PARTS(col), hs = f.box ? [q.doors[0] + 0.12] : q.doors.length > 2 ? [q.doors[0] + 0.12, q.doors[2] + 0.12] : [q.doors[0] + 0.12]; for (const s of [1, -1]) { for (const z of hs) { const y = f.up(z) - 0.115, x = f.xAt(z + 0.08, y) * s; g.mat(...M.black).box(Math.min(x, x + s * 0.002), y - 0.020, z - 0.012, Math.max(x, x + s * 0.002), y + 0.020, z + 0.172, s > 0 ? 2 : 1); g.mat(...(k === 'coupe' ? M.steel : M.paint)).rbox(Math.min(x - s * 0.006, x + s * 0.014), y - 0.011, z, Math.max(x - s * 0.006, x + s * 0.014), y + 0.011, z + 0.16, 0.007); }
    const z = Math.min(z1 - 0.62, 0.65) + (f.box ? 0.9 : 0), y = f.up(z) + 0.035, xo = f.W + 0.05; const big = f.box ? 0.16 : 0; const i0 = g.ni, v0 = g.n; g.mat(...M.paint).pillow(xo - 0.175, y, z - 0.03, xo, y + 0.125 + big, z + 0.10, { cuts: [2, 2, 1], pad: 0.018, level: d > 1 ? 1 : 0, shape: (p) => { p[2] += p[0] < xo - 0.1 ? 0.012 : -0.012; if (p[2] > z + 0.05) { p[1] = lerp(p[1], y + 0.06 + big / 2, 0.22); p[0] = lerp(p[0], xo - 0.09, 0.14); } p[0] *= s; return p; } });
    if (s < 0) flip(g, i0, v0); g.mat([0.80, 0.86, 0.9], 0.03, 1, 0, 'chrome').box(Math.min(s * (xo - 0.155), s * (xo - 0.02)), y + 0.02, z - 0.0435, Math.max(s * (xo - 0.155), s * (xo - 0.02)), y + 0.105 + big, z - 0.042, 16); const xi = f.half(z) * 0.93; g.mat(...M.trim).box(Math.min(s * xi, s * (xo - 0.1)), y - 0.01, z + 0.02, Math.max(s * xi, s * (xo - 0.1)), y + 0.02, z + 0.06); }
  if (f.box) { const y0 = 0.42, z = -f.L - 0.006; g.mat(...M.gap).box(-0.004, y0, z - 0.004, 0.004, 2.02, z + 0.01, 51 - 32 + 3); for (const s of [1, -1]) { g.mat(...M.glass).rbox(Math.min(s * 0.10, s * 0.80), 1.24, z - 0.008, Math.max(s * 0.10, s * 0.80), 1.86, z + 0.01, 0.008); g.mat(...M.trim).rbox(Math.min(s * 0.04, s * 0.18), 1.13, z - 0.012, Math.max(s * 0.04, s * 0.18), 1.165, z + 0.01, 0.006); } } return g;
}
// mirrored points turn the last soft shape inside out: this turns its triangles and normals back
function flip(g, from, v0) { for (let i = from; i < g.ni; i += 3) { const a = g.I[i + 1]; g.I[i + 1] = g.I[i + 2]; g.I[i + 2] = a; } for (let i = v0; i < g.n; i++) for (let t = 0; t < 3; t++) g.N[i * 4 + t] *= -1; }
// a tall body as walls around a rounded floor plan. lv: heights from the bottom up, the last ones roll over into the roof. tag(z, x, face, i): what a piece is made of; face 'f', 'b', 'l' (+x), 'r'
function tower(g, { W, z0, z1, rf = 0.3, rb = 0.2, lv, roll = 0.14, cuts = [], xc = [], wheels = [], rake = () => 0, tag, col, d, inset = { glass: 0.014 }, crown = 0.02 }) {
  const C = [], ns = [2, 3, 4][d], arc = (cx, cz, r, a0) => { for (let i = 0; i <= ns; i++) { const t = a0 + ((i / ns) * PI) / 2; C.push([cx + Math.cos(t) * r, cz + Math.sin(t) * r, Math.cos(t), Math.sin(t)]); } }, xs = [...xc].sort((a, b) => a - b), zs = []; for (const w of wheels) { const n = [4, 6, 10][d]; for (let i = 0; i <= n; i++) zs.push([w.z - Math.cos((i / n) * PI) * w.R, 0]); zs.push([w.z - w.R, -1], [w.z + w.R, 1]); } for (const z of cuts) if (!zs.some((q) => Math.abs(q[0] - z) < 0.02)) zs.push([z, 0]); zs.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  // clockwise seen from above: front left to right in x, down the +x side, the tail, back up the -x side
  for (const x of xs) C.push([x, z1, 0, 1]); { const n = C.length; arc(W - rf, z1 - rf, rf, 0); C.push(...C.splice(n).reverse()); } for (const q of [...zs].reverse()) C.push([W, q[0], 1, 0, q[1]]); { const n = C.length; arc(W - rb, z0 + rb, rb, -PI / 2); C.push(...C.splice(n).reverse()); } for (const x of [...xs].reverse()) C.push([x, z0, 0, -1]); { const n = C.length; arc(-W + rb, z0 + rb, rb, -PI); C.push(...C.splice(n).reverse()); } for (const q of zs) C.push([-W, q[0], -1, 0, q[1]]); { const n = C.length; arc(-W + rf, z1 - rf, rf, PI / 2); C.push(...C.splice(n).reverse()); }
  const nr = [1, 2, 4][d], top = lv[lv.length - 1], Y = [...lv.slice(0, -1).map((y) => [y, 0])]; for (let i = 0; i <= nr; i++) { const t = ((i / nr) * PI) / 2; Y.push([top - roll + Math.sin(t) * roll, roll * (1 - Math.cos(t))]); }
  const lift = (c) => { let y = 0; if (Math.abs(c[2]) > 0.99) for (const w of wheels) { const e = Math.abs(c[1] - w.z); if (e <= w.R + 1e-6 && !c[4]) y = Math.max(y, w.y + Math.sqrt(Math.max(0, w.R * w.R - e * e))); } return y; }, rows = Y.map(([y, o], i) => C.map((c) => { const u = lift(c), yy = i < 2 && u ? Math.max(y, u + i * 0.05) : y, k = rake(yy); return [c[0] - c[2] * o, yy, c[1] - c[3] * o + (c[1] > (z0 + z1) / 2 ? k * clamp((c[1] - (z1 - rf)) / rf) : 0)]; })); const R = rows[rows.length - 1]; rows.push(R.map((p) => [p[0] * 0.6, p[1] + crown, lerp((z0 + z1) / 2, p[2], 0.97)]), R.map((p) => [0, p[1] + crown * 1.3, lerp((z0 + z1) / 2, p[2], 0.96)])); rows.unshift(C.map((c, j) => [rows[0][j][0] - c[2] * 0.3, rows[0][j][1] + 0.004, rows[0][j][2] - c[3] * 0.1]));
  const nc = C.length; g.sheet(rows, { close: true, angle: 40, inset, pick: PARTS(col), tag: (i, j) => { if (i === 0) return 'gap'; if (i > Y.length - 1) return 'paint'; const a = C[j], b = C[(j + 1) % nc], z = (a[1] + b[1]) / 2, x = (a[0] + b[0]) / 2, nx = a[2] + b[2], nz = a[3] + b[3]; return tag(z, x, Math.abs(nx) > Math.abs(nz) * 1.01 ? (nx > 0 ? 'l' : 'r') : nz > 0 ? 'f' : 'b', i - 1, Math.abs(nx) > 0.01 && Math.abs(nz) > 0.01); } }); return g;
}
const wells = (t, gap) => t.wz.map((z) => ({ z, y: t.wr, R: t.wr + gap }));
function busBody(g, col, d) {
  const t = TYPES.bus, W = 1.25, M = PARTS(col), side = [-4.72, -3.05, -1.55, -0.62, 0.62, 1.75, 3.05, 4.2], pil = d ? side.flatMap((z) => [z - 0.03, z + 0.03]) : [-4.72, 4.2]; // kerb side is +x: doors ahead of the front wheel and in the middle
  tower(g, { W, z0: -5.49, z1: 5.49, rf: 0.34, rb: 0.24, col, d, roll: 0.17, lv: d ? [0.30, 0.42, 1.03, 1.11, 1.25, 2.46, 2.58, 3.0] : [0.30, 1.03, 1.11, 1.25, 2.46, 3.0], cuts: pil, xc: d ? [-0.9, -0.012, 0.012, 0.9] : [], wheels: wells(t, 0.06), rake: (y) => -0.16 * sq(clamp((y - 1.0) / 1.9)), inset: { glass: 0.014, gap: 0.012 }, tag: (z, x, f, i, corner) => { if (!d) i = [0, 2, 3, 4, 5, 5, 6][i] ?? 7; if (i === 0) return 'trim'; const door = f === 'l' && d && z > -0.6 && z < 0.6; if (f === 'f' || (corner && z > 0)) return i >= 3 && i <= 5 ? 'glass' : 'paint'; if (door && i >= 1 && i <= 4) return 'glass'; if (i === 2) return 'amber'; if (i === 4) { if (f === 'b' && !corner) return Math.abs(x) < 0.9 ? 'glass' : 'paint'; if (corner) return 'paint'; for (const p of side) if (d && Math.abs(z - p) < 0.031) return 'black'; return z < -4.75 ? 'paint' : 'glass'; } return 'paint'; } });
  g.mat([0.9, 0.97, 1], 0.5, 0, 2.2, 'glow').box(-0.8, 2.64, 5.335, 0.8, 2.84, 5.352, 32); if (d) g.mat(...M.black).rbox(-0.86, 2.60, 5.20, 0.86, 2.88, 5.345, 0.02); g.mat([0.008, 0.009, 0.010], 0.95, 0, 0, 'rubber').box(-0.98, 0.28, -5.3, 0.98, 0.9, 5.3, 55);
  if (d) { g.mat(...M.steel); for (const s of [-1, 1]) g.box(1.236, 0.46, s * 0.02 - 0.012, 1.256, 2.44, s * 0.02 + 0.012); for (const s of [1, -1]) { g.mat(...M.trim).rbox(Math.min(s * 1.20, s * 1.305), 1.75, 5.06, Math.max(s * 1.20, s * 1.305), 2.25, 5.30, 0.045, 3); g.mat([0.80, 0.86, 0.9], 0.03, 1, 0, 'chrome').box(Math.min(s * 1.215, s * 1.29), 1.80, 5.056, Math.max(s * 1.215, s * 1.29), 2.20, 5.058, 16); } g.mat(...M.trim).tube([-0.5, 1.12, 5.50], [-0.05, 1.86, 5.462], 0.010, 0.007, 6).tube([0.12, 1.12, 5.50], [0.57, 1.86, 5.462], 0.010, 0.007, 6);
    for (let i = 0; i < 6; i++) g.mat(...M.trim).box(-0.62, 0.62 + i * 0.055, -5.512, 0.62, 0.645 + i * 0.055, -5.49, 16 + 8 + 4); g.mat(...M.paint); for (const z of [-3.4, 0.2, 3.0]) g.rbox(-0.72, 3.0, z - 0.75, 0.72, 3.045, z + 0.75, 0.03); }
  ends(g, d, W, 5.49, 0.34, 0.24, 0.60, 0.68, 0.90); return g;
}
// lamps on the round corners of the tall bodies: a bar across and a thicker block at each end
function ends(g, d, W, L, rf, rb, y, y2, w, zb = -L, yo = 0) { const f = { nose: (x, e) => { const r = e > 0 ? rf : rb, l = e > 0 ? L : -zb, u = clamp((Math.abs(x) - (W - r)) / r, 0, 0.98); return e * (l - r + r * Math.sqrt(1 - u * u)); } }, M = PARTS(WHITE), n = [6, 10, 16][d], q = (e, y0, m) => { const a = W * w; if (d) band(g, f, e, -a - 0.03, a + 0.03, y0 - 0.05, y0 + 0.10, 0.010, n, M.black, 0.012); band(g, f, e, -a, a, y0, y0 + 0.045, 0.019, n, m, 0.008); if (d) for (const s of [1, -1]) for (let i = 0; i < 2; i++) { const x = s * a * (0.70 + i * 0.16); band(g, f, e, Math.min(x, x + s * 0.12), Math.max(x, x + s * 0.12), y0 + 0.056, y0 + 0.086, 0.020, 3, m, 0); } }; q(1, y, M.lens); if (y2) q(-1, y2, M.tail); if (d) band(g, f, 1, -W * 0.8, W * 0.8, y - 0.22, y - 0.10, 0.008, n, M.trim); void yo; }
function truckBody(g, col, d) {
  const t = TYPES.flat, M = PARTS(col), W = 1.14; // cab from 2.25 to 4.28, bed from -4.3 to 2.15 with its top at 1.12
  g.m = null; tower(g, { W, z0: 2.25, z1: 4.26, rf: 0.26, rb: 0.10, col, d, roll: 0.15, lv: d ? [0.42, 0.56, 1.16, 1.30, 1.42, 2.06, 2.16, 2.4] : [0.42, 1.16, 1.42, 2.06, 2.4], cuts: d ? [2.86, 2.869, 3.9, 3.909, 2.98] : [2.9], xc: d ? [-0.8, 0.8] : [], wheels: [{ z: 3.2, y: t.wr, R: t.wr + 0.06 }], rake: (y) => -0.20 * sq(clamp((y - 1.2) / 1.2)), inset: { glass: 0.014, gap: 0.012 }, tag: (z, x, f, i, corner) => { if (!d) i = [0, 2, 4, 5, 6][i] ?? 7; if (i === 0) return 'trim'; if (f === 'f' || (corner && z > 3)) return i >= 3 && i <= 5 ? 'glass' : i === 1 && d && !corner && Math.abs(x) < 0.8 ? 'trim' : 'paint'; if (f === 'b' || corner) return 'paint'; if (d && ((z > 2.86 && z < 2.869) || (z > 3.9 && z < 3.909)) && i < 6) return 'gap'; if (i === 4) return z > 2.95 && z < 3.905 ? 'glass' : 'paint'; return 'paint'; } });
  ends(g, d, W, 4.26, 0.26, 0.10, 0.80, 0, 0.90);
  // frame, bed with rolled edges, stake pockets, tank, mudguards, tail lamps
  g.mat(...M.trim); for (const s of [1, -1]) g.box(s * 0.45 - 0.06, 0.55, -4.1, s * 0.45 + 0.06, 0.82, 3.0); g.box(-0.7, 0.5, 2.3, 0.7, 0.75, 4.0, 63); if (d) for (const z of [-3.85, -1.2, 0.1, 1.4]) g.box(-0.45, 0.6, z - 0.05, 0.45, 0.78, z + 0.05);
  g.mat(...M.steel).bev(-1.15, 0.82, -4.3, 1.15, 0.985, 2.15, 0.035, d > 1 ? 3 : 1); g.mat(PALE, 0.55, 0, 0, 'vent').box(-1.11, 0.98, -4.26, 1.11, 1.12, 2.11, 63 - 4); g.mat(AMBER, 0.5, 0, 0, 'hazard').box(-1.153, 0.865, -4.27, 1.153, 0.945, 2.12, 3).box(-1.1, 0.865, -4.303, 1.1, 0.945, -4.29, 16);
  if (d) { g.mat(...M.steel); for (const s of [1, -1]) for (let i = 0; i < 6; i++) g.bev(s * 1.135 - 0.022, 0.99, -3.9 + i * 1.12, s * 1.135 + 0.022, 1.12, -3.74 + i * 1.12, 0.008); for (const s of [1, -1]) { g.m = new T.Matrix4().makeRotationY(PI / 2).setPosition(s * 0.86, 0.52, 0.45); g.mat(...M.steel).lathe([[-0.52, 0], [-0.52, 0.16], [-0.49, 0.2], [0.49, 0.2], [0.52, 0.16], [0.52, 0]], 20, { angle: 50 }); g.m = null; g.mat(...M.trim).box(s * 0.86 - 0.205, 0.32, 0.16, s * 0.86 + 0.205, 0.75, 0.20).box(s * 0.86 - 0.205, 0.32, 0.70, s * 0.86 + 0.205, 0.75, 0.74);
      const rows = []; for (let i = 0; i <= (d > 1 ? 10 : 6); i++) { const a = lerp(-0.25, PI + 0.25, i / (d > 1 ? 10 : 6)), c = Math.cos(a), h = Math.sin(a), z = clamp(-2.65 - c * 1.06, -3.70, -1.60), y = Math.min(0.80, 0.44 + h * 0.54); rows.push([[s * 0.80, y, z], [s * 1.13, y, z], [s * 1.145, y - 0.035, z]]); } const rr = s > 0 ? rows.map((r) => r.slice().reverse()) : rows; g.mat(...M.trim).sheet(rr, { angle: 60 }).sheet(rr.map((r) => r.slice().reverse()), { angle: 60 });
      g.mat(...M.trim).rbox(Math.min(s * 1.10, s * 1.20), 1.62, 3.96, Math.max(s * 1.10, s * 1.20), 2.02, 4.10, 0.035, 3); g.mat([0.80, 0.86, 0.9], 0.03, 1, 0, 'chrome').box(Math.min(s * 1.115, s * 1.185), 1.66, 3.957, Math.max(s * 1.115, s * 1.185), 1.98, 3.959, 16); g.mat(...M.steel).rbox(Math.min(s * 1.02, s * 1.15), 0.44, 2.34, Math.max(s * 1.02, s * 1.15), 0.49, 2.72, 0.015); g.mat(...M.black).rbox(Math.min(s * W, s * (W + 0.012)), 1.21, 3.0, Math.max(s * W, s * (W + 0.012)), 1.25, 3.18, 0.005); }
    g.mat(...M.trim).tube([-0.45, 1.36, 4.30], [-0.02, 1.86, 4.215], 0.009, 0.007, 6).tube([0.15, 1.36, 4.30], [0.58, 1.86, 4.215], 0.009, 0.007, 6); }
  g.mat(...M.trim).box(-1.02, 0.56, -4.28, 1.02, 0.70, -4.2); g.mat(...M.tail).box(-0.98, 0.60, -4.296, 0.98, 0.64, -4.28, 16 + 4 + 8); return g;
}
export const paint = (k, c) => (k === 'taxi' ? WHITE : [WHITE, GREY, lin([0.30, 0.36, 0.43]), DARK, AMBER, lin([0.10, 0.27, 0.62]), lin([0.66, 0.13, 0.10]), lin([0.22, 0.42, 0.38])][c]);
// the word TAXI as flat strokes. at(u, v) gives the point on the car, u to the right and v up as you read it
function taxiWord(g, at, h) {
  const t = h * 0.2, w = h * 0.66, gap = h * 0.26; let u = -(w * 3 + t + gap * 3) / 2;
  const q = (a, b, c, d) => g.quad(at(u + a[0], a[1]), at(u + b[0], b[1]), at(u + c[0], c[1]), at(u + d[0], d[1])), bar = (a, b, c, d) => q([a, b], [c, b], [c, d], [a, d]);
  bar(0, h - t, w, h); bar(w / 2 - t / 2, 0, w / 2 + t / 2, h - t); u += w + gap;
  q([0, 0], [t, 0], [w / 2 + t / 2, h], [w / 2 - t / 2, h]); q([w - t, 0], [w, 0], [w / 2 + t / 2, h], [w / 2 - t / 2, h]); bar(w * 0.24, h * 0.24, w * 0.76, h * 0.24 + t * 0.8); u += w + gap;
  q([0, 0], [t * 1.15, 0], [w, h], [w - t * 1.15, h]); q([w - t * 1.15, 0], [w, 0], [t * 1.15, h], [0, h]); u += w + gap;
  bar(0, 0, t, h);
}
// a stripe that follows the side of the body, and stops at the wheels
function stripe(g, k, z0, z1, y0, y1, e, sides = [1, -1]) { const f = form(k), zs = [z0]; for (let z = Math.ceil(z0 / 0.22 + 0.2) * 0.22; z < z1 - 0.03; z += 0.22) zs.push(z); zs.push(z1); for (const s of sides) { const rows = zs.map((z) => { const r = [[s * (f.xAt(z, y0) + e), y0, z], [s * (f.xAt(z, y1) + e), y1, z]]; return s > 0 ? r : r.reverse(); }); g.sheet(rows, { angle: 70 }); } }
// amber band, roof light and name of a taxi. free: the light on the roof is on. runs, sides, word: only some stretches of the band, for a cabin whose doors open
export function taxiMarks(g, free, roof = true, runs = [[-2.0, 1.95]], sides = [1, -1], word = true) {
  const f = form('taxi'), o = MB.low ? 0.010 : 0, clip = runs.flatMap(([a, b]) => { let r = [[a, b]]; for (const w of f.wh) r = r.flatMap(([p, q]) => [[p, Math.min(q, w.z - w.R - 0.02)], [Math.max(p, w.z + w.R + 0.02), q]].filter((u) => u[1] - u[0] > 0.05)); return r; });
  for (const [a, b] of clip) { g.mat(AMBER, 0.34, 0, 0, 'paint'); stripe(g, 'taxi', a, b, 0.60, 0.70, 0.003 + o, sides); g.mat(DARK, 0.4, 0, 0, 'paint'); stripe(g, 'taxi', a, b, 0.572, 0.592, 0.003 + o, sides); }
  g.mat(DARK, 0.4); if (word) for (const s of sides) taxiWord(g, (u, v) => [s * (f.xAt(-s * u - 0.2, 0.745 + v) + 0.006 + o), 0.745 + v, -s * u - 0.2], 0.16);
  if (!roof) return; g.mat(DARK, 0.5, 0, 0, 'plastic').bev(-0.36, 1.545, -0.34, 0.36, 1.60, -0.10, 0.02, 2);
  free ? g.mat([1, 0.50, 0.05], 0.4, 0, 4.5, 'glow') : g.mat(lin([0.55, 0.40, 0.20]), 0.35); g.bev(-0.32, 1.595, -0.31, 0.32, 1.775, -0.13, 0.04, 3);
  g.mat([0.015, 0.018, 0.022], 0.5); for (const s of [1, -1]) taxiWord(g, (u, v) => [s * u, 1.625 + v, -0.22 + s * 0.093], 0.12);
}
// d: 2, 1 or 0, see above
export function vehicleGeo(k, c, d = 2) { return MB.run(d < 2, () => carGeo(k, c, d)); }
function carGeo(k, c, d) { const g = new MB(d ? 9000 : 1500), col = paint(k, c); if (k === 'flat') truckBody(g, col, d); else if (k === 'bus') busBody(g, col, d); else { lowerBody(g, k, col, d); upperBody(g, k, col, d); carLamps(g, k, d); extras(g, k, col, d); if (d > 1) carBits(g, k, col, d); if (k === 'taxi') taxiMarks(g, c === 0); else if (k === 'van') { g.mat(AMBER, 0.34, 0, 0, 'paint'); stripe(g, 'van', -1.38, 0.38, 0.95, 1.0, 0.003); stripe(g, 'van', -2.5, -2.24, 0.95, 1.0, 0.003); } } return g.geo(); }
// one wheel for every vehicle: radius 1, outer face at x = 0, spokes so that you can see it turn. x is squeezed to a quarter when it is put on a car
function wheelGeo(d) {
  const g = new MB(3000), TY = [[0.014, 0.015, 0.017], 0.82, 0, 0, 'rubber'], RIM = [lin([0.74, 0.77, 0.80]), 0.34, 0, 0, 'paint'], DK = [[0.030, 0.033, 0.038], 0.45, 0, 0, 'plastic'];
  if (d === 0) { g.mat(...TY).lathe([[-1, 0.9], [-0.95, 1], [-0.12, 1], [-0.02, 0.92], [0, 0.72]], 14); g.mat(...DK).lathe([[-0.10, 0.72], [-0.06, 0]], 12); g.mat(...RIM); for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2, c = Math.cos(a), s = Math.sin(a), p = (r, o, x) => [x, c * r - s * o, s * r + c * o]; g.quad(p(0.72, -0.12, 0), p(0.72, 0.12, 0), p(0.08, 0.09, -0.02), p(0.08, -0.09, -0.02)); } return g.geo(); }
  const n = d > 1 ? 36 : 22, P = { ty: TY, wall: [[0.022, 0.024, 0.027], 0.7, 0, 0, 'rubber'], rim: RIM, well: DK, disc: [lin([0.50, 0.53, 0.56]), 0.32, 1, 0, 'steel'], dark: [[0.008, 0.009, 0.010], 0.9, 0, 0, 'rubber'] };
  // tyre: two grooves, a round shoulder, a wall with a raised ring, then the lip of the rim and its deep barrel
  const T1 = d > 1 ? [[-1, 0.80], [-1, 0.92], [-0.93, 0.985], [-0.70, 1, 'ty'], [-0.70, 0.975, 'dark'], [-0.63, 0.975, 'dark'], [-0.63, 1], [-0.37, 1, 'ty'], [-0.37, 0.975, 'dark'], [-0.30, 0.975, 'dark'], [-0.30, 1], [-0.12, 0.990], [-0.04, 0.955], [-0.005, 0.90], [0, 0.85, 'wall'], [-0.018, 0.842, 'wall'], [-0.018, 0.775, 'wall'], [-0.03, 0.757, 'rim'], [0.0, 0.752, 'rim'], [0.0, 0.722, 'rim'], [-0.07, 0.700, 'rim'], [-0.10, 0.68, 'well'], [-0.60, 0.64, 'well'], [-0.62, 0, 'well']] : [[-1, 0.85], [-0.95, 0.98], [-0.8, 1], [-0.16, 1], [-0.04, 0.95], [0, 0.85, 'wall'], [-0.02, 0.76, 'rim'], [0, 0.745, 'rim'], [-0.08, 0.69, 'well'], [-0.6, 0.64, 'well'], [-0.62, 0]]; let k = 'ty'; const tags = T1.map((p) => (k = p[2] || k)); g.lathe(T1, n, { tag: (i) => tags[i], pick: P, angle: 34 });
  // brake disc and caliper, hub, bolts
  g.mat(...P.disc).lathe([[-0.60, 0.50], [-0.46, 0.50], [-0.46, 0.26]], n, { angle: 30 }); g.mat(...RIM).lathe([[-0.55, 0.20], [-0.17, 0.185], [-0.10, 0.16], [-0.085, 0.10]], d > 1 ? 20 : 12, { angle: 35 }); g.mat(...DK).lathe([[-0.10, 0.10], [-0.06, 0.088], [-0.055, 0]], d > 1 ? 16 : 10); if (d > 1) { g.mat(AMBER, 0.34, 0, 0, 'paint').box(-0.56, 0.30, -0.17, -0.34, 0.56, 0.17); }
  // five pairs of spokes that lean outwards to the rim
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const a = (i / 5) * PI * 2, at = (r, o, x) => { const t = a + (s * (0.055 + 0.150 * (r - 0.14))) / Math.max(r, 0.2) * 1.0, c = Math.cos(t), q = Math.sin(t); return [x, c * r - q * o, q * r + c * o]; }, rows = [[0.14, 0.055, -0.13], [0.30, 0.040, -0.095], [0.52, 0.036, -0.045], [0.715, 0.050, -0.03]].map(([r, w, x]) => [at(r, -w, x - 0.16), at(r, -w, x - 0.03), at(r, -w * 0.62, x), at(r, w * 0.62, x), at(r, w, x - 0.03), at(r, w, x - 0.16)]); g.mat(...RIM).sheet(rows.reverse(), { angle: 32 }); }
  return g.geo();
}
const HUES = { hawk: [6, 0, 4], muscle: [3, 6, 0], rally: [5, 0, 5], crest: [7, 1, 0], shuttle: [1, 6, 2], dart: [4, 4, 4], gale: [5, 5, 5], nomad: [3, 3, 3] };
export const laneYaw = (L) => (L.ax ? (L.d * PI) / 2 : L.d > 0 ? 0 : PI);
const _lean = new T.Matrix4(), _q = new T.Quaternion(), _half = new T.Quaternion(0, 1, 0, 0), _p = new T.Vector3(), _s = new T.Vector3(), _e = new T.Euler();
const NEARBY = 14; // how far from a junction a car starts to watch the crossing street
export class Traffic {
  constructor(G, n) {
    this.G = G; this.cars = []; this.parked = []; this.obst = []; this.lanes = []; for (let i = 0; i <= N; i++) for (const ax of [0, 1]) for (const d of [1, -1]) { const off = ax === 0 ? d * 2.5 : -d * 2.5; this.lanes.push({ i, ax, d, c: lineAt(i) + off, cars: [], id: this.lanes.length }); }
    this.E = HALF + 13; this.turners = []; this.held = new Map(); this.t = 0; this.ids = 0; const R = (this.R = rng(77)); this.meshes = {}; this.low = G.world.low; const lv = G.set.quality; this.fine = this.low || lv === 'low' ? 1 : 2; this.close = { phone: 20, low: 32, medium: 48, high: 65, ultra: 90 }[lv] || 45;
    const kinds = ['pod', 'taxi', 'rally', 'flat', 'crest', 'hawk', 'van', 'taxi', 'coupe', 'muscle', 'pod', 'crest', 'taxi', 'bus', 'rally', 'coupe', 'muscle', 'pod', 'hawk', 'van'], list = [], cnt = {}; let wheels = 0; const add = (ty, c) => { const key = ty + c; cnt[key] = (cnt[key] || 0) + 1; wheels += TYPES[ty].wz.length * 2; return { ty, c, key, t: TYPES[ty] }; };
    for (let k = 0; k < n; k++) { const ty = kinds[k % kinds.length]; list.push(add(ty, ty === 'bus' ? 0 : ty === 'taxi' ? (k % 20 < 10 ? 1 : 0) : R.pick(HUES[ty] || [0, 0, 1, 2, 3, ty === 'coupe' ? 4 : 0]))); }
    this.types = TYPES; this.wreck = new Wreck(G, this); this.bays = this.findBays(this.low ? 44 : 60); const air = this.airports(),  stand = ['taxi', 'hawk', 'coupe', 'rally', 'pod', 'muscle', 'crest', 'taxi', 'pod', 'rally', 'coupe', 'hawk', 'crest', 'muscle'], homes = this.bays.map((b, k) => { const ty = air.get(k) || stand[k % stand.length]; return add(ty, ty === 'taxi' ? 0 : HUES[ty] ? HUES[ty][k % 3] : ty === 'coupe' ? [0, 2, 4, 1][k % 4] : [0, 1, 2][k % 3]); });
    const roof = add('dart', 4);
    const all = {}, panes = {}; for (const key in cnt) { const ty = key.slice(0, -1), mk = (d) => { const g = vehicleGeo(ty, +key.slice(-1), d); if (!d) return this.inst(g, cnt[key] + 6, { casc: 1, cube: true }); this.wreck.learn(ty, +key.slice(-1), g); const [body, pane] = openUp(g, ty), m = this.inst(body, cnt[key] + 6 /* cars that friends brought */, { casc: 1, cube: true }); all[ty] = (all[ty] || 0) + cnt[key]; panes[ty] ||= pane; return m; }; this.meshes[key] = [mk(0), mk(this.fine)]; }
    // through the windows of those close to you: the cabin, whoever drives, and the panes, which weak machines do without
    this.cabs = {}; for (const ty in all) { this.cabs[ty] = [this.inst(MB.run(this.fine < 2, () => cabGeo(ty, SHAPE[ty] && !SHAPE[ty].box ? form(ty) : null)), all[ty], { cast: false })]; if (this.fine > 1) { const p = this.inst(panes[ty], all[ty], { cast: false }, GM); p.renderOrder = 11; this.cabs[ty].push(p); } }
    const av = {}; for (const p of G.peds?.list || []) av[p.h.rig.av.key] = p.h.rig.av; this.drivers = DRIVERS.map(([k]) => (av[k]?.g.attributes.position.array.length ? this.inst(driverGeo(av[k], this.fine < 2 ? 0.03 : 0), n, { cast: false }) : null));
    this.wheels = [0, this.fine].map((d) => this.inst(wheelGeo(d), wheels + (d ? 32 : 0), { casc: 1 }));
    const mids = this.lanes.filter((l) => l.i > 0 && l.i < N); list.forEach((q, k) => { const L = mids[Math.floor(((k * 7 + 3) % mids.length))]; this.join({ ...q, v: 9, vmax: R.f(8.5, 12.5) * (q.ty === 'bus' || q.ty === 'flat' ? 0.85 : 1), x: 0, z: 0, y: 0, a: 0, horn: 0, spin: 0, steer: 0, off: 0, yo: 0, dizzy: 0, boxes: [] }, L, (((k * 0.618) % 1) * 2 - 1) * (HALF - 24)); });
    homes.forEach((q, k) => { const b = this.bays[k]; this.stand({ ...q, v: 0, vmax: R.f(9, 12), x: b.x, z: b.z, y: 0.155, a: b.a, horn: 0, spin: k, steer: 0, off: 0, yo: 0, dizzy: 0, boxes: [], home: b }); });
    this.roofed = { ...roof, v: 0, x: 0, y: 0, z: 0, a: 0, horn: 0, spin: 0, steer: 0, off: 0, yo: 0, dizzy: 0, boxes: [] }; this.flyers = this.parked.filter((c) => c.t.fly);
    this.addBikes(n, mids); this.gates(); this.bayGeo(); this.M = new T.Matrix4(); this.jets = new Jets(this); this.update(0.016);
  }
  // about one motorbike to seven cars, each in a gap of its own, and some more on their stands at the kerb
  addBikes(n, mids) {
    const R = rng(909), make = (key, o) => ({ ty: key.slice(0, -1), c: +key.slice(-1), key, t: TYPES[key.slice(0, -1)], bike: true, v: 0, vmax: R.f(10, 13.5), x: 0, z: 0, y: 0, a: 0, horn: 0, spin: R() * 6, steer: 0, off: 0, yo: 0, drift: 0, lean: 0, dizzy: 0, boxes: [], ...o }), all = []; this.stands = findStands(this.G, this, this.low ? 12 : 18, lineAt, N, doorBay); this.bikes = [];
    for (let k = 0, want = Math.max(3, Math.round(n / 7)); k < want; k++) { const c = make(BIKE_KEYS[k % BIKE_KEYS.length], { v: 9, rider: true }); all.push(c); for (let q = 0; q < 60; q++) { const L = mids[Math.floor(R() * mids.length)], s = R.f(24 - HALF, HALF - 24); if (L.cars.some((o) => Math.abs(o.s - s) < 13)) continue; c.weave = R() * 5; this.join(c, L, s); break; } }
    this.stands.forEach((b, k) => { for (let i = 0; i < (k % 3 === 2 ? 1 : 2); i++) { const u = (i ? 1.18 : -1.18) * b.d, c = make(BIKE_KEYS[(k * 2 + i * 3 + (k >> 2)) % 6], { x: b.x + (b.ax ? u : 0), z: b.z + (b.ax ? 0 : u), y: 0.15, a: b.a + (R() - 0.5) * 0.10, steer: 0.34 }); c.lean = -BIKES[c.ty].side; c.home = { x: c.x, z: c.z, a: c.a, ax: b.ax }; all.push(c); this.stand(c); } });
    this.fleet = new Fleet(this.G, all, this.G.set.quality, this);
  }
  // one flying car waits on the roof where you begin
  hangar(p) { const h = spotNear(this.G, p), c = this.roofed; if (!h) return; Object.assign(c, h, { home: h }); this.stand(c); this.flyers.push(c); }
  // the outline of a car as curves, for those that have one
  shape(ty) { return SHAPE[ty] ? form(ty) : null; }
  // a vehicle fell apart: nothing of it is solid or in the way of the lights any more
  takeOut(c) { for (const b of c.boxes) { b.dead = true; b.vx = b.vz = 0; } this.drop(c); if (c.lane) { const a = c.lane.cars, i = a.indexOf(c); if (i >= 0) a.splice(i, 1); c.lane = null; } c.turn = c.hold = null; for (const l of [this.cars, this.parked, this.G.drive?.roll || []]) { const i = l.indexOf(c); if (i >= 0) l.splice(i, 1); } c.free = true; c.v = c.vx = c.vz = c.w = 0; c.roll = false; }
  // a new one of its kind: at its own place at the kerb, or in a lane far from you. False while there is no good place
  comeBack(c, P) {
    const G = this.G, fresh = () => { c.dead = false; c.dmg = 0; c.wk = null; c.taken = false; c.fall = c.lean = c.steer = c.ghost = c.dizzy = 0; c.tilt = c.wy = null; c.v = c.vx = c.vz = c.w = 0; c.pv = null; };
    if (c.home) { const h = c.home, d = Math.hypot(h.x - P.x, h.z - P.z); if (d < 45 || (d < 200 && G.inView?.(h.x, 1, h.z)) || this.parked.some((q) => Math.hypot(q.x - h.x, q.z - h.z) < (c.bike ? 1.1 : 5.2))) return false; fresh(); c.x = h.x; c.z = h.z; c.a = h.a; c.y = h.y ?? (c.bike ? 0.15 : 0.155); if (c.bike) { c.lean = -BIKES[c.ty].side; c.steer = 0.34; } this.stand(c); return true; }
    const L = this.lanes.find((l) => l.i > 0 && l.i < N && !l.cars.some((q) => q.s * l.d < -this.E + 24) && Math.hypot((l.ax ? -this.E * l.d : l.c) - P.x, (l.ax ? l.c : -this.E * l.d) - P.z) > 90); if (!L) return false; fresh(); c.v = 8; this.join(c, L, -this.E * L.d); return true;
  }
  // fewer cars than were built: the others wait outside the city and come back in at its gates
  thin(P) { const idle = (this.idle ||= []), want = Math.round((this.cars.length + idle.length) * STREET.cars); for (let i = this.cars.length - 1; i >= 0 && this.cars.length > want; i--) { const c = this.cars[i]; if (c.wk) continue; this.takeOut(c); idle.push(c); } if (this.cars.length < want && idle.length && this.comeBack(idle.at(-1), P)) idle.pop(); }
  // ---- cars that move with the traffic, and cars that stand somewhere
  drop(c) { const D = this.G.phys.dyn; for (const b of c.boxes) { const i = D.indexOf(b); if (i >= 0) D.splice(i, 1); } c.boxes = []; }
  box(c, p) { const b = { k: 'car', car: c, p, vx: 0, vz: 0, x0: 0, y0: 0.12, z0: 0, x1: 0, y1: p[2], z1: 0 }; c.boxes.push(b); this.G.phys.dyn.push(b); }
  join(c, L, s) { c.who = Math.floor(this.R() * 1e4); c.turn = c.hold = c.plan = c.at = null; this.drop(c); for (const p of c.t.parts) this.box(c, p); c.free = false; c.lane = L; c.s = s; c.y = 0; c.a = laneYaw(L); c.off = c.yo = c.steer = 0; if (c.bike) { c.rider = true; c.drift = c.dv = c.fall = c.lean = c.wh = c.pg = 0; c.tilt = null; } c.hl = c.t.l / 2; L.cars.push(c); this.cars.push(c); }
  // out of the lanes: a car on its own, standing at any angle
  stand(c) { if (c.lane) { const a = c.lane.cars, i = a.indexOf(c), j = this.cars.indexOf(c); if (i >= 0) a.splice(i, 1); if (j >= 0) this.cars.splice(j, 1); c.lane = null; c.turn = c.hold = null; } this.drop(c); for (let i = 0; i < 5; i++) this.box(c, c.t.parts[0]); c.free = true; c.hl = c.t.l / 2; this.parked.push(c); this.fit(c); }
  // solid boxes of a car at any angle: one when it stands square to the streets, five small ones along its length when it does not
  fit(c) { const w = c.t.w / 2, s = Math.sin(c.a), k = Math.cos(c.a), sq = Math.abs(s * k) < (c.bike && c.home && !c.v ? 0.12 : 0.02), vx = c.vx || 0, vz = c.vz || 0, top = (c.y || 0) + c.t.parts[0][2]; for (let i = 0; i < c.boxes.length; i++) { const b = c.boxes[i]; b.off = c.ghost > 0 || (sq && i > 0); let hx, hz, u = 0; if (sq) { hx = Math.abs(s) > 0.5 ? c.hl : w; hz = Math.abs(s) > 0.5 ? w : c.hl; } else { u = (i / 2 - 1) * (c.hl - w); hx = hz = w * (1 - 0.27 * Math.abs(2 * s * k)); } b.x0 = c.x + s * u - hx; b.x1 = c.x + s * u + hx; b.z0 = c.z + k * u - hz; b.z1 = c.z + k * u + hz; b.y0 = (c.y || 0) + 0.12; b.y1 = top; b.vx = vx; b.vz = vz; } }
  // ---- places at the kerb: a flat charging strip beside the pavement, clear of doors, ladders, lifts, lamps, crossings and launch pads
  // three that fly for every district; Dharavi and Kowloon have no kerbs, theirs stand nearest to them
  airports() { const out = new Map(), T3 = ['gale', 'nomad', 'dart'], left = () => this.bays.map((b, k) => [b, k]).filter(([, k]) => !out.has(k)); for (const [, x, z] of LABELS) left().map(([b, k]) => [Math.hypot(b.x - x, b.z - z), k]).sort((a, b) => a[0] - b[0]).slice(0, 3).forEach(([, k], i) => out.set(k, T3[i])); /* three vans for the whole crew: near the start, by the harbour and up north */ for (const n of ['Downtown', 'Harbour', 'North Side']) { const [, x, z] = LABELS.find((l) => l[0] === n), k = left().map(([b, k]) => [Math.hypot(b.x - x, b.z - z), k]).sort((a, b) => a[0] - b[0])[0]?.[1]; if (k !== undefined) out.set(k, 'shuttle'); } return out; }
  findBays(max) {
    const C = this.G.city, ph = this.G.phys, all = [], out = [];
    for (const bl of C.blocks) for (let sd = 0; sd < 4; sd++) {
      const li = sd === 0 ? bl.j : sd === 2 ? bl.j + 1 : sd === 3 ? bl.i : bl.i + 1; if (li < 1 || li > N - 1) continue; const ax = sd === 0 || sd === 2 ? 1 : 0, o = sd === 0 || sd === 3 ? 1 : -1, c = lineAt(li) + o * 4.95, base = ax ? bl.ox : bl.oz, d = ax ? -o : o; let best = null;
      for (const u of [10, 22, 27, 37, 42, 54]) {
        const a = base + u, x = ax ? a : c, z = ax ? c : a, hx = ax ? 3.3 : 1.0, hz = ax ? 1.0 : 3.3; if (!ph.free(x - hx, 0.2, z - hz, x + hx, 2.4, z + hz) || C.nearLift(x, z, 5)) continue;
        if (C.ladders?.some((l) => l.y0 < 1 && Math.abs(l.x - x) < hx + 4.5 && Math.abs(l.z - z) < hz + 4.5 && Math.abs((ax ? l.x : l.z) - a) < 3.6)) continue;
        if (C.pads?.some((q) => Math.hypot(q.x - x, q.z - z) < (q.r || 1.5) + 4.5)) continue;
        if (bl.secs.some((s) => { if (s.y0 > 0) return false; const b = doorBay(s, sd); if (b < 0) return false; const m = (ax ? s.x0 : s.z0) + (b + 0.5) * s.bw[ax ? 0 : 1]; return Math.abs(m - a) < 4; })) continue;
        const sc = this.R() + (Math.abs(u - 32) < 12 ? 0.2 : 0); if (!best || sc > best.sc) best = { x, z, a: laneYaw({ ax, d }), ax, d, o, sc, bl, sd };
      }
      if (best) { const h = Math.hypot(bl.i - 4, bl.j - 5), park = Math.min(Math.hypot(bl.i - 2, bl.j - 6), Math.hypot(bl.i - 6, bl.j - 2)); best.rank = this.R() + (h < 1.1 ? -3 : h < 2.3 ? -0.6 : 0) + (park < 0.5 ? -2 : 0); all.push(best); }
    }
    all.sort((a, b) => a.rank - b.rank); for (const b of all) { if (out.length >= max) break; if (out.filter((q) => q.bl === b.bl).length >= 2 || out.some((q) => Math.hypot(q.x - b.x, q.z - b.z) < 26)) continue; out.push(b); } return out;
  }
  bayGeo() { const g = new MB(); for (const b of this.bays) { const bx = (u0, y0, v0, u1, y1, v1, f = 63) => { const w0 = b.o * Math.min(b.o * v0, b.o * v1), w1 = b.o * Math.max(b.o * v0, b.o * v1), lo = Math.min(w0, w1), hi = Math.max(w0, w1); return b.ax ? g.box(b.x + u0, y0, b.z + lo, b.x + u1, y1, b.z + hi, f) : g.box(b.x + lo, y0, b.z + u0, b.x + hi, y1, b.z + u1, f); }; const o = b.o; // u runs along the street, v from the middle of the car towards the pavement (times o)
      g.mat(lin([0.62, 0.66, 0.70]), 0.6, 0, 0, 'plain'); bx(-3, 0, -o * 1.05, 3, 0.157, o * 0.06, 63 - 4); g.mat(AMBER, 0.4); for (const u of [-3, 2.88]) bx(u, 0.157, -o * 1.05, u + 0.12, 0.16, o * 0.98, 8); g.mat([0.75, 0.9, 1], 0.5, 0, 1.4, 'glow'); bx(-2.8, 0.157, -o * 1.02, 2.8, 0.161, -o * 0.98, 8);
      g.mat(WHITE, 0.35); bx(2.55, 0.15, o * 1.2, 2.75, 1.2, o * 1.36, 63 - 4); g.mat(AMBER, 0.4, 0, 2.5, 'glow'); bx(2.545, 0.95, o * 1.23, 2.755, 1.1, o * 1.33, 51);
      const P = (u0, v0, u1, v1, y1, k) => this.G.phys.addBox(b.ax ? { x0: b.x + u0, x1: b.x + u1, z0: b.z + Math.min(o * v0, o * v1), z1: b.z + Math.max(o * v0, o * v1), y0: 0, y1, k } : { z0: b.z + u0, z1: b.z + u1, x0: b.x + Math.min(o * v0, o * v1), x1: b.x + Math.max(o * v0, o * v1), y0: 0, y1, k }); P(-3, -1.05, 3, 0.06, 0.155, 'walk'); P(2.55, 1.2, 2.75, 1.36, 1.2, 'solid'); }
    for (const b of this.stands) { const p = (u, v, w, h, y) => (b.ax ? g.box(b.x + u - w, 0.14, b.z + v - h, b.x + u + w, y, b.z + v + h, 8) : g.box(b.x + v - h, 0.14, b.z + u - w, b.x + v + h, y, b.z + u + w, 8)); g.mat(lin([0.62, 0.66, 0.70]), 0.6); p(0, 0, 2.35, 0.46, 0.1535); g.mat(AMBER, 0.4); for (const u of [-2.31, 0, 2.31]) p(u, 0, 0.04, 0.46, 0.155); }
    this.G.world.add(new T.Mesh(g.geo(), WM), { cube: true, casc: 1 }); }
  // height of the street under a wheel
  ground(x, z) { if (x > HALF + 26) return 0.15; const f = (v) => { const i = Math.round((v + HALF) / PITCH); return i < 0 || i > N ? 99 : Math.abs(v - lineAt(i)); }; if (f(x) >= 5 && f(z) >= 5) return 0.15; for (const b of this.bays) { const dx = Math.abs(x - b.x), dz = Math.abs(z - b.z); if ((b.ax ? dx : dz) < 3 && (b.ax ? dz : dx) < 1.05) return 0.155; } return 0; }
  gates() { const g = new MB(); for (let i = 0; i <= N; i++) for (const ax of [0, 1]) for (const e of [-1, 1]) { const c = lineAt(i), a = e * (HALF + 9), b = e * (HALF + 19), lo = Math.min(a, b), hi = Math.max(a, b); const bx = (u0, y0, v0, u1, y1, v1, f) => (ax ? g.box(v0, y0, u0, v1, y1, u1, f) : g.box(u0, y0, v0, u1, y1, v1, f)); g.mat(WHITE, 0.4, 0, 0, 'panel'); bx(c - 6.4, 0, lo, c - 5.2, 5.2, hi); bx(c + 5.2, 0, lo, c + 6.4, 5.2, hi); bx(c - 6.4, 4.2, lo, c + 6.4, 5.4, hi); g.mat([0.01, 0.012, 0.015], 0.9); const m = (lo + hi) / 2; bx(c - 5.2, 0, m + e * 2 - 0.1, c + 5.2, 4.2, m + e * 2 + 0.1); g.mat(AMBER, 0.4, 0, 2.5, 'glow'); const q = e > 0 ? lo - 0.02 : hi; bx(c - 5.2, 4.24, q, c + 5.2, 4.32, q + 0.02); const y = [[c - 6.4, c - 5.2, 0, 5.4], [c + 5.2, c + 6.4, 0, 5.4], [c - 6.4, c + 6.4, 4.2, 5.4]]; for (const [u0, u1, y0, y1] of y) this.G.phys.addBox(ax ? { x0: lo, x1: hi, z0: u0, z1: u1, y0, y1, k: 'gate' } : { x0: u0, x1: u1, z0: lo, z1: hi, y0, y1, k: 'gate' }); } this.G.world.add(new T.Mesh(g.geo(), WM), { cube: true }); }
  green(i, j, ax, ahead = 0) { const p = (this.t + ahead + (i * 5 + j * 3)) % 18; return ax === 0 ? p < 7.5 : p > 9 && p < 16.5; }
  // somebody from the crossing street is still between the stop lines
  busy(L, jn) { const at = lineAt(L.i), I = this.lanes; for (const d of [0, 1]) { const X = I[(jn * 2 + (1 - L.ax)) * 2 + d]; for (const c of X.cars) { const q = (c.s - at) * X.d; if (q > -13.4 - c.hl && q < 5.4 + c.hl) return true; } } return false; }
  // slow a car down enough to stop within the gap, but never below the speed of what it follows
  lim(gap, slow) { this.want = Math.min(this.want, Math.max(slow, Math.sqrt(Math.max(0, 2 * 5.5 * (gap - 0.6))))); }
  // ---- turning. Who turns holds the crossing: nobody else starts across it until he is through. held: crossing to car, c.hold: the crossing he holds
  owner(key) { const c = this.held.get(key); return c && c.hold === key && c.lane ? c : null; }
  // the lane a turn leads to, dir 1 left, -1 right. The street beyond must go on to another crossing
  exit(L, jn, dir) { const d = (L.ax ? -L.d : L.d) * dir, to = L.i + d; return to < 0 || to > N ? null : this.lanes[(jn * 2 + (1 - L.ax)) * 2 + (d > 0 ? 0 : 1)]; }
  // where to at the next crossing: straight on or round a corner, rather where there are few. A bus or a lorry is too long for the tight corner on the left. stay: not that way again, it waited too long there
  choose(c, L, jn, stay) {
    const big = c.t.l > 7, on = jn + L.d >= 0 && jn + L.d <= N, all = []; let sum = 0; for (const dir of [0, 1, -1]) { if (dir === 0 ? !on : dir === stay || (dir === 1 && big)) continue; const M = dir ? this.exit(L, jn, dir) : L; if (!M) continue; const w = (dir ? 0.6 : 1) / (1 + M.cars.length * 0.5); all.push([dir, M, w]); sum += w; }
    if (!all.length && stay) return this.choose(c, L, jn); let r = this.R() * sum; const q = all.find((o) => (r -= o[2]) <= 0) || all[0] || [0, L]; c.at = jn; c.wait = 0; c.plan = q[0] ? { dir: q[0], M: q[1], jn, r: q[0] > 0 ? 5 : 7.5, v: q[0] > 0 ? 4.6 : 6 } : null;
  }
  // may he turn now? Not across somebody who comes towards him, and not into a street that is full right behind the corner
  clear(c, L, q) {
    const at = lineAt(q.jn), X = lineAt(L.i), M = q.M; if (q.dir < 0) for (const o of this.lanes[(L.i * 2 + L.ax) * 2 + (L.d > 0 ? 1 : 0)].cars) { if (o.turn || (o.plan && o.at === q.jn)) continue; const u = (o.s - at) * -L.d; if (u > -(16 + o.hl + o.v * 3) && u < 12 + o.hl) return false; }
    return !M.cars.some((o) => { const u = (o.s - X) * M.d; return u > -12 && u < q.r + 4 + c.hl * 2 + o.hl; });
  }
  // round the corner: a quarter of a circle from lane to lane. All this time he counts as a car of the new lane, so those behind him there brake
  corner(c, L, room, P, peds, obst, dt) {
    const q = c.turn, s = Math.sin(c.a), k = Math.cos(c.a), w = c.t.w / 2; this.want = Math.min(q.v, c.vmax * STREET.pace); if (c.dizzy > 0) this.want = 0; this.lim(room - 1.6, 1);
    const see = (o, r, l) => { const x = o.x - c.x, z = o.z - c.z, f = x * s + z * k; if (f > 0 && f < 14 && Math.abs(x * k - z * s) < w + r + 0.2) this.lim(f - c.hl - l - 0.7, 0); }; if (P && P.y < 1) see(P, 0.35, 0.3); for (const p of peds) if (p.near) see(p.h.pos, 0.2, 0.2); for (const o of obst) see(o, o.t.w / 2, o.t.w / 2);
    c.v = Math.max(0, c.v + clamp(this.want - c.v, -(this.want < c.v ? 11 : 0) * dt, 3.2 * dt)); q.u += (c.v * dt) / q.r; const u = Math.min(q.u, PI / 2), h = q.a + q.dir * u, e = q.e * (1 - u / (PI / 2)); c.a = h; c.spin += (c.v * dt) / c.t.wr;
    c.x = q.x + q.dir * q.r * (Math.cos(q.a) - Math.cos(h)) + Math.cos(h) * e; c.z = q.z + q.dir * q.r * (Math.sin(h) - Math.sin(q.a)) - Math.sin(h) * e; c.s = L.ax ? c.x : c.z; c.vx = c.v * Math.sin(h); c.vz = c.v * Math.cos(h);
    if (c.bike) c.lean = damp(c.lean || 0, -q.dir * Math.atan((c.v * c.v) / (q.r * 9.81)), 5, dt); else c.steer = damp(c.steer, q.dir * Math.atan((c.t.wz.at(-1) - c.t.wz[0]) / q.r), 6, dt); this.fit(c);
    if (q.u >= PI / 2) { c.turn = c.hold = c.plan = c.at = null; c.off = c.yo = 0; if (c.bike) c.drift = c.dv = 0; const D = this.G.phys.dyn; while (c.boxes.length > c.t.parts.length) { const i = D.indexOf(c.boxes.pop()); if (i >= 0) D.splice(i, 1); } for (const b of c.boxes) { b.off = false; b.y0 = 0.12; b.y1 = b.p[2]; } }
  }
  // out of his lane and into the corner
  swing(c) { const L = c.lane, { M, r } = c.plan, i = L.cars.indexOf(c), along = M.c - L.d * r; L.cars.splice(i, 1); M.cars.push(c); c.lane = M; c.turn = { ...c.plan, u: 0, a: laneYaw(L), x: L.ax ? along : L.c, z: L.ax ? L.c : along, e: (c.off + (c.drift || 0)) * (L.ax ? -L.d : L.d) }; c.s = M.ax ? c.x : c.z; while (c.boxes.length < 5) this.box(c, c.t.parts[0]); }
  // a driver who had to brake for you says what he thinks of it
  shout(c) { const G = this.G; if (c.bike || (this.shoutT || 0) > this.t || !G.audio?.on) return; const s = SHOUT[Math.floor(Math.random() * SHOUT.length)], T = G.audio.speak({ x: c.x, y: 1.3, z: c.z }, s, DRIVERS[c.who % DRIVERS.length][1], 0.95 + (c.who % 7) * 0.016); this.shoutT = this.t + T + 4; G.hud?.bark({ pos: c, rig: true }, s, Math.max(2.2, T + 0.3)); }
  // brake for somebody standing at o, half-width w
  look(c, L, o, w) { const a = L.ax ? o.z : o.x; if (o.y >= 1.0 || Math.abs(a - L.c) >= c.t.w / 2 + w) return; const g = ((L.ax ? o.x : o.z) - c.s) * L.d - c.t.l / 2; if (g > -0.3 && g < 11) { this.lim(g - 0.7, 0); if (c.horn <= 0 && g < 8 && c.v > 3) { c.horn = 2.5; this.G.audio?.horn({ x: c.x, y: 1, z: c.z }); if (o === this.G.player?.p) this.shout(c); } } }
  // brake for a car that stands or drives where it likes
  avoid(c, L, o, calm) { const w = o.t.w / 2, s = Math.sin(o.a), k = Math.cos(o.a); for (let i = -1; i <= 1; i++) { const u = i * (o.hl - w), x = o.x + s * u, z = o.z + k * u; if (Math.abs((L.ax ? z : x) - L.c) > c.t.w / 2 + w + 0.1) continue; const g = ((L.ax ? x : z) - c.s) * L.d - c.hl - w; if (g < -c.hl - w || g > 45) continue; this.lim(g - 1, Math.max(0, (L.ax ? o.vx || 0 : o.vz || 0) * L.d * 0.9)); if (!calm && c.horn <= 0 && g < 6 && c.v < 1) { c.horn = 5 + (c.x * 7 % 3); this.G.audio?.horn({ x: c.x, y: 1, z: c.z }); } } }
  // knocked by the car you drive: it slides a little, waits a moment and finds its lane again
  hit(c, nx, nz, dv) { if (c.free) { c.vx = (c.vx || 0) + nx * dv; c.vz = (c.vz || 0) + nz * dv; c.roll = true; if (c.bike) { c.stood = false; c.thud = 0; c.fall = nx * Math.cos(c.a) - nz * Math.sin(c.a) > 0 ? -1 : 1; } return; } const L = c.lane, along = (L.ax ? nx : nz) * L.d, side = L.ax ? nz : nx; c.v = clamp(c.v + along * dv, 0, 14); c.off = clamp(c.off + side * dv * 0.05, -0.45, 0.45); c.yo = clamp(c.yo + side * dv * 0.012 * L.d * (L.ax ? -1 : 1), -0.16, 0.16); c.dizzy = Math.max(c.dizzy, 0.8 + dv * 0.08); }
  update(dt) {
    this.t += dt; const P = this.G.player?.p, peds = this.G.peds?.list || [], obst = this.obst; if (P && (STREET.cars < 1 || this.idle?.length)) this.thin(P); const turners = this.turners, go = []; turners.length = 0; for (const c of this.cars) if (c.turn) turners.push(c);
    for (const L of this.lanes) {
      const cars = L.cars, n = cars.length, ax = L.ax, dir = L.d; if (!n) continue;
      // front car first. The order hardly ever changes, so this is nearly always one pass
      for (let i = 1; i < n; i++) { const c = cars[i]; let j = i - 1; while (j >= 0 && (cars[j].s - c.s) * dir < 0) { cars[j + 1] = cars[j]; j--; } cars[j + 1] = c; }
      for (let k = 0; k < n; k++) {
        const c = cars[k], hl = c.hl, f = cars[(k - 1 + n) % n]; let room = 999; this.want = c.vmax * STREET.pace; if ((c.dizzy -= dt) > 0) this.want = 0;
        if (n > 1) { let g = (f.s - c.s) * dir; if (g <= 0) g += this.E * 2; room = g - hl - f.hl; this.lim(room - 1.6, f.v * 0.9); }
        if (c.turn) { c.horn -= dt; this.corner(c, L, room, P, peds, obst, dt); continue; }
        const pos = (c.s + HALF) / PITCH, jn = dir > 0 ? Math.ceil(pos - 0.02) : Math.floor(pos + 0.02); if (jn >= 0 && jn <= N) { const g = (lineAt(jn) - dir * 14.6 - c.s) * dir - hl; if (g > -1.2 && g < 60) { const i = ax ? jn : L.i, j = ax ? L.i : jn; let ok = this.green(i, j, ax) && (g < (c.v * c.v) / 10 || this.green(i, j, ax, 1.1)); if (c.at !== jn && g > 2) this.choose(c, L, jn); const q = c.at === jn ? c.plan : null, key = 1 + i * 10 + j, own = this.owner(key);
          /* too late to stop, and the crossing is his: he goes through with it */ if (own === c && g < Math.max(1, (c.v * c.v) / 10)) ok = true; if (ok && g < NEARBY && own !== c && ((own && own.from !== L) || this.busy(L, jn) || (q ? own || !this.clear(c, L, q) : f.v < 3 && room < g + 20 + hl * 2))) { ok = false; if (q && g < 2 && c.v < 0.5 && (c.wait += dt) > 9) this.choose(c, L, jn, q.dir); }
          if (ok && q && g < NEARBY) { c.hold = key; c.from = L; this.held.set(key, c); } if (!ok) { c.hold = null; this.lim(g, 0); } }
          // as slow as the corner wants it, from where it begins
          if (c.plan && c.at === jn) { const e = (c.plan.M.c - dir * c.plan.r - c.s) * dir; if (c.hold && e <= 0) go.push(c); else this.want = Math.min(this.want, Math.sqrt(c.plan.v ** 2 + 2 * 4 * Math.max(0, e))); } }
        c.horn -= dt; if (P) this.look(c, L, P, 0.35); for (let i = 0; i < peds.length; i++) if (peds[i].near) this.look(c, L, peds[i].h.pos, 0.1); for (let i = 0; i < obst.length; i++) this.avoid(c, L, obst[i]); for (const o of turners) if (Math.abs(o.x - c.x) + Math.abs(o.z - c.z) < 50) this.avoid(c, L, o, true); if (c.steer && !c.bike) c.steer = damp(c.steer, 0, 6, dt);
        const want = this.want; c.v += clamp(want - c.v, -(want < c.v ? 11 : 0) * dt, (c.bike ? 5.2 : 3.2) * dt); c.v = Math.max(0, c.v); c.s += c.v * dir * dt; if (c.s * dir > this.E) c.s = -this.E * dir;
        if (c.off || c.yo) { const q = Math.min(1, c.v * 0.12 * dt); c.off -= c.off * q; c.yo -= c.yo * q; if (Math.abs(c.off) + Math.abs(c.yo) < 0.002) c.off = c.yo = 0; }
        const yaw = c.bike ? wander(c, dt, this.R) : 0, line = L.c + c.off + (c.drift || 0), x = (c.x = ax ? c.s : line), z = (c.z = ax ? line : c.s), vx = (c.vx = ax ? c.v * dir : 0), vz = (c.vz = ax ? 0 : c.v * dir), w = c.t.w / 2; c.a = laneYaw(L) + c.yo + yaw; c.spin += (c.v * dt) / c.t.wr;
        for (let i = 0; i < c.boxes.length; i++) { const b = c.boxes[i], p0 = b.p[0] * dir, p1 = b.p[1] * dir, lo = Math.min(p0, p1), hi = Math.max(p0, p1); b.x0 = ax ? x + lo : x - w; b.x1 = ax ? x + hi : x + w; b.z0 = ax ? z - w : z + lo; b.z1 = ax ? z + w : z + hi; b.vx = vx; b.vz = vz; }
      }
    }
    for (const c of go) if (c.lane && !c.turn) this.swing(c);
    this.wreck.update(dt); this.draw(); if (P) { this.voices(P); this.shove(dt); }
  }
  // the four nearest running engines, for the sound
  voices(P) { const A = this.G.audio; if (!A?.carNear) return; const best = (this.loud ||= [{}, {}, {}, {}]); for (const b of best) { b.d = 70; b.c = null; } for (const c of this.cars) { const d = Math.hypot(c.x - P.x, P.y, c.z - P.z); if (d >= best[3].d) continue; let i = 3; while (i > 0 && best[i - 1].d > d) { best[i].d = best[i - 1].d; best[i].c = best[i - 1].c; i--; } best[i].d = d; best[i].c = c; } for (const b of best) if (b.c) A.carNear((b.c.id ||= ++this.ids), b.c.x, 0.6, b.c.z, b.c.v, VOICE[b.c.ty]); }
  inst(geo, n, o, mat = worldI) { if (!geo.boundingSphere) geo.computeBoundingSphere(); /* asked for later, when the points have already gone to the graphics card */ const m = new T.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); this.G.world.add(m, o); return m; }
  // hand every visible car and wheel to the graphics card: the fine shapes close to you, the plain ones further away
  // the vehicles near you for the blur they leave (gfx/blur.js), nearest first, your own before all
  movers() {
    const D = this.G.drive, P = this.G.player.p, o = [], one = (c, m) => o.push([c, m, c.t.w / 2 + 0.1, c.t.h + 0.1, c.t.l / 2 + 0.12]); for (const l of [this.cars, this.friends || [], this.parked]) for (const c of l) { if (c === D.car || (l === this.parked && !c.v)) continue; const d = Math.hypot(c.x - P.x, c.z - P.z); if (d < 90) o.push([d, c]); }
    o.sort((a, b) => a[0] - b[0]); const near = o.splice(0).slice(0, 11); if (D.car && !D.car.bike && D.mat) one(D.car, D.mat); else if (D.car) one(D.car, (D.car.mv ||= new T.Matrix4()).makeRotationY(D.car.a).setPosition(D.car.x, D.car.y || 0, D.car.z)); for (const [, c] of near) one(c, (c.mv ||= new T.Matrix4()).makeRotationY(c.a).setPosition(c.x, c.y || 0, c.z)); return o;
  }
  draw() {
    const P = this.G.dev?.pos || this.G.player?.p, px = P?.x || 0, pz = P?.z || 0, py = P?.y || 0, ms = this.meshes, W = this.wheels, far = this.low ? 60 : 150, rest = this.low ? 170 : 900, w = [0, 0]; for (const k in ms) ms[k][0].count = ms[k][1].count = 0; const see = this.see ||= [...Object.values(this.cabs).flat(), ...this.drivers.filter(Boolean)]; for (const m of see) m.count = 0; this.fleet?.begin();
    for (const l of [this.cars, this.parked, this.friends ||= []]) for (const c of l) {
      const d = Math.hypot(c.x - px, c.z - pz, py), f = d < this.close ? 1 : 0, m = ms[c.key]?.[f]; if (l === this.parked && d > rest) continue; if (c.bike) { this.fleet?.put(c, d); continue; }
      const wk = c.wk; if (!c.inside && !c.shut && !wk) { this.stance(c); if (m.count < m.instanceMatrix.count) m.setMatrixAt(m.count++, this.M); if (f) this.inside(c); } else if (wk && f && !c.dead) { this.stance(c); const q = this.cabs[c.ty]?.[0]; if (q && q.count < q.instanceMatrix.count) q.setMatrixAt(q.count++, this.M); this.driver(c); } else if (c.inside && l === this.friends) { /* you sit beside them */ this.stance(c); this.driver(c); } if (d > far) continue;
      const t = c.t, S = Math.sin(c.a), K = Math.cos(c.a); if (c === this.G.drive?.car) { this.own = f; continue; } /* attach() */ for (let i = 0; i < (t.fly ? 0 : t.wz.length); i++) for (const s of [1, -1]) { if (wk?.wh?.[i * 2 + (s > 0 ? 0 : 1)]) continue; const u = t.wz[i], x = c.x + K * s * (t.tr / 2 + 0.004) + S * u, z = c.z - S * s * (t.tr / 2 + 0.004) + K * u; this.wheel(W[f].instanceMatrix.array, w[f]++, x, (c.wy ? c.wy[i * 2 + (s > 0 ? 0 : 1)] : c.y) + t.wr, z, c.a + (i === t.wz.length - 1 ? c.steer : 0) + (s > 0 ? 0 : PI), c.spin * s, t.wr); }
    }
    this.wreck.wheels((b, low) => { if (w[1] >= W[1].instanceMatrix.count) return; const q = _q.copy(b.q); if (b.sd < 0) q.multiply(_half); this.M.compose(_p.set(0.1225, 0, 0).applyQuaternion(q).add(b.p), q, _s.set(0.245, b.r, b.r)); this.M.elements[13] += low; W[1].setMatrixAt(w[1]++, this.M); }, false);
    this.fleet?.end(); for (const m of see) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; } for (const i of [0, 1]) { W[i].count = Math.min(w[i], W[i].instanceMatrix.count); W[i].visible = w[i] > 0; W[i].instanceMatrix.needsUpdate = true; for (const k in ms) { const m = ms[k][i]; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; } }
  }
  stance(c) { this.M.makeRotationY(c.a); if (c.tilt) this.M.multiply(_lean.makeRotationFromEuler(_e.set(c.tilt.p, 0, c.tilt.r))); return this.M.setPosition(c.x, c.y, c.z); }
  // Once the car you are in has moved for this frame: its wheels go where its body went, each in its own arch, up and down by no more than the springs give, and the fans of the flying ones the same
  attach() {
    const D = this.G.drive, c = D?.car; this.jets?.update(); if (!c || c.bike || c.t.fly || !D.mat) return; const t = c.t, W = this.wheels[this.own ?? 1]; if (!W) return;
    for (let i = 0; i < t.wz.length; i++) for (const s of [1, -1]) { const j = i * 2 + (s > 0 ? 0 : 1); if (c.wk?.wh?.[j] || W.count >= W.instanceMatrix.count) continue; _p.set(s * (t.tr / 2 + 0.004), 0, t.wz[i]); const e = D.mat.elements, y = e[1] * _p.x + e[9] * _p.z + e[13]; _p.y = t.wr + clamp((c.wy?.[j] ?? y) - y, -0.06, 0.07);
      _q.setFromEuler(_e.set(c.spin * s, (i === t.wz.length - 1 ? c.steer : 0) + (s > 0 ? 0 : PI), 0, 'YXZ')); W.setMatrixAt(W.count++, this.M.compose(_p, _q, _s.set(0.245, t.wr, t.wr)).premultiply(D.mat)); }
    W.visible = W.count > 0; W.instanceMatrix.needsUpdate = true;
  }
  // what is behind the windows of a car whose place is in this.M. Nobody sits in the ones at the kerb
  inside(c) { for (const m of this.cabs[c.ty] || []) if (m.count < m.instanceMatrix.count) m.setMatrixAt(m.count++, this.M); this.driver(c); }
  driver(c) { const d = c.lane && this.drivers[c.who % this.drivers.length], S = SEAT[c.ty]; if (!d || !S || d.count >= d.instanceMatrix.count) return; const e = this.M.elements; e[12] += e[0] * S[0] + e[8] * S[2]; e[13] += S[1]; e[14] += e[2] * S[0] + e[10] * S[2]; d.setMatrixAt(d.count++, this.M); }
  // turn about the axle, then about the upright; written out, because there are hundreds of them
  wheel(A, i, x, y, z, a, spin, r) { const c = Math.cos(a), s = Math.sin(a), p = Math.cos(spin), q = Math.sin(spin), o = i * 16, w = 0.245; A[o] = c * w; A[o + 1] = 0; A[o + 2] = -s * w; A[o + 3] = 0; A[o + 4] = s * q * r; A[o + 5] = p * r; A[o + 6] = c * q * r; A[o + 7] = 0; A[o + 8] = s * p * r; A[o + 9] = -q * r; A[o + 10] = c * p * r; A[o + 11] = 0; A[o + 12] = x; A[o + 13] = y; A[o + 14] = z; A[o + 15] = 1; }
  // a car that meets the player pushes, and hurts if it was quick
  shove(dt) { const pl = this.G.player, p = pl.p, r = 0.31; if (pl.state === 'drive') return; for (const c of this.cars) { if (Math.abs(c.x - p.x) > 8 || Math.abs(c.z - p.z) > 8) continue; for (const b of c.boxes) { if (p.x + r <= b.x0 || p.x - r >= b.x1 || p.z + r <= b.z0 || p.z - r >= b.z1 || p.y >= b.y1 - 0.12 || p.y + pl.h <= b.y0) continue; if (pl.skipRef === b || b.off) continue; if (c.turn) { const x = p.x - (b.x0 + b.x1) / 2, z = p.z - (b.z0 + b.z1) / 2, l = Math.hypot(x, z) || 1, m = Math.max(0.02, r + (b.x1 - b.x0) / 2 - Math.max(Math.abs(x), Math.abs(z)) + 0.02); this.G.phys.move(p, 0.3, pl.h, (x / l) * m, 0, (z / l) * m, { skip: (q) => q.ref === b }); continue; } const L = c.lane, sg = L.d; const front = L.ax ? (sg > 0 ? b.x1 : b.x0) : sg > 0 ? b.z1 : b.z0; const me = L.ax ? p.x : p.z; const dep = (front - me) * sg + r; if (dep < 1.2 && c.v > 0.2) { const o = { x: 0, z: 0 }; o[L.ax ? 'x' : 'z'] = (dep + 0.02) * sg; this.G.phys.move(p, 0.3, pl.h, o.x, 0, o.z, { skip: (q) => q.ref === b }); if (c.v > 5 && (this.hitT || 0) < this.t) { this.hitT = this.t + 1; pl.hurt(Math.min(60, (c.v - 3) * 6), 'car'); pl.v[L.ax ? 'x' : 'z'] = sg * c.v * 0.9; pl.v.y = 3; if (pl.state === 'ground') pl.set('air'); this.G.audio?.thud(p); } } else { const side = L.ax ? (p.z < c.z ? -1 : 1) : p.x < c.x ? -1 : 1; const d = L.ax ? (side < 0 ? b.z0 - r - p.z : b.z1 + r - p.z) : side < 0 ? b.x0 - r - p.x : b.x1 + r - p.x; this.G.phys.move(p, 0.3, pl.h, L.ax ? 0 : d * Math.min(1, dt * 20), 0, L.ax ? d * Math.min(1, dt * 20) : 0, { skip: (q) => q.ref === b }); } } } }
}
