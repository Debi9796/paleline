// Keyboard, mouse, gamepad and touch, all turned into the same few intentions.
// what the player can put on another key: its name in the list, and the keys it has at first
export const BINDS = {
  f: ['Forward', 'KeyW', 'ArrowUp'], b: ['Back', 'KeyS', 'ArrowDown'], l: ['Left', 'KeyA', 'ArrowLeft'], r: ['Right', 'KeyD', 'ArrowRight'],
  // C stays beside Ctrl: in a window, Ctrl held together with W closes the tab, and no page can stop that
  jump: ['Jump', 'Space'], shift: ['Agile sprint', 'ShiftLeft', 'ShiftRight'], down: ['Slide and crouch', 'ControlLeft', 'ControlRight', 'KeyC'], turn: ['Turn around', 'CapsLock'], walk: ['Walk or run', 'Backquote'],
  dive: ['Dive', 'KeyZ'], glide: ['Wingsuit', 'KeyF'], chute: ['Parachute', 'KeyG'], hook: ['Grappling hook', 'KeyB'], use: ['Use', 'KeyE'], reload: ['Reload', 'KeyR'], holster: ['Put the gun away', 'KeyX'],
  cam: ['Change the camera', 'KeyV'], map: ['Map', 'KeyM', 'Tab'], time: ['Speed up the day', 'KeyT'], help: ['Help', 'KeyH'], pause: ['Pause', 'KeyP'],
};
const FIXED = { Digit1: 'g1', Digit2: 'g2', Digit3: 'g3', Digit4: 'g4', Digit5: 'g5', Digit6: 'g6', Digit7: 'g7', Digit8: 'g8' };
export const KEYS = {};
const SAY = { ControlLeft: 'Ctrl', ControlRight: 'Right Ctrl', ShiftLeft: 'Shift', ShiftRight: 'Right Shift', AltLeft: 'Alt', AltRight: 'Right Alt', CapsLock: 'Caps Lock', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', IntlBackslash: '\\' };
export const keyName = (c) => (c ? SAY[c] || c.replace(/^(Key|Digit)/, '').replace(/^Arrow(.*)/, '$1 arrow').replace(/^Numpad(.*)/, 'Pad $1') : 'None');
// own: the player's choices, { control: key }. A key they chose is taken away from everything else
export function bind(own) {
  own = Object.fromEntries(Object.entries(own || {}).filter(([a, c]) => BINDS[a] && typeof c === 'string')); const taken = new Set(Object.values(own)), put = (c, a) => { if (!taken.has(c)) KEYS[c] = a; };
  for (const c in KEYS) delete KEYS[c]; for (const c in FIXED) put(c, FIXED[c]);
  for (const a in BINDS) { if (a in own) { if (own[a]) KEYS[own[a]] = a; } else for (const c of BINDS[a].slice(1)) put(c, a); }
  KEYS.Escape = 'pause'; for (const a in BINDS) NAMES.key[a] = keyName(BINDS[a].slice(1).find((c) => KEYS[c] === a) || own[a]);
}
const TAPS = ['hook', 'shift', 'walk', 'agile', 'jump', 'down', 'dive', 'glide', 'chute', 'use', 'reload', 'g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7', 'g8', 'holster', 'cam', 'turn', 'map', 'fire', 'next', 'prev'];
// what each control is called on the thing the player is holding
export const NAMES = {
  key: {}, // from bind()
  touch: { jump: 'Jump', down: 'Slide', dive: 'Dive', glide: 'Wing', chute: 'Chute', use: 'Use', reload: 'Reload', map: 'Map', cam: 'View', hook: 'Hook' },
  pad: { jump: 'A', down: 'B', dive: 'the left stick', glide: 'Y', chute: 'X', use: 'X', reload: 'D-pad down', map: 'View', cam: 'D-pad up', hook: 'the left bumper' },
};
bind();
const now = () => performance.now();
// the right bumper: a burst while you run, slide or roll everywhere else
const running = (P, I) => P.state === 'ground' && I.my > 0.2;
// this far above the ground the wing opens, and from a little higher a dive is worth it
const WING = 7; export const DIVE = 12;
// and this much free drop is enough for the parachute
const DROP = 4.5;
const clamp1 = (v) => Math.max(-1, Math.min(1, v)), smooth = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// ---- where the on-screen buttons sit: distance of each centre from the lower right corner, and the radius
const BASE = { jump: [48, 48, 38], down: [122, 38, 28], next: [182, 34, 24], use: [38, 122, 28], fire: [108, 112, 34], glide: [177, 94, 28], aim: [54, 185, 27], reload: [118, 181, 26], turn: [179, 158, 24] };
// Dive and Chute sit beside Turn and Wing on a phone lying down, and one row higher on a phone standing up
const WIDE = { ...BASE, dive: [238, 60, 28], chute: [234, 126, 28] }, TALL = { ...BASE, dive: [150, 237, 28], chute: [86, 244, 28] };
// the same thumb arc for a very narrow page: the left column moves on top, and Dive goes above the stick
const THIN = { ...BASE, glide: [46, 249, 28], turn: [112, 239, 24], next: [104, 298, 24], dive: [181, 199, 28], chute: [44, 314, 28] };
// and for a page so low that three rows do not fit
const LOW = { ...BASE, aim: [241, 36, 26], reload: [239, 98, 26], turn: [298, 62, 24], dive: [298, 123, 28], chute: [205, 152, 28] };
const BAR = [['pause', 44], ['map', 48], ['time', 56], ['cam', 48]];
// One place decides this for the page and for the display, which keeps its words clear of the buttons. safe: top, right, bottom, left
export function place(W, H, safe = [0, 0, 0, 0]) {
  const [T, R, B, L] = safe, uw = W - L - R, uh = H - T - B, tall = H > W, thin = uw < 312, A = uh < 271 ? LOW : thin ? THIN : tall ? TALL : WIDE, b = {};
  const s = Math.max(1, Math.min(1.22, uw / (tall ? 346 : 600), uh / (tall ? 600 : 340))), wide = Math.max(...Object.values(A).filter((q) => q[1] - q[2] < 160).map((q) => q[0] + q[2])) * s; // what the stick has to leave free
  for (const n in A) { const [r, u, q] = A[n]; b[n] = { x: W - R - (r + q) * s, y: H - B - (u + q) * s, w: 2 * q * s, h: 2 * q * s }; }
  let x = W - R - 10; for (const [n, w] of BAR) { x -= w; b[n] = { x, y: T + 8, w, h: 44 }; x -= 8; }
  const r = Math.max(42, Math.min(56 * s, (uw - wide - 18) / 2)), stick = { x: L + Math.min(76 * s, r + 12), y: H - B - r - 26 * s, r };
  return { W, H, safe, b, stick, bar: { x: x + 8, y1: T + 52 }, pad: { x: W - R - wide, y: Math.min(...Object.keys(A).map((n) => b[n].y)) } };
}

export class Input {
  constructor(el, G) {
    this.el = el; this.G = G; this.sens = 1; this.inv = false;
    this.held = new Set(); this.mouse = {}; this.e = {}; this.dx = this.dy = 0;
    this.device = 'key'; this._live = false; this.pad = []; this.tags = {}; this.wide = {}; this.driving = false;
    // mouse capture: locked now, ever locked, refused for good, waiting for an answer
    this.locked = this.hadLock = this.blocked = this.trying = false; this.leftAt = -1e9; this.tries = 0; this.at = null;
    // touch is the same object as fingers while the on-screen controls are in use, otherwise null
    this.fingers = { dx: 0, dy: 0, mv: null, ids: {}, aim: false, lock: false }; this.touch = null; this.touchAt = -1e9;
    this.root = document.getElementById('touch'); this.stick = this.root.querySelector('.stick'); this.knob = this.root.querySelector('.knob'); this.run = this.root.querySelector('.run');
    this.btn = {}; for (const b of this.root.querySelectorAll('[data-b]')) this.btn[b.dataset.b] = b; document.fonts?.addEventListener?.('loadingdone', () => { this.wide = {}; for (const n in this.btn) this.wordFit(n); }); this.seen = {}; this.fit(innerWidth, innerHeight);
    const on = (t, n, f, o) => t.addEventListener(n, f, o), live = { passive: false };
    on(window, 'keydown', (e) => this.keyDown(e));
    // Ctrl and W closes the tab: at least the browser asks first
    on(window, 'beforeunload', (e) => { if (this.live && (this.held.has('ControlLeft') || this.held.has('ControlRight'))) e.preventDefault(); });
    on(window, 'keyup', (e) => { this.held.delete(e.code); this.checkShift(e); if (e.key === 'Meta') this.held.clear(); });
    on(window, 'blur', () => { this.release(); G.onBlur?.(); });
    on(el, 'mousedown', (e) => this.mouseDown(e));
    on(window, 'mouseup', (e) => { if (e.button > 2 && this.live) e.preventDefault(); this.buttons(e); });
    on(window, 'mousemove', (e) => this.mouseMove(e));
    on(document, 'mouseleave', () => { if (this.at) this.at.out = now(); });
    on(document, 'contextmenu', (e) => e.preventDefault());
    on(el, 'wheel', (e) => this.wheel(e), live);
    on(document, 'pointerlockchange', () => this.lockChange());
    on(document, 'pointerlockerror', () => { if (!this.promised) this.refused(); });
    // phones: one stick, one hand to look, and buttons. Pinch and double tap must not zoom the page
    on(window, 'touchstart', () => { this.touchAt = now(); this.setTouch(true); }, { capture: true, passive: true });
    for (const n of ['gesturestart', 'dblclick']) on(document, n, (e) => e.preventDefault(), live);
    for (const x of [el, this.root]) {
      on(x, 'touchstart', (e) => this.touchStart(e), live); on(x, 'touchmove', (e) => this.touchMove(e), live);
      on(x, 'touchend', (e) => this.touchEnd(e)); on(x, 'touchcancel', (e) => this.touchEnd(e));
    }
  }

  // live: the game is listening. Everything held is let go whenever this changes
  get live() { return this._live; }
  set live(v) { v = !!v; if (v !== this._live) { this._live = v; this.liveAt = now(); this.release(); this.padRead(); } this.showTouch(); }
  release() {
    this.held.clear(); this.mouse = {}; this.e = {}; this.dx = this.dy = 0; this.at = null; this.wheelSum = 0;
    const t = this.fingers; t.mv = null; t.ids = {}; t.dx = t.dy = 0; t.aim = t.lock = this.aimon = false; this.homeStick();
    for (const b of this.root.querySelectorAll('.on')) b.classList.remove('on');
  }

  // ---- keyboard
  keyDown(e) {
    this.checkShift(e); const a = KEYS[e.code]; if (!a || e.metaKey) return;
    if (a === 'pause') {
      if (this.live) e.preventDefault(); if (e.code === 'Escape') this.leftAt = now();
      if (!e.repeat) this.G.onPause?.(e.code); return;
    }
    if (!this.live) return;
    e.preventDefault(); this.setTouch(false); this.device = 'key'; if (!this.locked && this.hadLock && !e.repeat) this.lock();
    if (a === 'help') { if (!e.repeat) this.G.onHelp?.(); return; }
    if (!e.repeat) this.e[a] = 1; this.held.add(e.code);
  }
  // Windows can lose the key up of one Shift when both are pressed, and a shortcut of the browser can swallow that of Ctrl
  checkShift(e) { if (e.shiftKey === false) { this.held.delete('ShiftLeft'); this.held.delete('ShiftRight'); } if (e.ctrlKey === false) { this.held.delete('ControlLeft'); this.held.delete('ControlRight'); } }

  // ---- mouse
  mouseDown(e) {
    if (!this.live || now() - this.touchAt < 800) return;
    e.preventDefault(); this.el.focus?.({ preventScroll: true }); this.setTouch(false); this.device = 'key';
    // the click that captures the mouse, and the second half of a double click on a menu, do not fire a shot
    if (!this.locked && !this.blocked) { this.lock(); return; }
    if (!this.locked) { this.tries = 2; this.lock(); } // refused once is not refused for good: every click asks again
    if (now() - this.liveAt < 350) return;
    if (!this.locked && (this.hadLock || now() - this.askedAt > 8000)) this.lock();
    if (e.button === 0) this.mouse.fire = this.e.fire = 1;
    if (e.button === 1) this.e.holster = 1;
    if (e.button === 2) this.mouse.aim = 1;
    if (e.button > 2) this.e.hook = this.mouse.hook = 1;
  }
  // which buttons are really down, so a release outside the window is not missed
  buttons(e) { if (!(e.buttons & 1)) this.mouse.fire = 0; if (!(e.buttons & 2)) this.mouse.aim = 0; if (!(e.buttons & 24)) this.mouse.hook = 0; }
  mouseMove(e) {
    if (!this.live || now() - this.touchAt < 800) return;
    this.checkShift(e); this.buttons(e); const x = e.movementX || 0, y = e.movementY || 0; if (!x && !y) return;
    this.setTouch(false); this.device = 'key';
    if (Math.abs(x) < 400 && Math.abs(y) < 400) { this.dx += x; this.dy += y; }
    if (this.locked) return;
    this.at = { x: e.clientX, y: e.clientY, out: 0, t: now() };
    if (this.blocked && this.tell) { this.tell = false; this.G.onFree?.(this.hadLock); }
  }
  // one swap for each notch, and one for each flick on a touchpad
  wheel(e) {
    if (!this.live) return; e.preventDefault(); const t = now(), d = e.deltaY * (e.deltaMode ? 33 : 1);
    if (t - (this.wheelAt || 0) > 200) this.wheelSum = 0; this.wheelAt = t; this.wheelSum = (this.wheelSum || 0) + d;
    if (Math.abs(this.wheelSum) < 50 || t - (this.swapAt || 0) < 160) return;
    this.e[this.wheelSum > 0 ? 'next' : 'prev'] = 1; this.wheelSum = 0; this.swapAt = t;
  }

  // ---- mouse capture. Until it is granted, or if it never is, moving the mouse still steers
  capture() { if (this.touch) return; this.tries = this.blocked && !this.hadLock ? 2 : 0; this.lock(); }
  lock() {
    if (this.touch || this.locked || this.trying || !this.live) return;
    clearTimeout(this.again); this.trying = true; this.promised = false; this.askedAt = now(); const n = (this.ask = (this.ask || 0) + 1);
    const no = (e) => { if (n === this.ask) this.refused(e); };
    try {
      const p = this.noRaw ? this.el.requestPointerLock() : this.el.requestPointerLock({ unadjustedMovement: true });
      if (p?.catch) { this.promised = true; p.catch(no); }
    } catch (e) { no(e); }
    // some browsers never answer
    setTimeout(() => no(), 1500);
  }
  refused(e) {
    if (!this.trying) return; this.trying = false; if (!this.live || this.locked) return;
    if (e?.name === 'NotSupportedError' && !this.noRaw) { this.noRaw = true; this.lock(); return; }
    // Chrome says no for a little over a second after Esc, so ask again until that has passed
    const soon = now() - this.leftAt < 2600, never = e?.name === 'TypeError' || /sandbox|permission/i.test(e?.message || '');
    if (!never && (soon || ++this.tries < 3)) { this.again = setTimeout(() => this.lock(), soon ? 350 : 250); return; }
    if (!this.blocked || this.hadLock) this.tell = true; this.blocked = true;
  }
  unlock() { clearTimeout(this.again); this.trying = false; this.ask = (this.ask || 0) + 1; if (document.pointerLockElement) document.exitPointerLock?.(); }
  lockChange() {
    const was = this.locked; this.locked = document.pointerLockElement === this.el;
    if (this.locked) { this.hadLock = true; this.blocked = this.trying = false; this.tries = 0; this.at = null; clearTimeout(this.again); if (!this.live) this.unlock(); return; }
    // a finger on a laptop screen also gives the mouse back, and the game goes on by touch
    if (was && this.live && !this.touch) { this.leftAt = now(); this.release(); this.G.onUnlock?.(); }
  }
  // without capture the pointer stops at the window edge, so an edge turns you on for a moment after each movement. Not for longer, or one flick to the side sends you round in circles
  edge(dt) {
    const a = this.at; if (!this.blocked || this.locked || this.touch || !a || now() - a.t > 700) return [0, 0];
    const push = (v, size, zone) => { const z = Math.min(zone, size * 0.12); return v < z ? -Math.min(1, (z - v) / z) : v > size - z ? Math.min(1, (v - size + z) / z) : 0; };
    return [push(a.x, innerWidth, 60) * 2 * dt * this.sens, push(a.y, innerHeight, 50) * 1.1 * dt * this.sens];
  }

  // ---- gamepad. Reading it also remembers it, so each press counts once
  padRead() {
    let g = null; try { g = [...(navigator.getGamepads?.() || [])].find((q) => q && q.connected && q.mapping === 'standard'); } catch {}
    if (!g) { this.pad = []; return null; }
    const dead = (v) => (Math.abs(v || 0) < 0.14 ? 0 : (v - Math.sign(v) * 0.14) / 0.86), old = this.pad, b = g.buttons.map((q) => q.pressed), a = [0, 1, 2, 3].map((i) => dead(g.axes[i]));
    this.pad = b; if (b.some(Boolean) || a.some((v) => Math.abs(v) > 0.3)) { this.setTouch(false); this.device = 'pad'; }
    return { a, b, hit: (i) => b[i] && !old[i], v: (i) => g.buttons[i]?.value ?? (b[i] ? 1 : 0) };
  }

  // ---- once a frame: what does the player want?
  poll(P, dt, aim) {
    this.driving = P.state === 'drive';
    const act = {}; for (const c of this.held) act[KEYS[c]] = true;
    const I = { mx: (act.r ? 1 : 0) - (act.l ? 1 : 0), my: (act.f ? 1 : 0) - (act.b ? 1 : 0) };
    for (const n of TAPS) I[n] = !!this.e[n];
    I.jumpHeld = !!act.jump; I.downHeld = !!act.down; I.useHeld = !!act.use; I.timeHeld = !!act.time; I.fireHeld = !!this.mouse.fire; I.aim = !!this.mouse.aim; I.hookHeld = !!(act.hook || this.mouse.hook);
    // Shift can be down before you run. On the run the key for turning has to be held for a quarter of a second
    { const go = running(P, I); this.burst = I.shift || (this.burst && act.shift); if (this.burst && go) { I.agile = true; this.burst = false; }
      if (I.turn && go && this.device === 'key') { I.turn = false; this.turning = 0; } if (!act.turn) this.turning = null; else if (this.turning != null && (this.turning += dt) >= 0.25) { I.turn = true; this.turning = null; } }
    const z = aim > 0.5 ? 0.62 : 1, [ex, ey] = this.edge(dt);
    let sx = this.dx * 0.0021 * this.sens * z + ex, sy = this.dy * 0.0021 * this.sens * z + ey;
    const g = this.padRead();
    if (g) {
      const { a, b, hit } = g, curve = (v) => v * Math.abs(v);
      if (a[0] || a[1]) { I.mx = clamp1(a[0]); I.my = clamp1(-a[1]); }
      sx += curve(a[2]) * 3.4 * dt * z; sy += curve(a[3]) * 2.4 * dt * z;
      const own = this.G.hook?.have; I.jump ||= hit(0) || (!own && hit(4)); I.jumpHeld ||= b[0] || (!own && b[4]); I.hook ||= !!own && hit(4); I.hookHeld ||= !!own && b[4]; const go = running(P, I); I.down ||= hit(1) || (hit(5) && !go); I.agile ||= hit(5) && go; I.downHeld ||= b[1] || (b[5] && !go);
      I.useHeld ||= b[2]; I.glide ||= hit(3); I.dive ||= hit(10);
      // in the air X opens and cuts the parachute, unless a cable is close enough to catch
      if (hit(2)) { if (P.state === 'chute' || P.state === 'suit' || (P.state === 'air' && !this.cable(P, 9))) I.chute = true; else I.use = true; } I.aim ||= b[6]; I.fire ||= hit(7); I.fireHeld ||= b[7]; I.map ||= hit(8);
      I.turn ||= hit(11); I.cam ||= hit(12); I.reload ||= hit(13); I.prev ||= hit(14); I.next ||= hit(15);
      // in a car the triggers are the pedals
      if (this.driving) { const go = g.v(7), stop = g.v(6); if (go > 0.06 || stop > 0.06) I.my = clamp1(go - stop); I.aim = I.fire = I.fireHeld = false; }
      if (hit(9)) this.G.onPause?.('pad');
    }
    const t = this.touch;
    if (t) {
      const gun = !!this.G.arms?.cur, T = now(); if ((P.dead || this.driving) && t.lock) { t.lock = false; this.homeStick(); }
      if (t.mv) { I.mx = t.mv[0]; I.my = t.mv[1]; } else if (t.lock) I.my = 1;
      const slow = z * this.sens * (t.dx || t.dy ? this.drag(P) : 1); sx += t.dx * slow; sy += t.dy * slow; t.dx = t.dy = 0;
      for (const id in t.ids) {
        const i = t.ids[id], n = i.b; if (n === 'hook' || n === 'turn') I.hookHeld = true; if (n === 'jump' || n === 'down' || n === 'fire' || n === 'use' || n === 'time') I[n + 'Held'] = true;
        if (n === 'next' && !i.done && T - i.t0 >= 450) { i.done = 1; if (gun) I.holster = true; }
      }
      // holding Jump at a ledge pulls you up, also when no thumb is on the stick
      if (I.jumpHeld && !t.mv && !t.lock && P.state === 'air' && P.power !== 'jet') I.my = 0.15;
      // Use can be held on the way to a cable, because the moment to grab it is short
      if (P.state === 'air' && I.useHeld) I.use = true;
      const fly = P.state === 'suit' || P.state === 'chute'; if (!gun || P.dead || fly || this.driving || P.state === 'ladder') t.aim = false; I.aim ||= t.aim; this.dress(P, gun, T);
    }
    if (I.turn && t && this.G.hook?.have) { I.turn = false; I.hook = true; } // on a touch screen it takes the place of Turn
    // with the map open the same hand moves the cross on it, and what fires sets a waypoint
    if (this.G.hud?.map) { this.G.hud.aim(sx / 0.0021, sy / 0.0021, I.fire, !this.locked && this.device === 'key' ? this.at : null); sx = sy = 0; I.fire = I.fireHeld = false; }
    sx = Math.max(-0.9, Math.min(0.9, sx)); /* browsers now and then report one huge jump of the mouse: it must not spin you round */ I.lx = sx; I.ly = sy; P.yaw -= sx; P.pitch = Math.max(-1.5, Math.min(1.5, P.pitch - sy * (this.inv ? -1 : 1)));
    this.dx = this.dy = 0; this.e = {}; return I;
  }

  // ---- touch
  setTouch(on) { if (!!this.touch === on) return; this.touch = on ? this.fingers : null; if (on) { this.device = 'touch'; this.unlock(); } this.showTouch(); }
  showTouch() { this.root.hidden = !(this.touch && this.live); }
  // called with the size of the picture whenever it changes, also in the middle of play. Fingers that are down stay down
  fit(W, H) {
    const c = globalThis.getComputedStyle?.(this.root), safe = this.inset || ['Top', 'Right', 'Bottom', 'Left'].map((n) => parseFloat(c?.['padding' + n]) || 0), L = (this.pads = place(W, H, safe));
    for (const n in this.btn) { const q = L.b[n], s = this.btn[n].style; if (!q) continue; s.left = q.x + 'px'; s.top = q.y + 'px'; s.width = q.w + 'px'; s.height = q.h + 'px'; this.wordFit(n); }
    const r = L.stick.r, s = this.stick.style; s.width = s.height = 2 * r + 'px'; s.margin = -r + 'px'; for (const i of Object.values(this.fingers.ids)) i.fresh = 1;
    if (!Object.values(this.fingers.ids).some((i) => i.move)) this.homeStick();
  }
  homeStick() {
    const s = this.stick, q = this.pads?.stick, lock = this.fingers.lock; if (!s || !q) return;
    s.style.left = q.x + 'px'; s.style.top = q.y + 'px'; s.classList.toggle('on', lock); s.classList.toggle('lock', lock); this.knob.style.transform = lock ? `translate(0px,${-q.r * 0.72}px)` : ''; this.say(lock ? 'Running. Touch here to stop' : '');
  }
  say(s) { if (this.run && s !== this.said) this.run.textContent = this.said = s; }
  // buttons come and go with what they can do. They never move, and one that is being held stays until it is let go
  dress(P, gun, T) {
    const G = this.G, held = {}, s = P.state; for (const i of Object.values(this.fingers.ids)) if (i.b) held[i.b] = 1;
    const fly = s === 'suit' || s === 'chute', car = s === 'drive', lad = s === 'ladder', free = !car && !lad, fall = s === 'air' && P.t > 0.15, help = (!!G.prompt && !G.prompt.act && !P.dead) || (s === 'air' && this.cable(P));
    const want = { dive: true, glide: s === 'suit' || (fall && G.alt > WING), chute: fly || (s === 'air' && G.alt > DROP), use: car || help, aim: (gun || !!G.melee?.close(6)) && !fly && free, reload: gun && !fly && free, down: !car || !!G.drive?.car?.t?.fly, fire: free, next: free, turn: free };
    for (const n in want) { if (want[n] || held[n]) this.seen[n] = T; this.show(n, 'off', !(T - (this.seen[n] ?? -1e9) < 300)); }
    this.show('use', 'hot', help && !car); this.show('chute', 'hot', G.prompt?.act === 'chute' && !P.dead); this.show('aim', 'on', this.fingers.aim); const a = G.arms; this.show('reload', 'hot', !!gun && a?.ammo?.[a.cur] === 0 && a.rest?.[a.cur] > 0 && !(a.rel > 0));
    // the word on a button is what it does right now
    const bike = car && G.drive?.car?.bike, wing = car && G.drive?.car?.t?.fly; this.tag('jump', wing ? 'Rise' : bike ? 'Jump' : car ? 'Brake' : lad ? 'Let go' : P.power === 'jet' && !fly ? 'Jet' : 'Jump'); this.tag('down', wing ? 'Sink' : fall && !P.lunge && (P.dive > 0.4 || P.peak - P.p?.y > 9 || (P.v?.y < 0 && P.peak - P.p?.y + G.alt > 8)) ? 'Roll' : 'Slide'); this.tag('chute', s === 'chute' ? 'Cut' : 'Chute'); this.label('cam', car ? 'View' : 'Cam'); this.label('turn', G.hook?.have ? 'Hook' : 'Turn'); this.tag('use', bike ? 'Get off' : car ? 'Get out' : 'Use'); this.label('fire', gun ? 'Fire' : 'Punch'); this.label('aim', gun ? 'Aim' : 'Guard');
    const h = G.day?.h; if (h !== undefined) this.label('time', `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`);
    const map = !!G.hud?.map; if (map !== this.mapped) { this.mapped = map; this.root.classList.toggle('mapped', map); }
  }
  tag(n, s) { this.tags[n] = s; this.label(n, s); }
  // is there a cable within reach of a jump?
  cable({ p }, near = 6) {
    for (const { a, b } of this.G.city?.zips || []) {
      const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, q = Math.max(0, Math.min(1, ((p.x - a.x) * x + (p.y + 2.1 - a.y) * y + (p.z - a.z) * z) / (x * x + y * y + z * z)));
      if (Math.hypot(a.x + x * q - p.x, a.y + y * q - p.y - 2.1, a.z + z * q - p.z) < near) return true;
    }
    return false;
  }
  show(n, c, v) { const b = this.btn[n], k = n + c; if (b && this[k] !== v) { this[k] = v; b.classList.toggle(c, v); } }
  label(n, s) { const b = this.btn[n]; if (b && b.textContent !== s) { b.textContent = s; this.wordFit(n); } }
  // a word is never wider than its round button, whatever typeface the phone has
  wordFit(n) {
    const b = this.btn[n], q = this.pads?.b[n], s = b?.textContent; if (!q || !s?.trim()) return; const c = (this.ruler ||= document.createElement('canvas').getContext?.('2d')); if (!c) return;
    if (!this.wide[s]) { c.font = '600 100px "Archivo Narrow","Arial Narrow",Arial,sans-serif'; this.wide[s] = c.measureText(s).width / 100; }
    const top = n === 'jump' ? 19 : n === 'fire' ? 18 : 15; b.style.fontSize = Math.min(top, Math.max(11, (q.w - (q.w === q.h ? 9 : 12)) / this.wide[s])).toFixed(1) + 'px';
  }
  // a thumb is less exact than a mouse, so the view turns a little slower across a warden or a drone
  drag(P) {
    const G = this.G, o = G.cam?.position; if (!G.arms?.cur || !o || !G.foes) return 1; let k = 1; const c = Math.cos(P.pitch), f = [-Math.sin(P.yaw) * c, Math.sin(P.pitch), -Math.cos(P.yaw) * c];
    for (const e of G.foes.list) {
      if (e.dead || !e.los) continue; const q = e.h ? e.h.pos : e.p, x = q.x - o.x, y = q.y + (e.h ? 1.2 : 0) - o.y, w = q.z - o.z, d = Math.hypot(x, y, w), a = x * f[0] + y * f[1] + w * f[2]; if (a < 1 || d > 70) continue;
      const off = Math.sqrt(Math.max(0, d * d - a * a)), r = 0.8 + d * 0.025; if (off < r) k = Math.min(k, 0.55 + (0.45 * off) / r);
    }
    return k;
  }
  touchStart(e) {
    if (!this.live) return; if (e.cancelable !== false) e.preventDefault(); const t = this.fingers, T = now();
    // a phone can lose the end of a touch, so forget fingers that are no longer on the glass
    if (e.touches) { const L = new Set([...e.touches].map((q) => String(q.identifier))); for (const id in t.ids) if (!L.has(id)) this.lift(id, false); }
    for (const q of e.changedTouches) {
      const b = q.target.closest?.('[data-b]'), f = { x: q.clientX, y: q.clientY, t0: T, at: e.timeStamp || T, v: 0 }, n = b?.dataset.b;
      if (n === 'pause') { this.G.onPause?.('touch'); return; }
      if (n) {
        // Gun counts when it is let go, because holding it does something else. Aim stays on after a tap
        f.b = n; if (n !== 'next') this.e[n] = 1; b.classList.add('on'); if (n === 'aim') { f.was = t.aim; t.aim = this.aimon = true; }
      } else if (this.G.hud?.map) { this.G.hud.way(q.clientX, q.clientY); continue; }
      else if (q.clientX < innerWidth * 0.42 && !Object.values(t.ids).some((i) => i.move)) { t.lock = false; this.homeStick(); f.move = 1; this.stick.style.left = f.x + 'px'; this.stick.style.top = f.y + 'px'; this.stick.classList.add('on'); }
      t.ids[q.identifier] = f;
    }
  }
  // the stick finger walks, every other finger looks, also one that began on a button
  touchMove(e) {
    if (e.cancelable !== false) e.preventDefault(); const t = this.fingers, T = e.timeStamp || now();
    for (const q of e.changedTouches) {
      const i = t.ids[q.identifier]; if (!i) continue; const X = q.clientX, Y = q.clientY;
      if (i.move) { this.walk(i, X, Y); continue; }
      // after the phone was turned the old place of the finger means nothing
      if (i.fresh) { i.x = X; i.y = Y; i.at = T; i.fresh = 0; continue; }
      let dx = X - i.x, dy = Y - i.y; if (i.b && !i.free) { if (Math.hypot(dx, dy) < 10) continue; i.free = 1; dx = dy = 0; }
      // a slow drag is exact, a quick swipe goes most of the way round
      const ms = Math.max(4, T - i.at); i.v += (Math.hypot(dx, dy) / ms - i.v) * (i.v ? 0.5 : 1); const k = 0.0034 + 0.0098 * smooth(0.12, 1.4, i.v);
      t.dx += dx * k; t.dy += dy * k * 0.7; i.x = X; i.y = Y; i.at = T;
    }
  }
  walk(i, X, Y) {
    const t = this.fingers, r = this.pads.stick.r * 0.92; if (i.fresh) { const m = t.mv || [0, 0]; i.x = X - m[0] * r; i.y = Y + m[1] * r; i.fresh = 0; this.stick.style.left = i.x + 'px'; this.stick.style.top = i.y + 'px'; }
    if (this.driving) { this.steer(i, (X - i.x) / r, (Y - i.y) / r); return; } const dx = (X - i.x) / r, dy = (Y - i.y) / r, l = Math.hypot(dx, dy), f = l < 0.12 ? 0 : Math.min(1, (l - 0.12) / 0.76) / l; let mx = dx * f; const my = -dy * f;
    // straight ahead is easy to hit, and a full push is a full sprint
    if (Math.abs(mx) < 0.3) mx *= 1 - smooth(0.65, 0.9, my) * (1 - Math.abs(mx) / 0.3);
    t.mv = [mx, my]; const c = 0.72 * this.pads.stick.r * Math.min(1, 1 / (l || 1)); this.knob.style.transform = `translate(${dx * c}px,${dy * c}px)`;
    // well above the ring: let go there and the run goes on
    { const was = i.lock; i.lock = -dy > (i.lock ? 1.5 : 1.85) && Math.abs(dx) < 1.3; if (i.lock && !was) this.e.agile = 1; } this.stick.classList.toggle('lock', i.lock); this.say(i.lock ? 'Let go to keep running' : -dy > 1.2 && Math.abs(dx) < 1.3 ? 'Push higher to keep running' : '');
  }
  // in a car sideways and forward count apart, so a full turn does not cost any speed. Small turns are fine ones
  steer(i, dx, dy) {
    const ease = (v, dead, full, p) => Math.sign(v) * Math.max(0, Math.min(1, (Math.abs(v) - dead) / (full - dead))) ** p, c = 0.72 * this.pads.stick.r, l = Math.max(1, Math.hypot(dx, dy)); i.lock = false;
    this.fingers.mv = [ease(dx, 0.08, 1.1, 1.5), -ease(dy, 0.2, 0.75, 1)]; this.knob.style.transform = `translate(${(dx / l) * c}px,${(dy / l) * c}px)`; this.stick.classList.remove('lock'); this.say('');
  }
  touchEnd(e) {
    const t = this.fingers; this.touchAt = now();
    for (const q of e.changedTouches) this.lift(q.identifier, e.type === 'touchend');
    if (e.touches && !e.touches.length) for (const id in t.ids) this.lift(id, false);
  }
  lift(id, done) {
    const t = this.fingers, i = t.ids[id]; if (!i) return; delete t.ids[id];
    if (i.move) { t.mv = null; t.lock = !!(done && i.lock); this.homeStick(); }
    if (i.b === 'next' && done && !i.done) this.e.next = 1;
    if (i.b === 'aim') t.aim = done && !i.was && now() - i.t0 < 260;
    if (i.b && !Object.values(t.ids).some((o) => o.b === i.b)) { this.btn[i.b]?.classList.toggle('on', i.b === 'aim' && t.aim); if (i.b === 'aim') this.aimon = t.aim; }
  }

  // ---- words. Lines are written for a keyboard, this renames the keys for touch and gamepad
  name(a) { return (this.device === 'touch' && this.tags[a]) || NAMES[this.device][a]; }
  words(s) {
    if (!s) return s; const key = this.device === 'key', n = { ...NAMES[this.device] }, K = { Space: 'jump', C: 'down', F: 'glide', G: 'chute', Z: 'dive', E: 'use', R: 'reload', M: 'map' }; if (this.device === 'touch' && this.tags.jump === 'Jet') n.jump = 'Jet'; const tap = this.device === 'touch' ? 'tap' : 'press', Tap = tap[0].toUpperCase() + tap.slice(1);
    // in one go, so that a name that was put in is not renamed again
    return s.replace(/\b(Press|press|Tap|tap|Hold|hold) (Space|[CFGZERM])\b|\b(Space|[FEM])\b/g, (m, v, k, k2) => (v ? (key || /hold/i.test(v) ? v : v < 'a' ? Tap : tap) + ' ' : '') + n[K[k || k2]]);
  }
}
