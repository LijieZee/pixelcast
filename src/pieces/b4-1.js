// Batch 4, part 1: grapple hook, rope swing, skateboard, jetpack; parry, dagger flurry, hammer launch, throw; quickdraw, snowballs.
// Props are drawn into grids and wrapped in the cast's per-side outline; light from the top-left; soft light only additive.
import { C, W, track, hitstop, impact, dust, smear, pop, sm, seg, ease, clamp, lerp, TAU, P, rng, sparkle, FIRE_RAMP } from './_fx.js'
import { Grid, firePuff } from '../vendor/pixelfx/critters-lib.js'
import { mix } from '../vendor/pixelfx/index.js'
import { ramp, s3, block, ball, limb, capsule, outlineFn, INK } from '../cast/kit.js'
import { joints, POSE, drawCharacter, character } from '../cast/index.js'
import { stride } from './movement.js'

const STAGE = { size: [256, 160], origin: [128, 140], fps: 30, loop: true }
const TALL = { size: [256, 160], origin: [128, 150], fps: 30, loop: true }
const HUMANOID = ['S', 'M', 'L'], SM = ['S', 'M']
const WOOD = ramp(['#22120a', '#42240f', '#64381a', '#8a5226', '#b07434', '#d49a52'])
const IRON = ramp(['#121018', '#22202c', '#363442', '#52505f', '#767688', '#a6a8b8'])
const STEEL = ramp(['#0f121c', '#1f2433', '#353d52', '#556078', '#7f8ba3', '#b8c3d6', '#f2f6ff'])
const GOLD = ramp(['#5a2a10', '#a8601a', '#e8a01a', '#ffd23a', '#fff0a0', '#ffffff'])
const RED = ramp(['#3a0608', '#7a1014', '#b8221e', '#e84a36', '#ff8a6a', '#ffd0c0'])
const TEAL = ramp(['#06222a', '#0e4450', '#16707a', '#2aa0a0', '#6ad8c8', '#c8fff0'])
const ROCK = ramp(['#1e1814', '#3a2e26', '#5a4a3c', '#7e6a56', '#a48e74', '#c8b498'])
const SNOW = ramp(['#24305a', '#3e5490', '#6a88c4', '#9ab8e4', '#cce0f6', '#f4faff'])
const ROPE = ramp(['#3a2410', '#6a4a24', '#9a7440', '#c8a468', '#ecd49a'])
const COPPER = ramp(['#3a1a0a', '#6a3418', '#a8582a', '#d8884a', '#f8c08a', '#fff0d8'])
const SMK = ['#1c1820', '#2c2832', '#433d4a', '#5e5666', '#7e7686'].map(C)
const LASER = ['#ffffff', '#ffe0e8', '#ff7a8a', '#e81a3a', '#7a0a1c'].map(C)
const SOFTOL = mix(INK, C('#6a5a7a'), 0.45)
const hash = (a, b = 0) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
const REST = { nf: [6, 0], ff: [-6, 0], nh: [8, -38], fh: [-6, -40], lean: 0, crouch: 0, tilt: 0, eyes: 'open', mouth: 'smile' }
const GUARD = { nh: [12, -44], fh: [3, -47], nf: [9, 0], ff: [-9, 0], lean: 6, crouch: 0, tilt: 0, eyes: 'open', mouth: 'flat', look: [0.6, 0] }

// ---------- helpers
// Secondary-motion clock (tails, capes) that repeats with the loop, and a whole number of breaths per loop.
const lt = x => 8 * Math.sin((TAU * x.t) / x.D)
const breath = (t, D, n = 0) => Math.sin(t * TAU * (n || Math.max(1, Math.round(6 * D / TAU))) / D)
// World position of a joint of a character in a pose.
function at(x, pose, key, spec = x.spec) { const Q = { ...POSE, ...pose }, q = joints(spec, Q)[key]; return [Q.x + (Q.face < 0 ? -1 : 1) * q[0], Q.y - Q.lift + q[1]] }
// The pose moved so that joint `key` lands on world point w.
function pin(x, pose, key, w, spec = x.spec) { const q = at(x, { ...pose, x: 0, lift: 0 }, key, spec); return { ...pose, x: w[0] - q[0], lift: q[1] - w[1] } }
// The cast without its own weapon (the thing in hand is this piece's prop); the rival likewise.
const bare = (p, x, pose, back = true) => { const s = { ...x.spec, weapon: null }; if (!back) s.back = null; drawCharacter(p, s, { t: lt(x), ...pose }) }
const foeSpec = x => character(x.foeId, x.palette)
const rival = (p, x, pose) => drawCharacter(p, { ...foeSpec(x), weapon: null }, { t: lt(x), face: -1, ...pose })
const IDLE_FOE = (t, D) => { const b = breath(t, D, 2); return { nh: [8, -40], fh: [-6, -42], nf: [7, 0], ff: [-7, 0], lean: 2 + b * 1.5, crouch: b * 0.8, lift: 0, tilt: 0, flash: 0, eyes: 'open', mouth: 'flat' } }
function settle(fx, t, D, w) { if (w <= 0) return fx; const o = { ...fx }, id = IDLE_FOE(t, D); for (const k in id) { const a = fx[k] ?? id[k], b = id[k]; o[k] = typeof b === 'number' ? lerp(a, b, w) : Array.isArray(b) ? [lerp(a[0], b[0], w), lerp(a[1], b[1], w)] : w < 0.5 ? a : b } return o }
// A stage-wide grid: draw a prop into it, wrap it in the outline, put it down.
function prop(p, fn) { const g = new Grid(-132, -158, 264, 184); fn(g); g.outline(outlineFn(SOFTOL)); g.draw(p, 1) }
const slab = (g, cx, cy, rx, ry, R, n = 6, b = R.length - 1.6) => block(g, cx, cy, rx, ry, n, (u, v) => s3(R, b - u * 0.9 - v * 1.3))
// A painter turned by ang about (cx, cy); each source cell is written as four sub-samples so a turn leaves no holes.
const SUB = [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]]
function rot(p, cx, cy, ang) {
  ang = ((ang % TAU) + TAU) % TAU; if (ang < 0.01 || ang > TAU - 0.01) return p
  const q = Object.create(p), c = Math.cos(ang), s = Math.sin(ang)
  q.dot = (X, Y, col, a = 1) => { const fx = Math.floor(X), fy = Math.floor(Y); for (const [ox, oy] of SUB) { const u = fx + ox - cx, v = fy + oy - cy; p.dot(cx + u * c - v * s, cy + u * s + v * c, col, a) } }
  q.px = (X, Y, col) => q.dot(X, Y, col, 1)
  return q
}
// Solid smoke puff lit top-left.
function puff(p, x, y, r, R = SMK) { if (r < 0.8) return; p.circle(x, y, r, R[1]); p.circle(x - r * 0.2, y - r * 0.25, r * 0.74, R[2]); if (r > 2.5) p.circle(x - r * 0.38, y - r * 0.42, r * 0.36, R[3]) }
const SNOWPUFF = [SNOW[1], SNOW[3], SNOW[4], SNOW[5]]
// A rope from a to b sagging by sag px: dark under-strand, lit top strand, twist marks.
function rope(p, a, b, sag = 0) {
  const n = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2)), pts = []
  for (let i = 0; i <= n; i++) { const u = i / n; pts.push([lerp(a[0], b[0], u), lerp(a[1], b[1], u) + sag * 4 * u * (1 - u)]) }
  for (let i = 1; i < pts.length; i++) { const [q, r] = [pts[i - 1], pts[i]]; p.line(q[0] + 1, q[1] + 1, r[0] + 1, r[1] + 1, INK); p.line(q[0], q[1], r[0], r[1], i % 3 ? ROPE[3] : ROPE[1]) }
  return pts
}
// Wooden crate: planks lit top-left, a cross brace and nail heads.
function crate(g, cx, by, w, h) {
  slab(g, cx, by - h / 2, w / 2, h / 2, WOOD, 8)
  for (let i = 1; i < 3; i++) for (let x = cx - w / 2 + 2; x < cx + w / 2 - 2; x++) g.set(x, by - (h * i) / 3, WOOD[1])
  for (let q = 0; q <= 1; q += 0.02) { const xx = lerp(cx - w / 2 + 3, cx + w / 2 - 3, q), yy = lerp(by - 3, by - h + 3, q); g.set(xx, yy, WOOD[4]); g.set(xx + 1, yy, WOOD[2]) }
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.set(cx + dx * (w / 2 - 2), by - h / 2 + dy * (h / 2 - 2), IRON[4]) }
}
// Wooden barrel with iron hoops.
function barrel(g, cx, by, rx, h) {
  block(g, cx, by - h / 2, rx, h / 2, 3, (u, v) => s3(WOOD, 4.4 - u * 1.4 - Math.abs(v) * 0.6 - (Math.abs(u) > 0.92 ? 1 : 0) - ((Math.floor((u + 1) * 4) % 2) ? 0.4 : 0)))
  for (const f of [0.18, 0.82]) for (let x = cx - rx + 1; x < cx + rx; x++) { const u = (x - cx) / rx; g.set(x, by - h * f, s3(IRON, 4.5 - u * 1.5)); g.set(x, by - h * f + 1, IRON[1]) }
  block(g, cx, by - h + 1, rx - 1, 2, 2, (u) => s3(WOOD, 4.6 - u))
}
// One-handed sword at hand h along angle a.
function sword(g, h, a, L = 22) {
  const c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c
  capsule(g, h[0] + c * 3, h[1] + s * 3, h[0] + c * L, h[1] + s * L, 1.9, 0.7, (u, q, d) => s3(STEEL, 5.6 - q * 2.6 - d * 1.4))
  limb(g, [h[0] + c * 2 + nx * 4, h[1] + s * 2 + ny * 4], [h[0] + c * 2 - nx * 4, h[1] + s * 2 - ny * 4], 1.2, 1.2, GOLD)
  limb(g, [h[0] - c * 4, h[1] - s * 4], [h[0] + c, h[1] + s], 1.3, 1.3, WOOD); ball(g, h[0] - c * 5, h[1] - s * 5, 1.6, 1.6, GOLD)
  return [h[0] + c * L, h[1] + s * L]
}
const dagger = (g, h, a) => sword(g, h, a, 11)
// Angle of a blade held in local pose terms (as if facing right) seen on screen.
const wa = (a, face) => (face < 0 ? Math.PI - a : a)
// A ring of dizzy stars over a head.
function dizzy(p, hx, hy, t, r = 11) { for (let i = 0; i < 4; i++) { const an = t * 7 + (i / 4) * TAU, sx = hx + Math.cos(an) * r, sy = hy + Math.sin(an) * 3.5; p.circle(sx, sy, 1.6, INK); p.circle(sx, sy, 1, C('#ffe066')); p.px(sx - 1, sy - 1, W) } }
// Rock cliff block with a grass lip: banded strata, lit top-left edge.
function cliff(g, x0, x1, top, bot, R = ROCK) {
  for (let y = top; y < bot; y++) { const e0 = x0 + Math.round(Math.sin(y * 0.4) * 1.5), e1 = x1 + Math.round(Math.sin(y * 0.33 + 2) * 1.5), b = (y - top) % 9
    for (let x = e0; x < e1; x++) g.set(x, y, x < e0 + 2 ? R[4] : x > e1 - 3 ? R[1] : b === 2 ? R[4] : b === 3 ? R[1] : hash(x >> 2, y >> 1) > 0.85 ? R[2] : R[3]) }
  for (let x = x0 - 1; x < x1 + 1; x++) { g.set(x, top - 1, C('#5aa83a')); g.set(x, top, C('#3a8a32')); if (hash(x, 3) > 0.5) g.set(x, top - 2, C('#7ad05a')) }
}

// ---------- movement
// A grapple launcher in the hand, barrel along a.
function launcher(g, h, a) {
  const c = Math.cos(a), s = Math.sin(a)
  capsule(g, h[0] - c * 2, h[1] - s * 2, h[0] + c * 6, h[1] + s * 6, 2.3, 2, (u, q, d) => s3(u > 0.75 ? IRON : RED, 4.6 - q * 2 - d))
  limb(g, [h[0] + c * 1 + 2, h[1] + s * 1 + 3], [h[0] + 1, h[1] + 5], 1.2, 1.2, IRON)
  return [h[0] + c * 8, h[1] + s * 8]
}
function hook(g, x, y, a) {
  const c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c
  limb(g, [x - c * 4, y - s * 4], [x + c * 2, y + s * 2], 1.4, 1.2, STEEL)
  for (const sd of [-1, 1]) limb(g, [x + c * 2, y + s * 2], [x + c * 1 + nx * sd * 5 - c * 3, y + s * 1 + ny * sd * 5 - s * 3], 1.1, 0.7, STEEL)
}
const HANG = { ...REST, nh: [8, -86], fh: [4, -84], nf: [5, -3], ff: [-5, -1], mouth: 'open', eyes: 'happy' }
export const grappleHook = {
  id: 'movement/grapple-hook', name: 'Grapple hook', ...TALL, duration: 4.0, scene: 'wall',
  desc: 'Fires a hook at the beam overhead, zips up the line, swings across and lets go onto the scaffold, then hops down and jogs back.',
  tags: ['grapple', 'hook', 'swing', 'zip', 'platformer'],
  cast: { default: 'fox-courier', rigs: HUMANOID },
  draw(p, t, x) {
    const AN = [6, -131], X0 = -84, PX = 60, PT = -42, L = 46, k = x.k
    // scaffold: deck, posts, the beam cantilevered over the yard with a brace
    prop(p, g => {
      for (const bx of [66, 120]) slab(g, bx, -69, 2.5, 69, WOOD, 8, 3.6)
      for (const [x0, x1] of [[68, 118], [118, 68]]) for (let q = 0; q <= 1; q += 0.01) { const bx = lerp(x0, x1, q), by = lerp(PT + 7, -2, q); g.set(bx, by, WOOD[3]); g.set(bx, by + 1, WOOD[1]) }
      slab(g, 93, PT + 3, 35, 3, WOOD, 8); for (let xx = 60; xx < 128; xx += 9) g.set(xx, PT + 2, WOOD[1]); slab(g, 54, -135, 80, 4, WOOD, 8)
      for (let q = 0; q <= 1; q += 0.01) { const bx = lerp(64, 30, q), by = lerp(-96, -131, q); g.set(bx, by, WOOD[4]); g.set(bx, by + 1, WOOD[2]); g.set(bx + 1, by + 1, WOOD[1]) }
      ball(g, AN[0], AN[1] + 1, 2.2, 2.2, IRON)
      crate(g, 108, PT, 16, 14)
    })
    const FIRE = 0.5, CLANK = 0.72, Z0 = 0.86, Z1 = 1.2, REL = 1.72, LAND = 2.04, HOP = [2.5, 2.82], RUN = [2.86, 3.66]
    const AIM = { ...REST, crouch: 3, lean: -4, nh: [16, -64], fh: [4, -44], eyes: 'angry', mouth: 'flat', x: X0, face: 1 }
    const hand0 = at(x, AIM, 'nh'), dx = hand0[0] - AN[0], dy = hand0[1] - AN[1], th0 = Math.atan2(dx, dy), D0 = Math.hypot(dx, dy), TH1 = 0.92
    let pose, hand = null, ang = 0, face = 1, rl = D0, th = th0
    if (t < FIRE + 0.05) pose = track(t, [[0, { ...REST, x: X0, nh: [10, -32] }], [0.3, { ...REST, x: X0, nh: [10, -32] }], [FIRE, AIM]])
    else if (t < Z0) pose = { ...AIM, crouch: t > CLANK ? 6 : 3, lean: t > CLANK ? -8 : -4 }
    else if (t < REL) {
      if (t < Z1) { const u = ease.inQuad(seg(t, Z0, Z1)); rl = lerp(D0, L, u) } else { rl = L; th = lerp(th0, TH1, ease.inOutSine(seg(t, Z1, REL))) }
      hand = [AN[0] + Math.sin(th) * rl, AN[1] + Math.cos(th) * rl]; ang = -th
      const swing = t > Z1 ? Math.sin(seg(t, Z1, REL) * Math.PI) : 0
      pose = pin(x, { ...HANG, face: 1, nf: [5 + swing * 6, -3], ff: [-5 - swing * 4, -6 * swing - 1] }, 'nh', hand)
    } else if (t < LAND) {
      const rp = pin(x, { ...HANG, face: 1 }, 'nh', [AN[0] + Math.sin(TH1) * L, AN[1] + Math.cos(TH1) * L]), u = seg(t, REL, LAND)
      pose = { ...REST, nf: [8, -10], ff: [-4, -14], nh: [24, -58], fh: [-10, -62], crouch: 2, mouth: 'open', eyes: 'happy', face: 1, x: lerp(rp.x, 84, u), lift: lerp(rp.lift, -PT, ease.inQuad(u)) + 18 * Math.sin(u * Math.PI) }
      ang = -TH1 * (1 - ease.outCubic(clamp(u * 1.6)))
    } else if (t < HOP[0]) pose = track(t, [[LAND, { ...REST, crouch: 10, lean: 12, nh: [14, -30], fh: [-2, -32], x: 84, lift: -PT }], [2.2, { ...REST, x: 84, lift: -PT }], [2.32, { ...REST, x: 84, lift: -PT, nh: [12, -82], eyes: 'happy', mouth: 'open' }], [HOP[0], { ...REST, x: 84, lift: -PT, crouch: 6 }]])
    else if (t < RUN[0]) { const u = seg(t, HOP[0], HOP[1]); face = -1; pose = { ...REST, nf: [6, -6], ff: [-6, -4], nh: [12, -56], fh: [-8, -54], x: lerp(84, 44, u), lift: lerp(-PT, 0, ease.inQuad(u)) + 14 * Math.sin(u * Math.PI) * (1 - u), crouch: t > HOP[1] ? 8 : 0 } }
    else if (t < RUN[1]) { const u = seg(t, RUN[0], RUN[1]); face = -1; pose = { ...REST, ...stride((u * 3) % 1), x: lerp(44, X0, u), nh: [10, -36] } }
    else { pose = track(t, [[RUN[1], { ...REST, x: X0, crouch: 4, nh: [10, -32] }], [3.85, { ...REST, x: X0, nh: [10, -32] }]]); face = t < 3.8 ? -1 : 1 }
    pose = { ...pose, face }
    const ground = pose.x > PX ? PT : 0
    x.shadow(pose.x, ground, 12 * k, (pose.lift ?? 0) + ground)
    // the hook: flies out, bites the beam, holds, then pops free and reels back home
    const gun = hand ?? at(x, pose, 'nh'), aimA = Math.atan2(AN[1] - gun[1], AN[0] - gun[0])
    const muzzle = [gun[0] + Math.cos(aimA) * 8, gun[1] + Math.sin(aimA) * 8]
    let hk = null
    if (t > FIRE && t < CLANK) { const u = ease.outCubic(seg(t, FIRE, CLANK)); hk = [lerp(muzzle[0], AN[0], u), lerp(muzzle[1], AN[1] + 2, u)] }
    else if (t >= CLANK && t < 2.24) hk = [AN[0], AN[1] + 2]
    else if (t >= 2.24 && t < 2.44) { const u = ease.inQuad(seg(t, 2.24, 2.44)); hk = [lerp(AN[0], muzzle[0], u), lerp(AN[1] + 2, muzzle[1], u)] }
    const sag = t < CLANK ? 6 * (1 - seg(t, FIRE, CLANK)) : t < Z0 ? 0 : t > REL && t < 2.24 ? 10 * sm(REL, 1.9, t) : 0
    if (hk) rope(p, muzzle, hk, sag)
    if (t > Z0 && t < REL) { const pv = rot(p, hand[0], hand[1], ang); bare(pv, x, pose) ; prop(pv, g => launcher(g, hand, -Math.PI / 2 - 0.05)) }
    else { const hb = at(x, pose, 'hip'), pv = rot(p, hb[0], hb[1], ang); bare(pv, x, pose); prop(pv, g => launcher(g, at(x, pose, 'nh'), t < 2.6 ? aimA : (face > 0 ? 0.3 : Math.PI - 0.3))) }
    if (hk) prop(p, g => hook(g, hk[0], hk[1], t < CLANK ? aimA : t < 2.24 ? -Math.PI / 2 : aimA + Math.PI))
    if (t > FIRE && t < FIRE + 0.1) { p.glow(muzzle[0], muzzle[1], 14, C('#fff0b4'), 0.7); puff(p, muzzle[0] + 3, muzzle[1] - 2, 3 * (1 - seg(t, FIRE, FIRE + 0.1))) }
    impact(p, x.sw, AN[0], AN[1] + 2, t - CLANK, { size: 0.5, n: 8, seed: 3 })
    pop(p, 'CLANK', AN[0] - 30, AN[1] + 18, t - CLANK, C('#ffe066'))
    if (t > Z0 && t < Z1) smear(p, [[hand[0] - 18 * Math.sin(-th0), hand[1] + 36], [hand[0] - 4, hand[1] + 30]], W, 0.5)
    if (t > Z1 && t < REL) for (let i = 0; i < 3; i++) { const v = (i + 1) * 0.12, tb = th - v * 1.2 * (TH1 - th0) / 0.52 * 0.3; p.px(AN[0] + Math.sin(tb) * (L + 64), AN[1] + Math.cos(tb) * (L + 64), i ? C('#fff0c8') : W) }
    dust(p, 84, PT, t - LAND, { n: 7, seed: 5 }); dust(p, 44, 0, t - HOP[1], { n: 6, seed: 6 })
    for (let i = 0; i < 4; i++) { const a0 = RUN[0] + i * 0.2; dust(p, lerp(44, X0, seg(a0, RUN[0], RUN[1])) + 6, 0, t - a0, { n: 2, dir: 1, size: 0.6, seed: 20 + i }) }
  },
}

export const ropeSwing = {
  id: 'movement/rope-swing', name: 'Rope swing', ...TALL, duration: 3.0, scene: 'meadow',
  desc: 'Runs at a chasm, leaps for a rope hanging from a branch, swings across the gap and lets go onto the far ledge, then runs on.',
  tags: ['rope', 'swing', 'jump', 'gap', 'platformer'],
  cast: { default: 'brawler', rigs: HUMANOID },
  draw(p, t, x) {
    const PV = [6, -140], RL = 58, G = 46, TOP = -34, k = x.k, JMP = 0.52, GRAB = 0.78, REL = 1.36, LAND = 1.66, TH1 = 0.92
    // the free rope: settles, is ridden, then swings back and settles again before the loop ends
    const tail = a => TH1 * 0.9 * Math.exp(-1.4 * a) * Math.cos(5.2 * a) * (1 - sm(1.0, 1.62, a))
    let th = 0.03 * breath(t, x.D, 1)
    if (t > GRAB && t < REL) th = TH1 * ease.outSine(seg(t, GRAB, REL)) - 0.08 * Math.sin(seg(t, GRAB, GRAB + 0.2) * Math.PI)
    else if (t >= REL) th = tail(t - REL) + 0.03 * breath(t, x.D, 1)
    // chasm walls, depths and the overhanging branch
    prop(p, g => {
      for (let y = TOP; y < 12; y++) for (let xx = -48; xx < 52; xx++) { const d = y - TOP + hash(xx >> 2, 7) * 6, sp = hash(xx >> 1, y >> 1) > 0.8
        g.set(xx, y, d > 34 ? SMK[0] : d > 22 ? (sp ? C('#241c22') : C('#16121a')) : d > 10 ? (sp ? ROCK[1] : C('#241c1c')) : (sp ? ROCK[2] : ROCK[1])) }
      for (const [vx, vl] of [[-42, 18], [-37, 11], [46, 14]]) for (let y = 0; y < vl; y++) g.set(vx + Math.round(Math.sin(y * 0.5) * 1), TOP + y, y % 4 === 1 ? C('#7ad05a') : C('#3a8a32'))
      cliff(g, -134, -44, TOP, 12); cliff(g, 48, 134, TOP, 12)
      for (let q = 0; q <= 1; q += 0.004) { const bx = lerp(-134, 26, q), by = -150 + 12 * q - 6 * Math.sin(q * Math.PI), r = lerp(5, 2, q); block(g, bx, by, r, r, 2, (u, v) => s3(WOOD, 4.5 - u - v * 1.4)) }
      for (const [lx, ly, r] of [[-120, -150, 12], [-96, -148, 10], [-70, -147, 9], [-46, -146, 8], [-20, -144, 7], [16, -144, 6]]) block(g, lx, ly, r, r * 0.6, 2, (u, v) => s3(ramp(['#143a14', '#2a6a22', '#4a9a32', '#7ac84a', '#b8f07a']), 4.6 - u * 1.2 - v * 1.6 - (hash(Math.floor(u * 5), Math.floor(v * 4)) > 0.7 ? 1 : 0)))
      ball(g, PV[0], PV[1] + 1, 2, 2, ROPE)
    })
    const end = [PV[0] + Math.sin(th) * RL, PV[1] + Math.cos(th) * RL], hand = [PV[0] + Math.sin(th) * G, PV[1] + Math.cos(th) * G]
    rope(p, PV, end); prop(p, g => ball(g, end[0], end[1], 2.2, 2.6, ROPE))
    let pose, ang = 0, pivot = null
    const HANG2 = { ...REST, nh: [3, -76], fh: [-1, -73], face: 1 }
    if (t < JMP) { const u = t / JMP; pose = { ...REST, ...stride((u * 2.6) % 1), x: lerp(-150, -50, u), lift: -TOP, face: 1, mouth: 'smile' } }
    else if (t < GRAB) { const u = seg(t, JMP, GRAB), gp = pin(x, HANG2, 'nh', hand); pose = { ...REST, nf: [8, -8], ff: [-8, -12], nh: [16, -70], fh: [6, -68], face: 1, mouth: 'open', x: lerp(-50, gp.x, u), lift: lerp(-TOP, gp.lift, ease.outQuad(u)) + 10 * Math.sin(u * Math.PI) } }
    else if (t < REL) { const sw = Math.sin(seg(t, GRAB, REL) * Math.PI); pose = pin(x, { ...HANG2, nf: [6 + sw * 8, -4 - sw * 4], ff: [-4 + sw * 4, -8 - sw * 2], mouth: 'open', eyes: 'happy' }, 'nh', hand); ang = -th; pivot = hand }
    else if (t < LAND) { const u = seg(t, REL, LAND), rp = pin(x, HANG2, 'nh', [PV[0] + Math.sin(TH1) * G, PV[1] + Math.cos(TH1) * G]); pose = { ...REST, nf: [10, -10], ff: [-2, -12], nh: [18, -62], fh: [-12, -60], face: 1, mouth: 'open', eyes: 'happy', x: lerp(rp.x, 80, u), lift: lerp(rp.lift, -TOP, ease.inQuad(u)) + 16 * Math.sin(u * Math.PI) }; ang = -TH1 * (1 - ease.outCubic(clamp(u * 1.5))) }
    else if (t < 2.2) pose = track(t, [[LAND, { ...REST, crouch: 11, lean: 14, nh: [16, -28], fh: [0, -30], x: 80, lift: -TOP, face: 1 }], [1.86, { ...REST, x: 80, lift: -TOP, face: 1 }], [2.0, { ...REST, nh: [10, -84], fh: [-8, -82], eyes: 'happy', mouth: 'open', x: 80, lift: -TOP, face: 1 }], [2.2, { ...REST, x: 80, lift: -TOP, face: 1 }]])
    else { const u = seg(t, 2.2, 2.8); pose = { ...REST, ...stride((u * 2.2) % 1), x: lerp(80, 160, ease.inQuad(u)), lift: -TOP, face: 1 } }
    const onRope = t > GRAB && t < LAND, gnd = pose.x < -44 || pose.x > 48 ? TOP : null
    if (gnd !== null) x.shadow(pose.x, gnd, 12 * k, pose.lift + gnd)
    if (pivot) bare(rot(p, pivot[0], pivot[1], ang), x, pose)
    else { const hb = at(x, pose, 'hip'); bare(rot(p, hb[0], hb[1], ang), x, pose) }
    if (onRope && t < REL) { const pts = [[hand[0], hand[1]], [hand[0] + 2, hand[1] + 2]]; p.line(pts[0][0] + 1, pts[0][1], pts[1][0] + 1, pts[1][1], ROPE[3]) }
    if (t > GRAB && t < REL) for (let i = 1; i <= 3; i++) { const tb = th - i * 0.09; smear(p, [[PV[0] + Math.sin(tb) * (G + 50), PV[1] + Math.cos(tb) * (G + 50)], [PV[0] + Math.sin(tb) * (G + 34), PV[1] + Math.cos(tb) * (G + 34)]], W, 0.55) }
    for (let i = 0; i < 3; i++) { const R = rng(30 + i), a = t - REL - i * 0.05; if (a > 0 && a < 1.2) { const qx = 44 + R.range(-6, 6) + a * 10, qy = TOP + 230 * a * a; if (qy < 12) { p.circle(qx, qy, 1.5, INK); p.px(qx, qy, ROCK[3]) } } }
    dust(p, -50, TOP, t - JMP, { n: 6, dir: -1, seed: 2 }); dust(p, 80, TOP, t - LAND, { n: 8, seed: 3 })
    for (let i = 0; i < 5; i++) { const R = rng(60 + i), u = (t / x.D + R.next()) % 1; p.rect(-120 + u * 250, -110 + i * 16 + Math.sin(u * TAU * 2 + i) * 5, 2, 1, C('#7ac84a')) }
  },
}

// Skateboard: deck rolled about its long axis by roll, pitched by pitch.
function board(p, cx, cy, roll, pitch, spin) {
  prop(p, g => {
    const c = Math.cos(pitch), s = Math.sin(pitch), th = 2.2 + Math.abs(Math.sin(roll)) * 4, up = Math.cos(roll) >= 0
    for (let i = -14; i <= 14; i++) { const kick = Math.abs(i) > 11 ? (Math.abs(i) - 11) * 0.9 : 0, bx = cx + i * c, by = cy + i * s - kick
      for (let j = 0; j < Math.round(th); j++) g.set(bx, by - j, j === 0 ? (up ? RED[2] : C('#1a1820')) : j === Math.round(th) - 1 ? (up ? C('#2a2830') : RED[4]) : (up ? WOOD[4] : (i % 6 < 3 ? GOLD[3] : RED[3]))) }
    if (up || Math.abs(Math.sin(roll)) < 0.6) for (const w of [-9, 9]) { const wx = cx + w * c + (up ? 0 : 0), wy = cy + w * s + (up ? 2.5 : -th - 2.5); ball(g, wx, wy, 2.2, 2.2, ramp(['#4a3a20', '#a08850', '#e8d8a0', '#fff8e0'])); g.set(wx + Math.cos(spin) * 1.2, wy + Math.sin(spin) * 1.2, WOOD[1]) }
  })
}
export const skateboardTrick = {
  id: 'movement/skateboard-trick', name: 'Skateboard kickflip', ...STAGE, duration: 2.6, scene: 'plaza',
  desc: 'Rolls in on a skateboard, pops an ollie over a crate with a kickflip, lands it and rolls on out.',
  tags: ['skateboard', 'kickflip', 'ollie', 'trick', 'ride'],
  cast: { default: 'cat', rigs: HUMANOID },
  draw(p, t, x) {
    const D = x.D, V = 300 / D, bx = -150 + V * t, CX = 14, POP = (CX - 46 + 150) / V, AIR = 0.56, LAND = POP + AIR, k = x.k
    prop(p, g => { crate(g, CX, 0, 28, 22); crate(g, -96, 0, 16, 14); crate(g, -90, -14, 12, 10) })
    const u = seg(t, POP, LAND), inAir = t > POP && t < LAND, h = inAir ? 40 * 4 * u * (1 - u) : 0
    const flip = sm(0.12, 0.72, u) * TAU, pitch = t > POP - 0.06 && t < POP + 0.07 ? -0.35 * Math.sin(seg(t, POP - 0.06, POP + 0.07) * Math.PI) : inAir ? -0.12 * (1 - u * 2) : 0
    const sep = inAir ? 7 * Math.sin(clamp((u - 0.1) / 0.65) * Math.PI) : 0, bump = t > LAND && t < LAND + 0.18 ? Math.sin(seg(t, LAND, LAND + 0.18) * Math.PI) : 0
    const ride = breath(t, D, 3), push = t > 0.35 && t < 0.75 ? Math.sin(seg(t, 0.35, 0.75) * Math.PI) : 0
    let pose = { ...REST, nf: [9, 0], ff: [-8 - push * 10, push * 7], nh: [16, -46], fh: [-14, -48], crouch: 8 + ride * 0.8 + push * 3, lean: 10, mouth: 'smile', look: [1, 0] }
    if (t > POP - 0.12 && t < POP) pose = { ...pose, crouch: 12, lean: 14, nh: [16, -30], fh: [-8, -32] }
    if (inAir) pose = { ...pose, crouch: 6, lean: 6, nf: [8, -4 - sep], ff: [-7, -3 - sep * 0.6], nh: [18, -62], fh: [-16, -58], mouth: 'open', eyes: 'happy' }
    if (bump) pose = { ...pose, crouch: 4 + 10 * bump, lean: 12 }
    if (t > LAND + 0.25) pose = { ...pose, nh: [12, -76], fh: [-12, -46], eyes: 'happy', mouth: 'open' }
    const lift = 7 + h
    x.shadow(bx, 0, 16, h)
    board(p, bx, -5 - h, flip, pitch, t * V / 2.2)
    bare(p, x, { ...pose, x: bx, lift, face: 1 })
    for (let i = 1; i <= 3; i++) p.line(bx - 22 - i * 7, -14 - i * 7, bx - 34 - i * 10, -14 - i * 7, W, 0.4)
    if (inAir && u > 0.1 && u < 0.75) for (let q = 0; q < 6; q++) p.px(bx + 15 + Math.cos(flip - q * 0.4) * 3, -h - 4 + Math.sin(flip - q * 0.4) * 4, q < 2 ? W : C('#9ad0ff'))
    if (t > POP - 0.03 && t < POP + 0.12) { p.glow(bx - 13, -2, 10, C('#fff0b4'), 0.6); p.line(bx - 18, 0, bx - 24, -3, W) }
    impact(p, x.sw, bx, -1, t - LAND, { size: 0.55, n: 8, seed: 7, ramp: ['#ffffff', '#fff6c0', '#e8dcc8', '#c8b8a0', '#9a8a74'].map(C) })
    dust(p, bx, 0, t - LAND, { n: 7, dir: 1, seed: 4 }); dust(p, bx - 12, 0, t - POP, { n: 5, dir: -1, seed: 5 })
    pop(p, 'KICKFLIP!', CX - 18, -120, t - POP - 0.18, C('#9ad0ff'))
  },
}

// Twin-tank jetpack strapped behind the chest; the nozzle points for chest c.
const nozzles = (c, k) => [-3.4, 3.4].map(dx => [c[0] - 12 * k + dx * k, c[1] + 21 * k])
function jetpack(g, c, k) {
  const cx = c[0] - 12 * k, cy = c[1] + 8 * k
  block(g, cx, cy, 2.4 * k, 7 * k, 4, (u, v) => s3(IRON, 4.2 - u - v))
  for (const dx of [-3.4, 3.4]) { capsule(g, cx + dx * k, cy - 8 * k, cx + dx * k, cy + 8 * k, 3.4 * k, 3.4 * k, (u, q, d) => s3(COPPER, 4.6 - q * 2.4 - d * 1.2)); block(g, cx + dx * k, cy - 10 * k, 2.8 * k, 1.8 * k, 2, (u) => s3(RED, 4.4 - u)); block(g, cx + dx * k, cy + 2 * k, 3.4 * k, 0.8 * k, 2, (u) => s3(RED, 3.8 - u)) }
  for (const [nx, ny] of nozzles(c, k)) block(g, nx, ny - 1.5 * k, 2.6 * k, 2.4 * k, 2, (u, v) => s3(IRON, 3.8 - u + v * 0.5))
}
// A jet flame from a nozzle, length L, flickering by seed.
function jet(p, nx, ny, L, seed) {
  if (L < 1) return
  for (let i = 0; i < 7; i++) { const u = i / 6, r = (2.6 - u * 1.6) * (0.85 + 0.3 * hash(seed, i)), yy = ny + 2 + u * L, xx = nx + (hash(seed + 3, i) - 0.5) * u * 2; firePuff(p, xx, yy, 1 - u * 0.85, r * 1.5, i * 0.37, FIRE_RAMP) }
  p.ellipse(nx, ny + 3, 1.2, Math.max(1, L * 0.3), W); p.glow(nx, ny + L * 0.4, 8 + L, C('#ffb02c'), 0.45)
}
export const jetpackHover = {
  id: 'movement/jetpack-hover', name: 'Jetpack hover', ...STAGE, duration: 3.6, scene: 'night',
  desc: 'Fires up the jetpack with a sputter, lifts off the pad, hovers in a bobbing roar of flame and smoke, and sets back down.',
  tags: ['jetpack', 'hover', 'fly', 'flame', 'smoke', 'sci-fi'],
  cast: { default: 'astronaut', rigs: HUMANOID },
  shake: t => (t > 0.8 && t < 1.0 ? 1 : 0),
  draw(p, t, x) {
    const D = x.D, k = x.k, IG = 0.36, UP = [0.82, 1.3], DN = [2.42, 2.84], H = 52 / Math.max(1, k * k * k), f = Math.floor(t * 30)
    const sputter = t > IG && t < UP[0] ? (hash(f, 1) > 0.45 ? 0.35 : 0.08) : 0
    const thrust = Math.max(sputter, sm(UP[0] - 0.05, UP[0] + 0.05, t) * (1 - sm(DN[1], DN[1] + 0.12, t)))
    const bob = breath(t, D, 4) * 3 * sm(UP[1], UP[1] + 0.2, t) * (1 - sm(DN[0] - 0.2, DN[0], t))
    const lift = t < UP[0] ? 0 : t < UP[1] ? H * ease.outCubic(seg(t, UP[0], UP[1])) : t < DN[0] ? H + bob : t < DN[1] ? H * (1 - ease.inOutQuad(seg(t, DN[0], DN[1]))) : 0
    // launch pad: steel disc with hazard stripes and blinking lights
    prop(p, g => { block(g, 0, -1, 30, 4, 2, (u, v) => s3(IRON, 4.6 - u * 1.2 - v * 1.6)); for (let xx = -24; xx < 25; xx++) if (((xx + 40) >> 2) % 2) g.set(xx, -3, GOLD[3]); else g.set(xx, -3, INK)
      for (const sx of [-44, 44]) { slab(g, sx, -9, 2, 9, IRON, 6); ball(g, sx, -19, 2.2, 2.2, (Math.floor(t * 4) + (sx > 0 ? 1 : 0)) % 2 ? RED : IRON) } })
    for (const sx of [-44, 44]) if ((Math.floor(t * 4) + (sx > 0 ? 1 : 0)) % 2) p.glow(sx, -19, 12, C('#ff4a3a'), 0.5)
    const base = { ...REST, nh: [10, -36], fh: [-6, -38] }
    let pose = track(t, [[0, base], [IG, base], [IG + 0.1, { ...base, crouch: 6, lean: 6, mouth: 'grit', nh: [12, -32] }], [UP[0], { ...base, crouch: 8, lean: 8, mouth: 'grit' }],
      [UP[0] + 0.15, { ...REST, nf: [4, -2], ff: [-6, -4], nh: [16, -44], fh: [-12, -46], lean: 4, mouth: 'open', eyes: 'happy' }], [DN[0], { ...REST, nf: [4, -2], ff: [-6, -4], nh: [16, -44], fh: [-12, -46], lean: 4, mouth: 'open', eyes: 'happy' }],
      [DN[1] - 0.05, { ...REST, nf: [6, -1], ff: [-6, -2], nh: [14, -48], fh: [-10, -48] }], [DN[1] + 0.12, { ...base, crouch: 9, lean: 6 }], [3.4, base], [D, base]])
    if (t > UP[1] && t < DN[0]) { const s = breath(t, D, 4); pose = { ...pose, nf: [4 + s, -2 - s], ff: [-6 - s, -4 + s], lean: 4 + s * 2 } }
    pose = { ...pose, x: 0, lift, face: 1, thrust: 0 }
    x.shadow(0, 0, 14 * k, lift)
    const ch = at(x, pose, 'chest'), nz = nozzles(ch, k)
    // exhaust smoke: thin wisps trail down from the flames, then billow out along the pad
    for (let i = 0; i < 90; i++) {
      const b = IG + i * 0.03; if (b > DN[1] + 0.05) break
      if ((b < UP[0] && hash(Math.floor(b * 30), 1) <= 0.45) || hash(i, 7) > 0.85) continue
      const life = Math.min(1.1, D - 0.02 - b), a = t - b; if (a < 0 || a > life) continue
      const lb = b < UP[0] ? 0 : b < UP[1] ? H * ease.outCubic(seg(b, UP[0], UP[1])) : b < DN[0] ? H : H * (1 - ease.inOutQuad(seg(b, DN[0], DN[1])))
      const y0 = Math.min(-4, -lb - 18 * k + 18), fall = (-4 - y0) / 150, dir = i % 2 ? 1 : -1, u = a / life, ox = (i % 4 < 2 ? -15 : -8) * k
      if (a < fall) { const r = 1.2 + 2 * (a / Math.max(fall, 0.01)); puff(p, ox + Math.sin(a * 20 + i) * 1.5, y0 + a * 150, r * (1 - u)) }
      else { const g2 = a - fall; puff(p, ox + dir * g2 * (60 + 40 * hash(i, 3)), -4 - g2 * 12 - (i % 3) * 2, (3 + 7 * Math.sqrt(g2 / life)) * (1 - u * u)) }
    }
    if (thrust > 0.05) for (const [nx, ny] of nz) jet(p, nx, ny, thrust * (22 + 8 * hash(f, nx | 0)), f + (nx | 0))
    if (thrust > 0.5) p.glow(-6, -2, 30, C('#ff8a2a'), 0.35 * thrust * clamp(1 - lift / 90))
    prop(p, g => jetpack(g, ch, k))
    bare(p, x, pose, false)
    prop(p, g => { const s = at(x, pose, 'shN'); limb(g, [s[0] - 1, s[1] - 1], [ch[0] - 9 * k, ch[1] + 4 * k], 0.9, 0.9, IRON) })
    dust(p, 0, 0, t - UP[0], { n: 10, size: 1.2, seed: 2 }); dust(p, 0, 0, t - DN[1], { n: 9, seed: 3 })
    if (t > IG && t < UP[0]) for (let j = 0; j < 2; j++) if (hash(f, j + 4) > 0.6) { const [nx, ny] = nz[j]; p.px(nx + (hash(f, j) - 0.5) * 6, ny + 3 + hash(j, f) * 4, C('#ffe066')) }
  },
}

// ---------- melee
export const parryRiposte = {
  id: 'melee/parry-riposte', name: 'Parry and riposte', ...STAGE, duration: 3.0, scene: 'dojo',
  desc: 'The rival brings a sword down; a raised blade meets it in a burst of sparks, flicks it aside and answers with a lunging thrust.',
  tags: ['parry', 'block', 'riposte', 'sword', 'counter', 'combat'],
  cast: { default: 'pirate', rigs: HUMANOID }, foe: { default: 'skeleton-mage' },
  shake: t => (t > 0.72 && t < 0.8 ? 2 : t > 1.1 && t < 1.2 ? 2.5 : 0),
  draw(p, t, x) {
    const CL = 0.72, HIT = 1.1, tt = hitstop(hitstop(t, CL, 0.08), HIT - 0.08, 0.08), D = x.D, k = x.k, fs = foeSpec(x)
    const G0 = { ...GUARD, sa: -0.9 }
    const BLOCK = { ...GUARD, crouch: 6, lean: 2, nh: [12, -70], fh: [8, -66], sa: -0.18, mouth: 'grit', eyes: 'angry' }
    const SWEEP = { ...GUARD, crouch: 4, lean: -4, nh: [6, -78], fh: [-4, -60], sa: -2.0, mouth: 'grit', eyes: 'angry' }
    const LUNGE = { ...GUARD, crouch: 10, lean: 22, nf: [18, 0], ff: [-14, 0], nh: [32, -52], fh: [-14, -46], sa: 0.02, mouth: 'open', eyes: 'angry' }
    const ps = track(tt, [[0, G0], [0.5, G0], [CL - 0.04, BLOCK], [0.8, BLOCK], [0.92, SWEEP], [0.98, { ...SWEEP, sa: -1.4 }], [HIT - 0.08, LUNGE], [1.5, LUNGE], [1.9, { ...G0, crouch: 4 }], [2.4, G0], [D, G0]])
    const ax = -38 + 14 * sm(0.98, HIT - 0.08, tt) * (1 - sm(1.5, 2.2, tt))
    const { sa, ...pose } = ps; Object.assign(pose, { x: ax, face: 1 })
    // rival: wind-up, down-cut onto the block, flung open, run through, staggers and recovers
    const FG = { ...IDLE_FOE(t, D), nh: [12, -44], fh: [3, -47], lean: 6, sa: -0.9 }
    const WIND = { ...FG, crouch: 2, lean: -10, nh: [-2, -86], fh: [-6, -82], sa: -2.5, mouth: 'grit', eyes: 'angry' }
    const CUT = { ...FG, crouch: 6, lean: 16, nh: [18, -84], fh: [12, -80], nf: [12, 0], sa: 0.55, mouth: 'open', eyes: 'angry' }
    const OPEN = { ...FG, crouch: 0, lean: -20, nh: [-6, -84], fh: [-16, -50], nf: [6, 0], ff: [-12, 0], sa: -2.3, mouth: 'o', eyes: 'hurt' }
    const fp = track(tt, [[0, FG], [0.28, FG], [0.56, WIND], [CL - 0.02, CUT], [0.8, CUT], [0.94, OPEN], [HIT - 0.08, OPEN],
      [HIT + 0.06, { ...OPEN, lean: -26, crouch: 6, nh: [-4, -76], fh: [-14, -44], flash: 1 }], [1.5, { ...OPEN, lean: -16, crouch: 4, flash: 0 }], [2.3, FG], [D, FG]])
    const fx = 36 + 16 * sm(HIT - 0.08, 1.25, tt) * (1 - sm(1.6, 2.4, tt)), { sa: fa, ...fpose } = fp; Object.assign(fpose, { x: fx, face: -1, flash: t > HIT && t < HIT + 0.06 ? 1 : 0, eyes: tt > 0.9 && tt < 1.8 ? 'hurt' : fpose.eyes })
    x.shadow(fx, 0, 14); x.shadow(ax, 0, 14 * k)
    const fh = at(x, fpose, 'nh', fs)
    rival(p, x, fpose); prop(p, g => sword(g, fh, wa(fa, -1), 24))
    if (tt > 0.6 && tt < CL + 0.02) for (let q = 0; q < 16; q++) { const v = q / 16, an = wa(lerp(-2.4, fa, v), -1); p.px(fh[0] + Math.cos(an) * 24, fh[1] + Math.sin(an) * 24, v > 0.8 ? W : C('#c8d8f0')) }
    const h = at(x, pose, 'nh')
    bare(p, x, pose); const tip = (() => { let e; prop(p, g => { e = sword(g, h, sa, 24) }); return e })()
    if (tt > HIT - 0.14 && tt < HIT + 0.04) for (let i = 0; i < 4; i++) p.line(h[0] - 10 - i * 6, h[1] - 3 + i * 2, h[0] - 30 - i * 8, h[1] - 3 + i * 2, i % 2 ? C('#9ad0ff') : W, 0.6)
    if (tt > 0.86 && tt < 0.98) for (let q = 0; q < 14; q++) { const v = q / 14, an = lerp(-0.2, sa, v); p.px(h[0] + Math.cos(an) * 25, h[1] + Math.sin(an) * 25, v > 0.8 ? W : C('#ffe8a0')) }
    // the clash: sparks spray from where the blades meet
    const cp = [h[0] + Math.cos(-0.18) * 20, h[1] + Math.sin(-0.18) * 20 - 1]
    impact(p, x.sw, cp[0], cp[1], t - CL, { size: 0.9, n: 22, seed: 4, dir: 1 })
    for (let i = 0; i < 10; i++) { const R = rng(50 + i), a = t - CL, an = -Math.PI / 2 + R.range(-1.4, 1.4), v = R.range(40, 120); if (a > 0 && a < 0.4) { const sx = cp[0] + Math.cos(an) * v * a, sy = cp[1] + Math.sin(an) * v * a + 200 * a * a; p.line(sx, sy, sx - Math.cos(an) * 3, sy - Math.sin(an) * 3, i % 2 ? C('#ffe066') : W) } }
    pop(p, 'CLANG!', cp[0] - 34, cp[1] - 22, t - CL, C('#ffe066'))
    impact(p, x.sw, tip[0] - 2, tip[1], t - HIT, { size: 1.1, n: 16, seed: 9 })
    pop(p, 'COUNTER!', fx - 14, -112, t - HIT - 0.02, C('#ff8a3a'))
    dust(p, ax + 14, 0, t - HIT + 0.08, { n: 6, dir: 1, seed: 3 })
  },
}

export const daggerFlurry = {
  id: 'melee/dagger-flurry', name: 'Dagger flurry', ...STAGE, duration: 3.0, scene: 'dungeon',
  desc: 'A blur of twin-dagger stabs leaves afterimages and stacks of hits on the rival, then a back-flip out of reach and a twirl.',
  tags: ['dagger', 'flurry', 'combo', 'afterimage', 'backflip', 'combat'],
  cast: { default: 'fox-courier', rigs: HUMANOID }, foe: { default: 'orc' },
  shake: t => (t > 1.22 && t < 1.32 ? 2.5 : t > 0.5 && t < 1.2 && Math.floor(t * 24) % 2 ? 0.8 : 0),
  draw(p, t, x) {
    const D = x.D, k = x.k, fs = foeSpec(x), S0 = 0.5, N = 8, DT = 0.085, BIG = S0 + N * DT + 0.06, FL = [1.42, 1.9], A0 = 30 - 20 * fs.k - 26 * k, X2 = A0 - 58
    const tt = hitstop(t, BIG, 0.1)
    const stabAt = i => S0 + i * DT
    let pose, ang = 0, ax = A0, lift = 0, face = 1
    const READY = { ...GUARD, crouch: 6, lean: 12, nh: [12, -40], fh: [6, -44], mouth: 'grit', eyes: 'angry' }
    if (tt < S0) pose = track(tt, [[0, { ...GUARD, nh: [10, -40], fh: [4, -42] }], [0.3, { ...GUARD, nh: [10, -40], fh: [4, -42] }], [S0, READY]])
    else if (tt < BIG - 0.06) {
      const i = Math.floor((tt - S0) / DT), u = (tt - S0) / DT - i, ext = Math.sin(clamp(u * 1.6) * Math.PI * 0.5) * (1 - sm(0.6, 1, u)), y = -50 + (hash(i, 2) - 0.5) * 12
      const out = [34, y], back = [10, -42]
      pose = { ...READY, lean: 14 + ext * 6, nh: i % 2 ? [lerp(back[0], 14, ext * 0.3), back[1]] : [lerp(back[0], out[0], ext), lerp(back[1], out[1], ext)], fh: i % 2 ? [lerp(4, out[0] - 4, ext), lerp(-44, out[1] - 2, ext)] : [4, -44], nf: [12, 0], ff: [-10, 0] }
    } else if (tt < FL[0]) pose = track(tt, [[BIG - 0.06, { ...READY, crouch: 8, nh: [4, -70], fh: [0, -68], lean: 4 }], [BIG, { ...READY, crouch: 10, lean: 24, nh: [30, -36], fh: [26, -42], nf: [14, 0], mouth: 'open' }], [FL[0], { ...READY, crouch: 12, lean: 16, nh: [20, -36], fh: [14, -40] }]])
    else if (tt < FL[1]) { const u = seg(tt, FL[0], FL[1]); ax = lerp(A0, X2, ease.inOutSine(u)); lift = 46 * Math.sin(u * Math.PI); ang = -TAU * ease.inOutSine(clamp((u - 0.08) / 0.84)); pose = { ...REST, crouch: 8, lean: 10, nf: [8, -16], ff: [-2, -14], nh: [12, -40], fh: [4, -44], mouth: 'open', eyes: 'happy' } }
    else if (tt < 2.4) { ax = X2; pose = track(tt, [[FL[1], { ...READY, crouch: 12, lean: 16, nh: [16, -30], fh: [8, -32] }], [2.05, { ...GUARD, nh: [14, -46], fh: [-10, -46] }], [2.4, { ...GUARD, nh: [10, -40], fh: [4, -42], mouth: 'smile', eyes: 'happy' }]]) }
    else { const u = seg(tt, 2.4, 2.88); ax = lerp(X2, A0, ease.inOutSine(u)); pose = { ...GUARD, nh: [10, -40], fh: [4, -42], ...(u < 1 ? { ...stride(u * 2, false), lean: 5 } : {}), mouth: u < 0.8 ? 'smile' : 'flat' } }
    pose = { ...pose, x: ax, lift, face }
    // rival: shudders under every stab, flung back by the last, then shakes it off
    const last = Math.max(-9, ...Array.from({ length: N }, (_, i) => stabAt(i) + DT * 0.4).filter(h => t >= h)), big = t - BIG
    let fpose = { ...IDLE_FOE(t, D), x: 30 }
    if (last > 0 && big < 0) fpose = { ...fpose, x: 30 + (t - S0) * 6, flash: t - last < 0.04 ? 1 : 0, lean: -6 - 4 * Math.sin(t * 60), eyes: 'hurt', mouth: 'open', nh: [-2, -50], fh: [-10, -48] }
    if (big >= 0) { const push = 22 * ease.outCubic(clamp(big / 0.3)) * (1 - sm(0.9, 1.5, big)); fpose = settle({ ...fpose, x: 34 + push, flash: big < 0.06 ? 1 : 0, lean: -18 * (1 - sm(0.4, 1.0, big)), crouch: 4, eyes: big < 1 ? 'hurt' : 'open', mouth: 'open', nh: [-6, -54], fh: [-14, -50] }, t, D, sm(1.0, 1.5, big)); fpose.x = lerp(fpose.x, 30, sm(1.2, 1.6, big)) }
    x.shadow(fpose.x, 0, 17); rival(p, x, { ...fpose, face: -1 })
    if (big > 0.35 && big < 1.1) dizzy(p, fpose.x, at(x, { ...fpose, face: -1 }, 'head', fs)[1] - 14, t)
    x.shadow(ax, 0, 13 * k, lift)
    const hb = at(x, pose, 'hip'), pv = rot(p, hb[0], hb[1] - 6 * k, ang)
    const dA = tt > S0 && tt < BIG + 0.3 ? 0 : tt > FL[1] && tt < 2.1 ? t * 22 : -0.7
    prop(pv, g => dagger(g, at(x, pose, 'fh'), dA - 0.05))
    bare(pv, x, pose)
    prop(pv, g => dagger(g, at(x, pose, 'nh'), dA))
    // afterimages: the last few stabs linger as fading blue blades
    if (tt > S0 && tt < BIG + 0.15) for (let j = 1; j <= 4; j++) { const i = Math.floor((tt - S0) / DT) - j; if (i < 0 || i >= N) continue; const y = -50 + (hash(i, 2) - 0.5) * 12, sx = ax + 30 * k + 2, sy = y * k + 4 * k, col = [C('#e0f4ff'), C('#9ad0ff'), C('#4a8aff'), C('#2a3aa8')][j - 1]
      p.line(sx - 14, sy, sx + 10, sy, col); p.line(sx + 10, sy, sx + 13, sy, j === 1 ? W : col); p.line(sx - 24, sy + 1, sx - 14, sy + 1, col, 0.5) }
    for (let i = 0; i < N; i++) { const h0 = stabAt(i) + DT * 0.4, hy = (-50 + (hash(i, 2) - 0.5) * 12) * k; impact(p, x.sw, fpose.x - 12, hy + 4, t - h0, { size: 0.4, n: 4, seed: 10 + i }); }
    const hits = Array.from({ length: N }, (_, i) => stabAt(i) + DT * 0.4).filter(h => t >= h).length
    if (hits > 0 && big < 0) { const fresh = t - (stabAt(hits - 1) + DT * 0.4) < 0.04; p.text(hits + ' HIT' + (hits > 1 ? 'S' : ''), fpose.x - 18, -110 - (fresh ? 2 : 0), C(fresh ? '#ffffff' : '#ffe066'), { outline: INK }) }
    impact(p, x.sw, fpose.x - 12, -44 * k, big, { size: 1.2, n: 18, seed: 31 })
    pop(p, '9 HITS', fpose.x - 22, -116, big - 0.05, C('#9ad0ff'))
    if (tt > FL[0] && tt < FL[1]) { const u = seg(tt, FL[0], FL[1]); for (let q = 0; q < 18; q++) { const a = ang + q * 0.18 - Math.PI / 2, r = 26 * k; if (q / 18 < u * 1.2) p.px(hb[0] + Math.cos(a) * r, hb[1] - 6 * k + Math.sin(a) * r, q < 4 ? W : C('#b8d8ff')) } }
    dust(p, A0, 0, t - FL[0] - 0.1, { n: 6, dir: -1, seed: 2 }); dust(p, X2, 0, t - FL[1] - 0.1, { n: 7, seed: 3 })
  },
}

// Big two-faced mallet at the hand along a; returns the head centre.
function mallet(g, hand, a) {
  const c = Math.cos(a), s = Math.sin(a), top = [hand[0] + c * 24, hand[1] + s * 24], nx = -s, ny = c
  limb(g, [hand[0] - c * 6, hand[1] - s * 6], top, 1.7, 1.9, WOOD)
  capsule(g, top[0] - nx * 10, top[1] - ny * 10, top[0] + nx * 10, top[1] + ny * 10, 6.5, 6.5, (u, q, d) => (Math.abs(u - 0.18) < 0.06 || Math.abs(u - 0.82) < 0.06 ? s3(IRON, 4.6 - q * 2) : s3(WOOD, 5.4 - q * 2.2 - d * d)))
  return top
}
export const hammerLaunch = {
  id: 'melee/hammer-launch', name: 'Hammer launch', ...STAGE, duration: 4.0, scene: 'meadow',
  desc: 'Lines up like a golfer, winds the big mallet back and swings it through: the rival sails off over the hills and comes crashing back down, dizzy.',
  tags: ['hammer', 'golf', 'swing', 'launch', 'combat', 'comedy'],
  cast: { default: 'dwarf-smith', rigs: HUMANOID }, foe: { default: 'goblin-gunner' },
  shake: t => (t > 1.2 && t < 1.32 ? 3 : t > 2.86 && t < 2.98 ? 2 : 0),
  draw(p, t, x) {
    const D = x.D, k = x.k, fs = foeSpec(x), HIT = 1.2, tt = hitstop(t, HIT, 0.1), ax = -58, FX = 2, BACK = 2.62, DOWN = 2.88
    // swing angle of the mallet (screen radians) carried in the pose track as ha
    const ADDR = { ...REST, crouch: 8, lean: 22, nf: [9, 0], ff: [-9, 0], nh: [16, -26], fh: [12, -28], ha: 1.35, mouth: 'flat', eyes: 'open', look: [1, 0.5] }
    const TOPB = { ...REST, crouch: 6, lean: 4, nf: [9, 0], ff: [-9, 0], nh: [-10, -70], fh: [-6, -66], ha: -2.7, mouth: 'grit', eyes: 'angry' }
    const THRU = { ...REST, crouch: 4, lean: 2, nf: [11, 0], ff: [-7, -2], nh: [20, -36], fh: [16, -38], ha: 0.62, mouth: 'open', eyes: 'angry' }
    const FINI = { ...REST, crouch: 0, lean: -12, nf: [10, 0], ff: [-6, -3], nh: [14, -82], fh: [6, -78], ha: -2.0, mouth: 'open', eyes: 'happy' }
    const LOOK = { ...REST, lean: -8, nh: [14, -30], fh: [18, -66], ha: 1.25, look: [1, -1], mouth: 'o', eyes: 'open' }
    const ps = track(tt, [[0, ADDR], [0.22, { ...ADDR, ha: 1.2 }], [0.38, ADDR], [0.92, TOPB], [1.06, { ...TOPB, ha: -2.85 }], [HIT, THRU], [1.4, FINI], [1.62, FINI], [1.86, LOOK], [2.5, LOOK],
      [2.7, { ...LOOK, look: [0.4, -1], mouth: 'o' }], [2.9, { ...LOOK, crouch: 4, look: [0.6, 0.6], eyes: 'happy', mouth: 'open' }], [3.3, { ...LOOK, fh: [-4, -36], eyes: 'happy', mouth: 'smile' }], [3.75, ADDR], [D, ADDR]])
    const { ha, ...pose } = ps; Object.assign(pose, { x: ax, face: 1 })
    // rival: stands in the tee box, launched, a twinkle in the sky, then plummets back and staggers up
    const a = t - HIT, FL = 0.78
    let fp = { ...IDLE_FOE(t, D), x: FX }, spin = 0, gone = false
    if (a > 0 && a < FL) { fp = { ...fp, x: FX + 190 * a, lift: 300 * a - 140 * a * a, flash: a < 0.06 ? 1 : 0, eyes: 'hurt', mouth: 'open', crouch: 6, nh: [-4, -64], fh: [-12, -60], nf: [10, -10], ff: [-6, -14] }; spin = a * 15 }
    else if (a >= FL && t < BACK) gone = true
    else if (t >= BACK && t < DOWN) { const u = seg(t, BACK, DOWN); fp = { ...fp, x: FX, lift: 190 * (1 - u * u), eyes: 'hurt', mouth: 'open', nh: [-4, -70], fh: [-12, -68], nf: [6, -8], ff: [-6, -6] }; spin = Math.PI * 4 * (1 - u) }
    else if (t >= DOWN) { const b = t - DOWN; fp = settle({ ...fp, x: FX, lift: b < 0.25 ? 10 * Math.sin(seg(b, 0, 0.25) * Math.PI) : 0, crouch: b < 0.5 ? 10 : 4, lean: b < 0.9 ? Math.sin(b * 12) * 8 : 0, eyes: 'hurt', mouth: 'open', nh: [6, -32], fh: [-6, -32] }, t, D, sm(0.7, 1.05, b)); fp.eyes = b < 0.9 ? 'hurt' : 'open' }
    fp.face = -1
    if (!gone) {
      x.shadow(FX, 0, 12, fp.lift ?? 0)
      const c = at(x, fp, 'hip', fs); rival(rot(p, c[0], c[1] - 8, spin), x, fp)
      if (a > 0 && a < FL) for (let i = 1; i <= 4; i++) { const b = a - i * 0.035; if (b > 0) p.circle(FX + 190 * b, -(300 * b - 140 * b * b) - 22, 1.5, i < 2 ? W : C('#fff0a0')) }
      if (t >= BACK && t < DOWN) for (let i = 0; i < 4; i++) p.line(FX - 8 + i * 5, -(fp.lift ?? 0) - 70 - i * 3, FX - 8 + i * 5, -(fp.lift ?? 0) - 96 - i * 3, W, 0.5)
      if (t > DOWN + 0.2 && t < DOWN + 0.95) dizzy(p, FX, at(x, fp, 'head', fs)[1] - 12, t)
    }
    if (a > FL && a < FL + 0.5) { const u = seg(a, FL, FL + 0.5); sparkle(p, 116, -126, 6 * Math.sin(u * Math.PI), W, C('#fff0a0'), 1) }
    x.shadow(ax, 0, 14 * k)
    const hand = at(x, pose, 'nh')
    if (tt > 1.06 && tt < HIT + 0.08) for (let q = 0; q < 22; q++) { const v = q / 22, an = lerp(-2.85, ha, v); for (let w = 0; w < 3; w++) p.px(hand[0] + Math.cos(an) * (28 - w * 2), hand[1] + Math.sin(an) * (28 - w * 2), v > 0.8 ? W : w ? C('#c8a878') : C('#fff0c8')) }
    bare(p, x, pose)
    let head; prop(p, g => { head = mallet(g, hand, ha) })
    impact(p, x.sw, FX - 6, -22, a, { size: 1.4, n: 22, seed: 5 })
    pop(p, 'FORE!', FX + 6, -96, a - 0.05, C('#ffe066'))
    impact(p, x.sw, FX, -2, t - DOWN, { size: 0.9, n: 10, seed: 8, ramp: ['#ffffff', '#fff0c8', '#e8dcc8', '#c8b8a0', '#9a8a74'].map(C) })
    dust(p, FX, 0, t - DOWN, { n: 10, size: 1.3, seed: 6 }); dust(p, FX - 4, 0, a, { n: 5, dir: 1, seed: 7 })
  },
}

export const grabThrow = {
  id: 'melee/grab-throw', name: 'Grab and throw', ...STAGE, duration: 4.0, scene: 'dojo',
  desc: 'Steps in, grabs the rival and heaves them over the shoulder: they slam down, bounce, and wobble back up seeing stars.',
  tags: ['grab', 'throw', 'grapple', 'judo', 'combat', 'dizzy'],
  cast: { default: 'brawler', rigs: HUMANOID }, foe: { default: 'goblin-gunner' },
  shake: t => (t > 1.12 && t < 1.26 ? 3 : 0),
  draw(p, t, x) {
    const D = x.D, k = x.k, fs = foeSpec(x), GRAB = 0.56, SLAM = 1.12, tt = hitstop(t, SLAM, 0.1), FX = 22
    const G = { ...GUARD, nh: [12, -46], fh: [4, -48] }
    const REACH = { ...GUARD, crouch: 4, lean: 16, nf: [14, 0], nh: [26, -48], fh: [24, -52], mouth: 'grit', eyes: 'angry' }
    const HEAVE = { ...GUARD, crouch: 12, lean: 30, nf: [12, 0], ff: [-10, 0], nh: [10, -64], fh: [6, -66], mouth: 'grit', eyes: 'angry' }
    const OVER = { ...GUARD, crouch: 14, lean: -6, nf: [12, 0], ff: [-12, 0], nh: [-14, -40], fh: [-18, -44], mouth: 'open', eyes: 'angry' }
    const ps = track(tt, [[0, G], [0.3, G], [GRAB, REACH], [0.74, HEAVE], [SLAM, OVER], [1.5, OVER], [1.9, { ...G, mouth: 'smile', eyes: 'happy' }], [D, G]])
    const ax = -28 + 18 * sm(0.3, GRAB, tt) * (1 - sm(1.6, 2.2, tt))
    const pose = { ...ps, x: ax, face: tt > 1.45 && tt < 2.55 ? -1 : 1 }
    // rival path: lifted, carried over the shoulder, slammed flat on the far side, then up and wobbling home
    const ID = { ...IDLE_FOE(t, D), face: -1 }, hip0 = at(x, { ...ID, x: FX }, 'hip', fs)
    const sh = [ax + 4 * k, -50 * k], LIE = [ax - 22 - 20 * k, -7]
    const path = track(tt, [[0, { hx: hip0[0], hy: hip0[1], r: 0 }], [GRAB, { hx: hip0[0], hy: hip0[1], r: 0 }], [0.74, { hx: hip0[0] - 6, hy: hip0[1] - 8, r: -0.4 }],
      [0.94, { hx: sh[0] - 2, hy: sh[1] - 30, r: -Math.PI }], [SLAM, { hx: LIE[0], hy: LIE[1], r: -1.5 * Math.PI }]], u => (u < 1 ? u * u * (3 - 2 * u) : 1))
    let hx = path.hx, hy = path.hy, r = path.r, fp = { ...ID, eyes: 'open', mouth: 'flat' }
    const b = tt - SLAM
    if (tt > GRAB && tt < SLAM) fp = { ...fp, eyes: 'hurt', mouth: 'open', nh: [-10, -60], fh: [-16, -56], nf: [8, -6], ff: [-6, -10], flash: tt < GRAB + 0.05 ? 1 : 0 }
    else if (b >= 0) {
      const bounce = b < 0.3 ? 7 * Math.sin(seg(b, 0, 0.3) * Math.PI) : 0, up = sm(1.0, 1.45, b), walk = seg(b, 1.5, 2.3)
      fp = { ...fp, eyes: b < 2.2 ? 'hurt' : 'open', mouth: 'open', nh: [-4, -56], fh: [-12, -54], nf: [8, -2], ff: [-6, -4], flash: b < 0.05 ? 1 : 0 }
      if (up > 0) fp = { ...fp, nh: [10, -30], fh: [2, -32], nf: [9, -2 * (1 - up)], ff: [-3, 0], crouch: 14 * (1 - sm(1.45, 1.75, b)), lean: 20 * (1 - up) }
      const sway = b > 1.45 ? Math.sin(b * 9) * 10 * (1 - sm(2.0, 2.3, b)) : 0
      hx = lerp(LIE[0], lerp(LIE[0] + 6, hip0[0], ease.inOutSine(walk)), up); hy = lerp(LIE[1] - bounce, hip0[1], up); r = lerp(-1.5 * Math.PI, -2 * Math.PI, ease.inOutSine(up))
      if (walk > 0 && walk < 1) Object.assign(fp, stride(walk * 3, false), { face: 1 })
      fp.lean = (fp.lean ?? 0) + sway; if (b > 2.3) fp = settle(fp, t, D, sm(2.3, 2.65, b)); fp.face = walk > 0 && walk < 1 ? 1 : -1
    }
    const fpw = pin(x, fp, 'hip', [hx, hy], fs)
    const behind = b > 1.5 && b < 2.3
    const drawFoe = () => { x.shadow(hx, 0, 12, Math.max(0, -hy - 30)); rival(rot(p, hx, hy, r), x, fpw) }
    if (behind || tt < GRAB) drawFoe()
    x.shadow(ax, 0, 14 * k); bare(p, x, pose)
    if (!behind && tt >= GRAB) drawFoe()
    if (tt > 0.8 && tt < SLAM + 0.02) for (let q = 0; q < 20; q++) { const an = -0.3 - (q / 20) * Math.PI * seg(tt, 0.8, SLAM), rr = 40; p.px(sh[0] + Math.cos(an) * rr, sh[1] + 6 + Math.sin(an) * rr, q < 4 ? W : C('#c8d8f0')) }
    impact(p, x.sw, LIE[0] + 4, -4, t - SLAM, { size: 1.2, n: 18, seed: 6 })
    dust(p, LIE[0], 0, t - SLAM, { n: 10, size: 1.3, seed: 4 }); dust(p, LIE[0] - 8, 0, t - SLAM - 0.3, { n: 5, size: 0.8, seed: 5 })
    pop(p, 'SLAM!', LIE[0] - 10, -60, t - SLAM, C('#ff8a3a'))
    if (b > 0.35 && b < 2.35) { const hd = at(x, fpw, 'head', fs), c = Math.cos(r), s = Math.sin(r), u = hd[0] - hx, v = hd[1] - hy; dizzy(p, hx + u * c - v * s, hy + u * s + v * c - 10, t) }
    if (tt > GRAB && tt < GRAB + 0.08) { const h = at(x, pose, 'nh'); p.glow(h[0], h[1], 12, W, 0.5); for (let i = 0; i < 4; i++) p.line(h[0] + 4 + i, h[1] - 8 - i * 2, h[0] + 7 + i * 2, h[1] - 12 - i * 2, W) }
  },
}

// ---------- ranged
// Retro ray-gun at the hand along a.
function blaster(g, h, a) {
  const c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c, P0 = (u, v) => [h[0] + c * u + nx * v, h[1] + s * u + ny * v]
  limb(g, P0(-1, 1), P0(-3, 7), 1.6, 1.4, WOOD)
  capsule(g, ...P0(-3, -2), ...P0(6, -2), 3.2, 2.6, (u, q, d) => s3(TEAL, 4.6 - q * 2.2 - d))
  capsule(g, ...P0(6, -2), ...P0(12, -2), 1.4, 1.2, (u, q) => s3(STEEL, 5.2 - q * 2))
  for (const r of [7, 9.5]) block(g, ...P0(r, -2), 1, 2.2, 2, (u) => s3(GOLD, 4 - u))
  limb(g, P0(-2, -5), P0(1, -7), 0.9, 0.9, TEAL)
  return P0(13, -2)
}
export const blasterQuickdraw = {
  id: 'ranged/blaster-quickdraw', name: 'Blaster quickdraw', ...STAGE, duration: 3.8, scene: 'wall',
  desc: 'A sundown showdown: the hand twitches over the holster, the blaster comes up in a blink and a laser bolt pings the can off the barrel.',
  tags: ['blaster', 'quickdraw', 'laser', 'western', 'showdown', 'sci-fi'],
  cast: { default: 'pirate', rigs: HUMANOID },
  draw(p, t, x) {
    const D = x.D, k = x.k, ax = -76, DRAW = 1.12, FIRE = 1.2, BX = 76, HIT = FIRE + (BX - 8 - (ax + 40)) / 900, f = Math.floor(t * 30)
    const STAND = { ...REST, crouch: 4, lean: 4, nf: [11, 0], ff: [-11, 0], nh: [12, -32], fh: [-8, -40], eyes: 'angry', mouth: 'flat', look: [1, 0] }
    const AIMP = { ...STAND, crouch: 2, lean: -2, nh: [30, -50], fh: [-10, -44] }
    const tw = t > 0.55 && t < 0.62 || t > 0.86 && t < 0.92 ? 1 : 0
    const ps = track(t, [[0, { ...STAND, ga: 1.6 }], [1.02, { ...STAND, nh: [12, -30], ga: 1.6 }], [DRAW, { ...AIMP, ga: -0.02 }], [FIRE + 0.05, { ...AIMP, ga: -0.02 }], [FIRE + 0.11, { ...AIMP, nh: [26, -56], ga: -0.4 }], [1.42, { ...AIMP, ga: -0.04 }],
      [1.62, { ...STAND, nh: [16, -66], ga: -1.5, eyes: 'closed', mouth: 'o', look: [1, -1] }], [2.0, { ...STAND, nh: [16, -66], ga: -1.5, eyes: 'closed', mouth: 'o', look: [1, -1] }],
      [2.15, { ...STAND, nh: [18, -40], ga: 0, eyes: 'happy', mouth: 'smile' }], [2.7, { ...STAND, nh: [18, -40], ga: 4 * TAU, eyes: 'happy', mouth: 'smile' }], [2.9, { ...STAND, nh: [12, -30], ga: 4 * TAU + 1.6, mouth: 'smile' }], [3.3, { ...STAND, ga: 1.6 }], [D, { ...STAND, ga: 1.6 }]])
    const { ga, ...pose } = ps; Object.assign(pose, { x: ax, face: 1 }); if (tw && t < DRAW) pose.nh = [pose.nh[0] + 1, pose.nh[1] - 2]
    // the barrel and the can; the can pings off, sails, and drops back onto the lid before the loop ends
    const a = t - HIT, BT = -27, DROP = 3.0
    let can = [BX, BT - 6], cr = 0
    if (a > 0 && t < DROP) { const tl = 1.0; if (a < tl) { can = [BX + 60 * a, BT - 6 - 180 * a + 260 * a * a]; cr = a * 18 } else can = null }
    else if (t >= DROP) { const u = seg(t, DROP, DROP + 0.3); can = [BX, BT - 6 - 150 * (1 - ease.outBounce(u))]; cr = 0 }
    // tumbleweed rolling past behind
    { const u = seg(t, 0, 1.1); if (u > 0 && u < 1) { const tx = 140 - 280 * u, ty = -8 - Math.abs(Math.sin(u * 14)) * 8; prop(p, g => { for (let i = 0; i < 70; i++) { const an = i * 2.39 + u * 30, rr = 1 + (i % 7); for (let q = 0; q < 3; q++) g.set(tx + Math.cos(an + q * 0.25) * rr, ty + Math.sin(an + q * 0.25) * rr, (i + q) % 3 ? WOOD[4] : WOOD[2]) } }) } }
    prop(p, g => {
      // a saguaro and a rock out on the flats
      const cac = ramp(['#0e2a14', '#1e4a22', '#2e6a2e', '#4a8a3a', '#7ab85a']); capsule(g, 110, -2, 110, -46, 5, 5, (u, q, d) => s3(cac, 3.6 - q * 2 - d)); capsule(g, 110, -22, 100, -22, 3, 3, (u, q) => s3(cac, 3.2 - q * 2)); capsule(g, 100, -22, 100, -36, 3, 3, (u, q, d) => s3(cac, 3.4 - q * 2 - d)); capsule(g, 110, -28, 120, -30, 3, 3, (u, q) => s3(cac, 3.2 - q * 2)); capsule(g, 120, -30, 120, -40, 3, 3, (u, q, d) => s3(cac, 3.4 - q * 2 - d))
      for (let y = -44; y < -2; y += 5) g.set(108, y, cac[4])
      block(g, 34, -3, 8, 4, 3, (u, v) => s3(ROCK, 4.4 - u - v * 1.4))
      barrel(g, BX, 0, 13, 27); if (can) { const q = cr; block(g, can[0], can[1], 4, 6, 3, (u, v) => { const ru = u * Math.cos(q) + v * Math.sin(q) * 0.6; return Math.abs(v) < 0.4 ? s3(RED, 4.4 - ru * 1.4) : s3(ramp(['#22262e', '#464c58', '#767e8e', '#a8b0bc', '#d8dee6', '#ffffff']), 4.6 - ru * 1.6) }) } })
    x.shadow(BX, 0, 15); x.shadow(ax, 0, 14 * k)
    const hand = at(x, pose, 'nh'), hip = at(x, pose, 'hpN')
    const holstered = t < DRAW - 0.06 || t > 2.95
    prop(p, g => { block(g, hip[0] + 2, hip[1] + 5, 2.6, 5, 3, (u, v) => s3(WOOD, 3.6 - u - v)); limb(g, [hip[0] - 6, hip[1] - 1], [hip[0] + 6, hip[1] - 1], 1, 1, WOOD) })
    bare(p, x, pose)
    let muz = null
    prop(p, g => { muz = holstered ? blaster(g, [hip[0] + 2, hip[1] - 1], 1.5) : blaster(g, hand, ga) })
    if (tw && t < DRAW) for (let i = 0; i < 3; i++) p.line(hand[0] + 2 + i * 3, hand[1] - 5 - i, hand[0] + 4 + i * 4, hand[1] - 9 - i, W)
    if (t > DRAW - 0.06 && t < DRAW + 0.03) for (let q = 0; q < 12; q++) { const an = 1.6 - (q / 12) * 1.7; p.px(hand[0] - 10 + Math.cos(an) * 18, hand[1] + 4 + Math.sin(an) * 14 - 10, q > 9 ? W : C('#9ad0ff')) }
    // the bolt: white-hot core, red sheath, racing to the can
    if (t > FIRE && t < HIT + 0.02) { const u = seg(t, FIRE, HIT), bx = lerp(muz[0], BX - 4, u), by = lerp(muz[1], BT - 6, u); p.line(bx - 16, by, bx, by, LASER[3]); p.line(bx - 14, by - 1, bx - 2, by - 1, LASER[2]); p.line(bx - 12, by, bx, by, W); p.glowLine(bx - 16, by, bx, by, 8, LASER[2], 0.6) }
    if (t > FIRE && t < FIRE + 0.08) { p.circle(muz[0] + 2, muz[1], 4 * (1 - seg(t, FIRE, FIRE + 0.08)) + 1, W); p.glow(muz[0], muz[1], 22, LASER[2], 0.7) }
    impact(p, x.sw, BX - 4, BT - 6, a, { size: 0.7, n: 12, seed: 4, ramp: LASER })
    pop(p, 'PING!', BX - 14, BT - 30, a, C('#ff8a9a'))
    if (t > DROP + 0.12 && t < DROP + 0.5) pop(p, 'tink', BX + 6, BT - 18, t - DROP - 0.12, C('#d8dee6'))
    // smoke curling off the muzzle and blown away
    for (let i = 0; i < 8; i++) { const b = FIRE + 0.1 + i * 0.1, sa = t - b, life = 0.7; if (sa > 0 && sa < life && b < 2.0) { const blown = t > 1.62 ? (t - 1.62) * 40 : 0, sx = muz[0] + Math.sin(sa * 8 + i) * 2 + blown, sy = muz[1] - 2 - sa * 26; puff(p, sx, sy, 1.2 + sa * 3) } }
    for (let i = 0; i < 4; i++) { const R = rng(80 + i), u = (t / D * (1 + (i % 2)) + R.next()) % 1; p.px(-120 + u * 250, -20 - i * 5 - Math.sin(u * TAU * 3) * 2, C('#d8b888')) }
  },
}

// A lumpy snow lump at (x, y), radius r, lit top-left.
function snowLump(g, x, y, r) { block(g, x, y, r, r * 0.9, 2, (u, v, d) => s3(SNOW, 5.4 - u * 1.2 - v * 1.6 - d * 0.6 - (hash(Math.floor(u * 4 + 9), Math.floor(v * 4 + 9)) > 0.75 ? 0.8 : 0))) }
export const snowballFight = {
  id: 'ranged/snowball-fight', name: 'Snowball fight', ...STAGE, duration: 3.6, scene: 'meadow',
  desc: 'Scoops up snow, packs a snowball and lobs it across the snowfield: it splats right in the rival\'s face and they both crack up laughing.',
  tags: ['snowball', 'snow', 'throw', 'winter', 'play', 'laugh'],
  cast: { default: 'sprout', rigs: HUMANOID }, foe: { default: 'fox-courier', alt: ['crow', 'goblin-gunner', 'orc'] },
  draw(p, t, x) {
    const D = x.D, k = x.k, fs = foeSpec(x), ax = -60, FX = 58, REL = 1.08, HIT = 1.42, LAUGH = [1.95, 3.0]
    // snowfield over the meadow: drifted far bank, lit crust, snowman, a frosted pine
    prop(p, g => {
      for (let xx = -132; xx < 132; xx++) {
        const f0 = Math.round(28 + 7 * Math.sin(xx * 0.025 + 2) + 3 * Math.sin(xx * 0.07)), h = Math.round(12 + 4 * Math.sin(xx * 0.03 + 1) + 2 * Math.sin(xx * 0.09))
        for (let y = -f0; y < -h; y++) { const d = y + f0; g.set(xx, y, d === 0 ? SNOW[5] : d < 3 ? SNOW[4] : (xx + y * 2) % 17 === 0 ? SNOW[2] : SNOW[3]) }
        for (let y = -h; y < 24; y++) { const d = y + h; g.set(xx, y, d === 0 ? SNOW[5] : d < 2 ? SNOW[4] : d < 4 ? SNOW[3] : y < 6 ? SNOW[4] : (hash(xx >> 3, y >> 2) > 0.8 ? SNOW[3] : SNOW[4])) }
        if (hash(xx, 4) < 0.05 && Math.sin(t * TAU * 2 / x.D + xx) > 0.3) g.set(xx, -h, W) }
      for (let j = 0; j < 30; j++) { const w = Math.round(j / 30 * 10) + 1, py = -66 + j * 1.6; for (let xx = -w; xx <= w; xx++) g.set(104 + xx, py, xx < -w + 2 && j % 6 < 2 ? SNOW[4] : j % 6 < 2 ? SNOW[3] : xx < 0 ? C('#2a5a3a') : C('#1a3a2a')) }
      slab(g, 104, -14, 1.5, 3, WOOD)
      snowLump(g, 2, -24, 9); snowLump(g, 2, -39, 6.5); g.set(0, -41, INK); g.set(4, -41, INK); for (let i = 0; i < 4; i++) g.set(-4 + i, -37 + (i === 0 || i === 3 ? -1 : 0), INK)
      block(g, -3, -39, 3, 1, 2, () => C('#ff8a2a')); for (let i = 0; i < 3; i++) g.set(2, -28 + i * 4, INK)
      limb(g, [9, -26], [18, -34], 0.8, 0.6, WOOD); limb(g, [-6, -26], [-15, -32], 0.8, 0.6, WOOD)
      snowLump(g, -84, -2, 7); snowLump(g, -76, -1, 5)
    })
    // packing snow, wind-up, throw, then the laugh
    const SCOOP = { ...REST, crouch: 14, lean: 34, nh: [18, -6], fh: [14, -8], mouth: 'smile', eyes: 'open' }
    const PACK = { ...REST, crouch: 8, lean: 10, nh: [14, -34], fh: [12, -36], mouth: 'smile', eyes: 'happy' }
    const WIND = { ...REST, crouch: 4, lean: -12, nf: [10, 0], ff: [-10, 0], nh: [-14, -66], fh: [16, -52], mouth: 'grit', eyes: 'angry' }
    const THROW = { ...REST, crouch: 6, lean: 20, nf: [12, 0], ff: [-10, -2], nh: [30, -52], fh: [-12, -42], mouth: 'open', eyes: 'open' }
    const lg = breath(t, D, 9) * sm(LAUGH[0], LAUGH[0] + 0.1, t) * (1 - sm(LAUGH[1] - 0.15, LAUGH[1], t))
    const LAU = { ...REST, crouch: 5 + lg * 2.5, lean: -8 + lg * 3, nh: [18, -58], fh: [-4, -30], mouth: 'open', eyes: 'happy' }
    const ps = track(t, [[0, REST], [0.2, REST], [0.42, SCOOP], [0.6, { ...SCOOP, nh: [16, -8] }], [0.78, PACK], [0.9, { ...PACK, nh: [12, -32] }], [1.0, WIND], [REL, THROW], [1.5, { ...THROW, crouch: 3 }], [1.8, REST], [LAUGH[0], LAU], [LAUGH[1], LAU], [3.3, REST], [D, REST]])
    const pose = { ...ps, x: ax, face: 1, ...(t > LAUGH[0] && t < LAUGH[1] ? { crouch: LAU.crouch, lean: LAU.lean } : {}) }
    const ID = IDLE_FOE(t, D)
    const FLINCH = { ...ID, lean: -18, crouch: 4, nh: [4, -64], fh: [-6, -66], eyes: 'closed', mouth: 'o' }
    const WIPE = { ...ID, lean: -4, nh: [10, -52], fh: [-4, -40], eyes: 'closed', mouth: 'flat', tilt: 6 }
    const FL = { ...ID, crouch: 5 + lg * 2.5, lean: -6 - lg * 4, nh: [12, -36], fh: [-8, -34], eyes: 'happy', mouth: 'open' }
    const fp = { ...track(t, [[0, ID], [HIT, ID], [HIT + 0.1, FLINCH], [1.62, FLINCH], [1.8, WIPE], [LAUGH[0], FL], [LAUGH[1], FL], [3.3, ID], [D, ID]]), x: FX + 6 * sm(HIT, HIT + 0.1, t) * (1 - sm(1.7, 2.0, t)), face: -1 }
    if (t > LAUGH[0] && t < LAUGH[1]) Object.assign(fp, { crouch: FL.crouch, lean: FL.lean })
    if (t > 1.62 && t < 1.95) fp.tilt = Math.sin(t * 40) * 8
    x.shadow(fp.x, 0, 13); x.shadow(ax, 0, 13 * k)
    const head = at(x, fp, 'head', fs)
    rival(p, x, fp)
    // snow on the face, then shaken off in clumps
    const cover = t > HIT && t < 1.7
    if (cover) prop(p, g => { snowLump(g, head[0] + 1, head[1] + 1, 7 * Math.min(1, (t - HIT) * 20)); snowLump(g, head[0] + 5, head[1] - 4, 4); snowLump(g, head[0] - 4, head[1] + 4, 3.5) })
    for (let i = 0; i < 7; i++) { const R = rng(40 + i), a = t - 1.7; if (a > 0 && a < 0.6) { const vx = R.range(-70, 70), vy = R.range(-80, -20), qy = head[1] + vy * a + 400 * a * a; if (qy < -1) prop(p, g => snowLump(g, head[0] + vx * a, qy, 1.6 + (i % 2))) } }
    x.shadow(ax, 0, 13 * k)
    bare(p, x, pose)
    // the snowball: grows while packed, rides the hand, then arcs across
    const hn = at(x, pose, 'nh'), hf = at(x, pose, 'fh'), grow = sm(0.5, 0.86, t)
    if (t > 0.5 && t < REL) prop(p, g => snowLump(g, t < 0.95 ? (hn[0] + hf[0]) / 2 : hn[0], t < 0.95 ? (hn[1] + hf[1]) / 2 - 2 : hn[1] - 2, 1.5 + 2.5 * grow))
    if (t >= REL && t < HIT) { const u = seg(t, REL, HIT), sx = lerp(hn[0], head[0] - 2, u), sy = lerp(-52 * k, head[1], u) - 30 * 4 * u * (1 - u); prop(p, g => snowLump(g, sx, sy, 4)); for (let i = 1; i < 4; i++) { const v = u - i * 0.05; if (v > 0) p.px(lerp(hn[0], head[0], v), lerp(-52 * k, head[1], v) - 120 * v * (1 - v), SNOW[4]) } }
    if (t > 0.42 && t < 0.78) for (let i = 0; i < 4; i++) { const a = (t - 0.42 - i * 0.07); if (a > 0 && a < 0.3) p.circle(ax + 20 + i * 3, -2 - a * 30 + 80 * a * a, 1.2, SNOW[5]) }
    // splat: a ring of white chunks and powder
    const a = t - HIT
    if (a > 0 && a < 0.5) { for (let i = 0; i < 12; i++) { const an = (i / 12) * TAU + 0.3, v = 50 + 40 * hash(i, 9), r = (1 - a / 0.5) * (2 + (i % 2)); if (r > 0.6) p.circle(head[0] + Math.cos(an) * v * a, head[1] + Math.sin(an) * v * a * 0.7 + 120 * a * a, r, i % 3 ? SNOW[5] : SNOW[3]) } if (a < 0.08) p.glow(head[0], head[1], 20, W, 0.6) }
    pop(p, 'SPLAT!', head[0] - 14, head[1] - 18, a, C('#e0f4ff'))
    if (t > LAUGH[0] && t < LAUGH[1]) for (let i = 0; i < 4; i++) { const b = t - LAUGH[0] - i * 0.22; if (b > 0 && b < 0.7) { const hx = i % 2 ? fp.x : ax; p.text('HA', hx - 6 + (i % 2 ? 8 : -8) + Math.sin(b * 8) * 2, -96 - b * 16, C(i % 2 ? '#ffe066' : '#ffffff'), { outline: INK }) } }
    // falling snow, seamless: every flake makes a whole number of passes per loop
    for (let i = 0; i < 40; i++) { const n = 1 + (i % 3), u = ((t / D) * n + hash(i, 21)) % 1, y = -140 + u * 140, xx = ((hash(i, 22) * 264 + Math.sin(u * TAU * 2 + i) * 4) % 264) - 132; p.px(xx, y, i % 4 ? SNOW[4] : W); if (i % 5 === 0) p.px(xx + 1, y, SNOW[4]) }
  },
}
