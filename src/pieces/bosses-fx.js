// Bosses, plus effects that need no actor.
import { C, W, track, impact, dust, smear, pop, sm, seg, ease, clamp, lerp, TAU, P, rng, sparkle, FIRE_RAMP } from './_fx.js'
import { tongue, firePuff } from '../vendor/pixelfx/critters-lib.js'
import { bolt, forks, star } from '../vendor/pixelfx/index.js'

const BOSS = { size: [256, 160], origin: [118, 146], fps: 30, loop: true }
const FX = { size: [192, 160], origin: [96, 132], fps: 30, loop: true }

export const fireBreath = {
  id: 'bosses/fire-breath', name: 'Fire breath', ...BOSS, duration: 3, scene: 'lava',
  desc: 'The dragon rears back, inhales, and pours a roaring cone of fire across the floor.',
  tags: ['dragon', 'fire', 'breath', 'boss'],
  cast: { default: 'dragon', rigs: ['XL'] },
  shake: t => (t > 0.9 && t < 2.0 ? 1 : 0),
  draw(p, t, x) {
    const inhale = sm(0.2, 0.8, t) * (1 - sm(0.85, 0.95, t)), blow = sm(0.85, 1.0, t) * (1 - sm(1.9, 2.3, t))
    x.shadow(-6, 0, 44)
    x.cast({ x: -60, wing: 0.3 + 0.5 * Math.sin(t * 3) * 0.5 + inhale * 0.4, reach: blow * 0.9 - inhale * 0.4, jaw: blow, eyes: inhale > 0.3 ? 'closed' : 'open', face: 1, t: t * 6 })
    const mx = -60 + 62 + blow * 9, my = -102 + blow * 4 + inhale * 2
    if (inhale > 0.1) for (let i = 0; i < 10; i++) { const R = rng(i), u = ((t * 2 + R.next()) % 1); p.px(mx + 70 * (1 - u) + R.range(-6, 6), my + R.range(-30, 30) * (1 - u), C('#ffb02c')) }
    if (blow > 0.02) {
      // cone of fire: puffs travelling outward and down to the floor
      for (let i = 0; i < 40; i++) {
        const R = rng(100 + i), u = ((t * 1.6 + R.next()) % 1), d = u * 150 * blow, spread = d * 0.32
        const px = mx + d, py = my + d * 0.55 + R.range(-1, 1) * spread * 0.6
        if (py > -2) continue
        firePuff(p, px, py, 1 - u, 6 + u * 12, i * 0.13, FIRE_RAMP)
      }
      p.glow(mx + 60, my + 34, 90, FIRE_RAMP[4], 0.5 * blow)
      for (let i = 0; i < 6; i++) { const fx = 40 + i * 14, h = (10 + Math.sin(t * 9 + i) * 4) * sm(1.0 + i * 0.05, 1.2 + i * 0.05, t) * (1 - sm(2.0, 2.6, t)); if (h > 1) tongue(p, fx, 0, h, 4, Math.sin(t * 5 + i) * 2, t, 3, i + 1, FIRE_RAMP) }
    }
  },
}

export const tentacleSlam = {
  id: 'bosses/tentacle-slam', name: 'Tentacle slam', ...BOSS, duration: 2.6, scene: 'sea',
  desc: 'Two tentacles rise high and slam down, throwing up a wall of water.',
  tags: ['kraken', 'water', 'slam', 'boss'],
  cast: { default: 'kraken', rigs: ['XL'] },
  shake: t => (t > 1.0 && t < 1.25 ? 3 : 0),
  draw(p, t, x) {
    const raise = sm(0.2, 0.8, t) * (1 - sm(0.92, 1.0, t)), SLAM = 1.0, a = t - SLAM
    x.cast({ x: -40, reach: raise - (a > 0 && a < 0.3 ? 0.4 : 0) * (1 - seg(a, 0, 0.3)), eyes: raise > 0.6 ? 'angry' : a > 0 && a < 0.8 ? 'happy' : 'open', mouth: raise > 0.6 ? 'grit' : 'smile', face: 1, t: t * 6 })
    for (let i = 0; i < 26; i++) { const R = rng(i), ang = -Math.PI / 2 + R.range(-1.1, 1.1), v = R.range(80, 200), life = R.range(0.6, 1.1); if (a > 0 && a < life) { const px = 30 + Math.cos(ang) * v * a, py = Math.sin(ang) * v * a + 380 * a * a; if (py < 2) p.disc(px, py, 1 + (i % 3), C(['#ffffff', '#bfe6ff', '#6ab4f2'][i % 3])) } }
    if (a > 0 && a < 0.9) { const u = a / 0.9; p.ellipse(30, 0, 10 + u * 60, 4 + u * 2, C('#bfe6ff'), 1 - u); p.ellipse(30, 0, 6 + u * 48, 2 + u, C('#ffffff'), 1 - u) }
    impact(p, x.sw, 30, -4, a, { size: 1.2, n: 0, ramp: ['#ffffff', '#e8f8ff', '#bfe6ff', '#6ab4f2', '#2a6aa8'].map(C) })
  },
}

// ---------- effects (no actor)
export const explosion = {
  id: 'explosions/fireball', name: 'Fireball explosion', ...FX, duration: 1.6, scene: 'night', cast: null,
  desc: 'A flash, a ball of fire that rolls up into a mushroom of smoke, embers raining down.',
  tags: ['explosion', 'fire', 'smoke'],
  shake: t => (t > 0.1 && t < 0.35 ? 2 : 0),
  draw(p, t, x) {
    const a = t - 0.1
    if (a < 0) { p.px(0, -6, W); return }
    if (a < 0.08) { p.disc(0, -20, 26 * (a / 0.08) + 6, W); p.glow(0, -20, 90, C('#fff6c0'), 0.9) }
    for (let i = 0; i < 14; i++) { const R = rng(i), ang = R.next() * TAU, v = R.range(10, 34), rise = a * R.range(20, 50), u = clamp(a / R.range(0.7, 1.3)); if (u >= 1) continue; const px = Math.cos(ang) * v * ease.outCubic(Math.min(1, a * 3)), py = -20 + Math.sin(ang) * v * 0.6 * ease.outCubic(Math.min(1, a * 3)) - rise; firePuff(p, px, py, 1 - u, 12 + R.range(0, 8), i * 0.37, FIRE_RAMP) }
    for (let i = 0; i < 22; i++) { const R = rng(50 + i), ang = R.next() * TAU, v = R.range(60, 160), life = R.range(0.5, 1.2); if (a < life) x.sw.add(P.EMBER, Math.cos(ang) * v * a, -20 + Math.sin(ang) * v * a + 220 * a * a, Math.cos(ang) * v, Math.sin(ang) * v + 440 * a, a, life, 0, 1) }
    if (a < 0.3) p.ring(0, -2, 10 + a * 220, 2, C('#ffe6a0'), 1 - a / 0.3)
    p.glow(0, -24, 70, C('#ff8a2a'), 0.6 * (1 - clamp(a / 0.9)))
  },
}

export const campfire = {
  id: 'fire/campfire', name: 'Campfire', ...FX, duration: 2, scene: 'night', cast: null,
  desc: 'A crackling campfire on crossed logs: tongues of flame, sparks and a warm glow.',
  tags: ['fire', 'loop', 'ambient'],
  draw(p, t, x) {
    p.glow(0, -14, 80, C('#ff8a2a'), 0.35 + 0.05 * Math.sin(t * 13))
    for (const [x0, x1] of [[-18, 16], [16, -18]]) { p.line(x0, -2, x1, -8, C('#4a2a16')); p.line(x0, -1, x1, -7, C('#6e4224')); p.line(x0, -3, x1, -9, C('#2a160a')) }
    for (let i = 0; i < 5; i++) { const R = rng(i), px = -10 + i * 5, h = 22 + R.range(0, 14) - Math.abs(px) * 0.6; tongue(p, px, -4, h, 5, Math.sin(t * TAU + i) * 3, t, 2, i + 1, FIRE_RAMP) }
    for (let i = 0; i < 6; i++) { const R = rng(30 + i), u = ((t / 2) * 2 + R.next()) % 1; x.sw.add(P.SPARK, R.range(-8, 8) + Math.sin(u * 7 + i) * 6, -20 - u * 60, 0, -40, u, 1, 0, 1) }
    for (let i = -24; i <= 24; i += 6) p.disc(i, 0, 3, C('#5a5a66')); for (let i = -24; i <= 24; i += 6) p.px(i - 1, -2, C('#8a8a96'))
  },
}

const GOLD = ['#ffffff', '#fff0a0', '#ffd23a', '#e8a01a', '#a8601a', '#5a2a10'].map(C)
export const coinBurst = {
  id: 'rewards/coin-burst', name: 'Coin burst', ...FX, duration: 2, scene: 'void', cast: null,
  desc: 'A chest pops open and a fountain of spinning coins bursts out and bounces.',
  tags: ['coins', 'reward', 'loot', 'ui'],
  draw(p, t, x) {
    const open = ease.outBack(seg(t, 0.15, 0.35))
    p.rect(-16, -18, 32, 18, C('#8a4a1e')); p.rect(-16, -18, 32, 2, C('#c87a3a')); p.rect(-16, -10, 32, 2, GOLD[3]); p.rect(-3, -13, 6, 6, GOLD[2])
    const lid = -open * 1.8
    p.poly([[-16, -18], [16, -18], [16 + Math.sin(lid) * 12, -18 - Math.cos(lid) * 12], [-16 + Math.sin(lid) * 12, -18 - Math.cos(lid) * 12]], C('#a85a26'))
    if (t > 0.2) p.glow(0, -22, 50, GOLD[2], 0.5 * (1 - seg(t, 0.4, 1.6)))
    for (let i = 0; i < 16; i++) {
      const R = rng(i), born = 0.22 + R.range(0, 0.25), a = t - born; if (a < 0) continue
      const vx = R.range(-70, 70), vy = R.range(-200, -130), g = 420
      let px = vx * a, py = -18 + vy * a + 0.5 * g * a * a
      const tl = (-vy + Math.sqrt(vy * vy + 2 * g * 18)) / g
      if (a > tl) { const b = a - tl; px = vx * tl + vx * 0.4 * b; py = -Math.abs(Math.sin(b * 10)) * 12 * Math.exp(-b * 4) }
      const spin = Math.abs(Math.cos(t * 14 + i)), w = Math.max(1, 4 * spin)
      p.ellipse(px, py - 4, w, 4, GOLD[spin > 0.5 ? 2 : 3]); if (spin > 0.6) p.px(px - 1, py - 6, W)
    }
    if (t > 0.3 && t < 1.4) for (let i = 0; i < 5; i++) sparkle(p, Math.cos(i * 1.3 + t * 2) * 28, -40 + Math.sin(i * 2.2 + t * 3) * 18, 3, W, GOLD[1], 0.6)
    pop(p, '+50', -8, -56, t - 0.35, GOLD[2])
  },
}

export const levelUp = {
  id: 'rewards/level-up', name: 'Level up', ...FX, duration: 2.2, scene: 'void', cast: null,
  desc: 'A column of golden light, rising rings and a bold LEVEL UP that pops in and bounces.',
  tags: ['level', 'reward', 'ui', 'holy'],
  draw(p, t, x) {
    const beam = sm(0.05, 0.3, t) * (1 - sm(1.5, 2.0, t))
    if (beam > 0) {
      p.glowLine(0, -140, 0, 0, 26 * beam, GOLD[3], 0.5 * beam)
      for (let y = -140; y < 0; y++) { const w = Math.round((6 + Math.sin(y * 0.15 + t * 12) * 1.5) * beam); if (w < 1) continue; p.rect(-w, y, w * 2, 1, GOLD[2]); p.rect(-Math.ceil(w / 2), y, Math.ceil(w / 2) * 2, 1, GOLD[1]); p.rect(-1, y, 2, 1, W) }
      p.glow(0, -60, 70, GOLD[2], 0.4 * beam)
    }
    for (let i = 0; i < 3; i++) { const u = ((t * 0.9 + i / 3) % 1); if (t > 0.2 && t < 1.8) { const y = -u * 110, r = 22 + u * 8; for (let k = 0; k < 40; k++) { const a = (k / 40) * TAU; p.px(Math.cos(a) * r, y + Math.sin(a) * r * 0.25, Math.sin(a) > 0 ? GOLD[1] : GOLD[3]) } } }
    const s = ease.outElastic(seg(t, 0.4, 1.0)) * (1 - sm(1.7, 2.0, t))
    if (s > 0.05) p.text('LEVEL UP', 0, -96 - 6 * (1 - s), GOLD[1], { align: 'center', scale: Math.max(1, Math.round(2 * s)), outline: C('#5a2a10') })
    for (let i = 0; i < 10; i++) { const R = rng(i), u = ((t * 0.7 + R.next()) % 1); if (t > 0.3 && t < 1.9) x.sw.add(P.STAR, R.range(-30, 30), -u * 120, 0, -30, u, 1, 0, 1) }
  },
}

export const lightning = {
  id: 'electric/lightning-strike', name: 'Lightning strike', ...FX, duration: 1.8, scene: 'night', cast: null,
  desc: 'The sky flickers, then a jagged bolt cracks down, forks, and scorches the ground.',
  tags: ['lightning', 'electric', 'storm'],
  shake: t => (t > 0.5 && t < 0.62 ? 2.5 : 0),
  draw(p, t, x) {
    const a = t - 0.5
    if (t > 0.3 && t < 0.5 && Math.floor(t * 40) % 3 === 0) p.glow(0, -120, 140, C('#5a5aa8'), 0.35)
    if (a > 0 && a < 0.35) {
      const seed = Math.floor(a * 20), r = rng(seed + 3), path = bolt(r, -6, -140, 4, -2, { jag: 0.25, depth: 5 })
      const col = a < 0.06 ? W : C('#b8e8ff')
      for (let i = 1; i < path.length; i++) { p.line(path[i - 1][0] + 1, path[i - 1][1], path[i][0] + 1, path[i][1], C('#5aa8ff')); p.line(path[i - 1][0], path[i - 1][1], path[i][0], path[i][1], col) }
      for (const f of forks(r, path, { count: 3, len: 24 })) for (let i = 1; i < f.length; i++) p.line(f[i - 1][0], f[i - 1][1], f[i][0], f[i][1], C('#8ad0ff'))
      p.glow(0, -60, 110, C('#8ad0ff'), 0.7 * (1 - a / 0.35))
      if (a < 0.05) p.glow(0, -70, 200, W, 0.6)
    }
    impact(p, x.sw, 2, -2, a, { size: 1, ramp: ['#ffffff', '#e0f6ff', '#8ad0ff', '#3a8aff', '#2a2a8a'].map(C) })
    if (a > 0.1) { const u = clamp((a - 0.1) / 1.1); p.ellipse(2, 1, 14, 3, C('#1a1a24'), 0.9 * (1 - u)); for (let i = 0; i < 5; i++) { const R = rng(200 + i), uu = (a * 0.6 + R.next()) % 1; p.disc(2 + R.range(-6, 6), -uu * 40, 2 + uu * 4, C('#6a6478'), 0.5 * (1 - uu) * (1 - u)) } }
  },
}

const ARC = ['#ffffff', '#e8c8ff', '#b07aff', '#7a3ad8', '#4a1f9a', '#2a1060'].map(C)
export const portal = {
  id: 'transitions/portal', name: 'Portal', ...FX, duration: 2.4, scene: 'tower', cast: null,
  desc: 'A swirling portal tears open, pulls in sparks, pulses, and closes with a snap.',
  tags: ['portal', 'arcane', 'transition'],
  draw(p, t, x) {
    const open = ease.outBack(seg(t, 0.1, 0.6)) * (1 - ease.inBack(seg(t, 1.9, 2.3))), R = 34 * open, ry = R * 1.25
    if (R < 1) return
    for (let i = 5; i >= 0; i--) { const rr = R * (1 - i * 0.14); p.ellipse(0, -48, rr, rr * 1.25, ARC[5 - i]) }
    for (let k = 0; k < 3; k++) for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU + t * (3 + k), rr = R * (0.35 + k * 0.22) * (0.9 + 0.1 * Math.sin(i * 3 + t * 8)); p.px(Math.cos(a) * rr, -48 + Math.sin(a) * rr * 1.25, ARC[k]) }
    p.ellipse(0, -48, R * 0.25, R * 0.3, C('#0a0614'))
    p.glow(0, -48, R * 2.4, ARC[2], 0.45)
    for (let i = 0; i < 14; i++) { const Rr = rng(i), u = ((t * 1.2 + Rr.next()) % 1), a = Rr.next() * TAU + u * 3, d = (1 - u) * 80; x.sw.add(P.MOTE, Math.cos(a) * d, -48 + Math.sin(a) * d * 0.9, 0, 0, u, 1, 0, 1) }
    if (t > 1.9 && t < 2.35) { const u = seg(t, 2.25, 2.35); if (u > 0) { p.disc(0, -48, 8 * (1 - u), W); for (let i = 0; i < 4; i++) p.line(0, -48, Math.cos(i * TAU / 4) * 20 * (1 - u), -48 + Math.sin(i * TAU / 4) * 20 * (1 - u), W) } }
  },
}

const HEAL = ['#ffffff', '#eaffd8', '#b8f07a', '#6ad04a', '#3a9a3a', '#1a5a2a'].map(C)
export const healAura = {
  id: 'light/heal-aura', name: 'Healing aura', ...FX, duration: 2.4, scene: 'void', cast: null,
  desc: 'Soft green light wells up from the ground with rising plus signs and leaves.',
  tags: ['heal', 'aura', 'holy', 'nature'],
  draw(p, t, x) {
    const k = Math.sin((t / 2.4) * Math.PI)
    if (k > 0.15) { p.ellipse(0, 0, 40 * k, 7 * k, HEAL[4]); p.ellipse(0, 0, 30 * k, 5 * k, HEAL[3]); p.ellipse(0, 0, 18 * k, 3 * k, HEAL[2]) }
    p.glow(0, -30, 80, HEAL[3], 0.35 * k)
    for (let i = 0; i < 5; i++) { const xx = -20 + i * 10, h = 60 + Math.sin(t * 3 + i) * 20; p.glowLine(xx, 0, xx, -h * k, 6, HEAL[3], 0.35 * k) }
    for (let i = 0; i < 9; i++) { const R = rng(i), u = ((t / 2.4) * 2 + R.next()) % 1, px = R.range(-26, 26) + Math.sin(u * 6 + i) * 4, py = -u * 100; if (i % 3 === 0) { const c = HEAL[1]; p.rect(px - 1, py - 4, 3, 9, HEAL[4], 1 - u); p.rect(px - 4, py - 1, 9, 3, HEAL[4], 1 - u); p.rect(px, py - 3, 1, 7, c, 1 - u); p.rect(px - 3, py, 7, 1, c, 1 - u) } else { p.ellipse(px, py, 3, 1.6, HEAL[3], 1 - u); p.px(px - 1, py, HEAL[1]) } }
    for (let i = 0; i < 6; i++) sparkle(p, Math.cos(i + t * 2) * 30, -50 + Math.sin(i * 2 + t * 3) * 30, 2, W, HEAL[2], 0.5 * k)
  },
}
