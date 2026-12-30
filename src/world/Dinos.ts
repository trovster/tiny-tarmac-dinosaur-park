import { Batch, shade } from './Shapes'

const EYE = 0x26272d, WHITE = 0xfff6e4, HORN = 0xf3ead6
type Bone = [y: number, z: number, r: number]

/** A body, neck or tail: round lumps along a line, close enough together to look like one thing. `stripe` puts a band round every other gap. */
export function chain(b: Batch, colour: number, bones: Bone[], stripe?: number, x = 0) {
  for (let i = 1, k = 0; i < bones.length; i++) {
    const [y0, z0, r0] = bones[i - 1], [y1, z1, r1] = bones[i], n = Math.max(1, Math.ceil(Math.hypot(y1 - y0, z1 - z0) / (Math.min(r0, r1) * 0.62)))
    for (let j = i === 1 ? 0 : 1; j <= n; j++, k++) {
      const t = j / n, y = y0 + (y1 - y0) * t, z = z0 + (z1 - z0) * t, r = r0 + (r1 - r0) * t
      b.blob(shade(colour, 0.96 + (k % 2) * 0.07), r, { x, y, z })
      if (stripe !== undefined && k % 2) b.blob(stripe, r * 1.015, { x, y: y + r * 0.1, z, sx: 0.92, sz: 0.3 })
    }
  }
  return b
}
const eyes = (b: Batch, x: number, y: number, z: number, r = 0.1) => { for (const s of [-1, 1]) b.blob(WHITE, r, { x: s * x, y, z }, 0).blob(EYE, r * 0.62, { x: s * (x + r * 0.45), y: y + r * 0.2, z: z + r * 0.45 }, 0) }
const legs = (b: Batch, colour: number, x: number, zs: number[], h: number, r: number) => { for (const s of [-1, 1]) for (const z of zs) b.cylinder(colour, r, h, { x: s * x, z }, 8, r * 1.15).cylinder(shade(colour, 0.8), r * 1.12, 0.14, { x: s * x, z: z + 0.05 }, 8) }

/** Plates down the back and spikes on the tail. Not quick. */
export function plates(b: Batch) {
  const c = 0xe08a3a, plate = 0x2f8f8a
  legs(b, shade(c, 0.86).getHex(), 0.62, [-0.8, 0.85], 1.1, 0.3)
  chain(b, c, [[1.5, -3, 0.16], [1.55, -1.5, 0.75], [1.85, -0.2, 1.18], [1.5, 1.3, 0.85], [1.05, 2.3, 0.42], [0.95, 2.9, 0.34]])
  for (let i = 0; i < 9; i++) { const t = i / 8, z = -2.3 + t * 4, h = 0.45 + Math.sin(t * Math.PI) * 0.95, y = 1.55 + Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.62) * 1.35; b.taper(i % 2 ? plate : shade(plate, 1.2), 0.16, h, 0.62, 0.06, 0.12, { x: (i % 2 ? 1 : -1) * 0.22, y: y - 0.1, z, rz: (i % 2 ? -1 : 1) * 0.38 }) }
  for (const s of [-1, 1]) for (const z of [-2.9, -2.55]) b.cone(HORN, 0.1, 0.75, { x: s * 0.12, y: 1.55, z, rz: -s * 1.1 }, 6)
  eyes(b, 0.24, 1.12, 3, 0.09)
  return b
}
/** Three horns and right of way. */
export function horns(b: Batch) {
  const c = 0x8f7fc4, frill = 0xf0a24a
  legs(b, shade(c, 0.85).getHex(), 0.66, [-0.95, 0.75], 1, 0.32)
  chain(b, c, [[1.05, -2.8, 0.14], [1.35, -1.7, 0.6], [1.6, -0.4, 1.15], [1.55, 0.8, 1], [1.4, 1.75, 0.68], [1.1, 2.55, 0.44]])
  b.cylinder(shade(c, 0.78), 1.28, 0.16, { y: 1.75, z: 1.28, rx: 1.02 }, 13).cylinder(frill, 1.08, 0.18, { y: 1.78, z: 1.34, rx: 1.02 }, 13)
  for (let i = 0; i < 7; i++) { const a = (i / 6 - 0.5) * 2.7; b.cone(HORN, 0.13, 0.32, { x: Math.sin(a) * 1.24, y: 1.75 + Math.cos(a) * 0.62, z: 1.3 - Math.cos(a) * 1.02, rz: -a }, 5) }
  for (const s of [-1, 1]) b.cone(HORN, 0.16, 1.35, { x: s * 0.4, y: 1.85, z: 1.95, rx: 1.05 }, 7)
  b.cone(HORN, 0.13, 0.5, { y: 1.42, z: 2.7, rx: 0.7 }, 6).cone(0x5a5568, 0.26, 0.42, { y: 1.02, z: 2.72, rx: Math.PI / 2 + 0.4 }, 6)
  eyes(b, 0.46, 1.62, 2.12, 0.11)
  return b
}
/** Mostly neck. */
export function neck(b: Batch) {
  const c = 0x5f9fc0
  legs(b, shade(c, 0.86).getHex(), 0.68, [-0.95, 0.95], 1.7, 0.34)
  chain(b, c, [[0.9, -4.4, 0.12], [1.5, -2.9, 0.4], [2.1, -1.2, 1.02], [2.3, 0.2, 1.24], [2.45, 1.2, 0.95], [3.4, 2.05, 0.52], [4.7, 2.75, 0.4], [5.6, 3.15, 0.38]], 0x3f7f9f)
  chain(b, c, [[5.75, 3.2, 0.42], [5.62, 3.75, 0.32]])
  eyes(b, 0.34, 5.95, 3.4, 0.11)
  return b
}
export const MODELS = { plates, horns, neck }

/** One of a herd: two legs, a long tail, and never by itself. */
export function small() {
  const b = new Batch(), c = 0xffffff, dark = 0x8a8f86 // tinted for each one, so this is only light and shade
  chain(b, c, [[0.92, -1.25, 0.07], [0.86, -0.6, 0.2], [0.8, 0, 0.36], [0.98, 0.34, 0.25], [1.34, 0.56, 0.17]])
  chain(b, c, [[1.45, 0.62, 0.2], [1.4, 0.92, 0.12]])
  for (const z of [-0.55, -0.25, 0.05]) b.box(dark, 0.36 + z * 0.2, 0.05, 0.12, { y: 1.02 + z * 0.16, z })
  for (const s of [-1, 1]) {
    b.box(c, 0.15, 0.5, 0.22, { x: s * 0.2, y: 0.36, z: -0.06, rx: 0.25 }).box(dark, 0.1, 0.42, 0.11, { x: s * 0.2, y: 0.02, z: 0.02, rx: -0.12 }).box(dark, 0.16, 0.06, 0.34, { x: s * 0.2, z: 0.12 })
    b.box(dark, 0.06, 0.07, 0.24, { x: s * 0.17, y: 0.9, z: 0.42 }).blob(EYE, 0.05, { x: s * 0.16, y: 1.52, z: 0.74 }, 0)
  }
  return b.geometry()
}
/** With a woolly hat on: it is colder than any of them remember. */
export const HERD = [0x9ccf5a, 0xf0b44a, 0x7fc4a0, 0xb7d86a]

export const REX = 0x2f8f8a, STRIPE = 0x1f5f68, BELLY = 0xe9d8a8
