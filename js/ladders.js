// Fixed ladders: at least one up the outside of every building, always from ground you can walk to up to its roof.
import { doorBay } from './plan.js';
import { rng } from './util.js';
export const RUNG = 0.32, HANG = 0.44; // rung spacing, body off the rungs
const outOf = (s) => (s.style === 4 ? 0.38 : 0.22); // rungs off the wall: further out where fins stand on the facade
const N = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // -z, +x, +z, -x
export function addLadders(C, phys) {
  C.ladders = []; const drop = (b) => { b.dead = true; const i = C.boxes.indexOf(b); if (i >= 0) C.boxes.splice(i, 1); };
  const clear = (x, z, nx, nz, y0, y1, a, b, w) => { const x0 = Math.min(x + nx * a, x + nx * b) - (nx ? 0 : w), x1 = Math.max(x + nx * a, x + nx * b) + (nx ? 0 : w), z0 = Math.min(z + nz * a, z + nz * b) - (nz ? 0 : w), z1 = Math.max(z + nz * a, z + nz * b) + (nz ? 0 : w); return [x0, y0, z0, x1, y1, z1]; };
  const make = (s, side, x, z, y0, y1) => { const [nx, nz] = N[side], out = outOf(s), l = { id: C.ladders.length, s, side, nx, nz, out, x: x + nx * out, z: z + nz * out, y0, y1, w: 0.23 }; C.ladders.push(l); (s.ladders ||= []).push(l); return l; };
  // cut the parapet where you step off
  const gap = (l) => { const w = 0.5, ax = l.nx !== 0, fx = l.x - l.nx * l.out, fz = l.z - l.nz * l.out; for (const p of C.boxes.filter((q) => q.k === 'parapet' && Math.abs(q.y0 - l.y1) < 0.1 && q.x0 - 0.1 < fx && q.x1 + 0.1 > fx && q.z0 - 0.1 < fz && q.z1 + 0.1 > fz)) { drop(p); const put = (o) => { if (ax ? o.z1 - o.z0 > 0.05 : o.x1 - o.x0 > 0.05) { delete o.dead; C.boxes.push(o); phys.addBox(o); } }; if (ax) { put({ ...p, z1: l.z - w }); put({ ...p, z0: l.z + w }); } else { put({ ...p, x1: l.x - w }); put({ ...p, x0: l.x + w }); } } };
  for (const s of C.secs) { const R = rng(s.seed + 41), cand = [], ground = s.y0 === 0 ? 0.15 : s.y0;
    for (let side = 0; side < 4; side++) { const [nx, nz] = N[side], ax = side % 2, nb = ax ? s.nbz : s.nbx, w = s.bw[ax], o = ax ? s.z0 : s.x0, door = s.y0 === 0 ? doorBay(s, side) : -9, face = side === 0 ? s.z0 : side === 1 ? s.x1 : side === 2 ? s.z1 : s.x0;
      for (let b = 1; b < nb; b++) { if (Math.abs(b - door - 0.5) < 1.1) continue; const u = o + b * w, x = ax ? face : u, z = ax ? u : face; const mid = Math.abs(b / nb - 0.5); cand.push({ side, x, z, nx, nz, sc: R() + mid * 0.6 }); } }
    cand.sort((a, b) => b.sc - a.sc); const want = s.n <= 9 && !s.bl.lz ? 2 : 1, used = [];
    for (const c of cand) { if (used.length >= want) break; if (used.some((u) => u % 2 === c.side % 2 && (u === c.side || want === 1))) continue; if (used.includes(c.side)) continue;
      if (!phys.free(...clear(c.x, c.z, c.nx, c.nz, ground + 0.02, s.y1 + 2.1, 0.03, outOf(s) + 0.78, 0.5))) continue; // the way up
      if (!phys.free(...clear(c.x, c.z, c.nx, c.nz, ground + 0.02, ground + 2, 0.9, 2.1, 0.5))) continue; // room to walk up to it
      const roof = clear(c.x, c.z, -c.nx, -c.nz, s.y1 + 0.05, s.y1 + 2.1, 0.02, 1.7, 0.45); if (!phys.free(...roof, (q) => q.k === 'parapet')) continue; // room to step off
      const under = phys.ray({ x: c.x + c.nx * 0.6, y: ground + 0.5, z: c.z + c.nz * 0.6 }, { x: 0, y: -1, z: 0 }, 1.5); if (!under || Math.abs(under.p.y - ground) > 0.2) continue;
      used.push(c.side); gap(make(s, c.side, c.x, c.z, ground, s.y1)); }
  }
  // quick look-up by place
  const G = (C.ladderGrid = new Map()), c = 8; for (const l of C.ladders) { const k = Math.floor(l.x / c) * 4096 + Math.floor(l.z / c); G.has(k) ? G.get(k).push(l) : G.set(k, [l]); }
  C.laddersNear = (x, z, f) => { const i = Math.floor(x / c), j = Math.floor(z / c); for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const g = G.get(a * 4096 + b); if (g) for (const l of g) { const r = f(l); if (r) return r; } } return null; };
  return C.ladders;
}

// Launch pads: flat springs in the pavement and on low roofs. The strongest throw reaches the roof of the tallest building.
export function addPads(C, phys) {
  let near = true; C.pads = []; const top = Math.max(...C.secs.map((s) => s.y1)), R = rng(515);
  const put = (x, y, z, r = 1.1) => { if (C.pads.some((p) => Math.hypot(p.x - x, p.z - z) < (near ? 45 : 95))) return false; if (!phys.free(x - r - 0.5, y + 0.05, z - r - 0.5, x + r + 0.5, y + 6, z + r + 0.5) || !phys.free(x - 0.9, y + 6, z - 0.9, x + 0.9, top + 14, z + 0.9)) return false; if (C.zips.some((q) => { const dx = q.b.x - q.a.x, dz = q.b.z - q.a.z, t = Math.max(0, Math.min(1, ((x - q.a.x) * dx + (z - q.a.z) * dz) / (dx * dx + dz * dz))); return Math.hypot(q.a.x + dx * t - x, q.a.z + dz * t - z) < 1.6; })) return false; if (C.ladders.some((l) => Math.hypot(l.x - x, l.z - z) < 2.6)) return false;
    const hop = 26, p = { x, y, z, r, hop, max: top + 8 - y }; p.box = phys.addBox({ x0: x - r, y0: y, z0: z - r, x1: x + r, y1: y + 0.16, z1: z + r, k: 'pad', max: p.max, hop, pad: p }); C.pads.push(p); return true; };
  const by = [...C.blocks].sort((a, b) => Math.hypot(a.i - 4, a.j - 5) - Math.hypot(b.i - 4, b.j - 5)); const far = by.splice(12).map((b) => [R(), b]).sort((a, b) => a[0] - b[0]).map((a) => a[1]);
  // four round the start and the centre, the others all over the map
  for (const bl of [...by, ...far]) { if (C.pads.length >= 26) break; near = by.includes(bl); if (near && C.pads.length >= 4) continue;
    if (bl.lz) { for (let k = 0; k < 20; k++) { const a = R() * 6.28, d = R.f(14, 22); if (put(bl.lz.x + Math.cos(a) * d, 0.15, bl.lz.z + Math.sin(a) * d)) break; } continue; }
    let ok = false; for (let k = 0; k < 30 && !ok; k++) { const sd = R.i(0, 3), u = R.f(6, 58), o = 1.9; const [x, z] = sd === 0 ? [bl.ox + u, bl.oz - o] : sd === 1 ? [bl.ox + 64 + o, bl.oz + u] : sd === 2 ? [bl.ox + u, bl.oz + 64 + o] : [bl.ox - o, bl.oz + u]; ok = put(x, 0.15, z); }
    if (C.pads.length % 5 === 4) { const s = bl.secs.filter((q) => q.y0 === 0 && q.n > 2).sort((a, b) => a.n - b.n)[0]; if (s) for (let k = 0; k < 40; k++) if (put(R.f(s.x0 + 2.5, s.x1 - 2.5), s.y1, R.f(s.z0 + 2.5, s.z1 - 2.5))) break; } }
  near = true; for (const q of C.springs) put(...q);
  return C.pads;
}
