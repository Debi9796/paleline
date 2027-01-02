// The everything material: vehicles, props, rooms, guns, streets. It is put together here; streets come from ground.js, walls from walls.js, water from water.js
import { mk, MODEL } from './core.js';
import { DETAIL } from './surf.js';
import { WALLS, WALL_IN } from './walls.js';
import { GROUND } from './ground.js';
import { WATER } from './water.js';
// ---- the everything material: colour, roughness, metalness, glow and a pattern number per vertex
export const PAT = { plain: 0, panel: 1, roof: 2, ground: 3, ceil: 4, floor: 5, screen: 6, solar: 7, vent: 8, glow: 9, sign: 10, leaf: 11, metal: 12, leds: 13, wall: 14, water: 15, hazard: 16, skyline: 17, lamp: 18, paint: 19, rubber: 20, plastic: 21, steel: 22, chrome: 23, cloth: 24, leather: 25, cglass: 26, gunm: 27, gunp: 28, wood: 29, lived: 30, drape: 31, marble: 32, petal: 33, lane: 34, earth: 35, reed: 36 };
/* Materials for things, all physically based: metal is 0 or 1, the maps give relief and roughness. Use them as the pattern of MB.mat; colour and base roughness come from the call.
  paint   car paint: base coat with a soft highlight, clear coat with a sharp one and the city in it    cglass  dark or tinted hard glass, gloss black
  steel   brushed metal, bright worn edges    chrome  mirror    rubber    plastic  moulded, fine grain    cloth, leather  seats    gunm, gunp  the metal and the plastic of small things in the hand, finer grain, worn bright edges
  wood    oiled, grain along the thing
  Worn edges need smooth normals over the bevel: use rbox, bev, poly or lathe */
// water on car paint and on steel. q: metres across and down. runs: threads that creep down with a fat drop in front, beads: drops that stay. xy: how the skin of the water leans, z: how much there is
const SLIDE = `uniform vec2 uGun;
vec3 beadsOn(vec2 p){vec2 i=floor(p),h=h22(i),f=fract(p)-.5-(h-.5)*.5;float r=.10+.26*h.x*h.x,m=smoothstep(r,r*.5,length(f))*step(.38,h.y);return vec3(f/r*m,m);}
vec3 runsOn(vec2 p,float t){float c=floor(p.x);vec2 h=h22(vec2(c,3.7));p.x+=.16*sin(p.y*.9+h.y*30.)*(1.-abs(fract(p.x)-.5)*2.);float x=fract(p.x)-.5-(h.x-.5)*.4,y=p.y*.16+h.y*9.-t*(.12+.5*h.x),f=fract(y);vec2 g=h22(vec2(floor(y),c));float w=mix(.05,.19,smoothstep(.80,.97,f)),m=smoothstep(w,w*.45,abs(x))*smoothstep(.1,.85,f)*smoothstep(1.,.975,f)*step(.42,g.x);return vec3(x/w*m,smoothstep(.9,1.,f)*m*.7,m);}
`;
const WORLD_FS = `${SLIDE}${DETAIL}in vec4 vC;in vec4 vM;in vec2 vUv;in vec3 vLP;
float ln(float d,float w,float px){return 1.-smoothstep(w,w+px*1.2+.001,abs(d));}
vec4 nq(vec2 p,vec2 k,vec2 a,vec2 b){return textureGrad(uNoise,p*k,a*k,b*k);}
#ifdef PHONE
#define SF(l,q,x,y) surfNear(l,q,SURF_M[l])
#else
#define SF(l,q,x,y) surfAtG(l,q,x,y,SURF_M[l])
#endif
// the clear coat over car paint: a thin sharp layer with the city and the sun in it
vec3 coatOver(vec3 c,Srf s,vec3 n){float nv=clamp(dot(n,-s.v),.02,1.),F=.04+.80*pow(1.-nv,5.);vec3 R=reflect(s.v,n),h=normalize(uSun-s.v);vec3 env=ENV(R,.14*uCubeL);if(uPass<.5&&roomAt(s.p)>=0)env*=.35;float nl=max(dot(n,uSun),0.);c=c*(1.-F)+env*F;if(SUNV>0.)c+=uSunC*SUNV*nl*F*min(ggx(.10,max(dot(n,h),0.),max(nl,.001),nv),60.)*uSpec;return c;}
void main(){vec3 n=normalize(vN),v=normalize(vP-uCam);if(!gl_FrontFacing)n=-n;Srf s=S0();s.p=vP;s.v=v;s.a=vC.rgb;s.r=vM.x;s.m=vM.y;s.e=vec3(0.);s.ao=1.;s.tr=0.;float glow=vM.z*8.*uPow.x;int k=int(vM.w*255.+.5);vec3 an=abs(n);vec2 q=an.y>.6?vP.xz:an.x>.6?vP.zy:vP.xy;float px=length(fwidth(q));float far=smoothstep(.12,.7,px);vec2 qx=dFdx(q),qy=dFdy(q),ux=dFdx(vUv),uy=dFdy(vUv);
 // the place on the thing itself, so that the maps ride along on cars and guns, and how it changes from pixel to pixel
 vec3 lx=dFdx(vLP),ly=dFdy(vLP),lf=abs(cross(lx,ly));int fc=lf.y>=max(lf.x,lf.z)?1:lf.x>lf.z?0:2;vec2 lq=fc==1?vLP.xz:fc==0?vLP.zy:vLP.xy,gx=fc==1?lx.xz:fc==0?lx.zy:lx.xy,gy=fc==1?ly.xz:fc==0?ly.zy:ly.xy;vec3 px3=dFdx(vP),py3=dFdy(vP),n0=n;
 // how sharply the surface bends here, per metre: bevels wear bright first
 float bend=length(fwidth(vN))/max(length(px3)+length(py3),1e-6),coat=0.;
 vec4 N1=texture(uNoise,q*.11),N2=texture(uNoise,q*.73);
 // the wall of a small old house: paint in clouds, plaster gone down to the bricks, dirt splashed up from the lane and washed down from the roof
 // thin cloth: folds, and daylight that comes through from the other side. Petals the same, thicker
 if(k==31||k==33){n=n0*sign(-dot(n0,v)+1e-5);n=normalize(n+(N2.rgb-.5)*.5+(N1.brg-.5)*.45);s.tr=k==31?1.25:.8;s.r=.8;s.a*=.82+.36*N2.g;k=k==31?24:0;}
 // the floor of the walled city, which the sun never dries: broken slabs, patches of small tiles, moss in the joints, standing water
 // in Dharavi the dust of the lanes drifts over slabs, tar and steps, thickest in the corners of the noise; betel stains
 if(k==0&&vP.x<-395.&&n0.y>.9&&vP.y<.6){vec2 w=vP.xz;vec4 D=texture(uNoise,w*.37),D2=texture(uNoise,w*2.7);float du=smoothstep(.36,.66,N1.b*.45+D.g*.45+(D2.r-.5)*.22),sp=smoothstep(.69,.74,texture(uNoise,w*.83+.4).r)*smoothstep(.02,.008,px)*step(.58,D2.g+.2*D.r);s.a*=.72+.5*D2.b;s.a=mix(s.a,vec3(.27,.205,.135)*(.60+.75*D2.g),du*.85);s.a=mix(s.a,vec3(.20,.045,.030),sp*.6);s.r=mix(s.r,.95,du*.8);}
 if(k==34){k=0;vec2 w=vP.xz;bool ti=h21(floor(w/vec2(5.3,7.1)))>.66;vec2 g=ti?vec2(.11):vec2(1.45,.95),c=w/g;if(!ti)c.x+=.5*mod(floor(c.y),2.);vec2 id=floor(c),f=(.5-abs(fract(c)-.5))*g;float fd=1.-smoothstep(ti?.012:.12,ti?.05:.6,px),e=(1.-smoothstep(ti?.003:.008,(ti?.005:.016)+px,min(f.x,f.y)))*fd,hq=mix(.5,h21(id+3.),fd),cr=(1.-smoothstep(.0,.012+px*.5,abs(N2.r*.6+N1.g*.4-.5)))*fd*(ti?0.:.8);
  s.a=ti?mix(vec3(.20,.21,.19),vec3(.12,.17,.16),step(.8,hq))*(.7+.5*hq):mix(vec3(.085,.082,.076),vec3(.155,.145,.128),hq);s.a*=(.55+.75*N1.g)*(.82+.36*N2.r)*(1.-.7*max(e,cr));float ms=clamp(e*.9+smoothstep(.55,.75,N1.b)*.6,0.,1.)*smoothstep(.35,.6,N2.g);s.a=mix(s.a,vec3(.040,.060,.022),ms*.7);
  float wt=smoothstep(.43,.60,N1.r*.62+N2.g*.22+.14*(1.-hq)+e*.12);s.r=mix(.82,.05,wt);s.a*=1.-.5*wt;n=normalize(n+vec3((hq-.5)*.10+(N2.g-.5)*.22,0.,(N2.b-.5)*.22)*(1.-wt*.93));}
 // the ground between the houses of Dharavi: trodden earth, grit, scraps, tracks of wheels and puddles the colour of tea
 else if(k==35){k=0;vec2 w=vP.xz;vec4 G3=texture(uNoise,w*3.1),G4=texture(uNoise,w*.021);float fd=1.-smoothstep(.02,.12,px),st=smoothstep(.66,.74,G3.r)*fd,wt=smoothstep(.60,.72,N1.r*.55+G4.g*.5+(.5-N2.g)*.12),sc=step(.985,h21(floor(w*7.)))*(1.-smoothstep(.02,.06,px));s.a*=(.62+.5*N1.g)*(.80+.4*N2.b)*(.85+.3*G4.r);s.a=mix(s.a,vec3(.30,.28,.25)*(.7+.6*G3.g),st*.6);s.a=mix(s.a,h21(floor(w*7.)+2.)>.5?vec3(.45,.44,.42):vec3(.10,.22,.42),sc*.8);s.r=mix(.93,.06,wt);s.a*=1.-.52*wt;n=normalize(n+vec3(G3.g-.5,0.,G3.b-.5)*.5*fd*(1.-wt)+vec3(N2.r-.5,0.,N2.g-.5)*.3*(1.-wt));}
 // limewash over stone, or glazed tiles where it is smooth: veins, water marks under every ledge, dirt near the ground
 // a blind of split bamboo: slats, darker here and there, with two lines of string
 else if(k==36){k=0;float yy=q.y/.022,id=floor(yy),f=abs(fract(yy)-.5),fa=smoothstep(.012,.004,px),st=1.-smoothstep(.006,.006+px,abs(fract(q.x/.55)-.5)*.55);s.a*=mix(1.,(.62+.62*h21(vec2(id,floor(q.x*.31))))*(1.-.75*smoothstep(.36,.47,f)),fa)*(.72+.5*N1.g);s.a=mix(s.a,vec3(.30,.26,.20),st*.6*fa);s.n=normalize(n+vec3(0.,(fract(yy)-.5)*.9*fa,0.));n=s.n;}
 else if(k==32){k=0;vec4 B=texture(uNoise,q*vec2(.9,.06));if(s.r<.25){vec2 t=q*7.,f=abs(fract(t)-.5);float gr=smoothstep(.44,.47,max(f.x,f.y))*(1.-far);s.a*=(.72+.5*h21(floor(t)))*mix(1.,.45,gr);s.r=mix(s.r,.8,gr);}else{float vn=smoothstep(.035,.0,abs(N1.r*.6+N2.g*.4-.5));s.a*=(.86+.24*N2.r)*(1.-.16*vn);if(an.y<.6)s.a*=mix(vec3(1.),vec3(.66,.63,.56),smoothstep(.52,.8,B.g)*.75);s.r=clamp(s.r+(N2.b-.5)*.35,.2,.95);}s.a*=1.-.3*exp(-max(vP.y-.15,0.)*1.8);}
 if(k==30){k=0;s.r=.9;if(an.y<.6){float y=max(vP.y-.15,0.),big=N1.r*.55+N1.b*.2+N2.g*.25;vec4 B=texture(uNoise,q*vec2(.43,.035));s.a=mix(s.a,vec3(dot(s.a,vec3(.33)))*vec3(1.05,1.,.92),.25)*(.70+.55*N1.g);
  vec2 b=q/vec2(.24,.08);b.x+=.5*mod(floor(b.y),2.);vec2 f=(.5-abs(fract(b)-.5))*vec2(.24,.08);float mo=(1.-smoothstep(.004,.009+px,min(f.x,f.y)))*(1.-far),id=h21(floor(b)+7.);
  float cut=.60+.10*smoothstep(0.,2.6,y),bare=smoothstep(cut,cut+.012,big),rim=smoothstep(cut-.035,cut,big)*(1.-bare);
  s.a=mix(s.a,vec3(.34,.33,.30)*(.8+.4*N2.r),rim*.8);s.a=mix(s.a,mix(vec3(.31,.105,.055)*(.55+.75*id),vec3(.30,.28,.25),mo)*(.75+.5*N2.r),bare);
  s.a*=1.-.62*exp(-y*1.7)*(.45+N2.r);s.a=mix(s.a,vec3(.05,.065,.03),.5*exp(-y*3.2)*smoothstep(.45,.6,N1.a));s.a*=1.-.5*smoothstep(.52,.72,B.r)*(1.-.4*bare);}}
${WALLS}
#ifdef WIDE
${GROUND}
#endif
 else if(k==4){vec2 g=fract(vP.xz/3.2)-.5;vec2 a=abs(g);float on=0.;int rm=roomAt(vP-vec3(0.,.05,0.));if(rm>=0)on=uRoomA[rm].w;float lp=smoothstep(px*.4+.004,-.004,max(a.x-.36,a.y-.06));vec2 t=abs(fract(vP.xz/.8)-.5);s.a*=1.-.35*smoothstep(.492,.5,max(t.x,t.y))*(1.-far);s.e=vec3(1.,1.03,1.07)*lp*on*4.5;s.a=mix(s.a,vec3(.9),lp);}
 else if(k==5){vec2 c=vP.xz/.8,id=floor(c);float t=h21(id);vec2 f=abs(fract(c)-.5);float e=smoothstep(.485,.5,max(f.x,f.y))*(1.-far);s.a*=(.92+.12*t*(1.-far))*(1.-.3*e)*(.9+.2*N1.g);s.r=clamp(s.r+(N2.r-.5)*.16,.04,1.);}
 else if(k==6){vec2 u=vUv;float id=floor(vC.a*255.);float t=uT*.35+id;vec3 bg=mix(vec3(.01,.04,.07),vec3(.02,.09,.13),u.y);float r=0.;vec2 g=vec2(u.x*3.,u.y*2.);vec2 gi=floor(g),gf=fract(g);float hh=h21(gi+id);if(hh<.35){float l=fract(gf.y*7.);r=step(.35,l)*step(gf.x,.25+.65*h11(floor(gf.y*7.)+gi.x*9.+id+floor(t)))*step(.06,gf.x);}else if(hh<.7){float b=floor(gf.x*10.);r=step(gf.y,.15+.7*h11(b+gi.x*13.+id+floor(t*1.3)))*step(.2,fract(gf.x*10.));}else{float w=.5+.25*sin(gf.x*9.+t*3.)*sin(gf.x*23.+id);r=smoothstep(.04,.0,abs(gf.y-w));}r*=step(.04,gf.x)*step(gf.x,.96)*step(.04,gf.y)*step(gf.y,.94);vec3 col=hh>.62?vec3(1.,.62,.16):vec3(.35,.85,1.);s.e=(bg+col*r*.9)*(1.6+glow);s.a=vec3(.02);s.r=.12;}
 else if(k==7){vec2 c=vUv*vec2(6.,4.);vec2 f=abs(fract(c)-.5);float e=smoothstep(.45,.49,max(f.x,f.y));vec2 f2=abs(fract(c*vec2(1.,6.))-.5);s.a=mix(vec3(.018,.035,.085),vec3(.35,.4,.45),max(e*.7,.25*smoothstep(.46,.5,f2.y)*(1.-far)));s.r=.10+.2*e;s.m=.0;}
 else if(k==8){float t=fract((an.y>.6?vP.x:vP.y)*7.);float d=mix(smoothstep(.0,.35,t)*smoothstep(1.,.65,t),.55,far);s.a*=.22+.9*d;n=normalize(n+vec3(0.,(t-.5)*.9*(1.-far),0.));if(abs(vP.x)>395.){float ru=smoothstep(.50,.66,N1.r*.55+N2.g*.3+.18*texture(uNoise,q*vec2(1.1,.05)).g);s.a=mix(s.a*(.6+.5*N1.g),vec3(.17,.065,.028)*(.5+.9*N2.r)*(.4+.8*d),ru*.9);s.r=mix(s.r,.92,ru);s.m*=1.-ru;}}
 else if(k==9){s.e=vC.rgb*glow*(1.+0.*uT);}
 else if(k==10){vec4 t=textureGrad(uSigns,vUv,ux,uy);s.a=mix(vC.rgb,t.rgb,t.a);s.e=t.rgb*t.a*glow*(.25+uNight*.9);s.r=.35;}
 else if(k==11){s.a*=.7+.6*N2.g;n=n0*sign(-dot(n0,v)+1e-5);n=normalize(n+(N2.rgb-.5)*.8);s.r=.46+.2*N2.r;
  // a leaf: light passes, the veins stay darker. vUv runs over one leaf from corner to corner
  vec2 u=vec2(vUv.x+vUv.y-1.,vUv.x-vUv.y);float lw=max(length(ux),length(uy)),vk=smoothstep(.16,.05,lw),vn=max(smoothstep(.035,.0,abs(u.y)),.6*smoothstep(.40,.48,abs(fract(u.x*3.5-abs(u.y)*3.)-.5)));s.tr=1.85-.45*vn*vk;s.a*=vec3(.92,1.02,.76)*(1.+.12*vn*vk);s.rim=.25;}
 else if(k==12){s.r=clamp(s.r+(nq(q,vec2(.2,6.),qx,qy).r-.5)*.2,.05,1.);s.a*=.9+.2*N1.g;}
 else if(k==13){vec2 c=vec2(q.x*16.,vP.y*20.),id=floor(c),f=abs(fract(c)-.5);float on=step(.72,h21(id))*step(.3,h11(h21(id+3.)*90.+floor(uT*(1.+5.*h21(id+9.)))));float hs=h21(id+5.);s.e=(hs>.85?vec3(1.,.5,.1):hs>.4?vec3(.2,.7,1.):vec3(.25,1.,.7))*on*smoothstep(.28,.12,max(f.x,f.y))*2.4*(1.-far);s.a*=.7+.5*step(.12,fract(vP.y*5.));}
${WALL_IN}
#ifdef WIDE
${WATER}
#endif
 else if(k==16){float t=step(.5,fract((vP.x+vP.z+vP.y)*1.1));s.a=mix(vec3(.05,.055,.06),vec3(.92,.45,.03),t)*(.85+.3*N1.r);}
#ifdef WIDE
 else if(k==17){float bid=vC.a*255.,ty=h11(bid*1.7+.3);vec2 g=ty<.35?vec2(400.,7.):ty<.7?vec2(6.5,8.):vec2(8.,200.);vec2 c=vec2(q.x,vP.y)/g,id=floor(c),f=abs(fract(c)-.5);vec2 aa=clamp(vec2(px)/g,.02,.5);float win=an.y>.6?0.:smoothstep(.36+aa.x,.36-aa.x,g.x>300.?0.:f.x)*smoothstep(.31+aa.y,.31-aa.y,g.y>150.?0.:f.y);float hs=h21(floor(vec2(q.x/6.5,vP.y/8.))+bid*3.1),on=step(.78,hs)*(.35+2.4*(hs-.78));s.a=mix(s.a,vec3(.07,.10,.14),win*.88);s.r=mix(.7,.3,win);s.e=mix(vec3(1.,.80,.55),vec3(.85,.95,1.1),step(.5,fract(hs*37.)))*win*on*uNight*.55*smoothstep(-6.,10.,vP.y);}
 else if(k==18){vec3 a=lampPos(vP,0),b=lampPos(vP,1),c=lampPos(vP,2);float da=distance(a.xz,vP.xz),db=distance(b.xz,vP.xz);if(db<da){a=b;da=db;}if(distance(c.xz,vP.xz)<da)a=c;s.a=vec3(.62,.60,.56);s.e=uLampC*(uLamp*lampOn(a)*glow);}
#endif
 else if(k>=19&&k<=29){
  if(k==19){coat=1.;s.m=0.;float nv=abs(dot(n,v)),dk=1.-smoothstep(.35,.75,max(s.a.r,max(s.a.g,s.a.b)));s.a*=mix(1.,mix(.60,1.02,nv),dk);s.r+=.12;
#ifndef PHONE
   Map m=SF(S_METALP,lq,gx,gy);s.r=clamp(s.r+m.r*.5,.2,.7);n=bumpedP(n,m.n*.35,px3,py3,gx,gy);
#endif
  }
  else if(k==26){s.m=0.;s.r=.045;}
  else if(k==23){s.m=1.;s.r=max(s.r,.04);}
  else if(k==29){s.m=0.;vec2 w=fc==1?lq.yx:lq;float g=textureGrad(uNoise,w*vec2(1.2,17.),(fc==1?gx.yx:gx)*vec2(1.2,17.),(fc==1?gy.yx:gy)*vec2(1.2,17.)).r;s.a*=.52+.95*smoothstep(.25,.75,g);s.r=clamp(s.r+(.5-g)*.25,.2,.8);}
  else{bool gun=k>=27;float sc=gun?6.:1.;int l=k==20?S_RUBBER:k==22||k==27?S_METALB:k==24?S_FABRIC:S_PLASTICF;if(k==27)l=S_METALP;Map m=SF(l,lq*sc,gx*sc,gy*sc);s.m=k==22||k==27?1.:0.;s.r=clamp(s.r+m.r*(k==22?.7:.6),.06,1.);s.a*=1.+m.h*.25;n=bumpedP(n,m.n*(k==24?1.:k==25?.9:k==27?.5:.8),px3,py3,gx,gy);
   if(k==22||k>=27){float lim=k==22?14.:60.,w=smoothstep(lim,lim*3.5,bend)*smoothstep(.02,.004,length(px3)*(k==22?.4:2.))*(.45+.55*smoothstep(-.2,.25,m.h+(N2.r-.5)*.6));if(k==28){if(s.a.g>.3){s.a=mix(s.a,vec3(.52,.54,.57),w*.8);s.m=step(.7,w);}else{s.a=mix(s.a,s.a*2.4+.045,w*.8);s.r=mix(s.r,.34,w);}}else{s.a=mix(s.a,vec3(.62,.63,.64),w*.75);s.r=mix(s.r,.26,w);}}}}
 else{if(abs(vP.x)>395.){float gr=smoothstep(.45,.8,N1.g*.6+N2.r*.45);s.a*=mix(1.05,.62,gr);s.a=mix(s.a,vec3(dot(s.a,vec3(.33)))*vec3(1.04,1.,.92),.22);s.r=min(s.r+.12*gr,.97);}s.a*=.94+.12*N1.g;s.r=clamp(s.r+(N2.r-.5)*.1,.04,1.);}
 // which sheet for the older patterns: by pattern, and for plain things by how shiny, how metallic and how dark they are
 if(k<2||k==5||k==8||k==12||k==14||k==16){int l=k==1?S_PANEL:k==5?S_TERRAZZO:k==12?S_METALB:k==14?S_PLASTER:k==8||k==16?S_METALP:s.m>.6&&s.r>.25?S_METALB:s.m>.05||s.r<.38?S_METALP:max(vC.r,vC.g)<.07&&s.r>.62?S_RUBBER:s.r<.56?S_PLASTICF:S_CONCRETE;
  if(l==S_PLASTICF&&max(vC.r,vC.g)>.30)l=S_PANEL;vec4 kk=l==S_PANEL?vec4(1.,.8,.10,0.):l==S_TERRAZZO?vec4(.6,.7,.20,0.):l==S_METALB?vec4(1.,.8,.25,0.):l==S_METALP?vec4(1.,.7,.05,0.):l==S_CONCRETE?vec4(.9,.6,.18,0.):vec4(.8,.7,.2,0.);Map m=SF(l,lq,gx,gy);s.a*=1.+m.h*kk.z;s.r=clamp(s.r+m.r*kk.y,.04,1.);n=bumpedP(n,m.n*kk.x,px3,py3,gx,gy);if(k==0||k==12)s.m=step(.45,s.m);}

#ifdef ULTRA
 if(k<4||k==5||k==8||k==12||k==14||k==16||k==0){vec2 g=grain(s,lq,gx,gy,(roomAt(vP+n*.03)>=0?.32:1.)*(k==5?.45:k==3&&s.a.r<.2?1.5:k==12?.6:1.));g*=.3;n=normalize(n+(an.y>.6?vec3(g.x,0.,g.y):an.x>.6?vec3(0.,g.y,g.x):vec3(g,0.)));}
#endif
 if((k==19||k==26||k>=27)&&(k>=27?uGun.x+uGun.y:max(uWx.x,0.))>.01){vec3 ln=normalize(cross(dFdx(vLP),dFdy(vLP)));bool gun=k>=27;float sc=gun?95.:26.,pw=length(fwidth(vLP))*sc,wt=(gun?uGun.x:max(uWx.x,0.)*step(.01,uWx.y+.3*uWx.x)*dryless(vP,n))*smoothstep(1.1,.35,pw);vec2 q=vec2(abs(ln.x)>abs(ln.z)?vLP.z:vLP.x,-vLP.y);float flat_=smoothstep(.55,.85,abs(ln.y));if(flat_>.5)q=vLP.xz;
  if(wt>.01){vec3 w=beadsOn(q*sc*1.7)*.9,r=runsOn(q*sc,uT*(gun?.55:1.1))*(1.-flat_);w=mix(w,r,step(.05,r.z));vec3 D=normalize(vec3(0.,-1.,0.)+n*n.y+vec3(1e-3)),A=cross(n,D);vec3 le=(A*w.x+D*w.y)*.55*wt;n=normalize(n+le);n0=normalize(n0+le*1.6);s.r=mix(s.r,.05,w.z*wt);s.a*=1.-(gun?.28:.12)*wt*(1.-w.z)-.2*w.z*wt;if(gun){s.r=mix(s.r,max(.14,s.r*.5),wt*(1.-w.z));s.a+=vec3(.30,.33,.36)*w.z*wt*smoothstep(-.6,.8,w.y+.3*w.x);}}
  if(gun&&uGun.y>.01){float z=textureLod(uNoise,q*5.,0.).r*.55+textureLod(uNoise,q*23.,0.).b*.45,fr=smoothstep(1.02-uGun.y*.72,1.18-uGun.y*.62,z+.24*clamp(n.y,-.3,1.)+.10*smoothstep(8.,60.,bend));vec2 ic=h22(floor(q*2600.))-.5;s.a=mix(s.a,vec3(.78,.86,.94),fr*.92);s.r=mix(s.r,.62,fr);s.m*=1.-fr;n=normalize(n+vec3(ic.x,ic.y,-ic.x)*.55*fr*smoothstep(.0012,.0003,length(fwidth(vLP))));}}
 // edge light where the shape really bends, not on flat faces seen from the side
 if(k>=19||k==0||k==12)s.rim=(k>=19?.5:.35)*smoothstep(1.5,9.,bend)*smoothstep(60.,25.,distance(vP,uCam));
 s.n=n;float ind;vec3 c=lit(s,ind);if(coat>0.){c=coatOver(c,s,normalize(mix(n0,s.n,.25)));s.r=.2;}if(k==9||k==18)ind=0.;if(k==15&&vC.a>.002)ind*=.3;put(c,s.n,s.r,ind);}`;
// leaves of the park trees move with the wind once it is more than a breeze
const W_V = `P=vec3(0.);${MODEL}vC=aC;vM=aM;vUv=uv;vLP=position;
#ifdef USE_INSTANCING
if(uWind.w>0.&&abs(aM.w*255.-11.)<.5){float h=smoothstep(.8,4.,position.y),f=uWind.z+M[3].x*.21+M[3].z*.17;P.xz+=uWind.xy*h*uWind.w*(.22+.20*sin(f)+.05*sin(f*4.7+position.x*5.));P.y+=h*uWind.w*.05*sin(f*6.1+position.z*7.);}
#endif
`;
// inside a flat face every corner of a pixel block runs the same branch, so a phone can let the hardware pick the texture level
const plainTex = (t) => t.replace(/textureGrad\((\w+),([^;]*?),(?:ux,uy|a\*k,b\*k|e(?:\*[\d.]+)?,g(?:\*[\d.]+)?)\)/g, 'texture($1,$2)');
// lit() keeps the share of sun that reaches a point to itself; the clear coat needs it too, so it is written down on the way
const light = (c) => c.replace('vec3 lit(inout Srf s', 'float SUNV=0.;\nvec3 lit(inout Srf s').replace('sun=sh;', 'sun=SUNV=sh;');
const WORLD = { o: { light }, pfs: plainTex(WORLD_FS), vdecl: 'in vec4 aC;in vec4 aM;out vec4 vC;out vec4 vM;out vec2 vUv;out vec3 vLP;', vs: W_V, fs: WORLD_FS, dfs: 'void main(){o0=vec4(1.);}' };
export const world = mk('world', WORLD);
// the same surface for instanced meshes, without the patterns that only the city itself has: streets, roofs, water, the far skyline, street lamps (2, 3, 15, 17, 18; see WIDE in core.js). Sharing one material between both kinds makes three.js look the program up again on every switch
export const worldI = mk('worldI', WORLD);
