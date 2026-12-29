// Picks zipline routes: from a tower top down to a clear roof, with nothing in the way.
import { rng } from './util.js';
export function addZips(C, phys) {
  const tops = C.secs.filter((s) => !s.wal && !s.bl.lz && s.y1 > 18 && !(s.above.length && s.above[0].W > s.W - 9)), R = rng(99), pts = new Map();
  const spot = (s, dx, dz, start) => { const l = Math.hypot(dx, dz); dx /= l; dz /= l; const cx = (s.x0 + s.x1) / 2, cz = (s.z0 + s.z1) / 2; const o = []; for (let k = 0; k < 40; k++) { const x = R.f(s.x0 + 1.4, s.x1 - 1.4), z = R.f(s.z0 + 1.4, s.z1 - 1.4); const y = s.y1; if (!phys.free(x - 0.9, y + 0.05, z - 0.9, x + 0.9, y + 3.4, z + 0.9)) continue; const e = Math.min(dx > 0 ? s.x1 - x : x - s.x0, 99) * Math.abs(dx) + Math.min(dz > 0 ? s.z1 - z : z - s.z0, 99) * Math.abs(dz); o.push({ x, y, z, e }); } void cx; void cz; o.sort((a, b) => (start ? a.e - b.e : b.e - a.e)); return o[0]; };
  const cand = []; for (const a of tops) for (const b of tops) { if (a === b || a.bl === b.bl) continue; const dx = (b.x0 + b.x1 - a.x0 - a.x1) / 2, dz = (b.z0 + b.z1 - a.z0 - a.z1) / 2, d = Math.hypot(dx, dz), dy = a.y1 - b.y1, sl = dy / d; if (d < 70 || d > 260 || sl < 0.13 || sl > 0.48) continue; cand.push({ a, b, d, dx, dz, sc: R() + (a.y1 > 60 ? 0.6 : 0) + d / 500 }); }
  const used = new Map(); const string = (cand, max) => { for (const c of cand) { if (C.zips.length >= max) return; if ((used.get(c.a) || 0) > 1 || used.get(c.b)) continue; const A = spot(c.a, c.dx, c.dz, true), Z = spot(c.b, -c.dx, -c.dz, false); if (!A || !Z) continue; const a = { x: A.x, y: A.y + 4.0, z: A.z }, b = { x: Z.x, y: Z.y + 2.95, z: Z.z }; const L = clear(a, b, phys); if (!L) continue; C.zips.push({ a, b, L, from: c.a, to: c.b }); used.set(c.a, (used.get(c.a) || 0) + 1); used.set(c.b, 1); } };
  string(cand.sort((p, q) => q.sc - p.sc), 18);
  // shorter ones between ordinary roofs, starting around the home block
  const low = []; for (const a of tops) for (const b of tops) { if (a === b || a.bl === b.bl || a.y1 > 60) continue; const dx = (b.x0 + b.x1 - a.x0 - a.x1) / 2, dz = (b.z0 + b.z1 - a.z0 - a.z1) / 2, d = Math.hypot(dx, dz), sl = (a.y1 - b.y1) / d; if (d < 44 || d > 150 || sl < 0.05 || sl > 0.42) continue; low.push({ a, b, dx, dz, h: Math.hypot((a.x0 + a.x1) / 2 + 28, (a.z0 + a.z1) / 2 - 62), sc: R() }); }
  low.sort((p, q) => p.h - q.h); string(low, 20); string(low.sort((p, q) => q.sc - p.sc), 30);
  const done = []; for (const z of C.zips) { spread(z, done, phys); anchor(z, phys); done.push(z); }
  return pts;
}
// the length of the rope from a to b if nothing is in the way of it or of whoever hangs from it, else 0
function clear(a, b, phys) {
  const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, L = Math.hypot(d.x, d.y, d.z); d.x /= L; d.y /= L; d.z /= L;
  for (const [ox, oy, oz, e] of [[0, 0.1, 0, 1], [0, -1.2, 0, 1], [0, -2.15, 0, 15], [0.45, -1.2, 0.45, 2], [-0.45, -1.2, -0.45, 2]]) if (phys.ray({ x: a.x + ox, y: a.y + oy, z: a.z + oz }, d, L - e)) return 0;
  return L;
}
// two ropes that leave from the same corner need room for two masts, and neither may run through the mast of the other
function spread(z, done, phys) {
  const s = z.from, b = z.b, { x, y, z: w } = z.a, near = done.filter((q) => q.from === s), side = (ax, az, o) => { const l = Math.hypot(b.x - ax, b.z - az), dx = (b.x - ax) / l, dz = (b.z - az) / l, X = o.x - ax, Z = o.z - az, t = X * dx + Z * dz; return t > -1 && Math.abs(X * dz - Z * dx) < 0.8; };
  const good = (ax, az) => near.every((q) => Math.hypot(q.a.post.x - ax, q.a.post.z - az) > 2.4 && !side(ax, az, q.a.post) && Math.abs((ax - q.a.x) * q.dz - (az - q.a.z) * q.dx) > 0.9); if (!near.length || good(x, w)) return;
  for (let r = 1.6; r < 9; r += 0.4) for (let i = 0; i < 24; i++) { const ax = x + Math.cos(i * 0.2618) * r, az = w + Math.sin(i * 0.2618) * r; if (ax < s.x0 + 1.4 || ax > s.x1 - 1.4 || az < s.z0 + 1.4 || az > s.z1 - 1.4 || !good(ax, az) || !phys.free(ax - 0.9, y - 3.95, az - 0.9, ax + 0.9, y - 0.6, az + 0.9)) continue; const a = { x: ax, y, z: az }, L = clear(a, b, phys); if (L) { z.a = a; z.L = L; return; } }
}
// ---- what the cable hangs from: a steel mast bolted to the roof at each end, held back by stays
export const MAST = 0.1, BACK = 0.75, LANDING = 5.2; // half the width of a mast, how far it stands behind the cable end, and how far before it you let go
function anchor(z, phys) {
  const { a, b } = z, l = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / l, dz = (b.z - a.z) / l, fall = (a.y - b.y) / l;
  const post = (p, sign, roof) => { const k = sign * ([BACK, 0.6, 0.9, 1.05, 1.2, 1.4, 1.6, 0.45, 0.2, -0.1, -0.4, -0.7, -1].find((q) => fits(p.x + dx * q * sign, p.z + dz * q * sign, p.y, roof)) ?? BACK), x = p.x + dx * k, w = p.z + dz * k, eye = p.y - fall * k; const q = { k: sign * k, x, z: w, y: roof, dx: -sign, eye, top: eye + 0.35, stays: null }; q.dx *= dx; q.dz = -sign * dz; phys.addBox({ x0: x - MAST, y0: roof, z0: w - MAST, x1: x + MAST, y1: p.y + 0.35, z1: w + MAST, k: 'antenna', zip: 1 }); return q; };
  function fits(x, w, y, roof) { return phys.free(x - 0.47, roof + 0.04, w - 0.47, x + 0.47, y + 0.4, w + 0.47); }
  z.fall = fall; z.dx = dx; z.dz = dz; a.post = post(a, -1, z.from.y1); b.post = post(b, 1, z.to.y1);
  // the ride stops short of the lower mast, so that you land in front of it. The rope itself runs on to the mast
  const cut = Math.max(0, LANDING - b.post.k - 0.035 * z.L); if (cut > 0) { b.x -= dx * cut; b.z -= dz * cut; b.y += fall * cut; z.L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); }
}
// back stays: two bolted plates behind the mast, as far back and as far apart as the roof allows. Looked for late, when signs and ladders stand too
export function stays(z, phys) {
  for (const [p, s] of [[z.a.post, z.from], [z.b.post, z.to]]) {
    const back = Math.atan2(-p.dz, -p.dx), top = p.eye + 0.12, spots = (sd) => { const o = []; for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) { const a = back + sd * (0.35 + i * 0.125), d = 2.5 - j * 0.27, x = p.x + Math.cos(a) * d, w = p.z + Math.sin(a) * d; if (holds(p, x, w, s, phys, top)) o.push({ x, z: w, sc: Math.cos(a - back) * d - Math.abs(i - 2) * 0.05 }); } return o.sort((u, v) => v.sc - u.sc)[0]; };
    p.stays = [spots(1), spots(-1)].filter(Boolean);
    if (p === z.b.post) { let n = 0; while (n < 9 && [-0.75, -0.25, 0.25, 0.75].every((u) => { const d = 1.1 + n * 0.3, x = p.x + p.dx * d - p.dz * u, w = p.z + p.dz * d + p.dx * u; return x > s.x0 + 0.5 && x < s.x1 - 0.5 && w > s.z0 + 0.5 && w < s.z1 - 0.5 && phys.free(x - 0.2, p.y + 0.03, w - 0.2, x + 0.2, p.y + 0.9, w + 0.2); })) n++; p.mat = n > 3 ? n * 0.3 : 0; } // room for a mat in front of the lower mast
  }
}
function holds(p, x, z, s, phys, top) {
  if (x < s.x0 + 0.5 || x > s.x1 - 0.5 || z < s.z0 + 0.5 || z > s.z1 - 0.5 || !phys.free(x - 0.22, p.y + 0.03, z - 0.22, x + 0.22, p.y + 0.6, z + 0.22)) return false;
  const d = { x: x - p.x, y: p.y + 0.1 - top, z: z - p.z }, l = Math.hypot(d.x, d.y, d.z); d.x /= l; d.y /= l; d.z /= l; return !phys.ray({ x: p.x, y: top, z: p.z }, d, l - 0.06, { pass: (b) => b.ref?.zip });
}
// a spring brake takes the speed off over the last stretch, so nobody meets the lower mast
export function brake(P, dt) { const q = P.zip; if (P.state !== 'zip' || !q) return 0; const left = Math.max(0, (0.965 - q.t) * q.L), top = Math.sqrt(25 + 2 * 9 * left); q.brake = q.s > top; if (q.s > top) q.s = top; return left; }
