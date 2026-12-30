// Magic: spells with a caster.
import { C, W, track, impact, sm, seg, ease, clamp, lerp, TAU, P, rng, sparkle } from './_fx.js'
import { crystal, band } from '../vendor/pixelfx/index.js'

const STAGE = { size: [256, 160], origin: [128, 140], fps: 30, loop: true, scene: 'tower' }
const HUMANOID = ['S', 'M', 'L']
const ICE = ['#ffffff', '#d4f4ff', '#8ad8ff', '#4a9cf0', '#2a5ab8', '#1a2a6a'].map(C)
const CAST_POSE = { nf: [9, 0], ff: [-9, 0], nh: [10, -40], fh: [-6, -40] }

export const frostNova = {
  id: 'magic/frost-nova', name: 'Frost nova', ...STAGE, duration: 3,
  desc: 'Raise the staff, a ring of frost bursts outward and crystals erupt from the floor, then melt away.',
  tags: ['ice', 'nova', 'area', 'spell'],
  cast: { default: 'witch', rigs: HUMANOID },
  shake: t => (t > 0.85 && t < 1.0 ? 1.5 : 0),
  draw(p, t, x) {
    const GO = 0.85, k = x.k
    const pose = track(t, [
      [0, CAST_POSE], [0.4, { ...CAST_POSE, nh: [6, -62], fh: [-10, -46], crouch: -1, eyes: 'closed', mouth: 'flat' }],
      [GO, { ...CAST_POSE, nh: [4, -26], fh: [-16, -38], crouch: 8, lean: 10, mouth: 'open', eyes: 'open' }],
      [1.6, { ...CAST_POSE, nh: [4, -28], fh: [-14, -40], crouch: 6, lean: 8 }], [2.4, CAST_POSE], [3, CAST_POSE],
    ])
    const a = t - GO
    // gathering motes
    if (t > 0.2 && t < GO) for (let i = 0; i < 12; i++) { const R = rng(i), ang = R.next() * TAU, u = ((t * 1.6 + R.next()) % 1), r = 40 * (1 - u); p.px(Math.cos(ang) * r, -70 + Math.sin(ang) * r * 0.6, ICE[1 + (i % 3)]) }
    if (t > 0.3 && t < GO) p.glow(0, -70, 20 * sm(0.3, GO, t), ICE[2], 0.6)
    // frost spreading on the floor
    if (a > 0) { const r = Math.min(120, a * 260) * (1 - sm(2, 2.15, t)); for (let xx = -r; xx <= r; xx += 1) { const fade = 1 - Math.abs(xx) / Math.max(1, r); if (fade > 0.05) p.px(xx, 0, fade > 0.5 ? ICE[1] : ICE[2]); if (fade > 0.3 && (Math.floor(xx) % 5 === 0)) p.px(xx, 1, ICE[3]) } }
    // shock ring (flattened, on the floor)
    if (a > 0 && a < 0.5) { const u = a / 0.5, R = 10 + u * 110; for (let i = 0; i < 64; i++) { const ang = (i / 64) * TAU; p.px(Math.cos(ang) * R, -2 + Math.sin(ang) * R * 0.22, u < 0.5 ? W : ICE[2]) } p.glow(0, -6, 70 * (1 - u), ICE[2], 0.5 * (1 - u)) }
    // crystals erupt in a ring, grow, then melt
    const R0 = rng(7)
    for (let i = 0; i < 10; i++) {
      const side = i % 2 ? 1 : -1, d = 26 + i * 9 + R0.range(-3, 3), born = GO + 0.04 + i * 0.03, grow = ease.outBack(clamp((t - born) / 0.25)), melt = sm(1.9 + i * 0.03, 2.4 + i * 0.03, t)
      const h = (18 + R0.range(0, 16)) * grow * (1 - melt)
      if (h > 1) crystal(p, side * d, 0, h, 4 + h * 0.18, side * R0.range(0.1, 0.35), ICE)
    }
    x.shadow(0, 0, 13 * k)
    x.cast({ ...pose, x: 0, face: 1 })
    // snow drifting after
    for (let i = 0; i < 24; i++) { const R = rng(100 + i), born = GO + R.range(0, 1.2), life = 1.4, u = (t - born) / life; if (u > 0 && u < 1) p.px(R.range(-120, 120) + Math.sin(u * 6 + i) * 4, -110 + u * 110, ICE[u < 0.7 ? 0 : 1]) }
    if (a > 0 && a < 0.1) p.glow(0, -30, 100, ICE[1], 0.5)
  },
}

const GREEN = ['#e0ffe8', '#8af0a8', '#3ac862', '#1a7a3a', '#0a3a1a'].map(C)
const PETAL = ['#ffd0e0', '#ff8ab0', '#d0507a'].map(C)
export const summonBloom = {
  id: 'magic/summon-bloom', name: 'Summon bloom', ...STAGE, duration: 3, scene: 'meadow',
  desc: 'A rune circle opens, green souls swirl, and a flower erupts from the ground and blooms.',
  tags: ['summon', 'nature', 'rune', 'spell'],
  cast: { default: 'skeleton-mage', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, ax = -54, fx = 30
    const pose = track(t, [
      [0, CAST_POSE], [0.5, { ...CAST_POSE, nh: [22, -50], fh: [14, -48], lean: 4, mouth: 'open' }],
      [1.6, { ...CAST_POSE, nh: [24, -58], fh: [16, -56], lean: 6, mouth: 'open', jaw: 0.6 }],
      [2.1, { ...CAST_POSE, nh: [12, -42], fh: [-6, -42], eyes: 'happy', mouth: 'smile' }], [3, CAST_POSE],
    ])
    const open = sm(0.4, 0.8, t) * (1 - sm(2.4, 2.8, t))
    // rune circle on the ground, drawn as a flattened ellipse with ticks
    if (open > 0) { const R = 26 * open; p.ellipse(fx, 0, R, R * 0.22, GREEN[3], 0.8); p.ellipse(fx, 0, R - 3, (R - 3) * 0.22, GREEN[4], 0.9); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + t * 1.5; p.px(fx + Math.cos(a) * R, Math.sin(a) * R * 0.22, GREEN[1]) } p.glow(fx, -2, 40 * open, GREEN[2], 0.4) }
    // souls swirling up
    for (let i = 0; i < 6; i++) { const u = ((t - 0.6) * 0.8 + i / 6) % 1; if (t < 0.6 || t > 2.3) continue; const a = u * TAU * 2 + i, r = 18 * (1 - u * 0.5), sx = fx + Math.cos(a) * r, sy = -u * 60; p.disc(sx, sy, 2, GREEN[1]); p.px(sx, sy, W); p.glow(sx, sy, 8, GREEN[2], 0.4); p.px(sx - Math.cos(a) * 3, sy + 3, GREEN[2]) }
    // the flower: stem grows, bud swells, petals open
    const g = ease.outBack(seg(t, 1.1, 1.7)), bloom = ease.outBack(seg(t, 1.7, 2.1)), wilt = sm(2.6, 2.95, t)
    const sh = 44 * g * (1 - wilt)
    if (sh > 1) {
      for (let y = 0; y < sh; y++) { const sx = fx + Math.sin(y * 0.12 + t * 2) * 2 * (y / sh); p.px(sx, -y, C('#3a8a2a')); p.px(sx + 1, -y, C('#5ab83a')) }
      for (const [ly, s] of [[0.35, -1], [0.6, 1]]) { const ly2 = -sh * ly, lx = fx + s * 2; p.poly([[lx, ly2], [lx + s * 12, ly2 - 6], [lx + s * 6, ly2 + 2]], C('#5ab83a')); p.line(lx, ly2, lx + s * 10, ly2 - 5, C('#3a8a2a')) }
      const hx = fx + Math.sin(sh * 0.12 + t * 2) * 2, hy = -sh
      const b = bloom * (1 - wilt)
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3, r = 3 + 8 * b; p.ellipse(hx + Math.cos(a) * r * 0.7, hy + Math.sin(a) * r * 0.7, 2 + 4 * b, 2 + 3 * b, PETAL[i % 2]) }
      p.disc(hx, hy, 2 + 2 * b, C('#ffd04a')); p.px(hx - 1, hy - 1, W)
      if (b > 0.9) for (let i = 0; i < 4; i++) sparkle(p, hx + Math.cos(i * 1.7 + t * 3) * 16, hy + Math.sin(i * 2.1 + t * 3) * 12, 2, W, PETAL[1], 0.5)
    }
    x.shadow(ax, 0, 13 * k)
    x.cast({ ...pose, x: ax, face: 1 })
  },
}
