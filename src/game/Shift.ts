import { BAY, centre, exits, GARAGE, GREENHOUSE, HATCHERY, headingOf, HOMES, MUD, Park, PEN, roomy, START, STATIONS, tileAt, at } from '../world/Park'
import type { Bill, Point, Station, Thing } from '../world/Park'
import { CROSSINGS, Herd } from './Herd'
import { Rex } from './Rex'
import { angle, fits, Jeep, RING } from './Tow'
import { Traffic } from './Traffic'
import { apart, CAPACITY, TUNING, Vehicle } from './Vehicle'
import type { DriveInput, Wall } from './Vehicle'

export type JobKind = 'eggs' | 'lettuce' | 'tour'
export type ShiftId = 'opening' | 'salad' | 'breakdown' | 'hours' | 'ice'
export interface ShiftDef { id: ShiftId; name: string; jobs: JobKind[]; traffic: number; herds: number; seed: number; par: number }
/** par: the bot's time (s), checked by tests/sim.test.mjs. Beat it for the second star. */
export const SHIFTS: ShiftDef[] = [
  { id: 'opening', name: 'Opening Time', jobs: ['eggs'], traffic: 2, herds: 2, seed: 40, par: 115 },
  { id: 'salad', name: 'Salad Days', jobs: ['lettuce', 'eggs'], traffic: 3, herds: 3, seed: 33, par: 300 },
  { id: 'breakdown', name: 'Breakdown', jobs: ['tour', 'lettuce', 'tour'], traffic: 4, herds: 4, seed: 20, par: 330 },
  { id: 'hours', name: 'After Hours', jobs: ['eggs', 'tour', 'lettuce'], traffic: 5, herds: 5, seed: 30, par: 360 },
  { id: 'ice', name: 'Ice Age', jobs: ['lettuce', 'tour', 'eggs', 'tour'], traffic: 6, herds: 6, seed: 40, par: 480 },
]
export const KNOCK_SPEED = 4 // a hit harder than this (m/s) loses what you are carrying
const GRACE = 1 // seconds before anything else can be lost
const LAND = 0.9 // seconds a dropped thing spends in the air
const FAR_APART = 40 // metres between one thing to collect and the next
export const starsFor = (def: ShiftDef, time: number, woken: number) => [true, time <= def.par, woken === 0]

/** How far each thing fills the noise meter, from 0 to 1. Up to half as much again beside her pen. */
export const NOISE = { toot: 0.11, horn: 0.3, bump: 0.035, honk: 0.05, knock: 0.12, crate: 0.07, cutout: 0.1, sign: 0.16, gate: 0.2, lamp: 0.32, jeep: 0.25 }
const HUSH = 1.2 // seconds of quiet before the meter starts to go down
const SETTLE = 0.045 // and how much of it goes in each second after that

/** What you pay for hitting, how much (£), and why. */
export const BILLS: Record<Bill, { cost: number; why: string }> = {
  crate: { cost: 5, why: 'That was the gift shop’s' },
  sign: { cost: 40, why: 'It did say' },
  cutout: { cost: 60, why: 'Somebody was posing' },
  gate: { cost: 75, why: 'Please shut the gate' },
  lamp: { cost: 250, why: 'Mind the lamppost' },
  jeep: { cost: 500, why: 'It had a full tour in it' },
  rex: { cost: 1000, why: 'Teeth marks aren’t covered' },
}

/** The controls that a shift needs: how to drive, and the horn. */
export interface ParkInput extends DriveInput { horn?: number | boolean }
/** Something to carry. look: which of five it is. */
export interface Item { kind: 'egg' | 'lettuce'; look: number }
/** An item lying about. from: where it was thrown from. */
export interface Loose extends Point { id: number; age: number; item: Item; from?: Point }
export type TargetKind = 'item' | 'hatchery' | 'greenhouse' | 'station' | 'jeep' | 'garage'
export interface ShiftEvent {
  type: 'job' | 'pickup' | 'load' | 'full' | 'drop' | 'feed' | 'knock' | 'bill' | 'bump' | 'honk' | 'chirp' | 'herd' | 'scatter' | 'nose' | 'hitch' | 'adrift' | 'leave' | 'done' | 'loud' | 'wake' | 'roar' | 'stomp' | 'catch' | 'bored' | 'sleep'
  at: Point; power?: number; loose?: Loose; item?: Item; bill?: Bill; jeep?: Jeep; station?: Station
}

export const random = (seed: number) => () => { // mulberry32
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
}
const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
/** Nests could be anywhere with room round them, off the road, out of the mud, and out of the way of the bays, herds and broken tour cars. */
const NESTS = roomy.filter(t => { const p = centre(t); return !'.y'.includes(at(...t)) && [HATCHERY.bay, GREENHOUSE.bay, GARAGE.bay, ...STATIONS.map(s => s.bay), ...HOMES].every(b => far(b, p) > 11) && CROSSINGS.every(c => far(c, p) > 14) && MUD.every(([x, z, r]) => far(p, { x, z }) > r + 2) }).map(centre)
/** Where five eggs are: always the same for a shift, and always a proper drive from the last one and to the hatchery. */
export function nestList(seed: number): Point[] {
  const next = random(seed), list: Point[] = []
  let last: Point = HATCHERY.bay
  for (let i = 0; i < CAPACITY; i++) {
    const spread = NESTS.filter(p => list.every(q => far(p, q) > 25) && far(p, last) >= FAR_APART), near = spread.filter(p => far(p, last) < 95 && (i < CAPACITY - 1 || far(p, HATCHERY.bay) < 130)), choice = near.length ? near : spread
    list.push(last = choice[Math.floor(next() * choice.length)])
  }
  return list
}
/** Which five of the feeding stations are hungry, in a sensible order to go round: clockwise from the greenhouse, or the other way. */
export function roundList(seed: number): Station[] {
  const next = random(seed), list = [...STATIONS], way = (s: Station) => Math.atan2(s.bay.x - PEN.nest.x, PEN.nest.z - s.bay.z)
  while (list.length > CAPACITY) list.splice(Math.floor(next() * list.length), 1)
  list.sort((a, b) => way(a) - way(b))
  return next() < 0.5 ? list : list.reverse()
}

/** One shift: the whole game without any drawing. */
export class Shift {
  readonly def: ShiftDef
  readonly park: Park
  readonly vehicle = new Vehicle()
  readonly traffic: Traffic
  readonly herds: Herd[]
  readonly jeeps = HOMES.map((_, i) => new Jeep(i))
  events: ShiftEvent[] = []
  time = 0
  running = false
  done = false
  /** Index of the job being done. */
  job = 0
  /** How loud it has been, from 0 to 1. At 1, she wakes up. */
  noise = 0
  readonly rex = new Rex()
  /** How many times she has been woken. */
  woken = 0
  /** Standing in a bay while things are loaded or unloaded: the truck can't be driven. */
  busy = false
  /** On the truck, from the bottom up. The last is the first to come off, or to be lost. */
  stack: Item[] = []
  /** The egg to collect next. */
  next?: Loose
  dropped: Loose[] = []
  /** Who still wants a lettuce, in order. */
  round: Station[] = []
  /** The tour car for this job. */
  jeep?: Jeep
  /** Things thrown off by hard hits, and tour cars that broke loose. */
  lost = 0
  /** How many of each thing you have hit and have to pay for. */
  readonly hits: Record<Bill, number> = { crate: 0, sign: 0, cutout: 0, gate: 0, lamp: 0, jeep: 0, rex: 0 }
  /** A herd in the way just ahead. */
  ahead?: Herd
  private spots: Point[] = []
  private random: () => number
  private left = 0 // tour cars taken home so far
  private hush = 9
  private tooting = false
  private loaded = false
  private grace = 0
  private wait = 0
  private toppled = 0
  private told = false
  private warned?: Herd
  private ids = 0

  constructor(def: ShiftDef) {
    this.def = def
    this.random = random(def.seed * 31 + 5)
    this.park = new Park(def.id === 'ice')
    this.traffic = new Traffic(def.traffic)
    this.herds = CROSSINGS.slice(0, def.herds).map((_, i) => new Herd(i, this.random))
    this.vehicle.reset(START.x, START.z, START.yaw)
    this.begin()
  }
  get kind(): JobKind { return this.def.jobs[Math.min(this.job, this.def.jobs.length - 1)] }
  get onboard() { return this.stack.length }
  get towing() { return this.jeep?.state === 'towed' }
  /** Everything you have to pay (£). */
  get owed() { return (Object.keys(BILLS) as Bill[]).reduce((sum, b) => sum + this.hits[b] * BILLS[b].cost, 0) }
  /** Where to stop next, with everything on board that should be. */
  get bay(): Point & { kind: TargetKind } {
    if (this.kind === 'eggs') return { ...HATCHERY.bay, kind: 'hatchery' }
    if (this.kind === 'tour') return { ...GARAGE.bay, kind: 'garage' }
    return this.loaded ? { ...this.round[0]?.bay ?? this.vehicle.position, kind: 'station' } : { ...GREENHOUSE.bay, kind: 'greenhouse' }
  }
  /** Where the arrow points: something dropped first, then whatever the job needs next. */
  get target(): Point & { kind: TargetKind } {
    const p = this.dropped[0] ?? this.next
    if (p) return { x: p.x, z: p.z, kind: 'item' }
    return this.kind === 'tour' && this.jeep && !this.towing ? { ...this.jeep.ring, kind: 'jeep' } : this.bay
  }
  private emit(type: ShiftEvent['type'], more: Partial<ShiftEvent> = {}) { this.events.push({ type, at: { x: this.vehicle.position.x, z: this.vehicle.position.z }, ...more }) }
  private carry() { this.vehicle.setBoxes(this.stack.length) }

  /** Sets up the current job. */
  private begin() {
    this.jeep = undefined; this.told = false; this.wait = 0; this.loaded = false
    if (this.kind === 'tour') this.jeep = this.jeeps[(this.def.seed + this.left) % HOMES.length]
    else if (this.kind === 'lettuce') this.round = roundList(this.def.seed + this.job * 101)
    else { this.spots = nestList(this.def.seed + this.job * 101); this.turnUp() }
  }
  private finish() {
    this.job++
    this.done = this.job === this.def.jobs.length
    if (!this.done) this.begin()
    this.emit(this.done ? 'done' : 'job')
  }
  /** The next egg of the five. */
  private turnUp() {
    const p = this.spots.shift(), look = CAPACITY - 1 - this.spots.length
    if (p) this.next = { ...p, id: ++this.ids, age: 0, item: { kind: 'egg', look } }
  }
  /** Makes a noise, which is worse near her pen. Once she is up, it makes no difference. */
  private loud(much: number, at: Point = this.vehicle.position) {
    if (this.rex.awake || this.done) return
    const before = this.noise
    this.noise = Math.min(1, before + much * (1 + 0.5 * Math.max(0, 1 - far(at, PEN.nest) / 70))); this.hush = 0
    if (this.noise === 1) { this.woken++; this.rex.wake(); this.emit('wake', { at: { ...PEN.nest } }) } else if (before < 0.6 && this.noise >= 0.6) this.emit('loud')
  }
  /** What she is up to. */
  private stir(dt: number, horn: boolean) {
    this.hush += dt
    if (horn) this.loud(this.tooting ? NOISE.horn * dt : NOISE.toot)
    this.tooting = horn
    if (!this.rex.awake) { if (this.hush > HUSH) this.noise = Math.max(0, this.noise - SETTLE * dt); return }
    const v = this.vehicle, did = this.rex.step(dt, v), { x, z, yaw } = this.rex
    if (this.done && this.rex.state === 'hunting') this.rex.leave()
    if (!did) return
    if (did === 'sleep') this.noise = 0
    this.emit(did, { at: { x, z } })
    if (did !== 'catch') return
    // Head down, and a good shove.
    v.velocity.x += Math.sin(yaw) * 8; v.velocity.z += Math.cos(yaw) * 8
    this.charge('rex', v.position); this.grace = 0
    if (this.towing) this.adrift(false); else this.knock()
  }
  /** Standing within `r` of a place. */
  private at(p: Point, r: number, slow = 1.3) { return far(this.vehicle.position, p) < r && this.vehicle.speed < slow }

  step(dt: number, input: ParkInput) {
    const v = this.vehicle, { park, traffic } = this, horn = !!input.horn && !this.done
    if (this.busy || this.done) input = { steer: 0, throttle: 0, brake: 0, handbrake: 1 }
    else if (input.throttle || input.brake) this.running = true
    if (this.running && !this.done) this.time += dt
    const small = this.herds.flatMap(f => f.dinos.map(s => s.wall)), broken = this.jeeps.filter(p => p.solid).map(p => p.wall)
    park.movers = [...traffic.movers.map(m => m.wall), ...small, ...broken]
    this.crash(dt)
    v.step(dt, input, park)
    const towed = this.towing ? this.jeep!.tow(v, dt, park) : undefined
    if (towed) v.velocity.multiplyScalar(1 - 0.25 * dt) // the weight of the tour car
    traffic.step(dt, v, [...small, ...broken, ...this.towing ? [this.jeep!.wall] : []])
    for (const p of this.jeeps) p.step(dt)
    for (const m of traffic.honks) { this.emit('honk', { at: { x: m.x, z: m.z } }); this.loud(NOISE.honk, m); for (const f of this.herds) if (far(f, m) < 16) this.fled(f, f.scatter(m)) }
    const others = traffic.movers.map(m => m.wall)
    for (const f of this.herds) this.fled(f, f.step(dt, v, horn, others))
    this.toppled = v.up.y < 0.4 ? this.toppled + dt : 0
    if (this.toppled > 1.5 || !Number.isFinite(v.position.x)) this.recover()
    this.grace -= dt
    for (const b of [this.next, ...this.dropped]) if (b) b.age += dt
    this.stir(dt, horn)
    this.look()
    if (this.done) return

    const { wall, hit, bump, post } = v.events, felled = [...v.events.felled, ...towed?.felled ?? []] as Thing[]
    for (const p of felled) this.charge(p.kind, p)
    if (wall > 0.4) this.nudge(hit, wall)
    if (wall > 1) {
      this.emit('bump', { power: wall }); this.loud(NOISE.bump * wall)
      for (const m of traffic.movers) if (far(m, v.position) < 8) m.leanSpeed += wall * 0.12
    } else if (post > 1 && !felled.length) { this.emit('bump', { power: post }); this.loud(NOISE.bump * post) }
    else if (bump > 0.8) this.emit('bump', { power: bump * 0.5 })
    if (towed) {
      if (towed.hit > 1) { this.emit('bump', { power: towed.hit }); this.loud(NOISE.bump * towed.hit) }
      if (towed.hit > KNOCK_SPEED || wall > KNOCK_SPEED) this.adrift(towed.hit > KNOCK_SPEED)
    } else if (wall > KNOCK_SPEED || felled.some(p => p.kind === 'lamp')) this.knock()

    this.collect()
    if (this.kind === 'tour') this.pull(dt)
    else if (this.kind === 'eggs') this.stow(dt)
    else this.feed(dt)
  }

  /** A gate gives way to a truck in a hurry, and slows it down. */
  private crash(dt: number) {
    const v = this.vehicle, p = v.position, f = v.forward, speed = v.speed
    if (speed < 3) return
    for (const g of this.park.gates) {
      if (g.down || far(g, p) > 12) continue
      const d = 2.25 + speed * dt * 2, s = Math.sign(v.signedSpeed)
      if (apart(p.x, p.z, p.x + f.x * d * s, p.z + f.z * d * s, g.wall) > TUNING.halfWidth + 0.05) continue
      this.park.smash(g, v.velocity.x / speed, v.velocity.z / speed); v.velocity.multiplyScalar(0.7); this.charge('gate', g)
    }
  }
  /** Bumped into a little one: it says so, and a hard bump moves the whole herd. */
  private nudge(hit: Wall | undefined, power: number) {
    const f = hit && this.herds.find(f => f.dinos.some(s => s.wall === hit)), s = f?.dinos.find(s => s.wall === hit)
    if (!f || !s) return
    this.emit('chirp', { at: { x: s.x, z: s.z } })
    if (power > 3) this.fled(f, f.scatter({ ...this.vehicle.position, yaw: this.vehicle.yaw }))
  }
  private fled(f: Herd, yes: boolean) { if (yes) this.emit('scatter', { at: { x: f.x, z: f.z } }) }
  /** Is there a herd in the way? */
  private look() {
    const p = this.vehicle.position, d = this.vehicle.forward
    this.ahead = this.herds.find(f => far(f, p) < 40 && f.dinos.some(s => { const dx = s.x - p.x, dz = s.z - p.z, on = dx * d.x + dz * d.z; return s.v < 2.6 && on > 0 && on < (f.mode === 'stand' ? 21 : 9) && Math.abs(dx * d.z - dz * d.x) < 2.8 }))
    if (this.ahead && this.ahead !== this.warned) { this.warned = this.ahead; this.emit('herd', { at: { x: this.ahead.x, z: this.ahead.z } }) }
  }

  /** At the hatchery with all five: they go in one at a time. */
  private stow(dt: number) {
    if (!this.busy && this.onboard === CAPACITY && this.at(this.bay, BAY)) { this.busy = true; this.wait = 0.5 }
    if (!this.busy || (this.wait -= dt) > 0) return
    this.wait = 0.55
    const item = this.stack.pop()!
    this.carry(); this.emit('drop', { item })
    if (!this.onboard) { this.busy = false; this.finish() }
  }
  /** Five lettuces from the greenhouse, and one for each station. */
  private feed(dt: number) {
    if (!this.busy && this.at(this.bay, BAY) && (!this.loaded || !this.dropped.length && this.onboard)) { this.busy = true; this.wait = 0.45 }
    if (!this.busy || (this.wait -= dt) > 0) return
    if (!this.loaded) {
      this.wait = 0.42
      const item: Item = { kind: 'lettuce', look: this.onboard }
      this.stack.push(item); this.carry(); this.emit('load', { item })
      if (this.onboard === CAPACITY) { this.loaded = true; this.busy = false; this.emit('full') }
      return
    }
    const item = this.stack.pop()!, station = this.round.shift()!
    this.carry(); this.busy = false; this.emit('feed', { item, station })
    if (!this.round.length) this.finish()
  }
  /** Hitching up, and letting go outside the garage. */
  private pull(dt: number) {
    const p = this.jeep!, v = this.vehicle
    if (p.state === 'parked') {
      const here = this.at(p.ring, RING), faces = p.faces(v)
      if (here && !faces) { if (!this.told) this.emit('nose'); this.told = true } else if (far(v.position, p.ring) > RING * 2) this.told = false
      this.wait = here && faces ? this.wait + dt : 0
      if (this.wait > 0.35) { this.wait = 0; p.hitch(v); this.emit('hitch', { jeep: p }) }
    } else if (p.state === 'towed') {
      this.wait = this.at(GARAGE.bay, BAY) ? this.wait + dt : 0
      if (this.wait < 0.4) return
      p.leave(); this.left++
      this.emit('leave', { jeep: p, at: { x: p.x, z: p.z } }); this.finish()
    }
  }
  private collect() {
    const v = this.vehicle, f = v.forward
    for (const b of [...this.dropped, this.next]) {
      if (!b || b.from && b.age < LAND || this.onboard === CAPACITY || this.busy) continue
      const dx = b.x - v.position.x, dz = b.z - v.position.z
      if (Math.abs(dx * f.x + dz * f.z) > TUNING.halfLength + 0.9 || Math.abs(dx * f.z - dz * f.x) > TUNING.halfWidth + 0.9) continue
      if (b === this.next) this.next = undefined; else this.dropped.splice(this.dropped.indexOf(b), 1)
      this.stack.push(b.item); this.carry(); this.emit('pickup', { loose: b, item: b.item })
      if (!this.next) this.turnUp()
      if (this.onboard === CAPACITY && this.kind === 'eggs') this.emit('full')
    }
  }
  private charge(bill: Bill, { x, z }: Point) { this.hits[bill]++; this.emit('bill', { bill, at: { x, z } }); if (bill !== 'rex') this.loud(NOISE[bill], { x, z }) }
  /** Throws the top item on to a clear spot near by, away from the truck and from anything else lying about. */
  private knock() {
    if (this.grace > 0 || !this.onboard || this.busy) return
    const { x, z } = this.vehicle.position
    const spot = this.park.clearNear(x, z, 7, p => ![this.next, ...this.dropped].some(b => b && far(b, p) < 3)), item = this.stack.pop()!
    const loose: Loose = { ...spot, id: ++this.ids, age: 0, from: { x, z }, item }
    this.dropped.push(loose); this.carry()
    this.grace = GRACE; this.lost++
    this.emit('knock', { loose, item }); this.loud(NOISE.knock)
  }
  /** The tow bar breaks. dented: it was the tour car that hit something, not the truck. */
  private adrift(dented: boolean) {
    if (this.grace > 0) return
    const p = this.jeep!
    this.grace = GRACE; this.lost++
    if (dented) this.charge('jeep', p)
    p.breakLoose(this.vehicle, this.park); this.emit('adrift', { jeep: p, bill: dented ? 'jeep' : undefined })
  }
  /** Puts the truck back in the middle of the nearest clear spot, facing a way it can go, with its tour car straight behind it. */
  recover() {
    const v = this.vehicle, x = Number.isFinite(v.position.x) ? v.position.x : START.x, z = Number.isFinite(v.position.z) ? v.position.z : START.z, yaw = v.yaw || 0
    let ways: number[] = []
    const turn = (a: number) => Math.abs(angle(a - yaw)), back = 8.5, p = this.park.clearNear(x, z, 0, q => {
      const list = exits(tileAt(q.x, q.z)).map(headingOf).filter(a => !this.towing || fits({ x: q.x - Math.sin(a) * back, z: q.z - Math.cos(a) * back, yaw: a }, this.park.walls))
      if (list.length) ways = list
      return list.length > 0
    })
    v.reset(p.x, p.z, ways.reduce((a, b) => turn(b) < turn(a) ? b : a, ways[0] ?? START.yaw))
    if (this.towing) this.jeep!.line(v)
    this.toppled = 0
  }
}
