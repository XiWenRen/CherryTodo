---
name: pokemon-companion-onboarding
description: End-to-end standard workflow for onboarding a new playable Pokémon companion in CherryTodo/JevTodo (or upgrading a "coming soon" preset Pokémon to full playable status). Covers official SVG and anime voice sourcing, asset quality standards, 21-frame rigged SVG animation and 3-mood head portraits, high-FPS Canvas 2D skill VFX, anime catchphrase audio integration, rarity-tier unlock registration, and verification.
---

# Pokémon Companion Onboarding Skill

本 Skill 定义了在 CherryTodo / JevTodo 中「完整上线一只新宝可梦伴侣」（或将图鉴中标为 `comingSoon: true` 的预设宝可梦升级为完全体）的标准工程流程与资产规范。

---

## 总览流程与交付清单

上线一只完整宝可梦需要同时交付 **4 类资产 + 4 处代码注册**：

1. **矢量图鉴与静息图**：`public/assets/pokemon/{dexId}.svg`、`{dexId}-sleep.svg`
2. **21 帧动画包**：`public/assets/pokemon/{dexId}-frames/`（`idle-0~5`、`runjump-0~5`、`skill-0~5`、`sleep-0~2`）
3. **3 态头像气泡**：`public/assets/pokemon/{dexId}-heads/`（`wait.svg`、`magnet.svg`、`fed.svg`）
4. **原版动画语音**：`public/assets/audio/pokemon/{dexId}-feed.*`、`{dexId}-skill.*`
5. **Canvas 2D 技能特效**：`src/components/<Name><Skill>Canvas.tsx` + 注册到 `src/components/PokemonSkillAttackOverlay.tsx`
6. **伴侣组件与皮肤注册**：`src/components/companions/PokemonPets.tsx` + `src/plugins/skins/packs/PokemonSkins.tsx`（含 `rarityTier` 与 `mouthAnchor`）+ `src/utils/pokemonAudio.ts`

---

## 第一步：资产检索与素材标准

### 1.1 官方 2D 图鉴 SVG（基础造型）
- **优先来源**：PokeAPI Dream World 官方平涂矢量图：
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/dream-world/{dexId}.svg`
- **素材标准**：
  - 必须为纯矢量 `<svg>`（非位图 `<image>` 内嵌），轮廓线统一为深色描边（如 `#0d131a`），大面积平涂色块与高光/阴影分层清晰。
  - 若已有预设的 `comingSoon` 宝可梦，该 `{dexId}.svg` 通常已存在于 `public/assets/pokemon/{dexId}.svg`，直接以其作为拆件母版。

### 1.2 原版动画口头禅语音（禁止合成音与游戏电子音）
- **核心原则**：必须使用**动画片原声口头禅**（如皮卡丘 `Pikachu!`，伊布 `Bui! / Evoi!`，波克比 `Tokepi~ Prrriii~!`，可达鸭 `Psy~! / Psy-yi-yi... Psyduck!`），**不要使用 Web Audio 合成人声，也不要使用早期游戏 8-bit 电子叫声**（如 PokeAPI `cries/legacy`、`001.wav` 等）。
- **常用开源/社区检索源**：
  - GitHub 动画音声库：`RodXorDevX/pokedex-api-sounds`（`Poke-Sounds/{dexId}.wav`）、`AlucardTheFirstHunter/CryReplacementMod`（`assets/Anime/{dexId}.ogg`）、`estibenjack/pokemon-soundboard`
  - 音效板检索：`myinstants.com`（搜索宝可梦英文/日文名）
- **强制试听与验收标准**：
  - 下载至临时目录后，**必须逐个试听验证**（用 `read_file` 音频能力或本地播放器检查），淘汰以下不合格音频：
    1. 带有背景音乐（BGM）或多人杂音的片段；
    2. 英文旁白/训练家喊招式名（如 `"FIRE BLAST!"`）；
    3. 鬼畜变调、尖叫破音或时长超过 `3s` 的拖沓片段；
    4. 游戏电子合成叫声。
  - **配音选型**：
    - `{dexId}-feed.(mp3|wav|ogg)`：**投喂音**——短促、俏皮、愉悦（建议 `0.4s ~ 1.2s`）。
    - `{dexId}-skill.(mp3|wav|ogg)`：**技能音**——更有力量感、蓄力喊声或附带原版招式音效（建议 `0.8s ~ 2.2s`）。

---

## 第二步：绘制 21 帧动画与 3 态头像 SVG

> 核心约束：`src/components/companions/PokemonPets.tsx` 通过堆叠渲染 21 个 `<img>` 并按帧表切换 `opacity` 来播放动画，因此**同一只宝可梦的所有 21 帧 SVG 必须拥有完全相同的扩边 `viewBox`**，否则切换帧时角色会抖动错位。

### 2.1 母版拆组（Rigging）与扩边 `viewBox`
1. **扩边 `viewBox`**：在原 `{dexId}.svg` 的 `viewBox` 基础上向四周扩充安全边距（通常左/上各留 `16~38px`，宽/高各增加 `30~58px`），确保跳跃腾空（`translate(0, -20)`）、落地压扁（`scale(1.11, 0.85)`）及技能粒子不被裁切。
2. **语义化骨骼分组**：在 `<g id="body-rig">` 内按关节拆分：
   - 常见分组：`#tail`、`#torso` / `#body-base`、`#left-foot`、`#right-foot`、`#left-arm`、`#right-arm`、`#head` / `#ears` / 特征部件（如 `#bulb`、火焰尾、龟壳），外层可加 `#bg-fx`（背景光效/速度线）与前景 `#fx`。
   - 旋转与缩放围绕**真实关节枢轴点**：例如全身压扁/拉伸以脚底中心 `(cx, footY)` 为锚点：`translate(cx footY) scale(sx sy) translate(-cx -footY)`；四肢/尾巴围绕根部关节旋转 `rotate(deg jointX jointY)`。

### 2.2 固定 21 帧命名与动作编排（对应 `STANDARD_FRAMES`）
在 `public/assets/pokemon/{dexId}-frames/` 下生成以下 **21 个 SVG**（不可增减文件名）：

| 分组 | 文件名 | 动作要求与关键帧要点 |
| :--- | :--- | :--- |
| **Idle 待机 (6帧)** | `idle-0.svg` | 标准自然站姿（所有动画的基准参考帧） |
| | `idle-1.svg` / `idle-2.svg` / `idle-5.svg` | 极轻微呼吸、尾巴/耳朵/手臂小幅摆动（`±2°~5°`） |
| | `idle-3.svg` | 眨眼过渡（半眯眼） |
| | `idle-4.svg` | 完全闭眼（平滑圆弧闭眼线 `#0d131a`） |
| **RunJump 跑跳 (6帧)** | `runjump-0.svg` / `runjump-1.svg` | 交替奔跑迈步（前倾 `-5°~-7°`，左右脚交替旋转 `±22°`，可配 `#bg-fx` 速度线） |
| | `runjump-2.svg` | 起跳前下蹲蓄力（压扁如 `scale(1.09 0.87)`，下沉 `y +4`） |
| | `runjump-3.svg` | 腾空最高点（大幅上移 `y -18~-22`，纵向拉长 `scale(0.94 1.09)`，配 `#bg-fx` 星点/风纹） |
| | `runjump-4.svg` | 落地缓冲压扁（`y +5`，`scale(1.11 0.85)`） |
| | `runjump-5.svg` | 回弹收势，回到轻盈姿态 |
| **Skill 技能 (6帧)** | `skill-0.svg` / `skill-1.svg` | 蓄力压低姿态，`#bg-fx` 聚能光晕初现 |
| | `skill-2.svg` / `skill-3.svg` | **技能爆发主帧**（高能前冲/仰首释放，双帧高频交替闪烁增强张力，绘制属性特征 FX 如电弧/火焰/叶片/水波/念力圈） |
| | `skill-4.svg` / `skill-5.svg` | 释放余韵与稳步落地收招 |
| **Sleep 睡眠 (3帧)** | `sleep-0.svg` / `sleep-1.svg` / `sleep-2.svg` | 全程闭眼 + 柔和腮红 + 微幅慢速呼吸（`y +1~+3`，`scale(1.02 0.98)` 到 `(1.03 0.96)`，耳朵/尾巴下垂放松） |

### 2.3 静息闭眼图与 3 态头像气泡
1. **`public/assets/pokemon/{dexId}-sleep.svg`**：复制基础 `{dexId}.svg`，将眼睛替换为闭眼弧线（`stroke="#0d131a" stroke-linecap="round"`）与淡粉色腮红，供非帧动画兜底与静息过渡使用。
2. **`public/assets/pokemon/{dexId}-heads/`**（3 个 SVG，**必须共享同一紧凑裁剪的头部 `viewBox`**）：
   - `wait.svg`：樱桃拖起等待投喂时的专注/呆萌正脸。
   - `magnet.svg`：樱桃靠近磁吸时的期待亮眼表情（可加张嘴微笑、双眸高光或小星星）。
   - `fed.svg`：投喂成功后的惬意满足表情（弯月闭眼 `^ ◡ ^` + 暖意腮红）。

---

## 第三步：实现全屏 Canvas 2D 技能特效

1. **新建特效组件**：`src/components/<Name><Skill>Canvas.tsx`
   - 统一 Props 接口：
     ```ts
     export interface SkillCanvasProps {
       origin: { x: number; y: number }; // 悬浮精灵球中心点
       target: RectBox;                  // 任务舞台矩形 (#cherry-task-list-stage)
       cardRects: RectBox[];             // 屏幕上可见任务卡片的矩形列表
       durationMs?: number;
     }
     ```
   - **渲染性能铁律**：
     - 全程使用 `requestAnimationFrame` + `devicePixelRatio` 高清适配，并在 `useEffect` 清理阶段 `cancelAnimationFrame`。
     - **严禁在每帧绘制粒子/射线时高频调用 `ctx.shadowBlur`**（会导致低端机掉帧）。必须在挂载时使用离屏 `<canvas>` 预烘焙径向光晕与属性粒子 Sprite（参考 `src/components/PikachuThunderboltCanvas.tsx` 中的 `createGlowSprite` / `createStarSprite`），主循环内直接 `ctx.drawImage` 叠加 `'lighter'` 混合模式。
   - **三段式演出编排（总时长约 `1400ms ~ 1600ms`）**：
     - **阶段 1 蓄力（`0 ~ 300ms`）**：在 `origin` 处聚拢属性光球/气旋。
     - **阶段 2 弹道释放（`250 ~ 900ms`）**：从 `origin` 向 `target` 中心及 `cardRects` 发射多道属性攻击（如雷电折线、飞叶弧线、火焰弹、水柱涡流、念力波环、星辰弹幕）。
     - **阶段 3 命中扩散（`500 ~ 1500ms`）**：在 `cardRects` 与 `target` 区域炸开高光火花、斩击弧光或烟雾消散粒子，同步配合 `src/App.tsx` 的任务列表受击微震/边框高光。
2. **接入总调度层**：打开 `src/components/PokemonSkillAttackOverlay.tsx`
   - 在 `SKILL_CANVAS_MAP` 中添加 `[dexId]: <Name><Skill>Canvas`。
   - 将该宝可梦加入 `METRONOME_CANDIDATES`（供波克比「挥指」随机抽中时复用其技能演出与音效）。

---

## 第四步：注册语音、动画包、皮肤与解锁稀有度

### 4.1 注册原版语音（`src/utils/pokemonAudio.ts`）
在 `POKEMON_AUDIO_MAP` 中新增对应 `dexId` 条目：
```ts
[dexId]: {
  feed: '/assets/audio/pokemon/{dexId}-feed.mp3',
  skill: '/assets/audio/pokemon/{dexId}-skill.mp3',
},
```
> 若波克比「挥指」的 `METRONOME_CANDIDATES` 已包含该宝可梦，`src/App.tsx` 中的 `playPokemonSkillSound(activeSkin.dexId, metronomeTarget.dexId)` 会自动在挥指揭示时播放它的技能语音。

### 4.2 注册 21 帧动画与组件（`src/components/companions/PokemonPets.tsx`）
1. 在 `POKEMON_ANIMATION_PACKS` 中追加：
   `[dexId]: createStandardPokemonAnimationPack(dexId),`
2. 导出 `<Name>Pet` 与 `<Name>Icon`（复用 `OfficialPokemonPet` 与 `OfficialPokemonIcon`）。

### 4.3 注册皮肤主题与稀有度（`src/plugins/skins/packs/PokemonSkins.tsx`）
1. 使用 `makePokemonTheme` 构建完整主题对象：
   - 若该宝可梦原先已在 `COMING_SOON_PRESET_SPECS` 中作为 `comingSoon: true` 占位存在，**务必将其从 `COMING_SOON_PRESET_SPECS` 移除**，并**保持完全一致的 `id` 与 `rarityTier`**，改为通过 `makePokemonTheme` 导出并加入 `ALL_BUILTIN_POKEMON_SKINS`。
   - **稀有度分级判定（`rarityTier`）**：严格遵循通用宝可梦分级：
     - `starter`：初始（御三家 + 皮卡丘）
     - `common`：普通（常规宝可梦与多形态伊布等）
     - `pseudo_legendary`：准神（600 种族值三段进化）
     - `sub_legendary`：二级神（幻兽/小神兽/守护神兽）
     - `legendary`：一级神（超梦、梦幻等超规格传说）
   - **精准校准 `mouthAnchor`**：对照 `{dexId}.svg` 嘴巴相对百分比坐标填写 `mouthAnchor: { left: 'XX%', top: 'YY%' }`，确保樱桃抛物线投喂准确吸附落入嘴中。
   - **填写 `skillName` 与 `accentColor`**：确保悬浮球气泡「跑跳 / 技能」操作栏自动激活对应技能按钮与全屏释放入口。

---

## 第五步：构建与体验验收清单

在完成代码修改后，必须逐项执行验收：

1. **自动化资产完整性校验**：
   运行 [verify_pokemon_assets.mjs](./scripts/verify_pokemon_assets.mjs) 校验指定图鉴号的 SVG 帧数、统一 `viewBox`、3 态头像、原声音频以及 4 处代码注册：
   ```bash
   node .agents/skills/pokemon-companion-onboarding/scripts/verify_pokemon_assets.mjs <dexId>
   ```
2. **静态类型与打包检查**：
   - 运行 `npm run lint`（`tsc --noEmit`）零错误。
   - 运行 `npm run build`（`vite build` + `esbuild`）零错误。
3. **浏览器交互自查**：
   - 图鉴面板中该宝可梦已去除「即将到来」标签，可按所属稀有度正常解锁并切换装备。
   - 悬浮精灵球内 21 帧待机、眨眼、跑跳、入睡切换流畅无跳变（同 `viewBox` 对齐）。
   - 拖拽待办投喂樱桃时，`{dexId}-heads` 三态头像切换正常，命中嘴部瞬间播放 `{dexId}-feed` 原声。
   - 点击技能按钮或触发智能整理时，全屏 Canvas 2D 技能特效顺滑、音画同步播放 `{dexId}-skill` 原声。
   - 番茄钟大舞台（`isStage`）居中缩放清晰，专注与休息态切换正常。
