// Rain on surfaces: puddles, rings, wet walls, drops on glass
// ---- weather, shared by both versions. uWx: how wet, how much rain, how closed the clouds, lightning. uRainH: height of the highest roof over every spot
export const WET = `#ifndef SNOWY
#define SNOWY 0.
#endif
vec3 MN=vec3(0.,1.,0.); // the way the street leans for its mirror (mirror.js), set by wetten
float RELH=0.; // how high a spot lies in the relief of the ground (ground.js): about -1 in a joint or crack, .5 on top of a stone
uniform vec4 uWx,uWind,uRainA;uniform highp sampler2D uRainH;uniform float uSpec,uSelf;
float dryless(vec3 p,vec3 n){vec2 q=p.xz+n.xz*1.1+(h22(gl_FragCoord.xy+mod(uFrame,16.)*5.7)-.5)*.9;return step(textureLod(uRainH,(q-uRainA.xy)*uRainA.z,0.).r,p.y+.35);}
vec4 noiseFar(vec2 p,float k,float d){return textureLod(uNoise,p*k,log2(max(d*k*.45,1.)));}
// share of a pixel p wide that a line covers: d from its middle, w half its width. duty: the same for dashes, on from lo to 1 in every step of x
float bar(float d,float w,float p){return max(min(w,d+p*.5)-max(-w,d-p*.5),0.)/p;}
float duty(float x,float p,float lo){p=max(p,.002);vec2 e=vec2(x-p*.5,x+p*.5),i=floor(e)*(1.-lo)+max(fract(e)-lo,0.);return(i.y-i.x)/p;}
// rings from single drops: which way the water leans
vec2 rings(vec2 p,float t){vec2 s=vec2(0.);for(int i=0;i<RINGS*uOne;i++){vec2 q=p*(3.1+float(i)*1.3)+float(i)*7.7,c=floor(q);float h=h21(c+float(i)*3.1),u=t*(1.1+.5*h)+h*9.,f=fract(u);vec2 o=(h22(c+floor(u)*1.7)-.5)*.5,e=fract(q)-.5-o;float r=length(e),w=(r-f*.42)*34.;s+=e/(r+.02)*sin(clamp(w,-3.1416,3.1416))*(1.-f)*(1.-f)*smoothstep(.5,.4,r);}return s;}
// snow, where uWx.x is below zero: it lies on whatever faces the open sky, thinner where the traffic runs, and hardly at all on people
void snowy(inout Srf s,float d,float w,float thin){float up=smoothstep(.35,.8,s.n.y);if(up<=0.)return;w*=dryless(s.p,s.n);if(w<=0.)return;float n=noiseFar(s.p.xz,.13,d).r*.6+noiseFar(s.p.xz,.9,d).b*.4,k=up*smoothstep(0.,.3,w*1.3-n-thin);
 s.a=mix(s.a,vec3(.88,.91,.95),k);s.r=mix(s.r,.85,k);s.m*=1.-k;s.n=normalize(mix(s.n,vec3(0.,1.,0.),.6*k));s.mir*=1.-k;}
#ifdef WETF
// a wet surface is darker and smoother. Water gathers in the same hollows that hold the damp patches on a dry day
// Streets and pavements mirror the city. The main streets and the ring road are laid with a darker, denser asphalt, worn smooth where the wheels run, so they have a sheen on dry days too
void road(inout Srf s,float d){vec2 w=s.p.xz;float m=abs(s.p.y)<.012?majorAt(w):0.;MN=normalize(vec3(s.n.x*.14,1.,s.n.z*.14));if(m>0.){vec2 a=abs(w-(floor((w+369.)/82.+.5)*82.-369.));float x=min(a.x,a.y),t=smoothstep(.75,.25,abs(x-1.55))+smoothstep(.75,.25,abs(x-3.35)),g=noiseFar(w,.061,d).g;
  s.r=mix(s.r,clamp(s.r,.19,mix(.35,.27,smoothstep(8.,45.,d))-.06*t+.06*(g-.5)),m);s.a*=1.-.22*m;s.n=normalize(mix(s.n,vec3(0.,1.,0.),.45*m));}s.mir=smoothstep(.62,.26,s.r);}
void wetten(inout Srf s,float d){float w=uWx.x;if(s.p.y<-1.5||(uSelf>1.6&&uSelf<3.4&&d<uSelf))return;bool st=(abs(s.p.y)<.012||abs(s.p.y-.156)<.008)&&s.n.y>.75;if(st)road(s,d);if(w<0.)snowy(s,d,-w,abs(s.p.y)<.012?.4:0.);if(w<=0.)return;w*=dryless(s.p,s.n);if(w<=0.)return;
 float up=smoothstep(.55,.95,s.n.y),por=smoothstep(.12,.6,s.r)*(1.-s.m);
 if(up>0.){vec4 a=noiseFar(s.p.xz,.11,d),b=noiseFar(s.p.xz,.027,d);float hol=a.r*.6+b.r*.45+(noiseFar(s.p.xz,.73,d).b-.5)*.1-RELH*mix(.035,.13,smoothstep(12.,2.5,d)),low=smoothstep(.2,-.5,RELH),lv=mix(.78,st?.475:.505,w),pud=up*smoothstep(lv,lv+.085,hol)*smoothstep(.0,.35,por+.15);
  s.a*=mix(1.,st?.46:.56,w*por*up);s.a*=1.-.25*pud;s.r=mix(s.r,mix(min(s.r,(st?.15:.27)+.12*a.g+.16*max(RELH,0.)-.05*low),.045,pud),w*up);
  vec2 lean=(noiseFar(s.p.xz+vec2(uWind.z*.09,uWind.z*.05),.9,st?max(d,4.)*2.5:d).rg-.5)*(st?.010+.026*uWx.y:.012+.045*uWx.y);if(uWx.y>.02&&d<26.)lean+=rings(s.p.xz,uT)*.24*uWx.y*smoothstep(26.,9.,d);
  s.n=normalize(mix(s.n,vec3(lean.x*pud,1.,lean.y*pud),up*max(pud,.30+.35*low)*w));if(st){s.mir=mix(s.mir,1.,w);MN=normalize(mix(MN,vec3(lean.x,1.,lean.y),w*pud));}}
 float sd=(1.-up)*w;if(sd>0.){vec2 q=vec2(s.p.x+s.p.z,s.p.y);float run=noiseFar(vec2(q.x*2.2,q.y*.10+uT*.05*step(.02,uWx.y)),.5,d).g;s.a*=mix(1.,.70-.12*run,sd*por);s.r=mix(s.r,s.r*mix(.62,.34,smoothstep(.45,.7,run)),sd*por);}}
#else
// everything that is no ground: walls, people, cloth, hair, small bits. No puddles, no rings, no mirror, the same streaks
void wetten(inout Srf s,float d){float w=uWx.x;if(w==0.||s.p.y<-1.5||(uSelf>1.6&&uSelf<3.4&&d<uSelf))return;if(w<0.){snowy(s,d,-w,SNOWY);return;}w*=dryless(s.p,s.n);if(w<=0.)return;
 float up=smoothstep(.55,.95,s.n.y),por=smoothstep(.12,.6,s.r)*(1.-s.m),sd=1.-up,run=noiseFar(vec2((s.p.x+s.p.z)*2.2,s.p.y*.10+uT*.05*step(.02,uWx.y)),.5,d).g;
 s.a*=mix(1.,mix(.56,.70-.12*run,sd),por*w);s.r*=mix(1.,mix(.5,mix(.62,.34,smoothstep(.45,.7,run)),sd),max(por,up)*w);}
#endif
// drops that sit on glass and drops that run down it. p in metres; xy bends the surface, z is how much water is there
vec3 drops(vec2 p){vec3 o=vec3(0.);{vec2 q=p*24.,i=floor(q),h=h22(i),f=fract(q)-.5-(h-.5)*.5;float r=.10+.24*h.x,on=step(.42,h.y),d=length(f),m=smoothstep(r,r*.55,d)*on;o+=vec3(f/r*m,m);}
 {float cx=p.x*7.5,ic=floor(cx),h=h11(ic*7.31+2.),y=p.y*.5+uT*(.03+.20*h*uWx.y)+h*9.,fy=fract(y),iy=floor(y);float wob=(h11(iy+ic*3.7)-.5)*.5+sin(p.y*8.+h*6.)*.10;vec2 e=vec2((fract(cx)-.5-wob*.8)*.133,(fy-.14)*2.);float r=.013,d=length(e*vec2(1.,.45)),m=smoothstep(r,r*.5,d),tr=smoothstep(.006,.002,abs(e.x))*step(.14,fy)*smoothstep(.95,.2,fy);o+=vec3(e/r*m,m)+vec3(e.x*110.*tr,0.,tr*.45);}
 return vec3(clamp(o.xy,-1.,1.),clamp(o.z,0.,1.))*smoothstep(.0,.35,uWx.x);}
`;
