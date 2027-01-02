<p align="center">
  <a href="https://lijiezee.github.io/pixelcast/">
    <img src="docs/readme/mosaic.gif" alt="Seis escenas de pixel art a la vez: una rana caballero le da una patada voladora a un goblin, una bruja lanza un anillo de cristales de hielo, un dragón escupe fuego, una enana forja un lingote al rojo, un elfo acierta en la diana y un slime se aplasta y sonríe" width="100%">
  </a>
</p>

<h1 align="center">pixelcast</h1>

<p align="center">
  <b>200 animaciones de pixel art gratis para tu juego, tu web o tus vídeos.</b><br>
  Cada una con su propio personaje. Una etiqueta HTML, una hoja de sprites para cualquier motor, o un GIF o vídeo para descargar.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/pixelcast"><img src="https://img.shields.io/npm/v/pixelcast?color=f2c14e&labelColor=211832" alt="versión en npm"></a>
  <a href="https://bundlephobia.com/package/pixelcast"><img src="https://img.shields.io/bundlephobia/minzip/pixelcast?label=size&color=f2c14e&labelColor=211832" alt="tamaño del paquete"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-f2c14e?labelColor=211832" alt="licencia MIT"></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <b>Español</b> · <a href="README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <a href="https://lijiezee.github.io/pixelcast/"><b>Abrir la galería</b></a> ·
  <a href="#instalación">Instalación</a> ·
  <a href="#los-personajes">Los personajes</a> ·
  <a href="#para-agentes-de-ia">Para agentes de IA</a>
</p>

---

Casi todos los packs de efectos pixel usan el mismo muñeco gris para todas las acciones, así que todo se parece. **En pixelcast cada acción tiene su propio personaje**: la rana caballero da la patada voladora, la bruja lanza la nova de hielo, la enana trabaja en la forja. Y cualquiera de los 20 personajes puede sustituir al original con un solo atributo.

Cada pieza tiene su propia página en la galería: escenario grande, reproducir / paso a paso / velocidad / bucle, selector de personaje y de paleta, la línea de código para copiar, descargas en GIF, vídeo y hoja de sprites, y piezas relacionadas. La URL guarda lo que elegiste, así que puedes enlazar justo lo que estás viendo.

## Instalación

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/pixelcast"></script>
<pixel-cast piece="melee/flying-kick" cast="frog-knight"></pixel-cast>
```

Y ya está. O con npm:

```bash
npm i pixelcast
```

## Uso

```js
import { play } from 'pixelcast'

const fx = play('#stage', 'magic/frost-nova', {
  cast: 'witch',      // cualquier personaje compatible
  palette: 'dusk',    // classic · dusk · neon
  speed: 1,
  loop: true,
})

fx.setCast('skeleton-mage') // cambia de personaje en directo
fx.step()                   // fotograma a fotograma
fx.pause()
```

El componente web admite las mismas opciones como atributos: `piece`, `cast`, `palette`, `speed`, `loop`, `bg` (`scene`, o `none` para fondo transparente), `scale` y `paused`.

### Exportar para tu motor

```js
import { toSpriteSheet } from 'pixelcast/export'

const sheet = toSpriteSheet('ranged/arrow-shot', { cast: 'elf-archer', fps: 12, bg: 'none' })
const png = await sheet.png() // Blob
sheet.json                    // fotogramas al estilo Aseprite: sirve para Phaser, Godot, Unity y Aseprite
```

### GIF y vídeo

```js
import { toGif } from 'pixelcast/export'

const gif = toGif('particles/fireworks', { scale: 3 }) // Uint8Array, un GIF en bucle
```

Cada pieza de la galería tiene los botones **Download GIF**, **Download video** y **Download sprite sheet**, para meter una animación directamente en un reel, una diapositiva o un overlay de directo.

## Qué incluye

**200 piezas** en 17 categorías:

| Con personaje | | Efectos | |
|---|---:|---|---:|
| Movimiento | 12 | Fuego y humo | 11 |
| Cuerpo a cuerpo | 12 | Explosiones | 11 |
| A distancia | 12 | Agua y hielo | 12 |
| Magia | 13 | Naturaleza | 12 |
| Reacciones | 12 | Electricidad | 11 |
| Emociones | 12 | Luz y aura | 11 |
| Vida diaria | 13 | Interfaz y recompensas | 12 |
| Jefes | 12 | Transiciones | 11 |
|  |  | Partículas | 11 |

Cada pieza es un bucle corto con su propio escenario: anticipación, acción, impacto (con pausa de golpe y temblor cuando encaja) y recuperación.

## Los personajes

<p align="center"><img src="docs/readme/cast.gif" alt="Los veinte personajes de pixelcast sobre un escenario de madera, saludando por turnos" width="100%"></p>

Pip, zorro mensajero · Brick, gólem · Sir Ribbit, rana caballero · Kora, experta en pelea callejera · Moss, elfo arquero · Gizmo, goblin artillero · Vela, bruja · Bones, mago esqueleto · Blop, slime · Tank, orco · Mimi, gata · Unit-7, robot · Hilda, enana herrera · Chef Truffle · Ember, dragón · Kraken Jr. · Nova, astronauta · Pepper, pirata · Sprout · Rook, cuervo detective

Los personajes están hechos con formas sombreadas sobre un mismo esqueleto (extremidades de dos huesos, luz desde arriba a la izquierda, contorno por lado), así que cualquier acción funciona con todos los personajes de un tamaño compatible. Cada uno tiene tres paletas.

**¿Quieres uno nuevo? [Propón un personaje](../../issues/new?template=new-character.yml).**

## Para agentes de IA

pixelcast incluye un [`AGENTS.md`](AGENTS.md), un [`llms.txt`](llms.txt) y una skill para Claude Code en [`skill/`](skill/). Pídele a tu agente algo como:

> Add a coin-burst reward when the player levels up, using pixelcast.
>
> (Añade una explosión de monedas como recompensa cuando el jugador suba de nivel, usando pixelcast.)

Cada página de la galería tiene además una pestaña **Prompt for your agent** con el texto exacto.

## Créditos

- Construido sobre el núcleo abierto de **[PixelFX](https://github.com/patch-gg/pixelfx)**, de Patch y Hugo Duprez (MIT), incluido en `src/vendor/pixelfx` con su licencia. Ver [NOTICE.md](NOTICE.md).
- **[Sprite Fusion pixel-art VFX](https://www.spritefusion.com/pixel-art-vfx)**, de Hugo Duprez, en el que se basa PixelFX.

## Ideas y errores

¿Has encontrado un error o tienes una idea para una pieza o un personaje? [Abre una issue](../../issues/new/choose). Las issues abiertas son la hoja de ruta.

## Licencia

[MIT](LICENSE). Usa las piezas y las hojas de sprites en cualquier juego o web, comercial o no. Nos encantaría ver lo que haces: [enséñanoslo](../../discussions).

---

<p align="center">
  Si pixelcast le ha dado un poco más de vida a tu proyecto, <b>⭐ dale una estrella al repo</b>. Ayuda a que más gente lo encuentre.<br>
  Hecho en Madrid por <a href="https://github.com/LijieZee">LijieZee</a>.
</p>
