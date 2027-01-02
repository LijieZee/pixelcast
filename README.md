<p align="center">
  <a href="https://lijiezee.github.io/pixelcast/">
    <img src="docs/readme/mosaic.gif" alt="Six pixel-art scenes playing at once: a frog knight flying-kicks a goblin, a witch casts a ring of ice crystals, a dragon breathes fire, a dwarf hammers a glowing ingot, an elf hits a bullseye, a slime squashes and smiles" width="100%">
  </a>
</p>

<h1 align="center">pixelcast</h1>

<p align="center">
  <b>200 free pixel-art animations for your game, website or videos.</b><br>
  Each one has its own character. One HTML tag, a sprite sheet for any engine, or a GIF or video to download.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/pixelcast"><img src="https://img.shields.io/npm/v/pixelcast?color=f2c14e&labelColor=211832" alt="npm version"></a>
  <a href="https://bundlephobia.com/package/pixelcast"><img src="https://img.shields.io/bundlephobia/minzip/pixelcast?label=size&color=f2c14e&labelColor=211832" alt="bundle size"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-f2c14e?labelColor=211832" alt="MIT license"></a>
</p>

<p align="center">
  <b>English</b> · <a href="README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <a href="https://lijiezee.github.io/pixelcast/"><b>Open the gallery</b></a> ·
  <a href="#install">Install</a> ·
  <a href="#the-cast">The cast</a> ·
  <a href="#for-ai-agents">For AI agents</a>
</p>

---

Most pixel-effect packs use one grey stand-in for every action, so everything looks the same. **In pixelcast every action has its own character**: a frog knight throws the flying kick, a witch casts the frost nova, a dwarf works the forge. And any of the 20 characters can step in with one attribute.

Every piece has its own page in the gallery with a big stage, play / step / speed / loop, a character and palette picker, the one-line code to copy, GIF, video and sprite-sheet downloads, and related pieces. The URL keeps what you chose, so you can link to exactly what you see.

## Install

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/pixelcast"></script>
<pixel-cast piece="melee/flying-kick" cast="frog-knight"></pixel-cast>
```

That's it. Or with npm:

```bash
npm i pixelcast
```

## Usage

```js
import { play } from 'pixelcast'

const fx = play('#stage', 'magic/frost-nova', {
  cast: 'witch',      // any compatible character
  palette: 'dusk',    // classic · dusk · neon
  speed: 1,
  loop: true,
})

fx.setCast('skeleton-mage') // swap the performer live
fx.step()                   // frame by frame
fx.pause()
```

The web component takes the same options as attributes: `piece`, `cast`, `palette`, `speed`, `loop`, `bg` (`scene` or `none` for a transparent background), `scale` and `paused`.

### Export for your engine

```js
import { toSpriteSheet } from 'pixelcast/export'

const sheet = toSpriteSheet('ranged/arrow-shot', { cast: 'elf-archer', fps: 12, bg: 'none' })
const png = await sheet.png() // Blob
sheet.json                    // Aseprite-style frames: works in Phaser, Godot, Unity, Aseprite
```

### GIF and video

```js
import { toGif } from 'pixelcast/export'

const gif = toGif('particles/fireworks', { scale: 3 }) // Uint8Array, a looping GIF
```

Every piece in the gallery has **Download GIF**, **Download video** and **Download sprite sheet** buttons, so you can drop an animation straight into a reel, a slide or a stream overlay.

## What's inside

**200 pieces** in 17 categories:

| With a character | | Effects | |
|---|---:|---|---:|
| Movement | 12 | Fire & smoke | 11 |
| Melee | 12 | Explosions | 11 |
| Ranged | 12 | Water & ice | 12 |
| Magic | 13 | Nature | 12 |
| Reactions | 12 | Electric | 11 |
| Emotes | 12 | Light & aura | 11 |
| Daily life | 13 | UI & rewards | 12 |
| Bosses | 12 | Transitions | 11 |
|  |  | Particles | 11 |

Each piece is a short loop with its own scene: anticipation, action, impact (with hit-stop and shake where it fits) and recovery.

## The cast

<p align="center"><img src="docs/readme/cast.gif" alt="The twenty characters of pixelcast standing on a wooden stage, taking turns to wave" width="100%"></p>

Pip the fox courier · Brick the golem · Sir Ribbit the frog knight · Kora the brawler · Moss the elf archer · Gizmo the goblin gunner · Vela the witch · Bones the skeleton mage · Blop the slime · Tank the orc · Mimi the cat · Unit-7 the robot · Hilda the dwarf smith · Chef Truffle · Ember the dragon · Kraken Jr. · Nova the astronaut · Pepper the pirate · Sprout · Rook the crow detective

Characters are built from shaded shapes on one skeleton (two-bone limbs, light from the top-left, a per-side outline), so any action works with every character of a compatible size. Each has three palettes.

**Want a new one? [Propose a character](../../issues/new?template=new-character.yml).** Contributors are credited below.

## For AI agents

pixelcast ships an [`AGENTS.md`](AGENTS.md), an [`llms.txt`](llms.txt) and a skill for Claude Code in [`skill/`](skill/). Ask your agent something like:

> Add a coin-burst reward when the player levels up, using pixelcast.

Every gallery page also has a **Prompt for your agent** tab with the exact snippet.

## Credits

- Built on the open core of **[PixelFX](https://github.com/patch-gg/pixelfx)** by Patch and Hugo Duprez (MIT), included in `src/vendor/pixelfx` with its license. See [NOTICE.md](NOTICE.md).
- **[Sprite Fusion pixel-art VFX](https://www.spritefusion.com/pixel-art-vfx)** by Hugo Duprez, which PixelFX builds on.

## Contributing

Characters, pieces, palettes, examples and translations are welcome. Start with a [good first issue](../../issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) or read [CONTRIBUTING.md](CONTRIBUTING.md). We reply within 48 hours.

<!-- ALL-CONTRIBUTORS-LIST:START -->
<!-- ALL-CONTRIBUTORS-LIST:END -->

## License

[MIT](LICENSE). Use the pieces and sprite sheets in any game or site, commercial or not. We'd love to see what you make: [show us](../../discussions).

---

<p align="center">
  If pixelcast made your project a little more alive, <b>⭐ star the repo</b>. It helps other people find it.<br>
  Made in Madrid by <a href="https://github.com/LijieZee">LijieZee</a>.
</p>
