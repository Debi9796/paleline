// Vehicles leave a trail of their own on the picture, whatever the camera does: each is a box that knows where it stood a frame ago. MOVE writes for every second pixel how far it went on the screen since then.
// Beside a moving vehicle the road takes its movement over, so that the blur runs out over its edge. Your own car stands still before your eyes and stays sharp
import * as T from '../lib/three.module.min.js';
export const MAX = 12, REACH = 0.04; // vehicles at a time, and the longest trail, as a part of the picture
const M4 = T.Matrix4, _a = new M4(), _b = new M4();
const MOVE = `uniform mat4 uPrev;uniform vec2 uPx;uniform mat4 uBox[${MAX}],uWas[${MAX}];uniform int uN;
bool mov(vec2 u,float d,out vec2 v){v=vec2(0.);if(d>=.9999995)return false;vec4 w=uIV*vec4(vpos(u,d),1.);for(int i=0;i<uN;i++){vec3 q=abs((uBox[i]*w).xyz);if(max(q.x,max(q.y,q.z))<1.){vec4 p=uPrev*(uWas[i]*w);v=u-(p.xy/p.w*.5+.5);return true;}}return false;}
void main(){float d=tx(tD,vUv).r,z=linz(d);vec2 v,t;bool on=mov(vUv,d,v);float b=dot(v,v);
 for(int i=0;i<12*uOne;i++){float a=float(i)*2.39996,r=(float(i)+1.)/12.;vec2 o=vec2(cos(a),sin(a))*r*${REACH / 2};vec2 u=vUv+o;float e=tx(tD,u).r;if(linz(e)>z+.3||!mov(u,e,t))continue;float l=dot(t,t);if(l>b&&abs(dot(o,t))<l*.5&&abs(o.x*t.y-o.y*t.x)<sqrt(l)*.006){v=t;b=l;on=true;}}
 v*=min(1.,${REACH}/max(length(v),1e-5));o0=vec4(v/${REACH}*.5+.5,on?1.:0.,1.);}`;
// for the levels without a blur of their own: the trail of every vehicle, and of the street while you drive (uWorld)
const TRAIL = `uniform sampler2D tC,tO;uniform mat4 uPrev;uniform float uWorld;void main(){vec4 o=tx(tO,vUv);vec2 v=(o.rg*2.-1.)*${REACH};if(o.b<.5){v=vec2(0.);float d=tx(tD,vUv).r;if(uWorld>0.&&linz(d)>1.2){vec4 p=uPrev*(uIV*vec4(vpos(vUv,min(d,.9999995)),1.));v=(vUv-(p.xy/p.w*.5+.5))*uWorld;v*=min(1.,${REACH}/max(length(v),1e-5));}}v*=.8;
 if(length(v)<.0008){o0=tx(tC,vUv);return;}float j=ign(gl_FragCoord.xy,uFrame)-.5;vec3 c=vec3(0.);for(int i=0;i<8*uOne;i++)c+=dec(tx(tC,vUv+v*((float(i)+.5+j)/8.-.5)).rgb);o0=vec4(enc(c/8.),1.);}`;
export class Movers {
  constructor(p, pass, C, trail) { const box = Array.from({ length: MAX }, () => new M4()), was = Array.from({ length: MAX }, () => new M4()), prev = { value: p.prevVP }; this.p = p; this.m = pass(MOVE, { ...C, uPrev: prev, uPx: new T.Vector2(), uBox: box, uWas: was, uN: 0 }); this.box = this.m.uniforms.uBox.value; this.was = this.m.uniforms.uWas.value; if (trail) this.trail = pass(TRAIL, { ...C, tC: null, tO: null, uPrev: prev, uWorld: 0 }); this.n = 0; this.f = 0; }
  // once per picture. L: [vehicle, where it is now as a matrix, half width, height, half length], nearest first
  take(L) { this.f++; let n = 0; for (const [c, m, w, h, l] of L) { const o = (c.seen ||= { m: new M4(), f: -9 }), e = m.elements, b = o.m.elements, ok = o.f === this.f - 1 && Math.hypot(e[12] - b[12], e[13] - b[13], e[14] - b[14]) < 4; if (ok && n < MAX) { _a.copy(m).invert(); this.was[n].multiplyMatrices(o.m, _a); this.box[n].makeScale(1 / w, 2 / h, 1 / l).multiply(_b.makeTranslation(0, -h / 2 - 0.05, 0)).multiply(_a); n++; } o.m.copy(m); o.f = this.f; } this.n = this.m.uniforms.uN.value = n; return n; }
}
