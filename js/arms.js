// The arms of the two runners: a mesh of its own over the arm bones of the body. The body still decides where every joint is; this file spreads the turns along the arm the way skin does.
import * as T from './lib/three.module.min.js';
import * as MATS from './gfx/mats.js';
import { damp, clamp } from './util.js';
import { letGo } from './tex.js';
import { sleeve } from './wardrobe.js';
const V = T.Vector3, Q = T.Quaternion, N = 24, WIDE = MATS.NB * 3, KINDS = ['skin', 'sleeve', 'band'];
const _q = new Q(), _p = new Q(), _s = new Q(), _t = new Q(), _w = new Q(), _d = new V(), _e = new V(), _v = new V(), ZERO = new V();

// ---- files
const picture = (i) => { const t = new T.DataTexture(new Uint8Array(i.data.buffer, i.data.byteOffset, i.data.byteLength), i.width, i.height, T.RGBAFormat); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return letGo(t); };
// how many pixels a side the pictures have on this level. The two lightest levels also get the coarser mesh
export const armSize = (q) => (q?.phone ? 768 : q?.ssr ? 2048 : 1024);
const store = {};
// Everything the arms of one runner are made of. The same level asked for twice is loaded once. Gives null when a file is missing, and the runner keeps the old arms
export async function loadArms(key, q) {
  const low = (q?.scale ?? 1) < 0.8, size = armSize(q), id = `${key} ${low} ${size}`, was = store[key]; if (was?.id === id) return was.p;
  const o = { id }; store[key] = o; return (o.p = make(key, low, size).catch((e) => { console.warn('The new arms did not load', key, e.message); if (store[key] === o) delete store[key]; return null; }));
}
async function make(key, low, size) {
  if (!MATS.armMats) throw new Error('no material for them');
  const [b, c, n, t] = await Promise.all([READ(`assets/arms/${key}.bin`), ...['c', 'n', 't'].map((k) => IMG(`assets/arms/${key}_${k}.webp`, size, size))]);
  const at = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, at))), g = shape(b, 4 + at, h, low ? 1 : 0); if (size < 1000) g.userData.low = rougher(g, 0.02);
  return { key, low, g, move: [h.flex, h.grip], maps: { c: picture(c), n: picture(n), t: picture(t), who: key }, dispose() { this.g.userData.low?.dispose(); this.g.dispose(); for (const k of ['c', 'n', 't']) this.maps[k].dispose(); } };
}
// The file holds a right arm. Here it becomes a pair in one mesh, one group for each material; the wrist band is on the left only
function shape(b, p, h, lod) {
  const n = h.n, take = (C, c) => { const a = new C(b.slice(p, p + n * c * C.BYTES_PER_ELEMENT)); p += a.byteLength; return a; }, src = [[take(Float32Array, 3), 3, 'position'], [take(Int8Array, 4), 4, 'normal', 1], [take(Uint16Array, 2), 2, 'uv', 1], [take(Uint8Array, 4), 4, 'joints'], [take(Uint8Array, 4), 4, 'weights', 1], [take(Int8Array, 4), 4, 'flex', 1], [take(Int8Array, 4), 4, 'grip', 1]], I = new (h.wide ? Uint32Array : Uint16Array)(b.slice(p, p + h.index * (h.wide ? 4 : 2)));
  const from = [], idx = [], g = new T.BufferGeometry(); // from: which corner of the file, times two, plus one for the left arm
  KINDS.forEach((name, m) => {
    const parts = h.parts.filter((q) => q.name === name), mine = parts.filter((q) => q.lod === lod); let start = idx.length;
    for (const left of name === 'band' ? [1] : [0, 1]) { if (left && name === 'skin') { g.addGroup(start, idx.length - start, 0); start = idx.length; m = KINDS.length; } /* the left arm has a skin picture of its own, see wardrobe.js */ for (const q of mine.length ? mine : parts.filter((x) => x.lod === 0)) {
      const seen = new Map(), v = (i) => { let j = seen.get(i); if (j === undefined) { seen.set(i, (j = from.length)); from.push(i * 2 + left); } return j; };
      for (let i = q.start; i < q.start + q.count; i += 3) { const x = v(I[i]), y = v(I[i + 1]), z = v(I[i + 2]); if (left) idx.push(x, z, y); else idx.push(x, y, z); }
    } }
    if (idx.length > start) g.addGroup(start, idx.length - start, m);
  });
  for (const [a, c, name, unit] of src) {
    const o = new a.constructor(from.length * c); for (let i = 0; i < from.length; i++) { const f = from[i] >> 1, left = from[i] & 1; for (let k = 0; k < c; k++) o[i * c + k] = a[f * c + k]; if (left) { if (name === 'joints') for (let k = 0; k < 4; k++) o[i * c + k] += N; else if (name !== 'uv' && name !== 'weights') o[i * c] = -o[i * c]; } }
    g.setAttribute(name, new T.BufferAttribute(o, c, !!unit));
  }
  g.setIndex(new T.BufferAttribute(new (from.length > 65535 ? Uint32Array : Uint16Array)(idx), 1)); g.computeBoundingSphere(); return g;
}
// a rough copy for the phone's shadows: corners that share a small cube of space become one
export function rougher(g, cell) {
  const P = g.attributes.position.array, J = g.attributes.joints.array, I = g.index.array, n = P.length / 3, first = new Map(), rep = new Uint32Array(n), out = [], q = new T.BufferGeometry();
  for (let v = 0; v < n; v++) { const k = [Math.floor(P[v * 3] / cell), Math.floor(P[v * 3 + 1] / cell), Math.floor(P[v * 3 + 2] / cell), J[v * 4] % N > 8 ? J[v * 4] : 0].join(); if (!first.has(k)) first.set(k, v); rep[v] = first.get(k); }
  for (const s of g.groups) { const from = out.length; for (let i = s.start; i < s.start + s.count; i += 3) { const a = rep[I[i]], b = rep[I[i + 1]], c = rep[I[i + 2]]; if (a !== b && b !== c && a !== c) out.push(a, b, c); } if (out.length > from) q.addGroup(from, out.length - from, s.materialIndex); }
  for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(new T.BufferAttribute(new (n > 65535 ? Uint32Array : Uint16Array)(out), 1)); q.boundingSphere = g.boundingSphere; return q;
}

// ---- motion
// the part of a turn q that spins about axis d (as an angle), and the rest of it (swing), so that q = swing * spin
function split(q, d, swing) { let a = 2 * Math.atan2(q.x * d.x + q.y * d.y + q.z * d.z, q.w); if (a > Math.PI) a -= 2 * Math.PI; else if (a < -Math.PI) a += 2 * Math.PI; if (swing) swing.copy(q).multiply(_w.setFromAxisAngle(d, -a)); return a; }
// A spin that keeps to the way it came: past half a turn it does not flip to the other side, but it never winds up either. x is what the skin shows
class Spin {
  constructor() { this.x = 0; this.on = false; }
  to(a, dt) { if (!this.on) { this.on = true; this.x = a; return a; } const T2 = 2 * Math.PI; let b = a + T2 * Math.round((this.x - a) / T2); if (Math.abs(b) > 3.9) b = a; const d = b - this.x; this.x = Math.abs(d) < 1.2 ? b : this.x + d * (1 - Math.exp(-22 * dt)); return this.x; }
}
const SIDES = ['R', 'L'], TWO = [6, 9];
export class RunnerArms {
  constructor(rig, data) {
    this.rig = rig; this.tex = new T.DataTexture(new Float32Array(WIDE * 4), WIDE, 1, T.RGBAFormat, T.FloatType); this.tex.needsUpdate = true; this.mesh = new T.Mesh(); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.layers.set(0); this.mesh.layers.enable(1); this.mesh.userData.casc = 1; this.fresh = true;
    this.side = { R: this.limb(rig.ik.R, 11, 0, 0), L: this.limb(rig.ik.L, 7, 1, N) }; this.wear(data);
  }
  limb(K, clav, i, col) {
    const bd = this.rig.bd, d = (a, b) => bd[b].clone().sub(bd[a]).normalize();
    // load 0..1: how hard the hand works, set from outside every frame. flex, grip: what the skin shows of it
    return { K, clav, i, col, du: d(K.u, K.f), df: d(K.f, K.h), up: new Spin(), fore: new Spin(), load: 0, flex: 0, grip: 0, jx: 0, jv: 0 };
  }
  // other meshes and pictures: another level, or a file that came later
  wear(data) {
    const old = this.mats; this.data = data; const m = MATS.armMats(data.maps, this.tex, data.key); this.u = m.u; this.uL = m.uL; this.mats = [...KINDS, 'skinL'].map((k) => m[k]); for (const q of this.mats) for (const o of [q, q.depth]) o.uniforms.uRow ||= { value: 0 }; m.u.uMove?.value.set(...data.move); this.mesh.geometry = data.g; this.mesh.material = this.mats; old?.forEach((q) => { q.dispose(); q.depth.dispose(); }); this.sleeves();
  }
  // the colour of the clothes that the runner wears (wardrobe.js), or none for the first ones
  sleeves() { const c = this.rig.cut; if (c) this.u.uCol.value.set(...c, 1); else this.u.uCol.value.w = 0; if (this.rig.look) sleeve(this.rig).catch(() => {}); }
  dispose() { this.mats.forEach((q) => { q.dispose(); q.depth.dispose(); }); this.tex.dispose(); this.mesh.removeFromParent(); }
  // helper i of this side: turned by q, with the rest place `from` lying at `to`
  put(o, i, q, from, to, off) {
    const d = this.tex.image.data, k = (o.col + i) * 12, x = q.x, y = q.y, z = q.z, w = q.w; let a = 1 - 2 * (y * y + z * z), b = 2 * (x * y - z * w), c = 2 * (x * z + y * w), e = 2 * (x * y + z * w), f = 1 - 2 * (x * x + z * z), g = 2 * (y * z - x * w), h = 2 * (x * z - y * w), l = 2 * (y * z + x * w), m = 1 - 2 * (x * x + y * y);
    const S = this.rig.S?.[i < 4 ? o.K.u : i < 8 ? o.K.f : -1]; if (S) { const A = [a, b, c, e, f, g, h, l, m]; [a, b, c, e, f, g, h, l, m] = A.map((_, j) => { const r = j - (j % 3), q = j % 3; return A[r] * S[q] + A[r + 1] * S[3 + q] + A[r + 2] * S[6 + q]; }); }
    d[k] = a; d[k + 1] = b; d[k + 2] = c; d[k + 3] = to.x + off.x - (a * from.x + b * from.y + c * from.z); d[k + 4] = e; d[k + 5] = f; d[k + 6] = g; d[k + 7] = to.y + off.y - (e * from.x + f * from.y + g * from.z); d[k + 8] = h; d[k + 9] = l; d[k + 10] = m; d[k + 11] = to.z + off.z - (h * from.x + l * from.y + m * from.z);
  }
  // after the pose is final. thump: metres per second that a landing or a footfall gives the muscles, only where there is power to spare
  update(dt, thump = 0) {
    const r = this.rig, wq = r.wq, wp = r.wp, bd = r.bd; if (!(dt > 0)) dt = 1e-4; if (this.fresh) dt = 1;
    for (const n of SIDES) {
      const o = this.side[n], K = o.K, u = K.u, f = K.f, h = K.h, cl = o.clav;
      // the upper arm: its swing from the shoulder blade without the spin, and the spin given out along the way down
      _p.copy(wq[cl]); _q.copy(_p).invert().multiply(wq[u]); const a = o.up.to(split(_q, o.du, _s), dt); _s.premultiply(_p);
      this.jiggle(o, thump, dt); _v.set(0, o.jx, 0);
      this.put(o, 0, _p, bd[u], wp[u], ZERO); this.put(o, 1, _s, bd[u], wp[u], ZERO); this.put(o, 2, _t.copy(_s).multiply(_w.setFromAxisAngle(o.du, a * 0.5)), bd[u], wp[u], _v); this.put(o, 3, wq[u], bd[u], wp[u], ZERO);
      // the elbow turns half way and moves out a little, so that the joint stays full when it folds
      _d.copy(o.du).applyQuaternion(wq[u]); _e.copy(o.df).applyQuaternion(wq[f]); const bend = Math.acos(clamp(_d.dot(_e), -1, 1)), out = Math.sin(bend / 2); _d.sub(_e); const l = _d.length(); if (l > 1e-4) _d.multiplyScalar((0.009 * out * out) / l); else _d.set(0, 0, 0);
      this.put(o, 4, _t.copy(wq[u]).slerp(wq[f], 0.5), bd[f], wp[f], _d);
      // the forearm: the hand's roll grows from nothing at the elbow to nearly all of it at the wrist
      _q.copy(wq[f]).invert().multiply(wq[h]); const b = o.fore.to(split(_q, o.df, null), dt); o.roll = b; o.bend = bend;
      this.put(o, 5, _t.copy(wq[f]).multiply(_w.setFromAxisAngle(o.df, b * 0.06)), bd[f], wp[f], ZERO); this.put(o, 6, _t.copy(wq[f]).multiply(_w.setFromAxisAngle(o.df, b * 0.46)), bd[f], wp[f], _v); this.put(o, 7, _t.copy(wq[f]).multiply(_w.setFromAxisAngle(o.df, b * 0.93)), bd[f], wp[f], ZERO);
      this.put(o, 8, wq[h], bd[h], wp[h], ZERO); for (let i = 0; i < 15; i++) this.put(o, 9 + i, wq[K.k + i], bd[K.k + i], wp[K.k + i], ZERO);
      // muscles: the biceps with the elbow, the forearm with the fist
      const shut = this.fist(K), tight = shut * (0.25 + 0.75 * clamp(o.load)); o.flex = damp(o.flex, clamp(bend / 2.27), 22, dt); o.grip = damp(o.grip, tight, tight > o.grip ? 16 : 6, dt); if (o.i) { this.u.uFlex && (this.u.uFlex.value.y = o.flex, this.u.uGrip.value.y = o.grip); } else this.u.uFlex && (this.u.uFlex.value.x = o.flex, this.u.uGrip.value.x = o.grip);
    }
    this.fresh = false; this.tex.needsUpdate = true;
  }
  // out in the rain the skin gets wet, and dries again
  wet(wx, indoor, dt) { const u = this.u.uWet; if (u) u.value = damp(u.value, wx && !indoor ? Math.min(1, wx.rain * 1.3) : 0, wx?.rain > 0.05 && !indoor ? 0.25 : 0.06, dt); }
  // how closed a hand is, 0 loose to 1 a fist: all the bends of the middle and the ring finger together
  fist(K) { const q = this.rig.wq; let s = 0; for (const f of TWO) for (let j = 0; j < 3; j++) s += 2 * Math.acos(Math.min(1, Math.abs(q[K.k + f + j].dot(j ? q[K.k + f + j - 1] : q[K.h])))); return clamp((s / 2 - 0.9) / 2.2); }
  // one or two millimetres, on a stiff spring
  jiggle(o, thump, dt) { if (this.data.low) return; if (thump) o.jv -= thump; const h = Math.min(dt, 0.033) / 2; for (let i = 0; i < 2; i++) { o.jv += (-2400 * o.jx - 24 * o.jv) * h; o.jx = clamp(o.jx + o.jv * h, -0.002, 0.002); } }
}
