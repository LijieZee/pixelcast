// Batch 3, part 5: thunder hammer, laser, static, EMP, a stray rocket, a landmine, a rolling barrel, crossbow, slingshot, spear.
// Props are drawn into grids and wrapped in the cast's per-side outline; light from the top-left; glow only additive.
import { C, W, track, hitstop, impact, dust, smear, pop, sm, seg, ease, clamp, lerp, TAU, P, rng, sparkle, FIRE_RAMP } from './_fx.js'
import { Grid, tongue, firePuff } from '../vendor/pixelfx/critters-lib.js'
import { bolt, forks, mix } from '../vendor/pixelfx/index.js'
import { ramp, s3, block, ball, limb, capsule, outlineFn, INK } from '../cast/kit.js'
import { joints, POSE, drawCharacter, character } from '../cast/index.js'
import { stride } from './movement.js'

const STAGE = { size: [256, 160], origin: [128, 140], fps: 30, loop: true }
const HUMANOID = ['S', 'M', 'L']
const REST = { nf: [7, 0], ff: [-7, 0], nh: [8, -38], fh: [-6, -40], lean: 0, crouch: 0, tilt: 0, lift: 0, eyes: 'open', mouth: 'smile' }
const WOOD = ramp(['#22120a', '#42240f', '#64381a', '#8a5226', '#b07434', '#d49a52'])
const IRON = ramp(['#121018', '#22202c', '#363442', '#52505f', '#767688', '#a6a8b8'])
const STEEL = ramp(['#0f121c', '#1f2433', '#353d52', '#556078', '#7f8ba3', '#b8c3d6', '#f2f6ff'])
const GOLD = ramp(['#5a2a10', '#a8601a', '#e8a01a', '#ffd23a', '#fff0a0', '#ffffff'])
const STONE = ramp(['#1e1a28', '#3a3648', '#5a566c', '#868298', '#b8b4c8'])
const STRAW = ramp(['#5a3a10', '#8a6020', '#c09238', '#e8c060', '#fff0a0'])
const RED = ramp(['#3a0608', '#7a1014', '#b8221e', '#e84a36', '#ff8a6a', '#ffd0c0'])
const LEAF = ramp(['#143a14', '#2a6a22', '#4a9a32', '#7ac84a', '#b8f07a'])
const TIN = ramp(['#22262e', '#464c58', '#767e8e', '#a8b0bc', '#d8dee6', '#ffffff'])
const SMK = ['#1c1820', '#2c2832', '#433d4a', '#5e5666', '#7e7686'].map(C)
const ZAP = ['#ffffff', '#e0f6ff', '#9ad8ff', '#4a9aff', '#2a4ab8'].map(C)
const SOFTOL = mix(INK, C('#6a5a7a'), 0.45)
const hash = (a, b = 0) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }

// ---------- helpers
// Secondary-motion clock (tails, capes) that repeats with the loop, and a whole number of breaths per loop.
const lt = x => 8 * Math.sin((TAU * x.t) / x.D)
const breath = (t, D) => Math.sin(t * TAU * Math.max(1, Math.round(6 * D / TAU)) / D)
// World position of a joint of the cast in a pose; and a world point back into pose units for a hand.
function at(x, pose, key, spec = x.spec) { const Q = { ...POSE, ...pose }, q = joints(spec, Q)[key]; return [Q.x + (Q.face < 0 ? -1 : 1) * q[0], Q.y - Q.lift + q[1]] }
const toPose = (x, ps, w) => [((w[0] - ps.x) * (ps.face < 0 ? -1 : 1)) / x.k, (w[1] + (ps.lift ?? 0)) / x.k - (ps.crouch ?? 0) * 0.3]
// The cast without its own weapon, for pieces where the thing in hand is this piece's prop.
const bare = (p, x, pose) => drawCharacter(p, { ...x.spec, weapon: null }, { t: x.t * 6, ...pose })
// A stage-wide grid: draw a prop into it, wrap it in the cast outline, put it down.
function prop(p, fn, fade = 1) { const g = new Grid(-132, -156, 264, 180); fn(g); g.outline(outlineFn(SOFTOL)); g.draw(p, fade) }
const slab = (g, cx, cy, rx, ry, R, n = 6, b = R.length - 1.6) => block(g, cx, cy, rx, ry, n, (u, v) => s3(R, b - u * 0.9 - v * 1.3))
// Solid smoke puff lit top-left.
function puff(p, x, y, r, warm = 0) {
  if (r < 0.8) return
  const c = i => (warm > 0 ? mix(SMK[i], C('#ff8a2a'), warm * 0.35) : SMK[i])
  p.circle(x, y, r, c(1)); p.circle(x - r * 0.2, y - r * 0.25, r * 0.74, c(2)); if (r > 2.5) p.circle(x - r * 0.38, y - r * 0.42, r * 0.36, c(3))
}
// Explosion a seconds old at (x, y), scale s; ls shortens the smoke so it clears inside the loop.
function boom(p, sw, x, y, a, s = 1, seed = 1, ls = 1) {
  if (a < 0 || a > 2.2 * ls + 0.3) return
  if (a > 0.08) { const u = clamp((a - 0.08) / (2 * ls)); p.ellipse(x, y + 1, 12 * s * (1 - u * 0.3), 2.5 * s * (1 - u), SMK[0]) }
  for (let i = 0; i < 12; i++) {
    const R = rng(seed * 31 + i), b = 0.06 + R.range(0, 0.16), life = R.range(1.2, 1.8) * ls, u = (a - b) / life
    if (u <= 0 || u >= 1) continue
    const r = (7 + R.range(0, 5)) * s * Math.min(1, u * 5) * (1 - u * u), px = x + R.range(-9, 9) * s * (1 + u) + Math.sin(u * 5 + i) * 2, py = y - (10 + u * R.range(34, 56) + (i % 3) * 5) * s
    puff(p, px, py, r, 1 - clamp(u * 3))
  }
  for (let i = 0; i < 14; i++) {
    const R = rng(seed * 17 + i), ang = R.next() * TAU, v = R.range(5, 20) * s, life = R.range(0.3, 0.65), u = a / life
    if (u >= 1) continue
    const e = ease.outCubic(Math.min(1, a * 6))
    firePuff(p, x + Math.cos(ang) * v * e, y - 9 * s + Math.sin(ang) * v * 0.7 * e - a * 34 * s, 1 - u, (6 + R.range(0, 6)) * s, i * 0.37, FIRE_RAMP)
  }
  if (a < 0.07) { p.circle(x, y - 8 * s, (7 + a * 160) * s, W); p.glow(x, y - 8 * s, 90 * s, C('#fff6c0'), 0.9) }
  if (a < 0.28) p.ring(x, y - 6 * s, (8 + a * 170) * s, Math.max(1, 3 * (1 - a / 0.28)), C(a < 0.1 ? '#ffffff' : '#ffe0a0'))
  for (let i = 0; i < 16; i++) { const R = rng(seed * 7 + i), ang = -Math.PI / 2 + R.range(-1.4, 1.4), v = R.range(70, 190) * s, life = R.range(0.35, 0.8); sw.add(P.EMBER, x + Math.cos(ang) * v * a, y - 8 + Math.sin(ang) * v * a + 260 * a * a, Math.cos(ang) * v, Math.sin(ang) * v + 520 * a, a, life, 0, 1) }
  p.glow(x, y - 14 * s, 70 * s, C('#ff8a2a'), 0.65 * (1 - clamp(a / 0.9)))
}
// A tumbling chunk thrown from (x, y): flies, lands, skids, blinks out at `gone`.
function chunk(p, x, y, a, R, cols, gone = 9) {
  if (a < 0 || a > gone) return
  const vx = R.range(-90, 90), vy = R.range(-220, -110), g = 520, tl = (-vy + Math.sqrt(vy * vy + 2 * g * -y)) / g
  const tt = Math.min(a, tl), px = x + vx * tt + (a > tl ? vx * 0.15 * Math.min(0.3, a - tl) : 0), py = Math.min(-1, y + vy * tt + 0.5 * g * tt * tt)
  const ang = a < tl ? a * R.range(8, 18) : R.next() * 3, L = R.range(2, 4), c = Math.cos(ang) * L, s = Math.sin(ang) * L
  if (a > gone - 0.3 && Math.floor(a * 20) % 2) return
  p.line(px - c, py - s, px + c, py + s, cols[0]); p.line(px - c, py - s + 1, px + c, py + s + 1, cols[1])
}
// Jagged double-lined bolt, reseeded every couple of frames so it crackles.
function zap(p, x0, y0, x1, y1, seed, k = 1, w = 2, nf = 2) {
  const r = rng(seed), path = bolt(r, x0, y0, x1, y1, { jag: 0.22, depth: 5 })
  for (let i = 1; i < path.length; i++) { const [a, b] = [path[i - 1], path[i]]; p.line(a[0], a[1] + 1, b[0], b[1] + 1, ZAP[3]); if (w > 1) p.line(a[0] + 1, a[1], b[0] + 1, b[1], ZAP[2]); p.line(a[0], a[1], b[0], b[1], k > 0.5 ? W : ZAP[1]) }
  for (const f of forks(r, path, { count: nf, len: 12 })) for (let i = 1; i < f.length; i++) p.line(f[i - 1][0], f[i - 1][1], f[i][0], f[i][1], ZAP[2])
  p.glowLine(x0, y0, x1, y1, 14, ZAP[2], 0.5 * k)
}
// Side view of a ring on the floor, back half dimmer.
function oval(p, x, y, rx, ry, w, front, back) { const n = Math.ceil(rx * 3); for (let k = 0; k < w; k++) for (let i = 0; i < n; i++) { const a = (i / n) * TAU, s = Math.sin(a); p.px(x + Math.cos(a) * (rx - k), y + s * Math.max(1, ry - k * 0.4), s > 0 ? front : back) } }
// Brick wall section: mortar, every brick lit top-left.
function bricks(p, x0, y0, x1, y1, R, bw = 14, bh = 7) {
  p.rect(x0, y0, x1 - x0, y1 - y0, INK); p.rect(x0 + 1, y0 + 1, x1 - x0 - 2, y1 - y0 - 2, R[0])
  for (let y = y0 + 1, r = 0; y < y1 - 1; y += bh, r++) for (let bx = x0 + 1 - (r % 2 ? bw / 2 : 0); bx < x1 - 1; bx += bw) {
    const a = Math.max(bx, x0 + 1), b = Math.min(bx + bw - 1, x1 - 1), h = Math.min(bh - 1, y1 - 1 - y)
    if (b - a < 2 || h < 2) continue
    p.rect(a, y, b - a, h, R[2]); p.rect(a, y, b - a, 1, R[4]); p.rect(a, y + 1, 1, h - 1, R[3]); p.rect(a, y + h - 1, b - a, 1, R[1])
  }
}
// A flying thing that drops in from the sky onto its spot (fresh prop for the next loop).
const dropIn = (t, t0, d = 0.3) => (t < t0 ? null : -150 * (1 - ease.outBounce(seg(t, t0, t0 + d))))

// ---------- electric
// A big two-faced hammer at the hand along angle a; hot paints the lit faces with charge.
function hammer(g, hand, a, hot = 0, f = 0) {
  const c = Math.cos(a), s = Math.sin(a), top = [hand[0] + c * 22, hand[1] + s * 22], nx = -s, ny = c
  limb(g, [hand[0] - c * 7, hand[1] - s * 7], top, 1.8, 1.8, WOOD)
  capsule(g, top[0] - nx * 9, top[1] - ny * 9, top[0] + nx * 9, top[1] + ny * 9, 5.5, 5.5, (u, q, d) => {
    if (Math.abs(u - 0.5) < 0.09) return s3(GOLD, 4 - q * 1.6)
    if (hot > 0.3 && q < -0.35 && ((f + Math.floor(u * 9)) % 3)) return ZAP[1]
    return s3(STEEL, 5 - q * 2.2 - d * d * 0.9 - (Math.abs(u - 0.5) < 0.16 ? 1 : 0))
  })
  return top
}
const CLOUD = ['#0e0e1c', '#181828', '#24243a', '#32324e', '#46466a', '#64648c'].map(C)
// A storm cloud bank across the top: dark belly, lit tops; lit (0..1) during a strike.
function storm(p, t, D, lit) {
  const L = i => CLOUD[Math.min(5, i + (lit > 0.5 ? 2 : 0))]
  const puffs = []; for (let i = 0; i < 11; i++) puffs.push([-140 + i * 27 + Math.sin(TAU * t / D + i) * 2, -144 + (i % 3) * 4 + (i % 2) * 2, 12 + (i * 7) % 6])
  puffs.push([58, -124, 12], [82, -120, 14], [106, -125, 12])
  for (const [cx, cy, r] of puffs) p.circle(cx, cy + 2, r + 1, INK)
  for (const [cx, cy, r] of puffs) p.circle(cx, cy, r, L(1))
  for (const [cx, cy, r] of puffs) p.circle(cx - r * 0.2, cy - r * 0.28, r * 0.72, L(2))
  for (const [cx, cy, r] of puffs) p.circle(cx - r * 0.38, cy - r * 0.5, r * 0.36, L(3))
  for (let i = 0; i < 46; i++) { const R = rng(500 + i), sp = 2 + (i % 3), y = ((t / D) * sp + R.next()) % 1 * 150 - 128, x0 = R.range(-140, 150) - (y + 128) * 0.25; if (y < -4) p.line(x0, y, x0 - 1.5, y + 5, C(i % 4 ? '#3a4a78' : '#5a6aa0')) }
}
export const thunderHammer = {
  id: 'electric/thunder-hammer', name: 'Thunder hammer', ...STAGE, duration: 3.4, scene: 'night',
  desc: 'Raises the hammer to the storm, lightning strikes it and it crackles with charge, then it slams the ground and an electric shockwave races out.',
  tags: ['hammer', 'lightning', 'storm', 'slam', 'shockwave', 'electric'],
  cast: { default: 'dwarf-smith', rigs: HUMANOID },
  shake: t => (t > 1.0 && t < 1.08 ? 1.5 : t > 1.74 && t < 2.05 ? 3 : 0),
  draw(p, t, x) {
    const STRIKE = 1.0, SLAM = 1.74, tt = hitstop(t, SLAM, 0.1), a = t - SLAM, k = x.k, ax = -34, f = Math.floor(t * 15)
    const IDLE = { ...REST, nh: [12, -30], fh: [5, -33], ha: 1.25, lean: breath(t, x.D) * 1.2 }
    const RAISE = { ...REST, crouch: -1, lean: -6, nh: [4, -80], fh: [0, -76], ha: -1.75, eyes: 'angry', mouth: 'open', look: [0.3, -1] }
    const SL = { ...REST, crouch: 12, lean: 26, nf: [12, 0], ff: [-12, 0], nh: [26, -22], fh: [20, -24], eyes: 'angry', mouth: 'grit', x: ax, face: 1 }
    SL.ha = Math.asin(clamp((-6 - at(x, SL, 'nh')[1]) / 22, -0.3, 1))
    const ps = track(tt, [[0, IDLE], [0.35, IDLE], [0.6, { ...IDLE, crouch: 7, lean: 10, nh: [16, -26], fh: [10, -28], ha: 1.4, mouth: 'grit' }], [0.88, RAISE], [1.5, { ...RAISE, crouch: 2 }],
      [1.64, { ...RAISE, lean: -12, ha: -2.1, crouch: -2 }], [SLAM, SL], [2.35, SL], [2.85, { ...IDLE, eyes: 'happy', mouth: 'smile' }], [3.4, IDLE]])
    const { ha, ...pose } = ps; Object.assign(pose, { x: ax, face: 1, t: lt(x), flash: t > STRIKE && t < STRIKE + 0.07 ? 1 : 0 })
    const hot = t > STRIKE && t < SLAM + 0.05 ? 1 : 0
    storm(p, t, x.D, t > STRIKE && t < STRIKE + 0.12 || t > 1.18 && t < 1.22 ? 1 : 0)
    const hand = at(x, pose, 'nh'), c = Math.cos(ha), s = Math.sin(ha), head = [hand[0] + c * 22, hand[1] + s * 22]
    // scorch: charred dish with blue cracks that cool off
    if (a > 0 && a < 1.5) { const u = 1 - sm(1.0, 1.5, a), heat = clamp(1 - a / 0.8); p.ellipse(head[0], 1, 20 * u, 3 * u + 0.5, C('#14121c')); for (let j = 0; j < 6; j++) { const d = j % 2 ? 1 : -1; let cx = head[0], cy = 0; const len = (12 + hash(j, 4) * 18) * ease.outCubic(seg(a, 0, 0.12)) * u; for (let q = 0; q < len; q += 3) { const nx = cx + d * 3, ny = clamp(cy + (hash(j, q) - 0.45) * 2.4, 0, 5); p.line(cx, cy, nx, ny, heat > 0.4 ? ZAP[2] : heat > 0.1 ? ZAP[4] : INK); cx = nx; cy = ny } } }
    // shockwave: an electric ring racing out along the floor, arcs running ahead of it on both sides
    const su = seg(a, 0, 0.55)
    if (su > 0 && su < 1) { const rx = 8 + 116 * ease.outExpo(su), ry = 2 + 6 * ease.outCubic(su); oval(p, head[0], 0, rx, ry, Math.max(1, Math.round(4 * (1 - su))), su < 0.3 ? W : ZAP[2], ZAP[3]); p.glow(head[0], -4, rx * 0.6, ZAP[2], 0.4 * (1 - su))
      for (const d of [-1, 1]) for (let j = 0; j < 2; j++) zap(p, head[0] + d * 4, -1 - j * 2, head[0] + d * rx, -2 - hash(f, j + d) * 6, f * 7 + j + (d > 0 ? 3 : 0), 1 - su, 1, 1)
      for (let j = 0; j < 5; j++) { const xx = head[0] + (j - 2) * rx * 0.45; zap(p, xx, -1, xx + (hash(f, j) - 0.5) * 8, -10 - hash(j, f) * 14 * (1 - su), f * 11 + j, 0.4, 1, 0) } }
    for (let i = 0; i < 9; i++) { const R = rng(70 + i); if (a < 0 || a > 1.2) break; const vx = R.range(30, 120) * (i % 2 ? 1 : -1), vy = R.range(-190, -110), tl = (-2 * vy) / 520, ta = Math.min(a, tl), qx = head[0] + vx * ta, qy = a > tl ? -2 : Math.min(-2, vy * ta + 260 * ta * ta); if (a < 1.0 || Math.floor(a * 20) % 2) { p.circle(qx, qy, 2.2, INK); p.circle(qx, qy, 1.5, C('#5a566c')); p.px(qx - 1, qy - 1, C('#b8b4c8')) } }
    x.shadow(ax, 0, 14 * k)
    if (tt > 1.62 && tt < SLAM + 0.03) for (let q = 0; q < 18; q++) { const v = q / 18, an = -2.1 + v * (ha + 2.1); p.px(hand[0] + Math.cos(an) * 26, hand[1] + Math.sin(an) * 26, v > 0.8 ? W : ZAP[2]) }
    bare(p, x, pose)
    prop(p, g => hammer(g, hand, ha, hot, f))
    // the strike: a bolt from the cloud down onto the raised hammer, then a fainter re-strike
    if (t > STRIKE - 0.02 && t < STRIKE + 0.14 || t > 1.17 && t < 1.23) { zap(p, head[0] - 26, -138, head[0], head[1] - 5, Math.floor(t * 30) * 3, 1, 2, 3); p.glow(head[0], head[1], 50, ZAP[1], 0.8); p.glow(head[0], -100, 120, ZAP[3], 0.35) }
    if (hot) { for (let j = 0; j < 3; j++) { const a0 = t * 23 + j * 2.1; zap(p, head[0] + Math.cos(a0) * 8, head[1] + Math.sin(a0) * 8, head[0] + Math.cos(a0 + 1.3) * 13, head[1] + Math.sin(a0 + 1.3) * 13, f * 3 + j, 0.4, 1, 0) } p.glow(head[0], head[1], 22, ZAP[2], 0.55) }
    impact(p, x.sw, head[0], -3, a, { size: 1.3, n: 18, ramp: ['#ffffff', '#e0f6ff', '#9ad8ff', '#4a9aff', '#2a4ab8'].map(C) })
    dust(p, head[0], 0, a, { n: 10, size: 1.4, seed: 3 })
    if (a > 0.04 && a < 0.9) { const u = seg(a, 0.04, 0.2); p.text('KRAKOOM!', 20, -104 + 3 * (1 - u), C('#bfe8ff'), { align: 'center', scale: 2, outline: C('#1a2a6a') }) }
  },
}

// Laser: a red beam from the chest that sweeps the floor; the scorch line cools from white to soot and fades.
const LASER = ['#ffffff', '#ffe0e0', '#ff6a6a', '#e81a2a', '#7a0a14'].map(C)
function crate(g, cx, by, w, h) {
  g.shade(cx - w / 2, by - h, cx + w / 2 - 1, by - 1, (qx, qy) => {
    const u = (qx - cx) / (w / 2), v = (by - qy) / h, l = 3.6 - u * 0.9 - (1 - v) * 0.4
    if (Math.abs(u) > 0.8 || v > 0.87 || v < 0.13) return s3(WOOD, l + 1)
    if (Math.abs((qx - cx + w / 2) - (by - qy) * (w / h)) < 1.3) return s3(WOOD, l + 0.6)
    return s3(WOOD, l - (Math.floor(qy) % 4 === 0 ? 1.2 : 0))
  })
  for (const [dx, dy] of [[-w / 2 + 1, -h + 1], [w / 2 - 2, -h + 1], [-w / 2 + 1, -2], [w / 2 - 2, -2]]) g.set(cx + dx, by + dy, IRON[4])
}
export const laserBeam = {
  id: 'electric/laser-beam', name: 'Laser beam', ...STAGE, duration: 3.8, scene: 'dungeon',
  desc: 'Braces and charges its chest core, then fires a laser that hits the floor and sweeps forward, slicing a crate and leaving a glowing scorch line.',
  tags: ['laser', 'beam', 'robot', 'sweep', 'scorch', 'charge'],
  cast: { default: 'robot', rigs: HUMANOID },
  shake: t => (t > 1.3 && t < 2.3 ? 1 : 0),
  draw(p, t, x) {
    const k = x.k, ax = -88, F0 = 1.3, F1 = 2.25, X0 = -36, X1 = 116, CX = 66, f = Math.floor(t * 30)
    const sweep = u => lerp(X0, X1, (1 - Math.cos(Math.PI * u)) / 2), when = xx => F0 + (F1 - F0) * Math.acos(clamp(1 - 2 * (xx - X0) / (X1 - X0), -1, 1)) / Math.PI
    const firing = t > F0 && t < F1 + 0.06, fx = sweep(seg(t, F0, F1)), tc = when(CX)
    const BR = { ...REST, crouch: 5, lean: -6, nf: [12, 0], ff: [-12, 0], nh: [-6, -34], fh: [-12, -36], eyes: 'angry', mouth: 'flat' }
    const pose = { ...track(t, [[0, REST], [0.3, REST], [0.6, BR], [F0, { ...BR, crouch: 7 }], [F0 + 0.08, { ...BR, lean: -12, crouch: 8, mouth: 'open' }], [F1, { ...BR, lean: -10, crouch: 7, mouth: 'open' }], [F1 + 0.15, { ...BR, lean: -4 }], [2.9, { ...REST, eyes: 'happy' }], [3.8, REST]]), x: ax - (firing ? 2 * sm(F0, F0 + 0.1, t) : 2 * (1 - sm(F1, 2.9, t)) * (t > F1 ? 1 : 0)), face: 1, t: lt(x) }
    if (firing) pose.lean += Math.sin(t * 70) * 1.2
    if (t > tc && t < tc + 0.9) pose.eyes = 'happy'
    const ch = at(x, pose, 'chest'), hp = at(x, pose, 'hip'), E = [(ch[0] + hp[0]) / 2 + 4 * k, (ch[1] + hp[1]) / 2 - 3 * k]
    // scorch line: hot right behind the beam, cooling to soot, which flakes away near the loop end
    if (t > F0) for (let xx = X0; xx < Math.min(fx, X1); xx++) {
      if (xx > CX - 10 && xx < CX + 10 && t > tc && t < tc + 0.05) continue
      const ag = t - when(xx), gone = 3.1 + hash(xx, 3) * 0.55
      if (t > gone) continue
      const col = ag < 0.05 ? W : ag < 0.18 ? C('#ffe066') : ag < 0.45 ? C('#ff8a2a') : ag < 0.9 ? C('#a8301a') : C('#1a1014')
      p.px(xx, -1, col); p.px(xx, 0, ag < 0.45 ? C('#a8301a') : C('#120a0c')); if (ag < 0.3 && xx % 5 === 0) p.glow(xx, -1, 6, C('#ff8a2a'), 0.35)
    }
    for (let j = 0; j < 9; j++) { const xx = X0 + 6 + j * 16, ag = t - when(xx); if (ag > 0.15 && ag < 1.4) { const u = (ag - 0.15) / 1.25; puff(p, xx + Math.sin(u * 5 + j) * 3, -3 - u * 26, 2.6 * (1 - u) + 0.6, 1 - u * 2) } }
    // the crate: stands in the path, bursts when the beam crosses it, a fresh one drops in
    const ca = t - tc, cy = dropIn(t, 3.4)
    if (ca < 0 || cy !== null) { x.shadow(CX, 0, 12); prop(p, g => crate(g, CX, cy ?? 0, 26, 24)) }
    if (ca > 0 && ca < 0.06) p.rect(CX - 13, -24, 26, 24, W)
    boom(p, x.sw, CX, 0, ca, 0.9, 5, 0.6)
    for (let j = 0; j < 12; j++) chunk(p, CX + (j - 6) * 2, -10, ca, rng(600 + j), [C('#b07434'), C('#42240f')], 1.1)
    // charge: motes spiral into the core while a ring tightens around it
    const ch2 = sm(0.35, F0, t) * (1 - sm(F0, F0 + 0.04, t))
    if (ch2 > 0) { for (let j = 0; j < 10; j++) { const v = ((t * 1.6 + j / 10) % 1), r = 30 * (1 - v), an = j * 0.63 + v * 4; p.px(E[0] + Math.cos(an) * r, E[1] + Math.sin(an) * r, j % 3 ? LASER[2] : W) } p.ring(E[0], E[1], 4 + 14 * (1 - (t * 3 % 1)), 1, LASER[3]); p.glow(E[0], E[1], 8 + 18 * ch2, LASER[2], 0.7 * ch2) }
    x.shadow(ax, 0, 13 * k)
    x.cast(pose)
    p.circle(E[0], E[1], 1.5 + 2 * Math.max(ch2, firing ? 1 : 0), firing || ch2 > 0.3 ? LASER[1] : LASER[4]); if (firing || ch2 > 0.2) p.px(E[0], E[1], W)
    if (firing) {
      const reach = sm(F0, F0 + 0.05, t), tx = lerp(E[0], fx, reach), ty = lerp(E[1], -1, reach), dx = tx - E[0], dy = ty - E[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, w = 3 + (f % 2)
      p.glowLine(E[0], E[1], tx, ty, 18, LASER[2], 0.7)
      for (let o = -w; o <= w; o++) p.line(E[0] + nx * o, E[1] + ny * o, tx + nx * o, ty + ny * o, Math.abs(o) === w ? LASER[4] : Math.abs(o) === w - 1 ? LASER[3] : Math.abs(o) > 0 ? LASER[2] : W)
      p.circle(E[0], E[1], 4, LASER[1]); p.px(E[0], E[1], W)
      if (reach > 0.9) { p.circle(tx, -2, 4 + (f % 2), C('#ffe066')); p.circle(tx, -2, 2 + (f % 2), W); p.glow(tx, -4, 32, C('#ff8a2a'), 0.7); for (let j = 0; j < 4; j++) { const R = rng(f * 4 + j); x.sw.add(P.SPARK, tx, -2, R.range(-60, 120), R.range(-200, -60), R.range(0, 0.15), 0.4, 0, 1) } firePuff(p, tx + 2, -5, 0.6, 5, (f % 7) * 0.3, FIRE_RAMP) }
    }
    if (t > F1 && t < 2.9) for (let j = 0; j < 3; j++) { const u = ((t - F1) * 1.4 + j / 3) % 1; puff(p, E[0] + 4 + u * 6, E[1] - 4 - u * 18, 2.5 * (1 - u) + 0.7) }
    dust(p, ax - 8, 0, t - F0, { n: 5, dir: -1, seed: 2 })
    pop(p, 'SLICE!', CX, -50, ca, C('#ff8a6a'))
  },
}

// Static: a rug, a door with a brass knob.
const RUG = ramp(['#3a0a1a', '#7a1a2a', '#b8323a', '#e8b04a', '#fff0a0'])
function rug(g, cx) { g.ellipse(cx, 2, 34, 5, (nx, ny) => { const r = nx * nx + ny * ny; if (r > 0.72) return s3(RUG, 3.4 - ny); return Math.floor((nx + 1) * 7) % 2 ? s3(RUG, 2.6 - ny * 0.8) : s3(RUG, 1.6 - ny * 0.6) }) }
function door(g, DX) {
  slab(g, DX + 14, -38, 17, 39, WOOD, 8, 4.2)
  const PX = [[DX + 4, DX + 12], [DX + 15, DX + 23]], PY = [[-69, -42], [-34, -6]]
  g.shade(DX, -74, DX + 27, -1, (qx, qy) => { let l = 3.4 - (qx - DX) / 27 * 1.2; for (const [a, b] of PX) for (const [c, d] of PY) if (qx > a && qx < b && qy > c && qy < d) { const e = Math.min(qx - a, b - qx, qy - c, d - qy); l = e < 1 ? (qx - a < 1 || qy - c < 1 ? 1.2 : 4.6) : 2.6 - (qx - a) / 14 } return s3(WOOD, l) })
  for (const hy of [-64, -14]) slab(g, DX + 26, hy, 1.5, 3, IRON, 4)
  ball(g, DX + 4, -36, 2.4, 2.4, GOLD); g.set(DX + 3, -37, GOLD[5])
}
export const staticCharge = {
  id: 'electric/static-charge', name: 'Static charge', ...STAGE, duration: 4.6, scene: 'kitchen',
  desc: 'Scuffs both feet on the rug with a grin until the hair stands on end, walks to the door, reaches for the knob and gets a big zap.',
  tags: ['static', 'zap', 'shock', 'comedy', 'electric', 'rug'],
  cast: { default: 'brawler', rigs: HUMANOID },
  shake: t => (t > 2.75 && t < 2.9 ? 2 : 0),
  draw(p, t, x) {
    const k = x.k, RX = -70, DX = 86, KX = DX + 4, KY = -36, ZT = 2.75, f = Math.floor(t * 15), a = t - ZT
    const stop = KX - 27 * k, back = stop - 24
    let ax, ps
    if (t < 1.5) { const sc = Math.sin(TAU * t * 2.6667); ax = RX + sc * 5; ps = { ...REST, nf: [6 + sc * 6, 0], ff: [-6 - sc * 6, 0], lean: 6 + sc * 2, crouch: 3, nh: [8 - sc * 4, -36], fh: [-6 + sc * 4, -38], eyes: 'happy', mouth: 'smile' } }
    else if (t < 2.5) { const u = seg(t, 1.5, 2.5); ax = lerp(RX, stop, ease.inOutSine(u)); ps = { ...REST, ...stride((u * 3) % 1, false), mouth: 'smile' } }
    else if (t < ZT) { ax = stop; ps = { ...REST, lean: 6, mouth: 'smile', look: [1, 0] }; const w = { x: ax, face: 1, ...ps }; ps.nh = toPose(x, w, [lerp(ax + 10 * k, KX - 3, sm(2.5, ZT, t)), KY]) }
    else if (t < 3.25) { const u = seg(t, ZT, 3.2); ax = lerp(stop, back, ease.outCubic(u)); ps = { ...REST, lift: Math.sin(u * Math.PI) * 12, lean: -22 * (1 - u * 0.4), nh: [-2, -58 + Math.sin(a * 60) * 4], fh: [-12, -50], nf: [10, -4], ff: [-4, -2], eyes: 'hurt', mouth: 'open', flash: a < 0.14 && f % 2 ? 1 : 0 } }
    else if (t < 3.75) { ax = back; ps = { ...REST, lean: -4, crouch: 3, eyes: t < 3.55 ? 'hurt' : 'open', mouth: 'o', tilt: Math.sin(t * 9) * 4 } }
    else { const u = seg(t, 3.75, 4.55); ax = lerp(back, RX, ease.inOutSine(u)); ps = { ...REST, ...(u < 1 ? stride((u * 3) % 1, false) : {}), mouth: 'flat' } }
    const face = t > 3.75 && t < 4.56 ? -1 : 1
    Object.assign(ps, { x: ax, face, t: lt(x) })
    const charge = t < ZT ? sm(0.15, 1.4, t) : 0, frizz = t < ZT ? charge : 1 - sm(3.3, 4.2, t)
    prop(p, g => { rug(g, RX); door(g, DX) })
    for (const ex of [-35, 35]) for (let i = -3; i <= 3; i += 2) p.line(RX + ex * 1.03, 2 + i * 0.8, RX + ex * 1.03 + Math.sign(ex) * 3, 2 + i, RUG[3])
    x.shadow(ax, 0, 13 * k, ps.lift ?? 0)
    if (t < 1.5 && Math.abs(Math.sin(TAU * t * 2.6667)) > 0.8) for (let j = 0; j < 2; j++) zap(p, ax + (j ? 6 : -6) * k, -1, ax + (j ? 12 : -12) * k, -5, f * 3 + j, 0.3, 1, 0)
    x.cast(ps)
    // hair on end: crackling strands standing off the head, longer the more it's charged
    const hd = at(x, ps, 'head')
    if (frizz > 0.05) for (let i = -3; i <= 3; i++) { const bx = hd[0] + i * 2.2 * k, by = hd[1] - 9 * k + Math.abs(i) * 1.2 * k, L = (3 + 6 * frizz) * (1 - Math.abs(i) * 0.08) * (0.85 + 0.3 * hash(i, f)), tx = bx + i * 1.4 * frizz, ty = by - L; p.line(bx, by, tx, ty, ZAP[3]); p.line(bx, by - 1, tx, ty, ZAP[2]); p.px(tx, ty, W) }
    if (charge > 0.2) { for (let j = 0; j < Math.floor(charge * 3); j++) { const R = rng(f * 5 + j), cx = ax + R.range(-12, 12) * k, cy = R.range(-60, -12) * k; zap(p, cx, cy, cx + R.range(-6, 6), cy + R.range(-6, 6), f * 9 + j, 0.3, 1, 0) } p.glow(hd[0], hd[1] - 8, 14 * charge, ZAP[2], 0.3 * charge) }
    if (t > 2.6 && t < ZT) { const h = at(x, ps, 'nh'); if (f % 2) zap(p, h[0] + 1, h[1], KX - 2, KY, f, 0.4, 1, 0) }
    if (a > 0 && a < 0.22) { zap(p, KX - 14, KY - 2, KX, KY, Math.floor(t * 30), 1, 2, 3); zap(p, KX - 14, KY + 1, KX, KY, Math.floor(t * 30) + 9, 1, 1, 1); p.glow(KX - 6, KY, 60, ZAP[1], 0.8 * (1 - a / 0.22)) }
    impact(p, x.sw, KX - 3, KY, a, { size: 0.8, n: 12, dir: -1, ramp: ['#ffffff', '#e0f6ff', '#9ad8ff', '#4a9aff', '#2a4ab8'].map(C) })
    if (a > 0.3 && a < 1.5) for (let j = 0; j < 3; j++) { const u = ((a - 0.3) * 0.9 + j / 3) % 1; puff(p, hd[0] - 4 + j * 4, hd[1] - 12 - u * 18, 2.4 * (1 - u) + 0.5) }
    if (a > 0.02 && a < 0.8) p.text('ZAP!', KX - 14, -70 - 6 * ease.outCubic(seg(a, 0, 0.3)), C('#bfe8ff'), { align: 'center', scale: 2, outline: C('#1a2a6a') })
  },
}

// EMP: hanging lamps and a terminal go dark when the ring passes, then flicker back.
function lamp(p, g, lx0, ly, on, sw = 0) {
  for (let y = -150; y < ly - 6; y += 2) g.set(lx0 + sw * (y + 150) / (ly + 144), y, IRON[3 + ((y >> 1) & 1)])
  const lx = lx0 + sw
  g.poly([[lx - 3, ly - 7], [lx + 3, ly - 7], [lx + 9, ly], [lx - 9, ly]], (qx) => s3(ramp(['#0e2a1e', '#1a4a32', '#2a6a48', '#4a9a6a', '#7acc94']), 3.6 - (qx - lx) / 5))
  ball(g, lx, ly + 2, 3, 2.6, on ? GOLD : IRON, on ? 5 : 3.4)
}
function power(t, hit, boot, seed) { if (t < hit) return 1; if (t < hit + 0.14) return Math.floor(t * 30 + seed) % 2; if (t < boot) return 0; if (t < boot + 0.35) return hash(Math.floor(t * 20), seed) > 0.55 ? 1 : 0; return 1 }
export const empBlast = {
  id: 'electric/emp-blast', name: 'EMP blast', ...STAGE, duration: 4.6, scene: 'tower',
  desc: 'Clicks a pulse device: a ring of energy sweeps the room, the lamps, a terminal and a robot rival all cut out, then flicker and reboot one by one.',
  tags: ['emp', 'pulse', 'blackout', 'robot', 'reboot', 'electric'],
  cast: { default: 'goblin-gunner', rigs: HUMANOID }, foe: { default: 'robot', alt: ['golem', 'astronaut'] },
  draw(p, t, x) {
    const k = x.k, ax = -86, FX = 44, PT = 1.0, SPD = 240, f = Math.floor(t * 15)
    const UP = { ...REST, nh: [20, -52], fh: [-6, -40], lean: 4, look: [1, -0.2], mouth: 'grit' }
    const ps = { ...track(t, [[0, { ...REST, nh: [10, -32] }], [0.5, { ...REST, nh: [10, -32] }], [0.85, UP], [PT, { ...UP, nh: [21, -53], eyes: 'closed' }], [1.15, { ...UP, eyes: 'happy', mouth: 'smile' }], [2.6, { ...UP, eyes: 'happy', mouth: 'smile' }], [3.0, { ...UP, mouth: 'o', look: [1, 0] }], [3.7, { ...UP, mouth: 'o' }], [4.2, { ...REST, nh: [10, -32], mouth: 'flat' }], [4.6, { ...REST, nh: [10, -32] }]]), x: ax, face: 1, t: lt(x) }
    const H = at(x, ps, 'nh'), DV = [H[0] + 2, H[1] - 6], hitAt = xx => PT + Math.abs(xx - DV[0]) / SPD
    const OBJ = [[-30, -96], [FX, -56], [92, -100], [112, -26]], BOOT = [2.85, 3.15, 3.35, 3.6]
    const pw = OBJ.map(([ox, oy], i) => power(t, hitAt(ox), BOOT[i], i * 7))
    // lamps and the terminal
    const swing = i => { const ag = t - hitAt(OBJ[i][0]); return ag > 0 ? Math.sin(ag * 9) * 5 * Math.exp(-ag * 1.6) * (1 - sm(3.6, 4.4, t)) : 0 }
    prop(p, g => { lamp(p, g, -30, -100, pw[0], swing(0)); lamp(p, g, 92, -104, pw[2], swing(2)); slab(g, 112, -14, 12, 14, IRON, 6); slab(g, 112, -19, 9, 6, ramp(['#020a06', '#04140c', '#082414']), 6); slab(g, 104, -4, 2, 2, pw[3] ? ramp(['#1a4a1a', '#3aff6a']) : IRON, 3) })
    for (const [i, lx0, ly] of [[0, -30, -98], [2, 92, -102]]) if (pw[i]) { const lx = lx0 + swing(i); p.glow(lx, ly + 4, 46, C('#ffc764'), 0.45); p.glow(lx, ly + 3, 10, C('#fff0a0'), 0.6) }
    if (pw[3]) { for (let r = 0; r < 4; r++) p.rect(105, -23 + r * 3, 4 + ((r * 5 + Math.floor(t * 4)) % 9), 1, C('#5aff8a')); p.glow(112, -19, 18, C('#3aff6a'), 0.3) }
    // the robot rival
    const fk = character(x.foeId).k, fh = hitAt(FX), fa = t - fh, rb = t - BOOT[1]
    let fp = { ...REST, x: FX, face: -1, lean: breath(t, x.D) * 1.5, crouch: breath(t, x.D) * 0.8, mouth: 'flat' }
    if (fa > 0 && rb < 0.4) { const sl = sm(0.15, 0.5, fa) * (1 - sm(0.35, 0.6, rb)); Object.assign(fp, { flash: fa < 0.15 && f % 2 ? 1 : 0, lean: lerp(-10, 16, sm(0, 0.4, fa)) * (1 - sm(0.3, 0.6, rb)), crouch: 9 * sl, tilt: 14 * sl, nh: [lerp(8, 4, sl), lerp(-38, -18, sl)], fh: [lerp(-6, -2, sl), lerp(-40, -20, sl)], eyes: fa < 0.15 ? 'hurt' : 'closed', mouth: 'flat' }) }
    else if (rb >= 0.4 && rb < 1.2) Object.assign(fp, { lift: Math.sin(seg(rb, 0.4, 0.7) * Math.PI) * 6, eyes: 'happy', mouth: 'open', tilt: Math.sin(rb * 30) * 3 * (1 - seg(rb, 0.4, 1.2)) })
    x.shadow(FX, 0, 13 * fk, fp.lift ?? 0)
    x.foe(fp)
    const fhd = at(x, fp, 'head', character(x.foeId))
    if (fa > 0 && fa < 0.25) for (let j = 0; j < 2; j++) { const R = rng(f * 3 + j); zap(p, FX + R.range(-10, 10) * fk, R.range(-60, -20) * fk, FX + R.range(-10, 10) * fk, R.range(-60, -20) * fk, f * 5 + j, 0.5, 1, 0) }
    if (fa > 0.4 && rb < 0) { const u = (t * 0.8) % 1; puff(p, fhd[0] + Math.sin(u * 6) * 2, fhd[1] - 12 - u * 18, 2.2 * (1 - u) + 0.5) }
    if (rb > -0.3 && rb < 0.45) { const bx = fhd[0] - 10, by = fhd[1] - 22, u = clamp((rb + 0.3) / 0.7); p.rect(bx - 1, by - 1, 22, 6, INK); p.rect(bx, by, 20, 4, C('#0a2a1a')); p.rect(bx, by, Math.round(20 * u), 4, C('#3aff6a')); p.rect(bx, by, Math.round(20 * u), 1, C('#b8ffc8')) }
    if (rb >= 0.4 && rb < 1.1) p.text('ONLINE', fhd[0], fhd[1] - 26, C('#7aff9a'), { align: 'center', outline: INK })
    // the operator and the pulse device
    x.shadow(ax, 0, 13 * k)
    bare(p, x, ps)
    const dOn = power(t, PT + 0.05, 3.0, 3)
    prop(p, g => { slab(g, DV[0], DV[1] + 2, 5, 6, IRON, 4); g.line(DV[0] + 2, DV[1] - 4, DV[0] + 4, DV[1] - 12, IRON[4]); ball(g, DV[0] + 4, DV[1] - 13, 1.5, 1.5, RED); slab(g, DV[0] - 1, DV[1] - 3, 2, 1.3, t > PT - 0.05 && t < PT + 0.15 ? ramp(['#3a0608', '#7a1014']) : RED, 3) })
    p.px(DV[0] + 1, DV[1] + 2, dOn ? C('#5ff0ff') : C('#1a3a44')); if (dOn) p.glow(DV[0] + 1, DV[1] + 2, 6, C('#5ff0ff'), 0.6)
    // the pulse: a bright ring and a wide soft wash expanding from the device
    const pa = t - PT
    if (pa > 0 && pa < 1.1) { const R = pa * SPD, u = pa / 1.1; p.glowRing(DV[0], DV[1], R, 16, ZAP[2], 0.7 * (1 - u)); p.ring(DV[0], DV[1], R, 3, u < 0.3 ? W : ZAP[1], 1 - u * 0.7); p.ring(DV[0], DV[1], Math.max(1, R - 6), 1, ZAP[2], 1 - u); p.ring(DV[0], DV[1], Math.max(1, R - 14), 1, ZAP[3], 0.8 * (1 - u)); for (let j = 0; j < 10; j++) { const an = j * 0.63 + pa * 2; p.px(DV[0] + Math.cos(an) * (R + 3), DV[1] + Math.sin(an) * (R + 3), W) } if (pa < 0.08) { p.circle(DV[0], DV[1], 6, W); p.glow(DV[0], DV[1], 50, ZAP[1], 0.8) } }
    for (const [ox, oy] of OBJ) { const ia = t - hitAt(ox); if (ia > 0 && ia < 0.2) { zap(p, ox - 6, oy, ox + 6, oy - 4, f * 13 + ox, 0.6, 1, 1); p.glow(ox, oy, 16, ZAP[2], 0.5) } }
    pop(p, 'BZZT', FX, -96, fa, C('#9ad8ff'))
  },
}

// ---------- explosions
// A firework rocket centered at (cx, cy) along angle a: striped body, gold cone, a stick trailing.
function rocket(g, cx, cy, a) {
  const c = Math.cos(a), s = Math.sin(a)
  g.line(cx - c * 6, cy - s * 6, cx - c * 17, cy - s * 17, WOOD[4])
  capsule(g, cx - c * 6, cy - s * 6, cx + c * 5, cy + s * 5, 2.6, 2.6, (u, q, d, l) => s3(Math.floor(l / 3) % 2 ? RED : TIN, 4.4 - q * 1.8 - d * d))
  g.poly([[cx + c * 5 - s * 3, cy + s * 5 + c * 3], [cx + c * 5 + s * 3, cy + s * 5 - c * 3], [cx + c * 11, cy + s * 11]], qx => s3(GOLD, 3.6))
}
// Catmull-Rom through points, u in 0..1.
function spline(pts, u) {
  const n = pts.length - 1, q = clamp(u) * n, i = Math.min(n - 1, Math.floor(q)), v = q - i
  const P0 = pts[Math.max(0, i - 1)], P1 = pts[i], P2 = pts[i + 1], P3 = pts[Math.min(n, i + 2)]
  const cr = (a, b, c2, d) => 0.5 * (2 * b + (-a + c2) * v + (2 * a - 5 * b + 4 * c2 - d) * v * v + (-a + 3 * b - 3 * c2 + d) * v * v * v)
  return [cr(P0[0], P1[0], P2[0], P3[0]), cr(P0[1], P1[1], P2[1], P3[1])]
}
const SHELLS = [{ n: 16, v: 125, cols: ['#ffffff', '#ffd0e0', '#ff5a8a', '#c8205a'] }, { n: 11, v: 80, cols: ['#ffffff', '#fff0a0', '#ffd23a', '#e8901a'] }, { n: 8, v: 42, cols: ['#ffffff', '#c8fff0', '#5af0c8', '#1a9a8a'] }]
export const fireworkRocket = {
  id: 'explosions/firework-rocket', name: 'Firework misfire', ...STAGE, duration: 5, scene: 'night',
  desc: 'Lights a rocket and backs off, but it tips over and shoots sideways, zig-zagging across the stage, sends them ducking, then pops in rings of colour.',
  tags: ['firework', 'rocket', 'misfire', 'comedy', 'burst', 'explosion'],
  cast: { default: 'fox-courier', rigs: HUMANOID },
  shake: t => (t > 2.85 && t < 2.98 ? 1.5 : 0),
  draw(p, t, x) {
    const k = x.k, SX = -14, IGN = 1.35, FLY = 1.5, POP = 2.85, f = Math.floor(t * 30)
    const PTS = [[SX, -14], [SX + 6, -22], [34, -30], [76, -18], [108, -46], [80, -78], [28, -58], [-26, -84], [-64, -90], [-44, -110], [6, -100]]
    // operator: kneel and light, back off, cover ears, duck as it buzzes past, cheer the pop, plant a fresh one
    const KX = SX - 27, BX = -64
    let ax, ps, face = 1
    const KNEEL = { ...REST, crouch: 10, lean: 12, nh: [20, -16], fh: [-4, -34], look: [0.6, 0.5], mouth: 'flat' }
    if (t < 0.6 || t > 4.35) { ax = KX; ps = KNEEL }
    else if (t < 1.05) { const u = seg(t, 0.6, 1.0); ax = lerp(KX, BX, ease.inOutSine(u)); face = t < 1.0 ? -1 : 1; ps = { ...REST, ...(u < 1 ? stride((u * 2) % 1, false) : {}) } }
    else if (t < 3.95) {
      ax = BX
      const cover = sm(1.05, 1.25, t) * (1 - sm(1.5, 1.6, t)), duck = sm(2.25, 2.4, t) * (1 - sm(2.7, 2.85, t)), cheer = sm(2.95, 3.1, t) * (1 - sm(3.7, 3.9, t))
      ps = { ...REST, crouch: 6 * cover + 16 * duck, lean: -6 * cover + 18 * duck, nh: [lerp(lerp(8, 4, cover), 6, duck), lerp(lerp(-38, -52, cover), -46, duck)], fh: [lerp(lerp(-6, -1, cover), -2, duck), lerp(lerp(-40, -54, cover), -48, duck)], eyes: duck > 0.5 ? 'closed' : t > FLY && t < 2.25 ? 'open' : cheer > 0.5 ? 'happy' : 'open', mouth: duck > 0.5 ? 'grit' : t > FLY ? 'o' : 'smile', look: [0.8, -0.6] }
      if (cheer > 0) { ps.nh = [lerp(ps.nh[0], 8, cheer), lerp(ps.nh[1], -86, cheer)]; ps.fh = [lerp(ps.fh[0], -6, cheer), lerp(ps.fh[1], -84, cheer)]; ps.mouth = 'open'; ps.lift = Math.abs(Math.sin((t - 2.95) * 9)) * 5 * cheer }
    } else { const u = seg(t, 3.95, 4.35); ax = lerp(BX, KX, ease.inOutSine(u)); ps = { ...REST, ...stride((u * 2) % 1, false), mouth: 'smile' } }
    Object.assign(ps, { x: ax, face, t: lt(x) })
    // launch stake
    prop(p, g => { g.poly([[SX - 7, 0], [SX + 7, 0], [SX + 3, -4], [SX - 3, -4]], qx => s3(WOOD, 3.6 - (qx - SX) / 6)); limb(g, [SX - 4, -3], [SX - 4, -26], 1, 1, WOOD) })
    const placed = t < IGN + 0.15 || t > 4.6
    const fu = clamp((t - 0.45) / (IGN - 0.45))
    if (placed) { const sq = t > 4.6 ? ease.outBack(seg(t, 4.6, 4.75)) : 1, lift = t > IGN && t < 4 ? 6 * seg(t, IGN, IGN + 0.15) : 0, tilt = t > IGN && t < 4 ? -Math.PI / 2 + 0.9 * seg(t, IGN, IGN + 0.15) : -Math.PI / 2; prop(p, g => rocket(g, SX, -16 * sq - lift, tilt))
      if (t > 0.45 && t < IGN) { const sx = SX + 3, sy = -4 - 6 * (1 - fu); p.line(SX + 2, -5, sx, sy, C('#c8b088')); sparkle(p, sx, sy, 2 + (f % 2), W, C('#ffb02c'), 0.8); p.glow(sx, sy, 10, C('#ffb02c'), 0.6) }
      if (t > IGN && t < IGN + 0.15) { tongue(p, SX, -6 - lift, 6, 2.5, 0, t, x.D, 3, FIRE_RAMP); p.glow(SX, -6, 20, C('#ffb02c'), 0.6) } }
    if (t > 0.2 && t < 0.6) { const h = at(x, ps, 'nh'), u = seg(t, 0.2, 0.3); p.line(h[0], h[1], h[0] + 5, h[1] - 3, C('#e8d8b0')); tongue(p, h[0] + 5, h[1] - 3, 3 + 3 * u, 2, 0, t, x.D, 4, FIRE_RAMP); p.glow(h[0] + 5, h[1] - 6, 16, C('#ffb02c'), 0.5) }
    // smoke the rocket left behind, lingering then shrinking away
    for (let j = 0; j < 28; j++) { const sj = FLY + j * 0.05, age = t - sj; if (age < 0 || age > 0.9 || sj > POP) continue; const [qx, qy] = spline(PTS, (sj - FLY) / (POP - FLY)), u = age / 0.9; puff(p, qx + Math.sin(j) * 2, qy - u * 10, (2.5 + u * 5) * (1 - u * u), 0.4 * (1 - u)) }
    x.shadow(ax, 0, 13 * k, ps.lift ?? 0)
    x.cast(ps)
    // the misfire: hop, tip, then off it goes on a zig-zag, sparks streaming from the tail
    if (t >= IGN + 0.15 && t < POP) {
      const u = clamp((t - FLY) / (POP - FLY)), [rx, ry] = t < FLY ? PTS[0] : spline(PTS, u), [qx, qy] = spline(PTS, Math.min(1, u + 0.01)), an = t < FLY ? -0.7 : Math.atan2(qy - ry, qx - rx), c = Math.cos(an), s = Math.sin(an)
      for (let j = 1; j < 10; j++) { const [tx, ty] = spline(PTS, Math.max(0, u - j * 0.008)); const R = rng(f * 10 + j); p.px(tx + R.range(-2, 2), ty + R.range(-2, 2), j < 3 ? W : j < 6 ? C('#ffe066') : C('#ff8a2a')) }
      for (let j = 0; j < 3; j++) { const R = rng(f * 3 + j); x.sw.add(P.SPARK, rx - c * 8, ry - s * 8, -c * 80 + R.range(-40, 40), -s * 80 + R.range(-40, 40), 0.02, 0.25, 0, 1) }
      firePuff(p, rx - c * 9, ry - s * 9, 0.7, 4, (f % 5) * 0.3, FIRE_RAMP); p.glow(rx - c * 8, ry - s * 8, 18, C('#ffb02c'), 0.6)
      prop(p, g => rocket(g, rx, ry, an))
    }
    // the pop: white flash and flare rays, then shells of colour that drag, sag and fizzle
    const b = t - POP, B = PTS[PTS.length - 1]
    if (b >= 0 && b < 0.25) { const u = b / 0.25, L = 24 * Math.pow(1 - u, 1.3); for (let i = 0; i < 8; i++) { const an = u * 0.5 + (i * TAU) / 8, len = i % 2 ? L * 0.45 : L; p.line(B[0], B[1], B[0] + Math.cos(an) * len, B[1] + Math.sin(an) * len, i % 2 ? C('#ffe066') : W) } if (b < 0.07) p.circle(B[0], B[1], 4, W); else p.ring(B[0], B[1], 3 + 18 * ease.outCubic(u), 1, C('#fff0a0'), 1 - u); p.glow(B[0], B[1], 90, C('#ffd0e0'), 0.6 * (1 - u)) }
    SHELLS.forEach((sh, si) => { const cols = sh.cols.map(C); for (let i = 0; i < sh.n; i++) { const an = (i / sh.n) * TAU + si * 0.3, life = 1.25 + hash(i, si) * 0.35; if (b < 0 || b > life) continue
      const posAt = q => { const e = (1 - Math.exp(-2.4 * q)) / 2.4; return [B[0] + Math.cos(an) * sh.v * e, B[1] + Math.sin(an) * sh.v * e + 34 * q * q] }
      const v = b / life; if (v > 0.8 && (f + i) % 2) continue
      for (let j = 5; j > 0; j--) { const q0 = Math.max(0, b - j * 0.05), q1 = Math.max(0, b - (j - 1) * 0.05), [x0, y0] = posAt(q0), [x1, y1] = posAt(q1); p.line(x0, y0, x1, y1, cols[Math.min(3, j - 1 + Math.floor(v * 2))]) }
      const [hx, hy] = posAt(b); p.rect(hx - 1, hy - 1, 2, 2, v < 0.5 ? cols[0] : cols[1]); if (v > 0.55 && hash(i, f) > 0.6) sparkle(p, hx, hy, 2, W, cols[2], 0.7) } })
    if (b > 0 && b < 1.4) p.glow(B[0], B[1] + 10, 70, C('#ff8ab0'), 0.25 * (1 - b / 1.4))
    if (b > 0.05 && b < 0.9) p.text('POP!', B[0] + 34, B[1] - 4, C('#ffd23a'), { align: 'center', outline: C('#5a1a08') })
    if (t > FLY && t < 1.9) p.text('!', ax + 4, -84 * k, C('#ffe066'), { outline: INK })
  },
}

// Landmine: a half-buried dome with a button.
function mine(g, mx, dy, pressed, blink) {
  g.ellipse(mx, 1 + dy, 15, 3, (nx, ny) => s3(ramp(['#2b2218', '#4f3f2c', '#6e5a40', '#927a58']), 2.8 - nx - ny))
  g.shade(mx - 10, -6 + dy, mx + 10, dy, (qx, qy) => { const nx = (qx - mx) / 10, ny = (qy - dy) / 6; if (nx * nx + ny * ny > 1) return 0; return Math.abs(nx) > 0.82 ? s3(IRON, 2) : s3(ramp(['#1e2214', '#343a20', '#4e5630', '#6e7844', '#9aa462']), 3.6 - nx * 1.4 + ny * 1.2) })
  slab(g, mx, -7 + dy + (pressed ? 1 : 0), 2.6, 1.6, blink ? ramp(['#7a1014', '#ff4a3a', '#ffb0a0']) : RED, 3)
}
export const landmine = {
  id: 'explosions/landmine', name: 'Landmine', ...STAGE, duration: 5.2, scene: 'meadow',
  desc: 'Strolls in and steps on a click. Freezes, sweats, eases the foot off and tiptoes away; it blows up harmlessly behind, they jump and run.',
  tags: ['landmine', 'mine', 'click', 'comedy', 'explosion', 'close-call'],
  cast: { default: 'brawler', rigs: HUMANOID },
  shake: t => (t > 3.85 && t < 4.15 ? 3 : 0),
  draw(p, t, x) {
    const k = x.k, MX = 4, CL = 1.15, BOOM = 3.85, a = t - BOOM, f = Math.floor(t * 30)
    const stand = MX - 6 * k
    let ax, ps
    const FREEZE = { ...REST, nf: [6, 0], ff: [-8, 0], nh: [14, -46], fh: [-10, -48], lean: -4, eyes: 'open', mouth: 'o', look: [0.2, 1] }
    if (t < CL) { const u = t / CL; ax = lerp(-165, stand, u); ps = { ...REST, ...stride((u * 4) % 1, false), mouth: 'smile', eyes: 'happy' }; if (u > 0.85) Object.assign(ps, track(t, [[CL * 0.85, ps], [CL, { ...REST, nf: [6, -2], ff: [-8, 0] }]])) }
    else if (t < 2.5) { ax = stand; ps = track(t, [[CL, { ...REST, nf: [6, 0], ff: [-8, 0] }], [CL + 0.08, FREEZE], [2.5, { ...FREEZE, crouch: 1 }]]); ps.tilt = Math.sin(t * 40) * 0.6 }
    else if (t < 3.3) { const u = seg(t, 2.5, 3.3); ax = stand + 28 * k * ease.inOutSine(u); ps = { ...REST, ...stride(u % 1, false), crouch: 2, lean: 6, nh: [16, -50], fh: [-12, -52], eyes: 'open', mouth: 'grit', look: [0.2, 1] }; ps.nf = [ps.nf[0], ps.nf[1] * 1.6]; ps.ff = [ps.ff[0], ps.ff[1] * 1.6] }
    else if (t < BOOM) { const u = seg(t, 3.3, BOOM); ax = lerp(stand + 28 * k, stand + 70, u); ps = { ...REST, ...stride((u * 2) % 1, false), eyes: 'happy', mouth: 'smile', nh: [10, -44], fh: [-4, -60] } }
    else if (t < 4.3) { ax = stand + 70; const u = seg(t, BOOM, 4.3); ps = { ...REST, lift: Math.sin(u * Math.PI) * 16, nh: [12, -70], fh: [-10, -68], nf: [8, -6], ff: [-8, -10], lean: -10, eyes: 'hurt', mouth: 'open', look: [-1, 0] } }
    else { const u = seg(t, 4.3, 5.05); ax = lerp(stand + 70, 165, ease.inQuad(u)); ps = { ...REST, ...stride((u * 3.5) % 1), mouth: 'open', eyes: 'hurt' } }
    Object.assign(ps, { x: ax, face: 1, t: lt(x) })
    // crater left by the blast, fading; the mine sits there, gone after the blast, back when the loop closes
    if (a > 0 && a < 1.2) { const u = 1 - sm(0.8, 1.2, a); p.ellipse(MX, 1, 18 * u, 3 * u + 0.5, C('#2a1a10')); p.ellipse(MX, 0, 12 * u, 1.5 * u + 0.3, C('#1a100a')) }
    const rise = t > 4.8 ? 6 * (1 - ease.outCubic(seg(t, 4.8, 5.15))) : 0
    if (t < BOOM || t > 4.8) prop(p, g => mine(g, MX, rise, t > CL && t < BOOM, t > CL && t < BOOM && f % 8 < 4))
    if (t > CL && t < BOOM && f % 8 < 4) p.glow(MX, -8, 8, C('#ff4a3a'), 0.6)
    x.shadow(ax, 0, 13 * k, ps.lift ?? 0)
    x.cast(ps)
    if (t > CL && t < CL + 0.5) { const u = seg(t, CL, CL + 0.5); p.text('click', MX - 2, -16 - u * 6, C('#ffe066'), { align: 'center', outline: INK }); if (u < 0.2) p.ring(MX, -6, 3 + u * 30, 1, W) }
    const hd = at(x, ps, 'head')
    if (t > CL + 0.1 && t < 1.6) p.text('!', hd[0] + 2, hd[1] - 24 * k, C('#ff4a3a'), { outline: INK, scale: 2 })
    for (const s0 of [1.45, 1.95, 2.6]) { const u = seg(t, s0, s0 + 0.6); if (u > 0 && u < 1) { const sx = hd[0] + 7 * k + u * 2, sy = hd[1] - 9 * k + u * 12; p.circle(sx, sy, 2.4, INK); p.circle(sx, sy, 1.8, C('#4a9aff')); p.line(sx, sy - 4, sx, sy - 2, C('#8ad0ff')); p.px(sx, sy - 5, INK); p.px(sx - 1, sy - 1, W) } }
    if (t > 3.3 && t < 3.75) p.text('phew', hd[0] + 10, hd[1] - 20 * k, C('#ffffff'), { outline: INK })
    boom(p, x.sw, MX, 0, a, 1.5, 9, 0.6)
    for (let j = 0; j < 16; j++) chunk(p, MX + (j - 8), -6, a, rng(700 + j), j % 3 ? [C('#7e5a32'), C('#46301a')] : [C('#6ac04a'), C('#2a6a22')], 1.2)
    dust(p, MX, 0, a, { n: 12, size: 1.8, seed: 4 })
    if (a > 0.05 && a < 0.8) { const u = seg(a, 0.05, 0.2); p.text('BOOM!', MX, -104 + 4 * (1 - u), C('#ffd23a'), { align: 'center', scale: 2, outline: C('#5a1a08') }) }
  },
}

// Barrel rolling end-on: iron rim, plank lid turning with the roll, a bung.
function rollBarrel(g, cx, cy, R, ang) {
  const c = Math.cos(ang), s = Math.sin(ang)
  capsule(g, cx, cy, cx + 5, cy - 4, R, R, (u, q, d, l, qx, qy) => { const an = Math.atan2(qy - cy, qx - cx) - ang; return d > 0.9 && u > 0.5 ? s3(IRON, 3.4 - q) : s3(WOOD, 3 - q * 1.4 - d * d * 0.8 - (Math.abs(((an / TAU) * 12 + 100) % 1 - 0.5) > 0.4 ? 0.9 : 0)) })
  g.ellipse(cx, cy, R, R, (nx, ny) => { const r = nx * nx + ny * ny, l = 3.8 - nx * 1.2 - ny * 1.4; if (r > 0.7) return s3(IRON, l + 0.4); const u = nx * c + ny * s; return s3(WOOD, l - (Math.abs(((u + 1) * 2.5) % 1 - 0.5) > 0.42 ? 1.3 : 0)) })
  g.set(cx + (c * 0.1 - s * 0.45) * R, cy + (s * 0.1 + c * 0.45) * R, IRON[1]); g.set(cx + (c * 0.1 - s * 0.45) * R + 1, cy + (s * 0.1 + c * 0.45) * R, IRON[4])
}
export const barrelRollBlast = {
  id: 'explosions/barrel-roll-blast', name: 'Barrel roll blast', ...STAGE, duration: 4.6, scene: 'dungeon',
  desc: 'Shoves a burning barrel off a stone ledge: it rolls down the ramp, picks up speed across the floor and blows up against the far wall. Then lights the next one.',
  tags: ['barrel', 'roll', 'fire', 'ramp', 'explosion', 'wall'],
  cast: { default: 'pirate', rigs: HUMANOID },
  shake: t => (t > 2.0 && t < 2.3 ? 3 : 0),
  draw(p, t, x) {
    const k = x.k, R = 11, TOP = -30, ax = -106, WX = 102, BLAST = 2.0, a = t - BLAST, f = Math.floor(t * 30)
    const PATH = [[-82, TOP - R], [-58, TOP - R], [-16, -R - 1], [WX - R - 5, -R]], segL = PATH.slice(1).map((q, i) => Math.hypot(q[0] - PATH[i][0], q[1] - PATH[i][1])), LT = segL.reduce((s, v) => s + v, 0)
    const along = d => { for (let i = 0; i < segL.length; i++) { if (d <= segL[i] || i === segL.length - 1) { const u = clamp(d / segL[i]); return [lerp(PATH[i][0], PATH[i + 1][0], u), lerp(PATH[i][1], PATH[i + 1][1], u)] } d -= segL[i] } }
    const ru = seg(t, 0.85, BLAST), dist = LT * Math.pow(ru, 1.7), rolling = t > 0.85 && t < BLAST
    // ledge and ramp, the end wall
    prop(p, g => g.poly([[-132, TOP], [-58, TOP], [-18, 0], [-132, 0]], (qx, qy) => { const row = Math.floor((qy - TOP) / 9), mort = (qy - TOP) % 9 < 1 || (qx + 132 + (row % 2) * 8) % 16 < 1; if (qy - TOP < 2) return STONE[4]; return mort ? STONE[0] : s3(STONE, 3.2 - (qx + 132) / 120 - ((qy - TOP) % 9) / 9) }))
    bricks(p, WX, -104, 134, 1, STONE)
    if (a > 0 && a < 2.4) { const u = 1 - sm(1.6, 2.4, a); if (u > 0.05) { p.ellipse(WX + 1, -16, 4 * u, 14 * u, C('#14101a')); p.ellipse(WX + 1, -10, 2 * u, 8 * u, C('#0a080e')) } }
    // the torch: carried in the far hand
    const LIGHT = 3.95, PUSH = { ...REST, crouch: 6, lean: 22, nf: [12, 0], ff: [-10, 0], eyes: 'angry', mouth: 'grit' }
    const ps = { ...track(t, [[0, REST], [0.45, REST], [0.62, { ...REST, crouch: 8, lean: -6 }], [0.85, PUSH], [1.15, PUSH], [1.4, { ...REST, lean: 6, mouth: 'open' }], [BLAST, { ...REST, lean: 8, mouth: 'open' }], [2.1, { ...REST, lean: -14, eyes: 'closed', mouth: 'grit', crouch: 4 }], [2.4, { ...REST, lean: -8, eyes: 'closed', mouth: 'grit' }], [2.6, { ...REST, eyes: 'happy', mouth: 'open' }], [3.2, { ...REST, eyes: 'happy', mouth: 'smile' }], [3.75, REST], [LIGHT, { ...REST, lean: 12, crouch: 6 }], [4.25, { ...REST, lean: 12, crouch: 6 }], [4.6, REST]]), x: ax, face: 1, lift: -TOP, t: lt(x) }
    if (t > 0.6 && t < 1.2) ps.nh = toPose(x, ps, [PATH[0][0] - R + 1 + (dist), TOP - R - 1])
    if (t > 2.55 && t < 3.25) ps.nh = [8, -72 - Math.abs(Math.sin((t - 2.55) * 10)) * 6]
    ps.fh = t > 3.8 && t < 4.35 ? toPose(x, ps, [PATH[0][0] - 6, TOP - R * 2 - 4]) : [-4, -46]
    // barrel: rolling, or the new one dropped onto the ledge and lit
    const nb = dropIn(t, 3.3, 0.35), fireK = t < BLAST ? 1 : t > LIGHT + 0.1 ? sm(LIGHT + 0.1, 4.4, t) : 0
    let bc = null, sp = 0
    if (t < BLAST) { bc = along(dist); sp = rolling ? 1.7 * LT * Math.pow(ru, 0.7) / (BLAST - 0.85) : 0 } else if (nb !== null) bc = [PATH[0][0], PATH[0][1] + nb]
    if (bc) {
      x.shadow(bc[0], bc[1] > -R - 2 ? 0 : TOP, 10, bc[1] > -R - 2 ? -bc[1] - R : -(bc[1] + R - TOP))
      prop(p, g => rollBarrel(g, bc[0], bc[1], R, dist / R))
      if (fireK > 0) { const sk = -clamp(sp / 60, 0, 6); for (let i = 0; i < 3; i++) tongue(p, bc[0] - 2 + i * 4 + sk * 0.5, bc[1] - R + 2, (14 + (i % 2) * 5) * fireK, 4.5, sk, t, x.D, i + 3, FIRE_RAMP); p.glow(bc[0], bc[1] - R, 44, C('#ff8a2a'), 0.45 * fireK); if (rolling) for (let j = 0; j < 2; j++) { const R2 = rng(f * 2 + j); x.sw.add(P.EMBER, bc[0], bc[1] - R, -sp * 0.3 + R2.range(-20, 20), R2.range(-60, -20), R2.range(0, 0.2), 0.5, 0, 1) } }
      if (rolling && bc[1] > -R - 2) dust(p, bc[0] - 4, 0, (t * 7) % 0.3, { n: 2, dir: -1, size: 0.6, seed: f })
    }
    x.shadow(ax, TOP, 13 * k)
    const th = at(x, ps, 'fh'); prop(p, g => { limb(g, [th[0] - 2, th[1] + 7], [th[0] + 2, th[1] - 8], 1.3, 1.7, WOOD); slab(g, th[0] + 2, th[1] - 8, 2.5, 2, IRON, 3) }); tongue(p, th[0] + 2, th[1] - 9, 11 + Math.sin(t * 13) * 2, 4, -1, t, x.D, 8, FIRE_RAMP); p.glow(th[0] + 2, th[1] - 14, 34, C('#ff8a2a'), 0.45)
    bare(p, x, ps)
    boom(p, x.sw, WX - 10, 0, a, 1.9, 3, 0.75)
    for (let j = 0; j < 16; j++) chunk(p, WX - 10, -10, a, rng(800 + j), j % 4 ? [C('#b07434'), C('#42240f')] : [C('#767688'), C('#22202c')], 1.6)
    if (a > 0.05 && a < 0.9) { const u = seg(a, 0.05, 0.2); p.text('KA-BOOM!', 40, -110 + 4 * (1 - u), C('#ffd23a'), { align: 'center', scale: 2, outline: C('#5a1a08') }) }
  },
}

// ---------- ranged
// Crossbow at grip G along angle a: stock, prod, string (drawn or loose), bolt, scope. Returns useful points.
function crossbow(g, G, a, drawn, loaded) {
  const c = Math.cos(a), s = Math.sin(a), nx = s, ny = -c, F = [G[0] + c * 15, G[1] + s * 15], nut = [G[0] - c * 1, G[1] - s * 1]
  limb(g, [G[0] - c * 16, G[1] - s * 16 + 1], F, 2.4, 1.7, WOOD)
  const tip = sd => [F[0] - c * 6 + nx * 13 * sd, F[1] - s * 6 + ny * 13 * sd]
  for (const sd of [-1, 1]) { const T = tip(sd); limb(g, F, T, 1.6, 1, STEEL, 5) }
  const sAt = drawn ? nut : [F[0] - c * 1, F[1] - s * 1]
  for (const sd of [-1, 1]) g.line(tip(sd)[0], tip(sd)[1], sAt[0], sAt[1], C('#e8dcc0'))
  if (loaded) { g.line(nut[0] + nx * 2.5, nut[1] + ny * 2.5, F[0] + c * 5 + nx * 2.5, F[1] + s * 5 + ny * 2.5, WOOD[5]); g.set(F[0] + c * 6 + nx * 2.5, F[1] + s * 6 + ny * 2.5, STEEL[6]) }
  const S0 = [G[0] - c * 4 + nx * 5.5, G[1] - s * 4 + ny * 5.5], S1 = [G[0] + c * 5 + nx * 5.5, G[1] + s * 5 + ny * 5.5]
  limb(g, S0, S1, 1.6, 1.8, IRON, 4.6)
  return { F, lens: S1, front: [F[0] + c * 6, F[1] + s * 6] }
}
const appleAt = (g, cx, cy, r = 5) => { ball(g, cx, cy, r, r, RED); g.line(cx, cy - r, cx + 1, cy - r - 3, WOOD[2]); g.set(cx + 2, cy - r - 2, LEAF[3]); g.set(cx + 3, cy - r - 2, LEAF[2]) }
export const crossbowSnipe = {
  id: 'ranged/crossbow-snipe', name: 'Crossbow snipe', ...STAGE, duration: 4.2, scene: 'meadow',
  desc: 'Shoulders a crossbow and aims down the scope until it glints, fires, and the bolt knocks the apple clean off the post into a basket.',
  tags: ['crossbow', 'snipe', 'scope', 'apple', 'aim', 'bolt'],
  cast: { default: 'elf-archer', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, ax = -92, PX = 96, AY = -52, FIRE = 1.75, f = Math.floor(t * 30)
    const AIM = { ...REST, nh: [11, -55], lean: 6, tilt: 8, mouth: 'flat', look: [1, 0], aa: 0 }, LOW = { ...REST, nh: [12, -34], aa: 0.55 }
    const pr = track(t, [[0, LOW], [0.4, LOW], [0.85, AIM], [1.6, { ...AIM, eyes: 'angry' }], [FIRE, AIM], [FIRE + 0.06, { ...AIM, lean: -2, nh: [7, -57], aa: -0.12 }], [2.15, AIM], [2.6, LOW], [3.4, { ...LOW, aa: 0.7, lean: 4 }], [3.8, LOW], [4.2, LOW]])
    const { aa, ...pose } = pr; Object.assign(pose, { x: ax, face: 1, t: lt(x) })
    const G = at(x, pose, 'nh'), aim0 = Math.atan2(AY - G[1], PX - G[0])
    const ang = (pr.aa < 0.3 ? aim0 * (1 - pr.aa / 0.3) + pr.aa : pr.aa) + (t > 0.9 && t < FIRE ? Math.sin(t * 7) * 0.02 * (1 - seg(t, 0.9, 1.6)) : 0)
    const drawn = t < FIRE || t > 3.3, loaded = t < FIRE || t > 3.5, cc = Math.cos(ang), ss = Math.sin(ang)
    pose.fh = toPose(x, pose, t > 2.9 && t < 3.35 ? [lerp(G[0] + cc * 11, G[0] - cc, sm(3.0, 3.3, t)), lerp(G[1] + ss * 11, G[1] - ss, sm(3.0, 3.3, t)) - 2] : [G[0] + cc * 8 - ss * -2, G[1] + ss * 8 + 2])
    // post and the basket behind it
    prop(p, g => { slab(g, PX, -22, 3, 22, WOOD, 4); slab(g, PX, -45, 2.5, 3, WOOD, 4); slab(g, PX, -1, 7, 2, STONE, 4) })
    const BX = 117
    prop(p, g => g.shade(BX - 10, -15, BX + 10, -1, (qx, qy) => { const u = (qx - BX) / 10, v = (qy + 15) / 14; if (Math.abs(u) > 1 - v * 0.15) return 0; return s3(STRAW, 3.4 - u * 1.2 - ((Math.floor(qx) + Math.floor(qy)) % 3 === 0 ? 1 : 0)) }))
    for (let i = 0; i < 3; i++) prop(p, g => appleAt(g, BX - 5 + i * 5, -16 - (i % 2) * 2, 4))
    prop(p, g => g.shade(BX - 10, -15, BX + 10, -10, (qx, qy) => { const u = (qx - BX) / 10; if (Math.abs(u) > 1) return 0; return s3(STRAW, 3.6 - u * 1.2 - (Math.floor(qx) % 2 ? 0.8 : 0)) }))
    // the apple: on the post, then shot off with the bolt in it, then a fresh one drops on
    const HIT = FIRE + Math.hypot(PX - G[0], AY - G[1]) / 900, ha = t - HIT, nap = dropIn(t, 3.6)
    if (t < HIT) prop(p, g => appleAt(g, PX, AY))
    else if (ha < 0.55) { const ap = [PX + 38 * ha, AY - 48 * ha + 250 * ha * ha], spin = ha * 14; if (ap[1] < -13) { prop(p, g => { appleAt(g, ap[0], ap[1]); g.line(ap[0] - Math.cos(spin) * 9, ap[1] - Math.sin(spin) * 9, ap[0] + Math.cos(spin) * 7, ap[1] + Math.sin(spin) * 7, WOOD[5]) }) } }
    if (nap !== null) prop(p, g => appleAt(g, PX, AY + nap))
    x.shadow(ax, 0, 13 * k)
    bare(p, x, pose)
    let pts; prop(p, g => { pts = crossbow(g, G, ang, drawn, loaded) })
    // glint on the scope lens
    if (t > 1.28 && t < 1.5) { const u = seg(t, 1.28, 1.5), L = 7 * Math.sin(u * Math.PI); const [lx, ly] = pts.lens; p.line(lx - L, ly, lx + L, ly, W); p.line(lx, ly - L * 0.7, lx, ly + L * 0.7, W); p.px(lx, ly, W); p.glow(lx, ly, 18 * Math.sin(u * Math.PI), C('#fff6c0'), 0.8) }
    // the bolt in flight
    if (t > FIRE && t < HIT) { const u = (t - FIRE) / (HIT - FIRE), bx = lerp(pts.front[0], PX, u), by = lerp(pts.front[1], AY, u); smear(p, [[bx - 40, by], [bx - 10, by]], W, 0.6); p.line(bx - 10, by, bx, by, WOOD[5]); p.px(bx + 1, by, STEEL[6]); p.line(bx - 10, by - 1, bx - 7, by - 1, RED[3]); p.line(bx - 10, by + 1, bx - 7, by + 1, RED[3]) }
    if (t > FIRE && t < FIRE + 0.1) { p.glow(pts.F[0], pts.F[1], 10, W, 0.5); for (let i = 0; i < 3; i++) p.line(pts.F[0] - 2, pts.F[1] - 4 + i * 4, pts.F[0] - 6, pts.F[1] - 5 + i * 5, W, 0.7) }
    impact(p, x.sw, PX, AY, ha, { size: 0.6, n: 8, ramp: ['#ffffff', '#fff0d0', '#ffb0a0', '#e84a36', '#7a1014'].map(C) })
    for (let i = 0; i < 8; i++) { const R = rng(900 + i), vx = R.range(20, 110), vy = R.range(-120, -30); if (ha > 0 && ha < 0.6) { const qx = PX + vx * ha, qy = Math.min(-1, AY + vy * ha + 300 * ha * ha); p.px(qx, qy, i % 2 ? C('#fff0d0') : C('#e84a36')) } }
    if (ha > 0 && ha < 0.6) { const w = Math.sin(ha * 40) * 1.5 * (1 - ha / 0.6); p.px(PX + w, -44, WOOD[1]) }
    pop(p, 'BULLSEYE!', 64, -84, ha, C('#ffe066'))
  },
}

// Slingshot: a fence with tin cans on the rail.
function can(g, cx, cy, ang = 0) {
  const c = Math.cos(ang), s = Math.sin(ang), hw = 3.5, hh = 5
  g.poly([[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([u, v]) => [cx + u * c - v * s, cy + u * s + v * c]), (qx, qy) => {
    const dx = qx - cx, dy = qy - cy, u = (dx * c + dy * s) / hw, v = (-dx * s + dy * c) / hh, l = 4.2 - u * 1.8 - u * u
    if (Math.abs(v) > 0.74) return s3(TIN, l + 0.5); if (Math.abs(v) < 0.42) return s3(RED, l - 0.4); return s3(TIN, l)
  })
}
function fence(g, x0, x1) {
  for (const px of [x0 + 6, (x0 + x1) / 2 + 6, x1 - 2]) slab(g, px, -20, 3, 21, WOOD, 4)
  for (const ry of [-34, -20]) g.shade(x0, ry - 2, x1 + 8, ry + 2, (qx, qy) => s3(WOOD, 4 - (qy - ry + 2) * 0.7 - (Math.floor(qx) % 9 === 0 ? 1 : 0)))
}
export const slingshot = {
  id: 'ranged/slingshot', name: 'Slingshot', ...STAGE, duration: 3.9, scene: 'wall',
  desc: 'Loads a pebble, stretches the slingshot back to the cheek, lets fly and knocks a tin can off the fence; it clatters along the ground and rolls away.',
  tags: ['slingshot', 'pebble', 'can', 'aim', 'clatter', 'fence'],
  cast: { default: 'fox-courier', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, ax = -96, REL = 1.3, CX = 62, CY = -41, f = Math.floor(t * 30)
    const READY = { ...REST, nh: [24, -46], fh: [16, -44], lean: 2, mouth: 'flat', look: [1, 0] }
    const pose = { ...track(t, [[0, REST], [0.3, REST], [0.6, READY], [1.2, { ...READY, fh: [-1, -50], lean: -4, tilt: 4, mouth: 'grit' }], [REL, { ...READY, fh: [-1, -50], lean: -4, tilt: 4, mouth: 'grit' }], [REL + 0.06, { ...READY, fh: [6, -44], lean: 4, mouth: 'open' }], [1.75, { ...READY, mouth: 'open' }], [1.9, { ...REST, nh: [12, -80], fh: [-6, -40], eyes: 'happy', mouth: 'open' }], [2.6, { ...REST, nh: [12, -80], fh: [-6, -40], eyes: 'happy', mouth: 'open' }], [3.0, REST], [3.9, REST]]), x: ax, face: 1, t: lt(x) }
    if (t > 1.9 && t < 2.6) pose.lift = Math.abs(Math.sin((t - 1.9) * 9)) * 4
    if (t > 0.9 && t < REL) pose.nh = [24 + Math.sin(t * 60) * 0.4, -46]
    // fence, two cans that stay, and the one in the middle
    prop(p, g => { fence(g, 30, 92); can(g, 44, CY); can(g, 82, CY) })
    const hp = REL + 0.34, ca = t - hp, nc = dropIn(t, 3.4)
    let cp = null, cang = 0, bounces = []
    if (ca < 0) cp = [CX, CY]
    else { // fly off, bounce twice with less each time, then roll away out of frame
      const g = 600, segs = [[CX, CY, 46, -150]]; let T0 = 0, st = null
      for (let i = 0; i < 3; i++) { const [sx, sy, vx, vy] = segs[i], tl = (-vy + Math.sqrt(vy * vy + 2 * g * (-5 - sy))) / g; if (ca < T0 + tl) { const q = ca - T0; st = [sx + vx * q, sy + vy * q + 0.5 * g * q * q]; cang = ca * 16; break } bounces.push([T0 + tl, sx + vx * tl]); segs.push([sx + vx * tl, -5, vx * 0.6, -(vy + g * tl) * 0.38]); T0 += tl }
      if (!st) { const [sx, , vx] = segs[3], q = ca - T0; st = [sx + vx * q + 30 * q * q, -4]; cang = Math.PI / 2 + (st[0] - sx) / 4 }
      cp = st[0] < 138 ? st : null
    }
    if (cp) { x.shadow(cp[0], 0, 5, -cp[1] - 5); prop(p, g => can(g, cp[0], cp[1], cang)) }
    if (nc !== null) prop(p, g => can(g, CX, CY + nc))
    bounces.forEach(([b, bx], i) => { const age = ca - b; if (age > 0 && age < 0.5) { pop(p, i ? 'clink' : 'CLANK!', Math.min(100, bx - 6), -18 - i * 4, age, C(i ? '#d8dee6' : '#ffe066')); dust(p, bx, 0, age, { n: 4, size: 0.6, seed: 9 + i }) } })
    x.shadow(ax, 0, 13 * k, pose.lift ?? 0)
    bare(p, x, pose)
    // the slingshot: fork in the near hand, bands to the pouch at the far hand (or snapping home)
    const H = at(x, pose, 'nh'), T1 = [H[0] - 2, H[1] - 12], T2 = [H[0] + 4, H[1] - 12]
    const pouch = t > 0.45 && t < REL ? at(x, pose, 'fh') : t >= REL && t < REL + 0.25 ? [H[0] + 1 + Math.sin((t - REL) * 50) * 7 * (1 - seg(t, REL, REL + 0.25)), H[1] - 11] : [H[0] + 1, H[1] - 8]
    prop(p, g => { limb(g, [H[0], H[1] + 9], [H[0], H[1] - 3], 1.7, 1.7, WOOD); limb(g, [H[0], H[1] - 3], T1, 1.4, 1.1, WOOD); limb(g, [H[0], H[1] - 3], T2, 1.4, 1.1, WOOD) })
    for (const T of [T1, T2]) { p.line(T[0], T[1], pouch[0], pouch[1], C('#5a2a14')); p.line(T[0], T[1] + 1, pouch[0], pouch[1] + 1, C('#a0522a')) }
    p.rect(pouch[0] - 1, pouch[1] - 1, 3, 3, C('#3a1a0a')); p.px(pouch[0] - 1, pouch[1] - 1, C('#8a4a2a'))
    if (t > 0.45 && t < REL) { p.circle(pouch[0], pouch[1], 1.6, C('#868298')); p.px(pouch[0] - 1, pouch[1] - 1, C('#e8e4f0')) }
    if (t > 0.9 && t < REL) for (let i = 0; i < 2; i++) p.px(pouch[0] - 3 - i * 2, pouch[1] - 4 + i * 8, W)
    if (t >= REL && t < hp) { const u = (t - REL) / (hp - REL), s0 = [H[0] + 2, H[1] - 8], qx = lerp(s0[0], CX, u), qy = lerp(s0[1], CY, u) - 18 * 4 * u * (1 - u); smear(p, [[qx - 16, qy + 4 * (0.5 - u)], [qx - 3, qy]], W, 0.5); p.circle(qx, qy, 1.6, C('#868298')); p.px(qx - 1, qy - 1, C('#e8e4f0')) }
    impact(p, x.sw, CX - 3, CY, ca, { size: 0.6, n: 8, ramp: ['#ffffff', '#fff6c0', '#d8dee6', '#a8b0bc', '#464c58'].map(C) })
  },
}

// Spear: shaft, steel head, a red tassel; `bury` hides the tip that's in the target.
function spear(g, tail, a, L = 50, bury = 0) {
  const c = Math.cos(a), s = Math.sin(a), tip = [tail[0] + c * (L - bury), tail[1] + s * (L - bury)], hb = [tail[0] + c * (L - 9), tail[1] + s * (L - 9)]
  limb(g, tail, [tail[0] + c * Math.min(L - 8, L - bury), tail[1] + s * Math.min(L - 8, L - bury)], 1.2, 1.2, WOOD, 4.4)
  if (bury < 8) capsule(g, hb[0], hb[1], tip[0], tip[1], 2.4, 0.6, (u, q) => s3(STEEL, 5.6 - q * 2.4 - u * 0.6))
  for (let i = 0; i < 3; i++) g.line(hb[0] - c * 2, hb[1] - s * 2, hb[0] - c * (5 + i) + s * (i - 1) * 1.5, hb[1] - s * (5 + i) + 3 + i, RED[3 - (i % 2)])
}
function target(g, TX, TY) {
  for (const [dx, sd] of [[-9, -1], [9, 1]]) limb(g, [TX, TY], [TX + dx, 0], 1.5, 1.8, WOOD)
  limb(g, [TX + 2, TY + 6], [TX + 6, 0], 1.3, 1.6, WOOD)
  g.ellipse(TX, TY, 17, 17, (nx, ny) => { const r = Math.hypot(nx, ny), l = 0.3 - nx * 0.6 - ny * 0.8; return r > 0.86 ? s3(STRAW, 2.6 + l + (Math.floor((Math.atan2(ny, nx) + 4) * 9) % 2 ? 0.6 : 0)) : r > 0.66 ? s3(RED, 3 + l) : r > 0.46 ? s3(TIN, 4.4 + l) : r > 0.24 ? s3(RED, 3 + l) : s3(GOLD, 3.6 + l) })
}
export const spearThrow = {
  id: 'ranged/spear-throw', name: 'Spear throw', ...STAGE, duration: 5.2, scene: 'dojo',
  desc: 'Takes a run-up, plants and hurls the spear in a long arc that thunks into the straw target and quivers; then walks over, yanks it out and goes back.',
  tags: ['spear', 'javelin', 'throw', 'run-up', 'target', 'arc'],
  cast: { default: 'brawler', rigs: HUMANOID },
  shake: t => (t > 1.84 && t < 1.95 ? 1.5 : 0),
  draw(p, t, x) {
    const k = x.k, X0 = -108, PL = -64, TX = 102, TY = -48, THROW = 1.12, STICK = 1.84, L = 50, sa = t - STICK
    const CARRY = { ...REST, nh: [8, -54], fh: [-6, -40] }
    let ax, ps, face = 1, spearA = -0.12, held = true
    const SA = 0.66, ST = [TX - 4, TY + 1], tailS = [ST[0] - Math.cos(SA) * (L - 7), ST[1] - Math.sin(SA) * (L - 7)], grabX = tailS[0] + Math.cos(SA) * 16
    const PX = grabX - 20 * k
    if (t < 0.3) { ax = X0; ps = { ...CARRY, lean: 2 } }
    else if (t < 0.9) { const u = seg(t, 0.3, 0.9); ax = lerp(X0, PL, u); ps = { ...REST, ...stride((u * 2.5) % 1), nh: [8, -56], mouth: 'grit' } }
    else if (t < 1.6) { ax = PL + 8 * sm(0.95, 1.25, t); ps = track(t, [[0.9, { ...REST, nh: [8, -56], lean: 8 }], [1.04, { ...REST, lean: -16, crouch: 4, nf: [14, 0], ff: [-12, 0], nh: [-18, -58], fh: [18, -52], mouth: 'grit', eyes: 'angry' }], [THROW, { ...REST, lean: 22, crouch: 2, nf: [14, 0], ff: [-6, -6], nh: [28, -60], fh: [-12, -44], mouth: 'open', eyes: 'angry' }], [1.35, { ...REST, lean: 18, crouch: 6, nf: [14, 0], ff: [2, -10], nh: [24, -30], fh: [-10, -40], mouth: 'open' }], [1.6, { ...REST, lean: 4, look: [1, -0.2] }]]); spearA = lerp(-0.12, -0.3, sm(0.9, 1.04, t)) }
    else if (t < 2.2) { ax = PL + 8; ps = { ...REST, eyes: t > STICK ? 'happy' : 'open', mouth: t > STICK ? 'open' : 'o', nh: t > STICK + 0.1 ? [10, -78] : [8, -38], lift: t > STICK + 0.1 && t < 2.1 ? Math.abs(Math.sin((t - STICK) * 10)) * 4 : 0 } }
    else if (t < 3.3) { const u = seg(t, 2.2, 3.3); ax = lerp(PL + 8, PX, ease.inOutSine(u)); ps = { ...REST, ...stride((u * 3.5) % 1, false), mouth: 'smile' } }
    else if (t < 3.8) { ax = PX; ps = track(t, [[3.3, { ...REST, lean: 4 }], [3.45, { ...REST, lean: 10, crouch: 3 }], [3.6, { ...REST, lean: -18, crouch: 6, nf: [12, 0], ff: [-12, 0], mouth: 'grit', eyes: 'closed' }], [3.68, { ...REST, lean: -10, crouch: 2, nf: [12, 0], ff: [-12, 0], mouth: 'open' }], [3.8, CARRY]]) }
    else { const u = seg(t, 3.8, 5.1); ax = lerp(PX, X0, ease.inOutSine(u)); face = t < 5.12 ? -1 : 1; ps = { ...CARRY, ...(u < 1 ? stride((u * 4.5) % 1, false) : {}), nh: [8, -54], mouth: 'smile' } }
    Object.assign(ps, { x: ax, face, t: lt(x) })
    const flying = t >= THROW && t < STICK, stuck = t >= STICK && t < 3.62
    if (stuck && t > 3.3) { ps.nh = toPose(x, ps, [grabX - 3 * sm(3.45, 3.62, t), tailS[1] + Math.sin(SA) * 16]) }
    prop(p, g => target(g, TX, TY))
    x.shadow(TX, 0, 14); x.shadow(ax, 0, 13 * k, ps.lift ?? 0)
    // the spear: in hand, in flight along its arc, stuck and quivering, then pulled out
    const H = at(x, ps, 'nh'), R0 = [PL + 8 + 28 * k, -60 * k]
    let tail = null, ang = spearA, bury = 0
    if (flying) { const u = (t - THROW) / (STICK - THROW), hx = lerp(R0[0], ST[0], u), hy = lerp(R0[1], ST[1], u) - 30 * 4 * u * (1 - u), dy = (ST[1] - R0[1] - 30 * 4 * (1 - 2 * u)) / (ST[0] - R0[0]); ang = Math.atan(dy); tail = [hx - Math.cos(ang) * L, hy - Math.sin(ang) * L]; smear(p, [[tail[0] - 14 * Math.cos(ang), tail[1] - 14 * Math.sin(ang)], tail], W, 0.5) }
    else if (stuck) { const pull = 3 * sm(3.45, 3.62, t); ang = SA + Math.sin(sa * 42) * 0.1 * Math.exp(-sa * 5) * (t < 3.3 ? 1 : 0); bury = 7 - pull; tail = [ST[0] - Math.cos(ang) * (L - bury), ST[1] - Math.sin(ang) * (L - bury)] }
    else if (t < THROW || t >= 3.62) { held = true; const fa = face < 0 ? Math.PI - ang : ang, fx2 = t >= 3.62 && t < 3.8 ? lerp(SA, -0.12, sm(3.62, 3.8, t)) : null; const a2 = fx2 !== null ? fx2 : fa; ang = a2; tail = [H[0] - Math.cos(ang) * L * 0.45, H[1] - Math.sin(ang) * L * 0.45] }
    else tail = null
    x.cast(ps)
    if (tail) prop(p, g => spear(g, tail, ang, L, bury))
    if (sa > 0 && sa < 0.6) { for (let i = 0; i < 7; i++) { const R = rng(950 + i), vx = R.range(-90, 20), vy = R.range(-110, -30), q = sa; p.rect(ST[0] + vx * q, Math.min(-1, ST[1] + vy * q + 300 * q * q), 2, 1, STRAW[3 + (i % 2)]) } }
    impact(p, x.sw, ST[0], ST[1], sa, { size: 0.8, n: 8, dir: -1, ramp: ['#ffffff', '#fff0a0', '#e8c060', '#c09238', '#5a3a10'].map(C) })
    pop(p, 'THUNK!', TX - 6, -84, sa, C('#ffe066'))
    const pa = t - 3.62; if (pa > 0 && pa < 0.5) for (let i = 0; i < 6; i++) { const R = rng(990 + i); p.rect(ST[0] + R.range(-30, 0) * pa, Math.min(-1, ST[1] + R.range(-80, -20) * pa + 300 * pa * pa), 2, 1, STRAW[3]) }
    if (pa > 0 && pa < 0.4) pop(p, 'pop', ST[0] - 10, ST[1] - 16, pa, C('#ffffff'))
  },
}
