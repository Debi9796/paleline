// The last pass: what the lens and the sensor do to the finished picture. One version for computers, one for phones.
// uBody 0 is the view from the eyes, uBody 1 is footage from the small camera on the chest.
import * as T from '../lib/three.module.min.js';
import { U } from './mats.js';
import { clamp, lerp, smooth } from '../util.js';
// What the chest camera is doing right now. feel.js writes it, both versions of the last pass read it:
// uBend how round the lens draws; uRoll x: sideways skew and y: stretch from lines read one after another, z: how far they shake, w: where in the shake;
// uWB what the white balance still gets wrong, and w: how much of the picture is moving; tSens brightness the sensor has settled on so far
export const CAM = { uBend: { value: new T.Vector2() }, uRoll: { value: new T.Vector4() }, uWB: { value: new T.Vector4(1, 1, 1, 0) }, tSens: { value: null }, uSens: { value: 0 }, uLut: { value: null }, uFlare: { value: new T.Vector4() } };
// ---- the colour grade. Tone curve, contrast, split toning, colour by hue and lift, gamma, gain are worked out once for six kinds of light and kept in small colour cubes.
// The picture reads one cube, which is a mix of the six by hour and weather, so one read is all a pixel pays, on phones too
const LN = 32, LO = -9, HI = 5; // the cube is spaced evenly in stops, from 2^-9 to 2^5 times middle white
// wb: colour of the light, con: contrast about middle grey, sh and hi: tint of shade and of bright parts, sat: colour, lift and gain: black and white of the finished picture, gam: middle, org: extra for orange, blu: blue moved towards slate
const LOOKS = {
  noon: { wb: [1.03, 1.0, 0.965], con: 1.15, sh: [0.83, 0.97, 1.22], hi: [1.025, 1.0, 0.965], sat: 1.10, lift: [-0.012, -0.007, 0.002], gain: [1.0, 1.0, 0.995], gam: 1.03, org: 0.30, blu: 0.30, ev: 1.06 },
  gold: { wb: [1.045, 1.0, 0.95], con: 1.14, sh: [0.77, 0.93, 1.36], hi: [1.065, 1.0, 0.89], sat: 1.04, lift: [-0.010, -0.008, 0.006], gain: [1.0, 0.99, 0.975], gam: 1.05, org: 0.02, blu: 0.10, ev: 1.10 },
  dawn: { wb: [1.05, 1.0, 0.95], con: 1.08, sh: [0.85, 0.96, 1.20], hi: [1.09, 1.0, 0.90], sat: 1.10, lift: [0.0, 0.0, 0.010], gain: [1.0, 0.99, 0.98], gam: 1.05, org: 0.22, blu: 0.20, ev: 1.06 },
  dusk: { wb: [1.0, 0.98, 1.05], con: 1.12, sh: [0.84, 0.90, 1.28], hi: [1.10, 0.99, 0.86], sat: 1.05, lift: [-0.006, -0.012, 0.008], gain: [1.0, 0.985, 0.98], gam: 1.03, org: 0.30, blu: 0.05, ev: 1.04 },
  night: { wb: [0.98, 1.0, 1.04], con: 1.17, sh: [0.70, 0.90, 1.38], hi: [1.05, 1.0, 0.92], sat: 1.10, lift: [-0.014, -0.008, 0.006], gain: [1.0, 0.985, 0.96], gam: 1.0, org: 0.16, blu: 0.15, ev: 0.98 },
  rain: { wb: [0.985, 1.0, 1.025], con: 1.12, sh: [0.86, 0.96, 1.18], hi: [0.985, 1.0, 1.02], sat: 0.90, lift: [-0.026, -0.022, -0.014], gain: [0.975, 0.99, 1.0], gam: 1.0, org: 0.45, blu: 0.05, ev: 1.04 } };
const KEYS = Object.keys(LOOKS), lum = (r, g, b) => r * 0.2126 + g * 0.7152 + b * 0.0722;
// the curve of film: straight in the shade, a long soft shoulder, so that sunlit white keeps its shapes and only lamps and the sun burn out
function film3(v) { const [r, g, b] = v.map((q) => (q * (1 + q / 90)) / (1 + q * 0.10) * 1.12), f = (x) => (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.432951) + 0.238081); const a = f(0.59719 * r + 0.35458 * g + 0.04823 * b), c = f(0.076 * r + 0.90834 * g + 0.01566 * b), e = f(0.0284 * r + 0.13383 * g + 0.83777 * b); return [1.60475 * a - 0.53108 * c - 0.07367 * e, -0.10208 * a + 1.10813 * c - 0.00605 * e, -0.00327 * a - 0.07276 * c + 1.07602 * e].map((q) => clamp(q)); }
function graded(K, r, g, b) {
  let c = [r, g, b].map((q, i) => { const x = q * K.wb[i] * K.ev; return 0.18 * Math.pow(x / 0.18, K.con); }); const st = Math.log2(Math.max(lum(...c), 1e-5) / 0.18), t = smooth(-3.6, 2.4, st); c = film3(c.map((q, i) => q * lerp(K.sh[i], K.hi[i], t)));
  c = c.map((q) => Math.pow(q, 1 / 2.2)); c = c.map((q) => lerp(q, q * q * (3 - 2 * q), 0.26));
  // colour by hue: orange and amber stay rich, blue leans to slate, green and magenta are held back
  const l = lum(...c), mx = Math.max(...c), mn = Math.min(...c), d = mx - mn; if (d > 1e-5) { let h = mx === c[0] ? ((c[1] - c[2]) / d + 6) % 6 : mx === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4; const S = d / mx, near = (m, w) => { const q = Math.abs(((h - m + 9) % 6) - 3); return smooth(w, 0, q); }, warm = near(0.45, 0.9), blue = near(3.8, 1.1), green = near(2, 1.1), pink = near(5.1, 0.9); let k = K.sat * (1 + K.org * warm * smooth(0.12, 0.5, S)) * (1 - 0.22 * blue * smooth(0.25, 0.75, S)) * (1 - 0.25 * green) * (1 - 0.12 * pink); k *= lerp(1, 0.55, smooth(0.86, 1, l)); c = c.map((q) => l + (q - l) * k); c[1] += K.blu * 0.16 * blue * d; }
  return c.map((q, i) => clamp(Math.pow(clamp(q * (K.gain[i] - K.lift[i]) + K.lift[i]), 1 / K.gam)));
}
class Look {
  constructor() { this.w = {}; this.last = null; const t = (this.t = new T.Data3DTexture(new Uint8Array(LN ** 3 * 4), LN, LN, LN)); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.minFilter = t.magFilter = T.LinearFilter; t.generateMipmaps = false; t.unpackAlignment = 1; CAM.uLut.value = t; }
  // six cubes, made at the first picture (some 60 ms, still under the loading bar)
  bake() { const N = LN, at = Array.from({ length: N }, (_, i) => (i === 0 ? 0 : 2 ** (LO + ((HI - LO) * i) / (N - 1)))); this.cube = KEYS.map((k) => { const o = new Float32Array(N ** 3 * 3); let n = 0; for (let b = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) { const c = graded(LOOKS[k], at[r], at[g], at[b]); o[n++] = c[0] * 255; o[n++] = c[1] * 255; o[n++] = c[2] * 255; } return o; }); }
  weights() {
    const y = U.uSunD.value.y, tw = U.uTwi.value, am = tw.x > tw.y, wx = U.uWx.value, W = this.w, up = smooth(-0.05, 0.04, y); let night = smooth(-0.07, -0.25, y), low = smooth(0.44, 0.14, y) * up, set = (1 - up) * (1 - night), rest = Math.max(0, 1 - night - low - set); const grey = clamp(wx.z) * (1 - 0.65 * night);
    W.night = night; W.dawn = (am ? 1 : 0) * (low * 0.9 + set); W.gold = (am ? 0 : 1) * low; W.dusk = (am ? 0 : 1) * set; W.noon = rest + (am ? low * 0.1 : 0); if (!am && !(tw.y > 0) && low > 0 && U.uSunD.value.x > 0) { W.dawn = low * 0.6; W.gold = 0; W.noon = rest + low * 0.4; } for (const k in W) W[k] *= 1 - grey; W.rain = grey; let s = 0; for (const k of KEYS) s += W[k] || 0; for (const k of KEYS) W[k] = (W[k] || 0) / (s || 1); return W;
  }
  // a new mix only when hour or weather have moved on a little: about a third of a millisecond then, nothing otherwise
  step() { if (!this.cube) this.bake(); const W = this.weights(), L = this.last; if (L) { let d = 0; for (let i = 0; i < 6; i++) d = Math.max(d, Math.abs(W[KEYS[i]] - L[i])); if (d < 0.006) return; } this.last = KEYS.map((k) => W[k]); const D = this.t.image.data, use = KEYS.map((k, i) => [W[k], this.cube[i]]).filter((q) => q[0] > 0.002), n = LN ** 3; for (let i = 0, j = 0, k = 0; i < n; i++, j += 3, k += 4) { let r = 0.5, g = 0.5, b = 0.5; for (let q = 0; q < use.length; q++) { const w = use[q][0], c = use[q][1]; r += w * c[j]; g += w * c[j + 1]; b += w * c[j + 2]; } D[k] = r; D[k + 1] = g; D[k + 2] = b; D[k + 3] = 255; } this.t.needsUpdate = true; }
}
export const look = new Look();
export const BEND = [0.42, 0.26]; // third and fifth order, close to a real wide angle lens
// the same bend in the shaders and for things drawn on top. From a place on the screen to the place in the straight picture; both run from -0.5 to 0.5
export const LENS = `uniform vec2 uBend;
vec2 bend(vec2 q,float asp){vec2 p=q*vec2(asp,1.);float r=dot(p,p)/(.25*asp*asp+.25);return q*(1.+uBend.x*r+uBend.y*r*r)/(1.+uBend.x+uBend.y);}`;
// and back again: writes into o and returns it
export function unbend(x, y, asp, o) { const a = CAM.uBend.value.x, b = CAM.uBend.value.y, R = Math.sqrt(0.25 * asp * asp + 0.25), h = (Math.hypot(x * asp, y) / R) * (1 + a + b); let r = h; for (let i = 0; i < 6; i++) { const q = r * r; r -= (r * (1 + a * q + b * q * q) - h) / (1 + 3 * a * q + 5 * b * q * q); } const k = h > 1e-5 ? (r / h) * (1 + a + b) : 1 + a + b; o.x = x * k; o.y = y * k; return o; }
const GRADE = `${LENS}uniform vec4 uRoll,uWB;uniform float uSens;uniform sampler2D tSens;
uniform sampler3D uLut;
vec3 graded(vec3 c){c=clamp((log2(max(c,vec3(1e-6)))+9.)/14.,0.,1.);return textureLod(uLut,c*(31./32.)+.5/32.,0.).rgb;}
// tone and colour of the finished picture: c = light, ex = exposure. The corners darken as light, before the grade, so they keep their colour
vec3 grade(vec3 c,float ex,vec2 q,float r2){c*=ex*mix(.70,1.,smoothstep(.98,.16,sqrt(r2)*.80));c=graded(c);
 if(uHurt>0.){c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.-.45*uHurt);c=mix(c,vec3(.55,.02,.02),uHurt*.55*smoothstep(.12,.75,r2));}c+=vec3(1.,.55,.10)*uPower*.16*smoothstep(.16,.7,r2);
 float gr=h21(gl_FragCoord.xy+mod(uFrame,97.)*3.1)-.5;c+=gr*.012;return c;}
// the same light on a small, cheap sensor behind a plastic window: st = streaks from lamps
vec3 film(vec3 c,vec3 bl,vec3 st,float ex,vec2 q,float r2){
 bl/=1.+max(dot(bl,vec3(.25,.6,.15))*ex-5.,0.)*.2;
 float iso=smoothstep(.55,2.8,ex),as=min(uAsp,1.);vec2 p=q*vec2(uAsp,1.)/as;
 c=mix(c,bl,.085)+bl*.015+st;c*=ex*.68*uWB.rgb;
 vec2 hv=vec2(uAsp,1.)*.5/as,rd=abs(p)-hv+.31;float ed=length(max(rd,0.))+min(max(rd.x,rd.y),0.)-.31;c*=1.-.30*smoothstep(.10,1.,r2/(.25*uAsp*uAsp+.25));
 // straight up to the middle, then a short bend into white: bright skies burn out
 c=max(c,0.);c=mix(c,.42+.58*(1.-exp(-(c-.42)/.50)),step(.42,c));float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,.84-.34*uNight-.10*iso-.4*uHurt);c*=mix(vec3(.93,1.01,1.03),vec3(1.01,1.,.975),smoothstep(.05,.6,l));
 c=pow(c,vec3(1./2.2));c=mix(c,smoothstep(0.,.97,c),.55);
 // noise: fine grain in the light, coarse blotches of colour in the dark, new thirty times a second
 float f=floor(uT*30.),g=max(1.,floor(GRAIN/uGPx+.5));vec2 id=floor(gl_FragCoord.xy/g)+mod(f,61.)*vec2(7.13,3.71);float n=h21(id)+h21(id+31.7)-1.;l=dot(c,vec3(.3,.6,.1));float dk=1.-smoothstep(.0,.75,l);
 vec2 k=tx(uNoise,p*3.3+vec2(h11(f+.5),h11(f*1.7+3.3))).rg-.5;c+=n*mix(.045,.13,iso)*(.25+.75*dk);c+=vec3(k.x,-.45*(k.x+k.y),k.y)*mix(.03,.13,iso)*dk;
 c=c*(.955-.02*iso)+vec3(.030,.034,.039)*(1.+.7*iso);
 // the corners of the lens hood, soft and round
 c*=1.-.88*smoothstep(-.01,.13,ed);
 c=mix(c,vec3(.55,.02,.02),uHurt*.5*smoothstep(.12,.75,r2));c+=vec3(1.,.55,.10)*uPower*.12*smoothstep(.16,.7,r2);return c;}
// one drop: where the picture behind it is seen, and how bright its edge is
vec3 drop(vec2 f,float r){float d=length(f)/r;if(d>1.)return vec3(0.);float m=smoothstep(1.,.82,d);return vec3(-f*(1.35+.9*d*d)*m,m*(smoothstep(.45,1.,d)*(f.y/r*.55-.28)+.22*smoothstep(.30,.0,length(f/r-vec2(-.32,.42)))));}
// rain on the plastic window: beads that sit, dry and come again, and now and then one that runs down
vec3 beads(vec2 p,float k){vec3 o=vec3(0.);p*=vec2(uAsp,1.)/min(uAsp,1.);
 for(int i=0;i<2*uOne;i++){float z=i==0?4.2:9.5;vec2 q=p*z+float(i)*3.7,c=floor(q);float a=uT*(i==0?.05:.09)+h21(c+float(i)*17.),y=fract(a);vec2 h=h22(c+floor(a)*5.3+float(i)*9.);if(h21(c+floor(a)*3.1+5.3)>(i==0?.34:.42)*k)continue;float r=(.10+.17*h.x*h.x)*smoothstep(0.,.03,y)*smoothstep(1.,.75,y);vec2 e=fract(q)-.5-(h-.5)*.5;e.y*=1.-.18*sign(e.y);e.x*=1.+.22*sin(e.y/r*2.+h.y*6.);vec3 d=drop(e,r);o+=vec3(d.xy/z,d.z);}
 {float cx=p.x*3.1+1.7,ic=floor(cx),h=h11(ic*7.31+2.),t=uT*(.16+.2*h)+h*9.,iy=floor(t);if(h11(iy*3.3+ic*1.9)<.45*k){float y=fract(t);y+=.05*sin(y*25.+h*6.);float wob=.05*sin(p.y*9.+h*20.);vec2 e=vec2((fract(cx)-.5-wob-(h11(iy+ic)-.5)*.5)/3.1,p.y-(.95-2.*y));vec3 d=drop(e*vec2(1.,.8),.022);float tr=smoothstep(.010,.003,abs(e.x))*step(0.,e.y)*smoothstep(.42,.0,e.y);o+=vec3(d.xy,d.z)+vec3(-e.x*1.6*tr,0.,-.05*tr);}}
 return o;}
// where on the straight picture this point of the screen looks. bl: light and dark of the drops on the glass
vec2 through(vec2 q,out float bl){bl=0.;vec2 s=q;s.x+=s.y*uRoll.x+uRoll.z*sin(s.y*23.+uRoll.w);s.y+=s.y*uRoll.y+uRoll.z*.6*sin(s.y*17.+uRoll.w*1.3);vec2 u=bend(s,uAsp);if(uDrops>.01){vec3 b=beads(q,uDrops)*uBody;u+=b.xy*vec2(min(uAsp,1.)/uAsp,1.);bl=b.z;}return clamp(u+.5,.001,.999);}
// the picture is stored in squares. Faint detail is thrown away, more of it in the dark and when everything moves
vec2 cell(vec2 q,float n){vec2 k=n*vec2(uAsp,1.)/min(uAsp,1.);return (floor(q*k)+.5)/k;}
float keep(vec3 c,vec3 m,float ex){vec3 a=c*ex,b=m*ex;float t=.03+.15*uWB.w+.07*smoothstep(.8,2.8,ex),d=length(sqrt(a)-sqrt(b));return smoothstep(t*.35,t*1.25,d);}
// how bright the footage gets. The small sensor runs out of gain at night
float sensor(float ex){float e=uSens<.5?ex:exp2(tx(tSens,vec2(.5)).r);return mix(ex,e*mix(1.,.85,uNight),uBody);}`;
const SHOW = `vec3 o=vec3(0.);if(uBody<.995){vec3 g=c;GLOWMIX o=grade(g,ex,q,r2);}if(uBody>.005){vec3 f=film(c,bl*BODYGLOW,st,eb,q,r2)+wet*.5;o=mix(o,f,uBody);}o=mix(o,vec3(.015,.02,.028),uFade);o0=vec4(o,1.);`;
const cam = () => ({ ...CAM });
// ---- the eye of the chest camera. It chases the right brightness like a weight on a spring: late, a little too far, and back.
// One number per frame, in a picture of one pixel: x where it is, y how fast it goes, z where the game's own exposure was before
const EYE = `uniform sampler2D tE,tP;uniform float uDt,uReset;void main(){float p=max(tx(tE,vec2(.5)).r,1e-3),q=log2(p);vec4 s=tx(tP,vec2(.5));if(uReset>.5||!(abs(s.x)<20.)){o0=vec4(q,0.,q,0.);return;}
 float r=p-exp2(s.z),k=1.-exp(-uDt*(r<0.?2.6:1.5)),t=log2(clamp(exp2(s.z)+r/max(k,1e-3),p*.12,p*8.)),x=s.x,v=s.y,w=t<x?5.6:4.6;for(int i=0;i<4*uOne;i++){float h=uDt*.25;v+=((t-x)*w*w-.8*w*v)*h;x+=v*h;}o0=vec4(clamp(x,-6.,3.),clamp(v,-30.,30.),q,0.);}`;
class Eye {
  make(pass) { this.mat?.dispose(); this.mat = pass(EYE, { tE: null, tP: null, uDt: 0.016, uReset: 1 }); this.fresh = true; }
  // p is the pipeline. Called once a frame, before the picture is drawn
  step(p, dt) {
    const kit = p?.phone, e = p?.expT && (kit ? kit.exp : p.expT)[p.frame & 1], m = kit ? this.phone : this.mat; if (!e || !m || kit?.fmt.ldr) { CAM.uSens.value = 0; return; }
    this.t ||= [0, 1].map(() => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false })); this.n = (this.n || 0) ^ 1; const u = m.uniforms;
    u.tE.value = e.texture; u.tP.value = this.t[this.n ^ 1].texture; u.uDt.value = Math.min(dt, 0.06); u.uReset.value = this.fresh || p.expReset !== false || this.cut ? 1 : 0; this.cut = p.expReset !== false; this.fresh = false; p.go(m, this.t[this.n]); p.r.setRenderTarget(null); CAM.tSens.value = this.t[this.n].texture; CAM.uSens.value = 1;
  }
}
export const eye = new Eye();
export const finalPC = (pass, C, prevVP) => { eye.make(pass); return pass(`uniform sampler2D tC,tB,tE,tO,uNoise;uniform mat4 uPrev;uniform vec2 uPx;uniform float uObj,uBlur,uBody,uHurt,uT,uSpeed,uPower,uFade,uNight,uAsp,uDrops,uAim,uFocus;
#define GRAIN 1.25
#define BODYGLOW 2.4
#define GLOWMIX g=g*(1.-uGlowK.x*uGlowK.y)+bl*uGlowK.x+smudge(q,bl,ex);
uniform vec4 uGlowK,uFlare;
#define uGPx (uPx.y*1080.*.92)
${GRADE}// dust and wipe marks on the glass in front of the eye: seen only against the sun or strong headlights. uFlare: where the sun stands on the screen, how strong, and what lamps may do
vec3 smudge(vec2 q,vec3 bl,float ex){vec3 o=vec3(0.);float k=uFlare.w*smoothstep(1.6,7.,dot(bl,vec3(.3,.6,.1))*ex);vec2 s=uFlare.xy-q;float sun=0.;if(uFlare.z>0.){vec2 t=uFlare.xy+.5,e=uPx*5.;for(int i=0;i<5*uOne;i++)sun+=step(.999999,tx(tD,t+e*vec2(i==1?1.:i==2?-1.:0.,i==3?1.:i==4?-1.:0.)).r)*.2;sun*=uFlare.z;}if(sun+k<.003)return o;
 vec2 p=q*vec2(uAsp,1.);float d=length(s*vec2(uAsp,1.)),n=tx(uNoise,p*.9+.31).r*.6+tx(uNoise,p*2.7).g*.4,m=smoothstep(.52,.80,n)*.8,f=tx(uNoise,vec2(p.x*.35+p.y*.9,p.y*.12)*1.6).b;m+=.35*smoothstep(.55,.8,f);
 if(sun>0.)o+=vec3(1.,.93,.82)*sun*(.050*exp(-d*3.2)+.16*m*exp(-d*3.6)+.10*exp(-abs(s.y)*90.)*exp(-abs(s.x)*5.))/max(ex,.05);return o+bl*m*k*.10;}
void main(){vec2 u=vUv,q=u-.5;float r2=dot(q*vec2(uAsp,1.),q*vec2(uAsp,1.)),wet=0.;if(uBody>.005)u=through(q,wet);
 vec2 vel=vec2(0.);float d=tx(tD,u).r;float lz=linz(d);if(uBlur>.01&&lz>uSelf){vec4 w=uIV*vec4(vpos(u,min(d,.9999995)),1.);vec4 p=uPrev*w;vel=(u-(p.xy/p.w*.5+.5))*uBlur*(.55+.35*uBody);float l=length(vel);vel*=min(1.,.035/max(l,1e-5));}
 if(uObj>.5&&uBlur>.01){vec4 o=tx(tO,u);if(o.b>.5)vel=(o.rg*2.-1.)*.04*min(uBlur*1.7,1.);}
 vec3 c=vec3(0.),bl=tx(tB,u).rgb,st=vec3(0.);float ex=tx(tE,vec2(.5)).r,eb=sensor(ex),ca=(.0009+.0035*uHurt+.0014*uSpeed)*(.3+r2*2.4);
 if(uBody>.005){
  // one walk along the movement and out from the middle: blur, soft edges and colour fringes in the same looks
  float rn=r2/(.25*uAsp*uAsp+.25),j=ign(gl_FragCoord.xy,uFrame)-.5;vec2 fr=q*(.0012+.0115*rn*rn+ca)*uBody;vec3 w=vec3(0.);
#ifdef ULTRA
#define N 13
#else
#define N 9
#endif
  for(int i=0;i<N*uOne;i++){float t=(float(i)+j)/float(N-1)-.5,s=(float((i*5)%N)+.5)/float(N)*2.-1.;vec2 e=u+vel*t+fr*s;vec3 k=vec3(smoothstep(-.35,.9,s),1.-abs(s)*.85,smoothstep(.35,-.9,s));if(linz(tx(tD,e).r)<uSelf&&lz>uSelf)k*=.08;c+=k*min(tx(tC,e).rgb,vec3(60.));w+=k;}c/=max(w,1e-3);
  // the camera sharpens too much: thin light and dark lines beside every edge
  vec2 o=uPx*1.7;vec3 b=(tx(tC,u+vec2(o.x,0.)).rgb+tx(tC,u-vec2(o.x,0.)).rgb+tx(tC,u+vec2(0.,o.y)).rgb+tx(tC,u-vec2(0.,o.y)).rgb)*.25;float far=1.-.8*rn;vec3 hi=(c-b)*.85*far;c=clamp(c+hi,c*.62,c*1.5+.004);
  // squares
  vec2 qc=cell(q,68.),uc=clamp(bend(qc,uAsp)+.5,.001,.999)+(u-clamp(bend(q,uAsp)+.5,.001,.999)),h=vec2(.0040/uAsp,.0040)*min(uAsp,1.);vec3 m=(tx(tC,uc+h).rgb+tx(tC,uc-h).rgb+tx(tC,uc+vec2(h.x,-h.y)).rgb+tx(tC,uc+vec2(-h.x,h.y)).rgb)*.25;c=mix(m,c,max(keep(c,m,eb),1.-uBody));
  // short streaks from lamps and glints, across the scratches in the window
  // the looks are scattered along the streak, so that a sign or a gear display leaves a soft line and not copies of itself
  for(int i=0;i<5*uOne;i++){float t=(float(i)+.5+j)/5.;t*=t*.10;vec2 o=vec2(t/uAsp,t*.16);vec3 a=max(tx(tB,u+o).rgb*2.4-2.2/eb,0.)+max(tx(tB,u-o).rgb*2.4-2.2/eb,0.);st+=a/(1.+dot(a,vec3(.3))*eb*.22)/(1.+float(i));}st*=.040;
 }else if(length(vel)>.0006){float j=ign(gl_FragCoord.xy,uFrame)-.5;
#ifdef ULTRA
 // more looks along the way, and none of them picks up your own hands
 float ws=0.;for(int i=0;i<15*uOne;i++){vec2 e=u+vel*((float(i)+j)/14.-.5);float k=linz(tx(tD,e).r)>uSelf?1.:.0;c+=k*vec3(tx(tC,e+q*ca).r,tx(tC,e).g,tx(tC,e-q*ca).b);ws+=k;}c=ws>0.?c/ws:tx(tC,u).rgb;
#else
 for(int i=0;i<7*uOne;i++){vec2 o=vel*((float(i)+j)/6.-.5);vec2 e=u+o;c+=vec3(tx(tC,e+q*ca).r,tx(tC,e).g,tx(tC,e-q*ca).b);}c/=7.;
#endif
 }else{c=vec3(tx(tC,u+q*ca).r,tx(tC,u).g,tx(tC,u-q*ca).b);vec3 b=tx(tC,u+vec2(uPx.x,0.)).rgb+tx(tC,u-vec2(uPx.x,0.)).rgb+tx(tC,u+vec2(0.,uPx.y)).rgb+tx(tC,u-vec2(0.,uPx.y)).rgb;
#ifdef ULTRA
float sh=.27;
#else
float sh=.16;
#endif
vec3 e=c+(c-b*.25)*sh;c=clamp(e,min(c,b*.25)*.72,max(c,b*.25)*1.35);}
#ifdef ULTRA
 // while you aim, what lies far behind the target and the very near end of the gun go slightly soft. A chest camera is sharp all the way
 if(uAim*(1.-uBody)>.02){float f=max(uFocus,3.),px=1./(uPx.y*1080.),co=uAim*(1.-uBody)*px*clamp(abs(1./max(lz,.1)-1./f)*38.-.5,0.,lz<uSelf?1.7:3.4);if(co>.35){float a=ign(gl_FragCoord.xy,uFrame)*6.2831853,w=1.;vec3 s=c;for(int i=0;i<14*uOne;i++){float t=sqrt((float(i)+.5)/14.),b=a+float(i)*2.3999632;vec2 e=u+vec2(cos(b),sin(b))*t*co*uPx;float z=linz(tx(tD,e).r),k=z>lz-.05*lz?1.:.12;s+=min(tx(tC,e).rgb,vec3(30.))*k;w+=k;}c=mix(c,s/w,smoothstep(.35,.9,co));}}
#endif
 ${SHOW}}`, { ...C, ...cam(), tC: null, tB: null, tE: null, tO: null, uObj: 0, uNoise: U.uNoise, uPrev: { value: prevVP }, uPx: new T.Vector2(), uBlur: 1, uBody: 0, uHurt: 0, uT: U.uT, uSpeed: 0, uPower: 0, uFade: 0, uNight: U.uNight, uAsp: 1.6, uDrops: 0, uAim: 0, uFocus: 20, uGlowK: new T.Vector4(0.1, 0.35, 0, 0) }); };
// ---- phones: the same camera with two looks for the fringes and one for the squares
export const finalPhone = (own, C) => { const pc = eye.mat; eye.mat = null; eye.make(own); eye.phone = eye.mat; eye.mat = pc; return own(`uniform sampler2D tC,tB,uNoise;uniform vec2 uPx;uniform float uBody,uHurt,uT,uSpeed,uPower,uFade,uNight,uAsp,uDrops;flat in float vE;
#define GRAIN 1.3
#define BODYGLOW 1.
// the glow chain of phones adds its sizes up to about 4.2 times the light; undone here, so nothing is veiled. After dark bright spots get a halo of their own
#define GLOWMIX vec3 h=bl*.24;g=g*.965+h*.035+h*smoothstep(1.,4.,dot(h,vec3(.3,.6,.1))*ex)*(.02+.13*uNight);
#define uGPx 1.
${GRADE}
void main(){vec2 u=vUv,q=u-.5;float r2=dot(q*vec2(uAsp,1.),q*vec2(uAsp,1.)),wet=0.;if(uBody>.005)u=through(q,wet);
#define S(o) dec(tx(tC,u+uPx*o).rgb)
vec3 c=S(vec2(0.)),a=S(vec2(1.,0.)),b=S(vec2(-1.,0.)),d=S(vec2(0.,1.)),e=S(vec2(0.,-1.)),m=(a+b+d+e)*.25,lo=min(c,min(min(a,b),min(d,e))),hi=max(c,max(max(a,b),max(d,e))),st=vec3(0.),bl=dec(tx(tB,u).rgb)*1.3;float ex=vE,eb=sensor(ex);
if(uBody>.005){float rn=r2/(.25*uAsp*uAsp+.25);vec2 f=q*(.002+.012*rn*rn)*uBody;vec3 r=dec(tx(tC,u+f).rgb),v=dec(tx(tC,u-f).rgb);vec3 g=vec3(mix(c.r,r.r,.8),mix(c.g,(r.g+v.g)*.5,.35*rn),mix(c.b,v.b,.8));g=clamp(g+(c-m)*.75*(1.-.7*rn),c*.6,max(c*1.5,g));
 vec2 qc=cell(q,46.);vec3 k=dec(tx(tC,clamp(bend(qc,uAsp)+.5,.001,.999)+(u-clamp(bend(q,uAsp)+.5,.001,.999))).rgb);c=mix(clamp(c+(c-m)*.42,lo,hi),mix(k,g,keep(g,k,eb)),uBody);}
else c=clamp(c+(c-m)*.42,lo,hi);
${SHOW}}`, { ...C, ...cam(), tC: null, tB: null, tE: null, uNoise: U.uNoise, uPx: new T.Vector2(), uBody: 0, uHurt: 0, uT: U.uT, uSpeed: 0, uPower: 0, uFade: 0, uNight: U.uNight, uAsp: 1.6, uDrops: 0 }); };
