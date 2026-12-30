// Stack the first 8 frames of several pieces into one image. node tools/audit-many.js out.png id1 id2 ...
import { byId } from '../src/pieces/index.js'
import { renderFrame, toRGBA } from '../src/stage.js'
import { writeRGBA } from './png.js'
const [out, ...ids] = process.argv.slice(2)
const N = 6, w = 256, h = 160, img = new Uint8ClampedArray(w * N * h * ids.length * 4)
ids.forEach((id, r) => { const pc = byId[id]; for (let i = 0; i < N; i++) { const f = renderFrame(pc, ((i + 0.5) / N) * pc.duration, {}), rgba = toRGBA(f, '#101018'); const fw = f.w, fh = f.h; for (let y = 0; y < Math.min(h, fh); y++) for (let xx = 0; xx < Math.min(w, fw); xx++) { const s = (y * fw + xx) * 4, d = ((r * h + y) * w * N + i * w + xx) * 4; img[d] = rgba[s]; img[d + 1] = rgba[s + 1]; img[d + 2] = rgba[s + 2]; img[d + 3] = 255 } } })
writeRGBA(out, img, w * N, h * ids.length, 1)
