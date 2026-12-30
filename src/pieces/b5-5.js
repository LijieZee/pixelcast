// Batch 5, part 5: a grindstone's spark fountain, leaves shaken off a tree, a glitter bomb, an aurora night, a water-balloon fight.
// Props are drawn into grids and wrapped in the cast's per-side outline; light from the top-left; soft light only additive.
import { C, W, hitstop, dust, sm, seg, ease, clamp, lerp, TAU, rng, sparkle } from './_fx.js'
import { Grid } from '../vendor/pixelfx/critters-lib.js'
import { mix } from '../vendor/pixelfx/index.js'
import { ramp, s3, block, ball, limb, outlineFn, INK } from '../cast/kit.js'
import { joints, POSE, drawCharacter, character } from '../cast/index.js'

const STAGE = { size: [256, 160], origin: [128, 140], fps: 30, loop: true }
const HUMANOID = ['S', 'M', 'L']
const REST = { nf: [7, 0], ff: [-7, 0], nh: [8, -38], fh: [-6, -40], lean: 0, crouch: 0, tilt: 0, lift: 0, eyes: 'open', mouth: 'smile' }
const WOOD = ramp(['#22120a', '#42240f', '#64381a', '#8a5226', '#b07434', '#d49a52'])
const IRON = ramp(['#121018', '#22202c', '#363442', '#52505f', '#767688', '#a6a8b8'])
const STEEL = ramp(['#0f121c', '#1f2433', '#353d52', '#556078', '#7f8ba3', '#b8c3d6', '#f2f6ff'])
const GRIT = ramp(['#2a2018', '#4a3a2a', '#6e5a42', '#927a5a', '#b89e78', '#dcc8a2'])
const GOLD = ramp(['#5a2a10', '#a8601a', '#e8a01a', '#ffd23a', '#fff0a0', '#ffffff'])
const RED = ramp(['#3a0608', '#7a1014', '#b8221e', '#e84a36', '#ff8a6a', '#ffd0c0'])
const BARK = ramp(['#1c100a', '#3a2214', '#5a3620', '#7a4e2e', '#9a6a40'])
const FOLI = ramp(['#2a0e08', '#5a1e0c', '#9a3a10', '#d0661a', '#f09a32', '#ffd060'])
const LEAVES = [['#4a0e0a', '#8a1e12', '#c83a1a', '#f06a2a'], ['#5a2208', '#a8480e', '#e8801a', '#ffb84a'], ['#5a400a', '#a8800e', '#e8c02a', '#fff08a']].map(ramp)
const AQUA = ['#0a1c36', '#12386a', '#1a5e9c', '#2a8ad0', '#5cbcec', '#a8e2fa', '#ffffff'].map(C)
const HOT = ['#ffffff', '#fff6c0', '#ffe066', '#ffb02c', '#f2622e', '#a8281a'].map(C)
const SOFTOL = mix(INK, C('#6a5a7a'), 0.45)
const hash = (a, b = 0) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }

// ---------- helpers
// Secondary-motion clock (tails, capes) that repeats with the loop; n whole waves per loop.
const lt = x => 8 * Math.sin((TAU * x.t) / x.D)
const cyc = (t, D, n) => Math.sin((TAU * n * t) / D)
const wrapT = (a, D) => ((a % D) + D) % D
// World position of a joint of a character in a pose; a world point back into pose units for a hand or foot.
function at(x, pose, key, spec = x.spec) { const Q = { ...POSE, ...pose }, q = joints(spec, Q)[key]; return [Q.x + (Q.face < 0 ? -1 : 1) * q[0], Q.y - Q.lift + q[1]] }
const toPose = (x, ps, w) => [((w[0] - ps.x) * (ps.face < 0 ? -1 : 1)) / x.k, (w[1] + (ps.lift ?? 0)) / x.k - (ps.crouch ?? 0) * 0.3]
const free = s => ({ ...s, weapon: null, ...(s.id === 'frog-knight' ? { back: null } : {}) })
// A character drawn through fn(color, X, Y) so its own pixels can get wet, glittery... (no fn: drawn as is).
function actor(p, spec, pose, fn) {
  if (!fn) return drawCharacter(p, spec, pose)
  const q = []; drawCharacter({ dot: (X, Y, c) => q.push(X, Y, c) }, spec, pose)
  for (let i = 0; i < q.length; i += 3) p.dot(q[i], q[i + 1], fn(q[i + 2], Math.floor(q[i]), Math.floor(q[i + 1])))
}
const hero = (p, x, pose, fn) => actor(p, free(x.spec), { t: lt(x), ...pose }, fn)
// A prop drawn into a stage-wide grid, wrapped in the cast outline.
function prop(p, fn) { const g = new Grid(-136, -160, 272, 184); fn(g); g.outline(outlineFn(SOFTOL)); g.draw(p) }
// Something light thrown at (vx, vy) that air-brakes (k) to a slow fall vt, swaying; lands on landY and stays.
function drift(a, x0, y0, vx, vy, k, vt, amp, w, ph, landY) {
  const pos = s => { const f = (1 - Math.exp(-k * s)) / k; return [x0 + vx * f + amp * Math.sin(w * s + ph) * Math.min(1, s * 2), y0 + vy * f + vt * (s - f)] }
  const q = pos(a); if (q[1] < landY) return [q[0], q[1], -1]
  let lo = vy < 0 ? Math.log((vt - vy) / vt) / k : 0, hi = a
  for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (pos(m)[1] < landY) lo = m; else hi = m }
  return [pos(hi)[0], landY, a - hi]
}
// Water: a foam pop, jets that bead out, and drops that stretch with speed and splat on the floor.
function splash(p, x, y, a, { n = 20, size = 1, seed = 1, spread = 1.3, up = -Math.PI / 2 } = {}) {
  if (a < 0 || a > 1.1) return
  if (a < 0.07) { const r = (5 - a * 30) * size; p.circle(x, y, r + 1, AQUA[4]); p.circle(x, y, r, W); p.glow(x, y, 28 * size, AQUA[5], 0.4) }
  if (a < 0.13) for (let j = 0; j < 6; j++) {
    const an = up + (j - 2.5) * 0.5 * spread, L = (9 + hash(seed, j) * 10) * size * ease.outCubic(a / 0.13), c = Math.cos(an), s = Math.sin(an)
    for (let d = a * 40; d < L; d += 1) { if (d / L > 0.6 && (d * 0.45) % 1 > 0.5) continue; p.px(x + c * d, y + s * d, d / L < 0.3 ? W : d / L < 0.7 ? AQUA[5] : AQUA[4]); if (d / L < 0.5) p.px(x + c * d - s, y + s * d + c, AQUA[3]) }
  }
  for (let i = 0; i < n; i++) {
    const R = rng(seed * 53 + i), an = up + R.range(-spread, spread), v = R.range(60, 180) * size, vx = Math.cos(an) * v, vy = Math.sin(an) * v - 30, g = 560
    const tl = (-vy + Math.sqrt(vy * vy - 2 * g * Math.min(-0.5, y))) / g
    if (a < tl) { const px = x + vx * a, py = y + vy * a + g * a * a / 2, sx = vx, sy = vy + g * a, sp = Math.hypot(sx, sy) || 1, L = Math.min(5, 1 + sp * 0.02)
      p.line(px - sx / sp * L, py - sy / sp * L, px, py, AQUA[3]); p.line(px - sx / sp * L * 0.5, py - sy / sp * L * 0.5, px, py, AQUA[5]); p.px(px, py, W) }
    else if (a < tl + 0.18) { const lx = x + vx * tl, u = (a - tl) / 0.18, h = 2 * Math.sin(u * Math.PI); p.px(lx - 1 - u * 2, -1 - h, AQUA[5]); p.px(lx + 1 + u * 2, -1 - h, AQUA[4]); p.rect(lx - 1, -1, 3, 1, AQUA[3]) }
  }
}
// Far wooded hills to close the meadow's horizon: rolling band, lit crest, round tree clumps.
function hills(p) {
  for (let x = -132; x <= 132; x++) { const top = Math.round(-34 + 4 * Math.sin(x * 0.045) + 2 * Math.sin(x * 0.13 + 1)); p.rect(x, top, 1, -5 - top, C('#2a5a46')); p.px(x, top, C('#4a7e5a')); if (hash(x, 4) > 0.6) p.px(x, top + 3 + Math.floor(hash(x, 5) * 8), C('#24503e')) }
  for (let i = 0; i < 14; i++) { const cx = -128 + i * 19 + hash(i, 6) * 8, cy = -33 + 4 * Math.sin(cx * 0.045) - 2, r = 3 + hash(i, 7) * 3; p.circle(cx, cy, r + 1, C('#1e4234')); p.circle(cx, cy, r, C('#2e6448')); p.circle(cx - r * 0.3, cy - r * 0.35, r * 0.5, C('#467e58')) }
}
// A puddle on the floor, w half-wide: dark rim, body, lit top-left, a glint.
function puddle(p, x, w) {
  if (w < 1.5) return
  p.ellipse(x, 0, w + 1, Math.max(1, w * 0.22) + 1, AQUA[1]); p.ellipse(x, 0, w, Math.max(1, w * 0.22), AQUA[3])
  p.ellipse(x - w * 0.2, -0.5, w * 0.6, Math.max(0.6, w * 0.1), AQUA[4]); p.rect(x - w * 0.5, -1, Math.max(1, w * 0.3), 1, AQUA[5]); p.px(x - w * 0.55, -1, W)
}

// ---------- particles/grinder-sparks
// Pedal grindstone: A-frame, sandstone wheel with turning chisel marks, iron crank, a water trough under it.
function grindstone(g, WX, WY, R, ang) {
  for (const d of [-1, 1]) limb(g, [WX + d * 17, -1], [WX + d * 2, WY], 2, 1.6, WOOD)
  const c = Math.cos(-ang), s = Math.sin(-ang)
  g.shade(WX - R - 1, WY - R - 1, WX + R + 1, WY + R + 1, (qx, qy) => {
    const dx = qx - WX, dy = qy - WY, d = Math.hypot(dx, dy) / R; if (d > 1) return 0
    const l = 3.5 - (dx * 0.6 + dy * 0.8) / R * 1.5 - d * d * 0.5, rx = Math.round(dx * c - dy * s), ry = Math.round(dx * s + dy * c)
    if (d > 0.86) return s3(GRIT, l + (d > 0.95 ? -0.6 : 0.5))
    const m = wrapT(Math.atan2(ry, rx), TAU / 5); if (d > 0.3 && d < 0.8 && m < 0.1) return s3(GRIT, l - 1.3)
    return s3(GRIT, l - (hash(rx + 40, ry + 40) > 0.8 ? 0.9 : 0))
  })
  ball(g, WX, WY, 3, 3, IRON)
}
function trough(g, WX) {
  block(g, WX, -7, 21, 7, 8, (u, v) => s3(WOOD, 3.6 - u * 0.8 - v * 0.9 - (Math.abs(v) > 0.7 ? 1 : 0)))
  g.shade(WX - 19, -14, WX + 19, -13, () => AQUA[3])
}
export const grinderSparks = {
  id: 'particles/grinder-sparks', name: 'Grinder sparks', ...STAGE, duration: 3.2, scene: 'forge',
  desc: 'Pumps the treadle of a grindstone, sets a blade to the spinning wheel and a fountain of sparks sprays out and bounces on the floor; then lifts the blade and checks the shining edge.',
  tags: ['grindstone', 'sparks', 'sharpen', 'blade', 'smith', 'treadle'],
  cast: { default: 'dwarf-smith', rigs: HUMANOID },
  draw(p, t, x) {
    const D = x.D, k = x.k, WX = 26, WY = -30, R = 18, ang = TAU * 4 * t / D, ax = WX - 31 - 6 * k
    const TH = -2.05, cp = [WX + R * Math.cos(TH), WY + R * Math.sin(TH)], tan = Math.atan2(Math.cos(TH), -Math.sin(TH))
    const gw = sm(0.42, 0.6, t) * (1 - sm(2.5, 2.72, t)), stroke = gw * 4 * cyc(t - 0.6, D, 3)
    const ba = lerp(-1.2, -0.42, gw), bd = [Math.cos(ba), Math.sin(ba)]
    const hand = [lerp(ax + 16 * k, cp[0] - bd[0] * (13 + stroke), gw), lerp(-46 * k, cp[1] - bd[1] * (13 + stroke), gw)]
    // treadle: pivot behind the heel, rod to the crank pin, foot pumping in the middle
    const pin = [WX + 5 * Math.cos(ang), WY + 5 * Math.sin(ang)], Pv = [ax - 8 * k, -2], Ax = WX - 3
    const Ay = Math.min(-1.5, pin[1] + Math.sqrt(Math.max(0, 24 * 24 - (Ax - pin[0]) ** 2))), dir = [(Ax - Pv[0]), (Ay - Pv[1])], dl = Math.hypot(...dir), foot = [Pv[0] + dir[0] / dl * 16 * k, Pv[1] + dir[1] / dl * 16 * k - 1]
    const pose = { ...REST, x: ax, face: 1, lean: 8 + gw * 6, crouch: 1 + gw * 2, t: lt(x), eyes: gw > 0.5 ? 'angry' : t > 2.7 ? 'happy' : 'open', mouth: gw > 0.5 ? 'grit' : 'smile', look: gw > 0.5 ? [0.7, 0.3] : [0.5, -0.8] }
    pose.nf = toPose(x, pose, foot).map((v, i) => (i ? foot[1] : v)); pose.ff = [-8, 0]
    pose.nh = toPose(x, pose, hand); pose.fh = toPose(x, pose, [hand[0] - bd[0] * 5, hand[1] - bd[1] * 5 + 1])
    prop(p, g => { grindstone(g, WX, WY, R, ang); trough(g, WX) })
    x.shadow(ax, 0, 13 * k)
    hero(p, x, pose)
    prop(p, g => {
      limb(g, Pv, [Ax + 2, Ay], 1.6, 1.6, WOOD); limb(g, pin, [Ax, Ay], 1, 1, IRON); limb(g, [WX, WY], pin, 1.4, 1.2, IRON); ball(g, pin[0], pin[1], 1.6, 1.6, IRON)
      const tip = [hand[0] + bd[0] * 30, hand[1] + bd[1] * 30], hilt = [hand[0] - bd[0] * 8, hand[1] - bd[1] * 8]
      limb(g, hilt, [hand[0] + bd[0] * 2, hand[1] + bd[1] * 2], 1.8, 1.8, WOOD); limb(g, [hand[0] + bd[0] * 3 - bd[1] * 4, hand[1] + bd[1] * 3 + bd[0] * 4], [hand[0] + bd[0] * 3 + bd[1] * 4, hand[1] + bd[1] * 3 - bd[0] * 4], 1.2, 1.2, IRON)
      limb(g, [hand[0] + bd[0] * 4, hand[1] + bd[1] * 4], tip, 2.6, 0.8, STEEL, 4.6)
    })
    // the wheel's water ripples; heat where steel meets stone, and its glow on the smith
    for (let i = 0; i < 4; i++) p.px(WX - 14 + ((i * 9 + Math.floor(t * 10)) % 30), -13, AQUA[5])
    if (gw > 0.6) { const f = 0.7 + 0.3 * hash(Math.floor(t * 30)); p.px(cp[0], cp[1], W); p.px(cp[0] - 1, cp[1], HOT[2]); p.px(cp[0] + 1, cp[1] - 1, HOT[1]); p.glow(cp[0], cp[1], 30, HOT[3], 0.55 * f); p.glow(ax + 8, -40 * k, 34, HOT[4], 0.18 * f)
      for (let j = 0; j < 7; j++) { const an = tan + (hash(Math.floor(t * 30), j) - 0.5) * 0.7, L = 6 + hash(j, Math.floor(t * 30)) * 12; p.line(cp[0], cp[1], cp[0] + Math.cos(an) * L, cp[1] + Math.sin(an) * L, j % 2 ? HOT[1] : HOT[2]); p.px(cp[0] + Math.cos(an) * L, cp[1] + Math.sin(an) * L, W) } }
    // sparks: born steadily while the blade is on the wheel, shot along the wheel's turn, arc down and skip once on the floor
    for (let i = 0; i < 520; i++) {
      const b = (i + hash(i, 3)) / 520 * D, live = b > 0.6 && b < 2.52 || i % 4 === 0 && Math.abs(b - 0.62) < 0.25; if (!live) continue
      const a = wrapT(t - b, D), life = 0.3 + hash(i, 5) * 0.5; if (a > life) continue
      const an = tan + (hash(i, 7) - 0.5) * 0.9, v = 110 + hash(i, 9) * 160, g = 420, vx = Math.cos(an) * v, vy = Math.sin(an) * v
      const tl = (-vy + Math.sqrt(vy * vy - 2 * g * cp[1])) / g
      let px, py, sx, sy
      if (a < tl) { px = cp[0] + vx * a; py = cp[1] + vy * a + g * a * a / 2; sx = vx; sy = vy + g * a }
      else { const a2 = a - tl, vb = -0.35 * (vy + g * tl); px = cp[0] + vx * tl + vx * 0.55 * a2; py = Math.min(-0.5, vb * a2 + g * a2 * a2 / 2); sx = vx * 0.55; sy = vb + g * a2 }
      const u = a / life, sp = Math.hypot(sx, sy) || 1, L = Math.min(9, sp * 0.04) * (1 - u * 0.5), col = HOT[Math.min(5, Math.floor(u * 5.5))]
      p.line(px - sx / sp * L, py - sy / sp * L, px, py, HOT[Math.min(5, Math.floor(u * 5.5) + 1)]); p.px(px, py, col)
      if (u < 0.3) { p.px(px + 1, py, HOT[1]); p.glow(px, py, 5, HOT[2], 0.3) }
    }
    // checking the edge: a glint runs up the raised blade
    const gl = seg(t, 2.8, 3.05); if (gl > 0 && gl < 1) { const q = 6 + gl * 18; sparkle(p, hand[0] + bd[0] * q, hand[1] + bd[1] * q, 3 - Math.abs(gl - 0.5) * 3, W, C('#cfe6ff')); p.glow(hand[0] + bd[0] * q, hand[1] + bd[1] * q, 10, C('#cfe6ff'), 0.4) }
  },
}

// ---------- particles/leaf-fall
const TX = 36, CANOPY = [[-28, -88, 17], [-8, -104, 19], [14, -109, 18], [33, -94, 18], [8, -86, 21], [-15, -82, 15], [43, -77, 11], [-35, -75, 10], [24, -74, 13]]
// The autumn tree: flared bark trunk, three boughs, round clumps of orange foliage with red and gold leaves picked out; sh sways it.
function tree(g, sh) {
  const bend = y => sh * 3 * (-y / 90) ** 2
  g.shade(TX - 9, -68, TX + 9, -1, (qx, qy) => { const v = -qy / 68, hw = 4 + 4 * Math.max(0, 1 - v * 6) ** 2, u = (qx - TX - bend(qy)) / hw; if (Math.abs(u) > 1) return 0; return s3(BARK, 3.2 - u * 1.6 - (hash(Math.floor(qx - bend(qy)), Math.floor(qy / 3)) > 0.7 ? 1 : 0)) })
  for (const [bx, by] of [[-24, -88], [22, -94], [2, -106]]) limb(g, [TX + bend(-62), -62], [TX + bx + bend(by), by], 3, 1.6, BARK, 3)
  CANOPY.forEach(([cx, cy, r], i) => {
    const X = TX + cx + bend(cy) + sh * Math.sin(i * 2.3) * 1.2, Y = cy
    block(g, X, Y, r, r * 0.86, 2, (u, v, d, qx, qy) => {
      const l = 4.4 - u * 0.9 - v * 1.4 - d * 0.9, n = hash(Math.floor(qx / 2) + i * 7, Math.floor(qy / 2))
      if (n > 0.9 && l > 2.5) return LEAVES[(i + Math.floor(n * 50)) % 3][3]
      return s3(FOLI, l - (n > 0.72 ? 1 : 0))
    })
  })
}
// One leaf, tumbling: broadside, diagonal or edge-on as it flips.
function leaf(p, x, y, R, f) {
  x = Math.round(x); y = Math.round(y)
  if (f > 0.55) { p.rect(x - 1, y, 4, 1, R[2]); p.rect(x - 1, y - 1, 2, 1, R[3]); p.px(x + 1, y - 1, R[2]); p.rect(x, y + 1, 3, 1, R[1]); p.px(x - 2, y + 1, R[0]) }
  else if (f > -0.2) { p.px(x, y, R[2]); p.px(x + 1, y - 1, R[3]); p.px(x - 1, y + 1, R[2]); p.px(x + 1, y, R[1]); p.px(x, y + 1, R[1]); p.px(x + 2, y - 2, R[3]) }
  else { p.px(x, y, R[1]); p.px(x, y - 1, R[2]) }
}
export const leafFall = {
  id: 'particles/leaf-fall', name: 'Leaf fall', ...STAGE, duration: 5.2, scene: 'meadow',
  desc: 'Grabs the trunk of an autumn tree and shakes it; leaves rain down, tumbling and swaying, settle on the grass and on its head, until a gust sweeps them all away.',
  tags: ['leaves', 'autumn', 'tree', 'shake', 'fall', 'wind', 'nature'],
  cast: { default: 'sprout', rigs: HUMANOID },
  draw(p, t, x) {
    const D = x.D, k = x.k, ax = TX - 10 - 20 * k, u = t - 0.75, GUST = 4.05
    const sh = u < 0 ? 0 : u < 0.9 ? Math.sin(u * TAU * 3.33) : Math.sin(u * TAU * 3.33) * Math.exp(-(u - 0.9) * 3.5)
    const grab = sm(0.4, 0.72, t) * (1 - sm(1.6, 1.8, t)), joy = sm(1.9, 2.2, t) * (1 - sm(3.9, 4.2, t)), shake = t > 3.15 && t < 3.55 ? Math.sin(seg(t, 3.15, 3.55) * TAU * 2) : 0
    const pose = { ...REST, x: ax, face: 1, t: lt(x), lean: grab * (8 + sh * 9) + (t > GUST && t < 4.9 ? 6 * Math.sin(seg(t, GUST, 4.9) * Math.PI) : 0), crouch: grab * 3 + joy * Math.abs(cyc(t, D, 6)) * 1.2, tilt: shake * 18,
      eyes: grab > 0.5 ? 'angry' : joy > 0.5 ? 'happy' : t > GUST && t < 4.8 ? 'closed' : 'open', mouth: grab > 0.5 ? 'grit' : t > 1.7 && t < 2 ? 'o' : 'smile', look: grab > 0.5 ? [0.6, 0] : [0.3, -1] }
    const trunk = [TX - 5 + sh * 0.5 * grab, -30 * k]
    pose.nh = [lerp(8, toPose(x, pose, trunk)[0], grab), lerp(lerp(-38, -48, joy), toPose(x, pose, trunk)[1], grab)]; pose.fh = [lerp(-6, toPose(x, pose, trunk)[0] - 2, grab), lerp(lerp(-40, -48, joy), toPose(x, pose, trunk)[1] - 4, grab)]
    if (joy > 0) { pose.nh[0] = lerp(pose.nh[0], 14, joy); pose.fh[0] = lerp(pose.fh[0], -12, joy) }
    hills(p); x.shadow(TX, 0, 30); prop(p, g => tree(g, sh))
    x.shadow(ax, 0, 13 * k); hero(p, x, pose)
    // falling leaves: shaken loose during the shake, they flutter down, rest on the grass, then the gust skids them off
    const gust = s => (s > 0 ? 520 * s * s : 0)
    for (let i = 0; i < 110; i++) {
      const [cx, cy, r] = CANOPY[i % CANOPY.length], b = 0.8 + hash(i, 1) * 1.5 + (i < 10 ? -0.05 : 0), a = t - b; if (a < 0 || t > 4.95) continue
      const x0 = TX + cx + (hash(i, 2) - 0.5) * r * 1.6, y0 = cy + (hash(i, 3) - 0.3) * r * 0.8
      const [lx, ly, landed] = drift(a, x0, y0, (hash(i, 4) - 0.5) * 30, -20 * hash(i, 5), 3, 30 + hash(i, 6) * 18, 5 + hash(i, 7) * 9, 2.5 + hash(i, 8) * 2, i, -1 - (i % 3))
      const gs = t - GUST - hash(i, 9) * 0.15, gx = gust(gs) * (0.6 + hash(i, 10) * 0.8), hop = gs > 0 ? Math.abs(Math.sin(gs * 14 + i)) * 3 : 0
      leaf(p, lx + gx, ly - hop, LEAVES[i % 3], landed >= 0 && gs < 0 ? 1 - (i % 4 === 0 ? 2 : 0) : Math.cos(a * (4 + hash(i, 11) * 4) + i * 1.7))
    }
    // one leaf lands on its head and is shaken off
    const hd = at(x, pose, 'head'), top = [hd[0] + 1, hd[1] - 8 * k]
    if (t > 1.2 && t < 3.15) { const q = seg(t, 1.2, 2.6), e = ease.inOutSine(q); leaf(p, lerp(TX - 6, top[0], e) + Math.sin(q * 9) * 7 * (1 - q), lerp(-104, top[1], q), LEAVES[1], q < 1 ? Math.cos(q * 20) : 1) }
    else if (t >= 3.15 && t < 3.9) { const a = t - 3.15; leaf(p, top[0] - 40 * a, top[1] - 50 * a + 90 * a * a, LEAVES[1], Math.cos(a * 25)) }
    if (t > GUST - 0.1 && t < 4.9) for (let j = 0; j < 6; j++) { const s = seg(t, GUST - 0.1 + j * 0.06, GUST + 0.5 + j * 0.06), wx = -150 + s * 330, wy = -14 - j * 13 - (j % 2) * 5; if (s > 0 && s < 1) { p.line(wx, wy, wx + 22, wy, C('#e8f4ff')); p.line(wx + 22, wy, wx + 26, wy - 2, C('#c4e0f4')) } }
  },
}

// ---------- particles/glitter-bomb
const GLIT = ['#ff4ab8', '#ffd23a', '#4ae0ff', '#b86aff', '#6aff9a', '#ffffff', '#ff8a3a'].map(C)
const BX = 18
// Gift box: red body lit top-left, gold ribbon down the front; the lid with its bow drawn apart so it can fly.
function giftBox(g, sq = 0) {
  g.shade(BX - 12, -18 + sq, BX + 11, -1, (qx, qy) => { const u = (qx - BX) / 12, v = (qy + 9) / 9; if (Math.abs(qx - BX + 0.5) < 2.5) return s3(GOLD, 3.6 - u * 1.2 - (Math.abs(qx - BX + 0.5) > 1.5 ? 1 : 0)); return s3(RED, 3.4 - u * 1.2 - v * 0.6 - (qy > -3 ? 1 : 0)) })
}
function lid(g, cx, cy, bow = 1) {
  g.shade(cx - 14, cy - 3, cx + 13, cy + 2, (qx, qy) => { const u = (qx - cx) / 14, v = (qy - cy) / 3; if (Math.abs(qx - cx + 0.5) < 2.5) return s3(GOLD, 4 - u - v); return s3(RED, 4.2 - u * 1.2 - v * 1.4) })
  if (bow) { for (const d of [-1, 1]) block(g, cx + d * 4.5, cy - 6, 4, 3, 2, (u, v) => (u * u + v * v < 0.25 ? s3(GOLD, 1.5) : s3(GOLD, 4 - u * d * 0.5 - v * 1.2))); ball(g, cx, cy - 5, 2, 2, GOLD) }
}
export const glitterBomb = {
  id: 'particles/glitter-bomb', name: 'Glitter bomb', ...STAGE, duration: 4.8, scene: 'plaza',
  desc: 'Pulls the ribbon on a gift box: it trembles, the lid blasts off and a cloud of glitter and stars rains over everything, the opener included, who sneezes it off and cheers; the lid drops back on.',
  tags: ['glitter', 'gift', 'surprise', 'stars', 'party', 'sparkle'],
  cast: { default: 'witch', rigs: HUMANOID },
  shake: t => (t > 1.3 && t < 1.38 ? 2 : t > 4.05 && t < 4.1 ? 1 : 0),
  draw(p, t, x) {
    const D = x.D, k = x.k, ax = BX - 26 - 16 * k, POP = 1.3, a = t - POP, f = Math.floor(t * 15), LAND = 4.05
    const reach = sm(0.4, 0.75, t) * (1 - sm(1.25, 1.35, t)), pull = sm(0.85, 1.1, t) * (1 - sm(1.25, 1.35, t)), rec = a > 0 && a < 0.5 ? Math.sin(seg(a, 0, 0.5) * Math.PI) : 0
    const sneeze = seg(t, 2.45, 2.75), achoo = t > 2.75 && t < 3.0 ? 1 - seg(t, 2.75, 3.0) : 0, cheer = sm(3.1, 3.3, t) * (1 - sm(4.2, 4.5, t))
    const pose = { ...REST, x: ax, face: 1, t: lt(x), lean: reach * 24 * (1 - pull) - pull * 14 - rec * 14 - sneeze * (1 - achoo) * 10 * (t < 2.75 ? 1 : 0) + achoo * 16, crouch: reach * 14 * (1 - pull) + pull * 2 + achoo * 3, tilt: -sneeze * 10 * (t < 2.75 ? 1 : 0) + achoo * 14,
      lift: rec * 5 + cheer * Math.abs(cyc(t, D, 8)) * 4, eyes: rec > 0.2 || achoo > 0 || (t > 2.45 && t < 2.75) ? 'closed' : cheer > 0.5 ? 'happy' : 'open', mouth: rec > 0.2 ? 'o' : achoo > 0 ? 'open' : t > 1.8 && t < 2.45 ? 'flat' : cheer > 0.5 ? 'open' : 'smile' }
    const end = [ax + 17 * k, -1], tail = [lerp(end[0], ax + 10 * k, pull), lerp(-4, -30 * k, pull)]
    pose.nh = reach > 0.01 ? [lerp(8, toPose(x, pose, tail)[0], reach), lerp(-38, toPose(x, pose, tail)[1], reach)] : [lerp(8, 14, cheer), lerp(-38, -80, cheer)]
    pose.fh = [lerp(-6, -8, cheer), lerp(-40, -78, cheer)]
    if (t > 2.3 && t < 2.75) { pose.nh = [10, -50]; pose.fh = [8, -48] }
    const tr = t > 1.1 && t < POP ? Math.round(Math.sin(t * 90)) : 0, land = t > LAND ? Math.exp(-(t - LAND) * 12) * 3 : 0
    // lid: on the box, off like a cork (flipping in quarter turns), back from the sky with a bounce
    let ly = -21 - (t > 1.1 && t < POP ? hash(f) * 2 : 0), lx = BX + tr, rot = 0
    if (a > 0 && t < LAND - 0.4) { ly = -21 - 420 * a + 300 * a * a; lx = BX + 30 * a; rot = Math.floor(a * 14) % 4 }
    else if (t >= LAND - 0.4 && t < LAND) { const q = seg(t, LAND - 0.4, LAND); ly = lerp(-190, -21, q * q); lx = BX }
    else if (t >= LAND) ly = -21 - Math.abs(Math.sin(seg(t, LAND, LAND + 0.3) * Math.PI)) * 4 * (1 - seg(t, LAND, LAND + 0.3))
    prop(p, g => { giftBox(g, land); if (ly > -170 && ly < 0 && rot % 2 === 0) lid(g, lx, ly + land, 1) })
    if (rot % 2 === 1 && ly > -170) prop(p, g => block(g, lx, ly, 3, 14, 6, (u, v) => (Math.abs(v) < 0.18 ? s3(GOLD, 4 - u) : s3(RED, 4 - u * 1.4 - v * 0.6))))
    if (t > LAND && t < LAND + 0.5) dust(p, BX, 0, t - LAND, { n: 6, size: 0.8 })
    // the glitter coat on the opener: sparkly pixels on the body from the burst until the sneeze blows it off
    const coat = sm(POP + 0.1, POP + 0.5, t) * (1 - sm(2.75, 2.85, t))
    x.shadow(ax, 0, 13 * k, pose.lift)
    hero(p, x, pose, coat > 0 ? (c, X, Y) => (hash(X, Y) > 1 - 0.14 * coat ? GLIT[(X * 3 + Y + f) % 7] : c) : null)
    // the ribbon: draped from the bow down to the floor, picked up, pulled taut, then loose in the hand
    const hn = at(x, pose, 'nh'), rib = pts => { for (let i = 1; i < pts.length; i++) { p.line(pts[i - 1][0], pts[i - 1][1] + 1, pts[i][0], pts[i][1] + 1, GOLD[1]); p.line(...pts[i - 1], ...pts[i], GOLD[3]) } }
    if (t < 0.85) rib(t < 0.75 ? [[BX - 2, -25], [BX - 12, -19], [BX - 14, -1], end] : [[BX - 2, -25], [BX - 12, -19], [BX - 14, -1], hn])
    else if (t < 1.1) rib([[BX - 2, -25], [BX - 12, -19], hn])
    else if (t < 2.3) rib([hn, [hn[0] + 3, hn[1] + 8], [hn[0] + 1, hn[1] + 15]])
    // the burst: a white pop, rings, glitter that brakes in the air and flutters down, stars that tumble; all twinkle, then wink out
    if (a > 0 && a < 0.09) { p.circle(BX, -24, 8 + a * 120, W); p.glow(BX, -30, 90, C('#fff0ff'), 0.9) }
    if (a > 0 && a < 0.3) { p.ring(BX, -24, 6 + a * 200, Math.max(1, 3 * (1 - a / 0.3)), GLIT[f % 5]); p.ring(BX, -24, 4 + a * 130, 1, GLIT[(f + 2) % 5]) }
    for (let i = 0; i < 260; i++) {
      if (a < 0) break
      const R = rng(900 + i), an = -Math.PI / 2 + R.range(-1.25, 1.25), v = R.range(80, 290), star = i % 16 === 0, out = 3.7 + R.range(0, 0.5)
      if (t > out && Math.floor(t * 20 + i) % 2 || t > out + 0.15) continue
      const [gx, gy, ld] = drift(a, BX + R.range(-6, 6), -24, Math.cos(an) * v, Math.sin(an) * v, 3.2, star ? 14 : R.range(16, 34), R.range(2, 7), R.range(2, 5), i, -R.range(0, 2))
      const c = GLIT[(i + Math.floor(t * 12 + i * 0.7)) % 7], tw = (f + i) % 9 === 0
      if (star) { sparkle(p, gx, gy, ld >= 0 ? 1 + ((f + i) % 3 === 0) : 2 + ((f + i) % 2), c, W); p.glow(gx, gy, 6, c, 0.3) }
      else { p.px(gx, gy, tw ? W : c); if (i % 3 === 0 && ld < 0) p.px(gx + 1, gy, c); if (tw) p.glow(gx, gy, 4, c, 0.4) }
    }
    // the sneeze: glitter sprayed off the opener in a fan, and the word
    const sa = t - 2.75, hd = at(x, pose, 'head')
    if (sa > 0 && sa < 0.6) for (let i = 0; i < 40; i++) { const R = rng(70 + i), an = R.range(-2.6, 0.3), v = R.range(40, 120), px = hd[0] + R.range(-8, 8) + Math.cos(an) * v * sa, py = hd[1] + R.range(-6, 14) + Math.sin(an) * v * sa + 160 * sa * sa; p.px(px, py, GLIT[i % 7]) }
    if (sa > 0 && sa < 0.7) p.text('ACHOO!', hd[0] + 26, hd[1] - 14 - seg(sa, 0, 0.2) * 4, C('#fff0a0'), { align: 'center', outline: INK })
  },
}

// ---------- light/aurora
const HILL = ['#0c1a24', '#12283a', '#1a3a4a', '#245050', '#2e6a5a', '#4a8a6a'].map(C)
const AUR = ['#b0ffd8', '#52eca0', '#18a868', '#0c6a4a', '#a67aff', '#ff7ad0'].map(C)
const hillTop = x => -4 - 21 * Math.max(0, 1 - ((x + 8) / 110) ** 4)
// A character lying on its back: the whole sprite turned a quarter, feet at (X, Y), head to the left, face to the sky.
function lying(p, x, pose, X, Y) { const tx = p.tx, ty = p.ty; p.place(tx + X, ty + Y, false, -Math.PI / 2); hero(p, x, pose); p.place(tx, ty) }
// Curtains of aurora: column by column, additive light fading up from a bright hem; all motion whole cycles per loop.
function curtain(p, t, D, y0, amp, h0, cols, k, ph) {
  const T = TAU * t / D
  for (let xx = -132; xx <= 132; xx++) {
    const hem = y0 + amp * Math.sin(xx * 0.021 + T + ph) + amp * 0.45 * Math.sin(xx * 0.057 - 2 * T + ph * 2), fold = 0.5 + 0.5 * Math.sin(xx * 0.09 + 3 * T + ph)
    const ray = 0.55 + 0.45 * Math.sin(xx * 0.31 - 4 * T + ph * 3), h = h0 * (0.6 + 0.6 * fold), I = k * ray * (0.4 + 0.6 * fold)
    for (let j = 0; j < h; j++) { const u = j / h; p.light(xx, hem - j, cols[u < 0.08 ? 0 : u < 0.4 ? 1 : u < 0.75 ? 2 : 3], I * (u < 0.08 ? 0.9 : 0.7 * (1 - u) + 0.05)) }
    if (ray * fold > 0.75) p.px(xx, hem, cols[0])
  }
}
export const aurora = {
  id: 'light/aurora', name: 'Aurora', ...STAGE, duration: 6, scene: 'night',
  desc: 'Lies on a blanket on a hilltop at night, hands behind the head, watching green and violet curtains of aurora ripple across the sky; points up as a bright wave rolls through, breath misting in the cold.',
  tags: ['aurora', 'night', 'sky', 'northern lights', 'stargazing', 'calm', 'light'],
  cast: { default: 'elf-archer', rigs: HUMANOID },
  draw(p, t, x) {
    const D = x.D, k = x.k, surge = Math.sin(seg(t, 2.0, 4.2) * Math.PI) ** 2, point = sm(2.2, 2.6, t) * (1 - sm(3.9, 4.4, t))
    curtain(p, t, D, -80, 10, 50, [AUR[0], AUR[1], AUR[2], AUR[4]], 0.5 + 0.4 * surge, 0)
    curtain(p, t, D, -108, 7, 30, [AUR[0], AUR[4], AUR[4], AUR[5]], 0.3 + 0.25 * surge, 2.1)
    p.glow(-10, -90, 120, AUR[1], 0.12 + 0.1 * surge)
    // the hill: dark rounded mound, crest lit by the aurora, tufts and a few stones
    for (let xx = -132; xx <= 132; xx++) { const top = Math.round(hillTop(xx)); p.rect(xx, top, 1, 30 - top, HILL[1]); p.rect(xx, top + 1, 1, 3, HILL[3]); p.px(xx, top, HILL[5]); if (hash(xx, 2) > 0.55) p.rect(xx, top - 1 - Math.floor(hash(xx, 3) * 3), 1, 2, HILL[hash(xx, 4) > 0.5 ? 4 : 3]); if (hash(xx, 5) > 0.8) p.px(xx, top + 5 + Math.floor(hash(xx, 6) * 14), HILL[2]) }
    for (const [sx, r] of [[-90, 4], [70, 3], [96, 5]]) { const sy = hillTop(sx) + 1; p.circle(sx, sy, r + 1, INK); p.circle(sx, sy, r, C('#3a4458')); p.circle(sx - r * 0.3, sy - r * 0.35, r * 0.5, C('#5a6a80')) }
    // the blanket under it: checked wool lying on the crest
    for (let bx = -62; bx < 26; bx++) { const by = Math.round(hillTop(bx)) - 1; for (let r = 0; r < 4; r++) p.px(bx, by - 2 + r, ((bx >> 2) + (r >> 1)) & 1 ? C(r ? '#8a2a2a' : '#b84a3a') : C(r ? '#c8b898' : '#ece0c4')); p.px(bx, by + 2, INK); p.px(bx, by - 3, INK) }
    // the watcher: hands behind the head, one knee up; reaches up to point when the wave rolls through, blinks, breathes
    const br = cyc(t, D, 3), X = 16, Y = hillTop(-10) - 5 - 6 * k
    const pose = { ...REST, face: 1, t: lt(x), crouch: br * 0.6, nf: [-2, -16], ff: [2, 0], nh: [lerp(7, 30, point), lerp(-27, -44, point)], fh: [5, -30], tilt: -6,
      eyes: point > 0.5 ? 'happy' : wrapT(t, 2) > 1.9 ? 'closed' : 'open', mouth: point > 0.3 ? 'o' : 'smile', look: [0.3, -0.4] }
    p.ellipse(X - 24 * k, Y + 7 * k, 26 * k, 2, C('#0a0812'), 0.5)
    lying(p, x, pose, X, Y)
    // breath: puffs of mist from the face on every exhale, drifting up and fading
    const hd = at(x, { ...POSE, ...pose, x: 0, y: 0 }, 'head'), mx = X + hd[1], my = Y - hd[0] - 7 * k
    { const a = wrapT(t - 0.6, 2); if (a < 1.2) for (let j = 0; j < 3; j++) { const px = mx + j * 3 - 3 + a * 5, py = my - a * (9 + j * 3), r = 1.2 + a * 1.5 - j * 0.3; if (a < 1.2 - j * 0.2) { p.circle(px, py, r, C(a < 0.5 ? '#d8eef0' : a < 0.9 ? '#9ab8c8' : '#5a7890')); p.px(px - 1, py - 1, C('#f4ffff')) } } }
    // a shooting star late in the loop
    const ss = seg(t, 4.7, 5.1); if (ss > 0 && ss < 1) { const sx = 60 - ss * 120, sy = -128 + ss * 30; p.line(sx, sy, sx + 14, sy - 3.5, C('#9ab0e0')); p.line(sx, sy, sx + 6, sy - 1.5, W); p.glow(sx, sy, 8, W, 0.5) }
    p.glow(X - 24, Y, 60, AUR[2], 0.1 + 0.08 * surge)
  },
}

// ---------- ranged/water-balloon
const BAL = [ramp(['#3a0a2a', '#7a1a5a', '#c03a8a', '#f06ab8', '#ffb0e0', '#ffffff']), ramp(['#0a1a4a', '#1a3a8a', '#2a6ad0', '#5aa0f0', '#a8d8ff', '#ffffff'])]
const WET = C('#2a6ad0'), RUN = C('#9ad8ff')
// A water balloon: squashy shaded ball with a knot, wobbling as it flies.
function balloon(g, x, y, R, wob = 0) { ball(g, x, y, 4 + wob * 0.6, 4.6 - wob * 0.6, R); g.set(x - 2, y - 2, R[5]); g.set(x - 1, y - 2, R[4]); ball(g, x + 1, y + 5, 1.2, 1, R, 3) }
// A bucket of balloons: wooden staves, iron hoops, three balloons peeking out.
function bucket(g, cx) {
  BAL.concat([BAL[0]]).forEach((R, i) => ball(g, cx - 4 + i * 4, -13 - (i % 2) * 2, 3.4, 3.4, R))
  g.shade(cx - 7, -11, cx + 7, -1, (qx, qy) => { const v = (qy + 11) / 10, hw = 7 - v * 1.2, u = (qx - cx) / hw; if (Math.abs(u) > 1) return 0; return Math.abs(v - 0.2) < 0.1 || Math.abs(v - 0.8) < 0.1 ? s3(IRON, 4 - u * 1.5) : s3(WOOD, 4 - u * 1.6 - (Math.floor(qx - cx + 40) % 3 === 0 ? 0.8 : 0)) })
}
export const waterBalloon = {
  id: 'ranged/water-balloon', name: 'Water balloon', ...STAGE, duration: 5.4, scene: 'meadow',
  desc: 'Lobs a water balloon at a rival who ducks and laughs as it bursts on the grass behind; the second one lands square on their head and soaks them, dripping, until they shake off like a wet dog.',
  tags: ['water balloon', 'throw', 'splash', 'prank', 'wet', 'summer', 'rival'],
  cast: { default: 'brawler', rigs: HUMANOID }, foe: { default: 'cat', alt: ['goblin-gunner', 'orc', 'skeleton-mage'] },
  shake: t => (t > 3.3 && t < 3.36 ? 1 : 0),
  draw(p, t, x) {
    const D = x.D, k = x.k, ax = -82, FX = 62, f = Math.floor(t * 30), HIT = 3.3, tt = hitstop(t, HIT, 0.08)
    const fs = character(x.foeId, x.palette), fk = fs.k
    // thrower: dip into the bucket, wind up, hurl, follow through; laughs after the hit
    const thr = (t0, s) => { const d = sm(t0, t0 + 0.2, s) * (1 - sm(t0 + 0.25, t0 + 0.4, s)), w = sm(t0 + 0.3, t0 + 0.6, s) * (1 - sm(t0 + 0.62, t0 + 0.7, s)), fo = sm(t0 + 0.62, t0 + 0.72, s) * (1 - sm(t0 + 0.9, t0 + 1.2, s)); return { d, w, fo } }
    const T1 = thr(0.15, tt), T2 = thr(2.05, tt), dp = T1.d + T2.d, wu = T1.w + T2.w, fo = T1.fo + T2.fo, laugh = sm(HIT + 0.1, HIT + 0.3, t) * (1 - sm(4.4, 4.7, t))
    const pose = { ...REST, x: ax, face: 1, t: lt(x), lean: dp * 20 - wu * 12 + fo * 18 + laugh * Math.abs(cyc(t, D, 9)) * 6, crouch: dp * 10 + fo * 4, lift: laugh * Math.abs(cyc(t, D, 9)) * 3,
      nh: [8 + dp * 14 - wu * 22 + fo * 14, -38 + dp * 22 - wu * 26 + fo * 6], fh: [-6 + wu * 18 + fo * 4 + laugh * 10, -40 - wu * 4 + laugh * 14], eyes: wu > 0.5 && tt > 2 ? 'angry' : laugh > 0.4 ? 'happy' : 'open', mouth: laugh > 0.4 ? 'open' : wu > 0.5 ? 'grit' : 'smile' }
    if (laugh > 0) pose.nh = [lerp(pose.nh[0], 6, laugh), lerp(pose.nh[1], -26, laugh)]
    // rival: idle, ducks the first one with hands on head, stands up laughing and pointing, gets soaked, shivers, shakes off
    const duck = sm(1.0, 1.15, t) * (1 - sm(1.45, 1.65, t)), mock = sm(1.75, 1.95, t) * (1 - sm(HIT, HIT + 0.02, t)), hitA = t - HIT, wet = sm(HIT, HIT + 0.05, t) * (1 - sm(4.6, 5.1, t))
    const shk = t > 4.3 && t < 4.75 ? Math.sin(seg(t, 4.3, 4.75) * TAU * 3) : 0, shiver = wet > 0.5 && t < 4.3 ? (f % 2) * 1 : 0, flinch = hitA > 0 && hitA < 0.4 ? 1 - seg(hitA, 0, 0.4) : 0
    const fpose = { ...REST, x: FX + shiver, face: -1, t: lt(x), crouch: duck * 14 + flinch * 4 + wet * 2, lean: -duck * 6 + mock * Math.abs(cyc(t, D, 10)) * 6 - flinch * 12 + wet * 8, tilt: shk * 20,
      nh: duck > 0.1 ? [6, -68] : mock > 0.1 ? [16, -40] : wet > 0.5 ? [8, -28] : [8, -38], fh: duck > 0.1 ? [-2, -70] : mock > 0.1 ? [-4, -30] : wet > 0.5 ? [-4, -30] : [-6, -40],
      eyes: duck > 0.3 || flinch > 0.3 || shk ? 'closed' : mock > 0.3 ? 'happy' : wet > 0.5 ? 'angry' : 'open', mouth: mock > 0.3 ? 'open' : flinch > 0.2 ? 'o' : wet > 0.5 ? 'frown' : 'flat' }
    const head = at(x, fpose, 'head', fs)
    // flights: a lob that sails over the ducked head onto the grass, then one onto the head
    const fly = (t0, t1, p0, p1, apex) => { const u = seg(tt, t0, t1); return u > 0 && u < 1 ? [lerp(p0[0], p1[0], u), lerp(p0[1], p1[1], u) - apex * 4 * u * (1 - u), u] : null }
    const MISS = 1.55, rel1 = [ax + 4, -66 * k], rel2 = [ax + 4, -66 * k], hitHead = at(x, { ...fpose, crouch: 0, lean: 6, tilt: 0 }, 'head', fs)
    const b1 = fly(0.87, MISS, rel1, [FX + 40, -3], 46), b2 = fly(2.77, HIT, rel2, [hitHead[0] + 2, hitHead[1] - 4], 34)
    hills(p)
    puddle(p, FX + 40, 13 * sm(MISS, MISS + 0.25, t) * (1 - sm(3.9, 4.8, t)))
    puddle(p, FX, 16 * sm(HIT + 0.1, HIT + 0.8, t) * (1 - sm(4.8, 5.35, t)))
    prop(p, g => bucket(g, ax + 18))
    x.shadow(ax, 0, 13 * k, pose.lift); hero(p, x, pose)
    x.shadow(FX, 0, 13 * fk)
    // the soaked rival: own pixels tinted wet with runnels streaming down them
    actor(p, fs, { t: lt(x), ...fpose }, wet > 0 ? (c, X, Y) => { const run = hash(X, Math.floor((Y - t * 50) / 3)) > 0.82; return run ? mix(c, RUN, 0.65 * wet) : mix(c, WET, 0.38 * wet) } : null)
    const hand = at(x, pose, 'nh'), held = (dp > 0.5 && t < 2) || (t > 0.4 && tt < 0.87) ? 0 : (t > 2.3 && tt < 2.77) ? 1 : -1
    prop(p, g => { if (held >= 0 || (t > 0.4 && tt < 0.87)) balloon(g, hand[0], hand[1] - 3, BAL[t > 2 ? 1 : 0]); for (const [b, R] of [[b1, BAL[0]], [b2, BAL[1]]]) if (b) balloon(g, b[0], b[1], R, Math.sin(b[2] * 30)) })
    splash(p, FX + 40, -3, t - MISS, { n: 22, size: 1.1, seed: 4 })
    splash(p, hitHead[0] + 2, hitHead[1] - 4, hitA, { n: 34, size: 1.6, seed: 9, spread: 2.4, up: -Math.PI / 2 })
    // the burst: a shell of water bursting round the head, then a sheet pouring down both sides of the body
    if (hitA > 0 && hitA < 0.2) { const r = 6 + hitA * 90, hx = hitHead[0] + 2, hy = hitHead[1] - 2; for (let i = 0; i < 28; i++) { const an = Math.PI + i / 27 * Math.PI, w = (i + f) % 3 ? AQUA[4] : W; p.px(hx + Math.cos(an) * r, hy + Math.sin(an) * r * 0.8, w); p.px(hx + Math.cos(an) * (r - 1), hy + Math.sin(an) * (r - 1) * 0.8, AQUA[3]) } }
    if (hitA > 0.03 && hitA < 0.55) { const u = seg(hitA, 0.03, 0.55), top = hitHead[1] + u * u * 60, bot = Math.min(-1, hitHead[1] + 4 + hitA * 320); for (const d of [-1, 1]) for (let j = 0; j < 3; j++) { const sx = hitHead[0] + 2 + d * (7 + j * 2) * fk + d * u * 4; if (bot > top) { p.line(sx, top + j * 3, sx, bot - j * 4, j ? AQUA[4] : AQUA[5]); p.px(sx, bot - j * 4, W) } } }
    // rubber shreds, drips off chin and hands, the wet-dog shake spray
    for (let i = 0; i < 4; i++) { const a = hitA, R = rng(40 + i); if (a > 0 && a < 0.7) { const vx = R.range(-90, 90), vy = R.range(-160, -60), qx = hitHead[0] + vx * a, qy = Math.min(-1, hitHead[1] + vy * a + 400 * a * a); p.rect(qx, qy, 2, 1, BAL[1][3]); p.px(qx, qy + 1, BAL[1][1]) } }
    if (wet > 0.4 && t < 4.3) for (const [j, key] of [[0, 'nh'], [1, 'fh'], [2, 'head'], [3, 'hip']]) { const q = at(x, fpose, key, fs), a = wrapT(t + j * 0.13, 0.42), sx = q[0] + (key === 'head' ? -4 : 0), sy = q[1] + (key === 'head' ? 8 * fk : 2); const y = sy + 300 * a * a; if (y < 0) { p.px(sx, y, AQUA[5]); p.px(sx, y + 1, AQUA[3]) } else p.rect(sx - 1, -1, 3, 1, AQUA[4]) }
    if (shk) for (let i = 0; i < 26; i++) { const R = rng(300 + i), an = R.range(0, TAU), a = wrapT(t * 6 + R.next(), 1) * 0.16 * 1, r = 8 + a * 220; const px = head[0] + Math.cos(an) * r, py = head[1] + 12 * fk + Math.sin(an) * r * 0.7; p.line(px, py, px - Math.cos(an) * 3, py - Math.sin(an) * 2, AQUA[4]); p.px(px, py, W) }
    if (hitA > 0.05 && hitA < 0.8) p.text('SPLOOSH!', FX - 6, -96 - seg(hitA, 0.05, 0.25) * 4, C('#bfe8ff'), { align: 'center', scale: 1, outline: C('#12386a') })
  },
}
