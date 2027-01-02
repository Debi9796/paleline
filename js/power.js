// The electricity of the city. In a storm a stroke can take it all down: signs, windows, lamps, and the music with them, until it comes back stuttering. And some nights are simply darker than others: no moon to speak of, street lamps and most windows out, haze, and the neon alone to see by.
import { U } from './gfx/core.js';
import { lerp, smooth, damp } from './util.js';
const DARK_NIGHTS = 0.4; // so many of all nights

export class Power {
  constructor(G) { this.G = G; this.off = 0; this.t = 0; this.T = 0; this.rest = 90; this.gloom = 0; this.want = 0; this.was = false; }
  // the current fails for so many seconds
  cut(sec) { if (this.T) return; this.T = sec; this.t = 0; this.back = false; this.G.audio?.current?.(false); }
  // a stroke of lightning came down. Not every one finds the grid, and never twice in a row
  struck() { if (!this.T && this.rest <= 0 && Math.random() < 0.3) this.cut(24 + Math.random() * 22); }
  update(dt) {
    const n = this.G.day.night > 0.05; if (n && !this.was) this.want = Math.random() < DARK_NIGHTS ? 1 : 0; this.was = n; this.gloom = damp(this.gloom, n ? this.want : 0, 0.12, dt); if (!this.T) { this.rest -= dt; this.off = 0; return; }
    this.t += dt; const a = this.t, e = this.T - this.t, calm = (this.G.set?.motion ?? 1) < 0.5; if (e < 1.6 && !this.back) { this.back = true; this.G.audio?.current?.(true); }
    // two dips, then nothing; at the end two tries, then light. With less motion it only fades
    this.off = calm ? Math.min(smooth(0, 0.8, a), smooth(0, 1.2, e)) : a < 0.5 ? (a < 0.09 || (a > 0.2 && a < 0.27) ? 1 : 0.25) : e < 1.6 ? (e > 1.35 || (e < 1.15 && e > 0.55) ? 1 : 0.12) : 1; const dark = a > 0.5 && e > 0.55; if (dark !== !!this.seen) { this.seen = dark; this.G.pipe.cubeN = 0; } /* windows mirror the city, so their picture of it is taken again */ if (e <= 0) { this.T = 0; this.off = 0; this.rest = 260; }
  }
  // called at the end of Day.apply
  light(day) {
    const g = this.gloom * day.night, b = this.off, k = (1 - 0.72 * g) * (1 - 0.5 * b * Math.max(day.night, 0.3)); U.uPow.value.set(1 - b, (1 - b) * (1 - 0.72 * g), (1 - 0.34 * g) * (1 - 0.45 * b * day.night)); if (k > 0.999) return;
    U.uSunC.value.multiplyScalar(1 - 0.8 * g); for (const n of ['uAmbZ', 'uAmbH', 'uAmbB']) U[n].value.multiplyScalar(k); U.uLamp.value *= (1 - b) * lerp(1, 0.07, g);
  }
}
