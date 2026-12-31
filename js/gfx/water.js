// Water: the sea and the floor of the basins (pattern 15 of the world material, things.js), the light water throws around (asked by lit() in glsl.js), and the two materials that only water has: its surface and the jets.
// The places of the basins come from city.js and are written into the shader text as plain numbers. The materials are made in world.js, because glsl.js needs this file before the material factory exists.
import * as T from '../lib/three.module.min.js';
import { POOLS, DEEP, EDGE } from '../city.js';
const f = (v) => { const s = String(Math.round(v * 1000) / 1000); return /[.e]/.test(s) ? s : s + '.'; };
// the basins as numbers for the shaders (core.js puts them into the shared uniforms). A: middle and half size. B: height of the surface, round or not, number of jets, distance between them
export const POOL_A = POOLS.map((p) => [p.x, p.z, p.hx, p.hz]), POOL_B = POOLS.map((p) => [p.y + DEEP, p.round ? 1 : 0, p.jets, p.gap]);
// p: a place. Returns how far it is from the water (below zero: inside)
const FIND = `uniform vec4 uPoolA[${POOLS.length}],uPoolB[${POOLS.length}];
float poolSd(vec2 w,vec4 A,vec4 B){w-=A.xy;if(B.y>.5)return length(w)-A.z;w=abs(w)-A.zw;return max(w.x,w.y);}
float poolAt(vec3 p,out vec4 A,out vec4 B){float o=1e4;A=vec4(0.);B=vec4(0.);for(int i=0;i<${POOLS.length}*uOne;i++){vec4 a=uPoolA[i],b=uPoolB[i];if(abs(p.y-b.x-${f(4 - DEEP)})<6.){float d=poolSd(p.xz,a,b);if(d<o){o=d;A=a;B=b;}}}return o;}
`;
// Bright lines on a pool floor: the edges between slowly moving cells, two layers, brightest where lines of both meet. k: how sharp. The average is about 0.66
// The cells are drawn once per frame into a small picture that repeats (NET_FS, Net below), so a material pays one or two reads for them. Red and green: root of the distance to the nearest edge in either layer
const NP = 11; // cells until it repeats
const NET = `uniform sampler2D uNet;
float web(vec2 a){float s=textureLod(uNet,a/${NP}.,0.).r;return s*s*1.25;}
// one layer only, for the faint light on walls and undersides
float net1(vec2 p){return 1.75*exp(-6.4*web(p*2.2));}
vec3 net(vec2 p,float k){vec3 z=vec3(7.6,8.8,10.2)*k;float e=web(p*2.2);
#ifdef PHONE
return 1.75*exp(-e*z);
#else
float g=textureLod(uNet,(mat2(.8,.6,-.6,.8)*p*1.6+3.1)/${NP}.,0.).g;g*=g*1.25;return exp(-e*z)+.75*exp(-g*z*.9)+1.6*exp(-(e+g)*z);
#endif
}
`;
const NET_FS = `precision highp float;precision highp int;in vec2 vUv;layout(location=0) out vec4 o0;uniform float uT;uniform int uOne;
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float cells(vec2 p,float t){vec2 i=floor(p),e=p-i;float a=9.,b=9.;for(int k=0;k<9*uOne;k++){vec2 o=vec2(k%3-1,k/3-1),h=h22(mod(i+o,${NP}.)+71.);o+=.5+.42*sin(t+6.2831853*h)-e;float d=dot(o,o);if(d<a){b=a;a=d;}else b=min(b,d);}return sqrt(sqrt(b)-sqrt(a))*.8944;}
void main(){const float w=6.2831853/${NP}.;float t=uT*.95,t2=t*.8+2.;vec2 a=vUv*${NP}.,b=a;a+=.16*sin(a.yx*w*4.+t*vec2(1.1,-.9))+.09*sin(a.yx*w*9.+a*w*2.+t*vec2(-1.7,1.5));b+=.16*sin(b.yx*w*4.-t*vec2(.9,-.7))+.09*sin(b.yx*w*8.-b*w*2.+t*vec2(1.3,-1.2));o0=vec4(cells(a,t),cells(b,t2),0.,1.);}`;
// draws that picture, only while the eye is near a basin or the quay
export class Net {
  constructor(U) { this.U = U; this.m = new T.ShaderMaterial({ name: 'net', glslVersion: T.GLSL3, vertexShader: 'out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: NET_FS, uniforms: { uT: U.uT, uOne: U.uOne }, depthTest: false, depthWrite: false }); }
  // n: how many points along one side
  size(n) { if (this.t?.width === n) return; this.t?.dispose(); this.t = new T.WebGLRenderTarget(n, n, { format: T.RGFormat, type: T.UnsignedByteType, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, generateMipmaps: false }); this.U.uNet.value = this.t.texture; this.old = true; }
  near(p) { if (Math.max(Math.abs(p.x), Math.abs(p.z)) > EDGE - 125) return true; for (const q of POOLS) if (Math.hypot(p.x - q.x, p.z - q.z) < 115 + q.hx) return true; return false; }
  draw(p, always) { if (!this.old && !always && !this.near(p.cam.position)) return; this.old = false; p.go(this.m, this.t); }
}
// how the surface leans: a breeze, rings around each jet, rain, and the waves your own legs make
const LEAN = `vec2 ring(vec2 e,float k,float w,float f){float r=length(e);return e/(r+.06)*sin(r*k-uT*w)*exp(-r*f);}
// the nearest place where a jet falls back into the water, as seen from w
vec2 jetTo(vec2 w,vec4 A,vec4 B){w-=A.xy;if(B.y>.5){float n=B.z/6.2831853,a=floor(atan(w.y,w.x)*n+.5)/n;return w-vec2(cos(a),sin(a))*1.75;}float h=(B.z-1.)*.5;w.x-=(clamp(floor(w.x/B.w+h+.5),0.,h*2.)-h)*B.w;return w;}
vec2 lean(vec2 w,vec4 A,vec4 B,float d){vec2 s=(noiseFar(w+uT*vec2(.10,.07),.23,d).rg-.5)*.13+(noiseFar(w-uT*vec2(.13,-.09),.61,d).gb-.5)*.10;s*=.42+1.4*uWind.w;
 if(B.z>0.){vec2 e=jetTo(w,A,B);s+=ring(e,13.,9.,1.1)*.13;if(B.y>.5)s+=ring(w-A.xy,8.,8.,.55)*.16;}
 if(uWx.y>.02&&d<30.)s+=rings(w,uT)*.62*uWx.y*smoothstep(30.,12.,d);
 if(uCam.y<B.x+2.2&&uCam.y>B.x)s+=ring(w-uCam.xz,10.,8.,1.3)*.10;
 return s;}
`;
// caustic: extra sunlight (above and below the plain amount) on what lies under water. waterGlow: sunlight thrown up by the surface on whatever faces it, and at night the soft light of the lamps under the rim
// Only materials that can stand at the water carry them: GLOWW (world and walls) and WIDE (world), set in core.js. waterGlow finds the basin and leaves it in PS, PA, PB for caustic
export const CAUSTICS = `${FIND}${NET}${LEAN}
#ifdef GLOWW
vec4 PA,PB;float PS=1e4;
vec3 waterGlow(vec3 p,vec3 n,float d){vec3 sun=vec3(0.),lamp=vec3(0.);if(uPass>.5||d>95.)return sun;float s=PS=poolAt(p,PA,PB);vec2 q=p.xz*.8+p.y*.3;if(d>80.)return sun;
 if(s>6.){float e=max(abs(p.x),abs(p.z))-${f(EDGE + 0.2)};if(e<0.||e>1.||p.y>1.3||p.y<-3.2)return sun;q=vec2(p.x+p.z,p.y*1.4)*.8;sun=uSunC*max(uSun.y,0.)*.16*exp(-(p.y+3.)*.55);}
 else{float h=p.y-PB.x;if(h<-.02||h>7.)return sun;vec3 R=vec3(-uSun.x,uSun.y,-uSun.z);float nr=max(-dot(n,R),0.);
  if(nr>.01&&uSun.y>.06){vec2 w=p.xz-R.xz*(h/max(R.y,.18));float in1=smoothstep(.15+.12*h,-.1-.12*h,poolSd(w,PA,PB));if(in1>0.){q=w*.8+p.y*.13;sun=uSunC*shOne(vec3(w.x,PB.x+.06,w.y),vec3(0.,1.,0.))*nr*in1*.34*exp(-h*.13);}}
  float on=uLamp*uLampT;if(on>0.)lamp=vec3(.16,.50,.62)*on*.42*exp(-max(s,0.)*.75-h*.42)*(.55-.45*n.y);}
 sun+=lamp;if(sun.g<.004)return sun;return sun*(.12+.95*net1(q))*smoothstep(80.,50.,d);}
#endif
#ifdef WIDE
vec3 caustic(vec3 p,float d){if(PS>.03)return vec3(0.);float z=PB.x-p.y;if(z<0.||z>.8)return vec3(0.);float k=smoothstep(.0,.24,z)*smoothstep(95.,30.,d)*mix(.5,1.,smoothstep(40.,8.,d));if(k<=0.)return vec3(0.);
 vec2 q=p.xz+uSun.xz/max(uSun.y,.3)*z*.7;if(PB.z>0.){vec2 e=jetTo(p.xz,PA,PB);q+=ring(e,13.,9.,1.1)*.10;}return (net(q,mix(.55,1.,k))-.56)*1.25*k;}
#endif
`;
// Floor and walls of a basin are drawn as the bent view ray finds them, not as they stand: small pale tiles, a darker band along the walls, the light of the lamps under the rim. w: 1 basin, 0 sea
export const WATER = ` else if(k==15&&vC.a>.002){vec4 A,B;poolAt(vP,A,B);float lv=B.x,dw=distance(vP,uCam),L=max(lv-vP.y,0.);vec3 X=vP;
 if(uPass<.5&&uCam.y>lv&&vP.y<lv){float t=(lv-uCam.y)/(vP.y-uCam.y);vec3 W=mix(uCam,vP,t);vec2 l=lean(W.xz,A,B,dw*t);vec3 r=refract(v,normalize(vec3(-l.x,1.,-l.y)),.752);vec2 o=W.xz-A.xy;float tf=${f(DEEP - 0.012)}/max(-r.y,.05),tw;vec3 nw;
  if(B.y>.5){float a=dot(r.xz,r.xz)+1e-5,b=dot(o,r.xz),c=dot(o,o)-A.z*A.z;tw=(-b+sqrt(max(b*b-a*c,0.)))/a;nw=vec3(-(o+r.xz*tw)/A.z,0.).xzy;}
  else{vec2 g=(sign(r.xz)*A.zw-o)/(r.xz+sign(r.xz)*1e-5);tw=max(min(g.x,g.y),0.);nw=g.x<g.y?vec3(-sign(r.x),0.,0.):vec3(0.,0.,-sign(r.z));}
  if(tf<tw){n=vec3(0.,1.,0.);L=tf;}else{n=nw;L=tw;}X=W+r*L;}
 an=abs(n);bool fl=an.y>.6;float ang=atan(X.z-A.y,X.x-A.x)*A.z;q=fl?X.xz-A.xy:vec2(B.y>.5?ang:an.x>.6?X.z:X.x,X.y);float in0=-poolSd(X.xz,A,B),pw=max(px,dw*.0016),ff=smoothstep(.03,.16,pw);
 vec2 g=q/.30,id=floor(g),e=abs(fract(g)-.5);float gr=smoothstep(.5-.022-pw*2.2,.5-.006,max(e.x,e.y))*(1.-ff);s.a=vec3(.70,.775,.80)*(1.+(h21(id+19.)-.5)*.16*(1.-ff));
 float band=fl?ln(in0-.75,.15,pw)+ln(in0-1.2,.04,pw):ln(X.y-lv+.07,.07,pw);s.a=mix(s.a,vec3(.20,.33,.42),clamp(band,0.,1.)*.62);s.a*=1.-.34*gr;s.a*=exp(-vec3(.74,.15,.10)*(L+(lv-X.y)));s.r=.5;s.p=X;
 // the surface above rewrites direction and roughness for the mirror pass and counts on this one: straight up, 0.5. So a wall gets its share of light through its colour
 // The hollow-darkening pass knows nothing of light that wanders in water, so sky light near the walls is raised (s.tr)
 s.tr=.1+(fl?.35*smoothstep(.9,.0,in0):.5);if(!fl){float k=clamp(dot(n,uSun)/max(uSun.y,.2),0.,1.2);s.a*=mix(1.1,k,.4);n=vec3(0.,1.,0.);}
 float on=uLamp*uLampT;if(on>0.){float b=fl?exp(-in0*.62):1.;s.e=s.a*vec3(.30,.86,1.)*on*(.024+.135*b)*(.40+1.0*net(X.xz*.95,.8));}}
 else if(k==15){vec2 w=vP.xz*.045;float t=uT*.02;vec2 e=qx*.045,g=qy*.045;vec3 a=textureGrad(uNoise,w+t,e,g).rgb-.5,b=textureGrad(uNoise,w*2.7-t*1.7,e*2.7,g*2.7).rgb-.5,c=textureGrad(uNoise,w*9.+t*2.,e*9.,g*9.).rgb-.5;float fa=exp(-distance(vP,uCam)*.0016);n=normalize(vec3((a.x+b.x*.6+c.x*.35)*.5*fa,1.,(a.y+b.y*.6+c.y*.35)*.5*fa));s.a=vec3(.012,.035,.05);s.r=mix(.28,.06,fa);s.m=0.;s.mir=.96;MN=normalize(mix(vec3(0.,1.,0.),n,.55));
 // near the quay the bottom shows through, and the water breaks against the wall in a narrow line of foam
 float sd=max(abs(vP.x),abs(vP.z))-${f(EDGE + 0.6)};if(sd<20.&&uPass<.5){vec3 r=refract(v,n,.752);float z=.9+max(sd,0.)*.20+a.z*1.2,L2=z/max(-r.y,.3);vec2 X=vP.xz+r.xz*L2;vec4 m=noiseFar(X,.13,distance(vP,uCam)*1.3);vec3 bed=mix(vec3(.27,.27,.29),vec3(.40,.39,.41),m.g)*(.75+.5*m.r);float cf=smoothstep(110.,45.,distance(vP,uCam));float ca=mix(.66,net1(X*.6)*1.1,cf);s.a+=bed*exp(-vec3(.46,.24,.185)*(L2+z)*.8)*(.30+.40*ca)*smoothstep(20.,2.,sd);
  float al=vP.x+vP.z,wo=noiseFar(vec2(al,uT*.25),.07,30.).r,wv=sin(uT*.8+wo*11.),la=.80+.40*wv+(m.b-.5)*.8,lace=1.-smoothstep(.05,.30,mix(web(vP.xz*2.6+n.xz*2.),.16,smoothstep(20.,50.,distance(vP,uCam)))),fo=smoothstep(la,la*.3,sd)*(.55+.45*lace)+.55*lace*smoothstep(.7,.0,abs(sd-2.3-.9*sin(uT*.8+wo*11.-1.2)))*wo*1.3;fo=clamp(fo,0.,1.);s.a=mix(s.a,vec3(.80,.84,.86),fo*.9);s.r=mix(s.r,.6,fo);}}`;
// ---- the surface of a basin: what it mirrors is added, and holds back as much of the floor. Foam where the jets come down
const TOP = (env) => `void main(){vec3 v=normalize(vP-uCam);vec4 A,B;float in0=-poolAt(vP,A,B),d=distance(vP,uCam);vec2 l=lean(vP.xz,A,B,d);vec3 n=normalize(vec3(-l.x,1.,-l.y));if(dot(n,v)>-.02)n=normalize(n-v*(dot(n,v)+.02));float nv=clamp(dot(n,-v),.02,1.),F=.035+.90*pow(1.-nv,4.3);vec3 R=reflect(v,n);R.y=abs(R.y);vec3 c=${env}*F;
 float fo=0.;if(B.z>0.){vec2 e=jetTo(vP.xz,A,B);float r=length(e);vec4 z=noiseFar(vP.xz-e/(r+.1)*uT*.5,.9,d);fo=smoothstep(.95,.12,r+(z.r-.5)*.8)*smoothstep(.30,.75,z.g*.7+.55*smoothstep(1.,.0,r));if(B.y>.5){vec2 g=vP.xz-A.xy;r=length(g);z=noiseFar(vP.xz-g/(r+.1)*uT*.6,.7,d);fo=max(fo,smoothstep(2.1,.3,r+(z.r-.5)*1.2)*smoothstep(.25,.75,z.g*.8+.6*smoothstep(1.7,.0,r)));}}
 fo=max(fo*.8,smoothstep(.05,.0,in0)*.16);float sh=shadowAt(vP,n,d,true);vec3 h=normalize(uSun-v);float nl=max(dot(n,uSun),0.);c+=uSunC*sh*min(ggx(.085,max(dot(n,h),0.),max(nl,.001),nv),90.)*nl*uSpec*(.02+.98*pow(1.-max(dot(h,-v),0.),5.));
 vec3 al=vec3(.80,.86,.89);float am;c+=lampAt(vP,n,v,al*fo,.13,am);c=c*(1.-fo*.8)+fo*al*(skyLight(vP,n)+uSunC*sh*max(uSun.y,0.))/PI+fo*vec3(.10,.30,.36)*uLamp*uLampT*.5;
 // the lit side of every ring that a raindrop makes
 if(uWx.y>.02&&d<22.){vec2 k=rings(vP.xz,uT);c+=skyLight(vP,vec3(0.,1.,0.))*max(k.x*.6+k.y*.8,0.)*.27*uWx.y*smoothstep(22.,8.,d);}`;
export const topShader = { fs: `${TOP('textureLod(uCube,R,clamp(d*.03,.3,2.)).rgb')}o0=vec4(c,clamp(F+fo*.85,0.,1.));}`, second: `${TOP('vec3(0.)')}o0=vec4(c,0.);o1=vec4(oct(n)-vec2(.5,1.),-.44+fo*.4,0.);}`, pfs: `${TOP('ENV(R,clamp(d*.03,.3,1.5))')}o0=vec4(enc(c),clamp(F+fo*.85,0.,1.));}` };
// ---- jets: thousands of small bits of water, each on its own throw. The graphics card works out where every bit is from the clock alone
export const jetShader = { vdecl: 'in vec4 iP;in vec4 iV;in vec2 iS;out vec2 vQ;flat out vec3 vK;float hh(float n){return fract(sin(n)*43758.547);}',
  vs: `float u=uT/iV.w+iP.w,cy=floor(u),t=(u-cy)*iV.w,a=hh(iP.w*91.+cy*1.7),b=hh(iP.w*37.+cy*2.9),g=hh(iP.w*13.+cy*.7);vec3 V=iV.xyz*(.955+.09*a)+vec3(b-.5,0.,g-.5)*iS.y;V.xz+=uWind.xy*uWind.w*t*.5;vec3 c=iP.xyz+V*t-vec3(0.,4.905*t*t,0.),w=V-vec3(0.,9.81*t,0.);vec3 e=normalize(c-uCam);float sp=length(w),wd=iS.x*(.55+.9*a)*(1.+t*1.6),d=distance(c,uCam),mw=max(wd,d*.0013);vec3 s=normalize(cross(w,e)+1e-5);vec2 q=position.xy;P=c+w/max(sp,.01)*q.y*(wd*1.4+min(sp*.034,.24))+s*q.x*mw;N=-e;vQ=q;vK=vec3(a,min(1.,wd/mw)*smoothstep(0.,.03,t)*smoothstep(0.,.05,iV.w-t),t/iV.w);`,
  fs: `in vec2 vQ;flat in vec3 vK;void main(){float r=1.-4.*vQ.x*vQ.x,a=r*smoothstep(.5,.15,abs(vQ.y))*vK.y;if(a<.01)discard;vec3 v=normalize(vP-uCam);float nz=textureLod(uNoise,vec2(vQ.x*.12+vK.x*7.,vQ.y*.22+vK.x*3.),0.).g;a*=(.35+.9*smoothstep(.35,.7,nz))*mix(.85,.60,vK.z);float sh=shadowAt(vP,vec3(0.),distance(vP,uCam),false),f=max(dot(v,uSun),0.);vec3 c=vec3(.90,.95,1.)*(skyLight(vP,vec3(0.,1.,0.))/PI*1.05+uSunC*sh*(.21+.55*pow(f,5.)));vec4 A,B;poolAt(vP,A,B);c+=vec3(.16,.50,.62)*uLamp*uLampT*.30*exp(-max(vP.y-B.x,0.)*.45);a=clamp(a,0.,.9);o0=vec4(enc(c)*a,a);O1(vec4(0.));}` };
