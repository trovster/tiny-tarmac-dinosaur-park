import { at, PEN, tileAt } from '../world/Park'
import type { Point, Pose } from '../world/Park'
import { angle } from './Tow'
import { clamp } from './Vehicle'
import type { Vehicle } from './Vehicle'

const RISE = 2 // seconds from the first eye opening to the first step
const ROAR = 0.8 // and to the roar
const WALK = 5.5, RUN = 8.6 // m/s: a truck on the road gets away from her, and one in a bog doesn't
const TIRED = 20 // seconds that she runs for before she gives up
const HEAD = 5.7 // metres from the middle of her to her teeth
const BITE = 3.6 // and from her teeth to the middle of a truck she can reach
/** How she lies, with her nose towards the visitor centre. */
export const NEST: Pose = { ...PEN.nest, yaw: -1.9 }

export type RexState = 'asleep' | 'waking' | 'hunting' | 'leaving'
/** The big one. She steps over anything lower than she is, which is everything, but she won't go into the visitor centre. */
export class Rex implements Pose {
  x = NEST.x
  z = NEST.z
  yaw = NEST.yaw
  v = 0
  state: RexState = 'asleep'
  /** Seconds in this state. */
  age = 0
  /** Metres walked, for her legs. */
  steps = 0
  /** Which foot comes down next. */
  private foot = 0
  private bored = 0
  get awake() { return this.state !== 'asleep' }
  private be(state: RexState) { this.state = state; this.age = 0 }
  wake() { if (!this.awake) { this.be('waking'); this.bored = 0 } }
  /** She has made her point. */
  leave() { this.be('leaving') }
  private walk(to: Point, speed: number, dt: number) {
    const turn = angle(Math.atan2(to.x - this.x, to.z - this.z) - this.yaw)
    this.yaw = angle(this.yaw + clamp(turn, -1.9 * dt, 1.9 * dt))
    this.v += clamp(speed * (Math.abs(turn) > 1.2 ? 0.35 : 1) - this.v, -12 * dt, 5 * dt)
    const x = this.x + Math.sin(this.yaw) * this.v * dt, z = this.z + Math.cos(this.yaw) * this.v * dt
    if (at(...tileAt(x + Math.sin(this.yaw) * HEAD, z + Math.cos(this.yaw) * HEAD)) === 'y' && this.state === 'hunting') this.v = 0
    else { this.x = x; this.z = z; this.steps += this.v * dt }
  }
  /** Returns what she has just done: a roar, a step that shakes the ground, a catch, or going back to sleep. */
  step(dt: number, truck: Vehicle): 'roar' | 'stomp' | 'catch' | 'bored' | 'sleep' | undefined {
    const was = this.age, { x, z } = truck.position
    this.age += dt
    if (this.state === 'waking') { if (this.age > RISE) this.be('hunting'); return was < ROAR && this.age >= ROAR ? 'roar' : undefined }
    if (this.state === 'hunting') {
      this.walk({ x, z }, RUN, dt)
      if (Math.hypot(this.x + Math.sin(this.yaw) * HEAD - x, this.z + Math.cos(this.yaw) * HEAD - z) < BITE) { this.leave(); return 'catch' }
      this.bored = at(...tileAt(x, z)) === 'y' ? this.bored + dt : 0
      if (this.age > TIRED || this.bored > 2.5) { this.leave(); return 'bored' }
    } else if (this.state === 'leaving') {
      const far = Math.hypot(NEST.x - this.x, NEST.z - this.z)
      if (far > 1.5) this.walk(NEST, Math.min(WALK, far + 1), dt)
      else {
        this.v = 0
        const turn = angle(NEST.yaw - this.yaw)
        this.yaw = angle(this.yaw + clamp(turn, -1.2 * dt, 1.2 * dt)); this.x += (NEST.x - this.x) * dt * 3; this.z += (NEST.z - this.z) * dt * 3
        if (Math.abs(turn) < 0.03) { this.be('asleep'); Object.assign(this, NEST); return 'sleep' }
      }
    } else return
    const foot = Math.floor(this.steps / 3.2)
    if (foot !== this.foot) { this.foot = foot; return 'stomp' }
  }
}
