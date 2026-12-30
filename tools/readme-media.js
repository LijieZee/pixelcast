// Renders the README GIFs' frames: a mosaic of pieces and the cast curtain call. ffmpeg turns them into GIFs.
import { mkdirSync, rmSync } from 'node:fs'
import { byId } from '../src/pieces/index.js'
import { CAST, character, drawCharacter } from '../src/cast/index.js'
import { renderFrame, toRGBA } from '../src/stage.js'
import { writeRGBA } from './png.js'
const dir = process.argv[2]
const fps = 15, D = 3
const mosaic = ['melee/flying-kick', 'magic/frost-nova', 'bosses/fire-breath', 'daily/forge', 'ranged/arrow-shot', 'reactions/splat']
const tw = 256, th = 160, cols = 3, rows = 2
function mosaicFrame(t, file) {
  const W = tw * cols, H = th * rows, img = new Uint8ClampedArray(W * H * 4)
  mosaic.forEach((id, k) => {
    const pc = byId[id], rgba = toRGBA(renderFrame(pc, t % pc.duration, {}), '#211832'), [w, h] = pc.size
    const ox = (k % cols) * tw, oy = ((k / cols) | 0) * th
    for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) { const sx = Math.round(x * w / tw), sy = Math.round(y * h / th), s = (Math.min(h - 1, sy) * w + Math.min(w - 1, sx)) * 4, d = ((oy + y) * W + ox + x) * 4; img[d] = rgba[s]; img[d + 1] = rgba[s + 1]; img[d + 2] = rgba[s + 2]; img[d + 3] = 255 }
    for (let y = 0; y < th; y++) for (const x of [0, tw - 1]) { const d = ((oy + y) * W + ox + x) * 4; img[d] = 20; img[d + 1] = 12; img[d + 2] = 24 }
  })
  writeRGBA(file, img, W, H, 2)
}
const curtain = { id: 'c', size: [640, 150], origin: [320, 138], duration: D, scene: 'dojo', cast: null,
  draw(p, t) {
    const row = CAST.filter(c => c.rig !== 'XL')
    CAST.filter(c => c.rig === 'XL').forEach((c, i) => drawCharacter(p, character(c.id), { x: i ? 262 : -262, face: i ? -1 : 1, t: t * 6, wing: 0.3 + Math.sin(t * 2) * 0.2 }))
    row.forEach((c, i) => { const xx = -205 + i * (410 / (row.length - 1)), turn = Math.floor((t / D) * row.length) === i, w = turn ? Math.sin(t * 16) : 0; drawCharacter(p, character(c.id), { x: xx, face: xx < 0 ? 1 : -1, t: t * 6 + i, crouch: Math.sin(t * 3 + i) * 0.6, nh: turn ? [12 + w * 4, -64] : [8, -38], eyes: turn ? 'happy' : 'open', mouth: turn ? 'open' : 'smile' }) })
  } }
function castFrame(t, file) { const f = renderFrame(curtain, t, {}); writeRGBA(file, toRGBA(f, '#211832'), f.w, f.h, 2) }

for (const [name, fn] of [['mosaic', mosaicFrame], ['cast', castFrame]]) {
  rmSync(`${dir}/${name}`, { recursive: true, force: true }); mkdirSync(`${dir}/${name}`, { recursive: true })
  for (let i = 0; i < fps * D; i++) fn(i / fps, `${dir}/${name}/${String(i).padStart(3, '0')}.png`)
}
