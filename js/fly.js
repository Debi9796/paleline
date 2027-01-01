// Flying cars: how they rise, hang in the air, lean into a turn and come down. Getting in, the seat, the cameras and the knocks are those of every other car (drive.js); the bodies are built in traffic.js, with a lift ring in each corner where a wheel would be.
import { clamp, damp, smooth } from './util.js';
const TOP = 175, CLIMB = 13, HANG = 0.4, SIDE = 430, EAST = 590; // the highest they go, metres per second up and down, how high they hang over what is under them, and the edges of the world
// The highest thing under a flying car, at most `down` metres below it, and the lowest thing over it
export function under(D, c, down = 1.5) {
  const y = c.y || 0, w = c.t.w / 2 - 0.12, s = Math.sin(c.a), k = Math.cos(c.a), o = (D.gap ||= { floor: 0, roof: 0 }); o.floor = Math.max(0, D.G.traffic.ground(c.x, c.z)); o.roof = 1e9;
  for (let i = -1; i <= 1; i++) { const u = i * (c.hl - w), x = c.x + s * u, z = c.z + k * u, L = D.G.phys.gather(x - w, y - down, z - w, x + w, y + 3, z + w, (D.below ||= { a: [], n: 0, reset() { this.n = 0; return this; }, push: D.G.phys.L.push })); for (let j = 0; j < L.n; j++) { const b = L.a[j]; if (b.dead || b.off || b.ref?.car === c) continue; if (b.y1 <= y + 0.37) o.floor = Math.max(o.floor, b.y1); else if (b.y0 >= y + 1) o.roof = Math.min(o.roof, b.y0); } }
  return o;
}
export const aloft = (D, c) => (c.y || 0) - under(D, c).floor > 1.2;
// One step. I.up: 1 rise, -1 sink. Without a driver it comes down slowly by itself and stays where it lands. Returns the hardest knock
export function fly(D, c, dt, I, S, manned) {
  const n = Math.max(1, Math.ceil(dt * 120 - 0.01)), h = dt / n, box = D.gather(c, dt), g = under(D, c, 1.5 + Math.abs(c.vy || 0) * dt), s0 = c.vx, z0 = c.vz; let knock = 0; c.vy = c.vy || 0; c.w = c.w || 0; c.steer = damp(c.steer || 0, -I.steer * 0.4, 6, dt); c.slip = 0;
  c.gas = manned ? I.th || 0 : 0; c.lift = manned ? I.up || 0 : 0;
  const fast = Math.hypot(c.vx, c.vz), low = c.y - g.floor, up = I.up || 0, want = manned ? (up ? up * CLIMB : clamp((HANG - low) * 3, 0, 2)) : -5;
  c.vy = damp(c.vy, clamp(want, low < 6 ? -Math.max(1.2, low * 2.2) : -CLIMB, c.y > TOP - 8 ? Math.max(0, TOP - c.y) : CLIMB), up ? 2.2 : 3, dt);
  for (let i = 0; i < n; i++) {
    const s = Math.sin(c.a), k = Math.cos(c.a); let f = c.vx * s + c.vz * k, l = c.vx * k - c.vz * s; const on = manned && I.th ? (I.th > 0 ? S.A0 * I.th * Math.max(0, 1 - (f / S.top) ** 2) : S.A0 * 0.7 * I.th * Math.max(0, 1 + f / 9)) : 0;
    f += on * h; f *= Math.exp(-(manned ? 0.12 + 1.5 * I.br : low < 0.6 ? 5 : 0.9) * h); l *= Math.exp(-(manned ? 1.9 : 3) * h); if (!manned && low < 0.1 && Math.hypot(f, l) < 0.3) f = l = 0;
    c.w += (-I.steer * (1.5 - 0.65 * smooth(8, 40, fast)) - c.w) * (1 - Math.exp(-3.2 * h)); c.vx = f * s + l * k; c.vz = f * k - l * s; c.a += c.w * h; c.x += c.vx * h; c.z += c.vz * h; knock = Math.max(knock, D.meet(c, box)); c.v = f;
  }
  c.x = clamp(c.x, -SIDE, EAST); c.z = clamp(c.z, -SIDE, SIDE);
  c.y += c.vy * dt; if (c.y + c.t.h + 0.1 > g.roof) { c.y = Math.max(g.floor, g.roof - c.t.h - 0.1); c.vy = Math.min(0, c.vy); } if (c.y <= g.floor) { knock = Math.max(knock, -c.vy - 6); c.y = g.floor; c.vy = Math.max(0, c.vy); }
  const s = Math.sin(c.a), k = Math.cos(c.a), ax = ((c.vx - s0) * s + (c.vz - z0) * k) / dt; c.ax = damp(c.ax || 0, clamp(ax, -11, 9), 5, dt); c.al = damp(c.al || 0, clamp(c.v * c.w, -14, 14), 4, dt);
  // it leans forward to pull away, into a turn, and back a little to rise
  const z = c.tilt; if (z) { const free = smooth(0.1, 1, low); z.y = c.y + Math.sin(D.G.time * 1.7) * 0.025 * free; z.p = damp(z.p, (c.ax * 0.016 - c.vy * 0.009) * free, 5, dt); z.r = damp(z.r, (-c.al * 0.019 - c.w * 0.05) * free, 5, dt); } if (c.wy) c.wy.fill(c.y);
  return knock;
}
// a free flat spot on the roof near a place, big enough for a car
export function spotNear(G, p, from = 6, to = 20) {
  for (let r = from; r <= to; r += 1.5) for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r; if (!G.phys.free(x - 1.5, p.y + 0.15, z - 2.9, x + 1.5, p.y + 3, z + 2.9)) continue; let flat = true; for (const u of [-1.2, 1.2]) for (const v of [-2.6, 0, 2.6]) { const q = G.phys.ray({ x: x + u, y: p.y + 0.5, z: z + v }, { x: 0, y: -1, z: 0 }, 1); if (!q || Math.abs(q.p.y - p.y) > 0.12) flat = false; } if (flat) return { x, y: p.y, z, a: 0 }; } return null;
}
