// Fog, mist and veils of rain. One march through the air per pixel of a small picture: sun or moon through the shadow maps, light from the sky,
// drifting banks from a 3D noise picture, and the glow around the street lamps, which is worked out lamp by lamp so it never sparkles.
import * as T from '../lib/three.module.min.js';
import { U, all } from './mats.js';
import { LAMP_GRID } from './glsl.js';
import { clamp, lerp, smooth } from '../util.js';
// lights with a size for glowAt in glsl.js: four vectors each
if (!U.uGL) { U.uGL = { value: Array.from({ length: 64 }, () => new T.Vector4()) }; U.uGLn = { value: 0 }; for (const m of all) { m.uniforms.uGL = U.uGL; m.uniforms.uGLn = U.uGLn; } }
// ---- how much there is. s = how dense at the ground (per metre), h = metres until it has thinned to a third, c = how patchy
const AIR = { dawn: { s: 0.0135, h: 11, c: 0.8 }, dusk: { s: 0.0042, h: 30, c: 0.5 }, night: { s: 0.0052, h: 9, c: 1 }, damp: { s: 0.0035, h: 8, c: 1 }, rain: { s: 0.0050, h: 46, c: 0.45 }, storm: { s: 0.0046, h: 60, c: 0.5 }, fog: { s: 0.0330, h: 19, c: 0.7 } };
const W = { dawn: 0, dusk: 0, night: 0, damp: 0, rain: 0, storm: 0, fog: 0 };
export function mist(day, wx) {
  const t = day.h, r = wx?.rain || 0; W.dawn = smooth(3.6, 5.6, t) * (1 - smooth(6.9, 9.2, t)); W.dusk = smooth(16.6, 18.2, t) * (1 - smooth(19.4, 20.6, t)); W.night = day.night * (1 - W.dawn) * (1 - 0.6 * W.dusk);
  W.rain = r; W.storm = wx?.storm || 0; W.fog = wx?.fog || 0; W.damp = Math.max(0, (wx?.wet || 0) - r); const dry = 1 - 0.7 * Math.max(r, W.fog); W.dawn *= dry; W.dusk *= dry; W.night *= dry;
  let s = 0, h = 0, c = 0; for (const k in AIR) { const a = AIR[k], q = a.s * W[k]; s += q; h += q * a.h; c += q * a.c; }
  if (s < 1e-5) U.uMist.value.set(0, 0.1, 0, 0); else U.uMist.value.set(s, s / h, c / s, r * 0.0030 + W.storm * 0.0022);
}
// ---- the lamps whose glow is drawn: the nearest ones, with those behind you counted as further away. The last one in the list fades, so none of them pops
export const LAMPS = []; // x, y, z of every lamp head
const best = [];
export function pickLamps(cam, n) {
  const u = U.uLP.value, e = cam.matrixWorld.elements, x = cam.position.x, y = cam.position.y, z = cam.position.z, fx = -e[8], fy = -e[9], fz = -e[10]; n = Math.min(n, u.length); if (!(U.uLamp.value > 0) || !LAMPS.length || !n) { U.uLPn.value = 0; return; }
  best.length = 0; for (let i = 0; i < LAMPS.length; i += 3) { const a = LAMPS[i] - x, b = LAMPS[i + 1] - y, c = LAMPS[i + 2] - z, d2 = a * a + b * b + c * c; if (d2 > 32400) continue; const d = Math.sqrt(d2) + 0.01, k = d * (1.7 - (a * fx + b * fy + c * fz) / d), m = best.length; if (m > n * 2 + 1 && k >= best[m - 2]) continue; let j = m; best.push(k, i); while (j > 0 && best[j - 2] > k) { best[j] = best[j - 2]; best[j + 1] = best[j - 1]; j -= 2; } best[j] = k; best[j + 1] = i; if (best.length > n * 2 + 2) best.length = n * 2 + 2; }
  const m = Math.min(n, best.length >> 1), end = best.length > n * 2 ? best[n * 2] : 1e9; for (let q = 0; q < m; q++) { const i = best[q * 2 + 1], k = best[q * 2]; u[q].set(LAMPS[i], LAMPS[i + 1] - 0.2, LAMPS[i + 2], clamp((end - k) / (end * 0.3))); } U.uLPn.value = m;
}
// ---- Everything that shines lights what is around it. The shapes are found by themselves: patterns glow, sign and screen in any mesh of the world material are gathered into flat cards
// (once per shape, a few milliseconds while loading), moving cars carry their cards along, and lit rooms behind the windows of the two lowest storeys count too.
// Every frame the most important cards near you are chosen. A card fades out before another one takes its place, so nothing pops
const CELL = 32, NONE = [], shapes = new WeakMap(); let grid = new Map(), known = new Map(), movers = [], seen = '';
const fract = (v) => v - Math.floor(v), h21 = (x, y) => { let a = fract(x * 0.1031), b = fract(y * 0.1031), c = a; const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return fract((a + b) * c); };
// c: middle, u and v: half its size as vectors, n: which way it faces, e: light it gives per square metre, k: 0 always the same, 1 a sign, brighter at night, 2 a lit room
function card(c, u, v, n, e, k) { const w = Math.hypot(...u), h = Math.hypot(...v); return { c, u, v, n, e, k, ar: 4 * w * h, big: Math.max(w, h), p: 4 * w * h * (e[0] * 0.3 + e[1] * 0.6 + e[2] * 0.1) }; }
function signColour(q) { const im = U.uSigns.value?.image, d = im?.data; if (!d) return [0.30, 0.36, 0.40]; const o = [0, 0, 0]; for (let i = 0; i < 12; i++) for (let j = 0; j < 6; j++) { const x = Math.floor((q[0] + (q[2] - q[0]) * (i + 0.5) / 12) * im.width), y = Math.floor((q[1] + (q[3] - q[1]) * (j + 0.5) / 6) * im.height), k = (clamp(y, 0, im.height - 1) * im.width + clamp(x, 0, im.width - 1)) * 4; for (let c = 0; c < 3; c++) o[c] += ((d[k + c] / 255) * d[k + 3]) / 255 / 72; } return o; }
function shapeCards(g) {
  let out = shapes.get(g); if (out) return out; out = NONE; const at = g.attributes, M = at.aM?.array, P = at.position?.array;
  if (M && P && M.BYTES_PER_ELEMENT === 1 && at.position.itemSize === 3) {
    let any = false; const lit = (v) => { const k = M[v * 4 + 3]; return (k === 9 && M[v * 4 + 2] > 8) || k === 10 || k === 6; }; for (let i = 3; i < M.length && !any; i += 4) any = lit((i - 3) / 4);
    if (any) { const I = g.index?.array, n = I ? I.length : P.length / 3, C = at.aC.array, UV = at.uv?.array, us = UV && UV.BYTES_PER_ELEMENT === 2 ? 1 / 65535 : 1, B = new Map();
      for (let t = 0; t < n; t += 3) { const a = I ? I[t] : t; if (!lit(a)) continue; const b = I ? I[t + 1] : t + 1, c = I ? I[t + 2] : t + 2, x = P[a * 3], y = P[a * 3 + 1], z = P[a * 3 + 2], ux = P[b * 3] - x, uy = P[b * 3 + 1] - y, uz = P[b * 3 + 2] - z, vx = P[c * 3] - x, vy = P[c * 3 + 1] - y, vz = P[c * 3 + 2] - z, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz); if (l < 1e-6) continue;
        const k = M[a * 4 + 3], gl = (M[a * 4 + 2] / 255) * 8, ax = Math.abs(nx), ay = Math.abs(ny), az = Math.abs(nz), d = ay > ax && ay > az ? (ny > 0 ? 2 : 3) : ax > az ? (nx > 0 ? 0 : 1) : nz > 0 ? 4 : 5, S = k === 10 ? 40 : 3.2, key = `${k},${d},${Math.round((x + ux / 3 + vx / 3) / S)},${Math.round((y + uy / 3 + vy / 3) / S)},${Math.round((z + uz / 3 + vz / 3) / S)}${k === 9 ? ',' + (C[a * 4] >> 6) + (C[a * 4 + 2] >> 6) : k === 10 ? ',' + Math.round((d < 2 ? x : z) * 4) : ''}`;
        let q = B.get(key); if (!q) B.set(key, (q = { d, k, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9], e: [0, 0, 0], uv: [9, 9, -9, -9], gl: 0, ar: 0 }));
        for (const w of [a, b, c]) { for (let i = 0; i < 3; i++) { const o = P[w * 3 + i]; if (o < q.lo[i]) q.lo[i] = o; if (o > q.hi[i]) q.hi[i] = o; } if (UV && k === 10) { const s = UV[w * 2] * us, r = UV[w * 2 + 1] * us; q.uv[0] = Math.min(q.uv[0], s); q.uv[1] = Math.min(q.uv[1], r); q.uv[2] = Math.max(q.uv[2], s); q.uv[3] = Math.max(q.uv[3], r); } }
        const w = l / 2; q.ar += w; q.gl += gl * w; if (k === 9) for (let i = 0; i < 3; i++) q.e[i] += (C[a * 4 + i] / 255) * gl * w; else if (k === 6) { q.e[0] += 0.20 * (1.6 + gl) * w; q.e[1] += 0.46 * (1.6 + gl) * w; q.e[2] += 0.54 * (1.6 + gl) * w; } }
      out = []; for (const q of B.values()) { const c = q.lo.map((v, i) => (v + q.hi[i]) / 2), s = q.lo.map((v, i) => Math.max((q.hi[i] - v) / 2, 0.015)), a = q.d >> 1, n = [0, 0, 0]; n[a === 0 ? 0 : a === 1 ? 1 : 2] = q.d % 2 ? -1 : 1; const u = a === 0 ? [0, 0, s[2]] : [s[0], 0, 0], v = a === 1 ? [0, 0, s[2]] : [0, s[1], 0], full = 4 * Math.hypot(...u) * Math.hypot(...v); if (q.k === 10) { const t = signColour(q.uv); q.e = t.map((w) => (w * q.gl)); } const r = card(c, u, v, n, q.e.map((w) => w / full), q.k === 10 ? 1 : 0); if (r.p > 0.004) out.push(r); } }
  } shapes.set(g, out); return out;
}
// the windows of a building skin: the same sums as inside() in walls.js, so a lit window and its light on the pavement belong together
const OPEN = [[0.22, 3.62], [0.95, 3.25], [0.7, 3.2], [0.3, 3.55], [0.22, 3.62], [1.2, 2.9]];
function windowCards(g) {
  const { iA, iB, iC, iD } = g.attributes, out = [], A = iA.array, B = iB.array, C = iC.array, D = iD.array; for (let i = 0; i < iA.count; i++) { const o = i * 4, fl = D[o + 1], y = A[o + 1]; if (y > 4.5 || D[o + 2] <= 0.12) continue; const sd = A[o + 3], nb = B[o + 2], rw = (B[o] / nb) * 2, st = B[o + 3], ax = sd % 2, n = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0]][sd], op = OPEN[st] || OPEN[0], part = (st === 5 ? 0.12 : st === 2 ? 0.55 : st === 3 ? 0.6 : 0.85); let run = null; const end = () => { if (!run) return; const m = ((run.a + run.b) / 2) * rw, w = Math.min(((run.b - run.a) / 2) * rw, B[o] / 2); const h = (op[1] - op[0]) / 2; out.push(card([A[o] + (ax ? 0 : m) + n[0] * 0.05, y + (op[0] + op[1]) / 2, A[o + 2] + (ax ? m : 0) + n[2] * 0.05], ax ? [0, 0, w] : [w, 0, 0], [0, h, 0], n, run.l.map((q) => q * 0.62 * part), 2)); run = null; };
    for (let r = 0; r * 2 < nb; r++) { const on = h21(r + C[o + 3] * 91, fl * 7 + 3) < 0.42, h2 = h21(r * 3 + 5, fl + C[o + 3] * 53), l = h2 < 0.12 ? [1.05, 0.75, 0.48] : h2 > 0.9 ? [0.6, 0.8, 1.15] : [1, 0.98, 0.94]; if (!on || (run && (run.l[2] !== l[2] || run.b - run.a >= 3))) end(); if (on) { if (!run) run = { a: r, b: r, l }; run.b = Math.min(r + 1, nb / 2); } } end(); } return out;
}
const cellOf = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);
function gather(scene) {
  const S = scene.children, key = S.length + ',' + (S[S.length - 1]?.id || 0) + ',' + (S[S.length >> 1]?.id || 0); if (key === seen) return; seen = key; const now = new Set(), skins = new Set(); movers = []; // wall and panes of a building share one set of numbers: they count once
  for (const o of S) { const g = o.geometry; if (!o.isMesh || !g) continue; if (o.isInstancedMesh) { if (g.attributes.aM && shapeCards(g).length) movers.push(o); continue; } if ((!g.attributes.aM && !g.attributes.iD) || o.material?.transparent) continue; now.add(o); const sk = g.attributes.iA?.array, twin = sk && skins.has(sk); if (sk) skins.add(sk); if (known.has(o)) continue; const L = g.attributes.iD ? (g.attributes.iC && !twin ? windowCards(g) : NONE) : shapeCards(g); known.set(o, L); for (const c of L) { const k = cellOf(c.c[0], c.c[2]); c.in = undefined; let q = grid.get(k); if (!q) grid.set(k, (q = [])); q.push(c); } }
  for (const [o, L] of known) if (!now.has(o)) { known.delete(o); for (const c of L) { const q = grid.get(cellOf(c.c[0], c.c[2])), i = q ? q.indexOf(c) : -1; if (i >= 0) q.splice(i, 1); } }
}
export const glowCards = () => [...grid.values()].flat(); // for tests
const MAX = 17, sc = new Float32Array(MAX), slot = Array.from({ length: MAX }, () => ({ c: null, e: null, i: 0, g: 0, room: false }));
function inRooms(x, y, z) { const A = U.uRoomA.value, B = U.uRoomB.value, n = U.uRooms.value; for (let i = 0; i < n; i++) if (x > A[i].x && y > A[i].y && z > A[i].z && x < B[i].x && y < B[i].y && z < B[i].z) return true; return false; }
export const GAIN = { sign: 2.4, glow: 4.2, room: 4.8 }; // more more than the shapes themselves show, so that it reads
export function pickGlow(scene, cam, n) {
  gather(scene); const p = cam.position, m = cam.matrixWorld.elements, fx = -m[8], fz = -m[10], ni = U.uNight.value, wx = U.uWx.value, dark = clamp(Math.max(ni * 1.3, U.uLampT.value * 0.8, U.uTwi.value.y * 0.7, wx.z * 0.35)); n = Math.min(n, MAX - 1); let cnt = 0; const want = n + 1, indoor = U.uRooms.value > 0;
  // how much card c matters from here; e is the matrix of a moving thing
  const test = (c, e, i, mesh) => { let x = c.c[0], y = c.c[1], z = c.c[2], nx = c.n[0], ny = c.n[1], nz = c.n[2]; if (e) { const X = x, Y = y, Z = z; x = e[i] * X + e[i + 4] * Y + e[i + 8] * Z + e[i + 12]; y = e[i + 1] * X + e[i + 5] * Y + e[i + 9] * Z + e[i + 13]; z = e[i + 2] * X + e[i + 6] * Y + e[i + 10] * Z + e[i + 14]; const a = nx, b = nz; nx = e[i] * a + e[i + 4] * ny + e[i + 8] * b; nz = e[i + 2] * a + e[i + 6] * ny + e[i + 10] * b; }
    const dx = x - p.x, dy = y - p.y, dz = z - p.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > 6400) return; const d = Math.sqrt(d2) + 0.01, near = Math.max(d - c.big, 0.5); let gain = c.k === 1 ? GAIN.sign * (0.25 + 0.9 * ni) : c.k === 2 ? GAIN.room : GAIN.glow, room = false; gain *= U.uPow.value.x; if (indoor && c.k !== 2 && d < 30) room = inRooms(x, y, z); if (!room) { gain *= dark; if (dark < 0.02) return; }
    // seen from behind it lights nothing you could see; what is behind you matters less
    const front = smooth(-12, -1, -(dx * nx + dy * ny + dz * nz)), s = c.p * gain * front * (0.62 + 0.38 * ((dx * fx + dz * fz) / d)) * smooth(80, 48, d) / (near * near + 5); if (s < 0.004 || (cnt === want && s <= sc[cnt - 1])) return;
    let j = cnt < want ? cnt++ : cnt - 1; const t = slot[j]; while (j > 0 && sc[j - 1] < s) { sc[j] = sc[j - 1]; slot[j] = slot[j - 1]; j--; } slot[j] = t; sc[j] = s; t.c = c; t.e = e; t.i = i; t.g = gain * smooth(0, 0.4, front); t.room = room; };
  if (n > 0) { const cx = Math.floor(p.x / CELL), cz = Math.floor(p.z / CELL); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const L = grid.get((cx + a) * 4096 + cz + b); if (L) for (const c of L) test(c, null, 0); }
    for (const o of movers) if (o.visible && o.count) { const e = o.instanceMatrix.array, L = shapeCards(o.geometry); for (let i = 0; i < o.count; i++) { const q = i * 16; if (Math.abs(e[q + 12] - p.x) > 60 || Math.abs(e[q + 14] - p.z) > 60) continue; for (const c of L) test(c, e, q); } } }
  const g = U.uGL.value, end = cnt === want ? sc[cnt - 1] : 0.004, use = Math.min(cnt, n);
  for (let q = 0; q < use; q++) { const t = slot[q], c = t.c, e = t.e, i = t.i, f = clamp((sc[q] - end) / (sc[q] * 0.6)) * t.g, v = (a, w) => (e ? [e[i] * a[0] + e[i + 4] * a[1] + e[i + 8] * a[2] + w * e[i + 12], e[i + 1] * a[0] + e[i + 5] * a[1] + e[i + 9] * a[2] + w * e[i + 13], e[i + 2] * a[0] + e[i + 6] * a[1] + e[i + 10] * a[2] + w * e[i + 14]] : a), C = v(c.c, 1), A = v(c.u, 0), B = v(c.v, 0), N = v(c.n, 0), r = clamp(2.5 + Math.sqrt(c.p * t.g) * 3.2, 2.5, 26); g[q * 4].set(C[0], C[1], C[2], t.room ? -r : r); g[q * 4 + 1].set(A[0], A[1], A[2], N[0]); g[q * 4 + 2].set(B[0], B[1], B[2], N[1]); g[q * 4 + 3].set(c.e[0] * f, c.e[1] * f, c.e[2] * f, N[2]); }
  U.uGLn.value = use;
}
// ---- shared shader parts
const AIR_GL = (phone) => `uniform vec4 uMist,uWind,uLP[16],uVisA,uVisB,uWx,uTwi;uniform int uLPn,uHLn;uniform vec4 uHL[8];uniform sampler3D uMistN,uVis;uniform vec3 uAmbZ,uAmbH,uAmbB,uLampC;uniform float uT,uLamp,uLampT;uniform sampler2D uSkyL;
${LAMP_GRID}
// density of the fog at a spot: thinner with height, gathered into banks that drift with the wind
float bank(vec3 p){float b=uMist.x*exp(-max(p.y,0.)*uMist.y);if(b<2e-5)return 0.;vec3 w=vec3(uWind.x,0.,uWind.y)*uT*.7;float n=textureLod(uMistN,(p-w)*vec3(.0105,.019,.0105)+vec3(0.,uT*.0035,0.),0.).r;${phone ? '' : 'n=n*.68+textureLod(uMistN,(p-w*1.7)*vec3(.037,.055,.037)-vec3(0.,uT*.006,0.),0.).r*.32;'}return b*mix(1.,.12+2.3*smoothstep(${phone ? '.34,.74' : '.37,.68'},n),uMist.z);}
// curtains of rain: tall, leaning with the wind and carried along by it
float veil(vec3 p){vec2 q=p.xz-uWind.xy*(uWind.z*2.2-p.y*(.12+.45*uWind.w));float n=textureLod(uMistN,vec3(q.x*.0135,p.y*.0035+uT*.035,q.y*.0135),0.).r;return uMist.w*(.25+3.2*smoothstep(.46,.76,n));}
// light of the lamps thrown towards the eye by the air. Looks are spread by angle, so the bright part near a lamp is always hit
vec3 lampAir(vec3 wd,float L,float j){float s=0.;if(uLamp>0.)for(int i=0;i<uLPn;i++){vec3 o=uLP[i].xyz-uCam;float b=dot(o,wd),h2=dot(o,o)-b*b;if(h2>150.||(b<0.&&h2-b*b>150.))continue;float h=sqrt(h2+.05),a0=atan(-b/h),a1=atan((L-b)/h);if(a1<=a0)continue;float da=(a1-a0)/${phone ? '3.' : '6.'},q=0.;for(int k=0;k<${phone ? '3' : '6'}*uOne;k++){float t=b+h*tan(a0+(float(k)+j)*da);vec3 p=uCam+wd*t;float l=length(o-wd*t),dn=(uLP[i].y-p.y)/max(l,.05);float c=smoothstep(.28,.80,dn)*exp(-l*.10)+.16*exp(-l*1.1);q+=c*(bank(p)+${phone ? '0.' : 'veil(p)'}+.0014)*exp(-max(t,0.)*uMist.x*.6);}s+=q*da/h*uLP[i].w*lampOn(uLP[i].xyz)*smoothstep(150.,70.,h2);}return uLampC*(s*uLamp*3.4);}
// the same for signs, windows and car lamps: a soft ball of lit air before each, in one go
uniform vec4 uGL[${phone ? 16 : 64}];uniform int uGLn;
vec3 glowAir(vec3 wd,float L){vec3 s=vec3(0.);for(int i=0;i<uGLn;i++){vec4 A=uGL[i*4],B=uGL[i*4+1],C=uGL[i*4+2],D=uGL[i*4+3];if(A.w<0.)continue;vec3 o=A.xyz-uCam;float b=dot(o,wd),bc=dot(B.xyz,B.xyz)+dot(C.xyz,C.xyz),h2=max(dot(o,o)-b*b,0.)+bc*.30+.05;if(h2>260.||b<-14.)continue;float h=sqrt(h2),I=(atan((L-b)/h)+atan(b/h))/h;vec3 m=uCam+wd*clamp(b,0.,L);float fr=smoothstep(-.35,.6,dot(m-A.xyz,vec3(B.w,C.w,D.w))/h);s+=D.rgb*(4.*sqrt(dot(B.xyz,B.xyz)*dot(C.xyz,C.xyz))*I*fr*(bank(m)+${phone ? 'uMist.w' : 'veil(m)'}+.0009)*exp(-max(b,0.)*uMist.x*.6)*smoothstep(260.,110.,h2));}return s*.10;}
float open(vec3 p){vec3 u=(p-uVisA.xyz)*uVisB.xyz;return u.y>1.?1.:textureLod(uVis,clamp(u,.012,.99),0.).w;}
vec3 airLight(vec3 wd){vec3 iso=(uAmbH*.6+uAmbZ*.4)*.17+uAmbB*.10;float el=clamp(wd.y,0.,1.)*.5+.03;vec3 f=dec(tx(uSkyL,vec2(atan(wd.z,wd.x)/6.2831853+.5,sqrt(el))).rgb);return mix(iso,min(f,vec3(6.)),.5);}
// what lies further away than the march goes, in one go. Rays that look up leave the curtains of rain sooner (vk in the march too), so the clouds stay visible
float beyond(vec3 p,vec3 wd,float L){float y=max(p.y,0.),k=wd.y*uMist.y,o=uMist.x*.9*exp(-y*uMist.y);o*=abs(k)>1e-5?(1.-exp(-clamp(k*L,-20.,40.)))/k:L;return max(o,0.)+uMist.w*min(L,mix(420.,20.,smoothstep(.04,.42,wd.y)));}
float hg(float mu,float g){return .0796*(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5);}
`;
const ROOMS = 'uniform vec4 uRoomA[8],uRoomB[8];uniform int uRooms;float inRoom(vec3 p){for(int k=0;k<uRooms;k++)if(all(greaterThan(p,uRoomA[k].xyz))&&all(lessThan(p,uRoomB[k].xyz)))return 1.;return 0.;}\n';
// Dust in the daylight keeps the shafts of a clear day as they always were; fog and rain come on top of it with their own weight
export const VOL_FS = `uniform mat4 uShM[3];uniform sampler2DShadow uSh0,uSh1,uSh2;uniform vec4 uShS;uniform vec3 uSun,uSunC;uniform float uSteps,uDust,uSpec;uniform sampler2D uNoise;
${ROOMS}${AIR_GL(false)}
// the same for the beams of the nearest cars
vec3 beamAir(vec3 wd,float L,float j){float s=0.;for(int i=0;i<uHLn;i++){vec3 a=uHL[i*2].xyz,o=a-uCam,ax=uHL[i*2+1].xyz;float b=dot(o,wd),h2=dot(o,o)-b*b;if(h2>200.)continue;float h=sqrt(h2+.05),a0=atan(-b/h),a1=atan((L-b)/h);if(a1<=a0)continue;float da=(a1-a0)/8.,q=0.;for(int k=0;k<8*uOne;k++){float t=b+h*tan(a0+(float(k)+j)*da);vec3 p=uCam+wd*t,w=p-a;float l=length(w)+.01;q+=(smoothstep(.80,.985,dot(w,ax)/l)*exp(-l*.13)+.10*exp(-l*2.))*(bank(p)+veil(p)+.0022)*exp(-max(t,0.)*uMist.x*.6);}s+=q*da/h*uHL[i*2].w;}return vec3(.86,.95,1.1)*s*11.;}
float sh(vec3 p,float d){int c=d<uShS.x?0:d<uShS.y?1:2;vec3 q=(uShM[c]*vec4(p,1.)).xyz;if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.))))return d>uShS.y?1.:.6;q.z-=.0008;return c==0?textureLod(uSh0,q,0.):c==1?textureLod(uSh1,q,0.):textureLod(uSh2,q,0.);}
void main(){float d=tx(tD,vUv).r;vec3 vp=vpos(vUv,min(d,.9999995));vec3 wd=mat3(uIV)*vp;float L=length(wd);wd/=L;float mx=min(L,230.),j=ign(gl_FragCoord.xy,uFrame),mu=dot(wd,uSun),ph=hg(mu,.72)+.022,pf=.50*hg(mu,.60)+.50*hg(mu,.10);vec3 s=vec3(0.),f=vec3(0.);float T=1.,F=1.,pt=0.,vk=mix(1.,.22,smoothstep(.10,.50,wd.y));bool wet=uMist.x+uMist.w>1e-5;vec3 al=wet?airLight(wd):vec3(0.),sc=uSunC*uSpec;
 for(float i=0.;i<uSteps;i++){float a=(i+j)/uSteps,t=mx*a*a,dt=t-pt;pt=t;vec3 p=uCam+wd*t;float in_=inRoom(p),den=(.0011+.0038*exp(-max(p.y,0.)/42.))*uDust;den=mix(den,.020,in_);den*=.55+.9*tx(uNoise,p.xz*.013+vec2(uT*.004,p.y*.01)).r;float v=sh(p,t);s+=T*F*den*dt*v*ph*sc;T*=exp(-den*dt*.55);
  if(wet&&in_<.5){float q=bank(p)+veil(p)*vk;if(q>1e-5){float e=exp(-q*dt);f+=F*(1.-e)*(sc*v*pf+al*(.30+.70*open(p)));F*=e;}}}
 if(wet&&L>mx){float e=exp(-beyond(uCam+wd*mx,wd,d>.999999?4200.:L-mx));f+=F*(1.-e)*(sc*pf*.55+al);F*=e;}
 if(inRoom(uCam)<.5)f+=lampAir(wd,L,j)+beamAir(wd,L,j)+glowAir(wd,L);
 o0=vec4(s+f,mix(1.,T,.6)*F);}`;
// Phones: ten steps, one look at the noise per step
export const VOL_P = `uniform mat4 uShM[3];uniform sampler2DShadow uSh0,uSh1;uniform vec4 uShS;uniform vec3 uSun,uSunC;uniform float uDust,uSpec;
${ROOMS}${AIR_GL(true)}
float sh(vec3 p,float d){if(d<uShS.x){vec3 q=(uShM[0]*vec4(p,1.)).xyz;if(all(greaterThan(q.xy,vec2(0.)))&&all(lessThan(q.xy,vec2(1.))))return textureLod(uSh0,q,0.);}vec3 q=(uShM[1]*vec4(p,1.)).xyz;if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.))))return d>uShS.y?1.:.6;return textureLod(uSh1,q,0.);}
void main(){float d=tx(tD,vUv).r;vec3 wd=mat3(uIV)*vpos(vUv,min(d,.9999995));float L=length(wd);wd/=L;float mx=min(L,230.),j=ign(gl_FragCoord.xy,uFrame),mu=dot(wd,uSun),ph=hg(mu,.72)+.022,pf=.50*hg(mu,.60)+.50*hg(mu,.10),s=0.,T=1.,F=1.,pt=0.,vk=mix(1.,.22,smoothstep(.10,.50,wd.y));vec3 f=vec3(0.);bool wet=uMist.x+uMist.w>1e-5;vec3 al=wet?airLight(wd):vec3(0.),sc=uSunC*uSpec;for(int i=0;i<10*uOne;i++){float a=(float(i)+j)*.1,t=mx*a*a,dt=t-pt;pt=t;vec3 p=uCam+wd*t;float den=(.0011+.0038*exp(-max(p.y,0.)/42.))*uDust,in_=inRoom(p),v=sh(p,t);if(in_>.5)den=.020;s+=T*F*den*dt*v;T*=exp(-den*dt*.55);if(wet&&in_<.5){float e=exp(-(bank(p)+uMist.w*vk)*dt);f+=F*(1.-e)*(sc*v*pf+al*mix(.62,1.,smoothstep(0.,24.,p.y)));F*=e;}}
 if(wet&&L>mx){float e=exp(-beyond(uCam+wd*mx,wd,d>.999999?4200.:L-mx));f+=F*(1.-e)*(sc*pf*.55+al);F*=e;}
 if(uLamp>0.)f+=lampAir(wd,L,j)+glowAir(wd,L);
 o0=vec4(enc(s*ph*sc+f),mix(1.,T,.6)*F);}`;
export const volUniforms = () => Object.fromEntries(['uShM', 'uSh0', 'uSh1', 'uSh2', 'uShS', 'uSun', 'uSunC', 'uRoomA', 'uRoomB', 'uRooms', 'uNoise', 'uT', 'uSpec', 'uMist', 'uMistN', 'uWind', 'uLP', 'uLPn', 'uVis', 'uVisA', 'uVisB', 'uAmbZ', 'uAmbH', 'uAmbB', 'uLamp', 'uLampT', 'uLampC', 'uSkyL', 'uWx', 'uTwi', 'uHL', 'uHLn', 'uGL', 'uGLn'].map((k) => [k, U[k]]));
void T; void lerp;
