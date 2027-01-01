// What stands on each floor of each building. Deterministic, so a floor is the same every time you break in.
import { CAB } from './cabins.js';
import { FH, STYLES, isGlass } from './city.js';
import { rng, hash } from './util.js';
export const KINDS = ['office', 'office', 'office', 'lab', 'servers', 'lounge', 'watch', 'archive'];
// in the walled city: a shop at street level, above it homes and here and there a workshop
export const floorKind = (s, f) => (s.wal ? (f === 0 ? 'store' : hash(s.seed, f, 7) < 0.25 ? 'works' : 'home') : s.id === s.bl.secs[0].id && f === 0 && s.y0 === 0 ? 'lobby' : KINDS[Math.floor(hash(s.seed, f, 7) * KINDS.length)]);
// furniture footprints: [w, h, d]
export const SIZE = {
  desk: [1.6, 0.74, 0.8], chair: [0.6, 0.98, 0.6], stool: [0.42, 0.78, 0.42], rack: [0.8, 2.2, 1.1], sofa: [2.2, 0.78, 0.9], table: [2.6, 0.74, 1.2], plant: [0.7, 1.5, 0.7], planter: [2.6, 0.55, 0.6],
  bench: [2.4, 0.92, 0.9], shelf: [2.4, 2.3, 0.5], cabinet: [1.6, 1.1, 0.45], locker: [1.8, 1.95, 0.5], vending: [1.0, 1.95, 0.8], cooler: [1.6, 2.2, 0.9], crate: [0.8, 0.62, 0.7],
  counter: [4.2, 1.1, 0.94], gate: [0.3, 1.0, 1.4], notice: [1.0, 2.1, 0.16], pod: [1.3, 2.3, 1.3], wallscreen: [3.6, 2.4, 0.18], holo: [2.4, 0.95, 1.6], bar: [2.4, 1.05, 0.68], divider: [3.2, 1.25, 0.08], plinth: [1.2, 1.0, 1.2],
  bed: [2.0, 1.85, 0.95], stove: [1.8, 0.92, 0.62], fridge: [0.66, 1.6, 0.66], tv: [1.1, 1.2, 0.5], dine: [1.1, 0.74, 1.1], press: [1.4, 1.35, 0.8], sack: [1.1, 0.72, 0.8], shrine: [0.7, 1.5, 0.4], column: [0.6, FH - 0.3, 0.6],
};
// what leans on the outside of the stair core, and on wall bays that have no window
const BACK = { office: ['cabinet', 'vending', 'locker'], lab: ['locker', 'cabinet', 'cabinet'], servers: ['cooler', 'cooler'], lounge: ['vending', 'vending', 'cabinet'], watch: ['locker', 'locker'], archive: ['cabinet', 'cabinet', 'crate'], lobby: ['vending', 'sofa'], home: ['stove', 'fridge', 'tv'], works: ['shelf', 'crate', 'sack'], store: ['shelf', 'fridge', 'crate'] };
const EDGES = { office: ['cabinet', 'plant', 'notice', 'locker'], lab: ['locker', 'cabinet'], servers: ['cooler', 'crate'], lounge: ['sofa', 'plant', 'notice'], watch: ['locker', 'notice'], archive: ['shelf', 'crate'], lobby: ['sofa', 'notice', 'planter'], home: ['bed', 'stove', 'tv', 'shrine', 'fridge', 'shelf', 'bed'], works: ['press', 'shelf', 'crate', 'sack'], store: ['shelf', 'shelf', 'fridge', 'sack', 'crate'] };
const WALL_T = 0.34;
const cache = new Map();
// what explosions took (holes.js): for each storey a test that says whether the thing in this box is gone
export const harm = new Map();
// what was broken by hand, by storey and number of the thing: {} is gone, { cut, y1 } has lost its upper part (smash.js)
export const lost = new Map();
export const forget = (key) => cache.delete(key);
// takes the rectangle o out of a list of rectangles [x0, z0, x1, z1]
export const cut = (rects, o) => { for (let i = rects.length - 1; i >= 0; i--) { const r = rects[i]; if (o[0] >= r[2] || o[2] <= r[0] || o[1] >= r[3] || o[3] <= r[1]) continue; rects.splice(i, 1); if (o[1] > r[1]) rects.push([r[0], r[1], r[2], o[1]]); if (o[3] < r[3]) rects.push([r[0], o[3], r[2], r[3]]); const a = Math.max(r[1], o[1]), b = Math.min(r[3], o[3]); if (o[0] > r[0]) rects.push([r[0], a, o[0], b]); if (o[2] < r[2]) rects.push([o[2], a, r[2], b]); } return rects; };
export function plan(s, f) {
  const key = s.id * 128 + f; let P = cache.get(key); if (P) return P; if (cache.size > 260) cache.delete(cache.keys().next().value);
  const r = rng(s.seed * 31 + f * 977 + 11), kind = floorKind(s, f), items = [], glass = [], walls = [], rooms = [], flat = []; const y = s.y0 + f * FH, c = s.core;
  const fy = y + (f === 0 && s.y0 === 0 ? 0.15 : 0); // the street floor sits at pavement height
  const CS = s.wal ? 4.4 : 6.4, thin = []; // thin: the board walls between the rooms of a home
  const clear = []; // keep the way in from every street door open
  if (f === 0) for (let sd = 0; sd < 4; sd++) { const b = doorBay(s, sd); if (b < 0) continue; const ax = sd % 2, m = (ax ? s.z0 : s.x0) + (b + 0.5) * s.bw[ax]; clear.push(sd === 0 ? [m - 1.5, s.z0, m + 1.5, s.z0 + 3] : sd === 2 ? [m - 1.5, s.z1 - 3, m + 1.5, s.z1] : sd === 3 ? [s.x0, m - 1.5, s.x0 + 3, m + 1.5] : [s.x1 - 3, m - 1.5, s.x1, m + 1.5]); }
  const hitCore = (x0, z0, x1, z1, m = 1.4) => c && x0 < c.x1 + m && x1 > c.x0 - m && z0 < c.z1 + m && z1 > c.z0 - 2.4;
  const blocked = (b, pad) => clear.some((d) => b[0] < d[2] && b[3] > d[0] && b[2] < d[3] && b[5] > d[1]) || items.some((q) => { const o = q.b, m = q.lean ? pad : -0.01; return b[0] < o[3] + m && b[3] > o[0] - m && b[1] < o[4] && b[4] > o[1] && b[2] < o[5] + m && b[5] > o[2] - m; }) || thin.some((o) => b[0] < o[3] + 0.03 && b[3] > o[0] - 0.03 && b[2] < o[5] + 0.03 && b[5] > o[2] - 0.03) || glass.some((o) => b[0] < o[3] && b[3] > o[0] && b[1] < o[4] && b[4] > o[1] && b[2] < o[5] && b[5] > o[2]);
  const foot = (k, x, z, rot) => { const S = SIZE[k], w = rot % 2 ? S[2] : S[0], d = rot % 2 ? S[0] : S[2]; return [x - w / 2, fy, z - d / 2, x + w / 2, k === 'column' ? y + S[1] : fy + S[1], z + d / 2]; };
  const put = (k, x, z, rot = 0) => { const b = foot(k, x, z, rot); if (b[0] < s.x0 + 0.6 || b[3] > s.x1 - 0.6 || b[2] < s.z0 + 0.6 || b[5] > s.z1 - 0.6 || hitCore(b[0], b[2], b[3], b[5], 0.9) || blocked(b, 0.75)) return false; items.push({ k, x, z, r: rot, v: r(), b }); return true; };
  // stands with its back on a wall: side 0 faces +z, 1 faces +x, 2 faces -z, 3 faces -x
  const lean = (k, x, z, rot) => { const d = SIZE[k][2] / 2 + 0.04, b = foot(k, (x += rot === 1 ? d : rot === 3 ? -d : 0), (z += rot === 0 ? d : rot === 2 ? -d : 0), rot); if (!blocked(b, 0.1)) items.push({ k, x, z, r: rot, v: r(), b, lean: true }); };
  const high = (k, x0, h0, z0, x1, h1, z1) => items.push({ k, x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: 0, v: r(), b: [x0, y + h0, z0, x1, y + h1, z1] });
  const nx = Math.max(1, Math.floor((s.W - 3.6) / CS)), nz = Math.max(1, Math.floor((s.D - 3.6) / CS)), cw = (s.W - 3.6) / nx, cd = (s.D - 3.6) / nz;
  if (!s.wal) for (let i = 1; i < nx; i++) for (let j = 1; j < nz; j++) put('column', s.x0 + 1.8 + i * cw, s.z0 + 1.8 + j * cd);
  else if (f) { const board = (x, z, a, b) => { const w = [x - a, y, z - b, x + a, y + FH - 0.3, z + b]; if (r() < 0.8 && !hitCore(w[0], w[2], w[3], w[5], 0.9)) { thin.push(w); walls.push(w); } }; // each leaves a gap at both ends
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = s.x0 + 1.8 + i * cw, z = s.z0 + 1.8 + j * cd; if (i) board(x, z + cd / 2, 0.05, cd * 0.32); if (j) board(x + cw / 2, z, cw * 0.32, 0.05); } }
  if (c) { const B = BACK[kind]; B.forEach((k, i) => { if (c.z1 + 2.6 < s.z1) lean(k, c.x0 + 1.4 + i * 2.3, c.z1, 0); }); if (c.x1 + 2.6 < s.x1) lean(B[0], c.x1, c.z1 - 1.5, 1); if (c.x0 - 2.6 > s.x0) lean(B[1], c.x0, c.z1 - 1.5, 3); }
  for (let sd = 0; sd < 4; sd++) { const ax = sd % 2; for (let b = 0; b < (ax ? s.nbz : s.nbx); b++) { if (hasGlass(s, b, f, sd) || r() < (s.wal ? 0.15 : 0.4)) continue; const m = (ax ? s.z0 : s.x0) + (b + 0.5) * s.bw[ax], k = r.pick(EDGES[kind]); if (c && (ax ? (sd === 3 ? c.x0 - s.x0 : s.x1 - c.x1) : sd === 0 ? c.z0 - s.z0 : s.z1 - c.z1) < 3.2) continue; sd === 0 ? lean(k, m, s.z0 + WALL_T, 0) : sd === 2 ? lean(k, m, s.z1 - WALL_T, 2) : sd === 3 ? lean(k, s.x0 + WALL_T, m, 1) : lean(k, s.x1 - WALL_T, m, 3); } }
  const CELL = {
    home(x, z, t) {
      if (t < 0.34) { put('bed', x, z - 1.3, 0); if (put('bed', x, z + 1.3, 2)) rug(x, z, 1.0, 0.7); }
      else if (t < 0.64) { rug(x, z, 1.3, 1.2); put('dine', x, z); for (const [a, b] of [[-0.95, 0], [0.95, 0], [0, -0.95], [0, 0.95]]) if (r() < 0.8) stool(x + a, z + b); put('tv', x + r.f(-0.3, 0.3), z - 1.75, 0); }
      else if (t < 0.86) { put('stove', x - 0.2, z - 1.5, 0); put('fridge', x + 1.2, z - 1.5, 0); put('dine', x, z + 0.9); stool(x - 0.95, z + 0.9); stool(x + 0.95, z + 0.9); }
      else { put('shrine', x, z - 1.7, 0); put('sofa', x, z + 1.0, 2); put('crate', x - 1.5, z + 1); }
    },
    works(x, z, t) {
      if (t < 0.6) { for (const b of [-0.85, 0.85]) { put('press', x - 0.8, z + b, b < 0 ? 2 : 0); put('press', x + 0.9, z + b, b < 0 ? 2 : 0); } }
      else if (t < 0.82) { put('bench', x, z, 0); stool(x - 0.6, z + 0.8); stool(x + 0.5, z + 0.8); put('sack', x, z - 1.6); }
      else { put('sack', x - 0.7, z); put('crate', x + 0.7, z); put('sack', x, z + 1.6); }
    },
    store(x, z, t) {
      if (t < 0.5) { put('shelf', x, z - 0.27, 2); put('shelf', x, z + 0.27, 0); put('sack', x, z + 1.7); }
      else if (t < 0.72) { put('sack', x - 0.65, z); put('sack', x + 0.65, z); put('crate', x, z - 1.3); }
      else { put('bar', x, z, 0); stool(x, z - 0.8); put('shelf', x, z - 1.9, 0); }
    },
    office(x, z, t) {
      if (t < 0.55) { put('divider', x, z); for (const [a, b, q] of [[-0.85, -0.45, 0], [0.85, -0.45, 0], [-0.85, 0.45, 2], [0.85, 0.45, 2]]) { put('desk', x + a, z + b, q); if (r() < 0.8) put('chair', x + a + r.f(-0.2, 0.2), z + (q ? 1.35 : -1.35), q); } }
      else if (t < 0.75) { room(x, z, Math.min(cw, 5.4), Math.min(cd, 5.4)); rug(x, z, 1.9, 1.7); put('table', x, z, 0); for (const a of [-0.8, 0.8]) { put('chair', x + a, z - 1.1, 0); put('chair', x + a, z + 1.1, 2); } put('notice', x, z - 2.3, 0); }
      else if (t < 0.88) { rug(x, z, 1.7, 1.6); put('sofa', x, z - 1, 0); put('sofa', x, z + 1, 2); put('plant', x + 1.9, z, 0); }
      else { put('shelf', x, z - 0.27, 2); put('shelf', x, z + 0.27, 0); put('cabinet', x + 2.1, z, 1); }
    },
    servers(x, z, t) {
      if (t > 0.88) { put('desk', x - 0.85, z, 0); put('desk', x + 0.85, z, 0); put('chair', x - 0.8, z - 0.9, 0); put('cooler', x - 0.9, z + 1.9, 2); put('cooler', x + 0.9, z + 1.9, 2); return; }
      for (let k = -1; k <= 1; k++) { let n = 0; for (let m = -2; m <= 2; m++) if (r() < 0.92 && put('rack', x + m * 0.82, z + k * 2.1, 0)) n++; if (n > 3) high('tray', x - 2.05, 2.62, z + k * 2.1 - 0.25, x + 2.05, 2.72, z + k * 2.1 + 0.25); }
      for (const k of [-1.05, 1.05]) flat.push(['line', x - cw / 2, z + k - 0.03, x + cw / 2, z + k + 0.03]);
    },
    lab(x, z, t) {
      if (t < 0.55) { put('bench', x, z - 0.95, 2); put('bench', x, z + 0.95, 0); if (r() < 0.6) put('stool', x - 0.6, z - 1.75); if (r() < 0.6) put('stool', x + 0.6, z + 1.75); }
      else if (t < 0.82) { flat.push(['hazard', x - 2.1, z - 1.05, x + 2.1, z + 1.05]); put('pod', x - 1.1, z, 0); put('pod', x + 1.1, z, 0); }
      else { room(x, z, Math.min(cw, 5), Math.min(cd, 5)); put('bench', x, z, 1); put('locker', x - 1.2, z - 2.05, 0); put('stool', x + 0.9, z + 0.5); }
    },
    lounge(x, z, t) {
      if (t < 0.4) { rug(x, z, 2.1, 1.5); put('sofa', x - 1.4, z, 1); put('sofa', x + 1.4, z, 3); put('plinth', x, z, 0); }
      else if (t < 0.6) { put('bar', x, z, 0); for (const a of [-0.8, 0, 0.8]) put('stool', x + a, z + 0.72); put('shelf', x, z - 1.75, 0); }
      else if (t < 0.82) { put('table', x, z, 0); for (const a of [-0.8, 0, 0.8]) { put('chair', x + a, z - 1.05, 0); put('chair', x + a, z + 1.05, 2); } }
      else { put('planter', x, z - 0.9); put('planter', x, z + 0.9); put('notice', x, z, 0); }
    },
    watch(x, z, t) {
      if (t > 0.8) { flat.push(['line', x - 1.9, z - 1.5, x + 1.9, z - 1.44], ['line', x - 1.9, z + 1.44, x + 1.9, z + 1.5]); put('holo', x, z, 0); put('stool', x - 0.6, z + 1.15); put('stool', x + 0.7, z - 1.15); return; }
      for (const a of [-0.85, 0.85]) { put('desk', x + a, z - 0.3, 2); if (r() < 0.8) put('chair', x + a + r.f(-0.15, 0.15), z + 0.6, 2); } if (t < 0.55) put('wallscreen', x, z - 2.2, 0); else put('notice', x, z - 1.9, 0);
    },
    archive(x, z, t) {
      if (t < 0.16) { put('table', x, z, 0); for (const a of [-0.7, 0.7]) { put('chair', x + a, z - 1.1, 0); put('chair', x - a, z + 1.1, 2); } return; }
      for (const k of [-1.6, 0, 1.6]) { put('shelf', x, z + k, 0); if (r() < 0.3) put('crate', x + 1.65, z + k); }
    },
    lobby(x, z, t) {
      if (t < 0.4) { rug(x, z, 1.7, 1.9); put('sofa', x, z - 1.35, 0); put('sofa', x, z + 1.35, 2); if (t < 0.2) put('plinth', x, z); }
      else if (t < 0.6) { put('planter', x, z - 0.32); put('planter', x, z + 0.32); }
      else if (t < 0.75) { put('notice', x, z - 0.09, 2); put('notice', x, z + 0.09, 0); }
      else if (t < 0.9) put('plinth', x, z); else put('plant', x, z);
    },
  };
  if (kind === 'lobby') reception();
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = s.x0 + 1.8 + (i + 0.5) * cw, z = s.z0 + 1.8 + (j + 0.5) * cd, t = r(); if (!hitCore(x - 1, z - 1, x + 1, z + 1, 0.8)) CELL[kind](x, z, t); }
  ducts();
  if (c) { const t = 0.18, h = FH - 0.3, sx = c.x0 + 3.2; walls.push([c.x0, y, c.z0, c.x0 + t, y + h, c.z1], [c.x0, y, c.z1 - t, c.x1, y + h, c.z1], [sx, y, c.z0, sx + t, y + h, c.z1], [c.x1 - t, y, c.z0, c.x1, y + h, c.z1], ...(s.lift ? shaft(c, y, h, sx + t, t) : [[sx + t, y, c.z0, c.x1, y + h, c.z0 + t]]), [c.x0 + t, y, c.z0, c.x0 + 0.5, y + h, c.z0 + t], [c.x0 + 2.7, y, c.z0, sx, y + h, c.z0 + t], [c.x0 + 0.5, y + 2.5, c.z0, c.x0 + 2.7, y + h, c.z0 + t]); }
  P = { s, f, y, fy, kind, items, glass, walls, rooms, flat, lit: hash(s.seed, f, 3) }; items.forEach((q, i) => { q.id = i; }); const broke = lost.get(key); if (broke) P.items = items.filter((q) => { const w = broke.get(q.id); if (!w) return true; if (w.y1 === undefined) return false; q.half = w; q.kind = q.k; if (q.k === 'chair') q.k = 'seat'; q.b[4] = Math.min(q.b[4], w.y1); return true; }); const gone = harm.get(key); if (gone) { const flat = (q) => gone([q[0], fy, q[1], q[2], fy + 0.01, q[3]]); P.items = P.items.filter((q) => !gone(q.b)); P.walls = walls.filter((w) => !thin.includes(w) || !gone(w)); P.rooms = rooms.filter((q) => !flat(q)); P.flat = P.flat.filter((q) => !flat(q.slice(1))); } cache.set(key, P); return P;
  // the desk that faces the street door, and a line of gates in front of the stairs
  function reception() {
    const bay = doorBay(s, 0), x = bay < 0 ? (s.x0 + s.x1) / 2 : s.x0 + (bay + 0.5) * s.bw[0];
    for (const [a, b] of [[0, 5.6], [0, 4.6], [-5.5, 5], [5.5, 5], [-5.5, 7.5], [5.5, 7.5]]) if (put('counter', x + a, s.z0 + b, 2)) { put('chair', x + a - 0.9, s.z0 + b + 1.0, 2); put('chair', x + a + 0.9, s.z0 + b + 1.0, 2); break; }
    if (c) for (let i = 0; i < 4; i++) put('gate', c.x0 - 0.2 + i * 1.3, c.z0 - 3.15);
  }
  function rug(x, z, a, b) { flat.push(['rug', x - a, z - b, x + a, z + b]); }
  function room(x, z, w, d) { const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, h = 3.2; if (hitCore(x0, z0, x1, z1, 0.6) || blocked([x0, y, z0, x1, y + h, z1], 0.75)) return; rooms.push([x0, z0, x1, z1]); glass.push([x0, y, z0, x1, y + h, z0 + 0.06], [x0, y, z0, x0 + 0.06, y + h, z1], [x1 - 0.06, y, z0, x1, y + h, z1], [x0, y, z1 - 0.06, x - 0.8, y + h, z1], [x + 0.8, y, z1 - 0.06, x1, y + h, z1]); }
  // drawn right up to a table: the usual distance between things is for walking through
  function stool(x, z) { const b = foot('stool', x, z, 0); if (b[0] > s.x0 + 0.6 && b[3] < s.x1 - 0.6 && b[2] > s.z0 + 0.6 && b[5] < s.z1 - 0.6 && !hitCore(b[0], b[2], b[3], b[5], 0.9) && !blocked(b, 0.1) && !items.some((q) => b[0] < q.b[3] && b[3] > q.b[0] && b[2] < q.b[5] && b[5] > q.b[2])) items.push({ k: 'stool', x, z, r: 0, v: r(), b }); }
  // air ducts run between the rows of ceiling lamps, which are 3.2 m apart
  function ducts() {
    const rows = []; for (let k = Math.ceil((s.z0 + 1.6) / 3.2); k * 3.2 < s.z1 - 1.6; k++) { const z = k * 3.2; if ((!c || z < c.z0 - 0.5 || z > c.z1 + 0.5) && !items.some((q) => q.k === 'column' && Math.abs(q.z - z) < 0.62)) rows.push(z); }
    if (s.wal) { if (rows.length) { const z = rows[rows.length >> 1]; high('tray', s.x0 + WALL_T, 3.3, z - 0.25, s.x1 - WALL_T, 3.4, z + 0.25); } return; }
    if (rows.length) for (const z of new Set([rows[0], rows[rows.length - 1]])) high('duct', s.x0 + WALL_T, 3.3, z - 0.25, s.x1 - WALL_T, 3.62, z + 0.25);
  }
}
export function stairs(s, f) { // steps from floor f up to f + 1
  const c = s.core, y = s.y0 + f * FH, o = [], x0 = c.x0 + 0.2, xm = c.x0 + 1.68, x1 = c.x0 + 3.18, z0 = c.z0 + 1.5, zl = c.z1 - 1.45, st = (zl - z0) / 10; for (let i = 0; i < 10; i++) { o.push([x0, y + Math.max(0, i * 0.2 - 0.25), z0 + i * st, xm - 0.06, y + (i + 1) * 0.2, z0 + (i + 1) * st]); o.push([xm + 0.06, y + 2 + Math.max(0, i * 0.2 - 0.25), zl - (i + 1) * st, x1, y + 2 + (i + 1) * 0.2, zl - i * st]); } o.push([x0, y + 1.75, zl, x1, y + 2, c.z1 - 0.18]); o.push([xm - 0.05, y, z0, xm + 0.05, y + FH - 0.3, zl]); return o; }
// the front of the two elevators and the walls of their cabins (cabins.js)
const shaft = (c, y, h, x0, t) => { const A = CAB.at.map((v) => c.x0 + v), z1 = c.z0 + CAB.d; return [[x0, y, c.z0, A[0], y + h, z1], [A[0] + CAB.w, y, c.z0, A[1], y + h, z1], [A[1] + CAB.w, y, c.z0, c.x1, y + h, z1], [x0, y, z1, c.x1, y + h, z1 + t], ...A.map((a) => [a, y + CAB.h, c.z0, a + CAB.w, y + h, z1])]; };
export const hole = (c) => [c.x0 + 0.18, c.z0 + 1.5, c.x0 + 3.2, c.z1 - 0.18]; // shaft left open in every slab
export const glassRect = (s, side, bay, f) => { const S = STYLES[s.style], w = s.bw[side % 2 ? 1 : 0]; return { a: bay * w + S.m, b: (bay + 1) * w - S.m, s: S.s, h: S.h, rd: S.rd }; };
export const doorBay = (s, side) => (s.door && (side === 0 || side === 2) ? Math.floor(s.nbx / 2) : s.door && s.base ? Math.floor(s.nbz / 2) : -1);
export const paneKey = (id, side, bay, f) => ((id * 80 + f) * 4 + side) * 32 + bay;
export const hasGlass = (s, bay, f, side) => (f === 0 && bay === doorBay(s, side)) || isGlass(s.style, bay, f);
