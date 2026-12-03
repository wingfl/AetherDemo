<template>
  <div class="canvas-container">
    <!-- 左侧边栏：素材处理 -->
    <aside class="sidebar">
      <div class="sidebar-tabs">
        <button class="sidebar-tab active">素材处理</button>
      </div>

      <div class="sidebar-body">
        <!-- 处理工具 -->
        <div class="sidebar-section">
          <div class="sidebar-section-title">处理工具</div>
          <select v-model="activeTool" class="tool-select">
            <option value="inpaint">局部重绘</option>
            <option value="outpaint">扩图</option>
            <option value="layer">图层拆分</option>
          </select>
        </div>

        <!-- 处理方式（仅局部重绘，涂抹/框选对应不同模型） -->
        <div v-if="activeTool === 'inpaint'" class="sidebar-section">
          <div class="sidebar-section-title">处理方式</div>
          <select v-model="inpaintMode" class="tool-select">
            <option value="mask">涂抹</option>
            <option value="bbox">框选</option>
          </select>
        </div>

        <!-- 处理方式（仅图层拆分：自动拆分直接产出，框选拆分借重绘画布画框） -->
        <div v-if="activeTool === 'layer'" class="sidebar-section">
          <div class="sidebar-section-title">处理方式</div>
          <select v-model="layerMode" class="tool-select">
            <option value="auto">自动拆分</option>
            <option value="bbox">框选拆分</option>
          </select>
        </div>

        <!-- 模型（随工具/处理方式联动） -->
        <div class="sidebar-section">
          <div class="sidebar-section-title">模型</div>
          <select v-model="currentModelValue" class="tool-select">
            <option v-for="m in currentModelOptions" :key="m.value" :value="m.value">{{ m.label }}</option>
          </select>
        </div>

        <!-- 上传图片（单图：未上传为虚线加号，上传后同一位置直接显示这张图） -->
        <div class="sidebar-section">
          <div class="sidebar-section-title">上传图片</div>
          <div class="upload-row">
            <div :class="['upload-slot', { filled: !!primaryImage, invalid: !!primaryImage && primaryImage.invalid }]">
              <label class="upload-add" :title="primaryImage ? '点击重新上传' : '上传图片'">
                <input type="file" accept="image/*" @change="loadImage" class="upload-input" />
                <svg v-if="!primaryImage" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="12" y1="5" x2="12" y2="19"></line>
                  <line x1="5" y1="12" x2="19" y2="12"></line>
                </svg>
                <img v-else :src="primaryImage.src" :alt="primaryImage.name" />
              </label>
              <button v-if="primaryImage" class="thumb-remove" title="移除" @click.stop="deleteImage(0)">×</button>
            </div>
            <!-- 当前模型的上图规则（与上传校验同源） -->
            <div v-if="currentRequirementText" class="upload-rules">
              <p>{{ currentRequirementText }}</p>
            </div>
          </div>

          <!-- 不合规提示：单图，只给一条校验文案 -->
          <div v-if="primaryImage && primaryImage.invalid" class="upload-warning">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="warning-icon">
              <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
              <line x1="12" y1="9" x2="12" y2="13"></line>
              <line x1="12" y1="17" x2="12.01" y2="17"></line>
            </svg>
            <div class="warning-text">
              <div class="warning-line">{{ primaryImage.invalidReason }}</div>
            </div>
          </div>
        </div>

        <!-- 输出尺寸（仅图层拆分）：官方只给档位，不提供像素输入 -->
        <div v-if="activeTool === 'layer'" class="sidebar-section">
          <div class="sidebar-section-title">输出尺寸</div>
          <div class="size-presets">
            <button
              v-for="s in LAYER_SIZES"
              :key="s.value"
              :class="{ active: layerSize === s.value }"
              @click="layerSize = s.value"
            >{{ s.label }}</button>
          </div>
        </div>

        <!-- 输出格式（仅图层拆分）：只控底图格式，各图层恒为 PNG -->
        <div v-if="activeTool === 'layer'" class="sidebar-section">
          <div class="sidebar-section-title">输出格式</div>
          <div class="size-presets">
            <button
              v-for="f in LAYER_FORMATS"
              :key="f.value"
              :class="{ active: layerFormat === f.value }"
              @click="layerFormat = f.value"
            >{{ f.label }}</button>
          </div>
        </div>

        <!-- 提示词（仅图层拆分的自动拆分）：可不填，不填即自动全拆；框选拆分在画布弹窗内输入 -->
        <div v-if="activeTool === 'layer' && layerMode === 'auto'" class="sidebar-section">
          <div class="sidebar-section-title">提示词</div>
          <textarea
            v-model="layerPrompt"
            class="layer-prompt-input"
            placeholder="请输入提示词，指定要拆出的区域，可不填"
          ></textarea>
        </div>

      </div>

      <!-- 底部开始处理 -->
      <div class="sidebar-footer">
        <button
          class="process-btn"
          :disabled="validImageCount === 0"
          @click="startProcess"
        >
          开始处理
        </button>
      </div>
    </aside>

    <!-- 右侧：内容区 -->
    <div class="content-area">
      <!-- 创作记录 -->
      <div class="records-area">
        <div class="records-header">
          <span class="records-title">创作记录</span>
          <span class="records-count">{{ records.length }} 条</span>
        </div>

        <div v-if="records.length === 0" class="empty-state">
          <div class="empty-icon">🖼️</div>
          <h3>暂无创作记录</h3>
          <p>上传图片并开始处理后，结果会展示在这里</p>
        </div>

        <div v-else class="records-list">
          <div v-for="(record, index) in records" :key="record.id" class="record-card">
            <div class="record-header">
              <div class="record-tags">
                <span class="record-category">素材处理</span>
                <span class="record-tool">{{ record.toolLabel }}</span>
                <span class="record-model">{{ record.model }}</span>
                <span class="record-meta">{{ record.size }}</span>
                <span class="record-meta">{{ record.duration }}</span>
              </div>
              <div class="record-actions">
                <button class="record-action-btn" title="重新编辑">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                    <path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                  </svg>
                </button>
                <button class="record-action-btn" title="重新生成">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="23 4 23 10 17 10"></polyline>
                    <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"></path>
                  </svg>
                </button>
                <button class="record-action-btn danger" title="删除">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <polyline points="3 6 5 6 21 6"></polyline>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                  </svg>
                </button>
              </div>
            </div>
            <div class="record-body">
              <!-- 上块：提示词 + 原图 -->
              <div class="record-top">
                <div class="record-prompt" v-if="record.prompt">{{ record.prompt }}</div>
                <div class="record-prompt placeholder" v-else>未填写提示词</div>
                <div class="record-original">
                  <img :src="record.original" :alt="'原图'" />
                </div>
              </div>

              <!-- 下块：图层拆分——底图 + 各图层（仅展示） -->
              <div v-if="record.tool === 'layer'" class="record-layers">
                <div v-for="layer in record.layers" :key="layer.zIndex" class="record-layer-item">
                  <span class="layer-thumb">
                    <img :src="layer.src" :alt="layer.name" />
                  </span>
                </div>
              </div>

              <!-- 下块：产出的图（含常驻处理中加载态） -->
              <div v-else class="record-bottom">
                <div v-for="(img, i) in record.results" :key="i" class="record-result-item">
                  <img :src="img" :alt="`结果 ${i + 1}`" />
                </div>
                <div class="record-result-item processing">
                  <div class="loading-spinner"></div>
                  <span class="processing-text">处理中</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 局部重绘弹窗 -->
    <div v-if="currentEditingImage" class="modal-overlay">
      <div class="modal-content">
        <!-- 弹窗标题 -->
        <div class="modal-header">
          <span class="modal-title">{{ isLayerBboxEditing ? '图层拆分' : '局部重绘' }}</span>
          <span class="modal-model-tag">{{ inpaintMode === 'mask' ? '涂抹' : '框选' }} · {{ currentModelLabel }}</span>
          <button class="modal-close" @click="exitEditing">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        <!-- 画布区域 -->
        <div class="modal-body">
          <div class="canvas-area" ref="canvasAreaRef">
            <Stage
              ref="stageRef"
              :config="stageConfig"
              class="konva-stage"
              @mousedown="handleMouseDown"
              @mousemove="handleMouseMove"
              @mouseup="handleMouseUp"
              @mouseleave="handleMouseLeave"
              @wheel="handleWheel"
            >
              <Layer ref="layerRef">
                <Group ref="mainGroupRef" :config="groupConfig">
                  <Image
                    v-if="currentEditingImage"
                    :config="imageConfig"
                  />
                  <Image
                    v-if="maskImageObj"
                    :config="maskDisplayConfig"
                  />
                  <!-- 拖拽中的框选：双色虚线（黑底衬 + 白虚线） -->
                  <Rect
                    v-if="selectionRect"
                    :config="selectionRectOuter"
                  />
                  <Rect
                    v-if="selectionRect"
                    :config="selectionRect"
                  />
                  <!-- 框选：白底衬 + 彩色实线（4 套色按编号位循环），左上角带编号牌（只写编号数字） -->
                  <template v-for="bbox in bboxList" :key="'bbox-'+bbox.slot">
                    <Rect :config="bboxBaseConfig(bbox, bboxThemeIndex(bbox))" />
                    <Rect :config="bboxStrokeConfig(bbox, bboxThemeIndex(bbox))" />
                    <Rect :config="bboxTagBgConfig(bbox, bboxThemeIndex(bbox))" />
                    <Text :config="bboxTagTextConfig(bbox, bboxThemeIndex(bbox))" />
                  </template>
                </Group>
                <Circle
                  v-if="showCursor && (tool === 'brush' || tool === 'eraser')"
                  :config="cursorConfig"
                />
              </Layer>
            </Stage>
          </div>
        </div>

        <!-- 底部工具栏 -->
        <div class="modal-footer">
          <!-- 第一行：工具 + 操作 + 缩放 -->
          <div class="toolbar-row">
            <div class="tool-group">
              <button
                :class="['tool-label-btn', { active: tool === 'move' }]"
                @click="setTool('move')"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <polyline points="5 9 2 12 5 15"></polyline>
                  <polyline points="19 9 22 12 19 15"></polyline>
                  <polyline points="9 5 12 2 15 5"></polyline>
                  <polyline points="9 19 12 22 15 19"></polyline>
                </svg>
                <span>移动</span>
              </button>
              <button
                v-if="inpaintMode === 'bbox'"
                :class="['tool-label-btn', { active: tool === 'select' }]"
                @click="setTool('select')"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="3" y="3" width="7" height="7"></rect>
                  <rect x="14" y="3" width="7" height="7"></rect>
                  <rect x="14" y="14" width="7" height="7"></rect>
                  <rect x="3" y="14" width="7" height="7"></rect>
                </svg>
                <span>画框</span>
              </button>
              <template v-if="inpaintMode === 'mask'">
                <button
                  :class="['tool-label-btn', { active: tool === 'brush' }]"
                  @click="setTool('brush')"
                >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M12 20h9"></path>
                  <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                </svg>
                <span>涂抹</span>
              </button>
              <button
                :class="['tool-label-btn', { active: tool === 'eraser' }]"
                :disabled="!hasInputContent"
                @click="setTool('eraser')"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M20 20H7L3 16"></path>
                  <path d="M20 3H6.6a1.6 1.6 0 0 0-1.5 1.5L4 19.1a1.6 1.6 0 0 0 1.5 1.5h13.4a1.6 1.6 0 0 0 1.5-1.5V4.5A1.6 1.6 0 0 0 20 3z"></path>
                </svg>
                <span>橡皮擦</span>
              </button>
              <span v-show="inpaintMode === 'mask'" class="brush-size-inline" :style="tool !== 'brush' && tool !== 'eraser' ? { opacity: 0.3 } : {}">
                <span class="size-label">画笔尺寸</span>
                <button class="size-btn" @click="brushSize = Math.max(1, brushSize - 1)">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
                </button>
                <input type="range" v-model="brushSize" min="1" max="100" class="size-slider-inline" />
                <button class="size-btn" @click="brushSize = Math.min(100, brushSize + 1)">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
                </button>
                <span class="size-value">{{ brushSize }}</span>
              </span>
              <!-- 涂抹颜色色板：换色后已有痕迹整体变色（仅显示层，提交后端的 mask 数据不变） -->
              <span v-show="inpaintMode === 'mask'" class="brush-color-inline" :style="tool !== 'brush' ? { opacity: 0.3, pointerEvents: 'none' } : {}">
                <span class="color-label">颜色</span>
                <button
                  v-for="preset in MASK_COLORS"
                  :key="preset.value"
                  class="color-swatch"
                  :class="{ active: maskColor === preset.value }"
                  :style="{ '--swatch-color': preset.value }"
                  :title="preset.label"
                  @click="maskColor = preset.value"
                ></button>
              </span>
              </template>
            </div>

            <!-- 框选后未在提示词中引用时的提示：跟在「画框」按钮右侧 -->
            <div v-if="showMentionHint" class="prompt-hint">
              请在提示词中引用框选区域（输入 @ 选择），否则模型无从定位
            </div>

            <div class="action-group">
              <!-- 查看原图：临时隐藏涂抹痕迹（仅涂抹模式） -->
              <button
                v-if="inpaintMode === 'mask'"
                class="icon-btn"
                :class="{ active: !maskVisible }"
                :disabled="!hasInputContent"
                @click="maskVisible = !maskVisible"
                :title="maskVisible ? '查看原图（隐藏涂抹痕迹）' : '显示涂抹痕迹'"
              >
                <svg v-if="maskVisible" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                  <circle cx="12" cy="12" r="3"></circle>
                </svg>
                <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                  <line x1="1" y1="1" x2="23" y2="23"></line>
                </svg>
              </button>
              <button class="icon-btn" @click="undo" :disabled="historyIndex <= 0" title="撤销">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M3 7v6h6"></path>
                  <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"></path>
                </svg>
              </button>
              <button class="icon-btn" @click="redo" :disabled="historyIndex >= currentHistory.length - 1" title="重做">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M21 7v6h-6"></path>
                  <path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3L21 13"></path>
                </svg>
              </button>
              <button class="icon-btn" :disabled="!hasInputContent" @click="clearCanvas" title="清除">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path d="M12 2v10" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
                  <rect x="5" y="12" width="14" height="3" rx="1" fill="currentColor" opacity="0.6"/>
                  <path d="M5 15 L3 21 Q12 24 21 21 L19 15 Z" fill="currentColor"/>
                </svg>
              </button>
            </div>

            <div class="zoom-group">
              <button class="icon-btn" @click="zoomOut">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="5" y1="12" x2="19" y2="12"></line>
                </svg>
              </button>
              <span class="zoom-text">{{ Math.round(scale * 100) }}%</span>
              <button class="icon-btn" @click="zoomIn">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <line x1="12" y1="5" x2="12" y2="19"></line>
                  <line x1="5" y1="12" x2="19" y2="12"></line>
                </svg>
              </button>
            </div>
          </div>

          <!-- 第二行：提示词 + 生成 -->
          <div class="toolbar-row prompt-row">
            <div class="prompt-editor-wrap">
              <div v-if="mentionOpen" class="mention-menu">
                <button
                  v-for="bbox in bboxList"
                  :key="'mention-' + bbox.slot"
                  class="mention-item"
                  @mousedown.prevent="insertMention(bbox)"
                >
                  <span class="mention-dot" :style="{ background: bboxTheme(bboxThemeIndex(bbox)).stroke }"></span>
                  <span class="mention-name">框选区域{{ bbox.slot }}</span>
                  <span class="mention-state">{{ isBboxUsed(bbox.slot) ? '已引用' : '引用' }}</span>
                </button>
              </div>
              <div
                ref="promptEditorRef"
                class="prompt-input prompt-editor"
                :data-placeholder="inpaintPromptPlaceholder"
                contenteditable="true"
                @input="onPromptInput"
                @keydown="onPromptKeydown"
                @blur="onPromptBlur"
                @paste="onPromptPaste"
              ></div>
            </div>
            <button class="generate-btn" :disabled="!canSubmitInpaint" @click="confirmInpaint">
              <span>生成</span>
            </button>
          </div>
        </div>

        <!-- 引用失效二级弹窗：内容标题 + 建议操作 + 尾部统一提示 -->
        <div v-if="staleRefDialogOpen" class="sub-dialog-mask">
          <div class="sub-dialog">
            <div class="sub-dialog-title">提示词中有 {{ staleRefCount }} 个引用已被删除</div>
            <div class="sub-dialog-text">建议重新引入对应框选区域；或修改提示词中对该框选区域的相关描述</div>
            <div class="sub-dialog-note">如不处理，生成时引用将被忽略，但提示词中的文字描述仍可能影响生成结果。</div>
            <div class="sub-dialog-actions">
              <button class="sub-dialog-btn" @click="onStaleRefCancel">取消</button>
              <button class="sub-dialog-btn primary" @click="onStaleRefConfirm">确认</button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 扩图弹窗 -->
    <div v-if="outpaintingIndex !== null" class="modal-overlay">
      <div class="modal-content">
        <div class="modal-header">
          <span class="modal-title">扩图</span>
          <span class="modal-model-tag">{{ currentModelLabel }}</span>
          <button class="modal-close" @click="exitOutpainting">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        <div class="modal-body">
          <div class="canvas-area" ref="outpaintingCanvasAreaRef">
            <Stage
              ref="outpaintingStageRef"
              :config="outpaintingStageConfig"
              class="konva-stage"
              @wheel="handleOutpaintingWheel"
            >
              <Layer ref="outpaintingLayerRef">
                <Group :config="outpaintingGroupConfig">
                  <Rect v-for="(rect, i) in outpaintingExpansionRects" :key="'exp-r-'+i" :config="rect" />
                  <Rect v-if="outpaintingImageObj" :config="outpaintingImageBoundaryConfig" />
                  <Image v-if="outpaintingImageObj" :config="outpaintingImageConfig" />
                  <Rect :config="outpaintingOuterBoundaryConfig" />
                </Group>
              </Layer>
            </Stage>
          </div>
        </div>

        <div class="modal-footer outpainting-footer">
          <div class="toolbar-row">
            <div class="expand-presets">
              <button
                v-for="pct in expandPresets"
                :key="pct"
                :class="['preset-btn', { active: activeExpandPreset === pct }]"
                @click="setExpandPercent(pct)"
              >{{ pct }}%</button>
            </div>
            <div class="expand-dimension">
              <span class="dim-label">输出: {{ expandedWidth }} × {{ expandedHeight }} px</span>
            </div>
          </div>

          <div class="toolbar-row expand-input-row">
            <div class="expand-input-group">
              <label class="expand-label">上</label>
              <input type="number" v-model="expandTop" min="0" :max="Math.floor(expandLimit.perSide.top)" class="expand-num" />
            </div>
            <div class="expand-input-group">
              <label class="expand-label">下</label>
              <input type="number" v-model="expandBottom" min="0" :max="Math.floor(expandLimit.perSide.bottom)" class="expand-num" />
            </div>
            <div class="expand-input-group">
              <label class="expand-label">左</label>
              <input type="number" v-model="expandLeft" min="0" :max="Math.floor(expandLimit.perSide.left)" class="expand-num" />
            </div>
            <div class="expand-input-group">
              <label class="expand-label">右</label>
              <input type="number" v-model="expandRight" min="0" :max="Math.floor(expandLimit.perSide.right)" class="expand-num" />
            </div>
            <button
              :class="['lock-btn', { locked: lockExpand }]"
              @click="lockExpand = !lockExpand"
              title="锁定比例"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
                <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
              </svg>
            </button>

            <!-- 扩图上限规则说明 + 越界原因：同一列，规则常显；越界原因紧随其正下方另起一行 -->
            <div class="expand-limit-col">
              <div class="expand-limit-hint">
                {{ expandLimit.note }}
              </div>
              <!-- 越界原因：仅当取值超出当前模型上限时出现；不改动用户输入 -->
              <div v-if="expandViolation" class="expand-violation-hint">
                {{ expandViolation }}
              </div>
            </div>
          </div>

          <div class="toolbar-row prompt-row">
            <textarea
              v-if="outpaintingPromptSupported"
              ref="outpaintingPromptRef"
              v-model="outpaintingPrompt"
              class="prompt-input"
              placeholder="请输入提示词，描述新增区域的画面，可不填"
              rows="1"
            ></textarea>
            <!-- 当前模型无提示词参数（火山智能扩图）：不出现输入框，原位改为一行说明 -->
            <div v-else class="prompt-static-hint">
              当前模型无需提示词，扩展区域由模型按原图内容生成
            </div>
            <button class="generate-btn" :disabled="!canSubmitOutpaint" @click="confirmOutpaint">
              <span>生成</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 测试请求弹窗 -->
    <div v-if="testPanelOpen" class="modal-overlay" @click.self="testPanelOpen = false">
      <div class="modal-content test-panel">
        <div class="modal-header">
          <span class="modal-title">{{ testPanelMode === 'inpainting' ? '局部重绘 - 测试发送' : '扩图 - 测试发送' }}</span>
          <button class="modal-close" @click="testPanelOpen = false">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        <div class="modal-body test-panel-body">
          <!-- 请求体预览 -->
          <div class="request-section">
            <div class="section-label">POST /api/v1/generation/image</div>
            <pre class="json-preview">{{ testRequestBody ? JSON.stringify(testRequestBody, null, 2) : '' }}</pre>
          </div>

          <!-- 发送与结果 -->
          <div class="test-actions">
            <button class="generate-btn send-btn" :disabled="testSending || !testRequestBody" @click="sendTestRequest">
              <span v-if="testSending">发送中...</span>
              <span v-else>发送请求</span>
            </button>
            <button class="copy-btn" @click="copyRequestBody">复制 JSON</button>
          </div>

          <div v-if="testSending" class="loading-indicator">正在请求...</div>

          <!-- 错误提示 -->
          <div v-if="testError" class="response-error">{{ testError }}</div>

          <!-- 响应结果 -->
          <div v-if="testResponse" class="response-section">
            <div class="section-label">响应结果</div>

            <!-- 异步任务信息 -->
            <div v-if="testResponse.task_id" class="task-result">
              <div class="task-row">
                <span class="task-label">任务ID</span>
                <code class="task-value">{{ testResponse.task_id }}</code>
              </div>
              <div v-if="testResponse.generation_id" class="task-row">
                <span class="task-label">生成ID</span>
                <code class="task-value">{{ testResponse.generation_id }}</code>
              </div>
              <div class="task-row">
                <span class="task-label">状态</span>
                <span :class="['task-status', testResponse.status]">{{ testResponse.status }}</span>
              </div>
              <p class="task-hint">任务已提交，可在后台查看生成记录</p>
            </div>

            <!-- 非 task_id 响应（同步模式或错误） -->
            <div v-else class="response-no-task">
              <pre>{{ JSON.stringify(testResponse, null, 2) }}</pre>
            </div>

            <!-- 原始 JSON（始终可展开） -->
            <details class="raw-response">
              <summary>原始响应 JSON</summary>
              <pre>{{ JSON.stringify(testResponse, null, 2) }}</pre>
            </details>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { Stage, Layer, Image, Rect, Circle, Group, Text } from 'vue-konva'

const stageRef = ref(null)
const layerRef = ref(null)
const mainGroupRef = ref(null)
const canvasAreaRef = ref(null)

const images = ref([])

// 左侧边栏状态
const activeTool = ref('layer') // 'inpaint' | 'outpaint' | 'layer'

// 创作记录
const records = ref([])
let recordIdCounter = 0

// 选择工具：切换处理工具时清除已上传资源（局部重绘 ↔ 扩图互切需重新上传）
// 切换模型 / 切换处理方式等其他操作不清除已上传的图片
const selectTool = (tool) => {
  if (tool === activeTool.value) return
  activeTool.value = tool
  images.value = []
}

// 开始处理：进入画布编辑（仅合规素材；不合规的「不参与本次处理」，警告条已提示原因）
const startProcess = () => {
  if (images.value.length === 0) return
  // 单图上传：直接取上传位这张（不合规则不可处理）
  const index = images.value.findIndex(i => !i.invalid)
  if (index < 0) return
  if (activeTool.value === 'outpaint') {
    startOutpainting(index)
  } else if (activeTool.value === 'layer') {
    // 自动拆分不需要画布：直接产出记录；框选拆分借重绘画布画框
    if (layerMode.value === 'bbox') startLayerBboxEditing(index)
    else runLayerDecompose(index)
  } else {
    startEditing(index)
  }
}

const currentEditingIndex = ref(null)
const currentLines = ref([])
const currentHistory = ref([])
const historyIndex = ref(-1)
const currentImageObj = ref(null)

const tool = ref('brush')
const inpaintMode = ref('mask') // 'mask' | 'bbox'
const brushSize = ref(10)
const scale = ref(1)

const groupX = ref(0)
const groupY = ref(0)

const showCursor = ref(false)
const cursorX = ref(0)
const cursorY = ref(0)

const isDrawing = ref(false)
const currentLine = ref([])
const tempLine = ref(null)
const strokeCommitted = ref(false) // 本次「按下—抬起」是否已有段落落盘（出界中断后仍只记一步历史）
const selectionRect = ref(null)
const selectionStart = ref({ x: 0, y: 0 })
const bboxList = ref([]) // bbox 模式框选结果 [{ x, y, width, height, slot, seq }]，slot 为固定编号位 1 / 2
let bboxSeqCounter = 0 // 创建序号，只增不减：用于判断「最早创建的那个框」

// 移动工具拖拽状态
const dragStartPos = ref({ x: 0, y: 0 })
const dragStartGroupX = ref(0)
const dragStartGroupY = ref(0)

const stageWidth = ref(800)
const stageHeight = ref(600)

// 离屏 canvas：用于正确合成 mask 层（支持画笔和橡皮擦）
const maskCanvas = ref(null)
const maskCtx = ref(null)
const maskImageObj = ref(null)
const maskImageLoading = ref(false)
// 蒙版显示开关：关掉可临时查看未涂抹的原图（重新打开后涂改内容仍在）
const maskVisible = ref(true)
// 蒙版显示不透明度（仅影响显示，不影响提交给后端的 mask 数据）
// 数值越低底图透出越多；提交数据与它无关（蒙版判定只看该像素有没有被涂过）
const maskOpacity = ref(0.35)
// 蒙版颜色预设：全部选低撞色率色（自然图像里出现概率低），避免用户选到跟底图同色的
// 存完整 rgba 字符串：此前存的是「rgba(..., ALPHA)」再 replace('ALPHA','')，会残留右括号
// ⇒ maskColorValue 拼出 `rgba(r, g, b, )1)` 这种非法颜色值，canvas 赋值被忽略，切色不生效
const MASK_COLORS = [
  { value: 'rgba(255, 0, 160, 1)', label: '品红' },
  { value: 'rgba(0, 200, 255, 1)', label: '青' },
  { value: 'rgba(255, 214, 0, 1)', label: '黄' },
  { value: 'rgba(0, 255, 136, 1)', label: '绿' },
  { value: 'rgba(255, 60, 60, 1)', label: '红' },
  { value: 'rgba(255, 255, 255, 1)', label: '白' },
]
// 当前选中的蒙版颜色（完整 rgba，不透明度 1；显示层的半透明由 maskOpacity 统一控制）
const maskColor = ref(MASK_COLORS[0].value) // 默认品红
// 绘制用的颜色值
const maskColorValue = computed(() => maskColor.value)

// 新增：提示词、模型选择、AI参数弹窗（重绘/扩图均为单张操作，不提供张数选择）
const promptText = ref('')

// ===== 框选区域标签（编号 + 配色）=====
// 框数上限：局部重绘 2（Wan 2.7 bbox_list「单张图片最多支持 2 个边界框」）；图层拆分 16（对齐官方图层输出上限）
// 配色只作显示层区分（框线 + 编号牌 + 提示词 chip 三处同色），不进入提交数据；提交数据只有坐标
// 备 4 套色（橙 / 蓝 / 绿 / 紫），编号位按 4 套循环复用：色数少于框数时相邻框不易混
const BBOX_THEMES = [
  { stroke: '#ff6b35', soft: 'rgba(255, 107, 53, 0.14)' },
  { stroke: '#3b9eff', soft: 'rgba(59, 158, 255, 0.14)' },
  { stroke: '#22c55e', soft: 'rgba(34, 197, 94, 0.14)' },
  { stroke: '#a855f7', soft: 'rgba(168, 85, 247, 0.14)' },
]
const bboxTheme = (i) => BBOX_THEMES[i % BBOX_THEMES.length]
// 配色按编号位取（1 → 橙、2 → 蓝、3 → 绿、4 → 紫，之后循环），不随数组顺序变化
const bboxThemeIndex = (bbox) => ((bbox && bbox.slot ? bbox.slot : 1) - 1)

// 提示词输入框：富文本（contenteditable），支持用 @ 引用「框选区域N」
// 引用以不可拆分的原子 chip 存在，提交时原位还原为 <bbox>x y x y</bbox> 文本
const promptEditorRef = ref(null)
const promptTokens = ref('') // chip 已还原为 <bbox> 标记的文本（Seedream 提交用）
const promptUsedIds = ref([]) // 提示词中已插入的引用编号（含失效引用）
const mentionOpen = ref(false)
const mentionQuery = ref('')
// 引用失效态：编号位上没有框时，提示词里的引用标签转红并显示「引用已删除」（仍是标签，只是换了文案与配色）
const staleRefSlots = ref([])
const staleRefDialogOpen = ref(false)
const staleRefCount = computed(() => staleRefSlots.value.length)

// 是否为「坐标写进 prompt」类模型（当前仅 Seedream 5.0 Pro）
// 依据：BytePlus 官方交互编辑指南 —— 坐标以 <bbox> 标记写进 prompt 提交，无独立坐标字段
// 注：model 值与参数表一致 —— 国内 doubao-seedream-5-0-pro、海外 dola-seedream-5-0-pro（能力一致、共用同一约束）
const isSeedreamModel = computed(() => /^(doubao|dola)-seedream/.test(selectedModel.value))

// @ 引用能力是否可用：只看处理方式与模型，**不看画布上有没有框**
// 二者用途不同，不能合并：清除画布后框为 0，但仍是「框选 + Seedream」，
// 提示词里的引用标签应保留并转入失效态，一旦把「没有框」也算作不支持就会把标签降级成纯文本。
const mentionSupported = computed(() => inpaintMode.value === 'bbox' && isSeedreamModel.value)

// 仅在「框选 + Seedream」下启用 @ 引用（画布上无框时不弹下拉，因为无框可引用）
// Wan 2.7 坐标走独立 bbox_list 字段，提示词里不需要位置指代，故不启用本设计
const mentionEnabled = computed(() => mentionSupported.value && bboxList.value.length > 0)

// 框选后未在提示词中引用任何区域 → 提示（仅 Seedream）
const showMentionHint = computed(
  () => mentionEnabled.value && promptUsedIds.value.length === 0
)

const isBboxUsed = (slot) => promptUsedIds.value.includes(String(slot))
const selectedModel = ref('')

// ===== 提示词占位文案（按处理方式与模型给出）=====
// 涂抹两个链路（GPT 系 / Z-Image Turbo）口径一致；
// 框选仅 Seedream 需要用户在提示词中引用框（Wan 2.7 坐标走独立字段、不做位置指代），故只在 Seedream 下带引用提示
const inpaintPromptPlaceholder = computed(() => {
  // 图层拆分·框选拆分：占位只教「怎么输入」，不写死具体对象与数量（用 @引用 编号，不写 <bbox> 坐标）
  if (isLayerBboxEditing.value) {
    return '输入 @ 引用画布上的框选区域，指定要拆出的内容'
  }
  if (inpaintMode.value === 'mask') return '请输入提示词，描述涂抹区域的编辑效果'
  return isSeedreamModel.value
    ? '请输入提示词，描述框选区域的编辑效果，输入 @ 引用区域'
    : '请输入提示词，描述框选区域的编辑效果'
})

// ===== 校验提示文案模板（上传校验与扩图上限提示共用同一套句式）=====
// 数值格式化：10 万及以上加千分位（655,360 / 8,294,400），10 万以下按原样（3840 / 2880）
const fmtNum = (n) => (Math.abs(Number(n)) >= 100000 ? Number(n).toLocaleString('en-US') : String(Number(n)))
// 比例格式化：>1 写作 6:1；<1 写作 1:6
const fmtRatioText = (r) => (r >= 1 ? `${Number(Number(r).toFixed(2))}:1` : `1:${Number(Number(1 / r).toFixed(2))}`)
// 像素值：带单位；宽高比类提示直接传 fmtRatioText 的结果（不带 px）
const px = (n) => `${fmtNum(n)}px`
// 句式固定 5 种：区间 / 下限（含严格下限）/ 上限 / 倍数 / 格式·大小
// 提示不含当前值 —— 当前值就是用户自己填的数字或刚上传的那张图，界面上不重复展示；
// 也不含「详见上方规则」这类指路 —— 规则说明就紧邻在提示正上方一行
const hintRange = (obj, min, max) => `${obj}需在 ${min}–${max} 之间`
const hintAbove = (obj, min) => `${obj}需大于 ${min}`
const hintUnder = (obj, min) => `${obj}不能小于 ${min}`
const hintOver = (obj, max) => `${obj}不能超过 ${max}`
const hintStep = (obj, step) => `${obj}需为 ${step} 的倍数`

// ===== 图片上传约束（按模型，官方文档已核实）=====
// format/size/fileSize 用于上传图标右侧规则展示（官方未列的项留空、界面不展示）；limits 用于上传校验并产出提示文案
const IMAGE_REQUIREMENTS = {
  'gpt-image-2': {
    format: 'PNG / WebP / JPG',
    size: '', // 官方对上传图只规定格式与大小，未列分辨率 → 界面不展示尺寸行（不替官方下"无限制"结论）
    fileSize: '单图 < 50MB',
    limits: { ext: ['png', 'webp', 'jpg', 'jpeg'], maxSizeMB: 50 },
  },
  'gpt-image-2.5': {
    format: 'PNG / WebP / JPG',
    size: '', // 同 gpt-image-2：官方未列上传图分辨率
    fileSize: '单图 < 50MB',
    limits: { ext: ['png', 'webp', 'jpg', 'jpeg'], maxSizeMB: 50 },
  },
  'z-image-turbo': {
    format: 'JPG / JPEG / PNG / WebP / GIF / AVIF',
    // 官方未列上传图的尺寸与大小（已整页核实）→ 界面不展示这两项，只写已列出的支持格式
    size: '',
    fileSize: '',
    limits: { ext: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif'] },
  },
  'wan2.7-image-pro': {
    format: 'JPEG / JPG / PNG / BMP / WEBP',
    size: '宽高 240 ~ 8000px，宽高比 1:8 ~ 8:1',
    fileSize: '≤ 20MB',
    limits: {
      ext: ['jpeg', 'jpg', 'png', 'bmp', 'webp'],
      maxSizeMB: 20,
      side: { min: 240, max: 8000 },
      ratio: { min: 1 / 8, max: 8 },
    },
  },
  'doubao-seedream-5-0-pro': {
    format: 'JPEG / PNG / WebP / BMP / TIFF / GIF / HEIC / HEIF',
    size: '宽高 > 14px，宽高比 1/16 ~ 16，总像素 ≤ 6000 × 6000',
    fileSize: '≤ 30MB',
    limits: {
      ext: ['jpeg', 'jpg', 'png', 'webp', 'bmp', 'tiff', 'tif', 'gif', 'heic', 'heif'],
      maxSizeMB: 30,
      side: { gt: 14 }, // 官方原文「宽高 > 14px」，只有下限
      ratio: { min: 1 / 16, max: 16 },
      pixels: { max: 6000 * 6000 },
    },
  },
  'volcengine-expand-image-canvas': {
    format: 'PNG / JPG / JPEG / WebP / TIFF / BMP',
    size: '长边 ≤ 4160px',
    fileSize: '建议 ≤ 10MB',
    // 官方口径「长边 ≤ 4160px」，两侧都不超过即等价
    limits: { ext: ['png', 'jpg', 'jpeg', 'webp', 'tiff', 'tif', 'bmp'], maxSizeMB: 10, side: { max: 4160 } },
  },
}

// 模型 value → 约束 key（海外 seedream 与国内能力一致，共用同一约束）
const REQ_KEY_BY_MODEL = {
  'gpt-image-2': 'gpt-image-2',
  'gpt-image-2.5-flare': 'gpt-image-2.5',
  'gpt-image-2.5-sunburst': 'gpt-image-2.5',
  'z-image-turbo': 'z-image-turbo',
  'wan2.7-image-pro': 'wan2.7-image-pro',
  'doubao-seedream-5-0-pro': 'doubao-seedream-5-0-pro',
  'dola-seedream-5-0-pro': 'doubao-seedream-5-0-pro',
  'volcengine-expand-image-canvas': 'volcengine-expand-image-canvas',
}

// 从文件对象取扩展名（优先文件名，其次 MIME）
const getImageExt = (file) => {
  const nameExt = (file.name.split('.').pop() || '').toLowerCase()
  if (nameExt && nameExt.length <= 5) return nameExt
  const typeMap = {
    'image/png': 'png', 'image/jpeg': 'jpeg', 'image/webp': 'webp', 'image/gif': 'gif',
    'image/bmp': 'bmp', 'image/tiff': 'tiff', 'image/heic': 'heic', 'image/heif': 'heif', 'image/avif': 'avif',
  }
  return typeMap[file.type] || ''
}

let imageUidCounter = 0

// 局部重绘模型（label / model 值 / catalogRowId 均按 Aether 生图模型参数表）
// mode 字段：mask=涂抹（走 mask 蒙版参数），bbox=框选（走 bbox 坐标参数）
// 涂抹（mask）：GPT Image 2、GPT Image 2.5 Flare / Sunburst、Z-Image Turbo
// 框选（bbox）：万相 2.7 Image Pro、豆包 Seedream 5.0 Pro（国内 + 海外）
// 未支持（不列入本下拉）：参数表中只有自然语言编辑（image_to_image）、没有 mask / bbox 参数的型号 ——
//   qwen-image-edit / edit-max / edit-plus、qwen-image-2.0 / 2.0-pro / 3.0 / 3.0-pro、qwen-mt-image（图片翻译）、
//   doubao-seedream-4-0 / 4-5 / 5-0 / 5-5、wan2.6-image、gemini 全系（Nano Banana 系列）、WAND Vega Image 全系
// 注：未支持清单依据 2026-12-03 的参数表复核；本下拉只收 mask / bbox 两类，表中其余 image_to_image 型号不进列表
const modelOptions = ref([
  { value: 'gpt-image-2', label: 'GPT Image 2', mode: 'mask', catalogRowId: 'gpt-image-2__image_to_image__GPTImage2EditNodeNeorigin' },
  // GPT Image 2.5（Flare / Sunburst）：官方 /images/edits 的 model 参数说明将二者列入 "The GPT image model to use for image editing"，
  // 该接口含 mask 参数 → 归入涂抹重绘；catalogRowId 取参数表里的 image_to_image 行
  { value: 'gpt-image-2.5-flare', label: 'GPT Image 2.5 Flare', mode: 'mask', catalogRowId: 'gpt-image-2.5-flare__image_to_image__GPTImage2TextNodeNeorigin' },
  { value: 'gpt-image-2.5-sunburst', label: 'GPT Image 2.5 Sunburst', mode: 'mask', catalogRowId: 'gpt-image-2.5-sunburst__image_to_image__GPTImage2TextNodeNeorigin' },
  // Z-Image Turbo：走 fal inpaint 节点；参数表里 z-image-turbo 只有 text_to_image 行，此条属另一条涂抹链路（保留，待产品确认）
  { value: 'z-image-turbo', label: 'Z-Image Turbo', mode: 'mask', catalogRowId: 'z-image-turbo__image_to_image__BLZImageInpaintNeorigin' },
  { value: 'wan2.7-image-pro', label: '万相 2.7 Image Pro', mode: 'bbox', catalogRowId: 'wan2.7-image-pro__image_to_image__WanImageToImageApiNeorigin' },
  { value: 'doubao-seedream-5-0-pro', label: '豆包 Seedream 5.0 Pro', mode: 'bbox', catalogRowId: 'doubao-seedream-5-0-pro__image_to_image__ByteDanceImageNodeNeorigin' },
  { value: 'dola-seedream-5-0-pro', label: '海外 Seedream 5.0 Pro', mode: 'bbox', catalogRowId: 'dola-seedream-5-0-pro__image_to_image__ByteDanceImageNodeNeorigin' },
])

// 按当前重绘模式（mask/bbox）过滤的模型列表
const modelOptionsForMode = computed(() => {
  return modelOptions.value.filter(m => m.mode === inpaintMode.value)
})

// ===== 图层拆分（Seedream 5.0 Pro 的 layer_decomposition 能力）=====
// 官方：POST /images/generations + layer_decomposition=true；输入只能 1 张、格式仅 png/jpeg、
// 单张 ≤30MB、宽高比 1/16~16、总像素 512×512~6000×6000；size 只接受档位、不接受像素；
// 输出 1 张底图 + N 个图层（z_index=0 为底图），图层恒为 PNG
const layerModelOptions = ref([
  { value: 'doubao-seedream-5-0-pro', label: '豆包 Seedream 5.0 Pro' },
  { value: 'dola-seedream-5-0-pro', label: '海外 Seedream 5.0 Pro' },
])

// 默认工具是图层拆分，默认模型取图层组的第一个；切到重绘 / 扩图时由 watch(activeTool) 重置
selectedModel.value = layerModelOptions.value[0]?.value || ''

// 图层拆分的上传约束与重绘 / 扩图不同（格式只有 png/jpeg，且有总像素下限），单独一套
const LAYER_REQUIREMENTS = {
  format: 'PNG / JPEG',
  size: '总像素 512×512~6000×6000，宽高比 1/16~16',
  fileSize: '≤ 30MB',
  limits: {
    ext: ['png', 'jpg', 'jpeg'],
    maxSizeMB: 30,
    ratio: { min: 1 / 16, max: 16 },
    pixels: { min: 512 * 512, max: 6000 * 6000 },
  },
}

// 输出尺寸档位：官方只给档位（auto 默认 / 1K / 1.5K / 2K），不给像素
const LAYER_SIZES = [
  { value: 'auto', label: '自动' },
  { value: '1K', label: '1K' },
  { value: '1.5K', label: '1.5K' },
  { value: '2K', label: '2K' },
]
// 输出格式：只控底图格式，各图层恒为 PNG（官方请求体示例出现过 png 与 jpeg）
const LAYER_FORMATS = [
  { value: 'png', label: 'PNG' },
  { value: 'jpeg', label: 'JPEG' },
]
const layerMode = ref('auto') // 'auto' 自动拆分 | 'bbox' 框选拆分（借重绘画布画框）
const layerSize = ref('auto')
const layerFormat = ref('png')
const layerPrompt = ref('')

// 框选拆分的框数上限：官方对「框的数量」无单独上限，这里对齐官方「图层最多 16 个」的输出上限
// （局部重绘仍为 2 —— 依据 Wan 2.7 bbox_list「单张图片最多支持 2 个边界框」）
const LAYER_BBOX_MAX = 16

// 原型占位：真实图层图与图层元数据由后端返回；这里固定产出 3 个图层 + 1 张底图
// 坐标给两套（归一化 0~1000 与绝对像素），与官方 bounding_box 的两种形态一致
const LAYER_MOCK_BOXES = [
  [0, 0, 1000, 420],
  [180, 300, 820, 1000],
  [300, 420, 700, 900],
]

// ===== 扩图相关状态 =====
const outpaintingIndex = ref(null)
const outpaintingImageObj = ref(null)
// 四方向扩展量（px）：进入扩图时为 0，不预设扩展量
const expandTop = ref(0)
const expandBottom = ref(0)
const expandLeft = ref(0)
const expandRight = ref(0)
// 当前高亮的比例档位（null = 无高亮）；按点击判定，手动改动任一方向后清除
const expandPercent = ref(null)
const lockExpand = ref(true)
const outpaintingStageWidth = ref(800)
const outpaintingStageHeight = ref(600)
const outpaintingScale = ref(1)
const outpaintingGroupX = ref(0)
const outpaintingGroupY = ref(0)
const outpaintingStageRef = ref(null)
const outpaintingLayerRef = ref(null)
const outpaintingCanvasAreaRef = ref(null)
const outpaintingPrompt = ref('')
const outpaintingSelectedModel = ref('')

// 扩图比例档位：百分比相对「原图短边」换算，四个方向取同一个像素值
// 短边 = 原图宽、高中的较小值（官方口径见火山智能扩图：1920×1080 的图短边为 1080）
const expandPresets = [0, 5, 10, 25, 40, 50, 100]

// 扩图模型列表（已核实支持 outpaint 的能力/模型）
// 形态不同：GPT Image 2 / 2.5 走模型自带 edits —— 依据是官方 API Reference 接口描述 "Creates an edited or extended image"；
//   旧版官方 guide 亦写过 "edit or extend an image by uploading an image and mask"（新版 guide 已移除该表述，Edit 段只列 3 条能力）；
//   官方无 outpaint 专用参数/教程 ⇒ 属"接口能力"而非"文档化功能"，故不表述为"官方扩图功能"；
//   火山智能扩图是 AI MediaKit 工具，有专门文档
const outpaintingModelOptions = ref([
  { value: 'gpt-image-2', label: 'GPT Image 2', catalogRowId: 'gpt-image-2__image_to_image__GPTImage2EditNodeNeorigin' },
  // GPT Image 2.5：扩图依据与 gpt-image-2 同源，仅接口描述 "Creates an edited or extended image"，无模型级明文
  { value: 'gpt-image-2.5-flare', label: 'GPT Image 2.5 Flare' },
  { value: 'gpt-image-2.5-sunburst', label: 'GPT Image 2.5 Sunburst' },
  { value: 'volcengine-expand-image-canvas', label: '智能扩图（火山 AI MediaKit）', catalogRowId: 'volcengine-expand-image-canvas__outpaint__VolcengineExpandImageCanvasNeorigin' },
])

// 默认扩图模型：第一个（gpt-image-2）
outpaintingSelectedModel.value = outpaintingModelOptions.value[0]?.value || ''

// 当前扩图模型是否支持提示词：火山智能扩图的官方接口无 prompt 参数（见 PRD 3.4）
// → 该模型下输入框置灰并显示说明；已输入的文字保留，切回支持的模型仍可使用
const outpaintingPromptSupported = computed(
  () => outpaintingSelectedModel.value !== 'volcengine-expand-image-canvas'
)

// ===== 当前生效模型（侧边栏模型下拉：重绘走 selectedModel，扩图走 outpaintingSelectedModel）=====
const currentModelValue = computed({
  get() {
    return activeTool.value === 'outpaint' ? outpaintingSelectedModel.value : selectedModel.value
  },
  set(v) {
    if (activeTool.value === 'outpaint') outpaintingSelectedModel.value = v
    else selectedModel.value = v
  },
})

const currentModelOptions = computed(() => {
  if (activeTool.value === 'layer') return layerModelOptions.value
  return activeTool.value === 'outpaint' ? outpaintingModelOptions.value : modelOptionsForMode.value
})

const currentModelLabel = computed(() => {
  const found = currentModelOptions.value.find(m => m.value === currentModelValue.value)
  return found ? found.label : ''
})

const currentRequirement = computed(() => {
  if (activeTool.value === 'layer') return LAYER_REQUIREMENTS
  const key = REQ_KEY_BY_MODEL[currentModelValue.value]
  return key ? IMAGE_REQUIREMENTS[key] : null
})

// 「上传图标右侧」规则文案：尺寸段按模型压缩成紧凑写法（数值与 IMAGE_REQUIREMENTS 同源），格式/大小由原文拼接
const DIMS_TEXT = {
  'wan2.7-image-pro': '宽高 240~8000px、宽高比 1:8~8:1',
  'doubao-seedream-5-0-pro': '宽高 >14px、宽高比 1/16~16、总像素 ≤6000×6000',
  'volcengine-expand-image-canvas': '长边 ≤4160px',
}

// 一句话说清当前模型收什么样的图：尺寸段在前、格式与大小段在后，用「；」连接（数值与 IMAGE_REQUIREMENTS 同源）
// 官方未列的项不出现在界面上（不写「官方未列」这类内部结论），只拼已列出的部分
const currentRequirementText = computed(() => {
  const req = currentRequirement.value
  if (!req) return ''
  // 图层拆分的尺寸段是「总像素 + 宽高比」，与重绘模型的紧凑尺寸写法不同，单独取
  const dims = activeTool.value === 'layer'
    ? req.size
    : (DIMS_TEXT[REQ_KEY_BY_MODEL[currentModelValue.value]] || req.size)
  const formats = (req.format || '').replace(/\s*\/\s*/g, '/')
  const fileSize = (req.fileSize || '').replace(/^≤ /, '单张 ≤ ')
  const info = [formats ? `支持 ${formats}` : '', fileSize].filter(Boolean).join('，')
  return dims ? `${dims}；${info}` : info
})

// ===== 上传图片合规校验（按当前选中模型的约束）=====
// 判定顺序：格式 → 文件大小 → 宽高范围 / 单边上限 → 总像素 → 宽高比；文案统一走上方模板
const reasonOf = (req, img) => {
  const lim = req.limits || {}
  const w = img.originalWidth
  const h = img.originalHeight

  if (lim.ext && !lim.ext.includes(img.ext)) return '格式不受当前模型支持'
  if (lim.maxSizeMB && img.size > lim.maxSizeMB * 1024 * 1024) return '文件大小超出当前模型限制'

  if (lim.side) {
    const s = lim.side
    for (const [obj, v] of [['宽度', w], ['高度', h]]) {
      if (s.gt != null && v <= s.gt) return hintAbove(obj, px(s.gt))
      if (s.min != null && v < s.min) return s.max != null ? hintRange(obj, px(s.min), px(s.max)) : hintUnder(obj, px(s.min))
      if (s.max != null && v > s.max) return s.min != null ? hintRange(obj, px(s.min), px(s.max)) : hintOver(obj, px(s.max))
    }
  }

  if (lim.pixels) {
    const total = w * h
    if (lim.pixels.max != null && total > lim.pixels.max) return hintOver('总像素', px(lim.pixels.max))
    if (lim.pixels.min != null && total < lim.pixels.min) return hintUnder('总像素', px(lim.pixels.min))
  }

  if (lim.ratio) {
    const r = w / h
    if (r > lim.ratio.max) return hintOver('宽高比', fmtRatioText(lim.ratio.max))
    if (r < lim.ratio.min) return hintUnder('宽高比', fmtRatioText(lim.ratio.min))
  }

  return null
}

const revalidateAll = () => {
  const req = currentRequirement.value
  images.value.forEach(img => {
    const reason = req ? reasonOf(req, img) : null
    img.invalid = !!reason
    img.invalidReason = reason || ''
  })
}

// 不合规图片列表（供警告条展示）
const invalidImages = computed(() => images.value.filter(i => i.invalid))

// 合规图片数（用于「开始处理」按钮可用性）
const validImageCount = computed(() => images.value.length - invalidImages.value.length)

// 上传位当前承载的图（产品限制：单图上传，上传位只保留一张）
const primaryImage = computed(() => images.value[0] || null)

// 切换模型 → 全部已上传图按新模型约束重新校验（合规的自动恢复）
// 同时清除档位高亮：档位列表按模型动态裁剪，旧模型下的点击记录不再有确定含义
watch(currentModelValue, () => {
  revalidateAll()
  expandPercent.value = null
})
// 切换工具 → 重校验，并把模型重置为该组第一个（三个工具共用同一个模型下拉位）
watch(activeTool, () => {
  if (activeTool.value === 'layer') {
    selectedModel.value = layerModelOptions.value[0]?.value || ''
  } else if (activeTool.value === 'inpaint') {
    selectedModel.value = modelOptionsForMode.value[0]?.value || ''
  }
  revalidateAll()
})

// ===== 测试请求面板状态 =====
const testPanelOpen = ref(false)
const testPanelMode = ref('')
const testRequestBody = ref(null)
const testSending = ref(false)
const testResponse = ref(null)
const testError = ref(null)

// 模式切换时清空内容并自动切到对应工具，同时重置模型为该模式下的第一个
watch(inpaintMode, () => {
  currentLines.value = []
  bboxList.value = []
  tempLine.value = null
  maskVisible.value = true // 恢复蒙版显示，避免带着"隐藏"状态切回来
  saveToHistory()
  redrawMaskCanvas()
  selectionRect.value = null
  // 处理方式只在局部重绘下驱动模型；图层拆分借框选模式时保持图层组模型
  if (activeTool.value === 'inpaint') {
    selectedModel.value = modelOptionsForMode.value.length > 0 ? modelOptionsForMode.value[0].value : ''
  }
  if (inpaintMode.value === 'bbox') setTool('select')
  else if (inpaintMode.value === 'mask') setTool('brush')
})

// 提示词编辑器自动高度（最高 3 行后滚动）
const autoResizePromptEditor = () => {
  const el = promptEditorRef.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = Math.min(el.scrollHeight, 84) + 'px'
}
watch(promptText, () => nextTick(autoResizePromptEditor))

// 扩图提示词输入框：与重绘同一套自适应规则（1 行起、最多 3 行 84px，超出框内滚动）
const outpaintingPromptRef = ref(null)
const autoResizeOutpaintingPrompt = () => {
  const el = outpaintingPromptRef.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = Math.min(el.scrollHeight, 84) + 'px'
}
watch(outpaintingPrompt, () => nextTick(autoResizeOutpaintingPrompt))
// 切换扩图模型时输入框会重新挂载（智能扩图下不出现），按已输入内容重算高度
watch(outpaintingPromptSupported, () => nextTick(autoResizeOutpaintingPrompt))

// 框的原图像素坐标 → 归一化 0~999
// 官方口径（Seedream 5.0 pro 交互编辑指南）：x = round(x_px / width * 1000)，再 clamp 到 [0, 999]
const bboxPixelsToNorm = (bbox, img) => {
  const toNorm = (px, total) => Math.max(0, Math.min(999, Math.round((px / total) * 1000)))
  return [
    toNorm(bbox.x, img.originalWidth),
    toNorm(bbox.y, img.originalHeight),
    toNorm(bbox.x + bbox.width, img.originalWidth),
    toNorm(bbox.y + bbox.height, img.originalHeight),
  ]
}

// 解析提示词编辑器 → 纯文本 / 带 <bbox> 标记的文本 / 已插入的引用编号（含失效）
const parsePromptEditor = () => {
  const el = promptEditorRef.value
  if (!el) return { plain: '', tokens: '', used: [] }
  let plain = ''
  let tokens = ''
  const used = []
  const walk = (node) => {
    node.childNodes.forEach((n) => {
      if (n.nodeType === 3) {
        plain += n.textContent
        tokens += n.textContent
        return
      }
      if (n.nodeType !== 1) return
      if (n.dataset && n.dataset.bboxSlot !== undefined) {
        const slot = Number(n.dataset.bboxSlot)
        plain += n.textContent
        // 引用按编号实时取当前框坐标：编号位上没有框（引用已失效）时不写坐标，只保留文字
        const bbox = bboxList.value.find((b) => b.slot === slot)
        if (bbox && currentEditingImage.value) {
          const p = bboxPixelsToNorm(bbox, currentEditingImage.value)
          tokens += `<bbox>${p[0]} ${p[1]} ${p[2]} ${p[3]}</bbox>`
        } else {
          tokens += n.textContent
        }
        used.push(String(slot))
        return
      }
      if (n.tagName === 'BR') {
        plain += '\n'
        tokens += '\n'
        return
      }
      if (n.tagName === 'DIV' || n.tagName === 'P') {
        if (plain && !plain.endsWith('\n')) {
          plain += '\n'
          tokens += '\n'
        }
      }
      walk(n)
    })
  }
  walk(el)
  return { plain, tokens, used }
}

const syncPromptFromEditor = () => {
  const { plain, tokens, used } = parsePromptEditor()
  promptText.value = plain
  promptTokens.value = tokens
  promptUsedIds.value = used
}

// 输入：同步值 + 侦测 @ 触发引用下拉
const onPromptInput = () => {
  syncPromptFromEditor()
  if (!mentionEnabled.value) {
    mentionOpen.value = false
    return
  }
  const sel = window.getSelection()
  if (!sel || !sel.rangeCount) {
    mentionOpen.value = false
    return
  }
  const range = sel.getRangeAt(0)
  const node = range.startContainer
  if (node.nodeType !== 3) {
    mentionOpen.value = false
    return
  }
  const before = node.textContent.slice(0, range.startOffset)
  const m = before.match(/@([^\s@]*)$/)
  if (m) {
    mentionQuery.value = m[1]
    mentionOpen.value = true
  } else {
    mentionOpen.value = false
  }
}

const onPromptKeydown = (e) => {
  if (e.key === 'Escape') {
    // @ 列表开着时 Esc 只关列表，不冒泡到 window 连带关掉整个弹窗
    if (mentionOpen.value) e.stopPropagation()
    mentionOpen.value = false
    return
  }
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    document.execCommand('insertLineBreak')
    nextTick(() => {
      syncPromptFromEditor()
      autoResizePromptEditor()
    })
  }
}

const onPromptBlur = () => {
  mentionOpen.value = false
}

// 粘贴只保留纯文本，避免带入外部富文本样式
const onPromptPaste = (e) => {
  e.preventDefault()
  const text = (e.clipboardData || window.clipboardData).getData('text') || ''
  document.execCommand('insertText', false, text)
  nextTick(() => {
    syncPromptFromEditor()
    autoResizePromptEditor()
  })
}

// 在当前光标处插入「框选区域N」原子 chip（contenteditable=false，整体选中 / 整体删除）
// chip 只记编号位、不存坐标快照：编号位上的框被顶替后引用自动指向新框；编号位空了则转为失效态
const insertBboxChip = (bbox) => {
  const img = currentEditingImage.value
  const sel = window.getSelection()
  if (!sel || !sel.rangeCount || !img) return
  const range = sel.getRangeAt(0)
  range.deleteContents()
  const chip = document.createElement('span')
  chip.className = 'bbox-chip'
  chip.contentEditable = 'false'
  chip.dataset.bboxSlot = String(bbox.slot)
  chip.textContent = `框选区域${bbox.slot}`
  chip.style.setProperty('--chip-color', bboxTheme(bboxThemeIndex(bbox)).stroke)
  const frag = document.createDocumentFragment()
  frag.appendChild(chip)
  frag.appendChild(document.createTextNode('\u00A0'))
  range.insertNode(frag)
  const after = document.createRange()
  after.setStartAfter(chip)
  after.collapse(true)
  sel.removeAllRanges()
  sel.addRange(after)
}

// 选中下拉项：先吃掉已输入的 @ 与查询词，再插入 chip
const insertMention = (bbox) => {
  const el = promptEditorRef.value
  if (!el) return
  el.focus()
  const sel = window.getSelection()
  if (sel && sel.rangeCount) {
    const range = sel.getRangeAt(0)
    const node = range.startContainer
    if (node.nodeType === 3) {
      const text = node.textContent
      const before = text.slice(0, range.startOffset)
      const m = before.match(/@([^\s@]*)$/)
      if (m) {
        const cut = range.startOffset - m[0].length
        node.textContent = text.slice(0, cut) + text.slice(range.startOffset)
        const r = document.createRange()
        r.setStart(node, cut)
        r.collapse(true)
        sel.removeAllRanges()
        sel.addRange(r)
      }
    }
  }
  insertBboxChip(bbox)
  mentionOpen.value = false
  mentionQuery.value = ''
  syncPromptFromEditor()
  nextTick(autoResizePromptEditor)
}

// chip 降级为普通文字（切到不适用 @ 引用的模型时调用）
const demoteBboxChips = () => {
  const el = promptEditorRef.value
  if (!el) return
  el.querySelectorAll('[data-bbox-slot]').forEach((chip) => {
    chip.parentNode.replaceChild(document.createTextNode(chip.textContent), chip)
  })
  syncPromptFromEditor()
}

// 引用失效态刷新：画布上的框一变就重判每个引用标签
// 编号位上有框 → 正常（并取该框当前配色）；编号位上没有框 → 红色失效态「引用已删除」
// 同一个依据同时管「变红」与「恢复」：撤销把框还原、或新框占用该编号位，标签自动变回正常
const refreshBboxChipState = () => {
  const el = promptEditorRef.value
  if (!el) return
  const stale = []
  el.querySelectorAll('[data-bbox-slot]').forEach((chip) => {
    const slot = Number(chip.dataset.bboxSlot)
    const bbox = bboxList.value.find((b) => b.slot === slot)
    if (bbox) {
      chip.textContent = `框选区域${slot}`
      chip.classList.remove('is-stale')
      chip.style.setProperty('--chip-color', bboxTheme(bboxThemeIndex(bbox)).stroke)
    } else {
      chip.textContent = '引用已删除'
      chip.classList.add('is-stale')
      stale.push(slot)
    }
  })
  staleRefSlots.value = stale
  syncPromptFromEditor()
}

// 清空提示词（含编辑器 DOM）
const clearPromptEditor = () => {
  promptText.value = ''
  promptTokens.value = ''
  promptUsedIds.value = []
  staleRefSlots.value = []
  staleRefDialogOpen.value = false
  mentionOpen.value = false
  if (promptEditorRef.value) promptEditorRef.value.innerHTML = ''
}

// 切到不适用 @ 引用的处理方式或模型时，把已有 chip 降级为普通文字
// 判据用 mentionSupported（只看处理方式与模型）：清除画布、框被顶替都不触发降级，
// 引用标签应保留下来并转入失效态（红标签），而不是被换成一段普通文字
watch(mentionSupported, (on, was) => {
  if (was && !on) nextTick(demoteBboxChips)
})

// 画布上的框一变（落框 / 顶替 / 撤销 / 重做 / 清除），重判所有引用的有效性
watch(() => bboxList.value, () => nextTick(refreshBboxChipState), { deep: true })

// ===== 框选渲染配置 =====
// 白底衬 + 彩色实线：任何图片底色下都可见，颜色按编号位取（4 套循环），编号牌只写编号数字
const bboxBaseConfig = (bbox, i) => ({
  x: bbox.x, y: bbox.y,
  width: bbox.width, height: bbox.height,
  stroke: '#ffffff', strokeWidth: 4 / scale.value,
  fill: bboxTheme(i).soft,
  listening: false,
})
const bboxStrokeConfig = (bbox, i) => ({
  x: bbox.x, y: bbox.y,
  width: bbox.width, height: bbox.height,
  stroke: bboxTheme(i).stroke, strokeWidth: 2 / scale.value,
  listening: false,
})
// 编号牌只写编号数字（不写「框选区域」四字），牌宽随位数自适应：一位数 22px、两位数 30px
const bboxTagWidth = (bbox) => (14 + String((bbox && bbox.slot) || 1).length * 8) / scale.value
const bboxTagBgConfig = (bbox, i) => ({
  x: bbox.x, y: bbox.y - 22 / scale.value,
  width: bboxTagWidth(bbox), height: 18 / scale.value,
  fill: bboxTheme(i).stroke,
  cornerRadius: 4 / scale.value,
  listening: false,
})
const bboxTagTextConfig = (bbox) => ({
  x: bbox.x, y: bbox.y - 22 / scale.value,
  width: bboxTagWidth(bbox), height: 18 / scale.value,
  text: String(bbox.slot),
  fontSize: 11 / scale.value,
  fontFamily: 'system-ui, sans-serif',
  fill: '#ffffff',
  align: 'center',
  verticalAlign: 'middle',
  listening: false,
})

const currentEditingImage = computed(() => {
  return currentEditingIndex.value !== null ? images.value[currentEditingIndex.value] : null
})

// 当前画布会话是否服务于「图层拆分 · 框选拆分」（复用重绘画布的框选模式）
const isLayerBboxEditing = computed(() => activeTool.value === 'layer' && currentEditingIndex.value !== null)

// 是否存在涂抹内容（涂抹：有画笔线条；框选：有框选结果）
const hasInputContent = computed(() => {
  if (inpaintMode.value === 'mask') return currentLines.value.length > 0
  if (inpaintMode.value === 'bbox') return bboxList.value.length > 0
  return false
})

// 是否可提交重绘：涂抹/框选内容 + 提示词非空
// 依据：GPT 系 prompt 是 mask 重绘的必需输入（官方：masking is entirely prompt-based）；
//   Seedream / Wan 官方示例亦恒为「选区坐标 + 编辑指令」成对出现，只给选区模型不知道要改成什么
// 追加（Seedream 框选）：坐标靠 prompt 里的 <bbox> 标记传递，必须引用框选区域才能定位
//   —— Wan 2.7 不适用（坐标走独立 bbox_list 字段）
const canSubmitInpaint = computed(() => {
  if (!hasInputContent.value) return false
  // 图层拆分 · 框选：坐标靠提示词里的 <bbox> 定位，文字可留空，但必须引用框
  if (isLayerBboxEditing.value) return promptUsedIds.value.length > 0
  if (promptText.value.trim().length === 0) return false
  if (mentionEnabled.value) return promptUsedIds.value.length > 0
  return true
})

// AI 生成参数（前端提交给 AI 的数据结构）
const aiParams = computed(() => {
  if (!currentEditingImage.value) return {}
  return {
    originalImage: currentEditingImage.value.src,
    maskImage: maskImageObj.value ? maskCanvas.value?.toDataURL('image/png') : null,
    prompt: promptText.value || undefined,
    model: selectedModel.value,
    width: currentEditingImage.value.originalWidth,
    height: currentEditingImage.value.originalHeight,
    maskLines: currentLines.value.map(line => ({
      tool: line.tool,
      strokeWidth: line.strokeWidth,
      points: line.points,
      closed: line.closed || false
    }))
  }
})

const stageConfig = computed(() => ({
  width: stageWidth.value,
  height: stageHeight.value
}))

const groupConfig = computed(() => ({
  x: groupX.value,
  y: groupY.value,
  scaleX: scale.value,
  scaleY: scale.value
}))

// 画布上的图片节点用「原图尺寸」渲染，显示大小由 Group 的 scale 自适应承担
// 目的：Group 局部坐标 == 原图像素坐标 ⇒ 涂抹 / 框选 / mask / bbox 全部零换算
const imageConfig = computed(() => {
  if (!currentEditingImage.value || !currentImageObj.value) return {}
  return {
    x: 0,
    y: 0,
    width: currentEditingImage.value.originalWidth,
    height: currentEditingImage.value.originalHeight,
    image: currentImageObj.value
  }
})

const maskDisplayConfig = computed(() => {
  if (!maskImageObj.value || !currentEditingImage.value) return {}
  return {
    x: 0,
    y: 0,
    width: currentEditingImage.value.originalWidth,
    height: currentEditingImage.value.originalHeight,
    image: maskImageObj.value,
    opacity: maskVisible.value ? maskOpacity.value : 0
  }
})

// ===== 视图缩放范围（随当前图自适应）=====
// 图片按原图尺寸渲染、初始缩放取「适应容器」，故下限不能写死
// （例：4000px 宽的图放进 800px 容器，适应比例约 0.2，写死 0.25 会看不到全图）
const MAX_SCALE = 3
const fitScale = computed(() => {
  const img = currentEditingImage.value
  if (!img || !stageWidth.value || !stageHeight.value) return 1
  return Math.min(stageWidth.value / img.originalWidth, stageHeight.value / img.originalHeight, 1)
})
const minScale = computed(() => Math.max(0.02, fitScale.value * 0.5))

// 框选矩形（拖拽中）的黑色底衬：稍粗一层垫在白虚线下方，保证浅底也能看清
const selectionRectOuter = computed(() => {
  if (!selectionRect.value) return {}
  return {
    x: selectionRect.value.x,
    y: selectionRect.value.y,
    width: selectionRect.value.width,
    height: selectionRect.value.height,
    stroke: '#000000',
    strokeWidth: 4 / scale.value,
    fill: 'rgba(255, 100, 68, 0.15)',
    listening: false,
  }
})

// 笔头光标：反色混合（globalCompositeOperation: 'difference'）
// 原理：白色与底色做差值，白底→显黑、黑底→显白、绿底→显品红，任何底色下都是高对比
// 这是 Photoshop / Photopea 光标可见性的同一思路；Konva 的 Node 层支持该混合模式
// 注意：光标必须与图片处于同一个 Layer（当前满足），才能与底图正确做差值
const CURSOR_STROKE = 2 // 描边宽度，屏幕像素

// 光标在 Layer 层（不在 Group 内）⇒ 不受 scale 影响，半径即屏幕像素，与笔迹视觉粗细保持一致
const cursorRadius = computed(() => brushSize.value / 2)

const cursorConfig = computed(() => {
  const isEraser = tool.value === 'eraser'
  return {
    x: cursorX.value,
    y: cursorY.value,
    radius: Math.max(0, cursorRadius.value),
    stroke: isEraser ? '#ff6666' : '#ffffff',
    strokeWidth: CURSOR_STROKE,
    fillEnabled: false,
    globalCompositeOperation: 'difference',
    listening: false,
  }
})

const currentOutpaintingImage = computed(() => {
  return outpaintingIndex.value !== null ? images.value[outpaintingIndex.value] : null
})

const expandedWidth = computed(() => {
  if (!currentOutpaintingImage.value) return 0
  return currentOutpaintingImage.value.originalWidth + expandLeft.value + expandRight.value
})

const expandedHeight = computed(() => {
  if (!currentOutpaintingImage.value) return 0
  return currentOutpaintingImage.value.originalHeight + expandTop.value + expandBottom.value
})

const outpaintingStageConfig = computed(() => ({
  width: outpaintingStageWidth.value,
  height: outpaintingStageHeight.value
}))

const outpaintingGroupConfig = computed(() => ({
  x: outpaintingGroupX.value,
  y: outpaintingGroupY.value,
  scaleX: outpaintingScale.value,
  scaleY: outpaintingScale.value
}))

const outpaintingImageConfig = computed(() => {
  if (!currentOutpaintingImage.value || !outpaintingImageObj.value) return {}
  return {
    x: expandLeft.value,
    y: expandTop.value,
    width: currentOutpaintingImage.value.originalWidth,
    height: currentOutpaintingImage.value.originalHeight,
    image: outpaintingImageObj.value
  }
})

const outpaintingExpansionRects = computed(() => {
  if (!currentOutpaintingImage.value) return []
  const iw = currentOutpaintingImage.value.originalWidth
  const ih = currentOutpaintingImage.value.originalHeight
  const ew = expandedWidth.value
  const eh = expandedHeight.value
  const fill = 'rgba(0, 255, 136, 0.12)'
  return [
    { x: 0, y: 0, width: ew, height: expandTop.value, fill },
    { x: 0, y: expandTop.value + ih, width: ew, height: expandBottom.value, fill },
    { x: 0, y: expandTop.value, width: expandLeft.value, height: ih, fill },
    { x: expandLeft.value + iw, y: expandTop.value, width: expandRight.value, height: ih, fill },
  ]
})

const outpaintingImageBoundaryConfig = computed(() => {
  if (!currentOutpaintingImage.value) return { visible: false }
  return {
    x: expandLeft.value,
    y: expandTop.value,
    width: currentOutpaintingImage.value.originalWidth,
    height: currentOutpaintingImage.value.originalHeight,
    stroke: '#00ff88',
    strokeWidth: 2,
    dash: [8, 6],
    fill: 'transparent'
  }
})

const outpaintingOuterBoundaryConfig = computed(() => ({
  x: 0,
  y: 0,
  width: expandedWidth.value,
  height: expandedHeight.value,
  stroke: '#00ff88',
  strokeWidth: 2,
  dash: [4, 4],
  fill: 'transparent'
}))

// ===== 扩图量上限（按当前模型动态取，官方口径）=====
// 火山 智能扩图：单方向扩展比例 ∈ [0, 0.4]，比例相对「原图短边」计算
//   https://www.volcengine.com/docs/6448/2484302
// GPT Image 2 / 2.5：不接收方向/比例参数，只受最终尺寸约束 —— 单边 ≤3840px、总像素 655,360~8,294,400、边长 16 的倍数、宽高比 1:3~3:1
const GPT_MAX_SIDE = 3840
const GPT_MIN_PIXELS = 655360
const GPT_MAX_PIXELS = 8294400
const GPT_SIZE_STEP = 16
const GPT_RATIO_MAX = 3
const EXPAND_LIMIT_KIND = {
  'volcengine-expand-image-canvas': 'perSideRatio',
  'gpt-image-2': 'outputSize',
  'gpt-image-2.5-flare': 'outputSize',
  'gpt-image-2.5-sunburst': 'outputSize'
}

const expandLimit = computed(() => {
  const img = currentOutpaintingImage.value
  if (!img) return { kind: '', perSide: { top: 0, bottom: 0, left: 0, right: 0 }, note: '' }
  const iw = img.originalWidth
  const ih = img.originalHeight
  const kind = EXPAND_LIMIT_KIND[outpaintingSelectedModel.value] || 'perSideRatio'

  if (kind === 'perSideRatio') {
    const max = Math.floor(Math.min(iw, ih) * 0.4)
    return {
      kind,
      perSide: { top: max, bottom: max, left: max, right: max },
      note: `单方向扩展比例 [0, 0.4]、按原图短边折算（≤ ${max} px）；更大范围需分多次渐进扩展`
    }
  }

  return {
    kind: 'outputSize',
    perSide: { top: GPT_MAX_SIDE - ih, bottom: GPT_MAX_SIDE - ih, left: GPT_MAX_SIDE - iw, right: GPT_MAX_SIDE - iw },
    output: {
      side: GPT_MAX_SIDE,
      step: GPT_SIZE_STEP,
      ratioMax: GPT_RATIO_MAX,
      pixels: { min: GPT_MIN_PIXELS, max: GPT_MAX_PIXELS }
    },
    note: `输出尺寸约束：单边 ≤ ${fmtNum(GPT_MAX_SIDE)} px、总像素 ${fmtNum(GPT_MIN_PIXELS)}~${fmtNum(GPT_MAX_PIXELS)}、边长为 ${GPT_SIZE_STEP} 的倍数、宽高比 1:${GPT_RATIO_MAX}~${GPT_RATIO_MAX}:1`
  }
})

// 火山单方向上限的提示对象词：四方向同值（官方按原图短边折算），故不分方位 —— 与常显规则行的「单方向」同词；
// 「单方向」不可省：只说「扩展量」会被读成四方向合计
const EXPAND_OBJ = '单方向扩展量'

// 越界校验（纯函数）：只判断、不修改用户输入。超出当前模型官方上限时按提示文案模板给出原因
const checkExpandViolation = (top, bottom, left, right) => {
  const lim = expandLimit.value
  const img = currentOutpaintingImage.value
  if (!img || !lim.kind) return ''

  const num = (v) => Math.round(Number(v) || 0)
  const vals = { top: num(top), bottom: num(bottom), left: num(left), right: num(right) }
  const dirs = ['top', 'bottom', 'left', 'right']

  // 火山：单方向扩展量上限（相对原图短边，四方向同值）
  if (lim.kind === 'perSideRatio') {
    for (const k of dirs) {
      const max = Math.max(0, Math.floor(lim.perSide[k]))
      if (vals[k] > max) return hintOver(EXPAND_OBJ, px(max))
    }
  }

  // GPT 系：不接收方向/比例参数，约束落在「扩展后的输出尺寸」上 ——
  // 输入框是方向、被限制的却是画布宽高，故对象词带「扩展后的」前缀，与上传位讲原图固有宽高的「宽度 / 高度」区分开
  if (lim.kind === 'outputSize') {
    const o = lim.output
    const ew = img.originalWidth + vals.left + vals.right
    const eh = img.originalHeight + vals.top + vals.bottom
    if (ew > o.side) return hintOver('扩展后的宽度', px(o.side))
    if (eh > o.side) return hintOver('扩展后的高度', px(o.side))
    if (ew % o.step !== 0) return hintStep('扩展后的宽度', o.step)
    if (eh % o.step !== 0) return hintStep('扩展后的高度', o.step)
    if (ew * eh > o.pixels.max) return hintOver('扩展后的总像素', px(o.pixels.max))
    if (ew * eh < o.pixels.min) return hintUnder('扩展后的总像素', px(o.pixels.min))
    const r = ew / eh
    if (r > o.ratioMax) return hintOver('扩展后的宽高比', fmtRatioText(o.ratioMax))
    if (r < 1 / o.ratioMax) return hintUnder('扩展后的宽高比', fmtRatioText(1 / o.ratioMax))
  }

  return ''
}

// 当前取值的越界原因（'' = 合法）
const expandViolation = computed(() => checkExpandViolation(expandTop.value, expandBottom.value, expandLeft.value, expandRight.value))

// 比例档位换算：百分比 × 原图短边，四个方向取同一像素值
const expandValueOfPct = (pct) => {
  const img = currentOutpaintingImage.value
  if (!img) return 0
  const base = Math.min(img.originalWidth, img.originalHeight)
  return Math.round(base * pct / 100)
}

// 档位不做裁剪：全部档位始终展示，是否越界由「上限提示」给出原因并禁止生成
// （原先按模型试算裁剪，会导致 GPT 系下因 16 倍数约束整栏只剩 0%）

// 四方向是否全为 0（没设扩展量 = 没有扩图动作）
const expandRangeIsEmpty = computed(() =>
  !Number(expandTop.value) && !Number(expandBottom.value) && !Number(expandLeft.value) && !Number(expandRight.value)
)

// 当前选中的档位
// 0% 档特殊：它表示「不扩展」，所以四方向全为 0 时恒为选中态（进入扩图、切模型后清零、手动清 0 都如此）
// 其余档位按点击判定：点击后高亮，手动改动任一方向即清除
const activeExpandPreset = computed(() => (expandRangeIsEmpty.value ? 0 : expandPercent.value))

// 是否可生成扩图：有图 + 各方向取值都在当前模型上限内 + 四方向不全是 0
const canSubmitOutpaint = computed(() =>
  !!currentOutpaintingImage.value && !expandViolation.value && !expandRangeIsEmpty.value
)

// 扩图数值变化：手动改动任一方向即清除档位高亮；开启锁定时同步其余三边
// （不做自动钳制，越界交由校验拦截生成）
let suppressPresetClear = false
watch([expandTop, expandBottom, expandLeft, expandRight], ([t, b, l, r], [ot, ob, ol, or]) => {
  if (suppressPresetClear) return
  expandPercent.value = null
  if (!lockExpand.value) return
  if (t !== ot) { expandBottom.value = expandTop.value; expandLeft.value = expandTop.value; expandRight.value = expandTop.value }
  else if (b !== ob) { expandTop.value = expandBottom.value; expandLeft.value = expandBottom.value; expandRight.value = expandBottom.value }
  else if (l !== ol) { expandTop.value = expandLeft.value; expandBottom.value = expandLeft.value; expandRight.value = expandLeft.value }
  else if (r !== or) { expandTop.value = expandRight.value; expandBottom.value = expandRight.value; expandLeft.value = expandRight.value }
})

// 扩图尺寸变化时重新计算舞台适配
watch([expandedWidth, expandedHeight, outpaintingStageWidth, outpaintingStageHeight], () => {
  nextTick(() => calcOutpaintingFit())
})

// 生成状态（预留，Apifox 测试通过后对接 API 时启用）
// const isGenerating = ref(false)
// const generationProgress = ref(0)
// const generationTaskId = ref(null)
// let pollingTimer = null

// catalog_row_id 查找：从 modelOptions 中匹配 api_model，取 pre-built catalogRowId
const getCatalogRowId = (model) => {
  const found = modelOptions.value.find(m => m.value === model)
  return found?.catalogRowId || `${model}__image_to_image__NeoriginApi`
}

// ===== 蒙版出图（涂抹痕迹 → 提交给模型的 mask）=====
// 关键：画布上的涂抹颜色只是给用户看的显示层，不参与数据。
// 「哪些像素被涂过」一律按 alpha 通道判定 —— 画笔写入不透明色、橡皮擦走 destination-out，
// 两者都只作用在 alpha 上 ⇒ 换任何颜色（含自定义取色）都不影响蒙版结果。
const MASK_ALPHA_THRESHOLD = 10

// 蒙版极性按模型官方口径二选一：
// - GPT 系（gpt-image-2 / 2.5 Flare / 2.5 Sunburst）：mask 须 PNG 且带 alpha，alpha = 0 处为编辑区
//   https://developers.openai.com/api/reference/resources/images/methods/edit
// - Z-Image Turbo（fal）：黑白图，白色 = 待改区、黑色 = 保留区，与 GPT 系极性相反
//   官方正文未说明极性；依据是官方示例素材 —— 示例蒙版为黑底白色区域，对应输出示例中该区域被重绘、其余保持原样
//   https://fal.ai/docs/model-api-reference/image-generation-api/z-image-turbo-inpaint
const isGptMaskModel = (model) => typeof model === 'string' && model.startsWith('gpt-image-2')

// 逐像素写蒙版：painted = 该像素属于待改区
// GPT 系 → 待改区 alpha = 0、其余不透明（RGB 丢弃）；其余 → 白 = 待改区、黑 = 保留区，全不透明
const fillMaskPixels = (out, src, gpt) => {
  for (let i = 0; i < out.length; i += 4) {
    const painted = src[i + 3] > MASK_ALPHA_THRESHOLD
    if (gpt) {
      out[i] = 0; out[i + 1] = 0; out[i + 2] = 0
      out[i + 3] = painted ? 0 : 255
    } else {
      const v = painted ? 255 : 0
      out[i] = v; out[i + 1] = v; out[i + 2] = v; out[i + 3] = 255
    }
  }
}

// 局部重绘：把离屏涂抹画布转成当前模型要求的蒙版图（PNG dataURL），尺寸 = 原图尺寸
const buildInpaintMaskDataUrl = (model) => {
  const src = maskCanvas.value
  if (!src || !src.width || !src.height) return null
  const w = src.width
  const h = src.height
  const srcData = src.getContext('2d').getImageData(0, 0, w, h).data

  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const ctx = c.getContext('2d')
  const imgData = ctx.createImageData(w, h)
  fillMaskPixels(imgData.data, srcData, isGptMaskModel(model))
  ctx.putImageData(imgData, 0, 0)
  return c.toDataURL('image/png')
}

// 扩图（仅 GPT 系）：画布撑到扩后尺寸、原图居中，四个扩展区为待生成区（alpha = 0）
const buildOutpaintMaskDataUrl = (w, h, el, et, iw, ih) => {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const ctx = c.getContext('2d')
  ctx.fillStyle = 'rgba(0,0,0,1)'
  ctx.fillRect(0, 0, w, h)
  ctx.clearRect(0, 0, w, et)
  ctx.clearRect(0, et + ih, w, h - ih - et)
  ctx.clearRect(0, et, el, ih)
  ctx.clearRect(el + iw, et, w - iw - el, ih)
  return c.toDataURL('image/png')
}

// 构建局部重绘请求体（原型占位：字段名固定，实际传参由技术照官网文档处理）
const buildInpaintingParams = () => {
  if (!currentEditingImage.value) return null
  const img = currentEditingImage.value
  const imageDataUrl = img.src
  const sizeStr = `${img.originalWidth}*${img.originalHeight}`

  const base = {
    action: 'inpaint',
    catalog_row_id: getCatalogRowId(selectedModel.value),
    model: selectedModel.value,
    n: 1,
    // Seedream：提交带 <bbox> 标记的文本（坐标即定位本身）；其余模型：纯文本（定位走 mask / bbox_list 字段）
    prompt: (isSeedreamModel.value ? promptTokens.value : promptText.value) || '',
    seed: 2147483647,
    size: sizeStr,
    watermark: true,
  }

  if (inpaintMode.value === 'mask') {
    // 蒙版按当前模型极性产出（GPT 系 = 涂抹区透明；Z-Image = 涂抹区白底黑图）
    const mask = buildInpaintMaskDataUrl(selectedModel.value)
    if (!mask) return null
    // 字段名随模型：fal（Z-Image Turbo）官方用 image_url / mask_image_url，与 GPT 系不通用
    if (!isGptMaskModel(selectedModel.value)) {
      return { ...base, image_url: imageDataUrl, mask_image_url: mask }
    }
    return { ...base, image: imageDataUrl, mask }
  }

  if (inpaintMode.value === 'bbox') {
    const bboxes = bboxList.value.map(b => [b.x, b.y, b.x + b.width, b.y + b.height])
    return { ...base, image: imageDataUrl, bbox_list: bboxes.length ? [bboxes] : [] }
  }

  return base
}

const openInpaintingTest = () => {
  const params = buildInpaintingParams()
  if (!params) { alert('缺少数据'); return }
  testPanelMode.value = 'inpainting'
  testRequestBody.value = params
  testResponse.value = null
  testError.value = null
  testPanelOpen.value = true
}

// 初始化离屏 mask canvas
const initMaskCanvas = (width, height) => {
  const canvas = window.document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  maskCanvas.value = canvas
  maskCtx.value = canvas.getContext('2d')
}

// 重绘整个 mask canvas（根据所有已提交的线条）
const redrawMaskCanvas = () => {
  const ctx = maskCtx.value
  const canvas = maskCanvas.value
  if (!ctx || !canvas) return

  ctx.clearRect(0, 0, canvas.width, canvas.height)

  currentLines.value.forEach(line => {
    if (!line.points || line.points.length < 2) return

    ctx.save()
    if (line.tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out'
      ctx.strokeStyle = 'rgba(0, 0, 0, 1)'
    } else {
      ctx.globalCompositeOperation = 'source-over'
      ctx.strokeStyle = maskColorValue.value
    }
    ctx.lineWidth = line.strokeWidth
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'

    if (line.closed) {
      if (line.tool === 'eraser') {
        ctx.fillStyle = 'rgba(0, 0, 0, 1)'
      } else {
        ctx.fillStyle = maskColorValue.value
      }
      ctx.beginPath()
      ctx.moveTo(line.points[0], line.points[1])
      for (let i = 2; i < line.points.length; i += 2) {
        ctx.lineTo(line.points[i], line.points[i + 1])
      }
      ctx.closePath()
      ctx.fill()
    } else {
      ctx.beginPath()
      ctx.moveTo(line.points[0], line.points[1])
      for (let i = 2; i < line.points.length; i += 2) {
        ctx.lineTo(line.points[i], line.points[i + 1])
      }
      ctx.stroke()
    }

    ctx.restore()
  })

  updateMaskImageObj()
}

// 换色 → 已有涂抹痕迹立即整体变色（重绘离屏画布，显示与提交数据同步刷新）
// 颜色是显示层属性：线条本身不存颜色，重绘时统一取当前色，故只需重画一次
watch(maskColor, () => {
  if (maskCanvas.value) redrawMaskCanvas()
})

// 显示用降采样 canvas：长边超过 MASK_DISPLAY_MAX 时先缩小再转图
// 原因：mask 数据必须按原图尺寸（坐标不换算），但每帧对大图做 PNG 编码会卡死；
// 显示层降采样只影响清晰度（纯色块无感），不影响提交数据
const MASK_DISPLAY_MAX = 1600
let maskDisplayCanvas = null

const buildMaskDisplayCanvas = () => {
  const c = maskCanvas.value
  if (!c || !c.width || !c.height) return null
  const ratio = Math.min(1, MASK_DISPLAY_MAX / Math.max(c.width, c.height))
  const w = Math.max(1, Math.round(c.width * ratio))
  const h = Math.max(1, Math.round(c.height * ratio))
  if (!maskDisplayCanvas || maskDisplayCanvas.width !== w || maskDisplayCanvas.height !== h) {
    maskDisplayCanvas = window.document.createElement('canvas')
    maskDisplayCanvas.width = w
    maskDisplayCanvas.height = h
  }
  const dctx = maskDisplayCanvas.getContext('2d')
  dctx.clearRect(0, 0, w, h)
  dctx.drawImage(c, 0, 0, w, h)
  return maskDisplayCanvas
}

// 把离屏 canvas 转成 Konva 可用的 Image 对象（走降采样后的画布）
const updateMaskImageObj = () => {
  const c = buildMaskDisplayCanvas()
  if (!c) return
  const img = new window.Image()
  maskImageLoading.value = true
  img.onload = () => {
    maskImageObj.value = img
    maskImageLoading.value = false
  }
  img.src = c.toDataURL()
}

// 检查坐标是否在图片区域内
// 局部坐标即原图像素坐标，故边界用原图尺寸判断
const isInsideImage = (localX, localY) => {
  if (!currentEditingImage.value) return false
  const img = currentEditingImage.value
  return localX >= 0 && localX <= img.originalWidth && localY >= 0 && localY <= img.originalHeight
}

const getGroupLocalPos = () => {
  const stage = stageRef.value
  const group = mainGroupRef.value
  if (!stage || !group) return { x: 0, y: 0 }

  const stageNode = stage.getNode()
  const groupNode = group.getNode()
  if (!stageNode || !groupNode) return { x: 0, y: 0 }

  const pointer = stageNode.getPointerPosition()
  if (!pointer) return { x: 0, y: 0 }

  const transform = groupNode.getAbsoluteTransform().copy().invert()
  return transform.point(pointer)
}

const setTool = (newTool) => {
  if (isDrawing.value) {
    isDrawing.value = false
    tempLine.value = null
    currentLine.value = []
  }

  tool.value = newTool
  const stage = stageRef.value
  if (stage) {
    const stageNode = stage.getNode()
    if (stageNode) {
      const container = stageNode.container()
      if (container) {
        if (newTool === 'select') {
          container.style.cursor = 'crosshair'
        } else if (newTool === 'move') {
          container.style.cursor = 'grab'
        } else {
          container.style.cursor = 'none'
        }
      }
    }
  }
}

const handleMouseDown = (e) => {
  if (!currentEditingImage.value) return

  const pos = getGroupLocalPos()

  if (tool.value === 'brush' || tool.value === 'eraser') {
    if (!maskVisible.value) return // 查看原图时禁止涂抹/擦除
    if (!isInsideImage(pos.x, pos.y)) return
    isDrawing.value = true
    strokeCommitted.value = false
    currentLine.value = [{ x: pos.x, y: pos.y }]
  } else if (tool.value === 'move') {
    const stage = stageRef.value
    if (stage) {
      const stageNode = stage.getNode()
      if (stageNode) {
        const container = stageNode.container()
        if (container) {
          container.style.cursor = 'grabbing'
        }
        const pointer = stageNode.getPointerPosition()
        if (pointer) {
          isDrawing.value = true
          dragStartPos.value = { x: pointer.x, y: pointer.y }
          dragStartGroupX.value = groupX.value
          dragStartGroupY.value = groupY.value
        }
      }
    }
  } else if (tool.value === 'select') {
    showCursor.value = false
    selectionStart.value = { ...pos }
    isDrawing.value = true
    selectionRect.value = {
      x: pos.x,
      y: pos.y,
      width: 0,
      height: 0,
      stroke: '#ffffff',
      strokeWidth: 2 / scale.value,
      dash: [8 / scale.value, 6 / scale.value],
      listening: false
    }
  }
}

const handleMouseMove = (e) => {
  const stage = stageRef.value
  if (!stage) return

  const stageNode = stage.getNode()
  if (!stageNode) return

  const pointer = stageNode.getPointerPosition()
  if (!pointer) return

  cursorX.value = pointer.x
  cursorY.value = pointer.y

  if (tool.value === 'brush' || tool.value === 'eraser') {
    const localPos = getGroupLocalPos()
    // 查看原图（蒙版隐藏）时不可绘制，也不显示笔头，光标恢复默认
    const canDraw = maskVisible.value && isInsideImage(localPos.x, localPos.y)
    showCursor.value = canDraw
    const container = stageNode.container()
    if (container) {
      container.style.cursor = canDraw ? 'none' : 'default'
    }
  } else {
    showCursor.value = false
  }

  if (!isDrawing.value) return

  const pos = getGroupLocalPos()

  if (tool.value === 'brush' || tool.value === 'eraser') {
    if (isInsideImage(pos.x, pos.y)) {
      currentLine.value.push({ x: pos.x, y: pos.y })
      updateTempLine()
    } else if (currentLine.value.length > 0) {
      // 划出图片：当前笔迹到此中断。图外的点不记录，回到图内时重新起笔，
      // 避免把「出界前最后一个点」与「回到图内第一个点」连成一条直线
      if (currentLine.value.length > 1 && tempLine.value) {
        currentLines.value.push({ ...tempLine.value })
        strokeCommitted.value = true
      }
      currentLine.value = []
      tempLine.value = null
      redrawMaskCanvas()
    }
  } else if (tool.value === 'move') {
    const stage = stageRef.value
    if (stage) {
      const stageNode = stage.getNode()
      if (stageNode) {
        const pointer = stageNode.getPointerPosition()
        if (pointer) {
          groupX.value = dragStartGroupX.value + (pointer.x - dragStartPos.value.x)
          groupY.value = dragStartGroupY.value + (pointer.y - dragStartPos.value.y)
        }
      }
    }
  } else if (tool.value === 'select' && selectionRect.value) {
    selectionRect.value.x = Math.min(pos.x, selectionStart.value.x)
    selectionRect.value.y = Math.min(pos.y, selectionStart.value.y)
    selectionRect.value.width = Math.abs(pos.x - selectionStart.value.x)
    selectionRect.value.height = Math.abs(pos.y - selectionStart.value.y)
  }
}

const handleMouseUp = () => {
  if (!isDrawing.value) return

  isDrawing.value = false

  if (tool.value === 'move') {
    const stage = stageRef.value
    if (stage) {
      const stageNode = stage.getNode()
      if (stageNode) {
        const container = stageNode.container()
        if (container) {
          container.style.cursor = 'grab'
        }
      }
    }
  } else if (tool.value === 'brush' || tool.value === 'eraser') {
    showCursor.value = true
    if (currentLine.value.length > 1 && tempLine.value) {
      currentLines.value.push({ ...tempLine.value })
      strokeCommitted.value = true
    }
    // 出界中断过的笔迹已提前落盘，此处只补记一次历史，保证「按下—抬起」仍算一步
    if (strokeCommitted.value) {
      saveToHistory()
      redrawMaskCanvas()
    }
    strokeCommitted.value = false
    tempLine.value = null
    currentLine.value = []
  } else if (tool.value === 'select') {
    if (inpaintMode.value === 'bbox') {
      // 最小框选尺寸按「屏幕 5px」折算到局部坐标（局部坐标是原图像素，缩放后阈值需随之变化）
      const minLen = 5 / scale.value
      if (selectionRect.value && Math.abs(selectionRect.value.width) >= minLen && Math.abs(selectionRect.value.height) >= minLen) {
        // 框数上限：局部重绘 2（Wan 2.7 bbox_list 上限）；图层拆分·框选拆分 16（对齐官方图层输出上限）
        // 编号位 1..N：有空位就补空位；全占满时移除最早创建的那个框，新框占用它的编号
        const maxSlots = isLayerBboxEditing.value ? LAYER_BBOX_MAX : 2
        const usedSlots = bboxList.value.map((b) => b.slot)
        let slot = 0
        for (let s = 1; s <= maxSlots; s++) {
          if (!usedSlots.includes(s)) { slot = s; break }
        }
        if (!slot) {
          const oldest = bboxList.value.reduce((a, b) => ((b.seq || 0) < (a.seq || 0) ? b : a))
          slot = oldest.slot
          bboxList.value = bboxList.value.filter((b) => b !== oldest)
        }
        // 局部坐标 == 原图绝对像素坐标，直接记录，提交时无需换算
        const imgW = currentEditingImage.value.originalWidth
        const imgH = currentEditingImage.value.originalHeight
        const rx = Math.max(0, Math.min(selectionRect.value.x, selectionRect.value.x + selectionRect.value.width))
        const ry = Math.max(0, Math.min(selectionRect.value.y, selectionRect.value.y + selectionRect.value.height))
        const rw = Math.min(imgW - rx, Math.abs(selectionRect.value.width))
        const rh = Math.min(imgH - ry, Math.abs(selectionRect.value.height))
        bboxSeqCounter += 1
        bboxList.value.push({ x: rx, y: ry, width: rw, height: rh, slot, seq: bboxSeqCounter })
        saveToHistory()
      }
    } else {
      applySelection()
    }
    selectionRect.value = null
  }
}

const handleMouseLeave = () => {
  showCursor.value = false
  if (tool.value === 'brush' || tool.value === 'eraser') {
    const stage = stageRef.value
    if (stage) {
      const stageNode = stage.getNode()
      if (stageNode) {
        const container = stageNode.container()
        if (container) {
          container.style.cursor = 'default'
        }
      }
    }
  }
  if (isDrawing.value) {
    handleMouseUp()
  }
}

const handleWheel = (e) => {
  e.evt.preventDefault()

  const stage = stageRef.value
  const group = mainGroupRef.value
  if (!stage || !group) return

  const stageNode = stage.getNode()
  const groupNode = group.getNode()
  if (!stageNode || !groupNode) return

  const pointer = stageNode.getPointerPosition()
  if (!pointer) return

  const oldScale = scale.value

  const transform = groupNode.getAbsoluteTransform().copy().invert()
  const localPoint = transform.point(pointer)

  const direction = e.evt.deltaY > 0 ? -1 : 1
  const newScale = direction > 0 ? oldScale * 1.1 : oldScale / 1.1
  scale.value = Math.max(minScale.value, Math.min(MAX_SCALE, newScale))

  groupX.value = pointer.x - localPoint.x * scale.value
  groupY.value = pointer.y - localPoint.y * scale.value
}

const updateTempLine = () => {
  if (currentLine.value.length < 2) return

  const points = []
  currentLine.value.forEach(p => {
    points.push(p.x, p.y)
  })

  tempLine.value = {
    points: points,
    // 笔刷数值语义 = 屏幕像素粗细：局部坐标是原图像素，需除以 scale 抵消渲染时的放大
    strokeWidth: brushSize.value / scale.value,
    lineCap: 'round',
    lineJoin: 'round',
    tool: tool.value
  }

  redrawMaskCanvas()
  drawTempLineOnCanvas()
  updateMaskImageObj()
}

const drawTempLineOnCanvas = () => {
  const ctx = maskCtx.value
  const canvas = maskCanvas.value
  if (!ctx || !canvas || !tempLine.value) return
  if (!tempLine.value.points || tempLine.value.points.length < 2) return

  ctx.save()
  if (tempLine.value.tool === 'eraser') {
    ctx.globalCompositeOperation = 'destination-out'
    ctx.strokeStyle = 'rgba(0, 0, 0, 1)'
  } else {
    ctx.globalCompositeOperation = 'source-over'
    ctx.strokeStyle = maskColorValue.value
  }
  ctx.lineWidth = tempLine.value.strokeWidth
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  ctx.beginPath()
  ctx.moveTo(tempLine.value.points[0], tempLine.value.points[1])
  for (let i = 2; i < tempLine.value.points.length; i += 2) {
    ctx.lineTo(tempLine.value.points[i], tempLine.value.points[i + 1])
  }
  ctx.stroke()
  ctx.restore()
}

const applySelection = () => {
  if (!selectionRect.value) return

  const rect = selectionRect.value
  const width = Math.abs(rect.width)
  const height = Math.abs(rect.height)

  if (width < 5 || height < 5) return

  const fillLine = {
    points: [
      rect.x, rect.y,
      rect.x + width, rect.y,
      rect.x + width, rect.y + height,
      rect.x, rect.y + height,
      rect.x, rect.y
    ],
    strokeWidth: 0,
    closed: true,
    tool: 'brush'
  }

  currentLines.value.push(fillLine)
  saveToHistory()
  redrawMaskCanvas()
}

const saveToHistory = () => {
  const state = JSON.stringify({ lines: currentLines.value, bboxes: bboxList.value })

  if (historyIndex.value < currentHistory.value.length - 1) {
    currentHistory.value = currentHistory.value.slice(0, historyIndex.value + 1)
  }

  currentHistory.value.push(state)
  historyIndex.value = currentHistory.value.length - 1

  if (currentHistory.value.length > 50) {
    currentHistory.value.shift()
    historyIndex.value--
  }
}

const undo = () => {
  if (historyIndex.value <= 0) return

  historyIndex.value--
  const state = JSON.parse(currentHistory.value[historyIndex.value])
  currentLines.value = state.lines || []
  bboxList.value = state.bboxes || []
  redrawMaskCanvas()
  if (tool.value === 'eraser' && currentLines.value.length === 0) {
    setTool('brush')
  }
}

const redo = () => {
  if (historyIndex.value >= currentHistory.value.length - 1) return

  historyIndex.value++
  const state = JSON.parse(currentHistory.value[historyIndex.value])
  currentLines.value = state.lines || []
  bboxList.value = state.bboxes || []
  redrawMaskCanvas()
}

const clearCanvas = () => {
  currentLines.value = []
  bboxList.value = []
  tempLine.value = null
  saveToHistory()
  redrawMaskCanvas()
}

const zoomIn = () => {
  const oldScale = scale.value
  scale.value = Math.min(MAX_SCALE, scale.value + 0.25)

  const centerX = stageWidth.value / 2
  const centerY = stageHeight.value / 2

  const localCenterX = (centerX - groupX.value) / oldScale
  const localCenterY = (centerY - groupY.value) / oldScale

  groupX.value = centerX - localCenterX * scale.value
  groupY.value = centerY - localCenterY * scale.value
}

const zoomOut = () => {
  const oldScale = scale.value
  scale.value = Math.max(minScale.value, scale.value - 0.25)

  const centerX = stageWidth.value / 2
  const centerY = stageHeight.value / 2

  const localCenterX = (centerX - groupX.value) / oldScale
  const localCenterY = (centerY - groupY.value) / oldScale

  groupX.value = centerX - localCenterX * scale.value
  groupY.value = centerY - localCenterY * scale.value
}

// 单图上传：选中新文件即替换上传位里的那张（产品限制：只保留一张）
const loadImage = (event) => {
  const files = event.target.files
  if (!files || !files.length) return
  const file = files[0]

  const reader = new FileReader()
  reader.onload = (e) => {
    const img = new window.Image()
    img.onload = () => {
      images.value = [{
        uid: ++imageUidCounter,
        src: e.target.result,
        // 只保留原图尺寸：页面上的显示大小完全交给画布缩放（scale）控制，
        // 图片节点尺寸 = 原图像素 ⇒ 涂抹 / 框选取到的坐标天然就是原图坐标，无需再换算
        originalWidth: img.width,
        originalHeight: img.height,
        name: file.name,
        size: file.size,
        ext: getImageExt(file),
        lines: [],
        invalid: false,
        invalidReason: ''
      }]
      // 上传后立即按当前选中模型校验
      revalidateAll()
    }
    img.src = e.target.result
  }
  reader.readAsDataURL(file)

  event.target.value = ''
}

const deleteImage = (index) => {
  images.value.splice(index, 1)
}

// 图层拆分 · 框选拆分：借重绘画布的框选模式（画框 + @ 引用），产出图层拆分记录
// 处理方式先切到 bbox 让画布进框选模式；退出时在 exitEditing 里还原
let layerSavedInpaintMode = 'mask'
const startLayerBboxEditing = (index) => {
  layerSavedInpaintMode = inpaintMode.value
  inpaintMode.value = 'bbox'
  startEditing(index)
}

const startEditing = (index) => {
  currentEditingIndex.value = index
  currentLines.value = JSON.parse(JSON.stringify(images.value[index].lines || []))
  currentHistory.value = [JSON.stringify({ lines: currentLines.value, bboxes: bboxList.value })]
  historyIndex.value = 0
  bboxList.value = []
  // 模式与模型跟随侧边栏（不再在弹窗内选择/重置）
  tempLine.value = null
  clearPromptEditor()

  const img = new window.Image()
  img.onload = () => {
    currentImageObj.value = img
    setTimeout(() => {
      updateStageSize()
      const im = images.value[index]
      // 初始缩放取「适应容器」比例（小图不放大）：大图自动缩到容器内，不存在显示不全
      let fit = Math.min(stageWidth.value / im.originalWidth, stageHeight.value / im.originalHeight, 1)
      if (!isFinite(fit) || fit <= 0) fit = 1
      scale.value = fit
      groupX.value = Math.max(0, (stageWidth.value - im.originalWidth * fit) / 2)
      groupY.value = Math.max(0, (stageHeight.value - im.originalHeight * fit) / 2)

      // mask 画布直接用原图尺寸 ⇒ 涂抹坐标即原图像素，提交时无需再做整体缩放
      initMaskCanvas(im.originalWidth, im.originalHeight)
      redrawMaskCanvas()

      setTool(tool.value)
    }, 150)
  }
  img.src = images.value[index].src
}

const exitEditing = () => {
  currentEditingIndex.value = null
  currentLines.value = []
  currentHistory.value = []
  historyIndex.value = -1
  bboxList.value = []
  currentImageObj.value = null
  maskImageObj.value = null
  maskCanvas.value = null
  maskCtx.value = null
  tempLine.value = null
  clearPromptEditor()
  // 图层拆分借用了画布的框选模式，退出时把局部重绘的处理方式还原（放在清理之后，避免带着空画布重绘）
  if (activeTool.value === 'layer') inpaintMode.value = layerSavedInpaintMode
}

// 生成本次处理耗时文案（原型：先给固定值占位，实际由后端返回总耗时）
const formatDuration = () => '耗时 10s'

// 根据模型 value 取 label
const getModelLabel = (modelValue, list) => {
  const found = list.value.find(m => m.value === modelValue)
  return found?.label || modelValue
}

// 确认局部重绘：生成一条记录，关闭弹窗
// 生成入口：存在失效引用时先弹提示，确认后仍继续生成（不拦截生成）
const confirmInpaint = () => {
  if (!canSubmitInpaint.value || !currentEditingImage.value) return
  if (staleRefCount.value > 0) {
    staleRefDialogOpen.value = true
    return
  }
  doInpaint()
}

const onStaleRefConfirm = () => {
  staleRefDialogOpen.value = false
  doInpaint()
}

const onStaleRefCancel = () => {
  staleRefDialogOpen.value = false
}

const doInpaint = () => {
  if (!currentEditingImage.value) return
  const img = currentEditingImage.value
  if (isLayerBboxEditing.value) {
    // 图层拆分 · 框选：底图 + 每个框各一个图层；提示词取带 <bbox> 的提交文本
    const pixelBoxes = bboxList.value
      .slice()
      .sort((a, b) => (a.slot || 0) - (b.slot || 0))
      .map(b => [b.x, b.y, b.x + b.width, b.y + b.height])
    buildLayerRecord({ img, pixelBoxes, prompt: promptTokens.value })
    exitEditing()
    return
  }
  // 合成 mask 后的结果图（原型：直接用原图占位，实际结果由后端返回）
  const resultImage = img.src
  records.value.unshift({
    id: ++recordIdCounter,
    category: '素材处理',
    toolLabel: '局部重绘',
    tool: 'inpaint',
    model: getModelLabel(selectedModel.value, modelOptions),
    size: `${img.originalWidth} × ${img.originalHeight}`,
    duration: formatDuration(),
    original: img.src,
    prompt: promptText.value || '',
    results: [resultImage],
  })
  exitEditing()
}

// 图层拆分记录的组装：底图 + 各图层（官方无部分成功，记录只有成功 / 失败两态）
// 原型：真实图层图由后端返回；这里按 bounding_box 从原图裁出该区域、输出 PNG，
// 让记录里的图层接近官方产出的形态（图层恒为 PNG，底图格式随 output_format）
const cropToPngDataUrl = (el, sx, sy, sw, sh) => {
  const canvas = document.createElement('canvas')
  canvas.width = sw
  canvas.height = sh
  canvas.getContext('2d').drawImage(el, sx, sy, sw, sh, 0, 0, sw, sh)
  return canvas.toDataURL('image/png')
}

const buildLayerRecord = ({ img, pixelBoxes, prompt }) => {
  const el = new window.Image()
  el.onload = () => {
    const layers = [{
      zIndex: 0,
      name: '底图',
      // bounding_box 两套坐标：归一化 0~1000 与绝对像素 [left, top, right, bottom]
      bboxNorm: [0, 0, 1000, 1000],
      bboxAbsolute: [0, 0, el.width, el.height],
      bboxText: `0, 0, ${el.width}, ${el.height}`,
      src: img.src,
    }]
    pixelBoxes.forEach(([left, top, right, bottom], i) => {
      const width = Math.max(1, right - left)
      const height = Math.max(1, bottom - top)
      layers.push({
        zIndex: i + 1,
        name: `图层 ${i + 1}`,
        bboxNorm: [
          Math.round(left / el.width * 1000),
          Math.round(top / el.height * 1000),
          Math.round(right / el.width * 1000),
          Math.round(bottom / el.height * 1000),
        ],
        bboxAbsolute: [left, top, right, bottom],
        bboxText: `${left}, ${top}, ${right}, ${bottom}`,
        src: cropToPngDataUrl(el, left, top, width, height),
      })
    })
    records.value.unshift({
      id: ++recordIdCounter,
      category: '素材处理',
      toolLabel: '图层拆分',
      tool: 'layer',
      model: getModelLabel(selectedModel.value, layerModelOptions),
      size: layerSize.value === 'auto' ? '自动' : layerSize.value,
      duration: formatDuration(),
      original: img.src,
      prompt: prompt || '',
      layers,
    })
  }
  el.src = img.src
}

// 自动拆分：不画框，直接产出（原型固定 3 个占位图层，真实图层由后端返回）
const runLayerDecompose = (index) => {
  const img = images.value[index]
  if (!img) return
  const pixelBoxes = LAYER_MOCK_BOXES.map(([x1, y1, x2, y2]) => ([
    Math.round(x1 / 1000 * img.originalWidth),
    Math.round(y1 / 1000 * img.originalHeight),
    Math.round(x2 / 1000 * img.originalWidth),
    Math.round(y2 / 1000 * img.originalHeight),
  ]))
  buildLayerRecord({ img, pixelBoxes, prompt: layerPrompt.value })
}

// 确认扩图：生成一条记录，关闭弹窗
const confirmOutpaint = () => {
  if (!canSubmitOutpaint.value || !currentOutpaintingImage.value || !outpaintingImageObj.value) return
  const oi = currentOutpaintingImage.value
  const resultImage = oi.src
  records.value.unshift({
    id: ++recordIdCounter,
    category: '素材处理',
    toolLabel: '扩图',
    tool: 'outpaint',
    model: getModelLabel(outpaintingSelectedModel.value, outpaintingModelOptions),
    size: `${expandedWidth.value} × ${expandedHeight.value}`,
    duration: formatDuration(),
    original: oi.src,
    // 火山智能扩图官方接口无 prompt 参数：该模型下记录按「未填写提示词」展示
    prompt: outpaintingPromptSupported.value ? outpaintingPrompt.value || '' : '',
    results: [resultImage],
  })
  exitOutpainting()
}

const updateStageSize = () => {
  const canvasArea = canvasAreaRef.value
  if (canvasArea) {
    stageWidth.value = canvasArea.clientWidth
    stageHeight.value = canvasArea.clientHeight
  }
}

let resizeObserver = null

const handleKeyDown = (e) => {
  if (e.key === 'Escape' && currentEditingImage.value) {
    exitEditing()
  }
}

// ===== 扩图方法 =====
const startOutpainting = (index) => {
  outpaintingIndex.value = index
  suppressPresetClear = true
  expandTop.value = 0
  expandBottom.value = 0
  expandLeft.value = 0
  expandRight.value = 0
  expandPercent.value = null
  nextTick(() => { suppressPresetClear = false })
  lockExpand.value = true
  outpaintingPrompt.value = ''
  // 扩图模型跟随侧边栏（不再在弹窗内选择/重置）

  const img = new window.Image()
  img.onload = () => {
    outpaintingImageObj.value = img
    nextTick(() => {
      updateOutpaintingStageSize()
      calcOutpaintingFit()
      autoResizeOutpaintingPrompt()
    })
  }
  img.src = images.value[index].src
}

const exitOutpainting = () => {
  outpaintingIndex.value = null
  outpaintingImageObj.value = null
  outpaintingPrompt.value = ''
}

// 点档位：四个方向同步为该档换算值，该档高亮（自定义输入框随之联动）
const setExpandPercent = (pct) => {
  if (!currentOutpaintingImage.value) return
  const val = expandValueOfPct(pct)
  suppressPresetClear = true
  expandTop.value = val
  expandBottom.value = val
  expandLeft.value = val
  expandRight.value = val
  expandPercent.value = pct
  nextTick(() => { suppressPresetClear = false })
}

const updateOutpaintingStageSize = () => {
  const area = outpaintingCanvasAreaRef.value
  if (area) {
    outpaintingStageWidth.value = area.clientWidth
    outpaintingStageHeight.value = area.clientHeight
  }
}

const calcOutpaintingFit = () => {
  if (!currentOutpaintingImage.value) return
  const ew = expandedWidth.value
  const eh = expandedHeight.value
  const sw = outpaintingStageWidth.value
  const sh = outpaintingStageHeight.value
  if (ew === 0 || eh === 0 || sw === 0 || sh === 0) return
  const padding = 40
  const s = Math.min((sw - padding) / ew, (sh - padding) / eh, 1)
  outpaintingScale.value = s
  outpaintingGroupX.value = (sw - ew * s) / 2
  outpaintingGroupY.value = (sh - eh * s) / 2
}

const handleOutpaintingWheel = (e) => {
  e.evt.preventDefault()
  const stage = outpaintingStageRef.value
  if (!stage) return
  const stageNode = stage.getNode()
  if (!stageNode) return
  const pointer = stageNode.getPointerPosition()
  if (!pointer) return
  const oldScale = outpaintingScale.value
  const direction = e.evt.deltaY > 0 ? -1 : 1
  const newScale = direction > 0 ? oldScale * 1.1 : oldScale / 1.1
  outpaintingScale.value = Math.max(0.1, Math.min(3, newScale))
  const ratio = outpaintingScale.value / oldScale
  outpaintingGroupX.value = pointer.x - (pointer.x - outpaintingGroupX.value) * ratio
  outpaintingGroupY.value = pointer.y - (pointer.y - outpaintingGroupY.value) * ratio
}

const getOutpaintingCatalogRowId = (model) => {
  const found = outpaintingModelOptions.value.find(m => m.value === model)
  return found?.catalogRowId || `${model}__image_to_image__NeoriginApi`
}

const buildOutpaintingParams = () => {
  if (!currentOutpaintingImage.value || !outpaintingImageObj.value) return null
  const oi = currentOutpaintingImage.value
  const model = outpaintingSelectedModel.value
  const el = expandLeft.value; const er = expandRight.value
  const et = expandTop.value; const eb = expandBottom.value
  const iw = oi.originalWidth; const ih = oi.originalHeight
  const tw = iw + el + er; const th = ih + et + eb

  const base = {
    action: 'outpaint',
    catalog_row_id: getOutpaintingCatalogRowId(model),
    model,
    n: 1,
    watermark: true,
  }

  // ── GPT 系：不收方向/比例参数，靠「撑大画布 + 蒙版标出扩展区 + 指定最终尺寸」表达
  // image：撑到扩后尺寸、原图居中；mask：同尺寸，扩展区 alpha = 0（编辑区）；size 传扩后的最终尺寸
  if (isGptMaskModel(model)) {
    const imgCanvas = document.createElement('canvas')
    imgCanvas.width = tw; imgCanvas.height = th
    imgCanvas.getContext('2d').drawImage(outpaintingImageObj.value, el, et, iw, ih)

    return {
      ...base,
      image: imgCanvas.toDataURL('image/png'),
      mask: buildOutpaintMaskDataUrl(tw, th, el, et, iw, ih),
      size: `${tw}*${th}`,
      // 提示词仅此分支提交（火山官方接口无 prompt 参数，见 PRD 3.4）
      prompt: outpaintingPrompt.value || '',
    }
  }

  // ── 火山 智能扩图：传原图 + 四方向扩展比例（相对原图短边），不收蒙版图、不收撑大的画布
  if (model === 'volcengine-expand-image-canvas') {
    const shortSide = Math.min(iw, ih)
    const ratio = (px) => Number((px / shortSide).toFixed(4))
    return {
      ...base,
      image_url: oi.src,
      expand_left: ratio(el),
      expand_right: ratio(er),
      expand_top: ratio(et),
      expand_bottom: ratio(eb),
    }
  }

  return null
}

const openOutpaintingTest = () => {
  const params = buildOutpaintingParams()
  if (!params) return
  testPanelMode.value = 'outpainting'
  testRequestBody.value = params
  testResponse.value = null
  testError.value = null
  testPanelOpen.value = true
}

const handleOutpaintingResize = () => {
  if (outpaintingIndex.value !== null) {
    updateOutpaintingStageSize()
    nextTick(() => calcOutpaintingFit())
  }
}

const copyRequestBody = () => {
  if (!testRequestBody.value) return
  const text = JSON.stringify(testRequestBody.value, null, 2)
  navigator.clipboard.writeText(text).then(() => {
    alert('参数已复制到剪贴板')
  }).catch(() => {
    alert('复制失败，请查看 Console')
    console.log(text)
  })
}

const sendTestRequest = async () => {
  if (!testRequestBody.value) return
  testSending.value = true
  testError.value = null
  testResponse.value = null

  try {
    const token = localStorage.getItem('token') || ''
    const headers = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    }
    const res = await fetch('/api/v1/generation/image', {
      method: 'POST',
      headers,
      credentials: 'include',
      body: JSON.stringify(testRequestBody.value)
    })
    const data = await res.json()
    testResponse.value = data
  } catch (e) {
    testError.value = e.message || '请求失败'
  } finally {
    testSending.value = false
  }
}

onMounted(() => {
  window.addEventListener('keydown', handleKeyDown)
  window.addEventListener('resize', handleOutpaintingResize)
  resizeObserver = new ResizeObserver(() => {
    if (currentEditingImage.value) {
      updateStageSize()
    }
  })
  if (canvasAreaRef.value) {
    resizeObserver.observe(canvasAreaRef.value)
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', handleKeyDown)
  window.removeEventListener('resize', handleOutpaintingResize)
  if (resizeObserver) {
    resizeObserver.disconnect()
  }
})
</script>

<style scoped lang="scss" src="./index.scss"></style>

<!-- 非 scoped：提示词里的「框选区域N」标签由 JS 动态创建，拿不到 scoped 的 data-v 属性，
     写在 scoped 块里会完全失效（渲染成纯文本）。故单独放全局块。 -->
<style lang="scss">
.bbox-chip {
  display: inline-block;
  margin: 0 2px;
  padding: 0 7px;
  border-radius: 4px;
  background: color-mix(in srgb, var(--chip-color) 24%, transparent);
  color: var(--chip-color);
  font-size: 13px;
  line-height: 1.6;
  vertical-align: baseline;
  white-space: nowrap;
  user-select: all;
}

.bbox-chip.is-stale {
  background: rgba(226, 75, 74, 0.18);
  color: #f09595;
}
</style>