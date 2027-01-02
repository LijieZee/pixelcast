// Sprite-sheet export: every frame of a piece in a strip, with Aseprite-style JSON.
import { byId } from '../pieces/index.js'
import { renderFrame, toRGBA } from '../stage.js'

/**
 * toSpriteSheet(piece, { cast, palette, fps, bg: 'none'|'scene', columns }) →
 * { width, height, rgba (Uint8ClampedArray), json, png() → Promise<Blob> (browser only) }
 */
export function toSpriteSheet(piece, opts = {}) {
  const pc = typeof piece === 'string' ? byId[piece] : piece
  if (!pc) throw new Error(`pixelcast: unknown piece "${piece}"`)
  const fps = opts.fps ?? 12, n = Math.max(1, Math.round(pc.duration * fps)), [w, h] = pc.size
  const cols = opts.columns ?? Math.min(n, 8), rows = Math.ceil(n / cols)
  const rgba = new Uint8ClampedArray(w * cols * h * rows * 4), frames = {}
  for (let i = 0; i < n; i++) {
    const px = toRGBA(renderFrame(pc, i / fps, { cast: opts.cast, palette: opts.palette, bg: opts.bg ?? 'none' }))
    const ox = (i % cols) * w, oy = ((i / cols) | 0) * h
    for (let y = 0; y < h; y++) rgba.set(px.subarray(y * w * 4, (y + 1) * w * 4), ((oy + y) * w * cols + ox) * 4)
    frames[`${pc.id}#${i}`] = { frame: { x: ox, y: oy, w, h }, rotated: false, trimmed: false, spriteSourceSize: { x: 0, y: 0, w, h }, sourceSize: { w, h }, duration: Math.round(1000 / fps) }
  }
  const json = { frames, meta: { app: 'pixelcast', version: '1.0', image: `${pc.id.replace('/', '-')}.png`, format: 'RGBA8888', size: { w: w * cols, h: h * rows }, scale: '1', frameTags: [{ name: pc.id, from: 0, to: n - 1, direction: 'forward' }] } }
  const out = { width: w * cols, height: h * rows, rgba, json }
  out.png = () => {
    const c = document.createElement('canvas'); c.width = out.width; c.height = out.height
    c.getContext('2d').putImageData(new ImageData(rgba, out.width, out.height), 0, 0)
    return new Promise(r => c.toBlob(r, 'image/png'))
  }
  return out
}
export { toGif } from './gif.js'
