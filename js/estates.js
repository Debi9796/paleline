// Where the towers of flats stand and what colour the old houses are. No other module but util.js: city.js needs this file first. hk.js dresses them
import { rng } from './util.js';
const PAINT = [[.86, .78, .68], [.80, .66, .60], [.70, .80, .74], [.88, .83, .66], [.68, .76, .82], [.84, .74, .76], [.78, .80, .76], [.74, .64, .52]];
// how much of it a block shows: everything next to the walled city, less towards the offices in the west
export const share = (bl) => (bl.i >= 6 ? 0.95 : bl.i >= 4 ? 0.7 : bl.i >= 2 ? 0.45 : 0.25);
// Plain data, after every block has been laid out and with its own dice, so nothing else moves. planned: blocks with a fixed plan stay as they are
export function estates(C, sec, planned) {
  const R = rng(1997);
  for (const bl of C.blocks) {
    const k = share(bl); if (bl.t === 'spire' || bl.t === 'site' || bl.t === 'park' || bl.t === 'plaza') continue;
    for (const s of [...bl.secs]) { if (s.y0 === 0) { if (R() < k) s.col = R.pick(PAINT); if (bl.i >= 6 && s.style !== 5 && R() < 0.6) s.style = 2; } }
    if (planned[`${bl.i},${bl.j}`]) continue;
    let n = bl.i >= 6 ? 3 : bl.i >= 3 ? 2 : 1; const tops = []; for (const s of [...bl.secs].sort((a, b) => b.W * b.D - a.W * a.D)) {
      if (!n || s.y0 > 0 || s.above.length || s.W < 23 || s.D < 23 || R() > k + 0.2) continue;
      const w = R.f(15.2, Math.min(20, s.W - 7)), d = R.f(15.2, Math.min(20, s.D - 7)), x = R.f(s.x0 + 3.4, s.x1 - 3.4 - w), z = R.f(s.z0 + 3.4, s.z1 - 3.4 - d), h = tops.length ? tops[0] + R.i(-3, 3) : R.i(17, 32); n--; tops.push(h);
      sec(bl, x, z, x + w, z + d, s.y1, h, 2, { base: s, hk: 1 + R.i(0, 5), seed: R.i(1, 999999), col: R.pick(PAINT) });
    }
  }
}
