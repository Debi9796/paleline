// What stands behind the main menu: you on a roof in a storm, and the wardrobe.
import * as T from './lib/three.module.min.js';
import { loadAvatar, dress, Human } from './rig.js';
import { wear, anyLook } from './wardrobe.js';
import { phoneGeo } from './peds.js';
import { damp, smooth, PI } from './util.js';
import { QUALITY } from './gfx/pipeline.js';
import { U, world as WM } from './gfx/mats.js';
const V = T.Vector3, EAST = PI / 2;
// at: where you stand. eye, to: the camera and what it looks at, from there. cx: where across the screen you stand
export const SCENES = {
  // one runner at the edge of a roof, black against the city, in the storm
  storm: { h: 21.3, w: 'storm', at: [-18.3, 56.95, -219.2], eye: [0.5, 0.55, -5.2], to: [0, 1.25, 4], fov: 46, cast: [{ who: 0, x: 0, z: 0, face: 0 }] },
  // choosing clothes: dry and bright, seen from the front
  dress: { h: 13, w: 'clear', home: true, eye: [0.3, 1.3, 3.1], to: [0, 0.98, 0], cx: 0.68, fov: 44, cast: [{ who: 0, x: 0, z: 0, face: 0.12 }] },
};
// choosing something for the head, the face or the neck brings the camera close, the feet too: [eye, what it looks at]
const UP = [[0.16, 1.68, 1.15], [0, 1.6, 0]], NEAR = [UP, UP, UP, 0, 0, 0, [[0.4, 0.75, 1.7], [0, 0.3, 0]]];
/* the same as in style.css */ const SPLIT = matchMedia('(min-width: 1000px) and (min-height: 521px)');
const CX = { single: 0.44, coop: 0.64, pvp: 0.82 }; // in the door that is open (ui.js, home())
export class Stage {
  constructor(G) { this.G = G; this.now = null; this.want = 'storm'; this.kind = 'single'; this.part = -1; this.t = 0; }
  async load() { const G = this.G; G.cast = {}; for (const [k, fem] of [['isa', 1], ['ren', 0]]) { const av = await loadAvatar(k, G.leadTex); await dress(av, QUALITY[G.set.quality]); const h = (G.cast[k] = new Human(G, av, fem)); h.phone = new T.Mesh(phoneGeo(), WM); h.phone.matrixAutoUpdate = h.phone.frustumCulled = false; h.phone.visible = false; h.phone.layers.enable(1); G.scene.add(h.phone); } await this.dress(); }
  // both wear something new each time the menu opens. Only among the clothes does the one you play wear what you chose
  async dress() { const G = this.G; for (const k in G.cast) G.cast[k].rig.shape(k === G.sex ? G.set.build : 0); for (const k in G.cast) await wear(G.cast[k].rig, k === G.sex && this.want === 'dress' ? G.set.wear : ((this.looks ||= {})[k] ||= anyLook())).catch(() => {}); }
  // the menu opens: remember the hour and the sky of the city, so that play finds them as they were
  begin() { const G = this.G; this.sky ||= { h: G.day.h, w: G.wx.kind }; this.now = null; for (const s of G.arsenal?.list || []) if (s.ray) s.ray.visible = false; /* no rays over weapons behind the menu */ this.looks = null; if (G.cast?.ren) this.dress(); G.fade = 1; }
  end() { const G = this.G, s = this.sky; for (const k in G.cast) G.cast[k].show(false); if (!s) return; this.sky = null; for (const q of G.arsenal?.list || []) if (q.ray && !(q.off > 0)) q.ray.visible = true; const w = G.set.weather; G.wx.set(w === 'auto' ? s.w : w, true); G.day.h = s.h; G.day.apply(); G.skyH = -9; G.pipe.expReset = true; G.fade = 1; }
  get place() { const s = SCENES[this.want]; return s.home ? [this.G.home.x, this.G.home.y, this.G.home.z] : s.at; }
  enter() {
    const G = this.G, s = SCENES[this.want], [x, y, z] = this.place; if (s.home || SCENES[this.now]?.home) this.dress(); this.now = this.want; this.t = 0; this.cx = null; G.player.place(x, y, z, 0); G.interiors.update(G.player, true); G.day.h = s.h; G.wx.set(s.w, true); G.day.apply(); G.skyH = -9; G.pipe.cut = G.pipe.reset = G.pipe.expReset = true;
  }
  update(dt) {
    const G = this.G, c = G.view; G.time += dt; U.uT.value = G.time; if (this.now !== this.want) { G.fade = this.now ? Math.min(1, G.fade + dt * 5) : 1; if (G.fade > 0.98) this.enter(); } else G.fade = damp(G.fade, 0, 3, dt);
    const s = SCENES[this.now], [x, y, z] = s.home ? [G.home.x, G.home.y, G.home.z] : s.at, narrow = G.W < G.H * 1.1, sway = Math.sin(this.t * 0.16); this.t += dt; G.day.update(dt * 0.05); G.sky(dt);
    // a slow drift of the camera, and a step back where the screen is narrow
    const aim = this.aside && !s.home ? 0.83 : s.home ? s.cx : SPLIT.matches ? CX[this.kind] : 0.76, cx = (this.cx = damp(this.cx ?? aim, aim, 7, dt)); // beside the words of Settings and the like they step into the clear part
    const near = s.home && NEAR[this.part], k = narrow ? 1.4 : 1; this.eye ||= [...s.eye]; this.to ||= [...s.to]; for (let i = 0; i < 3; i++) { this.eye[i] = s.home ? damp(this.eye[i], (near ? near[0] : s.eye)[i], 5, dt) : s.eye[i]; this.to[i] = s.home ? damp(this.to[i], (near ? near[1] : s.to)[i], 5, dt) : s.to[i]; } const e = this.eye, to = this.to; c.position.set(x + e[0] * k + (Math.abs(e[0]) < 1 ? sway * 0.18 : 0), y + e[1] + Math.sin(this.t * 0.21) * 0.03, z + e[2] * k + (Math.abs(e[0]) < 1 ? 0 : sway * 0.18)); c.lookAt(x + to[0], y + to[1], z + to[2]); if (narrow) c.rotateX(-0.3); else c.rotateY(Math.atan((cx - 0.5) * 2 * Math.tan((s.fov * PI) / 360) * (G.W / G.H))); c.fov = narrow ? 60 : s.fov; c.updateProjectionMatrix(); c.updateMatrixWorld(true);
    G.traffic.update(dt); G.traffic.attach(); G.body.rig.mesh.visible = false; const L = [G.sex, G.sex === 'isa' ? 'ren' : 'isa'], on = new Set();
    for (const a of s.cast) { const o = G.cast[L[a.who]]; on.add(o); o.show(true); o.pos.set(x + a.x, y, z + a.z); o.yaw = o.leg = a.face; o.animate(dt, { speed: 0, face: a.face, dir: a.face, idle: o.female ? 'fidle' : 'idle' }); }
    for (const q in G.cast) if (!on.has(G.cast[q])) G.cast[q].show(false);
  }
}
