import { Group, Mesh, MeshBasicMaterial } from 'three'
import type { BufferGeometry, Object3D } from 'three'
import type { Item } from './game/Shift'
import { KINDS } from './game/Traffic'
import type { Kind, Mover } from './game/Traffic'
import type { Jeep } from './game/Tow'
import { clamp, CAPACITY, TUNING } from './game/Vehicle'
import type { Vehicle } from './game/Vehicle'
import { Batch, flat, shade } from './world/Shapes'

const RED = 0xdf3b30
export const DARK = 0x26272d, STEEL = 0x8f949c, CREAM = 0xf3ead6, GLASS = 0x2c3f4d
/** How far the bed and cab stand above the chassis (m), and the underside of the bed in the body's own frame. */
const RAISE = 0.4, UNDER = 0.85, WHEEL = 0.52
export const paint = flat() // shared by everything that moves
/** Moving things are lifted and warmed at night, so the truck and its boxes still stand out. */
export const vehicleMood = (glow: number) => { paint.color.setRGB(1 + glow * 2.4, 1 + glow * 1.5, 1 + glow * 0.5) }
const lamps = { head: new MeshBasicMaterial({ color: 0xfff2cf }), tail: new MeshBasicMaterial({ color: 0x7a1d1a }) }
export const solid = (b: Batch) => b.mesh(paint)

export function wheel(r: number, w: number, hub: number) {
  const b = new Batch()
  b.cylinder(DARK, r, w, { x: -w / 2, rz: -Math.PI / 2 }, 14).cylinder(hub, r * 0.55, w + 0.05, { x: -w / 2 - 0.025, rz: -Math.PI / 2 }, 8).box(STEEL, w + 0.08, r * 0.9, 0.12, { y: -r * 0.45 })
  return b.geometry()
}
/** Where each thing sits on the bed: [x, y, z, size, turn]. */
const SLOTS: Record<Item['kind'], [number, number, number, number, number][]> = {
  egg: [[-0.66, 1.12, -2.85, 1.28, 0.2], [0.64, 1.12, -2.3, 1.28, 1.3], [-0.66, 1.12, -1.35, 1.28, 2.6], [0.66, 1.12, -0.75, 1.28, 0.9], [-0.6, 1.12, 0.25, 1.28, 3.3]],
  lettuce: [[0.55, 1.12, -2.55, 1.75, 0.2], [-0.55, 1.12, -1.15, 1.75, 1.4], [0.55, 1.12, 0.2, 1.7, 2.2], [-0.62, 1.12, -2.9, 1.5, 3], [0.1, 1.95, -1.2, 1.7, 0.6]],
}
const LAYER = { egg: [0, 0, 0, 0, 0], lettuce: [0, 0, 0, 0, 1] }
const slotOf = (i: number, kind: Item['kind']) => SLOTS[kind][clamp(i, 0, CAPACITY - 1)]
export const boxSize = (i: number, kind: Item['kind']) => slotOf(i, kind)[3]

/** Shell and spots. */
export const EGGS: [number, number][] = [[0xfff3d6, 0x2f8f8a], [0xbfe3ea, 0x3f7fb8], [0xf9cdb8, 0xd9684a], [0xf6e08a, 0xb9853a], [0xdccdf0, 0x8a5cc9]]
export const LEAVES = [0x8fcf4a, 0xa6d957, 0x7fc255, 0x9ccc3f, 0xb4e06a]
const items = new Map<string, BufferGeometry>()

/** `w` across, and a third taller than that. */
export function egg(b: Batch, look: number, w: number) {
  const [shell, spot] = EGGS[look], r = w / 2
  b.blob(shell, r, { y: r * 1.26, sy: 1.3 }, 2)
  for (let i = 0; i < 16; i++) { // painted on, more of them towards the top, where they can be seen
    const u = 0.98 - i / 12, a = i * 2.4 + look, q = Math.sqrt(1 - u * u), n = Math.hypot(q, u / 1.3), k = 0.12 + (i * 7 % 5) * 0.03
    b.cylinder(spot, r * k, r * 0.05, { x: Math.sin(a) * q * r * 0.97, y: r * 1.26 + u * r * 1.26, z: Math.cos(a) * q * r * 0.97, ry: a, rx: Math.acos(u / 1.3 / n) }, 8)
  }
}
/** A lettuce the size of an armchair. */
function lettuce(b: Batch, look: number, w: number) {
  const c = LEAVES[look], r = w / 2
  b.blob(shade(c, 1.12), r * 0.62, { y: r * 0.7 })
  for (let i = 0; i < 15; i++) { const ring = i < 8 ? 0 : 1, a = i * (ring ? 0.9 : Math.PI / 4) + look, d = r * (ring ? 0.42 : 0.66); b.blob(shade(c, (ring ? 1.02 : 0.78) + (i % 3) * 0.09), r * (ring ? 0.42 : 0.46), { x: Math.cos(a) * d, y: r * (ring ? 0.86 : 0.45), z: Math.sin(a) * d, sx: 0.5, sy: 0.95, ry: -a, rz: ring ? -0.35 : -0.75 }) }
  for (let i = 0; i < 5; i++) b.box(shade(c, 1.35), r * 0.05, r * 0.05, r * 0.5, { y: r * 1.27, ry: i * 1.26 + look, x: Math.sin(i * 1.26 + look) * r * 0.2, z: Math.cos(i * 1.26 + look) * r * 0.2, rx: 0.35 })
}
function itemGeometry({ kind, look }: Item, size: number) {
  const key = `${kind}${look},${size}`
  let g = items.get(key)
  if (!g) { const b = new Batch(); (kind === 'egg' ? egg : lettuce)(b, look, size); items.set(key, g = b.geometry()) }
  return g
}
/** An egg or a lettuce, `size` across. */
export function itemMesh(item: Item, size: number) {
  const m = new Mesh(itemGeometry(item, size), paint)
  m.castShadow = m.receiveShadow = true
  return m
}

export class Truck {
  readonly root = new Group()
  private body = new Group()
  private wheels: Object3D[] = []
  private boxes: Mesh[]
  private beacons: Mesh
  private head: Mesh
  private tail: Mesh
  private spin = 0
  /** Extra lean of each layer of boxes (rad) and its speed: each follows the one below. */
  private stack = [0, 0, 0]
  private rate = [0, 0, 0]

  constructor() {
    const base = new Batch(), b = new Batch(), head = new Batch(), tail = new Batch(), lift = -0.92
    // Chassis: stays with the wheels while the body sways above it.
    base.box(DARK, 0.3, 0.16, 0.7, { y: 0.45, z: -3.8 }).box(DARK, 1.5, 0.3, 7, { y: 0.45 }).box(DARK, 2.7, 0.34, 0.3, { y: 0.4, z: 3.55 }).box(STEEL, 0.5, 0.45, 1.2, { x: 1.1, y: 0.35, z: 0.2 }).box(STEEL, 0.5, 0.45, 1.2, { x: -1.1, y: 0.35, z: 0.2 })
    // Bed: planks, side rails and a headboard.
    b.box(0x9b3029, 2.9, 0.22, 5.3, { y: 0.85, z: -1.1 })
    for (let i = 0; i < 9; i++) b.box(shade(0x9a7550, 0.9 + (i % 3) * 0.08), 0.29, 0.06, 5.1, { x: -1.24 + i * 0.31, y: 1.06, z: -1.1 })
    for (const s of [-1, 1]) {
      b.box(RED, 0.12, 0.5, 5.3, { x: s * 1.44, y: 1.05, z: -1.1 }).box(shade(RED, 0.72), 0.16, 0.08, 5.3, { x: s * 1.44, y: 1.55, z: -1.1 })
      for (let i = 0; i < 5; i++) b.box(shade(RED, 0.72), 0.17, 0.5, 0.14, { x: s * 1.45, y: 1.05, z: -3.6 + i * 1.25 })
    }
    b.box(RED, 2.9, 0.5, 0.12, { y: 1.05, z: -3.7 }).box(CREAM, 1.6, 0.26, 0.06, { y: 1.16, z: -3.78 })
    b.box(shade(RED, 0.8), 2.9, 1.5, 0.14, { y: 1.05, z: 1.5 })
    // Cab: a fat, round-shouldered box with a big windscreen.
    b.taper(RED, 2.94, 1.15, 2.1, 2.94, 2.1, { y: 0.7, z: 2.68 }).taper(GLASS, 2.84, 0.78, 2.1, 2.5, 1.0, { y: 1.85, z: 2.58 })
    b.taper(0x7fa3b0, 2.3, 0.64, 2.14, 2.06, 1.16, { y: 1.93, z: 2.62 }) // sky in the windscreen
    b.taper(RED, 2.58, 0.24, 1.24, 2.4, 1.02, { y: 2.6, z: 2.42 }).box(CREAM, 0.5, 0.03, 0.96, { y: 2.83, z: 2.42 }).box(CREAM, 2.96, 0.16, 2.12, { y: 1.5, z: 2.68 })
    for (const s of [-1, 1]) {
      b.box(RED, 0.12, 0.85, 0.12, { x: s * 1.32, y: 1.84, z: 3.52, rx: -0.6 }).box(RED, 0.12, 0.85, 0.12, { x: s * 1.3, y: 1.84, z: 1.75 })
      b.box(DARK, 0.4, 0.07, 0.07, { x: s * 1.62, y: 2.1, z: 3.3 }).box(DARK, 0.1, 0.5, 0.34, { x: s * 1.78, y: 1.8, z: 3.3 })
      head.box(0xffffff, 0.5, 0.3, 0.1, { x: s * 1.02, y: 0.98, z: 3.72 })
      tail.box(0xffffff, 0.42, 0.18, 0.08, { x: s * 1.15, y: 0.88, z: -3.78 })
    }
    b.box(DARK, 1.3, 0.42, 0.08, { y: 0.88, z: 3.73 }).cylinder(STEEL, 0.13, 2.1, { x: -1.22, y: 1.1, z: 1.68 }, 8).cylinder(DARK, 0.16, 0.2, { x: -1.22, y: 3.2, z: 1.68 }, 8)
    b.box(DARK, 1.5, 0.08, 0.34, { y: 2.84, z: 2.08 })
    b.box(DARK, 2, RAISE, 6.6, { y: UNDER - RAISE, z: -0.2 }) // the frame, never taller than the bed's floor
    const lights = new Batch()
    for (const s of [-1, 1]) lights.cylinder(0xff9d2e, 0.17, 0.2, { x: s * 0.55, y: 2.92, z: 2.08 }, 8)
    this.beacons = lights.mesh(new MeshBasicMaterial({ vertexColors: true }), false)
    this.head = head.mesh(lamps.head.clone(), false); this.tail = tail.mesh(lamps.tail.clone(), false)
    this.boxes = SLOTS.egg.map(() => new Mesh(undefined, paint))
    for (const m of this.boxes) m.castShadow = m.receiveShadow = true
    this.body.add(solid(b), this.head, this.tail, this.beacons, ...this.boxes)
    const chassis = solid(base), g = wheel(WHEEL, 0.44, CREAM)
    this.wheels = [[-1, TUNING.rearAxle], [1, TUNING.rearAxle], [-1, TUNING.frontAxle], [1, TUNING.frontAxle]].map(([s, z]) => {
      const pivot = new Group(), m = new Mesh(g, paint)
      m.castShadow = true; pivot.add(m); pivot.position.set(s * TUNING.wheelX, 0, z); return pivot
    })
    chassis.position.y = lift; this.body.position.y = lift + RAISE
    this.root.add(chassis, this.body, ...this.wheels)
  }
  /** World position of a box slot, for boxes hopping on and off. */
  slot(i: number, kind: Item['kind']) {
    const [x, y, z] = slotOf(i, kind)
    this.root.updateMatrixWorld()
    return this.body.localToWorld(this.root.position.clone().set(x, y, z))
  }
  /** Headlamps on or off. */
  lights(on: boolean) { (this.head.material as MeshBasicMaterial).color.set(on ? 0xfff2cf : 0x8f8b80) }
  /**
   * The highest a wheel's middle can be drawn: just under the bed as it leans. A hard sway would carry the wheels up through
   * the planks, so past this they sink into the road instead, which can't be seen from above. See "wheels" in tests/sim.test.mjs.
   */
  private ceiling(x: number) {
    const a = this.body.rotation.z, low = x - Math.sign(a) * 0.25 // the edge of the tyre that the bed comes down on
    return this.body.position.y + UNDER * Math.cos(a) + (low + UNDER * Math.sin(a)) * Math.tan(a) - WHEEL - 0.02
  }
  update(v: Vehicle, alpha: number, dt: number, load: Item[], time: number) {
    const { position, rotation } = v.interpolated(alpha)
    this.root.position.copy(position); this.root.quaternion.copy(rotation)
    this.body.rotation.z = v.roll - v.lean
    this.stack.forEach((_, i) => { // each layer chases the one below: further, and a little later
      const goal = (i ? this.stack[i - 1] : 0) + v.lean * 0.3
      this.rate[i] += ((goal - this.stack[i]) * 90 - this.rate[i] * 7) * dt
      this.stack[i] += this.rate[i] * dt
    })
    this.boxes.forEach((m, i) => {
      m.visible = i < load.length
      if (!m.visible) return
      const { kind } = load[i], [x, y, z, size, turn] = SLOTS[kind][i], layer = LAYER[kind][i], tilt = this.stack[layer], rolls = kind === 'egg'
      m.geometry = itemGeometry(load[i], size)
      // Eggs rock where they stand. Lettuces slide about.
      m.position.set(x + Math.sin(tilt) * (0.5 + layer * 1.1), y, z)
      m.rotation.set(0, turn, -tilt * (rolls ? 1.5 : 0.8))
    })
    this.spin += v.signedSpeed * dt / WHEEL
    this.wheels.forEach((w, i) => {
      w.position.y = Math.min(v.wheels[i].mount.y - v.wheels[i].length + 0.09, this.ceiling(w.position.x))
      w.rotation.set(0, i > 1 ? -v.steerAngle : 0, 0); w.children[0].rotation.x = this.spin
    })
    ;(this.tail.material as MeshBasicMaterial).color.set(v.reversing ? 0xffffff : v.braking ? 0xff4a3a : 0x7a1d1a)
    ;(this.beacons.material as MeshBasicMaterial).color.setScalar(v.boxes === CAPACITY || v.reversing ? 0.55 + 0.6 * Math.max(0, Math.sin(time * 9)) : 0.6)
  }
}

/** Somebody on holiday, from the seat up: [shirt, hat]. */
const TOURISTS: [number, number][] = [[0xe5583a, 0xf6e08a], [0x3f7fb8, 0xfff6e4], [0xf0a24a, 0x3f9a5f], [0x8a5cc9, 0xf6e08a], [0x4a9a52, 0xe5583a], [0xf08fae, 0xfff6e4]]
function tourist(b: Batch, i: number, x: number, y: number, z: number) {
  const [shirt, hat] = TOURISTS[i % TOURISTS.length], skin = [0xf0c9a4, 0x9a6a48, 0xd9a47a][i % 3]
  b.taper(shirt, 0.52, 0.62, 0.4, 0.44, 0.32, { x, y, z }).blob(skin, 0.23, { x, y: y + 0.82, z }).cylinder(hat, 0.36, 0.05, { x, y: y + 0.92, z }, 10).cylinder(hat, 0.22, 0.2, { x, y: y + 0.95, z }, 9, 0.17)
}
/** Zigzags along both sides, `l` long: every tour vehicle has them. */
function zigzag(b: Batch, colour: number, x: number, y: number, l: number, h = 0.34) {
  const n = Math.round(l / 0.5)
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) b.box(colour, 0.05, 0.14, Math.hypot(l / n, h) + 0.06, { x: s * x, y: y + h / 2, z: -l / 2 + (i + 0.5) * l / n, rx: (i % 2 ? 1 : -1) * Math.atan2(h, l / n) })
}
/** A tour car facing +z, without its wheels, with its roof open and everybody standing up. */
export function jeep(b: Batch, c: number, bonnet = true) {
  b.box(DARK, 1.5, 0.3, 4.3, { y: 0.45 }).box(DARK, 2.05, 0.26, 0.3, { y: 0.5, z: 2.28 }).box(DARK, 2.05, 0.26, 0.3, { y: 0.5, z: -2.28 })
  b.box(CREAM, 2, 0.72, 4.5, { y: 0.62 }).box(c, 2.06, 0.2, 4.54, { y: 0.55 }); zigzag(b, c, 1.02, 0.84, 4.3)
  if (bonnet) b.taper(c, 1.9, 0.2, 1.45, 1.7, 1.3, { y: 1.34, z: 1.45 }).box(CREAM, 0.3, 0.04, 1.3, { y: 1.53, z: 1.45 })
  else b.box(0x4a4d55, 1.5, 0.12, 1.3, { y: 1.3, z: 1.45 }).box(STEEL, 0.7, 0.24, 0.8, { y: 1.36, z: 1.4 }).cylinder(0xd9493a, 0.2, 0.14, { x: 0.5, y: 1.4, z: 1.75 }, 8).box(0x3f7fb8, 0.36, 0.2, 0.3, { x: -0.52, y: 1.4, z: 1.1 })
  b.taper(GLASS, 1.92, 0.72, 0.5, 1.7, 0.12, { y: 1.34, z: 0.55 }).box(DARK, 1.8, 0.14, 2.6, { y: 1.3, z: -0.85 })
  for (const s of [-1, 1]) { b.box(c, 0.12, 0.8, 0.12, { x: s * 0.9, y: 1.3, z: 0.35 }).box(c, 0.12, 0.8, 0.12, { x: s * 0.9, y: 1.3, z: -2.1 }).box(c, 0.14, 0.14, 2.6, { x: s * 0.9, y: 2.06, z: -0.88 }).box(0xfff2cf, 0.34, 0.26, 0.08, { x: s * 0.7, y: 0.92, z: 2.28 }) }
  for (const z of [0.38, -2.1]) b.box(c, 1.9, 0.14, 0.14, { y: 2.06, z })
  for (let i = 0; i < 4; i++) tourist(b, i + (c & 3), i % 2 ? 0.42 : -0.42, 1.42, i < 2 ? -0.35 : -1.45)
  return b
}
/** The wheels of a tour car: [side, z, radius, width]. */
const TYRES: [number, number, number, number][] = [[-1, -1.45, 0.5, 0.4], [1, -1.45, 0.5, 0.4], [-1, 1.45, 0.5, 0.4], [1, 1.45, 0.5, 0.4]]
export const PAINTS = [0xe5583a, 0x3f9a5f, 0xf0a02e, 0x3f7fb8]
/** A tour car that has stopped in a bad place: its bonnet is up until somebody comes for it. */
export class JeepModel {
  readonly root = new Group()
  private body = new Group()
  private lid: Mesh
  private wheels: Mesh[]
  constructor(p: Jeep) {
    const c = PAINTS[p.index]
    this.lid = solid(new Batch().taper(c, 1.9, 0.14, 1.45, 1.7, 1.3, { z: 0.72 }).box(CREAM, 0.3, 0.03, 1.3, { y: 0.13, z: 0.72 }))
    this.lid.position.set(0, 1.36, 0.76)
    this.wheels = TYRES.map(([s, z, r, w]) => { const m = new Mesh(wheel(r, w, CREAM), paint); m.position.set(s * 0.92, r, z); m.castShadow = true; return m })
    this.body.add(solid(jeep(new Batch(), c, false)), this.lid); this.root.add(this.body, ...this.wheels)
  }
  update(p: Jeep, dt: number, time: number) {
    this.root.position.set(p.x, 0, p.z); this.root.rotation.y = p.yaw
    this.body.rotation.z = -p.roll; this.body.position.y = p.state === 'leaving' ? Math.abs(Math.sin(time * 30)) * 0.05 : 0
    this.lid.rotation.x += ((p.state === 'parked' || p.state === 'adrift' ? -0.95 : 0) - this.lid.rotation.x) * Math.min(1, dt * 9)
    this.wheels.forEach((m, i) => { m.rotation.x = p.rolled / TYRES[i][2] })
  }
}

type Build = (b: Batch, colour: number) => void
const BODIES: Record<Exclude<Kind, 'train'>, Build> = {
  digger(b, c) { // somebody has found something
    for (const s of [-1, 1]) { b.box(DARK, 0.62, 0.8, 4, { x: s * 0.98, z: -1.1 }); for (let i = 0; i < 4; i++) b.cylinder(STEEL, 0.28, 0.66, { x: s * 0.98 - 0.33, y: 0.4, z: -2.5 + i * 0.94, rz: -Math.PI / 2 }, 9) }
    b.box(c, 2.3, 0.95, 3, { y: 0.9, z: -1.5 }).box(shade(c, 0.8), 2.4, 0.5, 1, { y: 1.1, z: -2.9 }).taper(GLASS, 1.05, 1.05, 1.4, 0.95, 1.2, { x: -0.55, y: 1.8, z: -0.8 }).box(c, 1.15, 0.12, 1.5, { x: -0.55, y: 2.85, z: -0.8 })
    b.box(c, 0.4, 0.45, 3.1, { x: 0.5, y: 2.1, z: 0.6, rx: -0.45 }).box(shade(c, 0.85), 0.36, 0.4, 2, { x: 0.5, y: 1.95, z: 2.75, rx: 0.75 }).taper(STEEL, 1.1, 0.7, 0.9, 1.3, 1.15, { x: 0.5, y: 0.5, z: 3.2 })
    b.cylinder(CREAM, 0.13, 1.5, { x: -0.15, y: 1.25, z: 3.25, rz: -1.35 }, 7); for (const [u, v] of [[-0.2, 3.08], [-0.2, 3.42], [1.3, 3.08], [1.3, 3.42]]) b.blob(CREAM, 0.24, { x: u, y: u < 0 ? 1.25 : 1.58, z: v }) // a bone
  },
  bus(b, c) {
    b.box(c, 2.5, 1.35, 8.1, { y: 0.55 }).box(0x3f9a5f, 2.56, 0.26, 8.14, { y: 0.6 }); zigzag(b, 0x3f9a5f, 1.27, 1.05, 7.6, 0.44)
    b.taper(GLASS, 2.4, 0.85, 1.4, 2.2, 0.8, { y: 1.9, z: 3.1 }).box(0x3f9a5f, 2.4, 0.14, 1.5, { y: 2.72, z: 2.95 }).box(DARK, 2.2, 0.08, 6, { y: 1.88, z: -0.9 })
    for (const s of [-1, 1]) b.box(0x3f9a5f, 0.12, 0.34, 6.4, { x: s * 1.2, y: 1.9, z: -0.85 }); b.box(0x3f9a5f, 2.5, 0.34, 0.12, { y: 1.9, z: -4 })
    for (let i = 0; i < 10; i++) if (i !== 3) tourist(b, i * 5 + 1, i % 2 ? 0.6 : -0.6, 1.95, 1.6 - Math.floor(i / 2) * 1.22) // one of them got off
  },
  rover(b, c) {
    b.box(c, 2, 0.75, 4.2, { y: 0.5 }).box(CREAM, 1.9, 0.75, 2.1, { y: 1.25, z: -0.95 }).taper(GLASS, 1.92, 0.62, 2.3, 1.75, 1.95, { y: 1.3, z: -0.85 }).box(CREAM, 1.8, 0.1, 2.3, { y: 1.95, z: -0.95 }).box(shade(c, 0.8), 1.3, 0.06, 1.2, { y: 1.26, z: 1.3 })
    b.cylinder(DARK, 0.42, 0.2, { y: 1.3, z: 1.25 }, 12).box(STEEL, 2.05, 0.2, 0.16, { y: 0.45, z: 2.15 }).box(STEEL, 2.05, 0.2, 0.16, { y: 0.45, z: -2.15 })
    for (const x of [-0.6, 0, 0.6]) b.box(DARK, 0.06, 0.05, 2.1, { x, y: 2.05, z: -0.95 }) // a roof rack, with a very big net
    b.cylinder(0xb98a57, 0.06, 2.6, { x: 0.35, y: 2.16, z: -2.1, rx: Math.PI / 2 }, 6).cylinder(0xfff6e4, 0.62, 0.05, { x: 0.35, y: 2.12, z: 0.5 }, 12)
  },
  quad(b, c) { // with a ranger in a big hat
    b.box(c, 0.9, 0.4, 2.1, { y: 0.55 }).box(DARK, 0.6, 0.16, 1, { y: 0.95, z: -0.3 }).box(c, 1.6, 0.1, 0.65, { y: 0.85, z: 0.85 }).box(c, 1.6, 0.1, 0.7, { y: 0.85, z: -0.85 }).box(DARK, 1.1, 0.08, 0.08, { y: 1.25, z: 0.5 }).box(STEEL, 1.1, 0.08, 0.6, { y: 1, z: -1 })
    b.taper(0xc9a86a, 0.75, 0.8, 0.5, 0.6, 0.45, { y: 1.1, z: -0.3 }).blob(0x9a6a48, 0.27, { y: 2.1, z: -0.25 }).cylinder(0x7d5d43, 0.58, 0.06, { y: 2.22, z: -0.25 }, 12).cylinder(0x7d5d43, 0.32, 0.26, { y: 2.26, z: -0.25 }, 10, 0.24)
    for (const s of [-1, 1]) b.box(0xc9a86a, 0.18, 0.18, 0.8, { x: s * 0.42, y: 1.45, z: 0.1, rx: 0.35 })
  },
  ices(b, c) {
    b.box(CREAM, 2.2, 1.5, 5, { y: 0.5 }).box(c, 2.26, 0.55, 5.06, { y: 0.5 }).box(CREAM, 2.1, 0.9, 3.5, { y: 2, z: -0.7 }).taper(GLASS, 2, 0.8, 1.5, 1.8, 0.7, { y: 2, z: 1.55 }).box(c, 2.2, 0.12, 3.9, { y: 2.9, z: -0.6 })
    for (const s of [-1, 1]) b.box(DARK, 0.06, 0.7, 1.7, { x: s * 1.08, y: 2.05, z: -0.8 }).box(s > 0 ? c : CREAM, 0.6, 0.06, 1.9, { x: s * 1.3, y: 2.78, z: -0.8, rz: -s * 0.35 })
    b.cone(0xd9a05a, 0.5, 1.5, { y: 4.5, z: -0.7, rx: Math.PI }, 9).blob(CREAM, 0.62, { y: 4.6, z: -0.7 }).blob(c, 0.44, { y: 5.05, z: -0.7 }).box(0x7d4a2c, 0.14, 0.7, 0.14, { x: 0.3, y: 4.9, z: -0.7, rz: -0.5 })
  },
}
const TUG = 3.1, CART = -1.9 // metres ahead of the middle of the land train: its engine, and its carriage
/** The other vehicles: oversized, and they sway too. */
export class TrafficModel {
  readonly root = new Group()
  private body = new Group()
  private wheels: Mesh[] = []
  private brakes: Mesh
  /** The land train's engine and carriage, each following the lane by itself: how far ahead of the middle, and half its wheelbase. */
  private cars: { m: Group; ahead: number; half: number }[] = []
  private rolled = 0
  constructor(m: Mover) {
    const { length, width, axle } = KINDS[m.kind], head = new Batch(), tail = new Batch()
    const add = (to: Group, x: number, z: number, r: number, w = 0.34, hub = STEEL) => { const o = new Mesh(wheel(r, w, hub), paint); o.position.set(x, r, z); o.castShadow = true; o.userData.r = r; this.wheels.push(o); to.add(o) }
    const lights = (w: number, l: number, y = 0.75) => { for (const s of [-1, 1]) { head.box(0xffffff, 0.42, 0.24, 0.08, { x: s * (w / 2 - 0.36), y, z: l / 2 + 0.02 }); tail.box(0xffffff, 0.34, 0.2, 0.08, { x: s * (w / 2 - 0.3), y, z: -l / 2 - 0.02 }) } }
    if (m.kind === 'train') {
      const tug = new Group(), cart = new Group(), t = new Batch(), b = new Batch(), c = m.colour
      // The engine has a face, three horns and a driver who has heard all the jokes.
      t.box(DARK, 1.7, 0.3, 3.5, { y: 0.4 }).box(c, 1.9, 0.9, 3.4, { y: 0.6 }).box(CREAM, 1.94, 0.2, 3.44, { y: 0.62 }).blob(c, 0.95, { y: 1.35, z: 1.35, sz: 0.85, sy: 0.75 }, 2).cylinder(0xf0a24a, 1.25, 0.16, { y: 1.75, z: 0.55, rx: 1.15 }, 13).box(DARK, 1.6, 0.1, 1.5, { y: 1.5, z: -0.7 })
      for (const s of [-1, 1]) t.cone(CREAM, 0.15, 1.1, { x: s * 0.42, y: 1.95, z: 1, rx: 0.9 }, 7).blob(CREAM, 0.17, { x: s * 0.55, y: 1.72, z: 1.7 }).blob(DARK, 0.1, { x: s * 0.6, y: 1.76, z: 1.82 }, 0).box(c, 0.1, 1.5, 0.1, { x: s * 0.85, y: 1.4, z: -1.5 })
      t.cone(CREAM, 0.13, 0.5, { y: 1.75, z: 1.95, rx: 0.7 }, 6); tourist(t, 3, 0, 1.5, -0.6)
      tug.add(solid(t)); for (const s of [-1, 1]) for (const z of [-1, 1]) add(tug, s * 0.86, z, 0.42, 0.34, CREAM)
      b.box(DARK, 0.14, 0.14, 1.5, { y: 0.6, z: 2.9 }).box(c, 2.2, 0.8, 4.7, { y: 0.55 }).box(CREAM, 2.24, 0.2, 4.74, { y: 0.6 }).box(DARK, 2, 0.06, 4.5, { y: 1.34 })
      for (const s of [-1, 1]) for (const z of [-2.2, 2.2]) b.box(CREAM, 0.1, 1.7, 0.1, { x: s * 1, y: 1.3, z })
      for (let i = 0; i < 6; i++) tourist(b, i * 7 + 2, i % 2 ? 0.52 : -0.52, 1.36, 1.5 - Math.floor(i / 2) * 1.5)
      for (let i = 0; i < 5; i++) if (i % 2 === 0) b.box(i % 4 ? CREAM : c, 2.3, 0.08, 0.62, { y: 2.95, z: -2 + i }) // slats, or nobody would see the pterosaurs
      for (const s of [-1, 1]) b.box(CREAM, 0.1, 0.1, 4.7, { x: s * 1.05, y: 2.94 })
      cart.add(solid(b)); for (const s of [-1, 1]) for (const z of [-1.4, 1.4]) add(cart, s * 1, z, 0.42)
      this.cars.push({ m: tug, ahead: TUG, half: 1 }, { m: cart, ahead: CART, half: 1.6 }); this.root.add(tug, cart)
      for (const s of [-1, 1]) tail.box(0xffffff, 0.3, 0.2, 0.08, { x: s * 0.8, y: 1, z: -2.4 })
      this.brakes = tail.mesh(lamps.tail.clone(), false); cart.add(this.brakes); return
    }
    const b = new Batch()
    BODIES[m.kind](b, m.colour)
    if (m.kind !== 'digger') { lights(width, length, m.kind === 'quad' ? 0.6 : 0.75); for (const s of [-1, 1]) for (const z of [-axle, axle]) add(this.root, s * (width / 2 - 0.2), z, m.kind === 'bus' ? 0.5 : 0.42) }
    this.body.add(solid(b)); this.root.add(this.body)
    this.brakes = tail.mesh(lamps.tail.clone(), false)
    this.body.add(head.mesh(lamps.head, false), this.brakes)
  }
  update(m: Mover, dt: number) {
    if (this.cars.length) for (const c of this.cars) {
      const a = m.path.at(m.s + c.ahead - c.half), b = m.path.at(m.s + c.ahead + c.half)
      c.m.position.set((a.x + b.x) / 2, 0, (a.z + b.z) / 2); c.m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z)
    } else { this.root.position.set(m.x, 0, m.z); this.root.rotation.y = m.yaw; this.body.rotation.z = -m.lean }
    this.rolled += m.v * dt
    for (const w of this.wheels) w.rotation.x = this.rolled / w.userData.r
    ;(this.brakes.material as MeshBasicMaterial).color.set(m.v < 0.3 ? 0xff4a3a : 0x7a1d1a)
  }
}
