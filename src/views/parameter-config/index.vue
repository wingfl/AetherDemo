<template>
  <div class="app-container">
    <div class="main-layout">
      <aside class="left-panel">
        <div class="panel-header">
          <div class="config-tabs">
            <button
              :class="['config-tab', { active: configType === 'image' }]"
              @click="configType = 'image'"
            >
              图片生成
            </button>
            <button
              :class="['config-tab', { active: configType === 'video' }]"
              @click="configType = 'video'"
            >
              视频生成
            </button>
          </div>
        </div>

        <template v-if="configType === 'image'">
          <div class="config-scroll">
          <div class="config-section">
            <div class="section-title">模型</div>
            <div class="model-dropdown">
              <div class="dropdown-trigger" @click="showModelDropdown = !showModelDropdown">
                <span class="dropdown-selected">{{ selectedModel.name }}</span>
                <span class="dropdown-arrow">{{ showModelDropdown ? '▲' : '▼' }}</span>
              </div>
              <div v-if="showModelDropdown" class="dropdown-menu">
                <input
                  v-model="modelSearch"
                  type="text"
                  class="dropdown-search"
                  placeholder="搜索模型名称或 ID..."
                />
                <div
                  v-for="model in filteredModels"
                  :key="model.id"
                  :class="['dropdown-item', { active: selectedModel.id === model.id }]"
                  @click="selectModel(model)"
                >
                  {{ model.name }}
                </div>
              </div>
            </div>
          </div>

          <div class="config-section" v-if="selectedModel.maxReferences > 0">
            <div class="section-title">
              参考图
              <span class="reference-count"
                >{{ referenceImages.length }}/{{ selectedModel.maxReferences }}</span
              >
            </div>
            <div class="reference-section" @dragover.prevent @drop="handleDrop">
              <p class="reference-tip">
                点击 [+] 或拖放添加参考图（最多
                {{
                  selectedModel.maxReferences
                }}
                张，可从右侧会话/历史缩略图拖入复用）；在提示词中输入 @ 可引用已上传的图。
              </p>
              <div class="reference-grid">
                <div
                  v-for="(img, index) in referenceImages"
                  :key="index"
                  class="reference-item"
                  @mouseenter="showPreview(index)"
                  @mouseleave="hidePreview"
                  @mousemove="updatePreviewPosition"
                >
                  <img :src="img.src" :alt="`参考图${index + 1}`" class="reference-image" />
                  <span class="reference-name">参考图{{ index + 1 }}</span>
                  <button class="remove-btn" @click.stop="removeReference(index)">×</button>
                </div>
                <div
                  v-if="referenceImages.length < selectedModel.maxReferences"
                  class="reference-item add-reference-box"
                  @click="openImageUpload"
                >
                  <span class="add-icon">+</span>
                </div>
              </div>
              <div v-if="previewImage" class="preview-tooltip">
                <img :src="previewImage" class="preview-img" />
              </div>
            </div>
          </div>
          <div class="config-section" v-else>
            <div class="section-title">参考图</div>
            <div class="no-reference-section">
              <p class="no-reference-text">当前模型无需上传参考图</p>
            </div>
          </div>

          <div class="config-section">
            <div class="section-title">提示词</div>
            <div class="prompt-wrapper">
              <div
                contenteditable="true"
                class="prompt-editor"
                placeholder="多参考：说明各图用途；输入 @ 引用已上传图；描述如何融合构图与风格。"
                @input="handlePromptInput"
                @keydown="handlePromptKeydown"
                @paste="handlePromptPaste"
                @blur="showReferenceSuggestions = false; hideSuggestionPreview()"
              ></div>
              <div class="prompt-actions">
                <button class="prompt-action-btn prompt-clear-btn" @click="clearPrompt" title="清空提示词">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14"/></svg>
                </button>
                <button class="prompt-action-btn prompt-expand-btn" @click="openExpandModal" title="展开编辑">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>
                </button>
              </div>
              <div
                v-if="showReferenceSuggestions && referenceImages.length > 0 && !showExpandModal"
                class="reference-suggestions"
              >
                <div
                  v-for="(img, index) in referenceImages"
                  :key="index"
                  class="suggestion-item"
                  @mousedown.prevent="(ev) => insertReference(index, ev)"
                  @mouseenter="(e) => showSuggestionPreview(e, img, 'image-main')"
                  @mouseleave="hideSuggestionPreview"
                  @mousemove="updatePreviewPosition"
                >
                  <img :src="img.src" :alt="`参考图${index + 1}`" class="suggestion-image" />
                  <span class="suggestion-name">@参考图{{ index + 1 }}</span>
                </div>
              </div>
              <div v-if="previewData.show && previewContext === 'image-main'" class="prompt-preview">
                <img v-if="previewData.type === 'image'" :src="previewData.src" class="preview-image" />
                <video v-else :src="previewData.src" class="preview-video" autoplay muted loop playsinline />
              </div>
            </div>
          </div>

          <div v-if="showNegativePrompt" class="config-section">
            <div class="section-title">反向提示词（可选）</div>
            <div class="prompt-wrapper">
              <div
                contenteditable="true"
                class="prompt-editor negative-editor"
                placeholder="描述不希望出现的内容，如糊脸、畸形、多余手指、水印文字等"
              ></div>
              <div class="prompt-actions">
                <button class="prompt-action-btn prompt-clear-btn" @click="clearNegativePrompt" title="清空反向提示词">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14"/></svg>
                </button>
                <button class="prompt-action-btn prompt-expand-btn" @click="openExpandNegativeModal" title="展开编辑">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>
                </button>
              </div>
            </div>
          </div>

          <div v-if="showSeed" class="config-section">
            <div class="section-title">随机种子</div>
            <div class="seed-row">
              <div class="seed-input-wrapper">
                <input
                  v-model="randomSeed"
                  type="number"
                  class="seed-input"
                  placeholder="留空随机"
                  min="1"
                  max="2147483647"
                />
              </div>
              <button class="seed-random-btn" @click="setRandomSeed">随机</button>
            </div>
            <div class="seed-hint">留空则每次由服务端随机生成</div>
          </div>

          <div v-if="showExpand" class="config-section config-toggle-row">
            <div class="section-title">智能扩写提示词</div>
            <label class="toggle-switch">
              <input v-model="enableExpand" type="checkbox" />
              <span class="toggle-slider"></span>
            </label>
          </div>

          <div v-if="showWatermark" class="config-section config-toggle-row">
            <div class="section-title">生成水印</div>
            <label class="toggle-switch">
              <input v-model="enableWatermark" type="checkbox" />
              <span class="toggle-slider"></span>
            </label>
          </div>

          <div v-if="showWebSearch" class="config-section config-toggle-row">
            <div class="section-title">联网生成</div>
            <label class="toggle-switch">
              <input v-model="enableWebSearch" type="checkbox" />
              <span class="toggle-slider"></span>
            </label>
          </div>

          </div><!-- end config-scroll -->
        </template>

        <template v-else>
          <div class="config-scroll">
          <!-- 模型选择 -->
          <div class="config-section">
            <div class="section-title">模型</div>
            <div class="model-dropdown">
              <div class="dropdown-trigger" @click="showVideoModelDropdown = !showVideoModelDropdown">
                <span class="dropdown-selected">{{ selectedVideoModel.name }}</span>
                <span class="dropdown-arrow">{{ showVideoModelDropdown ? '▲' : '▼' }}</span>
              </div>
              <div v-if="showVideoModelDropdown" class="dropdown-menu">
                <input v-model="videoModelSearch" type="text" class="dropdown-search" placeholder="搜索模型名称或 ID..." />
                <div v-for="model in videoFilteredModels" :key="model.id"
                     :class="['dropdown-item', { active: selectedVideoModel.id === model.id }]"
                     @click="selectVideoModel(model)">
                  {{ model.name }}
                </div>
              </div>
            </div>
          </div>

          <!-- 参考帧 Tab 切换 — 首帧 / 首尾帧 / 多参考 -->
          <div class="config-section" v-if="currentModel.maxReferences > 0">
            <div class="section-title">
              参考{{ frameMode === 'multi' ? '图/视频' : '帧' }}
              <span class="reference-count" v-if="frameMode === 'multi'">
                {{ multiRefMedia.filter(m=>m.type==='image').length }}/{{ multiMaxImages }} 图 ·
                {{ multiRefMedia.filter(m=>m.type==='video').length }}/{{ multiMaxVideos }} 视频
              </span>
              <span class="reference-count" v-else>
                {{ (frameImages.first ? 1 : 0) + (frameImages.last ? 1 : 0) }}/{{ frameMode === 'first' ? 1 : 2 }}
              </span>
            </div>
            <div class="frame-mode-toggle three-tabs">
              <button :class="['frame-mode-btn', { active: frameMode === 'first' }]" @click="frameMode = 'first'">首帧</button>
              <button :class="['frame-mode-btn', { active: frameMode === 'both' }]" @click="frameMode = 'both'">首尾帧</button>
              <button :class="['frame-mode-btn', { active: frameMode === 'multi' }]" @click="frameMode = 'multi'">多参考</button>
            </div>

            <!-- 首帧模式 — 仅图片，单张 -->
            <div class="frame-upload-area" v-if="frameMode === 'first'">
              <div class="frame-upload-box" @dragover.prevent @drop="(e) => handleFrameDrop(e, 'first')" @click="openFrameUpload('first')">
                <template v-if="frameImages.first">
                  <img :src="frameImages.first.src" class="frame-preview-img" />
                  <span class="frame-preview-name">首帧</span>
                  <button class="frame-remove-btn" @click.stop="removeFrame('first')">×</button>
                </template>
                <template v-else>
                  <div class="frame-upload-icon">+</div>
                  <div class="frame-upload-label">点击或拖放添加首帧（仅图片）</div>
                </template>
              </div>
            </div>

            <!-- 首尾帧模式 — 仅图片，各一张 -->
            <div class="frame-upload-area dual" v-else-if="frameMode === 'both'">
              <div class="frame-upload-box" @dragover.prevent @drop="(e) => handleFrameDrop(e, 'first')" @click="openFrameUpload('first')">
                <template v-if="frameImages.first">
                  <img :src="frameImages.first.src" class="frame-preview-img" />
                  <span class="frame-preview-name">首帧</span>
                  <button class="frame-remove-btn" @click.stop="removeFrame('first')">×</button>
                </template>
                <template v-else>
                  <div class="frame-upload-icon">+</div>
                  <div class="frame-upload-label">首帧（仅图片）</div>
                </template>
              </div>
              <div class="frame-swap-icon">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M7 16V4m0 0L3 8m4-4l4 4M17 8v12m0 0l4-4m-4 4l-4-4"/>
                </svg>
              </div>
              <div class="frame-upload-box" @dragover.prevent @drop="(e) => handleFrameDrop(e, 'last')" @click="openFrameUpload('last')">
                <template v-if="frameImages.last">
                  <img :src="frameImages.last.src" class="frame-preview-img" />
                  <span class="frame-preview-name">尾帧</span>
                  <button class="frame-remove-btn" @click.stop="removeFrame('last')">×</button>
                </template>
                <template v-else>
                  <div class="frame-upload-icon">+</div>
                  <div class="frame-upload-label">尾帧（仅图片）</div>
                </template>
              </div>
            </div>

            <!-- 多参考模式 — 图+视频+音频 -->
            <div class="config-section" v-else-if="frameMode === 'multi'">
              <p class="reference-tip">点击「+」或拖放添加参考图或短视频（图最多 {{ multiMaxImages }}、视频最多 {{ multiMaxVideos }}）；可从右侧会话/历史中的参考或生成结果拖入复用。</p>
              <div class="frame-media-grid" @dragover.prevent @drop="handleMultiRefDrop">
                <div
                  v-for="(media, idx) in multiRefMedia"
                  :key="idx"
                  class="ref-media-item"
                  @mouseenter="(e) => showMediaPreview(media, e)"
                  @mouseleave="hideMediaPreview"
                  @mousemove="updateMediaPreviewPos"
                >
                  <img v-if="media.type === 'image'" :src="media.src" class="ref-media-thumb" />
                  <video v-else :src="media.src" class="ref-media-thumb" muted playsinline />
                  <span class="ref-media-badge" :class="media.type">
                    <svg v-if="media.type === 'video'" width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                    <svg v-else width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/></svg>
                  </span>
                  <span class="ref-media-name">{{ media.type === 'image' ? '参考图' : '参考视频' }}{{ multiRefMedia.filter((m, j) => m.type === media.type && j <= idx).length }}</span>
                  <button class="frame-remove-btn" @click.stop="removeMultiRefMedia(idx)">×</button>
                </div>
                <div v-if="canAddMoreMultiRef()" class="ref-media-item add-media-box" @click="openMultiRefUpload">
                  <span class="add-icon">+</span>
                  <span class="add-label">添加图片/视频</span>
                </div>
              </div>

              <!-- 参考音频 — 多参考Tab内 -->
              <div class="section-title" style="margin-top: 14px;">
                参考音频（可选）
                <span class="reference-count">{{ audioRef ? 1 : 0 }}/1</span>
              </div>
              <div class="audio-ref-section" @dragover.prevent @drop="handleAudioDrop">
                <p class="audio-ref-desc">须与至少 1 张参考图或 1 个参考视频同时使用（不可仅音频）。格式：MP3 / WAV / M4A / AAC / FLAC / OGG；单文件 ≤ 20 MB。</p>
                <div v-if="audioRef" class="audio-ref-item">
                  <span class="audio-ref-icon">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
                  </span>
                  <span class="audio-ref-name">{{ audioRef.name }}</span>
                  <button class="audio-remove-btn" @click="removeAudioRef">×</button>
                </div>
                <div v-else class="audio-ref-upload" @click="openAudioUpload">
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
                  <span>点击或拖放添加音频；与参考图一并提交</span>
                </div>
              </div>
            </div>
          </div>

          <!-- 提示词 -->
          <div class="config-section">
            <div class="section-title">提示词</div>
            <div class="prompt-wrapper">
              <div
                contenteditable="true"
                class="prompt-editor video-prompt-editor"
                :placeholder="frameMode === 'multi' ? '文生视频：描述镜头与主体动态、场景与节奏（运镜、时长感）；输入 @ 可引用已上传的参考图或参考视频。' : '文生视频：描述镜头与主体动态、场景与节奏（运镜、时长感）；无需参考帧。'"
                @input="handleVideoPromptInput"
                @keydown="handleVideoPromptKeydown"
                @keyup="handleVideoPromptKeyup"
                @blur="showVideoRefSuggestions = false; hideSuggestionPreview()"
              ></div>
              <div class="prompt-actions">
                <button class="prompt-action-btn prompt-clear-btn" @click="clearVideoPrompt" title="清空提示词">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14"/></svg>
                </button>
                <button class="prompt-action-btn prompt-expand-btn" @click="openVideoExpandModal" title="展开编辑">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>
                </button>
              </div>
              <div
                v-if="frameMode === 'multi' && showVideoRefSuggestions && allVideoRefMedia.length > 0"
                class="reference-suggestions video-ref-suggestions"
              >
                <div
                  v-for="(media, index) in allVideoRefMedia"
                  :key="index"
                  class="suggestion-item"
                  @mousedown.prevent="(ev) => insertVideoRef(index, ev)"
                  @mouseenter="(e) => showSuggestionPreview(e, media, 'video-main')"
                  @mouseleave="hideSuggestionPreview"
                  @mousemove="updatePreviewPosition"
                >
                  <img v-if="media.type === 'image'" :src="media.src" class="suggestion-image" />
                  <video v-else :src="media.src" class="suggestion-image" muted />
                  <span class="suggestion-name">{{ media.label }}</span>
                </div>
              </div>
              <div v-if="previewData.show && previewContext === 'video-main'" class="prompt-preview">
                <img v-if="previewData.type === 'image'" :src="previewData.src" class="preview-image" />
                <video v-else :src="previewData.src" class="preview-video" autoplay muted loop playsinline />
              </div>
            </div>
          </div>

          <!-- 反向提示词 -->
          <div class="config-section">
            <div class="section-title">反向提示词（可选）</div>
            <div class="prompt-wrapper">
              <div
                contenteditable="true"
                class="prompt-editor video-negative-editor"
                placeholder="描述不希望出现的内容，如模糊、抖动、水印、低画质等"
              ></div>
              <div class="prompt-actions">
                <button class="prompt-action-btn prompt-clear-btn" @click="clearVideoNegativePrompt" title="清空反向提示词">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14"/></svg>
                </button>
                <button class="prompt-action-btn prompt-expand-btn" @click="openVideoNegativeExpandModal" title="展开编辑">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>
                </button>
              </div>
            </div>
          </div>

          <!-- 随机种子 -->
          <div class="config-section">
            <div class="section-title">随机种子</div>
            <div class="seed-row">
              <div class="seed-input-wrapper">
                <input
                  v-model="videoRandomSeed"
                  type="number"
                  class="seed-input"
                  placeholder="留空随机"
                  min="1"
                  max="2147483647"
                />
              </div>
              <button class="seed-random-btn" @click="setVideoRandomSeed">随机</button>
            </div>
            <div class="seed-hint">留空则每次由服务端随机生成</div>
          </div>

          <div class="config-section config-toggle-row">
            <div class="section-title">智能扩写提示词</div>
            <label class="toggle-switch">
              <input v-model="videoEnableExpand" type="checkbox" />
              <span class="toggle-slider"></span>
            </label>
          </div>

          <div class="config-section config-toggle-row">
            <div class="section-title">生成水印</div>
            <label class="toggle-switch">
              <input v-model="videoEnableWatermark" type="checkbox" />
              <span class="toggle-slider"></span>
            </label>
          </div>

          <div class="config-section config-toggle-row">
            <div class="section-title">音频生成</div>
            <label class="toggle-switch">
              <input v-model="videoEnableAudioGen" type="checkbox" />
              <span class="toggle-slider"></span>
            </label>
          </div>

          </div><!-- end config-scroll -->

        </template>

        <div class="panel-bottom-bar">
          <div class="bottom-config-dropdown">
            <div class="bottom-config-trigger" @click="showBottomConfig = !showBottomConfig">
              <svg class="bottom-gear-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>
              <span class="bottom-config-label">{{ bottomConfigLabel }}</span>
              <svg class="bottom-config-arrow" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
            </div>
          </div>
          <button class="generate-btn">生成</button>

          <!-- 设置浮层 Popover -->
          <div v-if="showBottomConfig" class="settings-popover">
            <!-- ===== 图片Tab参数 ===== -->
            <template v-if="configType !== 'video'">
            <!-- 分辨率 — 仅当模型有分辨率配置 -->
            <div v-if="hasResolutionConfig" class="settings-row">
              <label class="settings-label">分辨率</label>
              <div class="settings-btn-group">
                <button
                  v-for="r in resolutionOptions"
                  :key="r"
                  :class="['settings-option-btn', { active: selectedResolution === r }]"
                  @click="selectResolution(r)"
                >{{ r }}</button>
              </div>
            </div>
            <!-- 画质 — 仅当模型有画质档位（Nano Banana 系列） -->
            <div v-if="hasQualityConfig" class="settings-row">
              <label class="settings-label">画质</label>
              <div class="settings-btn-group">
                <button
                  v-for="q in qualityOptions"
                  :key="q"
                  :class="['settings-option-btn', { active: selectedQuality === q }]"
                  @click="selectedQuality = q"
                >{{ q }}</button>
              </div>
            </div>
            <!-- 比例 — 仅当模型有比例配置 -->
            <div v-if="hasAspectRatioConfig" class="settings-row">
              <label class="settings-label">比例</label>
              <div :class="['settings-btn-group', useSizePresets ? '' : 'ratio-group']">
                <button
                  v-for="ar in currentAspectRatioOptions"
                  :key="ar.value"
                  :class="['settings-option-btn', { active: selectedAspectRatio === ar.value }]"
                  @click="selectAspectRatio(ar.value)"
                >{{ ar.label }}</button>
              </div>
            </div>
            <!-- 尺寸 — GPT 预设+自定义，普通模型用 W/H 输入 -->
            <div v-if="useSizePresets">
              <div class="settings-row size-row">
                <label class="settings-label">尺寸</label>
                <div class="size-presets-group">
                  <button
                    v-for="sp in sizePresets"
                    :key="sp.label"
                    :class="['settings-option-btn size-preset-btn', { active: selectedSizePreset === sp.label }]"
                    @click="selectSizePreset(sp)"
                  >{{ sp.label }}</button>
                </div>
                <div v-if="!sizePresetsOnly" class="size-inputs">
                  <span class="size-prefix">W</span>
                  <input v-model.number="sizeWidth" type="number" class="size-input" min="64" max="4096" @input="onSizeInput" />
                  <span class="size-prefix">H</span>
                  <input v-model.number="sizeHeight" type="number" class="size-input" min="64" max="4096" @input="onSizeInput" />
                  <span class="size-suffix">PX</span>
                </div>
              </div>
              <div class="size-desc">{{ selectedModel.note }}</div>
            </div>
            <div v-else-if="hasSizeConfig">
              <div class="settings-row size-row">
                <label class="settings-label">尺寸</label>
                <div class="size-inputs">
                  <span class="size-prefix">W</span>
                  <input v-model.number="sizeWidth" type="number" class="size-input" min="64" max="4096" @input="onSizeInput" />
                  <svg
                    :class="['size-link-icon', { linked: sizeLinked }]"
                    width="14" height="14" viewBox="0 0 24 24" fill="none"
                    :stroke="sizeLinked ? '#00ff88' : '#555'"
                    stroke-width="2"
                    @click="toggleSizeLink"
                  ><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                  <span class="size-prefix">H</span>
                  <input v-model.number="sizeHeight" type="number" class="size-input" min="64" max="4096" @input="onSizeInput" />
                  <span class="size-suffix">PX</span>
                </div>
              </div>
              <div class="size-desc">{{ selectedModel.note }}</div>
            </div>
            <!-- 尺寸 — 模型无尺寸档位时只展示口径说明 -->
            <div v-if="!useSizePresets && !hasSizeConfig" class="size-desc size-desc-standalone">{{ selectedModel.note }}</div>
            <!-- 数量 -->
            <div class="settings-row">
              <label class="settings-label">数量</label>
              <div class="settings-btn-group">
                <button
                  v-for="n in quantityOptions"
                  :key="n"
                  :class="['settings-option-btn', { active: selectedQuantity === n }]"
                  @click="selectedQuantity = n"
                >{{ n }}</button>
              </div>
            </div>
            <!-- 输出格式 — 仅 GPT 系列 -->
            <div v-if="hasOutputFormatConfig" class="settings-row">
              <label class="settings-label">输出格式</label>
              <div class="settings-btn-group">
                <button
                  v-for="f in outputFormats"
                  :key="f"
                  :class="['settings-option-btn', { active: selectedOutputFormat === f }]"
                  @click="selectedOutputFormat = f"
                >{{ f }}</button>
              </div>
            </div>
            <!-- 背景 — 仅 GPT 系列 -->
            <div v-if="hasBackgroundConfig" class="settings-row">
              <label class="settings-label">背景</label>
              <div class="settings-btn-group">
                <button
                  v-for="b in backgrounds"
                  :key="b"
                  :class="['settings-option-btn', { active: selectedBackground === b }]"
                  @click="selectedBackground = b"
                >{{ b }}</button>
              </div>
            </div>
            </template>

            <!-- ===== 视频Tab参数 ===== -->
            <template v-else>
            <!-- 分辨率 -->
            <div class="settings-row">
              <label class="settings-label">分辨率</label>
              <div class="settings-btn-group">
                <button
                  v-for="opt in videoResolutionOptions"
                  :key="opt"
                  :class="['settings-option-btn', { active: videoResolution === opt }]"
                  @click="videoResolution = opt"
                >{{ opt }}</button>
              </div>
            </div>
            <!-- 时长 -->
            <div class="settings-row">
              <label class="settings-label">时长</label>
              <div class="settings-btn-group">
                <button
                  v-for="opt in videoDurationOptions"
                  :key="opt"
                  :class="['settings-option-btn', { active: videoDuration === opt }]"
                  @click="videoDuration = opt"
                >{{ opt }}</button>
              </div>
            </div>
            <!-- 比例 -->
            <div class="settings-row">
              <label class="settings-label">比例</label>
              <div class="settings-btn-group">
                <button
                  v-for="opt in videoAspectRatioOptions"
                  :key="opt"
                  :class="['settings-option-btn', { active: videoAspectRatio === opt }]"
                  @click="videoAspectRatio = opt"
                >{{ opt }}</button>
              </div>
            </div>
            </template>
          </div>
        </div>
      </aside>

      <main class="right-panel">
        <div class="panel-header">
          <div class="panel-header-left">
            <div class="tabs">
              <button
                :class="['tab-btn', { active: activeTab === 'tasks' }]"
                @click="activeTab = 'tasks'"
              >任务记录</button>
              <button
                :class="['tab-btn', { active: activeTab === 'upload' }]"
                @click="activeTab = 'upload'"
              >我的上传</button>
              <button
                :class="['tab-btn', { active: activeTab === 'virtual' }]"
                @click="activeTab = 'virtual'"
              >虚拟人像</button>
            </div>
          </div>
          <div class="panel-header-right">
            <div class="search-box">
              <svg class="search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
              </svg>
              <input
                type="text"
                class="search-input"
                :placeholder="searchPlaceholder"
              />
            </div>
            <div class="filter-group">
              <button :class="['filter-btn', { active: recordFilter === 'all' }]" @click="recordFilter = 'all'">全部</button>
              <button :class="['filter-btn', { active: recordFilter === 'image' }]" @click="recordFilter = 'image'">图片</button>
              <button :class="['filter-btn', { active: recordFilter === 'video' }]" @click="recordFilter = 'video'">视频</button>
              <button :class="['filter-btn', { active: recordFilter === 'favorite' }]" @click="recordFilter = 'favorite'">收藏</button>
            </div>
          </div>
        </div>

        <div class="content-area">
          <div class="gallery">
            <div
              class="gallery-item"
              v-for="(item, index) in galleryImages"
              :key="index"
              draggable="true"
              @dragstart="(e) => handleGalleryDragStart(e, item)"
            >
              <img v-if="item.type !== 'video'" :src="item.src" :alt="item.title" class="gallery-image" />
              <div v-else class="gallery-video-thumb">
                <video :src="item.src" class="gallery-video-preview" muted preload="metadata" />
                <div class="gallery-video-overlay">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="white"><path d="M8 5v14l11-7z"/></svg>
                </div>
              </div>
              <div class="item-info">
                <span class="item-title">{{ item.title }}</span>
                <span class="item-time">{{ item.time }}</span>
              </div>
            </div>
          </div>

        </div>
      </main>
    </div>

    <!-- 媒体悬浮预览 Tooltip -->
    <div
      v-if="mediaPreview.show"
      class="media-preview-tooltip"
      :style="{ left: mediaPreview.x + 'px', top: mediaPreview.y + 'px' }"
    >
      <img v-if="mediaPreview.type === 'image'" :src="mediaPreview.src" class="media-preview-img" />
      <video
        v-else
        :src="mediaPreview.src"
        class="media-preview-video"
        autoplay
        muted
        loop
        playsinline
      ></video>
      <span class="media-preview-name">{{ mediaPreview.name }}</span>
    </div>

    <!-- 展开编辑弹框 -->
    <div v-if="showExpandModal" class="expand-modal-overlay" @click.self="closeExpandModal">
      <div class="expand-modal">
        <div class="expand-modal-header">
          <span>编辑提示词</span>
          <button class="expand-modal-close" @click="closeExpandModal">&times;</button>
        </div>
        <div class="expand-modal-body">
          <div class="prompt-wrapper">
            <div
              contenteditable="true"
              class="prompt-editor expand-editor"
              placeholder="多参考：说明各图用途；输入 @ 引用已上传图；描述如何融合构图与风格。"
              @input="handlePromptInput"
              @keydown="handlePromptKeydown"
              @paste="handlePromptPaste"
              @blur="showReferenceSuggestions = false; hideSuggestionPreview()"
            ></div>
            <div
              v-if="showReferenceSuggestions && referenceImages.length > 0"
              class="reference-suggestions"
            >
              <div
                v-for="(img, index) in referenceImages"
                :key="'expand-' + index"
                class="suggestion-item"
                @mousedown.prevent="(ev) => insertReference(index, ev)"
                @mouseenter="(e) => showSuggestionPreview(e, img, 'image-expand')"
                @mouseleave="hideSuggestionPreview"
                @mousemove="updatePreviewPosition"
              >
                <img :src="img.src" :alt="`参考图${index + 1}`" class="suggestion-image" />
                <span class="suggestion-name">@参考图{{ index + 1 }}</span>
              </div>
            </div>
            <div v-if="previewData.show && previewContext === 'image-expand'" class="prompt-preview">
              <img v-if="previewData.type === 'image'" :src="previewData.src" class="preview-image" />
              <video v-else :src="previewData.src" class="preview-video" autoplay muted loop playsinline />
            </div>
          </div>
        </div>
        <div class="expand-modal-footer">
          <button class="expand-btn-clear" @click="clearExpandEditor">清空</button>
          <div class="expand-modal-actions">
            <button class="expand-btn-cancel" @click="closeExpandModal">取消</button>
            <button class="expand-btn-confirm" @click="confirmExpand">确定</button>
          </div>
        </div>
      </div>
    </div>

    <!-- 反向提示词展开编辑弹框 -->
    <div v-if="showExpandNegativeModal" class="expand-modal-overlay" @click.self="closeExpandNegativeModal">
      <div class="expand-modal">
        <div class="expand-modal-header">
          <span>编辑反向提示词</span>
          <button class="expand-modal-close" @click="closeExpandNegativeModal">&times;</button>
        </div>
        <div class="expand-modal-body">
          <div class="prompt-wrapper">
            <div
              contenteditable="true"
              class="prompt-editor expand-negative-editor"
              placeholder="描述不希望出现的内容，如糊脸、畸形、多余手指、水印文字等"
            ></div>
          </div>
        </div>
        <div class="expand-modal-footer">
          <button class="expand-btn-clear" @click="clearExpandNegativeEditor">清空</button>
          <div class="expand-modal-actions">
            <button class="expand-btn-cancel" @click="closeExpandNegativeModal">取消</button>
            <button class="expand-btn-confirm" @click="confirmExpandNegative">确定</button>
          </div>
        </div>
      </div>
    </div>

    <!-- 视频提示词展开编辑弹框 -->
    <div v-if="showVideoExpandModal" class="expand-modal-overlay" @click.self="closeVideoExpandModal">
      <div class="expand-modal">
        <div class="expand-modal-header">
          <span>编辑视频提示词</span>
          <button class="expand-modal-close" @click="closeVideoExpandModal">&times;</button>
        </div>
        <div class="expand-modal-body">
          <div class="prompt-wrapper">
            <div
              contenteditable="true"
              class="prompt-editor expand-video-editor"
              :placeholder="frameMode === 'multi' ? '文生视频：描述镜头与主体动态、场景与节奏（运镜、时长感）；输入 @ 可引用已上传的参考图或参考视频。' : '文生视频：描述镜头与主体动态、场景与节奏（运镜、时长感）；无需参考帧。'"
              @input="(e) => handleVideoPromptInput(e, 'expand')"
              @keydown="(e) => handleVideoPromptKeydown(e, 'expand')"
              @keyup="(e) => handleVideoPromptKeyup(e, 'expand')"
              @blur="showExpandVideoRefSuggestions = false; hideSuggestionPreview()"
            ></div>
            <div
              v-if="frameMode === 'multi' && showExpandVideoRefSuggestions && allVideoRefMedia.length > 0"
              class="reference-suggestions video-ref-suggestions"
            >
              <div
                v-for="(media, index) in allVideoRefMedia"
                :key="'expand-video-' + index"
                class="suggestion-item"
                @mousedown.prevent="(ev) => insertVideoRef(index, ev)"
                @mouseenter="(e) => showSuggestionPreview(e, media, 'video-expand')"
                @mouseleave="hideSuggestionPreview"
                @mousemove="updatePreviewPosition"
              >
                <img v-if="media.type === 'image'" :src="media.src" class="suggestion-image" />
                <video v-else :src="media.src" class="suggestion-image" muted />
                <span class="suggestion-name">{{ media.label }}</span>
              </div>
            </div>
            <div v-if="previewData.show && previewContext === 'video-expand'" class="prompt-preview">
              <img v-if="previewData.type === 'image'" :src="previewData.src" class="preview-image" />
              <video v-else :src="previewData.src" class="preview-video" autoplay muted loop playsinline />
            </div>
          </div>
        </div>
        <div class="expand-modal-footer">
          <button class="expand-btn-clear" @click="clearVideoExpandEditor">清空</button>
          <div class="expand-modal-actions">
            <button class="expand-btn-cancel" @click="closeVideoExpandModal">取消</button>
            <button class="expand-btn-confirm" @click="confirmVideoExpand">确定</button>
          </div>
        </div>
      </div>
    </div>

    <!-- 视频反向提示词展开编辑弹框 -->
    <div v-if="showVideoNegativeExpandModal" class="expand-modal-overlay" @click.self="closeVideoNegativeExpandModal">
      <div class="expand-modal">
        <div class="expand-modal-header">
          <span>编辑视频反向提示词</span>
          <button class="expand-modal-close" @click="closeVideoNegativeExpandModal">&times;</button>
        </div>
        <div class="expand-modal-body">
          <div class="prompt-wrapper">
            <div
              contenteditable="true"
              class="prompt-editor expand-video-negative-editor"
              placeholder="描述不希望出现的内容，如模糊、抖动、水印、低画质等"
            ></div>
          </div>
        </div>
        <div class="expand-modal-footer">
          <button class="expand-btn-clear" @click="clearVideoNegativeExpandEditor">清空</button>
          <div class="expand-modal-actions">
            <button class="expand-btn-cancel" @click="closeVideoNegativeExpandModal">取消</button>
            <button class="expand-btn-confirm" @click="confirmVideoNegativeExpand">确定</button>
          </div>
        </div>
      </div>
    </div>

  </div>
</template>

<script setup>
import { reactive, ref, computed, onMounted, onUnmounted } from 'vue';
import ceshiImage from '@/assets/images/ceshi.png';
import ceshi2Image from '@/assets/images/ceshi2.png';
import ceshi3Mp4 from '@/assets/images/ceshi3.mp4';

const activeTab = ref('tasks'); // tasks | upload | virtual
const recordFilter = ref('all'); // all | image | video | favorite

const searchPlaceholder = computed(() => {
  if (activeTab.value === 'tasks') return '请输入提示词';
  return '请输入素材名称';
});
const configType = ref('image');
const showModelDropdown = ref(false);
const modelSearch = ref('');

// 标准比例列表
const STD_RATIOS = ['21:9', '16:9', '3:2', '4:3', '1:1', '3:4', '2:3', '9:16'];
const NANO_RATIOS = ['auto', '1:1', '2:3', '3:2', '3:4', '4:3', '4:5', '5:4', '9:16', '16:9', '21:9'];
// Nano Banana 系列画质档位（quality）
const NANO_QUALITIES = ['1K', '2K', '4K'];
// WAND Vega 仅支持官方预设尺寸（宽x高，小写 x）
const VEGA_SIZE_PRESETS = [
  '1024x1024', '1080x1080', '2048x2048', '2160x2160', '4096x4096',
  '1024x1536', '1080x1620', '1440x2160', '3328x4992',
  '1536x1024', '1620x1080', '2160x1440', '4992x3328',
  '1080x1440', '1440x1920', '2160x2880', '3584x4800',
  '1440x1080', '1920x1440', '2880x2160', '4800x3584',
  '720x1280', '1080x1920', '1440x2560', '2160x3840',
  '1280x720', '1920x1080', '2560x1440', '3840x2160',
  '1512x648', '2520x1080', '5040x2160',
].map((preset) => {
  const [w, h] = preset.split('x').map(Number);
  return { label: preset, w, h };
});
// GPT Image 预设尺寸（自动 + 官方预设，也可自定义 宽x高）
const GPT_SIZE_PRESETS = [
  { label: '自动', w: 0, h: 0 },
  { label: '1024x1024', w: 1024, h: 1024 },
  { label: '1536x1024', w: 1536, h: 1024 },
  { label: '1024x1536', w: 1024, h: 1536 },
  { label: '2048x2048', w: 2048, h: 2048 },
  { label: '2048x1152', w: 2048, h: 1152 },
  { label: '3840x2160', w: 3840, h: 2160 },
  { label: '2160x3840', w: 2160, h: 3840 },
];

const models = [
  // ---- 万相 ----
  { id: 1,  model: 'wan2.6-t2i', name: '万相 2.6 T2I', maxReferences: 0, supportsNegativePrompt: true, supportsSeed: true, supportsExpand: true, supportsWatermark: true, resolutions: ['1K'], defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '1:1', quantities: [1,2,3,4], defaultQuantity: 1, defaultWidth: 1280, defaultHeight: 1280, note: '1,625,088~2,073,600 px；宽高比 1:4~4:1；单边 ≤2880；常用 1280*1280' },
  { id: 2,  model: 'wan2.6-image', name: '万相 2.6 Image', maxReferences: 4, supportsNegativePrompt: true, supportsSeed: true, supportsExpand: false, supportsWatermark: true, resolutions: ['1K','2K'], defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '21:9', quantities: [1,2,3,4], defaultQuantity: 1, defaultWidth: 1344, defaultHeight: 576, note: '589,824~4,556,800 px；宽高比 1:4~4:1；单边 ≤4269；常用 1024*1024 / 720*1280 / 1280*720' },
  { id: 3,  model: 'wan2.7-image-pro', name: '万相 2.7 Image Pro', maxReferences: 9, supportsNegativePrompt: true, supportsSeed: true, supportsExpand: true, supportsWatermark: true, resolutions: ['1K','2K','4K'], defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '21:9', quantities: [1,2,3,4], defaultQuantity: 1, defaultWidth: 1568, defaultHeight: 672, note: '589,824~16,777,216 px；宽高比 1:8~8:1；单边 240~8000；常用 1024*1024 / 1280*720 / 720*1280 / 1536*640' },
  // ---- WAND Vega（仅官方预设尺寸，宽x高小写 x） ----
  { id: 4,  model: 'wand-vega-image-lite', name: 'WAND Vega Image Lite', maxReferences: 3, supportsNegativePrompt: false, supportsSeed: false, supportsExpand: false, supportsWatermark: false, resolutions: [], defaultResolution: '', aspectRatios: [], defaultAspectRatio: '', quantities: [1], defaultQuantity: 1, defaultWidth: 1024, defaultHeight: 1024, sizePresets: VEGA_SIZE_PRESETS, defaultSizePreset: '1024x1024', sizePresetsOnly: true, note: '仅支持官方预设尺寸（宽x高，小写 x），不可自定义' },
  { id: 5,  model: 'wand-vega-image-flash', name: 'WAND Vega Image Flash', maxReferences: 6, supportsNegativePrompt: false, supportsSeed: false, supportsExpand: false, supportsWatermark: false, resolutions: [], defaultResolution: '', aspectRatios: [], defaultAspectRatio: '', quantities: [1], defaultQuantity: 1, defaultWidth: 1024, defaultHeight: 1024, sizePresets: VEGA_SIZE_PRESETS, defaultSizePreset: '1024x1024', sizePresetsOnly: true, note: '仅支持官方预设尺寸（宽x高，小写 x），不可自定义' },
  { id: 6,  model: 'wand-vega-image-pro', name: 'WAND Vega Image Pro', maxReferences: 6, supportsNegativePrompt: false, supportsSeed: false, supportsExpand: false, supportsWatermark: false, resolutions: [], defaultResolution: '', aspectRatios: [], defaultAspectRatio: '', quantities: [1], defaultQuantity: 1, defaultWidth: 1024, defaultHeight: 1024, sizePresets: VEGA_SIZE_PRESETS, defaultSizePreset: '1024x1024', sizePresetsOnly: true, note: '仅支持官方预设尺寸（宽x高，小写 x），不可自定义' },
  // ---- 豆包 Seedream ----
  { id: 7,  model: 'doubao-seedream-4-0', name: '豆包 Seedream 4.0', maxReferences: 8, supportsNegativePrompt: false, supportsSeed: true, supportsExpand: false, supportsWatermark: true, resolutions: ['1K','2K','4K'], defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '21:9', quantities: [1,2,3,4], defaultQuantity: 1, defaultWidth: 1568, defaultHeight: 672, note: '921,600~16,777,216 px；宽高比 1:16~16:1；单边 64~8192' },
  { id: 8,  model: 'doubao-seedream-4-5', name: '豆包 Seedream 4.5', maxReferences: 8, supportsNegativePrompt: false, supportsSeed: true, supportsExpand: false, supportsWatermark: true, resolutions: ['2K','4K'], defaultResolution: '2K', aspectRatios: STD_RATIOS, defaultAspectRatio: '21:9', quantities: [1,2,3,4], defaultQuantity: 1, defaultWidth: 3136, defaultHeight: 1344, note: '3,686,400~16,777,216 px；宽高比 1:16~16:1；单边 64~8192' },
  { id: 9,  model: 'doubao-seedream-5-0', name: '豆包 Seedream 5.0', maxReferences: 8, supportsNegativePrompt: false, supportsSeed: true, supportsExpand: false, supportsWatermark: true, supportsWebSearch: true, outputFormats: ['png','jpeg'], resolutions: ['1K','2K','4K'], defaultResolution: '2K', aspectRatios: STD_RATIOS, defaultAspectRatio: '21:9', quantities: [1,2,3,4], defaultQuantity: 1, defaultWidth: 3136, defaultHeight: 1344, note: '3,686,400~16,777,216 px；宽高比 1:16~16:1；单边 64~8192' },
  { id: 10, model: 'doubao-seedream-5-5', name: '豆包 Seedream 5.5', maxReferences: 10, supportsNegativePrompt: false, supportsSeed: true, supportsExpand: false, supportsWatermark: true, outputFormats: ['png','jpeg'], backgrounds: ['auto','opaque','transparent'], resolutions: ['1K','2K'], defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '21:9', quantities: [1,2,3,4,5,6,7,8,9], defaultQuantity: 1, defaultWidth: 1568, defaultHeight: 672, note: '921,600~8,294,400 px；宽高比 1:16~16:1；单边 64~11520' },
  { id: 11, model: 'doubao-seedream-5-0-pro', name: '豆包 Seedream 5.0 Pro', maxReferences: 10, supportsNegativePrompt: false, supportsSeed: true, supportsExpand: false, supportsWatermark: true, outputFormats: ['png','jpeg'], resolutions: ['1K','2K'], defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '21:9', quantities: [1,2,3,4,5,6,7,8,9], defaultQuantity: 1, defaultWidth: 1568, defaultHeight: 672, note: '921,600~4,624,220 px；宽高比 1:16~16:1；单边 64~8602' },
  // ---- 海外 ----
  { id: 12, model: 'dola-seedream-5-0-pro', name: '海外 Seedream 5.0 Pro', maxReferences: 10, supportsNegativePrompt: false, supportsSeed: true, supportsExpand: false, supportsWatermark: true, outputFormats: ['png','jpeg'], resolutions: ['1K','2K'], defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '21:9', quantities: [1,2,3,4,5,6,7,8,9], defaultQuantity: 1, defaultWidth: 1568, defaultHeight: 672, note: '921,600~4,624,220 px；宽高比 1:16~16:1；单边 64~8602' },
  // ---- GPT ----
  { id: 13, model: 'gpt-image-2.5-sunburst', name: 'GPT Image 2.5 Sunburst', maxReferences: 16, supportsNegativePrompt: false, supportsSeed: false, supportsExpand: false, supportsWatermark: false, outputFormats: ['png','jpeg','webp'], backgrounds: ['auto','opaque','transparent'], resolutions: [], defaultResolution: '', aspectRatios: [], defaultAspectRatio: '', quantities: [1,2,3,4,5,6,7,8,9,10], defaultQuantity: 1, defaultWidth: 1024, defaultHeight: 1024, sizePresets: GPT_SIZE_PRESETS, defaultSizePreset: '自动', note: '655,360~8,294,400 px；单边 ≤3840；宽高均为 16 的倍数；宽高比 ≤3:1' },
  { id: 14, model: 'gpt-image-2.5-flare', name: 'GPT Image 2.5 Flare', maxReferences: 16, supportsNegativePrompt: false, supportsSeed: false, supportsExpand: false, supportsWatermark: false, outputFormats: ['png','jpeg','webp'], backgrounds: ['auto','opaque','transparent'], resolutions: [], defaultResolution: '', aspectRatios: [], defaultAspectRatio: '', quantities: [1,2,3,4,5,6,7,8,9,10], defaultQuantity: 1, defaultWidth: 1024, defaultHeight: 1024, sizePresets: GPT_SIZE_PRESETS, defaultSizePreset: '自动', note: '655,360~8,294,400 px；单边 ≤3840；宽高均为 16 的倍数；宽高比 ≤3:1' },
  { id: 15, model: 'gpt-image-2', name: 'GPT Image 2', maxReferences: 16, supportsNegativePrompt: false, supportsSeed: false, supportsExpand: false, supportsWatermark: false, outputFormats: ['png','jpeg','webp'], backgrounds: ['auto','opaque','transparent'], resolutions: [], defaultResolution: '', aspectRatios: [], defaultAspectRatio: '', quantities: [1,2,3,4,5,6,7,8,9,10], defaultQuantity: 1, defaultWidth: 1024, defaultHeight: 1024, sizePresets: GPT_SIZE_PRESETS, defaultSizePreset: '自动', note: '655,360~8,294,400 px；单边 ≤3840；宽高均为 16 的倍数；宽高比 ≤3:1' },
  // ---- Nano Banana ----
  { id: 16, model: 'gemini-2.5-flash-image', name: 'Nano Banana', maxReferences: 3, supportsNegativePrompt: false, supportsSeed: true, supportsExpand: false, supportsWatermark: false, qualityOptions: NANO_QUALITIES, defaultQuality: '1K', resolutions: [], defaultResolution: '', aspectRatios: NANO_RATIOS, defaultAspectRatio: 'auto', quantities: [1], defaultQuantity: 1, defaultWidth: 0, defaultHeight: 0, note: 'size 传比例：auto / 1:1 / 2:3 / 3:2 / 3:4 / 4:3 / 4:5 / 5:4 / 9:16 / 16:9 / 21:9；quality 传档位 1K / 2K / 4K' },
  { id: 17, model: 'gemini-3-pro-image', name: 'Nano Banana Pro', maxReferences: 8, supportsNegativePrompt: false, supportsSeed: true, supportsExpand: false, supportsWatermark: false, qualityOptions: NANO_QUALITIES, defaultQuality: '1K', resolutions: [], defaultResolution: '', aspectRatios: NANO_RATIOS, defaultAspectRatio: 'auto', quantities: [1], defaultQuantity: 1, defaultWidth: 0, defaultHeight: 0, note: 'size 传比例：auto / 1:1 / 2:3 / 3:2 / 3:4 / 4:3 / 4:5 / 5:4 / 9:16 / 16:9 / 21:9；quality 传档位 1K / 2K / 4K' },
  { id: 18, model: 'gemini-3.1-flash-image', name: 'Nano Banana 2', maxReferences: 8, supportsNegativePrompt: false, supportsSeed: true, supportsExpand: false, supportsWatermark: false, qualityOptions: NANO_QUALITIES, defaultQuality: '1K', resolutions: [], defaultResolution: '', aspectRatios: NANO_RATIOS, defaultAspectRatio: 'auto', quantities: [1], defaultQuantity: 1, defaultWidth: 0, defaultHeight: 0, note: 'size 传比例：auto / 1:1 / 2:3 / 3:2 / 3:4 / 4:3 / 4:5 / 5:4 / 9:16 / 16:9 / 21:9；quality 传档位 1K / 2K / 4K' },
  { id: 19, model: 'gemini-nano-banana-2.1', name: 'Nano Banana 2.1', maxReferences: 8, supportsNegativePrompt: false, supportsSeed: true, supportsExpand: false, supportsWatermark: false, qualityOptions: NANO_QUALITIES, defaultQuality: '1K', resolutions: [], defaultResolution: '', aspectRatios: NANO_RATIOS, defaultAspectRatio: 'auto', quantities: [1], defaultQuantity: 1, defaultWidth: 0, defaultHeight: 0, note: 'size 传比例：auto / 1:1 / 2:3 / 3:2 / 3:4 / 4:3 / 4:5 / 5:4 / 9:16 / 16:9 / 21:9；quality 传档位 1K / 2K / 4K' },
  // ---- Qwen ----
  { id: 20, model: 'qwen-image-max', name: 'Qwen Image Max', maxReferences: 0, supportsNegativePrompt: true, supportsSeed: true, supportsExpand: true, supportsWatermark: true, resolutions: ['1K'], defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '', quantities: [1], defaultQuantity: 1, defaultWidth: 1664, defaultHeight: 928, note: '262,144~2,768,896 px；单边 512~1664；常用 1664*928 / 1472*1104 / 1328*1328 / 1104*1472 / 928*1664' },
  { id: 21, model: 'qwen-image-2.0', name: 'Qwen Image 2.0', maxReferences: 3, supportsNegativePrompt: true, supportsSeed: true, supportsExpand: true, supportsWatermark: true, resolutions: ['1K','2K'], defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '', quantities: [1,2,3,4,5,6], defaultQuantity: 1, defaultWidth: 2688, defaultHeight: 1536, note: '262,144~4,194,304 px；单边 ≤8192；常用 1024*1024 / 1280*720 / 720*1280' },
  { id: 22, model: 'qwen-image-2.0-pro', name: 'Qwen Image 2.0 Pro', maxReferences: 3, supportsNegativePrompt: true, supportsSeed: true, supportsExpand: true, supportsWatermark: true, resolutions: ['1K','2K'], defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '', quantities: [1,2,3,4,5,6], defaultQuantity: 1, defaultWidth: 2688, defaultHeight: 1536, note: '262,144~4,194,304 px；单边 ≤8192；常用 1024*1024 / 1280*720 / 720*1280' },
  { id: 23, model: 'qwen-image-3.0', name: 'Qwen Image 3.0', maxReferences: 3, supportsNegativePrompt: true, supportsSeed: true, supportsExpand: true, supportsWatermark: true, resolutions: ['1K','2K'], defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '1:1', quantities: [1,2,3,4,5,6], defaultQuantity: 1, defaultWidth: 2048, defaultHeight: 2048, note: '262,144~4,194,304 px；宽高比 1:8~8:1；单边 ≤5792' },
  { id: 24, model: 'qwen-image-3.0-pro', name: 'Qwen Image 3.0 Pro', maxReferences: 3, supportsNegativePrompt: true, supportsSeed: true, supportsExpand: true, supportsWatermark: true, resolutions: ['1K','2K'], defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '1:1', quantities: [1,2,3,4,5,6], defaultQuantity: 1, defaultWidth: 2048, defaultHeight: 2048, note: '262,144~4,194,304 px；宽高比 1:8~8:1；单边 ≤5792' },
  { id: 25, model: 'qwen-image-edit', name: 'Qwen Image Edit', maxReferences: 3, supportsNegativePrompt: true, supportsSeed: true, supportsExpand: true, supportsWatermark: true, resolutions: [], defaultResolution: '', aspectRatios: [], defaultAspectRatio: '', quantities: [1], defaultQuantity: 1, defaultWidth: 0, defaultHeight: 0, note: '不传 size，输出跟随参考图' },
  { id: 26, model: 'qwen-image-edit-max', name: 'Qwen Image Edit Max', maxReferences: 3, supportsNegativePrompt: true, supportsSeed: true, supportsExpand: true, supportsWatermark: true, resolutions: ['1K','2K'], defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '21:9', quantities: [1,2,3,4,5,6], defaultQuantity: 1, defaultWidth: 1344, defaultHeight: 576, note: '262,144~4,194,304 px；单边 512~2048' },
  { id: 27, model: 'qwen-image-edit-plus', name: 'Qwen Image Edit Plus', maxReferences: 3, supportsNegativePrompt: true, supportsSeed: true, supportsExpand: true, supportsWatermark: true, resolutions: ['1K','2K'], defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '21:9', quantities: [1,2,3,4,5,6], defaultQuantity: 1, defaultWidth: 1344, defaultHeight: 576, note: '262,144~4,194,304 px；单边 512~2048' },
  { id: 28, model: 'qwen-mt-image', name: 'Qwen MT Image', maxReferences: 1, supportsNegativePrompt: false, supportsSeed: false, supportsExpand: false, supportsWatermark: false, resolutions: [], defaultResolution: '', aspectRatios: [], defaultAspectRatio: '', quantities: [1], defaultQuantity: 1, defaultWidth: 0, defaultHeight: 0, note: '不传 size，输出与原图同尺寸' },
  // ---- Z-Image ----
  { id: 29, model: 'z-image-turbo', name: 'Z-Image Turbo', maxReferences: 0, supportsNegativePrompt: false, supportsSeed: true, supportsExpand: false, supportsWatermark: false, resolutions: ['1K'], defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '1:1', quantities: [1], defaultQuantity: 1, defaultWidth: 1024, defaultHeight: 1024, note: '262,144~4,194,304 px；单边 ≤2048；常用 1024*1024 / 832*1248 / 1248*832 / 864*1152 / 1152*864 / 720*1280 / 1280*720 / 1344*576' },
];
];

// ========== 视频生成模型 ==========
const videoModels = [
  { id: 101, name: '豆包 Seedance 1.5 Pro',   maxReferences: 1,  maxRefImages: 9, maxRefVideos: 3, supportsNegativePrompt: false, supportsSeed: true,  resolutions: ['1K','2K','4K'],     defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '1:1', quantities: [1,2],    defaultQuantity: 1, defaultWidth: 1024, defaultHeight: 1024, note: '支持首尾帧' },
  { id: 102, name: '豆包 Seedance 2.0',       maxReferences: 1,  maxRefImages: 9, maxRefVideos: 3, supportsNegativePrompt: false, supportsSeed: true,  resolutions: ['1K','2K','4K'],     defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '1:1', quantities: [1,2],    defaultQuantity: 1, defaultWidth: 1024, defaultHeight: 1024, note: '支持首尾帧' },
  { id: 103, name: '豆包 Seedance 2.0 Fast',  maxReferences: 1,  maxRefImages: 9, maxRefVideos: 3, supportsNegativePrompt: false, supportsSeed: true,  resolutions: ['1K','2K'],          defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '1:1', quantities: [1],      defaultQuantity: 1, defaultWidth: 1024, defaultHeight: 1024, note: '支持首帧' },
  { id: 104, name: '万相 2.2 KF2V Flash',     maxReferences: 1,  maxRefImages: 9, maxRefVideos: 3, supportsNegativePrompt: false, supportsSeed: true,  resolutions: ['1K','2K'],          defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '1:1', quantities: [1],      defaultQuantity: 1, defaultWidth: 1024, defaultHeight: 1024, note: '支持首尾帧' },
  { id: 105, name: '万相 2.5 i2V Preview',    maxReferences: 1,  maxRefImages: 9, maxRefVideos: 3, supportsNegativePrompt: false, supportsSeed: true,  resolutions: ['1K','2K'],          defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '1:1', quantities: [1],      defaultQuantity: 1, defaultWidth: 1024, defaultHeight: 1024, note: '支持首帧' },
  { id: 106, name: '万相 2.5 T2V Preview',    maxReferences: 0,  maxRefImages: 0, maxRefVideos: 0, supportsNegativePrompt: false, supportsSeed: true,  resolutions: ['1K','2K'],          defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '1:1', quantities: [1],      defaultQuantity: 1, defaultWidth: 1024, defaultHeight: 1024, note: '仅文生视频' },
  { id: 107, name: '万相 2.6 i2V',            maxReferences: 1,  maxRefImages: 9, maxRefVideos: 3, supportsNegativePrompt: false, supportsSeed: true,  resolutions: ['1K','2K','4K'],     defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '1:1', quantities: [1],      defaultQuantity: 1, defaultWidth: 1024, defaultHeight: 1024, note: '支持首尾帧' },
  { id: 108, name: '万相 2.6 T2V',            maxReferences: 0,  maxRefImages: 0, maxRefVideos: 0, supportsNegativePrompt: false, supportsSeed: true,  resolutions: ['1K','2K','4K'],     defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '1:1', quantities: [1],      defaultQuantity: 1, defaultWidth: 1024, defaultHeight: 1024, note: '仅文生视频' },
  { id: 109, name: '万相 2.7 i2V',            maxReferences: 1,  maxRefImages: 9, maxRefVideos: 3, supportsNegativePrompt: false, supportsSeed: true,  resolutions: ['1K','2K','4K'],     defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '1:1', quantities: [1],      defaultQuantity: 1, defaultWidth: 1024, defaultHeight: 1024, note: '支持首尾帧' },
  { id: 110, name: 'Google Veo 3.0',          maxReferences: 0,  maxRefImages: 0, maxRefVideos: 0, supportsNegativePrompt: false, supportsSeed: false, resolutions: ['1K','2K'],          defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '1:1', quantities: [1,2,3],  defaultQuantity: 1, defaultWidth: 1024, defaultHeight: 1024, note: '仅文生视频' },
  { id: 111, name: 'Google Veo 3.0 Fast',     maxReferences: 0,  maxRefImages: 0, maxRefVideos: 0, supportsNegativePrompt: false, supportsSeed: false, resolutions: ['1K'],               defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '1:1', quantities: [1,2,3],  defaultQuantity: 1, defaultWidth: 1024, defaultHeight: 1024, note: '仅文生视频' },
  { id: 112, name: 'Google Veo 3.1',          maxReferences: 0,  maxRefImages: 0, maxRefVideos: 0, supportsNegativePrompt: false, supportsSeed: false, resolutions: ['1K','2K'],          defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '1:1', quantities: [1,2,3],  defaultQuantity: 1, defaultWidth: 1024, defaultHeight: 1024, note: '仅文生视频' },
  { id: 113, name: 'Google Veo 3.1 Fast',     maxReferences: 0,  maxRefImages: 0, maxRefVideos: 0, supportsNegativePrompt: false, supportsSeed: false, resolutions: ['1K'],               defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '1:1', quantities: [1,2,3],  defaultQuantity: 1, defaultWidth: 1024, defaultHeight: 1024, note: '仅文生视频' },
  { id: 114, name: 'Google Veo 3.1 Lite',     maxReferences: 0,  maxRefImages: 0, maxRefVideos: 0, supportsNegativePrompt: false, supportsSeed: false, resolutions: ['1K'],               defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '1:1', quantities: [1,2,3],  defaultQuantity: 1, defaultWidth: 1024, defaultHeight: 1024, note: '仅文生视频' },
  { id: 115, name: 'HappyHorse 1.0 I2V',      maxReferences: 1,  maxRefImages: 9, maxRefVideos: 3, supportsNegativePrompt: false, supportsSeed: true,  resolutions: ['1K','2K'],          defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '1:1', quantities: [1],      defaultQuantity: 1, defaultWidth: 1024, defaultHeight: 1024, note: '支持首帧' },
  { id: 116, name: 'HappyHorse 1.0 R2V',      maxReferences: 1,  maxRefImages: 9, maxRefVideos: 3, supportsNegativePrompt: false, supportsSeed: true,  resolutions: ['1K','2K'],          defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '1:1', quantities: [1],      defaultQuantity: 1, defaultWidth: 1024, defaultHeight: 1024, note: '支持首尾帧' },
  { id: 117, name: 'HappyHorse 1.0 T2V',      maxReferences: 0,  maxRefImages: 0, maxRefVideos: 0, supportsNegativePrompt: false, supportsSeed: true,  resolutions: ['1K','2K'],          defaultResolution: '1K', aspectRatios: STD_RATIOS, defaultAspectRatio: '1:1', quantities: [1],      defaultQuantity: 1, defaultWidth: 1024, defaultHeight: 1024, note: '仅文生视频' },
];

const selectedModel = ref(models.find((m) => m.model === 'wan2.7-image-pro') || models[0]);
const selectedVideoModel = ref(videoModels[4]);

const filteredModels = computed(() => {
  const keyword = modelSearch.value.trim().toLowerCase();
  if (!keyword) return models;
  return models.filter(
    (model) =>
      model.name.toLowerCase().includes(keyword) || model.model.toLowerCase().includes(keyword)
  );
});

const showNegativePrompt = computed(() => {
  return selectedModel.value?.supportsNegativePrompt ?? false;
});

const showSeed = computed(() => {
  return selectedModel.value?.supportsSeed ?? false;
});

const showExpand = computed(() => {
  return selectedModel.value?.supportsExpand ?? false;
});

const showWatermark = computed(() => {
  return selectedModel.value?.supportsWatermark ?? false;
});

const enableWebSearch = ref(false);
const showWebSearch = computed(() => {
  return selectedModel.value?.supportsWebSearch ?? false;
});

const randomSeed = ref('');
const enableExpand = ref(false);
const enableWatermark = ref(false);

const setRandomSeed = () => {
  randomSeed.value = String(Math.floor(Math.random() * 2147483647) + 1);
};

// ===== 视频Tab专用状态 =====
const showVideoModelDropdown = ref(false);
const videoModelSearch = ref('');
const frameMode = ref('first'); // 'first' | 'both' | 'multi'

// 首帧 / 首尾帧 — 仅图片，单张
const frameImages = reactive({ first: null, last: null }); // { src, name } | null

// 多参考 — 图+视频混合（图最多9，视频最多3）
const multiRefMedia = reactive([]); // { type, src, name }[]

// 悬浮预览（图片/视频放大播放）
const mediaPreview = reactive({
  show: false,
  type: 'image', // 'image' | 'video'
  src: '',
  name: '',
  x: 0,
  y: 0,
});

// 参考音频 — 仅多参考Tab使用
const audioRef = ref(null); // { src, name } | null

// ===== 视频Tab专用参数 =====
const videoRandomSeed = ref('');
const videoEnableExpand = ref(false);
const videoEnableWatermark = ref(false);
const videoEnableAudioGen = ref(true); // 默认选中
const showVideoNegativeExpandModal = ref(false);

const videoResolutionOptions = ['720p', '1080p', '4K'];
const videoDurationOptions = ['4s', '6s', '8s'];
const videoAspectRatioOptions = ['16:9', '9:16'];
const videoResolution = ref('720p');
const videoDuration = ref('4s');
const videoAspectRatio = ref('16:9');

const setVideoRandomSeed = () => {
  videoRandomSeed.value = String(Math.floor(Math.random() * 2147483647) + 1);
};

const videoFilteredModels = computed(() => {
  if (!videoModelSearch.value) return videoModels;
  return videoModels.filter((m) => m.name.toLowerCase().includes(videoModelSearch.value.toLowerCase()));
});

const selectVideoModel = (model) => {
  selectedVideoModel.value = model;
  showVideoModelDropdown.value = false;
  applyVideoModelDefaults(model);
};

const applyVideoModelDefaults = (model) => {
  selectedResolution.value = model.defaultResolution || '';
  selectedAspectRatio.value = model.defaultAspectRatio || '';
  sizeWidth.value = model.defaultWidth || 1024;
  sizeHeight.value = model.defaultHeight || 1024;
  selectedQuantity.value = model.defaultQuantity || 1;
  const hasResAndRatio = (model.resolutions?.length || 0) > 0 && (model.aspectRatios?.length || 0) > 0;
  sizeLinked.value = hasResAndRatio;
  selectedSizePreset.value = '';
};

const selectModel = (model) => {
  selectedModel.value = model;
  showModelDropdown.value = false;
  applyModelDefaults(model);
};

const applyModelDefaults = (model) => {
  selectedResolution.value = model.defaultResolution || '';
  selectedAspectRatio.value = model.defaultAspectRatio || '';
  sizeWidth.value = model.defaultWidth || 1024;
  sizeHeight.value = model.defaultHeight || 1024;
  selectedQuantity.value = model.defaultQuantity || 1;
  // 有分辨率+比例的模型默认锁定链接图标
  const hasResAndRatio = (model.resolutions?.length || 0) > 0 && (model.aspectRatios?.length || 0) > 0;
  sizeLinked.value = hasResAndRatio;
  selectedSizePreset.value = model.defaultSizePreset || '';
  selectedQuality.value = model.defaultQuality || '';
  selectedOutputFormat.value = model.outputFormats?.[0] || '';
  selectedBackground.value = model.backgrounds?.[0] || '';
};

const referenceImages = ref([]);
const previewImage = ref(null);
const previewIndex = ref(-1);
const showReferenceSuggestions = ref(false);
const showVideoRefSuggestions = ref(false);
const showExpandVideoRefSuggestions = ref(false);
const showExpandModal = ref(false);
const showExpandNegativeModal = ref(false);
const showVideoExpandModal = ref(false);
const showBottomConfig = ref(false);
const fileInput = ref(null);

// ===== 底层设置浮层状态 =====
const selectedResolution = ref('');
const selectedAspectRatio = ref('');
const sizeWidth = ref(1024);
const sizeHeight = ref(1024);
const sizeLinked = ref(true);
const selectedQuantity = ref(1);
const selectedSizePreset = ref('');
const selectedQuality = ref('');
const selectedOutputFormat = ref('');
const selectedBackground = ref('');

// 从当前模型派生可选列表
const currentModel = computed(() => {
  return configType.value === 'video' ? selectedVideoModel.value : selectedModel.value;
});
const resolutionOptions = computed(() => currentModel.value?.resolutions || []);
const currentAspectRatioOptions = computed(() => {
  const ratios = currentModel.value?.aspectRatios || [];
  return ratios.map(r => ({ label: r, value: r }));
});
const quantityOptions = computed(() => currentModel.value?.quantities || [1]);

// 多参考Tab所有参考媒体（用于 @ 建议列表）
const allVideoRefMedia = computed(() => {
  return multiRefMedia.map((m, i) => {
    const imgIdx = multiRefMedia.filter((x, j) => x.type === 'image' && j <= i).length;
    const vidIdx = multiRefMedia.filter((x, j) => x.type === 'video' && j <= i).length;
    return {
      ...m,
      label: m.type === 'image' ? `@参考图${imgIdx}` : `@参考视频${vidIdx}`,
      num: m.type === 'image' ? imgIdx : vidIdx,
    };
  });
});

// 是否显示各配置区块
const hasResolutionConfig = computed(() => (currentModel.value?.resolutions?.length || 0) > 0);
const hasAspectRatioConfig = computed(() => (currentModel.value?.aspectRatios?.length || 0) > 0);
const hasSizeConfig = computed(() => (hasResolutionConfig.value && hasAspectRatioConfig.value) || (currentModel.value?.sizePresets?.length || 0) > 0);
const useSizePresets = computed(() => (currentModel.value?.sizePresets?.length || 0) > 0);
const sizePresets = computed(() => currentModel.value?.sizePresets || []);
// 仅允许从预设尺寸里选（WAND Vega 系列不可自定义 W/H）
const sizePresetsOnly = computed(() => !!currentModel.value?.sizePresetsOnly);
// 画质 / 输出格式 / 背景（按模型能力显示）
const hasQualityConfig = computed(() => (currentModel.value?.qualityOptions?.length || 0) > 0);
const qualityOptions = computed(() => currentModel.value?.qualityOptions || []);
const hasOutputFormatConfig = computed(() => (currentModel.value?.outputFormats?.length || 0) > 0);
const outputFormats = computed(() => currentModel.value?.outputFormats || []);
const hasBackgroundConfig = computed(() => (currentModel.value?.backgrounds?.length || 0) > 0);
const backgrounds = computed(() => currentModel.value?.backgrounds || []);

// 动态触发器文本 (图片: 1K · 16:9 · 1820×1024 · 1张 / 视频: 720p · 4s · 16:9)
const bottomConfigLabel = computed(() => {
  if (configType.value === 'video') {
    const parts = [];
    if (videoResolution.value) parts.push(videoResolution.value);
    if (videoDuration.value) parts.push(videoDuration.value);
    if (videoAspectRatio.value) parts.push(videoAspectRatio.value);
    return parts.join(' · ');
  }
  const parts = [];
  if (selectedResolution.value) parts.push(selectedResolution.value);
  if (selectedQuality.value) parts.push(selectedQuality.value);
  const ratio = currentAspectRatioOptions.value.find(a => a.value === selectedAspectRatio.value);
  if (ratio && ratio.value !== 'auto') parts.push(ratio.label);
  if (ratio && ratio.value === 'auto') parts.push('auto');
  if (useSizePresets.value) {
    if (selectedSizePreset.value && selectedSizePreset.value !== '自动') {
      parts.push(selectedSizePreset.value);
    } else if (sizeWidth.value > 0 || sizeHeight.value > 0) {
      parts.push(`${sizeWidth.value}×${sizeHeight.value}`);
    }
  } else if (hasSizeConfig.value && (sizeWidth.value > 0 || sizeHeight.value > 0)) {
    parts.push(`${sizeWidth.value}×${sizeHeight.value}`);
  }
  parts.push(`${selectedQuantity.value}张`);
  return parts.join(' · ');
});

// 分辨率映射（以短边为基准）
const resolutionMap = { '1K': 1024, '2K': 2048, '3K': 3072, '4K': 4096 };

const selectResolution = (res) => {
  selectedResolution.value = res;
  const shortSide = resolutionMap[res];
  const [rw, rh] = (selectedAspectRatio.value || '1:1').split(':').map(Number);
  if (rw >= rh) {
    sizeHeight.value = shortSide;
    sizeWidth.value = Math.round(shortSide * rw / rh);
  } else {
    sizeWidth.value = shortSide;
    sizeHeight.value = Math.round(shortSide * rh / rw);
  }
  sizeLinked.value = true;
};

const selectAspectRatio = (value) => {
  selectedAspectRatio.value = value;
  if (value === 'auto') {
    // auto 比例不计入联动
    sizeLinked.value = false;
    return;
  }
  if (sizeLinked.value) {
    const [rw, rh] = value.split(':').map(Number);
    const baseSize = sizeWidth.value;
    sizeHeight.value = Math.round(baseSize * rh / rw);
  }
  // 按比例反推分辨率
  autoMatchResolution();
};

// GPT 尺寸预设选择
const selectSizePreset = (preset) => {
  selectedSizePreset.value = preset.label;
  if (preset.w > 0 && preset.h > 0) {
    sizeWidth.value = preset.w;
    sizeHeight.value = preset.h;
  } else {
    // "自动": 默认 1024×1024
    sizeWidth.value = 1024;
    sizeHeight.value = 1024;
  }
  selectedResolution.value = '';
  selectedAspectRatio.value = '';
};

const toggleSizeLink = () => {
  sizeLinked.value = !sizeLinked.value;
  if (sizeLinked.value) {
    // 重新锁定：以当前 W 为基准按比例更新 H
    const [rw, rh] = (selectedAspectRatio.value || '1:1').split(':').map(Number);
    sizeHeight.value = Math.round(sizeWidth.value * rh / rw);
  }
};

// 手动输入尺寸时取消不匹配的选中态
const onSizeInput = () => {
  if (sizeLinked.value) {
    const [rw, rh] = (selectedAspectRatio.value || '1:1').split(':').map(Number);
    sizeHeight.value = Math.round(sizeWidth.value * rh / rw);
  }
  // 检查当前比例是否匹配
  autoMatchRatio();
  autoMatchResolution();
};

// 根据当前 W:H 自动匹配比例按钮
const autoMatchRatio = () => {
  const w = sizeWidth.value;
  const h = sizeHeight.value;
  if (!w || !h) return;
  const ratio = w / h;
  const found = currentAspectRatioOptions.value.find(ar => {
    const [rw, rh] = ar.value.split(':').map(Number);
    return Math.abs(ratio - rw / rh) < 0.01;
  });
  if (found) {
    selectedAspectRatio.value = found.value;
  } else {
    selectedAspectRatio.value = '';
  }
};

// 根据当前尺寸自动匹配分辨率
const autoMatchResolution = () => {
  const shorter = Math.min(sizeWidth.value, sizeHeight.value);
  let matched = '';
  for (const [label, val] of Object.entries(resolutionMap)) {
    if (shorter === val) { matched = label; break; }
  }
  selectedResolution.value = matched;
};

// 点击外部关闭设置浮层
const handleClickOutsideSettings = (e) => {
  if (showBottomConfig.value) {
    const popover = document.querySelector('.settings-popover');
    const trigger = document.querySelector('.bottom-config-trigger');
    if (popover && !popover.contains(e.target) && trigger && !trigger.contains(e.target)) {
      showBottomConfig.value = false;
    }
  }
};

onMounted(() => {
  document.addEventListener('click', handleClickOutsideSettings, true);
  applyModelDefaults(selectedModel.value);
});

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutsideSettings, true);
});

// ===== 统一参考图标签创建 =====
function createReferenceTag(index) {
  const img = referenceImages.value[index];
  if (!img) return null;

  const tag = document.createElement('span');
  tag.className = 'reference-tag';
  tag.contentEditable = 'false';
  tag.setAttribute('data-index', String(index));
  Object.assign(tag.style, {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    padding: '2px 6px',
    background: '#2a2a2a',
    border: '1px solid #00ff88',
    borderRadius: '4px',
    margin: '0 2px',
    cursor: 'pointer',
    verticalAlign: 'middle',
  });

  const imgEl = document.createElement('img');
  imgEl.src = img.src;
  imgEl.alt = `参考图${index + 1}`;
  imgEl.draggable = false;
  Object.assign(imgEl.style, {
    width: '18px',
    height: '18px',
    objectFit: 'cover',
    borderRadius: '2px',
    pointerEvents: 'none',
  });

  const textSpan = document.createElement('span');
  textSpan.className = 'reference-tag-text';
  textSpan.textContent = `参考图${index + 1}`;
  Object.assign(textSpan.style, {
    fontSize: '12px',
    lineHeight: '18px',
    color: '#00ff88',
    whiteSpace: 'nowrap',
  });

  tag.appendChild(imgEl);
  tag.appendChild(textSpan);

  tag.addEventListener('mouseenter', (e) => {
    previewData.show = true;
    previewData.src = img.src;
    updatePreviewPosition(e);
  });
  tag.addEventListener('mouseleave', () => {
    previewData.show = false;
    previewData.src = null;
  });
  tag.addEventListener('mousemove', updatePreviewPosition);

  return tag;
}

// 在 contenteditable 中查找包含指定模式的文本节点（跳过 contenteditable="false" 元素内部）
function findTextNodeWithPattern(editor, pattern) {
  const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    let el = node.parentElement;
    let skip = false;
    while (el && el !== editor) {
      if (el.contentEditable === 'false') { skip = true; break; }
      el = el.parentElement;
    }
    if (skip) continue;
    if (node.textContent.indexOf(pattern) !== -1) return node;
  }
  return null;
}

// 在锚点节点后插入不换行空格并将光标移到其后
function placeCursorAfter(editor, anchorNode) {
  const range = document.createRange();
  range.setStartAfter(anchorNode);
  range.collapse(true);

  const space = document.createTextNode('\u200B');
  range.insertNode(space);
  range.setStartAfter(space);
  range.collapse(true);

  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
  editor.focus();
}

const config = reactive({
  promptText: '',
  promptImages: [],
  promptTags: ['猫', '可爱', '高清'],
  aspectRatio: '1:1',
  quality: 3,
});

const previewData = reactive({
  show: false,
  src: null,
  type: 'image', // 'image' | 'video'
});
const previewContext = ref(null); // 'image-main' | 'video-main' | 'image-expand' | 'video-expand'

const promptItems = computed(() => {
  const items = [];
  let lastIndex = 0;

  config.promptImages.forEach((img, imgIndex) => {
    const pos = config.promptText.indexOf(`@参考图${imgIndex + 1}`);
    if (pos !== -1) {
      if (pos > lastIndex) {
        items.push({ type: 'text', text: config.promptText.substring(lastIndex, pos) });
      }
      items.push({ type: 'image', src: img.src, index: imgIndex });
      lastIndex = pos + `@参考图${imgIndex + 1}`.length;
    }
  });

  if (lastIndex < config.promptText.length) {
    items.push({ type: 'text', text: config.promptText.substring(lastIndex) });
  }

  return items;
});

const openImageUpload = () => {
  if (!fileInput.value) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.multiple = true;
    input.style.display = 'none';
    input.onchange = handleFileSelect;
    fileInput.value = input;
  }
  fileInput.value.click();
};

const handleFileSelect = (e) => {
  const files = e.target.files;
  const maxRefs = selectedModel.value.maxReferences || 0;
  if (files) {
    Array.from(files).forEach((file) => {
      if (referenceImages.value.length < maxRefs) {
        const reader = new FileReader();
        reader.onload = (event) => {
          referenceImages.value.push({
            src: event.target.result,
            name: file.name,
          });
        };
        reader.readAsDataURL(file);
      }
    });
  }
  e.target.value = '';
};

const handleDrop = (e) => {
  e.preventDefault();
  const maxRefs = selectedModel.value.maxReferences || 0;

  const jsonData = e.dataTransfer.getData('application/json');
  if (jsonData) {
    try {
      const item = JSON.parse(jsonData);
      if (item.src && referenceImages.value.length < maxRefs) {
        referenceImages.value.push({
          src: item.src,
          name: item.title || '参考图',
        });
        return;
      }
    } catch (e) {
      console.log('Invalid JSON data');
    }
  }

  const files = e.dataTransfer.files;
  if (files && files.length > 0) {
    Array.from(files).forEach((file) => {
      if (referenceImages.value.length < maxRefs && file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (event) => {
          referenceImages.value.push({
            src: event.target.result,
            name: file.name,
          });
        };
        reader.readAsDataURL(file);
      }
    });
  }
};

// ===== 首帧/首尾帧拖放（仅图片、单张） =====
const handleFrameDrop = (e, slot) => {
  e.preventDefault();
  // 1. 从 gallery 拖入（JSON data）
  const jsonData = e.dataTransfer.getData('application/json');
  if (jsonData) {
    try {
      const item = JSON.parse(jsonData);
      if (item.src && !item.src.match(/\.(mp4|webm|ogg|mov)(\?.*)?$/i)) {
        frameImages[slot] = { src: item.src, name: item.title || '参考帧' };
        return;
      }
    } catch (_) { /* ignore */ }
  }
  // 2. 从系统拖入图片文件
  const files = e.dataTransfer.files;
  if (files && files.length > 0) {
    const file = files[0];
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (event) => {
        frameImages[slot] = { src: event.target.result, name: file.name };
      };
      reader.readAsDataURL(file);
    }
  }
};

const fileInputForFrame = ref(null);
const openFrameUpload = (slot) => {
  if (!fileInputForFrame.value) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.style.display = 'none';
    input.onchange = (e) => {
      const file = e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (event) => { frameImages[slot] = { src: event.target.result, name: file.name }; };
        reader.readAsDataURL(file);
      }
      e.target.value = '';
    };
    fileInputForFrame.value = input;
  }
  fileInputForFrame.value._slot = slot;
  fileInputForFrame.value.click();
};

const removeFrame = (slot) => {
  frameImages[slot] = null;
};

// ===== 多参考拖放（图最多9，视频最多3） =====
const multiMaxImages = computed(() => currentModel.value?.maxRefImages ?? 9);
const multiMaxVideos = computed(() => currentModel.value?.maxRefVideos ?? 3);

const handleMultiRefDrop = (e) => {
  e.preventDefault();
  const maxImg = multiMaxImages.value;
  const maxVid = multiMaxVideos.value;
  const curImg = multiRefMedia.filter((m) => m.type === 'image').length;
  const curVid = multiRefMedia.filter((m) => m.type === 'video').length;

  // 1. 从 gallery 拖入（JSON data）
  const jsonData = e.dataTransfer.getData('application/json');
  if (jsonData) {
    try {
      const item = JSON.parse(jsonData);
      if (item.src) {
        const isVideo = item.type === 'video' || /\.(mp4|webm|ogg|mov|avi|mkv|flv|wmv|m4v|3gp)(\?.*)?$/i.test(item.src);
        if (!isVideo && curImg < maxImg) {
          multiRefMedia.push({ type: 'image', src: item.src, name: item.title || '参考图' });
        } else if (isVideo && curVid < maxVid) {
          multiRefMedia.push({ type: 'video', src: item.src, name: item.title || '参考视频' });
        }
        return;
      }
    } catch (_) { /* ignore */ }
  }

  // 2. 从系统拖入文件
  const files = e.dataTransfer.files;
  if (files && files.length > 0) {
    Array.from(files).forEach((file) => {
      const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|gif|bmp|webp|svg|tiff?)(\?.*)?$/i.test(file.name);
      const isVideo = file.type.startsWith('video/') || /\.(mp4|webm|ogg|mov|avi|mkv|flv|wmv|m4v|3gp)(\?.*)?$/i.test(file.name);
      if (!isImage && !isVideo) return;
      const curImgNow = multiRefMedia.filter((m) => m.type === 'image').length;
      const curVidNow = multiRefMedia.filter((m) => m.type === 'video').length;
      if (isImage && curImgNow >= maxImg) return;
      if (isVideo && curVidNow >= maxVid) return;
      const reader = new FileReader();
      reader.onload = (event) => {
        multiRefMedia.push({ type: isImage ? 'image' : 'video', src: event.target.result, name: file.name });
      };
      reader.readAsDataURL(file);
    });
  }
};

const fileInputForMulti = ref(null);
const openMultiRefUpload = () => {
  if (!fileInputForMulti.value) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*,video/*';
    input.multiple = true;
    input.style.display = 'none';
    input.onchange = (e) => {
      const files = e.target.files;
      if (!files) return;
      const maxImg = multiMaxImages.value;
      const maxVid = multiMaxVideos.value;
      Array.from(files).forEach((file) => {
        const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|gif|bmp|webp|svg|tiff?)(\?.*)?$/i.test(file.name);
        const isVideo = file.type.startsWith('video/') || /\.(mp4|webm|ogg|mov|avi|mkv|flv|wmv|m4v|3gp)(\?.*)?$/i.test(file.name);
        if (!isImage && !isVideo) return;
        const curImg = multiRefMedia.filter((m) => m.type === 'image').length;
        const curVid = multiRefMedia.filter((m) => m.type === 'video').length;
        if (isImage && curImg >= maxImg) return;
        if (isVideo && curVid >= maxVid) return;
        const reader = new FileReader();
        reader.onload = (event) => {
          multiRefMedia.push({ type: isImage ? 'image' : 'video', src: event.target.result, name: file.name });
        };
        reader.readAsDataURL(file);
      });
      e.target.value = '';
    };
    fileInputForMulti.value = input;
  }
  fileInputForMulti.value.click();
};

const removeMultiRefMedia = (index) => {
  hideMediaPreview();
  hideSuggestionPreview();
  multiRefMedia.splice(index, 1);
};

const canAddMoreMultiRef = () => {
  const curImg = multiRefMedia.filter((m) => m.type === 'image').length;
  const curVid = multiRefMedia.filter((m) => m.type === 'video').length;
  return curImg < multiMaxImages.value || curVid < multiMaxVideos.value;
};

// ===== 媒体悬浮预览 =====
const showMediaPreview = (media, e) => {
  mediaPreview.type = media.type;
  mediaPreview.src = media.src;
  mediaPreview.name = media.name;
  mediaPreview.show = true;
  updateMediaPreviewPos(e);
};

const hideMediaPreview = () => {
  mediaPreview.show = false;
};

const updateMediaPreviewPos = (e) => {
  if (!mediaPreview.show) return;
  mediaPreview.x = e.clientX + 15;
  mediaPreview.y = e.clientY + 15;
};

// ===== 参考音频 =====
const openAudioUpload = () => {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'audio/mp3,audio/wav,audio/ogg,audio/m4a,audio/aac,audio/flac';
  input.style.display = 'none';
  input.onchange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        audioRef.value = { src: event.target.result, name: file.name };
      };
      reader.readAsDataURL(file);
    }
    e.target.value = '';
  };
  document.body.appendChild(input);
  input.click();
  setTimeout(() => document.body.removeChild(input), 0);
};

const removeAudioRef = () => {
  audioRef.value = null;
};

const showPreview = (index) => {
  previewImage.value = referenceImages.value[index].src;
  previewIndex.value = index;
};

const hidePreview = () => {
  previewImage.value = null;
  previewIndex.value = -1;
};

const removeReference = (index) => {
  hidePreview();
  referenceImages.value.splice(index, 1);
};

const handlePromptInput = (e) => {
  const editor = e.target;
  const text = editor.innerText || '';

  // 输入 @ 且无后续非空字符 → 显示建议列表
  const lastAtIndex = text.lastIndexOf('@');
  if (lastAtIndex !== -1 && referenceImages.value.length > 0) {
    const afterAt = text.substring(lastAtIndex + 1);
    if (!afterAt.match(/\S/)) {
      showReferenceSuggestions.value = true;
      return;
    }
  }
  showReferenceSuggestions.value = false;

  // 自动匹配「@参考图N」并按原子标签替换
  const regex = /@参考图(\d+)/g;
  let match;
  while ((match = regex.exec(text)) !== null) {
    const refIndex = parseInt(match[1]) - 1;
    if (refIndex >= 0 && refIndex < referenceImages.value.length) {
      const node = findTextNodeWithPattern(editor, match[0]);
      if (node) {
        const idx = node.textContent.indexOf(match[0]);
        const after = node.textContent.substring(idx + match[0].length);
        node.textContent = node.textContent.substring(0, idx);

        const tag = createReferenceTag(refIndex);
        if (tag) {
          node.parentNode.insertBefore(tag, node.nextSibling);

          if (after) {
            const afterNode = document.createTextNode(after);
            node.parentNode.insertBefore(afterNode, tag.nextSibling);
            placeCursorAfter(editor, afterNode);
          } else {
            placeCursorAfter(editor, tag);
          }
        }
      }
      break;
    }
  }
};

const handlePromptKeydown = (e) => {
  if (e.key === '@') {
    setTimeout(() => {
      if (referenceImages.value.length > 0) {
        showReferenceSuggestions.value = true;
      }
    }, 0);
  } else if (e.key === 'Escape') {
    showReferenceSuggestions.value = false;
    hideSuggestionPreview();
  }
};

const handlePromptPaste = (e) => {
  e.preventDefault();
};

const insertReference = (index, e) => {
  const wrapper = e ? e.currentTarget.closest('.prompt-wrapper') : null;
  const editor = wrapper
    ? wrapper.querySelector('.prompt-editor')
    : document.querySelector('.prompt-editor:not(.negative-editor):not(.expand-editor):not(.expand-negative-editor)');
  if (!editor) return;

  const img = referenceImages.value[index];
  if (!img) return;

  const selection = window.getSelection();
  if (!selection.rangeCount) return;
  const range = selection.getRangeAt(0);

  // 删除光标前的 @ 及之后的所有内容（兜底：即使已输入部分文字也全部清除）
  const node = range.startContainer;
  const offset = range.startOffset;
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent.substring(0, offset);
    const atIdx = text.lastIndexOf('@');
    if (atIdx !== -1) {
      range.setStart(node, atIdx);
      range.deleteContents();
    }
  }

  const tag = createReferenceTag(index);
  if (!tag) return;
  range.insertNode(tag);

  showReferenceSuggestions.value = false;
  hideSuggestionPreview();
  placeCursorAfter(editor, tag);
};

const showSuggestionPreview = (e, media, context) => {
  previewContext.value = context;
  previewData.show = true;
  previewData.src = media.src;
  previewData.type = media.type || 'image';
  updatePreviewPosition(e);
};

const hideSuggestionPreview = () => {
  previewContext.value = null;
  previewData.show = false;
  previewData.src = null;
};

const updatePreviewPosition = (e) => {
  if (!previewData.show) return;

  // 以事件源所在的 prompt-wrapper 为范围查找 .prompt-preview，避免取到其他区域的
  const wrapper = e.currentTarget.closest('.prompt-wrapper');
  const previewEl = wrapper ? wrapper.querySelector('.prompt-preview') : document.querySelector('.prompt-preview');
  if (previewEl) {
    const x = e.clientX + 15;
    const y = e.clientY + 15;
    previewEl.style.left = Math.min(x, window.innerWidth - 160) + 'px';
    previewEl.style.top = Math.min(y, window.innerHeight - 160) + 'px';
  }
};

const handleGalleryDragStart = (e, item) => {
  e.dataTransfer.setData('application/json', JSON.stringify(item));
  e.dataTransfer.effectAllowed = 'copy';
};

// ===== 提示词操作按钮 =====
const clearPrompt = () => {
  const editor = document.querySelector('.prompt-editor:not(.negative-editor):not(.expand-editor):not(.expand-negative-editor)');
  if (editor) editor.innerHTML = '';
};

const openExpandModal = () => {
  showExpandModal.value = true;
  setTimeout(() => {
    const mainEditor = document.querySelector('.prompt-editor:not(.negative-editor):not(.expand-editor):not(.expand-negative-editor)');
    const expandEditor = document.querySelector('.expand-editor');
    if (mainEditor && expandEditor) {
      expandEditor.innerHTML = mainEditor.innerHTML;
    }
  }, 0);
};

const clearExpandEditor = () => {
  const editor = document.querySelector('.expand-editor');
  if (editor) editor.innerHTML = '';
};

const confirmExpand = () => {
  const mainEditor = document.querySelector('.prompt-editor:not(.negative-editor):not(.expand-editor):not(.expand-negative-editor)');
  const expandEditor = document.querySelector('.expand-editor');
  if (mainEditor && expandEditor) {
    mainEditor.innerHTML = expandEditor.innerHTML;
  }
  showExpandModal.value = false;
};

const closeExpandModal = () => {
  showExpandModal.value = false;
};

// ===== 反向提示词操作按钮 =====
const clearNegativePrompt = () => {
  const editor = document.querySelector('.negative-editor');
  if (editor) editor.innerHTML = '';
};

const openExpandNegativeModal = () => {
  showExpandNegativeModal.value = true;
  setTimeout(() => {
    const mainEditor = document.querySelector('.negative-editor');
    const expandEditor = document.querySelector('.expand-negative-editor');
    if (mainEditor && expandEditor) {
      expandEditor.innerHTML = mainEditor.innerHTML;
    }
  }, 0);
};

const clearExpandNegativeEditor = () => {
  const editor = document.querySelector('.expand-negative-editor');
  if (editor) editor.innerHTML = '';
};

const confirmExpandNegative = () => {
  const mainEditor = document.querySelector('.negative-editor');
  const expandEditor = document.querySelector('.expand-negative-editor');
  if (mainEditor && expandEditor) {
    mainEditor.innerHTML = expandEditor.innerHTML;
  }
  showExpandNegativeModal.value = false;
};

const clearVideoPrompt = () => {
  const editor = document.querySelector('.video-prompt-editor');
  if (editor) editor.innerHTML = '';
};

const openVideoExpandModal = () => {
  showVideoExpandModal.value = true;
  setTimeout(() => {
    const mainEditor = document.querySelector('.video-prompt-editor');
    const expandEditor = document.querySelector('.expand-video-editor');
    if (mainEditor && expandEditor) {
      expandEditor.innerHTML = mainEditor.innerHTML;
    }
  }, 0);
};

const clearVideoExpandEditor = () => {
  const editor = document.querySelector('.expand-video-editor');
  if (editor) editor.innerHTML = '';
};

const confirmVideoExpand = () => {
  const mainEditor = document.querySelector('.video-prompt-editor');
  const expandEditor = document.querySelector('.expand-video-editor');
  if (mainEditor && expandEditor) {
    mainEditor.innerHTML = expandEditor.innerHTML;
  }
  showVideoExpandModal.value = false;
};

const closeVideoExpandModal = () => {
  showVideoExpandModal.value = false;
};

// ===== 视频反向提示词 =====
const clearVideoNegativePrompt = () => {
  const editor = document.querySelector('.video-negative-editor');
  if (editor) editor.innerHTML = '';
};

const openVideoNegativeExpandModal = () => {
  showVideoNegativeExpandModal.value = true;
  setTimeout(() => {
    const mainEditor = document.querySelector('.video-negative-editor');
    const expandEditor = document.querySelector('.expand-video-negative-editor');
    if (mainEditor && expandEditor) {
      expandEditor.innerHTML = mainEditor.innerHTML;
    }
  }, 0);
};

const clearVideoNegativeExpandEditor = () => {
  const editor = document.querySelector('.expand-video-negative-editor');
  if (editor) editor.innerHTML = '';
};

const confirmVideoNegativeExpand = () => {
  const mainEditor = document.querySelector('.video-negative-editor');
  const expandEditor = document.querySelector('.expand-video-negative-editor');
  if (mainEditor && expandEditor) {
    mainEditor.innerHTML = expandEditor.innerHTML;
  }
  showVideoNegativeExpandModal.value = false;
};

const closeVideoNegativeExpandModal = () => {
  showVideoNegativeExpandModal.value = false;
};

const handleGalleryDragOver = (e) => {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'copy';
};

// ===== 参考音频拖放 =====
const handleAudioDrop = (e) => {
  e.preventDefault();
  const files = e.dataTransfer.files;
  if (files && files.length > 0) {
    const file = files[0];
    if (file.type.startsWith('audio/') || /\.(mp3|wav|m4a|aac|flac|ogg)$/i.test(file.name)) {
      const reader = new FileReader();
      reader.onload = (event) => {
        audioRef.value = { src: event.target.result, name: file.name };
      };
      reader.readAsDataURL(file);
    }
  }
};

// ===== 视频Tab 提示词 @ 引用（仅多参考模式） =====
const handleVideoPromptInput = (e, mode = 'main') => {
  // 仅多参考模式下才有 @ 引用功能
  if (frameMode.value !== 'multi') return;

  const targetRef = mode === 'expand' ? showExpandVideoRefSuggestions : showVideoRefSuggestions;

  const editor = e.target;
  const text = editor.innerText || '';
  const lastAtIndex = text.lastIndexOf('@');
  if (lastAtIndex !== -1 && allVideoRefMedia.value.length > 0) {
    const afterAt = text.substring(lastAtIndex + 1);
    if (!afterAt.match(/\S/)) {
      targetRef.value = true;
      return;
    }
  }
  targetRef.value = false;

  // 自动替换 @参考图N / @参考视频N 为标签
  const regex = /@(参考图|参考视频)(\d+)/g;
  let match;
  while ((match = regex.exec(text)) !== null) {
    const typeLabel = match[1]; // '参考图' | '参考视频'
    const type = typeLabel === '参考图' ? 'image' : 'video';
    const num = parseInt(match[2]) - 1;

    const filtered = multiRefMedia.filter((m) => m.type === type);
    if (num >= 0 && num < filtered.length) {
      const targetMedia = filtered[num];
      const node = findTextNodeWithPattern(editor, match[0]);
      if (node) {
        const idx = node.textContent.indexOf(match[0]);
        const after = node.textContent.substring(idx + match[0].length);
        node.textContent = node.textContent.substring(0, idx);

        const tag = createVideoRefTag(targetMedia, match[0]);
        if (tag) {
          node.parentNode.insertBefore(tag, node.nextSibling);
          if (after) {
            const afterNode = document.createTextNode(after);
            node.parentNode.insertBefore(afterNode, tag.nextSibling);
            placeCursorAfter(editor, afterNode);
          } else {
            placeCursorAfter(editor, tag);
          }
        }
      }
      break;
    }
  }
};

const handleVideoPromptKeydown = (e, mode = 'main') => {
  if (frameMode.value !== 'multi') return;

  const targetRef = mode === 'expand' ? showExpandVideoRefSuggestions : showVideoRefSuggestions;

  if (e.key === '@') {
    setTimeout(() => {
      if (allVideoRefMedia.value.length > 0) {
        targetRef.value = true;
      }
    }, 0);
  } else if (e.key === 'Escape') {
    targetRef.value = false;
    hideSuggestionPreview();
  }
};

const handleVideoPromptKeyup = (e, mode = 'main') => {
  // keyup fires after character is inserted — reliable fallback for @ detection
  if (frameMode.value !== 'multi') return;

  const targetRef = mode === 'expand' ? showExpandVideoRefSuggestions : showVideoRefSuggestions;

  if (e.key === '@' && allVideoRefMedia.value.length > 0) {
    targetRef.value = true;
  }
};

function createVideoRefTag(media, labelText) {
  if (!media) return null;
  const tag = document.createElement('span');
  tag.className = 'reference-tag';
  tag.contentEditable = 'false';
  tag.setAttribute('data-type', media.type);
  Object.assign(tag.style, {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    padding: '2px 6px',
    background: '#2a2a2a',
    border: '1px solid #00ff88',
    borderRadius: '4px',
    margin: '0 2px',
    cursor: 'pointer',
    verticalAlign: 'middle',
  });

  if (media.type === 'image') {
    const imgEl = document.createElement('img');
    imgEl.src = media.src;
    imgEl.alt = labelText;
    imgEl.draggable = false;
    Object.assign(imgEl.style, {
      width: '18px', height: '18px', objectFit: 'cover', borderRadius: '2px', pointerEvents: 'none',
    });
    tag.appendChild(imgEl);
  } else {
    const vidEl = document.createElement('video');
    vidEl.src = media.src;
    vidEl.muted = true;
    vidEl.playsInline = true;
    Object.assign(vidEl.style, {
      width: '18px', height: '18px', objectFit: 'cover', borderRadius: '2px', pointerEvents: 'none',
    });
    tag.appendChild(vidEl);
  }

  const textSpan = document.createElement('span');
  textSpan.className = 'reference-tag-text';
  textSpan.textContent = labelText;
  Object.assign(textSpan.style, {
    fontSize: '12px', lineHeight: '18px', color: '#00ff88', whiteSpace: 'nowrap',
  });
  tag.appendChild(textSpan);

  tag.addEventListener('mouseenter', (e) => {
    previewData.show = true;
    previewData.src = media.src;
    updatePreviewPosition(e);
  });
  tag.addEventListener('mouseleave', () => {
    previewData.show = false;
    previewData.src = null;
  });
  tag.addEventListener('mousemove', updatePreviewPosition);

  return tag;
}

const insertVideoRef = (globalIndex, e) => {
  const wrapper = e ? e.currentTarget.closest('.prompt-wrapper') : null;
  const editor = wrapper
    ? (wrapper.querySelector('.video-prompt-editor') || wrapper.querySelector('.expand-video-editor'))
    : document.querySelector('.video-prompt-editor');
  if (!editor) return;

  const media = allVideoRefMedia.value[globalIndex];
  if (!media) return;

  const selection = window.getSelection();
  if (!selection.rangeCount) return;
  const range = selection.getRangeAt(0);

  const node = range.startContainer;
  const offset = range.startOffset;
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent.substring(0, offset);
    const atIdx = text.lastIndexOf('@');
    if (atIdx !== -1) {
      range.setStart(node, atIdx);
      range.deleteContents();
    }
  }

  const tag = createVideoRefTag(media, media.label);
  if (!tag) return;
  range.insertNode(tag);

  showVideoRefSuggestions.value = false;
  hideSuggestionPreview();
  placeCursorAfter(editor, tag);
};

const ratios = [
  { label: '1:1', value: '1:1' },
  { label: '3:2', value: '3:2' },
  { label: '4:3', value: '4:3' },
  { label: '16:9', value: '16:9' },
  { label: '9:16', value: '9:16' },
];

const qualities = [
  { label: '1', value: 1 },
  { label: '2', value: 2 },
  { label: '3', value: 3 },
  { label: '4', value: 4 },
  { label: '5', value: 5 },
];

const galleryImages = [
  { src: ceshiImage, title: 'ceshi', time: '刚刚' },
  { src: ceshi2Image, title: 'ceshi2', time: '刚刚' },
  { src: ceshi3Mp4, title: 'ceshi3.mp4', time: '刚刚', type: 'video' },
];
</script>

<style scoped lang="scss" src="./index.scss"></style>
