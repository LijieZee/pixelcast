// Contact strip of one piece: N frames across the loop. node tools/audit.js <id> [cast] [palette] [n]
import { byId } from '../src/pieces/index.js'
import { renderFrame, toRGBA } from '../src/stage.js'
import { writeRGBA } from './png.js'
const [id, cast, palette = 'classic', n = '12'] = process.argv.slice(2)
const piece = byId[id]; if (!piece) throw new Error('no piece ' + id)
const N = +n, cols = 4, rows = Math.ceil(N / cols), [w, h] = piece.size, out = new Uint8ClampedArray(w * cols * h * rows * 4)
for (let i = 0; i < N; i++) {
  const f = renderFrame(piece, (i / N) * piece.duration, { cast, palette }), rgba = toRGBA(f, '#101018')
  const ox = (i % cols) * w, oy = ((i / cols) | 0) * h
  for (let y = 0; y < h; y++) out.set(rgba.subarray(y * w * 4, (y + 1) * w * 4), ((oy + y) * w * cols + ox) * 4)
}
const file = `/tmp/claude-0/s/510323560567/scratchpad/audit-${id.replace('/', '_')}${cast ? '-' + cast : ''}.png`
writeRGBA(file, out, w * cols, h * rows, 1)
console.log(file)
