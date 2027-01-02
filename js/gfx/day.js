// Time of day: sun and moon paths, and the colour of the light they give, from the same air model the sky shader uses.
import * as T from '../lib/three.module.min.js';
import { U } from './mats.js';
import { mist } from './fog.js';
import { SKY } from './clouds.js';
import { clamp, lerp, smooth, PI } from '../util.js';
const BR = [5.8e-6, 13.5e-6, 33.1e-6], BM = 6e-6, BO = [0.65e-6, 1.881e-6, 0.085e-6];
function transmit(y) { const e = Math.max(y, -0.04) + 0.15 * Math.pow(93.885 - Math.acos(clamp(y, -1, 1)) * 57.2958 > 0.1 ? 93.885 - Math.acos(clamp(y, -1, 1)) * 57.2958 : 0.1, -1.253); const m = 1 / Math.max(e, 0.012); return [0, 1, 2].map((i) => Math.exp(-(BR[i] * 8000 + BM * 1.1 * 1200 * 0.8 + BO[i] * 15000 * 0.6) * Math.min(m, 38))); }
const bell = (h, a, b, w) => smooth(a - w, a + w, h) * (1 - smooth(b - w, b + w, h));
// what dawn and dusk do to the light: colour of the low sun, of the sky overhead and of the sky near the horizon
const DAWN = { sun: [1.30, 0.93, 0.70], top: [0.20, 0.34, 0.60], low: [0.86, 0.62, 0.70] }, DUSK = { sun: [1.55, 0.74, 0.27], top: [0.18, 0.19, 0.50], low: [0.88, 0.42, 0.44] };
const LAMP_TIME = 7; // seconds from the first street lamp to the last
export class Day {
  constructor() { this.h = 8.1; this.len = 840; this.run = true; this.sun = new T.Vector3(); this.moon = new T.Vector3(); this.key = new T.Vector3(); this.dirty = true; this.lastH = -9; this.phase = 'day'; this.lampOn = 0; this.dt = 1; }
  // Real seconds for one hour of the clock. Dawn and dusk take their time, the middle of the day and the night go faster
  pace(h) { return lerp(lerp(20, 36, bell(h, 6.4, 18.2, 0.6)), 64, Math.max(bell(h, 5.1, 7.3, 0.5), bell(h, 17.1, 19.5, 0.5))) * (this.len / 840); }
  // hours 6 to 18.5 are daylight, the rest is moonlight
  update(dt) { this.dt = dt; if (this.run) { this.h += dt / this.pace(this.h); if (this.h >= 24) this.h -= 24; } this.apply(); }
  apply() { const h = this.h; const d = (h - 6) / 12.5, a = d * PI, tilt = 0.58; const path = (a, o, t) => o.set(Math.cos(a), Math.sin(a) * Math.cos(t), Math.sin(a) * Math.sin(t)).normalize(); path(a, this.sun, tilt); const hn = h < 12 ? h + 24 : h, m = ((hn - 18.1) / 12.4) * PI; path(m, this.moon, -0.42); this.moon.y = Math.max(this.moon.y, -1);
    const sy = this.sun.y, tr = transmit(sy), up = smooth(-0.035, 0.05, sy), night = smooth(0.06, -0.14, sy); this.night = night; this.up = up; const E = 11; const sc = tr.map((t) => t * E * up);
    // the moon takes over only after the last sunlight is gone, so the shadows never jump from one to the other
    const mu = smooth(-0.02, 0.22, this.moon.y) * smooth(-0.045, -0.22, sy), mc = [0.66, 0.79, 1.0].map((c) => c * 1.45 * mu);
    // tw: how far into dawn or dusk it is. It is nothing at all from about half past seven to five in the afternoon
    const tw = smooth(-0.27, -0.03, sy) * (1 - smooth(0.05, 0.33, sy)), am = h < 12, K = am ? DAWN : DUSK, left = 0.07 + 0.93 * smooth(-0.24, 0.08, sy); this.phase = tw > 0.12 ? (am ? 'dawn' : 'dusk') : sy > 0 ? 'day' : 'night'; this.tw = tw; U.uTwi.value.set(am ? tw : 0, am ? 0 : tw, left, 0);
    if (tw > 0) { const l = sc[0] * 0.3 + sc[1] * 0.6 + sc[2] * 0.1, q = tw * (am ? 0.72 : 0.5), up2 = 1 + 0.25 * tw; for (let i = 0; i < 3; i++) sc[i] = lerp(sc[i], l * K.sun[i], q) * up2; }
    const useSun = sy > -0.04 && up > 0.01; (useSun ? this.key.copy(this.sun) : this.key.copy(this.moon)); const c = useSun ? sc : mc; U.uSun.value.copy(this.key); if (this.key.y < 0.03) { this.key.y = 0.03; U.uSun.value.copy(this.key).normalize(); } U.uSunC.value.set(...c); U.uSunD.value.copy(this.sun); U.uMoonD.value.copy(this.moon); U.uNight.value = night;
    // sky irradiance: fits to the shader's scattering, from low sun to noon
    const t2 = smooth(-0.16, 0.12, sy), hi = smooth(0.0, 0.5, sy); const z = [lerp(0.18, 1.12, hi), lerp(0.27, 1.75, hi), lerp(0.48, 2.80, hi)].map((v) => v * t2), hz = [lerp(0.76, 1.86, hi), lerp(0.68, 2.22, hi), lerp(0.74, 2.52, hi)].map((v) => v * t2 * lerp(0.75, 1, hi)); const nz = [0.068, 0.092, 0.135], nh = [0.090, 0.112, 0.145]; const k = night * (0.55 + 0.45 * mu);
    if (tw > 0) for (let i = 0; i < 3; i++) { z[i] = lerp(z[i], K.top[i] * 1.15 * left, tw * 0.75); hz[i] = lerp(hz[i], K.low[i] * 0.95 * left, tw * 0.75); }
    U.uAmbZ.value.set(...z.map((v, i) => v + nz[i] * k * 3.0)); U.uAmbH.value.set(...hz.map((v, i) => v + nh[i] * k * 3.0)); const alb = 0.52, sb = Math.max(this.key.y, 0) * 0.55 + 0.16; // light thrown back by pale streets and walls
    U.uAmbB.value.set(...c.map((v, i) => v * sb * alb + (z[i] + hz[i]) * 0.10 + nh[i] * k * 0.3 + night * [0.05, 0.045, 0.04][i])); { const S = SKY; S.sun.copy(this.sun); S.moon.copy(this.moon); S.day = useSun; S.h = h; S.tw = tw; S.c = c; } this.sunlit = useSun ? up : 0; this.dark = sy < 0.10; this.wx?.light(this); mist(this, this.wx); this.lamps(); this.power?.light(this); }
  // Street lamps come on one after another at dusk, or when the weather makes the day dark, and go out the same way at dawn. After a jump of the clock they are simply on or off
  lamps() { const want = this.dark ? 1 : 0, jump = Math.abs(this.h - this.lastH) > 0.2 || !this.wx; this.lastH = this.h; if (jump) this.lampOn = want; else this.lampOn = want > this.lampOn ? Math.min(1, this.lampOn + this.dt / LAMP_TIME) : Math.max(0, this.lampOn - (want ? 0 : this.dt / LAMP_TIME)); this.dt = 0; U.uLampT.value = this.lampOn; U.uLamp.value = this.lampOn > 0 ? lerp(2.7, 4.0, smooth(0.08, -0.12, this.sun.y)) : 0; }
}
