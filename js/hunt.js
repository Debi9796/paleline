// After the race into the walled city: everyone against everyone and against the gang that lives there. Nobody comes back, the last one standing wins.
// Every screen moves the gang by itself. Who of them has fallen travels as bits that are only ever added, so all screens agree without anyone deciding.
// shortcut: how badly a gang member is hurt is not shared, two people have to wound the same one separately. Share it if that ever feels wrong
import { geo } from './guns.js';
import { LOOPS, inWalled } from './walled.js';
import { wrap, damp, rng } from './util.js';
const CREW = 12, GRACE = 30, LONG = 480, AWAY = 40, HANDS = ['smg', '', 'sawed', '', 'pistol', ''];
// the lanes as points three metres apart, each with the ones you can walk to
let net = null; const lanes = (ph) => (net ||= (() => {
  const N = []; for (const L of LOOPS) { const at = N.length, c = [[L.x0, L.z0], [L.x1, L.z0], [L.x1, L.z1], [L.x0, L.z1]]; c.forEach(([x, z], i) => { const [u, v] = c[(i + 1) % 4], n = Math.ceil(Math.hypot(u - x, v - z) / 3); for (let k = 0; k < n; k++) N.push({ x: x + ((u - x) * k) / n, y: 0.15, z: z + ((v - z) * k) / n, to: [] }); }); for (let i = at; i < N.length; i++) { const j = i + 1 < N.length ? i + 1 : at; N[i].to.push(j); N[j].to.push(i); } }
  N.forEach((a, i) => { for (let j = i + 1; j < N.length; j++) { const b = N[j]; if (Math.abs(a.x - b.x) < 3.4 && Math.abs(a.z - b.z) < 3.4 && !a.to.includes(j) && !ph.ray({ x: a.x, y: 1, z: a.z }, { x: (b.x - a.x) / 5, y: 0, z: (b.z - a.z) / 5 }, 5)) { a.to.push(j); b.to.push(i); } } }); return N;
})());
const near = (N, p) => { let b = 0, d = 1e9; N.forEach((q, i) => { const l = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (l < d) { d = l; b = i; } }); return b; };
export function path(ph, a, b) { const N = lanes(ph), s = near(N, a), e = near(N, b), from = new Map([[s, -1]]), Q = [s]; for (let h = 0; h < Q.length && !from.has(e); h++) for (const j of N[Q[h]].to) if (!from.has(j)) { from.set(j, Q[h]); Q.push(j); } if (!from.has(e)) return null; const P = []; for (let i = e; i >= 0; i = from.get(i)) P.unshift(N[i]); return P; }
export class Hunt {
  constructor(R) {
    this.R = R; this.mask = 0; this.away = 0; this.off = 0; const G = R.G, N = lanes(G.phys), roll = rng(R.cfg.id * 31 + 7), roofs = G.gangs.spots(); this.crew = [];
    for (let i = 0; i < CREW; i++) { let q = N[0]; for (let k = 0; k < 60; k++) { if (i % 4 === 3) { const s = roofs[Math.floor(roll() * roofs.length)]; q = { x: s.x0 + 1.5 + roll() * (s.x1 - s.x0 - 3), y: s.y1, z: s.z0 + 1.5 + roll() * (s.z1 - s.z0 - 3) }; } else q = N[Math.floor(roll() * N.length)]; if (G.gangs.fits(q.x, q.y, q.z) && !this.crew.some((f) => Math.hypot(f.home.x - q.x, f.home.z - q.z) < 12)) break; } const f = G.gangs.add(q.x, q.y, q.z, roll() * 6), w = HANDS[i % 6]; f.w = f.h.w = w; f.h.bare = !w; f.h.gun.geometry = geo(w || 'pistol'); f.crew = i; this.crew.push(f); }
  }
  get gang() { return this.crew.filter((f) => !f.dead).length; }
  // still in it. Someone who has not been heard of for twenty seconds is not
  alive(f) { return !f.off && f.hp > 0 && (f.bot || performance.now() - (f.net?.at ?? this.t0) < 20000); }
  get others() { return this.R.list.filter((f) => this.alive(f)); }
  kill(i) { const f = this.crew[i]; if (!f || (this.mask >> i) & 1) return; this.mask |= 1 << i; if (!f.dead) { f.dead = true; this.R.G.foes.fall(f); } this.R.next(); }
  merge(m) { for (let i = 0; i < CREW; i++) if ((m >> i) & 1) this.kill(i); }
  begin() { const R = this.R, G = R.G; if (G.player.dead) G.respawn(true); R.hunt = Math.max(0.1, R.T); this.t0 = performance.now(); R.k = 2; G.player.hp = 100; for (const f of R.list) if (f.bot) { if (f.dead) { f.wait = 0; f.h.over = null; } f.hp = 100; } G.audio?.ui('go'); G.hud.title('The hunt is on', 'The gang and everyone else. Nobody comes back, the last one standing wins.', true); R.next(); }
  update(dt) {
    const R = this.R, G = R.G, P = G.player, all = [R, ...R.list]; if (!R.first && all.some((f) => f.t)) R.first = R.T; if (!R.hunt) { if ((R.boss || !R.net) && R.first && (all.every((f) => f.t) || R.T - R.first > GRACE)) this.begin(); return; }
    if (P.dead && !this.off) this.off = R.T; for (const f of R.list) if (!f.off && !this.alive(f)) { f.off = R.T; R.next(); }
    if (R.T - R.hunt > AWAY && !P.dead && !inWalled(P.p.x, P.p.z, -12) && (this.away -= dt) <= 0) { this.away = 1; G.hud.toast('Back to the walled city, or you will not last', 1.5); P.hurt(6, 'away'); }
    const o = this.others; if (!R.done && ((this.off && !o.some((f) => !f.bot)) || (o.length + (this.off ? 0 : 1) < 2 && !this.gang) || R.T - R.hunt > LONG)) { R.done = true; R.over = 3.5; }
  }
  table() { const R = this.R; return [{ me: true, name: R.name(), off: this.off, color: 0 }, ...R.list.map((f) => ({ f, name: f.name, off: f.off || 0, color: f.color, bot: f.bot }))].sort((a, b) => (b.off || 1e9) - (a.off || 1e9)); }
  // the nearest one to go for, seen from here. Bots go for the gang first
  prey(p, but) { const R = this.R, P = R.G.player; let b = null, d = 1e9; const c = (q, t) => { const l = Math.hypot(q.x - p.x, (q.y - p.y) * 2, q.z - p.z) * (but && t.gang ? 0.4 : 1); if (l < d) { d = l; b = t; } }; if (but && !P.dead) c(P.p, P); for (const f of R.list) if (f !== but && this.alive(f)) c(f.pos, f); for (const f of this.crew) if (!f.dead) c(f.h.pos, f); return b; }
  // a bot on foot in the lanes, after whoever is closest. The host decides where it goes
  stalk(f, dt) {
    const R = this.R, G = R.G, p = f.pos, v = f.v.set(0, 0, 0); f.st = 'run'; if (f.dead) return; if (R.net && !R.boss) { const q = f.lane; if (q) { v.set((q.x - p.x) * 4, 0, (q.z - p.z) * 4).clampLength(0, 5); p.x = damp(p.x, q.x, 5, dt); p.y = damp(p.y, q.y, 9, dt); p.z = damp(p.z, q.z, 5, dt); } } else {
      if ((f.look = (f.look || 0) - dt) <= 0) { f.look = 1 + Math.random() * 0.5; const t = R.hunt ? this.prey(p, f) : null, q = (f.prey = t && (t.pos || t.h?.pos || t.p)); f.way = q && !(Math.hypot(q.x - p.x, q.z - p.z) < 10 && G.phys.sees({ x: p.x, y: p.y + 1.5, z: p.z }, { x: q.x, y: q.y + 1.2, z: q.z })) ? path(G.phys, p, q) : null; if (f.way?.length > 1) f.way.shift(); }
      const w = f.way?.[0]; if (w) { const x = w.x - p.x, z = w.z - p.z, l = Math.hypot(x, z), s = 4.6 * f.skill; if (l < 0.3) f.way.shift(); else { v.set((x / l) * s, 0, (z / l) * s); const m = Math.min(1, (s * dt) / l); p.x += x * m; p.z += z * m; p.y = damp(p.y, w.y, 8, dt); } } }
    const q = v.lengthSq() > 1 ? v : f.prey && { x: f.prey.x - p.x, z: f.prey.z - p.z }; if (q) f.yaw += wrap(Math.atan2(-q.x, -q.z) - f.yaw) * Math.min(1, dt * 6); if (R.hunt) R.shootBack(f, dt);
  }
  // a bot and one of the gang shoot at each other
  trade(f, g) { if (Math.random() < 0.3 && (g.hp -= 14) <= 0) this.kill(g.crew); if (Math.random() < 0.18) this.R.wound(f, 9, 'gang'); }
}
