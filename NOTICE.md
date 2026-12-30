# Notices

pixelcast is MIT licensed (see `LICENSE`). It includes and builds on third-party open-source work:

## PixelFX core (MIT)

`src/vendor/pixelfx/` is the core of [PixelFX](https://github.com/patch-gg/pixelfx), copied unchanged except for one import path in `critters-lib.js` and a default alpha for `disc()` in `painter.js`. Its full license is kept in `src/vendor/pixelfx/LICENSE`.

> MIT License — Copyright (c) 2026 Patch, Copyright (c) 2026 Hugo Duprez

PixelFX in turn adapts code from [Sprite Fusion's open-source pixel-art VFX](https://www.spritefusion.com/pixel-art-vfx) (MIT, Hugo Duprez); see the notes at the top of the vendored files.

pixelcast does **not** include the PixelFX gallery font (`gallery/fonts` in PixelFX), which is not covered by its MIT license.

## What is original to pixelcast

The cast (`src/cast/`), the pieces (`src/pieces/`), the scenes (`src/scenes.js`), the stage, player, web component and exporter (`src/*.js`, `src/export/`) and the gallery (`gallery/`) are written for pixelcast.
