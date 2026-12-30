import { centre, GARAGE, HOMES, room, roomy, WALLS } from '../world/Park'
import type { Park, Point, Pose, Thing } from '../world/Park'
import { apart, clamp, closestOnSegments } from './Vehicle'
import type { Vehicle, Wall } from './Vehicle'

export const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
/** The hitch is this far behind the middle of the truck, and the middle of the jeep this far behind the hitch (m). */
export const HITCH = 4.1, BAR = 4.4
const FOLD = 1.25 // the furthest the jeep can fold round towards the side of the truck (rad)
const REACH = 1.3, THICK = 1.15 // half the length of a jeep without its round ends, and half its width (m)
export const RING = 3.4 // radius of the ring to stop in (m)
const RUN = HITCH + BAR // metres from the truck to a jeep straight behind it
const ahead = (p: Pose, d: number): Point => ({ x: p.x + Math.sin(p.yaw) * d, z: p.z + Math.cos(p.yaw) * d })
export function shape(p: Pose): Wall { const f = ahead(p, REACH), b = ahead(p, -REACH); return { x0: b.x, z0: b.z, x1: f.x, z1: f.z, r: THICK } }

/** parked: broken down, waiting to be hitched up. adrift: rolling to a stop after breaking loose. leaving: mended, and off into the garage. */
export type JeepState = 'parked' | 'towed' | 'adrift' | 'leaving' | 'home'

/** A broken jeep behind the truck. No forces, only geometry. */
export class Jeep implements Pose {
  x: number
  z: number
  yaw: number
  /** Roll (rad), positive to its left. */
  roll = 0
  state: JeepState = 'parked'
  /** Metres rolled, for its wheels. */
  rolled = 0
  readonly index: number
  private bar = BAR
  /** How far it can be folded round (rad): more than FOLD if it was hitched up from the side, until the truck has pulled it straight. */
  private bend = FOLD
  private age = 0
  private path: Point[] = []
  /** Where it broke loose, and where it is rolling to. */
  private drift: [from: Pose, to: Pose] = [HOMES[0], HOMES[0]]
  constructor(index: number) { this.index = index; const { x, z, yaw } = HOMES[index]; this.x = x; this.z = z; this.yaw = yaw }

  get wall() { return shape(this) }
  get solid() { return this.state === 'parked' }
  /** Where to stop the truck to hitch up. */
  get ring(): Point { return ahead(this, RUN) }
  /** True if the back of the truck is towards the jeep, or at least its side. */
  faces(v: Vehicle) {
    const dx = v.position.x - this.x, dz = v.position.z - this.z, d = Math.hypot(dx, dz) || 1, f = v.forward
    return (f.x * dx + f.z * dz) / d > -0.65
  }
  hitch(v: Vehicle) {
    const h = hitchOf(v)
    this.state = 'towed'; this.bar = Math.max(1, Math.hypot(h.x - this.x, h.z - this.z)); this.bend = Math.PI; this.follow(v, 0)
  }
  /** A trailer: the wheels keep their distance from the hitch and never slip sideways. */
  private follow(v: Vehicle, dt: number) {
    const h = hitchOf(v), old = this.yaw
    this.bar += clamp(BAR - this.bar, -4.5 * dt, 4.5 * dt)
    let yaw = Math.atan2(h.x - this.x, h.z - this.z)
    const fold = angle(yaw - v.yaw)
    this.bend = clamp(Math.abs(fold), FOLD, this.bend)
    if (Math.abs(fold) > this.bend) yaw = v.yaw + Math.sign(fold) * this.bend
    this.yaw = yaw; this.x = h.x - Math.sin(yaw) * this.bar; this.z = h.z - Math.cos(yaw) * this.bar; this.rolled += v.signedSpeed * dt
    if (dt) this.roll += (clamp(angle(yaw - old) / dt * v.speed * -0.025, -0.14, 0.14) - this.roll) * Math.min(1, dt * 5)
  }
  /**
   * One step behind the truck. Returns how hard the jeep hit something solid (m/s), after moving the truck back out of it,
   * and anything it knocked over.
   */
  tow(v: Vehicle, dt: number, park: Park): { hit: number; felled: Thing[] } {
    const before = { x: this.x, z: this.z, yaw: this.yaw }
    this.follow(v, dt)
    let hit = 0
    const felled: Thing[] = [], walls = park.wallsNear(this.x, this.z, 4)
    for (let pass = 0; pass < 3; pass++) {
      let clear = true
      for (const w of walls) {
        const part = shape(this), [a, b] = closestOnSegments(part.x0, part.z0, part.x1, part.z1, w.x0, w.z0, w.x1, w.z1)
        let nx = a[0] - b[0], nz = a[1] - b[1]
        const d = Math.hypot(nx, nz), depth = part.r + w.r - d
        if (depth <= 0) continue
        clear = false
        if (d > 1e-4) { nx /= d; nz /= d } else { const l = Math.hypot(this.x - b[0], this.z - b[1]) || 1; nx = (this.x - b[0]) / l; nz = (this.z - b[1]) / l }
        // How fast the part that touched was moving: with the jeep, and round its middle.
        const spin = angle(this.yaw - before.yaw) / dt, rx = a[0] - this.x, rz = a[1] - this.z
        hit = Math.max(hit, -(((this.x - before.x) / dt + spin * rz) * nx + ((this.z - before.z) / dt - spin * rx) * nz))
        // Swing it clear if the bar allows it; the truck gives way for the rest.
        this.x += nx * depth; this.z += nz * depth
        const h = hitchOf(v), l = Math.hypot(h.x - this.x, h.z - this.z) || 1, give = l - this.bar
        v.position.x -= (h.x - this.x) / l * give; v.position.z -= (h.z - this.z) / l * give
        this.yaw = Math.atan2(h.x - this.x, h.z - this.z)
        const into = v.velocity.x * nx + v.velocity.z * nz
        if (into < 0) { v.velocity.x -= nx * into; v.velocity.z -= nz * into; v.velocity.x *= 0.985; v.velocity.z *= 0.985 }
      }
      if (clear) break
    }
    for (const p of park.things) {
      if (p.down || Math.abs(p.x - this.x) > 4 || Math.abs(p.z - this.z) > 4 || apart(p.x, p.z, p.x, p.z, shape(this)) > p.r) continue
      const s = v.speed || 1
      p.down = true; p.dx = v.velocity.x / s; p.dz = v.velocity.z / s; felled.push(p)
      if (!p.soft) { v.velocity.x *= 0.6; v.velocity.z *= 0.6 }
    }
    return { hit, felled }
  }
  /** The bar breaks: it rolls to a clear spot near by. */
  breakLoose(v: Vehicle, park: Park) { this.drift = [{ x: this.x, z: this.z, yaw: this.yaw }, resting(this, v, park)]; this.state = 'adrift'; this.age = 0 }
  /** Puts it straight behind the truck, after the truck has been moved. */
  line(v: Vehicle) { const h = hitchOf(v); this.bar = BAR; this.yaw = v.yaw; this.x = h.x - Math.sin(v.yaw) * BAR; this.z = h.z - Math.cos(v.yaw) * BAR }
  /** Lets go outside the garage: it starts first time, and drives itself in. */
  leave() { const x = clamp(this.x, GARAGE.x0, GARAGE.x1); this.state = 'leaving'; this.age = 0; this.path = [{ x, z: 76.5 }, { x, z: 68.6 }] }

  step(dt: number) {
    this.age += dt
    if (this.state === 'adrift') {
      const t = Math.min(1, this.age / 1.1), k = t * (2 - t), [a, b] = this.drift
      this.x = a.x + (b.x - a.x) * k; this.z = a.z + (b.z - a.z) * k; this.yaw = a.yaw + angle(b.yaw - a.yaw) * k; this.roll = Math.sin(t * 14) * 0.12 * (1 - t)
      if (t === 1) { this.state = 'parked'; this.roll = 0 }
    }
    if (this.state !== 'leaving' || this.age < 0.9) return
    const aim = this.path[0]
    if (!aim) { this.state = 'home'; return }
    const turn = angle(Math.atan2(aim.x - this.x, aim.z - this.z) - this.yaw), speed = Math.abs(turn) > 0.5 ? 1.2 : 4
    this.yaw += clamp(turn, -2.4 * dt, 2.4 * dt); this.rolled += speed * dt
    this.x += Math.sin(this.yaw) * speed * dt; this.z += Math.cos(this.yaw) * speed * dt
    if (Math.hypot(aim.x - this.x, aim.z - this.z) < 1.3 || this.z < aim.z) this.path.shift()
  }
}
export function hitchOf(v: Vehicle): Point { const s = Math.sin(v.yaw), c = Math.cos(v.yaw); return { x: v.position.x - s * HITCH, z: v.position.z - c * HITCH } }

/** Can a jeep stand here, with room for the truck to get to its nose? */
export const fits = (p: Pose, walls: Wall[] = WALLS) => {
  const ring = ahead(p, RUN), w = shape(p)
  return room({ x: w.x0, z: w.z0 }, { x: w.x1, z: w.z1 }, walls) > w.r + 0.4 && room({ x: ring.x - 3, z: ring.z }, { x: ring.x + 3, z: ring.z }, walls) > 1 && room({ x: ring.x, z: ring.z - 3 }, { x: ring.x, z: ring.z + 3 }, walls) > 1 && room({ x: p.x, z: p.z }, ring, walls) > 1
}
/** The nearest place for a jeep to stand, clear of the truck, turned as little as possible. */
function resting(p: Pose, v: Vehicle, park: Park): Pose {
  const { x, z } = v.position, off = (q: Point) => Math.hypot(q.x - p.x, q.z - p.z)
  for (const q of roomy.map(centre).sort((a, b) => off(a) - off(b))) for (const yaw of [0, 1, 2, 3].map(k => k * Math.PI / 2).sort((a, b) => Math.abs(angle(a - p.yaw)) - Math.abs(angle(b - p.yaw)))) {
    const pose = { ...q, yaw }
    if (fits(pose, park.walls) && apart(x, z, x, z, shape(pose)) > 5) return pose
  }
  return { x: p.x, z: p.z, yaw: p.yaw }
}
