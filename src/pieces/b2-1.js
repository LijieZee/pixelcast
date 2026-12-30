// Batch 2, part 1: movement and melee. Props are drawn here, shaded from the top-left with ink outlines.
import { C, W, track, hitstop, impact, dust, smear, pop, sm, seg, ease, clamp, lerp, TAU, P, rng } from './_fx.js'
import { stride } from './movement.js'
import { joints, POSE } from '../cast/index.js'

const STAGE = { size: [256, 160], origin: [128, 140], fps: 30, loop: true }
const TALL = { size: [256, 160], origin: [128, 150], fps: 30, loop: true }
const HUMANOID = ['S', 'M', 'L'], SM = ['S', 'M']
const INK = C('#140c18')
const WOOD = ['#2a160a', '#5a3018', '#8a5428', '#b8803e', '#e0b070'].map(C)
const STONE = ['#1e1a28', '#3a3648', '#5a566c', '#868298', '#b8b4c8'].map(C)
const STRAW = ['#5a3a10', '#8a6020', '#c09238', '#e8c060', '#fff0a0'].map(C)
const DIRT = ['#2b2218', '#4f3f2c', '#6e5a40', '#927a58', '#b89f78', '#dcc8a2'].map(C)
const STEEL = ['#2a2e3a', '#4a5262', '#7a8496', '#b4bccb', '#eef2f8'].map(C)
const STAND = { nf: [6, 0], ff: [-6, 0], nh: [8, -38], fh: [-6, -40], lean: 0, crouch: 0, tilt: 0, eyes: 'open', mouth: 'smile' }
const GUARD = { nh: [12, -44], fh: [3, -47], nf: [9, 0], ff: [-9, 0], lean: 6, crouch: 0, weapon: 0, eyes: 'open', mouth: 'flat', look: [0.6, 0] }
// Rival idle bob: two breaths per loop so it always loops cleanly.
const IDLE_FOE = (t, D) => { const b = Math.sin((TAU * 2 * t) / D); return { nh: [8, -40], fh: [-6, -42], nf: [7, 0], ff: [-7, 0], lean: 2 + b * 1.5, crouch: b * 0.8, lift: 0, flash: 0, eyes: 'open', mouth: 'flat' } }
// Blend a rival pose back to its idle by w (numbers and [x, y] pairs).
function settle(fx, t, D, w) { if (w <= 0) return fx; const o = { ...fx }, id = IDLE_FOE(t, D); for (const k in id) { const a = fx[k] ?? id[k], b = id[k]; o[k] = typeof b === 'number' ? lerp(a, b, w) : Array.isArray(b) ? [lerp(a[0], b[0], w), lerp(a[1], b[1], w)] : w < 0.5 ? a : b } return o }
const hash = (a, b = 0) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }

// ---------- helpers
// Secondary-motion clock for the cast (tails, capes, hair): periodic over the loop so it never jumps.
const lt = x => 8 * Math.sin((TAU * x.t) / x.D)
// World position of a joint ('nh', 'fh', 'chest', 'shN', 'head' ...) of the cast in a pose.
function at(x, pose, key) { const Q = { ...POSE, ...pose }, q = joints(x.spec, Q)[key]; return [Q.x + (Q.face < 0 ? -1 : 1) * q[0], Q.y - Q.lift + q[1]] }
// Shaded block with an ink outline; grain adds wood streaks.
function slab(p, x, y, w, h, R, grain = false) {
  x = Math.round(x); y = Math.round(y)
  p.rect(x, y, w, h, INK); p.rect(x + 1, y + 1, w - 2, h - 2, R[2])
  p.rect(x + 1, y + 1, w - 2, 1, R[4]); p.rect(x + 1, y + 2, 1, h - 3, R[3])
  p.rect(x + 1, y + h - 2, w - 2, 1, R[1]); p.rect(x + w - 2, y + 2, 1, h - 3, R[1])
  if (grain) for (let gy = y + 3; gy < y + h - 2; gy += 2) for (let gx = x + 3; gx < x + w - 4; gx += 7) { const L = 2 + Math.floor(hash(gx, gy) * 4); if (hash(gy, gx) > 0.45) p.rect(gx, gy, Math.min(L, x + w - 3 - gx), 1, R[1]) }
}
// Brick wall: dark mortar, every brick lit top-left.
function bricks(p, x0, y0, x1, y1, R, bw = 16, bh = 8) {
  p.rect(x0, y0, x1 - x0, y1 - y0, INK); p.rect(x0 + 1, y0 + 1, x1 - x0 - 2, y1 - y0 - 2, R[0])
  for (let y = y0 + 1, r = 0; y < y1 - 1; y += bh, r++) for (let bx = x0 + 1 - (r % 2 ? bw / 2 : 0); bx < x1 - 1; bx += bw) {
    const a = Math.max(bx, x0 + 1), b = Math.min(bx + bw - 1, x1 - 1), h = Math.min(bh - 1, y1 - 1 - y)
    if (b - a < 2 || h < 2) continue
    p.rect(a, y, b - a, h, R[2]); p.rect(a, y, b - a, 1, R[4]); p.rect(a, y + 1, 1, h - 1, R[3]); p.rect(a, y + h - 1, b - a, 1, R[1])
    if (hash(bx, y) > 0.6) p.px(a + 3 + Math.floor(hash(y, bx) * (b - a - 6)), y + 3, R[1])
  }
}
// A rock chunk: shadow side, body, lit cap, glint.
function rock(p, x, y, r, R = STONE) {
  p.circle(x, y, r + 1, INK); p.circle(x + 0.5, y + 0.5, r, R[1]); p.circle(x - r * 0.2, y - r * 0.2, r * 0.75, R[2])
  p.circle(x - r * 0.4, y - r * 0.4, r * 0.35, R[3]); p.px(x - r * 0.5, y - r * 0.6, R[4])
}
// Three-tone dust puff (shadow offset, body, lit top-left).
function puff(p, x, y, r, a = 1, R = DIRT) { p.disc(x + 1, y + 1, r, R[2], 0.5 * a); p.disc(x, y, r * 0.9, R[4], 0.6 * a); p.disc(x - r * 0.3, y - r * 0.35, r * 0.5, R[5], 0.6 * a) }
// Ellipse outline (side view of a ring on the floor), back half dimmer.
function oval(p, x, y, rx, ry, w, front, back) { const n = Math.ceil(rx * 3); for (let k = 0; k < w; k++) for (let i = 0; i < n; i++) { const a = (i / n) * TAU, s = Math.sin(a); p.px(x + Math.cos(a) * (rx - k), y + s * Math.max(1, ry - k * 0.4), s > 0 ? front : back) } }
// Straw training dummy on a post; age since last hit rocks it.
function dummy(p, x, age, face = 1) {
  const r = age > 0 && age < 1.5 ? Math.sin(age * 16) * Math.exp(-age * 3.2) * 0.5 * face : 0, c = Math.cos(r), s = Math.sin(r)
  const R = (dx, dy) => [x + dx * c - dy * s, dy * c + dx * s], hot = age > 0 && age < 0.06
  slab(p, x - 9, -4, 18, 5, WOOD)
  const [px0, py0] = R(0, -4), [px1, py1] = R(0, -40)
  for (let i = -1; i <= 1; i++) p.line(px0 + i, py0, px1 + i, py1, i < 0 ? WOOD[3] : i ? WOOD[1] : WOOD[2])
  const [ax0, ay0] = R(-13, -40), [ax1, ay1] = R(13, -40)
  p.line(ax0, ay0 - 1, ax1, ay1 - 1, INK); p.line(ax0, ay0, ax1, ay1, WOOD[3]); p.line(ax0, ay0 + 1, ax1, ay1 + 1, WOOD[1])
  for (const [tx, ty] of [[ax0, ay0], [ax1, ay1]]) { p.circle(tx, ty, 3, INK); p.circle(tx, ty, 2, hot ? W : STRAW[3]) }
  const [bx, by] = R(0, -30)
  p.ellipse(bx, by, 10, 13, INK); p.ellipse(bx, by, 9, 12, hot ? W : STRAW[2]); p.ellipse(bx - 2, by - 3, 6, 8, hot ? W : STRAW[3]); p.ellipse(bx - 4, by - 6, 2, 3, STRAW[4])
  if (!hot) { p.ellipse(bx + 1, by + 1, 4, 5, C('#d8382a')); p.ellipse(bx + 1, by + 1, 2, 3, C('#fff0d0')); for (const dy of [-9, 8]) { const [l0, m0] = R(-8, dy - 30), [l1, m1] = R(8, dy - 30); p.line(l0, m0, l1, m1, WOOD[1]) } }
  const [hx, hy] = R(0, -51)
  p.circle(hx, hy, 8, INK); p.circle(hx, hy, 7, hot ? W : C('#b8986a')); p.circle(hx - 2, hy - 2, 4, hot ? W : C('#d8bc8a'))
  if (!hot) for (const ex of [-3, 3]) { p.px(hx + ex - 1, hy - 1, INK); p.px(hx + ex + 1, hy + 1, INK); p.px(hx + ex + 1, hy - 1, INK); p.px(hx + ex - 1, hy + 1, INK) }
}
// Straw bits thrown off a dummy.
function straw(p, x, y, age, seed, dir = 1) { for (let i = 0; i < 9; i++) { const R = rng(seed * 31 + i), vx = R.range(20, 110) * dir, vy = R.range(-130, -40), life = 0.8; if (age > 0 && age < life) { const qx = x + vx * age, qy = Math.min(-1, y + vy * age + 300 * age * age); p.line(qx, qy, qx + 2, qy - 1, STRAW[2 + (i % 3)]) } } }
// Ground crack lines spreading from a point (cool from hot to soot).
function cracks(p, x, age, heat) { for (let k = 0; k < 6; k++) { const dir = k % 2 ? 1 : -1, len = (14 + hash(k, 9) * 22) * ease.outCubic(seg(age, 0, 0.15)); let cx = x, cy = 0; for (let s = 0; s < len; s += 3) { const nx = cx + dir * 3, ny = clamp(cy + (hash(k, s) - 0.45) * 2.4, 0, 6); p.line(cx, cy, nx, ny, heat > 0.5 ? C('#ffc764') : heat > 0.2 ? C('#a4502a') : INK); cx = nx; cy = ny } } }

// ---------- movement
const TUCK = { crouch: 7, lean: 10, nf: [9, -14], ff: [-3, -9], nh: [12, -56], fh: [-6, -54], mouth: 'open' }
const CLING = { crouch: 11, lean: -12, nf: [11, -9], ff: [7, -17], nh: [-4, -50], fh: [-12, -44], mouth: 'grit', eyes: 'angry' }
export const wallJump = {
  id: 'movement/wall-jump', name: 'Wall jump', ...TALL, duration: 3.5, scene: 'tower',
  desc: 'Kicks off one wall, then the other, zig-zagging up the shaft to land on the ledge, then hops down to go again.',
  tags: ['wall-jump', 'platformer', 'climb', 'air'],
  cast: { default: 'cat', rigs: SM },
  draw(p, t, x) {
    const L = -52, RW = 44, TOP = -56
    bricks(p, -132, -154, L, 0, STONE); p.rect(L - 2, -154, 1, 154, STONE[1])
    bricks(p, RW, TOP, 132, 0, STONE); slab(p, RW - 2, TOP - 4, 90, 5, STONE)
    p.rect(L - 12, -96, 4, 10, WOOD[1]); p.ellipse(L - 10, -100, 3, 5, C('#ffb02c')); p.ellipse(L - 10, -99, 1, 3, C('#fff0a0')); p.glow(L - 10, -100, 26, C('#ff8a2a'), 0.3 + 0.05 * Math.sin(t * 11))
    const j1 = seg(t, 0.25, 0.5), j2 = seg(t, 0.6, 0.92), j3 = seg(t, 1.02, 1.42), dn = seg(t, 2.2, 2.6), wk = seg(t, 2.72, 3.3)
    let ax, lift, face = 1
    if (t < 0.25) { ax = -8; lift = 0 } else if (t < 0.5) { ax = lerp(-8, 34, ease.outQuad(j1)); lift = 16 * ease.outQuad(j1) }
    else if (t < 0.6) { ax = 34; lift = 16 - 2 * seg(t, 0.5, 0.6) } else if (t < 0.92) { ax = lerp(34, -42, ease.outQuad(j2)); lift = lerp(14, 40, ease.outQuad(j2)) + Math.sin(j2 * Math.PI) * 6; face = -1 }
    else if (t < 1.02) { ax = -42; lift = 40 - 2 * seg(t, 0.92, 1.02); face = -1 } else if (t < 1.42) { ax = lerp(-42, 66, ease.outQuad(j3)); lift = lerp(38, 56, j3) + Math.sin(j3 * Math.PI) * 16 }
    else if (t < 2.2) { ax = 66; lift = 56 } else if (t < 2.6) { ax = lerp(66, 14, ease.outQuad(dn)); lift = lerp(56, 0, ease.inQuad(dn)) + Math.sin(dn * Math.PI) * 12; face = -1 }
    else if (t < 2.72) { ax = 14; lift = 0; face = -1 } else { ax = lerp(14, -8, wk); lift = 0; face = t < 3.32 ? -1 : 1 }
    const pose = t < 0.25 ? track(t, [[0, STAND], [0.22, { ...STAND, crouch: 9, lean: 14, nh: [-2, -30], fh: [-10, -32] }]])
      : t < 0.5 ? track(t, [[0.25, { ...TUCK, crouch: -2, nf: [4, -2], ff: [-8, -8], nh: [10, -64] }], [0.5, CLING]])
      : t < 0.6 ? CLING : t < 0.92 ? track(t, [[0.6, { ...TUCK, crouch: 0, nf: [4, -4], ff: [-10, -10] }], [0.92, CLING]])
      : t < 1.02 ? CLING : t < 1.42 ? track(t, [[1.02, { ...TUCK, crouch: 0, nf: [4, -4], ff: [-10, -10] }], [1.25, TUCK], [1.42, { ...STAND, crouch: 4 }]])
      : t < 2.2 ? track(t, [[1.42, { ...STAND, crouch: 10, lean: 10, nh: [6, -30] }], [1.6, STAND], [1.75, { ...STAND, nh: [10, -82], eyes: 'happy', mouth: 'open' }], [2.0, { ...STAND, nh: [10, -82], eyes: 'happy', mouth: 'open' }], [2.2, STAND]])
      : t < 2.72 ? track(t, [[2.2, { ...STAND, crouch: 6 }], [2.35, { ...TUCK, crouch: 0 }], [2.6, { ...STAND, crouch: 10, lean: 10 }], [2.72, STAND]])
      : { ...STAND, ...(t < 3.32 ? stride(wk * 2, false) : {}) }
    x.shadow(ax, ax > RW ? TOP : 0, 12 * x.k, ax > RW ? Math.max(0, lift - 56) : lift)
    if ([j1, j2, j3].some(u => u > 0.05 && u < 0.8)) smear(p, [[ax - face * 26, -lift - 30], [ax - face * 8, -lift - 40]], W, 0.5)
    impact(p, x.sw, RW, -16, t - 0.5, { size: 0.45, n: 5, seed: 11, dir: -1 }); impact(p, x.sw, L, -40, t - 0.92, { size: 0.45, n: 5, seed: 12 })
    dust(p, RW, -16, t - 0.55, { n: 6, dir: -1, seed: 3 }); dust(p, L, -40, t - 0.97, { n: 6, dir: 1, seed: 4 })
    dust(p, 66, TOP, t - 1.42, { n: 7, seed: 5 }); dust(p, 14, 0, t - 2.6, { n: 7, seed: 6 })
    x.cast({ t: lt(x), ...pose, x: ax, lift, face })
  },
}

export const slide = {
  id: 'movement/slide', name: 'Slide', ...STAGE, duration: 2.2, scene: 'dungeon',
  desc: 'Sprints in, drops into a low slide under a beam with a trail of dust, and pops back up running.',
  tags: ['slide', 'run', 'dodge', 'platformer'],
  cast: { default: 'fox-courier', rigs: SM },
  draw(p, t, x) {
    // beam on two posts set back from the path
    for (const bx of [-16, 46]) { slab(p, bx - 3, -50, 7, 47, WOOD.map((c, i) => WOOD[Math.max(0, i - 1)])); slab(p, bx - 6, -6, 13, 5, STONE) }
    const S0 = 0.62, S1 = 1.3, sl = seg(t, S0, S1)
    let ax, pose
    if (t < S0) { ax = lerp(-150, -46, t / S0); pose = { ...stride((t / S0) * 2.5 % 1), mouth: 'smile' } }
    else if (t < S1) { ax = lerp(-46, 84, ease.outQuad(sl)); pose = track(t, [[S0, { ...stride(0.25), crouch: 10 }], [S0 + 0.1, { crouch: 26, lean: -74, tilt: 30, nf: [28, -3], ff: [14, -1], nh: [8, -26], fh: [-26, -6], mouth: 'grit' }], [S1 - 0.1, { crouch: 25, lean: -70, tilt: 30, nf: [26, -3], ff: [12, -1], nh: [10, -28], fh: [-24, -6], mouth: 'open', eyes: 'happy' }], [S1, { ...stride(0.1), crouch: 8, lean: 6 }]]) }
    else { const u = (t - S1) / (2.2 - S1); ax = lerp(84, 160, u); pose = { ...stride((u * 2.2) % 1), mouth: 'smile' } }
    const hop = t > S1 && t < S1 + 0.25 ? Math.sin(seg(t, S1, S1 + 0.25) * Math.PI) * 8 : 0
    x.shadow(ax, 0, 13 * x.k, hop)
    if (t > S0 && t < S1) { for (let i = 0; i < 10; i++) { const at0 = S0 + i * 0.06; if (at0 < t) dust(p, lerp(-46, 84, ease.outQuad(seg(at0, S0, S1))) + 22, 0, t - at0, { n: 3, dir: -1, size: 0.8, seed: i }) } for (let i = 0; i < 3; i++) { const sx = ax + 30 + i * 2; p.line(sx, -1 - i, sx - 6 - i * 4, -1 - i, i ? STRAW[3] : W) } }
    for (let i = 0; i < 6; i++) { const at0 = S1 + 0.1 + i * 0.14; dust(p, lerp(84, 160, (at0 - S1) / 0.9), 0, t - at0, { n: 2, dir: -1, size: 0.6, seed: 20 + i }) }
    if (t < S0) for (let i = 1; i <= 3; i++) p.line(ax - 22 - i * 8, -46 - i * 7, ax - 34 - i * 10, -46 - i * 7, W, 0.35)
    x.cast({ t: lt(x), ...pose, x: ax, lift: hop, face: 1 })
    slab(p, -22, -56, 76, 8, WOOD, true); for (const bx of [-16, 46]) { p.circle(bx, -52, 1.5, STEEL[1]); p.px(bx - 1, -53, STEEL[4]) }
  },
}

export const ladderClimb = {
  id: 'movement/ladder-climb', name: 'Ladder climb', ...TALL, origin: [128, 153], duration: 4.2, scene: 'wall',
  desc: 'Climbs a wooden ladder hand over hand, steps onto the scaffold, waves, then slides back down the rails.',
  tags: ['climb', 'ladder', 'platformer', 'wave'],
  cast: { default: 'fox-courier', rigs: SM },
  draw(p, t, x) {
    const LX = -12, TOP = -54
    // scaffold deck and posts
    for (const bx of [34, 104]) slab(p, bx, TOP, 6, -TOP, WOOD.map((c, i) => WOOD[Math.max(0, i - 1)]))
    p.line(38, TOP + 4, 106, -4, WOOD[1]); p.line(38, TOP + 5, 106, -3, WOOD[0])
    slab(p, -2, TOP, 134, 7, WOOD, true); slab(p, 84, TOP - 16, 18, 16, WOOD, true); p.line(85, TOP - 15, 100, TOP - 2, WOOD[1]); p.line(100, TOP - 15, 85, TOP - 2, WOOD[1])
    // the ladder, face-on behind the climber
    for (let j = 1; j * 9 <= 66; j++) { p.rect(LX - 7, -j * 9 - 1, 14, 3, INK); p.rect(LX - 7, -j * 9, 14, 1, WOOD[3]) }
    for (const rx of [LX - 9, LX + 6]) slab(p, rx, -68, 4, 68, WOOD)
    const climb = seg(t, 0.3, 1.5), step = Math.min(2.999, climb * 3), i = Math.floor(step), s = ease.inOutCubic(step - i)
    let ax = LX, lift = 0, pose, face = 1
    if (t < 0.3) { pose = { nh: [8, -58], fh: [4, -40], nf: [5, -18], ff: [3, 0], lean: 4, crouch: 0, tilt: 0, eyes: 'open', mouth: 'smile' } }
    else if (t < 1.5) {
      lift = 18 * (i + s)
      const grip = [8, lerp(-58, -40, s)], reach = [8 + Math.sin(s * Math.PI) * 4, lerp(-40, -58, s)], push = [5, lerp(-18, 0, s)], raise = [5 + Math.sin(s * Math.PI) * 3, lerp(0, -18, s) - Math.sin(s * Math.PI) * 3]
      pose = i % 2 ? { nh: reach, fh: grip, nf: raise, ff: push, lean: 4 } : { nh: grip, fh: reach, nf: push, ff: raise, lean: 4 }
      pose.mouth = 'flat'
    } else if (t < 1.9) { const u = seg(t, 1.5, 1.85); ax = lerp(LX, 22, ease.inOutQuad(u)); lift = 54 + Math.sin(u * Math.PI) * 4; pose = track(t, [[1.5, { nh: [8, -40], fh: [8, -58], nf: [5, 0], ff: [5, -18], lean: 4 }], [1.7, { ...STAND, crouch: -2, nf: [8, -6], ff: [-4, -8], nh: [12, -50] }], [1.85, { ...STAND, crouch: 8 }], [1.9, STAND]]) }
    else if (t < 2.9) { ax = 22; lift = 54; const w = Math.sin(t * 14) * sm(2.0, 2.15, t) * (1 - sm(2.7, 2.85, t)); pose = { ...STAND, nh: [14 + w * 6, -88 + Math.abs(w) * 3], fh: [-6, -36], eyes: 'happy', mouth: 'open', tilt: w * 4, crouch: Math.sin(t * 4) * 0.8 } }
    else if (t < 3.2) { const u = seg(t, 2.9, 3.2); ax = lerp(22, LX, ease.inOutQuad(u)); lift = 54 + Math.sin(u * Math.PI) * 4; pose = track(t, [[2.9, { ...STAND, crouch: 6 }], [3.05, { ...STAND, nf: [6, -10], ff: [-4, -6], nh: [12, -56], fh: [4, -56] }], [3.2, { nh: [7, -50], fh: [5, -52], nf: [6, -8], ff: [3, -2], lean: 2 }]]) }
    else if (t < 3.6) { const u = seg(t, 3.2, 3.6); lift = 54 * (1 - ease.inQuad(u)); pose = { nh: [7, -50], fh: [5, -52], nf: [6, -8], ff: [3, -2], lean: 2, mouth: 'open', eyes: 'happy' } }
    else pose = track(t, [[3.6, { ...STAND, crouch: 10, lean: 8, nh: [8, -40], fh: [4, -36] }], [3.85, { ...STAND, nh: [8, -48], fh: [4, -40] }], [4.2, { nh: [8, -58], fh: [4, -40], nf: [5, -18], ff: [3, 0], lean: 4, crouch: 0, tilt: 0, eyes: 'open', mouth: 'smile' }]])
    x.shadow(ax, ax > 0 ? TOP : 0, 12 * x.k, ax > 0 ? lift - 54 : lift)
    if (t > 3.2 && t < 3.6) { const hy = -lift - 50 * x.k; for (let k = 0; k < 3; k++) x.sw.add(P.SPARK, LX + 6, hy + k * 4, 30, -40, (t * 7 + k * 0.3) % 1, 1, 0, 1); for (let k = 0; k < 3; k++) p.line(LX - 16 - k * 3, hy - 8 - k * 6, LX - 16 - k * 3, hy - 22 - k * 6, W, 0.5) }
    dust(p, LX, 0, t - 3.6, { n: 8, seed: 7 }); dust(p, 22, TOP, t - 1.85, { n: 5, size: 0.7, seed: 8 })
    x.cast({ t: lt(x), ...pose, x: ax, lift, face })
  },
}

// Tucked rolling ball: torso spins a full turn around a centre that rolls along the floor.
function ballPose(x, a, cx) {
  const S = x.spec.skel, k = x.k, T = S.torso * k, R = T * 0.55, cy = -R - 6 * k
  const d = [Math.sin(a), -Math.cos(a)], v = [Math.cos(a), Math.sin(a)], hip = [cx - d[0] * T * 0.5, cy - d[1] * T * 0.5]
  const crouch = (hip[1] + S.hip * k) / k, lean = (a * 180) / Math.PI, px = hip[0] - lean * 0.15
  const loc = (wx, wy, foot) => (foot ? [(wx - px) / k, Math.min(0, wy)] : [(wx - px) / k, (wy - crouch * k * 0.3) / k])
  const ft = [hip[0] + v[0] * 9 * k - d[0] * 4 * k, hip[1] + v[1] * 9 * k - d[1] * 4 * k], hd = [cx + v[0] * 9 * k, cy + v[1] * 9 * k]
  return { x: px, lean, crouch, tilt: 20, nf: loc(ft[0], ft[1], 1), ff: loc(ft[0] - d[0] * 3, ft[1] - d[1] * 3, 1), nh: loc(hd[0], hd[1]), fh: loc(hd[0] - d[0] * 4, hd[1] - d[1] * 4), eyes: 'closed', mouth: 'grit', cy }
}
export const dodgeRoll = {
  id: 'movement/dodge-roll', name: 'Dodge roll', ...STAGE, duration: 2.6, scene: 'dungeon',
  desc: 'Spots an arrow coming, tucks into a forward roll under it, pops up and glances back as it whistles past.',
  tags: ['roll', 'dodge', 'evade', 'arrow'],
  cast: { default: 'elf-archer', rigs: HUMANOID },
  draw(p, t, x) {
    const R0 = 0.7, R1 = 1.15, ru = seg(t, R0, R1), AY = -62 * Math.max(0.9, x.k)
    let ax, pose, face = 1
    if (t < R0) { ax = -60; pose = track(t, [[0, GUARD], [0.45, { ...GUARD, look: [1, 0], eyes: 'open', mouth: 'o' }], [R0, { ...GUARD, crouch: 12, lean: 24, nh: [14, -30], fh: [4, -32], mouth: 'grit' }]]) }
    else if (t < R1) { const b = ballPose(x, ease.inOutQuad(ru) * TAU, lerp(-50, 10, ru)); ax = b.x; pose = b }
    else if (t < 1.9) { ax = lerp(16, 22, seg(t, R1, 1.4)); pose = track(t, [[R1, { ...GUARD, crouch: 14, lean: 20, nh: [14, -30] }], [1.4, GUARD], [1.55, { ...GUARD, mouth: 'smile', look: [-1, 0] }], [1.9, { ...GUARD, mouth: 'smile' }]]); face = t > 1.5 ? -1 : 1 }
    else { const u = seg(t, 1.9, 2.45); ax = lerp(22, -60, u); face = t < 2.47 ? -1 : 1; pose = { ...GUARD, ...(t < 2.45 ? { ...stride(u * 2, false), lean: 4 } : {}) } }
    x.shadow(t > R0 && t < R1 ? lerp(-50, 10, ru) : ax, 0, 13 * x.k)
    if (t > 0.35 && t < 0.62) { const hx = -60, hy = Math.max(-124, -100 * x.k) - 6 * ease.outBack(seg(t, 0.35, 0.45)); p.rect(hx - 2, hy - 9, 5, 13, INK); p.rect(hx - 1, hy - 8, 3, 7, C('#ff4a3a')); p.rect(hx - 1, hy, 3, 3, C('#ff4a3a')); p.px(hx - 1, hy - 8, C('#ffb0a0')) }
    // the arrow: flies in from the right and out past the left edge
    const ex = 150 - 330 * (t - 0.5)
    if (t > 0.5 && ex > -150) { smear(p, [[ex + 70, AY], [ex + 22, AY]], W, 0.6); smear(p, [[ex + 50, AY + 2], [ex + 22, AY + 2]], C('#9ad0ff'), 0.5); p.rect(ex, AY - 1, 22, 3, INK); p.rect(ex + 1, AY, 20, 1, WOOD[3]); p.poly([[ex - 6, AY + 0.5], [ex + 2, AY - 3.5], [ex + 2, AY + 4.5]], INK); p.poly([[ex - 4, AY + 0.5], [ex + 1, AY - 2], [ex + 1, AY + 3]], STEEL[3]); p.px(ex - 2, AY, W); for (const dy of [-3, 3]) { p.line(ex + 16, AY, ex + 23, AY + dy, C('#9a1a14')); p.line(ex + 17, AY, ex + 22, AY + dy * 0.7, C('#ff6a4a')) } }
    if (t > R0 && t < R1) { const cx = lerp(-50, 10, ru), b = ballPose(x, 0, 0), a0 = ease.inOutQuad(ru) * TAU; for (let q = 0; q < 22; q++) { const a = a0 - q * 0.14 - Math.PI / 2, r = -b.cy + 5; for (let w = 0; w < (q < 10 ? 2 : 1); w++) p.px(cx + Math.cos(a) * (r - w), b.cy + Math.sin(a) * (r - w), q < 5 ? W : C('#b8d8ff')) } dust(p, cx - 6, 0, (t - R0) % 0.12, { n: 2, dir: -1, size: 0.6, seed: Math.floor(t * 9) }) }
    dust(p, -60, 0, t - R0, { n: 6, dir: -1, seed: 2 }); dust(p, 16, 0, t - R1, { n: 7, dir: 1, seed: 3 })
    if (t > 1.5 && t < 1.95) { const u = seg(t, 1.5, 1.95), sx = ax - 8, sy = -92 * x.k + u * 6; p.circle(sx, sy, 2, C('#8ad0ff')); p.px(sx, sy - 2, C('#8ad0ff')); p.px(sx - 1, sy - 1, W) }
    x.cast({ t: lt(x), ...pose, x: ax, face })
  },
}

// A cape that hangs folded or spreads into a glider canopy behind the shoulders.
const CAPE = ['#3a0a1a', '#6a1428', '#a82a3a', '#d8504a', '#ff8a6a'].map(C)
function cape(p, A, F, open, t) {
  if (open < 0.05) { p.poly([[A[0] - 1, A[1]], [A[0] - 9, A[1] + 26], [A[0] - 2, A[1] + 24], [A[0] + 2, A[1] + 2]], CAPE[1]); p.line(A[0] - 1, A[1], A[0] - 9, A[1] + 26, CAPE[3]); p.line(A[0] - 10, A[1] + 27, A[0] - 2, A[1] + 25, INK); return }
  const q = (a, c, b, u) => [(1 - u) * (1 - u) * a[0] + 2 * u * (1 - u) * c[0] + u * u * b[0], (1 - u) * (1 - u) * a[1] + 2 * u * (1 - u) * c[1] + u * u * b[1]]
  const f = [lerp(A[0], F[0], open), lerp(A[1], F[1], open)], B = [A[0] - 58 * open, A[1] + 4], n = 10, top = [], bot = []
  for (let i = 0; i <= n; i++) { const u = i / n; top.push(q(f, [A[0] - 8, A[1] - 22 * open], B, u)); const b = q(f, [A[0] - 16, A[1] + 34 * open], B, u); bot.push([b[0], b[1] + Math.sin(t * 16 + i * 1.3) * 2 * Math.sin(u * Math.PI)]) }
  p.poly([...top, ...bot.slice().reverse()].map(([a, b]) => [a + 1, b + 1]), INK); p.poly([...top, ...bot.slice().reverse()], CAPE[1])
  p.poly([...top, ...top.slice().reverse().map(([a, b], i) => [a, b + 4])], CAPE[2]); p.poly([...top, ...top.slice().reverse().map(([a, b]) => [a, b + 1.5])], CAPE[3])
  for (let i = 1; i <= n; i++) { p.line(top[i - 1][0], top[i - 1][1] - 1, top[i][0], top[i][1] - 1, INK); p.line(top[i - 1][0], top[i - 1][1], top[i][0], top[i][1], CAPE[4]) }
  for (let i = 2; i < n; i += 2) p.line(top[i][0], top[i][1] + 4, bot[i][0], bot[i][1] - 2, CAPE[0])
  p.circle(f[0], f[1], 1.5, C('#ffd23a'))
}
const ROCK = ['#241a14', '#45342a', '#6a5444', '#917a64', '#bca68a'].map(C)
export const capeGlide = {
  id: 'movement/cape-glide', name: 'Cape glide', ...TALL, duration: 3.4, scene: 'meadow',
  desc: 'Runs off a cliff edge, throws open a cape and glides down on the wind, flares and lands softly.',
  tags: ['glide', 'cape', 'fall', 'air', 'platformer'],
  cast: { default: 'brawler', rigs: SM },
  draw(p, t, x) {
    const CX = -54, CY = -44
    // cliff: banded rock face, shaded edge, cracks, grass lip
    for (let y = CY; y < 1; y++) { const e = CX + Math.round(Math.sin(y * 0.35) * 1.5 + Math.sin(y * 0.11) * 2 - (y - CY) * 0.08), b = (y - CY) % 11
      p.rect(-140, y, e + 140, 1, y > -8 ? ROCK[1] : b === 3 ? ROCK[3] : b === 4 ? ROCK[1] : ROCK[2]); p.rect(e - 5, y, 4, 1, ROCK[1]); p.px(e - 1, y, INK) }
    for (const c0 of [-120, -98, -76]) for (let y = CY + 5; y < -6; y++) if (hash(c0, y) > 0.35) p.px(c0 + Math.round(Math.sin(y * 0.3 + c0) * 1.5), y, ROCK[0])
    p.rect(-140, CY - 2, CX + 141, 4, C('#3a8a32')); p.rect(-140, CY - 2, CX + 141, 1, C('#7ad05a')); for (let gx = -138; gx < CX + 1; gx += 3) p.px(gx, CY - 3, C(hash(gx) > 0.5 ? '#6ac04a' : '#4aa03a'))
    for (let i = 0; i < 4; i++) p.line(CX - 1 - i * 2, CY + 1, CX - 1 - i * 2, CY + 3 + (i % 2) * 3, C('#3a8a32'))
    const run = seg(t, 0, 0.7), jmp = seg(t, 0.7, 0.95), gl = seg(t, 0.95, 2.45), out = seg(t, 2.85, 3.4)
    let ax, lift, pose, open = 0
    if (t < 0.7) { ax = lerp(-150, -64, run); lift = -CY; pose = { ...stride((run * 3) % 1), mouth: 'smile' } }
    else if (t < 0.95) { ax = lerp(-64, -40, jmp); lift = -CY + Math.sin(jmp * Math.PI * 0.6) * 10; pose = { ...TUCK, crouch: 0, nf: [6, -6], ff: [-8, -12], nh: [20, -62], fh: [-14, -60] }; open = sm(0.82, 0.95, t) }
    else if (t < 2.45) { ax = lerp(-40, 64, gl); lift = lerp(-CY + 8, 2, ease.inOutSine(gl)) + Math.sin(gl * TAU * 1.5) * 4 * (1 - gl); open = 1; pose = { crouch: 0, lean: 16 + Math.sin(t * 3) * 3, nh: [22, -64], fh: [-16, -62], nf: [2, -6], ff: [-10, -12], mouth: 'smile', eyes: 'happy' } }
    else if (t < 2.85) { ax = lerp(64, 70, seg(t, 2.45, 2.6)); lift = 2 * (1 - seg(t, 2.45, 2.55)); open = 1 - sm(2.5, 2.8, t); pose = track(t, [[2.45, { lean: -10, nh: [22, -64], fh: [-16, -62], nf: [8, -4], ff: [-4, -2] }], [2.6, { ...STAND, crouch: 6, lean: 4 }], [2.85, { ...STAND, mouth: 'smile' }]]) }
    else { ax = lerp(70, 156, out); lift = 0; pose = { ...stride((out * 2) % 1), mouth: 'smile' } }
    const ground = ax < CX ? CY : 0
    x.shadow(ax, ground, 12 * x.k, lift + ground)
    const PP = { ...pose, x: ax, lift, face: 1 }, ch = at(x, PP, 'chest')
    cape(p, [ch[0] - 1, ch[1] + 1], at(x, PP, 'nh'), open, t)
    if (t > 0.95 && t < 2.45) for (let i = 0; i < 4; i++) { const R = rng(i), u = (t * 1.6 + R.next()) % 1, wy = -120 + i * 24 + Math.sin(u * 6) * 3; p.line(110 - u * 240, wy, 96 - u * 240, wy, W, 0.45 * Math.sin(u * Math.PI)) }
    for (let i = 0; i < 3; i++) { const R = rng(40 + i), u = (t * 0.5 + R.next()) % 1, lx = -110 + u * 240, ly = -110 + i * 30 + Math.sin(u * 9 + i) * 8; p.rect(lx, ly, 2, 1, C('#6ac04a')); p.px(lx, ly - 1, C('#9ae07a')) }
    dust(p, 66, 0, t - 2.47, { n: 5, size: 0.7, seed: 9 })
    if (t > 0.84 && t < 1.15) { const u = seg(t, 0.84, 1.15); for (let i = 0; i < 3; i++) { const an = -2.4 + i * 0.5; p.line(ch[0] - 20 + Math.cos(an) * (10 + u * 22), ch[1] + Math.sin(an) * (10 + u * 22), ch[0] - 20 + Math.cos(an) * (14 + u * 26), ch[1] + Math.sin(an) * (14 + u * 26), W, 1 - u) } }
    x.cast({ t: lt(x), ...pose, x: ax, lift, face: 1 })
  },
}

// ---------- melee
// Rival recoil after a hit at hitT, pushed back by push.
function recoil(t, D, a, x0, push = 26) {
  if (a < 0) return { x: x0, ...IDLE_FOE(t, D) }
  const back = push * ease.outCubic(clamp(a / 0.35)) * (1 - sm(0.8, 1.3, a))
  return settle({ x: x0 + back, flash: a < 0.06 ? 1 : 0, eyes: a < 0.6 ? 'hurt' : 'open', mouth: a < 0.6 ? 'open' : 'flat', lean: -14 * (1 - sm(0.3, 0.9, a)), nh: [-6, -52], fh: [-14, -48], nf: [12, 0], ff: [-4, 0], crouch: 3 * (1 - sm(0.3, 0.9, a)) }, t, D, sm(0.9, 1.3, a))
}
const BLUE = ['#ffffff', '#e0f4ff', '#9ad0ff', '#4a8aff', '#2a3aa8'].map(C)
export const spinAttack = {
  id: 'melee/spin-attack', name: 'Spin attack', ...STAGE, duration: 2.6, scene: 'dojo',
  desc: 'Crouches to charge, then whirls the blade in two full circles of light that smack the dummies on both sides.',
  tags: ['spin', 'sword', 'charge', 'combat', 'aoe'],
  cast: { default: 'frog-knight', rigs: HUMANOID },
  shake: t => (t > 0.86 && t < 1.4 && Math.floor(t * 20) % 3 === 0 ? 1.5 : 0),
  draw(p, t, x) {
    const S0 = 0.75, S1 = 1.35, su = seg(t, S0, S1), th = su * 2 * TAU, k = x.k, cy = -40 * k, DX = Math.round(40 + 18 * k), RR = DX - 8
    const HL = [S0 + 0.15, S0 + 0.45], HR = [S0 + 0.3, S0 + 0.6], lastL = Math.max(-9, ...HL.filter(h => t >= h)), lastR = Math.max(-9, ...HR.filter(h => t >= h))
    dummy(p, -DX, t - lastL, -1); dummy(p, DX, t - lastR, 1)
    let pose, face = 1
    if (t < S0) pose = track(t, [[0, GUARD], [0.2, GUARD], [0.55, { ...GUARD, crouch: 10, lean: 16, nh: [-12, -30], fh: [-8, -34], weapon: 60, eyes: 'closed', mouth: 'grit' }], [S0, { ...GUARD, crouch: 10, lean: 16, nh: [-14, -30], fh: [-8, -34], weapon: 60, eyes: 'angry', mouth: 'grit' }]])
    else if (t < S1) { const c = Math.cos(th); face = c >= 0 ? 1 : -1; pose = { ...GUARD, crouch: 6, lean: 4, nh: [6 + Math.abs(c) * 16, -42], fh: [-4, -40], weapon: -6, mouth: 'open', eyes: 'angry' } }
    else pose = track(t, [[S1, { ...GUARD, crouch: 8, lean: 18, nh: [24, -40], fh: [-8, -38], weapon: 0, mouth: 'open' }], [1.7, { ...GUARD, crouch: 6, lean: 12, nh: [22, -42] }], [2.2, GUARD]])
    x.shadow(0, 0, 14 * k)
    if (t > 0.2 && t < S0) { const u = seg(t, 0.2, S0), hx = -14 * k, hy = cy + 10; for (let i = 0; i < 8; i++) { const a = i * 0.8 + t * 6, r = 26 * (1 - ((u * 2 + i / 8) % 1)); p.px(hx + Math.cos(a) * r, hy + Math.sin(a) * r, BLUE[i % 3]) } p.glow(hx, hy, 10 + 14 * u, BLUE[2], 0.4 * u); if (t > S0 - 0.06) p.glow(hx, hy, 40, W, 0.7) }
    // light ring: back half behind the body, front half over it
    const ring = front => { if (t < S0 || t > S1 + 0.2) return; const tail = Math.min(th, TAU * 0.9) * (1 - seg(t, S1, S1 + 0.2)); for (let q = 0; q < 60; q++) { const v = q / 60, a = th - v * tail, s = Math.sin(a); if ((s > 0) !== front) continue; const col = v < 0.08 ? W : v < 0.35 ? BLUE[1] : v < 0.7 ? BLUE[2] : BLUE[3]; for (let w = 0; w < (v < 0.5 ? 4 : 2); w++) p.px(Math.cos(a) * (RR - w), cy + s * (11 - w * 0.3) * k, w ? BLUE[2] : col) } if (front) p.glow(Math.cos(th) * RR, cy + Math.sin(th) * 11 * k, 18, BLUE[2], 0.5) }
    ring(false)
    x.cast({ t: lt(x), ...pose, x: 0, face })
    ring(true)
    HL.forEach((h, i) => { impact(p, x.sw, -DX + 6, -34, t - h, { size: 0.7, n: 8, seed: 4 + i, dir: -1 }); straw(p, -DX, -32, t - h, i + 1, -1); pop(p, String(14 + i * 4), -DX - 20 + i * 10, -82 - i * 10, t - h, C(i ? '#ff8a3a' : '#ffe066')) })
    HR.forEach((h, i) => { impact(p, x.sw, DX - 6, -34, t - h, { size: 0.7, n: 8, seed: 8 + i }); straw(p, DX, -32, t - h, i + 5, 1); pop(p, String(15 + i * 4), DX - 2 + i * 10, -82 - i * 10, t - h, C(i ? '#ff8a3a' : '#ffe066')) })
  },
}

// A round wooden shield with an iron rim and boss, seen from the side (front facing +x).
function shield(p, cx, cy) {
  p.ellipse(cx, cy, 8, 16, INK); p.ellipse(cx, cy, 7, 15, STEEL[2]); p.ellipse(cx - 0.5, cy, 5, 13, WOOD[2])
  p.ellipse(cx - 1.5, cy - 3, 2.5, 8, WOOD[3]); p.line(cx + 2, cy - 11, cx + 2, cy + 11, WOOD[1])
  p.circle(cx + 2, cy, 3.5, INK); p.circle(cx + 2, cy, 2.5, STEEL[3]); p.px(cx + 1, cy - 1, STEEL[4]); p.line(cx - 6, cy - 6, cx - 4, cy - 12, STEEL[4])
}
export const shieldBash = {
  id: 'melee/shield-bash', name: 'Shield bash', ...STAGE, duration: 2.9, scene: 'plaza',
  desc: 'Braces behind a shield, charges, and slams into the rival, knocking them back off their feet.',
  tags: ['shield', 'bash', 'charge', 'combat', 'knockback'],
  cast: { default: 'brawler', rigs: HUMANOID }, foe: { default: 'orc' },
  shake: t => (t > 0.8 && t < 1.0 ? 3 : 0),
  draw(p, t, x) {
    const HIT = 0.8, tt = hitstop(t, HIT, 0.1), k = x.k
    const go = seg(tt, 0.5, HIT), ax = tt < 0.5 ? -72 : tt < HIT ? lerp(-72, 8, ease.inQuad(go)) : tt < 1.6 ? 8 - 6 * ease.outCubic(seg(tt, HIT, 1.0)) : lerp(2, -72, ease.inOutQuad(seg(tt, 1.6, 2.4)))
    const BR = { ...GUARD, crouch: 10, lean: 22, mouth: 'grit', eyes: 'angry' }, arm = { nh: [16, -46], fh: [2, -40], weapon: 100 }
    const pose = { ...track(tt, [[0, GUARD], [0.35, BR], [0.5, BR], [HIT, { ...BR, lean: 28, crouch: 8, nf: [16, 0], ff: [-14, 0], mouth: 'open' }], [1.1, { ...GUARD, crouch: 6, lean: 10 }], [1.6, GUARD], [2.6, GUARD]]), ...(tt > 0.25 && tt < 1.5 ? arm : {}) }
    if (tt > 1.6 && tt < 2.4) Object.assign(pose, stride(seg(tt, 1.6, 2.4) * 2, false), { lean: 4 })
    const a = tt - HIT, fl = a > 0 && a < 0.5 ? Math.sin((a / 0.5) * Math.PI) * 16 : 0
    let fx = a < 0 ? { x: 40, ...IDLE_FOE(t, 2.9) } : { x: 40 + 34 * ease.outCubic(clamp(a / 0.6)) - 34 * sm(1.1, 1.75, a), lift: fl, flash: a < 0.06 ? 1 : 0, eyes: a < 1.0 ? 'hurt' : 'open', mouth: 'open', lean: a < 0.5 ? -28 : -10 * (1 - sm(0.6, 1.0, a)), crouch: a > 0.5 && a < 0.9 ? 8 : 0, nh: [-10, -56], fh: [-16, -50], nf: [10, -4], ff: [-6, -2] }
    if (a > 1.1 && a < 1.75) Object.assign(fx, stride(seg(a, 1.1, 1.75) * 2, false), { lean: 0, mouth: 'flat', eyes: 'angry', nh: [8, -40], fh: [-6, -42] })
    if (a > 0) fx = settle(fx, t, 2.9, sm(1.7, 1.95, a))
    x.shadow(fx.x, 0, 17, fl); x.shadow(ax, 0, 14 * k)
    x.foe({ t: lt(x), ...fx })
    if (a > 0.5 && a < 1.05) { const hy = -118 - fl; for (let i = 0; i < 4; i++) { const an = tt * 6 + (i / 4) * TAU; p.circle(fx.x + Math.cos(an) * 14, hy + Math.sin(an) * 4, 1.5, C('#ffe066')); p.px(fx.x + Math.cos(an) * 14, hy + Math.sin(an) * 4 - 2, W) } }
    if (tt > 0.5 && tt < HIT + 0.05) for (let i = 0; i < 5; i++) p.line(ax - 18 - i * 3, -20 - i * 9, ax - 42 - i * 6, -20 - i * 9, i % 2 ? C('#9ad0ff') : W, 0.6)
    x.cast({ t: lt(x), ...pose, x: ax, face: tt > 1.62 && tt < 2.42 ? -1 : 1 })
    if (tt > 0.25 && tt < 1.5) { const h = at(x, { ...POSE, ...pose, x: ax, face: 1 }, 'nh'); shield(p, h[0] + 4, h[1] - 2) }
    if (tt > 0.15 && tt < 0.5) dust(p, ax - 8, 0, (tt - 0.15) % 0.17, { n: 3, dir: -1, size: 0.7, seed: Math.floor(tt * 6) })
    impact(p, x.sw, 26 + 8 * k, -50 * k, t - HIT, { size: 1.3, n: 20 })
    dust(p, fx.x, 0, a - 0.5, { n: 9, dir: 1, size: 1.2, seed: 6 }); dust(p, fx.x, 0, a - 0.1, { n: 5, dir: 1, seed: 7 })
    pop(p, 'BASH!', 46, -112, t - HIT, C('#ff8a3a'))
  },
}

export const groundPound = {
  id: 'melee/ground-pound', name: 'Ground pound', ...STAGE, duration: 2.8, scene: 'meadow',
  desc: 'Leaps high, slams fists-first into the ground: a shockwave ring, flying rocks and a rival bounced off their feet.',
  tags: ['slam', 'quake', 'shockwave', 'combat', 'aoe'],
  cast: { default: 'brawler', rigs: HUMANOID }, foe: { default: 'goblin-gunner' },
  shake: t => (t > 0.95 && t < 1.25 ? 3 : 0),
  draw(p, t, x) {
    const SL = 0.95, tt = hitstop(t, SL, 0.1), k = x.k, a = t - SL, CX = -14, H = 46 / Math.max(1, k * k)
    const up = seg(tt, 0.35, 0.78), dn = seg(tt, 0.82, SL)
    const lift = tt < 0.35 ? 0 : tt < 0.78 ? H * ease.outQuad(up) : tt < 0.82 ? H : tt < SL ? H * (1 - ease.inQuad(dn)) : 0
    const ax = tt < 0.35 ? -26 : tt < SL ? lerp(-26, CX, sm(0.35, 0.8, tt)) : lerp(CX, -26, sm(1.9, 2.6, tt))
    const pose = track(tt, [[0, GUARD], [0.3, { ...GUARD, crouch: 12, lean: 16, nh: [2, -26], fh: [-6, -28], mouth: 'grit' }],
      [0.45, { crouch: -2, lean: -4, nf: [4, -6], ff: [-6, -12], nh: [10, -72], fh: [-2, -70], mouth: 'open' }],
      [0.78, { crouch: 6, lean: 6, nf: [8, -16], ff: [-2, -12], nh: [8, -74], fh: [2, -74], mouth: 'grit', eyes: 'angry' }],
      [SL, { crouch: 4, lean: 18, nf: [9, 0], ff: [-9, 0], nh: [16, -24], fh: [12, -24], mouth: 'open', eyes: 'angry' }],
      [SL + 0.45, { crouch: 16, lean: 34, nf: [12, 0], ff: [-12, 0], nh: [20, -4], fh: [14, -4], mouth: 'grit', eyes: 'angry' }],
      [1.6, { ...GUARD, crouch: 6 }], [1.9, GUARD], [2.8, GUARD]])
    // crater and cracks, cooling and fading
    if (a > 0) { const fade = 1 - sm(2.1, 2.7, t), heat = clamp(1 - a / 0.9); if (fade > 0) { p.ellipse(CX + 14, 2, 22 * fade, 4 * fade, INK); p.ellipse(CX + 14, 2, 20 * fade, 3 * fade, DIRT[1]); p.ellipse(CX + 12, 1, 14 * fade, 1.5 * fade, heat > 0.4 ? C('#e8893a') : DIRT[0]); p.line(CX - 4, 0, CX + 30, 0, DIRT[5]); if (fade > 0.6) cracks(p, CX + 14, a, heat) } }
    // shockwave: hot ring racing out along the floor, cooling, plus a wall of dust behind it
    const su = seg(a, 0, 0.6)
    if (su > 0 && su < 1) { const rx = 10 + 112 * ease.outExpo(su), ry = 2 + 7 * ease.outCubic(su), w = Math.max(1, Math.round(4 * (1 - su))); oval(p, CX + 14, 0, rx, ry, w, su < 0.25 ? W : su < 0.5 ? C('#fff0b4') : C('#ffc764'), C('#a4502a')); p.glow(CX + 14, -4, rx * 0.7, C('#ffc764'), 0.35 * (1 - su)) }
    if (a > 0 && a < 1.2) for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, d = (14 + 90 * ease.outCubic(seg(a, 0, 0.8))) * (0.5 + (i >> 1) * 0.1), u = seg(a, 0.05, 1.2); puff(p, CX + 14 + s * d, -4 - (i % 3) * 5 - u * 6, 3 + u * 5, 1 - u) }
    // rocks thrown up, bouncing and settling
    for (let i = 0; i < 9; i++) { const R = rng(70 + i); if (a < 0) break; const vx = R.range(30, 120) * (i % 2 ? 1 : -1), vy = R.range(-190, -110), g = 520, tl = (-2 * vy) / g; let qx = CX + 14 + vx * Math.min(a, tl), qy = vy * a + 0.5 * g * a * a; if (a > tl) { const b = a - tl; qx += vx * 0.3 * Math.min(b, 0.3); qy = -Math.abs(Math.sin(b * 12)) * 10 * Math.exp(-b * 6) } const life = 1 - sm(1.1, 1.5, a); if (life > 0.3) rock(p, qx, Math.min(-2, qy - 2), (1.5 + (i % 3)) * life, ROCK) }
    // rival: the wave reaches them and bounces them up
    const fa = a - 0.18, fl = fa > 0 && fa < 0.55 ? Math.sin((fa / 0.55) * Math.PI) * 26 : 0
    let fx = fa < 0 ? { x: 60, ...IDLE_FOE(t, 2.8) } : { x: 60 + 14 * clamp(fa / 0.55) - 14 * sm(1.0, 1.5, fa), lift: fl, flash: fa < 0.06 ? 1 : 0, eyes: fa < 0.9 ? 'hurt' : 'open', mouth: 'open', lean: -14 * (1 - sm(0.6, 1.0, fa)), nh: [-8, -60], fh: [-14, -58], nf: [6, -8], ff: [-8, -4], crouch: fa > 0.55 && fa < 0.8 ? 8 : 0 }
    if (fa > 0) fx = settle(fx, t, 2.8, sm(1.1, 1.5, fa))
    x.shadow(fx.x, 0, 13, fl); x.shadow(ax, 0, 14 * k, lift)
    x.foe({ t: lt(x), ...fx })
    if (tt > 0.82 && tt < SL + 0.02) for (let i = 0; i < 4; i++) p.line(ax - 10 + i * 6, -lift - 90 * k, ax - 10 + i * 6, -lift - 50 * k, W, 0.6)
    x.cast({ t: lt(x), ...pose, x: ax, lift, face: 1 })
    impact(p, x.sw, CX + 14, -2, a, { size: 1.2, n: 14, ramp: ['#ffffff', '#fff0b4', '#ffc764', '#e8893a', '#a4502a'].map(C) })
    dust(p, -26, 0, t - 0.35, { n: 5, seed: 2 })
    pop(p, '-32', 64, -84, fa, C('#ff8a3a'))
  },
}

// An axe for casts that carry no weapon of their own, at the hand along the forearm.
function axe(p, hand, elbow, off = 0) {
  const a = Math.atan2(hand[1] - elbow[1], hand[0] - elbow[0]) + off, c = Math.cos(a), s = Math.sin(a), top = [hand[0] + c * 24, hand[1] + s * 24]
  p.line(hand[0] - c * 5, hand[1] - s * 5, top[0], top[1], WOOD[1]); p.line(hand[0] - c * 5 - s, hand[1] - s * 5 + c, top[0] - s, top[1] + c, WOOD[3])
  const nx = -s, ny = c, pts = [[top[0] - c * 2, top[1] - s * 2], [top[0] + nx * 9 - c * 5, top[1] + ny * 9 - s * 5], [top[0] + nx * 11 + c * 5, top[1] + ny * 11 + s * 5], [top[0] + c * 3, top[1] + s * 3]]
  p.poly(pts.map(([u, v]) => [u + 0.6, v + 0.6]), INK); p.poly(pts, STEEL[2]); p.line(pts[1][0], pts[1][1], pts[2][0], pts[2][1], STEEL[4])
}
// One half of the split log, rotated about its outer foot.
function half(p, px, py, ang, side) {
  const c = Math.cos(ang), s = Math.sin(ang), R = (dx, dy) => [px + dx * c - dy * s, py + dx * s + dy * c], w = 12 * -side
  const out = [R(0, 0), R(w, 0), R(w, -34), R(0, -34)]
  p.poly(out.map(([u, v]) => [u + 0.7, v + 0.7]), INK); p.poly(out, WOOD[1]); p.poly([R(w * 0.3, -1), R(w, -1), R(w, -33), R(w * 0.3, -33)], C('#e8c890')); p.line(...R(w * 0.65, -4), ...R(w * 0.65, -30), C('#c89a5a'))
  p.line(...R(w, -1), ...R(w, -33), C('#fff0c8')); p.line(...R(1.5 * -side, -3), ...R(1.5 * -side, -31), WOOD[2])
}
export const axeCleave = {
  id: 'melee/axe-cleave', name: 'Axe cleave', ...STAGE, duration: 2.8, scene: 'meadow',
  desc: 'Hoists the axe high overhead and brings it down in one heavy chop that splits the training post clean in two.',
  tags: ['axe', 'chop', 'heavy', 'combat', 'wood'],
  cast: { default: 'orc', rigs: HUMANOID },
  shake: t => (t > 1.0 && t < 1.18 ? 2.5 : 0),
  draw(p, t, x) {
    const HIT = 1.0, tt = hitstop(t, HIT, 0.1), a = t - HIT, LX = 44, ST = -12, k = x.k
    // chopping stump
    p.ellipse(LX, -1, 16, 3, INK); p.rect(LX - 14, ST, 28, -ST, INK); p.rect(LX - 13, ST + 1, 26, -ST - 1, WOOD[1]); p.rect(LX - 13, ST + 1, 3, -ST - 1, WOOD[2]); for (let i = 0; i < 4; i++) p.rect(LX - 8 + i * 6, ST + 3, 1, -ST - 4, WOOD[0])
    p.ellipse(LX, ST, 14, 3, INK); p.ellipse(LX, ST, 13, 2, C('#c89a5a')); p.ellipse(LX, ST, 7, 1, C('#e8c890'))
    // the post: drops in, gets split, halves fall off, then puff away
    const drop = ease.outBounce(seg(t, 0, 0.3))
    if (a < 0) { const py = ST - 170 * (1 - drop); slab(p, LX - 12, py - 34, 24, 35, WOOD); for (let i = 0; i < 4; i++) p.line(LX - 7 + i * 5, py - 29, LX - 7 + i * 5, py - 3, WOOD[1]); p.ellipse(LX, py - 34, 11, 3, INK); p.ellipse(LX, py - 34, 10, 2, C('#e8c890')); p.ellipse(LX, py - 34, 5, 1, C('#c89a5a')); p.px(LX - 6, py - 35, C('#fff0c8')) }
    else if (t < 2.55) { const u = ease.inQuad(seg(a, 0.04, 0.4)), b = a > 0.4 ? Math.abs(Math.sin((a - 0.4) * 14)) * Math.exp(-(a - 0.4) * 9) * 0.25 : 0; for (const sd of [-1, 1]) { const ox = LX + sd * (12 + 14 * u), oy = lerp(ST, 0, u); half(p, ox, oy, sd * (Math.PI / 2) * (u - b), sd) } }
    if (t > 2.3 && t < 2.72) for (let i = 0; i < 8; i++) { const u = seg(t, 2.3, 2.72), sd = i % 2 ? 1 : -1; puff(p, LX + sd * (26 + (i >> 1) * 6), -6 - (i % 3) * 4 - u * 8, 4 + u * 4, 1 - u) }
    const RAISE = { crouch: 2, lean: -12, nf: [10, 0], ff: [-10, 0], nh: [-2, -88], fh: [-6, -84], weapon: 30, mouth: 'grit', eyes: 'angry' }
    const pose = track(tt, [[0, { ...STAND, nh: [14, -30], weapon: 40 }], [0.35, { ...STAND, nh: [14, -30], weapon: 40 }], [0.8, RAISE], [0.9, { ...RAISE, lean: -16 }],
      [HIT, { crouch: 8, lean: 22, nf: [12, 0], ff: [-12, 0], nh: [26, -36], fh: [22, -38], weapon: -10, mouth: 'open', eyes: 'angry' }],
      [1.5, { crouch: 8, lean: 22, nf: [12, 0], ff: [-12, 0], nh: [26, -36], fh: [22, -38], weapon: -10, mouth: 'grit' }],
      [1.9, { ...STAND, nh: [14, -30], weapon: 40, fh: [-4, -32], lean: -4, eyes: 'happy', mouth: 'smile' }], [2.4, { ...STAND, nh: [14, -30], weapon: 40, fh: [-4, -32], lean: -4, eyes: 'happy', mouth: 'smile' }], [2.8, { ...STAND, nh: [14, -30], weapon: 40 }]])
    const ax = -24 + 4 * sm(0.9, HIT, tt) * (1 - sm(2.35, 2.75, tt))
    x.shadow(ax, 0, 14 * k); x.shadow(LX, 0, 16)
    if (tt > 0.88 && tt < HIT + 0.04) for (let q = 0; q < 20; q++) { const v = q / 20, an = -2.2 + v * 2.0 * seg(tt, 0.88, HIT), r = 44 * k; p.px(ax + Math.cos(an) * r, -40 * k + Math.sin(an) * r, v > 0.85 ? W : C('#c8d8f0')) }
    const P0 = { ...pose, x: ax, face: 1, t: lt(x) }
    x.cast(P0)
    if (!x.spec.weapon) axe(p, at(x, P0, 'nh'), at(x, P0, 'shN'), (pose.weapon * Math.PI) / 180)
    impact(p, x.sw, LX, -46, a, { size: 1.1, n: 12, ramp: ['#ffffff', '#fff0c8', '#e8c890', '#c89a5a', '#8a5428'].map(C) })
    for (let i = 0; i < 12; i++) { const R = rng(90 + i), vx = R.range(-120, 120), vy = R.range(-200, -60), life = R.range(0.5, 0.9); if (a > 0 && a < life) { const qx = LX + vx * a, qy = Math.min(-1, -42 + vy * a + 420 * a * a); p.rect(qx, qy, 2, 1, i % 3 ? C('#e8c890') : WOOD[1]); p.px(qx, qy - 1, C('#fff0c8')) } }
    dust(p, LX, ST, t - 0.3, { n: 6, size: 0.8, seed: 3 })
    pop(p, 'SPLIT!', LX - 12, -72, a, C('#ffe066'))
  },
}

export const punchKickCombo = {
  id: 'melee/punch-kick-combo', name: 'Punch-kick combo', ...STAGE, duration: 3.1, scene: 'plaza',
  desc: 'Jab, jab, then a spinning roundhouse kick: hit numbers stack up and the rival staggers back dizzy.',
  tags: ['punch', 'kick', 'combo', 'combat', 'martial-arts'],
  cast: { default: 'brawler', rigs: SM }, foe: { default: 'golem' },
  shake: t => (t > 1.45 && t < 1.62 ? 2.5 : [0.42, 0.78].some(h => t > h && t < h + 0.06) ? 1 : 0),
  draw(p, t, x) {
    const HITS = [0.42, 0.78, 1.45], tt = HITS.reduce((s, h, i) => hitstop(s, h, i < 2 ? 0.05 : 0.1), t), k = x.k
    const JAB = { ...GUARD, nh: [32, -52], lean: 16, nf: [13, 0], mouth: 'open' }, CH = { ...GUARD, crouch: 2, lean: -8, nf: [10, -30], ff: [-6, 0], nh: [6, -50], fh: [-10, -46], mouth: 'grit', eyes: 'angry' }
    const pose = track(tt, [[0, GUARD], [0.32, { ...GUARD, crouch: 3 }], [0.42, JAB], [0.55, GUARD], [0.7, { ...GUARD, crouch: 3 }], [0.78, { ...JAB, fh: [2, -46] }], [0.95, GUARD],
      [1.2, { ...CH, nf: [2, -14] }], [1.32, CH], [1.45, { ...GUARD, crouch: 0, lean: -26, nf: [36, -58], ff: [-8, 0], nh: [-6, -56], fh: [-16, -48], mouth: 'open', eyes: 'angry' }],
      [1.62, { ...GUARD, lean: -20, nf: [30, -50], ff: [-8, 0], nh: [-4, -54], fh: [-14, -48] }], [1.85, { ...GUARD, crouch: 6, nf: [12, 0] }], [2.2, GUARD], [3.1, GUARD]])
    const ax = -14 - 31 * k + 6 * sm(0.3, 0.42, tt) + 6 * sm(0.68, 0.78, tt) - 12 * sm(1.9, 2.5, tt)
    const face = tt > 1.2 && tt < 1.3 ? -1 : 1
    const last = Math.max(-9, ...HITS.filter(h => t >= h)), big = last === HITS[2]
    let fx = recoil(t, 3.1, last > 0 ? t - last : -1, 22, big ? 30 : 8)
    if (big) { const a = t - last; if (a > 0.35 && a < 1.0) Object.assign(fx, { lean: Math.sin(a * 12) * 10, nf: [10 + Math.sin(a * 12) * 6, a % 0.3 < 0.15 ? -4 : 0], eyes: 'hurt' }) }
    x.shadow(fx.x, 0, 17); x.shadow(ax, 0, 14 * k)
    x.foe({ t: lt(x), ...fx })
    if (big && t - last > 0.35 && t - last < 1.05) { const hy = -122; for (let i = 0; i < 4; i++) { const an = t * 7 + (i / 4) * TAU; p.circle(fx.x + Math.cos(an) * 13, hy + Math.sin(an) * 4, 1.5, C('#ffe066')); p.px(fx.x + Math.cos(an) * 13 - 1, hy + Math.sin(an) * 4 - 1, W) } }
    if (tt > 1.3 && tt < 1.62) { const u = seg(tt, 1.3, 1.5), hip = [ax, -36 * k]; for (let q = 0; q < 24; q++) { const v = q / 24; if (v > u) break; const an = Math.PI * 0.55 - v * 1.6, r = 40 * k; for (let w = 0; w < 3; w++) p.px(hip[0] + Math.cos(an) * (r - w), hip[1] - Math.sin(an) * (r - w) + 14, v > u - 0.15 ? W : w ? C('#ffb02c') : C('#ffe066')) } }
    if (tt > 0.36 && tt < 0.5 || tt > 0.72 && tt < 0.86) for (let i = 0; i < 3; i++) p.line(ax + 10, -52 * k + i * 3 - 2, ax + 22, -52 * k + i * 3 - 2, W, 0.5)
    x.cast({ t: lt(x), ...pose, x: ax, face })
    HITS.forEach((h, i) => { impact(p, x.sw, 8 + i * 4, [-54, -52, -62][i], t - h, { size: [0.6, 0.6, 1.3][i], seed: 3 + i, n: [6, 6, 20][i] }); pop(p, ['7', '9', '24'][i], 36 + i * 6, -90 - i * 8, t - h - 0.03, C(i === 2 ? '#ff8a3a' : '#ffe066')) })
    if (big) pop(p, '3 HIT COMBO', -10, -118, t - last - 0.1, C('#9ad0ff'))
  },
}
