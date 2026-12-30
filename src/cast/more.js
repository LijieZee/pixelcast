// The rest of the cast.
import { INK, WHITE, H, ramp, s3, block, ball, capsule, limb, poly, eye, mouth, strands } from './kit.js'
import { sk, lookOf } from './characters.js'

const R = ramp
const mid = J => [(J.hip[0] + J.chest[0]) / 2, (J.hip[1] + J.chest[1]) / 2]
const belt = (g, J, k, w, Rb, buckle) => block(g, J.hip[0], J.hip[1] - 1 * k, w * k, 2.3 * k, 4, (u, v) => (buckle && Math.abs(u - 0.25) < 0.14 ? s3(buckle, 2.4 - v) : s3(Rb, Rb.length - 1.6 - v)))
const GOLD = R(['#4a2a06', '#8a5a12', '#c8921c', '#f0c84a', '#fff0a0'])
const WOOD = R(['#2a140a', '#4a2412', '#6e3a1c', '#92562a', '#b8783e'])
const STEEL = R(['#2a3040', '#4a5468', '#7a869c', '#aab6c8', '#dfe8f2', '#ffffff'])

const golem = {
  id: 'golem', name: 'Brick', species: 'golem', rig: 'L', k: 1.25,
  blurb: 'Brick golem with moss in the cracks. Gentle, very heavy.',
  skel: sk({ hip: 32, torso: 22, headUp: 10, headFwd: 1, shX: 7, legR: 6, armR: 5.6, thigh: 18, shin: 16, upper: 14, fore: 14 }),
  box: [-90, -170, 180, 180],
  mat: {
    skin: R(['#3a1a10', '#6a3018', '#9a4a26', '#c46a3a', '#e08e56', '#f6b67a']),
    moss: R(['#1a3a12', '#2e6a1e', '#4a9a2e', '#7ac84a']),
    sleeve: R(['#3a1a10', '#6a3018', '#9a4a26', '#c46a3a', '#e08e56']),
    leg: R(['#3a1a10', '#6a3018', '#9a4a26', '#c46a3a', '#e08e56']),
    boot: R(['#2a2028', '#4a3a40', '#6e5a60', '#948088']),
    hand: R(['#3a1a10', '#6a3018', '#9a4a26', '#c46a3a', '#e08e56', '#f6b67a']),
    glow: R(['#7a4a06', '#c8860e', '#f8c02a', '#fff08a', '#ffffff']),
    outline: H('#9a4a26'),
  },
  torso(g, J, P, sp) {
    const M = sp.mat, k = sp.k, [cx, cy] = mid(J)
    block(g, cx, cy, 16 * k, 16 * k, 3.2, (u, v, d, x, y) => {
      const row = Math.floor((y + 200) / (5 * k)), mortar = ((y + 200) % (5 * k)) < 1 || ((x + 200 + (row % 2) * 4 * k) % (9 * k)) < 1
      return s3(M.skin, 4.4 - u * 1.2 - v * 0.8 - d * 0.7 - (mortar ? 1.6 : 0) + (Math.sin(x * 2.1 + y * 1.3) > 0.9 ? -0.7 : 0))
    })
    for (const [mx, my] of [[-10, -8], [8, 4], [-4, 10]]) block(g, cx + mx * k, cy + my * k, 4 * k, 2 * k, 2, (u, v) => s3(M.moss, 3 - u - v))
    block(g, cx + 3 * k, cy - 2 * k, 4 * k, 4 * k, 2, (u, v, d) => s3(M.glow, 4.2 - d * 3)) // heart rune
  },
  head(g, J, P, sp) {
    const M = sp.mat, k = sp.k, [hx, hy] = J.head, st = lookOf(P)
    block(g, hx, hy, 11 * k, 9 * k, 4, (u, v, d, x, y) => s3(M.skin, 4.4 - u - v - d * 0.6 - (((y + 200) % (5 * k)) < 1 ? 1.5 : 0)))
    block(g, hx - 6 * k, hy - 8 * k, 6 * k, 2 * k, 2, (u, v) => s3(M.moss, 3 - u - v))
    for (const ex of [1, 7]) {
      if (st.lid > 0.8 || st.mood === 'happy') g.line(hx + (ex - 2) * k, hy, hx + (ex + 2) * k, hy, INK)
      else block(g, hx + ex * k, hy, 2.2 * k, 2 * k, 2, (u, v, d) => s3(M.glow, 4.4 - d * 2.6))
    }
    if (P.mouth === 'open' || P.mouth === 'o') block(g, hx + 5 * k, hy + 5 * k, 3 * k, 2 * k, 2, () => INK)
  },
  weapon: null,
}

const elf = {
  id: 'elf-archer', name: 'Moss', species: 'elf', rig: 'M', k: 1,
  blurb: 'Elf archer of the moss woods. Never misses, rarely talks.',
  skel: sk({ legR: 3.6, armR: 3.2, thigh: 22, shin: 20 }),
  mat: {
    skin: R(['#4a2a1a', '#8a5a3a', '#c48a5e', '#e8b688', '#fad8b0', '#fff0dc']),
    hair: R(['#5a4a10', '#8a7a1e', '#c0aa3a', '#e8d26a', '#fff2a8']),
    sleeve: R(['#10241a', '#1c3e2a', '#2c5e3c', '#447e50', '#62a06a']),
    tunic: R(['#10241a', '#1c3e2a', '#2c5e3c', '#447e50', '#62a06a', '#8ac48a']),
    cape: R(['#1a1a08', '#34340e', '#545416', '#767a22', '#9aa034']),
    leg: R(['#24180e', '#3e2a18', '#5e4226', '#7e5c36']),
    boot: R(['#1a100a', '#342014', '#523420', '#724c30']),
    hand: R(['#4a2a1a', '#8a5a3a', '#c48a5e', '#e8b688', '#fad8b0']),
    outline: H('#3a6a4a'),
  },
  behind(g, J, P, sp) {
    const M = sp.mat, k = sp.k, s = J.chest, w = Math.sin(P.t * 0.45) * 2.5
    poly(g, [[s[0] - 5 * k, s[1] - 1 * k], [s[0] + 3 * k, s[1]], [J.hip[0] - 2 * k, -8 * k], [J.hip[0] - 13 * k + w, -6 * k], [s[0] - 12 * k + w * 0.4, s[1] + 10 * k]], (x, y) => s3(M.cape, 3 + (x - s[0]) / 14 + ((x * 0.5 + y) % 7 < 1.1 ? -0.9 : 0)))
    for (let i = 0; i < 4; i++) limb(g, [s[0] - 6 * k + i * 1.5 * k, s[1] - 6 * k], [s[0] - 3 * k + i * 1.5 * k, s[1] + 12 * k], 0.9, 0.9, WOOD) // quiver arrows
    block(g, s[0] - 3 * k, s[1] + 8 * k, 3 * k, 8 * k, 2.4, (u, v) => s3(M.leg, 3 - u - v))
  },
  torso(g, J, P, sp) {
    const M = sp.mat, k = sp.k, [cx, cy] = mid(J)
    poly(g, [[J.chest[0] - 8 * k, J.chest[1]], [J.chest[0] + 8 * k, J.chest[1]], [J.hip[0] + 10 * k, J.hip[1] + 8 * k], [J.hip[0] - 10 * k, J.hip[1] + 8 * k]], (x, y) => s3(M.tunic, 4.2 - (x - cx) / -10 - (y - cy) / 30 + (Math.abs(x - cx - 1) < 0.8 ? -1 : 0)))
    belt(g, J, k, 9.5, M.leg, GOLD)
  },
  head(g, J, P, sp) {
    const M = sp.mat, k = sp.k, [hx, hy] = J.head, st = lookOf(P)
    block(g, hx, hy, 10 * k, 12 * k, 2.2, (u, v, d) => s3(M.skin, 4.6 - u * 0.9 - v * 0.8 - d * 0.6))
    poly(g, [[hx - 5 * k, hy - 1 * k], [hx - 16 * k, hy - 8 * k], [hx - 5 * k, hy + 3 * k]], (x, y) => s3(M.skin, 3.6 - (y - hy) / 6)) // long ear
    block(g, hx - 2 * k, hy - 6 * k, 11 * k, 7 * k, 2, (u, v, d, x, y) => (v > 0.3 && u > 0 ? 0 : s3(M.hair, 3.8 - u * 0.8 - v * 0.8 + strands(x, y, 5))))
    g.tube([[hx - 8 * k, hy - 4 * k], [hx - 10 * k, hy + 8 * k], [hx - 8 * k, hy + 16 * k]], 2.6 * k, (u, d) => s3(M.hair, 3.4 - d * 2 - u))
    poly(g, [[hx - 10 * k, hy - 10 * k], [hx + 8 * k, hy - 11 * k], [hx + 12 * k, hy - 6 * k], [hx - 6 * k, hy - 6 * k]], (x, y) => s3(M.tunic, 4 - (y - hy + 10) / 3)) // hood rim
    eye(g, hx + 4 * k, hy, 2.8 * k, ['#0a2a14', '#1a6a34', '#4ab868'], st, M.skin[2])
    mouth(g, hx + 5 * k, hy + 6 * k, 1.8 * k, P.mouth === 'smile' ? 'flat' : P.mouth)
  },
  weapon(g, hand, a, sp) { // longbow held upright in the near hand
    const k = sp.k
    for (let i = -24; i <= 24; i++) { const t = i / 24, x = hand[0] + 6 * k * (1 - t * t) - 2 * k, y = hand[1] + i * k; g.set(x, y, s3(WOOD, 3.4 - t)); g.set(x + 1, y, s3(WOOD, 2.2 - t)) }
    g.line(hand[0] - 2 * k, hand[1] - 24 * k, hand[0] - 2 * k, hand[1] + 24 * k, H('#e8e0cc'))
  },
}

const goblin = {
  id: 'goblin-gunner', name: 'Gizmo', species: 'goblin', rig: 'S', k: 0.8,
  blurb: 'Goblin tinkerer with a hand cannon and brass goggles.',
  skel: sk({ legR: 3.6, armR: 3.4, headUp: 13, headFwd: 3 }),
  mat: {
    skin: R(['#1a2a08', '#2e4a10', '#4a721e', '#6e9a2e', '#9ac24a', '#ccea84']),
    sleeve: R(['#2a1a0e', '#4a2e18', '#6e4a28', '#94683a', '#ba8c52']),
    vest: R(['#2a1a0e', '#4a2e18', '#6e4a28', '#94683a', '#ba8c52']),
    leg: R(['#1e1a24', '#34303e', '#4e4a5c', '#6a687a']),
    boot: R(['#1a100a', '#342014', '#523420', '#724c30']),
    hand: R(['#1a2a08', '#2e4a10', '#4a721e', '#6e9a2e', '#9ac24a']),
    brass: R(['#3e2206', '#845412', '#c48c1c', '#ecc44c', '#fff0a0']),
    outline: H('#4a721e'),
  },
  torso(g, J, P, sp) {
    const M = sp.mat, k = sp.k, [cx, cy] = mid(J)
    block(g, cx, cy + 1 * k, 11 * k, 13 * k, 2.2, (u, v, d) => s3(M.skin, 4.2 - u - v * 0.6 - d * 0.6))
    block(g, cx, cy - 1 * k, 11 * k, 10 * k, 2.6, (u, v, d, x, y) => (Math.abs(u - 0.1) < 0.1 ? 0 : s3(M.vest, 4 - u * 1.2 - v - d * 0.6 + ((x + y) % 6 < 1 ? -0.6 : 0))))
    for (const yy of [-6, 0, 6]) ball(g, cx + 3 * k, cy + yy * k, 1.2 * k, 1.2 * k, M.brass, 4)
    belt(g, J, k, 11, M.vest, M.brass)
  },
  head(g, J, P, sp) {
    const M = sp.mat, k = sp.k, [hx, hy] = J.head, st = lookOf(P)
    for (const [ex, ey, l] of [[-9, -4, 15], [7, -6, 12]]) poly(g, [[hx + ex * k - 3 * k, hy + ey * k - 2 * k], [hx + (ex + (ex < 0 ? -l : l)) * k, hy + (ey - 6) * k], [hx + ex * k + 3 * k, hy + ey * k + 3 * k]], (x, y) => s3(M.skin, 4.2 - (x - hx) / 20 - (y - hy) / 10))
    block(g, hx, hy, 11 * k, 10 * k, 2.2, (u, v, d) => s3(M.skin, 4.6 - u * 0.9 - v * 0.8 - d * 0.6))
    block(g, hx + 11 * k, hy + 2 * k, 4 * k, 3 * k, 2, (u, v) => s3(M.skin, 4.4 - u * 0.4 - v)) // big nose
    mouth(g, hx + 5 * k, hy + 6 * k, 3.6 * k, P.mouth === 'smile' ? 'grit' : P.mouth)
    eye(g, hx + 5 * k, hy - 1 * k, 3 * k, ['#5a1a06', '#c84a0e', '#ffa02a'], st, M.skin[2])
    // goggles on the forehead
    g.shade(hx - 11 * k, hy - 8 * k, hx + 11 * k, hy - 5 * k, (x, y) => s3(M.sleeve, 2.4 - (y - hy + 8) / 2))
    for (const gx of [-2, 6]) block(g, hx + gx * k, hy - 7 * k, 4 * k, 3.4 * k, 2, (u, v, d) => (d > 0.6 ? s3(M.brass, 3.6 - u - v) : u * u + v * v < 0.15 && u < 0 ? WHITE : s3(R(['#14404a', '#2a7a86', '#6ad0d8']), 2 - v * 1.2)))
  },
  weapon(g, hand, a, sp) { // hand cannon
    const k = sp.k, c = Math.cos(a), s = Math.sin(a), m = sp.mat
    capsule(g, hand[0] - c * 3 * k, hand[1] - s * 3 * k, hand[0] + c * 15 * k, hand[1] + s * 15 * k, 4 * k, 3.4 * k, (u, q, d) => s3(R(['#141418', '#2a2a32', '#464652', '#6a6a7a', '#9a9aaa']), 3.6 - q * 1.6 - (u > 0.85 ? 1.5 : 0)))
    for (const t of [0.2, 0.6]) { const x = hand[0] + c * (t * 18 - 3) * k, y = hand[1] + s * (t * 18 - 3) * k; capsule(g, x - s * 4.2 * k, y + c * 4.2 * k, x + s * 4.2 * k, y - c * 4.2 * k, 1, 1, (u, q) => s3(m.brass, 3.2 - q)) }
  },
}

const skeleton = {
  id: 'skeleton-mage', name: 'Bones', species: 'skeleton', rig: 'M', k: 1,
  blurb: 'Skeleton necromancer who mostly raises houseplants.',
  skel: sk({ legR: 2.6, armR: 2.4 }),
  mat: {
    skin: R(['#4a4236', '#8a8270', '#bcb4a0', '#ddd6c2', '#f2ecdc', '#ffffff']),
    sleeve: R(['#0e1020', '#1a1e38', '#2a3058', '#3e467c', '#5a62a0']),
    sleeve2: R(['#4a4236', '#8a8270', '#bcb4a0', '#ddd6c2', '#f2ecdc']),
    robe: R(['#0e1020', '#1a1e38', '#2a3058', '#3e467c', '#5a62a0', '#7a84c0']),
    leg: R(['#4a4236', '#8a8270', '#bcb4a0', '#ddd6c2']),
    boot: R(['#4a4236', '#8a8270', '#bcb4a0', '#ddd6c2']),
    hand: R(['#4a4236', '#8a8270', '#bcb4a0', '#ddd6c2', '#f2ecdc']),
    soul: R(['#0a3a1a', '#1a7a3a', '#3ac862', '#8af0a8', '#e0ffe8']),
    book: R(['#2a0a14', '#4e1428', '#7a2240', '#a8345a']),
    outline: H('#6a72a8'),
  },
  torso(g, J, P, sp) {
    const M = sp.mat, k = sp.k, c = J.chest, sw = (J.nf[0] - J.ff[0]) * 0.25 + Math.sin(P.t * 0.4)
    poly(g, [[c[0] - 8 * k, c[1]], [c[0] + 8 * k, c[1]], [J.hip[0] + 12 * k + sw, -5], [J.hip[0] + 4 * k, -9], [J.hip[0] - 3 * k + sw, -4], [J.hip[0] - 13 * k + sw * 0.5, -7]], (x, y) => s3(M.robe, 4 - (x - c[0]) / -10 - (y - c[1]) / 70 + ((x * 0.4 - y * 0.2) % 6 < 1 ? -0.9 : 0)))
    for (let i = 0; i < 3; i++) block(g, c[0] + 1 * k, c[1] + (5 + i * 4) * k, 5 * k, 1.2 * k, 2, (u) => s3(M.skin, 4 - u)) // ribs peeking
    block(g, J.hip[0], J.hip[1] - 2 * k, 9 * k, 1.6 * k, 4, (u, v) => s3(M.soul, 3.6 - v - u * 0.5))
  },
  overLegs() {},
  head(g, J, P, sp) {
    const M = sp.mat, k = sp.k, [hx, hy] = J.head
    block(g, hx, hy - 1 * k, 11 * k, 10 * k, 2.2, (u, v, d) => s3(M.skin, 4.8 - u * 0.9 - v * 0.9 - d * 0.6))
    block(g, hx + 4 * k, hy + 7 * k, 7 * k, 3.4 * k, 3, (u, v) => s3(M.skin, 4 - u * 0.5 - v)) // jaw
    for (let i = 0; i < 5; i++) g.line(hx + (0 + i * 2) * k, hy + 6 * k, hx + (0 + i * 2) * k, hy + 8 * k + P.jaw * 3, M.skin[1])
    for (const ex of [1, 7]) block(g, hx + ex * k, hy - 1 * k, 2.6 * k, 3 * k, 2, (u, v, d) => (P.eyes === 'closed' ? (v > 0 ? INK : 0) : d < 0.35 ? s3(M.soul, 4.4) : INK))
    block(g, hx + 9 * k, hy + 3 * k, 1.4 * k, 1.6 * k, 2, () => INK)
    poly(g, [[hx - 12 * k, hy - 4 * k], [hx + 3 * k, hy - 12 * k], [hx + 12 * k, hy - 8 * k], [hx + 10 * k, hy - 3 * k], [hx - 2 * k, hy - 6 * k], [hx - 8 * k, hy + 8 * k]], (x, y) => s3(M.robe, 4 - (y - hy + 10) / 6)) // hood
  },
  weapon(g, hand, a, sp, J, P) { // floating spellbook
    const M = sp.mat, k = sp.k, bx = hand[0] + 6 * k, by = hand[1] - 6 * k + Math.sin(P.t * 0.6) * 1.5
    poly(g, [[bx - 7 * k, by - 2 * k], [bx, by], [bx + 7 * k, by - 2 * k], [bx + 7 * k, by + 4 * k], [bx, by + 6 * k], [bx - 7 * k, by + 4 * k]], (x, y) => (Math.abs(y - by - 1 * k) < 1 && Math.abs(x - bx) > 1 ? H('#f2ead8') : s3(M.book, 3 - (x - bx) / 8)))
    for (let i = -5; i <= 5; i += 2) g.set(bx + i * k, by + 2 * k, s3(M.soul, 4))
  },
}

const cat = {
  id: 'cat', name: 'Mimi', species: 'cat', rig: 'S', k: 0.78,
  blurb: 'Snow-white cat with a golden bell. Judges everyone.',
  skel: sk({ legR: 3.6, armR: 3, headUp: 14, headFwd: 2 }),
  mat: {
    skin: R(['#5a5a6e', '#9a9aae', '#c8c8d8', '#e8e8f2', '#fafaff', '#ffffff']),
    sleeve: R(['#5a5a6e', '#9a9aae', '#c8c8d8', '#e8e8f2', '#fafaff']),
    leg: R(['#5a5a6e', '#9a9aae', '#c8c8d8', '#e8e8f2']),
    boot: R(['#8a8a9e', '#b8b8ca', '#dadae6', '#f4f4fa']),
    hand: R(['#5a5a6e', '#9a9aae', '#c8c8d8', '#e8e8f2', '#fafaff']),
    pink: R(['#a8406a', '#e0708e', '#ffa8bc']),
    bell: R(['#6a4206', '#b8800e', '#f0c02a', '#fff08a']),
    ribbon: R(['#4a0820', '#8a1438', '#c82a58', '#f05a80']),
    outline: H('#9a9aae'),
  },
  behind(g, J, P, sp) {
    const M = sp.mat, k = sp.k, b = [J.hip[0] - 4 * k, J.hip[1]], w = Math.sin(P.t * 0.5) * 4
    g.tube([b, [b[0] - 9 * k, b[1] - 2 * k], [b[0] - 14 * k + w * 0.4, b[1] - 12 * k], [b[0] - 10 * k + w, b[1] - 22 * k]], 2.6 * k, (u, d) => s3(M.skin, 4.6 - d * 2.4 - u * 0.8))
  },
  torso(g, J, P, sp) {
    const M = sp.mat, k = sp.k, [cx, cy] = mid(J)
    block(g, cx, cy + 1 * k, 10 * k, 13 * k, 2.2, (u, v, d, x, y) => s3(M.skin, 4.6 - u - v * 0.6 - d * 0.6 + strands(x, y, 5) * 0.5))
    block(g, J.neck[0], J.neck[1] + 1 * k, 8 * k, 2.4 * k, 3, (u, v) => s3(M.ribbon, 3.4 - u - v))
    ball(g, J.neck[0] + 3 * k, J.neck[1] + 4 * k, 2.6 * k, 2.6 * k, M.bell, 3.6)
  },
  head(g, J, P, sp) {
    const M = sp.mat, k = sp.k, [hx, hy] = J.head, st = lookOf(P)
    for (const ex of [-7, 5]) {
      poly(g, [[hx + ex * k - 5 * k, hy - 7 * k], [hx + ex * k, hy - 18 * k], [hx + ex * k + 5 * k, hy - 7 * k]], (x, y) => s3(M.skin, 4.6 - (x - hx) / 12 - (y - hy + 12) / 10))
      poly(g, [[hx + ex * k - 2 * k, hy - 8 * k], [hx + ex * k, hy - 14 * k], [hx + ex * k + 2 * k, hy - 8 * k]], M.pink[1])
    }
    block(g, hx, hy, 13 * k, 10.5 * k, 2.3, (u, v, d, x, y) => s3(M.skin, 4.8 - u * 0.9 - v * 0.9 - d * 0.6 + strands(x, y, 6) * 0.4))
    eye(g, hx + 1 * k, hy - 1 * k, 3.6 * k, ['#0a3a2a', '#1a8a5a', '#6ae0a0'], st, M.skin[2])
    eye(g, hx + 10 * k, hy - 1 * k, 3.4 * k, ['#0a3a2a', '#1a8a5a', '#6ae0a0'], st, M.skin[2])
    poly(g, [[hx + 12 * k, hy + 3 * k], [hx + 15 * k, hy + 3 * k], [hx + 13.5 * k, hy + 5 * k]], M.pink[1])
    mouth(g, hx + 13 * k, hy + 7 * k, 2 * k, P.mouth)
    for (const wy of [4, 6]) g.line(hx + 16 * k, hy + wy * k, hx + 22 * k, hy + (wy - 1) * k, M.skin[1])
  },
  weapon: null,
}

const robot = {
  id: 'robot', name: 'Unit-7', species: 'robot', rig: 'M', k: 1,
  blurb: 'Retired delivery robot. Shows feelings on its face screen.',
  skel: sk({ legR: 3.2, armR: 3, headUp: 14 }),
  mat: {
    skin: R(['#1e2a3a', '#34465e', '#506a88', '#7894b4', '#a8c2dc', '#e0eefa']),
    sleeve: R(['#1e2a3a', '#34465e', '#506a88', '#7894b4', '#a8c2dc']),
    leg: R(['#1e2a3a', '#34465e', '#506a88', '#7894b4']),
    boot: R(['#141820', '#262c38', '#3e4656', '#5e687c']),
    hand: R(['#141820', '#262c38', '#3e4656', '#5e687c', '#8894a8']),
    screen: R(['#04121a', '#082a36', '#0e4656']),
    led: R(['#0a5a6a', '#1aa8c0', '#5ff0ff', '#d0ffff']),
    accent: R(['#6a2a06', '#c85a0e', '#ff922a', '#ffd08a']),
    outline: H('#506a88'),
  },
  torso(g, J, P, sp) {
    const M = sp.mat, k = sp.k, [cx, cy] = mid(J)
    block(g, cx, cy, 11 * k, 13 * k, 4, (u, v, d) => s3(M.skin, 4.4 - u * 1.2 - v - d * 0.8 + (Math.abs(v + 0.1) < 0.05 ? -1.4 : 0)))
    block(g, cx + 2 * k, cy - 3 * k, 5 * k, 3.6 * k, 3, (u, v) => s3(M.screen, 2 - v))
    for (let i = 0; i < 3; i++) g.set(cx + (i * 2) * k, cy - 3 * k, s3(M.led, (P.t * 2 + i) % 3 > 1 ? 3 : 1))
    block(g, cx - 2 * k, cy + 7 * k, 3 * k, 1.6 * k, 2, () => M.accent[2])
  },
  head(g, J, P, sp) {
    const M = sp.mat, k = sp.k, [hx, hy] = J.head, st = lookOf(P)
    g.line(hx - 4 * k, hy - 11 * k, hx - 6 * k, hy - 18 * k, M.skin[1]); ball(g, hx - 6 * k, hy - 19 * k, 1.8 * k, 1.8 * k, M.accent, 3.4)
    block(g, hx, hy, 12 * k, 10.5 * k, 4.5, (u, v, d) => s3(M.skin, 4.6 - u * 1.1 - v * 1.1 - d * 0.8))
    block(g, hx + 2 * k, hy, 8.5 * k, 6.5 * k, 4, (u, v) => s3(M.screen, 2.2 - v * 0.6))
    const L = s3(M.led, 3)
    if (st.mood === 'happy' || P.mouth === 'smile' && st.lid < 0.5) { for (const ex of [-2, 6]) for (let i = -2; i <= 2; i++) g.set(hx + (ex + i) * k, hy - 2 * k + Math.abs(i) * 0.6 * k, L) }
    else if (st.lid > 0.8) { for (const ex of [-2, 6]) g.line(hx + (ex - 2) * k, hy - 1 * k, hx + (ex + 2) * k, hy - 1 * k, L) }
    else if (st.mood === 'hurt') { for (const ex of [-2, 6]) { g.line(hx + (ex - 2) * k, hy - 3 * k, hx + (ex + 2) * k, hy + 1 * k, L); g.line(hx + (ex + 2) * k, hy - 3 * k, hx + (ex - 2) * k, hy + 1 * k, L) } }
    else for (const ex of [-2, 6]) block(g, hx + ex * k, hy - 1 * k, 1.8 * k, 2.4 * k, 3, () => L)
    if (P.mouth === 'open' || P.mouth === 'o') block(g, hx + 2 * k, hy + 3.5 * k, 2.4 * k, 1.4 * k, 3, () => L)
    else g.line(hx, hy + 3.5 * k, hx + 4 * k, hy + 3.5 * k, L)
    block(g, hx - 11 * k, hy, 2 * k, 4 * k, 2, (u, v) => s3(M.accent, 3 - v))
  },
  weapon: null,
}

const dwarf = {
  id: 'dwarf-smith', name: 'Hilda', species: 'dwarf', rig: 'M', k: 1,
  blurb: 'Dwarf smith with a braided beard and a hammer older than her.',
  skel: sk({ hip: 26, torso: 22, thigh: 14, shin: 13, legR: 4.4, armR: 4, shX: 5, upper: 13, fore: 12 }),
  mat: {
    skin: R(['#4a2418', '#8a4a30', '#c47850', '#e8a476', '#fac69a', '#ffe6c8']),
    beard: R(['#5a1a06', '#9a3a0e', '#d0601e', '#f08a3a', '#ffb868']),
    sleeve: R(['#1a2230', '#2c3a50', '#445874', '#62789a', '#8ca0c0']),
    leg: R(['#24180e', '#3e2a18', '#5e4226', '#7e5c36']),
    boot: R(['#1a100a', '#342014', '#523420', '#724c30']),
    hand: R(['#4a2418', '#8a4a30', '#c47850', '#e8a476', '#fac69a']),
    apron: R(['#24100a', '#4a2614', '#743e1e', '#a26236', '#cc9460']),
    metal: STEEL,
    outline: H('#8a4a30'),
  },
  torso(g, J, P, sp) {
    const M = sp.mat, k = sp.k, [cx, cy] = mid(J)
    block(g, cx, cy, 13 * k, 13 * k, 2.4, (u, v, d) => s3(M.sleeve, 4 - u * 1.2 - v * 0.8 - d * 0.6))
    poly(g, [[cx - 5 * k, J.chest[1] + 2 * k], [cx + 8 * k, J.chest[1] + 2 * k], [cx + 11 * k, J.hip[1] + 9 * k], [cx - 6 * k, J.hip[1] + 9 * k]], (x, y) => s3(M.apron, 3.6 - (x - cx) / 14 + (Math.abs(((x * 0.3 + y * 0.12) % 13) - 6.5) < 0.6 ? -0.8 : 0)))
    belt(g, J, k, 12, M.apron, GOLD)
  },
  head(g, J, P, sp) {
    const M = sp.mat, k = sp.k, [hx, hy] = J.head, st = lookOf(P)
    block(g, hx, hy, 11 * k, 11 * k, 2.2, (u, v, d) => s3(M.skin, 4.6 - u * 0.9 - v * 0.8 - d * 0.6))
    block(g, hx + 10 * k, hy + 1 * k, 3 * k, 3 * k, 2, (u, v) => s3(M.skin, 4.4 - v)) // nose
    // beard + braids
    block(g, hx + 3 * k, hy + 9 * k, 11 * k, 8 * k, 2, (u, v, d, x, y) => (v < -0.4 && u > 0.2 && u < 0.7 ? 0 : s3(M.beard, 3.6 - u * 0.6 - v * 0.9 + strands(x, y, 4))))
    for (const bx of [0, 7]) g.tube([[hx + bx * k, hy + 14 * k], [hx + bx * k, hy + 22 * k]], 2 * k, (u, d) => (Math.round(u * 6) % 2 ? s3(M.beard, 2.6 - d) : s3(M.beard, 3.8 - d * 2)))
    for (const bx of [0, 7]) ball(g, hx + bx * k, hy + 23 * k, 1.6 * k, 1.4 * k, GOLD, 3.6)
    // helmet with crest
    block(g, hx - 1 * k, hy - 5 * k, 12 * k, 7 * k, 2.4, (u, v, d) => (v > 0.4 ? 0 : s3(M.metal, 4.4 - u * 1.2 - v * 1.2 - d * 0.6)))
    block(g, hx - 1 * k, hy - 1 * k, 12.5 * k, 1.6 * k, 4, (u) => s3(GOLD, 3.4 - u))
    eye(g, hx + 5 * k, hy + 2 * k, 2.6 * k, ['#1a2a4a', '#3a5a9a', '#7aa0e0'], st, M.skin[2])
    g.line(hx + 2 * k, hy - 2 * k, hx + 8 * k, hy - 1 * k, M.beard[1])
  },
  weapon(g, hand, a, sp) {
    const k = sp.k, c = Math.cos(a), s = Math.sin(a), top = [hand[0] + c * 20 * k, hand[1] + s * 20 * k], nx = -s, ny = c
    limb(g, [hand[0] - c * 5 * k, hand[1] - s * 5 * k], top, 1.8 * k, 1.8 * k, WOOD)
    capsule(g, top[0] - nx * 8 * k, top[1] - ny * 8 * k, top[0] + nx * 8 * k, top[1] + ny * 8 * k, 5 * k, 5 * k, (u, q, d) => s3(STEEL, 4.2 - q * 2 - d * d * 0.8 - (Math.abs(u - 0.5) < 0.06 ? 1.2 : 0)))
  },
}

const chef = {
  id: 'mushroom-chef', name: 'Chef Truffle', species: 'mushroom', rig: 'S', k: 0.8,
  blurb: 'Mushroom chef. Everything he cooks has mushrooms. Awkward.',
  skel: sk({ legR: 3.6, armR: 3.2, headUp: 13, headFwd: 0 }),
  mat: {
    skin: R(['#5a3a22', '#9a6a42', '#d0a06c', '#f0c898', '#fae2c2', '#fff6e8']),
    cap: R(['#4a0a0a', '#7e1414', '#b82a22', '#e04a34', '#ff7a5a', '#ffb090']),
    sleeve: R(['#8a8a98', '#c4c4d0', '#e8e8f0', '#fafaff', '#ffffff']),
    leg: R(['#24180e', '#3e2a18', '#5e4226', '#7e5c36']),
    boot: R(['#1a100a', '#342014', '#523420', '#724c30']),
    hand: R(['#5a3a22', '#9a6a42', '#d0a06c', '#f0c898', '#fae2c2']),
    coat: R(['#8a8a98', '#c4c4d0', '#e8e8f0', '#fafaff', '#ffffff']),
    outline: H('#b8b8c8'),
  },
  torso(g, J, P, sp) {
    const M = sp.mat, k = sp.k, [cx, cy] = mid(J)
    block(g, cx, cy + 1 * k, 11 * k, 13 * k, 2.4, (u, v, d) => s3(M.coat, 4.2 - u * 1.2 - v * 0.6 - d * 0.6 - (Math.abs(u - 0.15) < 0.06 ? 1 : 0)))
    for (const yy of [-5, 1, 7]) ball(g, cx + 4 * k, cy + yy * k, 1.1 * k, 1.1 * k, M.cap, 3)
    block(g, J.neck[0] + 1 * k, J.neck[1] + 2 * k, 6 * k, 2.4 * k, 2, (u, v) => s3(M.cap, 3.4 - u - v)) // neckerchief
  },
  head(g, J, P, sp) {
    const M = sp.mat, k = sp.k, [hx, hy] = J.head, st = lookOf(P)
    block(g, hx, hy + 2 * k, 10 * k, 9 * k, 2.2, (u, v, d) => s3(M.skin, 4.6 - u * 0.9 - v * 0.8 - d * 0.6))
    block(g, hx, hy - 7 * k, 17 * k, 9 * k, 2.2, (u, v, d) => (v > 0.55 ? 0 : s3(M.cap, 4.6 - u * 1.1 - v * 1.1 - d * 0.6)))
    for (const [sx, sy, r] of [[-8, -9, 3], [3, -12, 3.4], [10, -7, 2.2], [-2, -6, 1.8]]) block(g, hx + sx * k, hy + sy * k, r * k, r * 0.8 * k, 2, (u, v) => s3(R(['#c8b8a8', '#f2ead8', '#ffffff']), 2.4 - u - v))
    // chef hat on top
    block(g, hx - 1 * k, hy - 19 * k, 8 * k, 6 * k, 2, (u, v, d) => s3(M.coat, 4.4 - u - v - d * 0.6))
    block(g, hx - 1 * k, hy - 14 * k, 6.5 * k, 2 * k, 4, (u, v) => s3(M.coat, 3.4 - v))
    eye(g, hx + 4 * k, hy + 2 * k, 2.6 * k, ['#2a1a0a', '#6a4220', '#a8783e'], st, M.skin[2])
    mouth(g, hx + 5 * k, hy + 7 * k, 2 * k, P.mouth)
    poly(g, [[hx + 2 * k, hy + 5 * k], [hx + 9 * k, hy + 4 * k], [hx + 11 * k, hy + 6 * k], [hx + 5 * k, hy + 6 * k]], s3(R(['#2a1a10', '#4a3020']), 1)) // moustache
  },
  weapon(g, hand, a, sp) {
    const k = sp.k, c = Math.cos(a), s = Math.sin(a), e = [hand[0] + c * 14 * k, hand[1] + s * 14 * k]
    limb(g, hand, e, 1.1 * k, 1.1 * k, STEEL)
    ball(g, e[0], e[1], 3.4 * k, 3 * k, STEEL, 4.4)
  },
}

const astronaut = {
  id: 'astronaut', name: 'Nova', species: 'astronaut', rig: 'M', k: 1,
  blurb: 'Astronaut who got lost on the way back. Loves it here.',
  skel: sk({ legR: 4.4, armR: 4, headUp: 12 }),
  mat: {
    skin: R(['#4a4e5a', '#8a90a0', '#c0c6d2', '#e0e4ec', '#f4f6fa', '#ffffff']),
    sleeve: R(['#4a4e5a', '#8a90a0', '#c0c6d2', '#e0e4ec', '#f4f6fa']),
    leg: R(['#4a4e5a', '#8a90a0', '#c0c6d2', '#e0e4ec']),
    boot: R(['#1a1e2a', '#2e3446', '#4a526a', '#6a7490']),
    hand: R(['#4a1e06', '#8a3a0e', '#c85a1a', '#f0802e', '#ffb06a']),
    visor: R(['#060a1a', '#0e1a3a', '#1e3a6a', '#3a6aa8', '#8ac0ff']),
    accent: R(['#4a1e06', '#8a3a0e', '#c85a1a', '#f0802e', '#ffb06a']),
    pack: R(['#1a1e2a', '#2e3446', '#4a526a', '#6a7490', '#9aa4c0']),
    outline: H('#8a90a0'),
  },
  back(g, J, P, sp) {
    const M = sp.mat, k = sp.k, c = J.chest
    block(g, c[0] - 9 * k, c[1] + 10 * k, 6 * k, 11 * k, 4, (u, v, d) => s3(M.pack, 4 - u - v - d * 0.6))
    if (P.thrust) for (let i = 0; i < 6; i++) block(g, c[0] - 10 * k, c[1] + 22 * k + i * 2 * k, (3 - i * 0.4) * k, 2 * k, 2, () => s3(R(['#c8300e', '#ff7a1a', '#ffd04a', '#ffffff']), 3.5 - i * 0.6))
  },
  torso(g, J, P, sp) {
    const M = sp.mat, k = sp.k, [cx, cy] = mid(J)
    block(g, cx, cy, 12 * k, 14 * k, 2.8, (u, v, d) => s3(M.skin, 4.6 - u * 1.2 - v * 0.8 - d * 0.7))
    block(g, cx + 3 * k, cy - 3 * k, 4.5 * k, 4 * k, 3, (u, v) => s3(M.pack, 3 - v))
    for (let i = 0; i < 3; i++) g.set(cx + (1.5 + i * 1.5) * k, cy - 4 * k, [H('#ff4a4a'), H('#4aff7a'), H('#ffd04a')][i])
    block(g, cx - 4 * k, cy - 8 * k, 3 * k, 2 * k, 2, () => M.accent[3])
    belt(g, J, k, 12, M.pack, M.accent)
  },
  head(g, J, P, sp) {
    const M = sp.mat, k = sp.k, [hx, hy] = J.head, st = lookOf(P)
    block(g, hx, hy, 13 * k, 13 * k, 2.1, (u, v, d) => s3(M.skin, 4.8 - u - v - d * 0.6))
    block(g, hx + 4 * k, hy + 1 * k, 8.5 * k, 7.5 * k, 2.4, (u, v, d) => (d > 0.85 ? M.accent[2] : s3(M.visor, 3.4 - u * 1.4 - v * 1.6 + (Math.abs(u + v * 0.9 + 0.3) < 0.12 ? 1.5 : 0))))
    // face seen faintly through the visor
    if (st.lid < 0.8) for (const ex of [2, 8]) block(g, hx + ex * k, hy, 1 * k, 1.4 * k, 2, () => H('#e8c0a0'))
    block(g, hx - 10 * k, hy, 2.5 * k, 4 * k, 2, (u, v) => s3(M.accent, 3 - v))
  },
  weapon: null,
}

const pirate = {
  id: 'pirate', name: 'Pepper', species: 'pirate', rig: 'M', k: 1,
  blurb: 'Pirate captain with a parrot who does the talking.',
  skel: sk({ legR: 4, armR: 3.4 }),
  mat: {
    skin: R(['#3a1a10', '#6a3a24', '#a46a44', '#d09466', '#ecbc8e', '#ffe0c0']),
    hair: R(['#2a0a06', '#4a160c', '#6e2414', '#94381e']),
    sleeve: R(['#3a0a0a', '#6a1414', '#9a2420', '#c84030', '#f06a50']),
    coat: R(['#3a0a0a', '#6a1414', '#9a2420', '#c84030', '#f06a50']),
    shirt: R(['#8a8270', '#c8bea4', '#ece4cc', '#fffaea']),
    leg: R(['#141418', '#24242e', '#3a3a48', '#565668']),
    boot: R(['#120a06', '#2a180e', '#46281a', '#683e28']),
    hand: R(['#3a1a10', '#6a3a24', '#a46a44', '#d09466', '#ecbc8e']),
    hat: R(['#0a0a10', '#1a1a24', '#2e2e3c', '#464658']),
    bird: R(['#0a3a14', '#1a6a26', '#2ea03a', '#5ad05a', '#a0f08a']),
    gold: GOLD, metal: STEEL,
    outline: H('#9a2420'),
  },
  torso(g, J, P, sp) {
    const M = sp.mat, k = sp.k, [cx, cy] = mid(J)
    block(g, cx + 1 * k, cy, 9 * k, 13 * k, 2.4, (u, v, d) => s3(M.shirt, 3.4 - u - v * 0.6 - d * 0.5))
    poly(g, [[J.chest[0] - 9 * k, J.chest[1]], [J.chest[0] - 1 * k, J.chest[1]], [J.hip[0] + 1 * k, J.hip[1] + 12 * k], [J.hip[0] - 13 * k, J.hip[1] + 13 * k]], (x, y) => s3(M.coat, 3.8 - (x - cx) / -10 - (y - cy) / 40))
    poly(g, [[J.chest[0] + 4 * k, J.chest[1]], [J.chest[0] + 9 * k, J.chest[1]], [J.hip[0] + 11 * k, J.hip[1] + 10 * k], [J.hip[0] + 6 * k, J.hip[1] + 11 * k]], (x, y) => s3(M.coat, 3 - (y - cy) / 40))
    belt(g, J, k, 11, M.hat, GOLD)
    // parrot on the far shoulder
    const px = J.shF[0] - 1 * k, py = J.shF[1] - 6 * k + Math.sin(P.t * 0.8) * 0.8
    block(g, px, py, 4 * k, 5 * k, 2, (u, v, d) => s3(M.bird, 4.2 - u - v - d * 0.6))
    ball(g, px + 1 * k, py - 5 * k, 3 * k, 3 * k, M.bird, 4.4)
    poly(g, [[px + 3 * k, py - 6 * k], [px + 7 * k, py - 4 * k], [px + 3 * k, py - 3 * k]], s3(GOLD, 3))
    g.set(px + 2 * k, py - 6 * k, INK)
    poly(g, [[px - 3 * k, py + 2 * k], [px - 6 * k, py + 9 * k], [px - 1 * k, py + 4 * k]], s3(R(['#1a4ab8', '#3a7aff']), 1))
  },
  head(g, J, P, sp) {
    const M = sp.mat, k = sp.k, [hx, hy] = J.head, st = lookOf(P)
    g.tube([[hx - 6 * k, hy - 2 * k], [hx - 9 * k, hy + 8 * k]], 3 * k, (u, d) => s3(M.hair, 3 - d * 1.6))
    block(g, hx, hy, 10 * k, 12 * k, 2.2, (u, v, d) => s3(M.skin, 4.6 - u * 0.9 - v * 0.8 - d * 0.6))
    block(g, hx + 9 * k, hy + 1 * k, 2 * k, 3 * k, 2, (u, v) => s3(M.skin, 4 - v))
    g.line(hx - 9 * k, hy - 7 * k, hx + 9 * k, hy - 3 * k, INK) // eyepatch strap
    block(g, hx + 5 * k, hy - 1 * k, 3.2 * k, 3 * k, 2, (u, v) => (u * u + v * v < 0.2 && u < 0 ? H('#3a3a4a') : INK))
    mouth(g, hx + 5 * k, hy + 6 * k, 2.4 * k, P.mouth)
    ball(g, hx - 6 * k, hy + 2 * k, 1.2 * k, 1.2 * k, GOLD, 4) // earring
    // tricorn
    poly(g, [[hx - 16 * k, hy - 6 * k], [hx - 6 * k, hy - 18 * k], [hx + 6 * k, hy - 19 * k], [hx + 15 * k, hy - 7 * k], [hx + 2 * k, hy - 9 * k]], (x, y) => s3(M.hat, 3.4 - (y - hy + 18) / 8 - (x - hx) / 30))
    poly(g, [[hx - 13 * k, hy - 8 * k], [hx + 12 * k, hy - 9 * k], [hx + 12 * k, hy - 8 * k], [hx - 13 * k, hy - 7 * k]], s3(GOLD, 3))
    block(g, hx + 1 * k, hy - 14 * k, 2.4 * k, 2 * k, 2, () => WHITE)
  },
  weapon(g, hand, a, sp) { // cutlass
    const k = sp.k, c = Math.cos(a), s = Math.sin(a), nx = -s, ny = c, pts = []
    for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([hand[0] + c * (4 + t * 26) * k + nx * t * t * 6 * k, hand[1] + s * (4 + t * 26) * k + ny * t * t * 6 * k]) }
    g.tube(pts, u => (2.6 - u * 1.8) * k, (u, d) => s3(STEEL, 4.6 - d * 2))
    ball(g, hand[0] + c * 3 * k, hand[1] + s * 3 * k, 3 * k, 3 * k, GOLD, 3.4)
  },
}

const sprout = {
  id: 'sprout', name: 'Sprout', species: 'plant', rig: 'S', k: 0.78,
  blurb: 'A sprout who walked out of its pot. Photosynthesises loudly.',
  skel: sk({ legR: 3, armR: 2.4, headUp: 13 }),
  mat: {
    skin: R(['#1a3a0e', '#2e6418', '#4a9026', '#70b83a', '#a0dc5a', '#d4f49a']),
    sleeve: R(['#1a3a0e', '#2e6418', '#4a9026', '#70b83a', '#a0dc5a']),
    leg: R(['#3a1a0a', '#6a3418', '#9a5228', '#c4743a']),
    boot: R(['#3a1a0a', '#6a3418', '#9a5228', '#c4743a']),
    hand: R(['#1a3a0e', '#2e6418', '#4a9026', '#70b83a', '#a0dc5a', '#d4f49a']),
    pot: R(['#3a1206', '#6e2a10', '#a8461e', '#d06a32', '#ec9a5a']),
    flower: R(['#8a2a4a', '#d0507a', '#ff8ab0', '#ffd0e0']),
    outline: H('#4a9026'),
  },
  torso(g, J, P, sp) { // little terracotta pot as a body
    const M = sp.mat, k = sp.k, [cx, cy] = mid(J)
    poly(g, [[cx - 10 * k, cy - 8 * k], [cx + 10 * k, cy - 8 * k], [cx + 7 * k, cy + 11 * k], [cx - 7 * k, cy + 11 * k]], (x, y) => s3(M.pot, 4 - (x - cx) / -8 - (y - cy) / 20))
    block(g, cx, cy - 8 * k, 11.5 * k, 2.6 * k, 4, (u, v) => s3(M.pot, 4.4 - u - v))
  },
  head(g, J, P, sp) {
    const M = sp.mat, k = sp.k, [hx, hy] = J.head, st = lookOf(P), w = Math.sin(P.t * 0.5) * 2
    limb(g, [hx, hy + 12 * k], [hx, hy + 4 * k], 2 * k, 2 * k, M.skin)
    for (const s of [-1, 1]) poly(g, [[hx, hy - 8 * k], [hx + s * 14 * k + w, hy - 18 * k], [hx + s * 6 * k, hy - 8 * k]], (x, y) => s3(M.skin, 3.6 - (y - hy + 12) / 6 + (Math.abs(x - hx - s * (y - hy + 8) * -0.8) < 0.8 ? -1 : 0)))
    block(g, hx, hy, 11 * k, 9.5 * k, 2.2, (u, v, d) => s3(M.skin, 4.6 - u * 0.9 - v * 0.8 - d * 0.6))
    for (let i = 0; i < 5; i++) { const a = i * 1.256 + P.t * 0.1; ball(g, hx - 7 * k + Math.cos(a) * 3 * k, hy - 8 * k + Math.sin(a) * 3 * k, 2 * k, 2 * k, M.flower, 3.6) }
    ball(g, hx - 7 * k, hy - 8 * k, 1.6 * k, 1.6 * k, GOLD, 4)
    eye(g, hx + 2 * k, hy, 3 * k, ['#0a1a06', '#2a3a14', '#4a5a2a'], st, M.skin[2])
    eye(g, hx + 9 * k, hy, 2.8 * k, ['#0a1a06', '#2a3a14', '#4a5a2a'], st, M.skin[2])
    mouth(g, hx + 6 * k, hy + 5 * k, 2 * k, P.mouth)
  },
  weapon: null,
}

const crow = {
  id: 'crow', name: 'Rook', species: 'crow', rig: 'S', k: 0.82,
  blurb: 'Crow detective. Collects shiny clues. And spoons.',
  skel: sk({ legR: 2, armR: 3, headUp: 13, headFwd: 2 }),
  mat: {
    skin: R(['#0a0a12', '#16162a', '#262846', '#3a3e66', '#5a6290', '#8a94c0']),
    sleeve: R(['#0a0a12', '#16162a', '#262846', '#3a3e66', '#5a6290']),
    sleeve2: R(['#0a0a12', '#16162a', '#262846', '#3a3e66', '#5a6290']),
    leg: R(['#6a3a06', '#b0700e', '#e8a42a', '#ffd06a']),
    boot: R(['#6a3a06', '#b0700e', '#e8a42a', '#ffd06a']),
    hand: R(['#0a0a12', '#16162a', '#262846', '#3a3e66', '#5a6290']),
    coat: R(['#2a1a0a', '#4a3018', '#6e4a26', '#966838', '#c08a50']),
    beak: R(['#6a3a06', '#b0700e', '#e8a42a', '#ffd06a']),
    outline: H('#3a3e66'),
  },
  torso(g, J, P, sp) { // trench coat
    const M = sp.mat, k = sp.k, [cx, cy] = mid(J)
    block(g, cx, cy, 10 * k, 13 * k, 2.4, (u, v, d, x, y) => s3(M.skin, 4.2 - u - v * 0.6 - d * 0.6 + strands(x, y, 4) * 0.5))
    poly(g, [[J.chest[0] - 9 * k, J.chest[1]], [J.chest[0] + 2 * k, J.chest[1]], [J.hip[0] + 6 * k, J.hip[1] + 10 * k], [J.hip[0] - 12 * k, J.hip[1] + 11 * k]], (x, y) => s3(M.coat, 3.8 - (x - cx) / -10 - (y - cy) / 40))
    block(g, J.hip[0], J.hip[1] - 1 * k, 10 * k, 2 * k, 4, (u, v) => s3(M.coat, 2 - v))
  },
  head(g, J, P, sp) {
    const M = sp.mat, k = sp.k, [hx, hy] = J.head, st = lookOf(P)
    block(g, hx, hy, 10.5 * k, 10 * k, 2.2, (u, v, d, x, y) => s3(M.skin, 4.6 - u * 0.9 - v * 0.8 - d * 0.6 + strands(x, y, 4) * 0.4))
    const open = P.mouth === 'open' || P.mouth === 'o' ? 2 * k : 0
    poly(g, [[hx + 7 * k, hy - 1 * k], [hx + 20 * k, hy + 2 * k - open * 0.3], [hx + 7 * k, hy + 3 * k]], (x, y) => s3(M.beak, 3.6 - (y - hy) / 3))
    poly(g, [[hx + 7 * k, hy + 3 * k + open * 0.3], [hx + 16 * k, hy + 4 * k + open], [hx + 7 * k, hy + 5 * k + open * 0.5]], s3(M.beak, 1.6))
    eye(g, hx + 4 * k, hy - 2 * k, 2.6 * k, ['#5a2a06', '#c8700e', '#ffc02a'], st, M.skin[3])
    // detective hat
    block(g, hx - 1 * k, hy - 8 * k, 14 * k, 2.4 * k, 2, (u, v) => s3(M.coat, 3.4 - u - v))
    block(g, hx - 1 * k, hy - 12 * k, 8 * k, 4.6 * k, 3, (u, v, d) => s3(M.coat, 4 - u * 0.8 - v * 0.8 - d * 0.5 + (Math.abs(v - 0.55) < 0.15 ? -1.5 : 0)))
  },
  weapon: null,
}

// ---------- bosses (custom bodies)
const dragon = {
  id: 'dragon', name: 'Ember', species: 'dragon', rig: 'XL', k: 1,
  blurb: 'Young red dragon. Means well. Sets things on fire anyway.',
  box: [-110, -170, 220, 180],
  mat: {
    skin: R(['#3a0a0e', '#6e1418', '#a82a24', '#d84a32', '#f47a4a', '#ffb07a']),
    belly: R(['#7a4a1a', '#c08a3a', '#ecc06a', '#fff0b0']),
    wing: R(['#2a0610', '#4e0e1a', '#7a1a26', '#a82e34']),
    horn: R(['#4a3a26', '#8a7650', '#c8b488', '#f4e8c8']),
    outline: H('#a82a24'),
  },
  custom(g, ga, P, sp) {
    const M = sp.mat, t = P.t, w = P.wing ?? 0.3, nk = P.reach ?? 0, jaw = P.jaw ?? 0, st = lookOf(P)
    const wing = (sx, sy, dark) => {
      // bat wing: an arm bone up to the wrist, three fingers fanning back, membrane scalloped between them
      const wr = [sx - 14 - w * 4, sy - 40 + w * 30]
      const fingers = [[wr[0] - 26, wr[1] - 16 + w * 20], [wr[0] - 38, wr[1] + 10 + w * 12], [wr[0] - 30, wr[1] + 34 + w * 6]]
      const pts = [[sx, sy], wr, fingers[0]]
      for (let f = 0; f < 2; f++) { const a = fingers[f], b = fingers[f + 1]; pts.push([(a[0] + b[0]) / 2 + 6, (a[1] + b[1]) / 2], b) }
      pts.push([sx - 18, sy + 18])
      poly(g, pts, (x, y) => s3(M.wing, 3.2 - dark - Math.hypot(x - wr[0], y - wr[1]) / 40 + ((x + y * 0.5) % 9 < 1 ? -0.6 : 0)))
      g.tube([[sx, sy], wr], 3, (u, d) => s3(M.skin, 3.6 - dark - d * 1.6))
      for (const f of fingers) g.tube([wr, f], u => 2 - u * 1.2, () => s3(M.horn, 2.4 - dark))
      ball(g, wr[0], wr[1], 3, 3, M.skin, 4 - dark)
      poly(g, [[wr[0] - 1, wr[1] - 3], [wr[0] + 3, wr[1] - 9], [wr[0] + 2, wr[1] - 2]], s3(M.horn, 3 - dark))
    }
    wing(10, -70, 1)
    // tail
    const tail = []
    for (let i = 0; i <= 12; i++) { const u = i / 12; tail.push([-16 - u * 58, -30 + Math.sin(u * 3 + t * 0.4) * 8 * u + u * 14]) }
    g.tube(tail, u => 10 - u * 8.5, (u, d) => s3(M.skin, 4 - d * 2 - u * 0.6))
    poly(g, [[tail[12][0], tail[12][1] - 2], [tail[12][0] - 12, tail[12][1] - 8], [tail[12][0] - 6, tail[12][1] + 6]], s3(M.horn, 2.6))
    // legs + body
    for (const [lx, d] of [[-14, 1], [20, 0]]) { limb(g, [lx, -36], [lx + 2, -12], 9, 7, M.skin, 4 - d); block(g, lx + 6, -5, 10, 5, 2.4, (u, v) => s3(M.skin, 4 - d - v)); for (let c = 0; c < 3; c++) g.set(lx + 12 + c * 2, -1, WHITE) }
    block(g, 0, -46, 34, 24, 2.2, (u, v, d, x, y) => s3(M.skin, 4.6 - u - v - d * 0.6 + ((Math.floor((x + 300) / 6) + Math.floor((y + 300) / 4)) % 2 && d > 0.3 ? -0.5 : 0)))
    block(g, 10, -36, 20, 14, 2.2, (u, v, d, x, y) => s3(M.belly, 3.4 - u * 0.6 - v - (((y + 300) % 5) < 1 ? 0.9 : 0)))
    // neck + head
    const head = [36 + nk * 10, -100 - nk * 4 + Math.sin(t * 0.4) * 1.5]
    g.tube([[16, -62], [26, -80], head], u => 12 - u * 4, (u, d) => s3(M.skin, 4.4 - d * 2))
    for (let i = 0; i < 5; i++) poly(g, [[8 + i * 6, -66 - i * 8], [4 + i * 6, -76 - i * 8], [12 + i * 6, -68 - i * 8]], s3(M.horn, 2.4))
    const [hx, hy] = head
    for (const s of [0, 1]) poly(g, [[hx - 6 + s * 6, hy - 10], [hx - 18 + s * 4, hy - 30], [hx + s * 6, hy - 12]], (x, y) => s3(M.horn, 3.4 - s - (y - hy) / -14))
    block(g, hx, hy, 15, 12, 2.2, (u, v, d) => s3(M.skin, 4.6 - u * 0.9 - v - d * 0.6))
    block(g, hx + 16, hy + 3 - jaw * 2, 12, 6, 2.4, (u, v, d) => s3(M.skin, 4.4 - u * 0.5 - v * 1.2))
    block(g, hx + 14, hy + 10 + jaw * 8, 11, 3.4, 3, (u, v) => s3(M.skin, 3.6 - v))
    if (jaw > 0.1) { block(g, hx + 15, hy + 7 + jaw * 4, 9, 2 + jaw * 4, 3, () => H('#4a0a14')); for (let i = 0; i < 4; i++) g.set(hx + 9 + i * 4, hy + 7 - jaw, WHITE) }
    g.set(hx + 25, hy, INK); g.set(hx + 25, hy + 1, INK)
    eye(g, hx + 5, hy - 3, 4, ['#6a3a06', '#e8a01a', '#fff06a'], { ...st, mood: st.mood === 'open' ? 'angry' : st.mood }, M.skin[2])
    wing(18, -70, 0)
  },
}

const kraken = {
  id: 'kraken', name: 'Kraken Jr.', species: 'kraken', rig: 'XL', k: 1,
  blurb: 'Baby kraken. Hugs ships. Ships do not enjoy it.',
  box: [-100, -150, 200, 160],
  mat: {
    skin: R(['#2a0a2a', '#4e1448', '#7a2470', '#a83a98', '#d05ac0', '#f08ae0']),
    sucker: R(['#c890b8', '#f0c8e4', '#fff0fa']),
    outline: H('#a83a98'),
  },
  custom(g, ga, P, sp) {
    const M = sp.mat, t = P.t, st = lookOf(P), raise = P.reach ?? 0
    for (let k = 0; k < 8; k++) {
      const front = k >= 6, x0 = -24 + k * 7, pts = []
      for (let i = 0; i <= 14; i++) {
        const u = i / 14, sway = Math.sin(t * 0.5 + k * 0.9 + u * 4) * 6 * u
        const lift = front ? raise : 0
        pts.push([x0 + sway + (k - 3.5) * u * 7 + lift * u * 30, -34 + u * 34 * (1 - lift) - lift * u * 40 + (u > 0.85 ? -Math.sin(t + k) * 3 : 0)])
      }
      g.tube(pts, u => 9.5 - u * 7.5, (u, d) => s3(M.skin, (k % 2 ? 4.2 : 3.6) - d * 1.6 - u * 0.3))
      for (let i = 3; i < 13; i += 3) g.set(pts[i][0] + 2, pts[i][1] + 1, M.sucker[1])
    }
    block(g, 0, -58, 29, 28, 2.1, (u, v, d, x, y) => (v > 0.6 ? 0 : s3(M.skin, 4.8 - u - v * 1.1 - d * 0.6 + (Math.sin(x * 0.5) * Math.sin(y * 0.6) > 0.7 ? 0.8 : 0))))
    for (const [sx, sy, r] of [[-15, -72, 3.6], [-6, -79, 2.2], [-19, -58, 1.8]]) ball(g, sx, sy, r, r, M.skin, 5)
    eye(g, 6, -52, 7, ['#2a0a1a', '#6a1a3a', '#c84a7a'], st, M.skin[2])
    eye(g, 22, -52, 6, ['#2a0a1a', '#6a1a3a', '#c84a7a'], st, M.skin[2])
    mouth(g, 14, -38, 3.4, P.mouth)
  },
}

export const CAST_B = [golem, elf, goblin, skeleton, cat, robot, dwarf, chef, dragon, kraken, astronaut, pirate, sprout, crow]
