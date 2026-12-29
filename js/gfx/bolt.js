// Lightning. A channel is grown as a fractal: every piece is broken in the middle and pushed aside, again and again, and forks leave it that fork again and thin out.
// It lives through the steps of a real one: a faint leader feels its way down in jumps, the return stroke lights the whole channel, a few weaker strokes flicker along the same way, then it glows on and fades.
import * as T from '../lib/three.module.min.js';
import { mk } from './core.js';
import { clamp, lerp, smooth } from '../util.js';
// uBo: how far the leader has come (0 to 1), light of the channel, light of the forks, afterglow. uBh: height where the channel goes into the cloud, thickness
const mat = mk('bolt', { vdecl: 'in vec4 iA;in vec4 iB;in vec4 iC;out vec4 vK;out float vX;uniform vec4 uBh;uniform float uPass;', u: { uBo: new T.Vector4(0, 0, 0, 0), uBh: new T.Vector4(500, 1, 0, 0) },
  vs: `vec3 a=iA.xyz,b=iB.xyz,l=b-a,d=normalize((a+b)*.5-uCam),s=normalize(cross(l,d)+1e-5);float t=position.y+.5,r=mix(iA.w,iB.w,t);vec3 q=mix(a,b,t);float w=max(distance(q,uCam)*.00105,.10)*(.35+.75*r)*uBh.y;P=q+normalize(l)*w*(t*2.-1.)*.9+s*position.x*w*22.;if(uPass>.5)P=a;N=-d;vX=position.x*2.;vK=vec4(mix(iC.x,iC.y,t),iC.z,iC.w,smoothstep(uBh.x+20.,uBh.x-70.,q.y));`,
  o: { glass: true, side: T.DoubleSide, shadow: false },
  fs: `in vec4 vK;in float vX;uniform vec4 uBo;void main(){float r=abs(vX),s=vK.x,up=step(s,uBo.x);
 float core=smoothstep(.105,.035,r),near=pow(max(1.-r,0.),7.),halo=pow(max(1.-r,0.),2.5);
 // the leader: a faint thread with a bright tip. Then the strokes: all of the channel at once
 float lead=uBo.x<1.?(.05+.9*exp(-(uBo.x-s)*26.))*up:0.,main=vK.y<.5?uBo.y:uBo.z*vK.z,af=uBo.w*vK.z*(.55+.45*sin(s*310.)*sin(s*97.));
 vec3 c=vec3(.86,.90,1.)*core*(main*130.+lead*8.)+vec3(.50,.52,1.)*(near*(main*11.+lead*.9)+halo*main*1.5)+vec3(1.,.62,.48)*core*max(af,0.)*6.;c*=mix(.25,1.,vK.w);float g=dot(c,vec3(.33));if(g<.002)discard;
 // it shines by itself: the bloom reads that from the alpha, which is taken down here
 o0=vec4(enc(c),-min(g*.5,1.3));O1(vec4(0.));}` });
mat.blendDst = mat.blendDstAlpha = T.OneFactor;
const MAX = 900, R = (a, b) => a + (b - a) * Math.random();
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
export class Bolt {
  constructor(scene) {
    const g = (this.g = new T.InstancedBufferGeometry()); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); [this.a, this.b, this.c] = ['iA', 'iB', 'iC'].map((k) => { const q = new T.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); q.setUsage(T.DynamicDrawUsage); g.setAttribute(k, q); return q; }); g.instanceCount = 0;
    this.m = new T.Mesh(g, mat); this.m.frustumCulled = false; this.m.renderOrder = 19; this.m.visible = false; this.m.layers.enable(3); scene.add(this.m); this.n = 0; this.on = false; this.light = 0; this.glow = 0; this.at = new T.Vector3(); this.top = new T.Vector3(); this.tip = new T.Vector3(); this.lit = []; this.clock = 0;
  }
  put(a, b, ra, rb, s0, s1, fork, k) { if (this.n >= MAX) return; const o = this.n++ * 4; this.a.array.set([...a, ra], o); this.b.array.set([...b, rb], o); this.c.array.set([s0, s1, fork, k], o); }
  // from a to b: broken in the middle until the pieces are as short as step. r: thickness, k: brightness, s0 to s1: when the leader comes by, d: how often it has forked, down: how much forks lean to the ground
  run(a, b, step, r, k, s0, s1, d, down) {
    const L = len(a, b); if (L < step * 1.5) return; let P = [a, b], w = L * 0.17; while (L / (P.length - 1) > step && P.length < 260) { const Q = [P[0]]; for (let i = 1; i < P.length; i++) { const p = P[i - 1], q = P[i]; Q.push([(p[0] + q[0]) / 2 + R(-w, w), (p[1] + q[1]) / 2 + R(-w, w) * 0.45, (p[2] + q[2]) / 2 + R(-w, w)], q); } P = Q; w *= 0.54; }
    const n = P.length - 1, chance = [11, 7, 3.5, 0][d] / n; let gap = 0;
    for (let i = 0; i < n; i++) { const t = i / n, u = (i + 1) / n, thin = d ? 1 - 0.8 * t : 1.12 - 0.3 * t, thin2 = d ? 1 - 0.8 * u : 1.12 - 0.3 * u; this.put(P[i], P[i + 1], r * thin, r * thin2, lerp(s0, s1, t), lerp(s0, s1, u), d ? 1 : 0, k * (d ? 1 - 0.75 * t : 1));
      if (i < 2 || gap-- > 0 || t > 0.9 || Math.random() > chance) continue; gap = 1; const p = P[i], q = P[Math.min(n, i + 3)], h = len(p, q) || 1, l = L * R(0.10, d ? 0.42 : 0.38) * (1 - 0.55 * t), side = l * R(0.35, 0.85), an = R(0, 6.28); const e = [p[0] + ((q[0] - p[0]) / h) * l + Math.cos(an) * side, p[1] + ((q[1] - p[1]) / h) * l * (down ? 0.9 : 1) + (down ? -0.1 * l : R(-0.12, 0.06) * l), p[2] + ((q[2] - p[2]) / h) * l + Math.sin(an) * side]; if (e[1] < 4) e[1] = 4; const s = lerp(s0, s1, t); (this.todo ||= []).push([p, e, step * 1.15, r * 0.62, k * R(0.45, 0.8), s, Math.min(1, s + (l / L) * (s1 - s0) * 0.9), d + 1, down]); }
  }
  // o: { to: [x, y, z], base: height of the cloud, eye, calm, cloud: true for one that crawls below the deck instead of striking }
  strike(o) {
    this.n = 0; const [x, y, z] = o.to, d = Math.hypot(x - o.eye.x, z - o.eye.z), step = clamp(d * 0.011, 4.5, 24), sp = o.cloud ? 0 : clamp(d * 0.22, 40, 260), a = o.from || [x + R(-sp, sp), o.base + 40, z + R(-sp, sp)];
    if (o.cloud) { const m = 2 + Math.floor(R(0, 2.5)); for (let i = 0; i < m; i++) { const q = i ? [lerp(a[0], x, R(0.6, 1.1)) + R(-d, d) * 0.3, y + R(-25, 25), lerp(a[2], z, R(0.6, 1.1)) + R(-d, d) * 0.3] : o.to; this.run(a, q, step * 1.3, i ? 0.6 : 0.85, i ? 0.7 : 1, 0, i ? R(0.7, 1) : 1, i ? 1 : 0, false); } } else this.run(a, [x, y, z], step, 1, 1, 0, 1, 0, true);
    for (let i = 0; i < (this.todo?.length || 0) && this.n < MAX; i++) this.run(...this.todo[i]); if (this.todo) this.todo.length = 0; // the channel first, then its forks, then theirs: when the room runs out only the finest are missing
    this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true; this.g.instanceCount = this.n; mat.uniforms.uBh.value.set(o.cloud ? 1e5 : o.base, 1, 0, 0); this.top.set(a[0], o.base + 160, a[2]); this.tip.set(x, y, z); this.at.set((a[0] + x) / 2, lerp(y, a[1], 0.55), (a[2] + z) / 2); this.begin(o, o.cloud ? R(0.28, 0.5) : R(0.075, 0.12));
  }
  // light deep in the clouds and no channel to be seen
  sheet(o) { this.n = this.g.instanceCount = 0; this.top.set(o.to[0], o.base + 260, o.to[2]); this.at.copy(this.top); this.begin(o, 0.02); }
  begin(o, lead) {
    this.on = true; this.t = 0; this.lead = lead; this.far = o.far ?? 1; this.calm = !!o.calm; this.cloud = !!o.cloud; this.hit = false; this.onHit = o.onHit; this.jump = 0; this.p = 0; const S = (this.S = [{ t: lead, k: 1, d: R(0.055, 0.075) }]); let t = lead; if (!this.calm) for (let i = 0, n = 2 + Math.floor(R(0, 3)); i < n; i++) { t += R(0.055, 0.15); S.push({ t, k: R(0.35, 0.8), d: R(0.035, 0.08) }); } this.end = t + 0.9;
  }
  // light: how bright the scene is lit, 0 to 1, by itself never more than three flashes in any second. glow: the light inside the cloud
  update(dt) {
    this.clock += dt; if (!this.on) { this.light = this.glow = 0; this.m.visible = false; return; } const t = (this.t += dt), u = mat.uniforms.uBo.value; let k = 0, f = 0, l = 0;
    if (t < this.lead) { // the leader moves in jumps, with short rests between them
      if ((this.jump -= dt) <= 0) { this.jump = this.lead / 9; this.p = Math.min(0.97, t / this.lead + 0.06); } u.set(this.p, 0, 0, 0); this.light = 0; this.glow = this.cloud ? 0.20 * (0.6 + 0.4 * Math.sin(t * 90)) : 0.05; if (this.calm) this.glow *= 0.4; this.m.visible = this.n > 0; return;
    }
    for (const [i, s] of this.S.entries()) { if (t < s.t) continue; const q = t - s.t; if (s.on === undefined) { this.lit = this.lit.filter((c) => c > this.clock - 1); s.on = this.lit.length < 3; if (s.on) this.lit.push(this.clock); if (!this.hit) { this.hit = true; this.onHit?.(this.tip); } }
      const e = s.k * (Math.exp(-q / s.d) + (i ? 0 : 0.10 * Math.exp(-q / 0.16))); k = Math.max(k, e); if (!i) f = Math.exp(-q / 0.07); if (s.on) l = Math.max(l, s.k * (this.calm ? 1 : 1) * Math.exp(-q / (s.d * 1.25))); }
    if (this.calm) { const q = t - this.lead; l = 0.30 * smooth(0, 0.12, q) * Math.exp(-Math.max(q - 0.12, 0) / 0.30); k = 0.5 * smooth(0, 0.06, q) * Math.exp(-Math.max(q - 0.06, 0) / 0.22); f = k; }
    const af = Math.exp(-(t - this.lead) / 0.30); u.set(2, k, f * 0.95, af * 0.55); this.light = (l < 0.006 ? 0 : l) * this.far; this.glow = Math.max(l, this.calm ? 0 : 0.06 * af) * lerp(0.6, 1, this.far); this.m.visible = this.n > 0; if (t > this.end) { this.on = false; this.light = this.glow = 0; this.m.visible = false; }
  }
  none() { this.on = false; this.n = this.g.instanceCount = 0; this.light = this.glow = 0; this.m.visible = false; }
}
