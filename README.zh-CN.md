<p align="center">
  <a href="https://lijiezee.github.io/pixelcast/">
    <img src="docs/readme/mosaic.gif" alt="六个像素风场景同时播放：青蛙骑士飞踢哥布林，女巫释放一圈冰晶，巨龙喷火，矮人锤打发光的金属锭，精灵射中靶心，史莱姆被压扁后露出笑脸" width="100%">
  </a>
</p>

<h1 align="center">pixelcast</h1>

<p align="center">
  <b>带着一整支角色阵容的像素风特效。</b><br>
  浏览器里只要一个 HTML 标签，任何游戏引擎都能用的精灵图。
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/pixelcast"><img src="https://img.shields.io/npm/v/pixelcast?color=f2c14e&labelColor=211832" alt="npm 版本"></a>
  <a href="https://bundlephobia.com/package/pixelcast"><img src="https://img.shields.io/bundlephobia/minzip/pixelcast?label=size&color=f2c14e&labelColor=211832" alt="包体积"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-f2c14e?labelColor=211832" alt="MIT 许可证"></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <b>简体中文</b>
</p>

<p align="center">
  <a href="https://lijiezee.github.io/pixelcast/"><b>打开作品库</b></a> ·
  <a href="#install">安装</a> ·
  <a href="#the-cast">角色阵容</a> ·
  <a href="#for-ai-agents">给 AI 智能体</a>
</p>

---

大多数像素特效包的每个动作都用同一个灰色替身来演，所以看起来全都一样。**在 pixelcast 里，每个动作都有自己的角色**：青蛙骑士来飞踢，女巫来释放冰霜新星，矮人来打铁。而且 20 个角色中的任何一个都能通过一个属性顶替上场。

每个片段在作品库里都有自己的页面：大舞台，播放 / 逐帧 / 调速 / 循环，角色与配色选择器，可直接复制的一行代码，精灵图下载，以及相关片段。你的选择会保存在 URL 里，所以分享出去的链接就是你看到的样子。

<a id="install"></a>
## 安装

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/pixelcast"></script>
<pixel-cast piece="melee/flying-kick" cast="frog-knight"></pixel-cast>
```

就这么简单。也可以用 npm：

```bash
npm i pixelcast
```

## 用法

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

Web 组件以属性的形式接受同样的选项：`piece`、`cast`、`palette`、`speed`、`loop`、`bg`（`scene`，或用 `none` 得到透明背景）、`scale` 和 `paused`。

### 导出给你的游戏引擎

```js
import { toSpriteSheet } from 'pixelcast/export'

const sheet = toSpriteSheet('ranged/arrow-shot', { cast: 'elf-archer', fps: 12, bg: 'none' })
const png = await sheet.png() // Blob
sheet.json                    // Aseprite-style frames: works in Phaser, Godot, Unity, Aseprite
```

作品库里的每个片段也都有一个 **Download sprite sheet**（下载精灵图）按钮。

## 里面有什么

**200 个片段**，分为 17 个类别：

| 有角色出演 | | 纯特效 | |
|---|---:|---|---:|
| 移动 | 12 | 火焰与烟雾 | 11 |
| 近战 | 12 | 爆炸 | 11 |
| 远程 | 12 | 水与冰 | 12 |
| 魔法 | 13 | 自然 | 12 |
| 受击反应 | 12 | 电 | 11 |
| 表情动作 | 12 | 光与光环 | 11 |
| 日常生活 | 13 | UI 与奖励 | 12 |
| Boss | 12 | 转场 | 11 |
|  |  | 粒子 | 11 |

每个片段都是一段带有自己场景的短循环：预备、动作、命中（合适的地方会有顿帧和震屏）以及收势。

<a id="the-cast"></a>
## 角色阵容

<p align="center"><img src="docs/readme/cast.gif" alt="pixelcast 的二十个角色站在木制舞台上，轮流挥手" width="100%"></p>

Pip（狐狸信使）· Brick（石魔像）· Sir Ribbit（青蛙骑士）· Kora（格斗家）· Moss（精灵弓箭手）· Gizmo（哥布林枪手）· Vela（女巫）· Bones（骷髅法师）· Blop（史莱姆）· Tank（兽人）· Mimi（猫）· Unit-7（机器人）· Hilda（矮人铁匠）· Chef Truffle（松露大厨）· Ember（巨龙）· Kraken Jr.（小海怪）· Nova（宇航员）· Pepper（海盗）· Sprout（小树苗）· Rook（乌鸦侦探）

角色都由带明暗的形状搭在同一副骨架上（两段式四肢、光从左上方照来、每一侧单独描边），所以任何动作都能用在体型兼容的每个角色身上。每个角色有三套配色。

**想要新角色？[提议一个角色](../../issues/new?template=new-character.yml)。** 贡献者名单见[英文 README](README.md#contributing)。

<a id="for-ai-agents"></a>
## 给 AI 智能体

pixelcast 附带 [`AGENTS.md`](AGENTS.md)、[`llms.txt`](llms.txt)，以及放在 [`skill/`](skill/) 里的 Claude Code 技能。你可以这样问你的智能体：

> Add a coin-burst reward when the player levels up, using pixelcast.
>
> （在玩家升级时，用 pixelcast 加一个金币迸发的奖励特效。）

作品库的每个页面还有一个 **Prompt for your agent**（给智能体的提示词）标签页，里面是可以直接用的代码片段。

## 致谢

- 基于 **[PixelFX](https://github.com/patch-gg/pixelfx)** 的开源核心，作者 Patch 和 Hugo Duprez（MIT），连同其许可证一起收录在 `src/vendor/pixelfx` 中。详见 [NOTICE.md](NOTICE.md)。
- **[Sprite Fusion pixel-art VFX](https://www.spritefusion.com/pixel-art-vfx)**，作者 Hugo Duprez，PixelFX 以它为基础。

## 参与贡献

欢迎贡献角色、片段、配色、示例和翻译。可以从一个 [good first issue](../../issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) 开始，或者阅读 [CONTRIBUTING.md](CONTRIBUTING.md)。我们会在 48 小时内回复。

## 许可证

[MIT](LICENSE)。这些片段和精灵图可以用在任何游戏或网站里，商用与否都可以。我们很想看看你做出了什么：[给我们看看](../../discussions)。

---

<p align="center">
  如果 pixelcast 让你的项目多了一点生气，请<b>⭐ 给仓库点个星</b>，这能帮助更多人发现它。<br>
  由 <a href="https://github.com/LijieZee">Eliot Zhang</a> 在马德里制作。
</p>
