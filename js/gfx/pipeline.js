// Frame: shadows, live reflections, sky, main pass, then ambient occlusion, reflections, light shafts, anti-aliasing, bloom, exposure and the lens.
import { Movers } from './blur.js';
import * as T from '../lib/three.module.min.js';
import { U, all, useVersion } from './mats.js';
import { NOISE, ATMO } from './glsl.js';
import { PhoneKit } from './phone.js';
import { Rain } from './rain.js';
import { Clouds } from './clouds.js';
import { finalPC, look, CAM } from './final.js';
import { detailTex } from '../tex.js';
import { VOL_FS, volUniforms, pickLamps, pickGlow } from './fog.js';
import * as SH from './shadow.js';
import { MIR, Mirror } from './mirror.js';
import { surfMaps, surfSteps } from './surf.js';
import { wider } from './mb.js';
import { slimmer, sources, demote } from './core.js';
import { down, lower } from './guard.js';
import { Base } from './base.js';
import { Net } from './water.js';
// what the mirror hands to every surface shader
for (const k in MIR) if (!U[k]) { U[k] = MIR[k]; for (const m of all) m.uniforms[k] = MIR[k]; }
const QV = 'out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const HEAD = `precision highp float;precision highp int;precision highp sampler2DShadow;precision highp sampler3D;in vec2 vUv;layout(location=0) out vec4 o0;${NOISE}
uniform sampler2D tD,tN;uniform mat4 uIP,uIV,uV,uP;uniform vec3 uCam;uniform float uFrame,uNear,uFar,uSelf;uniform int uOne;
#define tx(s,u) textureLod(s,u,0.)
float linz(float d){return uNear*uFar/(uFar-d*(uFar-uNear));}
vec3 vpos(vec2 uv,float d){vec4 p=uIP*vec4(uv*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
vec3 unoct(vec2 e){e=e*2.-1.;vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);return normalize(n);}
`;
const PLAIN = '\n#define GLOW\n#define enc(c) (c)\n#define dec(c) (c)\n#define readE(t) tx(t,vec2(.5)).r\n#define showE(e,L) o0=vec4(e,L,0.,1.)\n';
const basePass = (fs, u = {}, pack = PLAIN) => new T.ShaderMaterial({ glslVersion: T.GLSL3, vertexShader: QV, fragmentShader: HEAD + pack + '\n' + fs, uniforms: Object.fromEntries(Object.entries({ uOne: U.uOne, ...u }).map(([k, v]) => [k, v && v.value !== undefined ? v : { value: v }])), depthTest: false, depthWrite: false });
const pass = basePass;
const SKY_FS = `${ATMO}uniform vec3 uSunD,uMoonD,uAmbZ,uAmbH;uniform vec4 uWx,uTwi;uniform float uNight;
// the colours of dawn (cool blue, pink, pale gold) and dusk (deep blue, magenta, amber), strongest towards the sun
vec3 twilight(vec3 d,vec3 s){float k=.5+.5*dot(normalize(d.xz+1e-5),normalize(s.xz+1e-5)),k3=k*k*k,el=d.y;vec3 h,m,z;if(uTwi.x>0.){h=mix(vec3(.62,.52,.76),vec3(1.75,1.10,.58),k3);m=mix(vec3(.38,.48,.86),vec3(1.20,.66,.72),k*k);z=vec3(.17,.34,.78);}else{h=mix(vec3(.46,.26,.52),vec3(2.1,.74,.16),k3);m=mix(vec3(.30,.21,.54),vec3(1.20,.33,.42),k*k);z=vec3(.09,.14,.46);}vec3 c=mix(mix(h,m,smoothstep(.02,.24,el)),z,smoothstep(.14,.72,el));float down=smoothstep(.02,-.20,s.y);return mix(c,vec3(.07,.13,.42),down*(1.-.85*k3*exp(-el*7.)))*.40*uTwi.z;}
void main(){float el=vUv.y*vUv.y,az=(vUv.x-.5)*6.2831853;float c=sqrt(max(0.,1.-el*el));vec3 d=vec3(cos(az)*c,el,sin(az)*c);vec3 s=atmo(d,normalize(uSunD),17.,vec3(1.));vec3 m=uNight>0.01?atmo(d,normalize(uMoonD+vec3(0.,.05,0.)),.62*uNight,vec3(.55,.72,1.)):vec3(0.);vec3 glow=vec3(.020,.030,.054)*uNight*(exp(-el*6.)*1.1+.20);vec3 sk=s+m+glow;float tw=(uTwi.x+uTwi.y)*.80;if(tw>0.)sk=mix(sk,twilight(d,normalize(uSunD))+sk*.22,tw);if(uWx.z>0.)sk=mix(sk,(uAmbZ+uAmbH)*(.135+.07*el),uWx.z*.97);o0=vec4(enc(sk),1.);}`;
const EXP_FS = `
#ifdef GLOW
uniform float uSc;
#endif
uniform vec4 uWx,uTwi;uniform sampler2D tC,tP;uniform float uDt,uNight,uReset;void main(){float s=0.,w=0.;for(int n=0;n<48*uOne;n++){vec2 u=(vec2(n%8,n/8)+.5)/vec2(8.,6.);float k=(1.-.6*length(u-.5))*mix(1.,u.y>.55?.35:1.3,uTwi.x+uTwi.y);vec4 c4=tx(tC,u);vec3 c=dec(c4.rgb);
#ifdef GLOW
float gl=c4.a;c=(c-vec3(gl))/uSc+gl;
#else
const float gl=0.;
#endif
s+=min(log2(max(dot(c,vec3(.25,.6,.15))-gl,1e-3)),mix(9.,-2.3,uNight))*k;w+=k;}float L=exp2(s/w);float key=mix(.36,.235,uNight)*(1.-uWx.z*(.20+.10*uWx.y))*(1.+.95*max(-uWx.x,0.)*(1.-uNight));float e=clamp(key/L,.10,mix(1.9,3.,uNight));float p=readE(tP);float k=1.-exp(-uDt*(e<p?2.6:1.5));showE(uReset>.5?e:mix(p,e,k),L);}`;
const rt = (w, h, o = {}) => { const t = new T.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, generateMipmaps: false, ...o }); return t; };
// phone draws at about 540 lines (px times scale) and the last pass enlarges that to px. tex and px are read by main.js
// mir: the mirror picture of the streets. s: size, n: drawn every n frames, looks: per street pixel, then how far away ledges, small things and people still show in it
// lod: how many pixels wide a bar of the city must look to be drawn
export const QUALITY = { base: { base: true, lod: 0.8, shadow: 1024, scale: 1, ao: 0, ssr: 0, vol: 0, lamps: 0, glow: 0, cube: 64, far: 260, trim: 170, clutter: 165, peds: 14, cars: 35, min: 1, aniso: 1, rain: 0, tex: 256, px: 1080 }, phone: { phone: true, lod: 1.2, shadow: 1024, scale: 0.75, ao: 1, lamps: 5, glow: 3, cube: 64, far: 260, trim: 150, clutter: 130, peds: 12, cars: 29, min: 0.66, aniso: 2, rain: 4000, tex: 256, px: 720 }, low: { phone: true, desk: true, lod: 0.75, shadow: 2048, scale: 1, ao: 1, lamps: 8, glow: 6, cube: 128, far: 320, trim: 190, clutter: 175, peds: 18, cars: 45, min: 0.6, aniso: 4, rain: 8000, px: 1080 }, medium: { lod: 0.6, shadow: 1536, scale: 0.85, ao: 1, ssr: 0, vol: 14, lamps: 8, glow: 8, cube: 128, far: 360, mir: { s: 0.35, n: 2, looks: 4, trim: 30, clutter: 60, reach: 90, peds: 0 }, trim: 200, clutter: 185, peds: 22, cars: 54, min: 0.55, aniso: 4, rain: 13000 }, high: { lod: 0.5, soft: true, shadow: 2048, scale: 1, ao: 1, ssr: 1, vol: 24, lamps: 12, glow: 11, cube: 256, side: 3, sun: 12, far: 420, mir: { s: 0.5, n: 2, looks: 6, trim: 60, clutter: 90, reach: 130, peds: 30 }, trim: 230, clutter: 210, peds: 28, cars: 74, min: 0.6, aniso: 8, rain: 20000 }, ultra: { ultra: true, lod: 0.4, soft: true, shadow: [4096, 4096, 3072], scale: 1, ao: 2, ssr: 2, vol: 36, lamps: 16, glow: 16, cube: 512, far: 520, mir: { s: 0.6, n: 1, looks: 9, trim: 80, clutter: 110, reach: 165, peds: 40 }, trim: 270, clutter: 240, peds: 44, cars: 115, min: 0.7, aniso: 16, rain: 30000 } };
// nearest first, so hidden surfaces are thrown away before their costly shading runs
const NEAR_FIRST = (a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || (a.z < b.z ? -1 : a.z > b.z ? 1 : a.id - b.id);
const REACH = [17, 60, 0]; // how far away a person still casts into each shadow map
const HALF_BOX = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
const CUBE = [[1, 0, 0, 0, 1, 0], [-1, 0, 0, 0, 1, 0], [0, 1, 0, 0, 0, -1], [0, -1, 0, 0, 0, 1], [0, 0, 1, 0, 1, 0], [0, 0, -1, 0, 1, 0]];
const _x = new T.Vector3(), _y = new T.Vector3(), _z = new T.Vector3(), _d = new T.Vector3(), _c = new T.Vector3(), _p = new T.Vector3(), _m = new T.Matrix4(), _f = new T.Frustum(), _P0 = new T.Matrix4();
const halton = (n, b) => { let f = 1, q = 0; while (n > 0) { f /= b; q += f * (n % b); n = Math.floor(n / b); } return q; };
const LATE = new Set(['wreck', 'bolt', 'beam', 'bits']); // see finish()
// what a pass of the picture does when the browser refuses its real shader: hand the picture on, or add nothing. Passes that are not here are simply not drawn
const HAND = 'o0=tx(tC,vUv);', PASS = { mSky: 'o0=vec4(enc(mix(uAmbH,uAmbZ,vUv.y)*.35),1.);', mAO: 'o0=vec4(1.);', mBlur: 'o0=tx(tA,vUv);', mSoft: 'o0=tx(tA,vUv);', mVol: 'o0=vec4(enc(vec3(0.)),1.);', mSSR: 'o0=vec4(0.);', mComp: HAND, mTAA: HAND, mCopy: HAND, mMix: 'vec4 v=tx(tV,vUv);o0=vec4(enc(dec(tx(tC,vUv).rgb)*v.a+dec(v.rgb)),1.);', 'p.mDown': HAND, mDown: 'o0=vec4(tx(tC,vUv).rgb*(uFirst>.5?uSc:1.),0.);', mUp: 'o0=tx(tB,vUv);', clouds: 'o0=vec4(0.,0.,0.,1.);',
  mExp: 'float L=0.;for(int i=0;i<4*uOne;i++)L+=.25*dot(dec(tx(tC,vec2(i&1,i>>1)*.5+.25).rgb),vec3(.25,.6,.15));showE(clamp(mix(.36,.235,uNight)/max(L/SC,1e-3),.1,2.),L);', mFinal: 'vec3 x=dec(tx(tC,vUv).rgb)*(EXPO*.5);x=pow(clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.),vec3(.4545));o0=vec4(mix(x,vec3(.015,.02,.028),uFade),1.);' };
const VITAL = /^(world|worldI|facade)$/; // no city without these
const depthOf = (m) => (Array.isArray(m) ? (m.depths ||= m.map((q) => q.depth)) : m.depth);
export class Pipeline {
  constructor(r, scene, cam, q) {
    this.thrift = 0; /* 0 to 2: how much the picture saves on shadows, reflections and far details to hold 60 frames a second (tune() in main.js) */ slimmer(r.getContext()); this.r = r; this.scene = scene; this.cam = cam; r.autoClear = false; r.outputColorSpace = T.LinearSRGBColorSpace; r.toneMapping = T.NoToneMapping; r.shadowMap.enabled = false; r.info.autoReset = false;
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), null); this.quad.frustumCulled = false; this.qs = new T.Scene(); this.qs.add(this.quad); this.qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.frame = 0; this.shCam = [0, 1, 2].map(() => new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)); this.scale = 1; this.W = this.H = 0; this.prevVP = new T.Matrix4(); this.VP = new T.Matrix4(); this.lens = { body: 0, blur: 1, hurt: 0, fov: 0, speed: 0, power: 0, fade: 0, wet: 0, drops: 0, aim: 0, focus: 20, dry: 0, slow: 1 }; this.exp = 1; this.cubeFace = 0; this.auto = true; this.shCam.forEach((k) => k.layers.set(1)); r.setOpaqueSort(NEAR_FIRST);
    (this.C = { tD: { value: null }, tN: { value: null }, uIP: { value: new T.Matrix4() }, uIV: { value: new T.Matrix4() }, uV: { value: new T.Matrix4() }, uP: { value: new T.Matrix4() }, uCam: U.uCam, uFrame: U.uFrame, uSelf: U.uSelf, uNear: { value: 0.1 }, uFar: { value: 1 } });
    this.mSky = pass(SKY_FS, { uTwi: U.uTwi, uSunD: U.uSunD, uMoonD: U.uMoonD, uNight: U.uNight, uAmbZ: U.uAmbZ, uAmbH: U.uAmbH, uWx: U.uWx });
    this.skyL = rt(256, 128, { wrapS: T.RepeatWrapping }); U.uSkyL.value = this.skyL.texture; this.expT = [rt(1, 1), rt(1, 1)]; this.rain = new Rain(this); this.clouds = new Clouds(r); this.net = new Net(U); this.mNet = this.net.m; this.mirror = new Mirror(this, U, pass, rt); [this.mMirror, this.mProbe] = this.mirror.mats; this.make(!!QUALITY[q].ultra); this.setQuality(q);
  }
  // the passes after the main one. The strongest level gets fuller versions of some of them
  make(ultra) {
    if (this.made === ultra) return; this.made = ultra; for (const k of ['mAO', 'mBlur', 'mVol', 'mSSR', 'mComp', 'mTAA', 'mDown', 'mUp', 'mExp', 'mFinal', 'mCopy', 'mOpen']) this[k]?.dispose(); const C = this.C, pass = (fs, u) => basePass(fs, u, (ultra ? '#define ULTRA\n' : '') + PLAIN);
    // Ambient occlusion at two reaches from the same looks: a small one for the dark line where things touch, a large one for corners, ledges and the ground under cars
    this.mAO = pass(`uniform vec2 uR;uniform float uN,uSpec;uniform vec3 uSun;void main(){vec2 sz=vec2(textureSize(tD,0)),v0=(floor(vUv*sz-.25)+.5)/sz;float d=tx(tD,v0).r;if(d>=.9999995){o0=vec4(1.);return;}vec3 p=vpos(v0,d);vec3 n=normalize(mat3(uV)*unoct(tx(tN,v0).rg));vec3 v=normalize(-p);p+=n*(.004+(-p.z)*.0015);const float R=3.,r=.55;float pr=clamp(R*uP[1][1]*.5/(-p.z),0.006,.34);float a0=ign(gl_FragCoord.xy,uFrame),j=h21(gl_FragCoord.xy+uFrame*7.13);float s=0.,sm=0.;int S=int(uN);
#ifdef ULTRA
#define STEPS 8
#else
#define STEPS 6
#endif
for(int i=0;i<S;i++){float ph=(float(i)+a0)*3.14159265/float(S);vec2 o=vec2(cos(ph),sin(ph))*pr*vec2(uR.y/uR.x,1.);vec3 dir=vec3(cos(ph),sin(ph),0.);vec3 od=dir-dot(dir,v)*v,ax=normalize(cross(dir,v));vec3 pn=n-ax*dot(n,ax);float pl=length(pn);float cn=clamp(dot(pn,v)/max(pl,1e-4),0.,1.),na=sign(dot(od,pn))*acos(cn),sn=sin(na);float vis=0.,vm=0.;for(int k=0;k<2*uOne;k++){float sg=k==0?-1.:1.;float h0=cos(na+sg*1.5707963),hc=h0,hm=h0;for(int q=0;q<STEPS*uOne;q++){float t=(float(q)+j)/float(STEPS);t*=t;vec2 u=(floor((v0+o*sg*max(t,.008))*sz)+.5)/sz;if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.))))break;vec3 w=vpos(u,tx(tD,u).r)-p;float l=length(w),c=dot(w/l,v);hc=max(hc,mix(h0,c,clamp((R-l)/(R*.7),0.,1.)));hm=max(hm,mix(h0,c,clamp((r-l)/(r*.6),0.,1.)));}
 float h=na+clamp(sg*acos(clamp(hc,-1.,1.))-na,-1.5707963,1.5707963);vis+=(cn+2.*h*sn-cos(2.*h-na))*.25;h=na+clamp(sg*acos(clamp(hm,-1.,1.))-na,-1.5707963,1.5707963);vm+=(cn+2.*h*sn-cos(2.*h-na))*.25;}s+=vis*pl;sm+=vm*pl;}float cs=1.;
#ifdef ULTRA
 // short walk towards the sun through the depth picture: the thin shadow right where two things touch, too small for the shadow maps
 vec3 L=normalize(mat3(uV)*uSun);float nl=dot(n,L);if(nl>.03&&uSpec>.05&&-p.z<45.){float len=.10+min(-p.z*.035,.55);for(int i=0;i<14*uOne;i++){float t=len*(float(i)+a0)/14.;vec3 w=p+L*(t+.004);vec4 c=uP*vec4(w,1.);vec2 u=c.xy/c.w*.5+.5;if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.))))break;float g=-w.z-linz(tx(tD,u).r);if(g>.004-w.z*.0012&&g<.05+len*.5){cs=smoothstep(.55,1.,t/len);break;}}cs=mix(1.,cs,smoothstep(.03,.15,nl)*smoothstep(45.,30.,-p.z)*uSpec);}
#endif
 o0=vec4(clamp(s/float(S),0.,1.),cs,clamp(sm/float(S),0.,1.),1.);}`, { ...C, uSun: U.uSun, uSpec: U.uSpec, uR: new T.Vector2(), uN: 2 });
    this.mBlur = pass(`uniform sampler2D tA;uniform vec2 uD;void main(){vec2 sz=vec2(textureSize(tD,0));float d0=linz(tx(tD,(floor(vUv*sz-.25)+.5)/sz).r);vec4 s=vec4(0.);float w=0.;for(int i=-3;i<=3*uOne;i++){vec2 u=vUv+uD*float(i);float d=linz(tx(tD,(floor(u*sz-.25)+.5)/sz).r);float k=exp(-abs(d-d0)/(d0*.02+.02))*exp(-float(i*i)*.12);s+=tx(tA,u)*k;w+=k;}o0=s/w;}`, { ...C, tA: null, uD: new T.Vector2() });
    this.mVol = pass(VOL_FS, { ...C, ...volUniforms(), uSteps: 20, uDust: (this.dust ||= { value: 1 }) });
    this.mSSR = pass(`uniform vec4 uMirA,uRoomA[8],uRoomB[8];uniform int uRooms;uniform float uRG;uniform sampler2D tC;uniform mat4 uPrev;void main(){o0=vec4(0.);float d=tx(tD,vUv).r;if(d>=.9999995)return;vec4 g=tx(tN,vUv);
#ifdef ULTRA
#define NS 48
#define RG uRG
#define GROW 1.09
#else
#define NS 26
#define RG .34
#define GROW 1.17
#endif
if(g.b>RG)return;vec3 p=vpos(vUv,d),wn=unoct(g.rg);float own=1.;if(uMirA.x>0.&&wn.y>.75){vec3 w=(uIV*vec4(p,1.)).xyz;if(abs(w.y-.08)<.1-p.z*.0008){bool ins=false;for(int k=0;k<uRooms;k++)if(all(greaterThan(w+vec3(0.,.05,0.),uRoomA[k].xyz))&&all(lessThan(w,uRoomB[k].xyz)))ins=true;if(!ins)own=1.-uMirA.x;if(own<=.01)return;}}vec3 n=mat3(uV)*wn;vec3 v=normalize(p);vec3 r=reflect(v,n);
#ifdef ULTRA
r=normalize(r+(vec3(h22(gl_FragCoord.xy+uFrame*3.7),h21(gl_FragCoord.yx+uFrame*1.3))-.5)*g.b*g.b*.8);if(dot(r,n)<.01)return;
#endif
if(r.z>.55)return;float j=ign(gl_FragCoord.xy,uFrame);float st=.10+(-p.z)*.018;vec3 q=p+n*(.02-p.z*.003);float t=st*j;float hit=0.;vec2 hu=vec2(0.);for(int i=0;i<NS*uOne;i++){t+=st;st*=GROW;vec3 w=q+r*t;vec4 c=uP*vec4(w,1.);if(c.w<=0.)break;vec2 u=c.xy/c.w*.5+.5;if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.))))break;float z=-linz(tx(tD,u).r);float df=z-w.z;if(df>0.&&df<st*1.6+.12){float a=t-st/GROW,b=t;for(int k=0;k<5*uOne;k++){float m=(a+b)*.5;vec3 wm=q+r*m;vec4 cm=uP*vec4(wm,1.);vec2 um=cm.xy/cm.w*.5+.5;if(-linz(tx(tD,um).r)>wm.z)b=m;else a=m;u=um;}hu=u;hit=1.;break;}}if(hit<.5)return;vec2 e=smoothstep(vec2(0.),vec2(.12),hu)*smoothstep(vec2(0.),vec2(.12),1.-hu);float k=own*e.x*e.y*(1.-smoothstep(RG*.35,RG,g.b))*smoothstep(.55,.1,r.z);vec4 wp=uIV*vec4(vpos(hu,tx(tD,hu).r),1.);vec4 pc=uPrev*wp;vec2 pu=pc.xy/pc.w*.5+.5;o0=vec4(min(tx(tC,pu).rgb,vec3(40.)),k);}`, { ...C, tC: null, uMirA: MIR.uMirA, uRoomA: U.uRoomA, uRoomB: U.uRoomB, uRooms: U.uRooms, uRG: 0.34, uPrev: { value: this.prevVP } });
    this.mComp = pass(`uniform vec4 uWx;uniform sampler2D tC,tA,tV,tS,uSkyL;uniform float uAO,uSSR,uFog,uNight;uniform vec3 uSunC,uAmbH;uniform samplerCube uCube;uniform vec4 uRoomA[8],uRoomB[8];uniform int uRooms;
void main(){vec4 c4=tx(tC,vUv);vec3 c=c4.rgb;float ow=1.-c4.a;float d=tx(tD,vUv).r;vec4 g=tx(tN,vUv);vec3 vp=vpos(vUv,min(d,.9999995));vec3 wd=mat3(uIV)*vp;float L=length(wd);wd/=L;vec4 v=vec4(0.);vec3 aq=vec3(0.);
 // the half-size pictures are read at the four spots around this pixel, each counting as much as its depth agrees, so nothing bleeds over an edge
 {float z0=linz(d),w=0.;vec2 sz=vec2(textureSize(tD,0)),ps=1./vec2(textureSize(tV,0)),b=floor(vUv/ps-.5)+.5;for(int i=0;i<4*uOne;i++){vec2 o=vec2(i&1,i>>1),u=(b+o)*ps,f=1.-abs(vUv/ps-(b+o));float k=(f.x*f.y+.01)*(1e-5+exp(-abs(linz(tx(tD,(floor(u*sz-.25)+.5)/sz).r)-z0)/(z0*.02+.02)));v+=tx(tV,u)*k;aq+=tx(tA,u).rgb*k;w+=k;}v/=w;aq/=w;}
 if(d<.9999995){if(uAO>.5){
#ifdef ULTRA
 c*=1.-(1.-g.a)*(1.-aq.g);
#endif
 // only light from the sky and from around is held back, never the sun or a lamp
 float a=pow(clamp(aq.r*1.04,0.,1.),1.45)*pow(clamp(aq.b*1.04,0.,1.),.8);c*=1.-(1.-a)*(.06+.94*g.a);}
 if(uSSR>.5){vec4 s=tx(tS,vUv);if(s.a>.01){vec3 n=unoct(g.rg);float nv=clamp(dot(n,-wd),0.,1.);float F=.045+.955*pow(1.-nv,5.);vec3 e=textureLod(uCube,reflect(wd,n),1.2).rgb;c+=max((s.rgb-e)*F*s.a,-c*.85);}}
 bool ins=false;for(int k=0;k<uRooms;k++)if(all(greaterThan(uCam,uRoomA[k].xyz))&&all(lessThan(uCam,uRoomB[k].xyz)))ins=true;
 float y0=uCam.y,y1=uCam.y+wd.y*L;float H=62.;float hd=abs(wd.y)>1e-3?(exp(-max(y0,0.)/H)-exp(-max(y1,0.)/H))*H/(wd.y):L*exp(-max(y0,0.)/H);float od=(max(hd,0.)*.00075+L*.00011)*uFog+L*L*2.2e-7;float f=1.-exp(-od);float el=clamp(wd.y,0.,1.)*.4+.02;vec3 fc=tx(uSkyL,vec2(atan(wd.z,wd.x)/6.2831853+.5,sqrt(el))).rgb;c=mix(c,fc*.92+uWx.w*vec3(.30,.37,.52),f);ow*=1.-f;}
 c=c*v.a+v.rgb;if(any(isnan(c))||any(isinf(c)))c=vec3(0.);o0=vec4(clamp(c,0.,300.),1.-ow*v.a);}`, { ...C, tC: null, tA: null, tV: null, tS: null, uWx: U.uWx, uSkyL: U.uSkyL, uAO: 1, uSSR: 1, uFog: U.uFog, uNight: U.uNight, uSunC: U.uSunC, uAmbH: U.uAmbH, uCube: U.uCube, uRoomA: U.uRoomA, uRoomB: U.uRoomB, uRooms: U.uRooms });
    this.mTAA = pass(`uniform sampler2D tC,tH;uniform mat4 uPrev;uniform vec2 uPx,uJ;uniform float uReset;vec3 y(vec3 c){c=c/(1.+max(c.r,max(c.g,c.b)));return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}vec3 iy(vec3 c){vec3 r=vec3(c.x+c.y-c.z,c.x+c.z,c.x-c.y-c.z);r=max(r,0.);return r/max(1.-max(r.r,max(r.g,r.b)),1e-3);}
vec4 cat(vec2 u){vec2 s=1./uPx,p=u*s,c=floor(p-.5)+.5,f=p-c;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f);vec2 w=w1+w2,o=w2/w,a=(c-1.)*uPx,b=(c+2.)*uPx,m=(c+o)*uPx;vec4 r=tx(tH,vec2(m.x,a.y))*w.x*w0.y+tx(tH,vec2(a.x,m.y))*w0.x*w.y+tx(tH,m)*w.x*w.y+tx(tH,vec2(b.x,m.y))*w3.x*w.y+tx(tH,vec2(m.x,b.y))*w.x*w3.y;float k=w.x*w0.y+w0.x*w.y+w.x*w.y+w3.x*w.y+w.x*w3.y;r/=k;return vec4(max(r.rgb,0.),r.a);}
void main(){vec2 bu=vUv;float bd=1.;for(int n=0;n<9*uOne;n++){vec2 u=vUv+vec2(n%3-1,n/3-1)*uPx;float d=tx(tD,u).r;if(d<bd){bd=d;bu=u;}}vec4 c4=tx(tC,vUv);vec3 c0=y(c4.rgb);vec3 m1=vec3(0.),m2=vec3(0.);float al=c4.a,ah=al;for(int n=0;n<9*uOne;n++){vec4 q=tx(tC,vUv+vec2(n%3-1,n/3-1)*uPx);al=min(al,q.a);ah=max(ah,q.a);vec3 c=y(q.rgb);m1+=c;m2+=c*c;}m1/=9.;vec3 sd=sqrt(max(m2/9.-m1*m1,0.));vec2 pu;float lz=linz(bd);if(lz<uSelf)pu=vUv;else{vec4 w=uIV*vec4(vpos(bu,bd),1.);vec4 p=uPrev*w;pu=p.xy/p.w*.5+.5+(vUv-bu);}if(uReset>.5||any(lessThan(pu,vec2(0.)))||any(greaterThan(pu,vec2(1.)))){o0=vec4(iy(c0),c4.a);return;}vec4 h4=cat(pu);vec3 h=y(h4.rgb);float mv=length((pu-vUv)/uPx);vec3 lo=m1-sd*1.25,hi=m1+sd*1.25;vec3 cc=(lo+hi)*.5,ex=(hi-lo)*.5+1e-4,dv=h-cc;vec3 a=abs(dv/ex);float ma=max(a.x,max(a.y,a.z));if(ma>1.)h=cc+dv/ma;float k=mix(.075,.18,clamp(mv*.06,0.,1.));if(lz<uSelf)k=.35;o0=vec4(min(iy(mix(h,c0,k)),vec3(200.)),mix(clamp(h4.a,al,ah),c4.a,k));}`, { ...C, tC: null, tH: null, uPrev: { value: this.prevVP }, uPx: new T.Vector2(), uJ: new T.Vector2(), uReset: 1 });
    this.mDown = pass(`uniform sampler2D tC;uniform vec2 uPx;uniform float uFirst,uGlow,uSc;vec4 s(vec2 o){vec4 q=tx(tC,vUv+o*uPx);if(uFirst<.5)return q;vec3 c=q.rgb;float f=max(1.-q.a,0.),l=dot(c,vec3(.25,.6,.15)),b=min(f,1.);vec3 g=c*(b*uGlow/(1.+l*b*uGlow*.09)+max(f-1.,0.));return vec4(c/(1.+dot(c,vec3(.3))*.08)*uSc+g,dot(g,vec3(.25,.6,.15)));}void main(){vec4 a=s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.));vec4 b=s(vec2(-2.,-2.))+s(vec2(2.,-2.))+s(vec2(-2.,2.))+s(vec2(2.,2.))+2.*(s(vec2(0.,-2.))+s(vec2(0.,2.))+s(vec2(-2.,0.))+s(vec2(2.,0.)))+4.*s(vec2(0.));o0=a*.125+b*.03125;}`, { tC: null, uPx: new T.Vector2(), uFirst: 0, uGlow: 5, uSc: 0.35 });
    this.mUp = pass(`uniform sampler2D tC,tB;uniform vec2 uPx;uniform float uK;void main(){vec3 c=vec3(0.);for(int n=0;n<9*uOne;n++){int i=n%3-1,j=n/3-1;c+=tx(tC,vUv+vec2(i,j)*uPx).rgb*(i==0?2.:1.)*(j==0?2.:1.);}// each size takes its share from the next wider one: nothing is added, light is only spread, with a long gentle tail
o0=vec4(mix(tx(tB,vUv).rgb,c/16.,uK),1.);}`, { tC: null, tB: null, uPx: new T.Vector2(), uK: 0.85 });
    this.mExp = pass(EXP_FS, { uSc: 0.35, uTwi: U.uTwi, uWx: U.uWx, tC: null, tP: null, uDt: 0.016, uNight: U.uNight, uReset: 1 });
    this.mFinal = finalPC(pass, C, this.prevVP); this.move = new Movers(this, pass, C);
    this.mOpen = pass('layout(location=1) out vec4 o1;uniform highp sampler2D tC;void main(){uvec4 k=floatBitsToUint(texelFetch(tC,ivec2(gl_FragCoord.xy),0));o0=vec4(unpackHalf2x16(k.x),unpackHalf2x16(k.y));o1=vec4(unpackHalf2x16(k.z),unpackHalf2x16(k.w));}', { tC: null });
    this.mCopy = pass('uniform sampler2D tC;void main(){o0=tx(tC,vUv);}', { tC: null });
  }
  setQuality(q) {
    if (q === 'base') { this.base ||= new Base(this); this.q = { ...QUALITY.base }; this.qn = q; if (this.sh) { this.sh.forEach((s) => { s.depthTexture.dispose(); s.dispose(); }); this.sh = null; this.cubes?.forEach((c) => c.dispose()); this.free(); this.clouds.free(); this.blk?.dispose(); this.blk = null; } useVersion(false, false, false); this.phone = null; this.base.dress(); this.W = 0; for (const o of this.scene.children) if (o.userData.phone) o.visible = false; return; }
    if (this.base) { this.base.undress(); for (const m of sources()) m.build(); this.base = null; }
    if (!QUALITY[q].phone && !this.floats()) q = 'phone'; this.q = { ...QUALITY[q] }; this.qn = q; this.net.size(this.q.phone ? 256 : 512); surfMaps(this.r, q); if (!this.q.phone) this.make(!!this.q.ultra); this.sh?.forEach((s) => { s.depthTexture.dispose(); s.dispose(); }); this.free(); const big = this.r.capabilities.maxTextureSize, S = this.q.shadow, SS = [0, 1, 2].map((c) => Math.min(big, S[c] || S)), kit = (this.phone = this.q.phone ? (this.kit ||= new PhoneKit(this, { pass, rt, SKY_FS, EXP_FS })) : null); useVersion(!!kit, !!kit?.fmt.ldr, !!this.q.ultra); this.rain.build(kit ? kit.pack : PLAIN, !kit); if (this.q.ultra && !U.uDetail.value) U.uDetail.value = detailTex(); for (const o of this.scene.children) if (o.userData.phone) o.visible = !!kit && o.userData.on > 0;
    this.sh = kit ? [kit.shadowMap(S), kit.shadowMap(S)] : SS.map((S) => { const t = new T.WebGLRenderTarget(S, S, { depthBuffer: true, minFilter: T.NearestFilter, magFilter: T.NearestFilter, format: T.RedFormat, type: T.UnsignedByteType }); t.depthTexture = new T.DepthTexture(S, S, T.UnsignedIntType); t.depthTexture.compareFunction = T.LessEqualCompare; t.depthTexture.minFilter = t.depthTexture.magFilter = T.LinearFilter; return t; }); U.uSh0.value = this.sh[0].depthTexture; U.uSh1.value = this.sh[1].depthTexture; U.uSh2.value = this.sh[2]?.depthTexture || null; kit ? U.uShS.value.set(24, 130, this.q.far, 1.3 / S) : (U.uShS.value.set(15, 70, this.q.far, 0), U.uShR.value.set(26, 112, 1.44 * this.q.far, 2 / SS[1])); this.blk?.dispose(); this.blk = this.q.soft && !kit && U.uShB && SH.Blockers ? new SH.Blockers(this) : null; if (U.uShB) U.uShB.value = this.blk ? this.blk.texture : null; U.uSkyL.value = (kit ? kit.sky : this.skyL).texture; this.shReady = 0; this.cubes?.forEach((c) => c.dispose()); const cs = this.q.cube; this.cubes = [0, 1].map(() => new T.WebGLCubeRenderTarget(cs, { type: T.HalfFloatType, ...kit?.fmt.light, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter })); this.cubeCam = Array.from({ length: 6 }, () => new T.PerspectiveCamera(-90, 1, 0.5, 1800)); this.cw = 0; U.uCube.value = this.cubes[1].texture; U.uCubeL.value = Math.log2(cs) - 1; this.cubeN = 0; this.W = 0;
  }
  // can this browser draw into half-float pictures at all? If not, the phone version has a way round it
  floats() { if (this.fl === undefined) { const gl = this.r.getContext(), t = rt(4, 4), old = this.r.getRenderTarget(); this.r.setRenderTarget(t); this.fl = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE && !!gl.getExtension('EXT_color_buffer_float'); this.r.setRenderTarget(old); t.dispose(); } return this.fl; }
  // hand back the memory of the pictures that depend on the screen size
  free() { for (const k of ['fold', 'main', 'obj', 'ao', 'ao2', 'vol', 'vol2', 'ssr', 'comp']) this[k]?.dispose(); this.mirror.free(); this.taa?.forEach((t) => t.dispose()); this.bl?.forEach((t) => t.dispose()); this.bu?.forEach((t) => t.dispose()); this.kit?.free(); }
  size(w, h) { if (this.base) { this.outW = this.W = w; this.outH = this.H = h; return; } const s = this.q.scale * this.scale; const W = Math.max(64, Math.round((w * s) / 2) * 2), H = Math.max(64, Math.round((h * s) / 2) * 2); if (W === this.W && H === this.H && this.outW === w && this.outH === h) return; this.outW = w; this.outH = h; if (W !== this.W || H !== this.H) { this.W = W; this.H = H; this.reset = true; if (this.phone) { this.mirror.size(W, H); this.phone.size(W, H); return; } this.free(); this.mirror.size(W, H); this.main = new T.WebGLRenderTarget(W, H, { count: 2, type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: true }); this.main.textures[1].minFilter = this.main.textures[1].magFilter = T.NearestFilter; this.main.depthTexture = new T.DepthTexture(W, H, T.UnsignedIntType); this.fold = new T.WebGLRenderTarget(W, H, { type: T.FloatType, format: T.RGBAFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: true }); this.fold.depthTexture = this.main.depthTexture; const hw = W / 2, hh = H / 2; this.obj = rt(hw, hh, { type: T.UnsignedByteType }); this.ao = rt(hw, hh, { type: T.UnsignedByteType }); this.ao2 = rt(hw, hh, { type: T.UnsignedByteType }); this.vol = rt(hw, hh); this.vol2 = rt(hw, hh); this.ssr = this.q.ssr === 2 ? rt(W, H) : rt(hw, hh); this.comp = rt(W, H); this.taa = [rt(W, H), rt(W, H)]; this.bl = []; this.bu = []; let a = W, b = H; for (let i = 0; i < 7; i++) { a = Math.max(4, a >> 1); b = Math.max(4, b >> 1); this.bl.push(rt(a, b)); this.bu.push(rt(a, b)); } } }
  go(m, t) { this.quad.material = m; this.r.setRenderTarget(t); this.r.render(this.qs, this.qc); }
  // where everybody is. People are posed on the graphics card, so their place is read from the hip row of the shared bone picture
  look(casters) {
    const list = (this.people ||= []), p = this.cam.position; let fresh = false; list.length = 0; this.hid ||= [];
    // Only meshes in the casters list get their shadow shader. Anything else on the shadow layer would read the shadow map it is drawn into, which browsers refuse, so it is taken off that layer
    const key = this.scene.children.length * 4096 + casters.length; if (key !== this.key) { this.key = key; fresh = true; const set = new Set(casters); this.scene.traverse((o) => { if (o.isMesh && o.layers.mask & 2 && !set.has(o)) o.layers.disable(1); }); }
    for (let i = 0; i < casters.length; i++) {
      const o = casters[i], u = Array.isArray(o.material) && o.material[0].uniforms.uBones;
      if (u) { const b = u.value.image.data, h = o.material[0].uniforms.uRow.value * u.value.image.width * 4, s = (o.userData.ball ||= new T.Sphere()); s.center.set(b[h + 1] * 0.95 + b[h + 3], b[h + 5] * 0.95 + b[h + 7], b[h + 9] * 0.95 + b[h + 11]); s.radius = 1.7; o.userData.away = s.center.distanceTo(p); list.push(o); }
      else if (o.userData.trim || o.userData.clutter || o.userData.near || o.userData.kit || o.userData.far || o.userData.slab) { const s = o.boundingSphere || o.geometry.boundingSphere; o.userData.away = s.center.distanceTo(p) - s.radius; }
    }
    if (fresh) this.mirror.pick(this.scene, list);
  }
  // The bars of every block, widest first: draws those that look at least px wide from where they are (per metre of distance), never those under min metres, and none in blocks beyond reach
  lod(casters, px, min = 0, reach = 1e9) { for (let i = 0; i < casters.length; i++) { const o = casters[i], k = o.userData.kit; if (!k || !o.visible) continue; const n = this.warming ? k.length : o.userData.away > reach ? 0 : wider(k, Math.max(min, px * o.userData.away)); if (n) o.geometry.instanceCount = n; else this.hide(o); } }
  // trees further away than d metres are drawn with fewer and larger leaves
  coarse(casters, d) { if (this.warming) return; for (let i = 0; i < casters.length; i++) { const o = casters[i], f = o.userData.far && o.visible && o.userData.away > d && o.geometry.userData.far; if (f) { (this.swapped ||= []).push(o, o.geometry); o.geometry = f; } } }
  hide(o) { o.visible = false; this.hid.push(o); }
  showAll() { for (const o of this.hid) o.visible = true; this.hid.length = 0; const s = this.swapped; if (s?.length) { for (let i = 0; i < s.length; i += 2) s[i].geometry = s[i + 1]; s.length = 0; } }
  hidePeople(cam, reach) { if (this.warming) return; _f.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const o of this.people) if (o.visible && (o.userData.away > reach || !_f.intersectsSphere(o.userData.ball))) this.hide(o); }
  shadows(casters, force) {
    const cam = this.cam, r = this.r, f = this.frame, z = _z.copy(U.uSun.value).normalize(), x = _x.set(0, 1, 0).cross(z).normalize(), y = _y.crossVectors(z, x), dir = cam.getWorldDirection(_d), mats = (this.mats ||= []);
    const at = (this.shAt ||= [0, 1, 2].map(() => new T.Vector3())); // from where the light came when each map was drawn. A stroke of lightning turns it at once, and the shadows with it
    for (let c = 0; c < 3; c++) {
      // the middle map is redrawn every second frame, the far one every sixth or less, never both in the same frame
      if (!force && ((c === 1 && f % 2) || (c === 2 && f % ((this.q.sun || 6) * (1 + this.thrift)) !== 1)) && at[c].dot(z) > 0.999) continue; at[c].copy(z);
      const R0 = c === 0 ? 13 : c === 1 ? 56 : this.q.far * 0.72, ctr = _c.copy(cam.position).addScaledVector(dir, R0 * 0.62), tx = (2 * R0) / this.sh[c].width, a = Math.round(ctr.dot(x) / tx) * tx, b = Math.round(ctr.dot(y) / tx) * tx, d = ctr.dot(z), k = this.shCam[c], back = 420;
      k.left = -R0; k.right = R0; k.top = R0; k.bottom = -R0; k.near = 0; k.far = back + (c === 2 ? 700 : 220);
      k.position.copy(x).multiplyScalar(a).addScaledVector(y, b).addScaledVector(z, d + back); k.quaternion.setFromRotationMatrix(_m.makeBasis(x, y, z)); k.updateMatrixWorld(true); k.updateProjectionMatrix(); U.uShM.value[c].copy(HALF_BOX).multiply(k.projectionMatrix).multiply(k.matrixWorldInverse);
      this.hidePeople(k, REACH[c]); this.lod(casters, 0.0022, c ? tx * 2 : 0); this.coarse(casters, c ? -1e9 : 25); mats.length = 0;
      for (let i = 0; i < casters.length; i++) { const o = casters[i]; if (o.visible && o.userData.casc !== undefined && c > o.userData.casc && !this.warming) this.hide(o); else if (o.visible && o.userData.near && o.userData.away > 28 && !this.warming) this.hide(o); mats.push(o.material); if (o.visible) o.material = depthOf(o.material); }
      r.setRenderTarget(this.sh[c]); r.clear(true, true, false); r.render(this.scene, k);
      for (let i = 0; i < mats.length; i++) casters[i].material = mats[i]; this.showAll(); this.blk?.update(c); if (force) r.getContext().flush();
    }
    U.uShS.value.w = this.blk ? SH.sunSize(z.y, U.uWx.value.z) : 0;
  }
  // live reflections: one side of the cube each frame, shown once all six are new
  cube(casters, n = 1) {
    if (U.uWx.value.w > 0.02 && n === 1 && !this.warming) return; const r = this.r, cam = U.uCam.value; if (n === 6) this.cubeFace = 0; const fl = U.uWx.value.w; U.uWx.value.w = 0; this.coarse(casters, -1e9); this.lod(casters, 1.4 / this.q.cube, this.phone ? 0.5 : 0.25);
    if (!this.warming) for (const o of casters) if (o.visible && ((o.userData.clutter && (this.phone || o.userData.away > 60)) || (o.userData.slab && o.userData.away > 160))) this.hide(o);
    for (let i = 0; i < n; i++) {
      const f = this.cubeFace, c = this.cubeCam[f], t = this.cubes[this.cw], d = CUBE[f]; if (f === 0) { this.cpos ||= new T.Vector3(); this.cpos.copy(this.cam.position); this.cpos.y = Math.max(this.cpos.y + 1.2, 2.5); }
      c.position.copy(this.cpos); c.up.set(d[3], d[4], d[5]); c.lookAt(this.cpos.x + d[0], this.cpos.y + d[1], this.cpos.z + d[2]); c.updateMatrixWorld(); c.layers.set(2);
      _p.copy(cam); cam.copy(this.cpos); U.uPass.value = 1; const gm = t.texture.generateMipmaps; t.texture.generateMipmaps = f === 5; r.setRenderTarget(t, f); r.clear(true, true, false); r.render(this.scene, c); t.texture.generateMipmaps = gm; U.uPass.value = 0; cam.copy(_p);
      this.cubeFace = (f + 1) % 6; if (f === 5) { U.uCube.value = t.texture; this.cw ^= 1; this.cubeN++; } if (n > 1) r.getContext().flush();
    }
    this.showAll(); r.setRenderTarget(null); U.uWx.value.w = fl;
  }
  // Compile every shader this level uses and send every mesh and texture to the graphics card while the loading bar is up, so nothing stalls during play.
  // The page gets a turn every 25 ms or so. casters is world.casters. tell(f) hears how far it has come, 0 to 1. Call once, after everything has been added to the scene.
  // Waits until the graphics process has really done what it was asked so far, and looks only from a timer, so it always gets a pause between two pieces of work
  async calm(ms = 4) {
    const gl = this.r.getContext(); if (gl.isContextLost?.()) throw new Error('the graphics card stopped'); let f = null; try { f = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); } catch {} const t0 = performance.now(); do await new Promise((q) => setTimeout(q, ms)); while (f && performance.now() - t0 < 20000 && !gl.isContextLost?.() && gl.clientWaitSync(f, 0, 0) === gl.TIMEOUT_EXPIRED); if (gl.isContextLost?.()) throw new Error('the graphics card stopped'); if (f) gl.deleteSync(f);
  }
  // Makes every shader and surface map of level q while the first picture stays on the screen. Twins of the materials hold the finished shaders until the level is switched on, so the switch has nothing left to compile
  async prepare(q, tell) {
    const r = this.r, g = new T.PlaneGeometry(), hold = new T.Scene(), to = QUALITY[q], P = (to.phone || !this.floats()) && !to.base, kit = P ? (this.kit ||= new PhoneKit(this, { pass, rt, SKY_FS, EXP_FS })) : null, L = [], twins = (this.twins ||= []); for (const m of twins) m.dispose(); twins.length = 0; if (!P) this.make(!!to.ultra);
    const twin = (m) => { const t = new T.ShaderMaterial({ name: m.name, glslVersion: T.GLSL3, uniforms: m.uniforms, vertexShader: m.vertexShader, fragmentShader: m.fragmentShader, side: m.side, transparent: m.transparent, blending: m.blending }); t.forceSinglePass = m.forceSinglePass; t.of = m; twins.push(t); return t; }, seen = new Set();
    // the texts of level q, each once. After a refusal it runs again and finds what the refused ones became
    const gather = (first) => { useVersion(P, !!kit?.fmt.ldr, !!to.ultra); for (const m of sources()) { if (m.isBase) m.build(); } first?.(); for (const m of sources()) { if ((m.only && !kit) || (m.full && kit)) continue; for (const k of [m, m.depth]) if (k && !seen.has(k.vertexShader + k.fragmentShader)) { seen.add(k.vertexShader + k.fragmentShader); L.push(twin(k)); } } useVersion(false, false, false); this.base?.dress(); };
    gather();
    const own = kit ? kit.shaders : Object.values(this).filter((m) => m?.isShaderMaterial); this.recall(own); L.push(...own); let n = 0;
    for (const m of L) {
      if (!this.base) break; await tell?.(n++ / (L.length + 30), 'Better graphics: ' + (m.name || 'effect ' + n)); const [o, bad] = await this.ready(m, g, hold); if (o.isInstancedMesh) o.dispose();
      if (bad) { if (m.of) gather(() => this.swap(m.of)); else if (this.swap(m)) L.push(m); }
    }
    let k = 0; if (this.base) for (const _ of surfSteps(r, q)) { await tell?.((L.length + Math.min(29, k++)) / (L.length + 30), 'Better graphics: stone and steel ' + k); await this.calm(); }
    g.dispose();
  }
  // One shader at a time, start to finish. All at once they fill the memory of the graphics process on Windows and keep it busy for so long that the browser takes it for dead.
  // Gives back the mesh that wears it and what the compiler had against it, '' for nothing. It is asked only when it is done, before that the answer would hold everything up
  async ready(m, g, hold) {
    const r = this.r, gl = r.getContext(), o = m.name.startsWith('worldI') ? new T.InstancedMesh(g, m, 1) : new T.Mesh(g, m); hold.add(o); r.compile(hold, this.cam); hold.remove(o); const p = r.properties.get(m).currentProgram;
    if (p?.isReady && r.extensions.has('KHR_parallel_shader_compile')) for (const t0 = performance.now(); !p.isReady() && performance.now() - t0 < 60000 && !gl.isContextLost(); ) await new Promise((k) => setTimeout(k, 4));
    await this.calm(); const bad = p && gl.guard ? gl.guard.ask(p.program) : ''; if (p && !bad) p.getUniforms(); return [o, bad];
  }
  // the name of a pass, by the place where it is kept
  nameOf(m) { if (m === this.clouds.m) return 'clouds'; for (const [o, a] of [[this, ''], [this.kit, 'p.']]) for (const k in o) if (o[k] === m) return a + k; return ''; }
  // the browser refused m: a simpler shader takes its place. False when nothing simpler is left and it is just not drawn. An error when the picture cannot do without it
  swap(m) {
    const stop = (n) => { throw Object.assign(new Error('the browser refused a shader: ' + n), { refused: n }); }; if (this.base && m.isBase) { this.base.refuse(m); return true; }
    if (m.build || /-d$/.test(m.name)) { const ok = demote(m); if (VITAL.test(m.name) && down.get(m.name) > 2) { for (const k of [...down.keys()]) if (VITAL.test(k) && down.get(k) > 2) lower(k, 2); stop(m.name); } return ok; }
    const n = this.nameOf(m); if (n === 'mOpen') stop(n); if (this.plainly(m, n)) { lower('pass ' + n, 1); return true; } return false;
  }
  plainly(m, n) { const t = PASS[n] || PASS[n.replace('p.', '')], f = m.fragmentShader, i = f.lastIndexOf('void main('); if (!t || m.plain || i < 0) return false; m.plain = true; m.fragmentShader = f.slice(0, i) + `void main(){${t.replace('EXPO', n[0] === 'p' ? 'vE' : 'readE(tE)').replace('SC', n[0] === 'p' ? '1.' : 'uSc')}}`; m.needsUpdate = true; return true; }
  // passes that were refused last time start with the simple version
  recall(list) { for (const m of list) if (!m.build && !m.plain) { const n = this.nameOf(m); if (down.has('pass ' + n)) this.plainly(m, n); } }
  // something was refused at its first use, in the middle of play. Nothing was drawn with it, and from this frame on the simpler shader is used
  heal(list) {
    const P = this.r.properties, S = [...sources()], own = [...S, ...S.map((m) => m.depth), ...(this.phone ? this.phone.shaders : Object.values(this).filter((m) => m?.isShaderMaterial)), this.clouds.m].filter(Boolean);
    try { for (const p of list) { for (const [m, f] of own.filter((m) => P.get(m).currentProgram?.program === p).map((m) => [m, m.fragmentShader])) if (m.fragmentShader === f) this.swap(m); if (this.blk && Object.values(this.blk.m).some((m) => P.get(m).currentProgram?.program === p)) { this.blk.dispose(); this.blk = null; U.uShB.value = null; } } }
    catch (e) { if (!e.refused || !this.broken) throw e; this.broken(e); }
  }
  async warm(casters, tell = null) {
    if (this.base) return this.base.warm((ms) => this.calm(ms), tell);
    { const t = this.target; this.target ||= rt(64, 64); this.scratch = this.target === t ? null : this.target; } look.step(); pickGlow(this.scene, this.cam, 1); // the shapes that shine are found now, while the pictures of the signs are still in memory
   
    let part = 0; const r = this.r, kit = this.phone, g = new T.PlaneGeometry(), hold = new T.Scene(), skip = (o) => o.userData.phone && !kit; let t = performance.now(); const rest = async (ms = 25) => { if (performance.now() - t < ms) return; await tell?.(Math.min(1, part)); await new Promise((q) => setTimeout(q, 0)); t = performance.now(); };
    const late = (m) => LATE.has(m?.name?.replace(/-d$/, '')), list = kit ? [...kit.shaders] : Object.values(this).filter((m) => m?.isShaderMaterial); for (const m of all) { if ((m.only && !kit) || (m.full && kit)) continue; list.push(m); if (m.depth) list.push(m.depth); } list.push(this.rain.mat); this.recall(list); this.late = list.filter(late); for (const m of this.late) list.splice(list.indexOf(m), 1);
    const made = [];
    const calm = (ms) => this.calm(ms);
    try {
      this.clouds.setup(this.qn, kit?.fmt); await calm(); this.recall([this.clouds.m]); list.push(this.clouds.m);
      for (const m of list) {
        for (let k = 0; k < 4; k++) { const [o, bad] = await this.ready(m, g, hold); if (!k) made.push(o); if (!bad || !this.swap(m)) break; } part += 0.4 / list.length; await tell?.(Math.min(1, part), 'Warming up: ' + (m.name || 'effect')); t = performance.now();
      }
    } catch (e) { if (e.refused || r.getContext().isContextLost()) throw e; console.warn('early compile skipped', e); }
    await tell?.(Math.min(1, part), 'First sky'); await this.clouds.first(this.cam, this.qn, kit?.fmt, calm); await tell?.(Math.min(1, part), 'First small picture');
    // show the objects one at a time in a very small picture, which sends their meshes and textures over in small portions
    const kept = [], hidden = [], q = this.q, fade = this.lens.fade; this.scene.traverse((o) => { if (skip(o)) return; if (late(Array.isArray(o.material) ? o.material[0] : o.material)) { if (o.visible) hidden.push(o); o.visible = false; return; } kept.push([o, o.visible, o.frustumCulled, o.count, o.geometry?.instanceCount]); o.visible = false; o.frustumCulled = false; if (o.count === 0) o.count = 1; if (o.geometry?.instanceCount === 0) o.geometry.instanceCount = 1; });
    this.q = { ...q, ao: 2, ssr: q.ssr || 1, scale: 1 }; this.warming = true; this.lens.fade = 1; this.size(64, 64); this.shReady = 0;
    try {
      this.render(1 / 60, casters, true); part = 0.6; await rest(0); this.shReady = 0; // makes every target, so nothing below reads one that is not there yet
      await calm(); // Direct3D makes a shader anew for a picture with two layers. That happens at its first draw, so every surface is drawn once, as nothing at all, into the picture it is meant for, again one at a time
      // and into the other kinds it appears in: one side of the reflections, the mirror under the street, a shadow map
      const deep = new Set(all.map((m) => m.depth)); for (const o of made) { const m = o.material, d = deep.has(m); if (!d && !all.includes(m)) continue; for (const [k, face] of d ? [[this.sh[0]]] : m.transparent ? [[kit ? kit.main : this.main]] : [[kit ? kit.main : this.fold], [this.cubes[this.cw], 0], [this.mirror.raw]]) if (k) { await tell?.(part, 'Every surface once: ' + (m.name || 'effect') + (face === 0 ? ', reflections' : '')); const t1 = performance.now(), away = document.hidden; this.touch(o, k, face); await calm(); if (this.careful && !away && !document.hidden && performance.now() - t1 > this.careful) throw new Error('too slow'); } part += 0.05 / all.length; await rest(); }
      await tell?.(part, 'Every object once'); this.scene.visible = true; for (const o of this.scene.children) { if (skip(o)) continue; o.traverse((c) => { c.visible = !late(Array.isArray(c.material) ? c.material[0] : c.material); }); if (kit) { r.setRenderTarget(kit.main); r.render(this.scene, this.cam); } else this.city(false); o.visible = false; part += 0.3 / this.scene.children.length; if (performance.now() - t > 25) await calm(1); await rest(); }
      // then draw a frame or two with every object shown and every effect on
      for (const [o] of kept) o.visible = true; await calm(); await tell?.(Math.min(1, part), 'First full picture'); this.render(1 / 60, casters, true); if (!kit) { await calm(); await rest(0); this.cut = true; this.render(1 / 60, casters, true); }
      await calm();
    } finally {
      r.setRenderTarget(null); // a picture that is let go while it is still the current one would be made again by whoever puts it back
      if (this.scratch) { this.target = null; this.scratch.dispose(); this.scratch = null; } for (const m of this.twins || []) m.dispose(); this.twins = null; r.getContext().guard?.list.splice(0); g.dispose(); made.forEach((o) => o.isInstancedMesh && o.dispose());
      this.warming = false; this.q = q; this.lens.fade = fade; for (const [o, v, c, n, k] of kept) { o.visible = v; o.frustumCulled = c; if (n !== undefined) o.count = n; if (o.geometry && k !== undefined) o.geometry.instanceCount = k; } for (const o of hidden) o.visible = true;
      this.W = this.H = 0; this.frame = this.shReady = this.cubeN = 0; this.cut = this.reset = this.expReset = true;
    }
  }
  // the shaders that no first view needs are made one by one behind the menu or during the first steps. A browser that can work on them aside never waits for them
  finish() {
    if (this.busy || this.frame % 12) return; const m = this.late.shift(), g = new T.PlaneGeometry(), hold = new T.Scene(); this.busy = true; const end = () => { this.busy = false; g.dispose(); };
    this.ready(m, g, hold).then(([o, bad]) => { if (this.base || this.warming) return; if (bad) { if (this.swap(m)) this.late.unshift(m); } else if (all.includes(m)) this.touch(o, this.phone ? this.phone.main : m.transparent ? this.main : this.fold); }).then(end, end);
  }
  // which layer of the main picture is drawn into: 0, 1, or both. Only the small pass that unfolds the picture draws into both, see OUT in glsl.js
  layer(k) { const r = this.r, gl = r.getContext(), A = gl.COLOR_ATTACHMENT0; r.setRenderTarget(this.main); gl.drawBuffers(k === 0 ? [A, gl.NONE] : k === 1 ? [gl.NONE, A + 1] : [A, A + 1]); }
  // the main picture: solid things folded into one picture, unfolded into two layers, then everything one can see through on top
  city(clear) {
    const r = this.r, cam = this.cam, S = this.scene, solid = [], clearly = []; for (const m of sources()) if (m.visible) (m.transparent ? clearly : solid).push(m);
    if (!this.pools) { this.pools = new T.Scene(); this.pools.matrixWorldAutoUpdate = false; S.updateMatrixWorld(); S.traverse((o) => { const m = o.material?.second; if (!m) return; const c = new T.Mesh(o.geometry, m); c.matrixAutoUpdate = c.matrixWorldAutoUpdate = false; c.matrixWorld.copy(o.matrixWorld); c.userData.of = o; this.pools.add(c); }); }
    const auto = S.matrixWorldAutoUpdate;
    try {
      r.setRenderTarget(this.fold); if (clear) { r.setClearColor(0, 1); r.clear(true, true, false); } for (const m of clearly) m.visible = false; r.render(S, cam); S.matrixWorldAutoUpdate = false;
      this.mOpen.uniforms.tC.value = this.fold.texture; this.go(this.mOpen, this.main);
      for (const m of solid) m.visible = false; for (const m of clearly) m.visible = true; this.layer(0); r.render(S, cam);
      let n = 0; for (const c of this.pools.children) if ((c.visible = c.userData.of.visible)) n++; if (n) { this.layer(1); r.render(this.pools, cam); }
    } finally { S.matrixWorldAutoUpdate = auto; for (const m of solid) m.visible = true; for (const m of clearly) m.visible = true; this.layer(); }
  }
  // draws one mesh into picture t, shrunk to nothing: the driver gets the shader ready for that kind of picture, and nothing shows
  touch(o, t, face) { if (!t) return; const r = this.r, old = r.getRenderTarget(), h = (this.hold1 ||= new T.Scene()); o.scale.setScalar(0); o.frustumCulled = false; h.add(o); r.setRenderTarget(t, face); if (t === this.main && !this.phone) this.layer(o.material.full ? 1 : 0); r.render(h, this.cam); if (t === this.main && !this.phone) this.layer(); h.remove(o); r.setRenderTarget(old); }
  // move the camera by less than a pixel each frame; returns the untouched projection
  jitter(W, H) {
    const cam = this.cam, i = (this.frame % 8) + 1; cam.updateProjectionMatrix(); const P0 = _P0.copy(cam.projectionMatrix); this.VP.multiplyMatrices(P0, cam.matrixWorldInverse); if (this.reset) this.prevVP.copy(this.VP); const jx = ((halton(i, 2) - 0.5) * 2) / W, jy = ((halton(i, 3) - 0.5) * 2) / H; cam.projectionMatrix.elements[8] += jx; cam.projectionMatrix.elements[9] += jy; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.layers.set(0); return P0;
  }
  // what the passes after the main one need to know about it, then the camera is put back
  keep(depth, normals, P0) { const C = this.C, cam = this.cam; C.tD.value = depth; C.tN.value = normals; C.uIP.value.copy(cam.projectionMatrixInverse); C.uIV.value.copy(cam.matrixWorld); C.uV.value.copy(cam.matrixWorldInverse); C.uP.value.copy(cam.projectionMatrix); C.uNear.value = cam.near; C.uFar.value = cam.far; cam.projectionMatrix.copy(P0); cam.projectionMatrixInverse.copy(P0).invert(); }
  // how the glow behaves: by day only a trace, at dusk and night wide coloured halos, wider and stronger still in fog and rain. And where the sun stands on the screen, for the dust on the glass
  mood() {
    const wx = U.uWx.value, tw = U.uTwi.value, m = U.uMist.value, dark = Math.min(1, Math.max(U.uNight.value * 1.25, (tw.x + tw.y) * 0.75)), air = Math.min(1, wx.y * 0.75 + m.x * 26 + wx.z * 0.15) * (1 - 0.7 * (this.lens.inside || 0)), k = this.mFinal.uniforms.uGlowK.value;
    const sc = 0.30 + 0.25 * dark + 0.45 * air; k.set(0.085 + 0.035 * dark + 0.05 * air, sc, 0, 0); this.mDown.uniforms.uSc.value = this.mExp.uniforms.uSc.value = sc; this.mDown.uniforms.uGlow.value = 0.8 + 2.6 * Math.max(dark, air * 0.5); this.mUp.uniforms.uK.value = 0.60 + 0.05 * dark + 0.10 * air;
    const f = CAM.uFlare.value, s = _p.copy(U.uSunD.value).multiplyScalar(1000).add(this.cam.position).project(this.cam), on = U.uSunD.value.y > -0.02 && s.z < 1 && s.z > 0 && Math.abs(s.x) < 1 && Math.abs(s.y) < 1; f.set(s.x / 2, s.y / 2, on ? U.uSpec.value * (1 - wx.z) : 0, dark);
  }
  depthOf(m) { return depthOf(m); }
  render(dt, casters, skyDirty) {
    if (!this.warming) { const l = this.r.getContext().guard?.list; if (l?.length) this.heal(l.splice(0)); }
    if (this.base) return this.base.render(casters);
    if (this.late?.length && !this.warming) this.finish();
    const over = U.uWx.value.z; if (Math.abs(over - (this.skyO ?? 0)) > 0.004 || (over !== this.skyO && (!over || over === 1))) { this.skyO = over; skyDirty = true; } look.step(); pickGlow(this.scene, this.cam, this.q.glow || 0); this.clouds.draw(this.cam, this.qn, this.phone?.fmt); this.net.draw(this, this.warming); if (this.phone) return this.phone.render(dt, casters, skyDirty);
    const r = this.r, cam = this.cam, W = this.W, H = this.H; this.frame++; U.uFrame.value = this.frame % 64; r.info.reset(); U.uCam.value.copy(cam.position); cam.updateMatrixWorld();
    if (skyDirty || this.frame < 3) this.go(this.mSky, this.skyL); this.look(casters); this.shadows(casters, this.shReady < 2 || this.cut); this.shReady++; { const all = !this.warming && (this.cubeN < 1 || this.cut); if (all || this.warming || this.frame % ((this.q.side || 1) * (1 + this.thrift)) === 0) this.cube(casters, all ? 6 : 1); } this.mirror.draw(dt, casters, this.cut || this.frame < 3); this.cut = false;
    // main pass with a sub-pixel shift each frame
    const P0 = this.jitter(W, H), less = 1 - 0.18 * this.thrift; this.hidePeople(cam, 1e9); if (!this.warming) for (const o of casters) if (o.visible && ((o.userData.trim && o.userData.away > this.q.trim * less) || (o.userData.clutter && o.userData.away > this.q.clutter * less) || o.userData.away > o.userData.near)) this.hide(o); this.coarse(casters, 55); this.lod(casters, (2 * this.q.lod) / (P0.elements[5] * H)); this.city(true); this.showAll(); this.layer(0); this.mirror.look(this.main); this.layer();
    this.keep(this.main.depthTexture, this.main.textures[1], P0);
    const set = (m, o) => { for (const k in o) m.uniforms[k].value = o[k]; return m; }; const hw = W / 2, hh = H / 2; if (this.q.ao) { set(this.mAO, { uN: this.q.ultra ? 4 : this.q.ao === 2 ? 3 : this.q.ao < 1 ? 1 : 2 }).uniforms.uR.value.set(hw, hh); this.go(this.mAO, this.ao); this.mBlur.uniforms.uD.value.set(1 / hw, 0); this.go(set(this.mBlur, { tA: this.ao.texture }), this.ao2); this.mBlur.uniforms.uD.value.set(0, 1 / hh); this.go(set(this.mBlur, { tA: this.ao2.texture }), this.ao); }
    pickLamps(cam, this.q.lamps); this.go(set(this.mVol, { uSteps: this.q.vol }), this.vol); this.mBlur.uniforms.uD.value.set(1 / hw, 0); this.go(set(this.mBlur, { tA: this.vol.texture }), this.vol2); this.mBlur.uniforms.uD.value.set(0, 1 / hh); this.go(set(this.mBlur, { tA: this.vol2.texture }), this.vol);
    const A = this.taa[this.frame & 1], B = this.taa[(this.frame + 1) & 1]; const ssr = this.q.ssr && !this.reset; if (ssr) this.go(set(this.mSSR, { tC: B.texture, uRG: 0.34 + 0.08 * Math.max(0, U.uWx.value.x) * (1 - (this.lens.inside || 0)) }), this.ssr);
    this.go(set(this.mComp, { tC: this.main.textures[0], tA: this.ao.texture, tV: this.vol.texture, tS: this.ssr.texture, uAO: this.q.ao ? 1 : 0, uSSR: ssr ? 1 : 0 }), this.comp); this.parts?.late(this); this.mTAA.uniforms.uPx.value.set(1 / W, 1 / H); this.go(set(this.mTAA, { tC: this.comp.texture, tH: B.texture, uReset: this.reset ? 1 : 0 }), A);
    let src = A.texture, w = W, h = H; this.mood(); for (let k = 0; k < 7; k++) { this.mDown.uniforms.uPx.value.set(1 / w, 1 / h); this.go(set(this.mDown, { tC: src, uFirst: k ? 0 : 1 }), this.bl[k]); src = this.bl[k].texture; w = this.bl[k].width; h = this.bl[k].height; } for (let k = 5; k >= 0; k--) { this.mUp.uniforms.uPx.value.set(1 / this.bl[k + 1].width, 1 / this.bl[k + 1].height); this.go(set(this.mUp, { tC: src, tB: this.bl[k].texture }), this.bu[k]); src = this.bu[k].texture; }
    const e0 = this.expT[this.frame & 1], e1 = this.expT[(this.frame + 1) & 1]; this.go(set(this.mExp, { tC: this.bl[4].texture, tP: e1.texture, uDt: dt, uReset: this.expReset === false ? 0 : 1 }), e0); this.expReset = false;
    const L = this.lens, mv = L.blur > 0.01 && this.movers && this.move.take(this.movers()) && !this.reset; if (mv) this.go(this.move.m, this.obj); this.mFinal.uniforms.uPx.value.set(1 / W, 1 / H); this.go(set(this.mFinal, { tC: A.texture, tB: this.bu[0].texture, tE: e0.texture, tO: this.obj.texture, uObj: mv ? 1 : 0, uBlur: L.blur, uBody: L.body, uHurt: L.hurt, uSpeed: L.speed, uPower: L.power, uFade: L.fade, uAsp: this.outW / this.outH, uDrops: L.drops, uAim: L.aim, uFocus: L.focus }), this.target || null); this.rain.draw(this.target || null, e0.texture, dt); this.prevVP.copy(this.VP); this.reset = false; }
}
