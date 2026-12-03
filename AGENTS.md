# AGENTS.md · AetherDemo 导航入口

> 给 AI Agent 的入口。**进仓库先读本文件**，再按下面的索引按需定位；不要一上来就全量读文件（两个页面文件各 100KB+）。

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

- Vue 3（Composition API）+ Vite 5 + Vue Router 4 + vue-konva/Konva + SCSS + axios
- 命令：`npm run dev` / `npm run build` / `npm run preview` / `npm run lint`
- 纯前端 demo，不发真实请求

---

## 三、仓库地图

```
src/
  views/
    canvas/index.vue + index.scss       主页面：素材处理画布（局部重绘 / 扩图 / 图层拆分）  ★大文件 ~117KB
    parameter-config/index.vue + .scss  参数配置页（图片 / 视频 双 Tab）                  ★大文件 ~95KB
    ImageGenerator.vue                  图片生成页（未挂路由，保留文件）
    Home.vue / About.vue                脚手架模板页（未挂路由，内容与产品无关）
  components/Navbar.vue                 顶部导航
  router/index.js                       路由：/ → canvas，/config → 参数配置，其余兜底回 /
  router/guard.js                       路由守卫
  api/index.js                          接口占位（mock）
  utils/axios.js                        axios 封装
  App.vue / main.js                     根组件 / 入口
docs/                                   验收清单、反馈表单设计、official/ 上游官方文档
模型生成图格式调研.md                  各模型 output_format / 压缩参数核实表（根目录）
Aether生图-模型参数表.json             29 个生图模型 / 68 个「模型×模式」组合的参数口径表（根目录）
```

**未挂路由的文件**：`ImageGenerator.vue`、`Home.vue`、`About.vue` —— 文件都在，恢复只需改 `router/index.js` 与 `Navbar.vue` 两处。

---

## 四、大文件章节索引（省 token 关键）

> 用 `Grep "=====" <file>` 可重新确认；下表行号以**当前分支代码为准**（校准基准 commit `54cdc90`，2026-12-03；该校准之后只有本文件自身有改动），`.vue` 文件改动后会漂移。

### `src/views/canvas/index.vue`（素材处理画布）

| 起始行 | 章节 |
|---|---|
| L1 | `<template>` 页面结构（画布、工具栏、侧边栏） |
| L644 | `<script setup>` 开始 |
| L751 | 框选区域标签（编号 1/2 + 配色） |
| L799 | 提示词占位文案（按处理方式与模型） |
| L813 | 校验提示文案模板（5 种句式） |
| L829 | 图片上传约束（按模型，官方已核实） |
| L934 | 图层拆分（Seedream 5.0 Pro `layer_decomposition`） |
| L988 | 扩图相关状态 |
| L1036 | 当前生效模型（重绘走 `selectedModel`，扩图走 `outpaintingSelectedModel`） |
| L1085 | 上传图片合规校验（按当前模型约束） |
| L1153 | 测试请求面板状态 |
| L1436 | 框选渲染配置 |
| L1556 | 视图缩放范围（随当前图自适应） |
| L1682 | 扩图量上限（按模型动态取） |
| L1828 | 蒙版出图（涂抹痕迹 → 提交给模型的 mask） |
| L2723 | 扩图方法 |
| L2940 | `<style scoped>`（引入 index.scss） |
| L2944 | `<style>`（**非 scoped**，给动态创建的 DOM 用） |

### `src/views/parameter-config/index.vue`（参数配置页）

| 起始行 | 章节 |
|---|---|
| L1 | `<template>` 左参数面板 + 右内容区 |
| L465 | 图片 Tab 参数（模板内） |
| L585 | 视频 Tab 参数（模板内） |
| L870 | `<script setup>` 开始；L918 起为模型清单（29 个模型：万相 / WAND Vega / 豆包 Seedream / 海外 Seedream / GPT / Nano Banana / Qwen / Z-Image） |
| L959 | 视频生成模型 |
| L1021 | 视频 Tab 专用状态 |
| L1045 | 视频 Tab 专用参数 |
| L1118 | 底层设置浮层状态 |
| L1313 | 统一参考图标签创建 |
| L1515 | 首帧 / 首尾帧拖放（仅图片、单张） |
| L1569 | 多参考拖放（图最多 9，视频最多 3） |
| L1663 | 媒体悬浮预览 |
| L1682 | 参考音频 |
| L1853 | 提示词操作按钮 |
| L1888 | 反向提示词操作按钮 |
| L1953 | 视频反向提示词 |
| L1993 | 参考音频拖放 |
| L2009 | 视频 Tab 提示词 @ 引用（仅多参考模式） |
| L2208 | `<style scoped>`（引入 index.scss） |

---

## 五、文档索引（`docs/`）

> 仓库**不存放 PRD**（已移除）。调研 / 验收 / 设计类文档保留如下。

| 文件 | 一句话 | 何时读 |
|---|---|---|
| `docs/重绘与扩图-验收清单.md` | 重绘/扩图 30 条验收清单，按界面走一遍即可覆盖；demo 不出真图 | 验收、核对交互是否符合预期时 |
| `docs/Aether-反馈表单设计.md` | 需求反馈表单设计稿（5 题 + 投放策略） | 做用户反馈收集相关时 |
| `模型生成图格式调研.md`（根目录） | 各供应商 `output_format` / 压缩参数核实表 | 涉及生成图文件格式、参数透传时 |
| `Aether生图-模型参数表.json`（根目录） | 29 个模型 / 68 个「模型×模式」组合的参数口径表（含 `catalog_row_id`） | 核对生图模型能力、参考图上限、尺寸档与特性时 |
| `docs/official/` | 上游官方 API 文档（OpenAI images、Seedream 交互编辑、fal z-image inpaint） | 需要核对上游参数口径时 |

---

## 六、阅读与改动策略（给 Agent）

1. **先读本文件**，再按任务查上面的章节索引。
2. **大文件不要全量读**：`Grep` 章节标题 → `Read` 带 `offset/limit` 只读相关段。
3. **改代码前先定位**到具体函数 / 章节，再做最小改动。
4. 同一文件多处改动**串行**执行（并行编辑会互相覆盖）。
5. 完整项目约定与历史踩坑见 `.workbuddy/memory/MEMORY.md`（本地工作记忆，**不在版本库**）。

---

## 七、关键约定速查

- **页面根节点用 `height:100%`，不要用 `100vh`**：`App.vue` 的 `.main-content` 是 `flex:1 + overflow:hidden` 的定高区，用 `100vh` 会被导航栏挤掉底部。
- **动态 `createElement` 的 DOM 不能用 `<style scoped>`**：scoped 会加 `[data-v-hash]`，动态节点拿不到，样式失效。正解：单独写非 scoped `<style>` 块。
- **demo 不发真请求**：记录里的结果图 = 原图占位，只能验证记录结构，不能判断编辑效果。
- **校验提示**：共用一套句式模板；只报最先命中的一条；数值 10 万以上加千分位。
