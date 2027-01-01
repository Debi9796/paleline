// The water round the city: swimming, the harbour, the ladders out of it, and the names of the districts.
import { HALF, EDGE } from './city.js';
import { WALL } from './walled.js';
import { BUSTEE } from './bustee.js';
import { LAND as FULL, onLand, placeAt, push } from './dharavi.js';
import { clamp, damp } from './util.js';
export const SEA = -3, REACH = EDGE + 1100, WEST = 90 - FULL.x0 + 200; // level of the water, how far out you can swim: 8 square kilometres
const FLOAT = SEA - 1.42, IN = SEA - 0.9, LAND = [[-EDGE, -EDGE, EDGE, EDGE], [WALL.x0, -WALL.z, WALL.x1, WALL.z], [BUSTEE.x0, -BUSTEE.z, BUSTEE.x1, BUSTEE.z]];
export function district(x, z) {
  if (x > WALL.x0 && x < WALL.x1 + 1 && Math.abs(z) < WALL.z + 1) return 'Kowloon Walled City'; if (x < BUSTEE.x1 && x > BUSTEE.x0 - 1 && Math.abs(z) < BUSTEE.z + 1) return 'Dharavi'; if (onLand(x, z)) return placeAt(x, z);
  if (z > HALF && z < EDGE + 90 && Math.abs(x) < 150) return 'Harbour'; if (Math.max(Math.abs(x), Math.abs(z)) > EDGE) return 'Open water'; if (Math.hypot(x, z - 40) < 135) return 'Downtown';
  return Math.abs(z) > Math.abs(x) ? (z < 0 ? 'North Side' : 'South Side') : x < 0 ? 'West Side' : 'East Side';
}
export const LABELS = [['Kowloon Walled City', (WALL.x0 + WALL.x1) / 2 + 40, -WALL.z - 14], ['Dharavi', (BUSTEE.x0 + BUSTEE.x1) / 2, -BUSTEE.z - 14], ['Harbour', 0, EDGE + 50], ['Downtown', 0, 40], ['North Side', 0, -260], ['South Side', 0, 270], ['West Side', -260, 0], ['East Side', 260, 0]];
// three piers on the south side, with containers, a crane to hang from and boats beside them
export function addHarbour(C) {
  const H = (C.harbour = []), put = (x0, y0, z0, x1, y1, z1, k, c) => H.push({ b: C.box(x0, y0, z0, x1, y1, z1, k), c }), HUE = [[0.62, 0.2, 0.14], [0.16, 0.3, 0.45], [0.72, 0.5, 0.14], [0.2, 0.4, 0.3]], Z = EDGE + 0.3;
  [-95, 0, 95].forEach((x, i) => {
    put(x - 7, -8, Z, x + 7, 0.15, Z + 78, 'pier', [0.45, 0.45, 0.44]);
    for (let k = 0; k < 5; k++) if (k !== 2 || i !== 1) { const z = Z + 12 + k * 13, s = (k + i) % 2 ? 1 : -1; put(x + s * 3.6 - 1.2, 0.15, z, x + s * 3.6 + 1.2, 2.75, z + 6, 'container', HUE[(k + i) % 4]); if (k % 2) put(x + s * 3.6 - 1.2, 2.75, z, x + s * 3.6 + 1.2, 5.35, z + 6, 'container', HUE[(k + i + 1) % 4]); }
    const bx = x + 11.5, z = Z + 30, hull = [0.86, 0.87, 0.88]; put(bx - 2.2, -3.6, z, bx + 2.2, -1.9, z + 13, 'boat', hull); put(bx - 1.3, -1.9, z + 2, bx + 1.3, 0.4, z + 6, 'boat', HUE[i]);
  });
  for (const x of [-5.6, 5.6]) for (const z of [38, 44]) put(x - 0.35, 0.15, Z + z - 0.35, x + 0.35, 19, Z + z + 0.35, 'jib', HUE[2]); put(-24, 19, Z + 40, 24, 20.2, Z + 42, 'jib', HUE[2]);
}
// every fifty metres along the edge, and on the piers, rungs from under the water to the top
export function addSeaLadders(C, phys) {
  const L = [], put = (x, z, nx, nz, y1) => { const l = { id: C.ladders.length, side: nz < 0 ? 0 : nx > 0 ? 1 : nz > 0 ? 2 : 3, nx, nz, out: 0.22, x: x + nx * 0.22, z: z + nz * 0.22, y0: SEA - 2.2, y1, w: 0.23, wide: 1.6 }; if (!phys.free(l.x - 0.4 + nx * 0.8, SEA - 1, l.z - 0.4 + nz * 0.8, l.x + 0.4 + nx * 0.8, y1 + 1.8, l.z + 0.4 + nz * 0.8, (b) => b.k === 'road' || b.k === 'walk') || !phys.free(x - nx * 0.6 - 0.3, y1 + 0.1, z - nz * 0.6 - 0.3, x - nx * 0.6 + 0.3, y1 + 1.8, z - nz * 0.6 + 0.3)) return; C.ladders.push(l); L.push(l); const k = Math.floor(l.x / 8) * 4096 + Math.floor(l.z / 8), q = C.ladderGrid; q.has(k) ? q.get(k).push(l) : q.set(k, [l]); };
  LAND.forEach(([x0, z0, x1, z1], i) => { const top = i ? 0.15 : 1.17, e = 0.6; for (const [a, b, f] of [[x0, x1, (u, s) => put(u, s > 0 ? z1 + e : z0 - e, 0, s, top)], [z0, z1, (u, s) => { if (i ? s === (i === 1 ? 1 : -1) : Math.abs(u) > (s > 0 ? WALL.z : BUSTEE.z) + 3) put(s > 0 ? x1 + e : x0 - e, u, s, 0, top); }]]) for (const s of [-1, 1]) for (let u = a + (i ? 12 : 25); u < b - 5; u += i ? 24 : 49) f(u, s); });
  FULL.rows.forEach((r, j) => { if (j % 3 === 1) for (const [a, b] of r) { const z = FULL.z0 + j * 10 + 5; put(a - 0.4, z, -1, 0, 0.15); if (b < -545) put(b + 0.4, z, 1, 0, 0.15); } });
  for (const x of [-95, 0, 95]) for (const z of [20, 64]) put(x - 7, EDGE + z, -1, 0, 0.15); C.sea = { secs: [{ ladders: L }] };
}
// in the water: `s_swim` of the player. You go under with the speed you came with and come up again
export function swims(P) { return P.p.y < IN - 0.6 && !['swim', 'drive', 'ladder', 'hook', 'mantle'].includes(P.state) && P.p.x > -WEST - 90 && P.p.x < REACH + 90 && Math.abs(P.p.z) < REACH + 90; }
export function shore(p, r) { for (const [x0, z0, x1, z1] of LAND) { const a = p.x - x0 + 0.6 + r, b = x1 + 0.6 + r - p.x, c = p.z - z0 + 0.6 + r, d = z1 + 0.6 + r - p.z, m = Math.min(a, b, c, d); if (m <= 0) continue; if (m === a) p.x -= a; else if (m === b) p.x += b; else if (m === c) p.z -= c; else p.z += d; } push(p, r); }
export function swim(P, dt, I, r) {
  const p = P.p, v = P.v, [wx, wz, wl] = P.wish(I), under = p.y < FLOAT - 0.35, pit = under ? Math.sin(P.pitch) * (I.my > 0 ? I.my : 0) : 0, fast = !!(I.sprint ?? I.my > 0.5), sp = under ? 3.4 : 3.6 + (I.my > 0.5 ? 1.2 : 0) + (fast && I.my > 0.5 ? 0.8 : 0), near = LAND.some(([a, b, c, d]) => p.x > a - 2 && p.x < c + 2 && p.z > b - 2 && p.z < d + 2) || [[2, 0], [-2, 0], [0, 2], [0, -2]].some(([a, b]) => onLand(p.x + a, p.z + b)); P.peak = p.y; P.canopy = 0; P.suit = 0;
  if (P.tryLadder(I)) return;
  const top = p.y > FLOAT - 0.25; if (P.jumpBuf > 0 && top && !P.dead) { P.jumpBuf = 0; v.y = near ? 10.5 : 5.2; /* at the quay: up the wall, and the hands find its edge */ p.y = Math.max(p.y, IN - 0.55); P.set('air'); P.ev('jump', {}); return; }
  v.x = damp(v.x, wx * sp * wl, 2.6, dt); v.z = damp(v.z, wz * sp * wl, 2.6, dt); const want = P.dead ? clamp((SEA - 0.5 - p.y) * 1.5, -1, 1) : I.downHeld ? -3.2 : I.jumpHeld && under ? 3.4 : pit ? pit * sp : clamp((FLOAT + 0.06 * Math.sin(P.t * 2.1) + 0.03 * Math.sin(P.t * 3.7) - p.y) * 3, -1.5, 4.2); v.y = damp(v.y, want, v.y < -5 ? 7 : 3.2, dt);
  P.phys.move(p, r, P.h, v.x * dt, v.y * dt, v.z * dt); p.y = clamp(p.y, SEA - 22, SEA - 0.4); shore(p, r); p.x = clamp(p.x, -WEST, REACH); p.z = clamp(p.z, -REACH, REACH);
  if ((P.wash = (P.wash || 0) + Math.hypot(v.x, v.z) * dt) > 2.4 && !under) { P.wash = 0; P.ev('stroke'); }
}
