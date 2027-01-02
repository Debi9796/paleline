// Jolt Physics (github.com/jrouwe/JoltPhysics, MIT, lib/jolt) carries everything that is loose: what falls off cars, broken furniture, rubble, knocked over street things.
// It also carries the car you drive on its springs and tyres (chassis.js). The moves of the player keep their own code. To Jolt you, the people and the cars are bodies that nothing stops and that push what lies in their way.
// The city is far too large to hand over, so the ground and walls around every piece that moves come over in cubes, and go again
import * as T from './lib/three.module.min.js';
const C = 8, PAD = 1.2, LIFE = 4, STILL = 0, LOOSE = 1, MOVER = 2, NOT = new Set(['car', 'lift', 'rail', 'glass', 'partition']), _v = new T.Vector3(), _q = new T.Quaternion();
const FLOOR = 5; export const TYRE = 3, SHELL = 4; // what feels for the road under a tyre, and the body of the car you drive: what stops that one is worked out in drive.js, with the damage it does
export class Jolt {
  constructor(G) { this.G = G; this.ok = false; this.all = new Set(); this.cubes = new Map(); this.movers = new Map(); this.t = 0; this.stats = { bodies: 0, ms: 0 }; }
  async load() {
    const J = (this.J = await (await import('./lib/jolt/jolt.js')).default({ locateFile: () => new URL('./lib/jolt/jolt.wasm', import.meta.url).href })), s = new J.JoltSettings(), pairs = new J.ObjectLayerPairFilterTable(6), broad = new J.BroadPhaseLayerInterfaceTable(6, 2), fixed = new J.BroadPhaseLayer(0), moving = new J.BroadPhaseLayer(1);
    pairs.EnableCollision(STILL, LOOSE); pairs.EnableCollision(LOOSE, LOOSE); pairs.EnableCollision(LOOSE, MOVER); broad.MapObjectToBroadPhaseLayer(STILL, fixed); broad.MapObjectToBroadPhaseLayer(LOOSE, moving); broad.MapObjectToBroadPhaseLayer(MOVER, moving); pairs.EnableCollision(FLOOR, TYRE); broad.MapObjectToBroadPhaseLayer(FLOOR, fixed); broad.MapObjectToBroadPhaseLayer(TYRE, moving); broad.MapObjectToBroadPhaseLayer(SHELL, moving);
    s.mObjectLayerPairFilter = pairs; s.mBroadPhaseLayerInterface = broad; s.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(broad, 2, pairs, 6); s.mMaxBodies = 2048; s.mMaxBodyPairs = 8192; s.mMaxContactConstraints = 4096; this.jolt = new J.JoltInterface(s); J.destroy(s);
    this.sys = this.jolt.GetPhysicsSystem(); this.bi = this.sys.GetBodyInterface(); const g = new J.Vec3(0, -9.8, 0); this.sys.SetGravity(g); J.destroy(g); this.v = new J.Vec3(0, 0, 0); this.w = new J.Vec3(0, 0, 0); this.r = new J.RVec3(0, 0, 0); this.q = new J.Quat(0, 0, 0, 1); this.ok = true;
  }
  make(shape, p, q, kind, layer) { const J = this.J; this.r.Set(p.x, p.y, p.z); this.q.Set(q.x, q.y, q.z, q.w); return new J.BodyCreationSettings(shape, this.r, this.q, kind, layer); }
  // a loose box. h: half its size (x, y, z), m: kilograms, round: a wheel, which rolls about x
  add(p, q, h, v, w, m, round = false) {
    if (!this.ok) return null; const J = this.J, a = Math.max(0.015, h.x), b = Math.max(0.015, h.y), c = Math.max(0.015, h.z); let shape;
    if (round) { const z = new J.Vec3(0, 0, 0); this.q.Set(0, 0, Math.SQRT1_2, Math.SQRT1_2); shape = new J.RotatedTranslatedShapeSettings(z, this.q, new J.CylinderShapeSettings(a, Math.min(b, c), Math.min(0.02, a * 0.5))).Create().Get(); J.destroy(z); } else { this.v.Set(a, b, c); shape = new J.BoxShape(this.v, Math.min(0.02, a * 0.5, b * 0.5, c * 0.5)); }
    const s = this.make(shape, p, q, J.EMotionType_Dynamic, LOOSE); s.mOverrideMassProperties = J.EOverrideMassProperties_CalculateInertia; s.mMassPropertiesOverride.mMass = Math.max(0.3, m); s.mFriction = round ? 0.75 : 0.62; s.mRestitution = 0.18; s.mLinearDamping = 0.12; s.mAngularDamping = round ? 0.25 : 0.4; s.mMaxLinearVelocity = 45; if (Math.min(a, b, c) < 0.1) s.mMotionQuality = J.EMotionQuality_LinearCast;
    const body = this.bi.CreateBody(s); J.destroy(s); this.bi.AddBody(body.GetID(), J.EActivation_Activate); const o = { body, id: body.GetID(), p: new T.Vector3().copy(p), q: new T.Quaternion().copy(q), v: new T.Vector3(), on: true, jolt: 0 }; this.all.add(o); this.set(o, v, w); this.ground(o); return o;
  }
  set(o, v, w) { this.v.Set(v.x, v.y, v.z); this.bi.SetLinearVelocity(o.id, this.v); o.v.copy(v); if (w) { this.v.Set(w.x, w.y, w.z); this.bi.SetAngularVelocity(o.id, this.v); } this.bi.ActivateBody(o.id); o.on = true; }
  drop(o) { if (!o || !this.all.delete(o)) return; this.bi.RemoveBody(o.id); this.bi.DestroyBody(o.id); }
  rest(o) { this.bi.DeactivateBody(o.id); o.on = false; }
  // an explosion at p
  blow(p, r, k = 11) { if (!this.ok) return; this.stale(p.x, p.z, r + C); for (const o of this.all) { const d = _v.copy(o.p).sub(p), l = d.length(); if (l < r * 1.7) { const f = k * (1 - l / (r * 1.7)); d.multiplyScalar(f / (l || 1)).add(o.v); d.y += f * 0.5; this.set(o, d, { x: (Math.random() - 0.5) * f, y: (Math.random() - 0.5) * f, z: (Math.random() - 0.5) * f }); } } }
  // what was a wall there is none now: take the ground anew, and let everything near find out
  stale(x = 0, z = 0, r = 1e9) { if (!this.ok) return; for (const [k, c] of this.cubes) if (Math.abs(c.x - x) < r + C && Math.abs(c.z - z) < r + C) this.lift(k, c); for (const o of this.all) if (Math.abs(o.p.x - x) < r + 2 && Math.abs(o.p.z - z) < r + 2) { this.ground(o); this.bi.ActivateBody(o.id); o.on = true; } }
  lift(k, c) { if (c.body) { this.bi.RemoveBody(c.body.GetID()); this.bi.DestroyBody(c.body.GetID()); } this.cubes.delete(k); }
  ground(o) {
    const i = Math.floor(o.p.x / C), j = Math.floor(o.p.y / C), k = Math.floor(o.p.z / C); this.cube(i, j, k); const f = o.p.y + o.v.y * 0.06; if (Math.floor(f / C) !== j) this.cube(i, Math.floor(f / C), k); const x = o.p.x + o.v.x * 0.06, z = o.p.z + o.v.z * 0.06; if (Math.floor(x / C) !== i || Math.floor(z / C) !== k) this.cube(Math.floor(x / C), j, Math.floor(z / C));
  }
  // floor: for tyres, only what is wide enough to drive on. Poles, bins and rails would throw a wheel up from inside
  cube(i, j, k, floor) {
    const key = `${i},${j},${k}${floor ? 'f' : ''}`, old = this.cubes.get(key); if (old) { old.used = this.t; return; } const J = this.J, x0 = i * C - PAD, y0 = j * C - PAD, z0 = k * C - PAD, e = C + PAD * 2, L = this.G.phys.gather(x0, y0, z0, x0 + e, y0 + e, z0 + e, (this.L ||= new this.G.phys.L.constructor())), c = { x: (i + 0.5) * C, z: (k + 0.5) * C, used: this.t, body: null }; this.cubes.set(key, c);
    const S = new J.StaticCompoundShapeSettings(), none = new J.Quat(0, 0, 0, 1); let n = 0; for (let q = 0; q < L.n; q++) { const b = L.a[q]; if (NOT.has(b.k) || (floor && b.k !== 'road' && b.k !== 'walk' && Math.min(b.x1 - b.x0, b.z1 - b.z0) < 3)) continue; /* only what lies in the cube, for a box as wide as the city is not exact any more */ const a0 = Math.max(b.x0, x0 - 1), a1 = Math.min(b.x1, x0 + e + 1), b0 = Math.max(b.y0, y0 - 1), b1 = Math.min(b.y1, y0 + e + 1), c0 = Math.max(b.z0, z0 - 1), c1 = Math.min(b.z1, z0 + e + 1), w = (a1 - a0) / 2, h = (b1 - b0) / 2, d = (c1 - c0) / 2; if (Math.min(w, h, d) < 0.004) continue; this.v.Set(w, h, d); this.w.Set((a0 + a1) / 2 - c.x, (b0 + b1) / 2, (c0 + c1) / 2 - c.z); const B = new J.BoxShapeSettings(this.v, 0); S.AddShape(this.w, none, B, 0); n++; }
    if (n) { const r = S.Create(); if (r.IsValid()) { const s = this.make(r.Get(), { x: c.x, y: 0, z: c.z }, { x: 0, y: 0, z: 0, w: 1 }, J.EMotionType_Static, floor ? FLOOR : STILL); s.mFriction = 0.8; c.body = this.bi.CreateBody(s); J.destroy(s); this.bi.AddBody(c.body.GetID(), J.EActivation_DontActivate); } } J.destroy(S); J.destroy(none);
  }
  // whoever walks or drives here this moment. y: the middle
  mover(key, x, y, z, a, hx, hy, hz, man, dt) {
    const J = this.J; let m = this.movers.get(key); if (m && (Math.hypot(m.x - x, m.y - y, m.z - z) > 6 || Math.abs(m.hy - hy) > 0.05)) { this.bi.RemoveBody(m.id); this.bi.DestroyBody(m.id); this.movers.delete(key); m = null; } _q.set(0, Math.sin(a / 2), 0, Math.cos(a / 2));
    if (!m) { this.v.Set(hx, hy, hz); const s = this.make(man ? new J.CapsuleShape(Math.max(0.05, hy - hx), hx) : new J.BoxShape(this.v, 0.05), { x, y, z }, _q, J.EMotionType_Kinematic, MOVER); s.mFriction = 0.3; const b = this.bi.CreateBody(s); J.destroy(s); this.bi.AddBody(b.GetID(), J.EActivation_Activate); m = { id: b.GetID(), hy }; this.movers.set(key, m); } else { this.r.Set(x, y, z); this.q.Set(_q.x, _q.y, _q.z, _q.w); this.bi.MoveKinematic(m.id, this.r, this.q, dt); } m.x = x; m.y = y; m.z = z; m.t = this.t;
  }
  // n, each: the car you drive asks for its share of the time in n small steps and looks after each of them; the frame then has had its turn
  update(dt, n = 0, each) {
    if (!n && this.had) { this.had = false; return; } if (n) this.had = true; if (!this.ok || (!this.all.size && !n)) { if (this.movers.size || this.cubes.size) this.clear(); return; } const t0 = performance.now(), G = this.G, P = G.player, D = G.drive?.car; this.t += dt;
    if (!P.dead && P.state !== 'drive') this.mover('me', P.p.x, P.p.y + P.h / 2 + 0.03, P.p.z, 0, 0.34, P.h / 2, 0.34, true, dt); const near = (x, y, z, r) => { for (const o of this.all) if (Math.abs(o.p.x - x) < r && Math.abs(o.p.z - z) < r && Math.abs(o.p.y - y) < 4) return true; return false; };
    /* what just broke off a car is still inside it */ const fresh = (c) => c.wk?.loose.some((b) => b.t < 0.5);
    for (const c of G.traffic?.cars || []) if (!c.dead && Math.abs(c.x - P.p.x) < 60 && Math.abs(c.z - P.p.z) < 60 && !fresh(c) && near(c.x, c.y || 0, c.z, c.hl + 3)) this.car(c, dt); if (D && !D.dead && !fresh(D) && !G.traffic.cars.includes(D)) this.car(D, dt);
    for (const q of G.peds?.list || []) { const p = q.h?.pos; if (p && !q.far && Math.abs(p.x - P.p.x) < 20 && Math.abs(p.z - P.p.z) < 20 && near(p.x, p.y, p.z, 1.2)) this.mover(q, p.x, p.y + 0.86, p.z, 0, 0.28, 0.84, 0.28, true, dt); }
    for (const [k, m] of this.movers) if (m.t !== this.t) { this.bi.RemoveBody(m.id); this.bi.DestroyBody(m.id); this.movers.delete(k); } for (const o of this.all) if (o.on) this.ground(o);
    if (n) for (let i = 0; i < n; i++) { this.jolt.Step(dt / n, 1); each(dt / n); } else this.jolt.Step(dt, dt > 0.02 ? 2 : 1); n = 0;
    for (const o of this.all) { const on = this.bi.IsActive(o.id); o.jolt = 0; if (!on && !o.on) continue; n++; o.on = on; const p = o.body.GetPosition(), x = p.GetX(), y = p.GetY(), z = p.GetZ(), q = o.body.GetRotation(); o.p.set(x, y, z); o.q.set(q.GetX(), q.GetY(), q.GetZ(), q.GetW()); const v = o.body.GetLinearVelocity(), a = v.GetX(), b = v.GetY(), c = v.GetZ(); /* how hard it was hit in this step */ o.jolt = Math.hypot(a - o.v.x, b - o.v.y + 9.8 * dt, c - o.v.z); o.v.set(a, b, c); }
    for (const [k, c] of this.cubes) if (this.t - c.used > LIFE) this.lift(k, c); this.stats.bodies = n; this.stats.ms = this.stats.ms * 0.95 + (performance.now() - t0) * 0.05;
  }
  car(c, dt) { this.mover(c, c.x, (c.y || 0) + c.t.h * 0.5 + 0.06, c.z, c.a, c.t.w / 2, c.t.h * 0.46, c.hl, false, dt); }
  clear() { for (const m of this.movers.values()) { this.bi.RemoveBody(m.id); this.bi.DestroyBody(m.id); } this.movers.clear(); for (const [k, c] of this.cubes) this.lift(k, c); }
}
