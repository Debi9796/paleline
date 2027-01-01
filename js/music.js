// The music: a hard techno track for every race, twelve songs in as many moods for the rest of the time. All of it is composed in tools/music/tracks.js. Both lists are shuffled, and no track plays twice in a row
export const LISTS = { race: ['razor', 'volt', 'shift', 'courier'], city: ['dusk', 'neon', 'drift', 'lowrider', 'monsoon', 'metro', 'rooftop', 'arcade', 'alley', 'harbour', 'sprint', 'lantern'] }, TAIL = { race: 2, city: 5 }; // seconds a track rings on for, while the next one already begins
const LEVEL = { volt: 0.8, harbour: 0.6 }; // these are louder than the others
const get = (c, n) => fetch(new URL(`../assets/snd/${n}.txt`, import.meta.url)).then((r) => { if (!r.ok) throw new Error('Status ' + r.status); return r.text(); }).then((t) => c.decodeAudioData(Uint8Array.from(atob(t.trim()), (q) => q.charCodeAt(0)).buffer));

export class Score {
  constructor(c, dest) { this.c = c; this.bag = { race: [], city: [] }; this.last = {}; this.turn = 0; this.wait = 0; this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 18000; this.lp.Q.value = 0.1; this.lp.connect(dest); }
  // the next track of a list: each one once, in any order, then again in another
  draw(kind) { const b = this.bag[kind]; if (!b.length) { b.push(...LISTS[kind]); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } if (b.at(-1) === this.last[kind]) b.unshift(b.pop()); } return (this.last[kind] = b.pop()); }
  async load(kind) { const my = ++this.turn, name = this.draw(kind); this.next = null; this.loading = true; try { const buf = await get(this.c, `${kind}-${name}`); if (my === this.turn) this.next = { buf, name }; } catch (e) { console.warn('no music', e); if (my === this.turn) this.wait = 20; } if (my === this.turn) this.loading = false; }
  play() { const { buf, name } = this.next, c = this.c, s = c.createBufferSource(), g = c.createGain(), at = c.currentTime + 0.03; g.gain.value = LEVEL[name] || 1; s.buffer = buf; s.connect(g); g.connect(this.lp); s.start(at); s.onended = () => g.disconnect(); this.next = null; this.cur = { s, g, name, end: at + buf.duration }; }
  stop(sec) { const { s, g } = this.cur, now = this.c.currentTime; g.gain.setTargetAtTime(0, now, sec / 3); s.stop(now + sec * 1.5); this.cur = null; }
  // kind: which list. go: false while a race counts down, so that the track begins with the race
  update(dt, kind, go, paused) {
    if (paused !== this.shut) { this.shut = paused; this.lp.frequency.setTargetAtTime(paused ? 480 : 18000, this.c.currentTime, 0.15); }
    if (kind !== this.kind) { this.kind = kind; if (this.cur) this.stop(kind === 'race' ? 1.5 : 3); this.wait = 0; this.load(kind); }
    const now = this.c.currentTime; if (this.cur && now > this.cur.end - TAIL[kind]) this.cur = null; if (!this.cur && this.next && go) this.play();
    if ((this.wait -= dt) <= 0 && !this.loading && !this.next && (!this.cur || now > this.cur.end - 20)) this.load(kind); }
}
