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
              <span class="reference-count" :class="{ 'is-over': imageRefOverLimit }"
                >{{ referenceImages.length }}/{{ selectedModel.maxReferences }}</span
              >
            </div>
            <div class="reference-section" @dragover.prevent @drop="handleDrop">
              <p class="reference-tip">
                点击 [+] 或拖放添加参考图（最多
                {{
                  selectedModel.maxReferences
                }}
                张，可从右侧会话/历史缩略图拖入复用）；可拖动缩略图调整顺序、点 ↻ 覆盖上传；在提示词中输入 @ 可引用已上传的图。
              </p>
              <div class="reference-grid">
                <div
                  v-for="(img, index) in referenceImages"
                  :key="img.src + index"
                  class="reference-item"
                  :class="{
                    inactive: index >= selectedModel.maxReferences,
                    dragging: dragState.list === 'image' && dragState.index === index,
                  }"
                  draggable="true"
                  @dragstart="onRefDragStart($event, 'image', index)"
                  @dragend="onRefDragEnd"
                  @mouseenter="showPreview(index)"
                  @mouseleave="hidePreview"
                  @mousemove="updatePreviewPosition"
                >
                  <img :src="img.src" :alt="`参考图${index + 1}`" class="reference-image" draggable="false" />
                  <span class="reference-name">参考图{{ index + 1 }}</span>
                  <button class="replace-ref-btn" title="覆盖上传" @click.stop="openImageUpload(index)">
                    ↻
                  </button>
                  <button class="remove-btn" @click.stop="removeReference(index)">×</button>
                </div>
                <div
                  v-if="referenceImages.length < selectedModel.maxReferences"
                  class="reference-item add-reference-box"
                  @click="openImageUpload()"
                >
                  <span class="add-icon">+</span>
                </div>
              </div>
              <div v-if="previewImage" class="preview-tooltip">
                <img :src="previewImage" class="preview-img" />
              </div>
            </div>
            <!-- 超限提示：超出部分保留但不参与生成 -->
            <div v-if="imageRefOverLimit" class="model-status-tip warning">
              当前模型图片超出上限（{{ selectedModel.maxReferences }} 张）。超出部分已保留，暂不参与生成。切换回支持更多参考图的模型后将自动恢复。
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
                :style="suggestionStyle"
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
                  :key="media.src + idx"
                  class="ref-media-item"
                  :class="{
                    inactive: mediaInactive(idx),
                    dragging: dragState.list === 'media' && dragState.index === idx,
                  }"
                  draggable="true"
                  @dragstart="onRefDragStart($event, 'media', idx)"
                  @dragend="onRefDragEnd"
                  @mouseenter="(e) => showMediaPreview(media, e)"
                  @mouseleave="hideMediaPreview"
                  @mousemove="updateMediaPreviewPos"
                >
                  <img v-if="media.type === 'image'" :src="media.src" class="ref-media-thumb" draggable="false" />
                  <video v-else :src="media.src" class="ref-media-thumb" muted playsinline draggable="false" />
                  <span class="ref-media-badge" :class="media.type">
                    <svg v-if="media.type === 'video'" width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                    <svg v-else width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M21 19V5c0-1.1-.9-2-2-2H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2zM8.5 13.5l2.5 3.01L14.5 12l4.5 6H5l3.5-4.5z"/></svg>
                  </span>
                  <span class="ref-media-name">{{ media.type === 'image' ? '参考图' : '参考视频' }}{{ multiRefMedia.filter((m, j) => m.type === media.type && j <= idx).length }}</span>
                  <button class="replace-ref-btn" title="覆盖上传" @click.stop="openMultiRefUpload(idx)">↻</button>
                  <button class="frame-remove-btn" @click.stop="removeMultiRefMedia(idx)">×</button>
                </div>
                <div v-if="canAddMoreMultiRef()" class="ref-media-item add-media-box" @click="openMultiRefUpload()">
                  <span class="add-icon">+</span>
                  <span class="add-label">添加图片/视频</span>
                </div>
              </div>
              <!-- 超限提示：超出部分保留但不参与生成 -->
              <div v-if="mediaOverLimit" class="model-status-tip warning">
                当前模型{{ mediaOverLimitText }}超出上限。超出部分已保留，暂不参与生成。切换回支持更多参考图/视频的模型后将自动恢复。
              </div>

              <!-- 参考音频 — 多参考Tab内；仅官方支持音频输入的模型展示（能力与校验口径见 VIDEO_AUDIO_CAPS） -->
              <template v-if="showAudioRef">
                <div class="section-title" style="margin-top: 14px;">
                  参考音频（可选）
                  <span class="reference-count" :class="{ 'is-over': audioOverLimit }">{{ audioRefs.length }}/{{ MAX_AUDIO_REFS }}</span>
                </div>
                <div class="audio-ref-section" @dragover.prevent @drop="handleAudioDrop">
                  <p class="audio-ref-desc">{{ audioDesc }}</p>
                  <div class="audio-ref-list">
                    <div
                      v-for="(audio, idx) in audioRefs"
                      :key="audio.src + idx"
                      class="audio-ref-chip"
                      :class="{
                        playing: playingAudioIndex === idx,
                        'is-over': idx >= MAX_AUDIO_REFS,
                        dragging: dragState.list === 'audio' && dragState.index === idx,
                      }"
                      draggable="true"
                      @dragstart="onRefDragStart($event, 'audio', idx)"
                      @dragend="onRefDragEnd"
                    >
                      <button
                        class="audio-play-btn"
                        :title="playingAudioIndex === idx ? '暂停' : '试听'"
                        @click.stop="toggleAudioPlay(idx)"
                      >
                        <svg v-if="playingAudioIndex === idx" width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>
                        <svg v-else width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                      </button>
                      <span class="audio-ref-name" :title="audio.name">{{ audio.name }}</span>
                      <span class="audio-ref-tag">音频{{ idx + 1 }}</span>
                      <button class="replace-ref-btn" title="覆盖上传" @click.stop="openAudioUpload(idx)">↻</button>
                      <button class="audio-remove-btn" title="移除" @click.stop="removeAudioRef(idx)">×</button>
                    </div>
                    <div v-if="audioRefs.length < MAX_AUDIO_REFS" class="audio-ref-add" @click="openAudioUpload()">
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>
                      <span>添加音频</span>
                    </div>
                  </div>
                  <p v-if="audioError" class="audio-ref-error">{{ audioError }}</p>
                  <p v-else-if="audioOverLimit" class="audio-ref-warn">
                    当前模型音频超出上限（最多 {{ MAX_AUDIO_REFS }} 条）。超出部分已保留，暂不参与生成。切换回支持更多参考音频的模型后将自动恢复。
                  </p>
                  <p v-else-if="audioNeedsVisual" class="audio-ref-error">参考音频须与至少 1 张参考图或 1 个参考视频同时使用（不可仅音频）</p>
                </div>
              </template>
            </div>
          </div>

          <!-- 提示词 -->
          <div class="config-section">
            <div class="section-title">提示词</div>
            <div class="prompt-wrapper">
              <div
                contenteditable="true"
                class="prompt-editor video-prompt-editor"
                :placeholder="frameMode === 'multi' ? '文生视频：描述镜头与主体动态、场景与节奏（运镜、时长感）；输入 @ 可引用已上传的参考图、参考视频或参考音频。' : '文生视频：描述镜头与主体动态、场景与节奏（运镜、时长感）；无需参考帧。'"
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
                :style="suggestionStyle"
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
                  <video v-else-if="media.type === 'video'" :src="media.src" class="suggestion-image" muted />
                  <span v-else class="suggestion-audio-icon">♪</span>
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
              <img v-if="item.type !== 'video'" :src="item.src" :alt="item.title" class="gallery-image" draggable="false" />
              <div v-else class="gallery-video-thumb">
                <video :src="item.src" class="gallery-video-preview" muted preload="metadata" draggable="false" />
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
              :style="suggestionStyle"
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
              :placeholder="frameMode === 'multi' ? '文生视频：描述镜头与主体动态、场景与节奏（运镜、时长感）；输入 @ 可引用已上传的参考图、参考视频或参考音频。' : '文生视频：描述镜头与主体动态、场景与节奏（运镜、时长感）；无需参考帧。'"
              @input="(e) => handleVideoPromptInput(e, 'expand')"
              @keydown="(e) => handleVideoPromptKeydown(e, 'expand')"
              @keyup="(e) => handleVideoPromptKeyup(e, 'expand')"
              @blur="showExpandVideoRefSuggestions = false; hideSuggestionPreview()"
            ></div>
            <div
              v-if="frameMode === 'multi' && showExpandVideoRefSuggestions && allVideoRefMedia.length > 0"
              class="reference-suggestions video-ref-suggestions"
              :style="suggestionStyle"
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
                <video v-else-if="media.type === 'video'" :src="media.src" class="suggestion-image" muted />
                <span v-else class="suggestion-audio-icon">♪</span>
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
import { reactive, ref, computed, watch, onMounted, onUnmounted } from 'vue';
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

// 参考音频能力口径（2026-12-03 按官方文档核实）
// - 豆包 Seedance 2.0 / 2.0 Fast：全模态参考入口，最多 3 段、单段 2–15s、总时长 ≤15s、单文件 ≤15MB，仅 mp3/wav，且不可仅音频
// - 万相 i2V（2.5 / 2.6 / 2.7）：input.audio_url（2.7 为 media[].driving_audio）单条，3–30s、≤15MB，仅 mp3/wav，用于音画同步（不传则自动配音）
// 其余模型官方无音频输入能力（Veo 仅「音频生成」；Seedance 1.5 Pro、万相 2.2 KF2V / T2V 系列无音频入口）→ 不展示参考音频区
const VIDEO_AUDIO_CAPS = {
  102: { maxRefs: 3, formats: ['mp3', 'wav'], maxSizeMB: 15, minDuration: 2, maxDuration: 15, totalDuration: 15, requiresVisual: true },
  103: { maxRefs: 3, formats: ['mp3', 'wav'], maxSizeMB: 15, minDuration: 2, maxDuration: 15, totalDuration: 15, requiresVisual: true },
  105: { maxRefs: 1, formats: ['mp3', 'wav'], maxSizeMB: 15, minDuration: 3, maxDuration: 30, totalDuration: 30, requiresVisual: true },
  107: { maxRefs: 1, formats: ['mp3', 'wav'], maxSizeMB: 15, minDuration: 3, maxDuration: 30, totalDuration: 30, requiresVisual: true },
  109: { maxRefs: 1, formats: ['mp3', 'wav'], maxSizeMB: 15, minDuration: 3, maxDuration: 30, totalDuration: 30, requiresVisual: true },
};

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

// 参考音频 — 仅多参考Tab使用；能力按当前视频模型分档，官方无音频输入的模型整块不展示
const audioCaps = computed(() => VIDEO_AUDIO_CAPS[selectedVideoModel.value?.id] || null);
const showAudioRef = computed(() => !!audioCaps.value);
const MAX_AUDIO_REFS = computed(() => audioCaps.value?.maxRefs || 0);
const audioAccept = computed(() => (audioCaps.value?.formats || []).map((f) => `.${f}`).join(','));
const audioDesc = computed(() => {
  const caps = audioCaps.value;
  if (!caps) return '';
  const formats = caps.formats.map((f) => f.toUpperCase()).join(' / ');
  const totalPart = caps.maxRefs > 1 ? `；总时长 ≤ ${caps.totalDuration} 秒` : '';
  return `可选，最多 ${caps.maxRefs} 条；须与至少 1 张参考图或 1 个参考视频同时使用（不可仅音频）。格式：${formats}；单段 ${caps.minDuration}–${caps.maxDuration} 秒${totalPart}；单文件 ≤ ${caps.maxSizeMB} MB（时长以后端校验为准）。`;
});
const audioError = ref(''); // 音频校验提示（只报最先命中一条）
const audioRefs = reactive([]); // { src, name, duration }[]
const playingAudioIndex = ref(-1);
let audioPlayer = null;

const stopAudioPlay = () => {
  if (audioPlayer) {
    audioPlayer.pause();
    audioPlayer = null;
  }
  playingAudioIndex.value = -1;
};

const toggleAudioPlay = (index) => {
  const item = audioRefs[index];
  if (!item) return;
  if (playingAudioIndex.value === index) {
    stopAudioPlay();
    return;
  }
  stopAudioPlay();
  audioPlayer = new Audio(item.src);
  audioPlayer.onended = () => {
    playingAudioIndex.value = -1;
    audioPlayer = null;
  };
  audioPlayer.play();
  playingAudioIndex.value = index;
};

// 官方口径：参考音频不可单独使用（须与至少 1 张参考图或 1 个参考视频同时提交）
const audioNeedsVisual = computed(
  () => !!audioCaps.value && audioRefs.length > 0 && !multiRefMedia.some((m) => m.type === 'image' || m.type === 'video')
);

// 切模型时不清理已上传的音频（与图片/视频一致），超限只提示并标红
const audioOverLimit = computed(() => !!audioCaps.value && audioRefs.length > MAX_AUDIO_REFS.value);
const audioOverCount = computed(() => Math.max(0, audioRefs.length - MAX_AUDIO_REFS.value));

watch(selectedVideoModel, () => {
  audioError.value = '';
  if (!audioCaps.value) stopAudioPlay();
});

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

// ===== 引用建议列表：跟随光标定位（默认贴光标下方，空间不足时向上翻转）=====
const suggestionPos = reactive({ left: 0, top: 0 });
const suggestionStyle = computed(() => ({
  left: `${suggestionPos.left}px`,
  top: `${suggestionPos.top}px`,
}));

const SUGGESTION_LIST_HEIGHT = 232;
const SUGGESTION_WIDTH = 260;

function updateSuggestionPos() {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount) return;
  const range = sel.getRangeAt(0).cloneRange();
  let rect = range.getBoundingClientRect();
  if (!rect || (!rect.width && !rect.height)) {
    // 空行 / 折叠光标的兜底：插一个临时零宽标记量位置，量完立刻移除
    const marker = document.createElement('span');
    marker.textContent = '\u200B';
    range.insertNode(marker);
    rect = marker.getBoundingClientRect();
    marker.remove();
  }
  if (!rect || (!rect.left && !rect.top)) return;

  const gap = 6;
  const spaceBelow = window.innerHeight - rect.bottom;
  const top =
    spaceBelow < SUGGESTION_LIST_HEIGHT + gap
      ? Math.max(8, rect.top - SUGGESTION_LIST_HEIGHT - gap)
      : rect.bottom + gap;

  suggestionPos.left = Math.max(8, Math.min(rect.left, window.innerWidth - SUGGESTION_WIDTH - 8));
  suggestionPos.top = top;
}

watch(
  () => showReferenceSuggestions.value || showVideoRefSuggestions.value || showExpandVideoRefSuggestions.value,
  (visible) => {
    if (visible) setTimeout(updateSuggestionPos, 0);
  }
);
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

// 多参考Tab所有参考媒体（用于 @ 建议列表，含参考音频）
const allVideoRefMedia = computed(() => {
  const imageAndVideo = multiRefMedia.map((m, i) => {
    const imgIdx = multiRefMedia.filter((x, j) => x.type === 'image' && j <= i).length;
    const vidIdx = multiRefMedia.filter((x, j) => x.type === 'video' && j <= i).length;
    return {
      ...m,
      // refItem 指回原始素材对象：标签靠它做稳定关联（删除/替换/排序时能找回对应标签）
      refItem: m,
      label: m.type === 'image' ? `@参考图${imgIdx}` : `@参考视频${vidIdx}`,
      num: m.type === 'image' ? imgIdx : vidIdx,
    };
  });
  const audios = audioRefs.map((m, i) => ({
    ...m,
    refItem: m,
    type: 'audio',
    label: `@参考音频${i + 1}`,
    num: i + 1,
  }));
  return [...imageAndVideo, ...audios];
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
  document.addEventListener('dragstart', handleGlobalDragStart, true);
  document.addEventListener('drop', handleRefDropGuard, true);
  document.addEventListener('dragend', handleRefDragEndGlobal, true);
  applyModelDefaults(selectedModel.value);
});

onUnmounted(() => {
  document.removeEventListener('click', handleClickOutsideSettings, true);
  document.removeEventListener('dragstart', handleGlobalDragStart, true);
  document.removeEventListener('drop', handleRefDropGuard, true);
  document.removeEventListener('dragend', handleRefDragEndGlobal, true);
});

// ===== 统一参考图标签创建 =====
function createReferenceTag(index) {
  const img = referenceImages.value[index];
  if (!img) return null;

  const tag = document.createElement('span');
  tag.className = 'reference-tag';
  tag.contentEditable = 'false';
  tag.setAttribute('data-index', String(index));
  // 与素材对象稳定关联：排序 / 覆盖上传 / 删除后仍能定位到这条素材
  tag._refItem = img;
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

  const imgEl = createRefThumb(img);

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
  // 光标停在零宽空格「之前」：这样一次 Backspace 就能删掉整个标签
  // （若停在零宽空格之后，第一次 Backspace 删掉的是看不见的零宽空格，需要按两次）
  range.setStart(space, 0);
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

// 覆盖上传：记录要替换的下标（-1 = 追加）
const pendingReplaceIndex = ref(-1);

const openImageUpload = (replaceIndex = -1) => {
  pendingReplaceIndex.value = replaceIndex;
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
  const replaceIndex = pendingReplaceIndex.value;
  pendingReplaceIndex.value = -1;
  if (files) {
    Array.from(files).forEach((file, i) => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = (event) => {
        const item = { src: event.target.result, name: file.name };
        if (replaceIndex >= 0 && i === 0 && referenceImages.value[replaceIndex]) {
          // 覆盖上传：原地替换，引用这条素材的标签同步刷新
          const target = referenceImages.value[replaceIndex];
          Object.assign(target, item);
          refreshRefTags(target);
        } else if (referenceImages.value.length < maxRefs) {
          referenceImages.value.push(item);
        }
      };
      reader.readAsDataURL(file);
    });
  }
  e.target.value = '';
};

const handleDrop = (e) => {
  e.preventDefault();
  // 内部拖拽排序优先（不当作外部文件拖入）
  if (reorderByDrop(e, 'image')) return;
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

// ===== 参考资源通用：超限（保留但不参与生成）、拖拽排序、覆盖上传、标签联动 =====
// 标签与素材用「素材对象本身」关联（等价于稳定 id）：排序 / 覆盖上传后仍指向同一条素材。
const dragState = reactive({ list: '', index: -1 });
const imageRefOverLimit = computed(
  () => referenceImages.value.length > (selectedModel.value.maxReferences || 0)
);
const mediaOverLimitImages = computed(
  () => multiRefMedia.filter((m) => m.type === 'image').length > multiMaxImages.value
);
const mediaOverLimitVideos = computed(
  () => multiRefMedia.filter((m) => m.type === 'video').length > multiMaxVideos.value
);
const mediaOverLimit = computed(() => mediaOverLimitImages.value || mediaOverLimitVideos.value);
const mediaOverLimitText = computed(() =>
  [mediaOverLimitImages.value ? '图片' : '', mediaOverLimitVideos.value ? '视频' : '']
    .filter(Boolean)
    .join('、')
);

// 多参考条目是否超出该类型的上限（按类型内序号判断）
const mediaInactive = (idx) => {
  const media = multiRefMedia[idx];
  if (!media) return false;
  const orderInType = multiRefMedia.filter((m, j) => m.type === media.type && j <= idx).length;
  return media.type === 'image'
    ? orderInType > multiMaxImages.value
    : orderInType > multiMaxVideos.value;
};

// 按 list 名取数组（image=图片Tab参考图 / media=多参考 / audio=参考音频）
const refListOf = (list) => {
  if (list === 'image') return referenceImages.value;
  if (list === 'media') return multiRefMedia;
  return audioRefs;
};

// 拖动来源标记：只要是从素材/记录图上开始拖的，就不允许把内容落进提示词输入框
let refMediaDragging = false;

const REF_EDITOR_SELECTOR =
  '.prompt-editor, .video-prompt-editor, .expand-editor, .expand-video-editor, .negative-editor, .expand-negative-editor, .expand-video-negative-editor, [contenteditable="true"]';

// 兜底一：禁止浏览器原生「拖图片/视频」——要拖素材必须由带 draggable="true" 的容器发起
function handleGlobalDragStart(e) {
  const target = e.target;
  if (!target) return;
  const tag = target.tagName;
  if (tag === 'IMG' || tag === 'VIDEO') e.preventDefault();
}

// 兜底二：提示词输入框不接受任何图片/文件拖放（也不接受素材排序拖拽）
function handleRefDropGuard(e) {
  const target = e.target;
  if (!target || !target.closest || !target.closest(REF_EDITOR_SELECTOR)) return;
  const types = e.dataTransfer ? Array.from(e.dataTransfer.types || []) : [];
  const looksLikeMedia =
    types.includes('Files') || types.includes('text/html') || types.includes('text/uri-list');
  if (refMediaDragging || looksLikeMedia) {
    e.preventDefault();
    e.stopPropagation();
    refMediaDragging = false;
  }
}

// 拖拽结束（无论落在哪里）都复位标记
function handleRefDragEndGlobal() {
  refMediaDragging = false;
}

const onRefDragStart = (e, list, index) => {
  refMediaDragging = true;
  dragState.list = list;
  dragState.index = index;
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move';
    // 先清掉浏览器默认拖拽负载（图片 URL / text/html），否则拖到提示词输入框会被默认插入
    e.dataTransfer.clearData();
    e.dataTransfer.setData('application/x-ref-reorder', `${list}:${index}`);
    e.dataTransfer.setData('text/plain', '');
  }
};

const onRefDragEnd = () => {
  dragState.list = '';
  dragState.index = -1;
};

// 按指针落点算插入位（网格按行、纵向列表按列都能用）
const computeDropIndex = (items, x, y) => {
  for (let i = 0; i < items.length; i += 1) {
    const r = items[i].getBoundingClientRect();
    if (y < r.bottom && (y < r.top || x < r.left + r.width / 2)) return i;
  }
  return items.length;
};

const REF_ORDER_SELECTOR = {
  image: '.reference-item:not(.add-reference-box)',
  media: '.ref-media-item:not(.add-media-box)',
  audio: '.audio-ref-chip',
};

const REF_LABEL_BY_TYPE = { image: '参考图', video: '参考视频', audio: '参考音频' };

// 排序后重排提示词里标签的编号（标签跟着素材走）
const renumberRefTags = (list) => {
  const arr = refListOf(list);
  document.querySelectorAll('.reference-tag').forEach((tag) => {
    const media = tag._refItem;
    if (!media) return;
    const idx = arr.indexOf(media);
    if (idx < 0) return;
    const label =
      list === 'image'
        ? `参考图${idx + 1}`
        : `${REF_LABEL_BY_TYPE[media.type] || '参考'}${arr.filter((m, i) => m.type === media.type && i <= idx).length}`;
    const textSpan = tag.querySelector('.reference-tag-text');
    if (textSpan && textSpan.textContent !== label) textSpan.textContent = label;
  });
};

// 内部拖拽排序；返回 true 表示这次 drop 已被排序消费（不再当作外部文件拖入）
const reorderByDrop = (e, list) => {
  const raw = e.dataTransfer ? e.dataTransfer.getData('application/x-ref-reorder') : '';
  if (!raw) return false;
  onRefDragEnd();
  const [fromList, fromRaw] = raw.split(':');
  if (fromList !== list) return true;
  const from = Number(fromRaw);
  const arr = refListOf(list);
  const container = e.currentTarget;
  if (!container || from < 0 || from >= arr.length) return true;
  const items = Array.from(container.querySelectorAll(REF_ORDER_SELECTOR[list]));
  let to = computeDropIndex(items, e.clientX, e.clientY);
  if (from < to) to -= 1;
  if (to === from || to < 0) return true;
  const [item] = arr.splice(from, 1);
  arr.splice(to, 0, item);
  renumberRefTags(list);
  return true;
};

// 标签里的缩略图：图 / 视频 / 音频（♪）三态
const createRefThumb = (media) => {
  const thumbStyle = {
    width: '18px',
    height: '18px',
    objectFit: 'cover',
    borderRadius: '2px',
    pointerEvents: 'none',
  };
  if (media.type === 'image') {
    const el = document.createElement('img');
    el.src = media.src;
    el.draggable = false;
    Object.assign(el.style, thumbStyle);
    return el;
  }
  if (media.type === 'video') {
    const el = document.createElement('video');
    el.src = media.src;
    el.muted = true;
    el.playsInline = true;
    Object.assign(el.style, thumbStyle);
    return el;
  }
  const el = document.createElement('span');
  el.className = 'ref-tag-audio-icon';
  el.textContent = '♪';
  Object.assign(el.style, {
    width: '18px',
    height: '18px',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '13px',
    color: '#00ff88',
    background: 'rgba(0, 255, 136, 0.12)',
    borderRadius: '2px',
    pointerEvents: 'none',
  });
  return el;
};

// 覆盖上传后刷新提示词里对应标签的缩略图（保留标签文字与位置）
const refreshRefTags = (media) => {
  document.querySelectorAll('.reference-tag').forEach((tag) => {
    if (tag._refItem !== media) return;
    const oldThumb = tag.querySelector('img, video, .ref-tag-audio-icon');
    const newThumb = createRefThumb(media);
    if (oldThumb && newThumb) oldThumb.replaceWith(newThumb);
    else if (newThumb) tag.insertBefore(newThumb, tag.firstChild);
  });
};

// 素材被删除后，把提示词里引用它的标签置为「引用已删除」态
const markTagsRemoved = (media) => {
  if (!media) return;
  document.querySelectorAll('.reference-tag').forEach((tag) => {
    if (tag._refItem !== media) return;
    tag.classList.add('removed');
    tag.classList.remove('inactive');
    tag.removeAttribute('data-type');
    delete tag._refItem;
    const thumb = tag.querySelector('img, video, .ref-tag-audio-icon');
    if (thumb) thumb.remove();
    const textSpan = tag.querySelector('.reference-tag-text');
    if (textSpan) {
      textSpan.textContent = '引用已删除';
      textSpan.style.color = '#9e9e9e';
    }
    Object.assign(tag.style, {
      border: '1px dashed #6a6a6a',
      background: '#232323',
      cursor: 'default',
    });
    // 克隆替换一次，摘掉缩略图预览等旧监听
    if (tag.parentNode) tag.parentNode.replaceChild(tag.cloneNode(true), tag);
  });
};

const handleMultiRefDrop = (e) => {
  e.preventDefault();
  // 内部拖拽排序优先（不当作外部文件拖入）
  if (reorderByDrop(e, 'media')) return;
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
const openMultiRefUpload = (replaceIndex = -1) => {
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
      const replaceInner = e.target._replaceIndex ?? -1;
      Array.from(files).forEach((file, i) => {
        const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|gif|bmp|webp|svg|tiff?)(\?.*)?$/i.test(file.name);
        const isVideo = file.type.startsWith('video/') || /\.(mp4|webm|ogg|mov|avi|mkv|flv|wmv|m4v|3gp)(\?.*)?$/i.test(file.name);
        if (!isImage && !isVideo) return;
        // 覆盖上传：原地替换第 replaceInner 条（保留位置），引用它的标签同步刷新
        if (replaceInner >= 0 && i === 0 && multiRefMedia[replaceInner]) {
          const target = multiRefMedia[replaceInner];
          const replaceReader = new FileReader();
          replaceReader.onload = (event) => {
            Object.assign(target, {
              type: isImage ? 'image' : 'video',
              src: event.target.result,
              name: file.name,
            });
            refreshRefTags(target);
          };
          replaceReader.readAsDataURL(file);
          return;
        }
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
      e.target._replaceIndex = -1;
      e.target.value = '';
    };
    fileInputForMulti.value = input;
  }
  fileInputForMulti.value._replaceIndex = replaceIndex;
  fileInputForMulti.value.click();
};

const removeMultiRefMedia = (index) => {
  const [removed] = multiRefMedia.splice(index, 1);
  hideMediaPreview();
  hideSuggestionPreview();
  markTagsRemoved(removed);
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
// 官方口径的时长限制要读音频元数据才能判断
const probeAudioDuration = (src) =>
  new Promise((resolve) => {
    const probe = new Audio();
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => resolve(Number.isFinite(probe.duration) ? Math.round(probe.duration) : 0);
    probe.onerror = () => resolve(0);
    probe.src = src;
  });

// 读取 + 按当前模型口径校验 + 入列（只报最先命中的一条）
const addAudioRef = (file, replaceIndex = -1) => {
  audioError.value = '';
  const caps = audioCaps.value;
  if (!caps) {
    audioError.value = `「${selectedVideoModel.value?.name || '当前模型'}」不支持参考音频`;
    return;
  }
  const isReplace = replaceIndex >= 0 && !!audioRefs[replaceIndex];
  if (!isReplace && audioRefs.length >= caps.maxRefs) {
    audioError.value = `「${selectedVideoModel.value.name}」最多 ${caps.maxRefs} 条参考音频`;
    return;
  }
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (!caps.formats.includes(ext)) {
    audioError.value = `仅支持 ${caps.formats.map((f) => f.toUpperCase()).join(' / ')} 格式`;
    return;
  }
  if (file.size > caps.maxSizeMB * 1024 * 1024) {
    audioError.value = `单文件需 ≤ ${caps.maxSizeMB} MB（当前 ${(file.size / 1024 / 1024).toFixed(1)} MB）`;
    return;
  }
  const reader = new FileReader();
  reader.onload = (event) => {
    const src = event.target.result;
    probeAudioDuration(src).then((duration) => {
      if (duration && (duration < caps.minDuration || duration > caps.maxDuration)) {
        audioError.value = `单段时长需 ${caps.minDuration}–${caps.maxDuration} 秒（当前 ${duration} 秒）`;
        return;
      }
      const others = audioRefs.reduce(
        (sum, item, i) => sum + (isReplace && i === replaceIndex ? 0 : (item.duration || 0)),
        0
      );
      const total = others + duration;
      if (total > caps.totalDuration) {
        audioError.value = `音频总时长需 ≤ ${caps.totalDuration} 秒（当前合计 ${total} 秒）`;
        return;
      }
      if (isReplace) {
        // 覆盖上传：原地替换，引用这条素材的标签同步刷新
        const target = audioRefs[replaceIndex];
        Object.assign(target, { src, name: file.name, duration });
        refreshRefTags(target);
      } else {
        audioRefs.push({ src, name: file.name, duration });
      }
    });
  };
  reader.readAsDataURL(file);
};

const openAudioUpload = (replaceIndex = -1) => {
  if (!audioCaps.value) return;
  const isReplace = replaceIndex >= 0 && !!audioRefs[replaceIndex];
  if (!isReplace && audioRefs.length >= MAX_AUDIO_REFS.value) {
    audioError.value = `最多 ${MAX_AUDIO_REFS.value} 条参考音频`;
    return;
  }
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = audioAccept.value;
  input.style.display = 'none';
  input.onchange = (e) => {
    const file = e.target.files[0];
    if (file) addAudioRef(file, replaceIndex);
    e.target.value = '';
  };
  document.body.appendChild(input);
  input.click();
  setTimeout(() => document.body.removeChild(input), 0);
};

const removeAudioRef = (index) => {
  if (playingAudioIndex.value === index) {
    stopAudioPlay();
  } else if (playingAudioIndex.value > index) {
    playingAudioIndex.value -= 1;
  }
  const [removed] = audioRefs.splice(index, 1);
  audioError.value = '';
  markTagsRemoved(removed);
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
  const [removed] = referenceImages.value.splice(index, 1);
  markTagsRemoved(removed);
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
  if (media.type === 'audio') {
    hideSuggestionPreview();
    return;
  }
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
  refMediaDragging = true;
  e.dataTransfer.clearData();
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
  // 内部拖拽排序优先（不当作外部文件拖入）
  if (reorderByDrop(e, 'audio')) return;
  if (!audioCaps.value) return;
  const files = Array.from(e.dataTransfer.files || []);
  files.forEach((file) => addAudioRef(file));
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

  // 自动替换 @参考图N / @参考视频N / @参考音频N 为标签
  const regex = /@(参考图|参考视频|参考音频)(\d+)/g;
  let match;
  while ((match = regex.exec(text)) !== null) {
    const typeLabel = match[1]; // '参考图' | '参考视频' | '参考音频'
    const type = typeLabel === '参考图' ? 'image' : typeLabel === '参考视频' ? 'video' : 'audio';
    const num = parseInt(match[2]) - 1;

    const filtered = type === 'audio' ? audioRefs : multiRefMedia.filter((m) => m.type === type);
    if (num >= 0 && num < filtered.length) {
      const targetMedia = type === 'audio' ? { ...filtered[num], type: 'audio', refItem: filtered[num] } : filtered[num];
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
  // 与素材对象稳定关联：排序 / 覆盖上传 / 删除后仍能定位到这条素材
  tag._refItem = media.refItem || media;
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

  tag.appendChild(createRefThumb(media));

  const textSpan = document.createElement('span');
  textSpan.className = 'reference-tag-text';
  textSpan.textContent = labelText;
  Object.assign(textSpan.style, {
    fontSize: '12px', lineHeight: '18px', color: '#00ff88', whiteSpace: 'nowrap',
  });
  tag.appendChild(textSpan);

  if (media.type !== 'audio') {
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
  }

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
