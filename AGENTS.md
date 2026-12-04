# AGENTS.md · AetherDemo 导航入口

> 给 AI Agent 的入口。**进仓库先读本文件**，再按下面的索引按需定位；不要一上来就全量读文件（两个页面文件各 100KB+）。
> 本文件只写**稳定的定位信息**（文件 / 分段标题 / 符号名 / 口径来源），**不写行号**——行号一改代码就漂；需要精确位置时用 `Grep` 现查。

---

## 一、先明确：这是一个原型，不是真实产品

- 本项目是**交互原型 / 演示 demo**，不是可上线的真实系统。
- **数据全是假的**：本地 mock，不发真实网络请求；生成记录里的「结果图」= 原图占位。
- **系统设计是假的**：没有真实后端、没有数据库、没有真实接口契约，`api/` 只是占位。
- **页面布局是假的**：视觉/排版仅用于演示交互，不作为真实设计规范。
- **唯一当真的是**：**功能实现 + 信息结构** —— 交互逻辑、状态流转、参数口径、校验规则、组件的真实行为。

因此：评审时**不要**从「视觉还原度 / 后端设计 / 数据模型 / 性能」角度较真；**不要**为了「看起来像真系统」而擅自补后端逻辑、造假接口、加数据库层。

---

## 二、技术栈与运行

- **框架**：Vue 3（Composition API，页面全部用 `<script setup>`）+ Vite 5 + Vue Router 4
- **画布**：vue-konva / Konva（`src/views/canvas/index.vue`）
- **样式**：SCSS；每个页面一个同名 `.scss`，由页面 `<style scoped lang="scss">` 引入（`@import './index.scss'`）
- **请求**：axios 封装在 `src/utils/axios.js`，接口占位在 `src/api/index.js`（不发真实请求）
- **入口链**：`index.html` → `src/main.js` → `src/App.vue` → 路由 `src/router/index.js`
- **路由**：`/` → `views/canvas/index.vue`（素材处理画布）、`/config` → `views/parameter-config/index.vue`（参数配置），其余兜底回 `/`
- **状态**：没有状态管理库（无 pinia/vuex），所有状态都在各自的页面 `<script setup>` 里，跨页面不共享
- **命令**：`npm run dev` / `npm run build` / `npm run preview` / `npm run lint`
- 依赖与版本以 `package.json`、`vite.config.js` 为准（**不要凭记忆写版本号**）

---

## 三、仓库地图

```
src/
  views/
    canvas/index.vue + index.scss       主页面：素材处理画布（局部重绘 / 扩图 / 图层拆分）  ★大文件 ~120KB
    parameter-config/index.vue + .scss  参数配置页（图片 / 视频 双 Tab）                  ★大文件 ~125KB
    ImageGenerator.vue                  图片生成页（未挂路由，保留文件）
    Home.vue / About.vue                脚手架模板页（未挂路由，内容与产品无关）
  components/Navbar.vue                 顶部导航
  router/index.js                       路由：/ → canvas，/config → 参数配置，其余兜底回 /
  router/guard.js                       路由守卫
  api/index.js                          接口占位（mock）
  utils/axios.js                        axios 封装
  App.vue / main.js                     根组件 / 入口
docs/                                   验收清单、反馈表单设计、official/ 上游官方文档
Aether生图-模型参数表.json             29 个生图模型 / 68 个「模型×模式」组合的参数口径表（根目录）
```

**未挂路由的文件**：`ImageGenerator.vue`、`Home.vue`、`About.vue` —— 文件都在，恢复只需改 `router/index.js` 与 `Navbar.vue` 两处。

---

## 四、任务路由表（先查这里，再动手）

| 你要做的事 | 打开哪个文件、找哪些符号 | 口径来源 |
|---|---|---|
| 改模型清单、某模型的能力（参考图上限、尺寸档、水印/联网等特性） | `src/views/parameter-config/index.vue` → `models`（图片 29 个）、`videoModels`（视频 17 个）、`VIDEO_AUDIO_CAPS` | 根目录 `Aether生图-模型参数表.json`（含 `catalog_row_id`） |
| 改参考图 / 参考视频 / 参考音频的上传、上限、超限提示、覆盖上传、拖拽排序 | 同上 → `referenceImages`·`multiRefMedia`·`audioRefs`、`addAudioRef`、`openImageUpload`·`openMultiRefUpload`·`openAudioUpload`、`handleDrop`·`handleMultiRefDrop`·`handleAudioDrop`、`createRefThumb`·`refreshRefTags`·`markTagsRemoved`·`reorderByDrop` | 模型清单里的能力字段 + `VIDEO_AUDIO_CAPS` 上方注释（官方音频口径） |
| 改提示词 `@` 引用（下拉、标签样式、删除联动、光标定位） | 同上 → `allVideoRefMedia`、`createReferenceTag`、`createVideoRefTag`、`insertReference`、`insertVideoRef`、`placeCursorAfter`、`updateSuggestionPos` | — |
| 改参数浮层（分辨率 / 画质 / 尺寸 / 比例 / 数量 / 输出格式 / 背景） | 同上 → 模板里的「图片Tab参数」「视频Tab参数」两块 + `hasResolutionConfig`·`hasSizeConfig`·`useSizePresets`·`sizePresetsOnly`·`applyModelDefaults`·`bottomConfigLabel` | `Aether生图-模型参数表.json` |
| 改画布三套工具（局部重绘 / 扩图 / 图层拆分） | `src/views/canvas/index.vue` → `activeTool`、`modelOptions`·`modelOptionsForMode`·`layerModelOptions`·`outpaintingModelOptions`·`currentModelOptions`、`isSeedreamModel` | `docs/official/`（OpenAI images、Seedream 交互编辑、fal z-image inpaint） |
| 改上传校验与提示文案 | `canvas/index.vue` 的「校验提示文案模板」「图片上传约束」两段；`parameter-config/index.vue` 的 `audioError`·`audioDesc` | 上游官方文档 + 参数表 |
| 验收交互是否符合预期 | `docs/重绘与扩图-验收清单.md`（30 条，按界面走一遍） | — |

---

## 五、大文件怎么读（按分段标题，不按行号）

> 两个页面文件都 100KB+，**禁止全量读**。做法：先 `Grep "=====" <文件>` 拿到分段的**当前**行号，再 `Read` 带 `offset/limit` 只读那一段。下面列的是**分段标题原文**，标题就是 `Grep` 的关键字。

**通用结构**：`<template>`（页面骨架）→ `<script setup>`（全部状态与逻辑）→ `<style scoped>`（引入 `index.scss`）→ 文件末尾**非 scoped** `<style>`（给动态 `createElement` 的 DOM 用，不能用 scoped）。

### `src/views/canvas/index.vue`（素材处理画布）

| 分段标题（`Grep "====="` 可查） | 内容 |
|---|---|
| `框选区域标签（编号 + 配色）` | 框选区域标签渲染 |
| `提示词占位文案（按处理方式与模型给出）` | 提示词占位文案 |
| `校验提示文案模板（上传校验与扩图上限提示共用同一套句式）` | 5 种校验句式模板 |
| `图片上传约束（按模型，官方文档已核实）` | 各模型上传约束 |
| `图层拆分（Seedream 5.0 Pro 的 layer_decomposition 能力）` | 图层拆分（自动拆分 / 框选拆分） |
| `扩图相关状态` | 扩图状态 |
| `当前生效模型（侧边栏模型下拉：重绘走 selectedModel，扩图走 outpaintingSelectedModel）` | 当前模型 |
| `上传图片合规校验（按当前选中模型的约束）` | 上传合规校验 |
| `测试请求面板状态` | 测试请求面板 |
| `框选渲染配置` | 框选渲染 |
| `视图缩放范围（随当前图自适应）` | 缩放范围 |
| `扩图量上限（按当前模型动态取，官方口径）` | 扩图量上限 |
| `蒙版出图（涂抹痕迹 → 提交给模型的 mask）` | 蒙版生成 |
| `扩图方法` | 扩图提交逻辑 |

其它关键符号：`activeTool`（局部重绘 / 图层拆分 / 扩图）、四套模型下拉 `modelOptions`·`modelOptionsForMode`·`layerModelOptions`·`outpaintingModelOptions`·`currentModelOptions`、`selectedModel`·`outpaintingSelectedModel`·`currentModelValue`、`isSeedreamModel`·`mentionSupported`·`inpaintPromptPlaceholder`、模型→请求参数映射 `MODEL_CONFIG`·`REQ_KEY_BY_MODEL`。

### `src/views/parameter-config/index.vue`（参数配置页）

| 分段标题（`Grep "====="` 可查） | 内容 |
|---|---|
| `图片Tab参数` / `视频Tab参数` | 模板内两块参数区（浮层里的分辨率/画质/尺寸/比例/数量/输出格式/背景） |
| `视频生成模型` | `videoModels` 数组（图片模型数组 `models` 在同段之前的模型清单注释处） |
| `视频Tab专用状态` / `视频Tab专用参数` | 视频 Tab 状态与参数 |
| `引用建议列表：跟随光标定位（默认贴光标下方，空间不足时向上翻转）` | `@` 引用下拉的定位 |
| `底层设置浮层状态` | 参数浮层状态 |
| `统一参考图标签创建` | 标签创建与缩略图 |
| `首帧/首尾帧拖放（仅图片、单张）` | 首帧/首尾帧拖放 |
| `多参考拖放（图最多9，视频最多3）` | 多参考拖放 |
| `参考资源通用：超限（保留但不参与生成）、拖拽排序、覆盖上传、标签联动` | 超限态、排序、覆盖上传、标签联动 |
| `媒体悬浮预览` / `参考音频` / `参考音频拖放` | 预览与音频 |
| `提示词操作按钮` / `反向提示词操作按钮` / `视频反向提示词` | 提示词按钮 |
| `视频Tab 提示词 @ 引用（仅多参考模式）` | `@` 引用输入与标签 |

其它关键符号：`models`（图片 29 个模型）、`videoModels`（视频 17 个）、`VIDEO_AUDIO_CAPS`（视频参考音频分档）、`STD_RATIOS`·`NANO_RATIOS`·`NANO_QUALITIES`·`VEGA_SIZE_PRESETS`·`GPT_SIZE_PRESETS`（尺寸/画质预设）、`applyModelDefaults`·`applyVideoModelDefaults`·`bottomConfigLabel`（切模型重置与底部标签）、`filteredModels`（模型搜索）、`audioError`·`audioDesc`（音频校验与文案）。

---

## 六、文档索引

> 仓库**不存放 PRD**（已移除）。调研 / 验收 / 设计类文档保留如下。

| 文件 | 一句话 | 何时读 |
|---|---|---|
| `docs/重绘与扩图-验收清单.md` | 重绘/扩图 30 条验收清单，按界面走一遍即可覆盖；demo 不出真图 | 验收、核对交互是否符合预期时 |
| `docs/Aether-反馈表单设计.md` | 需求反馈表单设计稿（5 题 + 投放策略） | 做用户反馈收集相关时 |
| `Aether生图-模型参数表.json`（根目录） | 29 个模型 / 68 个「模型×模式」组合的参数口径表（含 `catalog_row_id`） | 核对生图模型能力、参考图上限、尺寸档与特性时 |
| `docs/official/` | 上游官方 API 文档（OpenAI images、Seedream 交互编辑、fal z-image inpaint） | 需要核对上游参数口径时 |

---

## 七、阅读与改动策略（给 Agent）

1. **先读本文件**，再按第四节的「任务路由表」直接定位；定位不到再用 `Grep` 找符号名。
2. **大文件不要全量读**：`Grep "=====" <文件>` 拿到分段位置 → `Read` 带 `offset/limit` 只读相关段。
3. 改代码前先定位到具体函数/分段，再做最小改动；沿用项目已有的组件、样式与写法。
4. 同一文件多处改动**串行**执行（并行编辑会互相覆盖）；改完只检查本次改动，不重读整份文件。
5. **默认不跑** build / test / lint / 格式化 / 类型检查，也不启动 dev server（除非用户明确要求）——改完由用户热更新看效果。
6. **不要顺手扩大范围**：不改无关页面/模块，不新增依赖，不动公共接口与数据结构。
7. git 提交与推送需用户明确授权。
8. 完整项目约定与历史踩坑见 `.workbuddy/memory/MEMORY.md`（本地工作记忆，**不在版本库**）。
9. **维护本文件时**：只写文件 / 分段标题 / 符号名 / 口径来源，**不要写行号**。

---

## 八、关键约定速查

- **页面根节点用 `height:100%`，不要用 `100vh`**：`App.vue` 的 `.main-content` 是 `flex:1 + overflow:hidden` 的定高区，用 `100vh` 会被导航栏挤掉底部。
- **动态 `createElement` 的 DOM 不能用 `<style scoped>`**：scoped 会加 `[data-v-hash]`，动态节点拿不到，样式失效。正解：单独写非 scoped `<style>` 块。
- **demo 不发真请求**：记录里的结果图 = 原图占位，只能验证记录结构，不能判断编辑效果。
- **校验提示**：共用一套句式模板；只报最先命中的一条；数值 10 万以上加千分位。
- **素材与引用标签的关联用对象引用**（Vue 数组元素是 proxy），不要用下标——排序/替换/删除后下标会错位。
