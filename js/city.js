// The city as plain data: blocks, buildings, rooftops, bridges, ziplines, lifts. No graphics in here, so physics and drawing share one truth.
import { rng, hash } from './util.js';
import { walled, WALL } from './walled.js';
import { bustee, BUSTEE } from './bustee.js';
import { estates } from './estates.js';
export const FH = 4, N = 9, PITCH = 82, ROAD = 10, WALK = 4, ST = 18, B = 64, HALF = (N * PITCH) / 2, EDGE = HALF + 26;
export const lineAt = (i) => -HALF + i * PITCH; // centre line of street i
export const blockOrigin = (i) => lineAt(i) + ST / 2;
// facade styles: sill, head, side margin of the opening in each bay
export const STYLES = [
  { n: 'curtain', s: 0.22, h: 3.62, m: 0.06, rd: 0.10 }, { n: 'ribbon', s: 0.95, h: 3.25, m: 0.0, rd: 0.28 }, { n: 'punched', s: 0.7, h: 3.2, m: 0.75, rd: 0.34 },
  { n: 'striped', s: 0.3, h: 3.55, m: 0.18, rd: 0.24 }, { n: 'finned', s: 0.22, h: 3.62, m: 0.14, rd: 0.18 }, { n: 'vault', s: 1.2, h: 2.9, m: 0.5, rd: 0.4 }];
export const isGlass = (st, bay, fl) => st === 3 ? (bay + fl) % 2 !== 0 : st === 5 ? (bay + fl * 2) % 4 === 1 : st === 2 ? (bay + (fl >> 1)) % 5 < 3 : (bay + (fl >> 2) * 2) % 4 !== 3;
export const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // -z, +x, +z, -x outward normals
const PAL = [[.86, .88, .90], [.80, .83, .86], [.90, .905, .91], [.62, .68, .74], [.47, .54, .61], [.72, .77, .82]];
export function buildCity(seed = 20261224) {
  const R = rng(seed), C = { secs: [], boxes: [], props: [], zips: [], lifts: [], bridges: [], parks: [], lamps: [], blocks: [], signs: [], masts: [], cranes: [], spots: {} };
  const box = (x0, y0, z0, x1, y1, z1, k = 'solid', o) => { const b = { x0, y0, z0, x1, y1, z1, k, ...o }; C.boxes.push(b); return b; };
  C.box = box;
  const sec = (bl, x0, z0, x1, z1, y0, n, style, o = {}) => { const W = x1 - x0, D = z1 - z0, id = C.secs.length; const s = { id, bl, x0, z0, x1, z1, y0, n, y1: y0 + n * FH, style, W, D, nbx: Math.max(2, Math.round(W / 4)), nbz: Math.max(2, Math.round(D / 4)), seed: o.seed ?? Math.floor(R() * 1e6), col: o.col || R.pick(PAL), above: [], base: o.base || null, core: null, door: o.door !== false, ...o }; s.bw = [W / s.nbx, D / s.nbz]; if (s.base) s.base.above.push(s); C.secs.push(s); bl.secs.push(s); return s; };
  const lowStyle = () => R.pick([1, 1, 2, 3, 3, 0, 5]), hiStyle = () => R.pick([0, 0, 4, 4, 3, 1]);
  const PLAN = { '4,4': 'spire', '2,6': 'park', '6,2': 'park', '1,2': 'plaza', '7,6': 'plaza', '3,5': 'site', '6,5': 'site', '5,3': 'tower', '3,3': 'tower', '5,5': 'tower', '4,6': 'slabs', '4,2': 'quad', '4,5': 'quad', '4,3': 'court' };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const ox = blockOrigin(i), oz = blockOrigin(j), bl = { i, j, ox, oz, secs: [], id: j * N + i }; C.blocks.push(bl); const d = Math.hypot(i - 4, j - 4), t = (bl.t = PLAN[`${i},${j}`] || (R() < 0.42 - d * 0.03 ? 'tower' : R.pick(['quad', 'quad', 'slabs', 'court', 'quad', 'tower'])));
    const X = (a) => ox + a, Z = (a) => oz + a;
    if (t === 'quad') { const a = R.f(26, 33), b = R.f(26, 33), g = R.f(4.2, 6); const h = () => R.i(3, 7); const q = [[1, 1, a, b], [a + g, 1, 63, b], [1, b + g, a, 63], [a + g, b + g, 63, 63]]; for (const [x0, z0, x1, z1] of q) { const s = sec(bl, X(x0), Z(z0), X(x1), Z(z1), 0, h(), lowStyle()); if (R() < 0.3 && d < 4) { const m = 4; sec(bl, s.x0 + m, s.z0 + m, s.x1 - m, s.z1 - m, s.y1, R.i(3, 9), hiStyle(), { base: s, col: s.col }); } } }
    else if (t === 'slabs') { const a = R.f(24, 30), g = R.f(5, 8), v = R() < 0.5; const s1 = R.i(4, 8), s2 = R.i(3, 7); if (v) { sec(bl, X(1), Z(1), X(a), Z(63), 0, s1, lowStyle()); sec(bl, X(a + g), Z(1), X(63), Z(63), 0, s2, lowStyle()); } else { sec(bl, X(1), Z(1), X(63), Z(a), 0, s1, lowStyle()); sec(bl, X(1), Z(a + g), X(63), Z(63), 0, s2, lowStyle()); } const s = R.pick(bl.secs); if (R() < 0.6) sec(bl, s.x0 + 3, s.z0 + 3, s.x0 + 3 + Math.min(20, s.W - 6), s.z0 + 3 + Math.min(20, s.D - 6), s.y1, R.i(5, 14), hiStyle(), { base: s }); }
    else if (t === 'court') { const w = R.f(17, 20); const n = R.i(4, 7); sec(bl, X(1), Z(1), X(63), Z(w), 0, n, lowStyle()); sec(bl, X(1), Z(w + 4.6), X(w), Z(63), 0, n - 1, lowStyle()); sec(bl, X(63 - w), Z(w + 4.6), X(63), Z(63), 0, Math.max(3, n - 2), lowStyle()); }
    else if (t === 'tower') { const n = R.i(3, 6), p = sec(bl, X(2), Z(2), X(62), Z(62), 0, n, lowStyle()); const w = R.f(24, 32), dd = R.f(24, 32), hx = R.pick([6, 60 - w - 4]), hz = R.pick([6, 60 - dd - 4]); const tall = R.i(14, 26) + Math.round((4 - Math.min(4, d)) * 4); const tw = sec(bl, X(2 + hx), Z(2 + hz), X(2 + hx + w), Z(2 + hz + dd), p.y1, tall, hiStyle(), { base: p }); if (R() < 0.6) sec(bl, tw.x0 + 3, tw.z0 + 3, tw.x1 - 3, tw.z1 - 3, tw.y1, R.i(3, 8), hiStyle(), { base: tw, col: tw.col }); }
    else if (t === 'spire') { const p = sec(bl, X(2), Z(2), X(62), Z(62), 0, 5, 3, { col: PAL[2] }); const a = sec(bl, X(12), Z(12), X(52), Z(52), p.y1, 22, 4, { base: p, col: PAL[2] }), b = sec(bl, X(16), Z(16), X(48), Z(48), a.y1, 18, 0, { base: a, col: PAL[2] }), c = sec(bl, X(21), Z(21), X(43), Z(43), b.y1, 9, 4, { base: b, col: PAL[2] }); C.spots.spire = c; C.spots.spirePod = p; C.masts.push({ x: X(32), z: Z(32), y: c.y1, h: 34 }); }
    else if (t === 'site') { // open frame under construction, with a crane
      const n = 7; bl.site = { x0: X(8), z0: Z(8), x1: X(48), z1: Z(48), n }; const s = bl.site; for (let f = 1; f <= n; f++) { const cut = f % 2 ? [X(8), X(20)] : [X(36), X(48)]; const y = f * FH; box(s.x0, y - 0.3, s.z0, s.x1, y, Z(34), 'slab'); box(cut[0] === X(8) ? X(20) : X(8), y - 0.3, Z(34), cut[0] === X(8) ? X(48) : X(36), y, s.z1, 'slab'); }
      for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) { const x = s.x0 + 0.8 + a * 9.6, z = s.z0 + 0.8 + b * 9.6; box(x - 0.35, 0, z - 0.35, x + 0.35, n * FH - (hash(a, b, bl.id) < 0.3 ? 4 : 0), z + 0.35, 'column'); }
      for (let f = 0; f < n; f++) { const u = f % 2 ? 1 : 0, x0 = u ? X(36.5) : X(9), dir = 1; for (let k = 0; k < 16; k++) { const w = 4 / 16; box(x0 + (u ? 0 : 1), f * FH, Z(34.2 + k * 0.62), x0 + (u ? 9.6 : 10.6), f * FH + (k + 1) * w, Z(34.2 + (k + 1) * 0.62), 'step'); } void dir; }
      const cx = X(56), cz = Z(54), h = 62; box(cx - 1, 0, cz - 1, cx + 1, h, cz + 1, 'mast'); box(cx - 44, h, cz - 0.9, cx + 14, h + 1.4, cz + 0.9, 'jib'); box(cx + 8, h - 2.2, cz - 1.4, cx + 13, h, cz + 1.4, 'weight'); C.cranes.push({ x: cx, z: cz, h, bl }); for (let k = 0; k < 7; k++) { const x = R.f(X(3), X(58)), z = R.pick([R.f(Z(1.5), Z(6)), R.f(Z(57), Z(61))]); box(x, 0.15, z, x + 6, 2.7, z + 2.4, 'container', { c: R.i(0, 3) }); } }
    else { C.parks.push(bl); const pv = sec(bl, X(22), Z(4), X(42), Z(16), 0, 1, 0, { col: PAL[2] }); void pv; for (let k = 0; k < (t === 'park' ? 34 : 14); k++) { const x = R.f(X(3), X(61)), z = R.f(Z(20), Z(61)); if (Math.hypot(x - X(32), z - Z(40)) < 13) continue; C.props.push({ k: 'tree', x, z, y: 0.15, s: R.f(0.8, 1.35), r: R() * 6.28 }); box(x - 0.18, 0.15, z - 0.18, x + 0.18, 3, z + 0.18, 'trunk'); } for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.283, x = X(32) + Math.cos(a) * 11.5, z = Z(40) + Math.sin(a) * 11.5; box(x - 0.9, 0.15, z - 0.9, x + 0.9, 0.62, z + 0.9, 'bench'); } bl.lz = { x: X(32), z: Z(40) }; }
  }
  estates(C, sec, PLAN);
  walled(C, sec, box);
  bustee(C, sec, box);
  // stair and lift cores
  for (const s of C.secs) { if (s.W < 15 || s.D < 15) continue; const free = (x, z) => !s.above.some((a) => x < a.x1 + 1.2 && x + 7.4 > a.x0 - 1.2 && z < a.z1 + 1.2 && z + 7.4 > a.z0 - 1.2); const c = [(s.W - 7.4) / 2, (s.D - 7.4) / 2]; const cand = [c, [3.6, 3.6], [s.W - 11, 3.6], [3.6, s.D - 11], [s.W - 11, s.D - 11], [c[0], 3.6], [c[0], s.D - 11], [3.6, c[1]], [s.W - 11, c[1]]]; let p = null, open = true; for (const q of cand) if (free(s.x0 + q[0], s.z0 + q[1])) { p = q; break; } if (!p) { p = c; open = false; } s.core = { x0: s.x0 + p[0], z0: s.z0 + p[1], x1: s.x0 + p[0] + 7.4, z1: s.z0 + p[1] + 7.4, roof: open && s.n > 0 }; }
  // outside glass lifts on tall sections
  const tall = C.secs.filter((s) => s.base && !s.hk && s.n > 13 && !s.base.base).sort((a, b) => (b.base === C.spots.spirePod) - (a.base === C.spots.spirePod) || b.n - a.n), used = []; for (const s of tall) { if (used.length >= 6) break; if (used.some((u) => Math.hypot(u.x0 - s.x0, u.z0 - s.z0) < 70)) continue; used.push(s); const p = s.base; const side = s.x0 - p.x0 > p.x1 - s.x1 ? 3 : 1; const z = (s.z0 + s.z1) / 2, x = side === 1 ? s.x1 + 1.75 : s.x0 - 1.75; C.lifts.push({ id: C.lifts.length, x, z, side, y0: p.y1, y1: s.y1, y: p.y1, v: 0, to: p.y1, sec: s, hw: 1.45 }); s.liftSide = side; }
  { const s = C.spots.spirePod; for (const [sd, x] of [[1, s.x1 + 1.75], [3, s.x0 - 1.75]]) C.lifts.push({ id: C.lifts.length, x, z: (s.z0 + s.z1) / 2, side: sd, y0: 0.15, y1: s.y1, y: 0.15, v: 0, to: 0.15, sec: s, hw: 1.45 }); }
  const nearLift = (x, z, r = 3.5) => C.lifts.some((l) => Math.abs(l.x - x) < r + 1.5 && Math.abs(l.z - z) < r + 1.5);
  // parapets, roof rooms and clutter
  for (const s of C.secs) { const y = s.y1, t = 0.3, h = 0.95, lift = C.lifts.filter((l) => l.sec === s || l.sec.base === s); const seg = (x0, z0, x1, z1, ax) => { let parts = [[x0, z0, x1, z1]]; for (const l of lift) { if (l.sec !== s) continue; const o = []; for (const p of parts) { const hit = Math.abs((ax ? p[0] : p[2]) - (l.side === 1 ? s.x1 : s.x0)) < 0.5 && l.z > p[1] && l.z < p[3]; if (ax && hit) { o.push([p[0], p[1], p[2], l.z - 1.3], [p[0], l.z + 1.3, p[2], p[3]]); } else o.push(p); } parts = o; } for (const p of parts) box(p[0], y, p[1], p[2], y + h, p[3], 'parapet', { col: s.col }); };
    if (!s.bl.lz) { seg(s.x0, s.z0, s.x1, s.z0 + t, 0); seg(s.x0, s.z1 - t, s.x1, s.z1, 0); seg(s.x0, s.z0 + t, s.x0 + t, s.z1 - t, 1); seg(s.x1 - t, s.z0 + t, s.x1, s.z1 - t, 1); }
    const taken = s.above.map((a) => [a.x0 - 2.2, a.z0 - 2.2, a.x1 + 2.2, a.z1 + 2.2]); if (s.core?.roof) { const c = s.core; taken.push([c.x0 - 2, c.z0 - 2.6, c.x1 + 1.5, c.z1 + 1.5]); }
    const area = s.W * s.D - s.above.reduce((a, b) => a + b.W * b.D, 0); const cnt = s.bl.lz ? 0 : Math.min(13, Math.round(area / 75)); const rr = rng(s.seed + 5);
    const place = (w, d) => { for (let k = 0; k < 14; k++) { const x = rr.f(s.x0 + 2.2, s.x1 - 2.2 - w), z = rr.f(s.z0 + 2.2, s.z1 - 2.2 - d); if (x + w > s.x1 - 2 || z + d > s.z1 - 2 || nearLift(x + w / 2, z + d / 2, 4)) continue; if (taken.some((t2) => x < t2[2] && x + w > t2[0] && z < t2[3] && z + d > t2[1])) continue; taken.push([x - 1.7, z - 1.7, x + w + 1.7, z + d + 1.7]); return [x, z]; } return null; };
    s.roofTaken = taken;
    for (let k = 0; k < cnt; k++) { const r = rr(); let p; if (r < 0.24) { const w = rr.f(2, 3.4), d = rr.f(1.6, 2.4); if ((p = place(w, d))) box(p[0], y, p[1], p[0] + w, y + rr.f(1.1, 1.7), p[1] + d, 'ac'); } else if (r < 0.40) { const v = rr() < 0.5, w = v ? 1 : rr.f(5, 9), d = v ? rr.f(5, 9) : 1; if ((p = place(w, d))) box(p[0], y, p[1], p[0] + w, y + 0.85, p[1] + d, 'duct', { v }); } else if (r < 0.58) { const w = 6, d = 3.6; if ((p = place(w, d))) box(p[0], y, p[1], p[0] + w, y + 0.8, p[1] + d, 'solar'); } else if (r < 0.68) { if ((p = place(3.2, 3.2))) box(p[0], y, p[1], p[0] + 3.2, y + 3.4, p[1] + 3.2, 'tank'); } else if (r < 0.80) { if ((p = place(3.6, 5))) box(p[0], y, p[1], p[0] + 3.6, y + 0.55, p[1] + 5, 'skylight'); } else if (r < 0.9) { if ((p = place(1.1, 6))) box(p[0], y, p[1], p[0] + 1.1, y + 2.6, p[1] + 6, 'wallrun', {}); } else if ((p = place(2.4, 1.6))) { box(p[0], y, p[1], p[0] + 2.4, y + 0.5, p[1] + 1.6, 'crate'); } }
    if (s.y1 > 60 && !s.above.length && s !== C.spots.spire) C.masts.push({ x: (s.x0 + s.x1) / 2 + 5, z: (s.z0 + s.z1) / 2 + 5, y: s.y1, h: 9 + (s.seed % 9) }); }
  for (const m of C.masts) box(m.x - 0.25, m.y, m.z - 0.25, m.x + 0.25, m.y + m.h, m.z + 0.25, 'antenna');
  // roof bridges over the streets, only between low roofs of nearly the same height
  const lows = C.secs.filter((s) => s.y0 === 0 && s.n > 1); const pick = (bl, ax, end) => bl.secs.filter((s) => s.y0 === 0 && s.n > 1 && (ax ? (end ? s.z1 > bl.oz + 60 : s.z0 < bl.oz + 4) : end ? s.x1 > bl.ox + 60 : s.x0 < bl.ox + 4));
  for (const bl of C.blocks) for (const ax of [0, 1]) { const nb = C.blocks[(bl.j + (ax ? 1 : 0)) * N + bl.i + (ax ? 0 : 1)]; if (!nb || (ax ? bl.j === N - 1 : bl.i === N - 1)) continue; let best = null; for (const a of pick(bl, ax, 1)) for (const b of pick(nb, ax, 0)) { const l = ax ? Math.max(a.x0, b.x0) : Math.max(a.z0, b.z0), h = ax ? Math.min(a.x1, b.x1) : Math.min(a.z1, b.z1), dn = Math.abs(a.n - b.n); if (h - l < 6 || dn > 2) continue; const sc = -dn + R() * 0.5; if (!best || sc > best.sc) best = { a, b, l, h, sc }; } if (!best || R() < 0.22) continue; const { a, b, l, h } = best, c = R.f(l + 3, h - 3), y = Math.min(a.y1, b.y1), w = 1.3; const e0 = ax ? a.z1 : a.x1, e1 = ax ? b.z0 : b.x0; const br = { ax, c, y, e0, e1, w }; C.bridges.push(br);
    if (ax) { box(c - w, y - 0.35, e0 - 0.1, c + w, y, e1 + 0.1, 'bridge', { ax }); for (const s of [-1, 1]) box(c + s * w - 0.05, y, e0, c + s * w + 0.05, y + 1, e1, 'rail', { ax }); } else { box(e0 - 0.1, y - 0.35, c - w, e1 + 0.1, y, c + w, 'bridge', { ax }); for (const s of [-1, 1]) box(e0, y, c + s * w - 0.05, e1, y + 1, c + s * w + 0.05, 'rail', { ax }); }
    // open the parapet where the bridge lands
    for (const [s, e] of [[a, e0], [b, e1]]) { if (Math.abs(s.y1 - y) > 0.1) continue; for (const p of C.boxes.filter((q) => q.k === 'parapet' && Math.abs(q.y0 - y) < 0.1 && (ax ? q.z0 - 0.4 < e && q.z1 + 0.4 > e && q.x0 < c - w && q.x1 > c + w && q.z1 - q.z0 < 1 : q.x0 - 0.4 < e && q.x1 + 0.4 > e && q.z0 < c - w && q.z1 > c + w && q.x1 - q.x0 < 1))) { const o = { ...p }; if (ax) { p.x1 = c - w; o.x0 = c + w; } else { p.z1 = c - w; o.z0 = c + w; } C.boxes.push(o); } } }
  void lows;
  // street furniture
  for (let i = 0; i <= N; i++) for (let j = 0; j < N; j++) for (const ax of [0, 1]) for (const f of [0.25, 0.75]) for (const sd of [-1, 1]) { const a = lineAt(i) + sd * (ROAD / 2 + 0.7), b = blockOrigin(j) + B * f; const x = ax ? b : a, z = ax ? a : b; C.lamps.push({ x, z, ax, sd }); box(x - 0.09, 0, z - 0.09, x + 0.09, 6.2, z + 0.09, 'lamp', { ax, sd }); }
  for (const bl of C.blocks) { const r = rng(bl.id * 77 + 3); for (let k = 0; k < 9; k++) { const sd = r.i(0, 3), u = r.f(4, 60), o = 1.6; const [x, z] = sd === 0 ? [bl.ox + u, bl.oz - o] : sd === 1 ? [bl.ox + B + o, bl.oz + u] : sd === 2 ? [bl.ox + u, bl.oz + B + o] : [bl.ox - o, bl.oz + u]; if (nearLift(x, z, 3)) continue; const t = r(); if (t < 0.4) box(x - 0.8, 0.15, z - 0.8, x + 0.8, 0.75, z + 0.8, 'planter'); else if (t < 0.6) box(x - 0.45, 0.15, z - 0.45, x + 0.45, 2.3, z + 0.45, 'kiosk'); else box(x - (sd % 2 ? 0.25 : 1), 0.15, z - (sd % 2 ? 1 : 0.25), x + (sd % 2 ? 0.25 : 1), 0.62, z + (sd % 2 ? 1 : 0.25), 'bench'); } }
  // sea wall
  for (const s of [-1, 1]) { box(-EDGE, 0.15, s * EDGE - 0.3, EDGE, 1.15, s * EDGE + 0.3, 'seawall'); box(EDGE - 0.3, 0.15, s > 0 ? WALL.z : -EDGE, EDGE + 0.3, 1.15, s > 0 ? EDGE : -WALL.z, 'seawall'); box(-EDGE - 0.3, 0.15, s > 0 ? BUSTEE.z : -EDGE, -EDGE + 0.3, 1.15, s > 0 ? EDGE : -BUSTEE.z, 'seawall'); }
  C.nearLift = nearLift; return C;
}
// Shallow water: a long basin before the pavilion of each park, a round fountain on each plaza, a flat basin on two roof terraces. The shaders read the same list (gfx/water.js), so its numbers are fixed.
// x, z middle of the water, hx, hz half its size (a round one has the same in both), y the floor it stands on, jets how many, gap how far apart (round: how far from the middle), arch: a slatted sun roof over one end
const inBlock = (i, j, x, z, o) => ({ x: blockOrigin(i) + x, z: blockOrigin(j) + z, y: 0.155, jets: 0, gap: 1, ...o });
export const DEEP = 0.4, RIM = 0.47, RIM_W = 0.46; // depth of the water, height and width of the stone rim: just too high to walk in, just low enough to walk out
export const POOLS = [
  inBlock(2, 6, 32, 22.6, { hx: 17, hz: 3.2, jets: 4, gap: 7, arch: 1 }), inBlock(6, 2, 32, 22.6, { hx: 17, hz: 3.2, jets: 4, gap: 7, arch: -1 }),
  inBlock(1, 2, 32, 40, { hx: 6.4, hz: 6.4, jets: 8, gap: 4.9, round: true }), inBlock(7, 6, 32, 40, { hx: 6.4, hz: 6.4, jets: 8, gap: 4.9, round: true }),
  { x: 15.8, z: 106.6, hx: 4.9, hz: 2.9, y: 16.005, jets: 1, gap: 1 }, { x: -16.6, z: -24.85, hx: 5.8, hz: 3.1, y: 20.005, jets: 2, gap: 6 }];
// the slatted roof over one end of a long basin: four posts beside the rim and what they carry
export const archOf = (p) => ({ x0: p.x + p.arch * 12.6 - 2.6, x1: p.x + p.arch * 12.6 + 2.6, z0: p.z - p.hz - 1.15, z1: p.z + p.hz + 1.15, y0: 3.35, y1: 3.62 });
// Called after ladders, ropes and launch pads have found their places, so none of them moves. Trees that would stand in the water go
export function addPools(C, phys) {
  C.pools = POOLS; const w = RIM_W;
  for (const p of POOLS) {
    const X = p.hx + w, Z = p.hz + w, near = (x, z, m) => (p.round ? Math.hypot(x - p.x, z - p.z) < X + m : Math.abs(x - p.x) < X + m && Math.abs(z - p.z) < Z + m), solid = (x0, y0, z0, x1, y1, z1, k) => phys.addBox({ x0, y0, z0, x1, y1, z1, k });
    if (p.y < 1) { C.props = C.props.filter((t) => t.k !== 'tree' || !near(t.x, t.z, 0.9)); for (let i = C.boxes.length; i--; ) { const b = C.boxes[i]; if (b.k === 'trunk' && near(b.x0 + 0.18, b.z0 + 0.18, 0.9)) { b.dead = true; C.boxes.splice(i, 1); } } }
    const y0 = p.y - 0.005, y1 = p.y + RIM, f = p.y + 0.02;
    if (p.round) { const r = p.hx, n = 40, s = 0.42; for (let i = 0; i < n; i++) { const a = (i / n) * 6.28319, x = p.x + Math.cos(a) * (r + w / 2), z = p.z + Math.sin(a) * (r + w / 2); solid(x - s, y0, z - s, x + s, y1, z + s, 'rim'); } const q = r * 0.7072; solid(p.x - q, y0, p.z - r, p.x + q, f, p.z + r, 'water'); solid(p.x - r, y0, p.z - q, p.x - q, f, p.z + q, 'water'); solid(p.x + q, y0, p.z - q, p.x + r, f, p.z + q, 'water'); }
    else { solid(p.x - X, y0, p.z - Z, p.x + X, y1, p.z - p.hz, 'rim'); solid(p.x - X, y0, p.z + p.hz, p.x + X, y1, p.z + Z, 'rim'); solid(p.x - X, y0, p.z - p.hz, p.x - p.hx, y1, p.z + p.hz, 'rim'); solid(p.x + p.hx, y0, p.z - p.hz, p.x + X, y1, p.z + p.hz, 'rim'); solid(p.x - p.hx, y0, p.z - p.hz, p.x + p.hx, f, p.z + p.hz, 'water'); }
    if (p.arch) { const a = archOf(p); solid(a.x0, a.y0, a.z0, a.x1, a.y1, a.z1, 'slab'); for (const x of [a.x0 + 0.14, a.x1 - 0.14]) for (const z of [a.z0 + 0.14, a.z1 - 0.14]) solid(x - 0.1, y0, z - 0.1, x + 0.1, a.y0, z + 0.1, 'column'); }
  }
}
// the basin you are standing in, if any
export const poolAt = (x, y, z) => { for (const p of POOLS) if (y > p.y - 0.2 && y < p.y + DEEP && (p.round ? Math.hypot(x - p.x, z - p.z) < p.hx : Math.abs(x - p.x) < p.hx && Math.abs(z - p.z) < p.hz)) return p; return null; };
