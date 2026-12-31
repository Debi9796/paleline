// The numbers of the game that the Dev studio (dev.js) can change while it runs. A module hands over one of its own objects and says which of its numbers may change, by what name and within what range.
// Everybody else goes on reading the number from that object, so in the hot parts it costs no more than it did
const KEY = 'paleline.tune', BY = new Map(); export const LIST = [];
// the Dev studio is only for whoever runs the game from their own computer (play.cmd). The public page comes without it and never uses changed numbers
export const OWN = /^(localhost|127\.0\.0\.1)$/.test(globalThis.location?.hostname);
let mine = {}, held = false; if (OWN) try { mine = JSON.parse(localStorage.getItem(KEY)) || {}; } catch {}
const fits = (e, v) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(e.max, Math.max(e.min, v)) : undefined);
const put = (e) => { e.o[e.k] = held ? e.def : value(e); };
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(mine)); } catch {} };
export const value = (e) => (Object.hasOwn(mine, e.id) ? mine[e.id] : e.def);
// id: the short name the values are saved under. rows: [name in o, label, least, most, step, unit]. What stands in o now is the default
export function tune(group, id, o, rows) { for (const [k, label, min, max, step, unit = ''] of rows) { const e = { id: `${id}.${k}`, group, label, o, k, def: o[k], min, max, step, unit }, v = fits(e, Object.hasOwn(mine, e.id) ? mine[e.id] : null); if (v === undefined) delete mine[e.id]; else mine[e.id] = v; LIST.push(e); BY.set(e.id, e); put(e); } }
const write = (id, v) => { const e = BY.get(id); if (!e || (v = fits(e, v)) === undefined) return false; if (v === e.def) delete mine[id]; else mine[id] = v; put(e); return true; };
export const set = (id, v) => { const ok = write(id, v); if (ok) keep(); return ok; };
export const reset = (list = LIST) => { for (const e of list) write(e.id, e.def); keep(); };
// everybody in a room plays by the same rules, so there the defaults count. Your own values come back afterwards
export const hold = (on) => { if (on !== held) { held = on; LIST.forEach(put); } };
// the changed values as text, and back. The text may come from anybody: only names we know, only numbers, only within their range
export const text = () => JSON.stringify(Object.fromEntries(LIST.filter((e) => value(e) !== e.def).map((e) => [e.id, value(e)])), null, 1);
export function take(s) { let o; try { o = JSON.parse(s); } catch { return null; } if (!o || typeof o !== 'object' || Array.isArray(o)) return null; const all = Object.entries(o), good = all.filter(([k, v]) => BY.has(k) && fits(BY.get(k), v) !== undefined); if (all.length && !good.length) return null; reset(); for (const [k, v] of good) write(k, v); keep(); return { used: good.length, left: all.length - good.length }; }
