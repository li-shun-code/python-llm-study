<template>
  <div :class="['st-root', { 'is-dark': isDark }]">
    <!-- 顶部极简工具栏 -->
    <header class="st-topbar">
      <div class="st-topbar-left">
        <a :href="resolveLink('/agent-lab/')" class="st-back-link" title="返回场景实验室总览">
          ← 返回文档
        </a>
        <span class="st-vdiv"></span>
        <button
          type="button"
          class="st-icon-btn st-desktop-only"
          :class="{ active: showLeft }"
          title="切换左侧关卡目录"
          @click="showLeft = !showLeft"
        >
          目录
        </button>
        <span class="st-brand">场景实验室</span>
        <span class="st-progress-pill">{{ completedIds.length }} / {{ totalScenes }}</span>
      </div>

      <div class="st-topbar-right">
        <!-- 运行模式切换（沙盒 / 真模型） -->
        <div class="st-seg">
          <button
            type="button"
            :class="['st-seg-btn', { active: runMode === 'mock' }]"
            @click="runMode = 'mock'"
          >
            本地沙盒
          </button>
          <button
            type="button"
            :class="['st-seg-btn', { active: runMode === 'real' }]"
            @click="switchToRealMode"
          >
            <span :class="['st-dot', realModelCfg ? 'on' : 'off']"></span>
            {{ realModelCfg ? realModelCfg.model : "真模型" }}
          </button>
        </div>

        <button
          type="button"
          class="st-icon-btn"
          title="配置真模型 API Key"
          @click="showModelModal = true"
        >
          模型配置
        </button>
        <button
          type="button"
          class="st-icon-btn"
          title="备份或恢复通关进度"
          @click="showBackupModal = true"
        >
          备份
        </button>
        <button
          type="button"
          class="st-icon-btn"
          :title="isDark ? '切换浅色模式' : '切换暗色模式'"
          @click="toggleTheme"
        >
          {{ isDark ? "浅色" : "暗色" }}
        </button>
        <button
          type="button"
          class="st-icon-btn st-desktop-only"
          :class="{ active: showRight }"
          title="切换右侧原理与代码面板"
          @click="showRight = !showRight"
        >
          教程与代码
        </button>
      </div>
    </header>

    <!-- 移动端三视图切换条 -->
    <nav class="st-mobile-nav">
      <button
        type="button"
        :class="['st-mnav-btn', { active: mobilePane === 'catalog' }]"
        @click="mobilePane = 'catalog'"
      >
        关卡目录 ({{ completedIds.length }}/{{ totalScenes }})
      </button>
      <button
        type="button"
        :class="['st-mnav-btn', { active: mobilePane === 'stage' }]"
        @click="mobilePane = 'stage'"
      >
        交互实验台
      </button>
      <button
        type="button"
        :class="['st-mnav-btn', { active: mobilePane === 'inspector' }]"
        @click="mobilePane = 'inspector'"
      >
        原理与源码
      </button>
    </nav>

    <!-- 主体三栏工作台 -->
    <div class="st-workspace">
      <!-- 左栏：20 关目录 -->
      <aside
        v-show="showLeft || mobilePane === 'catalog'"
        :class="['st-sidebar', { 'm-active': mobilePane === 'catalog' }]"
      >
        <div class="st-side-head">
          <input
            v-model.trim="searchQuery"
            type="search"
            class="st-search"
            placeholder="搜索关卡、关键词..."
          />
          <div class="st-side-filter">
            <button
              type="button"
              :class="['st-filter-btn', { active: filterMode === 'all' }]"
              @click="filterMode = 'all'"
            >
              全部 ({{ totalScenes }})
            </button>
            <button
              type="button"
              :class="['st-filter-btn', { active: filterMode === 'todo' }]"
              @click="filterMode = 'todo'"
            >
              未通关 ({{ totalScenes - completedIds.length }})
            </button>
          </div>
          <div class="st-prog-track">
            <div class="st-prog-fill" :style="{ width: progressPct + '%' }"></div>
          </div>
        </div>

        <div class="st-side-list">
          <div v-for="group in filteredArcGroups" :key="group.arc" class="st-arc-group">
            <div class="st-arc-title">{{ group.arc }}</div>
            <button
              v-for="sc in group.scenes"
              :key="sc.id"
              type="button"
              :class="[
                'st-scene-item',
                {
                  active: sc.id === currentScene.id,
                  done: completedIds.includes(sc.id),
                },
              ]"
              @click="selectScene(sc.id)"
            >
              <span class="st-scene-num">{{ sc.num }}</span>
              <span class="st-scene-name">{{ sc.title }}</span>
              <span v-if="completedIds.includes(sc.id)" class="st-scene-check" aria-label="已通关">✓</span>
            </button>
          </div>

          <div v-if="!filteredArcGroups.length" class="st-side-empty">
            没有匹配的关卡
          </div>
        </div>
      </aside>

      <!-- 中栏：交互实验台 -->
      <main :class="['st-stage', { 'm-active': mobilePane === 'stage' }]">
        <!-- 关卡标题栏 -->
        <div class="st-stage-head">
          <div class="st-stage-meta">
            <span class="st-kicker">第 {{ currentScene.num }} / {{ totalScenes }} 关</span>
            <code class="st-class-chip">{{ currentScene.className }}</code>
            <span :class="['st-prio', currentScene.priority.startsWith('A') ? 'a' : 'b']">
              {{ currentScene.priority }}
            </span>
            <a :href="resolveLink(currentScene.docPath)" class="st-stage-doc">
              {{ currentScene.docLabel }} ↗
            </a>
          </div>
          <h1 class="st-stage-title">{{ currentScene.title }}</h1>
          <p class="st-stage-sub">{{ currentScene.subtitle }}</p>
        </div>

        <!-- 简洁控制条 -->
        <div class="st-controls">
          <div class="st-controls-left">
            <div v-if="currentExtra" class="st-guard-seg">
              <button
                type="button"
                :class="['st-guard-btn on', { active: guardEnabled }]"
                :disabled="isRunning"
                @click="guardEnabled = true"
              >
                机制开启
              </button>
              <button
                type="button"
                :class="['st-guard-btn off', { active: !guardEnabled }]"
                :disabled="isRunning"
                @click="guardEnabled = false"
              >
                翻车对照
              </button>
            </div>

            <button
              v-if="currentExtra"
              type="button"
              class="st-ctrl-btn accent"
              :disabled="isRunning"
              title="用同一句输入并行对比「翻车对照」与「机制开启」"
              @click="runAbCompare"
            >
              A/B 一键对照
            </button>

            <button
              type="button"
              :class="['st-ctrl-btn', { active: showTuning }]"
              @click="showTuning = !showTuning"
            >
              参数与提示词
              <span v-if="isCustomPrompt" class="st-tiny-dot"></span>
            </button>
          </div>

          <div class="st-controls-right">
            <span v-if="memoryBadge" class="st-mem-pill">{{ memoryBadge }}</span>
            <button
              type="button"
              class="st-ctrl-btn"
              :disabled="isRunning || (!messages.length && !memoryBadge)"
              @click="clearConversation"
            >
              清空会话
            </button>
          </div>
        </div>

        <!-- 折叠面板：参数与 System Prompt（结构清爽，2 列布局） -->
        <div v-if="showTuning" class="st-tuning-panel">
          <div class="st-tuning-grid">
            <!-- 左列：本关实时参数 -->
            <div class="st-tuning-col">
              <div class="st-tuning-head">
                <span>实时可调参数</span>
                <button type="button" class="st-link-btn" @click="resetKnobs">重置</button>
              </div>
              <div v-if="currentExtra && currentExtra.knobs.length" class="st-knobs-list">
                <div v-for="knob in currentExtra.knobs" :key="knob.key" class="st-knob">
                  <div class="st-knob-row">
                    <label :for="'k-' + knob.key">{{ knob.label }}</label>
                    <span v-if="knob.type === 'range'" class="st-knob-val">
                      {{ knobValues[knob.key] }}{{ knob.unit ? ` ${knob.unit}` : "" }}
                    </span>
                  </div>
                  <input
                    v-if="knob.type === 'range'"
                    :id="'k-' + knob.key"
                    v-model.number="knobValues[knob.key]"
                    type="range"
                    :min="knob.min"
                    :max="knob.max"
                    :step="knob.step"
                    class="st-range"
                    :disabled="isRunning"
                  />
                  <select
                    v-else-if="knob.type === 'select'"
                    :id="'k-' + knob.key"
                    v-model="knobValues[knob.key]"
                    class="st-select"
                    :disabled="isRunning"
                  >
                    <option v-for="opt in knob.options" :key="opt.value" :value="opt.value">
                      {{ opt.label }}
                    </option>
                  </select>
                  <input
                    v-else
                    :id="'k-' + knob.key"
                    v-model="knobValues[knob.key]"
                    type="text"
                    class="st-text-input"
                    :disabled="isRunning"
                  />
                  <div v-if="knob.tip" class="st-knob-tip">{{ knob.tip }}</div>
                </div>
              </div>
              <div v-else class="st-knob-tip">本关暂无额外可调参数，可直接修改右侧 System Prompt 测试。</div>
            </div>

            <!-- 右列：System Prompt 与会话状态 -->
            <div class="st-tuning-col">
              <div class="st-tuning-head">
                <span>System Prompt（直连真模型时原样发送）</span>
                <button
                  v-if="isCustomPrompt"
                  type="button"
                  class="st-link-btn"
                  @click="resetSystemPrompt"
                >
                  恢复默认
                </button>
              </div>
              <textarea
                v-model="customSystemPrompt"
                rows="4"
                class="st-prompt-box"
                :disabled="isRunning || !guardEnabled"
                :placeholder="guardEnabled ? currentScene.realSystemPrompt : '翻车对照模式固定使用无约束裸提示词'"
              ></textarea>
              <div v-if="Object.keys(sessionState.userProfile).length" class="st-state-chip">
                长期画像：<code>{{ JSON.stringify(sessionState.userProfile) }}</code>
              </div>
            </div>
          </div>
        </div>

        <!-- 实时执行流水线（常驻单行，不藏在抽屉里） -->
        <div class="st-pipeline">
          <div class="st-pipe-nodes">
            <template v-for="(step, idx) in currentScene.flowSteps" :key="step">
              <span
                :class="[
                  'st-pipe-node',
                  {
                    active: activeFlowIdx === idx,
                    done: activeFlowIdx > idx,
                    broken: !guardEnabled && activeFlowIdx >= idx && activeFlowIdx >= 0,
                  },
                ]"
              >
                <span class="st-pipe-idx">{{ idx + 1 }}</span>
                <span>{{ step }}</span>
              </span>
              <span v-if="idx < currentScene.flowSteps.length - 1" class="st-pipe-arrow">→</span>
            </template>
          </div>
          <div class="st-speed-pills">
            <button
              v-for="sp in SPEEDS"
              :key="sp.key"
              type="button"
              :class="['st-speed-btn', { active: speedKey === sp.key }]"
              @click="speedKey = sp.key"
            >
              {{ sp.label }}
            </button>
          </div>
        </div>

        <!-- 对话与实验结果流 -->
        <div ref="feedRef" class="st-feed">
          <!-- 空状态引导卡片 -->
          <div v-if="!messages.length" class="st-empty">
            <div class="st-empty-card">
              <div class="st-empty-cap">{{ currentScene.addedCapability }}</div>
              <div v-if="currentExtra" class="st-ab-preview">
                <div class="st-ab-col off">
                  <div class="st-ab-head">翻车对照</div>
                  <p>{{ currentExtra.abLabels.offDesc }}</p>
                </div>
                <div class="st-ab-col on">
                  <div class="st-ab-head">机制开启</div>
                  <p>{{ currentExtra.abLabels.onDesc }}</p>
                </div>
              </div>
              <div class="st-empty-prompts">
                <div class="st-empty-label">点击下方示例立即运行，或点击上方「A/B 一键对照」：</div>
                <div class="st-prompt-list">
                  <button
                    v-for="(p, pi) in currentScene.samplePrompts"
                    :key="pi"
                    type="button"
                    class="st-sample-card"
                    :disabled="isRunning"
                    @click="runWithPrompt(p)"
                  >
                    <span class="st-sample-idx">示例 {{ pi + 1 }}</span>
                    <span class="st-sample-text">{{ p }}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <!-- 消息流 -->
          <template v-for="msg in messages" :key="msg.id">
            <!-- 用户消息 -->
            <div v-if="msg.kind === 'user'" class="st-msg-user-wrap">
              <div class="st-msg-user">{{ msg.content }}</div>
            </div>

            <!-- 普通 AI 回复卡片 -->
            <article v-else-if="msg.kind === 'assistant'" class="st-msg-ai">
              <div class="st-ai-head">
                <div class="st-ai-tags">
                  <span class="st-ai-name">{{ currentScene.className }}</span>
                  <span :class="['st-badge', msg.guardEnabled ? 'ok' : 'danger']">
                    {{ msg.guardEnabled ? "机制开启" : "翻车对照" }}
                  </span>
                  <span class="st-badge neutral">
                    {{ msg.runMode === "real" ? `真模型 · ${msg.modelName || ""}` : "本地沙盒" }}
                  </span>
                </div>
                <span v-if="msg.totalMs" class="st-latency">{{ msg.totalMs }} ms</span>
              </div>

              <div
                class="st-ai-body"
                v-html="msg.content ? renderMarkdown(msg.content) : '<span class=\'st-typing\'>正在执行智能体流水线...</span>'"
              ></div>

              <!-- 底部折叠抽屉按钮 -->
              <div v-if="msg.trace.length || msg.exchanges.length" class="st-ai-drawers-bar">
                <button
                  v-if="msg.trace.length"
                  type="button"
                  :class="['st-drawer-toggle', { open: msg.openDrawer === 'trace' }]"
                  @click="toggleMsgDrawer(msg, 'trace')"
                >
                  执行轨迹 ({{ msg.trace.length }} 步)
                </button>
                <button
                  v-if="msg.exchanges.length"
                  type="button"
                  :class="['st-drawer-toggle', { open: msg.openDrawer === 'http' }]"
                  @click="toggleMsgDrawer(msg, 'http')"
                >
                  HTTP / SSE 报文 ({{ msg.exchanges.length }} 次请求)
                </button>
              </div>

              <!-- 抽屉 1：执行轨迹 -->
              <div v-if="msg.openDrawer === 'trace' && msg.trace.length" class="st-trace-box">
                <div v-for="(st, si) in msg.trace" :key="si" class="st-trace-row">
                  <span :class="['st-phase', 'p-' + st.phase]">{{ phaseLabel(st.phase) }}</span>
                  <div class="st-trace-main">
                    <div class="st-trace-top">
                      <strong>{{ st.label }}</strong>
                      <span class="st-trace-ms">{{ st.ms }}ms</span>
                    </div>
                    <div class="st-trace-detail">{{ st.detail }}</div>
                  </div>
                </div>
              </div>

              <!-- 抽屉 2：HTTP / SSE 请求与响应报文 -->
              <div v-if="msg.openDrawer === 'http' && msg.exchanges.length" class="st-http-box">
                <div class="st-http-bar">
                  <div class="st-http-attempts">
                    <button
                      v-for="(ex, ei) in msg.exchanges"
                      :key="ei"
                      type="button"
                      :class="['st-att-btn', { active: msg.selectedExchange === ei }]"
                      @click="msg.selectedExchange = ei"
                    >
                      #{{ ex.attempt }} {{ ex.label }}
                    </button>
                  </div>
                  <div class="st-http-subtabs">
                    <button
                      type="button"
                      :class="['st-att-btn', { active: msg.httpSide === 'request' }]"
                      @click="msg.httpSide = 'request'"
                    >
                      Request
                    </button>
                    <button
                      type="button"
                      :class="['st-att-btn', { active: msg.httpSide === 'response' }]"
                      @click="msg.httpSide = 'response'"
                    >
                      Response{{ activeExchange(msg)?.response.isStream ? " (SSE)" : "" }}
                    </button>
                    <button
                      type="button"
                      class="st-att-btn"
                      @click="copyExchange(msg)"
                    >
                      {{ copiedMsgId === msg.id ? "已复制" : "复制" }}
                    </button>
                  </div>
                </div>

                <div v-if="activeExchange(msg)" class="st-http-meta">
                  <span>{{ activeExchange(msg)!.request.method }} {{ activeExchange(msg)!.request.url }}</span>
                  <span>
                    HTTP {{ activeExchange(msg)!.response.status || "..." }} ·
                    {{ activeExchange(msg)!.response.latencyMs }}ms
                  </span>
                </div>

                <pre
                  v-if="activeExchange(msg)"
                  class="st-http-pre"
                ><code v-html="formatExchangeBody(msg)"></code></pre>
              </div>
            </article>

            <!-- A/B 双栏对照卡片 -->
            <section v-else-if="msg.kind === 'ab'" class="st-ab-card">
              <div class="st-ab-card-head">
                <span class="st-ai-name">A/B 同输入机制对照</span>
                <span class="st-badge neutral">{{ msg.runMode === "real" ? "真模型直连" : "本地沙盒" }}</span>
              </div>
              <div class="st-ab-grid">
                <div class="st-ab-pane off">
                  <div class="st-ab-pane-head">
                    <span class="st-badge danger">翻车对照</span>
                    <span v-if="msg.offMs" class="st-latency">{{ msg.offMs }} ms</span>
                  </div>
                  <div
                    class="st-ai-body"
                    v-html="msg.offContent ? renderMarkdown(msg.offContent) : '<span class=\'st-typing\'>运行翻车对照中...</span>'"
                  ></div>
                  <details v-if="msg.offTrace.length" class="st-ab-trace">
                    <summary>查看翻车轨迹 ({{ msg.offTrace.length }} 步)</summary>
                    <div class="st-trace-box compact">
                      <div v-for="(st, si) in msg.offTrace" :key="si" class="st-trace-row">
                        <span :class="['st-phase', 'p-' + st.phase]">{{ phaseLabel(st.phase) }}</span>
                        <div class="st-trace-main">
                          <div class="st-trace-top"><strong>{{ st.label }}</strong><span class="st-trace-ms">{{ st.ms }}ms</span></div>
                          <div class="st-trace-detail">{{ st.detail }}</div>
                        </div>
                      </div>
                    </div>
                  </details>
                </div>

                <div class="st-ab-pane on">
                  <div class="st-ab-pane-head">
                    <span class="st-badge ok">机制开启</span>
                    <span v-if="msg.onMs" class="st-latency">{{ msg.onMs }} ms</span>
                  </div>
                  <div
                    class="st-ai-body"
                    v-html="msg.onContent ? renderMarkdown(msg.onContent) : '<span class=\'st-typing\'>运行机制开启中...</span>'"
                  ></div>
                  <details v-if="msg.onTrace.length" class="st-ab-trace">
                    <summary>查看护栏轨迹 ({{ msg.onTrace.length }} 步)</summary>
                    <div class="st-trace-box compact">
                      <div v-for="(st, si) in msg.onTrace" :key="si" class="st-trace-row">
                        <span :class="['st-phase', 'p-' + st.phase]">{{ phaseLabel(st.phase) }}</span>
                        <div class="st-trace-main">
                          <div class="st-trace-top"><strong>{{ st.label }}</strong><span class="st-trace-ms">{{ st.ms }}ms</span></div>
                          <div class="st-trace-detail">{{ st.detail }}</div>
                        </div>
                      </div>
                    </div>
                  </details>
                </div>
              </div>
            </section>
          </template>
        </div>

        <!-- 底部输入区 -->
        <div class="st-composer">
          <div v-if="messages.length" class="st-quick-chips">
            <button
              v-for="(p, pi) in currentScene.samplePrompts"
              :key="pi"
              type="button"
              class="st-chip"
              :disabled="isRunning"
              @click="runWithPrompt(p)"
            >
              {{ p }}
            </button>
          </div>
          <div class="st-input-row">
            <input
              v-model="promptInput"
              type="text"
              class="st-input"
              placeholder="输入测试消息，按 Enter 运行..."
              :disabled="isRunning"
              @keydown.enter="runCurrentScene"
            />
            <button
              v-if="isRunning"
              type="button"
              class="st-send-btn stop"
              @click="stopRunning"
            >
              停止
            </button>
            <button
              v-else
              type="button"
              :class="['st-send-btn', { danger: !guardEnabled }]"
              @click="runCurrentScene"
            >
              {{ guardEnabled ? "运行" : "看翻车" }}
            </button>
          </div>
          <div v-if="statusHint" class="st-status-line">{{ statusHint }}</div>
        </div>
      </main>

      <!-- 右栏：扁平四标签原理/源码/改Bug/自测面板 -->
      <div
        v-show="showRight || mobilePane === 'inspector'"
        :class="['st-right-wrap', { 'm-active': mobilePane === 'inspector' }]"
      >
        <StudioInspectorPane
          :scene="currentScene"
          :extra="currentExtra"
          :tutorial="currentTutorial"
          :doc-href="resolveLink(currentScene.docPath)"
          :is-done="completedIds.includes(currentScene.id)"
          :has-prev="currentIndex > 0"
          :has-next="currentIndex < totalScenes - 1"
          @prev="goOffset(-1)"
          @next="goOffset(1)"
          @toggle-done="toggleDone(currentScene.id)"
        />
      </div>
    </div>

    <!-- 弹窗组件：真模型配置 + 进度备份 -->
    <StudioModals
      :show-model-modal="showModelModal"
      :show-backup-modal="showBackupModal"
      :initial-config="realModelCfg"
      :completed-count="completedIds.length"
      :total-scenes="totalScenes"
      :backup-notice="backupNotice"
      @close-model="showModelModal = false"
      @save-model="saveModelConfig"
      @clear-model="clearModelConfig"
      @close-backup="showBackupModal = false"
      @export-backup="exportBackup"
      @import-backup="importBackup"
      @reset-progress="resetProgress"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import { withBase } from "vuepress/client";
import { AGENT_SCENES, type AgentScene, type LabTraceStep } from "./agentLabData";
import { AGENT_LAB_EXTRAS, type SceneLabExtra } from "./agentLabExtras";
import { AGENT_LAB_TUTORIALS, type StepTutorial } from "./agentLabTutorials";
import {
  buildDynamicMock,
  createEmptySessionState,
  executeRealBrowserFetch,
  migrateCompletedIds,
  resolveSceneId,
  type LabExchangePatch,
  type LabHttpExchange,
  type RealModelConfig,
} from "./agentLabEngine";
import { highlightCode } from "./codeHighlight";
import StudioInspectorPane from "./StudioInspectorPane.vue";
import StudioModals from "./StudioModals.vue";

const LAB_DONE_KEY = "py_llm_study_lab_done_v1";
const STUDIO_CFG_KEY = "py_llm_study_studio_cfg_v1";
const AI_CFG_KEY = "py_llm_study_ai_cfg_v1";
const THEME_KEY = "py_llm_study_studio_theme_v1";

const SPEEDS = [
  { key: "slow", label: "0.5x", stepMs: 1100, charStep: 3, charMs: 24 },
  { key: "normal", label: "1x", stepMs: 560, charStep: 5, charMs: 16 },
  { key: "fast", label: "2x", stepMs: 180, charStep: 12, charMs: 10 },
] as const;

interface UserMsg {
  id: string;
  kind: "user";
  content: string;
}

interface AssistantMsg {
  id: string;
  kind: "assistant";
  content: string;
  guardEnabled: boolean;
  runMode: "mock" | "real";
  modelName?: string;
  totalMs: number;
  trace: LabTraceStep[];
  exchanges: LabHttpExchange[];
  openDrawer: "" | "trace" | "http";
  selectedExchange: number;
  httpSide: "request" | "response";
}

interface AbMsg {
  id: string;
  kind: "ab";
  runMode: "mock" | "real";
  offContent: string;
  offTrace: LabTraceStep[];
  offMs: number;
  onContent: string;
  onTrace: LabTraceStep[];
  onMs: number;
}

type FeedMessage = UserMsg | AssistantMsg | AbMsg;

const totalScenes = AGENT_SCENES.length;
const currentSceneId = ref<string>(AGENT_SCENES[0].id);
const completedIds = ref<string[]>([]);
const isDark = ref<boolean>(false);

// 布局状态
const showLeft = ref<boolean>(true);
const showRight = ref<boolean>(true);
const mobilePane = ref<"catalog" | "stage" | "inspector">("stage");
const searchQuery = ref<string>("");
const filterMode = ref<"all" | "todo">("all");

// 实验台状态
const runMode = ref<"mock" | "real">("mock");
const guardEnabled = ref<boolean>(true);
const showTuning = ref<boolean>(false);
const speedKey = ref<"slow" | "normal" | "fast">("normal");
const promptInput = ref<string>("");
const customSystemPrompt = ref<string>("");
const knobValues = reactive<Record<string, any>>({});
const sessionState = reactive(createEmptySessionState());

const messages = ref<FeedMessage[]>([]);
const activeFlowIdx = ref<number>(-1);
const isRunning = ref<boolean>(false);
const statusHint = ref<string>("");
const copiedMsgId = ref<string>("");
const feedRef = ref<HTMLElement | null>(null);

// 弹窗与配置
const showModelModal = ref<boolean>(false);
const showBackupModal = ref<boolean>(false);
const realModelCfg = ref<RealModelConfig | null>(null);
const backupNotice = ref<string>("");

let activeAbortController: AbortController | null = null;
let runToken = 0;

const currentIndex = computed(() => {
  const idx = AGENT_SCENES.findIndex((s) => s.id === currentSceneId.value);
  return idx >= 0 ? idx : 0;
});
const currentScene = computed<AgentScene>(() => AGENT_SCENES[currentIndex.value]);
const currentExtra = computed<SceneLabExtra | undefined>(() => AGENT_LAB_EXTRAS[currentScene.value.id]);
const currentTutorial = computed<StepTutorial | undefined>(() => AGENT_LAB_TUTORIALS[currentScene.value.id]);
const currentSpeed = computed(() => SPEEDS.find((s) => s.key === speedKey.value) || SPEEDS[1]);
const progressPct = computed(() => Math.round((completedIds.value.length / totalScenes) * 100));

const isCustomPrompt = computed(() => {
  const cur = customSystemPrompt.value.trim();
  return Boolean(cur && cur !== currentScene.value.realSystemPrompt.trim());
});

const memoryBadge = computed(() => {
  const turns = Math.floor(sessionState.chatHistory.length / 2);
  const facts = Object.keys(sessionState.userProfile).length;
  if (turns > 0 && facts > 0) return `记忆 ${turns} 轮 · 画像 ${facts} 项`;
  if (turns > 0) return `记忆 ${turns} 轮`;
  if (facts > 0) return `长期画像 ${facts} 项`;
  return "";
});

const filteredArcGroups = computed(() => {
  const q = searchQuery.value.toLowerCase();
  const map = new Map<string, AgentScene[]>();
  for (const sc of AGENT_SCENES) {
    if (filterMode.value === "todo" && completedIds.value.includes(sc.id)) continue;
    if (
      q &&
      !sc.title.toLowerCase().includes(q) &&
      !sc.className.toLowerCase().includes(q) &&
      !sc.num.includes(q) &&
      !sc.subtitle.toLowerCase().includes(q)
    ) {
      continue;
    }
    if (!map.has(sc.arc)) map.set(sc.arc, []);
    map.get(sc.arc)!.push(sc);
  }
  return Array.from(map.entries()).map(([arc, scenes]) => ({ arc, scenes }));
});

function resolveLink(path: string): string {
  return withBase(path);
}

function resetKnobs() {
  Object.keys(knobValues).forEach((k) => delete knobValues[k]);
  if (currentExtra.value) {
    for (const k of currentExtra.value.knobs) {
      knobValues[k.key] = k.defaultValue;
    }
  }
}

function resetSystemPrompt() {
  customSystemPrompt.value = currentScene.value.realSystemPrompt;
}

function resetSessionState() {
  sessionState.chatHistory.splice(0, sessionState.chatHistory.length);
  Object.keys(sessionState.userProfile).forEach((k) => delete sessionState.userProfile[k]);
  sessionState.profileHistory.splice(0, sessionState.profileHistory.length);
}

function initSceneDefaults() {
  resetKnobs();
  customSystemPrompt.value = currentScene.value.realSystemPrompt;
  promptInput.value = "";
  messages.value = [];
  activeFlowIdx.value = -1;
  statusHint.value = "";
  guardEnabled.value = true;
  resetSessionState();
}

initSceneDefaults();

function syncHash(num: string) {
  if (typeof window === "undefined") return;
  const target = `#step${num}`;
  if (window.location.hash !== target) {
    window.history.replaceState(null, "", target);
    window.dispatchEvent(new Event("pwa-route-updated"));
  }
}

function selectScene(id: string) {
  stopRunning();
  currentSceneId.value = id;
  initSceneDefaults();
  syncHash(currentScene.value.num);
  mobilePane.value = "stage";
}

function goOffset(delta: number) {
  const nextIdx = currentIndex.value + delta;
  if (nextIdx >= 0 && nextIdx < AGENT_SCENES.length) {
    selectScene(AGENT_SCENES[nextIdx].id);
  }
}

function clearConversation() {
  stopRunning();
  messages.value = [];
  activeFlowIdx.value = -1;
  statusHint.value = "";
  resetSessionState();
}

function stopRunning() {
  runToken += 1;
  if (activeAbortController) {
    activeAbortController.abort();
    activeAbortController = null;
  }
  isRunning.value = false;
}

function toggleTheme() {
  isDark.value = !isDark.value;
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(THEME_KEY, isDark.value ? "dark" : "light");
    } catch {
      // 忽略
    }
  }
}

function loadModelConfig(): RealModelConfig | null {
  if (typeof window === "undefined") return null;
  for (const key of [STUDIO_CFG_KEY, AI_CFG_KEY]) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) continue;
      const cfg = JSON.parse(raw);
      if (cfg?.apiKey && cfg?.baseUrl && cfg?.model) {
        return {
          baseUrl: cfg.baseUrl,
          model: cfg.model,
          apiKey: cfg.apiKey,
          temperature: typeof cfg.temperature === "number" ? cfg.temperature : 0.3,
        };
      }
    } catch {
      // 忽略
    }
  }
  return null;
}

function switchToRealMode() {
  const cfg = realModelCfg.value || loadModelConfig();
  if (!cfg) {
    showModelModal.value = true;
    return;
  }
  realModelCfg.value = cfg;
  runMode.value = "real";
}

function saveModelConfig(cfg: RealModelConfig) {
  realModelCfg.value = cfg;
  runMode.value = "real";
  showModelModal.value = false;
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(STUDIO_CFG_KEY, JSON.stringify(cfg));
    } catch {
      // 忽略
    }
  }
}

function clearModelConfig() {
  realModelCfg.value = null;
  runMode.value = "mock";
  showModelModal.value = false;
  if (typeof window !== "undefined") {
    try {
      localStorage.removeItem(STUDIO_CFG_KEY);
    } catch {
      // 忽略
    }
  }
}

function persistDone() {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LAB_DONE_KEY, JSON.stringify(completedIds.value));
    window.dispatchEvent(new Event("study-progress-updated"));
  } catch {
    // 忽略
  }
}

function markDone(id: string) {
  if (!completedIds.value.includes(id)) {
    completedIds.value.push(id);
    persistDone();
  }
}

function toggleDone(id: string) {
  const idx = completedIds.value.indexOf(id);
  if (idx >= 0) completedIds.value.splice(idx, 1);
  else completedIds.value.push(id);
  persistDone();
}

function exportBackup() {
  if (typeof window === "undefined") return;
  const payload = {
    version: 2,
    exportedAt: new Date().toISOString(),
    completedIds: completedIds.value,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `agent-lab-progress-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  backupNotice.value = "已导出学习进度 JSON 文件。";
}

function importBackup(rawJson: string) {
  try {
    const data = JSON.parse(rawJson);
    const list = Array.isArray(data?.completedIds) ? data.completedIds : [];
    const validIds = new Set(AGENT_SCENES.map((s) => s.id));
    const { migrated } = migrateCompletedIds(list, validIds);
    completedIds.value = migrated;
    persistDone();
    backupNotice.value = `导入成功，已恢复 ${migrated.length} 关进度。`;
  } catch {
    backupNotice.value = "导入失败：JSON 格式不正确。";
  }
}

function resetProgress() {
  completedIds.value = [];
  persistDone();
  backupNotice.value = "已重置全部通关进度。";
}

async function scrollFeedToBottom() {
  await nextTick();
  if (feedRef.value) {
    feedRef.value.scrollTop = feedRef.value.scrollHeight;
  }
}

function phaseLabel(phase: LabTraceStep["phase"]): string {
  const dict: Record<LabTraceStep["phase"], string> = {
    input: "输入",
    thought: "思考",
    action: "行动",
    observation: "观察",
    guard: "护栏",
    answer: "输出",
  };
  return dict[phase] || phase;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderMarkdown(raw: string): string {
  if (!raw) return "";
  const blocks: string[] = [];
  let text = raw.replace(/\r\n/g, "\n");

  text = text.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (_m, lang, code) => {
    const idx = blocks.length;
    blocks.push(`<pre class="st-md-pre"><code>${highlightCode(code.replace(/\n$/, ""), lang)}</code></pre>`);
    return `@@BLOCK_${idx}@@`;
  });

  const inlineCodes: string[] = [];
  text = text.replace(/`([^`\n]+)`/g, (_m, code) => {
    const idx = inlineCodes.length;
    inlineCodes.push(`<code class="st-md-code">${escapeHtml(code)}</code>`);
    return `@@CODE_${idx}@@`;
  });

  text = escapeHtml(text);
  text = text.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/(^|\n)&gt;\s?(.+)/g, '$1<blockquote class="st-md-quote">$2</blockquote>');
  text = text.replace(/\n/g, "<br>");

  inlineCodes.forEach((html, i) => {
    text = text.replace(`@@CODE_${i}@@`, html);
  });
  blocks.forEach((html, i) => {
    text = text.replace(`@@BLOCK_${i}@@`, html);
  });
  return text;
}

function toggleMsgDrawer(msg: AssistantMsg, target: "trace" | "http") {
  msg.openDrawer = msg.openDrawer === target ? "" : target;
}

function activeExchange(msg: AssistantMsg): LabHttpExchange | undefined {
  return msg.exchanges[msg.selectedExchange] || msg.exchanges[0];
}

function formatExchangeBody(msg: AssistantMsg): string {
  const ex = activeExchange(msg);
  if (!ex) return "";
  if (msg.httpSide === "request") {
    return highlightCode(JSON.stringify({ headers: ex.request.headers, body: ex.request.body }, null, 2), "json");
  }
  if (ex.response.isStream && ex.response.streamChunks?.length) {
    return escapeHtml(ex.response.streamChunks.join("\n"));
  }
  return highlightCode(JSON.stringify(ex.response.body ?? {}, null, 2), "json");
}

async function copyExchange(msg: AssistantMsg) {
  const ex = activeExchange(msg);
  if (!ex || typeof navigator === "undefined" || !navigator.clipboard) return;
  const text =
    msg.httpSide === "request"
      ? JSON.stringify(ex.request, null, 2)
      : ex.response.isStream && ex.response.streamChunks?.length
        ? ex.response.streamChunks.join("\n")
        : JSON.stringify(ex.response.body ?? {}, null, 2);
  try {
    await navigator.clipboard.writeText(text);
    copiedMsgId.value = msg.id;
    setTimeout(() => {
      if (copiedMsgId.value === msg.id) copiedMsgId.value = "";
    }, 1500);
  } catch {
    // 忽略
  }
}

function applyExchangePatch(target: LabHttpExchange, patch: LabExchangePatch) {
  if (patch.status !== undefined) target.response.status = patch.status;
  if (patch.ok !== undefined) target.response.ok = patch.ok;
  if (patch.latencyMs !== undefined) target.response.latencyMs = patch.latencyMs;
  if (patch.isStream !== undefined) target.response.isStream = patch.isStream;
  if (patch.streaming !== undefined) target.response.streaming = patch.streaming;
  if (patch.body !== undefined) target.response.body = patch.body;
  if (patch.appendChunk !== undefined) {
    if (!target.response.streamChunks) target.response.streamChunks = [];
    target.response.streamChunks.push(patch.appendChunk);
  }
}

function runWithPrompt(p: string) {
  promptInput.value = p;
  runCurrentScene();
}

async function runCurrentScene() {
  const text = promptInput.value.trim() || currentScene.value.samplePrompts[0];
  if (!text || isRunning.value) return;

  promptInput.value = "";
  const sc = currentScene.value;
  const guard = guardEnabled.value;
  const mode = runMode.value;
  const myToken = ++runToken;

  isRunning.value = true;
  activeFlowIdx.value = 0;
  statusHint.value = "";

  messages.value.push({ id: `u-${Date.now()}`, kind: "user", content: text });

  const aiMsg = reactive<AssistantMsg>({
    id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind: "assistant",
    content: "",
    guardEnabled: guard,
    runMode: mode,
    modelName: mode === "real" ? realModelCfg.value?.model : undefined,
    totalMs: 0,
    trace: [],
    exchanges: [],
    openDrawer: "",
    selectedExchange: 0,
    httpSide: "request",
  });
  messages.value.push(aiMsg);
  await scrollFeedToBottom();

  const flowCount = sc.flowSteps.length;

  try {
    if (mode === "real" && realModelCfg.value) {
      activeAbortController = new AbortController();
      const res = await executeRealBrowserFetch({
        sc,
        text,
        guardEnabled: guard,
        knobValues,
        customSystemPrompt: customSystemPrompt.value,
        modelCfg: realModelCfg.value,
        state: sessionState,
        signal: activeAbortController.signal,
        onToken: (delta) => {
          if (myToken !== runToken) return;
          aiMsg.content += delta;
          scrollFeedToBottom();
        },
        onExchange: (ex) => {
          if (myToken !== runToken) return;
          aiMsg.exchanges.push(reactive({ ...ex, response: { ...ex.response, streamChunks: [...(ex.response.streamChunks || [])] } }));
          aiMsg.selectedExchange = aiMsg.exchanges.length - 1;
        },
        onExchangeUpdate: (index, patch) => {
          if (myToken !== runToken) return;
          const item = aiMsg.exchanges[index];
          if (item) applyExchangePatch(item, patch);
        },
        onStep: (step, flowIdx, hint) => {
          if (myToken !== runToken) return;
          aiMsg.trace.push(step);
          aiMsg.totalMs += step.ms;
          activeFlowIdx.value = flowIdx;
          statusHint.value = hint;
          scrollFeedToBottom();
        },
      });
      if (myToken !== runToken) return;
      if (!aiMsg.content) aiMsg.content = res.answer;
      aiMsg.totalMs = res.totalMs;
      activeFlowIdx.value = flowCount;
      statusHint.value = "";
      markDone(sc.id);
      return;
    }

    // 本地动态沙盒
    const { trace, answer, exchanges } = buildDynamicMock(
      sc,
      currentExtra.value,
      text,
      guard,
      knobValues,
      sessionState,
      customSystemPrompt.value,
      realModelCfg.value || undefined
    );

    for (let i = 0; i < trace.length; i++) {
      if (myToken !== runToken) return;
      const stepObj = trace[i];
      activeFlowIdx.value = Math.min(
        flowCount - 1,
        Math.round((i / Math.max(1, trace.length - 1)) * (flowCount - 1))
      );
      statusHint.value = `执行步骤 ${i + 1}/${trace.length}：${stepObj.label}`;
      aiMsg.trace.push(stepObj);
      aiMsg.totalMs += stepObj.ms;
      await scrollFeedToBottom();
      await new Promise((r) => setTimeout(r, currentSpeed.value.stepMs));
    }

    if (myToken !== runToken) return;
    aiMsg.exchanges = exchanges;
    aiMsg.selectedExchange = Math.max(0, exchanges.length - 1);
    activeFlowIdx.value = flowCount;
    statusHint.value = "";

    let idx = 0;
    while (idx < answer.length) {
      if (myToken !== runToken) return;
      const sp = currentSpeed.value;
      aiMsg.content += answer.slice(idx, idx + sp.charStep);
      idx += sp.charStep;
      await new Promise((r) => setTimeout(r, sp.charMs));
    }
    await scrollFeedToBottom();
    markDone(sc.id);
  } catch (err: any) {
    if (err?.name === "AbortError") {
      aiMsg.content += "\n\n（已手动停止生成）";
    } else {
      aiMsg.content = `请求失败：${err?.message || String(err)}（可检查模型配置或切回本地沙盒）`;
    }
  } finally {
    if (myToken === runToken) {
      isRunning.value = false;
      activeAbortController = null;
      statusHint.value = "";
    }
  }
}

async function runAbCompare() {
  const text = promptInput.value.trim() || currentScene.value.samplePrompts[0];
  if (!text || isRunning.value) return;

  promptInput.value = "";
  const sc = currentScene.value;
  const mode = runMode.value;
  const myToken = ++runToken;

  isRunning.value = true;
  activeFlowIdx.value = 0;
  statusHint.value = "正在运行 A/B 对照实验...";

  messages.value.push({ id: `u-${Date.now()}`, kind: "user", content: text });

  const abMsg = reactive<AbMsg>({
    id: `ab-${Date.now()}`,
    kind: "ab",
    runMode: mode,
    offContent: "",
    offTrace: [],
    offMs: 0,
    onContent: "",
    onTrace: [],
    onMs: 0,
  });
  messages.value.push(abMsg);
  await scrollFeedToBottom();

  try {
    if (mode === "real" && realModelCfg.value) {
      activeAbortController = new AbortController();
      const offRes = await executeRealBrowserFetch({
        sc,
        text,
        guardEnabled: false,
        knobValues,
        customSystemPrompt: customSystemPrompt.value,
        modelCfg: realModelCfg.value,
        state: createEmptySessionState(),
        signal: activeAbortController.signal,
        onToken: (d) => {
          if (myToken === runToken) abMsg.offContent += d;
        },
        onStep: (st) => {
          if (myToken === runToken) abMsg.offTrace.push(st);
        },
      });
      if (myToken !== runToken) return;
      abMsg.offMs = offRes.totalMs;
      if (!abMsg.offContent) abMsg.offContent = offRes.answer;

      const onRes = await executeRealBrowserFetch({
        sc,
        text,
        guardEnabled: true,
        knobValues,
        customSystemPrompt: customSystemPrompt.value,
        modelCfg: realModelCfg.value,
        state: sessionState,
        signal: activeAbortController.signal,
        onToken: (d) => {
          if (myToken === runToken) abMsg.onContent += d;
        },
        onStep: (st) => {
          if (myToken === runToken) abMsg.onTrace.push(st);
        },
      });
      if (myToken !== runToken) return;
      abMsg.onMs = onRes.totalMs;
      if (!abMsg.onContent) abMsg.onContent = onRes.answer;
      activeFlowIdx.value = sc.flowSteps.length;
      markDone(sc.id);
      return;
    }

    const offMock = buildDynamicMock(
      sc,
      currentExtra.value,
      text,
      false,
      knobValues,
      createEmptySessionState(),
      customSystemPrompt.value
    );
    const onMock = buildDynamicMock(
      sc,
      currentExtra.value,
      text,
      true,
      knobValues,
      sessionState,
      customSystemPrompt.value
    );

    abMsg.offTrace = offMock.trace;
    abMsg.offMs = offMock.trace.reduce((s, t) => s + t.ms, 0);
    abMsg.onTrace = onMock.trace;
    abMsg.onMs = onMock.trace.reduce((s, t) => s + t.ms, 0);

    const maxLen = Math.max(offMock.answer.length, onMock.answer.length);
    let idx = 0;
    while (idx < maxLen) {
      if (myToken !== runToken) return;
      const step = Math.max(6, currentSpeed.value.charStep * 2);
      if (idx < offMock.answer.length) abMsg.offContent += offMock.answer.slice(idx, idx + step);
      if (idx < onMock.answer.length) abMsg.onContent += onMock.answer.slice(idx, idx + step);
      idx += step;
      await new Promise((r) => setTimeout(r, currentSpeed.value.charMs));
    }
    activeFlowIdx.value = sc.flowSteps.length;
    await scrollFeedToBottom();
    markDone(sc.id);
  } catch (err: any) {
    if (err?.name !== "AbortError") {
      statusHint.value = `A/B 对照出错：${err?.message || String(err)}`;
    }
  } finally {
    if (myToken === runToken) {
      isRunning.value = false;
      activeAbortController = null;
      statusHint.value = "";
    }
  }
}

function applyHashScene() {
  if (typeof window === "undefined") return;
  const h = window.location.hash.replace(/^#/, "").trim();
  if (!h) return;
  const numMatch = h.match(/^step(\d{1,2})$/i);
  if (numMatch) {
    const padded = numMatch[1].padStart(2, "0");
    const found = AGENT_SCENES.find((s) => s.num === padded);
    if (found && found.id !== currentSceneId.value) {
      currentSceneId.value = found.id;
      initSceneDefaults();
    }
    return;
  }
  const resolved = resolveSceneId(h);
  const foundById = AGENT_SCENES.find((s) => s.id === resolved);
  if (foundById && foundById.id !== currentSceneId.value) {
    currentSceneId.value = foundById.id;
    initSceneDefaults();
  }
}

onMounted(() => {
  if (typeof window === "undefined") return;

  // 主题恢复
  try {
    const savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme === "dark") isDark.value = true;
    else if (savedTheme === "light") isDark.value = false;
    else isDark.value = document.documentElement.getAttribute("data-theme") === "dark";
  } catch {
    // 忽略
  }

  // 进度恢复与旧 ID 迁移
  try {
    const raw = localStorage.getItem(LAB_DONE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const validIds = new Set(AGENT_SCENES.map((s) => s.id));
        const { migrated, changed } = migrateCompletedIds(parsed, validIds);
        completedIds.value = migrated;
        if (changed) persistDone();
      }
    }
  } catch {
    // 忽略
  }

  // 模型配置恢复
  realModelCfg.value = loadModelConfig();

  // Hash 同步
  applyHashScene();
  window.addEventListener("hashchange", applyHashScene);
});

onBeforeUnmount(() => {
  stopRunning();
  if (typeof window !== "undefined") {
    window.removeEventListener("hashchange", applyHashScene);
  }
});

watch(
  () => currentSceneId.value,
  () => {
    statusHint.value = "";
  }
);
</script>

<style scoped>
/* ==================== 设计令牌（浅色默认 / 暗色覆盖） ==================== */
.st-root {
  --st-bg: #f8fafc;
  --st-surface: #ffffff;
  --st-surface-2: #f8fafc;
  --st-code-bg: #f8fafc;
  --st-border: #e2e8f0;
  --st-border-strong: #cbd5e1;
  --st-text: #0f172a;
  --st-text-2: #334155;
  --st-muted: #64748b;
  --st-accent: #2563eb;
  --st-accent-soft: #eff6ff;
  --st-ok-bg: #ecfdf5;
  --st-ok-border: #a7f3d0;
  --st-ok-text: #047857;
  --st-danger-bg: #fef2f2;
  --st-danger-border: #fecaca;
  --st-danger-text: #b91c1c;

  position: fixed;
  inset: 0;
  z-index: 40;
  display: flex;
  flex-direction: column;
  background: var(--st-bg);
  color: var(--st-text);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "PingFang SC", "Hiragino Sans GB", sans-serif;
  -webkit-font-smoothing: antialiased;
}

.st-root.is-dark {
  --st-bg: #0b0f17;
  --st-surface: #111827;
  --st-surface-2: #161f30;
  --st-code-bg: #0d1320;
  --st-border: #1f2937;
  --st-border-strong: #374151;
  --st-text: #f1f5f9;
  --st-text-2: #cbd5e1;
  --st-muted: #94a3b8;
  --st-accent: #3b82f6;
  --st-accent-soft: rgba(59, 130, 246, 0.14);
  --st-ok-bg: rgba(16, 185, 129, 0.12);
  --st-ok-border: rgba(16, 185, 129, 0.35);
  --st-ok-text: #34d399;
  --st-danger-bg: rgba(239, 68, 68, 0.12);
  --st-danger-border: rgba(239, 68, 68, 0.35);
  --st-danger-text: #f87171;
}

/* ==================== 顶部导航栏 ==================== */
.st-topbar {
  height: 48px;
  padding: 0 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  background: var(--st-surface);
  border-bottom: 1px solid var(--st-border);
  flex-shrink: 0;
}

.st-topbar-left,
.st-topbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.st-back-link {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--st-muted) !important;
  text-decoration: none !important;
  white-space: nowrap;
}
.st-back-link:hover {
  color: var(--st-text) !important;
}

.st-vdiv {
  width: 1px;
  height: 16px;
  background: var(--st-border);
}

.st-brand {
  font-size: 14px;
  font-weight: 700;
  color: var(--st-text);
  white-space: nowrap;
}

.st-progress-pill {
  font-size: 11.5px;
  font-weight: 600;
  font-family: ui-monospace, SFMono-Regular, monospace;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--st-accent-soft);
  color: var(--st-accent);
  white-space: nowrap;
}

.st-seg {
  display: inline-flex;
  padding: 2px;
  border-radius: 8px;
  background: var(--st-surface-2);
  border: 1px solid var(--st-border);
}
.st-seg-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 26px;
  padding: 0 10px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--st-muted);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
.st-seg-btn.active {
  background: var(--st-surface);
  color: var(--st-text);
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
}

.st-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
}
.st-dot.on {
  background: #10b981;
}
.st-dot.off {
  background: var(--st-muted);
}

.st-icon-btn {
  height: 30px;
  padding: 0 10px;
  border-radius: 7px;
  border: 1px solid var(--st-border);
  background: var(--st-surface);
  color: var(--st-text-2);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
}
.st-icon-btn:hover {
  border-color: var(--st-border-strong);
  color: var(--st-text);
}
.st-icon-btn.active {
  background: var(--st-accent-soft);
  border-color: var(--st-accent);
  color: var(--st-accent);
}

/* ==================== 移动端导航 ==================== */
.st-mobile-nav {
  display: none;
  grid-template-columns: repeat(3, 1fr);
  background: var(--st-surface);
  border-bottom: 1px solid var(--st-border);
  flex-shrink: 0;
}
.st-mnav-btn {
  height: 38px;
  border: none;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--st-muted);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}
.st-mnav-btn.active {
  color: var(--st-accent);
  border-bottom-color: var(--st-accent);
}

/* ==================== 主体三栏工作台 ==================== */
.st-workspace {
  flex: 1;
  min-height: 0;
  display: flex;
  overflow: hidden;
}

/* 左栏：20 关目录 */
.st-sidebar {
  width: 256px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background: var(--st-surface);
  border-right: 1px solid var(--st-border);
  min-height: 0;
}

.st-side-head {
  padding: 12px;
  border-bottom: 1px solid var(--st-border);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.st-search {
  width: 100%;
  box-sizing: border-box;
  height: 32px;
  padding: 0 10px;
  border-radius: 7px;
  border: 1px solid var(--st-border);
  background: var(--st-surface-2);
  color: var(--st-text);
  font-size: 12.5px;
  outline: none;
}
.st-search:focus {
  border-color: var(--st-accent);
}

.st-side-filter {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.st-filter-btn {
  height: 26px;
  border-radius: 6px;
  border: 1px solid var(--st-border);
  background: var(--st-surface);
  color: var(--st-muted);
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
}
.st-filter-btn.active {
  background: var(--st-accent-soft);
  border-color: var(--st-accent);
  color: var(--st-accent);
}

.st-prog-track {
  height: 4px;
  border-radius: 999px;
  background: var(--st-surface-2);
  overflow: hidden;
}
.st-prog-fill {
  height: 100%;
  background: var(--st-accent);
  transition: width 0.25s ease;
}

.st-side-list {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 10px 8px 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.st-arc-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.st-arc-title {
  padding: 2px 8px 4px;
  font-size: 11px;
  font-weight: 700;
  color: var(--st-muted);
  letter-spacing: 0.02em;
}

.st-scene-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 8px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: var(--st-text-2);
  font-size: 12.5px;
  text-align: left;
  cursor: pointer;
  transition: background 0.12s ease, color 0.12s ease;
}
.st-scene-item:hover {
  background: var(--st-surface-2);
  color: var(--st-text);
}
.st-scene-item.active {
  background: var(--st-accent-soft);
  color: var(--st-accent);
  font-weight: 600;
}
.st-scene-num {
  font-family: ui-monospace, SFMono-Regular, monospace;
  font-size: 11.5px;
  color: var(--st-muted);
  width: 18px;
  flex-shrink: 0;
}
.st-scene-item.active .st-scene-num {
  color: var(--st-accent);
}
.st-scene-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.st-scene-check {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--st-ok-text);
  flex-shrink: 0;
}
.st-side-empty {
  padding: 24px 12px;
  text-align: center;
  font-size: 12.5px;
  color: var(--st-muted);
}

/* ==================== 中栏：交互实验台 ==================== */
.st-stage {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: var(--st-bg);
}

.st-stage-head {
  padding: 14px 20px 12px;
  background: var(--st-surface);
  border-bottom: 1px solid var(--st-border);
  flex-shrink: 0;
}
.st-stage-meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 6px;
}
.st-kicker {
  font-size: 12px;
  font-weight: 700;
  font-family: ui-monospace, SFMono-Regular, monospace;
  color: var(--st-muted);
}
.st-class-chip {
  font-size: 11.5px;
  font-family: ui-monospace, SFMono-Regular, monospace;
  padding: 1px 7px;
  border-radius: 5px;
  background: var(--st-surface-2);
  border: 1px solid var(--st-border);
  color: var(--st-text-2);
}
.st-prio {
  font-size: 11px;
  font-weight: 600;
  padding: 1px 7px;
  border-radius: 999px;
}
.st-prio.a {
  background: var(--st-accent-soft);
  color: var(--st-accent);
}
.st-prio.b {
  background: var(--st-surface-2);
  color: var(--st-muted);
}
.st-stage-doc {
  margin-left: auto;
  font-size: 12px;
  font-weight: 600;
  color: var(--st-accent) !important;
  text-decoration: none !important;
}
.st-stage-doc:hover {
  text-decoration: underline !important;
}

.st-stage-title {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  line-height: 1.3;
  color: var(--st-text);
  border: none !important;
  padding: 0 !important;
}
.st-stage-sub {
  margin: 4px 0 0;
  font-size: 13px;
  color: var(--st-muted);
  line-height: 1.5;
}

/* 控制条 */
.st-controls {
  padding: 8px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  background: var(--st-surface);
  border-bottom: 1px solid var(--st-border);
  flex-shrink: 0;
}
.st-controls-left,
.st-controls-right {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.st-guard-seg {
  display: inline-flex;
  padding: 2px;
  border-radius: 8px;
  background: var(--st-surface-2);
  border: 1px solid var(--st-border);
}
.st-guard-btn {
  height: 26px;
  padding: 0 11px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--st-muted);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.st-guard-btn.on.active {
  background: var(--st-ok-bg);
  color: var(--st-ok-text);
}
.st-guard-btn.off.active {
  background: var(--st-danger-bg);
  color: var(--st-danger-text);
}

.st-ctrl-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 11px;
  border-radius: 7px;
  border: 1px solid var(--st-border);
  background: var(--st-surface);
  color: var(--st-text-2);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.st-ctrl-btn:hover:not(:disabled) {
  border-color: var(--st-border-strong);
  color: var(--st-text);
}
.st-ctrl-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.st-ctrl-btn.accent {
  border-color: var(--st-accent);
  color: var(--st-accent);
  background: var(--st-accent-soft);
}
.st-ctrl-btn.active {
  background: var(--st-surface-2);
  border-color: var(--st-border-strong);
  color: var(--st-text);
}
.st-tiny-dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: var(--st-accent);
}
.st-mem-pill {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--st-accent);
  background: var(--st-accent-soft);
  padding: 3px 9px;
  border-radius: 999px;
}

/* 参数与提示词折叠面板 */
.st-tuning-panel {
  padding: 12px 20px;
  background: var(--st-surface-2);
  border-bottom: 1px solid var(--st-border);
  flex-shrink: 0;
  max-height: 38vh;
  overflow-y: auto;
}
.st-tuning-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}
.st-tuning-col {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.st-tuning-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 700;
  color: var(--st-text);
}
.st-link-btn {
  border: none;
  background: transparent;
  color: var(--st-accent);
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
}
.st-knobs-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.st-knob {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.st-knob-row {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 600;
  color: var(--st-text-2);
}
.st-knob-val {
  font-family: ui-monospace, SFMono-Regular, monospace;
  color: var(--st-accent);
}
.st-range {
  width: 100%;
  accent-color: var(--st-accent);
}
.st-select,
.st-text-input {
  width: 100%;
  box-sizing: border-box;
  height: 32px;
  padding: 0 9px;
  border-radius: 7px;
  border: 1px solid var(--st-border);
  background: var(--st-surface);
  color: var(--st-text);
  font-size: 12.5px;
}
.st-knob-tip {
  font-size: 11.5px;
  color: var(--st-muted);
  line-height: 1.45;
}
.st-prompt-box {
  width: 100%;
  box-sizing: border-box;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--st-border);
  background: var(--st-surface);
  color: var(--st-text);
  font-size: 12.5px;
  line-height: 1.55;
  resize: vertical;
  outline: none;
  font-family: inherit;
}
.st-prompt-box:focus {
  border-color: var(--st-accent);
}
.st-state-chip {
  font-size: 11.5px;
  color: var(--st-muted);
  word-break: break-all;
}

/* 实时流水线条 */
.st-pipeline {
  padding: 8px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  background: var(--st-surface-2);
  border-bottom: 1px solid var(--st-border);
  flex-shrink: 0;
}
.st-pipe-nodes {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  min-width: 0;
}
.st-pipe-node {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px;
  border-radius: 6px;
  border: 1px solid var(--st-border);
  background: var(--st-surface);
  color: var(--st-muted);
  font-size: 11.5px;
  font-weight: 500;
  transition: all 0.2s ease;
}
.st-pipe-node.active {
  border-color: var(--st-accent);
  background: var(--st-accent);
  color: #ffffff;
}
.st-pipe-node.done {
  border-color: var(--st-ok-border);
  background: var(--st-ok-bg);
  color: var(--st-ok-text);
}
.st-pipe-node.broken {
  border-color: var(--st-danger-border);
  background: var(--st-danger-bg);
  color: var(--st-danger-text);
}
.st-pipe-idx {
  font-family: ui-monospace, SFMono-Regular, monospace;
  font-size: 10.5px;
  font-weight: 700;
  opacity: 0.85;
}
.st-pipe-arrow {
  color: var(--st-muted);
  font-size: 11px;
}

.st-speed-pills {
  display: inline-flex;
  gap: 3px;
  flex-shrink: 0;
}
.st-speed-btn {
  padding: 2px 7px;
  border-radius: 5px;
  border: 1px solid var(--st-border);
  background: var(--st-surface);
  color: var(--st-muted);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}
.st-speed-btn.active {
  border-color: var(--st-accent);
  color: var(--st-accent);
  background: var(--st-accent-soft);
}

/* ==================== 对话流与空状态 ==================== */
.st-feed {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.st-empty {
  margin: auto 0;
  display: flex;
  justify-content: center;
}
.st-empty-card {
  width: 100%;
  max-width: 680px;
  padding: 20px;
  border-radius: 12px;
  background: var(--st-surface);
  border: 1px solid var(--st-border);
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.st-empty-cap {
  font-size: 14px;
  font-weight: 600;
  color: var(--st-text);
  line-height: 1.55;
}

.st-ab-preview {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.st-ab-col {
  padding: 10px 12px;
  border-radius: 9px;
  border: 1px solid var(--st-border);
}
.st-ab-col.off {
  background: var(--st-danger-bg);
  border-color: var(--st-danger-border);
}
.st-ab-col.on {
  background: var(--st-ok-bg);
  border-color: var(--st-ok-border);
}
.st-ab-head {
  font-size: 11.5px;
  font-weight: 700;
  margin-bottom: 4px;
}
.st-ab-col.off .st-ab-head {
  color: var(--st-danger-text);
}
.st-ab-col.on .st-ab-head {
  color: var(--st-ok-text);
}
.st-ab-col p {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--st-text-2);
}

.st-empty-label {
  font-size: 12px;
  color: var(--st-muted);
  margin-bottom: 8px;
}
.st-prompt-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.st-sample-card {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 9px;
  border: 1px solid var(--st-border);
  background: var(--st-surface-2);
  color: var(--st-text);
  font-size: 13px;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;
}
.st-sample-card:hover {
  border-color: var(--st-accent);
  background: var(--st-accent-soft);
}
.st-sample-idx {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--st-accent);
  white-space: nowrap;
}
.st-sample-text {
  line-height: 1.5;
}

/* 消息气泡 */
.st-msg-user-wrap {
  display: flex;
  justify-content: flex-end;
}
.st-msg-user {
  max-width: 82%;
  padding: 9px 14px;
  border-radius: 12px 12px 3px 12px;
  background: var(--st-accent);
  color: #ffffff;
  font-size: 13.5px;
  line-height: 1.6;
  word-break: break-word;
}

.st-msg-ai,
.st-ab-card {
  padding: 14px 16px;
  border-radius: 12px;
  background: var(--st-surface);
  border: 1px solid var(--st-border);
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.st-ai-head,
.st-ab-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.st-ai-tags {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.st-ai-name {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--st-text);
}
.st-badge {
  font-size: 11px;
  font-weight: 600;
  padding: 1px 7px;
  border-radius: 999px;
}
.st-badge.ok {
  background: var(--st-ok-bg);
  color: var(--st-ok-text);
}
.st-badge.danger {
  background: var(--st-danger-bg);
  color: var(--st-danger-text);
}
.st-badge.neutral {
  background: var(--st-surface-2);
  color: var(--st-muted);
}
.st-latency {
  font-size: 11.5px;
  font-family: ui-monospace, SFMono-Regular, monospace;
  color: var(--st-muted);
}

.st-ai-body {
  font-size: 13.5px;
  line-height: 1.72;
  color: var(--st-text);
  word-break: break-word;
}
.st-typing {
  color: var(--st-muted);
}
.st-ai-body :deep(.st-md-pre) {
  margin: 8px 0;
  padding: 10px 12px;
  border-radius: 8px;
  background: var(--st-code-bg);
  border: 1px solid var(--st-border);
  overflow-x: auto;
  font-size: 12.5px;
}
.st-ai-body :deep(.st-md-code) {
  background: var(--st-surface-2);
  padding: 1px 5px;
  border-radius: 5px;
  font-family: ui-monospace, SFMono-Regular, monospace;
  font-size: 12.5px;
}
.st-ai-body :deep(.st-md-quote) {
  margin: 6px 0;
  padding: 4px 10px;
  border-left: 3px solid var(--st-border-strong);
  color: var(--st-text-2);
  background: var(--st-surface-2);
}

/* 消息内抽屉 */
.st-ai-drawers-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--st-border);
}
.st-drawer-toggle {
  padding: 4px 10px;
  border-radius: 7px;
  border: 1px solid var(--st-border);
  background: var(--st-surface-2);
  color: var(--st-text-2);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.st-drawer-toggle.open {
  border-color: var(--st-accent);
  background: var(--st-accent-soft);
  color: var(--st-accent);
}

.st-trace-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px;
  border-radius: 9px;
  background: var(--st-surface-2);
  border: 1px solid var(--st-border);
}
.st-trace-box.compact {
  margin-top: 6px;
}
.st-trace-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}
.st-phase {
  font-size: 10.5px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 5px;
  flex-shrink: 0;
  margin-top: 1px;
}
.p-input { background: #e2e8f0; color: #334155; }
.p-thought { background: #f3e8ff; color: #7e22ce; }
.p-action { background: #dbeafe; color: #1d4ed8; }
.p-observation { background: #e0f2fe; color: #0369a1; }
.p-guard { background: #fef3c7; color: #b45309; }
.p-answer { background: #d1fae5; color: #047857; }
.st-trace-main {
  flex: 1;
  min-width: 0;
}
.st-trace-top {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--st-text);
}
.st-trace-ms {
  font-size: 11px;
  font-family: ui-monospace, SFMono-Regular, monospace;
  color: var(--st-muted);
}
.st-trace-detail {
  font-size: 12px;
  color: var(--st-muted);
  line-height: 1.5;
  margin-top: 2px;
  word-break: break-word;
}

/* HTTP / SSE 报文查看器 */
.st-http-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border-radius: 9px;
  background: var(--st-surface-2);
  border: 1px solid var(--st-border);
}
.st-http-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px;
}
.st-http-attempts,
.st-http-subtabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.st-att-btn {
  padding: 3px 8px;
  border-radius: 6px;
  border: 1px solid var(--st-border);
  background: var(--st-surface);
  color: var(--st-muted);
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
}
.st-att-btn.active {
  border-color: var(--st-accent);
  color: var(--st-accent);
  background: var(--st-accent-soft);
}
.st-http-meta {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 11.5px;
  font-family: ui-monospace, SFMono-Regular, monospace;
  color: var(--st-muted);
}
.st-http-pre {
  margin: 0 !important;
  padding: 10px 12px !important;
  border-radius: 8px !important;
  background: var(--st-code-bg) !important;
  border: 1px solid var(--st-border) !important;
  max-height: 260px;
  overflow: auto;
  font-size: 11.5px;
  line-height: 1.55;
  color: var(--st-text) !important;
}
.st-http-pre code {
  background: transparent !important;
  color: inherit !important;
  padding: 0 !important;
}

/* A/B 双栏对照 */
.st-ab-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.st-ab-pane {
  padding: 12px;
  border-radius: 10px;
  border: 1px solid var(--st-border);
  background: var(--st-surface-2);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.st-ab-pane.off {
  border-color: var(--st-danger-border);
}
.st-ab-pane.on {
  border-color: var(--st-ok-border);
}
.st-ab-pane-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.st-ab-trace summary {
  font-size: 12px;
  font-weight: 600;
  color: var(--st-muted);
  cursor: pointer;
}

/* ==================== 底部输入栏 ==================== */
.st-composer {
  padding: 10px 20px 14px;
  background: var(--st-surface);
  border-top: 1px solid var(--st-border);
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex-shrink: 0;
}
.st-quick-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.st-chip {
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--st-border);
  background: var(--st-surface-2);
  color: var(--st-text-2);
  font-size: 12px;
  cursor: pointer;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.st-chip:hover:not(:disabled) {
  border-color: var(--st-accent);
  color: var(--st-accent);
}

.st-input-row {
  display: flex;
  gap: 8px;
}
.st-input {
  flex: 1;
  min-width: 0;
  height: 40px;
  padding: 0 12px;
  border-radius: 9px;
  border: 1px solid var(--st-border);
  background: var(--st-surface-2);
  color: var(--st-text);
  font-size: 14px;
  outline: none;
}
.st-input:focus {
  border-color: var(--st-accent);
  background: var(--st-surface);
}
.st-send-btn {
  height: 40px;
  padding: 0 18px;
  border-radius: 9px;
  border: none;
  background: var(--st-accent);
  color: #ffffff;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
.st-send-btn.danger {
  background: #dc2626;
}
.st-send-btn.stop {
  background: #475569;
}
.st-status-line {
  font-size: 11.5px;
  color: var(--st-muted);
}

/* 右栏容器 */
.st-right-wrap {
  width: 430px;
  flex-shrink: 0;
  border-left: 1px solid var(--st-border);
  min-height: 0;
}

/* ==================== 响应式 ==================== */
@media (max-width: 1200px) {
  .st-sidebar {
    width: 220px;
  }
  .st-right-wrap {
    width: 370px;
  }
}

@media (max-width: 1024px) {
  .st-desktop-only {
    display: none !important;
  }
  .st-mobile-nav {
    display: grid;
  }
  .st-sidebar,
  .st-stage,
  .st-right-wrap {
    display: none;
    width: 100% !important;
    border: none !important;
  }
  .st-sidebar.m-active,
  .st-stage.m-active,
  .st-right-wrap.m-active {
    display: flex;
    flex-direction: column;
    flex: 1;
  }
  .st-tuning-grid,
  .st-ab-preview,
  .st-ab-grid {
    grid-template-columns: 1fr;
  }
  .st-stage-head,
  .st-controls,
  .st-pipeline,
  .st-feed,
  .st-composer {
    padding-left: 14px;
    padding-right: 14px;
  }
}
</style>
