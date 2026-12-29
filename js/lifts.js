// Elevators on the outside of the towers: a closed cabin with sliding doors on two sides, in a shaft that is shut at every stop.
// Stop 0 is the bottom, where you get in from the street side. Stop 1 is the roof, where the doors on the tower side open.
import { clamp } from './util.js';
import { moveLift, nearRope, showFloor, leaves, DOOR, POST } from './fixtures.js';
import { brake } from './zips.js';
import { U } from './gfx/mats.js';
const W = DOOR.w, H = DOOR.h, OPEN = 0.85, SHUT = 1.05, STAY = 2.4; // seconds to open, to close, and to wait before closing
const ease = (t) => t * t * (3 - 2 * t);
export class Lifts {
  constructor(G) {
    this.G = G; this.ride = null; const add = (l, d) => { const b = { k: 'lift', lift: l, vx: 0, vz: 0, d, x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0 }; this.seat(l, b, 0); return b; };
    for (const l of G.city.lifts) {
      l.o = l.side === 1 ? 1 : -1; Object.assign(l, { gap: 0, gapOut: 0, gapIn: 0, open: 0, hold: 0, land: [0, 0], pit: [0, 0], want: 0 }); const two = (f) => [f(-1), f(1)], z2 = (z, a, b) => (z > 0 ? [a, b] : [-b, -a]);
      // [x0, y0, z0, x1, y1, z1] around the cabin: floor, roof, two glass sides, and for each door side two fixed panels and the beam
      l.box = [[-1.45, -0.12, -1.45, 1.45, 0, 1.45], [-1.45, 2.5, -1.45, 1.45, 2.75, 1.45], [-1.45, 0, 1.36, 1.45, 2.5, 1.45], [-1.45, 0, -1.45, 1.45, 2.5, -1.36]]; for (const s of [-1, 1]) { const x = s > 0 ? [1.3, 1.45] : [-1.45, -1.3]; for (const z of [-1, 1]) { const q = z2(z, W, 1.4); l.box.push([x[0], 0, q[0], x[1], 2.5, q[1]]); } l.box.push([x[0], H, -W, x[1], 2.5, W]); } l.box = l.box.map((d) => add(l, d));
      // eight leaves in the order of leaves(): cabin out, cabin in, bottom landing, top landing
      l.leaf = Array.from({ length: 8 }, (_, i) => add(l, [-0.05, 0, -W / 2, 0.05, H, W / 2, i]));
      // the fixed fronts at the stops, the glass round the bottom one, the sill at the top and the call buttons
      for (const y of [l.y0, l.y1]) { const s = y === l.y0 ? 1 : -1, fix = [...two((z) => { const q = z2(z, W, 1.7); return [1.6, 0, q[0], 1.74, 2.8, q[1]]; }), [1.6, H, -W, 1.74, 2.8, W], [POST[0] - 0.08, 0, POST[1] - 0.1, POST[0] + 0.08, 1.12, POST[1] + 0.1]]; if (s > 0) fix.push([-1.74, 0, 1.56, 1.6, 2.8, 1.7], [-1.74, 0, -1.7, 1.6, 2.8, -1.56]); else fix.push([1.46, -0.12, -1.4, 1.8, 0, 1.4]); for (const d of fix) { const b = add(l, s > 0 ? d : [-d[3], d[1], -d[5], -d[0], d[4], -d[2]]); this.seat(l, b, y); G.phys.addBox(b); } }
      this.put(l); for (const b of l.box) G.phys.addBox(b); for (const b of l.leaf) { const z = [b.z0, b.z1]; b.z0 = l.z - 1.5; b.z1 = l.z + 1.5; G.phys.addBox(b); [b.z0, b.z1] = z; }
    }
  }
  seat(l, b, y) { const d = b.d, o = l.o; b.x0 = l.x + (o > 0 ? d[0] : -d[3]); b.x1 = l.x + (o > 0 ? d[3] : -d[0]); b.y0 = y + d[1]; b.y1 = y + d[4]; b.z0 = l.z + (o > 0 ? d[2] : -d[5]); b.z1 = l.z + (o > 0 ? d[5] : -d[2]); }
  put(l) { for (const b of l.box) this.seat(l, b, l.y); const q = leaves(l); l.leaf.forEach((b, i) => { b.x0 = q[i * 3] - 0.05; b.x1 = b.x0 + 0.1; b.y0 = q[i * 3 + 1]; b.y1 = b.y0 + H; b.z0 = q[i * 3 + 2] - W / 2; b.z1 = b.z0 + W; }); }
  inside(l, p) { return Math.abs(p.x - l.x) < 1.42 && Math.abs(p.z - l.z) < 1.42 && p.y > l.y - 0.4 && p.y < l.y + 2.3; }
  // the stop the cabin stands at, or -1 between stops
  stop(l) { return l.v !== 0 ? -1 : Math.abs(l.y - l.y0) < 0.02 ? 0 : Math.abs(l.y - l.y1) < 0.02 ? 1 : -1; }
  near(p) { for (const l of this.G.city.lifts) { if (this.inside(l, p)) return { l, in: true }; const dx = Math.abs(p.x - l.x), dz = Math.abs(p.z - l.z); if (dx < 4.4 && dz < 3.2 && !(dx < 1.5 && dz < 1.5)) for (const y of [l.y0, l.y1]) if (Math.abs(p.y - y) < 1.2) return { l, y, in: false }; } return null; }
  // the button under your finger: the one on the post at a stop, or one of the two lit ones on the panel in the cabin. Where it is and which way it faces
  button(q) { const l = q.l; if (q.in) { const up = Math.abs(l.y - l.y1) >= Math.abs(l.y - l.y0); return { p: { x: l.x - 1.256 * l.o, y: l.y + (up ? 1.3 : 0.96), z: l.z + (up ? 1.06 : 0.96) * l.o }, n: { x: l.o, y: 0, z: 0 } }; } const s = q.y === l.y0 ? l.o : -l.o; return { p: { x: l.x + (POST[0] + 0.086) * s, y: q.y + 0.96, z: l.z + POST[1] * s }, n: { x: s, y: 0, z: 0 } }; }
  use(q) { this.G.body?.touch?.({ ...this.button(q), kind: 'press' }); const l = q.l, to = q.in ? (Math.abs(l.y - l.y1) < Math.abs(l.y - l.y0) ? l.y0 : l.y1) : q.y; if (to === l.to) return; l.to = to; this.G.event('lift', l); }
  label(q) { const l = q.l; if (l.v !== 0 || l.to !== l.y) return null; if (q.in) return Math.abs(l.y - l.y1) < 1 ? 'Ride down' : 'Ride to the top'; return Math.abs(l.y - q.y) < 0.2 ? null : 'Call the elevator'; }
  // ---- every step
  update(dt) {
    const G = this.G, P = G.player, p = P.p, a = G.audio; this.ride = null; let hum = null, close = null, cd = 24;
    if (P.state === 'zip') brake(P, dt);
    for (const l of G.city.lifts) {
      const dx = (p.x - l.x) * l.o, dz = p.z - l.z, far = Math.abs(dx) + Math.abs(dz), inn = far < 4 && this.inside(l, p); if (inn) this.ride = l;
      if (far < cd && (Math.abs(p.y - l.y) < 12 || Math.abs(p.y - l.y0) < 12 || Math.abs(p.y - l.y1) < 12)) { cd = far; close = l; }
      if (far > 12 && l.v === 0 && l.to === l.y && l.gap === 0 && l.land[0] === 0 && l.land[1] === 0) continue;
      const g0 = l.gap, c0 = l.land[0], c1 = l.land[1]; this.doors(l, dt, dx, dz, inn); let moved = g0 !== l.gap || c0 !== l.land[0] || c1 !== l.land[1]; const v0 = l.v;
      if (l.gap === 0 && l.to !== l.y) { this.travel(l, dt, inn, dx, dz); moved = true; }
      if (l.v !== 0 && (inn || far < 26)) hum = hum && this.ride !== l ? hum : l; if (v0 !== 0 && l.v === 0) l.hold = STAY + 0.8;
      if (moved) { this.put(l); if (G.world) moveLift(G.world, l); }
    }
    if (hum) a?.liftMotor?.(true, Math.abs(hum.v)); else if (this.hum) a?.liftMotor?.(false, 0); this.hum = hum; if (G.world) this.show(this.ride || close);
  }
  // open for whoever stands in front or wants out, wait a little, shut. A person in the gap always opens them again
  doors(l, dt, dx, dz, inn) {
    const G = this.G, P = G.player, p = P.p, at = this.stop(l), go = l.to !== l.y, level = (y) => p.y > y - 0.5 && p.y < y + 2.1, gapAt = (y, q) => level(y) && Math.abs(dz) < W + 0.32 && q > 0.98 && q < 2.05;
    let want = 0; if (at >= 0) { const q = at ? -dx : dx, block = gapAt(l.y, q);
      if (block && go && inn && P.state === 'ground') { p.x -= (at ? -1 : 1) * l.o * 1.3 * dt; } // you asked to ride from the doorway: one step in
      if (block) { want = 1; l.hold = Math.max(l.hold, 0.5); } else if (go) l.hold = 0; else if (!inn && level(l.y) && q > 1.5 && q < 4.3 && Math.abs(dz) < 2.7) { want = 1; l.hold = STAY; } else if (inn && q > 0.6) { want = 1; l.hold = STAY; } else { l.hold -= dt; want = l.hold > 0 ? 1 : 0; }
      if (want !== l.want) { l.want = want; if (want ? l.open < 1 : l.open > 0) { G.event('liftDoor', { l, open: !!want }); G.audio?.liftDoor?.(!!want, { x: l.x + (at ? -1.5 : 1.5) * l.o, y: l.y + 1.1, z: l.z }); } }
      l.open = clamp(l.open + (want ? dt / OPEN : -dt / SHUT)); }
    l.gap = ease(l.open); l.gapOut = at === 0 ? l.gap : 0; l.gapIn = at === 1 ? l.gap : 0;
    // landing doors go with the cabin. Without it they stay shut, unless somebody is stuck behind them
    for (const i of [0, 1]) { if (at === i) { l.land[i] = l.gap; l.pit[i] = l.open; continue; } const y = i ? l.y1 : l.y0, q = i ? -dx : dx, stuck = l.gap === 0 && ((!inn && level(y) && Math.abs(dz) < 1.6 && q > -1.75 && q < 1.55) || (l.pit[i] > 0 && gapAt(y, q))); l.pit[i] = clamp(l.pit[i] + (stuck ? dt / OPEN : -dt / SHUT)); l.land[i] = ease(l.pit[i]); }
  }
  travel(l, dt, inn, dx, dz) {
    const P = this.G.player, d = l.to - l.y, foot = !inn && Math.abs(dx) < 1.75 && Math.abs(dz) < 1.75, under = foot && d < 0 && P.p.y < l.y && P.p.y > l.y - 3.4, top = foot && P.state === 'ground' && P.p.y > l.y + 2.4 && P.p.y < l.y + 3.2;
    const want = Math.sign(d) * Math.min(under ? 0 : 11, Math.sqrt(2 * 3.4 * Math.abs(d)) + 0.05); if (l.v * d < 0) l.v = 0; l.v = Math.abs(l.v) >= Math.abs(want) ? want : l.v + Math.sign(d) * Math.min(3.2 * dt, Math.abs(want) - Math.abs(l.v));
    let y = l.y + l.v * dt; if (Math.abs(l.to - y) < 0.012 || (l.to - l.y) * (l.to - y) <= 0) { y = l.to; l.v = 0; this.G.event('liftStop', l); } const dy = y - l.y; l.y = y;
    if (inn && (P.state === 'ground' || P.state === 'roll' || P.state === 'slide' || P.p.y < y + 0.02)) { P.p.y = Math.max(y, P.state === 'ground' ? y : P.p.y + dy); P.peak = P.p.y; if (P.state === 'air' && P.v.y < 0) P.set('ground'); } else if (top) { P.p.y = y + 2.75; P.peak = P.p.y; }
  }
  // what is only drawn: floor numbers of the elevator you are at, its light after dark, and the strands of the rope next to you
  show(l) {
    const G = this.G, floor = l ? Math.max(1, Math.round((l.y - 0.15) / 4) + 1) : 0, way = l ? Math.sign(l.v) : 0; if (l !== this.shown || (l && (floor !== this.floor || way !== this.way || l.v !== 0 || this.gapS !== l.gap))) { showFloor(G.world, l, floor, way); this.shown = l; this.floor = floor; this.way = way; this.gapS = l?.gap; }
    // one lamp in the cabin and one under the canopy where you stand, once it gets dark
    const n = clamp(Math.max((G.day?.night || 0) * 1.3, U.uLamp.value / 4.4, (G.wx?.storm || 0) * 0.4)), on = l && n > 0.05, lamps = (this.lamps ||= [0, 1].map(() => ({ c: [0.9, 0.95, 1], T: 1 })));
    lamps.forEach((L, k) => { if (!on) { L.t = 0; return; } const up = Math.abs(G.player.p.y - l.y1) < Math.abs(G.player.p.y - l.y0); L.x = l.x + (k ? (up ? -2.3 : 2.3) * l.o : 0); L.y = k ? (up ? l.y1 : l.y0) + 2.5 : l.y + 2.2; L.z = l.z; L.r = k ? 6 : 5.5; L.i = (k ? 2 : 5) * n; L.t = 1; if (!G.lights.includes(L)) G.lights.push(L); });
    nearRope(G.world, G.view?.position || G.player.p);
  }
}
