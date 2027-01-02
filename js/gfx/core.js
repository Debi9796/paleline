// Material factory. Every material shares one lighting model, one set of uniforms, and has a matching shadow version.
import * as T from '../lib/three.module.min.js';
import { COMMON, COMMON_P, OUT, OUT_P } from './glsl.js';
import { GROUND_IN } from './ground.js';
import { POOL_A, POOL_B } from './water.js';
import { down, lower } from './guard.js';
const v4 = (n) => Array.from({ length: n }, () => new T.Vector4());
// uOne is always 1: a loop up to 9*uOne stays a loop, because no compiler can count it beforehand. Browsers on Windows would write out every round of a fixed loop, in every material
export const U = { uFn: { value: 0 }, uFa: { value: v4(4) }, uFb: { value: v4(4) }, uOne: { value: 1 }, uNet: { value: null }, uPoolA: { value: POOL_A.map((a) => new T.Vector4(...a)) }, uPoolB: { value: POOL_B.map((a) => new T.Vector4(...a)) }, uSelf: { value: 1.15 }, uShM: { value: [new T.Matrix4(), new T.Matrix4(), new T.Matrix4()] }, uSh0: { value: null }, uSh1: { value: null }, uSh2: { value: null }, uShB: { value: null }, uShS: { value: new T.Vector4(16, 75, 420, 0) }, uSun: { value: new T.Vector3(0, 1, 0) }, uSunC: { value: new T.Vector3(10, 10, 10) }, uAmbZ: { value: new T.Vector3() }, uAmbH: { value: new T.Vector3() }, uAmbB: { value: new T.Vector3() }, uCam: { value: new T.Vector3() }, uVis: { value: null }, uVisA: { value: new T.Vector4() }, uVisB: { value: new T.Vector4() }, uCube: { value: null }, uCubeL: { value: 6 }, uT: { value: 0 }, uNight: { value: 0 }, uPow: { value: new T.Vector3(1, 1, 1) }, uPass: { value: 0 }, uFrame: { value: 0 }, uLamp: { value: 0 }, uNoise: { value: null }, uSigns: { value: null }, uRoomA: { value: v4(8) }, uRoomB: { value: v4(8) }, uRooms: { value: 0 }, uPL: { value: v4(16) }, uPLn: { value: 0 }, uSkyL: { value: null }, uSunD: { value: new T.Vector3(0, 1, 0) }, uMoonD: { value: new T.Vector3(0, 1, 0) }, uCloud: { value: 0.45 }, uBody: { value: 0 }, uFog: { value: 0.68 },
  uWx: { value: new T.Vector4() }, uGun: { value: new T.Vector2() }, uWind: { value: new T.Vector4(1, 0, 0, 0) }, uRainA: { value: new T.Vector4(0, 0, 0, 1) }, uRainH: { value: null }, uSpec: { value: 1 }, uDetail: { value: null }, uShR: { value: new T.Vector4(26, 112, 600, 0.0005) },
  // uPow (power.js): electricity for signs, for windows and lamps, and how far the eye opens in the dark
  // uLampT: how many of the street lamps are on, 0 to 1. uMist: fog density, one over its height, how patchy, veils of rain. uTwi: dawn, dusk, how much glow is left in the sky. uLP: the lamps whose glow in the air is drawn
  uLampT: { value: 0 }, uLampC: { value: new T.Vector3(1.10, 0.69, 0.38) }, uMist: { value: new T.Vector4(0, 0.1, 0, 0) }, uMistN: { value: null }, uTwi: { value: new T.Vector4() }, uLP: { value: v4(16) }, uLPn: { value: 0 },
  uHL: { value: v4(8) }, uHLn: { value: 0 } }; // headlights of the nearest cars: place and strength, then direction
// A house that gives way (smash.js): the picture of everything over its plot leans, and then comes down on itself, lowest floors first. uFa: middle and half size of the plot, uFb: how far it leans for each metre of height, how many metres it has dropped
const FALL = `uniform int uFn;uniform vec4 uFa[4],uFb[4];
void fall(inout vec3 P){for(int i=0;i<uFn;i++){vec4 a=uFa[i],b=uFb[i];if(abs(P.x-a.x)>a.z||abs(P.z-a.y)>a.w||P.y<.3)continue;float y=P.y,t=.28+y*.045;P.xz+=b.xy*y;if(b.z>0.){float q=y-b.z,c=1.-smoothstep(t-1.,t+3.,q);vec2 h=fract(sin(vec2(dot(floor(P.xz*1.3)+y*.1,vec2(12.99,78.23)),dot(floor(P.zx*1.7)+y*.1,vec2(39.35,11.14))))*43758.5)-.5;P.y=max(q,t)+c*h.x*.9;P.xz+=c*h*1.3;P.y=max(P.y,.05);}return;}}
`;
export const all = [];
// Which version of the shaders is in use: the full one, or the lighter one for phones (its own source text, so nothing of the full one is compiled there)
// WIDE: the city itself, with mirror streets, light under water and the patterns of the ground. WETF: puddles and rings of rain. GLOWW: what can catch light thrown back by water. Everything else (people, cloth, hair, bits) does without
const PARTS = { world: '#define WIDE\n#define WETF\n#define GLOWW\n', worldI: '#define WETF\n#define GLOWW\n', facade: '#define GLOWW\n#define STREAM\n', facadeOpen: '#define GLOWW\n#define STREAM\n', skin: '#define SNOWY .7\n', hair: '#define SNOWY .7\n' };
// materials that stopped this graphics card before get a stand-in: the small shader of the simplest picture, writing into the full one (base.js gives the maker)
// '+': every surface gets a small one with real light, '*': every surface gets the plain one
let stand = null, stood = new Set(); export function standIns(f, names) { stand = f; stood = new Set(names); }
const every = new Set(); let phone = false, ldr = false, ultra = false;
export const sources = () => every;
export function useVersion(p, l = false, u = false) { if (p === phone && l === ldr && u === ultra) return; phone = p; ldr = l; ultra = u; for (const m of every) m.build(); }
/* The bars of the city (Kit in mb.js) are drawn by the same program as every other thing, so nothing extra has to be compiled. An ordinary mesh has no iB: it then reads (0, 0, 0, 1), while a bar carries its code there, always 4 or more */
const KIT_IN = 'in vec4 iP;in vec4 iA;in vec4 iB;', kit = (vs) => `int kc=int(iB.w);if(kc>3){float ku=(kc&256)!=0?.01:.001;int ax=kc&3,kf=int(position.z);vec2 k4[4]=vec2[4](vec2(0.),iA.xy*ku,iA.zw*ku,iB.xy*ku);vec2 q=k4[int(position.x)],e=k4[(kf+1)&3]-k4[kf&3];vec3 D,E;float t=position.y;
 if(((kc>>(kf+2))&1)==0){P=iP.xyz;N=vec3(0.,1.,0.);}else{if(ax==0){D=vec3(iP.w,iB.z*ku,0.);E=vec3(0.,e.y,e.x);P=vec3(0.,q.y,q.x);}else if(ax==1){D=vec3(0.,iB.z*ku,iP.w);E=vec3(e,0.);P=vec3(q,0.);}else{D=vec3(0.,iP.w,0.);E=vec3(e.x,0.,e.y);P=vec3(q.x,0.,q.y);}
  P+=iP.xyz+D*t;N=kf<4?normalize(cross(E,D)):(ax==0?vec3(1.,0.,0.):ax==1?vec3(0.,0.,1.):vec3(0.,1.,0.))*(kf==4?-1.:1.);}vC=aC;vM=aM;vUv=vec2(0.);vLP=P;}else{${vs}\n}`;
export function mk(name, { vs, fs, dfs, vdecl = '', o = {}, u = {}, pfs }) {
  if (name === 'world' || name === 'worldI') { const at = 'void main(){'; fs = fs.replace(at, GROUND_IN + at); }
  if (name === 'world') { vs = kit(vs); vdecl = KIT_IN + vdecl; }
  const un = { ...U, ...Object.fromEntries(Object.entries(u).map(([k, v]) => [k, v?.value !== undefined ? v : { value: v }])) };
  const moves = !o.sky && !/^(skin|hair|arm|cloth|gun|beam|bolt|bits|rainPane|own)/.test(name); // people are not part of a house
  const L = o.light || ((c) => c), V = (depth) => `precision highp float;precision highp int;\n${phone ? '#define PHONE\n' : ''}${depth ? '#define DEPTH\n' : ''}uniform float uT,uFrame;uniform vec3 uCam;uniform vec4 uWind;${vdecl}\n${moves ? FALL : ''}out vec3 vP;out vec3 vN;\nvoid main(){vec3 P,N;${vs}\n${moves ? (name === 'world' ? 'if(kc!=2)fall(P);' : 'fall(P);') : ''}vP=P;vN=N;gl_Position=${o.sky ? 'vec4(position.xy,.9999999,1.)' : 'projectionMatrix*viewMatrix*vec4(P,1.)'};}`;
  const m = new T.ShaderMaterial({ name, glslVersion: T.GLSL3, uniforms: un, vertexShader: '', fragmentShader: '', side: o.side ?? T.FrontSide, transparent: !!o.glass, depthWrite: o.dw ?? !o.glass, depthTest: true });
  if (o.glass) { m.blending = T.CustomBlending; m.blendEquation = T.AddEquation; m.blendSrc = T.OneFactor; m.blendDst = T.OneMinusSrcAlphaFactor; m.blendSrcAlpha = T.OneFactor; m.blendDstAlpha = T.OneMinusSrcAlphaFactor; m.forceSinglePass = true; }
  if (o.poly) { m.polygonOffset = true; m.polygonOffsetFactor = o.poly; m.polygonOffsetUnits = o.poly; }
  if (o.shadow !== false && !o.glass) m.depth = new T.ShaderMaterial({ name: name + '-d', glslVersion: T.GLSL3, uniforms: un, vertexShader: '', fragmentShader: `precision highp float;precision highp int;uniform float uT;in vec3 vP;in vec3 vN;layout(location=0) out vec4 o0;\n${dfs || 'void main(){o0=vec4(1.);}'}`, side: o.dside ?? T.DoubleSide, colorWrite: false }); if (!all.some((q) => q.name === name)) all.push(m);
  m.build = () => {
    if (m.isBase) { m.isBase = false; m.visible = true; } m.vertexShader = V(false); m.fragmentShader = phone ? `#define PHONE\n${ldr ? '#define LDR\n' : ''}${PARTS[name] || ''}${L(COMMON_P)}in vec3 vP;in vec3 vN;\n${OUT_P}${pfs || fs}` : `${ultra ? '#define ULTRA\n' : ''}#define SHB\n${PARTS[name] || ''}${L(COMMON)}${o.second ? 'layout(location=1) out vec4 o1;vec4 o0;' : o.glass ? 'layout(location=0) out vec4 o0;' : OUT}in vec3 vP;in vec3 vN;\n${fs}`; const d = down.get(name) || 0; if (d > 2) m.fragmentShader = NOTHING; else if (stand && (d || stood.has('+') || stood.has('*') || stood.has(name))) m.fragmentShader = stand(m, { phone, glass: !!o.glass, second: !!o.second, sky: !!o.sky, star: !d && !stood.has(name), rich: d ? d < 2 : stood.has('+') && !stood.has('*') }) || m.fragmentShader; m.needsUpdate = true;
    if (m.depth) { m.depth.vertexShader = V(true); if (down.has(name + '-d')) m.depth.fragmentShader = 'precision highp float;layout(location=0) out vec4 o0;void main(){o0=vec4(1.);}'; m.depth.needsUpdate = true; }
  };
  m.build(); m.only = o.only; m.full = !!o.second; every.add(m); m.addEventListener('dispose', () => { every.delete(m); const i = all.indexOf(m); if (i < 0) return; const next = [...every].find((q) => q.name === name); next ? (all[i] = next) : all.splice(i, 1); }); return m; // the list never keeps one that was let go: its pictures are gone too, and drawing it would ask for them again
}
const NOTHING = 'precision highp float;layout(location=0) out vec4 o0;void main(){o0=vec4(0.);discard;}';
// the browser refused the shader of m, or of a shadow (its name ends in -d): the next simpler one takes over, for every surface with the same text. False when there is none left
export function demote(m) {
  if (/-d$/.test(m.name)) { if (down.has(m.name)) return false; lower(m.name, 1); for (const q of every) if (q.depth?.name === m.name) q.build(); return true; }
  const old = m.fragmentShader, names = new Set([...every].filter((q) => q.fragmentShader === old && q.vertexShader === m.vertexShader).map((q) => q.name)); let d = down.get(m.name) || 0; if (d > 2) return false;
  do { d++; for (const n of names) lower(n, d); m.build(); } while (m.fragmentShader === old && d < 3); for (const q of every) if (q !== m && names.has(q.name)) q.build(); return true;
}
export const MODEL = `
#ifdef USE_INSTANCING
mat4 M=modelMatrix*instanceMatrix;
#else
mat4 M=modelMatrix;
#endif
P=(M*vec4(position,1.)).xyz;N=normalize(mat3(M)*normal);`;
// ---- shaders without dead weight
// Every surface shader starts with the whole shared library of light, shadow, rain and maps, and most use a part of it. slim() hands the graphics card only what main() can reach:
// it settles #ifdef by itself and leaves out every function, constant and uniform that nothing uses. The picture is the same, the compiler has two thirds less to read
const WORD = /[A-Za-z_]\w*/g, KEEP = /^(?:GL_|__|gl_)/;
// #ifdef, #ifndef, #else, #endif on names set by a plain #define above. Anything else (#if, #elif, names of the browser) stays as it is
function settle(t) {
  const L = t.split('\n'), out = [], on = new Set(), st = []; let live = true;
  for (const l of L) {
    const c = l.trimStart(); if (c[0] !== '#') { if (live) out.push(l); continue; }
    const m = /^#\s*(\w+)\s*(\w*)/.exec(c); if (!m) { if (live) out.push(l); continue; } const [, d, n] = m;
    if (d === 'ifdef' || d === 'ifndef') { if (!live) st.push([1, live]); else if (KEEP.test(n)) { st.push([0, live]); out.push(l); } else { st.push([1, live]); live = on.has(n) === (d === 'ifdef'); } if (st[st.length - 1][1] === false) live = false; }
    else if (d === 'if') { st.push([live ? 0 : 1, live]); if (live) out.push(l); }
    else if (d === 'elif') { if (live) out.push(l); }
    else if (d === 'else') { const s = st[st.length - 1]; if (!s[0]) out.push(l); else live = s[1] && !live; }
    else if (d === 'endif') { const s = st.pop(); if (!s[0]) out.push(l); live = s[1]; }
    else if (live) { if (d === 'define') on.add(n); else if (d === 'undef') on.delete(n); out.push(l); }
  }
  return st.length ? null : out.join('\n');
}
// cuts the text into statements at the outermost level: functions, declarations and lines that begin with #
function parts(t) {
  const P = [], n = t.length; let i = 0; while (i < n) {
    const c = t.charCodeAt(i); if (c <= 32 || c === 59) { i++; continue; }
    if (c === 35) { let e = i; for (;;) { e = t.indexOf('\n', e); if (e < 0) e = n; else if (t[e - 1] === '\\') { e++; continue; } break; } P.push(['#', t.slice(i, e)]); i = e; continue; }
    let j = i, d = 0, body = false; for (; j < n; j++) { const q = t.charCodeAt(j); if (q === 123) { d++; body = true; } else if (q === 125) { if (--d === 0) { const w = t.slice(i, i + 7); if (w !== 'struct ' && !/^(?:layout[^{;]*|uniform\s+\w+)\{/.test(t.slice(i, i + 120)) && !/^[^({]*[={]/.test(t.slice(i, i + 200).split('(')[0])) { j++; break; } } } else if (q === 59 && d === 0) { j++; break; } else if (q === 35 && d === 0) return null; }
    const s = t.slice(i, j); P.push([body && s[s.length - 1] === '}' ? 'f' : 'd', s]); i = j;
  } return P;
}
export function slim(src) {
  if (!/void\s+main\s*\(/.test(src) || src.length < 3000) return src; const flat = settle(src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, '')); if (!flat) return src; const P = parts(flat); if (!P) return src;
  const by = new Map(), keep = new Uint8Array(P.length), todo = [], use = (i) => { if (!keep[i]) { keep[i] = 1; todo.push(i); } }, give = (n, i) => { const l = by.get(n); l ? l.push(i) : by.set(n, [i]); };
  P.forEach(([k, s], i) => {
    if (k === '#') return use(i); // macros and the like always stay, and so does all they speak of
    if (k === 'f') { const m = /(\w+)\s*\(/.exec(s); if (!m || m[1] === 'main') return use(i); return give(m[1], i); }
    if (/^(?:precision|layout|in\s|out\s|flat|centroid|invariant|attribute|varying)/.test(s)) return use(i); // the doors between the two halves of a program must fit
    if (s.startsWith('struct')) { give(/struct\s+(\w+)/.exec(s)[1], i); return; }
    if (/^(?:uniform|const)\s/.test(s) || /^(?:highp |mediump |lowp )?[a-z]\w*\s+\w+/i.test(s)) { // every name that is declared here, with whatever stands between brackets and after = left aside
      const m = /^((?:uniform|const|highp|mediump|lowp|\s)*)(\w+)(?:\s*\[[^\]]*\])?\s+([\s\S]*)$/.exec(s); if (!m) return use(i); let d = 0, w = ''; for (const c of m[3]) { if (c === '(' || c === '[' || c === '{') d++; else if (c === ')' || c === ']' || c === '}') d--; else w += d ? '' : c; } if (/^\w+$/.test(w.replace(';', '').trim()) && /\w\s*\(/.test(m[3]) && !/=/.test(m[3])) return use(i); for (const q of w.split(',')) { const n = /^\s*(\w+)/.exec(q); if (n) give(n[1], i); } return; }
    use(i); });
  while (todo.length) for (const w of P[todo.pop()][1].match(WORD) || []) { const l = by.get(w); if (l) { by.delete(w); for (const i of l) use(i); } }
  return P.filter((_, i) => keep[i]).map(([k, s]) => (k === '#' ? '\n' + s + '\n' : s)).join('').replace(/\n+/g, '\n').replace(/^\n/, '');
}
// Windows turns textureLod on a shadow map into a read that works out slopes by itself, and its compiler may refuse that inside a loop. With slopes of nothing it takes the plain read. A shadow map has one size only, so both give the same. Phones and Macs keep the short form
const WIN = /Windows/i.test(globalThis.navigator?.userAgent || '');
export function flatShadow(t) {
  for (let i = 0; (i = t.indexOf('textureLod(uSh', i)) >= 0; i++) { let d = 0, j = i + 10; for (; j < t.length; j++) { if (t[j] === '(') d++; else if (t[j] === ')' && !--d) break; } if (!/,\s*0\.$/.test(t.slice(i, j))) continue; t = t.slice(0, i) + 'textureGrad' + t.slice(i + 10, j).replace(/,\s*0\.$/, ',vec2(0.),vec2(0.)') + t.slice(j); }
  return t;
}
// every shader of this graphics context goes through slim() on its way
export function slimmer(gl) { if (!gl?.shaderSource || gl.slimmed) return; const f = gl.shaderSource.bind(gl), seen = new Map(); gl.slimmed = seen; gl.shaderSource = (s, t) => { let q = seen.get(t); if (q === undefined) { try { q = slim(t); if (WIN) q = flatShadow(q); } catch { q = t; } if (seen.size < 200) seen.set(t, q); } return f(s, q); }; }
