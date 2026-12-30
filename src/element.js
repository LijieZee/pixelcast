// <pixel-cast piece="melee/flying-kick" cast="frog-knight" palette="dusk" speed="1" loop scale="3"></pixel-cast>
import { play } from './player.js'

const Base = typeof HTMLElement === 'undefined' ? class {} : HTMLElement
export class PixelCast extends Base {
  static observedAttributes = ['piece', 'cast', 'palette', 'speed', 'loop', 'bg', 'scale', 'paused']
  connectedCallback() {
    this.style.display ||= 'inline-block'
    const a = n => this.getAttribute(n)
    this.ctl = play(this, a('piece'), { cast: a('cast') || undefined, palette: a('palette') || 'classic', speed: +(a('speed') ?? 1), loop: a('loop') !== 'false', bg: a('bg') || 'scene', scale: a('scale') ? +a('scale') : 'auto', autoplay: !this.hasAttribute('paused') })
  }
  disconnectedCallback() { this.ctl?.destroy(); this.ctl = null }
  attributeChangedCallback(n, _, v) {
    const c = this.ctl; if (!c) return
    if (n === 'piece') c.setPiece(v); else if (n === 'cast') c.setCast(v); else if (n === 'palette') c.setPalette(v)
    else if (n === 'speed') c.setSpeed(+v); else if (n === 'loop') c.setLoop(v !== 'false'); else if (n === 'bg') c.setBackground(v)
    else if (n === 'paused') v === null ? c.play() : c.pause()
  }
  get controller() { return this.ctl }
}
if (typeof customElements !== 'undefined' && !customElements.get('pixel-cast')) customElements.define('pixel-cast', PixelCast)
