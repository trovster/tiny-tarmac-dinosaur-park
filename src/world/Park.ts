import { apart } from '../game/Vehicle'
import type { Ground, Post, Surface, Wall } from '../game/Vehicle'

/**
 * One character per 10 m tile, north up: `.` road, `y` visitor centre, `j` jungle, `,` plain, `s` swamp, `f` ferns, `b` badlands, `r` her pen,
 * `#` building, `x` outside the park. Where two kinds meet there is a hedge, rocks or a fence, unless GATES has a gap in it.
 */
export const MAP = [
  'xxxxxxxxxxxxxxxxxxxxxxxxxxxx',
  'x..........................x',
  'x.jjjjjj.,,,,,,,,.ssssssss.x',
  'x.jjjjjj.,,,,,,,,.ssssssss.x',
  'x.jjjjjj.,,,,,,,,.ssssssss.x',
  'x.jjjjjj.,,,,,,,,.ssssssss.x',
  'x..........................x',
  'x.###y####.rrrrrrr.fffffff.x',
  'x.###yyyyy.rrrrrrr.fffffff.x',
  'x.yyyyyyyy.rrrrrrr.fffffff.x',
  'x.y###yy##.rrrrrrr.fffffff.x',
  'x.yyyyyy##.rrrrrrr.fffffff.x',
  'x..........................x',
  'x.bbbbbbbbb.fffffff.,,,,,,.x',
  'x.bbbbbbbbb.fffffff.,,,,,,.x',
  'x.bbbbbbbbb.fffffff.,,,,,,.x',
  'x..........................x',
  'xxxxxxxxxxxxxxxxxxxxxxxxxxxx',
]
export const TILE = 10
export const KERB = 3.5 // half the width of a lane (m); beyond it is the verge
export const LANE = 1.75 // middle of the left-hand side, from the centre line (m)
export const COLS = MAP[0].length, ROWS = MAP.length
export type Tile = readonly [col: number, row: number]
export interface Point { x: number; z: number }
export interface Pose extends Point { yaw: number }
/** East, south, west, north: turning right adds one. */
export const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const

export const at = (col: number, row: number) => MAP[row]?.[col] ?? 'x'
export const open = (col: number, row: number) => !'#xr'.includes(at(col, row))
export const centre = ([col, row]: Tile): Point => ({ x: col * TILE, z: row * TILE })
export const tileAt = (x: number, z: number): Tile => [Math.round(x / TILE), Math.round(z / TILE)]
export const headingOf = (d: number) => Math.atan2(DIRS[d][0], DIRS[d][1])
/** Nearest compass direction to a heading (atan2(x, z)). */
export const dirOf = (yaw: number) => DIRS.reduce((best, [x, z], d) =>
  x * Math.sin(yaw) + z * Math.cos(yaw) > DIRS[best][0] * Math.sin(yaw) + DIRS[best][1] * Math.cos(yaw) ? d : best, 0)
export const tiles: Tile[] = MAP.flatMap((row, r) => [...row].flatMap((_, c) => open(c, r) ? [[c, r] as Tile] : []))

/** A side of a tile: its column, its row and which way. */
export type Side = readonly [col: number, row: number, dir: number]
/** Ways through, from the lane into a field or the yard. */
export const GATES: Side[] = [
  [1, 3, 0], [4, 1, 1], [8, 4, 2], [5, 6, 3], // jungle
  [8, 3, 0], [12, 1, 1], [17, 4, 2], [13, 6, 3], // long-neck plain
  [17, 3, 0], [22, 1, 1], [26, 4, 2], [21, 6, 3], // swamp
  [5, 6, 1], [10, 8, 2], [10, 9, 2], [1, 9, 0], [1, 11, 0], [6, 12, 3], [3, 12, 3], // visitor centre
  [18, 9, 0], [22, 6, 1], [26, 9, 2], [21, 12, 3], // ferns
  [1, 14, 0], [4, 12, 1], [11, 14, 2], [8, 16, 3], // badlands
  [11, 15, 0], [14, 12, 1], [19, 14, 2], [16, 16, 3], // old ferns
  [19, 15, 0], [22, 12, 1], [26, 14, 2], [23, 16, 3], // three-horn plain
]
/** Gates that somebody remembered to shut. They break. */
const CLOSED: Side[] = [[7, 1, 1], [15, 1, 1], [8, 2, 2], [24, 12, 3], [9, 12, 1], [17, 12, 1]]
/** The same side is known by its western or northern tile. */
const sideKey = ([c, r, d]: Side) => d === 2 ? `${c - 1},${r},0` : d === 3 ? `${c},${r - 1},1` : `${c},${r},${d}`
const gaps = new Set(GATES.map(sideKey)), shut = new Set(CLOSED.map(sideKey))
export const sideAt = ([c, r, d]: Side): Point => ({ x: c * TILE + DIRS[d][0] * TILE / 2, z: r * TILE + DIRS[d][1] * TILE / 2 })
export type Border = 'edge' | 'hedge' | 'stone' | 'fence' | 'gate' | 'pen'
/** What stands along a side of a tile, or nothing if you can drive across it. */
export function border(c: number, r: number, d: number): Border | undefined {
  const a = at(c, r), b = at(c + DIRS[d][0], r + DIRS[d][1]), has = (k: string) => a === k || b === k, key = sideKey([c, r, d])
  if (a === b || gaps.has(key)) return
  if (shut.has(key)) return 'gate'
  if (has('r')) return 'pen'
  if (has('x')) return 'hedge'
  if (has('#')) return has('y') ? 'edge' : 'stone'
  return has('y') || has('b') ? 'stone' : has(',') || has('s') ? 'fence' : 'hedge'
}
const THICK: Record<Border, number> = { edge: 0.05, hedge: 0.5, stone: 0.4, fence: 0.2, gate: 0.2, pen: 0.35 }

// Where things are.
export const START: Pose = { x: 60, z: 90, yaw: Math.PI / 2 }
export const BAY = 4.6 // radius of the ring to stop in (m)
/** Where giant eggs are kept warm, and the door they go in at. */
export const HATCHERY = { x: 30, z: 75, bay: { x: 30, z: 90 }, door: { x: 30, y: 0.4, z: 84.4 } }
/** Where the lettuces grow. They come out on the south side. */
export const GREENHOUSE = { x: 40, z: 100, bay: { x: 40, z: 110 }, door: { x: 40, y: 0.8, z: 104 } }
/** An open-fronted shed: anything that is mended rolls in from the south. */
export const GARAGE = { x: 80, z: 70, bay: { x: 80, z: 80 }, x0: 69.5, x1: 90.5 }
/** Somebody hungry, with a trough: where the truck stops, and which way round they stand. */
export interface Station { bay: Point; at: Point; yaw: number; who: 'plates' | 'horns' | 'neck' }
export const STATIONS: Station[] = [
  { bay: { x: 120, z: 30 }, at: { x: 120, z: 22.4 }, yaw: 0.25, who: 'neck' }, { bay: { x: 210, z: 40 }, at: { x: 217.6, z: 40 }, yaw: -1.4, who: 'neck' }, { bay: { x: 230, z: 80 }, at: { x: 230, z: 72.6 }, yaw: 0.2, who: 'plates' },
  { bay: { x: 210, z: 130 }, at: { x: 217.4, z: 130 }, yaw: -1.7, who: 'horns' }, { bay: { x: 150, z: 150 }, at: { x: 150, z: 142.4 }, yaw: -0.2, who: 'plates' }, { bay: { x: 90, z: 130 }, at: { x: 97.2, z: 130 }, yaw: -1.5, who: 'horns' }, { bay: { x: 40, z: 40 }, at: { x: 40, z: 32.6 }, yaw: 0.3, who: 'plates' },
]
/** Where tour cars break down, 8.5 m behind the middle of a tile: that is where the truck stops to hitch one up. */
export const HOMES: Pose[] = [
  { x: 48.5, z: 50, yaw: -Math.PI / 2 }, { x: 151.5, z: 40, yaw: Math.PI / 2 }, { x: 228.5, z: 100, yaw: -Math.PI / 2 }, { x: 228.5, z: 150, yaw: -Math.PI / 2 },
]
/** She sleeps in the middle of her pen, and doesn't like to be woken. Nobody has asked for her name. */
export const PEN = { x0: 105, z0: 65, x1: 175, z1: 115, nest: { x: 140, z: 90 } }
/** It grumbles, but it has never done anything. */
export const VOLCANO = { x: 60, z: 140, r: 6.2 }
export const POND = { x0: 128, x1: 133, z: 45.5, r: 4.6 }
/** Three-horns and one long-neck, who have right of way. */
export const GRAZERS: (Pose & { who: Station['who'] })[] = [{ x: 245, z: 145, yaw: -0.8, who: 'horns' }, { x: 215, z: 155, yaw: 2.2, who: 'horns' }, { x: 155, z: 25, yaw: 1.2, who: 'horns' }, { x: 245, z: 25, yaw: -2, who: 'neck' }, { x: 245, z: 75, yaw: -0.6, who: 'plates' }]
/** What one of the three-horns left behind. */
export const HEAP = { x: 235, z: 135, r: 1.9 }
/** Big jungle trees, on the corners between tiles so there is always a way through. */
export const TREES: Point[] = [25, 35, 55, 65].flatMap(x => [25, 35, 45].map(z => ({ x, z })))
/** Somebody from the last ice age, in the yard. */
export const ICE = { x: 65, z: 95, r: 1.9 }

const bar = (x0: number, z0: number, x1: number, z1: number, r: number): Wall => ({ x0, z0, x1, z1, r })
const dot = ({ x, z }: Point, r: number) => bar(x, z, x, z, r)
/** Something `long` metres either side of its middle, and `r` thick. */
const lying = (p: Pose, long: number, r: number) => bar(p.x - Math.sin(p.yaw) * long, p.z - Math.cos(p.yaw) * long, p.x + Math.sin(p.yaw) * long, p.z + Math.cos(p.yaw) * long, r)
export interface Run { kind: Border; x0: number; z0: number; x1: number; z1: number }
/** Everything between tiles, with neighbouring pieces of the same kind joined up. */
const joined: Run[] = [0, 1].flatMap(d => {
  const runs: Run[] = [], [length, width] = d ? [COLS, ROWS] : [ROWS, COLS], h = TILE / 2
  for (let j = 0; j < width - 1; j++) for (let i = 0, start = 0, last: Border | undefined; i <= length; i++) {
    const c = d ? i : j, r = d ? j : i, kind = i < length && (open(c, r) || open(c + DIRS[d][0], r + DIRS[d][1])) ? border(c, r, d) : undefined
    if (kind === last && kind !== 'gate') continue
    const k = j * TILE + h, a = start * TILE - h, b = i * TILE - h
    if (last) runs.push(d ? { kind: last, x0: a, z0: k, x1: b, z1: k } : { kind: last, x0: k, z0: a, x1: k, z1: b })
    start = i; last = kind
  }
  return runs
})
const SPLAY = 1.2 // metres that a hedge or wall stops short of a gateway, for a truck to swing in
/** The same, but standing back from every gateway. */
export const RUNS: Run[] = joined.map((w, i) => {
  const loose = (x: number, z: number) => !joined.some((o, k) => k !== i && [[o.x0, o.z0], [o.x1, o.z1]].some(([a, b]) => a === x && b === z)) && !joined.some(o => (o.x0 === o.x1) !== (w.x0 === w.x1) && apart(x, z, x, z, { ...o, r: 0 }) === 0)
  const l = Math.hypot(w.x1 - w.x0, w.z1 - w.z0), dx = (w.x1 - w.x0) / l * SPLAY, dz = (w.z1 - w.z0) / l * SPLAY, a = loose(w.x0, w.z0) ? 1 : 0, b = loose(w.x1, w.z1) ? 1 : 0
  return { kind: w.kind, x0: w.x0 + dx * a, z0: w.z0 + dz * a, x1: w.x1 - dx * b, z1: w.z1 - dz * b }
})
/** Every solid thing that never moves and never breaks. */
export const WALLS: Wall[] = [
  ...RUNS.filter(w => w.kind !== 'gate').map(w => bar(w.x0, w.z0, w.x1, w.z1, THICK[w.kind])),
  bar(POND.x0, POND.z, POND.x1, POND.z, POND.r), dot(VOLCANO, VOLCANO.r), dot(HEAP, HEAP.r),
  ...GRAZERS.map(c => lying(c, 1.9, 1.5)), ...STATIONS.map(s => lying({ ...s.at, yaw: s.yaw }, 1.9, 1.5)), ...TREES.map(p => dot(p, 0.6)),
]
/** Room between a line and the nearest of some walls (m). */
export const room = (a: Point, b: Point, walls: Wall[] = WALLS) => walls.reduce((d, w) => Math.min(d, apart(a.x, a.z, b.x, b.z, w)), Infinity)

/** Wet patches: [x, z, radius]. Most field gateways have one, and so do the lanes that never dry out. */
const SOAKED: Side[] = [[17, 3, 0], [22, 1, 1], [26, 4, 2], [21, 6, 3], [1, 3, 0], [5, 6, 3], [18, 9, 0], [22, 6, 1], [21, 12, 3], [14, 12, 1], [19, 15, 0], [8, 4, 2]]
export const MUD: [number, number, number][] = [
  ...SOAKED.map((s): [number, number, number] => { const p = sideAt(s), [x, z] = DIRS[s[2]]; return [p.x + x * 2, p.z + z * 2, 4.1] }),
  [200, 25, 4], [235, 35, 4.2], [195, 48, 3.8], [240, 48, 3.6], [140, 10, 3.6], [260, 90, 3.6], [180, 104, 3.2], [146, 160, 3.6], [10, 70, 3.6], [80, 26, 3.4],
]
export const muddy = (x: number, z: number) => MUD.some(([a, b, r]) => Math.hypot(a - x, b - z) < r)
const wet = new Set(MUD.map(([x, z]) => tileAt(x, z).join()))

/** Room either side of the way from the middle of each tile to the middle of the next, in each direction. Negative if it is shut. */
const space = new Map(tiles.map(t => [t[1] * COLS + t[0], DIRS.map(([x, z], d) => { const n: Tile = [t[0] + x, t[1] + z]; return open(...n) && !border(...t, d) ? room(centre(t), centre(n)) : -1 })]))
const NARROW = 2.1 // the truck needs this much each side
/** Ways out of a tile for the truck. */
export const exits = (t: Tile) => (space.get(t[1] * COLS + t[0]) ?? []).flatMap((g, d) => g > NARROW ? [d] : [])
/** Tiles with room to stop, turn and be found in: where dropped things land. */
export const roomy = tiles.filter(t => room(centre(t), centre(t)) > 3.4 && exits(t).length > 1)

/** Best way from one tile to another without turning round. `dir` is the way the driver is facing. Keeps to the lanes and out of the mud. `not`: a way it mustn't arrive. `avoid`: things standing in the way. */
export function route(from: Tile, to: Tile, dir: number, tow = false, not = -1, avoid: Point[] = []): [Tile, number][] | undefined {
  interface State { tile: Tile; dir: number; cost: number; last?: State }
  const key = (t: Tile, d: number) => (t[1] * COLS + t[0]) * 4 + d, full = new Set(avoid.map(p => tileAt(p.x, p.z).join())), best = new Map<number, number>([[key(from, dir), 0]]), edge: State[] = [{ tile: from, dir, cost: 0 }]
  while (edge.length) {
    let k = 0
    for (let i = 1; i < edge.length; i++) if (edge[i].cost < edge[k].cost) k = i
    const [s] = edge.splice(k, 1), { tile: t, dir: d } = s
    if (s.cost > best.get(key(t, d))!) continue
    if (t[0] === to[0] && t[1] === to[1] && d !== not) {
      const path: [Tile, number][] = []
      for (let q: State | undefined = s; q; q = q.last) path.unshift([q.tile, q.dir])
      return path
    }
    const gap = space.get(t[1] * COLS + t[0])
    for (const n of exits(t)) {
      if (n === (d + 2) % 4) continue
      const next: Tile = [t[0] + DIRS[n][0], t[1] + DIRS[n][1]], g = gap![n]
      const cost = s.cost + ('.y'.includes(at(...next)) ? 1 : 1.7) + (wet.has(next.join()) ? 2 : 0) + (n === d ? 0 : tow ? 1 : 0.4) + (g < 3.6 ? 1.5 : 0) + (full.has(next.join()) ? 40 : 0)
      if (cost < (best.get(key(next, n)) ?? Infinity)) { best.set(key(next, n), cost); edge.push({ tile: next, dir: n, cost, last: s }) }
    }
  }
}

/** A smooth line through a list of [tile, direction entered], `off` metres left of the middle of the road. `swing`: how much wider (m) to take a left turn. */
export function lane(path: [Tile, number][], off: number, loop = false, swing = 0): Point[] {
  const points: Point[] = [], last = path.length - 1
  path.forEach(([tile, into], i) => {
    const out = i < last ? path[i + 1][1] : loop ? path[0][1] : into, c = centre(tile)
    const [ix, iz] = DIRS[into], [ox, oz] = DIRS[out], h = TILE / 2, mid = out === (into + 3) % 4 ? off - swing : off
    // Left of a direction (x, z) is (z, -x).
    const a = { x: c.x - ix * h + iz * off, z: c.z - iz * h - ix * off }, b = { x: c.x + ox * h + oz * off, z: c.z + oz * h - ox * off }
    const m = into === out ? { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 } : { x: c.x + (iz + oz) * mid, z: c.z - (ix + ox) * mid }
    for (let k = 0; k < 6; k++) {
      const t = k / 6, u = 1 - t
      points.push({ x: u * u * a.x + 2 * u * t * m.x + t * t * b.x, z: u * u * a.z + 2 * u * t * m.z + t * t * b.z })
    }
    if (i === last && !loop) points.push(b)
  })
  return points
}

/** True on the trodden part of a lane, false on the verge beside it. */
function trodden(x: number, z: number) {
  const [c, r] = tileAt(x, z), dx = x - c * TILE, dz = z - r * TILE, ex = Math.abs(dx) > KERB ? dx > 0 ? 0 : 2 : -1, ez = Math.abs(dz) > KERB ? dz > 0 ? 1 : 3 : -1
  return (ex < 0 || !border(c, r, ex)) && (ez < 0 || !border(c, r, ez))
}
/** splash: what the wheels throw up, or nothing on firm ground. */
export interface Soil extends Surface { splash?: number }
const SOILS: Record<string, Soil> = {
  hard: { grip: 1, drag: 1 }, verge: { grip: 0.9, drag: 3, splash: 0x7f9a55 }, mud: { grip: 0.62, drag: 64, splash: 0x5a4a2c },
  ',': { grip: 0.84, drag: 7, splash: 0xa8ac5a }, j: { grip: 0.8, drag: 9, splash: 0x5f8a45 }, f: { grip: 0.82, drag: 9, splash: 0x7fa052 }, s: { grip: 0.76, drag: 15, splash: 0x6f8a62 }, b: { grip: 0.86, drag: 6, splash: 0xd09a68 },
}

export type Bill = 'crate' | 'sign' | 'cutout' | 'gate' | 'lamp' | 'jeep' | 'rex'
/** Something that gives way when it is hit. `facing`: the way a lamp's arm or a sign points. */
export interface Thing extends Post { kind: Exclude<Bill, 'jeep' | 'gate' | 'rex'>; facing: number; text?: string }
const thing = (kind: Thing['kind'], x: number, z: number, facing = 0, text?: string): Thing => ({ kind, x, z, facing, text, r: { crate: 0.5, sign: 0.5, cutout: 0.4, lamp: 0.14 }[kind], dx: 0, dz: 0, down: false, wobble: 0, soft: kind !== 'lamp' })
/** On the verge of every third stretch of lane, but never by a gateway or on a corner, where a truck has to swing. */
const lamps = () => tiles.filter(([c, r]) => at(c, r) === '.').flatMap(([c, r], i) => {
  const sides = DIRS.map((_, d) => d).filter(d => border(c, r, d))
  if (i % 3 || sides.length !== 2 || (sides[0] + sides[1]) % 2) return []
  const d = sides[(i / 3) % 2], [x, z] = DIRS[d]
  return [thing('lamp', c * TILE + x * (KERB + 0.55), r * TILE + z * (KERB + 0.55), Math.atan2(-x, -z))]
})
/** In the yard, where there are no hedges to stand them by. */
const YARD_LAMPS: [number, number, number][] = [[46.4, 86, 0.6], [66, 76, -0.6], [93.6, 86, -1.6], [56.6, 104, 1.2], [25.6, 104.6, 2.4]]
const SIGNS: [number, number, string][] = [
  [47.8, 13.8, 'JUNGLE'], [112, 13.8, 'LONG-NECKS'], [232, 13.8, 'MIND THE BOG'], [128, 63.6, 'SHH!'], [161, 116.4, 'SHE’S ASLEEP'], [232, 63.8, 'FERNS'], [32, 123.8, 'HOT ROCKS'], [231, 123.8, 'THREE-HORNS'], [102, 63.8, 'VISITORS'], [155.6, 123.8, 'KEEP DRIVING'],
]
/** Painted boards with a hole for your face. */
const CUTOUTS: [number, number][] = [[35, 135], [95, 145], [135, 25], [165, 45], [205, 85], [245, 105], [145, 135], [205, 145], [30, 20]]
const CRATES: [number, number][] = [
  [54.6, 76.4], [54.8, 78], [72.4, 114], [25.4, 96], [25.4, 97.6], [57, 114], [64.2, 78], [64.2, 79.6], // round the yard
  [180, 63.8], [181.8, 63.6], [104, 116.2], [105.8, 116.4], [254.4, 116.2], [244, 63.8], [245.8, 63.6], [92, 123.8], // left by the road
]
/** A gate that is shut: solid until somebody drives through it. */
export interface Gate extends Point { wall: Wall; along: 'x' | 'z'; down: boolean; dx: number; dz: number }

/** The park as the truck feels it. `movers` holds whatever is solid and moves: other vehicles, herds and broken tour cars. */
export class Park implements Ground {
  readonly things: Thing[] = [...lamps(), ...YARD_LAMPS.map(([x, z, f]) => thing('lamp', x, z, f)), ...SIGNS.map(([x, z, t]) => thing('sign', x, z, 0, t)), ...CUTOUTS.map(([x, z]) => thing('cutout', x, z)), ...CRATES.map(([x, z]) => thing('crate', x, z))]
  readonly gates: Gate[] = RUNS.filter(w => w.kind === 'gate').map(w => ({ x: (w.x0 + w.x1) / 2, z: (w.z0 + w.z1) / 2, wall: bar(w.x0, w.z0, w.x1, w.z1, THICK.gate), along: w.z0 === w.z1 ? 'x' : 'z', down: false, dx: 0, dz: 0 }))
  movers: Wall[] = []
  readonly walls: Wall[] = [...WALLS, ...this.gates.map(g => g.wall)]
  private soils: Record<string, Soil>
  constructor(snow = false) {
    if (snow) this.walls.push(dot(ICE, ICE.r))
    this.soils = Object.fromEntries(Object.entries(SOILS).map(([k, s]) => [k, snow ? { grip: s.grip * 0.78, drag: s.drag * 1.12, splash: k === 'mud' ? s.splash : k === 'hard' ? undefined : 0xeaf0ff } : s]))
  }
  surfaceAt(x: number, z: number): Soil {
    if (muddy(x, z)) return this.soils.mud
    const k = at(...tileAt(x, z))
    return this.soils[k] ?? (k === '.' && !trodden(x, z) ? this.soils.verge : this.soils.hard)
  }
  heightAt() { return 0 }
  /** Smashes a gate, which stops being in the way. */
  smash(g: Gate, dx: number, dz: number) { g.down = true; g.dx = dx; g.dz = dz; this.walls.splice(this.walls.indexOf(g.wall), 1) }
  postsNear(x: number, z: number) { return this.things.filter(p => !p.down && Math.abs(p.x - x) < 7 && Math.abs(p.z - z) < 7) }
  wallsNear(x: number, z: number, reach = 5) {
    const near = (w: Wall) => x > Math.min(w.x0, w.x1) - w.r - reach && x < Math.max(w.x0, w.x1) + w.r + reach && z > Math.min(w.z0, w.z1) - w.r - reach && z < Math.max(w.z0, w.z1) + w.r + reach
    return [...this.walls, ...this.movers].filter(near)
  }
  /** Middle of the closest roomy tile that is at least `min` metres away and passes the test, on this side of the hedge if possible. */
  clearNear(x: number, z: number, min = 0, ok: (p: Point) => boolean = () => true): Point {
    let best: Point = START, distance = Infinity
    for (const t of roomy) {
      const p = centre(t), d = Math.hypot(p.x - x, p.z - z)
      if (d < min || d > distance || !ok(p)) continue
      const far = d + (room({ x, z }, p) > 0 ? 0 : 15)
      if (far < distance) { best = p; distance = far }
    }
    return best
  }
}
