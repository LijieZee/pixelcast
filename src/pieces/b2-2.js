// Batch 2, part 2: ranged throws and spells. See docs/BRIEF.md.
import { C, W, track, hitstop, impact, dust, smear, pop, sm, seg, ease, clamp, lerp, TAU, P, rng, sparkle, FIRE_RAMP } from './_fx.js'
import { Grid, firePuff, bubble } from '../vendor/pixelfx/critters-lib.js'
import { mix } from '../vendor/pixelfx/index.js'
import { INK, H, ramp, s3, ball, block, limb, outlineFn } from '../cast/kit.js'
import { character } from '../cast/index.js'

const STAGE = { size: [256, 160], origin: [128, 140], fps: 30, loop: true }
const HUMANOID = ['S', 'M', 'L']
const SOFT = mix(INK, H('#6a5a7a'), 0.45)
const WOOD = ramp(['#2a140a', '#4a2412', '#6e3a1c', '#92562a', '#b8783e', '#d89a5a'])
const STEEL = ramp(['#2a2e3a', '#4a5262', '#7a8496', '#b4bccb', '#e8eef6'])
const STRAW = ramp(['#5a3a10', '#8a6020', '#c09238', '#e8c060', '#fff0a0'])
const RED = ramp(['#5a0a0a', '#9a1a14', '#d8382a', '#ff6a4a'])
const CREAM = ramp(['#a89a80', '#e0d4b8', '#fff4dc'])
const REST = { nf: [8, 0], ff: [-8, 0], nh: [10, -40], fh: [-6, -40] }
// Loop-safe idle sway: a whole number of breaths per loop of length D.
const breath = (t, D) => Math.sin(t * TAU * Math.max(1, Math.round(6 * D / TAU)) / D)
const IDLE_FOE = (t, D) => ({ nh: [8, -40], fh: [-6, -42], nf: [7, 0], ff: [-7, 0], lean: 2 + breath(t, D) * 1.5, crouch: breath(t, D) * 0.8 })
// Loop-safe clock for the cast's secondary motion (capes, tails, scarves sway and come back each loop).
const lt = (t, x) => 6 * Math.sin(TAU * t / x.D)

// A prop drawn into its own grid, then wrapped in the cast's per-side outline.
function prop(p, x, y, w, h, fn) { const g = new Grid(x, y, w, h); fn(g); g.outline(outlineFn(SOFT)); g.draw(p) }
// Hand position in stage space for a pose (k = cast scale).
const handAt = (ax, pose, k, which = 'nh', face = 1) => [ax + face * pose[which][0] * k, pose[which][1] * k + (pose.crouch ?? 0) * k * 0.3 - (pose.lift ?? 0)]
// Blend two poses (numbers and [x, y] pairs), u 0..1.
const mixPose = (a, b, u) => track(u, [[0, a], [1, b]], v => v)
// Rival recoil after a hit at hitT (push px back), blending back to idle by 1.5 s.
function foeHit(t, hitT, x0, push, D) {
  const a = t - hitT
  if (a < 0 || a > 1.5) return { x: x0, ...IDLE_FOE(t, D) }
  const back = push * ease.outCubic(clamp(a / 0.3)) * (1 - sm(0.8, 1.5, a))
  const hurt = { flash: a < 0.06 ? 1 : 0, eyes: a < 0.55 ? 'hurt' : 'open', mouth: a < 0.55 ? 'open' : 'flat', lean: -14 * (1 - sm(0.3, 0.9, a)), nh: [-2, -50], fh: [-10, -46], nf: [12, 0], ff: [-4, 0], crouch: 3 * (1 - sm(0.3, 0.9, a)) }
  return { ...mixPose(hurt, IDLE_FOE(t, D), sm(0.6, 1.4, a)), x: x0 + back }
}
// A ring flat on the floor drawn in solid pixels.
const flatRing = (p, x, y, rx, ry, c) => { const n = Math.max(16, Math.ceil(rx * 5)); for (let i = 0; i < n; i++) p.px(x + Math.cos(i / n * TAU) * rx, y + Math.sin(i / n * TAU) * ry, c) }
// A flame puff that cools and shrinks away (never ends as a dark blob). u 0 new .. 1 gone.
const flame = (p, x, y, u, size, seed) => { if (u < 1) firePuff(p, x, y, 1 - u * 0.8, size * (1 - u * 0.7), seed, FIRE_RAMP) }
// Two-tone smoke puff lit from above.
const smoke = (p, x, y, r, al, dark = '#4a4458', lit = '#7a7290') => { p.disc(x, y, r, C(dark), al); p.disc(x - r * 0.25, y - r * 0.3, r * 0.7, C(lit), al) }
// A spinning flat object (knife, boomerang) drawn as shaded strokes in a grid. segs: [[len0, len1, angOff, width, ramp]]
function spinner(p, cx, cy, ang, segs) {
  prop(p, cx - 14, cy - 14, 29, 29, g => { for (const [l0, l1, off, r, R] of segs) { const a = ang + off; limb(g, [cx + Math.cos(a) * l0, cy + Math.sin(a) * l0], [cx + Math.cos(a) * l1, cy + Math.sin(a) * l1], r, r * 0.8, R) } })
}
const knife = (p, x, y, a) => spinner(p, x, y, a, [[-6, -1, 0, 1.1, WOOD], [0, 6, 0, 1.2, STEEL]])
const boomer = (p, x, y, a) => spinner(p, x, y, a, [[0, 9, 0, 1.6, WOOD], [0, 9, 1.9, 1.6, WOOD]])
// Arrow pointing along ang, tip at (x, y).
function arrow(p, x, y, ang, L = 14) {
  const dx = Math.cos(ang), dy = Math.sin(ang)
  p.line(x - dx * L, y - dy * L, x - dx * 2, y - dy * 2, WOOD[4]); p.line(x - dx * L + dy, y - dy * L - dx, x - dx * 3 + dy, y - dy * 3 - dx, WOOD[2])
  p.line(x - dx * 2, y - dy * 2, x, y, STEEL[4]); p.px(x - dx * 2 - dy, y - dy * 2 + dx, STEEL[2])
  for (let i = 0; i < 3; i++) { p.px(x - dx * (L - i) - dy, y - dy * (L - i) + dx, RED[2]); p.px(x - dx * (L - i) + dy, y - dy * (L - i) - dx, RED[3]) }
}
// Straw target on a post; sway in px at the top. Returns face centre.
function strawTarget(p, x, sway) {
  const cx = x + sway, cy = -34
  prop(p, x - 14, -56, 30, 58, g => {
    limb(g, [x, 0], [x + sway * 0.5, -22], 2, 2, WOOD); limb(g, [x - 7, 0], [x, -16], 1.4, 1.4, WOOD)
    block(g, cx, cy, 9, 15, 2, (u, v, d) => { const r = Math.sqrt(d), lit = -u * 0.6 - v * 0.8; return r > 0.72 ? s3(STRAW, 2.4 + lit * 1.4 - d * 0.6) : r > 0.5 ? s3(RED, 2 + lit) : r > 0.28 ? s3(CREAM, 1.4 + lit) : s3(RED, 2.4 + lit) })
  })
  for (let i = -12; i <= 12; i += 5) p.px(cx - 8, cy + i, STRAW[1])
  return [cx, cy]
}
const puff = (p, x, y, age, col = '#e8dcc8') => { if (age > 0 && age < 0.3) { const u = age / 0.3; for (let i = 0; i < 5; i++) { const a = i * 1.26; p.disc(x + Math.cos(a) * u * 7, y + Math.sin(a) * u * 5 - u * 4, 2.2 * (1 - u) + 0.6, C(col), 1) } sparkle(p, x, y - 2, 3 * (1 - u), W, C('#ffe066'), 0.6) } }

// ---------------------------------------------------------------- ranged
export const arrowVolley = {
  id: 'ranged/arrow-volley', name: 'Arrow volley', ...STAGE, duration: 3, scene: 'wall',
  desc: 'Three arrows nocked at once, drawn high and loosed in a fan that arcs over and rains onto the target.',
  tags: ['bow', 'arrow', 'volley', 'projectile'],
  cast: { default: 'elf-archer', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, ax = -92, REL = 0.85, TX = 84, LAND = [0.78, 0.9, 1.02].map(d => REL + d), OFF = [[-5, -9, 30], [0, 0, 37], [5, 8, 44]]
    const AIM = { nf: [10, 0], ff: [-10, 0], nh: [22, -70], fh: [2, -58], lean: -9, mouth: 'flat' }
    const pose = track(t, [
      [0, REST], [0.3, { ...AIM, fh: [14, -60] }], [0.75, { ...AIM, fh: [-4, -56], lid: 0.35 }],
      [REL + 0.08, { ...AIM, fh: [-14, -62], lean: -9 }], [1.5, { ...REST, nh: [14, -44] }], [2.1, { ...REST, eyes: 'happy', mouth: 'smile' }], [2.6, REST], [3, REST],
    ])
    const hits = LAND.filter(h => t >= h), last = hits.length ? hits[hits.length - 1] : -9, ag = t - last
    const sway = ag > 0 && ag < 1 ? Math.sin(ag * 24) * Math.exp(-ag * 5) * 3 : 0
    x.shadow(ax, 0, 13 * k); x.shadow(TX, 0, 9)
    const [cx, cy] = strawTarget(p, TX, sway), L0 = handAt(ax, AIM, k)
    LAND.forEach((h, i) => {
      const [ox, oy, Hh] = OFF[i], T = [cx + ox - 2, cy + oy]
      if (t >= REL && t < h) {
        const u = seg(t, REL, h), px = lerp(L0[0] + 6, T[0], u), py = lerp(L0[1], T[1], u) - Hh * 4 * u * (1 - u)
        const ang = Math.atan2(T[1] - L0[1] - Hh * 4 * (1 - 2 * u), T[0] - L0[0]); arrow(p, px, py, ang); smear(p, [[px - Math.cos(ang) * 34, py - Math.sin(ang) * 34], [px - Math.cos(ang) * 14, py - Math.sin(ang) * 14]], W, 0.5)
      } else if (t >= h && t < 2.55 + i * 0.06) arrow(p, cx + ox - 2 + sway * 0.3, cy + oy, 0.75 + i * 0.12)
      puff(p, cx + ox - 6, cy + oy - 4, t - 2.55 - i * 0.06, '#e8c060')
      impact(p, x.sw, cx + ox - 2, cy + oy, t - h, { size: 0.45, n: 6, seed: 7 + i, ramp: ['#ffffff', '#fff0c0', '#e8c060', '#c09238', '#8a6020'].map(C) })
      for (let j = 0; j < 5; j++) { const a = t - h, R = rng(40 + i * 9 + j), vx = R.range(-50, 40), vy = R.range(-90, -30); if (a > 0 && a < 0.6) p.px(cx + ox + vx * a, cy + oy + vy * a + 260 * a * a, STRAW[2 + (j % 3)]) }
    })
    x.cast({ t: lt(t, x), ...pose, x: ax, face: 1 })
    if (t < REL && t > 0.3) for (let i = 0; i < 3; i++) { const nh = handAt(ax, pose, k), fh = handAt(ax, pose, k, 'fh'), d = Math.atan2(nh[1] - fh[1], nh[0] - fh[0]) + (i - 1) * 0.12; arrow(p, nh[0] + Math.cos(d) * 6, nh[1] + Math.sin(d) * 6, d, 6 + Math.hypot(nh[0] - fh[0], nh[1] - fh[1])) }
    if (t > 0.5 && t < REL) p.glow(L0[0] + 6, L0[1], 10, C('#fff0c0'), 0.25)
    pop(p, 'TRIPLE!', cx - 14, cy - 26, t - LAND[2] - 0.05)
  },
}

function gong(p, x, sway) {
  prop(p, x - 16, -74, 34, 76, g => {
    for (const dx of [-12, 12]) limb(g, [x + dx, 0], [x + dx, -66], 1.6, 1.6, WOOD)
    limb(g, [x - 14, -66], [x + 14, -66], 1.8, 1.8, WOOD)
    const cx = x + sway, cy = -42
    g.line(x - 6, -64, cx - 4, cy - 9, WOOD[1]); g.line(x + 6, -64, cx + 4, cy - 9, WOOD[1])
    const BR = ramp(['#4a2a0a', '#7a4a14', '#b07a26', '#e0aa40', '#ffe08a'])
    block(g, cx, cy, 9, 10, 2, (u, v, d) => s3(BR, 2.6 - u * 0.9 - v * 1.1 - (Math.abs(d - 0.45) < 0.08 ? 1 : 0) + (d < 0.12 ? 0.6 : 0)))
  })
  return [x + sway, -42]
}
export const boomerang = {
  id: 'ranged/boomerang', name: 'Boomerang', ...STAGE, duration: 2.6, scene: 'meadow',
  desc: 'Wind up and hurl a boomerang: it loops out wide, clips a gong with a BONG and curves back to the hand.',
  tags: ['boomerang', 'throw', 'return', 'projectile'],
  cast: { default: 'fox-courier', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, ax = -86, T0 = 0.55, T1 = 1.95, GX = 98
    const pose = track(t, [
      [0, { ...REST, nh: [16, -50] }], [0.35, { ...REST, nh: [-12, -58], fh: [10, -42], lean: -10, crouch: 4, nf: [10, 0], ff: [-10, 0], mouth: 'grit' }],
      [T0, { ...REST, nh: [26, -52], fh: [-12, -40], lean: 14, crouch: 2, nf: [12, 0], ff: [-10, 0], mouth: 'open' }],
      [0.85, { ...REST, nh: [18, -40], lean: 6 }], [1.75, { ...REST, nh: [20, -50], look: [0.8, -0.2] }],
      [T1, { ...REST, nh: [22, -50], lean: -4, crouch: 2, eyes: 'happy' }], [2.2, { ...REST, nh: [16, -46], eyes: 'happy', mouth: 'smile' }], [2.6, { ...REST, nh: [16, -50] }],
    ])
    const hand = handAt(ax, pose, k), u = seg(t, T0, T1), HIT = T0 + (T1 - T0) * 0.5
    const rx = (GX - 10 - hand[0]) / 2, cxx = hand[0] + rx, cy = -62
    const th = Math.PI + TAU * (u + 0.07 * Math.sin(TAU * u))
    const ag = t - HIT, sway = ag > 0 ? Math.sin(ag * 9) * Math.exp(-ag * 2.2) * 4 : 0
    x.shadow(GX, 0, 14); x.shadow(ax, 0, 12 * k)
    const [gx, gy] = gong(p, GX, sway)
    for (let r = 0; r < 3; r++) { const a = ag - r * 0.15; if (a > 0 && a < 0.6) p.arc(gx, gy, 12 + a * 40, 1, -1.1, 1.1, C(r ? '#ffe08a' : '#ffffff'), 1 - a / 0.6) }
    x.cast({ t: lt(t, x), ...pose, x: ax, face: 1 })
    if (t < T0 || t >= T1) boomer(p, hand[0] + 1, hand[1] - 4, t < T0 ? -1.6 + sm(0.35, T0, t) * 0.6 : -1.4 - sm(T1, 2.4, t) * 0.2)
    else {
      const bx = cxx + rx * Math.cos(th), by = cy + 22 * Math.sin(th)
      for (let j = 1; j < 6; j++) { const uu = u - j * 0.012, tj = Math.PI + TAU * (uu + 0.07 * Math.sin(TAU * uu)); p.px(cxx + rx * Math.cos(tj), cy + 22 * Math.sin(tj), j < 3 ? W : C('#d8f0ff')) }
      p.ring(bx, by, 8, 1, C('#ffffff'), 0.25); boomer(p, bx, by, t * 28)
    }
    impact(p, x.sw, GX - 8, gy, ag, { size: 0.6, n: 10, ramp: ['#ffffff', '#fff6c0', '#ffe08a', '#e0aa40', '#7a4a14'].map(C) })
    pop(p, 'BONG', GX - 18, -78, ag - 0.03)
    if (t > T1 && t < T1 + 0.2) sparkle(p, hand[0] + 2, hand[1] - 4, 4 * (1 - seg(t, T1, T1 + 0.2)), W, C('#ffe066'), 0.7)
  },
}

function board(p, x, sway) {
  prop(p, x - 18, -70, 38, 72, g => {
    for (const dx of [-10, 10]) limb(g, [x + dx, 0], [x + dx * 0.6 + sway * 0.5, -30], 1.5, 1.5, WOOD)
    const cx = x + sway
    block(g, cx, -46, 15, 20, 6, (u, v) => { const plank = Math.floor((u + 1) * 2.5), seam = Math.abs(((u + 1) * 2.5) % 1) < 0.12; return s3(WOOD, (seam ? 1.6 : 3.3 + (plank % 2) * 0.4) - u * 0.6 - v * 0.8) })
    g.ellipse(cx, -46, 7, 9, (nx, ny) => (nx * nx + ny * ny > 0.55 ? RED[2 - (nx + ny > 0.6 ? 1 : 0)] : nx * nx + ny * ny > 0.2 ? CREAM[1] : RED[3]))
  })
  return x + sway
}
export const throwingKnives = {
  id: 'ranged/throwing-knives', name: 'Throwing knives', ...STAGE, duration: 2.6, scene: 'dojo',
  desc: 'Three quick flicks of the wrist: spinning knives thunk into a wooden board one after another, in a neat line.',
  tags: ['knife', 'throw', 'precision', 'projectile'],
  cast: { default: 'cat', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, ax = -84, BX = 80, R = [0.45, 0.9, 1.35], FL = 0.2, SPOT = [[2, -58], [2, -46], [2, -34]]
    const near = R.reduce((b, r) => (Math.abs(t - r) < Math.abs(t - b) ? r : b), R[0]), d = t - near
    const flick = d < -0.15 ? 0 : d < 0 ? -seg(d, -0.15, 0) : d < 0.12 ? 1 : 1 - sm(0.12, 0.3, d)
    const relax = sm(1.65, 1.95, t) * (1 - sm(2.25, 2.55, t))
    const ready = { ...REST, nf: [10, 0], ff: [-10, 0], lean: 4 + flick * 8, crouch: 3, fh: [4, -36],
      nh: flick < 0 ? [lerp(16, -2, -flick), lerp(-48, -60, -flick)] : [lerp(16, 28, flick), lerp(-48, -50, flick)] }
    const pose = { ...mixPose(ready, { ...ready, nh: [12, -42], lean: 2, crouch: 0 }, relax), mouth: relax > 0.3 ? 'smile' : 'flat', eyes: relax > 0.6 ? 'happy' : 'open', lid: relax > 0.3 ? 0 : 0.3 }
    const hits = R.map(r => r + FL), last = hits.filter(h => t >= h).pop() ?? -9, ag = t - last
    const sway = ag > 0 && ag < 0.8 ? Math.sin(ag * 30) * Math.exp(-ag * 7) * 1.5 : 0
    x.shadow(BX, 0, 16); x.shadow(ax, 0, 12 * k)
    const bx = board(p, BX, sway)
    x.cast({ t: lt(t, x), ...pose, x: ax, face: 1 })
    const hand = handAt(ax, pose, k)
    R.forEach((r, i) => {
      const h = r + FL, [sx, sy] = SPOT[i], tx = bx + sx - 3, ty = sy
      if (t > r - 0.4 && t < r) knife(p, hand[0] + 1, hand[1] - 3, -1.2)
      else if (t >= r && t < h) { const u = seg(t, r, h), px = lerp(hand[0], tx, u), py = lerp(hand[1], ty, u) - Math.sin(u * Math.PI) * 6; knife(p, px, py, (t - h) * 40); smear(p, [[px - 24, py + 1], [px - 8, py]], W, 0.5) }
      else if (t >= h && t < 2.3 + i * 0.07) knife(p, tx + sway * 0.3, ty, 0.12 + Math.sin((t - h) * 50) * Math.exp(-(t - h) * 9) * 0.25)
      puff(p, tx - 3, ty, t - 2.3 - i * 0.07, '#d8c8b0')
      impact(p, x.sw, tx + 4, ty, t - h, { size: 0.4, n: 5, seed: 3 + i })
      for (let j = 0; j < 4; j++) { const a = t - h, Q = rng(90 + i * 7 + j); if (a > 0 && a < 0.5) p.px(tx + 4 + Q.range(-50, 10) * a, ty + Q.range(-80, -20) * a + 300 * a * a, WOOD[3 + (j % 2)]) }
    })
    pop(p, 'THUNK', bx - 14, -78, ag - 0.03, C('#ffe066'))
  },
}

export const bombToss = {
  id: 'ranged/bomb-toss', name: 'Bomb toss', ...STAGE, duration: 2.8, scene: 'dungeon',
  desc: 'Light the fuse, lob the round bomb, it bounces once on the floor and goes off in a ball of fire and smoke.',
  tags: ['bomb', 'throw', 'explosion', 'fuse'],
  cast: { default: 'goblin-gunner', rigs: HUMANOID },
  shake: t => (t > 1.72 && t < 1.95 ? 2.5 : 0),
  draw(p, t, x) {
    const k = x.k, ax = -86, LIT = 0.35, REL = 0.95, B1 = 1.35, BOOM = 1.72, X1 = 18, X2 = 52
    const pose = track(t, [
      [0, { ...REST, fh: [10, -46], nh: [12, -44] }], [LIT, { ...REST, fh: [12, -48], nh: [14, -50], lean: 6, eyes: 'open', mouth: 'grit' }],
      [0.7, { ...REST, fh: [-16, -62], nh: [16, -40], lean: -10, crouch: 3, mouth: 'smile' }],
      [REL, { ...REST, fh: [22, -64], nh: [8, -40], lean: 12, crouch: 1, mouth: 'open' }], [1.5, { ...REST, nh: [14, -44], look: [1, 0] }],
      [BOOM, { ...REST, nh: [6, -66], fh: [-2, -66], crouch: 8, lean: -6, eyes: 'closed', mouth: 'grit' }],
      [2.1, { ...REST, nh: [6, -64], fh: [-2, -64], crouch: 6, eyes: 'closed', mouth: 'grit' }], [2.4, { ...REST, eyes: 'happy', mouth: 'smile' }], [2.8, { ...REST, fh: [10, -46], nh: [12, -44] }],
    ])
    const hand = handAt(ax, pose, k, 'fh')
    let bx, by, spin = 0
    if (t < REL) { bx = hand[0] + 2; by = hand[1] - 3 }
    else if (t < B1) { const u = seg(t, REL, B1); bx = lerp(hand[0], X1, u); by = lerp(hand[1] - 3, -5, u) - 46 * 4 * u * (1 - u); spin = u * 8 }
    else { const u = seg(t, B1, BOOM); bx = lerp(X1, X2, u); by = -5 - 18 * 4 * u * (1 - u); spin = 8 + u * 5 }
    const a = t - BOOM
    x.shadow(ax, 0, 12 * k)
    if (t > REL && a < 0) x.shadow(bx, 0, 5, -by)
    if (a > 0 && a < 1.05) for (let i = 0; i < 9; i++) { const Q = rng(300 + i); p.px(X2 + Q.range(-14, 14), Q.range(-1, 1), C(i % 2 ? '#1a1218' : '#2a2026')) }
    const drawBomb = () => {
      prop(p, bx - 8, by - 12, 18, 20, g => { ball(g, bx, by, 5, 5, ramp(['#14121c', '#262434', '#3e3c52', '#62607a', '#9a98b4'])); g.set(bx - 2, by - 3, H('#d8d6ec')); limb(g, [bx + 2, by - 4], [bx + 3, by - 6], 1.2, 1.2, STEEL) })
      if (t > LIT) { const fx = bx + 4 + Math.cos(spin) * 2, fy = by - 8 + Math.sin(spin); p.line(bx + 3, by - 6, fx, fy, C('#c8a878')); p.px(fx, fy, W); p.glow(fx, fy, 8, C('#ffb02c'), 0.7); for (let i = 0; i < 3; i++) x.sw.add(P.SPARK, fx, fy, (i - 1) * 40, -50, (t * 9 + i * 0.1) % 0.25, 0.25, 0, 1) }
      if (t > LIT - 0.02 && t < LIT + 0.12) sparkle(p, bx + 3, by - 7, 5, W, C('#ffb02c'), 0.8)
    }
    const behind = t < REL && pose.fh[0] < 2
    if (behind) drawBomb()
    x.cast({ t: lt(t, x), ...pose, x: ax, face: 1 })
    if (!behind && a < 0) drawBomb()
    dust(p, X1, 0, t - B1, { n: 4, size: 0.6 })
    if (a > 0) {
      if (a < 0.09) { p.disc(X2, -12, 10 + a * 160, W, 1); p.glow(X2, -14, 90, C('#fff6c0'), 0.9) }
      for (let i = 0; i < 16; i++) { const Q = rng(i + 11), ang = Q.next() * TAU, v = Q.range(8, 24), o = ease.outCubic(Math.min(1, a * 4)), u = clamp(a / Q.range(0.5, 0.85)); flame(p, X2 + Math.cos(ang) * v * o, -14 + Math.sin(ang) * v * 0.6 * o - a * Q.range(14, 36), u, 10 + Q.range(0, 6), i * 0.37) }
      for (let i = 0; i < 10; i++) { const Q = rng(80 + i), u = clamp((a - 0.15 - i * 0.02) / 0.7); if (u > 0 && u < 1) smoke(p, X2 + Q.range(-14, 14) + Math.sin(u * 4 + i) * 4, -16 - u * 50 - Q.range(0, 10), 4 + ease.outCubic(u) * 7, 0.85 * (1 - u)) }
      for (let i = 0; i < 18; i++) { const Q = rng(50 + i), ang = -Math.PI / 2 + Q.range(-1.4, 1.4), v = Q.range(70, 170), life = Q.range(0.5, 1.0); if (a < life) x.sw.add(P.EMBER, X2 + Math.cos(ang) * v * a, Math.min(0, -10 + Math.sin(ang) * v * a + 260 * a * a), Math.cos(ang) * v, Math.sin(ang) * v + 520 * a, a, life, 0, 1) }
      if (a < 0.3) flatRing(p, X2, 0, 10 + a * 180, 2 + a * 6, C(a < 0.12 ? '#ffffff' : '#ffe6a0'))
      p.glow(X2, -18, 70, C('#ff8a2a'), 0.6 * (1 - clamp(a / 0.8)))
      dust(p, X2, 0, a, { n: 9, size: 1.3, seed: 12, col: ['#8a8296', '#6a6276', '#4a4456'] })
    }
    pop(p, 'BOOM!', X2 - 14, -70, a - 0.05, C('#ff8a3a'))
  },
}

// ---------------------------------------------------------------- magic
const ARC = ['#ffffff', '#f0d8ff', '#c08aff', '#8a4ae8', '#4a2a9a'].map(C)
const orb = (p, x, y, r = 3, cols = ARC) => { p.glow(x, y, r * 5, cols[2], 0.55); p.disc(x, y, r + 1, cols[3], 1); p.disc(x, y, r, cols[2], 1); p.disc(x - 0.5, y - 0.5, r * 0.6, cols[1], 1); p.px(x - 1, y - 1, cols[0]) }
const bez = (a, c, b, u) => [(1 - u) * (1 - u) * a[0] + 2 * u * (1 - u) * c[0] + u * u * b[0], (1 - u) * (1 - u) * a[1] + 2 * u * (1 - u) * c[1] + u * u * b[1]]
const CASTP = { nf: [9, 0], ff: [-9, 0], nh: [10, -40], fh: [-6, -40] }

export const magicMissile = {
  id: 'magic/magic-missile', name: 'Magic missile', ...STAGE, duration: 3, scene: 'tower',
  desc: 'Three orbs of light gather at the fingertips, then curve away one by one and home in on the rival.',
  tags: ['missile', 'homing', 'arcane', 'spell'],
  cast: { default: 'skeleton-mage', rigs: HUMANOID }, foe: { default: 'goblin-gunner' },
  shake: t => ([1.12, 1.28, 1.44].some(h => t > h && t < h + 0.07) ? 1 : 0),
  draw(p, t, x) {
    const k = x.k, ax = -76, FX = 64, GO = [0.7, 0.86, 1.02], FL = 0.42, CTRL = [[-10, -120], [10, 10], [40, -96]]
    const AIMP = { ...CASTP, nh: [24, -52], fh: [-8, -44], lean: 8, mouth: 'open' }
    const pose = track(t, [[0, CASTP], [0.25, { ...CASTP, nh: [12, -60], fh: [-4, -48], lean: -4, eyes: 'closed', mouth: 'flat' }], [0.6, { ...CASTP, nh: [14, -62], fh: [-2, -50], lean: -4 }], [0.72, AIMP], [1.15, AIMP], [1.7, CASTP], [3, CASTP]])
    const hand = handAt(ax, pose, k), hits = GO.map(g => g + FL), last = hits.filter(h => t >= h).pop() ?? -9
    const fx = foeHit(t, last, FX, 8 + 4 * hits.filter(h => t >= h).length, x.D), tgt = [FX - 4, -40]
    x.shadow(fx.x, 0, 12); x.shadow(ax, 0, 13 * k)
    x.foe({ t: lt(t, x), ...fx })
    x.cast({ t: lt(t, x), ...pose, x: ax, face: 1 })
    GO.forEach((g, i) => {
      if (t > 0.2 && t < g) { const a = t * 7 + i * TAU / 3, gr = sm(0.2, 0.55, t); orb(p, hand[0] + Math.cos(a) * 7, hand[1] - 4 + Math.sin(a) * 4, 1 + gr * 1.5) }
      else if (t >= g && t < g + FL) {
        const ctl = [lerp(hand[0], tgt[0], 0.5) + CTRL[i][0], CTRL[i][1]]
        for (let j = 8; j >= 1; j--) { const uu = seg(t - j * 0.018, g, g + FL); if (uu <= 0) continue; const [qx, qy] = bez(hand, ctl, tgt, ease.inQuad(uu)); p.disc(qx, qy, Math.max(0.5, 2.4 - j * 0.28), ARC[j < 3 ? 1 : j < 6 ? 2 : 3], 1) }
        const [qx, qy] = bez(hand, ctl, tgt, ease.inQuad(seg(t, g, g + FL))); orb(p, qx, qy, 3.5)
      }
      impact(p, x.sw, tgt[0] + 2, tgt[1] + (i - 1) * 6, t - g - FL, { size: 0.7, n: 8, seed: 21 + i, dir: 1, ramp: ARC })
      pop(p, String(8 + i * 3), FX - 16 + i * 14, -84 - i * 5, t - g - FL - 0.03, ARC[1])
    })
    if (t > 0.2 && t < 1.02) p.glow(hand[0], hand[1] - 4, 16, ARC[2], 0.35)
  },
}

export const fireballCast = {
  id: 'magic/fireball-cast', name: 'Fireball cast', ...STAGE, duration: 2.8, scene: 'dungeon',
  desc: 'Fire swirls in between the hands into a growing ball, thrown forward to burst on the rival in flames.',
  tags: ['fire', 'fireball', 'charge', 'spell'],
  cast: { default: 'witch', rigs: HUMANOID }, foe: { default: 'orc' },
  shake: t => (t > 1.3 && t < 1.5 ? 2 : 0),
  draw(p, t, x) {
    const k = x.k, ax = -78, FX = 62, THROW = 0.98, HIT = 1.3
    const HOLD = { ...CASTP, nh: [16, -42], fh: [14, -52], lean: 4, crouch: 3, mouth: 'grit', eyes: 'angry' }
    const pose = track(t, [[0, CASTP], [0.25, HOLD], [0.8, { ...HOLD, nh: [8, -44], fh: [6, -54], lean: -4 }], [THROW, { ...CASTP, nh: [30, -50], fh: [24, -54], lean: 16, crouch: 2, nf: [12, 0], ff: [-10, 0], mouth: 'open' }], [1.6, { ...CASTP, nh: [20, -46], lean: 6 }], [2.2, { ...CASTP, eyes: 'happy', mouth: 'smile' }], [2.8, CASTP]])
    const n = handAt(ax, pose, k), f = handAt(ax, pose, k, 'fh'), mid = [(n[0] + f[0]) / 2 + 4 * k, (n[1] + f[1]) / 2]
    const fx = foeHit(t, HIT, FX, 22, x.D), tgt = [FX - 6, -46], a = t - HIT
    x.shadow(fx.x, 0, 17); x.shadow(ax, 0, 13 * k)
    x.foe({ t: lt(t, x), ...fx })
    x.cast({ t: lt(t, x), ...pose, x: ax, face: 1 })
    const grow = sm(0.25, 0.9, t)
    if (t > 0.2 && t < THROW) {
      for (let i = 0; i < 14; i++) { const Q = rng(i), u = (t * 1.8 + Q.next()) % 1, ang = Q.next() * TAU + u * 4, r = 22 * (1 - u); p.px(mid[0] + Math.cos(ang) * r, mid[1] + Math.sin(ang) * r * 0.7, FIRE_RAMP[2 + (i % 4)]) }
      for (let i = 0; i < 5; i++) firePuff(p, mid[0] + Math.cos(t * 14 + i * 1.3) * 3 * grow, mid[1] + Math.sin(t * 14 + i * 1.3) * 3 * grow, 0.6, 3 + 6 * grow, i * 0.2, FIRE_RAMP)
      p.disc(mid[0], mid[1], 1 + 2 * grow, FIRE_RAMP[0], 1); p.glow(mid[0], mid[1], 12 + 16 * grow, FIRE_RAMP[3], 0.5)
    } else if (t >= THROW && t < HIT) {
      const u = seg(t, THROW, HIT), bx = lerp(mid[0], tgt[0], u), by = lerp(mid[1], tgt[1], u)
      for (let i = 1; i < 10; i++) { const Q = rng(i + Math.floor(t * 30)); firePuff(p, bx - i * 5 + Q.range(-1, 1), by + Q.range(-2, 2) - i * 0.3, 1 - i / 10, 6 - i * 0.4, i * 0.31, FIRE_RAMP) }
      firePuff(p, bx, by, 0.9, 8, 0.1, FIRE_RAMP); p.disc(bx + 1, by, 3, FIRE_RAMP[0], 1); p.glow(bx, by, 30, FIRE_RAMP[3], 0.7)
    }
    if (a > 0) {
      if (a < 0.08) { p.disc(tgt[0], tgt[1], 8 + a * 120, W, 1); p.glow(tgt[0], tgt[1], 70, C('#fff6c0'), 0.9) }
      for (let i = 0; i < 12; i++) { const Q = rng(30 + i), ang = Q.next() * TAU, v = Q.range(6, 22), o = ease.outCubic(Math.min(1, a * 4)), u = clamp(a / Q.range(0.45, 0.8)); flame(p, tgt[0] + 4 + Math.cos(ang) * v * o, tgt[1] + Math.sin(ang) * v * o - a * 26, u, 9 + Q.range(0, 5), i * 0.29) }
      for (let i = 0; i < 9; i++) { const Q = rng(60 + i), u = clamp((a - 0.12 - i * 0.03) / 0.9); if (u > 0 && u < 1) smoke(p, tgt[0] + Q.range(-10, 12) + Math.sin(u * 4 + i) * 3, tgt[1] - 6 - u * 44, 3 + ease.outCubic(u) * 6, 0.8 * (1 - u)) }
      for (let i = 0; i < 14; i++) { const Q = rng(70 + i), ang = Q.range(-2.6, 0.4), v = Q.range(60, 150), life = Q.range(0.4, 0.9); if (a < life) x.sw.add(P.EMBER, tgt[0] + Math.cos(ang) * v * a, Math.min(0, tgt[1] + Math.sin(ang) * v * a + 240 * a * a), Math.cos(ang) * v, Math.sin(ang) * v + 480 * a, a, life, 0, 1) }
      p.glow(tgt[0], tgt[1], 60, C('#ff8a2a'), 0.5 * (1 - clamp(a / 0.7)))
    }
    pop(p, '-32', FX + 4, -96, a - 0.05, C('#ff8a3a'))
  },
}

export const meteorCall = {
  id: 'magic/meteor-call', name: 'Meteor call', ...STAGE, duration: 3.4, scene: 'night',
  desc: 'Staff raised to the sky: a meteor streaks down onto a warned spot and blasts a smoking crater into the ground.',
  tags: ['meteor', 'fire', 'impact', 'crater', 'spell'],
  cast: { default: 'witch', rigs: HUMANOID },
  shake: t => (t > 1.25 && t < 1.65 ? 3 * (1 - seg(t, 1.25, 1.65)) + 0.5 : 0),
  draw(p, t0, x) {
    const k = x.k, ax = -84, IX = 48, F0 = 0.6, F1 = 1.25, t = hitstop(t0, F1, 0.06), di = t - F1
    const RAISE = { ...CASTP, nh: [8, -84], fh: [-8, -50], lean: -6, eyes: 'closed', mouth: 'open' }
    const pose = track(t, [[0, CASTP], [0.35, RAISE], [F1, { ...RAISE, eyes: 'open', look: [1, -0.4] }], [F1 + 0.1, { ...CASTP, nh: [6, -70], fh: [-14, -56], lean: -14, crouch: 4, eyes: 'closed', mouth: 'grit' }], [2.2, { ...CASTP, nh: [8, -50], eyes: 'happy', mouth: 'smile' }], [3.4, CASTP]])
    const S0 = [94, -124], ang = Math.atan2(-6 - S0[1], IX - S0[0])
    x.shadow(ax, 0, 13 * k)
    if (t > F0 && di < 0) { const q = seg(t, F0, F1), per = lerp(0.2, 0.06, q), on = (t - F0) % per < per * 0.55; p.ellipse(IX, 1, 6 + 16 * q, 1.5 + 2.5 * q, C('#05040c'), 0.3 + 0.4 * q); flatRing(p, IX, 1, 20, 4, C(on ? '#ff4a3a' : '#7a1a14')); if (on) p.glow(IX, 0, 20, C('#ff4a3a'), 0.25) }
    if (di >= 0 && di < 1.45) {
      const q = ease.outCubic(seg(di, 0, 0.12))
      p.ellipse(IX, 1, 18 * q, 3.4 * q, C('#2a1e26')); p.ellipse(IX, 1.5, 14 * q, 2.2 * q, C('#120c14'))
      for (const sg of [-1, 1]) for (let j = 0; j < 4; j++) { p.px(IX + sg * (17 + j * 2) * q, -(3 - j) * 0.7, C('#9a8478')); p.px(IX + sg * (17 + j * 2) * q, -(3 - j) * 0.7 + 1, C('#4a3a34')) }
      for (let i = 0; i < 12; i++) { const Q = rng(400 + i), aa = Q.next() * TAU, r = Q.next() * 0.85, br = 1 - seg(di, 0.3 + Q.next() * 0.7, 1.6); if (br > 0) { const ex = IX + Math.cos(aa) * 13 * r * q, ey = 1 + Math.sin(aa) * 2 * r * q; p.px(ex, ey, br > 0.5 ? FIRE_RAMP[2] : FIRE_RAMP[5]); p.glow(ex, ey, 4, FIRE_RAMP[3], 0.3 * br) } }
    }
    x.cast({ t: lt(t, x), ...pose, x: ax, face: 1 })
    const tip = handAt(ax, pose, k)
    if (t > 0.3 && di < 0.2) { const g = sm(0.3, 0.6, t) * (1 - sm(F1, F1 + 0.2, t)); p.glow(tip[0] + 4, tip[1] - 22 * k, 18, FIRE_RAMP[3], 0.6 * g); sparkle(p, tip[0] + 4, tip[1] - 22 * k, 4 * g, W, FIRE_RAMP[2], 0.8) }
    if (t > 0.4 && di < 0) {
      const q = ease.inCubic(seg(t, F0, F1)), mx = lerp(S0[0], IX, q), my = lerp(S0[1], -6, q), grow = seg(t, 0.4, F0)
      if (t < F0) { p.glow(S0[0] - 4, S0[1] + 14, 8 + 10 * grow, FIRE_RAMP[3], 0.7 * grow); p.disc(S0[0] - 4, S0[1] + 14, 1 + grow * 1.5, FIRE_RAMP[1], 1) }
      else {
        const R = rng(1 + Math.floor(t * 30)), L = 6 + 12 * q
        for (let j = L; j >= 1; j--) { const back = j * 3.2 * (0.6 + q), px = mx - Math.cos(ang) * back + R.range(-1, 1), py = my - Math.sin(ang) * back + R.range(-1, 1), u2 = j / L; p.disc(px, py, Math.max(1, 5.5 - 4 * u2), u2 < 0.2 ? FIRE_RAMP[1] : u2 < 0.45 ? FIRE_RAMP[3] : u2 < 0.7 ? FIRE_RAMP[5] : C('#8a8296'), u2 < 0.7 ? 1 : 0.6) }
        p.glow(mx, my, 26, FIRE_RAMP[3], 0.7)
        prop(p, mx - 9, my - 9, 19, 19, g => ball(g, mx - Math.cos(ang), my - Math.sin(ang), 4.5, 4.5, ramp(['#2a1e1a', '#4a3a32', '#6a5a52', '#9a8478', '#c8b0a0'])))
        p.disc(mx + Math.cos(ang) * 4, my + Math.sin(ang) * 4, 2, FIRE_RAMP[0], 1)
      }
    }
    if (di >= 0) {
      const f = Math.floor(di * 30)
      if (f < 3) p.glow(IX, -8, 90, C('#fff2d0'), [0.9, 0.55, 0.3][f])
      const rb = (6 + 20 * ease.outCubic(seg(di, 0, 0.25))) * (1 - seg(di, 0.45, 0.9)), ab = 1 - seg(di, 0.5, 0.9)
      if (rb > 0.5) for (let i = 0; i < 12; i++) { const Q = rng(500 + i), aa = Q.next() * TAU, v = Q.range(0, rb * 0.8); flame(p, IX + Math.cos(aa) * v, -rb * 0.6 + Math.sin(aa) * v * 0.7 - di * 14, seg(di, 0, 0.85) * (0.7 + Q.next() * 0.3), rb * 0.7, i * 0.41) }
      if (di < 0.1) p.disc(IX, -8, 6, W, 1)
      for (let r = 0; r < 2; r++) { const q = seg(di, r * 0.08, 0.5 + r * 0.1); if (q > 0 && q < 0.8) flatRing(p, IX, 1, 10 + 90 * ease.outCubic(q), 2 + 5 * q, FIRE_RAMP[r ? 3 : 0]) }
      for (let i = 0; i < 14; i++) { const Q = rng(600 + i), aa = -Math.PI / 2 + Q.range(-1.2, 1.2), v = Q.range(50, 110), g = 220, vx = Math.cos(aa) * v, vy = Math.sin(aa) * v; let px = IX + vx * di, py = -4 + vy * di + 0.5 * g * di * di; if (py > 0) { py = 0; px = IX + vx * (-2 * vy / g) } const al = 1 - seg(di, 1.0, 1.5); if (al > 0) { p.dot(px, py, C(i % 3 ? '#6a5a52' : '#ffb02c'), al); p.dot(px + 1, py, C('#3a2e2a'), al) } }
      for (let i = 0; i < 18; i++) { const Q = rng(700 + i), aa = -Math.PI / 2 + Q.range(-1.4, 1.4), v = Q.range(80, 180), life = Q.range(0.3, 0.6); if (di < life) x.sw.add(P.SPARK, IX + Math.cos(aa) * v * di, -4 + Math.sin(aa) * v * di + 200 * di * di, Math.cos(aa) * v, Math.sin(aa) * v + 400 * di, di, life, 0, 1) }
      for (let i = 0; i < 12; i++) { const Q = rng(800 + i), u = clamp((di - 0.2 - i * 0.03) / 1.5); if (u > 0 && u < 1) smoke(p, IX + Q.range(-16, 16) + Math.sin(u * 5 + i) * 5, -6 - u * Q.range(40, 70), 3 + ease.outCubic(u) * 8, 0.8 * (1 - u), '#5a546a', '#8a8496') }
      for (let i = 0; i < 7; i++) { const Q = rng(900 + i), u = seg(di, 0.8 + Q.next() * 0.2, 1.9 + Q.next() * 0.1); if (u > 0 && u < 1) smoke(p, IX - 18 + i * 6 + Q.range(-2, 2) + u * Q.range(-6, 6), -3 - Q.range(0, 4) - u * Q.range(4, 14), (4 + Q.range(0, 3)) * (0.6 + 0.6 * Math.sin(u * Math.PI)), 0.85 * Math.sin(u * Math.PI), '#5a546a', '#8a8496') }
    }
    dust(p, IX, 0, di, { n: 10, size: 1.5, seed: 33 })
  },
}

export const teleportBlink = {
  id: 'magic/teleport-blink', name: 'Teleport blink', ...STAGE, duration: 2.8, scene: 'tower',
  desc: 'Vanishes in a puff of sparks, reappears across the stage with a flash, then blinks back home.',
  tags: ['teleport', 'blink', 'sparks', 'spell'],
  cast: { default: 'skeleton-mage', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, A = -70, B = 70, OUT = [0.75, 2.15], IN = [0.9, 2.3]
    const side = t >= IN[0] && t < OUT[1] ? 1 : 0, ax = side ? B : A, face = side ? -1 : 1
    const gone = (t >= OUT[0] && t < IN[0]) || (t >= OUT[1] && t < IN[1])
    const lastIn = t >= IN[1] ? IN[1] : t >= IN[0] ? IN[0] : IN[1] - 2.8, nextOut = t < OUT[0] ? OUT[0] : t < OUT[1] ? OUT[1] : OUT[0] + 2.8
    const ai = t - lastIn, ao = nextOut - t, wind = sm(0.35, 0, ao)
    const pose = { ...CASTP, crouch: 6 * wind + 7 * (1 - sm(0, 0.3, ai)), lean: 6 * wind, nh: [12 + 4 * wind, -44 - 20 * wind], fh: [-6, -40 + 2 * wind], eyes: wind > 0.5 ? 'closed' : ai < 0.4 ? 'open' : 'happy', mouth: ai > 0.3 && ai < 1 ? 'smile' : 'flat', flash: ao < 0.07 || ai < 0.07 ? 1 : 0 }
    const S = x.spec.skel, hgt = (S.hip + S.torso + S.headUp + 12) * k
    for (const [at, X] of [[IN[1] - 2.8, A], [OUT[0], A], [IN[0], B], [OUT[1], B], [IN[1], A]]) { const a = t - at; for (let i = 0; i < 6; i++) { const Q = rng(Math.round((((at % 2.8) + 2.8) % 2.8) * 10) * 17 + i), u = a / 0.6; if (u > 0 && u < 1) { const r = 3 + u * 5, sx = X + Q.range(-12, 12), sy = -Q.range(4, hgt) - u * 10; p.disc(sx, sy, r, ARC[4], 0.75 * (1 - u)); p.disc(sx - 1, sy - 1, r * 0.6, ARC[3], 0.75 * (1 - u)) } } }
    if (!gone) { x.shadow(ax, 0, 13 * k); x.cast({ t: lt(t, x), ...pose, x: ax, face }) }
    if (wind > 0) for (let i = 0; i < 10; i++) { const Q = rng(i), u = (t * 2 + Q.next()) % 1, r = 26 * (1 - u), an = Q.next() * TAU; p.px(ax + Math.cos(an) * r, -hgt * 0.5 + Math.sin(an) * r, ARC[1 + (i % 3)]) }
    for (const [at, X] of [[IN[1] - 2.8, A], [OUT[0], A], [IN[0], B], [OUT[1], B], [IN[1], A]]) {
      const a = t - at
      if (a < 0 || a > 0.7) continue
      if (a < 0.14) { const u = a / 0.14, w = (1 - u) * 5; p.rect(X - w / 2, -hgt - 6, Math.max(1, w), hgt + 6, W); p.glowLine(X, -hgt - 6, X, 0, 10, ARC[2], 0.7 * (1 - u)) }
      for (let i = 0; i < 16; i++) { const Q = rng(Math.round((((at % 2.8) + 2.8) % 2.8) * 10) * 31 + i), an = Q.next() * TAU, v = Q.range(30, 80), life = Q.range(0.35, 0.7); if (a < life) { const u = a / life, sx = X + Math.cos(an) * v * ease.outCubic(u) * 0.6, sy = -hgt * 0.5 + Math.sin(an) * v * ease.outCubic(u) * 0.6 + 20 * u * u; if (i % 3) p.px(sx, sy, ARC[u < 0.4 ? 0 : 2]); else sparkle(p, sx, sy, 3 * (1 - u), W, ARC[2], 0.7) } }
      p.glow(X, -hgt * 0.5, 40, ARC[2], 0.5 * (1 - a / 0.7))
    }
    for (const [o, i, X0, X1] of [[OUT[0], IN[0], A, B], [OUT[1], IN[1], B, A]]) if (t > o && t < i) { const u = seg(t, o, i), hx = lerp(X0, X1, ease.inOutQuad(u)); p.glowLine(lerp(X0, X1, Math.max(0, u - 0.3)), -hgt * 0.5, hx, -hgt * 0.5, 4, ARC[2], 0.6); p.line(lerp(X0, X1, Math.max(0, u - 0.15)), -hgt * 0.5, hx, -hgt * 0.5, ARC[1]); sparkle(p, hx, -hgt * 0.5, 3, W, ARC[2], 0.8) }
  },
}

const SHIELD = ['#ffffff', '#c8f4ff', '#6ad0ff', '#2a7ad0'].map(C)
export const shieldBubble = {
  id: 'magic/shield-bubble', name: 'Shield bubble', ...STAGE, duration: 3, scene: 'wall',
  desc: 'Hands up, a glowing bubble swells around the body; incoming arrows ping off its surface and spin away.',
  tags: ['shield', 'barrier', 'block', 'spell'],
  cast: { default: 'robot', rigs: HUMANOID },
  shake: t => ([1.12, 1.42, 1.72].some(h => t > h && t < h + 0.06) ? 1 : 0),
  draw(p, t, x) {
    const k = x.k, ax = -40, S = x.spec.skel, hgt = (S.hip + S.torso + S.headUp + 14) * k, R = hgt * 0.5 + 10, cy = -R + 3
    const HITS = [1.12, 1.42, 1.72], YS = [-0.45, 0.2, -0.1], last = HITS.filter(h => t >= h).pop() ?? -9, hb = 1 - sm(0, 0.2, t - last)
    const up = sm(0.25, 0.55, t) * (1 - sm(2.4, 2.75, t)), grow = ease.outBack(seg(t, 0.4, 0.75)) * (1 - sm(2.45, 2.65, t))
    const pose = { ...CASTP, nh: [lerp(10, 22, up), lerp(-40, -68, up)], fh: [lerp(-6, 14, up), lerp(-40, -74, up)], lean: up * 4 - hb * 6, crouch: up * 3 + hb * 3, eyes: hb > 0.5 ? 'closed' : 'open', mouth: up > 0.5 ? 'grit' : 'smile' }
    x.shadow(ax, 0, 13 * k)
    x.cast({ t: lt(t, x), ...pose, x: ax, face: 1 })
    if (grow > 0.02) {
      const r = R * grow, wob = Math.sin(t * 7) * 0.03 + hb * 0.06 * Math.sin(t * 60)
      p.glowRing(ax, cy, r, 6, SHIELD[2], 0.35 + hb * 0.3)
      for (let i = 0; i < 28; i++) { const an = i / 28 * TAU + t * 0.8, rr = r * (0.55 + 0.25 * Math.sin(i * 2.3)); if (i % 2) p.px(ax + Math.cos(an) * rr, cy + Math.sin(an) * rr, SHIELD[2]) }
      bubble(p, ax, cy, r, SHIELD, 1, wob); p.ring(ax, cy, r - 1, 1, SHIELD[hb > 0.3 ? 0 : 2])
    }
    if (t > 2.45 && t < 2.9) for (let i = 0; i < 16; i++) { const u = seg(t, 2.45, 2.9), an = i / 16 * TAU, rr = R * (1 + u * 0.5); sparkle(p, ax + Math.cos(an) * rr, Math.min(-2, cy + Math.sin(an) * rr - u * 10), 3 * (1 - u), W, SHIELD[2], 0.7) }
    HITS.forEach((h, i) => {
      const yy = cy + YS[i] * R, hx = ax + Math.sqrt(Math.max(0, R * R - (yy - cy) ** 2)), a = t - h
      if (a < 0 && a > -0.3) { const u = seg(a, -0.3, 0), px = lerp(140, hx, u); arrow(p, px, yy, 0 + Math.PI, 14) ; smear(p, [[px + 34, yy], [px + 14, yy]], W, 0.5) }
      else if (a >= 0 && a < 0.8) { const px = hx + 160 * a, py = yy - 150 * a + 120 * a * a; arrow(p, px, py, Math.PI + a * 18, 14) }
      if (a >= 0 && a < 0.25) { const u = a / 0.25; p.arc(hx, yy, 3 + u * 12, 1, -1.2, 1.2, SHIELD[u < 0.4 ? 0 : 1], 1 - u); p.glow(hx, yy, 18, SHIELD[1], 0.7 * (1 - u)) }
      impact(p, x.sw, hx, yy, a, { size: 0.5, n: 8, seed: 50 + i, ramp: ['#ffffff', '#e0faff', '#8ae0ff', '#4aa8f0', '#2a6ab8'].map(C) })
    })
    pop(p, 'BLOCK', ax + R - 12, cy - R - 6, t - HITS[0] - 0.05, SHIELD[1])
  },
}

const TOX = ['#eaffb8', '#b4e060', '#78b23a', '#46762a', '#24421c'].map(C)
export const poisonCloud = {
  id: 'magic/poison-cloud', name: 'Poison cloud', ...STAGE, duration: 3.2, scene: 'dungeon',
  desc: 'A vial lobbed at the rival shatters into a green bubbling cloud that rises around them; they cough and wheeze.',
  tags: ['poison', 'gas', 'potion', 'spell'],
  cast: { default: 'mushroom-chef', rigs: HUMANOID }, foe: { default: 'brawler', alt: ['robot', 'pirate', 'astronaut'] },
  draw(p, t, x) {
    const k = x.k, ax = -84, FX = 56, REL = 0.7, SMASH = 1.12, COUGH = [1.45, 1.8, 2.15, 2.5]
    const pose = track(t, [[0, { ...REST, fh: [8, -48] }], [0.45, { ...REST, fh: [-16, -60], lean: -8, crouch: 3, mouth: 'grit' }], [REL, { ...REST, fh: [22, -64], lean: 12, mouth: 'open' }], [1.2, { ...REST, look: [1, 0] }], [1.6, { ...REST, eyes: 'happy', mouth: 'smile' }], [2.8, REST], [3.2, { ...REST, fh: [8, -48] }]])
    const hand = handAt(ax, pose, k, 'fh'), a = t - SMASH, cl = sm(0, 0.4, a) * (1 - sm(2.3, 2.9, t))
    const cg = COUGH.reduce((m, c) => { const d = t - c; return d > 0 && d < 0.3 ? Math.max(m, Math.sin(d / 0.3 * Math.PI)) : m }, 0)
    const sick = sm(0.1, 0.35, a) * (1 - sm(2.7, 3.0, t))
    const fx = { ...mixPose(IDLE_FOE(t, x.D), { nh: [10, -34 + cg * 6], fh: [2, -54], nf: [7, 0], ff: [-7, 0], lean: 10 + cg * 14, crouch: 2 + cg * 4, eyes: sick > 0.5 ? (cg > 0.3 ? 'closed' : 'hurt') : 'open', mouth: cg > 0.2 ? 'open' : 'frown' }, sick), x: FX }
    x.shadow(fx.x, 0, 17); x.shadow(ax, 0, 12 * k)
    const puffs = (back) => { for (let i = 0; i < 18; i++) { const Q = rng(i + 3), b = i % 3 !== 0; if (b !== back) continue; const ph = (t * 0.35 + Q.next()) % 1, px = FX - 6 + Q.range(-20, 20) * (0.7 + ph * 0.6) + Math.sin(t * 2 + i) * 3, py = -8 - ph * 92 * cl, r = (7 + Q.range(0, 6)) * (0.5 + cl * 0.7) * (1 + ph * 0.3), al = (back ? 0.62 : 0.5) * cl * Math.sin(Math.min(1, ph * 1.2) * Math.PI); if (al < 0.05) continue; p.disc(px, py, r, TOX[back ? 4 : 3], al); p.disc(px - r * 0.2, py - r * 0.3, r * 0.75, TOX[back ? 3 : 2], al); p.disc(px - r * 0.35, py - r * 0.5, r * 0.35, TOX[1], al) } }
    if (a > 0) { puffs(true); p.glow(FX, -24, 60, TOX[2], 0.35 * cl) }
    x.foe({ t: lt(t, x), ...fx })
    x.cast({ t: lt(t, x), ...pose, x: ax, face: 1 })
    if (t < SMASH) {
      let vx = hand[0] + 1, vy = hand[1] - 4, spin = 0.4
      if (t >= REL) { const u = seg(t, REL, SMASH); vx = lerp(hand[0], FX - 14, u); vy = lerp(hand[1] - 4, -4, u) - 36 * 4 * u * (1 - u); spin = u * 9 }
      prop(p, vx - 9, vy - 11, 19, 21, g => { const s = Math.sin(spin), c = Math.cos(spin), at = (dx, dy) => [vx + dx * c - dy * s, vy + dx * s + dy * c]; ball(g, vx, vy, 4, 4, ramp(['#1a3a10', '#2a6a1a', '#4aa82a', '#8ae04a', '#d8ffa0'])); limb(g, at(0, -3), at(0, -6), 1.4, 1.2, ramp(['#4a5a6a', '#8a9aaa', '#c8d8e8'])); limb(g, at(0, -6), at(0, -8), 1.3, 1.3, WOOD) })
      p.glow(vx, vy, 8, TOX[1], 0.3)
    }
    if (a > 0 && a < 0.7) for (let i = 0; i < 10; i++) { const Q = rng(200 + i), vx2 = Q.range(-70, 70), vy2 = Q.range(-120, -40); let px = FX - 14 + vx2 * a, py = -4 + vy2 * a + 400 * a * a; if (py > 0) py = 0; p.px(px, py, i % 2 ? C('#dff4ff') : TOX[1]); if (i % 3 === 0) p.px(px + 1, py, C('#8ab4c8')) }
    if (a > 0 && a < 0.12) { p.glow(FX - 14, -6, 30, TOX[1], 0.8); sparkle(p, FX - 14, -6, 6, W, TOX[1], 0.8) }
    if (a > 0) { puffs(false); for (let i = 0; i < 8; i++) { const Q = rng(250 + i), ph = (t * 0.9 + Q.next()) % 1, bx = FX + Q.range(-24, 24), by = -4 - ph * 70; if (cl > 0.2) { if (ph < 0.85) bubble(p, bx + Math.sin(ph * 9 + i) * 2, by, 1.5 + ph * 2, [C('#ffffff'), TOX[0], TOX[2], TOX[4]], cl); else sparkle(p, bx, by, 2, W, TOX[0], 0.6 * cl) } } }
    const kf = character(x.foeId).k
    COUGH.forEach((c, i) => { const d = t - c; if (d > 0.08 && d < 0.6 && sick > 0) { const u = (d - 0.08) / 0.52; for (let j = 0; j < 3; j++) p.disc(FX - 14 * kf - u * (16 + j * 6), -66 * kf + j * 3 - u * 6, 1.5 + u * 3, j ? C('#9ab070') : C('#c8d8a0'), 0.85 * (1 - u)) } })
    if (sick > 0) for (const c of [COUGH[0], COUGH[2] + 0.2]) pop(p, 'COUGH!', FX - 24, -104 * kf, t - c, TOX[0])
  },
}
