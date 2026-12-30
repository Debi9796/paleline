// The Dev studio: the city seen from a free camera, every number of tune.js on a slider, and a small picture of what the numbers do (mini.js). Loaded only when somebody opens it
import * as T from './lib/three.module.min.js';
import { LIST, value, set, reset, text, take } from './tune.js';
import { Mini, mime } from './mini.js';
import { clamp, PI } from './util.js';
const V = T.Vector3, UP = new V(0, 1, 0), WEATHER = { auto: 'Changing', clear: 'Clear', fog: 'Fog', rain: 'Rain', storm: 'Storm', snow: 'Snow' };
const el = (tag, o = {}, ...kids) => { const { aria, ...p } = o, e = Object.assign(document.createElement(tag), p); for (const k in aria) e.setAttribute(k === 'role' ? k : 'aria-' + k, aria[k]); e.append(...kids); return e; };
const btn = (s, f, o = {}) => { const b = el('button', { type: 'button', textContent: s, ...o }); b.addEventListener('click', () => f(b)); return b; };
// as many digits as the step has
const show = (e, v) => String(+v.toFixed(Math.max(0, -Math.floor(Math.log10(e.step) + 1e-9))));
const FLY = { KeyW: [2, 1], KeyS: [2, -1], KeyA: [0, -1], KeyD: [0, 1], KeyQ: [1, -1], KeyE: [1, 1] }, TURN = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
export class Dev {
  constructor(G) {
    this.G = G; this.pos = new V(); this.yaw = this.pitch = 0; this.speed = 18; this.held = new Set(); this.run = true; this.rate = 1; this.sel = null; this.ptr = new Map();
    this.groups = [...new Set(LIST.map((e) => e.group))]; this.rows = new Map(); this.dom(); this.mini = new Mini(G, this.hole, (s) => { this.say.textContent = s; });
  }
  // ---- the page
  dom() {
    const G = this.G; this.pad = el('div', { className: 'view', tabIndex: 0, aria: { role: 'application', label: 'The city from above. W A S D and Q E fly, the arrow keys turn, Enter chooses what is in the middle' } }); this.mark = el('div', { className: 'mark', hidden: true });
    // time and sky
    this.bPlay = btn('Pause', () => this.time(!this.run)); this.oRate = el('output'); this.iRate = el('input', { type: 'range', min: 0.05, max: 2, step: 0.05, value: 1, oninput: () => { this.rate = +this.iRate.value; this.oRate.textContent = this.rate + 'x'; } }); this.oRate.textContent = '1x'; this.oHour = el('output');
    this.iHour = el('input', { type: 'range', min: 0, max: 23.95, step: 0.05, oninput: () => { G.day.h = +this.iHour.value; G.day.apply(); G.skyDirty = true; G.pipe.expReset = true; } });
    this.iWx = el('select', { onchange: () => { G.set.weather = this.iWx.value; G.save(); G.ui.weather(true); } }, ...Object.entries(WEATHER).map(([v, s]) => el('option', { value: v, textContent: s })));
    this.info = el('p', { className: 'sel' }); this.bFollow = btn('Follow', () => { this.follow = !this.follow; this.bFollow.setAttribute('aria-pressed', this.follow); }, { aria: { pressed: false } }); this.bPut = btn('Put me here', () => this.putMe());
    this.bar = el('div', { className: 'bar' }, el('div', { className: 'btns' }, this.bPlay, btn('Step', () => { this.time(false); this.one = true; }, { title: 'One thirtieth of a second' })), el('label', {}, el('span', { textContent: 'Time' }), this.iRate, this.oRate), el('label', {}, el('span', { textContent: 'Hour' }), this.iHour, this.oHour), el('label', {}, el('span', { textContent: 'Weather' }), this.iWx, el('output')));
    this.card = el('div', { className: 'card', hidden: true }, this.info, el('div', { className: 'btns' }, this.bFollow, this.bPut, btn('Let go', () => this.pick(null))));
    this.help = el('p', { className: 'help', textContent: matchMedia('(pointer: coarse)').matches ? 'One finger looks around, two fingers move and pinch forward. Tap a person, a car or a place.' : 'Drag to look, right drag to circle, middle drag to shift. W A S D, Q E to fly, Shift for faster, wheel for speed. Click a person, a car or a place.' });
    // the small picture and the values
    this.hole = el('div', { className: 'hole', aria: { role: 'img', label: 'What the chosen numbers do, over and over' } }); this.say = el('p', { className: 'say' });
    this.bMini = btn('Pause', () => { this.mini.play = !this.mini.play; this.bMini.textContent = this.mini.play ? 'Pause' : 'Play'; }, { aria: { label: 'Pause or play the small picture' } }); const oMini = el('output', { textContent: '1x' }), iMini = el('input', { type: 'range', min: 0.05, max: 2, step: 0.05, value: 1, oninput: () => { this.mini.rate = +iMini.value; oMini.textContent = iMini.value + 'x'; } });
    this.film = el('div', { className: 'film' }, el('div', { className: 'btns' }, this.bMini, btn('Step', () => { if (this.mini.play) this.bMini.click(); this.mini.step(1 / 30); }), btn('Again', () => this.mini.again())), el('label', {}, el('span', { textContent: 'Speed' }), iMini, oMini));
    this.tabs = el('div', { className: 'groups', aria: { role: 'group', label: 'What to change' } }, ...this.groups.map((g) => btn(g, () => this.group(g)))); this.list = el('div', { className: 'vals' });
    this.txt = el('textarea', { spellcheck: false, rows: 5, autocomplete: 'off', aria: { label: 'Your changed values as text' } }); this.told = el('p', { className: 'told', aria: { role: 'status' } });
    this.share = el('details', { ontoggle: () => { if (this.share.open) { this.txt.value = text(); this.share.scrollIntoView({ block: 'nearest' }); } } }, el('summary', { textContent: 'Send or load values' }), el('p', { textContent: 'These are the values you changed. Copy them to send them, or paste others here and load them.' }), this.txt, el('div', { className: 'btns' }, btn('Copy', () => this.copy()), btn('Load this text', () => this.load())), this.told);
    this.count = el('span'); this.bGroup = btn('Reset this group', () => { reset(LIST.filter((e) => e.group === this.now)); this.fill(); }); this.bAll = btn('Reset all', () => { reset(); this.fill(); });
    this.fold = btn('Hide', () => { const off = this.el.classList.toggle('off'); this.fold.textContent = off ? 'Values' : 'Hide'; this.fold.setAttribute('aria-expanded', !off); }, { aria: { expanded: true } });
    this.panel = el('section', { className: 'panel-d', aria: { label: 'Values' } }, this.tabs, el('div', { className: 'main' }, this.hole, this.say, this.film, el('div', { className: 'scroll' }, this.list, el('div', { className: 'btns foot' }, this.bGroup, this.bAll, this.count), this.share)));
    this.el = el('div', { id: 'dev', hidden: true }, this.pad, this.mark, el('header', {}, el('h2', { textContent: 'Dev studio' }), el('div', { className: 'btns' }, this.fold, btn('Play', () => G.ui.play(), { className: 'go' }), btn('Close', () => this.leave()))), el('div', { className: 'left' }, this.card, this.bar, this.help), this.panel); document.body.append(this.el);
    const on = (t, n, f, o) => t.addEventListener(n, f, o), p = this.pad; on(p, 'pointerdown', (e) => this.down(e)); on(p, 'pointermove', (e) => this.drag(e)); for (const n of ['pointerup', 'pointercancel']) on(p, n, (e) => this.up(e)); on(p, 'wheel', (e) => { e.preventDefault(); this.speed = clamp(this.speed * Math.exp(-Math.sign(e.deltaY) * 0.16), 0.5, 400); this.tell(`Flying at ${this.speed.toFixed(this.speed < 10 ? 1 : 0)} m/s`); }, { passive: false });
    this.keys = (e) => this.key(e); this.keyup = (e) => this.held.delete(e.code); this.blur = () => { this.held.clear(); this.ptr.clear(); };
  }
  tell(s) { this.help.textContent = s; }
  // ---- the values
  group(g) {
    if (this.now !== g) { this.now = g; this.mini.show(LIST.find((e) => e.group === g).id.split('.')[0]); } this.tabs.childNodes.forEach((b) => { const on = b.textContent === g; b.setAttribute('aria-pressed', on); if (on) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }); this.rows.clear();
    this.list.replaceChildren(...LIST.filter((e) => e.group === g).map((e) => {
      const id = 'v-' + e.id, name = e.label + (e.unit ? `, ${e.unit}` : ''), num = el('input', { type: 'number', id, min: e.min, max: e.max, step: 'any', inputMode: 'decimal' }), range = el('input', { type: 'range', min: e.min, max: e.max, step: e.step, tabIndex: 0, aria: { label: name } }), back = btn('', () => { reset([e]); this.fill(); num.focus(); }, { aria: { describedby: id + '-l' } });
      range.addEventListener('input', () => { set(e.id, +range.value); this.fill(num); }); num.addEventListener('input', () => { if (num.value !== '' && num.validity.valid) { set(e.id, +num.value); this.fill(); } }); num.addEventListener('change', () => { if (num.value !== '') set(e.id, +num.value); this.fill(); this.write(e, num); });
      const r = el('div', { className: 'val' }, el('label', { id: id + '-l', htmlFor: id, textContent: e.label }), el('span', { className: 'num' }, num, el('i', { textContent: e.unit })), range, back); this.rows.set(e, { r, num, range, back }); return r;
    })); this.list.parentNode.scrollTop = 0; this.fill();
  }
  write(e, num) { num.value = String(+value(e).toFixed(5)); }
  // what the rows say. The field somebody is typing in is left alone
  fill() { for (const [e, q] of this.rows) { const v = value(e), own = v !== e.def; if (document.activeElement !== q.num || q.num.value === '' || !q.num.matches(':focus')) this.write(e, q.num); q.range.value = v; q.r.classList.toggle('own', own); q.back.disabled = !own; q.back.textContent = (own ? 'Reset to ' : 'Default ') + show(e, e.def); } const n = LIST.filter((e) => value(e) !== e.def); this.count.textContent = n.length ? `${n.length} changed` : 'All as in the game'; this.bAll.disabled = !n.length; this.bGroup.disabled = !n.some((e) => e.group === this.now); this.tabs.childNodes.forEach((b) => b.classList.toggle('own', n.some((e) => e.group === b.textContent))); if (this.share.open && document.activeElement !== this.txt) this.txt.value = text(); }
  async copy() { this.txt.value = text(); this.txt.select(); try { await navigator.clipboard.writeText(this.txt.value); this.told.textContent = 'Copied.'; } catch { this.told.textContent = document.execCommand?.('copy') ? 'Copied.' : 'The text is selected. Press Ctrl and C to copy it.'; } }
  load() { const n = take(this.txt.value); this.told.textContent = !n ? 'This is not a list of values, so nothing was changed.' : `${n.used} loaded${n.left ? `, ${n.left} left out because this game does not know them` : ''}.`; if (n) this.fill(); }
  // ---- in and out
  open() {
    const G = this.G, P = G.player, v = G.view; G.dev = this; G.paused = false; G.input.live = false; G.input.unlock(); G.hud.map = false; this.was = { god: P.god, cam: G.bodycam }; P.god = true; G.bodycam = false; G.hudCanvas.hidden = true; G.fade = G.fadeTo = 0;
    const [fx, fz] = P.fwd; this.pos.set(P.p.x - fx * 9, P.p.y + 6, P.p.z - fz * 9); const h = G.phys.ray({ x: P.p.x, y: P.p.y + 1.5, z: P.p.z }, _n(this.pos.x - P.p.x, 4.5, this.pos.z - P.p.z), 10); if (h) this.pos.set(P.p.x, P.p.y + 40, P.p.z + 0.01); this.pick(null); this.aim(P.p.x, P.p.y + 1.2, P.p.z); v.up.set(0, 1, 0);
    this.el.hidden = false; this.iWx.value = G.set.weather; this.time(true); this.now = null; addEventListener('keydown', this.keys, true); addEventListener('keyup', this.keyup, true); addEventListener('blur', this.blur); this.group(this.last || this.groups[0]); this.cut(); this.pad.focus({ preventScroll: true });
  }
  close() {
    const G = this.G, P = G.player; if (G.dev !== this) return; this.last = this.now; G.dev = null; this.el.hidden = true; removeEventListener('keydown', this.keys, true); removeEventListener('keyup', this.keyup, true); removeEventListener('blur', this.blur); this.blur(); this.mini.end(); P.god = this.was.god; G.bodycam = this.was.cam; G.hudCanvas.hidden = false; G.body.whole(false); G.body.rig.mesh.visible = true; G.cast[G.sex].show(false); G.view.clearViewOffset(); this.pick(null); this.cut();
  }
  leave() { this.close(); this.G.ui.pause(); }
  cut() { const p = this.G.pipe; p.cut = p.reset = p.expReset = true; }
  time(on) { this.run = on; this.bPlay.textContent = on ? 'Pause' : 'Go on'; }
  // ---- the camera
  dir(o = new V(), up = 0) { const c = Math.cos(this.pitch); return up ? o.set(Math.sin(this.yaw) * Math.sin(this.pitch), c, Math.cos(this.yaw) * Math.sin(this.pitch)) : o.set(-Math.sin(this.yaw) * c, Math.sin(this.pitch), -Math.cos(this.yaw) * c); }
  aim(x, y, z) { const dx = x - this.pos.x, dy = y - this.pos.y, dz = z - this.pos.z; this.yaw = Math.atan2(-dx, -dz); this.pitch = clamp(Math.atan2(dy, Math.hypot(dx, dz)), -1.55, 1.55); }
  look(dx, dy) { this.yaw -= dx; this.pitch = clamp(this.pitch - dy, -1.55, 1.55); }
  shift(r, u, f) { const s = this.dir(_a), side = _b.crossVectors(s, UP).normalize(); this.pos.addScaledVector(s, f).addScaledVector(side, r).addScaledVector(UP, u); if (this.follow) { this.follow = false; this.bFollow.setAttribute('aria-pressed', false); } }
  // around the chosen thing, or around what is in the middle
  round(dx, dy) { const t = this.sel ? this.at(this.sel, new V()) : this.hub; if (!t) return; const d = this.pos.distanceTo(t); this.look(dx, dy); this.pos.copy(t).addScaledVector(this.dir(_a), -d); }
  // the middle of what the panels leave free, and there is what the camera looks at
  get mid() { const b = this.pad.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }
  ray(x, y) { const G = this.G, v = G.view; const d = new V((x / G.W) * 2 - 1, 1 - (y / G.H) * 2, 0.5).unproject(v).sub(v.position).normalize(); return { o: v.position.clone(), d }; }
  down(e) { this.pad.focus({ preventScroll: true }); this.pad.setPointerCapture?.(e.pointerId); this.ptr.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, b: e.button, far: this.ptr.size > 0 }); if (e.button === 2 && !this.sel) { const { o, d } = this.ray(...this.mid), h = this.G.phys.ray(o, d, 400); this.hub = h ? new V(h.p.x, h.p.y, h.p.z) : o.addScaledVector(d, 30); } }
  drag(e) {
    const q = this.ptr.get(e.pointerId); if (!q) return; const dx = e.clientX - q.x, dy = e.clientY - q.y; if (Math.hypot(e.clientX - q.x0, e.clientY - q.y0) > 5) q.far = true; const L = [...this.ptr.values()], k = Math.max(2, Math.min(60, this.speed)) * 0.0045; if (!q.far) return;
    if (L.length > 1) { const o = L.find((p) => p !== q), a = Math.hypot(q.x - o.x, q.y - o.y), b = Math.hypot(e.clientX - o.x, e.clientY - o.y); this.shift((-dx * k) / 2, (dy * k) / 2, (b - a) * k * 2); } else if (q.b === 1) this.shift(-dx * k, dy * k, 0); else if (q.b === 2 || (this.follow && this.sel)) this.round(dx * 0.005, dy * 0.005); else this.look(dx * 0.0032, dy * 0.0032); q.x = e.clientX; q.y = e.clientY;
  }
  up(e) { const q = this.ptr.get(e.pointerId); this.ptr.delete(e.pointerId); if (q && !q.far && q.b === 0 && e.type === 'pointerup') { const { o, d } = this.ray(e.clientX, e.clientY); this.pick(this.find(o, d)); } }
  // nothing of this reaches the game (input.js), only F2 goes on to the menu
  key(e) {
    if (e.code === 'F2') return; e.stopPropagation(); const t = e.target, typing = /TEXTAREA|SELECT/.test(t.tagName) || t.type === 'number'; if (e.code === 'Escape') { e.preventDefault(); if (typing) t.blur(); else this.leave(); return; }
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return; if (t === this.pad && e.code === 'Enter' && !e.repeat) { const { o, d } = this.ray(...this.mid); this.pick(this.find(o, d)); } if (FLY[e.code] || (TURN[e.code] && t.type !== 'range') || e.code.startsWith('Shift')) { if (TURN[e.code]) e.preventDefault(); this.held.add(e.code); }
  }
  // ---- choosing
  find(o, d) {
    const G = this.G; let b = null; const put = (t, s) => { if (t !== null && t !== undefined && (!b || t < b.t)) b = { t, ...s }; }, h = G.phys.ray(o, d, 600); if (h) put(h.t, h.ref?.car ? { kind: 'car', car: h.ref.car } : { kind: 'place', p: new V(h.p.x, h.p.y, h.p.z), n: h.n }); const len = b ? b.t + 0.3 : 600;
    for (const p of G.peds.list) if (!p.far && p.h.mesh.visible) { const q = p.h.hit(o, d, len); if (q) put(q.t - 0.4, { kind: 'ped', h: p.h, ped: p }); } for (const f of G.foes.list) { if (f.h) { const q = f.h.hit(o, d, len); if (q) put(q.t - 0.4, { kind: 'foe', h: f.h, foe: f }); } else { const c = _a.copy(f.p).sub(o), t = c.dot(d); if (t > 0 && c.lengthSq() - t * t < 0.4) put(t, { kind: 'foe', foe: f }); } }
    { const p = G.player.p, c = _a.set(p.x, p.y + 0.9, p.z).sub(o), t = c.dot(d); if (t > 0 && t < len && c.lengthSq() - t * t < 0.5) put(t - 0.5, { kind: 'you' }); } return b;
  }
  at(s, o) { const p = s.kind === 'you' ? this.G.player.p : s.h ? s.h.pos : s.foe ? s.foe.p : s.car || s.p; return o.set(p.x, (p.y || 0) + (s.kind === 'place' ? 0 : 1), p.z); }
  // gone: the crowd was moved, the gang went home, the car fell apart
  lost(s) { const G = this.G; return (s.foe && !G.foes.list.includes(s.foe)) || (s.ped && !s.h.mesh.visible) || (s.car && !G.traffic.cars.includes(s.car) && !G.traffic.parked.includes(s.car)); }
  pick(s) { this.sel = s; this.follow = false; this.bFollow.setAttribute('aria-pressed', false); this.card.hidden = !s; this.mark.hidden = !s; if (s) { this.bFollow.hidden = s.kind === 'place'; this.bPut.hidden = s.kind === 'you'; this.told2 = ''; } this.sel0 = null; }
  words(s) {
    const G = this.G, m = (v) => v.toFixed(1); if (s.kind === 'you') { const P = G.player; return `You: ${m(Math.hypot(P.v.x, P.v.y, P.v.z))} m/s`; } if (s.car) return `${({ taxi: 'Taxi', bus: 'Bus', van: 'Van', flat: 'Lorry' })[s.car.ty] || (s.car.bike ? 'Motorbike' : s.car.t.fly ? 'Flying car' : 'Car')}: ${Math.round(Math.abs(s.car.v || 0) * 3.6)} km/h${s.car.lane ? '' : ', parked'}`;
    if (s.foe) { const f = s.foe, w = f.gang ? 'One of a gang' : f.h ? 'Warden' : 'Drone'; return f.dead ? `${w}: down` : `${w}: health ${Math.round(f.hp)}, ${f.see > 0.5 ? 'has seen you' : 'has not seen you'}`; } if (s.ped) return `Passer-by: ${m(s.h.speed || 0)} m/s`; return `Place: ${m(s.p.x)}, ${m(s.p.y)}, ${m(s.p.z)}`;
  }
  putMe() {
    const G = this.G, s = this.sel, P = G.player; if (!s) return; const p = this.at(s, new V()); p.y -= s.kind === 'place' ? 0 : 1; if (s.kind === 'place') { if (s.n.y < 0) return this.tell('That is a ceiling. Choose a place to stand on.'); if (!s.n.y) p.addScaledVector(_a.set(s.n.x, 0, s.n.z), 0.5); } else p.x += s.car ? 2.2 : 0.9;
    const free = (y) => G.phys.free(p.x - 0.3, y + 0.1, p.z - 0.3, p.x + 0.3, y + 1.8, p.z + 0.3); let y = p.y + 0.03; for (let i = 0; i < 6 && !free(y); i++) y += 0.5; if (!free(y)) return this.tell('There is no room to stand there.'); if (P.state === 'drive') G.drive.release();
    P.place(p.x, y, p.z, this.yaw); P.flow = 0; G.interiors.update(P, true); G.safe = { x: p.x, y, z: p.z, yaw: this.yaw }; G.camYaw = P.yaw; G.deadT = 0; G.pipe.reset = true; this.tell('You stand there now. The people of the city come along with you.');
  }
  // Your own body is made to be seen from its own eyes, so the runner from the menu stands in for it, except in a car
  you(dt) {
    const G = this.G, P = G.player, h = G.cast[G.sex], drive = P.state === 'drive'; G.body.whole(drive); G.body.rig.mesh.visible = drive; h.show(!drive); if (drive) return; h.pos.copy(P.p); if (mime(h, P, dt)) return; const fly = P.state === 'suit' || P.state === 'chute', air = P.state === 'air' || fly;
    if (air) h.play(P.state === 'suit' ? 'freefall' : fly ? 'hands' : 'jumpair', { loop: true }); else if (h.over && !h.over.mask) h.stop(); h.yaw = P.yaw + PI; h.animate(dt, { speed: air ? 0 : P.speed, face: h.yaw, dir: P.speed > 0.4 ? Math.atan2(P.v.x, P.v.z) : h.yaw });
  }
  // ---- every picture, in place of the player's own step
  frame(dt) {
    const G = this.G, v = G.view, I = (this.I ||= {}); if (G.race.online || G.mode !== 'play') { const on = G.mode === 'play'; this.close(); if (on) G.input.live = true; return; } let d = this.run ? dt * this.rate : 0; if (this.one) { d = 1 / 30; this.one = false; }
    if (d) { for (let n = Math.ceil(d / 0.05), i = 0; i < n; i++) { for (const k in I) delete I[k]; I.mx = I.my = I.lx = I.ly = 0; G.gangs.film(d / n, I); G.step((d / n) * G.timeScale(d / n), I); if (G.dev !== this) return; } } else { G.sky(0); G.traffic.draw(); } G.fade = G.fadeTo ? G.fade : 0;
    if (this.sel && this.lost(this.sel)) this.pick(null); const s = this.sel; if (s) { const t = this.at(s, _c); if (this.follow && this.sel0) this.pos.add(_a.copy(t).sub(this.sel0)); (this.sel0 ||= new V()).copy(t); }
    const f = [0, 0, 0], q = [0, 0]; for (const k of this.held) { if (FLY[k]) f[FLY[k][0]] += FLY[k][1]; if (TURN[k]) { q[0] += TURN[k][0]; q[1] += TURN[k][1]; } } if (q[0] || q[1]) this.look(-q[0] * dt * 1.4, -q[1] * dt * 1.1); if (f[0] || f[1] || f[2]) { const k = this.speed * dt * (this.held.has('ShiftLeft') || this.held.has('ShiftRight') ? 4 : 1); this.shift(f[0] * k, f[1] * k, f[2] * k); }
    this.pos.y = clamp(this.pos.y, 0.4, 900); this.pos.x = clamp(this.pos.x, -1200, 1200); this.pos.z = clamp(this.pos.z, -1200, 1200); v.position.copy(this.pos); v.up.set(0, 1, 0); v.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); v.fov = 60; { const [x, y] = this.mid, W = G.W, H = G.H; v.setViewOffset(W, H, W / 2 - x, H / 2 - y, W, H); } v.updateMatrixWorld(true); this.you(d);
    if (document.activeElement !== this.iHour) this.iHour.value = G.day.h; const h = G.day.h; this.oHour.textContent = `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
    if (s) { const w = this.words(s); if (w !== this.told2) this.info.textContent = this.told2 = w; const p = _c.project(v); this.mark.hidden = p.z > 1; if (p.z <= 1) this.mark.style.transform = `translate(${((p.x + 1) / 2) * G.W}px,${((1 - p.y) / 2) * G.H}px)`; }
  }
}
const _a = new V(), _b = new V(), _c = new V(), _n = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return { x: x / l, y: y / l, z: z / l }; };
