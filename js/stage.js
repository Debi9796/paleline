// What stands behind the main menu: every mode has its own place, weather and people, and the picture fades from one to the next.
import * as T from './lib/three.module.min.js';
import { loadAvatar, dress, Human } from './rig.js';
import { wear, anyLook } from './wardrobe.js';
import { phoneGeo } from './peds.js';
import { act, TRAIN, TAUNT } from './moves.js';
import { damp, smooth, PI } from './util.js';
import { QUALITY } from './gfx/pipeline.js';
import { U, world as WM } from './gfx/mats.js';
const V = T.Vector3, EAST = PI / 2;
// at: where the first one stands. eye, to: the camera and what it looks at, from there. cx: where across the screen they stand, beside the words in the door that is open (ui.js, home()).
// cast: who (0 is the runner you chose, 1 the other one), where from `at`, which way they face, what they do, where they look
export const SCENES = {
  // training on a roof in the last sun
  single: { h: 17.5, w: 'clear', at: [355.2, 24, -27], eye: [-3.3, 1.35, 1.2], to: [0, 1.12, 0], cx: 0.47, fov: 44, train: true, cast: [{ who: 0, x: 0, z: 0, face: -EAST + 0.35 }] },
  coop: { h: 9.5, w: 'clear', at: [355, 28, 54], eye: [-3.5, 1.5, 0.3], to: [3, 1.42, 0.4], cx: 0.67, fov: 46, clasp: [0, 1.43, 0.4], cast: [{ who: 0, x: 0, z: 0, face: 0 }, { who: 1, x: 0, z: 0.8, face: PI }] },
  // the middle of a street, cars on both sides
  pvp: { h: 18.95, w: 'clear', at: [-41, 0, 20], eye: [0, 1.15, 4.4], to: [0, 1.12, 0], cx: 0.81, fov: 50, taunt: true, cast: [{ who: 0, x: -0.6, z: 0, face: EAST, look: [0.6, 1.62, 0] }, { who: 1, x: 0.6, z: 0, face: -EAST, look: [-0.6, 1.62, 0] }] },
  // choosing clothes: dry and bright, seen from the front
  dress: { h: 13, w: 'clear', home: true, eye: [0.3, 1.3, 3.1], to: [0, 0.98, 0], cx: 0.68, fov: 44, cast: [{ who: 0, x: 0, z: 0, face: 0.12 }] },
};
// choosing something for the head, the face or the neck brings the camera close, the feet too: [eye, what it looks at]
const UP = [[0.16, 1.68, 1.15], [0, 1.6, 0]], NEAR = [UP, UP, UP, 0, 0, 0, [[0.4, 0.75, 1.7], [0, 0.3, 0]]];
/* the same as in style.css */ const SPLIT = matchMedia('(min-width: 1000px) and (min-height: 521px)');
const mix = (l) => l.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((v) => v[1]);
const _l = new V(), _l2 = new V(), LAMP = 9;
export class Stage {
  constructor(G) { this.G = G; this.now = null; this.want = 'single'; this.part = -1; this.t = 0; }
  async load() { const G = this.G; G.cast = {}; for (const [k, fem] of [['isa', 1], ['ren', 0]]) { const av = await loadAvatar(k, G.leadTex); await dress(av, QUALITY[G.set.quality]); const h = (G.cast[k] = new Human(G, av, fem)); h.phone = new T.Mesh(phoneGeo(), WM); h.phone.matrixAutoUpdate = h.phone.frustumCulled = false; h.phone.visible = false; h.phone.layers.enable(1); G.scene.add(h.phone); } await this.dress(); }
  // both wear something new each time the menu opens. Only among the clothes does the one you play wear what you chose
  async dress() { const G = this.G; for (const k in G.cast) G.cast[k].rig.shape(k === G.sex ? G.set.build : 0); for (const k in G.cast) await wear(G.cast[k].rig, k === G.sex && this.want === 'dress' ? G.set.wear : ((this.looks ||= {})[k] ||= anyLook())).catch(() => {}); }
  // the menu opens: remember the hour and the sky of the city, so that play finds them as they were
  begin() { const G = this.G; this.sky ||= { h: G.day.h, w: G.wx.kind }; this.now = null; for (const s of G.arsenal?.list || []) if (s.ray) s.ray.visible = false; /* no rays over weapons behind the menu */ this.looks = null; if (G.cast?.ren) this.dress(); G.fade = 1; }
  end() { const G = this.G, s = this.sky; for (const k in G.cast) G.cast[k].show(false); if (!s) return; this.sky = null; for (const q of G.arsenal?.list || []) if (q.ray && !(q.off > 0)) q.ray.visible = true; const w = G.set.weather; G.wx.set(w === 'auto' ? s.w : w, true); G.day.h = s.h; G.day.apply(); G.skyH = -9; G.pipe.expReset = true; G.fade = 1; }
  get place() { const s = SCENES[this.want]; return s.home ? [this.G.home.x, this.G.home.y, this.G.home.z] : s.at; }
  enter() {
    const G = this.G, s = SCENES[this.want], [x, y, z] = this.place; if (s.home || SCENES[this.now]?.home) this.dress(); this.now = this.want; this.t = 0; this.cx = null; this.plan = s.train ? mix(Object.keys(TRAIN)) : [0, 1].map(() => mix(Object.keys(TAUNT))); G.player.place(x, y, z, 0); G.interiors.update(G.player, true); G.day.h = s.h; G.wx.set(s.w, true); G.day.apply(); G.skyH = -9; G.pipe.cut = G.pipe.reset = G.pipe.expReset = true;
  }
  // two palms meet, close round each other and hold, each pulling a little. Then they let go, and after a while they do it again
  clasp(s, a, x, y, z) {
    const t = this.t % 11, k = smooth(0.5, 0.95, t) * (1 - smooth(8.6, 9.3, t)), b = a.who ? -1 : 1, grip = smooth(0.9, 1.15, t) * (1 - smooth(8.5, 8.9, t)), pull = grip * (Math.sin(t * 2.1) * 0.025 + Math.sin(t * 9) * 0.004), wind = Math.sin(Math.PI * smooth(0, 0.9, t)) * 0.16, [cx, cy, cz] = s.clasp;
    return { k, grip, dir: b, at: _l2.set(x + cx - b * (0.012 + 0.3 * (1 - k)), y + cy - 0.06 - 0.42 * (1 - k) + wind, z + cz + pull - b * (0.045 + 0.3 * (1 - k))) };
  }
  // a new exercise every eight seconds, with a breath between two, or one taunt after the other
  doing(s, a) { const L = s.train ? this.plan : this.plan[a.who], d = s.train ? 8 : 4.5, t = Math.max(0, this.t - 0.4 - a.who * 0.7), name = L[Math.floor(t / d) % L.length], u = t % d, w = smooth(0, 0.45, u) * (1 - smooth(d - 0.5, d, u)); return (h, face) => act(h, { name, t: u, w }, face); }
  update(dt) {
    const G = this.G, c = G.view; G.time += dt; U.uT.value = G.time; if (this.now !== this.want) { G.fade = this.now ? Math.min(1, G.fade + dt * 5) : 1; if (G.fade > 0.98) this.enter(); } else G.fade = damp(G.fade, 0, 3, dt);
    const s = SCENES[this.now], [x, y, z] = s.home ? [G.home.x, G.home.y, G.home.z] : s.at, narrow = G.W < G.H * 1.1, sway = Math.sin(this.t * 0.16); this.t += dt; G.day.update(dt * 0.05); G.sky(dt);
    // a slow drift of the camera, and a step back where the screen is narrow
    const aim = this.aside && !s.home ? 0.83 : s.home || SPLIT.matches ? s.cx : 0.76, cx = (this.cx = damp(this.cx ?? aim, aim, 7, dt)); // beside the words of Settings and the like they step into the clear part
    const near = s.home && NEAR[this.part], k = narrow ? 1.4 : 1; this.eye ||= [...s.eye]; this.to ||= [...s.to]; for (let i = 0; i < 3; i++) { this.eye[i] = s.home ? damp(this.eye[i], (near ? near[0] : s.eye)[i], 5, dt) : s.eye[i]; this.to[i] = s.home ? damp(this.to[i], (near ? near[1] : s.to)[i], 5, dt) : s.to[i]; } const e = this.eye, to = this.to; c.position.set(x + e[0] * k + (Math.abs(e[0]) < 1 ? sway * 0.18 : 0), y + e[1] + Math.sin(this.t * 0.21) * 0.03, z + e[2] * k + (Math.abs(e[0]) < 1 ? 0 : sway * 0.18)); c.lookAt(x + to[0], y + to[1], z + to[2]); if (narrow) c.rotateX(-0.3); else c.rotateY(Math.atan((cx - 0.5) * 2 * Math.tan((s.fov * PI) / 360) * (G.W / G.H))); c.fov = narrow ? 60 : s.fov; c.updateProjectionMatrix(); c.updateMatrixWorld(true);
    // a lamp for the people, from the side of the camera
    if (!s.home) G.lights.push({ x: x + e[0] * 0.7 + 0.4, y: y + 3.1, z: z + e[2] * 0.7 + 1.2, r: 8, c: [1, 0.86, 0.7], i: LAMP, t: dt + 0.01, T: 0.01 });
    G.traffic.update(dt); G.traffic.attach(); G.body.rig.mesh.visible = false; const L = [G.sex, G.sex === 'isa' ? 'ren' : 'isa'], on = new Set();
    for (const a of s.cast) {
      const o = G.cast[L[a.who]], w = a.look, female = o.female; on.add(o); o.show(true); o.pos.set(x + a.x, y, z + a.z); o.yaw = o.leg = a.face;
      o.animate(dt, { speed: a.jog || 0, face: a.face, dir: a.face, look: w && _l.set(x + w[0], y + w[1], z + w[2]), phone: a.phone, clasp: s.clasp && this.clasp(s, a, x, y, z), act: (s.train || s.taunt) && this.doing(s, a), idle: a.phone ? (female ? 'ftext' : 'phone') : female ? 'fidle' : 'idle' });
    }
    for (const q in G.cast) if (!on.has(G.cast[q])) G.cast[q].show(false);
  }
}
