// Falling rain and splashes (lightning lives in bolt.js). The rain is one draw call on top of the finished picture: streaks near and far, sheets of rain, splashes, ground mist and drips in boxes that follow the camera,
// drawn straight to the screen and hidden behind whatever stands in front of them. No extra picture is needed for it.
import * as T from '../lib/three.module.min.js';
import { U } from './mats.js';
import { NOISE, LAMP_GRID } from './glsl.js';
import { LENS, CAM } from './final.js';
import { SKY } from './clouds.js';
const NEAR = [15, 11, 15], FAR = [52, 30, 52]; // the two boxes, metres
const mod = (a, n) => ((a % n) + n) % n;
// One in sixteen of them is something else than a streak or a splash: a loose sheet of rain far off, mist kicked up from the ground, or a drip off the edge of a roof
const VS = (pack, sheets) => `precision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;
#define tx(s,u) textureLod(s,u,0.)
${pack}
uniform sampler2D tE,uRainH;uniform sampler3D uMistN;uniform vec4 uRainA,uWx,uWind;uniform vec3 uCam,uFallN,uFallF,uRel,uAmbZ,uAmbH,uLampC;uniform float uT,uLamp,uLampT,uPx,uStop,uDry,uSnow;out vec2 vQ;flat out vec4 vK;out float vZ;flat out float vTy;
${NOISE}${LAMP_GRID}
vec3 h33(float n){return vec3(h11(n+.13),h11(n*1.37+7.7),h11(n*1.91+3.1));}
float top(vec2 p){return textureLod(uRainH,(p-uRainA.xy)*uRainA.z,0.).r;}
// rain between you and a lamp lights up much more than rain beside it
vec3 lampLit(vec3 p,vec3 c){float s=0.;if(uLamp<=0.||p.y>8.)return vec3(0.);for(int k=0;k<3;k++){vec3 L=lampPos(p,k),d=L-p;float l2=dot(d,d);if(l2>500.)continue;d*=inversesqrt(l2);float f=max(dot(d,c),0.);f*=f;s+=smoothstep(.0,.6,d.y)*lampOn(L)*30./(l2+5.)*(.55+3.2*f*f);}return uLampC*s*uLamp;}
// signs, windows and car lamps close by colour the drops in front of them (the four that matter most, picked in fog.js)
uniform vec4 uGL[16];uniform int uGLn;
vec3 glowLit(vec3 p){vec3 s=vec3(0.);for(int i=0;i<min(uGLn,4);i++){vec4 A=uGL[i*4],B=uGL[i*4+1],C=uGL[i*4+2],D=uGL[i*4+3];vec3 d=A.xyz-p;float l2=dot(d,d),h=-dot(d,vec3(B.w,C.w,D.w));if(A.w<0.||h<=0.||l2>A.w*A.w)continue;float a=4.*sqrt(dot(B.xyz,B.xyz)*dot(C.xyz,C.xyz)),w=1.-l2/(A.w*A.w);s+=D.rgb*(a*h/(sqrt(l2)*(l2+a*.32))*w*w);}return s;}
float gust(vec3 p){vec2 q=p.xz-uWind.xy*(uWind.z*2.2-p.y*(.12+.45*uWind.w));return smoothstep(.40,.72,textureLod(uMistN,vec3(q.x*.0135,p.y*.0035+uT*.035,q.y*.0135),0.).r);}
void main(){float id=float(gl_InstanceID);int m=gl_InstanceID%16;vec3 h=h33(id*.731+1.);vec2 q=position.xy;vec3 p,P;float a;gl_Position=vec4(2.,2.,2.,1.);vQ=q;vK=vec4(0.);vZ=0.;vTy=0.;
 // snow: every one of them is a flake, big and slow, rocking as it falls
 if(uSnow>0.){bool far=m>8;vec3 B=far?vec3(${FAR.map((v) => v.toFixed(1)).join()}):vec3(${NEAR.map((v) => v.toFixed(1)).join()});p=mod(h*B+(far?uFallF:uFallN)-uCam,B)-B*.5;p.y+=far?6.:2.;p.xz+=vec2(sin(uT*(.7+h.x)+h.y*40.),cos(uT*(.6+h.z)+h.x*40.))*.22;float d=length(p);p+=uCam;if(p.y<top(p.xz)+.02||d<max(uDry,.45))return;vTy=4.;vec3 c=normalize(p-uCam),s=normalize(cross(vec3(0.,1.,0.),c)+1e-4),e=cross(c,s);float w=.020+.022*h.y,z=max(w,d*uPx*2.4);P=p+(s*q.x+e*q.y)*z+uRel*uStop*.5*(q.y+.5);a=.95*smoothstep(.45,1.4,d)*(1.-smoothstep(B.x*.38,B.x*.5,d))*min(1.,w*3./z);}
 else if(m<13){bool far=m>8;vec3 B=far?vec3(${FAR.map((v) => v.toFixed(1)).join()}):vec3(${NEAR.map((v) => v.toFixed(1)).join()});p=mod(h*B+(far?uFallF:uFallN)-uCam,B)-B*.5;p.y+=far?6.:2.;float d=length(p);p+=uCam;
  // stop where the roof, the bridge or the street is, a little before it so nothing pokes through
  if(p.y<top(p.xz)+.05||d<max(uDry,.35))return;
  vec3 v=uRel*uStop*(.75+.5*h.x),dir=normalize(v);float len=length(v)*(far?1.9:1.);vec3 c=normalize(p-uCam),s=normalize(cross(dir,c)+1e-4);float w=max(far?.0070:.0032,d*uPx*1.15);
  P=p+dir*len*(q.y-.5)+s*w*q.x;a=(far?.42*(.45+.9*gust(p)):.92)*(.45+.55*h.z)*smoothstep(.35,1.1,d)*(1.-smoothstep(B.x*.36,B.x*.5,d))*min(1.,(far?.024:.0105)/w);a*=.45+.55*abs(dot(s,normalize(vec3(c.z,0.,-c.x)+1e-4)));}
 else if(m<15){vTy=1.;float t=uT*2.4+h.x*7.,cy=floor(t),f=t-cy;vec2 g=h22(vec2(id*1.3,cy*.77+3.)),B=vec2(id<4000.?15.:30.);p.xz=mod(g*B-uCam.xz,B)-B*.5+uCam.xz;p.y=top(p.xz);float d=distance(p,uCam);if(p.y<-2.||p.y>uCam.y+1.||d<max(uDry,.5))return;
  vec3 c=normalize(p-uCam),s=normalize(cross(vec3(0.,1.,0.),c)+1e-4);float z=.024+.062*f*(.5+.8*h.y);z=max(z,d*uPx*2.2);P=p+vec3(0.,.004+z*.9*(q.y+.5),0.)+s*z*1.7*q.x;a=.62*(1.-f)*(1.-f)*(1.-smoothstep(B.x*.34,B.x*.5,d));vK.w=f;}
 else{int kind=(gl_InstanceID/16)%4;
  if(kind==0){${sheets ? `vec3 B=vec3(84.,38.,84.);vec3 v=uFallF*vec3(1.,.8,1.);p=mod(h*B+v-uCam,B)-B*.5;p.y+=9.;float d=length(p.xz);p+=uCam;float tp=top(p.xz);if(d<9.||p.y<tp+.5)return;vTy=2.;vec3 c=normalize(vec3(p.x-uCam.x,0.,p.z-uCam.z)),s=vec3(c.z,0.,-c.x),dir=normalize(vec3(uWind.x*(1.5+uWind.w*8.),-9.,uWind.y*(1.5+uWind.w*8.)));float w=2.5+3.5*h.y,l=7.+5.*h.z;P=p-dir*l*q.y+s*w*q.x;a=.26*(.15+gust(p))*smoothstep(9.,17.,d)*(1.-smoothstep(30.,41.,d));vK.w=h.x*50.;` : 'return;'}}
  else if(kind<3){float t=uT*(.35+.25*h.x)+h.z*9.,cy=floor(t),f=t-cy;vec2 g=h22(vec2(id*1.7,cy*.61+5.)),B=vec2(34.);p.xz=mod(g*B-uCam.xz,B)-B*.5+uCam.xz;p.y=top(p.xz);p.xz+=uWind.xy*f*(1.+4.*uWind.w);float d=distance(p,uCam);if(p.y<-2.||p.y>uCam.y+1.||d<max(uDry*2.,2.2)||abs(top(p.xz)-p.y)>.3)return;vTy=3.;vec3 c=normalize(p-uCam),s=normalize(cross(vec3(0.,1.,0.),c)+1e-4);float z=.7+1.5*f;P=p+vec3(0.,z*.42*(q.y+.42),0.)+s*z*1.5*q.x;a=(.05+.13*gust(p))*uWx.y*sin(f*3.1416)*smoothstep(2.2,5.,d)*(1.-smoothstep(12.,17.,d));vK.w=h.y*9.;}
  else{vec2 B=vec2(24.);p.xz=mod(h.xy*B-uCam.xz,B)-B*.5+uCam.xz;float e=floor(h.z*4.),y0=top(p.xz),y1;vec2 o=e<1.?vec2(1.,0.):e<2.?vec2(-1.,0.):e<3.?vec2(0.,1.):vec2(0.,-1.);y1=top(p.xz+o*.6);if(y0-y1<1.2||y0>uCam.y+16.)return;p.xz+=o*.6;float f=fract(uT*(.55+.3*h.x)+h.y*7.)*2.1,y=y0-4.9*f*f;if(y<y1)return;p.y=y;float d=distance(p,uCam);if(d<max(uDry,.6))return;vec3 c=normalize(p-uCam),s=normalize(cross(vec3(0.,1.,0.),c)+1e-4);float w=max(.006,d*uPx*1.2);P=p+vec3(0.,(.03+f*.17)*q.y,0.)+s*w*q.x;a=.9*min(1.,.016/w)*(1.-smoothstep(8.,12.,d));}}
 vec4 w=viewMatrix*vec4(P,1.);vZ=-w.z;gl_Position=projectionMatrix*w;
 vec3 l=(uAmbH*.65+uAmbZ*.35)*(vTy>=4.?1.1:vTy>=2.?.40:.85)+lampLit(p,normalize(p-uCam))*(vTy>=2.?.07:.13)+glowLit(p)*(vTy>=2.?.10:.30)+uWx.w*vec3(.8,.95,1.2);l=1.-exp(-l*readE(tE)*1.3);vK.xyz=pow(l,vec3(1./2.2));vTy+=clamp(a,0.,1.)*.5;}`;
const FS = `precision highp float;precision highp int;precision highp sampler2D;in vec2 vQ;flat in vec4 vK;in float vZ;flat in float vTy;layout(location=0) out vec4 o0;uniform sampler2D tD,uNoise;uniform vec2 uOut;uniform float uNear,uFar,uBody,uAsp,uFade,uT;${LENS}
void main(){float a=fract(vTy)*2.,soft=.06;if(a<=.003)discard;int ty=int(vTy);if(ty==1){vec2 q=vec2(vQ.x*2.,vQ.y+.5);float f=vK.w,r=length(vec2(q.x*.75,q.y-.05));a*=smoothstep(.75,.15,r)*(.35+.65*smoothstep(.05,.45,abs(q.x)))*smoothstep(1.,.5,q.y);}
 else if(ty==2){soft=2.;vec2 q=vQ;vec4 n=textureLod(uNoise,vec2(q.x*.9+vK.w,q.y*.05+uT*.35+vK.w*.37),0.),m=textureLod(uNoise,vec2(q.x*.31+vK.w*1.7,q.y*.12+uT*.2),0.);a*=smoothstep(.42,.85,n.b*.75+n.g*.35)*(.4+1.2*m.r)*smoothstep(.5,.12,abs(q.x))*smoothstep(.5,.15,abs(q.y));}
 else if(ty==3){soft=.5;float r=length(vec2(vQ.x,vQ.y*1.05))*2.;a*=smoothstep(1.,.05,r)*(.3+1.3*textureLod(uNoise,vQ*.22+vK.w,0.).r);}
 else if(ty==4)a*=smoothstep(1.,.3,length(vQ)*2.);
 else a*=(1.-4.*vQ.x*vQ.x)*smoothstep(.5,.25,abs(vQ.y));
 vec2 u=gl_FragCoord.xy/uOut,q=u-.5;if(uBody>.005){u=clamp(bend(q,uAsp)+.5,.001,.999);float as=min(uAsp,1.);vec2 rd=abs(q*vec2(uAsp,1.)/as)-vec2(uAsp,1.)*.5/as+.31;a*=1.-uBody*(.12+.88*smoothstep(-.01,.13,length(max(rd,0.))+min(max(rd.x,rd.y),0.)-.31));}
 float d=textureLod(tD,u,0.).r,z=uNear*uFar/(uFar-d*(uFar-uNear));a*=smoothstep(-.02,soft,z-vZ)*(1.-uFade);o0=vec4(vK.rgb*a,a);}`;
export class Rain {
  constructor(p) {
    this.p = p; const C = p.C, g = (this.geo = new T.InstancedBufferGeometry()); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0;
    const v = (value) => ({ value }), V = () => v(new T.Vector3()); this.mat = new T.ShaderMaterial({ name: 'rain', glslVersion: T.GLSL3, vertexShader: '', fragmentShader: FS, depthTest: false, depthWrite: false, transparent: true, side: T.DoubleSide, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
      uniforms: { tE: v(null), tD: C.tD, uNear: C.uNear, uFar: C.uFar, uRainH: U.uRainH, uRainA: U.uRainA, uWx: U.uWx, uCam: U.uCam, uAmbZ: U.uAmbZ, uAmbH: U.uAmbH, uT: U.uT, uLamp: U.uLamp, uLampT: U.uLampT, uLampC: U.uLampC, uGL: U.uGL, uGLn: U.uGLn, uMistN: U.uMistN, uWind: U.uWind, uNoise: U.uNoise, uFallN: V(), uFallF: V(), uRel: V(), uPx: v(0.001), uStop: v(0.02), uDry: v(0), uSnow: v(0), uOut: v(new T.Vector2()), uBody: v(0), uBend: CAM.uBend, uAsp: v(1.6), uFade: v(0) } });
    this.mesh = new T.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.scene = new T.Scene(); this.scene.add(this.mesh); this.vel = new T.Vector3(0, -8.4, 0); this.last = new T.Vector3(); this.cv = new T.Vector3(); this.t = 0;
  }
  // how the exposure is read depends on the picture format in use
  build(pack, sheets) { const key = pack + sheets; if (this.pack === key) return; this.pack = key; this.mat.vertexShader = VS(pack, sheets); this.mat.needsUpdate = true; }
  // the streaks keep falling in the menu too, because they follow the game clock
  draw(target, exposure, dt) {
    const p = this.p, u = this.mat.uniforms, L = p.lens, c = U.uCam.value, snow = SKY.snow, rain = Math.max(U.uWx.value.y, snow), t = U.uT.value, step = Math.min(0.1, Math.max(0, t - this.t)); this.t = t;
    const W = U.uWind.value, blow = 1.5 + W.w * 8, f = snow ? this.vel.set(W.x * blow * 0.7, -1.5, W.y * blow * 0.7) : this.vel.set(W.x * blow, -8.2 - 2.6 * W.w, W.y * blow); for (const [o, B] of [[u.uFallN.value, NEAR], [u.uFallF.value, FAR]]) o.set(mod(o.x + f.x * step, B[0]), mod(o.y + f.y * step, B[1]), mod(o.z + f.z * step, B[2]));
    // your own speed tilts the streaks. A jump of the camera is not speed
    if (dt > 0) { const k = 1 / dt, x = (c.x - this.last.x) * k, y = (c.y - this.last.y) * k, z = (c.z - this.last.z) * k; if (x * x + y * y + z * z < 6400) this.cv.lerp(_v.set(x, y, z), Math.min(1, dt * 12)); } this.last.copy(c);
    if (rain < 0.01 || L.fade > 0.98) return; const slow = L.slow ?? 1; u.uRel.value.copy(f).addScaledVector(this.cv, -1 / Math.max(slow, 0.2));
    this.geo.instanceCount = Math.ceil(p.q.rain * Math.min(1, 0.15 + rain * 0.85)); u.uSnow.value = snow; u.tE.value = exposure; u.uOut.value.set(target ? target.width : p.outW, target ? target.height : p.outH); u.uPx.value = (2 * Math.tan((p.cam.fov * Math.PI) / 360)) / Math.max(1, u.uOut.value.y); u.uStop.value = 0.021 * (0.3 + 0.7 * slow); u.uDry.value = L.dry || 0; u.uBody.value = L.body; u.uAsp.value = p.outW / p.outH; u.uFade.value = L.fade;
    p.r.setRenderTarget(target); p.r.render(this.scene, p.cam);
  }
}
const _v = new T.Vector3();
