// The second low quarter, after Dharavi in Mumbai: small houses wall to wall on their own piece of land west of the quay, where people live, work and trade on the same few square metres.
// This file is the plan as plain data (city.js), quarter.js hangs everything on it. The small houses are solid blocks, so their roofs can have any height; the few large ones are ordinary buildings and can be entered.
// You run on the roofs: gaps of a lane, steps of a metre or two, and the water main as a high road through the middle.
import { rng } from './util.js';
import { stalls } from './stalls.js';
const EDGE = 395; // the same as in city.js, which needs this file first
export const BUSTEE = { x0: -EDGE - 140, x1: -EDGE, z: 80 };
export const WALLS = [[.35, .66, .68], [.84, .52, .56], [.86, .66, .32], [.62, .54, .75], [.45, .66, .46], [.48, .66, .84], [.90, .84, .68], [.62, .38, .28], [.60, .58, .54], [.88, .87, .82], [.80, .42, .30]];
// places in metres from the quay (first two numbers) and from north to south. Areas full of houses; narrow lanes are cut through them
const AREAS = [[13.5, 54.2, -77, -42.5], [57.8, 93, -77, -42.5], [95.4, 109, -77, -42.5], [111, 128.5, -58.6, -42.5], [13.5, 54.2, -39.5, -1.5], [57.8, 93, -39.5, -33.8], [57.8, 93, -9, -1.5], [95.4, 128.5, -39.5, -1.5], [36.5, 54.2, 1.5, 17.5], [57.8, 93, 1.5, 17.5], [28, 54.2, 24, 39.5], [76, 93, 24, 39.5], [95.4, 109, 24, 39.5], [29, 54.2, 42.5, 58], [13.5, 34, 60.5, 77], [57.8, 93, 42.5, 77], [95.4, 128.5, 42.5, 77]];
// the large ones: school, flats at the corners, a workshop for leather. With storeys and colour
const LARGE = [[14, 34, 2, 17.4, 3, [.93, .78, .42]], [111.6, 128.4, -77, -60.4, 5, [.80, .74, .62]], [36.4, 54, 60.6, 76.8, 4, [.52, .68, .72]], [111.4, 128.2, 24, 39.5, 3, [.74, .50, .40]]];
export const MAIN = { u0: 13, u1: 129, z: 20.8, y: 3.9 };
export const TEMPLE = [20, 50.5], MOSQUE = [66.5, 31.5];
const X = (u) => -EDGE - u;
// an area falls apart into pieces of two rows of houses back to back. Every new lane ends on an older one, so all of them hang together
export function cut(R, [a, b, c, d]) {
  const w = b - a, l = d - c, g = R.f(1.7, 2.3); if (l > 13.5 && l > w * 0.45) { const m = c + l * R.f(0.42, 0.58); return [...cut(R, [a, b, c, m - g / 2]), ...cut(R, [a, b, m + g / 2, d])]; }
  if (w > 25) { const m = a + w * R.f(0.38, 0.62); return [...cut(R, [a, m - g / 2, c, d]), ...cut(R, [m + g / 2, b, c, d])]; } return [[a, b, c, d]];
}
const PIECES = (() => { const R = rng(1884); return AREAS.flatMap((a) => cut(R, a)); })();
// the ways people walk: around every piece, in the middle of the lane. What stands at the walls keeps within a hand's breadth
export const ALLEYS = [...PIECES, ...LARGE].map(([a, b, c, d]) => ({ x0: X(b) - 0.85, x1: X(a) + 0.85, z0: c - 0.85, z1: d + 0.85, s0: 0.2, west: true }));
// people at their work: where, which way they face, what they do
const job = (u, z, yaw, act) => ({ x0: X(u) - 0.3, x1: X(u) + 0.3, z0: z - 0.3, z1: z + 0.3, s0: 0, west: true, yaw, act });
export const JOBS = [job(66, -28, 0.6, 'crouch'), job(70.5, -20, -1.2, 'crouch'), job(79, -29, 2.4, 'crouch'), job(84.5, -14.5, -2.2, 'fold'), job(71.6, -12.5, -1.2, 'talk'), job(70.6, -12.1, 1.9, 'listen'),
  job(101, 9.6, 1.6, 'crouch'), job(107.5, 6.5, 0.4, 'fold'), job(113, 11.6, -0.8, 'crouch'), job(120, 7.2, 2.8, 'talk'), ...[-66, -53, -35, -20, -8, 10, 29, 62, 71].map((z, i) => job(12.4, z, Math.PI / 2, ['wait', 'news', 'talk', 'listen'][i % 4]))];
const KEEPERS = JOBS.length;
export function bustee(C, sec, box) {
  const R = rng(1884), f = X; C.west = []; C.houses = []; for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) C.west.push({ i: -2 + i, j: 4 + j, ox: -EDGE - 155 + i * 82, oz: -73 + j * 82, secs: [], id: 87 + C.west.length, t: 'bustee', bustee: true });
  for (const [a, b, c, d, n, col] of LARGE) sec(C.west[((c + d) / 2 > 0 ? 2 : 0) + ((a + b) / 2 < 82 ? 1 : 0)], f(b), c, f(a), d, 0, n, 2, { seed: R.i(1, 999999), col, wal: true });
  // lamps where the light of the street lamps falls anyway: the shaders carry the grid of the city on past the quay
  const lamps = []; for (const s of [-1, 1]) { for (const z of [-66, -16, 16, 66]) lamps.push([-451 + s * 5.7, z, 0, s], [-533 + s * 5.7, z, 0, s]); for (const x of [-508, -476]) for (const q of [-41, 41]) lamps.push([x, q + s * 5.7, 1, s]); }
  const house = (x0, z0, x1, z1, h) => { if (lamps.some(([x, z, ax]) => x > x0 - (ax ? 0.5 : 2.4) && x < x1 + (ax ? 0.5 : 2.4) && z > z0 - (ax ? 2.4 : 0.5) && z < z1 + (ax ? 2.4 : 0.5))) h = Math.min(h, 4.4); const b = box(x0, 0, z0, x1, h, z1, 'house', { col: R.pick(WALLS), seed: R.i(1, 999999) }); C.houses.push(b); return b; };
  for (const [a, b, c, d] of PIECES) { const along = b - a >= d - c, L = along ? b - a : d - c, D = along ? d - c : b - a, rows = D > 8.6 ? 2 : 1, mid = D / 2 + R.f(-0.6, 0.6); let h0 = R.f(3.2, 5.4);
    for (let r = 0; r < rows; r++) { const v0 = r ? mid : 0, v1 = r || rows === 1 ? D : mid; let h = h0; for (let u = 0; u < L - 0.1; ) { let w = R.f(4.3, 7.2); if (L - u - w < 3.6) w = L - u; if (w > 9) w /= 2; h = Math.max(3.15, Math.min(8.4, h + R.pick([-2, -1, -1, 0, 0, 1, 1, 2]) * 1.02 + R.f(-0.08, 0.08))); const [p0, p1, q0, q1] = along ? [a + u, a + u + w, c + v0, c + v1] : [a + v0, a + v1, c + u, c + u + w];
      const b1 = house(f(p1), q0, f(p0), q1, h); u += w; // a room more on part of the roof, the way families grow
      if (b1.y1 > 5 && b1.y1 < 7.4 && b1.x1 - b1.x0 > 4 && R() < 0.22) { const s = R() < 0.5, m = (b1.x0 + b1.x1) / 2; const o = box(s ? b1.x0 : m, b1.y1, b1.z0, s ? m : b1.x1, b1.y1 + 2.15, b1.z1, 'house', { col: R.pick(WALLS), seed: R.i(1, 999999), up: true }); C.houses.push(o); b1.loft = [o.x0, o.x1]; } } } }
  for (const [x, z, ax, sd] of lamps) if (z < 79 && (C.houses.some((h) => !h.up && x > h.x0 + 0.2 && x < h.x1 - 0.2 && z > h.z0 + 0.2 && z < h.z1 - 0.2) || x < -525)) box(x - 0.09, 0, z - 0.09, x + 0.09, 6.2, z + 0.09, 'lamp', { ax, sd });
  // homes you can walk into: the ground floor is one room with its door on a lane. The solid block becomes walls and what stands on them
  { const Q = rng(77), T = 0.14, top = 2.55; for (const h of C.houses) {
    const W = h.x1 - h.x0, D = h.z1 - h.z0; if (h.up || h.y1 < 3.1 || Math.min(W, D) < 3.3 || h.x1 > -EDGE - 14 || Q() > 0.45) continue;
    const at = (sd, i) => { const ax = sd % 2, L = ax ? D : W, w = L / Math.max(1, Math.round(L / 2.5)), u = (i + 0.5) * w, v = (d) => (ax ? [sd === 1 ? h.x1 + d : h.x0 - d, h.z0 + u] : [h.x0 + u, sd === 2 ? h.z1 + d : h.z0 - d]); return { sd, i, u, v }; };
    const open = [0, 1, 2, 3].map((sd) => at(sd, Math.floor(Math.max(1, Math.round((sd % 2 ? D : W) / 2.5)) / 2))).filter((r) => [0.4, 1.1, 1.6].every((d) => { const [x, z] = r.v(d); return !C.boxes.some((b) => b !== h && b.y0 < 2 && b.y1 > 0.4 && x > b.x0 - 0.4 && x < b.x1 + 0.4 && z > b.z0 - 0.4 && z < b.z1 + 0.4) && !LARGE.some(([a, b, c, d]) => x > f(b) - 0.4 && x < f(a) + 0.4 && z > c - 0.4 && z < d + 0.4) && Math.abs(z - MAIN.z) > 2.6; })); if (!open.length) continue;
    const { sd, i, u } = open[Math.floor(Q() * open.length)], a = u - 0.5, e = u + 0.5, P = []; C.boxes.splice(C.boxes.indexOf(h), 1); const put = (...b) => P.push(box(...b, 'house'));
    for (let s = 0; s < 4; s++) { const x = s % 2, n0 = s === 0 ? h.z0 : s === 1 ? h.x1 - T : s === 2 ? h.z1 - T : h.x0, [m0, m1] = x ? [h.z0 + T, h.z1 - T] : [h.x0, h.x1], o = x ? h.z0 : h.x0, wall = (p, q, y0, y1) => (x ? put(n0, y0, p, n0 + T, y1, q) : put(p, y0, n0, q, y1, n0 + T)); if (s !== sd) wall(m0, m1, 0, top); else { wall(m0, o + a, 0, top); wall(o + e, m1, 0, top); wall(o + a, o + e, 2.15, top); } }
    put(h.x0, top, h.z0, h.x1, h.y1, h.z1); h.room = { sd, i, u, P }; } }
  // where to be thrown high enough to leave: by the kilns, on the way along the sea and in front of the temple
  JOBS.length = KEEPERS; stalls(C, X, (x, z, yaw, act) => JOBS.push({ x0: x - 0.05, x1: x + 0.05, z0: z - 0.05, z1: z + 0.05, s0: 0, west: true, yaw, act, keep: true }), ALLEYS);
  C.springs = [[f(89.6), 0.15, -21.4], [f(134.4), 0.15, 3], [f(25), 0.15, 57.6]];
  // trees where there is a little room: along the main road, by the sea, in the yards
  for (const [u, z, k] of [...[0, 1, 2, 3, 4, 5].flatMap((i) => [[2.1, -68 + i * 25, 1.1], [137.4, -62 + i * 24, 0.85]]), [59.4, -11, 1], [91.6, -24, 0.9], [26.4, 46.4, 1.15]]) { const x = f(u); C.props.push({ k: 'tree', x, z, y: 0.15, s: k, r: u + z }); box(x - 0.18, 0.15, z - 0.18, x + 0.18, 3, z + 0.18, 'trunk'); }
  const { x0, z } = BUSTEE; box(x0, 0.15, -z - 0.3, -EDGE, 1.15, -z + 0.3, 'seawall'); box(x0, 0.15, z - 0.3, -EDGE, 1.15, z + 0.3, 'seawall'); box(x0 - 0.3, 0.15, -z, x0 + 0.3, 1.15, z, 'seawall');
}
