// Clouds with a real body. A layer of air between two heights is filled with a 3D noise, and rays walk through it and collect light: towards the sun or moon at every stop, and from the sky around.
// The result is kept as a picture of the whole sky above you (a square: middle = straight up, edge = horizon), so turning round never leaves trails, and streets, windows and puddles show the same clouds for one or two reads.
// A new picture is walked a few rows per frame. Two finished ones are always blended, each moved along with the wind and with your own way since it was made, so nothing ever jumps.
import * as T from '../lib/three.module.min.js';
import { U, all } from './core.js';
import { clamp, lerp, smooth } from '../util.js';
const v4 = (x = 0, y = 0, z = 0, w = 0) => ({ value: new T.Vector4(x, y, z, w) }), v3 = () => ({ value: new T.Vector3() });
// uClA, uClB: the older and the newer picture. uClK: how far each has moved (x, up, z), and w: how much of the newer one shows; w of the second: middle of the layer in metres above the eye
// uClS: cloud shadows on the ground: offset x and z, threshold, strength. uFl: two places in the clouds that lightning lights from inside, w how strongly
const NEW = { uClA: { value: null }, uClB: { value: null }, uClK: { value: [new T.Vector4(), new T.Vector4()] }, uClS: v4(0, 0, 0.6, 0), uFl: { value: [new T.Vector4(0, 0, 0, 0), new T.Vector4(0, 0, 0, 0)] } };
for (const k in NEW) if (!U[k]) { U[k] = NEW[k]; for (const m of all) m.uniforms[k] = NEW[k]; }
// what day.js and weather.js tell the clouds: the light before the weather dims it, and the weather
export const SKY = { sun: new T.Vector3(0, 1, 0), moon: new T.Vector3(0, 1, 0), c: [10, 10, 10], day: true, h: 12, tw: 0, over: 0, rain: 0, storm: 0, fog: 0, snow: 0, k: 0 };
// n: size of the picture, f: frames for a new one, s: stops along a ray, l: stops towards the light, v: size of the noise
const LEVEL = { phone: { n: 384, f: 48, s: 26, l: 2, v: 64 }, low: { n: 512, f: 44, s: 32, l: 3, v: 64 }, medium: { n: 960, f: 56, s: 52, l: 4, v: 96 }, high: { n: 1280, f: 52, s: 68, l: 5, v: 128 }, ultra: { n: 1792, f: 56, s: 92, l: 6, v: 128 } };
// ---- the square picture of the sky: where a direction lies in it, and back
export const HEM = `vec2 hem(vec3 d){float s=abs(d.x)+abs(d.z)+1e-6,y=max(d.y,0.),k=y/(s+y);vec2 p=d.xz/s;return vec2(p.x+p.y,p.x-p.y)*(1.-k*(1.3-.3*k))*.5+.5;}
`;
const UNHEM = `vec3 unhem(vec2 u){u=u*2.-1.;float r=max(max(abs(u.x),abs(u.y)),1e-5),k=(1.3-sqrt(max(1.69-1.2*(1.-r),0.)))/.6;u/=r;return normalize(vec3((u.x+u.y)*.5*(1.-k),k+1e-4,(u.x-u.y)*.5*(1.-k)));}
`;
// where the clouds are thick, seen from above. The ground uses the same sum for the shadows
const COVER = 'float cover(vec2 q){return textureLod(uNoise,q/7400.,1.).r*.62+textureLod(uNoise,q.yx/12500.+.37,1.).g*.38;}\n';
// ---- the noise: soft clumps with round billows cut into them (red), and small billows for the edges (green). It repeats
const NOISE_FS = `precision highp float;precision highp int;in vec2 vUv;layout(location=0) out vec4 o0;uniform float uZ;uniform int uOne;
uvec3 pcg(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 hs(ivec3 c,int per){c=((c%per)+per)%per;return vec3(pcg(uvec3(c)+uvec3(uint(per)*7u,11u,3u))>>8u)/16777215.;}
float wor(vec3 u,int f){vec3 p=u*float(f);ivec3 i=ivec3(floor(p));vec3 q=fract(p);float m=9.;for(int k=0;k<27*uOne;k++){ivec3 g=ivec3(k%3,k/3%3,k/9)-1;vec3 r=vec3(g)+hs(i+g,f)-q;m=min(m,dot(r,r));}return 1.-min(sqrt(m),1.);}
float gr(ivec3 i,vec3 f,int per){return dot(hs(i,per)*2.-1.,f);}
float per(vec3 u,int f){vec3 p=u*float(f);ivec3 i=ivec3(floor(p));vec3 q=fract(p),w=q*q*q*(q*(q*6.-15.)+10.);ivec2 e=ivec2(0,1);
 return mix(mix(mix(gr(i,q,f),gr(i+e.yxx,q-vec3(1.,0.,0.),f),w.x),mix(gr(i+e.xyx,q-vec3(0.,1.,0.),f),gr(i+e.yyx,q-vec3(1.,1.,0.),f),w.x),w.y),mix(mix(gr(i+e.xxy,q-vec3(0.,0.,1.),f),gr(i+e.yxy,q-vec3(1.,0.,1.),f),w.x),mix(gr(i+e.xyy,q-vec3(0.,1.,1.),f),gr(i+e.yyy,q-1.,f),w.x),w.y),w.z);}
void main(){vec3 u=vec3(vUv,uZ);float p=per(u,4)*.55+per(u,8)*.28+per(u,16)*.14;p=clamp(p*1.15+.5,0.,1.);float a=wor(u,4),b=wor(u,8),c=wor(u,16),w=a*.625+b*.25+c*.125;
 float s=clamp((p-(1.-w)*.62+.30)/(.92),0.,1.);o0=vec4(s,b*.5+c*.32+wor(u,28)*.18,0.,1.);}`;
// ---- the walk
const MARCH = (l, ldr) => `precision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;in vec2 vUv;layout(location=0) out vec4 o0;
#define N ${l.s}
#define NL ${l.l}
uniform sampler3D uVol;uniform sampler2D uNoise,uOld;uniform vec4 uLay,uCov,uGo,uMv,uCir;uniform vec3 uL,uLC,uTop,uBot,uCity,uEye;uniform float uJ,uKeep,uNt;uniform int uOne;
${HEM}${UNHEM}${COVER}
float hg(float m,float g){return .0796*(1.-g*g)/pow(1.+g*g-2.*g*m,1.5);}
// uLay: bottom, top, thickness per metre, how flat the layer is. uCov: threshold, softness, how far bases hang down, how much the edges are eaten. uGo: wind x, z, growth, time
float dens(vec3 p,float lod,bool fine){vec2 q=p.xz-uGo.xy;float a=cover(q),c=smoothstep(uCov.x-uCov.y,uCov.x+uCov.y,a);if(c<=.004)return 0.;
 vec3 w=vec3(q.x,(p.y+uGo.z)*1.15,q.y)/2300.;vec2 n=textureLod(uVol,w,lod).rg;
 float h=(p.y-uLay.x)/(uLay.y-uLay.x);h+=uCov.z*(n.g-.62+(a-.5)*1.2)*max(1.-h*1.4,0.);if(h<=0.||h>=1.)return 0.;
 // small clouds stay low, big ones tower; a deck is flat everywhere
 float tp=mix(.16+.84*c*sqrt(c),1.,uLay.w),pr=smoothstep(0.,.07,h)*smoothstep(tp,tp*mix(.45,.62,uLay.w),h);
 float s=n.r*pr,d=clamp((s-(1.-c)*.70-.10)/.42+uLay.w*pr*smoothstep(.35,.9,c)*(.22+.55*uLay.w*uCov.z),0.,1.);if(d<=0.)return 0.;
 if(fine){vec3 cu=(textureLod(uNoise,q/1700.+p.y/2600.,0.).rgb-.5)*mix(.34,.10,clamp(h*2.,0.,1.));float e=textureLod(uVol,w*5.3+cu+vec3(0.,uGo.z*-.00004,0.),lod).g;
  // cauliflower heads carry smaller ones, and where the air tears at the rim it draws them out into threads
  if(d<.75){float e2=textureLod(uVol,w*18.7+cu*3.1,max(lod-1.,0.)).g;e=mix(e,e2,.62*(1.-d*.8));}
  e=mix(1.-e,e,clamp(h*4.,0.,1.));float ew=min(uCov.w*1.55,.92);d=clamp((d-(1.-e)*ew)/(1.-(1.-e)*ew),0.,1.);}
 return d*(.35+.65*h+uLay.w*.3);}
float toLight(vec3 p,float j){float o=0.,t=0.,s=${(l.l > 4 ? 26 : l.l > 3 ? 34 : l.l > 2 ? 50 : 80).toFixed(1)};for(int i=0;i<NL*uOne;i++){vec3 q=p+uL*(t+s*(.35+.4*j));if(q.y>uLay.y||(uL.y<0.&&q.y<uLay.x-uLay.w*200.))break;o+=dens(q,1.+float(i)*.5,false)*s;t+=s;s*=1.9;}return o*uLay.z;}
void main(){vec3 d=unhem(vUv);float mu=dot(d,uL),y0=uEye.y;
 // the ground curves away, so far clouds sink towards the horizon
 float k=max(d.y,.012),t0=(uLay.x-uCov.z*.42*(uLay.y-uLay.x)-y0)/k,t1=(uLay.y-y0)/k,lim=22000.;vec3 c=vec3(0.);float T=1.;
 float ph0=.62*hg(mu,.80)+.38*hg(mu,-.18),ph1=.62*hg(mu,.46)+.38*hg(mu,-.10),ph2=.0796;
 if(t0<lim){t1=min(t1,t0+7000.);float dt=(t1-t0)/float(N),j=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))+uJ),t=t0+dt*j,tz=0.,tw=0.;float lod=clamp(log2(dt/70.),0.,3.);
  for(int i=0;i<N*uOne;i++){vec3 p=vec3(uEye.x,y0,uEye.z)+d*t;float q=dens(p,lod,true);if(q>.003){float e=q*uLay.z*dt,a=exp(-e),o=toLight(p,j),h=clamp((p.y-uLay.x)/(uLay.y-uLay.x),0.,1.);
    // light that was turned once, a few times, and many times: the bright rim, the body, and the soft glow deep inside
    float E=exp(-o)*ph0*1.25+exp(-o*.42)*ph1*.74+exp(-o*.16)*ph2*.46;E*=mix(1.,1.-exp(-(o*1.6+q*3.)),.55*(1.-max(mu,0.)));
    // under a closed deck the thick and hanging parts are dark, the thin ones let some light through
    float sh=1.;if(uLay.w>.02){float y=(p.y-uLay.x)/(uLay.y-uLay.x);sh=mix(1.,clamp(1.+(.50-cover(p.xz-uGo.xy))*(2.2+3.*uCov.z)+y*(1.2+5.*uCov.z),.42,1.9),uLay.w);}
    vec3 g=uLC*E*1.75*sh+mix(uBot,uTop,smoothstep(0.,.95,h))*(.62+.38*exp(-q*1.5))*sh+uCity*exp(-h*4.)*(2.-sh);c+=T*(1.-a)*g;tz+=T*(1.-a)*t;tw+=T*(1.-a);T*=a;if(T<.012){T=0.;break;}}t+=dt;}
  float far=tw>0.?tz/tw:t0;float hz=exp(-far*far*uNt)*smoothstep(.012,.075,d.y);c*=hz;T=1.-(1.-T)*hz;}
 // thin ice clouds high above: combed by the wind, bright around the sun
 if(uCir.x>0.&&T>.01){vec2 q=(d.xz/(d.y+.08)*8200.+uEye.xz-uGo.xy*.7),v=normalize(uCir.zw),r=vec2(dot(q,v),dot(q,vec2(-v.y,v.x)));r.y+=900.*(textureLod(uNoise,r/38000.,0.).g-.5)*2.;
  float a=textureLod(uNoise,r*vec2(1./26000.,1./7600.),0.).r,b=textureLod(uNoise,r*vec2(1./15000.,1./1900.)+.31,1.).g,m=smoothstep(.50,1.0,a*.62+b*.38+uCir.y)*uCir.x*smoothstep(.03,.30,d.y);
  c+=T*m*(uLC*(.055+.22*ph0+.10*ph1)*1.1+uTop*.6);T*=1.-m;}
 if(uKeep>0.){vec3 e=d+vec3(uMv.x,0.,uMv.z)*d.y;vec4 o=textureLod(uOld,hem(e),0.);${ldr ? 'o.rgb=o.rgb*o.rgb/max(1.-o.rgb*o.rgb,1.5e-3);' : ''}c=mix(c,o.rgb,uKeep);T=mix(T,o.a,uKeep);}
 if(!(dot(c,vec3(1.))<1e4))c=vec3(0.);${ldr ? 'c=sqrt(c/(1.+c));' : ''}o0=vec4(c,T);}`;
// what a sky pixel does with it. c: the sky behind. returns the colour with clouds in front. The cheap one (reflections) reads the newer picture only
export const CLOUDS = (dec) => `uniform sampler2D uClA,uClB;uniform vec4 uClK[2],uFl[2];
${HEM}vec4 cloudsAt(vec3 d){vec4 b=textureLod(uClB,hem(d+uClK[1].xyz*d.y),0.);if(uPass<.5&&uClK[0].w<1.){vec4 a=textureLod(uClA,hem(d+uClK[0].xyz*d.y),0.);b=mix(a,b,uClK[0].w);}b.rgb=${dec ? 'dec(b.rgb)' : 'b.rgb'};return b;}
// lightning inside the clouds: a round glow that shows the folds, strongest where they are thick
vec3 inside(vec3 d,vec4 c){vec3 s=vec3(0.);if(uPass>.5||d.y<.02)return s;float th=1.-c.a,f=dot(c.rgb,vec3(.3,.59,.11))/max(th,.05);for(int i=0;i<2*uOne;i++){float w=uFl[i].w;if(w<.002)continue;vec3 o=uFl[i].xyz-uCam;float t=max(uFl[i].y-uCam.y,60.)/max(d.y,.03);float l=distance(d*min(t,9000.),o);s+=w*(exp(-l/260.)*1.5+exp(-l/900.)*.5)*vec3(.72,.76,1.10);}return s*th*(.35+f/(f+dot(uAmbZ+uAmbH,vec3(.05))+.002)*1.3);}
`;
const VS = 'out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
let vol = null, volN = 0;
function noise(r, go, n) { // slice by slice on the graphics card. Room for every size is made first and nothing is sent, as in surfTex
  n = globalThis.SURF_SIZE ? Math.min(n, 64) : n; if (volN === n) return vol; vol?.dispose(); volN = n; const t = (vol = new T.Data3DTexture(null, n, n, n)); t.format = T.RGFormat; t.type = T.UnsignedByteType; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.generateMipmaps = true; t.source.dataReady = false; t.needsUpdate = true; r.initTexture(t);
  const one = new T.WebGLRenderTarget(n, n, { format: T.RGFormat, type: T.UnsignedByteType, depthBuffer: false, minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false }), m = new T.ShaderMaterial({ name: 'cloudnoise', glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: NOISE_FS, uniforms: { uZ: { value: 0 }, uOne: U.uOne }, depthTest: false, depthWrite: false }), box = new T.Box2(new T.Vector2(), new T.Vector2(n, n)), to = new T.Vector3();
  for (let i = 0; i < n; i++) { m.uniforms.uZ.value = (i + 0.5) / n; go(m, one); to.z = i; t.generateMipmaps = i === n - 1; r.copyTextureToTexture(one.texture, t, box, to); } m.dispose(); one.dispose(); return t;
}
// the clear sky by the hour: low thin patches in the morning, heaps that grow into towers by three, sheets that spread at dusk, few at night
export const hours = (h) => ({ tall: smooth(8, 14.5, h) * (1 - smooth(17, 20, h)), wide: Math.max(smooth(4.5, 6, h) * (1 - smooth(7.5, 9.5, h)), smooth(16.5, 18.5, h) * (1 - smooth(20, 22, h))) });
// what a flash adds to the light of the sky (weather.js) is taken off again, so that it is not walked into the picture
const _a = new T.Vector3(0.72, 0.85, 1.12), _b = new T.Vector3(0.8, 0.92, 1.15), _z = new T.Vector3(), _h = new T.Vector3();
export class Clouds {
  // r: the renderer. formats: how a phone stores light and alpha
  constructor(r) { this.r = r; this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), null); this.quad.frustumCulled = false; this.s = new T.Scene(); this.s.add(this.quad); this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.go = (m, t, z) => { this.quad.material = m; r.setRenderTarget(t, z); r.render(this.s, this.cam); }; this.off = new T.Vector3(); this.grow = 0; this.t = 0; this.row = 0; this.seed = 0; this.info = [0, 1, 2].map(() => ({ eye: new T.Vector3(), off: new T.Vector3(), h: -9, over: -9 })); this.q = ''; }
  setup(q, fmt) {
    if (this.q === q && this.fmt === fmt) return; this.free(); this.q = q; this.fmt = fmt; const l = (this.l = { ...LEVEL[q] }); if (globalThis.SURF_SIZE) l.n = Math.min(l.n, globalThis.CLOUD_SIZE || 512); const ldr = !!fmt?.ldr;
    this.vol = noise(this.r, this.go, l.v); this.t3 = [0, 1, 2].map(() => new T.WebGLRenderTarget(l.n, l.n, { type: T.HalfFloatType, format: T.RGBAFormat, ...(ldr ? { type: T.UnsignedByteType } : {}), depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false }));
    const u = (this.u = { uOne: U.uOne, uVol: { value: this.vol }, uNoise: U.uNoise, uOld: { value: null }, uLay: v4(), uCov: v4(), uGo: v4(), uMv: v4(), uCir: v4(), uL: v3(), uLC: v3(), uTop: v3(), uBot: v3(), uCity: v3(), uEye: v3(), uJ: { value: 0 }, uKeep: { value: 0 }, uNt: { value: 1e-8 } });
    this.m = new T.ShaderMaterial({ name: 'clouds', glslVersion: T.GLSL3, vertexShader: VS, fragmentShader: MARCH(l, ldr), uniforms: u, depthTest: false, depthWrite: false }); this.made = 0; this.row = 0; this.a = 0; this.b = 1; this.c = 2; U.uClA.value = this.t3[0].texture; U.uClB.value = this.t3[1].texture;
  }
  free() { this.t3?.forEach((t) => t.dispose()); this.m?.dispose(); this.t3 = this.m = null; this.q = ''; }
  // light and shape of the clouds for this hour and this weather
  aim(cam) {
    const u = this.u, S = SKY, o = S.over, ra = S.rain, st = S.storm, n = U.uNight.value, { tall, wide } = hours(S.h), tw = S.tw, kf = S.k, Z = _z.copy(U.uAmbZ.value).addScaledVector(_a, -kf), H = _h.copy(U.uAmbH.value).addScaledVector(_b, -kf), deck = smooth(0.35, 0.9, o);
    this.base = lerp(lerp(lerp(lerp(760, 1050, tall), 820, o), 600, ra), 520, st); this.top = this.base + lerp(lerp(lerp(lerp(620, 1550, tall), 620, deck), 900, ra), 1500, st);
    const hang = lerp(0.04 * o, 0.42, st) + 0.16 * ra * (1 - st); this.low = this.base - hang * 0.42 * (this.top - this.base) - 60; // the eye never gets nearer than this, so nobody flies into a cloud
    u.uLay.value.set(this.base, this.top, lerp(0.034, 0.030, deck), deck); u.uCov.value.set(lerp(lerp(0.60 - 0.035 * tall - 0.045 * wide, 0.40, o), 0.12, Math.max(ra, st)), lerp(0.13, 0.20, o), hang, lerp(0.62, 0.40, deck));
    // the low sun shines on the clouds a little from below, and longer than on the ground
    const L = u.uL.value.copy(S.day ? S.sun : S.moon); L.y = Math.max(L.y - 0.13 * tw, -0.06); L.normalize(); const c = S.c, left = U.uTwi.value.z, am = U.uTwi.value.x > 0, K = am ? [6.6, 3.9, 3.5] : [7.8, 2.9, 1.9], dim = lerp(1, 0.20, deck) * lerp(1, 0.5, st) * (S.day ? 1 : 0.22); u.uLC.value.set(...[0, 1, 2].map((i) => (lerp(c[i], K[i] * left, Math.min(1, tw * 0.9))) * dim));
    const k = lerp(0.36, 0.25, o), dk = 1 - 0.72 * n * (1 - o); u.uTop.value.set((Z.x * 0.7 + H.x * 0.3) * k * dk, (Z.y * 0.7 + H.y * 0.3) * k * dk, (Z.z * 0.7 + H.z * 0.3) * k * dk); const b = lerp(0.24, 0.205, o) * lerp(1, 0.96, st) * dk; u.uBot.value.set((Z.x * 0.35 + H.x * 0.65) * b, (Z.y * 0.35 + H.y * 0.65) * b, (Z.z * 0.35 + H.z * 0.65) * b);
    // the lit city under a low deck at night
    const g = n * U.uLampT.value * (0.25 + 0.75 * o) * 0.013; u.uCity.value.set(g * 1.15, g * 0.95, g * 0.88);
    u.uGo.value.set(this.off.x, this.off.z, this.grow, 0); u.uCir.value.set(0.62 * (1 - smooth(0.3, 0.8, o)), 0.03 + 0.10 * wide, 0.8, 0.55); u.uNt.value = lerp(1 / 13000 ** 2, 1 / 6000 ** 2, Math.max(o, S.fog)); u.uEye.value.copy(cam.position); u.uEye.value.y = Math.min(cam.position.y, this.low); u.uJ.value = (this.seed * 0.61803) % 1;
  }
  // how far picture i has to be moved by now, in heights of the layer
  shift(i, out) { const f = this.info[i], e = this.eye, h = Math.max(this.mid - e.y, 60); return out.set((e.x - f.eye.x - this.off.x + f.off.x) / h, (e.y - f.eye.y) / h, (e.z - f.eye.z - this.off.z + f.off.z) / h, out.w); }
  // the first whole sky, a thin strip at a time with a pause after each. calm: waits until the card is done
  async first(cam, q, fmt, calm) { this.slow = true; try { do { this.draw(cam, q, fmt); await calm(); } while (this.row); } finally { this.slow = false; } }
  // once per frame, before the sky is drawn. q: level, fmt: picture formats of the phone kit or nothing
  draw(cam, q, fmt) {
    this.setup(q, fmt); const l = this.l, S = SKY, dt = clamp(U.uT.value - this.t, 0, 0.1), w = U.uWind.value, step = (S.h - (this.h0 ?? S.h) + 24) % 24, day = step < 0.3 ? step : 0, v = (7 + 9 * S.over + 9 * S.storm) * dt + 650 * day; // they go with the clock too, so they race when the day is sped up
     this.t = U.uT.value; this.off.x += w.x * v; this.off.z += w.y * v; this.grow += dt * (1.6 + 3 * S.storm) + 70 * day;
    // a jump of the clock or the weather: everything new at once. Otherwise a few rows
    const F = this.info[this.b]; let jump = !this.made || Math.abs(S.h - (this.h0 ?? S.h)) > 0.3 || Math.abs(S.over - (this.o0 ?? S.over)) > 0.2; if (this.slow && this.row) jump = false; this.h0 = S.h; this.o0 = S.over; const fast = Math.abs(S.h - F.h) > 0.12 ? 4 : 1; const r = this.r, old = r.getRenderTarget(), ac = r.autoClear; r.autoClear = false;
    if (jump) { this.row = 0; this.made = 0; }
    const n = l.n; let rows = this.slow ? n >> 5 : jump ? n : Math.ceil((n / l.f) * fast);
    if (this.row === 0) { this.aim(cam); const f = this.info[this.c]; f.eye.copy(this.u.uEye.value); f.off.copy(this.off); f.h = S.h; f.over = S.over; this.mid = this.base + 0.22 * (this.top - this.base); this.eye = this.u.uEye.value.clone(); this.shift(this.b, this.u.uMv.value); this.u.uOld.value = this.t3[this.b].texture; this.u.uKeep.value = this.made && fast < 2 ? 0.6 : 0; }
    const t = this.t3[this.c]; rows = Math.min(rows, n - this.row); t.scissorTest = true; // a whole new sky goes over in strips, so that no single piece of work is long
    for (let k = rows; k > 0; ) { const h = Math.min(k, Math.max(32, n >> 4)); t.scissor.set(0, this.row, n, h); this.go(this.m, t); if (rows > h) r.getContext().flush(); this.row += h; k -= h; }
    if (this.row >= n) { this.row = 0; this.seed++; const a = this.a; this.a = this.b; this.b = this.c; this.c = a; if (!this.made) { this.info[this.a].eye.copy(this.info[this.b].eye); this.info[this.a].off.copy(this.info[this.b].off); this.solo = true; } else this.solo = false; this.made++; U.uClA.value = this.t3[this.a].texture; U.uClB.value = this.t3[this.b].texture; }
    r.setRenderTarget(old); r.autoClear = ac;
    this.eye.copy(cam.position); this.eye.y = Math.min(this.eye.y, this.low); const K = U.uClK.value; this.shift(this.a, K[0]); this.shift(this.b, K[1]); K[0].w = this.solo ? 1 : smooth(0, 1, this.row / n); K[1].w = this.mid;
    const s = U.uSun.value, y = Math.max(s.y, 0.12); U.uClS.value.set((s.x / y) * 1150 - this.off.x, (s.z / y) * 1150 - this.off.z, this.u.uCov.value.x, S.day ? 0.30 * (1 - smooth(0.1, 0.4, S.over)) * smooth(0.12, 0.35, S.sun.y) : 0);
  }
}
