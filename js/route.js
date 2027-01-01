// Where the races go, and the way a bot takes from one point to the next: off the roof or up from a launch pad, a glide between the buildings, and the last part under a parachute. Races start in the street and end inside a building, on the top floor.
import { smooth } from './util.js';
const G = 13.5;
// 1 stands in the street beside a launch pad, 2 and 3 beside other pads (all by number), 4 is a building (by its middle). See test/race.cjs, which checks that every leg can be flown
// last: ends in the walled city and goes on as a hunt (hunt.js)
export const COURSES = [
  { name: 'Out to the west side', brief: 'From the south of the city to a top floor in the far west', from: 14, via: [24, 9], to: [-310.5, 18.6] },
  { name: 'North from the harbour', brief: 'The longest one: right across the city to its northern edge', from: 15, via: [1, 2], to: [21.5, -316.7] },
  { name: 'Across town', brief: 'From the south to a house in the north-east', from: 23, via: [1, 4], to: [181.4, -227.8] },
  { name: 'Into the walled city', brief: 'A race, then a hunt. Beat the gang and everyone else: the last one standing wins', from: 23, via: [4, 22], to: [432.3, -95.5], last: true },
];
export function lay(game, c) {
  const C = game.city, near = (x, z) => C.secs.filter((s) => !s.above.length && s.core?.roof).sort((a, b) => Math.hypot((a.x0 + a.x1) / 2 - x, (a.z0 + a.z1) / 2 - z) - Math.hypot((b.x0 + b.x1) / 2 - x, (b.z0 + b.z1) / 2 - z))[0];
  const end = inside(game, near(...c.to)), by = (i) => { const p = C.pads[i]; for (let r = 3.6; r < 9; r += 0.9) for (let k = 0; k < 12; k++) { const t = (k / 12) * 6.283, x = p.x + Math.cos(t) * r, z = p.z + Math.sin(t) * r, g = game.phys.ray({ x, y: p.y + 1.5, z }, { x: 0, y: -1, z: 0 }, 1.9); if (g && Math.abs(g.p.y - p.y) < 0.25 && game.phys.free(x - 0.8, g.p.y + 0.1, z - 0.8, x + 0.8, g.p.y + 9, z + 0.8)) return { x, y: g.p.y, z, pad: p }; } return { x: p.x + 3, y: p.y, z: p.z, pad: p }; };
  return [by(c.from), ...c.via.map(by), end];
}
// point 4: a room on the top floor. land: where a bot comes down on the roof, way: from there through the hut, down the stairs and across the floor
export function inside(game, s) {
  const c = s.core, ph = game.phys, y = s.y0 + (s.n - 1) * 4, z0 = c.z0 + 1.5, zl = c.z1 - 0.8, up = c.x0 + 2.45, dn = c.x0 + 0.9, D = { x: c.x0 + 1.6, y: s.y1, z: c.z0 - 1.1 }; let land = D;
  for (let k = 1; k < 40; k++) { const q = game.missions.roofSpot(s, k, 1.4), dx = D.x - q.x, dz = D.z - q.z, l = Math.hypot(dx, dz); if (l < 4 || q.z > D.z || !ph.free(q.x - 1, q.y + 0.1, q.z - 1, q.x + 1, q.y + 6, q.z + 1)) continue; const n = { x: (-dz / l) * 0.35, z: (dx / l) * 0.35 }; if ([-1, 0, 1].every((e) => [0.4, 1.5].every((h) => !ph.ray({ x: q.x + n.x * e, y: q.y + h, z: q.z + n.z * e }, { x: dx / l, y: 0, z: dz / l }, l)))) { land = q; break; } }
  const floor = flood(ph, dn, y, c.z0 + 0.8, 31, (x, z, d, walk) => (d > 5 && (z < c.z0 - 0.5 || x < c.x0 - 0.5 || x > c.x1 + 0.5 || z > c.z1 + 0.5) ? d - Math.abs(d - 10) * 2 + (walk(x, z, 1.1) ? 30 : 0) : -1)), e = floor?.at(-1) || D;
  return { x: e.x, y, z: e.z, s, in: true, ok: !!floor && land !== D, land, way: [D, { x: up, y: s.y1, z: z0 - 0.2 }, { x: up, y: y + 2, z: zl }, { x: dn, y: y + 2, z: zl }, { x: dn, y, z: z0 - 0.2 }, ...(floor || [])] };
}
// on foot in half metres from here to the best place on this level: score(x, z, distance, walk), nothing below 0 counts
export function flood(ph, x0, y, z0, N, score) {
  const E = 0.5, seen = new Map([[0, null]]), Q = [[0, 0]], key = (i, j) => i * 1000 + j, walk = (x, z, r) => ph.free(x - r, y + 0.45, z - r, x + r, y + 1.85, z + r) && !!ph.ray({ x, y: y + 0.6, z }, { x: 0, y: -1, z: 0 }, 0.9); let best = null, bs = 0;
  for (let h = 0; h < Q.length; h++) { const [i, j] = Q[h], x = x0 + i * E, z = z0 + j * E, w = score(x, z, Math.hypot(i, j) * E, walk); if (w > bs) { bs = w; best = [i, j]; } for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b, k = key(u, v); if (Math.abs(u) > N || Math.abs(v) > N || seen.has(k) || !walk(x0 + u * E, z0 + v * E, 0.3)) continue; seen.set(k, [i, j]); Q.push([u, v]); } }
  if (!best) return null; const P = []; for (let q = best; q; q = seen.get(key(...q))) P.unshift({ x: x0 + q[0] * E, y, z: z0 + q[1] * E }); return P;
}
// one line of points every metre and a half, on foot
export function steps(P, v) { const o = [{ ...P[0], st: 'run', v, in: 1 }]; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / 1.5) || 1; for (let k = 1; k <= n; k++) o.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n, z: a.z + ((b.z - a.z) * k) / n, st: 'run', v, in: 1 }); } return o; }
// from point 4 down all the stairs and out of the door
export function down(game, e) {
  const { s } = e, c = s.core, z0 = c.z0 + 1.3, zl = c.z1 - 0.8, up = c.x0 + 2.45, dn = c.x0 + 0.9, P = [...e.way.slice(5)].reverse(); for (let f = s.n - 2; f >= 0; f--) { const y = s.y0 + f * 4; P.push({ x: up, y: y + 4, z: z0 }, { x: up, y: y + 2, z: zl }, { x: dn, y: y + 2, z: zl }, { x: dn, y, z: z0 }); }
  const out = flood(game.phys, dn, s.y0, c.z0 + 0.8, 60, (x, z, d) => (x < s.x0 - 1 || x > s.x1 + 1 || z < s.z0 - 1 || z > s.z1 + 1 ? 100 - d : -1)); return out && steps([...P, ...out], 4.4);
}
// a list of { x, y, z, st, v } close together, or null. st: run, up, suit, chute
export function route(game, A, B0) {
  let best = null; const B = B0.land || B0, up = A.pad ? [0, 1, 2, 3, 4, 5, 6].flatMap((k) => climb(game, A.pad, k)) : [A];
  for (const from of up) for (const H of [A.pad ? from.y : A.y + 1]) for (const side of [0, 25, -25, 50, -50, 80, -80, 115, -115, 150, -150, 200, -200]) {
    const P = glide(game, A, from, B, H, side); if (!P) continue; const t = P.reduce((s, p, i) => s + (i ? Math.hypot(p.x - P[i - 1].x, p.y - P[i - 1].y, p.z - P[i - 1].z) / p.v : 0), 0); if (!best || t < best.t) best = { P, t };
  }
  if (best && B0.way) { const W = steps([best.P.at(-1), ...B0.way], 4.4); best.P.push(...W.slice(1)); best.t += W.length * 1.5 / 4.4; }
  return best && Object.assign(best.P, { t: best.t });
}
// How a bot gets up to where it can glide: eight storeys from the pad, then with the grappling hook from house to house, like you. Gives every height it lets go at, each with the way up to it
const JUT = (b) => b.k === 'ledge' || b.k === 'ac'; // bots steer round what sticks out of a wall
const SOLID = { pass: (b) => JUT(b) || b.k === 'car' || b.k === 'lift' }, HIGH = 32, ROPE = 72, OVER = 4.4;
function climb(game, F, side) { // side: 0 whichever is highest, 1 to 6 the sixth of the circle where the first one goes
  const ph = game.phys, L = []; let p = { x: F.x, y: F.y + HIGH, z: F.z, way: [{ x: F.x, y: F.y, z: F.z }, { x: F.x, y: F.y + HIGH, z: F.z }] };
  for (let n = 0; n < 9; n++) {
    L.push(p); let best = null;
    for (let i = 0; i < 72; i++) if (!side || n || Math.floor(i / 12) === side - 1) for (const e of [0.5, 0.75, 1, 1.2]) {
      const a = (i / 72) * 2 * Math.PI, d = { x: Math.cos(a) * Math.cos(e), y: Math.sin(e), z: Math.sin(a) * Math.cos(e) }, h = ph.ray(p, d, ROPE, SOLID); if (!h || h.p.y < p.y + 6 || (best && h.p.y <= best.y)) continue;
      const q = { x: h.p.x - d.x * 2.2, y: h.p.y - d.y * 2.2, z: h.p.z - d.z * 2.2 }, l = h.t - 2.2; if (!ph.free(q.x - 0.7, q.y - 0.5, q.z - 0.7, q.x + 0.7, q.y + OVER + 2, q.z + 0.7, JUT)) continue; let ok = true; for (let s = 1.5; ok && s < l; s += 1.5) ok = ph.free(p.x + d.x * s - 0.4, p.y + d.y * s - 0.6, p.z + d.z * s - 0.4, p.x + d.x * s + 0.4, p.y + d.y * s + 1.2, p.z + d.z * s + 0.4, JUT); if (ok) best = { ...q, d }; }
    if (!best) break; { const { d, x, y, z } = best, a = { x: x - d.x * 6, y: y + OVER, z: z - d.z * 6 }, up = ph.free(Math.min(a.x, x) - 0.7, y + OVER - 1, Math.min(a.z, z) - 0.7, Math.max(a.x, x) + 0.7, y + OVER + 2, Math.max(a.z, z) + 0.7, JUT) ? a : { x, y: y + OVER, z }; p = { ...up, way: [...p.way, best, up] }; } // off the wall again, with room to open the wing
  }
  return L;
}
function glide(game, A, F, B, H, side) {
  const dx = B.x - F.x, dz = B.z - F.z, l = Math.hypot(dx, dz), mx = F.x + dx / 2 - (dz / l) * side, mz = F.z + dz / 2 + (dx / l) * side, bx = B.x - mx, bz = B.z - mz, bl = Math.hypot(bx, bz), C = { x: B.x - (bx / bl) * 24, y: B.y + 30, z: B.z - (bz / bl) * 24 };
  if (H < C.y + 12) return null; const P = [], put = (x, y, z, st, v) => P.push({ x, y, z, st, v }), line = (a, b, st, v) => { const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / 1.5)); for (let i = 1; i <= n; i++) put(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n, a.z + ((b.z - a.z) * i) / n, st, typeof v === 'function' ? v(i / n) : v); };
  put(A.x, A.y, A.z, 'run', 4); let y0 = H; if (A.pad) { const W = F.way; line(A, W[0], 'run', 4); for (let i = 1; i < W.length; i++) line(W[i - 1], W[i], 'up', i % 2 ? (k) => Math.sqrt(2 * G * (W[i].y - W[i - 1].y) * (1 - k) + 30) : 24); }
  const n = Math.ceil(l / 1.5), my = C.y + (y0 - C.y) * 0.5, free = (x, y, z, w, h) => game.phys.free(x - w, y - 0.7, z - w, x + w, y + h, z + w, JUT); let slope = 0;
  for (let i = 1; i <= n; i++) { const k = i / n, q = 1 - k, x = q * q * F.x + 2 * q * k * mx + k * k * C.x, z = q * q * F.z + 2 * q * k * mz + k * k * C.z, y = q * q * y0 + 2 * q * k * my + k * k * C.y, over = !A.pad && x > A.s.x0 - 0.4 && x < A.s.x1 + 0.4 && z > A.s.z0 - 0.4 && z < A.s.z1 + 0.4 && k < 0.4;
    if (over) { put(x, A.y, z, 'run', 4); y0 = H; continue; } const w = P[P.length - 1]; if (w.st === 'run') { put(x, A.y + 0.9, z, 'up', 9); continue; }
    if (!free(x, y, z, i < 5 ? 0.7 : 1.4, 2)) return null; slope = Math.max(slope, (w.y - y) / Math.hypot(x - w.x, z - w.z)); put(x, y, z, 'suit', 15 + 15 * smooth(0, 0.25, k)); }
  if (slope > 1.6) return null;
  const m = 18; for (let i = 1; i <= m; i++) { const k = i / m, x = C.x + (B.x - C.x) * (2 * k - k * k), z = C.z + (B.z - C.z) * (2 * k - k * k), y = C.y + (B.y - C.y) * (0.35 * k + 0.65 * k * k); if (y > B.y + 1.2 && !free(x, y, z, 1, 5.5)) return null; put(x, y, z, 'chute', 8.6); }
  return P;
}
