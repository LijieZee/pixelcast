// Melee: close combat with a partner to hit.
import { C, W, track, hitstop, impact, dust, smear, pop, sm, seg, ease, clamp, lerp } from './_fx.js'

const STAGE = { size: [256, 160], origin: [128, 140], fps: 30, loop: true, scene: 'dojo' }
const HUMANOID = ['S', 'M', 'L']
const GUARD = { nh: [12, -44], fh: [3, -47], nf: [9, 0], ff: [-9, 0], lean: 6, mouth: 'flat', look: [0.6, 0] }
const IDLE_FOE = t => ({ nh: [8, -40], fh: [-6, -42], nf: [7, 0], ff: [-7, 0], lean: 2 + Math.sin(t * 6) * 1.5, crouch: Math.sin(t * 6) * 0.8 })
// Rival recoil after a hit at `hitT`: flash, hurt face, slide back, recover.
function foeAfterHit(t, hitT, x0, push = 26) {
  const a = t - hitT
  if (a < 0) return { x: x0, ...IDLE_FOE(t) }
  const back = push * ease.outCubic(clamp(a / 0.35)) * (1 - sm(0.9, 1.5, a))
  return { x: x0 + back, flash: a < 0.06 ? 1 : 0, eyes: a < 0.6 ? 'hurt' : 'open', mouth: a < 0.6 ? 'open' : 'flat', lean: -14 * (1 - sm(0.3, 0.9, a)), nh: [-6, -52], fh: [-14, -48], nf: [12, 0], ff: [-4, 0], crouch: 3 * (1 - sm(0.3, 0.9, a)) }
}

export const flyingKick = {
  id: 'melee/flying-kick', name: 'Flying kick', ...STAGE, duration: 2.4,
  desc: 'Crouch, leap, a long flying kick that sends the rival skidding back, land and reset.',
  tags: ['kick', 'jump', 'hit', 'combat'],
  cast: { default: 'frog-knight', rigs: HUMANOID }, foe: { default: 'goblin-gunner' },
  shake: t => (t > 0.92 && t < 1.12 ? 2 : 0),
  draw(p, time, x) {
    const HIT = 0.92, t = hitstop(time, HIT, 0.09), k = x.k
    const arc = seg(t, 0.5, HIT), land = seg(t, HIT + 0.1, 1.35)
    const ax = t < 0.5 ? -62 : t < HIT ? lerp(-62, 8, ease.outQuad(arc)) : lerp(8, 16, land) - 78 * sm(1.6, 2.3, t)
    const lift = t < 0.5 ? 0 : t < HIT ? Math.sin(arc * Math.PI * 0.78) * 34 : (1 - ease.outQuad(land)) * 22 + (t > 1.6 ? Math.sin(seg(t, 1.6, 2.3) * Math.PI) * 18 : 0)
    const pose = track(t, [
      [0, GUARD], [0.3, { ...GUARD, crouch: 7, lean: 16, nh: [6, -36], fh: [-8, -40] }],
      [0.5, { ...GUARD, crouch: 8, lean: 18, nh: [4, -34], fh: [-10, -38], mouth: 'grit' }],
      [0.62, { lean: -8, crouch: 0, nf: [6, -16], ff: [-4, -10], nh: [-10, -46], fh: [12, -56], mouth: 'grit' }],
      [HIT, { lean: -18, crouch: 0, nf: [34, -30], ff: [-6, -14], nh: [-14, -44], fh: [10, -58], mouth: 'open', eyes: 'angry' }],
      [HIT + 0.18, { lean: -10, crouch: 0, nf: [22, -22], ff: [-4, -12], nh: [-12, -50], fh: [12, -54], mouth: 'open' }],
      [1.35, { ...GUARD, crouch: 6, lean: 10 }], [1.6, GUARD], [1.95, { ...GUARD, nf: [4, -8], ff: [-12, -6], lean: -4 }], [2.4, GUARD],
    ])
    const fx = foeAfterHit(t, HIT, 48)
    x.shadow(fx.x, 0, 14); x.shadow(ax, 0, 14 * k, lift)
    x.foe(fx)
    if (t > 0.6 && t < HIT + 0.05) smear(p, [[ax - 30, -50 - lift * 0.6], [ax - 8, -42 - lift]], C('#ffffff'), 0.6)
    x.cast({ ...pose, x: ax, lift, face: 1 })
    impact(p, x.sw, 34, -52, time - HIT, { size: 1.1 })
    dust(p, -62, 0, time - 0.5, { dir: -1 })
    dust(p, 16, 0, time - 1.35, { dir: 1, n: 6 })
    dust(p, fx.x + 4, 0, time - HIT - 0.05, { dir: 1, n: 8, seed: 9 })
    pop(p, '-24', 52, -86, time - HIT - 0.05)
  },
}

export const swordCombo = {
  id: 'melee/sword-combo', name: 'Sword combo', ...STAGE, duration: 2.6, scene: 'meadow',
  desc: 'Three-hit combo: rising cut, cross cut and a lunging thrust, each with its own arc of light.',
  tags: ['sword', 'combo', 'slash', 'combat'],
  cast: { default: 'frog-knight', rigs: HUMANOID }, foe: { default: 'skeleton-mage' },
  shake: t => ([0.55, 1.05, 1.7].some(h => t > h && t < h + 0.12) ? 1.5 : 0),
  draw(p, time, x) {
    const HITS = [0.55, 1.05, 1.7], t = HITS.reduce((tt, h) => hitstop(tt, h, 0.06), time), k = x.k
    const ax = -44 + 16 * sm(1.25, 1.65, t) - 16 * sm(2.0, 2.5, t)
    const pose = track(t, [
      [0, GUARD], [0.35, { ...GUARD, crouch: 4, nh: [-4, -24], weapon: 30, lean: 10 }],
      [0.55, { ...GUARD, nh: [16, -62], weapon: -80, lean: -4, mouth: 'grit' }],
      [0.8, { ...GUARD, nh: [10, -66], weapon: -110, lean: 0 }],
      [1.05, { ...GUARD, nh: [18, -32], weapon: 40, lean: 14, mouth: 'open' }],
      [1.3, { ...GUARD, nh: [-2, -40], weapon: 0, crouch: 6, lean: 6 }],
      [1.7, { ...GUARD, nh: [30, -44], weapon: 0, lean: 22, nf: [20, 0], ff: [-14, 0], crouch: 4, mouth: 'open', eyes: 'angry' }],
      [2.05, { ...GUARD, nh: [24, -44], weapon: 0, lean: 14, nf: [16, 0], ff: [-12, 0] }], [2.6, GUARD],
    ])
    const ages = HITS.map(h => time - h), last = Math.max(...HITS.filter(h => time >= h), -9)
    const fx = foeAfterHit(t, last > 0 ? last : 99, 40, 10)
    x.shadow(fx.x, 0, 14); x.shadow(ax, 0, 14 * k)
    x.foe(fx)
    x.cast({ ...pose, x: ax, face: 1 })
    // light arcs that follow each swing
    const arc = (cx, cy, r, a0, a1, u, col) => { if (u <= 0 || u >= 1) return; const n = 22, head = ease.outCubic(Math.min(1, u * 2)), tail = ease.inCubic(Math.max(0, u * 2 - 0.6)); for (let i = 0; i <= n; i++) { const v = i / n; if (v > head || v < tail) continue; const a = a0 + (a1 - a0) * v, w = Math.sin(((v - tail) / Math.max(0.01, head - tail)) * Math.PI) * 3; for (let q = 0; q < w; q++) p.px(cx + Math.cos(a) * (r - q), cy + Math.sin(a) * (r - q), q < 1 ? W : col) } }
    arc(ax + 8, -44, 34, 1.2, -1.6, seg(time, 0.42, 0.75), C('#9ad0ff'))
    arc(ax + 8, -44, 34, -1.8, 0.9, seg(time, 0.92, 1.25), C('#9ad0ff'))
    if (time > 1.55 && time < 1.85) { const u = seg(time, 1.55, 1.85); p.line(ax + 10, -44, ax + 10 + 60 * ease.outCubic(u), -44, W, 1 - u); p.line(ax + 10, -43, ax + 10 + 52 * ease.outCubic(u), -43, C('#9ad0ff'), 1 - u) }
    ages.forEach((a, i) => impact(p, x.sw, 30, [-56, -38, -44][i], a, { size: [0.7, 0.8, 1.2][i], seed: 4 + i, n: [8, 10, 16][i] }))
    ages.forEach((a, i) => pop(p, ['12', '14', '28'][i], 44 + i * 4, -84 - i * 4, a - 0.04, C(i === 2 ? '#ff8a3a' : '#ffe066')))
  },
}

export const uppercut = {
  id: 'melee/uppercut', name: 'Rising uppercut', ...STAGE, duration: 2.2, scene: 'plaza',
  desc: 'Duck under, explode upward with a fist that launches the rival into the air.',
  tags: ['punch', 'launcher', 'combat'],
  cast: { default: 'brawler', rigs: HUMANOID }, foe: { default: 'orc' },
  shake: t => (t > 0.62 && t < 0.8 ? 2.5 : 0),
  draw(p, time, x) {
    const HIT = 0.62, t = hitstop(time, HIT, 0.1), k = x.k
    const pose = track(t, [
      [0, GUARD], [0.4, { ...GUARD, crouch: 12, lean: 20, nh: [2, -24], fh: [8, -40], mouth: 'grit' }],
      [HIT, { lean: -6, crouch: -2, nf: [10, -2], ff: [-10, 0], nh: [22, -78], fh: [-8, -44], mouth: 'open', eyes: 'angry' }],
      [0.95, { lean: -4, crouch: 0, nf: [8, 0], ff: [-10, 0], nh: [18, -74], fh: [-6, -46], mouth: 'open' }],
      [1.5, GUARD], [2.2, GUARD],
    ])
    const ax = -40 + 14 * sm(0.4, HIT, t) - 14 * sm(1.2, 1.8, t)
    const a = t - HIT, fly = a > 0 ? Math.max(0, Math.sin(clamp(a / 1.05) * Math.PI)) * 26 : 0
    const fx = a < 0 ? { x: 34, ...IDLE_FOE(t) } : { x: 34 + 10 * clamp(a / 1), lift: fly, flash: a < 0.06 ? 1 : 0, eyes: a < 1.1 ? 'hurt' : 'open', mouth: 'open', lean: -20 * (1 - sm(0.8, 1.2, a)), nh: [-10, -58], fh: [-16, -54], nf: [6, -8], ff: [-8, -4] }
    if (a > 1.05) Object.assign(fx, { x: 44 - 10 * sm(1.1, 1.5, a), lift: 0, crouch: 6 * (1 - sm(1.05, 1.4, a)) })
    x.shadow(fx.x, 0, 17 * 1.22, fly); x.shadow(ax, 0, 14 * k)
    x.foe(fx)
    if (t > 0.45 && t < HIT + 0.1) for (let i = 0; i < 4; i++) p.line(ax + 14 + i * 2, -30 - i * 6, ax + 18 + i * 2, -70 - i * 4, W, 0.5)
    x.cast({ ...pose, x: ax, face: 1 })
    impact(p, x.sw, 24, -76, time - HIT, { size: 1.3, n: 22 })
    dust(p, 30, 0, time - HIT - 1.05, { n: 10, size: 1.3, seed: 8 })
    pop(p, 'POW', 30, -110, time - HIT, C('#ff8a3a'))
  },
}
