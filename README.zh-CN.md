<p align="center">
  <a href="https://lijiezee.github.io/pixelcast/">
    <img src="docs/readme/mosaic.gif" alt="六段像素动画同时播放：青蛙骑士飞踢哥布林，女巫召唤一圈冰刺，巨龙喷火，矮人锻打发光的铁块，精灵射中靶心，史莱姆被压扁后笑了" width="100%">
  </a>
</p>

<h1 align="center">pixelcast</h1>

<p align="center">
  <b>200 段免费像素动画，给你的游戏、网站和视频用。</b><br>
  每段动画都有自己的角色。一个 HTML 标签、一张适配任何引擎的精灵表，或者直接下载 GIF 和视频。
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/pixelcast"><img src="https://img.shields.io/npm/v/pixelcast?color=f2c14e&labelColor=211832" alt="npm 版本"></a>
  <a href="https://bundlephobia.com/package/pixelcast"><img src="https://img.shields.io/bundlephobia/minzip/pixelcast?label=size&color=f2c14e&labelColor=211832" alt="包大小"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-f2c14e?labelColor=211832" alt="MIT 协议"></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <b>简体中文</b>
</p>

<p align="center">
  <a href="https://lijiezee.github.io/pixelcast/"><b>打开动画库</b></a> ·
  <a href="#安装">安装</a> ·
  <a href="#角色">角色</a> ·
  <a href="#ai-助手">AI 助手</a>
</p>

---

很多像素特效包里，所有动作都由同一个灰色假人来做，看起来千篇一律。**pixelcast 给每个动作配了专属角色**：青蛙骑士负责飞踢，女巫负责冰霜新星，矮人负责打铁。20 个角色里任何一个都可以用一个属性换上场。

动画库里每段动画都有单独的页面：大画面预览，播放、逐帧、调速、循环，切换角色和配色，一键复制代码，下载 GIF、视频和精灵表，还有相关推荐。你调好的设置会写进网址，发给别人时看到的就是同一个效果。

## 安装

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/pixelcast"></script>
<pixel-cast piece="melee/flying-kick" cast="frog-knight"></pixel-cast>
```

就这两行。也可以用 npm：

```bash
npm i pixelcast
```

## 使用

```js
import { play } from 'pixelcast'

const fx = play('#stage', 'magic/frost-nova', {
  cast: 'witch',      // 任何体型匹配的角色
  palette: 'dusk',    // classic · dusk · neon
  speed: 1,
  loop: true,
})

fx.setCast('skeleton-mage') // 实时换角色
fx.step()                   // 逐帧播放
fx.pause()
```

Web 组件用同样的选项，写成属性即可：`piece`、`cast`、`palette`、`speed`、`loop`、`bg`（`scene`，或 `none` 表示透明背景）、`scale` 和 `paused`。

### 导出到游戏引擎

```js
import { toSpriteSheet } from 'pixelcast/export'

const sheet = toSpriteSheet('ranged/arrow-shot', { cast: 'elf-archer', fps: 12, bg: 'none' })
const png = await sheet.png() // Blob
sheet.json                    // Aseprite 格式的帧数据：Phaser、Godot、Unity、Aseprite 都能用
```

### GIF 和视频

```js
import { toGif } from 'pixelcast/export'

const gif = toGif('particles/fireworks', { scale: 3 }) // Uint8Array，循环播放的 GIF
```

动画库的每个页面都有 **Download GIF**、**Download video** 和 **Download sprite sheet** 按钮，下载后可以直接放进短视频、PPT 或直播画面。

## 内容

**200 段动画**，共 17 个分类：

| 角色动作 | | 特效 | |
|---|---:|---|---:|
| 移动 | 12 | 火焰与烟雾 | 11 |
| 近战 | 12 | 爆炸 | 11 |
| 远程 | 12 | 水与冰 | 12 |
| 魔法 | 13 | 自然 | 12 |
| 受击 | 12 | 闪电 | 11 |
| 表情 | 12 | 光效与光环 | 11 |
| 日常 | 13 | 界面与奖励 | 12 |
| Boss | 12 | 转场 | 11 |
|  |  | 粒子 | 11 |

每段都是带场景的短循环：蓄力、出手、命中（需要时加顿帧和震屏），再收招。

## 角色

<p align="center"><img src="docs/readme/cast.gif" alt="pixelcast 的 20 个角色站在木头舞台上，轮流挥手" width="100%"></p>

狐狸快递员 Pip · 石头人 Brick · 青蛙骑士 Sir Ribbit · 格斗家 Kora · 精灵弓手 Moss · 哥布林枪手 Gizmo · 女巫 Vela · 骷髅法师 Bones · 史莱姆 Blop · 兽人 Tank · 猫咪 Mimi · 机器人 Unit-7 · 矮人铁匠 Hilda · 松露厨师 Chef Truffle · 巨龙 Ember · 小海怪 Kraken Jr. · 宇航员 Nova · 海盗 Pepper · 小芽 Sprout · 乌鸦侦探 Rook

所有角色都用带光影的图形搭在同一套骨架上（两节式四肢，光从左上方来，每侧单独描边），所以同体型的角色可以互换任何动作。每个角色有三套配色。

**想加新角色？[提交角色建议](../../issues/new?template=new-character.yml)。**

## AI 助手

pixelcast 自带 [`AGENTS.md`](AGENTS.md)、[`llms.txt`](llms.txt)，以及放在 [`skill/`](skill/) 里的 Claude Code 技能。可以直接对你的 AI 助手说：

> Add a coin-burst reward when the player levels up, using pixelcast.
>
> （玩家升级时，用 pixelcast 加一个金币爆开的奖励动画。）

动画库每个页面还有 **Prompt for your agent** 标签，里面是现成的提示词。

## 致谢

- 基于 **[PixelFX](https://github.com/patch-gg/pixelfx)** 的开源核心，作者 Patch 和 Hugo Duprez（MIT 协议），代码和协议一起放在 `src/vendor/pixelfx`。详见 [NOTICE.md](NOTICE.md)。
- **[Sprite Fusion pixel-art VFX](https://www.spritefusion.com/pixel-art-vfx)**，作者 Hugo Duprez，PixelFX 在它的基础上开发。

## 参与

欢迎贡献角色、动画、配色、示例和翻译。可以先看 [good first issue](../../issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22) 或 [CONTRIBUTING.md](CONTRIBUTING.md)。

## 协议

[MIT](LICENSE)。动画和精灵表可以用在任何游戏或网站里，商用也没问题。做了什么作品，欢迎[来分享](../../discussions)。

---

<p align="center">
  如果 pixelcast 让你的项目更生动一点，欢迎 <b>⭐ 给仓库点个星</b>，能帮更多人找到它。<br>
  由 <a href="https://github.com/LijieZee">LijieZee</a> 在马德里制作。
</p>
