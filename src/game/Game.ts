import { Group, Mesh, MeshBasicMaterial, Scene, Vector3, WebGLRenderer } from 'three'
import { boxSize, EGGS, itemMesh, JeepModel, LEAVES, PAINTS, solid, TrafficModel, Truck, vehicleMood } from '../models'
import { Critters } from '../world/Critters'
import { BAY, GREENHOUSE, HATCHERY, muddy, VOLCANO } from '../world/Park'
import type { Soil } from '../world/Park'
import { dispose, Scenery, troughAt } from '../world/Scenery'
import { Batch, snow } from '../world/Shapes'
import { billed, UI, unlocked } from '../ui/UI'
import { Bot } from './Bot'
import { Overhead } from './Camera'
import { headlights, Honk, Puffs, SkidMarks } from './Effects'
import { HEAR } from './Herd'
import { Input } from './Input'
import { Light } from './Mood'
import { nestList, SHIFTS, Shift, starsFor } from './Shift'
import type { Item, Loose, ShiftEvent } from './Shift'
import { Sound } from './Sound'
import { loadMuted, saveMuted, saveBest } from './Storage'
import { hitchOf, RING } from './Tow'
import { CAPACITY } from './Vehicle'

const STEP = 1 / 120, WHITE = 0xfff6e4, YELLOW = 0xffbe3d, INK = 0x24262c, RED = 0xff4a32, STRAW = 0xc9a66a
const DUST = 0xd3bd92, MUCK = 0x5f4229
const ease = (t: number) => t * t * (3 - 2 * t)

interface Flight { mesh: Mesh; from: Vector3; to: () => Vector3; age: number; length: number; height: number; spin: number; size: [number, number]; done: () => void }

/** A dashed yellow ring on the ground, with a dark edge so it shows on sand and snow. */
function ring(radius: number) {
  const g = new Batch(), n = Math.round(radius * 3) * 2, r = (a: number, d: number): [number, number] => [Math.cos(a) * d, Math.sin(a) * d]
  for (const [colour, grow, y] of [[INK, 0.1, 0], [YELLOW, 0, 0.012]]) for (let i = 0; i < n; i += 2) {
    const e = grow / radius, a = i / n * Math.PI * 2 - e, b = (i + 1.3) / n * Math.PI * 2 + e
    g.poly(colour, [r(a, radius - 0.42 - grow), r(b, radius - 0.42 - grow), r(b, radius + grow), r(a, radius + grow)], { y })
  }
  return new Mesh(g.geometry(), new MeshBasicMaterial({ vertexColors: true }))
}

/** The arrow round the truck, the marker over the target, and whatever is lying about. All drawn, never felt. */
class Pointers {
  readonly root = new Group()
  private arrow = new Group()
  private marker = new Group()
  /** Where she is, when she is up. */
  private danger = new Group()
  private rings = { item: ring(3), jeep: ring(RING), bay: ring(BAY) }
  private way: Mesh
  private tint = new MeshBasicMaterial({ color: WHITE, depthTest: false, transparent: true })
  private items = new Map<number, Mesh>()
  constructor() {
    const arrow = (grow: number): [number, number][] => [[0, 1.5 + grow * 1.5], [1.25 + grow * 1.3, -0.35 - grow * 0.4], [0.5 + grow, -0.35 - grow * 0.4], [0.5 + grow, -1.2 - grow], [-0.5 - grow, -1.2 - grow], [-0.5 - grow, -0.35 - grow * 0.4], [-1.25 - grow * 1.3, -0.35 - grow * 0.4]]
    const dark = new MeshBasicMaterial({ color: INK, depthTest: false, transparent: true })
    const outline = new Mesh(new Batch().poly(INK, arrow(0.24)).geometry(), dark), face = new Mesh(new Batch().poly(WHITE, arrow(0)).geometry(), this.tint)
    outline.renderOrder = 20; face.renderOrder = 21
    this.arrow.add(outline, face)
    const red = new Mesh(face.geometry, new MeshBasicMaterial({ color: RED, depthTest: false, transparent: true })), edge = new Mesh(outline.geometry, dark)
    edge.renderOrder = 22; red.renderOrder = 23; this.danger.add(edge, red)
    const cone = new Mesh(new Batch().cone(WHITE, 1, 1.5, { y: 1.5, rx: Math.PI }, 4).geometry(), this.tint), shell = new Mesh(new Batch().cone(INK, 1.32, 1.95, { y: 1.72, rx: Math.PI }, 4).geometry(), dark)
    shell.renderOrder = 18; cone.renderOrder = 19
    this.marker.add(shell, cone)
    // Which way to point the truck to hitch up: away from the jeep.
    const v = new Batch()
    for (const [colour, grow, y] of [[INK, 0.12, 0], [YELLOW, 0, 0.012]]) for (const z of [-1, 0.6]) v.poly(colour, [[0, z + 1.3 + grow * 1.6], [1.5 + grow, z - grow], [1.5 + grow, z - 0.7 - grow], [0, z + 0.55 - grow * 1.6], [-1.5 - grow, z - 0.7 - grow], [-1.5 - grow, z - grow]], { y })
    this.way = new Mesh(v.geometry(), new MeshBasicMaterial({ vertexColors: true }))
    this.root.add(this.arrow, this.danger, this.marker, this.way, ...Object.values(this.rings))
  }
  update(run: Shift, truck: Vector3, time: number, visible: boolean) {
    const t = run.target, pick = t.kind === 'item' || t.kind === 'jeep', bay = t.kind === 'item' || t.kind === 'jeep' ? t.kind : 'bay'
    const distance = Math.hypot(t.x - truck.x, t.z - truck.z) || 1, dx = (t.x - truck.x) / distance, dz = (t.z - truck.z) / distance, near = distance < 11 || run.done
    this.arrow.visible = visible && !near; this.marker.visible = visible && !run.done && !run.busy
    this.tint.color.set(pick ? WHITE : YELLOW)
    this.arrow.position.set(truck.x + dx * 6.4, 4.4, truck.z + dz * 6.4)
    this.arrow.rotation.y = Math.atan2(dx, dz); this.arrow.scale.setScalar(1.05 + Math.sin(time * 6) * 0.06)
    this.marker.position.set(t.x, (pick ? 2.9 : 4.4) + Math.abs(Math.sin(time * 4)) * 0.9, t.z); this.marker.rotation.y = time * 2
    const { rex } = run, rx = rex.x - truck.x, rz = rex.z - truck.z, away = Math.hypot(rx, rz) || 1
    this.danger.visible = visible && rex.awake && rex.state !== 'leaving' && !run.done && away > 9
    this.danger.position.set(truck.x + rx / away * 5, 4.6, truck.z + rz / away * 5); this.danger.rotation.y = Math.atan2(rx, rz); this.danger.scale.setScalar(1.05 + Math.sin(time * 14) * 0.13)
    for (const [name, m] of Object.entries(this.rings)) {
      m.visible = visible && !run.done && name === bay
      m.position.set(t.x, 0.1, t.z); m.rotation.y = -time * (name === 'bay' ? 0.4 : 1); m.scale.setScalar(1 + Math.sin(time * 5) * 0.03)
    }
    this.way.visible = visible && !run.done && t.kind === 'jeep'
    this.way.position.set(t.x, 0.12, t.z); this.way.rotation.y = run.jeep?.yaw ?? 0; this.way.scale.setScalar(1 + Math.sin(time * 5) * 0.06)
    const live: Loose[] = [...run.dropped, ...run.next ? [run.next] : []]
    for (const [id, m] of this.items) if (!live.some(b => b.id === id)) { m.removeFromParent(); this.items.delete(id) }
    for (const b of live) {
      let m = this.items.get(b.id)
      if (!m) { this.items.set(b.id, m = itemMesh(b.item, LYING)); this.root.add(m) }
      m.visible = !b.from || b.age > 0.9
      const pop = b.from ? 1 : Math.min(1, b.age * 3)
      m.position.set(b.x, b.from ? 0.02 : 0.1, b.z); m.scale.setScalar(ease(pop)); m.rotation.set(0, b.id * 1.3, b.item.kind === 'egg' ? Math.sin(time * 9) * Math.max(0, Math.sin(time * 1.3)) * 0.07 : 0) // is it hatching?
    }
    return near || !visible ? null : { x: this.arrow.position.x + dx * 2.6, z: this.arrow.position.z + dz * 2.6, metres: Math.max(10, Math.round(distance / 10) * 10) }
  }
  clear() { for (const m of this.items.values()) m.removeFromParent(); this.items.clear() }
}
const LYING = 2 // how far across an egg or a lettuce on the ground is (m)

type Mode = 'title' | 'playing' | 'paused' | 'results'

export class Game {
  readonly renderer: WebGLRenderer
  readonly input = new Input()
  readonly ui: UI
  run!: Shift
  mode: Mode = 'title'
  private scene = new Scene()
  private view = new Overhead()
  private light: Light
  private scenery?: Scenery
  private truck = new Truck()
  private beams = headlights()
  private pointers = new Pointers()
  private skids = new SkidMarks()
  private puffs = new Puffs()
  private flights: Flight[] = []
  private jeeps: JeepModel[] = []
  private critters?: Critters
  private honk = new Honk(HEAR)
  private bar = solid(new Batch().box(0x3b4048, 0.16, 0.12, 1).box(WHITE, 0.17, 0.125, 0.25, { z: 0.12 }).box(WHITE, 0.17, 0.125, 0.25, { z: -0.38 }))
  private traffic: TrafficModel[] = []
  /** Things on their way into the hatchery. */
  private flying = 0
  /** How often each hint has been given. */
  private hints: Record<string, number> = {}
  private sound?: Sound
  private muted = loadMuted()
  private bot?: Bot
  private honked = false
  private index = 0
  private shown = 0
  private accumulator = 0
  private last = 0
  private time = 0
  private ending = 0
  private ratio = Math.min(devicePixelRatio, 2)
  private slow = 0
  private controller = new AbortController()
  private canvas: HTMLCanvasElement

  constructor(canvas: HTMLCanvasElement, parent: HTMLElement) {
    this.canvas = canvas
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.light = new Light(this.scene, this.renderer)
    this.scene.add(this.truck.root, this.pointers.root, this.beams, this.skids.mesh, this.puffs.mesh, this.bar, this.honk.root)
    this.ui = new UI(parent, this.input, {
      start: i => this.start(i), resume: () => this.pause(), restart: () => this.start(this.index), menu: () => this.title(), pause: () => this.pause(), mute: () => this.mute(), preview: i => this.mood(i),
    })
    this.ui.muted(this.muted)
    const { signal } = this.controller
    const sizer = new ResizeObserver(() => this.resize())
    sizer.observe(canvas); signal.addEventListener('abort', () => sizer.disconnect())
    addEventListener('blur', () => { if (this.mode === 'playing') this.pause() }, { signal })
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.mode === 'playing') this.pause() }, { signal })
    // Tapping the ground sounds the horn.
    canvas.addEventListener('pointerdown', e => { if (this.mode === 'playing') this.input.press('horn', 'tap' + e.pointerId) }, { signal })
    for (const type of ['pointerup', 'pointercancel', 'pointerleave'] as const) canvas.addEventListener(type, e => this.input.release('horn', 'tap' + e.pointerId), { signal })
    // Sound needs a tap or key press first, which ?shift= skips.
    const wake = () => { if (this.mode === 'playing') this.wake() }
    addEventListener('pointerdown', wake, { signal }); addEventListener('keydown', wake, { signal })
    this.title()
    this.resize()
    this.renderer.setAnimationLoop(() => this.frame())
  }
  private resize() {
    const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1
    this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h, false)
    this.view.resize(w, h); this.view.update(this.run.vehicle, this.run.vehicle.position, 0, this.aside, true)
    this.draw()
  }
  private get aside() { return this.mode === 'title' ? innerWidth > innerHeight ? 0.2 : 0.0001 : 0 }
  private wake() {
    try { this.sound ??= new Sound(this.muted); this.sound.setActive(true) } catch { /* sound is optional */ }
  }
  /** The truck's headlamps. They come on by themselves after dark, and L switches them. */
  private lights(on: boolean) { this.beams.visible = on; this.truck.lights(on) }
  private mood(i: number) {
    const { id } = SHIFTS[i], m = this.light.set(id)
    this.scenery?.mood(m.leaves, m.glow); vehicleMood(m.glow)
    this.lights(m.glow > 0); this.beams.material.opacity = m.glow ? m.glow ** 2 : 0.6
    snow.value = id === 'ice' ? 1 : 0
  }
  private load(run: Shift) {
    this.run = run
    const { def } = run
    if (this.scenery) { this.scenery.root.removeFromParent(); dispose(this.scenery.root) }
    this.scenery = new Scenery(run.park, def.jobs.flatMap((k, i) => k === 'eggs' ? nestList(def.seed + i * 101) : []), def.id === 'ice')
    if (this.critters) { this.critters.root.removeFromParent(); dispose(this.critters.root) }
    this.critters = new Critters(run.herds)
    for (const m of [...this.traffic, ...this.jeeps]) m.root.removeFromParent()
    this.jeeps = run.jeeps.map(t => new JeepModel(t))
    this.traffic = run.traffic.movers.map(m => new TrafficModel(m))
    this.scene.add(this.scenery.root, this.critters.root, ...this.jeeps.map(m => m.root), ...this.traffic.map(m => m.root))
    this.flights.forEach(f => f.mesh.removeFromParent()); this.flights = []
    this.pointers.clear(); this.skids.clear()
    this.shown = run.onboard; this.flying = 0; this.accumulator = 0; this.ending = 0; this.last = performance.now()
    this.input.clear()
  }
  title() { this.mode = 'title'; this.sound?.setActive(false); this.demo(); this.ui.title() }
  /** The bot drives the latest shift behind the title, over and over. */
  private demo() {
    const i = Math.max(0, SHIFTS.findLastIndex((_, i) => unlocked(i)))
    this.load(new Shift(SHIFTS[i])); this.bot = new Bot(this.run)
    for (let t = 0; t < 12; t += STEP) this.run.step(STEP, this.bot.input(STEP)) // start somewhere along the way
    this.run.events = []; this.shown = this.run.onboard; this.mood(i)
    this.view.update(this.run.vehicle, this.run.vehicle.position, 0, this.aside, true)
  }
  start(i: number) {
    this.mode = 'playing'; this.index = i; this.bot = undefined
    this.wake(); this.sound?.play('tap')
    this.load(new Shift(SHIFTS[i])); this.mood(i); this.ui.play(this.run)
    this.view.update(this.run.vehicle, this.run.vehicle.position, 0, 0, true)
    setTimeout(() => { if (this.mode === 'playing' && this.run.time < 1) this.brief() }, 500)
  }
  pause() {
    if (this.mode === 'playing') { this.mode = 'paused'; this.ui.pause(); this.sound?.setActive(false) }
    else if (this.mode === 'paused') { this.mode = 'playing'; this.ui.play(this.run); this.sound?.setActive(true); this.last = performance.now() }
    this.input.clear()
  }
  private mute() { this.muted = !this.muted; saveMuted(this.muted); this.sound?.setMuted(this.muted); this.ui.muted(this.muted) }
  /** Says what the job is. */
  private brief() {
    const { kind } = this.run
    this.ui.toast(kind === 'eggs' ? 'Fetch five eggs for the hatchery. Quietly' : kind === 'lettuce' ? 'It’s lunchtime. Load up at the greenhouse' : 'A tour car has broken down. Go and hitch it up')
  }
  private finish() {
    const { def, time, woken } = this.run, stars = starsFor(def, time, woken), { best, record } = saveBest(def.id, time, stars)
    this.mode = 'results'
    this.ui.results(this.index, this.run, stars, best, record, i => this.sound?.play('star', i))
    this.input.clear()
  }

  private fly(item: Item, size: number, from: Vector3, to: () => Vector3, length: number, height: number, done: () => void, end = size, spin = 0) {
    const mesh = itemMesh(item, size); mesh.position.copy(from); this.scene.add(mesh)
    this.flights.push({ mesh, from, to, age: 0, length, height, spin, size: [1, end / size], done })
  }
  private react(e: ShiftEvent) {
    const { x, z } = e.at, s = this.run, n = s.onboard, quiet = this.mode === 'title', near = Math.max(0, 1 - Math.hypot(x - s.vehicle.position.x, z - s.vehicle.position.z) / 60)
    const say = (text: string, warn = false) => { if (!quiet) this.ui.toast(text, warn) }, sound = (...a: Parameters<Sound['play']>) => { if (!quiet) this.sound?.play(...a) }
    const lands = (slot: number) => () => { this.shown = Math.max(this.shown, Math.min(slot + 1, s.onboard)) }
    const hint = (name: string, times: number, text: string) => { if (quiet || (this.hints[name] ??= 0) >= times) return; this.hints[name]++; say(text) }
    const colours = ({ kind, look }: Item) => kind === 'egg' ? [EGGS[look][0], EGGS[look][1], STRAW] : [LEAVES[look], 0x5f9a3a, WHITE]
    if (['bump', 'done', 'honk', 'hitch', 'leave', 'chirp', 'herd', 'scatter', 'loud', 'roar', 'stomp', 'bored'].includes(e.type)) sound(e.type as 'bump', e.power, near)
    switch (e.type) {
      case 'job': this.later(s.def.jobs[s.job - 1] === 'tour' ? 2.4 : 1.6); break
      case 'pickup': {
        const slot = n - 1, { kind } = e.item!, at = e.loose!
        this.fly(e.item!, LYING, new Vector3(at.x, 0.1, at.z), () => this.truck.slot(slot, kind), 0.4, 2.8, lands(slot), boxSize(slot, kind))
        this.puffs.burst(at.x, 0.6, at.z, colours(e.item!), 9, 0.18, 5); sound('pickup', n); break
      }
      case 'load': {
        const slot = n - 1, { x, y, z } = GREENHOUSE.door
        this.fly(e.item!, 1.2, new Vector3(x, y, z), () => this.truck.slot(slot, 'lettuce'), 0.55, 3.4, () => { lands(slot)(); sound('pickup', n) }, boxSize(slot, 'lettuce'), 6); break
      }
      case 'full': say(s.kind === 'eggs' ? 'That’s all five! Back to the hatchery, gently' : 'Five lettuces, five empty troughs. Off you go'); sound('full'); break
      case 'knock': {
        this.shown = Math.min(this.shown, n)
        const b = e.loose!, { kind } = e.item!
        this.fly(e.item!, boxSize(n, kind), this.truck.slot(n, kind), () => new Vector3(b.x, 0.05, b.z), 0.9, 6, () => { this.puffs.burst(b.x, 0.2, b.z, colours(e.item!), 9, 0.22, 4); sound('land') }, LYING, 9)
        sound('knock'); if (!quiet) this.view.shake(0.8)
        say(kind === 'egg' ? 'An egg rolled off! It bounced, luckily' : 'You dropped a lettuce! Go back for it', true); break
      }
      case 'bump': if (!quiet && e.power! > 2) this.view.shake(e.power! * 0.09); break
      case 'chirp': hint('chirp', 2, 'They won’t move for a nudge. Toot!'); break
      case 'herd': hint('herd', 4, document.body.classList.contains('touch') ? 'Little ones! Tap the horn. Just once' : 'Little ones! Tap H to toot. Just once'); break
      case 'scatter': this.puffs.burst(x, 0.8, z, [DUST, 0x9ccf5a], 10, 0.2, 5, 3); break
      case 'drop': { // on to the step, then in through the door
        this.shown = n; this.flying++
        const item = e.item!, { x, y, z } = HATCHERY.door, foot = new Vector3(x, 0.4, z + 1), door = new Vector3(x, y, z - 1.6)
        this.fly(item, boxSize(n, 'egg'), this.truck.slot(n, 'egg'), () => foot, 0.5, 3, () => { sound('stow'); sound('drop', n); this.fly(item, 1.3, foot, () => door, 0.45, 0.4, () => { this.flying--; this.puffs.burst(x, 1, z, colours(item), 6, 0.15, 3) }, 1) }, 1.3)
        break
      }
      case 'feed': {
        const to = e.station!, p = troughAt(to)
        this.shown = n; sound('drop', n)
        this.fly(e.item!, boxSize(n, 'lettuce'), this.truck.slot(n, 'lettuce'), () => new Vector3(p.x, 0.5, p.z), 0.7, 3.6, () => { this.critters!.feed(to); this.puffs.burst(p.x, 0.9, p.z, colours(e.item!), 14, 0.2, 4); sound('munch') }, 1.5, 5)
        if (s.round.length) say(s.round.length === 1 ? 'One more' : `${s.round.length} more to feed`); break
      }
      case 'loud': say('Shhh! You’re waking her up', true); break
      case 'wake': say('She’s awake. Drive!', true); break
      case 'roar': if (!quiet) this.view.shake(1.1); break
      case 'stomp': this.puffs.burst(x, 0.2, z, [DUST, 0xb59a72], 5, 0.4, 3, 4); if (!quiet) this.view.shake(near * near * 0.8); break
      case 'catch': this.puffs.burst(s.vehicle.position.x, 1.5, s.vehicle.position.z, [WHITE, RED, 0x8f949c], 18, 0.25, 8); sound('snap'); if (!quiet) this.view.shake(1.1); say(billed('rex'), true); break
      case 'bored': say('She’s lost interest. Don’t wave'); break
      case 'sleep': say('She’s asleep again. Shhh'); break
      case 'bill': // these two speak for themselves
        if (e.bill === 'jeep' || e.bill === 'rex') break
        this.puffs.burst(x, 1, z, { lamp: [0x7d5d43, 0xffe3a6], sign: [WHITE, 0x7d5d43], gate: [WHITE, 0xd9cfb8], cutout: [0x8a5cc9, YELLOW], crate: [0xb98a57, 0xd9ab74, 0x8fcf4a] }[e.bill!], e.bill === 'crate' ? 9 : 16, 0.2, 6)
        sound(e.bill === 'lamp' ? 'felled' : e.bill !== 'crate' ? 'crack' : 'knock'); if (!quiet) this.view.shake(e.bill === 'crate' ? 0.15 : 0.5)
        say(billed(e.bill!), true); break
      case 'nose': say('Turn round: the tow bar is at the back', true); break
      case 'hitch': say('Tow it to the garage. It cuts the corners!'); break
      case 'adrift': {
        const p = e.jeep!
        this.puffs.burst(p.x, 1.4, p.z, [WHITE, PAINTS[p.index], 0x8f949c], 16, 0.24, 7)
        sound('felled'); if (!quiet) this.view.shake(1)
        say(e.bill ? `${billed(e.bill)}. Hitch it up again` : 'The tow bar broke! Hitch it up again', true); break
      }
      case 'leave': say('Mended! Nobody was eaten'); break
      case 'done':
        this.puffs.burst(x, 2, z, [YELLOW, WHITE, 0x7fb85a, 0x3f7fb8], 40, 0.28, 11)
        this.ending = s.kind === 'tour' ? 4.6 : 2.8 // stay for the last car to go in, or the last lettuce to go down
        break
    }
  }
  /** Gives the last thing that was said time to be read before the next job. */
  private later(seconds: number) { const s = this.run; setTimeout(() => { if (this.run === s && this.mode === 'playing' && !s.done) this.brief() }, seconds * 1000) }

  private frame() {
    const now = performance.now(), raw = (now - this.last) / 1000, dt = Math.min(0.1, raw)
    this.last = now
    if (this.input.consume('mute')) this.mute()
    if (this.input.consume('pause') && (this.mode === 'playing' || this.mode === 'paused')) this.pause()
    if (this.mode === 'paused' || document.hidden) return
    if (this.input.consume('lights') && this.mode === 'playing') { this.lights(!this.beams.visible); this.sound?.play('tap') }
    if (this.input.consume('reset') && this.mode === 'playing') { this.run.recover(); this.view.update(this.run.vehicle, this.run.vehicle.position, 0, 0, true) }
    const s = this.run, v = s.vehicle
    this.time += dt; this.accumulator += dt
    while (this.accumulator >= STEP) {
      this.input.update(STEP, v.yaw)
      if (this.bot) { const input = this.bot.input(STEP); this.honked = !!input.horn; s.step(STEP, input) } else s.step(STEP, this.input)
      this.accumulator -= STEP
    }
    for (const e of s.events.splice(0)) this.react(e)

    this.truck.update(v, this.accumulator / STEP, dt, s.stack.slice(0, this.shown), this.time)
    this.beams.position.set(this.truck.root.position.x, 0, this.truck.root.position.z); this.beams.rotation.y = v.yaw
    this.scenery!.update(dt)
    s.traffic.movers.forEach((m, i) => this.traffic[i].update(m, dt))
    s.jeeps.forEach((p, i) => this.jeeps[i].update(p, dt, this.time))
    const honking = !!(this.bot ? this.honked : this.input.horn) && !s.done
    this.critters!.update(s.herds, s.rex, s.noise, this.time, dt)
    this.honk.update(v.position.x, v.position.z, honking, dt)
    this.hitched()
    this.skids.update(v)
    this.smoke(dt)
    this.puffs.update(dt)
    const landed: Flight[] = []
    this.flights = this.flights.filter(f => {
      f.age += dt
      const t = Math.min(1, f.age / f.length), to = f.to()
      f.mesh.position.lerpVectors(f.from, to, t); f.mesh.position.y += Math.sin(Math.PI * t) * f.height
      f.mesh.rotation.set(f.spin * t * 0.7, f.spin * t, 0); f.mesh.scale.setScalar(f.size[0] + (f.size[1] - f.size[0]) * t)
      if (t < 1) return true
      f.mesh.removeFromParent(); landed.push(f); return false
    })
    for (const f of landed) f.done() // which may send it off again
    // Watch the eggs go in, the lettuces come out, or the tour car drive into the shed.
    const mended = s.jeeps.find(p => p.state === 'leaving'), door = [HATCHERY, GREENHOUSE].find(b => (s.busy || this.flying > 0) && Math.hypot(b.bay.x - v.position.x, b.bay.z - v.position.z) < 9)?.door
    this.view.look = mended ? { x: mended.x, y: 0, z: mended.z } : door && { x: door.x, y: 0, z: door.z }
    const at = this.truck.root.position
    this.view.update(v, at, dt, this.aside)
    const label = this.pointers.update(s, at, this.time, this.mode === 'playing')
    if (this.mode === 'playing') {
      this.sound?.update(v, this.input.throttle, this.input.horn)
      const p = label && new Vector3(label.x, 4, label.z).project(this.view.camera)
      this.ui.update(s, this.shown, p && { x: (p.x + 1) / 2 * this.canvas.clientWidth, y: (1 - p.y) / 2 * this.canvas.clientHeight, metres: label.metres })
      if (s.done && (this.ending -= dt) <= 0) this.finish()
    } else this.sound?.update(v, 0, false)
    if (this.mode === 'title' && s.done && (this.ending -= dt) <= 0) this.demo()
    this.draw()
    this.adapt(raw)
  }
  /** The bar between the truck and the jeep. */
  private hitched() {
    const s = this.run, p = s.jeep
    this.bar.visible = s.towing
    if (!p || !s.towing) return
    const h = hitchOf(s.vehicle), nx = p.x + Math.sin(p.yaw) * 2.3, nz = p.z + Math.cos(p.yaw) * 2.3, dx = h.x - nx, dz = h.z - nz
    this.bar.position.set((h.x + nx) / 2, 0.62, (h.z + nz) / 2); this.bar.rotation.y = Math.atan2(dx, dz); this.bar.scale.set(1, 1, Math.hypot(dx, dz))
  }
  private smoke(dt: number) {
    const v = this.run.vehicle, f = v.forward, wet = muddy(v.position.x, v.position.z)
    v.wheels.forEach((w, i) => {
      if (!w.grounded) return
      const { drag, splash = DUST } = w.surface as Soil, { x, z } = w.point
      if (drag > 2 && v.speed > 2 && Math.random() < dt * v.speed * Math.min(1, drag / 10)) this.puffs.add(x, 0.2, z, splash, 0.3 + Math.random() * 0.4, 0.8, v.velocity.x * 0.1, 0.6, v.velocity.z * 0.1)
      if (drag > 30 && v.speed > 1.5 && Math.random() < dt * (12 + v.speed * 5)) { // mud goes everywhere
        const s = i % 2 ? 1 : -1, out = 2 + Math.random() * 4
        this.puffs.add(x, 0.3, z, Math.random() < 0.3 ? 0x86623f : MUCK, 0.16 + Math.random() * 0.24, 0.6, v.velocity.x * 0.35 + s * f.z * out, 2.5 + Math.random() * 3.5, v.velocity.z * 0.35 - s * f.x * out, 13)
      }
      if (w.skid > 0.25 && Math.random() < dt * 26) this.puffs.add(x, 0.25, z, drag > 2 ? splash : DUST, 0.32 + Math.random() * 0.4, 0.75, v.velocity.x * 0.18 + (i % 2 ? 1 : -1) * f.z * 0.6, 0.7, v.velocity.z * 0.18 - (i % 2 ? 1 : -1) * f.x * 0.6)
    })
    if (wet && v.speed > 1.5 && this.mode === 'playing') this.sound?.play('splat', Math.min(2, 0.6 + v.speed / 7))
    if (Math.random() < dt * (this.input.throttle && this.mode === 'playing' ? 9 : 2.5)) { // exhaust, from the stack behind the cab
      const x = v.position.x + f.x * 1.68 - f.z * 1.22, z = v.position.z + f.z * 1.68 + f.x * 1.22
      this.puffs.add(x, 3.3, z, 0x8d8a88, 0.2 + Math.random() * 0.14, 0.7, 0, 1.4, 0)
    }
    if (Math.random() < dt * 7 && Math.abs(VOLCANO.x - v.position.x) + Math.abs(VOLCANO.z - v.position.z) < 90) this.puffs.add(VOLCANO.x + Math.random() - 0.5, 7.6, VOLCANO.z + Math.random() - 0.5, Math.random() < 0.25 ? 0xffb04a : 0x8d8a88, 0.5 + Math.random() * 0.7, 2.4, 0.5, 1.9, -0.4)
    for (const p of this.run.jeeps) if ((p.state === 'parked' || p.state === 'towed') && Math.abs(p.x - v.position.x) + Math.abs(p.z - v.position.z) < 70 && Math.random() < dt * 5) // steam from under the bonnet
      this.puffs.add(p.x + Math.sin(p.yaw) * 1.5, 1.7, p.z + Math.cos(p.yaw) * 1.5, WHITE, 0.3 + Math.random() * 0.3, 1.3, (Math.random() - 0.5) * 0.6, 1.5, -0.3)
  }
  private draw() { this.light.follow(this.view.focus, this.view.reach); this.renderer.render(this.scene, this.view.camera) }
  /** Lowers the resolution, a step at a time, if the device can't keep up. */
  private adapt(raw: number) {
    this.slow = raw > 0.2 ? this.slow : this.slow * 0.98 + raw * 0.02
    if (this.slow > 1 / 45 && this.ratio > 1) { this.ratio = Math.max(1, this.ratio - 0.25); this.slow = 1 / 60; this.renderer.setPixelRatio(this.ratio); this.draw() } // not resize(), which makes the camera jump
  }
  /** For development and artwork: puts this many things on board. */
  boxes(n: number, kind: Item['kind'] = 'egg') { this.run.stack = Array.from({ length: Math.min(CAPACITY, n) }, (_, look) => ({ kind, look })); this.run.vehicle.setBoxes(n); this.shown = this.run.onboard }
  dispose() { this.controller.abort(); this.renderer.setAnimationLoop(null); this.input.dispose(); this.sound?.dispose(); if (this.scenery) dispose(this.scenery.root); this.renderer.dispose(); this.ui.root.remove() }
}
