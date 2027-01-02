// Animated GIF export: one loop of a piece as a looping GIF89a, with no dependencies (works in the browser and in Node).
import { byId } from '../pieces/index.js'
import { renderFrame, toRGBA } from '../stage.js'

/**
 * toGif(piece, { cast, palette, fps = 15, bg = 'scene' | 'none', scale = 2 }) → Uint8Array (GIF bytes).
 * In a browser: new Blob([toGif(...)], { type: 'image/gif' }).
 */
export function toGif(piece, opts = {}) {
  const pc = typeof piece === 'string' ? byId[piece] : piece
  if (!pc) throw new Error(`pixelcast: unknown piece "${piece}"`)
  const fps = opts.fps ?? 15, s = Math.max(1, Math.round(opts.scale ?? 2)), bg = opts.bg ?? 'scene'
  const n = Math.max(1, Math.round(pc.duration * fps)), [w, h] = pc.size
  const frames = []
  for (let i = 0; i < n; i++) frames.push(toRGBA(renderFrame(pc, i / fps, { cast: opts.cast, palette: opts.palette, bg })).slice())
  const { pal, index, transparent } = palette(frames)
  const out = new Bytes()
  out.str('GIF89a'); out.u16(w * s); out.u16(h * s); out.push(0xf7, 0, 0)              // global table of 256 colours
  for (let i = 0; i < 256; i++) out.push(pal[i * 3], pal[i * 3 + 1], pal[i * 3 + 2])
  out.push(0x21, 0xff, 11); out.str('NETSCAPE2.0'); out.push(3, 1, 0, 0, 0)            // loop forever
  let clock = 0
  for (const px of frames) {
    const next = clock + 100 / fps, delay = Math.round(next) - Math.round(clock); clock = next // centiseconds, kept in step with fps
    out.push(0x21, 0xf9, 4, transparent ? 0x09 : 0x04); out.u16(delay); out.push(transparent ? 255 : 0, 0)
    out.push(0x2c); out.u16(0); out.u16(0); out.u16(w * s); out.u16(h * s); out.push(0)
    const idx = new Uint8Array(w * s * h * s)
    for (let y = 0; y < h * s; y++) for (let x = 0; x < w * s; x++) idx[y * w * s + x] = index(px, ((y / s | 0) * w + (x / s | 0)) * 4)
    out.push(8); lzw(idx, out)
  }
  out.push(0x3b)
  return out.bytes()
}

// Up to 255 colours (index 255 = transparent), shared by all frames. Pixel art rarely needs more; past that the most used win and the rest map to the nearest.
// shortcut: one global palette; glow-heavy pieces lose a few blended shades. Upgrade to a local palette per frame if anyone sees banding.
function palette(frames) {
  const count = new Map(); let transparent = false
  for (const px of frames) for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 128) { transparent = true; continue }
    const k = px[i] << 16 | px[i + 1] << 8 | px[i + 2]; count.set(k, (count.get(k) ?? 0) + 1)
  }
  const keep = [...count].sort((a, b) => b[1] - a[1]).slice(0, 255).map(e => e[0])
  const pal = new Uint8Array(768), slot = new Map()
  keep.forEach((k, i) => { pal.set([k >> 16, k >> 8 & 255, k & 255], i * 3); slot.set(k, i) })
  const index = (px, i) => {
    if (px[i + 3] < 128) return 255
    const k = px[i] << 16 | px[i + 1] << 8 | px[i + 2]; let j = slot.get(k)
    if (j === undefined) {                                                              // nearest kept colour, remembered
      let best = Infinity; j = 0
      keep.forEach((c, n) => { const d = ((c >> 16) - px[i]) ** 2 + ((c >> 8 & 255) - px[i + 1]) ** 2 + ((c & 255) - px[i + 2]) ** 2; if (d < best) { best = d; j = n } })
      slot.set(k, j)
    }
    return j
  }
  return { pal, index, transparent }
}

// GIF LZW with 8-bit minimum code size, written as 255-byte sub-blocks.
function lzw(idx, out) {
  const data = []; let acc = 0, bits = 0
  const emit = (code, size) => { acc |= code << bits; bits += size; while (bits >= 8) { data.push(acc & 255); acc >>>= 8; bits -= 8 } }
  const CLEAR = 256, EOI = 257
  let size = 9, next = 258, dict = new Map(), prefix = idx[0]
  emit(CLEAR, size)
  for (let i = 1; i < idx.length; i++) {
    const k = idx[i], key = prefix << 8 | k, hit = dict.get(key)
    if (hit !== undefined) { prefix = hit; continue }
    emit(prefix, size)
    if (next === 4096) { emit(CLEAR, size); dict = new Map(); size = 9; next = 258 }
    else { if (next >= 1 << size) size++; dict.set(key, next++) }
    prefix = k
  }
  emit(prefix, size); emit(EOI, size)
  if (bits) data.push(acc & 255)
  for (let i = 0; i < data.length; i += 255) { const b = data.slice(i, i + 255); out.push(b.length, ...b) }
  out.push(0)
}

class Bytes {
  constructor() { this.a = [] }
  push(...v) { for (const x of v) this.a.push(x) }
  u16(v) { this.a.push(v & 255, v >> 8 & 255) }
  str(s) { for (const c of s) this.a.push(c.charCodeAt(0)) }
  bytes() { return Uint8Array.from(this.a) }
}
