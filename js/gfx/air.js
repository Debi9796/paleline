import * as T from '../lib/three.module.min.js';
// Sky, cloth, sparks, dust, the objective beam
import { mk, MODEL } from './core.js';
import { ATMO } from './glsl.js';
import { DETAIL } from './surf.js';
import { CLOUDS } from './clouds.js';
// ---- sky dome
const SKY_V = `vec2 q=position.xy;vec3 d=vec3((q.x+projectionMatrix[2][0])/projectionMatrix[0][0],(q.y+projectionMatrix[2][1])/projectionMatrix[1][1],-1.);P=uCam+transpose(mat3(viewMatrix))*d*900.;N=vec3(0.,1.,0.);`;
const SKY = (dec) => `uniform sampler2D uSkyL;uniform vec4 uTwi;uniform vec3 uSunD,uMoonD;${CLOUDS(dec)}
vec3 skyL(vec3 d){float el=clamp(d.y,.02,1.);return ${dec ? 'dec(' : ''}textureLod(uSkyL,vec2(atan(d.z,d.x)/6.2831853+.5,sqrt(el)),0.).rgb${dec ? ')' : ''};}
void main(){vec3 d=normalize(vP-uCam);vec3 c=skyL(d);if(d.y<0.)c*=mix(1.,.6,smoothstep(-.06,-.4,d.y));float mu=dot(d,uSunD);vec3 disc=vec3(0.);
 if(d.y>.0){vec4 cl=cloudsAt(d);float clear=(1.-uWx.z);
  if(uNight>.02&&clear>0.){vec2 g=vec2(atan(d.z,d.x)*80.,d.y*120.);vec2 id=floor(g);float h=h21(id);vec2 f=fract(g)-.5-(h22(id)-.5)*.6;float st=step(.93,h)*smoothstep(.13,.0,length(f*vec2(max(.15,sqrt(1.-d.y*d.y)),1.)))*(.4+.6*sin(uT*2.+h*90.)*.3+.3);c+=vec3(.75,.85,1.)*st*uNight*.55*smoothstep(.02,.3,d.y)*clear;}
  float mm=dot(d,uMoonD);if(mm>.99955&&uNight>.02){float r=sqrt(max(0.,(1.-mm)/(1.-.99955)));vec3 mx=normalize(cross(uMoonD,vec3(0.,1.,0.))),my=cross(mx,uMoonD);vec2 p=vec2(dot(d,mx),dot(d,my))*22.;float t=texture(uNoise,p*.22+.3).r*.6+texture(uNoise,p*.6).g*.4;disc+=vec3(.92,.96,1.05)*(.55+.9*t)*smoothstep(1.,.93,r)*5.*uNight;}
  c+=vec3(.5,.62,.9)*uNight*(.10*pow(max(mm,0.),900.)+.05*pow(max(mm,0.),60.))*(1.-.7*uWx.z);
  if(mu>.99996)disc+=vec3(900.)*(1.-uNight)*vec3(1.,.93,.82)*smoothstep(-.03,.02,uSunD.y);c+=disc*cl.a*cl.a*clear;
  c=c*cl.a+cl.rgb+inside(d,cl);if(uPass<.5)c+=uWx.w*vec3(.55,.68,1.)*(.10+.30*pow(max(1.-d.y,0.),3.));}
 ${dec ? 'o0=vec4(enc(min(c,vec3(200.))),1.)' : 'both(vec4(min(c,vec3(200.)),1.),vec4(.5,.5,1.,0.))'};}`;
const SKY_FS = SKY(false), SKY_P = SKY(true).replace('uniform sampler2D uSkyL;', '');
export const sky = mk('sky', { vs: SKY_V, o: { sky: true, side: T.DoubleSide, shadow: false, dw: false }, fs: SKY_FS, pfs: SKY_P });
// ---- wingsuit, parachute, cloth. The wingsuit is latex and metal, smooth and shiny: vC.a says how much of it is metal
// Thin nylon: the sun behind it shines through in its own colour, seams stay darker, the weave shows close up. A sail has two skins, so the look for shade starts above them. vS: metres along the cloth (from uv where the maker gives them, else from the place on the thing)
const nylon = (s) => { const n = s.replace(/shadowAt\(s\.p.*?,d,uPass<\.5\)/, 'shadowAt(s.p+uSun*(nl<0.?.75:.05),nl<0.?-s.n:s.n,d,uPass<.5)').replace('(s.tr>0.?nw*nw:nlc)', '(s.tr>0.?thru(s,nl):vec3(nlc))').replace('(1.+s.tr)', '(s.tr*.5+.5)'); if (!n.includes('.75:.05') || !n.includes('thru(s,nl)')) throw new Error('nylon: the shared lighting has changed'); return n; };
export const cloth = mk('cloth', { vdecl: 'in vec4 aC;in vec4 aM;out vec4 vC;out vec3 vS;uniform float uFlap;', u: { uFlap: 0 }, vs: `mat4 M=modelMatrix;vec3 p=position;float f=sin(uT*31.+p.x*7.+p.z*9.)*.5+sin(uT*47.+p.z*13.)*.5;p+=normal*f*uFlap*aM.x;P=(M*vec4(p,1.)).xyz;N=normalize(mat3(M)*normal);vC=aC;vS=aM.x>0.?position:vec3(uv,-99.);`, o: { side: T.DoubleSide, light: nylon }, fs: `${DETAIL}in vec4 vC;in vec3 vS;void main(){Srf s=S0();s.p=vP;s.v=normalize(vP-uCam);vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;s.n=n;s.a=vC.rgb;s.r=.52;s.tr=1.62;s.rim=.8;
 bool sail=vS.z>-90.;if(!sail){s.tr=0.;s.rim=.5;s.r=mix(.2,.3,vC.a);}vec2 q=sail?vec2(atan(vS.x/4.02,(vS.y-2.7)/3.5)*3.7,vS.z):vS.xy,x=dFdx(q),y=dFdy(q);float w=max(length(x),length(y));
 if(w>0.&&sail){
  // rip-stop: a stronger thread every 8 mm both ways, and the weave between
  vec2 g=abs(fract(q*125.)-.5);float rs=smoothstep(.40,.47,max(g.x,g.y))*smoothstep(.0035,.0012,w);s.a*=1.-.10*rs;s.tr-=.12*rs;
#ifndef PHONE
  Map m=surfNearG(S_FABRIC,q,x,y,.03);s.n=bumpedP(s.n,m.n*.6,dFdx(vP),dFdy(vP),x,y);s.r=clamp(s.r+m.r*.4,.2,.9);
#endif
  // long soft wrinkles where the cloth is stretched
  vec3 k=texture(uNoise,sail?q*vec2(.9,.22):q*vec2(.55,1.9)).rgb-.5;s.n=normalize(s.n+k*.34);s.tr+=k.r*.25;
  // seams between the cells: doubled cloth lets less light through
  if(sail){float c=(atan(vS.x/4.025,vS.y-2.7+.30*.0)+1.18)/.18154,e=abs(fract(c+.5)-.5)*.65,d=smoothstep(.018+w,.012,e);s.tr-=.40*d;s.a*=1.-.18*d;}
 }
 s.m=sail?0.:.25+.7*vC.a;s.e=vec3(0.);s.ao=1.;float i;vec3 c=lit(s,i);put(c,s.n,s.r,i);}` });
// ---- sparks, dust, smoke, shards, tracers: camera-facing quads

// ---- objective beam and rings
export const beamOf = (col, a = 0) => mk('beam', { vdecl: 'out vec2 vUv;uniform vec3 uCol;', u: { uCol: new T.Vector3(...col), uA: a }, vs: `${MODEL}vUv=uv;`, o: { glass: true, side: T.DoubleSide }, fs: `in vec2 vUv;uniform vec3 uCol;uniform float uA;void main(){vec3 v=normalize(vP-uCam);float e=1.-abs(dot(normalize(vN),v));float s=.6+.4*sin(vUv.y*90.-uT*5.);o0=vec4(uCol*(.35+e*.9)*s*pow(1.-vUv.y,1.6)*1.4,uA*pow(1.-vUv.y,1.6));o0.rgb=enc(o0.rgb);O1(vec4(0.));}` });
export const beam = beamOf([1, 0.55, 0.1]);
export const ATM = ATMO;
