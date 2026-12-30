// Batch 5, part 3: transitions (slide push, sunrise fade, blinds) and light (disco ball, lighthouse).
// Whole shots are rendered offscreen and composited per pixel; props are lit from the top-left with the cast outline.
import { C, W, track, impact, dust, pop, sm, seg, ease, clamp, lerp, TAU, rng, sparkle } from './_fx.js'
import { Grid } from '../vendor/pixelfx/critters-lib.js'
import { mix, createFrame, painterFor } from '../vendor/pixelfx/index.js'
import { ramp, s3, block, limb, outlineFn, INK } from '../cast/kit.js'
import { drawCharacter, shadowUnder, joints, POSE } from '../cast/index.js'
import { SCENES } from '../scenes.js'
import { stride } from './movement.js'

const STAGE = { size: [256, 160], origin: [128, 140], fps: 30, loop: true }
const HUMANOID = ['S', 'M', 'L'], SM = ['S', 'M']
const REST = { nf: [7, 0], ff: [-7, 0], nh: [8, -38], fh: [-6, -40], lean: 0, crouch: 0, tilt: 0, lift: 0, eyes: 'open', mouth: 'smile', look: [0.4, 0] }
const WOOD = ramp(['#22120a', '#42240f', '#64381a', '#8a5226', '#b07434', '#d49a52'])
const IRON = ramp(['#121018', '#22202c', '#363442', '#52505f', '#767688', '#a6a8b8'])
const GOLD = ramp(['#5a2a10', '#a8601a', '#e8a01a', '#ffd23a', '#fff0a0', '#ffffff'])
const STONE = ramp(['#1e1a28', '#3a3648', '#5a566c', '#868298', '#b8b4c8'])
const VELVET = ramp(['#12040a', '#2a0a16', '#4a1224', '#6e1c34', '#962c48', '#c04a60'])
const LEAF = ramp(['#143a14', '#1e5a1e', '#2e7a26', '#4a9a32', '#7ac04a'])
const PARTY = ['#ff4d8d', '#ffd23f', '#3ec1ff', '#7ae05a', '#c77dff', '#ff9f40'].map(C)
const SOFTOL = mix(INK, C('#6a5a7a'), 0.45), BLACK = C('#07060c')
const hash = (a, b = 0, c = 0) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }

// ---------- helpers
// Secondary-motion clock for the cast (tails, capes) that repeats with the loop, and loop-safe breaths.
const lt = x => 8 * Math.sin((TAU * x.t) / x.D)
const breath = (t, D) => Math.sin(t * TAU * Math.max(1, Math.round(6 * D / TAU)) / D)
// World position of a joint of the cast in a pose; a world point back into pose units for a hand.
function at(x, pose, key = 'head') { const Q = { ...POSE, ...pose }, q = joints(x.spec, Q)[key]; return [Q.x + (Q.face < 0 ? -1 : 1) * q[0], Q.y - Q.lift + q[1]] }
const toPose = (x, ps, w) => [((w[0] - ps.x) * (ps.face < 0 ? -1 : 1)) / x.k, (w[1] + (ps.lift ?? 0)) / x.k - (ps.crouch ?? 0) * 0.3]
// The cast without its own weapon (hands are busy with this piece's props).
function actor(x, p, pose) { const spec = { ...x.spec, weapon: null }; if (spec.id === 'frog-knight') spec.back = null; drawCharacter(p, spec, { t: lt(x), ...pose }) }
// Blend two poses by w (numbers and [x, y] pairs).
function blend(a, b, w) { const o = { ...a }; for (const k in b) { const u = a[k] ?? b[k], v = b[k]; o[k] = typeof v === 'number' ? lerp(u, v, w) : Array.isArray(v) ? [lerp(u[0], v[0], w), lerp(u[1], v[1], w)] : w < 0.5 ? u : v } return o }
// A prop drawn into a grid, wrapped in the cast's per-side outline.
function prop(p, x0, y0, w, h, fn) { const g = new Grid(Math.floor(x0), Math.floor(y0), Math.ceil(w), Math.ceil(h)); fn(g); g.outline(outlineFn(SOFTOL)); g.draw(p) }
// A whole shot (scene + extra props) rendered into its own offscreen frame, cached per key.
const FR = new Map()
// The meadow leaves a gap between its sky bands and the far ridge: shots fill it with the horizon colour.
const HORIZON = { meadow: C('#c4e4f8') }
function shot(key, piece, scene, t, D, extra) {
  let f = FR.get(key); if (!f) FR.set(key, (f = createFrame(...piece.size)))
  const q = painterFor(f); f.color.fill(HORIZON[scene] ?? 0); f.light.fill(0); q.place(...piece.origin)
  SCENES[scene](q, piece.size[0] + 8, 144, t, D); extra?.(q); return f
}
// Walk every pixel of p's frame with its local coordinates.
function pixels(p, fn) { const f = p.frame, w = f.w; for (let i = 0; i < f.color.length; i++) fn(i, (i % w) - p.tx + 0.5, ((i / w) | 0) - p.ty + 0.5, f) }
// Per-channel blend of two light words.
const lmix = (a, b, u) => { let o = 0; for (const s of [0, 8, 16]) o |= Math.round(((a >>> s) & 255) * (1 - u) + ((b >>> s) & 255) * u) << s; return (o | 0xff000000) >>> 0 }
// A leafy tree at (x, base); and a street lamp on a post with its warm light.
function tree(p, x, base, s = 1) { prop(p, x - 28 * s, base - 98 * s, 56 * s, 99 * s, g => { limb(g, [x, base], [x - 2 * s, base - 50 * s], 5 * s, 3.5 * s, WOOD); for (const [dx, dy, r] of [[0, -64, 20], [-14, -54, 12], [14, -54, 12], [0, -82, 12]]) block(g, x + dx * s, base + dy * s, r * s, r * 0.8 * s, 2, (u, v, d) => s3(LEAF, 4.2 - u * 0.9 - v * 1.4 - d * 0.8)) }) }
function lamp(p, x, base, on = 1) {
  prop(p, x - 7, base - 70, 14, 71, g => { g.shade(x - 1.5, base - 62, x + 1.5, base - 1, (qx) => s3(IRON, 4 - (qx - x + 1.5) * 0.9)); g.shade(x - 4, base - 4, x + 4, base - 1, (qx) => s3(IRON, 3.6 - (qx - x + 4) * 0.3)); g.shade(x - 5, base - 69, x + 5, base - 66, (qx) => s3(IRON, 4 - (qx - x + 5) * 0.3)) })
  p.rect(x - 3, base - 65, 7, 6, C('#ffe08a')); p.rect(x - 2, base - 64, 3, 3, W); p.rect(x - 4, base - 59, 9, 1, IRON[1])
  p.glow(x, base - 62, 46, C('#ffb040'), 0.5 * on); p.glow(x, base - 62, 10, C('#fff0c0'), 0.7 * on); p.glow(x, base - 2, 26, C('#ffb040'), 0.22 * on)
}

// ---------- transitions
// Theatre masking: velvet wings with gold trim on both sides, and the swagged valance on top.
function theatre(p) {
  for (const side of [-1, 1]) for (let q = 0; q < 36; q++) {
    const x = side < 0 ? -97 - q : 97 + q, ph = (q / 7) * TAU
    for (let y = -140; y < 0; y++) p.px(x, y, q < 2 ? GOLD[q ? 2 : 4] : s3(VELVET, 2.6 + 1.4 * Math.cos(ph + (side < 0 ? 0.9 : -0.9)) - (y + 140) / 120 - (q === 2 ? 1.5 : 0)))
  }
  for (let x0 = -132; x0 < 132; x0++) { const sw = Math.abs(Math.sin(((x0 + 132) / 44) * Math.PI)), hy = -135 + Math.round(sw * 5); for (let y = -142; y <= hy; y++) p.px(x0, y, s3(VELVET, 4 - (y + 142) / 4 + sw)); p.px(x0, hy + 1, GOLD[x0 % 2 ? 3 : 2]); if (x0 % 3 === 0) p.px(x0, hy + 2, GOLD[1]) }
}
// Stage deck: planks with a lit lip, footlights in their cups.
function deck(p) {
  for (let y = 0; y < 21; y++) p.rect(-132, y, 264, 1, y === 0 ? WOOD[5] : y === 1 ? WOOD[4] : s3(WOOD, 3.6 - y * 0.12))
  for (let y = 2; y < 21; y++) for (let x0 = -132; x0 < 140; x0 += 26) p.px(x0 + Math.round((x0 / 132) * y * 0.8), y, WOOD[1])
  for (let i = 0; i < 5; i++) { const fx = -104 + i * 52; prop(p, fx - 7, 11, 15, 7, g => block(g, fx, 14.5, 6, 2.6, 2, (u, v) => s3(IRON, 3.4 - u * 0.8 - v * 1.2))); p.rect(fx - 3, 11, 7, 1, C('#fff0a0')); p.glow(fx, 8, 26, C('#ffd890'), 0.35) }
}
// The sliding flat's edge: a timber stile with a brass grip, its roller running on the top rail.
function stile(p, s, hy) {
  prop(p, s - 6, -133, 12, 134, g => {
    g.shade(s - 3, -129, s + 3, -1, (qx, qy) => s3(WOOD, 4.3 - (qx - s + 3) * 0.6 - (Math.floor(qy) % 29 === 0 ? 1.2 : 0)))
    g.shade(s - 5, hy - 6, s - 4, hy + 6, (qx, qy) => s3(GOLD, Math.abs(qy - hy) > 5 ? 1.6 : 3.2 - (qy - hy) * 0.1))
  })
  const a = s / 3; p.circle(s, -132, 3, IRON[1]); p.circle(s, -132, 2, IRON[3]); p.line(s - Math.cos(a) * 2, -132 - Math.sin(a) * 2, s + Math.cos(a) * 2, -132 + Math.sin(a) * 2, IRON[5]); p.px(s - 1, -133, IRON[5])
}
export const slidePush = {
  id: 'transitions/slide-push', name: 'Slide push', ...STAGE, duration: 8, scene: 'void',
  desc: 'On a little theatre stage the hero leans into the edge of the painted meadow flat and shoves it sideways into the wings, revealing the night flat behind; then walks back and does it again to bring the day round.',
  tags: ['push', 'slide', 'panel', 'wipe', 'theatre', 'transition', 'scene', 'day-night'],
  cast: { default: 'brawler', rigs: SM },
  shake: t => { const u = t % 4; return u > 2.8 && u < 2.86 ? 1 : 0 },
  draw(p, t, x) {
    const D = this.duration, H = D / 2, u = t % H, k = x.k
    const A = shot('push-a', this, 'meadow', t, D, q => { tree(q, 58, 0); for (let i = 0; i < 5; i++) { const fx = -50 + i * 13; q.line(fx, 0, fx, -5 - (i % 2) * 2, LEAF[2]); q.circle(fx, -6 - (i % 2) * 2, 2, PARTY[i]); q.px(fx, -6 - (i % 2) * 2, C('#fff6c0')) } })
    const B = shot('push-b', this, 'night', t, D, q => { lamp(q, 46, 0); lamp(q, -46, 0, 0.8) })
    const cur = t < H ? A : B, nxt = t < H ? B : A
    // the stile: rests at the left wing, creeps under the strain, rolls with the walk, then flies off on the shove
    const s = u < 0.6 ? -92 : u < 0.95 ? -92 + 4 * ease.inQuad(seg(u, 0.6, 0.95)) : u < 2.0 ? (v => -88 + 108 * (0.45 * v * v + 0.55 * v))(seg(u, 0.95, 2.0)) : u < 2.15 ? 20 + 14 * ease.outQuad(seg(u, 2.0, 2.15)) : lerp(34, 150, ease.outQuad(seg(u, 2.15, 2.8)))
    const off = Math.round(s + 92)
    pixels(p, (i, lx, ly, f) => {
      if (ly > 0) return
      if (ly < -130 || lx < -96 || lx > 96) { f.color[i] = BLACK; f.light[i] = 0; return }
      if (lx > s + 3) { f.color[i] = cur.color[i - off]; f.light[i] = cur.light[i - off]; return }
      const dk = lx > s - 9 ? 0.5 : 0
      f.color[i] = dk ? mix(nxt.color[i], INK, dk) : nxt.color[i]; f.light[i] = dk ? 0 : nxt.light[i]
    })
    p.rect(-96, -131, 192, 2, IRON[2]); p.rect(-96, -131, 192, 1, IRON[4])
    if (s > -84) stile(p, -92, -36 * k)
    if (s < 100) stile(p, s, -36 * k)
    theatre(p); deck(p)
    // the hero
    const X0 = -92 - 16 * k, walkPh = cx => (cx - X0) / (31 * k)
    let cx = X0, face = 1, ps
    const grip = sm(0.25, 0.5, u) * (1 - sm(2.13, 2.19, u))
    if (u < 2.0) {
      cx = u < 0.6 ? X0 : s - 16 * k + (u < 0.95 ? Math.sin(u * 90) * 0.4 : 0)
      const strain = sm(0.55, 0.8, u), walking = u > 0.95
      ps = { ...REST, crouch: breath(t, D) * 0.5 + sm(0.35, 0.55, u) * 5 * (1 - strain) + strain * 7, lean: -5 * sm(0.35, 0.55, u) * (1 - strain) + strain * 26, mouth: strain > 0.5 ? 'grit' : 'smile', eyes: strain > 0.5 && !walking ? 'angry' : 'open', look: [1, 0], nf: [10 * strain + 7 * (1 - strain), 0], ff: [-14 * strain - 7 * (1 - strain), 0] }
      if (walking) { const st = stride(walkPh(cx), false); ps.nf = [st.nf[0] + 4, st.nf[1]]; ps.ff = [st.ff[0] - 6, st.ff[1]]; ps.crouch += st.crouch }
    } else if (u < 2.6) {
      const v = seg(u, 2.0, 2.3), r = sm(2.25, 2.6, u)
      cx = 20 - 16 * k + 7 * ease.outCubic(v)
      ps = { ...REST, lean: lerp(32, 2, r), crouch: lerp(7, 0, r), nh: [lerp(32, 8, r), lerp(-44, -38, r)], fh: [lerp(29, -6, r), lerp(-49, -40, r)], nf: [lerp(15, 7, r), 0], ff: [lerp(-17, -7, r), 0], mouth: r < 0.5 ? 'grit' : 'smile', eyes: r < 0.5 ? 'angry' : 'open', look: [1, 0] }
    } else if (u < 2.95) {
      cx = 28 - 16 * k; const c = Math.sin(seg(u, 2.6, 2.95) * Math.PI)
      ps = { ...REST, lift: c * 7, nh: [lerp(8, 18, c), lerp(-38, -88, c)], fh: [lerp(-6, -16, c), lerp(-40, -86, c)], eyes: 'happy', mouth: 'open', look: [0.2, -1] }
    } else if (u < 3.85) {
      cx = lerp(28 - 16 * k, X0, seg(u, 2.95, 3.85)); face = -1
      ps = { ...REST, ...stride(walkPh(cx) * 1.0, false), mouth: 'smile', look: [0.6, 0] }
    } else ps = { ...REST, crouch: breath(t, D) * 0.5 }
    ps = { ...ps, x: cx, face }
    if (grip > 0) { const a = toPose(x, ps, [s - 3, -36 * k]), b = toPose(x, ps, [s - 4, -44 * k]); ps.nh = [lerp(ps.nh[0], a[0], grip), lerp(ps.nh[1], a[1], grip)]; ps.fh = [lerp(ps.fh[0], b[0], grip), lerp(ps.fh[1], b[1], grip)] }
    // dust from the stile's foot as it rolls, a trail as it flies, a puff from the wing when it slams home
    for (let i = 0; i < 6; i++) { const a0 = 1.0 + i * 0.17; dust(p, lerp(-88, 20, (a0 - 0.95) / 1.05), 0, u - a0, { n: 3, dir: -1, size: 0.6, seed: 10 + i }) }
    for (let i = 0; i < 4; i++) { const a0 = 2.17 + i * 0.1; dust(p, lerp(34, 150, ease.outQuad(seg(a0, 2.15, 2.8))), 0, u - a0, { n: 3, dir: -1, size: 0.8, seed: 20 + i }) }
    dust(p, 98, -2, u - 2.8, { n: 8, dir: -1, seed: 4 }); pop(p, 'THUD', 78, -60, u - 2.8, C('#ffe0a0'))
    x.shadow(cx, 0, 13 * k, ps.lift)
    actor(x, p, ps)
  },
}

// Sunrise sky tint by height: violet up high, coral in the middle, gold at the horizon.
const DAWN = ['#5a3a8a', '#b04a7a', '#ff7a5a', '#ffb45a', '#ffe08a'].map(C)
const dawnAt = y => { const v = clamp((y + 140) / 118) * (DAWN.length - 1), i = Math.min(DAWN.length - 2, Math.floor(v)); return mix(DAWN[i], DAWN[i + 1], v - i) }
const CANVAS = ramp(['#2a1e14', '#5a4430', '#8a6e4a', '#b89a6a', '#e0c898'])
export const sunriseFade = {
  id: 'transitions/sunrise-fade', name: 'Sunrise fade', ...STAGE, duration: 7.2, scene: 'void',
  desc: 'Asleep on a log by the tent under the stars; the sky warms, the sun crests the hill in a bright flash and night melts into day while the hero wakes and gives a huge stretch; at dusk they yawn and doze off again.',
  tags: ['sunrise', 'dawn', 'day-night', 'fade', 'flash', 'stretch', 'wake', 'camp', 'transition'],
  cast: { default: 'cat', rigs: HUMANOID },
  draw(p, t, x) {
    const D = this.duration, k = x.k
    const N = shot('sun-n', this, 'night', t, D), M = shot('sun-d', this, 'meadow', t, D)
    const day = sm(1.8, 3.0, t) * (1 - sm(5.3, 6.5, t)), warm = clamp(Math.exp(-(((t - 2.3) / 0.6) ** 2)) + Math.exp(-(((t - 5.9) / 0.6) ** 2)))
    pixels(p, (i, lx, ly, f) => { const c = mix(N.color[i], M.color[i], day); f.color[i] = warm > 0.01 ? mix(c, dawnAt(ly), warm * (ly < -24 ? 0.55 : 0.25)) : c; f.light[i] = lmix(N.light[i], M.light[i], day) })
    // the sun: rises from behind the hill, flashes as it crests, sinks again at dusk
    const SX = 84, up = ease.outCubic(seg(t, 1.8, 4.0)), down = ease.inCubic(seg(t, 5.2, 6.6)), sy = -14 - 86 * (up - down), hot = clamp((-sy - 14) / 60)
    if (sy < -16) { p.glow(SX, sy, 70, C('#ffb45a'), 0.5 * clamp((-sy - 16) / 10)); p.circle(SX, sy, 12, mix(C('#ff6a2a'), C('#ffd86a'), hot)); p.circle(SX - 0.5, sy - 0.5, 10.5, mix(C('#ff9a4a'), C('#fff0b0'), hot)); p.circle(SX - 1.5, sy - 1.5, 7, mix(C('#ffc070'), C('#fffbe8'), hot)); p.circle(SX - 4, sy - 4, 2, W) }
    // the near hill the sun climbs out of, its grass waking up with the light
    const lit = 0.25 + 0.75 * day
    prop(p, 24, -34, 110, 35, g => g.shade(26, -32, 132, -1, (qx, qy) => { const top = -30 + ((qx - 90) / 46) ** 2 * 24; if (qy < top) return 0; return mix(C('#0e1e2a'), s3(LEAF, 4.4 - (qy - top) * 0.25 - (qx - 26) / 90 - (hash(qx | 0, qy | 0) > 0.85 ? 1 : 0)), lit) }))
    for (let i = 0; i < 7; i++) { const fx = 40 + i * 13, fy = -29 + ((fx - 90) / 46) ** 2 * 24; p.line(fx, fy, fx + 1, fy - 3, mix(C('#1a3a3a'), LEAF[4], lit)) }
    // the flash as the sun crests: rays, a white wash over everything, rim light on the hill
    const fl = Math.exp(-(((t - 2.35) / 0.2) ** 2))
    if (fl > 0.02) { p.glow(SX, -30, 240, C('#fff0c0'), 0.95 * fl); for (let r = 0; r < 12; r++) { const a = -Math.PI + (r / 11) * Math.PI, L = 60 + (r % 2) * 50; p.glowLine(SX, -30, SX + Math.cos(a) * L, -30 + Math.sin(a) * L, 5, C('#fff6d0'), 0.5 * fl) } sparkle(p, SX, -30, 6 + Math.round(fl * 6), W, C('#ffe08a'), fl) }
    if (warm > 0.05) for (let qx = 30; qx < 132; qx += 1) p.light(qx, -30 + ((qx - 90) / 46) ** 2 * 24, C('#ffb45a'), 0.6 * warm)
    // camp: a canvas tent, a ring of stones round the embers, the log seat
    const TX = -92
    prop(p, TX - 30, -42, 60, 43, g => { g.poly([[TX - 28, -1], [TX, -40], [TX + 28, -1]], (qx, qy) => s3(CANVAS, qx < TX ? 3.6 - (qy + 40) / 30 : 2.2 - (qy + 40) / 40)); g.poly([[TX - 7, -1], [TX, -22], [TX + 7, -1]], () => C('#1a120c')) })
    p.line(TX, -40, TX, -46, WOOD[2]); p.px(TX, -47, C('#d84a3a'))
    const FX = 4
    for (let i = 0; i < 7; i++) { const a = Math.PI + (i / 6) * Math.PI, rx = FX + Math.cos(a) * 11, ry = -2 + Math.sin(a) * 2.5; prop(p, rx - 4, ry - 4, 8, 7, g => block(g, rx, ry, 3, 2.4, 2, (u, v) => s3(STONE, 3.6 - u - v * 1.2))) }
    prop(p, FX - 9, -6, 18, 6, g => { limb(g, [FX - 7, -2], [FX + 6, -4], 1.6, 1.6, WOOD); limb(g, [FX - 6, -4], [FX + 7, -2], 1.6, 1.6, WOOD) })
    const emb = 0.6 + 0.4 * Math.sin((TAU * 9 * t) / D)
    for (let i = 0; i < 5; i++) p.px(FX - 4 + i * 2, -3 - (i % 2), i % 2 ? C('#ffb02c') : C('#ff5a1e'))
    p.glow(FX, -4, 22, C('#ff8a2a'), 0.4 * emb * (1 - day * 0.7))
    for (let i = 0; i < 3; i++) { const v = ((t / D) * 5 + i / 3) % 1; p.disc(FX + Math.sin(v * 7 + i) * 3 + v * 6, -6 - v * 34, 1.5 + v * 3, C(v < 0.5 ? '#8a8494' : '#5e5868'), 0.7 * (1 - v)) }
    const LGX = -26, LY = -7
    prop(p, LGX - 20, LY - 8, 41, 16, g => { limb(g, [LGX - 16, LY], [LGX + 15, LY], 6.5, 6.5, WOOD); g.ellipse(LGX + 16, LY, 3, 6.5, (nx, ny) => s3(GOLD, 2.6 - Math.hypot(nx, ny) * 1.4)) })
    // the hero: asleep → jolt awake → stand → big stretch → content → yawn → sit → doze
    const S = x.spec.skel, seat = 14, sitC = S.hip - seat / k, cx = LGX - 4
    const SLEEP = { ...REST, crouch: sitC, lean: 18, tilt: 20, nf: [16, 0], ff: [10, 0], nh: [15, -seat - 4], fh: [7, -seat - 5], eyes: 'closed', mouth: 'o', look: [0.4, 0.4] }
    const SIT = { ...SLEEP, lean: 4, tilt: 0, eyes: 'open', mouth: 'o', look: [1, -0.5] }
    const STRETCH = { ...REST, nh: [6, -84], fh: [-4, -86], lean: -8, tilt: -6, lift: 3, nf: [5, -2], ff: [-5, -2], eyes: 'closed', mouth: 'o', look: [0, -1] }
    const HAPPY = { ...REST, nh: [10, -28], fh: [-10, -28], eyes: 'happy', mouth: 'smile', look: [1, -0.4] }
    const YAWN = { ...REST, nh: [13, -54], fh: [-6, -40], tilt: -10, lean: -4, eyes: 'closed', mouth: 'o', look: [0.4, -0.4] }
    let ps = track(t, [[0, SLEEP], [2.6, SLEEP], [2.75, SIT], [2.95, SIT], [3.1, { ...SIT, crouch: sitC * 0.7, lean: 20 }], [3.4, REST], [3.55, { ...REST, crouch: 3 }], [3.9, STRETCH], [4.3, STRETCH], [4.55, { ...REST, eyes: 'happy' }], [4.8, HAPPY], [5.4, HAPPY], [5.7, YAWN], [6.0, YAWN], [6.15, REST], [6.5, { ...SIT, eyes: 'open', lid: 0.5, look: [0.4, 0] }], [6.8, SLEEP], [D, SLEEP]])
    const sleeping = 1 - sm(2.55, 2.65, t) + sm(6.7, 6.85, t), br = breath(t, D)
    ps = { ...ps, x: cx, face: 1, crouch: ps.crouch + br * 0.6 * sleeping, lean: ps.lean + br * 2 * sleeping, tilt: ps.tilt + (t > 3.9 && t < 4.3 ? Math.sin(seg(t, 3.9, 4.3) * Math.PI) * 8 : 0) }
    if (t > 2.6 && t < 2.75) ps.lift = Math.sin(seg(t, 2.6, 2.75) * Math.PI) * 3
    x.shadow(cx + 6, 0, 16 * k)
    actor(x, p, ps)
    const [hx, hy] = at(x, ps)
    for (let i = 0; i < 3; i++) { const v = ((t / D) * 4 + i / 3) % 1, a = clamp(sleeping) * (1 - sm(0.75, 1, v)); if (a > 0.05) p.text('z', hx + 6 + v * 22 + Math.sin(v * 8) * 3, hy - 14 - v * 36, C(v < 0.5 ? '#eaf2ff' : '#9ab0e0'), { scale: 1 + Math.round(v * 1.5), outline: C('#2a2a5a'), a }) }
    pop(p, '!', hx - 2, hy - 18, t - 2.62, C('#ffe066'))
    if (t > 3.95 && t < 4.3) for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + (i - 1) * 0.6; p.line(hx + Math.cos(a) * 14, hy + Math.sin(a) * 14 - 16, hx + Math.cos(a) * 19, hy + Math.sin(a) * 19 - 16, W) }
  },
}

// Venetian blind: headrail, n aluminium slats spread from the top down to the bottom rail at yb, tilted 0 (edge-on) .. 1 (shut).
const ALU = ramp(['#262a36', '#545c6e', '#8a92a4', '#b8c0cc', '#dde2ea', '#ffffff'])
function blind(p, yb, tilt, scene) {
  const top = -134, n = 17, gap = (yb - top) / n
  for (const lx of [-92, -30, 30, 92]) p.line(lx, top, lx, yb, C('#cfc6b4'))
  for (let i = 0; i < n; i++) {
    const y1 = Math.round(top + (i + 1) * gap), h = Math.max(1, Math.round(Math.max(gap, 0.8) * (0.16 + 0.9 * tilt) + (gap > 3 ? 0.4 : 0)))
    for (let r = 0; r < h; r++) { const y = y1 - h + r; for (let xx = -132; xx < 132; xx += 1) { const v = (h < 3 ? (r ? 2.2 : 3.4) : r === 0 ? 4.6 : r === h - 1 ? 1.4 : 3.6 - r / h) + (xx < -126 ? 0.6 : 0); p.px(xx, y, s3(ALU, v + (h > 3 && r === 1 ? 0.6 : 0))) } }
    if (h > 2) for (const lx of [-92, -30, 30, 92]) p.px(lx, y1 - Math.ceil(h / 2), ALU[1])
  }
  // light leaking through the gaps from a bright scene
  if (tilt > 0.1 && tilt < 0.9 && scene) for (let i = 0; i < n; i++) { const y = top + (i + 1) * gap + 1; p.glowLine(-128, y, 128, y, 3, C('#fff0c8'), 0.12 * (1 - tilt) * Math.min(1, gap / 6)) }
  prop(p, -133, yb - 1, 266, 6, g => g.shade(-133, yb, 132, yb + 3, (qx, qy) => s3(ALU, 4.2 - (qy - yb) * 0.8)))
  prop(p, -133, -142, 266, 10, g => g.shade(-133, -141, 132, -134, (qx, qy) => s3(ALU, 4.4 - (qy + 141) * 0.4)))
}
export const blinds = {
  id: 'transitions/blinds', name: 'Venetian blinds', ...STAGE, duration: 8, scene: 'void',
  desc: 'Feeds the cord up so the venetian blind drops over the sunny plaza, twists the wand to snap the slats shut, twists them open on a seaside sunset, hauls the blind up hand over hand and turns to enjoy the view; then back again.',
  tags: ['blinds', 'venetian', 'slats', 'wipe', 'window', 'transition', 'scene'],
  cast: { default: 'fox-courier', rigs: HUMANOID },
  draw(p, t, x) {
    const D = this.duration, H = D / 2, u = t % H, k = x.k, second = t >= H
    const A = shot('bl-a', this, 'plaza', t, D, q => tree(q, -96, 0, 0.8)), B = shot('bl-b', this, 'sea', t, D, q => { prop(q, -118, -18, 60, 20, g => block(g, -88, -6, 28, 10, 2, (a, b) => s3(ramp(['#5a4a2a', '#8a7444', '#c0a46a', '#e8d098', '#fff0c8']), 3.6 - a - b * 1.2))); prop(q, -100, -60, 20, 50, g => { limb(g, [-92, -12], [-88, -52], 2.4, 1.6, WOOD); for (let i = 0; i < 5; i++) { const a = -2.6 + i * 0.6; limb(g, [-88, -52], [-88 + Math.cos(a) * 16, -52 + Math.sin(a) * 9 + 4], 2.2, 0.8, LEAF) } }) })
    const swap = u > 1.97 ? !second : second, src = swap ? B : A
    pixels(p, (i, lx, ly, f) => { f.color[i] = src.color[i]; f.light[i] = src.light[i] })
    // blind state: drops, shuts, opens on the new view, rises
    const yb = lerp(-122, 21, ease.inOutCubic(seg(u, 0.3, 1.3))) - 143 * ease.inOutCubic(seg(u, 2.6, 3.4))
    const tilt = 0.12 + 0.88 * ease.inOutCubic(seg(u, 1.5, 1.85)) * (1 - ease.inOutCubic(seg(u, 2.1, 2.45)))
    blind(p, yb, tilt, true)
    // the cord and the wand on the right, the tassel riding up as the blind drops
    const CX = 100, WX = 92, tas = -28 - 0.28 * (yb + 122)
    const ax = CX - 17 * k
    const feed = seg(u, 0.3, 1.3), haul = seg(u, 2.6, 3.4), onWand = sm(1.3, 1.5, u) * (1 - sm(2.45, 2.6, u)), tw = (u > 1.5 && u < 1.85) || (u > 2.1 && u < 2.45) ? Math.sin(u * 40) : 0
    // hand over hand: each hand slides along the cord, then lets go and swaps
    const hand = (ph, dir) => { const v = (ph % 1 + 1) % 1, w = v < 0.7 ? v / 0.7 : 1 - (v - 0.7) / 0.3; return lerp(dir > 0 ? -84 : -46, dir > 0 ? -46 : -84, w) * k }
    let nhY = -40 * k, fhY = -40 * k, onCord = 0
    if (u > 0.2 && u < 1.4) { onCord = sm(0.15, 0.3, u) * (1 - sm(1.3, 1.4, u)); nhY = hand(feed * 2.5, -1); fhY = hand(feed * 2.5 + 0.5, -1) }
    if (u > 2.5 && u < 3.5) { onCord = sm(2.5, 2.6, u) * (1 - sm(3.4, 3.5, u)); nhY = hand(haul * 2.5, 1); fhY = hand(haul * 2.5 + 0.5, 1) }
    const view = sm(3.45, 3.6, u) * (1 - sm(3.85, 3.97, u)), hop = Math.max(0, Math.sin(seg(u, 3.5, 3.75) * Math.PI)) * 6
    let ps = { ...REST, x: ax, face: view > 0.5 ? -1 : 1, lift: hop, crouch: breath(t, D) * 0.5, look: [0.5, -0.6], mouth: 'smile' }
    if (view > 0) ps = blend(ps, { nh: [12, -76], fh: [-8, -42], eyes: 'happy', mouth: 'open', look: [1, -0.2] }, view)
    if (onCord > 0) { const a = toPose(x, ps, [CX - 1, nhY]), b = toPose(x, ps, [CX - 1, fhY]); ps.nh = [lerp(ps.nh[0], a[0], onCord), lerp(ps.nh[1], a[1], onCord)]; ps.fh = [lerp(ps.fh[0], b[0], onCord), lerp(ps.fh[1], b[1], onCord)]; ps.lean = 4 }
    if (onWand > 0) { const a = toPose(x, ps, [WX + tw, -78 * k]); ps.nh = [lerp(ps.nh[0], a[0], onWand), lerp(ps.nh[1], a[1], onWand)]; ps.look = [0.6, -1] }
    // wand: a clear rod with a glint that turns with the twist
    p.line(WX, -134, WX, -70, C('#a8d0e0')); p.line(WX + 1, -134, WX + 1, -70, C('#6a8aa0')); p.px(WX, -100 + Math.round(tw * 3), W); p.px(WX, -86 - Math.round(tw * 3), W)
    p.line(CX, -134, CX, tas, C('#e8dcc0')); p.line(CX + 1, -134, CX + 1, tas, C('#9a8a6a'))
    prop(p, CX - 4, tas - 1, 9, 8, g => block(g, CX + 0.5, tas + 3, 2.6, 3.4, 2, (a, b) => s3(WOOD, 4.6 - a - b * 1.2)))
    x.shadow(ax, 0, 13 * k, hop)
    actor(x, p, ps)
    if (u > 1.84 && u < 1.95) { p.text('CLAK', CX - 52, -96, C('#ffe0a0'), { outline: INK }) }
  },
}

// ---------- light
const MIRROR = ramp(['#141826', '#343c52', '#5e6882', '#929cb6', '#c8d0e4', '#ffffff'])
// The mirror ball: a sphere of square facets turning with spin, shaded from the top-left, some catching the light.
function discoBall(p, bx, by, r, spin, on, t) {
  p.circle(bx, by, r + 1, INK)
  p.shade(bx - r, by - r, bx + r, by + r, (qx, qy) => {
    const nx = (qx - bx) / r, ny = (qy - by) / r, d = nx * nx + ny * ny; if (d > 1) return 0
    const nz = Math.sqrt(1 - d), la = Math.asin(ny) / 0.3 + 6, lo = ((Math.atan2(nx, nz) + spin) / (TAU / 18)) % 18 + 18, fi = Math.floor(la), fj = Math.floor(lo) % 18
    if (la - fi < 0.16 || lo - Math.floor(lo) < 0.16) return MIRROR[nz > 0.4 ? 1 : 0]
    const shade = 2.8 - nx * 1.1 - ny * 1.4 + nz * 0.4 - d * 0.8 + (hash(fi, fj) - 0.5)
    const glint = on > 0.3 && hash(fi, fj, Math.floor(t * 8)) > 0.9 && nz > 0.3
    return glint ? (hash(fj, fi) > 0.5 ? W : PARTY[(fi + fj) % 6]) : s3(MIRROR, shade)
  })
  p.px(bx - r * 0.45, by - r * 0.5, W); p.glow(bx, by, r * 2.6, C('#c8d8ff'), 0.35 * on)
}
// A music note: ink-outlined head and stem with a flag.
function note(p, nx, ny, c) { p.rect(nx - 2, ny - 1, 5, 4, INK); p.rect(nx + 1, ny - 8, 3, 9, INK); p.rect(nx - 1, ny, 3, 2, c); p.rect(nx + 2, ny - 7, 1, 8, c); p.rect(nx + 3, ny - 7, 2, 1, c); p.px(nx - 1, ny, W) }
// A speaker cabinet with its cone pumping on the beat.
function speaker(p, x0, pump) {
  prop(p, x0 - 13, -50, 26, 51, g => { g.shade(x0 - 11, -48, x0 + 11, -1, (qx, qy) => s3(WOOD, 2.6 - (qx - x0 + 11) * 0.06 - (qy < -46 ? -1 : 0))); for (const [cy, r] of [[-35, 4], [-15, 7 + pump]]) g.ellipse(x0, cy, r, r, (nx, ny) => s3(IRON, Math.hypot(nx, ny) > 0.75 ? 3.4 - nx - ny : 1.6 - nx * 0.6 - ny * 0.8)) })
  p.px(x0 - 2, -17, IRON[5])
}
export const discoBallPiece = {
  id: 'light/disco-ball', name: 'Disco ball', ...STAGE, duration: 6.4, scene: 'tower',
  desc: 'Claps once in the dark club: the mirror ball drops on its chain, bounces, the spotlight hits it and a storm of light spots sweeps the walls and floor while the hero busts out disco points and spins on the glowing tiles; then the ball rises away.',
  tags: ['disco', 'mirror-ball', 'dance', 'party', 'club', 'lights', 'spotlight'],
  cast: { default: 'robot', rigs: HUMANOID },
  shake: t => (t > 0.7 && t < 0.76 ? 1 : 0),
  draw(p, t, x) {
    const D = this.duration, k = x.k, on = sm(0.78, 0.86, t) * (1 - sm(5.5, 5.8, t)), spin = (TAU * 3 * t) / D, beat = Math.floor((t / D) * 16), bp = ((t / D) * 16) % 1
    pixels(p, (i, lx, ly, f) => { f.color[i] = mix(f.color[i], BLACK, 0.55 - 0.25 * on); f.light[i] = 0 })
    // the light-up dance floor
    for (let r = 0; r < 4; r++) for (let c = -7; c < 7; c++) {
      const y0 = r * 5, w = 20 + r * 3, x0 = c * w + (r % 2 ? w / 2 : 0), lit = on > 0.5 && hash(c, r, beat) > 0.55, col = PARTY[(Math.abs(c) + r + beat) % 6]
      p.rect(x0, y0, w - 1, 4, lit ? mix(col, BLACK, 0.15 + bp * 0.35) : C('#1a1430')); p.rect(x0, y0, w - 1, 1, lit ? mix(col, W, 0.4) : C('#2a2248')); p.rect(x0, y0 + 4, w - 1, 1, INK)
      if (lit) p.glow(x0 + w / 2, y0, 14, col, 0.25 * (1 - bp))
    }
    p.rect(-132, -1, 264, 1, C('#3a2e5e'))
    const pump = on > 0.5 ? Math.round(2 * (1 - bp)) : 0
    speaker(p, -108, pump); speaker(p, 108, pump)
    // the ball: drops on its chain, springs, hangs and spins; rises away at the end
    const fall = ease.inQuad(seg(t, 0.3, 0.7)), ag = t - 0.7, bx = 0
    let by = lerp(-180, -118, fall) + (ag > 0 ? Math.sin(ag * 22) * Math.exp(-ag * 6) * 5 : 0) - 70 * ease.inCubic(seg(t, 5.7, 6.3))
    for (let y = -142; y < by - 12; y += 2) p.px(bx, y, (y / 2) % 2 ? IRON[4] : IRON[2])
    p.rect(-6, -142, 13, 3, IRON[2]); p.rect(-6, -142, 13, 1, IRON[4])
    // the spotlight can in the corner and its beam on the ball
    prop(p, -126, -136, 18, 14, g => block(g, -117, -129, 7, 5, 2, (u, v) => s3(IRON, 3.6 - u - v * 1.2)))
    const sc = PARTY[Math.floor((t / D) * 8) % 6]
    if (on > 0) { p.glowLine(-112, -126, bx, by, 16, sc, 0.35 * on); p.glowLine(-112, -126, bx, by, 5, W, 0.25 * on); p.line(-112, -126, bx - 9, by - 4, mix(sc, W, 0.5)); p.rect(-112, -128, 2, 4, W) }
    if (by > -130) discoBall(p, bx, by, 11, spin, on, t)
    // spots thrown by the facets, swept round the room
    const spots = []
    for (let i = 0; i < 40; i++) {
      const R = rng(i + 3), lo = R.next() * TAU + spin, la = R.range(-0.45, 1.25), dz = Math.cos(lo) * Math.cos(la); if (dz < -0.15) continue
      const sx = bx + Math.sin(lo) * Math.cos(la) * 180, sy = by + Math.sin(la) * 170, fade = on * clamp((dz + 0.15) * 3)
      if (fade > 0.05 && sy < 20) spots.push([sx, Math.min(sy, 18), PARTY[i % 6], fade, sy > 0])
    }
    const paint = () => { for (const [sx, sy, col, a, fl] of spots) { p.glow(sx, sy, fl ? 12 : 11, col, 0.75 * a); if (a > 0.4) { const lc = mix(col, W, 0.45); if (fl) { p.rect(sx - 3, sy, 7, 1, col); p.rect(sx - 1, sy, 3, 1, lc) } else { p.rect(sx - 1, sy - 2, 3, 5, col); p.rect(sx - 2, sy - 1, 5, 3, col); p.rect(sx - 1, sy - 1, 3, 3, lc) } p.px(sx, sy, W) } } }
    paint()
    if (t > 0.78 && t < 1.0) { const a = seg(t, 0.78, 1.0); p.glow(bx, by, 160, W, 0.7 * (1 - a)); sparkle(p, bx, by, 8, W, C('#c8d8ff'), 1 - a) }
    // the dancer: clap, look up, then disco points with a snap turn every bar
    const dn = sm(0.95, 1.2, t) * (1 - sm(5.45, 5.75, t)), q = (TAU * 8 * t) / D, pt = 0.5 + 0.5 * Math.sin(q), bar = Math.floor((t / D) * 4), turn = (t / D * 4) % 1
    const IDLE = { ...REST, crouch: breath(t, D) * 0.5, look: [0.2, -1], mouth: t < 0.8 ? 'o' : 'smile', eyes: t > 0.8 ? 'happy' : 'open' }
    if (t > 0.05 && t < 0.3) { const c = Math.sin(seg(t, 0.05, 0.3) * Math.PI); IDLE.nh = [lerp(8, 14, c), lerp(-38, -52, c)]; IDLE.fh = [lerp(-6, 12, c), lerp(-40, -52, c)] }
    const DANCE = { ...REST, nh: [lerp(10, 22, pt), lerp(-24, -88, pt)], fh: [-8, -30], lean: Math.sin(q) * 7 - 3, tilt: -Math.sin(q) * 6, crouch: 2 + 2.5 * Math.abs(Math.sin(q)), nf: [8 + 3 * Math.sin(q), -Math.max(0, Math.sin(q)) * 3], ff: [-8 + 3 * Math.sin(q), -Math.max(0, -Math.sin(q)) * 3], eyes: 'happy', mouth: pt > 0.6 ? 'open' : 'smile', look: [0.8, -0.8 * pt] }
    const hop = dn * (turn < 0.06 ? Math.sin((turn / 0.06) * Math.PI) * 5 : 0), cx = dn * Math.sin(q / 2) * 6
    const ps = { ...blend(IDLE, DANCE, dn), x: cx, face: dn > 0.5 && bar % 2 ? -1 : 1, lift: hop }
    x.shadow(cx, 0, 13 * k, hop)
    actor(x, p, ps)
    for (const [sx, sy, col, a] of spots) if (Math.abs(sx - cx) < 14 * k && sy < 0 && sy > -70 * k) p.glow(sx, sy, 6, col, 0.6 * a)
    pop(p, 'CLAP', -24, -60 * k, t - 0.16, C('#ffe0a0'))
    for (let i = 0; i < 4; i++) { const v = ((t / D) * 6 + i / 4) % 1, sx = i % 2 ? 108 : -108; if (on > 0.5 && v < 0.8) note(p, sx + Math.sin(v * 6 + i) * 6, -56 - v * 50, PARTY[i]) }
  },
}

// Night by the sea: banded sky, stars, a moon, the horizon and the swell, all drawn here.
const SEA = ['#08101f', '#0b1528', '#0e1a32', '#11203c', '#142646'].map(C)
const LAMP = ['#7a4a10', '#e8a030', '#ffe08a', '#fffbe0'].map(C)
const PAINT = ramp(['#3a0c0c', '#6e1a18', '#a83a32', '#d05a4a'])
const ROCK = ramp(['#0a0a14', '#181826', '#2a2a40', '#42425e', '#62627e', '#8a8aa6'])
const CHALK = ramp(['#3a3a48', '#7a7a88', '#b8b4b8', '#e8e2d8', '#fffaf0'])
function nightSea(p, t, D) {
  const sky = ['#050816', '#070b1e', '#0a1026', '#0d1530', '#111b3a', '#16224a'].map(C)
  for (let i = 0; i < 6; i++) p.rect(-132, -142 + i * 17, 264, 18, sky[i])
  for (let i = 0; i < 40; i++) { const sx = -128 + hash(i, 1) * 256, sy = -138 + hash(i, 2) * 90, tw = Math.sin((TAU * (2 + (i % 3)) * t) / D + i); if (tw > -0.3) p.px(sx, sy, tw > 0.7 ? W : C('#8a96c8')) }
  p.glow(86, -116, 40, C('#3a4a8a'), 0.5); p.circle(86, -116, 9, C('#f0ecd0')); p.circle(89, -118, 8, C('#fffbe8')); p.circle(82, -114, 7, C('#0d1530'))
  for (let qx = -132; qx < 132; qx++) { const h = 4 + Math.round(4 * Math.sin(qx * 0.03 + 1) + 3 * Math.sin(qx * 0.09)); if (qx > -40) p.rect(qx, -40 - h, 1, h, C('#0a1022')) }
  for (let y = -40; y < 21; y++) p.rect(-132, y, 264, 1, SEA[Math.min(4, Math.floor((y + 40) / 13))])
  for (let y = -38; y < 21; y += 3) for (let i = 0; i < 9; i++) {
    const L = 3 + (y + 40) / 8, xx = -132 + ((i * 37 + y * 13) % 290) + Math.sin((TAU * 2 * t) / D + y * 0.7 + i) * 4
    p.rect(xx, y, L, 1, Math.abs(xx - 86) < 10 ? C('#c8d8f0') : C('#22365c'))
  }
}
export const lighthouse = {
  id: 'light/lighthouse', name: 'Lighthouse', ...STAGE, duration: 8, scene: 'void',
  desc: 'On a jetty at night the lighthouse beam sweeps the bay, flaring as it turns to face the shore; a little trawler chugs past in the beam, toots its horn, and the hero waves big until it is gone.',
  tags: ['lighthouse', 'beam', 'night', 'sea', 'boat', 'wave', 'light', 'harbour'],
  cast: { default: 'pirate', rigs: HUMANOID },
  draw(p, t, x) {
    const D = this.duration, k = x.k, LX = -88, LY = -118
    nightSea(p, t, D)
    // the trawler: hull, cabin, funnel, mast lamp; bobs, leaves a wake, puffs smoke and toots
    const bx = lerp(-180, 180, t / D), byy = -24 + Math.sin((TAU * 4 * t) / D) * 0.8, TOOT = 4.5
    for (let i = 0; i < 5; i++) p.rect(bx - 22 - i * 7, byy + 1 + (i % 2), 4 - (i > 2), 1, C('#8aa8d8'))
    const vis = sm(-62, -42, bx)
    p.glowLine(bx + 12, byy + 2, bx + 12, byy + 12, 3, C('#ffb040'), 0.4 * vis)
    prop(p, bx - 20, byy - 32, 40, 34, g => {
      g.poly([[bx - 18, byy - 6], [bx + 18, byy - 6], [bx + 14, byy], [bx - 14, byy]], (qx, qy) => s3(PAINT, qy < byy - 5 ? 3.6 : 2.4 - (qx - bx + 18) / 40))
      g.shade(bx - 14, byy - 4, bx + 14, byy - 3, () => CHALK[3])
      g.shade(bx - 8, byy - 15, bx + 4, byy - 7, (qx, qy) => (Math.abs(qx - bx + 3) < 2 && qy > byy - 13 && qy < byy - 10 ? C('#ffe08a') : s3(CHALK, 3.6 - (qx - bx + 8) * 0.12 - (qy < byy - 14 ? -1 : 0))))
      g.shade(bx + 5, byy - 13, bx + 8, byy - 7, (qx) => s3(IRON, 3.6 - (qx - bx - 5) * 0.6))
      g.shade(bx - 12, byy - 30, bx - 11, byy - 7, (qx) => s3(WOOD, qx < bx - 11 ? 4 : 2))
    })
    p.glow(bx - 3, byy - 11, 12, C('#ffe08a'), 0.5 * vis); p.px(bx - 12, byy - 31, C('#ff5a3a')); p.glow(bx - 12, byy - 31, 8, C('#ff5a3a'), 0.6 * vis)
    const near = sm(2.8, 3.3, t) * (1 - sm(5.6, 6.0, t)), wv = Math.sin(t * 16)
    p.rect(bx + 10, byy - 12, 2, 5, C('#2a3a5a')); p.px(bx + 10, byy - 13, C('#e8b890')); if (near > 0.5) p.px(bx + 12, byy - 14 - (wv > 0 ? 1 : 0), C('#e8b890'))
    for (let i = 0; i < 4; i++) { const v = ((t / D) * 10 + i / 4) % 1; p.disc(bx + 6 - v * 10, byy - 15 - v * 14, 1 + v * 2.5, C(v < 0.4 ? '#8a8494' : '#4a4658'), 0.8 * (1 - v)) }
    const ta = t - TOOT; if (ta > 0 && ta < 0.5) for (let i = 0; i < 3; i++) p.ring(bx + 6, byy - 16, 3 + ta * 30 + i * 4, 1, C('#c8d8f0'))
    pop(p, 'TOOT!', bx - 10, byy - 40, ta, C('#ffe0a0'))
    // the rock and the lighthouse: stone island with foam, a striped tapering tower, gallery, lantern room and dome
    prop(p, -132, -50, 92, 28, g => { for (const [rx, ry, a, b] of [[LX - 34, -27, 11, 6], [LX + 24, -28, 14, 8], [LX - 18, -32, 16, 11], [LX + 6, -35, 18, 13]]) block(g, rx, ry, a, b, 2.2, (u, v, d) => s3(ROCK, 3.9 - u * 1.1 - v * 1.5 - d * 0.6 - (hash(Math.floor(rx + u * 3), Math.floor(v * 3)) > 0.7 ? 0.7 : 0))) })
    for (let i = 0; i < 12; i++) { const fx = -124 + i * 7, f = Math.sin((TAU * 3 * t) / D + i * 1.3); if (f > 0) p.rect(fx, -25 - (f > 0.7 ? 1 : 0), 3, 1, C('#d8e4f4')) }
    prop(p, LX - 12, LY - 14, 25, 92, g => {
      g.shade(LX - 10, LY + 6, LX + 10, -43, (qx, qy) => { const v = (qy - LY - 6) / (-43 - LY - 6), hw = 6 + v * 3.5, sd = (qx - LX) / hw; if (Math.abs(sd) > 1) return 0; const stripe = Math.floor((qy - LY) / 10) % 2 === 0, R = stripe ? PAINT : CHALK; if (qy > -52 && Math.abs(qx - LX) < 2.5) return C('#1a120c'); if (Math.abs(qy - LY - 30) < 2 && Math.abs(qx - LX + 1) < 1.5) return C('#ffd890'); return s3(R, R.length - 1.2 - (sd + 1) * 1.3) })
      g.shade(LX - 11, LY + 4, LX + 11, LY + 6, (qx) => s3(IRON, 3.6 - (qx - LX + 11) * 0.12))
      g.shade(LX - 5, LY - 7, LX + 5, LY + 3, (qx) => (Math.abs(qx - LX) > 4 || Math.abs(qx - LX) < 0.6 ? IRON[2] : C('#ffe8a0')))
      g.shade(LX - 6, LY - 13, LX + 6, LY - 8, (qx, qy) => { if (Math.abs(qx - LX) > (qy - LY + 13) * 1.3 + 0.5) return 0; return s3(PAINT, 3.4 - (qx - LX + 6) * 0.25) })
    })
    for (let i = -10; i <= 10; i += 3) p.px(LX + i, LY + 3, IRON[3])
    // the beam: two turns a loop, long and thin when it points across, a flare when it turns to face us
    const th = (-TAU * 2 * (t - 4)) / D, cxb = Math.cos(th), toward = Math.sin(th), len = 250 * Math.abs(cxb) + 14, spread = 0.07 + 0.3 * (1 - Math.abs(cxb)), dir = cxb >= 0 ? 0.05 : Math.PI - 0.05
    const side = clamp(Math.abs(cxb) * 4), kk = side * (0.75 + 0.25 * toward) + Math.max(0, toward) * (1 - side) * 0.45
    const bh = len * Math.sin(Math.min(1.4, spread)) + 4
    p.shade(Math.max(-130, cxb >= 0 ? LX : LX - len), LY - bh, Math.min(130, cxb >= 0 ? LX + len : LX), LY + bh, (qx, qy, o) => {
      const dx = qx - LX, dy = qy - LY - 1, d = Math.hypot(dx, dy); if (d < 3 || d > len) return 0
      let da = Math.abs(Math.atan2(dy, dx) - dir); if (da > Math.PI) da = TAU - da; if (da > spread) return 0
      const v = d / len, e = 1 - da / spread; o.l = e > 0.7 && v < 0.5 ? LAMP[3] : LAMP[2]; o.k = (0.5 * e * (1 - v) ** 1.1 + 0.06 * (1 - v)) * kk; return 0
    })
    if (kk > 0.05) p.glowLine(LX, LY, LX + Math.cos(dir) * len * 0.8, LY + Math.sin(dir) * len * 0.8, 5 + spread * 26, LAMP[2], 0.12 * kk)
    // a path of glints on the swell under the beam
    for (let i = 0; i < 40; i++) { const gx = LX + (cxb >= 0 ? 1 : -1) * hash(i, 5) * len * 0.9, gy = -38 + hash(i, 6) * 14; if (gx > -130 && gx < 130 && hash(i, Math.floor((t / D) * 80)) < 0.5 * kk) p.px(gx, gy, hash(i, 7) > 0.6 ? LAMP[3] : LAMP[2]) }
    const face = Math.max(0, toward) ** 10 * clamp(1 - Math.abs(cxb) * 3)
    p.glow(LX, LY - 2, 14, LAMP[2], 0.6)
    if (face > 0.02) { const r = 4 + face * 18; for (const [ax, ay] of [[1, 0], [0, 1], [0.7, 0.7], [0.7, -0.7]]) for (const sg of [-1, 1]) p.line(LX, LY - 2, LX + sg * ax * r, LY - 2 + sg * ay * r * 0.8, LAMP[3]); p.circle(LX, LY - 2, 2 + face * 3, W); p.glow(LX, LY - 2, 50 + face * 60, LAMP[2], 0.6 * face) }
    // the jetty: plank deck on posts, a bollard with rope, a hanging lantern
    prop(p, 46, -46, 88, 67, g => {
      for (let px0 = 56; px0 < 132; px0 += 26) g.shade(px0 - 2, 3, px0 + 2, 20, (qx) => s3(WOOD, 3 - (qx - px0 + 2) * 0.5))
      g.shade(48, 0, 132, 4, (qx, qy) => s3(WOOD, (qy < 1 ? 4.8 : 3.2 - (qy - 1) * 0.5) - ((Math.floor(qx) - 48) % 14 === 0 ? 1.5 : 0)))
      g.shade(118, -7, 124, -1, (qx, qy) => s3(IRON, (qy < -6 ? 4.4 : 3.4) - (qx - 118) * 0.4)); g.shade(117, -9, 125, -8, (qx) => s3(IRON, 4 - (qx - 117) * 0.3))
      g.shade(54, -42, 56, -1, (qx) => s3(WOOD, qx < 55 ? 4 : 2)); g.shade(54, -43, 64, -41, () => WOOD[3])
    })
    p.line(62, -41, 62, -36, IRON[3]); p.rect(60, -36, 5, 6, C('#ffd060')); p.rect(61, -35, 2, 3, W); p.glow(62, -33, 30, C('#ffb040'), 0.45); p.glow(62, 2, 20, C('#ffb040'), 0.25)
    for (let i = 0; i < 4; i++) { const rx = 54 + i * 21 + Math.sin((TAU * 2 * t) / D + i) * 2; p.rect(rx, 9, 6, 1, C('#3a5a8a')) }
    // the hero on the jetty: watches the light, shields their eyes from the flare, waves the boat past and watches it go
    const ax = 96, flare = (tt) => sm(tt - 0.45, tt - 0.25, t) * (1 - sm(tt + 0.25, tt + 0.45, t))
    const shield = Math.max(flare(3.0), flare(7.0)), wave = sm(3.3, 3.5, t) * (1 - sm(5.1, 5.3, t)), follow = t > 5.35 && t < 6.0
    const w = Math.sin(t * 15), hop = Math.max(0, Math.sin(seg(t, TOOT + 0.1, TOOT + 0.4) * Math.PI)) * 7
    let ps = { ...REST, x: ax, face: follow ? 1 : -1, lift: hop, crouch: breath(t, D) * 0.6, look: follow ? [1, 0] : [0.8, -0.5], mouth: 'smile' }
    if (shield > 0) Object.assign(ps, blend(ps, { nh: [13, -67], look: [1, -0.4], eyes: 'closed', mouth: 'flat', lean: -4 }, shield))
    if (wave > 0) Object.assign(ps, blend(ps, { nh: [14 + w * 7, -84 + Math.abs(w) * 4], fh: [-4, -46], tilt: w * 4, eyes: 'happy', mouth: 'open', look: [1, -0.2] }, wave))
    x.shadow(ax, 0, 13 * k, hop)
    actor(x, p, ps)
    p.glow(ax, -30 * k, 40, LAMP[2], 0.25 * kk * (cxb > 0 ? 1 : 0) + 0.3 * face)
  },
}
