// Batch 2, part 5: torches, barrels, dynamite, lightning, a tesla coil, holy light, chests, hearts, a star wipe, confetti.
import { C, W, track, hitstop, impact, dust, smear, pop, sm, seg, ease, clamp, lerp, TAU, P, rng, sparkle, flare, FIRE_RAMP } from './_fx.js'
import { Grid, tongue, firePuff } from '../vendor/pixelfx/critters-lib.js'
import { bolt, forks, star, mix, createFrame, painterFor } from '../vendor/pixelfx/index.js'
import { ramp, s3, block, ball, limb, outlineFn, INK } from '../cast/kit.js'
import { character } from '../cast/index.js'
import { SCENES } from '../scenes.js'
import { stride } from './movement.js'

const STAGE = { size: [256, 160], origin: [128, 140], fps: 30, loop: true }
const HUMANOID = ['S', 'M', 'L']
const REST = { nf: [7, 0], ff: [-7, 0], nh: [8, -38], fh: [-6, -40] }
const WOOD = ramp(['#22120a', '#42240f', '#64381a', '#8a5226', '#b07434', '#d49a52'])
const IRON = ramp(['#121018', '#22202c', '#363442', '#52505f', '#767688', '#a6a8b8'])
const GOLD = ramp(['#5a2a10', '#a8601a', '#e8a01a', '#ffd23a', '#fff0a0', '#ffffff'])
const KEG = ramp(['#2e0808', '#5a1210', '#8a2016', '#b8361f', '#de5a38', '#f48a5a'])
const SMK = ['#1c1820', '#2c2832', '#433d4a', '#5e5666', '#7e7686'].map(C)
const ZAP = ['#ffffff', '#e0f6ff', '#9ad8ff', '#4a9aff', '#2a4ab8'].map(C)
const SOFTOL = mix(INK, C('#6a5a7a'), 0.45)

// A prop drawn into a grid, wrapped in the same per-side outline as the cast, then put on the stage.
function prop(p, x0, y0, w, h, fn, fade = 1) { const g = new Grid(x0, y0, w, h); fn(g); g.outline(outlineFn(SOFTOL)); g.draw(p, fade); return g }
// A shaded rounded block lit from the top-left.
const slab = (g, cx, cy, rx, ry, R, n = 6, b = R.length - 1.6) => block(g, cx, cy, rx, ry, n, (u, v) => s3(R, b - u * 0.9 - v * 1.3))
// Where the near hand lands for a pose (screen space).
const handAt = (x, ps) => [ps.x + ps.nh[0] * x.k, ps.nh[1] * x.k + (ps.crouch ?? 0) * x.k * 0.3 - (ps.lift ?? 0)]
// A wooden barrel standing on (cx, by): bulging staves, two iron hoops, a lid rim. R picks the wood.
function barrel(g, cx, by, rx, h, R = WOOD) {
  g.shade(cx - rx - 1, by - h, cx + rx + 1, by - 1, (x, y) => {
    const v = (by - y) / h, hw = rx * (0.84 + 0.16 * Math.sin(v * Math.PI)), u = (x - cx) / hw
    if (Math.abs(u) > 1) return 0
    const hoop = Math.abs(v - 0.2) < 0.07 || Math.abs(v - 0.8) < 0.07, l = 3.6 - u * 1.6 - u * u * 1.2
    return hoop ? s3(IRON, l + 0.6) : s3(R, l - ((Math.floor(x - cx + 40) % 4) === 0 ? 0.8 : 0))
  })
  g.ellipse(cx, by - h, rx * 0.84, 2, (nx, ny) => s3(R, 2.6 - nx - ny))
  g.ellipse(cx, by - h, rx * 0.6, 1, R[1])
}
// Solid smoke puff, lit top-left (no translucency).
function puff(p, x, y, r, warm = 0) {
  if (r < 0.8) return
  const c = i => (warm > 0 ? mix(SMK[i], C('#ff8a2a'), warm * 0.35) : SMK[i])
  p.circle(x, y, r, c(1)); p.circle(x - r * 0.2, y - r * 0.25, r * 0.74, c(2)); if (r > 2.5) p.circle(x - r * 0.38, y - r * 0.42, r * 0.36, c(3))
}
// An explosion at (x, y) a seconds old, scale s: flash, shock ring, rolling fire, rising smoke, embers, scorch.
function boom(p, sw, x, y, a, s = 1, seed = 1) {
  if (a < 0 || a > 2.4) return
  if (a > 0.08) { const u = clamp((a - 0.08) / 2.2); p.ellipse(x, y + 1, 12 * s * (1 - u * 0.3), 2.5 * s, SMK[0]) }
  for (let i = 0; i < 12; i++) {
    const R = rng(seed * 31 + i), b = 0.08 + R.range(0, 0.2), life = R.range(1.3, 1.9), u = (a - b) / life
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
// A tumbling chunk (stave, clod, shard) thrown from (x, y): flies, lands, skids, then sinks away near `gone`.
function chunk(p, x, y, a, R, cols, gone = 9) {
  if (a < 0 || a > gone) return
  const vx = R.range(-90, 90), vy = R.range(-220, -110), g = 520, tl = (-vy + Math.sqrt(vy * vy + 2 * g * -y)) / g
  const tt = Math.min(a, tl), px = x + vx * tt + (a > tl ? vx * 0.15 * Math.min(0.3, a - tl) : 0), py = Math.min(-1, y + vy * tt + 0.5 * g * tt * tt)
  const ang = a < tl ? a * R.range(8, 18) : R.next() * 3, L = R.range(2, 4), c = Math.cos(ang) * L, s = Math.sin(ang) * L
  if (a > gone - 0.3 && Math.floor(a * 20) % 2) return
  p.line(px - c, py - s, px + c, py + s, cols[0]); p.line(px - c, py - s + 1, px + c, py + s + 1, cols[1])
}
// A jagged double-lined bolt from a to b, reseeded every couple of frames so it crackles.
function zap(p, x0, y0, x1, y1, seed, k = 1, w = 2) {
  const r = rng(seed), path = bolt(r, x0, y0, x1, y1, { jag: 0.22, depth: 5 })
  for (let i = 1; i < path.length; i++) { const [a, b] = [path[i - 1], path[i]]; p.line(a[0], a[1] + 1, b[0], b[1] + 1, ZAP[3]); if (w > 1) p.line(a[0] + 1, a[1], b[0] + 1, b[1], ZAP[2]); p.line(a[0], a[1], b[0], b[1], k > 0.5 ? W : ZAP[1]) }
  for (const f of forks(r, path, { count: 2, len: 12 })) for (let i = 1; i < f.length; i++) p.line(f[i - 1][0], f[i - 1][1], f[i][0], f[i][1], ZAP[2])
  p.glowLine(x0, y0, x1, y1, 14, ZAP[2], 0.5 * k)
}
// A heart shape (for pickups): two lobes and a point, lit top-left.
function heart(g, cx, cy, s, R) {
  g.shade(cx - 5 * s, cy - 4 * s, cx + 5 * s, cy + 5 * s, (x, y) => {
    const u = (x - cx) / (4.6 * s), v = (y - cy) / (4.6 * s) + 0.15, q = u * u + Math.pow(v - Math.sqrt(Math.abs(u)) * 0.75, 2)
    return q > 1 ? 0 : s3(R, R.length - 1.4 - u * 1.2 - v * 1.4 - q * 0.6)
  })
}

// ---------- fire
const lit = (t, at, out) => sm(at, at + 0.25, t) * (1 - sm(out, out + 0.12, t))
export const torchLight = {
  id: 'fire/torch-light', name: 'Torch lighting', ...STAGE, duration: 4.8, scene: 'void',
  desc: 'Walks into a pitch-dark dungeon with a torch and lights the wall sconces one by one; the stone warms up. A draught snuffs them as they leave.',
  tags: ['torch', 'fire', 'dungeon', 'light', 'explore'],
  cast: { default: 'fox-courier', rigs: HUMANOID },
  draw(p, t, x) {
    const D = this.duration, k = x.k, TX = [-66, -6, 54], AT = [1.05, 2.0, 2.95], OUT = [4.45, 4.35, 4.25]
    const L = TX.map((_, i) => lit(t, AT[i], OUT[i]) * (0.92 + 0.08 * Math.sin(t * 17 + i * 2)))
    // where the walker is: walk in, stop under each sconce, walk out
    const stops = [[0, -150], [0.75, -84], [1.35, -84], [1.75, -24], [2.3, -24], [2.7, 36], [3.25, 36], [4.0, 150], [D, 150]]
    let ax = 150, walking = false
    for (let i = 0; i < stops.length - 1; i++) { const [t0, x0] = stops[i], [t1, x1] = stops[i + 1]; if (t >= t0 && t < t1) { ax = lerp(x0, x1, x0 === x1 ? 0 : seg(t, t0, t1)); walking = x0 !== x1 } }
    const reach = Math.max(...AT.map(a => sm(a - 0.3, a - 0.08, t) * (1 - sm(a + 0.12, a + 0.32, t))))
    const ps = walking ? { ...stride((t * 1.7) % 1, false) } : { ...REST, crouch: Math.sin(t * 4) * 0.6 }
    Object.assign(ps, { x: ax, face: 1, mouth: 'smile', look: [0.5, -reach * 0.6], nh: [lerp(ps.nh[0] + 6, 12, reach), lerp(-40, -58, reach)], lean: walking ? 4 : -reach * 4 })
    const [hx, hy] = handAt(x, ps), held = ax > -140 && ax < 140 ? 1 : 0
    // the room: each brick takes the warmth of the light that reaches it
    const lights = TX.map((tx, i) => [tx, -66, L[i] * 1.0]).concat([[hx + 2, hy - 14, 0.75 * held]])
    const warm = (px, py) => { let s = 0.04; for (const [lx, ly, l] of lights) if (l > 0) s += l * Math.max(0, 1 - Math.hypot(px - lx, (py - ly) * 1.25) / 92); return clamp(s) }
    const WALL = [C('#07070c'), C('#3a2a26'), C('#8a5a3a')], tone = (w, lift = 0) => (w + lift < 0.5 ? mix(WALL[0], WALL[1], (w + lift) * 2) : mix(WALL[1], WALL[2], (w + lift) * 2 - 1))
    for (let y = -144; y < 0; y += 10) for (let bx = -136 + ((y / 10) & 1 ? 0 : 10); bx < 136; bx += 20) { const w = warm(bx + 9, y + 4); p.rect(bx, y, 19, 9, tone(w * 0.9)); p.rect(bx, y, 19, 1, tone(w * 0.9, 0.12)); p.rect(bx, y + 8, 19, 1, tone(w * 0.9, -0.1)) }
    for (let y = 0; y < 24; y += 6) for (let bx = -136 + ((y / 6) & 1 ? 0 : 12); bx < 136; bx += 24) { const w = warm(bx + 12, -4); p.rect(bx, y, 23, 5, tone(w * 0.7, 0.05)); p.rect(bx, y, 23, 1, tone(w * 0.7, 0.16)) }
    // sconces: iron arm and bowl, then the flame
    TX.forEach((tx, i) => {
      prop(p, tx - 10, -82, 20, 32, g => { slab(g, tx, -58, 3, 7, IRON, 4); limb(g, [tx, -56], [tx + 2, -62], 1.5, 1.5, IRON); limb(g, [tx + 2, -62], [tx, -66], 1.5, 1.5, IRON); block(g, tx, -68, 7, 3, 2, (u, v) => s3(IRON, 4.4 - u - v * 1.6)); for (let i = -5; i <= 5; i += 2) g.set(tx + i, -71, s3(WOOD, 2 + (i & 2 ? 1 : 0))) })
      if (L[i] > 0.02) { const h = 17 * L[i] + Math.sin(t * 11 + i) * 2; tongue(p, tx, -71, h, 5.5, Math.sin(t * 3 + i) * 2, t, D, i + 2, FIRE_RAMP); p.glow(tx, -78, 60, C('#ff8a2a'), 0.45 * L[i]); p.glow(tx, -76, 16, C('#ffe066'), 0.5 * L[i]) }
      const sa = t - AT[i]; impact(p, x.sw, tx, -74, sa, { size: 0.45, n: 10, seed: i + 3 })
      if (t > OUT[i] && t < OUT[i] + 0.8) { const u = seg(t, OUT[i], OUT[i] + 0.8); for (let j = 0; j < 3; j++) puff(p, tx + j * 2 - 2 + u * 10, -70 - u * 24 - j * 4, 2.5 * (1 - u) + 0.8) }
    })
    if (t > 4.15 && t < 4.75) for (let j = 0; j < 5; j++) { const u = seg(t, 4.15 + j * 0.05, 4.6 + j * 0.05); if (u > 0 && u < 1) p.line(120 - u * 260, -96 + j * 9, 132 - u * 260, -96 + j * 9, C('#6a6070')) }
    // the walker and the torch in hand
    x.shadow(ax, 0, 13 * k)
    x.cast(ps)
    if (held) {
      const tx = TX.find((q, i) => Math.abs(q - ax - 14) < 30 && reach > 0.2), dx = tx !== undefined ? tx - hx : 3, dy = tx !== undefined ? -70 - hy : -14, dl = Math.hypot(dx, dy) || 1, tip = [hx + dx / dl * 14, hy + dy / dl * 14]
      prop(p, hx - 18, hy - 22, 36, 30, g => { limb(g, [hx - dx / dl * 3, hy - dy / dl * 3], tip, 1.3, 1.7, WOOD); g.ellipse(tip[0], tip[1], 2.6, 1.8, (nx, ny) => s3(WOOD, 1.2 - nx - ny)) })
      tongue(p, tip[0], tip[1] - 1, 12 + Math.sin(t * 13) * 2, 4, -2, t, D, 9, FIRE_RAMP); p.glow(tip[0], tip[1] - 6, 44, C('#ff9a3a'), 0.45); p.glow(tip[0], tip[1] - 4, 10, C('#ffe066'), 0.5)
    }
  },
}

// ---------- explosions
export const chainReaction = {
  id: 'explosions/chain-reaction', name: 'Chain reaction', ...STAGE, duration: 4, scene: 'wall',
  desc: 'A kick sends a keg rolling into a row of powder barrels, which go up one after another; new barrels drop in.',
  tags: ['barrel', 'explosion', 'chain', 'kick', 'fire'],
  cast: { default: 'goblin-gunner', rigs: HUMANOID },
  shake: t => (t > 1.05 && t < 2.0 ? 2 : 0),
  draw(p, time, x) {
    const KICK = 0.6, t = hitstop(time, KICK, 0.06), k = x.k, ax = -104, ROW = [-30, 4, 38, 72], HIT = 1.05, BOOMS = ROW.map((_, i) => HIT + i * 0.24)
    const cover = sm(HIT - 0.1, HIT + 0.05, t) * (1 - sm(2.0, 2.4, t)), cheer = sm(2.5, 2.7, t) * (1 - sm(3.3, 3.5, t))
    const ps = track(t, [[0, { ...REST }], [0.35, { ...REST, nf: [-6, -4], lean: -6, crouch: 2, nh: [0, -40], fh: [-12, -42] }], [KICK, { ...REST, nf: [22, -12], lean: -10, nh: [-4, -44], fh: [-14, -46], mouth: 'grit' }], [0.85, { ...REST }], [3.9, { ...REST }]])
    Object.assign(ps, { x: ax, face: 1 })
    if (cover > 0) Object.assign(ps, { nh: [lerp(ps.nh[0], 10, cover), lerp(ps.nh[1], -52, cover)], fh: [lerp(ps.fh[0], 6, cover), lerp(ps.fh[1], -50, cover)], lean: -8 * cover, crouch: 5 * cover, eyes: 'closed', mouth: 'open' })
    if (cheer > 0) Object.assign(ps, { nh: [12, -40 - 26 * cheer], lift: Math.max(0, Math.sin(seg(t, 2.55, 2.95) * Math.PI)) * 6, eyes: 'happy', mouth: 'open' })
    const back = (bt, bx) => (bt > 3.3 ? ease.outBack(seg(bt, 3.3 + (bx + 80) * 0.0015, 3.55 + (bx + 80) * 0.0015)) : 0)
    // the little keg: kicked, rolls (turning staves), bumps the row and goes up with the first
    const roll = seg(t, KICK, HIT), kx = t < KICK ? -78 : lerp(-78, ROW[0] - 13, ease.outQuad(roll))
    ROW.forEach((bx, i) => { const s = time < BOOMS[i] ? 1 : back(time, bx); if (s > 0.05) { x.shadow(bx, 0, 9); prop(p, bx - 12, -34, 24, 36, g => { barrel(g, bx, 0, 8 * s, 22 * s, KEG); if (s > 0.8) g.shade(bx - 3, -14, bx + 3, -8, (qx, qy) => (Math.abs(qx - bx) + Math.abs(qy + 11) < 3 ? C('#1a1012') : 0)) }) } })
    const ks = time < HIT ? 1 : back(time, -78)
    if (ks > 0.05) { const bx = time < HIT ? kx : -78, wob = time < HIT && roll > 0 ? Math.sin(roll * 30) : 0; x.shadow(bx, 0, 7); prop(p, bx - 10, -26, 20, 28, g => barrel(g, bx + wob * 0.6, 0, 6 * ks, 15 * ks, WOOD)) }
    if (roll > 0 && roll < 1) dust(p, kx - 6, 0, (t - KICK) % 0.25, { n: 3, size: 0.5, dir: -1, seed: Math.floor((t - KICK) / 0.25) })
    x.shadow(ax, 0, 13 * k, ps.lift ?? 0)
    x.cast(ps)
    impact(p, x.sw, -82, -8, time - KICK, { size: 0.5, n: 6 })
    BOOMS.forEach((b, i) => { boom(p, x.sw, ROW[i], 0, time - b, 1.05, i + 2); for (let j = 0; j < 7; j++) chunk(p, ROW[i], -12, time - b, rng(90 + i * 10 + j), [WOOD[3], WOOD[1]], 2.1) })
    pop(p, 'CHAIN x4', 30, -92, time - BOOMS[3] - 0.1, C('#ffb02c'))
  },
}

export const dynamite = {
  id: 'explosions/dynamite', name: 'Dynamite', ...STAGE, duration: 4.6, scene: 'meadow',
  desc: 'Strikes a match, lights the fuse, sprints away and covers both ears: a huge blast throws dirt and smoke. Then a fresh bundle goes down.',
  tags: ['dynamite', 'tnt', 'explosion', 'fuse', 'blast'],
  cast: { default: 'dwarf-smith', rigs: HUMANOID },
  shake: t => (t > 1.95 && t < 2.35 ? 3 : t > 2.35 && t < 2.6 ? 1 : 0),
  draw(p, t, x) {
    const k = x.k, BX = 40, LIGHT = 0.45, BLAST = 1.95, NEW = 4.15
    const run = seg(t, 0.62, 1.15), back = seg(t, 3.1, 3.85)
    const ax = t < 0.62 ? 14 : t < 1.15 ? lerp(14, -96, ease.inOutQuad(run)) : t < 3.1 ? -96 : t < 3.85 ? lerp(-96, 14, back) : 14
    let ps
    if (t < 0.62 || t > 3.85) { const kneel = t < 0.62 ? 1 - sm(0.5, 0.62, t) : sm(3.85, 4.0, t) * (1 - sm(4.35, 4.55, t)); ps = { ...REST, crouch: 9 * kneel, lean: 12 * kneel, nh: [lerp(8, 22, kneel), lerp(-38, -14, kneel)], mouth: 'flat', look: [0.6, 0.5 * kneel] } }
    else if (t < 1.15) ps = { ...stride(run * 3 % 1), face: 1, mouth: 'open', eyes: 'open' }
    else if (t < 3.1) { const cov = sm(1.15, 1.35, t) * (1 - sm(2.75, 3.0, t)), sh = t > BLAST && t < 2.6 ? Math.sin(t * 70) : 0; ps = { ...REST, crouch: 11 * cov, lean: -8 * cov + sh * 2, nh: [lerp(8, 4, cov), lerp(-38, -52, cov)], fh: [lerp(-6, -1, cov), lerp(-40, -54, cov)], eyes: cov > 0.5 ? 'closed' : 'open', mouth: cov > 0.5 ? 'grit' : 'smile', tilt: sh * 3 } }
    else ps = { ...stride(back * 4 % 1, false), mouth: 'smile' }
    if (t >= 3.1 && t < 3.85 && back > 0.95) ps = { ...REST }
    Object.assign(ps, { x: ax, face: 1 })
    const a = t - BLAST, fuse = clamp((t - LIGHT) / (BLAST - LIGHT))
    // crater then the bundle
    if (a > 0) { const u = 1 - sm(1.5, 2.15, a); if (u > 0.05) { p.ellipse(BX, 1, 22 * u, 3 * u + 0.5, C('#2a1a10')); p.ellipse(BX, 0, 16 * u, 1.5 * u + 0.3, C('#1a100a')) } }
    const placed = t < BLAST || t > NEW, bundleIn = t > NEW && t < NEW + 0.1
    if (placed) {
      const by = bundleIn ? -6 : 0
      x.shadow(BX, 0, 9)
      prop(p, BX - 10, by - 30, 22, 32, g => { for (const [dx, h] of [[-5, 16], [5, 16], [0, 17]]) g.shade(BX + dx - 3, by - h, BX + dx + 2, by - 1, (qx, qy) => { const u = (qx - BX - dx + 0.5) / 3; return Math.abs(u) > 1 ? 0 : qy < by - h + 2 ? s3(KEG, 4.2 - u * 1.2) : s3(KEG, 3.6 - u * 1.8 - (qy > by - 7 && qy < by - 5 ? 2 : 0)) }); slab(g, BX, by - 6, 8, 1, ramp(['#3a2a18', '#6a5030', '#9a7a48', '#c0a060']), 4) })
      // fuse: a curl of cord that burns down from its tip with a fizzing spark
      const fpts = []; for (let i = 0; i <= 20; i++) { const u = i / 20; fpts.push([BX + Math.sin(u * 5) * 4 - u * 10, -17 - u * 12 + Math.sin(u * 7) * 2]) }
      const left = t < LIGHT || t > NEW ? 20 : Math.round(20 * (1 - fuse))
      for (let i = 1; i <= left; i++) p.line(fpts[i - 1][0], fpts[i - 1][1], fpts[i][0], fpts[i][1], C(i % 3 ? '#c8b088' : '#8a7458'))
      if (t > LIGHT && t < BLAST) { const [sx, sy] = fpts[left]; sparkle(p, sx, sy, 2 + (Math.floor(t * 30) % 2), W, C('#ffb02c'), 0.8); p.glow(sx, sy, 12, C('#ffb02c'), 0.6); for (let j = 0; j < 3; j++) { const R = rng(Math.floor(t * 30) * 3 + j); x.sw.add(P.SPARK, sx, sy, R.range(-50, 50), R.range(-80, -20), 0.02, 0.2, 0, 1) } }
    }
    // the match
    if (t > 0.22 && t < 0.62) { const [hx, hy] = handAt(x, ps), u = seg(t, 0.22, 0.32); p.line(hx, hy, hx + 5, hy - 3, C('#e8d8b0')); tongue(p, hx + 5, hy - 3, 3 + 3 * u, 2, 0, t, 4.6, 5, FIRE_RAMP); p.glow(hx + 5, hy - 6, 18, C('#ffb02c'), 0.5) }
    x.shadow(ax, 0, 13 * k)
    x.cast(ps)
    if (t > BLAST - 0.25 && t < BLAST) for (let i = 0; i < 2; i++) p.text('!', ax + 6 + i * 4, -84 * k - 6, C('#ffe066'), { outline: INK })
    // mushroom: a stem of smoke climbing into a rolling cap, fire inside it early on, all shrinking away at the end
    if (a > 0.05 && a < 1.95) {
      const up = ease.outCubic(clamp(a / 1.1)), end = 1 - sm(1.25, 1.95, a), capY = -24 - 62 * up, heat = 1 - clamp(a / 0.7)
      for (let i = 0; i < 7; i++) { const v = i / 7, wob = Math.sin(a * 3 + i) * 2; puff(p, BX + wob, lerp(-6, capY + 8, v), (6 + 3 * (1 - v)) * end * Math.min(1, a * 6), heat) }
      for (let i = 0; i < 9; i++) { const an = (i / 9) * TAU + a * 0.8, rr = 10 + 12 * up; puff(p, BX + Math.cos(an) * rr, capY + Math.sin(an) * rr * 0.4 - 2, (8 + 2 * Math.sin(i * 2.3)) * end * Math.min(1, a * 5), heat) }
      puff(p, BX - 3, capY - 6, 11 * end * Math.min(1, a * 5), heat)
      if (heat > 0) for (let i = 0; i < 6; i++) firePuff(p, BX + Math.sin(i * 2.1 + a * 9) * 7, lerp(-8, capY, i / 6), heat, 9, i * 0.3, FIRE_RAMP)
    }
    boom(p, x.sw, BX, 0, a, 2.2, 7)
    for (let j = 0; j < 22; j++) { const R = rng(300 + j), big = j % 4 === 0; chunk(p, BX + R.range(-8, 8), -6, a, R, j % 3 ? [C('#7e5a32'), C('#46301a')] : [C('#a8a8b6'), C('#5a5a6a')], 2.4); if (big) chunk(p, BX, -8, a - 0.01, rng(400 + j), [C('#6e4a2a'), C('#2e1e10')], 2.4) }
    if (a > 0 && a < 0.6) dust(p, BX, 0, a, { n: 14, size: 2.2, seed: 4 })
    if (a > 0.05 && a < 1.0) { const u = seg(a, 0.05, 0.25), s2 = Math.max(1, Math.round(3 * ease.outBack(u))); p.text('BOOM!', BX, -128 + 4 * (1 - u), C('#ffd23a'), { align: 'center', scale: s2, outline: C('#5a1a08') }) }
  },
}

// ---------- electric
const kOf = id => character(id).k
export const chainLightning = {
  id: 'electric/chain-lightning', name: 'Chain lightning', ...STAGE, duration: 3, scene: 'tower',
  desc: 'Charges a crackling fist, thrusts it out, and lightning leaps from the hand through three rivals one after another.',
  tags: ['lightning', 'chain', 'spell', 'electric', 'multi-hit'],
  cast: { default: 'witch', rigs: HUMANOID }, foe: { default: 'goblin-gunner' },
  shake: t => (t > 0.85 && t < 1.25 ? 1.5 : 0),
  draw(p, t, x) {
    const ax = -96, k = x.k, CAST = 0.8, HITS = [0.86, 1.0, 1.14]
    const pool = [x.foeId, 'skeleton-mage', 'orc', 'goblin-gunner', 'cat'].filter((v, i, a) => v !== x.castId && a.indexOf(v) === i).slice(0, 3)
    const FX = [-36, 18, 76]
    const ps = track(t, [[0, { ...REST, lean: 2 }], [0.55, { ...REST, crouch: 5, lean: -8, nh: [-6, -44], fh: [-12, -40], mouth: 'grit', eyes: 'angry' }],
      [CAST, { ...REST, nf: [14, 0], ff: [-10, 0], lean: 12, nh: [28, -44], fh: [-14, -42], mouth: 'open', eyes: 'angry' }], [1.6, { ...REST, nf: [14, 0], ff: [-10, 0], lean: 10, nh: [26, -44], fh: [-12, -42], mouth: 'open' }], [2.2, { ...REST }], [3, { ...REST }]])
    Object.assign(ps, { x: ax, face: 1 })
    const [hx, hy] = handAt(x, ps), chest = i => [FX[i] - 2, -30 * kOf(pool[i])]
    FX.forEach((fx, i) => {
      const a = t - HITS[i], fk = kOf(pool[i]), zz = a > 0 && a < 0.45
      const pose = a < 0 ? { ...REST, lean: Math.sin(t * 6 + i) * 2, crouch: Math.sin(t * 6 + i) * 0.8 } : { ...REST, x: fx, flash: zz ? (Math.floor(a * 20) % 2 ? 0 : 1) : 0, eyes: a < 1.1 ? 'hurt' : 'open', mouth: a < 1.1 ? 'open' : 'flat', lean: -10 * (1 - sm(0.5, 1.3, a)) + (zz ? Math.sin(a * 90) * 4 : 0), crouch: 4 * (1 - sm(0.5, 1.3, a)), nh: [12, -30 + (zz ? Math.sin(a * 80) * 8 : 0)], fh: [-14, -34], nf: [8 + (zz ? Math.sin(a * 70) * 2 : 0), 0] }
      x.shadow(fx, 0, 13 * fk)
      x.foe({ ...pose, x: fx }, pool[i])
      if (a > 0.3 && a < 1.6) for (let j = 0; j < 2; j++) { const u = ((a - 0.3) * 0.8 + j * 0.5) % 1; puff(p, fx + Math.sin(u * 6 + j) * 3, -60 * fk - u * 20, 2.2 * (1 - u) + 0.6) }
      if (zz) for (let j = 0; j < 3; j++) { const R = rng(Math.floor(a * 15) * 7 + j + i * 40), [cx, cy] = chest(i); p.line(cx + R.range(-9, 9), cy + R.range(-14, 14), cx + R.range(-9, 9), cy + R.range(-14, 14), ZAP[1]) }
      pop(p, String(36 - i * 8), fx - 4, -80 * fk, a - 0.05, C('#9ad8ff'))
    })
    x.shadow(ax, 0, 13 * k)
    x.cast(ps)
    // charge: little arcs crawl around the fist
    const charge = sm(0.15, 0.6, t) * (1 - sm(CAST, CAST + 0.05, t))
    if (charge > 0) { for (let j = 0; j < 3; j++) { const a0 = t * 20 + j * 2.1, r = 7 * charge; zap(p, hx + Math.cos(a0) * r, hy + Math.sin(a0) * r, hx + Math.cos(a0 + 1.6) * r, hy + Math.sin(a0 + 1.6) * r, Math.floor(t * 15) * 3 + j, 0.4, 1) } p.glow(hx, hy, 22 * charge, ZAP[2], 0.6 * charge) }
    // the chain: hand → 1 → 2 → 3, each link appears on its hit and crackles for a while
    const from = [[hx + 3, hy], chest(0), chest(1)]
    HITS.forEach((h, i) => { const a = t - h; if (a > -0.06 && a < 0.6 - i * 0.06) { const u = clamp((a + 0.06) / 0.06), [x0, y0] = from[i], [x1, y1] = chest(i); zap(p, x0, y0, lerp(x0, x1, u), lerp(y0, y1, u), Math.floor(t * 15) * 5 + i, a < 0.1 ? 1 : 0.6) } })
    HITS.forEach((h, i) => impact(p, x.sw, chest(i)[0], chest(i)[1], t - h, { size: 0.7, n: 10, seed: i + 5, ramp: ['#ffffff', '#e0f6ff', '#9ad8ff', '#4a9aff', '#2a4ab8'].map(C) }))
    if (t > CAST && t < 1.6) p.glow(hx, hy, 18, ZAP[2], 0.6)
  },
}

const COPPER = ramp(['#2a120c', '#5a2814', '#8e4a1e', '#c4772f', '#eaa65a', '#ffd9a0'])
const STEEL = ramp(['#0f121c', '#1f2433', '#353d52', '#556078', '#7f8ba3', '#b8c3d6', '#f2f6ff'])
export const teslaCoil = {
  id: 'electric/tesla-coil', name: 'Tesla coil', ...STAGE, duration: 3.6, scene: 'tower',
  desc: 'Pulls a big lever: the tesla coil hums, crackles around its torus, then hurls arcs into a lightning rod until the lever goes back up.',
  tags: ['tesla', 'coil', 'lever', 'machine', 'electric', 'arc'],
  cast: { default: 'robot', rigs: HUMANOID },
  shake: t => (t > 1.25 && t < 2.6 && Math.floor(t * 12) % 3 === 0 ? 1 : 0),
  draw(p, t, x) {
    const k = x.k, ax = -100, LX = -76, CX = 6, TY = -74, RX = 92, RTOP = -66
    const pull = ease.outBack(seg(t, 0.45, 0.7)) * (1 - ease.inOutQuad(seg(t, 2.7, 2.95)))
    const power = sm(0.7, 1.2, t) * (1 - sm(2.75, 3.0, t)), arcs = sm(1.2, 1.3, t) * (1 - sm(2.6, 2.75, t)), f = Math.floor(t * 15)
    // lever box on a post, handle swinging from up to down
    const ha = lerp(-1.95, 0.35, pull), hx = LX + Math.cos(ha) * 17, hy = -30 + Math.sin(ha) * 17
    prop(p, LX - 22, -52, 44, 54, g => { slab(g, LX, -15, 2, 15, IRON, 4); slab(g, LX, -30, 9, 7, ramp(['#2a2a1a', '#4a4a28', '#6a6a34', '#8a8a44', '#aaaa5a']), 4); limb(g, [LX, -30], [hx, hy], 1.4, 1.4, IRON); g.ellipse(hx, hy, 3, 3, (nx, ny) => s3(KEG, 4.5 - nx - ny)) })
    p.px(LX - 3, -32, C(power > 0.5 ? '#7aff6a' : '#3a5a3a')); if (power > 0.5) p.glow(LX - 3, -32, 5, C('#7aff6a'), 0.6)
    // cable from the box to the coil
    for (let i = 0; i < 20; i++) { const u = i / 20, cx = lerp(LX + 6, CX - 12, u), cy = -3 + Math.sin(u * Math.PI) * 1.5; p.px(cx, cy, IRON[2 + (i % 2)]) }
    // the coil: iron plinth, wound copper secondary, steel torus
    const glowSide = power * (0.4 + 0.6 * arcs)
    prop(p, CX - 22, -92, 44, 94, g => {
      slab(g, CX, -5, 14, 5, IRON, 5)
      g.shade(CX - 6, -60, CX + 6, -10, (qx, qy) => { const u = (qx - CX) / 5.5; if (Math.abs(u) > 1) return 0; let l = 3.4 - u * 1.8 - u * u; if ((Math.floor(qy) & 1)) l -= 1.1; if (u > 0.7 && glowSide > 0.5 && !(Math.floor(qy) & 1)) return ZAP[2]; return s3(COPPER, l) })
      for (const yy of [-12, -10]) block(g, CX, yy, 11, 2, 2, (u, v) => s3(COPPER, 3.5 - u - v))
      slab(g, CX, -62, 3, 3, IRON, 3)
      block(g, CX, TY, 17, 6.5, 2, (u, v, d) => s3(STEEL, 5.6 - u * 1.6 - v * 2.2 - Math.abs(d - 0.55) * 2.5))
      g.ellipse(CX + 1, TY + 0.5, 7, 2, STEEL[1])
    })
    p.px(CX - 9, TY - 4, W); p.px(CX - 8, TY - 4, STEEL[5])
    // lightning rod on its base
    prop(p, RX - 8, RTOP - 6, 16, 72, g => { slab(g, RX, -3, 7, 3, IRON, 4); limb(g, [RX, -4], [RX, RTOP + 3], 1.3, 1, COPPER); g.ellipse(RX, RTOP, 2.6, 2.6, (nx, ny) => s3(COPPER, 5 - nx * 1.2 - ny * 1.2)) })
    // corona: little arcs crawling on the torus, then big arcs to the rod
    if (power > 0.1) for (let j = 0; j < 4; j++) { const R = rng(f * 4 + j), a0 = R.next() * TAU, r1 = R.range(4, 10) * power; const sx = CX + Math.cos(a0) * 17, sy = TY + Math.sin(a0) * 6; if (R.next() < power) zap(p, sx, sy, sx + Math.cos(a0) * r1, sy + Math.sin(a0) * r1 - 3, f * 9 + j, 0.4, 1) }
    if (arcs > 0) {
      const n = 1 + (f % 3 === 0 ? 1 : 0)
      for (let j = 0; j < n; j++) zap(p, CX + 15, TY - 1 + j * 3, RX - 2, RTOP + j * 2, f * 13 + j, 1, 2)
      const R = rng(f + 77); if (R.next() < 0.4) zap(p, CX - 16, TY + 2, CX - 30 - R.range(0, 20), 0, f * 3 + 1, 0.6, 1)
      p.glow(RX, RTOP, 26, ZAP[1], 0.7 * arcs); p.glow(CX, TY, 60, ZAP[2], 0.5 * arcs); p.glow((CX + RX) / 2, -60, 90, ZAP[3], 0.25 * arcs)
      for (let j = 0; j < 4; j++) { const R2 = rng(f * 5 + j), age = R2.range(0, 0.3); x.sw.add(P.SPARK, RX, RTOP, R2.range(-80, 80), R2.range(-120, 0), age, 0.4, 0, 1) }
    }
    if (power > 0) p.glow(CX, -36, 30, ZAP[3], 0.25 * power)
    // operator: reaches up, grabs, hauls the handle down, steps back to watch, pushes it back up
    const grab = sm(0.2, 0.42, t) * (1 - sm(0.85, 1.05, t)) + sm(2.45, 2.65, t) * (1 - sm(3.0, 3.2, t))
    const ps = { ...REST, x: ax, face: 1, lean: grab * 6 - (arcs * 4), crouch: grab * pull * 3, look: [0.7, -0.2], mouth: arcs > 0.5 ? 'open' : 'smile', eyes: arcs > 0.5 ? 'happy' : 'open' }
    ps.nh = [lerp(8, (hx - ax) / k, grab), lerp(-38, hy / k + 2, grab)]
    x.shadow(ax, 0, 13 * k)
    x.cast(ps)
  },
}

// ---------- light
const HOLY = ['#ffffff', '#fffbe0', '#fff0a0', '#ffd23a', '#e8a01a', '#a8601a'].map(C)
export const holyBeam = {
  id: 'light/holy-beam', name: 'Holy beam', ...STAGE, duration: 4, scene: 'tower',
  desc: 'Kneels in prayer; a shaft of light falls from above onto them, and they rise wrapped in a glowing aura.',
  tags: ['holy', 'beam', 'pray', 'blessing', 'aura', 'light'],
  cast: { default: 'frog-knight', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, kneel = sm(0.25, 0.7, t) * (1 - sm(1.9, 2.4, t)), beam = sm(0.95, 1.2, t) * (1 - sm(2.6, 3.0, t)), aura = sm(1.9, 2.3, t) * (1 - sm(3.3, 3.85, t))
    const rise = sm(1.9, 2.4, t) * (1 - sm(3.1, 3.6, t)), lift = rise * 5 + Math.sin(t * 4) * rise * 1.2
    const ps = { ...REST, face: 1, x: 0, crouch: 15 * kneel, lean: 10 * kneel - 4 * rise, nf: [lerp(7, 9, kneel), 0], ff: [lerp(-7, -14, kneel), lerp(0, -1, kneel)], tilt: 10 * kneel - 6 * rise, lift,
      nh: [lerp(lerp(8, 8, kneel), 22, rise), lerp(lerp(-38, -42, kneel), -68, rise)], fh: [lerp(lerp(-6, 4, kneel), -18, rise), lerp(lerp(-40, -42, kneel), -66, rise)],
      eyes: kneel > 0.5 && rise < 0.3 ? 'closed' : rise > 0.4 ? 'happy' : 'open', mouth: rise > 0.4 ? 'open' : 'smile', flash: t > 1.15 && t < 1.4 ? 0.5 * (1 - seg(t, 1.15, 1.4)) : 0 }
    const top = -150, w = beam * 10, cy = -32 * k
    // aura and beam behind the body
    if (aura > 0) { p.glow(0, cy - lift, 50 * aura, HOLY[3], 0.22 * aura); for (let i = 0; i < 3; i++) { const u = ((t * 0.9 + i / 3) % 1); p.ellipse(0, -u * 70 * k - lift, 15 * (1 - u * 0.4), 3 * (1 - u * 0.4), u < 0.5 ? HOLY[2] : HOLY[3]); p.ellipse(0, -u * 70 * k - lift, 13 * (1 - u * 0.4), 2 * (1 - u * 0.4), mix(C('#2e2252'), HOLY[4], 0.3)) } }
    if (beam > 0) {
      p.glowLine(0, top, 0, -50, 22 * beam, HOLY[2], 0.25 * beam); p.glowLine(-30, 0, 30, 0, 14 * beam, HOLY[2], 0.3 * beam)
      for (let y = top; y < 0; y++) { const ww = Math.round(w * (0.92 + 0.08 * Math.sin(y * 0.15 - t * 14))); if (ww < 1) continue; p.rect(-ww, y, ww * 2, 1, HOLY[2]); p.rect(-Math.ceil(ww * 0.65), y, Math.ceil(ww * 0.65) * 2, 1, HOLY[1]); p.rect(-Math.ceil(ww * 0.25), y, Math.ceil(ww * 0.25) * 2, 1, HOLY[0]); if ((y + Math.floor(t * 40)) % 23 === 0) p.rect(-ww, y, ww * 2, 1, HOLY[1]) }
      p.ellipse(0, 1, 26 * beam, 4 * beam, HOLY[3]); p.ellipse(0, 1, 18 * beam, 2.5 * beam, HOLY[1])
    }
    x.shadow(0, 0, 13 * k, lift)
    x.cast(ps)
    // in front: motes falling down the shaft, the aura's edge shimmer and sparkles rising off the body
    if (beam > 0) for (let i = 0; i < 12; i++) { const R = rng(i), u = ((t * 0.8 + R.next()) % 1); x.sw.add(P.MOTE, R.range(-w, w), top + u * 150, 0, 60, 0.2, 1, HOLY[1], 1) }
    if (aura > 0) {
      for (let i = 0; i < 10; i++) { const R = rng(20 + i), u = ((t * 0.7 + R.next()) % 1), a0 = R.next() * TAU; const px = Math.cos(a0) * 14 * k * (1 - u * 0.3), py = cy - lift + Math.sin(a0) * 22 * k - u * 30; if (u < 0.85) sparkle(p, px, py, u < 0.3 ? 2 : 1, W, HOLY[2], 0.5) }
      p.glow(0, -6, 30, HOLY[1], 0.3 * aura)
    }
    const hit = t - 1.15; if (hit > 0 && hit < 0.4) { p.ring(0, -2, 6 + hit * 110, 2, HOLY[hit < 0.15 ? 1 : 3]); p.glow(0, -20, 70, HOLY[1], 0.7 * (1 - hit / 0.4)) }
  },
}

// ---------- rewards
export const chestOpen = {
  id: 'rewards/chest-open', name: 'Treasure chest', ...STAGE, duration: 4.2, scene: 'dungeon',
  desc: 'Kneels at a chest; it rattles, the lid bursts up in a fan of light, coins and a gem pop out and fly to the finder, and the lid drops shut.',
  tags: ['chest', 'treasure', 'loot', 'coins', 'gem', 'reward'],
  cast: { default: 'pirate', rigs: HUMANOID },
  shake: t => (t > 0.9 && t < 1.0 ? 1 : 0),
  draw(p, t, x) {
    const k = x.k, ax = -30, CX = 16, OPEN = 0.9, SHUT = 3.75
    const rattle = t > 0.45 && t < OPEN ? Math.sin(t * 70) * 1.2 : 0
    const lidA = t < OPEN ? 0 : t < SHUT ? lerp(0, 1.75, ease.outBack(seg(t, OPEN, OPEN + 0.25))) - 0.12 * Math.sin(seg(t, OPEN + 0.25, OPEN + 0.9) * Math.PI) * (1 - seg(t, OPEN + 0.25, OPEN + 0.9)) : 0
    const lid = t < SHUT - 0.25 ? lidA : lerp(1.75, 0, ease.inQuad(seg(t, SHUT - 0.25, SHUT)))
    const glowK = sm(OPEN, OPEN + 0.1, t) * (1 - sm(2.6, 3.3, t))
    const ps = { ...REST, x: ax, face: 1, crouch: 12, lean: 18, nh: [26, -22], fh: [20, -20], mouth: 'flat', look: [0.6, 0.3] }
    if (t > OPEN) Object.assign(ps, { crouch: lerp(12, 0, sm(OPEN, OPEN + 0.2, t)), lean: lerp(18, -6, sm(OPEN, OPEN + 0.2, t)), nh: [14, -48], fh: [-10, -50], eyes: 'happy', mouth: 'open' })
    const hop = Math.max(0, Math.sin(seg(t, 1.9, 2.3) * Math.PI)) * 8 + Math.max(0, Math.sin(seg(t, 2.4, 2.75) * Math.PI)) * 5
    if (t > 2.9) Object.assign(ps, { crouch: 12 * sm(3.1, 3.4, t), lean: 18 * sm(3.1, 3.4, t), nh: [lerp(10, 26, sm(3.1, 3.4, t)), lerp(-40, -22, sm(3.1, 3.4, t))], eyes: 'happy', mouth: 'smile' })
    ps.lift = hop
    const catchAt = [ax + 6, -40 * k - hop]
    // light fanning out of the open chest (behind the chest)
    if (glowK > 0) { for (let i = 0; i < 5; i++) { const an = -Math.PI / 2 + (i - 2) * 0.32 + Math.sin(t * 2 + i) * 0.05, L = 60 + (i % 2) * 18; p.glowLine(CX, -18, CX + Math.cos(an) * L, -18 + Math.sin(an) * L, 7, GOLD[3], 0.35 * glowK); if (glowK > 0.6) p.line(CX, -20, CX + Math.cos(an) * L * 0.7 * glowK, -20 + Math.sin(an) * L * 0.7 * glowK, GOLD[4]) } p.glow(CX, -22, 46, GOLD[3], 0.55 * glowK) }
    x.shadow(CX, 0, 18)
    // chest body: banded planks, iron corners, gold lock; lid: curved, hinged at the back
    const hxp = CX + 15, hyp = -18, cs = Math.cos(lid), sn = Math.sin(lid), rot = (dx, dy) => [hxp + dx * cs - dy * sn, hyp + dx * sn + dy * cs]
    prop(p, CX - 34, -60, 68, 62, g => {
      g.shade(CX - 16, -18, CX + 15, -1, (qx, qy) => { const u = (qx - CX) / 16, v = (qy + 9) / 9, band = Math.abs(qx - CX + 9) < 1.5 || Math.abs(qx - CX - 9) < 1.5; return band ? s3(IRON, 4 - u - v) : s3(WOOD, 3.6 - u * 0.8 - v * 0.9 - ((Math.floor(qy) + 18) % 6 === 0 ? 1 : 0)) })
      if (lid > 0.05) g.shade(CX - 15, -20, CX + 14, -17, () => C('#1a0e08'))
      const pts = []; for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10; pts.push(rot(-15.5 - Math.cos(a) * 15.5 + 0.5, -Math.sin(a) * 7)) } pts.push(rot(0, 0))
      g.poly(pts.map(([px2, py2]) => [px2 + rattle * 0.3, py2 - Math.abs(rattle) * 0.5]), (qx, qy) => { const [lx, ly] = [(qx - hxp) * cs + (qy - hyp) * sn, -(qx - hxp) * sn + (qy - hyp) * cs], band = Math.abs(lx + 6.5) < 1.5 || Math.abs(lx + 24.5) < 1.5; return band ? s3(IRON, 4.2 + ly * 0.2) : s3(WOOD, 4.4 + ly * 0.25 - (lid > 1 ? 1.2 : 0)) })
      const [lkx, lky] = rot(-15.5, 1); if (lid < 0.3) slab(g, lkx, lky, 2.5, 3, GOLD, 3)
    })
    // loot: coins arc out and bounce, then fly into the finder; a gem rises, hangs, then follows
    for (let i = 0; i < 12; i++) {
      const R = rng(i), b = OPEN + 0.05 + R.range(0, 0.25), a = t - b; if (a < 0) continue
      const vx = R.range(-60, 50), vy = R.range(-190, -120), g = 440, tl = (-vy + Math.sqrt(vy * vy + 2 * g * 18)) / g
      let px = CX + vx * Math.min(a, tl), py = -18 + vy * Math.min(a, tl) + 0.5 * g * Math.min(a, tl) ** 2
      if (a > tl) { const bb = a - tl; px += vx * 0.3 * bb; py = -Math.abs(Math.sin(bb * 9)) * 10 * Math.exp(-bb * 4) }
      const fly = seg(t, 2.0 + i * 0.04, 2.3 + i * 0.04); if (fly >= 1) continue
      px = lerp(px, catchAt[0], ease.inQuad(fly)); py = lerp(py, catchAt[1], ease.inQuad(fly)) - Math.sin(fly * Math.PI) * 14
      const spin = Math.abs(Math.cos(t * 12 + i)), wd = Math.max(1, 3.5 * spin)
      p.ellipse(px, py - 3, wd + 0.8, 4, GOLD[1]); p.ellipse(px - 0.3, py - 3.3, wd, 3.2, GOLD[spin > 0.5 ? 3 : 2]); if (spin > 0.6) p.px(px - 1, py - 5, W)
      if (fly > 0.9) sparkle(p, catchAt[0], catchAt[1], 2, W, GOLD[3], 0.6)
    }
    const ga = t - OPEN - 0.1, gfly = seg(t, 2.5, 2.85)
    if (ga > 0 && gfly < 1) {
      let gx = CX, gy = -18 - 50 * ease.outCubic(clamp(ga / 0.5)) + Math.sin(t * 5) * 2
      gx = lerp(gx, catchAt[0], ease.inQuad(gfly)); gy = lerp(gy, catchAt[1] - 6, ease.inQuad(gfly))
      const GEM = ramp(['#0a2a4a', '#1a5a9a', '#2a8ae0', '#6ac8ff', '#c8f0ff'])
      prop(p, gx - 10, gy - 10, 20, 20, g2 => g2.poly([[gx - 7, gy - 3], [gx - 3, gy - 7], [gx + 3, gy - 7], [gx + 7, gy - 3], [gx, gy + 7]], (qx, qy) => s3(GEM, qy < gy - 3 ? 4.4 - (qx - gx) * 0.2 : (qx < gx - 2 ? 3.4 : qx < gx + 2 ? 2.6 : 1.6) - (qy - gy) * 0.1)))
      flare(p, gx - 1, gy - 3, 6 + Math.sin(t * 9) * 2, 0.7, ['#ffffff', '#c8f0ff', '#6ac8ff']); p.glow(gx, gy, 18, C('#6ac8ff'), 0.4)
    }
    x.shadow(ax, 0, 13 * k, hop)
    x.cast(ps)
    pop(p, '+120', ax - 8, -100 * k - 4, t - 2.3, GOLD[3])
  },
}

const LOVE = ramp(['#4a0a1e', '#8a1430', '#d02a4a', '#ff5a7a', '#ffa0b4', '#ffffff'])
export const heartPickup = {
  id: 'rewards/heart-pickup', name: 'Heart pickup', ...STAGE, duration: 4, scene: 'meadow',
  desc: 'Walks into a floating heart: it bursts into sparkles and a health bar above the head refills segment by segment.',
  tags: ['heart', 'health', 'pickup', 'heal', 'ui'],
  cast: { default: 'cat', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, GET = 1.6, HX = 10, ax = t < GET ? lerp(-150, -6, t / GET) : t < 2.3 ? -6 : lerp(-6, 150, (t - 2.3) / 1.7)
    const a = t - GET, stand = a > 0 && a < 0.7, hop = a > 0 ? Math.max(0, Math.sin(clamp(a / 0.4) * Math.PI)) * 9 : 0
    const ps = stand ? { ...REST, nh: [14, -60], fh: [-10, -58], lift: hop, eyes: 'happy', mouth: 'open' } : { ...stride((t * 1.9) % 1, false), mouth: 'smile' }
    Object.assign(ps, { x: ax, face: 1 })
    // the heart: bobbing over its little shadow, respawning with a sparkle
    const spawn = sm(3.4, 3.75, t), there = a < 0 ? 1 : spawn, bob = Math.sin(t * 5) * 3, hy = -40 + bob
    if (there > 0.05) {
      p.ellipse(HX, 1, 6 * there, 1.5, C('#2a4a1a'))
      p.glow(HX, hy, 24, LOVE[3], 0.35 * there)
      prop(p, HX - 12, hy - 12, 24, 24, g => heart(g, HX, hy, 1.5 * ease.outBack(there), LOVE))
      if (Math.floor(t * 3) % 2) p.px(HX - 3, hy - 2, W)
      if (spawn > 0 && spawn < 1) sparkle(p, HX, hy, 5 * Math.sin(spawn * Math.PI), W, LOVE[4], 0.8)
    }
    if (a > 0 && a < 0.6) { p.ring(HX, hy, 4 + a * 70, 2, LOVE[a < 0.2 ? 4 : 3]); for (let i = 0; i < 8; i++) { const an = i * TAU / 8 + 0.3, d = 6 + a * 60; prop(p, HX + Math.cos(an) * d - 5, hy + Math.sin(an) * d - 5, 10, 10, g => heart(g, HX + Math.cos(an) * d, hy + Math.sin(an) * d, 0.6 * (1 - a / 0.6) + 0.15, LOVE)) } }
    x.shadow(ax, 0, 13 * k, hop)
    x.cast(ps)
    // health bar over the head: 5 cells, refilled one by one with a flash each
    const show = sm(1.3, 1.5, t) * (1 - sm(2.9, 3.1, t))
    if (show > 0) {
      const bx = ax - 20, by = -94 * k - 8 - hop - (1 - show) * 6, cells = 1 + Math.floor(clamp((a - 0.15) / 0.5) * 4.999)
      prop(p, bx - 3, by - 3, 48, 12, g => { slab(g, bx + 20, by + 2.5, 22, 4, IRON, 8); for (let i = 0; i < 5; i++) g.shade(bx + i * 8 + 1, by, bx + i * 8 + 6, by + 4, (qx, qy) => (i < cells ? s3(LOVE, qy < by + 1.5 ? 4.2 : 2.6) : IRON[1])) })
      for (let i = 1; i < 5; i++) { const fa = a - 0.15 - (i - 1) * 0.125; if (fa > 0 && fa < 0.15) { p.glow(bx + i * 8 + 4, by + 2, 10, LOVE[4], 0.8); sparkle(p, bx + i * 8 + 4, by + 2, 3, W, LOVE[4], 0.8) } }
      if (cells === 1 && Math.floor(t * 8) % 2) p.rect(bx + 1, by, 6, 5, W)
      pop(p, '+4', bx + 44, by - 2, a - 0.8, LOVE[4])
    }
  },
}

// ---------- transitions
let OFF = null
export const starWipe = {
  id: 'transitions/star-wipe', name: 'Star wipe', ...STAGE, duration: 3.4, scene: 'meadow',
  desc: 'A jump, and a spinning gold-rimmed star bursts from the hero and wipes the meadow into a tower hall; another jump wipes it back.',
  tags: ['star', 'wipe', 'transition', 'scene', 'jump'],
  cast: { default: 'sprout', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, J = [0.2, 1.9], jump = j => Math.max(0, Math.sin(seg(t, j, j + 0.6) * Math.PI)), lift = (jump(J[0]) + jump(J[1])) * 30
    const cy = -30 * k, grow = j => ease.inQuad(seg(t, j + 0.25, j + 1.15)) * 430
    const r1 = grow(J[0]), r2 = grow(J[1]), rot1 = t * 2, rot2 = -t * 2
    const sA = star(0, cy - lift, r1 * 0.45, r1, 5, rot1), sB = star(0, cy - lift, r2 * 0.45, r2, 5, rot2)
    // the hall lives inside the first star and outside the second
    if (r1 > 0.5) {
      const f = OFF ?? (OFF = createFrame(...this.size)), q = painterFor(f); f.color.fill(0); f.light.fill(0); q.place(...this.origin); SCENES.tower(q, this.size[0] + 8, 148, t)
      const fr = p.frame, [ox, oy] = this.origin, inside = (pts, px2, py2) => { let ins = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if (yi > py2 !== yj > py2 && px2 < ((xj - xi) * (py2 - yi)) / (yj - yi) + xi) ins = !ins } return ins }
      for (let yy = 0; yy < f.h; yy++) for (let xx = 0; xx < f.w; xx++) { const lx = xx - ox + 0.5, ly = yy - oy + 0.5; if ((r1 > 420 || inside(sA, lx, ly)) && !(r2 > 0.5 && (r2 > 420 || inside(sB, lx, ly)))) { const i = yy * f.w + xx; fr.color[i] = f.color[i]; fr.light[i] = f.light[i] } }
    }
    const rim = (pts, r, u) => { if (r < 1 || r > 420) return; for (let w = 0; w < 3; w++) { const pp = pts.map(([px2, py2]) => [lerp(0, px2, 1 + w / r), lerp(cy - lift, py2, 1 + w / r)]); p.polyline([...pp, pp[0]], w === 1 ? GOLD[4] : GOLD[3]) } p.glowRing?.(0, cy - lift, r * 0.7, 10, GOLD[3], 0.2); for (let i = 0; i < 10; i += 2) { const [px2, py2] = pts[i]; sparkle(p, px2, py2, 3, W, GOLD[4], 0.8); x.sw.add(P.STAR, px2, py2, 0, 0, 0.1, 1, 0, 1) } }
    rim(sA, r1); rim(sB, r2)
    const crouch = [J[0], J[1]].reduce((c, j) => c + sm(j - 0.18, j - 0.02, t) * (1 - sm(j, j + 0.08, t)) * 7 + sm(j + 0.58, j + 0.62, t) * (1 - sm(j + 0.7, j + 0.85, t)) * 5, 0)
    const air = lift > 1, ps = { ...REST, x: 0, face: 1, lift, crouch, nh: air ? [14, -64] : [8, -38], fh: air ? [-12, -62] : [-6, -40], nf: air ? [8, -8] : [7, 0], ff: air ? [-6, -4] : [-7, 0], eyes: air ? 'happy' : 'open', mouth: air ? 'open' : 'smile' }
    x.shadow(0, 0, 13 * k, lift)
    x.cast(ps)
    J.forEach(j => dust(p, 0, 0, t - j - 0.6, { n: 6, size: 0.8, seed: j * 10 }))
  },
}

// ---------- particles
const PARTY = ['#ff4d6d', '#ffd23f', '#3ec1ff', '#7ae05a', '#c77dff', '#ff9f40'].map(C)
export const confettiCannon = {
  id: 'particles/confetti-cannon', name: 'Confetti cannon', ...STAGE, duration: 4.6, scene: 'meadow',
  desc: 'Yanks the cord on a party cannon: it kicks back and blasts a cloud of paper that flips, flutters and tumbles down onto the floor.',
  tags: ['confetti', 'party', 'celebrate', 'cannon', 'paper'],
  cast: { default: 'cat', rigs: HUMANOID },
  shake: t => (t > 0.7 && t < 0.8 ? 1.5 : 0),
  draw(p, t, x) {
    const k = x.k, ax = -96, FIRE = 0.7, a = t - FIRE, MX = -52, ANG = -0.95
    const kick = a > 0 ? Math.exp(-a * 7) * Math.sin(Math.min(Math.PI, a * 18)) * 4 : 0, swell = t < FIRE ? sm(0.35, FIRE, t) * 0.8 : 0
    // cannon on wheels: barrel tube lit from the top-left, a fat muzzle ring and a fuse cord
    const cx = MX - kick, cyy = -12, ca = Math.cos(ANG), sa = Math.sin(ANG), mz = [cx + ca * 22, cyy + sa * 22]
    const PURP = ramp(['#2a0a3a', '#4a1a6a', '#7a2a9a', '#a84ac8', '#d07ae8', '#f0b8ff'])
    prop(p, cx - 20, -50, 50, 52, g => {
      limb(g, [cx - ca * 3, cyy - sa * 3], mz, 7 + swell, 6 + swell, PURP)
      g.shade(cx - 6, cyy - 6, cx + 30, cyy + 6, (qx, qy) => { const u = ((qx - cx) * ca + (qy - cyy) * sa) / 22; return u > 0.3 && u < 0.85 && Math.abs(((qx - cx) * ca + (qy - cyy) * sa) % 6) < 1.5 && Math.hypot(qx - cx - ca * u * 22, qy - cyy - sa * u * 22) < 6.5 ? s3(GOLD, 3.2) : 0 })
      block(g, mz[0], mz[1], 4.5, 8 + swell, 2, (u, v) => s3(GOLD, 4 - u - v))
      g.ellipse(mz[0] + 1, mz[1], 2.5, 6, C('#1a0a24'))
      for (const wx of [cx - 6, cx + 6]) { g.ellipse(wx, -5, 5, 5, (nx, ny) => s3(WOOD, 4.2 - nx * 1.4 - ny * 1.4 - (nx * nx + ny * ny < 0.2 ? 0 : 0))); g.ellipse(wx, -5, 1.5, 1.5, IRON[4]) }
    })
    if (a > 0 && a < 0.5) { for (let i = 0; i < 6; i++) { const R = rng(i), u = a / 0.5, d = 6 + u * R.range(14, 26), an = ANG + R.range(-0.5, 0.5); puff(p, mz[0] + Math.cos(an) * d, mz[1] + Math.sin(an) * d, 4 * (1 - u) + 1) } if (a < 0.08) { p.circle(mz[0] + ca * 4, mz[1] + sa * 4, 8, W); p.glow(mz[0], mz[1], 40, C('#fff6c0'), 0.8) } }
    // the puller: grabs the cord, yanks, jumps for joy, then claps along as the paper falls
    const reset = 1 - sm(4.2, 4.45, t), yank = sm(0.45, FIRE, t) * reset, joy = sm(0.9, 1.1, t) * reset
    const ps = { ...REST, x: ax, face: 1, lean: -10 * yank * (1 - joy), crouch: 3 * yank * (1 - joy), nh: [lerp(lerp(18, 4, yank), 12, joy), lerp(-34, -66, joy)], fh: [lerp(-6, -14, joy), lerp(-40, -62, joy)], eyes: joy > 0.5 ? 'happy' : yank > 0.6 ? 'closed' : 'open', mouth: joy > 0.5 ? 'open' : 'grit' }
    const clap = t > 1.6 && t < 4.2 ? Math.abs(Math.sin(t * 9)) : 0; if (t > 1.6 && t < 4.2) Object.assign(ps, { nh: [14 - clap * 3, -46], fh: [6 + clap * 4, -46], eyes: 'happy', mouth: 'open' })
    ps.lift = Math.max(0, Math.sin(seg(t, 0.95, 1.4) * Math.PI)) * 9
    const [hx, hy] = handAt(x, ps)
    if (t < FIRE + 0.1 || t > 4.45) p.line(cx - 6, cyy - 2, hx, hy, C('#e8d8b0')); else p.line(cx - 6, cyy - 2, cx - 14, -1, C('#e8d8b0'))
    x.shadow(ax, 0, 13 * k, ps.lift)
    x.cast(ps)
    // confetti: drag + gravity to a slow terminal fall, sway, flip faces (flat, edge-on, back), land and stay, then fade out
    for (let i = 0; i < 130; i++) {
      const R = rng(500 + i), b = R.range(0, 0.06), s = a - b; if (s <= 0) continue
      const an = ANG + R.range(-0.45, 0.45), v = R.range(140, 340), vx0 = Math.cos(an) * v, vy0 = Math.sin(an) * v, kd = R.range(2.2, 3.4), vt = R.range(30, 46), sw = R.range(3, 7), ph = R.next() * TAU
      const pos = q => { const e = 1 - Math.exp(-kd * q); return [mz[0] + vx0 * e / kd + Math.sin(q * 4 + ph) * sw * e, mz[1] + vt * q + (vy0 - vt) * e / kd] }
      let [px, py] = pos(s), landed = false
      if (py >= -1) { let lo = 0, hi = s; for (let it = 0; it < 10; it++) { const m = (lo + hi) / 2; pos(m)[1] >= -1 ? (hi = m) : (lo = m) } [px] = pos(hi); py = -1 - (i % 3); landed = true }
      const gone = 3.9 + R.range(0, 0.6); if (t > gone) continue
      const c = PARTY[i % 6], hi = mix(c, W, 0.45), lo = mix(c, C('#000000'), 0.4), turn = landed ? (i % 5 === 0 ? 2 : 0) : [0, 0, 1, 2, 2, 1][Math.floor(s * R.range(14, 24) + i) % 6], kind = i % 4
      px = Math.round(px); py = Math.round(py)
      if (turn === 1) { p.px(px, py, hi); p.px(px + 1, py, c); p.px(px + 2, py, lo); continue }
      const f = turn === 2 ? lo : c, h0 = turn === 2 ? lo : hi
      if (kind === 0) { p.rect(px, py, 3, 1, h0); p.rect(px, py + 1, 3, 1, f); p.px(px + 2, py + 1, lo) } else if (kind === 1) { p.rect(px, py, 1, 3, h0); p.rect(px + 1, py, 1, 3, f); p.px(px + 1, py + 2, lo) } else if (kind === 2) { p.px(px, py, h0); p.px(px + 1, py, f); p.px(px, py + 1, f); p.px(px + 1, py + 1, lo) } else { p.px(px, py, f); p.px(px + 1, py, f); p.px(px + 2, py - 1, h0); p.px(px + 3, py - 1, lo) }
    }
    // a few curly streamers
    for (let j = 0; j < 4; j++) { const R = rng(900 + j), s = a - 0.02; if (s <= 0 || t > 4.1) continue; const an = ANG + R.range(-0.3, 0.3), v = R.range(150, 230), e = 1 - Math.exp(-2.6 * s), hx2 = mz[0] + Math.cos(an) * v * e / 2.6, hy2 = Math.min(-2, mz[1] + 18 * s + (Math.sin(an) * v - 18) * e / 2.6); for (let q = 0; q < 14; q++) p.px(hx2 - q * 0.6 * Math.cos(an) + Math.sin(q * 0.9 + t * 6) * 2.5, hy2 + q * 1.2, q % 3 ? PARTY[(j + 2) % 6] : mix(PARTY[(j + 2) % 6], W, 0.45)) }
    pop(p, 'YAY!', ax - 8, -102 * k - 6, a - 0.35, PARTY[1])
  },
}
