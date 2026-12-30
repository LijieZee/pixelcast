// Batch 2, part 3: reactions and emotes. See docs/BRIEF.md.
import { C, W, track, hitstop, impact, dust, smear, pop, sm, seg, ease, clamp, lerp, TAU, P, rng, sparkle } from './_fx.js'
import { tongue } from '../vendor/pixelfx/critters-lib.js'
import { bolt } from '../vendor/pixelfx/index.js'
import { joints, POSE } from '../cast/index.js'
import { ik } from '../cast/kit.js'

const STAGE = { size: [256, 160], origin: [128, 140], fps: 30, loop: true }
const HUMANOID = ['S', 'M', 'L']
const INK = C('#140c18')
const REST = { nf: [7, 0], ff: [-7, 0], nh: [8, -38], fh: [-6, -40], lean: 0, crouch: 0, tilt: 0 }
const idle = t => ({ ...REST, crouch: Math.sin(t * TAU / 1.2) * 0.8 })
// Screen point of a joint (head, chest, hip, nh …) for a pose drawn by x.cast.
function at(x, pose, part = 'head') {
  const Q = { ...POSE, ...pose }, J = joints(x.spec, Q), [jx, jy] = J[part], f = Q.face < 0 ? -1 : 1
  return [Q.x + f * jx, Q.y - Q.lift + jy * (1 - Q.squash * 0.25)]
}
// Lying on the back, head toward -x (face is the body direction it fell from).
const flat = (x, s = 1) => ({ crouch: x.spec.skel.hip - 5, lean: -86 * s, tilt: -40 * s, nf: [30, -3], ff: [24, -1], nh: [-8, -12], fh: [-30, -6] })
// Translucent box (blended, not dithered): ice, glass.
function glass(p, x0, y0, w, h, c, a) { p.each(x0, y0, x0 + w - 1, y0 + h - 1, (lx, ly, sx, sy) => p.blendPx(sx, sy, c, a)) }
// Little shaded heart with an outline.
function heart(p, x, y, s, a = 1, ramp = HEART) {
  if (a <= 0.05) return
  const r = 2.2 * s, tri = d => [[x - 4.3 * s - d, y + 0.6 * s], [x + 4.3 * s + d, y + 0.6 * s], [x, y + 5.4 * s + d * 1.4]]
  for (const dx of [-1, 1]) p.disc(x + dx * 2 * s, y, r + 1, ramp[0], a); p.poly(tri(1), ramp[0], a)
  for (const dx of [-1, 1]) p.disc(x + dx * 2 * s, y, r, ramp[2], a); p.poly(tri(0), ramp[2], a)
  p.disc(x + 1.2 * s, y + 2 * s, r * 0.9, ramp[1], a); p.disc(x - 2 * s, y - 0.4 * s, Math.max(0.6, r * 0.45), ramp[3], a)
}
const HEART = ['#3a0a1e', '#c8224a', '#ff4a72', '#ffc0cc'].map(C)

// ---------- reactions
export const knockback = {
  id: 'reactions/knockback', name: 'Knockback', ...STAGE, duration: 3, scene: 'dojo',
  desc: 'An unseen blow lands, the body flies back, bounces twice across the floor and gets back up.',
  tags: ['hit', 'knockback', 'bounce', 'recoil'],
  cast: { default: 'brawler', rigs: HUMANOID },
  shake: t => (t > 0.35 && t < 0.5 ? 3 : t > 0.82 && t < 0.9 ? 1 : 0),
  draw(p, time, x) {
    const HIT = 0.35, t = hitstop(time, HIT, 0.1), k = x.k
    const L1 = 0.8, L2 = 1.12, L3 = 1.32
    const px = t < HIT ? 44 : t < L1 ? lerp(44, -10, ease.outQuad(seg(t, HIT, L1))) : t < L3 ? lerp(-10, -42, ease.outQuad(seg(t, L1, L3))) : t < 2.2 ? -42 : lerp(-42, 44, ease.inOutQuad(seg(t, 2.2, 2.9)))
    const hop = (a, b, h) => (t > a && t < b ? Math.sin(seg(t, a, b) * Math.PI) * h : 0)
    const lift = hop(HIT, L1, 30) + hop(L1, L2, 12) + hop(L2, L3, 4)
    const GUARD = { ...REST, nh: [12, -44], fh: [3, -47], nf: [9, 0], ff: [-9, 0], lean: 6, mouth: 'flat' }
    const FLY = { lean: -34, crouch: 6, nh: [22, -56], fh: [14, -64], nf: [20, -14], ff: [12, -6], eyes: 'hurt', mouth: 'open' }
    const SPRAWL = { lean: -40, crouch: x.spec.skel.hip - 14, nh: [16, -30], fh: [-14, -20], nf: [26, -4], ff: [20, -2], eyes: 'hurt', mouth: 'open' }
    const walk = t > 2.2 && t < 2.9 ? Math.sin(seg(t, 2.2, 2.9) * TAU * 3) : 0
    const pose = track(t, [
      [0, { ...GUARD, crouch: Math.sin(t * 8) }], [HIT, GUARD], [HIT + 0.08, FLY], [L1 - 0.05, { ...FLY, lean: -46 }], [L1 + 0.04, SPRAWL],
      [L2 - 0.08, { ...SPRAWL, lean: -30, crouch: SPRAWL.crouch - 6 }], [L2 + 0.03, SPRAWL], [L3 + 0.1, { ...SPRAWL, lean: -44 }], [1.65, { ...SPRAWL, lean: -44 }],
      [1.9, { ...REST, crouch: 12, lean: 24, nh: [14, -22], fh: [8, -24], nf: [10, 0], ff: [-6, 0], eyes: 'hurt', mouth: 'grit' }],
      [2.15, { ...REST, lean: 2, nh: [6, -40], fh: [-8, -38], eyes: 'open', mouth: 'flat', tilt: -8 }],
      [2.9, { ...GUARD, lean: 8 }], [3, { ...GUARD }],
    ])
    if (walk) Object.assign(pose, { nf: [7 + walk * 8, -Math.max(0, walk) * 4], ff: [-7 - walk * 8, -Math.max(0, -walk) * 4], crouch: Math.abs(walk) * 1.5 })
    const face = 1, flashK = time > HIT && time < HIT + 0.1 ? 1 : 0
    x.shadow(px, 0, 16 * k, lift)
    if (t > HIT && t < L1) smear(p, [[px + 34, -40 - lift], [px + 10, -44 - lift]], W, 0.7), smear(p, [[px + 30, -60 - lift], [px + 12, -58 - lift]], W, 0.5)
    x.cast({ ...pose, x: px, lift, face, flash: flashK })
    impact(p, x.sw, 56, -58 * k, time - HIT, { size: 1.2, dir: -1 })
    for (const [i, L] of [[0, L1], [1, L2], [2, L3]]) dust(p, -10 - i * 18, 0, t - L, { n: 7 - i * 2, dir: -1, seed: 7 + i, size: 1 - i * 0.25 })
    dust(p, -42, 0, t - 1.75, { n: 4, size: 0.6, seed: 4 })
    pop(p, '-48', 52, -96 * k, time - HIT - 0.05)
  },
}

export const knockout = {
  id: 'reactions/knockout', name: 'Knockout', ...STAGE, duration: 3.4, scene: 'dungeon',
  desc: 'Staggers, spins on one foot, falls flat with stars circling, a ghostly KO pops up, then gets back up.',
  tags: ['ko', 'knockout', 'faint', 'stars'],
  cast: { default: 'orc', rigs: HUMANOID },
  shake: t => (t > 1.55 && t < 1.65 ? 2 : 0),
  draw(p, t, x) {
    const k = x.k, wob = Math.sin(t * 9) * (1 - sm(0.7, 0.85, t))
    const spin = t > 0.85 && t < 1.35, face = spin ? (Math.floor((t - 0.85) / 0.07) % 2 ? -1 : 1) : 1
    const DOWN = flat(x)
    const pose = track(t, [
      [0, idle(t)], [0.15, { ...REST, lean: 10, crouch: 3, eyes: 'hurt', mouth: 'open' }],
      [0.85, { ...REST, lean: -6, crouch: 2, nh: [18, -52], fh: [-16, -54], nf: [4, 0], ff: [-4, -4], eyes: 'hurt', mouth: 'open' }],
      [1.35, { ...REST, lean: -14, nh: [20, -60], fh: [-18, -58], nf: [3, 0], ff: [-10, -8], eyes: 'hurt', mouth: 'open' }],
      [1.58, { ...DOWN, eyes: 'hurt', mouth: 'open' }], [2.45, { ...DOWN, eyes: 'hurt', mouth: 'open' }],
      [2.75, { ...REST, crouch: 14, lean: 22, nh: [12, -22], fh: [6, -24], nf: [10, 0], ff: [-6, 0], eyes: 'hurt', mouth: 'flat' }],
      [3.05, { ...REST, tilt: Math.sin(t * 40) * 6 * (1 - sm(3.0, 3.2, t)), eyes: 'open', mouth: 'flat' }], [3.4, idle(t)],
    ])
    if (wob && t < 0.85) Object.assign(pose, { lean: pose.lean + wob * 10, nf: [7 + wob * 5, -Math.max(0, wob) * 5], ff: [-7 + wob * 5, -Math.max(0, -wob) * 5] })
    const bx = t < 0.85 ? wob * 6 : 0, bounce = t > 1.58 && t < 1.8 ? Math.sin(seg(t, 1.58, 1.8) * Math.PI) * 4 : 0
    x.shadow(bx + (t > 1.5 && t < 2.6 ? -14 : 0), 0, (t > 1.5 && t < 2.6 ? 26 : 14) * k)
    x.cast({ ...pose, x: bx, lift: bounce, face })
    if (spin) for (let i = 0; i < 3; i++) { const a = t * 30 + i * 2.1; p.arc(0, -40 * k, 18 * k, 1, a, a + 1.2, C(i ? '#c8c0d8' : '#ffffff')) }
    dust(p, -20, 0, t - 1.58, { n: 9, size: 1.1, seed: 2 })
    const on = sm(1.6, 1.75, t) * (1 - sm(2.4, 2.55, t))
    if (on > 0) { const [hx, hy] = at(x, { ...pose, face }); for (let i = 0; i < 5; i++) { const a = t * 5 + (i / 5) * TAU, sx = hx + 4 + Math.cos(a) * 15, sy = hy - 20 + Math.sin(a) * 4; if (Math.sin(a) < 0 && i % 2) continue; p.disc(sx, sy, 2.2, C('#ffe066'), 1); p.px(sx - 1, sy - 1, W); sparkle(p, sx, sy, 3, W, C('#ffe066'), 0.6 * on) } }
    const ko = t - 1.85
    if (ko > 0 && ko < 0.75) {
      const u = ko / 0.75, s = ko < 0.12 ? 3 + 2 * (1 - ko / 0.12) : 3, yy = -66 - u * 22 + Math.sin(ko * 18) * 1.5, a = 1 - sm(0.6, 1, u)
      p.glow(-14, yy + 6, 30, C('#a0c0ff'), 0.5 * a)
      p.text('KO', -14, yy, C(Math.floor(ko * 20) % 2 ? '#eaf2ff' : '#bcd4ff'), { font: 'big', scale: Math.round(s), align: 'center', outline: C('#2a2a5a'), a })
    }
  },
}

const ICE = ['#0e2448', '#2a5a9a', '#5aa0dc', '#9ad4f6', '#d8f4ff', '#ffffff'].map(C)
export const frozen = {
  id: 'reactions/frozen', name: 'Frozen solid', ...STAGE, duration: 3.4, scene: 'night',
  desc: 'Frost creeps up from the feet into a solid ice block, the block shivers, cracks and shatters free.',
  tags: ['ice', 'freeze', 'status', 'shatter'],
  cast: { default: 'fox-courier', rigs: HUMANOID },
  shake: t => (t > 2.3 && t < 2.42 ? 2 : 0),
  draw(p, t, x) {
    const k = x.k, BREAK = 2.3, a = t - BREAK, Hb = (x.spec.skel.hip + x.spec.skel.torso + x.spec.skel.headUp + 16) * k
    const grow = ease.outQuad(seg(t, 0.35, 1.35)), ice = t < BREAK ? grow : 0
    const shiv = t > 1.5 && t < BREAK ? Math.round(Math.sin(t * 70) * (t > 1.9 ? 1.5 : 0.7)) : 0
    const brr = a > 0 && a < 0.8 ? Math.round(Math.sin(t * 60)) : 0
    const pose = track(t, [[0, idle(t)], [0.4, { ...REST, nh: [12, -50], fh: [-12, -52], eyes: 'open', mouth: 'o', lean: -4, weapon: 175 }], [1.3, { ...REST, nh: [12, -54], fh: [-12, -56], eyes: 'hurt', mouth: 'grit', lean: -6, weapon: 175 }],
      [BREAK, { ...REST, nh: [12, -54], fh: [-12, -56], eyes: 'hurt', mouth: 'grit', lean: -6, weapon: 175 }], [BREAK + 0.1, { ...REST, nh: [6, -46], fh: [4, -48], crouch: 4, eyes: 'hurt', mouth: 'grit', lean: 8 }],
      [3.0, { ...REST, nh: [6, -46], fh: [4, -48], crouch: 3, eyes: 'open', mouth: 'grit', lean: 6 }], [3.4, idle(t)]])
    x.shadow(0, 0, (ice > 0.2 ? 22 : 14) * k)
    x.cast({ ...pose, x: shiv + brr, face: 1, flash: t < BREAK ? 0.45 * grow : 0.45 * (1 - sm(0, 0.9, a)) })
    if (ice > 0) { // the block: rises from the floor with a jagged frosted crest
      const hw = 26 * k, top = -Hb * ice, X = -32 * k + shiv
      glass(p, X, top, hw * 2, -top, ICE[2], 0.5); p.each(X, top, X + hw * 2 - 1, -1, (lx, ly, sx, sy) => { const d = (lx - X) + (ly - top) * 0.5; if (d % 22 < 5) p.blendPx(sx, sy, ICE[4], 0.22) }); glass(p, X + 1, top, 4, -top, ICE[4], 0.35); glass(p, X + hw * 2 - 5, top, 4, -top, ICE[1], 0.4); glass(p, X, top, hw * 2, 4, ICE[4], 0.4)
      for (let i = 0; i < hw * 2; i++) { const j = Math.round(Math.abs(Math.sin(i * 1.7 + 2)) * 3 * (1 - grow * 0.6)); p.rect(X + i, top - j, 1, j + 1, ICE[i % 5 ? 3 : 4]); p.px(X + i, top - j - 1, ICE[1]) }
      p.rect(X - 1, top, 1, -top, ICE[0]); p.rect(X + hw * 2, top, 1, -top, ICE[0]); p.rect(X, top, 1, -top, ICE[4]); p.rect(X + hw * 2 - 1, top, 1, -top, ICE[2])
      for (const [sx, sl] of [[6, 18], [11, 9], [30, 12]]) if (-top > sl + 6) p.line(X + sx * k, top + 4, X + (sx - 6) * k, top + 4 + sl, ICE[5])
      if (t > 1.9) { const cr = seg(t, 1.9, BREAK); p.polyline([[X + hw, top + 8], [X + hw - 5, top + 8 + 14 * cr], [X + hw + 3, top + 10 + 26 * cr], [X + hw - 2, top + 10 + 40 * cr]], ICE[5]) }
      p.glow(shiv, top / 2, 40 * k, ICE[2], 0.25 * ice)
      for (let i = -3; i < hw * 2 + 3; i++) { const h = Math.round((2 + Math.abs(Math.sin(i * 0.45)) * 3) * Math.min(1, ice * 3)); p.rect(X + i, -h - 1, 1, h + 1, ICE[1]); p.rect(X + i, -h, 1, h, ICE[i % 4 ? 4 : 3]); p.px(X + i, -h, W) }
    }
    for (let i = 0; i < 8; i++) { const R = rng(30 + i), u = ((t * 0.7 + R.next()) % 1); if (t < BREAK) sparkle(p, R.range(-26, 26) * k, -u * Hb * grow, 2 * Math.sin(u * Math.PI), W, ICE[3], 0.6) }
    if (a > 0) { // shards fly, chips skitter, cold mist
      if (a < 0.08) p.glow(0, -Hb / 2, 60, ICE[4], 0.8)
      for (let i = 0; i < 24; i++) {
        const R = rng(i + 50), ang = -Math.PI / 2 + R.range(-1.5, 1.5), v = R.range(70, 150), oy = -R.next() * Hb, life = R.range(0.5, 0.9)
        if (a > life) continue
        const sx = Math.cos(ang) * v * a, sy = Math.min(-1, oy + Math.sin(ang) * v * a * 0.6 + 260 * a * a), s = R.range(2.5, 6), r = a * 14 + i
        const pts = [0, 2.2, 4.1].map(q => [sx + Math.cos(r + q) * s, sy + Math.sin(r + q) * s])
        p.poly(pts.map(([u, w]) => [u + 1, w + 1]), ICE[0]); p.poly(pts, ICE[i % 3 + 2]); p.px(pts[0][0], pts[0][1], ICE[5])
      }
      for (let i = 0; i < 10; i++) { const R = rng(i + 90), u = clamp(a / 0.9); if (u < 1) sparkle(p, R.range(-30, 30) * (0.4 + u), -R.next() * Hb * (1 - u * 0.5), 3 * (1 - u), W, ICE[3], 0.7) }
      impact(p, x.sw, 0, -Hb / 2, a, { size: 1.1, n: 0, ramp: ICE.slice().reverse() })
    }
    if (a > 0.3 && a < 1) for (let i = 0; i < 3; i++) { const u = ((a - 0.3) * 1.6 + i * 0.33) % 1; p.disc(at(x, pose)[0] + 8 + u * 10, at(x, pose)[1] + 3 - u * 4, 1 + u * 2, ICE[4], 0.6 * (1 - u)) }
  },
}

export const onFire = {
  id: 'reactions/on-fire', name: 'Hot seat', ...STAGE, duration: 3.8, scene: 'plaza',
  desc: 'A stray spark lights the backside, a panicked lap in circles with arms flailing, then a bucket of water puts it out.',
  tags: ['fire', 'burn', 'panic', 'water', 'comedy'],
  cast: { default: 'goblin-gunner', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, IGN = 0.35, RUN0 = 0.7, RUN1 = 2.3, DUMP = 2.6, X0 = 10, XB = 56, BX = XB + 22 * k
    const u = seg(t, RUN0, RUN1), th = u * TAU * 1.5, run = t > RUN0 && t < RUN1
    const circ = v => lerp(X0, XB, v) - Math.sin(v * TAU * 1.5) * 48 - Math.sin(v * Math.PI) * 36
    const px0 = t < IGN ? X0 : t < RUN0 ? X0 - 6 * seg(t, IGN, RUN0) * (1 - seg(t, IGN, RUN0)) : run ? circ(u) : t < 3.25 ? XB : lerp(XB, X0, ease.inOutQuad(seg(t, 3.25, 3.75)))
    const depth = run ? -Math.cos(th) * 6 : 0, face = run ? (circ(u + 0.002) >= circ(u) ? 1 : -1) : t > 3.25 && t < 3.75 ? -1 : 1
    const step = Math.sin(t * 26), lift = run ? Math.abs(step) * 3 : t > IGN && t < RUN0 ? Math.sin(seg(t, IGN, IGN + 0.25) * Math.PI) * 14 : 0
    const flail = Math.sin(t * 30), wk = t > 3.25 && t < 3.75 ? Math.sin(seg(t, 3.25, 3.75) * TAU * 2) : 0
    const RUN = { lean: 14, crouch: 1, nf: [7 + step * 9, -Math.max(0, step) * 6], ff: [-7 - step * 9, -Math.max(0, -step) * 6], nh: [10 + flail * 4, -66 + flail * 4], fh: [-8 - flail * 4, -66 - flail * 4], eyes: 'hurt', mouth: 'open', tilt: 0 }
    const UP = { ...REST, nh: [6, -72], fh: [2, -74], lean: -6, eyes: 'closed', mouth: 'grit' }, BEND = { ...REST, crouch: 9, lean: 22, nh: [22, -12], fh: [16, -14], eyes: 'open', mouth: 'open' }
    const pose = t < IGN ? idle(t) : t < RUN0 ? { ...REST, nh: [12, -58], fh: [-10, -60], lean: -8, eyes: 'open', mouth: 'o', nf: [8, -4], ff: [-6, -6] } : run ? RUN
      : track(t, [[RUN1, RUN], [RUN1 + 0.1, BEND], [2.5, UP], [2.95, { ...UP, eyes: 'closed', mouth: 'flat' }], [3.1, { ...BEND, mouth: 'flat' }], [3.25, { ...REST, mouth: 'flat' }], [3.8, idle(t)]])
    if (wk) Object.assign(pose, { nf: [7 + wk * 7, -Math.max(0, wk) * 4], ff: [-7 - wk * 7, -Math.max(0, -wk) * 4] })
    const Q = { ...pose, x: px0, y: depth, lift, face }
    const fire = t > IGN && t < DUMP + 0.05 ? sm(IGN, IGN + 0.3, t) * (1 - sm(RUN1 + 0.1, DUMP, t) * 0.4) : 0
    // the bucket waits by the wall, is hoisted and tipped over the head, then set back down
    const held = t > RUN1 + 0.1 && t < 3.1, hand = at(x, Q, 'nh')
    const [bx, by] = held ? [hand[0] + 3, hand[1] - 12] : [BX, -9]
    x.shadow(BX, 0, 9); x.shadow(px0, depth, 14 * k, lift)
    const back = at(x, Q, 'hip'), fx = back[0] - face * 6 * k, fy = back[1] + 3
    if (fire > 0) for (let i = 0; i < 7; i++) { const R = rng(i + 3), v = ((t * 1.8 + R.next()) % 1); p.disc(fx - face * (6 + v * 18) * (run ? 1.6 : 0.4), fy - 14 - v * 30, 2 + v * 6, C(v < 0.4 ? '#5d5660' : '#433d48'), 0.6 * (1 - v) * fire) }
    x.cast(Q)
    if (fire > 0) {
      const sway = run ? -face * 9 : 0
      for (let L = 0; L < 4; L++) for (let i = 0; i < 4; i++) tongue(p, fx + (i - 1.5) * 4 * face, fy + 2, (14 + (i % 2) * 6 + Math.sin(t * 17 + i) * 3) * fire, 4.5, sway + Math.sin(t * 11 + i) * 2, t, 3.8, i + 1, FIRE, L)
      p.glow(fx, fy - 8, 40, FIRE[3], 0.5 * fire)
      for (let i = 0; i < 6; i++) { const R = rng(70 + i), v = ((t * 1.5 + R.next()) % 1); x.sw.add(P.EMBER, fx + R.range(-6, 6) - face * v * 10, fy - 10 - v * 30, 0, -40, v * 0.6, 0.6, 0, 1) }
    }
    if (t > IGN - 0.3 && t < IGN) { const v = seg(t, IGN - 0.3, IGN), sx = lerp(-130, fx, v), sy = lerp(-50, fy, v) - Math.sin(v * Math.PI) * 24; p.disc(sx, sy, 1.5, FIRE[1], 1); p.line(sx - 6, sy - 1, sx, sy, FIRE[4]); p.glow(sx, sy, 8, FIRE[3], 0.6) }
    if (t > IGN && t < RUN0) { const v = seg(t, IGN, RUN0); p.text('!', px0 + 2, at(x, Q)[1] - 30 - v * 4, C('#ffe066'), { font: 'big', scale: 2, align: 'center', outline: INK }) }
    bucket(p, bx, by, held ? Math.PI * 0.8 * sm(2.5, 2.62, t) * (1 - sm(2.9, 3.0, t)) : 0, t < DUMP)
    const w = t - DUMP
    if (w > 0 && w < 0.45) { // water pours over the head, splashes off
      if (w < 0.3) { const sx = bx - 6, top = by + 2, wd = 5 * (1 - seg(w, 0.15, 0.3)); p.rect(sx - wd / 2 - 1, top, wd + 2, -top, C('#2a5a9a')); p.rect(sx - wd / 2, top, wd, -top, C('#4a8ad0')); p.rect(sx - wd / 2 + 1, top, 1, -top, C('#bfe6ff')); for (let y = top; y < 0; y += 5) p.px(sx + 1, y + ((w * 90) % 5), W) }
      for (let i = 0; i < 18; i++) { const R = rng(i + 40), v = ((w * 3 + R.next()) % 1); if (w < 0.3) p.disc(bx - 6 + R.range(-8, 8) * (0.4 + v), by + 6 + v * (-by - 6), 1.5 + R.next(), C(i % 3 ? '#6ab4f2' : '#bfe6ff'), 1) }
      for (let i = 0; i < 14; i++) { const R = rng(i + 60), ang = Math.PI + R.next() * Math.PI, v = R.range(40, 110); p.disc(px0 + Math.cos(ang) * v * w, Math.min(-1, -2 + Math.sin(ang) * v * w * 0.6 + 200 * w * w), 1.5, C(i % 2 ? '#bfe6ff' : '#6ab4f2'), 1) }
    }
    if (w > 0 && w < 1.1) for (let i = 0; i < 9; i++) { const R = rng(i + 80), v = clamp(w / 1.1 + R.next() * 0.2); if (v < 1) p.disc(fx + R.range(-8, 8) - v * 6, fy - v * 40, 3 + v * 7, C('#eef2f6'), 0.65 * (1 - v)) }
    if (w > 0.25 && w < 1.2) for (let i = 0; i < 3; i++) { const R = rng(i + 95), v = clamp((w - 0.25) / 0.9 + R.next() * 0.3); if (v < 1) p.disc(at(x, Q, 'hip')[0] - face * 6 * k + R.range(-3, 3), fy - 8 - v * 24, 1.5 + v * 3, C('#5d5660'), 0.6 * (1 - v)) }
    if (w > 0 && w < 1.15) { const v = w / 1.15, r = (14 + v * 8) * (1 - sm(0.75, 1, v)); if (r > 1) { p.ellipse(XB, 1, r + 1, 2.5, C('#2a5a9a')); p.ellipse(XB, 1, r, 2, C('#4a8ad0')); p.ellipse(XB - 3, 0, r * 0.6, 1, C('#8ac8f6')) } }
  },
}
const FIRE = ['#ffffff', '#fff3a6', '#ffe26b', '#ffc23d', '#ff8a2a', '#f2561d', '#c9281f', '#8a1f17', '#4a1712'].map(C)
const WOOD = ['#2e1a0e', '#5a3418', '#8a5426', '#b47a3c', '#d8a868'].map(C), IRON = ['#2a2e38', '#5a6070', '#9aa2b4'].map(C)
// Wooden bucket with iron hoops; (x, y) is its center, tip rotates it, full shows water.
function bucket(p, x, y, tip = 0, full = true) {
  const c = Math.cos(tip), s = Math.sin(tip), T = (u, v) => [x + u * c - v * s, y + u * s + v * c]
  const body = [T(-7, -7), T(7, -7), T(5.5, 8), T(-5.5, 8)], ol = [T(-8, -8), T(8, -8), T(6.5, 9), T(-6.5, 9)]
  p.poly(ol, INK); p.poly(body, WOOD[2]); p.poly([T(1, -7), T(7, -7), T(5.5, 8), T(1, 8)], WOOD[1]); p.poly([T(-6, -7), T(-3.5, -7), T(-3, 8), T(-5, 8)], WOOD[3])
  for (const v of [-3, 4]) p.line(...T(-6.8 + (v + 7) * 0.1, v), ...T(6.8 - (v + 7) * 0.1, v), IRON[1]), p.line(...T(-6, v - 1), ...T(0, v - 1), IRON[2])
  p.line(...T(-7, -7), ...T(7, -7), WOOD[4])
  if (full && Math.abs(tip) < 0.3) { p.line(...T(-6, -6), ...T(6, -6), C('#6ab4f2')); p.px(...T(-3, -6), C('#bfe6ff')) }
  p.arc(...T(0, -7), 8, 1, Math.PI + tip, TAU + tip, IRON[0])
}

export const electrocuted = {
  id: 'reactions/electrocuted', name: 'Electrocuted', ...STAGE, duration: 3, scene: 'tower',
  desc: 'A bolt strikes from above: the skeleton flickers through, the hair stands on end, and smoke curls off afterwards.',
  tags: ['electric', 'shock', 'zap', 'skeleton', 'status'],
  cast: { default: 'witch', rigs: HUMANOID },
  shake: t => (t > 0.35 && t < 1.2 ? 1 : 0),
  draw(p, t, x) {
    const k = x.k, Z0 = 0.35, Z1 = 1.25, zap = t > Z0 && t < Z1, fl = zap && Math.floor(t * 18) % 2 === 0
    const jit = zap ? Math.round(Math.sin(t * 90) * 1.5) : 0
    const SHOCK = { nh: [20, -62], fh: [-18, -64], nf: [12, 0], ff: [-12, 0], lean: -2, eyes: 'hurt', mouth: 'grit', crouch: -1 }
    const pose = track(t, [[0, idle(t)], [Z0, { ...REST, eyes: 'open', mouth: 'o' }], [Z0 + 0.05, SHOCK], [Z1, SHOCK], [Z1 + 0.15, { ...REST, crouch: 3, nh: [10, -34], fh: [-8, -36], eyes: 'hurt', mouth: 'o', lean: 4 }],
      [2.3, { ...REST, crouch: 3, nh: [10, -34], fh: [-8, -36], eyes: 'open', mouth: 'flat', lean: 4 }], [2.55, { ...REST, eyes: 'open', mouth: 'flat', tilt: Math.sin(t * 50) * 8 }], [3, idle(t)]])
    const Q = { ...pose, x: jit, face: 1 }, [hx, hy] = at(x, Q)
    x.shadow(0, 0, 14 * k)
    if (zap) { // the bolt from the sky into the head
      const R = rng(Math.floor(t * 18)), path = bolt(R, hx + R.range(-20, 20), -150, hx, hy - 8, { jag: 0.25, depth: 5 })
      for (let i = 1; i < path.length; i++) p.glowLine(path[i - 1][0], path[i - 1][1], path[i][0], path[i][1], 6, C('#6aa8ff'), 0.35)
      for (let i = 1; i < path.length; i++) { p.line(path[i - 1][0] + 1, path[i - 1][1], path[i][0] + 1, path[i][1], C('#8ac8ff')); p.line(path[i - 1][0], path[i - 1][1], path[i][0], path[i][1], W) }
      p.glow(hx, -40 * k, 60, C('#6aa8ff'), fl ? 0.7 : 0.4)
    }
    const hair = zap ? 1 : t < Z1 ? 0 : 1 - sm(2.3, 2.6, t)
    x.cast({ ...Q, flash: fl ? 1 : zap ? 0.3 : 0 })
    if (hair > 0 && !fl) for (let i = 0; i < 11; i++) { const a = -Math.PI * 0.98 + i * 0.25 + Math.sin(t * 40 + i) * (zap ? 0.1 : 0.03), L = (7 + (i % 3) * 3) * k * hair, r0 = 9 * k, c = Math.cos(a), sn = Math.sin(a); for (const [d, col] of [[1, INK], [0, i % 2 ? '#3a2c34' : '#5a4650']]) p.line(hx - 2 * k + c * r0 + d, hy + sn * r0, hx - 2 * k + c * (r0 + L) + d, hy + sn * (r0 + L), typeof col === 'string' ? C(col) : col); if (zap && (i + Math.floor(t * 18)) % 3 === 0) p.px(hx - 2 * k + c * (r0 + L + 1), hy + sn * (r0 + L + 1), C('#bfe6ff')) }
    if (fl) xray(p, x, Q)
    if (zap) for (let i = 0; i < 4; i++) { const R = rng(Math.floor(t * 18) * 7 + i), a = R.next() * TAU, r = R.range(14, 26) * k, cy = -44 * k; const pth = bolt(R, jit + Math.cos(a) * 8, cy + Math.sin(a) * 20, jit + Math.cos(a) * r, cy + Math.sin(a) * r * 1.6, { jag: 0.4, depth: 3 }); p.polyline(pth, C(i % 2 ? '#bfe6ff' : '#ffffff')) }
    const s = t - Z1
    if (s > 0) { // smoke curls from the head and shoulders, a few last crackles
      for (let i = 0; i < 10; i++) { const R = rng(i + 20), u = clamp((s * 0.8 + R.next() * 0.6) % 1.1), born = R.next() * 1.2; if (s < born * 0.3 || s > 1.6) continue; p.disc(hx + R.range(-12, 12) + Math.sin(u * 6 + i) * 4, hy - 4 - u * 40, 3 + u * 6, C(u < 0.3 ? '#9a8e92' : '#6d6670'), 0.8 * (1 - u) * (1 - sm(1.2, 1.6, s))) }
      if (s < 0.9 && Math.floor(t * 12) % 3 === 0) { const R = rng(Math.floor(t * 12)), sx = R.range(-12, 12) * k, sy = -R.range(20, 70) * k; p.polyline(bolt(R, sx, sy, sx + R.range(-6, 6), sy + 8, { jag: 0.5, depth: 2 }), C('#bfe6ff')) }
      if (s < 0.6) for (let i = 0; i < 4; i++) { const R = rng(i + 40); sparkle(p, R.range(-14, 14) * k, -R.range(20, 80) * k, 2, W, C('#8ac8ff'), 0.6 * (1 - s / 0.6)) }
    }
  },
}
// Dark bones over a white-hot silhouette, built from the same joints as the body.
function xray(p, x, Q) {
  const J = joints(x.spec, { ...POSE, ...Q }), S = x.spec.skel, k = J.k, f = v => [Q.x + v[0], -(Q.lift || 0) + v[1]], B = C('#1a1a3a')
  const bone = (a, b) => { const A = f(a), Bp = f(b); p.line(A[0], A[1], Bp[0], Bp[1], B); p.line(A[0] + 1, A[1], Bp[0] + 1, Bp[1], B) }
  for (const [sh, hand, up, lo, s] of [[J.shN, J.nh, S.upper, S.fore, 1], [J.shF, J.fh, S.upper, S.fore, 1], [J.hpN, J.nf, S.thigh, S.shin, -1], [J.hpF, J.ff, S.thigh, S.shin, -1]]) { const { elbow, end } = ik(sh, hand, up * k, lo * k, s); bone(sh, elbow); bone(elbow, end) }
  bone(J.hip, J.neck)
  for (let i = 1; i <= 3; i++) { const y = lerp(J.chest[1], J.hip[1], i * 0.22) + 1, c = lerp(J.chest[0], J.hip[0], i * 0.22); const [a, b] = f([c, y]); p.line(a - 5 * k, b, a + 5 * k, b, B) }
  const [px, py] = f([J.hip[0], J.hip[1]]); p.rect(px - 5 * k, py - 2, 10 * k, 3, B)
  const [hx, hy] = f(J.head); p.ring(hx, hy, 6 * k, 1, B); p.disc(hx + 1 * k, hy - 0.5, 1.6 * k, B, 1); p.disc(hx + 4.5 * k, hy - 0.5, 1.4 * k, B, 1); p.px(hx + 3 * k, hy + 2 * k, B); for (let i = 0; i < 4; i++) p.px(hx + i * 2 * k, hy + 4 * k, B)
}

// ---------- emotes
const TEAR = ['#1a4a8a', '#4a9ae0', '#9ad4f6', '#ffffff'].map(C)
const drop = (p, x, y, s = 1) => { p.disc(x, y, 1.6 * s + 1, TEAR[0], 1); p.disc(x, y, 1.6 * s, TEAR[1], 1); p.px(x - 1, y - 1, TEAR[3]) }
export const laugh = {
  id: 'emotes/laugh', name: 'Belly laugh', ...STAGE, duration: 2.8, scene: 'plaza',
  desc: 'Cracks up, doubles over laughing, slaps the knee twice and wipes away tears of joy.',
  tags: ['laugh', 'happy', 'funny', 'tears'],
  cast: { default: 'sprout', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, SL = [1.0, 1.5], over = sm(0.4, 0.75, t) * (1 - sm(2.1, 2.5, t)), shake = Math.sin(t * 38) * over
    const slap = SL.reduce((b, s) => { const z = t - s; return z > -0.18 && z < 0 ? Math.max(b, 1 + z / 0.18 * 0) : z >= 0 && z < 0.12 ? Math.max(b, 1 - z / 0.12) : b }, 0)
    const up = SL.some(s => t > s - 0.18 && t < s - 0.06)
    const pose = { ...REST, lean: 4 + over * 36, crouch: over * 6 + Math.abs(shake) * 1.5, tilt: -10 * (1 - over) + over * -14 + shake * 4,
      nh: up ? [18, -46] : slap > 0.2 ? [12, -20] : lerp(0, 1, over) > 0.5 ? [14, -34] : [10, -38], fh: [4 + over * 4, -34 + over * 6],
      nf: [9, 0], ff: [-8, 0], eyes: 'happy', mouth: 'open', face: 1, lift: t < 0.4 ? Math.abs(Math.sin(t * 24)) * 1.5 : 0 }
    if (t > 2.25 && t < 2.6) pose.fh = [10, -64] // wipes a tear
    x.shadow(0, 0, 14 * k)
    x.cast(pose)
    const [hx, hy] = at(x, pose)
    for (const s of SL) { const z = t - s; if (z > 0 && z < 0.2) { const kx = 13 * k, ky = -22 * k; p.disc(kx, ky, 3, W, 1); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, r = 4 + z * 40; p.line(kx + Math.cos(a) * r, ky + Math.sin(a) * r, kx + Math.cos(a) * (r + 3), ky + Math.sin(a) * (r + 3), C('#ffe066')) } p.glow(kx, ky, 14, C('#ffe066'), 0.5 * (1 - z / 0.2)) } }
    if (over > 0.3) for (let i = 0; i < 8; i++) { const R = rng(i + 4), life = 0.5, born = 0.75 + i * 0.17, a = t - born; if (a < 0 || a > life || t > 2.25) continue; const dir = i % 2 ? 1 : -1, vx = dir * R.range(30, 55), vy = -R.range(40, 70); drop(p, hx + 3 * k + vx * a, hy + 1 + vy * a + 260 * a * a, 1.1) }
    for (let i = 0; i < 4; i++) { const born = 0.55 + i * 0.38, a = t - born; if (a < 0 || a > 0.7) continue; const u = a / 0.7, sx = (i % 2 ? 26 : -24) * k + Math.sin(u * 9) * 2; p.text('HA', sx, hy - 12 - u * 22, C(u < 0.6 ? '#ffe066' : '#ffb02c'), { font: 'big', align: 'center', outline: INK, a: 1 - sm(0.7, 1, u) }) }
  },
}

export const cry = {
  id: 'emotes/cry', name: 'Waterworks', ...STAGE, duration: 3.6, scene: 'night',
  desc: 'Bursts into sobs with fountains of tears that pool into puddles, then sniffles, wipes up and recovers.',
  tags: ['cry', 'sad', 'tears', 'sob'],
  cast: { default: 'frog-knight', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, S0 = 0.35, S1 = 2.2, sob = sm(S0, S0 + 0.2, t) * (1 - sm(S1, S1 + 0.15, t)), heave = Math.abs(Math.sin(t * 9)) * sob
    const wipe = t > 2.35 && t < 2.85
    const pose = { ...REST, lean: 10 * sob - 4 * heave, crouch: 2 + heave * 3, tilt: 12 * sob - heave * 6, face: 1,
      nh: sob > 0.5 ? [6, -30] : [8, -38], fh: wipe ? [10 + Math.sin(t * 30) * 3, -64] : sob > 0.5 ? [-4, -32] : [-6, -40],
      eyes: sob > 0.3 ? 'closed' : t > 2.9 ? 'happy' : 'open', mouth: sob > 0.3 ? (heave > 0.5 ? 'open' : 'frown') : t > 2.9 ? 'smile' : 'flat', lift: t > 2.95 && t < 3.15 ? Math.sin(seg(t, 2.95, 3.15) * Math.PI) * 4 : 0 }
    x.shadow(0, 0, 14 * k)
    const pool = [-1, 1].map(d => clamp((t - S0 - 0.3) / 1.4) * (1 - sm(2.9, 3.5, t)))
    for (const [i, d] of [[0, -1], [1, 1]]) { const r = 16 * pool[i]; if (r > 1) { const cx = d * 30 * k + (d > 0 ? 6 : 0); p.ellipse(cx, 1, r + 1, 3, TEAR[0]); p.ellipse(cx, 1, r, 2.2, TEAR[1]); p.ellipse(cx - r * 0.3, 0.5, r * 0.45, 1, TEAR[2]); if (sob > 0.5) for (let j = 0; j < 2; j++) { const u = ((t * 2 + j * 0.5 + i * 0.3) % 1); p.ring(cx + (j - 0.5) * 6, 1, 1 + u * 4, 1, TEAR[2], 1 - u) } } }
    x.cast(pose)
    const [hx, hy] = at(x, pose)
    if (sob > 0.05) for (const d of [-1, 1]) { // two arcing fountains from the eyes
      const ex = hx + (d > 0 ? 6 : -1) * k, ey = hy, vx = d * (d > 0 ? 55 : 45) * k, vy = -50
      for (let i = 0; i < 14; i++) { const a = ((t * 1.8 + i / 14) % 1) * 0.55, px = ex + vx * a * sob, py = ey + vy * a + 260 * a * a; if (py > -1) continue; drop(p, px, py, 0.7 + 0.5 * sob) }
    }
    if (t > 2.3 && t < 3.0) for (let i = 0; i < 2; i++) { const u = ((t - 2.3) * 3 + i * 0.5) % 1; p.text('~', hx + 10 * k + u * 6, hy - 4 - u * 8, TEAR[2], { a: 1 - u }) }
    if (t > 2.9 && t < 3.5) for (let i = 0; i < 6; i++) { const R = rng(i + 5); sparkle(p, R.range(-40, 40) * k, -R.range(0, 6), 3 * Math.sin(seg(t, 2.9, 3.5) * Math.PI), W, TEAR[2], 0.6) }
  },
}

const CONF = ['#ff4a72', '#ffe066', '#4ad0ff', '#7aff8a', '#c08aff', '#ffb02c'].map(C)
export const celebrate = {
  id: 'emotes/celebrate', name: 'Victory jump', ...STAGE, duration: 2.6, scene: 'meadow',
  desc: 'Crouches, leaps with both fists in the air, confetti bursts overhead, lands in a proud victory pose.',
  tags: ['celebrate', 'win', 'jump', 'confetti', 'victory'],
  cast: { default: 'cat', rigs: HUMANOID },
  shake: t => (t > 0.95 && t < 1.02 ? 1 : 0),
  draw(p, t, x) {
    const k = x.k, J0 = 0.38, LAND = 0.95, BURST = 0.6
    const lift = t > J0 && t < LAND ? Math.sin(seg(t, J0, LAND) * Math.PI) * 42 : 0
    const pose = track(t, [[0, idle(t)], [0.3, { ...REST, crouch: 9, lean: 12, nh: [6, -28], fh: [-4, -30], eyes: 'closed', mouth: 'grit' }],
      [J0 + 0.06, { ...REST, crouch: -2, lean: -4, nh: [10, -74], fh: [-2, -76], nf: [4, -6], ff: [-6, -10], eyes: 'happy', mouth: 'open' }],
      [LAND - 0.05, { ...REST, nh: [12, -72], fh: [-4, -74], nf: [7, -4], ff: [-7, -4], eyes: 'happy', mouth: 'open' }],
      [LAND + 0.06, { ...REST, crouch: 8, lean: 8, nh: [16, -46], fh: [-8, -50], nf: [10, 0], ff: [-10, 0], eyes: 'happy', mouth: 'open' }],
      [1.25, { ...REST, lean: -6, nh: [6, -78], fh: [-2, -34], nf: [10, 0], ff: [-10, 0], eyes: 'happy', mouth: 'open', tilt: -8 }],
      [2.0, { ...REST, lean: -6, nh: [6, -80], fh: [-2, -34], nf: [10, 0], ff: [-10, 0], eyes: 'happy', mouth: 'smile', tilt: -8 }], [2.6, idle(t)]])
    x.shadow(0, 0, 14 * k, lift)
    x.cast({ ...pose, lift, face: 1 })
    dust(p, 0, 0, t - J0, { n: 6, size: 0.8 }); dust(p, 0, 0, t - LAND, { n: 9, seed: 8 })
    const a = t - BURST, oy = -100
    for (const bx of [-48, 48]) if (a > 0 && a < 0.12) { p.glow(bx, oy, 36, C('#fff0a0'), 0.8); p.disc(bx, oy, 5 * (1 - a / 0.12) + 2, W, 1); for (let i = 0; i < 8; i++) { const q = i / 8 * TAU, r = 6 + a * 120; p.line(bx + Math.cos(q) * r, oy + Math.sin(q) * r, bx + Math.cos(q) * (r + 5), oy + Math.sin(q) * (r + 5), C('#ffe066')) } }
    if (a > 0) for (let i = 0; i < 64; i++) { // confetti: flung out, drag, then flutter down and fade
      const R = rng(i + 7), q = R.next() * TAU, v = R.range(60, 150), life = R.range(1.3, 1.85); if (a > life) continue
      const dr = 1 - Math.exp(-a * 3.5), cx = (i % 2 ? 48 : -48) + Math.cos(q) * v / 3.5 * dr + Math.sin(a * 6 + i) * 4, cy = oy + Math.sin(q) * v / 3.5 * dr * 0.8 + 28 * a * a, flip = Math.floor(a * 12 + i) % 3
      if (cy > -1) continue
      const col = CONF[i % 6], dk = C('#2a1830')
      if (flip === 0) { p.rect(cx - 1, cy, 3, 2, dk); p.rect(cx - 1, cy, 3, 1, col) } else if (flip === 1) { p.rect(cx, cy - 1, 1, 3, col); p.px(cx, cy + 1, dk) } else { p.rect(cx - 1, cy, 2, 2, col); p.px(cx, cy + 1, dk) }
    }
    if (t > 1.15 && t < 2.1) { const [hx, hy] = at(x, { ...pose, lift, face: 1 }, 'nh'); sparkle(p, hx + 2, hy - 6, 4 * Math.abs(Math.sin(t * 6)), W, C('#ffe066'), 0.8) }
  },
}

export const sleep = {
  id: 'emotes/sleep', name: 'Dozing off', ...STAGE, duration: 4.4, scene: 'night',
  desc: 'Sits on a log, nods off with Zzz bubbles, a snot bubble swells and pops, and wakes with a jolt.',
  tags: ['sleep', 'tired', 'zzz', 'idle', 'comedy'],
  cast: { default: 'brawler', rigs: HUMANOID },
  shake: t => (t > 3.4 && t < 3.47 ? 1 : 0),
  draw(p, t, x) {
    const k = x.k, S = x.spec.skel, seat = 15, sitC = S.hip - seat / k, POP = 3.4
    const nod1 = t > 0.6 && t < 1.2 ? Math.sin(seg(t, 0.6, 1.2) * Math.PI) : 0, sleepy = sm(1.25, 1.6, t) * (1 - sm(POP, POP + 0.05, t)), breath = Math.sin(t * 3.2) * sleepy
    const jolt = t > POP && t < POP + 0.35 ? 1 - seg(t, POP, POP + 0.35) : 0
    const pose = { ...REST, crouch: sitC + breath * 0.8, lean: 6 + nod1 * 10 + sleepy * 14 - jolt * 16, tilt: nod1 * 16 + sleepy * 20 - jolt * 20, nf: [16, 0], ff: [10, 0],
      nh: jolt > 0.3 ? [16, -64] : [14 + sleepy * 2, -seat - 6 + sleepy * 2], fh: jolt > 0.3 ? [-10, -66] : [6, -seat - 6], face: 1,
      eyes: jolt > 0 ? 'open' : sleepy > 0.4 || nod1 > 0.6 ? 'closed' : t > 3.9 ? 'open' : 'open', lid: clamp(nod1 * 0.8 + (t < 0.6 ? 0.35 : 0)), mouth: jolt > 0 ? 'o' : sleepy > 0.4 ? 'o' : 'flat', lift: jolt * 6 }
    // the log
    x.shadow(4, 0, 22)
    const L = -14, R = 26, cy = -7
    p.rect(L, cy - 8, R - L, 16, INK); p.rect(L, cy - 7, R - L, 14, C('#6e4224')); p.rect(L, cy - 7, R - L, 3, C('#a0703a')); p.rect(L, cy + 3, R - L, 4, C('#4e2e18'))
    for (let i = L + 4; i < R; i += 7) p.line(i, cy - 3, i + 4, cy - 3, C('#4e2e18'))
    p.ellipse(R, cy, 4, 8, INK); p.ellipse(R, cy, 3, 7, C('#d2aa55')); p.ring(R, cy, 4, 1, C('#a0703a')); p.ellipse(R, cy, 1, 2, C('#8a5a2a'))
    x.cast(pose)
    const [hx, hy] = at(x, pose), nose = [hx + 8 * k, hy + 2 * k]
    for (let i = 0; i < 3; i++) { const u = ((t - 1.5) * 0.6 + i / 3) % 1; if (t < 1.5 || t > POP || u < 0) continue; const s = 1 + Math.round(u * 1.5); p.text('z', hx + 6 + u * 22 + Math.sin(u * 8) * 3, hy - 14 - u * 36, C(u < 0.5 ? '#eaf2ff' : '#9ab0e0'), { scale: s, outline: C('#2a2a5a'), a: 1 - sm(0.75, 1, u) }) }
    const bub = t > 1.9 && t < POP ? seg(t, 1.9, POP) : 0
    if (bub > 0) { const r = (1.5 + bub * 7.5 + breath * bub * 1.5) * k; const bx = nose[0] + r * 0.8, by = nose[1] + r * 0.4; p.circle(bx, by, r + 1, C('#4a8a6a')); p.circle(bx, by, r, C('#b8f0d0')); p.disc(bx + r * 0.2, by + r * 0.2, r * 0.7, C('#e8fff0'), 0.5); p.px(bx - r * 0.4, by - r * 0.45, W); p.px(bx - r * 0.5, by - r * 0.2, W) }
    const a = t - POP
    if (a > 0 && a < 0.3) { const bx = nose[0] + 6 * k, by = nose[1] + 3; for (let i = 0; i < 8; i++) { const q = i / 8 * TAU, r = 3 + a * 60; p.line(bx + Math.cos(q) * r, by + Math.sin(q) * r, bx + Math.cos(q) * (r + 3), by + Math.sin(q) * (r + 3), C('#e8fff0')) } for (let i = 0; i < 5; i++) { const q = -i * 0.7, v = 50; p.disc(bx + Math.cos(q) * v * a, by + Math.sin(q) * v * a + 150 * a * a, 1.2, C('#b8f0d0'), 1) } }
    if (a > 0.05 && a < 0.7) { const u = seg(a, 0.05, 0.7); p.text('!', hx + 2, hy - 22 - u * 4, C('#ffe066'), { font: 'big', scale: 2, align: 'center', outline: INK, a: 1 - sm(0.7, 1, u) }); drop(p, hx - 8 * k, hy - 8 + u * 8, 0.8) }
  },
}

const PINK = ['#3a0a1e', '#d82a5a', '#ff5a8a', '#ffd0dc'].map(C)
export const inLove = {
  id: 'emotes/in-love', name: 'Smitten', ...STAGE, duration: 3, scene: 'meadow',
  desc: 'Hands clasped, swaying on tiptoe, eyes turn into beating hearts while little hearts float up.',
  tags: ['love', 'hearts', 'crush', 'happy'],
  cast: { default: 'elf-archer', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, sw = Math.sin(t * TAU / 1.5), on = sm(0.25, 0.55, t) * (1 - sm(2.6, 2.9, t)), beat = 1 + 0.25 * Math.max(0, Math.sin(t * TAU * 1.6)) ** 6
    const pose = { ...REST, lean: sw * 6 * on, tilt: sw * 10 * on - 4 * on, crouch: -1 * on, nh: [9, -50], fh: [7, -52], nf: [7, -2 * on], ff: [-6, -1 - 3 * on * Math.max(0, -sw)], face: 1,
      eyes: on > 0.3 ? 'closed' : 'open', mouth: 'smile', lift: on * (1 + Math.max(0, sw) * 2) }
    x.shadow(0, 0, 13 * k, pose.lift)
    p.glow(0, -50 * k, 70, C('#ff5a8a'), 0.25 * on)
    for (let i = 0; i < 7; i++) { const R = rng(i + 2), u = ((t / 3) * 2 + i / 7) % 1, hx = R.range(-34, 34) * k + Math.sin(u * 9 + i) * 5, hy = -40 * k - u * 90; heart(p, hx, hy, 0.6 + R.next() * 0.4, on * (1 - sm(0.75, 1, u)) * sm(0, 0.12, u), i % 2 ? PINK : HEART) }
    x.cast(pose)
    if (on > 0.3) { const [hx, hy] = at(x, pose), s = 0.75 * k * beat; heart(p, hx + 5.5 * k, hy - 1.5 * k, s, 1); heart(p, hx - 1.5 * k, hy - 1.5 * k, s * 0.85, 1) }
    const [cx, cy] = at(x, pose, 'chest'), th = Math.max(0, Math.sin(t * TAU * 1.6)) ** 6
    if (on > 0.3 && th > 0.4) p.glow(cx + 4, cy + 4, 12, C('#ff5a8a'), 0.5 * th)
  },
}
