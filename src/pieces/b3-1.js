// Batch 3, part 1: bosses. Dragon and kraken (XL), golem and orc (L), a boss intro and a boss defeat.
// Props are drawn into grids and wrapped in the cast's per-side outline, lit from the top-left.
import { C, W, track, hitstop, impact, dust, smear, pop, sm, seg, ease, clamp, lerp, TAU, P, rng, sparkle, FIRE_RAMP } from './_fx.js'
import { Grid, tongue, firePuff } from '../vendor/pixelfx/critters-lib.js'
import { mix } from '../vendor/pixelfx/index.js'
import { INK, ramp, s3, block, ball, limb, poly, outlineFn } from '../cast/kit.js'
import { joints, POSE } from '../cast/index.js'
import { stride } from './movement.js'

const BOSS = { size: [256, 160], origin: [128, 146], fps: 30, loop: true }
const STAGE = { size: [256, 160], origin: [128, 140], fps: 30, loop: true }
const HERO = { default: 'brawler', alt: ['frog-knight', 'pirate', 'robot'] }
const SOFT = mix(INK, C('#6a5a7a'), 0.45)
const STONE = ramp(['#1e1a28', '#3a3648', '#5a566c', '#868298', '#b8b4c8', '#e0dcec'])
const WOOD = ramp(['#22120a', '#42240f', '#64381a', '#8a5226', '#b07434', '#d49a52'])
const IRON = ramp(['#121018', '#22202c', '#363442', '#52505f', '#767688', '#a6a8b8'])
const DIRT = ramp(['#2b2218', '#4f3f2c', '#6e5a40', '#927a58', '#b89f78', '#dcc8a2'])
const GOLD = ramp(['#5a2a10', '#a8601a', '#e8a01a', '#ffd23a', '#fff0a0', '#ffffff'])
const DUSTR = ramp(['#6e5a40', '#927a58', '#b89f78', '#cbb48c', '#dcc8a2', '#efe0c0'])
const STEAM = ramp(['#7a7a8a', '#a4a4b4', '#cacad8', '#e4e4ee', '#ffffff', '#ffffff'])
const SMKL = ramp(['#2c2832', '#433d4a', '#5e5666', '#7e7686', '#a49cac', '#c8c0d0'])
const SMK = ramp(['#1c1820', '#2c2832', '#433d4a', '#5e5666', '#7e7686', '#a49cac'])
const INKC = ramp(['#07050c', '#120c1c', '#1e152c', '#2e2240', '#45365c', '#64527e'])
const LEAF = [ramp(['#1e4a1a', '#4a9a3a', '#8ad05a']), ramp(['#6a3a0a', '#d88a1a', '#ffd04a']), ramp(['#5a1a0a', '#c84a1a', '#ff8a4a'])]
const KRAK = ramp(['#2a0a2a', '#4e1448', '#7a2470', '#a83a98', '#d05ac0', '#f08ae0'])
const RAGE = ['#ffffff', '#ffd8d0', '#ffa08a', '#ff6a4a', '#f0402a', '#d8202a', '#a8141e', '#6e0a14', '#3a0610'].map(C)
const ROCKFX = ['#ffffff', '#fff0d0', '#e8d0a0', '#a89070', '#5a4a3a'].map(C)
const hash = (a, b = 0) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }

// ---------- helpers
// Loop-safe clocks: secondary motion (tails, capes) and idle breathing come back to the same place each loop.
const lt = x => 8 * Math.sin((TAU * x.t) / x.D)
const breath = (t, D) => Math.sin(t * TAU * Math.max(1, Math.round(6 * D / TAU)) / D)
const IDLE = (t, D) => ({ nh: [8, -40], fh: [-6, -42], nf: [7, 0], ff: [-7, 0], lean: 2 + breath(t, D) * 1.5, crouch: breath(t, D) * 0.8, eyes: 'open', mouth: 'flat' })
function blend(a, b, w) { if (w <= 0) return a; if (w >= 1) return { ...a, ...b }; const o = { ...a }; for (const k in b) { const va = a[k] ?? b[k], vb = b[k]; o[k] = typeof vb === 'number' ? lerp(va, vb, w) : Array.isArray(vb) ? [lerp(va[0], vb[0], w), lerp(va[1], vb[1], w)] : w < 0.5 ? va : vb } return o }
const bump = (t, a, b) => { const u = seg(t, a, b); return u > 0 && u < 1 ? Math.sin(u * Math.PI) : 0 }
// World position of a humanoid joint ('nh', 'head', 'chest' ...) in a pose.
function at(x, pose, key) { const Q = { ...POSE, ...pose }, q = joints(x.spec, Q)[key]; return [Q.x + (Q.face < 0 ? -1 : 1) * q[0], Q.y - Q.lift + q[1]] }
// Mouth of any boss in a pose (dragon jaw, kraken beak, humanoid face).
function mouthAt(x, q) {
  const f = (q.face ?? 1) < 0 ? -1 : 1, X = q.x ?? 0, L = q.lift ?? 0, r = q.reach ?? 0
  if (x.castId === 'dragon') return [X + f * (36 + r * 10 + 24), -100 - r * 4 + 8 - L]
  if (x.castId === 'kraken') return [X + f * 14, -38 - L]
  if (!x.spec.skel) return [X + f * 8, -24 - L]
  const h = at(x, q, 'head'); return [h[0] + f * 6 * x.k, h[1] + 5 * x.k]
}
// Eyes of any boss (for glows).
function eyesAt(x, q) {
  const f = (q.face ?? 1) < 0 ? -1 : 1, X = q.x ?? 0, L = q.lift ?? 0, r = q.reach ?? 0
  if (x.castId === 'dragon') return [[X + f * (41 + r * 10), -103 - r * 4 - L]]
  if (x.castId === 'kraken') return [[X + f * 6, -52 - L], [X + f * 22, -52 - L]]
  if (!x.spec.skel) return [[X + f * 4, -16 - L]]
  const h = at(x, q, 'head'); return [[h[0] + f * 5 * x.k, h[1] - 1 * x.k]]
}
// Body box of the boss: centre x offset, top, bottom, half width (for explosions and auras).
function bodyOf(x, q) {
  if (x.castId === 'dragon') return { cx: 6, y0: -112, y1: -24, w: 38 }
  if (x.castId === 'kraken') return { cx: 6, y0: -84, y1: -16, w: 30 }
  if (!x.spec.skel) return { cx: 0, y0: -30, y1: -4, w: 16 }
  const h = at(x, { ...q, x: 0, face: 1 }, 'head'); return { cx: 0, y0: h[1] - 8 * x.k, y1: -6, w: 15 * x.k }
}
// A prop drawn into a grid, outlined like the cast, then put on the stage.
function prop(p, x0, y0, w, h, fn, fade = 1) { const g = new Grid(x0, y0, Math.ceil(w), Math.ceil(h)); fn(g); g.outline(outlineFn(SOFT)); g.draw(p, fade) }
// A lumpy boulder: faceted, lit top-left; rot turns its cracks so it reads as spinning.
function boulderG(g, cx, cy, r, rot = 0, seed = 1, R = STONE) {
  g.shade(cx - r - 2, cy - r - 2, cx + r + 2, cy + r + 2, (x, y) => {
    const dx = x - cx, dy = y - cy, a = Math.atan2(dy, dx), rr = r * (1 + 0.12 * Math.sin(a * 3 + seed + rot) + 0.07 * Math.sin(a * 5 + seed * 2 + rot)), d = Math.hypot(dx, dy) / rr
    if (d > 1) return 0
    const u = dx * Math.cos(rot) + dy * Math.sin(rot), v = -dx * Math.sin(rot) + dy * Math.cos(rot)
    const crack = Math.abs(Math.sin(u * 0.55 + seed) + Math.sin(v * 0.4 + seed * 3) * 0.6) < 0.12 && d < 0.85
    return s3(R, 3.5 - (dx / rr) * 1.1 - (dy / rr) * 1.5 - d * d * 0.7 - (crack ? 1.6 : 0) + (Math.sin(u * 1.7 + v * 2.3 + seed) > 0.92 ? 0.7 : 0))
  })
}
const boulder = (p, x, y, r, rot, seed, R) => prop(p, x - r - 4, y - r - 4, 2 * r + 9, 2 * r + 9, g => boulderG(g, x, y, r, rot, seed, R))
// Solid smoke puff, lit top-left (three tones, no translucency).
function puff(p, x, y, r, R = SMK, warm = 0) {
  if (r < 0.8) return
  const c = i => (warm > 0 ? mix(R[i], C('#ff8a2a'), warm * 0.4) : R[i])
  p.circle(x + r * 0.15, y + r * 0.15, r, c(1)); p.circle(x - r * 0.2, y - r * 0.25, r * 0.74, c(2)); if (r > 2.5) p.circle(x - r * 0.4, y - r * 0.45, r * 0.36, c(4))
}
// An explosion a seconds old at (x, y): white flash, shock ring, rolling fire, smoke that rises, embers.
function boom(p, sw, x, y, a, s = 1, seed = 1) {
  if (a < 0 || a > 1.6) return
  for (let i = 0; i < 7; i++) { const R = rng(seed * 31 + i), b = 0.12 + R.range(0, 0.15), u = (a - b) / R.range(0.9, 1.4); if (u <= 0 || u >= 1) continue; puff(p, x + R.range(-8, 8) * s + Math.sin(u * 5 + i) * 2, y - (6 + u * R.range(20, 36)) * s, (5 + R.range(0, 4)) * s * Math.min(1, u * 5) * (1 - u * u), SMK, 1 - clamp(u * 3)) }
  for (let i = 0; i < 9; i++) { const R = rng(seed * 17 + i), ang = R.next() * TAU, v = R.range(4, 15) * s, u = a / R.range(0.25, 0.5); if (u >= 1) continue; const e = ease.outCubic(Math.min(1, a * 6)); firePuff(p, x + Math.cos(ang) * v * e, y + Math.sin(ang) * v * 0.8 * e - a * 26 * s, 1 - u, (5 + R.range(0, 5)) * s, i * 0.37, FIRE_RAMP) }
  if (a < 0.06) { p.disc(x, y, (5 + a * 140) * s, W); p.glow(x, y, 60 * s, C('#fff6c0'), 0.8) }
  if (a < 0.25) p.ring(x, y, (6 + a * 120) * s, Math.max(1, 2.5 * (1 - a / 0.25)), C(a < 0.1 ? '#ffffff' : '#ffd27a'))
  for (let i = 0; i < 8; i++) { const R = rng(seed * 7 + i), ang = -Math.PI / 2 + R.range(-1.5, 1.5), v = R.range(60, 150) * s, life = R.range(0.3, 0.7); if (a < life) sw.add(P.EMBER, x + Math.cos(ang) * v * a, y + Math.sin(ang) * v * a + 260 * a * a, Math.cos(ang) * v, Math.sin(ang) * v + 520 * a, a, life, 0, 1) }
  p.glow(x, y - 6 * s, 50 * s, C('#ff8a2a'), 0.6 * (1 - clamp(a / 0.7)))
}
// A rock chunk thrown from (x, y) a seconds ago: flies, lands, skids, sinks away near `gone`.
function chunk(p, x, y, a, R, gone = 1.6, r0 = 2.5, spread = 1) {
  if (a < 0 || a > gone) return
  const vx = R.range(-110, 110) * spread, vy = R.range(-200, -90), g = 520, tl = (-vy + Math.sqrt(vy * vy + 2 * g * Math.max(0, -y))) / g
  const tt = Math.min(a, tl), px = x + vx * tt + (a > tl ? vx * 0.15 * Math.min(0.3, a - tl) : 0), py = Math.min(-1, y + vy * tt + 0.5 * g * tt * tt)
  const r = r0 * R.range(0.6, 1.3) * (1 - sm(gone - 0.4, gone, a))
  if (r > 0.6) boulder(p, px, py - r, r, a < tl ? a * 9 : 0.5, R.range(0, 9))
}
// Ring flat on the floor, back half dimmer.
function oval(p, x, y, rx, ry, w, front, back) { const n = Math.ceil(rx * 3); for (let k = 0; k < w; k++) for (let i = 0; i < n; i++) { const a = (i / n) * TAU, s = Math.sin(a); p.px(x + Math.cos(a) * (rx - k), y + s * Math.max(1, ry - k * 0.4), s > 0 ? front : back) } }
// Little leaf: dark rim, lit middle; a is its spin.
function leaf(p, x, y, a, R) { const c = Math.cos(a) * 3.5, s = Math.sin(a) * 2, w = Math.abs(Math.sin(a * 0.7)) * 1.6 + 0.6; p.ellipse(x, y + 1, Math.abs(c) + 1.5, w + 0.8, INK); p.ellipse(x, y, Math.abs(c) + 1, w, R[1]); p.line(x - c, y - s * 0.3, x + c, y + s * 0.3, R[0]); p.px(x - c * 0.4 - 1, y - 1, R[2]) }
// Dizzy stars circling over a head.
function dizzy(p, hx, hy, t) { for (let i = 0; i < 3; i++) { const an = t * 7 + (i / 3) * TAU; p.circle(hx + Math.cos(an) * 10, hy + Math.sin(an) * 3, 1.5, C('#ffe066')); p.px(hx + Math.cos(an) * 10 - 1, hy + Math.sin(an) * 3 - 1, W) } }
// Grass tufts bent by the wind (w 0..1) and fluttering.
function tufts(p, x0, x1, w, t, seed = 1) { for (let x = x0; x < x1; x += 7) { const h = 3 + Math.floor(hash(x, seed) * 4), b = w * (3 + hash(seed, x) * 2) + Math.sin(t * 20 + x) * w * 0.8; p.line(x, 0, x + b, -h, C('#2e7a2a')); p.line(x + 1, 0, x + 1 + b * 0.8, -h + 1, C('#5ab04a')); p.px(x + b, -h, C('#8ad05a')) } }

// ---------- dragon
export const dragonTailSwipe = {
  id: 'bosses/dragon-tail-swipe', name: 'Dragon tail swipe', ...BOSS, duration: 3, scene: 'meadow',
  desc: 'The dragon spins on the spot and whips its tail round low, sweeping a small hero clean off their feet.',
  tags: ['dragon', 'tail', 'sweep', 'boss', 'knockdown'],
  cast: { default: 'dragon', rigs: ['XL'] }, foe: HERO,
  shake: t => (t > 0.8 && t < 0.95 ? 2.5 : t > 1.25 && t < 1.32 ? 1 : 0),
  draw(p, t, x) {
    const D = 3, HIT = 0.8, tt = hitstop(t, HIT, 0.06), HX = 54
    for (const [rx, r, s] of [[-112, 9, 2], [104, 7, 5], [118, 5, 8]]) boulder(p, rx, -r + 1, r, 0.4, s)
    const spin = seg(tt, 0.5, 0.85), back = seg(tt, 1.9, 2.45)
    const face = tt < 0.67 || tt > 2.18 ? 1 : -1
    const X = tt < 0.5 ? -48 : tt < 0.85 ? lerp(-48, -22, ease.outCubic(spin)) : tt < 1.9 ? -22 : lerp(-22, -48, ease.inOutQuad(back))
    const sq = 0.18 * bump(tt, 0.25, 0.6)
    const q = { x: X, face, squash: sq, lift: 3 * bump(tt, 0.55, 0.85) + 2 * bump(tt, 2.0, 2.4), wing: 0.3 + 0.5 * bump(tt, 0.5, 0.9) + 0.4 * bump(tt, 1.95, 2.4), reach: 0.2 * bump(tt, 0.9, 1.5), jaw: 0.6 * bump(tt, 0.95, 1.5), eyes: tt > 0.9 && tt < 1.5 ? 'happy' : 'angry', mouth: 'grit', t: 2 * Math.sin((TAU * t) / D) - 5.4 * bump(tt, 0.55, 1.05) }
    // the hero: legs swept out, lands flat on their back, dizzy, scrambles up
    const a = t - HIT
    let h = { x: HX, ...IDLE(t, D), eyes: 'open', mouth: 'flat', nh: [10, -44], fh: [2, -46], lean: 6 }
    if (a > 0) {
      const LIE = { lean: -84, crouch: 21, nf: [10, -3], ff: [6, -1], nh: [-14, -6], fh: [-8, -3], eyes: 'hurt', mouth: 'open' }
      const AIR = { lean: -60, crouch: 6, nf: [16, -16], ff: [10, -12], nh: [-12, -50], fh: [-18, -44], eyes: 'hurt', mouth: 'open' }
      h = { ...track(a, [[0, { ...h, eyes: 'hurt', mouth: 'open' }], [0.12, AIR], [0.4, LIE], [1.0, LIE], [1.25, { lean: -20, crouch: 12, nf: [8, 0], ff: [-6, 0], nh: [6, -14], fh: [-4, -12], eyes: 'open', mouth: 'open' }], [1.6, { ...IDLE(t, D), nh: [10, -44], fh: [2, -46], lean: 6 }]]), x: HX + 10 * ease.outCubic(seg(a, 0, 0.4)) - 10 * sm(1.0, 1.6, a) }
      h.lift = a < 0.4 ? Math.sin((a / 0.4) * Math.PI) * 14 : 0
      h.flash = a < 0.06 ? 1 : 0
      if (a > 1.6) h = blend(h, { ...IDLE(t, D), nh: [10, -44], fh: [2, -46], lean: 6, eyes: 'open', mouth: 'flat' }, sm(1.6, 1.9, a))
    }
    x.shadow(h.x, 0, 14, h.lift); x.shadow(X + face * 4, 0, 46)
    x.cast(q)
    // the sweep: a low arc of tail-coloured streaks that wraps round the dragon from back to front
    if (spin > 0.05 && spin < 1) for (let k = 0; k < 90; k++) {
      const v = spin - k * 0.005; if (v < 0) break
      const an = Math.PI * (1 - ease.inOutQuad(v)), px = X + Math.cos(an) * 76, py = -18 + Math.sin(an) * 12, th = Math.max(1, Math.round(6 * (1 - k / 90) * Math.min(1, (spin - 0.05) * 6)))
      p.rect(px - 1, py - th, 2, th * 2, k < 8 ? W : k < 24 ? C('#ffd0a0') : k < 50 ? C('#f47a4a') : C('#c83a2a')); if (k > 6) p.px(px, py - th, C('#fff0d0'))
    }
    if (a > 0.45 && a < 1.2) { dizzy(p, h.x + 18, -26, t) }
    x.foe({ t: lt(x), ...h })
    if (spin > 0.1 && spin < 0.95) for (let i = 0; i < 4; i++) dust(p, X + (i - 1.5) * 26, 0, (tt - 0.55 - i * 0.05) % 0.5, { n: 3, dir: face * -1, size: 0.8, seed: i + Math.floor(tt * 2) * 5 })
    impact(p, x.sw, HX - 4, -10, t - HIT, { size: 1.1, n: 16, dir: 1 })
    dust(p, HX + 10, 0, a - 0.4, { n: 9, dir: 1, size: 1.1, seed: 4 }); dust(p, X, 0, tt - 0.86, { n: 7, size: 1.2, seed: 9 })
    pop(p, 'SWEEP!', HX + 4, -84, a, C('#ff8a3a'))
  },
}

export const dragonWingGust = {
  id: 'bosses/dragon-wing-gust', name: 'Dragon wing gust', ...BOSS, duration: 3.4, scene: 'meadow',
  desc: 'The dragon beats its wings hard: a gale of leaves and dust shoves a braced hero back across the grass.',
  tags: ['dragon', 'wings', 'wind', 'gust', 'boss', 'knockback'],
  cast: { default: 'dragon', rigs: ['XL'] }, foe: HERO,
  draw(p, t, x) {
    const D = 3.4, G = sm(0.55, 0.85, t) * (1 - sm(2.05, 2.4, t)), beat = t > 0.4 && t < 2.3 ? (t - 0.4) / 0.38 : 0
    const down = beat ? Math.max(0, Math.sin(beat * TAU)) : 0
    const X = -58, q = { x: X, face: 1, wing: beat ? 0.45 + 0.55 * Math.cos(beat * TAU) : 0.3 + 0.4 * bump(t, 0.2, 0.45), lift: beat ? 4 * down * sm(0.4, 0.7, t) : 0, reach: -0.2 * G, eyes: 'angry', mouth: 'grit', jaw: 0.3 * G, t: 2 * Math.sin((TAU * t) / D) }
    // a sapling at the edge, bending with the wind
    const bend = G * (8 + 2 * Math.sin(t * 17)) + 1.5 * Math.sin((TAU * t) / D)
    prop(p, 84, -60, 46, 62, g => { const pts = [[100, 0], [100 + bend * 0.2, -16], [100 + bend * 0.6, -30], [100 + bend, -40]]; g.tube(pts, u => 3 - u * 1.6, (u, d) => s3(WOOD, 3.6 - d * 2)); for (const [ox, oy, r] of [[0, -46, 9], [-6, -40, 6], [6, -39, 6]]) ball(g, 100 + bend * 1.15 + ox, oy, r, r * 0.8, LEAF[0].concat([C('#b8f07a')]), 3.4) })
    // the hero braces behind crossed arms and is shoved back, feet skidding; then walks back in
    const slide = sm(0.7, 2.15, t), walk = seg(t, 2.45, 3.3), HX = t < 2.45 ? 26 + 54 * slide : lerp(80, 26, ease.inOutQuad(walk))
    const BRACE = { lean: 20, crouch: 8, nf: [10, 0], ff: [-10, 0], nh: [12, -48], fh: [10, -54], eyes: 'hurt', mouth: 'grit' }
    let h = blend({ x: HX, ...IDLE(t, D) }, BRACE, sm(0.45, 0.75, t) * (1 - sm(2.15, 2.45, t)))
    if (t > 2.45 && t < 3.3) h = { ...h, ...stride((walk * 3) % 1, false), lean: 4, eyes: 'open', mouth: 'flat' }
    h.x = HX
    x.shadow(HX, 0, 14); x.shadow(X + 4, 0, 46, q.lift)
    x.cast(q)
    x.foe({ t: lt(x) + G * 6, ...h })
    if (G > 0.05 && t < 2.3) for (let i = 0; i < 6; i++) dust(p, HX + 8, 0, ((t - 0.7 + i * 0.13) % 0.78), { n: 2, dir: 1, size: 0.7, seed: i * 3 + Math.floor((t + i * 0.13) / 0.78) })
    // the gust: crescent air waves off the wings, streaks, tumbling leaves and rolling dust, all racing right
    for (let i = 0; i < 4; i++) { const u = ((beat || 0) + i / 4) % 1, gx = X + 40 + u * 150, gy = -70 + u * 30; if (G > 0.2) p.arc(gx - 40, gy, 40, v => 3 * (1 - u) * Math.sin(v * Math.PI) + 0.3, -0.7, 0.7, u < 0.35 ? W : C('#d8ecff'), G * (1 - u)) }
    for (let i = 0; i < 18; i++) { const R = rng(i), u = ((t * 1.3 + R.next()) % 1), sx = -6 + u * 150, sy = -8 - R.range(0, 96) + Math.sin(u * 6 + i) * 4, L = (12 + R.range(0, 16)) * G; if (G > 0.15) { p.line(sx, sy, sx - L, sy, i % 3 ? C('#cfe6ff') : W); p.px(sx, sy, W) } }
    for (let i = 0; i < 14; i++) { const R = rng(40 + i), u = ((t * 0.9 + R.next()) % 1), lx = -10 + u * 150, ly = -6 - R.range(4, 70) + Math.sin(u * 9 + i) * 8, k = G * sm(0, 0.1, u) * (1 - sm(0.9, 1, u)); if (k > 0.3) leaf(p, lx, ly, t * 9 + i, LEAF[i % 3]) }
    for (let i = 0; i < 9; i++) { const R = rng(70 + i), u = ((t * 1.1 + R.next()) % 1), dxp = -4 + u * 140, r = (3 + u * 5) * G; if (r > 1.2) puff(p, dxp, -2 - r * 0.6 - Math.sin(u * 5) * 2, r, DUSTR) }
    tufts(p, -10, 128, G, t, 3)
    if (beat && down > 0.95) p.glow(X - 10, -80, 40, C('#ffffff'), 0.08)
  },
}

export const dragonRoar = {
  id: 'bosses/dragon-roar', name: 'Dragon roar', ...BOSS, duration: 3.4, scene: 'dungeon',
  desc: 'The dragon rears up and roars: shockwave rings pour out, the cave shakes, and rocks rain from the ceiling.',
  tags: ['dragon', 'roar', 'shockwave', 'boss', 'quake', 'cave'],
  cast: { default: 'dragon', rigs: ['XL'] }, foe: HERO,
  shake: t => (t > 1.0 && t < 2.2 ? 2 : 0),
  draw(p, t, x) {
    const D = 3.4, rear = bump(t, 0.35, 1.05), roar = sm(0.95, 1.1, t) * (1 - sm(2.05, 2.35, t)), X = -54
    const q = { x: X, face: 1, lift: 5 * rear, wing: 0.3 - 0.3 * rear + roar * (0.35 + 0.12 * Math.sin(t * 40)), reach: -0.3 * rear + 0.95 * roar, jaw: roar, eyes: rear > 0.5 ? 'closed' : 'angry', mouth: 'open', t: 2 * Math.sin((TAU * t) / D) }
    // ceiling: a band of rock with stalactites, lit along its lower edge
    prop(p, -130, -150, 260, 26, g => g.shade(-130, -150, 130, -124, (px, py) => { const hang = 6 + 5 * Math.sin(px * 0.21) + 7 * Math.max(0, Math.sin(px * 0.093 + 1)) ** 6; return py < -146 + hang ? s3(STONE, 1.2 + (py + 150) / 10 + (Math.sin(px * 1.3 + py) > 0.8 ? -0.8 : 0) + (Math.cos(px * 0.21) > 0.3 && py > -147 + hang - 2 ? 1 : 0)) : 0 }))
    // falling rocks: shaken loose, drop, shatter on the floor
    const ROCKS = [[-104, 1.15, 7], [-6, 1.3, 9], [36, 1.45, 6], [112, 1.6, 7], [14, 1.8, 7], [-74, 1.95, 5], [60, 2.05, 5]]
    ROCKS.forEach(([rx, t0, r], i) => {
      const a = t - t0, fall = 0.55; if (a < -0.25) return
      if (a < 0) { p.px(rx + Math.sin(t * 60 + i) * 1, -136, STONE[3]); return }
      if (a < fall) { const py = -136 + 0.5 * 470 * a * a; boulder(p, rx, Math.min(-r, py), r, a * 6, i); return }
      for (let k = 0; k < 6; k++) chunk(p, rx, -2, a - fall, rng(i * 13 + k), 0.75, r * 0.45)
      dust(p, rx, 0, a - fall, { n: 6, size: 0.9, seed: i })
    })
    for (let i = 0; i < 14; i++) { const R = rng(90 + i), u = ((t * 1.4 + R.next()) % 1), on = sm(1.0, 1.2, t) * (1 - sm(2.3, 2.6, t)); if (on > 0.3) p.px(-120 + R.next() * 240, -138 + u * 138, i % 2 ? STONE[4] : STONE[3]) }
    // the hero cowers under crossed arms, then straightens up
    const cower = sm(0.95, 1.2, t) * (1 - sm(2.3, 2.7, t)), HX = 88
    const h = blend({ x: HX, ...IDLE(t, D), mouth: 'flat' }, { crouch: 12, lean: -6, nh: [6, -56], fh: [2, -58], nf: [9, 0], ff: [-7, 0], eyes: 'hurt', mouth: 'open' }, cower)
    h.x = HX + Math.sin(t * 50) * cower
    x.shadow(HX, 0, 14); x.shadow(X + 4, 0, 46, q.lift)
    x.cast(q)
    x.foe({ t: lt(x), ...h })
    // the roar: thick rings from the jaws, warm white cooling to amber, and a heat haze of glow
    const [mx, my] = mouthAt(x, q)
    if (roar > 0.05) {
      for (let i = 0; i < 6; i++) { const u = ((t - 1.0) / 0.42 - i / 6 * 2.8 + 6) % 1, age = t - 1.0 - u * 0.42; if (t < 1.0 + u * 0.42 || t > 2.2 + u * 0.4) continue; const rr = 6 + u * 120, w = Math.max(1, Math.round(3 * (1 - u))); p.arc(mx, my, rr, v => w * (0.4 + 0.6 * Math.sin(v * Math.PI)), -1.1, 1.1, u < 0.3 ? W : C(u < 0.6 ? '#ffe6a0' : '#ffb05a')); p.glowRing(mx, my, rr, 6, C('#ffd27a'), 0.18 * (1 - u)) }
      p.glow(mx + 6, my, 30, C('#ffe6a0'), 0.35 * roar)
      for (let i = 0; i < 3; i++) p.line(mx + 6, my - 4 + i * 4, mx + 16 + Math.sin(t * 50 + i) * 2, my - 8 + i * 8, W, 0.7 * roar)
    }
    pop(p, 'ROAAR!', mx + 20, my - 20, t - 1.05, C('#ffb02c'))
  },
}

// ---------- kraken
function boat(p, bx, by, tip, back) {
  // mast and sail behind the passenger (back=true) or the hull in front (back=false)
  if (back) prop(p, bx - 20, by - 46, 34, 48, g => { g.tube([[bx - 4, by - 4], [bx - 4 + tip * 6, by - 42]], 1.3, (u, d) => s3(WOOD, 3.4 - d * 2)); poly(g, [[bx - 3 + tip * 5, by - 38], [bx - 3 + tip * 3, by - 14], [bx - 18 + tip * 3, by - 16]], (px, py) => s3(ramp(['#7a6a5a', '#c8b89a', '#efe2c4', '#fff6e0']), 2.8 - (px - bx) / -16 + ((Math.floor(py) % 6) === 0 ? -0.8 : 0))) })
  else prop(p, bx - 34, by - 14, 70, 30, g => {
    poly(g, [[bx - 32, by - 12], [bx + 32, by - 12], [bx + 22, by + 12], [bx - 24, by + 12]], (px, py) => s3(WOOD, 3.8 - (py - by + 12) / 7 + ((Math.floor(py) % 5) === 0 ? -0.9 : 0) - Math.abs(px - bx) / 40))
    g.line(bx - 32, by - 12, bx + 32, by - 12, WOOD[5]); g.line(bx - 31, by - 11, bx + 31, by - 11, WOOD[4]); for (const ox of [-20, -6, 8, 22]) { g.set(bx + ox, by - 6, IRON[4]); g.set(bx + ox, by - 5, IRON[1]) }
  })
}
export const krakenInkCloud = {
  id: 'bosses/kraken-ink-cloud', name: 'Kraken ink cloud', ...BOSS, duration: 3.6, scene: 'sea',
  desc: 'The kraken puffs up and sprays a jet of ink that blooms into a black cloud over a little boat.',
  tags: ['kraken', 'ink', 'cloud', 'boss', 'sea', 'blind'],
  cast: { default: 'kraken', rigs: ['XL'] }, foe: { default: 'pirate', alt: ['fox-courier', 'frog-knight', 'cat'] },
  draw(p, t, x) {
    const D = 3.6, X = -58, inhale = bump(t, 0.25, 0.95), spray = sm(0.85, 0.95, t) * (1 - sm(1.3, 1.45, t))
    const q = { x: X, face: 1, squash: 0.15 * spray, reach: 0.25 * spray, eyes: inhale > 0.4 ? 'closed' : t > 2.2 && t < 3.0 ? 'happy' : 'open', mouth: inhale > 0.3 || spray > 0.2 ? 'o' : t > 2.2 && t < 3.0 ? 'open' : 'smile', wing: 0.3, jaw: spray, t: lt(x) }
    const BX = 72, bob = Math.sin((TAU * 3 * t) / D) * 1.5, BY = -12 + bob, tip = Math.sin((TAU * 3 * t) / D + 1) * 0.5
    const [mx, my] = mouthAt(x, q), CX = BX - 2, CY = -56
    // the passenger: watches, flinches when the ink lands, coughs out of the cloud
    const hitA = t - 1.25, surprise = sm(1.0, 1.2, t) * (1 - sm(2.7, 3.1, t))
    const pa = blend({ ...IDLE(t, D), nh: [6, -46], fh: [-4, -44] }, { nh: [-4, -62], fh: [-12, -60], lean: -10, eyes: 'hurt', mouth: 'open' }, surprise)
    x.cast(q)
    boat(p, BX, BY, tip, true)
    x.foe({ t: lt(x), ...pa, x: BX + 2, y: BY + 8, flash: hitA > 0 && hitA < 0.06 ? 1 : 0 })
    boat(p, BX, BY, tip, false)
    for (let i = 0; i < 6; i++) { const sx = BX - 30 + i * 12 + Math.sin((TAU * 3 * t) / D + i) * 2; p.line(sx, BY + 13, sx + 6, BY + 13, C('#bfe6ff')) }
    // slick of ink spreading on the water under the cloud
    const slick = sm(1.3, 1.8, t) * (1 - sm(2.8, 3.4, t))
    if (slick > 0.05) { p.ellipse(CX, 4, 36 * slick, 4 * slick, INKC[1]); p.ellipse(CX - 4, 3, 24 * slick, 2 * slick, INKC[3]) }
    // the jet: blobs arcing from the beak to the boat
    if (t > 0.85 && t < 1.5) for (let i = 0; i < 16; i++) {
      const u = (t - 0.85) * 2.6 - i * 0.06; if (u < 0 || u > 1 || t - i * 0.023 > 1.36) continue
      const px = lerp(mx, CX, u), py = lerp(my, CY, u) - Math.sin(u * Math.PI) * 26, r = 2.6 + Math.sin(i) * 0.8 + u * 1.6
      p.circle(px, py, r + 1, INK); p.circle(px, py, r, INKC[2]); p.px(px - r * 0.4, py - r * 0.5, INKC[5])
    }
    // the cloud: puffs bloom out, churn, and thin away; two blinking eyes peer out from inside
    const bloom = ease.outBack(seg(t, 1.2, 1.7)), fade = sm(2.4, 3.2, t)
    if (bloom > 0 && fade < 1) {
      for (let i = 0; i < 15; i++) {
        const R = rng(30 + i), ang = R.next() * TAU, d = R.range(0, 26) * bloom, sway = Math.sin(t * 2 + i) * 2
        const r = R.range(10, 16) * bloom * (1 - fade * fade) * (1 - fade * 0.3)
        puff(p, CX + Math.cos(ang) * d * 1.2 + sway + fade * 10, CY + Math.sin(ang) * d * 0.9 - fade * 10, r, INKC)
      }
      if (t > 1.6 && t < 2.6 && Math.floor(t * 6) % 4 !== 0) for (const ex of [-3, 2]) { p.px(BX + ex, BY - 46, W); p.px(BX + ex, BY - 45, W) }
      p.glow(CX, CY, 40, C('#5a3a8a'), 0.15 * bloom * (1 - fade))
    }
    if (t > 1.3 && t < 1.6) for (let i = 0; i < 10; i++) { const R = rng(60 + i), a = t - 1.3, ang = R.next() * TAU, v = R.range(40, 90); p.circle(CX + Math.cos(ang) * v * a, CY + Math.sin(ang) * v * a + 200 * a * a, 1.5, INKC[3]) }
    pop(p, 'BLINDED!', BX, -78, t - 1.9, C('#c8a0ff'))
  },
}

export const krakenWhirlpool = {
  id: 'bosses/kraken-whirlpool', name: 'Kraken whirlpool', ...BOSS, duration: 4, scene: 'sea',
  desc: 'The kraken churns the sea with its tentacles into a spinning whirlpool that sucks drifting barrels down.',
  tags: ['kraken', 'whirlpool', 'water', 'vortex', 'boss', 'sea'],
  cast: { default: 'kraken', rigs: ['XL'] },
  draw(p, t, x) {
    const D = 4, X = -84, WX = 36, WY = -4, RX = 82, RY = 14, om = (TAU * 2 * t) / D
    x.cast({ x: X, face: 1, reach: 0.35 + 0.25 * Math.sin((TAU * 4 * t) / D), eyes: 'angry', mouth: 'grit', wing: 0.5 + 0.4 * Math.sin((TAU * 4 * t) / D), t: lt(x) })
    // funnel: stepped rings darkening into the eye
    const RING = ['#6aa8e0', '#3a7ec0', '#2a6aa8', '#1e5698', '#163e78', '#0e2a58', '#081a3a'].map(C)
    RING.forEach((c, i) => { const k = 1 - i / RING.length; p.ellipse(WX + (1 - k) * 4, WY + (1 - k) * 3, RX * k, RY * k, c) })
    p.ellipse(WX + 6, WY + 4, RX * 0.1, RY * 0.12, C('#040c1e'))
    // streaks wound along a log spiral, turning; the far half is dimmer than the near half
    for (let arm = 0; arm < 5; arm++) for (let i = 0; i < 70; i++) {
      const r = 1 - i / 78, th = arm * TAU / 5 - 2.4 * Math.log(r) + om, s = Math.sin(th)
      const px = WX + (1 - r) * 4 + Math.cos(th) * r * RX, py = WY + (1 - r) * 3 + s * r * RY
      p.px(px, py, r > 0.75 ? (s > 0 ? W : C('#bfe6ff')) : r > 0.4 ? (s > 0 ? C('#9ad0ff') : C('#6aa8e0')) : s > 0 ? C('#3a7ec0') : C('#2a6aa8'))
    }
    oval(p, WX, WY, RX + 2, RY + 1, 1, W, C('#bfe6ff'))
    // barrels drift in from the right, spiral round faster and faster, tip and sink into the eye
    const order = []
    for (let i = 0; i < 4; i++) { const u = ((t / D) + i / 4) % 1, r = 1.26 * (1 - u) ** 1.2, th = u * TAU * 1.7, s = Math.sin(th); order.push({ i, u, r, th, s }) }
    const drawBarrel = ({ i, u, r, th }) => {
      if (u > 0.93) return
      const sink = sm(0.7, 0.93, u), sc = 1 - 0.45 * sm(0.4, 0.93, u), bx = WX + Math.cos(th) * r * RX, by = WY + Math.sin(th) * r * RY + sink * 6, tilt = -Math.cos(th) * 0.5 * sm(0.2, 0.7, u) + Math.sin((TAU * 5 * t) / D + i) * 0.1
      const hh = 14 * sc, rx = 6 * sc, vis = 1 - sink
      prop(p, bx - 12, by - 18, 24, 22, g => g.shade(bx - 12, by - 18, bx + 12, by + 2, (px, py) => {
        const v = (by - py) / hh, lx = px - bx - tilt * (by - py), hw = rx * (0.84 + 0.16 * Math.sin(v * Math.PI)), uu = lx / hw
        if (v < 0 || v > vis || Math.abs(uu) > 1) return 0
        const hoop = Math.abs(v - 0.22) < 0.08 || Math.abs(v - 0.78) < 0.08, l = 3.6 - uu * 1.6 - uu * uu * 1.2
        return hoop ? s3(IRON, l + 0.6) : s3(WOOD, l - ((Math.floor(lx + 40) % 3) === 0 ? 0.8 : 0) + (v > 0.92 ? 0.8 : 0))
      }))
      for (let k = -1; k <= 1; k++) p.px(bx + k * 4 * sc, by + 1, W)
    }
    order.filter(b => b.s < 0).forEach(drawBarrel)
    // two tentacle tips churn through the water, circling the pool
    for (let k = 0; k < 2; k++) {
      const th = om * 0.5 * 2 + k * Math.PI, rr = 0.62, bx = WX + Math.cos(th) * rr * RX, by = WY + Math.sin(th) * rr * RY, dir = -Math.sin(th) > 0 ? 1 : -1, wav = Math.sin((TAU * 4 * t) / D + k * 2)
      prop(p, bx - 20, by - 34, 40, 38, g => { const pts = []; for (let j = 0; j <= 8; j++) { const u = j / 8; pts.push([bx + dir * (u * 8 + u * u * (10 + 6 * wav)), by - u * 30 + u * u * u * 14]) } g.tube(pts, u => 4.5 - u * 3.6, (u, d) => s3(KRAK, 4 - d * 1.8 - u * 0.4)); for (let j = 2; j < 8; j += 2) g.set(pts[j][0] + dir * 2, pts[j][1] + 1, C('#f0c8e4')) })
      oval(p, bx, by, 9, 2, 1, W, C('#bfe6ff'))
      for (let i = 0; i < 4; i++) { const R = rng(k * 9 + i), u = ((t * 2 + R.next()) % 1); p.px(bx + R.range(-8, 8), by - u * 16 + u * u * 16, C('#e8f8ff')) }
    }
    order.filter(b => b.s >= 0).forEach(drawBarrel)
    order.forEach(({ u, r, th }) => { const a = (u - 0.9) * 4; if (a > 0 && a < 0.4) { const bx = WX + Math.cos(th) * r * RX, by = WY + Math.sin(th) * r * RY + 6; p.circle(bx, by - a * 30, 1.5, W); oval(p, bx, by, 4 + a * 20, 1 + a * 3, 1, W, C('#9ad0ff')) } })
    for (let i = 0; i < 12; i++) { const R = rng(100 + i), u = ((t * 0.75 + R.next()) % 1), th = R.next() * TAU - u * 4; p.px(WX + Math.cos(th) * (RX + 3), WY + Math.sin(th) * (RY + 1) - u * 6, W) }
  },
}

// ---------- golem
export const golemRockThrow = {
  id: 'bosses/golem-rock-throw', name: 'Golem rock throw', ...STAGE, duration: 3.4, scene: 'meadow',
  desc: 'The golem digs its fists in, tears a boulder out of the ground, heaves it overhead and hurls it: it smashes into rubble.',
  tags: ['golem', 'boulder', 'throw', 'boss', 'smash', 'rubble'],
  cast: { default: 'golem', rigs: ['L'] },
  shake: t => (t > 0.72 && t < 0.82 ? 1 : t > 1.97 && t < 2.15 ? 3 : 0),
  draw(p, t, x) {
    const GX = -78, REL = 1.42, LAND = 1.97, LX = 92, k = x.k
    const IDL = { ...IDLE(t, 3.4), nh: [10, -38], fh: [-4, -40], nf: [8, 0], ff: [-8, 0], eyes: 'open', mouth: 'flat' }
    const poseAt = tq => track(tq, [[0, IDL], [0.3, IDL], [0.62, { crouch: 13, lean: 38, nh: [26, -6], fh: [20, -6], nf: [10, 0], ff: [-10, 0], eyes: 'angry', mouth: 'grit' }], [0.72, { crouch: 14, lean: 36, nh: [26, -8], fh: [20, -8], nf: [10, 0], ff: [-10, 0], eyes: 'angry', mouth: 'grit' }],
      [0.92, { crouch: 6, lean: 8, nh: [18, -44], fh: [10, -44], nf: [10, 0], ff: [-10, 0], eyes: 'angry', mouth: 'grit' }], [1.28, { crouch: 2, lean: -12, nh: [6, -72], fh: [0, -70], nf: [10, 0], ff: [-10, 0], eyes: 'angry', mouth: 'open' }],
      [REL, { crouch: 8, lean: 30, nh: [28, -58], fh: [20, -54], nf: [14, 0], ff: [-12, 0], eyes: 'angry', mouth: 'open' }], [1.7, { crouch: 10, lean: 26, nh: [24, -30], fh: [14, -28], nf: [14, 0], ff: [-12, 0], eyes: 'open', mouth: 'open' }], [2.3, IDL], [3.4, IDL]])
    const pose = poseAt(t), q = { ...pose, x: GX, face: 1 }, HOLE = GX + 30 * k
    // the hole it leaves, ringed with turned dirt, filling back in at the end
    const hole = sm(0.72, 0.8, t) * (1 - sm(2.8, 3.3, t))
    if (hole > 0.02) { p.ellipse(HOLE, 2, 15 * hole, 4 * hole, INK); p.ellipse(HOLE, 2, 13 * hole, 3 * hole, DIRT[0]); p.ellipse(HOLE - 2, 1, 9 * hole, 1.5 * hole, DIRT[1]); for (let i = 0; i < 6; i++) boulder(p, HOLE - 16 * hole + i * 6.4 * hole, -1, 1.6 * hole, i, i, DIRT) }
    x.shadow(GX, 0, 18 * k)
    x.cast(q)
    const hand = at(x, q, 'nh'), fhand = at(x, q, 'fh')
    const R0 = 15, rot = t < REL ? 0 : (t - REL) * 9
    let bx, by
    if (t < 0.72) { bx = HOLE; by = 4 }
    else if (t < REL) { bx = (hand[0] + fhand[0]) / 2 + 2; by = Math.min(hand[1], fhand[1]) + (t < 1.0 ? 4 : -R0 + 4) }
    else { const u = clamp((t - REL) / (LAND - REL)), qr = { ...poseAt(REL), x: GX, face: 1 }, h0 = at(x, qr, 'nh'), f0 = at(x, qr, 'fh'), sx = (h0[0] + f0[0]) / 2 + 2, sy = Math.min(h0[1], f0[1]) - R0 + 4; bx = lerp(sx, LX, u); by = lerp(sy, -R0, u * u) - Math.sin(u * Math.PI) * 30 }
    if (t > 0.6 && t < LAND) {
      if (t < 0.72) { const u = seg(t, 0.6, 0.72); p.ellipse(HOLE, 1, 14, 3, DIRT[1]); for (let i = 0; i < 5; i++) p.line(HOLE - 14 + i * 7, 1, HOLE - 18 + i * 9, 1 + u * 2, INK) }
      else boulder(p, bx, by, R0, rot, 7)
      if (t > 0.72 && t < 1.3) for (let i = 0; i < 6; i++) { const R = rng(i), a = (t - 0.72 - i * 0.07) % 0.45; if (a > 0) { const cx = bx + R.range(-8, 8), cy = by + 8 + 300 * a * a; if (cy < 0) boulder(p, cx, cy, 1.5, a * 9, i, DIRT) } }
      if (t > REL) smear(p, [[bx - 34, by + 10], [bx - 18, by + 4], [bx - 8, by + 1]], W, 0.6)
    }
    // tear-out: clods flung from the hole
    for (let i = 0; i < 6; i++) chunk(p, HOLE, -2, t - 0.75, rng(10 + i), 1.2, 2.2, 0.6)
    dust(p, HOLE, 0, t - 0.74, { n: 8, size: 1.1, seed: 2 })
    // smash: flash, rubble flying and settling, a dust cloud
    const a = t - LAND
    impact(p, x.sw, LX, -10, a, { size: 1.6, n: 18, ramp: ROCKFX, dir: -1 })
    for (let i = 0; i < 13; i++) chunk(p, LX, -8, a, rng(40 + i), 1.3, 4.2)
    if (a > 0 && a < 1.25) for (let i = 0; i < 10; i++) { const s = i % 2 ? 1 : -1, d = (6 + 40 * ease.outCubic(seg(a, 0, 0.8))) * (0.5 + (i >> 1) * 0.12), u = seg(a, 0.05, 1.25); puff(p, LX + s * d, -4 - (i % 3) * 5 - u * 8, (3 + u * 6) * (1 - sm(0.6, 1, u)), DUSTR) }
    if (a > 0) { const f = 1 - sm(2.6 - LAND + 0.4, 3.3 - LAND, a); if (f > 0.05) { p.ellipse(LX, 2, 16 * f, 3 * f, DIRT[1]); p.ellipse(LX - 2, 1, 10 * f, 1.5 * f, DIRT[0]) } }
    pop(p, 'CRASH!', LX - 14, -66, a, C('#ffb02c'))
  },
}

export const golemEarthquake = {
  id: 'bosses/golem-earthquake', name: 'Golem earthquake', ...STAGE, duration: 3.4, scene: 'plaza',
  desc: 'The golem raises a foot and stomps: the paving splits in a running crack and pillars of rock burst up along it.',
  tags: ['golem', 'stomp', 'earthquake', 'pillars', 'boss', 'aoe'],
  cast: { default: 'golem', rigs: ['L'] }, foe: { default: 'goblin-gunner', alt: ['fox-courier', 'cat', 'mushroom-chef'] },
  shake: t => (t > 0.95 && t < 1.2 ? 3 : t > 1.2 && t < 1.8 ? 1 : 0),
  draw(p, t, x) {
    const D = 3.4, ST = 0.95, tt = hitstop(t, ST, 0.08), GX = -84, k = x.k, a = t - ST
    const IDL = { ...IDLE(t, D), nh: [10, -38], fh: [-4, -40], nf: [8, 0], ff: [-8, 0], eyes: 'open', mouth: 'flat' }
    const pose = track(tt, [[0, IDL], [0.35, IDL], [0.8, { crouch: -2, lean: -8, nf: [12, -24], ff: [-8, 0], nh: [12, -78], fh: [2, -76], eyes: 'angry', mouth: 'grit' }], [0.86, { crouch: -2, lean: -8, nf: [12, -26], ff: [-8, 0], nh: [12, -80], fh: [2, -78], eyes: 'angry', mouth: 'grit' }],
      [ST, { crouch: 10, lean: 14, nf: [16, 0], ff: [-10, 0], nh: [22, -30], fh: [12, -30], eyes: 'angry', mouth: 'open' }], [1.5, { crouch: 8, lean: 10, nf: [16, 0], ff: [-10, 0], nh: [20, -32], fh: [10, -32], eyes: 'angry', mouth: 'grit' }], [2.2, IDL], [3.4, IDL]])
    const q = { ...pose, x: GX, face: 1 }, X0 = GX + 20 * k, X1 = 124, front = lerp(X0, X1, ease.outCubic(seg(a, 0, 0.75)))
    // the crack: a jagged seam across the paving, molten at the front, cooling to dark, closing up at the end
    const close = 1 - sm(2.7, 3.3, t)
    if (a > 0 && close > 0.02) { let px = X0, py = 4; for (let s = X0; s < front; s += 4) { const nx = s + 4, ny = 3 + Math.round(hash(s, 3) * 4), hot = clamp(1 - (front - s) / 50) * (1 - sm(1.6, 2.2, t)); p.line(px, py + 1, nx, ny + 1, INK); p.line(px, py, nx, ny, hot > 0.5 ? C('#ffc764') : hot > 0.15 ? C('#c8502a') : C('#3a2a20')); if (close > 0.6 && hash(s, 7) > 0.7) p.line(nx, ny, nx + 3, ny + (hash(s, 9) > 0.5 ? 3 : -2), INK); px = nx; py = ny } }
    if (a > 0 && a < 0.8) p.glow(front, 2, 18, C('#ff8a2a'), 0.4)
    // the hero between the pillars hops in fright when the quake reaches them
    const HX = 76, ha = t - (ST + 0.48), hop = ha > 0 && ha < 0.35 ? Math.sin((ha / 0.35) * Math.PI) * 12 : 0, scared = sm(0, 0.1, ha) * (1 - sm(1.2, 1.6, ha))
    const h = { ...blend({ ...IDLE(t, D) }, { nh: [-2, -60], fh: [-10, -58], lean: -10, crouch: 4, eyes: 'hurt', mouth: 'open' }, scared), x: HX + Math.sin(t * 50) * scared * 0.7, lift: hop }
    // pillars of rock punch up as the crack passes and sink back later
    const PIL = [[-22, 36, 9], [16, 50, 10], [46, 40, 8], [106, 60, 11]]
    x.shadow(HX, 0, 12, hop); x.shadow(GX, 0, 18 * k)
    const pillar = ([px, ph, pw], i) => {
      const born = ST + ((px - X0) / (X1 - X0)) ** 0.7 * 0.75 * 0.9, b = t - born, up = ease.outBack(seg(b, 0, 0.18)) * (1 - ease.inQuad(sm(2.35 - born + 0.2 * i * 0 + (i * 0.08), 2.85 - born + i * 0.08, b)))
      if (b < 0 || up <= 0.02) return
      const H = ph * up, by = 4
      prop(p, px - pw - 3, by - H - 6, pw * 2 + 7, H + 8, g => g.shade(px - pw - 2, by - H - 5, px + pw + 2, by, (gx, gy) => {
        const v = (by - gy) / Math.max(1, H), half = pw * (1 - 0.18 * v) + Math.sin(gy * 0.7 + i) * 0.6, top = by - H + 3 * Math.abs(Math.sin(gx * 0.9 + i * 2)), uu = (gx - px) / half
        if (Math.abs(uu) > 1 || gy < top) return 0
        return s3(STONE, 3.4 - uu * 1.3 - (gy < top + 2 ? -1 : 0) - ((Math.floor(gy + i * 3) % 7) === 0 ? 1 : 0) + (Math.sin(gx * 2.3 + gy * 1.1) > 0.9 ? -0.8 : 0))
      }))
      for (let c = 0; c < 6; c++) chunk(p, px, -H, b, rng(i * 20 + c), 1.0, 2.2, 0.7)
      dust(p, px, 2, b, { n: 7, size: 1, seed: i + 3 }); dust(p, px, 2, b - (2.45 - born + i * 0.08), { n: 6, size: 0.9, seed: i + 9 })
      for (let c = -1; c <= 1; c += 2) boulder(p, px + c * (pw + 2), 1, 2, c, i + c, STONE)
    }
    PIL.filter(([px]) => px < HX).forEach(pillar)
    x.foe({ t: lt(x), ...h })
    PIL.filter(([px]) => px >= HX).forEach(pillar)
    x.cast(q)
    impact(p, x.sw, GX + 18 * k, -2, a, { size: 1.2, n: 12, ramp: ROCKFX })
    const su = seg(a, 0, 0.5); if (su > 0 && su < 1) oval(p, GX + 18 * k, 2, 10 + 50 * ease.outExpo(su), 2 + 4 * su, Math.max(1, Math.round(3 * (1 - su))), su < 0.3 ? W : C('#ffe6a0'), C('#a89070'))
    dust(p, GX + 18 * k, 0, a, { n: 10, size: 1.3, seed: 2 })
    pop(p, 'QUAKE!', -10, -98, a, C('#ffb02c'))
  },
}

// ---------- orc
export const orcBerserk = {
  id: 'bosses/orc-berserk', name: 'Orc berserk', ...STAGE, duration: 3.8, scene: 'dungeon',
  desc: 'A war cry: eyes flare red, steam vents off the shoulders, a blood-red aura blazes up, and the orc charges.',
  tags: ['orc', 'berserk', 'rage', 'aura', 'charge', 'boss'],
  cast: { default: 'orc', rigs: ['L'] },
  shake: t => (t > 0.7 && t < 1.4 ? 1 : t > 1.5 && t < 2.15 ? 1 : 0),
  draw(p, t, x) {
    const D = 3.8, k = x.k, rage = sm(0.75, 1.0, t) * (1 - sm(2.35, 2.8, t))
    const IDL = { ...IDLE(t, D), nh: [12, -40], fh: [-4, -40], nf: [8, 0], ff: [-8, 0], eyes: 'open', mouth: 'flat' }
    const CRY = { crouch: 0, lean: -14, nh: [16, -72], fh: [-18, -66], nf: [12, 0], ff: [-12, 0], eyes: 'angry', mouth: 'open' }
    const run = seg(t, 1.5, 2.15), skid = seg(t, 2.15, 2.45), walk = seg(t, 2.65, 3.6)
    let ox = -64, face = 1, pose
    if (t < 1.5) pose = track(t, [[0, IDL], [0.3, IDL], [0.58, { crouch: 10, lean: 22, nh: [8, -24], fh: [2, -26], nf: [10, 0], ff: [-10, 0], eyes: 'angry', mouth: 'grit' }], [0.75, CRY], [1.35, { ...CRY, nh: [18, -74], fh: [-20, -68] }], [1.5, { crouch: 8, lean: 26, nh: [22, -50], fh: [4, -42], nf: [12, 0], ff: [-12, 0], eyes: 'angry', mouth: 'grit' }]])
    else if (t < 2.15) { ox = lerp(-64, 40, ease.inQuad(run)); pose = { ...stride((run * 3.2) % 1), lean: 26, eyes: 'angry', mouth: 'grit', nh: [24, -52] } }
    else if (t < 2.65) { ox = lerp(40, 56, ease.outCubic(skid)); pose = track(t, [[2.15, { crouch: 10, lean: -10, nf: [18, 0], ff: [-10, 0], nh: [20, -50], fh: [-8, -44], eyes: 'angry', mouth: 'open' }], [2.65, { ...IDL, eyes: 'open' }]]) }
    else if (t < 3.6) { ox = lerp(56, -64, ease.inOutQuad(walk)); face = -1; pose = { ...IDL, ...stride((walk * 4) % 1, false), lean: 4 } }
    else pose = IDL
    const q = { ...pose, x: ox, face, t: lt(x) }
    x.shadow(ox, 0, 18 * k)
    // the aura: tongues of red flame licking up the silhouette, and red light on the floor
    const B = bodyOf(x, q)
    if (rage > 0.02) {
      p.glow(ox, -40 * k, 70, RAGE[5], 0.35 * rage); p.ellipse(ox, 1, 26 * rage, 3 * rage, RAGE[6])
      for (let i = 0; i < 9; i++) { const u = i / 8 - 0.5, hx = ox + u * B.w * 2.8 - (run > 0 && run < 1 ? 10 : 0), hgt = (-B.y0 + 14) * (1 - Math.abs(u) * 0.55) * rage * (0.85 + 0.15 * Math.sin(t * 13 + i)); tongue(p, hx, 0, hgt, 7, run > 0 && run < 1 ? -18 : u * 10, t, D, i + 1, RAGE, -1) }
    }
    if (run > 0 && run < 1) { for (let i = 0; i < 5; i++) p.line(ox - 24 - i * 4, -18 - i * 14, ox - 54 - i * 8, -18 - i * 14, i % 2 ? RAGE[3] : W, 0.6); for (let i = 0; i < 4; i++) dust(p, ox - 6, 0, (t - 1.5 + i * 0.09) % 0.36, { n: 3, dir: -1, size: 0.8, seed: i + Math.floor((t + i * 0.09) / 0.36) * 4 }) }
    x.cast({ ...q, flash: rage > 0.5 && Math.floor(t * 10) % 5 === 0 ? 2 : 0 })
    if (rage > 0.02) for (let i = 0; i < 4; i++) { const u = (i % 2 ? 1 : -1) * (0.55 + (i >> 1) * 0.2), hgt = (-B.y0 * 0.55) * rage * (0.8 + 0.2 * Math.sin(t * 11 + i * 2)); tongue(p, ox + u * B.w * 1.5 - (run > 0 && run < 1 ? 8 : 0), 0, hgt, 4, run > 0 && run < 1 ? -12 : u * 6, t, D, i + 20, RAGE, -1) }
    // red eyes and the war cry rings
    for (const [ex, ey] of eyesAt(x, q)) if (rage > 0.05) { p.glow(ex, ey, 10, RAGE[4], 0.8 * rage); p.px(ex, ey, W); p.px(ex + face, ey, RAGE[2]) }
    if (t > 0.75 && t < 1.45) { const [mx, my] = mouthAt(x, q); for (let i = 0; i < 3; i++) { const u = ((t - 0.75) * 2.4 + i / 3) % 1; p.arc(mx, my, 6 + u * 40, v => Math.max(1, Math.round(2 * (1 - u))) * Math.sin(v * Math.PI) + 0.5, -1.0, 1.0, u < 0.4 ? W : RAGE[2]) } }
    // steam: jets from the shoulders, rhythmic, rising and curling
    if (t > 0.85 && t < 3.0) { const sh = at(x, q, 'chest'); for (let i = 0; i < 10; i++) { const R = rng(i), u = ((t * 1.6 + R.next()) % 1), on = sm(0.85, 1.0, t) * (1 - sm(2.6, 3.0, t)); if (on < 0.3) continue; const side = i % 2 ? 1 : -1; puff(p, sh[0] + side * 12 * k + Math.sin(u * 7 + i) * 3 - (run > 0 && run < 1 ? u * 30 : 0), sh[1] - 8 - u * 34, (1.5 + u * 4.5) * on * (1 - u * 0.4), STEAM) } }
    dust(p, 56, 0, t - 2.2, { n: 9, dir: 1, size: 1.2, seed: 5 })
    pop(p, 'RAAAGH!', ox + 4, -122, t - 0.8, RAGE[3])
  },
}

// ---------- boss intro and defeat
export const bossIntro = {
  id: 'bosses/boss-intro', name: 'Boss intro', ...BOSS, duration: 4.6, scene: 'dungeon',
  desc: 'Torches flare, the portcullis grinds up, the boss steps out of the dark, and its name banner and health bar slide in.',
  tags: ['boss', 'intro', 'gate', 'ui', 'health-bar', 'banner'],
  cast: { default: 'orc', rigs: ['L'] },
  shake: t => ((t > 1.65 && t < 1.75) || (t > 2.05 && t < 2.15) ? 2 : t > 0.5 && t < 1.4 ? 0.6 : 0),
  draw(p, t, x) {
    const D = 4.6, XL = x.rig === 'XL', GX = XL ? -42 : -50, AW = XL ? 72 : 44, AH = XL ? 140 : 132, OUT = XL ? 30 : 20
    const gate = ease.inOutQuad(seg(t, 0.4, 1.4)) * (1 - ease.inOutQuad(seg(t, 4.0, 4.5))), step = seg(t, 1.5, 2.3), back = seg(t, 3.5, 4.1)
    const bx = lerp(GX - 6, OUT, ease.inOutQuad(step) * (1 - ease.inOutQuad(back))), by = lerp(-6, 0, sm(1.5, 1.9, t) * (1 - sm(3.6, 4.0, t)))
    const walking = (step > 0 && step < 1) || (back > 0 && back < 1)
    const inside = by < -3
    const inArch = (px, py) => Math.abs(px - GX) < AW && (py > -(AH - AW * 0.5) || ((px - GX) / AW) ** 2 + ((py + AH - AW * 0.5) / (AW * 0.5)) ** 2 < 1)
    // dark passage
    p.rect(GX - AW, -(AH - AW * 0.5), AW * 2, AH - AW * 0.5, C('#06050a')); p.ellipse(GX, -(AH - AW * 0.5), AW, AW * 0.5, C('#06050a'))
    for (let y = -10; y > -AH + 10; y -= 18) p.rect(GX - AW + 4, y, AW * 2 - 8, 1, C('#0e0c16'))
    const pose = walking ? { ...stride(((step || back) * 3) % 1, false), lean: 6, eyes: 'angry', mouth: 'grit', nh: [12, -42] } : { ...IDLE(t, D), nh: [12, -40], fh: [-4, -40], eyes: 'angry', mouth: t > 2.4 && t < 3.3 ? 'open' : 'grit' }
    const q = { ...pose, x: bx, y: by, face: back > 0 && back < 1 ? -1 : 1, t: lt(x), lift: XL && walking ? Math.abs(Math.sin((step || back) * TAU * 1.5)) * 3 : 0, wing: 0.3 + (t > 2.4 && t < 3.3 ? 0.5 : 0), jaw: t > 2.4 && t < 3.0 ? 0.8 : 0, reach: t > 2.4 && t < 3.0 ? 0.5 : 0 }
    if (inside) { x.cast(q); for (const [ex, ey] of eyesAt(x, q)) { p.glow(ex, ey, 9, C('#ff3a2a'), 0.7); p.px(ex, ey, C('#ffd0a0')) } }
    // portcullis: iron grid, lit on its left edges, spiked foot; rises into the arch
    const gy = -gate * (AH + 4)
    for (let px = GX - AW + 3; px < GX + AW; px += 8) for (let py = gy - AH; py < gy; py++) if (inArch(px, py) || inArch(px + 1, py)) { p.rect(px, py, 3, 1, IRON[2]); p.px(px, py, IRON[4]); p.px(px + 2, py, IRON[0]) }
    for (let py = gy - 8; py > gy - AH; py -= 14) for (let px = GX - AW; px < GX + AW; px++) if (inArch(px, py)) { p.px(px, py, IRON[3]); p.px(px, py + 1, IRON[1]) }
    for (let px = GX - AW + 3; px < GX + AW; px += 8) if (inArch(px, gy)) { p.rect(px, gy, 3, 3, IRON[3]); p.px(px + 1, gy + 3, IRON[4]) }
    // the arch: voussoir stones around the opening
    prop(p, GX - AW - 14, -AH - 14, AW * 2 + 28, AH + 16, g => g.shade(GX - AW - 12, -AH - 12, GX + AW + 12, 0, (px, py) => {
      if (inArch(px, py)) return 0
      const cy = -(AH - AW * 0.5), dx = (px - GX) / (AW + 11), side = Math.abs(px - GX) < AW + 11 && py > cy, top = dx * dx + ((py - cy) / (AW * 0.5 + 11)) ** 2 < 1 && py <= cy
      if (!side && !top) return 0
      const joint = top ? Math.abs(Math.sin(Math.atan2(py - cy, px - GX) * 9)) < 0.12 : Math.floor(py) % 12 === 0
      return s3(STONE, 3.2 - (px - GX) / (AW + 12) * (top ? 0.6 : 0.2) - ((py - cy) / -AH) * 0.4 - (joint ? 1.4 : 0) + (px < GX ? 0.4 : -0.2) + (Math.sin(px * 1.7 + py * 2.1) > 0.9 ? -0.6 : 0))
    }))
    // torches either side, flaring when the gate starts to rise
    for (const tx of [GX - AW - 22, GX + AW + 22]) { const fl = 0.8 + 0.4 * sm(0.2, 0.5, t) * (1 - sm(4.1, 4.5, t)); prop(p, tx - 4, -64, 9, 26, g => { block(g, tx, -52, 3, 8, 3, (u, v) => s3(WOOD, 3.4 - u - v)); block(g, tx, -58, 4, 2, 3, (u, v) => s3(IRON, 4 - u - v)) }); tongue(p, tx, -60, 12 * fl, 4, 0, t, D, Math.round(tx), FIRE_RAMP); p.glow(tx, -64, 40 * fl, C('#ff8a2a'), 0.35) }
    if (!inside) x.cast(q)
    const stomp = [1.7, 2.1].map(s => t - s)
    stomp.forEach((s, i) => dust(p, bx + (i ? 10 : -4), 0, s, { n: 7, size: XL ? 1.5 : 1.1, seed: i + 2 }))
    if (gate > 0 && gate < 1 && t < 1.5) for (let i = 0; i < 4; i++) { const R = rng(i), u = ((t * 2 + R.next()) % 1); p.px(GX - AW + R.next() * AW * 2, gy + u * 30, STONE[3]) }
    // UI: banner from the left, health bar from the right, both leave before the loop
    const bin = ease.outBack(seg(t, 2.3, 2.65)) * (1 - ease.inBack(seg(t, 3.5, 3.8))), hin = ease.outCubic(seg(t, 2.5, 2.85)) * (1 - ease.inQuad(seg(t, 3.45, 3.75)))
    const name = (x.spec.name ?? 'BOSS').toUpperCase()
    if (bin > 0.001) {
      const cx = lerp(-200, 0, bin), w = Math.max(70, name.length * 8 + 30), y0 = -142
      p.poly([[cx - w / 2 - 8, y0], [cx + w / 2 + 8, y0], [cx + w / 2, y0 + 9], [cx + w / 2 + 8, y0 + 18], [cx - w / 2 - 8, y0 + 18], [cx - w / 2, y0 + 9]], INK)
      p.rect(cx - w / 2, y0 + 1, w, 16, C('#8a1414')); p.rect(cx - w / 2, y0 + 1, w, 2, C('#c83a2a')); p.rect(cx - w / 2, y0 + 15, w, 2, C('#4a0a0a'))
      p.text(name, cx, y0 + 4, GOLD[4], { align: 'center', scale: 2, outline: INK })
    }
    if (hin > 0.001) {
      const x0 = lerp(140, -60, hin), y0 = -120, fill = ease.outCubic(seg(t, 2.85, 3.3)) * 116
      p.rect(x0 - 1, y0 - 1, 122, 9, INK); p.rect(x0, y0, 120, 7, C('#2a0a10'))
      if (fill > 1) { p.rect(x0 + 2, y0 + 1, fill, 5, C('#d8202a')); p.rect(x0 + 2, y0 + 1, fill, 1, C('#ff8a6a')); p.rect(x0 + 2, y0 + 5, fill, 1, C('#7a0a14')); if (fill < 115) p.rect(x0 + 1 + fill, y0 + 1, 2, 5, W) }
      for (let i = 1; i < 6; i++) p.px(x0 + i * 20, y0 + 1, C('#140c18'))
      p.text('BOSS', x0 - 2, y0 - 9, W, { outline: INK })
    }
  },
}

export const bossDefeat = {
  id: 'bosses/boss-defeat', name: 'Boss defeat', ...BOSS, duration: 4.6, scene: 'tower',
  desc: 'The boss staggers and flashes, a chain of explosions bursts across it, it collapses into smoke and drops its loot.',
  tags: ['boss', 'defeat', 'explosion', 'loot', 'victory', 'smoke'],
  cast: { default: 'orc', rigs: ['L', 'XL'] }, foe: HERO,
  shake: t => (t > 1.0 && t < 1.9 ? 1.5 : t > 1.95 && t < 2.2 ? 3 : 0),
  draw(p, t, x) {
    const D = 4.6, XL = x.rig === 'XL', BX = XL ? -50 : -30, GONE = 2.0, HX = 92
    const stag = seg(t, 0.25, 1.95), buckle = sm(1.4, 1.95, t), back = sm(4.0, 4.4, t)
    const IDL = { ...IDLE(t, D), nh: [12, -40], fh: [-4, -40], eyes: 'angry', mouth: 'grit' }
    const wob = Math.sin(stag * 13) * (stag > 0 && stag < 1 ? 1 : 0)
    const q = { ...blend(IDL, { lean: -10 + wob * 12, crouch: 4 + buckle * 14, nh: [-4, -54 + buckle * 30], fh: [-14, -48 + buckle * 30], nf: [8 + wob * 4, 0], ff: [-8, 0], eyes: 'hurt', mouth: 'open' }, sm(0.2, 0.4, t)), x: BX - 6 * sm(0.3, 0.8, t) + wob * 3, face: 1, t: lt(x), squash: XL ? buckle * 0.6 : 0, wing: 0.3 + wob * 0.3, reach: -0.4 * buckle, jaw: 0.6 * sm(0.3, 0.5, t), flash: t > 0.5 && t < GONE && Math.floor(t * 12) % 2 === 0 ? 1 : 0 }
    if (back > 0) Object.assign(q, IDL, { x: BX, flash: back < 0.5 ? 1 : 0 })
    const B = bodyOf(x, q)
    // the hero stands guard, then punches the air
    const cheer = sm(2.3, 2.5, t) * (1 - sm(3.6, 3.9, t)), hop = cheer > 0.5 ? Math.abs(Math.sin((t - 2.3) * 7)) * 8 * (1 - sm(3.3, 3.6, t)) : 0
    const h = { ...blend({ ...IDLE(t, D), nh: [10, -44], fh: [2, -46], lean: 6 }, { nh: [6, -84], fh: [-8, -50], lean: -4, eyes: 'happy', mouth: 'open' }, cheer), x: HX, lift: hop }
    x.shadow(HX, 0, 14, hop)
    if (t < GONE || back > 0) { x.shadow(BX, 0, XL ? 44 : 18 * x.k); x.cast(q) }
    x.foe({ t: lt(x), ...h })
    // chain of explosions popping across the body
    const CH = [[1.0, -0.6, 0.3], [1.15, 0.5, 0.55], [1.3, -0.2, 0.75], [1.45, 0.7, 0.2], [1.6, -0.7, 0.6], [1.75, 0.2, 0.4], [1.9, 0, 0.55]]
    CH.forEach(([s, u, v], i) => boom(p, x.sw, BX + B.cx + u * B.w, lerp(B.y0, B.y1, v), t - s, i === 6 ? (XL ? 1.8 : 1.3) : XL ? 0.9 : 0.65, i + 1))
    // collapse into smoke: a rolling column where the boss was, thinning out
    const sa = t - GONE
    if (sa > -0.05 && sa < 2.2) for (let i = 0; i < 24; i++) { const R = rng(200 + i), b = R.range(0, 0.25), u = (sa - b) / R.range(1.3, 1.9); if (u <= 0 || u >= 1) continue; puff(p, BX + B.cx + R.range(-1, 1) * B.w * (0.8 + u * 0.6) + Math.sin(u * 4 + i) * 3, lerp(B.y1, B.y0, R.next()) * (0.75 - 0.25 * u) - u * 34, (XL ? 17 : 12) * Math.min(1, u * 5) * (1 - u * u) * R.range(0.75, 1.2), SMKL, 1 - clamp(u * 4)) }
    // loot: a chest drops out of the smoke, bursts open, coins and a gem spill and bounce
    const la = t - 2.25, LX = BX + 12, collect = sm(3.5, 3.9, t), gone = 1 - sm(3.85, 4.0, t)
    if (la > 0 && gone > 0) {
      const fall = clamp(la / 0.3), cy = la < 0.3 ? lerp(-70, 0, fall * fall) : -Math.abs(Math.sin((la - 0.3) * 10)) * 6 * Math.exp(-(la - 0.3) * 6), open = ease.outBack(seg(la, 0.55, 0.75))
      prop(p, LX - 14, cy - 34, 30, 36, g => {
        block(g, LX, cy - 8, 12, 8, 6, (u, v) => (Math.abs(v + 0.3) < 0.15 ? s3(GOLD, 3.4 - u) : s3(WOOD, 3.6 - u * 1.2 - v)))
        block(g, LX, cy - 9, 2.5, 3, 4, (u, v) => s3(GOLD, 4.4 - u - v))
        const lid = open * 1.9, lx = Math.sin(lid) * 8, ly = -Math.cos(lid) * 8
        poly(g, [[LX - 12, cy - 16], [LX + 12, cy - 16], [LX + 12 + lx, cy - 16 + ly], [LX - 12 + lx, cy - 16 + ly]], (px, py) => s3(WOOD, 4 - (px - LX) / 20 - open))
      }, gone)
      if (open > 0.3) p.glow(LX, cy - 22, 36, GOLD[3], 0.5 * gone)
      for (let i = 0; i < 12; i++) {
        const R = rng(300 + i), ca = la - 0.6 - R.range(0, 0.2); if (ca < 0) continue
        const vx = R.range(-60, 60), vy = R.range(-190, -120), g = 440, tl = (-vy + Math.sqrt(vy * vy + 2 * g * 16)) / g
        let px = LX + vx * Math.min(ca, tl), py = -16 + vy * Math.min(ca, tl) + 0.5 * g * Math.min(ca, tl) ** 2
        if (ca > tl) { const b = ca - tl; px += vx * 0.3 * Math.min(b, 0.4); py = -Math.abs(Math.sin(b * 10)) * 8 * Math.exp(-b * 5) }
        if (collect > 0) { px = lerp(px, HX, ease.inQuad(collect)); py = lerp(py, -60, ease.inQuad(collect)) }
        const spin = Math.abs(Math.cos(t * 12 + i)), w = Math.max(1, 3 * spin)
        if (i === 0) { p.poly([[px, py - 9], [px + 4, py - 5], [px, py], [px - 4, py - 5]], INK); p.poly([[px, py - 8], [px + 3, py - 5], [px, py - 1], [px - 3, py - 5]], C('#3ad0ff')); p.px(px - 1, py - 6, W) }
        else { p.ellipse(px, py - 3, w + 1, 4, INK); p.ellipse(px, py - 3, w, 3, GOLD[spin > 0.5 ? 3 : 2]); if (spin > 0.6) p.px(px - 1, py - 5, W) }
      }
      if (la > 0.8) for (let i = 0; i < 4; i++) sparkle(p, LX + Math.cos(i * 1.7 + t * 2) * 22, -18 + Math.sin(i * 2.3 + t * 3) * 10, 3, W, GOLD[4], 0.6 * gone)
    }
    pop(p, '+500', HX - 10, -70, t - 3.6, GOLD[3])
    pop(p, 'DEFEATED!', BX + 10, XL ? -120 : -100, t - 2.05, C('#ff8a3a'))
    // respawn puff so the loop flows back to the start
    if (back > 0 && back < 1) for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + t * 3, d = 10 + back * 24; puff(p, BX + Math.cos(a) * d, -30 + Math.sin(a) * d * 0.6, 6 * (1 - back), ramp(['#1a0e2a', '#2e1a4a', '#4a2a7a', '#6a4a9a', '#8a6aba', '#b090d8'])) }
  },
}
