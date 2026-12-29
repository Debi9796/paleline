// Streets, pavements and flat roofs: pattern numbers 2 (roof) and 3 (street and pavement) of the world material (things.js).
// In scope: s (surface so far), n, v, q (metres on the face), qx, qy, px (metres per pixel), far (0 near, 1 where fine lines would flicker), N1, N2 (broad and fine noise)
// bar, duty: lines and dashes with their exact share of the pixel, so they never flicker (wet.js). pw: how much ground one pixel covers along x and z
// RELH: how high this spot lies in the relief, about -1 (joint, crack) to .5 (top of a stone). Water stands in the low places first (wetten in wet.js)
// one place for the maps of the ground, so that the compiler sees them once
export const GROUND_IN = `
#ifndef PHONE
Map sfg(int l,vec2 p,vec2 x,vec2 y,float px){if(uSurfK.y<.5||px>.045)return surfNearG(l,p,x,y,SURF_M[l]);return surfAtG(l,p,x,y,SURF_M[l]);}
#endif
`;
export const GROUND = `
#ifdef PHONE
#define SFG(l,p) surfNear(l,p,SURF_M[l])
#define BIGN (N1.b-.5)*.4
#define WETN(k,c) N1.b
#else
// low and medium take the sheet with one read, high and ultra with three, which hides that it repeats; far away one is enough for all
#define SFG(l,p) sfg(l,p,qx,qy,px)
#define WETN(k,c) nq(q,vec2(k),qx,qy).c
#define BIGN nq(w.yx+7.,vec2(.0173),qx.yx,qy.yx).r-.5
#endif
 else if(k==2){vec2 pw=max(abs(qx)+abs(qy),vec2(.0015)),w=vP.xz;float nb=1.-smoothstep(.012,.05,px),big=BIGN;
  // strips of felt, welded where they overlap, each laid from a different roll
  float row=floor(w.y/1.9),sh=h11(row*1.7+3.)*6.;vec2 c=vec2((w.x+sh)/6.,w.y/1.9),id=vec2(floor(c.x),row),f=(fract(c)-.5)*vec2(6.,1.9),eg=vec2(3.,.95)-abs(f);float hs=h21(id);
  float e=max(bar(eg.x,.012,pw.x),bar(eg.y,.012,pw.y)),weld=max(bar(eg.x-.05,.05,pw.x)*step(0.,f.x),bar(eg.y-.05,.05,pw.y)*step(0.,f.y));
  Map m=SFG(S_ROOFING,w+floor(h22(id)*8.)*.17);
  // drains: a grate in a shallow bowl
  vec2 dc=floor(w/13.),de=w-(dc+.2+.6*h22(dc+5.))*13.;float dr=length(de),bowl=smoothstep(1.5,.15,dr),gr=smoothstep(.17+px,.17,dr),ring=bar(dr-.155,.02,px),slot=duty(de.x*28.,pw.x*28.,.5)*smoothstep(.13+px,.13,dr);
  RELH=m.h*1.1-e*.8+weld*.35-bowl*.9;
  float wet=smoothstep(.50,.72,N1.r*.7+WETN(.031,g)*.35+(N2.b-.5)*.09-RELH*.09);
  s.a*=(.84+.28*N1.g)*(1.+big*.22)*mix(1.,.93+.14*hs,1.-far)*(1.-.45*e)*(1.-.10*weld)*(1.+m.h*1.5*(1.-.5*wet))*mix(1.,.86+.25*N2.b,.6*(1.-far))*(1.-.22*bowl);
  s.r=mix(clamp(s.r+m.r-.14*weld,.05,1.),.09,wet*.75);s.a*=1.-.35*wet;
  vec2 lap=sign(f)*vec2(smoothstep(.03,.008,eg.x),smoothstep(.03,.008,eg.y))*.5*nb;n=bumped(n,(m.n*2.1+lap+de/max(dr,.05)*-.12*bowl*nb)*(1.-wet*.8)+(N2.rg-.5)*.07*(1.-far)*(1.-wet),vec3(0.,1.,0.));
  if(gr>0.){s.a=mix(s.a,mix(vec3(.30,.31,.32),vec3(.015),slot*.9),gr);s.r=mix(s.r,.45,gr);s.m=gr*(1.-slot);n=normalize(mix(n,vec3(0.,1.,0.),gr));RELH=mix(RELH,.6,gr);}}
 // Streets and pavements. The first version of this block made Windows drop the graphics card at its first draw, on NVIDIA and AMD alike, before a single pixel. This one grew out of the block
 // of the simplest picture (base.js), which runs there. Keep it plain: no blocks inside the two halves, no swizzles behind a ?, no conditions stored in variables other than x
 else if(k==3){vec2 w=vP.xz+369.,d=w-floor(w/82.+.5)*82.,c=abs(d),pw=max(abs(qx)+abs(qy),vec2(.002));float nb=1.-smoothstep(.012,.05,px),big=N1.b-.5;
  if(min(c.x,c.y)<5.){
   // u: metres from the middle of the street, t: metres since the last crossing, open: 0 on a crossing
   bool x=c.x<c.y;float u=x?d.x:d.y,al=x?w.y:w.x,t=mod(al,82.),pu=x?pw.x:pw.y,pt=x?pw.y:pw.x,no=x?floor(w.x/82.+.5):floor(w.y/82.+.5)+31.,au=abs(u),open=step(5.,max(c.x,c.y));
   Map m=SFG(S_ASPHALT,vP.xz);
   float crack=0.,seal=0.;vec2 wn=vec2(0.);
#ifndef PHONE
   Map W=SFG(S_WEAR,vP.xz);float wk=uSurfK.y*(1.-smoothstep(.022,.034,px));crack=min(max(-W.h,0.)*2.4,1.)*wk;seal=min(max(W.h,0.)*2.2,1.)*wk;wn=W.n*wk;
#endif
   // the wheels of years have polished two tracks in every lane
   float track=smoothstep(.62,.12,min(abs(au-1.55),abs(au-3.35)))*(.55+.45*N1.g)*mix(.35,1.,open);
   // squares cut out and filled again, with a line of tar around
   float cc=floor(al/17.),h=h21(vec2(cc,no)),h2=h11(h*91.+2.),h3=h11(h*57.+5.),at=(cc+.5)*17.+(h3-.5)*7.,tz=mod(at,82.),sd=max(abs(u-(h2-.5)*5.)-.55-1.1*h3,abs(al-at)-.9-2.2*h2);
   float on=open*step(.52,h)*step(18.,tz)*step(tz,64.),fill=on*clamp(.5-sd/px,0.,1.),tar=max(on*bar(sd+(N2.r-.5)*.02,.022,px),seal);
   s.a=vec3(.115,.125,.14)*(.86+.28*N2.r)*(.84+.32*N1.g)*(1.+big*.14)*(1.+m.h*mix(1.45,.95,track))*(1.+.12*track)*(1.-.18*fill)*(1.-.45*tar)*(1.-.55*crack);
   s.r=max(.82+m.r-.12*track-.05*fill-.10*tar,.64);RELH=m.h*1.1-crack*1.1+.25*tar-.16*track;
   vec2 tn=m.n*mix(1.35,.95,track)*(1.-.75*tar)+wn*1.3,side=x?vec2(sign(d.x),0.):vec2(0.,sign(d.y));
   // gutter of poured stone along the kerb, with drains
   float gu=open*clamp((au-4.77)/pu+.5,0.,1.),gj=bar(mod(u<0.?al:al+1.,2.)-1.,.006,pt),lip=open*bar(au-4.77,.006,pu);
   s.a=mix(s.a,vec3(.235,.25,.27)*(.88+.24*N2.g)*(1.+m.h*.25)*(1.-.4*gj),gu)*(1.-.5*lip);tn=tn*(1.-.6*gu)-side*(.05*gu*nb);RELH=mix(RELH,m.h*.3-.55-.4*gj,gu);
   float ga=abs(mod(t-6.,20.)-10.),gx1=abs(au-4.885),gb=open*clamp(.5-(gx1-.095)/pu,0.,1.)*clamp(.5-(ga-.30)/pt,0.,1.),sl=duty(al*18.,pt*18.,.42)*clamp(.5-(gx1-.075)/pu,0.,1.);
   s.a=mix(s.a,mix(vec3(.20,.21,.22),vec3(.008),sl),gb);
   // covers of cast iron between the wheel tracks
   float mh=h21(vec2(floor(al/82.)*2.+sign(u),no+9.)),mx=au-2.45,my=t-19.-44.*mh,mr=length(vec2(mx,my)),mo=open*step(.15,mh),cv=mo*clamp(.5-(mr-.40)/px,0.,1.),gap=bar(mr-.335,.007,px),rib=duty(mx*15.,px*15.,.45)*duty(my*15.,px*15.,.45),sq=max(abs(mx),abs(my))-.56;
   s.a*=1.-mo*(.16*clamp(.5-sq/px,0.,1.)+.45*bar(sq,.016,px));s.a=mix(s.a,vec3(.27,.275,.285)*(.8+.4*N2.b)*(.62+.6*rib)*(1.-.88*gap),cv);
   float iron=max(gb*(1.-sl),cv*(1.-gap));s.r=mix(s.r,.46+.16*N2.r,max(gb,cv));s.m=iron;tn*=1.-max(gb,cv);RELH=mix(RELH,.4,iron);
   // paint: middle line, edge lines, zebra crossings and stop lines. It wears off the stone tops where the wheels run
   float mid=bar(t-41.,26.5,pt),zeb=(bar(t-12.15,1.65,pt)+bar(t-69.85,1.65,pt))*duty(u*1.05+.25,pu*1.05,.5),lane=mid*max(bar(u,.07,pu)*duty(al/5.,pt/5.,.45),bar(au-4.65,.05,pu)),dir=x?u:-u,stop=bar(t-14.2,.22,pt)*step(dir,0.)+bar(t-67.8,.22,pt)*step(0.,dir);
   float worn=smoothstep(.62,1.05,N2.g*.75+m.h*.7+.30*track+(N1.r-.5)*.5),mk=open*min(max(zeb,max(lane,stop)),1.)*(1.-.85*worn)*(1.-.6*smoothstep(-.30,-.46,m.h))*(1.-.85*crack)*(1.-.6*max(tar,iron))*.88;
   s.a=mix(s.a,vec3(.62,.66,.70)*(.93+.10*N2.r)*(1.+m.h*.20),mk);s.r=mix(s.r,max(.60+m.r*.6,.56),mk);s.m*=1.-mk;tn*=1.-.45*mk;RELH=mix(RELH,.35+m.h*.5,mk*.6);
   float wet=smoothstep(.42,.74,N1.r*.6+N1.g*.45+(N2.b-.5)*.08-RELH*.09);s.r=mix(s.r,.26,wet*.75*(1.-.5*mk));s.a*=1.-.3*wet;n=bumped(n,tn*(1.-wet*.7),vec3(0.,1.,0.));}
  else{
   // slabs of cut stone, a kerb along the street
   bool x=c.x<c.y;float ks=min(c.x,c.y),al=x?w.y:w.x,pk=x?pw.x:pw.y,pl=x?pw.y:pw.x;vec2 g=vP.xz/1.6,id=floor(g),f=(fract(g)-.5)*1.6,eg=.8-abs(f);float hs=h21(id*2.+3.),near=1.-far;
   float cu=clamp((5.26-ks)/pk+.5,0.,1.),kj=bar(mod(al,1.2)-.6,.005,pl),e=max(max(bar(eg.x,.008,pw.x),bar(eg.y,.008,pw.y))*(1.-cu),max(bar(ks-5.26,.006,pk),kj*cu));
   Map m=SFG(S_PAVING,vP.xz+h22(id)*9.);
   s.a=vec3(.47,.50,.535)*(.85+.22*mix(.5,hs,near))*(.86+.26*N1.g)*(1.+big*.10)*(1.+m.h*.95)*(.95+.10*N2.b)*mix(vec3(1.),mix(vec3(1.025,1.,.972),vec3(.975,1.,1.03),h11(hs*31.)),near);
   s.a=mix(s.a,vec3(.60,.63,.66)*(.93+.14*h11(floor((al-.6)/1.2)+3.))*(1.+m.h*.6),cu)*(1.-.62*e);s.r=clamp(.72+m.r-.10*hs,.05,1.);RELH=m.h*.7-1.1*e;
   vec2 be=sign(f)*smoothstep(vec2(.024),vec2(.004),eg)*(.55*(1.-cu))+(h22(id*2.+3.)-.5)*(.022*(1.-cu)),to=x?vec2(sign(d.x),0.):vec2(0.,sign(d.y));be-=to*(smoothstep(.045,0.,ks-5.)*.8*cu);
   // studs underfoot where a crossing begins
   float ta=mod(al,82.),zb=min(abs(ta-12.15),abs(ta-69.85)),st=step(5.26,ks)*step(ks,5.86)*step(zb,1.65)*(1.-smoothstep(.008,.035,px));vec2 sg=fract(vP.xz*10.)-.5;float r=length(sg),dome=smoothstep(.36,.24,r);
   s.a*=mix(1.,mix(.90,1.10,dome),st);be+=sg*(smoothstep(.38,.32,r)*smoothstep(.10,.30,r)*1.6*st);RELH+=st*(dome-.3);
   float wet=smoothstep(.52,.84,N1.r*.7+N1.g*.35+(N2.b-.5)*.08-RELH*.10);s.r=mix(s.r,.22,wet*.6);s.a*=1.-.25*wet;n=bumped(n,(m.n*1.7+be*nb)*(1.-wet*.7),vec3(0.,1.,0.));}}`;
