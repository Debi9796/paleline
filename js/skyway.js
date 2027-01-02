// The switch to the full picture, told as part of the game instead of a picture that stands still. Somebody who starts while it is still being built sits in a flying taxi that circles the city by itself; when everything is ready it goes through the checkpoint in the clouds, and comes out into the full picture.
// On foot the eyes of the runner are brought up to date. Both are layers of the page that only move and fade: the browser does that on its own, also while the game itself is busy for seconds.
import { clamp, wrap } from './util.js';
import { CX, CZ } from './times.js';
const R = 246, HIGH = 146, KEYS = ['my', 'mx'];
const el = (c, ...k) => { const e = document.createElement('div'); e.className = c; e.append(...k); return e; };

export class Skyway {
  constructor(G) {
    this.G = G; this.auto = null; this.on = false; this.bar = el('bar'); this.word = el('word'); this.sub = el('sub'); this.head = el('head');
    this.el = el('gate', el('deep'), el('rings', ...Array.from({ length: 9 }, (_, i) => { const e = el('ring'); e.style.animationDelay = `${-i * 0.5}s`; return e; })), el('mist m1'), el('mist m2'), el('beam'), el('lids', el('lid up'), el('lid low')), el('dash'), el('say', this.head, this.word, el('rail', this.bar), this.sub)); this.el.hidden = true; document.body.append(this.el);
  }
  // is the full picture still to come?
  get due() { const G = this.G; return !!(G.growing || G.coming); }
  // a new run begins while it is being built: on the back of a taxi, high over the edge of the city
  begin() {
    const ok = this.seat(); if (this.G.hold) this.shut(); return ok;
  }
  seat() {
    const G = this.G, D = G.drive, c = G.traffic.flyers.find((q) => !q.inside && !q.dead && !q.sid); if (!this.due || !c || G.race.net || G.race.on || G.missions.cur || D.car) return false;
    const a = 2.5; c.x = CX + Math.cos(a) * R; c.z = CZ + Math.sin(a) * R; c.y = HIGH; c.a = a + Math.PI; c.vy = 0; G.player.place(c.x, c.y, c.z, 0); G.player.set('air'); if (!D.enter(c)) return false; D.in = 2; D.start = null; c.vx = Math.sin(c.a) * 18; c.vz = Math.cos(c.a) * 18; this.auto = { c, t: 0, told: 0 }; G.pipe.reset = G.pipe.cut = true; return true;
  }
  // the pilot of the taxi, until you touch the controls. Changes what the player's hands say (I)
  steer(dt, I) {
    const A = this.auto; if (!A) return; const G = this.G, D = G.drive, c = A.c; if (D.car !== c || G.mode !== 'play' || c.dead) { this.auto = null; return; } A.t += dt;
    if (A.t > 1 && (KEYS.some((k) => Math.abs(I[k] || 0) > 0.3) || I.jumpHeld || I.downHeld)) { this.auto = null; G.hud.toast('You have the controls', 2); return; }
    if (A.told === 0 && A.t > 1.5) { A.told = 1; G.hud.toast('Your taxi circles until the checkpoint is open. Steer, and it is yours.', 6); } if (A.told === 1 && !this.due && A.t > 4) { A.told = 2; G.hud.toast('The checkpoint is behind you. Take the controls, or jump.', 5); }
    const x = c.x - CX, z = c.z - CZ, r = Math.hypot(x, z) || 1, out = clamp((R - r) / 60, -0.9, 0.9), tx = -z / r + (x / r) * out, tz = x / r + (z / r) * out, want = Math.atan2(tx, tz), v = Math.hypot(c.vx, c.vz) || 1, go = v > 3, fx = go ? c.vx / v : Math.sin(c.a), fz = go ? c.vz / v : Math.cos(c.a), pass = (b) => b.ref?.car === c, wall = Math.min(...[[-2, 0], [0, 0], [2, 0], [0, -2.5]].map(([s, y]) => G.phys.ray({ x: c.x + fx * 4 - fz * s, y: c.y + 0.6 + y, z: c.z + fz * 4 + fx * s }, { x: fx, y: 0, z: fz }, 90, { pass })?.t ?? 1e3)), clear = wall > 89;
    I.mx = clamp(-wrap(want - c.a) * 1.7, -1, 1); I.my = wall < 38 ? (v > 1.5 ? -1 : 0) : v < (clear ? 21 : 9) ? 1 : 0; I.jumpHeld = !clear || c.y < HIGH - 3; I.downHeld = clear && c.y > HIGH + 5;
  }
  // the page closes over the picture. Resolves when nothing of it can be seen any more
  shut() {
    const G = this.G, sky = G.player.state === 'drive' && !!G.drive.car?.t.fly; if (this.on || G.mode !== 'play') return Promise.resolve(); this.on = true; clearTimeout(this.off); this.el.className = `gate ${sky ? 'sky' : G.player.state === 'drive' ? 'sky road' : 'eye'}${(G.set?.motion ?? 1) < 0.5 ? ' calm' : ''}`;
    [this.head.textContent, this.word.textContent, this.sub.textContent] = sky ? ['Concord airspace, gate 7', 'Checkpoint', 'Hold your course. Plates, hull and pilot are being read'] : G.player.state === 'drive' ? ['City limits, lane 2', 'Checkpoint', 'Hands on the wheel. Plates and driver are being read'] : ['Optics, build 2049', 'Recalibrating', 'New eyes in a moment. Stay where you are']; this.bar.style.transform = 'scaleX(.02)'; this.el.hidden = false; void this.el.offsetWidth; this.el.classList.add('on'); G.audio?.gate?.(true); return new Promise((k) => setTimeout(k, 850));
  }
  tell(f) { if (this.on) this.bar.style.transform = `scaleX(${clamp(f, 0.02, 1)})`; }
  // and opens on the new one, a few pictures after it is there
  open() { if (!this.on) return; this.on = false; this.tell(1); this.G.audio?.gate?.(false); setTimeout(() => this.el.classList.add('gone'), 350); this.off = setTimeout(() => { this.el.hidden = true; this.el.className = 'gate'; }, 1700); }
}
