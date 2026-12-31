// Elevators inside the tall buildings, two in every stair core. A cabin is a small room that looks the same on every floor, so while its doors are shut the ride
// is a change of floor: nothing has to move through the building, and every floor of the tower on its base can be reached.
import * as T from './lib/three.module.min.js';
import { MB } from './gfx/mb.js';
import { worldI } from './gfx/mats.js';
import { clamp, hash, smooth } from './util.js';
export const CAB = { at: [4.0, 5.6], w: 1.4, h: 2.3, d: 1.95 }; // from the corner of the core: left edges of the two doors, width, height, depth
const SHUT = 0.8, FH = 4;
// about seven in ten of the buildings with ten storeys or more. All parts standing on each other share one elevator
export function addCabins(C) {
  for (const s of C.secs) { if (s.base || s.bl.walled || s.bl.bustee) continue; const all = [s]; for (const q of all) { const a = q.above.filter((o) => o.core).sort((x, y) => y.n - x.n)[0]; if (a) all.push(a); } const L = all.filter((q) => q.core), stops = L.flatMap((q) => Array.from({ length: q.n }, (_, f) => ({ s: q, f }))); if (stops.length >= 10 && hash(s.seed, 9, 9) < 0.7) for (const q of L) q.lift = stops; }
}
export const floorOf = (q) => Math.round(q.s.y0 / FH) + q.f + 1;
const base = (q) => q.s.y0 + q.f * FH + (q.f === 0 && q.s.y0 === 0 ? 0.15 : 0);
export class Cabins {
  constructor(G) { this.G = G; this.open = new Map(); this.ride = null; this.here = null; this.to = null; const g = new MB(64); g.mat([0.44, 0.46, 0.48], 0.3, 0.8, 0, 'metal').box(-CAB.w / 4 + 0.004, 0, -0.02, CAB.w / 4 - 0.004, CAB.h, 0.02); this.mesh = new T.InstancedMesh(g.geo(), worldI, 160); this.mesh.frustumCulled = false; this.mesh.count = 0; G.world.add(this.mesh, { casc: 0 }); this.M = new T.Matrix4(); }
  // the cabin you stand in or in front of
  find() { const p = this.G.player.p; for (const a of this.G.interiors.on.values()) { const { s, f } = a; if (!s.lift) continue; const y = base(a); if (p.y < y - 0.6 || p.y > y + 1.5) continue; for (const i of [0, 1]) { const dx = p.x - s.core.x0 - CAB.at[i] - CAB.w / 2, dz = p.z - s.core.z0; if (Math.abs(dx) < 0.95 && dz > -2.2 && dz < CAB.d) return { s, f, i, in: dz > 0.12 && Math.abs(dx) < 0.7 }; } } return null; }
  // a friend stands in front of this one, or inside with the doors not yet shut
  friend(s, f, i) { return this.G.race.city && this.G.race.list.some((q) => { if (q.lift || q.st === 'drive') return false; const p = q.pos, y = base({ s, f }), dx = p.x - s.core.x0 - CAB.at[i] - CAB.w / 2, dz = p.z - s.core.z0; return Math.abs(p.y - y) < 1 && Math.abs(dx) < 0.95 && dz > -2.2 && dz < CAB.d; }); }
  // the wheel, or the buttons for the next weapon, choose the floor
  steer(I) { if (!this.here?.in || this.ride) return; const n = (I.next ? 1 : 0) - (I.prev ? 1 : 0); if (!n) return; I.next = I.prev = I.holster = false; const L = this.here.s.lift; this.to = clamp(this.to + n, 0, L.length - 1); this.G.audio?.ui('tick'); }
  prompt() { const h = this.here; if (!h?.in) return null; if (this.ride) return { text: 'Floor ' + this.ride.now, quiet: 1 }; const L = h.s.lift, at = L.findIndex((q) => q.s === h.s && q.f === h.f); return { text: this.to === at ? 'Choose a floor with the wheel' : `Ride to floor ${floorOf(L[this.to])}. The wheel chooses another`, go: this.to !== at && at }; }
  use(at) { const h = this.here, L = h.s.lift; this.ride = { from: at, to: this.to, i: h.i, t: 0, T: clamp(Math.abs(this.to - at) * 0.28, 1.6, 6), now: floorOf(L[at]) }; this.G.audio?.liftDoor?.(false, this.G.player.p); this.G.event('cabin', {}); }
  update(dt) {
    const G = this.G, P = G.player, p = P.p, r = this.ride, was = this.here; let h = (this.here = P.state === 'drive' ? null : this.find()); if (r && (!h?.in || P.dead)) this.ride = null;
    if (h && (!was?.in || was.s.lift !== h.s.lift) && h.in) { const L = h.s.lift, at = L.findIndex((q) => q.s === h.s && q.f === h.f); this.to = at > L.length / 2 ? 0 : L.length - 1; }
    if (this.ride && h) { const L = h.s.lift, c = h.s.core, x0 = c.x0 + CAB.at[r.i]; r.t += dt; const k = clamp((r.t - SHUT) / r.T); r.now = Math.round(floorOf(L[r.from]) + (floorOf(L[r.to]) - floorOf(L[r.from])) * smooth(0, 1, k)); p.x = clamp(p.x, x0 + 0.33, x0 + CAB.w - 0.33); p.z = clamp(p.z, c.z0 + 0.4, c.z0 + CAB.d - 0.33); if (r.t > SHUT && k < 1) { G.audio?.liftMotor?.(true, 9 * Math.sin(k * Math.PI)); G.shake = Math.max(G.shake || 0, 0.05); }
      if (k > 0.5 && !r.done) { r.done = true; const b = L[r.to], a = L[r.from]; p.x += b.s.core.x0 - a.s.core.x0; p.z += b.s.core.z0 - a.s.core.z0; p.y += base(b) - base(a); P.peak = p.y; P.ground = null; G.interiors.update(P, true); G.pipe.reset = true; this.here = h = { s: b.s, f: b.f, i: r.i, in: true }; }
      if (k >= 1) { this.ride = null; this.to = r.to; G.audio?.liftMotor?.(false, 0); G.audio?.liftDoor?.(true, p); G.audio?.ui('ok'); } }
    let n = 0; for (const a of G.interiors.on.values()) { const { s, f } = a; if (!s.lift) continue; for (const i of [0, 1]) { const id = (s.id * 128 + f) * 2 + i, me = h && h.s === s && h.f === f && h.i === i, want = (me && !this.ride) || (!(me && this.ride) && this.friend(s, f, i)) ? 1 : 0, o0 = this.open.get(id) || 0, o = clamp(o0 + (want ? dt : -dt) / SHUT); if (o) this.open.set(id, o); else this.open.delete(id); if (want && !o0) G.audio?.liftDoor?.(true, p); const e = 1 - 0.96 * smooth(0, 1, o), x = s.core.x0 + CAB.at[i] + CAB.w / 2; for (const sd of [-1, 1]) if (n < 160) this.mesh.setMatrixAt(n++, this.M.makeScale(e, 1, 1).setPosition(x + sd * (CAB.w / 2 - (CAB.w / 4) * e), base(a), s.core.z0 + 0.09)); } } this.mesh.count = n; this.mesh.visible = n > 0; this.mesh.instanceMatrix.needsUpdate = true;
  }
}
