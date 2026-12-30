# Contributing to pixelcast

Thanks for helping. There are three ways in, and we reply to every issue and pull request within 48 hours.

## 1. Propose a character
Open a [New character](../../issues/new?template=new-character.yml) issue with the species, size (small, medium, large), palette, weapon and a reference image. If you want to draw it yourself, characters live in `src/cast/` and are built from shaded shapes on the shared skeleton — copy one that is close and change it.

## 2. Propose a piece
Open a [New piece](../../issues/new?template=new-piece.yml) issue, or add one to the matching file in `src/pieces/`. A piece is an object with `id`, `name`, `desc`, `tags`, `size`, `origin`, `duration`, `scene`, `cast` and a `draw(p, t, x)` function. Every pull request that adds or changes a piece needs a GIF or a link to the gallery page showing it.

## 3. Fix something
Bugs, docs, examples and translations are all welcome. Look for issues labelled `good first issue`.

## Before you open a pull request
```bash
npm install
npm test            # every piece renders with every compatible character
npm run audit melee/flying-kick   # contact sheet of a piece, to check it frame by frame
npm run build && npm run gallery  # the gallery in site/
```
Keep pixels hard: no blur, no dithered transparency for soft light (use the painter's `glow`), light from the top-left.

By contributing you agree that your contribution is released under the MIT license and that you follow the [code of conduct](CODE_OF_CONDUCT.md).
