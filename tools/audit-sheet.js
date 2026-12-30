// Contact sheet: 6 frames per piece at half size, one row per piece. node tools/audit-sheet.js out.png id1 id2 ...
import { byId } from '../src/pieces/index.js'
import { renderFrame, toRGBA } from '../src/stage.js'
import { writeRGBA } from './png.js'
const [out, ...ids] = process.argv.slice(2)
const N = 6, C = 160, W = C * N, img = new Uint8ClampedArray(W * C * ids.length * 4).fill(40)
ids.forEach((id, r) => { const pc = byId[id]; for (let i = 0; i < N; i++) {
  const f = renderFrame(pc, ((i + 0.5) / N) * pc.duration, {}), px = toRGBA(f, '#101018')
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) { const sx = x * 2, sy = y * 2; if (sx >= f.w || sy >= f.h) continue
    const s = (sy * f.w + sx) * 4, d = ((r * C + y) * W + i * C + x) * 4; img[d] = px[s]; img[d + 1] = px[s + 1]; img[d + 2] = px[s + 2]; img[d + 3] = 255 } } })
writeRGBA(out, img, W, C * ids.length, 1)
