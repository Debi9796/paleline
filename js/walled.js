// The walled city: a few hundred homes piled on each other on their own piece of land behind the eastern quay. The buildings are ordinary ones (city.js), so every floor can be entered;
// this file decides where they stand, cages.js hangs everything else on them.
// The plan follows the real one of the 1980s, turned by a quarter so that its northern front, with the dentists and noodle shops, looks at the quay: a block of 210 by 115 metres, long lanes from front to back
// that never quite line up, a few across them, the old yamen with its three halls in the open middle and the school building beside it.
import { rng } from './util.js';
const EDGE = 395; // the same as in city.js, which needs this file first
export const WALL = { x0: EDGE, x1: EDGE + 140, z: 109 };
export const inWalled = (x, z, m = 0) => x > WALL.x0 + m && x < WALL.x1 - m && Math.abs(z) < WALL.z - m;
const WEAR = [[0.70, 0.68, 0.61], [0.62, 0.64, 0.59], [0.73, 0.65, 0.56], [0.58, 0.63, 0.63], [0.77, 0.75, 0.67], [0.66, 0.57, 0.51], [0.64, 0.69, 0.62]];
// what stands between the lanes: from the front and to the back, from north to south, and about how many storeys. The lanes are the three metres left between them
const CELLS = [
  [14, 60.5, -104, -87, 9], [63.5, 98.5, -104, -87, 11], [101.5, 128, -104, -87, 10],
  [14, 60.5, -84, -64.5, 10], [63.5, 98.5, -84, -68.5, 11], [101.5, 128, -84, -68.5, 10],
  [14, 60.5, -61.5, -33, 10], [63.5, 98.5, -65.5, -33, 11], [101.5, 128, -65.5, -33, 9],
  [14, 48.5, -30, -4.5, 9], [14, 48.5, -1.5, 24, 9],
  [14, 30, 27, 52.5, 8], [33, 48.5, 27, 52.5, 10], [51.5, 73.5, 11, 52.5, 11], [76.5, 98.5, 11, 39, 11],
  [14, 30, 55.5, 81, 9], [33, 73.5, 55.5, 81, 11], [76.5, 98.5, 42, 81, 10],
  [14, 73.5, 84, 104, 9], [76.5, 98.5, 84, 104, 10],
  [101.5, 128, -30, 3, 8], [101.5, 128, 6, 39, 9], [101.5, 128, 42, 81, 10], [101.5, 128, 84, 104, 8]];
const SCHOOL = [57, 91, -7, 8.2];
export const YARD = { x0: EDGE + 51.5, x1: EDGE + 98.5, z0: -30, z1: -9 };
// where a lane comes out on the market street
export const MOUTHS = [-85.5, -63, -31.5, -3, 25.5, 54, 82.5];
// the ways people walk: once around every cell, a little further out where goods stand at the walls
export const LOOPS = [...CELLS, SCHOOL].map(([a, b, c, d]) => { const w = 2.1, n = 1.3; // w: along open ground, where crates stand at the walls. n: in a lane
  const open = (z) => a < 98 && b > 52 && Math.abs(z) < 34; return { x0: EDGE + a - (a < 15 || (a > 100 && c === -30) ? w : n), z0: c - (c < -100 || (open(c) && c === -7) ? 1.6 : n), x1: EDGE + b + (b > 127 || b === 91 || (b === 48.5 && c === -30) ? w : n), z1: d + (d > 103 || (open(d) && d === -33) ? w : n), s0: 0.45 }; });
// the length L in pieces, with cracks between them just wide enough to squeeze through. One piece at least is wide enough for a stairwell
function pieces(R, L) {
  const n = Math.max(1, Math.round((L + 1.6) / 17)), gap = Array.from({ length: n - 1 }, () => R.f(1.3, 2.0)), left = L - gap.reduce((a, b) => a + b, 0), big = R.i(0, n - 1), out = []; if (n === 1) return [[0, L]];
  const wide = Math.max(left / n, Math.min(left - (n - 1) * 9.5, R.f(15.1, 16.4))), rest = (left - wide) / (n - 1); let at = 0, lean = 0; for (let i = 0; i < n; i++) { let w = i === big ? wide : rest; if (i !== big) { const last = i === n - 1 || (i === n - 2 && big === n - 1), q = last ? -lean : R.f(-1, 1) * Math.min(1.6, rest - 9.2); lean += q; w += q; } out.push([at, at + w]); at += w + (gap[i] || 0); } return out;
}
export function walled(C, sec, box) {
  const R = rng(4413); C.extra = []; for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) C.extra.push({ i: 9 + i, j: 3 + j, ox: EDGE + 9 + i * 82, oz: -114 + j * 82, secs: [], id: 81 + C.extra.length, t: 'walled', walled: true, front: i === 0 });
  const put = (x0, z0, x1, z1, n, col) => { const i = (x0 + x1) / 2 > 82 ? 1 : 0, z = (z0 + z1) / 2, bl = C.extra[(z < -41 ? 0 : z < 41 ? 1 : 2) * 2 + i]; return sec(bl, EDGE + x0, z0, EDGE + x1, z1, 0, n, 2, { seed: R.i(1, 999999), col: col || R.pick(WEAR), wal: true }); };
  // neighbours are often equally high, so that planks can lead from roof to roof all the way through
  for (const [a, b, c, d, top] of CELLS) for (const [x0, x1] of pieces(R, b - a)) for (const [z0, z1] of pieces(R, d - c)) put(a + x0, c + z0, a + x1, c + z1, top + R.pick([0, 0, 0, 0, 1, 1, 2, -1, -2, -3]));
  put(SCHOOL[0], SCHOOL[2], SCHOOL[1], SCHOOL[3], 6, [0.50, 0.66, 0.56]);
  // the quay goes around it, open towards the market street
  const { x1, z } = WALL; box(EDGE, 0.15, -z - 0.3, x1, 1.15, -z + 0.3, 'seawall'); box(EDGE, 0.15, z - 0.3, x1, 1.15, z + 0.3, 'seawall'); box(x1 - 0.3, 0.15, -z, x1 + 0.3, 1.15, z, 'seawall');
}
