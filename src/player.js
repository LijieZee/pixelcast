// Browser player: runs a piece on a canvas with pixel-perfect scaling.
import { byId } from './pieces/index.js'
import { renderFrame, toRGBA, compatible } from './stage.js'

const resolve = piece => (typeof piece === 'string' ? byId[piece] : piece)

/**
 * play(target, piece, opts) → controller
 * target: element or selector (a <canvas> is used as is, anything else gets a canvas inside)
 * opts: { cast, palette: 'classic'|'dusk'|'neon', speed = 1, loop = true, scale = 'auto', bg: 'scene'|'none', autoplay = true }
 */
export function play(target, piece, opts = {}) {
  const el = typeof target === 'string' ? document.querySelector(target) : target
  if (!el) throw new Error('pixelcast: target not found')
  let pc = resolve(piece)
  if (!pc) throw new Error(`pixelcast: unknown piece "${piece}"`)
  const canvas = el instanceof HTMLCanvasElement ? el : el.appendChild(document.createElement('canvas'))
  canvas.style.imageRendering = 'pixelated'
  const ctx2d = canvas.getContext('2d')
  const state = { cast: opts.cast, palette: opts.palette ?? 'classic', speed: opts.speed ?? 1, loop: opts.loop ?? true, bg: opts.bg ?? 'scene', t: 0, playing: opts.autoplay ?? true }
  let img, raf = 0, last = 0
  const size = () => {
    const [w, h] = pc.size
    canvas.width = w; canvas.height = h; img = ctx2d.createImageData(w, h)
    const s = opts.scale === 'auto' || opts.scale == null ? null : opts.scale
    canvas.style.width = s ? `${w * s}px` : '100%'
    canvas.style.aspectRatio = `${w} / ${h}`
  }
  const paint = () => { toRGBA(renderFrame(pc, state.t, state), state.bg === 'scene' ? null : null, img.data); ctx2d.putImageData(img, 0, 0) }
  const tick = now => {
    raf = requestAnimationFrame(tick)
    const dt = Math.min(0.1, (now - (last || now)) / 1000); last = now
    if (!state.playing) return
    state.t += dt * state.speed
    if (!state.loop && state.t >= pc.duration) { state.t = pc.duration; state.playing = false }
    paint()
  }
  const reduce = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  if (reduce && opts.autoplay == null) state.playing = false
  size(); paint(); raf = requestAnimationFrame(tick)
  const api = {
    get piece() { return pc }, get time() { return state.t }, get cast() { return state.cast ?? pc.cast?.default }, get playing() { return state.playing },
    casts: () => compatible(pc),
    play() { state.playing = true; if (state.t >= pc.duration && !state.loop) state.t = 0; return api },
    pause() { state.playing = false; return api },
    toggle() { return state.playing ? api.pause() : api.play() },
    seek(t) { state.t = Math.max(0, t); paint(); return api },
    step(n = 1) { state.playing = false; state.t = Math.max(0, state.t + n / (pc.fps ?? 30)); paint(); return api },
    setCast(id) { state.cast = id; paint(); return api },
    setPalette(p) { state.palette = p; paint(); return api },
    setSpeed(s) { state.speed = s; return api },
    setLoop(l) { state.loop = l; return api },
    setBackground(b) { state.bg = b; paint(); return api },
    setPiece(next) { pc = resolve(next); state.t = 0; size(); paint(); return api },
    destroy() { cancelAnimationFrame(raf); if (canvas !== el) canvas.remove() },
  }
  return api
}
