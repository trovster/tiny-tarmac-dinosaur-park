import type { Point } from '../world/Park'
import { apart, clamp } from './Vehicle'
import type { Vehicle, Wall } from './Vehicle'

/** Where each herd crosses: the middle of a road with open ground on both sides, and how far along the road that goes. The first ones are the nearest to the visitor centre. */
export const CROSSINGS: (Point & { along: 'x' | 'z'; reach: [from: number, to: number] })[] = [
  { x: 110, z: 140, along: 'z', reach: [-8, 8] }, { x: 80, z: 40, along: 'z', reach: [-12, 8] }, { x: 222, z: 120, along: 'x', reach: [-12, 12] },
  { x: 170, z: 34, along: 'z', reach: [-8, 12] }, { x: 218, z: 60, along: 'x', reach: [-12, 12] }, { x: 190, z: 140, along: 'z', reach: [-8, 8] },
]
/** Where they stand, along and across the lane (m): close enough together that there is no way through. */
const SLOTS: [number, number][] = [[0.3, 0], [-1.3, 1.7], [1.1, -1.9], [-0.7, -3.5], [1.5, 3.4], [2.9, 0.9], [-2.9, -0.9], [2.7, -3.3]]
export const HEAR = 24 // metres away that a horn makes them run
const HEDGE = 5 // metres from the middle of the road to the fence that they jump
const FIELD = 10.5 // and to where they graze
const WALK = 2.1, RUN = 7.5
export const SMALL = 0.62 // half the width of one (m)

export class Dino implements Point {
  x = 0; z = 0; yaw = 0; v = 0
  /** Height (m), while it jumps a fence. */
  y = 0
  goal: Point = { x: 0, z: 0 }
  /** Which side of the road it is grazing on. */
  side = 1
  /** Metres walked, for its legs. */
  steps = 0
  readonly pace: number
  readonly wall: Wall = { x0: 0, z0: 0, x1: 0, z1: 0, r: SMALL }
  constructor(pace: number) { this.pace = pace }
}

/**
 * A herd of little ones, up to the door handles of the truck.
 * graze: off the road. stand: walking on to the road, and stopping there. scatter: running for the nearest ferns.
 * No fence here was built with them in mind.
 */
export class Herd implements Point {
  readonly x: number
  readonly z: number
  readonly along: 'x' | 'z'
  readonly reach: [number, number]
  readonly dinos: Dino[]
  mode: 'graze' | 'stand' | 'scatter' = 'graze'
  private timer: number
  private random: () => number
  constructor(index: number, random: () => number) {
    const { x, z, along, reach } = CROSSINGS[index]
    this.x = x; this.z = z; this.along = along; this.reach = reach; this.random = random
    this.dinos = SLOTS.slice(0, 7 + index % 2).map(() => new Dino(0.8 + random() * 0.5))
    // Every other herd is already standing in the lane when the shift starts.
    if (index % 2) { this.send('graze'); this.timer = 3 + random() * 8 } else { this.send('stand'); this.timer = 60 }
    for (const s of this.dinos) { s.x = s.goal.x; s.z = s.goal.z; s.yaw = random() * 6; this.settle(s) }
  }
  private across(p: Point) { return this.along === 'x' ? p.z - this.z : p.x - this.x }
  private spot(along: number, across: number): Point { along = clamp(along, ...this.reach); return this.along === 'x' ? { x: this.x + along, z: this.z + across } : { x: this.x + across, z: this.z + along } }
  private send(mode: Herd['mode'], side?: number) {
    this.mode = mode
    this.dinos.forEach((s, i) => {
      const [a, b] = SLOTS[i], j = () => (this.random() - 0.5) * 0.6
      if (side) s.side = side
      s.goal = mode === 'stand' ? this.spot(a + j(), b + j()) : this.spot(a * 1.2 + j() * 3, s.side * (FIELD + b * 0.7 * s.side))
    })
  }
  /** Out of the road, whichever side is nearer. In a field already, they run wherever is furthest from the way ahead. */
  scatter(from: Point & { yaw?: number }) {
    if (this.mode === 'scatter' && this.timer > 9) return false // still running
    this.mode = 'scatter'; this.timer = 11 + this.random() * 5
    const { x, z, yaw = 0 } = from, way = (p: Point) => apart(p.x, p.z, p.x, p.z, { x0: x, z0: z, x1: x + Math.sin(yaw) * 16, z1: z + Math.cos(yaw) * 16, r: 0 })
    for (const s of this.dinos) {
      const a = this.across(s), along = this.along === 'x' ? s.x - this.x : s.z - this.z, turn = this.random() * 6
      s.side = Math.sign(a) || 1
      const places = Math.abs(a) > HEDGE + 1 ? Array.from({ length: 9 }, (_, i) => this.spot(along + Math.cos(turn + i * 0.7) * 9, s.side * clamp(Math.abs(a + Math.sin(turn + i * 0.7) * 9), 7.4, 17)))
        : [this.spot(clamp(along + (Math.sign(this.along === 'x' ? s.x - x : s.z - z) || 1) * (1 + this.random() * 4), -6, 6), s.side * (8 + this.random() * 4))]
      s.goal = places.reduce((p, q) => way(q) > way(p) ? q : p)
    }
    return true
  }
  private settle(s: Dino) {
    const e = (Math.abs(this.across(s)) - HEDGE) / 1.5, dx = Math.sin(s.yaw) * 0.35, dz = Math.cos(s.yaw) * 0.35
    s.y = Math.max(0, 1 - e * e) * 1.5
    Object.assign(s.wall, { x0: s.x - dx, z0: s.z - dz, x1: s.x + dx, z1: s.z + dz })
  }
  /** Returns true if they have just run away. */
  step(dt: number, truck: Vehicle, horn: boolean, others: Wall[]) {
    const t = truck.position, f = truck.forward, distance = Math.hypot(t.x - this.x, t.z - this.z)
    const fled = horn && this.dinos.some(s => Math.hypot(s.x - t.x, s.z - t.z) < HEAR) && this.scatter({ x: t.x, z: t.z, yaw: truck.yaw })
    this.timer -= dt
    if (this.timer < 0) {
      if (this.mode === 'stand') { this.send('graze', this.random() < 0.5 ? 1 : -1); this.timer = 9 + this.random() * 9 }
      else if (this.mode === 'scatter') { this.mode = 'graze'; this.timer = 10 + this.random() * 8 }
      else if (distance > 27 && !others.some(w => Math.hypot(w.x0 - this.x, w.z0 - this.z) < 11)) { this.send('stand'); this.timer = 34 + this.random() * 16 }
    }
    const nose = (p: Point) => apart(t.x - f.x * 2.25, t.z - f.z * 2.25, t.x + f.x * 2.25, t.z + f.z * 2.25, { x0: p.x, z0: p.z, x1: p.x, z1: p.z, r: SMALL }) - 1.5
    for (const s of this.dinos) {
      const near = Math.hypot(s.x - t.x, s.z - t.z) < 10
      // In a field they make way for a truck. In the lane they don't.
      if (near && this.mode === 'graze' && truck.speed > 0.5 && nose(s) < 3.5) { const d = Math.hypot(s.x - t.x, s.z - t.z) || 1, a = this.across(s) + this.across({ x: this.x + (s.x - t.x) / d * 3, z: this.z + (s.z - t.z) / d * 3 }); if (Math.abs(a) > 7) s.goal = { x: s.x + (s.x - t.x) / d * 3, z: s.z + (s.z - t.z) / d * 3 } }
      const dx = s.goal.x - s.x, dz = s.goal.z - s.z, d = Math.hypot(dx, dz), run = this.mode === 'scatter' || near && this.mode === 'graze'
      const want = d < 0.25 ? 0 : Math.min((run ? RUN : WALK) * s.pace, d * 3 + 0.4)
      s.v += clamp(want - s.v, -20 * dt, 16 * dt)
      if (want > 0.3) { const turn = Math.atan2(dx, dz) - s.yaw; s.yaw += clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -9 * dt, 9 * dt) }
      let mx = d ? dx / d * s.v * dt : 0, mz = d ? dz / d * s.v * dt : 0
      for (const o of this.dinos) if (o !== s) { const ex = s.x - o.x, ez = s.z - o.z, e = Math.hypot(ex, ez); if (e < 1.5) { mx += ex / (e || 1) * (1.5 - e) * 3 * dt; mz += ez / (e || 1) * (1.5 - e) * 3 * dt } }
      if (near) { const p = { x: s.x + mx, z: s.z + mz }, gap = nose(p); if (gap < 0.5 && gap < nose(s)) mx = mz = s.v = 0 } // never into the truck
      s.x += mx; s.z += mz; s.steps += Math.hypot(mx, mz)
      this.settle(s)
    }
    return fled
  }
}
