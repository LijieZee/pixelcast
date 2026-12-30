// Palette variants: every ramp of a character is re-hued, keeping its light steps.
import { hex } from '../vendor/pixelfx/index.js'

const unpack = c => [c & 255, (c >>> 8) & 255, (c >>> 16) & 255]
const pack = (r, g, b) => (0xff000000 | (b << 16) | (g << 8) | r) >>> 0
function hsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2
  if (mx === mn) return [0, 0, l]
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn)
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, s, l]
}
function rgb(h, s, l) {
  h = ((h % 360) + 360) % 360; s = Math.min(1, Math.max(0, s)); l = Math.min(1, Math.max(0, l))
  const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l)
  const f = n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))))
  return pack(f(0), f(8), f(4))
}
const MOODS = {
  dusk: (h, s, l) => [h + (h < 70 || h > 300 ? -14 : 38), s * 0.78, l * 0.9 + 0.02],
  neon: (h, s, l) => [h + 145, Math.min(1, s * 1.3 + 0.12), l],
}
// Human skin keeps its tone in every palette.
const KEEP = new Set(['skin', 'hand'])
export function variantOf(spec, mood) {
  const fn = MOODS[mood], humanish = ['human', 'elf', 'witch', 'dwarf', 'pirate'].includes(spec.species)
  const mat = {}
  for (const [k, v] of Object.entries(spec.mat)) {
    const tweak = c => { const [h, s, l] = hsl(unpack(c)); return rgb(...fn(h, s, l)) }
    if (humanish && KEEP.has(k)) mat[k] = v
    else mat[k] = Array.isArray(v) ? v.map(tweak) : typeof v === 'number' ? tweak(v) : v
  }
  return { ...spec, mat }
}
