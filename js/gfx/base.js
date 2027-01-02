// The first picture: the whole city with one very small shader for each kind of thing, drawn straight to the screen.
// No shadow maps, no reflections, no pictures in between and almost no textures, so a graphics card that stops at the full version still shows the city.
// The full version is then prepared piece by piece while this one is on the screen (Pipeline.prepare), and only takes over when every piece is ready
import * as T from '../lib/three.module.min.js';
import { U, sources, standIns } from './core.js';
import { NOISE, BRDF, LAMP_GRID, CLOUD_SH } from './glsl.js';
import { SURF_LAYERS } from '../tex.js';
import { down, lower } from './guard.js';
export const B = { uE: { value: 1 }, uFogC: { value: new T.Vector3() }, uSunK: { value: 1 } };
const HEAD = `precision highp float;precision highp int;in vec3 vP;in vec3 vN;layout(location=0) out vec4 o0;uniform vec3 uCam,uSun,uSunC,uAmbZ,uAmbH,uAmbB,uFogC;uniform float uE,uSunK,uNight,uT;uniform vec3 uPow;uniform sampler2D uNoise;
// the same warm, deep curve for every surface, close to the one of the full picture
vec3 film(vec3 x){x*=.68;return pow(clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.),vec3(.4545));}
// what a shiny surface sees: sky above, haze at the level of the eye, dark street below, and the sun
vec3 env(vec3 r){float s=max(dot(r,uSun),0.);return mix(mix(uAmbB*.12+uAmbH*.06,uAmbH*.42,smoothstep(-.12,.04,r.y)),uAmbZ*.42,smoothstep(.02,.6,r.y))+uSunC*uSunK*(pow(s,350.)*1.6+pow(s,24.)*.05);}
vec3 lit(vec3 a,vec3 n){vec3 l=(uAmbH*.42+(n.y>0.?uAmbZ*n.y*.7:uAmbB*-n.y))*(.75+.25*n.y)*(.9+.1*n.x)+uSunC*(max(dot(n,uSun),0.)*uSunK*.46);return a*l;}
vec4 show(vec3 c,float a){float d=distance(vP,uCam);c=mix(c*uE,uFogC,1.-exp(-d*.00066-d*d*2.4e-7));return vec4(film(max(c,0.)),a);}
vec3 nrm(){vec3 n=normalize(vN);return gl_FrontFacing?n:-n;}
`;
const PLAINLY = (v) => `in ${v} vC;void main(){o0=show(lit(vC.rgb,nrm()),1.);}`, GREY = 'void main(){o0=show(lit(vec3(.55,.57,.6),nrm()),1.);}';
const MAP = (more = '', own = '') => `in vec2 vUv;uniform sampler2D uMapC;${own}void main(){vec3 a=pow(texture(uMapC,vUv).rgb,vec3(2.2));${more}o0=show(lit(a,nrm()),1.);}`;
const BAND = MAP('a=uWho<.5?vec3(.0165,.0175,.0195):vec3(.46,.485,.515);', 'uniform float uWho;');
const SLEEVE = MAP('a=mix(uWho<.5?vec3(.0205,.0235,.0275):vec3(.0118,.0148,.0198),uCol.rgb,uCol.w);', 'uniform vec4 uCol;uniform float uWho;');
const FS = {
  world: `in vec4 vC;in vec4 vM;in vec2 vUv;uniform sampler2D uSigns;
// line: a line w wide on both sides of d=0, softened over one pixel
float line(float d,float w,float px){return clamp((w-abs(d))/px+.5,0.,1.)*min(1.,2.*w/px+.15);}
void main(){int k=int(vM.w*255.+.5);vec3 n=nrm(),v=normalize(vP-uCam),a=vC.rgb,e=a*(vM.z*(2.+4.*uNight)*uPow.x),an=abs(n);vec2 q=an.y>.6?vP.xz:an.x>.6?vP.zy:vP.xy,pw=max(fwidth(q),vec2(.002));float r=vM.x,px=max(pw.x,pw.y),near=1.-smoothstep(.02,.2,px);vec4 N=texture(uNoise,q*.11),M=texture(uNoise,q*.73);
if(k==3){vec2 w=vP.xz+369.,d=w-floor(w/82.+.5)*82.,c=abs(d);
 if(min(c.x,c.y)<5.){bool x=c.x<c.y;float u=x?d.x:d.y,t=mod(x?w.y:w.x,82.),pu=x?pw.x:pw.y,pt=x?pw.y:pw.x,mk=0.;a=vec3(.115,.125,.14)*(.80+.40*M.r)*(.86+.28*N.g);r=.64-.12*smoothstep(.5,.7,N.r);
  if(max(c.x,c.y)>5.){float mid=line(t-41.,26.5,pt);mk=max(mid*max(line(u,.07,pu)*line(fract(t/5.)*5.-1.1,1.1,pt),line(abs(u)-4.65,.05,pu)),max(line(t-12.15,1.65,pt),line(t-69.85,1.65,pt))*line(fract(u*1.05+.25)-.25,.25,pu));}
  a=mix(a,vec3(.60,.64,.68),mk*(.55+.45*smoothstep(.3,.6,M.g)));}
 else{float ks=min(c.x,c.y);vec2 f=abs(fract(w/1.6)-.5)*1.6,id=floor(w/1.6);float h=fract(sin(dot(id,vec2(12.99,78.23)))*4375.5);a=vec3(.43,.455,.485)*(.84+.28*mix(.5,h,near))*(.8+.4*N.g)*(.86+.28*M.b);a*=1.-.5*near*max(line(f.x-.8,.012,pw.x),line(f.y-.8,.012,pw.y));if(ks<5.26)a=vec3(.55,.58,.61)*(.86+.28*N.r);a*=1.-.35*line(ks-5.26,.02,px);r=.6;}}
else if(k==2){a*=(.70+.42*N.g)*(.80+.40*M.b);float f=abs(fract(q.y/1.9)-.5)*1.9,g=abs(fract(q.x/6.+floor(q.y/1.9)*.37)-.5)*6.;a*=1.-.35*near*max(line(f-.95,.018,pw.y),line(g-3.,.018,pw.x));float wet=smoothstep(.56,.68,N.r)*(1.-smoothstep(.06,.3,px));a*=1.-.35*wet;r=mix(.8,.12,wet);}
else if(k==1||k==14){vec2 g=k==1?vec2(2.4,1.2):vec2(1.2,99.),f=(.5-abs(fract(q/g)-.5))*g;float h=fract(sin(dot(floor(q/g),vec2(12.99,78.23)))*4375.5);a*=(.92+.10*h*near)*(.88+.22*N.r)*(1.-.5*near*(1.-smoothstep(.008,.008+px,min(f.x,f.y))));}
else if(k==30)a*=(.55+.5*M.g)*(.75+.5*N.g)*(1.-.45*exp(-max(vP.y-.15,0.)*1.7));
else if(k==5){vec2 f=abs(fract(q/.8)-.5)*.8;a*=(.82+.3*M.g)*(1.-.3*near*max(line(f.x-.4,.006,pw.x),line(f.y-.4,.006,pw.y)));r=.25;}
else if(k==4){vec2 g=abs(fract(vP.xz/3.2)-.5);e+=vec3(1.,1.03,1.07)*(step(g.x,.36)*step(g.y,.06)*1.6);}
else if(k==7){vec2 f=abs(fract(vUv*vec2(6.,4.))-.5);a=mix(vec3(.018,.035,.085),vec3(.3,.34,.38),step(.46,max(f.x,f.y))*near);r=.1;}
else if(k==10){vec4 t=texture(uSigns,vUv);a=mix(a,t.rgb,t.a);e=t.rgb*t.a*(.3+uNight);}
else if(k==11)a*=.55+.8*M.g;
else if(k==15){a=vec3(.02,.06,.07);r=.05;n=normalize(n+vec3(M.r-.5,0.,M.g-.5)*.12);}
else if(k==17){if(an.y<.5){vec2 f=fract(q/vec2(3.,3.8));a*=f.y>.35&&f.x>.12?.42:1.;}}
else a*=(.86+.26*N.g)*(.92+.16*M.r);
 // walls and things stand a little darker where they meet the street
if(an.y<.5)a*=.80+.20*smoothstep(0.,2.4,vP.y);
float gl=clamp(1.-r*1.35,0.,1.),F=(k==19||k==23||vM.y>.5?.22:.04)+.7*pow(1.-abs(dot(n,v)),5.);o0=show(lit(a,n)*(1.-gl*F)+env(reflect(v,n))*gl*F+e,1.);}`,
  facade: `in vec2 vUV;flat in vec4 vB;flat in vec4 vCc;flat in vec4 vD;flat in vec3 vTg;const vec4 OP[6]=vec4[6](vec4(.22,3.62,.06,.10),vec4(.95,3.25,0.,.28),vec4(.7,3.2,.75,.34),vec4(.3,3.55,.18,.24),vec4(.22,3.62,.14,.18),vec4(1.2,2.9,.5,.4));bool isG(int st,int b,int f){return st==3?((b+f)%3!=0):st==5?((b+f*2)%4==1):st==2?((b+(f>>1))%5!=4):true;}
float hs(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*4375.5);}
void main(){int st=int(vB.w+.5);float bw=vB.x/vB.z,b=min(floor(vUV.x/bw),vB.z-1.),x=vUV.x-b*bw,y=vUV.y,fl=vD.y,H=vB.y,px=max(length(fwidth(vUV)),.002),near=1.-smoothstep(.12,.9,px);vec4 o=OP[st];vec3 n=normalize(vN),v=normalize(vP-uCam),c;if(dot(v,n)>0.)discard;bool dr=fl<.5&&abs(b-vD.w)<.5;float lo=dr?0.:o.x;vec2 wq=vec2(dot(vP,vTg),vP.y);vec4 N=texture(uNoise,wq*.09);
if((isG(st,int(b+.5),int(fl+.5))||dr)&&x>o.z&&x<bw-o.z&&y>lo&&y<o.y){vec3 d=vec3(dot(v,vTg),v.y,max(-dot(v,n),.02));vec2 p=vec2(x,y)+d.xy/d.z*o.w,id=vec2(b,fl)+vCc.w*77.;
 if(p.x<o.z||p.x>bw-o.z||p.y<lo||p.y>o.y)c=lit(vCc.rgb*.62,normalize(n+vec3(0.,p.y<lo?1.2:0.,0.)));
 else{if(vD.x>.5)discard;
  // a room as wide as two windows: which of its walls does the look meet first
  float ri=floor(b*.5),h=hs(vec2(ri+vCc.w*91.,fl*7.+3.)),h2=hs(vec2(ri*3.+5.,fl+vCc.w*53.)),on=step(h,mix(.72,.45,uNight)*uPow.y)*step(.12,vD.z);vec3 p3=vec3(p.x+(b-ri*2.)*bw,p.y,0.),B=vec3(bw*2.,3.7,5.5+3.*h2),t=(mix(vec3(0.),B,step(0.,d))-p3)/(abs(d)+1e-4)*sign(d),q;float m=min(t.x,min(t.y,t.z));q=p3+d*m;
  vec3 lc=h2<.15?vec3(1.05,.75,.48):vec3(1.,1.02,1.05),sky=(uAmbH*.6+uAmbZ*.35)*.30*exp(-q.z*.36);
  if(m==t.y){if(d.y>0.){vec2 g=abs(fract(vec2(q.x/bw,q.z/3.2))-.5);c=vec3(.6)*(on*.5+sky)+lc*(on*2.6*step(g.x,.34)*step(g.y,.07));}else c=vec3(.26,.28,.31)*(lc*on+sky*2.);}
  else{vec3 w=m==t.z?(h>.72?vec3(.62,.34,.06):vec3(.66,.69,.72)):vec3(.58,.61,.64);w*=q.y<.8&&m==t.z?.5:1.;c=w*(lc*on*.75+sky);}
  if(hs(id+11.)>.82&&!dr&&p.y>mix(lo+.4,o.y,hs(id+2.)))c=vec3(.5,.53,.56)*(uAmbH*.22+.1);
  vec3 r=reflect(v,normalize(n+vec3(hs(id)-.5,hs(id+7.)-.5,hs(id+3.)-.5)*.012));vec3 e=env(r);
  // clouds and the houses across the street, as they lie in the glass
  float cl=texture(uNoise,r.xz/(abs(r.y)+.25)*.16).r,az=atan(r.x,r.z)*9.;e=mix(e,uAmbH*.62+uSunC*.05,smoothstep(.5,.72,cl)*smoothstep(.05,.3,r.y)*.7);e=mix(e,(uAmbH+uAmbB)*.16,1.-smoothstep(-.01,.01,r.y-.42*hs(vec2(floor(az),st))*step(vP.y,70.)));
  float F=.09+.85*pow(1.-d.z,5.);c=mix(c*vec3(.74,.86,.90),e,F);float fr=min(min(p.x-o.z,bw-o.z-p.x),min(p.y-lo,o.y-p.y));c*=smoothstep(.0,.05+min(px,.22),fr)*.85+.15;}}
else{vec2 g=vec2(bw*.5,H*.5),f=(.5-abs(fract(vec2(x,y)/g)-.5))*g;float seam=(1.-smoothstep(.012,.012+px,min(f.x,f.y)))*near,run=texture(uNoise,wq*vec2(.7,.03)).g;vec3 a=vCc.rgb*(.93+.12*hs(floor(vec2(x,y)/g)+vec2(b,fl)*2.+vCc.w*9.))*(.80+.28*N.r)*(.84+.26*run)*(1.-.5*seam)*(.78+.22*smoothstep(0.,2.6,vP.y));if(y>o.y-.02)a*=.86;c=lit(a,n);}
o0=show(c,1.);}`,
  skin: MAP(), armSkin: MAP('a=mix(vec3(dot(a,vec3(.35,.5,.15))),a,.76);'), armSleeve: SLEEVE, armBand: BAND,
  hair: 'in vec2 vUv;uniform sampler2D uMapO;void main(){vec4 t=texture(uMapO,vUv);if(t.a<.5)discard;o0=show(lit(pow(t.rgb,vec3(2.2)),nrm()),1.);}',
  glass: 'void main(){vec3 v=normalize(vP-uCam),n=nrm();float f=.06+.8*pow(1.-abs(dot(n,v)),5.);vec4 c=show(env(reflect(v,n)),1.);o0=vec4(c.rgb*f,f+.05);}',
  pool: 'void main(){vec4 c=show(uAmbZ*.35+vec3(.01,.05,.06)*uAmbH,1.);o0=vec4(c.rgb*.6,.6);}',
  times: 'in vec2 vUv;flat in vec4 vK;uniform sampler2D uTs;void main(){vec3 c=vec3(.03,.05,.08);if(vK.x<1.5){float i=mod(vK.y+floor(uT/6.+vK.z*9.),12.);c=texture(uTs,vec2((mod(i,4.)+vUv.x)*.25,1.-(floor(i*.25)+1.-vUv.y)*.2)).rgb;}else if(vK.x>2.5&&vK.x<3.5){int i=int(vK.y);float a=texture(uTs,vec2((float(i%19)*107.+7.+vUv.x*93.)/2048.,1.-(960.+float(i/19)*128.+8.+(1.-vUv.y)*114.)/1600.)).r;c=a*(vK.z<.5?vec3(1.,.25,.5):vK.z<1.5?vec3(.2,.85,1.):vec3(1.,.7,.2));}else if(vK.x>3.5)c=vec3(.9,.6,.25);o0=vec4(c*uPow.x,1.);}',
  holo: 'in vec2 vUv;in vec3 vT;flat in float vKd;uniform sampler2D uTs;void main(){if(vKd>2.5){float i=mod(vT.x+floor(uT/14.),12.);vec3 c=texture(uTs,vec2((mod(i,4.)+vUv.x)*.25,1.-(floor(i*.25)+1.-vUv.y)*.2)).rgb;c=mix(c,vec3(.09,.72,.95)*dot(c,vec3(.33)),.55);o0=vec4(c*.5,.16)*uPow.x;return;}float a=vKd>1.5?texture(uTs,vUv).r*.7:.3;o0=vec4(vT*a,a*.3)*uPow.x;}',
  beam: 'uniform vec3 uCol;uniform float uA;in vec2 vUv;void main(){float f=pow(1.-vUv.y,1.6);o0=vec4(uCol*(.35*f),uA*f);}',
  own: 'in vec2 vQ;flat in vec4 vB;flat in vec4 vC;void main(){float d;if(vB.z<0.)d=abs(length(vQ)-vB.x)+vB.z;else{vec2 e=abs(vQ)-vB.xy+vB.z;d=length(max(e,0.))+min(max(e.x,e.y),0.)-vB.z;}if(d>0.)discard;o0=vec4(min(vC.rgb*.3,vec3(1.)),0.);}', // lit displays and rings (bloom.js)
  sky: `uniform float uCloud;void main(){vec3 d=normalize(vP-uCam);float s=max(dot(d,uSun),0.),y=max(d.y,0.);vec3 c=mix(uFogC,uAmbZ*vec3(.42,.62,.86)*uE*.55,pow(smoothstep(0.,.6,y),.7))+uSunK*(pow(s,900.)*8.+pow(s,12.)*.14)*vec3(1.,.93,.8);
if(d.y>.01){vec2 q=d.xz/(y+.16)*.085+uT*.0003;float a=texture(uNoise,q*.55).r*.60+texture(uNoise,q*1.7+.3).g*.28+texture(uNoise,q*5.3).b*.12,b=texture(uNoise,q*.55+uSun.xz*.022).r*.60+texture(uNoise,q*1.7+.3+uSun.xz*.022).g*.28,k=.575-.16*uCloud,m=smoothstep(k,k+.13,a)*smoothstep(.01,.16,y);
 vec3 w=(uAmbH*.34+uAmbZ*.10+uSunC*(.10+.16*pow(s,8.))*uSunK*clamp(1.1-(b-k+.02)*5.,.15,1.))*uE*.85;c=mix(c,mix(uFogC,w,smoothstep(0.,.25,y)),m*.92);}o0=vec4(film(max(c,0.)),1.);}`,
};
FS.worldI = FS.wreck = FS.world;
const NONE = new Set(['puff', 'glint', 'bits', 'jet', 'bolt', 'facadeOpen']); // smoke, sparks and spray need the full version
// ---- the same small shaders as stand-ins inside the full picture: light as it is, without the curve of the screen, and folded like every other surface where the renderer wants that (OUT in glsl.js)
const cutOut = (t, a, b) => { if (!t.includes(a)) throw new Error('stand-in: ' + a); return t.replace(a, b); };
const HEAD_IN = cutOut(cutOut(cutOut(HEAD, 'layout(location=0) out vec4 o0;', 'layout(location=0) out vec4 oX;vec4 o0;uniform float uPass,uSpec;\n#define uE 1.\n#define uSunK uSpec\n'), ',uFogC;uniform float uE,uSunK,', ';uniform float '), 'c=mix(c*uE,uFogC,1.-exp(-d*.00066-d*d*2.4e-7));return vec4(film(max(c,0.)),a);', 'c=mix(c,(uAmbH*.9+uAmbZ*.1)*.8,1.-exp(-d*.00066-d*d*2.4e-7));return vec4(clamp(c*mix(.5,1.,uNight),0.,200.),a);');
const FOLD = `vec2 octX(vec3 n){n/=abs(n.x)+abs(n.y)+abs(n.z);vec2 q=n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);return q*.5+.5;}float foldX(float a,float b){return uintBitsToFloat(packHalf2x16(vec2(a,abs(b)<1e-4?1e-4:b)));}`;
// ---- the small shaders with real light: sun with soft shadows, how much sky each spot sees, rooms, street lamps, the city in glass and wet stone, and the relief of stone and steel.
// About a third of the size of the full ones. Browsers on Windows translate every shader to Direct3D, and there the full ones stopped graphics cards of two makers at their first use.
// Rules for this text: every picture is read once and before the first if, so nothing has to be flattened by that translation
const HEAD_RICH = `precision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;precision highp samplerCube;precision highp sampler2DShadow;precision highp sampler2DArray;
#define PI 3.14159265
in vec3 vP;in vec3 vN;layout(location=0) out vec4 oX;vec4 o0;
uniform vec3 uCam,uSun,uSunC,uAmbZ,uAmbH,uAmbB;uniform vec3 uPow;uniform float uNight,uT,uPass,uSpec,uFrame,uLamp,uFog,uCubeL;uniform int uOne,uRooms;uniform sampler2D uNoise,uSkyL,uRainH;uniform vec4 uWx,uRainA,uShS,uVisA,uVisB,uRoomA[8],uRoomB[8];
uniform mat4 uShM[3];uniform sampler2DShadow uSh0,uSh1;uniform sampler3D uVis;uniform samplerCube uCube;
#define uSunK uSpec
uniform float uLampT;uniform vec3 uLampC;uniform vec4 uPL[16];uniform int uPLn;
${NOISE}${BRDF}${LAMP_GRID}${CLOUD_SH}
#define KX mix(.5,1.,uNight)
float RG=.6,MT=0.,AO=1.;
vec3 nrm(){vec3 n=normalize(vN);return gl_FrontFacing?n:-n;}
float sunAt(vec3 p,vec3 n){float d=distance(p,uCam);if(d>uShS.z)return 1.;float a=ign(gl_FragCoord.xy,uFrame)*6.2831853;vec2 o=vec2(cos(a),sin(a));vec3 q=(uShM[0]*vec4(p+n*.07,1.)).xyz,w=(uShM[1]*vec4(p+n*.50,1.)).xyz;vec2 e=abs(q.xy*2.-1.);
 if(max(e.x,e.y)<.95)return (textureLod(uSh0,vec3(q.xy+o*.0016,q.z),0.)+textureLod(uSh0,vec3(q.xy-o*.0008,q.z),0.)+textureLod(uSh0,vec3(q.xy+o.yx*vec2(.0034,-.0034),q.z-.00004),0.))/3.;
 vec2 f=abs(w.xy*2.-1.);if(max(f.x,f.y)>.996||w.z>.998)return 1.;return .5*(textureLod(uSh1,vec3(w.xy+o*.0017,w.z),0.)+textureLod(uSh1,vec3(w.xy-o*.0017,w.z),0.));}
vec4 seen(vec3 p){vec3 u=(p-uVisA.xyz)*uVisB.xyz;if(min(u.x,u.z)<0.||max(u.x,max(u.y,u.z))>1.)return vec4(0.,.5,0.,1.);vec4 v=textureLod(uVis,vec3(u.x,max(u.y,.012),u.z),0.);return vec4(v.xyz*2.-1.,v.w);}
vec3 roomL(vec4 A,vec4 B,vec3 p,vec3 n){vec3 lc=B.w>5.5?vec3(1.,.62,.36):B.w>3.5?vec3(.58,.78,1.12):vec3(1.,1.03,1.06);vec2 g=abs(fract(p.xz/3.2)-.5);vec3 c=lc*A.w*((1.-.35*smoothstep(0.,.5,max(g.x,g.y)))*(.62+.55*n.y+.16*abs(n.x))*1.15+.32);
 vec4 w=exp(-vec4(p.x-A.x,B.x-p.x,p.z-A.z,B.z-p.z)/3.4),f=vec4(-n.x,n.x,-n.z,n.z)*.5+.5;return c+(uAmbH*.6+uAmbZ*.4+uAmbB)*(dot(w,f*f)*.62+.035);}
// one street lamp, with the long streak it leaves on wet stone
vec3 lampL(vec3 L,vec3 n,vec3 v,vec3 dif){vec3 d=L-vP;float l2=dot(d,d);d*=inversesqrt(l2);float e=uLamp*lampOn(L)*smoothstep(.10,.78,d.y)*54./(l2+8.)*smoothstep(1100.,500.,l2),nl=max(dot(n,d)*.94+.06,0.);vec3 h=normalize(d-v);return (dif/PI+ggx(max(RG,.13),max(dot(n,h),0.),max(nl,.01),max(dot(n,-v),.05))*(.04+.96*pow(1.-max(dot(h,d),0.),5.)))*nl*e*uLampC;}
// all the light on one spot. a colour, n the way it faces, RG rough, MT metal, AO how open. In the units of the plain small shaders, show() turns them back
vec3 full(vec3 a,vec3 n){vec3 v=normalize(vP-uCam),f0=mix(vec3(.04),a,MT),dif=a*(1.-MT),r=reflect(v,n),amb;float nv=clamp(dot(n,-v),.02,1.),nl=max(dot(n,uSun),0.),ao=AO;bool in1=false;vec4 A=vec4(0.),B=vec4(1.);if(uPass<.5&&uRooms>0){vec3 p=vP+n*.03;for(int i=0;i<8;i++){bvec3 g=greaterThan(p,uRoomA[i].xyz),h=lessThan(p,uRoomB[i].xyz);if(i<uRooms&&all(g)&&all(h)){in1=true;A=uRoomA[i];B=uRoomB[i];}}}vec3 en=textureLod(uCube,r,uCubeL*sqrt(RG)).rgb;
 if(in1){amb=roomL(A,B,vP,n);en=mix(amb*.5,en,.22);vec3 c=smoothstep(vec3(-.05),vec3(.95),min(vP-A.xyz,B.xyz-vec3(0.,.3,0.)-vP));c=mix(vec3(1.),.62+.38*c,1.-abs(n));ao*=c.x*c.y*c.z;}
 else{vec4 s=seen(vP+n*2.6);float e=max(.5*s.w+dot(s.xyz,n),0.),up=n.y*.5+.5;amb=mix(uAmbH,uAmbZ,smoothstep(.1,1.,up))*e+uAmbB*(.25+.75*s.w)*(.42+.38*(1.-up));en=mix(en,amb*.4,smoothstep(.35,.9,RG)*.7)*mix(1.,clamp(s.w*1.7+.18,0.,1.),smoothstep(.12,.55,RG));ao*=mix(.80,1.,smoothstep(.10,.62,s.w))*mix(1.,.66+.34*smoothstep(0.,1.5,vP.y),1.-abs(n.y));}
 vec3 c=(dif*amb/PI+en*fApprox(f0,max(RG,.03),nv))*ao;
 if(nl>0.){float s=sunAt(vP,n)*cloudSh(vP);if(s>0.){vec3 h=normalize(uSun-v);float w=pow(1.-clamp(dot(-v,h),0.,1.),5.);c+=uSunC*(s*nl)*(dif/PI+(f0+(1.-f0)*w)*(min(ggx(max(RG,.09),max(dot(n,h),0.),nl,nv),60.)*uSpec));}}
 if(uLamp>0.&&vP.x>396.)c+=dif/PI*uLamp*uLampT*laneL(vP,n);
 if(uLamp>0.&&vP.y<7.&&vP.x<=396.){vec2 m=-369.+floor((vP.xz+369.)/82.+.5)*82.,g=abs(vP.xz-m);for(int k=0;k<3;k++){vec3 L=lampPos(vP,k);float w=.5*smoothstep(2.6,0.,k==0?g.x:k==1?g.y:9.);vec3 O=vec3(k==0?2.*m.x-L.x:L.x,L.y,k==1?2.*m.y-L.z:L.z);c+=lampL(L,n,v,dif)*(1.-w)+lampL(O,n,v,dif)*w;}}
 for(int i=0;i<2;i++){vec3 L=uPL[i*2].xyz-vP;float l2=dot(L,L),g=uPL[i*2].w,w=max(1.-l2/(g*g+1e-3),0.);if(i<uPLn)c+=dif/PI*uPL[i*2+1].rgb*max(dot(n,L)*inversesqrt(l2+1e-4),0.)*w*w/(l2+.35);}
 return c/KX;}
vec3 lit(vec3 a,vec3 n){return full(a,n);}
vec3 env(vec3 r){return textureLod(uCube,r,0.).rgb/KX;}
// the haze between the eye and the spot, in the colour of the sky behind it
vec4 show(vec3 c,float a){c*=KX;
#ifdef HAZE
 if(uPass<.5){vec3 w=vP-uCam;float L=length(w);w/=L;const float H=62.;float k=exp(-max(uCam.y,0.)/H),h=abs(w.y)>1e-3?(k-exp(-max(vP.y,0.)/H))*H/w.y:L*k,o=(max(h,0.)*.00075+L*.00011)*uFog+L*L*2.2e-7;c=mix(c,textureLod(uSkyL,vec2(atan(w.z,w.x)/6.2831853+.5,sqrt(clamp(w.y,0.,1.)*.4+.02)),0.).rgb*.92,1.-exp(-o));}
#endif
 return vec4(clamp(c,0.,200.),a);}
`;
// the things of the city: the patterns are those of the plain small shader, the relief comes from the sheets of stone and steel, picked once for the whole surface.
const LAYER = (n) => { const i = SURF_LAYERS.findIndex((l) => l[0] === n); return `vec2(${i}.,${SURF_LAYERS[i][1].toFixed(2)})`; };
const RICH_AT = `precision mediump sampler2DArray;uniform sampler2DArray uSurf;uniform vec4 uSurfK;`;
export const richWorld = (w) => {
  let t = w; const c = (a, b) => { t = cutOut(t, a, b); };
  c('void main(){', `${RICH_AT}\nvoid main(){`); c('vec4 N=texture(uNoise,q*.11),M=texture(uNoise,q*.73);', `vec4 N=texture(uNoise,q*.11),M=texture(uNoise,q*.73),G=texture(uSigns,vUv);
vec2 rw=vP.xz+369.,rc=abs(rw-floor(rw/82.+.5)*82.);bool road=k==3&&min(rc.x,rc.y)<5.;
vec2 ls=${[['k==3&&road', 'Asphalt'], ['k==3', 'Paving'], ['k==2', 'Roofing'], ['k==1', 'Panel'], ['k==14', 'Plaster'], ['k==5', 'Terrazzo'], ['k==12||k==22', 'Brushed'], ['k==20', 'Rubber'], ['k==24', 'Fabric'], ['k==21||k==25', 'Plastic'], ['k==8||k==16||vM.y>.5', 'Painted']].map(([c, n]) => c + '?' + LAYER(n)).join(':')}:${LAYER('Concrete')};float on=k==4||k==6||k==7||k==9||k==10||k==11||k==13||k==15||k==17||k==18||k==19||k==23||k==26?0.:1.;
vec2 sq=q/ls.y,sw=fwidth(sq);vec4 S=texture(uSurf,vec3(sq,ls.x));float sk=on*(1.-smoothstep(.04,.16,max(sw.x,sw.y)))*uSurfK.x,sh=(S.a-.502)*sk;vec2 sn=(S.rg*2.0079-1.0079)*sk*(k==2?1.7:1.);float sr=(S.b-.502)*on;`);
  c('vec4 t=texture(uSigns,vUv);', 'vec4 t=G;');
  c('if(an.y<.5)a*=.80+.20*smoothstep(0.,2.4,vP.y);', `r=clamp(r+sr*.7,.04,1.);a*=1.+sh*(k==3||k==2?1.1:.35);n=normalize(n+(an.y>.6?vec3(sn.x,0.,sn.y):an.x>.6?vec3(0.,sn.y,sn.x):vec3(sn,0.)));if(k==3||k==2)a*=.72;
 // rain: dark stone, and water where it lies deep
 float wt=uWx.x*step(-1.5,vP.y);if(wt>0.){wt*=step(textureLod(uRainH,(vP.xz+an.xz*1.1*sign(vN.xz)-uRainA.xy)*uRainA.z,0.).r,vP.y+.35);float up=smoothstep(.55,.95,an.y),pud=up*smoothstep(.47,.60,N.r*.62+M.b*.12+.10-sh*.35)*step(float(k==15),.5);a*=1.-wt*.42*smoothstep(.12,.6,r);r=mix(r,mix(min(r,.30),.05,pud),wt*mix(.6,1.,up));n=normalize(mix(n,vec3((M.r-.5)*.03,1.,(M.g-.5)*.03),pud*wt));}
 else if(uWx.x<0.&&an.y>.5){float sn=-uWx.x*step(textureLod(uRainH,(vP.xz-uRainA.xy)*uRainA.z,0.).r,vP.y+.35),sk=smoothstep(0.,.3,sn*1.3-N.r*.6-M.b*.4-(abs(vP.y)<.012?.4:0.))*step(.01,sn);a=mix(a,vec3(.88,.91,.95),sk);r=mix(r,.85,sk);n=normalize(mix(n,vec3(0.,1.,0.),.6*sk));}`);
  t = t.slice(0, t.indexOf('float gl=clamp(')) + `RG=r;MT=k==22||k==23||k==27||(k<=12&&k!=11&&vM.y>.5)?1.:0.;vec3 o=full(a,n)+e;
 if(k==19){float F=.04+.8*pow(1.-clamp(dot(normalize(vN),-v),0.,1.),5.);o=mix(o,env(reflect(v,normalize(vN))),clamp(F,0.,1.));}
 if(k==11)o+=a*uSunC*(max(-dot(n,uSun),0.)*.06/KX);o0=show(o,1.);}`; return t;
};
// the fronts of the houses: the light is worked out once, at the end, whatever part of the front was met
const richFacade = (w) => {
  let t = w; const c = (a, b) => { t = cutOut(t, a, b); };
  c('void main(){', 'vec3 FA=vec3(0.),FN=vec3(0.,1.,0.);bool FL=false;\nvoid main(){'); c('c=lit(vCc.rgb*.62,normalize(n+vec3(0.,p.y<lo?1.2:0.,0.)));', '{FL=true;FA=vCc.rgb*.62;FN=normalize(n+vec3(0.,p.y<lo?1.2:0.,0.));RG=.45;}'); c('c=lit(a,n);}', 'FL=true;FA=a;FN=n;RG=st==2||st==4?.45:.7;}');
  c('// clouds and the houses across the street, as they lie in the glass', ''); const i = t.indexOf('float cl=texture(uNoise,r.xz'), j = t.indexOf('float F=.09'); t = t.slice(0, i) + t.slice(j); c('float F=.09', 'RG=.04;float F=.16'); c('o0=show(c,1.);}', 'if(FL)c=full(FA,FN);o0=show(c,1.);}'); return t;
};
const RICH = {
  skin: MAP('RG=.55;'), armSkin: MAP('RG=.5;a=mix(vec3(dot(a,vec3(.35,.5,.15))),a,.72);'), armSleeve: SLEEVE, armBand: BAND,
  hair: FS.hair.replace('o0=show', 'RG=.45;o0=show'), pool: FS.pool.replace('vec4 c=show(', 'vec3 n=normalize(vec3(texture(uNoise,vP.xz*.21+uT*.01).r-.5,9.,texture(uNoise,vP.xz*.21-uT*.01).g-.5)),v=normalize(vP-uCam);vec4 c=show(env(reflect(v,n))*(.05+.9*pow(1.-abs(v.y),5.))+'),
};
export function standIn(m, { phone, glass, second, sky, star, rich }) {
  const n = m.name; if (star ? sky || n === 'own' : sky && rich) return null; if (second) return star ? null : 'precision highp float;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;void main(){o0=o1=vec4(0.);discard;}';
  if (NONE.has(n)) return star && n !== 'facadeOpen' ? null : 'precision highp float;layout(location=0) out vec4 o0;void main(){o0=vec4(0.);discard;}';
  const v = /out vec([34]) vC\b/.exec(m.vertexShader), body = sky ? 'void main(){o0=vec4(env(normalize(vP-uCam))*mix(.5,1.,uNight),1.);}' : FS[n] || (/^arm/.test(n) && m.uniforms.uMapC ? MAP() : v ? PLAINLY('vec' + v[1]) : GREY);
  const head = rich ? (phone ? '#define HAZE\n' : '') + HEAD_RICH : HEAD_IN, text = !rich ? body : body === FS.world ? richWorld(body) : n === 'facade' ? richFacade(body) : RICH[n] || body;
  return head + (phone || glass ? '' : FOLD) + cutOut(text, 'void main()', 'void draw()') + (phone || glass ? '\nvoid main(){draw();oX=o0;}' : `\nvoid main(){draw();vec2 o=octX(nrm());oX=uPass>.5?o0:vec4(foldX(o0.x,o0.y),foldX(o0.z,1.),foldX(o.x,o.y),foldX(${rich ? 'RG' : '.6'},.5));}`);
}
export const useStandIns = (names) => standIns(standIn, names);
const lum = (v) => v.x * 0.25 + v.y * 0.6 + v.z * 0.15;
function small(m) {
  const n = m.name; m.isBase = true; if (NONE.has(n) || (down.has(n + '~') && m.transparent)) { m.visible = false; return; } const v = /out vec([34]) vC\b/.exec(m.vertexShader);
  m.fragmentShader = HEAD + (down.has(n + '~') ? GREY : FS[n] || (/^arm/.test(n) && m.uniforms.uMapC ? MAP() : v ? PLAINLY('vec' + v[1]) : GREY)); m.needsUpdate = true; for (const k in B) m.uniforms[k] = B[k];
}
export class Base {
  constructor(p) { this.p = p; }
  // materials can be made at any time, so each is looked at before it is drawn
  dress() { for (const m of sources()) if (!m.isBase) small(m); }
  // the browser refused even the small shader: grey, or left out if one can see through it
  refuse(m) { if (down.has(m.name + '~')) return; lower(m.name + '~', 1); for (const q of sources()) if (q.name === m.name) small(q); }
  undress() { for (const m of sources()) if (m.isBase) { m.isBase = false; m.visible = true; } }
  light() {
    const s = lum(U.uSunC.value) * Math.max(0, U.uSun.value.y * 1.05 + 0.08) * 0.32, z = U.uAmbZ.value, h = U.uAmbH.value, e = U.uPow.value.z * (1.25 - 0.92 * U.uNight.value) / Math.max(0.02, s + lum(z) * 0.35 + lum(h) * 0.5); B.uE.value += (Math.min(e, 14) - B.uE.value) * (this.lit ? 0.08 : 1); this.lit = true;
    B.uFogC.value.set(h.x * 0.9 + z.x * 0.1, h.y * 0.9 + z.y * 0.1, h.z * 0.9 + z.z * 0.1).multiplyScalar(B.uE.value * 0.8); B.uSunK.value = this.p.lens.inside > 0.5 ? 0.15 : U.uSpec.value;
  }
  render(casters) {
    const p = this.p, r = p.r, cam = p.cam; p.frame++; U.uFrame.value = p.frame % 64; r.info.reset(); U.uCam.value.copy(cam.position); cam.updateMatrixWorld(); this.dress(); this.light(); p.look(casters); cam.updateProjectionMatrix(); cam.layers.set(0);
    r.setRenderTarget(null); r.setClearColor(0, 1); r.clear(true, true, false); p.hidePeople(cam, 1e9); const q = p.q;
    for (const o of casters) if (o.visible && ((o.userData.trim && o.userData.away > q.trim) || (o.userData.clutter && o.userData.away > q.clutter) || o.userData.away > o.userData.near)) p.hide(o);
    p.coarse(casters, 40); p.lod(casters, (2 * q.lod) / (cam.projectionMatrix.elements[5] * p.H)); r.render(p.scene, cam); p.showAll(); p.reset = p.cut = false;
    if (p.lens.fade > 0.99) r.clear(true, false, false);
  }
  // one shader, then one object at a time, each finished before the next begins
  async warm(calm, tell) {
    const p = this.p, r = p.r, g = new T.PlaneGeometry(), hold = new T.Scene(), made = []; this.dress(); this.light(); const L = [...sources()].filter((m) => m.visible), seen = new Set(); let n = 0;
    for (const m of L) { const key = m.side + m.vertexShader + m.fragmentShader; if (seen.has(key)) continue; seen.add(key); await tell?.(0.5 * (n++ / L.length), 'Painting the city: ' + m.name); for (let k = 0; k < 2 && m.visible; k++) { const [o, bad] = await p.ready(m, g, hold); made.push(o); if (!bad) break; this.refuse(m); } }
    { const was = r.getRenderTarget(), t = new T.WebGLRenderTarget(1, 1); r.setRenderTarget(t); for (const m of p.extras()) await p.ready(m, g, hold); r.setRenderTarget(was); t.dispose(); } // these draw into pictures, never on the screen
    const kids = p.scene.children, was = kids.map((o) => o.visible); r.setRenderTarget(null); U.uCam.value.copy(p.cam.position); p.cam.updateMatrixWorld(); for (const o of kids) o.visible = false; let i = 0, t = performance.now();
    try { for (const o of kids) { o.visible = was[i]; const all = []; o.traverse((c) => { if (c.isMesh) { all.push(c, c.frustumCulled); c.frustumCulled = false; } }); r.render(p.scene, p.cam); for (let k = 0; k < all.length; k += 2) all[k].frustumCulled = all[k + 1]; o.visible = false; i++; if (performance.now() - t > 20) { await calm(1); await tell?.(0.5 + 0.5 * (i / kids.length), 'Placing the city, part ' + Math.ceil(i / 50)); t = performance.now(); } } } finally { kids.forEach((o, k) => { o.visible = was[k]; }); r.clear(true, true, false); }
    g.dispose(); made.forEach((o) => o.isInstancedMesh && o.dispose()); await calm();
  }
}
