// Batch 5, part 2: a grenade behind sandbags, a string of firecrackers, a TNT mine cart, a page turn and a glitch cut.
// Props are drawn into grids and wrapped in the cast's per-side outline; light from the top-left; soft light only additive.
import { C, W, track, impact, dust, sm, seg, ease, clamp, lerp, TAU, P, rng, sparkle, FIRE_RAMP } from './_fx.js'
import { Grid, firePuff, tongue } from '../vendor/pixelfx/critters-lib.js'
import { mix, createFrame, painterFor } from '../vendor/pixelfx/index.js'
import { ramp, s3, block, ball, limb, outlineFn, INK } from '../cast/kit.js'
import { joints, POSE, drawCharacter, character, shadowUnder } from '../cast/index.js'
import { SCENES } from '../scenes.js'
import { stride } from './movement.js'

const STAGE = { size: [256, 160], origin: [128, 140], fps: 30, loop: true }
const HUMANOID = ['S', 'M', 'L']
const REST = { nf: [7, 0], ff: [-7, 0], nh: [8, -38], fh: [-6, -40], lean: 0, crouch: 0, tilt: 0, lift: 0, weapon: 0, eyes: 'open', mouth: 'smile', look: [0.4, 0] }
const WOOD = ramp(['#22120a', '#42240f', '#64381a', '#8a5226', '#b07434', '#d49a52'])
const IRON = ramp(['#121018', '#22202c', '#363442', '#52505f', '#767688', '#a6a8b8'])
const STONE = ramp(['#1e1a28', '#3a3648', '#5a566c', '#868298', '#b8b4c8', '#dcd8e8'])
const BURLAP = ramp(['#3a2a14', '#5e4422', '#866434', '#ab8a4e', '#cdb072', '#e8d4a0'])
const OLIVE = ramp(['#141c0c', '#26341a', '#3e5228', '#5a7238', '#82984e', '#b4c47a'])
const RED = ramp(['#2e0608', '#5a0c12', '#8e1620', '#c42a2a', '#ee5a4a', '#ffa08a'])
const GOLD = ramp(['#5a2a10', '#a8601a', '#e8a01a', '#ffd23a', '#fff0a0', '#ffffff'])
const DIRT = ['#2b2218', '#4f3f2c', '#6e5a40', '#927a58', '#b89f78'].map(C)
const SMK = ['#1c1820', '#2c2832', '#433d4a', '#5e5666', '#7e7686'].map(C)
const SOFTOL = mix(INK, C('#6a5a7a'), 0.45), BLACK = C('#07060c')

// ---------- helpers
// Secondary-motion clock (tails, capes) that repeats with the loop, and a whole number of breaths per loop.
const lt = x => 8 * Math.sin((TAU * x.t) / x.D)
const breath = (t, D) => Math.sin(t * TAU * Math.max(1, Math.round(6 * D / TAU)) / D)
// World position of a joint of the cast in a pose.
function at(x, pose, key, spec = x.spec) { const Q = { ...POSE, ...pose }, q = joints(spec, Q)[key]; return [Q.x + (Q.face < 0 ? -1 : 1) * q[0], Q.y - Q.lift + q[1]] }
// The cast without its own weapon and shield, for pieces where the thing in hand is this piece's prop.
const bareSpec = spec => ({ ...spec, weapon: null, ...(spec.id === 'frog-knight' ? { back: null } : {}) })
const bare = (p, x, pose) => drawCharacter(p, bareSpec(x.spec), { t: lt(x), ...pose })
// A prop drawn into a grid, wrapped in the cast's per-side outline, then put down.
function prop(p, fn, x0 = -136, y0 = -160, w = 272, h = 184) { const g = new Grid(x0, y0, w, h); fn(g); g.outline(outlineFn(SOFTOL)); g.draw(p); return g }
const slab = (g, cx, cy, rx, ry, R, n = 6, b = R.length - 1.6) => block(g, cx, cy, rx, ry, n, (u, v) => s3(R, b - u * 0.9 - v * 1.3))
// Solid smoke puff lit top-left, warmed by fire early on.
function puff(p, x, y, r, warm = 0) {
  if (r < 0.8) return
  const c = i => (warm > 0 ? mix(SMK[i], C('#ff8a2a'), warm * 0.4) : SMK[i])
  p.circle(x, y, r, c(1)); p.circle(x - r * 0.2, y - r * 0.25, r * 0.74, c(2)); if (r > 2.5) p.circle(x - r * 0.38, y - r * 0.42, r * 0.36, c(3))
}
// Ground blast a seconds old at (x, y), scale s: white flash, fireball, ring, rolling smoke that clears by `life`.
function blast(p, sw, x, y, a, s = 1, seed = 1, life = 1.6) {
  if (a < 0 || a > life + 0.4) return
  for (let i = 0; i < 12; i++) {
    const R = rng(seed * 31 + i), b = 0.05 + R.range(0, 0.15), l = R.range(0.75, 1) * life, u = (a - b) / l
    if (u <= 0 || u >= 1) continue
    const r = (7 + R.range(0, 5)) * s * Math.min(1, u * 5) * (1 - u * u), px = x + R.range(-10, 10) * s * (1 + u) + Math.sin(u * 5 + i) * 2, py = y - (8 + u * R.range(30, 54) + (i % 3) * 5) * s
    puff(p, px, py, r, 1 - clamp(u * 3))
  }
  for (let i = 0; i < 14; i++) {
    const R = rng(seed * 17 + i), ang = R.next() * TAU, v = R.range(5, 20) * s, l = R.range(0.3, 0.6), u = a / l
    if (u >= 1) continue
    const e = ease.outCubic(Math.min(1, a * 6))
    firePuff(p, x + Math.cos(ang) * v * e, y - 9 * s + Math.sin(ang) * v * 0.7 * e - a * 30 * s, 1 - u, (6 + R.range(0, 6)) * s, i * 0.37, FIRE_RAMP)
  }
  if (a < 0.07) { p.circle(x, y - 8 * s, (7 + a * 160) * s, W); p.glow(x, y - 8 * s, 90 * s, C('#fff6c0'), 0.9) }
  if (a < 0.28) p.ring(x, y - 6 * s, (8 + a * 170) * s, Math.max(1, 3 * (1 - a / 0.28)), C(a < 0.1 ? '#ffffff' : '#ffe0a0'))
  for (let i = 0; i < 14; i++) { const R = rng(seed * 7 + i), ang = -Math.PI / 2 + R.range(-1.4, 1.4), v = R.range(70, 180) * s, l = R.range(0.35, 0.8); sw.add(P.EMBER, x + Math.cos(ang) * v * a, y - 8 + Math.sin(ang) * v * a + 260 * a * a, Math.cos(ang) * v, Math.sin(ang) * v + 520 * a, a, l, 0, 1) }
  p.glow(x, y - 14 * s, 70 * s, C('#ff8a2a'), 0.6 * (1 - clamp(a / 0.9)))
}
// A lit clod or rock chip thrown from (x, y) a seconds ago: arcs, lands on y = floor, rests, blinks out at `gone`.
function clod(p, x, y, a, R, cols, { vx = [-90, 90], vy = [-230, -110], g = 520, gone = 2, sz = 2, floor = 0 } = {}) {
  if (a < 0 || a > gone) return
  const ux = R.range(...vx), uy = R.range(...vy), tl = (-uy + Math.sqrt(uy * uy + 2 * g * (floor - y))) / g, tt = Math.min(a, tl)
  const px = Math.round(x + ux * tt), py = Math.round(Math.min(floor - sz, y + uy * tt + 0.5 * g * tt * tt))
  if (a > gone - 0.3 && Math.floor(a * 20) % 2) return
  p.rect(px - 1, py - 1, sz + 2, sz + 2, INK); p.rect(px, py, sz, sz, cols[1]); p.rect(px, py, sz - 1 || 1, 1, cols[2])
}

// ---------- explosions
// A pineapple grenade at (cx, cy): ridged olive body, steel lever and fuse cap; pin says whether the ring is still in.
function grenade(g, cx, cy, pin = true) {
  block(g, cx, cy, 3.5, 4.5, 2.2, (u, v) => s3(OLIVE, 4.2 - u * 1.2 - v * 1.4 - ((Math.floor(cy + v * 4.5 + 9) % 3) === 0 ? 1 : 0) - ((Math.floor(cx + u * 3.5 + 9) % 3) === 0 ? 0.6 : 0)))
  slab(g, cx, cy - 5.5, 1.8, 1.4, IRON, 3); g.line(cx + 1, cy - 6, cx + 3, cy - 2, IRON[4])
  if (pin) { g.ellipse(cx - 3, cy - 6, 2, 2, GOLD[3]); g.ellipse(cx - 3, cy - 6, 1, 1, 0) }
}
// A wall of burlap sandbags, three rows stacked like bricks between x0 and x1.
function sandbags(g, x0, rows = [4, 4, 3, 2]) {
  rows.forEach((n, r) => { for (let i = 0; i < n; i++) { const cx = x0 + 7 + i * 13 + (rows[0] - n) * 6.5 + (r % 2) * 1.5, cy = -4 - r * 7.5; block(g, cx, cy, 7, 4.6, 2.6, (u, v) => s3(BURLAP, 4.3 - u * 1.1 - v * 1.6 - (Math.abs(u) > 0.82 ? 0.8 : 0) - (Math.abs(v + 0.1) < 0.12 && Math.abs(u) < 0.6 ? 1 : 0))) } })
}
const HUDDLE = { ...REST, crouch: 15, lean: 16, nh: [6, -54], fh: [-1, -57], nf: [9, 0], ff: [-6, 0], eyes: 'closed', mouth: 'grit' }
export const grenadeCover = {
  id: 'explosions/grenade-cover', name: 'Grenade cover', ...STAGE, duration: 5, scene: 'meadow',
  desc: 'Pulls the pin, lobs the grenade downfield and dives behind a sandbag wall; the blast throws up dirt that rains down on the cover. Peeks, gets up, grabs the next one.',
  tags: ['grenade', 'explosion', 'cover', 'sandbags', 'dive', 'blast', 'dirt'],
  cast: { default: 'brawler', rigs: HUMANOID },
  shake: t => (t > 2.2 && t < 2.5 ? 3 : t > 2.5 && t < 2.7 ? 1 : 0),
  draw(p, t, x) {
    const k = x.k, X0 = -10, XH = -98, GX = 86, REL = 0.93, LAND = 1.5, BOOM = 2.2, a = t - BOOM
    let ax = X0, face = 1, lift = 0, ps
    if (t < 0.6) ps = track(t, [[0, { ...REST, nh: [10, -38], look: [0.5, 0.6] }], [0.3, { ...REST, nh: [10, -38], fh: [8, -40], look: [0.5, 0.6] }], [0.42, { ...REST, nh: [10, -38], fh: [8, -40], mouth: 'grit' }], [0.55, { ...REST, nh: [10, -38], fh: [-14, -46], mouth: 'grit' }]])
    else if (t < 1.2) ps = track(t, [[0.6, { ...REST, nh: [10, -38], fh: [-14, -46] }], [0.84, { ...REST, lean: -10, crouch: 3, nh: [-16, -56], fh: [14, -50], mouth: 'grit', eyes: 'angry' }], [REL, { ...REST, lean: 12, nh: [20, -60], fh: [-10, -38], mouth: 'open' }], [1.2, { ...REST, lean: 8, nh: [16, -30], fh: [-8, -36], mouth: 'o', look: [1, 0] }]])
    else if (t < 1.7) { const u = seg(t, 1.2, 1.7); ax = lerp(X0, XH, ease.inOutQuad(u)); face = -1; lift = Math.sin(u * Math.PI) * 30; ps = { ...REST, lean: 55 * Math.sin(u * Math.PI), tilt: 10 * Math.sin(u * Math.PI), crouch: 4, nh: [24, -46], fh: [20, -50], nf: [-6, -8], ff: [-14, -4], eyes: 'closed', mouth: 'open' } }
    else if (t < 3.3) { ax = XH; ps = track(t, [[1.7, { ...REST, crouch: 12, lean: 10, nh: [14, -30], fh: [10, -32] }], [1.95, HUDDLE]]); if (a > 0 && a < 0.6) ps.tilt = Math.sin(t * 60) * 2 * (1 - a / 0.6) }
    else if (t < 3.75) { ax = XH; ps = track(t, [[3.3, HUDDLE], [3.55, { ...REST, crouch: 2, lean: 6, nh: [12, -30], look: [1, -0.2], eyes: 'open', mouth: 'flat' }], [3.75, { ...REST, look: [1, 0] }]]) }
    else if (t < 4.5) { const u = seg(t, 3.75, 4.5); ax = lerp(XH, X0, ease.inOutSine(u)); ps = { ...REST, ...stride((u * 2) % 1, false), mouth: 'smile' } }
    else ps = track(t, [[4.5, REST], [4.68, { ...REST, nh: [6, -24], look: [0.3, 1] }], [4.95, { ...REST, nh: [10, -38], look: [0.5, 0.6] }]])
    Object.assign(ps, { x: ax, face, lift })
    // crater left where it went off, fading out before the loop closes
    if (a > 0) { const u = 1 - sm(1.8, 2.6, a); if (u > 0.05) { p.ellipse(GX, 1, 20 * u, 3 * u + 0.5, C('#2a1a10')); p.ellipse(GX, 0, 14 * u, 1.5 * u + 0.3, C('#1a100a')) } }
    const bags = () => prop(p, g => sandbags(g, -74), -78, -40, 64, 44), hide = t > 1.66 && t < 3.75
    if (!hide) bags()
    // the grenade: in hand, in flight, then bouncing to a stop downfield
    const hand = at(x, ps, 'nh'), inHand = t < REL || t > 4.62
    let gp = null
    if (inHand) gp = hand
    else if (t < LAND) { const u = seg(t, REL, LAND); gp = [lerp(hand[0], GX - 8, u), lerp(-60 * k, -5, u) - Math.sin(u * Math.PI) * 46] }
    else if (t < BOOM) { const u = seg(t, LAND, LAND + 0.4); gp = [lerp(GX - 8, GX, ease.outCubic(u)), -5 - Math.abs(Math.sin(u * Math.PI * 2)) * 6 * (1 - u)] }
    const nade = () => prop(p, g => grenade(g, gp[0], gp[1] - (inHand ? 3 : 0), t < 0.5 || t > 4.62), gp[0] - 10, gp[1] - 15, 20, 22)
    if (gp && !inHand) { x.shadow(gp[0], 0, 4, -gp[1]); nade() }
    if (t > LAND && t < BOOM && Math.floor(t * 12) % 2) p.glow(GX, -9, 8, C('#ff5a3a'), 0.5)
    // the pin and ring flicked off, spinning to the grass
    if (t > 0.5 && t < 2) { const a2 = t - 0.5, [px0, py0] = at(x, { ...ps, x: X0, face: 1 }, 'fh'), q = Math.min(a2, 0.45); const qx = px0 - 50 * q, qy = Math.min(-2, -46 * k + -120 * q + 520 * q * q); p.ring(qx, qy, 2, 1, GOLD[3]); p.px(qx + 2, qy, IRON[5]) }
    x.shadow(ax, 0, 13 * k, lift)
    bare(p, x, ps)
    if (gp && inHand) nade()
    if (hide) bags()
    dust(p, XH, 0, t - 1.7, { n: 8, dir: -1, seed: 9 })
    // dirt thrown up by the blast: clods on long arcs, many over the wall onto the hero's side
    for (let i = 0; i < 26; i++) clod(p, GX, -4, a, rng(70 + i), i % 4 ? [DIRT[0], DIRT[2], DIRT[3]] : [DIRT[1], DIRT[3], DIRT[4]], { vx: [-190, 70], vy: [-300, -150], gone: 1.7, sz: 2 + (i % 3 === 0) })
    // fine dirt still sprinkling down out of the sky
    if (a > 0.5 && a < 1.8) for (let i = 0; i < 30; i++) { const R = rng(300 + i), s = a - 0.5 - R.range(0, 0.6); if (s < 0) continue; const fx = R.range(-125, 110), fy = -150 + s * R.range(90, 140); if (fy < -2) p.px(fx + Math.sin(s * 6 + i) * 1.5, fy, DIRT[i % 2 ? 3 : 2]) }
    blast(p, x.sw, GX, 0, a, 1.4, 3, 1.8)
    if (a > 0 && a < 0.5) for (let i = 0; i < 3; i++) dust(p, -40 - i * 12, -24 + i * 6, a - 0.25 - i * 0.05, { n: 4, size: 0.7, seed: 40 + i })
  },
}

// One red paper bit from a pop at (x, y), a seconds old: flung out, then flutters down and rests on the street.
function paper(p, x, y, a, R, gust = 0) {
  if (a < 0) return
  const ang = R.next() * TAU, v = R.range(50, 130), dx = Math.cos(ang) * v * (1 - Math.exp(-5 * a)) / 5, dy = Math.sin(ang) * v * (1 - Math.exp(-5 * a)) / 5
  const rest = R.range(1, 7), px = x + dx + Math.sin(a * R.range(5, 9) + R.next() * 6) * 3 + gust * R.range(0.7, 1.3), py = Math.min(rest, y + dy + 30 * a)
  if (px > 132) return
  const f = py >= rest ? 0 : Math.floor(a * 14 + R.next() * 4) % 3, c = R.next() < 0.75 ? RED : GOLD
  if (f === 0) { p.rect(px, py, 3, 2, c[2]); p.rect(px, py, 2, 1, c[4]) } else if (f === 1) { p.rect(px, py, 1, 3, c[3]); p.px(px, py, c[4]) } else p.rect(px, py, 2, 1, c[2])
}
// Where cracker i of n hangs, and its tilt (the braid alternates left and right down the cord).
const crackerAt = (i, top, sway) => { const y = top + 6 + i * 6, sx = sway * (i + 1) * 0.35; return [sx, y, i % 2 ? 1 : -1] }
export const firecrackerString = {
  id: 'explosions/firecracker-string', name: 'Firecracker string', ...STAGE, duration: 4.8, scene: 'plaza',
  desc: 'Touches a glowing incense stick to a hanging string of red firecrackers and hops back with ears covered: they pop one by one up the cord in white flashes, spraying red paper that flutters down. A gust clears the street and a fresh string unrolls.',
  tags: ['firecracker', 'festival', 'new-year', 'pop', 'explosion', 'paper', 'string'],
  cast: { default: 'fox-courier', rigs: HUMANOID },
  shake: t => (t > 1.05 && t < 2.2 ? (Math.floor(t * 30) % 3 === 0 ? 1 : 0) : 0),
  draw(p, t, x) {
    const k = x.k, PX = 62, TOP = -100, N = 11, LIT = 0.62, P0 = 1.05, DT = 0.1, D = this.duration, f = Math.floor(t * 30)
    const popAt = i => P0 + 0.3 + i * DT, NEWS = 3.55, unroll = ease.outCubic(seg(t, NEWS, NEWS + 0.5)), gust = 260 * ease.inQuad(seg(t, 3.7, 4.5))
    // a festival gate: two red posts, a beam with gold trim under a little tiled roof, a lantern at each end
    prop(p, g => {
      for (const gx of [PX - 30, PX + 30]) { slab(g, gx, (TOP + 2) / 2, 2.6, -(TOP + 2) / 2, RED, 4); slab(g, gx, -3, 5, 3, STONE, 4) }
      slab(g, PX, TOP - 1, 36, 2.6, RED, 6); g.line(PX - 34, TOP + 1, PX + 34, TOP + 1, GOLD[3])
      block(g, PX, TOP - 6, 42, 3.4, 4, (u, v) => s3(ramp(['#141a2a', '#22304a', '#34486a', '#4e6a90', '#7898c0']), 3.8 - u * 0.8 - v * 1.4 - ((Math.floor(PX + u * 42 + 99) % 4) === 0 ? 1 : 0)))
      for (const lx of [PX - 30, PX + 30]) { g.line(lx, TOP + 2, lx, TOP + 6, GOLD[2]); ball(g, lx, TOP + 11, 4.5, 5, RED); g.line(lx - 2, TOP + 11, lx + 2, TOP + 11, GOLD[3]); g.line(lx, TOP + 16, lx, TOP + 19, GOLD[3]) }
    }, PX - 46, TOP - 12, 92, -TOP + 14)
    for (const lx of [PX - 30, PX + 30]) p.glow(lx, TOP + 11, 14, C('#ff6a3a'), 0.35)
    // the cord sways from each pop
    let sway = 0; for (let i = 0; i < N; i++) { const a = t - popAt(i); if (a > 0 && a < 1.2) sway += Math.sin(a * 22) * Math.exp(-a * 4) * 1.6 }
    sway += Math.sin(t * TAU * 2 / D) * 0.5
    const len = t > NEWS ? N * unroll : N, gone = i => t > popAt(i) && t < NEWS
    const bot = TOP + 6 + Math.max(0, len - 1) * 6 + 5
    p.line(PX, TOP + 2, PX + sway * (len + 1) * 0.35, bot, C('#e8c070'))
    // crackers: red tubes with gold collars, braided out from the cord, the bottom one first
    prop(p, g => { for (let i = 0; i < N; i++) { if (gone(i) || i >= len) continue; const [sx, cy, sd] = crackerAt(N - 1 - i, TOP, sway); const cx = PX + sx; g.line(cx, cy, cx + sd * 2, cy + 1, C('#e8c070')); limb(g, [cx + sd * 2, cy - 2], [cx + sd * 6, cy + 2], 1.6, 1.6, RED); g.set(Math.round(cx + sd * 4), cy, GOLD[3]) } }, PX - 12, TOP - 2, 24, 80)
    // the bottom fuse, burning up to the first cracker
    const fz = clamp((t - LIT) / (popAt(0) - LIT)), fuseL = 6
    if (t < popAt(0) || t > NEWS + 0.5) { const bx = PX + sway * (len + 1) * 0.35; p.line(bx, bot, bx + 1, bot + fuseL * (t > LIT && t < NEWS ? 1 - fz : 1), C('#d8c8a0')); if (t > LIT && t < popAt(0)) { const sy = bot + fuseL * (1 - fz); sparkle(p, bx + 1, sy, 2 + (f % 2), W, C('#ffb02c'), 0.8); p.glow(bx, sy, 10, C('#ffb02c'), 0.6); for (let j = 0; j < 2; j++) { const R = rng(f * 2 + j); x.sw.add(P.SPARK, bx, sy, R.range(-40, 40), R.range(-50, 10), 0.02, 0.18, 0, 1) } } }
    // the performer: reach with the incense stick, hop back, ears covered through the pops, cheer, stroll back
    const XA = PX - 13 - 24 * k, XB = -50
    let ax = XA, ps, lift = 0
    if (t < LIT + 0.12) ps = track(t, [[0, { ...REST, nh: [12, -36], look: [1, -0.3] }], [0.4, { ...REST, lean: 12, crouch: 3, nh: [24, -26], look: [1, 0.3], mouth: 'flat' }], [LIT + 0.12, { ...REST, lean: 12, crouch: 3, nh: [24, -26], mouth: 'o', look: [1, 0.3] }]])
    else if (t < 1.1) { const u = seg(t, LIT + 0.12, 1.1); ax = lerp(XA, XB, ease.outQuad(u)); lift = Math.sin(u * Math.PI) * 10; ps = { ...REST, lean: -8, nh: [10, -48], fh: [2, -50], nf: [4, -4], ff: [-10, -2], eyes: 'open', mouth: 'open' } }
    else if (t < 2.5) { ax = XB; const b = t > P0 && t < 2.6 ? Math.sin(t * 40) * 0.6 : 0; ps = { ...REST, crouch: 4 + b, lean: -3, nh: [3, -56], fh: [-3, -57], eyes: 'happy', mouth: 'grit', tilt: b } }
    else if (t < 3.2) { ax = XB; const u = seg(t, 2.6, 3.0); lift = Math.max(0, Math.sin(u * Math.PI)) * 12; ps = track(t, [[2.5, { ...REST, crouch: 4, nh: [3, -56], fh: [-3, -57], eyes: 'happy' }], [2.65, { ...REST, nh: [12, -80], fh: [-8, -80], eyes: 'happy', mouth: 'open' }], [3.0, { ...REST, nh: [12, -80], fh: [-8, -80], eyes: 'happy', mouth: 'open' }], [3.2, { ...REST, nh: [12, -36] }]]) }
    else if (t < 4.2) { const u = seg(t, 3.4, 4.2); ax = lerp(XB, XA, ease.inOutSine(u)); ps = u > 0 && u < 1 ? { ...REST, ...stride((u * 2) % 1, false), nh: [12, -36] } : { ...REST, nh: [12, -36], look: [1, -0.4] } }
    else ps = { ...REST, nh: [12, -36], look: [1, -0.3] }
    Object.assign(ps, { x: ax, face: 1, lift })
    x.shadow(ax, 0, 13 * k, lift)
    bare(p, x, ps)
    // the incense stick in hand, a glowing tip with a curl of smoke
    const [hx, hy] = at(x, ps, 'nh'), cov = t > 1.1 && t < 3.2
    if (!cov) { const tx = hx + 12, ty = hy - 5; p.line(hx - 2, hy + 1, tx, ty, WOOD[2]); p.line(hx - 2, hy, tx, ty - 1, WOOD[4]); p.px(tx, ty, C('#ffd23a')); p.px(tx + 1, ty - 1, C('#ff6a2a')); p.glow(tx, ty, 8, C('#ff8a2a'), 0.5); for (let j = 0; j < 4; j++) { const s = (t * 0.8 + j / 4) % 1; p.px(tx + Math.sin(s * 9 + j) * 2, ty - 2 - s * 14, SMK[3 + (s < 0.5)]) } }
    // each pop: white star, a ring of light, a puff of smoke and a spray of paper
    for (let i = 0; i < N; i++) {
      const a = t - popAt(i), [sx, cy, sd] = crackerAt(N - 1 - i, TOP, 0), cx = PX + sx + sd * 4
      if (a > 0 && a < 0.07) { sparkle(p, cx, cy, 7, W, C('#fff0a0'), 0.9); p.disc(cx, cy, 3, W); p.glow(cx, cy, 30, C('#fff0c0'), 0.7) }
      if (a > 0 && a < 0.18) p.ring(cx, cy, 3 + a * 60, 1, C(a < 0.08 ? '#ffffff' : '#ffd27a'))
      if (a > 0 && a < 0.04) for (let j = 0; j < 5; j++) { const R = rng(i * 7 + j + 90), an = R.next() * TAU, v = R.range(60, 140); x.sw.add(P.SPARK, cx, cy, Math.cos(an) * v, Math.sin(an) * v, 0, R.range(0.15, 0.3), 0, 1) }
      if (a > 0.03 && a < 1.4) { const u = a / 1.4; puff(p, cx + Math.sin(a * 3 + i) * 3 + u * 10, cy - u * 22, (2.5 + u * 5) * (1 - u * u), 1 - clamp(a * 5)) }
      for (let j = 0; j < 10; j++) paper(p, cx, cy, a, rng(i * 17 + j + 1), gust)
    }
    if (t > P0 + 0.3 && t < popAt(N - 1) + 0.1) p.glow(PX, -60, 50, C('#ff7a3a'), 0.25)
  },
}

// Side-view rails on wooden sleepers from x0 to x1.
function rails(g, x0, x1) {
  for (let sx = x0 + 3; sx < x1 - 3; sx += 11) slab(g, sx, 0.5, 3.5, 2, WOOD, 4)
  g.shade(x0, -4, x1, -2, (qx, qy) => (qy < -3 ? IRON[5] : qy < -2 ? IRON[4] : IRON[2]))
}
// A mine cart at (cx, 0): iron tub wider at the top, riveted bands, two spoked wheels; full of TNT sticks.
function cart(g, cx, spin, full = true) {
  if (full) for (let i = 0; i < 6; i++) { const sx = cx - 11 + i * 4.4, top = -27 - (i % 2) * 3; limb(g, [sx, top + 8], [sx, top], 2, 2, RED); g.set(Math.round(sx - 1), Math.round(top), RED[5]) }
  g.shade(cx - 16, -22, cx + 16, -7, (qx, qy) => { const v = (qy + 22) / 15, hw = 16 - v * 3, u = (qx - cx) / hw; if (Math.abs(u) > 1) return 0; const band = Math.abs(qx - cx + 9) < 1 || Math.abs(qx - cx - 9) < 1; return s3(IRON, 4 - u * 1.4 - v * 1.6 + (band ? 1 : 0) + (qy < -20 ? 1.2 : 0)) })
  for (const rx of [-9, 9]) for (const ry of [-17, -11]) g.set(cx + rx, ry, IRON[5])
  for (const wx of [-9, 9]) { ball(g, cx + wx, -5, 4.5, 4.5, IRON); for (let s = 0; s < 2; s++) { const an = spin + s * Math.PI / 2; g.line(cx + wx - Math.cos(an) * 3, -5 - Math.sin(an) * 3, cx + wx + Math.cos(an) * 3, -5 + Math.sin(an) * 3, IRON[1]) } g.set(cx + wx, -5, IRON[5]) }
}
// The rock face: a dark mass with a ragged edge and lit boulders set in it; everything within `hole` of (hx, hy) is blown away.
const ROCK = ramp(['#0e0a0e', '#1e1618', '#32262a', '#4a3a34', '#665242', '#866e54'])
function rockFace(g, x0, hx, hy, hole) {
  const gone = (qx, qy, m = 0) => hole > 0 && Math.hypot(qx - hx, (qy - hy) * 1.2) < hole + m
  g.shade(x0 - 8, -150, 136, -1, (qx, qy) => { const e = x0 + Math.sin(qy * 0.13) * 4 + Math.sin(qy * 0.31 + 2) * 3; if (qx < e || gone(qx, qy)) return 0; return gone(qx, qy, 3) ? ROCK[0] : s3(ROCK, 2.2 - (qx - e < 3 ? -0.8 : 0) - ((qx * 7 + qy * 13) % 23 === 0 ? 1 : 0)) })
  for (let i = 0; i < 40; i++) { const R = rng(500 + i), cx = x0 + 6 + (i % 5) * 12 + R.range(-3, 3) + (Math.floor(i / 5) % 2) * 6, cy = -7 - Math.floor(i / 5) * 18 + R.range(-3, 3), r = R.range(5, 8); if (gone(cx, cy, r * 0.6)) continue; block(g, cx, cy, r, r * 0.75, 2.4, (u, v, d) => s3(ROCK, 4.3 - u * 1.1 - v * 1.5 - d * 0.7)) }
}
export const mineCartTnt = {
  id: 'explosions/mine-cart-tnt', name: 'Mine cart TNT', ...STAGE, duration: 5.4, scene: 'dungeon',
  desc: 'Lights the fuse on a mine cart heaped with TNT and shoves it down the rails; it rattles into the rock face and blows it open onto a glittering gold seam. A lone wheel rolls back past the cheering miner.',
  tags: ['mine-cart', 'tnt', 'mine', 'rails', 'explosion', 'cave', 'gold'],
  cast: { default: 'dwarf-smith', rigs: HUMANOID },
  shake: t => (t > 2.05 && t < 2.45 ? 4 : t > 2.45 && t < 2.75 ? 1 : 0),
  draw(p, tt, x) {
    const t = tt > 4.85 ? 0 : tt
    const k = x.k, WX = 74, HX = 92, HY = -26, LIT = 0.35, GO = 1.25, HIT = 2.05, a = t - HIT, f = Math.floor(t * 30)
    // cart travel: pushed, then rolling free and gathering speed into the wall
    const C0 = -70, C1 = -16, C2 = WX - 14
    const cx = t < 0.45 ? C0 : t < GO ? lerp(C0, C1, ease.inQuad(seg(t, 0.45, GO))) : t < HIT ? lerp(C1, C2, ease.inQuad(seg(t, GO, HIT)) * 0.6 + seg(t, GO, HIT) * 0.4) : C2
    const hole = a > 0 ? 30 * ease.outCubic(clamp(a / 0.15)) : 0
    // the blown-open seam behind the rock: a dark gallery shot with gold
    if (hole > 0) {
      prop(p, g => { block(g, HX, HY, hole * 0.95, hole * 0.8, 2, (u, v, d) => s3(ramp(['#08060c', '#140e16', '#24180e', '#3a2810']), 2.6 - d * 2.2 - v * 0.6)); for (let i = 0; i < 9; i++) { const R = rng(40 + i), gx = HX + R.range(-16, 16), gy = HY + R.range(-14, 14); if (Math.hypot(gx - HX, (gy - HY) * 1.2) < hole - 4) ball(g, gx, gy, 2.5, 2, GOLD) } }, HX - 34, HY - 30, 68, 60)
      p.glow(HX, HY, 46, C('#ffb02c'), 0.45 * sm(0.3, 1.2, a)); for (let i = 0; i < 5; i++) { const R = rng(60 + i), s = (t * 0.9 + R.next()) % 1; if (s < 0.3 && a > 0.6) sparkle(p, HX + R.range(-14, 14), HY + R.range(-12, 12), 3, W, GOLD[4], 0.8) }
    }
    prop(p, g => { rockFace(g, WX, HX, HY, hole); rails(g, -136, WX + 6); if (a > 0.12) for (let i = 0; i < 6; i++) { const R = rng(700 + i), r = R.range(3, 6); block(g, WX - 6 + i * 6 + R.range(-2, 2), -r * 0.7, r, r * 0.7, 2.4, (u, v, d) => s3(ROCK, 4.2 - u - v * 1.4 - d * 0.6)) } }, -140, -150, 280, 156)
    // a lantern on a timber prop by the face
    prop(p, g => { slab(g, 66, -40, 2, 40, WOOD, 4); slab(g, 66, -80, 10, 2, WOOD, 4); slab(g, 59, -71, 3, 4, IRON, 3) }, 50, -86, 32, 88)
    p.rect(58, -72, 3, 3, C('#ffd23a')); p.glow(59, -70, 34, C('#ffb02c'), 0.45 + 0.05 * Math.sin(t * 13))
    // the cart, or after the blast a wheel rolling back down the line and toppling
    if (t < HIT) { prop(p, g => cart(g, cx, -cx / 4.5), cx - 22, -36, 44, 40); if (t > 0.45) for (let i = 0; i < 2; i++) dust(p, cx - 9 + i * 18, 0, ((t * 4) % 1) * 0.5, { n: 2, size: 0.4, seed: f + i }) }
    if (t > LIT && t < HIT) { const sx = cx + 2, sy = -36 + Math.sin(t * 9); sparkle(p, sx, sy, 2 + (f % 2), W, C('#ffb02c'), 0.9); p.glow(sx, sy, 14, C('#ffb02c'), 0.6); const R = rng(f); x.sw.add(P.SPARK, sx, sy, R.range(-50, 50), R.range(-90, -20), 0.02, 0.2, 0, 1) }
    if (a > 0.1 && t < 4.4) { const u = seg(t, HIT + 0.1, 3.3), wx = lerp(C2, -20, ease.outQuad(u)), fall = sm(3.2, 3.5, t); prop(p, g => { if (fall < 0.5) { ball(g, wx, -5, 4.5, 4.5, IRON); const an = -wx / 4.5; g.line(wx - Math.cos(an) * 3, -5 - Math.sin(an) * 3, wx + Math.cos(an) * 3, -5 + Math.sin(an) * 3, IRON[1]) } else { block(g, wx, -2, 4.5, 2, 2, (uu, v) => s3(IRON, 4 - uu - v)) } }, wx - 8, -12, 16, 14) }
    // the miner: strike the fuse, lean in and push, a last shove, then ears covered; up and cheering
    let ax, ps, lift = 0
    const PUSH = { ...REST, lean: 18, crouch: 4, nh: [16, -36], fh: [14, -38], mouth: 'grit', look: [1, 0] }
    if (t < 0.45) { ax = C0 - 28 * k - 4; ps = track(t, [[0, { ...REST, nh: [16, -50], look: [1, 0.3] }], [LIT, { ...REST, lean: 6, nh: [20, -48], look: [1, 0.3], mouth: 'o' }], [0.45, PUSH]]) }
    else if (t < GO + 0.15) { ax = cx - 28 * k - 4; const u = seg(t, 0.45, GO); ps = { ...PUSH, ...stride((u * 2.5) % 1), lean: 20, nh: [16, -36], fh: [14, -38], mouth: 'grit' }; if (t > GO) Object.assign(ps, { nh: [24, -38], fh: [22, -40], lean: 26, nf: [10, 0], ff: [-16, 0] }) }
    else if (t < 3.3) { ax = C1 - 28 * k - 4; const cov = sm(GO + 0.3, GO + 0.5, t) * (1 - sm(2.9, 3.1, t)), b = a > 0 && a < 0.5 ? Math.sin(t * 60) : 0; ps = track(t, [[GO + 0.15, { ...REST, lean: 12, nh: [20, -36], fh: [16, -38] }], [GO + 0.3, { ...REST, look: [1, 0], mouth: 'o' }]]); if (cov > 0) Object.assign(ps, { crouch: 10 * cov + b, lean: -6 * cov, nh: [lerp(8, 3, cov), lerp(-38, -56, cov)], fh: [lerp(-6, -3, cov), lerp(-40, -57, cov)], eyes: cov > 0.5 ? 'closed' : 'open', mouth: 'grit', tilt: b * 2 }) }
    else { ax = C1 - 28 * k - 4; const u = seg(t, 3.4, 3.8); lift = Math.max(0, Math.sin(u * Math.PI)) * 14; ps = track(t, [[3.3, { ...REST, look: [1, -0.2], mouth: 'o' }], [3.45, { ...REST, nh: [12, -80], fh: [-8, -78], eyes: 'happy', mouth: 'open' }], [4.2, { ...REST, nh: [12, -80], fh: [-8, -78], eyes: 'happy', mouth: 'open' }], [4.6, REST]]) }
    Object.assign(ps, { x: ax, face: 1, lift })
    x.shadow(ax, 0, 13 * k, lift)
    bare(p, x, ps)
    if (t > 0.15 && t < LIT + 0.05) { const [hx, hy] = at(x, ps, 'nh'); p.line(hx, hy, hx + 4, hy - 3, C('#e8d8b0')); p.px(hx + 4, hy - 4, C('#ffd23a')); p.glow(hx + 4, hy - 4, 12, C('#ffb02c'), 0.5) }
    // the blast against the face: rocks and cart scrap thrown back down the gallery
    for (let i = 0; i < 22; i++) clod(p, HX - 6, HY, a, rng(900 + i), i % 3 ? [STONE[0], STONE[2], STONE[4]] : [IRON[0], IRON[3], IRON[5]], { vx: [-200, 20], vy: [-200, -40], gone: 2, sz: 2 + (i % 2) })
    blast(p, x.sw, WX - 2, -4, a, 1.6, 5, 1.8)
    // cut to black and back: the face and a fresh cart are set up again behind the dark
    const dk = sm(4.55, 4.85, tt) * (1 - sm(5.05, 5.35, tt))
    if (dk > 0) { const F = p.frame; for (let i = 0; i < F.color.length; i++) { F.color[i] = mix(F.color[i], BLACK, dk); F.light[i] = dk > 0.6 ? 0 : F.light[i] } }
  },
}

// ---------- transitions
// Render a whole shot (scene, then whatever draw() adds) into an offscreen frame; returns its painter.
function shot(f, piece, scene, t, D) { const q = painterFor(f); f.color.fill(0); f.light.fill(0); q.place(...piece.origin); SCENES[scene](q, piece.size[0] + 8, 148, t, D); return q }
const frames = {}
const off = (key, w, h) => frames[key] ?? (frames[key] = createFrame(w, h))
// A leafy tree standing at (x, base), lit from the top-left.
const LEAF = ramp(['#143a14', '#1e5a1e', '#2e7a26', '#4a9a32', '#7ac04a'])
function tree(p, x, base, s = 1) { prop(p, g => { limb(g, [x, base], [x - 2 * s, base - 50 * s], 5 * s, 3.5 * s, WOOD); for (const [dx, dy, r] of [[0, -64, 20], [-14, -54, 12], [14, -54, 12], [0, -82, 12]]) block(g, x + dx * s, base + dy * s, r * s, r * 0.8 * s, 2, (u, v, d) => s3(LEAF, 4.2 - u * 0.9 - v * 1.4 - d * 0.8)) }, Math.floor(x - 28 * s), Math.floor(base - 98 * s), Math.ceil(56 * s) + 1, Math.ceil(99 * s) + 1) }
const PAPER = ['#8a7a5a', '#c8b48a', '#e6d6b2', '#f4e8cc', '#fff8e8'].map(C)
// Turn a rendered shot into a book page: cream margins, an inked frame round the picture, a heading and a folio.
function page(q, head, folio) {
  const L = -128, T = -140, M = 8, B = 12
  q.rect(L, T, 256, M, PAPER[3]); q.rect(L, 20 - B, 256, B, PAPER[3]); q.rect(L, T, M, 160, PAPER[3]); q.rect(128 - M, T, M, 160, PAPER[3])
  q.rect(L + M - 1, T + M - 1, 256 - 2 * M + 2, 1, INK); q.rect(L + M - 1, 20 - B, 256 - 2 * M + 2, 1, INK); q.rect(L + M - 1, T + M - 1, 1, 160 - M - B + 1, INK); q.rect(128 - M, T + M - 1, 1, 160 - M - B + 1, INK)
  const F = q.frame; for (let y = 0; y < F.h; y++) for (let xx = 0; xx < F.w; xx++) if (y < M || y >= F.h - B || xx < M || xx >= F.w - M) F.light[y * F.w + xx] = 0
  q.text(folio, 0, 11, PAPER[0], { align: 'center' }); q.text(head, -118, 10, PAPER[0])
  for (let i = 0; i < 3; i++) q.rect(28 + i * 26, 13, 20 - (i % 2) * 6, 1, PAPER[1])
}
// Curl `from` over `to` into frame F along a fold whose normal (cos th, sin th) points at the bottom-right corner; c its offset.
function curl(F, from, to, c, th) {
  const nx = Math.cos(th), ny = Math.sin(th), Wd = F.w, Hd = F.h
  for (let y = 0; y < Hd; y++) for (let x = 0; x < Wd; x++) {
    const i = y * Wd + x, d = x * nx + y * ny - c
    if (d >= 0) { const sh = d < 8 ? 0.55 * (1 - d / 8) : 0; F.color[i] = sh ? mix(to.color[i], BLACK, sh) : to.color[i]; F.light[i] = to.light[i]; continue }
    const rx = x - 2 * d * nx, ry = y - 2 * d * ny
    if (rx >= 0 && ry >= 0 && rx < Wd && ry < Hd) {
      const edge = rx < 1 || ry < 1 || rx >= Wd - 1 || ry >= Hd - 1, e = -d
      F.color[i] = edge ? INK : e < 2 ? PAPER[4] : e < 10 ? PAPER[3] : e < 40 ? PAPER[2] : PAPER[1]; F.light[i] = 0
    } else { F.color[i] = from.color[i]; F.light[i] = from.light[i]; if (rx < Wd + 3 && ry < Hd + 3 && rx > -3 && ry > -3) F.color[i] = mix(from.color[i], BLACK, 0.35) }
  }
}
export const pageTurn = {
  id: 'transitions/page-turn', name: 'Page turn', ...STAGE, duration: 5.2, scene: 'meadow',
  desc: 'The scene is a page in a storybook: its corner lifts and the page curls over to the next chapter, a campfire at night; then that page turns too and the day comes back.',
  tags: ['page', 'book', 'curl', 'turn', 'transition', 'story', 'chapter'],
  cast: { default: 'elf-archer', rigs: HUMANOID },
  draw(p, t, x) {
    const D = this.duration, [Wd, Hd] = this.size, k = x.k, spec = bareSpec(character(x.castId, x.palette))
    const FA = off('pa', Wd, Hd), FB = off('pb', Wd, Hd)
    // chapter one: a sunny meadow, a tree and a signpost; the hero waves at us
    const qa = shot(FA, this, 'meadow', t, D)
    tree(qa, 78, 0); prop(qa, g => { slab(g, -70, -14, 1.6, 14, WOOD, 4); slab(g, -66, -26, 12, 5, WOOD, 6) }, -84, -34, 32, 36)
    const w = Math.sin(TAU * t * 5 / D), bfx = -40 + Math.sin(t * TAU / D * 2) * 26, bfy = -76 + Math.sin(t * TAU / D * 6) * 5, fl = Math.floor(t * 12) % 2
    qa.rect(bfx - 2 - fl, bfy - 1, 2 + fl, 2, C('#ff9a3a')); qa.rect(bfx + 1, bfy - 1, 2 + fl, 2, C('#ff9a3a')); qa.px(bfx, bfy, INK)
    shadowUnder(qa, 0, 0, 13 * k); drawCharacter(qa, spec, { ...REST, x: 0, face: 1, t: lt(x), nh: [14 + w * 4, -80], fh: [-6, -40], tilt: w * 2, crouch: breath(t, D) * 0.6, eyes: 'happy', mouth: 'open', look: [1, -0.2] })
    page(qa, 'CHAPTER I', '12')
    // chapter two: night camp, the hero sits warming their hands at a crackling fire
    const qb = shot(FB, this, 'night', t, D)
    const CANVAS = ramp(['#1a1424', '#2e2638', '#4a3e52', '#6a5a6e', '#8c7a86'])
    prop(qb, g => { g.shade(-104, -34, -46, -1, (qx, qy) => { const v = (qy + 34) / 33, hw = v * 29, u = (qx + 75) / Math.max(1, hw); if (Math.abs(u) > 1) return 0; return Math.abs(u) < 0.3 * v && v > 0.45 ? INK : s3(CANVAS, 3.6 - u * 1.4 - v * 0.6 + (u < 0 ? 0.6 : 0)) }); limb(g, [-75, -37], [-75, -31], 1, 1, WOOD) }, -108, -40, 66, 42)
    prop(qb, g => { slab(g, -2, -6, 10, 6, WOOD, 3); block(g, -2, -12, 9, 1.6, 2, (u, v) => s3(WOOD, 4.6 - u - (Math.hypot(u * 3, v) % 1 < 0.3 ? 1 : 0))) }, -14, -16, 26, 18)
    prop(qb, g => { limb(g, [30, -2], [52, -6], 3, 3, WOOD); limb(g, [50, -2], [30, -6], 3, 3, WOOD); for (let i = 0; i < 7; i++) { const an = i / 7 * Math.PI; block(g, 41 + Math.cos(an) * 14, -1, 3, 2.2, 2, (u, v) => s3(STONE, 4 - u - v * 1.3)) } }, 22, -14, 40, 16)
    tongue(qb, 41, -6, 16 + Math.sin(TAU * t * 4 / D) * 2, 7, 0, t, D, 3, FIRE_RAMP)
    qb.glow(41, -12, 60, C('#ff8a2a'), 0.55 + 0.06 * Math.sin(TAU * t * 9 / D)); qb.glow(41, -10, 16, C('#fff0a0'), 0.5)
    for (let i = 0; i < 4; i++) { const s = (t / D * 6 + i / 4) % 1; qb.px(41 + Math.sin(s * 7 + i) * 4, -14 - s * 34, C(s < 0.5 ? '#ffd23a' : '#ff6a2a')) }
    shadowUnder(qb, 4, 0, 13 * k); drawCharacter(qb, spec, { ...REST, x: 4, face: 1, t: lt(x), crouch: 12, lean: 6, nf: [14, 0], ff: [8, 0], nh: [20 + breath(t, D), -36], fh: [17, -38], eyes: 'happy', mouth: 'smile', look: [1, 0.4] })
    page(qb, 'CHAPTER II', '13')
    // the turns: 1.1–2.2 to chapter two, 3.7–4.8 back to the top of the story
    const turn = (t0, from, to) => { const u = ease.inOutSine(seg(t, t0, t0 + 1.1)), th = lerp(0.62, 0.32, u), cmax = Wd * Math.cos(th) + Hd * Math.sin(th) + 2; curl(p.frame, from, to, lerp(cmax, -4, u), th) }
    const blit = src => { p.frame.color.set(src.color); p.frame.light.set(src.light) }
    if (t < 1.1 || t >= 4.8) blit(FA)
    else if (t < 2.2) turn(1.1, FA, FB)
    else if (t < 3.7) blit(FB)
    else turn(3.7, FB, FA)
  },
}

// Hash of integers to 0..1 (glitch noise, fixed per frame so a frame always looks the same).
const hash = (a, b = 0, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
const rgbOf = c => [c & 255, (c >>> 8) & 255, (c >>> 16) & 255]
const pack = (r, g, b) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0
const NOISE = ['#ff2a8a', '#2affe0', '#ffe02a', '#ffffff', '#1a1a2a'].map(C)
// A signal glitch of strength g over src into F (frame number fr): torn bands shifted sideways with the red and blue
// channels pulled apart, some bands showing `alt` instead, blocks of static and colour, scanlines.
function glitch(F, src, alt, g, fr) {
  const Wd = F.w, Hd = F.h
  let y = 0
  while (y < Hd) {
    const bh = 2 + Math.floor(hash(fr, y, 1) * 14), hit = hash(fr, y, 2) < g * 0.8, sw = hit && hash(fr, y, 3) < g * 0.45
    const dx = hit ? Math.round((hash(fr, y, 4) - 0.5) * 40 * g) : 0, sp = hit ? 1 + Math.round(hash(fr, y, 5) * 5 * g) : Math.round(g * 2)
    const S = sw ? alt : src
    for (let yy = y; yy < Math.min(Hd, y + bh); yy++) {
      const dark = g > 0.15 && yy % 2 ? 0.82 : 1
      for (let x = 0; x < Wd; x++) {
        const at = xx => S.color[yy * Wd + Math.min(Wd - 1, Math.max(0, xx - dx))]
        const r = rgbOf(at(x + sp))[0], gg = rgbOf(at(x))[1], b = rgbOf(at(x - sp))[2], i = yy * Wd + x
        F.color[i] = pack(r * dark | 0, gg * dark | 0, b * dark | 0); F.light[i] = hit ? 0 : S.light[yy * Wd + Math.min(Wd - 1, Math.max(0, x - dx))]
      }
    }
    y += bh
  }
  const nb = Math.floor(g * 14)
  for (let n = 0; n < nb; n++) {
    const bw = 6 + Math.floor(hash(fr, n, 7) * 40), bh = 2 + Math.floor(hash(fr, n, 8) * 9), x0 = Math.floor(hash(fr, n, 9) * (Wd - bw)), y0 = Math.floor(hash(fr, n, 10) * (Hd - bh)), kind = hash(fr, n, 11)
    for (let yy = y0; yy < y0 + bh; yy++) for (let x = x0; x < x0 + bw; x++) {
      const i = yy * Wd + x
      F.color[i] = kind < 0.45 ? (hash(x, yy, fr) > 0.5 ? NOISE[3] : NOISE[4]) : kind < 0.8 ? NOISE[Math.floor(kind * 10) % 3] : src.color[((y0 + (yy * 3) % bh) * Wd + x0 + ((x * 7) % bw))] ; F.light[i] = 0
    }
  }
}
// The robot's anvil, with its stump.
function anvil(g, ax) { slab(g, ax, -6, 7, 6, WOOD, 4); g.shade(ax - 12, -20, ax + 12, -12, (qx, qy) => { const v = (qy + 20) / 8, u = (qx - ax) / 12, hw = v < 0.4 ? 1 : 0.45 + (qx < ax ? 0.25 : 0); if (Math.abs(u) > hw) return 0; return s3(IRON, 4.2 - u * 1.2 - v * 1.6 + (qy < -19 ? 1 : 0)) }) }
export const glitchCut = {
  id: 'transitions/glitch-cut', name: 'Glitch cut', ...STAGE, duration: 4.6, scene: 'forge',
  desc: 'A robot hammers at a forge until the signal tears: RGB-split bands and blocks of static cut it to a moonlit street where it looks round in alarm; the picture tears again and drops it back at the anvil.',
  tags: ['glitch', 'rgb-split', 'static', 'cut', 'transition', 'signal', 'scene'],
  cast: { default: 'robot', rigs: HUMANOID },
  draw(p, t, x) {
    const D = this.duration, [Wd, Hd] = this.size, k = x.k, spec = bareSpec(character(x.castId, x.palette)), fr = Math.floor(t * 30)
    const FA = off('ga', Wd, Hd), FB = off('gb', Wd, Hd), AX = 22
    // the forge: hammer blows on a glowing bar, four to a loop
    const qa = shot(FA, this, 'forge', t, D)
    prop(qa, g => anvil(g, AX), AX - 14, -22, 28, 24)
    const ph = (t * 4 / D * 2) % 1, sw = ph < 0.6 ? ease.inOutSine(ph / 0.6) : 1 - ease.inQuad((ph - 0.6) / 0.4), hitA = ph < 0.6 ? ph + 0.4 : ph - 0.6
    qa.rect(AX - 6, -22, 12, 2, C('#ff8a2a')); qa.rect(AX - 5, -22, 9, 1, C('#ffe066')); qa.glow(AX, -22, 20, C('#ff8a2a'), 0.5)
    const psA = { ...REST, x: AX - 24 * k, face: 1, t: lt(x), lean: lerp(10, -4, sw), crouch: 2, nh: [lerp(18, 2, sw), lerp(-24, -70, sw)], fh: [14, -26], mouth: 'flat', look: [1, 0.6] }
    shadowUnder(qa, psA.x, 0, 13 * k); drawCharacter(qa, spec, psA)
    const [hx, hy] = at(x, psA, 'nh', spec), ha = lerp(-0.2, -1.75, sw)
    prop(qa, g => { limb(g, [hx, hy], [hx + Math.cos(ha) * 14, hy + Math.sin(ha) * 14], 1.2, 1.2, WOOD); const tx = hx + Math.cos(ha) * 14, ty = hy + Math.sin(ha) * 14; block(g, tx, ty, 4, 4, 4, (u, v) => s3(IRON, 4.2 - u - v * 1.3)) }, hx - 22, hy - 22, 44, 44)
    if (hitA < 0.08) { qa.disc(AX, -23, 3, W); qa.glow(AX, -24, 30, C('#ffd27a'), 0.7); for (let i = 0; i < 6; i++) { const R = rng(fr * 6 + i), an = -Math.PI / 2 + R.range(-1.3, 1.3), d = 3 + hitA * 120; qa.px(AX + Math.cos(an) * d, -23 + Math.sin(an) * d, C(i % 2 ? '#ffe066' : '#ffffff')) } }
    // the street at night: the robot turns this way and that, sparking with alarm
    const qb = shot(FB, this, 'night', t, D)
    prop(qb, g => { limb(g, [-70, 0], [-70, -60], 2, 2, IRON); slab(g, -70, -64, 5, 4, IRON, 3) }, -80, -72, 20, 74)
    qb.rect(-73, -64, 6, 3, C('#ffe9a0')); qb.glow(-70, -60, 50, C('#ffd27a'), 0.45)
    const look = Math.sin(TAU * t * 6 / D) > 0 ? 1 : -1, jit = Math.sin(t * 50) * 0.6
    const psB = { ...REST, x: 4, face: look, t: lt(x), crouch: 5 + jit, lean: -6, nh: [14, -82], fh: [-10, -80], eyes: 'open', mouth: 'o', look: [0.8, -0.2], tilt: jit * 2 }
    shadowUnder(qb, 4, 0, 13 * k); drawCharacter(qb, spec, psB)
    const bob = Math.floor(t * 8) % 2; qb.text('!', 4 + look * 16, -98 * k - bob, C('#ffe066'), { outline: INK, align: 'center', font: 'big' }); qb.text('!', 4 + look * 22, -94 * k - (1 - bob), C('#ffe066'), { outline: INK, align: 'center', font: 'big' })
    // timeline: clean forge, the signal tears, street, tears again, forge
    const C1 = 1.3, C2 = 2.9, spike = c => Math.max(0, 1 - Math.abs(t - c) / 0.32) ** 1.4, g = Math.max(spike(C1), spike(C2), t > 0.6 && t < 0.67 ? 0.35 : 0)
    const onB = t >= C1 && t < C2, src = onB ? FB : FA, alt = onB ? FA : FB
    if (g > 0.02) glitch(p.frame, src, alt, g, fr); else { p.frame.color.set(src.color); p.frame.light.set(src.light) }
  },
}
