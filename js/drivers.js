// Who sits at the wheel of the cars in the traffic, and what you see through their windows. As with the riders in bikes.js, people from the pavement are posed once and frozen: a driver costs no more than a piece of the car
import * as T from './lib/three.module.min.js';
import { MB } from './gfx/mb.js';
import { PAT } from './gfx/mats.js';
import { lin } from './world.js';
import { Rig, fist, FR, FL } from './rig.js';
import { clamp, lerp, PI } from './util.js';
const V = T.Vector3;
// a body of peds.js, and which voice it has
export const DRIVERS = [['civ4', 'm'], ['civ1', 'f'], ['civ3', 'm'], ['civ2', 'f'], ['suit1', 'm']];
// where the eyes of a driver are, a little behind yours in drive.js
export const SEAT = { coupe: [-0.37, 1.035, -0.16], taxi: [-0.39, 1.24, -0.06], pod: [-0.37, 1.115, -0.01], hawk: [-0.38, 0.945, -0.12], muscle: [-0.38, 1.085, -0.18], rally: [-0.38, 1.16, -0.06], crest: [-0.39, 1.345, -0.06], shuttle: [-0.42, 1.51, -0.06], van: [-0.44, 1.60, 0.92], flat: [-0.52, 1.86, 3.05], bus: [-0.62, 2.02, 4.45] };
// cabs of the tall ones: half width, floor, ceiling, back wall, front. Behind the wall the windows stay dark
const CAB = { van: [0.86, 0.75, 2.02, 0.30, 2.0], flat: [1.02, 1.05, 2.28, 2.40, 4.1], bus: [1.16, 0.95, 2.8, 3.55, 5.3] };
const WHEEL = [0, -0.325, 0.475], RIM = 0.178, TILT = 0.4;
// bones as posed in r, for the skin of its avatar: gives back a function that puts point v into o and its normal into n
export function frozen(av, r) {
  const A = av.g.attributes, P = A.position.array, N = A.normal.array, J = A.joints.array, W = A.weights.array, M = r.wq.map((k, i) => { const m = new T.Matrix4().makeRotationFromQuaternion(k), o = r.bd[i].clone().applyMatrix4(m), p = r.wp[i]; return m.setPosition(p.x - o.x, p.y - o.y, p.z - o.z).elements; });
  return (v, o, n) => { o[0] = o[1] = o[2] = n[0] = n[1] = n[2] = 0; const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], a = N[v * 4], b = N[v * 4 + 1], d = N[v * 4 + 2]; for (let i = 0; i < 4; i++) { const f = W[v * 4 + i] / 255; if (!f) continue; const e = M[J[v * 4 + i]]; for (let t = 0; t < 3; t++) { o[t] += f * (e[t] * x + e[t + 4] * y + e[t + 8] * z + e[t + 12]); n[t] += f * (e[t] * a + e[t + 4] * b + e[t + 8] * d); } } };
}
// both hands on the wheel. The origin is between the eyes. cell: merge points closer than this, for weak machines
export function driverGeo(av, cell) {
  const r = new Rig(av), X = new V(1, 0, 0), q = new T.Quaternion(); r.pose.sample('idle', 0); r.pose.p.fill(0); r.pose.mix(fist('R', 1), 1, FR); r.pose.mix(fist('L', 1), 1, FL); r.rot.setFromAxisAngle(X, -0.2); r.pos.set(0, 0, 0); r.fk(); for (const b of [1, 2, 3]) r.twist(b, q.setFromAxisAngle(X, 0.05)); r.twist(4, q.setFromAxisAngle(X, 0.05)); r.twist(5, q.setFromAxisAngle(X, 0.08));
  // the head to where the eyes belong
  const lift = new V(0, -0.075, -0.085).sub(r.wp[5]); for (const p of r.wp) p.add(lift); r.pos.add(lift);
  for (const [n, s] of [['R', -1], ['L', 1]]) {
    const g = new V(s * RIM * 0.98, WHEEL[1], WHEEL[2]), d = new V(-s * 0.35, 0.35, 1).normalize(), u = new V(-s, 0.1, 0.3).normalize(), at = g.sub(r.reach(n, d, u)); r.arm(n, at, d, u, new V(s * 0.9, -0.75, -0.2), 1, 1.2, 0.03);
    r.leg(n, new V(s * 0.13, -0.98, 0.66), new V(s * 0.1, 0.35, 1).normalize(), new V(s * 0.25, 0.6, 1).normalize()); }
  const g = new MB(9000), A = av.g.attributes, UV = A.uv.array, I = av.g.index.array, at = frozen(av, r), { data, width: w, height: h } = av.maps.c.image, map = new Map(), grid = new Map(), o = [0, 0, 0], n = [0, 0, 0], big = UV instanceof Uint16Array ? 65535 : 1;
  const put = (v) => {
    let k = map.get(v); if (k !== undefined) return k; at(v, o, n); let c = 0; if (cell) { c = `${Math.round(o[0] / cell)},${Math.round(o[1] / cell)},${Math.round(o[2] / cell)}`; k = grid.get(c); if (k !== undefined) { map.set(v, k); return k; } }
    // the picture of face and clothes, taken at each point
    const p = (clamp(Math.floor((UV[v * 2 + 1] / big) * h), 0, h - 1) * w + clamp(Math.floor((UV[v * 2] / big) * w), 0, w - 1)) * 4; g.mat(lin([data[p] / 255, data[p + 1] / 255, data[p + 2] / 255]), 0.7); g.grow(1, 0); const l = Math.hypot(...n) || 1; k = g.v(o[0], o[1], o[2], n[0] / l, n[1] / l, n[2] / l); map.set(v, k); if (cell) grid.set(c, k); return k; };
  // legs below the knee are under the dashboard
  for (let i = 0; i < I.length; i += 3) { at(I[i], o, n); if (o[1] < -0.86) continue; const a = put(I[i]), b = put(I[i + 1]), c = put(I[i + 2]); if (a === b || b === c || a === c) continue; g.grow(0, 3); g.tri(a, b, c); }
  r.dispose(); return g.geo();
}
// the inside of a car: lining, dashboard, seats, steering wheel. f: its outline, for those that have one
export function cabGeo(ty, f) {
  const g = new MB(3000), [ex, ey, ez] = SEAT[ty], C = CAB[ty], LIN = [0.07, 0.074, 0.082], SEATS = [0.13, 0.135, 0.145], DK = [0.03, 0.033, 0.038], z1 = C ? C[4] : f.z1 - 0.02, z0 = C ? C[3] : f.z0 + 0.25, fl = C ? C[1] : 0.46, half = (z) => (C ? C[0] : f.half(z) * f.q.belt - 0.06), top = (z) => (C ? C[2] : f.rf(z) - 0.05), sill = (z) => (C ? ey - 0.42 : f.up(z) - 0.03);
  g.mat(LIN, 0.85, 0, 0, 'cloth'); const n = 8, Z = Array.from({ length: n + 1 }, (_, i) => lerp(z0, z1, i / n));
  // walls seen from within, floor, and a ceiling where there is a roof
  for (let i = 0; i < n; i++) { const a = Z[i], b = Z[i + 1], ha = half(a), hb = half(b), A = sill(a), B = sill(b); g.quad([ha, fl, a], [ha, A, a], [hb, B, b], [hb, fl, b]); g.quad([-ha, A, a], [-ha, fl, a], [-hb, fl, b], [-hb, B, b]); g.quad([-ha, fl, a], [ha, fl, a], [hb, fl, b], [-hb, fl, b]); if (C || (b < f.q.fr + 0.12 && a > f.q.ba - 0.12)) { const t = 0.8; g.quad([ha * t, top(a), a], [-ha * t, top(a), a], [-hb * t, top(b), b], [hb * t, top(b), b]); } }
  { const h = half(z0), y = C ? C[2] : sill(z0); g.quad([-h, fl, z0], [-h, y, z0], [h, y, z0], [h, fl, z0]); }
  // dashboard
  g.mat(DK, 0.7, 0, 0, 'plastic'); { const h = half(z1) * 0.97, y = ey - 0.27; g.box(-h, fl, ez + 0.76, h, y, Math.max(z1, ez + 0.95)); g.bev(ex - 0.17, y, ez + 0.74, ex + 0.17, y + 0.05, ez + 0.9, 0.02); }
  // seats, one bench behind in the cars
  const seat = (x, z, w, y) => { g.mat(SEATS, 0.8, 0, 0, 'leather'); g.bev(x - w, fl, z - 0.26, x + w, y - 0.72, z + 0.30, 0.05); g.m = new T.Matrix4().makeRotationX(-0.26).setPosition(x, y - 0.78, z - 0.20); g.bev(-w, 0, -0.14, w, 0.60, 0, 0.05); if (w < 0.4) g.bev(-0.12, 0.64, -0.13, 0.12, 0.82, -0.03, 0.03); g.m = null; };
  seat(ex, ez, 0.24, ey); if (ty !== 'bus') seat(-ex, ez, 0.24, ey); if (!C && ez - 0.95 > z0 + 0.2) seat(0, ez - 0.86, half(ez - 0.9) * 0.82, ey - 0.02); if (ty === 'shuttle') seat(0, ez - 1.76, half(ez - 1.8) * 0.82, ey - 0.02);
  // steering wheel
  g.m = new T.Matrix4().makeRotationX(TILT).setPosition(ex + WHEEL[0], ey + WHEEL[1], ez + WHEEL[2]); g.mat(DK, 0.6, 0, 0, 'leather'); const at = (a) => [Math.cos(a) * RIM, Math.sin(a) * RIM, 0]; for (let i = 0; i < 20; i++) g.tube(at((i / 20) * PI * 2), at(((i + 1) / 20) * PI * 2), 0.0145, 0.0145, 6, 0); g.box(-RIM, -0.018, -0.008, RIM, 0.018, 0.008); g.bev(-0.055, -0.05, -0.02, 0.055, 0.05, 0.03, 0.015); g.m = null; return g.geo();
}
// takes the windows out of a finished car: [the car with holes, the panes]. The points stay shared
export function openUp(geo, ty) {
  const I = geo.index.array, M = geo.attributes.aM.array, C = geo.attributes.aC.array, P = geo.attributes.position.array, from = CAB[ty]?.[3] ?? -9, body = [], pane = []; for (let i = 0; i < I.length; i += 3) { const a = I[i], g = M[a * 4 + 3] === PAT.cglass && C[a * 4 + 2] > 4 && Math.min(P[a * 3 + 2], P[I[i + 1] * 3 + 2], P[I[i + 2] * 3 + 2]) >= from; (g ? pane : body).push(a, I[i + 1], I[i + 2]); }
  const mk = (L) => { const g = new T.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(new T.BufferAttribute(new I.constructor(L), 1)); return g; }, b = mk(body), p = mk(pane), tint = new Uint8Array(C.length); for (let i = 0; i < tint.length; i += 4) tint.set([70, 82, 88, 150], i); p.setAttribute('aC', new T.BufferAttribute(tint, 4, true)); return [b, p];
}
