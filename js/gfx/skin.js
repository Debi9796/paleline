import * as T from '../lib/three.module.min.js';
// People, and the arms you see in first person
import { mk } from './core.js';
import { DETAIL } from './surf.js';
// ---- skin. Light goes into skin, wanders and comes out a little further on, red the furthest. So the edge between light and shade is soft and turns red, small relief is softer in red than in blue, thin parts glow when the light is behind them, and two glosses lie on top: a broad dull one and a tight oily one.
// This rewrites pieces of the shared lighting for materials that hold skin. The shader sets, before lit(): skK how much of this pixel is skin (0: nothing changes), skN the smooth normal, skW how strongly the surface bends (0 flat, 1 a finger), skThin 0 thick to 1 a finger tip, skOil roughness of the tight gloss, skWet rain on it
const swap = (s, a, b) => { const n = s.replace(a, b); if (n === s) throw new Error('skin light: the shared lighting has changed near ' + a); return n; };
const SKIN_L = `float skK=0.,skThin=0.,skOil=.3,skWet=0.,skW=.3;vec3 skN=vec3(0.,1.,0.);
// very warm light (a low sun, a street lamp) on warm skin would end in plain red: the eye gets used to it, so the light on skin keeps its brightness and loses part of its colour
vec3 skTone(vec3 c){if(skK<=0.||c.b>=c.r)return c;float l=dot(c,vec3(.32,.54,.14)),k=.82*skK*smoothstep(.20,.62,1.-c.b/max(c.r,1e-5));return mix(c,l*vec3(1.09,1.02,.72),k);}
// what light from L does to skin, in place of the plain cosine. sh: how much of it arrives
vec3 skFall(vec3 n,vec3 L,float nv,float sh){float nl=dot(n,L);if(skK<=0.)return vec3(max(nl,0.));float g=dot(skN,L);
 vec3 a=mix(vec3(g),vec3(nl),vec3(.62,.86,1.)),w=vec3(.36,.115,.06)*skW,k=pow(max((a+w)/(1.+w),0.),1.+w)*vec3(pow(sh+1e-4,-.20),1.,pow(sh+1e-4,.06));
 float b=clamp(.22-g,0.,1.);if(b>0.){float t=mix(3.3,.62,skThin)*mix(.42,1.,nv);t*=t;k+=b*(vec3(.37,.024,.011)*exp(-t*.5)+vec3(.13,.115,.060)*exp(-t*4.5));}
 return mix(vec3(max(nl,0.)),k,skK);}
float skGloss(float nh,float nl,float nv){return(.07+.05*skWet)*min(ggx(skOil,nh,nl,nv),30.);}
// street lamps on skin. Right under a lamp the light would burn all relief away: the strongest light is held back
vec3 skLamp(Srf s,vec3 dif,float nv,out float amt){if(skK<=0.)return lampAt(s.p,s.n,s.v,dif,s.r,amt);amt=0.;vec3 o=vec3(0.);if(s.p.x>396.)return dif/PI*uPow.x*max(uLamp*uLampT,3.2)*laneL(s.p,s.n);if(uLamp<=0.)return o;if(s.p.y>7.)return o;vec3 C=skTone(uLampC);
 for(int k=0;k<3;k++){vec3 L=lampPos(s.p,k),d=L-s.p;float l2=dot(d,d);if(l2>1100.)continue;d*=inversesqrt(l2);float e=uLamp*lampOn(L)*smoothstep(.10,.78,d.y)*54./(l2+8.)*smoothstep(1100.,500.,l2);if(e<=0.)continue;e/=1.+.17*e;
  vec3 h=normalize(d-s.v);float nl=max(dot(s.n,d),.01),nh=max(dot(s.n,h),0.),F=.04+.96*pow(1.-max(dot(h,d),0.),5.);o+=(dif/PI*skFall(s.n,d,nv,1.)*mix(1.,s.ao,.6)+F*nl*.6*(ggx(max(s.r,.13),nh,nl,nv)+skGloss(nh,nl,nv)))*e*C;amt+=e*nl;}return o;}
`;
const skinLight = (s) => {
  s = swap(s, 'vec3 lit(inout Srf s', SKIN_L + 'vec3 lit(inout Srf s'); s = swap(s, 'float sun=0.;', 'float sun=0.;amb=skTone(amb);');
  s = swap(s, /(\+env\*fApprox\(f0,r2,nv\)\)\*)((?:s\.)?ao);/, '$1mix(vec3($2),pow(vec3($2),vec3(.70,1.,1.12)),skK);'); // hollows of skin are red, not grey
  s = swap(s, /nw=(s\.tr>0\.\?\(nl\*\.5\+\.5\):nl);/, 'nw=skK>0.?1.:($1);'); s = swap(s, /shadowAt\(s\.p(.*?),(s\.tr>1.*?s\.n|s\.n),d,uPass<\.5\)/, 'shadowAt(s.p$1+uSun*.05*skK*smoothstep(.10,-.12,nl),$2,d,uPass<.5)');
  s = swap(s, /dif\/PI\*(\(s\.tr>0\.\?.*?nlc\)?\))\+F/, 'dif/PI*(skK>0.?skFall(s.n,uSun,nv,sh)*mix(1.,s.ao,.45):vec3($1))+F'); s = swap(s, /(d?c\+?=)uSunC\*sh/, '$1skTone(uSunC)*sh');
  s = swap(s, 'F*min(ggx(max(s.r,.09),nh,max(nlc,.001),nv),60.)*nlc*uSpec', 'F*(min(ggx(max(s.r,.09),nh,max(nlc,.001),nv),60.)+(skK>0.?skGloss(nh,max(nlc,.001),nv):0.))*nlc*uSpec');
  s = swap(s, 'lampAt(s.p,s.n,s.v,dif,s.r,la)', 'skLamp(s,dif,nv,la)'); return swap(s, 'max(dot(s.n,L),0.)*w*w/(l2+.35)', 'skFall(s.n,L,nv,1.)*w*w/(l2+.35)'); };
// ---- people
export const NB = 53;
const SKIN = `
#if defined(PHONE)&&defined(DEPTH)
#define NBW 2
#else
#define NBW 4
#endif
ivec4 j=ivec4(joints);mat4x3 B=mat4x3(0.);for(int i=0;i<NBW;i++){if(weights[i]<=0.)continue;int o=j[i]*3;vec4 a=texelFetch(uBones,ivec2(o,uRow),0),b=texelFetch(uBones,ivec2(o+1,uRow),0),c=texelFetch(uBones,ivec2(o+2,uRow),0);B+=weights[i]*mat4x3(a.x,b.x,c.x,a.y,b.y,c.y,a.z,b.z,c.z,a.w,b.w,c.w);}
#if defined(PHONE)&&defined(DEPTH)
B/=max(weights.x+weights.y,.01);
#endif
P=B*vec4(position,1.);N=normalize(mat3(B)*normal.xyz);vUv=uv;
#ifndef DEPTH
if(uHide>.5&&(j[0]==5||j[0]==6||j[0]==4)&&weights[0]>.45)P=vec3(0.,-900.,0.);
#endif
`;
// skin of people: which pixels are skin comes from their colour, how thin a part is from how sharply it bends (ears, fingers, the wings of the nose)
const SKIN_P = `skK=vUv.x>.5?sk:0.;skN=n;{float c=length(fwidth(n))/max(length(fwidth(vP)),1e-6);skW=clamp(c*.009,.25,1.);skThin=.92*smoothstep(80.,300.,c);}skOil=clamp(s.r*.6,.2,.42);s.rim=mix(.50,.45,skK);
#ifndef PHONE
 {float k=smoothstep(3.5,1.2,distance(vP,uCam));if(k>0.&&uSurfK.y>.5){Map p=surfNearG(sk>.5?S_PLASTICF:S_FABRIC,vUv,s1,s2,sk>.5?.030:.055);s.n=normalize(s.n+(T*p.n.x*dt+B*p.n.y)*k*(sk>.5?.45:.35));s.r=clamp(s.r+k*p.r*.4,.25,.95);}}
#endif
`;
export function character(maps, bones) { const u = { uBones: { value: bones }, uRow: { value: 0 }, uHide: { value: 0 }, uMapC: { value: maps.c }, uMapN: { value: maps.n }, uMapO: { value: maps.o || maps.c }, uTint: { value: new T.Vector3(1, 1, 1) }, uFlash: { value: 0 } };
  const mkc = (hair) => mk(hair ? 'hair' : 'skin', { vdecl: 'in vec4 joints;in vec4 weights;uniform highp sampler2D uBones;uniform int uRow;uniform float uHide;out vec2 vUv;', vs: SKIN, u, o: { side: hair ? T.DoubleSide : T.FrontSide, light: hair ? undefined : skinLight }, dfs: hair ? 'in vec2 vUv;uniform sampler2D uMapO;void main(){if(texture(uMapO,vUv).a<.5)discard;o0=vec4(1.);}' : undefined,
    fs: `${hair ? '' : DETAIL}in vec2 vUv;
#ifdef PHONE
#define CUT .45
#else
#define CUT (.32+.35*ign(gl_FragCoord.xy,uFrame))
#endif
uniform sampler2D uMapC,uMapN,uMapO;uniform vec3 uTint;uniform float uFlash;void main(){Srf s=S0();s.p=vP;s.v=normalize(vP-uCam);vec3 n=normalize(vN);${hair ? 'vec4 t=texture(uMapO,vUv);if(t.a<CUT)discard;if(!gl_FrontFacing)n=-n;s.a=pow(t.rgb,vec3(2.2));s.r=.55;s.n=n;' : 'vec3 t=texture(uMapC,vUv).rgb,m=texture(uMapN,vUv).rgb;s.a=pow(t,vec3(2.2));vec3 q1=dFdx(vP),q2=dFdy(vP);vec2 s1=dFdx(vUv),s2=dFdy(vUv);vec3 T=normalize(q1*s2.y-q2*s1.y+1e-9),B=normalize(cross(n,T));float dt=sign(s1.x*s2.y-s2.x*s1.y);vec2 xy=(m.xy*2.-1.)*vec2(1.,-1.);s.n=normalize(n+(T*xy.x*dt+B*xy.y)*.8);s.r=clamp(.86-m.b*.75,.28,.95);float sk=smoothstep(1.35,1.9,s.a.r/(s.a.b+.004));if(vUv.x<.5)s.a*=uTint;\n#define FUZZ if(vUv.x<.5&&distance(vP,uCam)<3.)s.a+=(1.-sk)*(vec3(.012,.013,.015)+vec3(.060,.064,.072)*pow(1.-clamp(dot(s.n,-s.v),0.,1.),2.5))*smoothstep(.10,.0,s.a.g);\n#ifdef ULTRA\n float cl=smoothstep(3.2,1.1,distance(vP,uCam));if(cl>0.){vec2 b;if(sk>.5){vec4 a=textureGrad(uDetail,vUv*34.,s1*34.,s2*34.),c=textureGrad(uDetail,vUv*9.,s1*9.,s2*9.);b=(a.rg-.5)*.34+(c.rg-.5)*.16;s.a*=1.+cl*(a.b-.5)*.16;s.r=clamp(mix(s.r,.50-(c.a-.5)*.3+(.5-a.b)*.2,cl*.7),.3,.9);}else{vec2 w=vUv*vec2(1500.),e1=vec2(s1.x+s1.y,s1.x-s1.y),e2=vec2(s2.x+s2.y,s2.x-s2.y);float fq=max(length(vec2(e1.x,e2.x)),length(vec2(e1.y,e2.y)))*1500.,wide=sqrt((dot(q1,q1)+dot(q2,q2))/max((dot(s1,s1)+dot(s2,s2))*2.25e6,1e-9)),k=smoothstep(1.1,.35,fq)*smoothstep(.00075,.00045,wide);b=vec2(cos(w.x+w.y),cos(w.x-w.y))*.16*k+(textureGrad(uDetail,vUv*7.,s1*7.,s2*7.).rg-.5)*.6;s.a*=1.+cl*.10*k*sin(w.x+w.y)*sin(w.x-w.y);}s.n=normalize(s.n+(T*b.x*dt+B*b.y)*cl);}\n#endif\n FUZZ '}${hair ? 's.tr=.2;s.rim=.22;' : SKIN_P}s.m=0.;s.e=vec3(uFlash*.8,0.,0.);s.ao=1.;float i;vec3 c=lit(s,i);put(c,s.n,s.r,i);}` });
  const a = mkc(false), b = mkc(true); return { a, b, u }; }
// ---- the arms you see in first person: bare skin, sleeve, wrist band
// Rain is worked out by the arm itself (uWet), so the puddles and streaks of walls and streets stay off it
const dryArm = (s) => swap(s, 'wetten(s,d);', '');
const armLight = (s) => skinLight(swap(dryArm(s), 'env+=uPow.x*uRoomA[rm].w*2.2*', 'env+=uPow.x*uRoomA[rm].w*mix(.35,1.6,skWet)*')); // ceiling lights would show as hard stripes along a dry arm
// uMove: how far the flex and grip attributes reach, in metres (flex and grip from the header of the .bin when the attributes are normalised bytes, 1 and 1 when they are already metres)
const ARM_VD = 'in vec4 joints;in vec4 weights;in vec4 flex;in vec4 grip;uniform highp sampler2D uBones;uniform vec2 uFlex,uGrip,uMove;out vec2 vUv;out vec4 vK;out vec3 vR;';
const ARM_V = `
#if defined(PHONE)&&defined(DEPTH)
#define NBW 2
#else
#define NBW 4
#endif
ivec4 j=ivec4(joints);bool left=j[0]>23;vec2 k=left?vec2(uFlex.y,uGrip.y):vec2(uFlex.x,uGrip.x);vec3 mv=flex.xyz*uMove.x*k.x+grip.xyz*uMove.y*k.y,p0=position+mv;
mat4x3 B=mat4x3(0.);for(int i=0;i<NBW;i++){if(weights[i]<=0.)continue;int o=j[i]*3;vec4 a=texelFetch(uBones,ivec2(o,0),0),b=texelFetch(uBones,ivec2(o+1,0),0),c=texelFetch(uBones,ivec2(o+2,0),0);B+=weights[i]*mat4x3(a.x,b.x,c.x,a.y,b.y,c.y,a.z,b.z,c.z,a.w,b.w,c.w);}
#if defined(PHONE)&&defined(DEPTH)
B/=max(weights.x+weights.y,.01);
#endif
P=B*vec4(p0,1.);N=normalize(mat3(B)*normal.xyz);vUv=uv;vR=position;vK=vec4(k,left?1.:0.,length(flex.xyz)*uMove.x*1000.);`;
// every arm pixel starts like this: s with place and view, the normal, and two directions along the surface (tU where uv.x grows, tV where uv.y grows). mU: metres for one step of uv.x and uv.y
// The open end of a sleeve is loose. uHem: how far each of eight places round the hem stands off the arm, in metres, never below zero, so the arm cannot show through (class Sleeves in cloth.js). uHemA: the way from the shoulder to the hand
const HEM_V = (() => { const f = 'p0=position+mv;', g = 'N=normalize(mat3(B)*normal.xyz)', hem = `vec3 nb=normal.xyz;{float hm=(uv.y-.05)*.4,w=1.-clamp(hm/.13,0.,1.);if(w>0.&&uHemA.w>0.){w*=w*(3.-2.*w);float c=uv.x*8.,e=c-floor(c);int i=int(floor(c)),b=left?8:0;float l=uHem[b+((i+7)&7)],x=uHem[b+(i&7)],y=uHem[b+((i+1)&7)],r=uHem[b+((i+2)&7)],e2=e*e,e3=e2*e;float o=max(0.,.5*(2.*x+(y-l)*e+(2.*l-5.*x+4.*y-r)*e2+(3.*x-l-3.*y+r)*e3)),d=.5*((y-l)+2.*(2.*l-5.*x+4.*y-r)*e+3.*(3.*x-l-3.*y+r)*e2);
vec3 ax=vec3(left?-uHemA.x:uHemA.x,uHemA.yz),tg=normalize(cross(ax,nb)+1e-5)*uHemA.w*(left?-1.:1.);p0+=nb*o*w;nb=normalize(nb-tg*clamp(d*w*24.,-.8,.8)-ax*clamp(o*7.,0.,.5)*step(.0,w)*(1.-w)*w*4.);}}`; const out = ARM_V.replace(f, f + hem).replace(g, 'N=normalize(mat3(B)*nb)'); if (!out.includes('uHem[b') || !out.includes('*nb)')) throw new Error('sleeve: the arm shader has changed'); return out; })();
const ARM_F = `${DETAIL}in vec2 vUv;in vec4 vK;in vec3 vR;uniform float uFlash,uWet,uWho;
Srf s;vec3 n,tU,tV;vec2 mU,s1,s2;float px;
// at the very edge of the arm the smooth normal can point away from you: it is turned back until it looks at you
void face(){float d=dot(s.n,s.v)+.06;if(d>0.)s.n=normalize(s.n-s.v*d);}
// a pixel seen exactly edge on can come out far too bright: it then takes plain, soft light
vec3 calm(vec3 o){float m=max(o.r,max(o.g,o.b)),t=max(s.a.r,max(s.a.g,s.a.b))*14.+1.2;return m>=0.&&m<t?o:s.a*(uAmbZ+uAmbH)*.5;}
void start(){s=S0();s.p=vP;s.v=normalize(vP-uCam);n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 a=dFdx(vP),b=dFdy(vP);s1=dFdx(vUv);s2=dFdy(vUv);float dt=s1.x*s2.y-s2.x*s1.y;vec3 U=(a*s2.y-b*s1.y)/(abs(dt)<1e-14?1e-14:dt),W=(b*s1.x-a*s2.x)/(abs(dt)<1e-14?1e-14:dt);mU=vec2(length(U),length(W));tU=normalize(U-n*dot(U,n)+1e-9);tV=cross(n,tU);if(dot(tV,W)<0.)tV=-tV;px=max(length(a),length(b));s.m=0.;s.e=vec3(uFlash*.8,0.,0.);s.ao=1.;s.tr=0.;}
// tilts the normal by a height that is only known at this pixel, in metres
void bump(float h,float k){vec3 a=dFdx(vP),b=dFdy(vP),r1=cross(b,n),r2=cross(n,a);float d=dot(a,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);s.n=normalize(abs(d)*s.n-g*k);}
// drops of water that sit on a surface: q in metres. xy leans the surface, z is where the drop is
vec3 beads(vec2 q,float w){vec3 o=vec3(0.);for(int i=0;i<2;i++){vec2 g=q*(i==0?330.:170.),c=floor(g),h=h22(c+float(i)*17.3),f=fract(g)-.5-(h-.5)*.55;f+=.08*sin(g.yx*3.1+h*9.);float r=(.12+.25*h.x)*(.6+.4*w),e=length(f),m=smoothstep(r,r*.72,e)*step(1.-w*(i==0?.24:.16),h.y);o=mix(o,vec3(f/r,1.),m);}return o;}
`;
const SKIN_F = `${ARM_F}uniform sampler2D uMapC,uMapN,uMapT;
void main(){start();vec3 c=texture(uMapC,vUv).rgb,m=texture(uMapN,vUv).rgb,t=texture(uMapT,vUv).rgb;s.a=pow(c,vec3(2.2));s.a=mix(vec3(dot(s.a,vec3(.35,.5,.15))),s.a,.76)*vec3(.97,1.,1.03);vec2 xy=m.xy*2.-1.;xy.y=-xy.y;s.r=m.b;skK=1.;skN=n;{float c=length(fwidth(n))/max(length(fwidth(vP)),1e-6);skW=clamp(c*.009,.22,1.);skThin=max(t.b,.75*smoothstep(90.,320.,c));}s.rim=.55;float cl=smoothstep(2.6,.9,distance(vP,uCam)),g=vK.y;
 s.n=normalize(n+(tU*xy.x+tV*xy.y)*1.3);
 // a tight fist: tendons and veins stand up, knuckles pale, the skin between them a little redder
 if(g>.01&&cl>0.)bump(texture(uMapT,vUv,1.6).r*.0004*g,cl); // a softer size of the picture, or its grain would show as rough skin
 s.a*=mix(vec3(1.),mix(vec3(1.03,.95,.93),vec3(1.05,1.07,1.08),t.r),g*.6);
 s.a*=mix(vec3(.62,.46,.40),vec3(1.),t.g);s.ao=mix(.55,1.,t.g);
#ifdef ULTRA
 {float fp=px*62.,k=cl*smoothstep(.045,.012,fp);if(k>0.){vec2 q=vUv*mix(ISL_A,ISL_H,step(.385,vUv.y)),x=s1*mix(ISL_A,ISL_H,step(.385,vUv.y)),y=s2*mix(ISL_A,ISL_H,step(.385,vUv.y));vec4 a=textureGrad(uDetail,q*62.,x*62.,y*62.),b=textureGrad(uDetail,q*17.+.3,x*17.,y*17.);
  vec2 e=(a.rg-.5)*.26+(b.rg-.5)*.14;s.n=normalize(s.n+(tU*e.x+tV*e.y)*k);s.a*=1.+k*((a.b-.5)*.10+(b.b-.5)*.06);s.r=clamp(s.r+k*((.5-a.b)*.22+(b.a-.5)*.12),.2,.95);}}
#endif
#ifndef PHONE
 // the fine mesh of lines that all skin has, cells of about half a millimetre
 if(uSurfK.y>.5&&cl>0.){vec2 I=mix(ISL_A,ISL_H,step(.385,vUv.y));Map p=surfNearG(S_PLASTICF,vUv*I,s1*I,s2*I,.021);s.n=normalize(s.n+(tU*p.n.x+tV*p.n.y)*.75*cl);s.r=clamp(s.r+cl*(p.r*.45-p.h*.10),.2,.95);s.a*=1.+cl*p.h*.18;}
#endif
 float nv=clamp(dot(s.n,-s.v),0.,1.);skOil=clamp(s.r*.56,.18,.42);
 vec4 dr=vec4(0.);
 if(uWet>.01){float w=uWet;s.a*=mix(1.,.84,w);s.r=mix(s.r,.23,w*.9);skOil=mix(skOil,.13,w);skWet=w;
#ifdef ULTRA
  // drops are clear: the skin under them keeps its shade, only their own little reflection and a darker rim show
  float k=smoothstep(.0011,.0004,px)*cl;if(k>0.){vec3 d=beads(vUv*mix(ISL_A,ISL_H,step(.385,vUv.y)),w);float e=dot(d.xy,d.xy);dr=vec4(normalize(n+(tU*d.x+tV*d.y)*1.15),d.z*k);s.a*=1.-dr.w*.34*smoothstep(.15,1.,e);skWet*=1.-dr.w;}
#endif
 }
 // short pale hair catches light where the arm turns away from you
 s.a+=vec3(.030,.022,.017)*pow(1.-nv,3.)*(1.-uWet);
 face();float i;vec3 o=lit(s,i);
#ifdef ULTRA
 if(dr.w>0.){vec3 R=reflect(s.v,dr.xyz);float f=.03+.97*pow(1.-clamp(dot(dr.xyz,-s.v),0.,1.),5.);vec3 h=normalize(uSun-s.v);int rm=roomAt(vP);vec3 e=rm>=0?roomLight(rm,vP,R)*.6:ENV(R,1.);float gl=pow(max(dot(dr.xyz,normalize(vec3(.25,1.,.15)-s.v)),0.),90.);o+=dr.w*(e*(min(f*.8,.35)+.30*gl)+uSunC*(rm>=0?0.:shadowAt(vP,n,distance(vP,uCam),false))*min(ggx(.12,max(dot(dr.xyz,h),0.),max(dot(dr.xyz,uSun),.01),.8),60.)*.04*max(dot(dr.xyz,uSun),0.));}
#endif
 put(calm(o),s.n,s.r,i);}`;
// cloth. uv.x goes once round the arm. On the sleeve uv.y starts at .05 at the hem and grows by one every .4 m towards the shoulder (sleeve.py); below .05 is the turned-in edge
const CLOTH = `float line(float d,float w){return 1.-smoothstep(w,w+px*1.1,abs(d));}
// a row of threads that fades out before it gets smaller than two pixels. x: the slope, y: the height
vec2 row(float c,float w){float a=c*6.2831853,k=smoothstep(.62,.26,w);return vec2(-sin(a),cos(a))*k;}
`;
const SLEEVE_F = `${ARM_F}uniform vec4 uCol;${CLOTH}
void main(){start();float cl=smoothstep(3.4,1.4,distance(vP,uCam)),bend=vK.x,V=vUv.y*.4,hem=(vUv.y-.05)*.4;bool inside=!gl_FrontFacing||hem<-.0016;s.n=n;
 vec4 f1=texture(uNoise,vec2(vUv.x,V*4.2)),f2=texture(uNoise,vec2(vUv.x*3.,V*11.+.3)),f3=texture(uNoise,vec2(vUv.x*2.,V*1.3+.6));float give=bend*smoothstep(.15,1.6,vK.w);
 if(uWho<.5){
  // woven cloth: diagonal ribs under a millimetre wide, 420 once round the arm, so the seam never shows
  float d=vUv.x*420.;vec2 a=row(d+V*1312.,px*1850.),b=row(d*2.-V*2624.,px*3700.);s.a=vec3(.0205,.0235,.0275)*(.80+.40*f2.r)*(.88+.24*f3.g);s.r=.84;
  // over the shoulder it takes the blue of the shirt, down to an orange piping
  float sx=(abs(vR.x)-.262)*1.4,sb=1.-smoothstep(-px,px,sx),so=smoothstep(.0022+px,.0022-px*.4,abs(sx));s.a=mix(s.a,vec3(.075,.125,.185)*(.92+.16*f2.r),sb);s.a=mix(s.a,vec3(.80,.24,.012),so*.94);
  s.n=normalize(s.n+((tU+tV)*a.x*.13+(tU*.9-tV*.9)*b.x*.10)*cl);s.a*=1.+cl*(.22*a.y+.12*b.y);
  // creases run round the arm. They deepen as the elbow bends
  vec2 fo=(f1.rg-.5)*vec2(.30,1.)*(1.+.8*give)+(f2.gb-.5)*vec2(.22,.6);s.n=normalize(s.n+(tU*fo.x+tV*fo.y)*.36*cl);s.a*=1.-.22*smoothstep(.5,.2,f1.b)*(.4+.6*give);
  float st=line(hem-.0125,.0005)*step(.32,fract(vUv.x*105.));s.a*=1.-.35*line(hem-.0140,.0008)*cl;s.a+=vec3(.035,.038,.042)*st*cl*smoothstep(.0016,.0005,px);}
 else{
  // a stretch knit: fine upright ribs, flat seams, a white hem with a thin orange line above it
  float fw=smoothstep(.0094+px*.7,.0094-px*.7,hem),fo=smoothstep(.0010+px*.7,.0010-px*.4,abs(hem-.0122));vec2 a=row(vUv.x*260.,px*1150.),b=row(V*1100.+.5*step(.5,fract(vUv.x*130.)),px*1500.);
  s.a=vec3(.0118,.0148,.0198)*(.90+.20*f3.r);s.r=.60;s.a=mix(s.a,vec3(.62,.645,.67),fw);s.a=mix(s.a,vec3(.80,.24,.012),fo*.94);s.r=mix(s.r,.78,fw);
  // the top belongs to the shirt: white in front, blue grey behind, an orange piping where the dark part starts
  float tp=.128+.012*cos(vUv.x*6.2831853),up=smoothstep(tp-px,tp+px,hem),pi=smoothstep(.0022+px,.0022-px*.4,abs(hem-tp)),bk=smoothstep(.18,.22,vUv.x)*smoothstep(.72,.68,vUv.x);s.a=mix(s.a,mix(vec3(.60,.63,.66),vec3(.075,.125,.185),bk),up);s.a=mix(s.a,vec3(.80,.24,.012),pi*.94);s.r=mix(s.r,.8,up);
  s.n=normalize(s.n+(tU*a.x*.15+tV*b.x*.09)*cl*(1.-.4*fo));s.a*=1.+cl*(.18*a.y+.10*b.y)*(1.-.5*fw);
  vec2 fd=(f1.rg-.5)*vec2(.2,.8);s.n=normalize(s.n+(tU*fd.x+tV*fd.y)*(.07+.55*give)*cl);
  float sm=(abs(abs(vUv.x-.5)-.17))*.32,q=smoothstep(.0030,.0022,sm);s.a*=1.-cl*q*.25*(1.-fw);s.r=mix(s.r,.7,q);s.a+=vec3(.022,.026,.032)*cl*line(sm-.0021,.00035)*step(.35,fract(V*420.))*smoothstep(.0016,.0005,px)*(1.-fw);}
 s.a=mix(s.a,uCol.rgb*(.84+.32*f2.r)*(1.+cl*.12*(f1.g-.5)),uCol.w); // another outfit (wardrobe.js)
 // loose fibres catch light where the cloth turns away
 float nv=clamp(dot(s.n,-s.v),0.,1.);s.a+=(uWho<.5?vec3(.048,.052,.060):vec3(.020,.024,.031))*pow(1.-nv,2.4)*(1.-uWet*.9);
 float lum=s.a.g;s.a*=mix(1.,lum>.2?.80:.52,uWet);s.r=mix(s.r,(uWho<.5?.50:.33)+.12*f2.b,uWet);s.ao=mix(1.,.72,smoothstep(.004,0.,hem));s.rim=uWho<.5?.9:.7;if(inside){s.a*=.45;s.ao=.4;s.rim=0.;}
 face();float i;vec3 o=lit(s,i);put(calm(o),s.n,s.r,i);}`;
// Ren: a slim rubber strap with a small dark unit on the back of the wrist. Isa: a towelling band
const BAND_F = `${ARM_F}${CLOTH}
void main(){start();float cl=smoothstep(3.,1.2,distance(vP,uCam)),V=vUv.y*.042;s.n=n;vec4 f=texture(uNoise,vec2(vUv.x*4.,V*14.));
 if(uWho<.5){s.a=vec3(.0165,.0175,.0195)*(.85+.3*f.r);s.r=.56+.14*f.g;
  // the unit sits on the strap: a matt metal rim (uv.y .5 to .76) and plain dark glass
  if(vUv.y>.45){float gz=smoothstep(.745,.755,vUv.y);s.a=mix(vec3(.052,.056,.062),vec3(.006,.007,.009),gz);s.r=mix(.42,.10,gz);s.m=.7*(1.-gz);}
  else{float e=abs(vUv.y-.2)*5.;s.a*=1.+.5*cl*line((e-.80)*.0088,.0004);s.n=normalize(s.n+tV*cl*.25*(line((e-.76)*.0088,.0005)-line((e-.84)*.0088,.0005))*sign(vUv.y-.2));}}
 else{vec2 a=row(vUv.x*96.,px*560.);vec4 l=texture(uNoise,vec2(vUv.x*26.,V*150.));float nap=smoothstep(.0012,.0004,px)*cl;s.a=vec3(.46,.485,.515)*(.90+.20*f.r);s.r=.95;s.n=normalize(s.n+tU*a.x*.42*cl+(tU*(l.r-.5)+tV*(l.g-.5))*.35*nap);s.a*=1.-cl*.20*(.5-.5*a.y)-.30*nap*(l.b-.4);s.a+=.09*pow(1.-clamp(dot(s.n,-s.v),0.,1.),2.2);}
 s.a*=mix(1.,.66,uWet);s.r=mix(s.r,uWho<.5?.20:.62,uWet);s.rim=uWho<.5?.3:.8;if(!gl_FrontFacing){s.a*=.5;s.ao=.4;}
 face();float i;vec3 o=lit(s,i);put(calm(o),s.n,s.r,i);}`;
// maps: { c, n, t, who } with who 'ren' | 'isa'. bones: texture of 53 * 3 by 1, the right helpers in columns 0 to 23, the left ones in 24 to 47. The uniforms in u are shared by the three materials
export function armMats(maps, bones, who = maps.who || 'ren') {
  const u = { uBones: { value: bones }, uMapC: { value: maps.c }, uMapN: { value: maps.n }, uMapT: { value: maps.t }, uFlex: { value: new T.Vector2() }, uGrip: { value: new T.Vector2() }, uMove: { value: new T.Vector2(1, 1) }, uWet: { value: 0 }, uFlash: { value: 0 }, uWho: { value: who === 'isa' ? 1 : 0 }, uHem: { value: new Float32Array(16) }, uHemA: { value: new T.Vector4(1, 0, 0, 0) }, uCol: { value: new T.Vector4() } };
  const isl = (s) => s.replaceAll('ISL_A', 'vec2(.74,1.02)').replaceAll('ISL_H', 'vec2(.395,.588)'), uL = { ...u, uMapC: { value: maps.c } }, one = (name, fs, o, hem, w = u) => mk(name, { vdecl: hem ? ARM_VD + 'uniform float uHem[16];uniform vec4 uHemA;' : ARM_VD, vs: hem ? HEM_V : ARM_V, u: w, o, fs: isl(fs) });
  return { skin: one('armSkin', SKIN_F, { light: armLight }), sleeve: one('armSleeve', SLEEVE_F, { light: dryArm, side: T.DoubleSide }, true), band: one('armBand', BAND_F, { light: dryArm, side: T.DoubleSide }), skinL: one('armSkin', SKIN_F, { light: armLight }, false, uL), u, uL };
}
