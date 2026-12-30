import { Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Quaternion, Vector3 } from 'three'
import type { Herd } from '../game/Herd'
import type { Rex } from '../game/Rex'
import { paint, solid } from '../models'
import { BELLY, chain, HERD, MODELS, REX, small, STRIPE } from './Dinos'
import { GRAZERS, POND, STATIONS } from './Park'
import type { Station } from './Park'
import { Batch, shade } from './Shapes'

const m4 = new Matrix4(), q = new Quaternion(), p = new Vector3(), s = new Vector3(), up = new Vector3(0, 1, 0), pitch = new Quaternion(), side = new Vector3(1, 0, 0)
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const toward = (from: number, to: number, step: number) => from + Math.max(-step, Math.min(step, to - from))

/** The big one: 14 m from her nose to the end of her tail. Lies down, gets up, walks, roars and bites. */
export class RexModel {
  readonly root = new Group()
  private body = new Group()
  private head = new Group()
  private jaw = new Group()
  private tail = [new Group(), new Group()]
  private legs: Group[]
  private eyes: Mesh
  private zeds: Mesh[]
  /** 0 lying down, 1 on her feet. */
  private stand = 0
  private open = 0
  constructor() {
    const b = chain(new Batch(), REX, [[0, -1.1, 0.95], [0.1, 0, 1.3], [0.35, 1.3, 1.08], [0.75, 1.9, 0.85]], STRIPE), dark = shade(REX, 0.82).getHex()
    b.blob(BELLY, 1.12, { y: -0.35, z: 0.3, sz: 1.35 })
    for (const k of [-1, 1]) b.box(dark, 0.22, 0.8, 0.24, { x: k * 0.85, y: -0.55, z: 1.75, rx: -0.5 }).box(BELLY, 0.24, 0.16, 0.34, { x: k * 0.85, y: -0.55, z: 2.1 }) // not much use
    const t = this.tail.map(() => new Batch())
    chain(t[0], REX, [[0, 0, 0.9], [0.1, -1.3, 0.64], [0.15, -2.2, 0.48]], STRIPE); chain(t[1], REX, [[0, 0, 0.48], [0.08, -1.3, 0.28], [0.1, -2.7, 0.09]], STRIPE)
    const h = chain(new Batch(), REX, [[0, 0, 0.84], [0.62, 0.7, 0.68], [1, 1.1, 0.7]], STRIPE), j = new Batch()
    h.taper(REX, 1.16, 0.72, 1.9, 0.86, 1.55, { y: 0.92, z: 1.95 }).box(STRIPE, 0.5, 0.05, 1.3, { y: 1.63, z: 1.95 }).box(0xa53a34, 0.94, 0.1, 1.7, { y: 0.88, z: 1.95 })
    j.box(dark, 1, 0.26, 1.75, { y: -0.26, z: 0.85 }).box(0xd9685a, 0.8, 0.06, 1.55, { y: 0, z: 0.85 })
    for (const k of [-1, 1]) {
      h.taper(STRIPE, 0.3, 0.26, 0.6, 0.16, 0.4, { x: k * 0.42, y: 1.58, z: 1.35 }).blob(0x26272d, 0.08, { x: k * 0.2, y: 1.6, z: 2.72 }, 0)
      for (let i = 0; i < 5; i++) { h.cone(0xffffff, 0.09, 0.3, { x: k * 0.5, y: 0.94, z: 1.35 + i * 0.36, rx: Math.PI }, 4); if (i < 4) j.cone(0xffffff, 0.08, 0.24, { x: k * 0.42, y: 0, z: 0.5 + i * 0.34 }, 4) }
    }
    const e = new Batch(); for (const k of [-1, 1]) e.blob(0xffd24a, 0.19, { x: k * 0.56, y: 1.5, z: 1.42 }).blob(0x1b1c22, 0.1, { x: k * 0.67, y: 1.54, z: 1.5 }, 0)
    this.eyes = e.mesh(new MeshBasicMaterial({ vertexColors: true }), false)
    this.legs = [-1, 1].map(k => {
      const l = new Batch().blob(dark, 0.7, { y: -0.35, sy: 1.5, sz: 1.15 }).cylinder(REX, 0.3, 1.5, { y: -2.35, z: -0.18, rx: 0.12 }, 8, 0.42).box(dark, 0.72, 0.26, 1.1, { y: -2.62, z: 0.3 })
      for (const c of [-1, 0, 1]) l.cone(0xf3ead6, 0.1, 0.32, { x: c * 0.24, y: -2.5, z: 0.84, rx: Math.PI / 2 }, 5)
      const g = new Group(); g.add(solid(l)); g.position.x = k * 0.98; return g
    })
    const z = new Batch(), white = new MeshBasicMaterial({ color: 0xfff6e4 })
    for (const [ink, grow, y] of [[0x26272d, 0.12, 0], [0xfff6e4, 0, 0.02]]) z.quad(ink, 1 + grow * 2, 0.24 + grow * 2, 0, -0.42, y).quad(ink, 1 + grow * 2, 0.24 + grow * 2, 0, 0.42, y).quad(ink, 0.24 + grow * 2, 1.1 + grow, 0, 0, y + 0.001, -0.85)
    white.vertexColors = true; white.color.set(0xffffff)
    const g = z.geometry(); this.zeds = [0, 1, 2].map(() => new Mesh(g, white))
    this.jaw.add(solid(j)); this.jaw.position.set(0, 0.86, 1.05)
    this.head.add(solid(h), this.jaw, this.eyes); this.tail[0].add(solid(t[0]), this.tail[1]); this.tail[1].add(solid(t[1])); this.tail[1].position.set(0.15, 0.15, -2.2); this.tail[1].position.x = 0
    this.body.add(solid(b), this.head, this.tail[0]); this.root.add(this.body, ...this.legs, ...this.zeds); this.root.scale.setScalar(1.3)
  }
  update(o: Rex, noise: number, time: number, dt: number) {
    const sleeping = o.state === 'asleep', stirring = sleeping && noise > 0.6, stride = o.steps / 3.2 * Math.PI, go = Math.min(1, o.v / 3)
    this.stand = toward(this.stand, sleeping ? 0 : 1, dt / 0.8)
    const k = this.stand * this.stand * (3 - 2 * this.stand), roar = o.state === 'waking' && o.age > 0.7 || o.state === 'leaving' && o.age < 0.7
    this.open = toward(this.open, roar ? 1 : o.state === 'hunting' ? 0.45 : sleeping ? 0.06 + Math.max(0, Math.sin(time * 1.5)) * 0.12 : 0.1, dt * 5)
    this.root.position.set(o.x, 0, o.z); this.root.rotation.y = o.yaw
    this.body.position.set(0, mix(1.05, 2.75, k) + Math.abs(Math.sin(stride)) * 0.22 * go, 0); this.body.rotation.x = mix(0.02, roar ? -0.12 : 0.05, k); this.body.rotation.z = Math.sin(stride) * 0.05 * go
    this.body.scale.setScalar(1 + (sleeping ? Math.sin(time * 1.5) * 0.022 : 0))
    this.head.position.set(0, mix(0.2, 0.75, k), 1.75); this.head.rotation.set(mix(stirring ? 0.3 : 0.52, roar ? -0.3 : 0.12, k) + (roar ? Math.sin(time * 34) * 0.03 : 0), mix(0.35, Math.sin(time * 1.1) * 0.12, k), 0)
    this.jaw.rotation.x = this.open * 0.75
    this.eyes.visible = !sleeping || stirring && Math.sin(time * 1.3) > -0.3 // one of these days she'll get up without being asked
    this.tail[0].position.set(0, 0, -1); this.tail[0].rotation.set(mix(0.16, -0.05, k), mix(0.55, -Math.sin(stride) * 0.22 * go + Math.sin(time * 0.9) * 0.06, k), 0)
    this.tail[1].rotation.y = mix(0.6 + (stirring ? Math.sin(time * 9) * 0.35 : 0), -Math.sin(stride - 0.8) * 0.3 * go + Math.sin(time * 0.9 - 0.7) * 0.12, k)
    this.legs.forEach((l, i) => { l.position.y = mix(0.75, 2.75, k); l.position.z = mix(-0.5, 0, k); l.rotation.x = mix(-1.42, Math.sin(stride + i * Math.PI) * 0.62 * go, k) })
    this.zeds.forEach((m, i) => {
      const t = (time * 0.32 + i / 3) % 1
      m.visible = sleeping && !stirring; m.scale.setScalar((0.5 + t * 1.1) * Math.min(1, (1 - t) * 5, t * 8))
      m.position.set(0.8, 3 + t * 3, 3.6).applyAxisAngle(up, 0); m.rotation.y = -o.yaw + Math.sin(time + i) * 0.2; m.position.x += Math.cos(o.yaw) * t * 3; m.position.z += Math.sin(o.yaw) * t * 3
    })
  }
}

/** Something that only goes round and round: a long neck in the pond, and wings overhead. */
function swimmer() {
  const c = 0x3f7f8f, b = chain(new Batch(), c, [[-0.1, -1.6, 0.3], [0.1, -0.7, 0.7], [0.15, 0.2, 0.85], [0.3, 0.9, 0.42], [1, 1.35, 0.27], [1.75, 1.65, 0.25]], 0x5fa8a8)
  chain(b, c, [[1.85, 1.7, 0.29], [1.78, 2.12, 0.18]])
  for (const k of [-1, 1]) b.box(shade(c, 0.85), 1, 0.1, 0.42, { x: k * 1, y: 0, z: 0.5, ry: k * 0.5 }).blob(0x1b1c22, 0.07, { x: k * 0.22, y: 1.95, z: 1.88 }, 0)
  return solid(b)
}
class Flyer {
  readonly root = new Group()
  private wings: Mesh[]
  constructor(c: number) {
    const b = new Batch().blob(c, 0.5, { sz: 2 }).cone(0xf0a24a, 0.24, 1.7, { z: 1.2, y: 0.1, rx: Math.PI / 2 }, 5).cone(c, 0.24, 1.4, { z: 0.7, y: 0.35, rx: -1.25 }, 5).box(shade(c, 0.8), 0.3, 0.08, 0.9, { z: -1.2 })
    this.wings = [-1, 1].map(k => solid(new Batch().prism(shade(c, 1.12), k > 0 ? [[0, 0.75], [1.5, 0.95], [4.1, -0.1], [2.2, -0.35], [1.2, -0.95], [0, -0.7]].map(([x, z]) => [x, z] as [number, number]).reverse() : [[0, 0.75], [-1.5, 0.95], [-4.1, -0.1], [-2.2, -0.35], [-1.2, -0.95], [0, -0.7]], 0.09)))
    this.root.add(solid(b), ...this.wings)
  }
  update(x: number, z: number, y: number, yaw: number, time: number, bank: number) {
    const flap = Math.sin(time * 4.2) * (Math.sin(time * 0.6) > -0.2 ? 0.5 : 0.08) + 0.12
    this.root.position.set(x, y, z); this.root.rotation.set(0, yaw, bank, 'YXZ'); this.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * flap })
  }
}

/** Everything with legs, fins or wings. */
export class Critters {
  readonly root = new Group()
  private herd: InstancedMesh
  private big: { m: Mesh; x: number; z: number; yaw: number; station?: Station; fed: number; seed: number }[]
  private rex = new RexModel()
  private nessie = swimmer()
  private flyers = [new Flyer(0xc9764a), new Flyer(0x8a6aa8)]
  constructor(herds: Herd[]) {
    const n = herds.reduce((k, f) => k + f.dinos.length, 0)
    this.herd = new InstancedMesh(small(), paint, n)
    this.herd.castShadow = this.herd.receiveShadow = true; this.herd.frustumCulled = false
    let i = 0
    herds.forEach((f, h) => f.dinos.forEach((_, k) => this.herd.setColorAt(i++, new Color(k === 3 ? 0xe5785a : HERD[h % HERD.length]).multiplyScalar(0.95 + (k % 3) * 0.05)))) // there is always one
    const shapes = Object.fromEntries((Object.keys(MODELS) as Station['who'][]).map(w => [w, MODELS[w](new Batch()).geometry()])) as Record<Station['who'], Mesh['geometry']>
    this.big = [...STATIONS.map(s => ({ ...s.at, yaw: s.yaw, who: s.who, station: s })), ...GRAZERS.map(g => ({ ...g, station: undefined }))].map(({ x, z, yaw, who, station }, seed) => {
      const m = new Mesh(shapes[who], paint); m.castShadow = m.receiveShadow = true; m.position.set(x, 0, z); m.rotation.order = 'YXZ'; m.scale.setScalar(1.25)
      return { m, x, z, yaw, station, fed: 0, seed }
    })
    this.root.add(this.herd, this.rex.root, this.nessie, ...this.flyers.map(f => f.root), ...this.big.map(o => o.m))
  }
  /** Somebody has got their lettuce, and is pleased about it. */
  feed(s: Station) { const o = this.big.find(o => o.station === s); if (o) o.fed = 2.2 }
  update(herds: Herd[], rex: Rex, noise: number, time: number, dt: number) {
    let i = 0
    for (const f of herds) for (const o of f.dinos) {
      const gait = o.steps * (o.v > 4 ? 1.3 : 3.2), lift = Math.min(1, o.v / 5), head = !o.v && Math.sin(time * 0.9 + i * 2.7) > 0.2 ? 0.2 : 0
      q.setFromAxisAngle(up, o.yaw).multiply(pitch.setFromAxisAngle(side, head + Math.sin(gait * 2) * 0.12 * lift - (o.y ? 0.25 : 0)))
      this.herd.setMatrixAt(i++, m4.compose(p.set(o.x, o.y + Math.abs(Math.sin(gait)) * (0.08 * Math.min(1, o.v) + 0.3 * lift), o.z), q, s.setScalar(1.3)))
    }
    this.herd.instanceMatrix.needsUpdate = true
    for (const o of this.big) { // they shift their weight, and nod while they eat
      o.fed = Math.max(0, o.fed - dt)
      o.m.rotation.set(o.fed ? Math.abs(Math.sin(o.fed * 7)) * 0.13 : 0, o.yaw + Math.sin(time * 0.5 + o.seed * 2) * 0.07, Math.sin(time * 0.8 + o.seed) * 0.018); o.m.position.y = o.fed ? Math.abs(Math.sin(o.fed * 7)) * 0.2 : 0
    }
    this.rex.update(rex, noise, time, dt)
    const round = (a: number) => ({ x: (POND.x0 + POND.x1) / 2 + Math.sin(a) * 4.4, z: POND.z + Math.cos(a) * 2.4 }), a = time * 0.22, c = round(a), n = round(a + 0.05)
    this.nessie.position.set(c.x, 0.12 + Math.sin(time * 1.4) * 0.08, c.z); this.nessie.rotation.y = Math.atan2(n.x - c.x, n.z - c.z)
    this.flyers.forEach((f, k) => { const t = time * (0.1 + k * 0.03) + k * 2.6, w = k ? -1 : 1, x = 140 + Math.sin(t) * (72 - k * 26), z = 88 + Math.cos(t) * (46 - k * 14); f.update(x, z, 13 + k * 3 + Math.sin(time * 0.5 + k) * 1.2, Math.atan2(Math.cos(t) * (72 - k * 26), -Math.sin(t) * (46 - k * 14)), time + k * 3, w * -0.22) })
  }
}
