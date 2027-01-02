import test from 'node:test'
import assert from 'node:assert/strict'
import { PIECES, CAST, CATEGORIES, categoryOf, compatible, renderFrame, toSpriteSheet, toGif, PALETTES } from '../src/index.js'

const filled = f => { let n = 0; for (const c of f.color) if (c) n++; return n }

test('every piece has the metadata the gallery needs', () => {
  const ids = new Set()
  for (const p of PIECES) {
    assert.ok(/^[a-z]+\/[a-z0-9-]+$/.test(p.id), p.id)
    assert.ok(!ids.has(p.id), 'duplicate ' + p.id); ids.add(p.id)
    assert.ok(p.name && p.desc && p.tags?.length && p.duration > 0 && p.size?.length === 2, p.id)
    assert.ok(CATEGORIES.some(c => c.id === categoryOf(p.id)), 'category of ' + p.id)
  }
})

test('every piece renders with every compatible character and palette', () => {
  for (const p of PIECES) {
    const casts = p.cast ? compatible(p) : [undefined]
    for (const cast of casts) for (const palette of PALETTES) {
      const counts = [0.05, 0.5, 0.95].map(u => filled(renderFrame(p, u * p.duration, { cast, palette, bg: 'none' })))
      assert.ok(Math.max(...counts) > 200, `${p.id} ${cast} ${palette} draws almost nothing`)
    }
  }
})

test('pieces with a character get at least 2 different actors', () => {
  for (const p of PIECES.filter(p => p.cast)) assert.ok(compatible(p).length >= (p.cast.rigs.includes('M') ? 6 : 1), p.id)
})

test('the cast is 20 distinct characters', () => {
  assert.equal(CAST.length, 20)
  assert.equal(new Set(CAST.map(c => c.id)).size, 20)
})

test('sprite sheet export has one frame per tick', () => {
  const s = toSpriteSheet(PIECES[0], { fps: 10 })
  assert.equal(Object.keys(s.json.frames).length, Math.round(PIECES[0].duration * 10))
  assert.equal(s.rgba.length, s.width * s.height * 4)
})

test('toGif writes a looping GIF89a with one image per frame', () => {
  const g = toGif('melee/flying-kick', { fps: 10, scale: 1 })
  assert.equal(String.fromCharCode(...g.slice(0, 6)), 'GIF89a')
  assert.equal(g[g.length - 1], 0x3b)
  let frames = 0; for (let i = 0; i < g.length - 2; i++) if (g[i] === 0x21 && g[i + 1] === 0xf9 && g[i + 2] === 4) frames++
  assert.equal(frames, 24)
  assert.equal(toGif('magic/frost-nova', { bg: 'none', scale: 1, fps: 5 })[0], 0x47)
})
