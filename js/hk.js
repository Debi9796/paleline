// Hong Kong: pencil towers of flats on the old low houses, washed-out paint, boards of neon out over the street, air conditioners under the windows, tin over the shops.
import { FH, STYLES } from './city.js';
import { doorBay, hasGlass } from './plan.js';
import { inFront } from './fixtures.js';
import { share } from './estates.js';
import { hash } from './util.js';
const lin = (c) => c.map((v) => Math.pow(v, 2.2)), N4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const RIB = [[.90, .89, .85], [.72, .48, .40], [.42, .56, .56], [.86, .80, .62], [.52, .60, .70], [.80, .56, .52]].map(lin);
const DARK = lin([0.16, 0.17, 0.18]), OLD = lin([0.76, 0.75, 0.70]), TIN = [[.24, .42, .36], [.62, .26, .20], [.30, .42, .54], [.70, .56, .30], [.52, .54, .54]].map(lin), TUBE = [[1, .08, .45], [.05, .85, 1], [1, .32, .04], [.45, .12, 1], [.08, 1, .55], [1, .06, .10]], LIGHT = [[1, 0.86, 0.62], [0.75, 1, 0.92], [1, 0.42, 0.5]];
// what hangs on them. g: things of one block
export function street(W, bl, big, g) {
  const ph = W.G.phys, lite = W.lite, k = share(bl), NEON = W.neon, solid = (b, kind) => ph.addBox({ x0: b[0], y0: b[1], z0: b[2], x1: b[3], y1: b[4], z1: b[5], k: kind });
  if (bl.site || bl.lz) return;
  for (const s of bl.secs) for (let sd = 0; sd < 4; sd++) {
    const [nx, nz] = N4[sd], ax = sd % 2, L = ax ? s.D : s.W, o = ax ? s.z0 : s.x0, face = sd === 0 ? s.z0 : sd === 1 ? s.x1 : sd === 2 ? s.z1 : s.x0, sg = nx + nz, w = s.bw[ax], nb = ax ? s.nbz : s.nbx, F = inFront(W, s, { ax, o, L, sd }), m = STYLES[s.style].m;
    const at = (u0, y0, v0, u1, y1, v1) => { const a = face + sg * v0, b = face + sg * v1, lo = Math.min(a, b), hi = Math.max(a, b); return ax ? [lo, y0, o + u0, hi, y1, o + u1] : [o + u0, y0, lo, o + u1, y1, hi]; }, B = (h, ...q) => { const b = at(...q); h.box(...b); return b; };
    const P = (u, y, v) => (ax ? [face + sg * v, y, o + u] : [o + u, y, face + sg * v]), flip = ax ? sg > 0 : sg < 0;
    const cool = (b, f) => { const y = s.y0 + f * FH, u = b * w + m + 0.1 + hash(s.seed, b, f) * 0.8; if (!hasGlass(s, b, f, sd) || !F.free(u, u + 0.8, y + 0.1, y + 0.66, 0.46, 0.8)) return; g.mat(OLD, 0.55, 0, 0, 'plain'); ph.jut(s, ...B(g, u, y + 0.08, 0.05, u + 0.78, y + 0.62, 0.42), 'ac'); g.mat(DARK, 0.7, 0, 0, 'vent'); B(g, u + 0.07, y + 0.15, 0.42, u + 0.71, y + 0.55, 0.43); };
    // neon round the roof and up one corner, thick enough to draw the tower against the night from across the city
    if (s.y1 - s.y0 > 7 && hash(s.seed, 7, 47) < 0.3 + k * 0.35) { const K = big.kit, v = s.hk ? 0.86 : 0.03, y = s.y1 + (s.hk ? 0.1 : -0.12), t = s.y1 > 40 ? 0.42 : 0.14; big.kit = null; big.mat(TUBE[Math.floor(hash(s.seed, 7, 43) * 6)], 0.4, 0, 2.4, 'glow'); B(big, -v, y, v, L + v, y + t, v + t); if (s.y1 > 40) B(big, -v, y - 2, v, L + v, y - 2 + t * 0.7, v + t * 0.7); if (hash(s.seed, 7, 49) < 0.55 && F.free(0, 0.4, s.y0 + 4.5, s.y1 - 1.6, v + t, 0.3)) B(big, -v, s.y0 + 4.5, v, -v + t, y, v + t); big.kit = K; }
    if (s.hk) { // ribs between the windows from bottom to top, and a crown: what makes these towers look like a stack of combs from far away
      big.mat(RIB[s.hk - 1], 0.6, 0, 0, 'plain'); for (let b = 0; b <= nb; b++) { const u = Math.min(L, Math.max(0, b * w)), h = b === 0 || b === nb ? 0.45 : b % 2 ? 0.62 : 0.34; if (F.near(u - h, u + h, 0.9)) continue; const e = b % 2 ? 0.85 : 0.5, top = s.y1 + (b % 2 ? 1.6 : 0.4); if (!F.free(u - h, u + h, s.y0 + 0.3, s.y1 - 1.5, e, 0.9)) continue; solid(B(big, Math.max(-0.02, u - h), s.y0, 0, Math.min(L + 0.02, u + h), top, e), 'solid'); }
      if (!lite) for (let f = 1; f < s.n - 1; f++) for (let b = 0; b < nb; b++) if (hash(s.seed + sd, f, b) < (f < 7 ? 0.5 : 0.16)) cool(b, f);
      continue;
    }
    if (s.y0 > 0) continue; const door = doorBay(s, sd), front = sd === 0 ? s.z0 - bl.oz < 4 : sd === 1 ? bl.ox + 64 - s.x1 < 4 : sd === 2 ? bl.oz + 64 - s.z1 < 4 : s.x0 - bl.ox < 4;
    if (!lite && s.style === 2) for (let f = 1; f < s.n; f++) for (let b = 0; b < nb; b++) if (hash(s.seed + sd, f, b) < 0.45 * k) cool(b, f);
    if (!front) continue;
    // tubes of neon: along the edge over the shops, up the corners, and round the roof, where they show from far away
    { const c = TUBE[Math.floor(hash(s.seed, sd, 41) * 6)], q = 0.35 + k * 0.6; if (hash(s.seed, sd, 45) < q) { g.mat(c, 0.4, 0, 2.4, 'glow'); for (let b = 0; b < nb; b++) if (F.free(b * w + 0.1, (b + 1) * w - 0.1, 4.12, 4.2, 0.1, 0.5)) B(g, b * w + 0.06, 4.12, 0.03, (b + 1) * w - 0.06, 4.24, 0.13); }
    }
    // tin over the shops, with a tube of light under it
    for (let b = 0; b < nb; b++) { const r = hash(s.seed + 23, sd, b), u0 = b * w + 0.12, u1 = u0 + w - 0.24; if (r > k * 0.8 || b === door || !F.free(u0, u1, 3.3, 3.9, 1.6, 0.9)) continue; const v = 1.25 + r * 0.5; big.mat(TIN[Math.floor(r * 90) % 5], 0.7, 0.1, 0, 'plain'); solid(B(big, u0, 3.72, 0, u1, 3.84, v), 'slab'); B(big, u0, 3.4, v - 0.05, u1, 3.84, v); g.mat(LIGHT[Math.floor(r * 70) % 7 === 0 ? 2 : Math.floor(r * 30) % 2], 0.4, 0, 2.2, 'glow'); B(g, u0 + 0.5, 3.62, v * 0.55, u1 - 0.5, 3.66, v * 0.55 + 0.05); }
    // the boards: narrow ones near the wall, now and then one that reaches out over the road
    let last = -9; for (let b = 0; b <= nb; b++) { const r = hash(s.seed + 31, sd, b), r2 = hash(s.seed + 37, b, sd), u = Math.min(L - 0.5, Math.max(0.5, b * w)); if (r > k * 0.86 || u - last < 3) continue;
      const large = r2 > 0.5 && s.y1 > 17, q = NEON[Math.floor(r * 977) % NEON.length], h = Math.min(large ? 9 + r2 * 5 : 4.4 + r2 * 3, s.y1 - 7.2), wd = h * q[4], v0 = large ? 1.1 + r * 1.6 : 0.4, y0 = 5 + Math.floor(r2 * 60) % 4 * 0.9; if (h < 2.4 || y0 + h > s.y1 - 1.5 || !F.free(u - 0.2, u + 0.2, y0 - 0.2, y0 + h + 0.2, v0 + wd + 0.2, 1.2)) continue; last = u;
      g.mat(DARK, 0.5, 0.2, 0, 'plain'); solid(B(g, u - 0.09, y0 - 0.08, v0 - 0.08, u + 0.09, y0 + h + 0.08, v0 + wd + 0.08), 'sign'); for (const y of [y0 + 0.4, y0 + h - 0.45]) B(g, u - 0.035, y, 0, u + 0.035, y + 0.07, v0);
      g.mat([0.02, 0.02, 0.02], 0.35, 0, 4.8, 'sign'); for (const e of [-1, 1]) { const a = P(u + e * 0.1, y0, v0), c = P(u + e * 0.1, y0, v0 + wd), up = (p) => [p[0], y0 + h, p[2]], left = (e > 0) !== flip; left ? g.quad(c, a, up(a), up(c), q) : g.quad(a, c, up(c), up(a), q); } }
    
  }
}
// The hills behind the harbour, green and hazy, on the two sides away from the walled city
export function hills(g) {
  const n = 96, m = 7, a0 = 1.9, a1 = 5.6; const top = (i) => { const t = i / n, e = Math.min(1, t * 7, (1 - t) * 7); return e * (150 + 95 * Math.sin(t * 9.1 + 0.6) + 60 * Math.sin(t * 23 + 2) + 26 * Math.sin(t * 61) + 210 * Math.exp(-(((t - 0.42) / 0.09) ** 2))); };
  const back = (a) => { const s = (x) => x * x * (3 - 2 * x), c = (v) => s(Math.max(0, Math.min(1, v))); return 1 + 2.6 * c((a - 1.95) / 0.3) * c((4.35 - a) / 0.35); }; // behind Dharavi, which reaches far to the west
  const p = (i, j) => { const a = a0 + ((a1 - a0) * i) / n, t = j / m, b = back(a), r = b * 720 + b ** 0.3 * t * 520 + 22 * Math.sin(i * 1.7 + j * 2.3), h = Math.max(6, top(i) * 0.72) * b ** 0.6; return [Math.cos(a) * r, -6 + h * Math.pow(t, 0.8) * (1 + 0.10 * Math.sin(i * 2.1 + j * 1.3)), Math.sin(a) * r]; };
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { g.mat(lin([0.22 + j * 0.018, 0.31 + j * 0.012, 0.25 + j * 0.014]), 0.9, 0, 0, 'plain'); g.quad(p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j)); g.quad(p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), p(i, j)); }
  // flats at the foot of them, along the water
  for (let k = 0; k < 90; k++) { const a = a0 + 0.35 + (a1 - a0 - 0.7) * hash(k, 3, 9), r = 742 * back(a) + 60 * hash(k, 5, 2), x = Math.cos(a) * r, z = Math.sin(a) * r, w = 7 + 5 * hash(k, 1, 1), q = 7 + 5 * hash(k, 2, 7), h = 45 + 95 * hash(k, 8, 4); g.mat(RIB[k % 6].map((v) => 0.5 * v + 0.3), 0.7, 0, 0, 'skyline', (k * 7) % 256).box(x - w, -6, z - q, x + w, h, z + q, 63 - 4); }
}
