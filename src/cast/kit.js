// Drawing kit for the cast: shaded shapes, two-bone limbs and faces, all into a critter Grid.
// Light comes from the top-left; every shape picks a step of a dark→light ramp from its local normal.
import { hex, clamp, lerp } from '../vendor/pixelfx/index.js'

export const INK = hex('#140c18') >>> 0
export const WHITE = hex('#ffffff') >>> 0
const memo = new Map()
export const H = s => { let v = memo.get(s); if (v === undefined) memo.set(s, (v = hex(s) >>> 0)); return v }
export const ramp = list => list.map(H)
// Step of a ramp (dark → light) for a float index.
export const s3 = (R, v) => R[Math.max(0, Math.min(R.length - 1, Math.floor(v)))]

// Superellipse block centred at (cx, cy); fn(u, v, d, x, y) → color, u/v in -1..1, d the superellipse distance.
export function block(g, cx, cy, rx, ry, n, fn) {
  const x0 = Math.floor(cx - rx), x1 = Math.floor(cx + rx), y0 = Math.floor(cy - ry), y1 = Math.floor(cy + ry)
  for (let y = y0; y <= y1; y++) {
    const v = (y + 0.5 - cy) / ry, q = Math.abs(v) ** n
    if (q > 1) continue
    for (let x = x0; x <= x1; x++) {
      const u = (x + 0.5 - cx) / rx, d = Math.abs(u) ** n + q
      if (d > 1) continue
      const c = fn(u, v, d, x + 0.5, y + 0.5)
      if (c) g.set(x, y, c)
    }
  }
}
// Shaded ellipse with the classic lit sphere ramp. R ramp, base index b, roundness k.
export const ball = (g, cx, cy, rx, ry, R, b = R.length - 1.6, k = 1.3) =>
  block(g, cx, cy, rx, ry, 2, (u, v, d) => s3(R, b - u * k * 0.6 - v * k * 0.8 - d * 0.8))

// Capsule from (ax, ay) to (bx, by), radius r0 → r1; fn(u along, s across lit -1..1, d 0 centre..1 edge, l px along).
export function capsule(g, ax, ay, bx, by, r0, r1, fn) {
  const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1, L = Math.sqrt(L2), m = Math.max(r0, r1) + 1
  g.shade(Math.min(ax, bx) - m, Math.min(ay, by) - m, Math.max(ax, bx) + m, Math.max(ay, by) + m, (x, y) => {
    const u = clamp(((x - ax) * dx + (y - ay) * dy) / L2), r = lerp(r0, r1, u)
    const qx = x - ax - dx * u, qy = y - ay - dy * u, d = Math.hypot(qx, qy) / r
    return d > 1 ? 0 : fn(u, (qx * 0.6 + qy * 0.8) / r, d, L * u, x, y)
  })
}
// A capsule shaded with a ramp.
export const limb = (g, a, b, r0, r1, R, base = R.length - 2) =>
  capsule(g, a[0], a[1], b[0], b[1], r0, r1, (u, s, d) => s3(R, base - s * 1.5 - d * d * 0.6))

// Filled polygon (scanline); c may be fn(x, y).
export function poly(g, pts, c) {
  let y0 = Infinity, y1 = -Infinity
  for (const q of pts) { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]) }
  for (let iy = Math.floor(y0); iy <= y1; iy++) {
    const y = iy + 0.5, xs = []
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const a = pts[i], b = pts[j]
      if (a[1] > y !== b[1] > y) xs.push(((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0])
    }
    xs.sort((a, b) => a - b)
    for (let k = 0; k + 1 < xs.length; k += 2)
      for (let ix = Math.ceil(xs[k] - 0.5); ix + 0.5 < xs[k + 1]; ix++) {
        const q = typeof c === 'function' ? c(ix + 0.5, y) : c
        if (q) g.set(ix, iy, q)
      }
  }
}

// Two-bone IK in 2D: shoulder s, target t, bone lengths a, b, bend sign k → elbow point.
export function ik(s, t, a, b, k) {
  let dx = t[0] - s[0], dy = t[1] - s[1], d = Math.hypot(dx, dy) || 1e-6
  if (d > a + b - 0.01) { const f = (a + b - 0.01) / d; dx *= f; dy *= f; d = a + b - 0.01 }
  const along = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - along * along))
  const ux = dx / d, uy = dy / d
  return { elbow: [s[0] + ux * along - uy * h * k, s[1] + uy * along + ux * h * k], end: [s[0] + dx, s[1] + dy] }
}

// Outline that is darker on the shadow side and softer where light hits.
export const outlineFn = soft => (x, y, nx, ny) => (ny < 0 && nx <= 0 ? soft : INK)

// Fur/hair texture: little V strands that step the shade down.
export const strands = (x, y, sz = 7) => {
  const f = Math.floor(y / sz), u = ((((x + ((f * 5) % 11)) % 11) + 11) % 11) - 5.5, v = ((y % sz) + sz) % sz, w = Math.abs(u)
  return w < 3.6 && v > sz * 0.62 - w * 0.6 && v < sz * 0.8 - w * 0.6 ? -0.9 : 0
}

// An expressive eye. state: { lid 0 open..1 shut, look [x,y] -1..1, mood: 'open'|'happy'|'hurt'|'angry' }
export function eye(g, ex, ey, r, iris, st = {}, lidColor = INK, side = 1) {
  const { lid = 0, look = [0.3, 0], mood = 'open' } = st
  if (mood === 'happy') { for (let i = -r; i <= r; i++) g.set(ex + i, ey + 1 - Math.round(Math.sqrt(Math.max(0, r * r - i * i)) * 0.6), INK); return }
  if (mood === 'hurt') { for (let i = -r + 1; i <= r - 1; i++) { g.set(ex + i, ey + i * 0.6 * side, INK); g.set(ex + i, ey - i * 0.6 * side, INK) } return }
  const IR = ramp(iris)
  g.shade(ex - r - 1, ey - r - 1, ex + r + 1, ey + r + 1, (px, py) => {
    const u = (px - ex) / r, v = (py - ey) / (r * 1.15)
    if (u * u + v * v > 1) return 0
    const top = -1 + 2 * lid
    if (v < top) return v > top - 0.25 ? lidColor : 0
    const ix = px - ex - look[0] * r * 0.35, iy = py - ey - look[1] * r * 0.3, ir = r * 0.68
    if (Math.hypot(ix + ir * 0.35, iy + ir * 0.45) < r * 0.24) return WHITE
    const dd = Math.hypot(ix, iy)
    if (dd < ir * 0.45) return INK
    if (dd < ir) return iy > ir * 0.2 ? IR[2] : iy > -ir * 0.3 ? IR[1] : IR[0]
    return v < top + 0.3 ? H('#c9c2d6') : WHITE
  })
  if (mood === 'angry') for (let i = -r; i <= r; i++) g.set(ex + i, ey - r - 1 + (i * side) * 0.45, INK)
  if (lid > 0.85) for (let i = -r; i <= r; i++) g.set(ex + i, ey + 1 - Math.abs(i) * 0.3, INK)
}

// Mouth shapes at (mx, my), width w. kind: 'smile' | 'open' | 'flat' | 'grit' | 'o' | 'frown'
export function mouth(g, mx, my, w, kind = 'smile', inside = H('#4a0e22'), tongue = H('#ff7c8c')) {
  if (kind === 'flat') { g.line(mx - w, my, mx + w, my, INK); return }
  if (kind === 'frown') { for (let i = -w; i <= w; i++) g.set(mx + i, my + Math.round((i * i) / (w * w) * 2) - 1, INK); return }
  if (kind === 'smile') { for (let i = -w; i <= w; i++) g.set(mx + i, my - Math.round((i * i) / (w * w) * 2) + 1, INK); return }
  if (kind === 'grit') { g.shade(mx - w, my - 2, mx + w, my + 2, (x, y) => (Math.abs(y - my) > 1.6 || Math.abs(x - mx) > w ? 0 : Math.abs(y - my) > 1 || (Math.round(x) % 3 === 0) ? INK : WHITE)); return }
  const h = kind === 'o' ? w : w * 0.9
  g.shade(mx - w - 1, my - h - 1, mx + w + 1, my + h + 1, (x, y) => {
    const u = (x - mx) / w, v = (y - my) / h, d = u * u + v * v
    if (d > 1) return 0
    if (d > 0.72) return INK
    return v > 0.25 ? tongue : inside
  })
}
