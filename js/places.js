// What a place sounds like when nothing happens. Beds that never stop fade into each other as you move, each one played twice from different points, left and right, so that it lies around you. Over them single sounds from somewhere out there: a dog, a ship, a temple bell.
import { clamp, damp } from './util.js';
import { district } from './sea.js';
import { WALL } from './walled.js';
import { BUSTEE } from './bustee.js';
// the single sounds of a place: name, how many a minute, how loud, how far away, darker for what is behind houses, 1 by day, 2 by night, 3 always
const FAR = {
  basti: [['cycle', 3, 0.3, 9, 9000, 1], ['cooker', 1, 0.28, 16, 5000, 3], ['temple', 0.7, 0.34, 34, 4200, 3], ['sheet', 1.4, 0.26, 18, 3600, 1], ['dogFar', 1.6, 0.42, 30, 5000, 2], ['horn', 1.6, 0.2, 40, 2200, 1]],
  walled: [['cooker', 0.9, 0.24, 10, 3600, 3], ['sheet', 1.2, 0.22, 12, 2600, 3], ['creak', 2.4, 0.2, 7, 4000, 3], ['keys', 1.5, 0.16, 6, 6000, 3], ['dogFar', 0.9, 0.32, 24, 3000, 3], ['temple', 0.3, 0.22, 30, 3000, 1]],
  port: [['foghorn', 0.9, 0.5, 60, 4000, 3], ['creak', 1.6, 0.2, 9, 4000, 3]],
  city: [['siren', 0.45, 0.3, 60, 2600, 3], ['horn', 2.2, 0.2, 45, 2000, 1], ['dogFar', 0.7, 0.3, 40, 3000, 2]] };
const BEDS = ['amDay', 'amNight', 'amPort', 'amPortN', 'amWater', 'amRoom', 'amTin', 'amBasti', 'amWalled', 'amCrowd'];
const near = (v, lo, hi, m) => clamp(1 - Math.max(0, lo - v, v - hi) / m); // 1 inside, fading to 0 over m metres outside

export class Places {
  constructor(A) { this.A = A; this.on = {}; this.w = Object.fromEntries(BEDS.map((n) => [n, 0])); this.idle = {}; this.t = 0; this.fear = 0; this.place = 'city'; this.ready = false; }
  // how much of each bed belongs here: pure sums, no sound
  want(G) {
    const P = G.player.p, h = G.day?.h ?? 13, dark = clamp(h > 12 ? (h - 17.5) / 2.5 : (7 - h) / 2), high = clamp((P.y - 6) / 70), inside = this.A.inside(), x = P.x, z = P.z, w = this.w, out = (1 - 0.72 * inside) * (1 - 0.6 * high);
    const old = near(x, WALL.x0, WALL.x1, 30) * near(z, -WALL.z, WALL.z, 30), d = district(x, z), west = x < BUSTEE.x1 ? 1 : near(x, -1e9, BUSTEE.x1, 30) * near(z, -BUSTEE.z, BUSTEE.z, 30), sea = d === 'Open water' || d === 'Harbour' ? 1 : clamp((Math.abs(z) - BUSTEE.x1 * -1 + 60) / 60) * (1 - west), basti = west * (1 - sea), town = (1 - old) * (1 - basti) * (1 - 0.7 * sea), calm = 1 - 0.85 * this.fear, rain = G.wx?.rain || 0;
    w.amDay = 0.5 * town * (1 - dark) * out; w.amNight = (0.5 * town + 0.3 * basti + 0.25 * old) * dark * out; w.amPort = 0.5 * sea * (1 - dark) * out; w.amPortN = 0.5 * sea * dark * out; w.amWater = 0.55 * sea * clamp(1 - (P.y - 2) / 22) * (1 - inside);
    w.amRoom = 0.16 * inside; w.amBasti = 0.5 * basti * (1 - 0.65 * dark) * (1 - 0.5 * rain) * calm * out; w.amWalled = 0.55 * old * (1 - 0.25 * dark) * (1 - 0.55 * high) * calm * (1 - 0.3 * inside); w.amCrowd = 0.42 * clamp(1 - (Math.hypot(x - 41, z - 41) - 25) / 75) * (1 - 0.3 * rain) * calm * out;
    w.amTin = 0.5 * rain * (basti + 0.5 * old) * (P.y < 12 ? clamp(inside + (G.wx?.open && !G.wx.open(x, P.y + 1.9, z) ? 0.8 : 0.25)) : 0.3); this.dark = dark; this.place = old > 0.5 ? 'walled' : basti > 0.5 ? 'basti' : sea > 0.5 ? 'port' : 'city'; return w; }
  open(n) { const A = this.A, c = A.c, pair = [-0.8, 0.8].map((x) => { const p = c.createStereoPanner?.() || c.createGain(), r = A.bank.ring(n, p); if (!r) return null; if (p.pan) p.pan.value = x; p.connect(A.bed); return { r, p }; }); return pair[0] && pair[1] ? pair : null; }
  shut(n) { for (const { r, p } of this.on[n]) { r.end(); setTimeout(() => p.disconnect(), 200); } delete this.on[n]; }
  update(dt, G, set, go) {
    const A = this.A; if (!(this.ready ||= A.bank.has('amRoom'))) return; this.fear = damp(this.fear, G.peds?.calm > 25 ? 1 : 0, this.fear > 0.5 ? 0.12 : 4, dt); if ((this.t -= dt) > 0) return; const step = 0.25 - this.t; this.t = 0.25; const w = this.want(G), quiet = go * (G.mode === 'menu' ? 0.45 : 1);
    for (const n of BEDS) { const v = w[n] * quiet, q = this.on[n]; if (v > 0.004) { this.idle[n] = 0; const p = q || (this.on[n] = this.open(n)); if (!p) { delete this.on[n]; continue; } for (const { r } of p) set(r.g.gain, v, 0.7); } else if (q) { for (const { r } of q) set(r.g.gain, 0, 0.5); if ((this.idle[n] += step) > 5) this.shut(n); } }
    if (go && G.mode !== 'menu') for (const [n, many, g, far, lp, when] of FAR[this.place]) if (when & (this.dark > 0.5 ? 2 : 1) && Math.random() < (many / 60) * step * (1 - 0.9 * this.fear)) this.call(G, n, g, far, lp);
  }
  // somewhere out there, never in front of your feet
  call(G, n, g, far, lp) { const P = G.player.p, a = Math.random() * 6.283, d = far * (0.7 + 0.6 * Math.random()); this.A.hit(n, { p: { x: P.x + Math.cos(a) * d, y: Math.max(2, P.y * 0.6), z: P.z + Math.sin(a) * d }, r: far * 6, g: g * (1 + d * 0.06), lp: lp * (1 - 0.5 * this.A.inside()), vary: 0.06, dest: this.A.bed }); }
}
