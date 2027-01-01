// What the runners wear. The clothes are painted onto the picture of the body when they are chosen, so an outfit is only colours and a few lines: no files, no shaders.
import * as T from './lib/three.module.min.js';
import { letGo } from './tex.js';
import { gear } from './gear.js';
const rgb = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255], lin = (h) => rgb(h).map((v) => Math.pow(v / 255, 2.2));
const fade = (a, b, k) => { const p = rgb(a), q = rgb(b), [r, g, l] = p.map((v, i) => Math.round(v + (q[i] - v) * Math.max(0, k))); return (r << 16) | (g << 8) | l; };
const WHITE = 0xeef0f2, INK = 0x1b1d22, line = (d, w) => Math.abs(d) < w;
// The seven parts of a runner's clothes, five things for each. A look is seven digits, one for each part in this order; 0 is nothing, or the runner's own
export const PARTS = [
  ['Head', 'None', 'Cap', 'Cap, backwards', 'Beanie', 'Bucket hat', 'Headband'],
  ['Face', 'None', 'Glasses', 'Sunglasses', 'Face mask', 'Bandana', 'Goggles'],
  ['Neck', 'None', 'Scarf', 'Chain', 'Headphones', 'Tie', 'Neck warmer'],
  ['Torso', 'White line', 'T-shirt', 'Track top', 'Hoodie', 'Shirt', 'Jacket'],
  ['Arms', 'As the top', 'Long sleeves', 'Arm sleeves', 'Gloves', 'Fingerless gloves', 'Wristbands'],
  ['Legs', 'Track trousers', 'Jeans', 'Joggers', 'Cargos', 'Chinos', 'Shorts and tights'],
  ['Feet', 'White line', 'Trainers', 'Running shoes', 'High-tops', 'Boots', 'Dress shoes'],
];
export const OWN = '0000000', OTHER = '1003022'; // OTHER: the second runner in the menu
const OLD = { track: '0002022', court: '0001052', street: '0001011', utility: '0001034', office: '0004045', smart: '0044045' }; // outfits saved before the parts came
export const anyLook = () => Array.from({ length: 7 }, () => Math.floor(Math.random() * 6)).join('');
export const lookOf = (w) => (typeof w !== 'string' ? OWN : /^[0-5]{7}$/.test(w) ? w : Object.hasOwn(OLD, w) ? OLD[w] : OWN);
// top, legs: the colour at a spot of the body. x: to the side, y: height, 1 at the hips, z: to the front, all in body sizes; side: how far round the leg, 0 on its outside
const TOPS = [null,
  { sleeve: 0x2a2c31, hem: 0x2a2c31, top: (x, y, z) => { const a = Math.abs(x); return z > 0 && a < 0.075 && line(y - 1.31, 0.035) ? (line(y - 1.31, 0.006) || (x + 0.2) % 0.03 < 0.008 ? 0x2a2c31 : 0xd9552b) : z < 0 && a < 0.105 && line(y - 1.28, 0.1) && (y * 9 + 20) % 0.34 < 0.2 ? 0xe4e2da : 0x2a2c31; } },
  { sleeve: 0xb3202b, hem: 0xb3202b, long: true, top: (x, y) => (y > 1.36 ? INK : line(y - 1.36, 0.011) || line(y - 1.33, 0.004) ? WHITE : Math.abs(x) > 0.125 && y < 1.3 ? 0x7f141d : 0xb3202b) },
  // a pocket on the belly, two cords, a ribbed hem
  { sleeve: 0x6d747d, hem: 0x5d646c, long: true, top: (x, y, z, r) => { const a = Math.abs(x); return r < 0.095 && y > 1.5 ? 0x4c5259 : z > 0 && line(a - 0.024, 0.0035) && y > 1.33 ? WHITE : z > 0 && y > 1.03 && y < 1.15 && line(a - (0.115 - Math.max(0, y - 1.09) * 0.7), 0.0035) ? 0x474c53 : z > 0 && a < 0.115 && line(y - 1.15, 0.003) && a < 0.073 ? 0x474c53 : 0x6d747d; } },
  { sleeve: 0xb9cfe6, hem: 0, long: true, top: (x, y, z, r) => shirt(x, y, z, r, 0xb9cfe6, 0x9db7d2, 0x4a2c1b) },
  // open over a white T-shirt
  { sleeve: 0x4c5538, hem: 0x2b3022, long: true, top: (x, y, z, r) => { const a = Math.abs(x), v = 0.026 + Math.max(0, y - 1.1) * 0.07; return z > 0 && a < v ? WHITE : z > 0 && a < v + 0.006 ? 0xa9a38e : y < 1.03 || (r < 0.1 && y > 1.5) ? 0x2b3022 : z > 0 && y > 1.09 && y < 1.17 && line(a - 0.1 - (y - 1.13) * 0.4, 0.003) ? 0x2b3022 : 0x4c5538; } },
];
const LEGS = [() => 0x20242c,
  (y, s, z) => (line(Math.abs(s) - 0.004, 0.0016) ? 0xb98a4a : fade(0x4b6a8e, 0x7394b6, z > 0.02 ? 1 - Math.abs(y - 0.76) / 0.2 : 0)),
  (y, s) => (line(s - 0.012, 0.0065) || line(s + 0.012, 0.0065) ? WHITE : INK),
  (y, s) => (line(s, 0.075) && y > 0.58 && y < 0.78 ? (line(y - 0.735, 0.004) || !line(s, 0.07) ? 0x7d6d4c : 0xa8956b) : 0xb7a57c),
  (y, s) => (line(s, 0.0015) ? 0x1a2337 : 0x26324d),
  (y, s) => (y > 0.6 ? (line(s, 0.02) ? 0xf2c230 : 0x0e6f73) : line(y - 0.6, 0.006) ? 0xf2c230 : 0x17191d),
];
// up: how far a boot or a high shoe covers the leg
const FEET = [null, { shoe: 0xf0f1f2, sole: 0xffffff }, { shoe: 0xf2542d, sole: 0xf4f5f6 }, { shoe: 0xa3212c, sole: 0xf4f5f6, up: 0.17 }, { shoe: 0x8a6238, sole: 0x2b2420, up: 0.24 }, { shoe: 0x4a2a1a, sole: 0x1c120c }];
// what covers the bare arm: colour, from, to, in metres past the wrist (towards the shoulder is below nought)
const SLEEVES = [null, null, [0x15171b, -9, -0.02], [0x1b1d22, -0.035, 9], [0x1b1d22, -0.035, 0.085], [0xe9ebee, -0.085, -0.03]];
// buttons, a collar, and a belt where it is tucked in
function shirt(x, y, z, r, c, dark, belt) {
  const a = Math.abs(x); if (y < 0.985) return null; if (y < 1.022) return z > 0 && a < 0.022 ? (a < 0.014 && line(y - 1.003, 0.01) ? belt : 0xc8b27a) : belt;
  if (r < 0.088 && y > 1.52) return line(y - 1.525, 0.004) ? dark : 0xffffff & c; if (z > 0 && a < 0.016) return a < 0.0045 && (y * 11) % 1 < 0.1 ? 0xffffff : line(a - 0.0145, 0.0014) ? dark : c; return c;
}
// which part of the picture is what, in 512ths of its width and height, the head left out
const PART = {
  isa: (x, y) => (y < 143 && ((x > 47 && x < 84) || (x > 170 && x < 209)) ? 'shoe' : x >= 84 && x <= 171 ? 'top' : y > 278 ? 'legs' : x > 70 && x < 187 ? 'top' : y > 141 ? 'sleeve' : 'arm'),
  ren: (x, y) => (y >= 349 && ((x > 52 && x < 108) || (x > 147 && x < 201)) ? 'shoe' : x >= 80 && x <= 175 ? 'top' : y < 219 ? 'legs' : 'sleeve'),
};
const made = {};
const picture = (out, W, H) => { const t = new T.DataTexture(new Uint8Array(out.buffer, out.byteOffset, out.byteLength), W, H, T.RGBAFormat); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return letGo(t); };
// the picture of the body in these clothes, painted once
async function paint(av, id) {
  const O = TOPS[id[0]], L0 = LEGS[id[1]], F = FEET[id[2]], ownLegs = id[1] === '0', k = av.key, W = av.maps.c.image.width, H = av.maps.c.image.height, [C, N] = await Promise.all(['c', 'n'].map((m) => IMG(`assets/chars/${k}_${m}.webp`, W, H))), out = C.data, fold = N.data, src = new Uint8ClampedArray(out), g = av.g, P = g.attributes.position.array, U = g.attributes.uv.array, I = g.index.array, hip = av.hip, B = av.bind, part = PART[k], neck = B[4], end = g.groups[0].count;
  const put = (i, h, m = 1) => { const c = rgb(h), s = Math.max(0.45, Math.min(1.35, (1 + ((fold[i + 1] - 128) / 255) * 0.75 + ((fold[i] - 128) / 255) * 0.25) * m)); for (let j = 0; j < 3; j++) out[i + j] = c[j] * s; };
  for (let t = 0; t < end; t += 3) {
    const a = I[t], b = I[t + 1], c = I[t + 2], ax = (U[a * 2] / 65535) * W - 0.5, ay = (U[a * 2 + 1] / 65535) * H - 0.5, bx = (U[b * 2] / 65535) * W - 0.5, by = (U[b * 2 + 1] / 65535) * H - 0.5, cx = (U[c * 2] / 65535) * W - 0.5, cy = (U[c * 2 + 1] / 65535) * H - 0.5; if (ax + bx + cx > W * 1.5) continue;
    const D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(D) < 1e-6) continue; const e = 1.5 / Math.sqrt(Math.abs(D)), x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx) - 1)), x1 = Math.min(W / 2 - 1, Math.ceil(Math.max(ax, bx, cx) + 1)), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy) - 1)), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy) + 1));
    for (let Y = y0; Y <= y1; Y++) for (let X = x0; X <= x1; X++) {
      const v = ((X - ax) * (cy - ay) - (cx - ax) * (Y - ay)) / D, w = ((bx - ax) * (Y - ay) - (X - ax) * (by - ay)) / D, u = 1 - v - w; if (u < -e || v < -e || w < -e) continue; // a little past the edge, so no old colour shows at a seam
      const i = (Y * W + X) * 4, r = src[i], gr = src[i + 1], bl = src[i + 2]; 
      const x = (P[a * 3] * u + P[b * 3] * v + P[c * 3] * w) / hip, y = (P[a * 3 + 1] * u + P[b * 3 + 1] * v + P[c * 3 + 1] * w) / hip, z = (P[a * 3 + 2] * u + P[b * 3 + 2] * v + P[c * 3 + 2] * w) / hip;
      let what = part((X * 512) / W, (Y * 512) / H); if (what === 'shoe' && y > 0.2) what = 'top'; if (what === 'arm' || (r > 110 && r - bl > 28 && r > gr && bl > r * 0.4 && !(k === 'ren' && what === 'top' && y < (z < 0 ? 1.57 : 1.5)))) continue; // skin stays
      if (what === 'sleeve') { if (O) put(i, O.sleeve); continue; } const lum = (r + gr + bl) / 765; if (what === 'shoe') { if (F) put(i, lum > 0.72 ? F.sole : F.shoe, 0.62 + lum * 0.75); continue; }
      if (what === 'top' && !O) continue; if (what === 'legs' && F?.up > y) { put(i, line(y - F.up, 0.008) ? F.sole : F.shoe); continue; } if (what === 'legs' && ownLegs) continue;
      let h = what === 'top' ? O.top(x, y, z, Math.hypot(x - neck[0] / hip, z - neck[2] / hip)) : null;
      if (h === null) { const L = x > 0 ? 15 : 19, y2 = y * hip, f = Math.max(0, Math.min(1, (B[L][1] - y2) / (B[L][1] - B[L + 1][1]))), g2 = Math.max(0, Math.min(1, (B[L + 1][1] - y2) / (B[L + 1][1] - B[L + 2][1]))), zc = B[L][2] + (B[L + 1][2] - B[L][2]) * f + (B[L + 2][2] - B[L + 1][2]) * g2, xc = B[L][0] + (B[L + 1][0] - B[L][0]) * f + (B[L + 2][0] - B[L + 1][0]) * g2; h = L0(y, Math.abs(x * hip) > Math.abs(xc) ? z - zc / hip : 9, z - zc / hip); }
      put(i, h);
    }
  }
  return picture(out, W, H);
}
// The bare arms with sleeves, gloves or bands over them. The picture is the one of the right arm, which both arms share
async function paintArm(av, data, cover) {
  const { width: W, height: H } = data.maps.c.image, C = await IMG(`assets/arms/${av.key}_c.webp`, W, H), out = C.data, g = data.g, P = g.attributes.position.array, U = g.attributes.uv.array, J = g.attributes.joints.array, I = g.index.array, G = g.groups[0], e0 = av.bind[13], h0 = av.bind[14], d = [0, 1, 2].map((i) => h0[i] - e0[i]), l = Math.hypot(...d);
  const past = (v) => { let t = 0; for (let i = 0; i < 3; i++) t += ((P[v * 3 + i] - h0[i]) * d[i]) / l; return t; };
  for (let t = G.start; t < G.start + G.count; t += 3) {
    const v = [I[t], I[t + 1], I[t + 2]]; if (J[v[0] * 4] > 23) continue; const [[ax, ay], [bx, by], [cx, cy]] = v.map((i) => [(U[i * 2] / 65535) * W - 0.5, (U[i * 2 + 1] / 65535) * H - 0.5]), [pa, pb, pc] = v.map(past), D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(D) < 1e-6) continue;
    const e = 1.5 / Math.sqrt(Math.abs(D)), x1 = Math.min(W - 1, Math.ceil(Math.max(ax, bx, cx) + 1)), y1 = Math.min(H - 1, Math.ceil(Math.max(ay, by, cy) + 1));
    for (let Y = Math.max(0, Math.floor(Math.min(ay, by, cy) - 1)); Y <= y1; Y++) for (let X = Math.max(0, Math.floor(Math.min(ax, bx, cx) - 1)); X <= x1; X++) {
      const b = ((X - ax) * (cy - ay) - (cx - ax) * (Y - ay)) / D, c = ((bx - ax) * (Y - ay) - (X - ax) * (by - ay)) / D, a = 1 - b - c; if (a < -e || b < -e || c < -e) continue; const p = pa * a + pb * b + pc * c;
      for (const [col, from, to] of cover) if (p > from && p < to) { const i = (Y * W + X) * 4, q = rgb(col), m = Math.min(p - from, to - p) < 0.006 ? 0.72 : 1; for (let j = 0; j < 3; j++) out[i + j] = q[j] * m; }
    }
  }
  return picture(out, W, H);
}
const arms = new WeakMap(); // the pictures belong to the arms of one level and go when those go
export async function sleeve(rig) {
  const A = rig.arms, id = rig.look || OWN; if (!A) return; const O = TOPS[id[3]], n = +id[4], cover = []; if (n === 1 || O?.long) cover.push([O ? O.sleeve : 0x20242c, -9, -0.004]); if (SLEEVES[n]) cover.push(SLEEVES[n]); const data = A.data, hooked = rig.hooked || '';
  // the arm with the grappling hook has half a sleeve: nothing that comes down from the shoulder
  await Promise.all([['R', A.u], ['L', A.uL]].map(async ([side, u]) => {
    const C = hooked === side ? cover.filter((c) => c[1] > -9) : cover; if (!C.length) { u.uMapC.value = data.maps.c; return; }
    let m = arms.get(data); if (!m) arms.set(data, (m = {})); const key = C.join(); const map = await (m[key] ||= paintArm(rig.av, data, C).catch((e) => { delete m[key]; throw e; })); if (rig.look === id && A.data === data && (rig.hooked || '') === hooked) u.uMapC.value = map;
  }));
}
// puts a look on a body. Returns once it is on
export async function wear(rig, w) {
  const av = rig.av, id = PART[av.key] ? lookOf(w) : OWN, body = id[3] + id[5] + id[6], own = body === '000', key = av.key + body; rig.look = id; const map = own ? av.maps.c : await (made[key] ||= paint(av, body).catch((e) => { delete made[key]; throw e; })); if (rig.look !== id) return;
  rig.uni('uMapC', map); const O = TOPS[id[3]]; rig.cut = O ? lin(O.sleeve) : null; rig.arms?.sleeves(); await sleeve(rig); if (rig.look === id) rig.carry(gear(av, id));
}
export const hemOf = (id) => { const O = TOPS[id[3]]; return !O ? null : O.hem ? lin(O.hem) : false; };
