// Surface detail shared by every solid thing: grain, pores, grime, and the surface maps (normal, roughness and height for each kind of material)
import * as T from '../lib/three.module.min.js';
import { U } from './core.js';
import { SURF_LAYERS, surfTex } from '../tex.js';
// the sheets by name, the same numbers as S_CONCRETE and so on in the shader text
export const SURFS = { concrete: 0, plaster: 1, panel: 2, asphalt: 3, paving: 4, metalB: 5, metalP: 6, rubber: 7, plasticF: 8, fabric: 9, terrazzo: 10, roofing: 11, wear: 12 };
const flat = () => { const n = SURF_LAYERS.length, t = new T.DataArrayTexture(new Uint8Array(n * 4).fill(128), 1, 1, n); t.needsUpdate = true; return t; };
// a flat stand-in until the real sheets are there, so nothing looks broken. uSurfK: x how strong the relief is, y 1 where parallax is worth it (high and ultra)
U.uSurf ||= { value: null }; U.uSurf.value ||= flat(); U.uSurfK ||= { value: new T.Vector4(1, 0, 0, 0) };
// SURF_SIZE: tests on a slow software renderer may ask for small sheets
export const surfSize = (q) => globalThis.SURF_SIZE || ({ phone: 256, low: 512, medium: 512 })[q] || 1024;
let has = 0;
// Makes the sheets for a level (phone, low, medium, high, ultra) one at a time, for a loading bar. Does nothing when they are there already
export function* surfSteps(r, q) {
  U.uSurfK.value.y = q === 'high' || q === 'ultra' ? 1 : 0; const s = surfSize(q); if (s === has) return;
  const old = U.uSurf.value, G = r.getContext().guard, n = G?.count; let t = yield* surfTex(r, s); if (G && G.count > n) { t.dispose(); t = flat(); } // sheets made by a refused shader are empty: no relief is better
  U.uSurf.value = t; has = s; old?.dispose();
}
export function surfMaps(r, q) { for (const _ of surfSteps(r, q)); return U.uSurf.value; }
/* How to use the maps in a shader that has DETAIL in it
  Map m = surfAt(S_ASPHALT, q, SURF_M[S_ASPHALT]);   q: metres on the face, last number: metres for one repeat (SURF_M holds the size each was made for)
  m.n  tilt to add along the two directions of q:    n = bumped(n, m.n * k, an);     an = abs(face normal), same three faces as q in things.js
  m.r  roughness to ADD, about -.3 to .3, 0 is none: s.r = clamp(s.r + m.r * k, .04, 1.);   far away it carries the relief that got too small to see, so always use it together with m.n
  m.h  height from -.5 to .5, 0 is the middle:       s.a *= 1. + m.h * k;   asphalt, paving, terrazzo, roofing: the shade of the stone. wear: below 0 a crack, above 0 a repair
  surfAt    three reads, no visible repeat. surfNear one read, for phones and backgrounds.
  surfAtG and surfNearG take the slopes of q (dFdx, dFdy worked out before the first if): use them inside branches that change from pixel to pixel
  bumpedP is for things that turn and move: q can be any map, for example the place on the thing itself
  parallax moves q before the reads: vec2 q2 = parallax(S_ASPHALT, q, dFdx(q), dFdy(q), scale, vec3(dot(v,ax), dot(v,ay), dot(v,n)), depth in metres), v from the eye to the surface. Only acts near the eye on high and ultra */
const names = Object.entries(SURFS).map(([k, i]) => `S_${k.toUpperCase()}=${i}`).join(',');
export const SURF = `
precision mediump sampler2DArray;uniform sampler2DArray uSurf;uniform vec4 uSurfK;
const int ${names};
const float SURF_M[${SURF_LAYERS.length}]=float[${SURF_LAYERS.length}](${SURF_LAYERS.map((l) => l[1].toFixed(2)).join(',')});
struct Map{vec2 n;float r,h;};
Map mapOf(vec4 t,float w){float k=(1.-smoothstep(.04,.16,w))*uSurfK.x;return Map((t.rg*2.007874-1.007874)*k,t.b-.50196,(t.a-.50196)*k);}
Map surfNearG(int l,vec2 q,vec2 x,vec2 y,float m){m=1./m;x*=m;y*=m;return mapOf(textureGrad(uSurf,vec3(q*m,float(l)),x,y),sqrt(max(dot(x,x),dot(y,y))));}
Map surfNear(int l,vec2 q,float m){m=1./m;vec2 u=q*m,w=fwidth(u);return mapOf(texture(uSurf,vec3(u,float(l))),max(w.x,w.y));}
// where the two copies lie: boards and threads move by whole steps so that lines stay lines
vec2 surfOff(int l,float i){vec2 o=fract(sin(vec2(3.1,7.7)*i)*43.71);if(l==S_CONCRETE)o.y=floor(o.y*4.)*.25;else if(l==S_FABRIC)o=floor(o*20.)*.05;return o;}
// numbers of the two copies and how much the second counts. A copy only changes its place where it does not count
vec3 surfMix(vec2 u){float k=textureLod(uNoise,u*.083,2.).r*9.,h=floor(k*.5);return vec3(2.*floor(k*.5+.5),2.*h+1.,1.-abs(k-2.*h-1.));}
Map surfAtG(int l,vec2 q,vec2 x,vec2 y,float m){m=1./m;vec2 u=q*m;x*=m;y*=m;vec3 k=surfMix(u);vec4 a=textureGrad(uSurf,vec3(u+surfOff(l,k.x),float(l)),x,y),b=textureGrad(uSurf,vec3(u+surfOff(l,k.y),float(l)),x,y);
 // the higher copy wins, so stones do not fade through each other
 return mapOf(mix(a,b,smoothstep(.3,.7,k.z+(b.a-a.a)*.28)),sqrt(max(dot(x,x),dot(y,y))));}
Map surfAt(int l,vec2 q,float m){return surfAtG(l,q,dFdx(q),dFdy(q),m);}
vec3 bumped(vec3 n,vec2 t,vec3 an){return normalize(n+(an.y>.6?vec3(t.x,0.,t.y):an.x>.6?vec3(0.,t.y,t.x):vec3(t,0.)));}
vec3 bumpedP(vec3 n,vec2 t,vec3 px,vec3 py,vec2 x,vec2 y){float d=x.x*y.y-x.y*y.x;if(abs(d)<1e-14)return n;vec3 a=(px*y.y-py*x.y)/d,b=(py*x.x-px*y.x)/d;a/=max(length(a),.2);b/=max(length(b),.2);return normalize(n+a*t.x+b*t.y);}
#ifdef PHONE
#define parallax(l,q,x,y,m,v,d) (q)
#else
// x, y: slopes of q, worked out before the first if. A slope asked for inside a branch makes Direct3D run every branch around it for every pixel
vec2 parallax(int l,vec2 q,vec2 x,vec2 y,float m,vec3 v,float d){if(uSurfK.y<.5||d<=0.)return q;float lod=log2(max(length(abs(x)+abs(y))/m*float(textureSize(uSurf,0).x),1.));if(lod>3.5)return q;vec3 k=surfMix(q/m);d*=(1.-smoothstep(2.,3.5,lod))*smoothstep(0.,.25,abs(k.z-.5));vec2 o=surfOff(l,k.z>.5?k.y:k.x);
#ifdef ULTRA
 const int N=14;
#else
 const int N=8;
#endif
 vec2 st=-v.xy/min(v.z,-.18)*d;float s=1./float(N),h=1.,p=1.,t=1.;for(int j=0;j<N*uOne;j++){t=textureLod(uSurf,vec3((q+st*(1.-h))/m+o,float(l)),lod).a;if(t>=h)break;p=t;h-=s;}
 float a=t-h,b=h+s-p;h+=s*clamp(a/max(a+b,1e-4),0.,1.);return q+st*(1.-min(h,1.)) - st*.5;}
#endif
`;
// Fine grain for the strongest level: pores, hairlines and grime that show up close. It fades out through the smaller sizes of the picture
export const DETAIL = `
#ifdef ULTRA
uniform sampler2D uDetail;
vec2 grain(inout Srf s,vec2 q,vec2 x,vec2 y,float k){vec4 a=textureGrad(uDetail,q*1.25,x*1.25,y*1.25),b=textureGrad(uDetail,q*.31+.37,x*.31,y*.31),c=textureGrad(uDetail,q*.047+.11,x*.047,y*.047);float rough=smoothstep(.12,.55,s.r)*(1.-.75*s.m);k*=mix(.10,1.,rough);
 s.a*=1.+k*((a.b-.5)*.30+(b.b-.5)*.20);float g=smoothstep(.46,.74,c.a+(b.a-.5)*.35);s.a*=mix(vec3(1.),vec3(.86,.85,.83),g*k*.55);s.r=clamp(s.r+k*((.5-a.b)*.16+g*.08),.04,1.);return((a.rg-.5)*.62+(b.rg-.5)*.45)*k;}
#endif
${SURF}`;
