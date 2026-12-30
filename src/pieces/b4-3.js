// Batch 4, part 3: emotes and reactions. Props shaded from the top-left with ink outlines. See docs/BRIEF.md.
import { C, W, track, impact, dust, smear, sm, seg, ease, clamp, lerp, TAU, rng, sparkle } from './_fx.js'
import { stride } from './movement.js'
import { joints, POSE, drawCharacter } from '../cast/index.js'
import { mix } from '../vendor/pixelfx/index.js'

const STAGE = { size: [256, 160], origin: [128, 140], fps: 30, loop: true }
const HUMANOID = ['S', 'M', 'L']
const INK = C('#140c18')
const REST = { nf: [7, 0], ff: [-7, 0], nh: [8, -38], fh: [-6, -40], lean: 0, crouch: 0, tilt: 0, eyes: 'open', mouth: 'smile', look: [0.4, 0] }
const WOOD = ['#2a160a', '#5a3018', '#8a5428', '#b8803e', '#e0b070'].map(C)
const STONE = ['#1e1a28', '#3a3648', '#5a566c', '#868298', '#b8b4c8'].map(C)
const IRON = ['#0e0c14', '#24222e', '#3c3a4a', '#5e5c70', '#8e8ca4'].map(C)
const LEAF = ['#123a1a', '#1e5a26', '#2e8a34', '#56b448', '#9ade6a'].map(C)
const GOO = ['#0e3a14', '#1e7a22', '#3ac43a', '#8af05a', '#e0ffb0'].map(C)
const YEL = ['#3a2a08', '#a07a10', '#e8c020', '#ffe866', '#fffac0'].map(C)
const RED = ['#3a0a12', '#8a1a22', '#d8342e', '#ff6a4a', '#ffb89a'].map(C)

// ---------- helpers
// Loop-safe clocks: secondary motion for the cast, and an idle breath with whole cycles per loop.
const lt = x => 8 * Math.sin((TAU * x.t) / x.D)
const breath = (t, D, n = 4) => Math.sin((TAU * n * t) / D)
// World position of a joint of the cast in a pose.
function at(x, pose, key = 'head') { const Q = { ...POSE, ...pose }, q = joints(x.spec, Q)[key]; return [Q.x + (Q.face < 0 ? -1 : 1) * q[0], Q.y - Q.lift + q[1]] }
// The cast with hands free (no built-in weapon or shield), optionally with a swapped palette.
function actor(x, p, pose, spec = x.spec) { const s = { ...spec, weapon: null }; if (s.id === 'frog-knight') s.back = null; drawCharacter(p, s, { t: lt(x), ...pose }) }
// Poison tint: every ramp pulled toward sickly green, cached in 8 steps.
const TINT = new WeakMap(), SICK = C('#5ad04a')
function sick(spec, g) {
  const n = Math.round(clamp(g) * 8); if (!n) return spec
  if (!TINT.has(spec)) TINT.set(spec, [])
  const L = TINT.get(spec)
  if (!L[n]) { const mat = {}; for (const [k, v] of Object.entries(spec.mat)) mat[k] = Array.isArray(v) ? v.map(c => mix(c, SICK, n * 0.07)) : typeof v === 'number' ? mix(v, SICK, n * 0.07) : v; L[n] = { ...spec, mat } }
  return L[n]
}
// Shaded block with an ink outline; grain adds wood streaks.
function slab(p, x, y, w, h, R, grain = false) {
  x = Math.round(x); y = Math.round(y)
  p.rect(x, y, w, h, INK); p.rect(x + 1, y + 1, w - 2, h - 2, R[2])
  p.rect(x + 1, y + 1, w - 2, 1, R[4]); p.rect(x + 1, y + 2, 1, h - 3, R[3])
  p.rect(x + 1, y + h - 2, w - 2, 1, R[1]); p.rect(x + w - 2, y + 2, 1, h - 3, R[1])
  if (grain) for (let gy = y + 3; gy < y + h - 2; gy += 3) for (let gx = x + 3; gx < x + w - 5; gx += 6) if ((gx * 7 + gy * 13) % 5 < 2) p.rect(gx, gy, 3, 1, R[1])
}
// Rounded rock / bush lump: shadow side, body, lit cap, glint.
function lump(p, x, y, r, R = STONE) {
  p.circle(x, y, r + 1, INK); p.circle(x + 0.5, y + 0.5, r, R[1]); p.circle(x - r * 0.2, y - r * 0.2, r * 0.75, R[2])
  p.circle(x - r * 0.4, y - r * 0.4, r * 0.35, R[3]); p.px(x - r * 0.5, y - r * 0.6, R[4])
}
// Boulder half sunk in the ground: flat-ish, lit top-left.
function boulder(p, x, r, R = STONE) {
  const y = -r * 0.45
  p.ellipse(x, y, r + 1, r * 0.7 + 1, INK); p.ellipse(x, y, r, r * 0.7, R[2]); p.ellipse(x + r * 0.35, y + r * 0.2, r * 0.6, r * 0.4, R[1])
  p.ellipse(x - r * 0.3, y - r * 0.25, r * 0.5, r * 0.3, R[3]); p.px(x - r * 0.5, y - r * 0.45, R[4]); p.rect(x - r, -1, r * 2, 2, LEAF[2])
}
function bush(p, x, w = 1, R = LEAF) { for (const [dx, dy, r] of [[-9, -6, 7], [9, -6, 7], [0, -10, 9]]) lump(p, x + dx * w, dy * w, r * w, R); for (const [dx, dy] of [[-6, -12], [4, -15], [10, -8]]) p.px(x + dx * w, dy * w, C('#ffd0e0')) }
// Music note with an ink rim.
function note(p, x, y, col, dbl = false) {
  x = Math.round(x); y = Math.round(y)
  const heads = dbl ? [0, 6] : [0]
  for (const o of heads) { p.ellipse(x + o, y, 3, 2.2, INK); p.rect(x + o + 2, y - 9, 2, 9, INK) }
  if (dbl) p.rect(x + 2, y - 10, 8, 3, INK); else p.rect(x + 3, y - 10, 4, 3, INK)
  for (const o of heads) { p.ellipse(x + o, y, 2, 1.4, col); p.rect(x + o + 2, y - 8, 1, 8, col); p.px(x + o - 1, y - 1, W) }
  if (dbl) p.rect(x + 3, y - 9, 6, 1, col); else p.rect(x + 3, y - 9, 3, 1, col)
}
// Big pixel glyph that pops in with an overshoot and drifts up.
function popText(p, s, x, y, age, life, col, scale = 2, out = INK) {
  if (age < 0 || age > life) return
  const u = age / life, k = age < 0.08 ? Math.round(scale * 1.6) : scale, a = 1 - sm(0.75, 1, u)
  p.text(s, x, y - u * 6, col, { font: 'big', scale: k, align: 'center', outline: out, a })
}
// Sweat drop.
function drop(p, x, y, col = C('#6ac0ff')) { p.circle(x, y, 2.4, INK); p.circle(x, y, 1.7, col); p.line(x, y - 4, x, y - 2, col); p.px(x, y - 5, INK); p.px(x - 1, y - 1, W) }
// Soft three-tone puff.
function puff(p, x, y, r, a = 1, R = ['#9a9aaa', '#d8d8e4', '#ffffff'].map(C)) { p.disc(x + 1, y + 1, r, R[0], 0.6 * a); p.disc(x, y, r * 0.9, R[1], 0.8 * a); p.disc(x - r * 0.3, y - r * 0.3, r * 0.45, R[2], 0.8 * a) }
// Dizzy stars orbiting a point.
function stars(p, hx, hy, t, on) { if (on <= 0) return; for (let i = 0; i < 4; i++) { const a = t * 6 + (i / 4) * TAU, sx = hx + Math.cos(a) * 13, sy = hy + Math.sin(a) * 3.5; p.disc(sx, sy, 2.2, C('#ffe066')); p.px(sx - 1, sy - 1, W); sparkle(p, sx, sy, 2, W, C('#ffe066'), 0.3 * on) } }
// Tombstone with rounded top, crack and moss.
function tomb(p, x, h, w = 14, tilt = 0) {
  const top = -h
  p.circle(x + w / 2, top + w / 2, w / 2 + 1, INK); p.rect(x - 1, top + w / 2, w + 2, h - w / 2, INK)
  p.circle(x + w / 2, top + w / 2, w / 2, STONE[2]); p.rect(x, top + w / 2, w, h - w / 2, STONE[2])
  p.circle(x + w / 2 - 1, top + w / 2 - 1, w / 2 - 2, STONE[3]); p.rect(x + 1, top + w / 2, 2, h - w / 2 - 1, STONE[3]); p.rect(x + w - 2, top + w / 2, 1, h - w / 2, STONE[1])
  p.rect(x + w / 2 - 3, top + w / 2, 6, 1, STONE[1]); p.rect(x + w / 2 - 1, top + w / 2 - 2, 2, 7, STONE[1])
  p.line(x + w - 4, top + 4, x + w - 6, top + 9, STONE[0]); p.rect(x, -3, 5, 2, LEAF[2]); p.px(x + 1, -4, LEAF[3]); void tilt
}

// ---------- emotes
export const dance = {
  id: 'emotes/dance', name: 'Dance break', ...STAGE, duration: 3.2, scene: 'plaza',
  desc: 'Next to a thumping boombox: step-touches to the beat, spins on the spot, kicks and strikes a disco pose while notes bob out of the speakers.',
  tags: ['dance', 'music', 'party', 'groove', 'happy'],
  cast: { default: 'cat', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, D = 3.2, beat = Math.abs(Math.sin((Math.PI * t) / 0.4)), hit = 1 - ((t / 0.4) % 1)
    // crate and boombox, speakers thumping on every beat
    slab(p, -86, -16, 30, 16, WOOD, true); p.line(-85, -15, -57, -2, WOOD[1])
    slab(p, -88, -34, 34, 18, IRON); slab(p, -80, -40, 18, 3, IRON); p.rect(-79, -40, 1, -4, IRON[3]); p.line(-64, -40, -54, -56, IRON[4])
    for (const sx of [-80, -62]) { const r = 5 + hit * hit * 1.2; p.circle(sx, -25, r + 1, INK); p.circle(sx, -25, r, IRON[2]); p.circle(sx - 1, -26, r * 0.55, IRON[4]); p.px(sx, -25, INK) }
    p.rect(-74, -31, 6, 2, C(hit > 0.6 ? '#7aff8a' : '#2a6a3a'))
    p.glow(-71, -25, 30, C('#ff5ad0'), 0.15 + 0.2 * hit * hit)
    // dance timeline
    const sway = Math.sin((TAU * t) / 0.8), A = t < 1.2, spin = t > 1.2 && t < 1.8, kick = t > 1.8 && t < 2.4
    let ax = 14, face = 1, lift = 0, pose
    if (A) { ax = 14 + sway * 12; pose = { ...REST, lean: sway * 6, tilt: -sway * 8, nh: [12, -54 + sway * 14], fh: [-8, -54 - sway * 14], nf: [8, sway > 0.3 ? -4 : 0], ff: [-8, sway < -0.3 ? -4 : 0], eyes: 'happy', mouth: 'open' } }
    else if (spin) { const u = seg(t, 1.2, 1.8); face = Math.floor(u * 8) % 2 ? -1 : 1; lift = Math.sin(u * Math.PI) * 8; pose = { ...REST, nh: [6, -82], fh: [-4, -80], nf: [3, 0], ff: [-3, -6], eyes: 'closed', mouth: 'open' } }
    else if (kick) { const s = Math.sin((TAU * (t - 1.8)) / 0.4); pose = { ...REST, lean: -4 + s * 4, nf: s > 0 ? [16, -16] : [6, 0], ff: s > 0 ? [-6, 0] : [-12, -14], nh: [14, s > 0 ? -60 : -40], fh: [-10, s > 0 ? -40 : -60], eyes: 'happy', mouth: 'open' } }
    else pose = track(t, [[2.4, { ...REST, nf: [6, 0], ff: [-8, 0], eyes: 'happy' }], [2.5, { ...REST, lean: -8, tilt: -10, nh: [16, -86], fh: [-2, -32], nf: [12, 0], ff: [-10, 0], eyes: 'happy', mouth: 'open' }], [2.95, { ...REST, lean: -9, tilt: -12, nh: [16, -88], fh: [-2, -32], nf: [12, 0], ff: [-10, 0], eyes: 'happy', mouth: 'smile' }], [3.2, { ...REST, tilt: 0, lean: 0, nh: [12, -54], fh: [-8, -54], nf: [8, 0], ff: [-8, 0], eyes: 'happy', mouth: 'open' }]])
    pose.crouch = (pose.crouch ?? 0) + beat * 2
    p.glow(ax, -2, 30, C('#ff8ae0'), 0.1 + 0.15 * hit * hit)
    x.shadow(ax, 0, 14 * k, lift)
    if (spin) for (let i = 0; i < 3; i++) { const a = t * 26 + i * 2.1; p.arc(ax, -36 * k, 16 * k, 1, a, a + 1.4, C(i ? '#ffc0f0' : '#ffffff')) }
    actor(x, p, { ...pose, x: ax, lift, face })
    if (t > 2.5 && t < 3.0) { const [hx, hy] = at(x, { ...pose, x: ax, lift, face }, 'nh'); sparkle(p, hx + 1, hy - 4, 5 * Math.abs(Math.sin(t * 9)), W, C('#ffe066'), 0.9); p.glow(hx, hy - 4, 16, C('#ffe066'), 0.4) }
    for (const s0 of [0.8, 1.8, 2.4]) dust(p, ax, 0, t - s0, { n: 4, size: 0.6, seed: s0 * 10 })
    // notes float out of the boombox: two waves per loop
    for (let i = 0; i < 6; i++) { const u = ((t / D) * 2 + i / 6) % 1, nx = -72 + u * (i % 2 ? 90 : 30) + Math.sin(u * TAU * 2 + i) * 6, ny = -46 - u * (i % 2 ? 60 : 80); if (u < 0.05) continue; note(p, nx, ny, C(['#ffe066', '#ff8ae0', '#6ae0ff'][i % 3]), i % 3 === 1) }
  },
}

export const thumbsUp = {
  id: 'emotes/thumbs-up', name: 'Thumbs up', ...STAGE, duration: 2.8, scene: 'meadow',
  desc: 'Winds up, snaps a big thumbs up with a little hop, gives a squinty wink and a grin that flashes a sparkle off the teeth.',
  tags: ['thumbs-up', 'ok', 'approve', 'wink', 'sparkle'],
  cast: { default: 'brawler', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, SNAP = 0.78, TING = 1.0
    // fence and bushes
    for (let fx = -120; fx < 128; fx += 26) slab(p, fx, -34, 6, 34, WOOD)
    for (const fy of [-28, -16]) slab(p, -124, fy, 252, 5, WOOD, true)
    bush(p, -70, 1.1); bush(p, 76, 0.9)
    const hop = t > SNAP && t < SNAP + 0.22 ? Math.sin(seg(t, SNAP, SNAP + 0.22) * Math.PI) * 5 : 0
    const b = breath(t, 2.8, 2) * 0.8
    const THUMB = { ...REST, nh: [23, -60], fh: [-4, -36], lean: 2, tilt: -6, nf: [9, 0], ff: [-8, 0], mouth: 'smile', eyes: 'happy' }
    const pose = track(t, [[0, { ...REST, crouch: b }], [0.45, { ...REST, crouch: b }], [0.7, { ...REST, crouch: 5, lean: -6, nh: [2, -32], fh: [-8, -34], eyes: 'open', mouth: 'flat' }],
      [SNAP + 0.06, THUMB], [2.1, { ...THUMB, tilt: -8 }], [2.5, { ...REST, eyes: 'open', mouth: 'smile' }], [2.8, { ...REST, crouch: b }]], u => u < 0.5 && t > 0.7 && t < 0.85 ? ease.outBack(u) : u * u * (3 - 2 * u))
    const P0 = { ...pose, x: 0, lift: hop, face: 1 }
    x.shadow(0, 0, 14 * k, hop)
    actor(x, p, P0)
    const showT = t > SNAP && t < 2.35
    if (showT) { // the thumb, up on top of the fist
      const [hx, hy] = at(x, P0, 'nh'), Hn = x.spec.mat.hand ?? x.spec.mat.skin, r = Math.round(x.spec.skel.armR * 1.2 * k)
      p.rect(hx - 2, hy - r - 5, 4, 6, INK); p.rect(hx - 1, hy - r - 4, 2, 5, Hn[3]); p.px(hx - 1, hy - r - 4, Hn[4]); p.rect(hx + 1, hy - r - 3, 1, 4, Hn[1])
      if (t < SNAP + 0.15) { const u = seg(t, SNAP, SNAP + 0.15); p.ring(hx, hy - r, 4 + u * 14, 1, W, 1 - u); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU - 0.3, R0 = 6 + u * 10; p.line(hx + Math.cos(a) * R0, hy - r + Math.sin(a) * R0, hx + Math.cos(a) * (R0 + 3), hy - r + Math.sin(a) * (R0 + 3), C('#ffe066')) } }
    }
    const a = t - TING
    if (a > 0 && a < 0.55) { // sparkle off the teeth
      const [hx, hy] = at(x, P0, 'head'), mx = hx + 8 * k, my = hy + 5 * k, s = Math.sin(seg(a, 0, 0.55) * Math.PI)
      p.glow(mx + 2, my, 10, C('#fff6c0'), 0.5 * s); sparkle(p, mx + 3, my - 1, 6 * s, W, C('#ffe066'), 1)
      if (a > 0.1) p.text('ting!', mx + 8, my - 12 - a * 10, C('#ffe066'), { outline: INK, a: 1 - sm(0.4, 0.55, a) })
    }
    if (t > 1.1 && t < 2.1) for (let i = 0; i < 3; i++) { const u = ((t - 1.1) * 1.4 + i / 3) % 1, [hx, hy] = at(x, P0, 'nh'); sparkle(p, hx + Math.cos(i * 2.1) * 12, hy - 10 + Math.sin(i * 2.1) * 8, 3 * Math.sin(u * Math.PI), W, C('#ffe066'), 0.8) }
  },
}

export const confused = {
  id: 'emotes/confused', name: 'Confused', ...STAGE, duration: 3.8, scene: 'meadow',
  desc: 'At a crossroads sign, looks left, looks right, scratches the head as question marks pop one by one, then gives a big shrug.',
  tags: ['confused', 'question', 'lost', 'shrug', 'think'],
  cast: { default: 'sprout', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k
    // signpost with two arrow boards
    slab(p, -48, -64, 5, 64, WOOD); boulder(p, -40, 5)
    for (const [dir, y] of [[-1, -60], [1, -48]]) {
      const x0 = dir < 0 ? -72 : -44, w = 30
      slab(p, x0, y, w, 9, WOOD, true); const tip = dir < 0 ? x0 - 5 : x0 + w + 4
      p.tri(tip, y + 4.5, dir < 0 ? x0 : x0 + w - 1, y - 1, dir < 0 ? x0 : x0 + w - 1, y + 10, INK); p.tri(tip + dir * -1.5, y + 4.5, dir < 0 ? x0 + 1 : x0 + w - 2, y + 1, dir < 0 ? x0 + 1 : x0 + w - 2, y + 8, WOOD[2])
      p.rect(x0 + 5, y + 4, w - 10, 1, WOOD[0])
    }
    bush(p, 70); boulder(p, 98, 7)
    const SCR = [1.1, 2.2], SH = [2.35, 3.1], b = breath(t, 3.8, 3) * 0.8
    const scratch = t > SCR[0] && t < SCR[1]
    const face = t < 0.4 ? -1 : t < 0.8 ? 1 : t < SH[0] ? -1 : t < 3.3 ? 1 : -1
    const SHRUG = { ...REST, nh: [17, -42], fh: [-15, -44], nf: [8, 0], ff: [-8, 0], tilt: 12, crouch: 1, eyes: 'closed', mouth: 'flat' }
    const pose = scratch ? { ...REST, crouch: b, tilt: 14, lean: -3, nh: [-8 + Math.sin(t * 40) * 2, -84 + Math.abs(Math.sin(t * 40)) * 2], fh: [-6, -36], eyes: 'open', look: [0.6, -1], mouth: 'flat' }
      : track(t, [[0, { ...REST, crouch: b, look: [1, 0] }], [0.4, { ...REST, crouch: b, look: [1, 0], tilt: 4 }], [0.8, { ...REST, look: [1, 0], tilt: 4, mouth: 'flat' }], [1.1, { ...REST, tilt: 10, mouth: 'flat' }],
        [SCR[1], { ...REST, tilt: 12, mouth: 'flat' }], [SH[0] + 0.15, SHRUG], [SH[1], { ...SHRUG, tilt: 14 }], [3.4, { ...REST, look: [1, 0] }], [3.8, { ...REST, crouch: b, look: [1, 0] }]])
    const P0 = { ...pose, x: 14, face, lift: t > SH[0] && t < SH[0] + 0.2 ? Math.sin(seg(t, SH[0], SH[0] + 0.2) * Math.PI) * 2 : 0 }
    x.shadow(14, 0, 14 * k)
    actor(x, p, P0)
    const [hx, hy] = at(x, P0)
    if (scratch) for (let i = 0; i < 2; i++) { const u = ((t * 3) + i * 0.5) % 1; p.line(hx - 6 + i * 10, hy - 16 - u * 5, hx - 4 + i * 10, hy - 18 - u * 5, C('#ffffff'), 1 - u) }
    for (const [i, s0] of [[0, 1.3], [1, 1.65], [2, 2.0]]) { // question marks pop one by one, then burst
      const a = t - s0, end = 3.15 - s0; if (a < 0 || a > end + 0.15) continue
      const q = a > end ? 1 - (a - end) / 0.15 : 1, sc = a < 0.08 ? 3 : 2, qx = hx + (i - 1) * 16, qy = hy - 28 - (i % 2) * 8 + Math.sin(t * 5 + i) * 2
      if (q > 0.3) p.text('?', qx, qy, C(i === 1 ? '#6ae0ff' : '#ffe066'), { font: 'big', scale: sc, align: 'center', outline: INK })
      else for (let j = 0; j < 6; j++) { const aa = (j / 6) * TAU, r = 4 + (1 - q) * 8; p.px(qx + Math.cos(aa) * r, qy + 6 + Math.sin(aa) * r, W) }
    }
    if (t > SH[0] && t < SH[1]) { const u = seg(t, SH[0], SH[1]); for (const d of [-1, 1]) { const [px, py] = at(x, P0, d > 0 ? 'nh' : 'fh'); p.line(px + d * 4, py - 6, px + d * 7, py - 9, W, 1 - u); p.line(px + d * 5, py - 2, px + d * 9, py - 3, W, 1 - u) } }
  },
}

export const facepalm = {
  id: 'emotes/facepalm', name: 'Facepalm', ...STAGE, duration: 4.4, scene: 'kitchen',
  desc: 'Stares at a burnt, smoking cake, lets out a long sigh, slowly brings a palm to the face and shakes the head under it.',
  tags: ['facepalm', 'sigh', 'disappointed', 'fail', 'ugh'],
  cast: { default: 'mushroom-chef', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, D = 4.4
    // table with the burnt cake
    slab(p, -84, -30, 56, 6, WOOD, true); slab(p, -80, -24, 5, 24, WOOD); slab(p, -38, -24, 5, 24, WOOD)
    p.ellipse(-56, -31, 17, 3, INK); p.ellipse(-56, -31, 16, 2, C('#e8e8f0')); p.ellipse(-58, -32, 10, 1, W)
    p.rect(-69, -46, 26, 15, INK); p.rect(-68, -45, 24, 13, C('#3a2216')); p.rect(-68, -45, 3, 13, C('#5a3a22')); p.rect(-48, -45, 4, 13, C('#22140c'))
    p.ellipse(-56, -46, 13, 3, INK); p.ellipse(-56, -46, 12, 2, C('#1a1210')); for (const cx of [-62, -55, -49]) p.px(cx, -46, C('#ff6a2a'))
    p.rect(-60, -57, 3, 10, INK); p.line(-59, -56, -57, -52, C('#d8c8e0')); p.rect(-59, -52, 1, 5, C('#b8a8c0'))
    p.glow(-56, -45, 16, C('#ff6a2a'), 0.15 + 0.08 * breath(t, D, 6))
    for (let i = 0; i < 6; i++) { const u = ((t / D) * 3 + i / 6) % 1, sx = -56 + Math.sin(u * 7 + i) * 6 + u * 10, sy = -50 - u * 60; puff(p, sx, sy, 2 + u * 5, (1 - u) * 0.8, ['#2a2a34', '#4a4a56', '#6a6a78'].map(C)) }
    // body: sigh, slow palm to face, head shake, recover
    const SIGH = [0.6, 1.4], PALM = [1.4, 2.2], SHK = [2.2, 3.2], b = breath(t, D, 3) * 0.7
    const DROOP = { ...REST, lean: 12, crouch: 4, tilt: 14, nh: [5, -28], fh: [-4, -30], eyes: 'closed', mouth: 'flat' }
    const FP = { ...DROOP, lean: 10, tilt: 18, nh: [11, -70], fh: [-3, -32] }
    const pose = track(t, [[0, { ...REST, crouch: b, mouth: 'flat', look: [1, 0.4] }], [SIGH[0], { ...REST, mouth: 'flat', look: [1, 0.4] }], [SIGH[0] + 0.3, { ...REST, lean: -6, tilt: -10, nh: [9, -42], fh: [-6, -44], eyes: 'closed', mouth: 'o' }],
      [SIGH[1], DROOP], [PALM[1], FP], [SHK[1], FP], [3.6, { ...REST, lean: 4, tilt: 6, mouth: 'flat', eyes: 'open', look: [1, 0.4] }], [D, { ...REST, crouch: b, mouth: 'flat', look: [1, 0.4] }]], u => (t > PALM[0] && t < PALM[1] ? ease.inOutSine(u) : u * u * (3 - 2 * u)))
    if (t > SHK[0] && t < SHK[1]) { const s = Math.sin(seg(t, SHK[0], SHK[1]) * TAU * 3) * (1 - sm(SHK[1] - 0.2, SHK[1], t)); pose.tilt += s * 9; pose.nh = [pose.nh[0] + s * 1.5, pose.nh[1]] }
    const P0 = { ...pose, x: 8, face: -1 }
    x.shadow(8, 0, 14 * k)
    actor(x, p, P0)
    const [hx, hy] = at(x, P0)
    const a = t - (SIGH[0] + 0.35)
    if (a > 0 && a < 1.2) { for (let i = 0; i < 4; i++) { const u = clamp((a - i * 0.12) / 0.9); if (u <= 0 || u >= 1) continue; puff(p, hx - 9 * k - u * 22, hy + 5 * k + u * 8, 1.5 + u * 3, 1 - u) } if (a > 0.2 && a < 1.1) p.text('haaa...', hx - 36, hy - 4, C('#d8e4ff'), { outline: INK, a: 1 - sm(0.9, 1.1, a) }) }
    if (t > PALM[1] - 0.05 && t < PALM[1] + 0.12) { const u = seg(t, PALM[1] - 0.05, PALM[1] + 0.12); p.text('*slap*', hx - 10, hy - 20 - u * 4, W, { outline: INK }) }
    if (t > SHK[0] && t < SHK[1]) for (const d of [-1, 1]) { const u = ((t - SHK[0]) * 3) % 1; p.arc(hx, hy - 2, 14 + u * 2, 1, d > 0 ? -0.6 : Math.PI - 0.6, d > 0 ? 0.3 : Math.PI + 0.3, C('#d8e4ff'), 1 - u) }
    if (t > PALM[1] && t < SHK[1] + 0.3) { const u = ((t - PALM[1]) * 0.9) % 1; p.line(hx - 4, hy - 16 - u * 4, hx - 4, hy - 10 - u * 4, C('#6a7aff'), 1 - u); p.line(hx, hy - 18 - u * 4, hx, hy - 12 - u * 4, C('#6a7aff'), 1 - u); p.line(hx + 4, hy - 16 - u * 4, hx + 4, hy - 10 - u * 4, C('#6a7aff'), 1 - u) }
  },
}

// Small hill: smooth bump, grass cap, dirt sides lit from the left.
const HILL = { c: 30, w: 66, h: 30 }
const hillY = xx => { const d = (xx - HILL.c) / HILL.w; return Math.abs(d) < 1 ? HILL.h * (0.5 + 0.5 * Math.cos(Math.PI * d)) : 0 }
const DIRT = ['#3a2a18', '#523a24', '#6e5236', '#8a6a46', '#a8865a'].map(C)
function hill(p) {
  for (let xx = HILL.c - HILL.w; xx <= HILL.c + HILL.w; xx++) {
    const h = Math.round(hillY(xx)), sl = hillY(xx + 1) - hillY(xx - 1); if (h < 1) continue
    const tone = sl > 0.6 ? 3 : sl > 0 ? 2 : sl > -0.6 ? 2 : 1, lo = Math.max(1, tone - 1)
    p.rect(xx, -h, 1, h, DIRT[tone]); p.rect(xx, -Math.min(h, 6), 1, Math.min(h, 6), DIRT[lo])
    if ((xx * 7) % 11 === 0 && h > 9) p.rect(xx, -h + 6 + (xx % 4), 2, 1, DIRT[tone + 1] ?? DIRT[4])
    if ((xx * 5) % 13 === 0 && h > 12) p.px(xx, -h + 10 + (xx % 3), DIRT[0])
    p.rect(xx, -h, 1, Math.min(h, 3), sl > 0 ? LEAF[3] : LEAF[2]); p.px(xx, -h - 1, INK)
    if (xx % 4 === 0) p.rect(xx, -h - 3, 1, 2, LEAF[(xx >> 2) % 2 ? 3 : 2])
  }
  boulder(p, -8, 5); boulder(p, 64, 6); boulder(p, 74, 3)
}
// Flag: pole from (bx,by) up along ang, cloth unfurled by u, rippling with time.
function flag(p, bx, by, ang, u, t, D, L = 60) {
  const dx = Math.sin(ang), dy = -Math.cos(ang), tx = bx + dx * L, ty = by + dy * L
  p.line(bx - 1, by, tx - 1, ty, INK); p.line(bx + 1, by, tx + 1, ty, INK); p.line(bx, by + 1, tx, ty - 1, INK); p.line(bx, by, tx, ty, WOOD[3])
  p.circle(tx, ty - 1, 2, INK); p.px(tx, ty - 1, YEL[3])
  if (u < 0.08) { const rx = tx - dx * 9, ry = ty - dy * 9; p.ellipse(rx, ry, 3, 6, INK); p.ellipse(rx, ry, 2, 5, RED[2]); p.line(rx - 1, ry - 4, rx - 1, ry + 3, RED[3]); return }
  const w = Math.round(28 * u), hh = 15, wf = (TAU * 7) / D
  for (let i = 0; i <= w; i++) {
    const amp = (i / 28) * 3.5, ph = t * wf - i * 0.45, yo = Math.sin(ph) * amp, lit = Math.cos(ph), cx = tx + 1 + i, cy = ty + 2 + yo
    p.rect(cx, cy - 1, 1, hh + 2, INK); if (i === w) continue
    p.rect(cx, cy, 1, hh, RED[lit > 0.3 ? 3 : lit < -0.3 ? 1 : 2]); p.px(cx, cy, RED[4])
    if (u > 0.9 && i > 8 && i < 16) { const d = Math.abs(i - 12); p.rect(cx, cy + 4 + Math.floor(d / 2), 1, 7 - d, YEL[lit > 0 ? 3 : 2]) }
  }
}
export const flagPlant = {
  id: 'emotes/flag-plant', name: 'Flag plant', ...STAGE, duration: 6, scene: 'meadow',
  desc: 'Marches up a little hill with a rolled flag, drives it into the summit, the banner unfurls and ripples in the wind; a proud cheer, then packs it up and heads back down.',
  tags: ['flag', 'victory', 'summit', 'conquer', 'proud'],
  cast: { default: 'elf-archer', rigs: HUMANOID },
  shake: t => (t > 2.55 && t < 2.62 ? 2 : 0),
  draw(p, t, x) {
    const k = x.k, D = 6, PLANT = 2.55, TOP = HILL.c - 8, BACK = TOP - 16, START = -104
    bush(p, -100, 0.8); bush(p, 112, 1)
    hill(p)
    let ax = TOP, face = 1, pose
    const CARRY = { nh: [10, -48], fh: [4, -46] }, PLANTP = { ...REST, nh: [14, -40], fh: [11, -42], lean: 12, crouch: 7, mouth: 'open', eyes: 'angry' }
    const CHEER = { ...REST, nh: [8, -86], fh: [-8, -36], nf: [9, 0], ff: [-9, 0], lean: -6, tilt: -8, eyes: 'happy', mouth: 'open' }
    if (t < 2.0) { const u = t / 2.0; ax = lerp(START, TOP, ease.outSine(u)); pose = { ...REST, ...stride((u * 6) % 1, false), ...CARRY, lean: 6, mouth: 'smile' } }
    else if (t < 4.8) {
      ax = t < 2.75 ? TOP : t < 3.05 ? lerp(TOP, BACK, ease.inOutSine(seg(t, 2.75, 3.05))) : t < 4.1 ? BACK : t < 4.3 ? lerp(BACK, TOP, ease.inOutSine(seg(t, 4.1, 4.3))) : TOP
      pose = track(t, [[2.0, { ...REST, ...CARRY }], [2.35, { ...REST, nh: [12, -78], fh: [9, -76], lean: -4, mouth: 'grit', eyes: 'angry' }], [PLANT, PLANTP], [2.75, { ...PLANTP, lean: 4, crouch: 2, eyes: 'open', mouth: 'smile' }],
        [3.05, { ...REST, nh: [10, -44], fh: [-6, -38] }], [3.3, CHEER], [4.0, { ...CHEER, mouth: 'smile' }], [4.3, { ...REST, nh: [14, -52], fh: [11, -54] }], [4.55, { ...REST, nh: [13, -64], fh: [10, -66], lean: -4, mouth: 'grit' }], [4.8, { ...REST, ...CARRY }]])
      if (t > 2.75 && t < 3.05) Object.assign(pose, stride(seg(t, 2.75, 3.05) * 0.5 + 0.5, false)); if (t > 4.1 && t < 4.3) Object.assign(pose, stride(seg(t, 4.1, 4.3) * 0.5, false))
    }
    else if (t < 5.8) { const u = seg(t, 4.8, 5.8); ax = lerp(TOP, START, ease.inSine(u)); face = -1; pose = { ...REST, ...stride((u * 3) % 1, false), ...CARRY, mouth: 'smile', eyes: 'happy' } }
    else { ax = START; face = t < 5.9 ? -1 : 1; pose = { ...REST, ...CARRY } }
    const hop = t > 3.25 && t < 3.5 ? Math.sin(seg(t, 3.25, 3.5) * Math.PI) * 7 : 0
    const gy = hillY(ax), P0 = { ...pose, x: ax, y: -gy, lift: hop, face }
    x.shadow(ax, -gy, 13 * k, hop)
    const [PX, PY] = at(x, { ...PLANTP, x: TOP, y: -hillY(TOP) }, 'nh'), GY = -hillY(PX) + 3
    const planted = t > PLANT && t < 4.45, unf = planted ? ease.outCubic(seg(t, 2.65, 3.3)) * (1 - sm(4.15, 4.4, t)) : 0
    actor(x, p, P0)
    const [hx, hy] = at(x, P0, 'nh')
    if (planted) { const pull = t > 4.3 ? hy - PY : 0; flag(p, PX, GY + pull, 0, unf, t, D) }
    else if (t > 2.0 && t < PLANT) { const below = lerp(14, GY - PY, sm(2.35, PLANT, t)); flag(p, hx, hy + below, 0, 0, t, D) }
    else { const ang = -face * 0.6; flag(p, hx - Math.sin(ang) * 16, hy + Math.cos(ang) * 16, ang, 0, t, D) }
    impact(p, x.sw, PX, GY - 2, t - PLANT, { size: 0.5, n: 8, seed: 9 }); dust(p, PX, GY - 2, t - PLANT, { n: 8, seed: 3 })
    if (planted && unf > 0.5) for (let i = 0; i < 4; i++) { const u = ((t / D) * 8 + i / 4) % 1, wy = GY - 66 + i * 9; if (Math.sin(u * Math.PI) > 0.25) p.line(PX - 40 + u * 110, wy, PX - 30 + u * 110, wy, C('#e8f4ff')) }
    if (t > 3.3 && t < 4.0) { const [ch, cy] = at(x, P0, 'nh'); sparkle(p, ch, cy - 6, 4 * Math.abs(Math.sin(t * 8)), W, YEL[3], 0.9) }
  },
}
// ---------- reactions
// Banana peel: three flaps around a stub, rotated by ang.
function peel(p, x, y, ang) {
  const c = Math.cos(ang), s = Math.sin(ang), R = (dx, dy) => [x + dx * c - dy * s, y + dx * s + dy * c]
  for (const [d, len] of [[-1, 7], [1, 7], [0.15, 5]]) { const [x1, y1] = R(d * len, 1.5 + (d === 0.15 ? -3 : 0)), [x0, y0] = R(0, -1); p.line(x0, y0, x1, y1, INK); p.line(x0 - 1, y0, x1 - 1, y1, INK); p.line(x0, y0 + 1, x1, y1 + 1, INK) }
  for (const [d, len] of [[-1, 7], [1, 7], [0.15, 5]]) { const [x1, y1] = R(d * len, 1.5 + (d === 0.15 ? -3 : 0)), [x0, y0] = R(0, -1); p.line(x0, y0, x1, y1, YEL[2]); const [x2, y2] = R(d * (len - 2), 0.5); p.px(x2, y2, YEL[3]); p.px(x1, y1, C('#6a4a10')) }
  const [sx, sy] = R(0, -3); p.circle(sx, sy, 2.5, INK); p.circle(sx, sy, 1.6, YEL[3]); const [tx, ty] = R(0, -5.5); p.px(tx, ty, C('#4a3008'))
}
export const bananaSlip = {
  id: 'reactions/banana-slip', name: 'Banana slip', ...STAGE, duration: 4.2, scene: 'plaza',
  desc: 'Strolls in whistling, steps on a banana peel, feet fly up and lands flat on the back with stars; the peel spins sky-high, they limp off rubbing the back and the peel drops back in place.',
  tags: ['banana', 'slip', 'fall', 'comedy', 'pratfall'],
  cast: { default: 'pirate', rigs: HUMANOID },
  shake: t => (t > 1.4 && t < 1.5 ? 3 : 0),
  draw(p, t, x) {
    const k = x.k, S = x.spec.skel, SLIP = 1.0, LAND = 1.4, PX = 0
    // crates and a barrel at the back of the plaza
    slab(p, -116, -22, 22, 22, WOOD, true); slab(p, -110, -38, 16, 16, WOOD, true); slab(p, 92, -26, 20, 26, WOOD); p.rect(93, -18, 18, 2, IRON[2]); p.rect(93, -8, 18, 2, IRON[2])
    let ax, lift = 0, pose
    const FLY = { lean: -72, crouch: 8, nf: [24, -26], ff: [18, -20], nh: [14, -64], fh: [-18, -60], eyes: 'hurt', mouth: 'open' }
    const FLAT = { crouch: S.hip - 5, lean: -86, tilt: -30, nf: [30, -3], ff: [24, -1], nh: [-6, -12], fh: [-26, -8], eyes: 'hurt', mouth: 'open' }
    if (t < SLIP) { const u = t / SLIP; ax = lerp(-150, PX - 6 * k, u); pose = { ...REST, ...stride((u * 3.5) % 1, false), eyes: 'happy', mouth: 'o' } }
    else if (t < LAND) { const u = seg(t, SLIP, LAND); ax = lerp(PX - 6 * k, PX + 8, u); lift = Math.sin(u * Math.PI) * 22 + (1 - u) * 0; pose = track(t, [[SLIP, { ...REST, nf: [14, -4], ff: [-8, 0], lean: -20, nh: [16, -56], fh: [-14, -58], eyes: 'open', mouth: 'o' }], [SLIP + 0.15, FLY], [LAND, FLAT]]) }
    else if (t < 2.75) { ax = PX + 8; const bounce = t < LAND + 0.15 ? Math.sin(seg(t, LAND, LAND + 0.15) * Math.PI) * 3 : 0; lift = bounce
      pose = track(t, [[LAND, FLAT], [2.25, FLAT], [2.5, { ...REST, crouch: 14, lean: 24, nh: [12, -22], fh: [6, -24], nf: [12, 0], ff: [-6, 0], eyes: 'hurt', mouth: 'grit' }], [2.75, { ...REST, lean: 8, fh: [-10, -34], eyes: 'hurt', mouth: 'grit' }]]) }
    else { const u = seg(t, 2.75, 4.2); ax = lerp(PX + 8, 160, ease.inSine(u)); pose = { ...REST, ...stride((u * 4) % 1, false), lean: 10, fh: [-10, -34], tilt: Math.sin(u * TAU * 4) * 3, eyes: 'hurt', mouth: 'grit' } }
    const P0 = { ...pose, x: ax, lift, face: 1 }
    x.shadow(ax + (t > LAND && t < 2.4 ? -8 : 0), 0, (t > LAND && t < 2.4 ? 24 : 13) * k, lift)
    // the peel: on the floor, flung sky-high, falls back into place before the next stroll
    const a = t - SLIP
    if (t < SLIP) peel(p, PX, -2, 0)
    else if (a < 0.9) { const py = -2 - 470 * a + 300 * a * a; if (py > -150) peel(p, PX + 70 * a, py, a * 22) }
    else if (t > 3.0) { const u = seg(t, 3.0, 3.3), b2 = t > 3.3 && t < 3.45 ? Math.sin(seg(t, 3.3, 3.45) * Math.PI) * 4 : 0; peel(p, PX, lerp(-160, -2, ease.inQuad(u)) - b2, (1 - u) * 6); dust(p, PX, 0, t - 3.3, { n: 4, size: 0.5, seed: 8 }) }
    if (t > SLIP && t < SLIP + 0.3) smear(p, [[PX - 6, -6], [PX + 20, -24]], W, 0.8)
    actor(x, p, P0)
    impact(p, x.sw, PX + 4, -4, t - LAND, { size: 0.7, n: 10, seed: 4 }); dust(p, PX + 4, 0, t - LAND, { n: 10, size: 1.2, seed: 2 })
    if (a > 0 && a < 0.5) p.text('WHOA!', PX - 4, -96 - a * 10, C('#ffe066'), { font: 'big', align: 'center', outline: INK, a: 1 - sm(0.4, 0.5, a) })
    const [hx, hy] = at(x, P0)
    stars(p, hx - 2, hy - 12, t, sm(LAND + 0.1, LAND + 0.25, t) * (1 - sm(2.25, 2.4, t)))
    if (t > 2.75 && t < 3.8) { const u = ((t - 2.75) * 2) % 1, [bx, by] = at(x, P0, 'hip'); p.text('ow', bx - 12, by - 8 - u * 6, W, { outline: INK, a: 1 - u }) }
  },
}

// Iron cauldron on a little fire, bubbling green.
function cauldron(p, x, t, D) {
  const f = Math.floor(t * 30)
  for (let i = 0; i < 5; i++) { const fx = x - 8 + i * 4, hh = 6 + ((f + i * 3) % 5); p.tri(fx - 3, 0, fx + 3, 0, fx, -hh, C('#f2622e')); p.tri(fx - 1.5, 0, fx + 1.5, 0, fx, -hh * 0.6, C('#ffe066')) }
  p.glow(x, -4, 26, C('#ff8a2a'), 0.35 + 0.06 * Math.sin((TAU * 9 * t) / D))
  for (const lx of [-10, 10]) slab(p, x + lx - 2, -10, 4, 10, IRON)
  p.ellipse(x, -20, 17, 13, INK); p.ellipse(x, -20, 16, 12, IRON[2]); p.ellipse(x - 4, -23, 9, 7, IRON[3]); p.ellipse(x - 7, -25, 3, 2, IRON[4]); p.ellipse(x + 8, -16, 6, 6, IRON[1])
  p.ellipse(x, -30, 18, 4, INK); p.ellipse(x, -30, 17, 3, IRON[3]); p.ellipse(x, -30, 14, 2, GOO[2]); p.ellipse(x - 4, -30.5, 6, 1, GOO[3])
  p.glow(x, -32, 22, C('#5aff4a'), 0.35)
  for (let i = 0; i < 4; i++) { const u = ((t / D) * 6 + i / 4) % 1, bx = x - 9 + i * 6; if (u < 0.7) p.circle(bx, -31 - u * 3, 1 + u * 2, GOO[3]); else p.ring(bx, -33, 2 + (u - 0.7) * 10, 1, GOO[4], 1 - (u - 0.7) / 0.3) }
  for (let i = 0; i < 5; i++) { const u = ((t / D) * 2 + i / 5) % 1, wx = x + Math.sin(u * 6 + i) * 6 + u * 20, wy = -36 - u * 50; p.disc(wx, wy, 2 + u * 3, GOO[2], 0.35 * (1 - u)); p.disc(wx - 1, wy - 1, 1 + u * 1.5, GOO[3], 0.35 * (1 - u)) }
}
function bottle(p, x, y, ang, full) {
  const c = Math.cos(ang), s = Math.sin(ang), R = (dx, dy) => [x + dx * c - dy * s, y + dx * s + dy * c]
  const [nx, ny] = R(0, -6), [cx, cy] = R(0, -8)
  p.line(x, y, nx, ny, INK); p.circle(x, y, 4, INK); p.circle(x, y, 3, C('#8ae0ff')); if (full) { p.circle(x, y + 0.5, 2.4, C('#ff4a9a')); p.px(x - 1, y - 1, C('#ffd0e8')) }
  p.px(x - 1.5, y - 1.5, W); p.circle(cx, cy, 1.5, WOOD[2])
}
export const poisoned = {
  id: 'reactions/poisoned', name: 'Poisoned', ...STAGE, duration: 5, scene: 'dungeon',
  desc: 'Sniffs a bubbling cauldron, the fumes turn them green; they wobble with toxic bubbles over the head, gulp an antidote, flash back to normal and flex.',
  tags: ['poison', 'status', 'green', 'antidote', 'potion', 'sick'],
  cast: { default: 'witch', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, D = 5, CX = -50, DRINK = [2.75, 3.35], CURE = 3.35
    cauldron(p, CX, t, D)
    slab(p, 86, -20, 22, 20, WOOD, true); p.circle(97, -26, 5, INK); p.circle(97, -26, 4, C('#6a4aa0')); p.px(95, -28, C('#c0a8f0'))
    const green = sm(0.7, 1.3, t) * (1 - sm(CURE, CURE + 0.45, t)), wob = sm(1.2, 1.4, t) * (1 - sm(2.5, 2.7, t))
    const sw = Math.sin((t - 1.2) * 7) * wob
    const SNIFF = { ...REST, lean: 9, tilt: 8, nh: [8, -40], fh: [-4, -40], eyes: 'closed', mouth: 'smile' }
    const SICKP = { ...REST, lean: 6, crouch: 4, tilt: 14, nh: [10, -36], fh: [8, -46], eyes: 'hurt', mouth: 'grit' }
    const DR = { ...REST, lean: -10, tilt: -26, nh: [9, -74], fh: [-6, -40], eyes: 'closed', mouth: 'o' }
    const pose = track(t, [[0, SNIFF], [0.55, { ...SNIFF, lean: 11 }], [0.8, { ...REST, lean: -10, tilt: -6, nh: [12, -50], fh: [-8, -48], eyes: 'open', mouth: 'o' }], [1.3, SICKP], [2.5, SICKP],
      [DRINK[0], { ...SICKP, nh: [10, -48], eyes: 'open' }], [DRINK[0] + 0.15, DR], [DRINK[1], DR], [3.55, { ...REST, lean: 2, nh: [14, -60], fh: [-10, -40], eyes: 'open', mouth: 'open' }],
      [3.85, { ...REST, lean: -4, nh: [14, -66], fh: [-12, -64], nf: [10, 0], ff: [-10, 0], eyes: 'happy', mouth: 'open' }], [4.4, { ...REST, lean: -4, nh: [14, -66], fh: [-12, -64], nf: [10, 0], ff: [-10, 0], eyes: 'happy', mouth: 'smile' }], [D, SNIFF]])
    if (wob > 0) Object.assign(pose, { lean: pose.lean + sw * 12, tilt: pose.tilt - sw * 8, nf: [7 + sw * 5, -Math.max(0, sw) * 4], ff: [-7 + sw * 5, -Math.max(0, -sw) * 4] })
    const ax = -10 + sw * 4, hop = t > 3.55 && t < 3.85 ? Math.sin(seg(t, 3.55, 3.85) * Math.PI) * 8 : 0
    const P0 = { ...pose, x: ax, lift: hop, face: -1, flash: t > CURE && t < CURE + 0.12 ? 0.6 : 0 }
    x.shadow(ax, 0, 14 * k, hop)
    if (green > 0.1) p.glow(ax, -36 * k, 40, C('#5aff4a'), 0.25 * green)
    actor(x, p, P0, sick(x.spec, green))
    const [hx, hy] = at(x, P0), [nx, ny] = at(x, P0, 'nh')
    if (t > 2.6 && t < DRINK[1] + 0.05) bottle(p, nx, ny - 2, t > DRINK[0] + 0.1 ? 2.4 : 0.2, t < DRINK[0] + 0.4)
    const a = t - DRINK[1] - 0.05
    if (a > 0 && a < 0.7) { const bx = nx + 90 * a, by = ny - 2 - 160 * a + 260 * a * a; if (by < -2) bottle(p, bx, by, a * 18, false) }
    if (t > DRINK[0] + 0.15 && t < DRINK[1]) { const u = ((t - DRINK[0]) * 3) % 1; p.text('glug', hx + 6, hy - 18 - u * 6, C('#ffc0e0'), { outline: INK, a: 1 - u }) }
    if (green > 0.4) for (let i = 0; i < 6; i++) { const u = ((t * 0.9) + i / 6) % 1, bx = hx - 10 + (i % 3) * 8 + Math.sin(u * 8 + i) * 3, by = hy - 14 - u * 30; if (u < 0.85) { p.circle(bx, by, 1.5 + u * 2.5, GOO[1]); p.circle(bx, by, 0.8 + u * 2, GOO[3]); p.px(bx - 1, by - 1, GOO[4]) } else p.ring(bx, by, 3 + (u - 0.85) * 20, 1, GOO[4]) }
    const c = t - CURE
    if (c > 0 && c < 0.6) { const u = c / 0.6; p.glow(ax, -36 * k, 34, C('#fff0a0'), 0.35 * (1 - u)); p.ring(ax, -36 * k, 8 + u * 40, 2, C('#fff6c0'), 1 - u); for (let i = 0; i < 7; i++) { const q = (i / 7) * TAU + 0.4, r = 18 + u * 22; sparkle(p, ax + Math.cos(q) * r, -36 * k + Math.sin(q) * r, 3 * (1 - u), W, C('#ffe066'), 0.8) } }
  },
}

// Jack-in-the-box: painted box with a crank, lid hinged at the back; spring and clown head pop up by h.
function jackBox(p, x, h, lid, t) {
  if (h > 1) { // spring
    for (let i = 0; i < 8; i++) { const y0 = -18 - (i / 8) * h, y1 = -18 - ((i + 1) / 8) * h, d = i % 2 ? 1 : -1; p.line(x - d * 5, y0, x + d * 5, y1, INK); p.line(x - d * 5, y0 - 1, x + d * 5, y1 - 1, STONE[4]) }
    const hy = -24 - h
    p.ellipse(x, hy + 7, 9, 3, INK); for (let i = -8; i <= 8; i += 3) p.circle(x + i, hy + 7, 2, i % 2 ? RED[3] : W)
    p.circle(x, hy, 7, INK); p.circle(x, hy, 6, C('#f8ecdc')); p.circle(x - 2, hy - 2, 3, W)
    p.px(x - 3, hy - 1, INK); p.px(x + 2, hy - 1, INK); p.circle(x, hy + 1, 1.6, RED[2]); p.line(x - 3, hy + 3, x + 3, hy + 3, RED[1])
    p.tri(x - 7, hy - 4, x + 7, hy - 4, x + 2, hy - 16, INK); p.tri(x - 5, hy - 5, x + 5, hy - 5, x + 2, hy - 14, C('#4a8aff')); p.circle(x + 2, hy - 16, 2, YEL[3])
  }
  slab(p, x - 12, -20, 24, 20, RED); p.rect(x - 11, -11, 22, 2, YEL[2]); p.rect(x - 11, -10, 22, 1, YEL[1])
  p.px(x - 4, -6, YEL[3]); p.px(x + 4, -15, YEL[3]); p.px(x - 6, -16, YEL[3])
  const ca = t * 8 * (h < 1 ? 1 : 0); p.line(x + 12, -10, x + 15, -10, INK); p.line(x + 16, -10, x + 16 + Math.cos(ca) * 5, -10 + Math.sin(ca) * 5, IRON[3]); p.circle(x + 16 + Math.cos(ca) * 5, -10 + Math.sin(ca) * 5, 1.5, WOOD[3])
  // lid: a thick plank hinged at the back edge
  const la = lid * 2.1, lx = x + 12, ux = -Math.cos(la), uy = -Math.sin(la), nx = -uy, ny = ux, T = 4
  const q = [[lx, -20], [lx + ux * 25, -20 + uy * 25], [lx + ux * 25 + nx * -T, -20 + uy * 25 + ny * -T], [lx + nx * -T, -20 + ny * -T]]
  p.poly(q.map(([a, b]) => [a + (a > lx ? 1 : -1) * 0, b]), INK)
  p.poly([[lx + ux, -20 + uy - ny], [lx + ux * 24, -20 + uy * 24 - ny], [lx + ux * 24 - nx * (T - 1), -20 + uy * 24 - ny * (T - 1)], [lx - nx * (T - 1), -20 - ny * (T - 1)]], RED[2])
  p.line(lx - nx * (T - 1) + ux, -20 - ny * (T - 1) + uy, lx + ux * 24 - nx * (T - 1), -20 + uy * 24 - ny * (T - 1), RED[4]); p.line(lx + ux * 2 - nx * 2, -20 + uy * 2 - ny * 2, lx + ux * 22 - nx * 2, -20 + uy * 22 - ny * 2, YEL[2])
}
export const surprised = {
  id: 'reactions/surprised', name: 'Surprised', ...STAGE, duration: 3.8, scene: 'plaza',
  desc: 'Leans in to peek at a jack-in-the-box; it springs open, a "!" pops and they jump clean out of their skin, land in a crouch and catch their breath.',
  tags: ['surprise', 'startle', 'jump', 'scare', 'jack-in-the-box', '!'],
  cast: { default: 'fox-courier', rigs: HUMANOID },
  shake: t => (t > 1.0 && t < 1.08 ? 2 : t > 1.5 && t < 1.55 ? 1 : 0),
  draw(p, t, x) {
    const k = x.k, POP = 1.0, LAND = 1.5, JX = 40
    bush(p, -100); slab(p, 92, -16, 24, 16, WOOD, true); slab(p, 98, -30, 14, 14, WOOD, true)
    const jh = t < POP ? 0 : t < 2.7 ? 34 * (1 - Math.exp(-(t - POP) * 9) * Math.cos((t - POP) * 26)) : 34 * (1 - ease.inQuad(seg(t, 2.7, 3.0)))
    const lid = t < POP ? 0 : t < 3.0 ? Math.min(1, (t - POP) * 12) : 1 - seg(t, 3.0, 3.15)
    jackBox(p, JX, Math.max(0, jh), lid, t)
    let ax, lift = 0
    const PEEK = { ...REST, lean: 18, tilt: 10, nh: [10, -34], fh: [-2, -36], eyes: 'open', mouth: 'smile', look: [1, 0.4] }
    const JUMP = { ...REST, lean: -14, nh: [16, -76], fh: [-14, -78], nf: [12, -14], ff: [-12, -16], eyes: 'open', mouth: 'o' }
    const PANT = { ...REST, lean: 30, crouch: 8, nh: [13, -24], fh: [9, -26], nf: [9, 0], ff: [-8, 0], eyes: 'closed', mouth: 'open' }
    if (t < POP) ax = 8
    else if (t < LAND) { const u = seg(t, POP, LAND); ax = lerp(8, -30, ease.outQuad(u)); lift = Math.sin(u * Math.PI) * 38 }
    else if (t < 3.15) ax = -30
    else ax = lerp(-30, 8, ease.inOutSine(seg(t, 3.15, 3.65)))
    const walk = t > 3.15 && t < 3.65 ? stride(seg(t, 3.15, 3.65) * 1.5 % 1, false) : {}
    const pant = Math.sin((t - LAND) * 12) * (t > 1.65 && t < 2.9 ? 1 : 0)
    const pose = track(t, [[0, PEEK], [POP, { ...PEEK, lean: 22 }], [POP + 0.06, JUMP], [LAND - 0.05, { ...JUMP, nf: [8, -4], ff: [-8, -4] }], [LAND + 0.06, { ...PANT, crouch: 12 }], [1.75, PANT], [2.9, PANT],
      [3.15, { ...REST, lean: 4, nh: [10, -70], fh: [-6, -40], eyes: 'closed', mouth: 'smile' }], [3.6, { ...PEEK, lean: 10 }], [3.8, PEEK]])
    Object.assign(pose, walk, { crouch: (pose.crouch ?? 0) + pant * 1.5 })
    const P0 = { ...pose, x: ax, lift, face: 1, flash: t > POP && t < POP + 0.08 ? 0.7 : 0 }
    x.shadow(ax, 0, 14 * k, lift)
    actor(x, p, P0)
    const [hx, hy] = at(x, P0)
    if (t > POP && t < LAND) { const u = seg(t, POP, LAND); for (let i = 0; i < 10; i++) { const q = (i / 10) * TAU + 0.3, r0 = 26 * k + u * 8; p.line(ax + Math.cos(q) * r0, hy + 26 * k + Math.sin(q) * r0, ax + Math.cos(q) * (r0 + 7), hy + 26 * k + Math.sin(q) * (r0 + 7), W, 1 - u) } }
    const e = t - POP
    if (e > 0 && e < 0.9) { const s = e < 0.07 ? 4 : 3, u = e / 0.9; p.glow(hx, hy - 30, 20, C('#ffe066'), 0.5 * (1 - u)); p.text('!', hx, hy - 42 - (e < 0.07 ? 4 : 0), C('#ff4a3a'), { font: 'big', scale: s, align: 'center', outline: INK, a: 1 - sm(0.8, 1, u) }) }
    dust(p, ax, 0, t - LAND, { n: 9, seed: 6 }); dust(p, 8, 0, t - POP, { n: 5, dir: -1, size: 0.7, seed: 2 })
    if (t > 1.7 && t < 2.9) { for (let i = 0; i < 3; i++) { const u = ((t - 1.7) * 2.2 + i / 3) % 1; puff(p, hx + 10 * k + u * 12, hy + 6 * k + u * 3, 1 + u * 2.5, 1 - u) } const u = seg(t, 1.8, 2.8); drop(p, hx - 6 * k, hy - 8 * k + u * 10) }
  },
}

// Bedsheet ghost with a wavy hem, drawn row by row; arms raised by up.
function ghost(p, gx, gy, t, up = 0) {
  const OUT = C('#3a3a7a'), Rm = ['#8a8ac8', '#c8c8f0', '#eceeff', '#ffffff'].map(C)
  p.glow(gx, gy, 36, C('#a0b8ff'), 0.4)
  const rows = []
  for (let yy = -14; yy <= 18; yy++) { const hw = yy < 0 ? Math.sqrt(Math.max(0, 196 - yy * yy)) * 0.85 : 12 + yy * 0.2; rows.push([yy, Math.round(hw)]) }
  for (const [yy, hw] of rows) p.rect(gx - hw - 1, gy + yy - 1, hw * 2 + 3, 3, OUT)
  for (let i = -15; i <= 15; i++) { const hem = Math.round(2 + Math.sin(i * 0.55 + t * 9) * 2); p.rect(gx + i, gy + 18, 1, hem + 2, OUT); p.rect(gx + i, gy + 18, 1, hem, Rm[i > 6 ? 1 : 2]) }
  for (const [yy, hw] of rows) { p.rect(gx - hw, gy + yy, hw * 2 + 1, 1, Rm[2]); p.rect(gx + hw - 3, gy + yy, 3, 1, Rm[1]); if (yy < 6) p.rect(gx - hw + 1, gy + yy, 2, 1, Rm[3]) }
  for (const d of [-1, 1]) { const ax = gx + d * 14, ay = gy + 4 - up * 10; p.circle(ax, ay, 4, OUT); p.circle(ax, ay, 3, Rm[d > 0 ? 1 : 2]) }
  for (const ex of [-5, 4]) { p.ellipse(gx + ex, gy - 4, 2, 3, INK); p.px(gx + ex - 1, gy - 6, C('#6a6aaa')) }
  p.ellipse(gx, gy + 5, 2.5 + up, 2 + up * 1.5, INK)
}
export const scared = {
  id: 'reactions/scared', name: 'Scared', ...STAGE, duration: 5.2, scene: 'night',
  desc: 'Whistling in a graveyard while a ghost floats up behind; turns, sees it, shivers in fright with chattering teeth, bolts off screen, then creeps back to find it gone.',
  tags: ['scared', 'ghost', 'fright', 'spooky', 'run', 'halloween'],
  cast: { default: 'brawler', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, TURN = 1.55, RUN = [2.5, 3.0], BACK = [3.6, 4.5]
    for (const [tx, h, w] of [[-112, 26, 14], [-70, 20, 12], [74, 30, 16], [108, 22, 12]]) tomb(p, tx, h, w)
    for (let fx = -128; fx < 128; fx += 9) { p.rect(fx, -44, 2, 30, INK); p.rect(fx, -42, 1, 28, IRON[3]) } p.rect(-128, -38, 256, 2, INK); p.rect(-128, -37, 256, 1, IRON[2])
    for (const [tx, h, w] of [[-92, 34, 16], [40, 24, 13]]) tomb(p, tx, h, w)
    // ghost path: glides in from the left, rises and leaves through the top
    const gin = ease.outCubic(seg(t, 0.1, 1.5)), gup = ease.inQuad(seg(t, 2.6, 3.4))
    const gx = lerp(-170, -38, gin) + gup * 30, gy = -64 + Math.sin(t * 4) * 3 * (1 - gup) - gup * 130, gArms = sm(TURN, TURN + 0.15, t) * (1 - sm(2.4, 2.7, t))
    let ax = 8, face = 1, pose
    const WHISTLE = { ...REST, nh: [10, -38], fh: [-4, -40], eyes: 'happy', mouth: 'o' }
    const FRIGHT = { ...REST, lean: -10, crouch: 6, nh: [10, -62], fh: [4, -60], nf: [5, 0], ff: [-9, 0], eyes: 'open', mouth: 'grit' }
    if (t < TURN) pose = { ...WHISTLE, crouch: breath(t, 5.2, 4) * 0.8, ...(t > 1.1 ? { tilt: Math.sin(t * 60) * 2 * (1 - sm(1.4, TURN, t)), eyes: 'open', mouth: 'flat' } : {}) }
    else if (t < RUN[0]) { face = -1; const sh = Math.sin(t * 70); pose = { ...track(t, [[TURN, { ...REST, eyes: 'open', mouth: 'o' }], [TURN + 0.12, FRIGHT], [RUN[0], FRIGHT]]) }; if (t > TURN + 0.12) { ax += sh; pose.nf = [5 - Math.abs(sh) * 2, 0]; pose.mouth = Math.floor(t * 20) % 2 ? 'grit' : 'o' } }
    else if (t < RUN[1]) { const u = seg(t, RUN[0], RUN[1]); ax = lerp(8, 170, ease.inQuad(u)); pose = { ...REST, ...stride((u * 3) % 1), nh: [14, -64], fh: [6, -66], eyes: 'hurt', mouth: 'open' } }
    else if (t < BACK[0]) { ax = 200; pose = REST }
    else if (t < BACK[1]) { const u = seg(t, BACK[0], BACK[1]); ax = lerp(170, 8, ease.outSine(u)); face = -1; pose = { ...REST, ...stride((u * 3) % 1, false), crouch: 5, lean: 10, nh: [12, -46], fh: [6, -48], eyes: 'open', mouth: 'flat' } }
    else { const u = seg(t, BACK[1], 5.2); face = u < 0.25 ? -1 : u < 0.5 ? 1 : u < 0.75 ? -1 : 1; pose = track(t, [[BACK[1], { ...REST, crouch: 5, lean: 10, mouth: 'flat' }], [4.9, { ...REST, mouth: 'flat' }], [5.05, { ...REST, eyes: 'closed', mouth: 'smile', crouch: 3 }], [5.2, { ...WHISTLE, crouch: breath(t, 5.2, 4) * 0.8 }]]) }
    const P0 = { ...pose, x: ax, face, flash: t > TURN && t < TURN + 0.06 ? 0.6 : 0 }
    if (gy > -200) ghost(p, gx, gy, t, gArms)
    x.shadow(ax, 0, 14 * k)
    actor(x, p, P0)
    const [hx, hy] = at(x, P0)
    if (t < 1.1) for (let i = 0; i < 2; i++) { const u = ((t * 1.2) + i / 2) % 1; note(p, hx + 12 + u * 14, hy - 4 - u * 20, C('#c0d0ff')) }
    if (t > 1.1 && t < TURN) for (let i = 0; i < 3; i++) { const u = ((t - 1.1) * 3 + i / 3) % 1; p.line(hx - 14 - u * 4, hy + i * 6, hx - 10 - u * 4, hy + i * 6 + 2, C('#8ad0ff'), 1 - u) }
    const e = t - TURN
    if (e > 0 && e < 0.7) { p.text('!', hx, hy - 34, C('#ff4a3a'), { font: 'big', scale: e < 0.07 ? 4 : 3, align: 'center', outline: INK, a: 1 - sm(0.55, 0.7, e) }); p.text('BOO!', gx, gy - 34 - e * 6, W, { font: 'big', scale: 2, align: 'center', outline: C('#3a3a7a'), a: 1 - sm(0.55, 0.7, e) }) }
    if (t > TURN + 0.15 && t < RUN[0]) { for (const d of [-1, 1]) { const o = Math.floor(t * 20) % 2; p.line(ax + d * (16 + o) * k, -40 * k, ax + d * (18 + o) * k, -36 * k, W); p.line(ax + d * (17 - o) * k, -28 * k, ax + d * (19 - o) * k, -24 * k, W) } drop(p, hx + 8, hy - 10 + seg(t, TURN, RUN[0]) * 8) }
    if (t > RUN[0] && t < RUN[1]) { smear(p, [[ax - 40, -50 * k], [ax - 14, -50 * k]], W, 0.6); smear(p, [[ax - 34, -30 * k], [ax - 12, -30 * k]], W, 0.5); for (let i = 0; i < 4; i++) dust(p, lerp(8, 170, ease.inQuad(seg(RUN[0] + i * 0.1, RUN[0], RUN[1]))), 0, t - RUN[0] - i * 0.1, { n: 3, dir: -1, size: 0.7, seed: 20 + i }) }
    if (t > 2.6 && t < 3.3) p.text('hehe', gx + 16, gy - 20, C('#c8c8f0'), { outline: C('#3a3a7a'), a: 1 - sm(3.1, 3.3, t) })
    if (t > 4.9 && t < 5.15) p.text('phew', hx + 8, hy - 18, W, { outline: INK })
  },
}

// Tall flower: stem bent by bend, petals around a pollen disc.
function flower(p, x, bend, t) {
  const hgt = 62, sp = u => [x + bend * 16 * u * u, -u * (hgt - Math.abs(bend) * 7)], [tx, ty] = sp(1)
  for (let i = 0; i < 12; i++) { const [a, b] = sp(i / 12), [c, d] = sp((i + 1) / 12); for (const o of [-1, 1]) p.line(a + o, b, c + o, d, INK); p.line(a + 0.5, b, c + 0.5, d, LEAF[1]); p.line(a, b, c, d, LEAF[3]) }
  for (const d of [-1, 1]) { const lx = x + d * 7, ly = -18 - (d > 0 ? 8 : 0); p.ellipse(lx, ly, 6, 2.5, INK); p.ellipse(lx, ly, 5, 1.5, LEAF[d < 0 ? 3 : 2]); p.px(lx - d * 2, ly - 1, LEAF[4]) }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + bend * 0.6; p.circle(tx + Math.cos(a) * 8, ty + Math.sin(a) * 8, 5, INK) }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + bend * 0.6, px = tx + Math.cos(a) * 8, py = ty + Math.sin(a) * 8, lit = Math.cos(a + 2.4); p.circle(px, py, 4, C(lit > 0.3 ? '#ffb0d4' : lit < -0.3 ? '#e04a8a' : '#ff6aa8')); p.px(px - 1, py - 2, C('#ffe0f0')) }
  p.circle(tx, ty, 5, INK); p.circle(tx, ty, 4, YEL[2]); p.circle(tx - 1, ty - 1, 2, YEL[3]); p.px(tx - 2, ty - 2, YEL[4]); p.px(tx + 2, ty + 2, YEL[1]); p.px(tx + 1, ty - 2, YEL[1])
  return [tx, ty]
}
export const sneeze = {
  id: 'reactions/sneeze', name: 'Sneeze', ...STAGE, duration: 4.6, scene: 'meadow',
  desc: 'Sniffs a big flower, pollen tickles the nose (ah… ah… AH…), a huge CHOO! blasts them backwards onto their bottom; they rub the nose and come back for another sniff.',
  tags: ['sneeze', 'pollen', 'achoo', 'comedy', 'flower'],
  cast: { default: 'crow', rigs: HUMANOID },
  shake: t => (t > 2.3 && t < 2.42 ? 3 : 0),
  draw(p, t, x) {
    const k = x.k, S = x.spec.skel, CHOO = 2.3, LAND = 2.75, FX = 36, D = 4.6
    bush(p, -104, 0.9); boulder(p, 96, 6); bush(p, 114, 0.7)
    const c = t - CHOO
    const bend = c > 0 && c < 1.4 ? Math.sin(Math.min(c * 9, Math.PI / 2)) * Math.exp(-Math.max(0, c - 0.17) * 3) * Math.cos(Math.max(0, c - 0.17) * 9) * 1.1 : 0
    const [tx, ty] = flower(p, FX, bend, t)
    // pollen drifting from the bloom toward the nose
    const SNF = { ...REST, lean: 16, tilt: 8, nh: [8, -40], fh: [-4, -42], eyes: 'closed', mouth: 'smile' }
    const AH = n => ({ ...REST, lean: 4 - n * 8, tilt: -6 - n * 8, crouch: n * 1.5, nh: [10, -44 - n * 4], fh: [-6, -44 - n * 4], eyes: n > 1.5 ? 'closed' : 'open', mouth: 'o' })
    const SNZ = { ...REST, lean: 26, tilt: 22, crouch: 4, nh: [12, -40], fh: [6, -42], eyes: 'closed', mouth: 'open' }
    const SIT = { ...REST, crouch: S.hip - 10, lean: -10, tilt: -6, nf: [18, -1], ff: [12, 0], nh: [10, -14], fh: [-12, -10], eyes: 'hurt', mouth: 'open' }
    let ax = 6, lift = 0
    if (t > CHOO && t < LAND) { const u = seg(t, CHOO, LAND); ax = lerp(6, -46, ease.outQuad(u)); lift = Math.sin(u * Math.PI) * 18 }
    else if (t >= LAND && t < 3.7) ax = -46
    else if (t >= 3.7 && t < 4.4) ax = lerp(-46, 6, ease.inOutSine(seg(t, 3.7, 4.4)))
    const pose = track(t, [[0, SNF], [0.8, SNF], [1.0, AH(0)], [1.25, AH(1)], [1.55, AH(1.2)], [1.75, AH(2)], [2.1, AH(3)], [2.26, AH(3.2)], [CHOO, SNZ], [CHOO + 0.08, { ...SNZ, lean: -30, tilt: -10, nf: [16, -10], ff: [10, -14], nh: [18, -60], fh: [8, -62], eyes: 'hurt' }],
      [LAND - 0.05, { ...SIT, crouch: S.hip - 16, nf: [20, -8], ff: [14, -6] }], [LAND + 0.05, SIT], [3.0, SIT], [3.3, { ...SIT, nh: [10, -64], eyes: 'closed', mouth: 'flat' }], [3.45, { ...REST, crouch: 12, lean: 20, nh: [12, -24], fh: [6, -26], nf: [10, 0], ff: [-6, 0], mouth: 'flat' }], [3.7, { ...REST, mouth: 'smile' }], [4.4, { ...SNF, lean: 10 }], [D, SNF]])
    if (t > 3.7 && t < 4.4) Object.assign(pose, stride(seg(t, 3.7, 4.4) * 2 % 1, false))
    if (t > 3.0 && t < 3.3) pose.nh = [12 + Math.sin(t * 50) * 2, -60]
    const P0 = { ...pose, x: ax, lift, face: 1 }
    x.shadow(ax - (t > LAND && t < 3.45 ? 4 : 0), 0, (t > LAND && t < 3.45 ? 18 : 13) * k, lift)
    actor(x, p, P0)
    const [hx, hy] = at(x, P0), nose = [hx + 8 * k, hy + 3 * k]
    if (t < CHOO) for (let i = 0; i < 7; i++) { const u = ((t / D) * 4 + i / 7) % 1, px = lerp(tx, nose[0], u) + Math.sin(u * 9 + i) * 3, py = lerp(ty, nose[1], u) + Math.sin(u * 5 + i * 2) * 4; p.px(px, py, YEL[3]); if (i % 2) p.px(px + 1, py, YEL[2]) }
    for (const [s0, s1, sc] of [[1.0, 1.5, 1], [1.55, 1.95, 1], [1.95, CHOO, 2]]) { const a = t - s0; if (a > 0 && t < s1) p.text('AH...', hx + (s0 - 1) * 10, hy - 22 - sc * 4 - a * 6, C(sc > 1 ? '#ffe066' : W), { font: 'big', scale: sc, align: 'center', outline: INK }) }
    if (t > 1.7 && t < CHOO) p.glow(nose[0], nose[1], 8, C('#ff6a6a'), 0.4 * seg(t, 1.7, CHOO))
    if (c > 0 && c < 0.8) { // the blast: cone of spray and air
      const u = c / 0.8, [qx, qy] = at(x, { ...SNZ, x: 6, face: 1 }), sx = qx + 12 * k, sy = qy + 3 * k
      p.glow(sx + 8, sy, 20, W, 0.45 * (1 - u))
      for (let i = 0; i < 9; i++) { const R = rng(i + 30), q = R.range(-0.5, 0.5), v = R.range(50, 110), d = v * Math.min(c, 0.4) * 2; puff(p, sx + Math.cos(q) * d, sy + Math.sin(q) * d, (2 + d * 0.12) * (1 - u * 0.6), 1 - u) }
      for (let i = 0; i < 12; i++) { const R = rng(i + 60), q = R.range(-0.6, 0.6), v = R.range(120, 220), px = sx + Math.cos(q) * v * c, py = sy + Math.sin(q) * v * c + 120 * c * c; p.px(px, py, C('#c8f0ff')); p.px(px - 1, py, C('#6ac0ff')) }
      for (let i = 0; i < 4; i++) p.line(sx + 6 + i * 6 + c * 40, sy - 12 + i * 8, sx + 20 + i * 6 + c * 60, sy - 12 + i * 8, W, 1 - u)
    }
    if (c > 0 && c < 0.75) { const s = c < 0.08 ? 4 : 3; p.text('CHOO!', 30, -112 + (c < 0.08 ? -3 : 0), C('#ffe066'), { font: 'big', scale: s, align: 'center', outline: INK, a: 1 - sm(0.6, 0.75, c) }) }
    dust(p, ax, 0, t - LAND, { n: 10, dir: -1, size: 1.1, seed: 4 }); if (t > LAND && t < LAND + 0.25) smear(p, [[ax + 20, -2], [ax + 2, -2]], C('#dcc8a2'), 0.8)
    stars(p, hx, hy - 12, t, sm(LAND, LAND + 0.1, t) * (1 - sm(3.0, 3.15, t)))
    if (t > 3.0 && t < 3.3) p.text('sniff', hx + 8, hy - 20, W, { outline: INK })
  },
}
