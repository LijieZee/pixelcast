// Reactions, emotes and daily life: the cast being themselves.
import { C, W, track, impact, dust, smear, pop, sm, seg, ease, clamp, lerp, TAU, P, rng, sparkle } from './_fx.js'

const STAGE = { size: [256, 160], origin: [128, 140], fps: 30, loop: true }
const HUMANOID = ['S', 'M', 'L']
const REST = { nf: [7, 0], ff: [-7, 0], nh: [8, -38], fh: [-6, -40] }
const breathe = t => ({ crouch: Math.sin(t * 4) * 0.8 })

// ---------- reactions
export const dizzy = {
  id: 'reactions/dizzy', name: 'Dizzy', ...STAGE, duration: 2.4, scene: 'dungeon',
  desc: 'Bonked: stars and birds circle the head while the body wobbles, then shakes it off.',
  tags: ['stun', 'dizzy', 'status'],
  cast: { default: 'orc', rigs: HUMANOID },
  draw(p, t, x) {
    const wob = Math.sin(t * 5) * (1 - sm(1.8, 2.1, t))
    const pose = { ...REST, lean: wob * 12, crouch: 3 + wob * 2, nh: [6 + wob * 6, -32], fh: [-8 + wob * 4, -34], eyes: t < 1.9 ? 'hurt' : 'open', mouth: t < 1.9 ? 'open' : 'smile' }
    if (t > 1.9 && t < 2.15) Object.assign(pose, { tilt: Math.sin(t * 60) * 12 })
    x.shadow(0, 0, 14 * x.k); x.cast({ ...pose, face: 1 })
    const S = x.spec.skel, hy = -(S.hip + S.torso + S.headUp + 16) * x.k, on = 1 - sm(1.8, 2.0, t)
    if (on > 0) for (let i = 0; i < 5; i++) { const a = t * 4 + (i / 5) * TAU, sx = Math.cos(a) * 20, sy = hy + Math.sin(a) * 5, front = Math.sin(a) > 0; if (i % 2) { p.disc(sx, sy, 2, C('#ffe066')); sparkle(p, sx, sy, 3, W, C('#ffe066'), 0.5 * on) } else { p.rect(sx - 2, sy, 5, 2, C(front ? '#5a8aff' : '#3a5ab8')); p.px(sx + 3, sy - 1, C('#ffb02c')) } }
    if (t > 1.9 && t < 2.2) for (let i = 0; i < 3; i++) p.line(-22 - i * 3, -60 + i * 6, -14 - i * 3, -60 + i * 6, W, 0.6)
  },
}

export const slimeSplat = {
  id: 'reactions/splat', name: 'Squash & splat', ...STAGE, duration: 2.2, scene: 'meadow',
  desc: 'Drops from the sky, squashes flat with a splash, wobbles back into shape and smiles.',
  tags: ['squash', 'bounce', 'landing'],
  cast: { default: 'slime', rigs: ['blob'] },
  draw(p, t, x) {
    const fall = seg(t, 0, 0.45), LAND = 0.45
    const lift = t < LAND ? (1 - ease.inQuad(fall)) * 110 : 0
    const a = t - LAND
    const squash = t < LAND ? -0.35 * fall : a < 0.12 ? lerp(-0.35, 0.95, a / 0.12) : 0.95 * Math.exp(-a * 5) * Math.cos(a * 18)
    x.shadow(0, 0, 18, lift)
    for (let i = 0; i < 10; i++) { const R = rng(i), ang = Math.PI + 0.2 + R.next() * (Math.PI - 0.4), v = R.range(50, 120), life = 0.6; if (a > 0 && a < life) p.disc(Math.cos(ang) * v * a, Math.sin(ang) * v * a + 300 * a * a - 4, 2, C(i % 2 ? '#8af0c4' : '#4ad09a')) }
    if (a > 0 && a < 0.8) p.ellipse(0, 1, 26 * Math.min(1, a * 5), 3, C('#2aa878'), 0.6 * (1 - a / 0.8))
    x.cast({ lift, squash, eyes: a > 0 && a < 0.5 ? 'hurt' : t < LAND ? 'open' : 'happy', mouth: a > 0 && a < 0.5 ? 'open' : 'smile', face: 1 })
  },
}

// ---------- emotes
export const waveHello = {
  id: 'emotes/wave', name: 'Wave hello', ...STAGE, duration: 2, scene: 'plaza',
  desc: 'A big friendly wave with a little hop and a heart.',
  tags: ['wave', 'greet', 'friendly'],
  cast: { default: 'cat', rigs: HUMANOID },
  draw(p, t, x) {
    const w = Math.sin(t * 14) * sm(0.2, 0.4, t) * (1 - sm(1.5, 1.7, t))
    const hop = Math.max(0, Math.sin(seg(t, 0.25, 0.6) * Math.PI)) * 6
    x.shadow(0, 0, 12 * x.k, hop)
    x.cast({ ...REST, ...breathe(t), lift: hop, nh: [14 + w * 5, -66 + Math.abs(w) * 2], eyes: 'happy', mouth: 'open', face: 1, tilt: w * 4 })
    const ha = t - 0.5
    if (ha > 0 && ha < 1.2) { const u = ha / 1.2, hx = 20 + Math.sin(u * 8) * 3, hy = -100 * x.k - u * 30; for (const [dx, dy] of [[-2, 0], [2, 0]]) p.disc(hx + dx, hy + dy, 2.6, C('#ff5a7a'), 1 - u * u); p.poly([[hx - 4.5, hy + 1], [hx + 4.5, hy + 1], [hx, hy + 6]], C('#ff5a7a'), 1 - u * u); p.px(hx - 2, hy - 1, W) }
  },
}

export const angrySteam = {
  id: 'emotes/angry', name: 'Angry steam', ...STAGE, duration: 2.2, scene: 'kitchen',
  desc: 'Fists clenched, stomp stomp, steam blasting out of the head.',
  tags: ['angry', 'steam', 'stomp'],
  cast: { default: 'robot', rigs: HUMANOID },
  shake: t => ([0.4, 0.9].some(h => t > h && t < h + 0.08) ? 1 : 0),
  draw(p, t, x) {
    const st1 = Math.max(0, Math.sin(seg(t, 0.2, 0.4) * Math.PI)), st2 = Math.max(0, Math.sin(seg(t, 0.7, 0.9) * Math.PI))
    x.shadow(0, 0, 13 * x.k)
    x.cast({ nf: [7, -st1 * 10], ff: [-7, -st2 * 10], nh: [12, -34 + Math.sin(t * 30) * 1], fh: [-10, -34], lean: 6, eyes: 'angry', mouth: 'grit', face: 1, flash: t > 1.1 && t < 1.6 ? 1.5 * (Math.floor(t * 20) % 2) : 0 })
    for (const at of [0.4, 0.9]) dust(p, at === 0.4 ? 7 : -7, 0, t - at, { n: 4, size: 0.7, seed: at * 10 })
    const top = -112 * x.k
    for (let i = 0; i < 10; i++) { const R = rng(i), born = 0.9 + R.range(0, 0.9), life = 0.8, u = (t - born) / life; if (u <= 0 || u >= 1) continue; const side = i % 2 ? 1 : -1, px = side * (8 + u * 18), py = top - u * 30; p.disc(px, py, 2 + u * 5, C(u < 0.5 ? '#ffffff' : '#d8dce8'), 0.85 * (1 - u)) }
    if (t > 1.0 && t < 1.8) { const cx = 16, cy = top + 4; p.line(cx - 3, cy - 3, cx + 3, cy + 3, C('#ff3a3a')); p.line(cx + 3, cy - 3, cx - 3, cy + 3, C('#ff3a3a')); p.line(cx, cy - 4, cx, cy + 4, C('#ff3a3a')); p.line(cx - 4, cy, cx + 4, cy, C('#ff3a3a')) }
  },
}

// ---------- daily life
const HEAT = ['#ffffff', '#ffec96', '#ffb02c', '#ec6a16', '#bc2c0e', '#701206'].map(C)
export const forgeHammer = {
  id: 'daily/forge', name: 'Forge', ...STAGE, duration: 2.6, scene: 'forge',
  desc: 'Three hammer blows on a red-hot ingot, sparks flying, then a proud look at the work.',
  tags: ['forge', 'hammer', 'sparks', 'craft'],
  cast: { default: 'dwarf-smith', rigs: HUMANOID },
  draw(p, t, x) {
    const HITS = [0.55, 1.05, 1.55], last = HITS.filter(h => t >= h).length
    const swing = t => { let b = 0; for (const h of HITS) { const z = t - h; if (z > -0.4 && z < 0) b = Math.max(b, z > -0.08 ? 1 - (-z / 0.08) : 0.0); else if (z >= 0 && z < 0.25) b = Math.max(b, 1 - z / 0.25) } return b }
    const s = swing(t), up = HITS.some(h => t > h - 0.4 && t < h - 0.08)
    const ax = -30, k = x.k
    const nh = up ? [10, -78] : s > 0.5 ? [26, -38] : [16, -50]
    x.shadow(ax, 0, 14 * k)
    // anvil
    p.rect(14, -22, 40, 6, C('#5a6070')); p.rect(14, -22, 40, 1, C('#9aa2b4')); p.poly([[8, -22], [14, -22], [14, -17]], C('#5a6070')); p.rect(24, -16, 20, 8, C('#3a3e4a')); p.rect(18, -8, 32, 8, C('#2a2e38'))
    const heat = clamp(0.9 - t * 0.12 + (HITS.some(h => t > h && t < h + 0.1) ? 0.3 : 0))
    const flat = Math.min(3, last) / 3
    p.rect(28 - flat * 4, -26 + flat, 14 + flat * 8, 4 - flat, HEAT[Math.floor((1 - heat) * 4)]); p.rect(28 - flat * 4, -26 + flat, 14 + flat * 8, 1, HEAT[Math.max(0, Math.floor((1 - heat) * 4) - 1)])
    p.glow(35, -24, 30, HEAT[2], 0.25 + heat * 0.3)
    x.cast({ ...REST, nh, fh: [4, -30], nf: [8, 0], ff: [-10, 0], lean: up ? -4 : 10, crouch: s * 4, eyes: t > 1.9 ? 'happy' : s > 0.6 ? 'closed' : 'open', mouth: t > 1.9 ? 'smile' : 'grit', weapon: up ? -40 : 30, x: ax, face: 1 })
    for (const h of HITS) { const a = t - h; impact(p, x.sw, 34, -26, a, { size: 0.5, n: 0 }); for (let i = 0; i < 16; i++) { const R = rng(h * 100 + i), ang = R.range(-Math.PI + 0.3, -0.3), v = R.range(60, 180), life = R.range(0.3, 0.7); if (a > 0 && a < life) x.sw.add(P.SPARK, 34 + Math.cos(ang) * v * a, -26 + Math.sin(ang) * v * a + 380 * a * a, Math.cos(ang) * v, Math.sin(ang) * v + 760 * a, a, life, 0, 1) } }
    if (t > 2.0 && t < 2.4) sparkle(p, 30, -28, 4 * Math.sin(seg(t, 2.0, 2.4) * Math.PI), W, HEAT[1], 0.8)
  },
}

export const stirPot = {
  id: 'daily/cook', name: 'Cook', ...STAGE, duration: 3, scene: 'kitchen',
  desc: 'Stirring a bubbling pot, a taste from the ladle, and a happy shiver.',
  tags: ['cook', 'pot', 'steam', 'food'],
  cast: { default: 'mushroom-chef', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, ax = -26, stir = t < 1.8 ? t * 5 : 9
    const taste = sm(1.8, 2.1, t) * (1 - sm(2.6, 2.9, t))
    const nh = taste > 0.5 ? [12, -70] : [20 + Math.cos(stir) * 6, -34 + Math.sin(stir) * 2]
    x.shadow(ax, 0, 12 * k)
    // pot on a little stove
    p.rect(8, -18, 40, 18, C('#3a3a46')); p.rect(8, -18, 40, 2, C('#5a5a6a'))
    for (let i = 0; i < 3; i++) p.ellipse(18 + i * 10, -18, 3, 2, C(Math.sin(t * 9 + i) > 0 ? '#ffb02c' : '#ff6a16'))
    p.ellipse(28, -34, 18, 6, C('#2a2a32')); p.rect(10, -34, 36, 16, C('#4a4a58')); p.rect(10, -34, 36, 2, C('#7a7a8c')); p.ellipse(28, -34, 16, 4, C('#c86a2a'))
    for (let i = 0; i < 5; i++) { const R = rng(i), u = ((t * 1.3 + R.next()) % 1), bx = 18 + R.next() * 20; p.disc(bx, -34 - u * 2, 1 + u * 1.5, C('#e8904a'), 1 - u) }
    for (let i = 0; i < 6; i++) { const R = rng(20 + i), u = ((t * 0.5 + R.next()) % 1); p.disc(20 + R.next() * 16 + Math.sin(u * 6 + i) * 4, -40 - u * 40, 2 + u * 4, C('#f2f0f4'), 0.5 * (1 - u)) }
    x.cast({ ...REST, nh, fh: [4, -34], nf: [8, 0], ff: [-8, 0], lean: taste > 0.5 ? -4 : 8, x: ax, face: 1, weapon: taste > 0.5 ? -120 : 60, eyes: t > 2.2 && t < 2.7 ? 'happy' : 'open', mouth: taste > 0.5 ? 'o' : 'smile', tilt: t > 2.2 && t < 2.7 ? Math.sin(t * 50) * 4 : 0 })
    if (t > 2.2 && t < 2.8) for (let i = 0; i < 3; i++) sparkle(p, ax + 18 + i * 8, -100 * k + Math.sin(t * 8 + i) * 3, 2, W, C('#ffe066'), 0.7)
  },
}
