// Batch 3, part 4: rewards (coin magnet, xp orbs, trophy, key), transitions (iris, pixel dissolve, curtain call,
// door) and particles (fireflies, fireworks). Props are drawn into grids, lit from the top-left with the cast's outline.
import { C, W, track, hitstop, impact, dust, smear, pop, sm, seg, ease, clamp, lerp, TAU, P, rng, sparkle, flare } from './_fx.js'
import { Grid } from '../vendor/pixelfx/critters-lib.js'
import { mix, createFrame, painterFor } from '../vendor/pixelfx/index.js'
import { ramp, s3, block, limb, outlineFn, INK } from '../cast/kit.js'
import { character, drawCharacter, shadowUnder, joints, POSE } from '../cast/index.js'
import { SCENES } from '../scenes.js'
import { stride } from './movement.js'

const STAGE = { size: [256, 160], origin: [128, 140], fps: 30, loop: true }
const TALL = { size: [256, 160], origin: [128, 152], fps: 30, loop: true }
const HUMANOID = ['S', 'M', 'L'], SM = ['S', 'M']
const REST = { nf: [7, 0], ff: [-7, 0], nh: [8, -38], fh: [-6, -40], lean: 0, crouch: 0, tilt: 0, weapon: 0, eyes: 'open', mouth: 'smile', look: [0.4, 0] }
const WOOD = ramp(['#22120a', '#42240f', '#64381a', '#8a5226', '#b07434', '#d49a52'])
const IRON = ramp(['#121018', '#22202c', '#363442', '#52505f', '#767688', '#a6a8b8'])
const GOLD = ramp(['#5a2a10', '#a8601a', '#e8a01a', '#ffd23a', '#fff0a0', '#ffffff'])
const STONE = ramp(['#1e1a28', '#3a3648', '#5a566c', '#868298', '#b8b4c8', '#dcd8e8'])
const RED = ramp(['#2e0610', '#5a0c1c', '#8e1628', '#c42a38', '#ee5a5a', '#ffa08a'])
const PARTY = ['#ff4d6d', '#ffd23f', '#3ec1ff', '#7ae05a', '#c77dff', '#ff9f40'].map(C)
const SOFTOL = mix(INK, C('#6a5a7a'), 0.45), BLACK = C('#07060c')

// ---------- helpers
// Secondary-motion clock for the cast: periodic over the loop so tails and capes never jump.
const lt = x => 8 * Math.sin((TAU * x.t) / x.D)
// Loop-safe idle sway: a whole number of breaths per loop of length D.
const breath = (t, D) => Math.sin(t * TAU * Math.max(1, Math.round(6 * D / TAU)) / D)
// World position of a joint of the cast in a pose.
function at(x, pose, key) { const Q = { ...POSE, ...pose }, q = joints(x.spec, Q)[key]; return [Q.x + (Q.face < 0 ? -1 : 1) * q[0], Q.y - Q.lift + q[1]] }
// A prop drawn into a grid, wrapped in the cast's per-side outline.
function prop(p, x0, y0, w, h, fn) { const g = new Grid(Math.floor(x0), Math.floor(y0), Math.ceil(w), Math.ceil(h)); fn(g); g.outline(outlineFn(SOFTOL)); g.draw(p); return g }
const slab = (g, cx, cy, rx, ry, R, n = 6, b = R.length - 1.6) => block(g, cx, cy, rx, ry, n, (u, v) => s3(R, b - u * 0.9 - v * 1.3))
// Walk along stops [[t, x], ...]: position, whether stepping, and heading.
function walk(t, stops) {
  for (let i = 0; i < stops.length - 1; i++) { const [t0, x0] = stops[i], [t1, x1] = stops[i + 1]; if (t >= t0 && t < t1) return { x: lerp(x0, x1, seg(t, t0, t1)), on: x0 !== x1, dir: x1 >= x0 ? 1 : -1 } }
  return { x: stops[stops.length - 1][1], on: false, dir: 1 }
}
// Run fn, then keep what it drew only where keep(x, y) holds, darkened toward `dark` by k (clip into a doorway).
function clipped(p, fn, keep, k = 0, dark = BLACK) {
  const f = p.frame, c0 = f.color.slice(), l0 = f.light.slice()
  fn()
  for (let i = 0; i < f.color.length; i++) if (f.color[i] !== c0[i] || f.light[i] !== l0[i]) {
    const lx = (i % f.w) - p.tx + 0.5, ly = ((i / f.w) | 0) - p.ty + 0.5
    if (!keep(lx, ly)) { f.color[i] = c0[i]; f.light[i] = l0[i] } else if (k > 0 && f.color[i] !== c0[i]) f.color[i] = mix(f.color[i], dark, k)
  }
}
// Upright spinning coin centred on (x, y); spin -1..1 is the face turned to us.
function coin(p, x, y, spin) {
  const w = Math.max(0.7, 3.4 * Math.abs(spin))
  p.ellipse(x + 0.5, y + 0.5, w + 1.2, 4.6, INK); p.ellipse(x, y, w + 0.4, 4, GOLD[1]); p.ellipse(x - 0.4, y - 0.4, Math.max(0.5, w - 0.5), 3.3, GOLD[w > 2 ? 3 : 2])
  if (w > 2) { p.line(x, y - 2, x, y + 2, GOLD[2]); p.px(x - w * 0.5, y - 2, GOLD[5]) }
}
// A coin lying on the floor at (x, -lift).
function coinFlat(p, x, lift = 0) { const y = -1.5 - lift; p.ellipse(x + 0.5, y + 0.5, 4.6, 2, INK); p.ellipse(x, y, 3.8, 1.4, GOLD[2]); p.rect(x - 2, y - 1, 4, 1, GOLD[4]); p.px(x - 2, y - 1, GOLD[5]) }

// ---------- rewards
const MAG = ramp(['#3a0a0e', '#7a1420', '#c02a30', '#ee5048', '#ff9a84', '#ffd8c8'])
const STEEL = ramp(['#1f2433', '#353d52', '#556078', '#7f8ba3', '#b8c3d6', '#f2f6ff'])
// Horseshoe magnet gripped at (hx, hy), its open end pointing along angle a; returns the point between the tips.
function magnet(p, hx, hy, a) {
  const ca = Math.cos(a), sa = Math.sin(a)
  prop(p, hx - 24, hy - 24, 48, 48, g => g.shade(hx - 23, hy - 23, hx + 23, hy + 23, (qx, qy) => {
    const dx = qx - hx, dy = qy - hy, u = dx * ca + dy * sa - 6, v = -dx * sa + dy * ca
    let tip = false
    if (u < 0) { const r = Math.hypot(u, v); if (r < 3 || r > 8.5) return 0 } else { if (u > 11 || Math.abs(v) < 3 || Math.abs(v) > 8.5) return 0; tip = u > 7.5 }
    const l = 3.6 - (dx + dy) / 12 - (Math.abs(v) < 4.2 || Math.hypot(Math.min(u, 0), v) < 4.2 ? 1 : 0) + (Math.abs(v) > 7.6 && v < 0 ? 0.8 : 0)
    return tip ? s3(STEEL, l + 1.4) : s3(MAG, l)
  }))
  return [hx + ca * 17, hy + sa * 17]
}
export const coinMagnet = {
  id: 'rewards/coin-magnet', name: 'Coin magnet', ...STAGE, duration: 4.4, scene: 'plaza',
  desc: 'Holds up a horseshoe magnet: coins scattered on the floor jiggle, lift and zip into it one by one while a counter ticks up; then a fresh handful rains down.',
  tags: ['magnet', 'coins', 'collect', 'counter', 'reward', 'ui'],
  cast: { default: 'robot', rigs: HUMANOID },
  draw(p, t, x) {
    const D = this.duration, k = x.k, ax = -96, DOWN = 3.05, CX = [-46, -28, -12, 6, 22, 40, 60, 80, 102]
    const raise = ease.outBack(seg(t, 0.45, 0.75)) * (1 - ease.inOutQuad(seg(t, DOWN, DOWN + 0.35))), r = clamp(raise)
    const ps = { ...REST, x: ax, face: 1, t: lt(x), crouch: sm(0.2, 0.45, t) * (1 - sm(0.45, 0.6, t)) * 6 + breath(t, D) * 0.6, lean: -5 * r,
      nh: [lerp(10, 24, raise), lerp(-36, -62, raise)], fh: [lerp(-6, -2, r), lerp(-40, -46, r)], mouth: r > 0.6 ? 'open' : 'smile', eyes: t > 2.95 && t < 3.4 ? 'happy' : 'open', look: [0.8, 0.4 * r] }
    const on = sm(0.75, 0.85, t) * (1 - sm(DOWN - 0.1, DOWN, t))
    x.shadow(ax, 0, 13 * k)
    x.cast(ps)
    const H = at(x, ps, 'nh'), TC = magnet(p, H[0] - 2, H[1], lerp(1.3, 0.45, r))
    // magnetic pull: arcs pulsing out of the tips toward the coins
    if (on > 0) { for (let j = 0; j < 3; j++) { const u = (t * 1.4 + j / 3) % 1, rr = 4 + u * 44, n = Math.round(rr * 1.1); for (let q = -n; q <= n; q++) { if (u > 0.55 && q % 2) continue; const th = lerp(1.3, 0.45, r) + (q / n) * 0.75, cx = TC[0] + Math.cos(th) * rr, cy = TC[1] + Math.sin(th) * rr, col = u < 0.25 ? W : u < 0.6 ? C('#9ad0ff') : C('#4a6ab8'); p.px(cx, cy, col); if (u < 0.4) p.px(cx + 1, cy, C('#4a8aff')) } p.glowRing?.(TC[0], TC[1], rr, 3, C('#4a8aff'), 0.12 * (1 - u)) } p.glow(TC[0], TC[1], 14, C('#9ad0ff'), 0.5 * on) }
    let got = 0, last = -9
    CX.forEach((cx, i) => {
      const L = 0.95 + i * 0.19, dur = 0.3 + (cx + 46) * 0.0013, a = t - L, rain = 3.35 + ((i * 5) % 9) * 0.05
      if (t >= rain) { const u = seg(t, rain, rain + 0.36), b = t - rain - 0.36; if (u < 1) coin(p, cx, -150 * (1 - u * u) - 4, Math.cos(t * 13 + i)); else { coinFlat(p, cx, Math.abs(Math.sin(b * 16)) * 5 * Math.exp(-b * 8)); if (b < 0.15) sparkle(p, cx - 1, -3, 2, W, GOLD[4], 0.6) } return }
      if (a < 0) { coinFlat(p, cx, on > 0 ? Math.abs(Math.sin(t * 38 + i * 2)) * 1.5 * sm(0.85, 1.0, t) : 0); if (Math.floor(t * 2 + i * 0.37) % 5 === 0 && on === 0) p.px(cx - 2, -3, W); return }
      if (a < dur) { const u = a / dur, e = ease.inQuad(u), px = lerp(cx, TC[0], e), py = lerp(-3, TC[1], e) - Math.sin(u * Math.PI) * 16; smear(p, [[lerp(cx, TC[0], ease.inQuad(Math.max(0, u - 0.3))), lerp(-3, TC[1], ease.inQuad(Math.max(0, u - 0.3))) - Math.sin(Math.max(0, u - 0.3) * Math.PI) * 16], [px, py]], GOLD[4], 0.8); coin(p, px, py, Math.cos(a * 30)); return }
      got++; last = Math.max(last, L + dur)
      if (t < DOWN) { const an = i * 2.4, d = 2 + (i % 3) * 1.5; coin(p, TC[0] + 2 + Math.cos(an) * d, TC[1] + Math.sin(an) * d, 0.8 - (i % 2) * 0.4) }
      if (a - dur < 0.16) { sparkle(p, TC[0], TC[1], 3, W, GOLD[4], 0.8); p.glow(TC[0], TC[1], 14, GOLD[3], 0.5) }
    })
    const bank = t - DOWN
    if (bank > 0 && bank < 0.4) { p.glow(TC[0], TC[1], 30, GOLD[3], 0.7 * (1 - bank / 0.4)); for (let i = 0; i < 8; i++) { const an = i * TAU / 8, d = 4 + bank * 60; sparkle(p, TC[0] + Math.cos(an) * d, TC[1] + Math.sin(an) * d, 2, W, GOLD[4], 0.7) } }
    pop(p, '+' + got, TC[0] - 6, TC[1] - 14, bank, GOLD[4])
    // counter panel: slides down, ticks on every coin, slides away
    const oy = -(1 - ease.outBack(seg(t, 0.45, 0.7))) * 26 - ease.inQuad(seg(t, 3.45, 3.7)) * 26, by = -132 + oy, tick = t - last < 0.12
    if (by > -150) {
      prop(p, -122, by - 1, 52, 18, g => { slab(g, -97, by + 7, 23, 7, IRON, 8); slab(g, -112, by + 7, 4, 5, GOLD, 2) })
      p.px(-114, by + 4, GOLD[5])
      p.text('x' + String(got).padStart(2, '0'), -104, by + 3 - (tick ? 1 : 0), tick ? W : GOLD[4], { outline: INK })
    }
  },
}

const ORB = ['#ffffff', '#c8f6ff', '#5ad8ff', '#2a8ae8', '#1a3a9a'].map(C)
function orb(p, x, y, s = 1) { p.glow(x, y, 12 * s, ORB[2], 0.6); p.circle(x, y, 3.6 * s, ORB[4]); p.circle(x - 0.4, y - 0.4, 3 * s, ORB[3]); p.circle(x - 0.8, y - 0.8, 2 * s, ORB[2]); p.circle(x - 1.2, y - 1.2, 1 * s, ORB[1]); p.px(x - 1.5, y - 1.5, W) }
export const xpOrbs = {
  id: 'rewards/xp-orbs', name: 'XP orbs', ...STAGE, duration: 4.6, scene: 'meadow',
  desc: 'One slash pops a slime into a burst of glowing orbs; they hang, then stream into the hero while the XP bar fills up and flashes LEVEL UP. A new slime drops in.',
  tags: ['xp', 'experience', 'orbs', 'level-up', 'slime', 'reward', 'ui'],
  cast: { default: 'frog-knight', rigs: HUMANOID }, foe: { default: 'slime' },
  shake: t => (t > 0.75 && t < 0.85 ? 2 : 0),
  draw(p, time, x) {
    const D = this.duration, HIT = 0.75, t = hitstop(time, HIT, 0.08), k = x.k, POP = 1.2, FX = 30, a = time - HIT, N = 9, HOME = 1.6, FULL = HOME + (N - 1) * 0.09 + 0.42
    const WIND = { ...REST, crouch: 6, lean: -10, nh: [-12, -60], fh: [-14, -44], weapon: 70, mouth: 'grit', eyes: 'angry' }
    const SLASH = { ...REST, crouch: 8, lean: 20, nf: [16, 0], ff: [-10, 0], nh: [30, -30], fh: [-12, -40], weapon: -20, mouth: 'open', eyes: 'angry' }
    const OPEN = { ...REST, nh: [16, -50], fh: [-12, -52], lean: -6, eyes: 'happy', mouth: 'open' }
    const ps = track(t, [[0, REST], [0.3, REST], [0.62, WIND], [HIT, SLASH], [1.05, SLASH], [1.4, REST], [1.6, OPEN], [FULL, OPEN], [FULL + 0.12, { ...OPEN, nh: [14, -80], fh: [-10, -78] }], [3.2, OPEN], [3.6, REST], [D, REST]])
    const ax = -56 + 18 * sm(0.62, HIT, t) * (1 - sm(1.05, 1.45, t)), hop = Math.max(0, Math.sin(seg(time, FULL, FULL + 0.35) * Math.PI)) * 9
    Object.assign(ps, { x: ax, face: 1, t: lt(x), lift: hop, crouch: ps.crouch + breath(time, D) * 0.5 })
    // the slime: idle bob, splat on the hit, swells and pops; a new one drops in at the end
    const drop = seg(time, 3.55, 3.87), la = time - 3.87
    if (time < POP) {
      const sq = a < 0 ? 0.08 * breath(time, D) : time > 1.02 ? -0.45 * sm(1.02, POP, time) : 0.6 * Math.exp(-a * 7) * Math.cos(a * 22)
      x.shadow(FX, 0, 20)
      x.foe({ x: FX + 10 * ease.outCubic(clamp(a / 0.25)), face: -1, t: lt(x), squash: sq, flash: a > 0 && a < 0.07 ? 1 : time > 1.05 && Math.floor(time * 20) % 2 ? 0.45 : 0, eyes: a > 0 ? 'hurt' : 'open', mouth: a > 0 ? 'open' : 'flat' }, 'slime')
    } else if (drop > 0) {
      const lift = 130 * (1 - ease.inQuad(drop)), sq = la < 0 ? -0.3 * drop : 0.8 * Math.exp(-la * 7) * Math.cos(la * 18)
      x.shadow(FX, 0, 20, lift)
      x.foe({ x: FX, face: -1, t: lt(x), lift, squash: sq, eyes: la > 0 && la < 0.3 ? 'hurt' : 'open', mouth: 'flat' }, 'slime')
      dust(p, FX, 0, la, { n: 7, seed: 4 })
    }
    const pa = time - POP
    if (pa > 0 && pa < 0.5) { p.ring(FX + 10, -16, 4 + pa * 70, Math.max(1, 3 - pa * 6), ORB[pa < 0.15 ? 0 : 2]); p.glow(FX + 10, -16, 40, ORB[2], 0.7 * (1 - pa / 0.5)); for (let i = 0; i < 10; i++) { const R = rng(i + 3), an = Math.PI + R.next() * Math.PI, v = R.range(50, 120); p.disc(FX + 10 + Math.cos(an) * v * pa, -14 + Math.sin(an) * v * pa + 300 * pa * pa, 2.5, C(i % 2 ? '#8af0c4' : '#4ad09a')) } }
    x.shadow(ax, 0, 13 * k, hop)
    x.cast(ps)
    if (t > HIT - 0.08 && t < HIT + 0.08) { const u = seg(t, HIT - 0.08, HIT + 0.02); for (let q = 0; q < 22; q++) { const v = q / 22; if (v > u) break; const an = -1.9 + v * 2.6, rr = 34 * k; for (let w = 0; w < 3; w++) p.px(ax + Math.cos(an) * (rr - w), -40 * k + Math.sin(an) * (rr - w), v > u - 0.2 ? W : C('#c8e8ff')) } }
    impact(p, x.sw, FX - 6, -22, a, { size: 0.8, n: 10, seed: 5 })
    // orbs: burst out of the pop, hover, then home into the chest one by one
    const CH = at(x, ps, 'chest'); let n = 0
    for (let i = 0; i < N; i++) {
      const R = rng(40 + i), an = -Math.PI / 2 + (i - (N - 1) / 2) * 0.36, d = R.range(18, 34), h = HOME + i * 0.09, u = seg(time, h, h + 0.42)
      if (pa < 0 || u >= 1) { if (u >= 1) n++; continue }
      const o = ease.outCubic(seg(pa, 0, 0.3)), hx = FX + 10 + Math.cos(an) * d * o, hy = -16 + Math.sin(an) * d * o + Math.sin(time * 5 + i) * 2
      const pos = s => { const e = ease.inCubic(s); return [lerp(hx, CH[0], e) + Math.sin(s * Math.PI) * 16 * (i % 2 ? 1 : -1), lerp(hy, CH[1], e) - Math.sin(s * Math.PI) * 22] }
      const [ox, oy] = pos(u)
      if (u > 0.05) for (let j = 1; j <= 3; j++) { const [tx, ty] = pos(Math.max(0, u - j * 0.06)); p.circle(tx, ty, 1.6 - j * 0.35, ORB[Math.min(4, j + 1)]) }
      orb(p, ox, oy, 1 - u * 0.25)
      if (u > 0.85) sparkle(p, CH[0], CH[1], 3, W, ORB[1], 0.7)
    }
    if (n > 0 && n < N) for (let i = 0; i < N; i++) { const ar = HOME + i * 0.09 + 0.42; if (time > ar && time < ar + 0.08) p.glow(CH[0], CH[1], 22, ORB[2], 0.6) }
    if (time > FULL && time < FULL + 0.6) { const u = seg(time, FULL, FULL + 0.6); p.ring(ax, -2, 6 + u * 40, Math.max(1, 3 * (1 - u)), ORB[u < 0.3 ? 1 : 2]); p.glow(ax, -30, 50, ORB[2], 0.5 * (1 - u)) }
    // xp bar: fills a step with each orb, flashes when full
    const show = sm(1.0, 1.25, time) * (1 - sm(3.3, 3.55, time))
    if (show > 0) {
      const by = -130 - (1 - show) * 22, fill = 0.3 + 0.7 * clamp((n + clamp((time - HOME) / 0.42 - Math.floor((time - HOME) / 0.09) * 0) * 0) / N), wpx = Math.round(fill * 76), full = time > FULL && time < FULL + 0.4 && Math.floor(time * 16) % 2
      prop(p, -46, by - 2, 92, 12, g => { slab(g, 0, by + 3.5, 44, 4.5, IRON, 8); g.shade(-38, by + 1, -39 + wpx, by + 6, (qx, qy) => (full ? C('#ffffff') : s3(ramp(['#1a3a8a', '#2a7ad8', '#5ad8ff', '#d0f8ff']), qy < by + 2.5 ? 3 : qy < by + 4.5 ? 2 : 1))) })
      for (let i = 1; i < 8; i++) p.px(-38 + i * 9.5, by + 5, IRON[1])
      p.text('XP', -62, by + 1, ORB[1], { outline: INK })
      if (n > 0) p.px(-38 + wpx - 1, by + 2, W)
    }
    if (time > FULL) { const u = seg(time, FULL, FULL + 0.2), s = Math.max(1, Math.round(2 * ease.outBack(u))); if (time < FULL + 1.0) p.text('LEVEL UP!', 0, -114 + 3 * (1 - u), C('#ffe066'), { align: 'center', scale: s, outline: C('#0a1a3a') }) }
  },
}

// Gold cup standing on (cx, by): wooden base, gold plinth and stem, bowl with handles.
function trophy(p, cx, by) {
  prop(p, cx - 15, by - 26, 30, 28, g => {
    slab(g, cx, by - 2.5, 7, 2.5, WOOD, 8)
    g.shade(cx - 14, by - 24, cx + 14, by - 5, (qx, qy) => {
      const dx = qx - cx, v = (qy - (by - 23)) / 12
      if (qy > by - 9) return Math.abs(dx) < (qy > by - 7 ? 4 : 1.6) ? s3(GOLD, 3.6 - dx * 0.4 - (qy > by - 7 ? 0.6 : 0)) : 0
      if (v >= 0 && v <= 1) { const rx = 2 + 6.5 * Math.sqrt(1 - v); if (Math.abs(dx) <= rx) return s3(GOLD, (v < 0.12 ? 5 : 4.1) - (dx / rx) * 1.6 - v * 0.8) }
      const hr = Math.hypot(Math.abs(dx) - 8.5, qy - (by - 19)); if (Math.abs(dx) > 8 && hr > 1.8 && hr < 3.6) return s3(GOLD, 3.2 - dx * 0.08 - (qy - by + 19) * 0.2)
      return 0
    })
  })
  p.rect(cx - 6, by - 22, 3, 1, GOLD[5]); p.line(cx - 5, by - 20, cx - 4, by - 14, GOLD[4])
}
function podiumBlock(p, cx, w, h, label, tone) {
  prop(p, cx - w - 1, -h - 1, w * 2 + 2, h + 2, g => g.shade(cx - w, -h, cx + w - 1, -1, (qx, qy) => { const u = (qx - cx) / w; return qy < -h + 3 ? s3(STONE, 4.6 - u * 0.8) : qy > -4 ? s3(RED, 3 - u) : s3(STONE, 3.2 - u * 1.3 - ((qy + h) / h) * 0.7) }))
  p.text(label, cx, -h + 5, tone, { align: 'center', outline: INK })
}
export const trophyRaise = {
  id: 'rewards/trophy-raise', name: 'Trophy raise', ...STAGE, duration: 4.6, scene: 'tower',
  desc: 'On top of the winners\' podium, crouches and thrusts a gold trophy overhead: a spotlight snaps on, the cup glints and two party poppers rain confetti.',
  tags: ['trophy', 'win', 'podium', 'champion', 'confetti', 'reward'],
  cast: { default: 'brawler', rigs: HUMANOID },
  shake: t => (t > 1.0 && t < 1.08 ? 1 : 0),
  draw(p, t, x) {
    const D = this.duration, k = x.k, TOP = 26, UP = 1.0, DN = 3.3
    const HOLD = { ...REST, nh: [12, -40], fh: [8, -42], mouth: 'smile' }, RAISED = { ...REST, lean: -2, nh: [13, -86], fh: [7, -88], eyes: 'happy', mouth: 'open', look: [0.3, -0.6] }
    let ps = track(t, [[0, HOLD], [0.4, HOLD], [0.75, { ...HOLD, crouch: 9, lean: 8, nh: [12, -30], fh: [8, -32], mouth: 'grit' }], [UP, RAISED], [DN, RAISED], [DN + 0.5, HOLD], [D, HOLD]], u => (u < 1 ? 1 - (1 - u) ** 3 : 1))
    const pump = Math.sin(seg(t, 1.7, 2.1) * Math.PI) + Math.sin(seg(t, 2.5, 2.9) * Math.PI), lift = Math.max(0, Math.sin(seg(t, 0.85, 1.2) * Math.PI)) * 6 + pump * 3
    ps = { ...ps, x: 0, y: -TOP, face: 1, t: lt(x), lift, crouch: ps.crouch + breath(t, D) * 0.5 + pump * -1 }
    const spot = sm(0.55, 0.75, t) * (1 - sm(DN + 0.3, DN + 0.8, t))
    // spotlight cone from the rafters, behind everything
    if (spot > 0) { for (let y = -140; y < -TOP; y += 4) { const u = (y + 140) / (140 - TOP); p.glow(0, y, 6 + u * 24, C('#fff0b4'), 0.045 * spot) } p.glow(0, -TOP - 4, 30, C('#fff6c0'), 0.18 * spot) }
    podiumBlock(p, -34, 18, 16, '2', C('#d8dce8')); podiumBlock(p, 34, 18, 10, '3', C('#e8a06a')); podiumBlock(p, 0, 17, TOP, '1', GOLD[3])
    if (spot > 0) { p.ellipse(0, -TOP + 1, 16 * spot, 1.5, C('#fff0c8')) }
    x.shadow(0, -TOP, 13 * k, lift)
    x.cast(ps)
    const nh = at(x, ps, 'nh'), fh = at(x, ps, 'fh'), cx = (nh[0] + fh[0]) / 2 + 1, up = clamp(seg(t, 0.8, UP)) * (1 - seg(t, DN, DN + 0.3)), by = Math.min(nh[1], fh[1]) + lerp(8, 2, up)
    trophy(p, cx, by)
    if (up > 0.5) { for (let i = 0; i < 5; i++) { const R = rng(i + 9), u = (t * 1.3 + R.next()) % 1, an = R.next() * TAU; if (u < 0.6) sparkle(p, cx + Math.cos(an) * (8 + u * 14), by - 16 + Math.sin(an) * (8 + u * 12), u < 0.3 ? 3 : 2, W, GOLD[4], 0.6) } flare(p, cx - 4, by - 20, 6 + Math.sin(t * 7) * 2, 0.7, ['#ffffff', '#fff0a0', '#ffd23a']); p.glow(cx, by - 14, 22, GOLD[3], 0.25 * spot) }
    // party poppers at the corners and their confetti: shot up and in, then fluttering down on drag
    for (let i = 0; i < 9; i++) { const xx = -120 + i * 30, yy = -128 + Math.sin(((i + 0.5) / 9) * Math.PI) * 10; p.line(xx, -128 + Math.sin((i / 9) * Math.PI) * 10, xx + 30, -128 + Math.sin(((i + 1) / 9) * Math.PI) * 10, IRON[3]); prop(p, xx + 8, yy - 1, 14, 12, g => g.shade(xx + 9, yy, xx + 20, yy + 9, (qx, qy) => (Math.abs(qx - xx - 14.5) < (yy + 10 - qy) * 0.6 ? s3([RED, GOLD, ramp(['#0a2a4a', '#1a5ab8', '#3a8ae8', '#8ac8ff', '#d8f0ff'])][i % 3], 3.8 - (qx - xx - 9) * 0.15 - (qy - yy) * 0.15) : 0))) }
    for (const s of [-1, 1]) { const kick = t > UP ? Math.exp(-(t - UP) * 8) * 3 : 0, bx = s * (108 + kick), ca2 = -s * 0.7, sa2 = -0.7; prop(p, bx - 14, -26, 28, 28, g => g.shade(bx - 13, -25, bx + 13, -1, (qx, qy) => { const dx = qx - bx, dy = qy + 2, u = dx * ca2 + dy * sa2, v = -dx * sa2 + dy * ca2; if (u < 0 || u > 16 || Math.abs(v) > 1.2 + u * 0.42) return 0; return u > 14.6 ? C('#2a0a14') : s3(Math.floor((u + v * 0.6) / 3) % 2 ? RED : GOLD, 4 - v * 0.3 * s - u * 0.05) })); if (t > UP && t < UP + 0.3) { p.glow(bx - s * 8, -16, 20, C('#fff0b4'), 0.7 * (1 - (t - UP) / 0.3)); impact(p, x.sw, bx - s * 8, -16, t - UP, { size: 0.5, n: 6, seed: s + 3, dir: -s }) } }
    const ca = t - UP
    if (ca > 0) for (let i = 0; i < 72; i++) {
      const R = rng(100 + i), s = i % 2 ? 1 : -1, c = 2.4, vx = -s * R.range(40, 170), vy = -R.range(300, 420), a = ca - R.range(0, 0.08), e = 1 - Math.exp(-c * a)
      let qx = s * 98 + vx * e / c + Math.sin(a * 5 + i) * 4 * Math.min(1, a), qy = -18 + (vy - 60) * e / c + 60 * a
      if (a < 0) continue
      if (qy > -1) { const land = a - R.next() * 0.01; if (qy > 14 || t > D - 0.35) continue; qy = -1 }
      const w = Math.abs(Math.cos(a * 9 + i)), col = PARTY[i % 6]
      if (w > 0.5) p.rect(qx, qy, 2, 2, col); else p.rect(qx, qy, 2, 1, mix(col, INK, 0.35))
    }
  },
}

// Key with its bow at (x, y), shaft along angle a.
function key(p, x, y, a) {
  const c = Math.cos(a), s = Math.sin(a), Q = (u, v) => [x + c * u - s * v, y + s * u + c * v]
  prop(p, x - 16, y - 16, 32, 32, g => {
    g.shade(x - 5, y - 5, x + 5, y + 5, (qx, qy) => { const r = Math.hypot(qx - x, qy - y); return r < 3.8 && r > 1.5 ? s3(GOLD, 4.4 - (qx - x + qy - y) / 3) : 0 })
    limb(g, Q(3, 0), Q(12, 0), 1.1, 1.1, GOLD); limb(g, Q(9, 0), Q(9, 3), 0.9, 0.9, GOLD); limb(g, Q(11.5, 0), Q(11.5, 3.5), 0.9, 0.9, GOLD)
  })
  p.px(x - 2, y - 2, GOLD[5])
}
// Padlock hanging from (x, y): brass body, iron shackle that pops up by `open`.
function padlock(p, x, y, open) {
  prop(p, x - 7, y - 12, 14, 20, g => {
    g.shade(x - 5, y - 10 - open * 4, x + 5, y + 1, (qx, qy) => { const dx = qx - x - (qx > x ? open * 1.5 : 0), r = Math.hypot(dx, qy - y + open * 4); return qy < y - open * 4 + 1 && r > 2 && r < 4 ? s3(IRON, 4.5 - (qx - x) * 0.3) : Math.abs(qx - x - 3.5) < 1 && qy < y + 1 && qy > y - open * 4 ? s3(IRON, 3.5) : 0 })
    slab(g, x, y + 4, 5, 4, GOLD, 4)
  })
  p.px(x, y + 3, INK); p.px(x, y + 5, INK); p.px(x - 3, y + 1, GOLD[5])
}
// Door swinging on a hinge at hx: width w when shut, opened by th (0..~1.3).
function door(p, hx, top, w, th, R = WOOD) {
  const vw = Math.max(1, Math.round(w * Math.cos(th))), dk = th * 1.4
  prop(p, hx - 1, top - 1, w + 2, -top + 2, g => g.shade(hx, top, hx + vw - 1, -1, (qx, qy) => { const u = (qx - hx) / vw, plank = Math.floor(u * 5), band = Math.abs(qy - top - 14) < 2 || Math.abs(qy + 14) < 2; return band ? s3(IRON, 3.4 - u - dk) : s3(R, 3.6 - (u * 5 - plank) * 0.9 - (Math.floor(u * 5 * 8) % 8 === 0 ? 1.2 : 0) - dk - (qy - top) / -top * 0.4) }))
  return vw
}
export const keyUnlock = {
  id: 'rewards/key-unlock', name: 'Key unlock', ...TALL, duration: 5.6, scene: 'dungeon',
  desc: 'Spots a glinting key, picks it up and shows it off, walks to the vault door and turns it: the padlock clicks open in a flash, the door swings onto golden light and in they go.',
  tags: ['key', 'lock', 'unlock', 'door', 'vault', 'reward'],
  cast: { default: 'fox-courier', rigs: SM },
  draw(p, t, x) {
    const D = this.duration, k = x.k, KX = -50, DX = 64, DW = 40, HX = DX - 20, TOPY = -104, LX = HX + 28, LY = -54, CLICK = 3.15
    const stand = KX - 18 * k, SX = LX - 24 * k
    const wk = walk(t, [[0, -160], [1.0, stand], [1.95, stand], [2.75, SX], [3.95, SX], [4.4, DX], [D, DX]])
    const th = 1.45 * ease.outCubic(seg(t, 3.45, 3.95)) * (1 - ease.inQuad(seg(t, 4.5, 4.78))), openL = ease.outBack(seg(t, CLICK, CLICK + 0.15)) * (1 - seg(t, 4.85, 4.9))
    const pick = sm(1.0, 1.25, t) * (1 - sm(1.3, 1.5, t)), show = sm(1.35, 1.55, t) * (1 - sm(1.8, 1.95, t)), reach = sm(2.75, 2.9, t) * (1 - sm(3.3, 3.5, t))
    let ps = wk.on ? { ...REST, ...stride((t * 1.8) % 1, false), lean: 4 } : { ...REST, crouch: breath(t, D) * 0.5 }
    ps = { ...ps, x: wk.x, face: 1, t: lt(x), crouch: ps.crouch + pick * 12, lean: ps.lean + pick * 22, look: [0.6, pick * 0.8 - show * 0.6] }
    if (pick > 0) ps.nh = [lerp(ps.nh[0], 20, pick), lerp(ps.nh[1], -10, pick)]
    if (show > 0) Object.assign(ps, { nh: [lerp(8, 12, show), lerp(-38, -84, show)], eyes: 'happy', mouth: 'open' })
    if (reach > 0) ps.nh = [lerp(8, (LX - 5 - SX) / k, reach), lerp(-38, (LY + 4) / k, reach)]
    if (t > CLICK && t < 3.7) Object.assign(ps, { eyes: 'happy', mouth: 'open' })
    // the vault: interior light, stone arch, iron-banded door with the padlock on its free edge
    const open = th / 1.45
    prop(p, HX - 1, TOPY - 1, DW + 2, -TOPY + 2, g => g.shade(HX, TOPY, HX + DW - 1, -1, (qx, qy) => { const u = Math.abs(qx - DX) / 20, v = (qy - TOPY) / -TOPY; return s3(ramp(['#1a0e06', '#4a2a10', '#8a5a1a', '#d8a030', '#ffe080']), 0.6 + open * (3.6 - u * 1.6 - Math.abs(v - 0.6) * 1.5)) }))
    if (open > 0.05) { for (let i = 0; i < 7; i++) { const R = rng(i), cx = DX - 12 + i * 4, h = 3 + R.next() * 5; p.ellipse(cx, -1, 3, h, GOLD[open > 0.5 ? 3 : 2]); p.px(cx - 1, -h, GOLD[5]) } p.glow(DX, -50, 70, GOLD[3], 0.4 * open); p.glow(DX - 30, 0, 50, GOLD[3], 0.3 * open); p.ellipse(DX - 26, 0, 30 * open, 1, GOLD[2]) }
    prop(p, HX - 10, TOPY - 13, DW + 20, -TOPY + 14, g => { for (const s of [-1, 1]) for (let y = TOPY; y < 0; y += 9) slab(g, DX + s * 24 + ((y / 9) & 1 ? s : 0), y + 4.5, 4 + ((y / 9) & 1), 4.5, STONE, 4, 4.6 - (y % 18 ? 0.8 : 0)); for (let i = 0; i < 8; i++) slab(g, DX - 24.5 + i * 7, TOPY - 5, 3.5, 4.5, STONE, 4, 4.4 - i * 0.15); slab(g, DX, TOPY - 6, 4, 6, STONE, 3, 5) })
    const inDoor = wk.x > SX + 4
    if (inDoor && t < 4.8) clipped(p, () => { x.shadow(wk.x, 0, 13 * k); x.cast(ps) }, (qx, qy) => wk.x < DX - 1 || (qx > HX && qx < HX + DW && qy > TOPY), 0.4 * sm(SX + 4, DX, wk.x), C('#5a3a10'))
    const vw = door(p, HX, TOPY, DW, th, WOOD)
    padlock(p, HX + vw * (LX - HX) / DW, LY, openL)
    if (t > 4.85 && t < 5.0) sparkle(p, LX, LY - 6, 2, W, C('#ff6a5a'), 0.7)
    dust(p, DX, 0, t - 4.78, { n: 9, size: 1, seed: 6 })
    // key: on the floor glinting, in the hand, in the lock; a new one sparkles in at the end
    if (t < 1.25 || t > 5.2) { key(p, KX, -3, 0); if (Math.floor((t / D) * 13) % 3 === 0) sparkle(p, KX - 3, -6, 3, W, GOLD[4], 0.7) }
    if (!inDoor) { x.shadow(wk.x, 0, 13 * k); x.cast(ps) }
    const H = at(x, ps, 'nh'), inLock = t >= 2.88 && t < CLICK + 0.12
    if (t >= 1.25 && t < 3.6 && !inLock) key(p, H[0] + 1, H[1] - 1, show > 0.3 ? -1.2 : 0.2)
    if (inLock) { const tw = seg(t, 2.95, CLICK); key(p, LX - 15, LY + 4, 0); if (tw > 0 && tw < 1) for (let i = 0; i < 5; i++) p.px(LX - 15 + Math.cos(tw * 6 + i * 0.4) * 6, LY + 4 + Math.sin(tw * 6 + i * 0.4) * 6, W) }
    if (t > 4.95 && t < 5.3) { const u = seg(t, 4.95, 5.3); sparkle(p, KX + 3, -4, 5 * Math.sin(u * Math.PI), W, GOLD[4], 0.8); p.glow(KX + 3, -4, 16, GOLD[3], 0.6 * Math.sin(u * Math.PI)) }
    if (show > 0.5) { flare(p, H[0], H[1] - 2, 8 + Math.sin(t * 9) * 2, 0.8, ['#ffffff', '#fff0a0', '#ffd23a']); p.glow(H[0], H[1], 20, GOLD[3], 0.5) }
    const ca = t - CLICK
    if (ca > 0 && ca < 0.4) { p.glow(LX, LY, 36, GOLD[4], 0.8 * (1 - ca / 0.4)); p.ring(LX, LY + 2, 3 + ca * 50, 1, GOLD[ca < 0.15 ? 5 : 3]); impact(p, x.sw, LX, LY - 4, ca, { size: 0.45, n: 8, seed: 2 }) }
    pop(p, 'CLICK!', LX - 6, LY - 16, ca, GOLD[4])
  },
}

// ---------- transitions
// Black out every pixel outside the circle (cx, cy, r); a thin lit rim on its edge.
function iris(p, cx, cy, r) {
  const f = p.frame, rim = C('#2a2040')
  for (let i = 0; i < f.color.length; i++) {
    const d = Math.hypot((i % f.w) - p.tx + 0.5 - cx, ((i / f.w) | 0) - p.ty + 0.5 - cy)
    if (d > r) { f.color[i] = BLACK; f.light[i] = 0 } else if (d > r - 1.2 && r < 150) { f.color[i] = rim; f.light[i] = 0 }
  }
}
export const irisOut = {
  id: 'transitions/iris-out', name: 'Iris out', ...STAGE, duration: 4.2, scene: 'meadow',
  desc: 'A cheery wave goodbye: the black iris closes in, pauses on the face for a wink, snaps shut, then opens back up on a happy hop.',
  tags: ['iris', 'circle', 'wipe', 'transition', 'ending', 'wave'],
  cast: { default: 'cat', rigs: HUMANOID },
  draw(p, t, x) {
    const D = this.duration, k = x.k
    const wave = sm(0.25, 0.4, t) * (1 - sm(1.55, 1.75, t)), w = Math.sin(t * 13) * wave, hop = Math.max(0, Math.sin(seg(t, 0.3, 0.6) * Math.PI)) * 6 + Math.max(0, Math.sin(seg(t, 2.75, 3.15) * Math.PI)) * 10
    const wink = t > 1.75 && t < 2.1, cheer = sm(2.7, 2.85, t) * (1 - sm(3.4, 3.7, t))
    const ps = { ...REST, x: 0, face: 1, t: lt(x), lift: hop, crouch: breath(t, D) * 0.6, nh: [lerp(8, 14 + w * 7, wave), lerp(-38, -84 + Math.abs(w) * 4, wave)], tilt: w * 4, eyes: wink ? 'closed' : wave > 0.3 || cheer > 0.3 ? 'happy' : 'open', mouth: wave > 0.3 || cheer > 0.3 ? 'open' : 'smile' }
    if (cheer > 0) Object.assign(ps, { nh: [lerp(8, 14, cheer), lerp(-38, -82, cheer)], fh: [lerp(-6, -12, cheer), lerp(-40, -80, cheer)] })
    // a flower patch and a signpost so the shot has something to close on
    prop(p, -84, -46, 20, 48, g => { slab(g, -74, -22, 1.6, 22, WOOD, 4); slab(g, -70, -38, 10, 5, WOOD, 6) })
    tree(p, 92, 0, 1)
    p.text('BYE', -70, -41, C('#fff0c8'), { align: 'center', outline: WOOD[0] })
    for (let i = 0; i < 6; i++) { const fx = 34 + i * 12 + (i % 2) * 3, fy = -6 - (i % 3) * 3, sw = Math.sin(t * TAU / D * 2 + i) * 1; p.line(fx, 0, fx + sw, fy, C('#3a8a32')); p.circle(fx + sw, fy - 1, 2, PARTY[i % 6]); p.px(fx + sw, fy - 1, C('#fff6c0')) }
    x.shadow(0, 0, 13 * k, hop)
    x.cast(ps)
    if (wink) sparkle(p, 12 * k, at(x, ps, 'head')[1] - 4, 3, W, C('#ffe066'), 0.8)
    const hd = at(x, ps, 'head'), cy = hd[1] + 2
    let r = 400
    if (t > 1.15 && t < 1.75) r = lerp(300, 30 * Math.max(0.8, k), ease.inOutCubic(seg(t, 1.15, 1.75)))
    else if (t >= 1.75 && t < 2.15) r = 30 * Math.max(0.8, k)
    else if (t >= 2.15 && t < 2.35) r = lerp(30 * Math.max(0.8, k), 0, ease.inQuad(seg(t, 2.15, 2.3)))
    else if (t >= 2.35 && t < 2.6) r = 0
    else if (t >= 2.6 && t < 3.3) r = lerp(0, 300, ease.inCubic(seg(t, 2.6, 3.3)))
    if (r < 300) iris(p, 0, cy, r)
  },
}

// A leafy tree standing at (x, base), lit from the top-left.
function tree(p, x, base, s = 1) { prop(p, x - 28 * s, base - 98 * s, 56 * s, 99 * s, g => { limb(g, [x, base], [x - 2 * s, base - 50 * s], 5 * s, 3.5 * s, WOOD); for (const [dx, dy, r] of [[0, -64, 20], [-14, -54, 12], [14, -54, 12], [0, -82, 12]]) block(g, x + dx * s, base + dy * s, r * s, r * 0.8 * s, 2, (u, v, d) => s3(ramp(['#143a14', '#1e5a1e', '#2e7a26', '#4a9a32', '#7ac04a']), 4.2 - u * 0.9 - v * 1.4 - d * 0.8)) }) }
let FA = null, FB = null
// Render a whole shot (scene + cast) into an offscreen frame.
function shot(f, piece, scene, t) {
  const q = painterFor(f); f.color.fill(0); f.light.fill(0); q.place(...piece.origin)
  SCENES[scene](q, piece.size[0] + 8, 144, t)
  return q
}
export const pixelDissolve = {
  id: 'transitions/pixel-dissolve', name: 'Pixel dissolve', ...STAGE, duration: 5.2, scene: 'meadow',
  desc: 'The sunny meadow cracks into chunky pixel blocks that tumble away into the dark; night blocks rain down and lock into place around the stargazing hero, then it all crumbles back.',
  tags: ['dissolve', 'pixels', 'blocks', 'transition', 'scene', 'day-night'],
  cast: { default: 'elf-archer', rigs: HUMANOID },
  draw(p, t, x) {
    const D = this.duration, [Wd, Hd] = this.size, [ox, oy] = this.origin, k = x.k, S = 8, spec = character(x.castId, x.palette)
    FA = FA ?? createFrame(Wd, Hd); FB = FB ?? createFrame(Wd, Hd)
    const qa = shot(FA, this, 'meadow', 0), qb = shot(FB, this, 'night', 2 * Math.sin((TAU * t) / D))
    // day: a tree and a butterfly; night: a lantern on a post
    tree(qa, 86, 0)
    const bfx = -60 + Math.sin(t * TAU / D * 2) * 20, bfy = -70 + Math.sin(t * TAU / D * 5) * 6, fl = Math.floor(t * 12) % 2; qa.rect(bfx - 2 - fl, bfy - 1, 2 + fl, 2, C('#ff9a3a')); qa.rect(bfx + 1, bfy - 1, 2 + fl, 2, C('#ff9a3a')); qa.px(bfx, bfy, INK)
    prop(qb, 62, -60, 20, 62, g => { slab(g, 72, -26, 1.6, 26, WOOD, 4); slab(g, 72, -54, 4, 5, IRON, 3) })
    qb.rect(70, -56, 4, 4, C('#ffd23a')); qb.glow(72, -54, 40, C('#ffb02c'), 0.5); qb.glow(72, -54, 10, C('#fff0a0'), 0.6)
    const A = { ...REST, x: -10, face: 1, t: lt(x), crouch: breath(t, D) * 0.6, nh: [10, -40], fh: [-8, -40] }
    const B = { ...REST, x: -10, face: 1, t: lt(x), crouch: breath(t, D) * 0.6, lean: -6, nh: [6, -62], fh: [-10, -46], look: [0.5, -1], eyes: 'happy', mouth: 'smile' }
    shadowUnder(qa, -10, 0, 13 * k); drawCharacter(qa, spec, A); shadowUnder(qb, -10, 0, 13 * k); drawCharacter(qb, spec, B)
    // per-block timing: a sweep from left to right with noise; out = falls away, in = drops in and locks
    const f = p.frame, cols = Wd / S, rows = Hd / S
    f.color.fill(BLACK); f.light.fill(0)
    const phase = t < 2.8 ? [FA, FB, 0.6] : [FB, FA, 3.2], [from, to, T0] = phase
    const blit = (src, cx, cy, dx, dy, edge) => {
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        const sx = cx * S + i, sy = cy * S + j, X = sx + Math.round(dx), Y = sy + Math.round(dy)
        if (X < 0 || Y < 0 || X >= Wd || Y >= Hd) continue
        const si = sy * Wd + sx, di = Y * Wd + X; let c = src.color[si] || BLACK
        if (edge) c = j === 0 || i === 0 ? mix(c, W, 0.22) : j === S - 1 || i === S - 1 ? mix(c, INK, 0.4) : c
        f.color[di] = c; f.light[di] = src.light[si]
      }
    }
    const R = (cx, cy) => ((Math.sin(cx * 12.9898 + cy * 78.233) * 43758.5453) % 1 + 1) % 1
    const fallen = []
    for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
      const d = (cx / cols) * 0.55 + R(cx, cy) * 0.3 + (1 - cy / rows) * 0.1, ao = t - T0 - d, ai = t - T0 - 0.5 - d, fallIn = 0.4
      if (ai >= fallIn) { blit(to, cx, cy, 0, 0, ai < fallIn + 0.05); continue }
      if (ao < 0) blit(from, cx, cy, ao > -0.12 ? Math.sin(t * 80 + cx) * 0.7 : 0, 0, ao > -0.12)
      else if (ao < 1.2) fallen.push([from, cx, cy, (R(cy, cx) - 0.5) * 50 * ao, -40 * ao + 520 * ao * ao])
      if (ai > 0) fallen.push([to, cx, cy, 0, -(Hd + 20) * (1 - (ai / fallIn) ** 2)])
    }
    for (const [src, cx, cy, dx, dy] of fallen) blit(src, cx, cy, dx, dy, true)
  },
}

// One stage curtain hanging from its outer edge to `inner`; its folds bunch as it opens, `tie` cinches it at the waist.
function curtain(p, outer, inner, tie, sway) {
  const s = inner > outer ? 1 : -1
  for (let y = -126; y <= 0; y++) {
    const v = (y + 126) / 126, waist = Math.exp(-(((y + 54) / 20) ** 2)), wd = Math.abs(inner - outer) * (1 - tie * (0.55 * waist + (y > -54 ? 0.25 * (1 - waist) : 0))) + sway * v * v
    for (let q = 0; q <= wd; q++) {
      const u = q / Math.max(1, wd), ph = u * 7 * TAU, xx = outer + s * q
      if (y > -3 + Math.sin(ph) * 1.5) { p.px(xx, y, GOLD[q % 3 ? 2 : 3]); continue }
      const l = 3 + 1.4 * Math.cos(ph + (s < 0 ? 0.8 : 0)) - v * 0.8 + (s > 0 ? 0.3 : -0.2) - (q > wd - 1.2 ? 3 : 0)
      p.px(xx, y, s3(RED, l))
    }
    if (tie > 0.3 && Math.abs(y + 54) < 2) { const xe = outer + s * wd; p.line(outer, y, xe, y, GOLD[Math.abs(y + 54) < 1 ? 4 : 2]) }
  }
}
export const curtainCall = {
  id: 'transitions/curtain-call', name: 'Curtain call', ...STAGE, duration: 4.8, scene: 'tower',
  desc: 'Takes a deep bow in the spotlight while roses fly up from the crowd; the red curtains swing shut, sway, and part again on a big ta-da.',
  tags: ['curtain', 'stage', 'bow', 'theatre', 'transition', 'applause'],
  cast: { default: 'witch', rigs: HUMANOID },
  draw(p, t, x) {
    const D = this.duration, k = x.k
    const BOW = { ...REST, lean: 46, tilt: 18, crouch: 3, nh: [10, -52], fh: [-26, -44], eyes: 'closed', mouth: 'smile', look: [0.4, 0.6] }, TADA = { ...REST, nh: [20, -76], fh: [-20, -74], eyes: 'happy', mouth: 'open', lean: -4 }
    const ps = { ...track(t, [[0, REST], [0.4, REST], [0.6, { ...REST, nh: [10, -50] }], [0.9, BOW], [1.15, BOW], [1.5, REST], [3.0, REST], [3.3, TADA], [3.9, TADA], [4.35, REST], [D, REST]]), x: 0, face: 1, t: lt(x) }
    ps.crouch += breath(t, D) * 0.5
    const c = ease.inOutCubic(seg(t, 1.65, 2.3)) * (1 - ease.inOutCubic(seg(t, 3.0, 3.6))), sa = t - 2.3, sway = sa > 0 && sa < 1.2 ? Math.sin(sa * 11) * Math.exp(-sa * 4) * 4 : 0
    // stage deck: planks with a lit lip, the orchestra pit below
    for (let y = 0; y < 12; y++) p.rect(-132, y, 264, 1, y === 0 ? C('#e0a060') : y > 9 ? C('#3a1e10') : s3(WOOD, 4 - y * 0.3))
    for (let x0 = -128; x0 < 132; x0 += 22) p.rect(x0, 1, 1, 9, WOOD[1])
    p.rect(-132, 12, 264, 12, C('#0e0a12'))
    const spot = 1 - c * 0.6
    p.glow(0, -50, 60, C('#fff0c8'), 0.2 * spot); p.ellipse(0, 1, 26, 2.5, C('#f0c890')); p.ellipse(0, 1, 16, 1.5, C('#fff0c8'))
    // roses tossed up from the crowd, landing at the feet
    for (let i = 0; i < 3; i++) {
      const th = 0.95 + i * 0.13, u = seg(t, th, th + 0.5), sx = [-60, 40, 90][i], lx = [-24, 20, 32][i]; if (t < th || t > 2.3) continue
      const rx = lerp(sx, lx, u), ry = lerp(20, -1, u) - Math.sin(u * Math.PI) * 60, an = u < 1 ? t * 9 + i : 0.2
      p.line(rx, ry, rx + Math.cos(an) * 6, ry + Math.sin(an) * 6, C('#2a7a2a')); p.circle(rx, ry, 2.2, RED[1]); p.circle(rx - 0.4, ry - 0.4, 1.6, RED[3]); p.px(rx - 1, ry - 1, RED[5])
    }
    x.shadow(0, 0, 13 * k)
    x.cast(ps)
    if (t > 3.25 && t < 3.7) for (let i = 0; i < 6; i++) { const an = -Math.PI / 2 + (i - 2.5) * 0.5, d = 30 + seg(t, 3.25, 3.7) * 24; sparkle(p, Math.cos(an) * d, -50 * k + Math.sin(an) * d, 2, W, GOLD[4], 0.7) }
    // curtains and the valance with its gold fringe
    curtain(p, -132, lerp(-92, 1, c), 1 - c, sway); curtain(p, 132, lerp(92, -1, c), 1 - c, -sway)
    for (let x0 = -132; x0 < 132; x0++) { const sw = Math.abs(Math.sin((x0 + 132) / 44 * Math.PI)), hy = -130 + Math.round(sw * 8); for (let y = -142; y <= hy; y++) p.px(x0, y, s3(RED, 3.4 - (y + 142) / 12 + sw * 0.6)); p.px(x0, hy + 1, GOLD[x0 % 2 ? 3 : 2]); if (x0 % 3 === 0) p.px(x0, hy + 2, GOLD[2]) }
    p.rect(-132, -142, 264, 3, GOLD[2]); p.rect(-132, -140, 264, 1, GOLD[4])
    // footlights and the crowd's heads in the dark, bobbing on the applause
    for (let i = 0; i < 6; i++) { const fx = -105 + i * 42; p.ellipse(fx, 10, 5, 2.5, IRON[1]); p.ellipse(fx, 9, 3, 1.5, C('#fff0a0')); p.glow(fx, 6, 22, C('#ffd890'), 0.35) }
    const clap = sm(0.9, 1.1, t) * (1 - sm(1.8, 2.1, t)) + sm(3.3, 3.45, t) * (1 - sm(4.1, 4.4, t))
    for (let i = 0; i < 9; i++) { const hx = -116 + i * 29 + (i % 2) * 5, hy = 19 - Math.abs(Math.sin(t * 14 + i * 1.3)) * 2.5 * clap; p.ellipse(hx, hy + 6, 10, 5, C('#140e1a')); p.circle(hx, hy, 6, C('#1c1424')); p.line(hx - 4, hy - 4, hx + 2, hy - 6, C('#4a3a5a')); p.px(hx - 5, hy - 2, C('#3a2e4a')) }
    pop(p, 'BRAVO!', -30, -100, t - 1.0, GOLD[4]); pop(p, 'ENCORE!', 10, -110, t - 3.4, C('#ff9ab0'))
  },
}

const PLASTER = ramp(['#4a3a2e', '#8a7458', '#c4ae86', '#e6d6b0', '#fff2d6'])
const TILE = ramp(['#2a0e0a', '#5a1e14', '#8a3220', '#b44a2a', '#d8703e', '#f0a070'])
export const doorEnter = {
  id: 'transitions/door-enter', name: 'Door enter', ...TALL, duration: 6, scene: 'plaza',
  desc: 'Walks up to a timber cottage, opens the door and steps in; it thuds shut, the window lights up and a shadow passes inside; then out they come and stroll away.',
  tags: ['door', 'house', 'enter', 'exit', 'transition', 'home'],
  cast: { default: 'mushroom-chef', rigs: SM },
  shake: t => (t > 2.25 && t < 2.32 ? 1 : 0),
  draw(p, t, x) {
    const D = this.duration, k = x.k, L0 = 8, R0 = 124, HX = 26, DW = 30, DX = HX + DW / 2, TOPY = -100, WX = 80, WY = -90, KX = HX + 24, SX = KX - 24 * k
    const wk = walk(t, [[0, -160], [1.15, SX], [1.65, SX], [2.0, DX], [4.3, DX], [4.6, SX], [4.7, SX], [6, -160]])
    const th = 1.45 * (ease.outCubic(seg(t, 1.35, 1.65)) * (1 - ease.inQuad(seg(t, 2.05, 2.25))) + ease.outCubic(seg(t, 4.05, 4.3)) * (1 - ease.inQuad(seg(t, 4.6, 4.85))))
    const lamp = t > 2.6 && t < 3.85 && !(t > 2.66 && t < 2.72), inside = wk.x > SX + 3
    const reach = sm(1.15, 1.3, t) * (1 - sm(1.5, 1.65, t))
    let ps = wk.on ? { ...REST, ...stride((t * 1.8) % 1, false), lean: 4 } : { ...REST, crouch: breath(t, D) * 0.5 }
    ps = { ...ps, x: wk.x, face: t > 4.3 ? -1 : 1, t: lt(x), mouth: 'smile' }
    if (reach > 0) ps.nh = [lerp(8, (KX - SX) / k, reach), lerp(-38, -44 / k, reach)]
    // the cottage: stone plinth, plaster between timbers, tiled roof, door and window cut out
    prop(p, L0 - 1, -113, R0 - L0 + 2, 114, g => g.shade(L0, -112, R0 - 1, -1, (qx, qy) => {
      if (qx > HX && qx < HX + DW && qy > TOPY) return 0
      if (qx > WX && qx < WX + 24 && qy > WY && qy < WY + 30) return 0
      if (qy > -8) return s3(STONE, 3.2 - ((Math.floor(qx / 9) + Math.floor(qy / 4)) % 2) * 0.8 - (qy > -3 ? 0.8 : 0))
      const beam = qx < L0 + 5 || qx > R0 - 6 || qy < -106 || Math.abs(qx - HX) < 3 || Math.abs(qx - HX - DW) < 3 || (qy > -60 && qy < -55) || Math.abs(qy - TOPY + 3) < 3 && qx > HX - 3 && qx < HX + DW + 3
      const brace = Math.abs((qx - 64) - (qy + 112) * 0.3) < 2 && qy < -60
      return beam || brace ? s3(WOOD, 3.4 - (qx - L0) / 160 - (brace ? 0.4 : 0)) : s3(PLASTER, 3.5 - (qx < HX - 2 || (qy < -60 && qx < 64) ? 0 : 0.15) - ((qx * 7 + qy * 13) % 23 === 0 ? 1 : 0) - (qy < -104 ? 1 : 0))
    }))
    prop(p, L0 - 9, -153, R0 - L0 + 18, 44, g => g.shade(L0 - 8, -152, R0 + 7, -110, (qx, qy) => {
      const cx = (L0 + R0) / 2, hw = (qy + 152) * 1.75 + 2; if (Math.abs(qx - cx) > hw) return 0
      const row = Math.floor((qy + 152) / 5), seam = Math.floor((qx + (row % 2) * 4) / 8)
      const r5 = (qy + 152) % 5; return s3(TILE, 3.8 - (qx > cx ? 0.9 : 0) - (r5 === 4 ? 2 : r5 === 0 ? -0.6 : 0) - ((qx + (row % 2) * 4) % 8 === 0 ? 1.2 : 0) + (seam % 3 === 0 ? 0.3 : 0) - (qy > -114 ? 1.5 : 0))
    }))
    // window: dark glass by day, warm when the lamp is on with a shadow crossing inside
    const glassFn = (qx, qy) => lamp ? s3(ramp(['#5a2a0a', '#b86a20', '#f0b048', '#ffe0a0']), 3.2 - Math.abs(qx - WX - 12) / 8 - Math.abs(qy - WY - 15) / 12) : (qx - qy + 200) % 11 === 0 ? C('#5a7aa8') : C('#1a2440')
    prop(p, WX, WY, 25, 31, g => g.shade(WX + 1, WY + 1, WX + 23, WY + 29, (qx, qy) => (Math.abs(qx - WX - 12) < 1 || Math.abs(qy - WY - 15) < 1 || qx < WX + 3 || qx > WX + 21 || qy < WY + 3 || qy > WY + 27 ? s3(WOOD, 3.8 - (qx - WX) / 12) : glassFn(qx, qy))))
    if (lamp) { const u = seg(t, 3.0, 3.6), sx = lerp(WX - 4, WX + 28, u); if (u > 0 && u < 1) clipped(p, () => { p.circle(sx, WY + 12, 5, C('#4a2410')); p.ellipse(sx, WY + 26, 9, 8, C('#4a2410')) }, (qx, qy) => qx > WX + 3 && qx < WX + 21 && qy > WY + 3 && qy < WY + 27 && Math.abs(qx - WX - 12) > 1 && Math.abs(qy - WY - 15) > 1); p.glow(WX + 12, WY + 15, 44, C('#ffb040'), 0.45); p.glow(WX + 12, -2, 30, C('#ffb040'), 0.25) }
    prop(p, WX - 2, WY + 30, 29, 8, g => slab(g, WX + 12, WY + 34, 13, 3, WOOD, 6))
    for (let i = 0; i < 5; i++) { p.circle(WX + 3 + i * 5, WY + 29, 2, PARTY[i]); p.px(WX + 3 + i * 5, WY + 29, C('#fff6c0')) }
    // doorway: dark hall behind, the walker steps into it (clipped and shaded), then the door shuts over them
    p.rect(HX + 1, TOPY + 1, DW - 1, -TOPY - 1, C('#140c08')); p.rect(HX + 1, -6, DW - 1, 6, C('#2a1a0e')); p.glow(DX, -40, 20, C('#6a3a1a'), 0.3)
    if (inside && th > 0.02) clipped(p, () => { x.shadow(wk.x, 0, 13 * k); x.cast(ps) }, (qx, qy) => wk.x < DX - 1 || (qx > HX && qx < HX + DW && qy > TOPY), 0.55 * sm(SX + 3, DX, wk.x), C('#140c08'))
    const vw = door(p, HX + 1, TOPY + 1, DW - 1, th, ramp(['#1a0e08', '#3a1e10', '#6a3418', '#9a5226', '#c07a3a', '#e0a060']))
    if (th < 0.6) { const kx = HX + 1 + vw * 0.8; p.circle(kx, -46, 1.6, GOLD[1]); p.px(kx - 1, -47, GOLD[4]) }
    prop(p, HX - 3, -3, DW + 7, 4, g => slab(g, DX, -1.5, DW / 2 + 3, 1.5, STONE, 6))
    dust(p, DX, 0, t - 2.25, { n: 8, seed: 3 }); dust(p, DX, 0, t - 4.85, { n: 6, seed: 4, size: 0.7 })
    if (!inside) { x.shadow(wk.x, 0, 13 * k); x.cast(ps) }
    pop(p, 'THUD', DX - 10, TOPY - 6, t - 2.25, C('#ffe0a0'))
  },
}

// ---------- particles
const FLY = ['#2a3a10', '#5a7a14', '#9ac21e', '#d6f04a', '#f6ffb0'].map(C)
const GLASS = ['#2c4250', '#4c6e7c', '#86aab4', '#cfe6ea'].map(C)
// Firefly blink over a loop of D: a slow swell, a flash, a quick fade, a dark rest (n blinks per loop).
function blink(i, t, D) { const n = 4 + (i % 4), u = (((t / D) * n + ((i * 0.618) % 1)) % 1 + 1) % 1; return u < 0.22 ? u / 0.22 : u < 0.36 ? 1 - ((u - 0.22) / 0.14) * 0.8 : u < 0.55 ? 0.2 * (1 - (u - 0.36) / 0.19) : 0 }
function firefly(p, x0, y0, b, i, t, w = 1) {
  p.px(x0, y0 - 1, Math.floor(t * 30 + i) % 2 ? GLASS[2] : GLASS[1]); p.px(x0 + 1, y0, C('#2a2220'))
  const e = 0.2 + 0.8 * b
  p.px(x0, y0, e > 0.6 ? FLY[4] : e > 0.3 ? FLY[3] : FLY[2]); if (e > 0.5) { p.px(x0 - 1, y0, FLY[3]); p.px(x0, y0 + 1, FLY[2]) }
  const o = 0.25 + 0.75 * w; p.glow(x0, y0, (6 + 11 * e) * o, FLY[3], (0.25 + 0.65 * b) * o); if (b > 0.8) p.glow(x0, y0, 4, W, 0.6 * b * o)
}
export const fireflies = {
  id: 'particles/fireflies', name: 'Fireflies', ...STAGE, duration: 6, scene: 'night',
  desc: 'At nightfall unscrews a jar of fireflies: they spiral out and dance in blinking loops overhead, lighting the hero\'s face, then drift home and the lid goes back on.',
  tags: ['fireflies', 'jar', 'night', 'glow', 'swarm', 'nature', 'particles'],
  cast: { default: 'sprout', rigs: HUMANOID },
  draw(p, t, x) {
    const D = this.duration, k = x.k, ax = -40, N = 16, ph = (t / D) * TAU
    const lidOff = sm(0.95, 1.1, t) * (1 - sm(5.2, 5.35, t)), up = sm(1.05, 1.4, t) * (1 - sm(5.0, 5.3, t)), twist = t > 0.55 && t < 0.95 ? Math.sin(t * 40) : 0
    const HOLD = { nh: [16, -36], fh: [12, -40] }
    const ps = { ...REST, x: ax, face: 1, t: lt(x), crouch: breath(t, D) * 0.6, nh: [lerp(16, 20, up), lerp(-36, -56, up)], fh: t > 0.5 && t < 1.0 || t > 5.15 && t < 5.4 ? [16 + twist * 2, -48] : [lerp(12, -14, lidOff), lerp(-40, -46, lidOff)], eyes: up > 0.5 ? 'happy' : 'open', mouth: up > 0.5 ? 'open' : 'smile', look: [0.6, -0.9 * up], lean: -4 * up }
    const nh = at(x, ps, 'nh'), fh = at(x, ps, 'fh'), jx = nh[0] + 3, jb = nh[1] + 6, mouth = [jx, jb - 17]
    const flyAt = (i, tt) => {
      const a = i * 2.39, b = i * 1.17, f1 = 1 + (i % 2), f2 = 1 + (i % 3), q = (tt / D) * TAU, r = (i % 4) / 3
      const J = [jx + Math.sin(q * f1 * 3 + a) * 3.5, jb - 8 + Math.cos(q * f2 * 2 + b) * 4]
      const F = [14 + Math.sin(q * f1 + a) * (30 + 26 * r) + Math.sin(q * (f1 + 2) + b) * 9, -82 + Math.cos(q * f2 + b) * (18 + 14 * r) + Math.sin(q * 3 + a) * 6]
      const w = ease.inOutCubic(seg(tt, 1.15 + i * 0.05, 2.0 + i * 0.05)) * (1 - ease.inOutCubic(seg(tt, 4.2 + i * 0.045, 5.0 + i * 0.045)))
      const sw = Math.sin(w * Math.PI), an = i * 1.7 + w * 7
      return [lerp(J[0], F[0], w) + sw * Math.cos(an) * 16, lerp(J[1], F[1], w) + sw * Math.sin(an) * 8, w]
    }
    // glow of all the lit flies on the ground and on the hero
    let total = 0, cx = 0, cy = 0
    for (let i = 0; i < N; i++) { const b = blink(i, t, D), [fx, fy] = flyAt(i, t); total += b; cx += fx * b; cy += fy * b }
    if (total > 0) p.glow(cx / total, cy / total, 70, FLY[2], 0.05 * total)
    // the lid in the far hand (behind the body) once it's off
    const lid = (lx, ly) => prop(p, lx - 8, ly - 4, 16, 7, g => g.shade(lx - 6, ly - 2, lx + 6, ly + 1, (qx, qy) => s3(IRON, (Math.floor(qy) % 2 ? 2.5 : 3.8) - (qx - lx) * 0.15)))
    if (lidOff > 0.5) lid(fh[0], fh[1] - 2)
    x.shadow(ax, 0, 13 * k)
    x.cast(ps)
    // grass inside the jar, the flies, then the glass over them (outline and highlights only, it's see-through)
    for (let i = 0; i < 5; i++) { const gx = jx - 4 + i * 2, h = 4 + (i * 3) % 5; for (let j = 0; j < h; j++) p.px(gx + Math.sin(ph * 2 + i) * (j / h), jb - 2 - j, [C('#1e3a1c'), C('#2e5a26'), C('#4a7e34')][Math.min(2, Math.floor(j / 2))]) }
    for (let i = 0; i < N; i++) {
      const b = blink(i, t, D), [fx, fy, w] = flyAt(i, t)
      if (w > 0.05) for (let j = 1; j <= 5; j++) { const [tx, ty] = flyAt(i, t - j * 0.05); p.px(tx, ty, j < 2 && b > 0.3 ? FLY[3] : j < 4 ? FLY[2] : FLY[1]) }
      firefly(p, fx, fy, b, i, t, w)
    }
    for (let y = jb - 16; y < jb; y++) { const hw = y < jb - 14 ? 4 : y > jb - 2 ? 5 : 6; p.px(jx - hw, y, GLASS[2]); p.px(jx + hw, y, GLASS[1]); if (y > jb - 13 && y < jb - 4) p.px(jx - hw + 2, y, GLASS[3]) }
    p.line(jx - 5, jb, jx + 5, jb, GLASS[1]); p.line(jx - 4, jb - 1, jx + 4, jb - 1, GLASS[2]); p.line(jx - 4, jb - 16, jx + 4, jb - 16, GLASS[2])
    if (total > 0) p.glow(jx, jb - 8, 14, FLY[3], 0.03 * total * (1 - up * 0.8))
    if (lidOff < 0.5) lid(jx, jb - 17 - Math.max(0, twist) * 0.5)
    if (t > 1.0 && t < 1.25) sparkle(p, mouth[0], mouth[1] - 2, 3, W, FLY[4], 0.8)
  },
}

// A firework star shell: sphere ('peony'), flat ring ('ring') or drooping gold ('willow').
const SHELLS = [
  { type: 'peony', n: 30, v: 130, c: 2.4, g: 70, life: 1.4, col: ['#4a0a2a', '#a8186a', '#ff4a9a', '#ff9ad0', '#ffe0f0'] },
  { type: 'ring', n: 24, v: 110, c: 2.6, g: 50, life: 1.3, col: ['#0a2a4a', '#1a6ab8', '#3ec1ff', '#9ae6ff', '#e8faff'] },
  { type: 'willow', n: 26, v: 100, c: 1.8, g: 110, life: 1.9, col: ['#5a2a10', '#a8601a', '#e8a01a', '#ffd23a', '#fff0a0'] },
].map(s => ({ ...s, col: s.col.map(C) }))
function shell(p, sh, x0, y0, a, seed) {
  if (a < 0 || a > sh.life + 0.3) return
  const R = rng(seed), M = sh.type === 'willow' ? 10 : 6, dt = 0.035
  if (a < 0.09) { p.circle(x0, y0, 3 + a * 40, W); p.glow(x0, y0, 70, sh.col[3], 0.8) }
  p.glow(x0, y0, 110, sh.col[2], 0.22 * (1 - clamp(a / 0.9)))
  for (let i = 0; i < sh.n; i++) {
    const an = sh.type === 'ring' ? (i / sh.n) * TAU + R.next() * 0.05 : R.next() * TAU, z = sh.type === 'ring' ? 0 : R.range(-1, 1), v = sh.v * Math.sqrt(1 - z * z) * R.range(0.92, 1.06)
    const vx = Math.cos(an) * v, vy = Math.sin(an) * v * (sh.type === 'ring' ? 0.55 : 1), life = sh.life * R.range(0.85, 1.05), tw = R.next()
    const pos = s => { const e = (1 - Math.exp(-sh.c * s)) / sh.c; return [x0 + vx * e, y0 + vy * e + (sh.g / sh.c) * (s - e)] }
    const u = a / life; if (u > 1) continue
    for (let j = 1; j <= M; j++) { const s0 = a - j * dt; if (s0 < 0) break; const [x1, y1] = pos(s0), [x2, y2] = pos(s0 + dt); p.line(x1, y1, x2, y2, j < 2 ? (u < 0.4 ? W : sh.col[4]) : j < M / 2 ? sh.col[3] : j < M - 1 ? sh.col[2] : sh.col[1]) }
    const [hx, hy] = pos(a)
    if (u > 0.75 && (Math.floor(a * 30 + tw * 7) % 3 === 0)) continue
    p.px(hx, hy, u < 0.2 ? W : sh.col[4]); p.glow(hx, hy, 4, sh.col[3], 0.3 * (1 - u))
    if (u > 0.8 && tw > 0.6) sparkle(p, hx, hy, 2, W, sh.col[3], 0.5)
  }
}
export const fireworks = {
  id: 'particles/fireworks', name: 'Fireworks', ...STAGE, duration: 5, scene: 'night',
  desc: 'Strikes a match and lights the fuse of a firework cake, runs back with ears covered, then cheers as three shells climb and burst: a pink peony, a cyan ring and a drooping gold willow.',
  tags: ['fireworks', 'night', 'celebration', 'sparks', 'sky', 'party', 'particles'],
  cast: { default: 'goblin-gunner', rigs: HUMANOID },
  draw(p, t, x) {
    const D = this.duration, k = x.k, BX = -36, LAUNCH = [1.0, 1.45, 1.9], PT = [[-26, -100], [14, -112], [48, -86]], TUBE = [[-43, -0.2], [-36, 0], [-29, 0.2]]
    const KN = BX - 24 - 10 * k, BACK = -104
    const wk = walk(t, [[0, KN], [0.7, KN], [1.15, BACK], [3.95, BACK], [4.5, KN], [D, KN]])
    const kneel = t < 0.7 ? 1 - sm(0.55, 0.7, t) : sm(4.5, 4.65, t), cover = sm(1.15, 1.3, t) * (1 - sm(1.55, 1.7, t)), cheer = sm(1.7, 1.85, t) * (1 - sm(3.7, 3.9, t))
    let ps = wk.on ? { ...REST, ...stride((t * 2.4) % 1, true) } : { ...REST, crouch: breath(t, D) * 0.6 }
    ps = { ...ps, x: wk.x, face: wk.on && wk.dir < 0 ? -1 : 1, t: lt(x), crouch: ps.crouch + kneel * 10, lean: ps.lean + kneel * 12, look: [0.8, kneel * 0.5 - (cover + cheer) * 0.7] }
    if (kneel > 0) ps.nh = [lerp(ps.nh[0], 22, kneel), lerp(ps.nh[1], -16, kneel)]
    if (cover > 0) Object.assign(ps, { nh: [lerp(8, 4, cover), lerp(-38, -66, cover)], fh: [lerp(-6, -2, cover), lerp(-40, -68, cover)], eyes: 'closed', mouth: 'grit', crouch: 5 * cover })
    const hops = LAUNCH.map(l => Math.max(0, Math.sin(seg(t, l + 0.62, l + 0.95) * Math.PI))).reduce((s, v) => s + v, 0)
    if (cheer > 0) Object.assign(ps, { nh: [lerp(8, 14, cheer), lerp(-38, -80, cheer)], fh: [lerp(-6, -10, cheer), lerp(-40, -76, cheer)], eyes: 'happy', mouth: 'open', lift: hops * 6 })
    // bursts high in the sky (behind the ground props)
    LAUNCH.forEach((l, i) => shell(p, SHELLS[i], PT[i][0], PT[i][1], t - l - 0.6, 20 + i))
    // climbing shells with spark trails
    LAUNCH.forEach((l, i) => {
      const [tx, ta] = TUBE[i], y0 = -24, rise = s => { const u = clamp(s / 0.6); return [lerp(tx + Math.sin(ta) * 6, PT[i][0], u), lerp(y0, PT[i][1], ease.outCubic(u))] }, a = t - l
      if (a < 0 || a > 0.6) return
      for (let j = 0; j < 7; j++) { const aj = j * 0.035; if (a - aj < 0) break; const [qx, qy] = rise(a - aj), R = rng(i * 50 + j + Math.floor(t * 30)); x.sw.add(P.SPARK, qx, qy, R.range(-20, 20), 30, aj, 0.3, 0, 1) }
      const [hx, hy] = rise(a); p.circle(hx, hy, 1.5, C('#fff0c0')); p.glow(hx, hy, 10, C('#ffb02c'), 0.6)
      if (a < 0.12) { p.glow(tx, y0, 24, C('#ffd890'), 0.8 * (1 - a / 0.12)); dust(p, tx, y0 + 4, a, { n: 5, size: 0.6, seed: i, col: ['#5a566c', '#3a3648', '#1e1a28'] }) }
    })
    // the firework cake: a red-papered crate with three tubes, its fuse burning down
    prop(p, BX - 18, -30, 36, 32, g => {
      for (const [tx, ta] of TUBE) limb(g, [tx, -12], [tx + Math.sin(ta) * 12, -24], 3.2, 3, ramp(['#2a2a3a', '#4a4a62', '#7a7a96', '#b0b0c8']))
      slab(g, BX, -7, 14, 7, RED, 6); slab(g, BX, -12, 14, 1.5, GOLD, 8)
    })
    for (const [tx, ta] of TUBE) p.ellipse(tx + Math.sin(ta) * 12, -24, 2.5, 1, INK)
    const fuse = clamp((t - 0.5) / 0.45), fresh = t < 0.5 || t > 4.7, left = fresh ? 8 : Math.round(8 * (1 - fuse))
    for (let i = 0; i < left; i++) p.px(BX - 15 - Math.sin(i * 0.8) * 2, -6 - i, i % 2 ? C('#c8b088') : C('#8a7458'))
    if (!fresh && fuse < 1) { const sx = BX - 15 - Math.sin(left * 0.8) * 2, sy = -6 - left; sparkle(p, sx, sy, 2 + (Math.floor(t * 30) % 2), W, C('#ffb02c'), 0.8); p.glow(sx, sy, 12, C('#ffb02c'), 0.6) }
    x.shadow(wk.x, 0, 13 * k, ps.lift ?? 0)
    x.cast(ps)
    if (t > 0.22 && t < 0.62) { const [hx, hy] = at(x, ps, 'nh'), u = seg(t, 0.22, 0.3); p.line(hx, hy, hx + 5, hy - 3, C('#e8d8b0')); p.circle(hx + 5, hy - 4, 1 + u, C('#ffb02c')); p.px(hx + 5, hy - 5, C('#fff0a0')); p.glow(hx + 5, hy - 5, 18, C('#ffb02c'), 0.6); if (u < 1) sparkle(p, hx + 5, hy - 4, 3, W, C('#ffd23a'), 0.8) }
    LAUNCH.forEach((l, i) => { const a = t - l - 0.6; if (a > 0 && a < 1.2) p.glow(PT[i][0], 0, 90, SHELLS[i].col[2], 0.18 * (1 - a / 1.2)) })
  },
}
