// The cast of pixelcast. Every character is drawn from shaded shapes on a shared skeleton,
// so any compatible action can be performed by any of them.
import { INK, WHITE, H, ramp, s3, block, ball, capsule, limb, poly, eye, mouth, strands } from './kit.js'

const R = ramp
// Default skeleton (medium build). Sizes in px at k = 1.
const SKEL = { hip: 38, torso: 22, headUp: 13, headFwd: 1, shX: 3, thigh: 21, shin: 19, legR: 4, upper: 14, fore: 13, armR: 3.4 }
const sk = o => ({ ...SKEL, ...o })

// ---------- shared pieces
const lookOf = P => ({ lid: P.eyes === 'closed' ? 1 : P.lid, look: P.look, mood: P.eyes === 'closed' ? 'open' : P.eyes })

function swordW(g, hand, a, spec) {
  const c = Math.cos(a), s = Math.sin(a), M = spec.mat, L = 34 * spec.k
  const tip = [hand[0] + c * L, hand[1] + s * L]
  capsule(g, hand[0] + c * 4, hand[1] + s * 4, tip[0], tip[1], 2.2 * spec.k, 0.8, (u, q, d) => s3(M.metal, M.metal.length - 1.2 - q * 2 - (d > 0.6 && q < 0 ? -1 : 0)))
  capsule(g, hand[0] - s * 6 * spec.k + c * 3, hand[1] + c * 6 * spec.k + s * 3, hand[0] + s * 6 * spec.k + c * 3, hand[1] - c * 6 * spec.k + s * 3, 1.6, 1.6, (u, q) => s3(M.gold, 3 - q))
  limb(g, [hand[0] - c * 5, hand[1] - s * 5], [hand[0] + c * 2, hand[1] + s * 2], 1.6, 1.6, M.wood ?? R(['#2a140a', '#5a3018', '#8a5428', '#b8803e']))
}
function shieldW(g, at, spec) {
  const M = spec.mat, k = spec.k
  block(g, at[0], at[1], 9 * k, 11 * k, 2.4, (u, v, d) => (d > 0.78 ? s3(M.gold, 3.4 - u - v) : s3(M.shield, 3.2 - u * 1.2 - v * 1.1 + (Math.abs(u) < 0.12 || Math.abs(v + 0.1) < 0.1 ? 0.9 : 0))))
}

// ---------- the cast
const fox = {
  id: 'fox-courier', name: 'Pip', species: 'fox', rig: 'S', k: 0.82,
  blurb: 'Fox courier who never stops running. Red scarf, letter satchel.',
  skel: sk({ legR: 3.6, armR: 3, headUp: 14 }),
  mat: {
    skin: R(['#4a1c10', '#7e3216', '#b44e1e', '#e2752c', '#f6a050', '#ffd08a']),
    fur2: R(['#8a7e78', '#c9bfb6', '#efe8e0', '#ffffff']),
    sleeve: R(['#4a1c10', '#7e3216', '#b44e1e', '#e2752c', '#f6a050']),
    leg: R(['#2a1410', '#4a2418', '#6e3a24', '#8e5232', '#a86a42']),
    boot: R(['#1a1016', '#2e2028', '#4a3640', '#6a5258']),
    hand: R(['#1a1016', '#2e2028', '#4a3640', '#6a5258', '#8a7078']),
    scarf: R(['#4a0814', '#8a1424', '#c82a34', '#f05a4a', '#ff9a80']),
    bag: R(['#2e1a0e', '#5a3418', '#8a5426', '#b47a3c', '#d8a868']),
    outline: H('#a0522a'),
  },
  behind(g, J, P, sp) { // bushy tail
    const k = sp.k, b = [J.hip[0] - 5 * k, J.hip[1] - 2 * k], w = Math.sin(P.t * 0.4) * 3
    const pts = [b, [b[0] - 10 * k, b[1] - 4 * k + w * 0.5], [b[0] - 18 * k, b[1] - 12 * k + w], [b[0] - 20 * k, b[1] - 22 * k + w]]
    g.tube(pts, u => (3 + Math.sin(u * Math.PI) * 6) * k, (u, d) => (u > 0.78 ? s3(sp.mat.fur2, 3.2 - d * 1.6) : s3(sp.mat.skin, 4.6 - d * 2.4 - u)))
  },
  torso(g, J, P, sp) {
    const M = sp.mat, k = sp.k, cx = (J.hip[0] + J.chest[0]) / 2, cy = (J.hip[1] + J.chest[1]) / 2
    block(g, cx, cy, 9 * k, 13 * k, 2.4, (u, v, d, x, y) => (u > 0.05 && v > -0.6 ? s3(M.fur2, 3.2 - v * 0.8 - d) : s3(M.skin, 4.4 - u * 1.2 - v * 0.6 + strands(x, y, 5) * 0.6)))
    // satchel strap + bag at the far hip
    g.line(J.chest[0] + 6 * k, J.chest[1] + 2 * k, J.hip[0] - 7 * k, J.hip[1] - 1 * k, M.bag[1])
    g.line(J.chest[0] + 6 * k, J.chest[1] + 3 * k, J.hip[0] - 7 * k, J.hip[1], M.bag[3])
    block(g, J.hip[0] - 8 * k, J.hip[1] + 1 * k, 5.5 * k, 4.5 * k, 3, (u, v) => s3(M.bag, 3.4 - u * 0.8 - v * 1.2 - (Math.abs(v + 0.3) < 0.15 ? 1.2 : 0)))
    // scarf
    const nk = J.neck, fl = Math.sin(P.t * 0.55) * 2
    block(g, nk[0], nk[1] + 1 * k, 8 * k, 3.4 * k, 2, (u, v) => s3(M.scarf, 3.6 - u - v * 1.4))
    poly(g, [[nk[0] - 6 * k, nk[1]], [nk[0] - 17 * k, nk[1] + 2 * k + fl], [nk[0] - 18 * k, nk[1] + 6 * k + fl], [nk[0] - 5 * k, nk[1] + 3 * k]], (x, y) => s3(M.scarf, 2.6 + ((x + y) % 5 < 1.2 ? -0.8 : 0)))
  },
  head(g, J, P, sp) {
    const M = sp.mat, k = sp.k, [hx, hy] = J.head, st = lookOf(P)
    for (const [ex, sc] of [[-7, 0.9], [5, 1]]) { // ears
      poly(g, [[hx + ex * k - 5 * k, hy - 8 * k], [hx + ex * k + 1 * k, hy - 22 * k * sc], [hx + ex * k + 6 * k, hy - 7 * k]], (x, y) => s3(M.skin, 4.4 - (x - hx) / 10 - (y - hy + 14) / 10))
      poly(g, [[hx + ex * k - 2 * k, hy - 9 * k], [hx + ex * k + 1 * k, hy - 18 * k * sc], [hx + ex * k + 3 * k, hy - 9 * k]], M.skin[0])
    }
    block(g, hx, hy, 12 * k, 11 * k, 2.2, (u, v, d, x, y) => s3(M.skin, 4.6 - u * 1.1 - v * 0.9 - d * 0.6 + strands(x, y, 6) * 0.5))
    // cheek fur + muzzle
    block(g, hx + 6 * k, hy + 4 * k, 8 * k, 5 * k, 2, (u, v, d) => s3(M.fur2, 3.4 - u * 0.4 - v * 1.2 - d * 0.5))
    block(g, hx + 13 * k, hy + 3 * k, 5 * k, 3.6 * k, 2.2, (u, v) => s3(M.fur2, 3.2 - u * 0.6 - v * 1.3))
    ball(g, hx + 17.5 * k, hy + 1.5 * k, 2.2 * k, 1.8 * k, R(['#0a0610', '#2a2030', '#5a4a60']), 2)
    mouth(g, hx + 13 * k, hy + 6 * k, 2.5 * k, P.mouth)
    eye(g, hx + 5 * k, hy - 2 * k, 3.6 * k, ['#5a2a0a', '#b86a1a', '#f0b03a'], st, M.skin[1])
  },
  weapon: null,
}

const frog = {
  id: 'frog-knight', name: 'Sir Ribbit', species: 'frog', rig: 'M', k: 1,
  blurb: 'Frog knight of the lily court. Leaf shield, polite but fierce.',
  skel: sk({ hip: 34, torso: 20, headUp: 11, headFwd: 2, shX: 4, thigh: 19, shin: 17, legR: 4.4, armR: 3.4 }),
  mat: {
    skin: R(['#173a14', '#25601e', '#3a8a2c', '#5cb43a', '#8ad85a', '#c6f08a']),
    belly: R(['#6a7a2a', '#a8b84a', '#d6e07a', '#f4f6b8']),
    sleeve: R(['#1a2236', '#2c3a58', '#46587e', '#6a80a8', '#9ab0d0']),
    sleeve2: R(['#173a14', '#25601e', '#3a8a2c', '#5cb43a', '#8ad85a']),
    leg: R(['#173a14', '#25601e', '#3a8a2c', '#5cb43a', '#8ad85a']),
    boot: R(['#1a1218', '#2e2430', '#4e4050', '#766a78']),
    hand: R(['#173a14', '#25601e', '#3a8a2c', '#5cb43a', '#8ad85a', '#c6f08a']),
    metal: R(['#2a3040', '#4a5468', '#7a869c', '#aab6c8', '#dfe8f2', '#ffffff']),
    gold: R(['#4a2a06', '#8a5a12', '#c8921c', '#f0c84a', '#fff0a0']),
    shield: R(['#14361a', '#215a2a', '#33803a', '#4ea84a', '#7ad06a']),
    cape: R(['#2a0a20', '#4e1236', '#7a1e50', '#a8306a', '#d0508a']),
    outline: H('#3a7a2a'),
  },
  behind(g, J, P, sp) { // short cape
    const M = sp.mat, k = sp.k, s = J.chest, w = Math.sin(P.t * 0.5) * 2
    poly(g, [[s[0] - 4 * k, s[1]], [s[0] + 3 * k, s[1]], [J.hip[0] - 4 * k, J.hip[1] + 6 * k], [J.hip[0] - 15 * k + w, J.hip[1] + 4 * k], [s[0] - 10 * k + w * 0.5, s[1] + 6 * k]], (x, y) => s3(M.cape, 3 - (x - s[0]) / -12 + ((x * 0.7 + y) % 6 < 1 ? -0.9 : 0)))
  },
  torso(g, J, P, sp) {
    const M = sp.mat, k = sp.k, cx = (J.hip[0] + J.chest[0]) / 2, cy = (J.hip[1] + J.chest[1]) / 2 + 1
    block(g, cx, cy, 11 * k, 12.5 * k, 2.2, (u, v, d) => (u > -0.1 ? s3(M.belly, 3.2 - u * 0.5 - v * 0.9 - d * 0.6) : s3(M.skin, 4.4 - u - v * 0.8 - d * 0.6)))
    // breastplate + belt
    block(g, cx + 1 * k, cy - 5 * k, 9 * k, 6 * k, 2.4, (u, v, d) => s3(M.metal, 4.2 - u * 1.4 - v * 1.4 - d + (Math.abs(u - 0.1) < 0.08 ? 1 : 0)))
    block(g, cx, J.hip[1] - 1 * k, 11 * k, 2.2 * k, 4, (u, v) => (Math.abs(u - 0.3) < 0.12 ? s3(M.gold, 3.5 - v) : s3(R(['#2a1408', '#4e2a12', '#76421e']), 2 - v)))
  },
  back(g, J, P, sp) { shieldW(g, [J.fh[0] - 2 * sp.k, J.fh[1] - 2 * sp.k], sp) },
  head(g, J, P, sp) {
    const M = sp.mat, k = sp.k, [hx, hy] = J.head, st = lookOf(P)
    block(g, hx + 2 * k, hy + 2 * k, 15 * k, 10 * k, 2.3, (u, v, d) => (v > 0.25 ? s3(M.belly, 3 - u * 0.4 - (v - 0.25) * 1.5) : s3(M.skin, 4.6 - u * 0.9 - v * 1.1 - d * 0.5)))
    for (const [ex, ey] of [[-4, -8], [8, -9]]) ball(g, hx + ex * k, hy + ey * k, 6 * k, 6 * k, M.skin, 4.6)
    eye(g, hx - 4 * k, hy - 9 * k, 3.8 * k, ['#3a2a06', '#a07a10', '#e8c83a'], st, M.skin[2])
    eye(g, hx + 8 * k, hy - 10 * k, 4 * k, ['#3a2a06', '#a07a10', '#e8c83a'], st, M.skin[2])
    g.line(hx - 6 * k, hy + 4 * k, hx + 16 * k, hy + 3 * k, INK)
    if (P.mouth === 'open' || P.mouth === 'o') mouth(g, hx + 8 * k, hy + 6 * k, 6 * k, 'open')
    else for (let i = 0; i < 4; i++) g.set(hx + 14 * k + i, hy + 2 * k + (i > 1 ? 1 : 0), INK)
    // tiny crown
    poly(g, [[hx - 2 * k, hy - 9 * k], [hx + 0 * k, hy - 15 * k], [hx + 2 * k, hy - 11 * k], [hx + 4 * k, hy - 16 * k], [hx + 6 * k, hy - 11 * k], [hx + 8 * k, hy - 15 * k], [hx + 9 * k, hy - 9 * k]], (x, y) => s3(M.gold, 4 - (x - hx) / 12 - (y - hy + 12) / 6))
  },
  weapon: swordW,
}

const brawler = {
  id: 'brawler', name: 'Kora', species: 'human', rig: 'M', k: 1,
  blurb: 'Street brawler with taped gloves and a high ponytail.',
  skel: sk({ legR: 4, armR: 3.6 }),
  mat: {
    skin: R(['#3a1a10', '#6a3420', '#9a5634', '#c8824e', '#e8aa74', '#ffd4a8']),
    hair: R(['#0e0810', '#1e1420', '#34242e', '#4e3640', '#6a4c54']),
    sleeve: R(['#3a1a10', '#6a3420', '#9a5634', '#c8824e', '#e8aa74']),
    top: R(['#3a0612', '#6e0e22', '#a81c32', '#d8344a', '#f86a70']),
    leg: R(['#0e1430', '#1a2450', '#2a3a74', '#3e5498', '#5a74ba']),
    boot: R(['#101014', '#202028', '#38384a', '#585868']),
    hand: R(['#2a2430', '#4a4458', '#7a7488', '#b8b4c4', '#eae8f0', '#ffffff']),
    belt: R(['#2a1a06', '#4a3010', '#7a521e', '#b07a30']),
    outline: H('#8a4a2a'),
  },
  behind(g, J, P, sp) { // ponytail
    const M = sp.mat, k = sp.k, [hx, hy] = J.head, w = Math.sin(P.t * 0.6) * 3
    g.tube([[hx - 6 * k, hy - 9 * k], [hx - 14 * k, hy - 8 * k + w * 0.3], [hx - 20 * k, hy - 2 * k + w], [hx - 22 * k, hy + 8 * k + w]], u => (3.6 - u * 2.2) * k, (u, d) => s3(M.hair, 4 - d * 2.4 - u))
  },
  torso(g, J, P, sp) {
    const M = sp.mat, k = sp.k, cx = (J.hip[0] + J.chest[0]) / 2, cy = (J.hip[1] + J.chest[1]) / 2
    block(g, cx, cy + 4 * k, 9 * k, 9 * k, 2.2, (u, v, d) => s3(M.skin, 4.2 - u - v * 0.6 - d * 0.6 + (Math.abs(u) < 0.06 && v > -0.3 ? -0.9 : 0)))
    block(g, cx + 0.5 * k, cy - 4 * k, 10 * k, 8 * k, 2.4, (u, v, d) => s3(M.top, 4 - u * 1.2 - v * 1 - d * 0.6 + (v > 0.7 ? -1 : 0)))
    block(g, J.hip[0], J.hip[1] - 1 * k, 10 * k, 2.4 * k, 4, (u, v) => (Math.abs(u - 0.2) < 0.15 ? s3(R(['#6a5a1a', '#c8b04a', '#fff0a0']), 2 - v) : s3(M.belt, 2.6 - v)))
  },
  head(g, J, P, sp) {
    const M = sp.mat, k = sp.k, [hx, hy] = J.head, st = lookOf(P)
    block(g, hx, hy, 10 * k, 12 * k, 2.2, (u, v, d) => s3(M.skin, 4.6 - u * 0.9 - v * 0.8 - d * 0.6))
    block(g, hx + 9 * k, hy + 1 * k, 2 * k, 3 * k, 2, (u, v) => s3(M.skin, 4 - v)) // nose
    // hair: cap with strands + fringe
    block(g, hx - 2 * k, hy - 7 * k, 11 * k, 7 * k, 2, (u, v, d, x, y) => (v > 0.35 && u > 0.1 ? 0 : s3(M.hair, 3.4 - u * 0.8 - v * 0.8 + strands(x, y, 5))))
    poly(g, [[hx - 12 * k, hy - 6 * k], [hx - 9 * k, hy + 6 * k], [hx - 5 * k, hy - 2 * k]], s3(M.hair, 2))
    ball(g, hx - 6 * k, hy - 10 * k, 3 * k, 3 * k, R(['#6a0e1a', '#c82a3a', '#f86a6a']), 2) // hair tie
    eye(g, hx + 4 * k, hy - 1 * k, 3 * k, ['#1a0e06', '#5a3414', '#9a6a2a'], st, M.skin[2])
    g.line(hx + 1 * k, hy - 5 * k, hx + 7 * k, hy - 6 * k + (P.eyes === 'angry' ? 2 : 0), M.hair[1])
    mouth(g, hx + 5 * k, hy + 6 * k, 2.4 * k, P.mouth)
    g.set(hx - 3 * k, hy + 1 * k, M.skin[2]) // ear hint
  },
  weapon: null,
}

const witch = {
  id: 'witch', name: 'Vela', species: 'witch', rig: 'M', k: 1,
  blurb: 'Lantern witch. Reads the weather in her lamp light.',
  skel: sk({ shX: 3, legR: 3.4 }),
  mat: {
    skin: R(['#4a2a2a', '#8a5a4e', '#c08a74', '#e8b49a', '#f8d4bc', '#fff0e2']),
    hair: R(['#2a1030', '#4a1a52', '#6e2a74', '#9a4a9a', '#c07ac0']),
    sleeve: R(['#160c26', '#26163e', '#3a2460', '#523888', '#7254ac']),
    robe: R(['#160c26', '#26163e', '#3a2460', '#523888', '#7254ac', '#9a80d0']),
    leg: R(['#160c26', '#26163e', '#3a2460', '#523888']),
    boot: R(['#120a0e', '#24161e', '#3e2a34', '#5e4650']),
    hand: R(['#4a2a2a', '#8a5a4e', '#c08a74', '#e8b49a', '#f8d4bc']),
    glow: R(['#7a3a06', '#c8700e', '#f8a82a', '#ffd86a', '#fff6c0', '#ffffff']),
    wood: R(['#2a140a', '#4a2412', '#6e3a1c', '#92562a', '#b8783e']),
    gold: R(['#4a2a06', '#8a5a12', '#c8921c', '#f0c84a', '#fff0a0']),
    outline: H('#6a4aa0'),
  },
  torso(g, J, P, sp) { // robe down to the ankles
    const M = sp.mat, k = sp.k, c = J.chest, sw = Math.sin(P.t * 0.4) * 1.5 + (J.nf[0] - J.ff[0]) * 0.25
    poly(g, [[c[0] - 7 * k, c[1]], [c[0] + 7 * k, c[1]], [J.hip[0] + 13 * k + sw, -3], [J.hip[0] - 14 * k + sw * 0.5, -3]], (x, y) => s3(M.robe, 4.2 - (x - c[0]) / -9 - (y - c[1]) / 60 + ((x * 0.4 - y * 0.15) % 5 < 0.9 ? -0.9 : 0)))
    for (let i = -14; i <= 13; i++) g.set(J.hip[0] + i * k + sw * 0.7, -3, M.gold[2])
    block(g, J.hip[0], J.hip[1] - 2 * k, 9 * k, 2 * k, 4, (u, v) => s3(M.gold, 3 - v - u * 0.5))
  },
  overLegs() {},
  head(g, J, P, sp) {
    const M = sp.mat, k = sp.k, [hx, hy] = J.head, st = lookOf(P)
    g.tube([[hx - 8 * k, hy - 4 * k], [hx - 11 * k, hy + 6 * k], [hx - 9 * k, hy + 14 * k]], 3.4 * k, (u, d) => s3(M.hair, 3.6 - d * 2 - u)) // hair down the back
    block(g, hx + 1 * k, hy + 1 * k, 10 * k, 11 * k, 2.2, (u, v, d) => s3(M.skin, 4.6 - u * 0.9 - v * 0.8 - d * 0.6))
    block(g, hx - 1 * k, hy - 5 * k, 11 * k, 5 * k, 2, (u, v, d, x, y) => (v > 0.2 && u > 0.25 ? 0 : s3(M.hair, 3.2 - u * 0.8 + strands(x, y, 5))))
    eye(g, hx + 5 * k, hy, 3.2 * k, ['#1a3a3a', '#2a8a7a', '#6ad8c0'], st, M.skin[2])
    mouth(g, hx + 6 * k, hy + 7 * k, 2 * k, P.mouth)
    g.set(hx + 10 * k, hy + 3 * k, M.skin[2])
    // wide hat with a bent tip
    block(g, hx, hy - 9 * k, 19 * k, 3.2 * k, 2, (u, v) => s3(M.robe, 3.4 - u * 0.8 - v * 1.4))
    const tip = Math.sin(P.t * 0.3) * 2
    poly(g, [[hx - 10 * k, hy - 10 * k], [hx + 9 * k, hy - 10 * k], [hx + 3 * k, hy - 24 * k], [hx - 6 * k + tip, hy - 33 * k], [hx - 4 * k, hy - 22 * k]], (x, y) => s3(M.robe, 4 - (x - hx) / -8 - (y - hy) / -30))
    block(g, hx - 1 * k, hy - 12 * k, 9.5 * k, 1.6 * k, 4, (u) => s3(M.gold, 3.6 - u))
  },
  weapon(g, hand, a, sp, J, P) { // lantern staff, lantern hangs from the top
    const M = sp.mat, k = sp.k, top = [hand[0] + 2 * k, hand[1] - 30 * k], bot = [hand[0] - 1 * k, hand[1] + 16 * k]
    limb(g, bot, top, 1.6 * k, 1.4 * k, M.wood)
    g.line(top[0], top[1], top[0] + 6 * k, top[1] + 2 * k, M.wood[1])
    const lx = top[0] + 6 * k, ly = top[1] + 7 * k + Math.sin(P.t * 0.5) * 0.8
    block(g, lx, ly, 3.4 * k, 4.6 * k, 3, (u, v, d) => (Math.abs(u) > 0.7 || Math.abs(v) > 0.78 ? s3(M.gold, 2.5 - v) : s3(M.glow, 5 - d * 3)))
  },
}

const orc = {
  id: 'orc', name: 'Tank', species: 'orc', rig: 'L', k: 1.22,
  blurb: 'Orc in mismatched plate. Slow to anger, impossible to stop.',
  skel: sk({ hip: 34, torso: 24, headUp: 12, headFwd: 3, shX: 6, legR: 5.4, armR: 5, thigh: 19, shin: 17 }),
  box: [-90, -170, 180, 180],
  mat: {
    skin: R(['#1a2a10', '#2e481a', '#4a6e2a', '#6a9440', '#92ba5a', '#c4e08a']),
    sleeve: R(['#1a2a10', '#2e481a', '#4a6e2a', '#6a9440', '#92ba5a']),
    leg: R(['#1a1410', '#2e241c', '#4a3a2c', '#6a5440', '#8a7058']),
    boot: R(['#141418', '#2a2a32', '#464652', '#6a6a7a']),
    hand: R(['#1a2a10', '#2e481a', '#4a6e2a', '#6a9440', '#92ba5a']),
    metal: R(['#1a1e28', '#343a4a', '#565e72', '#7e889c', '#b0bac8', '#e8eef6']),
    rust: R(['#3a1208', '#6a2410', '#9a3e1a', '#c8622a']),
    cloth: R(['#3a0a0a', '#6a1414', '#9a2420', '#c84030']),
    wood: R(['#2a140a', '#4a2412', '#6e3a1c', '#92562a']),
    outline: H('#4a6e2a'),
  },
  torso(g, J, P, sp) {
    const M = sp.mat, k = sp.k, cx = (J.hip[0] + J.chest[0]) / 2, cy = (J.hip[1] + J.chest[1]) / 2
    block(g, cx, cy, 14 * k, 15 * k, 2.6, (u, v, d) => s3(M.skin, 4.2 - u - v * 0.7 - d * 0.6))
    block(g, cx + 1 * k, cy - 3 * k, 13 * k, 10 * k, 3, (u, v, d, x, y) => {
      const plate = Math.abs(((y - cy) / k + 40) % 7 - 3.5) < 0.6
      return s3(M.metal, 4.4 - u * 1.4 - v * 1.2 - d * 0.8 - (plate ? 1.2 : 0) - (Math.sin(x * 1.7 + y * 2.3) > 0.93 ? 1.6 : 0))
    })
    block(g, J.chest[0] - 9 * k, J.chest[1] + 2 * k, 7 * k, 5 * k, 2, (u, v, d) => s3(M.metal, 4.4 - u - v * 1.3 - d)) // pauldron
    for (const sx of [-6, 0, 6]) ball(g, J.chest[0] - 9 * k + sx * 0.6 * k, J.chest[1] - 1 * k, 1, 1, M.metal, 5)
    poly(g, [[J.hip[0] - 10 * k, J.hip[1] - 1 * k], [J.hip[0] + 10 * k, J.hip[1] - 1 * k], [J.hip[0] + 7 * k, J.hip[1] + 11 * k], [J.hip[0] - 1 * k, J.hip[1] + 8 * k], [J.hip[0] - 8 * k, J.hip[1] + 11 * k]], (x, y) => s3(M.cloth, 3.2 - (x - J.hip[0]) / -12 - (y - J.hip[1]) / 14))
    block(g, J.hip[0], J.hip[1] - 1 * k, 11 * k, 2.4 * k, 4, (u, v) => (Math.abs(u) < 0.18 ? s3(M.metal, 4.4 - v) : s3(M.leg, 2.6 - v)))
  },
  head(g, J, P, sp) {
    const M = sp.mat, k = sp.k, [hx, hy] = J.head, st = lookOf(P)
    block(g, hx, hy, 11 * k, 11 * k, 2.6, (u, v, d) => s3(M.skin, 4.6 - u * 0.9 - v * 0.8 - d * 0.6))
    block(g, hx + 5 * k, hy + 6 * k, 8 * k, 4.5 * k, 2.4, (u, v, d) => s3(M.skin, 4 - u * 0.6 - v * 1.2)) // jaw
    for (const tx of [3, 9]) poly(g, [[hx + tx * k, hy + 4 * k], [hx + (tx + 2) * k, hy - 1 * k], [hx + (tx + 3) * k, hy + 4 * k]], (x, y) => s3(R(['#8a7a5a', '#d8ccaa', '#fff8e0']), 2.4 - (y - hy) / 4))
    poly(g, [[hx - 9 * k, hy - 2 * k], [hx - 17 * k, hy - 6 * k], [hx - 9 * k, hy + 3 * k]], s3(M.skin, 3)) // ear
    // helmet
    block(g, hx - 1 * k, hy - 6 * k, 12 * k, 7.5 * k, 2.4, (u, v, d) => (v > 0.45 ? 0 : s3(M.metal, 4.4 - u * 1.2 - v * 1.2 - d * 0.8 + (Math.abs(u + 0.1) < 0.07 ? 1 : 0))))
    for (const s of [-1, 1]) poly(g, [[hx + s * 7 * k - 2 * k, hy - 10 * k], [hx + s * 14 * k, hy - 19 * k], [hx + s * 9 * k + 2 * k, hy - 9 * k]], (x, y) => s3(R(['#6a5a3a', '#b8a67a', '#ece0c0', '#ffffff']), 2.6 - (y - hy + 10) / -8))
    eye(g, hx + 5 * k, hy - 1 * k, 2.6 * k, ['#5a0a06', '#c8200e', '#ff6a2a'], { ...st, mood: st.mood === 'open' ? 'angry' : st.mood }, M.skin[1])
  },
  weapon(g, hand, a, sp) { // big axe
    const M = sp.mat, k = sp.k, c = Math.cos(a), s = Math.sin(a)
    const top = [hand[0] + c * 26 * k, hand[1] + s * 26 * k]
    limb(g, [hand[0] - c * 8 * k, hand[1] - s * 8 * k], top, 2 * k, 2 * k, M.wood)
    const nx = -s, ny = c
    poly(g, [[top[0] - c * 2 * k, top[1] - s * 2 * k], [top[0] + nx * 12 * k - c * 6 * k, top[1] + ny * 12 * k - s * 6 * k], [top[0] + nx * 14 * k + c * 6 * k, top[1] + ny * 14 * k + s * 6 * k], [top[0] + c * 4 * k, top[1] + s * 4 * k]], (x, y) => s3(M.metal, 4.6 - (x - top[0]) / -12 - (y - top[1]) / 12))
  },
}

const slime = {
  id: 'slime', name: 'Blop', species: 'slime', rig: 'blob', k: 1,
  blurb: 'A friendly slime. Bounces when happy, splats when hit.',
  mat: { skin: R(['#0e4a36', '#1a7a56', '#2aa878', '#4ad09a', '#8af0c4', '#d8fff0']), outline: H('#2aa878') },
  box: [-60, -80, 120, 90],
  custom(g, ga, P, sp) {
    const M = sp.mat, sq = P.squash ?? 0, W = 22 * (1 + 0.4 * sq), Hh = 19 * (1 - 0.4 * sq), t = P.t
    block(g, 0, -Hh, W, Hh, 2.2, (u, v, d, x, y) => {
      if (v > 0.9 && Math.abs(u) > 0.92) return 0
      const wob = Math.sin(x * 0.4 + t * 0.6) * 0.15
      return s3(M.skin, 4.8 - u * 0.9 - v * 1.2 - d * 0.9 + wob + (v > 0.7 ? -1 : 0))
    })
    for (const [bx, by, br] of [[-9, -10, 2.4], [6, -6, 1.6], [-2, -4, 1.2]]) ball(g, bx + Math.sin(t * 0.3 + bx) * 1.5, by * (1 - sq * 0.3), br, br, M.skin, 5)
    block(g, -10, -Hh * 1.55, 5, 3, 2, (u, v) => (u * u + v * v < 0.5 ? WHITE : s3(M.skin, 5)))
    const st = lookOf(P), ey = -Hh * 1.1
    eye(g, 3, ey, 4, ['#0a1a14', '#1a3a2a', '#2a5a40'], st, M.skin[3])
    eye(g, 14, ey, 4, ['#0a1a14', '#1a3a2a', '#2a5a40'], st, M.skin[3])
    mouth(g, 9, ey + 7, 3, P.mouth)
    ball(g, -1, ey + 5, 2.6, 1.4, R(['#d8406a', '#ff7aa0']), 1); ball(g, 19, ey + 5, 2, 1.2, R(['#d8406a', '#ff7aa0']), 1)
  },
}

export const CAST_A = [fox, frog, brawler, witch, orc, slime]
export { SKEL, sk, lookOf, swordW, shieldW }
