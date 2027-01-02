// Shared shader code: lighting, shadows, sky visibility, street lamps, rooms.
import { SHADOW, SHADOW_P } from './shadow.js';
import { WET } from './wet.js';
import { RIM } from './rim.js';
import { MIRROR, MIRROR_P } from './mirror.js';
import { CAUSTICS } from './water.js';
export { WET };
export const ATMO = `
const float RE=6360e3,RA=6440e3;const vec3 BR=vec3(5.8e-6,13.5e-6,33.1e-6);const float BM=6e-6;const vec3 BO=vec3(.65e-6,1.881e-6,.085e-6);
vec2 rs(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,h=b*b-c;if(h<0.)return vec2(1e9,-1e9);h=sqrt(h);return vec2(-b-h,-b+h);}
vec3 dens(float h){return vec3(exp(-h/8000.),exp(-h/1200.),max(0.,1.-abs(h-25000.)/15000.));}
vec3 trans(vec3 o,vec3 d){float L=rs(o,d,RA).y;vec3 s=vec3(0.);float ds=L/6.;for(int i=0;i<6*uOne;i++){float h=length(o+d*ds*(float(i)+.5))-RE;s+=dens(max(h,0.))*ds;}return exp(-(BR*s.x+BM*1.1*s.y+BO*s.z));}
vec3 atmo(vec3 d,vec3 sun,float E,vec3 tint){vec3 o=vec3(0.,RE+60.,0.);d.y=max(d.y,.002);d=normalize(d);float L=rs(o,d,RA).y;float ds=L/18.,mu=dot(d,sun);float pr=.0597*(1.+mu*mu),g=.78,pm=.1194*(1.-g*g)*(1.+mu*mu)/((2.+g*g)*pow(1.+g*g-2.*g*mu,1.5));vec3 T=vec3(0.),R=vec3(0.),M=vec3(0.),ms=vec3(0.);float t=0.;for(int i=0;i<18*uOne;i++){float a=(float(i)+.5)/18.;float t1=L*a*a,dt=L*2.*a/18.;vec3 p=o+d*t1;float h=length(p)-RE;vec3 q=dens(h)*dt;T+=q;vec3 A=exp(-(BR*T.x+BM*1.1*T.y+BO*T.z));vec3 S=trans(p,sun)*smoothstep(-.12,.03,dot(normalize(p),sun)+.06);R+=A*S*q.x;M+=A*S*q.y;ms+=A*(BR*q.x+BM*q.y)*smoothstep(-.18,.25,sun.y);}return E*tint*(R*BR*pr+M*BM*pm+ms*vec3(.055,.062,.07));}`;
export const NOISE = `
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 h22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float ign(vec2 p,float f){p+=5.588238*mod(f,64.);return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;
// pieces that the phone version of the lighting shares with the full one
export const ROOM_AT = `int roomAt(vec3 p){for(int i=0;i<uRooms;i++){if(all(greaterThan(p,uRoomA[i].xyz))&&all(lessThan(p,uRoomB[i].xyz)))return i;}return -1;}
`;
export const ROOM_LIGHT = `vec3 roomLight(int i,vec3 p,vec3 n){vec3 a=uRoomA[i].xyz,b=uRoomB[i].xyz;float on=uRoomA[i].w*uPow.x,ty=uRoomB[i].w;vec3 lc=ty>5.5?vec3(1.,.62,.36):ty>4.5?vec3(.55,.75,1.1):ty>3.5?vec3(.62,.82,1.15):vec3(1.,1.03,1.06);vec2 g=abs(fract(p.xz/3.2)-.5);float pool=1.-.35*smoothstep(0.,.5,max(g.x,g.y));vec3 c=lc*on*pool*(.62+.55*n.y+.16*abs(n.x))*1.15;c+=lc*on*.32;
 vec4 d=vec4(p.x-a.x,b.x-p.x,p.z-a.z,b.z-p.z);vec4 w=exp(-d/3.4);vec4 f=vec4(-n.x,n.x,-n.z,n.z)*.5+.5;vec3 sky=(uAmbH*.6+uAmbZ*.4+uAmbB);float wn=dot(w,f*f);c+=sky*(wn*.62+.035);return c;}
`;
export const BRDF = `vec3 fApprox(vec3 f0,float r,float nv){vec4 q=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y;vec2 ab=vec2(-1.04,1.04)*a+q.zw;return f0*ab.x+ab.y;}
float ggx(float r,float nh,float nl,float nv){float a=r*r;a*=a;float d=nh*nh*(a-1.)+1.;float k=(r+1.);k=k*k*.125;return a/(PI*d*d)*.25/((nl*(1.-k)+k)*(nv*(1.-k)+k));}
`;
// Street lamps stand in a fixed pattern, so every shader can work out by itself which lamp head is nearest. k: 0 for the streets along z, 1 for those along x, 2 for the pair at every crossing
export const LAMP_GRID = `vec3 lampPos(vec3 p,int k){const float HF=369.,PT=82.;if(k==2){vec2 c=-HF+floor((p.xz+HF)/PT+.5)*PT,e=p.xz-c;return vec3(c+(e.x+e.y>0.?4.2:-4.2),5.95).xzy;}vec2 q=k==0?p.xz:p.zx;float i=floor((q.x+HF)/PT+.5),lx=-HF+i*PT,sd=q.x>lx?1.:-1.,rel=q.y+HF-9.,j=floor(rel/PT),w=rel-j*PT,lz=-HF+9.+j*PT+(w<32.?16.:48.);if(w>73.)lz=-HF+9.+(j+1.)*PT+16.;vec3 L=vec3(lx+sd*4.1,5.95,lz);return k==1?L.zyx:L;}
// every lamp comes on at its own moment, after a short flicker
float lampOn(vec3 L){if(uLampT>=1.)return 1.;float h=h21(floor(L.xz*.5+.25)),a=(uLampT*1.16-h)*6.4;return a<=0.?0.:a>=1.?1.:(a<.12||h11(floor(uT*15.)+h*91.)>.52)?.25+.75*a:.04;}
// the walled city has no lamps: bulbs hang in the lanes, one to every six metres or so, warm, greenish or pink, and light the lowest storeys
vec3 laneL(vec3 p,vec3 n){if(p.x<395.||p.y>15.||abs(p.z)>111.)return vec3(0.);vec2 g=p.xz*.155,i=floor(g),f=fract(g)-.5;float h=h21(i),b=max(1.-3.6*dot(f,f),0.),y=max(p.y-3.4,0.);vec3 d=normalize(vec3(-f.x*6.,3.3-p.y,-f.y*6.)+.001),c=h<.64?vec3(1.,.68,.38):h<.88?vec3(.66,1.,.84):vec3(1.,.42,.52);return (c*((.35+.65*max(dot(n,d),0.))*b*b*exp(-y*.45)*1.2)+vec3(.15,.125,.10)*exp(-y*.22))*smoothstep(395.,399.,p.x);}
`;
export const LAMP = `uniform float uLampT;uniform vec3 uLampC;${LAMP_GRID}
vec3 lampOne(vec3 L,vec3 p,vec3 n,vec3 v,vec3 alb,float r,inout float amt){vec3 d=L-p;float l2=dot(d,d);if(l2>1100.)return vec3(0.);d*=inversesqrt(l2);float cone=smoothstep(.10,.78,d.y);float nl=max(dot(n,d)*.94+.06,0.);float e=uLamp*lampOn(L)*cone*54./(l2+8.)*smoothstep(1100.,500.,l2);vec3 h=normalize(d-v);float vh=max(dot(h,d),0.),g=max(r,.13);amt+=nl*e;return (alb/PI+vec3(ggx(g,max(dot(n,h),0.),max(nl,.01),clamp(dot(n,-v),.05,1.))*(.04+.96*pow(1.-vh,5.))))*nl*e*uLampC;}
// The nearest lamp stands on one side of the street only. Close to the middle the one across takes over little by little, so a car there shows no edge
vec3 lampAt(vec3 p,vec3 n,vec3 v,vec3 alb,float r,out float amt){amt=0.;vec3 o=vec3(0.);if(p.x>396.)return alb/PI*uPow.x*max(uLamp*uLampT,3.2)*laneL(p,n);if(uLamp<=0.)return o;if(p.y>7.)return o;vec2 c=-369.+floor((p.xz+369.)/82.+.5)*82.,e=p.xz-c;for(int i=0;i<6*uOne;i++){int k=i>>1;float x=k==0?abs(e.x):k==1?abs(e.y):abs(e.x+e.y)*.7,w=.5*smoothstep(2.6,0.,x),a=0.;if((i&1)==0)w=1.-w;if(w<=0.)continue;vec3 L=lampPos(p,k);if((i&1)==1){if(k!=1)L.x=2.*c.x-L.x;if(k!=0)L.z=2.*c.y-L.z;}o+=w*lampOne(L,p,n,v,alb,r,a);amt+=w*a;}return o;}
`;
// Lights with a size: signs, screens, light strips, lit rooms behind glass, lamps of cars. fog.js picks them (pickGlow) and writes four vectors each:
// middle and reach (below zero: stands in a room), half the width as a vector, half the height as a vector, colour; the three spare numbers are the way it faces
const GLOW_AT = `
#ifdef PHONE
#define GLN 4
#else
#define GLN 16
#endif
uniform vec4 uGL[GLN*4];uniform int uGLn;
vec3 glowAt(vec3 p,vec3 n,vec3 v,vec3 dif,vec3 f0,float r,int rm){vec3 o=vec3(0.);for(int i=0;i<uGLn;i++){vec4 A=uGL[i*4];if((A.w<0.)!=(rm>=0))continue;vec4 B=uGL[i*4+1],C=uGL[i*4+2],D=uGL[i*4+3];vec3 d=A.xyz-p,F=vec3(B.w,C.w,D.w);float h=-dot(d,F);if(h<=0.)continue;float bb=dot(B.xyz,B.xyz),cc=dot(C.xyz,C.xyz);
 vec3 e=d+B.xyz*clamp(-dot(d,B.xyz)/bb,-1.,1.)+C.xyz*clamp(-dot(d,C.xyz)/cc,-1.,1.);float w=1.-dot(e,e)/(A.w*A.w);if(w<=0.)continue;w*=w;
 // light on a matt surface: from a point between the nearest one and the middle, held back close by, so it never gets brighter than the lamp itself
 vec3 m=mix(e,d,.35);float ar=4.*sqrt(bb*cc),l2=dot(m,m),l=sqrt(l2)+1e-3,s=clamp(sqrt(ar)/(l*2.),0.,1.)*.35,nl=max((dot(n,m)/l+s)/(1.+s),0.),E=ar*clamp(h/l,0.,1.)/(l2+ar*.32);vec3 c=dif/PI*(nl*E);
#ifndef PHONE
 // the wide highlight on wet or satin surfaces: the spot of the lamp nearest to the mirrored look. On real mirrors the reflections already show the lamp itself
 float k=smoothstep(.07,.26,r);if(k>0.&&nl>0.){vec3 R=reflect(v,n);float dr=-dot(R,F);vec3 q=dr>.02?R*(h/dr)-d:e-d;q=d+B.xyz*clamp(dot(q,B.xyz)/bb,-1.,1.)+C.xyz*clamp(dot(q,C.xyz)/cc,-1.,1.);float ql=length(q)+1e-3;q/=ql;vec3 H=normalize(q-v);float a=max(r*r,.03),a2=min(a+sqrt(ar)/(ql*4.),1.),nq=max(dot(n,q),0.);c+=(f0+(1.-f0)*pow(1.-max(dot(H,q),0.),5.))*(k*ggx(max(r,.18),max(dot(n,H),0.),max(nq,.01),clamp(dot(n,-v),.05,1.))*nq*min(a*a/(a2*a2)*1.8,1.)*ar*clamp(h/ql,0.,1.)/(ql*ql+ar*.32));}
#endif
 o+=c*D.rgb*w;}return o;}
`;
// headlights of the nearest cars on whatever stands in front of them: a wide low beam with a soft upper edge
const BEAM_AT = `uniform vec4 uHL[8];uniform int uHLn;
vec3 beamAt(vec3 p,vec3 n,vec3 v,vec3 dif,float r){vec3 o=vec3(0.);for(int i=0;i<uHLn;i++){vec3 d=uHL[i*2].xyz-p,ax=uHL[i*2+1].xyz;float l2=dot(d,d);if(l2>1300.)continue;d*=inversesqrt(l2);float c=-dot(d,ax);if(c<.72)continue;float up=-d.y+.085,e=uHL[i*2].w*smoothstep(.72,.98,c)*(.10+.90*smoothstep(.10,-.015,up))*smoothstep(1300.,300.,l2)*190./(l2+9.);float nl=max(dot(n,d),0.);if(nl<=0.)continue;vec3 H=normalize(d-v);o+=(dif/PI+.05*min(ggx(max(r,.22),max(dot(n,H),0.),max(nl,.01),clamp(dot(n,-v),.05,1.)),8.))*nl*e;}return o*vec3(.90,.96,1.06);}
`;
export const CLOUD_SH = `// soft shadows of the clouds that drift over the city (clouds.js sets uClS: way to the layer along the sun, threshold, strength)
uniform vec4 uClS;
float cloudSh(vec3 p){if(uClS.w<=0.||uPass>.5)return 1.;vec2 q=p.xz+uClS.xy-uSun.xz*(p.y/max(uSun.y,.12));
#ifdef PHONE
 float a=textureLod(uNoise,q/7400.,1.).r*.70+.15;
#else
 float a=textureLod(uNoise,q/7400.,1.).r*.62+textureLod(uNoise,q.yx/12500.+.37,1.).g*.38;
#endif
 return 1.-uClS.w*smoothstep(uClS.z-.06,uClS.z+.13,a);}
`;
const SRF = `// p place, n normal, v view direction, a colour, e own light, r roughness, m metal, ao hollow, tr light through it, rim edge light, mir mirror
struct Srf{vec3 p,n,v,a,e;float r,m,ao,tr,rim,mir;};
Srf S0(){return Srf(vec3(0.),vec3(0.,1.,0.),vec3(0.,0.,1.),vec3(0.),vec3(0.),.5,0.,1.,0.,0.,0.);}
// the main streets: lines 0, 3, 6 and 9 of the grid, and the ring road they make at the edge. Returns 0..1 and is soft at crossings
float majorAt(vec2 w){vec2 i=floor((w+369.)/82.+.5),a=abs(w-(i*82.-369.));bvec2 m=equal(mod(i,3.),vec2(0.));return max(m.x?smoothstep(5.2,4.9,a.x):0.,m.y?smoothstep(5.2,4.9,a.y):0.);}
`;
const OCT = `vec2 oct(vec3 n){n/=abs(n.x)+abs(n.y)+abs(n.z);vec2 q=n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);return q*.5+.5;}
`;
export const COMMON = `
precision highp float;precision highp int;precision highp sampler3D;precision highp sampler2DShadow;
uniform mat4 uShM[3];uniform sampler2DShadow uSh0,uSh1,uSh2;uniform vec4 uShS;
uniform vec3 uSun,uSunC,uAmbZ,uAmbH,uAmbB,uCam;uniform sampler3D uVis;uniform vec4 uVisA,uVisB,uShR;
uniform samplerCube uCube;uniform vec3 uPow;uniform float uCubeL,uT,uNight,uPass,uFrame,uLamp;uniform sampler2D uNoise,uSigns;
uniform vec4 uRoomA[8],uRoomB[8];uniform int uRooms;uniform vec4 uPL[16];uniform int uPLn;
#define PI 3.14159265
#define ENV(R,l) textureLod(uCube,R,l).rgb
uniform int uOne;
#define O1(v)
#define enc(c) (c)
${NOISE}
${SHADOW}vec4 visAt(vec3 p){vec3 u=(p-uVisA.xyz)*uVisB.xyz;if(any(lessThan(u.xz,vec2(0.)))||any(greaterThan(u.xz,vec2(1.)))||u.y>1.)return vec4(0.,.5,0.,1.);u.y=max(u.y,.012);vec4 v=textureLod(uVis,u,0.);return vec4(v.xyz*2.-1.,v.w);}
${ROOM_AT}// daylight and bounce arriving at a surface out in the open
vec3 skyLight(vec3 p,vec3 n){vec4 v=visAt(p+n*2.6);float e=max(.5*v.w+dot(v.xyz,n),0.);float up=n.y*.5+.5;vec3 s=mix(uAmbH,uAmbZ,smoothstep(.1,1.,up))*e;vec3 b=uAmbB*(.25+.75*v.w)*(.42+.38*(1.-up));return s+b;}
${ROOM_LIGHT}${BRDF}${LAMP}${GLOW_AT}${BEAM_AT}${CLOUD_SH}${SRF}#define RINGS 2
${WET}${CAUSTICS}${MIRROR}${RIM}#ifdef WIDE
#define CAUST (1.+caustic(s.p,d))*
#else
#define CAUST
#endif
// OWN: how much of the light of this pixel the thing gives off by itself, 0 to 1 (more than 1 for an extra halo). put() stores 1 - OWN in the alpha of the picture, the bloom reads it
float OWN=0.;
// returns light leaving the surface; ind = how much of it is indirect (used by the ambient occlusion pass)
vec3 lit(inout Srf s,out float ind){float d=distance(s.p,uCam);wetten(s,d);float nv=clamp(dot(s.n,-s.v),.02,1.);vec3 f0=mix(vec3(.04),s.a,s.m),dif=s.a*(1.-s.m);int rm=uPass>.5?-1:roomAt(s.p+s.n*.03);
 vec3 amb=rm>=0?roomLight(rm,s.p,s.n):skyLight(s.p,s.n);vec3 R=reflect(s.v,s.n);float r2=max(s.r,.03);vec3 env=textureLod(uCube,R,min(sqrt(r2)*uCubeL,uCubeL)).rgb;
 if(rm>=0){env=mix(roomLight(rm,s.p,R)*.55,env,.22);if(R.y>.05&&uRoomA[rm].w>.1){float t=(uRoomB[rm].y-.3-s.p.y)/R.y;vec2 c=abs(fract((s.p.xz+R.xz*t)/3.2)-.5);float b=.02+s.r*.35;env+=uPow.x*uRoomA[rm].w*2.2*smoothstep(b,-b,max(c.x-.36,c.y-.06))*(1.-s.r);}}
 else{vec4 v=visAt(s.p+s.n*2.5);env=mix(env,amb*.4,smoothstep(.45,.95,s.r)*.55)*mix(1.,clamp(v.w*1.7+.18,0.,1.),smoothstep(.12,.55,s.r));}
 
#ifdef WIDE
 env=mirrorIn(s,env,d);
#endif
#ifdef GLOWW
 if(rm<0)amb+=waterGlow(s.p,s.n,d);
#endif
 float sun=0.;
 vec3 ic=(dif*amb/PI*(1.+(s.tr>1.?s.tr*.5-.5:s.tr))+env*fApprox(f0,r2,nv))*s.ao;float nl=dot(s.n,uSun),lum=0.;vec3 dc=vec3(0.);
 float nw=s.tr>0.?(nl*.5+.5):nl;if(nw>0.){float sh=shadowAt(s.p+(s.tr>1.&&nl<0.?uSun*.45:vec3(0.)),s.tr>1.&&nl<0.?-s.n:s.n,d,uPass<.5);sh*=cloudSh(s.p);sun=sh;if(sh>0.){vec3 h=normalize(uSun-s.v);float nh=max(dot(s.n,h),0.),vh=clamp(dot(-s.v,h),0.,1.),nlc=max(nl,0.);vec3 F=f0+(1.-f0)*pow(1.-vh,5.);dc=uSunC*sh*CAUST(dif/PI*(s.tr>0.?thru(s,nl):vec3(nlc))+F*min(ggx(max(s.r,.09),nh,max(nlc,.001),nv),60.)*nlc*uSpec);}}
 float la;dc+=lampAt(s.p,s.n,s.v,dif,s.r,la);if(uGLn>0)dc+=glowAt(s.p,s.n,s.v,dif,f0,s.r,rm);if(uHLn>0&&rm<0)dc+=beamAt(s.p,s.n,s.v,dif,s.r);
 for(int i=0;i<uPLn;i++){vec3 L=uPL[i*2].xyz-s.p;float l2=dot(L,L),rg=uPL[i*2].w;if(l2>rg*rg)continue;L*=inversesqrt(l2);float w=1.-l2/(rg*rg);dc+=(dif/PI+.04*ggx(max(s.r,.2),max(dot(s.n,normalize(L-s.v)),0.),max(dot(s.n,L),.01),nv))*uPL[i*2+1].rgb*max(dot(s.n,L),0.)*w*w/(l2+.35);}
 vec3 c=ic+dc;if(s.rim>0.)c+=rimAt(s,nv,amb,sun);ind=clamp(dot(ic,vec3(.33))/max(dot(c,vec3(.33)),1e-4),0.,1.);{float g=dot(s.e,vec3(.33));OWN=g/max(g+dot(c,vec3(.33)),1e-4);}return c+s.e;}
${OCT}`;
// The full version needs two layers of every solid surface: its light, and its direction and roughness. No surface may write two pictures at once: browsers on Windows make every shader ready for one
// picture only, and build it a second time in the middle of the first draw when there are two. For the big surfaces that takes so long that the browser gives the graphics card up.
// So both layers are folded into one picture, two half floats in each number, and pipeline.js (mOpen) unfolds them. The upper half is never zero, or the card could take the number for nothing at all.
// Reflections (uPass 1) want the light alone
export const OUT = `layout(location=0) out vec4 o0;
float fold(float a,float b){return uintBitsToFloat(packHalf2x16(vec2(a,abs(b)<1e-4?1e-4:b)));}
void both(vec4 a,vec4 b){o0=uPass>.5?a:vec4(fold(a.x,a.y),fold(a.z,a.w),fold(b.x,b.y),fold(b.z,b.w));}
void put(vec3 c,vec3 n,float r,float ind){both(vec4(min(c,vec3(200.)),1.-OWN),vec4(oct(n),r,ind));}
`;

// ---- phone version: one picture out instead of two, two shadow maps, one look at the sky volume, and haze worked in as each surface is drawn.
// LDR is for phones that cannot draw into half-float pictures: light is squeezed into 0 to 1 before it is stored
export const PACK = `
#ifdef LDR
vec3 enc(vec3 c){c=max(c,0.);return sqrt(c/(1.+c));}
vec3 dec(vec3 e){e*=e;return e/max(1.-e,1.5e-3);}
#else
#define enc(c) (c)
#define dec(c) (c)
#endif`;
export const COMMON_P = `
precision highp float;precision highp int;precision highp sampler2D;precision highp samplerCube;precision highp sampler3D;precision highp sampler2DShadow;
uniform mat4 uShM[3];uniform sampler2DShadow uSh0,uSh1;uniform vec4 uShS;
uniform vec3 uSun,uSunC,uAmbZ,uAmbH,uAmbB,uCam;uniform sampler3D uVis;uniform vec4 uVisA,uVisB;
uniform samplerCube uCube;uniform vec3 uPow;uniform float uCubeL,uT,uNight,uPass,uFrame,uLamp,uFog;uniform sampler2D uNoise,uSigns,uSkyL;
uniform vec4 uRoomA[8],uRoomB[8];uniform int uRooms;uniform vec4 uPL[16];uniform int uPLn;
#define PI 3.14159265
uniform int uOne;
${PACK}
#define ENV(R,l) dec(textureLod(uCube,R,l).rgb)
#define O1(v)
${NOISE}
${SHADOW_P}vec4 visAt(vec3 p){vec3 u=(p-uVisA.xyz)*uVisB.xyz;if(any(lessThan(u.xz,vec2(0.)))||any(greaterThan(u.xz,vec2(1.)))||u.y>1.)return vec4(0.,.5,0.,1.);u.y=max(u.y,.012);vec4 v=textureLod(uVis,u,0.);return vec4(v.xyz*2.-1.,v.w);}
${ROOM_AT}vec3 skyFrom(vec4 v,vec3 n){float e=max(.5*v.w+dot(v.xyz,n),0.);float up=n.y*.5+.5;vec3 s=mix(uAmbH,uAmbZ,smoothstep(.1,1.,up))*e;vec3 b=uAmbB*(.25+.75*v.w)*(.42+.38*(1.-up));return s+b;}
vec3 skyLight(vec3 p,vec3 n){return skyFrom(visAt(p+n*2.6),n);}
${ROOM_LIGHT}${BRDF}${LAMP}${GLOW_AT}${CLOUD_SH}${SRF}#define RINGS 1
${WET}${CAUSTICS}${MIRROR_P}${RIM}#ifdef WIDE
#define CAUST (1.+caustic(s.p,d))*
#else
#define CAUST
#endif
// stands in for the ambient occlusion pass: rooms darken towards their corners, streets towards the foot of a wall and where little sky is seen
float corner(int i,vec3 p,vec3 n){vec3 e=smoothstep(vec3(-.05),vec3(.95),min(p-uRoomA[i].xyz,uRoomB[i].xyz-vec3(0.,.3,0.)-p)),w=1.-abs(n);e=mix(vec3(1.),.62+.38*e,w);return e.x*e.y*e.z;}
vec3 lit(inout Srf s,out float ind){ind=0.;float d=distance(s.p,uCam);wetten(s,d);float nv=clamp(dot(s.n,-s.v),.02,1.);vec3 f0=mix(vec3(.04),s.a,s.m),dif=s.a*(1.-s.m);int rm=uPass>.5?-1:roomAt(s.p+s.n*.03);
 vec3 amb,R=reflect(s.v,s.n);float r2=max(s.r,.03),ao=s.ao;vec3 env=ENV(R,min(sqrt(r2)*uCubeL,uCubeL));
 if(rm>=0){amb=roomLight(rm,s.p,s.n);env=mix(amb*.5,env,.22);ao*=corner(rm,s.p,s.n);if(R.y>.05&&uRoomA[rm].w>.1){float t=(uRoomB[rm].y-.3-s.p.y)/R.y;vec2 c=abs(fract((s.p.xz+R.xz*t)/3.2)-.5);float b=.02+s.r*.35;env+=uPow.x*uRoomA[rm].w*2.2*smoothstep(b,-b,max(c.x-.36,c.y-.06))*(1.-s.r);}}
 else{vec4 v=visAt(s.p+s.n*2.6);amb=skyFrom(v,s.n);env=mix(env,amb*.4,smoothstep(.45,.95,s.r)*.55)*mix(1.,clamp(v.w*1.7+.18,0.,1.),smoothstep(.12,.55,s.r));ao*=mix(.80,1.,smoothstep(.10,.62,v.w))*mix(1.,.66+.34*smoothstep(0.,1.5,s.p.y),1.-abs(s.n.y));}
 
#ifdef WIDE
 env=mirrorIn(s,env,d);
#endif
#ifdef GLOWW
 if(rm<0)amb+=waterGlow(s.p,s.n,d);
#endif
 float sun=0.;
 vec3 c=(dif*amb/PI*(1.+(s.tr>1.?s.tr*.5-.5:s.tr))+env*fApprox(f0,r2,nv))*ao;float nl=dot(s.n,uSun),nw=s.tr>0.?(nl*.5+.5):nl;
 if(nw>0.){float sh=shadowAt(s.p+(s.tr>1.&&nl<0.?uSun*.45:vec3(0.)),s.tr>1.&&nl<0.?-s.n:s.n,d,uPass<.5);sh*=cloudSh(s.p);sun=sh;if(sh>0.){vec3 h=normalize(uSun-s.v);float nh=max(dot(s.n,h),0.),vh=clamp(dot(-s.v,h),0.,1.),nlc=max(nl,0.);vec3 F=f0+(1.-f0)*pow(1.-vh,5.);c+=uSunC*sh*CAUST(dif/PI*(s.tr>0.?thru(s,nl):vec3(nlc))+F*min(ggx(max(s.r,.09),nh,max(nlc,.001),nv),60.)*nlc*uSpec);}}
 float la;if(uLamp>0.||s.p.x>396.)c+=lampAt(s.p,s.n,s.v,dif,s.r,la);if(uGLn>0)c+=glowAt(s.p,s.n,s.v,dif,f0,s.r,rm);
 for(int i=0;i<min(uPLn,3);i++){vec3 L=uPL[i*2].xyz-s.p;float l2=dot(L,L),rg=uPL[i*2].w;if(l2>rg*rg)continue;L*=inversesqrt(l2);float w=1.-l2/(rg*rg);c+=dif/PI*uPL[i*2+1].rgb*max(dot(s.n,L),0.)*w*w/(l2+.35);}
 if(s.rim>0.)c+=rimAt(s,nv,amb,sun);
 return c+s.e;}
// the same haze the full version adds in a pass of its own
vec3 haze(vec3 c,vec3 p){if(uPass>.5)return c;vec3 wd=p-uCam;float L=length(wd);wd/=L;float y0=uCam.y,y1=p.y;const float H=62.;float a0=exp(-max(y0,0.)/H),hd=abs(wd.y)>1e-3?(a0-exp(-max(y1,0.)/H))*H/wd.y:L*a0;float od=(max(hd,0.)*.00075+L*.00011)*uFog+L*L*2.2e-7;float el=clamp(wd.y,0.,1.)*.4+.02;vec3 fc=dec(textureLod(uSkyL,vec2(atan(wd.z,wd.x)/6.2831853+.5,sqrt(el)),0.).rgb);return mix(c,fc*.92,1.-exp(-od));}
`;
export const OUT_P = `layout(location=0) out vec4 o0;
void put(vec3 c,vec3 n,float r,float ind){o0=vec4(enc(min(haze(c,vP),vec3(200.))),1.);}
`;
