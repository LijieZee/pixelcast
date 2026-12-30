import { createFrame, painterFor, composite, hex } from '../src/vendor/pixelfx/index.js'
import { CAST, character } from '../src/cast/index.js'

import { writeRGBA } from './png.js'
const out = process.argv[2] || '/tmp/claude-0/s/510323560567/scratchpad/cast.png'
import { drawCharacter, shadowUnder } from '../src/cast/index.js'
const pal = process.argv[3] || 'classic'
const cols = 5, cw = 200, chh = 200, rows = Math.ceil(CAST.length / cols), W = cw * cols, Hh = chh * rows
const f = createFrame(W, Hh)
const p = painterFor(f)
CAST.forEach((c0, i) => { const c = character(c0.id, pal); p.place((i % cols) * cw + cw / 2 - (c.rig === 'XL' ? 10 : 0), ((i / cols) | 0) * chh + chh - 14); shadowUnder(p, 0, 0, c.rig === 'XL' ? 40 : 16 * c.k); drawCharacter(p, c, { t: 3 }) })
const rgba = new Uint8ClampedArray(W * Hh * 4)
composite(f, rgba, hex('#24202e') >>> 0)
writeRGBA(out, rgba, W, Hh, 2)
console.log('ok', out)
