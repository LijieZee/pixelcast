// Movement: getting around.
import { C, W, track, dust, smear, sm, seg, ease, clamp, lerp, TAU, P, rng } from './_fx.js'

const STAGE = { size: [256, 160], origin: [128, 140], fps: 30, loop: true, scene: 'meadow' }
const HUMANOID = ['S', 'M', 'L']
// One stride: phase 0..1 → limb targets (run or walk).
export function stride(ph, run = true) {
  const a = ph * TAU, s = run ? 1 : 0.6, lift = run ? 11 : 5
  const foot = o => [Math.sin(a + o) * 13 * s, -Math.max(0, -Math.cos(a + o)) * lift]
  return {
    nf: foot(0), ff: foot(Math.PI),
    nh: [-Math.sin(a) * 10 * s + 4, -40 - (run ? 6 : 0) + Math.abs(Math.cos(a)) * 2], fh: [Math.sin(a) * 10 * s - 2, -42 - (run ? 6 : 0)],
    lean: run ? 14 : 4, crouch: (run ? 3 : 1) + Math.abs(Math.sin(a)) * (run ? -2.5 : -1),
  }
}

export const run = {
  id: 'movement/run', name: 'Run', ...STAGE, duration: 2,
  desc: 'A full run across the field: lean, pumping arms, dust at every step.',
  tags: ['run', 'locomotion', 'cycle'],
  cast: { default: 'fox-courier', rigs: HUMANOID },
  draw(p, t, x) {
    const ax = -150 + (t / 2) * 300, steps = 6, ph = (t / 2) * steps
    const pose = stride(ph % 1)
    x.shadow(ax, 0, 13 * x.k)
    for (let s = 0; s < steps * 2; s++) { const at = (s / (steps * 2)) * 2; dust(p, -150 + (at / 2) * 300, 0, t - at, { n: 3, dir: -1, size: 0.6, seed: s }) }
    for (let i = 1; i <= 3; i++) p.line(ax - 22 - i * 8, -46 - i * 7, ax - 34 - i * 10, -46 - i * 7, W, 0.35)
    x.cast({ ...pose, x: ax, face: 1, mouth: 'smile' })
  },
}

export const doubleJump = {
  id: 'movement/double-jump', name: 'Double jump', ...STAGE, duration: 2.2,
  desc: 'Jump, flip in the air on a puff of wind, land soft.',
  tags: ['jump', 'air', 'platformer'],
  cast: { default: 'cat', rigs: HUMANOID },
  draw(p, t, x) {
    const j1 = seg(t, 0.25, 0.85), j2 = seg(t, 0.7, 1.55)
    const lift = t < 0.25 ? 0 : t < 0.7 ? Math.sin(j1 * Math.PI * 0.9) * 36 : t < 1.55 ? lerp(34, 0, ease.inQuad(j2)) + Math.sin(j2 * Math.PI) * 40 : 0
    const ax = -40 + 60 * sm(0.25, 1.55, t) - 60 * sm(1.75, 2.15, t)
    const tuck = t > 0.75 && t < 1.15
    const pose = track(t, [
      [0, { nf: [6, 0], ff: [-6, 0], nh: [8, -38], fh: [-6, -40] }], [0.22, { crouch: 8, lean: 10, nf: [6, 0], ff: [-6, 0], nh: [-4, -30], fh: [-10, -32] }],
      [0.4, { crouch: -2, lean: -2, nf: [4, -4], ff: [-8, -10], nh: [10, -64], fh: [-4, -62], mouth: 'open' }],
      [0.72, { lean: 4, nf: [8, -6], ff: [-4, -4], nh: [12, -48], fh: [-8, -46] }],
      [0.95, { crouch: 10, lean: 30, nf: [10, -22], ff: [2, -20], nh: [14, -30], fh: [6, -32], eyes: 'happy', mouth: 'smile' }],
      [1.25, { lean: 0, nf: [6, -4], ff: [-6, -6], nh: [16, -50], fh: [-12, -52] }],
      [1.55, { crouch: 8, nf: [7, 0], ff: [-7, 0], nh: [10, -34], fh: [-8, -34] }], [1.8, { nf: [6, 0], ff: [-6, 0], nh: [8, -38], fh: [-6, -40] }], [2.2, { nf: [6, 0], ff: [-6, 0], nh: [8, -38], fh: [-6, -40] }],
    ])
    x.shadow(ax, 0, 12 * x.k, lift)
    // the wind puff that gives the second jump
    const pa = t - 0.72
    if (pa > 0 && pa < 0.5) { const u = pa / 0.5; for (let i = 0; i < 3; i++) p.ring(ax - 2, -lift + 4 + i * 3, 6 + u * 14 + i * 3, 1, C(i ? '#e8f4ff' : '#ffffff'), 0.9 * (1 - u)) }
    if (tuck) smear(p, [[ax - 10, -lift - 60], [ax - 2, -lift - 50], [ax + 6, -lift - 58]], W, 0.5)
    dust(p, -40, 0, t - 0.25, { n: 5 }); dust(p, 20, 0, t - 1.55, { n: 7 })
    x.cast({ ...pose, x: ax, lift, face: t > 1.75 ? -1 : 1 })
  },
}

export const dash = {
  id: 'movement/dash', name: 'Dash', ...STAGE, duration: 1.8, scene: 'night',
  desc: 'A blink-fast dash that leaves afterimages and a ripple of air.',
  tags: ['dash', 'afterimage', 'speed'],
  cast: { default: 'astronaut', rigs: HUMANOID },
  draw(p, t, x) {
    const go = seg(t, 0.45, 0.62), back = seg(t, 1.2, 1.7)
    const ax = lerp(-70, 60, ease.outExpo(go)) - 130 * ease.inOutCubic(back)
    const pose = track(t, [
      [0, { nf: [6, 0], ff: [-6, 0], nh: [8, -38], fh: [-6, -40] }], [0.4, { crouch: 8, lean: 22, nf: [10, 0], ff: [-12, 0], nh: [-6, -34], fh: [-12, -36], thrust: 1 }],
      [0.62, { crouch: 6, lean: 30, nf: [16, -2], ff: [-18, -4], nh: [-14, -40], fh: [-18, -42], thrust: 1, mouth: 'open' }],
      [0.9, { crouch: 2, lean: 6, nf: [6, 0], ff: [-6, 0], nh: [8, -38], fh: [-6, -40] }], [1.8, { nf: [6, 0], ff: [-6, 0], nh: [8, -38], fh: [-6, -40] }],
    ])
    x.shadow(ax, 0, 13 * x.k)
    if (go > 0 && go < 1) for (let i = 4; i >= 1; i--) { const ux = lerp(-70, 60, ease.outExpo(Math.max(0, go - i * 0.07))); const col = [C('#3a6aff'), C('#5a8aff'), C('#8ab0ff'), C('#c0d8ff')][i - 1]; p.rect(ux - 6, -56, 12, 50, col, 0.18 * (5 - i)) }
    const ra = t - 0.45
    if (ra > 0 && ra < 0.4) for (let i = 0; i < 6; i++) { const y = -60 + i * 10, len = 50 * (1 - ra / 0.4); p.line(ax - 14 - len, y, ax - 14, y, i % 2 ? C('#8ab0ff') : W, 0.7 * (1 - ra / 0.4)) }
    dust(p, -70, 0, t - 0.45, { n: 8, dir: -1, size: 1.1 })
    x.cast({ ...pose, x: ax, face: back > 0 && back < 1 ? -1 : 1, thrust: go > 0 && go < 1 ? 1 : 0 })
  },
}
