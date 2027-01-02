// The picture for phones: two small shadow maps, one main pass, light shafts at a quarter of the size, one pass that blends frames, a short glow chain and one last pass to the screen.
// Every target is cleared before it is drawn, so the chip never has to fetch old pixels back from memory.
import { Movers } from './blur.js';
import * as T from '../lib/three.module.min.js';
import { U } from './mats.js';
import { PACK } from './glsl.js';
import { finalPhone } from './final.js';
import { VOL_P, volUniforms, pickLamps } from './fog.js';
const _x = new T.Vector3(), _y = new T.Vector3(), _z = new T.Vector3(), _d = new T.Vector3(), _c = new T.Vector3(), _m = new T.Matrix4();
const HALF_BOX = new T.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
const RADIUS = [20, 150]; // half the width of the ground each shadow map covers
const NEAR_BODY = 9; // people closer than this keep their full shape

// picture formats from fastest to safest: small floats, half floats, then plain numbers with the light squeezed in
const FORMATS = [
  { format: T.RGBFormat, type: T.UnsignedInt101111Type },
  { format: T.RGBAFormat, type: T.HalfFloatType },
  { format: T.RGBAFormat, type: 'UNSIGNED_INT_2_10_10_10_REV', internalFormat: 'RGB10_A2', ldr: true },
  { format: T.RGBAFormat, type: T.UnsignedByteType, ldr: true }];
export function pickFormats(r, rt, from = 0) {
  const gl = r.getContext(), old = r.getRenderTarget();
  const works = ({ ldr, ...o }) => { const t = rt(4, 4, o); let ok = false; try { r.setRenderTarget(t); while (gl.getError()); ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; } catch {} t.dispose(); return ok; };
  const list = FORMATS.slice(from).filter(works); r.setRenderTarget(old); const light = list[0] || FORMATS[3], ldr = !!light.ldr, strip = ({ ldr: _, ...o }) => o;
  return { ldr, light: strip(light), alpha: strip(ldr ? FORMATS[3] : FORMATS[1]), history: strip(ldr ? light : FORMATS[1]) };
}

export class PhoneKit {
  constructor(p, { pass, rt, SKY_FS, EXP_FS }) {
    this.p = p; this.rt = rt; this.pa = new T.Vector2(); this.fmt = pickFormats(p.r, rt, p.formatFrom || 0); const C = p.C, own = (fs, u) => pass(fs, u, (this.fmt.ldr ? '#define LDR\n' : '') + PACK);
    this.sky = rt(128, 64, { ...this.fmt.light, wrapS: T.RepeatWrapping }); this.exp = [0, 1].map(() => rt(1, 1, { ...this.fmt.alpha, minFilter: T.NearestFilter, magFilter: T.NearestFilter }));
    this.mSky = own(SKY_FS, { uTwi: U.uTwi, uSunD: U.uSunD, uMoonD: U.uMoonD, uNight: U.uNight, uAmbZ: U.uAmbZ, uAmbH: U.uAmbH, uWx: U.uWx });
    // light shafts, fog and lamp glow in one go: ten steps along each ray
    this.mVol = own(VOL_P, { ...C, ...volUniforms(), uDust: p.dust });
    // contact shade at half the size: eight looks around each spot in a pattern that repeats every four pixels, which the next pass averages away. Green keeps the distance
    this.mAO = own(`uniform vec2 uPx;void main(){vec2 sz=1./uPx,v0=(floor(vUv*sz)+.5)*uPx;float d=tx(tD,v0).r;if(d>=.9999995){o0=vec4(1.);return;}vec3 p=vpos(v0,d);if(-p.z>70.){o0=vec4(1.,1.,0.,1.);return;}
vec2 a=vec2(uPx.x,0.),b=vec2(0.,uPx.y);vec3 x1=vpos(v0+a,tx(tD,v0+a).r)-p,x0=p-vpos(v0-a,tx(tD,v0-a).r),y1=vpos(v0+b,tx(tD,v0+b).r)-p,y0=p-vpos(v0-b,tx(tD,v0-b).r);vec3 n=normalize(cross(abs(x1.z)<abs(x0.z)?x1:x0,abs(y1.z)<abs(y0.z)?y1:y0));
ivec2 g=ivec2(gl_FragCoord.xy)&3;float k0=(float((g.x*5+g.y*11+((g.x&g.y)<<1))&15)+.5)/16.,r=clamp(.9*uP[1][1]/(-p.z),.012,.30),s=0.;for(int i=0;i<8;i++){float t=(float(i)+k0)/8.,q=(float(i)+k0)*2.3999632;vec2 u=(floor((v0+vec2(cos(q)*uP[0][0]/uP[1][1],sin(q))*r*.5*t)*sz)+.5)*uPx;vec3 w=vpos(u,tx(tD,u).r)-p;float l=length(w)+1e-4;s+=max(dot(n,w)/l-.12,0.)*clamp(1.6-l/1.5,0.,1.);}
o0=vec4(clamp(1.-s*.235,0.,1.),sqrt(-p.z/70.),0.,1.);}`, { ...C, uPx: new T.Vector2() });
    this.mSoft = own(`uniform sampler2D tA;uniform vec2 uPx;void main(){float d0=linz(tx(tD,vUv).r);vec4 s=vec4(0.);float w=0.;for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec2 u=vUv+vec2(i,j)*uPx*1.34;float k=exp(-abs(linz(tx(tD,u).r)-d0)/(d0*.05+.05));vec4 c=tx(tA,u);s+=vec4(dec(c.rgb),c.a)*k;w+=k;}s/=w;o0=vec4(enc(s.rgb),s.a);}`, { ...C, tA: null, uPx: new T.Vector2() });
    // adds the shafts and blends with the frame before, which also takes care of jagged edges
    this.mMix = own(`uniform sampler2D tC,tH,tV,tA,tO;uniform float uObj;uniform vec3 uAmbZ,uAmbH;uniform vec2 uPa;uniform mat4 uPrev;uniform vec2 uPx;uniform float uReset;vec3 sq(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}vec3 un(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),4e-3);}
// contact shade falls on light from the sky only: a spot much brighter than that stands in the sun or under a lamp
vec3 shade(vec3 c,float ao,float am){return c*mix(ao,1.,smoothstep(1.5,4.,dot(c,vec3(.3,.59,.11))/am));}
void main(){vec4 v=tx(tV,vUv);v.rgb=dec(v.rgb);float z9=sqrt(min(linz(tx(tD,vUv).r),70.)/70.),ao=0.,aw=1e-3,am=dot(uAmbZ+uAmbH,vec3(.02,.04,.01))+1e-3;vec2 ab=(floor(vUv/uPa-.5)+1.)*uPa;for(int i=0;i<4;i++){vec2 q=tx(tA,ab+uPa*(vec2(i&1,i>>1)*2.-1.)).rg;float k=max(0.,1.-abs(q.g-z9)*28.)+1e-3;ao+=q.r*k;aw+=k;}ao=(ao+1e-3)/aw;ao*=ao;
#define S(o) sq(min(shade(dec(tx(tC,vUv+uPx*o).rgb),ao,am),vec3(200.))*v.a+v.rgb)
vec3 c0=S(vec2(0.)),a=S(vec2(1.,0.)),b=S(vec2(-1.,0.)),c=S(vec2(0.,1.)),d=S(vec2(0.,-1.));if(!(dot(c0,vec3(1.))<9.))c0=vec3(0.);
float z=tx(tD,vUv).r;z=min(z,min(tx(tD,vUv+uPx).r,tx(tD,vUv-uPx).r));float lz=linz(z);vec2 pu=vUv;if(lz>1.15){vec4 w=uIV*vec4(vpos(vUv,min(z,.9999995)),1.),q=uPrev*w;pu=q.xy/q.w*.5+.5;}if(uObj>.5){vec4 o=tx(tO,vUv);if(o.b>.5)pu=vUv-(o.rg*2.-1.)*.04;}
if(uReset>.5||any(lessThan(pu,vec2(0.)))||any(greaterThan(pu,vec2(1.)))){o0=vec4(enc(un(c0)),1.);return;}
vec3 lo=min(c0,min(min(a,b),min(c,d))),hi=max(c0,max(max(a,b),max(c,d))),m=(c0+a+b+c+d)*.2;lo=mix(lo,m,.12);hi=mix(hi,m,.12);vec3 h=clamp(sq(dec(tx(tH,pu).rgb)),lo,hi);float mv=length((pu-vUv)/uPx),k=lz<1.15?.4:mix(.11,.26,clamp(mv*.08,0.,1.));vec3 o=mix(h,c0,k);if(!(dot(o,vec3(1.))<9.))o=c0;o0=vec4(enc(un(o)),1.);}`, { ...C, tC: null, tH: null, tV: null, tA: null, tO: null, uObj: 0, uPa: new T.Vector2(), uAmbZ: U.uAmbZ, uAmbH: U.uAmbH, uPrev: { value: p.prevVP }, uPx: new T.Vector2(), uReset: 1 });
    this.mDown = own(`uniform sampler2D tC;uniform vec2 uPx;uniform float uFirst;vec3 s(vec2 o){vec3 c=dec(tx(tC,vUv+o*uPx).rgb);return uFirst>.5?c/(1.+dot(c,vec3(.3))*.08):c;}void main(){o0=vec4(enc((s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.25),1.);}`, { tC: null, uPx: new T.Vector2(), uFirst: 0 });
    this.mUp = own(`uniform sampler2D tC,tB;uniform vec2 uPx;vec3 s(vec2 o){return dec(tx(tC,vUv+o*uPx).rgb);}void main(){o0=vec4(enc(dec(tx(tB,vUv).rgb)+(s(vec2(-.7,-.7))+s(vec2(.7,-.7))+s(vec2(-.7,.7))+s(vec2(.7,.7)))*.2125),1.);}`, { tC: null, tB: null, uPx: new T.Vector2() });
    const E = `#ifdef LDR\n#define readE(t) (dot(texelFetch(t,ivec2(0),0).rg,vec2(65280.,255.)/65535.)*4.)\n#define showE(e,L) o0=vec4(floor(clamp((e)*.25,0.,1.)*255.99)/255.,fract(clamp((e)*.25,0.,1.)*255.99),0.,1.)\n#else\n#define readE(t) texelFetch(t,ivec2(0),0).r\n#define showE(e,L) o0=vec4(e,L,0.,1.)\n#endif\n`; this.pack = (this.fmt.ldr ? '#define LDR\n' : '') + E;
    this.mExp = own(E + EXP_FS, { uTwi: U.uTwi, uWx: U.uWx, tC: null, tP: null, uDt: 0.016, uNight: U.uNight, uPow: U.uPow, uReset: 1 });
    this.mFinal = finalPhone(own, C); this.move = new Movers(p, own, C, true);
    // the exposure is one number, so it is read once per corner instead of once per pixel
    this.mFinal.vertexShader = `precision highp float;precision highp sampler2D;out vec2 vUv;uniform sampler2D tE;flat out float vE;\n${this.fmt.ldr ? '#define LDR\n' : ''}${E}void main(){vUv=uv;vE=readE(tE);gl_Position=vec4(position.xy,0.,1.);}`;
    this.shaders = [this.mSky, this.mAO, this.mVol, this.mSoft, this.mMix, this.mDown, this.mUp, this.mExp, this.mFinal, this.move.m, this.move.trail];
  }
  // shadow maps and the reflection cube, made by the pipeline when this level is switched on
  shadowMap(S) { const t = new T.WebGLRenderTarget(S, S, { depthBuffer: true, minFilter: T.NearestFilter, magFilter: T.NearestFilter, format: T.RedFormat, type: T.UnsignedByteType }); t.depthTexture = new T.DepthTexture(S, S, T.UnsignedShortType); t.depthTexture.compareFunction = T.LessEqualCompare; t.depthTexture.minFilter = t.depthTexture.magFilter = T.LinearFilter; return t; }
  free() { for (const k of ['main', 'vol', 'vol2', 'ao', 'obj', 'out']) { this[k]?.dispose(); this[k] = null; } for (const k of ['hist', 'bl', 'bu']) { this[k]?.forEach((t) => t.dispose()); this[k] = null; } }
  size(W, H) {
    this.free(); const { light, alpha, history } = this.fmt, rt = this.rt, q = (n) => Math.max(4, Math.ceil(n));
    this.main = rt(W, H, { ...light, depthBuffer: true }); this.main.depthTexture = new T.DepthTexture(W, H, T.UnsignedIntType);
    this.vol = rt(q(W / 4), q(H / 4), alpha); this.vol2 = rt(q(W / 4), q(H / 4), alpha); this.ao = rt(q(W / 2), q(H / 2), { format: T.RGFormat, type: T.UnsignedByteType }); this.hist = [rt(W, H, history), rt(W, H, history)]; if (this.p.q.desk) { this.obj = rt(q(W / 2), q(H / 2), { format: T.RGBAFormat, type: T.UnsignedByteType }); this.out = rt(W, H, history); }
    this.bl = [4, 8, 16, 32].map((n) => rt(q(W / n), q(H / n), light)); this.bu = [4, 8, 16].map((n) => rt(q(W / n), q(H / n), light));
  }
  go(m, t, o) { const p = this.p; if (o) for (const k in o) { const u = m.uniforms[k]; u.value?.isVector2 ? u.value.copy(o[k]) : (u.value = o[k]); } p.quad.material = m; p.r.setRenderTarget(t); p.r.clear(true, !t, false); p.r.render(p.qs, p.qc); }
  px(t) { return (this._px ||= new T.Vector2()).set(1 / t.width, 1 / t.height); }
  simplify(o) { const low = o.geometry.userData.low; if (low) { (this.swapped ||= []).push(o, o.geometry); o.geometry = low; } }
  restore() { const s = this.swapped; if (!s) return; for (let i = 0; i < s.length; i += 2) s[i].geometry = s[i + 1]; s.length = 0; }
  shadow(c, casters) {
    const p = this.p, cam = p.cam, r = p.r, gl = r.getContext(), z = _z.copy(U.uSun.value).normalize(), x = _x.set(0, 1, 0).cross(z).normalize(), y = _y.crossVectors(z, x), dir = cam.getWorldDirection(_d), R0 = RADIUS[c], S = p.q.shadow, mats = (this.mats ||= []);
    const ctr = _c.copy(cam.position).addScaledVector(dir, R0 * 0.62), tx = (2 * R0) / S, a = Math.round(ctr.dot(x) / tx) * tx, b = Math.round(ctr.dot(y) / tx) * tx, d = ctr.dot(z), k = p.shCam[c], back = 420;
    k.left = -R0; k.right = R0; k.top = R0; k.bottom = -R0; k.near = 0; k.far = back + (c ? 500 : 180);
    k.position.copy(x).multiplyScalar(a).addScaledVector(y, b).addScaledVector(z, d + back); k.quaternion.setFromRotationMatrix(_m.makeBasis(x, y, z)); k.updateMatrixWorld(true); k.updateProjectionMatrix(); U.uShM.value[c].copy(HALF_BOX).multiply(k.projectionMatrix).multiply(k.matrixWorldInverse);
    p.hidePeople(k, c ? 0 : 24); p.lod(casters, 0, tx * 1.2); mats.length = 0;
    for (let i = 0; i < casters.length; i++) { const o = casters[i]; if (o.visible && c && !p.warming && (o.userData.casc !== undefined || o.userData.clutter)) p.hide(o); mats.push(o.material); if (o.visible) { o.material = p.depthOf(o.material); this.simplify(o); } }
    r.setRenderTarget(p.sh[c]); r.clear(true, true, false); r.render(p.scene, k); gl.invalidateFramebuffer(gl.FRAMEBUFFER, [gl.COLOR_ATTACHMENT0]);
    for (let i = 0; i < mats.length; i++) casters[i].material = mats[i]; this.restore(); p.showAll();
  }
  render(dt, casters, skyDirty) {
    const p = this.p, r = p.r, cam = p.cam, W = p.W, H = p.H, f = ++p.frame, q = p.q; U.uFrame.value = f % 64; r.info.reset(); U.uCam.value.copy(cam.position); cam.updateMatrixWorld(); r.setClearColor(0, 1);
    const cut = p.cut || p.shReady < 2; this.skyAge = (this.skyAge ?? 99) + 1; if (skyDirty) this.skyOld = true; if (cut || (this.skyOld && this.skyAge > 20)) { this.go(this.mSky, this.sky); this.skyAge = 0; this.skyOld = false; }
    // the extra views take turns, so no frame has to draw more than one of them: near shadows every second frame, far ones every eighth, one side of the reflections every fourth
    p.look(casters); if (cut) { this.shadow(0, casters); this.shadow(1, casters); p.cube(casters, p.warming ? 1 : 6); } else if (this.lightAt?.dot(_z.copy(U.uSun.value).normalize()) < 0.999) { this.shadow(0, casters); this.shadow(1, casters); } else if (f % 2 === 0) this.shadow(0, casters); else if (f % 8 === 1) this.shadow(1, casters); else if (f % 4 === 3) p.cube(casters, 1); p.shReady++; p.cut = false; (this.lightAt ||= new T.Vector3()).copy(U.uSun.value).normalize();
    const P0 = p.jitter(W, H); r.setRenderTarget(this.main); r.clear(true, true, false); p.hidePeople(cam, 1e9);
    if (!p.warming) for (const o of casters) { const w = o.userData.away; if (!o.visible || w === undefined) continue; if ((o.userData.trim && w > q.trim) || (o.userData.clutter && w > q.clutter) || w > o.userData.near) p.hide(o); else if (o.userData.ball && w > NEAR_BODY) this.simplify(o); } p.lod(casters, (2 * q.lod) / (P0.elements[5] * H));
    r.render(p.scene, cam); this.restore(); p.showAll(); p.keep(this.main.depthTexture, null, P0);
    pickLamps(cam, q.lamps); this.go(this.mAO, this.ao, { uPx: this.px(this.main) }); this.go(this.mVol, this.vol2); this.go(this.mSoft, this.vol, { tA: this.vol2.texture, uPx: this.px(this.vol2) });
    const A = this.hist[f & 1], B = this.hist[(f + 1) & 1]; const L = p.lens, mv = this.obj && p.movers && this.move.take(p.movers()) && !p.reset; if (mv) this.go(this.move.m, this.obj); this.go(this.mMix, A, { ...(this.obj && { tO: this.obj.texture, uObj: mv ? 1 : 0 }), tC: this.main.texture, tH: B.texture, tV: this.vol.texture, tA: this.ao.texture, uPa: this.pa.set(1 / this.ao.width, 1 / this.ao.height), uPx: this.px(A), uReset: p.reset ? 1 : 0 });
    let src = A; for (let i = 0; i < 4; i++) { this.go(this.mDown, this.bl[i], { tC: src.texture, uPx: this.px(src), uFirst: i ? 0 : 1 }); src = this.bl[i]; } for (let i = 2; i >= 0; i--) { this.go(this.mUp, this.bu[i], { tC: src.texture, tB: this.bl[i].texture, uPx: this.px(src) }); src = this.bu[i]; }
    const e0 = this.exp[f & 1], e1 = this.exp[(f + 1) & 1]; this.go(this.mExp, e0, { tC: this.bl[3].texture, tP: e1.texture, uDt: dt, uReset: p.expReset === false ? 0 : 1 }); p.expReset = false;
    const tr = mv && L.blur > 0.01; if (tr) { this.go(this.move.trail, this.out, { tC: A.texture, tO: this.obj.texture, uWorld: L.ride ? L.blur : 0 }); } this.go(this.mFinal, p.target || null, { tC: (tr ? this.out : A).texture, tB: this.bu[0].texture, tE: e0.texture, uPx: this.px(A), uBody: L.body, uHurt: L.hurt, uSpeed: L.speed, uPower: L.power, uFade: L.fade, uAsp: p.outW / p.outH, uDrops: L.drops }); p.rain.draw(p.target || null, e0.texture, dt); p.prevVP.copy(p.VP); p.reset = false;
  }
}
