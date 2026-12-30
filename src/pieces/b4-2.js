// Batch 4, part 2: summoning, telekinesis, polymorph, time stop and clones; fire tricks; a lantern in the dark.
// Props are drawn into grids and wrapped in the cast's per-side outline; light from the top-left; glow only additive.
import { C, W, track, impact, dust, smear, pop, sm, seg, ease, clamp, lerp, TAU, P, rng, sparkle, FIRE_RAMP } from './_fx.js'
import { Grid, firePuff } from '../vendor/pixelfx/critters-lib.js'
import { mix } from '../vendor/pixelfx/index.js'
import { ramp, s3, block, ball, limb, capsule, outlineFn, INK } from '../cast/kit.js'
import { joints, POSE, drawCharacter, character } from '../cast/index.js'
import { stride } from './movement.js'

const STAGE = { size: [256, 160], origin: [128, 140], fps: 30, loop: true }
const HUMANOID = ['S', 'M', 'L']
const REST = { nf: [7, 0], ff: [-7, 0], nh: [8, -38], fh: [-6, -40], lean: 0, crouch: 0, tilt: 0, lift: 0, eyes: 'open', mouth: 'smile' }
const SOFTOL = mix(INK, C('#6a5a7a'), 0.45)
const STONE = ramp(['#1e1a28', '#3a3648', '#5a566c', '#868298', '#b8b4c8'])
const DIRT = ramp(['#2b2218', '#4f3f2c', '#6e5a40', '#927a58', '#b89f78'])
const WOOD = ramp(['#22120a', '#42240f', '#64381a', '#8a5226', '#b07434', '#d49a52'])
const LEAF = ramp(['#143a14', '#2a6a22', '#4a9a32', '#7ac84a', '#b8f07a'])
const GOLD = ramp(['#5a2a10', '#a8601a', '#e8a01a', '#ffd23a', '#fff0a0'])
const RED = ramp(['#3a0608', '#7a1014', '#b8221e', '#e84a36', '#ff8a6a'])
const IRON = ramp(['#121018', '#22202c', '#363442', '#52505f', '#767688', '#a6a8b8'])
const FEATHER = ramp(['#8a8478', '#bcb6a8', '#e0dcd0', '#f6f4ec', '#ffffff'])
const GHOST = ['#0e2a1e', '#1a6a3e', '#3ad860', '#9aff7a', '#eaffd8'].map(C)
const ARC = ['#2a0e4a', '#5a2a9a', '#9a5ae8', '#d0a8ff', '#fff0ff'].map(C)
const LAVA = ['#2a0a06', '#4a0e08', '#b0300e', '#ff7a1a', '#ffd050', '#fff4c0'].map(C)
const SMK = ['#1c1820', '#2c2832', '#433d4a', '#5e5666', '#7e7686'].map(C)
const hash = (a, b = 0) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }

// ---------- helpers
// Secondary-motion clock (tails, capes) that repeats with the loop, and a whole number of breaths per loop.
const lt = x => 8 * Math.sin((TAU * x.t) / x.D)
const breath = (t, D) => Math.sin(t * TAU * Math.max(1, Math.round(6 * D / TAU)) / D)
// World position of a joint of a character in a pose; and a world point back into pose units for a hand.
function at(x, pose, key, spec = x.spec) { const Q = { ...POSE, ...pose }, q = joints(spec, Q)[key]; return [Q.x + (Q.face < 0 ? -1 : 1) * q[0], Q.y - Q.lift + q[1]] }
const toPose = (x, ps, w, k = x.k) => [((w[0] - ps.x) * (ps.face < 0 ? -1 : 1)) / k, (w[1] + (ps.lift ?? 0) - (ps.y ?? 0)) / k - (ps.crouch ?? 0) * 0.3]
// A character without its own weapon, for pieces where the thing in hand is this piece's prop.
function actor(p, x, pose, spec = x.spec) { const s = { ...spec, weapon: null }; if (s.id === 'frog-knight') s.back = null; drawCharacter(p, s, { t: lt(x), ...pose }) }
// A stage-wide grid: draw a prop into it, wrap it in the cast outline, put it down.
function prop(p, fn) { const g = new Grid(-132, -156, 264, 186); fn(g); g.outline(outlineFn(SOFTOL)); g.draw(p, 1) }
// Solid smoke puff lit top-left; tint mixes in a color (warm fire glow, lilac magic).
function puff(p, x, y, r, tint = 0, k = 0) {
  if (r < 0.8) return
  const c = i => (k > 0 ? mix(SMK[i], tint, k) : SMK[i])
  p.circle(x, y, r, c(1)); p.circle(x - r * 0.2, y - r * 0.25, r * 0.74, c(2)); if (r > 2.5) p.circle(x - r * 0.38, y - r * 0.42, r * 0.36, c(3))
}
// Recolor every painted pixel: fn(r, g, b, lx, ly) → [r, g, b]. Used for the time-stop grey and lantern darkness.
function recolor(p, fn, light = null) {
  const B = p.C, Lb = p.L, w = p.w
  for (let i = 0; i < B.length; i++) {
    const sx = (i % w) + p.ox - p.tx, sy = ((i / w) | 0) + p.oy - p.ty, c = B[i]
    if (c) { const o = fn(c & 255, (c >>> 8) & 255, (c >>> 16) & 255, sx, sy); B[i] = ((c & 0xff000000) | (clamp(o[2] | 0, 0, 255) << 16) | (clamp(o[1] | 0, 0, 255) << 8) | clamp(o[0] | 0, 0, 255)) >>> 0 }
    if (light && Lb[i]) { const d = Lb[i], k = light(sx, sy); Lb[i] = ((255 << 24) | ((((d >>> 16) & 255) * k) << 16) | ((((d >>> 8) & 255) * k) << 8) | ((d & 255) * k)) >>> 0 }
  }
}
// Side view of a ring on the floor; only the front (s > 0) or back half, up to angle `upto` of a turn.
function oval(p, x, y, rx, ry, c, front, upto = 1) { const n = Math.ceil(rx * 4); for (let i = 0; i < n * upto; i++) { const a = Math.PI / 2 + (i / n) * TAU, s = Math.sin(a); if (s > 0 === front) p.px(x + Math.cos(a) * rx, y + s * ry, c) } }
// Rival idle sway and its recoil after a hit at hitT, blending back to idle by 1.5 s.
const IDLE_FOE = (t, D) => ({ nh: [8, -40], fh: [-6, -42], nf: [7, 0], ff: [-7, 0], lean: 2 + breath(t, D) * 1.5, crouch: breath(t, D) * 0.8, eyes: 'open', mouth: 'flat' })
function foeHit(t, hitT, x0, push, D) {
  const a = t - hitT
  if (a < 0 || a > 1.5) return { x: x0, ...IDLE_FOE(t, D) }
  const back = push * ease.outCubic(clamp(a / 0.3)) * (1 - sm(0.8, 1.5, a))
  const hurt = { flash: a < 0.06 ? 1 : 0, eyes: a < 0.55 ? 'hurt' : 'open', mouth: a < 0.55 ? 'open' : 'flat', lean: -14 * (1 - sm(0.3, 0.9, a)), nh: [-2, -50], fh: [-10, -46], nf: [12, 0], ff: [-4, 0], crouch: 3 * (1 - sm(0.3, 0.9, a)) }
  return { ...track(sm(0.6, 1.4, a), [[0, hurt], [1, IDLE_FOE(t, D)]], v => v), x: x0 + back }
}
// A tumbling chunk thrown from (x, y): flies, lands, skids, blinks out at `gone`.
function chunk(p, x, y, a, R, cols, gone = 9) {
  if (a < 0 || a > gone) return
  const vx = R.range(-90, 90), vy = R.range(-200, -100), g = 520, tl = (-vy + Math.sqrt(vy * vy + 2 * g * -y)) / g
  const tt = Math.min(a, tl), px = x + vx * tt + (a > tl ? vx * 0.15 * Math.min(0.3, a - tl) : 0), py = Math.min(-1, y + vy * tt + 0.5 * g * tt * tt)
  const ang = a < tl ? a * R.range(8, 18) : R.next() * 3, L = R.range(1.5, 3), c = Math.cos(ang) * L, s = Math.sin(ang) * L
  if (a > gone - 0.3 && Math.floor(a * 20) % 2) return
  p.line(px - c, py - s, px + c, py + s, cols[0]); p.line(px - c, py - s + 1, px + c, py + s + 1, cols[1])
}
// A rough rock into a grid: superellipse body lit top-left, a crack turning with spin, a tuft of moss on top.
function rockG(g, cx, cy, r, spin = 0, moss = true) {
  block(g, cx, cy, r * 1.15, r, 2.4, (u, v, d) => s3(STONE, 4.2 - u * 1.1 - v * 1.4 - d * 0.7))
  const c = Math.cos(spin), s = Math.sin(spin)
  for (let i = -2; i <= 2; i++) { const q = i * r * 0.3; g.set(cx + c * q - s * (i % 2), cy + s * q + c * (i % 2), STONE[1]) }
  if (moss) for (let i = -2; i <= 1; i++) g.set(cx + i - 1, cy - r + 1 + (i === -2 || i === 1 ? 1 : 0), LEAF[i === -1 ? 3 : 2])
}

// ---------- magic
const SUMMON_PT = { ...REST, nh: [18, -44], fh: [26, -34], lean: 8, crouch: 4, eyes: 'angry', mouth: 'open' }
export const summonSkeleton = {
  id: 'magic/summon-skeleton', name: 'Summon skeleton', ...STAGE, duration: 4.2, scene: 'night',
  desc: 'Points at the ground and a glowing rune circle draws itself; a skeleton claws its way up out of the earth, salutes, and sinks back into its grave.',
  tags: ['summon', 'skeleton', 'necromancy', 'rune', 'circle', 'undead'],
  cast: { default: 'witch', rigs: HUMANOID },
  shake: t => (t > 1.22 && t < 1.34) || (t > 1.7 && t < 1.8) ? 1 : 0,
  draw(p, t, x) {
    const k = x.k, ax = -72, SX = 38, sk = character('skeleton-mage', x.palette), ink = (1 - sm(3.5, 4.0, t)) * sm(0.55, 0.7, t)
    const ps = track(t, [[0, REST], [0.3, REST], [0.5, { ...REST, crouch: 6, nh: [2, -50], fh: [-6, -52], eyes: 'closed', mouth: 'flat' }], [0.68, SUMMON_PT], [1.9, { ...SUMMON_PT, fh: [27, -32] }], [2.3, { ...REST, eyes: 'happy' }], [3.3, { ...REST, eyes: 'happy' }], [3.5, { ...REST, nh: [14, -66], mouth: 'open' }], [3.8, { ...REST, nh: [16, -62], mouth: 'open' }], [4.2, REST]])
    if (t > 3.5 && t < 3.8) ps.nh = [14 + Math.sin(t * 30) * 4, -64]
    const dep = track(t, [[0, { d: 72 }], [1.2, { d: 72 }], [1.3, { d: 50 }], [1.62, { d: 47 }], [1.78, { d: 25 }], [2.0, { d: 22 }], [2.18, { d: 0 }], [3.35, { d: 0 }], [3.95, { d: 74 }]], ease.outQuad).d
    // the skeleton: claws up, hauls out, lands, salutes, then sinks back stiffly
    let sp = { ...REST, x: SX, y: dep, face: -1, nh: [8, -40], fh: [-6, -40], eyes: 'open', mouth: 'open' }
    if (t < 2.05) { const s = Math.sin(t * 22); Object.assign(sp, { nh: [10 + s * 3, -72 + s * 4], fh: [2 - s * 3, -70 - s * 4], lean: 6, eyes: 'angry' }) }
    else if (t < 2.45) Object.assign(sp, track(t, [[2.05, { crouch: 2, nh: [12, -60], fh: [4, -62] }], [2.18, { crouch: 9, lean: 8, nh: [12, -30], fh: [-2, -32] }], [2.45, { crouch: 0, lean: 0, nh: [8, -38], fh: [-6, -40] }]]))
    else if (t < 3.3) { const hd = at(x, { ...sp, crouch: 0 }, 'head', sk), u = sm(2.45, 2.62, t) * (1 - sm(3.05, 3.25, t)); sp = { ...sp, lean: -3 * u, eyes: u > 0.5 ? 'happy' : 'open', mouth: 'smile', nh: [lerp(8, toPose(x, sp, [hd[0] - 5, hd[1] - 7], sk.k)[0], u), lerp(-38, toPose(x, sp, [hd[0] - 5, hd[1] - 7], sk.k)[1], u)] } }
    else Object.assign(sp, { nh: [6, -36], fh: [-4, -37], eyes: 'happy', mouth: 'smile', lean: Math.sin(t * 40) * 1.5 })
    // rune circle, back half, then the opened grave
    const R0 = 26, col = i => GHOST[Math.max(0, Math.min(4, i - (ink < 0.34 ? 2 : ink < 0.67 ? 1 : 0)))]
    const draw = ease.inOutCubic(seg(t, 0.62, 1.15))
    if (ink > 0) { oval(p, SX, 0, R0, 6, col(2), false, draw); oval(p, SX, 0, R0 - 7, 4, col(1), false, draw) }
    const hole = sm(1.2, 1.3, t) * (1 - sm(3.95, 4.15, t))
    if (hole > 0) { p.ellipse(SX, 0, 15 * hole, 3 * hole, C('#05040a')); p.ellipse(SX, 0, 11 * hole, 2 * hole, C('#0c0a14')) }
    if (ink > 0 && t > 0.8 && t < 3.6) { const col2 = 1 - 0.7 * sm(1.9, 2.3, t); p.glow(SX, -18, 46, GHOST[2], 0.3 * ink * col2 * (0.85 + 0.15 * Math.sin(t * 13))); p.glowLine(SX, 0, SX, -60, 18, GHOST[3], 0.16 * ink * col2) }
    x.shadow(ax, 0, 13 * k)
    if (dep < 70) { if (dep < 4) x.shadow(SX, 0, 12); actor(p, x, sp, sk) }
    // ground in front of the grave: floor patch over the buried part, a lip of soil
    p.rect(SX - 30, 1, 60, 40, C('#2a2a3a')); p.rect(SX - 30, 0, 60, 1, C('#3a3a50'))
    if (hole > 0) prop(p, g => { block(g, SX, 1.5, 17 * hole, 2.6, 2, (u, v, d) => s3(DIRT, 3.4 - u * 0.6 - v * 1.4 - d)); for (const dx of [-12, -5, 6, 13]) ball(g, SX + dx * hole, -0.5, 2.4, 1.8, DIRT) })
    if (ink > 0) {
      oval(p, SX, 0, R0, 6, col(3), true, draw); oval(p, SX, 0, R0 - 7, 4, col(2), true, draw)
      for (let i = 0; i < 8; i++) { const a = Math.PI / 2 + i / 8 * TAU, gx = SX + Math.cos(a) * (R0 - 3.5), gy = Math.sin(a) * 5; if (i / 8 > draw) continue; p.px(gx, gy - 1, col(4)); p.px(gx - 1, gy, col(3)); p.px(gx + 1, gy, col(3)); if (i % 2) p.px(gx, gy + 1, col(2)) }
      if (draw > 0 && draw < 1) { const a = Math.PI / 2 + draw * TAU, hx = SX + Math.cos(a) * R0, hy = Math.sin(a) * 6; sparkle(p, hx, hy, 3, GHOST[4], W, 0.8); p.glow(hx, hy, 10, GHOST[3], 0.6) }
    }
    for (const b of [1.3, 1.78, 2.18]) for (let j = 0; j < 9; j++) chunk(p, SX + (j - 4) * 3, -2, t - b, rng(b * 100 + j), [DIRT[3], DIRT[1]], 1.1)
    dust(p, SX, 0, t - 2.18, { n: 8, seed: 4 }); dust(p, SX, 0, t - 3.4, { n: 6, seed: 5 }); dust(p, SX, 0, t - 1.3, { n: 8, seed: 6 })
    for (let i = 0; i < 10; i++) { const u = (t * 0.7 + i * 0.1) % 1, gx = SX + Math.sin(i * 2.3 + u * 6) * 18, gy = -u * 56; if (ink > 0.3 && t > 0.9 && t < 3.4) p.px(gx, gy, GHOST[u < 0.5 ? 4 : 3]) }
    x.cast({ t: lt(x), ...ps, x: ax, face: 1 })
    const hand = at(x, { ...ps, x: ax, face: 1 }, 'fh')
    if (t > 0.6 && t < 2.1) { p.glow(hand[0], hand[1], 12, GHOST[3], 0.5); for (let j = 0; j < 6; j++) { const u = ((t * 2.2 + j / 6) % 1); p.px(lerp(hand[0], SX, u), lerp(hand[1], 0, u) - Math.sin(u * Math.PI) * 10, GHOST[3 + (j % 2)]) } }
  },
}

const LIFT = { ...REST, nh: [12, -72], fh: [-6, -76], lean: -4, eyes: 'closed', mouth: 'flat' }
const PUSH = { ...REST, nh: [30, -50], fh: [24, -54], lean: 14, nf: [12, 0], ff: [-10, 0], eyes: 'angry', mouth: 'open' }
const ROCKS = [{ gx: -36, r: 8.5 }, { gx: -108, r: 7 }, { gx: -16, r: 6 }]
export const levitateRocks = {
  id: 'magic/levitate-rocks', name: 'Levitate rocks', ...STAGE, duration: 3.8, scene: 'meadow',
  desc: 'Raises both hands and three rocks tear out of the ground, orbit the caster in a purple aura, then fly one after another at the rival and shatter.',
  tags: ['telekinesis', 'levitate', 'rocks', 'orbit', 'earth', 'spell'],
  cast: { default: 'witch', rigs: HUMANOID }, foe: { default: 'orc' },
  shake: t => ([2.28, 2.4, 2.52].some(h => t > h && t < h + 0.07) ? 1.5 : t > 0.42 && t < 0.72 ? 0.6 : 0),
  draw(p, t, x) {
    const k = x.k, ax = -70, FX = 70, TEAR = [0.5, 0.58, 0.66], GO = [2.1, 2.22, 2.34], FL = 0.18, hits = GO.map(g => g + FL)
    const pose = track(t, [[0, REST], [0.28, REST], [0.45, { ...REST, crouch: 8, nh: [14, -24], fh: [-2, -26], lean: 8, mouth: 'grit', eyes: 'angry' }], [0.8, LIFT], [1.95, { ...LIFT, eyes: 'open' }], [2.08, PUSH], [2.6, PUSH], [3.1, { ...REST, eyes: 'happy' }], [3.8, REST]])
    if (t > 0.8 && t < 1.95) { pose.nh = [12 + Math.sin(t * 6) * 3, -72 + Math.cos(t * 6) * 2]; pose.fh = [-6 - Math.sin(t * 6) * 3, -76 + Math.cos(t * 6) * 2] }
    const last = hits.filter(h => t >= h).pop() ?? -9, fx = foeHit(t, last, FX, 10 + 5 * hits.filter(h => t >= h).length, x.D)
    const rockAt = i => {
      const R = ROCKS[i], tr = TEAR[i], ang = t * 3.4 + i * TAU / 3, orb = [ax + Math.cos(ang) * 38 * k, -52 * k + Math.sin(ang) * 9 + Math.sin(t * 5 + i) * 2]
      if (t < tr) return null
      if (t < GO[i]) { const u = sm(tr, tr + 0.5, t), g0 = [R.gx, -R.r - 1 - 14 * ease.outCubic(seg(t, tr, tr + 0.15))]; return { q: [lerp(g0[0], orb[0], u), lerp(g0[1], orb[1], u)], back: u > 0.5 && Math.sin(ang) < 0, spin: t * 2 + i } }
      const a0 = GO[i] * 3.4 + i * TAU / 3, l0 = [ax + Math.cos(a0) * 38 * k, -52 * k + Math.sin(a0) * 9 + Math.sin(GO[i] * 5 + i) * 2], u = ease.inQuad(seg(t, GO[i], hits[i])), tg = [FX - 8, -34 - (i - 1) * 8]
      return t < hits[i] ? { q: [lerp(l0[0], tg[0], u), lerp(l0[1], tg[1], u) - Math.sin(u * Math.PI) * 10], back: false, spin: t * 14 + i, fly: u } : null
    }
    // pits torn in the meadow, closing over the loop
    ROCKS.forEach((R, i) => { const o = sm(TEAR[i], TEAR[i] + 0.08, t) * (1 - sm(3.0, 3.6, t)); if (o > 0) { p.ellipse(R.gx, 0, (R.r + 3) * o, 2 * o, C('#2a1a10')); p.ellipse(R.gx, -0.5, (R.r + 1) * o, 1.2 * o, C('#120a06')) } else if (t < TEAR[i] && t > 0.3) { const j = Math.round(Math.sin(t * 70 + i)); p.rect(R.gx - 4 + j, -1, 8, 1, DIRT[3]); p.px(R.gx + j, -2, DIRT[4]) } })
    const rocks = ROCKS.map((_, i) => rockAt(i))
    const drawRock = (i, o) => { const R = ROCKS[i]; p.glow(o.q[0], o.q[1] + R.r + 3, 14, ARC[2], 0.35); prop(p, g => rockG(g, o.q[0], o.q[1], R.r, o.spin)); if (!o.fly) for (let j = 0; j < 3; j++) { const u = (t * 2 + j / 3 + i * 0.2) % 1; p.px(o.q[0] + (j - 1) * 3, o.q[1] + R.r + 2 + u * 10, ARC[u < 0.5 ? 3 : 2]) } else smear(p, [[o.q[0] - 22, o.q[1] + 3], [o.q[0] - 6, o.q[1]]], ARC[3], 0.7) }
    rocks.forEach((o, i) => o && o.back && drawRock(i, o))
    x.shadow(fx.x, 0, 17); x.shadow(ax, 0, 13 * k)
    x.foe({ t: lt(x), ...fx })
    x.cast({ t: lt(x), ...pose, x: ax, face: 1 })
    rocks.forEach((o, i) => o && !o.back && drawRock(i, o))
    const hn = at(x, { ...pose, x: ax, face: 1 }, 'nh'), hf = at(x, { ...pose, x: ax, face: 1 }, 'fh')
    if (t > 0.5 && t < 2.3) for (const h of [hn, hf]) { p.glow(h[0], h[1], 12, ARC[2], 0.55); sparkle(p, h[0], h[1] - 3, 2 + Math.round(Math.sin(t * 20) + 1), ARC[3], W, 0.6) }
    ROCKS.forEach((R, i) => {
      for (let j = 0; j < 7; j++) chunk(p, R.gx + (j - 3) * 2, -2, t - TEAR[i], rng(i * 40 + j), [DIRT[3], DIRT[1]], 1.0)
      dust(p, R.gx, 0, t - TEAR[i], { n: 6, seed: 9 + i })
      const a = t - hits[i], tg = [FX - 8, -34 - (i - 1) * 8]
      impact(p, x.sw, tg[0], tg[1], a, { size: 0.8, n: 10, seed: 20 + i, dir: 1 })
      for (let j = 0; j < 8; j++) chunk(p, tg[0] + (j - 4) * 2, tg[1], a, rng(300 + i * 20 + j), [STONE[3], STONE[1]], 1.0)
      pop(p, String(12 + i * 4), FX - 10 + i * 12, -90 - i * 4, a - 0.03)
    })
  },
}

// A chicken into a grid, feet on by. face ±1, flap 0..1 (wing up), peck 0..1 (head down), hop px.
function chickenG(g, cx, by, face, flap, peck, hop) {
  const S = 1.35, y = by - 9 * S - hop, f = face
  for (const s of [-1, 1]) { const lx = cx + (s * 2 + f) * S; for (const o of [0, 1]) g.line(lx + o, y + 4 * S, lx + o, by - 1 - hop * 0.3, GOLD[2 - o]); g.line(lx - 1, by - hop * 0.3, lx + 3 * f, by - hop * 0.3, GOLD[s < 0 ? 1 : 2]) }
  for (let i = 0; i < 3; i++) block(g, cx - f * (6 + i) * S, y - (5 - i * 2) * S, 2.2 * S, 3.4 * S, 2, (u, v) => s3(FEATHER, 3.4 - v * 1.2 - i * 0.6))
  ball(g, cx, y, 7.5 * S, 5.8 * S, FEATHER, 4.2)
  const wy = y - flap * 7, wr = (3 + flap * 2) * S
  block(g, cx - f * 1.5 * S, wy, 4.5 * S, wr, 2, (u, v) => s3(FEATHER, 2.6 - v * 0.9 - u * f * 0.4 + (v < -0.4 ? 1 : 0)))
  const hx = cx + f * lerp(5, 8, peck) * S, hy = y - lerp(8, -2, peck) * S
  ball(g, hx, hy, 3.6 * S, 3.6 * S, FEATHER, 4.2)
  for (let i = -1; i <= 1; i++) { g.set(hx + i * 1.6 - f * 0.5, hy - 5.5 + Math.abs(i), RED[i ? 2 : 3]); g.set(hx + i * 1.6 - f * 0.5, hy - 4.5 + Math.abs(i), RED[2]) }
  for (const [dx, dy, c] of [[4.5, -0.5, 3], [5.5, 0, 3], [6.5, 0.5, 2], [4.5, 0.8, 2], [5.5, 1, 1]]) g.set(hx + f * dx, hy + dy, GOLD[c])
  for (const [dx, dy, c] of [[3.5, 2.2, 3], [3.5, 3.2, 2], [3.5, 4.2, 1]]) g.set(hx + f * dx, hy + dy, RED[c])
  g.set(hx + f * 2, hy - 1, INK); g.set(hx + f * 2, hy - 2, INK)
}
// A magic wand from the hand at angle a: dark shaft, gold star at the tip. Returns the tip.
function wandG(g, hand, a) {
  const c = Math.cos(a), s = Math.sin(a), tip = [hand[0] + c * 13, hand[1] + s * 13]
  limb(g, [hand[0] - c * 3, hand[1] - s * 3], tip, 1.2, 1, WOOD, 3)
  for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, -2], [0, 2]]) g.set(tip[0] + dx, tip[1] + dy, Math.abs(dx) + Math.abs(dy) > 1 ? GOLD[2] : GOLD[4])
  return tip
}
// A purple-tinted burst of smoke at (cx, cy), a seconds old.
function poof(p, cx, cy, a, seed) {
  if (a < 0 || a > 0.9) return
  if (a < 0.06) { p.circle(cx, cy, 10 + a * 150, W); p.glow(cx, cy, 50, ARC[3], 0.8) }
  for (let i = 0; i < 11; i++) { const R = rng(seed * 13 + i), ang = R.next() * TAU, v = R.range(8, 18), u = a / R.range(0.6, 0.9); if (u >= 1) continue; const o = ease.outCubic(Math.min(1, a * 5)); puff(p, cx + Math.cos(ang) * v * o, cy + Math.sin(ang) * v * 0.9 * o - a * 14, (7 + R.range(0, 4)) * (1 - u * u) * Math.min(1, a * 12), ARC[2], 0.45) }
  for (let i = 0; i < 6; i++) { const R = rng(seed * 7 + i), ang = R.next() * TAU, r = 10 + a * 40; if (a < 0.5) sparkle(p, cx + Math.cos(ang) * r, cy + Math.sin(ang) * r * 0.7, 2, ARC[4], W, 0.6) }
}
const WANDP = { ...REST, nh: [12, -34], wa: -0.9 }
export const polymorph = {
  id: 'magic/polymorph', name: 'Polymorph', ...STAGE, duration: 4.2, scene: 'tower',
  desc: 'Flicks a wand and zaps the rival: a puff of purple smoke and it is a squawking chicken, flapping and pecking, until a second puff turns it back, dazed.',
  tags: ['polymorph', 'wand', 'chicken', 'transform', 'curse', 'funny', 'spell'],
  cast: { default: 'witch', rigs: HUMANOID }, foe: { default: 'goblin-gunner' },
  shake: t => (t > 0.84 && t < 0.92 ? 1 : 0),
  draw(p, t, x) {
    const k = x.k, ax = -72, FX = 62, Z0 = 0.66, PO1 = 0.84, PO2 = 2.85
    const LAUGH = { ...REST, nh: [10, -48], fh: [4, -46], lean: -8, eyes: 'happy', mouth: 'open', wa: -1.3 }
    const ps = track(t, [[0, WANDP], [0.3, WANDP], [0.55, { ...REST, nh: [0, -74], fh: [-8, -44], lean: -8, wa: -2.3, eyes: 'angry', mouth: 'grit' }], [Z0, { ...REST, nh: [28, -50], fh: [-6, -42], lean: 12, wa: -0.1, mouth: 'open' }], [1.05, { ...REST, nh: [26, -48], lean: 10, wa: -0.1 }], [1.35, LAUGH], [2.6, LAUGH], [3.0, { ...WANDP, eyes: 'happy' }], [4.2, WANDP]])
    if (t > 1.35 && t < 2.6) ps.lean = -8 + Math.abs(Math.sin(t * 14)) * 4
    const { wa, ...pose } = ps; Object.assign(pose, { x: ax, face: 1, t: lt(x) })
    const hand = at(x, pose, 'nh'), tip = [hand[0] + Math.cos(wa) * 13, hand[1] + Math.sin(wa) * 13], ctr = [FX - 4, -22]
    const chicken = t > PO1 + 0.05 && t < PO2 + 0.04
    // the rival: struck stiff by the zap, gone in the puff, back dazed and wobbling
    const fa = t - PO2, fx = { x: FX, ...IDLE_FOE(t, x.D) }
    if (t > Z0 + 0.04 && t < PO1 + 0.05) Object.assign(fx, { flash: Math.floor(t * 30) % 2 ? 0.8 : 0.3, eyes: 'hurt', mouth: 'open', lean: -10, nh: [-2, -52], fh: [-10, -50] })
    if (fa > 0 && fa < 1.0) Object.assign(fx, { eyes: 'hurt', mouth: 'o', lean: Math.sin(fa * 12) * 8 * (1 - fa), tilt: Math.sin(fa * 12) * 10 * (1 - fa) })
    x.shadow(ax, 0, 13 * k); x.shadow(FX, 0, chicken ? 9 : 12)
    if (!chicken && !(t > PO2 && t < PO2 + 0.16)) x.foe({ t: lt(x), ...fx })
    else {
      const c = t - PO1, face = c > 0.35 && c < 0.55 ? 1 : -1, flap = c > 0.75 && c < 1.3 ? Math.abs(Math.sin(c * 30)) : c > 1.3 && c < 1.4 ? 0.5 : 0
      const hop = c > 0.75 && c < 1.3 ? Math.abs(Math.sin((c - 0.75) * TAU * 3.2)) * 7 : 0, peck = c > 1.35 && c < 1.9 ? Math.max(0, Math.sin((c - 1.35) * TAU * 3)) : c < 0.75 ? Math.max(0, Math.sin(c * 9)) * 0.15 : 0
      prop(p, g => chickenG(g, FX, 0, face, flap, peck, hop))
      for (let i = 0; i < 6; i++) { const a = c - 0.8 - i * 0.07, R = rng(80 + i); if (a > 0 && a < 1.4) { const fxp = FX + R.range(-14, 14) + Math.sin(a * 5 + i) * 5, fy = Math.min(-1, -14 - R.range(4, 12) + a * 26); p.line(fxp, fy, fxp + 2, fy - 1, FEATHER[3]); p.px(fxp, fy + 1, FEATHER[1]) } }
      if (c > 0.8 && c < 1.45) { const u = seg(c, 0.8, 0.9); p.text('BAWK!', FX + 4, -40 - 3 * u, C('#fff0a0'), { align: 'center', outline: INK }) }
    }
    actor(p, x, pose)
    prop(p, g => wandG(g, hand, wa))
    if (t > 0.3 && t < 1.05) { p.glow(tip[0], tip[1], 10, ARC[3], 0.6); sparkle(p, tip[0], tip[1], 3, ARC[4], W, 0.7) }
    if (t > Z0 && t < PO1 + 0.03) { // spiral ribbon from wand to rival, stars along it
      const L = Math.hypot(ctr[0] - tip[0], ctr[1] - tip[1]), n = Math.ceil(L / 2), grow = seg(t, Z0, Z0 + 0.06)
      for (let i = 0; i <= n * grow; i++) { const u = i / n, bx = lerp(tip[0], ctr[0], u), by = lerp(tip[1], ctr[1], u), w = Math.sin(u * 18 - t * 40) * 3; p.px(bx, by + w, ARC[3]); p.px(bx, by - w, ARC[2]); p.px(bx, by, i % 3 ? W : ARC[4]) }
      for (let j = 0; j < 4; j++) { const u = (t * 5 + j / 4) % 1; sparkle(p, lerp(tip[0], ctr[0], u), lerp(tip[1], ctr[1], u) + Math.sin(u * 9) * 4, 2, W, ARC[3], 0.5) }
      p.glowLine(tip[0], tip[1], ctr[0], ctr[1], 12, ARC[2], 0.5)
    }
    poof(p, FX, -20, t - PO1, 3); poof(p, FX, -26, t - PO2, 7)
    if (fa > 0.1 && fa < 1.1) for (let i = 0; i < 3; i++) { const a = fa * 7 + i * TAU / 3, hd = at(x, { ...POSE, ...fx, x: FX, face: -1 }, 'head', character(x.foeId, x.palette)); sparkle(p, hd[0] + Math.cos(a) * 9, hd[1] - 12 + Math.sin(a) * 3, 2, C('#ffe066'), W, 0.5) }
  },
}

// An apple tree into a grid: shaded trunk with roots, canopy of lit leaf clusters.
function appleTree(g, tx) {
  limb(g, [tx, 0], [tx + 2, -94], 6, 4.2, WOOD, 3.6)
  limb(g, [tx + 1, -70], [tx - 16, -98], 2.6, 1.6, WOOD, 3.4); limb(g, [tx + 2, -76], [tx + 17, -98], 2.4, 1.5, WOOD, 3.4)
  for (const s of [-1, 1]) limb(g, [tx, -4], [tx + s * 10, 0], 2.8, 1.2, WOOD, 3)
  limb(g, [tx - 28, -101], [tx - 44, -112], 1.4, 0.8, WOOD, 3.4); ball(g, tx - 40, -114, 3, 2, LEAF, 3.6)
  for (const [dx, dy, rx, ry] of [[-18, -100, 14, 10], [16, -98, 13, 10], [0, -112, 20, 14], [-8, -126, 13, 9], [11, -124, 12, 9]]) ball(g, tx + dx, dy, rx, ry, LEAF, 3.6)
  for (let i = 0; i < 34; i++) { const a = hash(i, 3) * TAU, r = hash(i, 4) * 20; g.set(tx + Math.cos(a) * r * 1.3, -112 + Math.sin(a) * r * 0.8, LEAF[hash(i, 5) > 0.5 ? 4 : 1]) }
}
const appleG = (g, x, y, r = 1) => { if (r < 0.2) return; ball(g, x, y, 3.6 * r, 3.4 * r, RED, 4.2); g.set(x, y - 3 * r - 0.5, WOOD[2]); if (r > 0.7) g.set(x + 1, y - 3.5 * r, LEAF[3]) }
// A small bird into a grid, flap 0..1.
function birdG(g, x, y, flap) {
  ball(g, x, y, 4.5, 3, ramp(['#2a3a6a', '#3a5a9a', '#5a8ad0', '#9ac4f0']), 3)
  ball(g, x + 4, y - 2, 2.4, 2.2, ramp(['#2a3a6a', '#3a5a9a', '#5a8ad0', '#9ac4f0']), 3); g.set(x + 6.5, y - 2, GOLD[3]); g.set(x + 4.5, y - 2.5, INK)
  g.line(x - 4, y, x - 7, y - 1, C('#2a3a6a'))
  const wy = Math.cos(flap * TAU) * 5; g.line(x - 1, y - 1, x - 4, y - 1 - wy, C('#3a5a9a')); g.line(x, y - 1, x - 2, y - 1 - wy, C('#5a8ad0'))
}
// A clock rune: ring, twelve ticks, two hands; spin turns the long hand.
function clockRune(p, cx, cy, r, spin, k = 1) {
  const c0 = C('#ffe9a0'), c1 = C('#4ad8ff'), c2 = C('#1a6aa8')
  p.ring(cx, cy, r, 1, c1); p.ring(cx, cy, r - 2, 1, c2)
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + spin * 0.1; p.px(cx + Math.cos(a) * (r - 4), cy + Math.sin(a) * (r - 4), i % 3 ? c1 : c0) }
  p.line(cx, cy, cx + Math.cos(spin) * (r - 4), cy + Math.sin(spin) * (r - 4), c0); p.line(cx, cy, cx + Math.cos(spin / 12 - 1) * (r - 7), cy + Math.sin(spin / 12 - 1) * (r - 7), W)
  p.px(cx, cy, W); p.glowRing(cx, cy, r, 4, c1, 0.4 * k); p.glow(cx, cy, r, c1, 0.25 * k)
}
export const timeFreeze = {
  id: 'magic/time-freeze', name: 'Time freeze', ...STAGE, duration: 4.4, scene: 'meadow',
  desc: 'An apple drops toward the caster’s head: a clock rune spins up and the world turns grey and stops, apple and bird hanging mid-air; the caster strolls out from under it, snaps, and time resumes.',
  tags: ['time', 'freeze', 'stop', 'clock', 'grey', 'apple', 'spell'],
  cast: { default: 'skeleton-mage', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, TX = 96, AX = 52, F0 = 0.72, F1 = 2.7, FD = F1 - F0, te = t < F0 ? t : t < F1 ? F0 : t - FD, gr = sm(F0 - 0.02, F0 + 0.08, t) * (1 - sm(F1, F1 + 0.1, t))
    // the frozen world: tree, falling apple, bird, leaves
    const AY0 = -108, DROP = 0.42, aT = Math.max(0, te - DROP), fall = 150 * aT * aT, land = Math.sqrt((AY0 + 3) / -150) + DROP
    let apple = [AX, AY0]
    if (te > DROP) { if (te < land) apple = [AX, AY0 + fall]; else { const b = te - land; apple = [AX + Math.min(10, b * 22), -3 - Math.max(0, Math.sin(Math.min(1, b / 0.3) * Math.PI)) * 6 * (1 - sm(0, 0.3, b))] } }
    const regrow = sm(3.7, 4.35, t), shakeT = te > DROP - 0.1 && te < DROP + 0.1 ? Math.sin(te * 90) : 0
    prop(p, g => {
      appleTree(g, TX + shakeT * 0.6)
      appleG(g, TX + 12, -104); appleG(g, TX - 4, -118); appleG(g, TX + 20, -114)
      if (t > 3.6) appleG(g, AX, AY0, regrow)
      if (!(te > land + 0.6 && Math.floor(t * 12) % 2 && t > 3.75) && !(t > 4.05)) appleG(g, apple[0], apple[1])
      const bx = -150 + 300 * (te / (x.D - FD)), by = -112 + Math.sin(te * 4) * 4; birdG(g, bx, by, (te * 3.2) % 1)
      for (let i = 0; i < 2; i++) { const u = ((te / (x.D - FD)) + i * 0.5) % 1, lx = TX - 10 + i * 20 + Math.sin(u * 9) * 10, ly = -96 + u * 98; g.set(lx, ly, LEAF[3]); g.set(lx + 1, ly, LEAF[2]); g.set(lx + 1, ly + 1, LEAF[1]) }
    })
    if (te > land && te < land + 0.12) dust(p, AX, 0, te - land, { n: 5, size: 0.6, seed: 2 })
    if (gr > 0) recolor(p, (r, g, b) => { const l = r * 0.3 + g * 0.59 + b * 0.11, gl = l * 0.82 + 14; return [lerp(r, gl, gr), lerp(g, gl + 4, gr), lerp(b, gl + 22, gr)] }, () => 1 - gr * 0.85)
    // the caster stays in colour: looks up, casts, strolls out, waits smugly, snaps; walks back after
    const LOOK = { ...REST, look: [0.4, -1], eyes: 'open', mouth: 'o' }, CAST = { ...REST, nh: [10, -76], fh: [-4, -46], lean: -4, look: [0.3, -1], eyes: 'angry', mouth: 'open' }
    const SMUG = { ...REST, nh: [10, -36], fh: [8, -38], eyes: 'happy', mouth: 'smile', lean: -2 }
    let cx = AX, face = 1, ps
    if (t < 0.92) ps = track(t, [[0, REST], [0.38, REST], [0.5, LOOK], [0.62, CAST], [0.92, CAST]])
    else if (t < 1.7) { const u = seg(t, 0.95, 1.7); cx = lerp(AX, -12, ease.inOutQuad(u)); face = -1; ps = { ...REST, ...stride(u * 2, false), eyes: 'happy', mouth: 'smile' } }
    else if (t < F1) { cx = -12; ps = track(t, [[1.7, SMUG], [2.3, SMUG], [2.45, { ...SMUG, nh: [14, -62] }], [2.62, { ...SMUG, nh: [18, -66], mouth: 'open' }], [F1, { ...SMUG, nh: [16, -60] }]]) }
    else if (t < 3.45) { cx = -12; ps = track(t, [[F1, { ...SMUG, nh: [16, -60] }], [3.05, { ...REST, eyes: 'happy', mouth: 'open', nh: [12, -54] }], [3.45, REST]]) }
    else if (t < 4.2) { const u = seg(t, 3.45, 4.2); cx = lerp(-12, AX, ease.inOutQuad(u)); ps = { ...REST, ...stride(u * 2, false) } }
    else ps = REST
    const pose = { t: lt(x), ...ps, x: cx, face }
    x.shadow(cx, 0, 13 * k)
    x.cast(pose)
    const cr = [AX - 26, -112], on = sm(0.5, 0.66, t) * (t < F1 ? 1 : 0)
    if (on > 0) { const hand = at(x, pose, 'nh'); clockRune(p, cr[0], cr[1], 4 + 10 * on, t * (t < F0 ? 30 : 6), on); if (t < 0.95) p.glowLine(hand[0], hand[1], cr[0], cr[1], 6, C('#4ad8ff'), 0.4) }
    const sa = t - F0; if (sa > 0 && sa < 0.35) { p.ring(cr[0], cr[1], 14 + sa * 340, Math.max(1, 3 * (1 - sa / 0.35)), C(sa < 0.1 ? '#ffffff' : '#4ad8ff')) }
    const ba = t - F1; if (ba > 0 && ba < 0.5) { for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, r = 14 + ba * 70, q = [cr[0] + Math.cos(a) * r, cr[1] + Math.sin(a) * r + 120 * ba * ba]; p.line(q[0], q[1], q[0] + Math.cos(a + 1.5) * 2, q[1] + Math.sin(a + 1.5) * 2, C(i % 3 ? '#4ad8ff' : '#ffe9a0')) } if (ba < 0.06) p.glow(cr[0], cr[1], 40, W, 0.8) }
    if (t > 2.5 && t < 2.75) { const h = at(x, pose, 'nh'); sparkle(p, h[0] + 2, h[1] - 3, 4 * (1 - seg(t, 2.6, 2.75)), W, C('#ffe9a0'), 0.7) }
  },
}

// Holographic copy: whatever fn paints is tinted cyan and loses every third row (scanlines), shimmering with f.
function holo(p, f, fn) {
  const snap = p.C.slice(); fn()
  const B = p.C, w = p.w
  for (let i = 0; i < B.length; i++) { if (B[i] === snap[i]) continue; if ((((i / w) | 0) + f) % 3 === 0) { B[i] = snap[i]; continue } const c = B[i], r = c & 255, g = (c >>> 8) & 255, b = (c >>> 16) & 255; B[i] = ((c & 0xff000000) | (Math.min(255, b * 0.55 + 120) << 16) | (Math.min(255, g * 0.7 + 70) << 8) | (r * 0.45 + 30)) >>> 0 }
}
const GUARD = { ...REST, nh: [14, -44], fh: [4, -46], nf: [10, 0], ff: [-10, 0], lean: 6, crouch: 4, eyes: 'angry', mouth: 'flat' }
export const mirrorClones = {
  id: 'magic/mirror-clones', name: 'Mirror clones', ...STAGE, duration: 3.6, scene: 'dojo',
  desc: 'Focuses and splits into three: two shimmering holographic copies dash out to the sides and strike with the original, then rush back in and merge with a flash.',
  tags: ['clone', 'mirror', 'illusion', 'split', 'ninja', 'spell'],
  cast: { default: 'brawler', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, S0 = 0.62, M0 = 2.3, M1 = 2.55, f = Math.floor(t * 15), out = ease.outCubic(seg(t, S0, S0 + 0.28)) * (1 - ease.inCubic(seg(t, M0, M1)))
    const FOCUS = { ...REST, crouch: 4, nh: [10, -46], fh: [8, -46], eyes: 'closed', mouth: 'flat' }
    const PUNCH = { ...GUARD, nh: [32, -44], fh: [0, -40], lean: 16, nf: [16, 0], ff: [-12, 0], mouth: 'open' }
    const base = track(t, [[0, REST], [0.3, REST], [0.55, FOCUS], [S0, FOCUS], [0.85, GUARD], [1.0, { ...GUARD, crouch: 8, nh: [6, -40] }], [1.12, PUNCH], [1.45, PUNCH], [1.7, GUARD], [M0, GUARD], [M1, { ...REST, crouch: 6 }], [2.75, { ...REST, nh: [6, -84], fh: [-6, -40], eyes: 'happy', mouth: 'open' }], [3.1, { ...REST, nh: [6, -84], eyes: 'happy', mouth: 'open' }], [3.6, REST]])
    const ch = (dir, ph) => ({ t: lt(x), ...base, lean: base.lean + breath(t + ph, x.D) * 1.2, x: dir * 64 * out + (dir && out > 0 && f % 5 === 0 ? dir : 0), face: dir < 0 ? -1 : 1 })
    for (const d of [-1, 1]) if (out > 0.02) x.shadow(d * 64 * out, 0, 12 * k)
    x.shadow(0, 0, 13 * k)
    if (out > 0.02) for (const d of [-1, 1]) { const q = ch(d, d * 0.4); holo(p, f + (d > 0 ? 1 : 0), () => x.cast(q)); p.glow(q.x, -26 * k, 24, C('#4ad8ff'), 0.22 + 0.06 * Math.sin(t * 25 + d)); if ((t > S0 && t < S0 + 0.3) || (t > M0 && t < M1)) smear(p, [[q.x - d * 30, -30 * k], [q.x - d * 6, -30 * k]], C('#9ae8ff'), 0.8); for (let j = 0; j < 3; j++) { const u = (t * 3 + j / 3) % 1; p.px(q.x + Math.sin(j * 4 + t * 7) * 10, -u * 60 * k, C(u < 0.5 ? '#eaffff' : '#4ad8ff')) } }
    const main = ch(0, 0)
    if ((t > S0 && t < S0 + 0.05) || (t > M1 && t < M1 + 0.08)) main.flash = 0.8
    x.cast(main)
    if (t > 0.3 && t < S0) for (let j = 0; j < 8; j++) { const a = j / 8 * TAU + t * 6, r = 30 * (1 - seg(t, 0.3, S0)); sparkle(p, Math.cos(a) * r, -30 * k + Math.sin(a) * r * 0.8, 2, C('#9ae8ff'), W, 0.5) }
    for (const at0 of [S0, M1]) { const a = t - at0; if (a > 0 && a < 0.3) { p.ring(0, -30 * k, 8 + a * 160, Math.max(1, 3 * (1 - a / 0.3)), C(a < 0.1 ? '#ffffff' : '#4ad8ff')); if (a < 0.06) p.glow(0, -30 * k, 50, C('#eaffff'), 0.8) } }
    for (const d of [-1, 0, 1]) { const hx = d * 64 * out + (d < 0 ? -1 : 1) * 32 * k; impact(p, x.sw, hx, -44 * k, t - 1.14, { size: 0.55, n: 6, seed: 5 + d, dir: d < 0 ? -1 : 1, ramp: ['#ffffff', '#eaffff', '#9ae8ff', '#4ad8ff', '#1a6aa8'].map(C) }) }
    for (const d of [-1, 1]) dust(p, d * 64 * out, 0, t - S0 - 0.25, { n: 5, dir: -d, seed: 7 + d })
    dust(p, 0, 0, t - 1.12, { n: 5, seed: 3 })
  },
}

// ---------- fire
// Fireball at (bx, by) of radius r with its own light; seed varies the flicker.
function fireball(p, bx, by, r, seed, t) {
  for (let i = 0; i < 4; i++) firePuff(p, bx + Math.cos(t * 19 + i * 1.7 + seed) * r * 0.35, by + Math.sin(t * 23 + i * 2.1) * r * 0.3 - i * 0.6, 0.85 - i * 0.12, r * 1.25 - i * 0.3, (seed + i * 0.27) % 1, FIRE_RAMP)
  p.disc(bx, by, r * 0.45, FIRE_RAMP[1], 1); p.px(bx - 1, by - 1, W); p.glow(bx, by, r * 5, FIRE_RAMP[4], 0.45)
}
// Juggler hands (world) and ball positions: three balls, cascade, L throws at 0, 0.4 … R at 0.2, 0.6 …
const JR = 1 / 0.6, JH = 54
function juggle(t, x, ax) {
  const k = x.k, L = [ax + 12 * k, -56 * k], Rr = [ax + 29 * k, -58 * k]
  const hand = (base, off, dir) => { const s = (((t + 0.15 - off) % 0.4) + 0.4) % 0.4 / 0.4, out = [base[0] + dir * 5, base[1]], inn = [base[0] - dir * 4, base[1] + 1]; if (s < 0.375) { const u = s / 0.375; return [lerp(out[0], inn[0], u), lerp(out[1], inn[1], u) + Math.sin(u * Math.PI) * 4] } const u = (s - 0.375) / 0.625; return [lerp(inn[0], out[0], u), lerp(inn[1], out[1], u) - Math.sin(u * Math.PI) * 5] }
  const hL = hand(L, 0, -1), hR = hand(Rr, 0.2, 1)
  const balls = [0, 1, 2].map(i => {
    const ph = ((t * JR + 2 * i / 3) % 2 + 2) % 2, Li = [L[0] + 4, L[1] + 1], Ro = [Rr[0] + 5, Rr[1]], Ri = [Rr[0] - 4, Rr[1] + 1], Lo = [L[0] - 5, L[1]]
    if (ph < 0.75) { const u = ph / 0.75; return { q: [lerp(Li[0], Ro[0], u), lerp(Li[1], Ro[1], u) - JH * 4 * u * (1 - u)], u, up: 'L' } }
    if (ph < 1) return { q: hR }
    if (ph < 1.75) { const u = (ph - 1) / 0.75; return { q: [lerp(Ri[0], Lo[0], u), lerp(Ri[1], Lo[1], u) - JH * 4 * u * (1 - u)], u } }
    return { q: hL }
  })
  return { hL, hR, balls }
}
export const fireJuggle = {
  id: 'fire/fire-juggle', name: 'Fire juggle', ...STAGE, duration: 3.6, scene: 'plaza',
  desc: 'Juggles three fireballs in a crossing cascade; one is tossed too high and bursts into a shower of sparks, then a fresh flame is snapped alight in hand and the pattern goes on.',
  tags: ['juggle', 'fireball', 'street', 'performer', 'sparks', 'trick'],
  cast: { default: 'pirate', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, ax = -20, BT = 1.2, BURST = BT + 0.45 / 2, RE = 2.6
    const J = juggle(t, x, ax), mood = track(t, [[0, { lean: 0, eyes: 'open', mouth: 'smile' }], [BURST - 0.02, { lean: 0, eyes: 'open', mouth: 'smile' }], [BURST + 0.05, { lean: -6, eyes: 'hurt', mouth: 'o' }], [1.9, { lean: -2, eyes: 'happy', mouth: 'open' }], [3.0, { lean: 0, eyes: 'happy', mouth: 'smile' }], [3.6, { lean: 0, eyes: 'open', mouth: 'smile' }]])
    const ps = { ...REST, ...mood, crouch: 2 + Math.sin(t * TAU / 0.4) * 0.8, look: [0.2, -1], x: ax, face: 1, t: lt(x) }
    ps.nh = toPose(x, ps, J.hR); ps.fh = toPose(x, ps, J.hL)
    x.shadow(ax, 0, 13 * k)
    actor(p, x, ps)
    J.balls.forEach((b, i) => {
      let q = b.q, r = 5
      if (i === 0) {
        if (t >= BT && t < BURST) { const u = (t - BT) / 0.45; q = [lerp(J.hL[0] + 4, J.hR[0] + 5, u), lerp(J.hL[1], J.hR[1], u) - JH * 1.25 * 4 * u * (1 - u)] }
        else if (t >= BURST && t < RE) return
        else if (t >= RE && t < 2.85) { q = J.hR; r = 5 * sm(RE, 2.85, t) + 0.5 }
      }
      if (b.u !== undefined && b.u > 0.05) for (let j = 1; j <= 3; j++) firePuff(p, q[0] - (b.up ? 1 : -1) * j * 2.5, q[1] + j * 1.5, 0.6 - j * 0.15, 4 - j * 0.6, (i * 0.3 + j * 0.2) % 1, FIRE_RAMP)
      fireball(p, q[0], q[1], r, i * 0.31, t)
      if (Math.floor(t * 30 + i * 7) % 6 === 0) x.sw.add(P.EMBER, q[0], q[1], (hash(i, Math.floor(t * 30)) - 0.5) * 30, -40, 0, 0.5, 0, 1)
    })
    const a = t - BURST, bq = [lerp(J.hL[0] + 4, J.hR[0] + 5, 0.5), -57 * x.k - JH * 1.25]
    if (a > 0 && a < 1.2) {
      impact(p, x.sw, bq[0], bq[1], a, { size: 1.1, n: 20, seed: 9, ramp: ['#ffffff', '#fff3a6', '#ffc23d', '#ff8a2a', '#c9281f'].map(C) })
      for (let i = 0; i < 26; i++) { const R = rng(40 + i), an = R.next() * TAU, v = R.range(40, 110), life = R.range(0.6, 1.1); if (a < life) { const sx = bq[0] + Math.cos(an) * v * a, sy = bq[1] + Math.sin(an) * v * a + 90 * a * a, c = a / life; p.px(sx, sy, FIRE_RAMP[Math.min(7, 1 + Math.floor(c * 6))]); if (c < 0.5) p.px(sx - Math.cos(an) * 2, sy - Math.sin(an) * 2, FIRE_RAMP[5]) } }
      if (a < 0.4) p.glow(bq[0], bq[1], 50, FIRE_RAMP[3], 0.6 * (1 - a / 0.4))
      if (a > 0.05 && a < 0.7) p.text('POP!', bq[0] + 26, bq[1] + 4 - 4 * seg(a, 0.05, 0.2), C('#ffe066'), { align: 'center', outline: INK })
    }
    if (t > RE - 0.08 && t < RE + 0.12) { sparkle(p, J.hR[0], J.hR[1] - 2, 4, W, FIRE_RAMP[2], 0.8); p.glow(J.hR[0], J.hR[1], 20, FIRE_RAMP[3], 0.6) }
  },
}

// Lava column at vx up to height h: hot core, orange body, dark crust flowing up its edges.
function lavaColumn(p, vx, h, t, wk = 1) {
  if (h < 1) return
  p.shade(vx - 20, -h - 4, vx + 20, 0, (lx, ly, o) => {
    const v = -ly / h, w = (11 - 4 * v + Math.sin(ly * 0.35 + t * 24) * 1.5) * wk, dx = Math.abs(lx - vx - Math.sin(ly * 0.12 + t * 9) * 1.5) / w
    if (dx > 1.25 || -ly > h) return
    const crust = hash(Math.floor(lx / 2), Math.floor((ly + t * 150) / 3)) > 0.8
    o.k = dx < 0.6 ? 0.25 : 0.1
    return dx > 1.12 ? LAVA[0] : dx > 1 ? LAVA[1] : crust && dx > 0.45 ? LAVA[0] : dx < 0.25 ? LAVA[5] : dx < 0.5 ? LAVA[4] : dx < 0.8 ? LAVA[3] : LAVA[2]
  })
  for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, u = ((t * 2.4 + i * 0.37) % 1), j = (i >> 1) / 6; const qx = vx + s * (4 + u * (12 + j * 10)) * wk, qy = -h + 2 - Math.sin(u * Math.PI) * 6 + u * u * 18; p.circle(qx, qy, (3 - u * 1.6) * wk + 0.6, u < 0.3 ? LAVA[5] : u < 0.6 ? LAVA[4] : LAVA[3]); if (u > 0.5) p.px(qx, qy + 2, LAVA[2]) }
  for (let i = 0; i < 5; i++) firePuff(p, vx + Math.cos(t * 17 + i * 1.3) * 6 * wk, -h + Math.sin(t * 13 + i) * 3, 0.9, 7 * wk, i * 0.2, LAVA.slice().reverse())
  p.glowLine(vx, 0, vx, -h, 24, LAVA[3], 0.5 * wk); p.glow(vx, -h, 30, LAVA[4], 0.5 * wk)
}
// Volcanic vent: two rock lips around a glowing mouth; heat 0..1 lights the cracks.
function ventG(g, vx, heat) {
  const BAS = ramp(['#0e0a0c', '#1e1618', '#322528', '#4a383a', '#6a5250'])
  for (const s of [-1, 1]) { block(g, vx + s * 13, -4, 9, 6, 2.2, (u, v, d) => s3(BAS, 3.6 - u * 1.1 - v * 1.4 - d * 0.6)); ball(g, vx + s * 20, -2, 4, 3, BAS, 3) }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.set(vx + s * (6 + i), -6 + i * 1.5, heat > 0.4 ? LAVA[4] : LAVA[2])
  block(g, vx, -0.5, 8, 2, 2, () => (heat > 0.3 ? LAVA[4] : LAVA[2]))
}
export const lavaGeyser = {
  id: 'fire/lava-geyser', name: 'Lava geyser', ...STAGE, duration: 3.8, scene: 'lava',
  desc: 'The ground rumbles and a vent glows beside the character, who leaps clear just as a lava geyser erupts, spraying molten blobs that splat and crust over; then creeps back.',
  tags: ['lava', 'geyser', 'eruption', 'volcano', 'dodge', 'jump'],
  cast: { default: 'dwarf-smith', rigs: HUMANOID },
  shake: t => (t > 0.35 && t < 1.05 ? 0.6 + 0.6 * seg(t, 0.35, 1.05) : t > 1.05 && t < 1.3 ? 2.5 : t > 1.3 && t < 2.2 ? 0.6 : 0),
  draw(p, t, x) {
    const k = x.k, VX = 40, A0 = -14, A1 = -80, J0 = 0.92, J1 = 1.3, E0 = 1.05, f = Math.floor(t * 30)
    const heat = sm(0.35, 1.0, t) * (1 - sm(2.7, 3.3, t)), H = 104 * ease.outExpo(seg(t, E0, E0 + 0.16)) * (1 - ease.inQuad(seg(t, 2.2, 2.7))) + (t > E0 + 0.16 && t < 2.2 ? Math.sin(t * 19) * 5 : 0)
    const SCARE = { ...REST, lean: -10, look: [1, 0.6], eyes: 'hurt', mouth: 'o', nh: [14, -50], fh: [4, -52] }, TUCK = { ...REST, crouch: 6, nf: [9, -12], ff: [-4, -8], nh: [10, -54], fh: [-6, -52], lean: -6, eyes: 'hurt', mouth: 'open' }
    const COWER = { ...REST, crouch: 7, lean: -12, nh: [10, -58], fh: [2, -60], eyes: 'hurt', mouth: 'grit', look: [1, -0.5] }
    let ax = A0, lift = 0, face = 1, ps
    if (t < J0) ps = track(t, [[0, REST], [0.4, REST], [0.55, SCARE], [0.8, SCARE], [J0, { ...COWER, crouch: 10, lean: 0 }]])
    else if (t < J1) { const u = seg(t, J0, J1); ax = lerp(A0, A1, ease.outQuad(u)); lift = Math.sin(u * Math.PI) * 28; face = 1; ps = TUCK }
    else if (t < 2.8) ps = track(t, [[J1, { ...COWER, crouch: 11 }], [1.5, COWER], [2.45, COWER], [2.8, { ...REST, eyes: 'open', mouth: 'flat', look: [1, 0] }]])
    else if (t < 3.6) { const u = seg(t, 2.8, 3.6); ps = { ...REST, ...stride(u * 2, false), mouth: 'flat' }; ax = lerp(A1, A0, ease.inOutQuad(u)) }
    else ps = REST
    if (t >= J1) ax = t < 2.8 ? A1 : ax
    const sp = { t: lt(x), ...ps, x: ax, lift, face }
    // cracks from the vent, splats on the floor
    for (let j = 0; j < 6; j++) { const d = j % 2 ? 1 : -1; let cx = VX + d * 12, cy = 0; const len = (8 + hash(j, 2) * 20) * heat; for (let q = 0; q < len; q += 3) { const nx = cx + d * 3, ny = clamp(cy + (hash(j, q) - 0.4) * 2, 0, 5); p.line(cx, cy, nx, ny, heat > 0.6 ? LAVA[4] : heat > 0.3 ? LAVA[3] : LAVA[1]); cx = nx; cy = ny } }
    const blobs = []
    for (let i = 0; i < 18; i++) { const R = rng(200 + i), t0 = E0 + 0.1 + R.range(0, 1.05), vx = R.range(-70, 70), vy = R.range(-120, -30), a = t - t0, y0 = -Math.max(20, 104 * ease.outExpo(seg(t0, E0, E0 + 0.16))), tl = (-vy + Math.sqrt(vy * vy - 2 * 520 * y0)) / 520; if (a < 0) continue; const lx = VX + vx * Math.min(a, tl); if (a < tl) blobs.push([lx, y0 + vy * a + 260 * a * a, a / tl]); else { const b = a - tl, gone = 1 - sm(0.9, 1.3, b); if (gone > 0 && t < 3.7) { const w = 2 + (i % 3); for (let q = -w; q <= w; q++) p.px(lx + q, 0, b < 0.25 ? LAVA[4] : b < 0.6 ? LAVA[2] : LAVA[0]); if (b < 0.3) p.glow(lx, 0, 6, LAVA[3], 0.4) } } }
    x.shadow(ax, 0, 13 * k, lift)
    x.cast(sp)
    lavaColumn(p, VX, H, t)
    prop(p, g => ventG(g, VX, heat))
    if (heat > 0.05) p.glow(VX, -2, 20 + 16 * heat, LAVA[3], 0.5 * heat)
    for (const [bx, by, u] of blobs) { p.circle(bx, by, 2, u < 0.4 ? LAVA[5] : u < 0.7 ? LAVA[4] : LAVA[3]); p.px(bx + 1, by + 1, LAVA[2]); p.glow(bx, by, 6, LAVA[3], 0.4) }
    for (let i = 0; i < 6; i++) { const u = (t * 1.6 + i / 6) % 1; if (t > 0.4 && t < 1.05) { const R = rng(i + Math.floor(t * 1.6)); p.px(VX + R.range(-8, 8), -2 - Math.abs(Math.sin(u * Math.PI)) * 6, STONE[3]) } }
    for (let i = 0; i < 8; i++) { const R = rng(90 + i), b = 0.4 + i * 0.3, a = ((t - b) % 3.8 + 3.8) % 3.8, u = a / 1.6; if (u < 1 && heat > 0.1 && (t < E0 || t > 2.3)) puff(p, VX + R.range(-14, 14) + Math.sin(u * 4 + i) * 6, -6 - u * 34, 4 + u * 10 * (1 - u), C('#a89890'), 0.25) }
    dust(p, A0, 0, t - J0, { n: 6, dir: 1, seed: 2 }); dust(p, A1, 0, t - J1, { n: 7, seed: 3 })
    if (t > E0 && t < E0 + 0.08) p.glow(VX, -50, 90, LAVA[5], 0.7)
  },
}

export const fireTornado = {
  id: 'fire/fire-tornado', name: 'Fire tornado', ...STAGE, duration: 3.8, scene: 'meadow',
  desc: 'Embers on the ground begin to swirl under the caster’s raised hands and spin up into a roaring column of fire that sways, then thins into smoke and falling sparks.',
  tags: ['fire', 'tornado', 'vortex', 'swirl', 'embers', 'spell'],
  cast: { default: 'witch', rigs: HUMANOID },
  shake: t => (t > 1.0 && t < 2.4 ? 0.6 : 0),
  draw(p, t, x) {
    const k = x.k, ax = -84, TX = 34, H = 118 * ease.outCubic(seg(t, 0.8, 1.6)), life = sm(0.8, 1.2, t) * (1 - sm(2.5, 3.2, t)), cool = sm(2.4, 3.1, t)
    const RAISE = { ...REST, nh: [18, -70], fh: [6, -74], lean: -4, eyes: 'angry', mouth: 'open' }
    const ps = track(t, [[0, REST], [0.35, REST], [0.6, { ...REST, crouch: 6, nh: [20, -30], fh: [10, -32], eyes: 'closed', mouth: 'flat' }], [0.9, RAISE], [2.4, RAISE], [2.8, { ...REST, eyes: 'happy' }], [3.8, REST]])
    if (t > 0.9 && t < 2.4) { ps.nh = [18 + Math.cos(t * 9) * 5, -70 + Math.sin(t * 9) * 3]; ps.fh = [6 + Math.cos(t * 9 + 2) * 4, -74 + Math.sin(t * 9 + 2) * 3] }
    const scorch = sm(1.0, 1.4, t) * (1 - sm(3.0, 3.7, t))
    if (scorch > 0) { p.ellipse(TX, 0, 26 * scorch, 3.5 * scorch, C('#1a120c')); p.ellipse(TX, 0, 16 * scorch, 2 * scorch, C('#0c0806')); for (let i = 0; i < 7; i++) if (hash(i, 1) < scorch) p.px(TX - 20 + i * 6, -1, C(cool > 0.5 ? '#3a2a1a' : '#ff8a2a')) }
    const helix = [], wid = v => (5 + v * H * 0.2) * (0.4 + 0.6 * life) * (1 - 0.35 * cool), axis = v => TX + Math.sin(v * 3 + t * 3) * 7 * v
    if (life > 0) for (let i = 0; i < 66; i++) { const v = (i % 22) / 22, st = Math.floor(i / 22), ang = t * 11 + v * 13 + st * TAU / 3; helix.push({ x: axis(v) + Math.cos(ang) * wid(v) * 1.05, y: -v * H - 2, d: Math.sin(ang), v, s: (3 + v * 4) * (0.4 + 0.6 * life) }) }
    const fl = o => o.v >= cool * 0.7 && firePuff(p, o.x, o.y, clamp((o.d > 0 ? 0.95 : 0.6) - o.v * 0.4 - cool * 0.5, 0.05, 1), o.s, (o.v * 7) % 1, FIRE_RAMP)
    helix.filter(o => o.d <= 0).forEach(fl)
    if (life > 0) p.shade(TX - 50, -H - 4, TX + 50, 0, (lx, ly, o) => { // the funnel: diagonal licks of flame wound around a hot core
      const v = -ly / H; if (v > 1 || v < cool * 0.7) return
      const r = wid(v), dx = (lx - axis(v)) / r; if (Math.abs(dx) > 1 || (v > 0.86 && hash(Math.floor(lx), Math.floor(ly + t * 40)) < (v - 0.86) * 6)) return
      const band = Math.sin(dx * 2.4 + ly * 0.32 - t * 24), q = Math.abs(dx) * 0.9 + (band > 0.5 ? -0.3 : band < -0.6 ? 0.2 : 0) + cool * 0.55
      o.k = 0.12 * (1 - cool); return FIRE_RAMP[clamp(Math.floor(1 + q * 5 + v * 1.4), 1, 8)]
    })
    x.shadow(ax, 0, 13 * k)
    x.cast({ t: lt(x), ...ps, x: ax, face: 1 })
    helix.filter(o => o.d > 0).forEach(fl)
    if (life > 0) { p.glowLine(TX, 0, TX + Math.sin(3 + t * 3) * 7, -H, 26 * life, FIRE_RAMP[4], 0.55 * life * (1 - cool)); p.glow(TX, -8, 40, FIRE_RAMP[3], 0.4 * life) }
    for (let i = 0; i < 14; i++) { // embers on the ground swirl first, then ride the column
      const u = ((t * 0.9 + i / 14) % 1), ang = u * TAU * 3 + i, pre = 1 - sm(0.8, 1.2, t), r = lerp(18, 6 + u * 24, 1 - pre), y = -u * (pre > 0.5 ? 6 : H * 0.95) - 1
      if (t < 0.3 || t > 2.9) continue
      p.px(TX + Math.cos(ang) * r, y + Math.sin(ang) * 2, FIRE_RAMP[2 + (i % 3)]); if (i % 3 === 0) p.glow(TX + Math.cos(ang) * r, y, 4, FIRE_RAMP[4], 0.3)
    }
    for (let i = 0; i < 5; i++) { const u = ((t * 1.3 + i / 5) % 1), ang = u * TAU * 2 + i * 2; if (life > 0.3 && cool < 0.5) { const lx = TX + Math.cos(ang) * (8 + u * 20), ly = -u * H * 0.8; p.px(lx, ly, LEAF[2 + (i % 2)]); p.px(lx + 1, ly, LEAF[1]) } }
    for (let i = 0; i < 10; i++) { const R = rng(30 + i), b = 2.5 + i * 0.06, a = t - b, u = a / 1.1; if (u > 0 && u < 1) puff(p, TX + R.range(-12, 12) + Math.sin(u * 4 + i) * 4, -H * R.range(0.4, 1) - u * 22, (3 + R.range(0, 3)) * (1 - u) + 0.5, FIRE_RAMP[4], 0.3 * (1 - u)) }
    for (let i = 0; i < 12; i++) { const R = rng(60 + i), a = t - 2.7 - i * 0.03; if (a > 0 && a < 0.9) p.px(TX + R.range(-18, 18) + Math.sin(a * 6 + i) * 3, Math.min(-1, -R.range(30, 100) + a * a * 160), FIRE_RAMP[Math.min(7, 2 + Math.floor(a * 6))]) }
    const hn = at(x, { ...ps, x: ax, face: 1 }, 'nh'); if (t > 0.6 && t < 2.4) p.glow(hn[0], hn[1], 12, FIRE_RAMP[4], 0.5)
  },
}

// Campfire into grids: back stones, crossed logs; front stones are drawn after the flames.
const stoneRing = (g, fx, front) => { for (let i = 0; i < 7; i++) { const a = Math.PI * (i / 6), sx = fx + Math.cos(a) * 15, sy = (front ? 1 : -1) * Math.sin(a) * 2.5 - 2; ball(g, sx, sy, 3.6, 2.6, STONE, front ? 3.8 : 3) } }
function logsG(g, fx) { limb(g, [fx - 12, -2], [fx + 9, -6], 2.6, 2.4, WOOD, 3.6); limb(g, [fx + 12, -2], [fx - 8, -7], 2.6, 2.4, WOOD, 3.2); for (const [ex, ey] of [[fx - 12, -2], [fx + 12, -2]]) { g.set(ex, ey, WOOD[5]); g.set(ex, ey - 1, WOOD[4]) } }
function campfire(p, fx, t, D, hot = 1) {
  const q = f => TAU * Math.max(1, Math.round(f * D / TAU)) / D
  for (let i = 0; i < 11; i++) { const v = i / 11, fy = -6 - v * 26 * hot - Math.abs(Math.sin(t * q(7) + i)) * 4, xx = fx + Math.sin(t * q(5) + i * 1.9) * (6 - v * 5); firePuff(p, xx, fy, 0.95 - v * 0.6, (9 - v * 5) * hot, (i * 0.37) % 1, FIRE_RAMP) }
  p.glow(fx, -12, 60, FIRE_RAMP[4], 0.35 + 0.05 * Math.sin(t * q(11))); p.glow(fx, -8, 20, FIRE_RAMP[2], 0.5)
}
const MALLOW = ramp(['#a87a50', '#d8b888', '#f0e2c8', '#fffaf0', '#ffffff'])
const TOAST = ramp(['#6a3a18', '#a86a30', '#d8a058', '#f0d098', '#fff0d0'])
const CHAR = ramp(['#140a08', '#2a1a14', '#4a2a1a', '#6a3a20', '#8a5030'])
const mallowG = (g, x, y, R, bite = 0) => block(g, x, y, 3.6, 4 * (1 - bite * 0.5), 3, (u, v, d) => (bite > 0 && u > 1 - bite * 1.6 ? 0 : s3(R, 3.8 - u * 0.9 - v * 1.1 - d * 0.7)))
export const marshmallowRoast = {
  id: 'fire/marshmallow-roast', name: 'Marshmallow roast', ...STAGE, duration: 4.8, scene: 'night',
  desc: 'Crouched at a campfire, toasts a marshmallow on a stick until it catches fire, yanks it back and blows it out, eats the charred treat happily and spears a fresh one.',
  tags: ['campfire', 'marshmallow', 'roast', 'camping', 'cozy', 'night'],
  cast: { default: 'fox-courier', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, ax = -34, FX = 30, IGN = 1.35, OUT = 2.1, BAG = [ax - 22, -4]
    const SIT = { ...REST, crouch: 10, lean: 8, nf: [9, 0], ff: [-7, 0], fh: [4, -30], look: [1, 0.3] }
    const ps = { ...SIT, x: ax, face: 1, t: lt(x) }
    Object.assign(ps, track(t, [[0, { eyes: 'open', mouth: 'smile', lean: 8 }], [IGN, { eyes: 'open', mouth: 'smile', lean: 8 }], [IGN + 0.12, { eyes: 'hurt', mouth: 'o', lean: -8 }], [1.7, { eyes: 'open', mouth: 'o', lean: -4 }], [OUT + 0.15, { eyes: 'open', mouth: 'flat', lean: 0 }], [2.4, { eyes: 'happy', mouth: 'open', lean: 2 }], [3.3, { eyes: 'happy', mouth: 'smile', lean: 4 }], [3.6, { eyes: 'open', mouth: 'smile', lean: -4, look: [-1, 0.3] }], [3.9, { eyes: 'open', mouth: 'smile', lean: 6, look: [1, 0.3] }], [4.8, { eyes: 'open', mouth: 'smile', lean: 8 }]]))
    const head = at(x, ps, 'head'), mouth = [head[0] + 8 * k, head[1] + 4 * k]
    // where the stick tip is: over the fire, yanked up, at the mouth to eat, back over the fire
    const OVER = [FX - 2 + Math.sin(t * 3) * 1.5, -28 + Math.sin(t * 2) * 1], NEAR = [mouth[0] + 22, mouth[1] - 10]
    const tip = t < IGN ? OVER : t < 1.62 ? [lerp(OVER[0], NEAR[0], ease.outCubic(seg(t, IGN + 0.08, 1.62))), lerp(OVER[1], NEAR[1], ease.outCubic(seg(t, IGN + 0.08, 1.62)))] : t < 3.9 ? NEAR : [lerp(NEAR[0], OVER[0], sm(3.9, 4.5, t)), lerp(NEAR[1], OVER[1], sm(3.9, 4.5, t))]
    const sa = Math.atan2(tip[1] - (-24 * k), tip[0] - (ax + 12 * k)), hand = [tip[0] - Math.cos(sa) * 30, tip[1] - Math.sin(sa) * 30]
    ps.nh = toPose(x, ps, hand)
    // far hand: plucks the treat off the tip and eats it; later fetches a fresh one from the bag
    const rest = [ax + 6 * k, -30 * k], mtip = [tip[0] - Math.cos(sa) * 3, tip[1] - Math.sin(sa) * 3]
    const fhw = track(t, [[0, { q: rest }], [2.22, { q: rest }], [2.4, { q: mtip }], [2.56, { q: [mouth[0] + 3, mouth[1] + 2] }], [3.0, { q: [mouth[0] + 3, mouth[1] + 2] }], [3.25, { q: rest }], [3.4, { q: rest }], [3.58, { q: [BAG[0] + 1, BAG[1] - 9] }], [3.66, { q: [BAG[0] + 1, BAG[1] - 9] }], [3.88, { q: [mtip[0] - 1, mtip[1] + 1] }], [4.2, { q: rest }]]).q
    ps.fh = toPose(x, ps, fhw)
    const carry = t > 3.62 && t < 3.88, held = t > 2.4 && t < 2.82
    const chew = t > 2.6 && t < 3.15 ? (Math.floor(t * 10) % 2 ? 'open' : 'flat') : null; if (chew) ps.mouth = chew
    const toast = sm(0.1, IGN, t), state = t < IGN ? null : t < OUT + 0.3 ? 'burn' : 'char', bite = t < 2.62 ? 0 : t < 2.8 ? 0.5 : 1, fresh = t > 3.88
    prop(p, g => { stoneRing(g, FX, false); logsG(g, FX); block(g, BAG[0], BAG[1] - 3, 6, 7, 2.6, (u, v, d) => s3(ramp(['#5a4028', '#8a6a42', '#b8945e', '#dcc08a']), 2.8 - u * 0.8 - v * 0.6 - d * 0.5)); ball(g, BAG[0] - 1, BAG[1] - 11, 2.6, 2, MALLOW); ball(g, BAG[0] + 2, BAG[1] - 10.5, 2.4, 2, MALLOW) })
    campfire(p, FX, t, x.D)
    x.shadow(ax, 0, 12 * k)
    actor(p, x, ps)
    prop(p, g => {
      g.line(hand[0] - Math.cos(sa) * 4, hand[1] - Math.sin(sa) * 4, tip[0], tip[1], WOOD[3]); g.line(hand[0] - Math.cos(sa) * 4, hand[1] - Math.sin(sa) * 4 + 1, tip[0], tip[1] + 1, WOOD[1])
      const mx = tip[0] - Math.cos(sa) * 3, my = tip[1] - Math.sin(sa) * 3
      if (fresh) mallowG(g, mx, my, MALLOW)
      else if (!state) mallowG(g, mx, my, toast < 0.5 ? MALLOW : TOAST)
      else if (t < 2.4) mallowG(g, mx, my, CHAR)
      if (held && bite < 1) mallowG(g, fhw[0] + 1, fhw[1] - 3, CHAR, bite)
      if (carry) mallowG(g, fhw[0], fhw[1] - 3, MALLOW)
      stoneRing(g, FX, true)
    })
    const mx = tip[0] - Math.cos(sa) * 3, my = tip[1] - Math.sin(sa) * 3
    if (state === 'burn' && t < OUT) { const fz = t < 1.75 ? 1 : 1 - seg(t, 1.75, OUT); for (let i = 0; i < 4; i++) firePuff(p, mx + Math.sin(t * 20 + i) * 1.5, my - 3 - i * 2.5 * fz, 0.9 - i * 0.2, (4.5 - i) * fz + 0.5, i * 0.3, FIRE_RAMP); p.glow(mx, my - 4, 16, FIRE_RAMP[3], 0.5 * fz) }
    if (t > 1.75 && t < OUT + 0.05) for (let j = 0; j < 3; j++) { const u = ((t * 4 + j / 3) % 1), bx = lerp(mouth[0] + 2, mx, u), by = lerp(mouth[1], my, u) + Math.sin(u * 10 + j) * 1.5; p.px(bx, by, C(j ? '#c8e8ff' : '#ffffff')); p.px(bx - 2, by, C('#8ab8e0')) }
    for (let i = 0; i < 5; i++) { const a = t - OUT - i * 0.08, u = a / 0.9; if (u > 0 && u < 1) puff(p, mx + Math.sin(u * 5 + i) * 2, my - 4 - u * 22, 1.2 + u * 2.4 * (1 - u) * 2) }
    if (t > 2.62 && t < 2.8) for (let i = 0; i < 3; i++) p.px(mouth[0] + 4 + i * 2, mouth[1] + 4 + (i % 2) * 2 + (t - 2.62) * 60, CHAR[3])
    if (t > 3.0 && t < 3.45) { const u = seg(t, 3.0, 3.45); sparkle(p, head[0] + 6, head[1] - 14 - u * 6, 2, C('#ff8ab0'), W, 0.5) }
    for (let i = 0; i < 6; i++) { const ph = ((t / x.D) * (3 + i % 3) + i * 0.17) % 1; if (ph < 0.6) { const u = ph / 0.6; x.sw.add(P.EMBER, FX + Math.sin(i * 3 + u * 5) * 6, -12 - u * 50, 0, -30, u * 0.9, 0.9, 0, 1) } }
  },
}

// ---------- light
// A forest trunk into a grid: bark ramp with grooves, roots, a low branch; the crown is off the top.
const BARK = ramp(['#1a0e08', '#2e1a0e', '#4a2c16', '#6a4222', '#8a5a30'])
function trunkG(g, tx, w, seed) {
  g.shade(tx - w, -150, tx + w, 0, (lx, ly) => { const u = (lx - tx) / w, sp = Math.max(0, (ly + 10) / 10) * 3; if (Math.abs(u) * w > w + sp) return; const groove = hash(Math.floor(lx), seed) > 0.75 && ((ly + hash(seed, Math.floor(lx)) * 20) % 14 < 10); return s3(BARK, 3.3 - u * 1.6 - (groove ? 1.2 : 0)) })
  for (const s of [-1, 1]) limb(g, [tx + s * w * 0.6, -6], [tx + s * (w + 7), 0], 2.4, 1.2, BARK, 3)
  if (seed % 2) limb(g, [tx + w * 0.8, -78 - seed * 3], [tx + w + 18, -96 - seed * 2], 2.4, 1.2, BARK, 3)
  if (seed % 3 === 0) { for (const [dx, r] of [[-4, 2.6], [0, 3.2]]) { limb(g, [tx + w + 2 + dx, 0], [tx + w + 2 + dx, -r - 1], 0.8, 0.8, ramp(['#8a8478', '#e0dcd0']), 1.5); block(g, tx + w + 2 + dx, -r - 2, r, r * 0.6, 2, (u, v) => s3(RED, 3.6 - u - v * 1.2 + (hash(Math.floor(u * 4), 3) > 0.7 ? 1 : 0))) } }
}
// Lantern hanging from the hand, swinging by angle a: handle, iron cage, glass and flame. Returns the flame.
function lanternG(g, hand, a, fl) {
  const s = Math.sin(a), c = Math.cos(a), L = (d, w) => [hand[0] + s * d + c * w, hand[1] + c * d - s * w], top = L(4, 0), mid = L(9, 0)
  g.line(hand[0], hand[1], top[0], top[1], IRON[3])
  block(g, top[0], top[1], 3.4, 1.4, 2, (u, v) => s3(IRON, 4 - u - v))
  block(g, mid[0], mid[1], 3.6, 4.2, 4, (u, v, d) => (Math.abs(u) > 0.7 ? s3(IRON, 3.6 - u) : d < 0.3 ? C('#fff6c0') : s3(ramp(['#c86a1a', '#ffb02c', '#ffd870', '#fff0a0']), 3 - u - v * 0.8 + fl)))
  const bot = L(14, 0); block(g, bot[0], bot[1], 4, 1.4, 2, (u, v) => s3(IRON, 3.6 - u - v))
  return mid
}
export const lanternWalk = {
  id: 'light/lantern-walk', name: 'Lantern walk', ...STAGE, duration: 6.4, scene: 'night',
  desc: 'Walks through a pitch-dark forest holding a swinging lantern; its warm pool of light slides over trunks, roots and toadstools, while pairs of eyes blink in the dark and vanish as the light comes near.',
  tags: ['lantern', 'dark', 'forest', 'walk', 'night', 'eyes', 'spooky', 'light'],
  cast: { default: 'elf-archer', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, ax = -12, SP = 192, sc = (t / x.D) * SP, ph = (t / x.D) * 7
    const swing = Math.sin(ph * TAU) * 0.22, fl = 0.5 + 0.5 * Math.sin(t * TAU * 9 / x.D * 4)
    const pose = { ...REST, ...stride(ph % 1, false), t: lt(x), x: ax, face: 1, look: [1, 0.2], mouth: 'flat' }
    pose.nh = [16, -36 + Math.abs(Math.sin(ph * TAU)) * 1.5]
    const hand = at(x, pose, 'nh'), lamp = [hand[0] + Math.sin(swing) * 9, hand[1] + Math.cos(swing) * 9]
    // far trunks (half speed), near trunks and toadstools, a path of leaves
    prop(p, g => {
      for (const [wx, w, sd] of [[20, 4, 1], [70, 3, 4]]) { const sx = ((wx - sc / 2) % 96 + 288) % 96 - 48; for (const rep of [-96, 0, 96, 192]) if (Math.abs(sx + rep) < 140) trunkG(g, sx + rep, w, sd) }
      for (const [wx, w, sd] of [[10, 7, 3], [74, 9, 5], [128, 6, 6], [168, 8, 7]]) { const sx = ((wx - sc) % SP + SP * 3) % SP - 96; for (const rep of [-SP, 0, SP]) if (Math.abs(sx + rep) < 150) trunkG(g, sx + rep, w, sd) }
      for (let i = 0; i < 16; i++) { const wx = i * 12 + hash(i, 9) * 8, sx = ((wx - sc) % SP + SP * 3) % SP - 96; for (const rep of [-SP, 0, SP]) { const q = sx + rep; if (Math.abs(q) < 132) { g.set(q, -1, hash(i, 2) > 0.5 ? C('#6a4a1a') : C('#4a6a2a')); g.set(q + 1, -1, C('#3a2a12')) } } }
    })
    // darkness: hard bands of light around the lantern, near-black blue beyond
    const R1 = 26 + fl * 2, R2 = 42 + fl * 2, R3 = 60 + fl * 2
    const lightK = (lx, ly) => { const d = Math.hypot((lx - lamp[0]) * 0.8, (ly - lamp[1]) * (ly > 0 ? 2.2 : 1)); return d < R1 ? 1 : d < R2 ? 0.62 : d < R3 ? 0.34 : 0.12 }
    recolor(p, (r, g, b, lx, ly) => { const q = lightK(lx, ly); return q > 0.9 ? [r * 1.08 + 12, g * 1.0 + 6, b * 0.8] : [r * q + 3 * (1 - q), g * q + 4 * (1 - q), b * q * 1.05 + 14 * (1 - q)] }, (lx, ly) => lightK(lx, ly) * 0.5)
    // eyes in the dark: blink, and close for good as the light reaches them
    for (const [wx, wy, cl] of [[44, -22, '#ffe066'], [104, -54, '#ff6a4a'], [146, -14, '#c8ff6a'], [182, -70, '#ffe066'], [96, -30, '#9ae8ff']]) {
      const sx = ((wx - sc) % SP + SP * 3) % SP - 96
      for (const rep of [-SP, 0, SP]) { const q = sx + rep, d = Math.hypot(q - lamp[0], wy - lamp[1]); if (Math.abs(q) > 130 || d < R3 + 6 || (q < lamp[0] && d < R3 + 40)) continue; const blink = Math.sin(t * TAU * 2 / x.D * 3 + wx) > 0.93; if (blink) { p.px(q - 2, wy, C('#2a2a3a')); p.px(q + 2, wy, C('#2a2a3a')); continue } for (const e of [-2, 2]) { p.px(q + e, wy, C(cl)); p.px(q + e + 1, wy, W) } p.glow(q, wy, 5, C(cl), 0.3) }
    }
    x.shadow(ax, 0, 13 * k)
    actor(p, x, pose)
    const fm = []; prop(p, g => fm.push(lanternG(g, hand, swing, fl)))
    p.glow(fm[0][0], fm[0][1], 70, C('#ff9a3a'), 0.32 + 0.05 * fl); p.glow(fm[0][0], fm[0][1], 14, C('#fff0a0'), 0.7)
    for (let i = 0; i < 2; i++) { const a = t * TAU * (5 + i * 2) / x.D * 3 + i * 3; p.px(fm[0][0] + Math.cos(a) * (8 + i * 4), fm[0][1] - 6 + Math.sin(a * 1.3) * 5, C('#e8dcc8')) }
  },
}
