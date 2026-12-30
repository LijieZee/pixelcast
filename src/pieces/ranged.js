// Ranged: hitting from afar.
import { C, W, track, impact, dust, smear, pop, sm, seg, ease, clamp, lerp, TAU, P, rng } from './_fx.js'
import { H, ramp } from '../cast/kit.js'

const STAGE = { size: [256, 160], origin: [128, 140], fps: 30, loop: true, scene: 'wall' }
const HUMANOID = ['S', 'M', 'L']
const STRAW = ramp(['#5a3a10', '#8a6020', '#c09238', '#e8c060', '#fff0a0'])
const RED = ramp(['#5a0a0a', '#9a1a14', '#d8382a', '#ff6a4a'])
// A straw target on a post; hit makes it rock. age since hit.
function target(p, x, age) {
  const rock = age > 0 && age < 1.2 ? Math.sin(age * 22) * Math.exp(-age * 4) * 0.35 : 0
  const c = Math.cos(rock), s = Math.sin(rock), rot = (dx, dy) => [x + dx * c - dy * s, -24 + dx * s + dy * c]
  p.rect(x - 2, -26, 4, 26, C('#6a4224')); p.rect(x - 1, -26, 1, 26, C('#8a5a34'))
  for (let r = 13; r >= 1; r--) { const [cx, cy] = rot(0, -14); p.ellipse(cx, cy, r * 0.55, r, r > 10 ? STRAW[Math.min(4, Math.floor(3.6 - r / 8))] : r > 7 ? RED[2] : r > 4 ? H('#fff0d0') : RED[3]) }
  const [ox, oy] = rot(0, -14)
  return [ox, oy]
}

export const arrowShot = {
  id: 'ranged/arrow-shot', name: 'Arrow shot', ...STAGE, duration: 2.4,
  desc: 'Nock, draw, hold the breath, release: the arrow flies and thunks into the bullseye.',
  tags: ['bow', 'arrow', 'aim', 'projectile'],
  cast: { default: 'elf-archer', rigs: HUMANOID },
  draw(p, t, x) {
    const REL = 1.0, HIT = 1.28
    const draw = sm(0.2, 0.8, t) * (1 - sm(REL, REL + 0.05, t))
    const pose = track(t, [
      [0, { nf: [8, 0], ff: [-8, 0], nh: [10, -40], fh: [-4, -40], lean: 0 }],
      [0.3, { nf: [10, 0], ff: [-10, 0], nh: [22, -52], fh: [12, -52], lean: -2 }],
      [0.85, { nf: [10, 0], ff: [-10, 0], nh: [24, -52], fh: [-6, -54], lean: -4, eyes: 'open', lid: 0.35, mouth: 'flat' }],
      [REL + 0.1, { nf: [10, 0], ff: [-10, 0], nh: [26, -52], fh: [-14, -58], lean: -6, mouth: 'flat' }],
      [1.8, { nf: [8, 0], ff: [-8, 0], nh: [10, -40], fh: [-4, -40] }], [2.4, { nf: [8, 0], ff: [-8, 0], nh: [10, -40], fh: [-4, -40] }],
    ])
    const ax = -80, k = x.k
    x.shadow(ax, 0, 13 * k); x.shadow(80, 0, 8)
    const [tx, ty] = target(p, 80, t - HIT)
    // arrow: drawn on the string, then flying, then stuck
    const hand = [ax + 24 * k, -52 * k]
    if (t < REL) { if (t > 0.3) { const pull = -6 - draw * 20; p.line(hand[0] + pull * k, hand[1], hand[0] + 12 * k, hand[1], C('#c8a878')); p.px(hand[0] + 13 * k, hand[1], C('#dfe6ef')) } }
    else if (t < HIT) { const u = seg(t, REL, HIT), ex = lerp(hand[0] + 10, tx - 2, u), ey = lerp(hand[1], ty, u) - Math.sin(u * Math.PI) * 4; p.line(ex - 14, ey, ex, ey, C('#c8a878')); p.line(ex - 14, ey - 1, ex - 11, ey - 1, C('#e04a3a')); smear(p, [[ex - 40, ey], [ex - 14, ey]], W, 0.6) }
    else { const wob = Math.sin((t - HIT) * 40) * Math.exp(-(t - HIT) * 8) * 2; p.line(tx - 16, ty + wob, tx, ty, C('#c8a878')); p.line(tx - 16, ty - 1 + wob, tx - 13, ty - 1 + wob, C('#e04a3a')) }
    x.cast({ ...pose, x: ax, face: 1 })
    impact(p, x.sw, tx, ty, t - HIT, { size: 0.6, n: 8, ramp: ['#ffffff', '#fff0c0', '#e8c060', '#c09238', '#8a6020'].map(C) })
    for (let i = 0; i < 8; i++) { const a = t - HIT, R = rng(40 + i), vx = R.range(-20, 70), vy = R.range(-120, -40), life = 0.9; if (a > 0 && a < life) p.px(tx + vx * a, ty + vy * a + 260 * a * a, STRAW[2 + (i % 2)]) }
    pop(p, 'BULLSEYE!', tx - 16, ty - 22, t - HIT - 0.05, C('#ffe066'))
  },
}

export const cannonBlast = {
  id: 'ranged/cannon-blast', name: 'Cannon blast', ...STAGE, duration: 2.6, scene: 'dungeon',
  desc: 'Light the fuse, BOOM: the recoil throws the gunner back as the ball smashes a crate.',
  tags: ['cannon', 'explosion', 'recoil', 'projectile'],
  cast: { default: 'goblin-gunner', rigs: HUMANOID },
  shake: t => (t > 0.9 && t < 1.05 ? 1.5 : t > 1.25 && t < 1.45 ? 2.5 : 0),
  draw(p, t, x) {
    const FIRE = 0.9, HIT = 1.25, k = x.k, ax = -70 - 12 * ease.outCubic(seg(t, FIRE, FIRE + 0.2)) * (1 - sm(1.5, 2.1, t))
    const pose = track(t, [
      [0, { nf: [8, 0], ff: [-8, 0], nh: [16, -40], fh: [6, -38] }], [0.5, { nf: [10, 0], ff: [-10, 0], nh: [18, -42], fh: [8, -40], crouch: 4, lean: 6, lid: 0.3, mouth: 'grit' }],
      [FIRE, { nf: [10, 0], ff: [-10, 0], nh: [18, -42], fh: [8, -40], crouch: 4, lean: 8 }],
      [FIRE + 0.12, { nf: [14, -2], ff: [-6, 0], nh: [8, -48], fh: [-2, -46], crouch: 2, lean: -16, eyes: 'closed', mouth: 'open' }],
      [1.6, { nf: [8, 0], ff: [-8, 0], nh: [16, -40], fh: [6, -38], eyes: 'happy', mouth: 'smile' }], [2.6, { nf: [8, 0], ff: [-8, 0], nh: [16, -40], fh: [6, -38] }],
    ])
    const muzzle = [ax + 32 * k, -42 * k]
    // crate
    const ca = t - HIT
    if (ca < 0 || ca > 1.9) crate(p, 70)
    else if (ca < 0.9) planks(p, x.sw, 70, ca)
    x.shadow(ax, 0, 13 * k)
    x.cast({ ...pose, x: ax, face: 1 })
    // fuse spark before firing
    if (t > 0.3 && t < FIRE) { const sx = muzzle[0] - 18 * k, sy = muzzle[1] - 4; p.px(sx, sy, W); p.glow(sx, sy, 8, C('#ffb02c'), 0.6); x.sw.add(P.SPARK, sx, sy - 2, 0, -40, (t * 7) % 0.3, 0.3, 0, 1) }
    // muzzle flash + smoke ring
    const fa = t - FIRE
    if (fa > 0 && fa < 0.12) { p.disc(muzzle[0] + 6, muzzle[1], 7 * (1 - fa / 0.12), C('#fff6c0')); p.glow(muzzle[0] + 6, muzzle[1], 40, C('#ffb02c'), 0.8) }
    for (let i = 0; i < 6; i++) { const a = fa - i * 0.03, R = rng(70 + i); if (a > 0 && a < 1) p.disc(muzzle[0] + 8 + a * R.range(20, 50), muzzle[1] - a * R.range(10, 30), 3 + a * 9, C(['#e8e4ec', '#b8b0c0', '#8a8296'][Math.min(2, Math.floor(a * 3))]), 0.7 * (1 - a)) }
    // the ball
    if (t > FIRE && t < HIT) { const u = seg(t, FIRE, HIT), bx = lerp(muzzle[0], 64, u), by = lerp(muzzle[1], -12, u) - Math.sin(u * Math.PI) * 8; p.disc(bx, by, 3, C('#2a2a32')); p.px(bx - 1, by - 1, C('#6a6a7a')); smear(p, [[bx - 30, by + 2], [bx - 4, by]], C('#e8e4ec'), 0.5) }
    if (ca > 0 && ca < 0.6) { const u = ca / 0.6; for (let r = 4; r >= 1; r--) p.disc(70, -12, (22 * Math.min(1, u * 3) * r) / 4 * (1 - u * 0.4), C(['#fff6c0', '#ffd04a', '#ff8a2a', '#c8301e'][4 - r]), r === 4 ? 1 - u : 1) }
    impact(p, x.sw, 70, -12, ca, { size: 1.4, n: 20 })
    dust(p, ax, 0, fa, { n: 6, dir: -1 })
  },
}
const WOODR = ramp(['#2a140a', '#4a2412', '#6e3a1c', '#92562a', '#b8783e', '#d89a5a'])
function crate(p, x) {
  p.rect(x - 14, -26, 28, 26, WOODR[3]); p.rect(x - 14, -26, 28, 2, WOODR[5]); p.rect(x - 14, -2, 28, 2, WOODR[1])
  for (const dx of [-14, 12]) p.rect(x + dx, -26, 2, 26, WOODR[2])
  p.line(x - 12, -24, x + 12, -2, WOODR[2]); p.line(x - 12, -23, x + 11, -2, WOODR[4])
}
function planks(p, sw, x, age) {
  const R = rng(91)
  for (let i = 0; i < 9; i++) { const vx = R.range(-80, 120), vy = R.range(-180, -60), rot = R.range(-12, 12), L = R.range(6, 12), px = x + vx * age, py = Math.min(-2, -12 + vy * age + 400 * age * age), a = rot * age; p.line(px - Math.cos(a) * L / 2, py - Math.sin(a) * L / 2, px + Math.cos(a) * L / 2, py + Math.sin(a) * L / 2, WOODR[3 + (i % 2)]) }
}
