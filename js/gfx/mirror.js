// The mirror picture of the city in the streets. A second camera under the street looks up at the city; streets and pavements then show what it saw, softened by how rough they are.
// Shader side: s.mir says how much of a mirror a surface is (0 none), wetten() in wet.js sets it. mirrorIn swaps the light that would come from the cube picture (env) for the mirror picture
import * as T from '../lib/three.module.min.js';
import { clamp, smooth } from '../util.js';
const v4 = () => ({ value: new T.Vector4() });
// uMir: the picture, its alpha says how far behind the street the thing is (0 on it, 1 endlessly far). uMirM: from the world into the picture. uMirA: strength 0 to 1, looks per pixel, share of the height in use, height in pixels times zoom. uMirE: the eye under the street, one over the height in pixels
export const MIR = { uMir: { value: null }, uMirM: { value: new T.Matrix4() }, uMirA: v4(), uMirE: v4(), uMirH: { value: 0.02 } };
export const PLANE = 0.02; // height of the mirror: streets lie at 0, pavements at 0.155
// Stands in for the mirror picture where there is none (phone and low): the street lamps far down the road, each drawn out into a streak on wet or polished ground. Lamps close by already shine in lampAt
const FAR = `vec3 mirFar(Srf s,vec3 env,float d){float k=s.mir*(1.-smoothstep(120.,190.,d));if(k<=.01||uPass>.5||roomAt(s.p+vec3(0.,.05,0.))>=0)return env;
 float nv=max(-s.v.y,.03),F=fApprox(vec3(.04),max(s.r,.03),nv).x;env*=1.+.07*max(uWx.x,0.)*k*(1.-F)/F;if(uLamp<=0.)return env;vec3 R=reflect(s.v,MN);R.y=max(abs(R.y),.02);vec2 X=s.p.xz+R.xz*min(5.95/R.y,95.);vec3 t=normalize(vec3(s.v.x,0.,s.v.z)+vec3(1e-4,0.,0.));float a=max(s.r*s.r,.012),ax=a*1.4+.004,az=a*.8+.004;
 for(int i=0;i<2*uOne;i++){vec3 L=lampPos(vec3(X.x,0.,X.y),i),e=L-s.p;float l2=dot(e,e),w=smoothstep(500.,1100.,l2);if(w<=0.)continue;e*=inversesqrt(l2);vec3 h=normalize(e-s.v)-vec3(MN.x,0.,MN.z);float x=dot(h.xz,t.xz)/ax,z=(h.x*t.z-h.z*t.x)/az,D=1./(3.1416*ax*az*(1.+x*x+z*z)*(1.+x*x+z*z));float g=uLamp*lampOn(L)*54./(l2+8.)*D*.25/nv;w*=smoothstep(19.,5.,distance(X,L.xz))*exp(-l2*1.4e-4);env+=uLampC*g/(1.+g*.22)*w*k;}
 return env;}
`;
export const MIRROR = `#ifdef WIDE
${FAR}uniform sampler2D uMir;uniform mat4 uMirM;uniform vec4 uMirA,uMirE;uniform float uMirH;
// g: half the size of the look in picture heights, sideways and up. Its long shape is left to the graphics card
vec4 mirTap(vec3 X,vec2 g,out float in1){vec4 c=uMirM*vec4(X,1.);vec2 u=c.xy/max(c.w,1e-3)*.5+.5;vec2 e=max(vec2(0.),max(-u,u-vec2(1.,uMirA.z)));in1=c.w>0.?1.-smoothstep(.0,.12,max(e.x,e.y)):0.;return textureGrad(uMir,clamp(u,vec2(.002),vec2(.998,uMirA.z)),vec2(g.x,0.),vec2(0.,g.y));}
vec3 mirrorIn(Srf s,vec3 env,float d){if((s.p.y<-2.)!=(uMirH<-1.))return env;if(uMirA.y<.5)return mirFar(s,env,d);float k=s.mir*uMirA.x;if(k<=.003||uPass>.5||roomAt(s.p+vec3(0.,.05,0.))>=0)return env;
 // how far away the mirrored thing is: asked straight ahead first, then once more where the ripples send the look
 float w,D=max(distance(s.p,uMirE.xyz),.1),q=min(mirTap(s.p,vec2(4.*uMirE.w),w).a,.9985),a=s.r*s.r;vec3 R=reflect(s.v,MN);R.y=abs(R.y);float T1=min(D*q/(1.-q),2500.);q=min(mix(q,mirTap(s.p+R*T1,vec2(3.*uMirE.w),w).a,.7),.9985);T1=min(D*q/(1.-q),2500.);
 // rough ground spreads the look: far along the line of sight, little sideways, which draws every light out into a streak
 float nv=max(-s.v.y,.015),px=a*2.*q*uMirA.w,fh=px*max(nv,.05);int N=px<1.5?1:int(uMirA.y);float fv=N>1?px*1.7/float(N):px;vec2 l=vec2(max(fh*1.3,fv*.13),fv)*uMirE.w;
 vec3 t=normalize(vec3(s.v.x,0.,s.v.z)+vec3(1e-4,0.,0.)),b=vec3(-t.z,0.,t.x),o=vec3(0.);float j=ign(gl_FragCoord.xy,uFrame),j2=ign(gl_FragCoord.yx+17.3,uFrame+3.);
 for(int i=0;i<N;i++){vec3 n=MN;if(N>1){float u=(float(i)+j)/float(N),e=u*2.-1.,r=a*sign(e)*sqrt(abs(e)*.90/(1.-abs(e)*.90)),g=(fract(j2+float(i)*.618034)-.5)*2.;n=normalize(MN+t*r*(1.+.7*max(uWx.x,0.))+b*a*g*.7);}vec3 X=reflect(s.v,n);X.y=abs(X.y);vec3 c=mirTap(s.p+X*T1,l,w).rgb;o+=mix(env,c,w);}
 // a film of water throws back more than bare stone, most of all where you look down on it. fApprox is applied after this, so only the difference goes in here
 float F=fApprox(vec3(.04),max(s.r,.03),clamp(dot(s.n,-s.v),.02,1.)).x;return mix(env,o/float(N)*(1.+mix(.09,.13,max(uWx.x,0.))*(1.-F)/F),k);}
#endif
`;
export const MIRROR_P = `#ifdef WIDE
${FAR}vec3 mirrorIn(Srf s,vec3 env,float d){return mirFar(s,env,d);}
#endif
`;
// after the mirror camera: puts the haze between the street and the mirrored thing in, and notes how far away that thing is
const DONE_FS = `uniform sampler2D tC,uSkyL;uniform float uMirH;uniform mat4 uMI;uniform vec4 uMirE,uMist,uWx;uniform vec3 uAmbZ,uAmbH,uAmbB;uniform float uTop,uFog,uPy,uLampT;
void main(){vec2 u=vec2(vUv.x,min(vUv.y,uTop-.6*uPy));vec3 c=tx(tC,u).rgb;float d=tx(tD,u).r;vec2 e=vec2(u.x,u.y/uTop)*2.-1.;vec4 P=uMI*vec4(e,d*2.-1.,1.);vec3 X=P.xyz/P.w;bool far=d>=.9999995;vec4 Q=uMI*vec4(e,-1.,1.);vec3 wd=normalize(Q.xyz/Q.w-uMirE.xyz);if(wd.y<0.)wd=vec3(-wd.x,.001,-wd.z);
 float H=max(uMirH-uMirE.y,.02),h=max(X.y-uMirH,0.),q=far?.999:h/(h+H),D=H/max(wd.y,1e-3),L=far?900.:D*q/max(1.-q,1e-3),y=max(wd.y,0.)*L;
 vec3 fc=tx(uSkyL,vec2(atan(wd.z,wd.x)/6.2831853+.5,sqrt(clamp(wd.y,0.,1.)*.4+.02))).rgb;
 if(!far){float hd=wd.y>1e-3?(1.-exp(-y/62.))*62./wd.y:L,f=(hd*.00075+L*.00011)*uFog+((D+L)*(D+L)-D*D)*2.2e-7;c=mix(c,fc*.92+uWx.w*vec3(.30,.37,.52),1.-exp(-f));}else c=min(c,vec3(9.));
 float k=wd.y*uMist.y,m=uMist.x*.9*(k>1e-5?(1.-exp(-min(k*L,40.)))/k:L)+uMist.w*min(L,420.);vec3 al=mix((uAmbH*.6+uAmbZ*.4)*.17+uAmbB*.10,min(fc,vec3(6.)),.5);c=mix(c,al,1.-exp(-m));
 // the picture is too coarse for how bright a lamp or a brake light really is, so after dark lights get that back and leave long streaks
 c*=1.+6.*uLampT*smoothstep(2.6,7.,max(c.r,max(c.g,c.b)))*float(!far);if(any(isnan(c))||any(isinf(c)))c=vec3(0.);o0=vec4(clamp(c,0.,90.),q);}`;
// asks the graphics card whether any piece of mirror street is in sight at all. Nothing is painted
const probe = (fs) => new T.ShaderMaterial({ glslVersion: T.GLSL3, side: T.DoubleSide, colorWrite: false, depthWrite: false, uniforms: { uFar2: { value: 300 } }, vertexShader: 'out vec3 vP;void main(){vP=position-cameraPosition;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: `precision highp float;in vec3 vP;uniform float uFar2;layout(location=0) out vec4 o0;void main(){${fs}o0=vec4(1.);}` });
const flat = (R, y) => { const p = [], i = []; for (const [a, b, c, d] of R) { const n = p.length / 3; p.push(a, y, b, c, y, b, c, y, d, a, y, d); i.push(n, n + 1, n + 2, n, n + 2, n + 3); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setIndex(i); return g; };
const _p = new T.Vector3(), _q = new T.Vector4(), _pl = new T.Plane(), _up = new T.Vector3(0, 1, 0);
// one mirror serves both: the streets, or the sea when you are on it, over it, or look out from the edge of the land. (dx, dz): where you look
const SEA = -3, LANDS = [[-395, -395, 395, 395], [395, -109, 535, 109], [-535, -80, -395, 80]];
const shoreView = (p, dx, dz) => { const l = Math.hypot(dx, dz) || 1, on = (x, z) => LANDS.some(([a, b, c, d]) => x > a && x < c && z > b && z < d); return !on(p.x + (dx / l) * (9 + Math.max(0, p.y) * 1.2), p.z + (dz / l) * (9 + Math.max(0, p.y) * 1.2)); };
export class Mirror {
  // p: the pipeline. U: the shared uniforms. pass and rt: its makers of screen passes and pictures
  constructor(p, U, pass, rt) {
    this.p = p; this.U = U; this.rt = rt; this.cam = new T.PerspectiveCamera(); this.cam.matrixAutoUpdate = this.cam.matrixWorldAutoUpdate = false; this.cam.layers.set(3); this.k = 0; this.seen = -99; this.eye = new T.Vector3();
    this.done = pass(DONE_FS, { tD: null, tC: null, uMI: { value: new T.Matrix4() }, uMirE: MIR.uMirE, uMirH: MIR.uMirH, uSkyL: U.uSkyL, uMist: U.uMist, uWx: U.uWx, uAmbZ: U.uAmbZ, uAmbH: U.uAmbH, uAmbB: U.uAmbB, uFog: U.uFog, uLampT: U.uLampT, uTop: 1, uPy: 0.01 });
    const L = [-369, -123, 123, 369], E = 374; this.probe = new T.Mesh(flat([[-E, -E, E, E]], 0.17), probe('')); this.strips = flat(L.flatMap((x) => [[x - 5, -E, x + 5, E], [-E, x - 5, E, x + 5]]), 0.03); this.plain = this.probe.geometry; this.probe.frustumCulled = false; this.probe.material.fragmentShader = this.probe.material.fragmentShader.replace('void main(){', 'void main(){if(dot(vP,vP)>uFar2*uFar2)discard;'); this.ps = new T.Scene(); this.ps.add(this.probe);
  }
  get mats() { return [this.done, this.probe.material]; }
  size(W, H) { this.free(); const q = this.p.q.mir; if (!q) { MIR.uMirA.value.set(0, 0, 1, 1); MIR.uMir.value = null; return; } const w = Math.max(32, Math.round(W * q.s)), h = Math.max(32, Math.round(H * q.s)); this.raw = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: true }); this.raw.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType); this.out = this.rt(w, h, { anisotropy: Math.min(8, this.p.r.capabilities.getMaxAnisotropy()), generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }); MIR.uMir.value = this.out.texture; this.fresh = true; }
  free() { this.raw?.depthTexture.dispose(); this.raw?.dispose(); this.out?.dispose(); this.raw = this.out = null; }
  // which things are worth mirroring: what the cube picture shows, lamp posts and ledges, wheels, people. Never roofs (nobody sees them from below), the street itself, rungs, cables or your own hands
  pick(scene, people) {
    const body = new Set(people); scene.traverse((o) => { if (!o.isMesh || o.layers.mask & 8) return; const u = o.userData, m = o.layers.mask; if (o.renderOrder === 2 || u.phone || u.near) return; if (!(m & 4 || u.trim || body.has(o) || (o.isInstancedMesh && m & 2 && !o.frustumCulled))) return;
      if (u.roof === undefined) { const n = o.geometry.attributes.normal; let up = m & 4 && !o.isInstancedMesh && !u.clutter && !o.geometry.isInstancedBufferGeometry && n?.array?.length > 0 && o.renderOrder === 0; for (let i = 0; up && i < n.count; i++) if (n.getY(i) < 0.9) up = false; u.roof = !!up; } if (!u.roof) o.layers.enable(3); });
  }
  // the answer to the question asked some frames ago
  ask(gl) {
    const f = this.p.frame; if (!gl.createQuery) { this.seen = f; return; } if (this.wait) { if (!gl.getQueryParameter(this.query, gl.QUERY_RESULT_AVAILABLE)) { if (f - this.asked > 30) this.seen = f; return; } if (gl.getQueryParameter(this.query, gl.QUERY_RESULT)) this.seen = f; this.wait = false; }
  }
  // after the main pass, while its depth is still in place
  look(target) {
    const p = this.p, r = p.r, gl = r.getContext(); if (!p.q.mir || !this.want || this.wait || !gl.createQuery) return; this.query ||= gl.createQuery(); const wet = this.U.uWx.value.x > 0.02; this.probe.geometry = wet ? this.plain : this.strips; this.probe.material.uniforms.uFar2.value = wet ? 420 : 300;
    r.setRenderTarget(target); gl.beginQuery(gl.ANY_SAMPLES_PASSED, this.query); r.render(this.ps, p.cam); gl.endQuery(gl.ANY_SAMPLES_PASSED); this.wait = true; this.asked = p.frame;
  }
  // draws the picture when it is needed. dt in seconds; cut: the view has jumped
  draw(dt, casters, cut) {
    const p = this.p, q = p.q.mir, U = this.U, A = MIR.uMirA.value; if (!q || !this.out) { A.x = 0; return; } const r = p.r, src = p.cam, E = src.matrixWorld.elements, P0 = src.projectionMatrix.elements, wet = Math.max(0, U.uWx.value.x), y = src.position.y, sea = shoreView(src.position, -E[8], -E[10]) && y > SEA + 0.1, PL = sea ? SEA : PLANE; if (PL !== MIR.uMirH.value) { MIR.uMirH.value = PL; cut = true; }
    // from high up the streets are only seen steeply, where they mirror least. Wet streets keep their mirror for longer
    const high = sea ? 1 - smooth(90, 140, y) : 1 - smooth(18 + 30 * wet, 36 + 40 * wet, y); this.ask(r.getContext());
    // how high the street reaches in the picture: up to the horizon
    let top = 1; if (E[5] > 0.2) { top = -9; for (const s of [-1, 1]) top = Math.max(top, ((E[9] - (E[1] * s) / P0[0]) / E[5]) * P0[5]); top = clamp(top * 0.5 + 0.5 + 0.02); }
    this.want = high > 0.01 && top > 0.03 && y > PL + 0.05; if (cut || p.warming || sea) this.seen = p.frame; const on = this.want && p.frame - this.seen < 8 ? 1 : 0; this.k = cut ? on : clamp(this.k + (on ? dt / 0.2 : -dt / 0.25)); A.x = p.warming ? 1 : this.k * high; if (A.x <= 0) { this.fresh = true; return; }
    const every = (y > 9 ? Math.max(2, q.n) : q.n) + p.thrift; if (!this.fresh && !cut && p.frame % every !== every - 1) return; /* the frames between those of the middle shadow map */ this.fresh = false; this.runs = (this.runs || 0) + 1;
    const c = this.cam, W = this.raw.width, H = this.raw.height, h = Math.max(4, Math.min(H, Math.ceil(top * H))), f = h / H, M = c.matrixWorld.elements;
    for (let i = 0; i < 16; i++) M[i] = E[i]; M[0] *= -1; M[2] *= -1; M[5] *= -1; M[9] *= -1; M[13] = 2 * PL - E[13]; c.matrixWorldInverse.copy(c.matrixWorld).invert(); this.eye.set(M[12], M[13], M[14]); MIR.uMirE.value.set(M[12], M[13], M[14], 1 / H);
    // moved by less than a pixel each frame, so the blending of frames smooths this picture too
    const i = (p.frame % 8) + 1, P = c.projectionMatrix.copy(src.projectionMatrix), e = P.elements, hal = (n, b) => { let f = 1, q = 0; while (n > 0) { f /= b; q += f * (n % b); n = Math.floor(n / b); } return q; }; e[8] += ((hal(i, 2) - 0.5) * 2) / W; e[9] += ((hal(i, 3) - 0.5) * 2) / H; MIR.uMirM.value.multiplyMatrices(P, c.matrixWorldInverse);
    // only the rows below the horizon are drawn
    e[5] /= f; e[9] = (e[9] - (1 - f)) / f; this.clip(c); c.projectionMatrixInverse.copy(P).invert(); A.y = q.looks; A.z = f - 0.6 / H; A.w = H * 0.5 * P0[5];
    // small things far away, and people beyond forty metres, are left out
    p.hidePeople(c, q.peds); if (!p.warming) for (const o of p.people) if (o.visible && o.userData.away < 1.3) p.hide(o); if (!p.warming) for (const o of casters) if (o.visible && ((o.userData.trim && o.userData.away > q.trim) || (o.userData.clutter && o.userData.away > q.clutter) || (o.userData.slab && o.userData.away > q.reach))) p.hide(o); p.lod(casters, 2.2 / (P0[5] * H), 0, q.reach); p.coarse(casters, 12);
    const cam = U.uCam.value; _p.copy(cam); cam.copy(this.eye); U.uPass.value = 1; this.raw.viewport.set(0, 0, W, h); r.setRenderTarget(this.raw); r.setClearColor(0, 1); r.clear(true, true, false); r.render(p.scene, c); U.uPass.value = 0; cam.copy(_p); p.showAll();
    const u = this.done.uniforms; u.tC.value = this.raw.texture; u.tD.value = this.raw.depthTexture; u.uMI.value.multiplyMatrices(P, c.matrixWorldInverse).invert(); u.uTop.value = f; u.uPy.value = 1 / H; p.go(this.done, this.out);
  }
  // tilts the near side of the view onto the street, so nothing below it is drawn
  clip(c) { _pl.setFromNormalAndCoplanarPoint(_up, _p.set(0, MIR.uMirH.value, 0)).applyMatrix4(c.matrixWorldInverse); const e = c.projectionMatrix.elements, n = _pl.normal; _q.set((Math.sign(n.x) + e[8]) / e[0], (Math.sign(n.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); const k = 2 / (n.x * _q.x + n.y * _q.y + n.z * _q.z + _pl.constant * _q.w); e[2] = n.x * k; e[6] = n.y * k; e[10] = n.z * k + 1; e[14] = _pl.constant * k; }
}
