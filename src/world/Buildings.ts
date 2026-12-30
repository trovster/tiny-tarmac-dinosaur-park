import { BufferAttribute, BufferGeometry } from 'three'
import { CREAM, DARK, egg, LEAVES, STEEL } from '../models'
import { GARAGE, GREENHOUSE, HATCHERY, HEAP, PEN, VOLCANO } from './Park'
import { Batch, shade } from './Shapes'
import type { Colour, Grid, Place } from './Shapes'

/** clean: like solid, but no snow settles on it and it is lit up at night, for whatever has to be recognised. mud: no snow settles on that either. */
export interface Kit { ground: Grid; mud: Grid; solid: Grid; clean: Grid; leaves: Grid; glass: Grid; rand: () => number }
/** Lettering for Scenery.ts to paint: text, colour, width (m), x, z, turn, height and tilt towards the camera. */
export type Label = [text: string, colour: string, width: number, x: number, z: number, ry: number, y: number, tilt?: number]
type YZ = [y: number, z: number]

const WINDOW = 0x5f8494, WOOD = 0x9a7550, TIMBER = 0x7d5d43, STONE = 0xb0a892, THATCH = 0xb98d48, BONE = 0xf3ead6

/** A roof with its ridge along x, through points from the southern eave over to the northern one. `end` fills in the gables. */
function roof(b: Batch, colour: Colour, w: number, line: YZ[], place: Place = {}, end?: Colour) {
  const x = w / 2, pos: number[] = [], ends: number[] = []
  for (let i = 1; i < line.length; i++) { const [y0, z0] = line[i - 1], [y1, z1] = line[i]; pos.push(-x, y0, z0, x, y0, z0, x, y1, z1, -x, y0, z0, x, y1, z1, -x, y1, z1) }
  for (let i = 2; i < line.length; i++) for (const s of [-1, 1]) for (const [y, z] of s < 0 ? [line[0], line[i - 1], line[i]] : [line[0], line[i], line[i - 1]]) ends.push(s * x, y, z)
  const add = (p: number[], c: Colour) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); b.add(g, c, place) }
  add(pos, colour); if (end !== undefined) add(ends, end)
}
/** The same in strips, like planks or sheets of tin, so it looks laid rather than poured. */
function strips(b: Batch, colour: number, w: number, n: number, line: YZ[], place: Place = {}, rough = 0.09) {
  for (let i = 0; i < n; i++) roof(b, shade(colour, 1 + (((i * 7) % 5) / 4 - 0.5) * 2 * rough), w / n, line, { ...place, x: (place.x ?? 0) - w / 2 + (i + 0.5) * w / n })
}
const up = (line: YZ[], by: number): YZ[] => line.map(([y, z]) => [y + by, z])

/** Where the eggs go: a warm glass dome, and the biggest egg that anybody has ever seen over the door. It is plaster. */
function hatchery(kit: Kit, labels: Label[]) {
  const { x, z } = HATCHERY, b = kit.solid.put({ x, z }), c = kit.clean.put({ x, z }), g = kit.glass.put({ x, z }), wall = 0xe9dcc0, trim = 0x2f8f8a
  b.box(shade(STONE, 0.9), 29, 0.6, 18.4).box(wall, 28, 4, 17.6, { y: 0.4 }).box(trim, 28.6, 0.5, 18.2, { y: 4.3 }).box(0xcfc3a6, 27.4, 0.12, 17, { y: 4.72 })
  // The dome, in rings of panes.
  const R = 7.4, cz = -1.2
  b.cylinder(CREAM, R + 0.6, 0.5, { y: 4.7, z: cz }, 28)
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI / 2, n = (i + 1) / 5 * Math.PI / 2, r0 = Math.cos(a) * R, r1 = Math.max(0.2, Math.cos(n) * R), y0 = Math.sin(a) * R * 0.62, y1 = Math.sin(n) * R * 0.62; g.cylinder(i % 2 ? 0x9fd8d2 : 0x8accc8, r0, y1 - y0, { y: 5.1 + y0, z: cz }, 20, r1); b.cylinder(CREAM, r0 + 0.07, 0.14, { y: 5.05 + y0, z: cz }, 20) }
  for (let k = 0; k < 10; k++) for (let i = 0; i < 4; i++) { const q = k / 10 * Math.PI * 2, a = (i + 0.5) / 5 * Math.PI / 2, l = Math.hypot(Math.sin(a), Math.cos(a) * 0.62) * R * Math.PI / 10, r = Math.cos(a) * R + 0.02; b.offset = { x: x + Math.sin(q) * r, y: 5.1 + Math.sin(a) * R * 0.62, z: z + cz + Math.cos(q) * r, ry: q, rx: Math.atan2(Math.cos(a) * 0.62, Math.sin(a)) }; b.box(CREAM, 0.15, 0.14, l + 0.1, { y: -0.05 }) }
  b.offset = { x, z }; b.cylinder(0xffbe3d, 0.8, 0.7, { y: 5.1 + R * 0.6, z: cz }, 10)
  // The way in, with a warm light behind it.
  const f = 8.9
  b.box(trim, 7, 4.9, 1.6, { z: f - 0.6 }); c.box(0x3a2a20, 4.4, 3, 0.2, { y: 0.4, z: f + 0.24 }).box(0xffc27a, 3.8, 2.3, 0.22, { y: 0.4, z: f + 0.26 }).box(WOOD, 4.6, 0.16, 1.6, { y: 0.2, z: f + 0.9 })
  b.box(CREAM, 5.4, 0.3, 2.4, { y: 4.85, z: f - 0.2 }); c.offset = { x, y: 5.1, z: z + f - 0.4 }; egg(c, 0, 3.4); c.offset = { x, z }
  for (const s of [-1, 1]) for (const u of [6, 10.4]) { b.box(CREAM, 2.6, 1.9, 0.14, { x: s * u, y: 1.2, z: 8.84 }); g.box(WINDOW, 2.2, 1.5, 0.16, { x: s * u, y: 1.4, z: 8.86 }) }
  labels.push(['HATCHERY', '#2f7f7a', 9.8, x - 8.3, z + 7.4, 0, 4.9])
}
/** Some of the panes are open, and you can see what is growing. */
function greenhouse(kit: Kit, labels: Label[]) {
  const { x, z } = GREENHOUSE, b = kit.solid.put({ x, z }), c = kit.clean.put({ x, z }), g = kit.glass.put({ x, z }), w = 28, line: YZ[] = [[2.6, 4.2], [5, 0], [2.6, -4.2]]
  b.box(shade(STONE, 0.92), w, 0.8, 8.4).box(0x6b4a30, w - 0.8, 0.2, 7.6, { y: 0.7 })
  for (let i = 0; i < 24; i++) for (let k = 0; k < 4; k++) b.blob(shade(LEAVES[(i + k) % 5], 0.86 + kit.rand() * 0.2), 0.62, { x: -13 + i * 1.13, y: 1.25, z: -2.8 + k * 1.9, sy: 0.75, ry: i + k })
  for (let i = 0; i < 14; i++) {
    const u = -w / 2 + (i + 0.5) * 2, open = [1, 3, 10, 12].includes(i)
    roof(g, i % 2 ? 0xa9ded2 : 0x9bd3c8, 1.86, open ? [line[1], line[2]] : line, { x: u }); if (open) roof(g, 0xa9ded2, 1.86, [[3.6, 5.4], [5.3, 1.4]], { x: u })
    for (const s of [-1, 1]) g.box(0x9bd3c8, 1.86, 1.9, 0.1, { x: u, y: 0.8, z: s * 4.1 })
  }
  for (let i = 0; i <= 14; i++) { const u = -w / 2 + i * 2; roof(b, CREAM, 0.16, up(line, 0.05), { x: u }); for (const s of [-1, 1]) b.box(CREAM, 0.16, 1.9, 0.2, { x: u, y: 0.8, z: s * 4.15 }) }
  b.box(CREAM, w + 0.2, 0.18, 0.3, { y: 4.95 }); for (const s of [-1, 1]) b.box(CREAM, w + 0.2, 0.18, 0.24, { y: 2.55, z: s * 4.2 })
  c.box(TIMBER, 3.4, 2.4, 0.3, { y: 0.1, z: 4.2 }).box(0x2f3f2c, 2.8, 2, 0.34, { y: 0.1, z: 4.24 }).box(0x3f9a5f, 8.6, 0.14, 1.7, { y: 2.7, z: 4.9, rx: 0.3 })
  labels.push(['LETTUCE', '#fff6e4', 7.4, x, z + 4.95, 0, 2.8, 0.3])
  for (let i = 0; i < 3; i++) { c.box(WOOD, 1.5, 0.7, 1, { x: 6 + i * 2.2, z: 5 }); for (let k = 0; k < 3; k++) c.blob(LEAVES[(i + k) % 5], 0.36, { x: 5.55 + i * 2.2 + k * 0.45, y: 0.85, z: 5 }) }
}
/** Open at the front, with a tin roof. Everything in here has been sat on. */
function garage(kit: Kit, labels: Label[]) {
  const { x, z } = GARAGE, b = kit.solid.put({ x, z }), line: YZ[] = [[4.1, 4.9], [5.6, -4.7], [4.4, -4.8]], tin = 0xb5654a
  kit.ground.at(x, z).quad(0x5a534c, 26, 9.4, 0, 0.1, 0.02)
  b.box(tin, 26, 4.6, 0.3, { z: -4.4 }); for (const s of [-1, 1]) b.box(tin, 0.3, 4, 9, { x: s * 13 })
  for (const u of [-13, -4.4, 4.4, 13]) b.box(TIMBER, 0.4, 4, 0.4, { x: u, z: 4.4 })
  strips(b, tin, 27, 24, line)
  labels.push(['GARAGE', '#fff6e4', 12, x, z + 2.4, 0, 4.52, Math.atan2(1.5, 9.6)])
  for (let i = 0; i < 3; i++) b.cylinder(DARK, 0.62, 0.36, { x: 13.9, y: i * 0.36, z: 3.8 }, 12).cylinder(CREAM, 0.3, 0.38, { x: 13.9, y: i * 0.36, z: 3.8 }, 10)
  b.box(0x3f7fb8, 1.4, 1.1, 0.7, { x: -11.6, z: 3.6 }).box(STEEL, 1.3, 0.08, 0.6, { x: -11.6, y: 1.1, z: 3.6 }) // a tool chest
}
/** Thatch, a gift shop and a skull over the door. The skull is plaster too. */
function visitors(kit: Kit, labels: Label[]) {
  const x = 85, z = 105, b = kit.solid.put({ x, z }), c = kit.clean.put({ x, z }), g = kit.glass.put({ x, z }), { rand } = kit
  b.box(shade(STONE, 0.9), 19.6, 0.7, 19.6).box(0xdcc9a0, 18, 4.4, 17.4, { y: 0.4, z: -0.6 })
  for (let u = -8.4; u <= 8.5; u += 1.4) b.box(TIMBER, 0.3, 4.4, 17.6, { x: u, y: 0.4, z: -0.6 })
  b.taper(THATCH, 21, 4.4, 20, 9, 5, { y: 4.7, z: -0.4 }).taper(shade(THATCH, 0.84), 21.4, 0.5, 20.4, 21, 20, { y: 4.4, z: -0.4 })
  for (let i = 0; i < 70; i++) { const s = i % 2 ? 1 : -1, t = rand(), u = (rand() - 0.5) * (20 - t * 12); if (s < 0 || Math.abs(u) > 6.4) b.box(shade(THATCH, 0.8 + rand() * 0.4), 0.5, 0.1, 1.3, { x: u, y: 4.85 + t * 4.3, z: -0.4 + s * (9.95 - t * 7.4), rx: s * 0.53 }) }
  b.taper(THATCH, 9.4, 2.4, 5.6, 5, 0.6, { y: 9.3, z: -0.4 }).box(TIMBER, 5.6, 0.3, 0.5, { y: 11.6, z: -0.4 })
  // The porch.
  b.box(THATCH, 10.6, 0.5, 3.4, { y: 4.3, z: 9.1, rx: 0.2 }); for (const s of [-1, 1]) b.cylinder(TIMBER, 0.36, 4.3, { x: s * 4.6, z: 9.9 }, 8)
  c.box(0x3a2620, 3.6, 3.2, 0.2, { y: 0.4, z: 8.14 }); for (const s of [-1, 1]) g.box(WINDOW, 2.4, 1.6, 0.2, { x: s * 6.5, y: 1.6, z: 8.14 })
  for (const s of [-1, 1]) { b.cylinder(STONE, 0.6, 1.5, { x: s * 8.6, z: 9.4 }, 8, 0.8); c.blob(0xff9d2e, 0.5, { x: s * 8.6, y: 1.95, z: 9.4, sy: 1.4 }, 0).blob(0xffd27a, 0.3, { x: s * 8.6, y: 2.2, z: 9.4, sy: 1.6 }, 0) } // braziers
  c.offset = { x, z: z + 9.4, y: 4.75, rx: -0.5 }; c.blob(BONE, 1.05, { z: -0.3, sy: 0.8 }).taper(BONE, 1.7, 0.75, 2, 1.3, 1.8, { z: 0.9, y: -0.35 }).box(0x3a2620, 0.42, 0.3, 0.42, { x: 0.5, y: 0.45, z: 0.2 }).box(0x3a2620, 0.42, 0.3, 0.42, { x: -0.5, y: 0.45, z: 0.2 }); for (let i = 0; i < 6; i++) c.cone(BONE, 0.13, 0.4, { x: (i % 2 ? 1 : -1) * 0.78, y: -0.3, z: 0.7 + Math.floor(i / 2) * 0.5, rx: Math.PI }, 4)
  c.offset = { x, z }
  const tilt = Math.atan2(4.4, 7.5)
  labels.push(['DINOSAUR', '#fff6e4', 11.4, x, z + 5.5, 0, 7.25, tilt], ['PARK', '#fff6e4', 5.4, x, z + 7.75, 0, 5.92, tilt])
}
/** It has never gone off. The gift shop sells a mug about it. */
function volcano({ solid, clean, rand }: Kit) {
  const b = solid.put(VOLCANO), c = clean.put(VOLCANO), rock = 0x7a5548
  const bumps = (r: number, n: number) => Array.from({ length: n }, (_, i): [number, number] => { const a = i / n * Math.PI * 2, d = r * (1 + Math.sin(a * 3 + 1) * 0.05 + Math.sin(a * 7) * 0.04); return [Math.cos(a) * d, Math.sin(a) * d] })
  b.prism(rock, bumps(6.7, 22), 2.6, {}, 0.74).prism(shade(rock, 1.12), bumps(4.95, 22), 2.6, { y: 2.6, ry: 0.1 }, 0.68).prism(shade(rock, 1.22), bumps(3.35, 22), 2.1, { y: 5.2, ry: 0.2 }, 0.68)
  c.cylinder(0xffd24a, 1.75, 0.1, { y: 7.27 }, 16).cylinder(0xff7a2e, 2.15, 0.08, { y: 7.25 }, 16)
  for (const [a, l] of [[1.3, 6.1], [2.5, 4.4], [0.3, 3.4]]) for (let i = 0; i < 16; i++) { // down the side that you can see
    const t = i / 15, d = 2 + t * (l - 2), h = d < 2.3 ? 7.25 : d < 3.4 ? 7.3 - (d - 2.27) * 1.95 : d < 4.95 ? 5.2 - (d - 3.35) * 1.63 : 2.6 - (d - 4.95) * 1.5, q = a + Math.sin(t * 7 + a) * 0.13
    c.blob(i % 3 ? 0xff7a2e : 0xffc23a, 0.52 - t * 0.2, { x: Math.cos(q) * d, y: Math.max(0.15, h), z: Math.sin(q) * d, sy: 0.4 }, 0)
  }
  for (let i = 0; i < 16; i++) { const a = rand() * 6.3; b.blob(shade(rock, 0.7 + rand() * 0.5), 0.3 + rand() * 0.45, { x: Math.cos(a) * (6 + rand() * 0.7), y: 0.2, z: Math.sin(a) * (6 + rand() * 0.7), ry: a }, 0) }
}
/** What one of them left, with a shovel in it. The shovel is not big enough. */
function heap({ solid, rand }: Kit) {
  const b = solid.at(HEAP.x, HEAP.z)
  b.cylinder(0x5f4229, 2, 0.9, {}, 9, 1.5).cylinder(0x6d4c30, 1.55, 0.8, { y: 0.8, ry: 0.4 }, 8, 1).cylinder(0x7a5636, 1.05, 0.8, { y: 1.5, ry: 0.9 }, 8, 0.3)
  for (let i = 0; i < 20; i++) { const a = rand() * 6.3, r = 0.5 + rand() * 1.4; b.box(shade(0x8a9a4a, 0.7 + rand() * 0.6), 0.5, 0.06, 0.08, { x: Math.cos(a) * r, y: 2 - r * 0.75, z: Math.sin(a) * r, ry: a * 3, rz: 0.4 }) }
  b.box(WOOD, 0.1, 2, 0.1, { x: 0.7, y: 1.3, z: 0.6, rz: -0.35, rx: 0.2 }).box(STEEL, 0.5, 0.5, 0.1, { x: 0.62, y: 1, z: 0.55, rz: -0.35 })
}
/** Where she sleeps: what is left of dinner, and a ball that she has never been seen to play with. */
function pen(kit: Kit) {
  const { x0, x1, z0, z1, nest } = PEN, b = kit.solid, { rand } = kit
  const ribs = (x: number, z: number, a: number, k: number) => { const s = b.put({ x, z }, a); s.box(BONE, 0.22 * k, 0.22 * k, 3.6 * k, { y: 0.1 }); for (let i = 0; i < 6; i++) for (const e of [-1, 1]) { const u = (i - 2.5) * 0.55 * k, h = (1.3 - Math.abs(i - 2) * 0.18) * k; s.box(BONE, 0.13 * k, h, 0.15 * k, { x: e * 0.55 * k, y: 0.1, z: u, rz: -e * 0.5 }).box(BONE, 0.12 * k, h * 0.6, 0.14 * k, { x: e * 0.95 * k, y: h * 0.75, z: u, rz: e * 0.55 }) } }
  ribs(118, 77, 0.6, 1.25); ribs(166, 104, -0.9, 1); ribs(160, 74, 2, 0.8)
  for (let i = 0; i < 34; i++) { const x = x0 + 4 + rand() * (x1 - x0 - 8), z = z0 + 4 + rand() * (z1 - z0 - 8); if (Math.hypot(x - nest.x, z - nest.z) < 12) continue; const r = 0.4 + rand() * 1; b.at(x, z).blob(shade(0xa8957a, 0.8 + rand() * 0.35), r, { y: r * 0.3, sy: 0.7, ry: rand() * 6 }, 0) }
  for (const [x, z] of [[110, 70], [170, 71], [111, 109], [169, 110], [146, 70], [128, 111]]) palm(kit, x, z, 2.1 + rand() * 0.5)
  const ball = kit.clean.at(152, 82); ball.blob(0xe5583a, 1.3, { y: 1.3 }, 2); for (let i = 0; i < 3; i++) ball.cylinder(0xfff6e4, 1.33, 0.3, { y: 1.15, ry: i, rx: 0 }, 18)
}
/** A trunk with a bend in it, and fronds that hang. */
export function palm({ solid, leaves, rand }: Kit, x: number, z: number, r = 1.9 + rand() * 0.6) {
  const s = solid.at(x, z), b = leaves.at(x, z), a = rand() * 6.3, h = r * 1.9, bend = 0.5
  for (let i = 0; i < 5; i++) { const t = i / 5; s.cylinder(shade(0x8f7350, 0.9 + (i % 2) * 0.16), 0.3 - t * 0.09, h / 5 + 0.1, { x: Math.cos(a) * bend * t * t, y: t * h, z: Math.sin(a) * bend * t * t }, 7) }
  const X = Math.cos(a) * bend, Z = Math.sin(a) * bend, n = 9
  for (let i = 0; i < n; i++) {
    const q = i / n * Math.PI * 2 + rand() * 0.3, long = r * (0.9 + rand() * 0.25), c = 0.74 + rand() * 0.3
    for (const [from, len, wide, drop, dy] of [[0, 0.52, 0.42, -0.1, 0], [0.46, 0.42, 0.36, 0.5, -0.02], [0.8, 0.3, 0.2, 0.95, -0.24]]) b.box(shade(0xffffff, c * (1.08 - from * 0.3)), r * wide, 0.07, long * len * 1.25, { x: X + Math.sin(q) * long * (from + len / 2), y: h + dy * r + 0.1, z: Z + Math.cos(q) * long * (from + len / 2), ry: q, rx: drop })
  }
  for (let i = 0; i < 3; i++) s.blob(0x8a5a34, 0.2, { x: X + Math.cos(i * 2.1) * 0.3, y: h - 0.15, z: Z + Math.sin(i * 2.1) * 0.3 }, 0)
}

export function tree({ solid, leaves, rand }: Kit, x: number, z: number, r = 1.6 + rand() * 0.9) {
  solid.at(x, z).cylinder(0x6b5140, r > 1.9 ? 0.32 : 0.18, r * 1.3, {}, 7)
  const b = leaves.at(x, z), light = 0.74 + rand() * 0.16
  b.blob(shade(0xffffff, light * 0.66), r, { y: r * 1.5, sy: 0.75, ry: rand() * 6 })
  for (let i = 0, a = rand() * 6; i < 5; i++, a += 1.26 + rand() * 0.3) { // clumps round the crown, lighter towards the top
    const q = r * (0.42 + rand() * 0.16), high = rand()
    b.blob(shade(0xffffff, light * (0.8 + high * 0.24)), q, { x: Math.cos(a) * r * 0.62, y: r * (1.75 + high * 0.35), z: Math.sin(a) * r * 0.62, sy: 0.85, ry: rand() * 6, rx: rand() })
  }
  b.blob(shade(0xffffff, light * 1.12), r * 0.5, { x: -r * 0.1, y: r * 2.2, z: -r * 0.1, sy: 0.8, ry: rand() * 6 })
}

/** Everything built, and the names to paint on it. */
export function buildings(kit: Kit): Label[] {
  const labels: Label[] = []
  hatchery(kit, labels); greenhouse(kit, labels); garage(kit, labels); visitors(kit, labels); volcano(kit); heap(kit); pen(kit)
  return labels
}
