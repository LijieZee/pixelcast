// Renders one frame of a piece: backdrop, then the piece with its cast. Pure (works in Node and browsers).
import { createFrame, clearFrame, painterFor, composite, hex } from './vendor/pixelfx/index.js'
import { Swarm } from './vendor/pixelfx/critters-lib.js'
import { SCENES } from './scenes.js'
import { CAST, character, drawCharacter, shadowUnder } from './cast/index.js'

// Characters that can play a piece: its rigs, default first.
export function compatible(piece) {
  if (!piece.cast) return []
  const ids = CAST.filter(c => piece.cast.rigs.includes(c.rig)).map(c => c.id)
  return [piece.cast.default, ...ids.filter(i => i !== piece.cast.default)]
}

// A rival for pieces with two actors: the piece's choice unless it collides with the chosen cast.
function rivalFor(piece, castId) {
  const want = piece.foe?.default
  if (want && want !== castId) return want
  return (piece.foe?.alt ?? ['goblin-gunner', 'skeleton-mage', 'orc']).find(i => i !== castId)
}

const frames = new WeakMap()
export function frameFor(piece) {
  let f = frames.get(piece)
  if (!f) frames.set(piece, (f = createFrame(piece.size[0], piece.size[1])))
  return clearFrame(f)
}

// opts: { cast, foe, palette, bg: 'scene' | 'none', seed }
export function renderFrame(piece, t, opts = {}) {
  const f = frameFor(piece), p = painterFor(f)
  const [W, Hh] = piece.size, [ox, oy] = piece.origin
  const D = piece.duration, tt = piece.loop === false ? Math.min(t, D) : ((t % D) + D) % D
  const shake = piece.shake ? piece.shake(tt) : 0
  const sx = shake ? Math.round(Math.sin(tt * 97) * shake) : 0, sy = shake ? Math.round(Math.cos(tt * 83) * shake) : 0
  p.place(ox + sx, oy + sy)
  const bg = opts.bg ?? 'scene'
  if (bg === 'scene' && piece.scene) SCENES[piece.scene]?.(p, W + 8, Math.max(oy, Hh - oy) + 4, tt, piece.loop === false ? 0 : D)
  const palette = opts.palette ?? 'classic'
  const castId = opts.cast && compatible(piece).includes(opts.cast) ? opts.cast : piece.cast?.default
  const foeId = opts.foe ?? rivalFor(piece, castId)
  const sw = new Swarm(piece.swarm ?? {})
  const ctx = {
    t: tt, D, palette, castId, foeId, seed: opts.seed ?? 1, sw,
    spec: castId ? character(castId, palette) : null,
    cast: pose => drawCharacter(p, character(castId, palette), { t: tt * 6, ...pose }),
    foe: (pose, id = foeId) => drawCharacter(p, character(id, palette), { t: tt * 6, face: -1, ...pose }),
    shadow: (x, y, w, lift) => shadowUnder(p, x, y, w, lift),
    k: castId ? character(castId).k : 1,
    rig: castId ? character(castId).rig : null,
  }
  sw.begin(tt)
  piece.draw(p, tt, ctx)
  sw.draw(p, 'front')
  return f
}

// RGBA bytes of a frame (bg: null transparent, or '#rrggbb').
export function toRGBA(f, bg = null, out = new Uint8ClampedArray(f.w * f.h * 4)) {
  return composite(f, out, bg ? hex(bg) >>> 0 : null)
}
