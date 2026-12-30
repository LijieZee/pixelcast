// Backdrops for the stage, one per family. Banded skies (never dithered), layered depth, textured floors.
// Drawn straight into the frame's color buffer, behind everything. y = 0 is the floor line.
import { hex, mix, rand, noise, wrap } from './vendor/pixelfx/index.js'

const C = s => hex(s) >>> 0
// Loop-safe angular frequency: rounds f to a whole number of cycles per loop of D seconds (D = 0: unchanged).
const qz = (f, D) => (D ? (Math.max(1, Math.round((f * D) / (2 * Math.PI))) * 2 * Math.PI) / D : f)
const bands = (p, x0, y0, x1, y1, cols) => {
  const n = cols.length, h = (y1 - y0) / n
  for (let i = 0; i < n; i++) p.rect(x0, Math.round(y0 + i * h), x1 - x0, Math.ceil(h) + 1, cols[i])
}
const ridge = (p, x0, x1, base, amp, freq, seed, col, top = null) => {
  for (let x = x0; x <= x1; x++) {
    const hgt = amp * (0.55 + 0.45 * noise(x * freq, seed) + 0.25 * noise(x * freq * 3.1, seed + 7))
    p.rect(x, Math.round(base - hgt), 1, Math.round(hgt) + 2, col)
    if (top) p.px(x, Math.round(base - hgt), top)
  }
}

export const SCENES = {
  meadow(p, W, Hh, t, D = 0) {
    const L = -W / 2, R = W / 2, top = -Hh
    bands(p, L, top, R, -40, ['#4a86d8', '#5a96e0', '#6ea8e8', '#86bcf0', '#a2d0f4', '#c4e4f8'].map(C))
    for (let i = 0; i < 4; i++) { const cx = wrap(i * 83 + Math.sin(t * qz(0.5, D) + i) * 10, W + 80) - W / 2 - 40, cy = top + 18 + (i % 2) * 14; for (const [dx, r] of [[0, 9], [10, 12], [22, 8]]) p.ellipse(cx + dx, cy, r, r * 0.6, C('#ffffff')); p.rect(cx - 6, cy + 3, 34, 3, C('#e0eef8')) }
    p.rect(L, -40, W, 16, C('#c4e4f8')); p.rect(L, -26, W, 20, C('#6a9ac0')) // no gaps under the ridges
    ridge(p, L, R, -26, 26, 0.02, 3, C('#6a9ac0'), C('#86b2d0'))
    ridge(p, L, R, -8, 18, 0.035, 9, C('#3a8a4a'), C('#5aa85a'))
    bands(p, L, -8, R, 0, ['#4a9a3a', '#3e8a32'].map(C))
    bands(p, L, 0, R, Hh, ['#6e4a2a', '#5a3a20', '#46301a'].map(C))
    for (let x = L; x < R; x += 3) { const h = 2 + Math.round(rand(x, 3) * 3); p.rect(x, -h, 1, h, C(rand(x, 5) > 0.5 ? '#6ac04a' : '#4aa03a')) }
    for (let i = 0; i < 12; i++) { const x = L + rand(i, 11) * W, y = -3 - rand(i, 12) * 3; p.px(x, y, C(['#ffe04a', '#ffffff', '#ff8ab0'][i % 3])) }
    p.rect(L, 0, W, 1, C('#8a6038'))
  },
  dojo(p, W, Hh, t, D = 0) {
    const L = -W / 2, R = W / 2, top = -Hh
    bands(p, L, top, R, 0, ['#2a1810', '#321e14', '#3a2418', '#422a1c'].map(C))
    for (let x = L - 40; x < R; x += 46) { // shoji panels with warm light
      p.rect(x, top + 14, 40, Hh - 34, C('#2a180e'))
      for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) p.rect(x + 3 + i * 18, top + 17 + j * ((Hh - 40) / 3), 16, (Hh - 40) / 3 - 3, C(j === 0 ? '#c8a874' : '#b8966a'))
    }
    p.rect(L, top + 8, W, 6, C('#6a1a14')); p.rect(L, top + 8, W, 1, C('#9a2a1e'))
    for (let x = L + 30; x < R; x += 90) { p.rect(x, top + 14, 6, Hh - 14, C('#4a2a16')); p.rect(x + 1, top + 14, 1, Hh - 14, C('#6e4224')) }
    bands(p, L, 0, R, Hh, ['#a87a48', '#946a3c', '#805a32'].map(C))
    for (let x = L; x < R; x += 24) p.rect(x, 0, 1, Hh, C('#6e4a28'))
    p.rect(L, 0, W, 1, C('#c89a62'))
  },
  wall(p, W, Hh, t, D = 0) {
    const L = -W / 2, R = W / 2, top = -Hh
    bands(p, L, top, R, -30, ['#f0a060', '#f4b474', '#f8c88c', '#fadaa6', '#fce8c2'].map(C))
    ridge(p, L, R, -30, 14, 0.03, 4, C('#b88a7a'))
    for (let y = -34; y < 0; y += 6) for (let x = L + ((y / 6) & 1 ? 0 : 6); x < R; x += 12) { p.rect(x, y, 11, 5, C('#8a8478')); p.rect(x, y, 11, 1, C('#a8a294')) }
    for (let x = L; x < R; x += 24) { p.rect(x, -42, 14, 8, C('#8a8478')); p.rect(x, -42, 14, 1, C('#a8a294')) }
    bands(p, L, 0, R, Hh, ['#6a6458', '#5a544a', '#4a453c'].map(C))
  },
  tower(p, W, Hh, t, D = 0) {
    const L = -W / 2, R = W / 2, top = -Hh
    bands(p, L, top, R, 0, ['#140c26', '#1c1234', '#241a42', '#2e2252'].map(C))
    for (let y = top; y < 0; y += 8) for (let x = L + ((y / 8) & 1 ? 0 : 8); x < R; x += 16) { p.rect(x, y, 15, 7, C('#2a2048')); p.rect(x, y, 15, 1, C('#3a2e5e')) }
    for (const wx of [L + 40, R - 60]) { p.rect(wx, top + 16, 20, 34, C('#0a0614')); p.ellipse(wx + 10, top + 16, 10, 8, C('#0a0614')); for (let i = 0; i < 3; i++) p.px(wx + 4 + i * 6, top + 22 + i * 5, C('#ffffff')) }
    for (let i = 0; i < 5; i++) { const x = L + 20 + i * (W - 40) / 4, y = -26 - (i % 2) * 18, a = t * qz(1.3, D) + i; p.px(x, y, C('#c08aff')); p.glow(x, y, 6, C('#7a3ad8'), 0.25 + 0.15 * Math.sin(a)) }
    bands(p, L, 0, R, Hh, ['#3a2e5e', '#2e244c', '#241c3e'].map(C))
    for (let x = L; x < R; x += 20) p.rect(x, 0, 1, Hh, C('#1a1430'))
    p.ellipse(0, 3, 50, 6, C('#4a3a7a')); p.ellipse(0, 3, 44, 4, C('#3a2e5e')) // rune circle
  },
  dungeon(p, W, Hh, t, D = 0) {
    const L = -W / 2, R = W / 2, top = -Hh
    bands(p, L, top, R, 0, ['#0e0e14', '#16161e', '#1e1e28', '#262632'].map(C))
    for (let y = top; y < 0; y += 10) for (let x = L + ((y / 10) & 1 ? 0 : 10); x < R; x += 20) { p.rect(x, y, 19, 9, C('#2a2a36')); p.rect(x, y, 19, 1, C('#3a3a48')); if (rand(x, y) > 0.8) p.rect(x + 4, y + 3, 4, 2, C('#2a4a2a')) }
    for (const tx of [L + 30, R - 30]) { p.rect(tx - 2, -46, 4, 10, C('#4a3020')); const f = Math.sin(t * qz(9, D) + tx) * 1.5; p.ellipse(tx, -50 + f * 0.3, 3, 5, C('#ffb02c')); p.ellipse(tx, -49, 2, 3, C('#fff0a0')); p.glow(tx, -50, 34, C('#ff8a2a'), 0.32) }
    bands(p, L, 0, R, Hh, ['#3a3a46', '#2e2e3a', '#24242e'].map(C))
    for (let x = L; x < R; x += 16) p.rect(x, 0, 1, Hh, C('#1a1a22'))
  },
  plaza(p, W, Hh, t, D = 0) {
    const L = -W / 2, R = W / 2, top = -Hh
    bands(p, L, top, R, -40, ['#7ac0e8', '#8acaee', '#9ed6f2', '#b6e2f6'].map(C))
    for (let x = L - 10, i = 0; x < R; x += 44, i++) { // house fronts
      const h = 60 + (i % 3) * 14, col = ['#e8c49a', '#d8a07a', '#f0dcb4', '#c8a0b8'][i % 4]
      p.rect(x, -h, 40, h, C(col)); p.rect(x, -h, 40, 1, C('#ffffff'))
      p.poly([[x - 3, -h], [x + 20, -h - 16], [x + 43, -h]], C(['#b84a3a', '#8a4a6a', '#4a6a8a'][i % 3]))
      for (let wy = -h + 10; wy < -16; wy += 18) for (const wx of [6, 24]) { p.rect(x + wx, wy, 10, 10, C('#3a5a7a')); p.rect(x + wx, wy, 10, 1, C('#ffffff')); p.rect(x + wx + 4, wy, 1, 10, C('#f0e8d8')) }
      p.rect(x + 14, -16, 12, 16, C('#6a3a22'))
    }
    bands(p, L, 0, R, Hh, ['#b8a890', '#a89880', '#988870'].map(C))
    for (let y = 2; y < Hh; y += 6) for (let x = L + ((y / 6) & 1 ? 0 : 5); x < R; x += 10) p.rect(x, y, 9, 1, C('#8a7a64'))
  },
  forge(p, W, Hh, t, D = 0) {
    const L = -W / 2, R = W / 2, top = -Hh
    bands(p, L, top, R, 0, ['#1a0e0a', '#24140e', '#2e1a12', '#3a2216'].map(C))
    for (let y = top; y < 0; y += 9) for (let x = L + ((y / 9) & 1 ? 0 : 9); x < R; x += 18) { p.rect(x, y, 17, 8, C('#3a2418')); p.rect(x, y, 17, 1, C('#4e321e')) }
    const fx = R - 46 // furnace mouth
    p.rect(fx - 26, -70, 52, 70, C('#2a1a12')); p.ellipse(fx, -26, 18, 16, C('#140a06'))
    for (let i = 0; i < 6; i++) { const ox = fx - 12 + i * 5, h = 8 + Math.sin(t * qz(8, D) + i) * 3; p.ellipse(ox, -14 - h / 2, 3, h / 2, C(i % 2 ? '#ffb02c' : '#ff6a16')) }
    p.glow(fx, -22, 60, C('#ff6a16'), 0.35)
    for (const [hx, hy] of [[L + 30, -60], [L + 46, -64], [L + 62, -58]]) { p.line(hx, hy, hx, hy + 10, C('#6a5a4a')); p.rect(hx - 3, hy + 10, 7, 3, C('#8a8a96')) }
    bands(p, L, 0, R, Hh, ['#4a3a2e', '#3a2e24', '#2e241c'].map(C))
  },
  kitchen(p, W, Hh, t, D = 0) {
    const L = -W / 2, R = W / 2, top = -Hh
    bands(p, L, top, R, -30, ['#f0e2c4', '#ecdab8', '#e8d2ac'].map(C))
    for (let y = -30; y < 0; y += 8) for (let x = L; x < R; x += 8) { p.rect(x, y, 7, 7, C(((x + y) / 8) & 1 ? '#ffffff' : '#d8e8f0')) }
    for (let x = L + 10; x < R; x += 60) { p.rect(x, top + 16, 44, 4, C('#8a5a34')); for (let i = 0; i < 3; i++) p.ellipse(x + 8 + i * 14, top + 12, 5, 4, C(['#c84a3a', '#4a8a4a', '#e8c84a'][i])) }
    p.rect(L, -34, W, 4, C('#8a5a34')); p.rect(L, -34, W, 1, C('#b07a48'))
    bands(p, L, 0, R, Hh, ['#c86a4a', '#b05a3e', '#984c34'].map(C))
    for (let y = 0; y < Hh; y += 10) for (let x = L + ((y / 10) & 1 ? 0 : 10); x < R; x += 20) p.rect(x, y, 10, 10, C('#e8d8c0'))
  },
  lava(p, W, Hh, t, D = 0) {
    const L = -W / 2, R = W / 2, top = -Hh
    bands(p, L, top, R, 0, ['#1a0606', '#2a0a08', '#3e100a', '#541a0c', '#6e260e'].map(C))
    ridge(p, L, R, -20, 40, 0.02, 6, C('#1e0a08'), C('#4a1a0e'))
    for (let i = 0; i < 8; i++) { const x = L + rand(i, 3) * W, y = -wrap(t * (D ? (90 * Math.max(1, Math.round((20 * D) / 90))) / D : 20) + i * 30, 90); p.px(x + Math.sin(t * qz(2, D) + i) * 3, y, C('#ffb02c')) }
    bands(p, L, 0, R, Hh, ['#2a1410', '#1e0e0a'].map(C))
    for (let x = L; x < R; x++) { const v = noise(x * 0.08 + Math.sin(t * qz(0.5, D)) * 2, 4); if (v > 0.55) p.px(x, 2 + Math.round(v * 6), C(v > 0.7 ? '#ffd04a' : '#ff6a16')) }
  },
  sea(p, W, Hh, t, D = 0) {
    const L = -W / 2, R = W / 2, top = -Hh
    bands(p, L, top, R, -30, ['#e8885a', '#f09e6a', '#f4b47e', '#f8ca96', '#fadcb0'].map(C))
    p.ellipse(R - 60, -40, 16, 16, C('#fff0c0'))
    bands(p, L, -30, R, Hh, ['#2a6aa8', '#2460a0', '#1e5698', '#1a4a88', '#163e78', '#123268'].map(C))
    for (let y = -28; y < Hh; y += 5) for (let x = L; x < R; x += 16) { const o = Math.sin(t * qz(1.5, D) + y * 0.3 + x * 0.05) * 4; p.rect(x + o, y, 6, 1, C('#6aa8e0')) }
  },
  night(p, W, Hh, t, D = 0) {
    const L = -W / 2, R = W / 2, top = -Hh
    bands(p, L, top, R, Hh, ['#0a0a1e', '#0e0e26', '#12122e', '#161636', '#1a1a3e'].map(C))
    for (let i = 0; i < 40; i++) { const x = L + rand(i, 1) * W, y = top + rand(i, 2) * (Hh - 30), k = 0.5 + 0.5 * Math.sin(t * qz(3, D) + i); p.px(x, y, C(k > 0.7 ? '#ffffff' : '#8a8ab8')) }
    // moon with a soft halo, distant hills, pine silhouettes, moonlit grass
    p.glow(R - 54, top + 26, 34, C('#3a4a8a'), 0.5)
    p.ellipse(R - 54, top + 26, 11, 11, C('#f0ecd0')); p.ellipse(R - 51, top + 24, 9, 9, C('#fffbe8'))
    p.px(R - 58, top + 28, C('#d8d2b0')); p.px(R - 55, top + 31, C('#d8d2b0')); p.rect(R - 52, top + 29, 2, 1, C('#d8d2b0'))
    ridge(p, L, R, -22, 30, 0.018, 5, C('#1c2044'), C('#2a3060'))
    for (let i = 0; i < 9; i++) {
      const x = Math.round(L + 10 + rand(i, 21) * (W - 20)), h = 18 + Math.round(rand(i, 22) * 14)
      for (let j = 0; j < h; j++) { const w = Math.round((j / h) * 6) + 1; p.rect(x - w, -6 - h + j, w * 2 + 1, 1, C('#0e1430')); if (j % 4 === 1) p.px(x - w, -6 - h + j, C('#24305c')) }
      p.rect(x, -6, 1, 2, C('#0a0e22'))
    }
    ridge(p, L, R, -4, 8, 0.05, 13, C('#16264a'), C('#2a4a6e'))
    bands(p, L, -4, R, 0, ['#1e3a4e', '#1a3244'].map(C))
    bands(p, L, 0, R, Hh, ['#2a2a3a', '#222232', '#1a1a28'].map(C))
    for (let x = L; x < R; x += 3) { const h = 1 + Math.round(rand(x, 7) * 3); p.rect(x, -h, 1, h, C(rand(x, 8) > 0.5 ? '#3a6a7a' : '#2a5060')) }
    for (let i = 0; i < 4; i++) { const k = 0.5 + 0.5 * Math.sin(t * qz(2.4, D) + i * 1.7); if (k > 0.4) { const fx = L + rand(i, 31) * W, fy = -14 - rand(i, 32) * 30 + Math.sin(t * qz(1.3, D) + i) * 4; p.glow(fx, fy, 5, C('#a8ff6a'), 0.4 * k); p.px(fx, fy, C('#eaffc0')) } }
    p.rect(L, 0, W, 1, C('#3a3a50'))
  },
  void() {},
}
export const SCENE_NAMES = Object.keys(SCENES)
