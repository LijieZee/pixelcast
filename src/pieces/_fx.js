// Shared finishing touches for pieces: impacts, dust, smears, timing helpers.
import { hex, rng, clamp, lerp, ease, seg, TAU, P, sparkle, flare, FIRE_RAMP } from '../vendor/pixelfx/index.js'

export const C = s => hex(s) >>> 0
export const W = C('#ffffff')
export { rng, clamp, lerp, ease, seg, TAU, P, sparkle, flare }
export const sm = (a, b, t) => { const u = clamp((t - a) / (b - a)); return u * u * (3 - 2 * u) }
// piecewise pose timeline: list of [time, pose]; returns blended pose (numbers + [x,y] arrays interpolate).
export function track(t, keys, curve = u => u * u * (3 - 2 * u)) {
  if (t <= keys[0][0]) return keys[0][1]
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, a] = keys[i], [t1, b] = keys[i + 1]
    if (t < t1) {
      const u = curve((t - t0) / (t1 - t0)), o = { ...a }
      for (const k in b) {
        const va = a[k], vb = b[k]
        if (typeof vb === 'number' && typeof va === 'number') o[k] = lerp(va, vb, u)
        else if (Array.isArray(vb) && Array.isArray(va)) o[k] = [lerp(va[0], vb[0], u), lerp(va[1], vb[1], u)]
        else o[k] = u < 0.5 && k in a ? va : vb
      }
      return o
    }
  }
  return keys[keys.length - 1][1]
}
// hit-stop: time runs slower just after `at` for `hold` seconds (frames freeze on impact).
export const hitstop = (t, at, hold = 0.08) => (t < at ? t : t < at + hold ? at : t - hold)

const SPARK = ['#ffffff', '#fff6c0', '#ffe066', '#ffb02c', '#f2622e'].map(C)
// Impact: white star flash, ring, sparks, light. age: seconds since the hit.
export function impact(p, sw, x, y, age, { size = 1, ramp = SPARK, seed = 3, dir = 1, n = 18 } = {}) {
  if (age < 0 || age > 0.6) return
  if (age < 0.09) {
    const L = 16 * size * (1 - age / 0.09 * 0.4)
    for (const [a, l] of [[0, 1], [TAU / 4, 0.6], [TAU / 2, 1], [TAU * 0.75, 0.6], [TAU / 8, 0.45], [TAU * 3 / 8, 0.45], [TAU * 5 / 8, 0.45], [TAU * 7 / 8, 0.45]]) p.line(x, y, x + Math.cos(a) * L * l, y + Math.sin(a) * L * l, ramp[0])
    p.disc(x, y, 5 * size, ramp[1])
    p.glow(x, y, 40 * size, ramp[2], 0.6)
  }
  if (age < 0.25) { const r = 6 + age * 90 * size; p.ring(x, y, r, Math.max(1, 3 * (1 - age / 0.25)), ramp[age < 0.1 ? 1 : 3]) }
  const R = rng(seed)
  for (let i = 0; i < n; i++) {
    const a = (R.next() - 0.5) * 2.6 + (dir > 0 ? 0 : Math.PI), v = R.range(80, 240) * size, life = R.range(0.2, 0.5)
    if (age > life) continue
    sw.add(P.SPARK, x + Math.cos(a) * v * age, y + Math.sin(a) * v * age + 300 * age * age, Math.cos(a) * v, Math.sin(a) * v + 600 * age, age, life, 0, 1)
  }
}
// Dust kicked up at feet. age seconds since; dir pushes it sideways.
export function dust(p, x, y, age, { n = 7, dir = 0, size = 1, seed = 5, col = ['#e8dcc8', '#c8b8a0', '#9a8a74'] } = {}) {
  if (age < 0 || age > 0.7) return
  const R = rng(seed), cols = col.map(C)
  for (let i = 0; i < n; i++) {
    const a = Math.PI + R.next() * Math.PI, v = R.range(20, 60) * size, life = R.range(0.35, 0.7)
    if (age > life) continue
    const u = age / life, px = x + Math.cos(a) * v * age + dir * age * 40, py = y + Math.sin(a) * v * age * 0.6
    p.disc(px, py, (2 + u * 4) * size, cols[Math.min(2, Math.floor(u * 3))], 0.85 * (1 - u))
  }
}
// Speed lines behind a moving body.
export function smear(p, pts, col = C('#ffffff'), a = 0.7) {
  for (let i = 1; i < pts.length; i++) p.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], col, a * (i / pts.length))
}
// Floating damage number: rises and fades.
export function pop(p, txt, x, y, age, col = C('#ffe066')) {
  if (age < 0 || age > 0.9) return
  const u = age / 0.9, yy = y - 18 * ease.outCubic(Math.min(1, u * 1.6))
  p.text(String(txt), x, yy, col, { outline: C('#140c18') })
}
export { FIRE_RAMP }
