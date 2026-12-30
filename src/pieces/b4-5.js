// Batch 4, part 5: bees, a snowman, a boulder, cherry petals, a beanstalk, a robot on charge, a plasma blade,
// a lightning dash, a blown fuse and a star combo. Props go into stage grids with the cast's per-side outline;
// light from the top-left; soft light only as additive glow.
import { C, W, track, impact, dust, smear, pop, sm, seg, ease, clamp, lerp, TAU, P, rng, sparkle, flare } from './_fx.js'
import { Grid, spring } from '../vendor/pixelfx/critters-lib.js'
import { bolt, forks, mix } from '../vendor/pixelfx/index.js'
import { ramp, s3, block, ball, limb, capsule, outlineFn, INK } from '../cast/kit.js'
import { joints, POSE, drawCharacter } from '../cast/index.js'
import { stride } from './movement.js'

const STAGE = { size: [256, 160], origin: [128, 140], fps: 30, loop: true }
const TALL = { size: [256, 160], origin: [128, 150], fps: 30, loop: true }
const HUMANOID = ['S', 'M', 'L'], SM = ['S', 'M']
const REST = { nf: [7, 0], ff: [-7, 0], nh: [8, -38], fh: [-6, -40], lean: 0, crouch: 0, tilt: 0, lift: 0, eyes: 'open', mouth: 'smile' }
const WOOD = ramp(['#22120a', '#42240f', '#64381a', '#8a5226', '#b07434', '#d49a52'])
const IRON = ramp(['#121018', '#22202c', '#363442', '#52505f', '#767688', '#a6a8b8'])
const STEEL = ramp(['#0f121c', '#1f2433', '#353d52', '#556078', '#7f8ba3', '#b8c3d6', '#f2f6ff'])
const GOLD = ramp(['#5a2a10', '#a8601a', '#e8a01a', '#ffd23a', '#fff0a0', '#ffffff'])
const STONE = ramp(['#1a1622', '#2e2a3a', '#4a4658', '#686478', '#8e8aa0', '#b8b4c8'])
const LEAF = ramp(['#143a14', '#2a6a22', '#4a9a32', '#7ac84a', '#b8f07a'])
const HONEY = ramp(['#3a2006', '#7a4810', '#b8761a', '#e0a432', '#ffd060', '#fff0a8'])
const SNOW = ramp(['#2a3a6a', '#4a64a0', '#7a9acc', '#a8c4e8', '#d4e6f8', '#f4fbff'])
const PINK = ramp(['#5a1a3a', '#9a3a62', '#d86a92', '#f4a0bc', '#ffd0e0', '#fff0f6'])
const RUBBER = ramp(['#0e0c12', '#2a2834', '#4e4c5c', '#8a889a'])
const CORD = ramp(['#5a1a08', '#b8441a', '#f07a2a', '#ffb060'])
const ZAP = ['#ffffff', '#e0f6ff', '#9ad8ff', '#4a9aff', '#2a4ab8'].map(C)
const SMK = ['#1c1820', '#2c2832', '#433d4a', '#5e5666', '#7e7686'].map(C)
const SOFTOL = mix(INK, C('#6a5a7a'), 0.45)
const hash = (a, b = 0) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }

// ---------- helpers
// Secondary-motion clock (tails, capes) that repeats with the loop, and a whole number of breaths per loop.
const lt = x => 8 * Math.sin((TAU * x.t) / x.D)
const breath = (t, D) => Math.sin(t * TAU * Math.max(1, Math.round(6 * D / TAU)) / D)
// World position of a joint of the cast in a pose; and a world point back into pose units for a hand.
function at(x, pose, key, spec = x.spec) { const Q = { ...POSE, ...pose }, q = joints(spec, Q)[key]; return [Q.x + (Q.face < 0 ? -1 : 1) * q[0], Q.y - Q.lift + q[1]] }
const toPose = (x, ps, w) => [((w[0] - ps.x) * (ps.face < 0 ? -1 : 1)) / x.k, (w[1] + (ps.lift ?? 0)) / x.k - (ps.crouch ?? 0) * 0.3]
// The cast with its hands free of its own weapon and shield, for pieces where the thing in hand is this piece's prop.
function actor(p, x, pose) { const spec = { ...x.spec, weapon: null }; if (spec.id === 'frog-knight') spec.back = null; drawCharacter(p, spec, { t: lt(x), ...pose }) }
// A stage-wide grid: draw a prop into it, wrap it in the cast outline, put it down.
function prop(p, fn) { const g = new Grid(-132, -160, 264, 184); fn(g); g.outline(outlineFn(SOFTOL)); g.draw(p) }
// Solid smoke puff lit top-left.
function puff(p, x, y, r, R = SMK) { if (r < 0.8) return; p.circle(x, y, r, R[1]); p.circle(x - r * 0.2, y - r * 0.25, r * 0.74, R[2]); if (r > 2.5) p.circle(x - r * 0.38, y - r * 0.42, r * 0.36, R[3]) }
// Jagged double-lined bolt, reseeded every frame or two so it crackles.
function zap(p, x0, y0, x1, y1, seed, k = 1, w = 2, nf = 2) {
  const r = rng(seed), path = bolt(r, x0, y0, x1, y1, { jag: 0.22, depth: 5 })
  for (let i = 1; i < path.length; i++) { const [a, b] = [path[i - 1], path[i]]; p.line(a[0], a[1] + 1, b[0], b[1] + 1, ZAP[3]); if (w > 1) p.line(a[0] + 1, a[1], b[0] + 1, b[1], ZAP[2]); p.line(a[0], a[1], b[0], b[1], k > 0.5 ? W : ZAP[1]) }
  for (const f of forks(r, path, { count: nf, len: 12 })) for (let i = 1; i < f.length; i++) p.line(f[i - 1][0], f[i - 1][1], f[i][0], f[i][1], ZAP[2])
  p.glowLine(x0, y0, x1, y1, 14, ZAP[2], 0.5 * k)
}
// Big outlined text that drops in and holds.
function shout(p, s, x, y, age, life, col, ol, scale = 2) { if (age < 0 || age > life) return; const u = seg(age, 0, 0.18); p.text(s, x, y - 4 * (1 - ease.outBack(u)), col, { align: 'center', scale, outline: ol }) }

// ---------- nature
// A paper beehive hanging from a twig at (hx, py), tiers lit from the top-left; sw swings it about the twig.
function hive(g, hx, py, sw) {
  g.line(hx, py - 6, hx, py + 4, WOOD[2])
  for (const [dy, rx] of [[5, 5], [10, 9], [16, 11], [22, 11], [28, 8], [33, 4.5]]) ball(g, hx + Math.sin(sw) * dy, py + dy, rx, 3.9, HONEY, 4.7)
  const ex = hx + Math.sin(sw) * 22 - 1, ey = py + 22
  g.ellipse(ex, ey, 2.8, 2.1, C('#2a1404')); g.set(ex - 1, ey - 1, C('#120802'))
}
function branch(g, y) {
  limb(g, [136, y - 8], [-6, y], 3.6, 2.2, WOOD)
  for (const [lx, ly, r] of [[-6, y - 3, 4], [6, y - 5, 5], [44, y - 6, 5], [60, y - 9, 6], [92, y - 10, 5], [110, y - 13, 6], [128, y - 14, 5]]) ball(g, lx, ly, r, r * 0.6, LEAF)
}
const BEE = ['#ffe04a', '#ffb02c'].map(C)
function bee(p, x, y, f, dir = 1) {
  x = Math.round(x); y = Math.round(y)
  p.rect(x - 2, y - 1, 5, 3, INK); p.px(x - 1, y, BEE[0]); p.px(x + 1, y, BEE[1]); p.px(x - 1, y - 1, BEE[0]); p.px(x - 2 * dir, y, INK)
  if (f % 2) { p.px(x, y - 2, W); p.px(x - 1, y - 2, C('#bfe8ff')) } else { p.px(x - 1, y - 3, W); p.px(x + 1, y - 2, C('#bfe8ff')) }
}
// Where the runner is: off left, round the world, and back in from the right.
const beeRun = t => (t < 1.3 ? 0 : t < 2.5 ? lerp(0, -200, ease.inSine(seg(t, 1.3, 2.5))) : t < 3.1 ? -200 : t < 4.1 ? lerp(200, 0, ease.outSine(seg(t, 3.1, 4.1))) : 0)
export const beeSwarm = {
  id: 'nature/bee-swarm', name: 'Bee swarm', ...STAGE, duration: 5.4, scene: 'meadow',
  desc: 'Pokes a hanging beehive with a stick; a swarm boils out and chases it off-screen, around the world and back in, then the bees go home while it cowers.',
  tags: ['bees', 'swarm', 'beehive', 'chase', 'comedy', 'nature'],
  cast: { default: 'fox-courier', rigs: SM },
  draw(p, t, x) {
    const k = x.k, HX = 26, PY = -104, BURST = 1.12, f = Math.floor(t * 20)
    const sw = 0.22 * spring(t - 0.72, 1.6, 2.6) + 0.3 * spring(t - 1.0, 1.6, 2.2) + 0.12 * spring(t - 4.3, 1.4, 3)
    prop(p, g => { branch(g, PY - 2); hive(g, HX, PY, sw) })
    const home = [HX + Math.sin(sw) * 22 - 1, PY + 22]
    for (let i = 0; i < 3; i++) { const a = (TAU * (i + 2) * t) / x.D + i * 2.1; bee(p, home[0] + Math.cos(a) * (14 + i * 3), home[1] + Math.sin(a) * 6 - 4, f + i, Math.sin(a) > 0 ? -1 : 1) }
    const ax = beeRun(t), running = t > 1.3 && t < 4.1, face = t > 3.0 && t < 4.6 ? -1 : 1
    const IDLE = { ...REST, nh: [10, -40], lean: breath(t, x.D) }, POKE = { ...REST, nh: [17, -55], fh: [-4, -40], lean: 6, mouth: 'grit', look: [0.8, -0.8] }
    let ps
    if (t < 1.3) ps = track(t, [[0, IDLE], [0.45, IDLE], [0.62, { ...IDLE, nh: [6, -44], mouth: 'grit' }], [0.72, POKE], [0.86, { ...IDLE, nh: [8, -46] }], [1.0, POKE], [BURST, { ...POKE, eyes: 'open', mouth: 'o' }], [1.3, { ...POKE, mouth: 'o', lean: -8, crouch: 3 }]])
    else if (running) { const sp = t < 2.5 ? (t - 1.3) * 3.2 : (t - 3.1) * 3.4; ps = { ...REST, ...stride(sp % 1), eyes: 'hurt', mouth: 'open' } }
    else ps = track(t, [[4.1, { ...REST, crouch: 9, lean: 10, nh: [6, -58], fh: [-2, -60], eyes: 'closed', mouth: 'grit' }], [4.55, { ...REST, crouch: 9, lean: 10, nh: [6, -58], fh: [-2, -60], eyes: 'closed', mouth: 'grit' }], [4.85, { ...IDLE, eyes: 'happy', mouth: 'smile' }], [5.4, IDLE]])
    Object.assign(ps, { x: ax, face, t: lt(x) })
    x.shadow(ax, 0, 13 * k)
    const hand = at(x, ps, 'nh'), sa = running ? (face > 0 ? -0.9 : -Math.PI + 0.9) : Math.atan2(home[1] + 11 - hand[1], home[0] - hand[0])
    prop(p, g => limb(g, [hand[0] - Math.cos(sa) * 4, hand[1] - Math.sin(sa) * 4], [hand[0] + Math.cos(sa) * 22, hand[1] + Math.sin(sa) * 22], 1.3, 1, WOOD))
    actor(p, x, ps)
    for (const pt of [0.72, 1.0]) if (t > pt && t < pt + 0.08) { const tip = [hand[0] + Math.cos(sa) * 22, hand[1] + Math.sin(sa) * 22]; sparkle(p, tip[0], tip[1], 3, W, HONEY[4]) }
    // the swarm: boils out of the hole, trails the runner with a lag each, then streams home
    for (let i = 0; i < 30; i++) {
      const lag = 0.08 + i * 0.011, w = sm(BURST + i * 0.012, BURST + 0.3 + i * 0.012, t) * (1 - sm(4.05 + i * 0.015, 4.6 + i * 0.015, t))
      if (w < 0.02) continue
      const a = t * (7 + hash(i, 1) * 4) + i * 2.3, r = 6 + hash(i, 2) * 16, tx = beeRun(t - lag)
      const cx = tx + Math.cos(a) * r + (tx === 0 ? 0 : 6), cy = -46 * k - 6 + Math.sin(a * 1.3) * r * 0.6
      const hx = home[0] + Math.cos(a) * 3, hy = home[1] + Math.sin(a) * 2
      bee(p, lerp(hx, cx, w), lerp(hy, cy, w), f + i, Math.cos(a) > 0 ? 1 : -1)
    }
    if (t > BURST && t < 3.9) { const cx = beeRun(t - 0.3); p.glow(cx, -46 * k, 26, C('#ffd060'), 0.12) }
    pop(p, '!', hand[0] - 8, -64 * k - 6, t - BURST, C('#ffe066'))
    if (t > 1.75 && t < 2.3) pop(p, 'OW!', Math.max(-112, ax + 10), -70 * k, t - 1.75, C('#ff8a6a'))
    if (t > BURST && t < 3.9) { const bx = beeRun(t - 0.25); if (bx > -150 && bx < 150) p.text('BZZZ', bx, -84 * k - 6 + Math.sin(t * 12) * 2, C('#ffe066'), { align: 'center', outline: INK }) }
  },
}

// Snow: a crusted layer over the floor with lit drifts, and loop-safe flakes.
function snowField(p, t, D) {
  for (let y = 0; y < 24; y += 4) p.rect(-132, y, 264, 4, SNOW[Math.max(1, 3 - (y >> 3))])
  for (let i = 0; i < 40; i++) p.px(-132 + hash(i, 4) * 264, 3 + hash(i, 5) * 18, SNOW[4])
  for (let x = -132; x < 132; x++) { const h = 3 + Math.round(1.5 * Math.sin(x * 0.07) + hash(x >> 2, 3)); p.rect(x, -h, 1, h + 2, SNOW[4]); p.px(x, -h, SNOW[5]); p.px(x, 1, SNOW[3]) }
  for (const [dx, r] of [[-110, 12], [96, 16], [122, 10]]) { p.ellipse(dx, -2, r + 1, r * 0.5 + 1, SNOW[2]); p.ellipse(dx, -2, r, r * 0.5, SNOW[4]); p.ellipse(dx - r * 0.3, -2 - r * 0.15, r * 0.6, r * 0.25, SNOW[5]) }
  for (let i = 0; i < 34; i++) { const n = 1 + (i % 3), u = ((t / D) * n + hash(i, 7)) % 1, y = -150 + u * 152, xx = ((hash(i, 8) * 264 + u * 40 * n + Math.sin(u * TAU * 3 + i) * 3) % 264) - 132; p.px(xx, y, i % 4 ? SNOW[4] : W) }
}
// A rolled snowball: lit drum with clumps turning with it.
function snowball(g, cx, cy, r, a = 0) {
  if (r < 0.8) return
  ball(g, cx, cy, r, r, SNOW, 5.2)
  for (let j = 0; j < 5; j++) { const an = a + j * 1.26, rr = r * (0.45 + 0.1 * (j % 2)), px = cx + Math.cos(an) * rr, py = cy + Math.sin(an) * rr; if (r > 4) { g.set(px, py, SNOW[2]); g.set(px + 1, py, SNOW[3]) } }
}
export const snowmanBuild = {
  id: 'nature/snowman-build', name: 'Snowman build', ...STAGE, duration: 6.6, scene: 'night',
  desc: 'Rolls a snowball that grows as it goes, packs and lifts a head on top, presses in coal eyes and a carrot nose; the snowman winks, then crumbles at a friendly pat.',
  tags: ['snow', 'snowman', 'winter', 'build', 'wink', 'nature'],
  cast: { default: 'fox-courier', rigs: SM },
  draw(p, t, x) {
    const k = x.k, f = Math.floor(t * 15)
    snowField(p, t, x.D)
    // the base: scooped, rolled right and growing, then it stands; it slumps into a mound at the pat
    const ru = seg(t, 0.35, 1.8), rb = t < 0.35 ? 4 * sm(0.05, 0.35, t) : 4 + 14 * ease.outSine(ru), bx = lerp(-66, 0, ease.inOutSine(ru)), ba = (bx + 66) / 8
    const PAT = 5.05, cu = sm(PAT, PAT + 0.25, t), gone = sm(PAT + 0.4, 6.4, t)
    const HR = 11, HY0 = -2 * rb - HR + 3
    // the head: packed in the hands, lifted overhead, set on top
    const pack = sm(2.05, 2.7, t), lift = seg(t, 2.75, 3.15)
    const IDLE = { ...REST, nh: [10, -34], fh: [-6, -36] }
    let ax, ps
    if (t < 0.35) { ax = bx - rb - 9 * k; ps = { ...REST, crouch: 12, lean: 24, nh: [14, -8], fh: [10, -6], eyes: 'happy', mouth: 'smile' } }
    else if (t < 1.8) { ax = bx - rb - 11 * k; const s = stride((ru * 3.5) % 1, false); ps = { ...REST, nf: [s.nf[0] - 6, s.nf[1]], ff: [s.ff[0] - 8, s.ff[1]], crouch: 9, lean: 34, mouth: 'grit', eyes: 'happy' }; const w = { ...ps, x: ax, face: 1 }; ps.nh = toPose(x, w, [bx - rb + 2, -rb - 2]); ps.fh = toPose(x, w, [bx - rb + 1, -rb + 3]) }
    else { ax = lerp(-16 - 9 * k, -24 - 11 * k, sm(1.8, 2.05, t)); ps = { ...IDLE } }
    const HOLD = { ...REST, nh: [15, -34], fh: [12, -36], mouth: 'smile', eyes: 'happy' }
    if (t > 2.0 && t < 3.2) { const tap = Math.abs(Math.sin((t - 2.05) * 18)) * 3 * (t < 2.75 ? 1 : 0); ps = { ...HOLD, nh: [16 + tap, -32], fh: [11 - tap, -34], lean: 2 } }
    // where the head ball sits: in front of the chest, then along an arc up onto the base
    const chestBall = [ax + 15 * k, -34 * k + 3 - HR * 0.2], top = [0, HY0]
    let hb = null
    if (t > 2.05 && t < 2.75) hb = chestBall
    else if (t >= 2.75 && t < 3.15) { const e = ease.inOutSine(lift); hb = [lerp(chestBall[0], top[0], e), lerp(chestBall[1], top[1], e) - Math.sin(lift * Math.PI) * 22]; ax = lerp(-24 - 11 * k, -14 - 9 * k, e) }
    else if (t >= 3.15) hb = top
    const hr = t < 2.75 ? lerp(2, HR, pack) : HR
    if (t >= 2.75 && t < 3.45) { const w = { ...REST, x: ax, face: 1, lean: 6 }; ps = { ...REST, lean: 6, mouth: 'open', eyes: 'happy', crouch: t > 3.15 ? 3 * (1 - seg(t, 3.15, 3.45)) : 0 }; if (t < 3.2) { ps.nh = toPose(x, w, [hb[0] - hr + 1, hb[1] + 2]); ps.fh = toPose(x, w, [hb[0] - hr + 3, hb[1] - 3]) } }
    if (t >= 3.15 && t < 3.45) ax = lerp(-14 - 9 * k, -18 - 9 * k, sm(3.2, 3.45, t))
    if (t >= 3.45) ax = lerp(-18 - 9 * k, -26 - 12 * k, sm(4.22, 4.42, t))
    // dressing: two taps for the eyes, then the carrot from behind the back
    const eyesOn = t > 3.68, noseOn = t > 4.18
    if (t >= 3.45 && t < 4.4) { const w = { ...REST, x: ax, face: 1 }, E = [top[0] - 5, top[1] - 2]; const reach = t < 3.85 ? sm(3.45, 3.58, t) * (1 - sm(3.75, 3.85, t)) : sm(3.95, 4.15, t) * (1 - sm(4.25, 4.4, t)); const tap = t < 3.85 ? Math.max(0, Math.sin((t - 3.55) * 30)) * 2 : 0; ps = { ...REST, lean: 4 + reach * 6, mouth: 'smile', nh: [lerp(10, toPose(x, w, [E[0] - 2 - tap, E[1]])[0], reach), lerp(-36, toPose(x, w, E)[1], reach)], fh: t > 3.85 && t < 3.97 ? [-14, -30] : [-6, -38] } }
    // the wink, a startled hop, a laugh, the pat that brings it down, and the walk back
    if (t >= 4.4 && t < PAT) ps = track(t, [[4.4, { ...REST }], [4.62, { ...REST }], [4.7, { ...REST, lift: 6, lean: -10, mouth: 'o', eyes: 'open', nh: [4, -50], fh: [-8, -48] }], [4.82, { ...REST, crouch: 3 }], [4.95, { ...REST, eyes: 'happy', mouth: 'open', nh: [10, -30] }]])
    if (t >= PAT && t < 5.6) { const w = { ...REST, x: ax, face: 1 }; ps = track(t, [[PAT - 0.05, { ...REST, eyes: 'happy', mouth: 'open', nh: toPose(x, w, [-rb - 1, -rb]) }], [PAT + 0.15, { ...REST, eyes: 'open', mouth: 'o', nh: [10, -36] }], [5.6, { ...REST, eyes: 'happy', mouth: 'smile', nh: [8, -36], fh: [-4, -44] }]]) }
    let face = 1
    if (t >= 5.6) { const u = seg(t, 5.6, 6.3); ax = lerp(-26 - 12 * k, -66 - 9 * k, ease.inOutSine(u)); face = t < 6.3 ? -1 : 1; ps = t < 6.3 ? { ...REST, ...(u < 1 ? stride((u * 2.5) % 1, false) : {}), mouth: 'smile' } : track(t, [[6.3, REST], [6.6, { ...REST, crouch: 12, lean: 24, nh: [14, -8], fh: [10, -6], eyes: 'happy', mouth: 'smile' }]]) }
    Object.assign(ps, { x: ax, face, lift: ps.lift ?? 0, t: lt(x) })
    // the snowman, or the mound it leaves
    const mound = cu > 0
    prop(p, g => {
      if (!mound) { snowball(g, bx, -rb + 1, rb, ba); if (hb && t >= 3.15) snowball(g, hb[0], hb[1], HR, 0.6) }
      else { const mr = (rb + 6) * (1 - gone), mh = lerp(2 * rb, 6, ease.outCubic(cu)) * (1 - gone); if (mr > 1 && mh > 0.8) block(g, 0, -mh / 2 + 1, mr, mh / 2 + 0.5, 2.2, (u, v) => s3(SNOW, 5.2 - u * 0.8 - v * 1.4)) }
    })
    if (!mound && hb && t >= 3.15) {
      const hx = hb[0], hy = hb[1], wink = t > 4.4 && t < 4.72
      if (eyesOn) { p.rect(hx - 6, hy - 3, 2, 2, INK); if (wink) { p.px(hx - 3, hy - 3, INK); p.px(hx - 2, hy - 4, INK); p.px(hx - 1, hy - 3, INK) } else p.rect(hx - 2, hy - 4, 2, 2, INK); for (let i = 0; i < 4; i++) p.px(hx - 6 + i * 2, hy + 3 + (i === 0 || i === 3 ? -1 : 0), INK) }
      if (noseOn) { p.poly([[hx - 3, hy - 1], [hx - 3, hy + 2], [hx - 13, hy + 1]], INK); p.poly([[hx - 3, hy], [hx - 3, hy + 1.5], [hx - 11, hy + 1]], C('#ff8a2a')); p.px(hx - 5, hy, C('#ffc070')) }
      for (let i = 0; i < 3; i++) p.rect(bx - 6 + 1, -2 * rb + 6 + i * 6, 2, 2, INK)
      if (t > 4.4 && t < 4.75) sparkle(p, hx - 1, hy - 8, 3, W, C('#9ad8ff'))
    }
    if (t >= 2.05 && t < 3.15 && hb) prop(p, g => snowball(g, hb[0], hb[1], hr, t * 2))
    x.shadow(ax, 0, 13 * k, ps.lift)
    actor(p, x, ps)
    if (t >= 3.8 && t < 4.2) { const h = at(x, ps, 'nh'); p.line(h[0] - 1, h[1] + 1, h[0] - 8, h[1], INK); p.line(h[0] - 1, h[1], h[0] - 7, h[1], C('#ff8a2a')) }
    for (let i = 0; i < 10; i++) { const a = t - PAT - 0.05, R = rng(40 + i); if (a > 0 && a < 0.6) { const vx = R.range(-60, 60), vy = R.range(-120, -40), qx = vx * a, qy = Math.min(-1, -20 + vy * a + 260 * a * a); p.disc(qx, qy, 2.2 * (1 - a / 0.6) + 0.6, SNOW[5]) } }
    dust(p, 0, -2 * rb + 2, t - 3.15, { n: 6, seed: 8, col: ['#ffffff', '#d4e6f8', '#a8c4e8'] })
    dust(p, 0, 0, t - PAT - 0.1, { n: 10, size: 1.3, seed: 9, col: ['#ffffff', '#d4e6f8', '#a8c4e8'] })
    if (t > 0.4 && t < 1.8) dust(p, bx + rb, 0, ((t - 0.4) % 0.3), { n: 3, dir: 1, size: 0.6, seed: f, col: ['#ffffff', '#d4e6f8', '#a8c4e8'] })
    shout(p, 'PLOF!', 0, -48, t - PAT - 0.12, 0.7, C('#e0f6ff'), C('#1a2a6a'))
  },
}

// A boulder: a big lit stone drum with cracks and moss turning as it rolls.
const SAND = ramp(['#22140c', '#3e2818', '#5e4028', '#80603c', '#a68254', '#cca878', '#ecd2a4'])
function boulder(g, cx, cy, r, a) {
  ball(g, cx, cy, r, r, SAND, 5.6, 1.9)
  for (let j = 0; j < 7; j++) { const an = a + j * 0.9, d = r * (0.3 + 0.5 * hash(j, 2)), px = cx + Math.cos(an) * d, py = cy + Math.sin(an) * d; for (let q = 0; q < 7; q++) { const qa = an + 1.6 + Math.sin(q + j) * 0.5, X = px + Math.cos(qa) * q, Y = py + Math.sin(qa) * q, lit = -(X - cx) * 0.7 - (Y - cy); g.set(X, Y, SAND[lit > 0 ? 2 : 1]); if (lit > 0) g.set(X, Y - 1, SAND[5]) } }
  for (let j = 0; j < 3; j++) { const an = a + j * 2.1 + 0.5, px = cx + Math.cos(an) * r * 0.7, py = cy + Math.sin(an) * r * 0.7; g.ellipse(px, py, 3, 2, s3(LEAF, 2 - Math.sin(an))) }
}
const BX = t => lerp(-170, 210, (t - 0.6) / 2.05)
export const boulderEscape = {
  id: 'nature/boulder-escape', name: 'Boulder escape', ...STAGE, duration: 3.8, scene: 'dungeon',
  desc: 'A rumble and falling grit, then a huge boulder rolls in; it sprints, dives into a wall niche and the boulder thunders past, then steps out wiping its brow.',
  tags: ['boulder', 'escape', 'run', 'dive', 'trap', 'adventure'],
  cast: { default: 'pirate', rigs: SM },
  shake: t => { const b = BX(t); return t > 0.25 && t < 0.6 ? 0.6 : b > -170 && b < 170 ? 1.5 : 0 },
  draw(p, t, x) {
    const k = x.k, NX = 72, R = 34, bx = BX(t), f = Math.floor(t * 15)
    // the niche in the back wall: dark recess, stone jambs and lintel
    prop(p, g => {
      g.shade(NX - 16, -66, NX + 16, -1, (qx, qy) => s3(STONE, 0.4 + Math.max(0, (qy + 66) / 66) * 0.6 - (qx > NX + 10 ? 0.5 : 0)) || STONE[0])
      for (const jx of [NX - 20, NX + 16]) block(g, jx + 2, -34, 3.5, 34, 6, (u, v) => s3(STONE, 4.2 - u * 0.9 - v * 0.5 - (Math.floor(v * 6 + 3) % 2 ? 0.4 : 0)))
      block(g, NX, -70, 23, 4.5, 6, (u, v) => s3(STONE, 4.6 - u * 0.6 - v * 1.2))
    })
    for (let i = 0; i < 6; i++) { const a = (t - 0.3 - i * 0.05) % 3.8, R2 = rng(90 + i), gx = R2.range(-110, 110); if (a > 0 && a < 0.7 && t < 1.6) { const gy = -150 + 330 * a * a; if (gy < -1) p.rect(gx, gy, 1 + (i % 2), 2, STONE[3]) } }
    // the runner: listens, looks back, sprints, dives into the niche, hides, steps out, walks back
    const IDLE = { ...REST, lean: breath(t, x.D), mouth: 'smile' }
    let ax, ps, face = 1, lift = 0, inNiche = false
    if (t < 0.85) { ax = -24; ps = track(t, [[0, IDLE], [0.3, IDLE], [0.5, { ...IDLE, eyes: 'open', mouth: 'flat', look: [-1, -0.4], tilt: -6 }], [0.7, { ...IDLE, mouth: 'o', look: [1, 0], crouch: 4, lean: -8, nh: [4, -48], fh: [-2, -46] }], [0.85, { ...IDLE, mouth: 'o', crouch: 6, lean: 10 }]]); face = t > 0.55 && t < 0.75 ? -1 : 1 }
    else if (t < 1.3) { const u = seg(t, 0.85, 1.3); ax = lerp(-24, 46, ease.inQuad(u) * 0.4 + u * 0.6); ps = { ...REST, ...stride((u * 2.2) % 1), eyes: 'hurt', mouth: 'open' } }
    else if (t < 1.52) { const u = seg(t, 1.3, 1.52); ax = lerp(46, NX + 2, ease.outQuad(u)); lift = Math.sin(u * Math.PI) * 10; ps = { ...REST, lean: 40 * (1 - u) + 10, crouch: 4, nh: [22, -40], fh: [18, -44], nf: [-6, -6], ff: [-14, -10], mouth: 'open', eyes: 'closed' } }
    else if (t < 2.55) { inNiche = true; ax = NX + 2; face = -1; ps = track(t, [[1.52, { ...REST, crouch: 10, lean: -4, nh: [2, -50], fh: [-4, -52], eyes: 'closed', mouth: 'grit' }], [2.1, { ...REST, crouch: 10, lean: -4, nh: [2, -50], fh: [-4, -52], eyes: 'closed', mouth: 'grit' }], [2.3, { ...REST, crouch: 4, eyes: 'open', mouth: 'o', look: [-1, 0] }], [2.55, { ...REST, eyes: 'open', mouth: 'flat', look: [-1, 0] }]]) }
    else if (t < 2.95) { const u = seg(t, 2.55, 2.95); ax = lerp(NX + 2, 52, ease.inOutSine(u)); face = 1; ps = { ...REST, nh: toPose(x, { ...REST, x: ax, face: 1 }, [ax + 4 * k, -50 * k]), eyes: 'happy', mouth: 'open', tilt: 6 } }
    else { const u = seg(t, 2.95, 3.7); ax = lerp(52, -24, ease.inOutSine(u)); face = t < 3.7 ? -1 : 1; ps = { ...REST, ...(u < 1 ? stride((u * 2.5) % 1, false) : {}), mouth: 'smile' } }
    Object.assign(ps, { x: ax, face, lift, t: lt(x) })
    x.shadow(ax, 0, 13 * k, lift)
    actor(p, x, ps)
    if (t > 2.6 && t < 2.95) { const h = at(x, ps, 'head'); for (let j = 0; j < 2; j++) { const u = ((t - 2.6) * 3 + j * 0.5) % 1; p.px(h[0] + 8 + j * 3, h[1] - 2 + u * 10, C('#9ad8ff')) } }
    // the boulder, with its grit trail and flung pebbles
    if (bx > -175 && bx < 205) {
      x.shadow(bx, 0, R * 0.9)
      for (let i = 0; i < 8; i++) { const a = ((t * 3 + i / 8) % 1), qx = bx - R * 0.5 - a * 46, qy = -2 - a * 14 - Math.sin(a * 3) * 4; puff(p, qx, qy - a * 10 * (i % 3), 6 * (1 - a) + 1.5, ['#2a2420', '#4a4038', '#6e6254', '#928474'].map(C)) }
      prop(p, g => boulder(g, bx, -R, R, bx / R))
      for (let i = 0; i < 6; i++) { const a = ((t * 2.4 + i / 6) % 1), R2 = rng(f + i * 13); p.rect(bx - R * 0.3 - a * 30 + R2.range(-4, 4), -1 - Math.sin(a * Math.PI) * 18, 2, 2, STONE[3]) }
      if (Math.abs(bx - ax) < 60) p.text('RUMBLE', bx, -R * 2 - 14 + Math.sin(t * 40), C('#d8d0c0'), { align: 'center', outline: INK })
    }
    if (inNiche && Math.abs(bx - NX) < 40) for (let j = 0; j < 3; j++) { const R2 = rng(f * 3 + j); x.sw.add(P.SPARK, NX - 20, R2.range(-60, -6), R2.range(-90, -20), R2.range(-80, 20), R2.range(0, 0.1), 0.3, 0, 1) }
    dust(p, NX - 4, 0, t - 1.52, { n: 7, seed: 4 })
    shout(p, '!!', -24, -84 * k - 6, t - 0.62, 0.35, C('#ffe066'), INK)
  },
}

// A cherry tree: trunk, two boughs, a pink canopy of lit clusters; gust bends the crown.
function cherry(g, x0, bend) {
  limb(g, [x0, 0], [x0 - 2 + bend * 0.3, -46], 5, 3.6, WOOD)
  limb(g, [x0 - 1, -34], [x0 - 22 + bend, -58], 2.6, 1.6, WOOD); limb(g, [x0 + 1, -40], [x0 + 20 + bend, -62], 2.4, 1.4, WOOD)
  for (const [dx, dy, r] of [[-24, -62, 12], [-8, -72, 15], [12, -70, 14], [24, -60, 11], [0, -56, 12], [-14, -54, 9], [16, -52, 9]]) ball(g, x0 + dx + bend * (1 - (dy + 50) / 30) * 0.7, dy, r, r * 0.78, PINK, 4.8)
}
function petal(p, x, y, s, i) { const c = i % 3 ? PINK[3] : PINK[4]; x = Math.round(x); y = Math.round(y); if (s > 0.3) { p.px(x, y, PINK[5]); p.px(x + 1, y, c); p.px(x, y + 1, c); p.px(x + 1, y + 1, PINK[2]); p.px(x + 2, y + 1, PINK[1]) } else if (s < -0.3) { p.px(x, y, c); p.px(x, y + 1, PINK[2]); p.px(x + 1, y + 1, PINK[1]) } else { p.px(x, y, PINK[2]); p.px(x + 1, y, PINK[1]) } }
export const petalStorm = {
  id: 'nature/petal-storm', name: 'Petal storm', ...STAGE, duration: 4.6, scene: 'meadow',
  desc: 'A gust strips a cherry tree and the petals stream over and spiral round the character, who spins with arms out as the spiral climbs and bursts away into the sky.',
  tags: ['petals', 'cherry', 'blossom', 'wind', 'spiral', 'nature'],
  cast: { default: 'elf-archer', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, TX = 92, ax = -34, CY = -24 * k, gust = sm(0.45, 0.9, t) * (1 - sm(3.2, 3.9, t))
    const bend = -6 * gust + Math.sin(t * 9) * 1.5 * gust
    prop(p, g => cherry(g, TX, bend))
    for (let i = 0; i < 18; i++) { const R = rng(300 + i), y0 = -6, u = ((t / x.D) * (1 + (i % 2)) + R.next()) % 1; if (gust < 0.1 || i < 6) { const yy = lerp(-64, 0, u), xx = TX + R.range(-30, 30) + Math.sin(u * TAU * 2 + i) * 5; if (yy < -2 && i < 6) petal(p, xx, yy, Math.sin(u * 20 + i), i) } void y0 }
    if (gust > 0.05) for (let i = 0; i < 12; i++) { const R = rng(700 + i), u = ((t * 1.6 + R.next()) % 1), xx = lerp(130, -130, u), yy = R.range(-110, -10); if (gust > 0.4) p.line(xx, yy, xx + 8 + R.range(0, 10), yy, C(i % 2 ? '#e8f4ff' : '#c4e4f8')) }
    // each petal: torn off, streamed across, spiralled round the body and up, then flung off
    const N = 150, spir = (i, tt, a0) => { const v = clamp((tt - 1.4) / 1.8), an = a0 + tt * (7 + (i % 5) * 0.4), rr = (36 - 10 * v) * k + (i % 4) * 2; return [ax + Math.cos(an) * rr, CY + 22 - (i % 10) * 5.5 * k - v * 40 * k + Math.sin(an) * 4, Math.sin(an)] }
    const pts = []
    for (let i = 0; i < N; i++) {
      const R = rng(900 + i), born = 0.5 + (i / N) * 0.9, rel = 2.95 + R.range(0, 0.45), a0 = R.next() * TAU
      if (t < born) continue
      const S = [TX + R.range(-24, 24), R.range(-76, -50)], age = t - born
      let q
      if (age < 0.7) { const s2 = spir(i, t, a0), u = ease.inOutSine(age / 0.7); q = [lerp(S[0], s2[0], u), lerp(S[1], s2[1], u) - Math.sin(u * Math.PI) * 16, s2[2]] }
      else if (t < rel) q = spir(i, t, a0)
      else { const s2 = spir(i, rel, a0), e = t - rel, dx = s2[0] - ax; q = [s2[0] + dx * e * 4 - 40 * e, s2[1] - 120 * e - 30 * e * e, s2[2]] }
      if (q[1] > -2 || q[1] < -165 || Math.abs(q[0]) > 134) continue
      pts.push([q[0], q[1], q[2], i])
    }
    for (const q of pts) if (q[2] <= 0) petal(p, q[0], q[1], Math.sin(t * 13 + q[3]), q[3])
    const vk = sm(1.3, 1.7, t) * (1 - sm(2.85, 3.05, t)), ribbon = front => { if (vk <= 0) return; for (let r = 0; r < 4; r++) { const v = r / 4, rr = (30 - 12 * v) * k + 4, cy = CY + 6 - v * 62 * k; for (let q = 0; q < 40; q++) { const an = t * 8 + r * 1.7 + q * 0.07, sn = Math.sin(an); if ((sn > 0) !== front || q > 40 * vk) continue; p.px(ax + Math.cos(an) * rr, cy + sn * 4 - q * 0.15, q > 30 ? PINK[4] : PINK[3]) } } }
    ribbon(false)
    // the dancer: looks up at the gust, spins with arms out inside the spiral, throws arms up as it bursts
    const OUT = { ...REST, nh: [16, -46], fh: [-14, -46], eyes: 'happy', mouth: 'open' }
    const ps = track(t, [[0, { ...REST, lean: breath(t, x.D) }], [0.5, REST], [0.8, { ...REST, look: [1, -0.6], mouth: 'o', tilt: -4 }], [1.3, { ...REST, look: [1, -0.6], mouth: 'o' }], [1.55, OUT], [2.85, { ...OUT, lean: -4 }], [3.0, { ...OUT, crouch: 6, nh: [6, -30], fh: [-4, -30] }], [3.15, { ...REST, nh: [10, -76], fh: [-4, -78], eyes: 'happy', mouth: 'open', lean: -6 }], [3.7, { ...REST, nh: [10, -76], fh: [-4, -78], eyes: 'happy', mouth: 'open' }], [4.2, REST], [4.6, { ...REST, lean: breath(t, x.D) }]])
    const spin = t > 1.55 && t < 2.95 ? Math.floor((t - 1.55) * 4) % 2 : 0, hop = t > 3.05 && t < 3.4 ? Math.sin(seg(t, 3.05, 3.4) * Math.PI) * 8 : 0
    Object.assign(ps, { x: ax, face: spin ? -1 : 1, lift: hop, t: lt(x) })
    x.shadow(ax, 0, 13 * k, hop)
    actor(p, x, ps)
    for (const q of pts) if (q[2] > 0) petal(p, q[0], q[1], Math.sin(t * 13 + q[3]), q[3])
    ribbon(true)
    if (t > 1.6 && t < 3.0) p.glow(ax, CY - 20, 40, PINK[4], 0.12)
    if (t > 2.95 && t < 3.3) { flare(p, ax, -70 * k, 10 * (1 - seg(t, 2.95, 3.3)), 1, ['#ffffff', '#ffd0e0', '#f4a0bc']); p.glow(ax, -60 * k, 40, PINK[4], 0.4 * (1 - seg(t, 2.95, 3.3))) }
  },
}

// A beanstalk h px tall at x0: a swaying vine with leaves that unfurl as the tip passes them.
const stalkX = (x0, y, t, D) => x0 + Math.sin(y * 0.045 + (TAU * t) / D) * 4 * Math.min(1, -y / 40)
function beanstalk(g, x0, h, t, D) {
  if (h < 1) return
  const pts = []; for (let y = 0; y >= -h; y -= 3) pts.push([stalkX(x0, y, t, D), y])
  g.tube(pts, u => lerp(5, 2, u), (u, d) => s3(LEAF, 3.8 - d * 2.4))
  for (let y = -2; y > -h + 4; y -= 1) { const sx = stalkX(x0, y, t, D), r = lerp(5, 2, -y / Math.max(1, h)) - 1, ph = Math.sin(y * 0.35); if (ph > 0.7) g.set(sx + ph * r - 1, y, LEAF[1]) }
  for (let j = 1; j * 16 < h; j++) { const y = -j * 16, side = j % 2 ? 1 : -1, grow = clamp((h + y) / 24), sx = stalkX(x0, y, t, D); if (grow > 0.05) { const lx = sx + side * 6 * grow, ly = y - 2 * grow; g.line(sx, y, lx, ly, LEAF[1]); ball(g, lx + side * 3 * grow, ly, 7 * grow + 0.6, 3.2 * grow + 0.6, LEAF); g.line(lx - side * 2 * grow, ly, lx + side * 8 * grow, ly, LEAF[1]) } }
  const tx = stalkX(x0, -h, t, D); for (let q = 0; q < 8; q++) { const a = q * 0.8 + t * 3; g.set(tx + Math.cos(a) * q * 0.6, -h - q * 0.6 + Math.sin(a) * 1.5, LEAF[3]) }
}
function cloudBank(p, t, D) {
  const pf = []; for (let i = 0; i < 12; i++) pf.push([-140 + i * 25 + Math.sin(TAU * t / D + i) * 2, -150 + (i % 3) * 3, 13 + (i * 5) % 6])
  for (const [cx, cy, r] of pf) p.circle(cx, cy + 3, r + 1, C('#8aa8d0'))
  for (const [cx, cy, r] of pf) p.circle(cx, cy + 1, r, C('#c8dcf0'))
  for (const [cx, cy, r] of pf) p.circle(cx - r * 0.25, cy - r * 0.2, r * 0.75, C('#f0f6ff'))
  for (const [cx, cy, r] of pf) p.circle(cx - r * 0.4, cy - r * 0.45, r * 0.35, W)
}
export const beanstalkClimb = {
  id: 'nature/beanstalk-climb', name: 'Beanstalk climb', ...TALL, duration: 6.6, scene: 'meadow',
  desc: 'Plants a bean, a beanstalk shoots up into the clouds, climbs it hand over hand until it vanishes into them, slides back down, and the stalk sinks back and spits out the bean.',
  tags: ['beanstalk', 'climb', 'plant', 'grow', 'clouds', 'nature'],
  cast: { default: 'brawler', rigs: SM },
  shake: t => (t > 1.25 && t < 1.75 ? 1.5 : t > 4.95 && t < 5.05 ? 2 : 0),
  draw(p, t, x) {
    const k = x.k, SX = 4, D = x.D, f = Math.floor(t * 15)
    const h = t < 0.9 ? 0 : t < 1.2 ? 8 * sm(0.9, 1.0, t) : t < 5.25 ? lerp(8, 172, ease.outCubic(seg(t, 1.2, 1.85))) : lerp(172, 0, ease.inCubic(seg(t, 5.25, 5.85)))
    p.ellipse(SX, 1, 9, 2.5, C('#3a2414')); p.ellipse(SX - 1, 0, 7, 1.5, C('#5a3a20'))
    prop(p, g => { block(g, SX - 11, -2, 5, 2.5, 2, (u, v) => s3(WOOD, 3.6 - u - v)); beanstalk(g, SX, h, t, D) })
    if (t > 1.2 && t < 1.85) for (let j = 0; j < 4; j++) { const R = rng(f * 4 + j); sparkle(p, stalkX(SX, -h, t, D) + R.range(-6, 6), -h + R.range(-4, 8), 2, W, LEAF[4]) }
    if (t > 5.25 && t < 5.85) for (let j = 0; j < 3; j++) { const R = rng(f * 3 + j); sparkle(p, SX + R.range(-8, 8), -R.range(0, h), 2, W, C('#fff0a0')) }
    // the climber
    const climb = seg(t, 2.3, 3.9), slide = seg(t, 4.35, 4.95), IDLE = { ...REST, nh: [10, -34], lean: breath(t, D) }
    let ax, lift = 0, ps
    if (t < 0.9) { ax = SX - 14 * k; ps = track(t, [[0, IDLE], [0.3, IDLE], [0.55, { ...REST, crouch: 12, lean: 26, nh: [16, -6], fh: [8, -16], eyes: 'happy' }], [0.75, { ...REST, crouch: 12, lean: 26, nh: [15, -4], fh: [8, -16], eyes: 'happy' }], [0.9, { ...REST, crouch: 8, lean: 14 }]]) }
    else if (t < 2.3) { ax = lerp(SX - 14 * k, SX - 24 * k, sm(0.9, 1.15, t)); ax = lerp(ax, SX - 9 * k, sm(2.0, 2.3, t)); ps = track(t, [[0.9, { ...REST, crouch: 8, lean: 14 }], [1.05, { ...REST, lean: -14, mouth: 'o', nh: [6, -50], fh: [-4, -48], look: [0.6, -1] }], [1.9, { ...REST, lean: -10, mouth: 'open', eyes: 'happy', nh: [8, -48], fh: [-6, -46], look: [0.4, -1] }], [2.3, { ...REST, nh: [8, -56], fh: [6, -48], mouth: 'grit' }]]) }
    else if (t < 4.35) { const st = Math.min(climb * 7, 6.999), i = Math.floor(st), s = ease.inOutCubic(st - i), sw = i % 2 ? 1 - s : s; lift = 104 * ease.inOutSine(climb); ps = { ...REST, nh: [7, -60 + sw * 12], fh: [6, -48 - sw * 12], nf: [5, -14 + sw * 10], ff: [4, -4 - sw * 10], lean: 4, crouch: 2, mouth: 'grit', eyes: 'open', look: [0.3, -1] }; ax = stalkX(SX, -lift - 40, t, D) - 9 * k }
    else if (t < 5.25) { lift = t < 4.95 ? 104 * (1 - ease.inQuad(slide)) : 0; ax = stalkX(SX, -lift - 40, t, D) - 9 * k; ps = t < 4.95 ? { ...REST, nh: [7, -58], fh: [6, -52], nf: [6, -12], ff: [5, -6], crouch: 3, eyes: 'happy', mouth: 'open' } : track(t, [[4.95, { ...REST, crouch: 12, lean: 10, nh: [12, -24], fh: [-2, -26], mouth: 'open' }], [5.25, { ...IDLE, eyes: 'happy' }]]) }
    else { ax = lerp(SX - 9 * k, SX - 14 * k, sm(5.25, 5.6, t)); const cat = seg(t, 5.9, 6.25); ps = track(t, [[5.25, { ...IDLE, look: [0.6, 0.6] }], [5.85, { ...IDLE, mouth: 'o', look: [0.6, 0.6] }], [6.15, { ...REST, nh: [12, -40], mouth: 'smile', eyes: 'happy' }], [6.6, IDLE]]); void cat }
    Object.assign(ps, { x: ax, face: 1, lift, t: lt(x) })
    x.shadow(ax, 0, 13 * k, lift)
    actor(p, x, ps)
    // the bean: held, dropped in the hole, and at the end spat back out into the hand
    const hand = at(x, ps, 'nh')
    let bean = null
    if (t < 0.7) bean = [hand[0] + 1, hand[1]]
    else if (t > 5.85 && t < 6.15) { const u = seg(t, 5.85, 6.15); bean = [lerp(SX, hand[0] + 1, u), lerp(-2, hand[1], u) - Math.sin(u * Math.PI) * 24] }
    else if (t >= 6.15) bean = [hand[0] + 1, hand[1]]
    if (bean) { p.circle(bean[0], bean[1], 2.4, INK); p.circle(bean[0], bean[1], 1.6, LEAF[2]); p.px(bean[0] - 1, bean[1] - 1, LEAF[4]) }
    if (t > 0.9 && t < 1.25) { const u = seg(t, 0.9, 1.25); for (let j = 0; j < 2; j++) sparkle(p, SX + (j ? 6 : -6), -6 - u * 10, 2, W, LEAF[4]) }
    cloudBank(p, t, D)
    if (t > 4.35 && t < 4.95) { const lp = at(x, ps, 'nh'); for (let j = 0; j < 4; j++) p.line(lp[0] - 6 + j * 4, lp[1] - 10 - (j % 2) * 4, lp[0] - 6 + j * 4, lp[1] - 22 - (j % 2) * 4, C('#e8f4ff')); if (f % 2) puff(p, lp[0] + 3, lp[1] - 2, 2.5, ['#2a1a10', '#5a4a3a', '#8a7a6a', '#b0a090'].map(C)) }
    for (let j = 0; j < 6; j++) { const a = t - 4.4 - j * 0.09, R = rng(60 + j); if (a > 0 && a < 1.2) { const ly = -110 + j * 12 + a * 60, lx = SX + Math.sin(a * 6 + j) * 10 + R.range(-6, 6); if (ly < -2) { p.px(lx, ly, LEAF[3]); p.px(lx + 1, ly, LEAF[2]) } } }
    impact(p, x.sw, ax, -2, t - 4.95, { size: 0.6, n: 8, seed: 5 }); dust(p, ax, 0, t - 4.95, { n: 9, seed: 6 })
    dust(p, SX, 0, t - 1.2, { n: 10, size: 1.3, seed: 7 })
    shout(p, 'SPROING!', SX, -100, t - 1.25, 0.7, C('#c8ff8a'), C('#1a3a14'))
  },
}

// ---------- electric
// Wall socket plate at (sx, sy).
function socket(g, sx, sy, live) { block(g, sx, sy, 9, 15, 6, (u, v) => s3(STEEL, 5.2 - u * 0.9 - v * 1.1)); block(g, sx, sy - 9, 5, 3, 4, (u, v) => s3(IRON, 2.2 - v)); for (const dx of [-2, 2]) for (const dy of [-10, -9]) g.set(sx + dx, sy + dy, live ? C('#3aff6a') : C('#1a3a1a')); g.poly([[sx + 1, sy - 3], [sx - 3, sy + 3], [sx, sy + 3], [sx - 1, sy + 8], [sx + 3, sy + 1], [sx, sy + 1]], GOLD[3]); for (const dx of [-5, 5]) g.set(sx + dx, sy + 12, IRON[5]) }
// A sagging cable between a and b, rubber with a lit top edge.
function cable(p, a, b, sag = 10) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2) + 2, pts = []; for (let i = 0; i <= n; i++) { const u = i / n; pts.push([lerp(a[0], b[0], u), Math.min(-1, lerp(a[1], b[1], u) + Math.sin(u * Math.PI) * sag)]) } for (let i = 1; i < pts.length; i++) { const [q0, q1] = [pts[i - 1], pts[i]]; p.line(q0[0], q0[1] + 2, q1[0], q1[1] + 2, INK); p.line(q0[0], q0[1] + 1, q1[0], q1[1] + 1, CORD[1]); p.line(q0[0], q0[1], q1[0], q1[1], CORD[2]); p.line(q0[0], q0[1] - 1, q1[0], q1[1] - 1, INK) } return pts }
function plugHead(g, x0, y0, dir) { block(g, x0, y0, 3, 2.6, 4, (u, v) => s3(RUBBER, 3.4 - u * 0.8 - v)); g.set(x0 + dir * 4, y0 - 1, GOLD[3]); g.set(x0 + dir * 4, y0 + 1, GOLD[3]) }
export const robotRecharge = {
  id: 'electric/robot-recharge', name: 'Robot recharge', ...STAGE, duration: 5.0, scene: 'tower',
  desc: 'Trudges in on a blinking empty battery, plugs into the wall; the battery fills bar by bar with crackles running up the cable, then it powers up, stretches, unplugs and zooms off.',
  tags: ['robot', 'battery', 'charge', 'plug', 'power-up', 'electric'],
  cast: { default: 'robot', rigs: HUMANOID },
  shake: t => (t > 3.2 && t < 3.3 ? 1.5 : 0),
  draw(p, t, x) {
    const k = x.k, SXp = 52, SY = -30, AX = 40 - 28 * k, PLUG = 1.45, FULL = 3.2, UNPLUG = 4.05, f = Math.floor(t * 15)
    const plugged = t > PLUG && t < UNPLUG, charge = clamp((t - PLUG - 0.1) / (FULL - PLUG - 0.1)), bars = t < PLUG ? 0 : t < FULL ? Math.floor(charge * 5) : 5
    const SLUMP = { ...REST, crouch: 5, lean: 14, nh: [8, -28], fh: [-4, -30], tilt: 10, eyes: 'closed', mouth: 'flat' }
    let ax, ps
    if (t < 1.1) { const u = seg(t, 0, 1.1); ax = lerp(-160, AX, ease.outSine(u)); ps = { ...SLUMP, ...stride((u * 2.6) % 1, false), lean: 16, crouch: 5 } }
    else if (t < FULL) { ax = AX; const w = { ...SLUMP, x: ax, face: 1 }; ps = track(t, [[1.1, SLUMP], [1.3, { ...SLUMP, lean: 10, nh: toPose(x, w, [SXp - 20, SY + 4]) }], [PLUG, { ...SLUMP, lean: 10, nh: toPose(x, w, [SXp - 17, SY + 4]) }], [1.75, SLUMP], [FULL - 0.3, { ...SLUMP, crouch: 2, lean: 6, tilt: 2, eyes: 'closed' }], [FULL, { ...REST, eyes: 'open' }]]) }
    else if (t < 4.35) { ax = AX; const w = { ...REST, x: ax, face: 1 }; ps = track(t, [[FULL, { ...REST, eyes: 'open', mouth: 'open' }], [3.45, { ...REST, eyes: 'happy', mouth: 'open', nh: [4, -82], fh: [-6, -80], lean: -8, lift: 2 }], [3.8, { ...REST, eyes: 'happy', mouth: 'open', nh: [6, -84], fh: [-8, -82], lean: -10, lift: 2 }], [3.95, { ...REST, eyes: 'happy', nh: toPose(x, w, [SXp - 19, SY + 4]) }], [UNPLUG, { ...REST, eyes: 'happy', nh: toPose(x, w, [SXp - 18, SY + 4]) }], [4.35, { ...REST, crouch: 7, lean: 18, eyes: 'happy', mouth: 'smile' }]]) }
    else { const u = seg(t, 4.35, 4.8); ax = lerp(AX, 220, ease.inQuad(u)); ps = { ...REST, ...stride((u * 3) % 1), lean: 24, eyes: 'happy', mouth: 'open' } }
    Object.assign(ps, { x: ax, face: 1, lift: ps.lift ?? 0, t: lt(x) })
    prop(p, g => socket(g, SXp, SY, plugged))
    if (plugged) p.glow(SXp, SY - 9, 12 + 4 * Math.sin(t * 20), C('#3aff6a'), 0.3)
    x.shadow(ax, 0, 13 * k, ps.lift)
    // the cable from its back: trails to the plug in the hand, then to the socket, then reels back in
    const back = at(x, ps, 'hip'), B = [back[0] + 5 * k, back[1] - 5 * k], hand = at(x, ps, 'nh')
    let end = null
    if (t < PLUG && t > 1.1) end = [hand[0] + 2, hand[1]]
    else if (plugged) end = [SXp - 14, SY + 4]
    else if (t >= UNPLUG && t < 4.3) { const u = seg(t, UNPLUG, 4.3); end = [lerp(SXp - 14, B[0], ease.inQuad(u)), lerp(SY + 4, B[1], u) - Math.sin(u * Math.PI) * 16] }
    let cpts = null
    actor(p, x, ps)
    if (end) { cpts = cable(p, B, end, plugged ? 9 : 5); prop(p, g => plugHead(g, end[0], end[1], 1)); p.circle(B[0], B[1], 2, INK); p.circle(B[0], B[1], 1, GOLD[3]) }
    if (plugged && cpts && t < FULL + 0.1) for (let j = 0; j < 4; j++) { const u = 1 - ((t * 2.2 + j / 4) % 1), q = cpts[Math.floor(u * (cpts.length - 1))]; p.circle(q[0], q[1], 1.5, ZAP[1]); p.px(q[0], q[1], W); p.glow(q[0], q[1], 6, ZAP[2], 0.5) }
    if (plugged && t < FULL) for (let j = 0; j < 2; j++) { if ((f + j) % 3) continue; const R = rng(f * 7 + j), c0 = [ax + R.range(-10, 10) * k, R.range(-56, -10) * k]; zap(p, c0[0], c0[1], c0[0] + R.range(-8, 8), c0[1] + R.range(-8, 8), f * 11 + j, 0.4, 1, 0) }
    for (const [tt, dx] of [[PLUG, -1], [UNPLUG, 1]]) { const a = t - tt; if (a > 0 && a < 0.15) { zap(p, SXp - 12, SY + 4, SXp - 12 * dx - 12, SY - 4, f * 5, 0.7, 1, 1); sparkle(p, SXp - 12, SY + 4, 3, W, ZAP[2]) } }
    // battery: empty and blinking red, then filling bar by bar, flashing at full
    if (ax > -140 && ax < 150 && t < 4.4) {
      const hd = at(x, ps, 'head'), bx = Math.round(hd[0] - 14), by = Math.round(hd[1] - 34 * k)
      p.rect(bx - 1, by - 1, 29, 13, INK); p.rect(bx + 28, by + 3, 3, 5, INK); p.rect(bx, by, 27, 11, IRON[3]); p.rect(bx, by, 27, 1, IRON[5]); p.rect(bx + 1, by + 1, 25, 9, C('#12121c')); p.rect(bx + 28, by + 4, 2, 3, IRON[4])
      const cols = ['#e8302a', '#f2702a', '#ffc040', '#9ae040', '#3aff6a'].map(C)
      for (let i = 0; i < 5; i++) { const on = i < bars || (i === bars && t > PLUG && t < FULL && f % 2); if (on) { const c = cols[bars > 0 ? Math.max(i, bars - 1) : 0]; p.rect(bx + 2 + i * 5, by + 2, 4, 7, c); p.rect(bx + 2 + i * 5, by + 2, 4, 1, mix(c, W, 0.6)); p.rect(bx + 2 + i * 5, by + 8, 4, 1, mix(c, INK, 0.4)) } }
      if (t < PLUG && f % 4 < 2) { p.rect(bx + 2, by + 2, 4, 7, cols[0]); p.glow(bx + 4, by + 5, 10, cols[0], 0.6) }
      if (bars === 5) p.glow(bx + 13, by + 5, 22, C('#3aff6a'), 0.35)
      if (t > PLUG && t < FULL) p.text('+', bx + 13, by - 9, C('#7aff9a'), { align: 'center', outline: INK })
      if (t < PLUG && f % 4 < 2) p.text('LOW', bx + 13, by - 9, C('#ff6a5a'), { align: 'center', outline: INK })
    }
    const pa = t - FULL
    if (pa > 0 && pa < 0.4) { const ch = at(x, ps, 'chest'); p.ring(ch[0], ch[1], 6 + pa * 120, Math.max(1, 3 * (1 - pa / 0.4)), pa < 0.1 ? W : C('#7aff9a')); p.glow(ch[0], ch[1], 50, C('#7aff9a'), 0.6 * (1 - pa / 0.4)) }
    shout(p, '100%', -34, -70 * k, pa, 0.9, C('#7aff9a'), INK)
    if (t > 4.35 && t < 4.95) { for (let j = 0; j < 5; j++) p.line(ax - 16 - j * 6, -10 - j * 9 * k, ax - 34 - j * 8, -10 - j * 9 * k, C(j % 2 ? '#c8b8ff' : '#ffffff')); dust(p, ax - 6, 0, (t - 4.35) % 0.15, { n: 3, dir: -1, seed: f }) }
  },
}

// A saber hilt in the hand along angle a: ribbed grip, steel pommel and emitter collar.
const PLASMA = ['#ffffff', '#d8fff8', '#6ff0e0', '#1ab0c8', '#0a4a6a'].map(C)
function hilt(g, hand, a) { const c = Math.cos(a), s = Math.sin(a); capsule(g, hand[0] - c * 6, hand[1] - s * 6, hand[0] + c * 5, hand[1] + s * 5, 1.9, 1.9, (u, q, d, l) => s3(STEEL, 4.6 - q * 1.8 - d * d - (Math.floor(l) % 3 === 0 && u > 0.25 && u < 0.75 ? 2.5 : 0))); capsule(g, hand[0] + c * 5, hand[1] + s * 5, hand[0] + c * 7, hand[1] + s * 7, 2.6, 2.6, (u, q) => s3(GOLD, 3.8 - q * 1.4)) }
export const plasmaSword = {
  id: 'electric/plasma-sword', name: 'Plasma sword', ...STAGE, duration: 4.6, scene: 'tower',
  desc: 'Draws a hilt from the hip and ignites a humming energy blade, cuts three arcs that scorch the floor, twirls it, then switches it off and clips it back on.',
  tags: ['plasma', 'saber', 'sword', 'energy', 'slash', 'electric'],
  cast: { default: 'astronaut', rigs: HUMANOID },
  shake: t => (t > 1.48 && t < 1.56 ? 2 : 0),
  draw(p, t, x) {
    const k = x.k, ax = -20, f = Math.floor(t * 30), ON = 0.85, OFF = 3.55
    const HIP = { ...REST, nh: [6, -24], fh: [-6, -38], ba: 1.9 }, GUARD = { ...REST, nh: [14, -42], fh: [8, -40], ba: -0.7, nf: [10, 0], ff: [-9, 0], crouch: 4, mouth: 'flat', eyes: 'angry' }
    const keys = [[0, HIP], [0.35, HIP], [0.65, { ...GUARD, ba: -0.4 }], [1.15, GUARD], [1.32, { ...GUARD, nh: [4, -68], fh: [0, -66], ba: -2.2, lean: -6 }], [1.48, { ...GUARD, nh: [20, -28], fh: [16, -30], ba: 0.95, lean: 18, crouch: 8, mouth: 'grit' }], [1.68, { ...GUARD, nh: [18, -26], fh: [14, -28], ba: 1.2, lean: 14, crouch: 8 }], [1.84, { ...GUARD, nh: [12, -62], fh: [8, -60], ba: -1.7, lean: -4, mouth: 'grit' }], [2.05, { ...GUARD, nh: [2, -44], ba: -3.0, lean: -10 }], [2.2, { ...GUARD, nh: [26, -42], fh: [18, -42], ba: 0.05, lean: 20, nf: [16, 0], crouch: 6, mouth: 'grit' }], [2.5, { ...GUARD, nh: [24, -42], ba: 0.05, lean: 16, nf: [16, 0] }], [2.8, GUARD], [3.3, { ...GUARD, ba: -0.7 + TAU, eyes: 'happy', mouth: 'smile' }], [OFF, { ...GUARD, ba: -0.7 + TAU, eyes: 'happy', mouth: 'smile' }], [3.95, { ...HIP, ba: 1.9 + TAU }], [4.6, { ...HIP, ba: 1.9 + TAU }]]
    const curve = u => u * u * (3 - 2 * u)
    const pose = tt => { const q = track(tt, keys, curve); return { ...q, lean: (q.lean ?? 0) + (tt < 0.35 || tt > 3.95 ? breath(tt, x.D) : 0), x: ax, face: 1, t: lt(x) } }
    const ps = pose(t), { ba, ...cp } = ps
    const L = 30 * (t < ON ? 0 : t < ON + 0.12 ? ease.outCubic(seg(t, ON, ON + 0.12)) : t < OFF ? 1 : 1 - ease.inCubic(seg(t, OFF, OFF + 0.12)))
    const H = at(x, cp, 'nh'), tip = a => [H[0] + Math.cos(a) * (7 + L), H[1] + Math.sin(a) * (7 + L)]
    // floor scorch from the down-cut, cooling from white to soot
    const sa = t - 1.48
    if (sa > 0 && sa < 2.2) { const T = tip(0.95), heat = 1 - sa / 0.8; for (let i = -9; i <= 9; i++) { const ag = sa - Math.abs(i) * 0.01; if (ag < 0 || sa > 1.6 + hash(i, 2) * 0.6) continue; p.px(T[0] + i, -1, heat > 0.6 ? W : heat > 0.3 ? PLASMA[2] : heat > 0 ? PLASMA[4] : INK) } }
    if (L > 1) p.glow(H[0] + 10, -2, 40, PLASMA[2], 0.18)
    x.shadow(ax, 0, 13 * k)
    actor(p, x, cp)
    prop(p, g => hilt(g, H, ba))
    if (L > 0.5) {
      // swing trail: the blade's last few angles, brightest near the tip
      let prev = ba
      for (let j = 1; j <= 14; j++) { const a0 = pose(t - j * 0.008).ba, n = Math.ceil(Math.abs(a0 - prev) / 0.025); if (n > 60) break; for (let q = 0; q < n; q++) { const an = lerp(prev, a0, q / n), col = j < 4 ? W : j < 8 ? PLASMA[1] : j < 11 ? PLASMA[2] : PLASMA[3], r0 = 7 + L * (0.5 + j * 0.025); for (let r = r0; r <= L + 7; r += 1) p.px(H[0] + Math.cos(an) * r, H[1] + Math.sin(an) * r, col) } prev = a0 }
      const c = Math.cos(ba), s = Math.sin(ba), b0 = [H[0] + c * 7, H[1] + s * 7], b1 = tip(ba), nx = -s, ny = c, w = 1 + (f % 2) * 0.4
      p.glowLine(b0[0], b0[1], b1[0], b1[1], 16, PLASMA[2], 0.55 + 0.1 * (f % 2))
      for (let o = -2; o <= 2; o++) p.line(b0[0] + nx * o * w, b0[1] + ny * o * w, b1[0] + nx * o * w * 0.7, b1[1] + ny * o * w * 0.7, Math.abs(o) === 2 ? PLASMA[3] : Math.abs(o) === 1 ? PLASMA[2] : W)
      p.circle(b1[0], b1[1], 1.5, PLASMA[1])
    }
    if (t > ON && t < ON + 0.1) { p.glow(H[0], H[1], 40, PLASMA[1], 0.8); sparkle(p, H[0] + 6, H[1] - 6, 4, W, PLASMA[2]) }
    if (t > OFF && t < OFF + 0.3) for (let j = 0; j < 6; j++) { const R = rng(500 + j), a = t - OFF; x.sw.add(P.SPARK, H[0] + Math.cos(ba) * 8, H[1] + Math.sin(ba) * 8, R.range(-60, 60), R.range(-120, -20), a, 0.3, 0, 1) }
    impact(p, x.sw, tip(0.95)[0], -2, sa, { size: 0.8, n: 12, ramp: PLASMA })
    shout(p, 'VSHHH!', ax, -92, t - ON, 0.5, C('#d8fff8'), C('#0a3a4a'))
  },
}

// Hop stops of the dash, and when each hop leaves.
const HOPS = [-86, -46, -6, 34, 74, 190], HT = i => 0.78 + i * 0.1
export const lightningDash = {
  id: 'electric/lightning-dash', name: 'Lightning dash', ...STAGE, duration: 2.6, scene: 'night',
  desc: 'Crouches crackling with charge, then zips across the stage in a chain of bolts, leaving a glowing afterimage at every stop and scorched footprints, and zaps back in from the far side.',
  tags: ['lightning', 'dash', 'teleport', 'afterimage', 'speed', 'electric'],
  cast: { default: 'fox-courier', rigs: HUMANOID },
  shake: t => (t > HT(0) && t < HT(4) + 0.05 ? 1 : 0),
  draw(p, t, x) {
    const k = x.k, f = Math.floor(t * 30), CH = -26 * k
    const LUNGE = { ...REST, crouch: 9, lean: 24, nf: [14, 0], ff: [-12, 0], nh: [16, -30], fh: [-14, -34], eyes: 'angry', mouth: 'grit' }
    const CHG = { ...REST, crouch: 8, lean: 14, nf: [10, 0], ff: [-10, 0], nh: [10, -22], fh: [-8, -24], eyes: 'angry', mouth: 'grit' }
    // scorched prints at every stop, cooling
    for (let i = 0; i < 5; i++) { const a = t - HT(i) + 0.1; if (i === 0) continue; if (a > 0 && a < 1.6) { const heat = 1 - a / 0.6; for (const dx of [-6, 6]) { p.rect(HOPS[i] + dx * k - 2, -1, 4, 1, heat > 0.5 ? W : heat > 0 ? ZAP[3] : INK); if (heat > 0) p.glow(HOPS[i] + dx * k, -1, 6, ZAP[2], 0.4 * heat) } } }
    // afterimages: a pale flashed copy at each stop it left, breaking into sparks
    for (let i = 0; i < 5; i++) { const a = t - HT(i); if (a < 0 || a > 0.42) continue; if (a > 0.3 && f % 2) continue; x.cast({ ...(i ? LUNGE : CHG), x: HOPS[i], face: 1, flash: 0.7, t: lt(x) }); p.glow(HOPS[i], CH, 30 * k, ZAP[3], 0.9 * (1 - a / 0.42)); p.glow(HOPS[i], CH - 12 * k, 20 * k, ZAP[2], 0.6 * (1 - a / 0.42)); for (let j = 0; j < 3; j++) { const R = rng(i * 9 + j); x.sw.add(P.SPARK, HOPS[i] + R.range(-8, 8), R.range(-50, -10) * k, R.range(-30, 30), R.range(-60, 0), a, 0.4, 0, 1) } }
    // where the runner is now
    let ax = null, ps = null
    if (t < HT(0)) { ax = HOPS[0]; ps = track(t, [[0, { ...REST, lean: 4 }], [0.3, CHG], [HT(0), { ...CHG, crouch: 10 }]]) }
    else for (let i = 0; i < 4; i++) if (t >= HT(i) + 0.03 && t < HT(i + 1)) { ax = HOPS[i + 1]; ps = LUNGE }
    if (t > 1.85) { ax = HOPS[0]; ps = track(t, [[1.85, { ...LUNGE, flash: 0.6 }], [1.95, LUNGE], [2.25, { ...REST, eyes: 'happy', mouth: 'smile' }], [2.6, { ...REST, lean: 4 }]]) }
    if (ax !== null) { x.shadow(ax, 0, 13 * k); x.cast({ ...ps, x: ax, face: 1, t: lt(x) }) }
    // charge-up crackle, then the chain of bolts between the stops
    if (t > 0.25 && t < HT(0)) { const c = sm(0.25, HT(0), t); for (let j = 0; j < 1 + Math.floor(c * 3); j++) { const R = rng(f * 5 + j), cx = HOPS[0] + R.range(-12, 12) * k, cy = R.range(-50, -6) * k; zap(p, cx, cy, cx + R.range(-8, 8), cy + R.range(-8, 8), f * 9 + j, 0.4, 1, 0) } p.glow(HOPS[0], CH, 14 + 20 * c, ZAP[2], 0.4 * c) }
    for (let i = 0; i < 5; i++) { const a = t - HT(i); if (a > 0 && a < 0.14) { zap(p, HOPS[i], CH, HOPS[i + 1], CH - 4, Math.floor(t * 30) * 3 + i, 1 - a / 0.14, 2, 2); p.glow(HOPS[i + 1], CH, 30, ZAP[1], 0.6 * (1 - a / 0.14)) } }
    const ia = t - 1.8; if (ia > 0 && ia < 0.14) { zap(p, -140, CH - 6, HOPS[0], CH, f * 3, 1, 2, 2); p.glow(HOPS[0], CH, 40, ZAP[1], 0.7) }
    impact(p, x.sw, HOPS[0], CH, t - 1.85, { size: 0.7, n: 10, ramp: ZAP })
    for (let i = 1; i < 5; i++) dust(p, HOPS[i], 0, t - HT(i - 1) - 0.03, { n: 4, dir: 1, size: 0.7, seed: i })
    if (t > HT(0) && t < HT(4) + 0.4) p.text('ZZZAP!', 0, -104, C('#bfe8ff'), { align: 'center', scale: 2, outline: C('#1a2a6a') })
  },
}

// Fuse box on the wall: steel case, door hinged on the left (open 0..1), fuses and a main lever inside.
function fuseBox(g, bx, by, open, lever, blown) {
  block(g, bx, by, 14, 18, 7, (u, v) => s3(STEEL, 4.8 - u * 0.9 - v * 1.1))
  g.shade(bx - 11, by - 15, bx + 10, by + 15, (qx, qy) => s3(IRON, 1 + (qy - by + 15) / 40))
  for (let i = 0; i < 3; i++) { const fx = bx - 7 + i * 6, bad = blown && i === 1; block(g, fx, by - 6, 2, 5, 3, (u, v) => (bad ? s3(SMK, 1.5 - u) : s3(GOLD, 4 - u - v))); if (!bad) g.set(fx - 1, by - 9, W) }
  const la = lever ? -1.0 : 1.0; block(g, bx + 5, by + 8, 3.5, 3, 3, (u, v) => s3(IRON, 3.6 - u - v)); g.line(bx + 5, by + 8, bx + 5 + Math.sin(la) * 7, by + 8 - Math.cos(la) * 7, RUBBER[3]); ball(g, bx + 5 + Math.sin(la) * 7, by + 8 - Math.cos(la) * 7, 2, 2, ramp(['#3a0608', '#7a1014', '#b8221e', '#e84a36', '#ff8a6a']))
  const dw = 21 * (1 - open) + 4 * open, hx = bx - 12
  if (dw > 0.5) g.shade(hx, by - 16, hx + dw, by + 16, (qx, qy) => s3(STEEL, 4.2 - (qx - hx) / Math.max(1, dw) * 1.2 - open * 1.5 + (Math.abs(qy - by) < 1 && open < 0.3 ? 1.5 : 0)))
  if (open < 0.3) { g.poly([[bx - 2, by - 8], [bx + 2, by - 8], [bx - 1, by], [bx + 3, by], [bx - 3, by + 9], [bx - 1, by + 2], [bx - 4, by + 2]], GOLD[3]) }
}
export const fuseBoxFix = {
  id: 'electric/fuse-box', name: 'Fuse box', ...STAGE, duration: 6.2, scene: 'kitchen',
  desc: 'The lamp flickers and dies; in the dark it walks to the fuse box, opens it, gets zapped, then pulls the burnt fuse, throws the lever and the lights come back on.',
  tags: ['fuse', 'blackout', 'zap', 'repair', 'lamp', 'electric'],
  cast: { default: 'goblin-gunner', rigs: HUMANOID },
  shake: t => (t > 2.75 && t < 2.9 ? 2 : 0),
  draw(p, t, x) {
    const k = x.k, LX = -44, LY = -100, BXx = 90, BY = -62, OUT = 0.85, ZT = 2.75, FIX = 4.05, f = Math.floor(t * 15), a = t - ZT
    const lampOn = t < 0.55 ? 1 : t < OUT ? (hash(Math.floor(t * 20), 3) > 0.5 ? 1 : 0) : t < FIX ? 0 : t < FIX + 0.3 ? (hash(Math.floor(t * 20), 7) > 0.4 ? 1 : 0) : 1
    const dark = t < OUT ? 0 : t < FIX ? 1 : t < FIX + 0.3 ? 1 - lampOn : 0
    const open = sm(2.2, 2.45, t) * (1 - sm(4.6, 4.85, t)), lever = t > FIX, blown = t < 3.85
    const stand = BXx - 14 - 14 * k
    let ax, ps, face = 1
    const IDLE = { ...REST, lean: breath(t, x.D) }
    if (t < 1.25) { ax = -40; ps = track(t, [[0, IDLE], [OUT, { ...IDLE, look: [0.4, -1] }], [1.0, { ...REST, mouth: 'o', look: [0.4, -1], tilt: -6 }], [1.25, { ...REST, mouth: 'flat' }]]) }
    else if (t < 2.1) { const u = seg(t, 1.25, 2.1); ax = lerp(-40, stand, ease.inOutSine(u)); ps = { ...REST, ...stride((u * 3) % 1, false), lean: 2, nh: [16, -40], mouth: 'flat' } }
    else if (t < ZT) { ax = stand; const w = { ...REST, x: ax, face: 1 }; ps = track(t, [[2.1, { ...REST, nh: [12, -40] }], [2.3, { ...REST, nh: toPose(x, w, [BXx - 12 + 21, BY]) }], [2.45, { ...REST, nh: toPose(x, w, [BXx - 6, BY - 2]) }], [ZT, { ...REST, lean: 6, nh: toPose(x, w, [BXx - 3, BY - 4]), mouth: 'flat' }]]) }
    else if (t < 3.5) { const u = seg(t, ZT, 3.1); ax = lerp(stand, stand - 22, ease.outCubic(u)); ps = track(t, [[ZT, { ...REST, lift: 0, lean: -20, nh: [0, -60], fh: [-12, -52], eyes: 'hurt', mouth: 'open', flash: 1 }], [2.95, { ...REST, lift: 10, lean: -24, nh: [-2, -58], fh: [-12, -50], eyes: 'hurt', mouth: 'open' }], [3.1, { ...REST, crouch: 6, eyes: 'hurt', mouth: 'o' }], [3.5, { ...REST, eyes: 'open', mouth: 'flat', tilt: Math.sin(t * 9) * 5 }]]); if (a < 0.16 && f % 2) ps.flash = 1 }
    else if (t < 4.6) { ax = lerp(stand - 22, stand, sm(3.5, 3.7, t)); const w = { ...REST, x: ax, face: 1 }; ps = track(t, [[3.5, { ...REST, mouth: 'flat' }], [3.72, { ...REST, mouth: 'grit', nh: toPose(x, w, [BXx - 1, BY - 6]) }], [3.85, { ...REST, mouth: 'grit', lean: -4, nh: toPose(x, w, [BXx - 8, BY - 12]) }], [3.97, { ...REST, mouth: 'grit', nh: toPose(x, w, [BXx + 3, BY + 2]) }], [FIX, { ...REST, mouth: 'grit', nh: toPose(x, w, [BXx + 4, BY - 6]) }], [4.3, { ...REST, eyes: 'happy', mouth: 'open', nh: [10, -64] }], [4.6, { ...REST, eyes: 'happy', mouth: 'smile', nh: toPose(x, w, [BXx - 10, BY + 2]) }]]) }
    else { const u = seg(t, 4.85, 5.9); ax = lerp(stand, -40, ease.inOutSine(u)); face = t > 4.85 && t < 5.95 ? -1 : 1; ps = { ...REST, ...(u > 0 && u < 1 ? stride((u * 3.5) % 1, false) : {}), mouth: 'smile' } }
    Object.assign(ps, { x: ax, face, lift: ps.lift ?? 0, t: lt(x) })
    const hop = t > 4.1 && t < 4.4 ? Math.sin(seg(t, 4.1, 4.4) * Math.PI) * 6 : 0; ps.lift += hop
    // the lamp on its flex, the box on the wall
    prop(p, g => { for (let y = -160; y < LY - 6; y += 2) g.set(LX, y, IRON[3 + ((y >> 1) & 1)]); g.poly([[LX - 3, LY - 7], [LX + 3, LY - 7], [LX + 10, LY], [LX - 10, LY]], qx => s3(ramp(['#3a0a0a', '#7a1a14', '#b8382a', '#e8603a', '#ff9a6a']), 3.6 - (qx - LX) / 5)); ball(g, LX, LY + 2, 3, 2.6, lampOn ? GOLD : IRON, lampOn ? 5 : 3); fuseBox(g, BXx, BY, open, lever, blown) })
    if (lampOn) { p.glow(LX, LY + 4, 70, C('#ffc764'), 0.35); p.glow(LX, LY + 3, 12, C('#fff0a0'), 0.7) }
    x.shadow(ax, 0, 13 * k, ps.lift)
    actor(p, x, ps)
    // the burnt fuse: plucked, tossed over the shoulder, smoking on the floor, then gone
    const fa = t - 3.88
    if (fa > 0 && fa < 1.9) { const vx = -70, vy = -130, tl = (-vy + Math.sqrt(vy * vy + 2 * 420 * (-BY - 6))) / 420, tt = Math.min(fa, tl), qx = BXx - 1 + vx * tt, qy = Math.min(-2, BY - 6 + vy * tt + 210 * tt * tt); if (fa < 1.6 || f % 2) { p.rect(qx - 2, qy - 4, 4, 7, INK); p.rect(qx - 1, qy - 3, 2, 5, SMK[2]); p.px(qx - 1, qy - 3, SMK[4]) } if (fa > tl) for (let j = 0; j < 2; j++) { const u = ((fa - tl) * 1.2 + j / 2) % 1; if (fa < 1.6) puff(p, qx + u * 4, qy - 6 - u * 16, 2 * (1 - u) + 0.6) } }
    // the dark: the room drops into shadow, the box's spark lights it in flashes
    if (dark > 0) { const dk = C('#05040e'); for (let yy = -160; yy < 24; yy++) for (let xx = -132; xx < 132; xx++) p.blend(xx, yy, dk, 0.7 * dark) }
    if (dark > 0.5 && t > 1.0 && t < ZT) { const hd = at(x, ps, 'head'); p.px(hd[0] + 2 * k, hd[1] - 1, W); p.px(hd[0] + 5 * k, hd[1] - 1, W) }
    if (t > 2.45 && t < FIX && f % 5 === 0) { sparkle(p, BXx, BY - 6, 2, W, ZAP[2]); p.glow(BXx, BY - 6, 16, ZAP[2], 0.5) }
    if (a > 0 && a < 0.22) { const h = at(x, ps, 'nh'); zap(p, BXx, BY - 6, h[0], h[1], Math.floor(t * 30), 1, 2, 3); p.glow(BXx - 6, BY, 70, ZAP[1], 0.8 * (1 - a / 0.22)) }
    impact(p, x.sw, BXx - 4, BY - 4, a, { size: 0.8, n: 12, dir: -1, ramp: ZAP })
    if (a > 0.3 && a < 1.3) { const hd = at(x, ps, 'head'); for (let j = 0; j < 3; j++) { const u = ((a - 0.3) * 0.9 + j / 3) % 1; puff(p, hd[0] - 4 + j * 4, hd[1] - 12 - u * 18, 2.4 * (1 - u) + 0.5) } }
    if (t > FIX && t < 6) { p.glow(BXx + 5, BY + 8, 8, C('#3aff6a'), 0.4) }
    shout(p, '?', ax + 2, -64 * k - 6, t - 1.0, 0.9, C('#ffe066'), INK)
    shout(p, 'BZZT!', BXx - 14, BY - 30, a, 0.7, C('#bfe8ff'), C('#1a2a6a'))
    shout(p, 'CLICK', BXx, BY - 28, t - FIX, 0.6, C('#7aff9a'), INK, 1)
  },
}

// ---------- rewards
// A five-point star, lit from the top-left; w squashes it as it spins edge-on.
function star(g, cx, cy, r, w) { const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; pts.push([cx + Math.cos(a) * rr * w, cy + Math.sin(a) * rr]) } g.poly(pts, (qx, qy) => s3(GOLD, 4.2 - ((qx - cx) / (r * Math.max(0.3, w))) * 0.9 - ((qy - cy) / r) * 1.2 - (Math.abs(qx - cx) < 1 && w > 0.5 ? -0.8 : 0))) }
const STARS = [[-84, -40], [-54, -58], [-24, -44], [6, -66], [36, -50], [66, -80]], RUNV = 112, RX0 = -170
export const starCombo = {
  id: 'rewards/star-combo', name: 'Star combo', ...STAGE, duration: 3.6, scene: 'meadow',
  desc: 'Runs and hops through a row of spinning stars, each pickup popping a rising +1, +2, +3 … over a growing combo meter, and the sixth bursts into a shower of stars before the row pops back.',
  tags: ['stars', 'combo', 'pickup', 'collect', 'score', 'rewards'],
  cast: { default: 'cat', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, ax = RX0 + RUNV * t, HEAD = 40 * k, f = Math.floor(t * 30)
    const tc = STARS.map(([sx]) => (sx - RX0) / RUNV), hopH = STARS.map(([, sy]) => Math.max(0, -sy - HEAD))
    let lift = 0; for (let i = 0; i < 6; i++) { const u = (t - tc[i] + 0.16) / 0.32; if (u > 0 && u < 1 && hopH[i] > 0) lift = Math.max(lift, Math.sin(u * Math.PI) * (hopH[i] + 2)) }
    const got = tc.filter(c => t >= c).length
    // the stars, spinning and bobbing; each pops in again at the end of the loop
    prop(p, g => { for (let i = 0; i < 6; i++) { const [sx, sy] = STARS[i], back = sm(3.1 + i * 0.06, 3.3 + i * 0.06, t); if (t >= tc[i] && back <= 0) continue; const sc = t >= tc[i] ? ease.outBack(back) : 1, w = Math.cos((TAU * 2 * t) / x.D + i * 0.7); star(g, sx, sy + Math.sin((TAU * 2 * t) / x.D + i) * 2, 8 * sc, Math.max(0.15, Math.abs(w))) } })
    for (let i = 0; i < 6; i++) if (t < tc[i] || t > 3.2) p.glow(STARS[i][0], STARS[i][1], 16, C('#ffd23a'), 0.4)
    const air = lift > 1
    const ps = { ...REST, ...stride((t * 2.4) % 1), mouth: got ? 'open' : 'smile', eyes: got ? 'happy' : 'open', x: ax, face: 1, lift, t: lt(x) }
    if (air) Object.assign(ps, { nf: [8, -6], ff: [-8, -10], nh: [10, -64], fh: [-6, -46], lean: 6 })
    x.shadow(ax, 0, 13 * k, lift)
    x.cast(ps)
    // pickups: a flash and sparks, a rising +n that grows with the combo, and the big finish on the sixth
    for (let i = 0; i < 6; i++) {
      const a = t - tc[i], [sx, sy] = STARS[i]
      if (a > 0 && a < 0.12) { p.circle(sx, sy, 6 - a * 30, W); p.glow(sx, sy, 24, C('#fff0a0'), 0.8) }
      if (a > 0 && a < 0.3) p.ring(sx, sy, 4 + a * 50, 1, C('#ffe066'))
      for (let j = 0; j < 6; j++) { const R = rng(i * 17 + j); if (a > 0 && a < 0.5) x.sw.add(P.STAR, sx, sy, R.range(-80, 80), R.range(-120, 10), a, 0.5, 0, 1) }
      if (a > 0 && a < 0.8) { const u = a / 0.8; p.text('+' + (i + 1), sx, sy - 14 - 16 * ease.outCubic(u), [C('#ffffff'), C('#fff0a0'), C('#ffe066'), C('#ffc040'), C('#ff9a3a'), C('#ff6a8a')][i], { align: 'center', scale: i >= 3 ? 2 : 1, outline: INK }) }
    }
    const fa = t - tc[5]
    if (fa > 0 && fa < 0.9) { const [sx, sy] = STARS[5]; flare(p, sx, sy, 16 * (1 - fa / 0.9), 1, ['#ffffff', '#fff0a0', '#ffd23a', '#ff9a3a']); p.ring(sx, sy, 8 + fa * 110, Math.max(1, 3 * (1 - fa / 0.6)), fa < 0.15 ? W : C('#ffd23a')); p.glow(sx, sy, 60, C('#ffd23a'), 0.6 * (1 - fa / 0.9)); for (let j = 0; j < 18; j++) { const an = (j / 18) * TAU, R = rng(800 + j), v = R.range(60, 130); x.sw.add(P.STAR, sx + Math.cos(an) * v * fa, sy + Math.sin(an) * v * fa + 80 * fa * fa, Math.cos(an) * v, Math.sin(an) * v, fa, 0.9, 0, 1) } }
    // the combo meter across the top
    if (got > 0 && t < 3.25) {
      const last = t - tc[got - 1], bump = 1 + (last < 0.15 ? (1 - last / 0.15) : 0), X0 = -60
      p.text('COMBO', X0, -132, C('#ffffff'), { outline: INK })
      p.text('x' + got, X0 + 34, -135 - Math.round(bump * 2 - 2), [C('#fff0a0'), C('#ffe066'), C('#ffc040'), C('#ff9a3a'), C('#ff6a5a'), C('#ff5aa0')][got - 1], { scale: 2, outline: INK })
      p.rect(X0 - 1, -121, 122, 6, INK); p.rect(X0, -120, 120, 4, C('#2a1a3a'))
      const fill = Math.round(120 * (got / 6)); p.rect(X0, -120, fill, 4, C('#ffc040')); p.rect(X0, -120, fill, 1, C('#fff0a0'))
      if (got === 6) { shout(p, 'MAX!', X0 + 104, -138, fa, 1.4, C('#ff5aa0'), INK); p.glow(X0 + fill, -118, 14, C('#ffd23a'), 0.5) }
    }
    if (t > 0.4) dust(p, ax - 6, 0, (t % 0.27), { n: 2, dir: -1, size: 0.6, seed: f % 9 })
  },
}
