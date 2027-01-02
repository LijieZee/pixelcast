// Builds the static gallery into site/: home grid, one page per piece (own URL + social image), app + bundle.
import { mkdirSync, writeFileSync, copyFileSync, rmSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PIECES, CAST, CATEGORIES, categoryOf, compatible, renderFrame, toRGBA } from '../src/index.js'
import { createFrame, painterFor, composite, hex } from '../src/vendor/pixelfx/index.js'
import { writeRGBA } from '../tools/png.js'

const root = dirname(fileURLToPath(import.meta.url)) + '/..', out = root + '/site'
const SITE = process.env.SITE_URL || 'https://lijiezee.github.io/pixelcast'
const REPO = process.env.REPO_URL || 'https://github.com/LijieZee/pixelcast'
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const slug = id => id.split('/')[1]
const nameOf = id => CAST.find(c => c.id === id)?.name ?? id
const ordered = CATEGORIES.flatMap(c => PIECES.filter(p => categoryOf(p.id) === c.id))
const counts = Object.fromEntries(CATEGORIES.map(c => [c.id, ordered.filter(p => categoryOf(p.id) === c.id).length]))

rmSync(out, { recursive: true, force: true })
mkdirSync(out + '/og', { recursive: true })
copyFileSync(root + '/dist/pixelcast.min.js', out + '/pixelcast.min.js')
copyFileSync(root + '/gallery/app.js', out + '/app.js')
writeFileSync(out + '/style.css', (await import('./style.js')).CSS)
writeFileSync(out + '/.nojekyll', '')

// Social image 1200×630: the piece's key frame scaled up on the stage colour, with its name.
function og(piece, file) {
  const W = 1200, H = 630, f = createFrame(W, H), p = painterFor(f)
  const fr = renderFrame(piece, piece.duration * (piece.ogAt ?? 0.42), {}), rgba = toRGBA(fr, '#211832')
  const s = Math.max(1, Math.floor(Math.min(1100 / fr.w, 490 / fr.h))), ox = Math.round((W - fr.w * s) / 2), oy = 28
  const img = new Uint8ClampedArray(W * H * 4)
  composite(f, img, hex('#211832') >>> 0)
  for (let y = 0; y < fr.h * s; y++) for (let x = 0; x < fr.w * s; x++) { const si = (((y / s) | 0) * fr.w + ((x / s) | 0)) * 4, di = ((oy + y) * W + ox + x) * 4; img[di] = rgba[si]; img[di + 1] = rgba[si + 1]; img[di + 2] = rgba[si + 2]; img[di + 3] = 255 }
  const t = createFrame(300, 40), tp = painterFor(t)
  tp.text(piece.name, 4, 4, hex('#f2c14e') >>> 0, { scale: 2, outline: hex('#140c18') >>> 0 })
  tp.text('pixelcast', 296, 24, hex('#efe6d6') >>> 0, { align: 'right', outline: hex('#140c18') >>> 0 })
  const trgba = composite(t, new Uint8ClampedArray(300 * 40 * 4), null)
  for (let y = 0; y < 40 * 4; y++) for (let x = 0; x < 300 * 4; x++) { const si = (((y / 4) | 0) * 300 + ((x / 4) | 0)) * 4; if (trgba[si + 3] < 128) continue; const dx = ox + x - 16, dy = oy + fr.h * s + 0 + y - 40; if (dx < 0 || dy < 0 || dx >= W || dy >= H) continue; const di = (dy * W + dx) * 4; img[di] = trgba[si]; img[di + 1] = trgba[si + 1]; img[di + 2] = trgba[si + 2]; img[di + 3] = 255 }
  writeRGBA(file, img, W, H, 1)
}

// Home / repo social image: title, three pieces side by side, tagline. Drawn at half size, scaled ×2.
function homeOg(file, W2, H2) {
  const W = W2 / 2, H = H2 / 2, img = new Uint8ClampedArray(W2 * H2 * 4), bg = [0x21, 0x18, 0x32]
  for (let i = 0; i < W2 * H2; i++) img.set([...bg, 255], i * 4)
  const put = (rgba, w, sx, sy, cw, ch, dx, dy) => { for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) { const si = ((sy + y) * w + sx + x) * 4; if (rgba[si + 3] < 128) continue; for (let k = 0; k < 4; k++) { const di = (((dy + y) * 2 + (k >> 1)) * W2 + (dx + x) * 2 + (k & 1)) * 4; img[di] = rgba[si]; img[di + 1] = rgba[si + 1]; img[di + 2] = rgba[si + 2]; img[di + 3] = 255 } } }
  const cw = Math.floor((W - 40) / 3), ch = Math.round(cw * 0.66), top = 92
  ;[['melee/flying-kick', 0.3], ['bosses/fire-breath', 0.55], ['particles/fireworks', 0.66]].forEach(([id, at], i) => {
    const pc = PIECES.find(p => p.id === id), fr = renderFrame(pc, pc.duration * at, {}), rgba = toRGBA(fr, '#211832')
    const sx = Math.max(0, Math.round((fr.w - cw) / 2)), sy = Math.max(0, fr.h - ch - 8)
    put(rgba, fr.w, sx, sy, Math.min(cw, fr.w), Math.min(ch, fr.h), 10 + i * (cw + 10), top)
  })
  const t = createFrame(W, H), tp = painterFor(t)
  tp.text('pixelcast', W / 2, 26, hex('#f2c14e') >>> 0, { scale: 4, align: 'center', outline: hex('#140c18') >>> 0 })
  tp.text(`${PIECES.length} pixel-art animations / ${CAST.length} characters / MIT`, W / 2, top + ch + 14, hex('#efe6d6') >>> 0, { align: 'center', outline: hex('#140c18') >>> 0 })
  tp.text('for your game, website or videos', W / 2, top + ch + 30, hex('#b8a8c8') >>> 0, { align: 'center' })
  put(composite(t, new Uint8ClampedArray(W * H * 4), null), W, 0, 0, W, H, 0, 0)
  writeRGBA(file, img, W2, H2, 1)
}

const head = ({ title, desc, url, image, base }) => `<!doctype html>
<html lang="en" data-base="${base}">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}"><meta property="og:image" content="${image}"><meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&family=Pixelify+Sans:wght@500;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${base}style.css">
</head>
<body>`
const topbar = base => `<header class="bar"><a class="brand" href="${base}">pixelcast</a><nav><a href="${base}#pieces">Pieces</a><a href="${base}#cast">The cast</a><a href="${REPO}">GitHub</a></nav></header>`
const foot = base => `<footer class="foot"><p>Code MIT. Built on the open core of <a href="https://github.com/patch-gg/pixelfx">PixelFX</a> (MIT, Patch &amp; Hugo Duprez). <a href="${REPO}">Source on GitHub</a>.</p></footer>
<script type="module" src="${base}app.js"></script></body></html>`
const codeOf = p => `<pixel-cast piece="${p.id}"${p.cast ? ` cast="${p.cast.default}"` : ''}></pixel-cast>`

// ---------- home
let html = head({ title: 'pixelcast · free pixel-art animations, each with its own character', desc: `${PIECES.length} free pixel-art animations for games, websites and videos, performed by ${CAST.length} characters you can swap. One HTML tag, a sprite sheet, or a GIF or video.`, url: SITE + '/', image: SITE + '/og/home.png', base: './' })
html += topbar('./')
html += `<main>
<section class="hero">
  <canvas id="curtain" aria-label="The twenty characters of pixelcast standing on stage, taking turns to wave"></canvas>
  <div class="hero-copy">
    <h1>pixelcast</h1>
    <p class="lede">Free pixel-art animations for your game, website or videos, each with its own character. Pick a piece, swap who performs it, then copy one line or download a GIF or video.</p>
    <div class="install"><code>&lt;script type="module" src="https://cdn.jsdelivr.net/npm/pixelcast"&gt;&lt;/script&gt;</code></div>
    <p class="hero-links"><a class="btn primary" href="#pieces">Browse ${PIECES.length} pieces</a><a class="btn" href="${REPO}">Star on GitHub</a></p>
    <p class="pals" aria-label="Palette of the cast">${['classic', 'dusk', 'neon'].map((p, i) => `<button type="button" data-hero-pal="${p}" aria-pressed="${!i}">${p}</button>`).join('')}</p>
  </div>
</section>
<section id="pieces" class="pieces">
  <div class="filters">
    <div class="cats" role="group" aria-label="Categories">
      <button type="button" data-cat="all" aria-pressed="true">All <span>${PIECES.length}</span></button>
      ${CATEGORIES.filter(c => counts[c.id]).map(c => `<button type="button" data-cat="${c.id}" aria-pressed="false">${c.name} <span>${counts[c.id]}</span></button>`).join('')}
    </div>
    <div class="tools">
      <label class="search"><span class="sr">Search</span><input id="search" type="search" placeholder="Search by name, tag or character"></label>
      <label>Performed by <select id="cast-all"><option value="">Each piece's own</option>${CAST.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}</select></label>
      <button type="button" id="pause-all" class="btn small">Pause all</button>
    </div>
  </div>
  <ul id="grid" class="grid">
${ordered.map(p => `    <li class="tile" data-id="${p.id}" data-cat="${categoryOf(p.id)}" data-code="${esc(codeOf(p))}" data-search="${esc([p.name, p.id, ...(p.tags ?? []), p.cast ? compatible(p).map(nameOf).join(' ') : ''].join(' ').toLowerCase())}">
      <a class="thumb" href="./${p.id}/"><canvas aria-label="${esc(p.name)} preview"></canvas></a>
      <div class="meta"><a href="./${p.id}/"><b>${esc(p.name)}</b></a><span>${p.cast ? 'with ' + nameOf(p.cast.default) : CATEGORIES.find(c => c.id === categoryOf(p.id)).name}</span></div>
      <div class="acts"><button type="button" data-copy class="btn small">Copy tag</button><a class="btn small" href="./${p.id}/">Open</a></div>
    </li>`).join('\n')}
  </ul>
</section>
<section id="cast" class="cast">
  <h2>The cast</h2>
  <p>Twenty characters built from shaded parts on one skeleton, so any action can be performed by any of them that fits. Three palettes each.</p>
  <ul class="cast-list">${CAST.map(c => `<li><b>${esc(c.name)}</b> ${esc(c.blurb)}</li>`).join('')}</ul>
</section>
</main>`
html += foot('./')
writeFileSync(out + '/index.html', html)
homeOg(out + '/og/home.png', 1200, 630)
homeOg(out + '/og/social-preview.png', 1280, 640)

// ---------- one page per piece
ordered.forEach((p, i) => {
  const cat = CATEGORIES.find(c => c.id === categoryOf(p.id)), sib = ordered.filter(q => categoryOf(q.id) === cat.id), j = sib.indexOf(p)
  const prev = sib[(j - 1 + sib.length) % sib.length], next = sib[(j + 1) % sib.length]
  const variants = sib.filter(q => q !== p).slice(0, 4)
  const related = ordered.filter(q => categoryOf(q.id) !== cat.id && q.tags.some(t => p.tags.includes(t))).concat(ordered.filter(q => categoryOf(q.id) !== cat.id)).filter((q, k, a) => a.indexOf(q) === k).slice(0, 4)
  const base = '../../', url = `${SITE}/${p.id}/`, image = `${SITE}/og/${p.id.replace('/', '-')}.png`
  let h = head({ title: `${p.name} · pixelcast`, desc: p.desc, url, image, base }) + topbar(base)
  h += `<main class="piece">
<nav class="crumbs" aria-label="Breadcrumb"><a href="${base}">Gallery</a> / <a href="${base}?cat=${cat.id}#pieces">${cat.name}</a> / <span>${esc(p.name)}</span>
  <span class="pn"><a rel="prev" href="${base}${prev.id}/">Previous</a><a rel="next" href="${base}${next.id}/">Next</a></span></nav>
<header class="piece-head"><h1>${esc(p.name)}</h1><p>${esc(p.desc)}${p.cast ? ` Performed by <b id="actor-name">${nameOf(p.cast.default)}</b>.` : ''}</p></header>
<div class="stage-wrap"><div id="stage" class="stage" data-id="${p.id}"></div></div>
<div class="controls" role="toolbar" aria-label="Playback">
  <button type="button" id="play" class="btn">Pause</button><button type="button" id="step" class="btn" title="Next frame">Step</button>
  <label>Speed <select id="speed"><option value="0.25">0.25×</option><option value="0.5">0.5×</option><option value="1">1×</option><option value="2">2×</option></select></label>
  <label class="check"><input id="loop" type="checkbox" checked> Loop</label>
  <span class="group" role="group" aria-label="Palette">${['classic', 'dusk', 'neon'].map(x => `<button type="button" data-pal="${x}">${x}</button>`).join('')}</span>
  <span class="group" role="group" aria-label="Background"><button type="button" data-bg="scene">Scene</button><button type="button" data-bg="none">Transparent</button></span>
  <button type="button" id="share" class="btn">Share this view</button>
</div>
${p.cast ? `<section class="pick"><h2>Who performs it</h2><div id="cast-pick" class="avatars"></div></section>` : ''}
<section class="code">
  <div class="tabs" role="tablist"><button role="tab" type="button" data-tab="html" aria-selected="true">HTML</button><button role="tab" type="button" data-tab="js" aria-selected="false">JavaScript</button><button role="tab" type="button" data-tab="agent" aria-selected="false">Prompt for your agent</button></div>
  <pre id="code-html"></pre><pre id="code-js" hidden></pre><pre id="code-agent" hidden></pre>
  <p class="code-acts"><button type="button" id="copy-code" class="btn primary">Copy</button><button type="button" id="gif" class="btn">Download GIF</button><button type="button" id="video" class="btn">Download video</button><button type="button" id="sheet" class="btn">Download sprite sheet</button></p>
</section>
${variants.length ? `<section class="more"><h2>More ${cat.name.toLowerCase()}</h2><ul class="minis">${variants.map(q => `<li class="mini" data-id="${q.id}"><a href="${base}${q.id}/"><canvas aria-label="${esc(q.name)}"></canvas><span>${esc(q.name)}</span></a></li>`).join('')}</ul></section>` : ''}
<section class="more"><h2>Related</h2><ul class="minis">${related.map(q => `<li class="mini" data-id="${q.id}"><a href="${base}${q.id}/"><canvas aria-label="${esc(q.name)}"></canvas><span>${esc(q.name)}</span></a></li>`).join('')}</ul></section>
</main>`
  h += foot(base)
  mkdirSync(`${out}/${p.id}`, { recursive: true })
  writeFileSync(`${out}/${p.id}/index.html`, h)
  og(p, `${out}/og/${p.id.replace('/', '-')}.png`)
})
console.log(`site/ built: ${ordered.length} pieces`)
