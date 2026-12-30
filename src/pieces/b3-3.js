// Batch 3, part 3: nature and light. Props go into their own grids so they share the cast's shading and per-side outline.
import { C, W, track, impact, dust, pop, sm, seg, ease, clamp, lerp, TAU, P, rng, sparkle } from './_fx.js'
import { stride } from './movement.js'
import { joints, POSE, drawCharacter } from '../cast/index.js'
import { Grid } from '../vendor/pixelfx/critters-lib.js'
import { mix } from '../vendor/pixelfx/index.js'
import { INK, H, ramp, s3, ball, limb, block, outlineFn } from '../cast/kit.js'

const STAGE = { size: [256, 160], origin: [128, 140], fps: 30, loop: true }
const HUMANOID = ['S', 'M', 'L'], SM = ['S', 'M']
const SOFT = mix(INK, H('#6a5a7a'), 0.45)
const REST = { nf: [7, 0], ff: [-7, 0], nh: [9, -38], fh: [-6, -40], lean: 0, crouch: 0, tilt: 0, eyes: 'open', mouth: 'smile' }
// Loop-safe idle sway: a whole number of breaths per loop of length D.
const breath = (t, D) => Math.sin(t * TAU * Math.max(1, Math.round(6 * D / TAU)) / D)
// Loop-safe clock for the cast's secondary motion (tails, capes, hair).
const lt = x => 6 * Math.sin(TAU * x.t / x.D)
const IDLE_FOE = (t, D) => ({ nh: [8, -40], fh: [-6, -42], nf: [7, 0], ff: [-7, 0], lean: 2 + breath(t, D) * 1.5, crouch: breath(t, D) * 0.8, eyes: 'open', mouth: 'flat', lift: 0, flash: 0, tilt: 0 })
const hash = (a, b = 0) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
// A prop in its own grid, outlined like the cast.
function prop(p, x, y, w, h, fn) { const g = new Grid(x, y, Math.ceil(w), Math.ceil(h)); fn(g); g.outline(outlineFn(SOFT)); g.draw(p) }
// Screen point of a joint of the cast in a pose.
function at(x, pose, part) { const Q = { ...POSE, ...pose }, J = joints(x.spec, Q), [jx, jy] = J[part], f = Q.face < 0 ? -1 : 1; return [Q.x + f * jx, Q.y - Q.lift + jy] }
// The cast with its hands free of weapons and shields (for holding props).
function actor(x, p, pose) { const spec = { ...x.spec, weapon: null }; if (spec.id === 'frog-knight') spec.back = null; drawCharacter(p, spec, { t: lt(x), ...pose }) }
// Ellipse outline in pixels; only the half that `keep(sin)` accepts (back half before a body, front half after).
function oval(p, x, y, rx, ry, c, keep = () => true, a0 = 0, a1 = TAU) { const n = Math.ceil(rx * 3); for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; if (keep(Math.sin(a))) p.px(x + Math.cos(a) * rx, y + Math.sin(a) * ry, c) } }

// ---------- nature
const LEAFS = ['#1e6a2a', '#3a9a3a', '#7ac850', '#e8b830', '#e07428', '#b83c18'].map(C), LEAFBACK = C('#e9dcae')
// A tumbling leaf: face, pale back, or a thin sliver as it flips edge-on.
function leaf(p, x, y, a, flip, col) {
  const face = Math.cos(flip), w = Math.abs(face), ca = Math.cos(a), sa = Math.sin(a), c = face >= 0 ? col : mix(col, LEAFBACK, 0.55), e = mix(col, INK, 0.5)
  for (let d = -2; d <= 2; d++) p.px(x + ca * d, y + sa * d, d === 2 ? e : c)
  if (w > 0.4) { p.px(x - sa, y + ca, w > 0.8 ? c : e); p.px(x - sa + ca, y + ca + sa, e) }
  if (w > 0.85 && face > 0) p.px(x - ca * 2, y - sa * 2, mix(c, W, 0.45))
}
export const leafTornado = {
  id: 'nature/leaf-tornado', name: 'Leaf tornado', ...STAGE, duration: 3.8, scene: 'meadow',
  desc: 'Whirls both arms; a funnel of leaves spins up under the rival, lifts it spinning off its feet, then breaks apart and drops it flat.',
  tags: ['tornado', 'leaves', 'wind', 'nature', 'spell', 'lift'],
  cast: { default: 'witch', rigs: HUMANOID }, foe: { default: 'goblin-gunner', alt: ['skeleton-mage', 'crow'] },
  shake: t => (t > 2.42 && t < 2.54 ? 2 : 0),
  draw(p, t, x) {
    const k = x.k, D = x.D, ax = -66, FX = 44, LAND = 2.42, form = sm(0.5, 1.0, t), dis = sm(2.0, 2.6, t), on = t > 0.5 && t < 2.8
    const swirl = t > 0.5 && t < 2.1 ? Math.sin(t * 13) : 0
    const ps = track(t, [[0, REST], [0.4, { ...REST, crouch: 8, lean: -10, nh: [-10, -24], fh: [-14, -22], mouth: 'grit', eyes: 'angry' }],
      [0.6, { ...REST, crouch: 3, lean: 10, nh: [22, -56], fh: [14, -60], mouth: 'open', eyes: 'angry', nf: [10, 0], ff: [-9, 0] }], [2.0, { ...REST, crouch: 3, lean: 10, nh: [22, -56], fh: [14, -60], mouth: 'open', eyes: 'angry', nf: [10, 0], ff: [-9, 0] }],
      [2.5, { ...REST, nh: [12, -78], fh: [-6, -40], eyes: 'happy', mouth: 'open' }], [3.0, { ...REST, nh: [12, -78], fh: [-6, -40], eyes: 'happy', mouth: 'open' }], [3.5, REST]])
    if (swirl) { ps.nh = [ps.nh[0] + Math.cos(t * 13) * 5, ps.nh[1] + swirl * 5]; ps.fh = [ps.fh[0] - Math.cos(t * 13) * 5, ps.fh[1] - swirl * 5] }
    // the rival: lifted and spun by the funnel, held, dropped, dazed, back to idle
    const rise = ease.inOutQuad(seg(t, 0.95, 1.75)), fall = ease.inQuad(seg(t, 2.1, LAND)), spin = t > 0.95 && t < 2.15
    const lift = t < LAND ? 40 * rise * (1 - fall) + (t > 1.75 && t < 2.1 ? Math.sin(t * 9) * 2 : 0) : (t < LAND + 0.2 ? Math.sin(seg(t, LAND, LAND + 0.2) * Math.PI) * 5 : 0)
    const hurt = { nh: [14, -64], fh: [-12, -62], nf: [8, -8], ff: [-6, -4], lean: -10, eyes: 'hurt', mouth: 'open', crouch: 0 }
    let fp = { ...IDLE_FOE(t, D) }
    if (t > 0.95 && t < LAND) fp = { ...fp, ...hurt, tilt: Math.sin(t * 20) * 8, nh: [14 + Math.sin(t * 25) * 6, -64], fh: [-12, -62 + Math.cos(t * 25) * 6] }
    else if (t >= LAND) { const a = t - LAND, w = sm(0.5, 1.3, a); fp = { ...fp, flash: a < 0.06 ? 1 : 0, eyes: a < 0.9 ? 'hurt' : 'open', mouth: a < 0.9 ? 'open' : 'flat', crouch: lerp(10, fp.crouch, w), lean: lerp(-12, fp.lean, w), tilt: Math.sin(a * 14) * 6 * (1 - w), nh: [lerp(-2, 8, w), lerp(-46, -40, w)], fh: [lerp(-14, -6, w), lerp(-44, -42, w)] } }
    fp.face = spin ? (Math.floor(t / 0.075) % 2 ? 1 : -1) : -1; fp.x = FX; fp.lift = lift
    // the funnel: leaves orbit a widening cone; back half drawn behind the rival, front half over it
    const N = 130, L = []
    for (let i = 0; i < N; i++) {
      const R = rng(i + 7), h = R.next(), ph = R.next() * TAU, out = R.range(0.5, 1.4)
      if (!on || form < R.next() * 0.9 + 0.05) continue
      const ang = ph + t * (11 - h * 5), r = (6 + 34 * h ** 1.2) * (0.45 + 0.55 * form) * R.range(0.8, 1.1) + dis * 190 * out, y = -h * 118 * (0.35 + 0.65 * form) - dis * 30 * out * (1 - h) + dis * dis * 40 * h
      L.push([FX + Math.cos(ang) * r, y + Math.sin(ang) * r * 0.22, ang, Math.sin(ang), LEAFS[i % 6], t * 9 + ph * 3])
    }
    // wind bands: thick arcs racing round the cone, pale on the near side, sky-tinted behind
    const streaks = (front) => { const f = form * (1 - dis); if (f < 0.15) return; for (let j = 0; j < 9; j++) { const h = (j + 0.5) / 9, r = (7 + 34 * h ** 1.2) * f, yy = -h * 118 * form, a0 = t * (12 - h * 5) + j * 2.3, cF = j % 3 ? C('#f4fff0') : C('#c8f0a0'), cB = C('#a8d8c8'); for (let w = 0; w < 2; w++) oval(p, FX, yy + w, r, r * 0.22, front ? cF : cB, s => (front ? s > 0 : s < 0), a0, a0 + 2.6 + h) } }
    x.shadow(ax, 0, 13 * k); x.shadow(FX, 0, 13, lift)
    if (on) { p.glow(FX, -60, 70, C('#d8ffc0'), 0.3 * form * (1 - dis)); p.glowLine(FX, -4, FX, -110, 26, C('#c8f0b0'), 0.18 * form * (1 - dis)); for (let j = 0; j < 4; j++) { const a = t * 10 + j * 1.6; p.disc(FX + Math.cos(a) * 16 * form, -2 + Math.sin(a) * 3, 3 * form * (1 - dis) + 0.5, C('#c8b8a0'), 0.8) } }
    streaks(false); for (const l of L) if (l[3] < 0) leaf(p, l[0], l[1], l[2], l[5], mix(l[4], INK, 0.25))
    x.foe(fp)
    x.cast({ t: lt(x), ...ps, x: ax, face: 1 })
    streaks(true); for (const l of L) if (l[3] >= 0) leaf(p, l[0], l[1], l[2], l[5], l[4])
    // leaves pulled off the caster's hands into the funnel's base
    for (let i = 0; i < 8; i++) { const u = seg(t, 0.45 + i * 0.07, 0.95 + i * 0.07); if (u <= 0 || u >= 1) continue; const h = at(x, { ...ps, x: ax, face: 1 }, 'nh'); leaf(p, lerp(h[0], FX - 10, u), lerp(h[1], -10, u) - Math.sin(u * Math.PI) * 26, u * 9, t * 10 + i, LEAFS[i % 6]) }
    if (t > 0.5 && t < 2.05) { const h = at(x, { ...ps, x: ax, face: 1 }, 'nh'); p.glow(h[0], h[1], 12, LEAFS[2], 0.5); p.px(h[0], h[1], W) }
    impact(p, x.sw, FX, -8, t - LAND, { size: 0.9, seed: 4, n: 12 }); dust(p, FX, 0, t - LAND, { n: 10, size: 1.2, seed: 9 }); pop(p, '15', FX + 6, -96, t - LAND - 0.05)
  },
}

const STONE = ramp(['#16141c', '#2c2a36', '#46444f', '#64626e', '#8a8896', '#b8b6c2'])
const WOODR = ramp(['#2a140a', '#5a3018', '#8a5428', '#c08a4a', '#e8c080'])
const STEEL = ramp(['#2a2e3a', '#5a6272', '#a0a8ba', '#eef2f8'])
const GRASS = ramp(['#1e4a1a', '#2e7a2a', '#4aa83a', '#7ad05a'])
// An arrow pointing -x (tip at 0,0), angle a, drawn into a grid or painter-like target with set().
function arrow(g, x, y, a, len = 22) { const c = Math.cos(a), s = Math.sin(a), P = d => [x + c * d, y + s * d]; for (let d = 2; d < len; d++) { const [px, py] = P(d); g.set(px, py, WOODR[d % 5 === 0 ? 2 : 3]); g.set(px - s, py + c, WOODR[1]) } for (let d = 0; d < 3; d++) { const [px, py] = P(d); g.set(px, py, STEEL[3 - d % 2]); if (d) { g.set(px + s, py - c, STEEL[1]); g.set(px - s, py + c, STEEL[2]) } } for (let d = len - 5; d < len; d++) for (const sd of [-1, 1]) { const [px, py] = P(d); const o = 1 + (d - len + 5) * 0.5; g.set(px - s * o * sd, py + c * o * sd, sd > 0 ? H('#ff6a4a') : H('#9a1a14')) } }
export const rockWall = {
  id: 'nature/rock-wall', name: 'Rock wall', ...STAGE, duration: 3.8, scene: 'meadow',
  desc: 'Stamps the ground; a stone wall heaves up with a grass cap on top, three arrows thunk into it, and it sinks back carrying them.',
  tags: ['wall', 'earth', 'stone', 'shield', 'block', 'arrows', 'nature'],
  cast: { default: 'dwarf-smith', rigs: HUMANOID },
  shake: t => (t > 0.62 && t < 0.8 ? 2 : t > 2.95 && t < 3.35 && Math.floor(t * 30) % 2 ? 1 : 0),
  draw(p, t, x) {
    const k = x.k, ax = -44, WX = 22, HW = 60, STAMP = 0.62, HITS = [1.2, 1.46, 1.7], HY = [-36, -20, -50]
    const up = t < 2.95 ? ease.outBack(seg(t, STAMP, STAMP + 0.24)) : 1 - ease.inQuad(seg(t, 2.95, 3.4)), top = -HW * up + (t > 2.95 ? Math.sin(t * 60) * 0.8 : 0)
    const flinch = HITS.reduce((s, h) => s + Math.max(0, 1 - Math.abs(t - h - 0.04) * 8), 0)
    const GUARD = { ...REST, nf: [10, 0], ff: [-10, 0], nh: [16, -40], fh: [10, -44], lean: 6, crouch: 4, mouth: 'grit', eyes: 'open' }
    const ps = track(t, [[0, REST], [0.35, { ...REST, nf: [10, -16], ff: [-7, 0], nh: [8, -62], fh: [-10, -60], lean: -8, crouch: 2, mouth: 'grit', eyes: 'angry' }],
      [STAMP, { ...REST, nf: [12, 0], ff: [-9, 0], nh: [16, -16], fh: [6, -18], lean: 14, crouch: 11, mouth: 'open', eyes: 'angry' }], [0.95, GUARD], [1.9, GUARD],
      [2.2, { ...REST, nh: [6, -26], fh: [-8, -30], eyes: 'happy', mouth: 'smile', lean: -4 }], [2.75, { ...REST, nh: [6, -26], fh: [-8, -30], eyes: 'happy', mouth: 'smile', lean: -4 }],
      [2.95, { ...REST, nh: [22, -30], fh: [-4, -40], lean: 8, crouch: 4 }], [3.4, { ...REST, nh: [20, -14], fh: [-4, -38], lean: 10, crouch: 5 }], [3.8, REST]])
    if (flinch && t > 1) Object.assign(ps, { eyes: 'closed', lean: ps.lean - flinch * 6, crouch: ps.crouch + flinch * 2 })
    // ground cracks from the stamp to the wall's root (they close as it sinks)
    const cr = sm(STAMP, STAMP + 0.12, t) * (1 - sm(3.3, 3.6, t))
    if (cr > 0) for (let s = 0; s < 3; s++) { let cx = ax + 12, cy = 1; const end = lerp(ax + 12, WX - 12 + s * 10, cr); while (cx < end) { const nx = Math.min(end, cx + 4), ny = clamp(1 + (hash(cx | 0, s) - 0.5) * 5 + s, 0, 7); p.line(cx, cy, nx, ny, INK); p.px(nx, ny + 1, C('#8a6038')); cx = nx; cy = ny } }
    x.shadow(ax, 0, 13 * k)
    x.cast({ t: lt(x), ...ps, x: ax, face: 1 })
    // the wall: rows of irregular blocks, lit top-left, a torn grass cap; the grid stops at the floor so it rises out of the earth
    if (up > 0.01) prop(p, WX - 18, -78, 64, 78, g => {
      for (let r = 0; r < 7; r++) { const y0 = top + r * 9.5, off = r % 2 ? 7 : 0; for (let bx = WX - 15 - off; bx < WX + 15; bx += 14) { const x0 = Math.max(WX - 15, bx), x1 = Math.min(WX + 15, bx + 13), jag = r === 0 ? 2 : 0
        g.shade(x0, y0 - jag, x1 - 1, y0 + 8, (qx, qy) => { if (r === 0 && qy < y0 + Math.sin(qx * 1.3) * 1.5 - 0.5) return 0; const u = (qx - x0) / (x1 - x0), v = (qy - y0) / 9; return s3(STONE, 4.6 - u * 1.4 - v * 1.6 + (hash(qx | 0, qy | 0) > 0.85 ? -1 : 0)) }) } }
      for (let i = 0; i < 9; i++) { const gx = WX - 15 + i * 3.6; g.shade(gx, top - 4 - (i % 3), gx + 2, top + 1, (qx, qy) => s3(GRASS, 3.4 - (qy - top + 4) * 0.5)) }
      g.shade(WX - 15, top + 1, WX + 15, top + 2, () => H('#5a3a1e'))
      HITS.forEach((h, i) => { const a = t - h; if (a >= 0) arrow(g, WX + 14, top + HW + HY[i], Math.sin(a * 40) * Math.exp(-a * 6) * 0.3 - 0.08 * (i - 1)) })
    })
    // arrows in flight, then the hit: stone chips, sparks, a puff of grit
    HITS.forEach((h, i) => { const a = t - h; if (a < 0 && a > -0.45) { const ex = WX + 14 - a * 420; if (ex < 140) { const g = { set: (qx, qy, c) => p.px(qx, qy, c) }; arrow(g, ex, HY[i], -0.08 * (i - 1)); for (let j = 1; j < 4; j++) p.line(ex + 24 + j * 6, HY[i] + j - 2, ex + 34 + j * 10, HY[i] + j - 2, W, 0.4) } }
      impact(p, x.sw, WX + 15, HY[i], a, { size: 0.55, seed: 3 + i, n: 8, ramp: ['#ffffff', '#fff6c0', '#ffe066', '#b8b6c2', '#64626e'].map(C) })
      for (let j = 0; j < 4; j++) { const R = rng(i * 9 + j), vx = R.range(30, 90), vy = R.range(-120, -40); if (a > 0 && a < 0.6) p.rect(WX + 15 + vx * a, HY[i] + vy * a + 300 * a * a, 2, 2, STONE[3 + (j % 2)]) } })
    // earth heaved up as it breaks the ground, dust as it rises and as it sinks
    for (let i = 0; i < 12; i++) { const R = rng(i + 50), a = t - STAMP - 0.03, vx = R.range(-90, 90), vy = R.range(-170, -60); if (a > 0 && a < 0.8) { const qx = WX + R.range(-12, 12) + vx * a, qy = Math.min(-1, vy * a + 380 * a * a); p.rect(qx, qy, 3, 2, INK); p.rect(qx, qy, 2, 1, i % 3 ? C('#8a6038') : STONE[3]) } }
    dust(p, WX - 14, 0, t - STAMP - 0.05, { n: 7, dir: -1, size: 1.1, seed: 2 }); dust(p, WX + 14, 0, t - STAMP - 0.05, { n: 7, dir: 1, size: 1.1, seed: 3 })
    for (let i = 0; i < 3; i++) { dust(p, WX - 14, 0, t - 2.9 - i * 0.08, { n: 4, dir: -1, seed: 10 + i }); dust(p, WX + 14, 0, t - 2.9 - i * 0.08, { n: 4, dir: 1, seed: 20 + i }) }
    dust(p, ax + 12, 0, t - STAMP, { n: 5, seed: 6 })
  },
}

const CAP = ramp(['#3a0610', '#7a1020', '#c02030', '#f04a4a', '#ff9a8a']), STEM = ramp(['#6a5a48', '#a8967a', '#d8c8a8', '#f4ead4', '#ffffff'])
const GOLD = ramp(['#6a3a0a', '#b06a10', '#e8a820', '#ffd84a', '#fff4b0'])
// A giant bouncy mushroom; sq squashes the cap (negative stretches it).
function mushroom(p, mx, top, rx, sq) {
  const ry = 7.5 * (1 - 0.3 * sq), w = rx * (1 + 0.15 * sq), sf = -top + 4 * sq, cy = sf + ry
  prop(p, mx - w - 3, sf - 3, w * 2 + 6, -sf + 4, g => {
    g.shade(mx - 6, cy - 2, mx + 6, -1, (qx, qy) => { const u = (qx - mx) / 6, bulge = qy > -6 ? 1 : 0; return Math.abs(u) > 0.85 + bulge * 0.15 ? 0 : s3(STEM, 3.5 - u * 1.6 - (qy > -4 ? 0.8 : 0)) })
    g.ellipse(mx, cy + ry * 0.25, w * 0.92, 3, (nx, ny) => s3(CAP, 1.2 - nx * 0.5 + (ny < 0 ? 0.5 : 0)))
    g.ellipse(mx, cy, w, ry, (nx, ny) => (ny > 0.25 ? 0 : s3(CAP, 3.8 - nx * 1.1 - ny * 1.6 - (nx * nx + ny * ny) * 0.8)))
    for (const [sx, sy, r] of [[-0.55, -0.45, 0.16], [0.05, -0.75, 0.18], [0.55, -0.3, 0.13], [-0.2, -0.1, 0.11], [0.35, -0.65, 0.08]]) g.ellipse(mx + sx * w, cy + sy * ry, r * w, r * w * 0.6, (nx, ny) => s3(STEM, 4 - nx - ny))
  })
}
// A spinning five-point star.
function star(p, x, y, r, spin) { const w = Math.max(0.15, Math.abs(Math.cos(spin))), pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r; pts.push([x + Math.cos(a) * rr * w, y + Math.sin(a) * rr]) } p.glow(x, y, r * 3, GOLD[3], 0.45); prop(p, x - r - 2, y - r - 2, r * 2 + 4, r * 2 + 4, g => g.poly(pts, (qx, qy) => s3(GOLD, 4.2 - (qx - x) / r * 1.2 - (qy - y) / r * 1.5))); p.px(x - 1, y - r * 0.4, W) }
export const mushroomBounce = {
  id: 'nature/mushroom-bounce', name: 'Mushroom bounce', ...STAGE, origin: [128, 152], duration: 4.4, scene: 'meadow',
  desc: 'Hops onto a row of giant bouncy mushrooms, each launch higher than the last, snatches a star at the top and flips back to the start.',
  tags: ['bounce', 'jump', 'mushroom', 'platformer', 'star', 'collect'],
  cast: { default: 'cat', rigs: SM },
  draw(p, t, x) {
    const k = x.k, M = [[-58, 18, 20], [0, 28, 23], [56, 38, 26]], S0 = -96, STAR = [62, -(46 + 90 * k)]
    // jumps: [t0, t1, x0, x1, y0, y1, apex above start]
    const J = [[0.25, 0.6, S0, -58, 0, 18, 22], [0.72, 1.2, -58, 0, 18, 28, 20], [1.32, 1.85, 0, 56, 28, 38, 18], [1.97, 2.45, 56, 56, 38, 38, 20], [2.57, 3.25, 56, S0, 38, 0, 34]]
    const LANDS = [[0.6, 0.72, 0], [1.2, 1.32, 1], [1.85, 1.97, 2], [2.45, 2.57, 2]]
    let ax = S0, lift = 0, air = null
    for (const j of J) if (t >= j[0] && t < j[1]) { const u = (t - j[0]) / (j[1] - j[0]); air = [j, u]; ax = lerp(j[2], j[3], u); lift = lerp(j[4], j[5], u) + 4 * j[6] * u * (1 - u) }
    if (!air) { const prev = J.filter(j => t >= j[1]).pop(); if (prev) { ax = prev[3]; lift = prev[5] } }
    // cap squash per mushroom: compressed while the jumper sits, a damped wobble after launch
    const sqOf = i => { let s = 0; for (const [a, b, m] of LANDS) if (m === i) { if (t >= a && t < b) s = Math.max(s, Math.sin(seg(t, a, b) * Math.PI) * 1.0 + 0.3); else if (t >= b && t < b + 0.7) s += -Math.sin((t - b) * 22) * 0.45 * Math.exp(-(t - b) * 6) } return s }
    const sit = LANDS.find(([a, b]) => t >= a && t < b), sq = sit ? sqOf(sit[2]) : 0
    if (sit) lift -= 4 * sq
    const face = t >= 2.57 && t < 3.55 ? -1 : 1, TUCK = { ...REST, crouch: 6, lean: 10, nf: [8, -12], ff: [-4, -8], nh: [14, -52], fh: [-8, -54], mouth: 'open', eyes: 'happy' }
    let ps
    if (air) { const u = air[1]; ps = u < 0.5 ? track(u, [[0, { ...REST, crouch: -2, nf: [4, -2], ff: [-6, -6], nh: [12, -62], fh: [-6, -60], mouth: 'open' }], [0.5, TUCK]]) : track(u, [[0.5, TUCK], [1, { ...REST, crouch: 4, nf: [8, -4], ff: [-6, -2], nh: [16, -44], fh: [-8, -46] }]]); if (air[0][0] === 1.97 && u > 0.3 && u < 0.7) ps = { ...ps, nh: [8, -80], fh: [-4, -52], lean: 2, crouch: 0, mouth: 'open', eyes: 'happy' } }
    else if (sit) ps = { ...REST, crouch: 6 + sq * 8, lean: 8, nh: [12, -30], fh: [-8, -32], mouth: 'smile', eyes: 'happy' }
    else ps = t < 0.25 ? track(t, [[0, REST], [0.22, { ...REST, crouch: 9, lean: 12, nh: [-2, -30], fh: [-10, -32] }]]) : track(t, [[3.25, { ...REST, crouch: 10, lean: 10, nh: [10, -30] }], [3.5, REST], [3.9, { ...REST, eyes: 'happy', nh: [12, -70] }], [4.2, REST]])
    M.forEach(([mx, top, rx], i) => mushroom(p, mx, top, rx, sqOf(i)))
    const ground = M.find(([mx, top, rx]) => Math.abs(ax - mx) < rx) ?? null
    x.shadow(ax, ground ? -ground[1] : 0, 11 * k, ground ? Math.max(0, lift - ground[1]) : lift)
    x.cast({ t: lt(x), ...ps, x: ax, lift, face })
    // the star: spins in place, is snatched at the apex, bursts, then grows back
    const GOT = 2.21, ga = t - GOT, back = sm(3.6, 3.95, t)
    if (ga < 0) star(p, STAR[0], STAR[1] + Math.sin(t * TAU / 1.1) * 2, 8, t * 3)
    else if (back > 0) { star(p, STAR[0], STAR[1], 8 * ease.outBack(back), t * 3); if (back < 1) sparkle(p, STAR[0], STAR[1], 5, W, GOLD[3], 0.6) }
    if (ga > 0 && ga < 0.7) { const u = ga / 0.7; for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.3; sparkle(p, STAR[0] + Math.cos(a) * 28 * ease.outCubic(u), STAR[1] + Math.sin(a) * 22 * ease.outCubic(u), 3 * (1 - u) + 1, W, GOLD[3], 0.6) } p.ring(STAR[0], STAR[1], 4 + u * 30, 1, GOLD[u < 0.3 ? 4 : 3]); p.glow(STAR[0], STAR[1], 50, GOLD[3], 0.5 * (1 - u)) }
    pop(p, '+1', STAR[0] + 8, STAR[1] - 6, ga)
    // spores puffed out of each cap on launch, dust where it lands
    LANDS.forEach(([, b, m], j) => { const a = t - b; if (a > 0 && a < 0.6) for (let i = 0; i < 6; i++) { const R = rng(j * 10 + i), qx = M[m][0] + R.range(-M[m][2], M[m][2]) + R.range(-20, 20) * a, qy = -M[m][1] - 8 - R.range(10, 40) * a; p.px(qx, qy, i % 2 ? C('#fff4b0') : C('#ffb0a0')); p.glow(qx, qy, 3, C('#ffe0a0'), 0.3 * (1 - a / 0.6)) } })
    dust(p, S0, 0, t - 3.25, { n: 8, seed: 3 }); dust(p, S0, 0, t - 0.25, { n: 4, size: 0.7, seed: 4 })
    if (air) { const u = air[1], vy = air[0][5] - air[0][4] + 4 * air[0][6] * (1 - 2 * u); if (vy > 30) for (let i = 1; i <= 3; i++) p.line(ax - 8 + i * 5, -lift + 6 + i * 3, ax - 8 + i * 5, -lift + 14 + i * 4, W, 0.4) }
  },
}

const PETALS = [['#7a1a4a', '#c83a7a', '#f070a8', '#ffb8d8'], ['#8a5a0a', '#d8a020', '#ffe04a', '#fff8b0'], ['#2a2a8a', '#4a5ad8', '#8a9aff', '#d0d8ff'], ['#7a6a8a', '#c8c0d8', '#f4f0ff', '#ffffff'], ['#8a2a0a', '#e0602a', '#ff9a4a', '#ffd8a0']].map(ramp)
// A flower age seconds after its seed was stepped in: stem shoots, bud swells, petals pop open.
function flower(g, fx, fy, age, kind, sway) {
  const grow = ease.outCubic(seg(age, 0, 0.3)), open = ease.outBack(seg(age, 0.28, 0.55)), h = (11 + (kind % 3) * 3) * grow, tx = fx + sway * grow, ty = fy - h, R = PETALS[kind % 5]
  if (h < 1) return
  limb(g, [fx, fy], [tx, ty], 1.1, 0.8, GRASS, 3)
  if (h > 5) g.ellipse(fx + (kind % 2 ? 2.5 : -2.5), fy - h * 0.35, 2.4, 1.1, (nx, ny) => s3(GRASS, 3.4 - nx * 0.5 - ny))
  if (open < 0.08) { g.ellipse(tx, ty - 1, 2, 2.8, (nx, ny) => s3(R, 2.4 - nx - ny)); return }
  const r = 3.3 * open
  for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5 + kind, px = tx + Math.cos(a) * r, py = ty + Math.sin(a) * r * 0.8; g.ellipse(px, py, 2.5 * open, 2.1 * open, (nx, ny) => s3(R, 3.6 - nx * 0.7 - ny - (Math.sin(a) > 0.3 ? 0.8 : 0))) }
  g.ellipse(tx, ty, 1.7 * open, 1.5 * open, (nx, ny) => s3(GOLD, 3.6 - nx - ny))
}
export const flowerField = {
  id: 'nature/flower-field', name: 'Flower field', ...STAGE, duration: 4.2, scene: 'meadow',
  desc: 'Strolls happily through a meadow; every footstep sends up a stem that bursts into a flower, leaving a trail of blooms and butterflies behind.',
  tags: ['walk', 'flowers', 'bloom', 'spring', 'nature', 'stroll'],
  cast: { default: 'sprout', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, T = 0.7, CX = 36, V = 31.2 * k / T, ph = (t / T) % 1, span = V * x.D
    const ps = { ...REST, ...stride((1 - ph) % 1, false), eyes: 'happy', mouth: 'smile', look: [0.6, 0.2] }
    // scrolling ground: grass tufts and pebbles move under the walker
    for (let m = 0; m * span < 300 + span; m++) for (let i = 0; i < 14; i++) { const wx = ((i * span / 14 - V * t) % span + span) % span + m * span - 140; if (wx > 136) continue; const hh = 2 + Math.floor(hash(i, 3) * 3); p.rect(wx, -hh, 1, hh, GRASS[3]); p.rect(wx + 1, -hh + 1, 1, hh - 1, GRASS[2]); p.px(wx - 1, -1, GRASS[2]); if (i % 3 === 0) { p.rect(wx + 4, 4 + (i % 4) * 2, 3, 2, C('#2a1a0e')); p.rect(wx + 4, 4 + (i % 4) * 2, 2, 1, C('#9a7a54')) } }
    // the trail: one flower per footfall (12 per loop, so the field repeats seamlessly)
    const fl = [], j0 = Math.floor((t - (CX + 150) / V) / (T / 2)) - 1
    for (let j = j0; (j * 0.5 + 0.25) * T <= t; j++) { const tf = (j * 0.5 + 0.25) * T, sx = V * (tf - t) + 7.8 * k + CX + (hash(((j % 12) + 12) % 12, 5) - 0.5) * 4, jj = ((j % 12) + 12) % 12; if (sx > -140) { fl.push([sx, j % 2 ? 1 : -2, t - tf, jj, Math.sin(TAU * 3 * t / x.D + jj) * 1.2]); fl.push([sx - 7 - hash(jj, 8) * 4, -5, t - tf - 0.12, jj + 2, Math.sin(TAU * 3 * t / x.D + jj + 1) * 1.2]) } }
    fl.sort((a, b) => a[1] - b[1]); const back = fl.filter(f => f[1] < 0), front = fl.filter(f => f[1] > 0), bloom = list => { if (list.length) prop(p, -134, -30, 270, 34, g => list.forEach(f => flower(g, f[0], f[1], f[2], f[3], f[4]))) }
    bloom(back)
    x.shadow(CX, 0, 12 * k)
    x.cast({ t: lt(x), ...ps, x: CX, face: 1 })
    bloom(front)
    // each bloom: a ring of light where the foot came down, pollen puffed out as the petals open
    for (const [fx, fy, a, j] of fl) { if (fy === -5) continue; if (a < 0.25) { p.glow(fx, fy, 10, GRASS[3], 0.5 * (1 - a / 0.25)); oval(p, fx, fy + 1, 3 + a * 30, 1 + a * 6, a < 0.12 ? W : C('#c8f0a0')) } if (a > 0.3 && a < 0.9) for (let i = 0; i < 4; i++) { const R = rng(j * 7 + i), u = (a - 0.3) / 0.6, px = fx + R.range(-8, 8) * u, py = fy - 15 - R.range(4, 14) * u; p.px(px, py, i % 2 ? C('#fff8b0') : W); if (u < 0.4) sparkle(p, fx, fy - 15, 2, W, C('#fff8b0'), 0.4) } }
    // two butterflies tagging along, wings beating
    for (let b = 0; b < 2; b++) { const u = TAU * t / x.D, bx = CX - 34 - b * 40 + Math.sin(u * 2 + b * 2) * 18, by = -54 + b * 12 + Math.sin(u * 3 + b) * 9, f = Math.abs(Math.sin(t * TAU * 6 + b)), col = b ? PETALS[2] : PETALS[4]
      p.rect(bx, by - 1, 1, 4, INK); for (const sd of [-1, 1]) { p.poly([[bx, by], [bx + sd * 5 * f, by - 4], [bx + sd * 4 * f, by + 1]], col[1]); p.poly([[bx, by], [bx + sd * 3.5 * f, by - 3], [bx + sd * 3 * f, by]], col[2]); p.poly([[bx, by + 1], [bx + sd * 3 * f, by + 4], [bx + sd * 1, by + 3]], col[0]) } }
  },
}

const SAND = ramp(['#4a2a14', '#7a4a24', '#a8703a', '#d09a58', '#ecc488', '#fff0c8']), DUSTW = ramp(['#4a3020', '#6a4630', '#8a5e40', '#aa7a52', '#c89868', '#e0b888'])
const SCARF = ramp(['#4a0a14', '#8a1a24', '#c8343a', '#f06a5a', '#ffb0a0'])
const duneH = (x, sh, P, amp) => amp * (0.6 + 0.3 * Math.sin(TAU * (x + sh) / P) + 0.15 * Math.sin(TAU * 2 * (x + sh) / P + 1.3))
// A dune band: lit on the slopes that face the top-left light, a bright crest line.
function dune(p, base, sh, P, amp, R, haze) { for (let x = -132; x <= 132; x++) { const h = duneH(x, sh, P, amp), d = duneH(x + 1, sh, P, amp) - h, y = Math.round(base - h), c = d > 0.15 ? 3 : d < -0.15 ? 2 : 3; p.rect(x, y, 1, Math.round(h) + 2, mix(R[c], DUSTW[2], haze)); p.rect(x, y + Math.round(h) - 1, 1, 3, mix(R[1], DUSTW[1], haze)); p.px(x, y, mix(d > -0.15 ? R[5] : R[4], DUSTW[4], haze)) } }
function tumbleweed(p, cx, cy, r, a) { prop(p, cx - r - 2, cy - r - 2, r * 2 + 4, r * 2 + 4, g => { for (let i = 0; i < 9; i++) { const b = a + i * 0.7, q = []; for (let s = 0; s <= 8; s++) { const u = b + s * 0.42, rr = r * (0.45 + 0.55 * Math.abs(Math.sin(s * 0.4 + i))); q.push([cx + Math.cos(u) * rr, cy + Math.sin(u) * rr]) } for (let s = 1; s < q.length; s++) g.line(q[s - 1][0], q[s - 1][1], q[s][0], q[s][1], (u) => s3(SAND, i % 3 ? 2 : 3)) } g.ellipse(cx - r * 0.3, cy - r * 0.3, 1, 1, SAND[4]) }) }
export const sandstorm = {
  id: 'nature/sandstorm', name: 'Sandstorm', ...STAGE, duration: 5.2, scene: 'void',
  desc: 'A wall of dust rolls across the desert; the traveller pulls a scarf over their face and leans into the wind while sand streams past and the dunes creep, then shakes it off.',
  tags: ['sandstorm', 'desert', 'wind', 'weather', 'dunes', 'scarf', 'nature'],
  cast: { default: 'fox-courier', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, ax = -6, s = sm(0.7, 1.5, t) * (1 - sm(3.7, 4.5, t)), shift = sm(1.0, 4.2, t)
    // sky turns from clear amber to choking dust (opaque band colours, no veils)
    const SKY = ['#e88a48', '#f09c58', '#f6b06a', '#f8c482', '#fad6a0', '#fce6c0'].map(C)
    for (let i = 0; i < 6; i++) p.rect(-132, -144 + i * 25, 264, 26, mix(SKY[i], DUSTW[2 + (i >> 1)], s * 0.85))
    p.glow(-78, -112, 40, C('#fff0c0'), 0.5 * (1 - s)); p.ellipse(-78, -112, 10, 10, mix(C('#fff4d0'), DUSTW[4], s)); p.ellipse(-80, -114, 7, 7, mix(C('#ffffff'), DUSTW[5], s))
    for (const [mx, w, h] of [[-104, 40, 26], [60, 56, 34], [118, 30, 18]]) { p.rect(mx - w / 2, -14 - h, w, h, mix(C('#b86a4a'), DUSTW[3], s)); p.rect(mx - w / 2 - 4, -14 - h + 6, w + 8, h - 6, mix(C('#a85a3e'), DUSTW[3], s)); p.rect(mx - w / 2, -14 - h, w, 2, mix(C('#e09a6a'), DUSTW[4], s)) }
    // the haboob: a billowing wall that rolls in from the right, smothers the horizon and rolls out to the left
    const front = lerp(150, -175, ease.inOutSine(sm(0.4, 1.7, t))), rear = lerp(420, -175, sm(3.3, 4.7, t))
    if (front < rear && front < 150) { const lean = y => ((6 - y) / 13) ** 2 * 0.25 + 6, x0 = Math.max(-132, front), x1 = Math.min(132, rear); for (let i = 0; i < 6; i++) { const ym = -132 + i * 25, a = Math.max(-132, front + lean(ym)), b = Math.min(132, rear - lean(ym)); if (b > a) p.rect(a, -144 + i * 25, b - a, 26, DUSTW[1 + (i >> 1)]) }
      for (let i = 0; i < 9; i++) { const R = rng(90 + i), y = -R.range(8, 130), u = ((t * 0.9 + R.next()) % 1), L = R.range(30, 80), qx = x1 - u * (x1 - x0 + L); p.rect(Math.max(x0, qx), y, Math.max(0, Math.min(L, x1 - Math.max(x0, qx))), 1, DUSTW[i % 2 ? 0 : 3]) }
      const pen = { set: (qx, qy, c) => p.px(qx, qy, c) }
      for (const [edge, dir] of [[front, 1], [rear, -1]]) if (edge > -170 && edge < 170) for (let j = 0; j < 12; j++) { const R = rng(j + (dir > 0 ? 0 : 30)), r = R.range(14, 28) * (dir > 0 ? 1 : 0.7), by = 6 - j * 13 + R.range(-4, 4), bx = edge + dir * (j * j * 0.25 + 6 + R.range(-8, 8)) + Math.sin(t * 2.5 + j * 1.7) * 3; ball(pen, bx + dir * 8, by - 6, r * 0.8, r * 0.7, DUSTW, 2.6, 1.4); ball(pen, bx, by, r, r * 0.8, DUSTW, 4.4, 1.6) } }
    dune(p, -10, 128 * shift, 128, 14, SAND, s * 0.5); dune(p, 0, 256 * shift, 256, 9, SAND, s * 0.25)
    for (let y = 0; y < 22; y++) p.rect(-132, y, 264, 1, mix(SAND[y < 2 ? 4 : y % 5 === 2 ? 2 : 3], DUSTW[3], s * 0.2))
    for (let i = 0; i < 18; i++) { const rx = ((i * 31 + 280 * shift) % 280) - 140, ry = 4 + (i % 4) * 4; p.rect(rx, ry, 6 + (i % 3) * 3, 1, SAND[4]); p.rect(rx + 1, ry + 1, 5, 1, SAND[1]) }
    // low drifts of sand snaking along the floor behind the traveller
    if (s > 0.1) for (let i = 0; i < 10; i++) { const R = rng(140 + i), u = ((t * 0.9 + R.next()) % 1), qx = 150 - u * 300, qy = -1 - R.range(0, 6), L = R.range(20, 46); for (let d = 0; d < L; d++) p.px(qx + d, qy + Math.sin((qx + d) * 0.3 + i) * 1.2, d < 4 ? SAND[5] : d < L * 0.6 ? SAND[4] : SAND[3]) }
    // spindrift: sand torn off the dune crests and blown downwind
    if (s > 0.05) for (let m = -1; m < 3; m++) { const cx = 32 - 128 * shift + 128 * m, cy = -10 - duneH(cx, 128 * shift, 128, 14); for (let i = 0; i < 14; i++) { const u = ((t * 2.4 + i / 14) % 1), qx = cx - u * 60 * s, qy = cy - u * 10 + Math.sin(u * 9 + i) * 2 * u; if (qx > -134 && qx < 134) p.px(qx, qy, i % 3 ? SAND[5] : SAND[4]) } }
    // pose: notices the wall, hoists the scarf, braces into the wind, then lowers it and shakes off the sand
    const BRACE = { ...REST, nf: [12, 0], ff: [-12, 0], lean: 16, crouch: 7, nh: [14, -54], fh: [16, -60], eyes: 'closed', mouth: 'flat', look: [1, 0] }
    const ps = track(t, [[0, REST], [0.6, REST], [0.85, { ...REST, look: [1, -0.2], mouth: 'o', lean: -4 }], [1.15, { ...REST, nh: [14, -58], fh: [-4, -44], lean: 2, eyes: 'angry', mouth: 'flat' }], [1.45, BRACE], [4.2, BRACE],
      [4.5, { ...REST, nh: [12, -50], lean: 2, mouth: 'flat' }], [4.75, { ...REST, eyes: 'closed', mouth: 'flat' }], [5.0, { ...REST, eyes: 'happy' }], [5.2, REST]])
    if (s > 0.2) ps.lean += Math.sin(t * 23) * 2 * s
    if (t > 4.6 && t < 4.95) ps.tilt = Math.sin(t * 70) * 7
    x.shadow(ax, 0, 13 * k)
    const Q = { ...ps, x: ax, face: 1 }
    x.cast({ t: lt(x), ...Q })
    // the scarf: hangs round the neck, is pulled up over the mouth, its tail streams downwind
    const hd = at(x, Q, 'head'), nk = at(x, Q, 'neck'), up = sm(1.0, 1.3, t) * (1 - sm(4.25, 4.5, t)), wy = lerp(nk[1] + 1, hd[1] + 6 * k, up), wx = lerp(nk[0], hd[0] + 2 * k, up)
    prop(p, wx - 40, wy - 16, 60, 40, g => {
      const pts = []; for (let j = 0; j <= 7; j++) { const u = j / 7, fl = Math.sin(t * 22 - j * 1.1) * u * 3 * s; pts.push([wx - 6 * k - j * lerp(1.5, 4.4, s) * k, wy + 1 + j * lerp(3, 0.4, s) * k + fl + (1 - s) * Math.sin(TAU * 2 * t / x.D + j) * 0.5]) }
      g.tube(pts, u => (2.4 - u * 0.8) * k, (u, d) => s3(SCARF, 3.4 - d * 1.6 - u * 0.6 - ((u * 7) % 2 < 0.4 ? 1 : 0)))
      g.ellipse(wx, wy, (7 + up * 3) * k, (2.6 + up * 1.2) * k, (nx, ny) => s3(SCARF, 3.8 - nx * 0.8 - ny * 1.4 - (Math.abs(ny) > 0.6 ? 0.8 : 0)))
    })
    // tumbleweed bouncing through, sand streaming past at two depths, the near layer over everyone
    const tw = seg(t, 1.7, 3.5); if (tw > 0 && tw < 1) { const tx = lerp(150, -150, tw), b = Math.abs(Math.sin(tw * Math.PI * 4)) * 18 * (1 - tw * 0.4); tumbleweed(p, tx, -9 - b, 9, -tx / 9) }
    for (let i = 0; i < 70 * s; i++) { const R = rng(i), sp = R.range(260, 420), u = ((t * sp / 290 + R.next()) % 1), qx = 145 - u * 290, qy = -R.range(2, 130) + u * 14 + Math.sin(u * 12 + i) * 2, L = i % 3 ? 4 : 8, near = i % 4 === 0; p.line(qx, qy, qx + L, qy - 1, near ? SAND[5] : SAND[3]); if (near) p.px(qx - 1, qy, W) }
    for (let i = 0; i < 18 * s; i++) { const R = rng(200 + i), u = ((t * 1.6 + R.next()) % 1), hop = u * 4, w = hop % 1, qx = 140 - u * 280, qy = -1 - R.range(3, 12) * 4 * w * (1 - w); p.line(qx, qy, qx + 3, qy, SAND[4]); p.px(qx, qy, SAND[5]) }
    if (t > 4.55 && t < 5.1) for (let i = 0; i < 8; i++) { const R = rng(300 + i), a = t - 4.55 - R.range(0, 0.2); if (a > 0) p.px(ax + R.range(-10, 10) * k, -R.range(20, 60) * k + 200 * a * a, SAND[4]) }
  },
}

// ---------- light
const HOLY = ['#ffffff', '#fffbe0', '#fff0a0', '#ffd23a', '#e8a01a', '#a8601a'].map(C)
const FEATHER = ramp(['#3a3a6a', '#6a6aa0', '#9a9cd0', '#c8cbee', '#eceeff', '#ffffff']), FTIP = ramp(['#8a6a2a', '#d8b050', '#ffe08a'])
// One wing: a bone from the root swept back and up by th (0 straight back, pi/2 straight up), primaries hanging off it.
function wing(g, rx, ry, th, span, far) {
  const L = 26 * span, d = [-Math.cos(th), -Math.sin(th)], b = far ? 1.3 : 0
  for (let i = 9; i >= 0; i--) { const u = i / 9, bx = rx + d[0] * L * u, by = ry + d[1] * L * u, fa = Math.PI + th - lerp(1.75, 0.08, u), fl = lerp(12, 34, u ** 0.7) * span, ex = bx + Math.cos(fa) * fl, ey = by + Math.sin(fa) * fl
    limb(g, [bx, by], [ex, ey], 4.2 * span, 2.4 * span, FEATHER, 4 - b - (i % 2) * 0.7); if (span > 0.5) { g.set(ex, ey, s3(FTIP, 2 - b)); g.set(ex - Math.cos(fa), ey - Math.sin(fa), s3(FTIP, 1.6 - b)) } }
  for (let i = 0; i < 6; i++) { const u = i / 6, bx = rx + d[0] * L * u * 0.85, by = ry + d[1] * L * u * 0.85, fa = Math.PI + th - 1.2; g.ellipse(bx + Math.cos(fa) * 3, by + Math.sin(fa) * 3, 5 * span, 3.5 * span, (nx, ny) => s3(FEATHER, 4.8 - b - nx * 0.6 - ny * 1.1)) }
  limb(g, [rx, ry], [rx + d[0] * L, ry + d[1] * L], 2.6 * span, 1.6 * span, FEATHER, 4.6 - b)
}
// A loose feather rocking as it falls.
function feather(p, x, y, a) { const c = Math.cos(a), s = Math.sin(a); for (let d = -3; d <= 3; d++) { p.px(x + c * d, y + s * d, d < -2 ? FTIP[1] : FEATHER[3]); if (d > -3 && d < 3) p.px(x + c * d - s, y + s * d + c, d > 0 ? FEATHER[2] : FEATHER[4]) } p.px(x + c * 3, y + s * 3, FEATHER[1]) }
export const angelWings = {
  id: 'light/angel-wings', name: 'Angel wings', ...STAGE, duration: 4.8, scene: 'night',
  desc: 'Light gathers at the shoulders and a pair of glowing wings unfolds; a few strong flaps lift them into a hover while loose feathers drift down, then they land and the wings fold away into light.',
  tags: ['wings', 'angel', 'fly', 'hover', 'feathers', 'holy', 'light'],
  cast: { default: 'brawler', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, ax = 0, FL = [1.35, 3.35], per = 0.5
    const span = ease.outBack(seg(t, 0.45, 1.0)) * (1 - ease.inQuad(seg(t, 4.05, 4.45)))
    const ph = t > FL[0] && t < FL[1] ? ((t - FL[0]) / per) % 1 : 0, flap = t > FL[0] && t < FL[1] ? Math.cos(ph * TAU) : 1
    const fold = sm(3.6, 4.0, t), th = t < FL[0] ? lerp(-1.25, lerp(1.1, 0.35, sm(1.15, 1.35, t)), sm(0.45, 1.0, t)) : t < FL[1] ? lerp(0.25, 1.25, (flap + 1) / 2) : lerp(1.0, -1.25, fold)
    const hov = sm(FL[0], FL[0] + 0.5, t) * (1 - sm(3.1, 3.55, t)), lift = hov * (22 / Math.max(1, k) + Math.sin((t - FL[0]) * TAU / per) * 3)
    const ps = track(t, [[0, REST], [0.45, { ...REST, eyes: 'closed', mouth: 'smile', lean: -6, nh: [12, -34], fh: [-10, -34] }], [1.0, { ...REST, eyes: 'open', mouth: 'open', lean: -8, nh: [18, -50], fh: [-16, -50] }],
      [1.3, { ...REST, crouch: 9, lean: 10, nh: [12, -30], fh: [-8, -30], mouth: 'grit' }], [1.6, { ...REST, nf: [4, -2], ff: [-6, -5], nh: [16, -44], fh: [-12, -46], lean: 4, eyes: 'happy', mouth: 'open' }],
      [3.1, { ...REST, nf: [4, -2], ff: [-6, -5], nh: [16, -44], fh: [-12, -46], lean: 4, eyes: 'happy', mouth: 'open' }], [3.55, { ...REST, crouch: 8, lean: 6 }], [3.8, REST], [4.4, { ...REST, eyes: 'closed' }], [4.8, REST]])
    const Q = { ...ps, x: ax, lift, face: 1 }, ch = at(x, Q, 'chest'), on = span > 0.02
    // halo of light behind, the wings (far one dimmer), the body in front
    if (on) p.glow(ch[0] - 20, ch[1] - 10, 70 * span, C('#a8b0ff'), 0.22 * span)
    if (t > 0.2 && t < 0.6) { const u = seg(t, 0.2, 0.6); for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + t * 3, r = 30 * (1 - u); sparkle(p, ch[0] - 6 + Math.cos(a) * r, ch[1] + Math.sin(a) * r * 0.7, 2, W, HOLY[2], 0.5) } }
    if (on) prop(p, ch[0] - 80, ch[1] - 80, 100, 130, g => { wing(g, ch[0] + 5 * k, ch[1] - 4, th + 0.3, span * 0.88 * clamp(k, 0.8, 1), true); wing(g, ch[0] - 5 * k, ch[1] + 1, th, span * clamp(k, 0.8, 1), false) })
    if (on) { const tip = [ch[0] - 5 * k - Math.cos(th) * 30 * span, ch[1] - Math.sin(th) * 30 * span]; p.glow(tip[0], tip[1], 34 * span, C('#e8ecff'), 0.3 * span) }
    x.shadow(ax, 0, 13 * k, lift)
    x.cast({ t: lt(x), ...Q })
    if (t > 0.45 && t < 0.75) { const u = seg(t, 0.45, 0.75); p.ring(ch[0] - 8, ch[1], 6 + u * 40, 1, HOLY[u < 0.4 ? 0 : 2]); p.glow(ch[0] - 8, ch[1], 50, HOLY[1], 0.6 * (1 - u)) }
    // downstroke gusts under the hover, feathers shed on every beat, and the wings dissolving into motes at the end
    if (hov > 0.2 && ph > 0 && ph < 0.4) for (let i = -1; i <= 1; i++) p.line(ax + i * 10 - 4, 4 - ph * 10, ax + i * 14 - 4, 1 - ph * 10, W, 0.5 * (1 - ph / 0.4))
    dust(p, ax, 0, t - FL[0], { n: 8, size: 1, seed: 4 }); dust(p, ax, 0, t - 3.55, { n: 6, size: 0.8, seed: 5 })
    for (let i = 0; i < 6; i++) { const born = FL[0] + 0.2 + i * 0.33, a = t - born; if (a < 0 || a > 1.4) continue; const R = rng(i + 3), fx = ax - 26 - R.range(0, 20) + Math.sin(a * 4 + i) * 8, fy = -60 + R.range(-10, 10) + a * a * 18 + a * 34; if (fy < -1) feather(p, fx, fy, Math.sin(a * 4 + i) * 0.8 + 0.4) }
    if (t > 4.0 && t < 4.7) for (let i = 0; i < 12; i++) { const R = rng(40 + i), u = seg(t, 4.0 + R.range(0, 0.2), 4.7), px = ch[0] - R.range(4, 34) + Math.sin(u * 6 + i) * 4, py = ch[1] - R.range(-10, 30) - u * 30; if (u > 0 && u < 1) sparkle(p, px, py, u < 0.5 ? 2 : 1, W, HOLY[2], 0.5 * (1 - u)) }
  },
}

export const revive = {
  id: 'light/revive', name: 'Revive', ...STAGE, duration: 5, scene: 'dungeon',
  desc: 'Knocked out flat on the floor; a warm sunbeam breaks through, sparkles spiral in, the body glows, floats up and swings back onto its feet with a burst of light. Then it swoons back down for another go.',
  tags: ['revive', 'resurrect', 'heal', 'sunbeam', 'sparkles', 'light'],
  cast: { default: 'frog-knight', rigs: HUMANOID },
  shake: t => (t > 4.18 && t < 4.26 ? 1 : 0),
  draw(p, t, x) {
    const k = x.k, FLAT = { ...REST, crouch: x.spec.skel.hip - 5, lean: -86, tilt: -40, nf: [30, -3], ff: [24, -1], nh: [-8, -12], fh: [-30, -6], eyes: 'hurt', mouth: 'open' }
    const UP = 2.75, beam = sm(0.5, 0.9, t) * (1 - sm(3.3, 3.8, t)), glow = sm(1.4, 2.0, t) * (1 - sm(2.8, 3.2, t))
    const STANDX = -12, ps = track(t, [[0, FLAT], [1.9, FLAT], [2.3, { ...FLAT, lean: -60, tilt: -20, crouch: FLAT.crouch * 0.8, eyes: 'closed', mouth: 'smile' }], [UP, { ...REST, nh: [10, -34], fh: [-8, -36], eyes: 'closed', mouth: 'smile' }],
      [2.95, { ...REST, crouch: 6, nh: [14, -84], fh: [-12, -50], eyes: 'happy', mouth: 'open' }], [3.5, { ...REST, nh: [14, -84], fh: [-12, -50], eyes: 'happy', mouth: 'open' }], [3.75, REST],
      [3.95, { ...REST, eyes: 'hurt', mouth: 'o', lean: -6, tilt: 8 }], [4.2, { ...FLAT, eyes: 'hurt' }], [5, FLAT]])
    const xo = lerp(0, STANDX, sm(1.9, UP, t) * (1 - sm(3.95, 4.2, t))), lift = (t > 1.9 && t < UP ? Math.sin(seg(t, 1.9, UP) * Math.PI) * 14 * k : 0) + (t > 4.2 && t < 4.4 ? Math.sin(seg(t, 4.2, 4.4) * Math.PI) * 3 : 0)
    if (t > 3.75 && t < 4.0) ps.lean += Math.sin(t * 30) * 4
    const cx = xo + (t < UP || t > 4.0 ? 0 : 0), BX = -12
    // the sunbeam slants in from the top-left; dust motes hang in it
    if (beam > 0) { const top = -150, w = 20 * beam; for (let y = top; y < 2; y++) { const u = (y - top) / (2 - top), mx = lerp(BX - 50, BX, u), ww = Math.round(w * (0.65 + 0.35 * u) * (0.97 + 0.03 * Math.sin(y * 0.1 - t * 6))); if (ww < 1) continue; p.rect(mx - ww, y, ww * 2, 1, HOLY[2]); p.rect(mx - Math.ceil(ww * 0.6), y, Math.ceil(ww * 0.6) * 2, 1, HOLY[1]); p.rect(mx - Math.ceil(ww * 0.25), y, Math.ceil(ww * 0.25) * 2, 1, HOLY[0]); if ((y + Math.floor(t * 30)) % 19 === 0) p.rect(mx - ww, y, ww * 2, 1, HOLY[2]) }
      p.glowLine(BX - 50, -150, BX, 0, 40 * beam, HOLY[3], 0.25 * beam); p.glowLine(BX - 50, -150, BX, 0, 8 * beam, HOLY[1], 0.4 * beam); p.glow(BX + 8, -6, 46 * beam, HOLY[3], 0.35 * beam); p.ellipse(BX + 8, 1, 34 * beam, 4 * beam, HOLY[3]); p.ellipse(BX + 8, 1, 24 * beam, 2.5 * beam, HOLY[1])
      for (let i = 0; i < 14; i++) { const R = rng(i), u = ((t * 0.35 + R.next()) % 1), off = R.range(-1, 1) * 12 * beam; p.px(lerp(BX - 50, BX, u) + off + Math.sin(t * 2 + i) * 2, -150 + u * 152, i % 3 ? HOLY[1] : W) } }
    x.shadow(cx + (t < 2.3 || t > 4.1 ? -12 : 0), 0, (t < 2.3 || t > 4.1 ? 24 : 13) * k, lift)
    actor(x, p, { ...ps, x: cx, lift, face: 1, flash: glow > 0 ? 0.25 + 0.2 * Math.sin(t * 20) * glow : 0 })
    // sparkles spiral in to the body, a rising ring of light, the burst as they land on their feet
    const body = [cx - (t < 2.3 ? 14 : 0) * k, -lift - (t < 2.3 ? 8 : 30) * k]
    for (let i = 0; i < 12; i++) { const st = 0.9 + i * 0.08, u = seg(t, st, st + 0.8); if (u <= 0 || u >= 1) continue; const a = i * 2.4 + u * 5, r = 50 * (1 - ease.inQuad(u)); sparkle(p, body[0] + Math.cos(a) * r, body[1] + Math.sin(a) * r * 0.6, u < 0.7 ? 3 : 2, W, HOLY[2], 0.6) }
    if (glow > 0) { p.glow(body[0], body[1], 36, HOLY[2], 0.4 * glow); if (t > 2.2) for (let i = 0; i < 2; i++) { const u = ((t * 1.2 + i / 2) % 1); oval(p, body[0], -u * 60 * k, 16 * (1 - u * 0.4), 3, u < 0.5 ? HOLY[1] : HOLY[3]) } }
    const b = t - UP; if (b > 0 && b < 0.6) { const u = b / 0.6; p.ring(cx, -30 * k, 6 + u * 60, 2, HOLY[u < 0.3 ? 0 : 2]); p.glow(cx, -30 * k, 70, HOLY[1], 0.7 * (1 - u)); for (let i = 0; i < 10; i++) { const a = i * TAU / 10; sparkle(p, cx + Math.cos(a) * 46 * ease.outCubic(u), -30 * k + Math.sin(a) * 30 * ease.outCubic(u), 3 * (1 - u) + 1, W, HOLY[2], 0.5) } }
    pop(p, '+HP', cx + 6, -100 * k, t - UP - 0.1, C('#7aff8a'))
    dust(p, cx - 14, 0, t - 4.2, { n: 9, size: 1.1, seed: 2 })
    if (t > 4.3 || t < 0.5) for (let i = 0; i < 3; i++) { const a = TAU * 4 * t / x.D + i * TAU / 3, sx = -16 * k + Math.cos(a) * 12, sy = -20 * k + Math.sin(a) * 3; p.disc(sx, sy, 1.6, HOLY[3], 1); p.px(sx, sy, W) }
  },
}

const STARC = ['#ffffff', '#fff6c0', '#ffe066', '#9ad0ff', '#6a8aff', '#3a3a9a'].map(C)
// A wooden fence section: posts and two rails, lit from the top-left.
function fence(p, x0, x1) { prop(p, x0 - 3, -32, x1 - x0 + 6, 33, g => { for (const y of [-24, -13]) g.shade(x0, y, x1, y + 2, (qx, qy) => s3(WOODR, qy < y + 1 ? 3 : 2)); for (let px = x0; px <= x1; px += 22) g.shade(px - 2, -30, px + 2, -1, (qx, qy) => (qy < -29 && Math.abs(qx - px) > 1.5 ? 0 : s3(WOODR, 3.4 - (qx - px + 2) * 0.5))) }) }
export const shootingStarWish = {
  id: 'light/shooting-star-wish', name: 'Shooting star wish', ...STAGE, duration: 5, scene: 'night',
  desc: 'Stargazing by a fence at night; a shooting star streaks across, they point, clasp their hands and make a wish, and a shower of sparkles rains down around them.',
  tags: ['shooting-star', 'wish', 'night', 'stars', 'sparkles', 'light'],
  cast: { default: 'elf-archer', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, ax = 4, S0 = 0.7, S1 = 1.55, WISH = [1.8, 3.0], RAIN = [2.9, 4.4]
    fence(p, -122, -40)
    for (let i = 0; i < 6; i++) { const u = TAU * t / x.D, fx = -100 + i * 40 + Math.sin(u * (i % 2 + 1) + i) * 8, fy = -30 - (i % 3) * 12 + Math.cos(u * 2 + i * 2) * 5, on = 0.5 + 0.5 * Math.sin(u * 3 + i * 1.7); p.px(fx, fy, C('#d8ff8a')); p.glow(fx, fy, 6, C('#a8ff5a'), 0.4 * on) }
    // the shooting star: a white head, a tapering trail from gold to blue, crumbs shed behind it
    const su = seg(t, S0, S1), hx = lerp(-150, 150, su), hy = lerp(-128, -84, su) + Math.sin(su * Math.PI) * -6
    if (su > 0 && su < 1) { const dx = 2.4, dy = 0.35; for (let d = 0; d < 80; d++) { const tx = hx - d * dx, ty = hy - d * dy; if (tx < -140) break; const c = STARC[Math.min(5, Math.floor(d / 14))]; p.line(tx, ty, tx - dx, ty - dy, c); if (d < 40) p.line(tx, ty + 1, tx - dx, ty + 1 - dy, STARC[Math.min(5, Math.floor(d / 9) + 1)]); if (d < 16) p.line(tx, ty - 1, tx - dx, ty - 1 - dy, STARC[Math.min(5, Math.floor(d / 6) + 1)]) }
      p.glowLine(hx - 110, hy - 16, hx, hy, 8, STARC[3], 0.4); p.disc(hx, hy, 2, W, 1); sparkle(p, hx, hy, 6, W, STARC[2], 0.9)
      for (let i = 0; i < 10; i++) { const R = rng(i), a = R.range(0, 0.6), u2 = seg(t - a, S0, S1); if (u2 > 0 && u2 < 1) p.px(lerp(-150, 150, u2) + R.range(-3, 3), lerp(-128, -84, u2) + Math.sin(u2 * Math.PI) * -6 + a * 40, STARC[1 + (i % 3)]) } }
    const ps = track(t, [[0, { ...REST, look: [0.3, -1], nh: [8, -38] }], [0.55, { ...REST, look: [0.3, -1] }], [0.85, { ...REST, look: [-0.6, -1], mouth: 'o', nh: [6, -86], lean: -6 }],
      [1.5, { ...REST, look: [1, -1], mouth: 'o', nh: [18, -80], lean: -6 }], [WISH[0], { ...REST, nh: [11, -48], fh: [9, -48], eyes: 'closed', mouth: 'smile', tilt: 8, lean: 4 }],
      [WISH[1], { ...REST, nh: [11, -48], fh: [9, -48], eyes: 'closed', mouth: 'smile', tilt: 8, lean: 4 }], [3.3, { ...REST, look: [0.2, -1], eyes: 'open', mouth: 'o' }],
      [3.6, { ...REST, nh: [12, -80], fh: [-10, -78], eyes: 'happy', mouth: 'open', look: [0, -1] }], [4.3, { ...REST, nh: [12, -80], fh: [-10, -78], eyes: 'happy', mouth: 'open' }], [5, { ...REST, look: [0.3, -1], nh: [8, -38] }]])
    const hop = Math.max(0, Math.sin(seg(t, 3.55, 3.9) * Math.PI)) * 6, Q = { ...ps, x: ax, lift: hop, face: 1 }
    if (t > WISH[0] && t < WISH[1] + 0.2) { const h = at(x, Q, 'nh'), w = sm(WISH[0], WISH[0] + 0.3, t) * (1 - sm(WISH[1], WISH[1] + 0.2, t)); p.glow(h[0], h[1], 26, STARC[2], 0.35 * w) }
    x.shadow(ax, 0, 13 * k, hop)
    actor(x, p, Q)
    // the wish: a little star floats up out of the clasped hands and joins the sky
    const wu = seg(t, 2.3, 3.2); if (wu > 0 && wu < 1) { const h = at(x, Q, 'nh'); sparkle(p, h[0] + Math.sin(wu * 8) * 3, h[1] - 6 - wu * 70, 3 + Math.round(wu * 2), W, STARC[2], 0.7) }
    // the shower: sparkles falling, twinkling, and winking out where they land
    for (let i = 0; i < 26; i++) { const R = rng(30 + i), b = RAIN[0] + R.range(0, 1.1), u = (t - b) / 0.9; if (u < 0 || u > 1) continue; const sx = ax + R.range(-90, 90), sy = -140 + u * 140, tw = Math.floor(t * 12 + i) % 3; if (u < 0.92) sparkle(p, sx + Math.sin(u * 5 + i) * 4, sy, tw === 0 ? 3 : 2, W, STARC[i % 2 ? 2 : 3], 0.5); else { p.glow(sx, -1, 8, STARC[2], 0.6); p.px(sx - 1, -1, W); p.px(sx + 1, -1, W) } }
  },
}

const PAPER = ramp(['#5a1408', '#a02a10', '#e0561e', '#ff9a3a', '#ffd27a', '#fff4c0'])
// A paper sky lantern: wider at the top, a wire ring and a flame at the open bottom; lit 0..1 makes the paper glow.
function lantern(p, cx, by, s, lit, folded = 0) {
  const h = 16 * s * (1 - folded * 0.75), wt = 7 * s, wb = 5 * s, top = by - h
  if (lit > 0) p.glow(cx, by - h * 0.5, 30 * s, C('#ff9a3a'), 0.45 * lit)
  prop(p, cx - wt - 2, top - 3, wt * 2 + 4, h + 5, g => g.shade(cx - wt, top - 1, cx + wt, by, (qx, qy) => { const v = (qy - top) / h, half = lerp(wt, wb, v), u = (qx - cx) / half; if (Math.abs(u) > 1 || (qy < top + 1 && Math.abs(u) > 0.8)) return 0; const rib = Math.abs(((u + 1) * 2.5) % 1 - 0.5) < 0.12 ? -0.8 : 0; return s3(PAPER, 2.5 + lit * 1.6 - u * 1.1 + (lit > 0.3 ? 0.6 - v * 1.2 : -v * 0.6) + rib) }))
  p.rect(cx - wb, by, wb * 2, 1, C('#3a2a1a'))
  if (lit > 0) { p.disc(cx, by - 1.5 * s, 1.6 * s * lit, C('#ffb02c'), 1); p.px(cx, by - 2 * s, W); p.glow(cx, by - 2, 8 * s, C('#fff0a0'), 0.6 * lit) }
}
export const lanternRelease = {
  id: 'light/lantern-release', name: 'Lantern release', ...STAGE, duration: 5.4, scene: 'night',
  desc: 'Takes a paper lantern from a basket, opens it, lights the wick, and lifts it overhead until it floats free to join a sky full of drifting lanterns.',
  tags: ['lantern', 'night', 'festival', 'float', 'wish', 'light'],
  cast: { default: 'pirate', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, ax = -24, BK = 12, REL = 2.7, LS = 1.35
    // far lanterns rising across the sky; each laps exactly once a loop
    for (let i = 0; i < 8; i++) { const R = rng(i + 60), d = R.range(0.3, 0.55), u = ((t / x.D + R.next()) % 1), lx = -116 + i * 33 + R.range(-8, 8) + Math.sin(u * TAU * 2 + i) * 6, ly = 20 - u * 180; if (ly < -150 || ly > 4) continue; lantern(p, lx, ly, d, 0.6) }
    // basket of folded lanterns
    prop(p, BK - 13, -16, 26, 17, g => { g.shade(BK - 10, -10, BK + 10, -1, (qx, qy) => s3(WOODR, 3.2 - (qx - BK + 10) * 0.08 - (((qx | 0) + (qy | 0)) % 3 === 0 ? 1 : 0))); g.shade(BK - 11, -11, BK + 11, -10, () => WOODR[4]); for (let i = 0; i < 3; i++) g.shade(BK - 8 + i * 6, -15, BK - 4 + i * 6, -11, (qx, qy) => s3(PAPER, 3 - (qx - BK + 8 - i * 6) * 0.3)) })
    const PICK = { ...REST, crouch: 13, lean: 30, nh: [32, -10], fh: [27, -11], mouth: 'smile', look: [0.5, 0.6] }
    const HOLD = { ...REST, nh: [17, -36], fh: [13, -38], mouth: 'smile', look: [0.6, -0.2] }, UPH = { ...REST, nh: [13, -78], fh: [9, -80], lean: -6, eyes: 'happy', mouth: 'open', look: [0.3, -1] }
    const ps = track(t, [[0, PICK], [0.35, PICK], [0.75, HOLD], [1.25, HOLD], [1.45, { ...HOLD, nh: [18, -30], eyes: 'open', mouth: 'o' }], [1.75, { ...HOLD, nh: [18, -30], mouth: 'o' }], [1.95, { ...HOLD, eyes: 'happy' }],
      [2.5, UPH], [REL, UPH], [3.1, { ...REST, nh: [10, -48], fh: [8, -48], eyes: 'happy', look: [0.2, -1] }], [4.4, { ...REST, nh: [10, -48], fh: [8, -48], eyes: 'happy', look: [0.2, -1] }], [4.9, REST], [5.4, PICK]])
    const hold = (q) => { const a = at(x, q, 'nh'), b = at(x, q, 'fh'); return [(a[0] + b[0]) / 2 + 1, Math.min(a[1], b[1]) - 1] }
    const Q = { ...ps, x: ax, face: 1 }, hand = hold(Q), lit = sm(1.5, 1.8, t), folded = 1 - sm(0.8, 1.15, t)
    x.shadow(ax, 0, 13 * k)
    actor(x, p, Q)
    // held in front by the bottom ring, then released: it rises, sways and shrinks into the distance
    if (t > 0.3 && t < REL) lantern(p, hand[0], hand[1], LS, lit, folded)
    const ru = t - REL; if (ru > 0) { const h0 = hold({ ...UPH, x: ax, face: 1 }), ly = h0[1] - ru * 20 - ru * ru * 5, lx = h0[0] + Math.sin(ru * 1.8) * 8 + ru * 7; if (ly > -175) lantern(p, lx, ly, LS * (1 - Math.min(0.45, ru * 0.14)), 1) }
    // the match: a flare and sparks at the wick, then warm embers rising off the flame
    if (t > 1.45 && t < 1.8) { const u = seg(t, 1.45, 1.8), fx = hand[0], fy = hand[1] - 2; sparkle(p, fx, fy, 3 + Math.round((1 - u) * 3), W, C('#ffb02c'), 0.7); for (let i = 0; i < 4; i++) x.sw.add(P.SPARK, fx, fy, (i - 1.5) * 40, -60, u * 0.4, 0.4, 0, 1) }
    if (lit > 0 && t < REL) for (let i = 0; i < 3; i++) { const u = ((t * 0.8 + i / 3) % 1); p.px(hand[0] + Math.sin(u * 7 + i) * 4, hand[1] - 24 * LS - u * 16, C('#ffd27a')) }
  },
}

const RAINBOW = ['#e8302a', '#ff8a1e', '#ffe03a', '#4ac84a', '#2a9aff', '#4a4ad8', '#9a4ae0'].map(C)
const CRYSTAL = ramp(['#1a3a6a', '#2a6aaa', '#5ab0e8', '#a8e4ff', '#e8fbff', '#ffffff'])
// A cut crystal: six facets, each a flat tone, lit from the top-left.
function crystal(p, cx, cy, s) { const T = [cx, cy - 9 * s], B = [cx, cy + 7 * s], L = [cx - 5 * s, cy - 2 * s], R = [cx + 5 * s, cy - 2 * s], M = [cx + 1 * s, cy - 1 * s]; prop(p, cx - 7 * s, cy - 11 * s, 14 * s, 20 * s, g => { g.poly([T, L, M], CRYSTAL[4]); g.poly([T, M, R], CRYSTAL[3]); g.poly([L, B, M], CRYSTAL[2]); g.poly([M, B, R], CRYSTAL[1]) }); p.px(cx - 2 * s, cy - 5 * s, W) }
export const prismRainbow = {
  id: 'light/prism-rainbow', name: 'Prism rainbow', ...STAGE, duration: 4.8, scene: 'meadow',
  desc: 'Holds a crystal up into a sunbeam; the light splits into seven colours that bend into a rainbow arcing right across the meadow, sparkling where it lands, then fades back into the stone.',
  tags: ['rainbow', 'prism', 'crystal', 'light', 'refraction', 'colour'],
  cast: { default: 'elf-archer', rigs: HUMANOID },
  draw(p, t, x) {
    const k = x.k, ax = -76, END = [104, 0], LIFT = { ...REST, nh: [12, -74], fh: [-4, -46], lean: -6, look: [0.6, -0.8], eyes: 'open', mouth: 'o' }
    const ps = track(t, [[0, REST], [0.3, { ...REST, nh: [12, -40], look: [0.6, 0.2] }], [0.7, LIFT], [1.6, { ...LIFT, eyes: 'happy', mouth: 'open', look: [1, -0.2] }], [3.5, { ...LIFT, eyes: 'happy', mouth: 'open', look: [1, -0.2] }], [4.1, { ...REST, nh: [12, -40] }], [4.8, REST]])
    const Q = { ...ps, x: ax, face: 1 }, hn = at(x, Q, 'nh'), cr = [hn[0] + 1, hn[1] - 5], held = t > 0.25 && t < 4.4
    const beam = sm(0.75, 0.95, t) * (1 - sm(3.3, 3.6, t)), grow = ease.inOutSine(seg(t, 1.0, 1.9)), fade = ease.inOutSine(seg(t, 3.0, 3.7))
    // the arc from the crystal to the far meadow; point on band b at u
    // a true circular bow: centre below the floor, through the crystal and the far landing point; red outermost
    const x0 = cr[0] + 4, y0 = cr[1], CY = -20, CXc = (END[0] ** 2 + (END[1] - CY) ** 2 - x0 ** 2 - (y0 - CY) ** 2) / (2 * (END[0] - x0)), RR = Math.hypot(x0 - CXc, y0 - CY)
    const a0 = Math.atan2(y0 - CY, x0 - CXc), a1 = Math.atan2(END[1] - CY, END[0] - CXc) + TAU * (Math.atan2(END[1] - CY, END[0] - CXc) < a0 ? 1 : 0)
    const arc = (u, b) => { const a = lerp(a0, a1, u), r = RR + (3 - b) * 2; return [CXc + Math.cos(a) * r, CY + Math.sin(a) * r] }
    if (beam > 0) { const sx = -132, sy = -150; p.glowLine(sx, sy, cr[0], cr[1], 10 * beam, HOLY[2], 0.35 * beam); p.line(sx, sy, cr[0], cr[1], HOLY[1]); p.line(sx + 1, sy, cr[0] + 1, cr[1], HOLY[0]); p.line(sx + 2, sy, cr[0], cr[1] - 1, HOLY[2]) }
    if (grow > fade + 0.01) {
      const u0 = fade, u1 = grow, n = 90
      for (let b = 0; b < 7; b++) for (let i = 0; i < n; i++) { const ua = lerp(u0, u1, i / n), ub = lerp(u0, u1, (i + 1) / n), [x0, y0] = arc(ua, b), [x1, y1] = arc(ub, b); p.line(x0, y0, x1, y1, RAINBOW[b]); p.line(x0, y0 + 1, x1, y1 + 1, RAINBOW[b]) }
      for (let i = 0; i < 6; i++) { const u = lerp(u0, u1, (i + 0.5) / 6), [gx, gy] = arc(u, 3); p.glow(gx, gy, 18, W, 0.12) }
      // a glint racing along the bow, sparkles where it touches down
      const gu = lerp(u0, u1, (t * 0.8) % 1), [sx2, sy2] = arc(gu, 3); sparkle(p, sx2, sy2, 3, W, RAINBOW[2], 0.5)
      if (grow > 0.98 && fade < 0.98) for (let i = 0; i < 6; i++) { const R = rng(i + 5), a = (t * 1.3 + R.next()) % 1; sparkle(p, END[0] + R.range(-12, 12), -2 - a * 22, a < 0.5 ? 2 : 1, W, RAINBOW[i], 0.4) }
      const tip = arc(u1, 3); if (grow < 0.99) sparkle(p, tip[0], tip[1], 4, W, HOLY[2], 0.7)
    }
    x.shadow(ax, 0, 13 * k)
    actor(x, p, Q)
    if (held) { crystal(p, cr[0], cr[1], 1); if (beam > 0.3) { p.glow(cr[0], cr[1] - 2, 22, C('#c8f0ff'), 0.6 * beam); sparkle(p, cr[0], cr[1] - 3, 4, W, CRYSTAL[3], 0.5) } }
    if (t > 1.0 && t < 1.25) { const u = seg(t, 1.0, 1.25); p.ring(cr[0], cr[1], 4 + u * 20, 1, HOLY[u < 0.4 ? 0 : 2]) }
  },
}
