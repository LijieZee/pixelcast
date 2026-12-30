// Batch 5, part 1: a legendary drop, an achievement badge, a piggy bank, a cartoon bomb and a potion mishap.
// Props are drawn into grids and wrapped in the cast's per-side outline; light from the top-left; glow only additive.
import { C, W, track, hitstop, impact, dust, smear, pop, sm, seg, ease, clamp, lerp, TAU, P, rng, sparkle, flare, FIRE_RAMP } from './_fx.js'
import { Grid, firePuff } from '../vendor/pixelfx/critters-lib.js'
import { mix } from '../vendor/pixelfx/index.js'
import { ramp, s3, block, ball, limb, capsule, outlineFn, INK } from '../cast/kit.js'
import { joints, POSE, drawCharacter } from '../cast/index.js'
import { stride } from './movement.js'

const STAGE = { size: [256, 160], origin: [128, 140], fps: 30, loop: true }
const HUMANOID = ['S', 'M', 'L'], SM = ['S', 'M']
const REST = { nf: [7, 0], ff: [-7, 0], nh: [8, -38], fh: [-6, -40], lean: 0, crouch: 0, tilt: 0, lift: 0, eyes: 'open', mouth: 'smile' }
const WOOD = ramp(['#22120a', '#42240f', '#64381a', '#8a5226', '#b07434', '#d49a52'])
const IRON = ramp(['#121018', '#22202c', '#363442', '#52505f', '#767688', '#a6a8b8'])
const GOLD = ramp(['#5a2a10', '#a8601a', '#e8a01a', '#ffd23a', '#fff0a0', '#ffffff'])
const STONE = ramp(['#1e1a28', '#3a3648', '#5a566c', '#868298', '#b8b4c8'])
const RED = ramp(['#3a0608', '#7a1014', '#b8221e', '#e84a36', '#ff8a6a', '#ffd0c0'])
const BLUE = ramp(['#0a1a3a', '#14327a', '#1e5ab8', '#3a8ae8', '#8ac8ff', '#d8f0ff'])
const LEAF = ramp(['#143a14', '#2a6a22', '#4a9a32', '#7ac84a', '#b8f07a'])
const PINK = ramp(['#5a1a2e', '#a03a5a', '#e0708e', '#f8a0b4', '#ffd0dc', '#ffffff'])
const BLADE = ramp(['#1a1430', '#3a3a6a', '#6a7ab0', '#a8c0e8', '#e0f0ff', '#ffffff'])
const GEM = ramp(['#2a0636', '#5a1478', '#9a2ac8', '#d070ff', '#f4c8ff'])
const BOMB = ramp(['#07060c', '#141420', '#24243a', '#3c3c5a', '#6a6a90'])
const GLASS = ['#1a2232', '#3a5470', '#8ab4d0', '#e8f6ff'].map(C)
const SMK = ['#1c1820', '#2c2832', '#433d4a', '#5e5666', '#7e7686'].map(C)
const MAGIC = [['#5a1a4a', '#a02a7a', '#e05aaa', '#ff9ad0', '#ffd8ee'], ['#0a3a2a', '#147a4a', '#2ac470', '#7cf0a0', '#d0ffd8'], ['#2a0a5a', '#4a1aa0', '#7a3ae0', '#b07aff', '#e0c8ff'], ['#5a3a08', '#a87010', '#e8b020', '#ffe060', '#fff6c0']].map(r => r.map(C))
const SOFTOL = mix(INK, C('#6a5a7a'), 0.45)
const hash = (a, b = 0) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }

// ---------- helpers
// Secondary-motion clock (tails, capes) that repeats with the loop, and a whole number of breaths per loop.
const lt = x => 8 * Math.sin((TAU * x.t) / x.D)
const breath = (t, D) => Math.sin(t * TAU * Math.max(1, Math.round(6 * D / TAU)) / D)
// World position of a joint of the cast in a pose; and a world point back into pose units for a hand.
function at(x, pose, key) { const Q = { ...POSE, ...pose }, q = joints(x.spec, Q)[key]; return [Q.x + (Q.face < 0 ? -1 : 1) * q[0], Q.y - Q.lift + q[1]] }
const toPose = (x, ps, w) => [((w[0] - ps.x) * (ps.face < 0 ? -1 : 1)) / x.k, (w[1] + (ps.lift ?? 0)) / x.k - (ps.crouch ?? 0) * 0.3]
// The cast with its own weapon (and the knight's shield) put away: the thing in hand is this piece's prop.
function actor(p, x, pose) { const spec = { ...x.spec, weapon: null }; if (spec.id === 'frog-knight') spec.back = null; drawCharacter(p, spec, { t: lt(x), ...pose }) }
// A stage-wide grid: draw a prop into it, wrap it in the cast outline, put it down.
function prop(p, fn) { const g = new Grid(-132, -156, 264, 180); fn(g); g.outline(outlineFn(SOFTOL)); g.draw(p) }
const slab = (g, cx, cy, rx, ry, R, n = 6, b = R.length - 1.6) => block(g, cx, cy, rx, ry, n, (u, v) => s3(R, b - u * 0.9 - v * 1.3))
// Walk along stops [[t, x], ...]: position and whether stepping.
function walk(t, stops) {
  for (let i = 0; i < stops.length - 1; i++) { const [t0, x0] = stops[i], [t1, x1] = stops[i + 1]; if (t >= t0 && t < t1) return { x: lerp(x0, x1, seg(t, t0, t1)), on: x0 !== x1 } }
  return { x: stops[stops.length - 1][1], on: false }
}
// Solid smoke puff lit top-left, in any 5-step ramp.
function puff(p, x, y, r, warm = 0, R = SMK) {
  if (r < 0.8) return
  const c = i => (warm > 0 ? mix(R[i], C('#ff8a2a'), warm * 0.35) : R[i])
  p.circle(x, y, r, c(1)); p.circle(x - r * 0.2, y - r * 0.25, r * 0.74, c(2)); if (r > 2.5) p.circle(x - r * 0.38, y - r * 0.42, r * 0.36, c(3))
}
// Draw the cast with fn, then blacken what it painted around the head (and fleck the body) with soot; eye whites stay.
function sooty(p, fn, hx, hy, r, k, tint = C('#2a2228')) {
  if (k <= 0) return fn()
  const f = p.frame, c0 = f.color.slice()
  fn()
  for (let i = 0; i < f.color.length; i++) {
    const c = f.color[i]
    if (c === c0[i] || c === INK) continue
    const lx = (i % f.w) - p.tx + 0.5, ly = ((i / f.w) | 0) - p.ty + 0.5, d = Math.hypot(lx - hx, (ly - hy) * 0.9) / r, h = hash(Math.floor(lx) + 300, Math.floor(ly) + 300)
    const lum = ((c & 255) * 0.3 + ((c >>> 8) & 255) * 0.59 + ((c >>> 16) & 255) * 0.11) / 255
    if (d < 1 ? lum < 0.86 : d < 2.6 && h < 0.3 * (2.6 - d)) f.color[i] = mix(c, tint, k * (d < 1 ? (h < 0.25 ? 0.95 : 0.78) : 0.7))
  }
}
// Side view of a ring on the floor, back half dimmer.
function oval(p, x, y, rx, ry, w, front, back) { const n = Math.ceil(rx * 3); for (let k = 0; k < w; k++) for (let i = 0; i < n; i++) { const a = (i / n) * TAU, s = Math.sin(a); p.px(x + Math.cos(a) * (rx - k), y + s * Math.max(1, ry - k * 0.4), s > 0 ? front : back) } }
// A rock lump for set dressing.
const rock = (g, x, r, R = STONE) => ball(g, x, -r * 0.6, r, r * 0.65, R)
// A tumbling shard thrown from (x, y): flies, lands, skids, blinks out at `gone`.
function shard(p, x, y, a, R, cols, gone = 9, L0 = 2) {
  if (a < 0 || a > gone) return
  const vx = R.range(-110, 110), vy = R.range(-230, -110), g = 560, tl = (-vy + Math.sqrt(vy * vy + 2 * g * -y)) / g
  const tt = Math.min(a, tl), px = x + vx * tt + (a > tl ? vx * 0.15 * Math.min(0.3, a - tl) : 0), py = Math.min(-1, y + vy * tt + 0.5 * g * tt * tt)
  const ang = a < tl ? a * R.range(8, 18) : R.next() * 3, L = L0 + R.range(0, 2), c = Math.cos(ang) * L, s = Math.sin(ang) * L
  if (a > gone - 0.3 && Math.floor(a * 20) % 2) return
  p.line(px - c, py - s + 1, px + c, py + s + 1, INK); p.line(px - c, py - s, px + c, py + s, cols[0]); p.line(px - c, py - s - 1, px + c, py + s - 1, cols[1])
}
const bang = (p, txt, x, y, a, col, ol, life = 0.9) => { if (a > 0 && a < life) { const u = seg(a, 0, 0.12); p.text(txt, x, y + 3 * (1 - u), col, { align: 'center', scale: 2, outline: ol }) } }

// ---------- rewards
// Legendary sword with its grip centre at h, blade along angle a.
function sword(g, h, a) {
  const c = Math.cos(a), s = Math.sin(a), Q = (u, v) => [h[0] + c * u - s * v, h[1] + s * u + c * v]
  capsule(g, ...Q(6, 0), ...Q(32, 0), 2.7, 0.5, (u, q, d) => s3(BLADE, 4.7 - q * 1.6 - d * d * 1.2 - (Math.abs(q) < 0.12 && u < 0.8 ? 1 : 0)))
  limb(g, Q(-6, 0), Q(3, 0), 1.6, 1.6, WOOD); ball(g, ...Q(-7.5, 0), 2.4, 2.4, GOLD)
  limb(g, Q(4.5, -7.5), Q(4.5, 7.5), 1.7, 1.4, GOLD); for (const v of [-8, 8]) ball(g, ...Q(4.5, v), 1.9, 1.9, GOLD)
  ball(g, ...Q(4.5, 0), 2, 2, GEM)
}
// Rarity beam: hard bright core, scrolling edge dashes, soft additive halo, motes rising, rings at the base.
function beam(p, bx, k, t) {
  if (k <= 0.02) return
  for (let y = -140; y < 0; y += 4) p.glow(bx, y, 14 + 4 * Math.sin(y * 0.11 + t * 8), GOLD[3], 0.07 * k)
  const w = Math.max(1, Math.round(4 * k))
  p.rect(bx - w, -140, w * 2 + 1, 140, GOLD[4]); p.rect(bx - Math.max(0, w - 2), -140, Math.max(1, w * 2 - 3), 140, W)
  for (const d of [-1, 1]) for (let y = -140; y < 0; y += 9) { const yy = y + ((-t * 60) % 9 + 9) % 9 - 9; p.rect(bx + d * (w + 2 + (d > 0 ? 0 : 0)), yy, 1, 5, GOLD[3]) }
  for (let i = 0; i < 16; i++) { const R = rng(40 + i), u = (t * 0.7 * (1 + (i % 3) * 0.3) + R.next()) % 1, mx = bx + R.range(-11, 11) * k, my = -u * 136; if (u < 0.85) sparkle(p, mx, my, i % 4 ? 1 : 2, W, GOLD[4], 0.5 * k) }
  for (let j = 0; j < 2; j++) { const u = (t * 1.4 + j * 0.5) % 1; oval(p, bx, -1, 6 + u * 22 * k, 1.5 + u * 3, 1, u < 0.5 ? GOLD[4] : GOLD[2], GOLD[1]) }
  p.glow(bx, -4, 30 * k, GOLD[3], 0.5 * k)
}
export const legendaryDrop = {
  id: 'rewards/legendary-drop', name: 'Legendary drop', ...STAGE, duration: 4.8, scene: 'night',
  desc: 'A sword tumbles from the sky and stabs into the ground inside a tall golden rarity beam; the hero runs over, pulls it free and holds it high before it sparkles into the inventory.',
  tags: ['loot', 'legendary', 'drop', 'beam', 'sword', 'reward', 'rpg'],
  cast: { default: 'frog-knight', rigs: HUMANOID },
  shake: t => (t > 1.1 && t < 1.18 ? 2 : 0),
  draw(p, t, x) {
    const D = this.duration, k = x.k, X0 = -58, SX = 40, LAND = 1.1, GRAB = 2.45, GONE = 3.75, grip0 = [SX, -27]
    prop(p, g => { rock(g, -104, 9); rock(g, -92, 5); rock(g, 92, 7); rock(g, 104, 11); rock(g, 6, 4) })
    // the drop and the beam
    const fall = seg(t, 0.4, LAND), bk = sm(0.8, 1.05, t) * (1 - sm(GRAB, GRAB + 0.35, t))
    beam(p, SX, bk * (1 + 0.15 * Math.sin(t * 13)), t)
    const wk = walk(t, [[0, X0], [1.5, X0], [2.25, SX - 22 * k], [3.95, SX - 22 * k], [4.65, X0], [D, X0]])
    const back = t > 3.95 && t < 4.65, bob = breath(t, D)
    const IDLE = { ...REST, crouch: bob * 0.5 }, REACH = { ...REST, x: wk.x, face: 1, crouch: 9, lean: 14, mouth: 'grit' }
    REACH.nh = toPose(x, REACH, grip0); REACH.fh = [REACH.nh[0] - 3, REACH.nh[1] - 1]
    const RY = Math.min(86, 96 / k), RAISED = { ...REST, lean: -3, nh: [5, -RY], fh: [2, -RY + 2], eyes: 'happy', mouth: 'open', look: [0.3, -1] }
    let ps = track(t, [[0, IDLE], [LAND, IDLE], [LAND + 0.1, { ...REST, lean: -8, mouth: 'o', look: [1, -0.4], nh: [12, -46] }], [1.45, { ...REST, lean: -4, mouth: 'o', look: [1, 0] }], [1.5, REST], [2.25, REST], [2.4, REACH], [GRAB, REACH],
      [2.6, { ...REST, crouch: 4, lean: 4, nh: [14, -48], fh: [11, -47], mouth: 'grit' }], [2.95, RAISED], [GONE, RAISED], [3.95, { ...REST, mouth: 'smile' }], [D, IDLE]])
    if (wk.on) ps = { ...ps, ...stride((t * 1.9) % 1, false), lean: 4 }
    const hop = t > LAND && t < LAND + 0.3 ? Math.sin(seg(t, LAND, LAND + 0.3) * Math.PI) * 5 : t > 2.95 && t < 3.25 ? Math.sin(seg(t, 2.95, 3.25) * Math.PI) * 4 : 0
    ps = { ...ps, x: wk.x, face: back ? -1 : 1, lift: hop }
    x.shadow(wk.x, 0, 13 * k, hop)
    // the sword: falling and spinning, stuck in the ground, then in hand
    let h = null, ang = Math.PI / 2
    if (t > 0.4 && t < LAND) { const u = ease.inQuad(fall); h = [lerp(SX + 30, SX, u), lerp(-190, -27, u)]; ang = Math.PI / 2 + (1 - u) * TAU * 1.5; smear(p, [[h[0] + 12, h[1] - 40], [h[0], h[1] - 4]], GOLD[4], 0.8) }
    else if (t >= LAND && t < GRAB) h = grip0
    const hand = at(x, ps, 'nh')
    if (t >= GRAB && t < GONE) { h = hand; ang = Math.PI / 2 - Math.PI * ease.inOutCubic(seg(t, 2.5, 2.95)) }
    if (t >= LAND && t < GRAB + 0.1) { p.ellipse(SX, 0, 7, 1.5, INK); p.ellipse(SX - 1, -0.5, 5, 1, C('#3a2e22')) }
    actor(p, x, ps)
    if (h) prop(p, g => sword(g, h, ang))
    if (t >= LAND && t < GRAB) prop(p, g => { ball(g, SX - 5, -1, 4, 2.5, STONE); ball(g, SX + 5, -1, 3.5, 2, STONE) })
    impact(p, x.sw, SX, -2, t - LAND, { size: 1.1, n: 14, seed: 4 }); dust(p, SX, 0, t - LAND, { n: 9, size: 1.2, seed: 7 })
    if (t > LAND && t < 1.45) { const hd = at(x, ps, 'head'); p.text('!', hd[0], hd[1] - 22 * k, GOLD[4], { align: 'center', scale: 2, outline: INK }) }
    // held high: aura, flare at the tip, sparkles, the rarity label
    if (t > 2.9 && t < GONE) {
      const tip = [h[0], h[1] - 32], u = sm(2.9, 3.05, t)
      for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + t * 1.5, L = (18 + 6 * Math.sin(t * 9 + i)) * u; p.glowLine(tip[0], tip[1] + 14, tip[0] + Math.cos(a) * L, tip[1] + 14 + Math.sin(a) * L, 3, GOLD[3], 0.35) }
      flare(p, tip[0], tip[1], 7 + 2 * Math.sin(t * 11), 0.8, ['#ffffff', '#fff0a0', '#ffd23a']); p.glow(h[0], h[1] - 16, 34, GOLD[3], 0.35 * u)
      for (let i = 0; i < 6; i++) { const R = rng(i + 9), q = (t * 1.2 + R.next()) % 1, an = R.next() * TAU; if (q < 0.6) sparkle(p, tip[0] + Math.cos(an) * (8 + q * 16), tip[1] + 14 + Math.sin(an) * (8 + q * 14), q < 0.3 ? 2 : 1, W, GOLD[4], 0.6) }
      p.text('LEGENDARY!', -66, -104 + 3 * (1 - sm(2.9, 3.05, t)), GOLD[4], { align: 'center', scale: 2, outline: C('#5a2a10') })
    }
    // it bursts into motes that fly into the hero
    const ga = t - GONE
    if (ga > 0 && ga < 0.5) { const tip = [hand[0], hand[1] - 16], chest = at(x, ps, 'chest'); p.glow(tip[0], tip[1], 40 * (1 - ga * 2), W, 0.8 * (1 - ga * 2)); for (let i = 0; i < 12; i++) { const R = rng(70 + i), u = ease.inCubic(clamp(ga * 2.4 - R.next() * 0.3)), a0 = R.next() * TAU, r0 = R.range(6, 18); if (u < 1) sparkle(p, lerp(tip[0] + Math.cos(a0) * r0, chest[0], u), lerp(tip[1] + Math.sin(a0) * r0, chest[1], u), 2, W, GOLD[3], 0.7) } }
    if (ga > 0.35 && ga < 1.2) pop(p, '+1 ITEM', ps.x, at(x, ps, 'head')[1] - 18, ga - 0.35, GOLD[4])
  },
}

// Rosette badge at (bx, by), scale s: notched gold rim, blue enamel, gold star, two red ribbon tails; shine 0..1 sweeps it.
function badge(p, bx, by, s, t, shine) {
  if (s < 0.06) return
  const R = 15 * s
  prop(p, g => {
    for (const d of [-1, 1]) { const sw = Math.sin(t * 5 + d) * 1.2 * s; g.poly([[bx + d * 2 * s, by + 6 * s], [bx + d * 10 * s, by + 5 * s], [bx + d * 13 * s + sw, by + 27 * s], [bx + d * 9 * s + sw, by + 23 * s], [bx + d * 5 * s + sw, by + 28 * s]], (qx, qy) => s3(d < 0 ? RED : ramp(['#2a0408', '#5a0c10', '#98181a', '#d03a2e', '#f07a5a', '#ffc0b0']), 3.8 - (qy - by) / (28 * s) * 1.4 - (Math.abs(qx - bx) > 9 * s ? 0.6 : 0))) }
    g.shade(bx - R * 1.2, by - R * 1.2, bx + R * 1.2, by + R * 1.2, (qx, qy) => {
      const dx = qx - bx, dy = qy - by, r = Math.hypot(dx, dy), e = R * (1 + 0.08 * Math.cos(Math.atan2(dy, dx) * 14)), lit = -(dx + dy) / (R * 1.4)
      if (r > e) return 0
      if (r > R * 0.76) return s3(GOLD, 2.7 + lit * 1.6 - (r > e - 1.4 ? 0.9 : 0))
      if (r > R * 0.66) return GOLD[1]
      return s3(BLUE, 2.3 + lit * 1.3 - (r > R * 0.58 ? 0.8 : 0))
    })
    const star = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = (i % 2 ? 0.24 : 0.52) * R; star.push([bx + Math.cos(a) * rr, by + Math.sin(a) * rr]) }
    g.poly(star, (qx, qy) => s3(GOLD, 4 - (qx - bx + qy - by) / R * 2.2))
  })
  if (shine > 0 && shine < 1) { const o = lerp(-2.2, 2.2, shine) * R; for (let y = Math.floor(by - R); y <= by + R; y++) for (let xx = Math.floor(bx - R); xx <= bx + R; xx++) { const dx = xx + 0.5 - bx, dy = y + 0.5 - by, q = dx + dy - o; if (Math.hypot(dx, dy) < R * 0.94 && (Math.abs(q) < 1.6 || Math.abs(q - 5) < 0.8)) p.px(xx, y, W) } }
}
export const achievementBadge = {
  id: 'rewards/achievement-badge', name: 'Achievement badge', ...STAGE, duration: 3.8, scene: 'plaza',
  desc: 'A rosette badge pops in over the plaza with a burst ring, swinging ribbons and a shine sweep; the hero spots it and fist-pumps twice, then it zips off into the achievement list.',
  tags: ['achievement', 'badge', 'unlock', 'fist-pump', 'celebrate', 'reward'],
  cast: { default: 'brawler', rigs: HUMANOID },
  draw(p, t, x) {
    const D = this.duration, k = x.k, AX = -36, BX = 36, BY = -86, POP = 0.5, OUT = 3.0
    prop(p, g => { for (const px of [-106, 100]) { for (const [dx, dy, r] of [[-7, -22, 7], [6, -23, 7], [0, -29, 8]]) ball(g, px + dx, dy, r, r * 0.85, LEAF); slab(g, px, -8, 14, 8, STONE, 4) } })
    for (const [fx, fy, c] of [[-110, -28, '#ff6a8a'], [-100, -31, '#ffe04a'], [96, -30, '#ffffff'], [104, -26, '#ff6a8a']]) { p.px(fx, fy, C(c)); p.px(fx + 1, fy + 1, C(c)) }
    const sIn = ease.outBack(seg(t, POP, POP + 0.3)), out = seg(t, OUT, OUT + 0.35), s = sIn * (1 - ease.inQuad(out))
    const bx = lerp(BX, 120, ease.inQuad(out)), by = lerp(BY, -136, ease.inQuad(out)) + Math.sin(t * TAU * 2 / D) * 1.5 * (1 - out)
    // light rays behind it while it shows
    if (s > 0.1 && out < 0.3) for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + t * 0.8, L = 30 * s; p.glowLine(bx + Math.cos(a) * 12 * s, by + Math.sin(a) * 12 * s, bx + Math.cos(a) * L, by + Math.sin(a) * L, 2, GOLD[3], 0.4) }
    const pa = t - POP
    if (pa > 0 && pa < 0.4) { for (const [d, w] of [[0, 3], [0.08, 2]]) { const q = pa - d; if (q > 0) p.ring(bx, by, 10 + q * 120, Math.max(1, w * (1 - q / 0.4)), q < 0.12 ? W : GOLD[3]) } p.glow(bx, by, 50, GOLD[4], 0.7 * (1 - pa / 0.4)) }
    for (let i = 0; i < 10; i++) { const R = rng(i + 3), a = R.next() * TAU, v = R.range(30, 60), q = pa - R.range(0, 0.1); if (q > 0 && q < 0.7) sparkle(p, bx + Math.cos(a) * v * Math.sqrt(q), by + Math.sin(a) * v * Math.sqrt(q), q < 0.35 ? 2 : 1, W, GOLD[4], 0.7) }
    badge(p, bx, by, s, t, seg(t, 0.95, 1.3) || seg(t, 2.3, 2.65))
    if (s > 0.9 && out === 0) { p.text('ACHIEVEMENT', bx, by + 34, GOLD[4], { align: 'center', outline: INK }); p.text('UNLOCKED', bx, by + 43, W, { align: 'center', outline: INK }) }
    if (out > 0 && out < 1) for (let i = 1; i <= 4; i++) { const u = Math.max(0, ease.inQuad(out) - i * 0.06); sparkle(p, lerp(BX, 120, u), lerp(BY, -136, u), 1, W, GOLD[4], 0.5) }
    // the hero: notices, two fist pumps, holds the cheer, settles
    const IDLE = { ...REST, crouch: breath(t, D) * 0.5 }, LOOK = { ...REST, lean: -5, mouth: 'o', look: [0.8, -0.9], nh: [11, -44] }
    const UP = { ...REST, lean: -4, nh: [13, -90], fh: [-6, -42], eyes: 'angry', mouth: 'grit', look: [0.8, -0.6] }
    const YES = { ...REST, crouch: 7, lean: 9, nh: [9, -46], fh: [-8, -44], nf: [12, -9], ff: [-7, 0], eyes: 'happy', mouth: 'open', look: [0.6, -0.4] }
    const ps = track(t, [[0, IDLE], [POP + 0.05, IDLE], [POP + 0.2, LOOK], [1.0, LOOK], [1.15, UP], [1.3, YES], [1.45, UP], [1.62, YES], [2.4, { ...YES, crouch: 5 }], [2.75, { ...REST, eyes: 'happy' }], [D, IDLE]], u => (u < 1 ? 1 - (1 - u) ** 3 : 1))
    const hop = t > 1.62 && t < 1.85 ? Math.sin(seg(t, 1.62, 1.85) * Math.PI) * 3 : 0, shk = t > 1.7 && t < 2.3 ? Math.sin(t * 60) * 0.6 : 0
    x.shadow(AX, 0, 13 * k, hop)
    actor(p, x, { ...ps, x: AX + shk, face: 1, lift: hop })
    for (const tp of [1.3, 1.62]) { const a = t - tp; if (a > 0 && a < 0.25) { const hnd = at(x, { ...ps, x: AX, face: 1 }, 'nh'); for (let i = 0; i < 3; i++) p.line(hnd[0] - 4 + i * 4, hnd[1] - 8 - a * 20, hnd[0] - 6 + i * 6, hnd[1] - 14 - a * 30, W) } }
    bang(p, 'YES!', AX + 4, -112, t - 1.62, W, C('#a02a1a'), 0.8)
  },
}

// Mallet at the hand along angle a: wooden haft, iron head with lit bands.
function mallet(g, hand, a) {
  const c = Math.cos(a), s = Math.sin(a), top = [hand[0] + c * 20, hand[1] + s * 20], nx = -s, ny = c
  limb(g, [hand[0] - c * 6, hand[1] - s * 6], top, 1.5, 1.5, WOOD)
  capsule(g, top[0] - nx * 7, top[1] - ny * 7, top[0] + nx * 7, top[1] + ny * 7, 4.5, 4.5, (u, q, d) => (Math.abs(u - 0.5) < 0.08 ? s3(WOOD, 4 - q) : s3(IRON, 4.6 - q * 2 - d * d * 0.9 - (u < 0.1 || u > 0.9 ? 1 : 0))))
  return top
}
// Piggy bank standing on the floor at cx (y offset dy); broken = only the jagged bottom shell is left.
function piggy(p, cx, dy = 0, sq = 0, broken = false) {
  const cy = -14 + dy
  prop(p, g => {
    if (!broken) for (const lx of [-8, -3, 4, 9]) limb(g, [cx + lx, cy + 6], [cx + lx, dy - 1.5], 2.3, 2.1, PINK)
    const rx = 14 * (1 + sq * 0.12), ry = 10 * (1 - sq * 0.15)
    block(g, cx, cy, rx, ry, 2, (u, v, d, qx, qy) => (broken && qy < cy + 1 + 3 * Math.abs(Math.sin(qx * 1.3)) ? 0 : s3(PINK, 4.4 - u * 0.8 - v * 1.1 - d * 0.8)))
    if (!broken) {
      g.poly([[cx + 4, cy - 7], [cx + 9, cy - 14], [cx + 11, cy - 6]], (qx, qy) => s3(PINK, 3.6 - (qx - cx - 4) * 0.12))
      block(g, cx + 14, cy + 1, 3, 4, 2, (u, v) => s3(PINK, 3.8 - u * 0.6 - v * 1))
      g.tube([[cx - 13, cy - 2], [cx - 17, cy - 5], [cx - 16, cy - 8], [cx - 14, cy - 6]], 0.8, PINK[2])
    }
  })
  if (broken) { for (let i = 0; i < 4; i++) p.rect(cx - 10 + i * 6, cy + 3, 3, 1, C('#e8c070')); return }
  p.px(cx + 14, cy, INK); p.px(cx + 14, cy + 2, INK); p.px(cx + 7, cy - 3, INK); p.px(cx + 7, cy - 4, INK); p.px(cx + 6, cy - 4, W)
  p.rect(cx + 8, cy + 1, 2, 1, PINK[4]); p.rect(cx - 4, cy - 10 + Math.round(sq * 1.5), 7, 1, INK); p.px(cx - 8, cy - 6, PINK[5]); p.rect(cx - 9, cy - 5, 2, 1, PINK[4])
}
// Upright coin centred on (x, y); spin -1..1 is the face turned to us.
function coin(p, x, y, spin) {
  const w = Math.max(0.7, 3.4 * Math.abs(spin))
  p.ellipse(x + 0.5, y + 0.5, w + 1.2, 4.6, INK); p.ellipse(x, y, w + 0.4, 4, GOLD[1]); p.ellipse(x - 0.4, y - 0.4, Math.max(0.5, w - 0.5), 3.3, GOLD[w > 2 ? 3 : 2])
  if (w > 2) { p.line(x, y - 2, x, y + 2, GOLD[2]); p.px(x - w * 0.5, y - 2, GOLD[5]) }
}
// Bouncing body from (x0, y0) after a seconds: [x, y, resting].
function bounce(x0, y0, vx, vy, a, g = 700, e = 0.45) {
  let x = x0, y = y0, T = a
  for (let n = 0; n < 6; n++) {
    const tl = (-vy + Math.sqrt(vy * vy - 2 * g * y)) / g
    if (T < tl) return [clamp(x + vx * T, -108, 108), y + vy * T + 0.5 * g * T * T, false]
    T -= tl; x += vx * tl; y = 0; vy = -(vy + g * tl) * e; vx *= 0.55
    if (-vy < 45) return [clamp(x + vx * Math.min(T, 0.12), -108, 108), 0, true]
  }
  return [clamp(x, -108, 108), 0, true]
}
export const piggyBank = {
  id: 'rewards/piggy-bank', name: 'Piggy bank', ...STAGE, duration: 4.4, scene: 'kitchen',
  desc: 'Winds a mallet up overhead and smashes the piggy bank: shards fly, coins spill and bounce across the floor, then zip into the hero\'s pocket and a fresh pig drops in.',
  tags: ['piggy-bank', 'coins', 'smash', 'money', 'hammer', 'reward'],
  cast: { default: 'goblin-gunner', rigs: HUMANOID },
  shake: t => (t > 1.28 && t < 1.42 ? 3 : t > 4.05 && t < 4.1 ? 1 : 0),
  draw(p, t, x) {
    const D = this.duration, k = x.k, PX = 30, AX = PX - 37, HIT = 1.28, tt = hitstop(t, HIT, 0.1), a = t - HIT, NEW = 3.75
    // set dressing: a cupboard and a stool
    prop(p, g => { slab(g, -100, -18, 20, 17, WOOD, 10); slab(g, -100, -38, 22, 3, WOOD, 6); slab(g, 100, -16, 9, 3, WOOD, 6); for (const lx of [93, 107]) limb(g, [lx, -14], [lx, -1], 1.4, 1.4, WOOD) })
    p.rect(-100, -33, 1, 31, WOOD[0]); p.rect(-99, -33, 1, 31, WOOD[4]); for (const dx of [-104, -96]) { p.rect(dx, -20, 2, 2, GOLD[2]); p.px(dx, -20, GOLD[4]) }
    const target = [PX - 4, -23], HA = 0.75
    const IDLE = { ...REST, nh: [12, -30], fh: [-6, -38], ha: 1.2, crouch: breath(t, D) * 0.6, mouth: 'smile', look: [0.8, 0.3] }
    const WIND = { ...REST, crouch: -1, lean: -10, nh: [-2, -78], fh: [-8, -74], ha: -2.5, eyes: 'angry', mouth: 'grit', look: [0.8, 0.4] }
    const SL = { ...REST, x: AX, face: 1, crouch: 9, lean: 18, nf: [12, 0], ff: [-10, 0], eyes: 'angry', mouth: 'open', ha: HA }
    SL.nh = toPose(x, SL, [target[0] - Math.cos(HA) * 20, target[1] - Math.sin(HA) * 20]); SL.fh = [SL.nh[0] - 3, SL.nh[1] - 2]
    const JOY = { ...REST, nh: [7, -80], fh: [-4, -60], ha: -1.75, eyes: 'happy', mouth: 'open' }
    let ps = track(tt, [[0, IDLE], [0.6, IDLE], [0.95, { ...WIND, lean: -4, crouch: 3 }], [1.12, WIND], [HIT, SL], [1.85, SL], [2.15, { ...IDLE, eyes: 'happy' }], [2.3, JOY], [3.1, JOY], [3.35, { ...IDLE, eyes: 'happy', mouth: 'open' }], [D, IDLE]])
    const hop = Math.max(0, Math.sin(seg(t, 2.3, 2.6) * Math.PI)) * 6 + Math.max(0, Math.sin(seg(t, 2.65, 2.95) * Math.PI)) * 5
    const { ha, ...pose } = ps; Object.assign(pose, { x: AX, face: 1, lift: hop })
    x.shadow(AX, 0, 13 * k, hop)
    // the pig: whole, flashing on the hit, broken shell, then a fresh one dropping in
    const fresh = t > NEW, dropY = fresh ? -150 * (1 - ease.outBounce(seg(t, NEW, NEW + 0.4))) : 0
    if (!fresh || dropY > -149) x.shadow(PX, 0, 14 * (fresh ? 0.4 + 0.6 * (1 + dropY / 150) : 1), 0)
    if (t < HIT) piggy(p, PX, 0, t > 1.15 ? seg(t, 1.15, HIT) * 0.3 : 0)
    else if (t < 3.45 || (t < 3.7 && Math.floor(t * 20) % 2)) piggy(p, PX, 0, 0, true)
    if (fresh) piggy(p, PX, dropY, t > NEW + 0.35 && t < NEW + 0.5 ? 0.6 : 0)
    if (fresh) dust(p, PX, 0, t - NEW - 0.22, { n: 6, seed: 9 })
    actor(p, x, pose)
    const hand = at(x, pose, 'nh')
    if (tt > 1.1 && tt < HIT + 0.02) for (let q = 0; q < 16; q++) { const v = q / 16, an = -2.5 + v * (HA + 2.5); p.px(hand[0] + Math.cos(an) * 24, hand[1] + Math.sin(an) * 24, v > 0.75 ? W : C('#c8d0e0')) }
    prop(p, g => mallet(g, hand, ha))
    // the smash: flash, shards and spilling coins
    impact(p, x.sw, target[0], target[1] + 4, a, { size: 1.2, n: 14, seed: 5 })
    if (a > 0 && a < 0.06) p.circle(PX, -14, 16, W)
    for (let i = 0; i < 10; i++) shard(p, PX + (i % 5) * 4 - 8, -16 - (i % 3) * 3, a, rng(80 + i), [PINK[i % 2 ? 2 : 3], PINK[4]], 2.4, 2)
    const N = 14, chest = at(x, pose, 'chest')
    for (let i = 0; i < N; i++) {
      const R = rng(200 + i), vx = R.range(-120, 140), vy = R.range(-300, -150), sp = R.range(10, 20), c0 = a - R.range(0, 0.06), mag = 3.25 + i * 0.025
      if (c0 < 0 || t > mag + 0.3) continue
      let [cx, cy, rest] = bounce(PX + R.range(-4, 4), -16, vx, vy, c0)
      const m = ease.inCubic(seg(t, mag, mag + 0.3))
      if (m > 0) { cx = lerp(cx, chest[0], m); cy = lerp(cy, chest[1] + 4, m) }
      coin(p, cx, cy - 4, rest && m === 0 ? 1 : Math.cos(c0 * sp))
      if (rest && m === 0 && hash(i, Math.floor(t * 4)) > 0.85) sparkle(p, cx - 1, cy - 7, 2, W, GOLD[4], 0.6)
    }
    if (t > 3.3 && t < 3.6) p.glow(chest[0], chest[1], 16, GOLD[3], 0.5)
    bang(p, 'SMASH!', PX, -70, a, W, C('#a03a5a'), 0.8)
    pop(p, '+' + N, AX, -96, t - 3.55, GOLD[4])
  },
}

// ---------- explosions
// Round cartoon bomb sitting on the floor at (bx, -r): iron cap, curled fuse burnt down to `fuse` (0..1); swell pulses red.
function cartoonBomb(p, bx, by, fuse, swell = 0, t = 0) {
  const r = 9 + swell * 1.5, cy = by - r
  prop(p, g => {
    ball(g, bx, cy, r, r, swell > 0.5 && Math.floor(t * 16) % 2 ? ramp(['#3a0608', '#6a1014', '#a8221e', '#e84a36', '#ff9a7a']) : BOMB, 3.6, 1.6)
    slab(g, bx + 3, cy - r + 1, 3.5, 2.5, IRON, 4)
  })
  p.px(bx - 4, cy - 4, C('#c8c8e8')); p.rect(bx - 5, cy - 3, 1, 2, C('#8a8ab0'))
  const pts = []; for (let i = 0; i <= 10; i++) { const u = i / 10; pts.push([bx + 4 + u * 7 + Math.sin(u * 4) * 2, cy - r - 1 - u * 8 + u * u * 4]) }
  const n = Math.max(1, Math.round(10 * fuse))
  for (let i = 1; i <= n; i++) { p.line(pts[i - 1][0], pts[i - 1][1] + 1, pts[i][0], pts[i][1] + 1, INK); p.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], C('#c8a874')) }
  return pts[n]
}
// Explosion a seconds old at (x, y), scale s; ls shortens the smoke so it clears inside the loop.
function boom(p, sw, x, y, a, s = 1, seed = 1, ls = 1, pal = null) {
  if (a < 0 || a > 2.2 * ls + 0.3) return
  if (a > 0.08 && !pal) { const u = clamp((a - 0.08) / (2 * ls)); p.ellipse(x, y + 1, 12 * s * (1 - u * 0.3), 2.5 * s * (1 - u), SMK[0]) }
  for (let i = 0; i < 14; i++) {
    const R = rng(seed * 31 + i), b = 0.06 + R.range(0, 0.16), life = R.range(1.2, 1.8) * ls, u = (a - b) / life
    if (u <= 0 || u >= 1) continue
    const r = (7 + R.range(0, 5)) * s * Math.min(1, u * 5) * (1 - u * u), px = x + R.range(-10, 10) * s * (1 + u) + Math.sin(u * 5 + i) * 2, py = y - (10 + u * R.range(34, 56) + (i % 3) * 5) * s
    puff(p, px, py, r, pal ? 0 : 1 - clamp(u * 3), pal ? pal[i % pal.length] : SMK)
  }
  if (!pal) for (let i = 0; i < 14; i++) {
    const R = rng(seed * 17 + i), ang = R.next() * TAU, v = R.range(5, 20) * s, life = R.range(0.3, 0.65), u = a / life
    if (u >= 1) continue
    const e = ease.outCubic(Math.min(1, a * 6))
    firePuff(p, x + Math.cos(ang) * v * e, y - 9 * s + Math.sin(ang) * v * 0.7 * e - a * 34 * s, 1 - u, (6 + R.range(0, 6)) * s, i * 0.37, FIRE_RAMP)
  }
  if (a < 0.07) { p.circle(x, y - 8 * s, (7 + a * 160) * s, W); p.glow(x, y - 8 * s, 90 * s, C('#fff6c0'), 0.9) }
  if (a < 0.28) p.ring(x, y - 6 * s, (8 + a * 170) * s, Math.max(1, 3 * (1 - a / 0.28)), C(a < 0.1 ? '#ffffff' : '#ffe0a0'))
  for (let i = 0; i < 16; i++) { const R = rng(seed * 7 + i), ang = -Math.PI / 2 + R.range(-1.4, 1.4), v = R.range(70, 190) * s, life = R.range(0.35, 0.8); sw.add(pal ? P.SPARK : P.EMBER, x + Math.cos(ang) * v * a, y - 8 + Math.sin(ang) * v * a + 260 * a * a, Math.cos(ang) * v, Math.sin(ang) * v + 520 * a, a, life, 0, 1) }
  p.glow(x, y - 14 * s, 70 * s, pal ? pal[0][3] : C('#ff8a2a'), 0.65 * (1 - clamp(a / 0.9)))
}
// Brick wall section: mortar, every brick lit top-left, a capstone on top.
function wall(p, x0, y0, x1) {
  p.rect(x0, y0, x1 - x0, -y0, INK); p.rect(x0 + 1, y0 + 1, x1 - x0 - 2, -y0 - 1, STONE[0])
  for (let y = y0 + 1, r = 0; y < -1; y += 7, r++) for (let bx = x0 + 1 - (r % 2 ? 6 : 0); bx < x1 - 1; bx += 12) {
    const a = Math.max(bx, x0 + 1), b = Math.min(bx + 11, x1 - 1), h = Math.min(6, -1 - y)
    if (b - a < 2 || h < 2) continue
    p.rect(a, y, b - a, h, STONE[2]); p.rect(a, y, b - a, 1, STONE[4]); p.rect(a, y + 1, 1, h - 1, STONE[3]); p.rect(a, y + h - 1, b - a, 1, STONE[1])
  }
  prop(p, g => slab(g, (x0 + x1) / 2, y0 - 2, (x1 - x0) / 2 + 3, 3, STONE, 6))
}
// Hair smoke: grey wisps curling up off the head, born every 0.25 s.
function smoulder(p, hx, hy, t, k = 1, R = SMK) { for (let i = 0; i < 4; i++) { const u = ((t * 1.6 + i / 4) % 1), r = (1.5 + u * 4) * k * (1 - u * 0.6); if (u < 0.9) puff(p, hx + Math.sin(u * 6 + i) * 3 - u * 4, hy - u * 22, r, 0, R) } }
export const cartoonBombPiece = {
  id: 'explosions/cartoon-bomb', name: 'Cartoon bomb', ...STAGE, duration: 5.4, scene: 'meadow',
  desc: 'A round bomb with a sizzling fuse thumps down beside the hero, who dashes behind a garden wall and cowers; the blast rolls smoke over the top and they stand up with a soot-black face and smoking hair, then trudge off.',
  tags: ['bomb', 'fuse', 'explosion', 'cartoon', 'soot', 'hide', 'comedy'],
  cast: { default: 'pirate', rigs: SM },
  shake: t => (t > 1.3 && t < 1.36 ? 1 : t > 3.0 && t < 3.3 ? 3 : 0),
  draw(p, t, x) {
    const D = this.duration, k = x.k, BXP = -50, WX = 32, WT = -Math.round(48 * x.k), BOOMT = 3.0, a = t - BOOMT, HX = 38
    prop(p, g => { rock(g, -112, 7); rock(g, 108, 6); rock(g, 118, 4) })
    // the bomb drops, bounces, the fuse burns down
    const land = seg(t, 1.0, 1.3), bb = t < 1.3 ? -160 * (1 - ease.inQuad(land)) : t < 1.5 ? -Math.sin(seg(t, 1.3, 1.5) * Math.PI) * 7 : 0, bxx = BXP + 4 * ease.outQuad(seg(t, 1.3, 1.7))
    if (t > 1.0 && a < 0.6) { const u = a > 0 ? seg(a, 0, 0.6) : 0; p.ellipse(bxx, 0, 10 * (t < 1.3 ? land : 1), 2, INK) }
    if (a > 0 && a < 2.2) { const u = sm(1.2, 2.2, a); p.ellipse(BXP + 4, 0, 26 * (1 - u), 3.5 * (1 - u) + 0.5, C('#1a1410')); p.ellipse(BXP + 4, 0, 14 * (1 - u), 2 * (1 - u), C('#0e0a08')) }
    if (t > 1.0 && t < BOOMT) {
      const fz = 1 - seg(t, 1.3, BOOMT) * 0.85, tip = cartoonBomb(p, bxx, bb, fz, sm(2.6, 2.95, t), t)
      if (t > 1.3) { sparkle(p, tip[0], tip[1], 2 + (Math.floor(t * 20) % 2), W, C('#ffb02c'), 0.8); p.glow(tip[0], tip[1], 10, C('#ffb02c'), 0.6); for (let i = 0; i < 4; i++) { const R = rng(i + Math.floor(t * 10) * 7), q = (t * 5 + i / 4) % 1; p.px(tip[0] + R.range(-5, 5) * q, tip[1] - 6 * q + 10 * q * q, C(q < 0.5 ? '#ffe066' : '#f2622e')) } }
      if (t < 1.3) smear(p, [[bxx, bb - 40], [bxx, bb - 12]], W, 0.5)
    }
    dust(p, BXP, 0, t - 1.3, { n: 6, seed: 2 })
    // the hero: walks in, spots it, leaps the wall, cowers, stands up sooty, trudges off
    const run = seg(t, 1.8, 2.3), off = seg(t, 4.5, D)
    let hx = t < 0.9 ? lerp(-150, -14, t / 0.9) : t < 1.8 ? -14 : t < 2.3 ? lerp(-14, HX, run) : t < 4.5 ? HX : lerp(HX, 175, off)
    let lift = t > 1.8 && t < 2.3 ? Math.sin(run * Math.PI) * 12 : t > 1.45 && t < 1.65 ? Math.sin(seg(t, 1.45, 1.65) * Math.PI) * 6 : 0
    const COWER = { ...REST, crouch: 22, lean: 14, nh: [8, -54], fh: [2, -56], eyes: 'closed', mouth: 'grit' }
    const DAZE = { ...REST, lean: 2, nh: [6, -34], fh: [-5, -35], eyes: 'open', mouth: 'flat', look: [0, 0] }
    let ps
    if (t < 0.9) ps = { ...REST, ...stride((t * 1.9) % 1, false), lean: 4 }
    else if (t < 1.8) ps = track(t, [[0.9, REST], [1.45, REST], [1.55, { ...REST, lean: -6, mouth: 'o', nh: [6, -52], fh: [-4, -54], look: [1, 0] }], [1.8, { ...REST, crouch: 8, lean: 10, mouth: 'o' }]])
    else if (t < 2.3) ps = track(t, [[1.8, { ...REST, crouch: 4, lean: 16, nf: [10, -10], ff: [-12, -6], nh: [14, -52], fh: [-14, -50], mouth: 'o' }], [2.05, { ...REST, crouch: 6, lean: 10, nf: [8, -16], ff: [-4, -12], nh: [12, -60], fh: [-8, -58], mouth: 'o' }], [2.3, { ...COWER, eyes: 'open', mouth: 'o' }]])
    else if (t < 3.35) ps = { ...COWER, x: Math.sin(t * 70) * (t < BOOMT ? 0.6 : 1.2) }
    else if (t < 4.5) ps = track(t, [[3.35, COWER], [3.75, DAZE], [3.95, { ...DAZE, eyes: 'closed' }], [4.05, DAZE], [4.15, { ...DAZE, crouch: 3, lean: 9, mouth: 'o' }], [4.3, DAZE], [4.5, DAZE]])
    else ps = { ...DAZE, ...stride((off * 2.6) % 1, false), lean: 6, mouth: 'flat' }
    const face = t > 1.45 && t < 1.8 ? -1 : 1
    ps = { ...ps, x: hx + (ps.x && t > 2.3 && t < 3.35 ? ps.x : 0), lift, face, t: lt(x) }
    x.shadow(hx, 0, 13 * k, lift)
    const soot = t > BOOMT + 0.25 ? 1 : 0, head = at(x, ps, 'head')
    sooty(p, () => actor(p, x, ps), head[0], head[1], 9 * k, soot)
    if (t > 1.5 && t < 1.8) p.text('!', head[0], head[1] - 22 * k, C('#ff4d3a'), { align: 'center', scale: 2, outline: INK })
    if (t > 2.3 && t < BOOMT) for (let i = 0; i < 2; i++) { const q = (t * 3 + i * 0.5) % 1; p.px(head[0] + 8 * k + q * 3, head[1] - 4 + q * 8, C('#8ad8ff')) }
    wall(p, WX - 26, WT, WX + 26)
    // the blast, then smoke rolling over the wall onto the hero
    boom(p, x.sw, BXP + 4, -2, a, 1.5, 3, 0.9)
    impact(p, x.sw, BXP + 4, -10, a, { size: 1.6, n: 18, seed: 8 })
    for (let i = 0; i < 8; i++) shard(p, BXP + 4, -6, a, rng(300 + i), [C('#6e5a40'), C('#b89f78')], 1.6, 2)
    for (let i = 0; i < 7; i++) { const R = rng(500 + i), q = (a - 0.12 - i * 0.04) / 1.1; if (q > 0 && q < 1) { const px = lerp(WX - 6, HX + 10 + R.range(-6, 12), ease.outCubic(q)), py = lerp(WT - 6, -30 - R.range(0, 30), ease.inOutQuad(q)) - Math.sin(q * Math.PI) * 10; puff(p, px, py, (5 + R.range(0, 4)) * Math.sin(Math.min(1, q * 1.3) * Math.PI) + 1, 0) } }
    if (t > BOOMT + 0.3) smoulder(p, head[0] - 1, head[1] - 10 * k, t, k * 1.5)
    if (t > 4.15 && t < 4.6) { const q = seg(t, 4.15, 4.6); puff(p, head[0] + 8 * k + q * 8, head[1] + 2 - q * 6, 3 * (1 - q) + 0.5, 0) }
    bang(p, 'BOOM!', BXP + 10, -104, a, C('#ffe066'), C('#8a1a10'), 1.0)
  },
}

// Round-bottomed flask on a tripod at (fx, base): glass outline lit on the left, liquid with meniscus, bubbles; L ramp, fill 0..1.
function bigFlask(p, fx, base, L, fill, t, boil = 0, jit = 0) {
  const R = 9, cy = base - R, top = base - 2 * R - 10, X = fx + jit
  const half = h => (h < 2 * R ? Math.sqrt(Math.max(0, R * R - (h - R) * (h - R))) : 3)
  const surf = base - 1 - (2 * R - 2) * fill
  prop(p, g => g.shade(X - R - 1, top, X + R + 1, base, (qx, qy) => {
    const h = base - qy, w = half(h), dx = qx - X
    if (Math.abs(dx) > w || h < 0 || qy < top) return 0
    if (Math.abs(dx) > w - 1 || qy < top + 1) return dx < 0 ? GLASS[2] : GLASS[1]
    const sy = surf + Math.sin(dx * 0.8 + t * 9) * (0.4 + boil * 1.2)
    if (fill > 0.02 && qy > sy) { const side = dx / w, depth = (qy - sy) / (2 * R); return qy < sy + 1.2 ? L[4] : side < -0.5 ? L[3] : side > 0.55 || depth > 0.75 ? L[1] : depth < 0.3 ? L[3] : L[2] }
    return mix(GLASS[0], C('#2a2a4a'), 0.3)
  }))
  p.rect(X - 4, top - 1, 9, 2, GLASS[1]); p.rect(X - 4, top - 1, 9, 1, GLASS[3])
  p.arc(X, cy, R - 3, 1.5, Math.PI * 1.05, Math.PI * 1.35, GLASS[3]); p.line(X - 1, top + 3, X - 1, top + 8, GLASS[2])
  if (fill > 0.02) {
    for (let i = 0; i < 6 + Math.round(boil * 10); i++) { const u = ((t * (1.2 + boil * 2) + hash(i, 1)) % 1), bx = X + (hash(i, 3) - 0.5) * 12 + Math.sin(u * 9 + i), by = base - 2 - u * (base - 2 - surf); if (Math.abs(bx - X) < half(base - by) - 2) { p.px(bx, by, L[4]); p.px(bx, by - 1, W) } }
    p.glow(X, cy, 20 + boil * 14, L[3], 0.3 + boil * 0.5)
  }
}
// Small hand flask, gripped at the neck at h, tilted by a (0 upright); liquid L ramp at fill. Returns the mouth.
function vial(g, h, a, L, fill) {
  const c = Math.cos(a), s = Math.sin(a), Wd = (u, v) => [h[0] + u * c - v * s, h[1] + u * s + v * c], bc = Wd(0, 5)
  const lvl = bc[1] + 4.2 - 8.4 * fill
  g.shade(h[0] - 9, h[1] - 9, h[0] + 9, h[1] + 12, (qx, qy) => {
    const dx = qx - h[0], dy = qy - h[1], u = dx * c + dy * s, v = -dx * s + dy * c
    const inB = Math.hypot(u, v - 5) < 4.6, inN = Math.abs(u) < 1.6 && v > -4 && v < 1.5
    if (!inB && !inN) return 0
    if (inB && Math.hypot(u, v - 5) > 3.7 || inN && Math.abs(u) > 0.8) return u < 0 ? GLASS[2] : GLASS[1]
    if (fill > 0.02 && qy > lvl) return s3(L, 3.4 - (qx - bc[0]) * 0.25 - (qy - lvl) * 0.15)
    return GLASS[0]
  })
  return Wd(0, -4.5)
}
export const potionMishap = {
  id: 'explosions/potion-mishap', name: 'Potion mishap', ...STAGE, duration: 5.6, scene: 'tower',
  desc: 'At the alchemy bench the witch pours a red and a blue flask into a bubbling retort; it turns purple, glows, rattles and blows out a cloud of coloured smoke that leaves them tinted and coughing.',
  tags: ['potion', 'alchemy', 'mix', 'explosion', 'smoke', 'magic', 'comedy'],
  cast: { default: 'witch', rigs: ['M'] },
  shake: t => (t > 3.3 && t < 3.5 ? 2.5 : 0),
  draw(p, t, x) {
    const D = this.duration, k = x.k, FX = 6, TT = -18, base = TT - 7, BOOMT = 3.3, a = t - BOOMT, AX = -30, neck = [FX, base - 28]
    // the bench, the shelf and its clutter
    prop(p, g => {
      for (const sx of [-110, 70]) { slab(g, sx + 25, -96, 28, 2.5, WOOD, 6); for (let j = 0; j < 4; j++) { const bx = sx + 6 + j * 13, h = j % 2 ? 4 : 5; limb(g, [bx, -100 - h * 2], [bx, -104 - h * 2], 1.2, 1.2, WOOD); ball(g, bx, -98 - h, 4, h, [RED, BLUE, PINK, GOLD][(j + (sx > 0 ? 2 : 0)) % 4], 3.6) } }
      slab(g, 24, TT, 38, 3, WOOD, 6); for (const lx of [-10, 58]) limb(g, [lx, TT + 2], [lx, -1], 2, 2, WOOD)
      for (const tx of [FX - 6, FX + 6]) limb(g, [tx, TT - 1], [tx + (tx > FX ? -2 : 2), base], 0.8, 0.8, IRON)
      slab(g, FX, TT - 2.5, 3, 2, GOLD, 4)
      slab(g, 36, TT - 3.5, 9, 1.8, RED, 4); slab(g, 36, TT - 6.5, 8, 1.6, ramp(['#e8dcc8', '#f0e8d8', '#fff8ec', '#ffffff']), 4)
      limb(g, [50, TT - 1], [50, TT - 10], 1.8, 1.8, ramp(['#8a7a5a', '#c8b890', '#f0e4c0', '#fff8e0']))
    })
    p.rect(FX - 7, base, 15, 1, IRON[3])
    const fl = 0.8 + 0.2 * Math.sin(t * 40) * Math.sin(t * 13); p.tri?.(FX - 2, TT - 4, FX + 2, TT - 4, FX, TT - 4 - Math.round(3 + 2 * fl), C('#2a5aff')); p.px(FX, TT - 6, C('#a8e4ff')); p.glow(FX, TT - 6, 9, C('#4a8aff'), 0.4)
    p.ellipse(50, TT - 12, 1, 2, C('#ffb02c')); p.px(50, TT - 12, C('#fff0a0')); p.glow(50, TT - 13, 18, C('#ff9a3a'), 0.35 + 0.05 * Math.sin(t * 9))
    // mixture: red pours first, blue joins and it turns purple, then boils towards the blast
    const fill = lerp(0, 0.75, seg(t, 1.5, 2.5)) * (1 - seg(a, 0, 0.12)), mixk = sm(1.75, 2.3, t), boil = sm(2.4, BOOMT, t)
    const LQ = MAGIC[0].map((c, i) => mix(mix(RED[i + 1], MAGIC[2][i], mixk), W, boil * boil * 0.35 * (0.5 + 0.5 * Math.sin(t * 30))))
    const jit = boil > 0.4 && a < 0 ? Math.sin(t * 80) * boil : a > 0 && a < 0.3 ? Math.sin(a * 60) * 1.5 * (1 - a / 0.3) : 0
    bigFlask(p, FX, base - (a > 0 && a < 0.2 ? Math.sin(a / 0.2 * Math.PI) * 4 : 0), LQ, fill, t, boil, jit)
    // the witch: walks in with both flasks, tips them in together, backs off worried, is blown back, coughs, walks off
    const pourAt = [FX - 8, neck[1] - 7], PREP = { ...REST, x: AX, face: 1, lean: 10, crouch: 2, eyes: 'open', mouth: 'smile' }
    PREP.nh = toPose(x, PREP, pourAt); PREP.fh = toPose(x, PREP, [pourAt[0] - 5, pourAt[1] + 3])
    const CARRY = { ...REST, nh: [11, -40], fh: [7, -42] }, WORRY = { ...REST, lean: -6, nh: [10, -44], fh: [5, -46], mouth: 'o', look: [1, 0.2] }
    const BLOWN = { ...REST, lean: -16, crouch: 3, nh: [2, -56], fh: [-8, -52], eyes: 'closed', mouth: 'o' }, DAZE = { ...REST, nh: [10, -36], fh: [-4, -38], eyes: 'hurt', mouth: 'flat' }
    const off = seg(t, 4.7, D), back = a > 0 ? -12 * ease.outCubic(seg(a, 0, 0.3)) : 0
    let ps
    if (t < 1.0) ps = { ...CARRY, ...stride((t * 1.9) % 1, false), lean: 4, nh: CARRY.nh, fh: CARRY.fh }
    else if (t < 4.7) ps = track(t, [[1.0, CARRY], [1.35, PREP], [2.45, PREP], [2.7, WORRY], [BOOMT, { ...WORRY, crouch: 2, lean: -9 }], [BOOMT + 0.12, BLOWN], [3.7, BLOWN], [3.95, DAZE], [4.15, { ...DAZE, crouch: 3, lean: 10, eyes: 'closed', mouth: 'o' }], [4.35, DAZE], [4.7, DAZE]])
    else ps = { ...DAZE, ...stride((off * 2.6) % 1, false), lean: 5, nh: [6, -36], fh: [-4, -38] }
    const hx = t < 1.0 ? lerp(-160, AX, t / 1.0) : t < 4.7 ? AX + back : lerp(AX - 12, -175, off), hop = a > 0 && a < 0.35 ? Math.sin(a / 0.35 * Math.PI) * 7 : 0
    ps = { ...ps, x: hx, lift: hop, face: t > 4.6 ? -1 : 1, t: lt(x) }
    x.shadow(hx, 0, 13 * k, hop)
    const tint = a > 0.15 ? 1 : 0, head = at(x, ps, 'head')
    sooty(p, () => actor(p, x, ps), head[0], head[1], 9 * k, tint, C('#5a2a6a'))
    // the hand flasks and the pour
    const tip = ease.inOutCubic(seg(t, 1.35, 1.55)) * (1 - ease.inOutCubic(seg(t, 2.4, 2.6))), nh = at(x, ps, 'nh'), fh = at(x, ps, 'fh')
    const fr = 1 - seg(t, 1.5, 2.3), fb = 1 - seg(t, 1.7, 2.4), dir = ps.face
    let mR, mB
    prop(p, g => { mR = vial(g, fh, dir * 2.1 * tip, RED, fr); mB = vial(g, nh, dir * 1.9 * tip, BLUE, fb) })
    for (const [m, R, on, t0, t1] of [[mR, RED, fr, 1.5, 2.3], [mB, BLUE, fb, 1.7, 2.4]]) if (t > t0 + 0.04 && t < t1) {
      for (let i = 0; i <= 8; i++) { const u = i / 8, sx = lerp(m[0], FX, u) + Math.sin(u * 3 + t * 20) * 0.4, sy = lerp(m[1], neck[1], u * u * 0.3 + u * 0.7); p.px(sx, sy, R[3]); p.px(sx + 1, sy, R[2]) }
      for (let i = 0; i < 2; i++) { const q = (t * 6 + i / 2) % 1; p.px(FX + (i ? 2 : -2) * q, neck[1] - 2 * q, R[4]) }
    }
    // the rattle and the blast of coloured smoke
    if (boil > 0.2 && a < 0) { for (let i = 0; i < 5; i++) { const q = (t * 2.2 + i / 5) % 1; puff(p, FX + Math.sin(q * 7 + i) * 3, neck[1] - q * 26, (1.4 + q * 3) * boil * (1 - q), 0, MAGIC[(i + 2) % 4]) } p.glow(FX, base - 9, 30 * boil, MAGIC[2][3], 0.35 * boil) }
    boom(p, x.sw, FX, neck[1] + 12, a, 1.5, 5, 0.9, MAGIC)
    if (a > 0 && a < 1.7) for (let i = 0; i < 14; i++) { const R = rng(950 + i), an = -Math.PI / 2 + R.range(-2.2, 2.2), v = R.range(26, 50), e = 1 - Math.exp(-a * 5), q = a / R.range(1.1, 1.7); if (q < 1) puff(p, FX + Math.cos(an) * v * e, neck[1] + 6 + Math.sin(an) * v * e * 0.6 - a * 10, (5 + R.range(0, 4)) * Math.min(1, a * 8) * (1 - q * q), 0, MAGIC[i % 4]) }
    if (a > 0) for (let i = 0; i < 12; i++) { const R = rng(900 + i), an = R.next() * TAU, v = R.range(40, 90), q = a - R.range(0, 0.1); if (q > 0 && q < 0.9) sparkle(p, FX + Math.cos(an) * v * Math.sqrt(q), neck[1] - 10 + Math.sin(an) * v * Math.sqrt(q) * 0.7 + 30 * q * q, q < 0.45 ? 2 : 1, W, MAGIC[i % 4][3], 0.7) }
    if (a > 0.3 && a < 1.8) for (let i = 0; i < 3; i++) { const q = ((t * 1.3 + i / 3) % 1); puff(p, FX + Math.sin(q * 6 + i) * 2, neck[1] - q * 18, 2.5 * (1 - q) * (1 - seg(a, 1.2, 1.8)), 0, MAGIC[2]) }
    if (a > 0.4) smoulder(p, head[0] - 1, head[1] - 12 * k, t, k * 0.8, MAGIC[(Math.floor(t * 1.6)) % 4])
    if (t > 4.15 && t < 4.6) { const q = seg(t, 4.15, 4.6); puff(p, head[0] + 8 * k + q * 10, head[1] + 2 - q * 6, 3.4 * (1 - q) + 0.5, 0, MAGIC[1]) }
    bang(p, 'FWOOMP!', FX + 62, -84, a, MAGIC[0][4], MAGIC[2][1], 1.0)
  },
}
