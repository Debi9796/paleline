// Browser start-up: file loading, first sizing, the frame loop.
const $ = (id) => document.getElementById(id), bar = $('bar'), msg = $('msg'), box = $('load');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let told = '', dead = false, step = 'Opening the city', bytes = 0, painted = 0;
// storage can be missing or locked, for example in a framed page
// the name of the window outlives a reload, so it stands in where storage is locked
const inName = () => { try { const o = JSON.parse(globalThis.name || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } }, toName = (k, v) => { try { const o = inName(); if (v === null) delete o[k]; else o[k] = v; globalThis.name = JSON.stringify(o); } catch {} };
// a full storage can still be read but no longer written, so what stands in the name is the newer answer. It goes as soon as the storage takes the key again
const keep = { get(k) { const n = inName()[k]; if (n !== undefined) return n; try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); if (inName()[k] !== undefined) toName(k, null); } catch { toName(k, v); } } };
// a note that a start is under way. If it is still there next time, this device could not finish it
const NOTE = 'paleline.start', FINE = 'paleline.fine', AT = 'paleline.at', NO = 'paleline.no', AGAIN = 'paleline.again', SLOW = 'paleline.slow', FAST = 'paleline.fast', LONG = 'paleline.long', CARD = 'paleline.card', MEND = 'paleline.mend', REFUSED = 'paleline.refused', BUILD = '1 January, fifth'; let starting = false, stepAt = performance.now();
// GEN: goes up when the drawing changes enough that a stop under an earlier version says nothing about this one
const GEN = 7;
// tier: how much of the picture is being drawn or made ready right now. card: the graphics chip. said: what the browser said about the last stop
let tier = 'base', card = '', said = '', t00 = Date.now();
let refused = null; // which shaders the browser would not take (guard.js)
const recall = (k) => { try { return JSON.parse(keep.get(k)); } catch { return null; } };
// remember the level that stopped the card, where, when, and how many times that has happened
const blame = (q, at, fix = true) => { const o = recall(NO), m = fix && mend(q, at); keep.set(NO, JSON.stringify({ q, at, card, t: Date.now(), g: GEN, m, n: m ? 0 : fix && mended().l.includes('*') ? 9 : (o?.g === GEN && o.q === q ? o.n || 1 : 0) + 1 })); return m; };
// a surface that stopped the card is drawn by its small stand-in from then on (standIn in base.js), and the level stays. This is for the light renderer only: when a stronger level stops the card, the light one, which ran, is used instead. If something else stops it after that, every surface gets one. If even that fails, the level goes down for good
const DRAWS = /^(Painting|Placing|Warming|Laying|Every surface|Better graphics|Lighting|First pictures)/; // the steps that give the card work
const mended = () => { const o = recall(MEND); return o?.g === GEN && Array.isArray(o.l) ? o : { g: GEN, l: [] }; };
// Every browser on Windows hands its drawing to Direct3D, and there the large surface shaders stopped cards of two makers. So on Windows every surface has a small one with real light ('+' in base.js), from the first start and on every level. The name of the card can be hidden, the system is not
const WIN = /Windows/i.test(navigator.userAgent); let direct = WIN;
const plain = () => mended().l;
function mend(q, at) {
  const o = mended(); if (!/^(low|phone)$/.test(q) || o.l.includes('*') || !DRAWS.test(at || '')) return false;
  const n = /^(?:Every surface once|Warming up|Better graphics): (world|worldI|wreck|facade|facadeOpen|skin|arm\w*|hair|cloth|glass|pool|beam)(?:, |$)/.exec(at || '')?.[1]; o.l = direct ? [o.l.length ? '*' : '+'] : n && !o.l.length ? (/^(world|wreck)/.test(n) ? ['world', 'worldI', 'wreck'] : /^facade/.test(n) ? ['facade', 'facadeOpen'] : [n]) : [...o.l, '*']; keep.set(MEND, JSON.stringify(o)); return true;
}
box.classList.add('on'); $('again').addEventListener('click', () => location.reload());

// stop everything and say what happened, with a button to try again
function facts(at, q) { const n = recall(NO); return [`Paleline, ${BUILD}`, `Stopped at: ${at}`, `Picture: ${q}`, `Card: ${card || n?.card || 'not known'}`, `Browser says: ${(said || why || 'nothing').replace(/\s+/g, ' ').slice(0, 200)}`, `After: ${Math.round((Date.now() - t00) / 1000)} s`, `Longest step: ${keep.get(LONG) || 'not known'}`, `Screen: ${innerWidth} x ${innerHeight} at ${devicePixelRatio || 1}`, `Browser: ${navigator.userAgent}`, `Surfaces: ${mended().l.includes('*') ? 'plain' : direct ? 'small' : mended().l.length ? 'full, but not ' + mended().l.join(', ') : 'full'}`, ...(refused?.why.length || refused?.size ? [`Refused: ${[...refused.why, [...refused.keys()].join(', ')].join('; ').slice(0, 700)}`] : []), ...(n && n.at !== at ? [`Before that: ${n.at} (${n.q})`] : [])].join('\n'); }
let sheet = null, words = null;
function details(at, q) {
  if (!sheet) {
    const d = (sheet = document.createElement('div')); d.setAttribute('id', 'facts'); const t = (words = document.createElement('pre')), b = document.createElement('button'); b.className = 'lnk'; b.textContent = 'Copy these details'; d.appendChild(t); d.appendChild(b); box.appendChild(d);
    b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(t.textContent); } catch { const r = document.createRange(); r.selectNodeContents(t); const g = getSelection(); g.removeAllRanges(); g.addRange(r); try { document.execCommand('copy'); } catch {} } b.textContent = 'Copied'; });
  }
  sheet.hidden = false; words.textContent = facts(at, q);
}
function fail(s, at = step) {
  if (dead) return; dead = true; if (starting) { starting = false; keep.set(NOTE, null); } const G = globalThis.PALELINE; try { G?.ui?.pause(); G?.input?.unlock(); G?.audio?.mute(true); } catch {}
  $('menu').hidden = true; $('touch').hidden = true; box.hidden = false; box.classList.add('bad'); msg.textContent = s; $('size').textContent = ''; $('again').hidden = false; $('again').focus(); details(at, tier);
}
function line() { if (msg.textContent !== step) msg.textContent = step; $('size').textContent = bytes > 1e5 ? `${(bytes / 1e6).toFixed(1)} MB loaded` : ''; }
// let the browser draw, but not so often that drawing slows the loading
async function paint(force) {
  if (!force && performance.now() - painted < 60) return;
  await Promise.race([new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))), wait(120)]); painted = performance.now();
}
// what to do when the picture failed for good, set by start(). The page opens again by itself, but only once in two minutes: a third stop would make the browser pause 3D
let lost = null; const soon = () => { const d = Date.now() - (+keep.get(AGAIN) || 0); return d < 0 || d > 125e3; };
function reopen() { keep.set(AGAIN, String(Date.now())); const go = () => { if (document.hidden) return; document.removeEventListener('visibilitychange', go); setTimeout(() => location.reload(), 2500); }; document.addEventListener('visibilitychange', go); go(); }
const unproven = (q) => { keep.set(FAST, null); if (rank(keep.get(FINE)) >= rank(q)) keep.set(FINE, null); };
let back = null; // set while the browser gives the graphics card back
async function say(f, s) { if (dead) await new Promise(() => {}); if (back) await back; step = s; if (s !== told) keep.set(AT, (told = s)), stepAt = performance.now(); bar.style.transform = `scaleX(${f})`; line(); await paint(); }

// ---- files. Each one gets three tries. A try has failed when nothing at all has arrived for 20 seconds: on a slow line a file can wait longer than that for its turn while others come in
let heard = 0;
async function download(url) {
  const stop = new AbortController(); let timer; const look = () => { const left = heard + 20000 - performance.now(); if (left <= 0) stop.abort(); else timer = setTimeout(look, left); }, alive = () => { heard = performance.now(); clearTimeout(timer); timer = setTimeout(look, 20000); }; let mine = 0;
  try {
    alive(); const r = await fetch(url, { signal: stop.signal }); if (!r.ok) throw new Error('Status ' + r.status);
    if (!r.body?.getReader) return await r.arrayBuffer();
    const rd = r.body.getReader(), parts = []; let told = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; alive(); parts.push(value); mine += value.length; bytes += value.length; if (performance.now() - told > 200) { told = performance.now(); line(); } }
    const out = new Uint8Array(mine); let n = 0; for (const p of parts) { out.set(p, n); n += p.length; } return out.buffer;
  } catch (e) { bytes -= mine; throw e; } finally { clearTimeout(timer); }
}
async function again(what, f) {
  for (let i = 0; ; i++) {
    try { return await f(); } catch (e) {
      if (e instanceof SyntaxError || i === 2) { console.error(what, e); throw Object.assign(new Error('missing'), { file: what, syntax: e instanceof SyntaxError, why: e.message }); }
      msg.textContent = `${step}. One file did not arrive, trying again`; await wait(500 + i * 1200);
    }
  }
}
// the published page can only carry text and pictures, so the character data travels as base64 in a text file next to it
function unpack(buf) {
  let s = new TextDecoder('latin1').decode(buf);
  try {
    if (Uint8Array.fromBase64) { const u = Uint8Array.fromBase64(s); return u.byteLength === u.buffer.byteLength ? u.buffer : u.slice().buffer; }
    if (/\s/.test(s)) s = s.replace(/\s+/g, ''); const out = new Uint8Array(Math.floor((s.replace(/=+$/, '').length * 3) / 4)); let n = 0;
    for (let i = 0; i < s.length; i += 65536) { const b = atob(s.slice(i, i + 65536)); for (let j = 0; j < b.length; j++) out[n++] = b.charCodeAt(j); }
    return out.buffer;
  } catch { throw new Error('Not a data file'); }
}
const file = (p) => download(new URL('../' + p, import.meta.url));
globalThis.READ = (p) => again(p, async () => (p.endsWith('.bin') ? unpack(await file(p.slice(0, -3) + 'txt')) : file(p)));
globalThis.IMG = async (p, w, h) => {
  const b = new Blob([await READ(p)], { type: 'image/webp' }), im = new Image(), url = URL.createObjectURL(b); let pic = im;
  im.decoding = 'async'; im.src = url; try { await im.decode(); } catch { pic = await createImageBitmap(b); }
  const c = document.createElement('canvas'); c.width = w || pic.naturalWidth || pic.width; c.height = h || pic.naturalHeight || pic.height;
  const g = c.getContext('2d', { willReadFrequently: true, colorSpace: 'srgb' }); g.drawImage(pic, 0, 0, c.width, c.height); URL.revokeObjectURL(url); return g.getImageData(0, 0, c.width, c.height);
};
// a module that arrives but breaks is not a missing file, so only a failed download is tried again
// the browser never gives up on a module that does not answer, so after a while the page says so (#slow)
const part = async (name, f) => { const t = setTimeout(() => box.classList.remove('on'), 15000); try { return await fetched(name, f); } finally { clearTimeout(t); box.classList.add('on'); } };
const fetched = (name, f) => again(name, () => f().catch((e) => { throw /import|fetch|module/i.test(e.message) ? e : Object.assign(new SyntaxError(e.message), { cause: e }); }));

// the mark of the studio, once per visit. Any key or touch goes on at once
const studio = () => new Promise((done) => {
  const d = document.createElement('div'); d.id = 'studio'; d.setAttribute('role', 'img'); d.setAttribute('aria-label', 'Pale Vortex');
  d.innerHTML = '<svg viewBox="-42 -42 84 84" aria-hidden="true"><path d="M9.0 0.0L9.4 1.3L9.6 2.7L9.6 4.2L9.3 5.8L8.9 7.4L8.2 9.0L7.2 10.5L6.0 12.0L4.5 13.3L2.7 14.5L0.7 15.5L-1.5 16.3L-3.9 16.7L-6.5 16.8L-9.2 16.6L-12.0 15.9L-14.8 14.8L-17.5 13.3L-20.2 11.3L-22.6 8.8L-24.9 5.9L-26.7 2.6L-28.2 -1.2L-29.2 -5.4L-29.6 -9.8L-29.4 -14.5L-29.4 -14.5L-29.2 -10.8L-28.6 -7.7L-27.8 -4.7L-26.8 -1.9L-25.5 0.9L-24.1 3.4L-22.4 5.7L-20.6 7.7L-18.6 9.6L-16.5 11.1L-14.3 12.5L-12.0 13.5L-9.6 14.2L-7.3 14.6L-4.9 14.8L-2.6 14.6L-0.4 14.1L1.7 13.3L3.6 12.2L5.3 10.9L6.7 9.4L7.8 7.7L8.6 5.9L9.1 4.0L9.2 2.0L9.0 0.0ZM2.8 8.6L1.7 9.3L0.4 9.9L-1.1 10.4L-2.6 10.7L-4.3 10.7L-6.0 10.5L-7.8 10.1L-9.5 9.4L-11.3 8.4L-13.0 7.1L-14.5 5.5L-15.9 3.6L-17.1 1.5L-18.0 -1.0L-18.6 -3.6L-18.8 -6.5L-18.7 -9.5L-18.1 -12.6L-17.0 -15.7L-15.4 -18.8L-13.3 -21.8L-10.7 -24.6L-7.6 -27.2L-3.9 -29.4L0.2 -31.2L4.7 -32.4L4.7 -32.4L1.2 -31.1L-1.5 -29.6L-4.1 -27.9L-6.5 -26.0L-8.7 -24.0L-10.6 -21.9L-12.3 -19.6L-13.7 -17.2L-14.9 -14.8L-15.7 -12.3L-16.3 -9.8L-16.5 -7.2L-16.5 -4.8L-16.2 -2.4L-15.5 -0.1L-14.7 2.0L-13.5 4.0L-12.1 5.7L-10.5 7.2L-8.7 8.4L-6.9 9.3L-4.9 9.8L-2.9 10.0L-1.0 9.9L0.9 9.4L2.8 8.6ZM-7.3 5.3L-8.3 4.5L-9.3 3.4L-10.2 2.2L-10.9 0.8L-11.5 -0.7L-11.9 -2.4L-12.0 -4.3L-11.9 -6.2L-11.5 -8.2L-10.8 -10.2L-9.7 -12.1L-8.4 -14.0L-6.7 -15.8L-4.6 -17.4L-2.3 -18.8L0.3 -19.9L3.2 -20.7L6.4 -21.1L9.7 -21.0L13.1 -20.5L16.6 -19.4L20.1 -17.8L23.5 -15.6L26.7 -12.8L29.7 -9.5L32.3 -5.5L32.3 -5.5L30.0 -8.5L27.7 -10.6L25.3 -12.5L22.8 -14.2L20.2 -15.7L17.5 -16.9L14.8 -17.8L12.1 -18.4L9.4 -18.7L6.8 -18.7L4.3 -18.5L1.8 -18.0L-0.5 -17.2L-2.7 -16.1L-4.7 -14.8L-6.5 -13.3L-8.0 -11.6L-9.2 -9.7L-10.1 -7.8L-10.7 -5.7L-10.9 -3.6L-10.9 -1.6L-10.4 0.3L-9.7 2.2L-8.7 3.8L-7.3 5.3ZM-7.3 -5.3L-6.8 -6.6L-6.1 -7.8L-5.3 -9.0L-4.2 -10.2L-2.9 -11.2L-1.4 -12.0L0.3 -12.7L2.2 -13.2L4.2 -13.4L6.3 -13.4L8.5 -13.0L10.8 -12.3L13.0 -11.2L15.1 -9.8L17.2 -8.0L19.0 -5.8L20.7 -3.3L22.0 -0.5L23.0 2.7L23.5 6.2L23.6 9.8L23.1 13.6L22.1 17.6L20.4 21.5L18.2 25.3L15.2 29.0L15.2 29.0L17.3 25.9L18.6 23.1L19.7 20.2L20.6 17.2L21.2 14.3L21.5 11.4L21.5 8.6L21.2 5.8L20.7 3.2L19.9 0.7L18.9 -1.7L17.6 -3.8L16.2 -5.8L14.5 -7.6L12.6 -9.1L10.7 -10.3L8.6 -11.2L6.4 -11.7L4.3 -12.0L2.1 -11.9L0.1 -11.5L-1.8 -10.8L-3.5 -9.8L-5.0 -8.6L-6.3 -7.1L-7.3 -5.3ZM2.8 -8.6L4.1 -8.5L5.5 -8.3L7.0 -7.8L8.4 -7.1L9.7 -6.2L11.0 -5.0L12.2 -3.6L13.2 -2.0L14.1 -0.1L14.7 1.9L15.0 4.1L15.0 6.4L14.7 8.9L14.0 11.4L12.9 13.9L11.4 16.3L9.6 18.6L7.2 20.8L4.5 22.7L1.4 24.3L-2.0 25.5L-5.8 26.2L-9.9 26.4L-14.1 26.1L-18.5 25.1L-22.9 23.5L-22.9 23.5L-19.3 24.5L-16.2 24.8L-13.1 25.0L-10.0 24.9L-7.1 24.5L-4.2 23.9L-1.5 23.1L1.0 22.0L3.3 20.7L5.5 19.2L7.4 17.4L9.1 15.6L10.5 13.6L11.7 11.4L12.5 9.2L13.0 7.0L13.3 4.7L13.2 2.5L12.7 0.3L12.0 -1.7L11.0 -3.5L9.7 -5.1L8.2 -6.4L6.6 -7.4L4.8 -8.2L2.8 -8.6Z"/></svg><p>Pale Vortex</p>';
  const end = (e) => { e?.preventDefault?.(); if (!d.isConnected) return; clearTimeout(t); removeEventListener('keydown', end, true); d.remove(); done(); }, t = setTimeout(end, 4200); d.addEventListener('click', end); addEventListener('keydown', end, true); document.body.appendChild(d);
});

// the typeface must never hold up the game, so it is asked for here and not in the page head
async function typeface() {
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Archivo+Narrow:wght@400;500;600&family=Archivo:wdth,wght@125,800&display=swap';
  await new Promise((r) => { l.onload = l.onerror = r; document.head.appendChild(l); });
  await Promise.all(['400 20px "Archivo Narrow"', '500 20px "Archivo Narrow"', '600 20px "Archivo Narrow"', '800 expanded 20px Archivo'].map((f) => document.fonts?.load?.(f))).catch(() => {});
}

// ---- can this browser draw the city, and how well?
// The browser can refuse for a moment after a graphics crash, or refuse only the strong card, so it is asked in several ways and more than once. why: what the browser itself says about it
let why = '';
// Chromium refuses a page for two minutes after the graphics card stopped twice under it
const BLOCKED = /context loss|blocked/i;
async function cool() {
  const at = recall(NO)?.at || keep.get(AT), end = Date.now() + 130000; box.classList.add('bad'); msg.style.whiteSpace = 'pre-line'; details(at || 'before the city', recall(NO)?.q || 'base');
  for (let left; (left = Math.ceil((end - Date.now()) / 1000)) > 0; await wait(500)) msg.textContent = `The city was too heavy for the graphics card, and the browser has paused 3D for two minutes.\nLeave this page open. It starts again by itself in ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}, with the simplest picture.`;
  box.classList.remove('bad'); if (sheet) sheet.hidden = true; why = ''; return graphics();
}
// One context, the one the game draws with. The strong card is asked for first. Browsers on Windows ignore that and stay on the card Windows gave them, so there the player has to choose it (gpuTip)
async function context() {
  const base = { alpha: true, depth: true, stencil: false, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false }, ask = [{ powerPreference: 'high-performance' }, {}, { powerPreference: 'low-power' }];
  for (const ms of [0, 400, 1500]) {
    if (BLOCKED.test(why)) return null; // asking again does not help, only time does
    if (ms) { msg.textContent = 'Waiting for the graphics card'; await wait(ms); }
    for (const o of ask) {
      const c = $('game'), bad = (e) => { if (e.statusMessage) why = String(e.statusMessage); }; c.addEventListener('webglcontextcreationerror', bad); let gl = null; try { gl = c.getContext('webgl2', { ...base, ...o }); } catch (e) { why ||= e.message; } c.removeEventListener('webglcontextcreationerror', bad);
      if (gl && !gl.isContextLost?.()) { const f = gl.getShaderPrecisionFormat.bind(gl); gl.getShaderPrecisionFormat = (...a) => f(...a) || { precision: 23, rangeMin: 127, rangeMax: 127 }; return gl; } // strict privacy settings hide even that answer
      if (gl) { const n = c.cloneNode(false); c.replaceWith(n); }
    }
  }
  return null;
}
// what to do about it, in the order that is worth trying. A browser that still draws the older WebGL is too old or set that way; one that draws nothing has switched 3D off
function no3D() {
  let old = null; try { old = document.createElement('canvas').getContext('webgl'); } catch {} const seen = why.replace(/\s+/g, ' ').slice(0, 160);
  return (old ? 'This browser has no WebGL 2, which the city needs.\n' : 'The browser has switched 3D drawing off. A graphics crash can do that until the browser is started again.\n')
    + '1. Close every window of this browser, then open the page again.\n2. If it is still off, open the browser settings, search for \u201cgraphics acceleration\u201d, turn it on and restart the browser.\n3. Update the browser and the graphics driver, or try Chrome, Edge or Firefox.' + (seen ? `\nThe browser says: ${seen}` : '') + (keep.get(AT) ? `\nLast step reached: ${keep.get(AT)}` : '');
}
async function graphics() {
  const gl = await context(); if (!gl) return null;
  const x = gl.getExtension('WEBGL_debug_renderer_info'), name = String((x && gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || '');
  const ok = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  const touch = matchMedia('(pointer: coarse)').matches, chip = (/Adreno|Mali|Xclipse|PowerVR|Immortalis/i.test(name) && !/Direct3D/i.test(name)) || (/Apple GPU/i.test(name) && navigator.maxTouchPoints > 0);
  return { gl, ok, name, touch, phone: touch || chip, slow: /SwiftShader|llvmpipe|Basic Render|Software/i.test(name) };
}
const LEVELS = ['base', 'phone', 'low', 'medium', 'high', 'ultra'], UNDER = { ultra: 'high', high: 'medium', medium: 'low', low: 'base', phone: 'base', base: 'base' }, rank = (q) => LEVELS.indexOf(q);
// the level this graphics chip starts on. Strong cards of the last few years get everything
function level({ name: n, phone, slow }) {
  if (phone) return 'phone'; if (slow) return 'low';
  if (/RTX\s*(30[7-9]0|40[6-9]0|50[6-9]0|[456]000)|Radeon RX\s*(6[89]\d0|7[7-9]00|79\d0|90\d0)|Apple M\d+ (Max|Ultra)/i.test(n)) return 'ultra';
  if (/RTX|Radeon (RX\s*(5[67]|6|7|9)\d\d|Pro W)|GTX\s*(9[78]0|10[78]0|16\d0)|Arc(\(TM\))? [AB][57]\d0|Apple M\d/i.test(n)) return 'high';
  if (/Intel.*(HD|UHD) Graphics|GeForce (MX|GT |[678]\d\dM?|9[1-4]0M)|Radeon (HD|R[2-7]|Vega [3-6]\b)|Mali|Adreno|PowerVR/i.test(n)) return 'low';
  // graphics inside the processor (Radeon 780M, Radeon Graphics, Iris, Arc without a number) and everything unknown: the light renderer. A Radeon 780M stopped at the full surfaces of Medium
  return /GeForce|Quadro|Radeon (RX|Pro)/i.test(n) ? 'medium' : 'low';
}
// what the first version of the game chose by itself. It did not write down who had chosen, so a saved level equal to this one was most likely not the player's
const before = ({ name, phone, slow }) => (phone ? 'phone' : slow ? 'low' : /RTX|Radeon RX|Apple M\d/i.test(name) ? 'high' : 'medium');
// by: 'you' for a level picked in Settings, 'auto' for this page's own choice, 'crash' for the light one after a start that failed
function saved(gpu) {
  try { const s = JSON.parse(keep.get('paleline.set')); if (!LEVELS.includes(s?.quality)) return null; return s.by === 'auto' || (!s.by && s.quality === before(gpu)) ? null : { q: s.quality, by: s.by || 'you' }; } catch { return null; }
}
// "ANGLE (NVIDIA, NVIDIA GeForce RTX 4070 Laptop GPU (0x2820) Direct3D11 vs_5_0 ps_5_0, D3D11)" becomes "NVIDIA GeForce RTX 4070 Laptop GPU"
const chip = (n) => { const m = n.match(/^ANGLE \([^,]*, (.*?)(?: \(0x| Direct3D|, |\)$)/); return (m ? m[1].replace(/^ANGLE Metal Renderer: /, '') : n).replace(/\((R|TM)\)/g, '').replace(/[<>&]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60); };

// Brave hides the name of the card behind words that change from one start to the next. That is not another card
const HIDDEN = 'hidden by the browser', named = (n) => (/NVIDIA|GeForce|RTX|GTX|Quadro|AMD|Radeon|Intel|Iris|\bArc\b|Apple|Adreno|Mali|PowerVR|Xclipse|Immortalis|Qualcomm|SwiftShader|llvmpipe|Basic Render|Software|Direct3D|Microsoft/i.test(n || '') ? n : HIDDEN);

async function start() {
  let gpu = await graphics(); for (let i = 0; !gpu && BLOCKED.test(why) && i < 3; i++) gpu = await cool();
  if (!gpu) { msg.style.whiteSpace = 'pre-line'; return fail(no3D()); }
  if (!gpu.ok) return fail(navigator.brave ? 'Brave hides what this graphics chip can do, so the city cannot start.\nClick the lion in the address bar and turn Shields off for this page, or allow fingerprinting, then try again.' : 'This graphics chip is missing a feature the city needs. Update the graphics driver, or open the page on another device.');
  // another card than last time: what the old one could or could not do says nothing about this one
  direct ||= /Direct3D/i.test(gpu.name); card = named(chip(gpu.name)); if (!gpu.slow && card !== HIDDEN) { const was = named(keep.get(CARD) || recall(NO)?.card); if (was !== HIDDEN && was !== card) { for (const k of [NO, FINE, FAST, SLOW, NOTE, AT, REFUSED]) keep.set(k, null); const s = recall('paleline.set'); if (s) keep.set('paleline.set', JSON.stringify({ ...s, by: 'auto' })); } keep.set(CARD, card); }
  const crash = keep.get(NOTE); { const o = recall(NO); if (o && (o.g !== GEN || !LEVELS.includes(o.q))) keep.set(NO, null); else if (o && !(o.t <= Date.now())) keep.set(NO, JSON.stringify({ ...o, t: Date.now() })); } // a clock that was set back must not lock a level forever
  if (LEVELS.includes(crash) && crash !== 'base') { if (DRAWS.test(keep.get(AT) || '')) blame(crash, keep.get(AT)); unproven(crash); } starting = true; keep.set(NOTE, 'base');
  // leaving on purpose is not a crash, and a page in the background may be thrown away at any time
  document.addEventListener('visibilitychange', () => { if (!dead && (starting || globalThis.PALELINE?.growing)) keep.set(NOTE, document.hidden ? null : tier); }); addEventListener('pagehide', () => { if (!dead) keep.set(NOTE, null); });
  const type = typeface(); await say(0.01, 'Fetching the city');
  const { Game, SET } = await part('the game', () => import('./main.js')), { UI } = await part('the menus', () => import('./ui.js')), { QUALITY } = await part('the graphics', () => import('./gfx/pipeline.js')), { useStandIns } = await part('the graphics', () => import('./gfx/base.js')), { down } = await part('the graphics', () => import('./gfx/guard.js'));
  // shaders that were refused before start with their simpler ones. Another version of the game asks for all of them again
  refused = down; { const o = recall(REFUSED); if (o?.b === BUILD && Array.isArray(o.l)) for (const e of o.l) if (Array.isArray(e)) down.set(e[0], e[1]); } down.save = () => keep.set(REFUSED, JSON.stringify({ b: BUILD, l: [...down] })); useStandIns(plain());
  const { phone } = gpu, cv = $('game');
  const G = (globalThis.PALELINE = new Game(cv, $('hud'), gpu.gl));
  if (G.sex !== 'ren') G.sex = SET.sex = 'isa';
  // want: the picture this device should end up with. A level that has run well before is opened at once. Everything else starts with the simplest picture and grows into it while the city is already on the screen
  const no = recall(NO), own = saved(gpu), proven = keep.get(FINE); G.best = QUALITY[level(gpu)] ? level(gpu) : 'high'; // Direct3D (every browser on Windows) stays on Balanced unless the player picks more
  const d3d = direct, floor = rank(G.best) > rank('medium') && !d3d ? 'high' : 'low'; let want = own?.by === 'you' ? LEVELS[Math.min(rank(own.q), Math.max(rank(floor), rank(proven)))] : phone ? G.best : LEVELS[Math.min(Math.max(rank(floor), rank(proven)), rank(G.best))]; if (gpu.slow && own?.by !== 'you') want = 'base';
  // a level that ran smoothly last time earns the next one up, as far as this card is meant to go. One that was too slow is not chosen again
  if (!phone && !gpu.slow) { const slow = own?.by !== 'you' && keep.get(SLOW), top = own?.by === 'you' ? own.q : G.best; if (proven === want && keep.get(FAST) === want && rank(want) < rank(top) && !d3d) want = want === 'low' && rank(top) >= rank('high') ? 'high' : LEVELS[rank(want) + 1]; if (slow && rank(want) >= rank(slow)) want = UNDER[slow] || 'medium'; }
  // after a stop a level below is used, and the strong ones only come back when the player picks them. Medium gets one second chance on a later day
  const barred = (q, n = recall(NO)) => n && !n.m && rank(q) >= rank(n.q) && !(rank(n.q) <= rank('medium') && (n.n || 1) < 2 && Date.now() - n.t > 864e5); const below = (n) => (!phone && !/^(Playing|First pictures)/.test(n.at || '') && rank(n.q) > rank('low') ? 'low' : UNDER[n.q]); if (barred(want)) want = below(no); if (mended().l.includes('*') && rank(want) > rank('low')) want = 'low';
  // what 'Automatic' means right now: never further than one careful step
  G.auto = () => { const q = phone ? G.best : LEVELS[Math.min(Math.max(rank(floor), rank(keep.get(FINE))), rank(G.best))]; return barred(q) ? below(recall(NO)) : q; };
  // the browser pauses 3D when a card stops twice within two minutes, so the simple picture stays that long
  const due = no ? no.t + 13e4 : 0, rests = Date.now() < due, small = proven !== want || rests; SET.quality = want; SET.by = own?.by === 'you' && own.q === want ? 'you' : 'auto'; tier = small ? 'base' : want; keep.set(NOTE, tier);
  G.gpu = card === HIDDEN ? 'a graphics card that the browser hides' : card; if (!phone && G.best === 'low' && /Windows/i.test(navigator.userAgent)) { const app = /Claude\//.test(navigator.userAgent) ? 'Claude' : /Edg\//.test(navigator.userAgent) ? 'Microsoft Edge' : /Firefox\//.test(navigator.userAgent) ? 'Firefox' : 'this browser'; G.gpuTip = `Running on ${G.gpu}. Does this computer have a stronger graphics card? In Windows, open Settings, System, Display, Graphics. Add ${app}, choose High performance, then close ${app} completely and open it again.`; }
  let drawn = false, given = null; cv.addEventListener('webglcontextrestored', () => given?.());
  cv.addEventListener('webglcontextlost', (e) => {
    e.preventDefault(); if (dead) return; const at = `${step}, ${((performance.now() - stepAt) / 1000).toFixed(1)} s into it`; said = e.statusMessage || 'context lost'; msg.style.whiteSpace = 'pre-line';
    // nothing has been sent to the card yet: most browsers give it back within a second or two, and the loading goes on where it was
    if (!drawn && !back) { msg.textContent = 'Waiting for the graphics card'; back = Promise.race([new Promise((r) => { given = () => r(1); }), wait(12000)]).then((ok) => { back = null; if (!ok) { fail('The browser took the graphics card away while the city was loading, and did not give it back.\nClose other pages that draw in 3D, then try again.', at); return new Promise(() => {}); } }); return; }
    lost(at);
  });
  lost = (at, gone = true) => {
    if (dead) return; msg.style.whiteSpace = 'pre-line'; const q = tier, one = soon(), quietly = gone && one && (document.hidden || (/^Playing/.test(step) && performance.now() - stepAt > 3e5)); starting = false; keep.set(NOTE, null);
    // in the background or after minutes of steady play it is the computer that went to sleep or the driver that started over, not the level. A second time soon after is no accident
    if (quietly && Date.now() - (+keep.get(AGAIN) || 0) > 6e5) { fail('The graphics card was taken away for a moment. The city opens again by itself.', at); return reopen(); }
    const m = blame(q, at, gone); unproven(q);
    if (q === 'base') { fail(one ? 'The graphics card stopped. The city opens again by itself.' : `The graphics card stopped.\nWait two minutes, then try again. If it happens again, copy the details below and send them to the maker of this game.`, at); return one && reopen(); }
    // the fuller picture was too much: open the city again with the simplest one, once and by itself
    fail(`${m ? 'One surface of the fuller picture stopped the graphics card. It is drawn in a simpler way from now on.' : gone ? 'The fuller picture was too much for the graphics card.' : 'The fuller picture did not work here.'}${one ? ' The city opens again by itself with a simpler one.' : ' Wait two minutes, then try again. The city then opens with a simpler one.'}`, at); if (one) reopen();
  };
  const load = (f, t) => { if (/^(Painting|Placing|Warming|Laying)/.test(t)) drawn = true; return say(f, t); }; await G.load(load, small); drawn = true; if (dead) return;
  const ui = (G.ui = new UI(G)); ui.weather(true); if (gpu.touch) G.input.setTouch(true);
  // the true size is that of the canvas: on a phone the browser bars come and go, and turning it takes a moment to settle
  let sized = true; const stale = () => { sized = true; };
  const size = () => {
    sized = false; const r = cv.getBoundingClientRect(), d = devicePixelRatio || 1, w = Math.max(2, Math.round(r.width) || innerWidth), h = Math.max(2, Math.round(r.height) || innerHeight);
    if (w === G.W && h === G.H && d === G.dpr) { G.input.fit(w, h); return; } G.dpr = d; G.resize(w, h, d);
  };
  addEventListener('resize', stale); addEventListener('orientationchange', () => { stale(); setTimeout(stale, 250); setTimeout(stale, 700); });
  globalThis.visualViewport?.addEventListener('resize', stale); if (globalThis.ResizeObserver) new ResizeObserver(stale).observe(cv);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) ui.sleep(); else ui.wake();
  });
  await Promise.race([type, wait(1500)]);
  await say(0.96, 'Lighting the streets. The first start takes longest'); await paint(true); if (dead) return;

  // ---- from the simplest picture to the full one
  const mark = (q) => { tier = q; starting = true; warm = 4; sum = 0; keep.set(NOTE, document.hidden ? null : q); };
  // the switch stops the game for a moment. It waits for a good one, says so, and after a while any firm ground will do. A mission is never interrupted, but a pause is enough there
  const quiet = async () => {
    for (let n = 0, i = 0; n < 8; i++) {
      await wait(100); if (dead) await new Promise(() => {}); if (next) throw CHANGE; const P = G.player, v = Math.hypot(P.v.x, P.v.y, P.v.z), on = G.missions?.cur; n = G.mode !== 'play' || G.paused || (!on && P.state === 'ground' && (v < 0.3 || i > 250)) ? n + 1 : 0;
      if (!n && i % 300 === 20) ui.note(on ? 'Better graphics are ready. Pause the game to switch.' : 'Better graphics are ready. Stand still for a moment to switch.');
    }
  };
  // back to the simple picture after a level that failed. A lower level that ran here before takes over, else the choice is automatic again, so that Settings tells the truth
  const drop = (q, at) => { blame(q, at, false); unproven(q); keep.set(NOTE, null); G.hold = false; try { G.setQuality('base'); } catch (e) { console.error(e); } tier = 'base'; SET.by = 'auto'; climb = false; const f = keep.get(FINE); if (rank(f) > 0 && rank(f) < rank(q)) next ||= f; want = next || 'base'; ui.note(`The fuller picture did not work here, so the city ${next ? 'goes back to an easier one' : 'keeps the simple one'}.`); };
  let next = null, aim = ''; const CHANGE = new Error('another level was picked');
  const grow = async (q) => {
    if (G.growing) { next = q === aim ? null : q; return; } if (dead || !QUALITY[q] || q === G.pipe.qn) return; aim = q; mark(q); starting = false; if (G.mode !== 'play') ui.note('Better graphics are being made ready. You can start playing.'); // frames of the simple picture say nothing about the full one
    let since = performance.now(), most = 0; keep.set(LONG, null); G.pipe.careful = G.best === 'low' ? 5000 : 10000;
    try {
      await G.upgrade(q, async (f, t) => { if (dead) await new Promise(() => {}); if (next && !G.hold) throw CHANGE; const now = performance.now(); if (now - since > most) keep.set(LONG, `${step}, ${((most = now - since) / 1000).toFixed(1)} s`); since = now; step = t || step; if (step !== told) keep.set(AT, (told = step)), stepAt = now; if (G.hold) await paint(); }, async () => { await quiet(); ui.note('One moment, switching to better graphics.'); await wait(60); since = performance.now(); });
      if (dead) return; mark(q); last = 0; run = null; step = 'First pictures after the switch'; keep.set(AT, (told = step));
    } catch (e) {
      if (dead || G.r.getContext().isContextLost()) return; for (const m of G.pipe.twins?.splice(0) || []) m.dispose();
      if (e === CHANGE) { keep.set(NOTE, null); tier = 'base'; } else { console.error(e); drop(q, `${step}: ${e.message}`.slice(0, 200)); }
    }
    if (next) { const n = next; next = null; if (n !== tier) G.pick(n); }
  };
  // a shader without which there is no city was refused in the middle of play
  G.pipe.broken = (e) => { drop(tier, `${step}: ${e.message}`.slice(0, 200)); if (next) setTimeout(() => { const n = next; next = null; if (n && !dead) G.pick(n); }, 0); };
  // a level picked in Settings: the player wants it, so what happened before no longer counts
  // It is always made ready piece by piece behind the simple picture. Going straight from one full level to another would build everything at once, which is what stops graphics cards
  G.pick = (q) => { climb = false; want = q; if (G.growing) { next = q === aim ? null : q; return; } if (!G.pipe.base) G.setQuality('base'); SET.quality = q; if (q === 'base') { mark(q); return; } grow(q); };
  let last = 0, warm = 0, err = 0, rest = 0, sum = 0, climb = false, run = null;
  // twenty seconds of real play show how well a level runs here
  const watch = (ms) => {
    if (tier === 'base' || starting || G.growing || G.mode !== 'play' || G.paused || ms > 250) return; run ||= { t: 0, n: 0 }; if (run.t > 2e4) return; run.t += ms; run.n++; if (run.t <= 2e4) return;
    const a = run.t / run.n, s = G.pipe.scale; if (a < 18.5 && s > 0.95) keep.set(FAST, tier); else if (a > 34 && rank(tier) > rank('medium') && SET.by !== 'you') keep.set(SLOW, tier); else if (keep.get(FAST) === tier) keep.set(FAST, null);
  };
  const loop = (t) => {
    if (dead) return; requestAnimationFrame(loop); if (document.hidden || G.hold) { last = 0; return; }
    const ms = last ? t - last : 16; last = t;
    try {
      if (sized || G.dpr !== (devicePixelRatio || 1)) size();
      // a paused phone has nothing new to draw, so it draws less and stays cool
      ui.tick(); if (phone && G.paused && ++rest % 6) return; G.frame(ms / 1000); err = 0; if (warm++ > 40 && ms < 250) G.tune(ms); if (warm > 10 && warm <= 60) sum += ms; watch(ms); if (climb && Date.now() > due) { climb = false; grow(want); }
      if (warm === 60 && starting) {
        starting = false; keep.set(NOTE, null); step = `Playing on ${tier}`; keep.set(AT, (told = step)); if (tier !== 'base') { keep.set(FINE, tier); if (rank(tier) > rank(recall(NO)?.q || 'base') - 1) keep.set(NO, null); } if (SET.by !== 'you') G.save();
        if (tier === 'base' && want !== 'base' && sum / 50 < 70) climb = true;
      }
      if (warm === 3) { box.hidden = true; G.jolt.load().catch((e) => console.warn('Jolt did not start, loose parts use the simple physics', e)); studio().then(() => { if (!dead) ui.show('main'); }); if (rests) ui.note('The fuller picture stopped the graphics card, so the city starts with a simple one. ' + (want === 'base' ? 'You can pick another in Settings.' : 'A better one follows in about two minutes.')); else if (gpu.slow) ui.note('Hardware acceleration looks switched off, so this will be slow. You can turn it on in the browser settings.'); }
    } catch (e) { if (err++ < 3) console.error(e); if (err === 30) tier === 'base' ? fail('Something in the city broke: ' + e.message, `drawing: ${e.message}`) : lost(`drawing: ${e.message}`, false); }
  };
  requestAnimationFrame(loop);
}
start().catch((e) => {
  console.error(e); if (dead) return; const gone = !!$('game').getContext('webgl2')?.isContextLost?.();
  // the event of a lost card can come after the error it causes, and a level that cannot even load must not be opened again and again
  if (lost && !e.file && (gone || tier !== 'base')) return lost(`${step}: ${e.message}`.slice(0, 200), gone);
  if (e.file && !e.syntax) fail(`A file did not arrive: ${e.file}. Check the connection, then try again.`);
  else if (/WebGL/i.test(e.message)) fail('The browser would not start 3D drawing. Close other heavy tabs, then try again.');
  else fail('The game could not start: ' + (e.file ? `${/export/i.test(e.why) ? 'old and new files of the game are mixed. Reload the page with Ctrl + Shift + R.' : `${e.file} cannot run in this browser. Update the browser, or use Chrome or Edge.`}` : e.message), `${step}: ${e.message} ${String(e.stack || '').split('\n').slice(1, 3).join(' ').replace(/https?:\S*\/js\//g, '')}`.slice(0, 400));
});
