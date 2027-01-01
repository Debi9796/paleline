// Holes that explosions tear into buildings: whole window bays out of the outer walls, squares as large out of the floors. What breaks follows from the place of the blast alone, so it is the same on every screen.
// phys.js, plan.js and interior.js leave out what is gone. This file decides what goes, and draws what those three do not: the skin around a hole, its broken edges, the rubble, and the bare storey behind it as long as nobody is near.
import * as T from './lib/three.module.min.js';
import { MB } from './gfx/mb.js';
import { world as WM, facade, facadeOpen } from './gfx/mats.js';
import { FH } from './city.js';
import { plan, paneKey, hole, cut, harm, forget } from './plan.js';
import { T as TH } from './phys.js';
import { lin, COL } from './world.js';
import { hash } from './util.js';
const MAX = 40, IN = 1.2, RAW = lin([0.56, 0.55, 0.53]), RUST = lin([0.36, 0.26, 0.2]), R = Math.random, S = () => Math.random() - 0.5, DOWN = { x: 0, y: -1, z: 0 }, THRU = { pass: (b) => b.k === 'rail' || b.k === 'car' || b.k === 'lamp' || b.dead };
const over = (v, a, b) => Math.max(a - v, 0, v - b), near = (b, p) => Math.hypot(over(p.x, b[0], b[3]), over(p.y, b[1], b[4]), over(p.z, b[2], b[5]));
// the bay next to the hole at a corner of the building belongs to another side: [side, first or last bay] by side and end
const TURN = [[[3, 0], [1, 0]], [[0, 1], [2, 1]], [[3, 1], [1, 1]], [[0, 0], [2, 0]]], nb = (s, sd) => (sd % 2 ? s.nbz : s.nbx);
export class Holes {
  constructor(G) { this.G = G; this.list = []; this.scars = new Map(); this.hid = new Map(); }
  sec(key) { return this.G.city.secs[Math.floor(key / 128)]; }
  cell(s, i, j) { return [s.x0 + i * s.bw[0], s.z0 + j * s.bw[1], s.x0 + (i + 1) * s.bw[0], s.z0 + (j + 1) * s.bw[1]]; }
  // can this square of floor f fall? Not at the stairs, not half under a tower, not with something standing on the roof, and never where a mission or a race needs it
  loose(s, f, q) {
    const G = this.G, y = s.y0 + f * FH, hit = (c, m = 0) => c && q[0] < c.x1 + m && q[2] > c.x0 - m && q[1] < c.z1 + m && q[3] > c.z0 - m; if (hit(s.core, 0.1)) return false; const at = (a) => a && Math.abs(a.y - y) < 1 && hit({ x0: a.x, x1: a.x, z0: a.z, z1: a.z }, 1.5);
    if (at(G.home) || (G.race?.on && G.race.at.some(at)) || (this.keep ||= (G.missions?.list || []).flatMap((m) => [m.start, ...m.steps.map((t) => t.at)])).some(at)) return false; if (f < s.n) return true;
    for (const a of s.above) if (hit(a) && (q[0] < a.x0 || q[2] > a.x1 || q[1] < a.z0 || q[3] > a.z1 || hit(a.core, 0.1))) return false; const L = G.phys.gather(q[0], y + 0.02, q[1], q[2], y + 1, q[3]); for (let i = 0; i < L.n; i++) { const b = L.a[i]; if (b.ref?.k === b.k && !b.ref.b && b.k !== 'parapet' && b.k !== 'car') return false; } return true; }
  // ---- a blast at p that reaches r metres
  blast(p, r) {
    const G = this.G, ph = G.phys, reach = 1 + r * 0.13, bays = [], cells = [], fresh = [], rooms = new Map(), feel = (key, b) => { const a = rooms.get(key) || rooms.set(key, []).get(key); if (b) a.push(b); };
    for (const s of G.city.secs) {
      if (s.down || over(p.x, s.x0, s.x1) > reach || over(p.z, s.z0, s.z1) > reach || over(p.y, s.y0, s.y1) > reach) continue; const pf = Math.floor((p.y - s.y0) / FH); if (pf >= 0 && pf < s.n && p.x > s.x0 && p.x < s.x1 && p.z > s.z0 && p.z < s.z1) feel(s.id * 128 + pf);
      for (let f = Math.max(0, pf - 1); f <= Math.min(s.n, pf + 1); f++) { const y = s.y0 + f * FH;
        if (f < s.n) for (let sd = 0; sd < 4; sd++) { const ax = sd % 2, w = s.bw[ax], u = ax ? p.z - s.z0 : p.x - s.x0, n = sd === 0 ? p.z - s.z0 - TH / 2 : sd === 1 ? p.x - s.x1 + TH / 2 : sd === 2 ? p.z - s.z1 + TH / 2 : p.x - s.x0 - TH / 2; if (Math.abs(n) > reach) continue;
          for (let b = Math.max(0, Math.floor(u / w) - 1); b <= Math.min(nb(s, sd) - 1, Math.floor(u / w) + 1); b++) if (Math.hypot(n, over(u, b * w + IN, (b + 1) * w - IN), over(p.y - y, IN, FH - IN)) < reach) { const k = paneKey(s.id, sd, b, f); bays.push(k); feel(s.id * 128 + f); if (!ph.gone.has(k)) fresh.push(ax ? [sd === 1 ? s.x1 : s.x0, y + FH / 2, s.z0 + (b + 0.5) * w, sd] : [s.x0 + (b + 0.5) * w, y + FH / 2, sd === 2 ? s.z1 : s.z0, sd]); } }
        if (f > 0 && Math.abs(p.y - y) < reach) { const i0 = Math.floor((p.x - s.x0) / s.bw[0]), j0 = Math.floor((p.z - s.z0) / s.bw[1]); for (let i = Math.max(0, i0 - 1); i <= Math.min(s.nbx - 1, i0 + 1); i++) for (let j = Math.max(0, j0 - 1); j <= Math.min(s.nbz - 1, j0 + 1); j++) { const q = this.cell(s, i, j); if (Math.hypot(p.y - y + 0.15, over(p.x, q[0] + IN, q[2] - IN), over(p.z, q[1] + IN, q[3] - IN)) > reach || !this.loose(s, f, q)) continue; const key = s.id * 128 + f, id = i * 64 + j; cells.push([key, id, q]); if (!ph.cells.get(key)?.has(id)) fresh.push([(q[0] + q[2]) / 2, y, (q[1] + q[3]) / 2, 4]); for (const t of this.around(s, f, q)) { const under = t === key - 1; feel(t, [q[0], y - (under ? 0.9 : 0.05), q[1], q[2], y + (under ? -0.2 : 0.1), q[3]]); } } }
      } }
    if (!rooms.size || (!fresh.length && this.list.some((q) => Math.hypot(q.p.x - p.x, q.p.y - p.y, q.p.z - p.z) < 1))) return 0;
    // the oldest is mended first: one far away if there is one, but in a race always the same for all
    const old = new Set(); if (this.list.length >= MAX) { const me = G.player.p, i = G.race.on ? 0 : Math.max(0, this.list.findIndex((q) => Math.hypot(q.p.x - me.x, q.p.z - me.z) > 60)); for (const k of this.list.splice(i, 1)[0].rooms.keys()) old.add(k); }
    this.list.push({ p: { x: p.x, y: p.y, z: p.z }, r: r * 0.45, bays, cells, rooms }); this.apply([...old, ...rooms.keys()]); this.fly(p, fresh);
    // whoever stood on a floor that fell lands on the next one; they do not fall by themselves
    for (const f of G.foes?.list || []) if (f.h && !f.dead) { const o = f.h.pos, h = ph.ray({ x: o.x, y: o.y + 0.5, z: o.z }, DOWN, 60, THRU); if (h && o.y - h.p.y > 0.6) o.y = h.p.y; } return fresh.length; }
  // the storeys that touch a square of floor f: the one below, the one above, or the towers that stand on it
  around(s, f, q) { return [s.id * 128 + f - 1, ...(f < s.n ? [s.id * 128 + f] : s.above.filter((a) => q[0] >= a.x0 && q[2] <= a.x1 && q[1] >= a.z0 && q[3] <= a.z1).map((a) => a.id * 128))]; }
  // everything that is gone, worked out anew from the blasts that are still remembered; then these storeys are drawn again
  apply(keys) {
    const G = this.G, ph = G.phys, I = G.interiors, rooms = new Map(), all = new Set(keys); ph.gone.clear(); ph.cells.clear(); ph.floors.clear(); harm.clear();
    for (const q of this.list) { for (const k of q.bays) ph.gone.add(k); for (const [k, id, o] of q.cells) (ph.cells.get(k) || ph.cells.set(k, new Map()).get(k)).set(id, o); for (const [k, B] of q.rooms) { const a = rooms.get(k) || rooms.set(k, { q: [], B: [] }).get(k); a.q.push(q); a.B.push(...B); } }
    for (const [k, m] of ph.cells) { const s = this.sec(k), f = k & 127, h = s.core && (f < s.n || s.core.roof) && hole(s.core), a = [[s.x0, s.z0, s.x1, s.z1]]; if (h) cut(a, h); for (const o of m.values()) cut(a, o); ph.floors.set(k, a); }
    // furniture near a blast, on a floor that fell or hanging from it
    for (const [k, a] of rooms) { const go = (b) => a.q.some((q) => near(b, q.p) < q.r) || a.B.some((o) => b[0] < o[3] && b[3] > o[0] && b[1] < o[4] && b[4] > o[1] && b[2] < o[5] && b[5] > o[2]); harm.set(k, go); if (all.has(k)) { forget(k); plan(this.sec(k), k & 127).glass.forEach((g, i) => { if (go(g)) ph.brokenIn.add(k * 256 + i); }); } }
    // a hole also changes the edges of the ones above and below
    for (const k of keys) for (const n of [k - 1, k + 1]) if (n >> 7 === k >> 7 && this.scars.has(n)) all.add(n);
    for (const k of all) { forget(k); const a = I.on.get(k); if (a) { a.stale = true; I.panes(a); } if (I.job?.k === k) I.job = null; rooms.has(k) ? (I.bk ||= new Set()).add(k) : I.bk?.delete(k); this.scar(k, rooms.has(k)); }
    for (const bl of new Set([...all].map((k) => this.sec(k).bl))) this.bars(bl); }
  // the city as it was built, windows too: every race starts with the same one
  reset() { const G = this.G, ph = G.phys, I = G.interiors, k = [...new Set(this.list.flatMap((q) => [...q.rooms.keys()]))]; this.list = []; if (k.length) this.apply(k); ph.broken.clear(); ph.brokenIn.clear(); I.bk?.clear(); for (const a of I.on.values()) { a.stale = true; I.panes(a); } }
  // ---- drawing. A storey with a real floor in it hides the bare one
  show(s, f, on) { const a = this.scars.get(s.id * 128 + f); if (!a) return; a.on = on; if (a.skin) { const D = a.skin.geometry.attributes.iD; for (let i = 0; i < D.array.length; i += 4) D.array[i] = on ? 1 : 0; D.needsUpdate = true; a.open.userData.on = on ? 1 : 0; a.open.visible = on && !!this.G.pipe?.phone; } if (!on) a.bare ||= this.bare(s, f); if (a.bare) a.bare.visible = !on; }
  bare(s, f) { return MB.run(this.G.world.low, () => { const g = this.G.interiors.parts(s, f, true); for (;;) { const d = g.next(); if (!d.done) continue; const C = d.value.attributes.aC.array; for (let i = 0; i < C.length; i++) if (i % 4 < 3) C[i] *= 0.14; /* burnt, and so dark from afar */ return this.G.world.add(new T.Mesh(d.value, WM), { casc: 1 }); } }); }
  drop(a) { for (const m of [a.skin, a.open, a.rim, a.bare]) if (m) { this.G.scene.remove(m); m.geometry.dispose(); const c = this.G.world.casters, i = c.indexOf(m); if (i >= 0) c.splice(i, 1); } }
  scar(key, live) {
    const G = this.G, W = G.world, s = this.sec(key), f = key & 127, old = this.scars.get(key); if (old) { this.drop(old); this.scars.delete(key); for (const sd of old.sides) W.fold(s, f, sd, false); } if (!live) return;
    const a = { sides: [], on: !!G.interiors.on.get(key) }; this.scars.set(key, a); a.skin = this.skin(s, f, a.sides); if (a.skin) { a.open = W.add(new T.Mesh(a.skin.geometry, facadeOpen), { cast: false }); a.open.userData.phone = true; } for (const sd of a.sides) W.fold(s, f, sd, true);
    a.rim = MB.run(W.low, () => this.rim(s, f)); this.show(s, f, a.on); }
  // the sides of this storey that have a hole, bay by bay without the ones that are gone. The same shader draws them: all it needs is where on the side each corner lies
  skin(s, f, sides) {
    const G = this.G, gone = G.phys.gone, P = [], A = [[], [], [], []], I = []; for (let sd = 0; sd < 4; sd++) { const n = nb(s, sd), L = []; for (let b = 0; b < n; b++) if (gone.has(paneKey(s.id, sd, b, f))) L.push(b); if (!L.length) continue; sides.push(sd); const row = G.world.row(s, f, sd); let a = 0; for (const b of [...L, n]) { if (b > a) { const v = P.length / 3; P.push(a / n, 0, 0, b / n, 0, 0, b / n, 1, 0, a / n, 1, 0); for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) A[i].push(...row[i]); I.push(v, v + 1, v + 2, v, v + 2, v + 3); } a = b + 1; } }
    if (!sides.length || !I.length) return null; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(P.map(() => 0), 3)); 'ABCD'.split('').forEach((k, i) => g.setAttribute('i' + k, new T.Float32BufferAttribute(A[i], 4))); g.setIndex(I); g.boundingSphere = new T.Sphere(new T.Vector3((s.x0 + s.x1) / 2, s.y0 + (f + 0.5) * FH, (s.z0 + s.z1) / 2), Math.hypot(s.W, s.D, FH) / 2); return G.world.add(new T.Mesh(g, facade), { cube: true }); }
  // broken edges, bare steel, what is left of the roof, and rubble
  rim(s, f) {
    const G = this.G, ph = G.phys, W = G.world, g = new MB(3000), y = s.y0 + f * FH, gone = (sd, b, q = f) => ph.gone.has(paneKey(s.id, sd, b, q)), cells = (q) => ph.cells.get(s.id * 128 + q), skin = lin(s.col).map((v) => v * 0.45), low = W.low;
    for (let sd = 0; sd < 4; sd++) { const ax = sd % 2, w = s.bw[ax], n = nb(s, sd), o = ax ? s.z0 : s.x0, at = sd === 0 ? s.z0 : sd === 1 ? s.x1 : sd === 2 ? s.z1 : s.x0, d = sd === 0 || sd === 3 ? 1 : -1, pt = (u, v, k) => (ax ? [at + d * k, v, o + u] : [o + u, v, at + d * k]);
      for (let b = 0; b < n; b++) { if (!gone(sd, b)) continue; const c0 = b * w, seed = s.seed + sd * 7 + b * 131 + f * 977, slab = f + 1 <= s.n && !cells(f + 1)?.has(ax ? (sd === 1 ? s.nbx - 1 : 0) * 64 + b : b * 64 + (sd === 2 ? s.nbz - 1 : 0)), up = f + 1 < s.n ? gone(sd, b, f + 1) : f + 1 === s.n && !slab;
        const next = (e) => (b + (e ? 1 : -1) >= 0 && b + (e ? 1 : -1) < n ? gone(sd, b + (e ? 1 : -1)) : ((q) => gone(q[0], q[1] ? nb(s, q[0]) - 1 : 0))(TURN[sd][e])); const side = [next(0), next(1)];
        for (const e of [0, 1]) if (!side[e]) this.edge(g, (u, k, t) => pt(c0 + (e ? w - k : k), y + u, t), FH, seed + e, 0.05, 0.5, TH, skin, RAW);
        if (slab || !up) this.edge(g, (u, k, t) => pt(c0 + u, y + FH - k, t), w, seed + 2, slab ? 0.3 : 0.02, up ? 0.06 : 0.55, TH, skin, RAW, side);
        if (f === 0 || !gone(sd, b, f - 1)) this.edge(g, (u, k, t) => pt(c0 + u, y + k, t), w, seed + 3, 0.03, 0.42, TH, skin, RAW, side);
        for (let i = 0; i < (low ? 9 : 20); i++) { const h = hash(seed, i), k = hash(seed, i, 2), out = k < 0.45, q = pt(c0 + w * (0.05 + 0.9 * h), y + 1, out ? -0.25 - k * 4 : TH + (k - 0.45) * 4); this.stone(g, q, seed + i, h < 0.2 ? skin : RAW); } } }
    const C = cells(f + 1), y1 = y + FH; if (C) { if (f + 1 === s.n) { g.mat(s.bl.walled ? lin([0.40, 0.40, 0.38]) : COL.ROOF, 0.78, 0, 0, 'roof'); for (const r of s.roof.flatMap((q) => [...C.values()].reduce(cut, [q]))) g.box(r[0], y1 - 0.1, r[1], r[2], y1, r[3], 8); }
      for (const [id, q] of C) { const i = id >> 6, j = id & 63, seed = s.seed + id * 31 + f * 7, on = [i > 0 && !C.has(id - 64), j < s.nbz - 1 && !C.has(id + 1), i < s.nbx - 1 && !C.has(id + 64), j > 0 && !C.has(id - 1)], top = f + 1 === s.n ? COL.ROOF : RAW, X = q[2] - q[0], Z = q[3] - q[1];
        if (on[0]) this.edge(g, (u, k, t) => [q[0] + k, y1 - t, q[1] + u], Z, seed, 0.04, 0.5, 0.3, top, RAW); if (on[2]) this.edge(g, (u, k, t) => [q[2] - k, y1 - t, q[1] + u], Z, seed + 1, 0.04, 0.5, 0.3, top, RAW); if (on[3]) this.edge(g, (u, k, t) => [q[0] + u, y1 - t, q[1] + k], X, seed + 2, 0.04, 0.5, 0.3, top, RAW); if (on[1]) this.edge(g, (u, k, t) => [q[0] + u, y1 - t, q[3] - k], X, seed + 3, 0.04, 0.5, 0.3, top, RAW);
        for (let n = 0; n < (low ? 14 : 30); n++) this.stone(g, [q[0] - 0.5 + (X + 1) * hash(seed, n, 5), y1 - 0.5, q[1] - 0.5 + (Z + 1) * hash(seed, n, 6)], seed + n, RAW); } }
    return g.n ? W.add(new T.Mesh(g.geo(), WM), { casc: 1 }) : null; }
  // one torn edge: pt(along it, into the hole, through the thickness). lo to lo + more: how far it still stands out, more in the corners
  edge(g, pt, len, seed, lo, more, th, face, raw, free = []) {
    const n = Math.ceil(len / 0.42), E = [], F = (a, b, c, d) => g.quad(a, b, c, d).quad(d, c, b, a); for (let i = 0; i <= n; i++) { const u = (len * Math.max(0, Math.min(n, i + (i % n ? (hash(seed, i) - 0.5) * 0.7 : 0)))) / n, h = hash(seed, i, 9), c = Math.exp(-Math.min(free[0] ? 9 : u, free[1] ? 9 : len - u) * 2.6); E.push([u, lo + more * (h * h * 0.75 + c * 0.8 + 0.06), lo + more * (hash(seed, i, 4) * 0.4 + c * 0.7)]); }
    for (let i = 0; i < n; i++) { const [u, a, a2] = E[i], [v, b, b2] = E[i + 1], k = 0.7 + 0.45 * hash(seed, i, 3); g.mat(face, 0.85); F(pt(u, 0, 0.006), pt(v, 0, 0.006), pt(v, b, 0.006), pt(u, a, 0.006)); g.mat(raw.map((c) => c * k), 0.95); F(pt(u, a, 0.006), pt(v, b, 0.006), pt(v, b2, th), pt(u, a2, th)); F(pt(u, 0, th), pt(v, 0, th), pt(v, b2, th), pt(u, a2, th)); }
    g.mat(RUST, 0.7, 0.4); for (let u = 0.35 + hash(seed, 77) * 0.5; u < len - 0.3; u += 0.5 + hash(seed, Math.floor(u * 9)) * 0.9) { const h = hash(seed, Math.floor(u * 31)), t = th * (0.3 + 0.4 * h); g.tube(pt(u, 0, t), pt(u + (h - 0.5) * 0.3, lo + more * 0.5 + 0.25 + h * 0.45, t + (h - 0.4) * 0.35), 0.013, 0.011, 4, 0); } }
  // a lump that lies where it would fall to from q
  stone(g, q, seed, c) { const o = { x: q[0], y: q[1], z: q[2] }, h = this.G.phys.ray(o, DOWN, 90, THRU); if (!h || h.t < 0.02) return; const v = hash(seed, 11), r = 0.05 + v * v * v * 0.3, m = new T.Matrix4().makeRotationFromEuler(new T.Euler(v * 9, hash(seed, 12) * 6, hash(seed, 13) * 3)).setPosition(o.x, h.p.y + r * 0.35, o.z); g.m = m; g.mat(c.map((k) => k * (0.65 + 0.5 * v)), 0.95).box(-r, -r * 0.55, -r * 0.8, r, r * 0.55, r * 0.8); g.m = null; }
  // small things of the block that hung on a wall or lay on a roof that is gone (a bar with no length is not drawn)
  bars(bl) {
    const P = bl.kit?.geometry.attributes.iP; if (!P) return; const A = P.array, old = this.hid.get(bl.id) || [], now = []; for (const [i, l] of old) A[i + 3] = l; const B = [];
    for (const [k, a] of this.scars) { const s = this.sec(k), f = k & 127; if (s.bl !== bl) continue; const y = s.y0 + f * FH; for (const sd of a.sides) { const ax = sd % 2, w = s.bw[ax]; for (let b = 0; b < nb(s, sd); b++) if (this.G.phys.gone.has(paneKey(s.id, sd, b, f))) { const u = (ax ? s.z0 : s.x0) + b * w, n = sd === 0 ? s.z0 : sd === 1 ? s.x1 : sd === 2 ? s.z1 : s.x0, lo = n - (sd === 0 || sd === 3 ? 1.2 : 0.4), hi = n + (sd === 0 || sd === 3 ? 0.4 : 1.2); B.push(ax ? [lo, y, u - 0.1, hi, y + 3.75, u + w - 0.05] : [u - 0.1, y, lo, u + w - 0.05, y + 3.75, hi]); } } }
    const roofs = bl.secs.filter((s) => this.G.phys.cells.has(s.id * 128 + s.n)); if (B.length || roofs.length) for (let i = 0; i < A.length; i += 4) { const x = A[i], y = A[i + 1], z = A[i + 2], l = A[i + 3]; if ((l < 4.6 && B.some((b) => x > b[0] && x < b[3] && y > b[1] && y < b[4] && z > b[2] && z < b[5])) || roofs.some((s) => Math.abs(y - s.y1 + 0.1) < 1e-3 && s.roof.some((r) => Math.abs(r[0] - x) < 1e-3 && Math.abs(r[1] - z) < 1e-3))) { now.push([i, l]); A[i + 3] = 0; } }
    this.hid.set(bl.id, now); if (now.length || old.length) P.needsUpdate = true; }
  // ---- only for the eye: lumps that fly and lie about for a while, dust that rolls out, marks that went with the wall
  fly(p, fresh) {
    const F = this.G.fx, D = F.dec, M = D.instanceMatrix.array; for (let i = 0; i < D.count; i++) if (Math.hypot(M[i * 16 + 12] - p.x, M[i * 16 + 13] - p.y, M[i * 16 + 14] - p.z) < 3.5) M.fill(0, i * 16, i * 16 + 12); D.instanceMatrix.needsUpdate = true;
    for (const [x, y, z, sd] of fresh.slice(0, 9)) { const nx = sd === 1 ? 1 : sd === 3 ? -1 : 0, nz = sd === 0 ? -1 : sd === 2 ? 1 : 0, wall = sd < 4, l = Math.hypot(x - p.x, z - p.z) || 1; for (const e of wall ? [1, -1] : [0]) { const f = F.floorAt(x + nx * e * 1.6, y, z + nz * e * 1.6);
      for (let i = F.num(18); i > 0; i--) { const v = 2 + 7 * R(), u = S() * 3.4, h = wall ? S() * 3.4 : 0, q = 0.5 + 0.6 * R(); F.chip(x + (wall ? Math.abs(nz) * u : S() * 3.4), y + h, z + (wall ? Math.abs(nx) * u : u), nx * e * v + ((x - p.x) / l) * 2 + S() * 4, (wall ? 0 : -1) + 4 * R(), nz * e * v + ((z - p.z) / l) * 2 + S() * 4, 0.03 + 0.16 * R() ** 3, 6 + 7 * R(), [0.56 * q, 0.55 * q, 0.53 * q], f); }
      for (let i = F.num(5) + 2; i > 0; i--) F.puff(x + S() * 2, y + S() * 3, z + S() * 2, nx * e * (1 + 3 * R()) + S() * 2, R(), nz * e * (1 + 3 * R()) + S() * 2, 2.5 + 2.5 * R(), 0.9, 3.4 + 2 * R(), [0.66, 0.65, 0.63], 0.5, { drag: 1.6, g: 0.12, floor: f }); } } }
}
