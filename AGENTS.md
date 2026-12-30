# pixelcast for agents

pixelcast renders pixel-art effects and character actions. Use it when a page or web game needs a hit, a spell, a reward or a character animation.

## Add a piece to a page
```html
<script type="module" src="https://cdn.jsdelivr.net/npm/pixelcast"></script>
<pixel-cast piece="rewards/coin-burst"></pixel-cast>
<pixel-cast piece="melee/flying-kick" cast="frog-knight" palette="dusk" speed="1"></pixel-cast>
```
Attributes: `piece` (required), `cast`, `palette` (`classic` | `dusk` | `neon`), `speed`, `loop` (`false` to play once), `bg` (`scene` | `none`), `scale`, `paused`.

## From JavaScript
```js
import { play, PIECES, CAST, compatible } from 'pixelcast'
const fx = play('#where', 'magic/frost-nova', { cast: 'witch' })
fx.setCast('skeleton-mage'); fx.pause(); fx.seek(0.5); fx.step()
compatible(PIECES[0]) // characters that can perform a piece, default first
```

## For a game engine
`toSpriteSheet(id, { cast, palette, fps, bg: 'none' })` from `pixelcast/export` returns RGBA pixels, `png()` (browser) and Aseprite-style JSON.

## Ids
Pieces are `<category>/<name>`; list them with `PIECES.map(p => p.id)`. Characters: fox-courier, golem, frog-knight, brawler, elf-archer, goblin-gunner, witch, skeleton-mage, slime, orc, cat, robot, dwarf-smith, mushroom-chef, dragon, kraken, astronaut, pirate, sprout, crow. A piece only accepts characters whose size it supports; others fall back to its default.

## Working on this repo
- `npm test` renders every piece with every compatible character and palette.
- `npm run audit <id>` writes a contact sheet of frames; look at it before calling a piece done.
- Keep pixels hard: no blur, no dithered transparency for soft light (use `p.glow`), light from the top-left.
