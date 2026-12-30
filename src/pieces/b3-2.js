// Batch 3, part 2: fire and water/ice. Props are drawn into their own grids so they get the cast's shading and outline;
// flames are nested tongues down the fire ramp (white heart, red rim, ragged tips), ice is lit top-left with a frost ridge.
import { C, W, track, hitstop, impact, dust, smear, sm, seg, ease, clamp, lerp, TAU, P, rng, sparkle, FIRE_RAMP } from './_fx.js'
import { drawCharacter, joints, POSE, character } from '../cast/index.js'
import { Grid, tongue, firePuff } from '../vendor/pixelfx/critters-lib.js'
import { mix } from '../vendor/pixelfx/index.js'
import { H, ramp, s3, block, ball, limb, ik, INK, outlineFn } from '../cast/kit.js'
import { stride } from './movement.js'

const STAGE = { size: [256, 160], origin: [128, 140], fps: 30, loop: true }
const HUMANOID = ['S', 'M', 'L']
const DEG = Math.PI / 180, SOFT = mix(INK, H('#6a5a7a'), 0.45)
const F = FIRE_RAMP
const WOOD = ramp(['#2a140a', '#4a2814', '#6e4224', '#96603a', '#c08a58', '#e8b880'])
const STEEL = ramp(['#22262f', '#40465a', '#6a7286', '#a0a8ba', '#dfe6ef', '#ffffff'])
const BRASS = ramp(['#3a2008', '#7a4a14', '#b8801e', '#e8b840', '#fff0a0'])
const STRAW = ramp(['#5a3a10', '#8a6020', '#c09238', '#e8c060', '#fff0a0'])
const CHAR = ramp(['#0e0a0a', '#1e1614', '#2e2420', '#463a32', '#5e5248'])
const WATER = ramp(['#0a1630', '#123a6e', '#1f6fb8', '#3aa6e8', '#86d3f5', '#cdf1ff', '#ffffff'])
const ICE = ramp(['#0c1430', '#1f4f94', '#2f7fcc', '#58b4ec', '#9bdcff', '#d8f4ff', '#ffffff'])
const SAND = ramp(['#5a4020', '#8a6a3a', '#c09a5a', '#e0c080', '#f8e4b0'])
const REST = { nf: [7, 0], ff: [-7, 0], nh: [9, -38], fh: [-6, -40], lean: 0, crouch: 0, tilt: 0, eyes: 'open', mouth: 'smile' }

// ---------- helpers
const hash = (a, b = 0) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
// Loop-safe clocks: secondary motion (tails, capes) and idle breathing come back to the same value each loop.
const lt = (t, x) => 6 * Math.sin(TAU * t / x.D)
const breath = (t, D) => Math.sin(t * TAU * Math.max(1, Math.round(6 * D / TAU)) / D)
const wav = (t, D, n, ph = 0) => Math.sin(TAU * n * t / D + ph)
const idle = (t, D) => ({ ...REST, crouch: breath(t, D) * 0.8, lean: 1 + breath(t, D) })
const FOE_IDLE = (t, D) => ({ ...REST, mouth: 'flat', lean: 2 + breath(t, D) * 1.5, crouch: breath(t, D) * 0.8 })
// The cast member with its own gear swapped for a prop (or bare hands). tool(g, hand, k, P) draws into the actor's grid.
function actor(p, x, pose, tool = null) {
  const spec = { ...x.spec, weapon: tool && ((g, hand, a, sp, J, Q) => tool(g, hand, sp.k, Q)) }
  if (spec.id === 'frog-knight') spec.back = null
  drawCharacter(p, spec, { t: lt(x.t, x), ...pose })
}
// Screen point of a joint for a pose; the near hand is where the arm really reaches (IK clamps far targets).
function at(spec, pose, key) {
  const Q = { ...POSE, ...pose }, J = joints(spec, Q), f = Q.face < 0 ? -1 : 1
  let q = J[key]
  if (key === 'nh' || key === 'fh') q = ik(key === 'nh' ? J.shN : J.shF, J[key], spec.skel.upper * spec.k, spec.skel.fore * spec.k, 1).end
  return [Q.x + f * q[0], Q.y - Q.lift + q[1]]
}
// Pose a hand so it lands on a screen point.
const reach = (k, ax, face, crouch, tx, ty) => [(tx - ax) * face / k, (ty - crouch * k * 0.3) / k]
// A prop in its own grid, outlined like the cast.
function prop(p, x0, y0, w, h, fn) { const g = new Grid(x0, y0, w, h); fn(g); g.outline(outlineFn(SOFT)); g.draw(p) }
// Rival recoil after a hit at hitT, pushed back `push` px, settling to idle by 1.5 s.
function foeHit(t, hitT, x0, push, D) {
  const a = t - hitT
  if (a < 0 || a > 1.5) return { ...FOE_IDLE(t, D), x: x0 }
  const back = push * ease.outCubic(clamp(a / 0.3)) * (1 - sm(0.8, 1.5, a))
  const hurt = { ...REST, flash: a < 0.06 ? 1 : 0, eyes: a < 0.55 ? 'hurt' : 'open', mouth: a < 0.55 ? 'open' : 'flat', lean: -16, nh: [-2, -52], fh: [-10, -48], nf: [12, 0], ff: [-4, 0], crouch: 3 }
  return { ...track(sm(0.6, 1.4, a), [[0, hurt], [1, FOE_IDLE(t, D)]], v => v), x: x0 + back }
}
// A strip of fire: tongues laid layer by layer so they merge into one flame with one dark rim.
function blaze(p, x0, x1, y, h, t, D, seed, sway = 0, w = 4, taper = 0.6) {
  if (h < 1) return
  const n = Math.max(1, Math.round((x1 - x0) / (w * 0.9)) + 1)
  for (let L = 0; L < 4; L++) for (let i = 0; i < n; i++) {
    const fx = n === 1 ? (x0 + x1) / 2 : lerp(x0, x1, i / (n - 1)), e = n === 1 ? 1 : 1 - Math.abs(i / (n - 1) - 0.5) * taper
    tongue(p, fx, y, h * e * (0.6 + 0.4 * hash(seed, i)) * (1 + 0.14 * wav(t, D, 5 + (i % 4), i * 1.7)), w * (0.8 + 0.4 * hash(i, seed)), sway + 2 * wav(t, D, 3 + (i % 2), i), t, D, seed * 7 + i, F, L)
  }
}
// Two-tone smoke puff lit from above.
const smoke = (p, x, y, r, a, dark = '#3e3846', lit = '#6e6678') => { if (r > 0.6 && a > 0.02) { p.disc(x, y, r, C(dark), a); p.disc(x - r * 0.25, y - r * 0.3, r * 0.65, C(lit), a) } }
// Rising embers over a spot (loop-safe ages).
function embers(p, sw, x, y, w, n, t, D, seed, a = 1) { for (let i = 0; i < n; i++) { const R = rng(seed + i), u = ((t / D) * Math.round(D * 1.4) + R.next()) % 1; if (a > R.next()) sw.add(P.EMBER, x + R.range(-w, w) + Math.sin(u * 7 + i) * 3, y - u * 40, 0, -30, u * 0.7, 0.7, 0, 1) } }
// Water bead, crown splash, ripples.
function bead(p, x, y, r = 2) { p.disc(x, y, r, WATER[2], 1); p.disc(x - 0.3, y - 0.3, Math.max(0.6, r - 0.7), WATER[4], 1); p.px(x - r * 0.4, y - r * 0.4, WATER[6]) }
function oval(p, x, y, rx, ry, c, gap = 0) { const n = Math.max(12, Math.round(rx * 2.4)); for (let i = 0; i < n; i++) { if (gap && ((i * 7919) % 100) / 100 < gap) continue; const a = (i / n) * TAU; p.px(x + Math.cos(a) * rx, y + Math.sin(a) * ry, c) } }
function ripples(p, x, y, age, n = 3, size = 1) { for (let i = 0; i < n; i++) { const a = age - i * 0.18; if (a < 0 || a > 0.9) continue; const u = a / 0.9, r = (5 + 30 * u) * size; oval(p, x, y, r, Math.max(1, r * 0.22), WATER[u < 0.4 ? 6 : u < 0.7 ? 5 : 4], u * 0.8) } }
function spray(p, x, y, age, { n = 10, v = 100, seed = 1, spread = 2.4, dir = -Math.PI / 2, g = 380 } = {}) {
  if (age < 0 || age > 0.9) return
  for (let i = 0; i < n; i++) { const R = rng(seed * 31 + i), a = dir + R.range(-spread / 2, spread / 2), s = R.range(0.5, 1) * v, life = R.range(0.4, 0.9); if (age < life) bead(p, x + Math.cos(a) * s * age, Math.min(-1, y + Math.sin(a) * s * age + g * age * age), 1 + (i % 3 ? 0.6 : 1)) }
}
// A puddle on the floor.
function puddle(p, x, w, a) { if (a <= 0.05) return; const rx = w * a; p.ellipse(x, 1, rx + 1, 2.5, WATER[1]); p.ellipse(x, 1, rx, 1.8, WATER[3]); p.rect(x - rx * 0.5, 0, rx * 0.5, 1, WATER[5]) }
// An ice spike rising from the floor: lit left face, shaded right face, frost ridge, sliding sheen.
function spike(p, x, h, w, lean, sheen = -1) {
  if (h < 1) return
  const tx = x + lean, ty = -h
  p.poly([[x - w - 1, 1], [tx, ty - 2], [x + w + 1, 1]], ICE[0])
  p.poly([[x - w, 0], [tx, ty], [x + lean * 0.3, 0]], ICE[4]); p.poly([[x + lean * 0.3, 0], [tx, ty], [x + w, 0]], ICE[2])
  p.line(x - w, 0, tx, ty, ICE[5]); p.line(x + lean * 0.3, 0, tx, ty, ICE[6]); p.line(x + w, 0, tx, ty, ICE[1])
  p.rect(x - w, -2, w * 2, 2, ICE[1]); p.rect(x - w, -2, w, 1, ICE[3])
  if (sheen >= 0 && sheen <= 1) { const sy = -h * sheen, sx = lerp(x - w, tx, sheen); p.line(sx, sy, sx + 3, sy - 3, ICE[6]); p.px(sx + 1, sy - 1, W) }
}
function shards(p, x, y, age, n, size, seed) { for (let i = 0; i < n; i++) { const R = rng(seed + i), ang = -Math.PI / 2 + R.range(-1.4, 1.4), v = R.range(50, 130), life = R.range(0.5, 0.9); if (age < 0 || age > life) continue; const sx = x + Math.cos(ang) * v * age, sy = Math.min(-1, y + Math.sin(ang) * v * age + 300 * age * age), s = R.range(2, 4) * size, r = age * 14 + i, pts = [0, 2.2, 4.1].map(q => [sx + Math.cos(r + q) * s, sy + Math.sin(r + q) * s]); p.poly(pts.map(([u, w]) => [u + 1, w + 1]), ICE[0]); p.poly(pts, ICE[2 + (i % 3)]); p.px(pts[0][0], pts[0][1], ICE[6]) } }

// ---------- fire
// Staff with an ember orb; P.ta tilts it (deg), 0 is upright.
const fireStaff = (g, hand, k, Q) => { const a = (Q.ta ?? 0) * DEG, d = [Math.sin(a), -Math.cos(a)], top = [hand[0] + d[0] * 17 * k, hand[1] + d[1] * 17 * k]; limb(g, [hand[0] - d[0] * 24 * k, hand[1] - d[1] * 24 * k], top, 1.5 * k, 1.3 * k, WOOD); ball(g, top[0], top[1] - 2 * k, 3.2 * k, 3.2 * k, ramp(['#4a1712', '#8a1f17', '#c9281f', '#f2561d', '#ffc23d', '#fff3a6'])) }
export const fireWall = {
  id: 'fire/fire-wall', name: 'Fire wall', ...STAGE, duration: 3.4, scene: 'dungeon',
  desc: 'Slams a staff into the floor: a burning crack races ahead and a wall of fire bursts up right in front of a charging rival, who skids back singed.',
  tags: ['fire', 'wall', 'barrier', 'staff', 'spell', 'block'],
  cast: { default: 'witch', rigs: HUMANOID }, foe: { default: 'orc', alt: ['brawler', 'goblin-gunner', 'skeleton-mage'] },
  shake: t => (t > 0.6 && t < 0.7 ? 2 : t > 0.8 && t < 0.95 ? 1 : 0),
  draw(p, time, x) {
    const SL = 0.6, t = hitstop(time, SL, 0.07), D = x.D, k = x.k, AX = -94, WX = 6, FX0 = 86
    const UP = { ...REST, nh: [4, -72], fh: [-2, -66], lean: -8, ta: -28, eyes: 'angry', mouth: 'grit' }, SLAM = { ...REST, nh: [20, -26], fh: [13, -30], nf: [12, 0], ff: [-9, 0], lean: 26, crouch: 9, ta: 6, eyes: 'angry', mouth: 'open' }
    const pose = { ...track(t, [[0, { ...REST, ta: 10 }], [0.15, { ...REST, ta: 10 }], [0.48, UP], [SL, SLAM], [1.9, { ...SLAM, mouth: 'smile' }], [2.5, { ...REST, ta: 10 }], [3.4, { ...REST, ta: 10 }]]), x: AX, face: 1 }
    const [hx, hy] = at(x.spec, pose, 'nh'), tip = hx + 1, a = (pose.ta ?? 0) * DEG, orb = [hx + Math.sin(a) * 17 * k, hy - Math.cos(a) * 17 * k - 2 * k]
    const rise = ease.outBack(seg(t, SL + 0.18, SL + 0.4)), die = seg(t, 2.1, 2.8), h = 92 * rise * (1 - ease.inQuad(die))
    // the rival charges in, skids at the flames, hops back singed, walks home
    let fx, fp, ff = -1
    if (t < 0.25) { fx = FX0; fp = FOE_IDLE(time, D) }
    else if (t < 0.85) { const u = seg(t, 0.25, 0.85); fx = lerp(FX0, 54, u); fp = { ...REST, ...stride((u * 2.2) % 1), mouth: 'grit', eyes: 'angry' } }
    else if (t < 1.05) { fx = lerp(54, 49, ease.outQuad(seg(t, 0.85, 1.05))); fp = { ...REST, lean: -24, crouch: 6, nf: [14, 0], ff: [-6, 0], nh: [6, -64], fh: [-4, -66], eyes: 'hurt', mouth: 'open', flash: t > 0.86 && t < 0.92 ? 1 : 0 } }
    else if (t < 1.4) { const u = seg(t, 1.05, 1.4); fx = lerp(49, 70, ease.outQuad(u)); fp = { ...REST, lean: -14, nh: [10, -60], fh: [0, -62], eyes: 'hurt', mouth: 'open', lift: Math.sin(u * Math.PI) * 12 } }
    else if (t < 2.35) { fx = 70; const s = Math.sin(t * 30) * (t < 1.9 ? 1 : 0); fp = { ...REST, lean: -6 + s, nh: [14, -58 + s * 4], fh: [-8, -40], eyes: t < 1.9 ? 'hurt' : 'angry', mouth: 'grit' } }
    else if (t < 3.1) { const u = seg(t, 2.35, 3.1); fx = lerp(70, FX0, u); ff = 1; fp = { ...REST, ...stride((u * 2) % 1, false), mouth: 'flat' } }
    else { fx = FX0; fp = FOE_IDLE(time, D) }
    x.shadow(AX, 0, 13 * k); x.shadow(fx, 0, 16, fp.lift ?? 0)
    x.foe({ t: lt(time, x), ...fp, x: fx, face: ff })
    actor(p, x, pose, fireStaff)
    // the orb charges while the staff is raised
    const ch = sm(0.15, 0.5, t) * (1 - sm(SL + 0.05, SL + 0.3, t))
    if (ch > 0) { blaze(p, orb[0] - 1, orb[0] + 1, orb[1] + 1, 10 * ch, time, D, 9, -3, 2.5); p.glow(orb[0], orb[1], 18 * ch, F[3], 0.6 * ch); for (let i = 0; i < 6; i++) { const R = rng(i + 1), u = ((time * 2 + R.next()) % 1), r = 14 * (1 - u), an = R.next() * TAU + u * 3; p.px(orb[0] + Math.cos(an) * r, orb[1] + Math.sin(an) * r, F[2 + (i % 3)]) } }
    // slam: impact, a glowing crack runs to the wall line, low flames lick along it
    impact(p, x.sw, tip, -1, time - SL, { size: 0.7, n: 10, seed: 4, ramp: F.slice(0, 6) }); dust(p, tip, 0, time - SL, { n: 7, seed: 2 })
    const run = ease.outQuad(seg(t, SL, SL + 0.2)), cx1 = lerp(tip, WX - 10, run), glowK = 1 - sm(2.3, 3.1, t)
    if (t > SL && glowK > 0) {
      for (let cx = tip; cx < cx1; cx += 2) { const cy = Math.round(hash(cx, 3) * 2); p.rect(cx, cy, 2, 1, glowK > 0.5 ? F[3] : F[6]); if (hash(cx, 5) > 0.7) p.px(cx, cy + 1, F[5]) }
      p.glowLine(tip, 0, cx1, 0, 6, F[4], 0.35 * glowK)
      for (let cx = tip + 4; cx < cx1; cx += 5) { const age = t - (SL + 0.2 * (cx - tip) / (WX - 10 - tip)), lh = 20 * Math.sin(Math.PI * clamp(age / 1.1)); if (lh > 1) tongue(p, cx, 0, lh * (0.7 + 0.3 * hash(cx, 2)), 3.5, 1, time, D, cx, F) }
    }
    // the wall
    if (h > 1) {
      blaze(p, WX - 18, WX + 18, 1, h * 0.75, time, D, 4, 0, 6, 0.3); blaze(p, WX - 14, WX + 14, 1, h, time, D, 3, 0, 6, 0.3)
      p.glow(WX, -h * 0.45, 30 + h * 0.6, F[4], 0.55 * Math.min(1, h / 30)); p.glow(WX, -4, 60, F[5], 0.3 * Math.min(1, h / 30))
      embers(p, x.sw, WX, -h * 0.6, 12, 12, time, D, 40, h / 84)
      for (let i = 0; i < 6; i++) { const R = rng(60 + i), u = ((time / D) * 3 + R.next()) % 1; smoke(p, WX + R.range(-10, 10) + u * 6, -h - 4 - u * 34, 2 + u * 5, 0.55 * (1 - u) * Math.min(1, h / 40)) }
    }
    if (t > SL + 0.18 && t < SL + 0.26) p.glow(WX, -20, 70, F[1], 0.9)
    if (die > 0 && t < 3.3) for (let i = -10; i <= 10; i += 3) { const e = 1 - sm(2.8, 3.3, t); if (hash(i, 9) < e) p.px(WX + i, 0, hash(i, 2) > 0.5 ? F[4] : F[6]) }
  },
}

// Training dummy on a stand; ch 0 fresh .. 1 burnt black, sink 0..1 crumbles it into ash, wob rocks it.
function dummy(p, x, y, ch, sink = 0, wob = 0) {
  const R = (a, b) => a.map((c, i) => mix(c, b[Math.min(b.length - 1, i)], ch)), S = R(STRAW, CHAR), Wd = R(WOOD, CHAR), sq = 1 - sink
  prop(p, x - 20, y - 70, 40, 74, g => {
    const c = Math.cos(wob), s = Math.sin(wob), T = (dx, dy) => [x + dx * c - dy * s * sq, y + dy * c * sq + dx * s]
    block(g, x, y - 2, 11, 2.5, 3, (u, v) => s3(WOOD, 3.6 - u - v))
    limb(g, T(0, -3), T(0, -44), 1.8, 1.8, Wd)
    if (sink < 0.7) { limb(g, T(-14, -40), T(14, -40), 1.5, 1.5, Wd); const [bx, by] = T(0, -30), [hx, hy] = T(0, -52); ball(g, bx, by, 9, 12 * sq, S); ball(g, hx, hy, 7, 7 * sq, R(HEAD, CHAR)); if (ch < 0.6) { block(g, bx + 1, by + 1, 4, 5 * sq, 2, (u, v) => (u * u + v * v < 0.35 ? H('#fff0d0') : H('#c8382a'))) } }
  })
}
const HEAD = ramp(['#4a3418', '#8a6a40', '#b8986a', '#d8bc8a', '#f0dcb0'])
const tank = (g, cx, cy, k) => { block(g, cx, cy, 4.5 * k, 9 * k, 4, (u, v) => (Math.abs(v) > 0.82 ? s3(STEEL, 3 - u) : s3(ramp(['#3a0a0a', '#7a1612', '#c02a1e', '#f0503a', '#ff9a7a']), 3.4 - u * 1.6 - v * 0.4))); g.line(cx - 2 * k, cy - 10 * k, cx + 2 * k, cy - 10 * k, BRASS[3]) }
const nozzle = (g, hand, k) => { limb(g, [hand[0] - 3 * k, hand[1] + 1 * k], [hand[0] + 13 * k, hand[1] - 1 * k], 1.9 * k, 1.6 * k, STEEL); block(g, hand[0] + 14 * k, hand[1] - 1 * k, 1.6 * k, 2.4 * k, 2, (u, v) => s3(BRASS, 3.4 - u - v)); g.line(hand[0] + 4 * k, hand[1] + 2 * k, hand[0] + 4 * k, hand[1] + 5 * k, STEEL[1]) }
export const flamethrower = {
  id: 'fire/flamethrower', name: 'Flamethrower', ...STAGE, duration: 4, scene: 'wall',
  desc: 'A goblin with a tank on its back braces and sprays a roaring cone of fire that chars a training dummy black; the ash heap is swapped for a fresh dummy.',
  tags: ['fire', 'flamethrower', 'tank', 'burn', 'dummy', 'goblin'],
  cast: { default: 'goblin-gunner', rigs: HUMANOID },
  shake: t => (t > 0.75 && t < 2.0 ? 1 : 0),
  draw(p, t, x) {
    const D = x.D, k = x.k, AX = -84, DX = 64, ON = 0.75, OFF = 2.0
    const BRACE = { ...REST, nf: [12, 0], ff: [-10, 0], crouch: 5, lean: 10, nh: [15, -36], fh: [8, -38], eyes: 'angry', mouth: 'grit' }
    const firing = t > ON && t < OFF, jit = firing ? Math.round(wav(t, D, 60)) : 0
    const pose = { ...track(t, [[0, idle(t, D)], [0.3, idle(t, D)], [0.6, BRACE], [ON, { ...BRACE, lean: 6, crouch: 6 }], [OFF, { ...BRACE, lean: 4, crouch: 6, mouth: 'open' }], [2.3, { ...REST, eyes: 'happy', mouth: 'open', nh: [14, -36], fh: [8, -38] }], [3.0, { ...REST, nh: [14, -36], fh: [8, -38] }], [3.6, idle(t, D)], [4, idle(t, D)]]), x: AX - (firing ? 2 : 0) + jit, face: 1 }
    const [hx, hy] = at(x.spec, pose, 'nh'), [cx, cy] = at(x.spec, pose, 'chest'), tx = hx + 15 * k, ty = hy - 1 * k
    x.shadow(AX, 0, 13 * k); x.shadow(DX, 0, 12)
    // tank on the back and the hose to the gun (behind the body)
    prop(p, cx - 30, cy - 20, 30, 50, g => { tank(g, cx - 11 * k, cy + 4 * k, k * 1.15); g.tube([[cx - 11 * k, cy + 15 * k], [cx - 8 * k, cy + 24 * k], [hx - 6 * k, hy + 6 * k], [hx - 3 * k, hy + 1 * k]], 1.2 * k, (u, d) => s3(ramp(['#1a1a1a', '#3a3a40', '#5a5a64']), 2.6 - d * 2)) })
    // the dummy: burns, chars, crumbles to ash; a fresh one drops in
    const ch = sm(0.9, 2.1, t), sink = ease.inQuad(seg(t, 2.7, 3.05)), drop = seg(t, 3.05, 3.3), land = t - 3.3
    if (t < 3.3) dummy(p, DX, 0, ch, sink, t > 0.85 && t < 2.1 ? wav(t, D, 12) * 0.04 : 0)
    if (sink > 0 && t < 3.45) { const a = t < 3.3 ? 1 : 1 - seg(t, 3.3, 3.45); p.ellipse(DX, -1, 12 * a, 3 * a, CHAR[2]); p.ellipse(DX - 2, -2, 8 * a, 2 * a, CHAR[4]); for (let i = 0; i < 5; i++) if (hash(i, 4) < a) p.px(DX - 8 + i * 4, -2 - (i % 2), F[4]) }
    if (t > 3.05) dummy(p, DX, t < 3.3 ? -170 * (1 - ease.inQuad(drop)) : 0, 0, 0, land > 0 ? Math.sin(land * 22) * Math.exp(-land * 7) * 0.12 : 0)
    dust(p, DX, 0, land, { n: 9, seed: 7, size: 1.2 })
    actor(p, x, pose, nozzle)
    // pilot light, then the stream: flame puffs born every 1/50 s fly out, widen and pile up on the dummy
    if (t < OFF + 0.1) { const pl = 1 - sm(ON - 0.05, ON, t) * 0.5; p.disc(tx + 1, ty, 1.2 * pl, C('#9ad8ff'), 1); p.px(tx + 1, ty - 1, W); p.glow(tx + 1, ty, 6, C('#4a9aff'), 0.4) }
    if (t > ON - 0.1 && t < ON) smoke(p, tx + 6, ty - 2, 3, 0.6)
    const L = DX - 8 - tx
    for (let j = Math.ceil((t - 0.45 - ON) * 90); j <= Math.floor((Math.min(t, OFF) - ON) * 90); j++) {
      const b = ON + j / 90, a = t - b, R = rng(j * 13 + 5)
      if (j < 0 || a < 0 || a > 0.45) continue
      const d = Math.min(L, a * 380), u = d / L, over = Math.max(0, a * 380 - L) / 90, sp = R.range(-1, 1)
      const px = tx + d - over * 10 * R.next() + sp * over * 8, py = ty + sp * u * 18 - over * 32 - u * u * 6
      firePuff(p, px, py, 1 - 0.62 * a / 0.45, 2.5 + u * 9 + over * 5, R.next(), F)
    }
    if (firing) { p.glowLine(tx, ty, DX - 8, ty - 4, 10, F[3], 0.5); p.line(tx + 2, ty, tx + 18, ty, F[0]); p.line(tx + 2, ty + 1, tx + 14, ty + 1, F[1]); p.glow(DX - 6, -34, 40, F[4], 0.6) }
    // the dummy keeps burning after the spray, then just smokes
    const burn = sm(0.95, 1.2, t) * (1 - sm(2.1, 2.7, t))
    if (burn > 0) { blaze(p, DX - 10, DX + 10, -18, 30 * burn, t, D, 21, 1, 5, 0.4); blaze(p, DX - 6, DX + 6, -48, 16 * burn, t, D, 23, 1, 4); p.glow(DX, -34, 30, F[4], 0.4 * burn); embers(p, x.sw, DX, -50, 10, 8, t, D, 70, burn) }
    const sm2 = sm(1.6, 2.2, t) * (1 - sm(2.9, 3.3, t))
    if (sm2 > 0) for (let i = 0; i < 6; i++) { const R = rng(80 + i), u = ((t / D) * 4 + R.next()) % 1; smoke(p, DX + R.range(-8, 8) + u * 8, -46 - u * 50, 2 + u * 6, 0.6 * (1 - u) * sm2) }
  },
}

export const fireDash = {
  id: 'fire/fire-dash', name: 'Fire dash', ...STAGE, duration: 3.2, scene: 'plaza',
  desc: 'Crouches, then dashes across the square wreathed in flame, leaving a trail of fire on the flagstones that burns down to scorch marks; skids, turns and dashes back.',
  tags: ['fire', 'dash', 'trail', 'speed', 'movement'],
  cast: { default: 'fox-courier', rigs: HUMANOID },
  draw(p, t, x) {
    const D = x.D, k = x.k, X0 = -90, X1 = 90, PASS = [[0.5, 0.72, X0, X1 - 6], [2.1, 2.32, X1, X0 + 6]]
    const DASH = { ...REST, lean: 52, crouch: 12, tilt: -20, nf: [18, -3], ff: [-20, -12], nh: [-18, -30], fh: [-24, -26], eyes: 'angry', mouth: 'grit' }
    const LOAD = { ...REST, crouch: 10, lean: 24, nf: [11, 0], ff: [-9, 0], nh: [-6, -30], fh: [-12, -32], eyes: 'angry', mouth: 'grit' }
    const SKID = { ...REST, lean: -18, crouch: 8, nf: [14, 0], ff: [-8, 0], nh: [16, -46], fh: [-4, -50], mouth: 'open' }
    let ax, face, pose, dashing = false
    const leg = (t0, xs, xe, f) => {
      const [ts, te] = [t0, t0 + 0.22]
      if (t < ts - 0.3) return null
      if (t < ts) return { ax: xs, face: f, pose: track(t, [[ts - 0.3, idle(t, D)], [ts - 0.08, LOAD], [ts, LOAD]]) }
      if (t < te) { dashing = true; return { ax: lerp(xs, xe - f * 6, (t - ts) / 0.22), face: f, pose: DASH } }
      if (t < te + 0.3) return { ax: lerp(xe - f * 6, xe, ease.outQuad(seg(t, te, te + 0.3))), face: f, pose: track(t, [[te, DASH], [te + 0.08, SKID], [te + 0.3, { ...SKID, lean: -6, crouch: 3 }]]) }
      return null
    }
    const L = leg(0.5, X0, X1, 1) ?? leg(2.1, X1, X0, -1)
    if (L) ({ ax, face, pose } = L)
    else if (t < 0.5) { ax = X0; face = 1; pose = idle(t, D) } else if (t < 2.1) { ax = X1; face = t < 1.5 ? 1 : -1; pose = track(t, [[1.02, { ...SKID, lean: -6, crouch: 3 }], [1.3, idle(t, D)], [1.5, { ...idle(t, D), crouch: 3 }], [1.6, idle(t, D)]]) } else { ax = X0; face = t < 2.95 ? -1 : 1; pose = track(t, [[2.62, { ...SKID, lean: -6, crouch: 3 }], [2.9, idle(t, D)], [2.95, { ...idle(t, D), crouch: 3 }], [3.05, idle(t, D)]]) }
    // the trail: each spot burns from when the dasher passed it (ages wrap with the loop, so it is seamless)
    const ageAt = fx => { let best = 9; for (const [ts, te, xs, xe] of PASS) { const u = (fx - xs) / (xe - xs); if (u < -0.02 || u > 1.02) continue; const a = (((t - lerp(ts, te, clamp(u))) % D) + D) % D; best = Math.min(best, a) } return best }
    for (let fx = X0 - 4; fx <= X1 + 4; fx += 2) { const a = ageAt(fx); if (a < 1.6) { const e = 1 - a / 1.6; if (hash(fx, 7) < e * 1.3) p.px(fx, 0, a > 0.5 ? CHAR[1] : F[6]); if (hash(fx, 8) < e && a < 1.2) p.px(fx + 1, 1, a < 0.6 ? F[4] : CHAR[2]) } }
    for (let L2 = 0; L2 < 4; L2++) for (let fx = X0; fx <= X1; fx += 5) { const a = ageAt(fx), h = a < 0.06 ? 24 * a / 0.06 : 24 * Math.exp(-(a - 0.06) * 2.6) * (1 - clamp(a / 1.25)); if (h > 1.5) tongue(p, fx, 1, h * (0.7 + 0.5 * hash(fx, 1)), 3.5, 0, t, D, fx, F, L2) }
    for (let fx = X0; fx <= X1; fx += 16) { const a = ageAt(fx); if (a < 0.9) p.glow(fx, -5, 16, F[4], 0.3 * (1 - a / 0.9)); if (a > 0.6 && a < 2) for (let i = 0; i < 2; i++) { const u = clamp((a - 0.6 - i * 0.3) / 1.1); if (u > 0 && u < 1) smoke(p, fx + i * 6 + u * 4, -6 - u * 26, 1.5 + u * 4, 0.5 * (1 - u)) } }
    x.shadow(ax, 0, 13 * k)
    if (dashing) { for (let i = 1; i <= 4; i++) p.line(ax - face * (16 + i * 9), -18 - i * 8 * k, ax - face * (36 + i * 12), -18 - i * 8 * k, i % 2 ? F[2] : W, 0.6) }
    if (dashing) { const [cx, cy] = at(x.spec, { ...pose, x: ax, face }, 'chest'); for (let i = 9; i >= 0; i--) { const R = rng(i + Math.floor(t * 30) * 3); firePuff(p, cx - face * (12 + i * 7), cy + 6 + R.range(-6, 6) + i * 1.5, 1 - i / 11, 9 - i * 0.6, R.next(), F) } p.glow(cx, cy, 44, F[3], 0.6) }
    x.cast({ t: lt(t, x), ...pose, x: ax, face })
    if (dashing) blaze(p, ax - face * 10, ax + face * 2, 0, 16, t, D, 5, -face * 10, 4)
    // charging embers at the feet, sparks off the skid
    for (const [t0, xs] of [[0.5, X0], [2.1, X1]]) {
      const c = sm(t0 - 0.3, t0, t) * (t < t0 ? 1 : 0)
      if (c > 0) { for (let i = 0; i < 8; i++) { const R = rng(i + t0 * 10), u = ((t * 3 + R.next()) % 1); p.px(xs + R.range(-10, 10), -u * 20 * c, F[2 + (i % 4)]) } p.glow(xs, -4, 20, F[4], 0.4 * c) }
      dust(p, xs === X0 ? X1 : X0, 0, t - t0 - 0.22, { n: 8, dir: xs === X0 ? 1 : -1, seed: 3 })
      { const a = t - t0 - 0.22, sx = xs === X0 ? X1 + 6 : X0 - 6, d = xs === X0 ? -1 : 1; if (a > 0 && a < 0.4) for (let i = 0; i < 7; i++) { const R = rng(i + 50), v = R.range(60, 140), an = R.range(0.3, 1.2), qx = sx + d * Math.cos(an) * v * a, qy = Math.min(-1, -Math.sin(an) * v * a + 300 * a * a); p.line(qx, qy, qx - d * 3, qy + 1, i % 2 ? F[1] : F[3]) } }
    }
  },
}

// One wing of fire: an arm from the shoulder to the wrist, primaries hanging off it that fan from down to out-and-up,
// tips curling upward; four nested passes (dark rim, red, orange, hot core). s span 0..1, side ±1, flap radians.
function flameWing(p, rx, ry, s, side, flap, t, D) {
  if (s < 0.05) return
  const ca = Math.cos(-flap * side), sa = Math.sin(-flap * side), rot = (dx, dy) => [dx * ca - dy * sa, dx * sa + dy * ca]
  const [wx, wy] = rot(side * 30 * s, -15 * s), N = 7
  for (let L = 0; L < 4; L++) {
    for (let q = 0; q <= 1; q += 0.06) { const r = 4.5 - q * 1.5, rr = [r + 1.2, r, r * 0.6, r * 0.3][L]; p.disc(rx + wx * q, ry + wy * q, rr, [F[6], F[4], F[2], F[0]][L], 1) }
    for (let j = 0; j < N; j++) {
      const v = j / (N - 1), ax = rx + wx * (0.2 + 0.8 * v), ay = ry + wy * (0.2 + 0.8 * v), deg = lerp(100, -18, v), len = (20 + 26 * v) * s
      const [dx, dy] = rot(Math.cos(deg * DEG) * side, Math.sin(deg * DEG))
      for (let q = 1; q < len; q += 1.5) {
        const u = q / len, r = (1 - u) ** 0.8 * 4.2 + 0.9 + wav(t, D, 9, j + q * 0.3) * 0.4
        if (u > 0.8 && hash(Math.round(q), j + Math.floor(t * 20)) < 0.45) continue
        if (L === 3 && u > 0.45) continue
        const rr = [r + 1.2, r, r * 0.6, r * 0.3][L], col = [u > 0.55 ? F[7] : F[6], u > 0.5 ? F[5] : F[4], u > 0.45 ? F[3] : F[2], F[u < 0.25 ? 0 : 1]][L]
        p.disc(ax + dx * q, ay + dy * q - u * u * 7 * s, rr, col, 1)
      }
    }
  }
}
export const phoenixRise = {
  id: 'fire/phoenix-rise', name: 'Phoenix rise', ...STAGE, duration: 3.8, scene: 'night',
  desc: 'Kneels in a ring of fire that kindles around them, then bursts upward on a pillar of flame and spreads great wings of fire, hovers with two beats, and settles back down.',
  tags: ['fire', 'phoenix', 'wings', 'rebirth', 'aura', 'transform'],
  cast: { default: 'brawler', rigs: HUMANOID },
  shake: t => (t > 0.9 && t < 1.05 ? 2 : 0),
  draw(p, t, x) {
    const D = x.D, k = x.k, B = 0.9
    const KNEEL = { ...REST, crouch: 15, lean: 18, nf: [10, 0], ff: [-10, 0], nh: [12, -22], fh: [6, -24], tilt: 12, eyes: 'closed', mouth: 'flat' }
    const SOAR = { ...REST, lean: -4, nf: [4, -2], ff: [-3, -7], nh: [24, -60], fh: [-20, -62], eyes: 'angry', mouth: 'open', tilt: -6 }
    const beat = Math.sin(TAU * 2 * seg(t, 1.4, 2.6))
    const lift = t < B ? 0 : t < 1.4 ? 28 * ease.outCubic(seg(t, B, 1.4)) : t < 2.6 ? 28 + 3 * beat : 28 * (1 - ease.inOutQuad(seg(t, 2.6, 3.2)))
    const pose = { ...track(t, [[0, KNEEL], [B - 0.05, { ...KNEEL, crouch: 17, eyes: 'closed', mouth: 'grit' }], [B + 0.15, SOAR], [2.6, SOAR], [3.0, { ...SOAR, nh: [14, -50], fh: [-8, -52], eyes: 'open', mouth: 'smile' }], [3.25, { ...KNEEL, eyes: 'open' }], [3.6, KNEEL]]), x: 0, lift, face: 1 }
    const [cx, cy] = at(x.spec, pose, 'chest')
    const ig = sm(0, 0.7, t) * (1 - sm(3.0, 3.7, t)), surge = Math.sin(Math.PI * seg(t, B - 0.05, B + 0.5))
    const ringPt = (i, n) => { const a = (i / n) * TAU; return [Math.cos(a) * 42, Math.sin(a) * 7, Math.sin(a)] }
    // floor glow and the far half of the ring
    if (ig > 0) { p.ellipse(0, 1, 44, 8, F[7]); p.ellipse(0, 1, 40, 6, F[8]); oval(p, 0, 1, 42, 7, F[4]); p.glow(0, -6, 60, F[4], 0.35 * ig + 0.4 * surge) }
    const ring = front => { for (let L = 0; L < 4; L++) for (let i = 0; i < 24; i++) { const [rx, ry, s] = ringPt(i, 24); if ((s > 0) !== front || hash(i, 3) > ig * 1.4) continue; const h = (7 + 4 * hash(i, 1)) * ig + 26 * surge * (1 - Math.abs(rx) / 60); tongue(p, rx, ry + 1, h, 3, 0, t, D, i * 5, F, L) } }
    ring(false)
    const span = ease.outBack(seg(t, B + 0.05, B + 0.45)) * (1 - ease.inQuad(seg(t, 2.6, 3.1)))
    flameWing(p, cx - 4, cy, span * Math.sqrt(k), -1, beat * 0.28, t, D); flameWing(p, cx + 4, cy, span * Math.sqrt(k), 1, beat * 0.28, t, D)
    if (span > 0.05) p.glow(cx, cy, 70 * span, F[3], 0.45 * span)
    x.shadow(0, 0, 14 * k, lift)
    x.cast({ t: lt(t, x), ...pose })
    ring(true)
    // the pillar of flame under the rise and the flash
    if (t > B && t < 1.5) { const u = seg(t, B, 1.5); blaze(p, -10, 10, 1, (70 - lift) * (1 - u) + 10, t, D, 12, 0, 6) }
    impact(p, x.sw, 0, -20, t - B, { size: 0.8, n: 16, seed: 6, ramp: F.slice(0, 6) })
    embers(p, x.sw, cx, cy, 40 * span + 4, 14, t, D, 90, Math.max(span, ig * 0.4))
  },
}

const CAKE = ramp(['#5a1a3a', '#a83a6a', '#e86a9a', '#ffa8c8', '#ffe0ee'])
const SPONGE = ramp(['#5a3010', '#9a5a20', '#d8964a', '#f0c070'])
export const candleBlow = {
  id: 'fire/candle-blow', name: 'Birthday candles', ...STAGE, duration: 5.2, scene: 'kitchen',
  desc: 'Strikes a long match and lights a birthday cake\'s candles one by one, shakes the match out, takes a big breath and blows: the flames bend and go out and smoke curls up.',
  tags: ['fire', 'candle', 'birthday', 'cake', 'smoke', 'blow', 'party'],
  cast: { default: 'mushroom-chef', rigs: HUMANOID },
  draw(p, t, x) {
    const D = x.D, k = x.k, AX = 6 - (k - 0.8) * 36, TOP = -20, CX = [33, 39, 45, 51], WICK = -39, LIT = [0.75, 1.05, 1.35, 1.65], OUT = [2.85, 2.92, 3.0, 3.08]
    // party dressing: bunting on the wall, a balloon tied to the table, a present on the floor
    for (let bx = -124; bx < 128; bx += 1) p.px(bx, -104 + Math.round(6 * Math.sin((bx + 124) / 252 * Math.PI * 2) ** 2), C('#6a4a3a'))
    for (let i = 0; i < 14; i++) { const bx = -118 + i * 18, by = -103 + Math.round(6 * Math.sin((bx + 124) / 252 * Math.PI * 2) ** 2), c = ['#e84a6a', '#ffd04a', '#4ab8e8', '#6ad06a'][i % 4]; p.poly([[bx - 5, by], [bx + 5, by], [bx, by + 9]], INK); p.poly([[bx - 4, by + 1], [bx + 4, by + 1], [bx, by + 7]], C(c)); p.line(bx - 3, by + 1, bx, by + 6, mix(C(c), W, 0.45)) }
    const bw = wav(t, D, 2) * 2
    p.line(80, TOP, 84 + bw * 0.5, -66, C('#d8d0c0'))
    prop(p, 72, -96, 26, 32, g => { ball(g, 84 + bw, -80, 8, 10, ramp(['#5a0a1a', '#a01a3a', '#e8385a', '#ff7a90', '#ffd0d8'])); g.set(84 + bw, -70, H('#a01a3a')) })
    prop(p, 96, -22, 26, 24, g => { block(g, 108, -9, 10, 9, 6, (u, v) => (Math.abs(u) < 0.18 ? s3(BRASS, 3.4 - v) : s3(ramp(['#1a2a5a', '#2a4a9a', '#3a6ad0', '#6a9aff']), 2.6 - u - v))); block(g, 108, -19, 5, 2.4, 2, (u, v) => s3(BRASS, 3.6 - u - v)) })
    // table, plate and cake
    prop(p, 18, TOP - 2, 64, 24, g => { block(g, 50, TOP + 1, 31, 2.6, 4, (u, v) => s3(WOOD, 4 - u - v * 1.2)); for (const lx of [24, 76]) limb(g, [lx, TOP + 3], [lx, 1], 1.6, 1.6, WOOD) })
    prop(p, 24, -40, 52, 22, g => {
      block(g, 42, TOP - 1.5, 17, 1.6, 3, (u, v) => s3(STEEL, 4.4 - u - v))
      g.shade(28, -32, 56, TOP - 2, (xx, yy) => { const u = (xx - 42) / 14, layer = yy > -26 && yy < -24; return Math.abs(u) > 1 ? 0 : layer ? s3(CAKE, 3.6 - u) : yy < -29 + Math.round(Math.abs(Math.sin(xx * 1.3)) * 2) ? s3(CAKE, 3.8 - u * 1.4) : s3(SPONGE, 2.8 - u * 1.4) })
      for (let i = 0; i < 4; i++) { const cx = CX[i]; g.shade(cx - 1, WICK + 1, cx + 1, -32, (xx, yy) => (Math.floor(yy) % 3 === 0 ? H('#ffffff') : xx < cx ? H('#7ad0ff') : H('#3a8ad0'))) }
      for (const [bx, c] of [[34, '#ffe066'], [43, '#7ae07a'], [50, '#7ad0ff']]) g.set(bx, -30, H(c))
    })
    for (const cx of CX) p.px(cx, WICK, INK)
    // the chef: strikes, reaches each wick, shakes the match out, breathes in, blows
    const near = i => { const tip = [CX[i] - 1, WICK - 1]; return [tip[0] - 16, tip[1] + 6] }
    let tgt = null
    for (let i = 0; i < 4; i++) if (t > LIT[i] - 0.28 && t < LIT[i] + 0.12) tgt = near(i)
    const base = { ...REST, nh: [10, -36], fh: [-6, -38] }, HOLD = { ...base, nh: [14, -48], fh: [-6, -38], mouth: 'smile' }
    let pose = track(t, [[0, base], [0.2, { ...base, nh: [12, -40], fh: [6, -38] }], [0.35, HOLD], [1.9, HOLD], [2.0, { ...HOLD, nh: [6, -44] }], [2.1, { ...HOLD, nh: [12, -48] }], [2.25, base],
      [2.4, { ...base, lean: -10, crouch: -1, nh: [4, -44], fh: [-10, -44], mouth: 'o', eyes: 'closed' }], [2.7, { ...base, lean: -12, crouch: -1, nh: [4, -46], fh: [-10, -46], mouth: 'o', eyes: 'closed' }],
      [2.82, { ...base, lean: 22, crouch: 4, nh: [6, -34], fh: [-8, -30], mouth: 'o', eyes: 'open' }], [3.3, { ...base, lean: 22, crouch: 4, nh: [6, -34], fh: [-8, -30], mouth: 'o' }], [3.5, { ...base, eyes: 'happy', mouth: 'open', nh: [14, -60], fh: [-10, -62] }], [3.75, { ...base, eyes: 'happy', mouth: 'open', nh: [12, -50], fh: [-8, -52] }], [4.0, { ...base, eyes: 'happy', mouth: 'open', nh: [14, -60], fh: [-10, -62] }], [4.5, base], [5.2, base]])
    if (tgt && t > 0.35 && t < 1.9) { const i = LIT.findIndex(l => t > l - 0.28 && t < l + 0.12), u = sm(LIT[i] - 0.28, LIT[i] - 0.1, t) * (1 - sm(LIT[i] + 0.02, LIT[i] + 0.12, t)); pose = { ...pose, lean: lerp(pose.lean ?? 0, 14, u), nh: (r => [lerp(pose.nh[0], r[0], u), lerp(pose.nh[1], r[1], u)])(reach(k, AX, 1, 0, tgt[0], tgt[1])) } }
    pose = { ...pose, x: AX, face: 1 }
    x.shadow(AX, 0, 12 * k); x.shadow(50, 0, 30)
    const holding = t > 0.2 && t < 2.25, MA = -22 * DEG
    actor(p, x, pose, holding ? (g, hand, kk) => { g.line(hand[0] - 2, hand[1] + 1, hand[0] + Math.cos(MA) * 17, hand[1] + Math.sin(MA) * 17, H('#e0b870')); g.line(hand[0] - 2, hand[1] + 2, hand[0] + Math.cos(MA) * 17, hand[1] + Math.sin(MA) * 17 + 1, H('#8a5a2a')); g.set(hand[0] + Math.cos(MA) * 18, hand[1] + Math.sin(MA) * 18, H('#c8382a')) } : null)
    const [hx, hy] = at(x.spec, pose, 'nh'), mt = [hx + Math.cos(MA) * 18, hy + Math.sin(MA) * 18]
    // match flame: struck, burning, shaken out (smoke wisp)
    if (t > 0.22 && t < 2.0) { const s = t < 0.3 ? 1.6 : 1; tongue(p, mt[0], mt[1] - 1, 6 * s, 2, 0.5, t, D, 3, F); p.glow(mt[0], mt[1] - 3, 16, F[3], 0.4) }
    if (t > 0.18 && t < 0.3) sparkle(p, mt[0], mt[1], 4, W, F[2], 0.8)
    if (t > 2.0 && t < 2.9) for (let i = 0; i < 4; i++) { const u = clamp((t - 2.0) / 0.9 - i * 0.08); if (u > 0 && u < 1) smoke(p, mt[0] + Math.sin(u * 9 + i) * 3, mt[1] - 4 - u * 22, 1 + u * 2, 0.5 * (1 - u)) }
    // candle flames: catch with a flare, bend away from the breath, go out; smoke curls up
    const blow = sm(2.8, 2.9, t) * (1 - sm(3.3, 3.45, t))
    CX.forEach((cx, i) => {
      const on = t > LIT[i] && t < OUT[i], f = sm(LIT[i], LIT[i] + 0.12, t), bend = blow * 5
      if (on) { tongue(p, cx, WICK, (6 + (t < LIT[i] + 0.15 ? 3 * (1 - seg(t, LIT[i], LIT[i] + 0.15)) : 0)) * f * (1 - blow * 0.4), 1.8, bend, t, D, i * 3 + 1, F); p.glow(cx, WICK - 3, 12, F[3], 0.35 * f) }
      if (t > LIT[i] - 0.02 && t < LIT[i] + 0.06) sparkle(p, cx, WICK - 2, 3, W, F[2], 0.8)
      const s = t - OUT[i]
      if (s > 0 && s < 2) { const top = Math.min(40, s * 50), bot = Math.max(0, (s - 0.5) * 22), fade = 1 - s / 2; for (let q = bot; q < top; q += 0.5) { const u = q / 40, sx = cx + Math.sin(q * 0.22 - s * 5 + i * 1.3) * (1 + q * 0.16) + q * 0.08; p.dot(sx, WICK - 2 - q, C(u < 0.4 ? '#e8e4ee' : '#b8b2c4'), fade * (1 - u * 0.6)) } }
    })
    // the breath: puffs of wind from the mouth sweep over the cake
    if (blow > 0) { const [mx, my] = at(x.spec, pose, 'head'), sx = mx + 8 * k, sy = my + 2 * k; for (let i = 0; i < 5; i++) { const u = ((t - 2.8) * 3 + i / 5) % 1, wx = lerp(sx, 60, u), wy = lerp(sy, WICK - 4, u) + Math.sin(u * 8 + i) * 2; p.line(wx, wy, wx + 5, wy + 1, W, 0.7 * blow * (1 - u)); p.px(wx + 6, wy, C('#d8f0ff')) } }
    if (t > 3.45 && t < 4.4) for (let i = 0; i < 8; i++) { const R = rng(i + 3), u = clamp((t - 3.45) / 0.9 + R.next() * 0.2 - 0.1); if (u > 0 && u < 1) p.px(lerp(30, 54, R.next()) + R.range(-12, 12) * u, -60 - u * 30 + 60 * u * u, [C('#ff6a9a'), C('#ffe066'), C('#7ad0ff'), C('#7ae07a')][i % 4]) }
  },
}

// ---------- water and ice
const kOf = id => character(id).k
// A jet of water between two points: dark rim, body, lit top, foam streaks racing along. from/to are [x, y].
function jet(p, ax, ay, bx, by, t, w0 = 2.5, w1 = 5) {
  const x0 = Math.min(ax, bx), x1 = Math.max(ax, bx)
  for (let xx = Math.floor(x0); xx <= x1; xx++) {
    const u = (xx - ax) / ((bx - ax) || 1), cy = Math.round(lerp(ay, by, u) + Math.sin(xx * 0.35 - t * 40) * 0.8 * u), w = Math.round(w0 + (w1 - w0) * u + Math.sin(xx * 0.5 - t * 60) * 0.7)
    p.rect(xx, cy - w - 1, 1, w * 2 + 2, WATER[0]); p.rect(xx, cy - w, 1, w * 2, WATER[3]); p.rect(xx, cy + w - 2, 1, 2, WATER[2]); p.rect(xx, cy - w, 1, 2, WATER[5])
    if (((xx - t * 420) % 13 + 13) % 13 < 4) p.px(xx, cy - Math.round(w * 0.3), W)
    if (((xx - t * 300 + 6) % 17 + 17) % 17 < 3) p.px(xx, cy + 1, WATER[5])
  }
}
export const waterCannon = {
  id: 'water/water-cannon', name: 'Water cannon', ...STAGE, duration: 3.8, scene: 'meadow',
  desc: 'Swirls water between the palms and thrusts out a roaring jet that shoves a rival back across the grass, leaving them drenched, dripping and shaking it off.',
  tags: ['water', 'jet', 'blast', 'knockback', 'drench', 'spell'],
  cast: { default: 'frog-knight', rigs: HUMANOID }, foe: { default: 'skeleton-mage', alt: ['orc', 'goblin-gunner', 'brawler'] },
  shake: t => (t > 0.62 && t < 1.45 ? 1 : 0),
  draw(p, t, x) {
    const D = x.D, k = x.k, AX = -92, FX0 = 44, ON = 0.6, OFF = 1.45, HIT = ON + 0.08, kf = kOf(x.foeId)
    const CHARGE = { ...REST, nh: [12, -48], fh: [8, -42], crouch: 4, lean: -6, eyes: 'angry', mouth: 'grit' }
    const PUSH = { ...REST, nf: [13, 0], ff: [-10, 0], nh: [27, -44], fh: [23, -47], lean: 14, crouch: 5, eyes: 'angry', mouth: 'open' }
    const pose = { ...track(t, [[0, idle(t, D)], [0.15, idle(t, D)], [0.5, CHARGE], [ON, PUSH], [OFF, { ...PUSH, lean: 9 }], [1.8, { ...REST, eyes: 'happy', mouth: 'open' }], [2.4, idle(t, D)], [3.8, idle(t, D)]]), x: AX - (t > ON && t < OFF ? 2 : 0), face: 1 }
    const [nx, ny] = at(x.spec, pose, 'nh'), [gx, gy] = at(x.spec, pose, 'fh'), hx = (nx + gx) / 2 + 3, hy = (ny + gy) / 2
    // the rival: shoved back while the jet hits, drenched, shakes off, walks back
    const push = 40 * ease.outCubic(seg(t, HIT, OFF + 0.1)), back = t < 2.8 ? 0 : ease.inOutQuad(seg(t, 2.8, 3.6)), fx = FX0 + push * (1 - back)
    const shake = t > 2.35 && t < 2.75 ? Math.round(Math.sin(t * 90) * 2) : 0, walk = t > 2.8 && t < 3.6 ? stride(seg(t, 2.8, 3.6) * 2 % 1, false) : {}
    const fp = t < HIT ? FOE_IDLE(t, D) : t < OFF + 0.1 ? { ...REST, lean: -18 + Math.sin(t * 50) * 2, crouch: 5, nf: [14, 0], ff: [-4, 0], nh: [10, -62], fh: [4, -66], eyes: 'hurt', mouth: 'open', flash: t < HIT + 0.05 ? 1 : 0 }
      : t < 2.35 ? { ...REST, lean: 2, crouch: 2, nh: [6, -30], fh: [-6, -30], eyes: 'hurt', mouth: 'flat', tilt: 10 } : t < 2.75 ? { ...REST, nh: [12, -44 + shake * 4], fh: [-10, -44 - shake * 4], eyes: 'closed', mouth: 'grit', tilt: shake * 6 } : { ...FOE_IDLE(t, D), ...walk, mouth: 'flat' }
    const wet = sm(HIT, HIT + 0.3, t) * (1 - sm(2.7, 3.3, t))
    x.shadow(AX, 0, 13 * k); x.shadow(fx, 0, 14 * kf)
    puddle(p, fx, 20 * kf, wet * sm(1.2, 2.0, t) + (t > HIT && t < 1.2 ? sm(HIT, 1.2, t) * 0.5 : 0))
    x.foe({ t: lt(t, x), ...fp, x: fx + shake })
    actor(p, x, pose)
    // charge: droplets spiral into a ball of water between the palms
    const ch = sm(0.15, 0.55, t) * (1 - sm(ON, ON + 0.05, t))
    if (ch > 0) { for (let i = 0; i < 10; i++) { const R = rng(i + 4), u = (t * 2 + R.next()) % 1, an = R.next() * TAU + u * 5, r = 18 * (1 - u); bead(p, hx + Math.cos(an) * r, hy + Math.sin(an) * r * 0.7, 1.2) } p.disc(hx, hy, 4 * ch + 1, WATER[1], 1); p.disc(hx, hy, 3.4 * ch, WATER[3], 1); p.px(hx - 1, hy - 2, W); p.glow(hx, hy, 14, WATER[4], 0.4 * ch) }
    // the jet: front shoots out, tail follows after it stops
    const [tx, ty] = [fx - 9 * kf, -40 * kf]
    if (t > ON && t < OFF + 0.15) {
      const head = lerp(hx, tx, ease.outQuad(seg(t, ON, HIT))), tail = lerp(hx, tx, seg(t, OFF, OFF + 0.15))
      const yAt = xx => lerp(hy, ty, (xx - hx) / (tx - hx))
      jet(p, tail, yAt(tail), head, yAt(head), t, t > OFF ? 2.5 : 4.5, t > OFF ? 4.5 : 8.5)
      if (t > HIT && t < OFF) { const r = 9 + Math.sin(t * 50) * 1.5; p.disc(tx, ty, r + 1, WATER[2], 1); p.disc(tx, ty, r, WATER[4], 1); p.disc(tx - 2, ty - 2, r * 0.6, WATER[5], 1); p.disc(tx - 3, ty - 3, r * 0.3, W, 1); p.glow(tx, ty, 26, WATER[5], 0.45); for (let i = 0; i < 4; i++) p.line(tx - 2, ty + (i - 1.5) * 5, tx + 8 + i * 2, ty + (i - 1.5) * 8, W) }
      for (let i = 0; i < 14; i++) { const R = rng(i + 9), u = ((t * 4 + R.next()) % 1), an = Math.PI + R.range(-1.6, 1.2); if (t > HIT && t < OFF) bead(p, tx + Math.cos(an) * u * 30, ty + Math.sin(an) * u * 26 + 60 * u * u, 1.4 * (1 - u) + 0.6) }
    }
    spray(p, tx, ty, t - HIT, { n: 12, v: 120, seed: 5, dir: -Math.PI * 0.75, spread: 1.6 })
    // drenched: drips run off the head and arms and splat into the puddle; droplets flung when shaking off
    if (wet > 0.1 && t > OFF) for (let i = 0; i < 14; i++) { const R = rng(i + 20), u = ((t / D) * 8 + R.next()) % 1, dx = R.range(-11, 11) * kf, y0 = -R.range(24, 74) * kf, yy = y0 + (-y0) * u * u; if (yy < -2) { p.rect(fx + shake + dx, yy, 1, 3, WATER[3]); p.px(fx + shake + dx, yy, WATER[6]) } else oval(p, fx + dx, 0, 3, 1, WATER[5]) }
    if (wet > 0.1) for (let i = 0; i < 10; i++) { const R = rng(i + 40), sx = fx + shake + R.range(-9, 9) * kf, sy = -R.range(16, 76) * kf; p.rect(sx, sy, 1, 2 + (i % 3), WATER[4]); p.px(sx, sy, W) }
    if (t > 2.35 && t < 2.95) for (let i = 0; i < 12; i++) { const R = rng(i + 60), an = R.next() * TAU, a = t - 2.35 - R.next() * 0.3; if (a > 0 && a < 0.35) bead(p, fx + Math.cos(an) * a * 120, -40 * kf + Math.sin(an) * a * 90 + 200 * a * a, 1.2) }
  },
}

// Surfboard centred on (cx, cy) tilted by ang.
function board(p, cx, cy, ang) {
  prop(p, cx - 22, cy - 14, 44, 28, g => { const c = Math.cos(ang), s = Math.sin(ang); g.shade(cx - 20, cy - 12, cx + 20, cy + 12, (xx, yy) => { const dx = xx - cx, dy = yy - cy, u = (dx * c + dy * s) / 18, v = (-dx * s + dy * c) / 2.2; if (u * u + v * v > 1) return 0; return Math.abs(u - 0.1) < 0.08 ? H('#d8382a') : v < -0.2 ? H('#ffffff') : v < 0.4 ? H('#e8e4d8') : H('#a8a090') }) })
}
const PALM = ramp(['#0a3018', '#16582a', '#2a8a3a', '#52b848', '#96e070'])
export const tidalWave = {
  id: 'water/tidal-wave', name: 'Tidal wave', ...STAGE, duration: 6.4, scene: 'sea',
  desc: 'Waits on a surfboard as a wave swells out at sea, stands up and rides its face all the way in, hops off onto the beach as it breaks into foam, then paddles back out.',
  tags: ['water', 'wave', 'surf', 'sea', 'beach', 'foam'],
  cast: { default: 'pirate', rigs: HUMANOID },
  draw(p, t, x) {
    const D = x.D, k = x.k, SURF = -2, SH = 36
    const sandY = xx => (xx < SH ? 30 : -2 - (xx - SH) * 0.22)
    // the wave: grows out at sea, runs in, breaks on the sand
    const grow = sm(0.5, 1.6, t), brk = sm(3.3, 3.9, t), A = (50 * grow + 3 * sm(0.2, 0.6, t)) * (1 - brk), cw = lerp(-140, -96, sm(0.5, 1.6, t)) + 152 * ease.inOutQuad(seg(t, 1.6, 3.5))
    const hgt = xx => { const d = xx - cw; return A * Math.exp(-((d < 0 ? d / 40 : d / 17) ** 2)) }
    const surf = xx => SURF - hgt(xx) + Math.round(Math.sin(xx * 0.09 + TAU * 3 * t / D) * 1.2)
    const runUp = SH + 66 * Math.sin(Math.PI * seg(t, 3.4, 4.8)) ** 0.7
    // beach and palm
    prop(p, SH - 4, -26, 100, 56, g => { g.shade(SH - 2, -24, 130, 26, (xx, yy) => { const top = sandY(xx); return yy < top ? 0 : s3(SAND, 4 - (yy - top) * 0.25 - (hash(Math.floor(xx), Math.floor(yy)) > 0.9 ? 1 : 0)) }) })
    prop(p, 96, -100, 44, 84, g => { g.tube([[122, sandY(122) + 2], [121, -44], [116, -74], [112, -86]], u => 3 - u * 1.2, (u, d) => s3(WOOD, 3.6 - d * 2 - (Math.floor(u * 30) % 3 === 0 ? 1 : 0))); for (const [a, l] of [[-2.6, 22], [-2.0, 18], [-0.6, 20], [-1.2, 16], [0.2, 16], [-3.2, 14]]) { const sw = wav(t, D, 2, a) * 0.08; g.tube([[112, -86], [112 + Math.cos(a + sw) * l * 0.5, -86 + Math.sin(a + sw) * l * 0.5 - 3], [112 + Math.cos(a + sw) * l, -86 + Math.sin(a + sw) * l + 4]], u => 2.6 * (1 - u) + 0.6, (u, d) => s3(PALM, 3.6 - d * 2 - u)) } ball(g, 114, -84, 2.4, 2.4, WOOD) })
    prop(p, 88, -24, 24, 14, g => { ball(g, 98, sandY(98) - 2, 5, 3.4, ramp(['#2a2a36', '#44444f', '#62626e', '#8a8a98', '#b8b8c4'])); block(g, 106, sandY(106) - 1.5, 2.4, 1.8, 2, (u, v) => (Math.abs(u) < 0.3 ? H('#ff9a7a') : H('#ffd0b0'))) })
    for (const [sx, c] of [[62, '#f8e4b0'], [76, '#ffffff'], [84, '#e0c080']]) { p.px(sx, Math.round(sandY(sx)) + 2, C(c)); p.px(sx + 1, Math.round(sandY(sx)) + 2, C(c)) }
    // the rider: sits waiting, stands and surfs the face, hops off onto the sand, cheers, paddles back out
    const SIT = { ...REST, crouch: 16, lean: 12, nf: [10, 0], ff: [-8, 0], nh: [12, -26], fh: [4, -26], mouth: 'smile' }
    const SURFP = { ...REST, crouch: 10, lean: 2, tilt: 6, nf: [9, 0], ff: [-9, 0], nh: [18, -48], fh: [-16, -46], mouth: 'open', eyes: 'happy' }
    const pad = Math.sin(TAU * 4 * seg(t, 5.0, 6.0))
    const PRONE = { lean: 78, crouch: 0, tilt: -50, nf: [-30, -12], ff: [-34, -14], nh: [30 + pad * 14, -40 + Math.abs(pad) * 6], fh: [30 - pad * 14, -44], eyes: 'open', mouth: 'flat' }
    let ax, ay, bx, by, ba = 0, pose, face = 1, carry = false
    if (t < 3.45) {
      bx = t < 1.6 ? lerp(-78, cw + 19, sm(0.9, 1.6, t)) : cw + 19; const sl = (surf(bx + 3) - surf(bx - 3)) / 6; ba = clamp(Math.atan(sl), -0.45, 0.45); by = surf(bx) - 2; ax = bx; ay = by - 2
      pose = track(t, [[0, SIT], [1.2, SIT], [1.45, { ...SURFP, crouch: 14, eyes: 'open' }], [1.7, SURFP], [3.45, SURFP]])
      if (t < 1.2) pose = { ...pose, nh: [14 + pad * 0, -26 + Math.sin(TAU * 2 * t / 1.2) * 2], crouch: 16 + Math.sin(TAU * 2 * t / 1.2) }
    } else if (t < 3.85) {
      const u = seg(t, 3.45, 3.85); ax = lerp(cw + 19, 80, u); ay = lerp(surf(cw + 19) - 4, sandY(80), u) - Math.sin(u * Math.PI) * 26
      pose = track(t, [[3.45, { ...SURFP, crouch: 14 }], [3.55, { ...REST, crouch: -2, nf: [10, -8], ff: [-6, -10], nh: [16, -70], fh: [-12, -72], mouth: 'open', eyes: 'happy' }], [3.85, { ...REST, crouch: 9, nh: [14, -40], fh: [-8, -40] }]])
      bx = lerp(cw + 19, 60, ease.outQuad(u)); by = sandY(60) - 2; ba = -0.22 * u
    } else if (t < 4.6) { ax = 80; ay = sandY(80); bx = 60; by = sandY(60) - 2; ba = -0.22; const c = Math.abs(Math.sin(TAU * 2 * seg(t, 3.9, 4.5))); pose = { ...REST, crouch: c * 4, nh: [14, -70 - c * 6], fh: [-12, -72 - c * 6], eyes: 'happy', mouth: 'open' } }
    else if (t < 5.0) { const u = seg(t, 4.6, 5.0); ax = lerp(80, 30, u); ay = sandY(ax); face = -1; carry = true; pose = { ...REST, ...stride((u * 2) % 1, false), nh: [6, -34], fh: [-4, -38], mouth: 'smile' } }
    else if (t < 6.05) { const u = seg(t, 5.0, 6.05); bx = lerp(30, -78, ease.inOutQuad(u)); by = SURF + Math.sin(TAU * 4 * u) * 0.8; ba = 0; ax = bx + 6 * k; ay = by + 30 * k; face = -1; pose = PRONE }
    else { const u = seg(t, 6.05, 6.4); bx = -78; by = surf(bx) - 2; ax = bx; ay = by - 2; face = u < 0.5 ? -1 : 1; pose = track(u, [[0, { ...PRONE, lean: 40, crouch: 10 }], [1, SIT]]) }
    if (carry) { bx = ax + 2; by = ay - 30 * k; ba = 0 }
    // back water (behind the rider), the board and the rider, front water over the legs when paddling
    const wavePass = front => { for (let xx = -132; xx < Math.min(132, Math.max(runUp + 2, cw + 40)); xx++) { const top = Math.min(surf(xx), xx > SH ? sandY(xx) - 1 : 99), bot = xx > SH ? sandY(xx) : 24, face2 = xx > cw && hgt(xx) > 6; if (front && !(xx > ax - 30 && xx < ax + 30 && t > 5.0 && t < 6.2)) continue; const y0 = front ? Math.max(top, by + 2) : top; for (let yy = Math.round(y0); yy < bot; yy++) p.px(xx, yy, yy - top < 2 ? (face2 ? WATER[5] : WATER[4]) : face2 && yy - top < 12 && yy < SURF - 1 ? (yy - top < 5 ? WATER[4] : WATER[3]) : hgt(xx) > 8 && yy < SURF && (yy - Math.round(top)) % 6 === 3 && ((xx + yy * 3 + Math.floor(t * 20)) % 11 + 11) % 11 < 4 ? WATER[4] : (yy < -1 ? H('#2a6aa8') : H('#2460a0'))); if (hgt(xx) > A * 0.75 && A > 10) p.px(xx, top - 1, W) } }
    if (t > 3.3 && t < 5.0) { const fw = Math.sin(Math.PI * seg(t, 3.4, 4.8)); for (let xx = SH; xx < runUp; xx++) { const yy = sandY(xx); p.rect(xx, yy - 1, 1, 2, (xx * 7 + Math.floor(t * 12)) % 5 < 2 ? W : WATER[5]); if (xx > runUp - 4) p.px(xx, yy - 2, W) } }
    wavePass(false)
    x.shadow(ax, Math.round(ay), 12 * k)
    if (bx !== undefined && !(t > 4.6 && t < 5.0 ? false : false)) board(p, bx, by, ba)
    actor(p, x, { ...pose, x: ax, y: ay, face })
    if (carry) board(p, bx, by, 0)
    wavePass(true)
    // the lip: foam curls over at the crest and throws spray
    if (A > 12) { const lx = cw - 2, ly = surf(cw) - 1, s2 = A / 53; for (let i = 0; i < 16; i++) { const u = i / 15, cx = lx + u * 20 * s2, cy = ly - Math.sin(u * Math.PI) * 6 * s2 + u * u * 18 * s2; p.disc(cx, cy, (3.4 - u * 1.6) * s2 + 0.6, WATER[3], 1); p.disc(cx - 0.5, cy - 1, (2.4 - u) * s2 + 0.4, u < 0.7 ? W : WATER[5], 1) } for (let i = 0; i < 6; i++) p.px(lx + 18 * s2 + i * 2, ly + 18 * s2 + (i % 2), W); spray(p, cw + 10, ly, (t * 2.3) % 0.6, { n: 6, v: 60, seed: Math.floor(t * 2.3), dir: -1.2, spread: 1.4 }) }
    if (t > 3.3 && t < 4.0) spray(p, 50, -4, t - 3.35, { n: 18, v: 150, seed: 7, dir: -1.4, spread: 1.6 })
  },
}

// A soap bubble: iridescent rim that shifts hue around the ring, an inner film line, a bright window top-left.
function bubble(p, x, y, rx, ry, t) {
  const HUES = ['#bfe6ff', '#ffc0e8', '#c8ffd8', '#fff0a0'].map(C), n = Math.ceil((rx + ry) * 3.4)
  p.glow(x, y, rx * 1.3, WATER[4], 0.2)
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, h = HUES[Math.floor(((a + t * 1.5) / TAU * 4 % 4 + 4) % 4)], px = x + Math.cos(a) * rx, py = y + Math.sin(a) * ry; p.px(px, py, h); p.px(x + Math.cos(a) * (rx + 1), y + Math.sin(a) * (ry + 1), Math.sin(a - 0.8) > 0.3 ? WATER[2] : h); p.dot(x + Math.cos(a) * (rx - 1), y + Math.sin(a) * (ry - 1), WATER[4], 0.45); p.dot(x + Math.cos(a) * (rx - 2), y + Math.sin(a) * (ry - 2), WATER[5], 0.2) }
  for (let a = 3.5; a < 4.4; a += 0.04) { p.px(x + Math.cos(a) * (rx - 3), y + Math.sin(a) * (ry - 3), W); p.px(x + Math.cos(a) * (rx - 4), y + Math.sin(a) * (ry - 4), W) }
  p.disc(x - rx * 0.45, y - ry * 0.2, 1.2, W, 1)
  for (let a = 0.3; a < 1.1; a += 0.05) p.px(x + Math.cos(a) * (rx - 3), y + Math.sin(a) * (ry - 3), C('#d8f4ff'))
}
export const bubbleTrap = {
  id: 'water/bubble-trap', name: 'Bubble trap', ...STAGE, duration: 4.2, scene: 'tower',
  desc: 'Blows a big soap bubble that swallows a rival and floats them up kicking and flailing, until it pops and they drop back to the floor with a bump.',
  tags: ['water', 'bubble', 'trap', 'float', 'pop', 'spell'],
  cast: { default: 'elf-archer', rigs: HUMANOID }, foe: { default: 'goblin-gunner', alt: ['cat', 'fox-courier', 'sprout'] },
  shake: t => (t > 3.08 && t < 3.18 ? 2 : 0),
  draw(p, t, x) {
    const D = x.D, k = x.k, AX = -84, FX = 46, kf = kOf(x.foeId), REL = 0.5, CATCH = 0.95, POP = 2.8, LAND = 3.1, R0 = 40 * kf
    const CAST = { ...REST, nh: [16, -56], fh: [10, -50], lean: -4, eyes: 'closed', mouth: 'o' }, THROW = { ...REST, nf: [12, 0], ff: [-8, 0], nh: [28, -50], fh: [-12, -44], lean: 12, mouth: 'open', eyes: 'happy' }
    const pose = { ...track(t, [[0, idle(t, D)], [0.1, idle(t, D)], [0.4, CAST], [REL, THROW], [1.2, { ...THROW, lean: 6 }], [1.6, { ...REST, eyes: 'happy', mouth: 'smile' }], [3.0, { ...REST, eyes: 'happy', mouth: 'smile' }], [3.15, { ...REST, eyes: 'closed', mouth: 'grit', lean: -4 }], [3.5, idle(t, D)], [4.2, idle(t, D)]]), x: AX, face: 1 }
    const [hx, hy] = at(x.spec, pose, 'nh')
    // the bubble: grows on the fingertip, sails over, swallows, rises with a sway, pops
    const rise = ease.inOutSine ? ease.inOutSine(seg(t, CATCH + 0.1, POP)) : sm(CATCH + 0.1, POP, t), sway = Math.sin(TAU * 1.5 * seg(t, CATCH + 0.1, POP)) * 7 * rise
    const fly = seg(t, REL, CATCH), cy0 = -R0 + 4, cyTop = -74
    let bx, by, br, wob = 0
    if (t < REL) { br = 3 + 5 * sm(0.15, REL, t); bx = hx + 5 + br; by = hy - 2 }
    else if (t < CATCH) { br = lerp(8, R0, ease.inQuad(fly)); bx = lerp(hx + 13, FX, ease.inOutQuad(fly)); by = lerp(hy - 2, cy0, fly) - Math.sin(fly * Math.PI) * 18 }
    else { br = R0; bx = FX + sway; by = lerp(cy0, cyTop, rise) + Math.sin(TAU * 3 * seg(t, CATCH, POP)) * 1.5; wob = Math.sin((t - CATCH) * 24) * Math.exp(-(t - CATCH) * 5) * 0.18 }
    // the rival: idle, swallowed (lifts off kicking), drops when it pops, lands with a bump, shakes it off
    const kick = Math.sin(t * 18), fall = seg(t, POP, LAND)
    let fl = 0, fp
    if (t < CATCH) fp = FOE_IDLE(t, D)
    else if (t < POP) { fl = by - cy0 < 0 ? cy0 - by : 0; fp = { ...REST, crouch: 10, lean: -6 + kick * 4, nf: [8 + kick * 6, -6 - Math.max(0, kick) * 6], ff: [-6 - kick * 6, -6 - Math.max(0, -kick) * 6], nh: [14, -60 + kick * 6], fh: [-12, -58 - kick * 6], eyes: t < CATCH + 0.3 ? 'open' : 'hurt', mouth: 'open', flash: t < CATCH + 0.04 ? 1 : 0 } }
    else if (t < LAND) { fl = (cy0 - cyTop - 6) * (1 - fall * fall); fp = { ...REST, crouch: 2, nf: [10, -10], ff: [-8, -6], nh: [16, -66], fh: [-14, -66], eyes: 'hurt', mouth: 'open' } }
    else fp = track(t, [[LAND, { ...REST, crouch: 5, lean: 3, nf: [10, 0], ff: [-9, 0], nh: [16, -30], fh: [-10, -30], eyes: 'hurt', mouth: 'grit' }], [3.4, { ...REST, crouch: 2, eyes: 'hurt', mouth: 'flat', tilt: Math.sin(t * 30) * 6 }], [3.8, FOE_IDLE(t, D)], [4.2, FOE_IDLE(t, D)]])
    if (t > POP && t < LAND) fl = Math.max(0, fl)
    x.shadow(AX, 0, 13 * k); x.shadow(FX + (t > CATCH && t < POP ? sway : 0), 0, 14 * kf, fl)
    if (t > CATCH && t < POP) bubble(p, bx, by, br * (1 + wob), br * (1 - wob), t)
    x.foe({ t: lt(t, x), ...fp, x: FX + (t > CATCH && t < POP ? sway : 0), lift: fl })
    actor(p, x, pose)
    if (t < CATCH && (t > 0.15)) bubble(p, bx, by, br, br, t)
    if (t > CATCH && t < POP) { p.dot(bx - br * 0.5, by - br * 0.5, W, 1); for (let i = 0; i < 3; i++) { const u = ((t * 1.2 + i / 3) % 1); p.dot(bx + Math.sin(u * 9 + i) * 3 + i * 6 - 6, by + br - u * br * 2, C('#d8f4ff'), 0.7 * (1 - u)) } }
    // little bubbles drifting off the fingers while it is blown
    for (let i = 0; i < 6; i++) { const R = rng(i + 3), u = ((t / D) * 3 + R.next()) % 1, s2 = sm(0.1, 0.5, t) * (1 - sm(1.2, 1.6, t)); if (s2 > R.next() * 0.6) { const ex = hx + 4 + Math.sin(u * 7 + i) * 6, ey = hy - u * 50; oval(p, ex, ey, 2 + (i % 2), 2 + (i % 2), HUES2[i % 4]); p.px(ex - 1, ey - 1, W) } }
    // the pop: a ring of droplets and a flash
    const a = t - POP
    if (a > 0 && a < 0.06) { oval(p, bx, by, br + 4, br + 4, W); p.glow(bx, by, br * 1.5, WATER[5], 0.6) }
    if (a > 0 && a < 0.5) for (let i = 0; i < 18; i++) { const an = (i / 18) * TAU, v = R0 + a * 120, yy = by + Math.sin(an) * v + 160 * a * a; bead(p, bx + Math.cos(an) * v, yy, 1.4 * (1 - a * 1.5) + 0.4) }
    if (a > 0 && a < 0.4) for (let i = 0; i < 4; i++) { const an = i * TAU / 4 + 0.4; p.line(bx + Math.cos(an) * (br + 6), by + Math.sin(an) * (br + 6), bx + Math.cos(an) * (br + 12 + a * 30), by + Math.sin(an) * (br + 12 + a * 30), W, 1 - a / 0.4) }
    dust(p, FX, 0, t - LAND, { n: 8, seed: 4 }); impact(p, x.sw, FX, -2, t - LAND, { size: 0.5, n: 6, seed: 8 })
    if (t > LAND + 0.05 && t < 3.8) for (let i = 0; i < 3; i++) { const an = TAU * (t * 1.5 + i / 3), [hx2, hy2] = at(character(x.foeId), { ...REST, ...fp, x: FX }, 'head'); p.disc(hx2 + Math.cos(an) * 9, hy2 - 10 * kf + Math.sin(an) * 3, 1.5, C('#ffe066'), 1); p.px(hx2 + Math.cos(an) * 9, hy2 - 10 * kf + Math.sin(an) * 3, W) }
  },
}
const HUES2 = ['#bfe6ff', '#ffc0e8', '#c8ffd8', '#fff0a0'].map(C)

const FROST = ['#d8f4ff', '#9bdcff', '#ffffff'].map(C)
export const iceSpikes = {
  id: 'water/ice-spikes', name: 'Ice spikes', ...STAGE, duration: 3.4, scene: 'dungeon',
  desc: 'Gathers frost in a raised hand and slaps the floor: a line of ice spikes bursts up one after another toward a rival, the last one tossing them back, then the spikes crack and shatter.',
  tags: ['ice', 'frost', 'spikes', 'line', 'spell', 'knockback'],
  cast: { default: 'skeleton-mage', rigs: HUMANOID }, foe: { default: 'orc', alt: ['brawler', 'goblin-gunner', 'pirate'] },
  shake: t => (t > 0.98 && t < 1.1 ? 2 : t > 0.5 && t < 0.58 ? 1 : 0),
  draw(p, t, x) {
    const D = x.D, k = x.k, AX = -96, FX0 = 60, SL = 0.5, N = 7, HIT = SL + 0.06 * N, kf = kOf(x.foeId)
    const SPX = i => -74 + i * 15 + (i === N ? 4 : 0), SPT = i => SL + 0.06 * i, SPH = i => (i === N ? 44 : 14 + i * 5)
    const RAISE = { ...REST, nh: [8, -78], fh: [-8, -46], lean: -6, eyes: 'angry', mouth: 'grit' }, SLAP = { ...REST, nf: [12, 0], ff: [-10, 0], nh: [24, -6], fh: [-10, -30], lean: 30, crouch: 12, eyes: 'angry', mouth: 'open' }
    const pose = { ...track(t, [[0, idle(t, D)], [0.1, idle(t, D)], [0.42, RAISE], [SL, SLAP], [1.5, { ...SLAP, mouth: 'smile' }], [2.0, idle(t, D)], [3.4, idle(t, D)]]), x: AX, face: 1 }
    const [hx, hy] = at(x.spec, pose, 'nh')
    // the rival: launched by the last spike, lands, recovers, walks back
    const a = t - HIT, fly = seg(t, HIT, HIT + 0.45)
    let fx = FX0, fl = 0, fp = FOE_IDLE(t, D), ff = -1
    if (a > 0 && a < 0.45) { fx = lerp(FX0, 86, ease.outQuad(fly)); fl = Math.sin(fly * Math.PI) * 24; fp = { ...REST, lean: -30, crouch: 4, nf: [12, -10], ff: [2, -14], nh: [14, -66], fh: [-6, -70], eyes: 'hurt', mouth: 'open', flash: a < 0.06 ? 1 : 0 } }
    else if (a >= 0.45 && t < 2.4) { fx = 86; fp = track(t, [[HIT + 0.45, { ...REST, crouch: 12, lean: 12, nh: [12, -24], fh: [-6, -26], eyes: 'hurt', mouth: 'grit' }], [1.8, { ...REST, eyes: 'hurt', mouth: 'flat', nh: [4, -30], fh: [-6, -32] }], [2.4, FOE_IDLE(t, D)]]) }
    else if (t >= 2.4 && t < 3.2) { const u = seg(t, 2.4, 3.2); fx = lerp(86, FX0, ease.inOutQuad(u)); fp = { ...REST, ...stride((u * 2) % 1, false), mouth: 'flat', eyes: 'angry' } }
    x.shadow(AX, 0, 13 * k); x.shadow(fx, 0, 16 * kf, fl)
    // frost on the floor along the line
    const run = seg(t, SL, HIT), fade = 1 - sm(2.5, 3.2, t)
    if (t > SL && fade > 0) for (let xx = hx; xx < lerp(hx, SPX(N), run); xx += 1) if (hash(Math.round(xx), 4) < 0.6 * fade) p.px(xx, Math.round(hash(Math.round(xx), 6) * 2) - 1, FROST[Math.floor(hash(Math.round(xx), 8) * 3)])
    x.foe({ t: lt(t, x), ...fp, x: fx, lift: fl, face: ff })
    actor(p, x, pose)
    // frost motes gather at the raised hand
    const ch = sm(0.1, 0.45, t) * (1 - sm(SL, SL + 0.05, t))
    if (ch > 0) { for (let i = 0; i < 8; i++) { const R = rng(i + 2), u = (t * 2 + R.next()) % 1, an = R.next() * TAU + u * 4, r = 16 * (1 - u); sparkle(p, hx + Math.cos(an) * r, hy + Math.sin(an) * r, 1 + (i % 2), W, ICE[3], 0.5) } p.disc(hx, hy, 2.5 * ch, ICE[5], 1); p.glow(hx, hy, 16, ICE[3], 0.5 * ch) }
    impact(p, x.sw, hx, -1, t - SL, { size: 0.5, n: 6, seed: 3, ramp: ICE.slice().reverse() })
    // the spikes: burst up in turn (overshoot and settle), glint, crack, shatter
    for (let i = 0; i <= N; i++) {
      const g = t - SPT(i), brk = t - (2.15 + i * 0.04)
      if (g < 0) continue
      const h = SPH(i) * ease.outBack(clamp(g / 0.1)), w = 4 + i * 0.7 + (i === N ? 3 : 0), sx = SPX(i)
      if (brk < 0) { spike(p, sx - w * 0.9, h * 0.42, w * 0.5, -2, -1); spike(p, sx + w * 0.8, h * 0.3, w * 0.4, 2, -1); spike(p, sx, h, w, 3 + i * 0.4, ((t * 0.8 + i * 0.13) % 1.6)); if (brk > -0.25) p.polyline([[sx + 1, -h * 0.7], [sx - 1, -h * 0.5], [sx + 2, -h * 0.3]], ICE[6]); if (g < 0.12) { p.glow(sx, -h / 2, 18, ICE[4], 0.6); dust(p, sx, 0, g, { n: 4, seed: i, col: ['#ffffff', '#d8f4ff', '#9bdcff'] }) } }
      else { shards(p, sx, -SPH(i) / 2, brk, 6, 1, i * 9); if (brk < 0.06) p.glow(sx, -SPH(i) / 2, 20, ICE[5], 0.6); if (brk < 0.9) for (let j = 0; j < 3; j++) { const u = brk / 0.9; sparkle(p, sx + (j - 1) * 6 * (1 + u), -SPH(i) * 0.6 * (1 - u * 0.5) - j * 3, 2 * (1 - u), W, ICE[3], 0.6) } }
    }
    impact(p, x.sw, FX0 - 4, -40 * kf, a, { size: 0.9, n: 12, seed: 5, ramp: ICE.slice().reverse() })
    if (a > 0 && a < 0.5) for (let i = 0; i < 4; i++) { const u = a / 0.5; p.disc(FX0 + i * 6 - 10, -20 - u * 30 - i * 4, 2 + u * 4, ICE[5], 0.6 * (1 - u)) }
  },
}

// Skate blades under the feet of a pose.
function blades(p, x, pose, ax, ay, face, k) { for (const f of [pose.ff ?? [-7, 0], pose.nf ?? [7, 0]]) { const fx = ax + face * f[0] * k, fy = ay - (pose.lift ?? 0) + f[1]; p.line(fx - face * 1, fy + 1, fx + face * 6 * k, fy + 1, STEEL[4]); p.line(fx - face * 1, fy + 2, fx + face * 6 * k, fy + 2, STEEL[1]); p.px(fx + face * (6 * k + 1), fy, STEEL[4]) } }
export const iceSkate = {
  id: 'water/ice-skate', name: 'Ice skating', ...STAGE, duration: 5.6, scene: 'night',
  desc: 'Glides across a frozen pond in long strokes, spins on the spot, slips, lands flat on their back seeing stars, wobbles back up and skates home.',
  tags: ['ice', 'skate', 'spin', 'slip', 'fall', 'winter', 'comedy'],
  cast: { default: 'cat', rigs: HUMANOID },
  shake: t => (t > 2.86 && t < 2.98 ? 2 : 0),
  draw(p, t, x) {
    const D = x.D, k = x.k, X0 = -88, SP = 8, SLIP = 2.62, BUMP = 2.88
    // the pond: banded ice with moonlit streaks, snowbanks at the shores
    for (let yy = 0; yy < 22; yy++) p.rect(-132, yy, 264, 1, yy < 2 ? ICE[5] : yy < 6 ? ICE[4] : yy % 5 === 0 ? ICE[4] : ICE[3])
    for (let i = 0; i < 9; i++) { const sx = -120 + i * 29 + (i % 2) * 7, sy = 4 + (i % 3) * 5; p.rect(sx, sy, 8 + (i % 3) * 4, 1, ICE[6]); p.rect(sx + 3, sy + 1, 4, 1, ICE[5]) }
    for (const [cx, s] of [[-128, 1], [128, -1]]) prop(p, cx - 24, -16, 48, 40, g => { block(g, cx, 2, 20, 12, 2.4, (u, v) => s3(ramp(['#5a6a8a', '#8a9ab8', '#c8d4e8', '#eef4ff', '#ffffff']), 4.2 - u * s * 0.4 - v * 1.6)); block(g, cx + s * 14, 8, 10, 6, 2.4, (u, v) => s3(ramp(['#5a6a8a', '#8a9ab8', '#c8d4e8', '#eef4ff', '#ffffff']), 4 - v * 1.6)) })
    // where the skater is
    const GA = st => ({ ...REST, lean: 14, crouch: 4, nf: st ? [8, 0] : [-14, -7], ff: st ? [-14, -7] : [8, 0], nh: [24, -54], fh: [-24, -52], mouth: 'smile' })
    let ax, face = 1, pose, lift = 0
    if (t < 1.4) { const u = seg(t, 0, 1.4); ax = lerp(X0, SP, ease.inOutQuad(u)); pose = track((u * 3) % 1, [[0, GA(0)], [0.5, GA(1)], [1, GA(0)]]) }
    else if (t < 2.2) { const u = seg(t, 1.4, 2.2), ph = u * 4 * TAU * (0.6 + u * 0.4); ax = SP + 2 * Math.sin(ph); face = Math.cos(ph) >= 0 ? 1 : -1; pose = { ...REST, nh: [3, -84], fh: [-3, -82], nf: [2, 0], ff: [-3, -14], lean: 0, crouch: 1, eyes: 'closed', mouth: 'smile', tilt: 0 } }
    else if (t < SLIP) { const u = seg(t, 2.2, SLIP); ax = lerp(SP, 40, u); pose = { ...GA(0), eyes: 'happy', mouth: 'open' } }
    else if (t < BUMP) { const u = seg(t, SLIP, BUMP); ax = lerp(40, 52, u); lift = Math.sin(u * Math.PI) * 12; pose = track(u, [[0, { ...GA(0), eyes: 'open', mouth: 'o' }], [0.4, { ...REST, lean: -40, crouch: 6, nf: [22, -22], ff: [16, -16], nh: [18, -70], fh: [-20, -66], eyes: 'hurt', mouth: 'open' }], [1, { ...REST, lean: -70, crouch: 18, nf: [26, -14], ff: [22, -10], nh: [10, -40], fh: [-26, -24], eyes: 'hurt', mouth: 'open' }]]) }
    else if (t < 4.1) { ax = 52 + 4 * ease.outQuad(seg(t, BUMP, 3.1)); const FLAT = { ...REST, crouch: x.spec.skel.hip - 5, lean: -86, tilt: -40, nf: [30, -3], ff: [24, -1], nh: [-8, -12], fh: [-30, -6], eyes: 'hurt', mouth: 'open' }, wob = Math.sin(t * 34) * (t > 3.6 ? 1 : 0)
      pose = track(t, [[BUMP, FLAT], [3.45, { ...FLAT, eyes: 'closed', mouth: 'flat' }], [3.65, { ...REST, crouch: 14, lean: 22, nf: [10, 0], ff: [-8, 0], nh: [16, -20], fh: [4, -18], eyes: 'hurt', mouth: 'grit' }], [3.9, { ...REST, crouch: 5, lean: 6, nf: [9, 0], ff: [-9, 0], nh: [18, -50], fh: [-18, -54], eyes: 'open', mouth: 'grit' }], [4.1, { ...REST, nh: [16, -46], fh: [-18, -44] }]])
      if (wob) pose = { ...pose, lean: (pose.lean ?? 0) + wob * 6, nh: [pose.nh[0], pose.nh[1] + wob * 8], fh: [pose.fh[0], pose.fh[1] - wob * 8], nf: [pose.nf[0] + wob, 0] } }
    else { const u = seg(t, 4.1, 5.45); ax = lerp(56, X0, ease.inOutQuad(u)); face = t < 5.45 ? -1 : 1; pose = t < 5.45 ? track((u * 3) % 1, [[0, GA(0)], [0.5, GA(1)], [1, GA(0)]]) : GA(0); if (t > 5.3) pose = track(t, [[5.3, pose], [5.6, GA(0)]]) }
    // reflection on the ice, then the skater, blades, scratches and spray
    x.shadow(ax, 0, 12 * k, lift)
    for (let i = 0; i < 3; i++) p.rect(ax - 6 + i * 4, 3 + i, 4, 1, ICE[5])
    actor(p, x, { ...pose, x: ax, lift, face })
    if (t < SLIP + 0.1 || t > 4.0) blades(p, x, { ...pose, lift }, ax, 0, face, k)
    if (t > 1.4 && t < 2.2) { const u = seg(t, 1.4, 2.2); for (let i = 0; i < 10; i++) { const an = i / 10 * TAU + t * 20; p.px(SP + Math.cos(an) * (10 + u * 6), Math.sin(an) * 2 - 1, i % 2 ? W : ICE[5]) } for (let i = 0; i < 4; i++) { const R = rng(i + Math.floor(t * 12)); sparkle(p, SP + R.range(-14, 14), -R.range(2, 10), 1, W, ICE[4], 0.6) } }
    for (const [t0, sx, d] of [[1.32, SP, 1], [5.35, X0, -1]]) { const a = t - t0; if (a > 0 && a < 0.5) for (let i = 0; i < 8; i++) { const R = rng(i + t0 * 10), v = R.range(30, 80), an = R.range(0.3, 1.3); p.px(sx + d * Math.cos(an) * v * a + d * 6, Math.min(-1, -Math.sin(an) * v * a + 200 * a * a), i % 2 ? W : ICE[5]) } }
    // the bump: ice chips, a crack, stars circling the head
    const b = t - BUMP
    impact(p, x.sw, 50, -4, b, { size: 0.7, n: 8, seed: 2, ramp: ICE.slice().reverse() }); shards(p, 50, -2, b, 6, 0.6, 30)
    if (b > 0 && t < 4.2) { const c = 1 - sm(3.9, 4.2, t); p.polyline([[34, 2], [40, 4], [46, 3], [52, 6], [60, 4], [66, 7]], ICE[c > 0.5 ? 6 : 5]); p.line(46, 3, 44, 8, ICE[6]) }
    if (b > 0.05 && t < 3.7) { const [hx, hy] = at(x.spec, { ...pose, x: ax, face }, 'head'); for (let i = 0; i < 3; i++) { const an = TAU * (t * 1.6 + i / 3); p.disc(hx + Math.cos(an) * 10, hy - 4 + Math.sin(an) * 3, 1.5, C('#ffe066'), 1); p.px(hx + Math.cos(an) * 10, hy - 4 + Math.sin(an) * 3, W) } }
  },
}
