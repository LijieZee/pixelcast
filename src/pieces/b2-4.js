// Batch 2, part 4: daily chores, water and nature. Props are drawn into their own grids so they get the cast's shading and outline.
import { C, W, track, hitstop, impact, dust, pop, sm, seg, ease, clamp, lerp, TAU, P, rng, sparkle } from './_fx.js'
import { drawCharacter } from '../cast/index.js'
import { Grid } from '../vendor/pixelfx/critters-lib.js'
import { mix } from '../vendor/pixelfx/index.js'
import { H, ramp, s3, block, ball, capsule, limb, INK, outlineFn } from '../cast/kit.js'

const STAGE = { size: [256, 160], origin: [128, 140], fps: 30, loop: true }
const HUMANOID = ['S', 'M', 'L']
const DEG = Math.PI / 180, SOFT = mix(INK, H('#6a5a7a'), 0.45)
const WOOD = ramp(['#2a140a', '#4a2814', '#6e4224', '#96603a', '#c08a58', '#e8b880'])
const BARK = ramp(['#1e120a', '#3a2414', '#5a3a20', '#7a5230'])
const STEEL = ramp(['#22262f', '#40465a', '#6a7286', '#a0a8ba', '#dfe6ef', '#ffffff'])
const WATER = ramp(['#0a1630', '#123a6e', '#1f6fb8', '#3aa6e8', '#86d3f5', '#cdf1ff', '#ffffff'])
const LEAF = ramp(['#0a3018', '#16582a', '#2a8a3a', '#52b848', '#96e070', '#d8ffb0'])
const STONE = ramp(['#16161e', '#2a2a36', '#44444f', '#62626e', '#8a8a98', '#b8b8c4'])
const GEM = ramp(['#3a0a4a', '#7a1a9a', '#c03ae0', '#f08aff', '#ffe0ff', '#ffffff'])

// The cast member holding a tool (or nothing), hands free of their usual gear. tool(g, hand, angle, k, pose) draws into the actor's own grid.
function actor(p, x, pose, tool = null) {
  const weapon = tool && ((g, hand, a, sp, J, P) => tool(g, hand, P.ta != null ? P.ta * DEG : a, sp.k, P))
  const spec = { ...x.spec, weapon }
  if (spec.id === 'frog-knight') spec.back = null // the leaf shield rides the far hand, which these chores need free
  drawCharacter(p, spec, { t: x.t * 6, ...pose })
}
// World position of a hand for a pose (face 1 or -1).
const handAt = (x, q, far) => { const h = far ? q.fh : q.nh, k = x.k, f = q.face ?? 1; return [(q.x ?? 0) + f * h[0] * k, -(q.lift ?? 0) + h[1] * k + (q.crouch ?? 0) * k * 0.3] }
// A prop in its own grid: shaded by fn, outlined like the cast, then put on the painter.
function prop(p, x0, y0, w, h, fn) { const g = new Grid(x0, y0, w, h); fn(g); g.outline(outlineFn(SOFT)); g.draw(p) }
// Rotated shape: fn(u, v) in the shape's own axes returns a color or 0.
function rot(g, cx, cy, R, a, fn) { const c = Math.cos(a), s = Math.sin(a); g.shade(cx - R, cy - R, cx + R, cy + R, (x, y) => { const dx = x - cx, dy = y - cy; return fn(dx * c + dy * s, -dx * s + dy * c) }) }
// A water bead: dark rim, body, white glint top-left.
function bead(p, x, y, r = 2) { p.disc(x, y, r, WATER[2], 1); p.disc(x - 0.3, y - 0.3, Math.max(0.6, r - 0.7), WATER[4], 1); p.px(x - r * 0.4, y - r * 0.4, WATER[6]) }
// A crown splash: jets that leap out and slump back, beads, a foam ring. age seconds since entry.
function splash(p, x, y, age, { size = 1, n = 9, seed = 2 } = {}) {
  if (age < 0 || age > 1.1) return
  const R = rng(seed)
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / (n - 1) - 0.5) * 2.4 + R.range(-0.1, 0.1), v = R.range(70, 140) * size, life = R.range(0.55, 0.9)
    if (age > life) continue
    const px = x + Math.cos(a) * v * age, py = y + Math.sin(a) * v * age + 260 * age * age
    if (py > y + 2) continue
    if (age < 0.25) p.line(x + Math.cos(a) * 4, y, px, py, WATER[age < 0.1 ? 5 : 4])
    bead(p, px, py, i % 3 ? 1.6 : 2.4)
  }
  if (age < 0.5) { const u = age / 0.5, h = 26 * size * Math.sin(u * Math.PI); for (let j = -2; j <= 2; j++) p.line(x + j * 2, y, x + j * 3.2, y - h * (1 - Math.abs(j) * 0.25), WATER[j === 0 ? 6 : 4 - Math.abs(j)]) }
  if (age < 0.12) p.glow(x, y - 6, 26 * size, WATER[4], 0.5)
}
// Hard outline of an ellipse; gap (0..1) breaks it up as it fades.
function oval(p, x, y, rx, ry, c, gap = 0) { const n = Math.max(12, Math.round(rx * 2.4)); for (let i = 0; i < n; i++) { if (gap && ((i * 7919) % 100) / 100 < gap) continue; const a = (i / n) * TAU; p.px(x + Math.cos(a) * rx, y + Math.sin(a) * ry, c) } }
// A crown of water thrown up around something hitting the surface: two curtains, white lips that break into beads.
function crown(p, x, y, age, size = 1) {
  if (age < 0 || age > 0.6) return
  const u = age / 0.6, h = 30 * size * Math.sin(Math.PI * Math.min(1, u * 1.2)) ** 0.7, w = (8 + 16 * ease.outCubic(u)) * size
  for (let i = -w; i <= w; i++) { const e = Math.abs(i) / w, ch = Math.round(h * (0.35 + 0.65 * e * e) * (1 + 0.15 * Math.sin(i * 1.7))); if (ch < 1 || e < 0.25) continue; const lean = Math.sign(i) * e * ch * 0.35; for (let j = 0; j < ch; j++) p.rect(Math.round(x + i + lean * j / ch), y - j, 2, 1, j > ch - 2 ? WATER[6] : e > 0.9 ? WATER[2] : j > ch * 0.6 ? WATER[5] : WATER[4]) }
  if (u > 0.5) for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1, a = (u - 0.5) * 0.6, bx = x + s * (w * 0.9 + i * 2) + s * 40 * a, by = y - h * 0.9 - 40 * a + 400 * a * a; if (by < y) bead(p, bx, by, 1.6) }
  p.ellipse(x, y + 1, w + 4, 3, WATER[5]); p.ellipse(x, y + 1, w, 2, WATER[6])
}
// Ripple rings on a water surface: hard pixels that thin out as they spread.
function ripples(p, x, y, age, n = 3, size = 1) { for (let i = 0; i < n; i++) { const a = age - i * 0.18; if (a < 0 || a > 0.9) continue; const u = a / 0.9, r = (5 + 30 * u) * size; oval(p, x, y, r, Math.max(1, r * 0.22), WATER[u < 0.4 ? 6 : u < 0.7 ? 5 : 4], u * 0.8) } }
// Sea seen from the front (matches the sea backdrop) so a body can sit half under the surface.
function seaFront(p, top, t, x0 = -132, x1 = 132) {
  for (let x = x0; x < x1; x++) { const w = top + Math.round(Math.sin(x * 0.11 + t * 4) * 1.2 + Math.sin(x * 0.05 - t * 2.5)), c = y => (y < -1 ? H('#2a6aa8') : H('#2460a0')); for (let y = w; y < 24; y++) p.px(x, y, c(y)); p.px(x, w, WATER[4]); if (Math.sin(x * 0.11 + t * 4) > 0.8) p.px(x, w - 1, WATER[6]) }
  for (let y = top + 5; y < 24; y += 5) for (let x = x0; x < x1; x += 16) { const o = Math.sin(t * 1.5 + y * 0.3 + x * 0.05) * 4; p.rect(x + o, y, 6, 1, C('#6aa8e0')) }
}

// ---------- props
const planks = (g, x0, x1, y, h) => g.shade(x0, y, x1, y + h, (x, yy) => { const i = Math.floor((x - x0) / 9), e = (x - x0) % 9; return e < 0.6 ? WOOD[0] : s3(WOOD, 3.6 - (yy - y) / h * 2 + (i % 2) * 0.5 - (e > 8 ? 1 : 0)) })
function dock(p, x0, x1) {
  prop(p, x0 - 2, -6, x1 - x0 + 4, 32, g => {
    for (const px of [x0 + 10, (x0 + x1) / 2, x1 - 6]) limb(g, [px, 2], [px, 24], 2.6, 2.6, WOOD, 3)
    planks(g, x0, x1, 0, 4)
  })
}
function bucket(p, bx, full = 0) {
  prop(p, bx - 9, -16, 18, 18, g => {
    g.shade(bx - 7, -13, bx + 7, 0, (x, y) => { const u = (x - bx) / 7, w = 7 - (y + 13) * 0.08; if (Math.abs(x - bx) > w) return 0; return Math.abs(y + 9) < 1 || Math.abs(y + 3) < 1 ? s3(STEEL, 3 - u * 1.5) : s3(WOOD, 3.6 - u * 1.6) })
    g.ellipse(bx, -13, 6, 1.6, () => WATER[2 + full])
  })
}
function fish(g, cx, cy, a, k = 1, flap = 0) {
  const F = ramp(['#4a1a0a', '#a8401a', '#e8782a', '#ffb050', '#fff0c0'])
  rot(g, cx, cy, 14 * k, a, (u, v) => {
    const bu = u / (7 * k), bv = v / (3.6 * k)
    if (bu * bu + bv * bv < 1) return u > 4 * k && v < -0.5 && v > -1.8 ? INK : s3(F, 3.4 - bv * 1.6 - bu * 0.4 + (Math.abs(u + 1 * k) < 0.7 ? -1 : 0))
    const tu = -u - 6 * k, tv = v - flap * tu * 0.5
    return tu > 0 && tu < 5 * k && Math.abs(tv) < tu * 0.9 ? s3(F, 2.4 - tv / 3) : 0
  })
}

// ---------- daily
export const fishing = {
  id: 'daily/fishing', name: 'Fishing', ...STAGE, duration: 4, scene: 'sea',
  desc: 'Casts from the dock, the bobber nibbles and dips, a hard yank lands a flapping fish in the bucket.',
  tags: ['fishing', 'rod', 'water', 'catch'],
  cast: { default: 'cat', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, ax = -66, REL = 0.62, LAND = 1.1, YANK = 2.35, DROP = 3.35
    const pose = track(t, [
      [0, { nf: [8, 0], ff: [-7, 0], nh: [14, -44], fh: [6, -42], ta: -50 }],
      [0.4, { nf: [8, 0], ff: [-8, 0], nh: [4, -60], fh: [-4, -56], ta: -125, lean: -8, crouch: 2, mouth: 'flat' }],
      [REL, { nf: [10, 0], ff: [-8, 0], nh: [24, -50], fh: [14, -48], ta: -18, lean: 12, mouth: 'open' }],
      [0.9, { nf: [8, 0], ff: [-7, 0], nh: [18, -44], fh: [8, -42], ta: -32, lean: 4 }],
      [YANK - 0.05, { nf: [8, 0], ff: [-7, 0], nh: [18, -42], fh: [8, -40], ta: -28, lean: 6, eyes: 'open', mouth: 'o' }],
      [YANK + 0.12, { nf: [10, 0], ff: [-10, 0], nh: [8, -62], fh: [0, -58], ta: -100, lean: -14, crouch: 3, mouth: 'grit' }],
      [2.9, { nf: [8, 0], ff: [-8, 0], nh: [12, -58], fh: [4, -54], ta: -62, lean: -6, eyes: 'happy', mouth: 'open' }],
      [DROP, { nf: [8, 0], ff: [-8, 0], nh: [2, -56], fh: [-6, -52], ta: -150, lean: -4, eyes: 'happy', mouth: 'smile' }],
      [4, { nf: [8, 0], ff: [-7, 0], nh: [14, -44], fh: [6, -42], ta: -50 }],
    ])
    let tip = [0, 0]
    const rod = (g, hand, a, kk) => { const c = Math.cos(a), s = Math.sin(a), L = 60 * kk; tip = [hand[0] + c * L, hand[1] + s * L]; capsule(g, hand[0] - c * 6, hand[1] - s * 6, tip[0], tip[1], 1.2, 0.5, (u, q) => s3(WOOD, 4 - q * 1.5 - u)); ball(g, hand[0] + c * 3 - s * 2, hand[1] + s * 3 + c * 2, 2, 2, STEEL, 4) }
    dock(p, -130, -36); bucket(p, -104, t > DROP && t < DROP + 0.3 ? 2 : 0)
    x.shadow(ax, 0, 12 * k)
    actor(p, x, { ...pose, x: ax, face: 1 }, rod)
    const T = [ax + tip[0], tip[1]], line = (a, b, sag) => { for (let i = 0; i <= 24; i++) { const u = i / 24; p.px(lerp(a[0], b[0], u), lerp(a[1], b[1], u) + Math.sin(u * Math.PI) * sag, C('#e8e8f0')) } }
    const BOB = [62, 6]
    // bobber: on the line, flying, floating, nibbling, under; then the fish takes its place
    let bob = null, sub = 0
    if (t < REL) bob = [T[0], T[1] + 8]
    else if (t < LAND) { const u = seg(t, REL, LAND); bob = [lerp(T[0], BOB[0], u), lerp(T[1], BOB[1], u) - Math.sin(u * Math.PI) * 50] }
    else if (t < YANK) { const nib = [1.8, 2.0].reduce((s, h) => s + (t > h && t < h + 0.12 ? 2 : 0), 0); sub = t > YANK - 0.2 ? 5 : nib; bob = [BOB[0], BOB[1] + Math.sin(t * 5) * 0.8 + sub] }
    if (t > LAND && t < YANK) ripples(p, BOB[0], BOB[1] + 3, t - LAND, 2, 0.7)
    for (const h of [1.8, 2.0, YANK - 0.2]) ripples(p, BOB[0], BOB[1] + 3, t - h, 1, 0.5)
    if (bob) { line(T, bob, t > LAND ? 6 : 1); prop(p, bob[0] - 5, bob[1] - 6, 10, 12, g => { ball(g, bob[0], bob[1] - 1, 2.6, 2.6, ramp(['#5a0a0a', '#b01a14', '#ff4a3a', '#ff9a8a']), 3.4); g.shade(bob[0] - 3, bob[1] - 4, bob[0] + 3, bob[1] - 3, (xx, yy) => (Math.hypot(xx - bob[0], yy - bob[1] + 1) < 2.8 ? H('#ffffff') : 0)) }); if (t > LAND) p.rect(bob[0] - 4, bob[1] + 2, 9, 1, WATER[4]) }
    // the fish: yanked out, swung up on the line, then over to the bucket
    if (t >= YANK && t < DROP + 0.05) {
      const u = seg(t, YANK, YANK + 0.45), hang = [T[0], T[1] + 20 + 34 * sm(2.95, DROP, t)]
      const fp = t < YANK + 0.45 ? [lerp(BOB[0], hang[0], ease.outCubic(u)), lerp(BOB[1], hang[1], ease.outCubic(u)) - Math.sin(u * Math.PI) * 24] : hang
      const flap = Math.sin(t * 34)
      line(T, fp, 0)
      prop(p, fp[0] - 16, fp[1] - 16, 32, 32, g => fish(g, fp[0], fp[1] + 6, -Math.PI / 2 + flap * 0.35, 1.1, flap))
      if (t < YANK + 0.5 && Math.floor(t * 20) % 2) bead(p, fp[0] + Math.sin(t * 40) * 6, fp[1] + 10, 1.4)
    }
    splash(p, BOB[0], BOB[1] + 3, t - YANK, { size: 1, seed: 5, n: 11 }); ripples(p, BOB[0], BOB[1] + 3, t - YANK, 3, 1)
    if (t > DROP && t < DROP + 0.5) for (let i = 0; i < 4; i++) { const a = t - DROP, R = rng(i + 30); bead(p, -104 + R.range(-6, 6) + R.range(-20, 20) * a, -14 - 60 * a + 220 * a * a, 1.4) }
    if (t > 2.95 && t < DROP) sparkle(p, T[0] + 10, T[1] + 8, 3, W, C('#ffe066'), 0.8)
  },
}

// upright log round (or a half of it: side -1 left, 1 right), u/v in its own axes
const logFn = (w, h, side = 0) => (u, v) => {
  if (Math.abs(v) > h / 2) return 0
  if (!side) { if (Math.abs(u) > w / 2) return 0; return v < -h / 2 + 2 ? s3(WOOD, 5 - Math.abs(u) / w * 3) : s3(BARK, 3.2 - (u + w / 2) / w * 2.4 - (Math.round(u + v * 0.2) % 3 === 0 ? 1 : 0)) }
  const q = u * side; if (q < -w / 4 || q > w / 4) return 0
  return q < -w / 4 + 2 ? s3(WOOD, 5 - (v + h / 2) / h * 1.5 - (Math.abs(v % 5) < 0.6 ? 1 : 0)) : s3(BARK, 3 - (q + w / 4) / w * 3 - (Math.round(v * 0.7 + q) % 3 === 0 ? 1 : 0))
}
function stump(p, sx) {
  prop(p, sx - 16, -16, 32, 18, g => { g.shade(sx - 12, -12, sx + 12, 0, (x, y) => (Math.abs(x - sx) > 12 - (y > -3 ? -(y + 3) * 0.8 : 0) ? 0 : s3(BARK, 3.4 - (x - sx + 12) / 10 - (Math.round(x * 0.7) % 3 === 0 ? 0.8 : 0)))); g.ellipse(sx, -12, 11, 2.4, (nx, ny) => s3(WOOD, Math.round(Math.hypot(nx, ny) * 3) % 2 ? 4 : 5)) })
}
function crate(p, cx) {
  prop(p, cx - 15, -24, 30, 26, g => {
    for (const [dx, dy, f] of [[-6, -13, 1], [1, -14, -1], [7, -12, 1], [-2, -18, -1], [5, -18, 1]]) g.shade(dx + cx - 4, dy - 4, dx + cx + 4, dy + 4, (x, y) => { const u = x - cx - dx, v = y - dy, d = Math.hypot(u, v); return d > 4 || u * f < -0.5 ? 0 : d > 3.2 ? BARK[2] : s3(WOOD, 5 - Math.round(d) % 2 - (u * f > 2.5 ? 1 : 0)) })
    g.shade(cx - 12, -13, cx + 12, 0, (x, y) => (Math.abs(y + 7) < 0.6 ? WOOD[1] : s3(WOOD, 3.4 - (x - cx) / 14 - (y + 13) / 14 + (Math.abs(x - cx) > 10.5 ? -1 : 0))))
  })
}
export const chopWood = {
  id: 'daily/chop-wood', name: 'Chop wood', ...STAGE, duration: 3, scene: 'meadow',
  desc: 'Axe high, one clean blow: the log splits and both halves fly into their crates, then the next round goes up.',
  tags: ['axe', 'wood', 'chop', 'chore'],
  cast: { default: 'brawler', rigs: HUMANOID },
  shake: t => (t > 0.6 && t < 0.72 ? 1.5 : 0),
  draw(p, time, x) {
    const HIT = 0.6, t = hitstop(time, HIT, 0.08), k = x.k, SX = 22, ax = SX - 36 * k - 6 * sm(1.1, 1.35, t) * (1 - sm(1.85, 2.1, t))
    const READY = { nf: [8, 0], ff: [-8, 0], nh: [12, -40], fh: [5, -38], ta: 62, lean: 4 }
    const pose = track(t, [
      [0, READY], [0.42, { ...READY, nh: [2, -82], fh: [-2, -74], ta: -118, lean: -10, mouth: 'grit' }],
      [HIT, { ...READY, nh: [14, -41], fh: [7, -43], ta: 18, lean: 18, crouch: 7, eyes: 'closed', mouth: 'open' }],
      [0.85, { ...READY, nh: [14, -41], fh: [7, -43], ta: 18, lean: 14, crouch: 5, mouth: 'grit' }],
      [1.0, { ...READY, nh: [10, -48], fh: [4, -46], ta: -30, lean: -4 }],
      [1.2, { ...READY, face: -1 }], [1.5, { ...READY, face: -1, fh: [24, -14], crouch: 10, lean: 22 }],
      [1.8, { ...READY, face: -1, fh: [12, -36] }], [1.95, { ...READY, fh: [14, -38] }],
      [2.35, { ...READY, fh: [33, -24], lean: 14, crouch: 4 }], [2.6, READY], [3, READY],
    ])
    const axe = (g, hand, a, kk) => { const c = Math.cos(a), s = Math.sin(a), e = [hand[0] + c * 26 * kk, hand[1] + s * 26 * kk], nx = -s, ny = c
      limb(g, [hand[0] - c * 6 * kk, hand[1] - s * 6 * kk], e, 1.6 * kk, 1.6 * kk, WOOD, 4)
      g.poly([[e[0] - nx * 3 * kk - c * 3 * kk, e[1] - ny * 3 * kk - s * 3 * kk], [e[0] - nx * 3 * kk + c * 2 * kk, e[1] - ny * 3 * kk + s * 2 * kk], [e[0] + nx * 9 * kk + c * 5 * kk, e[1] + ny * 9 * kk + s * 5 * kk], [e[0] + nx * 9 * kk - c * 6 * kk, e[1] + ny * 9 * kk - s * 6 * kk]], (xx, yy) => { const d = (xx - e[0]) * nx + (yy - e[1]) * ny; return d > 7.5 * kk ? STEEL[5] : s3(STEEL, 3.6 - d / 6 - ((xx - e[0]) * c + (yy - e[1]) * s) / 5) }) }
    const placed = t > 2.35 || t < HIT, LOG = [SX, -20]
    stump(p, SX)
    if (placed) prop(p, SX - 10, -32, 20, 24, g => rot(g, LOG[0], LOG[1], 10, 0, logFn(14, 16)))
    // the two halves: up, spinning, down into the crates
    const a = Math.max(0, time - HIT - 0.08)
    if (time >= HIT && a < 0.8) for (const [side, to, peak, dur] of [[-1, -98, -104, 0.75], [1, 92, -70, 0.6]]) {
      const u = Math.min(1, a / dur), hx = lerp(SX + side * 5, to, u), hy = lerp(LOG[1], -10, u) + (peak - (LOG[1] - 10) / 2) * Math.sin(u * Math.PI) * 0.9
      if (u < 1) prop(p, hx - 12, hy - 12, 24, 24, g => rot(g, hx, hy, 11, side * u * 9, logFn(14, 16, side)))
    }
    x.shadow(ax, 0, 13 * k)
    actor(p, x, { ...pose, x: ax, face: pose.face ?? 1 }, axe)
    if (t > 1.62 && t < 2.35) { const [hx, hy] = handAt(x, { ...pose, x: ax }, true); prop(p, hx - 10, hy - 2, 20, 24, g => rot(g, hx, hy + 8, 10, 0, logFn(14, 16))) }
    crate(p, -98); crate(p, 92)
    // the pile of rounds sits nearest the camera
    prop(p, ax - 50 * k - 14, -26, 40, 28, g => { const px = ax - 50 * k; for (const [dx, dy] of [[-8, -6], [8, -6], [0, -18]]) rot(g, px + dx, dy, 10, 0, logFn(14, 12)) })
    impact(p, x.sw, SX + 2, -29, time - HIT, { size: 0.45, n: 0, ramp: ['#ffffff', '#fff0d0', '#e8b880', '#c08a58', '#6e4224'].map(C) })
    for (let i = 0; i < 12; i++) { const R = rng(i + 7), ang = R.range(-Math.PI + 0.3, -0.3), v = R.range(50, 130), life = R.range(0.3, 0.6), q = time - HIT; if (q > 0 && q < life) p.rect(SX + Math.cos(ang) * v * q, -26 + Math.sin(ang) * v * q + 300 * q * q, 2, 1, WOOD[4 + (i % 2)]) }
    dust(p, SX, 0, time - HIT, { n: 6, size: 0.8 })
    for (const [cx, at] of [[-98, HIT + 0.79], [92, HIT + 0.64]]) dust(p, cx, -14, time - at, { n: 4, size: 0.6, seed: cx })
  },
}

function gem(p, gx, gy, s = 1) {
  prop(p, gx - 7, gy - 8, 14, 16, g => g.poly([[gx, gy - 5 * s], [gx + 4 * s, gy - 1 * s], [gx, gy + 5 * s], [gx - 4 * s, gy - 1 * s]], (x, y) => (y < gy - 1 * s ? s3(GEM, x < gx ? 4.6 : 3.4) : s3(GEM, x < gx ? 3 : 1.8))))
  p.px(gx - 1, gy - 3, W); p.glow(gx, gy, 14 * s, GEM[3], 0.35)
}
export const mineRock = {
  id: 'daily/mine-rock', name: 'Mine rock', ...STAGE, duration: 3.2, scene: 'dungeon',
  desc: 'Two pickaxe blows light up the ore veins in a boulder, a gem pops out, is caught and held up high.',
  tags: ['mining', 'pickaxe', 'gem', 'sparks'],
  cast: { default: 'dwarf-smith', rigs: HUMANOID },
  shake: t => ([0.55, 1.15].some(h => t > h && t < h + 0.1) ? 1.5 : 0),
  draw(p, time, x) {
    const HITS = [0.55, 1.15], t = HITS.reduce((tt, h) => hitstop(tt, h, 0.07), time), k = x.k, RX = 46, ax = 22 - 36 * k
    const READY = { nf: [8, 0], ff: [-8, 0], nh: [12, -40], fh: [5, -38], ta: 70, lean: 4 }
    const UP = { ...READY, nh: [0, -80], fh: [-4, -72], ta: -120, lean: -10, mouth: 'grit' }, HIT = { ...READY, nh: [14, -38], fh: [7, -40], ta: 10, lean: 16, crouch: 6, eyes: 'closed', mouth: 'open' }
    const pose = track(t, [
      [0, READY], [0.38, UP], [0.55, HIT], [0.75, { ...READY, nh: [10, -44], fh: [4, -44], ta: -10, lean: 6 }], [0.98, UP], [1.15, HIT],
      [1.4, { ...READY, nh: [10, -44], fh: [6, -50], ta: 40, lean: -4, mouth: 'o' }], [1.75, { ...READY, fh: [10, -64], eyes: 'open', mouth: 'o' }],
      [2.05, { ...READY, fh: [6, -86], lean: -6, eyes: 'happy', mouth: 'open' }], [2.4, { ...READY, fh: [6, -84], lean: -6, eyes: 'happy', mouth: 'open' }],
      [2.7, { ...READY, fh: [-2, -32], eyes: 'happy', mouth: 'smile' }], [3.2, READY],
    ])
    const pick = (g, hand, a, kk) => { const c = Math.cos(a), s = Math.sin(a), e = [hand[0] + c * 24 * kk, hand[1] + s * 24 * kk], nx = -s, ny = c, at = (n, f) => [e[0] + nx * n * kk + c * f * kk, e[1] + ny * n * kk + s * f * kk]
      limb(g, [hand[0] - c * 6 * kk, hand[1] - s * 6 * kk], e, 1.6 * kk, 1.6 * kk, WOOD, 4)
      g.tube([at(-10, -4), at(-5, 0), at(0, 1.5), at(5, 0), at(11, -4)], u => (2.4 * Math.sin(Math.PI * u) + 0.5) * kk, (u, d) => s3(STEEL, 4.4 - d * 2 - Math.abs(u - 0.45) * 2)) }
    // veins flare on each blow and fade after the gem is out
    const glow = HITS.reduce((s, h, i) => s + (time > h ? (0.5 + i * 0.5) * Math.exp(-(time - h) * (i ? 1.2 : 3)) : 0), 0), wob = HITS.some(h => time > h && time < h + 0.12) ? 1 : 0
    const VEINS = [[[-14, -26], [-6, -20], [2, -24], [10, -16]], [[-10, -10], [-2, -12], [6, -6]], [[-4, -32], [2, -28], [12, -30]]]
    x.shadow(RX, 0, 26)
    prop(p, RX - 26 + wob, -40, 52, 42, g => {
      g.shade(RX - 24 + wob, -36, RX + 24 + wob, 0, (xx, yy) => { const u = (xx - RX - wob) / 23, v = (yy + 18) / 18, d = u * u + v * v * (v > 0 ? 0.4 : 1) + 0.18 * Math.sin(u * 5 + v * 3); if (d > 1) return 0; return s3(STONE, 4.4 - u * 1.4 - v * 1.6 - d * 0.8 + ((Math.floor(xx * 0.4 + yy * 0.3) % 5) === 0 ? -0.6 : 0)) })
      for (const L of VEINS) for (let i = 1; i < L.length; i++) g.line(RX + wob + L[i - 1][0], L[i - 1][1], RX + wob + L[i][0], L[i][1], glow > 0.2 ? GEM[Math.min(5, 2 + Math.floor(glow * 3))] : GEM[1])
    })
    if (glow > 0.05) for (const L of VEINS) for (let i = 1; i < L.length; i++) p.glowLine(RX + L[i - 1][0], L[i - 1][1], RX + L[i][0], L[i][1], 6, GEM[2], 0.35 * Math.min(1, glow))
    x.shadow(ax, 0, 13 * k)
    actor(p, x, { ...pose, x: ax, face: 1 }, pick)
    HITS.forEach((h, i) => { const a = time - h; impact(p, x.sw, RX - 22, -24, a, { size: 0.55, seed: 3 + i, dir: -1, n: 14 }); for (let j = 0; j < 7; j++) { const R = rng(j + i * 20), ang = R.range(-2.6, -1.4), v = R.range(50, 110), life = 0.6; if (a > 0 && a < life) { const cx = RX - 22 + Math.cos(ang) * v * a, cy = Math.min(-1, -24 + Math.sin(ang) * v * a + 320 * a * a); p.rect(cx, cy, 2, 2, STONE[3 + (j % 2)]); p.px(cx, cy, STONE[5]) } } })
    // the gem: out of the vein, an arc into the far hand, held high, then pocketed
    const G0 = 1.2, CATCH = 1.75
    if (time > G0 && time < 2.66) {
      const hand = handAt(x, { ...pose, x: ax }, true), u = seg(time, G0, CATCH)
      const g = time < CATCH ? [lerp(RX - 12, hand[0], u), lerp(-24, hand[1] - 4, u) - Math.sin(u * Math.PI) * 44] : [hand[0], hand[1] - 5]
      gem(p, g[0], g[1], 1.4); if (time > 1.9 && time < 2.45) for (let i = 0; i < 4; i++) sparkle(p, g[0] + Math.cos(time * 4 + i * 1.6) * 12, g[1] + Math.sin(time * 4 + i * 1.6) * 9, 3, W, GEM[3], 0.8)
    }
    pop(p, '+1', ax + 22 * k, Math.max(-112, -92 * k), time - 2.0, GEM[3])
  },
}

const TIN = ramp(['#0e2a2a', '#1a4a46', '#2a7a6a', '#4ab09a', '#8ae0c8', '#e0fff4'])
const PETAL = ramp(['#6a1030', '#b02a5a', '#f05a8a', '#ff9ab8', '#ffe0ea'])
// a flower head: petals open with b (0 bud .. 1 open)
function bloom(p, hx, hy, b) {
  if (b < 0.15) { prop(p, hx - 4, hy - 6, 8, 10, g => g.ellipse(hx, hy - 1, 2, 3, (nx, ny) => s3(LEAF, 4 - nx - ny))); return }
  prop(p, hx - 10, hy - 10, 20, 20, g => { for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU - Math.PI / 2, r = 2 + 4 * b; g.ellipse(hx + Math.cos(a) * r, hy + Math.sin(a) * r * 0.8, 1.5 + 2.4 * b, 1.4 + 2 * b, (nx, ny) => s3(PETAL, 3.6 - nx - ny * 1.2 - (i % 2) * 0.6)) } g.ellipse(hx, hy, 2.2, 2, (nx, ny) => s3(GEM.map(() => 0).length ? ramp(['#8a4a0a', '#e8a01a', '#ffd23a', '#fff0a0']) : 0, 2.6 - nx - ny)) })
}
function stem(p, x0, y0, h, sway = 0, leaves = 1) { for (let y = 0; y < h; y++) { const sx = x0 + Math.sin(y * 0.15) * sway * (y / Math.max(1, h)); p.px(sx, y0 - y, LEAF[1]); p.px(sx + 1, y0 - y, LEAF[3]) } if (leaves && h > 12) for (const [f, s] of [[0.45, -1], [0.7, 1]]) { const ly = y0 - h * f, lx = x0 + s; p.poly([[lx, ly], [lx + s * 8, ly - 5], [lx + s * 5, ly + 1]], LEAF[3]); p.line(lx, ly, lx + s * 7, ly - 4, LEAF[1]) } }
export const waterPlants = {
  id: 'daily/water-plants', name: 'Water the plants', ...STAGE, duration: 4.6, scene: 'meadow',
  desc: 'Tips a watering can over a sprout; it shoots up and blooms, gets picked, sniffed and dropped in the basket.',
  tags: ['garden', 'watering', 'flower', 'grow'],
  cast: { default: 'mushroom-chef', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, SPX = 34, ax = SPX - 38 * k + 10 * k * sm(2.9, 3.2, t) * (1 - sm(4.1, 4.5, t)), PLUCK = 3.3
    const READY = { nf: [7, 0], ff: [-7, 0], nh: [10, -30], fh: [-4, -36], ta: 0 }
    const pose = track(t, [
      [0, READY], [0.4, READY], [0.7, { ...READY, nh: [18, -42], ta: 48, lean: 6, mouth: 'o' }], [1.9, { ...READY, nh: [18, -42], ta: 52, lean: 6, mouth: 'smile' }],
      [2.2, READY], [2.5, { ...READY, eyes: 'happy', mouth: 'open' }], [2.9, { ...READY, eyes: 'happy', mouth: 'open' }],
      [3.25, { ...READY, fh: [28, -26], lean: 16, crouch: 4 }], [PLUCK + 0.1, { ...READY, fh: [22, -34], lean: 6 }],
      [3.6, { ...READY, fh: [12, -60], eyes: 'closed', mouth: 'smile', lean: -4 }], [3.8, { ...READY, fh: [12, -60], eyes: 'closed', mouth: 'smile', lean: -4 }],
      [4.15, { ...READY, fh: [-16, -18], crouch: 4, lean: -6, eyes: 'happy' }], [4.6, READY],
    ])
    const hop = Math.max(0, Math.sin(seg(t, 2.45, 2.85) * Math.PI * 2)) * 5
    let spout = [0, 0]
    const can = (g, hand, _, k0, P) => { const kk = k0 * 1.3, a = (P.ta ?? 0) * DEG, c = Math.cos(a), s = Math.sin(a), R = (u, v) => [hand[0] + u * c - v * s, hand[1] + u * s + v * c]
      const b = R(3 * kk, 8 * kk); spout = R(16 * kk, 1 * kk)
      capsule(g, ...R(5 * kk, 4 * kk), ...spout, 1.4 * kk, 1 * kk, (u, q) => s3(TIN, 3.6 - q * 1.5))
      rot(g, b[0], b[1], 9 * kk, a, (u, v) => (Math.abs(u) < 5.5 * kk && Math.abs(v) < 4.5 * kk ? s3(TIN, 3.6 - u / (4 * kk) - v / (3 * kk) + (Math.abs(v + 2 * kk) < 0.6 ? 1 : 0)) : 0))
      g.tube([R(-2 * kk, 4 * kk), R(-4 * kk, 0), R(0, -1 * kk), R(3 * kk, 4 * kk)], 0.8 * kk, () => TIN[1]) }
    // soil mound, darker where it got wet
    const wet = sm(0.9, 1.4, t) * (1 - sm(3.6, 4.4, t))
    prop(p, SPX - 16, -6, 32, 8, g => g.ellipse(SPX, 0, 14, 4, (nx, ny) => (ny > 0.2 ? 0 : s3(ramp(['#2a1608', '#4a2a14', '#6e4224', '#8a5a34']), 3 - wet * 1.4 - nx - ny * 1.5 - (Math.abs(nx * 7 % 2) < 0.3 ? 0.6 : 0)))))
    // basket behind the gardener
    const BX = SPX - 64 * k
    // flower: grows, blooms, plucked; the two little leaves of the sprout always stay
    const h = 36 * ease.outBack(seg(t, 0.95, 2.1)), b = ease.outBack(seg(t, 2.15, 2.5))
    prop(p, SPX - 8, -10, 16, 12, g => { for (const s of [-1, 1]) g.ellipse(SPX + s * 3.5, -4, 3.2, 1.8, (nx, ny) => s3(LEAF, 4 - nx * s * 0.5 - ny * 1.5)) })
    if (t < PLUCK && h > 1) { stem(p, SPX, -3, h, 2); bloom(p, SPX + Math.sin(h * 0.15) * 2, -3 - h, h > 31 ? b : 0) }
    x.shadow(ax, 0, 11 * k, hop)
    actor(p, x, { ...pose, x: ax, lift: hop, face: 1 }, can)
    if (t >= PLUCK && t < 4.25) { const [hx, h0] = handAt(x, { ...pose, x: ax, lift: hop }, true), hy = h0 + 60 * Math.max(0, t - 4.12) ** 1.2; stem(p, hx, hy + 10, 14, 0, 0); bloom(p, hx, hy - 3, 1) }
    prop(p, BX - 13, -22, 26, 24, g => {
      for (const [dx, c] of [[-5, 2], [2, 3], [7, 1]]) { g.line(BX + dx, -10, BX + dx - 1, -17, LEAF[1]); g.ellipse(BX + dx - 1, -18, 2.4, 2, (nx, ny) => s3(PETAL, c + 0.8 - nx - ny)) }
      g.shade(BX - 10, -12, BX + 10, 0, (xx, yy) => (Math.abs(xx - BX) > 10 - (yy + 12) * 0.15 ? 0 : s3(ramp(['#4a2a0a', '#8a5a1e', '#c08a3a', '#e8c070']), 2.8 - (xx - BX) / 12 + ((Math.floor(xx / 2) + Math.floor(yy / 2)) % 2 ? 0.6 : -0.3) - (yy < -10.5 ? -0.6 : 0))))
    })
    // the water: beads arcing out of the spout, splashing on the soil
    const flow = sm(0.62, 0.72, t) * (1 - sm(1.85, 2.0, t))
    if (flow > 0) {
      const S = [ax + spout[0], spout[1]], G = [SPX - 2, -4], vx = (G[0] - S[0]) / 0.32, vy = (G[1] - S[1] - 0.5 * 500 * 0.32 * 0.32) / 0.32
      for (let i = 0; i < 14; i++) { const q = ((t * 2.6 + i / 14) % 1) * 0.32, R = rng(i), jx = R.range(-2, 2); if (q / 0.32 > flow + 0.02 && t < 1) continue; bead(p, S[0] + vx * q + jx * q * 3, S[1] + vy * q + 250 * q * q, i % 3 ? 1.2 : 1.8) }
      for (let i = 0; i < 6; i++) { const R = rng(40 + i), q = ((t * 3 + R.next()) % 1) * 0.3; bead(p, G[0] + R.range(-30, 30) * q, G[1] - 60 * q + 300 * q * q, 1) }
    }
    if (b > 0.9 && t < PLUCK) for (let i = 0; i < 4; i++) sparkle(p, SPX + Math.cos(t * 3 + i * 1.6) * 14, -42 + Math.sin(t * 3 + i * 1.6) * 10, 3, W, PETAL[3], 0.8)
    for (let i = 0; i < 5; i++) { const a = t - PLUCK, R = rng(60 + i); if (a > 0 && a < 0.6) p.rect(SPX + R.range(-20, 20) * a, -16 - 30 * a + 120 * a * a, 2, 1, LEAF[3 + (i % 2)]) }
    const ha = t - 3.5; if (ha > 0 && ha < 0.9) { const u = ha / 0.9, hx = ax + 16 * k, hy = -78 * k - u * 20; for (const d of [-2, 2]) p.disc(hx + d, hy, 2.4, C('#ff5a7a'), 1); p.poly([[hx - 4.5, hy + 1], [hx + 4.5, hy + 1], [hx, hy + 6]], C('#ff5a7a')); p.px(hx - 2, hy - 1, W) }
  },
}

const AUTUMN = ramp(['#5a1a08', '#a8381a', '#e8702a', '#ffb040', '#ffe08a'])
const STRAW = ramp(['#5a3a10', '#8a6020', '#c09238', '#e8c060', '#fff0a0'])
const broom = (g, hand, a, kk) => { const c = Math.cos(a), s = Math.sin(a), e = [hand[0] + c * 34 * kk, hand[1] + s * 34 * kk], nx = -s, ny = c
  limb(g, [hand[0] - c * 12 * kk, hand[1] - s * 12 * kk], e, 1.3 * kk, 1.3 * kk, WOOD, 4)
  g.poly([[e[0] - nx * 2.5 * kk - c * 2 * kk, e[1] - ny * 2.5 * kk - s * 2 * kk], [e[0] + nx * 2.5 * kk - c * 2 * kk, e[1] + ny * 2.5 * kk - s * 2 * kk], [e[0] + nx * 6 * kk + c * 10 * kk, e[1] + ny * 6 * kk + s * 10 * kk], [e[0] - nx * 6 * kk + c * 10 * kk, e[1] - ny * 6 * kk + s * 10 * kk]], (x, y) => { const along = (x - e[0]) * c + (y - e[1]) * s, across = (x - e[0]) * nx + (y - e[1]) * ny; return along < 1.5 * kk ? H('#a8302a') : s3(STRAW, 3.4 - across / 4 - (Math.round(across * 1.2) % 2 ? 0.8 : 0)) }) }
export const sweep = {
  id: 'daily/sweep', name: 'Sweep', ...STAGE, duration: 4, scene: 'plaza',
  desc: 'Broom strokes gather the fallen leaves into a neat heap; a whirl of wind scatters them all again.',
  tags: ['broom', 'leaves', 'wind', 'chore'],
  cast: { default: 'witch', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, GUST = 2.9
    const S = [0, 1, 2, 3].reduce((s, j) => s + sm(0.3 + 0.5 * j, 0.62 + 0.5 * j, t), 0), stroke = t < 2.3 ? Math.sin(((t - 0.3) / 0.5) * TAU - Math.PI / 2) : -1
    const ax = -10 - 34 * k + 12 * S - 28 * ease.outCubic(seg(t, GUST, GUST + 0.35)) - 20 * sm(3.4, 3.95, t)
    const SW = { nf: [8, 0], ff: [-8, 0], nh: [12 + stroke * 5, -32], fh: [4 + stroke * 4, -46], ta: 82 - stroke * 26, lean: 8 + stroke * 4, crouch: 3 }
    const pose = track(t, [
      [0, SW], [2.3, SW], [2.5, { nf: [8, 0], ff: [-8, 0], nh: [14, -48], fh: [10, -52], ta: 88, lean: -2, eyes: 'happy', mouth: 'smile' }],
      [GUST, { nf: [8, 0], ff: [-8, 0], nh: [14, -48], fh: [10, -52], ta: 88, lean: -2, eyes: 'happy', mouth: 'smile' }],
      [GUST + 0.15, { nf: [6, 0], ff: [-12, 0], nh: [10, -56], fh: [2, -60], ta: 70, lean: -14, eyes: 'hurt', mouth: 'open' }],
      [3.5, { nf: [6, 0], ff: [-10, 0], nh: [12, -40], fh: [4, -44], ta: 80, lean: 2, crouch: 4, eyes: 'closed', mouth: 'flat' }], [4, SW],
    ])
    if (t < 2.3) Object.assign(pose, SW)
    // leaves: scattered → heap → whirled back to where they were
    const A = Array.from({ length: 11 }, (_, i) => { const R = rng(i + 3); return [-10 + i * 4.8 + R.range(-2, 2), 1 + R.range(0, 11), R.next() * TAU] })
    const B = A.map((_, i) => [52 + ((i % 4) - 1.5) * 4 + (i > 7 ? 2 : 0), 6 - Math.floor(i / 4) * 2.5])
    x.shadow(ax, 0, 13 * k)
    actor(p, x, { ...pose, x: ax, face: 1 }, broom)
    prop(p, -60, -110, 180, 126, g => A.forEach((a, i) => {
      const b = B[i], s0 = Math.max(0, (a[0] + 6) / 12), u = clamp((S - s0) / (4 - s0)), g0 = seg(t, GUST + i * 0.02, GUST + 0.75 + i * 0.03)
      let lx = lerp(a[0], b[0], u), ly = lerp(a[1], b[1], u) - Math.abs(Math.sin(u * Math.PI * 2)) * 3, spin = a[2] + u * 3
      if (t > GUST) { lx = lerp(b[0], a[0], g0) + Math.sin(g0 * Math.PI) * Math.cos(g0 * 9 + i) * 16; ly = lerp(b[1], a[1], g0) - Math.sin(g0 * Math.PI) * (34 + i * 4); spin += g0 * 14 }
      rot(g, lx, ly, 4, spin, (q, v) => (q * q / 9 + v * v / 2.6 < 1 ? (Math.abs(v) < 0.5 ? AUTUMN[1] : s3(AUTUMN, 3.4 - v * 0.6 - (i % 3) * 0.6)) : 0))
    }))
    // the gust: curling streaks of wind
    if (t > GUST - 0.1 && t < GUST + 0.8) for (let j = 0; j < 4; j++) { const u = seg(t, GUST - 0.1 + j * 0.06, GUST + 0.6 + j * 0.06); if (u <= 0 || u >= 1) continue; const cx = -100 + u * 230, cy = -20 - j * 14; for (let i = 0; i < 22; i++) { const v = i / 22, px = cx - v * 40, py = cy + Math.sin(v * 5 + j) * 4 - (v < 0.3 ? Math.sin(v / 0.3 * Math.PI) * 6 : 0); if (i % 5 !== 4) p.px(px, py, v < 0.5 ? W : C('#d8e8f4')) } }
    if (t > GUST + 0.2 && t < 3.6) { const sx = ax + 14 * k, sy = -86 * k + seg(t, GUST + 0.2, 3.6) * 8; p.disc(sx, sy, 2, C('#8ad0ff'), 1); p.px(sx, sy - 3, C('#8ad0ff')); p.px(sx - 1, sy - 1, W) }
    for (let j = 0; j < 4; j++) dust(p, ax + 30 * k, 2, t - (0.42 + 0.5 * j), { n: 3, size: 0.5, seed: j })
  },
}

export const swim = {
  id: 'water/swim', name: 'Swim', ...STAGE, duration: 4, scene: 'sea',
  desc: 'Front crawl across the sea: arms windmill over the waves, splashes on each stroke, head bobbing for air.',
  tags: ['swim', 'water', 'splash', 'loop'],
  cast: { default: 'frog-knight', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, SURF = -6, ax = -198 + (t / 4) * 380, W2 = TAU * 1.5, ph = t * W2, bob = Math.sin(ph * 2) * 1.5
    const arm = o => { const a = ph + o; return [38 + Math.cos(a) * 18, -50 + Math.sin(a) * 18] }
    const pose = { lean: 72, crouch: 0, nf: [-30, -12 + Math.sin(ph * 3) * 4], ff: [-34, -14 - Math.sin(ph * 3) * 4], nh: arm(0), fh: arm(Math.PI), tilt: -42 + Math.sin(ph * 2) * 8, eyes: Math.sin(ph) > 0.5 ? 'closed' : 'open', mouth: Math.cos(ph * 2) > 0.2 ? 'open' : 'flat' }
    // wake: foam streaks trailing behind
    for (let i = 0; i < 20; i++) { const R = rng(i), u = ((t * 1.4 + R.next()) % 1), wx = ax - 30 * k - u * 70, wy = SURF + R.range(0, 5) * u; p.rect(wx, wy, Math.round(4 - u * 2), 1, WATER[u < 0.4 ? 6 : 5]) }
    actor(p, x, { ...pose, x: ax, lift: -26 * k + bob, face: 1 })
    seaFront(p, SURF, t)
    // foam hugging the body at the waterline
    for (let i = -6; i <= 8; i++) { const fx = ax + i * 5 * k, fy = SURF + Math.round(Math.sin(t * 10 + i) * 0.8); p.px(fx, fy - 1, WATER[6]); if (i % 2) p.px(fx + 1, fy - 2, WATER[5]) }
    // a splash as each hand knifes into the water at the front
    for (const o of [0, Math.PI]) { const age = ((((ph + o + 0.2) % TAU) + TAU) % TAU) / W2; splash(p, ax + 56 * k, SURF, age, { size: 0.7, n: 8, seed: o ? 3 : 7 }); ripples(p, ax + 56 * k - age * 40, SURF + 2, age, 1, 0.6) }
  },
}

export const diveSplash = {
  id: 'water/dive-splash', name: 'Cannonball', ...STAGE, duration: 4.9, scene: 'sea',
  desc: 'Bounces on the plank, leaps and tucks into a cannonball: huge splash and ripples, pops up, swims back and climbs up again.',
  tags: ['dive', 'jump', 'splash', 'water'],
  cast: { default: 'pirate', rigs: HUMANOID },
  shake: t => (t > 1.15 && t < 1.3 ? 2 : 0),
  draw(p, t, x) {
    const k = x.k, SURF = -6, BY = -32, TIP = -60, IN = 1.15, LX = -100, FLOAT = 58
    const STAND = { nf: [7, 0], ff: [-7, 0], nh: [8, -38], fh: [-6, -40] }
    const DIP = { ...STAND, crouch: 8, nh: [12, -30], fh: [0, -32], lean: 6 }
    const sw = Math.sin(t * 12), tread = { nf: [6 + sw * 4, -4], ff: [-6 - sw * 4, -6], nh: [16 + sw * 5, -50], fh: [10 - sw * 5, -48], lean: 10 }
    const climb = Math.sin(seg(t, 3.4, 4.2) * Math.PI * 6), stride = Math.sin(seg(t, 4.2, 4.9) * Math.PI * 4)
    let q, ax, y, face = 1, d = 0
    if (t < 0.55) { q = track(t, [[0, STAND], [0.14, DIP], [0.28, { ...STAND, lift: 5 }], [0.44, { ...DIP, crouch: 11 }], [0.55, { ...STAND, nh: [6, -84], fh: [0, -82], lean: -4, eyes: 'happy', mouth: 'open' }]]); ax = TIP; y = BY; d = (q.crouch ?? 0) * 0.7 - (q.lift ?? 0) * 0.4 }
    else if (t < IN) { const u = seg(t, 0.55, IN); q = track(t, [[0.55, { ...STAND, nh: [6, -84], fh: [0, -82], lean: -4, eyes: 'happy', mouth: 'open' }], [0.78, { crouch: 14, nf: [12, -18], ff: [4, -20], nh: [14, -32], fh: [8, -30], lean: 12, eyes: 'closed', mouth: 'grit' }], [IN, { crouch: 14, nf: [12, -18], ff: [4, -20], nh: [14, -32], fh: [8, -30], lean: 12, eyes: 'closed', mouth: 'grit' }]]); ax = lerp(TIP, 22, u); y = lerp(BY, SURF + 14, u) - 110 * u * (1 - u) }
    else if (t < 2.3) { const a = t - IN; q = a < 0.5 ? { crouch: 14, nf: [12, -18], ff: [4, -20], nh: [14, -32], fh: [8, -30], lean: 12, eyes: 'closed', mouth: 'grit' } : { ...tread, eyes: a < 1 ? 'closed' : 'happy', mouth: 'open', tilt: a > 0.85 && a < 1.15 ? Math.sin(a * 60) * 10 : 0 }; ax = 22; y = a < 0.35 ? lerp(SURF + 14, 120, ease.outCubic(a / 0.35)) : a < 0.65 ? 120 : FLOAT + 30 * Math.exp(-(a - 0.65) * 6) * Math.cos((a - 0.65) * 14) + Math.sin(t * 6) * 1.5 }
    else if (t < 3.4) { q = { ...tread, mouth: 'smile' }; face = -1; ax = lerp(22, LX, ease.inOutQuad(seg(t, 2.3, 3.4))); y = FLOAT + Math.sin(t * 12) * 2 }
    else if (t < 4.2) { q = { nf: [4, -4 - Math.max(0, climb) * 8], ff: [2, -4 - Math.max(0, -climb) * 8], nh: [8, -74 - climb * 6], fh: [6, -74 + climb * 6], lean: 4 }; face = -1; ax = LX; y = lerp(FLOAT, BY, ease.inOutQuad(seg(t, 3.4, 4.2))) }
    else { q = { ...STAND, nf: [stride * 8, -Math.max(0, stride) * 4], ff: [-stride * 8, -Math.max(0, -stride) * 4], nh: [8 - stride * 6, -38], fh: [-6 + stride * 6, -40], mouth: 'smile' }; ax = lerp(LX, TIP, ease.inOutQuad(seg(t, 4.2, 4.9))) ; y = BY }
    // the platform: post, ladder and a plank that bends under the jumper
    prop(p, -132, -60, 92, 86, g => {
      limb(g, [-116, BY + 2], [-116, 24], 3.2, 3.2, WOOD, 3.4)
      for (const rx of [LX - 7, LX + 7]) limb(g, [rx, BY - 8], [rx, 24], 1.3, 1.3, WOOD, 3.6)
      for (let ry = BY; ry < 22; ry += 8) g.line(LX - 6, ry, LX + 6, ry, WOOD[3])
      g.shade(-124, BY - 1, -48, BY + 6, (xx, yy) => { const u = clamp((xx + 124) / 72), top = BY + d * u * u; return yy >= top && yy < top + 4 ? s3(WOOD, 4.2 - (yy - top) * 0.7 - (Math.floor(xx) % 11 === 0 ? 1 : 0)) : 0 })
    })
    if (t < 0.55) y = BY + d
    if (t < 0.55 || t > 4.2) x.shadow(ax, BY + d, 12 * k, Math.max(0, BY + d - y))
    actor(p, x, { ...q, x: ax, y, face })
    seaFront(p, SURF, t)
    // entry: crown splash, column, rings; bubbles while under; spray when popping up
    const a = t - IN
    crown(p, 22, SURF + 2, a, 1.5)
    splash(p, 22, SURF, a, { size: 1.7, n: 14, seed: 11 })
    ripples(p, 22, SURF + 3, a - 0.1, 3, 1.6)
    if (a > 0 && a < 0.1) p.glow(22, SURF - 8, 28, WATER[5], 0.35)
    for (let i = 0; i < 8; i++) { const R = rng(70 + i), b0 = IN + 0.15 + R.range(0, 0.5), u = (t - b0) / 0.5; if (u > 0 && u < 1) { const bx = 22 + R.range(-10, 10) + Math.sin(u * 8 + i) * 2, by = lerp(20, SURF + 1, u); oval(p, bx, by, 1.5 + (i % 2), 1.5 + (i % 2), WATER[5]); p.px(bx - 1, by - 1, W) } }
    ripples(p, 22, SURF + 3, t - (IN + 0.65), 2, 1)
    if (a > 0.65 && a < 1.2) for (let i = 0; i < 6; i++) { const R = rng(90 + i), u = a - 0.65 - R.range(0, 0.2); if (u > 0 && u < 0.4) bead(p, 22 + R.range(-14, 14) * (1 + u * 2), -40 - 50 * u + 300 * u * u, 1.4) }
    if (t > 2.3 && t < 3.4) for (let i = 0; i < 6; i++) { const R = rng(i + 50), u = ((t * 1.5 + R.next()) % 1); p.rect(ax + 14 + u * 30, SURF + R.range(0, 3) * u, 3 - Math.round(u * 2), 1, WATER[u < 0.5 ? 6 : 5]) }
    if (t > 3.4 && t < 3.9) for (let i = 0; i < 5; i++) { const R = rng(i + 80), u = ((t * 2 + R.next()) % 1); bead(p, LX + R.range(-6, 6), lerp(-40, SURF, u) + (y - FLOAT) * 0.3, 1.2) }
  },
}

const CLOUD = ramp(['#3a4256', '#56607a', '#76809a', '#9aa4ba', '#c4ccdc'])
// falling rain over the whole stage; seed offsets the field. Streaks land and flick a tiny splash.
function rain(p, t, n = 70, seed = 0) {
  for (let i = 0; i < n; i++) {
    const R = rng(seed + i), x0 = R.range(-140, 140), gy = R.range(-1, 14), per = R.range(0.5, 0.7), u = ((t / per + R.next()) % 1), top = -150, y = lerp(top, gy, u), xx = x0 - (1 - u) * 10
    p.line(xx, y - 5, xx + 1, y, C(i % 3 ? '#a8d4f4' : '#e0f2ff'))
    const a = (1 - u) * per; if (a < 0.08 && u < 0.2) { const yy = gy; p.px(xx - 1, yy - 1, WATER[5]); p.px(xx + 2, yy - 1, WATER[5]) }
  }
}
function cloud(p, cx, cy, s = 1) { prop(p, cx - 30 * s, cy - 14 * s, 60 * s, 26 * s, g => { for (const [dx, dy, r] of [[-14, 2, 9], [0, -3, 12], [14, 2, 9], [-4, 4, 9], [8, 4, 9]]) g.ellipse(cx + dx * s, cy + dy * s, r * s * 1.3, r * s, (nx, ny) => s3(CLOUD, 3.6 - nx * 0.8 - ny * 1.6)) }) }
export const rainPuddle = {
  id: 'water/rain-puddle', name: 'Puddle jump', ...STAGE, duration: 3.2, scene: 'meadow',
  desc: 'Rain pours from grey clouds; a running jump lands square in a puddle, a big splash and a fit of giggles.',
  tags: ['rain', 'puddle', 'splash', 'happy'],
  cast: { default: 'fox-courier', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, PX = 24, LAND = 0.85, STOMP = 2.1, X0 = -54
    const laugh = t > 0.95 && t < 1.9 ? Math.abs(Math.sin((t - 0.95) * 14)) : 0
    const STAND = { nf: [7, 0], ff: [-7, 0], nh: [8, -38], fh: [-6, -40] }
    const pose = track(t, [
      [0, STAND], [0.25, { ...STAND, crouch: 9, lean: 10, nh: [2, -30], fh: [-10, -30] }],
      [0.42, { nf: [10, -8], ff: [-12, -2], nh: [14, -66], fh: [6, -68], lean: -2, eyes: 'happy', mouth: 'open' }],
      [0.7, { nf: [8, -14], ff: [-6, -10], nh: [16, -58], fh: [-10, -62], eyes: 'happy', mouth: 'open' }],
      [LAND, { ...STAND, crouch: 10, nh: [16, -50], fh: [-12, -52], lean: 4, eyes: 'closed', mouth: 'open' }],
      [1.05, { ...STAND, nh: [10, -30], fh: [-4, -30], lean: 10, eyes: 'happy', mouth: 'open' }],
      [1.9, { ...STAND, nh: [10, -30], fh: [-4, -30], lean: 10, eyes: 'happy', mouth: 'open' }],
      [2.0, { ...STAND, crouch: 6, nh: [14, -54], fh: [-8, -56], eyes: 'happy', mouth: 'open' }], [STOMP, { ...STAND, crouch: 7, nh: [16, -50], fh: [-10, -52], eyes: 'closed', mouth: 'open' }],
      [2.4, { ...STAND, crouch: 6, lean: -6 }], [2.55, { nf: [-4, -10], ff: [-14, -6], nh: [-2, -56], fh: [-10, -58], lean: -8, mouth: 'smile' }],
      [2.9, { ...STAND, crouch: 6, mouth: 'smile' }], [3.2, STAND],
    ])
    const jump = seg(t, 0.4, LAND), back = seg(t, 2.45, 2.9)
    const ax = t < 0.4 ? X0 : t < LAND ? lerp(X0, PX - 4, ease.inOutQuad(jump)) : t < 2.45 ? PX - 4 : lerp(PX - 4, X0, ease.inOutQuad(back))
    const lift = (t > 0.4 && t < LAND ? Math.sin(jump * Math.PI) * 34 : 0) + (t > 2.45 && t < 2.9 ? Math.sin(back * Math.PI) * 22 : 0) + (t > 2.0 && t < STOMP ? Math.sin(seg(t, 1.92, STOMP) * Math.PI) * 6 : 0)
    cloud(p, -60 + Math.sin(t * TAU / 3.2) * 3, -118); cloud(p, 50 + Math.sin(t * TAU / 3.2 + 2) * 3, -124, 1.2)
    // puddle: mud rim, sky-coloured water, rings from every drop that lands in it
    const slosh = Math.max(0, 1 - Math.abs(t - LAND - 0.2) * 3) + Math.max(0, 1 - Math.abs(t - STOMP - 0.15) * 4) * 0.6
    prop(p, PX - 32, 0, 64, 12, g => { g.ellipse(PX, 6, 29, 5, () => H('#4a3018')); g.ellipse(PX, 6, 26 - slosh * 3, 4, (nx, ny) => (ny < -0.4 ? WATER[5] : ny < 0.2 ? WATER[4] : WATER[3])) })
    for (let i = 0; i < 4; i++) { const R = rng(200 + i), per = 0.6, u = ((t / per + R.next()) % 1); oval(p, PX + R.range(-18, 18), 6 + R.range(-1.5, 1.5), 1 + u * 5, 0.6 + u * 1.2, WATER[6], u * 0.7) }
    const py = 5 * sm(LAND - 0.15, LAND, t) * (1 - sm(2.45, 2.65, t))
    x.shadow(ax, py, 12 * k, lift)
    actor(p, x, { ...pose, x: ax, y: py, lift, crouch: (pose.crouch ?? 0) + laugh * 3, tilt: laugh * 6, face: 1 })
    crown(p, PX, 6, t - LAND, 1.1); splash(p, PX, 5, t - LAND, { size: 1.1, n: 12, seed: 4 })
    crown(p, PX, 6, t - STOMP, 0.6); splash(p, PX, 5, t - STOMP, { size: 0.7, n: 8, seed: 9 })
    // drips off the soaked jumper
    if (t > LAND + 0.2 && t < 2.45) for (let i = 0; i < 3; i++) { const R = rng(300 + i), u = ((t * 1.8 + R.next()) % 1); bead(p, ax + R.range(-10, 10) * k, lerp(-50 * k, 4, u * u), 1.2) }
    if (laugh) { const n = Math.floor((t - 0.95) * 3); for (let i = 0; i <= Math.min(2, n); i++) { const a = t - 0.95 - i * 0.33; if (a > 0 && a < 0.7) p.text('HA', ax + 10 + i * 10, -96 * k - a * 20 - i * 4, C('#ffe066'), { outline: C('#140c18') }) } }
    rain(p, t * 1, 80, 17)
  },
}

const APPLE = ramp(['#4a0a0a', '#9a1a14', '#e0382a', '#ff7a5a', '#ffd0c0'])
function seed(p, sx, sy) { prop(p, sx - 4, sy - 5, 8, 10, g => g.ellipse(sx, sy, 2, 3, (nx, ny) => s3(ramp(['#3a2008', '#7a4a1a', '#c08a3a', '#f0d080']), 2.6 - nx - ny))); p.glow(sx, sy, 10, LEAF[4], 0.45) }
function apple(g, ax, ay, r = 3) { g.ellipse(ax, ay, r, r, (nx, ny) => (nx < -0.2 && ny < -0.2 && nx * nx + ny * ny < 0.4 ? APPLE[4] : s3(APPLE, 3.4 - nx - ny * 1.2))); g.line(ax, ay - r, ax + 1, ay - r - 2, BARK[2]) }
// a tree at growth g (0 nothing .. 4 full), scaled by s for the closing poof
function tree(p, tx, gr, s, fruit) {
  const st = [0, 8, 24, 40, 54], cr = [0, 0, 9, 18, 28], i = Math.min(3, Math.floor(gr)), f = gr - i, H0 = lerp(st[i], st[i + 1], f) * s, R0 = lerp(cr[i], cr[i + 1], f) * s
  if (H0 < 1) return
  prop(p, tx - 44, -H0 - R0 * 1.4 - 6, 88, H0 + R0 * 1.4 + 8, g => {
    limb(g, [tx, 0], [tx + 1, -H0], Math.max(1, 4.2 * H0 / 54 + 0.6), Math.max(0.8, 2 * H0 / 54), BARK, 3.4)
    if (H0 > 30) for (const sd of [-1, 1]) limb(g, [tx, -H0 * 0.6], [tx + sd * R0 * 0.55, -H0 * 0.9], 1.4, 1, BARK, 3.2)
    if (R0 < 2) { for (const sd of [-1, 1]) g.ellipse(tx + sd * 3, -H0 + 1, 3, 1.6, (nx, ny) => s3(LEAF, 4 - nx * sd * 0.4 - ny * 1.4)); return }
    for (const [dx, dy, r] of [[-0.55, 0.15, 0.6], [0.55, 0.15, 0.62], [0, -0.35, 0.72], [-0.2, 0.3, 0.6], [0.3, -0.05, 0.6]]) ball(g, tx + dx * R0, -H0 - R0 * 0.4 + dy * R0, r * R0, r * R0 * 0.9, LEAF, 3.7, 2)
    for (let n = 0; n < Math.round(R0 * 1.5); n++) { const R = rng(n + 9), a = R.next() * TAU, rr = R.next() * R0 * 0.9; g.set(tx + Math.cos(a) * rr, -H0 - R0 * 0.4 + Math.sin(a) * rr * 0.8, LEAF[Math.sin(a) < 0 ? 5 : 2]) }
    for (const [dx, dy] of [[-0.5, 0.3], [0.45, 0.1], [0.05, -0.25], [0.6, 0.5]].slice(0, fruit)) apple(g, tx + dx * R0, -H0 - R0 * 0.4 + dy * R0, 3)
  })
}
export const treeGrow = {
  id: 'nature/tree-grow', name: 'Tree grow', ...STAGE, duration: 4.4, scene: 'meadow',
  desc: 'Plants a glowing seed, pats the soil, and a tree shoots up in four bursts, fruits, drops an apple into waiting hands, then scatters into leaves.',
  tags: ['tree', 'grow', 'seed', 'fruit'],
  cast: { default: 'sprout', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, TX = 34, STAGES = [1.2, 1.6, 2.0, 2.4], POOF = 3.6, CATCH = 3.3
    const STAND = { nf: [7, 0], ff: [-7, 0], nh: [12, -36], fh: [-6, -38] }
    const ax = TX - 30 * k - 26 * k * sm(0.95, 1.2, t) + 26 * k * sm(4.0, 4.35, t)
    const pose = track(t, [
      [0, STAND], [0.45, { ...STAND, nh: [24, -8], fh: [6, -16], crouch: 12, lean: 26 }], [0.62, { ...STAND, nh: [24, -6], fh: [14, -10], crouch: 13, lean: 28 }],
      [0.72, { ...STAND, nh: [22, -12], fh: [16, -6], crouch: 13, lean: 28 }], [0.82, { ...STAND, nh: [24, -6], fh: [14, -12], crouch: 13, lean: 28 }],
      [1.1, { ...STAND, nf: [10, -4], eyes: 'open', mouth: 'o' }], [2.5, { ...STAND, nh: [10, -50], fh: [-4, -52], lean: -6, eyes: 'happy', mouth: 'open' }],
      [3.0, { ...STAND, eyes: 'open', mouth: 'o' }], [CATCH - 0.1, { ...STAND, nh: [20, -50], fh: [14, -48], lean: -4, mouth: 'o' }],
      [CATCH + 0.1, { ...STAND, nh: [16, -40], fh: [10, -40], crouch: 4, eyes: 'happy', mouth: 'smile' }], [3.9, { ...STAND, nh: [14, -44], eyes: 'happy', mouth: 'smile' }], [4.4, STAND],
    ])
    const gr = STAGES.reduce((s, at) => s + ease.outBack(seg(t, at, at + 0.22)), 0), sc = 1 - ease.inQuad(seg(t, POOF, POOF + 0.22)), fruit = Math.min(3, Math.floor(seg(t, 2.6, 2.9) * 4))
    // soil patch; the seed goes in and a mound closes over it
    prop(p, TX - 12, -4, 24, 8, g => g.ellipse(TX, 1, 9, 2.6, (nx, ny) => (ny > 0.3 ? 0 : s3(ramp(['#2a1608', '#4a2a14', '#6e4224', '#8a5a34']), 3 - nx - ny * 1.5))))
    if (t < POOF + 0.25) tree(p, TX, gr, sc, fruit)
    x.shadow(ax, 0, 11 * k)
    actor(p, x, { ...pose, x: ax, face: 1 })
    const hand = handAt(x, { ...pose, x: ax }, false)
    if (t < 0.6 || t > 4.05) seed(p, hand[0] + 2, hand[1] - 3)
    // the falling apple and the caught one, which shrinks back into a seed
    if (t > 2.95 && t < 4.1) { const u = seg(t, 2.95, CATCH), top = [TX + 0.45 * 28, -54 - 28 * 0.4 + 0.1 * 28], pos = t < CATCH ? [lerp(top[0], hand[0] + 2, u), lerp(top[1], hand[1] - 3, u * u)] : [hand[0] + 2, hand[1] - 3], r = 3 * (1 - seg(t, 3.85, 4.05) * 0.6); prop(p, pos[0] - 6, pos[1] - 7, 12, 12, g => apple(g, pos[0], pos[1], r)); if (t > 3.85) sparkle(p, pos[0], pos[1], 4, W, LEAF[4], 0.9) }
    // a burst of leaves at every growth spurt, a whirl of them when the tree scatters
    STAGES.forEach((at, j) => { const a = t - at; if (a > 0 && a < 0.6) { p.glow(TX, -[8, 24, 44, 62][j], 20 + j * 8, LEAF[4], 0.4 * (1 - a / 0.6)); for (let i = 0; i < 4 + j * 2; i++) { const R = rng(j * 20 + i), ang = R.next() * TAU, v = R.range(30, 60); p.rect(TX + Math.cos(ang) * v * a, -[8, 24, 44, 62][j] + Math.sin(ang) * v * a + 60 * a * a, 2, 1, LEAF[3 + (i % 2)]) } } })
    dust(p, TX, 0, t - 0.75, { n: 4, size: 0.5 })
    const pa = t - POOF
    if (pa > 0 && pa < 0.8) { p.glow(TX, -60, 36, LEAF[3], 0.3 * (1 - pa / 0.8)); prop(p, TX - 70, -130, 140, 134, g => { for (let i = 0; i < 26; i++) { const R = rng(400 + i), ang = R.next() * TAU, v = R.range(40, 90), lx = TX + Math.cos(ang) * v * pa + Math.sin(pa * 8 + i) * 4, ly = -62 + Math.sin(ang) * v * pa * 0.8 + 50 * pa * pa; rot(g, lx, ly, 4, i + pa * 12, (q, w) => (q * q / 7 + w * w / 2 < 1 ? s3(i % 4 ? LEAF : AUTUMN, 3.6 - w * 0.6) : 0)) } }); if (pa > 0.1) for (let i = 0; i < 5; i++) sparkle(p, TX + Math.cos(i * 1.3) * 30 * pa * 2, -62 + Math.sin(i * 1.3) * 24 * pa * 2, 3, W, LEAF[4], 1 - pa / 0.8) }
    for (let i = 0; i < 5; i++) { const R = rng(500 + i), born = 2.6 + R.range(0, 0.8), u = (t - born) / 1.2; if (u > 0 && u < 1 && born + 1.2 * u < POOF + 0.4) p.rect(TX + R.range(-26, 26) + Math.sin(u * 7 + i) * 6, -70 + u * 70, 2, 1, LEAF[3]) }
  },
}

const VINE = ramp(['#0a2410', '#143e1a', '#21602a', '#358a38', '#5ab84a', '#a0e070'])
// one vine from a root, `len` long, curling by `bend` (radians spread along it); returns the tip
function vine(g, rx, len, bend, sway, seedN) {
  const n = 14, pts = [[rx, 1]]; let a = -Math.PI / 2, x = rx, y = 1
  for (let j = 1; j <= n; j++) { const s = j / n; a = -Math.PI / 2 + bend * s ** 1.6 + Math.sin(s * 5 + sway) * 0.12; x += Math.cos(a) * len / n; y += Math.sin(a) * len / n; pts.push([x, y]) }
  g.tube(pts, u => lerp(4.2, 1, u), (u, d) => s3(VINE, 4.2 - d * 2.2 - u * 0.6))
  for (let j = 2; j < n; j += 2) { const [px, py] = pts[j], [qx, qy] = pts[j + 1], nx = -(qy - py), ny = qx - px, L = Math.hypot(nx, ny) || 1, sd = j % 4 ? 1 : -1, r = lerp(3.4, 1, j / n) + 1
    if (len > 14) g.ellipse(px + nx / L * sd * (r + 2), py + ny / L * sd * (r + 2), 2.6, 1.5, (u, v) => s3(VINE, 4.4 - u * 0.5 - v)); g.set(px - nx / L * sd * r, py - ny / L * sd * r, H('#e8e0b0')) }
  return pts[n]
}
export const vineWhip = {
  id: 'nature/vine-whip', name: 'Vine whip', ...STAGE, duration: 2.8, scene: 'meadow',
  desc: 'A sweep of the arm: thorned vines burst from the ground under the rival, lash it twice and sink back into the earth.',
  tags: ['vines', 'nature', 'whip', 'spell'],
  cast: { default: 'elf-archer', rigs: HUMANOID }, foe: { default: 'orc' },
  shake: t => (t > 0.55 && t < 0.65 ? 1.5 : [0.92, 1.2].some(h => t > h && t < h + 0.1) ? 1.5 : 0),
  draw(p, time, x) {
    const HITS = [0.92, 1.2], t = HITS.reduce((tt, h) => hitstop(tt, h, 0.06), time), k = x.k, ax = -64, FX = 46, BURST = 0.55
    const pose = track(t, [
      [0, { nf: [8, 0], ff: [-8, 0], nh: [10, -38], fh: [-6, -40] }],
      [0.35, { nf: [10, 0], ff: [-10, 0], nh: [-4, -70], fh: [-10, -60], lean: -8, crouch: 3, mouth: 'grit', eyes: 'angry' }],
      [BURST, { nf: [12, 0], ff: [-10, 0], nh: [26, -26], fh: [-12, -44], lean: 14, crouch: 7, mouth: 'open', eyes: 'angry' }],
      [0.85, { nf: [12, 0], ff: [-10, 0], nh: [24, -54], fh: [-12, -46], lean: 8, crouch: 4, mouth: 'grit', eyes: 'angry' }],
      [1.15, { nf: [12, 0], ff: [-10, 0], nh: [26, -30], fh: [-12, -44], lean: 12, crouch: 6, mouth: 'open', eyes: 'angry' }],
      [1.8, { nf: [8, 0], ff: [-8, 0], nh: [12, -42], fh: [-4, -44], lean: 2, mouth: 'smile' }], [2.8, { nf: [8, 0], ff: [-8, 0], nh: [10, -38], fh: [-6, -40] }],
    ])
    const last = Math.max(-9, ...HITS.filter(h => t >= h)), a = t - last
    const fpose = a > 8 ? { x: FX, nh: [8, -40], fh: [-6, -42], nf: [7, 0], ff: [-7, 0], lean: 2 + Math.sin(t * 6) * 1.5, eyes: t > BURST ? 'open' : 'open', mouth: t > BURST ? 'open' : 'flat' }
      : { x: FX + 10 * ease.outCubic(clamp((t - HITS[0]) / 0.4)) * (1 - sm(1.8, 2.5, t)), flash: a < 0.06 ? 1 : 0, eyes: t < 2.0 ? 'hurt' : 'open', mouth: t < 2.0 ? 'open' : 'flat', lean: -14 * (1 - sm(1.5, 2.1, t)), nh: [-6, -54], fh: [-14, -50], nf: [12, 0], ff: [-4, 0], crouch: 3 * (1 - sm(1.5, 2.1, t)), lift: a < 0.25 ? Math.sin(a / 0.25 * Math.PI) * 6 : 0 }
    // rune glow and cracks under the rival before the burst
    const charge = sm(0.25, BURST, t) * (1 - sm(BURST, BURST + 0.2, t)), fx = fpose.x
    if (charge > 0) { oval(p, FX, 2, 24 * charge + 4, 4 * charge + 1, VINE[5]); oval(p, FX, 2, 18 * charge + 2, 3 * charge + 1, VINE[4], 0.4); p.glow(FX, 0, 34, VINE[4], 0.35 * charge) }
    x.shadow(fx, 0, 17 * 1.22, fpose.lift ?? 0); x.shadow(ax, 0, 13 * k)
    x.foe(fpose)
    // the vines: burst up, curl back, lash, then sink
    const grow = ease.outBack(seg(t, BURST, BURST + 0.25)) * (1 - ease.inQuad(seg(t, 1.5, 1.9))), lashes = HITS.map(h => Math.exp(-((t - h + 0.06) ** 2) * 45))
    if (grow > 0.02) prop(p, FX - 80, -130, 160, 136, g => {
      vine(g, FX - 30, 84 * grow, 2.6 * lashes[0] - 0.7 * (1 - lashes[0]), t * 3, 1)
      vine(g, FX + 28, 74 * grow, -2.6 * lashes[1] + 0.7 * (1 - lashes[1]), t * 3 + 2, 2)
      vine(g, FX - 10, 44 * grow, 0.3 * Math.sin(t * 4), t * 3 + 4, 3)
    })
    actor(p, x, { ...pose, x: ax, face: 1 })
    if (t > 0.3 && t < 1.4) { const h = handAt(x, { ...pose, x: ax }); p.glow(h[0], h[1], 12, VINE[4], 0.5); p.px(h[0], h[1], W) }
    // earth thrown up by the burst and by the vines sinking back
    for (const [at, n, sd] of [[BURST, 14, 1], [1.55, 8, 2]]) for (let i = 0; i < n; i++) { const R = rng(i + sd * 40), ang = R.range(-Math.PI + 0.4, -0.4), v = R.range(40, 120), q = time - at, life = 0.6; if (q > 0 && q < life) p.rect(FX + R.range(-28, 28) + Math.cos(ang) * v * q * 0.5, Math.min(-1, Math.sin(ang) * v * q + 300 * q * q), 2, 2, ramp(['#4a2a14', '#6e4224', '#8a5a34'])[i % 3]) }
    dust(p, FX, 0, time - BURST, { n: 8, size: 1.1 }); dust(p, FX, 0, time - 1.55, { n: 5, size: 0.8, seed: 8 })
    HITS.forEach((h, i) => { impact(p, x.sw, FX + [-4, 6][i], -46 + i * 8, time - h, { size: 0.8, seed: 6 + i, n: 10, ramp: ['#ffffff', '#e0ffd0', '#a0e070', '#5ab84a', '#21602a'].map(C) }); pop(p, ['9', '12'][i], FX + 4 + i * 6, -96 - i * 6, time - h - 0.03, C(i ? '#ff8a3a' : '#ffe066')) })
  },
}
