// Textures made in code: noise, city signs, and the volume that knows how much sky each spot can see.
import * as T from './lib/three.module.min.js';
import { rng, hash } from './util.js';
import { FH, N, EDGE, ROAD, lineAt } from './city.js';
import { WALL } from './walled.js';
import { BUSTEE } from './bustee.js';
// the picture is on the graphics card, so the copy in the page can go
export const letGo = (t) => { t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; return t; };
export function noiseTex() { const S = 256, D = new Uint8Array(S * S * 4); const R = rng(5); const lat = (f, seed) => { const a = new Float32Array(f * f); const r = rng(seed); for (let i = 0; i < f * f; i++) a[i] = r(); return (x, y) => { const X = x * f, Y = y * f, i = Math.floor(X), j = Math.floor(Y); let u = X - i, v = Y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const g = (p, q) => a[((q + f) % f) * f + ((p + f) % f)]; return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; }; }; const mk = (fs, ws, sd) => { const l = fs.map((f, i) => lat(f, sd + i)); const o = new Float32Array(S * S); let mn = 9, mx = -9; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let v = 0; for (let k = 0; k < l.length; k++) v += l[k](x / S, y / S) * ws[k]; o[y * S + x] = v; mn = Math.min(mn, v); mx = Math.max(mx, v); } for (let i = 0; i < o.length; i++) o[i] = (o[i] - mn) / (mx - mn); return o; }; const a = mk([4, 8, 16, 32, 64, 128], [1, 0.6, 0.4, 0.25, 0.14, 0.08], 10), b = mk([6, 12, 24, 48, 96], [1, 0.65, 0.42, 0.3, 0.2], 30), c = mk([32, 64, 128], [0.6, 0.8, 1], 50); for (let i = 0; i < S * S; i++) { D[i * 4] = a[i] * 255; D[i * 4 + 1] = b[i] * 255; D[i * 4 + 2] = c[i] * 255; D[i * 4 + 3] = R() * 255; } const t = new T.DataTexture(D, S, S, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return letGo(t); }
// each sign has a rectangle in the atlas: [u0, v0, u1, v1, width / height]
export const SIGNS = [
  ['CONCORD', 'sees you through', 0], ['CALM IS A CIVIC DUTY', 'Concord Ministry of Conduct', 1], ['STAY BELOW LEVEL 2', 'Rooftops are closed to the public', 2], ['EVERY WINDOW IS A WITNESS', 'Report. Relax. Repeat.', 1], ['WALK. DO NOT RUN.', 'Average pace today: 4.1 km/h', 0], ['MERIDIAN GLASS', 'clarity, enforced', 3], ['THE SKY IS UNDER MAINTENANCE', 'Thank you for not looking up', 1], ['ORDERLY HOMES', 'from level 9 and above', 3], ['YOUR HEART RATE IS PUBLIC', 'and we love how steady it is', 0], ['QUIET HOURS 00:00 TO 24:00', '', 2], ['PALE FOODS', 'Nothing to taste. Nothing to fear.', 3], ['LINE 4 SUSPENDED', 'Citizens are advised to be patient', 2]];
const NEON = [['茶餐廳', '#ff4a5e'], ['牙科', '#5ff0d0'], ['藥房', '#7dff8a'], ['麻雀', '#ffb23e'], ['冰室', '#5cc8ff'], ['當舖', '#ff3b3b'], ['理髮', '#ff7ad9'], ['魚蛋粉', '#ffd34a'], ['五金', '#9ad7ff'], ['涼茶', '#8dff9e'], ['龍城大廈', '#ff5a36'], ['麵家', '#ffe08a'], ['NOODLES', '#ff6a3a'], ['DENTIST', '#7ce8ff'], ['HOTEL', '#ff5fa8'], ['24 HRS', '#ffd34a']];
// size 1 is the full picture, 0.5 half as wide and high
export function signTex(size = 1) { const W = 2048, H = 1536, w2 = W * size, h2 = H * size, c = document.createElement('canvas'); c.width = w2; c.height = h2; const g = c.getContext('2d'), rects = []; if (size !== 1) g.scale(size, size); const F = '"Barlow Condensed","Arial Narrow","Helvetica Neue",Arial,sans-serif'; SIGNS.forEach(([a, b, k], i) => { const x = (i % 3) * 682, y = Math.floor(i / 3) * 256, w = 682, h = 256; const bg = ['#0f1a24', '#e9edf0', '#f08a00', '#23475c'][k], fg = ['#e6eef4', '#17222c', '#14110c', '#eaf4f8'][k], ac = ['#f59a1c', '#c23a1c', '#14110c', '#8fd3ea'][k]; g.fillStyle = bg; g.fillRect(x, y, w, h); g.fillStyle = ac; g.fillRect(x + 26, y + 34, 10, 128); let s = 98; g.font = `700 ${s}px ${F}`; while (g.measureText(a).width > w - 96 && s > 30) { s -= 2; g.font = `700 ${s}px ${F}`; } g.fillStyle = fg; g.textBaseline = 'middle'; g.fillText(a, x + 58, y + 100); g.font = `500 34px ${F}`; g.globalAlpha = 0.8; g.fillText(b, x + 58, y + 176); g.globalAlpha = 1; g.strokeStyle = fg; g.lineWidth = 3; g.beginPath(); g.arc(x + w - 52, y + h - 44, 17, 0, 7); g.stroke(); g.beginPath(); g.moveTo(x + w - 69, y + h - 44); g.lineTo(x + w - 35, y + h - 44); g.stroke(); rects.push([(x + 2) / W, 1 - (y + h - 2) / H, (x + w - 2) / W, 1 - (y + 2) / H, w / h]); });
  // neon for the walled city: tall boards below the others
  const neon = NEON.map(([t, c], i) => { const w = 128, h = 512, x = i * w, y = 1024, n = [...t]; g.fillStyle = '#0a0b0d'; g.fillRect(x, y, w, h); g.strokeStyle = c; g.lineWidth = 5; g.strokeRect(x + 9, y + 9, w - 18, h - 18); g.textAlign = 'center'; g.textBaseline = 'middle'; const s = Math.min(92, (h - 50) / n.length); g.font = `700 ${s}px "Microsoft YaHei","PingFang HK","Noto Sans CJK TC","Noto Sans HK",${F}`; n.forEach((q, k) => { const cy = y + h / 2 + (k - (n.length - 1) / 2) * Math.min(150, (h - 40) / n.length); g.fillStyle = c; g.shadowColor = c; g.shadowBlur = 14; g.fillText(q, x + w / 2, cy); g.shadowBlur = 0; }); return [(x + 1) / W, 1 - (y + h - 1) / H, (x + w - 1) / W, 1 - (y + 1) / H, w / h]; });
  const d = g.getImageData(0, 0, w2, h2).data, o = new Uint8Array(w2 * h2 * 4), curve = Uint8Array.from({ length: 256 }, (_, v) => Math.pow(v / 255, 2.2) * 255); for (let y = 0, i = 0; y < h2; y++) for (let x = 0, k = (h2 - 1 - y) * w2 * 4; x < w2; x++, i += 4, k += 4) { o[i] = curve[d[k]]; o[i + 1] = curve[d[k + 1]]; o[i + 2] = curve[d[k + 2]]; o[i + 3] = d[k + 3]; } c.width = c.height = 1; const t = new T.DataTexture(o, w2, h2, T.RGBAFormat); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = size < 1 ? 2 : 8; t.needsUpdate = true; return { t: letGo(t), rects, neon }; }
// A block of soft 3D noise that repeats on every side: the fog and the veils of rain are cut out of it
export function mistTex(S = 48) {
  const R = rng(91), N = S * S * S, o = new Float32Array(N);
  for (const [f, k] of [[3, 0.42], [6, 0.32], [12, 0.18], [24, 0.08]]) {
    const a = new Float32Array(f * f * f); for (let i = 0; i < a.length; i++) a[i] = R(); const I = new Int32Array(S), J = new Int32Array(S), W = new Float32Array(S); for (let i = 0; i < S; i++) { const q = (i / S) * f, n = Math.floor(q), t = q - n; I[i] = n; J[i] = (n + 1) % f; W[i] = t * t * (3 - 2 * t); }
    for (let z = 0, n = 0; z < S; z++) for (let y = 0; y < S; y++) { const v = W[y], w = W[z], p = (I[z] * f + I[y]) * f, q = (I[z] * f + J[y]) * f, r = (J[z] * f + I[y]) * f, s = (J[z] * f + J[y]) * f, A = (1 - v) * (1 - w), B = v * (1 - w), C = (1 - v) * w, D = v * w; for (let x = 0; x < S; x++, n++) { const u = W[x], i = I[x], j = J[x]; o[n] += k * ((a[p + i] * A + a[q + i] * B + a[r + i] * C + a[s + i] * D) * (1 - u) + (a[p + j] * A + a[q + j] * B + a[r + j] * C + a[s + j] * D) * u); } }
  }
  let mn = 9, mx = -9; for (const v of o) { if (v < mn) mn = v; if (v > mx) mx = v; } const D = new Uint8Array(N); for (let i = 0; i < N; i++) D[i] = ((o[i] - mn) / (mx - mn)) * 255;
  const t = new T.Data3DTexture(D, S, S, S); t.format = T.RedFormat; t.type = T.UnsignedByteType; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.generateMipmaps = false; t.unpackAlignment = 1; t.needsUpdate = true; return letGo(t);
}
// Fine surface detail for strong graphics cards: red and green tilt the surface, blue is height with pores and scratches, alpha is slow grime
export function detailTex() {
  const S = 512, N = S * S, R = rng(77), h = new Float32Array(N), slow = new Float32Array(N), D = new Uint8Array(N * 4);
  const add = (o, f, k) => { const a = new Float32Array(f * f); for (let i = 0; i < f * f; i++) a[i] = R(); const c = S / f; for (let y = 0; y < S; y++) { const j = Math.floor(y / c), v = y / c - j, w = v * v * (3 - 2 * v), r0 = j * f, r1 = ((j + 1) % f) * f; for (let x = 0; x < S; x++) { const i = Math.floor(x / c), u = x / c - i, q = u * u * (3 - 2 * u), i1 = (i + 1) % f; o[y * S + x] += k * ((a[r0 + i] * (1 - q) + a[r0 + i1] * q) * (1 - w) + (a[r1 + i] * (1 - q) + a[r1 + i1] * q) * w); } } };
  add(h, 16, 0.10); add(h, 64, 0.16); add(h, 128, 0.24); add(h, 256, 0.30); add(slow, 4, 0.5); add(slow, 12, 0.3); add(slow, 40, 0.2);
  for (let i = 0; i < 1100; i++) { const x = R() * S, y = R() * S, r = 1 + R() * R() * 3.2, d = 0.15 + R() * 0.35; for (let v = -5; v <= 5; v++) for (let u = -5; u <= 5; u++) { const q = Math.hypot(u, v) / r; if (q < 1) h[((Math.floor(y + v) + S) % S) * S + ((Math.floor(x + u) + S) % S)] -= d * (1 - q * q); } }
  for (let i = 0; i < 70; i++) { let x = R() * S, y = R() * S; const a = R() * 6.28, l = 20 + R() * 130, d = 0.06 + R() * 0.12; for (let t = 0; t < l; t++) { x += Math.cos(a); y += Math.sin(a); h[((Math.floor(y) % S + S) % S) * S + ((Math.floor(x) % S + S) % S)] -= d; } }
  const b = (v) => Math.max(0, Math.min(255, v * 255)); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, gx = h[y * S + ((x + 1) % S)] - h[y * S + ((x + S - 1) % S)], gy = h[((y + 1) % S) * S + x] - h[((y + S - 1) % S) * S + x]; D[i * 4] = b(0.5 - gx * 1.1); D[i * 4 + 1] = b(0.5 - gy * 1.1); D[i * 4 + 2] = b(h[i] * 1.25); D[i * 4 + 3] = b(slow[i]); }
  const t = new T.DataTexture(D, S, S, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 16; t.needsUpdate = true; return letGo(t);
}
// The height of the highest roof, slab, bridge or street at every spot, seen from above. Rain, splashes and wet ground read it
const COVER = new Set(['slab', 'bridge', 'container', 'tank', 'ac', 'kiosk', 'weight', 'jib', 'skylight', 'duct', 'crate', 'planter', 'step', 'pad', 'solid', 'house']);
export function rainMap(city, half, S) {
  // the walled city lies east of the square and the low quarter west of it, so the map reaches further that way
  half = Math.max(half, 6 - BUSTEE.x0); const size = half + WALL.x1 + 6, oz = -size / 2, H = new Float32Array(S * S).fill(-3), k = S / size, put = (x0, z0, x1, z1, y) => { const a = Math.max(0, Math.ceil((x0 + half) * k - 0.5)), b = Math.min(S, Math.ceil((x1 + half) * k - 0.5)), c = Math.max(0, Math.ceil((z0 - oz) * k - 0.5)), d = Math.min(S, Math.ceil((z1 - oz) * k - 0.5)); for (let j = c; j < d; j++) for (let i = a, o = j * S + a; i < b; i++, o++) if (H[o] < y) H[o] = y; };
  put(-EDGE, -EDGE, EDGE, EDGE, 0); for (const w of [WALL, BUSTEE]) put(w.x0, -w.z, w.x1, w.z, 0.15); for (let j = -1; j <= N; j++) for (let i = -1; i <= N; i++) put(i < 0 ? -EDGE : lineAt(i) + ROAD / 2, j < 0 ? -EDGE : lineAt(j) + ROAD / 2, i === N ? EDGE : lineAt(i + 1) - ROAD / 2, j === N ? EDGE : lineAt(j + 1) - ROAD / 2, 0.15);
  for (const s of city.secs) { put(s.x0, s.z0, s.x1, s.z1, s.y1); const c = s.core; if (c?.roof) put(c.x0 - 0.2, c.z0 - 0.5, c.x0 + 3.6, c.z1 + 0.2, s.y1 + 2.8); }
  for (const b of city.boxes) if (COVER.has(b.k)) put(b.x0, b.z0, b.x1, b.z1, b.y1);
  const D = new Uint16Array(S * S), seen = new Map(); for (let i = 0; i < D.length; i++) { const v = H[i]; let q = seen.get(v); if (q === undefined) seen.set(v, (q = T.DataUtils.toHalfFloat(v))); D[i] = q; }
  const t = new T.DataTexture(D, S, S, T.RedFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.NearestFilter; t.generateMipmaps = false; t.unpackAlignment = 2; t.needsUpdate = true;
  return { t: letGo(t), S, size, x: -half, z: oz, at: (x, z) => { const i = Math.floor((x + half) * k), j = Math.floor((z - oz) * k); return i < 0 || j < 0 || i >= S || j >= S ? -3 : H[j * S + i]; } };
}
// how open to the sky every spot of the city is, and from which side the light comes
// A generator: it hands back control after each direction, because the whole thing takes seconds on a slow machine
export function* skyVolume(city, half, cx = 4, cy = 5) {
  const X = Math.ceil((half + WALL.x1 + 6) / cx), Y = Math.ceil(230 / cy), Z = Math.ceil((half * 2) / cx), occ = new Uint8Array(X * Y * Z), ox = -half, oz = -half;
  for (const a of city.secs) { const i0 = Math.max(0, Math.round((a.x0 - ox) / cx)), i1 = Math.min(X, Math.round((a.x1 - ox) / cx)), k0 = Math.max(0, Math.round((a.z0 - oz) / cx)), k1 = Math.min(Z, Math.round((a.z1 - oz) / cx)), j0 = Math.max(0, Math.round(a.y0 / cy)), j1 = Math.min(Y, Math.round(a.y1 / cy)); for (let k = k0; k < k1; k++) for (let j = j0; j < j1; j++) occ.fill(1, (k * Y + j) * X + i0, Math.max((k * Y + j) * X + i0, (k * Y + j) * X + i1)); }
  const N = X * Y * Z, A = new Float32Array(N * 4), V = new Float32Array(N), dirs = [[0, 1, 0]]; for (const [el, n, o] of [[0.95, 6, 0], [0.5, 8, 0.4], [0.16, 8, 0.1]]) for (let i = 0; i < n; i++) { const a = ((i + o) / n) * Math.PI * 2; dirs.push([Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)]); } let sy = 0; for (const d of dirs) sy += d[1]; const W = 1 / dirs.length;
  const at = (i, j, k) => (j >= Y || i < 0 || k < 0 || i >= X || k >= Z ? 1 : V[(k * Y + (j < 0 ? 0 : j)) * X + i]), st = [1, X, X * Y], dim = [X, Y, Z];
  for (const d of dirs) {
    // walk through the volume slice by slice against the light; each cell looks at the four cells its light came through
    const g = [d[0] / cx, d[1] / cy, d[2] / cx], ab = g.map(Math.abs), m = ab[1] >= ab[0] && ab[1] >= ab[2] ? 1 : ab[0] >= ab[2] ? 0 : 2, s = 1 / ab[m], up = g[m] > 0, n = dim[m], [a, b] = m === 1 ? [0, 2] : m === 0 ? [1, 2] : [0, 1], sa = g[a] * s, sb = g[b] * s, fa = Math.floor(sa), fb = Math.floor(sb), ua = sa - fa, ub = sb - fb, sm = st[m], ta = st[a], tb = st[b], da = dim[a], db = dim[b], x = [0, 0, 0], step = up ? 1 : -1;
    const f = (p, u, v) => { x[m] = p; x[a] = u; x[b] = v; return at(x[0], x[1], x[2]); };
    for (let q = 0; q < n; q++) { const p = up ? n - 1 - q : q, pm = p + step, edge = pm < 0 || pm >= n;
      for (let v = 0; v < db; v++) { const v0 = v + fb, row = p * sm + v * tb, vin = v0 >= 0 && v0 + 1 < db; let o = pm * sm + fa * ta + v0 * tb;
        for (let u = 0, idx = row; u < da; u++, idx += ta, o += ta) { if (occ[idx]) { V[idx] = 0; continue; } const u0 = u + fa; V[idx] = edge ? 1 : vin && u0 >= 0 && u0 + 1 < da ? (V[o] * (1 - ua) + V[o + ta] * ua) * (1 - ub) + (V[o + tb] * (1 - ua) + V[o + ta + tb] * ua) * ub : (f(pm, u0, v0) * (1 - ua) + f(pm, u0 + 1, v0) * ua) * (1 - ub) + (f(pm, u0, v0 + 1) * (1 - ua) + f(pm, u0 + 1, v0 + 1) * ua) * ub; } } }
    for (let i = 0, o = 0; i < N; i++, o += 4) { const r = V[i] * W; if (r) { A[o] += r * d[0]; A[o + 1] += r * d[1]; A[o + 2] += r * d[2]; A[o + 3] += r; } } yield;
  }
  // solid cells borrow from their open neighbours so surfaces do not pick up black
  const D = new Uint8Array(N * 4), ky = 0.5 / (sy * W); for (let k = 0; k < Z; k++) { if (k % 40 === 39) yield; for (let j = 0; j < Y; j++) for (let i = 0; i < X; i++) { const n = (k * Y + j) * X + i; let r = A[n * 4], g = A[n * 4 + 1], b = A[n * 4 + 2], a = A[n * 4 + 3]; if (occ[n]) { let w = 0; r = g = b = a = 0; for (const [di, dj, dk] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]]) { const x = i + di, y = j + dj, z = k + dk; if (x < 0 || z < 0 || x >= X || z >= Z || y >= Y) continue; const m = (z * Y + y) * X + x; if (occ[m]) continue; r += A[m * 4]; g += A[m * 4 + 1]; b += A[m * 4 + 2]; a += A[m * 4 + 3]; w++; } if (w) { r /= w; g /= w; b /= w; a /= w; } } D[n * 4] = Math.max(0, Math.min(255, (r * ky * 0.5 + 0.5) * 255)); D[n * 4 + 1] = Math.max(0, Math.min(255, (g * ky * 0.5 + 0.5) * 255)); D[n * 4 + 2] = Math.max(0, Math.min(255, (b * ky * 0.5 + 0.5) * 255)); D[n * 4 + 3] = Math.min(255, a * 255); } }
  const t = new T.Data3DTexture(D, X, Y, Z); t.format = T.RGBAFormat; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; void FH; void hash; return { t: letGo(t), o: [ox, 0, oz], s: [X * cx, Y * cy, Z * cx] }; }
// ---- surface maps. Twelve materials and one sheet of street wear, each a square that repeats, worked out by the graphics card at the start.
// The noise library: everything repeats after per steps, and whole-number hashing gives the same picture on every card
// uOne is always 1, but the compiler cannot know: loops stay loops. Written out, these sheets alone were 150 thousand steps of shader for a browser on Windows
export const NOISE_LIB = `uniform int uOne;uvec3 pcg(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 hs(ivec2 c,ivec2 per,int seed){c=((c%per)+per)%per;return vec3(pcg(uvec3(uint(c.x),uint(c.y),uint(seed)))>>8u)/16777215.;}
// soft noise, 0 to 1
float vn(vec2 p,ivec2 per,int sd){ivec2 i=ivec2(floor(p));vec2 f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);float s=0.;for(int k=0;k<4*uOne;k++){ivec2 o=ivec2(k&1,k>>1);vec2 w=mix(1.-f,f,vec2(o));s+=w.x*w.y*hs(i+o,per,sd).x;}return s;}
// slope noise, about -1 to 1: rounder than vn, no blocks
float gr(ivec2 i,vec2 f,ivec2 per,int sd){float a=hs(i,per,sd).x*6.2831853;return dot(vec2(cos(a),sin(a)),f);}
float gn(vec2 p,ivec2 per,int sd){ivec2 i=ivec2(floor(p));vec2 f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);float s=0.;for(int k=0;k<4*uOne;k++){ivec2 o=ivec2(k&1,k>>1);vec2 w=mix(1.-u,u,vec2(o));s+=w.x*w.y*gr(i+o,f-vec2(o),per,sd);}return 1.5*s;}
// several sizes on top of each other: u runs 0 to 1 over the whole square, f is the first size
float fbm(vec2 u,int f,int n,int sd){float s=0.,a=.5;for(int i=0;i<n*uOne;i++){s+=a*gn(u*float(f),ivec2(f),sd+i);f*=2;a*=.5;}return s;}
// sharp crests
float ridged(vec2 u,int f,int n,int sd){float s=0.,a=.5;for(int i=0;i<n*uOne;i++){float r=1.-abs(gn(u*float(f),ivec2(f),sd+i));s+=a*r*r;f*=2;a*=.5;}return s;}
vec2 warp(vec2 u,int f,int sd,float k){return u+k*vec2(fbm(u,f,2,sd),fbm(u,f,2,sd+9));}
// cells: distance to the nearest point, to the edge between two cells, and a number for the cell
vec4 cell(vec2 u,int f,int sd,float jit){vec2 p=u*float(f);ivec2 i=ivec2(floor(p));vec2 q=fract(p),mr=vec2(0.);ivec2 mg=ivec2(0);float md=9.;vec3 id=vec3(0.);for(int k=0;k<9*uOne;k++){ivec2 g=ivec2(k%3,k/3)-1;vec3 h=hs(i+g,ivec2(f),sd);vec2 r=vec2(g)+.5+(h.xy-.5)*jit-q;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;id=h;}}
 float e=9.;for(int k=0;k<25*uOne;k++){ivec2 g=mg+ivec2(k%5,k/5)-2;if(g==mg)continue;vec3 h=hs(i+g,ivec2(f),sd);vec2 r=vec2(g)+.5+(h.xy-.5)*jit-q;e=min(e,dot(.5*(mr+r),normalize(r-mr)));}return vec4(sqrt(md),e,id.z,fract(id.x*7.13+id.y*3.7));}
// bowls of many sizes, dep is how many of the cells hold one. Returns depth 0 to 1
float pores(vec2 u,int f,int sd,float dep,float r0,float r1){vec2 p=u*float(f);ivec2 i=ivec2(floor(p));vec2 q=fract(p);float o=0.;for(int n=0;n<9*uOne;n++){ivec2 g=ivec2(n%3,n/3)-1;vec3 h=hs(i+g,ivec2(f),sd),k=hs(i+g,ivec2(f),sd+77);if(k.x>dep)continue;float r=mix(r0,r1,k.y*k.y*k.y);float d=length(vec2(g)+.2+h.xy*.6-q)/r;o=max(o,(1.-smoothstep(.45,1.,d))*mix(.5,1.,k.z));}return o;}
// straight fine scratches: a few per cell, any direction
float scratch(vec2 u,int f,int sd,float w,float dep){vec2 p=u*float(f);ivec2 i=ivec2(floor(p));vec2 q=fract(p);float o=0.;for(int n=0;n<9*uOne;n++){ivec2 g=ivec2(n%3,n/3)-1;vec3 h=hs(i+g,ivec2(f),sd),k=hs(i+g,ivec2(f),sd+41);if(k.x>dep)continue;vec2 r=q-vec2(g)-h.xy;float a=h.z*6.2831853,l=mix(.25,.9,k.y);vec2 d=vec2(cos(a),sin(a));float t=dot(r,d),s=dot(r,vec2(-d.y,d.x))+t*t*(k.z-.5)*.5;o=max(o,smoothstep(l,l*.3,abs(t))*smoothstep(w,w*.35,abs(s))*mix(.35,1.,k.z));}return o;}
`;
// Each gives height in millimetres, roughness to add, and a third number for the height channel (below -9: use the height itself)
const SURF_FN = `
// 0 cast concrete: four boards per repeat, faint seams with a lip, pores where air was caught, cloudy stains
vec3 mConcrete(vec2 u){float b=u.y*4.,id=floor(b),f=fract(b),d=min(f,1.-f)*600.;vec3 h=hs(ivec2(0,int(id)),ivec2(1,4),3);float seam=exp(-d*d/20.);float pr=pores(warp(u,8,60,.004),46,11,.26,.03,.115)+.7*pores(u,120,12,.24,.06,.24);vec2 w=warp(u,3,20,.09);float cl=fbm(w,3,5,21),wood=gn(vec2(u.x*10.+cl,u.y*150.),ivec2(10,150),31);
 float H=(h.x-.5)*.28+(f-.5)*(h.y-.5)*.9+seam*.24+fbm(u,24,4,40)*.55+gn(u*330.,ivec2(330),44)*.10+wood*.05-pr*.75;return vec3(H,cl*.42+pr*.20+gn(u*64.,ivec2(64),45)*.03+(h.z-.5)*.07-seam*.04,-99.);}
// 1 plaster: flat strokes of the trowel, fine sand
vec3 mPlaster(vec2 u){vec2 w=warp(u,4,50,.05);float t=fbm(w,5,4,51),st=ridged(warp(u,3,55,.10),6,2,56);float sand=gn(u*220.,ivec2(220),57)*.5+gn(u*410.,ivec2(410),58)*.5;float pr=pores(u,60,59,.10,.06,.20);return vec3(t*.38+st*.16+sand*.11-pr*.4,t*.22+(st-.5)*.10+pr*.12+sand*.02,-99.);}
// 2 facade panel: almost smooth, slow waves, faint orange peel, the thinnest veil of dust that ran down in rain
vec3 mPanel(vec2 u){float op=gn(u*130.,ivec2(130),70)*.6+gn(u*260.,ivec2(260),71)*.35,wv=fbm(u,3,2,72);float run=vn(vec2(u.x*46.,u.y*2.),ivec2(46,2),73)*.6+vn(vec2(u.x*110.,u.y*3.),ivec2(110,3),74)*.4,cl=fbm(warp(u,3,75,.08),4,4,76);return vec3(op*.030+wv*.22,(run-.5)*.16+cl*.26+op*.02,-99.);}
// 3 asphalt: single stones of three sizes with worn tops, standing in rough bitumen
float stone(vec2 u,int f,int sd,float few,out float id){vec4 a=cell(u,f,sd,.85);id=a.w;float d=a.x/mix(.34,.56,fract(a.w*5.3))+gn(u*float(f)*2.,ivec2(f*2),sd+5)*.16;return smoothstep(1.,.66,d)*smoothstep(.0,.10,a.y)*step(few,a.z);}
vec3 mAsphalt(vec2 u){float i,j,k;float a=stone(u,78,91,.42,i),b=stone(u+.37,126,92,.30,j),c=stone(u+.71,230,93,.25,k),low=fbm(u,5,4,94);
 float ha=a*mix(.72,1.,i),hb=b*mix(.45,.78,j),hc=c*mix(.15,.42,k);float st=max(ha,max(hb,hc)),who=ha>=max(hb,hc)?i:hb>=hc?j:k;
 float H=st*1.7+low*.8+gn(u*300.,ivec2(300),95)*.16*(1.-st)+gn(u*470.,ivec2(470),96)*.07;float worn=smoothstep(.62,.80,st);return vec3(H,.10-.24*worn*(.35+.65*who)+low*.22,clamp(.22+smoothstep(.15,.5,st)*(.18+.55*who)+low*.12,0.,1.));}
// 4 paving: fine cut granite, crystals of three kinds, saw lines, a few small pits
vec3 mPaving(vec2 u){vec2 w=warp(u,60,110,.0020);vec4 a=cell(w,92,111,.95),b=cell(w+.31,170,112,.95);float low=fbm(u,4,4,113),saw=gn(vec2(u.x*5.,u.y*150.),ivec2(5,150),114);float pit=pores(u,40,115,.16,.05,.16);float k=mix(a.w,b.w,.45);
 float H=(k-.5)*.55*smoothstep(0.,.2,a.y)+saw*.05+low*.30+gn(u*380.,ivec2(380),116)*.05-pit*.75;return vec3(H,(step(.80,a.z)*-.20+step(a.z,.16)*.09)*smoothstep(0.,.12,a.y)+low*.30+pit*.18,clamp(.5+(k-.5)*.9-pit*.4,0.,1.));}
// 5 brushed metal: long hairlines along the first direction, some deeper, slow change of polish
vec3 mBrushed(vec2 u){vec2 w=vec2(u.x,u.y+.004*gn(u*vec2(3.,5.),ivec2(3,5),130));float a=gn(vec2(w.x*3.,w.y*170.),ivec2(3,170),131),b=gn(vec2(w.x*7.,w.y*300.),ivec2(7,300),132),c=gn(vec2(w.x*12.,w.y*470.),ivec2(12,470),133);float deep=smoothstep(.52,.80,gn(vec2(w.x*5.,w.y*210.),ivec2(5,210),134));float cl=fbm(u,3,4,135);return vec3((a*.5+b*.36+c*.25)*.030-deep*.030,(a+b)*.055+cl*.24+deep*.10,-99.);}
// 6 painted metal: orange peel, tiny scratches, a few stone chips
vec3 mPainted(vec2 u){float op=gn(u*150.,ivec2(150),150)*.6+gn(u*290.,ivec2(290),151)*.4;float sc=scratch(u,9,152,.0050,.5)+.6*scratch(u,17,153,.0080,.4);float ch=pores(u,24,154,.05,.03,.07),cl=fbm(warp(u,3,155,.07),4,4,156);return vec3(op*.016-sc*.016-ch*.10,sc*.16+ch*.25+cl*.18+op*.012,-99.);}
// 7 rubber: fine mould grain, soft folds, dull rubbed spots
vec3 mRubber(vec2 u){vec4 a=cell(warp(u,20,170,.004),96,171,.9);float low=fbm(u,5,4,172);return vec3(smoothstep(0.,.4,a.y)*.16+low*.30+gn(u*300.,ivec2(300),173)*.035,low*.30-smoothstep(.2,.5,a.y)*.05,-99.);}
// 8 moulded plastic: leather grain, flat islands between fine valleys
vec3 mPlastic(vec2 u){vec2 w=warp(u,14,190,.012);vec4 a=cell(w,58,191,.95),b=cell(w+.41,118,192,.95);float v=min(smoothstep(0.,.20,a.y),mix(1.,smoothstep(0.,.24,b.y),.40));return vec3(v*.115+fbm(u,6,3,193)*.10+(a.z-.5)*.03,(1.-v)*.13+fbm(u,4,4,194)*.18-.03,-99.);}
// 9 fabric: plain weave, 40 threads each way, every thread twisted
vec3 mFabric(vec2 u){const float K=40.;vec2 p=u*K+vec2(gn(u*20.,ivec2(20),210),gn(u*20.,ivec2(20),211))*.09;vec2 i=floor(p),f=fract(p)-.5;bool o=mod(i.x+i.y,2.)<.5;vec2 t=o?f:f.yx;float th=hs(o?ivec2(int(i.x),0):ivec2(0,int(i.y)),ivec2(int(K)),212).x;float up=cos(t.y*3.14159)*.5+.5,rd=sqrt(max(0.,1.-pow(abs(t.x)*2.05,2.)));float tw=sin((t.y*3.+t.x*2.6)*6.2831853);return vec3((rd*(.55+.45*up)+tw*.075*rd)*.42*(.86+.28*th)+gn(u*320.,ivec2(320),213)*.03,(1.-rd*up)*.12+(th-.5)*.08+fbm(u,4,3,214)*.10,-99.);}
// 10 terrazzo: ground flat, stone chips of many shades in a slightly duller binder. The height channel holds the shade of the chip instead
vec3 mTerrazzo(vec2 u){vec2 w=warp(u,30,230,.004);vec4 a=cell(w,34,231,1.),b=cell(w+.23,78,232,1.),c=cell(w+.57,170,233,1.);float A=smoothstep(.10,.13,a.y)*step(.42,a.z),B=smoothstep(.12,.16,b.y)*step(.40,b.z)*(1.-A),C=smoothstep(.14,.22,c.y)*step(.55,c.z)*(1.-max(A,B));float ch=max(A,max(B,C)),sh=A*a.w+B*b.w+C*c.w;float cl=fbm(u,3,4,234);return vec3(ch*.035+fbm(u,5,2,235)*.18+gn(u*300.,ivec2(300),236)*.006,-.05*ch+cl*.16+(1.-ch)*.05,mix(.5,mix(.05,.95,sh),ch));}
// 11 roofing: felt under mineral grit, shallow folds, a few bare spots
vec3 mRoofing(vec2 u){vec2 w=warp(u,50,250,.0016);vec4 a=cell(w,150,251,.95),b=cell(w+.43,270,252,.95);float low=fbm(warp(u,4,253,.05),4,4,254),bare=smoothstep(.20,.42,fbm(u,9,3,255));float ga=smoothstep(0.,.36,a.y)*step(.35,a.z)*mix(.6,1.,a.w),gb=smoothstep(0.,.4,b.y)*mix(.3,.6,b.w),k=1.-.75*bare,g=max(ga,gb)*k,sd=ga>gb?a.w:b.w;return vec3(g*1.05+low*1.4,low*.24-bare*.10+(1.-g)*.05,clamp(.5+(g-.42)*.45+(sd-.5)*.55*k+low*.25-bare*.10,0.,1.));}
// 12 street wear, a large square: thin cracks that wander and stop, sealed ones, flat repairs. The height channel falls below the middle in a crack and rises above it on a repair
vec3 mWear(vec2 u){vec2 w=warp(warp(u,4,270,.11),30,271,.0075);vec4 a=cell(w,5,272,.95),b=cell(w+.19,16,273,1.);float m=smoothstep(.08,.30,fbm(u,4,3,274)),m2=smoothstep(.20,.40,fbm(u+.5,6,3,275));float wd=.5+.5*vn(u*90.,ivec2(90),276);float k=(1.-smoothstep(.0025*wd,.0085*wd,a.y))*m,k2=(1.-smoothstep(.006*wd,.021*wd,b.y))*m2;float cr=max(k,k2*.8);float sl=(1.-smoothstep(.017,.021,a.y+.006*gn(u*60.,ivec2(60),277)))*(1.-m)*step(.70,a.z)*step(.35,vn(u*7.,ivec2(7),279));
 float low=fbm(u,4,5,278);return vec3(-cr*6.+sl*1.4+low*5.,cr*.10-sl*.30+low*.34,clamp(.5-cr*.5+sl*.4,0.,1.));}
`;
// for every sheet: metres for one repeat, the reach of its height in millimetres, usual roughness of the material, how much its slopes are drawn up, how far the slopes spread (to store it finely)
export const SURF_LAYERS = [['Concrete', 2.4, 4, 0.6, 1.0, 1], ['Plaster', 1.2, 2, 0.7, 1.0, 1], ['Panel', 1.8, 1.4, 0.4, 1.0, 60], ['Asphalt', 1.2, 6, 0.82, 0.8, 1], ['Paving', 0.9, 2.2, 0.65, 1.0, 1], ['Brushed', 0.6, 0.3, 0.35, 1.0, 12], ['Painted', 0.8, 0.4, 0.3, 1.0, 30], ['Rubber', 0.3, 1.4, 0.8, 0.8, 1], ['Plastic', 0.25, 0.8, 0.55, 0.8, 1], ['Fabric', 0.12, 1.4, 0.85, 0.45, 1], ['Terrazzo', 1.2, 0.8, 0.25, 1.0, 60], ['Roofing', 1.4, 6, 0.8, 0.8, 1], ['Wear', 9, 30, 0.8, 0.6, 4]];
const FULL = 'void main(){gl_Position=vec4(position.xy,0.,1.);}';
// Makes the sheets at the given size. A generator, one sheet per step, so the loading bar can move. r is the renderer; the texture is ready at the end
export function* surfTex(r, size) {
  const N = SURF_LAYERS.length, S = Math.max(512, size), sh = Math.log2(S / size), top = Math.log2(S), tex = new T.DataArrayTexture(null, size, size, N);
  tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.minFilter = T.LinearMipmapLinearFilter; tex.magFilter = T.LinearFilter; tex.anisotropy = Math.min(r.capabilities.getMaxAnisotropy(), size >= 1024 ? 16 : size >= 512 ? 6 : 2);
  // room for every size, nothing sent: the pictures are drawn into it. Without this three.js would send zeros
  tex.generateMipmaps = true; tex.source.dataReady = false; tex.needsUpdate = true; const old = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false; r.initTexture(tex); tex.generateMipmaps = false;
  const rt = (mip) => new T.WebGLRenderTarget(S, S, { depthBuffer: false, minFilter: mip ? T.LinearMipmapNearestFilter : T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: mip }), tH = rt(true), tN = rt(true), tV = rt(true), tO = rt(false);
  const scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2)), u = { uOne: { value: 1 }, uL: { value: 0 }, uP: { value: new T.Vector4() }, uV: { value: 1 }, uM: { value: 0 }, uTop: { value: top }, tH: { value: tH.texture }, tN: { value: tN.texture }, tV: { value: tV.texture } }; quad.frustumCulled = false; scene.add(quad);
  const mat = (fs) => new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: FULL, fragmentShader: 'precision highp float;precision highp int;precision highp sampler2D;layout(location=0) out vec4 o0;uniform vec4 uP;uniform float uV;uniform int uL,uM,uTop;uniform sampler2D tH,tN,tV;const float S=' + S.toFixed(1) + ';' + fs, uniforms: u, depthTest: false, depthWrite: false });
  const go = (m, t) => { quad.material = m; r.setRenderTarget(t); r.render(scene, cam); };
  // height needs more than 256 steps, so it is kept in two channels. Not every phone can draw into anything finer
  const mH = SURF_LAYERS.map(([n], i) => mat(`${NOISE_LIB}${SURF_FN}void main(){vec3 m=m${n}(gl_FragCoord.xy/S);float h=clamp(m.x/uP.y+.5,0.,1.)*255.,a=m.z<-9.?-1.:m.z;o0=vec4(floor(h)/255.,fract(h),clamp(m.y+.5,0.,1.),a<0.?clamp(m.x/uP.y+.5,0.,1.):a);}`));
  const read = 'float H(ivec2 c){vec2 h=texelFetch(tH,(c+int(S))%int(S),0).rg;return h.r+h.g/255.;}vec2 slope(ivec2 c){float a=H(c+ivec2(-1,-1)),b=H(c+ivec2(0,-1)),d=H(c+ivec2(1,-1)),e=H(c+ivec2(-1,0)),f=H(c+ivec2(1,0)),g=H(c+ivec2(-1,1)),h=H(c+ivec2(0,1)),i=H(c+ivec2(1,1));vec2 s=vec2(a+2.*e+g-d-2.*f-i,a+2.*b+d-g-2.*h-i)*.125;s*=uP.y*.001*S/uP.x*uP.w;return s/sqrt(1.+dot(s,s));}';
  const mN = mat(`${read}void main(){ivec2 c=ivec2(gl_FragCoord.xy);vec2 n=slope(c);vec4 q=texelFetch(tH,c,0),m=texelFetch(tH,ivec2(0),uTop);float k=uL==3||uL==4||uL>=10?q.a:(q.a-m.a)*1.8+.5;o0=vec4((n*127.+128.)/255.,q.b-m.b+.5,k);}`);
  const mV = mat(`${read}void main(){vec2 n=slope(ivec2(gl_FragCoord.xy));o0=vec4(min(dot(n,n)*uV,1.),0.,0.,1.);}`);
  // Each smaller size keeps the tilt that is left, and turns what was lost into roughness: far away the surface is duller, never full of sparks
  const mO = mat('void main(){ivec2 c=ivec2(gl_FragCoord.xy);vec4 q=texelFetch(tN,c,uM);vec2 n=(q.rg*255.-128.)/127.;float v=max(texelFetch(tV,c,uM).r/uV-dot(n,n),0.),r=uP.z;q.b+=pow(r*r*r*r+v,.25)-r;o0=q;}');
  const all = [...mH, mN, mV, mO], from = new T.Box2(new T.Vector2(), new T.Vector2()), to = new T.Vector3();
  try {
    for (let i = 0; i < N; i++) {
      const [, m, h, rough, k, v] = SURF_LAYERS[i]; u.uL.value = i; u.uP.value.set(m, h, rough, k); u.uV.value = v; go(mH[i], tH); go(mN, tN); go(mV, tV);
      for (let l = 0, s = size; s >= 1; l++, s >>= 1) { u.uM.value = l + sh; tO.viewport.set(0, 0, s, s); go(mO, tO); from.max.set(s, s); to.z = i; r.copyTextureToTexture(tO.texture, tex, from, to, 0, l); }
      yield (i + 1) / N;
    }
  } finally { for (const m of all) m.dispose(); for (const t of [tH, tN, tV, tO]) t.dispose(); quad.geometry.dispose(); r.setRenderTarget(old); r.autoClear = ac; }
  return tex;
}
