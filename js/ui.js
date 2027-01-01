// Menus: title, missions, runner, settings, controls, pause. Plain DOM over the live city.
import { PARTS, lookOf } from './wardrobe.js';
import { SET } from './main.js';
import { BINDS, NAMES, bind } from './input.js';
import { MODES, FULL, cleanName } from './race.js';
import { COURSES } from './route.js';
import { TRACKS } from './derby.js';
import { INVITE } from './net/link.js';
import { OWN } from './tune.js';
const $ = (id) => document.getElementById(id);
const RELOAD = 'Reload. An empty magazine drops to the ground, one with rounds left goes back into your pocket. An empty gun also reloads when you fire. With a full gun you turn it over and look at it', EARN = 'Finish objectives or fill the solar cell';
const KEYBOARD = [
  ['{f} {l} {b} {r}', 'Move. Hold {f} to build up to a sprint'], ['{shift} while running', 'Agile sprint: 6.5 seconds much faster, then 2 seconds to recover. A jump goes higher the faster you run'], ['{walk}', 'Walk, and again to run'], ['Mouse', 'Look. Left button fires or punches, right button aims'],
  ['{jump}', 'Jump. At a car you vault over it, at a ledge you pull up'], ['Jump beside a wall', 'Wall run, two seconds at most'],
  ['{down}', 'Slide, and crouch. Tap just before landing for a clean roll'],
  ['A ladder', 'Walk into it and you hold on. {f} and {b} climb, {jump} lets go backwards, {down} slides down. Ladders are the only way up a wall'],
  ['{dive}', 'Dive, at any time. From the ground: over low walls or through a window into a roll. In the air: head first. On a ladder, wall or zipline it pushes you off'],
  ['{glide}', 'High in the air: open the wingsuit'], ['{chute}', 'Open the parachute, with more than one floor of air below you. Press it again to cut it'], ['{jump} while gliding', 'Open the parachute'],
  ['A launch pad', 'Step on it to fly up. Hold {jump} for fifteen storeys, in a race for eight'], ['{jump} with the jetpack', 'Hold it in the air to fly. The jetpack is one of three powers of a full solar cell'],
  ['{use}', 'Zipline, talk, objective, and in or out of a parked car or taxi'], ['Elevators', 'Closed cabins. {use} calls one, the doors open, and {use} inside takes you up or down'],
  ['Driving', '{f} {l} {b} {r} drives and steers, {jump} is the handbrake. {use} beside a moving car or on its roof breaks in, and pulls a rider off a motorbike. Beside a friend\'s car it takes you along as a passenger'], ['Motorbikes', 'Ride with {use}, get off with {use}. {f} {l} {b} {r} rides, brakes and steers. {jump} jumps clear and {dive} dives off, both with the speed you had'],
  ['{hook} or a side button', 'The grappling hook. It lies near the start, in free running and in races. It holds on walls and roofs within 75 metres. Glass breaks. It pulls you to the point it holds, and from there you swing outwards, the way you look. Close under the edge of a roof it throws you over it. In flight, at a wall or a board about as high as you, you hang on the rope and swing to and fro along the street. Under a bridge too: hold forwards to swing. {jump} lets go. Hold {hook} to slow down and climb the rope, and jump off from the top. In a fall it catches you at a wall below. {jump} or {hook} lets go. Choose the arm in the settings'],
  ['1 to 8 or wheel', 'The weapons you have found. {holster} puts them away. You start with none: take them off gang members, or find one under a ray in the sky'],
  ['Bare hands', 'Left button punches, the third in a row lands hard. Right button is your guard: raise it just before a punch arrives and it is a parry. {dive} steps aside when someone is close. Both slow down time'], ['{reload}', RELOAD], ['More ammo', EARN],
  ['{turn}', 'Turn around. While you run, hold it for a moment'], ['{cam}', 'Body camera on or off. While driving: from behind or from the seat'], ['{time}', 'Hold to speed up the day'], ['{map}', 'Map. Move the mouse and click to set a waypoint, click it again to take it away'], ['{help}', 'This list'], ['{pause} or Esc', 'Pause'],
];
const TOUCH = [
  ['Left thumb', 'Drag to move. Push to the ring to sprint'], ['Push past the ring', 'Upward: a burst of speed for 6.5 seconds. Let go there and you keep running. Touch the left side again to stop'],
  ['Right thumb', 'Drag to look. Slow is exact, a quick swipe turns you round. It also works from a held button'],
  ['Jump', 'Jump. At a car you vault over it, at a ledge you pull up'], ['Jump beside a wall', 'Wall run, two seconds at most'],
  ['Slide or Roll', 'Slide on the ground. Tap it just before landing for a clean roll'],
  ['A ladder', 'Walk into it and you hold on. The stick climbs, Let go drops you off backwards, Slide goes down fast. Ladders are the only way up a wall'],
  ['Dive', 'Always there. From the ground: over low walls or through a window into a roll. In the air: head first. On a ladder, wall or zipline it pushes you off'], ['Wing', 'Shows high in the air: open the wingsuit'], ['Chute', 'Shows with more than one floor of air below you: open the parachute. Tap Cut to let it go'], ['Jump while gliding', 'Open the parachute'],
  ['A launch pad', 'Step on it to fly up. Hold Jump for fifteen storeys, in a race for eight'], ['Jet', 'Jump turns into Jet with the jetpack, one of three powers of a full solar cell. Hold it in the air to fly'],
  ['Use', 'Shows when it does something: zipline, talk, objective, parked car or taxi. Hold it when asked'], ['Elevators', 'Closed cabins. Use calls one, the doors open, and Use inside takes you up or down'],
  ['Driving', 'Use beside a moving car or on its roof breaks in. The stick drives and steers. Brake is the handbrake, Get out stops and leaves the car'], ['Motorbikes', 'Ride with Use. The stick rides, brakes and steers. Jump jumps clear and Dive dives off, both with the speed you had'],
  ['Hook', 'The grappling hook takes the place of Turn once you have it. It lies near the start, in free running and in races. It holds on anything within 75 metres. It pulls you to the point it holds, and from there you swing outwards. Under a bridge, and in flight at something about as high as you, you hang on the rope and swing. Jump lets go. Hold the button to slow down and climb the rope, and jump off from the top. Choose the arm in the settings'],
  ['Punch or Fire', 'Punch with empty hands, fire with a gun. Hold it for the SMG'], ['Gun', 'Next gun, then empty hands. Hold it to put the gun away'], ['Aim or Guard', 'Tap to aim and again to stop, or hold it. With empty hands it is your guard: raise it just before a punch arrives and it is a parry, which slows down time. Dive steps aside when someone is close'], ['Weapons', 'You start with none: take them off gang members, or find one under a ray in the sky'],
  ['Reload', RELOAD], ['More ammo', EARN],
  ['Turn', 'Turn around'], ['Cam', 'Body camera on or off'], ['The clock', 'Hold it to speed up the day'], ['Map', 'Open and close the map. Tap it to set a waypoint, tap that again to take it away'], ['Two bars', 'Pause'],
];
const GAMEPAD = [
  ['Left stick', 'Move. Push it all the way to sprint'], ['Right stick', 'Look. Press it to turn around'], ['A', 'Jump. At a car you vault over it, at a ledge you pull up'],
  ['Right bumper while running', 'Agile sprint: 6.5 seconds much faster, then 2 seconds to recover'], ['B', 'Slide. Tap just before landing for a clean roll'], ['A ladder', 'Walk into it and you hold on. The stick climbs, A lets go backwards, B slides down'],
  ['Press the left stick', 'Dive, at any time. Over low walls, through windows, off ladders, or head first in the air'], ['Y', 'High in the air: open the wingsuit. Then A opens the parachute'], ['X in the air', 'Open the parachute, with more than one floor of air below you. Press it again to cut it'], ['A launch pad', 'Step on it to fly up. Hold A for fifteen storeys, in a race for eight'], ['A with the jetpack', 'Hold it in the air to fly'],
  ['X', 'Zipline, talk, objective, and in or out of a car'], ['Elevators', 'Closed cabins. X calls one, the doors open, and X inside takes you up or down'], ['Driving', 'Right trigger drives, left trigger brakes, the left stick steers, A is the handbrake. X beside a moving car or on its roof breaks in'], ['Motorbikes', 'Ride with X. The triggers and the left stick work as in a car. A jumps clear, and pressing the left stick dives off'],
  ['Left bumper', 'Jump, until you have the grappling hook. Then it fires that. It lies near the start, in free running and in races. It holds on anything within 75 metres. It pulls you to the point it holds, and from there you swing outwards. Under a bridge, and in flight at something about as high as you, you hang on the rope and swing. Jump lets go. Hold the button to slow down and climb the rope, and jump off from the top. Choose the arm in the settings'],
  ['Triggers', 'Right fires or punches, left aims. With empty hands left is your guard: raise it just before a punch arrives and it is a parry. Pressing the left stick steps aside when someone is close. You start without weapons: take them off gang members, or find one under a ray in the sky'], ['D-pad left and right', 'Change the gun'], ['D-pad down', RELOAD], ['More ammo', EARN], ['D-pad up', 'Body camera on or off'], ['View', 'Map'], ['Start', 'Pause'],
];
const LISTS = { key: ['Keyboard', KEYBOARD], pad: ['Gamepad', GAMEPAD], touch: ['Touch', TOUCH] };
const pct = (v) => Math.round(v * 100) + '%';
const BUILDS = ['Athletic', 'Heavier', 'Slimmer'], EYES = { normal: 'Normal', protan: 'Red-blind (protanopia)', deutan: 'Green-blind (deuteranopia)', tritan: 'Blue-blind (tritanopia)', mono: 'No colour (more contrast)' };
// What a colour-blind eye would miss of a colour goes into the parts it does see. SIM: how that eye sees red, green and blue (Machado, Oliveira and Fernandes, 2009), PUT: where the lost part goes
const SIM = { protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998], deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881], tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039] }, PUT = { protan: [0, 0, 0, 0.7, 1, 0, 0.7, 0, 1], deutan: [0, 0, 0, 0.7, 1, 0, 0.7, 0, 1], tritan: [1, 0, 0.7, 0, 1, 0.7, 0, 0, 0] };
export const daltonize = (k) => (k === 'mono' ? [0.36, 1.0, 0.14, 0.36, 1.0, 0.14, 0.36, 1.0, 0.14] : SIM[k] && [0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => (r === c ? 1 : 0) + [0, 1, 2].reduce((s, i) => s + PUT[k][r * 3 + i] * ((i === c ? 1 : 0) - SIM[k][i * 3 + c]), 0))));
export function eyes(k) {
  const m = daltonize(k), h = document.documentElement; h.classList.toggle('eyes', !!m); if (!m) return; let s = document.getElementById('eyes-svg'); if (!s) { document.body.insertAdjacentHTML('beforeend', '<svg id="eyes-svg" width="0" height="0" aria-hidden="true" style="position:absolute"><filter id="eyes" color-interpolation-filters="sRGB" x="0" y="0" width="1" height="1"><feColorMatrix type="matrix"/></filter></svg>'); s = document.getElementById('eyes-svg'); }
  const o = k === 'mono' ? -0.22 : 0; s.querySelector('feColorMatrix').setAttribute('values', [0, 1, 2].map((r) => `${m.slice(r * 3, r * 3 + 3).map((v) => v.toFixed(4)).join(' ')} 0 ${o}`).join(' ') + ' 0 0 0 1 0');
}
const SHOW = { sens: (v) => (+v).toFixed(2), fov: (v) => v + '°', motion: pct, bob: pct, blur: pct, vol: pct, music: pct };
const LEVELS = { base: 'Simple', phone: 'Phone', low: 'Balanced', medium: 'Medium', high: 'High', ultra: 'Ultra' }, WEATHER = { auto: 'Changing', clear: 'Clear', fog: 'Fog', rain: 'Rain', storm: 'Storm', snow: 'Snow' }, HOUR = { auto: 'As it comes', dawn: 'Dawn', day: 'Day', dusk: 'Dusk', night: 'Night' };
const time = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// the three ways to play, each with its own scene behind the menu (stage.js)
const KINDS = {
  single: { name: 'Single Player', text: `The whole city to yourself. Run it, take a job, or race five bots. With friends, up to ${FULL} of you share it.`, acts: [['free', 'Run the city'], ['races', 'Race the bots'], ['missions', 'Missions'], ['host', 'Play with friends']], friends: true },
  coop: { name: 'Co-Op', text: `Up to ${FULL} friends in one team: the city and its missions together, or a race against three bots.`, acts: [['host', 'Open a room']], friends: true },
  pvp: { name: 'PvP', text: `Up to ${FULL} armed runners, point 1 to point 4. Shoot a parachute and it is gone for ten seconds.`, acts: [['host', 'Open a room'], ['races', 'Practise on bots']], friends: true },
};
export class UI {
  constructor(G) {
    this.G = G; this.el = $('menu'); this.view = 'main'; this.kind = 'single'; this.shownAt = 0;
    G.onPause = (k) => this.pauseKey(k);
    G.onHelp = () => { this.pause(); this.list = ''; this.show('controls'); };
    addEventListener('keydown', (e) => { if (!OWN || e.code !== 'F2' || e.repeat) return; e.preventDefault(); if (G.dev) this.play(); else if (this.open || G.input.live) this.studio(); });
    G.onUnlock = G.onBlur = () => this.pause();
    G.onFree = (before) => G.hud.toast(before ? 'Click the view to capture the mouse again' : 'Mouse capture is blocked here. Click once more to try again. Until then an edge of the window turns you a little further.', 6);
    this.el.addEventListener('click', (e) => this.click(e));
    this.el.addEventListener('input', (e) => this.input(e));
    this.el.addEventListener('keydown', (e) => this.key(e));
    // a drag that the menu cannot use must not pull the whole page along
    this.el.addEventListener('touchstart', (e) => { this.fy = e.touches?.[0]?.clientY; }, { passive: true });
    this.el.addEventListener('touchmove', (e) => {
      const m = this.el, d = (e.touches?.[0]?.clientY ?? 0) - this.fy; if (e.cancelable === false || Math.abs(d) < 10 || /INPUT|SELECT/.test(e.target.tagName)) return;
      if (d > 0 ? m.scrollTop <= 0 : m.scrollTop + m.clientHeight >= m.scrollHeight - 1) e.preventDefault();
    }, { passive: false });
    addEventListener('touchend', () => this.sound(), { capture: true, passive: true });
    eyes(SET.eyes);
    document.addEventListener('fullscreenchange', () => { const b = this.el.querySelector('[data-a="full"]'); if (b) b.textContent = this.fullName(); });
  }
  get open() { return !this.el.hidden; }

  // ---- pages
  show(v = 'main', focus = '') {
    const G = this.G, playing = G.mode === 'play', from = this.view; if (v === 'main' && !playing && G.race.online) v = 'room'; this.view = v; this.shownAt = performance.now();
    this.el.innerHTML = `<div class="panel ${v}">${this[v](playing)}</div>`; this.el.classList.toggle('dim', playing || (v !== 'main' && v !== 'clothes')); this.el.classList.toggle('see', v === 'clothes'); this.el.classList.toggle('split', v === 'main' && !playing); if (v === 'main' && !playing) { this.was = this.kind; const m = this.el.querySelector('.modes'); m?.offsetWidth; /* from the door that was open to the one that opens */ if (m) m.dataset.on = this.kind; } if (G.stage) G.stage.want = v === 'clothes' ? 'dress' : this.kind; if (G.stage && v !== 'clothes') G.stage.part = -1; this.el.hidden = false; this.el.scrollTop = 0;
    const back = focus || (v === 'main' && from !== 'main' ? from : ''), t = (back && this.el.querySelector(`[data-a="${back}"]`)) || this.el.querySelector('.big') || this.el.querySelector('h2'); t?.focus?.({ preventScroll: true });
  }
  hide() { this.el.hidden = true; }
  // the Dev studio (dev.js) comes over the wire only when somebody asks for it. In a room everybody plays by the same numbers, so it stays shut there
  async studio() {
    const G = this.G; if (!OWN || this.busy || G.dev) return; if (G.race.online) return this.note('The Dev studio is closed while you are in an online room.'); this.busy = true; this.note('Opening the Dev studio', 6e4);
    try { const { Dev } = await import('./dev.js'); $('note').hidden = true; if (!G.race.online && G.mode !== 'load') { if (G.mode === 'menu') G.free(); this.hide(); (this.dev ||= new Dev(G)).open(); } } catch (e) { console.error(e); this.note('The Dev studio could not be loaded. Check the connection and try again.'); } this.busy = false;
  }
  main(playing) {
    const G = this.G, m = G.missions, b = (a, s) => `<button data-a="${a}">${s}</button>`, full = !document.fullscreenEnabled ? '' : b('full', this.fullName());
    const R = G.race, net = R.online, boss = net && R.boss;
    if (playing) return `<h2>Paused</h2>${m.cur ? `<p class="lead">${m.cur.name}: ${m.st?.text || ''}</p>` : ''}<nav><button class="big" data-a="resume">Resume</button>${R.hunt ? '' : b('respawn', 'Back to the last safe spot')}${net && !boss ? '' : (R.on ? b('restart', 'Restart race') : m.cur ? b('restart', 'Restart mission') : '') + (R.on ? '' : (net ? '' : b('races', 'Races')) + b('missions', 'Missions'))}${boss ? b('recall', 'Everyone back to the room') : ''}${b('settings', 'Settings')}${b('controls', 'Controls')}${net || !OWN ? '' : b('studio', 'Dev studio')}${full}${net ? b('exit', 'Leave the room') : b('quit', 'Main menu')}</nav>${net ? this.fire(boss) : ''}`;
    const who = (k, n) => `<button data-a="${k}" aria-pressed="${G.sex === k}">${n}</button>`;
    const k = KINDS[this.kind], links = (q) => q.map(([a, t], i) => `<button${i ? '' : ' class="big"'} data-a="${a}">${t}</button>`).join('');
    if (G.race.online) return this.room();
    return `<h1 data-m="${k.name}">Paleline</h1><div class="modes" data-on="${this.was || this.kind}" role="group" aria-label="Mode">${Object.entries(KINDS).map(([id, q]) => `<button class="${id}" data-a="k:${id}" aria-pressed="${id === this.kind}"><i></i><span>${q.name}</span></button>`).join('')}</div><p class="lead">${k.text}</p><nav class="acts">${links(k.acts)}</nav>${k.friends ? `<div class="who join"><input type="text" id="code" maxlength="5" size="6" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="Code" aria-label="Code of the room"><button data-a="join">Join</button><input type="text" data-n="name" maxlength="12" size="9" autocomplete="off" placeholder="Your name" aria-label="Your name" value="${cleanName(SET.name)}"></div>` : ''}<div class="who" role="group" aria-label="Runner">${who('isa', 'Isa')}${who('ren', 'Ren')}${b('clothes', 'Clothes')}</div><nav class="foot">${b('settings', 'Settings')}${b('controls', 'Controls')}${full}</nav>${this.G.gpuTip ? `<p class="note tip">${this.G.gpuTip}</p>` : ''}`;
  }
  // the runner, then one line for each part of the body: a step back or on through the things for it
  clothes() {
    const now = lookOf(SET.wear), who = (id, n) => `<button data-a="${id}" aria-pressed="${this.G.sex === id}">${n}</button>`; return `<h2 tabindex="-1">Clothes</h2><div class="who tabs" role="group" aria-label="Runner">${who('isa', 'Isa')}${who('ren', 'Ren')}</div><div class="who tabs" role="group" aria-label="Build">${BUILDS.map((n, i) => `<button data-a="bd:${i}" aria-pressed="${(SET.build || 0) === i}">${n}</button>`).join('')}</div><div class="parts">${PARTS.map(([part, ...list], i) => `<div role="group" aria-label="${part}"><span>${part}</span><button data-a="w:${i}-" aria-label="${part}: the one before">‹</button><b aria-live="polite">${list[now[i]]}</b><button data-a="w:${i}+" aria-label="${part}: the next one">›</button></div>`).join('')}</div>${BACK}`;
  }
  async wear(a) { const i = +a[0], w = [...lookOf(SET.wear)]; w[i] = (+w[i] + (a[1] === '+' ? 1 : 5)) % 6; this.G.stage.part = i; const go = this.G.dressUp(w.join('')); if (this.view === 'clothes') this.show('clothes', 'w:' + a); if (await go === false) this.note('These clothes could not be loaded. Check the connection and try again.'); }
  missions() {
    const m = this.G.missions, li = (q) => `<li><button data-a="m:${q.id}"><b>${q.name}</b><span>${q.brief}</span>${m.done[q.id] ? `<i>Done, best ${time(m.done[q.id])}</i>` : ''}</button></li>`;
    return `<h2 tabindex="-1">Missions</h2><ol class="ms">${m.list.map(li).join('')}</ol>${BACK}`;
  }
  // ---- races, alone or in a room
  races() {
    return `<h2 tabindex="-1">Race the bots</h2><h3>On wheels</h3><ol class="ms">${Object.entries(TRACKS).map(([k, t]) => `<li><button data-a="d:${k}"><b>${t.name}</b><span>${t.brief}</span></button></li>`).join('')}</ol><h3>On foot</h3><p class="lead">From point 1 in the street to point 4 inside a building, by way of point 2 or 3. You start without a weapon, and a parachute that is shot needs ten seconds.</p><ol class="ms">${COURSES.map((c, i) => `<li><button data-a="r:${i}"><b>${c.name}</b><span>${c.brief}</span></button></li>`).join('')}</ol>${BACK}`;
  }
  // friendly fire: a switch for the one who opened the room, a line to read for the others
  fire(boss) { const R = this.G.race, m = R.live ? R.cfg.m : boss ? R.pick.m : R.host?.s?.y?.[0]; if (m !== 'city' && m !== 'coop') return ''; const on = R.live ? !!R.cfg.f : boss ? R.pick.f : R.host?.s?.y?.[1] === 1; return boss ? `<h3>Friendly fire</h3><div class="who tabs" role="group" aria-label="Friendly fire">${['Off', 'On'].map((t, i) => `<button data-a="ff:${i}" aria-pressed="${+on === i}">${t}</button>`).join('')}</div><p class="note tight">${on ? 'Friends can hurt each other.' : 'Friends cannot hurt each other.'}</p>` : `<p class="note tight">Friendly fire is ${on ? 'on' : 'off'}.</p>`; }
  room() {
    const R = this.G.race; if (!R.online) return this.main(false); const boss = R.boss, p = R.pick, opt = (a, L, on) => (L.map ? L.map((v) => (v.pop ? v : [L.indexOf(v), v])) : Object.entries(L)).map(([k, v]) => `<button data-a="${a}:${k}" aria-pressed="${String(on) === String(k)}">${v}</button>`).join(''), g = R.host?.s?.y, jobs = [[-1, 'Free run'], ...this.G.missions.list.map((m, i) => [i, m.name])];
    const what = { last: 'A race into the walled city. Then everyone hunts everyone, and the gang. Nobody comes back.', coop: 'Three bots race against the team.', pvp: 'Bots take the free places.', city: 'Run the city or take on a mission side by side. Friends who join later start next to you.' };
    return `<h2 tabindex="-1">Room <span class="code">${R.code}</span></h2><p class="lead">Friends open this page and join with the code.${INVITE}</p><ol class="ms">${R.roll.map((q) => `<li><b>${q.name}${q.me ? ' (you)' : ''}</b>${q === R.host ? '<span>Chooses what you play</span>' : ''}</li>`).join('')}</ol>${boss ? `<h3>Mode</h3><div class="who tabs">${opt('rm', MODES, p.m)}</div><p class="note tight">${what[p.m]}</p>${p.m === 'last' ? '' : p.m === 'city' ? `<h3>What to do</h3><div class="who tabs">${opt('rq', jobs, p.q)}</div>` : `<h3>Course</h3><div class="who tabs">${opt('rc', COURSES.filter((c) => !c.last).map((c) => c.name), p.c)}</div>`}${this.fire(true)}<nav><button class="big" data-a="start">${p.m === 'city' ? 'Start' : 'Start the race'}</button></nav>` : `<p class="note">Waiting for ${R.host?.name || 'the host'} to start${Array.isArray(g) && Object.hasOwn(MODES, g[0]) ? `: ${MODES[g[0]]}` : ''}.</p>${this.fire(false)}`}<button class="lnk" data-a="exit">Leave the room</button>`;
  }
  result() {
    const R = this.G.race, q = R.result; return `<h2 tabindex="-1">${q.win === null ? q.course : q.win ? 'Your team won' : 'The bots won'}</h2><ol class="ms rank">${q.rows.map((r) => `<li><b style="border-color:${r.color}">${r.name}${r.me ? ' (you)' : r.bot ? ' (bot)' : ''}</b><span>${r.t}</span></li>`).join('')}</ol><nav>${R.online ? (R.boss ? '<button class="big" data-a="again">Race again</button><button data-a="room">Choose another race or mode</button>' : '<button class="big" data-a="room">Back to the room</button>') + '<button data-a="exit">Leave the room</button>' : '<button class="big" data-a="again">Race again</button><button data-a="races">Other races</button><button data-a="quit">Main menu</button>'}</nav>${R.online && !R.boss ? `<p class="note">${R.host?.name || 'The host'} can start the next race. You are taken along.</p>` : ''}`;
  }
  // from race.js: the room or the race has changed
  roomChanged() { if (this.open && (this.view === 'room' || (this.view === 'result' && this.G.race.online))) { const a = document.activeElement?.dataset?.a; this.show(this.view, a || ''); } }
  raceOn() { this.play(); }
  raceOver(v = 'result') { const G = this.G; G.paused = false; G.input.live = false; G.input.unlock(); G.mode = 'menu'; G.stage.begin(); this.awake(false); this.show(v); }
  lost(why) { const G = this.G; if (G.mode === 'play') G.toMenu(); this.show('main'); this.note(why); }
  async enter(code) { const G = this.G; if (this.busy) return; this.busy = true; this.note(code === undefined ? 'Opening a room' : 'Looking for the room', 6e4); try { if (await G.race.enter(code)) { $('note').hidden = true; this.show('room'); } } catch (e) { this.note(e.message, 2e4); } this.busy = false; }
  controls() {
    const now = this.G.input.touch ? 'touch' : this.G.input.device === 'pad' ? 'pad' : 'key', k = LISTS[this.list] ? this.list : now;
    const tabs = Object.entries(LISTS).map(([n, [s]]) => `<button data-a="l:${n}" aria-pressed="${n === k}">${s}</button>`).join('');
    return `<h2 tabindex="-1">Controls</h2><div class="who tabs" role="group" aria-label="Controls for">${tabs}</div><dl>${LISTS[k][1].map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('').replace(/\{(\w+)\}/g, (m, a) => NAMES.key[a])}</dl>${k === 'key' ? '<button class="lnk" data-a="keys">Change the keys</button><br>' : ''}${BACK}`;
  }
  // one line for each control. Press its button, then the new key
  keys() {
    return `<h2 tabindex="-1">Keys</h2><p class="lead">Choose a control, then press its new key. Esc cancels. A key that was in use moves to the new control.</p>${Object.entries(BINDS).map(([a, [n]]) => `<div class="row"><span>${n}</span><button data-a="b:${a}" aria-label="${n}: ${NAMES.key[a]}">${this.asks === a ? 'Press a key' : NAMES.key[a]}</button></div>`).join('')}<p class="note tight">Ctrl together with W closes the tab in most browsers. C does the same as Ctrl until you change it. In full screen Ctrl is safe in Chrome, Edge and Brave.</p><button class="lnk" data-a="b:">Back to the first keys</button><br>${BACK}`;
  }
  // the key for the control that waits for one
  rebind(e) {
    e.preventDefault(); e.stopPropagation(); const a = this.asks, c = e.code; if (e.repeat) return;
    if (c !== 'Escape') { if (!c || /^F\d|^Meta|^OS|^Unidentified/.test(c)) return this.note('The browser needs that key. Choose another one.'); const own = SET.keys; for (const k in own) if (own[k] === c) own[k] = ''; own[a] = c; bind(own); this.G.save(); }
    this.asks = ''; this.page('keys', 'b:' + a);
  }
  // the same page again, where it was
  page(v, focus) { const y = this.el.scrollTop; this.show(v, focus); this.el.scrollTop = y; }
  settings() {
    const range = (k, n, a, b, s) => `<label class="row"><span>${n}</span><input type="range" data-s="${k}" min="${a}" max="${b}" step="${s}" value="${SET[k]}"><output>${SHOW[k](SET[k])}</output></label>`;
    const check = (k, n) => `<label class="row"><span>${n}</span><input type="checkbox" data-s="${k}" ${SET[k] ? 'checked' : ''}></label>`;
    const pick = (k, n, L, on) => `<label class="row"><span>${n}</span><select data-s="${k}">${Object.entries(L).map(([v, s]) => `<option ${v === on ? 'selected' : ''} value="${v}">${s}</option>`).join('')}</select></label>`;
    const own = this.G.best, L = own ? { auto: `Automatic: ${LEVELS[this.G.auto?.() ?? own]}`, ...LEVELS } : LEVELS;
    return `<h2 tabindex="-1">Settings</h2>${pick('quality', 'Graphics', L, own && SET.by === 'auto' ? 'auto' : SET.quality)}<p class="note tight">Balanced suits graphics built into the processor. Medium and above need a separate graphics card.</p>${check('auto', 'Lower resolution to stay smooth')}${pick('eyes', 'Colour vision', EYES, SET.eyes || 'normal')}<p class="note tight">For colour blindness: moves colours that look alike apart, in the game, on the map and in the menus.</p>${pick('weather', 'Weather', WEATHER, SET.weather)}${pick('hour', 'Time of day', HOUR, SET.hour)}<p class="note tight">For free running. The clock goes on from there, and missions set their own time.</p>${range('bob', 'Head bob', 0, 1, 0.05)}<p class="note tight">Lower head bob is easier on the stomach.</p>${range('motion', 'Camera motion', 0, 1, 0.05)}<p class="note tight">At zero it also turns off the tumble when you roll.</p>${range('sens', 'Look speed', 0.2, 3, 0.05)}${check('inv', 'Invert vertical look')}${range('fov', 'Field of view', 75, 115, 1)}${range('blur', 'Motion blur', 0, 1.5, 0.05)}${range('vol', 'Volume', 0, 1, 0.05)}${range('music', 'Music', 0, 1, 0.05)}<button class="lnk" data-a="keys">Change the keys</button><br>${pick('hook', 'Arm with the grappling hook', { L: 'Left', R: 'Right' }, SET.hook)}${check('chase', 'Drive with the camera behind the vehicle')}${check('fps', 'Show frame rate')}${this.G.gpu ? `<p class="note">Drawn by ${this.G.gpu}.${this.G.gpuTip ? ' ' + this.G.gpuTip : ''}</p>` : ''}${this.G.race.online ? '' : '<p class="note">For testing: look at the city from above and change how fast, how high and how hard everything is. Key F2.</p><button class="lnk studio" data-a="studio">Dev studio</button><br>'}${BACK}`;
  }

  // ---- in and out of the game
  pause() {
    const G = this.G; if (G.mode !== 'play' || G.paused || G.dev) return;
    G.paused = true; G.input.live = false; G.input.unlock(); G.hud.map = false; this.awake(false); this.pausedAt = performance.now(); this.view = 'main'; this.show('main');
  }
  // Esc steps back, and from the first page of a pause into the game. The browser gives the mouse back only on the next key or click (input.js, keyDown), until then it steers without
  pauseKey(k) {
    const G = this.G; if (G.mode === 'play' && !G.paused) { this.pause(); return; }
    if (!this.open || performance.now() - (this.pausedAt || -1e9) < 250) return;
    if (this.view === 'result') { if (!G.race.online) G.toMenu(); this.show('main'); } else if (this.view !== 'main') this.show('main'); else if (G.mode === 'play') this.play();
  }
  play() {
    const G = this.G; G.dev?.close(); this.hide(); G.audio.start(); G.paused = false; G.input.live = true; G.input.release();
    G.canvas.focus?.({ preventScroll: true }); G.input.capture(); if (G.input.touch || this.quiet) this.sound(); if (G.input.touch) { this.awake(true); this.sideways(); }
  }
  // ---- phones
  // the page went to the background. The sound comes back with the next touch, never by itself
  sleep() { const a = this.G.audio; this.pause(); a.mute(true); if (this.G.input.touch) { this.quiet = true; try { a.c?.suspend?.()?.catch?.(() => {}); } catch {} } }
  wake() { if (!this.quiet) this.G.audio.mute(false); }
  // browsers allow sound only from a touch that has ended, so each one checks
  sound() { const a = this.G.audio; if (document.hidden || (!this.quiet && a.on && (!a.c || a.c.state === 'running'))) return; this.quiet = false; a.start(); a.mute(false); }
  // keep the screen on while playing. Not every phone or page may do this, and that is fine
  awake(on) {
    if (!on) { try { this.lamp?.release?.()?.catch?.(() => {}); } catch {} this.lamp = null; return; }
    try { navigator.wakeLock?.request?.('screen')?.then((l) => { if (this.G.paused || this.G.mode !== 'play') l.release?.(); else this.lamp = l; }, () => {}); } catch {}
  }
  // said once on each phone, after the opening title has gone
  sideways() {
    const up = () => innerHeight > innerWidth; if (this.told || !up()) return; this.told = true; try { if (localStorage.getItem('paleline.turn')) return; } catch {}
    setTimeout(() => { const G = this.G; if (G.mode !== 'play' || G.paused || !up()) { this.told = false; return; } G.hud.toast('Turn the phone on its side for a wider view', 4); try { localStorage.setItem('paleline.turn', '1'); } catch {} }, 7000);
  }
  fullName() { return document.fullscreenElement ? 'Leave full screen' : 'Full screen'; }
  async full() {
    const d = document;
    try { if (d.fullscreenElement) await d.exitFullscreen(); else { await d.documentElement.requestFullscreen({ navigationUI: 'hide' }); navigator.keyboard?.lock?.(['KeyW', 'KeyN', 'KeyT', 'Escape']).catch(() => {}); if (this.G.input.touch) try { await screen.orientation.lock('landscape'); } catch {} } }
    catch { this.note(this.G.input.touch ? 'Full screen is blocked here. The game still works.' : 'Full screen is blocked in this frame. Press F11 instead.'); }
  }
  note(s, ms = 6000) { const n = $('note'); n.textContent = s; n.hidden = false; clearTimeout(this.nt); this.nt = setTimeout(() => { n.hidden = true; }, ms); }
  async runner(k) {
    const G = this.G; if (this.busy || G.sex === k) return; this.busy = true; this.note(`Calling ${cap(k)}`);
    try { await G.pickRunner(k); $('note').hidden = true; } catch (e) { console.error(e); this.note(`${cap(k)} could not be loaded. Check the connection and try again.`); }
    this.busy = false; if (this.open && this.view === 'main' && G.mode === 'menu') this.show('main', k);
  }

  // ---- input
  click(e) {
    const b = e.target.closest?.('[data-a]'); if (!b) return;
    // the second half of a double click must not press what has just appeared under the pointer
    if (e.detail > 1 && performance.now() - this.shownAt < 450) return;
    const a = b.dataset.a, G = this.G; G.audio.start(); G.audio.click(1.1);
    if (this.busy && (a === 'free' || a.startsWith('m:'))) return;
    if (a === 'free') { G.free(); this.play(); }
    else if (a === 'resume') this.play();
    else if (a === 'respawn') { G.respawn(); this.play(); }
    else if (a === 'restart' && G.race.on) { G.race.start(); this.play(); }
    else if (a.startsWith('d:')) { G.derby.start(a.slice(2)); this.play(); }
    else if (G.derby.again && !G.race.online && (a === 'again' || (a === 'restart' && G.derby.on))) { G.derby.start(G.derby.again); this.play(); }
    else if (a.startsWith('r:')) { G.derby.again = null; G.race.pick.c = +a.slice(2); G.race.start(); this.play(); }
    else if (a === 'again' || a === 'start') { G.race.start(); this.play(); }
    else if (a.startsWith('k:')) { this.kind = a.slice(2); this.show('main', a); }
    else if (a === 'host') { G.race.pick.m = this.kind === 'pvp' ? 'pvp' : 'city'; G.race.pick.q = -1; this.enter(); } else if (a === 'join') this.enter($('code').value);
    else if (a === 'exit') { G.paused = false; G.mode === 'play' ? G.toMenu() : G.race.leave(); this.show('main'); }
    else if (a === 'recall') G.race.recall();
    else if (a.startsWith('ff:')) { G.race.fire(a === 'ff:1'); this.show(this.view, a); } else if (a.startsWith('rq:')) { G.race.pick.q = +a.slice(3); this.show('room', a); }
    else if (a.startsWith('w:')) this.wear(a.slice(2)); else if (a.startsWith('bd:')) { G.pickBuild(+a.slice(3)); this.show('clothes', a); } else if (a.startsWith('rc:')) { G.race.pick.c = +a.slice(3); this.show('room', a); } else if (a.startsWith('rm:')) { G.race.pick.m = a.slice(3); this.show('room', a); }
    else if (a === 'restart') { if (G.missions.cur) G.mission(G.missions.cur.id); this.play(); }
    else if (a === 'quit') { G.paused = false; G.toMenu(); this.view = 'main'; this.show('main'); }
    else if (a === 'back') this.show('main');
    else if (a === 'studio') this.studio();
    else if (a === 'full') this.full();
    else if (a === 'isa' || a === 'ren') this.runner(a);
    else if (a.startsWith('b:')) { this.asks = a.slice(2); if (!this.asks) { SET.keys = {}; bind(); G.save(); } this.page('keys', a); }
    else if (a.startsWith('l:')) { this.list = a.slice(2); this.show('controls', a); }
    else if (a.startsWith('m:')) { G.mission(a.slice(2)); this.play(); }
    else { this.list = this.asks = ''; this.show(a); }
  }
  input(e) {
    const t = e.target, k = t.dataset.s, G = this.G; if (t.dataset.n) { SET.name = cleanName(t.value); G.save(); return; } if (!k) return;
    const v = t.type === 'checkbox' ? t.checked : t.type === 'range' ? +t.value : t.value, o = t.parentElement.querySelector('output');
    if (k === 'quality') { SET.by = v === 'auto' ? 'auto' : 'you'; const q = v === 'auto' ? G.auto?.() ?? G.best : v; if (q !== SET.quality || q !== G.pipe.qn) G.pick ? G.pick(q) : G.setQuality(q); SET.quality = q; G.save(); return; }
    SET[k] = v; if (o) o.textContent = SHOW[k](v);
    if (k === 'hook') G.hook.wear(); if (k === 'eyes') eyes(v);
    if (k === 'weather') this.weather(); if (k === 'hour') G.setHour?.();
    if (k === 'sens' || k === 'inv') G.input[k] = v;
    if (k === 'vol') { G.audio.vol = v; G.audio.mute(false); }
    if (k === 'music') G.audio.mus = v;
    if (k === 'fps') G.hud.showFps = v;
    if (k === 'auto' && !v) { G.pipe.scale = 1; G.pipe.size(G.pw, G.ph); G.pipe.reset = true; }
    G.save();
  }
  // the sky follows at once. Changing weather is left to weather.js, which reads the setting itself
  weather(now) { const w = this.G.wx, v = SET.weather; if (this.G.stage?.sky) { this.G.stage.sky.w = v === 'auto' ? 'clear' : v; return; } if (v !== 'auto') w?.set?.(v, now); else if (!now) w?.auto?.(); }
  key(e) {
    if (this.asks && this.view === 'keys') return this.rebind(e);
    if (e.target.type === 'text') { if (e.key === 'Enter' && e.target.id === 'code') this.enter(e.target.value); if (e.key !== 'Escape') e.stopPropagation(); return; }
    // holding Enter must not press one page after another
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); return; }
    if ((e.key !== 'ArrowDown' && e.key !== 'ArrowUp') || this.view === 'controls' || e.target.tagName === 'SELECT') return;
    e.preventDefault(); this.move(e.key === 'ArrowDown' ? 1 : -1);
  }
  move(n) {
    const L = [...this.el.querySelectorAll('button, select, input')], i = L.indexOf(document.activeElement); if (!L.length) return;
    L[i < 0 ? (n > 0 ? 0 : L.length - 1) : (i + n + L.length) % L.length].focus();
  }
  // left and right on a gamepad change the setting that has focus
  nudge(n) {
    const t = document.activeElement; if (!t?.dataset?.s) return this.move(n);
    if (t.type === 'range') t[n > 0 ? 'stepUp' : 'stepDown'](t.dataset.s === 'fov' ? 5 : 2);
    else if (t.tagName === 'SELECT') t.selectedIndex = Math.max(0, Math.min(t.options.length - 1, t.selectedIndex + n));
    else return;
    t.dispatchEvent(new Event('input', { bubbles: true }));
  }
  // menus from a gamepad. The game reads the pad itself while it is running
  tick() {
    if (!this.open || this.G.input.live) return; const g = this.G.input.padRead(); if (!g) return; const { a, hit } = g, y = Math.abs(a[1]) > 0.6 ? Math.sign(a[1]) : 0;
    if (this.G.input.device === 'pad') this.el.classList.add('pad');
    const list = this.view === 'controls'; if (list && (y || g.b[12] || g.b[13])) this.el.scrollTop += (y || (g.b[13] ? 1 : -1)) * 14;
    else if (hit(13) || (y > 0 && !this.py)) this.move(1); else if (hit(12) || (y < 0 && !this.py)) this.move(-1);
    this.py = y; if (hit(15)) this.nudge(1); if (hit(14)) this.nudge(-1);
    if (hit(0)) { const t = document.activeElement; if (this.el.contains(t)) t.click(); }
    else if (hit(1)) this.pauseKey('Escape'); else if (hit(9)) this.pauseKey('pad');
  }
}
const BACK = '<button class="lnk" data-a="back">Back</button>';
