// Dharavi at its real size: 178.3 hectares, the area the state of Maharashtra notified in 2004, between the Sion-Bandra Link Road in the north, Mahim Creek in the north-west and the railway lines on both other sides.
// Outline, roads and named places are drawn after that description and known coordinates, in metres. They are right to some tens of metres, not surveyed; single houses are invented.
// This file is the plan as plain data: about seventeen thousand small houses in squares of 82 metres. They are all there, solid and on the map, from the start. bustee.js is the piece of it at the quay, with the workshops in every detail,
// and quarter.js furnishes the squares around you in the same way while you walk (View below)
import * as T from './lib/three.module.min.js';
import { MB, Kit } from './gfx/mb.js';
import { world } from './gfx/mats.js';
import { cut, WALLS } from './bustee.js';
import { quarter, TIN, FADED, lin } from './quarter.js';
import { rng, hash } from './util.js';
import { shrine, KEEP } from './shrines.js';
const S = 82, ROW = 10, TIP = [926, -332], AT = [-545, -92]; // the corner at Sion is where the land meets the quay
const K = 0.944, w = ([x, z]) => [(x - TIP[0]) * K + AT[0], (z - TIP[1]) * K + AT[1]]; // K: the sketch was this much too big for the official area
// from Sion along the link road, down the creek to Mahim, along the western line to the south, back up the central line
const EDGE = [[926, -332], [700, -545], [337, -800], [-40, -745], [-421, -620], [-700, -460], [-870, -221], [-850, 60], [-789, 332], [-690, 640], [-560, 900], [-250, 800], [170, 640], [430, 400], [631, 166], [800, -90]].map(w);
export const ROADS = [
  { n: '90 Feet Road', w: 27, p: [[655, -420], [470, -190], [330, -40], [150, 160], [20, 340], [-90, 520], [-150, 740]] },
  { n: '60 Feet Road', w: 18, p: [[-330, -622], [-300, -420], [-235, -190], [-190, 60], [-120, 250], [20, 340]] },
  { n: 'Sion-Bandra Link Road', w: 24, p: [[905, -332], [690, -520], [337, -772], [-40, -718], [-421, -592], [-680, -440], [-838, -215]] },
  { n: 'T. H. Kataria Marg', w: 20, p: [[-838, -215], [-812, 60], [-752, 322], [-655, 620], [-540, 862]] },
  { n: 'Dharavi Main Road', w: 11, p: [[170, -740], [205, -560], [130, -400], [60, -235], [-70, -120], [-235, -190], [-420, -150], [-600, -190], [-838, -215]] },
  { n: 'Dharavi Cross Road', w: 10, p: [[-770, 240], [-560, 205], [-380, 235], [-120, 250]] },
  { n: 'Kumbharwada Road', w: 9, p: [[150, 160], [300, 250], [420, 385]] },
  { n: 'Labour Camp Road', w: 10, p: [[-640, 600], [-420, 560], [-250, 545], [-90, 520]] },
  { n: 'Sion Link Road', w: 22, p: [[1076, -332], [905, -332]] }].map((r) => ({ ...r, p: r.p.map(w) }));
// the western line from Mahim Junction to Matunga Road, and the central line from Matunga to Sion, just inside the edge
export const RAILS = [[[-836, 60], [-776, 332], [-678, 640], [-550, 886]], [[430, 384], [620, 158], [787, -92], [900, -300]]].map((l) => l.map(w));
export const PLACES = [['Kumbharwada', 190, 290, 150], ['Dharavi Koliwada', -500, -350, 190], ['13th Compound', -520, 30, 170], ['Chamda Bazaar', 20, -560, 170], ['Dharavi Bus Depot', 337, -700, 110], ['Sion', 780, -330, 190], ['Matunga Labour Camp', -240, 660, 200], ['Mahim Junction', -640, 330, 150], ['Muslim Nagar', -70, 110, 150], ['Shastri Nagar', -560, 480, 160], ['Social Nagar', 420, -380, 160]].map(([n, x, z, r]) => [n, ...w([x, z]), r]);
// temples and mosques among the houses, each near one of these places and facing the nearest road
const SHRINES = [['temple', -480, -330], ['mosque', -70, 90], ['temple', 205, 250], ['mosque', 400, -350], ['temple', 30, -530], ['mosque', -600, 300], ['temple', -260, 620], ['mosque', -480, 20]].map(([k, x, z]) => [k, ...w([x, z])]);
const KILNS = w([190, 290]), BALES = w([-520, 60]);
// the land in rows of ten metres, each from x0 to x1: what stands, walks and swims asks these
export const LAND = (() => { const zs = EDGE.map((p) => p[1]), z0 = Math.floor(Math.min(...zs) / ROW) * ROW, z1 = Math.max(...zs), rows = []; for (let z = z0; z < z1; z += ROW) { const m = z + ROW / 2, h = []; EDGE.forEach(([a, b], i) => { const [c, d] = EDGE[(i + 1) % EDGE.length]; if (b > m !== d > m) h.push(a + ((m - b) * (c - a)) / (d - b)); }); h.sort((a, b) => a - b); rows.push(h.length ? [[Math.round(h[0]), Math.round(h.at(-1))]] : []); } const xs = EDGE.map((p) => p[0]), L = { z0, z1, x0: Math.min(...xs), x1: -395, rows };
  // the way from the quay
  rows.forEach((r, j) => { const m = z0 + (j + 0.5) * ROW; if (m > -110 && m < -80) r.length ? (r[0][1] = Math.max(r[0][1], -395)) : r.push([-640, -395]); }); return L; })();
const row = (z) => LAND.rows[Math.floor((z - LAND.z0) / ROW)];
export const onLand = (x, z, m = 0) => { if (x < LAND.x0 || x > LAND.x1) return false; for (const d of m ? [-m, 0, m] : [0]) if (!row(z + d)?.some((r) => x > r[0] + m && x < r[1] - m)) return false; return true; };
export const AREA = LAND.rows.reduce((a, r) => a + r.reduce((b, q) => b + (Math.min(q[1], -545) - q[0]) * ROW, 0), 0);
// how far from the nearest of these lines, and along which
const off = (L, x, z) => { let d = 1e9; for (let i = 1; i < L.length; i++) { const [a, b] = L[i - 1], [c, e] = L[i], u = c - a, v = e - b, t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v))); d = Math.min(d, Math.hypot(a + u * t - x, b + v * t - z)); } return d; };
export const roadAt = (x, z, m = 0) => ROADS.find((r) => off(r.p, x, z) < r.w / 2 + m);
// out of the land sideways or to the north or south, whichever is nearer, never into the next row of it
export function push(p, r) { const e = 0.6 + r; for (const d of [-ROW, 0, ROW]) { const j = Math.floor((p.z + d - LAND.z0) / ROW), z = LAND.z0 + j * ROW, on = (i) => LAND.rows[i]?.some((q) => p.x > q[0] && p.x < q[1]); for (const q of LAND.rows[j] || []) { const a = p.x - q[0] + e, b = q[1] + e - p.x, c = on(j - 1) ? 1e9 : p.z - z + e, f = on(j + 1) ? 1e9 : z + ROW + e - p.z, m = Math.min(a, b, p.z - z + e, z + ROW + e - p.z) <= 0 ? 0 : Math.min(a, b, c, f); if (!m) continue; if (m === a) p.x -= a; else if (m === b) p.x += b; else if (m === c) p.z -= c; else p.z += f; } } }
// what you stand on, for phys.js
export function floors(x0, z0, x1, z1, put) { if (x0 > LAND.x1 || x1 < LAND.x0) return; for (let j = Math.max(0, Math.floor((z0 - LAND.z0) / ROW)); j <= Math.min(LAND.rows.length - 1, Math.floor((z1 - LAND.z0) / ROW)); j++) for (const [a, b] of LAND.rows[j]) if (x1 > a && x0 < b) put(a, LAND.z0 + j * ROW, b, LAND.z0 + (j + 1) * ROW); }
export const placeAt = (x, z) => PLACES.find((p) => Math.hypot(x - p[1], z - p[2]) < p[3])?.[0] || roadAt(x, z, 4)?.n || 'Dharavi';
export function dharavi(C, sec) {
  C.dh = []; C.small = []; C.shrines = []; const nx = Math.ceil((-545 - LAND.x0) / S), nz = Math.ceil((LAND.z1 - LAND.z0) / S);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x0 = -545 - (i + 1) * S, z0 = LAND.z0 + j * S, id = 1000 + j * nx + i, R = rng(id * 7919), cx = x0 + S / 2, cz = z0 + S / 2, bl = { i: -9 - i, j: 20 + j, id, ox: x0 + 9, oz: z0 + 9, x0, z0, secs: [], list: [], ways: [], spots: [], dh: true, kiln: Math.hypot(x0 + S / 2 - KILNS[0], z0 + S / 2 - KILNS[1]) < 130 };
    const room = (a, b, c, d, m) => { for (const x of [a, (a + c) / 2, c]) for (const z of [b, (b + d) / 2, d]) if (!onLand(x, z, 4) || RAILS.some((l) => off(l, x, z) < 13) || ROADS.some((r) => off(r.p, x, z) < r.w / 2 + m)) return false; return true; };
    const { kiln } = bl, bales = Math.hypot(cx - BALES[0], cz - BALES[1]) < 130; let flat = null;
    // blocks of flats from the redevelopment of the last decades, more of them along the big roads
    if (R() < (ROADS.slice(0, 4).some((r) => off(r.p, cx, cz) < 75) ? 0.34 : 0.05)) { const a = R() < 0.5, W = a ? 33 : 17, D = a ? 17 : 33; for (let k = 0; k < 8 && !flat; k++) { const x = x0 + R.f(3, S - W - 3), z = z0 + R.f(3, S - D - 3); if (room(x - 2, z - 2, x + W + 2, z + D + 2, 2)) flat = [x, z, x + W, z + D]; } if (flat) sec(bl, ...flat, 0, R.pick([4, 5, 7, 7, 8]), 2, { seed: R.i(1, 999999), col: R.pick([[.86, .78, .66], [.74, .80, .78], [.88, .84, .74], [.80, .66, .56], [.72, .76, .84]]), wal: true }); }
    let holy = null; for (const [k, x, z] of SHRINES) if (x >= x0 && x < x0 + S && z >= z0 && z < z0 + S) for (let i = 0; i < 60 && !holy; i++) { const u = x0 + 12 + hash(i, id, 1) * (S - 24), v = z0 + 12 + hash(i, id, 2) * (S - 24), t = [0, 1, 2, 3].reduce((p, q) => { const e = Math.min(...ROADS.map((r) => off(r.p, u + Math.cos(q * Math.PI / 2) * 14, v - Math.sin(q * Math.PI / 2) * 14))); return e < p[1] ? [q, e] : p; }, [0, 1e9])[0], [l, m] = t % 2 ? [KEEP[k][1], KEEP[k][0]] : KEEP[k], q = [u - l, v - m, u + l, v + m]; if (!room(...q, 1) || (flat && q[0] < flat[2] + 2 && q[2] > flat[0] - 2 && q[1] < flat[3] + 2 && q[3] > flat[1] - 2)) continue; holy = q; C.shrines.push([k, u, v, t]); }
    const clear = (a, c, b, d, m = 1) => !holy || a > holy[2] + m || b < holy[0] - m || c > holy[3] + m || d < holy[1] - m;
    for (const [a, b, c, d] of cut(R, [x0 + 1, x0 + S - 1, z0 + 1, z0 + S - 1])) {
      if ((kiln || bales) && R() < 0.3) { bl.yard ||= []; if (room(a, c, b, d, 1) && clear(a, c, b, d)) { bl.yard.push([a, c, b, d]); continue; } } if (!kiln && R() < 0.035) continue; // a small open square
      const along = b - a >= d - c, L = along ? b - a : d - c, D = along ? d - c : b - a, rows = D > 8.6 ? 2 : 1, mid = D / 2 + R.f(-0.6, 0.6), h0 = R.f(3.2, 5.8); let n = 0;
      for (let r = 0; r < rows; r++) { const v0 = r ? mid : 0, v1 = r || rows === 1 ? D : mid; let h = h0; for (let u = 0; u < L - 0.1; ) { let W = R.f(4.6, 8); if (L - u - W < 3.8) W = L - u; if (W > 10) W /= 2; h = Math.max(3.15, Math.min(8.6, h + R.pick([-2, -1, -1, 0, 0, 1, 1, 2]) * 1.02 + R.f(-0.08, 0.08)));
        const [p0, p1, q0, q1] = along ? [a + u, a + u + W, c + v0, c + v1] : [a + v0, a + v1, c + u, c + u + W]; u += W; const col = R.pick(WALLS), seed = R.i(1, 999999); if (flat && p0 < flat[2] + 1.5 && p1 > flat[0] - 1.5 && q0 < flat[3] + 1.5 && q1 > flat[1] - 1.5) continue; if (!room(p0, q0, p1, q1, 0.6) || !clear(p0, q0, p1, q1)) continue;
        const b1 = { x0: p0, y0: 0, z0: q0, x1: p1, y1: h, z1: q1, k: 'house', col, seed }; for (const [sd, x, z] of [[0, (p0 + p1) / 2, q0 - 5], [1, p1 + 5, (q0 + q1) / 2], [2, (p0 + p1) / 2, q1 + 5], [3, p0 - 5, (q0 + q1) / 2]]) if (roadAt(x, z)) { b1.shop = sd; break; } bl.list.push(b1); n++; } }
      if (n > 1) bl.ways.push({ x0: a - 0.85, x1: b + 0.85, z0: c - 0.85, z1: d + 0.85, s0: 0.2, west: true }); }
    // barrows, stalls and three-wheelers along the kerb
    for (const r of ROADS) for (let k = 1; k < r.p.length; k++) { const [a, b] = r.p[k - 1], [c, d] = r.p[k], l = Math.hypot(c - a, d - b), u = (c - a) / l, v = (d - b) / l; for (let t = 5; t < l; t += 9) for (const s of [-1, 1]) { const q = hash(id % 7, t * 3 + k, s + 5), e = r.w / 2 - 2.2, x = a + u * t - v * e * s, z = b + v * t + u * e * s; if (x < x0 + 2 || x > x0 + S - 2 || z < z0 + 2 || z > z0 + S - 5 || q > 0.42 || !clear(x - 1.5, z - 1, x + 1.5, z + 4, 0) || ROADS.some((o) => o !== r && off(o.p, x, z) < o.w / 2 + 2)) continue; bl.spots.push([x, z, q < 0.16 ? 1 : 0, Math.floor(q * 1000)]); } }
    if (!bl.list.length && !bl.secs.length && !bl.spots.length) continue; C.dh.push(bl); C.small.push(...bl.list); }
  // trees down both sides of the two big roads, and behind the railway walls
  for (const [r, every, e] of [[ROADS[0], 17, 12.2], [ROADS[2], 21, 10.8], [ROADS[3], 24, 8.9]]) for (let k = 1; k < r.p.length; k++) { const [a, b] = r.p[k - 1], [c, d] = r.p[k], l = Math.hypot(c - a, d - b), u = (c - a) / l, v = (d - b) / l; for (let t = 8; t < l; t += every) for (const s of [-1, 1]) { const x = a + u * t - v * e * s, z = b + v * t + u * e * s, q = hash(k, t, s + 2); if (q > 0.7 || !onLand(x, z, 1) || ROADS.some((o) => o !== r && off(o.p, x, z) < o.w / 2 + 1)) continue; C.props.push({ k: 'tree', x, z, y: 0.15, s: 0.8 + q * 0.6, r: q * 9 }); C.boxes.push({ x0: x - 0.18, y0: 0.15, z0: z - 0.18, x1: x + 0.18, y1: 3, z1: z + 0.18, k: 'trunk' }); } }
}
// the ways people walk near here
export const waysAt = (C, x, z) => C.dh.filter((b) => x > b.x0 - 45 && x < b.x0 + S + 45 && z > b.z0 - 45 && z < b.z0 + S + 45).flatMap((b) => b.ways);
// ---- the picture of it
const IN = 62, OUT = 105, FAR = 330;
export class View {
  constructor(W) { this.W = W; this.C = W.city; this.jobs = []; this.near = new Set(); this.groups = new Map(); }
  // everything from afar: land, roads, rails, and each house as its walls, its roof and what gives a roof its colour
  *build() {
    const W = this.W, C = this.C, g = new MB(); this.land(g); W.add(new T.Mesh(g.geo(), world), { cube: true, cast: false }).renderOrder = 2; yield;
    let n = 0; for (const b of C.dh) { const k = `${Math.floor(b.x0 / (S * 4))},${Math.floor(b.z0 / (S * 4))}`, q = this.groups.get(k) || { L: [], x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }; this.groups.set(k, q); q.L.push(b); q.x0 = Math.min(q.x0, b.x0); q.x1 = Math.max(q.x1, b.x0 + S); q.z0 = Math.min(q.z0, b.z0); q.z1 = Math.max(q.z1, b.z0 + S); b.far = this.kit(b.list, false); if (b.far) b.far.visible = false; if (++n % 24 === 0) yield; }
    for (const [k, x, z, t] of C.shrines) { shrine(W, k, x, z, t, 1, W.low || W.lite).userData.near = W.low || W.lite ? 260 : 480; yield; }
    for (const q of this.groups.values()) { q.m = this.kit(q.L.flatMap((b) => b.list), true); yield; }
  }
  kit(list, plain) {
    if (!list.length) return null; const K = new Kit(list.length * 4), g = (this.g0 ||= new MB(64)).reset(); g.kit = K;
    for (const b of list) { const s = b.seed, r = hash(s, 3, 1), e = 0.12, brick = r > 0.78; g.mat(brick ? [0.30, 0.10, 0.06] : lin(b.col.map((v, i) => v * 0.6 + [0.60, 0.56, 0.50][i] * 0.4 - 0.05)), 0.9, 0, 0, 'plain').box(b.x0, 0, b.z0, b.x1, b.y1, b.z1, 63 - 4); g.mat(TIN[s % 7], 0.7, 0.1, 0, 'plain').box(b.x0 - e, b.y1 - 0.05, b.z0 - e, b.x1 + e, b.y1 + 0.03, b.z1 + e);
      if (hash(s, 5, 2) < 0.42) { const a = hash(s, 7, 3) * 0.4, x = b.x1 - b.x0; g.mat(FADED[(s >> 3) % 8], 0.6, 0, 0, 'plain').box(b.x0 + x * a, b.y1 + 0.03, b.z0 - 0.15, b.x1 + 0.15, b.y1 + 0.07, b.z1 - hash(s, 8, 1)); } else g.mat(TIN[(s >> 4) % 7], 0.7, 0.1, 0, 'plain').box(b.x0 + 0.3, b.y1 + 0.03, b.z0 + 0.3, (b.x0 + b.x1) / 2, b.y1 + 0.06, b.z1);
      if (plain) continue; if (hash(s, 9, 4) < 0.4) g.mat([0.02, 0.02, 0.022], 0.5, 0, 0, 'plain').box(b.x0 + 0.4, b.y1, b.z0 + 0.4, b.x0 + 1.35, b.y1 + 1.2, b.z0 + 1.35); g.mat([0.03, 0.028, 0.026], 0.8, 0, 0, 'plain').box(b.x0 - 0.03, 0.2, b.z0 + 0.8, b.x1 + 0.03, 2.15, Math.min(b.z1 - 0.3, b.z0 + 1.9)).box(b.x0 + 0.8, 0.2, b.z0 - 0.03, Math.min(b.x1 - 0.3, b.x0 + 1.9), 2.15, b.z1 + 0.03); if (b.y1 > 5) g.box(b.x0 - 0.03, 3.5, b.z0 + 1, b.x1 + 0.03, 4.5, Math.min(b.z1 - 0.4, b.z0 + 2)); }
    g.kit = null; const m = this.W.add(new T.Mesh(K.geo(), world), { cube: !plain, casc: plain ? 0 : 1 }); m.userData.kit = m.geometry.userData.kit; m.name = 'kit'; return m;
  }
  land(g) {
    const ribbon = (p, w0, w1, y, c, r = 0.9, every = 0, gap = 0) => { g.mat(c, r, 0, 0, 'plain'); for (let i = 1; i < p.length; i++) { const [a, b] = p[i - 1], [e, f] = p[i], l = Math.hypot(e - a, f - b), u = (e - a) / l, v = (f - b) / l, pad = every ? 0 : Math.abs(w1 - w0) * 0.25, q = (t, o) => [a + u * t - v * o, y, b + v * t + u * o]; for (let t = -pad; t < l + pad - 0.01; ) { const n = Math.min(l + pad, t + (every || 40)); g.quad(q(t, w1), q(n, w1), q(n, w0), q(t, w0)); t = n + gap; } } };
    LAND.rows.forEach((r, j) => { const z = LAND.z0 + j * ROW; for (const [a, b] of r) { const v = 0.86 + hash(j, 3, 3) * 0.2; g.mat(lin([0.47, 0.43, 0.37]).map((c) => c * v), 0.9, 0, 0, 'plain'); const n = Math.ceil((b - a) / 90); for (let i = 0; i < n; i++) { const x = a + ((b - a) * i) / n, X = a + ((b - a) * (i + 1)) / n; g.quad([x, 0.15, z + ROW], [X, 0.15, z + ROW], [X, 0.15, z], [x, 0.15, z]); } g.mat(lin([0.42, 0.41, 0.39]), 0.85, 0, 0, 'plain').box(a - 0.4, -8, z, b + 0.4, 0.14, z + ROW, 63 - 4 - 8); } });
    for (const r of ROADS) { ribbon(r.p, -r.w / 2, r.w / 2, 0.158, lin([0.50, 0.49, 0.47])); const k = r.w / 2 - (r.w > 15 ? 2.4 : 1); ribbon(r.p, -k, k, 0.166, [0.062, 0.062, 0.064]); if (r.w > 15) { ribbon(r.p, -0.35, 0.35, 0.172, lin([0.62, 0.58, 0.20]), 0.8); for (const s of [-1, 1]) ribbon(r.p, s * k * 0.5 - 0.07, s * k * 0.5 + 0.07, 0.172, lin([0.80, 0.80, 0.78]), 0.7, 3, 5); } }
    for (const l of RAILS) { ribbon(l, -6.5, 6.5, 0.17, lin([0.36, 0.33, 0.30])); for (const t of [-4.6, -2.95, 2.95, 4.6]) ribbon(l, t - 0.05, t + 0.05, 0.3, [0.25, 0.2, 0.17], 0.35); ribbon(l, -5, -2.5, 0.22, lin([0.45, 0.42, 0.39]), 0.9, 0.26, 0.5); ribbon(l, 2.5, 5, 0.22, lin([0.45, 0.42, 0.39]), 0.9, 0.26, 0.5);
      for (let i = 1; i < l.length; i++) { const [a, b] = l[i - 1], [e, f] = l[i], n = Math.hypot(e - a, f - b), u = (e - a) / n, v = (f - b) / n; g.mat([0.22, 0.23, 0.24], 0.5, 0.3, 0, 'plain'); for (let t = 12; t < n; t += 48) { const at = (o, y) => [a + u * t - v * o, y, b + v * t + u * o]; g.tube(at(-7.4, 0.15), at(-7.4, 7.2), 0.14, 0.11, 6, 0).tube(at(7.4, 0.15), at(7.4, 7.2), 0.14, 0.11, 6, 0).tube(at(-7.4, 6.6), at(7.4, 6.6), 0.09, 0.09, 5, 0); } for (const o of [-3.8, 3.8]) g.tube([a - v * o, 5.6, b + u * o], [e - v * o, 5.6, f + u * o], 0.02, 0.02, 3, 0); } }
  }
  // ---- what is near you gets everything quarter.js can do, a few milliseconds at a time; what you left behind goes again
  update(p, ms = 3) {
    const C = this.C, D = (b) => Math.hypot(Math.max(b.x0 - p.x, 0, p.x - b.x0 - S), Math.max(b.z0 - p.z, 0, p.z - b.z0 - S)); if (p.x > -330 + FAR - 100 && !this.close) return;
    this.close = false; for (const q of this.groups.values()) { const d = Math.hypot(Math.max(q.x0 - p.x, 0, p.x - q.x1), Math.max(q.z0 - p.z, 0, p.z - q.z1)), far = d > FAR; if (q.m) q.m.visible = far; if (!far) this.close = true; if (q.far && far) continue; q.far = far; for (const b of q.L) if (b.far) b.far.visible = !far && !b.full; }
    if (this.W.low) return; for (const b of this.near) if (D(b) > OUT) this.drop(b); if (!this.job) { let t = null, td = IN; for (const b of C.dh) { if (b.full || Math.abs(b.x0 + 41 - p.x) > 110 || Math.abs(b.z0 + 41 - p.z) > 110) continue; const d = D(b); if (d < td) { td = d; t = b; } } if (!t) return; this.job = { b: t, it: this.furnish(t) }; }
    const t0 = performance.now(); do { if (this.job.it.next().done) { this.job = null; break; } } while (performance.now() - t0 < ms);
  }
  *furnish(b) {
    const W = this.W, M = (this.pots ||= [new MB(32768), new MB(32768), new MB(16384)]), [big, g, d] = M.map((m) => m.reset()), K = new Kit(4096), old = W.goods; for (const m of M) m.kit = K; b.solids = []; b.goods = W.goods = { pot: [], tyre: [], drum: [], tank: [] }; b.meshes = [];
    const it = quarter(W, b, big, g, d); for (;;) { W.goods = b.goods; const r = it.next(); W.goods = old; if (r.done) break; yield; } for (const m of M) m.kit = null; const put = (geo, o) => { const m = W.add(new T.Mesh(geo, world), o); b.meshes.push(m); m.visible = false; return m; };
    { const m = put(K.geo(), { cube: true }); m.userData.kit = m.geometry.userData.kit; m.name = 'kit'; } yield; if (big.n) put(big.geo(), { cube: true }); yield; if (g.n) put(g.geo(), { clutter: true, casc: 1 }); yield; if (d.n) put(d.geo(), { casc: 1, trim: true }); yield; b.meshes.push(...b.stuff); for (const m of b.meshes) m.visible = true; b.full = true; this.near.add(b); if (b.far) b.far.visible = false;
  }
  drop(b) { const W = this.W; for (const m of b.meshes) { W.scene.remove(m); if (!m.userData.shared) m.geometry.dispose(); m.dispose?.(); const i = W.casters.indexOf(m); if (i >= 0) W.casters.splice(i, 1); } for (const s of b.solids) W.G.phys.take(s); b.meshes = b.solids = b.goods = b.stuff = null; b.full = false; this.near.delete(b); if (b.far) b.far.visible = true; }
}
