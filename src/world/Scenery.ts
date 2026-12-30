import { CanvasTexture, Color, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, SRGBColorSpace } from 'three'
import type { Material, Object3D } from 'three'
import { pool, Things } from '../game/Effects'
import { CREAM, DARK } from '../models'
import { at, border, centre, COLS, DIRS, GARAGE, GATES, GREENHOUSE, HATCHERY, ICE, KERB, MUD, muddy, PEN, POND, ROWS, RUNS, sideAt, STATIONS, TILE, tiles, TREES, VOLCANO } from './Park'
import type { Park, Gate, Point, Tile } from './Park'
import { buildings, palm, tree } from './Buildings'
import type { Kit, Label } from './Buildings'
import { Batch, flat, Grid, seeded, shade, snowy } from './Shapes'
import type { Colour } from './Shapes'

type XZ = [number, number]
const TRACK = 0xccae7c, COBBLES = 0xc4b08e, VERGE = 0x86a34a, PLAIN = 0xb3b55a, JUNGLE = 0x5b8a44, FERN = 0x8aa84e, BOG = 0x76895a, ROCK = 0xcf8a5a, SAND = 0xd3bb8c, SEA = 0x3f97a8
const TIMBER = 0x7d5d43, WOOD = 0xa98660
const OUT = 5 // tiles of jungle, beach and sea drawn round the edge

/** Everything that stands still. Colours are neutral: the shift's light sets the mood. */
export class Scenery {
  readonly root = new Group()
  private leaves = snowy()
  private clean = flat()
  private names: MeshLambertMaterial[] = []
  private glow = 0
  private glass = new MeshLambertMaterial({ vertexColors: true })
  private pools: InstancedMesh
  private things: Things
  private gates: { gate: Gate; root: Group; t: number; v: number }[]

  /** nests: where the eggs are. ice: it is snowing, and somebody has turned up in a block of ice. */
  constructor(park: Park, nests: Point[], ice: boolean) {
    const rand = seeded(4711), kit: Kit = { ground: new Grid(), mud: new Grid(), solid: new Grid(), clean: new Grid(), leaves: new Grid(), glass: new Grid(), rand }, { ground } = kit
    for (const t of tiles) ({ '.': track, y: yard, ',': plain, j: jungle, f: ferns, s: swamp, b: badlands } as Record<string, typeof track>)[at(...t)](kit, t)
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (at(c, r) === '#') ground.at(c * TILE, r * TILE).quad(shade(COBBLES, 0.88), TILE, TILE, 0, 0, 0.004); else if (at(c, r) === 'r') dirt(kit, [c, r])
    for (const g of gateways) if (!g.yard) splodge(ground.at(g.x, g.z), shade(TRACK, 0.86), 0, 0, 5.4, 0.0085, rand, 40)
    for (const m of MUD) mud(kit, ...m)
    const labels = buildings(kit)
    borders(kit); pond(kit); island(kit); for (const p of nests) nest(kit, p); for (const s of STATIONS) trough(kit, s)
    TREES.forEach((p, i) => i % 3 ? tree(kit, p.x, p.z, 2.3 + rand() * 0.35) : palm(kit, p.x, p.z, 2.7))
    this.gates = park.gates.map(gate => { const root = new Group(); root.add(fiveBar(10.2).mesh(snowy())); root.position.set(gate.x, 0, gate.z); if (gate.along === 'z') root.rotation.y = Math.PI / 2; return { gate, root, t: 0, v: 0 } })
    this.pools = lights(); this.things = new Things(park.things, board)
    this.root.add(...ground.meshes(snowy(), false), ...kit.mud.meshes(flat(), false), ...kit.solid.meshes(snowy()), ...kit.clean.meshes(this.clean), ...kit.leaves.meshes(this.leaves), ...kit.glass.meshes(this.glass, false), this.pools, this.things.root, ...this.gates.map(g => g.root))
    if (ice) this.root.add(mammoth())
    void document.fonts.load('italic 900 100px Barlow').then(() => {
      const names = labels.map(l => words(...l))
      this.names = names.map(m => m.material); this.shine()
      this.root.add(...names)
    })
  }
  /** leaves: tint for every tree. glow: how brightly everything is lit, 0 to 1. */
  mood(leaves: number, glow: number) {
    this.leaves.color.set(leaves).multiplyScalar(1 + glow * 1.2)
    this.glass.color.set(glow ? 0x6b5a48 : 0xffffff); this.glass.emissive.set(0xffb04a).multiplyScalar(glow)
    this.pools.visible = glow > 0; (this.pools.material as MeshBasicMaterial).opacity = glow ** 2
    this.things.mood(glow); this.glow = glow; this.shine()
  }
  /** Names and the things they are on stand out after dark. */
  private shine() { this.clean.color.setRGB(1 + this.glow * 1.5, 1 + this.glow, 1 + this.glow * 0.5); for (const m of this.names) m.emissive.setScalar(this.glow * 0.75) }
  update(dt: number) {
    this.things.update(dt)
    for (const g of this.gates) { // flat on its face, with a bounce
      if (!g.gate.down || g.t === 1.5 && !g.v) continue
      g.v += 16 * dt; g.t += g.v * dt
      if (g.t > 1.5) { g.t = 1.5; g.v = g.v > 1.5 ? -g.v * 0.3 : 0 }
      const way = g.gate.along === 'x' ? Math.sign(g.gate.dz) || 1 : Math.sign(g.gate.dx) || 1
      g.root.children[0].rotation.x = g.t * way
      g.root.position.y = 0.08
    }
  }
}

/** Painted lettering, lying flat or tilted towards the camera. */
function words(...[text, colour, width, x, z, ry, y, tilt = 0]: Label) {
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')!, font = 'italic 900 150px Barlow, sans-serif'
  ctx.font = font
  canvas.width = Math.ceil(ctx.measureText(text).width) + 30; canvas.height = 150
  ctx.font = font; ctx.fillStyle = colour; ctx.textBaseline = 'middle'; ctx.fillText(text, 15, 80)
  const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace; map.anisotropy = 4
  const m = new Mesh(new PlaneGeometry(width, width * canvas.height / canvas.width).rotateX(-Math.PI / 2), new MeshLambertMaterial({ map, emissive: 0x000000, emissiveMap: map, transparent: true, depthWrite: false }))
  m.position.set(x, y + (tilt ? 0.08 : 0), z); m.rotation.set(tilt, ry, 0); m.receiveShadow = true
  return m
}
/** A wooden board on two legs, leaning back so that it can be read from above. */
function board(text: string) {
  const b = new Batch(), root = new Group(), w = 1 + text.length * 0.42
  for (const s of [-1, 1]) b.box(TIMBER, 0.16, 0.8, 0.16, { x: s * w * 0.35, z: -0.2 })
  b.box(TIMBER, w, 0.16, 1.4, { y: 0.85, rx: 0.5 }).box(WOOD, w - 0.16, 0.02, 1.24, { y: 1.01, rx: 0.5, z: 0.09 })
  root.add(b.mesh())
  void document.fonts.load('italic 900 100px Barlow').then(() => { const t = words(text, '#fff6e4', w - 0.5, 0, 0.12, 0, 1.0, 0.5); root.add(t) })
  return root
}

const tileOf = (g: Grid, t: Tile) => { const c = centre(t); return g.at(c.x, c.z) }
/** Trodden bare: gateways and mud, where nothing grows. */
const gateways = GATES.map(s => ({ ...sideAt(s), yard: at(s[0] + DIRS[s[2]][0], s[1] + DIRS[s[2]][1]) === 'y' }))
const bare = (x: number, z: number, r = 5.4) => muddy(x, z) || gateways.some(g => Math.hypot(g.x - x, g.z - z) < r)
/** A smooth, uneven patch of anything, in any colour. */
function splodge(b: Batch, colour: Colour, x: number, z: number, r: number, y: number, rand: () => number, n = 26, long = 1) {
  const wobble = rand() * 6, odd = rand() * 6
  b.poly(colour, Array.from({ length: n }, (_, i): XZ => { const a = i / n * Math.PI * 2, d = r * (0.9 + 0.09 * Math.sin(a * 2 + wobble) + 0.06 * Math.sin(a * 5 + odd)); return [Math.cos(a) * d * long, Math.sin(a) * d] }), { x, y, z })
}
function tufts(b: Batch, colour: Colour, rand: () => number, n: number, size = 9.4) { for (let i = 0; i < n; i++) b.quad(shade(colour, 0.8 + rand() * 0.42), 0.4 + rand() * 0.9, 0.14 + rand() * 0.2, (rand() - 0.5) * size, (rand() - 0.5) * size, 0.007, rand() * 3) }

/** A lane of packed earth and gravel: two ruts each way, grass creeping in from the verges. */
function track({ ground, rand }: Kit, t: Tile) {
  const b = tileOf(ground, t), ways = DIRS.map((_, d) => d).filter(d => !border(...t, d)), lanes = ways.filter(d => '.y'.includes(at(t[0] + DIRS[d][0], t[1] + DIRS[d][1]))), along = lanes.length === 2 && (lanes[0] + lanes[1]) % 2 === 0, ew = lanes.includes(0)
  b.quad(shade(VERGE, 0.96 + rand() * 0.08), TILE, TILE, 0, 0); tufts(b, VERGE, rand, 16)
  const tone = shade(TRACK, 0.98 + rand() * 0.04), y = 0.01
  b.disc(tone, KERB, 0, 0, y, 24)
  for (const d of ways) { const [x, z] = DIRS[d], field = !lanes.includes(d), w = (field ? 4.3 : KERB) * 2; b.quad(field ? shade(TRACK, 0.9) : tone, x ? 5 : w, x ? w : 5, x * 2.5, z * 2.5, field ? y - 0.003 : y) }
  for (const d of ways) if (ways.includes((d + 1) % 4)) { // round off the inside of each corner
    const [ax, az] = DIRS[d], [bx, bz] = DIRS[(d + 1) % 4], sx = ax + bx, sz = az + bz, a = Math.atan2(-sz, -sx), arc = Array.from({ length: 7 }, (_, i): XZ => { const q = a - Math.PI / 4 + i / 6 * Math.PI / 2; return [sx * 5 + Math.cos(q) * 1.5, sz * 5 + Math.sin(q) * 1.5] })
    b.poly(tone, [...arc, [sx * KERB, sz * KERB]], { y: y + 0.001 })
  }
  if (along) {
    const strip = (o: number, w: number, c: Colour, h: number, l = TILE, a = 0) => b.quad(c, ew ? l : w, ew ? w : l, ew ? a : o, ew ? o : a, h)
    for (const o of [-2.6, -1, 1, 2.6]) strip(o, 0.62, shade(TRACK, 0.93), y + 0.003)
    for (const o of [-2.6, -1, 1, 2.6]) strip(o, 0.3, shade(TRACK, 0.87), y + 0.004)
    const clump = (o: number, r: number, l: number) => { const u = (rand() - 0.5) * (TILE - l * 2), g = shade(VERGE, 0.92 + rand() * 0.14); splodge(b, g, ew ? u : o, ew ? o : u, ew ? r : l, y + 0.005 + rand() * 0.002, rand, 14, ew ? l / r : r / l) }
    for (let i = 0; i < 6; i++) clump((rand() - 0.5) * 0.3, 0.16 + rand() * 0.14, 0.4 + rand() * 0.7) // grass down the middle
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) clump(s * (KERB + 0.12), 0.22 + rand() * 0.26, 0.5 + rand() * 0.8)
  }
  for (let i = 0; i < 9; i++) b.disc(shade(TRACK, i % 2 ? 1.18 : 0.76), 0.08 + rand() * 0.09, (rand() - 0.5) * 6, (rand() - 0.5) * 6, y + 0.007, 5) // stones
}
/** Paving, swept every morning before anybody arrives. */
function yard({ ground, rand }: Kit, t: Tile) {
  const b = tileOf(ground, t)
  for (const u of [-2.5, 2.5]) for (const v of [-2.5, 2.5]) b.quad(shade(COBBLES, 0.94 + rand() * 0.1), 5, 5, u, v)
  for (const o of [-5, 0]) b.quad(shade(COBBLES, 0.82), 0.08, TILE, o, 0, 0.004).quad(shade(COBBLES, 0.82), TILE, 0.08, 0, o, 0.004)
  for (let i = 0; i < 13; i++) b.quad(shade(COBBLES, 0.86 + rand() * 0.2), 0.5 + rand() * 0.4, 0.4, (rand() - 0.5) * 9, (rand() - 0.5) * 9, 0.006, 0)
  for (let i = 0; i < 9; i++) b.quad(shade(0xa9a45a, 0.85 + rand() * 0.3), 0.5 + rand() * 0.6, 0.07, (rand() - 0.5) * 9.4, (rand() - 0.5) * 9.4, 0.009, rand() * 3)
  if (rand() < 0.35) splodge(b, shade(COBBLES, 0.8), (rand() - 0.5) * 5, (rand() - 0.5) * 5, 0.8 + rand(), 0.007, rand)
}
function plain({ ground, solid, rand }: Kit, t: Tile) {
  const b = tileOf(ground, t), s = tileOf(solid, t), c = centre(t)
  b.quad(shade(PLAIN, 0.97 + rand() * 0.06), TILE, TILE, 0, 0)
  for (let i = 0; i < 2; i++) splodge(b, shade(PLAIN, i ? 1.07 : 0.92), (rand() - 0.5) * 5, (rand() - 0.5) * 5, 1.4 + rand() * 1.1, 0.004 + i * 0.001, rand)
  tufts(b, PLAIN, rand, 18)
  if (rand() < 0.3) print(b, shade(PLAIN, 0.78), (rand() - 0.5) * 6, (rand() - 0.5) * 6, 1.1, rand() * 6)
  for (let i = 0; i < 4; i++) { const x = (rand() - 0.5) * 9, z = (rand() - 0.5) * 9; if (!bare(c.x + x, c.z + z)) for (let k = 0; k < 4; k++) s.box(shade(0xd9c46a, 0.85 + rand() * 0.3), 0.08, 0.5 + rand() * 0.4, 0.08, { x: x + (rand() - 0.5) * 0.4, z: z + (rand() - 0.5) * 0.4, rx: (rand() - 0.5) * 0.7, rz: (rand() - 0.5) * 0.7 }) }
}
/** Dark, damp and full of leaves the size of doors. */
function jungle(kit: Kit, t: Tile) {
  const { ground, solid, rand } = kit, b = tileOf(ground, t), s = tileOf(solid, t), c = centre(t)
  b.quad(shade(JUNGLE, 0.95 + rand() * 0.08), TILE, TILE, 0, 0)
  for (let i = 0; i < 4; i++) splodge(b, shade(JUNGLE, i % 2 ? 1.14 : 0.84), (rand() - 0.5) * 6.4, (rand() - 0.5) * 6.4, 1 + rand() * 1.1, 0.004 + i * 0.001, rand)
  tufts(b, JUNGLE, rand, 16)
  for (let i = 0; i < 7; i++) { const x = (rand() - 0.5) * 9.4, z = (rand() - 0.5) * 9.4; if (!bare(c.x + x, c.z + z) && Math.max(Math.abs(x), Math.abs(z)) > 2.2) frond(s, x, z, 0.6 + rand() * 0.4, [0x4f8f3c, 0x6aa84a, 0x3f7f45][i % 3], rand, 6) }
  if (rand() < 0.5) s.blob([0xe5583a, 0xf08fae, 0xffc94d][Math.floor(rand() * 3)], 0.24, { x: 3 - rand() * 6, y: 0.35, z: 3.9 }, 0)
}
/** Waist high, for a truck. */
function ferns({ ground, solid, rand }: Kit, t: Tile) {
  const b = tileOf(ground, t), s = tileOf(solid, t), c = centre(t)
  b.quad(shade(FERN, 0.95 + rand() * 0.07), TILE, TILE, 0, 0); tufts(b, FERN, rand, 20)
  splodge(b, shade(FERN, 0.88), (rand() - 0.5) * 5, (rand() - 0.5) * 5, 1.4 + rand() * 1.2, 0.004, rand)
  for (let i = 0; i < 12; i++) { const x = (rand() - 0.5) * 9.4, z = (rand() - 0.5) * 9.4; if (!bare(c.x + x, c.z + z)) frond(s, x, z, 0.62 + rand() * 0.45, [0x7fb84a, 0x9ccf5a, 0x6aa24a][i % 3], rand, 7) }
}
/** Standing water, stumps and things that go plop. */
function swamp({ ground, solid, rand }: Kit, t: Tile) {
  const b = tileOf(ground, t), s = tileOf(solid, t), c = centre(t)
  b.quad(shade(BOG, 0.94 + rand() * 0.08), TILE, TILE, 0, 0); tufts(b, BOG, rand, 14)
  for (let i = 0; i < 3; i++) { const x = (rand() - 0.5) * 6, z = (rand() - 0.5) * 6, r = 0.9 + rand() * 1.1; splodge(b, 0x5a7048, x, z, r * 1.2, 0.004 + i * 0.002, rand); splodge(b, 0x5f9a92, x, z, r, 0.005 + i * 0.002, rand, 26, 1.25); if (rand() < 0.6) b.disc(0x9ccf5a, 0.32, x + 0.4, z - 0.2, 0.012, 8) }
  for (let i = 0; i < 9; i++) { const x = (rand() - 0.5) * 9.4, z = (rand() - 0.5) * 9.4; if (bare(c.x + x, c.z + z)) continue; s.box(shade(0x8fa04a, 0.85 + rand() * 0.4), 0.1, 0.8 + rand() * 0.6, 0.1, { x, z, rz: (rand() - 0.5) * 0.4, rx: (rand() - 0.5) * 0.4 }); if (i % 2) s.cylinder(0x6b4a30, 0.1, 0.4, { x, y: 0.85, z }, 6) }
  if (rand() < 0.3) { const x = (rand() < 0.5 ? -1 : 1) * 3.8, z = (rand() - 0.5) * 5; if (!bare(c.x + x, c.z + z)) s.cylinder(0x5f4a38, 0.42, 0.7, { x, z }, 7, 0.32).cylinder(0xb0946a, 0.3, 0.04, { x, y: 0.7, z }, 7) }
}
/** Red rock, cracked mud and the odd bit of somebody. */
function badlands({ ground, solid, rand }: Kit, t: Tile) {
  const b = tileOf(ground, t), s = tileOf(solid, t), c = centre(t)
  b.quad(shade(ROCK, 0.96 + rand() * 0.06), TILE, TILE, 0, 0)
  for (let i = 0; i < 3; i++) splodge(b, shade(ROCK, [1.1, 0.88, 1.18][i]), (rand() - 0.5) * 6, (rand() - 0.5) * 6, 1.2 + rand() * 1.3, 0.004 + i * 0.001, rand)
  for (let i = 0; i < 12; i++) b.quad(shade(ROCK, 0.68), 0.6 + rand() * 1.2, 0.08, (rand() - 0.5) * 9, (rand() - 0.5) * 9, 0.008, rand() * 3)
  for (let i = 0; i < 4; i++) { const x = (rand() - 0.5) * 9.4, z = (rand() - 0.5) * 9.4, r = 0.2 + rand() * 0.34; if (!bare(c.x + x, c.z + z)) s.blob(shade(0xb06a48, 0.85 + rand() * 0.35), r, { x, y: r * 0.4, z, ry: rand() * 6 }, 0) }
  if (rand() < 0.18) { const x = (rand() - 0.5) * 6, z = 3.4; s.box(0xf3ead6, 1.1, 0.14, 0.16, { x, y: 0.05, z, ry: 0.5 }); for (const e of [-1, 1]) s.blob(0xf3ead6, 0.18, { x: x + e * 0.52 * Math.cos(0.5), y: 0.14, z: z - e * 0.52 * Math.sin(0.5) }, 0) }
}
/** Her pen: scratched bare. */
function dirt({ ground, rand }: Kit, t: Tile) {
  const b = tileOf(ground, t)
  b.quad(shade(SAND, 0.94 + rand() * 0.05), TILE, TILE, 0, 0)
  for (let i = 0; i < 2; i++) splodge(b, shade(SAND, i ? 1.07 : 0.88), (rand() - 0.5) * 6, (rand() - 0.5) * 6, 1.3 + rand() * 1.4, 0.004 + i * 0.001, rand)
  for (let i = 0; i < 8; i++) b.quad(shade(SAND, 0.8), 0.4 + rand(), 0.12, (rand() - 0.5) * 9, (rand() - 0.5) * 9, 0.007, rand() * 3)
  if (rand() < 0.45) print(b, shade(SAND, 0.7), (rand() - 0.5) * 6, (rand() - 0.5) * 6, 1.6, rand() * 6)
}
/** Three toes, `r` long. */
function print(b: Batch, colour: Colour, x: number, z: number, r: number, turn: number) {
  for (const k of [-1, 0, 1]) { const a = turn + k * 0.55; b.quad(colour, 0.3 * r, r, x + Math.sin(a) * r * 0.5, z + Math.cos(a) * r * 0.5, 0.009 + k * 0.0005, a) }
  b.disc(colour, 0.32 * r, x, z, 0.0105, 9)
}
/** Leaves from one root, arching out. */
function frond(b: Batch, x: number, z: number, r: number, colour: number, rand: () => number, n: number) {
  const a = rand() * 6
  for (let i = 0; i < n; i++) { const q = a + i / n * Math.PI * 2, c = shade(colour, 0.84 + rand() * 0.34); b.box(c, r * 0.36, 0.05, r * 0.75, { x: x + Math.sin(q) * r * 0.36, y: r * 0.5, z: z + Math.cos(q) * r * 0.36, ry: q, rx: -0.45 }).box(c, r * 0.24, 0.05, r * 0.6, { x: x + Math.sin(q) * r * 0.92, y: r * 0.5, z: z + Math.cos(q) * r * 0.92, ry: q, rx: 0.5 }) }
}
/** A ring of sticks, big enough to park in. */
function nest({ ground, solid, rand }: Kit, p: Point) {
  const g = ground.at(p.x, p.z), s = solid.at(p.x, p.z)
  splodge(g, 0x8a6a44, 0, 0, 2.5, 0.014, rand, 30); splodge(g, 0xc9a66a, 0, 0, 1.7, 0.017, rand, 30)
  for (let i = 0; i < 44; i++) { const a = i / 44 * Math.PI * 2, r = 1.75 + rand() * 0.45; s.box(shade([0x8a6a44, 0xa9845a, 0x6f5236][i % 3], 0.85 + rand() * 0.4), 1.1 + rand() * 0.6, 0.12, 0.13, { x: Math.cos(a) * r, y: 0.04 + rand() * 0.24, z: Math.sin(a) * r, ry: Math.PI / 2 - a + (rand() - 0.5) * 0.9, rz: (rand() - 0.5) * 0.25 }) }
}
/** At every feeding station: a trough, empty, and a mat to stop on. */
function trough({ ground, solid }: Kit, s: typeof STATIONS[number]) {
  const p = troughAt(s), a = Math.atan2(s.bay.x - s.at.x, s.bay.z - s.at.z), b = solid.put(p, a)
  b.box(TIMBER, 2.6, 0.16, 1.1, { y: 0.12 }); for (const k of [-1, 1]) b.box(WOOD, 2.6, 0.55, 0.12, { y: 0.12, z: k * 0.52 }).box(WOOD, 0.12, 0.55, 1.1, { x: k * 1.26, y: 0.12 })
  ground.at(p.x, p.z).quad(shade(TRACK, 0.82), 4.4, 3, 0, 0, 0.012, a)
}
/** Between somebody hungry and the truck. */
export const troughAt = ({ at: a, bay: b }: { at: Point; bay: Point }): Point => ({ x: a.x + (b.x - a.x) * 0.52, z: a.z + (b.z - a.z) * 0.52 })
/** Wet, brown and rutted, with the sky in it. */
function mud({ mud, rand }: Kit, x: number, z: number, r: number) {
  const b = mud.at(x, z)
  splodge(b, 0xa9855a, 0, 0, r * 1.2, 0.02, rand, 40); splodge(b, 0x8a6643, 0, 0, r * 1.05, 0.024, rand, 40); splodge(b, 0x71502f, 0, 0, r * 0.88, 0.028, rand, 40)
  const turn = rand() * 3, along = (u: number, v: number): XZ => [Math.cos(turn) * u - Math.sin(turn) * v, Math.sin(turn) * u + Math.cos(turn) * v]
  for (const v of [-1.35, -0.75, 0.7, 1.3]) { const bend = (rand() - 0.5) * 0.8, n = 9, edge = (w: number) => Array.from({ length: n }, (_, i): XZ => { const t = i / (n - 1) * 2 - 1; return along(t * r * 0.95, v + bend * t * t + w * (1 - t * t)) }); b.poly(0x5f4227, [...edge(0.17), ...edge(-0.17).reverse()], { y: 0.031 }) } // wheel tracks
  for (let i = 0; i < 4; i++) { const [u, v] = along((i - 1.5) * r * 0.42, (rand() - 0.5) * r * 0.9), q = 0.42 + rand() * 0.34; splodge(b, 0x8fa6ad, u, v, q, 0.036 + i * 0.002, rand, 20, 1.7); splodge(b, 0xc3d3d6, u - q * 0.25, v - q * 0.2, q * 0.42, 0.037 + i * 0.002, rand, 16, 2) } // puddles
  for (let i = 0; i < 14; i++) { const a = rand() * 6.3; b.disc(0x7c5838, 0.1 + rand() * 0.16, Math.cos(a) * r * (1.12 + rand() * 0.22), Math.sin(a) * r * (1.12 + rand() * 0.22), 0.02, 7) }
}

/** A gate `w` metres wide, lying along x with its foot at the origin. */
function fiveBar(w: number, b = new Batch(), at = { x: 0, z: 0 }, ry = 0) {
  const put = (c: Colour, l: number, h: number, u: number, y: number, rz = 0) => b.box(c, l, h, 0.1, { x: at.x + Math.cos(ry) * u, y, z: at.z - Math.sin(ry) * u, ry, rz })
  const n = w > 7 ? 2 : 1, l = w / n - 0.15
  for (let k = 0; k < n; k++) {
    const m = (k - (n - 1) / 2) * w / n
    for (let i = 0; i < 5; i++) put(CREAM, l, 0.12, m, 0.25 + i * 0.27)
    for (const s of [-1, 0, 1]) put(shade(CREAM, 0.88), 0.14, 1.35, m + s * (l / 2 - 0.06), 0.18)
    put(shade(CREAM, 0.88), Math.hypot(l / 2, 1.1), 0.1, m - l / 4, 0.75, 0.42 * 5 / l)
  }
  return b
}
/** Hedges, boulders, rails and her fence, with a gatepost each side of every way through. */
function borders(kit: Kit) {
  const { solid, leaves, rand } = kit
  for (const { kind, x0, z0, x1, z1 } of RUNS) {
    const l = Math.hypot(x1 - x0, z1 - z0), ew = z0 === z1, step = { hedge: 2, stone: 1.15, fence: 2.5, pen: 5, edge: 0, gate: 0 }[kind], n = Math.max(1, Math.round(l / (step || 1))), edge = [x0, x1].every(x => x <= 5 || x >= COLS * 10 - 15) || [z0, z1].every(z => z <= 5 || z >= ROWS * 10 - 15)
    if (!step) continue
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, d = l / n, box = (b: Batch, c: Colour, len: number, h: number, w: number, y: number, more = {}) => b.box(c, ew ? len : w, h, ew ? w : len, { y, ...more })
      if (kind === 'hedge') {
        const b = leaves.at(x, z), h = (edge ? 1.75 : 1.25) + rand() * 0.25, w = 1.1 + rand() * 0.15, c = shade(0xffffff, 0.56 + rand() * 0.1)
        b.taper(c, ew ? d + 0.1 : w, h, ew ? w : d + 0.1, ew ? d + 0.05 : w * 0.72, ew ? w * 0.72 : d + 0.05)
        for (let k = 0; k < 2; k++) { const u = (k - 0.5) * d * 0.6, v = (rand() - 0.5) * 0.45; b.blob(shade(0xffffff, 0.66 + rand() * 0.26), 0.44 + rand() * 0.2, { x: ew ? u : v, y: h - 0.05, z: ew ? v : u, sy: 0.6, ry: rand() * 6 }) }
        if (rand() < 0.2) solid.at(x, z).blob(rand() < 0.5 ? 0xfdf8ea : 0xe667a3, 0.13, { x: ew ? (rand() - 0.5) * d : 0.5, y: h * 0.8, z: ew ? 0.5 : (rand() - 0.5) * d }, 0)
        if (rand() < (edge ? 0.16 : 0.05)) tree(kit, x + (x < 5 ? -2.2 : x > COLS * 10 - 20 ? 2.2 : 0) * (ew ? 0 : 1), z + (ew && edge ? z < 10 ? -2.2 : 2.2 : 0), edge ? 1.7 + rand() * 0.7 : 1.35)
      } else if (kind === 'stone') {
        const b = solid.at(x, z), c = 0xb98a68, r = 0.56 + rand() * 0.2, off = (rand() - 0.5) * 0.24
        b.blob(shade(c, 0.86 + rand() * 0.3), r, { x: ew ? 0 : off, y: r * 0.5, z: ew ? off : 0, sy: 0.95, ry: rand() * 6, rx: rand() * 0.6 }, 0)
        if (rand() < 0.5) b.blob(shade(c, 0.95 + rand() * 0.3), r * 0.55, { x: ew ? 0.35 : off, y: r * 1.15, z: ew ? off : 0.35, ry: rand() * 6 }, 0)
      } else if (kind === 'pen') { // ten thousand volts, and it has never stopped her
        const b = solid.at(x, z), c = kit.clean.at(x, z)
        for (const y of [0.5, 1.1, 1.7, 2.3, 2.9]) box(b, 0x8f9aa2, d, 0.06, 0.06, y)
        for (const e of i === n - 1 ? [-1, 1] : [-1]) { const px = ew ? e * d / 2 : 0, pz = ew ? 0 : e * d / 2; b.box(0x565d66, 0.42, 3.4, 0.42, { x: px, z: pz }).box(0xffbe3d, 0.46, 0.4, 0.46, { x: px, y: 2.5, z: pz }).box(0x26272d, 0.48, 0.14, 0.48, { x: px, y: 2.63, z: pz }); c.blob((i + (e > 0 ? 1 : 0)) % 2 ? 0xff5a3a : 0xffbe3d, 0.24, { x: px, y: 3.55, z: pz }, 0) }
      } else {
        const b = solid.at(x, z); for (const y of [0.4, 0.78, 1.12]) box(b, shade(WOOD, 0.95 + rand() * 0.15), d, 0.13, 0.09, y)
        b.box(shade(TIMBER, 1.1), 0.2, 1.4, 0.2, { x: ew ? -d / 2 : 0, z: ew ? 0 : -d / 2 }); if (i === n - 1) b.box(shade(TIMBER, 1.1), 0.2, 1.4, 0.2, { x: ew ? d / 2 : 0, z: ew ? 0 : d / 2 })
      }
    }
  }
  const ends = RUNS.filter(w => w.kind !== 'gate' && w.kind !== 'edge').flatMap(w => [[w.x0, w.z0, w.x1 - w.x0, w.z1 - w.z0], [w.x1, w.z1, w.x0 - w.x1, w.z0 - w.z1]])
  for (const [c, r, d] of GATES) {
    const p = sideAt([c, r, d]), [x, z] = DIRS[d], yard = at(c + x, r + z) === 'y', ew = d % 2 === 1
    let hung = yard
    for (const s of [1, -1]) {
      const [ex, ez, lx, lz] = ends.reduce((a, b) => { const off = ([u, v]: number[]) => ((ew ? u - p.x : v - p.z) * s < 3 || Math.abs(ew ? v - p.z : u - p.x) > 0.1 ? 99 : Math.abs(ew ? u - p.x : v - p.z)); return off(b) < off(a) ? b : a }), gap = Math.abs(ew ? ex - p.x : ez - p.z)
      if (gap > 7 || (ew ? ex - p.x : ez - p.z) * s < 3) continue
      const b = solid.at(ex, ez)
      if (yard) b.box(0xb98a68, 0.95, 1.9, 0.95).box(0xf3ead6, 1.15, 0.22, 1.15, { y: 1.9 }).cone(0xf3ead6, 0.36, 1, { y: 2.1, rx: -0.3 }, 6)
      else b.box(TIMBER, 0.34, 1.75, 0.34).taper(shade(TIMBER, 0.8), 0.4, 0.16, 0.4, 0.1, 0.1, { y: 1.75 })
      if (hung || gap < 5.9 || Math.hypot(lx, lz) < 6.4) continue
      hung = true // swung right back against the hedge, on the inside
      fiveBar(5.6, b, ew ? { x: s * 3, z: z * 0.95 } : { x: x * 0.95, z: s * 3 }, ew ? 0 : Math.PI / 2)
    }
  }
}
function pond({ ground, solid, rand }: Kit) {
  const { x0, x1, z, r } = POND, x = (x0 + x1) / 2, g = ground.at(x, z), h = (x1 - x0) / 2
  const shape = (d: number, k: number): XZ[] => Array.from({ length: 28 }, (_, i) => { const a = i / 28 * Math.PI * 2, q = d * (1 + Math.sin(a * 3 + 1) * 0.03 + Math.sin(a * 5) * 0.02 * k); return [Math.cos(a) * q + Math.sign(Math.cos(a)) * h * Math.min(1, Math.abs(Math.cos(a)) * 2), Math.sin(a) * q] })
  g.poly(0x8a7a4a, shape(r + 0.5, 1), { y: 0.012 }).poly(0x4f8595, shape(r - 0.3, 1), { y: 0.016 }).poly(0x5f9dad, shape(r - 1.3, 0.6), { y: 0.02 }).poly(0x71b1bf, shape(r - 3, 0.4), { y: 0.024, x: -0.6, z: -0.5 })
  for (let i = 0; i < 5; i++) { const a = 0.4 + i * 1.3; g.disc(0x74a04e, 0.5, Math.cos(a) * (h + 4.4), Math.sin(a) * 5.2, 0.03, 9).disc(0xf3a9c4, 0.18, Math.cos(a) * (h + 4.4) + 0.1, Math.sin(a) * 5.2, 0.034, 6) }
  for (let i = 0; i < 46; i++) { // reeds round the edge
    const a = rand() * Math.PI * 2, u = Math.cos(a) * (r + 0.1) + Math.sign(Math.cos(a)) * h, v = Math.sin(a) * (r + 0.1)
    const s = solid.at(x + u, z + v); s.box(shade(0x7f9a48, 0.85 + rand() * 0.4), 0.1, 0.9 + rand() * 0.7, 0.1, { rz: (rand() - 0.5) * 0.3, rx: (rand() - 0.5) * 0.3 }); if (i % 3 === 0) s.cylinder(0x6b4a30, 0.09, 0.4, { y: 1.2 }, 6)
  }
}
/** Past the outer hedge: more jungle, a beach, and a very good reason why nothing has ever got out. */
function island(kit: Kit) {
  const { ground: g, solid, rand } = kit
  for (let r = -OUT; r < ROWS + OUT; r++) for (let c = -OUT; c < COLS + OUT; c++) {
    if (at(c, r) !== 'x') continue
    const x = c * TILE, z = r * TILE, b = g.at(x, z), out = Math.max(-c, c - COLS + 1, -r, r - ROWS + 1, 0)
    b.quad(out > 2 ? SEA : out === 2 ? shade(SAND, 1.06) : shade(out ? JUNGLE : VERGE, 0.95 + rand() * 0.08), TILE, TILE, 0, 0)
    if (!out) { tufts(b, VERGE, rand, 8); continue }
    if (out === 1) { tufts(b, JUNGLE, rand, 6); for (let i = 0; i < 2; i++) (rand() < 0.45 ? palm : tree)(kit, x + (rand() - 0.5) * 8, z + (i - 0.5) * 5 + (rand() - 0.5) * 3, 1.7 + rand() * 1.1) }
    if (out === 2) { for (let i = 0; i < 7; i++) b.quad(shade(SAND, 0.92 + rand() * 0.2), 0.8 + rand(), 0.14, (rand() - 0.5) * 9, (rand() - 0.5) * 9, 0.006, rand() * 3); if (rand() < 0.3) palm(kit, x + (rand() - 0.5) * 7, z + (rand() - 0.5) * 7) }
    if (out === 3) { splodge(b, 0x6fc0c4, 0, 0, 6, 0.004, rand, 20); if (rand() < 0.3) solid.at(x, z).blob(0x8a8578, 0.9, { x: 2, y: 0.1, z: -1, sy: 0.7, ry: rand() * 6 }, 0) }
    if (out > 2) for (let i = 0; i < 4; i++) b.quad(shade(SEA, 1.2 + rand() * 0.25), 1.2 + rand() * 1.8, 0.14, (rand() - 0.5) * 8, (rand() - 0.5) * 9, 0.008)
  }
}

/** Pools of light over the doors and across the yard, after dark. The lamps by the lanes have their own. */
function lights() {
  const spots: [number, number, number, number][] = [
    [HATCHERY.bay.x, HATCHERY.bay.z - 2, 9, 0xffc27a], [GREENHOUSE.bay.x, GREENHOUSE.bay.z - 2, 9, 0xbff0a0], [GARAGE.bay.x, GARAGE.bay.z - 2, 11, 0xffd9a0], [62, 94, 20, 0xffd9b0], [85, 117, 8, 0xffb060], [VOLCANO.x, VOLCANO.z, 15, 0xff7a3a],
    ...STATIONS.map((s): [number, number, number, number] => [s.bay.x, s.bay.z, 7, 0xffd9a0]), ...[[107, 67], [173, 67], [107, 113], [173, 113]].map(([x, z]): [number, number, number, number] => [x, z, 10, 0xff5a3a]), [PEN.nest.x, PEN.nest.z, 17, 0x9fb8ff],
  ]
  const pools = new InstancedMesh(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), pool(0xffffff), spots.length), m = new Matrix4()
  spots.forEach(([x, z, r, colour], i) => { pools.setMatrixAt(i, m.makeScale(r, 1, r).setPosition(x, 0.13 + i * 0.0002, z)); pools.setColorAt(i, new Color(colour).multiplyScalar(r > 12 ? 0.16 : 0.4)) })
  pools.frustumCulled = false
  return pools
}

/** Dug up last week, and put in the yard until somebody decides what to do. */
function mammoth() {
  const b = new Batch(), root = new Group(), fur = 0x8a5a38
  b.blob(fur, 1, { y: 1.45, sz: 1.15 }).blob(shade(fur, 1.15), 0.72, { y: 2.05, z: 0.95 }).blob(shade(fur, 0.85), 0.5, { y: 2.65, z: 0.85 })
  for (const s of [-1, 1]) { for (const z of [-0.6, 0.6]) b.cylinder(shade(fur, 0.8), 0.3, 1, { x: s * 0.5, z }, 8); b.box(CREAM, 0.13, 0.13, 0.9, { x: s * 0.42, y: 1.5, z: 1.6, rx: 0.3 }).box(CREAM, 0.12, 0.6, 0.12, { x: s * 0.42, y: 1.4, z: 2 }).box(shade(fur, 0.9), 0.14, 0.6, 0.45, { x: s * 0.72, y: 1.9, z: 0.85 }).blob(DARK, 0.09, { x: s * 0.36, y: 2.3, z: 1.52 }, 0) }
  b.cylinder(shade(fur, 0.95), 0.18, 1.3, { y: 0.75, z: 1.65 }, 7)
  const ice = new Mesh(new Batch().box(0x9fdcf5, 3.2, 3.4, 4.3).geometry(), new MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.46, emissive: 0x3f7f9f, emissiveIntensity: 0.35, depthWrite: false }))
  const edges = new Batch(); for (const s of [-1, 1]) for (const t of [-1, 1]) edges.box(0xeafaff, 0.12, 0.12, 4.36, { x: s * 1.6, y: t > 0 ? 3.34 : 0, z: 0 }).box(0xeafaff, 3.26, 0.12, 0.12, { y: t > 0 ? 3.34 : 0, z: s * 2.15 }).box(0xeafaff, 0.12, 3.4, 0.12, { x: s * 1.6, z: t * 2.15 })
  root.add(b.mesh(), edges.mesh(flat(), false), ice); root.position.set(ICE.x, 0, ICE.z); root.rotation.y = 0.35
  return root
}
export function dispose(o: Object3D) {
  o.traverse(c => { const m = c as Mesh; m.geometry?.dispose(); (m as InstancedMesh).isInstancedMesh && (m as InstancedMesh).dispose(); for (const x of [m.material ?? []].flat() as Material[]) { (x as MeshBasicMaterial).map?.dispose(); x.dispose() } })
}
