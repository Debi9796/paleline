// Small things that give off light of their own and glow: gear displays, shift lights, lit rings. Each is a flat shape drawn from its outline, all of them in one draw call.
// The picture's alpha holds 1 minus the share of own light, and the bloom reads it (see OWN in glsl.js). A halo above 0 asks for more bloom than the light alone would get.
// Phones have no such alpha, so there the shape draws its own soft halo around itself.
import * as T from '../lib/three.module.min.js';
import { mk } from './core.js';
export const HUE = { ice: [0.50, 0.84, 1], green: [0.07, 1, 0.30], amber: [1, 0.46, 0.05], red: [1, 0.05, 0.03], blue: [0.10, 0.30, 1], sky: [0.06, 0.42, 1], white: [0.86, 0.94, 1] };
// iA: place and tilt about the sideways axis, iB: half width, half height, how round the corners are (below 0: a ring of that thickness), turn in the plane, iC: light and halo
const OWN = {
  vdecl: 'in vec4 iA;in vec4 iB;in vec4 iC;out vec2 vQ;flat out vec4 vB;flat out vec4 vC;',
  vs: `
#ifdef PHONE
const float pad=.034;
#else
const float pad=.003;
#endif
vec2 q=position.xy*2.*(iB.xy+pad);float c=cos(iB.w),s=sin(iB.w);vec2 l=vec2(q.x*c-q.y*s,q.x*s+q.y*c);float ct=cos(iA.w),st=sin(iA.w);P=(modelMatrix*vec4(iA.xyz+vec3(-l.x,l.y*ct,l.y*st),1.)).xyz;N=mat3(modelMatrix)*vec3(0.,st,-ct);vQ=q;vB=iB;vC=iC;`,
  o: { glass: true, side: T.DoubleSide, shadow: false },
  fs: `in vec2 vQ;flat in vec4 vB;flat in vec4 vC;
void main(){float d;if(vB.z<0.)d=abs(length(vQ)-vB.x)+vB.z;else{vec2 e=abs(vQ)-vB.xy+vB.z;d=length(max(e,0.))+min(max(e.x,e.y),0.)-vB.z;}
 float w=max(fwidth(d),1e-5),k=smoothstep(w*.75,-w*.75,d);
#ifdef PHONE
 float a=max(d,0.)/.034,h=vC.a*.055*pow(max(1.-a,0.),3.)*(1.+2.5*pow(max(1.-a,0.),9.));o0=vec4(enc(vC.rgb*(k+h)),0.);
#else
 o0=vec4(vC.rgb*k,vC.a*k);O1(vec4(0.));
#endif
}` };
// light is added to what lies behind, and the share of own light is taken off the alpha
const mat = mk('own', OWN); mat.blendDst = mat.blendSrcAlpha = mat.blendDstAlpha = T.OneFactor; mat.blendEquationAlpha = T.ReverseSubtractEquation;
// strokes of the figures in a box one wide and two high, from the middle: x0, y0, x1, y1
const S = [[-0.5, 1, 0.5, 1], [-0.5, 1, -0.5, 0], [0.5, 1, 0.5, 0], [-0.5, 0, 0.5, 0], [-0.5, 0, -0.5, -1], [0.5, 0, 0.5, -1], [-0.5, -1, 0.5, -1]], seg = (m) => S.filter((_, i) => m & (1 << i));
const LEFT = [-0.5, 1, -0.5, -1];
const GLYPH = { 0: seg(0x77), 1: [[0.15, 1, 0.15, -1], [0.15, 1, -0.28, 0.62]], 2: seg(0x5d), 3: seg(0x6d), 4: seg(0x2e), 5: seg(0x6b), 6: seg(0x7b), 7: seg(0x25), 8: seg(0x7f), 9: seg(0x6f),
  P: [LEFT, [-0.5, 1, 0.5, 1], [0.5, 1, 0.5, 0], [-0.5, 0, 0.5, 0]], R: [LEFT, [-0.5, 1, 0.5, 1], [0.5, 1, 0.5, 0], [-0.5, 0, 0.5, 0], [-0.05, 0, 0.5, -1]], N: [LEFT, [0.5, 1, 0.5, -1], [-0.5, 1, 0.5, -1]], D: [LEFT, [-0.5, 1, 0.12, 1], [0.12, 1, 0.5, 0.55], [0.5, 0.55, 0.5, -0.55], [0.5, -0.55, 0.12, -1], [0.12, -1, -0.5, -1]] };
export class Lights {
  constructor(world, max = 160) {
    const g = (this.g = new T.InstancedBufferGeometry()), p = new T.PlaneGeometry(1, 1); g.index = p.index; g.setAttribute('position', p.attributes.position); g.setAttribute('normal', p.attributes.normal); this.max = max; this.n = 0;
    const a = (n) => { const b = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4); b.setUsage(T.DynamicDrawUsage); g.setAttribute(n, b); return b; }; this.A = a('iA'); this.B = a('iB'); this.C = a('iC'); g.instanceCount = 0;
    this.mesh = new T.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 12; world.add(this.mesh, { cast: false }); this.mesh.matrixAutoUpdate = this.mesh.matrixWorldAutoUpdate = false; this.gain = 1; this.at(0, 0, 0);
  }
  begin() { this.n = 0; return this; }
  // where the next shapes go: a point in the frame of the vehicle and how far their plane leans back. In that plane x runs to the right and y up
  at(x, y, z, tilt = 0) { this.x = x; this.y = y; this.z = z; this.t = tilt; this.c = Math.cos(tilt); this.s = Math.sin(tilt); return this; }
  put(x, y, w, h, r, turn, c, e, halo) { if (this.n >= this.max) return; const i = this.n++ * 4, A = this.A.array, B = this.B.array, C = this.C.array; e *= this.gain; A[i] = this.x - x; A[i + 1] = this.y + y * this.c; A[i + 2] = this.z + y * this.s; A[i + 3] = this.t; B[i] = w; B[i + 1] = h; B[i + 2] = r; B[i + 3] = turn; C[i] = c[0] * e; C[i + 1] = c[1] * e; C[i + 2] = c[2] * e; C[i + 3] = halo; }
  bar(x, y, w, h, c, e, halo = 1, turn = 0) { this.put(x, y, w, h, Math.min(w, h) * 0.6, turn, c, e, halo); }
  dot(x, y, r, c, e, halo = 1) { this.put(x, y, r, r, r, 0, c, e, halo); }
  ring(x, y, r, thick, c, e, halo = 1) { this.put(x, y, r, r, -thick, 0, c, e, halo); }
  // a figure or letter: x, y its middle, h its full height, t half the thickness of a stroke
  glyph(ch, x, y, h, t, c, e, halo = 1) { const L = GLYPH[ch]; if (!L) return; const k = h / 2, w = k * 1.08; for (const [a, b, p, q] of L) { const dx = (p - a) * w, dy = (q - b) * k, l = Math.hypot(dx, dy) / 2; this.put(x + ((a + p) / 2) * w, y + ((b + q) / 2) * k, l + t, t, t, Math.atan2(dy, dx), c, e, halo); } }
  end() { this.g.instanceCount = this.n; for (const b of [this.A, this.B, this.C]) { b.clearUpdateRanges(); b.addUpdateRange(0, this.n * 4); b.needsUpdate = true; } }
}
// How strong lights must be to read in the sun and not to blind at night. lit: brightness, halo: resting glow, pulse: what a gear change adds
export function levels(G, o) { const n = Math.min(1, Math.max((G.day?.night || 0), (G.wx?.storm || 0) * 0.55, (G.wx?.rain || 0) * 0.3)); o.lit = 3.4 - 2.1 * n; o.halo = 4.5 - 3.5 * n; o.pulse = 22 - 16 * n; o.n = n; return o; }
