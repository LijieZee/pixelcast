// Batch 4, part 4: daily life at home and by the water — a meal, a book, bread, a painting, boxes, a campfire song,
// a rowboat, a wishing fountain, a well and a snorkel dive. Props are drawn into grids and wrapped in the cast's
// per-side outline, lit from the top-left; soft light is additive glow only.
import { C, W, track, impact, dust, smear, sm, seg, ease, clamp, lerp, TAU, P, rng, sparkle, FIRE_RAMP } from './_fx.js'
import { Grid, firePuff } from '../vendor/pixelfx/critters-lib.js'
import { mix } from '../vendor/pixelfx/index.js'
import { H, ramp, s3, block, ball, capsule, limb, INK, outlineFn } from '../cast/kit.js'
import { joints, POSE, drawCharacter } from '../cast/index.js'
import { stride } from './movement.js'

const STAGE = { size: [256, 160], origin: [128, 140], fps: 30, loop: true }
const HUMANOID = ['S', 'M', 'L']
const DEG = Math.PI / 180, SOFT = mix(INK, H('#6a5a7a'), 0.45)
const REST = { nf: [7, 0], ff: [-7, 0], nh: [8, -38], fh: [-6, -40], lean: 0, crouch: 0, tilt: 0, lift: 0, eyes: 'open', mouth: 'smile' }
const WOOD = ramp(['#22120a', '#42240f', '#64381a', '#8a5226', '#b07434', '#d49a52'])
const PALE = ramp(['#3a2414', '#6a4628', '#9a6e40', '#c49a62', '#e6c48a', '#fff0c8'])
const STONE = ramp(['#1e1a28', '#3a3648', '#5a566c', '#868298', '#b8b4c8', '#e0dcea'])
const STEEL = ramp(['#22262f', '#40465a', '#6a7286', '#a0a8ba', '#dfe6ef', '#ffffff'])
const GOLD = ramp(['#5a2a10', '#a8601a', '#e8a01a', '#ffd23a', '#fff0a0', '#ffffff'])
const RED = ramp(['#3a0608', '#7a1014', '#b8221e', '#e84a36', '#ff8a6a', '#ffd0c0'])
const MEAT = ramp(['#3a1206', '#6e2a0e', '#a8501c', '#d8802e', '#f4b45a', '#ffe0a0'])
const BONE = ramp(['#5a4a3a', '#a8987e', '#dcd0b4', '#f6eedc', '#ffffff'])
const CLOTH = ramp(['#2a0e1e', '#5a1a3a', '#8a2a52', '#c04a72', '#e88aa6'])
const PAPER = ramp(['#4a4038', '#8a7e6e', '#c8bca4', '#ece2cc', '#fffaf0'])
const DOUGH = ramp(['#6a4a2a', '#b08a5a', '#dcc090', '#f2e2b8', '#fff8e4'])
const CRUST = ramp(['#3a1a08', '#6e360e', '#a85e1e', '#d88e34', '#f4c060', '#fff0b0'])
const LEAF = ramp(['#0a3018', '#16582a', '#2a8a3a', '#52b848', '#96e070', '#d8ffb0'])
const WATER = ramp(['#0a1630', '#123a6e', '#1f6fb8', '#3aa6e8', '#86d3f5', '#cdf1ff', '#ffffff'])
const STRAW = ramp(['#5a3a10', '#8a6020', '#c09238', '#e8c060', '#fff0a0'])
const VELVET = ramp(['#0a2422', '#14403a', '#1e6a5a', '#2e9478', '#5cc49a', '#a8ecc8'])
const hash = (a, b = 0) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }

// ---------- helpers
// Secondary-motion clock (tails, capes) that repeats with the loop, and a whole number of breaths per loop.
const lt = x => 8 * Math.sin((TAU * x.t) / x.D)
const breath = (t, D, n = 0) => Math.sin(t * TAU * (n || Math.max(1, Math.round(6 * D / TAU))) / D)
// World position of a joint of the cast in a pose.
function at(x, pose, key) { const Q = { ...POSE, ...pose }, q = joints(x.spec, Q)[key]; return [Q.x + (Q.face < 0 ? -1 : 1) * q[0], Q.y - Q.lift + q[1]] }
// The cast with its own gear put away; tool(g, hand, angle, k, P) draws this piece's prop in the near hand (angle P.ta in degrees if set);
// extra(g, J, P, k) draws a held prop over the body and under the near arm.
function actor(p, x, pose, tool = null, extra = null) {
  const spec = { ...x.spec, weapon: tool && ((g, hand, a, sp, J, Q) => tool(g, hand, Q.ta != null ? Q.ta * DEG : a, sp.k, Q)) }
  if (spec.id === 'frog-knight') spec.back = null
  if (extra) { const base = x.spec.overLegs; spec.overLegs = (g, J, Q, sp) => { base?.(g, J, Q, sp); extra(g, J, Q, sp.k) } }
  drawCharacter(p, spec, { t: lt(x), ...pose })
}
// A stage-wide grid: draw props into it, wrap them in the cast outline, put them down.
function prop(p, fn, y0 = -156, h = 182) { const g = new Grid(-132, y0, 264, h); fn(g); g.outline(outlineFn(SOFT)); g.draw(p) }
const slab = (g, cx, cy, rx, ry, R, n = 6, b = R.length - 1.6) => block(g, cx, cy, rx, ry, n, (u, v) => s3(R, b - u * 0.9 - v * 1.3))
// Rotated shape: fn(u, v) in the shape's own axes returns a color or 0.
function rot(g, cx, cy, R, a, fn) { const c = Math.cos(a), s = Math.sin(a); g.shade(cx - R, cy - R, cx + R, cy + R, (x, y) => { const dx = x - cx, dy = y - cy; return fn(dx * c + dy * s, -dx * s + dy * c) }) }
// A water bead: dark rim, body, white glint top-left.
function bead(p, x, y, r = 2) { p.disc(x, y, r, WATER[2], 1); p.disc(x - 0.3, y - 0.3, Math.max(0.6, r - 0.7), WATER[4], 1); p.px(x - r * 0.4, y - r * 0.4, WATER[6]) }
// Hard dashed ellipse outline; gap (0..1) breaks it up as it fades.
function oval(p, x, y, rx, ry, c, gap = 0) { const n = Math.max(12, Math.round(rx * 2.4)); for (let i = 0; i < n; i++) { if (gap && ((i * 7919) % 100) / 100 < gap) continue; const a = (i / n) * TAU; p.px(x + Math.cos(a) * rx, y + Math.sin(a) * ry, c) } }
// Ripple rings spreading on a surface.
function ripples(p, x, y, age, n = 3, size = 1) { for (let i = 0; i < n; i++) { const a = age - i * 0.18; if (a < 0 || a > 0.9) continue; const u = a / 0.9, r = (4 + 26 * u) * size; oval(p, x, y, r, Math.max(1, r * 0.24), WATER[u < 0.4 ? 6 : u < 0.7 ? 5 : 4], u * 0.8) } }
// A burst of beads thrown up from (x, y), falling back by gravity; floor clips them.
function spray(p, x, y, age, { n = 8, size = 1, seed = 1, floor = y + 2, spread = 2.2, up = 1 } = {}) {
  if (age < 0 || age > 1) return
  const R = rng(seed)
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (R.next() - 0.5) * spread, v = R.range(50, 110) * size, life = R.range(0.5, 0.9)
    if (age > life) continue
    const px = x + Math.cos(a) * v * age, py = y + Math.sin(a) * v * age * up + 300 * age * age
    if (py < floor) bead(p, px, py, i % 3 ? 1.2 : 1.8)
  }
}
// Solid puff (steam / smoke) lit top-left: R is a 3-step ramp dark→light.
function puff(p, x, y, r, R) { if (r < 0.8) return; p.circle(x, y, r, R[0]); p.circle(x - r * 0.2, y - r * 0.25, r * 0.74, R[1]); if (r > 2.2) p.circle(x - r * 0.38, y - r * 0.42, r * 0.36, R[2]) }
const STEAM = ['#b8bccc', '#e2e6f0', '#ffffff'].map(C), SMOKE = ['#2c2832', '#433d4a', '#5e5666'].map(C)
// Rising wisps: n puffs on a cycle of `per` seconds (whole cycles per loop keep it seamless).
function wisps(p, x, y, t, D, { n = 5, h = 30, r = 3, R = STEAM, on = 1, seed = 4 } = {}) {
  if (on <= 0) return
  for (let i = 0; i < n; i++) { const u = ((t / D) * Math.round(D / 0.9) + i / n) % 1, s = Math.sin(u * Math.PI) * on; puff(p, x + Math.sin(u * 6 + i + seed) * 3, y - u * h, r * s * (0.6 + u * 0.6), R) }
}
// A tiny music note: head, stem and flag, outlined.
function note(p, x, y, c, two = false) {
  x = Math.round(x); y = Math.round(y)
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [2, -1], [2, 1]]) p.rect(x - 1 + dx, y - 1 + dy, 3, 2, INK)
  p.rect(x + 1, y - 7, 3, 7, INK); p.rect(x - 1, y - 1, 3, 2, c); p.rect(x + 2, y - 6, 1, 6, c); p.rect(x + 3, y - 6, 2, 1, c)
  if (two) { p.rect(x + 5, y - 7, 3, 7, INK); p.rect(x + 6, y - 6, 1, 6, c); p.rect(x + 3, y - 6, 4, 1, c); p.rect(x + 4, y - 2, 4, 3, INK); p.rect(x + 4, y - 1, 3, 1, c) }
}
// A heart: two lobes and a point, glint top-left.
function heart(p, hx, hy, s = 1, a = 1, col = C('#ff5a7a')) { for (const dx of [-2, 2]) p.disc(hx + dx * s, hy, 2.6 * s, col, a); p.poly([[hx - 4.5 * s, hy + 1], [hx + 4.5 * s, hy + 1], [hx, hy + 6 * s]], col, a); p.px(hx - 2 * s, hy - 1, W) }
// A world point as a hand position in pose units (inverse of at() for a hand).
const toPose = (x, ps, w) => [((w[0] - (ps.x ?? 0)) * ((ps.face ?? 1) < 0 ? -1 : 1)) / x.k, (w[1] + (ps.lift ?? 0)) / x.k - (ps.crouch ?? 0) * 0.3]
// Crumbs knocked off at (x, y), bouncing once on the floor line fy.
function crumbs(p, x, y, age, fy, seed = 1, R = CRUST) { if (age < 0 || age > 0.9) return; const r = rng(seed); for (let i = 0; i < 7; i++) { const vx = r.range(-40, 50), vy = r.range(-70, -20), tf = age, qy = Math.min(fy, y + vy * tf + 320 * tf * tf), qx = x + vx * tf; p.rect(qx, qy, 2, 1 + (i % 2), INK); p.px(qx, qy, R[3 + (i % 2)]) } }
// A drumstick (bones knob, meat bulb); bites 0..3 eat the bulb down to the bone.
function drumstick(g, h, a, k, bites = 0) {
  const c = Math.cos(a), s = Math.sin(a), q = (d, o = 0) => [h[0] + c * d * k - s * o * k, h[1] + s * d * k + c * o * k]
  limb(g, q(-3), q(8), 1.2 * k, 1.4 * k, BONE, 3)
  for (const o of [-1.3, 1.3]) { const [bx, by] = q(-4, o); ball(g, bx, by, 1.5 * k, 1.5 * k, BONE) }
  const cut = 6 - bites * 4.2, [mx, my] = q(13)
  if (bites < 3) rot(g, mx, my, 9 * k, a, (u, v) => { u /= k; v /= k; const w = 4.6 * (1 - Math.max(0, -u - 1) / 6); if ((u / 6.5) ** 2 + (v / w) ** 2 > 1) return 0; const e = cut - u + Math.abs(Math.sin(v * 1.3)) * 1.4; if (e < 0) return 0; return e < 1.2 ? MEAT[5] : s3(MEAT, 4 - v / 4.6 * 1.5 - u / 6.5 * 0.5 - (Math.abs(u - 1) < 0.6 && v > 1 ? 1 : 0)) })
  else { const [ex, ey] = q(11); limb(g, q(7), [ex, ey], 1.2 * k, 1.2 * k, BONE, 3); for (const o of [-1.3, 1.3]) { const [bx, by] = q(12, o); ball(g, bx, by, 1.5 * k, 1.5 * k, BONE) } }
}

// ---------- daily
export const eatMeal = {
  id: 'daily/eat-meal', name: 'Hearty meal', ...STAGE, duration: 5.4, scene: 'kitchen',
  desc: 'Sits at the table, grabs a steaming drumstick and eats it in three big bites with crumbs flying, tosses the bone in the pail, pats a full belly and serves itself another.',
  tags: ['eat', 'food', 'meal', 'table', 'drumstick', 'happy'],
  cast: { default: 'orc', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, ax = -46, TY = Math.round(-27 * k), X0 = ax + 15 * k, X1 = ax + 86 * k, PL = [ax + 28 * k, TY - 3], QL = [ax + 52 * k, TY - 4], BK = [ax - 34 * k, 0]
    const BITES = [1.5, 2.05, 2.6], TOSS = 3.3, GRAB = 0.85, NEW = 4.55, PUT = 4.95
    const base = { ...REST, x: ax, face: 1, crouch: 22, nf: [16, 0], ff: [11, 0], lean: 4 + breath(t, x.D, 3) * 1.2 }
    const hp = w => toPose(x, base, w), rest = { nh: hp([ax + 20 * k, TY - 2]), fh: hp([ax + 16 * k, TY - 2]), ta: 0, lean: 4, tilt: 0, look: [0.4, 0], eyes: 'open', mouth: 'smile' }
    const MO = { nh: [18, -44], fh: hp([ax + 17 * k, TY - 2]), ta: -138, lean: 6, tilt: -4 }
    const keys = [[0, rest], [0.5, { ...rest, look: [1, 0.4] }], [GRAB, { ...rest, nh: hp(PL), lean: 12, mouth: 'open' }], [1.25, { ...MO, mouth: 'open' }]]
    for (const b of BITES) keys.push([b - 0.16, { ...MO, nh: [21, -42], lean: 2, mouth: 'open', tilt: -8 }], [b, { ...MO, nh: [15, -46], lean: 10, mouth: 'grit', eyes: 'closed', tilt: 4 }], [b + 0.22, { ...MO, mouth: 'flat', eyes: 'happy' }])
    keys.push([3.05, { ...MO, nh: [12, -56], ta: -120, eyes: 'happy', mouth: 'smile' }], [TOSS - 0.12, { ...rest, nh: [16, -60], ta: -60, lean: 8 }], [TOSS, { ...rest, nh: [-4, -66], ta: -130, lean: -6, mouth: 'o' }],
      [3.55, { ...rest, nh: [8, -27], fh: [4, -29], lean: -8, eyes: 'happy' }], [3.75, { ...rest, nh: [9, -25], fh: [5, -27], lean: -9, eyes: 'happy', mouth: 'open' }], [3.95, { ...rest, nh: [8, -28], fh: [4, -29], lean: -8, eyes: 'happy' }],
      [4.15, { ...rest, nh: [9, -25], fh: [5, -27], lean: -9, eyes: 'happy', mouth: 'open' }], [NEW, { ...rest, nh: hp(QL), lean: 22, look: [1, 0.3] }], [PUT, { ...rest, nh: hp(PL), lean: 12 }], [5.4, rest])
    const { ta, ...ps } = { ...base, ...track(t, keys) }; ps.ta = ta
    const bites = BITES.filter(b => t >= b).length, inHand = (t >= GRAB && t < TOSS) || (t >= NEW && t < PUT), onPlate = t < GRAB || t >= PUT
    // stool, table, plate, platter of drumsticks, mug; the pail for bones behind
    prop(p, g => {
      limb(g, [ax - 9 * k, 0], [ax - 5 * k, -12 * k], 1.6 * k, 1.6 * k, WOOD, 3); limb(g, [ax + 5 * k, 0], [ax + 2 * k, -12 * k], 1.6 * k, 1.6 * k, WOOD, 3); slab(g, ax - 2 * k, -13 * k, 9 * k, 2, WOOD)
      for (const lx of [X0 + 5, X1 - 6]) limb(g, [lx, 0], [lx, TY], 2.2, 2.2, WOOD, 3)
      slab(g, (X0 + X1) / 2, TY + 1, (X1 - X0) / 2, 2.6, PALE)
      g.shade(BK[0] - 8, -13, BK[0] + 8, 0, (xx, yy) => { const u = (xx - BK[0]) / 7, w = 7 - (yy + 13) * 0.1; if (Math.abs(xx - BK[0]) > w) return 0; return Math.abs(yy + 9) < 1 || Math.abs(yy + 3) < 1 ? s3(STEEL, 3 - u * 1.5) : s3(WOOD, 3.6 - u * 1.6) })
      g.ellipse(BK[0], -13, 6, 1.6, () => WOOD[0])
      block(g, PL[0], PL[1] + 1, 10 * k, 1.8, 2, (u, v) => s3(PAPER, 4 - v * 1.6 - Math.abs(u) * 0.5)); block(g, QL[0] + 4, QL[1] + 2, 13 * k, 2, 2, (u, v) => s3(STEEL, 4 - v * 1.6 - Math.abs(u) * 0.5))
      drumstick(g, [QL[0] - 4 * k, QL[1] - 1], -0.15, k); drumstick(g, [QL[0] + 6 * k, QL[1] - 2], 2.9, k); drumstick(g, [QL[0] - 1 * k, QL[1] - 5], -0.4, k)
      if (onPlate) drumstick(g, [PL[0] - 10 * k, PL[1] - 1], 0.1, k)
      const MX = X1 - 12; block(g, MX, TY - 6, 4, 5, 4, (u, v) => s3(STEEL, 3.4 - u * 1.4 - v * 0.6)); limb(g, [MX + 5, TY - 8], [MX + 6, TY - 4], 1.2, 1.2, STEEL, 3); g.ellipse(MX, TY - 11, 3, 1, () => C('#f0e8c8'))
    })
    wisps(p, QL[0], QL[1] - 10, t, x.D, { n: 4, h: 24, r: 2.5, on: 0.7 }); if (onPlate) wisps(p, PL[0] + 6 * k, PL[1] - 6, t, x.D, { n: 3, h: 20, r: 2.2, on: 0.8, seed: 9 })
    x.shadow(ax, 0, 13 * k)
    actor(p, x, ps, inHand ? (g, h, a, kk) => drumstick(g, h, a, kk, t >= NEW ? 0 : bites) : null)
    // tablecloth hanging over the near edge hides the knees under the table
    prop(p, g => g.shade(X0, TY + 3, X1, TY + 11, (xx, yy) => { const wv = Math.sin(xx * 0.5) > 0.6 ? 1 : 0; if (yy > TY + 9 + wv) return 0; const ch = ((Math.floor((xx - X0) / 4) + Math.floor((yy - TY) / 4)) & 1); return yy < TY + 4 ? CLOTH[4] : ch ? CLOTH[3] : CLOTH[2] }))
    // bites: crumbs at the mouth; the bone tossed over the shoulder into the pail with a clink
    const M = at(x, ps, 'head'), mouth = [M[0] + 7 * k, M[1] + 4 * k]
    BITES.forEach((b, i) => { crumbs(p, mouth[0], mouth[1], t - b, TY - 1, 30 + i); if (t > b && t < b + 0.12) for (let j = 0; j < 3; j++) p.line(mouth[0] + 4, mouth[1] - 4 + j * 3, mouth[0] + 8, mouth[1] - 5 + j * 4, W) })
    const fu = seg(t, TOSS, TOSS + 0.45)
    if (fu > 0 && fu < 1) { const H0 = at(x, { ...ps, ...track(TOSS, keys) }, 'nh'), bx = lerp(H0[0], BK[0], fu), by = lerp(H0[1], -14, fu) - Math.sin(fu * Math.PI) * 34; prop(p, g => drumstick(g, [bx, by], fu * 14, k, 3)) }
    impact(p, x.sw, BK[0], -15, t - TOSS - 0.45, { size: 0.35, n: 4, seed: 7 })
    if (t > 3.5 && t < 4.4) { const u = seg(t, 3.5, 4.4); heart(p, ax + 14 * k + Math.sin(u * 8) * 2, -80 * k - u * 20, 1, 1 - u * u) }
  },
}

// A hardback seen from behind, tilted by a: cover, page block on the reader's side; flip 0..1 swings one page over the top.
function book(g, cx, cy, a, k, flip = -1, R = RED) {
  rot(g, cx, cy, 12 * k, a, (u, v) => { u /= k; v /= k; if (Math.abs(u) > 5 || Math.abs(v) > 6.5) return 0; if (u < -3.4) return (Math.round(v) & 1) ? PAPER[3] : PAPER[4]; if (v < -5.4) return PAPER[4]; return Math.abs(u - 0.8) < 0.6 && Math.abs(v) < 4 ? GOLD[3] : s3(R, 3.6 - u * 0.15 - v * 0.15) })
  if (flip >= 0 && flip <= 1) { const c = Math.cos(a), s = Math.sin(a), px = cx + s * 6 * k - c * 1 * k, py = cy - c * 6 * k - s * 1 * k, an = -flip * Math.PI + a; capsule(g, px, py, px + Math.cos(an) * 9 * k, py + Math.sin(an) * 9 * k - Math.sin(flip * Math.PI) * 4 * k, 1.3, 1, () => W) }
}
// The same book splayed open like a tent (on a face), apex at (cx, cy), axis tilted by a.
function tent(g, cx, cy, a, k, R = RED) { for (const d of [-1, 1]) { const an = a + Math.PI / 2 + d * 0.9, ex = cx + Math.cos(an) * 12 * k, ey = cy + Math.sin(an) * 12 * k; capsule(g, cx, cy, ex, ey, 2 * k, 2 * k, (u, s2) => s3(R, d < 0 ? 4 - s2 : 2.6 - s2)); g.line(ex - Math.cos(an) * 1, ey - Math.sin(an) * 1, cx, cy + 2, PAPER[4]) } }

export const readBook = {
  id: 'daily/read-book', name: 'Bedtime reading', ...STAGE, duration: 6, scene: 'dojo',
  desc: 'Curled in an armchair by the lamp, turns two pages, starts nodding off, slumps back asleep with the book landing on its face, snores, then jolts awake and catches the book.',
  tags: ['read', 'book', 'sleep', 'cozy', 'zzz', 'funny'],
  cast: { default: 'witch', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, ax = -30, SEAT = -13 * k, FALL = 3.55, LAND = 3.8, WAKE = 5.15, CATCH = 5.45
    const base = { ...REST, x: ax, face: 1, crouch: 22, nf: [17, 0], ff: [12, 0], lean: -4 }
    const READ = { nh: [15, -44], fh: [12, -46], lean: -4, tilt: 6, look: [1, 0.5], eyes: 'open', mouth: 'flat' }
    const nod = (u, d) => ({ ...READ, tilt: 6 + d, lid: u, nh: [15, -42 + d * 0.2], fh: [12, -44 + d * 0.2] })
    const SLEEP = { nh: [10, -24], fh: [6, -24], lean: -22, tilt: -26, eyes: 'closed', mouth: 'o' }
    const ps = { ...base, ...track(t, [[0, READ], [0.75, { ...READ, look: [1, 0.8] }], [0.9, { ...READ, fh: [16, -50] }], [1.1, READ], [1.75, { ...READ, look: [1, 0.8] }], [1.9, { ...READ, fh: [16, -50] }], [2.1, READ],
      [2.5, nod(0.5, 4)], [2.7, nod(0.9, 16)], [2.78, nod(0.2, 2)], [3.05, nod(0.7, 8)], [3.3, nod(1, 20)], [FALL, { ...SLEEP, nh: [14, -36], fh: [11, -38] }], [LAND, SLEEP], [WAKE, SLEEP],
      [WAKE + 0.08, { ...SLEEP, lean: -6, tilt: 4, eyes: 'open', mouth: 'o', nh: [12, -40], fh: [8, -42], lift: 3 }], [CATCH, { ...READ, eyes: 'open', mouth: 'open', nh: [16, -48], fh: [13, -50] }], [6, READ]]) }
    if (t > LAND && t < WAKE) ps.crouch += breath(t - LAND, 1, 1) * 0.0 + Math.sin((t - LAND) * 3.2) * 0.6
    const L = at(x, ps, 'nh'), F = at(x, ps, 'fh'), held = [(L[0] + F[0]) / 2 + 2 * k, (L[1] + F[1]) / 2 - 3 * k], Hd = at(x, ps, 'head')
    const face = [Hd[0] + 8 * k, Hd[1] - 4 * k], flip = [0.9, 1.9].map(f0 => seg(t, f0, f0 + 0.35)).find(u => u > 0 && u < 1) ?? -1
    // lamp, rug, chair back and seat, side table with a steaming cup
    const LX = 86
    p.glow(LX - 2, -82, 70, C('#ffb860'), 0.35); p.glow(LX - 2, -82, 26, C('#ffe0a0'), 0.4)
    prop(p, g => {
      block(g, 0, 2, 80, 3, 2, (u, v) => (Math.abs(u) > 0.9 || Math.abs(Math.round(u * 40)) % 7 === 0 ? GOLD[2] : s3(CLOTH, 3 - v)))
      limb(g, [LX, 0], [LX, -76], 1.4, 1.4, STEEL, 3); block(g, LX, -1, 7, 2, 2, (u, v) => s3(STEEL, 3 - v)); g.poly([[LX - 9, -78], [LX + 7, -78], [LX + 4, -92], [LX - 6, -92]], (xx, yy) => s3(GOLD, 4.4 - (xx - LX + 9) / 16 * 1.5 + (yy + 78) * 0.03))
      for (const lx of [LX - 24, LX - 12]) limb(g, [lx, 0], [lx, -26], 1.5, 1.5, WOOD, 3)
      slab(g, LX - 18, -27, 10, 2.4, WOOD); block(g, LX - 16, -32, 3, 3.5, 4, (u, v) => s3(PAPER, 4 - u - v)); limb(g, [LX - 12.5, -33], [LX - 12.5, -30], 1, 1, PAPER, 3)
      slab(g, ax - 15 * k, -36 * k, 8 * k, 30 * k, VELVET, 3); ball(g, ax - 15 * k, -64 * k, 9 * k, 5 * k, VELVET); slab(g, ax + 2 * k, SEAT + 3, 18 * k, 5 * k, VELVET, 4)
      for (const lx of [ax - 14 * k, ax + 14 * k]) limb(g, [lx, 0], [lx, -4], 1.6, 1.6, WOOD, 3)
    })
    wisps(p, LX - 16, -38, t, x.D, { n: 4, h: 18, r: 2, on: 0.8 })
    x.shadow(ax, 0, 15 * k)
    actor(p, x, ps)
    // armrest over the hip, then the book: held, tumbling, tented on the face, bounced back to the hands
    prop(p, g => {
      slab(g, ax + 3 * k, SEAT - 3 * k, 15 * k, 6 * k, VELVET, 4, 3.4); ball(g, ax + 17 * k, SEAT - 7 * k, 4 * k, 4 * k, VELVET); ball(g, ax - 11 * k, SEAT - 7 * k, 4 * k, 4 * k, VELVET)
      if (t < FALL || t >= CATCH) book(g, held[0], held[1], -0.35, k, flip)
      else if (t < LAND) { const u = ease.inQuad(seg(t, FALL, LAND)); book(g, lerp(held[0], face[0], u), lerp(held[1], face[1], u) - Math.sin(u * Math.PI) * 10, -0.35 - u * 2.6, k) }
      else if (t < WAKE) tent(g, face[0], face[1] + Math.sin((t - LAND) * 3.2) * 0.6, -0.5, k)
      else { const u = seg(t, WAKE, CATCH); book(g, lerp(face[0], held[0], u), lerp(face[1], held[1], u) - Math.sin(u * Math.PI) * 22, -0.35 + (1 - u) * 6.3, k) }
    })
    dust(p, face[0], face[1], t - LAND, { n: 5, size: 0.6, seed: 8 })
    if (t > LAND + 0.3 && t < WAKE) for (let i = 0; i < 3; i++) { const u = ((t - LAND) * 0.7 + i / 3) % 1; p.text(u < 0.33 ? 'z' : 'Z', face[0] + 8 + u * 14 + Math.sin(u * 7) * 2, face[1] - 10 - u * 26, C('#e8f0ff'), { outline: INK, a: 1 }) }
    if (t > WAKE && t < WAKE + 0.4) { p.text('!', Hd[0] - 16, Hd[1] - 20 * k, C('#ffd23a'), { scale: 2, outline: INK }); for (let i = 0; i < 3; i++) p.line(Hd[0] - 10, Hd[1] - 8 + i * 6, Hd[0] - 16, Hd[1] - 9 + i * 7, W) }
  },
}

// Bread: a ball of dough (squash flattens it) or a scored golden loaf; bake 0..1 browns it.
function dough(g, cx, cy, sq = 0, bake = 0) {
  const rx = 8 * (1 + sq * 0.35), ry = 5 * (1 - sq * 0.35), R = bake < 0.5 ? DOUGH : CRUST
  block(g, cx, cy - ry, rx, ry, 2.2, (u, v) => (v > 0.55 ? 0 : s3(R, 4.2 - u * 0.9 - v * 1.6)))
  if (bake >= 0.5) for (let i = -1; i <= 1; i++) g.line(cx + i * 4 - 1, cy - ry * 1.5, cx + i * 4 + 2, cy - ry * 0.9, CRUST[5])
}
function tray(g, x0, y, k, load = 0, bake = 0) { g.shade(x0, y - 1, x0 + 22 * k, y + 1, (xx, yy) => s3(STEEL, yy < y ? 4 : 2.6)); for (const e of [x0, x0 + 22 * k]) g.set(e, y - 2, STEEL[3]); if (load) dough(g, x0 + 12 * k, y - 1, load > 1 ? load - 1 : 0, bake) }

export const bakeBread = {
  id: 'daily/bake-bread', name: 'Bake bread', ...STAGE, duration: 6.2, scene: 'kitchen',
  desc: 'Kneads the dough in three floury pushes, carries the tray to the brick oven and slides it in, waits by the fire, then pulls out a steaming golden loaf, tosses it in the basket and sets up the next dough.',
  tags: ['bake', 'bread', 'oven', 'knead', 'cook', 'steam'],
  cast: { default: 'mushroom-chef', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, CT = -30, OX = 80, OF = -30, AK = -30, AO = 14, KN = [0.3, 0.75, 1.2], TC = -64, BX = -104, BW = -84
    const PICK = 1.45, IN = 2.45, OUT = 3.6, TOSS = 5.05, SET = 5.3, NEWD = 5.9
    const ax = t < 1.65 ? AK : t < 2.1 ? lerp(AK, AO, ease.inOutQuad(seg(t, 1.65, 2.1))) : t < 4.45 ? AO : t < 4.9 ? lerp(AO, AK, ease.inOutQuad(seg(t, 4.45, 4.9))) : AK
    const face = t > 1.6 && t < 4.5 ? 1 : -1, walk = (t > 1.65 && t < 2.1) || (t > 4.45 && t < 4.9)
    const base = { ...REST, x: ax, face, lean: breath(t, x.D, 4) }, hp = w => toPose(x, base, w)
    const sq = KN.reduce((s, h) => s + (t > h - 0.12 ? (t < h ? (t - h + 0.12) / 0.12 : Math.exp(-(t - h) * 6)) : 0), 0) * 0.8 + (t > 1.2 && t < PICK ? 0 : 0)
    const kneadKeys = [[0, { nh: hp([TC + 12 * k, CT - 10]), fh: hp([TC + 8 * k, CT - 10]), lean: 6 }]]
    for (const h of KN) kneadKeys.push([h - 0.15, { nh: hp([TC + 13 * k, CT - 16]), fh: hp([TC + 9 * k, CT - 16]), lean: 2, mouth: 'flat' }], [h, { nh: hp([TC + 13 * k, CT - 7]), fh: hp([TC + 9 * k, CT - 7]), lean: 16, crouch: 4, mouth: 'grit', eyes: 'closed' }], [h + 0.2, { nh: hp([TC + 12 * k, CT - 10]), fh: hp([TC + 8 * k, CT - 10]), lean: 8 }])
    const HOLD = { nh: [16, -38], fh: [11, -39], lean: 4, ta: 0 }
    let pose
    if (t < PICK) pose = track(t, kneadKeys)
    else if (t < IN) pose = track(t, [[PICK, { nh: hp([TC, CT]), fh: hp([TC - 4, CT]), lean: 14 }], [1.65, HOLD], [2.1, HOLD], [IN, { ...HOLD, nh: toPose(x, { ...base, x: AO }, [OX - 27, OF - 1]), lean: 18, crouch: 3 }]])
    else if (t < OUT) pose = track(t, [[IN, { ...HOLD, nh: [20, -40], lean: 16, crouch: 3 }], [2.7, { ...HOLD, nh: [4, -60], fh: [-2, -58], lean: -4, mouth: 'smile' }], [3.1, { ...HOLD, nh: [6, -30], fh: [0, -32], lean: 0, look: [1, 0.3] }], [3.35, { ...HOLD, nh: [6, -30], fh: [0, -32], look: [1, 0.3] }], [OUT, { ...HOLD, nh: toPose(x, { ...base, x: AO }, [OX - 27, OF - 1]), lean: 18, crouch: 3 }]])
    else if (t < SET) pose = track(t, [[OUT, { ...HOLD, nh: toPose(x, { ...base, x: AO }, [OX - 27, OF - 1]), lean: 18, crouch: 3 }], [3.9, { ...HOLD, lean: -4 }], [4.15, { ...HOLD, nh: [12, -46], lean: -2, eyes: 'happy', mouth: 'open', tilt: -6 }], [4.45, HOLD], [4.9, HOLD], [TOSS - 0.1, { ...HOLD, nh: [14, -34], ta: 15 }], [TOSS, { ...HOLD, nh: [20, -48], ta: -30, lean: 10 }], [SET, { ...HOLD, nh: hp([TC + 3, CT - 1]), lean: 12 }]])
    else pose = track(t, [[SET, { nh: hp([TC + 3, CT - 1]), fh: hp([TC, CT - 3]), lean: 12, ta: 0 }], [5.6, { nh: hp([BW + 4, CT - 8]), fh: hp([TC + 4, CT - 6]), lean: 26, look: [1, 0.6] }], [NEWD, { nh: hp([TC + 12 * k, CT - 12]), fh: hp([TC + 8 * k, CT - 12]), lean: 8 }], [6.2, kneadKeys[0][1]]])
    const ps = { ...base, ...pose, ...(walk ? stride(((t - (t < 3 ? 1.65 : 4.45)) / 0.45) % 1, false) : {}), nh: pose.nh, fh: pose.fh }
    const inHand = (t >= PICK + 0.1 && t < IN) || (t >= OUT && t < SET), bake = t < 2.6 ? 0 : t < 3.4 ? seg(t, 2.6, 3.4) : 1
    // counter with drawers, basket of loaves, dough bowl; the brick oven on its stone hearth, chimney
    prop(p, g => {
      slab(g, -88, CT / 2 + 1, 42, -CT / 2 - 1, WOOD, 8, 3.4); slab(g, -88, CT - 1, 44, 2.4, PALE)
      for (const dx of [-24, 2, 26]) { slab(g, -88 + dx, CT / 2 + 2, 9, 5, WOOD, 6, 4); g.set(-88 + dx, CT / 2 + 2, GOLD[3]) }
      block(g, BX, CT - 6, 11, 5, 3, (u, v) => (((Math.round(u * 11) + Math.round(v * 5)) & 1) ? STRAW[2] : STRAW[3])); dough(g, BX - 4, CT - 9, 0, 1); dough(g, BX + 5, CT - 10, 0, 1)
      block(g, BW, CT - 5, 9, 5, 2.4, (u, v) => (v < -0.6 ? 0 : s3(PAPER, 3.6 - u - v))); if (t < 5.6) dough(g, BW, CT - 8, 0.4)
      slab(g, OX, OF / 2, 38, -OF / 2, STONE, 8, 3.6)
      block(g, OX, OF, 30, 30, 2, (u, v) => { if (v > 0) return 0; const yy = Math.floor((v + 1) * 30), row = Math.floor(yy / 5), xx = Math.floor((u + 1) * 30 + (row & 1) * 3); return yy % 5 === 0 || xx % 7 === 0 ? RED[1] : s3(RED, 3.8 - u * 1.2 - v * 0.8) })
      slab(g, OX + 8, OF - 36, 5, 10, STONE, 6)
    })
    // the mouth: dark arch, fire at the back, glow
    const MX = OX - 22
    prop(p, g => g.shade(MX - 8, OF - 18, MX + 30, OF - 1, (xx, yy) => (((xx - MX - 4) / 12) ** 2 + ((yy - OF) / 17) ** 2 < 1 && xx > MX - 6 ? C('#1a0a06') : 0)))
    for (let i = 0; i < 6; i++) { const u = ((t / x.D) * 9 + i / 6) % 1; firePuff(p, MX + 10 + (i % 3) * 3, OF - 3 - u * 10, 1 - u, 3.4, i * 0.37, FIRE_RAMP) }
    p.glow(MX + 6, OF - 8, 26, C('#ff8a2a'), 0.45 + 0.08 * Math.sin(t * 13))
    wisps(p, OX + 8, OF - 50, t, x.D, { n: 5, h: 34, r: 3.5, R: SMOKE })
    // the tray: on the counter, in the hands, or in the oven
    const loaded = t < TOSS ? 1 : 0, sqNow = t < PICK ? 1 + sq : t > NEWD ? 1 + 0.6 * Math.exp(-(t - NEWD) * 10) : 1
    if (t < PICK + 0.1 || t >= SET) prop(p, g => tray(g, TC - 4, CT - 2, k, t < PICK + 0.1 || t > NEWD ? sqNow : 0))
    else if (t >= IN && t < OUT) prop(p, g => tray(g, OX - 30, OF - 1, k, 1, bake))
    if (t >= 3.0 && t < OUT) wisps(p, OX - 30 + 12 * k, OF - 10, t, x.D, { n: 3, h: 14, r: 2, on: seg(t, 3.0, 3.3) })
    x.shadow(ax, 0, 12 * k)
    actor(p, x, ps, inHand ? (g, h, a, kk) => tray(g, h[0] - 3 * kk, h[1], kk, loaded, bake) : null)
    if (t > 5.6 && t < NEWD) { const H0 = at(x, ps, 'nh'); prop(p, g => dough(g, H0[0], H0[1] + 4, 0.3)) }
    // flour on every push, steam off the fresh loaf, the toss into the basket
    KN.forEach((h, i) => dust(p, TC + 8, CT - 4, t - h, { n: 6, size: 0.7, seed: 40 + i, col: ['#ffffff', '#f4ecdc', '#d8ccb4'] }))
    if (t > OUT && t < TOSS) { const H0 = at(x, ps, 'nh'), lx = H0[0] + face * 9 * k; wisps(p, lx, H0[1] - 8, t, x.D, { n: 4, h: 22, r: 2.6 }); if (t > 3.9 && t < 4.4) sparkle(p, lx - face * 4, H0[1] - 10, 4 * Math.sin(seg(t, 3.9, 4.4) * Math.PI), W, GOLD[4], 0.9) }
    const fu = seg(t, TOSS, TOSS + 0.4)
    if (fu > 0 && fu < 1) { const H0 = at(x, { ...base, ...track(TOSS, [[0, { ...HOLD, nh: [20, -48] }]]) }, 'nh'), sx = H0[0] - 12 * k; prop(p, g => dough(g, lerp(sx, BX, fu), lerp(H0[1] - 2, CT - 8, fu) - Math.sin(fu * Math.PI) * 26, 0, 1)) }
    impact(p, x.sw, BX, CT - 10, t - TOSS - 0.4, { size: 0.35, n: 5, seed: 9, ramp: ['#ffffff', '#fff6c0', '#ffe066', '#f4c060', '#d88e34'].map(C) })
  },
}

// ---------- painting
const PAINT = { sky: C('#6ab0f0'), sky2: C('#9ad0f8'), hill: C('#4aa83a'), hill2: C('#2e7a2a'), sun: C('#ffd23a'), trunk: C('#6e4224'), leaf: C('#2a8a3a'), leaf2: C('#7ac84a'), red: C('#e8403a') }
// Strokes: [start, end of stroke in canvas units 0..1 (x, y), color]; each is painted over 0.28 s from its time.
const STROKES = [[0.4, [0.08, 0.14], [0.92, 0.14], 'sky'], [0.75, [0.92, 0.3], [0.08, 0.3], 'sky2'], [1.1, [0.08, 0.46], [0.92, 0.46], 'sky'], [1.65, [0.06, 0.72], [0.94, 0.66], 'hill'], [2.0, [0.76, 0.22], [0.8, 0.26], 'sun'], [2.45, [0.3, 0.8], [0.3, 0.52], 'trunk'], [2.75, [0.24, 0.44], [0.36, 0.44], 'leaf']]
const FINAL = 4.75
function canvasArt(p, x0, y0, w, h, t) {
  const pr = s => clamp((t - s) / 0.28), X = u => x0 + u * w, Y = v => y0 + v * h
  const sk = [pr(0.4), pr(0.75), pr(1.1)]
  sk.forEach((q, i) => { if (q <= 0) return; const L = i === 1 ? X(1 - q) : X(0), Rr = i === 1 ? X(1) : X(q); p.rect(Math.round(L), Math.round(Y(i * 0.18)), Math.round(Rr - L), Math.ceil(h * 0.2), i === 1 ? PAINT.sky2 : PAINT.sky) })
  const hq = pr(1.65); if (hq > 0) for (let xx = 0; xx < w * hq; xx++) { const u = xx / w, top = Y(0.58 + 0.12 * Math.cos(u * 3.4)); p.rect(X(0) + xx, Math.round(top), 1, Math.round(Y(1) - top), u > 0.6 ? PAINT.hill2 : PAINT.hill); p.px(X(0) + xx, Math.round(top), PAINT.leaf2) }
  const sq = pr(2.0); if (sq > 0) { p.disc(X(0.78), Y(0.24), 4 * sq, PAINT.sun); p.px(X(0.76), Y(0.2), W) }
  const tq = pr(2.45); if (tq > 0) p.rect(Math.round(X(0.29)), Math.round(Y(0.82 - 0.3 * tq)), 2, Math.round(h * 0.3 * tq), PAINT.trunk)
  const lq = pr(2.75); if (lq > 0) { p.disc(X(0.3), Y(0.46), 5 * lq, PAINT.leaf); p.disc(X(0.28), Y(0.43), 3 * lq, PAINT.leaf2) }
  const fq = pr(FINAL); if (fq > 0) { p.rect(X(0.62), Y(0.8), 1, 2, PAINT.hill2); p.disc(X(0.62), Y(0.78), 1.4 * fq, PAINT.red); p.px(X(0.62), Y(0.78), C('#ffe066')) }
}
export const paintEasel = {
  id: 'daily/paint-easel', name: 'Plein-air painting', ...STAGE, duration: 6.6, scene: 'meadow',
  desc: 'Paints the meadow on an easel stroke by stroke (sky, hill, sun, a tree), dipping into the palette, steps back to squint and measure, adds one final red dab, admires it, then flips the pad to a fresh sheet.',
  tags: ['paint', 'art', 'easel', 'brush', 'palette', 'create'],
  cast: { default: 'witch', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, EX = 26, CW = 36, CH = 28, CX0 = EX - CW / 2, CY0 = Math.round(-38 - CH - 6 * (k - 1) * 10), AP = -22, AB = -48, FLIP = 5.6
    const back = t < 3.05 ? 0 : t < 3.5 ? ease.inOutQuad(seg(t, 3.05, 3.5)) : t < 4.25 ? 1 : t < 4.6 ? 1 - ease.inOutQuad(seg(t, 4.25, 4.6)) : 0
    const ax = lerp(AP, AB, back), stepping = (t > 3.05 && t < 3.5) || (t > 4.25 && t < 4.6)
    const base = { ...REST, x: ax, face: 1, lean: breath(t, x.D, 4) }, hp = w => toPose(x, base, w), BA = -25 * DEG
    const tipTo = w => hp([w[0] - Math.cos(BA) * 11 * k, w[1] - Math.sin(BA) * 11 * k]), cw = ([u, v]) => [CX0 + u * CW, CY0 + v * CH]
    const PAL = { nh: [4, -34], fh: [-12, -36], ta: 20, look: [1, 0.4] }, keys = [[0, { ...PAL }]]
    for (const [s, a, b] of STROKES) keys.push([s - 0.12, { nh: tipTo(cw(a)), fh: [-12, -36], ta: -25, lean: 6, mouth: 'flat', look: [1, 0] }], [s + 0.28, { nh: tipTo(cw(b)), fh: [-12, -36], ta: -25, lean: 6, mouth: 'smile', look: [1, 0] }])
    keys.splice(7, 0, [1.42, PAL]); keys.splice(12, 0, [2.25, PAL])
    keys.push([3.05, PAL], [3.6, { nh: [8, -50], fh: [-6, -40], ta: -70, lean: -6, tilt: 10, eyes: 'happy', mouth: 'flat' }], [3.9, { nh: [20, -56], fh: [-6, -40], ta: -90, lean: -2, tilt: 4, eyes: 'open', mouth: 'o' }], [4.2, { nh: [20, -56], fh: [-6, -40], ta: -90, tilt: -6 }],
      [FINAL - 0.12, { nh: tipTo([CX0 + 0.62 * CW - 3, CY0 + 0.78 * CH - 3]), fh: [-12, -36], ta: -25, lean: 8, mouth: 'flat' }], [FINAL, { nh: tipTo([CX0 + 0.62 * CW, CY0 + 0.78 * CH]), fh: [-12, -36], ta: -25, lean: 10, eyes: 'closed', mouth: 'smile' }],
      [5.0, { nh: [2, -24], fh: [-4, -26], ta: 90, lean: -6, eyes: 'happy', mouth: 'open' }], [5.4, { nh: [2, -24], fh: [-4, -26], ta: 90, lean: -6, eyes: 'happy', mouth: 'smile' }],
      [FLIP, { nh: hp([CX0 + 6, CY0 + CH]), fh: [-12, -36], ta: 20, lean: 12 }], [5.95, { nh: hp([CX0 + 8, CY0 - 6]), fh: [-12, -36], ta: 20, lean: 0 }], [6.3, PAL], [6.6, PAL])
    const ps = { ...base, ...track(t, keys) }
    if (stepping) Object.assign(ps, stride((t < 4 ? seg(t, 3.05, 3.5) : 1 - seg(t, 4.25, 4.6)) * -1 + 1, false), { nh: ps.nh, fh: ps.fh })
    const dip = [1.42, 2.25, 3.05].some(d => t > d - 0.1 && t < d + 0.1), brushCol = t < 1.5 ? PAINT.sky : t < 2.3 ? (t < 1.9 ? PAINT.hill : PAINT.sun) : t < 3.0 ? PAINT.leaf : PAINT.red
    // easel, paint jars on a stool, the pad on the easel
    prop(p, g => {
      limb(g, [EX - 14, 0], [EX - 2, CY0 - 8], 1.6, 1.4, WOOD, 3.4); limb(g, [EX + 14, 0], [EX + 2, CY0 - 8], 1.6, 1.4, WOOD, 3.4); limb(g, [EX + 4, 0], [EX + 1, CY0 - 6], 1.4, 1.2, WOOD, 2.4)
      slab(g, EX, CY0 + CH + 3, CW / 2 + 3, 1.8, WOOD); slab(g, EX, CY0 - 2, 6, 1.6, WOOD)
      g.shade(CX0 - 1, CY0 - 1, CX0 + CW, CY0 + CH, () => PAPER[4])
      const SX = 64; for (const lx of [SX - 7, SX + 7]) limb(g, [lx, 0], [lx, -14], 1.4, 1.4, WOOD, 3); slab(g, SX, -15, 10, 2, WOOD)
      ;[[SX - 5, PAINT.red], [SX + 1, PAINT.sun], [SX + 7, PAINT.sky]].forEach(([jx, c]) => { block(g, jx, -20, 2.4, 3.5, 4, (u, v) => s3(STEEL, 3.6 - u - v)); g.set(jx, -24, c); g.set(jx - 1, -24, c) })
      limb(g, [SX - 1, -24], [SX + 3, -34], 0.7, 0.7, WOOD, 3)
    })
    // the art itself; the flip lifts the finished sheet over the top to a fresh one
    const fu = seg(t, FLIP + 0.05, 5.95)
    if (t < FLIP + 0.05) canvasArt(p, CX0, CY0, CW, CH, t)
    else if (fu < 1) { const hh = Math.round(CH * (1 - fu)); if (fu < 0.5) { p.rect(CX0, CY0, CW, hh, PAINT.sky); p.rect(CX0, CY0 + Math.round(hh * 0.6), CW, Math.round(hh * 0.4), PAINT.hill) } else p.rect(CX0, CY0 - Math.round(CH * (fu - 0.5)), CW, Math.round(CH * (fu - 0.5)) + 1, PAPER[2]); p.rect(CX0, CY0 + hh, CW, 1, PAPER[1]) }
    // palette in the far hand, behind the body
    const F = at(x, ps, 'fh')
    prop(p, g => { block(g, F[0] - 3, F[1] + 1, 8, 3, 2, (u, v) => s3(PALE, 4.4 - u * 0.8 - v * 1.4)); [PAINT.red, PAINT.sun, PAINT.sky, PAINT.hill].forEach((c, i) => { g.set(F[0] - 8 + i * 3, F[1], c); g.set(F[0] - 7 + i * 3, F[1], c) }) })
    x.shadow(ax, 0, 12 * k)
    actor(p, x, ps, (g, h, a, kk) => { const c = Math.cos(a), s = Math.sin(a); limb(g, [h[0] - c * 3 * kk, h[1] - s * 3 * kk], [h[0] + c * 9 * kk, h[1] + s * 9 * kk], 0.9, 0.7, WOOD, 3.5); ball(g, h[0] + c * 11 * kk, h[1] + s * 11 * kk, 1.4, 1.4, [INK, brushCol, brushCol, brushCol, W]) })
    if (dip) sparkle(p, F[0] - 4, F[1] - 2, 2, W, brushCol, 0.6)
    // sparkle on the last dab and on the admired work
    const fa = t - FINAL
    if (fa > 0 && fa < 0.6) { const u = fa / 0.6; sparkle(p, CX0 + 0.62 * CW, CY0 + 0.78 * CH, 7 * Math.sin(u * Math.PI), W, C('#ffe066'), 1); p.glow(CX0 + 0.62 * CW, CY0 + 0.78 * CH, 18 * (1 - u), C('#fff0a0'), 0.5) }
    if (t > 5.0 && t < FLIP) for (let i = 0; i < 3; i++) { const u = ((t - 5) * 1.6 + i / 3) % 1; sparkle(p, CX0 + 4 + i * 14, CY0 - 4 - u * 10, 2.5 * Math.sin(u * Math.PI), W, C('#ffe066'), 0.9) }
  },
}

// A cardboard box rotated by a around its centre: flaps seam, tape, a label.
const CARD = ramp(['#3a2210', '#6e4a24', '#a8783e', '#d0a060', '#ecc890'])
function box(g, cx, cy, w, h, a, seed = 0) { rot(g, cx, cy, Math.max(w, h), a, (u, v) => { if (Math.abs(u) > w / 2 || Math.abs(v) > h / 2) return 0; if (Math.abs(u) < 1 && v < 0) return STRAW[4]; if (Math.abs(v + h / 2 - 2) < 0.6) return CARD[1]; if (seed % 2 && u > w * 0.1 && u < w * 0.4 && v > 0 && v < h * 0.35) return PAPER[4]; return s3(CARD, 3.6 - u / w * 1.4 - v / h * 1.8) }) }

export const carryBoxes = {
  id: 'daily/carry-boxes', name: 'Box tower', ...STAGE, duration: 5.4, scene: 'plaza',
  desc: 'Walks across the plaza with a wobbling tower of boxes, trips on a pebble, the tower leans and the top box slides off the edge, a frantic shuffle catches it, a relieved sigh, and off it goes.',
  tags: ['carry', 'boxes', 'balance', 'wobble', 'stumble', 'funny'],
  cast: { default: 'goblin-gunner', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, TRIP = 2.0, OK = 3.2, PB = -14
    const ax = t < TRIP ? lerp(-175, -22, t / TRIP) : t < OK ? -22 + 18 * ease.outQuad(seg(t, TRIP, 2.4)) - 10 * Math.sin(seg(t, 2.3, 2.9) * Math.PI * 2) * (1 - seg(t, 2.3, 2.9)) + 6 * seg(t, 2.9, OK) : lerp(2, 175, (t - OK) / (5.4 - OK))
    const walking = t < TRIP || t > OK, ph = walking ? (t < TRIP ? t / TRIP * 4 : (t - OK) / (5.4 - OK) * 4.6) : 0
    const st = seg(t, TRIP, OK), lean = track(t, [[TRIP, { v: 0 }], [2.25, { v: 0.3 }], [2.55, { v: -0.2 }], [2.8, { v: 0.08 }], [3.0, { v: 0 }]]).v
    const wob = walking ? Math.sin(ph * TAU * 2) * 0.035 : 0
    const HOLD = { nh: [19, -34], fh: [15, -36] }
    let pose = walking ? { ...stride(ph % 1, false), ...HOLD, eyes: 'open', mouth: 'flat' } : track(t, [[TRIP, { ...REST, ...HOLD, nf: [9, -8], ff: [-6, 0], lean: 16, eyes: 'hurt', mouth: 'o' }], [2.3, { ...REST, ...HOLD, nf: [12, 0], ff: [-4, 0], lean: 18, crouch: 4, eyes: 'hurt', mouth: 'grit' }],
      [2.5, { ...REST, ...HOLD, nf: [4, 0], ff: [-12, -6], lean: -10, eyes: 'open', mouth: 'grit' }], [2.7, { ...REST, ...HOLD, nf: [10, -5], ff: [-6, 0], lean: 8, mouth: 'grit' }], [2.9, { ...REST, ...HOLD, lean: -2, eyes: 'closed', mouth: 'flat' }], [OK, { ...REST, ...HOLD, eyes: 'happy', mouth: 'smile' }]])
    const ps = { ...REST, ...pose, x: ax, face: 1, lean: (pose.lean ?? 0) + lean * 30, tilt: -lean * 20, nh: [HOLD.nh[0] + lean * 10, HOLD.nh[1]], fh: [HOLD.fh[0] + lean * 10, HOLD.fh[1]] }
    // pebble: sits on the path until the toe catches it, then skitters away
    const pa = t - TRIP, rk = pa > 0 && pa < 0.8 ? Math.sin(pa * 30) * Math.exp(-pa * 6) * 0.5 : 0
    prop(p, g => rot(g, PB, -1, 6, rk, (u, v) => (Math.abs(u) < 5 && v > -3 && v < 2 && (u / 5) ** 4 + ((v + 0.5) / 2.5) ** 4 < 1 ? s3(STONE, 3.6 - u * 0.2 - v * 0.6) : 0)))
    x.shadow(ax, 0, 13 * k)
    actor(p, x, ps)
    // the tower: each box rides on the one below, the lean grows with height; the top box slides off and back
    const L = at(x, ps, 'nh'), F = at(x, ps, 'fh'), B = [(L[0] + F[0]) / 2 + 3, (L[1] + F[1]) / 2 - 4], slide = 10 * Math.sin(seg(t, TRIP + 0.1, 2.6) * Math.PI)
    const SZ = [[20, 13], [18, 12], [19, 11], [16, 10], [12, 9]]
    let cx = B[0], cy = B[1] + 6, ang = 0
    prop(p, g => SZ.forEach(([w, h], i) => {
      const a0 = ang + (lean * 0.7 + wob) * (i ? 1 : 0.4), dx = i === 4 ? slide : 0
      const mx = cx + Math.sin(a0) * h / 2 + Math.cos(a0) * dx, my = cy - Math.cos(a0) * h / 2 + Math.sin(a0) * dx
      box(g, mx, my, w * k, h * k, a0 + (i === 4 ? slide * 0.03 : 0), i)
      cx = mx + Math.sin(a0) * h / 2 * k; cy = my - Math.cos(a0) * h / 2 * k; ang = a0
    }))
    if (t > TRIP && t < TRIP + 0.5) { p.text('!', ax + 4, -110 * k, C('#ffd23a'), { scale: 2, outline: INK }); dust(p, ax + 6, 0, t - TRIP, { n: 5, size: 0.7, seed: 3 }) }
    dust(p, ax, 0, t - 2.5, { n: 4, size: 0.6, seed: 5, dir: -1 }); dust(p, ax + 4, 0, t - 2.7, { n: 4, size: 0.6, seed: 6, dir: 1 })
    if (t > 2.95 && t < 3.7) { const u = seg(t, 2.95, 3.7), H0 = at(x, ps, 'head'); bead(p, H0[0] - 8 * k, H0[1] - 6 * k + u * 12, 1.8); p.text('phew', H0[0] - 34, H0[1] - 18 * k - u * 6, W, { outline: INK, a: 1 - u * u }) }
  },
}

// Campfire: ring of stones, crossed logs, licking flames (size s), embers, warm light. Loop-safe on D.
function campfire(p, fx, t, D, s = 1) {
  prop(p, g => { limb(g, [fx - 11, -2], [fx + 9, -6], 2.4, 2.4, WOOD, 3.4); limb(g, [fx + 11, -2], [fx - 9, -6], 2.4, 2.4, WOOD, 3); for (let i = -2; i <= 2; i++) ball(g, fx + i * 6.5, -1 - (Math.abs(i) < 2 ? 1 : 0), 3, 2.4, STONE) })
  p.glow(fx, -14, 90 * s, C('#ff7a1a'), 0.22 + 0.04 * Math.sin(t * 17)); p.glow(fx, -10, 26 * s, C('#ffd060'), 0.5)
  for (let i = 0; i < 10; i++) { const u = ((t / D) * Math.round(D / 0.55) + i / 10) % 1; firePuff(p, fx + Math.sin(i * 2.3 + u * 5) * 5 * (1 - u), -5 - u * 26 * s, 1 - u, (6 - i % 3) * s * (1 - u * 0.4), i * 0.37, FIRE_RAMP) }
  for (let i = 0; i < 6; i++) { const u = ((t / D) * Math.round(D / 1.4) + i / 6) % 1; p.px(fx + Math.sin(u * 9 + i) * 8 + (i - 3) * 2, -14 - u * 60 * s, u < 0.5 ? C('#ffe066') : C('#ff8a2a')) }
}
// Guitar over the lap: body centre (cx, cy), neck rising at a toward the far hand.
function guitar(g, cx, cy, a, k) {
  const c = Math.cos(a), s = Math.sin(a), q = (d, o = 0) => [cx + c * d * k - s * o * k, cy + s * d * k + c * o * k]
  const [nx, ny] = q(24); limb(g, q(4), [nx, ny], 1.5 * k, 1.3 * k, WOOD, 3); rot(g, nx + c * 2 * k, ny + s * 2 * k, 5 * k, a, (u, v) => (Math.abs(u) < 3 * k && Math.abs(v) < 2 * k ? s3(WOOD, 2.6 - v / k * 0.5) : 0))
  rot(g, cx, cy, 10 * k, a, (u, v) => { u /= k; v /= k; const lo = ((u + 2.5) / 6.5) ** 2 + (v / 5.5) ** 2 < 1, up = ((u - 4.5) / 4.2) ** 2 + (v / 4.3) ** 2 < 1; if (!lo && !up) return 0; if ((u - 1.4) ** 2 + v * v < 3) return INK; if (Math.abs(u + 5.2) < 0.6 && Math.abs(v) < 2.2) return WOOD[1]; return s3(MEAT, 4.6 - v / 5.5 * 1.6 - u / 6 * 0.6 - ((u + 2.5) ** 2 / 42 + v * v / 30 > 0.75 ? 2 : 0)) })
  g.line(...q(-5), ...q(24.5), PAPER[4])
}
export const playGuitar = {
  id: 'daily/play-guitar', name: 'Campfire song', ...STAGE, duration: 6, scene: 'night',
  desc: 'Sits on a log by the campfire strumming a guitar, notes floating up into the night with the embers, then flings out a big final chord that flares the fire and bursts a ring of notes.',
  tags: ['music', 'guitar', 'campfire', 'night', 'notes', 'cozy'],
  cast: { default: 'elf-archer', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, ax = -28, FX = 34, CH = 4.6, env = 1 - sm(4.25, 4.45, t) * (1 - sm(5.5, 5.95, t)), str = Math.sin(t * TAU * 2) * env
    const crouch = x.spec.skel.hip - 15, base = { ...REST, x: ax, face: 1, crouch, nf: [15, 0], ff: [10, 0], lean: 6 + Math.abs(str) * 2 }
    const Hp = at(x, base, 'hip'), GA = -24 * DEG, GB = [Hp[0] + 6 * k, Hp[1] - 4 * k], NK = [GB[0] + Math.cos(GA) * 30 * k, GB[1] + Math.sin(GA) * 30 * k]
    const PLAY = { nh: toPose(x, base, [GB[0] + 7 * k, GB[1] - 2 * k + str * 3.5 * k]), fh: toPose(x, base, NK), tilt: -6 + str * 3, eyes: 'happy', mouth: 'open' }
    const pose = track(t, [[0, PLAY], [4.25, PLAY], [CH - 0.14, { ...PLAY, nh: toPose(x, base, [GB[0] + 2 * k, GB[1] - 9 * k]), lean: 2, tilt: -10, eyes: 'closed', mouth: 'flat' }], [CH, { ...PLAY, nh: [30, -62], lean: 10, tilt: 8, eyes: 'closed', mouth: 'open' }], [5.3, { ...PLAY, nh: [28, -58], lean: 8, tilt: 6, eyes: 'happy', mouth: 'smile' }], [5.95, PLAY], [6, PLAY]])
    const ps = { ...base, ...pose, nh: t < 4.25 || t > 5.95 ? PLAY.nh : pose.nh }
    const flare = 1 + 0.5 * Math.exp(-Math.max(0, t - CH) * 3) * (t > CH ? 1 : 0)
    // log seat, a pack and a lantern; the fire
    prop(p, g => { capsule(g, ax - 22 * k, -6 * k, ax + 14 * k, -6 * k, 6 * k, 6 * k, (u, s2) => s3(WOOD, 3.4 - s2 * 1.4 - (Math.round(u * 20) % 5 === 0 ? 1 : 0))); block(g, ax + 14 * k, -6 * k, 3, 6 * k, 2, (u, v) => (u * u + v * v > 0.5 ? WOOD[2] : PALE[4]))
      block(g, -96, -10, 9, 10, 3, (u, v) => s3(VELVET, 3.4 - u - v)); slab(g, -96, -18, 7, 2, WOOD) })
    campfire(p, FX, t, x.D, flare)
    x.shadow(ax, 0, 14 * k)
    actor(p, x, ps, null, (g, J, Q, kk) => { const o = at(x, ps, 'hip'), d = (w) => [(w[0] - ps.x) + J.hip[0] - (o[0] - ps.x), w[1] - o[1] + J.hip[1]]; const b = d(GB); guitar(g, b[0], b[1], GA, kk * 1.45) })
    // notes from each strum (loop-safe ages), the chord burst, sparkles
    const S = [], cols = [C('#ffe066'), C('#8ad8ff'), C('#ff9ad0'), C('#b8f07a')]
    for (let i = 0; i < 9; i++) S.push(0.25 + i * 0.5)
    S.push(5.75)
    S.forEach((s0, i) => { const a = (t - s0 + x.D) % x.D; if (a > 1.6) return; const u = a / 1.6; if (Math.floor(a * 12) % 9 === 8 && u > 0.7) return; note(p, GB[0] + 4 + u * 26 + Math.sin(u * 7 + i) * 4, GB[1] - 10 - u * 60, cols[i % 4], i % 3 === 1) })
    const ca = t - CH
    if (ca > 0 && ca < 1.3) { const u = ca / 1.3; for (let j = 0; j < 7; j++) { const an = -Math.PI * (0.1 + 0.8 * j / 6); if (u < 0.85 || Math.floor(ca * 14) % 2) note(p, GB[0] + Math.cos(an) * 46 * ease.outCubic(u), GB[1] - 6 + Math.sin(an) * 40 * ease.outCubic(u), cols[j % 4], j % 2 === 0) }
      if (ca < 0.3) { p.ring(GB[0], GB[1], 6 + ca * 120, 2, C('#fff0a0'), 1 - ca / 0.3); p.glow(GB[0], GB[1], 30, C('#ffe066'), 0.5 * (1 - ca / 0.3)) } }
  },
}

// ---------- water
// Sea seen from the front (matches the sea backdrop) so hulls and bodies can sit in it; wave crests loop on D.
function seaFront(p, top, t, D, x0 = -132, x1 = 132) {
  const w1 = TAU * Math.round(D * 4 / TAU) / D, w2 = TAU * Math.round(D * 2.5 / TAU) / D, w3 = TAU * Math.round(D * 1.5 / TAU) / D
  for (let x = x0; x < x1; x++) { const w = top + Math.round(Math.sin(x * 0.11 + t * w1) * 1.2 + Math.sin(x * 0.05 - t * w2)); for (let y = w; y < 24; y++) p.px(x, y, y < -1 ? H('#2a6aa8') : H('#2460a0')); p.px(x, w, WATER[4]); if (Math.sin(x * 0.11 + t * w1) > 0.8) p.px(x, w - 1, WATER[6]) }
  for (let y = top + 5; y < 24; y += 5) for (let x = x0; x < x1; x += 16) { const o = Math.sin(t * w3 + y * 0.3 + x * 0.05) * 4; p.rect(x + o, y, 6, 1, C('#6aa8e0')) }
}
// Lily pads and reeds for a lake edge, swaying on the loop.
function lakeEdge(p, t, D, pads, reeds) {
  const w = TAU / D
  prop(p, g => {
    for (const [rx, h] of reeds) for (let j = 0; j < 4; j++) { const bx = rx + j * 3, sw = Math.sin(t * w * 2 + j + rx) * 2; limb(g, [bx, 8], [bx + sw, 8 - h + j * 3], 1, 0.8, LEAF, 3.4); if (j % 2) block(g, bx + sw, 9 - h + j * 3, 1.6, 4, 2, (u, v) => s3(WOOD, 3.6 - u - v)) }
    for (const [px, py, r] of pads) block(g, px + Math.sin(t * w + px) * 1, py, r, r * 0.35, 2, (u, v) => (Math.abs(Math.atan2(v, u) - 0.5) < 0.3 ? 0 : s3(LEAF, 3.8 - u * 0.6 - v * 1.4)))
  }, -40, 70)
}
export const rowboat = {
  id: 'water/rowboat', name: 'Rowboat', ...STAGE, duration: 6, scene: 'sea',
  desc: 'Rows a little wooden boat across the lake facing the stern: reach, dip, pull, the boat surges with every stroke, oars dripping and leaving swirls and ripples behind.',
  tags: ['row', 'boat', 'lake', 'oars', 'ripples', 'water'],
  cast: { default: 'pirate', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, WL = -4, D = x.D, ph = (t % 1), drive = ph < 0.45
    const surge = u => u - 0.5 + (Math.sin((u * D) * TAU) * 0.08) / D * 6
    const bx = lerp(-190, 190, surge(t / D) + 0.5), bob = Math.sin(t * TAU * 2 / 1) * 0.6, GW = WL - 9 + bob
    const crouch = x.spec.skel.hip - 12, CAT = { nh: [19, -31], fh: [16, -32], lean: 26, mouth: 'grit', eyes: 'open' }, FIN = { nh: [1, -36], fh: [-2, -37], lean: -16, mouth: 'flat', eyes: 'closed' }
    const u = drive ? ph / 0.45 : (ph - 0.45) / 0.55, e = ease.inOutQuad(u)
    const pose = drive ? { nh: [lerp(19, 1, e), -31 - 5 * Math.sin(u * Math.PI * 0.5 + 0.2)], fh: [lerp(16, -2, e), -32 - 5 * Math.sin(u * Math.PI * 0.5)], lean: lerp(26, -16, e), mouth: u < 0.6 ? 'grit' : 'flat', eyes: 'open' }
      : { nh: [lerp(1, 19, e), -27 - 3 * Math.sin(u * Math.PI)], fh: [lerp(-2, 16, e), -28 - 3 * Math.sin(u * Math.PI)], lean: lerp(-16, 26, e), mouth: 'smile', eyes: u > 0.2 && u < 0.6 ? 'happy' : 'open' }
    const ps = { ...REST, ...pose, x: bx - 2, y: bob, face: -1, crouch, nf: [-12, -2], ff: [-15, -2], tilt: -pose.lean * 0.3 }
    // swirls left in the water at each catch (fixed in the lake, so they trail behind)
    for (let i = 0; i < 8; i++) { const s0 = Math.floor(t) - i, a = t - s0 - 0.45; if (a < 0) continue; const sx = lerp(-190, 190, surge(((s0 + 0.45) % D + D) % D / D) + 0.5) + 30; if (a < 2.4) { oval(p, sx, WL + 3, 3 + a * 5, 1 + a * 0.8, WATER[a < 0.8 ? 5 : 4], a / 2.4); if (a < 1.2) p.px(sx, WL + 3, WATER[6]) } }
    lakeEdge(p, t, D, [[-104, 2, 9], [-80, 6, 6], [96, 4, 8]], [])
    x.shadow(bx, WL, 0)
    actor(p, x, ps)
    // hull: planks, ribs, raised bow; then the near oar through its lock
    prop(p, g => {
      g.poly([[bx - 32, GW], [bx + 36, GW - 5], [bx + 30, GW + 6], [bx + 18, GW + 11], [bx - 22, GW + 11], [bx - 32, GW + 3]], (xx, yy) => { const v = yy - GW, row = Math.floor(v / 3.2); return Math.abs(v - row * 3.2) < 0.7 ? WOOD[1] : s3(WOOD, 4 - v / 11 * 2 - (row & 1) * 0.4) })
      g.line(bx - 32, GW, bx + 36, GW - 5, PALE[4]); for (const rx of [-18, 0, 18]) g.line(bx + rx, GW + 1, bx + rx, GW + 9, WOOD[1])
    })
    const Hn = at(x, ps, 'nh'), B = drive ? [bx + lerp(30, -40, e), WL + 4] : [bx + lerp(-40, 30, e), WL - 4 - 7 * Math.sin(u * Math.PI)], dx = B[0] - Hn[0], dy = B[1] - Hn[1], L = Math.hypot(dx, dy) || 1
    const lk = clamp((GW - 1 - Hn[1]) / (dy || 1)), LK = [Hn[0] + dx * lk, Hn[1] + dy * lk]
    prop(p, g => { limb(g, [Hn[0] - dx / L * 5, Hn[1] - dy / L * 5], B, 1.1, 1.1, PALE, 3.6); rot(g, B[0] - dx / L * 4, B[1] - dy / L * 4, 7, Math.atan2(dy, dx), (uu, vv) => (Math.abs(uu) < 6 && Math.abs(vv) < 2.2 ? s3(PALE, 3.6 - vv) : 0)); ball(g, LK[0], LK[1], 1.6, 1.6, STEEL) })
    seaFront(p, WL, t, D)
    // catch splash, drips off the lifted blade, bow wave
    const ca = (t - 0.0 + D) % 1
    if (ca < 0.5) spray(p, B[0], WL, ca, { n: 6, size: 0.6, seed: Math.floor(t) + 3 })
    if (!drive && u < 0.7) for (let i = 0; i < 3; i++) { const dd = ((t * 3 + i / 3) % 1); bead(p, B[0] + (i - 1) * 2, B[1] + 2 + dd * (WL - B[1] - 2), 1) }
    if (drive) ripples(p, B[0], WL + 2, ph, 1, 0.5)
    for (let i = 0; i < 4; i++) { const w = ((t * 1.6 + i / 4) % 1); p.rect(bx + 34 - w * 70, WL + 1 + Math.round(w * 2), Math.round(5 - w * 3), 1, WATER[w < 0.4 ? 6 : 5]) }
    lakeEdge(p, t, D, [[-60, 14, 7], [40, 15, 10]], [[-128, 26], [110, 30]])
  },
}

// A gold coin seen spinning: w 0..1 is how much of its face shows.
function coin(p, x, y, w = 1) { const rx = Math.max(0.6, 2.6 * Math.abs(w)); p.ellipse(x, y, rx + 1, 3.6, INK); p.ellipse(x, y, rx, 2.6, GOLD[3]); if (rx > 1.4) { p.ellipse(x - 0.5, y - 0.5, rx * 0.5, 1.4, GOLD[4]); p.px(x - rx * 0.5, y - 1.5, W) } else p.rect(x, y - 2, 1, 4, GOLD[2]) }
// A falling stream of water from a to b with a sag; dashes travel down it on the loop.
function stream(p, a, b, sag, t, D, w = 2) { const n = 18, sp = Math.round(D * 3) / D; for (let i = 0; i <= n; i++) { const u = i / n, xx = lerp(a[0], b[0], u), yy = lerp(a[1], b[1], u) - Math.sin(u * Math.PI) * sag + u * u * 4; p.rect(xx - w / 2, yy, w, 2, WATER[3]); if (((u - t * sp) % 0.25 + 0.25) % 0.25 < 0.07) p.rect(xx - w / 2, yy, w, 1, WATER[6]); else p.px(xx - w / 2, yy, WATER[5]) } }

export const wishingFountain = {
  id: 'water/wishing-fountain', name: 'Wishing fountain', ...STAGE, duration: 5.2, scene: 'plaza',
  desc: 'Takes out a coin, holds it up to catch the light, flicks it spinning into the plaza fountain, splash and ripples, a column of golden glitter rises while it clasps its hands and makes a wish, then hops for joy.',
  tags: ['wish', 'coin', 'fountain', 'sparkle', 'plaza', 'water'],
  cast: { default: 'fox-courier', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, ax = -58, FX = 44, RIM = -18, TOSS = 1.55, LAND = 2.3, D = x.D, CL = [FX - 14, RIM + 1]
    const WISH = { nh: [11, -46], fh: [10, -47], lean: 6, eyes: 'closed', mouth: 'smile', tilt: -6 }
    const hop = Math.max(0, Math.sin(seg(t, 4.3, 4.65) * Math.PI)) * 7
    const ps = { ...REST, x: ax, face: 1, lift: hop, lean: breath(t, D, 4), ...track(t, [[0, { look: [1, 0.2] }], [0.55, { look: [1, 0.2] }], [0.8, { nh: [2, -30], fh: [-4, -34], look: [0.3, 0.8] }], [1.1, { nh: [14, -62], look: [0.6, -1], eyes: 'open', mouth: 'o' }],
      [1.35, { nh: [14, -62], look: [0.6, -1], mouth: 'o' }], [TOSS - 0.1, { nh: [0, -50], lean: -8, mouth: 'flat' }], [TOSS, { nh: [24, -60], lean: 12, mouth: 'open', eyes: 'happy' }], [2.1, { nh: [20, -52], lean: 8, look: [1, 0.6] }], [2.5, WISH], [4.1, WISH],
      [4.3, { nh: [16, -66], fh: [8, -64], eyes: 'happy', mouth: 'open', crouch: 5 }], [4.65, { nh: [18, -72], fh: [10, -70], eyes: 'happy', mouth: 'open' }], [5.2, { look: [1, 0.2] }]]) }
    // fountain: back rim, pool, pillar and upper bowl, front wall
    prop(p, g => {
      block(g, FX, RIM, 40, 7, 2, (u, v) => (v > 0 ? 0 : s3(STONE, 4.2 - v)))
      block(g, FX, RIM + 1, 36, 5, 2, (u, v) => s3(WATER, 3.4 - v * 1.4 + Math.sin(u * 9 + t * TAU * 2 / D * 2) * 0.4))
      slab(g, FX, RIM - 14, 4, 14, STONE, 6); block(g, FX, -46, 15, 5, 2, (u, v) => (v < -0.2 ? s3(WATER, 4) : s3(STONE, 4 - u - v * 0.8))); slab(g, FX, -52, 2.5, 4, STONE, 4); ball(g, FX, -57, 3, 3, GOLD)
      g.shade(FX - 40, RIM, FX + 40, 0, (xx, yy) => { const row = Math.floor((yy - RIM) / 5), col = Math.floor((xx - FX + 40 + (row & 1) * 6) / 12); return (yy - RIM) % 5 < 1 || (xx - FX + 40 + (row & 1) * 6) % 12 < 1 ? STONE[1] : s3(STONE, 3.6 - (xx - FX) / 40 - (yy - RIM) / 18 + (col % 3 === 0 ? 0.3 : 0)) })
      block(g, FX, RIM, 41, 2, 2, (u, v) => (v < 0 ? 0 : s3(STONE, 4.4 - u * 0.8)))
      for (const [cx, cy] of [[FX + 8, RIM + 2], [FX + 20, RIM + 1], [FX - 6, RIM + 3]]) g.set(cx, cy, GOLD[4])
    })
    // jets: the top spout into the bowl, overflow sheets into the pool
    for (const d of [-1, 1]) { stream(p, [FX, -60], [FX + d * 12, -48], 8, t, D, 2); stream(p, [FX + d * 15, -47], [FX + d * 26, RIM + 2], 4, t + 0.3, D, 2) }
    for (const d of [-1, 1]) spray(p, FX + d * 26, RIM + 1, ((t / D) * Math.round(D / 0.5)) % 1 * 0.5, { n: 3, size: 0.3, seed: d + 5 })
    x.shadow(ax, 0, 12 * k, hop)
    actor(p, x, ps)
    // the coin: in the hand, glinting, then spinning through the air into the pool
    const H0 = at(x, ps, 'nh')
    if (t > 0.85 && t < TOSS) { coin(p, H0[0] + 2, H0[1] - 3, 1); if (t > 1.1 && t < 1.4) { const u = seg(t, 1.1, 1.4); sparkle(p, H0[0] + 1, H0[1] - 5, 6 * Math.sin(u * Math.PI), W, GOLD[4], 1); p.glow(H0[0] + 1, H0[1] - 5, 14, GOLD[3], 0.5 * Math.sin(u * Math.PI)) } }
    const fu = seg(t, TOSS, LAND)
    if (fu > 0 && fu < 1) { const S0 = at(x, { ...ps, ...track(TOSS, [[0, { nh: [24, -60], lean: 12 }]]) }, 'nh'), cx = lerp(S0[0], CL[0], fu), cy = lerp(S0[1], CL[1], fu) - Math.sin(fu * Math.PI) * 44; coin(p, cx, cy, Math.cos(fu * 22)); p.px(cx - (CL[0] - S0[0]) * 0.03, cy + 3, GOLD[2]) }
    const la = t - LAND
    spray(p, CL[0], CL[1], la, { n: 7, size: 0.55, seed: 21 }); ripples(p, CL[0], CL[1] + 1, la, 3, 0.5)
    if (la > 0 && la < 2.0) { const u = la / 2.0; for (let i = 0; i < 9; i++) { const r = rng(60 + i), v = (u * 1.4 + r.next()) % 1, sx = CL[0] + Math.sin(v * 6 + i) * 6 * (0.4 + v), sy = CL[1] - v * 70; sparkle(p, sx, sy, 2.4 * Math.sin(v * Math.PI) * (1 - u * u), W, i % 2 ? GOLD[4] : C('#fff6c0'), 0.9) } p.glow(CL[0], CL[1] - 20, 30, GOLD[3], 0.25 * Math.sin(u * Math.PI)) }
    if (t > 2.6 && t < 4.2) { const u = seg(t, 2.6, 4.2), Hd = at(x, ps, 'head'); for (let i = 0; i < 2; i++) { const v = (u * 2 + i / 2) % 1; heart(p, Hd[0] + 6 + i * 6 + Math.sin(v * 6) * 2, Hd[1] - 18 * k - v * 24, 0.8, 1 - v * v, i ? C('#ffd23a') : C('#ff5a7a')) } }
    if (t > 4.3 && t < 4.9) { const u = seg(t, 4.3, 4.9); for (let i = 0; i < 4; i++) sparkle(p, ax - 16 + i * 10, -96 * k - u * 10 - (i % 2) * 6, 3 * Math.sin(u * Math.PI), W, GOLD[4], 0.9) }
  },
}

// Wooden bucket centred at (cx, cy) tilted by a; full shows water at the mouth.
function pail(g, cx, cy, a, full = 1, sz = 1) {
  rot(g, cx, cy, 12 * sz, a, (u, v) => { u /= sz; v /= sz; const w = 6 - (v + 6) * 0.1; if (v < -6 || v > 5 || Math.abs(u) > w) return 0; if (v < -5 && full && Math.abs(u) < w - 1) return WATER[4]; return Math.abs(v + 3) < 0.8 || Math.abs(v - 3) < 0.8 ? s3(STEEL, 3.4 - u * 0.3) : s3(WOOD, 3.8 - u / w * 1.4 - (Math.round(u) % 3 === 0 ? 0.6 : 0)) })
  const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i <= 10; i++) { const an = Math.PI + (i / 10) * Math.PI, hu = Math.cos(an) * 6 * sz, hv = -6 * sz + Math.sin(an) * 5 * sz; g.set(cx + hu * c - hv * s, cy + hu * s + hv * c, STEEL[2]) }
}
export const wellBucket = {
  id: 'water/well-bucket', name: 'Village well', ...STAGE, duration: 6.6, scene: 'meadow',
  desc: 'Cranks the bucket up out of the stone well hand over hand, grabs it, gulps a long drink, splashes cold water on its face and shakes it off, then drops the bucket back down with the crank spinning.',
  tags: ['well', 'bucket', 'water', 'drink', 'splash', 'village'],
  cast: { default: 'dwarf-smith', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, ax = -30, FX = 40, WR = -26, AY = Math.round(-60 * k), CK = [FX - 30, AY], UP = 2.2, GRAB = 2.55, DROP = 4.75, D = x.D
    const th = t < UP ? -TAU * 3 * ease.inOutQuad(t / UP) : t < DROP ? -TAU * 3 : t < 5.5 ? -TAU * 3 * (1 - ease.outQuad(seg(t, DROP, 5.5))) : 0
    const crank = [CK[0] + Math.cos(th + 1.2) * 6, CK[1] + Math.sin(th + 1.2) * 6]
    const base = { ...REST, x: ax, face: 1 }, hp = w => toPose(x, base, w), RIMB = [FX - 16, WR - 6]
    const CR = { nh: hp(crank), fh: [6, -36], lean: 8 + Math.sin(th) * 4, mouth: 'grit', eyes: 'open', look: [1, -0.2] }
    const DRINK = { nh: [12, -58], fh: [9, -56], lean: -14, tilt: -18, eyes: 'closed', mouth: 'o' }
    const pose = t < UP ? CR : track(t, [[UP, CR], [GRAB, { nh: hp(RIMB), fh: hp([RIMB[0] - 3, RIMB[1]]), lean: 18 }], [2.85, { nh: [14, -50], fh: [10, -50], lean: 0, mouth: 'open' }], [3.0, DRINK], [3.5, { ...DRINK, tilt: -24 }],
      [3.7, { nh: [16, -52], fh: [12, -52], lean: 6, eyes: 'happy', mouth: 'open' }], [3.85, { nh: [12, -66], fh: [8, -64], lean: 2, tilt: 6, eyes: 'closed', mouth: 'grit' }], [4.3, { nh: [16, -48], fh: [12, -48], lean: 0, eyes: 'happy', mouth: 'open' }],
      [DROP - 0.1, { nh: hp(RIMB), fh: hp([RIMB[0] - 3, RIMB[1]]), lean: 18, eyes: 'open', mouth: 'smile' }], [DROP + 0.2, { nh: [10, -40], fh: [6, -38], lean: 0, eyes: 'happy', mouth: 'smile' }], [5.6, { nh: [10, -44], fh: [6, -40], look: [1, 0.8] }], [6.3, { ...CR, nh: hp([CK[0] + Math.cos(1.2) * 6, CK[1] + Math.sin(1.2) * 6]) }], [D, CR]])
    const shake = t > 3.95 && t < 4.3 ? Math.sin(t * 70) * 10 * (1 - seg(t, 3.95, 4.3)) : 0
    const ps = { ...base, ...pose, tilt: (pose.tilt ?? 0) + shake, nh: t < UP || t > 6.3 ? CR.nh : pose.nh }
    // bucket: rising in the shaft, in the hands, set on the rim, dropped back
    const N = at(x, ps, 'nh'), F2 = at(x, ps, 'fh'), held = t >= GRAB && t < DROP
    let bp, ba = 0, full = 1
    if (t < UP) bp = [FX, lerp(WR + 19, WR - 8, ease.inOutQuad(t / UP))]
    else if (t < GRAB) bp = [lerp(FX, RIMB[0] + 4, seg(t, UP, GRAB)), WR - 8 - Math.sin(seg(t, UP, GRAB) * Math.PI) * 6]
    else if (held) { bp = [(N[0] + F2[0]) / 2 + 5, (N[1] + F2[1]) / 2 + 2]; ba = t > 2.95 && t < 3.6 ? -1.6 : t > 3.7 && t < 3.95 ? -2.2 : 0; full = t < 3.75 ? 1 : 0 }
    else { const u = seg(t, DROP, DROP + 0.35); bp = [lerp(RIMB[0] + 4, FX, u), lerp(WR - 8, WR + 19, u * u) - Math.sin(u * Math.PI) * 6]; full = 0 }
    const inShaft = bp[1] > WR - 6 && !held
    // well: posts, roof, drum and rope, back rim; front wall over anything in the shaft
    prop(p, g => {
      for (const px of [FX - 22, FX + 22]) slab(g, px, (WR + AY - 14) / 2, 2.2, (WR - AY + 14) / 2, WOOD, 6, 3.4)
      g.poly([[FX - 32, AY - 14], [FX, AY - 34], [FX + 32, AY - 14]], (xx, yy) => (Math.floor((yy - AY + 34) / 4) % 2 ? RED[2] : RED[3]))
      g.line(FX - 32, AY - 14, FX + 32, AY - 14, RED[1]); capsule(g, FX - 22, AY, FX + 22, AY, 3.5, 3.5, (u, s2) => s3(WOOD, 3.6 - s2 * 1.5 - (Math.round(u * 30) % 4 === 0 ? 0.8 : 0)))
      block(g, FX, WR, 24, 5, 2, (u, v) => (v > 0 ? 0 : s3(STONE, 4 - v)))
      g.shade(FX - 21, WR - 4, FX + 21, WR + 2, (xx, yy) => (((xx - FX) / 21) ** 2 + ((yy - WR) / 4) ** 2 < 1 ? INK : 0))
    })
    const rope = (b) => { const top = [FX + 2, AY + 3]; for (let i = 0; i <= 30; i++) { const u = i / 30, sag = held ? Math.sin(u * Math.PI) * 8 : 0; p.px(lerp(top[0], b[0], u), lerp(top[1], b[1] - 6, u) + sag, i % 2 ? PALE[2] : PALE[4]) } }
    if (inShaft) { rope(bp); prop(p, g => pail(g, bp[0], bp[1], ba, full)) }
    prop(p, g => {
      g.shade(FX - 24, WR, FX + 24, 0, (xx, yy) => { const row = Math.floor((yy - WR) / 5), o = (row & 1) * 5; return (yy - WR) % 5 < 1 || (xx - FX + 24 + o) % 10 < 1 ? STONE[1] : s3(STONE, 3.8 - (xx - FX) / 24 * 1.2 - (yy - WR) / 26) })
      block(g, FX, WR, 25, 2.4, 2, (u, v) => (v < 0 ? 0 : s3(STONE, 4.4 - u)))
      limb(g, [CK[0] + 8, CK[1]], CK, 1.4, 1.4, STEEL, 3); limb(g, CK, crank, 1.2, 1.2, STEEL, 3.4); ball(g, crank[0], crank[1], 1.8, 1.8, WOOD)
    })
    x.shadow(ax, 0, 13 * k)
    if (!inShaft) rope(bp)
    actor(p, x, ps)
    if (!inShaft) prop(p, g => pail(g, bp[0], bp[1], ba, full))
    // drink drips, the face splash, the plunk down the well
    const Hd = at(x, ps, 'head'), fc = [Hd[0] + 6 * k, Hd[1] + 2 * k]
    if (t > 3.0 && t < 3.6) for (let i = 0; i < 3; i++) { const v = (t * 3 + i / 3) % 1; bead(p, fc[0] + 1, fc[1] + 2 + v * 14, 1) }
    spray(p, fc[0], fc[1] - 2, t - 3.78, { n: 12, size: 0.9, seed: 33, spread: 3.4, floor: 0 })
    if (t > 3.95 && t < 4.4) for (let i = 0; i < 6; i++) { const r = rng(90 + i), a = t - 3.95, an = r.range(0, TAU); bead(p, Hd[0] + Math.cos(an) * (8 + a * 70), Hd[1] + Math.sin(an) * (6 + a * 40) + 200 * a * a, 1.2) }
    if (t > DROP + 0.35 && t < DROP + 1.3) { const a = t - DROP - 0.35; spray(p, FX, WR - 2, a, { n: 6, size: 0.5, seed: 44, floor: WR - 1 }); if (a < 0.5) p.text('plunk', FX + 6, WR - 22 - a * 10, C('#cdf1ff'), { outline: INK }) }
    if (t < UP) for (let i = 0; i < 2; i++) { const v = (t * 2 + i / 2) % 1; if (bp[1] < WR) bead(p, bp[0] - 3 + i * 6, bp[1] + 6 + v * 20, 1) }
  },
}

// A little reef fish heading dir (±1), tail beating on phase.
function reefFish(p, x, y, dir, ph, body, fin) { x = Math.round(x); y = Math.round(y); const tw = Math.round(Math.sin(ph) * 1.2); p.ellipse(x, y, 5, 3, INK); p.poly([[x - dir * 4, y], [x - dir * 9, y - 3 + tw], [x - dir * 9, y + 3 + tw]], INK); p.ellipse(x, y, 4, 2, body); p.poly([[x - dir * 4, y], [x - dir * 8, y - 2 + tw], [x - dir * 8, y + 2 + tw]], fin); p.rect(x - 1, y - 2, 2, 1, mix(body, W, 0.5)); p.rect(x - dir, y - 1, 1, 3, fin); p.px(x + dir * 2, y - 1, INK) }
const DEEP = ['#2a7ac0', '#2470b4', '#1e64a6', '#1a5896', '#164c86', '#124076', '#0e3466'].map(C)
export const snorkelDive = {
  id: 'water/snorkel-dive', name: 'Snorkel dive', size: [256, 160], origin: [128, 76], fps: 30, loop: true, duration: 7.2, scene: 'sea',
  desc: 'Swims in at the surface, jackknifes and dives, glides along the reef past seaweed and a school of fish that scatters, trailing bubbles from the snorkel, then kicks up, breaks the surface and blows a spout of water out of the tube.',
  tags: ['snorkel', 'dive', 'underwater', 'fish', 'bubbles', 'water', 'swim'],
  cast: { default: 'frog-knight', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, D = x.D, SURF = -24, FL = 72, DIVE = 1.7, UNDER = 2.3, RISE = 4.7, BREAK = 5.35, w = TAU / D
    // the reef: banded depth, light shafts, sand, rocks, coral, swaying kelp
    for (let i = 0; i < 7; i++) p.rect(-132, SURF + i * 16, 264, 17, DEEP[i])
    for (let i = 0; i < 5; i++) { const lx = -110 + i * 52 + Math.sin(t * w + i) * 6; p.glowLine(lx, SURF + 2, lx - 26, FL - 10, 7, C('#9ad8ff'), 0.12) }
    prop(p, g => {
      g.shade(-132, FL - 6, 132, 96, (xx, yy) => { const top = FL - 4 + Math.round(Math.sin(xx * 0.06) * 2 + Math.sin(xx * 0.17) * 1); return yy < top ? 0 : s3(STRAW, 3.4 - (yy - top) * 0.25 + (hash(xx | 0, yy | 0) > 0.8 ? 0.8 : 0)) })
      for (const [rx, r] of [[-96, 9], [-84, 6], [58, 11], [74, 7]]) ball(g, rx, FL - r * 0.5, r, r * 0.8, STONE)
      for (const cx of [-40, 100]) for (let j = -2; j <= 2; j++) { const tip = [cx + j * 5 + Math.sin(j) * 2, FL - 12 - (2 - Math.abs(j)) * 5]; limb(g, [cx, FL - 3], tip, 1.6, 1.2, RED, 4.2); ball(g, tip[0], tip[1], 1.6, 1.6, RED, 5) }
      for (const [kx, h, ph] of [[-118, 70, 0], [-70, 54, 1.3], [-14, 44, 2.1], [30, 62, 0.6], [86, 50, 2.7], [120, 66, 1.9]]) { let px = kx, py = FL - 2; for (let s = 1; s <= 8; s++) { const nx = kx + Math.sin(t * w * 2 + ph + s * 0.5) * s * 0.9, ny = FL - 2 - h * s / 8; limb(g, [px, py], [nx, ny], 2 - s * 0.12, 1.9 - s * 0.12, LEAF, 3.6); if (s % 2) block(g, nx + 2.5, ny + 1, 2.6, 1.2, 2, (u, v) => s3(LEAF, 4 - v)); px = nx; py = ny } }
    }, -76, 162)
    // the swim path: surface crawl, jackknife, reef glide, kick up, surface crawl out
    const xs = t < DIVE ? lerp(-160, -66, t / DIVE) : t < UNDER ? lerp(-66, -40, seg(t, DIVE, UNDER)) : t < RISE ? lerp(-40, 54, seg(t, UNDER, RISE)) : t < BREAK ? lerp(54, 72, seg(t, RISE, BREAK)) : lerp(72, 168, seg(t, BREAK, D))
    const depth = t < DIVE ? SURF : t < UNDER ? lerp(SURF, 28, ease.inQuad(seg(t, DIVE, UNDER))) : t < RISE ? 28 + Math.sin(seg(t, UNDER, RISE) * Math.PI * 2) * 4 : t < BREAK ? lerp(28, SURF, ease.outQuad(seg(t, RISE, BREAK))) : SURF
    const ph = t * TAU * 1.5, arm = o => [38 + Math.cos(ph + o) * 18, -50 + Math.sin(ph + o) * 18], kick = Math.sin(t * TAU * 2) * 6
    const CRAWL = { lean: 72, nf: [-30, -12 + Math.sin(ph * 3) * 4], ff: [-34, -14 - Math.sin(ph * 3) * 4], nh: arm(0), fh: arm(Math.PI), tilt: -42, cy: 42, eyes: 'open', mouth: 'flat' }
    const PLUNGE = { lean: 140, tilt: -30, nf: [-12, -66], ff: [-16, -62], nh: [24, -8], fh: [22, -10], cy: 36, eyes: 'closed', mouth: 'flat' }
    const sw = Math.sin(t * TAU * 1.2)
    const GLIDE = { lean: 96, tilt: -62, nf: [-36, -30 + kick], ff: [-38, -34 - kick], nh: [40 - Math.max(0, sw) * 14, -42 + sw * 8], fh: [38 - Math.max(0, sw) * 14, -44 - sw * 6], cy: 36, eyes: 'open', mouth: 'flat' }
    const UPK = { lean: 30, tilt: 0, nf: [-4, 6 + kick], ff: [-10, 2 - kick], nh: [18, -86], fh: [12, -84], cy: 46, eyes: 'open', mouth: 'flat' }
    const pose = t < DIVE ? CRAWL : t < UNDER ? track(t, [[DIVE, CRAWL], [DIVE + 0.25, PLUNGE], [UNDER, GLIDE]]) : t < RISE ? GLIDE : t < BREAK ? track(t, [[RISE, GLIDE], [RISE + 0.3, UPK], [BREAK, { ...UPK, cy: 40 }]]) : track(t, [[BREAK, { ...UPK, cy: 40, eyes: 'happy', mouth: 'open' }], [BREAK + 0.5, { ...UPK, lean: 40, nh: [16, -60], fh: [10, -58], cy: 36, eyes: 'happy', mouth: 'open' }], [6.2, CRAWL], [D, CRAWL]])
    const { cy, ...q } = pose, ps = { ...REST, ...q, x: xs, y: depth + cy * k, face: 1, nh: t > 6.2 || t < DIVE ? CRAWL.nh : q.nh, fh: t > 6.2 || t < DIVE ? CRAWL.fh : q.fh }
    // a school of fish going the other way, scattering as the diver passes
    const FC = [[C('#ffb02c'), C('#f2622e')], [C('#ffe066'), C('#4a9aff')], [C('#ff8ab0'), C('#c84a8a')]]
    for (let i = 0; i < 7; i++) { const r = rng(120 + i), fx = 150 - ((t / D) * 320 + r.next() * 40 + i * 9) % 320, fy = 26 + r.range(-12, 12), dd = Math.hypot(fx - xs, fy - depth), push = Math.max(0, 1 - dd / 46) * 18 * Math.sign(fy - depth || 1); reefFish(p, fx, fy + push, -1, t * 20 + i, ...FC[i % 3]) }
    x.shadow(xs, FL - 2, 12 * k * clamp((depth + 10) / 44), Math.max(0, FL - 40 - depth))
    actor(p, x, ps)
    // snorkel mask and tube, riding the head
    const Hd = at(x, ps, 'head'), tr = ((ps.lean * 0.6 + ps.tilt) * DEG), fwd = [Math.cos(tr), Math.sin(tr)], up = [Math.sin(tr), -Math.cos(tr)]
    const M0 = [Hd[0] + fwd[0] * 5 * k + up[0] * 1.5 * k, Hd[1] + fwd[1] * 5 * k + up[1] * 1.5 * k], TT = [Hd[0] - fwd[0] * 2 * k + up[0] * 13 * k, Hd[1] - fwd[1] * 2 * k + up[1] * 13 * k]
    prop(p, g => { limb(g, [Hd[0] - fwd[0] * 3 * k + up[0] * 2 * k, Hd[1] - fwd[1] * 3 * k + up[1] * 2 * k], TT, 1.3, 1.3, ramp(['#5a1a08', '#c84a1a', '#ff8a2a', '#ffc070']), 2.6); rot(g, M0[0], M0[1], 5, tr, (u, v) => (Math.abs(u) < 2.2 && Math.abs(v) < 2.8 ? (u < -0.5 && v < -0.5 ? W : C('#8ae0ff')) : 0)) })
    // bubbles from the tube while under, popping at the surface
    for (let i = 0; i < 14; i++) { const s0 = DIVE + 0.3 + i * 0.22; if (s0 > BREAK - 0.2) break; const a = t - s0; if (a < 0 || a > 1.6) continue; const sx0 = lerp(-160, 168, 0) + 0, at0 = [TT[0], TT[1]]; const r0 = rng(200 + i), bx0 = (i % 2 ? -1 : 1) * 2 + r0.range(-2, 2); const bx = xs - 4 + bx0 - (t - s0) * 6 + Math.sin(a * 9 + i) * 2 + (s0 - t) * 0, by = Math.min(lerp(depth, depth - 120, a / 1.6), 9e9); if (by < SURF + 2) { if (by > SURF - 3) p.ring(bx, SURF, 2, 1, W, 0.8); continue } p.ring(bx, by, 1.5 + (i % 3) * 0.6, 1, WATER[6]); p.px(bx - 1, by - 1, W) }
    for (let i = 0; i < 4; i++) { const u = ((t / D) * 3 + i / 4) % 1, bx = [-60, 34, 100, -110][i] + Math.sin(u * 8 + i) * 2, by = FL - 10 - u * (FL - SURF - 6); p.ring(bx, by, 1.2, 1, WATER[5]) }
    // the surface: a hard wavy line across everything, crests catching the light
    const w1 = TAU * Math.round(D * 4 / TAU) / D, w2 = TAU * Math.round(D * 2.5 / TAU) / D
    for (let xx = -132; xx < 132; xx++) { const yy = SURF + Math.round(Math.sin(xx * 0.11 + t * w1) * 1.2 + Math.sin(xx * 0.05 - t * w2) * 0.8); p.px(xx, yy, WATER[5]); p.px(xx, yy + 1, DEEP[0]); if (Math.sin(xx * 0.11 + t * w1) > 0.75) p.px(xx, yy - 1, W) }
    // splashes: arms knifing in at the surface, the dive entry, the surfacing and the snorkel spout
    if (t < DIVE || t > 6.2) for (const o of [0, Math.PI]) { const age = ((((ph + o + 0.2) % TAU) + TAU) % TAU) / (TAU * 1.5); spray(p, xs + 50 * k, SURF, age, { n: 5, size: 0.5, seed: o ? 3 : 7 }) }
    spray(p, -60, SURF, t - DIVE - 0.2, { n: 10, size: 0.9, seed: 12 }); ripples(p, -60, SURF + 1, t - DIVE - 0.2, 3, 0.8)
    spray(p, 70, SURF, t - BREAK, { n: 12, size: 1, seed: 14 }); ripples(p, 70, SURF + 1, t - BREAK, 3, 0.9)
    const sa = t - BREAK - 0.25
    if (sa > 0 && sa < 0.7) { const h = 18 * Math.sin(Math.min(1, sa / 0.35) * Math.PI * 0.5) * (1 - seg(sa, 0.4, 0.7)); for (let j = 0; j < h; j += 2) bead(p, TT[0] + Math.sin(j) * 1, TT[1] - j, 1.4); spray(p, TT[0], TT[1] - h, sa - 0.2, { n: 6, size: 0.4, seed: 15, floor: SURF }) }
  },
}
