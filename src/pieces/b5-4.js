// Batch 5, part 4: particles — snowfall, sparkler, soap bubbles, dandelion seeds, cherry blossom.
// Props go into grids wrapped in the cast's per-side outline, light from the top-left, soft light only with additive glow.
import { C, W, track, sm, seg, ease, clamp, lerp, TAU, rng } from './_fx.js'
import { Grid, bubble } from '../vendor/pixelfx/critters-lib.js'
import { mix } from '../vendor/pixelfx/index.js'
import { ramp, s3, block, ball, limb, outlineFn, INK } from '../cast/kit.js'
import { joints, POSE, drawCharacter } from '../cast/index.js'

const STAGE = { size: [256, 160], origin: [128, 140], fps: 30, loop: true }
const HUMANOID = ['S', 'M', 'L']
const REST = { nf: [7, 0], ff: [-7, 0], nh: [8, -38], fh: [-6, -40], lean: 0, crouch: 0, tilt: 0, lift: 0, eyes: 'open', mouth: 'smile', look: [0.4, 0] }
const SOFTOL = mix(INK, C('#6a5a7a'), 0.45)
const WOOD = ramp(['#22120a', '#42240f', '#64381a', '#8a5226', '#b07434', '#d49a52'])
const IRON = ramp(['#121018', '#22202c', '#363442', '#52505f', '#767688', '#a6a8b8'])
const SNOW = ['#0c1024', '#18224a', '#28407a', '#3e66a8', '#6894d0', '#a2c6ee', '#d8ecff', '#ffffff'].map(C)
const LEAF = ramp(['#143a14', '#2a6a22', '#4a9a32', '#7ac84a', '#b8f07a'])
const PINK = ramp(['#5a1a3a', '#a83a6a', '#e06a9a', '#f8a0c0', '#ffd0e0', '#fff0f6'])
const BARK = ramp(['#1e1218', '#3a2228', '#5a3634', '#7a4e44', '#9a6a58', '#b8866e'])

// ---------- helpers
// Secondary-motion clock (tails, capes) that repeats with the loop, and a whole number of breaths per loop.
const lt = x => 8 * Math.sin((TAU * x.t) / x.D)
const breath = (t, D) => Math.sin(t * TAU * Math.max(1, Math.round(6 * D / TAU)) / D)
const wrap = (v, w = 264) => ((((v + w / 2) % w) + w) % w) - w / 2
// World point of a joint of the cast in a pose.
function at(x, pose, key = 'head') { const Q = { ...POSE, ...pose }, q = joints(x.spec, Q)[key]; return [Q.x + (Q.face < 0 ? -1 : 1) * q[0], Q.y - Q.lift + q[1]] }
// Where the mouth sits for a pose: head centre plus a per-species offset (heads stay upright, only move).
const MOUTH = { 'fox-courier': [13, 6], cat: [13, 7], crow: [9, 4], golem: [5, 5] }
function mouthAt(x, pose) { const Q = { ...POSE, ...pose }, J = joints(x.spec, Q), [mx, my] = MOUTH[x.spec.id] ?? [5, 6.5]; return [Q.x + J.head[0] + mx * J.k, Q.y - Q.lift + J.head[1] + my * J.k] }
// Pose-space point (hand units) to world, facing +x.
const pw = (x, ax, q, crouch = 0) => [ax + q[0] * x.k, q[1] * x.k + crouch * x.k * 0.3]
// The cast with its own weapon and shield put away: the thing in hand is this piece's prop.
function actor(x, pose) { const spec = { ...x.spec, weapon: null }; if (spec.id === 'frog-knight') spec.back = null; return spec }
const put = (p, x, pose) => drawCharacter(p, actor(x), { t: lt(x), ...pose })
// A stage-wide grid: draw a prop into it, wrap it in the cast outline, put it down.
function prop(p, fn) { const g = new Grid(-132, -156, 264, 184); fn(g); g.outline(outlineFn(SOFTOL)); g.draw(p) }
const slab = (g, cx, cy, rx, ry, R, n = 6, b = R.length - 1.6) => block(g, cx, cy, rx, ry, n, (u, v) => s3(R, b - u * 0.9 - v * 1.3))
// The meadow backdrop can leave gaps under the sky and between its hill bands: fill them with sky or far hill.
function mend(p) { const sky = C('#c4e4f8'), hill = C('#6a9ac0'); for (let gx = -132; gx < 132; gx++) { let below = false; for (let y = -46; y < -6; y++) { if (p.get(gx, y)) { if (y > -40) below = true; continue } p.px(gx, y, below ? hill : sky) } } }
// A checked picnic blanket with a wicker basket, lit from the top-left.
function picnic(p, cx) {
  prop(p, g => {
    g.shade(cx - 26, -5, cx + 26, -1, (qx, qy) => { const ch = (Math.floor((qx - cx) / 5) + Math.floor(qy / 2)) & 1; return C(ch ? (qy < -3 ? '#ff6a5a' : '#d83a3a') : (qy < -3 ? '#fff4ea' : '#e8d8cc')) })
    block(g, cx + 12, -9, 8, 5, 4, (u, v) => s3(WOOD, (Math.floor(u * 8 + v * 3) & 1 ? 4.4 : 3.4) - u * 0.8 - v * 0.9))
    limb(g, [cx + 6, -13], [cx + 12, -20], 0.9, 0.9, WOOD); limb(g, [cx + 12, -20], [cx + 18, -13], 0.9, 0.9, WOOD)
    ball(g, cx - 10, -8, 3, 3, ramp(['#5a0a10', '#a01a20', '#e0403a', '#ff8a6a', '#ffd0c0']))
  })
  p.px(cx - 11, -10, W); p.line(cx - 10, -11, cx - 9, -13, C('#3a6a1a'))
}
// A little four-point twinkle.
function twinkle(p, x0, y0, s, col = W) { if (s <= 0) return; const L = Math.round(1 + s * 3); for (let i = 1; i <= L; i++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.px(x0 + dx * i, y0 + dy * i, i === L ? C('#fff0a0') : col); p.px(x0, y0, W); p.glow(x0, y0, 6 + 6 * s, C('#fff6c0'), 0.5 * s) }

// ---------- snowfall
// Snow blanket over the floor: wavy white crest, cold body, glints.
const crest = gx => Math.round(-4 - 1.5 * Math.sin(gx * 0.06) - Math.sin(gx * 0.17 + 1))
function drift(p) {
  for (let gx = -132; gx < 132; gx++) {
    const top = crest(gx)
    p.px(gx, top - 1, SNOW[3])
    for (let y = top; y < 24; y++) p.px(gx, y, y === top ? SNOW[7] : y < top + 3 ? SNOW[6] : y > 12 ? SNOW[4] : (gx * 7 + y * 13) % 37 === 0 ? SNOW[7] : SNOW[5])
  }
}
// Flakes of one depth layer: n falls per loop (loop-safe), sway, size by layer.
function flakes(p, t, D, { N, seed, n, sway, layer }) {
  for (let i = 0; i < N; i++) {
    const R = rng(seed * 101 + i), u = ((t / D) * n + R.next()) % 1, x0 = R.range(-140, 140), ph = R.range(0, TAU), m = 1 + (i % 3)
    const y = -152 + u * 176, gx = Math.round(wrap(x0 + Math.sin((TAU * t * m) / D + ph) * sway + u * 10))
    if (y > (layer === 0 ? -8 : crest(gx) - 1)) continue
    if (layer === 0) p.px(gx, y, SNOW[i % 3 ? 4 : 5])
    else if (layer === 1) p.px(gx, y, Math.sin(t * 8 + ph) > 0.4 ? W : SNOW[6])
    else { p.px(gx, y, W); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.px(gx + dx, y + dy, SNOW[6]); p.glow(gx, y, 4, SNOW[6], 0.25) }
  }
}
// Street lamp with a snow cap, and a short fence with snow on the rails.
function winterProps(p, t) {
  const LX = 78
  p.glow(LX, -64, 46, C('#ffb050'), 0.38)
  prop(p, g => {
    limb(g, [LX, -3], [LX, -60], 2, 1.6, IRON)
    slab(g, LX, -4, 5, 2.5, IRON); slab(g, LX, -61, 5, 1.5, IRON)
    g.shade(LX - 4, -71, LX + 4, -62, (qx, qy) => (Math.abs(qx - LX) < 3.2 ? C(qy < -68 ? '#fff6c0' : '#ffd27a') : IRON[2]))
    block(g, LX, -73, 6, 2.2, 3, (u, v) => (v < 0 ? SNOW[7] : SNOW[5]))
    for (const fx of [-112, -94, -76]) { slab(g, fx, -12, 2, 11, WOOD); block(g, fx, -24, 2.6, 1.6, 3, (u, v) => (v < 0 ? SNOW[7] : SNOW[6])) }
    // a snowman between hero and lamp: three packed balls, coal, carrot, twig arms
    const SX = 44; ball(g, SX, -8, 9, 7.5, SNOW.slice(3), 4.3); ball(g, SX, -21, 6.5, 5.5, SNOW.slice(3), 4.3); ball(g, SX, -31, 5, 4.5, SNOW.slice(3), 4.3)
    limb(g, [SX - 5, -22], [SX - 13, -29], 0.7, 0.6, WOOD); limb(g, [SX + 5, -22], [SX + 12, -27], 0.7, 0.6, WOOD)
    block(g, SX, -37, 5, 1.2, 4, () => IRON[1]); block(g, SX, -40, 3.4, 3, 4, (u) => s3(IRON, 2.6 - u))
    for (const ry of [-17, -9]) { g.shade(-118, ry - 1, -70, ry + 1, (qx, qy) => s3(WOOD, qy < ry ? 4 : 2.4)); g.shade(-118, ry - 3, -70, ry - 2, (qx) => (Math.sin(qx * 0.4) > -0.6 ? SNOW[7] : 0)) }
  })
  p.glow(LX, -67, 8, C('#fff0a0'), 0.7)
  for (const [ex, ey] of [[42, -32], [46, -32], [44, -19], [44, -15]]) p.px(ex, ey, INK)
  p.line(46, -30, 51, -29, C('#ff8a2a')); p.px(47, -31, C('#ffc070'))
}
export const snowfall = {
  id: 'particles/snowfall', name: 'Snowfall', ...STAGE, duration: 5, scene: 'night',
  desc: 'Snow falls in three depths over a lamplit night; the hero spots one big flake, tips back, sticks out a tongue and catches it with a happy shiver.',
  tags: ['snow', 'winter', 'flakes', 'night', 'tongue', 'cozy', 'particles'],
  cast: { default: 'fox-courier', rigs: HUMANOID },
  draw(p, t, x) {
    const D = this.duration, k = x.k, ax = -14, CATCH = 2.6, b = breath(t, D)
    const IDLE = { ...REST, nh: [6, -32], fh: [-5, -33], crouch: b * 0.6, look: [0.6 * Math.sin((TAU * t) / D), -0.1] }
    const UP = { ...REST, nh: [13, -36], fh: [-11, -37], lean: -8, tilt: -24, look: [0.6, -1], mouth: 'o' }
    const ps = track(t, [[0, IDLE], [0.8, IDLE], [1.2, { ...IDLE, look: [0.5, -1], tilt: -8, lean: -3, mouth: 'smile' }], [1.6, UP], [CATCH, UP],
      [CATCH + 0.1, { ...UP, crouch: 3, tilt: -10, lean: 2, eyes: 'happy', mouth: 'smile' }], [3.0, { ...IDLE, lift: 4, eyes: 'happy', mouth: 'open', nh: [12, -46], fh: [-8, -46] }],
      [3.3, { ...IDLE, crouch: 2, eyes: 'happy' }], [4.0, { ...IDLE, eyes: 'happy' }], [4.4, IDLE], [D, IDLE]])
    const shiver = t > CATCH && t < CATCH + 0.4 ? Math.round(Math.sin(t * 90)) : 0
    const pose = { ...ps, x: ax + shiver, face: 1 }
    flakes(p, t, D, { N: 110, seed: 1, n: 1, sway: 2, layer: 0 })
    winterProps(p, t)
    drift(p)
    x.shadow(ax, crest(ax), 13 * k, pose.lift)
    put(p, x, pose)
    // tongue out while the head is tipped back, then the special flake rides down onto it
    const m = mouthAt(x, pose), tongue = t > 1.5 && t < CATCH + 0.05
    if (tongue) { const L = Math.round(2 + 2 * sm(1.5, 1.7, t)); p.rect(m[0] - 1, m[1] - L, 1, L, INK); p.rect(m[0] + 2, m[1] - L, 1, L, INK); p.rect(m[0], m[1] - L - 1, 2, 1, INK); p.rect(m[0], m[1] - L, 2, L, C('#ff7c8c')); p.px(m[0], m[1] - L, C('#ffb8c0')) }
    const mc = mouthAt(x, { ...UP, x: ax, face: 1 }), tc = [mc[0] + 1, mc[1] - 5]
    if (t > 0.5 && t < CATCH) { const u = seg(t, 0.5, CATCH), e = ease.inOutSine(u), fx = Math.round(lerp(tc[0] + 34, tc[0], e) + Math.sin(u * 9) * 8 * (1 - u)), fy = Math.round(lerp(-150, tc[1], ease.outQuad(u))), r = Math.floor(t * 6) % 2; p.glow(fx, fy, 10, SNOW[6], 0.5); for (let j = 1; j <= 3; j++) for (const [dx, dy] of r ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : [[1, 1], [-1, 1], [1, -1], [-1, -1]]) p.px(fx + dx * j, fy + dy * j, j === 3 ? SNOW[5] : SNOW[7]); p.px(fx, fy, W); for (const [dx, dy] of r ? [[1, 1], [-1, 1], [1, -1], [-1, -1]] : [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.px(fx + dx, fy + dy, SNOW[6]) }
    if (t >= CATCH && t < CATCH + 0.4) twinkle(p, tc[0], tc[1], 1 - seg(t, CATCH, CATCH + 0.4), SNOW[6])
    flakes(p, t, D, { N: 80, seed: 2, n: 2, sway: 4, layer: 1 })
    flakes(p, t, D, { N: 20, seed: 3, n: 3, sway: 7, layer: 2 })
  },
}

// ---------- sparkler
const HOT = ['#ffffff', '#fff6c0', '#ffe066', '#ffb02c', '#f2622e', '#8a2a14'].map(C)
// Heart outline, s 0..1 from the top cusp; pose units, radius scale r.
const heart = (s, r) => { const a = s * TAU; return [16 * Math.sin(a) ** 3 * r / 16, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * r / 16] }
// A string of paper lanterns between two poles, and a sand bucket of spare sparklers.
const LANT = ['#ff5a4a', '#ffd23a', '#7ae0ff', '#ff8ad0', '#9aff7a'].map(C)
function festoon(p, t, D) {
  const A = [36, -66], B = [122, -78], sag = q => lerp(A[1], B[1], q) + Math.sin(q * Math.PI) * 12
  prop(p, g => {
    limb(g, [A[0], 0], A, 1.6, 1.2, WOOD); limb(g, [B[0], 0], B, 1.6, 1.2, WOOD)
    const BX = 60; block(g, BX, -5, 6, 5, 2.4, (u, v) => s3(IRON, 4.2 - u * 1.4 - v * 0.8)); slab(g, BX, -10, 6.5, 1.2, IRON, 6, 5)
    g.shade(BX - 5, -11, BX + 5, -10, () => C('#d8b878'))
    for (const [dx, h] of [[-3, 12], [0, 15], [3, 11]]) g.shade(BX + dx, -10 - h, BX + dx, -11, (qx, qy) => (qy < -10 - h * 0.45 ? C('#5a5058') : IRON[4]))
  })
  for (let q = 0; q <= 1; q += 1 / 90) p.px(lerp(A[0], B[0], q), sag(q), C('#2a2430'))
  for (let i = 1; i < 6; i++) {
    const q = i / 6, lx = lerp(A[0], B[0], q), ly = sag(q) + 1, c = LANT[i - 1], sw = Math.sin((TAU * t) / D * 2 + i) * 0.8
    p.glow(lx, ly + 5, 12, c, 0.35)
    p.line(lx, ly, lx + sw, ly + 2, C('#2a2430'))
    p.ellipse(lx + sw, ly + 6, 3.6, 4.2, INK); p.ellipse(lx + sw, ly + 6, 2.8, 3.4, mix(c, INK, 0.25)); p.ellipse(lx + sw - 0.6, ly + 5.4, 1.6, 2.2, mix(c, W, 0.45))
    p.rect(lx + sw - 2, ly + 2, 4, 1, INK); p.rect(lx + sw - 2, ly + 10, 4, 1, INK)
  }
}
export const sparkler = {
  id: 'particles/sparkler', name: 'Sparkler', ...STAGE, duration: 4, scene: 'night',
  desc: 'Waves a fizzing sparkler at night and writes a glowing heart in the air; the trail flares, cools from white to ember and fades while sparks spit from the tip.',
  tags: ['sparkler', 'night', 'trail', 'heart', 'sparks', 'celebration', 'particles'],
  cast: { default: 'brawler', rigs: HUMANOID },
  draw(p, t, x) {
    const D = this.duration, k = x.k, ax = -50, T0 = 0.8, T1 = 2.4, SH = [3, -55], HC = [39, -72], R = 18, L = 18
    // tip path in pose units over time: rest low, rise to the cusp, trace the heart, flourish, lower
    const LOW = [24, -58], start = [HC[0] + heart(0, R)[0], HC[1] + heart(0, R)[1]]
    const tipAt = tt => {
      if (tt < 0.4 || tt > 3.6) return [LOW[0] + Math.sin((TAU * tt * 7) / D) * 0.8, LOW[1] + Math.cos((TAU * tt * 5) / D) * 0.8]
      if (tt < T0) { const e = ease.inOutCubic(seg(tt, 0.4, T0)); return [lerp(LOW[0], start[0], e), lerp(LOW[1], start[1], e) - Math.sin(e * Math.PI) * 6] }
      if (tt < T1) { const h = heart(ease.inOutSine(seg(tt, T0, T1)), R); return [HC[0] + h[0], HC[1] + h[1]] }
      if (tt < 2.7) { const u = seg(tt, T1, 2.7); return [start[0] + Math.sin(u * Math.PI) * 7, start[1] - Math.sin(u * Math.PI) * 5] }
      const e = ease.inOutCubic(seg(tt, 2.7, 3.6)); return [lerp(start[0], LOW[0], e), lerp(start[1], LOW[1], e)]
    }
    // the stick points away from the shoulder, so the wrist does part of the drawing
    const tipP = tipAt(t), dd = Math.hypot(tipP[0] - SH[0], tipP[1] - SH[1]) || 1, hand = [tipP[0] - (tipP[0] - SH[0]) / dd * L, tipP[1] - (tipP[1] - SH[1]) / dd * L], b = breath(t, D)
    const dr = sm(0.5, 0.9, t) * (1 - sm(2.6, 3.0, t)), proud = sm(2.4, 2.6, t) * (1 - sm(3.5, 3.9, t))
    const pose = { ...REST, x: ax, face: 1, nh: hand, fh: [-4, -34], crouch: b * 0.5, lean: dr * 4, look: [0.8, lerp(-0.2, -0.6, dr)], eyes: proud > 0.5 ? 'happy' : 'open', mouth: proud > 0.5 ? 'open' : dr > 0.5 ? 'o' : 'smile' }
    const tip = pw(x, ax, tipP), hw = pw(x, ax, hand), fl = 0.8 + 0.2 * Math.sin(t * 53)
    p.glow(tip[0], tip[1], 60, C('#ff9a3a'), 0.22 * fl)
    festoon(p, t, D)
    // the heart trail: hot white at the pen, gold body, ember edge; flares at the flourish then cools and fades
    const fade = 1 - sm(2.75, 3.6, t), flare = t > T1 && t < 2.75 ? 1 - seg(t, T1, 2.75) : 0, NS = 72
    let prev = null
    for (let i = 0; i <= NS; i++) {
      const tb = T0 + (i / NS) * (T1 - T0); if (tb > t || fade <= 0.04) break
      const q = pw(x, ax, tipAt(tb)), age = t - tb, heat = 1 - clamp(age / 0.35)
      if (prev) {
        p.glowLine(prev[0], prev[1], q[0], q[1], 5 + flare * 3, HOT[3], (0.28 + flare * 0.3) * fade)
        p.line(prev[0], prev[1], q[0], q[1], fade < 0.35 ? HOT[5] : fade < 0.7 ? HOT[4] : heat > 0.5 || flare > 0.4 ? HOT[0] : heat > 0.1 ? HOT[1] : HOT[2])
      }
      prev = q
    }
    x.shadow(ax, 0, 13 * k)
    put(p, x, pose)
    // the sparkler: bare wire in the fist, grey coating burning toward the tip
    const dx = tip[0] - hw[0], dy = tip[1] - hw[1]
    p.line(hw[0], hw[1], hw[0] + dx * 0.45, hw[1] + dy * 0.45, IRON[4]); p.line(hw[0] + 1, hw[1], hw[0] + 1 + dx * 0.45, hw[1] + dy * 0.45, IRON[2])
    p.line(hw[0] + dx * 0.45, hw[1] + dy * 0.45, tip[0], tip[1], C('#5a5058')); p.line(hw[0] + dx * 0.45 + 1, hw[1] + dy * 0.45, tip[0] + 1, tip[1], C('#2a2430'))
    // sparks: born on a loop-safe schedule at the tip where it was, thrown out, falling, forking
    for (let i = 0; i < 70; i++) {
      const Rr = rng(900 + i), bt = (i / 70) * D, age = (((t - bt) % D) + D) % D, life = Rr.range(0.15, 0.34)
      if (age > life) continue
      const o = pw(x, ax, tipAt(bt)), a = Rr.next() * TAU, v = Rr.range(30, 80), sx = o[0] + Math.cos(a) * v * age, sy = o[1] + Math.sin(a) * v * age + 140 * age * age
      const u = age / life, ex = sx - Math.cos(a) * v * 0.03, ey = sy - (Math.sin(a) * v + 280 * age) * 0.03
      p.line(ex, ey, sx, sy, u < 0.4 ? HOT[0] : u < 0.75 ? HOT[2] : HOT[3])
      if (i % 4 === 0 && u > 0.6) { p.px(sx + 1, sy - 1, HOT[1]); p.px(sx - 1, sy - 1, HOT[1]); p.px(sx, sy + 1, HOT[2]) }
    }
    p.circle(tip[0], tip[1], 1.6, HOT[1]); p.px(tip[0], tip[1], W); p.glow(tip[0], tip[1], 12, HOT[2], 0.8 * fl)
  },
}

// ---------- bubble wand
const SHEEN = ['#3aa8ff', '#ff5ac8', '#3ad06a', '#ffb02a', '#8a6aff'].map(C)
const BOT = ramp(['#2a1050', '#4a2490', '#7a48d0', '#a87ef0', '#d8c0ff', '#ffffff'])
// One soap bubble: iridescent rim that cycles colour, wobble, then a pop of droplets.
function soap(p, bx, by, r, age, life, ph) {
  if (age < life) {
    const h = Math.floor(age * 3 + ph) % SHEEN.length, rim = SHEEN[h], lit = mix(SHEEN[(h + 1) % 5], W, 0.5)
    bubble(p, bx, by, r * Math.min(1, age * 8 + 0.2), [W, lit, rim, mix(rim, C('#1a1a5a'), 0.45)], 1, 0.09 * Math.sin(age * 9 + ph))
    return
  }
  const a = age - life; if (a > 0.18) return
  if (a < 0.05) p.px(bx, by, W)
  for (let j = 0; j < 7; j++) { const q = (j / 7) * TAU + ph, rr = r + a * 40; p.px(bx + Math.cos(q) * rr, by + Math.sin(q) * rr + a * a * 120, a < 0.09 ? W : SHEEN[j % 5]) }
}
export const bubbleWand = {
  id: 'particles/bubble-wand', name: 'Bubble wand', ...STAGE, duration: 5, scene: 'meadow',
  desc: 'Dips a wand in a soap bottle, blows a puff of bubbles, then sweeps the wand to trail more; they drift and shimmer through every colour and pop into droplets.',
  tags: ['bubbles', 'soap', 'wand', 'blow', 'shimmer', 'pop', 'meadow', 'particles'],
  cast: { default: 'cat', rigs: HUMANOID },
  draw(p, t, x) {
    const D = this.duration, k = x.k, ax = -58, BX = ax + 22 * k, b = breath(t, D)
    // the wand's ring in pose units, and the wand angle from the hand
    const ringAt = tt => {
      const LOW = [18, -30], DIP = [(BX - ax) / k, -16 / k], MOUTH = [17, -71]
      if (tt < 0.45) return LOW
      if (tt < 0.8) return [lerp(LOW[0], DIP[0], ease.inOutCubic(seg(tt, 0.45, 0.8))), lerp(LOW[1], DIP[1], ease.inOutCubic(seg(tt, 0.45, 0.8)))]
      if (tt < 1.0) return [DIP[0] + Math.sin(tt * 40) * 0.6, DIP[1] + 1]
      if (tt < 2.25) { const e = ease.outBack(seg(tt, 1.0, 1.35)); return [lerp(DIP[0], MOUTH[0], e), lerp(DIP[1], MOUTH[1], e)] }
      if (tt < 3.4) { const u = ease.inOutSine(seg(tt, 2.25, 3.4)), a = lerp(2.6, -0.5, u); return [8 + Math.cos(a) * 20, -60 - Math.sin(a) * 16] }
      return [lerp(8 + Math.cos(-0.5) * 20, LOW[0], ease.inOutCubic(seg(tt, 3.6, 4.6))), lerp(-60 + Math.sin(0.5) * 16, LOW[1], ease.inOutCubic(seg(tt, 3.6, 4.6)))]
    }
    const WV = [-3, 13], ring = ringAt(t), hand = [ring[0] + WV[0], ring[1] + WV[1]]
    const dip = sm(0.45, 0.75, t) * (1 - sm(0.95, 1.25, t)), blowing = t > 1.5 && t < 2.2, inhale = t > 1.3 && t < 1.5, happy = t > 2.3 && t < 4.6
    const pose = { ...REST, x: ax, face: 1, nh: hand, fh: [-3, -34], crouch: dip * 11 + b * 0.5, lean: dip * 16 + (blowing ? 6 : inhale ? -5 : 0), look: t < 1.2 ? [0.6, 0.6] : [0.8, -0.6], eyes: happy ? 'happy' : 'open', mouth: blowing || inhale ? 'o' : 'smile' }
    mend(p); picnic(p, 54)
    // bottle of soap on the grass
    prop(p, g => {
      block(g, BX, -6, 5, 6, 2.6, (u, v) => (v < -0.1 ? s3(BOT, 4.6 - u * 1.2) : s3(BOT, 3.6 - u * 1.4 - v)))
      slab(g, BX, -13, 2.2, 1.6, BOT, 6, 3.8)
      g.shade(BX - 3, -6, BX + 3, -5, (qx) => C(qx < BX - 1 ? '#ffe8f8' : '#ffb0e8'))
    })
    p.px(BX - 2, -9, W)
    x.shadow(ax, 0, 13 * k); x.shadow(BX, 0, 6)
    const rw = pw(x, ax, ring, pose.crouch), hw = pw(x, ax, hand, pose.crouch)
    put(p, x, pose)
    // the wand: stick and a pink ring; a soap film shimmers in it while loaded
    prop(p, g => { limb(g, hw, [rw[0] + 1, rw[1] + 4 * k], 1, 1, WOOD); for (let i = 0; i < 24; i++) { const q = (i / 24) * TAU, l = -Math.cos(q) * 0.6 - Math.sin(q) * 0.8; g.set(rw[0] + Math.cos(q) * 4 * k, rw[1] + Math.sin(q) * 4 * k, l > 0.3 ? C('#ff8ac0') : l > -0.4 ? C('#e04a8a') : C('#9a2a5a')) } })
    if (t > 1.0 && t < 3.4) { const q = Math.floor(t * 6); p.px(rw[0] - 1, rw[1] - 1, W); p.px(rw[0] + 1, rw[1], SHEEN[q % 5]); p.px(rw[0], rw[1] + 1, SHEEN[(q + 2) % 5]); p.glow(rw[0], rw[1], 5, SHEEN[q % 5], 0.25) }
    if (blowing) { const m = mouthAt(x, pose); for (let j = 0; j < 2; j++) { const u = ((t * 4 + j * 0.5) % 1); p.line(m[0] + 2 + u * 5, m[1] - 1 + j * 2, m[0] + 4 + u * 5, m[1] - 1 + j * 2, C('#ffffff')) } }
    // bubbles from the blow and from the sweep; loop-safe ages
    for (let i = 0; i < 15; i++) {
      const R = rng(400 + i), sweep = i >= 8, bt = sweep ? lerp(2.5, 3.3, (i - 8) / 6) : lerp(1.55, 2.15, i / 7), age = (((t - bt) % D) + D) % D, life = R.range(2.0, 3.2)
      if (age > life + 0.2) continue
      const o = pw(x, ax, ringAt(bt), 0), vx = sweep ? R.range(10, 30) : R.range(28, 70), vy = sweep ? R.range(-20, 6) : R.range(-34, 10), ph = R.range(0, 6)
      const bx = o[0] + (vx * (1 - Math.exp(-age * 1.4))) / 1.4 + 18 * age, by = o[1] + (vy * (1 - Math.exp(-age * 1.4))) / 1.4 - 9 * age + Math.sin(age * 3 + ph) * 4
      soap(p, bx, by, R.range(3, sweep ? 5.5 : 7.5), age, life, ph)
    }
  },
}

// ---------- dandelion
const SEEDC = ['#6a5030', '#a89060', '#d8d8e8', '#ffffff'].map(C)
// A dandelion head at (x, y): radial pappus seeds (only those not yet blown) around a tan pod; open 0..1 for a bud opening.
function puffball(p, x0, y0, gone, k = 1, open = 1) {
  if (open < 1) { p.circle(x0, y0, 1.5 + open * 2, LEAF[2]); p.px(x0 - 1, y0 - 1, LEAF[4]) }
  for (let i = 0; i < 22; i++) {
    if (gone(i)) continue
    const a = (i / 22) * TAU, L = 5 * k * open
    if (L < 1) continue
    const ex = x0 + Math.cos(a) * L, ey = y0 + Math.sin(a) * L, lit = -Math.cos(a) * 0.6 - Math.sin(a) * 0.8
    p.line(x0 + Math.cos(a) * 1.5, y0 + Math.sin(a) * 1.5, ex, ey, lit > -0.3 ? SEEDC[2] : C('#a8a8c0'))
    p.px(ex, ey, lit > -0.5 ? SEEDC[3] : SEEDC[2])
  }
  p.circle(x0, y0, 1.5, SEEDC[1]); p.px(x0 - 0.5, y0 - 0.5, C('#e8d098'))
}
// One flying seed: a little parachute, flipping as it flutters.
function seedFly(p, sx, sy, f) {
  p.px(sx, sy - 1, SEEDC[3]); p.px(sx - 1, sy - 1 - (f ? 1 : 0), SEEDC[3]); p.px(sx + 1, sy - 1 - (f ? 0 : 1), SEEDC[3])
  p.px(sx - 2, sy - (f ? 1 : 0), C('#8a8aa8')); p.px(sx + 2, sy - (f ? 0 : 1), C('#8a8aa8'))
  p.px(sx, sy, C('#b8b8c8')); p.px(sx, sy + 1, SEEDC[1]); p.px(sx, sy + 2, C('#4a3a20'))
}
// Meadow decor: blooming yellow dandelions, a couple of old clocks, a mossy rock.
function meadowBits(p) {
  prop(p, g => {
    block(g, 96, -5, 13, 7, 2.4, (u, v) => (v < -0.45 && u < 0.4 ? s3(LEAF, 3.2 - u) : s3(ramp(['#2a2838', '#46445a', '#6a6880', '#8e8ca4', '#b4b2c8']), 3.6 - u * 1.2 - v * 1.3)))
    for (const [fx, h] of [[18, 9], [30, 7], [64, 10], [116, 8], [-108, 9], [-120, 6]]) { limb(g, [fx, -1], [fx + 1, -h], 0.6, 0.5, LEAF); ball(g, fx + 1, -h - 1, 2.4, 2, ramp(['#8a5a00', '#d89a10', '#ffd23a', '#fff07a']), 3.2) }
    for (const fx of [44, 128]) limb(g, [fx, -1], [fx + 1, -14], 0.6, 0.5, LEAF)
  })
  for (const fx of [44, 128]) puffball(p, fx + 1, -15, () => false, 0.8)
}
export const dandelion = {
  id: 'particles/dandelion', name: 'Dandelion wish', ...STAGE, duration: 5.4, scene: 'meadow',
  desc: 'Takes a deep breath and blows a dandelion clock; the seeds sail off on the breeze, one lands at their feet and sprouts a new puffball, which they pick.',
  tags: ['dandelion', 'seeds', 'blow', 'wish', 'breeze', 'meadow', 'nature', 'particles'],
  cast: { default: 'sprout', rigs: HUMANOID },
  draw(p, t, x) {
    const D = this.duration, k = x.k, ax = -66, BLOW = 1.3, LAND = 2.9, PICK = 4.2, b = breath(t, D)
    const GX = ax + 30 * k, GY = -1
    mend(p); meadowBits(p)
    const HOLD = { ...REST, nh: [13, -50], fh: [-4, -34], crouch: b * 0.5, look: [0.7, -0.3] }
    const ps = track(t, [[0, HOLD], [0.5, HOLD], [1.05, { ...HOLD, nh: [12, -55], lean: -7, tilt: -6, eyes: 'closed', mouth: 'flat' }], [BLOW, { ...HOLD, nh: [12, -55], lean: -7, tilt: -6, eyes: 'closed', mouth: 'flat' }],
      [BLOW + 0.12, { ...HOLD, nh: [12, -55], lean: 9, tilt: 6, mouth: 'o' }], [1.85, { ...HOLD, nh: [12, -55], lean: 7, tilt: 4, mouth: 'o' }],
      [2.3, { ...HOLD, nh: [12, -44], look: [0.9, -1], eyes: 'happy', mouth: 'open' }], [2.7, { ...HOLD, nh: [12, -42], look: [0.9, -0.6], eyes: 'happy' }],
      [3.05, { ...HOLD, nh: [10, -36], look: [0.8, 1], mouth: 'o' }], [3.75, { ...HOLD, nh: [8, -36], look: [0.8, 1] }],
      [PICK, { ...REST, crouch: 16, lean: 26, nh: [(GX - ax) / k + 1, -11], fh: [6, -26], nf: [9, 0], ff: [-8, 0], look: [0.6, 1] }],
      [4.4, { ...REST, crouch: 15, lean: 24, nh: [(GX - ax) / k - 1, -16], fh: [6, -26], nf: [9, 0], ff: [-8, 0], look: [0.6, 1] }],
      [D, HOLD]])
    const pose = { ...ps, x: ax, face: 1 }, cr = pose.crouch
    const hw = pw(x, ax, pose.nh, cr), held = t < 3.05 || t > PICK, fresh = t > PICK || t < BLOW
    const head = [hw[0] + 3 * k, hw[1] - 13 * k]
    const detach = i => BLOW + 0.08 + rng(700 + i).next() * 0.5
    // the dropped bare stem tumbles into the grass and is gone; a sprout rises where the lone seed landed
    if (t > 3.05 && t < 3.6) { const u = seg(t, 3.05, 3.4), sx = hw[0] + 4 * u, sy = lerp(hw[1], -2, ease.inQuad(u)); if (!(t > 3.4 && Math.floor(t * 20) % 2)) p.line(sx, sy, sx + 10 * (1 - u) + 2, sy - 10 * (1 - u) - 1, LEAF[2]) }
    if (t > LAND && t < PICK + 0.02) {
      const g = ease.outBack(seg(t, LAND + 0.1, 3.5)), op = ease.outBack(seg(t, 3.5, 3.85)), top = GY - 13 * g
      prop(p, gg => { limb(gg, [GX, GY], [GX + 1, top], 0.8, 0.6, LEAF); for (const s of [-1, 1]) for (let j = 0; j < 6 * g; j++) gg.set(GX + s * (j + 1), GY - 1 - Math.round(j * 0.6) - (j % 2), LEAF[s < 0 ? 3 : 2]) })
      if (g > 0.8) puffball(p, GX + 1, top - 1, () => false, k * 0.9, op)
      if (t < LAND + 0.4) twinkle(p, GX, GY - 2, 1 - seg(t, LAND, LAND + 0.4))
    }
    x.shadow(ax, 0, 13 * k)
    put(p, x, pose)
    if (held) {
      p.line(hw[0], hw[1], head[0], head[1] + 1, LEAF[2]); p.line(hw[0] + 1, hw[1], head[0] + 1, head[1] + 1, LEAF[1])
      puffball(p, head[0], head[1], i => !fresh && t > detach(i), k)
    }
    if (t > BLOW && t < 1.7) { const m = mouthAt(x, pose); for (let j = 0; j < 3; j++) { const u = (t * 5 + j / 3) % 1; p.line(m[0] + 2 + u * 7, m[1] - 2 + j * 2, m[0] + 4 + u * 7, m[1] - 2 + j * 2 - 1, W) } }
    // the seeds on the breeze; seed 0 is the one that drifts down to the grass
    for (let i = 0; i < 22; i++) {
      const R = rng(700 + i); R.next()
      const bt = detach(i), age = (((t - bt) % D) + D) % D, h0 = [pw(x, ax, [16, -55], 0)[0] + 3 * k, pw(x, ax, [16, -55], 0)[1] - 13 * k], a = (i / 22) * TAU
      const sx0 = h0[0] + Math.cos(a) * 5 * k, sy0 = h0[1] + Math.sin(a) * 5 * k, ph = R.range(0, 6)
      if (i === 0) { if (age < LAND - bt) { const u = age / (LAND - bt); seedFly(p, lerp(sx0, GX, u) + Math.sin(u * 8) * 6 * (1 - u), lerp(sy0, GY - 3, ease.inOutSine(u)) - Math.sin(u * Math.PI) * 18, Math.floor(age * 8) % 2) } continue }
      const vx = R.range(14, 64), vy = R.range(-46, 16), e = (1 - Math.exp(-age * 2)) / 2
      const sx = sx0 + vx * e + 30 * age + Math.sin(age * 2.2 + ph) * 3, sy = sy0 + vy * e - R.range(2, 11) * age + Math.sin(age * 1.7 + ph) * 6
      if (sx > 134 || sy < -142 || age > D - 0.1) continue
      seedFly(p, sx, sy, Math.floor(age * 6 + ph) % 2)
    }
  },
}

// ---------- cherry blossom
const TREE = { x: -72 }
const hash = (a, b = 0) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
// Blossom clumps inside a wide dome, lower ones a step darker; sorted so the lower, nearer clumps overlap the upper.
const CANOPY = Array.from({ length: 46 }, (_, i) => { const R = rng(80 + i), a = R.range(Math.PI, TAU), d = Math.sqrt(R.next()); return [TREE.x + 8 + Math.cos(a) * d * 62, -92 + Math.sin(a) * d * 34 + R.range(0, 12), R.range(6, 10)] }).sort((p, q) => p[1] - q[1])
function blossomTree(p) {
  prop(p, g => {
    limb(g, [TREE.x, 1], [TREE.x + 3, -62], 7, 4.5, BARK)
    for (const [ex, r] of [[-12, 3], [12, 3.2]]) limb(g, [TREE.x + (ex < 0 ? -2 : 2), -6], [TREE.x + ex, 1], r, 1.6, BARK)
    for (const [ex, ey, r] of [[-112, -92, 2], [-30, -98, 2.4], [-16, -90, 1.8], [-76, -116, 2.2], [-56, -108, 2]]) limb(g, [TREE.x + 2, -58], [ex, ey], 3.8, r, BARK)
    for (const [cx, cy, r] of CANOPY) block(g, cx, cy, r, r * 0.8, 2, (u, v, d, qx, qy) => {
      const h = hash(Math.floor(qx), Math.floor(qy)), low = clamp((cy + 92) / 40), q = h > 0.86 ? 1 : h < 0.07 ? -1 : 0
      return s3(PINK, 5.0 - u * 1.1 - v * 1.4 - d * 1.2 - low * 1.6 + q)
    })
    for (const [ex, ey] of [[-106, -82], [-30, -84], [-18, -82]]) limb(g, [ex + 6, ey - 6], [ex, ey], 1.4, 0.8, BARK)
  })
  for (let i = 0; i < 40; i++) { const [cx, cy, r] = CANOPY[i % CANOPY.length], R = rng(60 + i), a = R.range(3.6, 5.2), d = R.range(0.2, 0.7) * r; p.px(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, i % 3 ? PINK[5] : W) }
}
// A petal: 2-px sliver that flips between flat and edge-on as it flutters.
function petal(p, px, py, f, c = PINK[4]) { if (f) { p.px(px, py, c); p.px(px + 1, py, PINK[3]); p.px(px + 2, py + 1, PINK[2]) } else { p.px(px, py, c); p.px(px, py + 1, PINK[3]); p.px(px + 1, py + 1, PINK[2]) } }
export const cherryBlossom = {
  id: 'particles/cherry-blossom', name: 'Cherry blossom', ...STAGE, duration: 6, scene: 'meadow',
  desc: 'Sits under a cherry tree in bloom while petals flutter down and pile up; catches one on an open palm, then a spring gust sweeps the petals away.',
  tags: ['cherry', 'sakura', 'petals', 'spring', 'tree', 'calm', 'wind', 'particles'],
  cast: { default: 'elf-archer', rigs: HUMANOID },
  draw(p, t, x) {
    const D = this.duration, k = x.k, S = x.spec.skel, ax = -38, GUST = 5.2, CATCH = 2.8, b = breath(t, D)
    const SIT = { ...REST, crouch: S.hip - 5 / k + b * 0.6, lean: -6 + b, nf: [19, 0], ff: [13, 0], nh: [15, -19], fh: [-10, -6], look: [0.5, -0.6] }
    const PALM = { ...SIT, nh: [24, -38], look: [0.8, 0.4], lean: 2 }
    const ps = track(t, [[0, SIT], [1.4, { ...SIT, look: [0.8, -1] }], [2.1, PALM], [CATCH, PALM], [3.0, { ...PALM, eyes: 'happy', mouth: 'open' }], [GUST, { ...PALM, eyes: 'happy' }],
      [5.4, { ...PALM, eyes: 'closed', mouth: 'o', lean: -2, look: [1, 0] }], [5.7, { ...SIT, eyes: 'open', look: [1, -0.3] }], [D, SIT]])
    const pose = { ...ps, x: ax, face: 1 }, gu = sm(GUST, D, t)
    mend(p); blossomTree(p)
    // the petal carpet that never leaves, under the tree
    for (let i = 0; i < 46; i++) { const R = rng(30 + i), gx = R.range(-126, 20), gy = R.range(-3, 5); p.px(gx, gy, [PINK[3], PINK[4], PINK[2]][i % 3]); if (i % 4 === 0) p.px(gx + 1, gy, PINK[3]) }
    x.shadow(ax + 8 * k, 0, 18 * k)
    put(p, x, pose)
    // the pile: falls once per loop, lands, lies, and is swept off by the gust
    for (let i = 0; i < 64; i++) {
      const R = rng(200 + i), bt = R.range(0, 2.4), F = R.range(2.2, 2.8), [cx, cy, r] = CANOPY[i % CANOPY.length], sx = cx + R.range(-r, r), sy = cy + R.range(0, r * 0.7), ph = R.range(0, 6)
      const yl = R.range(-3, 4), age = t - bt; if (age < 0) continue
      const fa = Math.min(age, F), fx = sx + 9 * fa + Math.sin(fa * 3 + ph) * 5, fy = lerp(sy, yl, fa / F)
      const del = R.range(0, 0.25), g = ease.inQuad(seg(t, GUST + del, D)), gx = fx + 290 * g, gy = fy - Math.sin(g * Math.PI) * 14
      if (gx > 134) continue
      petal(p, gx, gy, age < F || g > 0 ? Math.floor(t * 8 + ph) % 2 : 1, i % 3 ? PINK[4] : PINK[5])
    }
    // the drifting layer: one fall per loop each, carried round the stage by the gust (a whole stage width, so it loops)
    for (let i = 0; i < 34; i++) {
      const R = rng(300 + i), u = (t / D + R.next()) % 1, age = u * D, F = 3.2, [cx, cy, r] = CANOPY[i % CANOPY.length], ph = R.range(0, 6)
      if (age > F) continue
      const fx = wrap(cx + R.range(-r, r) + 8 * age + Math.sin(age * 2.6 + ph) * 6 + 264 * ease.inQuad(seg(t, GUST, D))), fy = lerp(cy + r * 0.3, -1, age / F) - Math.sin(Math.PI * gu) * 10
      petal(p, fx, fy, Math.floor(t * 7 + ph) % 2, PINK[i % 2 ? 4 : 3])
    }
    // the petal that settles on the open palm, then rides the gust away
    const hw = pw(x, ax, pose.nh, pose.crouch), pc = pw(x, ax, PALM.nh, PALM.crouch)
    if (t > 0.6 && t < CATCH) { const u = seg(t, 0.6, CATCH); petal(p, lerp(-50, pc[0], u) + Math.sin(u * 10) * 6 * (1 - u), lerp(-104, pc[1] - 3, ease.inOutSine(u)), Math.floor(t * 7) % 2, PINK[5]) }
    else if (t >= CATCH && t < D) { const g = ease.inQuad(seg(t, GUST + 0.05, D)); petal(p, hw[0] + 200 * g, hw[1] - 3 - Math.sin(g * Math.PI) * 18, g > 0 ? Math.floor(t * 9) % 2 : 1, PINK[5]); if (t < CATCH + 0.3) twinkle(p, pc[0], pc[1] - 5, 0.7 * (1 - seg(t, CATCH, CATCH + 0.3))) }
    // gust streaks
    if (t > GUST) for (let j = 0; j < 5; j++) { const q = seg(t, GUST + j * 0.08, D - 0.1 + j * 0.02), sx = -140 + q * 300, sy = -66 - j * 12 + Math.sin(j * 2) * 4; if (q > 0 && q < 1) { p.line(sx, sy, sx + 18, sy, C('#ffffff')); p.line(sx + 18, sy, sx + 22, sy - 2, C('#e0ecf8')) } }
  },
}
