# fal Z-Image Turbo Inpaint —— 官方示例素材（蒙版极性判定依据）

- 文档页：<https://fal.ai/docs/model-api-reference/image-generation-api/z-image-turbo-inpaint>
- 抓取日期：2026-09-20

## 参数表对 mask_image_url 的全部说明（英文原文）

> **mask_image_url** — string — required
>
> URL of Mask for Inpaint generation.

整页参数表里**没有任何一句**说明蒙版图中白色 / 黑色（或任何颜色）分别代表什么。蒙版的**颜色极性在官方正文中未列**。

## 官方 Input Example 附带的素材

官方 Quick Start 的 `arguments` 里直接引用了这三份素材：

| 素材 | 官方 URL |
|---|---|
| 原图 | `https://storage.googleapis.com/falserverless/example_inputs/inpaint-input.jpg` |
| 蒙版 | `https://storage.googleapis.com/falserverless/whls/z-image-inpaint-mask.jpg` |
| 输出 | `https://storage.googleapis.com/falserverless/example_outputs/z-image-inpaint-output.png` |

![官方示例原图](./fal-z-image-turbo-inpaint/example-input.jpg)

![官方示例蒙版](./fal-z-image-turbo-inpaint/example-mask.jpg)

![官方示例输出](./fal-z-image-turbo-inpaint/example-output.png)

## 判定过程

- **蒙版**：黑底 + 白色区域；白色区域恰好覆盖画面主体（人物），不含背景。
- **输出**：人物被换成了另一种形象（发色、服装、姿态全部改变），而**背景（天空、云、海面、沙滩、花）与输入图逐像素基本一致**。
- ⇒ 白色区域被重绘、黑色区域被保留 ⇒ **白色 = 待改区，黑色 = 保留区**。

## 与 demo 产出的关系

demo 的 `fillMaskPixels`（`src/views/canvas/index.vue`）对非 GPT 系模型产出的正是**黑底 + 白色待改区**，与官方示例一致；而 GPT 系走的是「全不透明 + 待改区 alpha = 0」，两套蒙版不通用。

## 结论的强度（重要）

- 这是**从官方示例素材判定**得出的结论，**不是官方文字规定** —— 官方只说 `mask_image_url` 是蒙版图，没说极性。
- 因此 PRD 里对它的标注应是「官方正文未说明，按官方示例素材判定」，而不是「官方未列，按 demo 口径」。
- 真要 100% 确认模型行为，唯一方式是用同一张图实测一次（黑白各跑一遍看哪边被改）。demo 阶段未做该实测。
