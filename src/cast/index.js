// The cast: 20 characters, each with three palettes (classic, dusk, neon).
import { CAST_A } from './characters.js'
import { CAST_B } from './more.js'
import { variantOf } from './palettes.js'
export { drawCharacter, shadowUnder, POSE, joints } from './body.js'

const ORDER = ['fox-courier', 'golem', 'frog-knight', 'brawler', 'elf-archer', 'goblin-gunner', 'witch', 'skeleton-mage', 'slime', 'orc',
  'cat', 'robot', 'dwarf-smith', 'mushroom-chef', 'dragon', 'kraken', 'astronaut', 'pirate', 'sprout', 'crow']
const all = Object.fromEntries([...CAST_A, ...CAST_B].map(c => [c.id, c]))
export const CAST = ORDER.map(id => all[id])
export const PALETTES = ['classic', 'dusk', 'neon']
const cache = new Map()
// The character spec for an id and palette.
export function character(id, palette = 'classic') {
  const base = all[id]
  if (!base) throw new Error(`pixelcast: unknown character "${id}"`)
  const key = id + '|' + palette
  if (!cache.has(key)) cache.set(key, palette === 'classic' ? base : variantOf(base, palette))
  return cache.get(key)
}
export const rigOf = id => all[id]?.rig
