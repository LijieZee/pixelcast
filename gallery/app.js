// Gallery runtime: live thumbnails, the curtain-call hero and the piece page controls.
import { PIECES, pieces, CAST, character, play, renderFrame, toRGBA, compatible, drawCharacter, toSpriteSheet, toGif } from './pixelcast.min.js'

const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)]
const nameOf = id => CAST.find(c => c.id === id)?.name ?? id
const base = document.documentElement.dataset.base || './'
const params = new URLSearchParams(location.search)

// A canvas that renders a piece only while visible.
function liveThumb(canvas, piece, getOpts) {
  const ctx = canvas.getContext('2d'), [w, h] = piece.size
  canvas.width = w; canvas.height = h
  const img = ctx.createImageData(w, h)
  let visible = false, t = Math.random() * piece.duration, last = 0
  const paint = () => { toRGBA(renderFrame(piece, t, getOpts()), null, img.data); ctx.putImageData(img, 0, 0) }
  new IntersectionObserver(e => { visible = e[0].isIntersecting }).observe(canvas)
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  paint()
  const tick = now => { requestAnimationFrame(tick); if (!visible || reduce || document.body.dataset.paused === '1') { last = now; return } t += Math.min(0.1, (now - (last || now)) / 1000); last = now; paint() }
  requestAnimationFrame(tick)
  return { paint }
}

// The curtain call: every character standing on stage, breathing, waving in turn.
const curtain = {
  id: 'hero', size: [880, 170], origin: [440, 156], duration: 8, scene: 'dojo', cast: null,
  draw(p, t, x) {
    const row = CAST.filter(c => c.rig !== 'XL'), big = CAST.filter(c => c.rig === 'XL')
    big.forEach((c, i) => { const ch = character(c.id, x.palette); drawCharacter(p, ch, { x: i ? 352 : -352, face: i ? -1 : 1, t: t * 6, wing: 0.3 + Math.sin(t * 2) * 0.2, eyes: Math.sin(t * 1.3 + i) > 0.97 ? 'closed' : 'open' }) })
    row.forEach((c, i) => {
      const ch = character(c.id, x.palette), xx = -280 + i * (560 / (row.length - 1)), turn = Math.floor(t / (8 / row.length)) === i
      const wave = turn ? Math.sin(t * 16) : 0
      drawCharacter(p, ch, { x: xx, face: xx < 0 ? 1 : -1, t: t * 6 + i, crouch: Math.sin(t * 3 + i) * 0.6, nh: turn ? [12 + wave * 4, -64] : [8, -38], eyes: turn ? 'happy' : Math.sin(t * 1.7 + i * 2.3) > 0.985 ? 'closed' : 'open', mouth: turn ? 'open' : 'smile' })
    })
  },
}

function heroInit() {
  const c = $('#curtain'); if (!c) return
  let pal = 'classic'
  liveThumb(c, curtain, () => ({ palette: pal }))
  $$('[data-hero-pal]').forEach(b => b.addEventListener('click', () => { pal = b.dataset.heroPal; $$('[data-hero-pal]').forEach(x => x.setAttribute('aria-pressed', x === b)) }))
}

function copy(btn, text) {
  navigator.clipboard?.writeText(text).then(() => { const o = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => (btn.textContent = o), 1200) })
}

function gridInit() {
  const grid = $('#grid'); if (!grid) return
  let castAll = '', filterCat = params.get('cat') || 'all', q = ''
  $$('.tile', grid).forEach(tile => {
    const piece = pieces[tile.dataset.id]
    liveThumb($('canvas', tile), piece, () => ({ cast: castAll && compatible(piece).includes(castAll) ? castAll : undefined }))
    $('[data-copy]', tile)?.addEventListener('click', e => copy(e.currentTarget, tile.dataset.code))
  })
  const apply = () => $$('.tile', grid).forEach(t => { t.hidden = !((filterCat === 'all' || t.dataset.cat === filterCat) && (!q || t.dataset.search.includes(q))) })
  $$('[data-cat]').forEach(b => b.addEventListener('click', () => { filterCat = b.dataset.cat; $$('[data-cat]').forEach(x => x.setAttribute('aria-pressed', x === b)); apply() }))
  $('#search')?.addEventListener('input', e => { q = e.target.value.trim().toLowerCase(); apply() })
  $('#cast-all')?.addEventListener('change', e => { castAll = e.target.value })
  $('#pause-all')?.addEventListener('click', e => { const p = document.body.dataset.paused === '1'; document.body.dataset.paused = p ? '0' : '1'; e.currentTarget.textContent = p ? 'Pause all' : 'Play all' })
  apply()
}

function pieceInit() {
  const stage = $('#stage'); if (!stage) return
  const piece = pieces[stage.dataset.id]
  const st = { cast: params.get('cast') || piece.cast?.default, palette: params.get('pal') || 'classic', speed: +(params.get('speed') || 1), loop: params.get('loop') !== '0', bg: params.get('bg') || 'scene' }
  const ctl = play(stage, piece, { ...st, scale: 'auto' })
  const code = () => {
    const attrs = [`piece="${piece.id}"`, piece.cast && st.cast !== piece.cast.default ? `cast="${st.cast}"` : piece.cast ? `cast="${st.cast}"` : '', st.palette !== 'classic' ? `palette="${st.palette}"` : '', st.speed !== 1 ? `speed="${st.speed}"` : ''].filter(Boolean).join(' ')
    const opts = [piece.cast ? `cast: '${st.cast}'` : '', st.palette !== 'classic' ? `palette: '${st.palette}'` : '', st.speed !== 1 ? `speed: ${st.speed}` : ''].filter(Boolean).join(', ')
    $('#code-html').textContent = `<pixel-cast ${attrs}></pixel-cast>`
    $('#code-js').textContent = `play('#stage', '${piece.id}'${opts ? `, { ${opts} }` : ''})`
    $('#code-agent').textContent = `Add the pixelcast piece "${piece.name}" (${piece.id})${piece.cast ? ` performed by ${nameOf(st.cast)} (${st.cast})` : ''} to my page. Install with <script type="module" src="https://cdn.jsdelivr.net/npm/pixelcast"></script> and use <pixel-cast ${attrs}></pixel-cast>.`
    const u = new URL(location.href); u.search = ''
    if (piece.cast && st.cast !== piece.cast.default) u.searchParams.set('cast', st.cast)
    if (st.palette !== 'classic') u.searchParams.set('pal', st.palette)
    if (st.speed !== 1) u.searchParams.set('speed', st.speed)
    if (!st.loop) u.searchParams.set('loop', '0')
    if (st.bg !== 'scene') u.searchParams.set('bg', st.bg)
    history.replaceState(null, '', u)
    $('#actor-name') && ($('#actor-name').textContent = piece.cast ? nameOf(st.cast) : '')
  }
  const toggle = $('#play'); const sync = () => { toggle.textContent = ctl.playing ? 'Pause' : 'Play'; toggle.setAttribute('aria-pressed', !ctl.playing) }
  toggle.addEventListener('click', () => { ctl.toggle(); sync() })
  $('#step').addEventListener('click', () => { ctl.step(1); sync() })
  $('#speed').value = String(st.speed); $('#speed').addEventListener('change', e => { st.speed = +e.target.value; ctl.setSpeed(st.speed); code() })
  $('#loop').checked = st.loop; $('#loop').addEventListener('change', e => { st.loop = e.target.checked; ctl.setLoop(st.loop); if (st.loop) ctl.play(); sync(); code() })
  $$('[data-pal]').forEach(b => { b.setAttribute('aria-pressed', b.dataset.pal === st.palette); b.addEventListener('click', () => { st.palette = b.dataset.pal; ctl.setPalette(st.palette); $$('[data-pal]').forEach(x => x.setAttribute('aria-pressed', x === b)); $$('.avatar canvas').forEach(c => c._paint?.()); code() }) })
  $$('[data-bg]').forEach(b => { b.setAttribute('aria-pressed', b.dataset.bg === st.bg); b.addEventListener('click', () => { st.bg = b.dataset.bg; ctl.setBackground(st.bg); stage.dataset.bg = st.bg; $$('[data-bg]').forEach(x => x.setAttribute('aria-pressed', x === b)); code() }) })
  stage.dataset.bg = st.bg
  // cast picker: a little portrait of every compatible character
  const pick = $('#cast-pick')
  if (pick && piece.cast) {
    for (const id of compatible(piece)) {
      const b = document.createElement('button'); b.className = 'avatar'; b.type = 'button'; b.title = nameOf(id); b.setAttribute('aria-label', `Perform with ${nameOf(id)}`)
      const cv = document.createElement('canvas'), big = character(id).rig === 'XL'
      const por = { id: 'p', size: big ? [170, 150] : [70, 122], origin: big ? [80, 146] : [32, 118], duration: 1, scene: null, cast: null, draw(p, t, x) { drawCharacter(p, character(id, st.palette), { t: 3 }) } }
      cv.width = por.size[0]; cv.height = por.size[1]
      const paint = () => { const ctx = cv.getContext('2d'), img = ctx.createImageData(cv.width, cv.height); toRGBA(renderFrame(por, 0, {}), null, img.data); ctx.putImageData(img, 0, 0) }
      cv._paint = paint; paint()
      const label = document.createElement('span'); label.textContent = nameOf(id)
      b.append(cv, label); b.setAttribute('aria-pressed', id === st.cast)
      b.addEventListener('click', () => { st.cast = id; ctl.setCast(id); $$('.avatar', pick).forEach(x => x.setAttribute('aria-pressed', x === b)); code() })
      pick.append(b)
    }
  }
  $$('[data-tab]').forEach(b => b.addEventListener('click', () => { $$('[data-tab]').forEach(x => x.setAttribute('aria-selected', x === b)); $$('.code pre').forEach(pre => (pre.hidden = pre.id !== 'code-' + b.dataset.tab)) }))
  $('#copy-code').addEventListener('click', e => copy(e.currentTarget, $$('.code pre').find(p => !p.hidden).textContent))
  $('#share').addEventListener('click', e => copy(e.currentTarget, location.href))
  const dl = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000) }
  const fname = () => piece.id.replace('/', '-') + (st.cast ? '-' + st.cast : '')
  const busy = (b, label) => { const was = b.textContent; b.textContent = label; b.disabled = true; return () => { b.textContent = was; b.disabled = false } }
  $('#sheet').addEventListener('click', async () => {
    const s = toSpriteSheet(piece, { cast: st.cast, palette: st.palette, bg: st.bg === 'scene' ? 'scene' : 'none' })
    dl(await s.png(), fname() + '.png'); dl(new Blob([JSON.stringify(s.json, null, 1)], { type: 'application/json' }), fname() + '.json')
  })
  $('#gif').addEventListener('click', e => {
    const done = busy(e.currentTarget, 'Making GIF…')
    setTimeout(() => { try { dl(new Blob([toGif(piece, { cast: st.cast, palette: st.palette, bg: st.bg === 'scene' ? 'scene' : 'none', scale: 3 })], { type: 'image/gif' }), fname() + '.gif') } finally { done() } }, 30)
  })
  // Video: the loop recorded in real time from a ×3 canvas, about 5 s long (mp4 where the browser can, webm elsewhere)
  const vt = window.MediaRecorder && ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t))
  if (!vt || !HTMLCanvasElement.prototype.captureStream) $('#video').hidden = true
  $('#video').addEventListener('click', e => {
    const [w, h] = piece.size, S = 3, loops = Math.max(1, Math.ceil(5 / piece.duration)), D = piece.duration * loops
    const c = document.createElement('canvas'), g = c.getContext('2d'), src = document.createElement('canvas'), sg = src.getContext('2d')
    c.width = w * S; c.height = h * S; src.width = w; src.height = h
    const img = sg.createImageData(w, h), opts = { cast: st.cast, palette: st.palette, bg: st.bg === 'scene' ? 'scene' : 'none' }
    const rec = new MediaRecorder(c.captureStream(30), { mimeType: vt, videoBitsPerSecond: 8e6 }), chunks = []
    const done = busy(e.currentTarget, `Recording ${Math.round(D)} s…`)
    rec.ondataavailable = ev => ev.data.size && chunks.push(ev.data)
    rec.onstop = () => { dl(new Blob(chunks, { type: vt }), fname() + (vt.includes('mp4') ? '.mp4' : '.webm')); done() }
    let t0
    const draw = now => {
      t0 ??= now; const t = (now - t0) / 1000
      if (t >= D) return rec.stop()
      toRGBA(renderFrame(piece, t % piece.duration, opts), opts.bg === 'none' ? '#211832' : null, img.data) // video has no transparency: the stage colour
      sg.putImageData(img, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(src, 0, 0, c.width, c.height)
      requestAnimationFrame(draw)
    }
    rec.start(); requestAnimationFrame(draw)
  })
  addEventListener('keydown', e => { if (e.target.closest('input,select,textarea')) return; if (e.key === ' ') { e.preventDefault(); ctl.toggle(); sync() } if (e.key === 'ArrowRight' && $('[rel=next]')) location.href = $('[rel=next]').href; if (e.key === 'ArrowLeft' && $('[rel=prev]')) location.href = $('[rel=prev]').href })
  $$('.mini').forEach(m => liveThumb($('canvas', m), pieces[m.dataset.id], () => ({})))
  sync(); code()
}

heroInit(); gridInit(); pieceInit()
