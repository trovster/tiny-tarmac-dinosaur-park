import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { Raycaster, Vector3 } from 'three'
import { modules } from './harness.mjs'

const { server, result: [{ Vehicle, apart }, A, S, T, { Traffic }, { Bot }, { stickDrive }, Storage, { unlocked }, { Truck }, F, R] } =
  await modules(['game/Vehicle', 'world/Park', 'game/Shift', 'game/Tow', 'game/Traffic', 'game/Bot', 'game/Input', 'game/Storage', 'ui/UI', 'models', 'game/Herd', 'game/Rex'])
after(() => server.close())
const DT = 1 / 120, idle = { steer: 0, throttle: 0, brake: 0, handbrake: 0 }
const open = { surfaceAt: () => ({ grip: 1, drag: 1 }), heightAt: () => 0, postsNear: () => [], wallsNear: () => [] }
function truck(boxes = 0, speed = 0) {
  const v = new Vehicle(); v.setBoxes(boxes); v.reset(0, 0, 0); drive(v, 1)
  while (v.speed < speed) v.step(DT, { ...idle, throttle: 1 }, open)
  return v
}
function drive(v, seconds, input = idle, world = open, each) {
  for (let t = 0; t < seconds; t += DT) { v.step(DT, { ...idle, ...(typeof input === 'function' ? input(t) : input) }, world); each?.(v) }
}
/** A swerve: hard one way, then hard the other. */
const flick = t => ({ steer: t < 0.7 ? 1 : t < 1.4 ? -1 : 0, throttle: 1 })
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), name = p => `${p.x.toFixed(0)},${p.z.toFixed(0)}`
const BAYS = [A.HATCHERY.bay, A.GREENHOUSE.bay, A.GARAGE.bay, ...A.STATIONS.map(s => s.bay), ...A.HOMES.map((_, i) => new T.Jeep(i).ring)]
/** A shift of these jobs and nothing else: no traffic and no herds. */
const shift = (jobs, more = {}) => new S.Shift({ id: 'opening', name: '', jobs, traffic: 0, herds: 0, seed: 11, par: 99, ...more })
const place = (s, p, yaw = 0) => { s.vehicle.reset(p.x, p.z, yaw); s.step(DT, idle) }
const wait = (s, seconds, input = idle, each) => { for (let t = 0; t < seconds; t += DT) { s.step(DT, { ...idle, ...input }); each?.(s) } }
const kinds = s => s.events.splice(0).map(e => e.type)
/** On the lane south of the pond, with a tour car in tow. */
const towing = (more = {}) => { const s = shift(['tour'], more), p = s.jeep; place(s, p.ring, p.yaw); wait(s, 0.6); s.vehicle.reset(120, 60, Math.PI / 2); p.line(s.vehicle); s.events = []; return s }

test('park: a full map with a hedge all round, every tile in reach and no dead ends', () => {
  assert(A.MAP.every(r => r.length === A.COLS))
  for (const [c, r] of A.tiles) for (let d = 0; d < 4; d++) if (A.at(c + A.DIRS[d][0], r + A.DIRS[d][1]) === 'x') assert(A.border(c, r, d), `the park is open at ${c},${r}`)
  const start = A.tileAt(A.START.x, A.START.z), seen = new Set([start.join()]), queue = [start]
  while (queue.length) { const t = queue.pop(); for (const d of A.exits(t)) { const n = [t[0] + A.DIRS[d][0], t[1] + A.DIRS[d][1]]; if (!seen.has(n.join())) { seen.add(n.join()); queue.push(n) } } }
  for (const t of A.roomy) assert(seen.has(t.join()), `can't get to ${t}`)
  for (const t of A.tiles.filter(t => A.at(...t) === '.')) { assert(seen.has(t.join()), `can't get to ${t}`); assert(A.exits(t).length > 1, `dead end at ${t}`) }
})
test('park: every bay has room for the truck, and there is a way between any two of them', () => {
  for (const a of BAYS) {
    assert(A.room(a, a) > 3.2, `too tight at ${name(a)}`)
    for (const b of BAYS) for (const d of A.exits(A.tileAt(a.x, a.z))) assert(A.route(A.tileAt(a.x, a.z), A.tileAt(b.x, b.z), d), `${name(a)} to ${name(b)}`)
  }
})
test('park: a gap in the hedge wherever the map says there is a gate, and six shut ones that break', () => {
  for (const g of A.GATES) assert(!A.border(...g), `shut at ${g}`)
  const park = new A.Park(), { length } = park.walls; assert.equal(park.gates.length, 6)
  park.smash(park.gates[0], 1, 0); assert.equal(park.walls.length, length - 1)
})
test('park: lampposts, signs, photo boards and crates stand clear of walls, bays, gateways and each other', () => {
  const { things } = new A.Park()
  for (const kind of ['lamp', 'sign', 'cutout', 'crate']) assert(things.filter(t => t.kind === kind).length > 8, kind)
  for (const [i, t] of things.entries()) {
    assert(A.room(t, t) > -0.1, `a ${t.kind} in a wall at ${name(t)}`)
    for (const b of BAYS.slice(0, 3 + A.STATIONS.length)) assert(far(t, b) > A.BAY - 0.4, `a ${t.kind} in the bay at ${name(b)}`)
    for (const g of A.GATES.map(A.sideAt)) assert(far(t, g) > 3, `a ${t.kind} in the gateway at ${name(g)}`)
    for (const o of things.slice(i + 1)) assert(far(t, o) > 0.9, `two things at ${name(t)}`)
  }
})
test('nests: five eggs for every shift, spread out, always in the same reachable places, and never in the mud', () => {
  for (let seed = 1; seed < 60; seed++) {
    const list = S.nestList(seed); assert.equal(list.length, 5); assert.deepEqual(S.nestList(seed), list)
    list.forEach((p, i) => { assert(A.room(p, p) > 3.4, name(p)); assert(!A.muddy(p.x, p.z)); if (i) assert(far(p, list[i - 1]) >= 40) })
  }
})
test('stations: five hungry ones for every round, each only once, and always the same five', () => {
  for (let seed = 1; seed < 60; seed++) { const list = S.roundList(seed); assert.equal(new Set(list).size, 5); assert.deepEqual(S.roundList(seed), list) }
})
test('surfaces: the plain is slower than the road, mud is slower than anything, and snow takes grip from all of them', () => {
  const dry = new A.Park(), snow = new A.Park(true), [x, z] = A.MUD[0], mud = { x, z }, hard = A.START, plain = { x: 140, z: 30 }, drag = p => dry.surfaceAt(p.x, p.z).drag
  assert(drag(plain) > drag(hard) * 2); assert(drag(mud) > drag(plain) * 3)
  for (const p of [mud, hard, plain]) assert(snow.surfaceAt(p.x, p.z).grip < dry.surfaceAt(p.x, p.z).grip * 0.8)
})
test('mud: a patch takes a good part of your speed, and never stops you dead', () => {
  const [x, z, r] = A.MUD.find(([x, z]) => x === 140 && z === 10), park = new A.Park(); park.things.length = 0
  const run = world => { const v = new Vehicle(); v.reset(x - r - 6, z, Math.PI / 2); v.velocity.x = 11; let t = 0, slowest = 99; while (v.position.x < x + r + 2 && t < 20) { v.step(DT, { ...idle, throttle: 1 }, world); slowest = Math.min(slowest, v.speed); t += DT } return { t, slowest } }
  const wet = run(park), dry = run(open)
  assert(wet.slowest < dry.slowest * 0.7, `${wet.slowest} / ${dry.slowest}`); assert(wet.slowest > 1.5, String(wet.slowest)); assert(wet.t > dry.t * 1.2)
})

test('truck: settles level and still', () => {
  for (const n of [0, 5]) { const v = truck(n); drive(v, 3); assert(v.up.y > 0.999); assert(v.speed < 0.02); assert.equal(v.grounded, 4) }
})
test('truck: steering right turns to the driver\'s right', () => {
  const v = truck(0, 5); drive(v, 1, { steer: 1 }) // heading south, so right is west
  assert(v.position.x < -0.5, String(v.position.x))
})
test('truck: bumps into round things with its nose, not only with its tail', () => {
  const v = truck(), wall = { x0: 0, z0: 14, x1: 0, z1: 14, r: 3 }; let hit = 0
  for (let t = 0; t < 4; t += DT) { v.step(DT, { ...idle, throttle: 1 }, { ...open, wallsNear: () => [wall] }); hit = Math.max(hit, v.events.wall) }
  assert(hit > 2); assert(v.position.z < 14 - 3 - 3.4, `the nose is ${(v.position.z + 3.75 - 11).toFixed(1)} m inside it`)
})
test('truck: a full load leans further, and neither ever topples', () => {
  const peak = n => { const v = truck(n, 10); let most = 0; drive(v, 4, flick, open, v => { most = Math.max(most, Math.abs(v.lean)); assert(v.up.y > 0.9) }); return most }
  const empty = peak(0), full = peak(5)
  assert(empty > 0.1 && full > empty * 1.2, `${empty} / ${full}`)
})
test('wheels: nothing shows through the bed, however hard the truck rocks', () => {
  const model = new Truck(), ray = new Raycaster(), down = new Vector3(), at = new Vector3()
  /** Looks straight down on an empty bed: the first thing to be seen has to be the planks. */
  const check = (v, what) => {
    model.update(v, 1, DT, [], 0); model.root.updateMatrixWorld(true)
    const bed = model.root.children[1]
    for (let x = -1.3; x <= 1.31; x += 0.2) for (const z of [-3.4, -2.7, -2.45, -2.2, -1.95, -1.7, -0.6, 0.6, 1.3]) {
      bed.localToWorld(at.set(x, 2.5, z)); down.set(0, -1, 0).transformDirection(bed.matrixWorld)
      ray.set(at, down)
      const [hit] = ray.intersectObject(model.root).filter(h => h.object.visible)
      assert(hit.object.parent === bed && Math.abs(bed.worldToLocal(hit.point).y - 1.12) < 0.02, `${what}: something shows through the bed at ${x.toFixed(2)}, ${z}`)
    }
  }
  for (const n of [0, 5]) {
    const v = truck(n, 12); let k = 0
    check(v, 'level')
    drive(v, 4, flick, open, v => { if (k++ % 6 === 0) check(v, `${n} boxes, lean ${v.lean.toFixed(2)}`) })
  }
})

test('eggs: only the one the arrow points at counts, and the fifth sends you to the hatchery', () => {
  const s = shift(['eggs']), ids = []
  for (let i = 0; i < 5; i++) { assert.equal(s.target.kind, 'item'); ids.push(s.next.id); place(s, s.target); assert.equal(s.onboard, i + 1) }
  assert.equal(new Set(ids).size, 5); assert.equal(s.next, undefined); assert.equal(s.target.kind, 'hatchery')
  assert(kinds(s).includes('full'))
  place(s, A.HATCHERY.bay); wait(s, 4)
  assert.equal(s.onboard, 0); assert(s.done); assert.equal(s.events.filter(e => e.type === 'drop').length, 5)
})
test('eggs: the hatchery waits for all five, and for the truck to stop', () => {
  const s = shift(['eggs'])
  for (let i = 0; i < 4; i++) place(s, s.target)
  const { next } = s; place(s, A.HATCHERY.bay); wait(s, 2); assert.equal(s.onboard, 4)
  place(s, next); s.vehicle.reset(A.HATCHERY.bay.x - 3, A.HATCHERY.bay.z, Math.PI / 2); s.vehicle.velocity.x = 6; wait(s, 0.3, { throttle: 1 }); assert(!s.busy)
})
/** A block of flats, just in front of a truck doing 11 m/s. */
const smack = s => { const v = s.vehicle; s.park.things.length = 0; v.reset(120, 60, Math.PI / 2); v.velocity.x = 11; s.park.walls.push({ x0: 128, z0: 50, x1: 128, z1: 70, r: 1 }); wait(s, 0.8, { throttle: 1 }); s.park.walls.pop() }
test('eggs: a hard hit loses the top one on to a clear spot, and the arrow points to it', () => {
  const s = shift(['eggs']); for (let i = 0; i < 5; i++) place(s, s.target)
  const top = s.stack.at(-1); smack(s)
  assert.equal(s.lost, 1); assert.equal(s.onboard, 4); assert.equal(s.dropped[0].item, top)
  const [d] = s.dropped; assert.deepEqual([s.target.kind, s.target.x, s.target.z], ['item', d.x, d.z]); assert(A.room(d, d) > 3.4)
  wait(s, 1.2); place(s, d); assert.equal(s.stack.at(-1), top); assert.equal(s.target.kind, 'hatchery')
})
test('lettuce: five from the greenhouse, one for each hungry station, and none for anybody else', () => {
  const s = shift(['lettuce']), round = [...s.round]; assert.equal(s.target.kind, 'greenhouse')
  const other = A.STATIONS.find(t => !round.includes(t))
  place(s, A.GREENHOUSE.bay); wait(s, 3); assert.equal(s.onboard, 5); assert(kinds(s).includes('full'))
  if (other) { place(s, other.bay); wait(s, 1.5); assert.equal(s.onboard, 5, 'somebody was not hungry') }
  round.forEach((t, i) => { assert.equal(s.target.kind, 'station'); assert(far(s.target, t.bay) < 0.01); place(s, t.bay); wait(s, 1.5); assert.equal(s.onboard, 4 - i) })
  assert(s.done); assert.deepEqual(s.events.filter(e => e.type === 'feed').map(e => e.station), round)
})
test('lettuce: one that falls off has to be fetched before anybody else is fed', () => {
  const s = shift(['lettuce']); place(s, A.GREENHOUSE.bay); wait(s, 3); smack(s)
  assert.equal(s.onboard, 4); assert.equal(s.target.kind, 'item'); place(s, s.round[0].bay); wait(s, 1.5); assert.equal(s.round.length, 5)
  place(s, s.dropped[0]); assert.equal(s.onboard, 5); assert.equal(s.target.kind, 'station')
})
test('tour car: the truck has to have its back to it', () => {
  const s = shift(['tour']), p = s.jeep
  place(s, p.ring, p.yaw + Math.PI); wait(s, 1); assert.equal(p.state, 'parked'); assert.equal(kinds(s).filter(k => k === 'nose').length, 1, 'and it is told so once')
  place(s, p.ring, p.yaw); wait(s, 1); assert(s.towing); assert(kinds(s).includes('hitch')); assert.equal(s.target.kind, 'garage')
})
test('tour car: follows like a trailer, on a bar that never stretches, and never folds past the truck', () => {
  const s = towing(), v = s.vehicle, p = s.jeep; s.park.wallsNear = () => []; s.park.things.length = 0
  for (let t = 0; t < 14; t += DT) {
    s.step(DT, { ...idle, throttle: v.speed < 6 ? 1 : 0, steer: Math.sin(t * 0.9) })
    const h = T.hitchOf(v); assert(Math.abs(far(h, p) - T.BAR) < 0.05, far(h, p)); assert(Math.abs(T.angle(p.yaw - v.yaw)) < 1.5)
  }
  assert(s.towing)
})
test('tour car: hitting something hard breaks the bar and costs £500, and it can be hitched up again', () => {
  const s = towing(), p = s.jeep, v = s.vehicle; s.park.things.length = 0
  v.reset(120, 60, Math.PI / 2); p.line(v); v.velocity.x = 10; wait(s, 0.3, { throttle: 1 })
  s.park.walls.push({ x0: v.position.x - 4.8, z0: 60, x1: v.position.x - 4.8, z1: 60, r: 0.4 }) // a post, between the truck and the car
  wait(s, 0.5, { throttle: 1 })
  assert(!s.towing, 'the bar holds'); assert.equal(s.lost, 1); assert.equal(s.owed, 500)
  wait(s, 1.5); assert.equal(p.state, 'parked'); assert.equal(s.target.kind, 'jeep')
  place(s, p.ring, p.yaw); wait(s, 0.6); assert(s.towing)
})
test('tour car: let go outside the garage, it drives itself in, whichever way it was facing', () => {
  for (const yaw of [0, 1, 2, 3].map(k => k * Math.PI / 2)) {
    const s = shift(['tour', 'eggs']), p = s.jeep
    place(s, p.ring, p.yaw); wait(s, 0.6); s.vehicle.reset(A.GARAGE.bay.x, A.GARAGE.bay.z, yaw); p.line(s.vehicle); wait(s, 0.6)
    assert.equal(p.state, 'leaving'); assert.equal(s.kind, 'eggs'); wait(s, 16); assert.equal(p.state, 'home', `facing ${yaw.toFixed(1)}`); assert(p.z < 73)
  }
})
test('tour car: throwing the truck about never puts it or the truck off the park', () => {
  for (const seed of [1, 2, 3, 4]) {
    const s = towing({ seed }), v = s.vehicle, p = s.jeep; let k = seed * 7.3
    for (let t = 0; t < 30; t += DT) {
      if (Math.floor(t) !== Math.floor(t - DT)) k = Math.sin(k * 91.7) * 43.1
      s.step(DT, { ...idle, steer: Math.sin(k), throttle: k % 1 > -0.6 ? 1 : 0, brake: k % 1 > -0.6 ? 0 : 1 })
      assert(Number.isFinite(p.x + p.z + v.position.x), 'lost')
      for (const q of [p, v.position]) assert.notEqual(A.at(...A.tileAt(q.x, q.z)), 'x', `out at ${name(q)}`)
      if (p.state === 'parked' && t % 2 < DT) { place(s, p.ring, p.yaw); wait(s, 0.5) }
    }
  }
})

/** The truck in the lane, 16 m short of a herd that has been standing there for a while. */
const meeting = () => { const s = shift(['eggs'], { herds: 3 }), f = s.herds[2], v = s.vehicle; s.park.things.length = 0; v.reset(f.x - 16, f.z, Math.PI / 2); wait(s, 1); s.events = []; return { s, f, v } }
const inLane = f => f.dinos.filter(o => Math.abs(o.z - f.z) < 4).length
test('herds: a herd stands right across the lane, and there is no way round it', () => {
  const { s, f, v } = meeting(); assert.equal(s.ahead, f); assert(inLane(f) >= 7)
  for (let t = 0; t < 8; t += DT) s.step(DT, { ...idle, throttle: v.speed < 2.5 ? 1 : 0 })
  assert(v.position.x < f.x + 4, 'it drove through them'); assert(inLane(f) >= 5, 'they moved for a nudge'); assert(kinds(s).includes('chirp')); assert.equal(s.lost, 0); assert.equal(s.owed, 0)
})
test('herds: the horn clears the road, every time, and out of hearing it does nothing', () => {
  const { s, f, v } = meeting()
  v.reset(f.x - F.HEAR - 12, f.z, Math.PI / 2); s.step(DT, { ...idle, horn: true }); assert.equal(f.mode, 'stand', 'too far away to hear')
  v.reset(f.x - 14, f.z, Math.PI / 2); s.step(DT, { ...idle, horn: true }); assert.equal(f.mode, 'scatter'); assert(kinds(s).includes('scatter'))
  wait(s, 3); assert.equal(inLane(f), 0, 'some of them are still there'); assert.equal(s.ahead, undefined)
  for (let t = 0; t < 7; t += DT) s.step(DT, { ...idle, throttle: v.speed < 8 ? 1 : 0 })
  assert(v.position.x > f.x + 12, 'the way is not clear')
})
test('herds: they come back to stand in the road when the truck has gone, and never end up inside a wall or the truck', () => {
  const s = shift(['eggs'], { herds: 6 }); let stood = new Set()
  for (let t = 0; t < 150; t += DT) { s.step(DT, { ...idle, horn: t % 20 < DT }); s.herds.forEach((f, i) => { if (f.mode === 'stand') stood.add(i) }); for (const f of s.herds) for (const o of f.dinos) assert(Number.isFinite(o.x + o.z) && far(o, f) < 26, `one wandered off to ${name(o)}`) }
  assert.equal(stood.size, 6)
})
test('bills: a crate is £5, a sign £40 and a photo board £60, and none costs you what you carry; a lamppost is £250 and does', () => {
  for (const [kind, cost, lost] of [['crate', 5, 0], ['sign', 40, 0], ['cutout', 60, 0], ['lamp', 250, 1]]) {
    const s = shift(['eggs']); place(s, s.target)
    const clear = (t, [x, z]) => A.room({ x: t.x - x * 7, z: t.z - z * 7 }, t) > 0.3, t = s.park.things.find(t => t.kind === kind && A.DIRS.some(d => clear(t, d))), [x, z] = A.DIRS.find(d => clear(t, d))
    s.park.things.splice(0, Infinity, t); s.park.gates.length = 0; s.park.wallsNear = () => [] // on its own
    s.vehicle.reset(t.x - x * 7, t.z - z * 7, Math.atan2(x, z)); s.vehicle.velocity.set(x * 9, 0, z * 9)
    for (let k = 0; k < 1.2 && !t.down; k += DT) s.step(DT, idle)
    assert(t.down, kind); assert.equal(s.hits[kind], 1); assert.equal(s.owed, cost); assert.equal(s.lost, lost, kind)
  }
})
test('bills: a shut gate breaks for £75 when you drive through it, and holds when you creep up to it', () => {
  const at = () => { const s = shift(['eggs']), g = s.park.gates.find(g => g.along === 'x' && g.z < 20); s.park.things.length = 0; s.vehicle.reset(g.x, g.z - 6, 0); return { s, g, v: s.vehicle } }
  const a = at(); a.v.velocity.z = 9; wait(a.s, 1.2, { throttle: 1 }); assert(a.g.down); assert.equal(a.s.owed, 75); assert(a.v.position.z > a.g.z)
  const b = at(); for (let t = 0; t < 4; t += DT) b.s.step(DT, { ...idle, throttle: b.v.speed < 1.5 ? 1 : 0 }); assert(!b.g.down); assert(b.v.position.z < b.g.z)
})
/** Makes this much noise by leaning on the horn, out on the road. */
const racket = (s, level) => { s.vehicle.reset(120, 60, Math.PI / 2); while (s.noise < level && !s.rex.awake) s.step(DT, { ...idle, horn: true }) }
test('noise: knocks and the horn fill the meter, more so beside her pen, and quiet empties it', () => {
  const near = shift(['eggs']), away = shift(['eggs'])
  near.vehicle.reset(140, 60, 0); away.vehicle.reset(5, 5, 0)
  for (const s of [near, away]) s.step(DT, { ...idle, horn: true })
  assert(near.noise > away.noise * 1.15, `${near.noise} / ${away.noise}`); assert(away.noise > 0.05)
  const s = shift(['eggs']); racket(s, 0.7); assert(kinds(s).includes('loud')); assert(!s.rex.awake)
  wait(s, 1); assert(s.noise >= 0.7, 'it went down too soon'); wait(s, 20); assert.equal(s.noise, 0)
  smack(s); assert(s.noise > 0.15, 'nobody heard that')
})
test('T. rex: she only wakes for a full meter, roars, and goes back to sleep where she was', () => {
  const s = shift(['eggs']); racket(s, 1); assert(s.rex.awake); assert.equal(s.woken, 1)
  const seen = []; wait(s, 90, idle, s => { s.vehicle.reset(60, 90, 0); seen.push(...kinds(s)) }) // hiding by the visitor centre
  for (const e of ['wake', 'roar', 'stomp', 'bored', 'sleep']) assert(seen.includes(e), e)
  assert(!seen.includes('catch'), 'she got in to the visitor centre'); assert.equal(s.owed, 0)
  assert(!s.rex.awake); assert(far(s.rex, R.NEST) < 0.01); assert.equal(s.noise, 0); assert.deepEqual(S.starsFor(s.def, 1, s.woken), [true, true, false])
})
test('T. rex: catches a truck that sits there, which costs £1000 and an egg', () => {
  const s = shift(['eggs']); for (let i = 0; i < 5; i++) place(s, s.target)
  racket(s, 1); for (let t = 0; t < 20 && !s.hits.rex; t += DT) s.step(DT, idle)
  assert.equal(s.hits.rex, 1); assert.equal(s.owed, 1000); assert.equal(s.onboard, 4); assert.equal(s.rex.state, 'leaving')
  wait(s, 10); assert.equal(s.hits.rex, 1, 'once is enough')
})
test('T. rex: a truck on the road gets away from her', () => {
  const s = shift(['eggs']), v = s.vehicle; s.park.things.length = 0; racket(s, 1); v.reset(150, 60, Math.PI / 2)
  for (let t = 0; t < 12; t += DT) { s.step(DT, { ...idle, throttle: 1 }); if (v.position.x > 175) break }
  assert(v.position.x > 175); assert.equal(s.hits.rex, 0)
})
test('recovering puts the truck on clear ground, upright, with its tour car straight behind it', () => {
  const s = towing(); s.vehicle.rotation.setFromAxisAngle({ x: 0, y: 0, z: 1 }, 3); wait(s, 2.2)
  assert(s.vehicle.up.y > 0.9); assert(s.towing); assert(T.fits(s.jeep, s.park.walls))
})
test('stars', () => {
  const [d] = S.SHIFTS
  assert.deepEqual(S.starsFor(d, d.par, 0), [true, true, true]); assert.deepEqual(S.starsFor(d, d.par + 1, 2), [true, false, false])
})

test('traffic: ten minutes at the busiest never jams or crashes', () => {
  const traffic = new Traffic(6), truck = new Vehicle(); truck.reset(120, 90, 0)
  let worst = 0, laps = traffic.movers.map(() => 0)
  for (let t = 0; t < 600; t += DT) {
    traffic.step(DT, truck, [])
    traffic.movers.forEach((m, i) => { laps[i] += m.v * DT / m.path.length; worst = Math.max(worst, m.blocked) })
    if (Math.floor(t * 4) !== Math.floor((t - DT) * 4)) for (const [i, a] of traffic.movers.entries()) for (const b of traffic.movers.slice(i + 1)) assert(apart(a.wall.x0, a.wall.z0, a.wall.x1, a.wall.z1, b.wall) - a.wall.r > -0.3, `${a.kind} and ${b.kind} touch at ${name(a)}`)
  }
  assert(worst < 15, `something waited ${worst.toFixed(0)} s`); assert(laps.every(n => n > 4), laps.map(n => n.toFixed(1)).join())
})
for (const def of S.SHIFTS) test(`the bot works ${def.name} in the par time without losing anything or waking her`, () => {
  const s = new S.Shift(def), bot = new Bot(s)
  while (!s.done && s.time < def.par * 2) s.step(DT, bot.input(DT))
  assert(s.done, 'not finished'); assert.equal(s.lost, 0); assert.equal(s.woken, 0); assert(s.owed < 250, `it broke £${s.owed} worth`)
  assert(s.time <= def.par && s.time > def.par * 0.9, `par ${def.par} but the bot took ${s.time.toFixed(1)}`)
})

test('thumbstick: turns the short way round to the heading, and backs up when pulled behind', () => {
  assert.equal(stickDrive(0.1, 0, 0).throttle, 0)
  assert(stickDrive(1, 0, 0).steer < 0); assert(stickDrive(1, 0, Math.PI).steer > 0)
  const ahead = stickDrive(0, 1, 0); assert.equal(ahead.throttle, 1); assert(Math.abs(ahead.steer) < 1e-6)
  const back = stickDrive(0, -1, 0); assert.equal(back.throttle, 0); assert.equal(back.brake, 1)
})

test('progress: finishing a shift opens the next, stars are kept, and unreadable data starts fresh', () => {
  const data = new Map()
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) } })
  assert.deepEqual([0, 1, 2].map(unlocked), [true, false, false])
  Storage.saveBest('opening', 100, [true, true, false])
  assert.deepEqual([0, 1, 2].map(unlocked), [true, true, false])
  assert.deepEqual(Storage.saveBest('opening', 120, [true, false, true]), { best: { time: 100, stars: [true, true, true] }, record: false })
  for (const bad of ['{oops', '7', '{"time":"x"}', '[]']) { data.set('tt-park:best:opening', bad); assert.equal(Storage.loadBest('opening'), null, bad); assert(!unlocked(1)) }
  globalThis.location = { search: '?unlock' }
  try { assert(S.SHIFTS.every((_, i) => unlocked(i))) } finally { delete globalThis.location }
  assert(!unlocked(1))
})
