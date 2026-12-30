---
name: pixelcast
description: Add pixel-art effects and character actions (hits, spells, rewards, explosions, emotes) to a web page or web game with the pixelcast library. Use when someone asks for a pixel-art animation, game juice or a sprite sheet.
---

# pixelcast

1. Pick a piece: list ids with `npx -y -p pixelcast node -e "import('pixelcast').then(m=>console.log(m.PIECES.map(p=>p.id+' — '+p.desc).join('\n')))"`, or browse https://lijiezee.github.io/pixelcast/.
2. On a page, add once: `<script type="module" src="https://cdn.jsdelivr.net/npm/pixelcast"></script>`, then `<pixel-cast piece="<id>"></pixel-cast>`. Add `cast="<character>"` to change who performs it, `palette="dusk|neon"`, `loop="false"` to play once, `bg="none"` for transparency.
3. In code: `import { play } from 'pixelcast'; const fx = play(element, id, { cast, palette, loop }); fx.play(); fx.pause();`
4. For an engine (Phaser, Godot, Unity): `import { toSpriteSheet } from 'pixelcast/export'` and save `png()` plus `json` (Aseprite format).
5. Trigger effects from game events by creating the element when the event happens and removing it after `piece.duration` seconds.
