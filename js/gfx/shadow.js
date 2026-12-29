// The sun's shadows. SHADOW: full version, three maps. SHADOW_P: phones, two maps. shadowAt(place, normal, distance, soft) gives 0 dark to 1 lit.
// A shadow is sharp where the thing touches the ground and gets softer with the distance to whatever casts it, because the sun is a disc and not a point.
// The strong levels first look into a small picture of the nearest thing in every direction (Blockers, below) to find out how far away that is
import * as T from '../lib/three.module.min.js';
const TILE = 1024;
export const SHADOW = `float shTap(int c,vec3 q){return c==0?textureLod(uSh0,q,0.):c==1?textureLod(uSh1,q,0.):textureLod(uSh2,q,0.);}
#ifdef SHB
uniform sampler2D uShB;
#ifdef ULTRA
#define NB 14
#define NF 16
#else
#define NB 9
#define NF 9
#endif
#endif
// the finest map that holds the place, q: where it lies in it. lim: how near to the border each map may be used
int shMap(vec3 p,vec2 lim,out vec3 q){int c=0;for(;c<3*uOne;c++){q=(uShM[c]*vec4(p,1.)).xyz;vec3 e=abs(q*2.-1.);if(e.z<1.&&max(e.x,e.y)<(c==2?lim.y:lim.x))break;}return c;}
float shTx(int c){return uShR[c]/float(c==0?textureSize(uSh0,0).x:c==1?textureSize(uSh1,0).x:textureSize(uSh2,0).x);}
// one look, hard edge: for what is seen in a mirror, light that comes back from water, the sun on the floor of a room behind glass
float shOne(vec3 p,vec3 n){vec3 q;int c=shMap(p,vec2(.94,1.),q);if(c>2)return 1.;float tx=shTx(c);q+=mat3(uShM[c])*n*(tx*1.9+.004);q.z-=tx*.5/(c==2?1120.:640.);return shTap(c,q);}
// uOne is always 1. The compiler cannot know that, so it keeps the loops as loops. Unrolled and pasted into every material they were a third of all shader work
float shadowAt(vec3 p,vec3 n,float d,bool soft){if(d>uShS.z)return 1.;float a=ign(gl_FragCoord.xy,uFrame),b=ign(gl_FragCoord.yx+vec2(31.7,11.3),uFrame);
 // along the border of a map the pixels take turns between it and the next one, so there is no line where one ends
 vec3 q;int c=shMap(p,vec2(soft?.96-.16*b:.94,1.),q);if(c>2)return 1.;
 float W=uShR[c],Z=c==2?1120.:640.,tx=shTx(c),nl=max(dot(n,uSun),.12);vec3 m=mat3(uShM[c])*n;q+=m*(tx*1.9+.004);q.z-=tx*.5/Z;if(!soft)return shTap(c,q);
 // G: how the depth of the surface itself changes across the map, so a tilted surface never shades itself however wide the look around
 vec2 G=m.xy*W*W/(nl*Z);float gl=length(G)*Z/W;if(gl>7.)G*=7./gl;gl=min(gl,7.);float s=0.,r;int n9=6;a*=6.2831853;
#ifdef SHB
 if(uShS.w>0.){float cap=c==0?.60:c==1?.62:1.1,cell=W/float(textureSize(uShB,0).y),D=0.,w=0.,k=0.,f=0.,ar=0.,z0=cell*(gl+.4)/Z;
  vec2 sd=vec2(0.);for(int i=0;i<NB*uOne;i++){float t=(float(i)+b)/float(NB),h=a+float(i)*2.3999632,ro=t*t*cap;vec2 o=vec2(cos(h),sin(h))*ro/W;vec4 v=textureLod(uShB,(vec2(float(c),0.)+clamp(q.xy+o,.0005,.9995))*vec2(1./3.,1.),0.);float g=(q.z+dot(G,o)-z0-dot(v.rgb,vec3(1.,1./255.,1./65025.)))*Z;if(g>0.){k+=1.;f+=v.a;ar+=t*t*t;sd+=vec2(cos(h),sin(h))*t*t*t;if(ro<g*uShS.w+tx){D+=g;w+=1.;}}}
  if(k<.5)return 1.;if(f>float(NB)-.5)return 0.;
  // wider with distance, but never without end. Thin things far up, like cables, cover a little of the circle and not just one side of it (ar, sd). They would fade away, so they get less
  r=w>0.?cap*(1.-exp(-D/w*uShS.w/cap))*mix(.14,1.,smoothstep(.32,.68,(ar+1.2*length(sd))*4./float(NB))):0.;r=max(r,tx*1.4);q.z-=r*.15/Z;r/=W;
  n9=NF;}
 else
#endif
 // without that picture: two looks ask for something far up, then six take the narrow, middle or wide circle
 {vec2 o=vec2(cos(a),sin(a));r=shTap(c,vec3(q.xy+o*.14/W,q.z-14./Z))<.5?.27:shTap(c,vec3(q.xy-o*.05/W,q.z-2.5/Z))<.5?.10:.03;r=max(r,tx*1.5);q.z-=r*.15/Z;r/=W;}
 for(int i=0;i<n9*uOne;i++){float h=a+float(i)*2.3999632;vec2 o=vec2(cos(h),sin(h))*sqrt((float(i)+b)/float(n9))*r;s+=shTap(c,vec3(q.xy+o,q.z+dot(G,o)));}return s/float(n9);}
`;
export const SHADOW_P = `float shOne(vec3 p,vec3 n){vec3 q=(uShM[0]*vec4(p+n*.07,1.)).xyz;vec2 e=abs(q.xy*2.-1.);if(max(e.x,e.y)<.95)return textureLod(uSh0,q,0.);q=(uShM[1]*vec4(p+n*.50,1.)).xyz;return any(lessThan(q,vec3(.002)))||any(greaterThan(q,vec3(.998)))?1.:textureLod(uSh1,q,0.);}
// at most four looks, turned a little every frame; the frame blend makes a smooth edge of them. The first asks if the shadow comes from far up: then the edge is wide
float shadowAt(vec3 p,vec3 n,float d,bool soft){if(d>uShS.z)return 1.;float a=ign(gl_FragCoord.xy,uFrame);vec3 q=(uShM[0]*vec4(p+n*.07,1.)).xyz;vec2 e=abs(q.xy*2.-1.),o;bool near=max(e.x,e.y)<(soft?.97-.12*a:.95);if(!near){q=(uShM[1]*vec4(p+n*.50,1.)).xyz;if(any(lessThan(q,vec3(.002)))||any(greaterThan(q,vec3(.998))))return 1.;}
 if(!soft)return near?textureLod(uSh0,q,0.):textureLod(uSh1,q,0.);float s=0.;a*=6.2831853;o=vec2(cos(a),sin(a));
 if(!near){o*=.0019;return .5*(textureLod(uSh1,vec3(q.xy+o,q.z),0.)+textureLod(uSh1,vec3(q.xy-o,q.z),0.));}
 float r=textureLod(uSh0,vec3(q.xy+o.yx*.0030,q.z-.012),0.)<.5?.0075:.0014;q.z-=r*.02;for(int i=0;i<3;i++){float h=a+float(i)*2.0943951;s+=textureLod(uSh0,vec3(q.xy+vec2(cos(h),sin(h))*r*(.45+.275*float(i)),q.z),0.);}return s/3.;}
`;
// A small picture beside the shadow maps, one square per map: every point holds the nearest thing in a few points of the big map (red, green, blue: how deep) and whether they are all covered by it (alpha)
const _FS = (n) => `precision highp float;precision highp int;precision highp sampler2D;uniform sampler2D tS;layout(location=0) out vec4 o0;uniform float uX,uFlat;
void main(){ivec2 g=ivec2(gl_FragCoord.xy-vec2(uX,0.))*${n};float a=1.,b=0.;for(int i=0;i<${n};i++)for(int j=0;j<${n};j++){float d=texelFetch(tS,g+ivec2(i,j),0).r;a=min(a,d);b=max(b,d);}vec3 e=fract(min(a,.9999999)*vec3(1.,255.,65025.));e.xy-=e.yz/255.;o0=vec4(e,b<1.&&b-a<uFlat?1.:0.);}`;
export class Blockers {
  constructor(p) { this.p = p; this.t = new T.WebGLRenderTarget(TILE * 3, TILE, { type: T.UnsignedByteType, format: T.RGBAFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false, generateMipmaps: false }); this.m = {}; this.texture = this.t.texture; }
  // turn the comparing sampler of a shadow map into a plain one for a moment, and back
  raw(tex, on) { const r = this.p.r, gl = r.getContext(), f = on ? gl.NEAREST : gl.LINEAR, w = r.properties.get(tex).__webglTexture; if (!w) return false; r.state.activeTexture(gl.TEXTURE0); r.state.bindTexture(gl.TEXTURE_2D, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, on ? gl.NONE : gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); return true; }
  // call right after shadow map c has been drawn
  update(c) {
    const p = this.p, map = p.sh[c], tex = map.depthTexture, n = Math.max(1, Math.round(map.width / TILE)), m = (this.m[n] ||= new T.ShaderMaterial({ name: 'blockers', glslVersion: T.GLSL3, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: _FS(n), uniforms: { tS: { value: null }, uX: { value: 0 }, uFlat: { value: 0.002 } }, depthTest: false, depthWrite: false }));
    if (!this.raw(tex, true)) return; m.uniforms.tS.value = tex; m.uniforms.uX.value = c * TILE; this.t.viewport.set(c * TILE, 0, TILE, TILE); p.go(m, this.t); this.raw(tex, false); m.uniforms.tS.value = null;
  }
  dispose() { this.t.dispose(); for (const k in this.m) this.m[k].dispose(); }
}
// How wide the sun counts, as the sideways reach per metre of distance. The real sun is 0.0047. Wider when it is low and when clouds draw in front of it
export const sunSize = (y, cloud) => 0.020 * (1 + 0.4 * Math.max(0, 1 - y / 0.45)) * (1 + 0.8 * cloud);
