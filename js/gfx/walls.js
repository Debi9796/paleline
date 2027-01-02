import * as T from '../lib/three.module.min.js';
// Building skins, window panes, and the wall patterns 1 (panel) and 14 (inner wall) of the world material (things.js)
import { mk, MODEL } from './core.js';
import { DETAIL, SURF } from './surf.js';
// RND: how far the rounded edge of a panel leans, t metres from the edge, b metres wide. It never gets thinner than a pixel, only weaker
const RND = `
#define RND(t,b) ((t)<0.?0.:(1.-smoothstep(0.,max(b,px*.9),t))*(b)/max(b,px*.9))
#ifdef PHONE
#define MAPG(l,q,x,y) surfNearG(l,q,x,y,SURF_M[l])
#else
#define MAPG(l,q,x,y) surfAtG(l,q,x,y,SURF_M[l])
#endif
`;
export const WALLS = `${RND} if(k==1){vec2 g=vec2(2.4,1.2),c=q/g,f=(fract(c)-.5)*g,d=g*.5-abs(f);vec2 id=floor(c);float near=1.-far,e=1.-smoothstep(.007,.007+px*1.2,min(d.x,d.y));Map m=MAPG(S_PANEL,q,qx,qy);s.a*=mix(1.,.955+.07*h21(id),near)*(1.-.62*e*near)*(.955+.08*N1.r)*(1.+m.h*.08);float st=nq(q,vec2(.35,.02),qx,qy).g;s.a*=.94+.09*st;s.r=clamp(s.r-.06+m.r*.9+(.5-st)*.16,.07,1.);n=bumped(n,m.n+(sign(f)*vec2(RND(d.x-.007,.014),RND(d.y-.007,.014))*.8+(vec2(h21(id),h21(id+7.))-.5)*.016+f/g*.014)*near,an);}`;
export const WALL_IN = ` else if(k==14){float x=(fract(q.x/1.2)-.5)*1.2,dx=.6-abs(x),near=1.-far;Map m=MAPG(S_PLASTER,q,qx,qy);s.a*=(1.-.4*(1.-smoothstep(.003,.003+px*1.2,dx))*near)*(.955+.075*N1.g)*(1.+m.h*.10);s.r=clamp(s.r+m.r*.8,.05,1.);n=bumped(n,m.n*.7+vec2(sign(x)*RND(dx-.003,.010)*.6*near,0.),an);}`;
// ---- building skin: one quad per storey and side, with recessed windows and rooms behind them worked out per pixel
const FAC_COMMON = `const vec4 OP[6]=vec4[6](vec4(.22,3.62,.06,.10),vec4(.95,3.25,0.,.28),vec4(.7,3.2,.75,.34),vec4(.3,3.55,.18,.24),vec4(.22,3.62,.14,.18),vec4(1.2,2.9,.5,.4));
bool isG(int st,int b,int f){return st==3?((b+f)%2!=0):st==5?((b+f*2)%4==1):st==2?((b+(f>>1))%5<3):((b+(f>>2)*2)%4!=3);}
`;
const FAC_V = `vec2 q=position.xy;int sd=int(iA.w+.5);vec3 t=(sd==0||sd==2)?vec3(1.,0.,0.):vec3(0.,0.,1.);N=sd==0?vec3(0.,0.,-1.):sd==1?vec3(1.,0.,0.):sd==2?vec3(0.,0.,1.):vec3(-1.,0.,0.);P=iA.xyz+t*q.x*iB.x+vec3(0.,q.y*iB.y,0.);vUV=q*iB.xy;vB=iB;vCc=iC;vD=iD;vTg=t;`;
// What a building is clad in: 0 cast concrete, 1 composite panels, 2 plaster, 3 painted metal, 4 brushed metal (only the darker towers, so the white city stays white)
const CLAD = `${RND}bool oldTown(){return abs(vP.x)>395.;}
int cladOf(int st){if(oldTown())return 2;float h=fract(vCc.w*13.7);return st==0||st==4?(vCc.r<.40?4:3):st==2?(h<.6?2:1):st==1?0:(h<.5?0:1);}
// some storeys have a band of etched film on the lower part of the panes. The same sum is done in interior.js for real panes (glass() below reads it from the pane)
bool frosty(int st,float fl){return st!=5&&st!=1&&fract(vCc.w*37.+fl*.37)>.70;}
float film(vec2 e,float px){float m=smoothstep(1.42,1.02,e.y);if(m<=0.||m>=1.)return m;return mix(smoothstep(.0,.12,m*1.18-length(fract(e/.028)-.5)*1.42),m,smoothstep(.004,.011,px));}
`;
// The wall itself. In: x y place in the bay, wq place on the face in metres, wx wy its slopes, N1 noise, st2 long vertical noise, g is there a window in this bay
const SKINW = `int cl=cladOf(st);float near=1.-far,hp=h21(vec2(bay,fl)+vCc.w*40.),gw=cl==0?.011:cl==2?.007:cl==1?.008:.006,bv=cl==0?.030:cl==2?.034:cl==1?.013:.012;vec2 cx=vec2(x-bw*.5,y-H*.5),hs=g||cl==2?vec2(bw,H)*.5:vec2(bw,H)*.25,c0=cx,dj=hs-abs(c0),sj=sign(c0);if(!g&&cl!=2){c0=(fract(vec2(x/bw,y/H)*2.)-.5)*hs*2.;dj=hs-abs(c0);sj=sign(c0);}if(cl==2)dj.x=9.;
 vec2 pn=g||cl==2?vec2(bay*2.,fl*2.):vec2(floor(vUV.x/bw*2.),fl*2.+floor(y/H*2.));float hq=h21(pn+vCc.w*91.);
 float sm=1.-smoothstep(gw,gw+px*1.2,min(dj.x,dj.y));vec2 lean=sj*vec2(RND(dj.x-gw,bv),RND(dj.y-gw,bv));
 if(g){vec2 inx=step(lo,vec2(x,y))*step(vec2(x,y),hi);lean+=vec2(inx.y*(RND(lo.x-x,bv)-RND(x-hi.x,bv)),inx.x*(RND(lo.y-y,bv)-RND(y-hi.y,bv)));}
 int l=cl==0?S_CONCRETE:cl==1?S_PANEL:cl==2?S_PLASTER:cl==3?S_METALP:S_METALB;s.r=cl==0?.68:cl==1?mix(.16,.40,far):cl==2?.78:mix(.30,.42,far);
 s.a=vCc.rgb*(1.+(cl==0?.17:cl==2?.04:.10)*(hq-.5)*(1.-.6*far));if(cl==4){s.m=1.;s.a=mix(vCc.rgb,vec3(.86,.89,.92),.62);}
 vec2 tl=vec2(0.);if(cl==1||cl>2)tl=((vec2(hq,h21(pn+vCc.w*17.+3.))-.5)*(cl==1?.042:.024)+c0/hs*.012+(N1.gb-.5)*.050)*near;
 float hole=0.;if(cl==0&&px<.03){vec2 hc=vec2(bw*.25,1.),hl=(fract(vec2(x,y)/hc)-.5)*hc,ho=vec2(x,y)-hl;if(!g||ho.x<lo.x-.09||ho.x>hi.x+.09||ho.y<lo.y-.09||ho.y>hi.y+.09){float r=max(length(hl),1e-4),k=smoothstep(.03,.012,px);hole=(1.-smoothstep(.019,.019+px*1.2,r))*k;lean-=hl/r*RND(r-.019,.016)*k*(1.-hole);lean+=hl/r*hole*smoothstep(0.,.019,r)*.8;}
  float by=vP.y/.6,bf=fract(by);s.a*=(.955+.09*h21(vec2(floor(by),pn.x+vCc.w*11.)))*(1.-.16*(1.-smoothstep(.004,.004+px*1.3,min(bf,1.-bf)*.6))*smoothstep(.03,.008,px));}
 // rain runs down from the ends of the sills and carries a little dust with it
 float dn=g&&y<lo.y?lo.y-y:!g||y>hi.y?(isG(st,int(bay+.5),int(fl+1.5))?H-y+o.x:9.):9.;float run=RUN;
 if(dn<2.4&&x>lo.x-.12&&x<bw-lo.x+.12){float en=exp(-abs(x-lo.x-.03)*7.)+exp(-abs(bw-lo.x-.03-x)*7.);s.a*=1.-(cl==0?.17:.11)*smoothstep(.42,.72,run+en*.22)*exp(-dn*mix(2.2,.7,run))*smoothstep(0.,.02,dn)*(1.-.5*far);}
 s.a*=(cl==1?.945+.10*st2:.905+.17*st2)*(cl==0?.85+.28*N1.r:.955+.09*N1.r)*(1.-.07*smoothstep(.7,0.,vP.y));s.r=clamp(s.r+(.5-st2)*.18+(N1.g-.5)*.10,.12,.95);
 // the walled city and the flats of Dharavi: pastel paint that comes off in sheets, black mould under every ledge, rust below some windows, moss where the lane stays wet
 if(oldTown()){vec4 W1=textureGrad(uNoise,wq*.27,wx*.27,wy*.27),W2=textureGrad(uNoise,wq*1.9,wx*1.9,wy*1.9);float low=exp(-max(vP.y-.15,0.)*.55),hb=h21(vec2(bay,fl)+vCc.w*23.),pf=W1.r*.55+N1.g*.35+W2.g*.16+low*.10+(hb-.5)*.07,pe=smoothstep(.545,.565+px*.3,pf),lip=(smoothstep(.525,.545,pf)-pe)*near;
  vec3 raw=mix(vec3(.25,.235,.21),vec3(.36,.345,.32),W2.r)*(.78+.45*W1.b);s.a=mix(s.a*(.64+.42*N1.b)*(.90+.2*W2.b),raw,pe);s.a*=1.+.35*lip;lean+=(W1.gb-.5)*.10*near+vec2(.0,-.28)*lip;sm*=.25;
  // where the plaster itself is gone the bricks show, no two fired alike, their joints washed out; hair cracks run from there; and here and there somebody has closed a hole with a square of bare cement
  float bk=smoothstep(.625,.645+px*.3,pf+(W2.b-.5)*.05);vec2 bq=wq/vec2(.235,.078);float br=floor(bq.y);bq.x+=.5*mod(br,2.);vec2 bf=abs(fract(bq)-.5)*vec2(.235,.078),bd=vec2(.1175,.039)-bf;float jt=(1.-smoothstep(.004,.009+px,min(bd.x,bd.y)))*near,bh=h21(vec2(floor(bq.x),br)+7.);
  vec3 bc=mix(mix(vec3(.235,.105,.068),vec3(.33,.175,.115),bh),vec3(.15,.080,.062),step(.86,bh))*(.72+.5*W2.r);bc=mix(bc,vec3(.30,.28,.245)*(.7+.4*W1.b),jt);s.a=mix(s.a,bc*(1.-.45*smoothstep(.645,.60,pf)),bk);lean+=sign(fract(bq)-.5)*vec2(1.-smoothstep(.0,.014,bd.x-.005),1.-smoothstep(.0,.014,bd.y-.005))*.30*bk*near;
  float ck=abs(W1.g-.5+(W2.g-.5)*.10);s.a*=1.-.55*(1.-smoothstep(.0,.0035+px*.12,ck))*smoothstep(.40,.56,pf)*(1.-bk)*near;
  vec2 cp=abs(vec2(x-bw*(.18+.6*hb),y-H*.2*(1.+hb)))-vec2(.34+.3*hb,.22+.2*h21(vec2(fl,bay)+5.))+(W2.rg-.5)*.10;float cw=step(.70,h21(vec2(bay,fl)+vCc.w*57.))*(1.-smoothstep(.0,.02+px,max(cp.x,cp.y)));s.a=mix(s.a,vec3(.33,.325,.31)*(.74+.4*W2.b),cw*.88);
  float ms=textureGrad(uNoise,wq*vec2(.8,.045),wx*vec2(.8,.045),wy*vec2(.8,.045)).g,mo=smoothstep(.50,.78,ms+.16*(1.-smoothstep(0.,1.6,dn))+.10*low);s.a=mix(s.a,vec3(.028,.032,.026),mo*.72);
  float rx=abs(x-bw*(.25+.5*h21(vec2(fl,bay)+3.))),ru=step(.52,hb)*exp(-rx*rx*26.)*smoothstep(.35,.75,ms*.5+W1.g*.6)*smoothstep(4.,0.,dn);s.a=mix(s.a,vec3(.24,.085,.030),ru*.85);
  float gm=smoothstep(.55,.80,low*.62+N1.r*.5);s.a=mix(s.a,mix(vec3(.045,.070,.022),vec3(.09,.11,.05),W2.g),gm*.8);s.r=clamp(mix(.86,.52,mo*.6+gm*.3)+(W2.r-.5)*.2,.25,.97);}`;
// after the map is read: put it all together
const SKINE = `s.a*=(1.-.66*sm*near)*(1.-.72*hole);if(s.m>.5&&max(sm*near,hole)>.5)s.m=0.;s.n=normalize(N+vTg*(lean.x*.85+tl.x)+vec3(0.,lean.y*.85+tl.y,0.));
 // a folded metal sill under each window
 if(g&&!dr&&o.x>.25&&px<.03&&y>lo.y-.042&&y<lo.y&&x>lo.x-.02&&x<hi.x+.02){float t=(lo.y-y)/.042;s.a=vec3(.80,.83,.86);s.m=1.;s.r=.30;s.n=normalize(N+vec3(0.,1.6*(1.-t)*(1.-t)-.25*smoothstep(.75,1.,t),0.));}`;
// Inside of the recess around a window: rounded where it meets the face, and really in the shade of its own depth
const REVEAL = `s.n=normalize(rn+N*.15+N*1.2*RND(dep*rd,.03));s.a=vCc.rgb*.90;s.r=.5;s.ao=1.-.45*dep;if(vt.y<0.&&dv.y<dv.x&&!dr){s.m=1.;s.r=.32;s.a=vec3(.80,.83,.86);}{vec3 hp=vec3(vec2(x,y)+vt.xy*min(dv.x,dv.y),dep*rd);vec2 b=hp.xy+Lt.xy/max(Lt.z,.02)*hp.z;vec2 k=smoothstep(vec2(-.012),vec2(.004),b-lo)*smoothstep(vec2(-.012),vec2(.004),hi-b);float a=Lt.z>0.?k.x*k.y:0.;s.n=normalize(s.n-uSun*max(dot(s.n,uSun),0.)*(1.-a));}`;
const FACADE = { vdecl: 'in vec4 iA;in vec4 iB;in vec4 iC;in vec4 iD;out vec2 vUV;flat out vec4 vB;flat out vec4 vCc;flat out vec4 vD;flat out vec3 vTg;', vs: FAC_V, 
  dfs: `${FAC_COMMON}in vec2 vUV;flat in vec4 vB;flat in vec4 vD;void main(){if(vD.x>.5){int st=int(vB.w+.5);float bw=vB.x/vB.z,b=min(floor(vUV.x/bw),vB.z-1.),x=vUV.x-b*bw;vec4 o=OP[st];bool dr=vD.y<.5&&abs(b-vD.w)<.5;if((isG(st,int(b),int(vD.y+.5))||dr)&&x>o.z&&x<bw-o.z&&vUV.y>(dr?0.:o.x)&&vUV.y<o.y)discard;}o0=vec4(1.);}`,
  fs: `${DETAIL}${FAC_COMMON}in vec2 vUV;flat in vec4 vB;flat in vec4 vCc;flat in vec4 vD;flat in vec3 vTg;
${CLAD}float ln(float d,float w,float px){return 1.-smoothstep(w,w+px*1.2+.001,abs(d));}
vec3 inside(vec3 o,vec3 d,float bw,float bay,float fl,float lit,vec3 wp,int st,vec4 op,vec3 Lt,vec3 N){vec3 al;float snl;float rw=bw*2.;float ri=floor(bay*.5);float x=o.x+(bay-ri*2.)*bw;vec3 p=vec3(x,o.y,o.z);float h=h21(vec2(ri+vCc.w*91.,fl*7.+3.)),h2=h21(vec2(ri*3.+5.,fl+vCc.w*53.));float D=5.5+3.*h2;vec3 a=vec3(0.,0.,0.),b=vec3(rw,3.7,D);vec3 t=(mix(a,b,step(0.,d))-p)/(abs(d)+1e-4)*sign(d);float m=min(t.x,min(t.y,t.z));vec3 q=p+d*m;float on=(h<mix(.72,.42,uNight)*uPow.y?1.:.0)*step(.12,lit);vec3 lc=h2<.12?vec3(1.05,.75,.48):h2>.9?vec3(.6,.8,1.15):vec3(1.,1.02,1.05);float e=on*mix(1.05,.78,uNight);vec3 sq=vec3(0.);vec3 sky=(uAmbH*.6+uAmbZ*.35+uAmbB)*.42;vec3 c;
 float fall=exp(-q.z*.36);if(m==t.y){if(d.y>0.){vec2 g=abs(fract(vec2(q.x/rw*2.,q.z/3.2))-.5);float l=step(max(g.x-.34,g.y-.07),0.);al=vec3(.62);snl=0.;c=vec3(.62)*(e*.42+sky*fall)/1.6+lc*l*on*mix(3.6,2.6,uNight);}else{al=mix(vec3(.20,.22,.25),vec3(.36,.38,.40),step(.5,h2));snl=Lt.y;c=al*(lc*e*1.0+sky*fall*2.);}}
 else if(m==t.z){float acc=step(.72,h)*step(abs(q.x-rw*.5),rw*.32);al=mix(vec3(.66,.69,.72),h2>.5?vec3(.62,.34,.06):vec3(.16,.26,.36),acc);float dr=step(abs(q.x-rw*(.2+.6*h2)),.5)*step(q.y,2.3);al*=1.-.55*dr;snl=Lt.z;c=al*(lc*e*.75+sky*fall);}else{al=vec3(.60,.63,.66);snl=-Lt.x*sign(d.x);c=al*(lc*e*.72+sky*fall);}sq=q;
 for(int i=0;i<2*uOne;i++){float z=2.0+float(i)*2.1;float tz=(z-p.z)/max(d.z,1e-3);if(tz<m){vec3 r=p+d*tz;float u=r.x*.72+float(i)*1.7+h*9.;float id=floor(u),f=fract(u);float hh=h21(vec2(id,fl+ri*17.+vCc.w*31.));float top=hh<.55?.76:hh<.7?1.25:0.;bool mon=hh<.45&&abs(f-.5)<.26&&r.y>.86&&r.y<1.28;bool ch=hh>.25&&hh<.62&&abs(f-.5)<.2&&r.y<1.08;if(r.y<top||mon||ch){al=mon?vec3(.03):vec3(.30,.33,.36);snl=Lt.z;sq=r;c=al*(lc*e*.6+sky*exp(-z*.36));if(mon)c+=vec3(.12,.45,.6)*on*(.5+.7*hh);break;}}}
 // sun that comes in through the panes and lies on floor, walls and desks
 if(snl>.02&&Lt.z>.06){vec2 b=sq.xy+Lt.xy/Lt.z*sq.z;float ub=ri*2.*bw+b.x,bi=floor(ub/bw),xb=ub-bi*bw,sf=.012+sq.z*.012;if(ub>0.&&ub<vB.x&&isG(st,int(bi+.5),int(fl+.5))){float w=smoothstep(-sf,sf,xb-op.z-.03)*smoothstep(-sf,sf,bw-op.z-.03-xb)*smoothstep(-sf,sf,b.y-op.x-.03)*smoothstep(-sf,sf,op.y-.03-b.y);if(bw>3.&&st!=2)w*=smoothstep(.0,.02+sf,abs(xb-bw*.5));if(w>.01){vec3 wq=wp+vTg*(ub-(bay*bw+o.x))+vec3(0.,b.y-o.y,0.);c+=al*uSunC*(snl*w*.62/PI*shOne(wq,N));}}}
 return c;}
void main(){vec3 N=vN,V=normalize(vP-uCam);if(dot(V,N)>0.)discard;int st=int(vB.w+.5);float H=vB.y,nb=vB.z,bw=vB.x/nb;float bay=min(floor(vUV.x/bw),nb-1.),x=vUV.x-bay*bw,y=vUV.y;vec4 o=OP[st];float fl=vD.y;bool dr=fl<.5&&abs(bay-vD.w)<.5;if(dr)o.x=0.;bool g=isG(st,int(bay+.5),int(fl+.5))||dr;float px=length(fwidth(vUV));float far=smoothstep(.5,1.9,px);vec3 vt=vec3(dot(V,vTg),V.y,-dot(V,N));vec2 lo=vec2(o.z,o.x),hi=vec2(bw-o.z,o.y);
 Srf s=S0();s.p=vP;s.v=V;s.n=N;s.e=vec3(0.);s.ao=1.;s.tr=0.;s.m=0.;vec2 wq=vec2(dot(vP,vTg),vP.y);vec4 N1=texture(uNoise,wq*.09),N2=texture(uNoise,wq*.61);vec2 wx=dFdx(wq),wy=dFdy(wq);
 bool rect=g&&x>lo.x&&x<hi.x&&y>lo.y&&y<hi.y;float pane=0.;vec3 extra=vec3(0.);float ind;
 if(rect){float rd=o.w;vec2 e=vec2(x,y)+vt.xy/max(vt.z,.02)*rd;if(e.x>lo.x&&e.x<hi.x&&e.y>lo.y&&e.y<hi.y){ if(vD.x>.5)discard; pane=1.;vec3 Lt=vec3(dot(uSun,vTg),uSun.y,dot(uSun,N));
   vec2 pid=vec2(bay+vCc.w*77.,fl);float fine=smoothstep(.05,.012,px);vec2 wv=(textureLod(uNoise,e*.05+h22(pid),0.).rg-.5)*.012+vec2(sin(e.x*3.1+pid.x*5.)*.0016,sin(e.y*19.+h21(pid)*40.)*.0018)*fine,tilt=(h22(pid)-.5)*.014+wv;vec3 n=normalize(N+vTg*tilt.x+vec3(0.,tilt.y,0.)),wd=vec3(0.);if(uWx.x>.01&&px<.03&&dryless(vP,N)>0.){wd=drops(vec2(dot(vP,vTg),vP.y))*smoothstep(.03,.008,px);n=normalize(n+(vTg*wd.x+vec3(0.,wd.y,0.))*.55);}
   float nv=clamp(dot(n,-V),.02,1.),P5=pow(1.-nv,5.),F=.085+.915*P5;vec3 R=reflect(V,n);R.y=abs(R.y)*.98+.004;vec3 env=textureLod(uCube,R,.4).rgb;
   // the second pane stands a hair out of true, so it mirrors the street a second time, a little beside the first
   if(px<.10){vec2 t2=(h22(pid+31.)-.5)*.030+wv.yx*1.3;vec3 r2=reflect(V,normalize(N+vTg*(tilt.x+t2.x)+vec3(0.,tilt.y+t2.y,0.)));r2.y=abs(r2.y)*.98+.004;env=mix(env,textureLod(uCube,r2,.4).rgb,.42*(1.-P5)*smoothstep(.10,.05,px));}
   float fz=!dr&&frosty(st,fl)&&e.y<1.5?film(e,px):0.;
   // seen through: bent by the waves of the pane, moved by its thickness, deeper in colour the longer the way through the glass
   vec3 bd=normalize(vt+vec3((wv*2.2+(h22(pid)-.5)*.010-wd.xy*.30),0.));if(fz>0.)bd=normalize(bd+vec3((h22(gl_FragCoord.xy+uFrame*3.7)-.5)*.55*fz,0.));float way=inversesqrt(1.-(1.-nv*nv)*.4325);
   vec3 in_=px<1.1?inside(vec3(e+vt.xy/max(vt.z,.2)*.012,rd),bd,bw,bay,fl,vD.z,vP,st,o,Lt,N):vec3(0.);vec3 av=(uAmbH+uAmbB)*.035+vec3(.95,1.,1.05)*step(h21(vec2(floor(bay*.5)+vCc.w*91.,fl*7.+3.)),mix(.72,.42,uNight)*uPow.y)*step(.12,vD.z)*mix(.36,.27,uNight);in_=mix(in_,av,smoothstep(.55,1.1,px));float bl=h21(pid+11.);if(bl>.80&&!dr){float yb=mix(lo.y+.4,hi.y,h21(pid+2.));if(e.y>yb){float sl=.75+.25*step(.25,fract(e.y*12.));in_=vec3(.58,.61,.64)*sl*((uAmbH+uAmbB)*.17+uSunC*.05*max(Lt.z,0.))+in_*.12;}}
   vec3 tint=pow(st==4||st==0?vec3(.64,.80,.875):vec3(.74,.84,.88),vec3(1.+(way-1.)*4.5));float sh=0.;if(Lt.z>0.){vec2 b=e+Lt.xy/Lt.z*rd;sh=step(lo.x,b.x)*step(b.x,hi.x)*step(lo.y,b.y)*step(b.y,hi.y);if(sh>0.)sh=shadowAt(vP,N,distance(vP,uCam),uPass<.5);}
   if(fz>0.){vec3 fc=in_*.55+av*.35+vec3(.80,.84,.86)*(skyLight(vP,N)*.13+uSunC*(sh*Lt.z*.055));in_=mix(in_,fc,fz);env=mix(env,textureLod(uCube,R,4.).rgb,fz);tint=mix(tint,vec3(.80,.90,.90),fz);}
   vec3 c=in_*tint*(1.-F)*.84*(1.-.35*wd.z)+env*(F*(1.-.45*fz)+.10*wd.z)*(st==0?1.25:1.1)+env*vec3(.035,.05,.06);
   if(sh>0.){vec3 h=normalize(uSun-V);c+=uSunC*sh*(F*(1.-fz)*min(ggx(.085,max(dot(n,h),0.),max(dot(n,uSun),.001),nv),90.)*max(dot(n,uSun),0.)*uSpec+tint*.010);}
   // the frame: a rounded bar, lit like everything else
   {vec2 d0=min(e-lo,hi-e);float xm=e.x-bw*.5;bool mid=bw>3.&&st!=2;float t=min(d0.x,d0.y),fr=1.-smoothstep(.035,.035+px*1.2,t);vec2 sd=d0.x<d0.y?vec2(sign(xm),0.):vec2(0.,sign(e.y-(lo.y+hi.y)*.5)),fl2=-sd*smoothstep(.018,.035,t)+sd*smoothstep(.010,.0,t)*0.;if(mid&&t>.03){float k=1.-smoothstep(.022,.022+px*1.2,abs(xm));if(k>fr){fr=k;fl2=vec2(clamp(xm/.022,-1.,1.)*.9,0.);}}
    if(fr>0.){vec3 fn=normalize(N+vTg*fl2.x+vec3(0.,fl2.y,0.));float fv=clamp(dot(fn,-V),.02,1.);vec3 fc=vec3(.075,.088,.105)*(skyLight(vP,N)+uSunC*sh*max(dot(fn,uSun),0.))/PI+(.04+.5*pow(1.-fv,5.))*textureLod(uCube,reflect(V,fn),uCubeL*.55).rgb;if(sh>0.)fc+=uSunC*sh*.04*min(ggx(.35,max(dot(fn,normalize(uSun-V)),0.),max(dot(fn,uSun),.01),fv),20.)*max(dot(fn,uSun),0.)*uSpec;c=mix(c,fc,fr*(1.-far)*.94);}}
   put(c,n,mix(.12,.42,fz),.35);return;}
  // side of the recess
  vec2 dv=vec2(vt.x>0.?hi.x-x:lo.x-x,vt.y>0.?hi.y-y:lo.y-y)/(sign(vt.xy)*max(abs(vt.xy),1e-4));vec3 rn=dv.x<dv.y?-vTg*sign(vt.x):vec3(0.,-sign(vt.y),0.);float dep=min(dv.x,dv.y)*vt.z/rd;vec3 Lt=vec3(dot(uSun,vTg),uSun.y,dot(uSun,N));${REVEAL}}
 else{ // the wall. Both end in one call of lit() at the bottom, so all of the shared light stands in this shader once
 float st2=textureGrad(uNoise,wq*vec2(.42,.018),wx*vec2(.42,.018),wy*vec2(.42,.018)).g;
#define RUN textureGrad(uNoise,vec2(wq.x*1.1,.3+fl*.13),vec2(wx.x*1.1,0.),vec2(wy.x*1.1,0.)).r
 ${SKINW}
 {Map m=surfAtG(l,wq+vec2(h21(pn+vCc.w*9.)*5.,floor(hq*4.)*.6),wx,wy,SURF_M[l]);s.a*=1.+m.h*(cl==0?.42:cl==2?.24:.08);s.r=clamp(s.r+m.r*(cl==0?.8:1.),.08,.96);tl+=m.n*(cl==0?1.7:cl==2?1.5:1.1);}
 ${SKINE}
#ifdef ULTRA
 if(s.m<.5){vec2 gr=grain(s,wq,wx,wy,cl==0?.45:.22);s.n=normalize(s.n+vTg*gr.x+vec3(0.,gr.y,0.));}
#endif
 }
 vec3 c=lit(s,ind);put(c,s.n,s.r,ind);}` };
// Phones: plain windows never throw pixels away, so the graphics card can skip hidden walls. Storeys with a real floor behind them are drawn by a second mesh that does.
// One row of furniture instead of two, and flat window colour from about fifty metres
const FAC_P = (open) => `${SURF}${FAC_COMMON}in vec2 vUV;flat in vec4 vB;flat in vec4 vCc;flat in vec4 vD;flat in vec3 vTg;
${CLAD}float ln(float d,float w,float px){return 1.-smoothstep(w,w+px*1.2+.001,abs(d));}
vec4 streak(vec2 p,float px,float k){return textureLod(uNoise,p,log2(px*k*256.+1.));}
vec3 inside(vec3 o,vec3 d,float bw,float bay,float fl,float on,float h,float h2,int st,vec4 op,vec3 Lt,float sh){vec3 al;float snl;float rw=bw*2.,ri=floor(bay*.5);vec3 p=vec3(o.x+(bay-ri*2.)*bw,o.yz),b=vec3(rw,3.7,5.5+3.*h2);vec3 t=(b*step(0.,d)-p)/(abs(d)+1e-4)*sign(d);float m=min(t.x,min(t.y,t.z));vec3 q=p+d*m;vec3 lc=h2<.12?vec3(1.05,.75,.48):h2>.9?vec3(.6,.8,1.15):vec3(1.,1.02,1.05);float e=on*mix(1.05,.78,uNight);vec3 sky=(uAmbH*.6+uAmbZ*.35+uAmbB)*.42*exp(-q.z*.36),c;
 if(m==t.y){al=mix(vec3(.20,.22,.25),vec3(.36,.38,.40),step(.5,h2));snl=Lt.y*step(d.y,0.);if(d.y>0.){vec2 g=abs(fract(vec2(q.x/rw*2.,q.z/3.2))-.5);c=vec3(.39)*(e*.42+sky)+lc*step(max(g.x-.34,g.y-.07),0.)*on*mix(3.6,2.6,uNight);}else c=al*(lc*e+sky*2.);}
 else if(m==t.z){snl=Lt.z;al=mix(vec3(.66,.69,.72),h2>.5?vec3(.62,.34,.06):vec3(.16,.26,.36),step(.72,h)*step(abs(q.x-rw*.5),rw*.32));al*=1.-.55*step(abs(q.x-rw*(.2+.6*h2)),.5)*step(q.y,2.3);c=al*(lc*e*.75+sky);}else{al=vec3(.60,.63,.66);snl=-Lt.x*sign(d.x);c=al*(lc*e*.72+sky);}
 if(sh>0.&&snl>.02&&Lt.z>.06){vec2 b=q.xy+Lt.xy/Lt.z*q.z;float ub=ri*2.*bw+b.x,bi=floor(ub/bw),xb=ub-bi*bw;if(ub>0.&&ub<vB.x&&isG(st,int(bi+.5),int(fl+.5))&&xb>op.z&&xb<bw-op.z&&b.y>op.x&&b.y<op.y)c+=al*uSunC*(snl*sh*.2);}
 float tz=(2.6-p.z)/max(d.z,1e-3);if(tz<m){vec3 r=p+d*tz;float u=r.x*.72+h*9.,f=fract(u),hh=h21(vec2(floor(u),fl+ri*17.+vCc.w*31.));bool mon=hh<.45&&abs(f-.5)<.26&&r.y>.86&&r.y<1.28;if(r.y<(hh<.55?.76:hh<.7?1.25:0.)||mon||(hh>.25&&hh<.62&&abs(f-.5)<.2&&r.y<1.08))c=(mon?vec3(.03):vec3(.30,.33,.36))*(lc*e*.6+(uAmbH+uAmbB)*.16)+(mon?vec3(.12,.45,.6)*on*(.5+.7*hh):vec3(0.));}
 return c;}
void main(){vec3 N=vN,V=normalize(vP-uCam);int st=int(vB.w+.5);float H=vB.y,nb=vB.z,bw=vB.x/nb;float bay=min(floor(vUV.x/bw),nb-1.),x=vUV.x-bay*bw,y=vUV.y;vec4 o=OP[st];float fl=vD.y;bool dr=fl<.5&&abs(bay-vD.w)<.5;if(dr)o.x=0.;bool g=isG(st,int(bay+.5),int(fl+.5))||dr;float px=length(fwidth(vUV)),far=smoothstep(.5,1.9,px);vec3 vt=vec3(dot(V,vTg),V.y,-dot(V,N));vec2 lo=vec2(o.z,o.x),hi=vec2(bw-o.z,o.y);float ind;Srf s=S0();s.p=vP;s.v=V;s.e=vec3(0.);s.ao=1.;s.tr=0.;s.m=0.;
 if(g&&x>lo.x&&x<hi.x&&y>lo.y&&y<hi.y){float rd=o.w;vec2 e=vec2(x,y)+vt.xy/max(vt.z,.02)*rd;vec3 Lt=vec3(dot(uSun,vTg),uSun.y,dot(uSun,N));if(e.x>lo.x&&e.x<hi.x&&e.y>lo.y&&e.y<hi.y){${open ? 'discard;' : `
   vec2 pid=vec2(bay+vCc.w*77.,fl),tilt=(h22(pid)-.5)*.018;vec3 n=normalize(N+vTg*tilt.x+vec3(0.,tilt.y,0.)),wd=vec3(0.);if(uWx.x>.01&&px<.03&&dryless(vP,N)>0.){wd=drops(vec2(dot(vP,vTg),vP.y))*smoothstep(.03,.008,px);n=normalize(n+(vTg*wd.x+vec3(0.,wd.y,0.))*.55);}float nv=clamp(dot(n,-V),.02,1.);float F=.085+.915*pow(1.-nv,5.),fz=!dr&&frosty(st,fl)&&e.y<1.5?film(e,px):0.;vec3 R=reflect(V,n);R.y=abs(R.y)*.98+.004;vec3 env=ENV(R,.4+3.6*fz);float sh=0.;if(Lt.z>0.){vec2 b=e+Lt.xy/Lt.z*rd;if(b.x>lo.x&&b.x<hi.x&&b.y>lo.y&&b.y<hi.y)sh=shadowAt(vP,N,distance(vP,uCam),false);}
   float ri=floor(bay*.5),h=h21(vec2(ri+vCc.w*91.,fl*7.+3.)),on=step(h,mix(.72,.42,uNight)*uPow.y)*step(.12,vD.z);vec3 in_=(uAmbH+uAmbB)*.035+vec3(.95,1.,1.05)*on*mix(.36,.27,uNight);
   float nr=1.-smoothstep(.34,.58,px);if(nr>0.&&fz<.99)in_=mix(in_,inside(vec3(e,rd),normalize(vt+vec3(sin(e.yx*vec2(5.,3.)+pid.x*7.)*.012,0.)),bw,bay,fl,on,h,h21(vec2(ri*3.+5.,fl+vCc.w*53.)),st,o,Lt,sh),nr*(1.-fz));in_+=fz*vec3(.80,.84,.86)*((uAmbH+uAmbB)*.10+uSunC*(sh*Lt.z*.05));
   float bl=h21(pid+11.);if(bl>.80&&!dr&&e.y>mix(lo.y+.4,hi.y,h21(pid+2.)))in_=vec3(.58,.61,.64)*(.75+.25*step(.25,fract(e.y*12.)))*((uAmbH+uAmbB)*.17+uSunC*.05*max(Lt.z,0.))+in_*.12;
   vec3 tint=mix(st==4||st==0?vec3(.62,.78,.86):vec3(.72,.82,.87),st==4||st==0?vec3(.40,.62,.74):vec3(.53,.68,.76),(1.-nv)*(1.-nv));vec3 c=in_*tint*(1.-F)*.84*(1.-wd.z*(.22+.30*wd.y))+env*(F+wd.z*(.10-.10*wd.y))*(st==0?1.25:1.1)+env*vec3(.035,.05,.06);
   if(sh>0.){vec3 q=normalize(uSun-V);float ns=max(dot(n,uSun),0.);c+=uSunC*sh*(F*(1.-fz)*min(ggx(.085,max(dot(n,q),0.),max(ns,.001),nv),90.)*ns*uSpec+tint*.010);}
   float fr=max(max(ln(e.x-lo.x,.035,px),ln(e.x-hi.x,.035,px)),max(ln(e.y-lo.y,.035,px),ln(e.y-hi.y,.035,px)));if(bw>3.&&st!=2)fr=max(fr,ln(e.x-bw*.5,.022,px));c=mix(c,vec3(.016,.018,.022)*(uAmbH+uAmbB),fr*(1.-far)*.9);
   put(c,n,.12,.35);return;`}}
  ${open ? '' : ' '}vec2 dv=vec2(vt.x>0.?hi.x-x:lo.x-x,vt.y>0.?hi.y-y:lo.y-y)/(sign(vt.xy)*max(abs(vt.xy),1e-4));vec3 rn=dv.x<dv.y?-vTg*sign(vt.x):vec3(0.,-sign(vt.y),0.);float dep=min(dv.x,dv.y)*vt.z/rd;${REVEAL}}
 else{vec2 wq=vec2(dot(vP,vTg),vP.y),wx=dFdx(wq),wy=dFdy(wq);vec4 N1=streak(wq*.09,px,.09);float st2=streak(wq*vec2(.42,.018),px,.2).g;
#define RUN (.5+1.2*(st2-.5))
 ${SKINW}
 if(px<.05){Map m=surfNearG(l,wq,wx,wy,SURF_M[l]);s.a*=1.+m.h*(cl==0?.42:cl==2?.24:.08);s.r=clamp(s.r+m.r*(cl==0?.8:1.),.08,.96);tl+=m.n*(cl==0||cl==2?1.5:1.);}
 ${SKINE}}
 {vec3 q=lit(s,ind);put(q,s.n,s.r,ind);}}`;
// walls that face away, and storeys that belong to the other mesh, are folded away before they reach the pixels
const FOLD = (keep) => `
#if defined(PHONE)&&!defined(DEPTH)
if(dot(P-uCam,N)>0.||iD.x${keep})P=vec3(0.,-9000.,0.);
#endif
`;
export const facade = mk('facade', { ...FACADE, vs: FAC_V + FOLD('>.5'), o: { side: T.DoubleSide }, pfs: FAC_P(false) });
export const facadeOpen = mk('facadeOpen', { ...FACADE, vs: FAC_V + FOLD('<.5'), o: { side: T.DoubleSide, shadow: false, only: 'phone' }, pfs: FAC_P(true) });
// ---- real window panes near the player, partitions, lift cabins
// rain on the outside of a pane: each drop shows a small upside-down piece of the street behind it
const RUNS = `vec3 wd=vec3(0.),wc=vec3(0.);if(uWx.x>.01&&min(roomAt(vP+n*.35),roomAt(vP-n*.35))<0){float dw=distance(vP,uCam);if(dw<16.&&dryless(vP,r2<0?n:-n)>0.){wd=drops(q)*smoothstep(16.,7.,dw);vec3 e=normalize(v+(abs(n.x)>.5?vec3(0.,wd.y,wd.x):vec3(wd.xy,0.))*1.1);wc=ENV(e,1.)*.62;}}`;
// GP: the parts both versions share. fz etched film, cut a raw edge of the pane, T what gets through (deeper at flat angles)
const GP = `in vec4 vC;
void main(){vec3 n=normalize(vN),v=normalize(vP-uCam);if(dot(n,v)>0.)n=-n;vec3 n0=n;vec2 q=abs(n.x)>.5?vP.zy:vP.xy;float px=length(fwidth(q)),kd=vC.a*255.+.5;bool cut=kd>200.&&kd<250.;float fy=fract(vP.y*.25)*4.,fz=kd>250.?1.:kd>41.&&kd<42.?smoothstep(1.42,1.02,fy):0.;if(fz>0.&&fz<1.)fz=mix(smoothstep(.0,.12,fz*1.18-length(fract(q/.028)-.5)*1.42),fz,smoothstep(.004,.011,px));
 vec4 z=texture(uNoise,q*.06);`;
const GEDGE = `if(cut){vec3 g=vec3(.20,.36,.31)*(r2>=0?roomLight(r2,vP,n)*.42:skyLight(vP,n)*.34)+vec3(.12,.26,.21)*uSunC*max(dot(n,uSun),0.)*.05+env*(.12+.7*pow(1.-nv,5.));o0=vec4(enc(g*.8),.66);O1(vec4(0.));return;}`;
// rain on a windscreen, and what the wipers leave of it. uv: metres from its middle and up from its lower edge. uWp: the wipers' phase (below 0: they stand still), length of a blade, where they turn, how fast the air pushes the water up. SWEEP: from and to, radians (drive.js moves the arms by the same numbers)
export const SWEEP = [0.10, 1.72], WIPE = 1.25;
export const rainPane = mk('rainPane', { vdecl: 'out vec2 vUv;', vs: `${MODEL}vUv=uv;`, o: { glass: true, side: T.DoubleSide, shadow: false }, u: { uWp: new T.Vector4(-1, 0.6, 0.4, 0) },
  fs: `in vec2 vUv;uniform vec4 uWp;
float since(vec2 q,float x){q.x=-(q.x-x);float r=length(q),a=atan(q.y,q.x);if(r>uWp.y||r<uWp.y*.16||a<${SWEEP[0]}||a>${SWEEP[1]})return 9.;float u=acos(clamp(1.-2.*(a-${SWEEP[0]})/${(SWEEP[1] - SWEEP[0]).toFixed(3)},-1.,1.))/6.2832;return min(fract(uWp.x-u),fract(uWp.x-1.+u))*${WIPE};}
void main(){vec3 n=normalize(vN),v=normalize(vP-uCam);if(dot(n,v)>0.)n=-n;float s=uWp.x<0.?9.:min(since(vUv,uWp.z),since(vUv,-uWp.z)),wet=clamp(s*.55,0.,1.)*clamp(uWx.y*1.6,0.,1.);if(wet<.02)discard;
 vec2 q=vUv*1.7;q.y+=uWp.w*uT*.35;vec3 d=drops(q),d2=drops(q*2.1+5.3)*.7;d=mix(d2,d,step(.1,d.z));float h=h21(floor(vUv*31.));d.z*=smoothstep(h*.7,h*.7+.3,wet);vec3 A=normalize(cross(vec3(0.,1.,0.),n)),B=cross(n,A);vec3 e=normalize(v+(A*d.x+B*d.y)*.9);vec3 c=ENV(e,1.)*(.18+1.25*smoothstep(-.35,.75,d.y));float film_=.05*wet;o0=vec4(enc(c*d.z+ENV(reflect(v,n),3.)*film_*.4),clamp(d.z*.78+film_,0.,.9));}` });
// a copy of the picture behind the glass would go here; nothing makes one, so the glass shows what is there
const back = { value: null }, backK = { value: new T.Vector4() };
export const glass = mk('glass', { vdecl: 'in vec4 aC;out vec4 vC;', vs: `${MODEL}vC=aC;`, o: { glass: true, side: T.DoubleSide }, u: { uBack: back, uBackK: backK },
  pfs: `${GP}n=normalize(n+vec3(z.r-.5,z.g-.5,z.b-.5)*.012);float nv=clamp(dot(n,-v),.02,1.),F=.07+.93*pow(1.-nv,5.);vec3 R=reflect(v,n);int r2=roomAt(vP+n*.35);vec3 env=r2>=0?roomLight(r2,vP,R)*.6:ENV(R,.4+3.6*fz);${GEDGE}${RUNS}vec3 c=env*F;if(r2<0&&dot(n,uSun)>0.){vec3 h=normalize(uSun-v);float ns=max(dot(n,uSun),0.);c+=uSunC*shadowAt(vP,n,distance(vP,uCam),false)*(F*(1.-fz)*min(ggx(.085,max(dot(n,h),0.),max(ns,.001),nv),90.)*ns*uSpec+fz*ns*.05);}float flat_=(1.-nv)*(1.-nv);vec3 am=r2>=0?roomLight(r2,vP,n)*.5:(uAmbH+uAmbB)*.35;c+=fz*vec3(.80,.86,.88)*am*.32+vC.rgb*am*(vC.a*.10+flat_*.03);o0=vec4(enc(c+wc*wd.z),clamp(F+vC.a*(1.-fz)*.35+flat_*.18+fz*.44+wd.z*.55,0.,.95));}`,
  fs: `uniform sampler2D uBack;uniform vec4 uBackK;${GP}
 // waves of the pane: slow ones, and the fine ripple that rollers leave in toughened glass. They bend what is mirrored and what is seen through
 vec4 z2=texture(uNoise,q*.31);float fine=smoothstep(.02,.005,px);vec2 w=(z.rg-.5)*.016+vec2(sin(q.x*3.1+z.b*9.)*.0014,sin(q.y*19.+z.b*5.)*.0016)*fine;vec3 dn=abs(n.x)>.5?vec3(0.,w.y,w.x):vec3(w,0.);n=normalize(n+dn);
 float nv=clamp(dot(n,-v),.02,1.),P5=pow(1.-nv,5.),F=.05+.95*P5;vec3 R=reflect(v,n);int r2=roomAt(vP+n0*.35);vec3 env=r2>=0?roomLight(r2,vP,R)*.6:textureLod(uCube,R,.4+3.6*fz).rgb;${GEDGE}
 // the pane behind stands a hair out of true: a second, fainter picture beside the first
 vec2 pk=floor(q/vec2(4.,4.));if(r2<0&&fz<1.&&px<.06){vec2 t2=(h22(pk+7.)-.5)*.030+w.yx;vec3 rr=reflect(v,normalize(n0+(abs(n0.x)>.5?vec3(0.,t2.y,t2.x):vec3(t2,0.))));env+=textureLod(uCube,rr,.4).rgb*.62*(1.-P5)*(1.-fz);}else env*=1.+.62*(1.-P5);
 ${RUNS}float dust=smoothstep(.55,.9,z2.g*.7+z.b*.3)*.007;vec3 c=env*F*(1.-.4*fz);F=min(F*(1.+.62*(1.-P5)),1.);float ns=dot(n,uSun),sh=(ns>0.&&r2<0)||fz>0.?shadowAt(vP,ns>0.?n:-n,distance(vP,uCam),true):0.;vec3 h=normalize(uSun-v);
 if(ns>0.)c+=uSunC*sh*((1.-fz)*F*min(ggx(.085,max(dot(n,h),0.),max(ns,.001),nv),90.)*ns*uSpec+dust*ns*(1.-fz));
 // deeper in colour the longer the way through the glass; etched film catches light from both sides
 float way=inversesqrt(1.-(1.-nv*nv)*.4325);vec3 T=pow(mix(vec3(1.),vC.rgb,kd>250.?.25:clamp(.30+vC.a*.9,0.,.85)),vec3(1.+(way-1.)*4.))*(1.-F);vec3 am=r2>=0?roomLight(r2,vP,n0)*.5:skyLight(vP,n0)*.5;
 if(fz>0.){T*=1.-.42*fz;c+=fz*vec3(.82,.88,.89)*(am*.26+uSunC*sh*(ns>0.?ns*.045:-ns*.075));}c+=vC.rgb*am*(dust+vC.a*.05);
 float T1=dot(T,vec3(.3333))*(1.-wd.z*.55);c+=wc*wd.z;
 if(uBackK.x>.5){vec2 u=gl_FragCoord.xy*uBackK.yz,o=(viewMatrix*vec4(abs(n0.x)>.5?vec3(0.,w.y,w.x):vec3(w,0.),0.)).xy*(.5/max(nv,.35))-wd.xy*.02;vec3 b0=textureLod(uBack,u,0.).rgb,b1;if(fz>0.){float a=ign(gl_FragCoord.xy,uFrame)*6.2832,r=min(.05/max(-(viewMatrix*vec4(vP,1.)).z,.8),.03)*fz;b1=vec3(0.);for(int i=0;i<4*uOne;i++){float k=a+float(i)*1.5708;b1+=min(textureLod(uBack,u+o+vec2(cos(k),sin(k)*1.7)*r*(i<2?1.:.55),4.2*fz).rgb,vec3(12.));}b1*=.25;}else b1=textureLod(uBack,clamp(u+o,.001,.999),0.).rgb;
  c+=T*(1.-wd.z*.55)*b1-T1*b0;}else T1*=1.-.35*fz;
 o0=vec4(c,clamp(1.-T1,0.,1.));O1(vec4(0.));}` });
