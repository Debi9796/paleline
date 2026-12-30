// Particles that live on the graphics card. Where each one is, how fast it flies and how it lies are kept in two pictures that a small pass redraws every frame;
// what never changes (where and when it began, its size, colour and kind) stands in a third one. The processor only writes down new ones, and never reads anything back.
// Three rings of slots: puffs (dust, smoke, water), glows (sparks, flashes, embers) and bits (glass, stone chips, leaves, paper). Only the part of each ring that is alive is worked on and drawn.
import * as T from '../lib/three.module.min.js';
import { U, all, mk } from './core.js';
import { COMMON, COMMON_P, NOISE } from './glsl.js';
const ROW = 128, TX = 5; // slots in a row, dots of the fixed picture for each
export const KIND = { dust: 0, smoke: 1, spray: 2, drop: 3, mote: 4, spark: 8, tracer: 9, flash: 10, glitter: 11, ember: 12, flame: 13, glass: 16, chip: 17, leaf: 18, paper: 19 };
// slots for puffs, glows and bits
export const COUNT = { phone: [640, 1024, 2048], low: [1024, 2048, 4096], medium: [2048, 5120, 8192], high: [4096, 14336, 16384], ultra: [8192, 28672, 32768] };
/* The fixed picture, five dots for each particle: 0 place, time of birth | 1 first speed, life | 2 size at birth and at death, drag, weight (below zero: it rises) | 3 kind + a random number, colour, strength, length of a tracer
   4 floor under a roof, number of the step it was born in, how much the wind takes it along, spin
   The moving ones: A way from the birthplace, seconds taken off its life | B speed, angle (-1 and below: it lies still, turned by the rest; -9: a drop that has burst) */
const READ = `precision highp sampler2D;uniform highp sampler2D tS,tA,tB;
#ifdef PACK
uniform highp sampler2D tA2,tB2;
vec2 u2(vec4 c){c=floor(c*255.+.5);return vec2(c.x*256.+c.y,c.z*256.+c.w)/32767.5-1.;}
vec4 dynA(ivec2 i){return vec4(u2(texelFetch(tA,i,0)),u2(texelFetch(tA2,i,0)))*vec4(32.,32.,32.,16.);}
vec4 dynB(ivec2 i){return vec4(u2(texelFetch(tB,i,0)),u2(texelFetch(tB2,i,0)))*vec4(48.,48.,48.,16.);}
#else
vec4 dynA(ivec2 i){return texelFetch(tA,i,0);}
vec4 dynB(ivec2 i){return texelFetch(tB,i,0);}
#endif
vec4 fixd(ivec2 i,int k){return texelFetch(tS,ivec2(i.x*${TX}+k,i.y),0);}
`;
const TOP = `float topAt(vec2 p){return textureLod(uRainH,(p-uRainA.xy)*uRainA.z,0.).r;}
`;
const STEP_FS = `precision highp int;${NOISE}${READ}uniform sampler2D uRainH,tD,tN;uniform vec4 uRainA,uStep,uBlow,uDep,uFoot,uKick;uniform mat4 uVP;uniform vec3 uEye;uniform vec2 uQ;
#ifdef PACK
layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;layout(location=2) out vec4 o2;layout(location=3) out vec4 o3;
vec4 p2(vec2 v){v=floor(clamp(v*.5+.5,0.,1.)*65535.+.5);return vec4(floor(v.x/256.),mod(v.x,256.),floor(v.y/256.),mod(v.y,256.))/255.;}
void keep(vec4 a,vec4 b){a/=vec4(32.,32.,32.,16.);b/=vec4(48.,48.,48.,16.);o0=p2(a.xy);o1=p2(a.zw);o2=p2(b.xy);o3=p2(b.zw);}
#else
layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;
void keep(vec4 a,vec4 b){o0=a;o1=b;}
#endif
${TOP}// air that swirls: a flow without beginning or end (it has no divergence), so smoke folds and never bunches up
vec3 swirl(vec3 p,float t){vec3 q=p*.9+vec3(0.,-t*.35,t*.1),o=vec3(sin(q.z)+.8*cos(q.y),.8*sin(q.x)+cos(q.z),sin(q.y)+cos(q.x));q=q.yzx*2.3+vec3(1.7,t*.5,.4)+o*.35;return o+.55*vec3(sin(q.z)+cos(q.y),sin(q.x)+cos(q.z),sin(q.y)+cos(q.x));}
vec3 unoct(vec2 e){e=e*2.-1.;vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);return normalize(n);}
void main(){ivec2 i=ivec2(gl_FragCoord.xy);vec4 s1=fixd(i,1),s0=fixd(i,0);float t=uStep.x,age=t-s0.w;if(s1.w<=0.||age>s1.w){keep(vec4(0.),vec4(0.));return;}
 vec4 s2=fixd(i,2),s3=fixd(i,3),s4=fixd(i,4),a,b;int k=int(s3.x);float seed=fract(s3.x);bool puff=k<8,bit=k>=16;if(s4.y==uStep.z){a=vec4(0.);b=vec4(s1.xyz,seed*6.283);}else{a=dynA(i);b=dynB(i);}
 float dt=min(uStep.y,age);
 // glass that lies on the ground is kicked along by your feet
 if(k==16&&b.w<-.5){vec3 d=s0.xyz+a.xyz-uFoot.xyz;float l=length(d.xz);if(l<uFoot.w&&abs(d.y)<.35&&length(uKick.xy)>.4)b=vec4(uKick.xy*(.25+.45*seed)+d.xz/max(l,.02)*(.5+seed),.5+1.1*seed,seed*6.283).xzyw;}
 if(b.w<-.5||k==9||k==10){keep(a,b);return;}vec3 p=s0.xyz+a.xyz,v=b.xyz;float tp=topAt(p.xz),wet=uBlow.z;bool roof=tp>p.y+1.;
 // wind, slower near the ground and nearly none under a roof, and swirls
 vec3 air=vec3(0.);if(s4.z>0.){float up=clamp((p.y-max(tp,0.))*.25+.45,.45,1.);vec2 g=sin(p.zx*.11+t*vec2(.9,.7)+seed*2.);air=vec3(uBlow.x,0.,uBlow.y)*s4.z*(roof?.06:up*(1.+.35*g.x*g.y));}
 if(puff&&k!=3||k==12)air+=swirl(p,t+seed*3.)*(k==1?.34:k==4?.05:k==12?.8:.20)*(roof?.6:1.+.05*length(uBlow.xy));
 if(k>=18){float n=t*(2.+seed)+seed*40.;air+=vec3(sin(n*1.7),.0,cos(n*1.3))*.5;float w=length(uBlow.xy);air.y+=max(0.,sin(n*.61)*sin(n*.37+1.))*w*.22*(roof?0.:1.);}
 v=mix(air,v,exp(-s2.z*dt));v.y-=s2.w*dt;vec3 q=p+v*dt,n=vec3(0.);bool low=false;
 // roofs, streets and floors from the height picture; the sides of houses from a jump in it
 float drop=.6+max(0.,-v.y*dt),h=topAt(q.xz),r=puff?(k==3||k==4?.004:.10*mix(s2.x,s2.y,sqrt(age/s1.w))):bit?.012:.006;bool open=h<=p.y+drop;
 float fl=open?h:s4.x;if(q.y<fl+r&&v.y<=0.){q.y=fl+r;n.y=1.;low=true;}else if(!open&&tp<=p.y+drop){if(topAt(vec2(q.x,p.z))>p.y+drop){n.x=-sign(v.x);q.x=p.x;}else{n.z=-sign(v.z);q.z=p.z;}}
 // everything else that the last picture shows: cars, furniture, walls indoors
 else if(uDep.w>.5&&k!=4){vec4 c=uVP*vec4(q,1.);vec2 u=c.xy/c.w*.5+.5;if(c.w>1.3&&all(greaterThan(u,vec2(.002)))&&all(lessThan(u,vec2(.998)))){float d=textureLod(tD,u,0.).r,z=uDep.x*uDep.y/(uDep.y-d*(uDep.y-uDep.x));if(d<.9999995&&z>1.2&&c.w>z&&c.w<z+.22+length(v)*dt*1.5){vec3 m=unoct(textureLod(tN,u,0.).rg);if(dot(m,v)<-.02){n=m;q=uEye+(q-uEye)*(z/c.w)+m*(r+.004);}}}}
 if(dot(n,n)>.5){float vn=dot(v,n),e=puff?0.:k==16?.24:k==17?.32:k>=18?.05:.42,f=puff?.985:k==16?.62:k==17?.66:k>=18?.97:.74;
  if(k==3){a.xyz=q-s0.xyz;a.w=min(s1.w-.15-age,0.);keep(a,vec4(0.,0.,0.,-9.));return;}
  if(vn<0.)v-=n*vn*(1.+e*(vn<-.5?1.:0.));vec3 vt=v-n*dot(v,n);v+=vt*(f-1.);
  // a spark that falls on wet ground goes out with a hiss
  if(k==8||k==12)a.w-=wet*s1.w*.45;
  if((k==16||k==17)&&low&&dot(v,v)<.22){a.xyz=q-s0.xyz;keep(a,vec4(0.,0.,0.,-1.-seed*6.283));return;}
 }
 if((k==8||k==12)&&uBlow.w>.05&&!roof)a.w-=dt*uBlow.w*.8;
 a.xyz=q-s0.xyz;b=vec4(v,b.w+(bit?s4.w*dt*(k>=18?.3+.25*length(v):1.):0.));if(b.w>12.566)b.w-=12.566;if(b.w<0.)b.w+=12.566;
 vec4 j=vec4(h22(gl_FragCoord.xy+fract(t*7.13)*91.),h22(gl_FragCoord.yx+fract(t*3.71)*57.+9.))-.5;a.xyz+=j.xyz*max(abs(a.xyz)*uQ.x,vec3(uQ.y));keep(a,b);}`;
// what the three drawing shaders share. Gives false for a slot with nothing in it
const LIVE = `${READ}uniform vec4 uRing;uniform float uNow,uPx;
struct Pt{vec3 p,v,c;float a,k,age,life,size,seed,ang,len,al;int ty;};
bool get(out Pt o){int s=(int(uRing.x)+gl_InstanceID)%int(uRing.y)+int(uRing.z);ivec2 i=ivec2(s%${ROW},s/${ROW});vec4 s1=fixd(i,1);if(s1.w<=0.)return false;vec4 s0=fixd(i,0),A=dynA(i);float age=uNow-s0.w-A.w;if(age>s1.w)return false;vec4 s2=fixd(i,2),s3=fixd(i,3),B=dynB(i);
 o.ty=int(s3.x);o.seed=fract(s3.x);o.age=age;o.life=s1.w;o.k=clamp(age/s1.w,0.,1.);o.p=s0.xyz+(o.ty==9?s1.xyz*age:A.xyz);o.v=o.ty==9?s1.xyz:B.xyz;o.ang=B.w;o.size=mix(s2.x,s2.y,sqrt(o.k));o.c=floor(mod(vec3(s3.y,s3.y/256.,s3.y/65536.),256.))/127.5;o.al=s3.z;o.len=s3.w;return true;}
`;
const NONE = 'gl_Position=vec4(2.,2.,2.,1.);';
const SOFT = `uniform sampler2D tD;uniform vec4 uSoft;in float vZ;
// how far behind this spot the solid world is. The picture of depth can only be read when the puffs are drawn after the main pass
float behind(){if(uSoft.x<.5)return 1e3;float d=textureLod(tD,gl_FragCoord.xy*uSoft.yz,0.).r;return uNear*uFar/(uFar-d*(uFar-uNear))-vZ;}
`;
// light in the air where a puff floats, worked out once for each corner and not for each pixel: sky, rooms, lamps, signs, muzzle flashes, and the sun with its shadow
// The shadow is read with texture() and not with textureLod(): in a vertex shader both give the only level there is, but Windows turns the second into a command that vertex shaders do not have, and the whole card stops at the first puff
const AIR = `float sunV(vec3 p){for(int c=0;c<CAS;c++){vec3 q=(uShM[c]*vec4(p,1.)).xyz,e=abs(q*2.-1.);if(max(e.x,max(e.y,e.z))<.97)return c==0?texture(uSh0,q):
#ifdef PHONE
 texture(uSh1,q);
#else
 c==1?texture(uSh1,q):texture(uSh2,q);
#endif
 }return 1.;}
vec3 airLight(vec3 p,out vec3 sun){int rm=roomAt(p);vec3 c;if(rm>=0)c=roomLight(rm,p,vec3(0.,1.,0.))/PI;else{vec4 v=visAt(p+vec3(0.,1.6,0.));c=((uAmbH*.55+uAmbZ*.45)*max(.35*v.w+.5*v.y+.15,.12)+uAmbB*.35)/PI;}
 sun=uSun.y>-.02?uSunC*uSpec*sunV(p):vec3(0.);if(uLamp>0.&&p.y<7.)for(int k=0;k<3;k++){vec3 L=lampPos(p,k),d=L-p;float l2=dot(d,d);if(l2>500.)continue;c+=uLampC*(uLamp*lampOn(L)*smoothstep(.0,.6,d.y*inversesqrt(l2))*7./(l2+6.));}
 for(int i=0;i<min(uGLn,4);i++){vec4 A=uGL[i*4],B=uGL[i*4+1],C=uGL[i*4+2],D=uGL[i*4+3];vec3 d=A.xyz-p;float l2=dot(d,d),h=-dot(d,vec3(B.w,C.w,D.w));if((A.w<0.)!=(rm>=0)||h<=0.||l2>A.w*A.w)continue;float a=4.*sqrt(dot(B.xyz,B.xyz)*dot(C.xyz,C.xyz)),w=1.-l2/(A.w*A.w);c+=D.rgb*(a*h/(sqrt(l2)*(l2+a*.32))*w*w*.22);}
 for(int i=0;i<min(uPLn,4);i++){vec3 L=uPL[i*2].xyz-p;float l2=dot(L,L),rg=uPL[i*2].w;if(l2>rg*rg)continue;float w=1.-l2/(rg*rg);c+=uPL[i*2+1].rgb*w*w*.16/(l2+.35);}return c;}
`;
const PUFF_VS = `${LIVE}${TOP}${AIR}out vec2 vQ;out float vZ;out float vH;flat out vec4 vC,vS;flat out vec3 vA,vL;flat out vec3 vD;flat out int vT;
void main(){${NONE}vQ=position.xy;vZ=vH=0.;vC=vS=vec4(0.);vA=vL=vD=vec3(0.);vT=0;Pt o;if(!get(o))return;vec3 d=o.p-uCam;float l=length(d);d/=max(l,1e-3);if(l<.12)return;vec3 r=normalize(cross(d,vec3(0.,1.,0.))+vec3(1e-4,0.,0.)),u=cross(r,d);vec2 q=position.xy;vec3 P;float a=o.al,z=max(o.size,1e-3);vT=o.ty;
 if(o.ty==3){if(o.ang<-8.){float f=clamp(1.-(o.life-o.age)/.15,0.,1.);z=z*(2.2+4.*f);P=o.p+vec3(0.,z*.5*(q.y+.5),0.)+r*q.x*z*1.6;a*=.7*(1.-f);vT=5;}else{vec3 m=o.v*.018;float w=max(z,l*uPx*1.1),n=length(m);vec3 s=normalize(cross(m+vec3(0.,1e-3,0.),d)+1e-5);P=o.p+(n>w*.6?m:normalize(m+vec3(0.,1e-4,0.))*w*.6)*(q.y*1.2)+s*q.x*w;a*=min(1.,z/w)*(1.-o.k*o.k*.5);}}
 else if(o.ty==4){float w=max(z,l*uPx*1.3);P=o.p+(r*q.x+u*q.y)*w;a*=min(1.,z*z/(w*w)*2.)*sin(o.k*3.1416)*smoothstep(.25,.7,l);}
 else{float g=o.seed*6.283+(o.seed-.5)*o.age*(o.ty==1?.7:1.1),c=cos(g),s=sin(g);z*=1.25;P=o.p+(r*q.x+u*q.y)*z;a*=(1.-o.k)*smoothstep(0.,.05,o.age+.012)*smoothstep(.10,.55+z*.55,l);vS=vec4(c,s,o.seed*7.3,o.seed*3.1+o.age*(o.ty==1?.05:.03));if(o.ty==2)a*=1.1;}
 if(a<.004)return;vA=airLight(o.p,vL);if(o.ty==4){if(dot(vL,vec3(1.))<.05)return;}vC=vec4(o.c,a);vS.w=o.ty<3?vS.w:o.k;vec3 s=uSun;vD=vec3(dot(s,r),dot(s,u),-dot(s,d));vec4 w=viewMatrix*vec4(P,1.);vZ=-w.z;vH=o.ty==3||o.ty==4?1.:clamp((P.y-topAt(o.p.xz))/(z*.22+.01),0.,1.);if(topAt(o.p.xz)>o.p.y+.5)vH=1.;gl_Position=projectionMatrix*w;if(o.ty<3){vL.x=max(vL.x,0.);vQ=q;}vS.z=o.ty<3?vS.z+floor(o.k*255.)*16.:vS.z;}`;
const PUFF_FS = `${SOFT}in vec2 vQ;in float vH;flat in vec4 vC,vS;flat in vec3 vA,vL;flat in vec3 vD;flat in int vT;
void main(){float a,r=length(vQ)*2.;vec3 c;
 if(vT==3){a=vC.a*smoothstep(1.,.35,abs(vQ.x)*2.)*smoothstep(1.,.5,abs(vQ.y)*2.);float g=pow(max(0.,1.-length(vQ-vec2(-.12,.2))*3.2),2.);c=vC.rgb*(vA*(.55+.9*(vQ.y+.5))+vL*(.035+.30*g));a*=.55+.45*g;}
 else if(vT==5){vec2 q=vec2(vQ.x*2.,vQ.y+.5);a=vC.a*smoothstep(.85,.2,length(vec2(q.x*.75,q.y-.05)))*(.35+.65*smoothstep(.05,.45,abs(q.x)))*smoothstep(1.,.5,q.y);c=vC.rgb*(vA+vL*.06);}
 else if(vT==4){a=vC.a*max(0.,1.-r);c=vC.rgb*vL*.16;}
 else{if(r>1.)discard;float k=floor(vS.z/16.)/255.,sd=mod(vS.z,16.);vec2 q=mat2(vS.x,-vS.y,vS.y,vS.x)*vQ;
  // the rim is eaten away by noise, the more the older it gets
  vec4 n=textureLod(uNoise,q*.21+vec2(sd,vS.w),1.);float m=n.r*.62+
#ifdef PHONE
  n.b*.38;
#else
  textureLod(uNoise,q*.57+vec2(vS.w*1.7,sd*1.3),0.).g*.38;
#endif
  float th=1.-r*r+(m-.5)*(1.3+.5*k)-.10-.22*k;a=vC.a*smoothstep(.02,vT==2?.9:.62,th);if(a<.003)discard;
  // shaded like a ball with lumps: bright towards the sun, sky from above, and a bright rim when the sun shines through from behind
  vec3 N=normalize(vec3(vQ*2.+(vec2(m,n.g)-.5)*.9,sqrt(max(0.,1.-r*r))+.12));float w=clamp(dot(N,vD)*.55+.45,0.,1.),den=clamp(th*1.6,0.,1.),thr=pow(clamp(-vD.z,0.,1.),4.)*(vT==2?2.4:1.1)*(1.-.75*den);
  c=vC.rgb*(vA*(.80+.30*N.y)*(1.-.18*den)+vL*(.16*w*w+.045+.12*thr));a*=vH*smoothstep(0.,1.,behind()*4.);}
 if(vT>2&&behind()<0.)discard;if(a<.002)discard;
#ifdef LDR
 o0=vec4(enc(c)*a,a);
#else
 o0=vec4(min(c,vec3(60.))*a,a);
#endif
 O1(vec4(0.));}`;
const GLOW_VS = `${NOISE}${LIVE}${TOP}uniform vec3 uCam,uSunC;uniform float uSpec;out vec2 vQ;out float vZ;flat out vec4 vC;flat out int vT;
void main(){${NONE}vQ=position.xy;vZ=0.;vC=vec4(0.);vT=0;Pt o;if(!get(o))return;vec3 d=o.p-uCam;float l=length(d);d/=max(l,1e-3);vec2 q=position.xy;vec3 P,c=o.c;float a=o.al,z=max(o.size,1e-3);vT=o.ty;
 if(o.ty==8||o.ty==9||o.ty==12){if(o.ty!=9&&l<.35)return;vec3 m=o.ty==9?o.v*(o.len/170.):o.v*.021;float w=max(z,l*uPx*(o.ty==8?1.25:1.1));float n=length(m);if(o.ty!=9&&n>l*.16){m*=l*.16/n;n=l*.16;}if(n<w*1.6)m=m/max(n,1e-4)*w*1.6+vec3(0.,n<1e-4?w*1.6:0.,0.);vec3 s=normalize(cross(m,d)+1e-5);P=o.p+m*(q.y+.5)+s*q.x*w;a*=min(1.,z*1.6/w);
  if(o.ty!=9){float h=clamp(1.-o.k*1.06,0.,1.);if(c.r>c.b*1.25)c*=mix(mix(vec3(.34,.035,.004),vec3(1.1,.42,.10),smoothstep(.05,.5,h)),vec3(1.5,1.35,1.45),smoothstep(.55,1.,h));a*=o.ty==8?1.35*smoothstep(0.,.25,h):(.35+.65*sin(o.age*19.+o.seed*40.)*.5+.3)*h;}c*=9.;}
 else if(o.ty==11){float g=abs(sin(o.age*(9.+14.*o.seed)+o.seed*50.));g*=g;g*=g;g*=g;float w=max(z,l*uPx*1.5);vec3 r=normalize(cross(d,vec3(0.,1.,0.))+vec3(1e-4,0.,0.)),u=cross(r,d);P=o.p+(r*q.x+u*q.y)*w*(1.+1.2*g);a*=min(1.,z*1.5/w)*(1.-o.k)*(.10+1.8*g);c*=1.2+uSunC*uSpec*(topAt(o.p.xz)>o.p.y+1.?.25:.8);}
 else{float g=o.seed*6.283,e=cos(g),s=sin(g);vec3 r=normalize(cross(d,vec3(0.,1.,0.))+vec3(1e-4,0.,0.)),u=cross(r,d);q=mat2(e,s,-s,e)*q;P=o.p+(r*q.x+u*q.y)*z*(o.ty==13?1.5:1.);a*=o.ty==13?(1.-o.k)*(1.-o.k)*1.2:1.-o.k;if(o.ty==13)c*=mix(vec3(1.),vec3(.8,.28,.12),o.k);c*=14.;vC.a=0.;}
 if(a<.004)return;vC=vec4(c*a,o.seed);vec4 w=viewMatrix*vec4(P,1.);vZ=-w.z;gl_Position=projectionMatrix*w;}`;
const GLOW_FS = `${SOFT}in vec2 vQ;flat in vec4 vC;flat in int vT;
void main(){float r=length(vQ)*2.,k;if(vT==8||vT==9||vT==12)k=smoothstep(1.,.0,abs(vQ.x)*2.)*(vT==9?1.:smoothstep(-.5,.2,vQ.y));else{k=pow(max(0.,1.-r),2.);if(vT==10||vT==13){float n=textureLod(uNoise,(vT==10?normalize(vQ+1e-4)*.09:vQ*.3)+vC.a*5.,0.).r;k=pow(max(0.,1.-r*(vT==10?1.35-.7*n:1.7-1.4*n)),2.);}}if(k<=.001)discard;float g=behind();if(g<0.)discard;if(vT>9&&vT!=12)k*=smoothstep(0.,.12,g);
 vec3 c=min(vC.rgb*k,vec3(120.));o0=vec4(enc(c),clamp(dot(c,vec3(.3))*.35,0.,1.));O1(vec4(0.));}`;
// a bit is a wedge of four faces. Flat it is a splinter of glass or a leaf with a fold, thick it is a crumb of stone
const BIT_VS = `Pt o;vK=vec4(0.);vC=vec3(0.);P=vec3(0.,-900.,0.);N=vec3(0.,1.,0.);if(get(o)){float e=o.seed,l=distance(o.p,uCam);int c=int(position.z);vec3 q=c==0?vec3(-.5,.12*sin(e*37.),1.):c==1?vec3(.5,.18*cos(e*51.),1.):c==2?vec3(.22*sin(e*77.),-.5+.2*cos(e*29.),-1.):vec3(.25*sin(e*17.),.5-.3*fract(e*13.),-1.);
 float w=o.size*min(1.,(o.life-o.age)*2.5);w=max(w,min(l*uPx*1.2,o.size*3.));vec3 ax=normalize(vec3(sin(e*91.),cos(e*63.),sin(e*29.+1.))+1e-3);float g=o.ang;
 q.z*=o.ty==16?.012:o.ty==17?.30:o.ty==18?.05:.02;if(o.ty==18)q.y*=.62;if(o.ty==19)q.x*=1.35;if(o.ang<-.5){g=-1.-o.ang;float s=sin(g),k=cos(g);q=vec3(q.x*k-q.y*s,q.z+.5*fract(e*7.)*.02,q.x*s+q.y*k);}else{float s=sin(g),k=cos(g);q=q*k+cross(ax,q)*s+ax*dot(ax,q)*(1.-k);}P=o.p+q*w;vC=o.c;vK=vec4(float(o.ty),e,o.k,1.);}`;
const BIT_FS = `in vec4 vK;in vec3 vC;void main(){vec3 g=normalize(cross(dFdx(vP),dFdy(vP))+1e-9),v=normalize(vP-uCam);if(dot(g,v)>0.)g=-g;int ty=int(vK.x+.5);Srf s=S0();s.p=vP;s.n=g;s.v=v;s.a=vC;s.r=.9;if(ty==16){s.a=vC*.45;s.r=.055;s.tr=.35;s.e=vC*(uAmbH*.10+uAmbZ*.05);}else if(ty==18){s.r=.6;s.tr=.6;}else if(ty==19)s.tr=.45;float i;vec3 c=lit(s,i);put(c,s.n,s.r,i);}`;
const uni = (v) => ({ value: v });
// makes a material whose corners may use the whole shared light library too. The library is cut down to what is used on its way to the card (core.js)
function own(name, vs, fs, u, blend) {
  const m = mk(name, { vs: '', fs: 'void main(){}', o: { glass: true, side: T.DoubleSide }, u }), base = m.build; if (blend) { m.blendSrc = m.blendDst = T.OneFactor; m.blendSrcAlpha = T.ZeroFactor; m.blendDstAlpha = T.OneMinusSrcAlphaFactor; }
  m.build = () => { base(); const f = m.fragmentShader, ph = f.startsWith('#define PHONE'), ld = f.includes('#define LDR\n'), H = `${ph ? '#define PHONE\n#define CAS 2\n' : '#define CAS 3\n'}${ld ? '#define LDR\n' : ''}${P8 ? '#define PACK\n' : ''}`, C = ph ? COMMON_P : COMMON, S = 'uniform float uNear,uFar;';
    m.vertexShader = H + (blend ? 'precision highp float;precision highp int;precision highp sampler2D;uniform sampler2D uRainH;uniform vec4 uRainA;' : C) + vs; m.fragmentShader = H + C + S + 'layout(location=0) out vec4 o0;\n' + fs; m.needsUpdate = true; };
  m.build(); return m;
}
let P8 = false; // true where the card can draw into no kind of float picture: then the state is packed into plain ones
export class Parts {
  constructor(scene) {
    this.scene = scene; this.t = 0; this.t0 = 0; this.seq = 1; this.cap = COUNT.low; this.rings = [0, 1, 2].map(() => ({ head: 0, tail: 0, sent: 0, cap: 0, at: 0, end: null })); this.drawn = this.steps = 0; this.lateAt = -9; this.n = 0; this.tmp = new Float32Array(TX * 4);
    const S = (this.S = { tS: uni(null), tA: uni(null), tB: uni(null), tA2: uni(null), tB2: uni(null), uNow: uni(0), uPx: uni(0.001), tD: uni(null), uSoft: uni(new T.Vector4()), uNear: uni(0.06), uFar: uni(3600) }), ring = () => ({ ...S, uRing: uni(new T.Vector4(0, 1, 0, 0)) });
    const quad = () => { const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = 0; return g; };
    const wedge = new T.InstancedBufferGeometry(); { const a = []; for (const c of [0, 1, 2, 3]) a.push(0, 0, c); wedge.setAttribute('position', new T.BufferAttribute(new Float32Array(a), 3)); wedge.setIndex([0, 1, 2, 1, 0, 3, 2, 3, 0, 3, 2, 1]); wedge.instanceCount = 0; }
    this.mats = [own('puff', PUFF_VS, PUFF_FS, ring()), own('glint', GLOW_VS, GLOW_FS, ring(), true), mk('bits', { vdecl: `out vec4 vK;out vec3 vC;${LIVE}`, vs: BIT_VS, fs: BIT_FS, o: { side: T.DoubleSide, shadow: false }, u: ring() })];
    { const m = this.mats[2], b = m.build; m.build = () => { b(); if (P8) m.vertexShader = '#define PACK\n' + m.vertexShader; }; }
    this.air = new T.Scene(); this.mesh = this.mats.map((m, i) => { const o = new T.Mesh(i < 2 ? quad() : wedge, m); o.frustumCulled = false; o.renderOrder = i < 2 ? 20 + i : 1; o.matrixAutoUpdate = false; o.name = 'parts'; scene.add(o); return o; });
    const g = quad(); this.go = new T.Mesh(g, null); this.go.frustumCulled = false; this.sc = new T.Scene(); this.sc.add(this.go); this.cam = new T.Camera(); this.step = uni(new T.Vector4()); this.blow = uni(new T.Vector4()); this.foot = uni(new T.Vector4()); this.kick = uni(new T.Vector4()); this.rows = uni(Array.from({ length: 6 }, () => new T.Vector2())); this.old = { tS: S.tS, tA: uni(null), tB: uni(null), tA2: uni(null), tB2: uni(null) };
    this.dep = { uVP: uni(new T.Matrix4()), uEye: uni(new T.Vector3()), uDep: uni(new T.Vector4()), tD: uni(null), tN: uni(null) }; this.uQ = uni(new T.Vector2());
    // where nobody draws the puffs after the main pass (phones), they stay a part of it. And should the frame forget to move them, it is done right before they are drawn
    this.mesh[2].onBeforeRender = (r) => { if (this.t > this.t0 && this.pipe && !this.pipe.warming) this.flow(this.pipe); };
  }
  // makes the pictures for a level. r: the renderer
  level(r, q, ldr) {
    this.free(); this.r = r; this.qn = q; this.cap = COUNT[q] || COUNT.low; const n = this.cap.reduce((a, b) => a + b), h = n / ROW, gl = r.getContext(); this.h = h; this.rich = q === 'high' || q === 'ultra';
    const make = (type, count) => new T.WebGLRenderTarget(ROW, h, { count, type, format: T.RGBAFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false, generateMipmaps: false }), was = r.getRenderTarget();
    const fits = (t) => { while (gl.getError()); r.setRenderTarget(t); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE && !gl.getError(); return ok; };
    let list = ldr || this.force8 ? [[T.UnsignedByteType, 4]] : [...(q === 'phone' ? [] : [[T.FloatType, 2]]), [T.HalfFloatType, 2], [T.UnsignedByteType, 4]]; for (const [y, c] of list) { const t = make(y, c); if (fits(t)) { this.dyn = [t, make(y, c)]; this.kind = y; break; } t.dispose(); }
    for (const t of this.dyn || []) { r.setRenderTarget(t); r.setClearColor(0, 0); r.clear(true, false, false); } r.setRenderTarget(was); this.uQ.value.set(this.kind === T.HalfFloatType ? 0.0009 : 0, this.kind === T.UnsignedByteType ? 0.00095 : 0);
    const p8 = this.kind === T.UnsignedByteType; if (p8 !== P8) { P8 = p8; for (const m of this.mats) m.build(); }
    this.data = new Float32Array(n * TX * 4); const t = (this.tex = new T.DataTexture(this.data, ROW * TX, h, T.RGBAFormat, T.FloatType)); t.minFilter = t.magFilter = T.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; r.initTexture(t); this.up = t.version; this.S.tS.value = t;
    let at = 0; this.rings.forEach((g, i) => { g.cap = this.cap[i]; g.at = at; at += g.cap; g.head = g.tail = g.sent = 0; g.end = new Float32Array(g.cap); this.mats[i].uniforms.uRing.value.set(0, g.cap, g.at, 0); this.mesh[i].geometry.instanceCount = 0; });
    this.mStep?.dispose(); this.mStep = new T.ShaderMaterial({ name: 'step', glslVersion: T.GLSL3, vertexShader: 'uniform vec2 uRows[6];void main(){vec2 r=uRows[gl_InstanceID];gl_Position=vec4(position.x*2.,mix(r.x,r.y,position.y+.5)*2.-1.,0.,1.);}', fragmentShader: (p8 ? '#define PACK\n' : '') + 'precision highp float;' + STEP_FS, depthTest: false, depthWrite: false, blending: T.NoBlending, uniforms: { ...this.old, ...this.dep, uRainH: U.uRainH, uRainA: U.uRainA, uStep: this.step, uBlow: this.blow, uFoot: this.foot, uKick: this.kick, uRows: this.rows, uQ: this.uQ } }); this.go.material = this.mStep; this.swap();
  }
  free() { this.dyn?.forEach((t) => t.dispose()); this.dyn = null; this.tex?.dispose(); this.tex = null; }
  // everything goes away: a new run, or the graphics card has forgotten its pictures
  clear() { if (!this.data) return; this.data.fill(0); this.tex.needsUpdate = true; for (const g of this.rings) g.head = g.tail = g.sent = 0; }
  swap() { const [a, b] = this.dyn, S = this.S, o = this.old, p = this.kind === T.UnsignedByteType; const put = (u, t) => { const x = t.textures; u.tA.value = x[0]; if (p) { u.tA2.value = x[1]; u.tB.value = x[2]; u.tB2.value = x[3]; } else { u.tB.value = x[1]; u.tA2.value = u.tB2.value = null; } }; put(S, a); put(o, a); this.next = b; this.dyn.reverse(); }
  // writes down a new one. ring: 0 puffs, 1 glows, 2 bits
  put(k, x, y, z, vx, vy, vz, life, s0, s1, drag, g, c, a, wind = 0, spin = 0, floor = -3, len = 0, r1 = Math.random(), ri = k >> 3) {
    if (!this.data || !(life > 0) || !(x - x === 0)) return; const R = this.rings[ri]; if (R.head - R.tail >= R.cap) R.tail++; const i = R.head++ % R.cap, D = this.data; let o = (R.at + i) * TX * 4; R.end[i] = this.t + life; this.n++;
    D[o++] = x; D[o++] = y; D[o++] = z; D[o++] = this.t; D[o++] = vx; D[o++] = vy; D[o++] = vz; D[o++] = life; D[o++] = s0; D[o++] = s1; D[o++] = drag; D[o++] = g; const q = (v) => Math.max(0, Math.min(255, Math.floor(v * 127.5))) || 0; D[o++] = k + Math.min(0.998, Math.max(0.001, r1)); D[o++] = q(c[0]) + q(c[1]) * 256 + q(c[2]) * 65536; D[o++] = a; D[o++] = len; D[o++] = floor; D[o++] = this.seq; D[o++] = wind; D[o] = spin;
  }
  get live() { let n = 0; for (const r of this.rings) n += r.head - r.tail; return n; }
  // new ones go over to the card, row by row
  send() {
    const r = this.r, gl = r.getContext(); let on = false; for (const R of this.rings) { if (R.head === R.sent) continue; let a = Math.max(R.sent, R.head - R.cap); R.sent = R.head; if (this.tex.version !== this.up) continue; if (!on) { on = true; r.state.activeTexture(gl.TEXTURE0); r.state.bindTexture(gl.TEXTURE_2D, r.properties.get(this.tex).__webglTexture); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); }
      while (a < R.head) { const i = a % R.cap, m = Math.min(R.head - a, R.cap - i), r0 = Math.floor((R.at + i) / ROW), r1 = Math.floor((R.at + i + m - 1) / ROW) + 1, W = ROW * TX * 4; gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, r0, ROW * TX, r1 - r0, gl.RGBA, gl.FLOAT, this.data.subarray(r0 * W, r1 * W)); a += m; } }
    if (this.tex.version !== this.up) { r.initTexture(this.tex); this.up = this.tex.version; }
  }
  // one step of everything that is alive. Called once a frame before the picture is drawn
  flow(pipe) {
    const dt = this.t - this.t0; if (!this.dyn || dt <= 0) return; this.pipe = pipe; let n = 0; const Q = this.rows.value, H = this.h; this.S.uNow.value = this.t;
    this.rings.forEach((R, i) => { while (R.tail < R.head && R.end[R.tail % R.cap] <= this.t) R.tail++; const m = R.head - R.tail, u = this.mats[i].uniforms.uRing.value; this.mesh[i].geometry.instanceCount = m; u.x = R.tail % R.cap; if (!m) return; const a = R.at + (R.tail % R.cap), e = a + m, top = R.at + R.cap, row = (x, y) => Q[n++].set(Math.floor(x / ROW) / H, Math.ceil(y / ROW) / H); if (e <= top) row(a, e); else { row(a, top); row(R.at, R.at + e - top); } });
    if (n) {
      this.send(); const r = this.r, was = r.getRenderTarget(), face = r.getActiveCubeFace(), D = this.dep, C = pipe?.C, z = D.uDep.value; this.step.value.set(this.t, dt, this.seq, 0); z.w = this.rich && C?.tN.value && !pipe.reset && !pipe.cut && !pipe.warming && was === null ? 1 : 0;
      if (z.w) { z.x = C.uNear.value; z.y = C.uFar.value; D.tD.value = C.tD.value; D.tN.value = C.tN.value; D.uVP.value.multiplyMatrices(C.uP.value, C.uV.value); D.uEye.value.setFromMatrixPosition(C.uIV.value); } else D.tD.value = D.tN.value = null;
      this.go.geometry.instanceCount = n; r.setRenderTarget(this.next); r.render(this.sc, this.cam); r.setRenderTarget(was, face); this.swap(); this.steps++; D.tD.value = D.tN.value = null;
    }
    this.t0 = this.t; this.seq = (this.seq % 60000) + 1; if (pipe) { const p = pipe.cam; this.S.uPx.value = (2 * Math.tan((p.fov * Math.PI) / 360)) / Math.max(1, pipe.H || 1); this.S.uNear.value = p.near; this.S.uFar.value = p.far; const late = !pipe.phone && pipe.frame - this.lateAt < 3; for (let i = 0; i < 2; i++) { const m = this.mesh[i], to = late ? this.air : this.scene; if (m.parent !== to) to.add(m); } }
  }
  // puffs and glows on top of the finished light of the scene, so they can look at its depth and fade softly where they meet a wall. pipe.comp is the picture they go into
  late(pipe) { this.lateAt = pipe.frame; if (this.mesh[0].parent !== this.air || !(this.mesh[0].geometry.instanceCount + this.mesh[1].geometry.instanceCount)) return; const S = this.S, r = pipe.r; S.tD.value = pipe.C.tD.value; S.uSoft.value.set(1, 1 / pipe.W, 1 / pipe.H, 0); r.setRenderTarget(pipe.comp); r.render(this.air, pipe.cam); S.tD.value = null; S.uSoft.value.x = 0; }
}
void all;
