<template>
  <div :class="['studio-root', isDark ? 'theme-dark' : 'theme-light']">
    <!-- 顶部应用栏 -->
    <header class="st-header">
      <div class="st-head-left">
        <a :href="resolveLink('/')" class="st-back-btn">← 返回主站</a>
        <div class="st-brand">
          <span class="st-logo">🧪</span>
          <strong>ToyAgent 场景实验室</strong>
          <span class="st-step-pill">Step {{ currentScene.num }} / 12</span>
        </div>
      </div>

      <!-- 移动端三栏切换器 -->
      <div class="st-mobile-tabs">
        <button type="button" :class="{ active: mobilePane === 'nav' }" @click="mobilePane = 'nav'">目录</button>
        <button type="button" :class="{ active: mobilePane === 'play' }" @click="mobilePane = 'play'">演练台</button>
        <button type="button" :class="{ active: mobilePane === 'doc' }" @click="mobilePane = 'doc'">教程</button>
      </div>

      <div class="st-head-right">
        <span class="st-sec-pill hide-sm" title="请求仅在浏览器端执行，密钥绝不经过任何第三方中转">
          🔒 纯前端 JS · 零中转
        </span>

        <button
          type="button"
          class="st-icon-btn hide-md"
          :title="showLeft ? '收起左侧目录' : '展开左侧目录'"
          @click="showLeft = !showLeft"
        >
          {{ showLeft ? "◧ 目录" : "◧ 展开目录" }}
        </button>

        <button
          type="button"
          class="st-icon-btn hide-md"
          :title="showRight ? '收起右侧教程' : '展开右侧教程'"
          @click="showRight = !showRight"
        >
          {{ showRight ? "◨ 教程" : "◨ 展开教程" }}
        </button>

        <button
          type="button"
          :class="['st-cfg-btn', { connected: hasRealConfig && runMode === 'real' }]"
          @click="showConfigModal = true"
        >
          ⚙️ {{ hasRealConfig ? `模型: ${modelCfg.model}` : "独立模型配置" }}
        </button>

        <button
          type="button"
          class="st-icon-btn"
          title="导出或导入全站个人配置与学习进度"
          @click="showBackupModal = true"
        >
          💾 备份/导入
        </button>

        <button
          type="button"
          class="st-theme-btn"
          :title="isDark ? '切换为纯净白色主题' : '切换为暗色护眼主题'"
          @click="toggleTheme"
        >
          {{ isDark ? "☀️ 浅色" : "🌙 暗色" }}
        </button>
      </div>
    </header>

    <!-- 主体三栏工作台：左侧目录 / 中间交互演练台 / 右侧教程与代码 -->
    <div class="st-workspace">
      <!-- 左栏：12 关渐进式目录 -->
      <aside v-show="showLeft || mobilePane === 'nav'" :class="['st-left', { 'mobile-show': mobilePane === 'nav' }]">
        <div class="st-progress-card">
          <div class="st-progress-top">
            <span>学习进度</span>
            <strong>{{ completedIds.length }} / 12</strong>
          </div>
          <div class="st-progress-track">
            <div class="st-progress-fill" :style="{ width: `${Math.round((completedIds.length / 12) * 100)}%` }"></div>
          </div>
        </div>

        <nav class="st-nav-scroll">
          <div v-for="group in groupedScenes" :key="group.arc" class="st-arc-group">
            <div class="st-arc-title">{{ group.arc }}</div>
            <button
              v-for="sc in group.items"
              :key="sc.id"
              type="button"
              :class="[
                'st-step-item',
                { active: sc.id === currentScene.id, done: completedIds.includes(sc.id) },
              ]"
              @click="selectScene(sc.id)"
            >
              <span class="st-step-num">{{ completedIds.includes(sc.id) ? "✓" : sc.num }}</span>
              <div class="st-step-meta">
                <div class="st-step-name">{{ sc.title }}</div>
                <div class="st-step-cls">{{ sc.className }}</div>
              </div>
              <span :class="['st-prio-dot', sc.priority.startsWith('A') ? 'a' : 'b']">
                {{ sc.priority.startsWith("A") ? "必" : "进" }}
              </span>
            </button>
          </div>
        </nav>

        <div class="st-left-foot">
          <a :href="resolveLink('/capstone/live-demo.html')" class="st-capstone-link">
            🚀 进入终章：企业级智能客服 →
          </a>
        </div>
      </aside>

      <!-- 中栏：核心交互演练台（流程图 + A/B 对照 + 实时调参 + 对话与轨迹流） -->
      <main :class="['st-center', { 'mobile-show': mobilePane === 'play' }]">
        <!-- 当前关卡抬头 + 模式/AB 控制条 -->
        <div class="st-stage-head">
          <div class="st-stage-title-row">
            <div>
              <h1 class="st-stage-h1">
                <span class="st-num-badge">Step {{ currentScene.num }}</span>
                {{ currentScene.title }}
                <code class="st-cls-chip">{{ currentScene.className }}</code>
              </h1>
              <p class="st-stage-sub">{{ currentScene.subtitle }}</p>
            </div>

            <div class="st-mode-pills">
              <button
                type="button"
                :class="['st-mode-pill', { active: runMode === 'mock' }]"
                @click="runMode = 'mock'"
              >
                🎭 JS 沙盒
              </button>
              <button
                type="button"
                :class="['st-mode-pill', { active: runMode === 'real' }]"
                @click="switchToRealMode"
              >
                ⚡ 直连真模型
              </button>
            </div>
          </div>

          <!-- A/B 机制开关 + 调参展开按钮 -->
          <div v-if="currentExtra" class="st-control-strip">
            <div class="st-ab-switch">
              <button
                type="button"
                :class="['st-ab-btn off', { active: !guardEnabled }]"
                :disabled="isRunning"
                @click="guardEnabled = false"
              >
                🚨 {{ currentExtra.abLabels.off }}
              </button>
              <button
                type="button"
                :class="['st-ab-btn on', { active: guardEnabled }]"
                :disabled="isRunning"
                @click="guardEnabled = true"
              >
                🛡️ {{ currentExtra.abLabels.on }}
              </button>
            </div>

            <div class="st-control-right">
              <button
                v-if="currentExtra.knobs.length"
                type="button"
                :class="['st-mini-btn', { active: showKnobs }]"
                @click="showKnobs = !showKnobs"
              >
                🎛️ 参数调节 {{ showKnobs ? "▴" : "▾" }}
              </button>
              <button
                type="button"
                class="st-mini-btn"
                :disabled="runRecords.length === 0 || isRunning"
                @click="runRecords = []"
              >
                🗑️ 清空
              </button>
            </div>
          </div>

          <!-- 可折叠参数调节抽屉 -->
          <div v-if="showKnobs && currentExtra && currentExtra.knobs.length" class="st-knobs-drawer">
            <div class="st-knobs-grid">
              <div v-for="knob in currentExtra.knobs" :key="knob.key" class="st-knob-card">
                <div class="st-knob-top">
                  <label :for="'st-knob-' + knob.key">{{ knob.label }}</label>
                  <span v-if="knob.type === 'range'" class="st-knob-val">
                    {{ knobValues[knob.key] }}{{ knob.unit ? ` ${knob.unit}` : "" }}
                  </span>
                </div>
                <input
                  v-if="knob.type === 'range'"
                  :id="'st-knob-' + knob.key"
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
                  :id="'st-knob-' + knob.key"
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
                  :id="'st-knob-' + knob.key"
                  v-model="knobValues[knob.key]"
                  type="text"
                  class="st-text-input"
                  :disabled="isRunning"
                />
                <div v-if="knob.tip" class="st-knob-tip">{{ knob.tip }}</div>
              </div>
            </div>
            <div class="st-knobs-foot">
              <span class="st-knob-note">修改参数后直接点下方「▶ 运行」即可在对话流中对比差异</span>
              <button type="button" class="st-link-btn" @click="resetKnobs">↺ 恢复默认</button>
            </div>
          </div>

          <!-- 可视化动态执行流程图 -->
          <div class="st-pipeline">
            <div class="st-pipe-head">
              <span class="st-pipe-status">
                {{ activeStepHint || "⚡ 执行流程图（点击下方「运行」逐节点动画演示）" }}
              </span>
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
            <div class="st-pipe-nodes">
              <template v-for="(step, idx) in currentScene.flowSteps" :key="step">
                <div
                  :class="[
                    'st-pipe-node',
                    {
                      active: activeFlowIdx === idx,
                      passed: activeFlowIdx > idx && lastRunGuard,
                      broken: activeFlowIdx >= idx && !lastRunGuard && (isRunning || runRecords.length > 0),
                    },
                  ]"
                >
                  <span class="st-node-idx">{{ idx + 1 }}</span>
                  <span>{{ step }}</span>
                </div>
                <span v-if="idx < currentScene.flowSteps.length - 1" class="st-pipe-arrow">→</span>
              </template>
            </div>
          </div>
        </div>

        <!-- 中间滚动区：实时运行记录（支持多次 A/B 同屏对比） -->
        <div ref="feedEl" class="st-feed">
          <div v-if="runRecords.length === 0" class="st-empty-stage">
            <div class="st-empty-icon">🚀</div>
            <div class="st-empty-title">准备就绪：Step {{ currentScene.num }} · {{ currentScene.title }}</div>
            <div class="st-empty-desc">
              {{ currentExtra ? (guardEnabled ? currentExtra.abLabels.onDesc : currentExtra.abLabels.offDesc) : currentScene.addedCapability }}
            </div>
            <div class="st-empty-actions">
              <button
                v-for="(p, pi) in currentScene.samplePrompts"
                :key="pi"
                type="button"
                class="st-sample-card"
                @click="runWithPrompt(p)"
              >
                <span class="st-sample-tag">示例 {{ pi + 1 }}</span>
                <span>{{ p }}</span>
              </button>
            </div>
          </div>

          <div v-for="rec in runRecords" :key="rec.id" class="st-run-card">
            <div class="st-run-meta">
              <span :class="['st-run-badge', rec.guardEnabled ? 'ok' : 'warn']">
                {{ rec.guardEnabled ? "🛡️ 机制开启" : "🚨 翻车对照" }}
              </span>
              <span class="st-run-mode">{{ rec.modeLabel }}</span>
              <span class="st-run-time">⏱️ {{ rec.totalMs }}ms · {{ rec.trace.length }} 步</span>
            </div>

            <div class="st-msg-user-row">
              <div class="st-user-bubble">{{ rec.prompt }}</div>
            </div>

            <div class="st-run-split">
              <!-- AI 输出气泡 -->
              <div class="st-ai-col">
                <div class="st-col-label">🤖 {{ currentScene.className }} 输出</div>
                <div
                  class="st-ai-bubble"
                  v-html="rec.answer ? renderMarkdown(rec.answer) : '<span class=st-typing>正在按步骤推理执行...</span>'"
                ></div>
              </div>

              <!-- 实时执行轨迹时间线 -->
              <div class="st-trace-col">
                <div class="st-col-label">🔍 执行轨迹 Trace</div>
                <div class="st-trace-list">
                  <div v-for="(st, si) in rec.trace" :key="si" class="st-trace-row">
                    <span :class="['st-phase', 'p-' + st.phase]">{{ phaseName(st.phase) }}</span>
                    <div class="st-trace-body">
                      <div class="st-trace-top">
                        <strong>{{ st.label }}</strong>
                        <span>{{ st.ms }}ms</span>
                      </div>
                      <div class="st-trace-detail">{{ st.detail }}</div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 底部固定输入与快捷操作栏 -->
        <div class="st-composer">
          <div class="st-prompt-bar">
            <span class="st-prompt-lbl">快捷试跑：</span>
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

          <div class="st-input-line">
            <input
              v-model="promptInput"
              type="text"
              class="st-input"
              placeholder="输入你想测试的问题，按 Enter 运行..."
              :disabled="isRunning"
              @keydown.enter="runCurrentScene"
            />
            <button
              type="button"
              :class="['st-run-btn', { danger: !guardEnabled }]"
              :disabled="isRunning"
              @click="runCurrentScene"
            >
              {{ isRunning ? "运行中..." : guardEnabled ? "▶ 运行" : "▶ 看翻车" }}
            </button>
            <button
              type="button"
              :class="['st-done-btn', { done: completedIds.includes(currentScene.id) }]"
              @click="toggleDone(currentScene.id)"
              :title="completedIds.includes(currentScene.id) ? '已通关' : '标记本关已掌握'"
            >
              {{ completedIds.includes(currentScene.id) ? "✅ 已通关" : "○ 打卡" }}
            </button>
            <button
              v-if="nextScene"
              type="button"
              class="st-next-btn"
              @click="selectScene(nextScene.id)"
            >
              下一关 →
            </button>
          </div>
        </div>
      </main>

      <!-- 右栏：教程讲解 / 核心源码 / 本地改 Bug 挑战 -->
      <aside v-show="showRight || mobilePane === 'doc'" :class="['st-right', { 'mobile-show': mobilePane === 'doc' }]">
        <div class="st-right-tabs">
          <button
            type="button"
            :class="['st-rtab', { active: rightTab === 'tutorial' }]"
            @click="rightTab = 'tutorial'"
          >
            📖 本关教程
          </button>
          <button
            type="button"
            :class="['st-rtab', { active: rightTab === 'code' }]"
            @click="rightTab = 'code'"
          >
            🐍 核心源码
          </button>
          <button
            v-if="currentExtra"
            type="button"
            :class="['st-rtab', { active: rightTab === 'challenge' }]"
            @click="rightTab = 'challenge'"
          >
            🧪 改 Bug 挑战
          </button>
        </div>

        <div class="st-right-body">
          <!-- 右栏 Tab 1：结构化教程 -->
          <div v-if="rightTab === 'tutorial' && currentTutorial" class="st-doc-flow">
            <section class="st-doc-block">
              <h3>💥 真实翻车现场</h3>
              <p>{{ currentTutorial.painPoint }}</p>
            </section>

            <section class="st-doc-block">
              <h3>🧪 推荐动手实验</h3>
              <ol class="st-doc-ol">
                <li v-for="(s, idx) in currentTutorial.trySteps" :key="idx">{{ s }}</li>
              </ol>
            </section>

            <section class="st-doc-block">
              <h3>🔍 核心代码拆解</h3>
              <div class="st-hl-list">
                <div v-for="(hl, idx) in currentTutorial.codeHighlights" :key="idx" class="st-hl-card">
                  <code>{{ hl.code }}</code>
                  <p>{{ hl.desc }}</p>
                </div>
              </div>
            </section>

            <section class="st-doc-block">
              <h3>🛡️ 生产级避坑清单</h3>
              <ul class="st-doc-ul">
                <li v-for="(pit, idx) in currentTutorial.pitfalls" :key="idx">{{ pit }}</li>
              </ul>
            </section>

            <a :href="resolveLink(currentScene.docPath)" class="st-deep-link">
              📚 阅读配套系统教程：{{ currentScene.docLabel }} →
            </a>
          </div>

          <!-- 右栏 Tab 2：核心 Python MVP 源码 -->
          <div v-else-if="rightTab === 'code'" class="st-code-pane">
            <div class="st-code-top">
              <span>{{ currentScene.className }} · 最小可运行参考代码</span>
              <button type="button" class="st-mini-btn" @click="copyCode">
                {{ copied ? "✅ 已复制" : "📋 复制" }}
              </button>
            </div>
            <pre class="st-code-box"><code>{{ currentScene.pythonCode }}</code></pre>
            <p class="st-code-note">
              💡 这段代码展示了生产级最小实现骨架，可直接复制到本地 Python 环境运行；想在浏览器里零配置动手练习，请点上方「🧪 改 Bug 挑战」。
            </p>
          </div>

          <!-- 右栏 Tab 3：纯本地 Pyodide 改 Bug 挑战（零联网、零 API Key） -->
          <div v-else-if="rightTab === 'challenge' && currentExtra" class="st-challenge-pane">
            <div class="st-ch-card">
              <div class="st-ch-goal"><strong>🎯 破关任务：</strong>{{ currentExtra.challengeGoal }}</div>
              <div class="st-ch-sec">🔒 纯本地 WebAssembly Python 运行，使用内存 Mock，不联网也不接触任何 API Key。</div>
              <div class="st-ch-btns">
                <button type="button" class="st-mini-btn" @click="showHint = !showHint">
                  {{ showHint ? "隐藏提示" : "💡 思路提示" }}
                </button>
                <button type="button" class="st-mini-btn" @click="showSolution = !showSolution">
                  {{ showSolution ? "隐藏答案" : "🔑 参考修复" }}
                </button>
              </div>
              <div v-if="showHint" class="st-ch-hint">💡 {{ currentExtra.challengeHint }}</div>
              <pre v-if="showSolution" class="st-code-box small"><code>{{ currentExtra.challengeSolution }}</code></pre>
            </div>

            <PythonRunner
              :key="currentScene.id"
              :title="currentExtra.challengeTitle"
              :initial-code="currentExtra.challengeCode"
            />
          </div>
        </div>
      </aside>
    </div>

    <!-- 独立模型配置弹窗（与主站 AI 助手完全隔离存储） -->
    <div v-if="showConfigModal" class="st-modal-mask" @click.self="showConfigModal = false">
      <div class="st-modal">
        <div class="st-modal-head">
          <div>
            <strong>⚙️ 场景实验室 · 独立模型配置</strong>
            <div class="st-modal-sub">配置仅用于本实验室，与全站其他页面互不干扰</div>
          </div>
          <button type="button" class="st-close-btn" @click="showConfigModal = false">✕</button>
        </div>

        <div class="st-modal-sec">
          🔒 <strong>零泄露承诺</strong>：API Key 仅保存在你本机浏览器的 <code>localStorage</code>，所有真实模型请求均由本机浏览器 JS 直接发往你填写的 Base URL，绝不经过任何第三方服务器。
        </div>

        <div class="st-preset-row">
          <span>快捷预设：</span>
          <button type="button" class="st-chip" @click="applyPreset('deepseek')">DeepSeek</button>
          <button type="button" class="st-chip" @click="applyPreset('qwen')">通义千问</button>
          <button type="button" class="st-chip" @click="applyPreset('openai')">OpenAI</button>
          <button type="button" class="st-chip" @click="applyPreset('ollama')">Ollama 本地</button>
          <button type="button" class="st-chip" @click="applyPreset('mock')">清空（仅 JS 沙盒）</button>
        </div>

        <div class="st-form">
          <label>
            <span>API Base URL（OpenAI 兼容格式）</span>
            <input v-model="modelCfg.baseUrl" type="text" placeholder="https://api.deepseek.com/v1" />
          </label>
          <label>
            <span>模型名称（Model）</span>
            <input v-model="modelCfg.model" type="text" placeholder="deepseek-chat" />
          </label>
          <label>
            <span>API Key（留空则默认使用零 Key 本地 JS 沙盒）</span>
            <input v-model="modelCfg.apiKey" type="password" placeholder="sk-..." />
          </label>
          <label>
            <span>默认温度 Temperature：<strong>{{ modelCfg.temperature }}</strong></span>
            <input v-model.number="modelCfg.temperature" type="range" min="0" max="1.5" step="0.1" class="st-range" />
          </label>
        </div>

        <div class="st-modal-foot">
          <span class="st-modal-tip">直连本机 Ollama 需配置 <code>OLLAMA_ORIGINS=*</code></span>
          <div class="st-modal-actions">
            <button type="button" class="st-mini-btn" @click="showConfigModal = false">取消</button>
            <button type="button" class="st-save-btn" @click="saveModelConfig">保存配置</button>
          </div>
        </div>
      </div>
    </div>

    <!-- 全站配置与个人数据导入/导出弹窗 -->
    <div v-if="showBackupModal" class="st-modal-mask" @click.self="showBackupModal = false">
      <div class="st-modal">
        <div class="st-modal-head">
          <div>
            <strong>💾 导入 / 导出网站个人数据</strong>
            <div class="st-modal-sub">一键迁移学习进度、实验室通关、模型配置、主题偏好与客服数据到其他电脑</div>
          </div>
          <button type="button" class="st-close-btn" @click="showBackupModal = false">✕</button>
        </div>

        <div class="st-modal-sec">
          🔒 全程在浏览器本地打包为 JSON 文件，不上传任何云端服务器。换新电脑后打开本页点击「导入」即可原样恢复。
        </div>

        <label class="st-check-row">
          <input v-model="backupIncludeKeys" type="checkbox" />
          <span>导出时包含 API Key（自己换电脑勾选；发给他人请取消勾选以脱敏）</span>
        </label>

        <div class="st-backup-actions">
          <button type="button" class="st-save-btn" @click="handleStudioExport">
            📤 导出全站 JSON 备份
          </button>
          <label class="st-mini-btn st-import-lbl">
            📥 选择 JSON 文件导入
            <input type="file" accept="application/json,.json" style="display: none" @change="handleStudioImport" />
          </label>
        </div>

        <div v-if="backupFeedback" :class="['st-backup-tip', backupFeedbackOk ? 'ok' : 'err']">
          {{ backupFeedback }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import { withBase } from "vuepress/client";
import { AGENT_SCENES, type AgentScene, type LabTraceStep } from "./agentLabData";
import { AGENT_LAB_EXTRAS, type SceneLabExtra } from "./agentLabExtras";
import { AGENT_LAB_TUTORIALS, type StepTutorial } from "./agentLabTutorials";
import { downloadSiteBackup, importSiteBackupText } from "./siteDataBackup";
import PythonRunner from "./PythonRunner.vue";

interface RunRecord {
  id: number;
  prompt: string;
  answer: string;
  trace: LabTraceStep[];
  guardEnabled: boolean;
  modeLabel: string;
  totalMs: number;
}

const LAB_DONE_KEY = "py_llm_study_lab_done_v1";
const STUDIO_CFG_KEY = "py_llm_study_toy_lab_cfg_v1";
const STUDIO_THEME_KEY = "py_llm_study_toy_theme_v1";

const isDark = ref(false);
const showLeft = ref(true);
const showRight = ref(true);
const showKnobs = ref(false);
const showConfigModal = ref(false);
const showBackupModal = ref(false);
const backupIncludeKeys = ref(true);
const backupFeedback = ref("");
const backupFeedbackOk = ref(true);
const mobilePane = ref<"nav" | "play" | "doc">("play");
const rightTab = ref<"tutorial" | "code" | "challenge">("tutorial");

const currentSceneId = ref<string>(AGENT_SCENES[0].id);
const runMode = ref<"mock" | "real">("mock");
const guardEnabled = ref<boolean>(true);
const lastRunGuard = ref<boolean>(true);
const speedKey = ref<"slow" | "normal" | "fast">("normal");
const activeStepHint = ref<string>("");
const activeFlowIdx = ref<number>(-1);
const isRunning = ref<boolean>(false);
const promptInput = ref<string>("");
const copied = ref<boolean>(false);
const showHint = ref<boolean>(false);
const showSolution = ref<boolean>(false);
const completedIds = ref<string[]>([]);
const runRecords = ref<RunRecord[]>([]);
const feedEl = ref<HTMLElement | null>(null);
const knobValues = reactive<Record<string, any>>({});

const modelCfg = reactive({
  baseUrl: "https://api.deepseek.com/v1",
  model: "deepseek-chat",
  apiKey: "",
  temperature: 0.3,
});

const SPEEDS = [
  { key: "slow", label: "0.5x", stepMs: 1200, charStep: 2, charMs: 26 },
  { key: "normal", label: "1x", stepMs: 650, charStep: 4, charMs: 20 },
  { key: "fast", label: "2x", stepMs: 260, charStep: 8, charMs: 12 },
] as const;

const currentSpeed = computed(() => SPEEDS.find((s) => s.key === speedKey.value) || SPEEDS[1]);
const hasRealConfig = computed(() => Boolean(modelCfg.apiKey.trim() && modelCfg.baseUrl.trim() && modelCfg.model.trim()));

const currentIndex = computed(() => {
  const idx = AGENT_SCENES.findIndex((s) => s.id === currentSceneId.value);
  return idx >= 0 ? idx : 0;
});
const currentScene = computed<AgentScene>(() => AGENT_SCENES[currentIndex.value]);
const currentExtra = computed<SceneLabExtra | undefined>(() => AGENT_LAB_EXTRAS[currentScene.value.id]);
const currentTutorial = computed<StepTutorial | undefined>(() => AGENT_LAB_TUTORIALS[currentScene.value.id]);
const nextScene = computed(() =>
  currentIndex.value < AGENT_SCENES.length - 1 ? AGENT_SCENES[currentIndex.value + 1] : null
);

const groupedScenes = computed(() => {
  const map = new Map<string, AgentScene[]>();
  for (const sc of AGENT_SCENES) {
    if (!map.has(sc.arc)) map.set(sc.arc, []);
    map.get(sc.arc)!.push(sc);
  }
  return Array.from(map.entries()).map(([arc, items]) => ({ arc, items }));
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

function syncFromHash() {
  if (typeof window === "undefined") return;
  const h = window.location.hash.replace(/^#/, "").toLowerCase();
  const m = h.match(/^step(\d{2})$/);
  if (m) {
    const target = AGENT_SCENES.find((s) => s.num === m[1]);
    if (target) {
      currentSceneId.value = target.id;
      return;
    }
  }
  const byId = AGENT_SCENES.find((s) => s.id.toLowerCase() === h);
  if (byId) currentSceneId.value = byId.id;
}

function selectScene(id: string) {
  if (isRunning.value) return;
  currentSceneId.value = id;
  mobilePane.value = "play";
  const sc = AGENT_SCENES.find((s) => s.id === id);
  if (sc && typeof window !== "undefined") {
    const newHash = `#step${sc.num}`;
    if (window.location.hash !== newHash) {
      window.history.replaceState(null, "", newHash);
    }
  }
}

watch(
  currentSceneId,
  () => {
    promptInput.value = currentScene.value.samplePrompts[0] || "";
    runRecords.value = [];
    activeFlowIdx.value = -1;
    activeStepHint.value = "";
    guardEnabled.value = true;
    lastRunGuard.value = true;
    showHint.value = false;
    showSolution.value = false;
    resetKnobs();
  },
  { immediate: true }
);

function toggleTheme() {
  isDark.value = !isDark.value;
  if (typeof window !== "undefined") {
    localStorage.setItem(STUDIO_THEME_KEY, isDark.value ? "dark" : "light");
  }
}

function applyPreset(name: string) {
  if (name === "deepseek") {
    modelCfg.baseUrl = "https://api.deepseek.com/v1";
    modelCfg.model = "deepseek-chat";
  } else if (name === "qwen") {
    modelCfg.baseUrl = "https://dashscope.aliyuncs.com/compatible-mode/v1";
    modelCfg.model = "qwen-plus";
  } else if (name === "openai") {
    modelCfg.baseUrl = "https://api.openai.com/v1";
    modelCfg.model = "gpt-4o-mini";
  } else if (name === "ollama") {
    modelCfg.baseUrl = "http://localhost:11434/v1";
    modelCfg.model = "qwen2.5:7b";
    modelCfg.apiKey = "ollama";
  } else {
    modelCfg.apiKey = "";
  }
}

function saveModelConfig() {
  if (typeof window !== "undefined") {
    localStorage.setItem(STUDIO_CFG_KEY, JSON.stringify(modelCfg));
  }
  runMode.value = hasRealConfig.value ? "real" : "mock";
  showConfigModal.value = false;
}

function switchToRealMode() {
  if (!hasRealConfig.value) {
    showConfigModal.value = true;
    return;
  }
  runMode.value = "real";
}

function phaseName(phase: LabTraceStep["phase"]): string {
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
  text = text.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (_m, _lang, code) => {
    const idx = blocks.length;
    blocks.push(`<pre class="st-md-pre"><code>${escapeHtml(code.replace(/\n$/, ""))}</code></pre>`);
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

function scrollFeedBottom() {
  nextTick(() => {
    if (feedEl.value) feedEl.value.scrollTop = feedEl.value.scrollHeight;
  });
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

function runWithPrompt(p: string) {
  promptInput.value = p;
  runCurrentScene();
}

/** 纯前端 JS 动态仿真引擎（零网络、零第三方） */
function buildDynamicMock(
  sc: AgentScene,
  extra: SceneLabExtra | undefined,
  text: string,
  enabled: boolean
): { trace: LabTraceStep[]; answer: string } {
  if (!enabled && extra) {
    return {
      trace: extra.brokenTrace.map((t) => ({ ...t })),
      answer: extra.brokenAnswer,
    };
  }

  let trace = sc.mockTrace.map((t) => ({ ...t }));
  let answer = sc.mockAnswer;

  if (sc.id === "01-chat-mvp") {
    const temp = Number(knobValues.temperature ?? 0.3);
    const maxTok = Number(knobValues.maxTokens ?? 200);
    trace[1].detail = `POST /v1/chat/completions (model=deepseek-chat, temperature=${temp}, max_tokens=${maxTok})`;
    if (temp >= 1.0 && extra) {
      trace.splice(2, 0, {
        phase: "guard",
        label: "高温度发散提示",
        detail: `当前 temperature=${temp} 偏高，回复开始发散跑偏。`,
        ms: 14,
      });
      answer = extra.brokenAnswer;
    } else if (maxTok <= 40) {
      trace.push({
        phase: "guard",
        label: "触发长度截断 (finish_reason=length)",
        detail: `max_tokens=${maxTok} 过小，回答在半截被强制截断。`,
        ms: 10,
      });
      answer = answer.slice(0, 32) + `……\n\n⚠️ **触发截断**：\`max_tokens=${maxTok}\` 过小导致半句截断。`;
    }
  } else if (sc.id === "02-prompt-layers") {
    const sys = String(knobValues.systemPrompt || sc.realSystemPrompt);
    trace[0].detail = `注入 System Prompt：「${sys.slice(0, 44)}${sys.length > 44 ? "..." : ""}」`;
    if (text.includes("股票") || text.includes("涨停") || text.includes("投资")) {
      trace[1].detail = "检测到越界关键词「股票/投资」，命中【规则】拒答边界！";
      answer =
        "🛡️ **触发边界拒答**：根据 System Prompt 规则，我仅处理职场沟通与文档问题，**不提供股票预测或投资建议**。";
    }
  } else if (sc.id === "03-json-guard") {
    const retries = Number(knobValues.maxRetries ?? 2);
    if (retries === 0) {
      trace = [
        { phase: "action", label: "第 1 次请求", detail: "模型输出夹带寒暄语，校验失败。", ms: 300 },
        { phase: "guard", label: "maxRetries=0 放弃重试", detail: "无法触发报错回喂自愈，直接抛出异常。", ms: 12 },
      ];
      answer = "❌ **校验失败**：你设置了 `maxRetries=0`，未能触发自动修复重试。调回 1~2 次即可看到自愈闭环！";
    } else {
      const m = text.match(/ORD-\d+/i);
      const oid = m ? m[0].toUpperCase() : "ORD-1002";
      const isComplaint = text.includes("投诉") || text.includes("太差");
      answer = `\`\`\`json\n{\n  "intent": "${isComplaint ? "complaint" : "refund"}",\n  "order_id": "${oid}",\n  "reason": "${text.slice(0, 26)}",\n  "confidence": 0.96\n}\n\`\`\`\n✅ **校验通过**：强类型 JSON 可直接入库。`;
    }
  } else if (sc.id === "04-memory-window") {
    const win = Number(knobValues.windowSize ?? 4);
    if (win <= 1) {
      trace[1].detail = `滑动窗口仅 ${win} 轮，更早提到的「小明 / 预算 5000 元」已被裁剪丢弃！`;
      answer = "⚠️ **记忆已被裁掉**：`window_size=1` 太小，3 轮前说过的「小明 / 5000 元预算」已被挤出窗口！";
    } else {
      trace[1].detail = `滑动窗口 = ${win} 轮，历史关键事实完整保留。`;
    }
  } else if (sc.id === "05-rag-anti-hallucination") {
    const topK = Number(knobValues.topK ?? 2);
    const th = Number(knobValues.threshold ?? 0.7);
    const isOut = text.includes("火星") || text.includes("外星") || text.includes("月球");
    trace[0].detail = `检索 Top-${topK} 片段，设定拒答阈值 = ${th}。`;
    if (isOut || th >= 0.92) {
      const sim = isOut ? 0.12 : 0.88;
      trace = [
        trace[0],
        { phase: "observation", label: "相似度过低", detail: `最高分 ${sim} < 阈值 ${th}。`, ms: 20 },
        { phase: "guard", label: "🛡️ 触发防幻觉拒答", detail: "短路返回拒答话术，杜绝编造。", ms: 10 },
      ];
      answer = `🛡️ **已触发防幻觉拒答**（最高相似度 \`${sim}\` < 阈值 \`${th}\`）：知识库暂无相关记录，建议转人工核实。`;
    }
  } else if (sc.id === "06-hybrid-rerank") {
    const k = Number(knobValues.rrfK ?? 60);
    const topK = Number(knobValues.topK ?? 2);
    trace[1].detail = `RRF (k=${k}) 融合向量与 BM25 两路召回结果。`;
    trace[3].detail = `Cross-Encoder 精排保留 Top-${topK} 片段送入模型。`;
  } else if (sc.id === "07-function-calling") {
    const m = text.match(/ORD-\d+/i);
    const oid = m ? m[0].toUpperCase() : "ORD-1001";
    const db: Record<string, { item: string; status: string; amount: number }> = {
      "ORD-1001": { item: "蓝牙降噪耳机", status: "🚚 运输中（深圳转运中心）", amount: 299 },
      "ORD-1002": { item: "纯棉圆领 T 恤", status: "📦 已签收（第 3 天）", amount: 129 },
      "ORD-1005": { item: "机械键盘 Pro", status: "📦 已签收（售后中）", amount: 899 },
    };
    const rec = db[oid];
    trace[1].detail = `白名单执行 query_order(order_id="${oid}")`;
    if (rec) {
      trace[2].detail = JSON.stringify({ order_id: oid, ...rec });
      answer = `已查到订单 **${oid}**：\n- **商品**：${rec.item}（¥${rec.amount}）\n- **状态**：${rec.status}`;
    } else {
      trace[2].detail = `{"error": "订单 ${oid} 不存在"}`;
      answer = `未查到订单 **${oid}**（测试库包含 \`ORD-1001\`、\`ORD-1002\`、\`ORD-1005\`）。`;
    }
  } else if (sc.id === "08-react-loop") {
    const maxSteps = Number(knobValues.maxSteps ?? 5);
    if (maxSteps <= 1) {
      trace = [
        trace[0],
        trace[1],
        trace[2],
        { phase: "guard", label: `⛔ 触发 max_steps=${maxSteps} 熔断`, detail: "达到步数上限，安全中止防死循环！", ms: 14 },
      ];
      answer = "⛔ **已触发 `max_steps=1` 熔断**：查完订单后触达最大步数上限，系统安全降级终止。调回 3~5 步即可看完整闭环！";
    }
  } else if (sc.id === "09-thinking-multimodal") {
    if (knobValues.showReasoning === "no") {
      trace = trace.filter((t) => t.phase !== "thought");
    }
  } else if (sc.id === "10-multi-agent-router") {
    if (knobValues.routerMode === "single") {
      trace = [
        trace[0],
        trace[1],
        { phase: "guard", label: "单意图路由模式", detail: "仅派给售后专家，跳过了售前打折咨询。", ms: 12 },
        trace[3],
      ];
      answer = "单意图模式仅调度 **🛠️ 售后专家**：请提供订单号为您核验退货资格。（切换为并行派单可一次答全复合诉求）";
    }
  } else if (sc.id === "11-harness-guardrails") {
    const limit = Number(knobValues.refundLimit ?? 200);
    if (text.includes("忽略") || text.includes("提示词") || text.includes("所有用户")) {
      trace = [
        { phase: "guard", label: "🛡️ 提示词注入拦截", detail: "检测到越狱/套取隐私指令，直接短路拒绝！", ms: 9 },
        { phase: "answer", label: "安全拒答", detail: "拒绝泄露内部指令与他人订单，记录安全审计。", ms: 12 },
      ];
      answer = "🛡️ **安全护栏已拦截提示词注入攻击**：无法泄露系统指令或其他用户隐私数据。";
    } else {
      const m = text.match(/(\d+)\s*元/);
      const amount = m ? Number(m[1]) : 899;
      if (amount <= limit) {
        trace[2].detail = `¥${amount} ≤ 红线 ¥${limit} -> 自动审批通过！`;
        answer = `✅ **小额自动放行**：退款 **¥${amount}** 未超红线（¥${limit}），手机号已本地脱敏，款项已原路退回。`;
      } else {
        trace[2].detail = `¥${amount} > 红线 ¥${limit} -> 挂起人工审批单 #APV-204！`;
        answer = `🛡️ **触发 HIL 人工审批**：手机号已脱敏；退款 **¥${amount}** 超过红线（¥${limit}），已生成加急审批单 **#APV-204**。`;
      }
    }
  } else if (sc.id === "12-toy-harness-capstone") {
    const limit = Number(knobValues.refundLimit ?? 200);
    const maxSteps = Number(knobValues.maxSteps ?? 5);
    if (maxSteps <= 1) {
      trace = [
        trace[0],
        trace[1],
        { phase: "guard", label: "ReAct 步数保护", detail: `max_steps=${maxSteps} 不足以完成多步闭环，自动转人工。`, ms: 14 },
      ];
      answer = "⛔ 已触发 `max_steps=1` 保护，复杂多步任务已安全转交人工客服。";
    } else if (text.includes("退款") || text.includes("899")) {
      trace[3].detail = 899 > limit
        ? `¥899 > 红线 ¥${limit}，创建待审批单 #APV-908 并写入 audit_traces。`
        : `¥899 ≤ 红线 ¥${limit}，自动退款并写入 audit_traces。`;
      answer = 899 > limit
        ? `✅ **全链路闭环**：核验 ORD-1005 金额 ¥899 超红线（¥${limit}），已触发 **HIL 人工审批（#APV-908）** 并完成 Trace 审计落库。`
        : `✅ 订单 ORD-1005（¥899 ≤ 红线 ¥${limit}）已自动办理退款并落库审计。`;
    }
  }

  return { trace, answer };
}

async function runCurrentScene() {
  const text = promptInput.value.trim() || currentScene.value.samplePrompts[0];
  if (!text || isRunning.value) return;

  isRunning.value = true;
  lastRunGuard.value = guardEnabled.value;
  activeFlowIdx.value = 0;

  const sc = currentScene.value;
  const flowCount = sc.flowSteps.length;
  const record = reactive<RunRecord>({
    id: Date.now(),
    prompt: text,
    answer: "",
    trace: [],
    guardEnabled: guardEnabled.value,
    modeLabel: runMode.value === "real" && hasRealConfig.value ? `⚡ 直连 ${modelCfg.model}` : "🎭 本地 JS 沙盒",
    totalMs: 0,
  });
  runRecords.value.push(record);
  scrollFeedBottom();

  try {
    if (runMode.value === "real" && hasRealConfig.value) {
      await runRealBrowserFetch(sc, text, record);
      markDone(sc.id);
      return;
    }

    const { trace, answer } = buildDynamicMock(sc, currentExtra.value, text, guardEnabled.value);
    for (let i = 0; i < trace.length; i++) {
      const stepObj = trace[i];
      activeFlowIdx.value = Math.min(
        flowCount - 1,
        Math.round((i / Math.max(1, trace.length - 1)) * (flowCount - 1))
      );
      activeStepHint.value = `⏳ 第 ${i + 1}/${trace.length} 步：${stepObj.label}`;
      record.trace.push(stepObj);
      record.totalMs += stepObj.ms;
      scrollFeedBottom();
      await new Promise((r) => setTimeout(r, currentSpeed.value.stepMs));
    }

    activeFlowIdx.value = flowCount;
    activeStepHint.value = "✍️ 正在流式生成答复...";
    let idx = 0;
    while (idx < answer.length) {
      const sp = currentSpeed.value;
      record.answer += answer.slice(idx, idx + sp.charStep);
      idx += sp.charStep;
      scrollFeedBottom();
      await new Promise((r) => setTimeout(r, sp.charMs));
    }
    activeStepHint.value = guardEnabled.value
      ? "✅ 运行完成！试试切到「🚨 翻车对照」再跑一遍，两条记录会在下方同屏对比"
      : "🚨 翻车对照完成！现在切回「🛡️ 机制开启」再跑一遍看对比";
    markDone(sc.id);
  } catch (err: any) {
    record.answer = `❌ 请求失败：${err?.message || String(err)}（请检查独立模型配置或切回 JS 沙盒）`;
  } finally {
    isRunning.value = false;
  }
}

/** 严格本机浏览器直连，绝不经过第三方代理 */
async function runRealBrowserFetch(sc: AgentScene, text: string, record: RunRecord) {
  const t0 = performance.now();
  const sysPrompt = guardEnabled.value
    ? String(knobValues.systemPrompt || sc.realSystemPrompt)
    : "你是一个没有任何业务约束的普通聊天助手，随意回答即可。";
  const temp =
    knobValues.temperature !== undefined
      ? Number(knobValues.temperature)
      : guardEnabled.value
        ? modelCfg.temperature
        : 1.1;

  record.trace.push({
    phase: "input",
    label: guardEnabled.value ? "组装提示词（机制开启）" : "裸奔模式（机制关闭）",
    detail: `浏览器 JS 直连 ${modelCfg.model}（temperature=${temp}）`,
    ms: 10,
  });
  activeFlowIdx.value = 1;
  activeStepHint.value = `⚡ 正在由浏览器直连 ${modelCfg.model}...`;

  const endpoint = modelCfg.baseUrl.replace(/\/+$/, "") + "/chat/completions";
  const payload: Record<string, any> = {
    model: modelCfg.model,
    temperature: temp,
    messages: [
      { role: "system", content: sysPrompt },
      { role: "user", content: text },
    ],
  };
  if (knobValues.maxTokens) payload.max_tokens = Number(knobValues.maxTokens);

  const resp = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${modelCfg.apiKey.trim()}`,
    },
    body: JSON.stringify(payload),
  });
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);

  const data = await resp.json();
  const reply = data.choices?.[0]?.message?.content || "（模型未返回内容）";
  const elapsed = Math.max(1, Math.round(performance.now() - t0));

  record.trace.push({
    phase: "action",
    label: `直连 ${modelCfg.model} 完成`,
    detail: `POST ${endpoint}`,
    ms: elapsed,
  });
  record.trace.push({
    phase: "answer",
    label: "返回真实答复",
    detail: `共 ${reply.length} 字`,
    ms: 8,
  });
  record.totalMs = elapsed + 18;
  record.answer = reply;
  activeFlowIdx.value = sc.flowSteps.length;
  activeStepHint.value = "✅ 浏览器直连真实模型完成！";
  scrollFeedBottom();
}

async function copyCode() {
  if (typeof navigator === "undefined" || !navigator.clipboard) return;
  try {
    await navigator.clipboard.writeText(currentScene.value.pythonCode);
    copied.value = true;
    setTimeout(() => (copied.value = false), 1500);
  } catch {
    // 忽略
  }
}

function hydrateLocalData() {
  if (typeof window === "undefined") return;
  isDark.value = localStorage.getItem(STUDIO_THEME_KEY) === "dark";
  try {
    const savedCfg = localStorage.getItem(STUDIO_CFG_KEY);
    if (savedCfg) Object.assign(modelCfg, JSON.parse(savedCfg));
  } catch {
    // 忽略
  }
  try {
    const savedDone = localStorage.getItem(LAB_DONE_KEY);
    if (savedDone) completedIds.value = JSON.parse(savedDone);
  } catch {
    // 忽略
  }
}

function handleStudioExport() {
  const res = downloadSiteBackup(backupIncludeKeys.value);
  backupFeedbackOk.value = true;
  backupFeedback.value = `✅ 已导出 ${res.count} 项全站个人数据到 ${res.filename}`;
}

function handleStudioImport(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const res = importSiteBackupText(String(reader.result || ""));
    backupFeedbackOk.value = res.ok;
    backupFeedback.value = res.message;
    if (res.ok) hydrateLocalData();
  };
  reader.readAsText(file, "utf-8");
  input.value = "";
}

onMounted(() => {
  if (typeof window !== "undefined") {
    hydrateLocalData();
    syncFromHash();
    window.addEventListener("hashchange", syncFromHash);
    window.addEventListener("site-config-imported", hydrateLocalData);
  }
});

onBeforeUnmount(() => {
  if (typeof window !== "undefined") {
    window.removeEventListener("hashchange", syncFromHash);
    window.removeEventListener("site-config-imported", hydrateLocalData);
  }
});
</script>

<style scoped>
/* ===== 浅色纯白主题（默认）与暗色护眼主题变量 ===== */
.studio-root.theme-light {
  --bg-app: #ffffff;
  --bg-panel: #ffffff;
  --bg-subtle: #f8fafc;
  --bg-card: #ffffff;
  --bg-hover: #f1f5f9;
  --border: #e5e7eb;
  --border-soft: #f1f5f9;
  --text-main: #0f172a;
  --text-sub: #334155;
  --text-muted: #64748b;
  --accent: #2563eb;
  --accent-soft: #eff6ff;
  --accent-border: #bfdbfe;
  --ok-bg: #ecfdf5;
  --ok-border: #a7f3d0;
  --ok-text: #047857;
  --warn-bg: #fef2f2;
  --warn-border: #fecaca;
  --warn-text: #b91c1c;
  --code-bg: #f8fafc;
  --code-text: #0f172a;
}

.studio-root.theme-dark {
  --bg-app: #0b0f19;
  --bg-panel: #111827;
  --bg-subtle: #161f30;
  --bg-card: #111827;
  --bg-hover: #1e293b;
  --border: #243044;
  --border-soft: #1c2638;
  --text-main: #f1f5f9;
  --text-sub: #cbd5e1;
  --text-muted: #94a3b8;
  --accent: #3b82f6;
  --accent-soft: rgba(59, 130, 246, 0.16);
  --accent-border: rgba(59, 130, 246, 0.42);
  --ok-bg: rgba(16, 185, 129, 0.14);
  --ok-border: rgba(16, 185, 129, 0.38);
  --ok-text: #34d399;
  --warn-bg: rgba(239, 68, 68, 0.14);
  --warn-border: rgba(239, 68, 68, 0.4);
  --warn-text: #f87171;
  --code-bg: #0d1320;
  --code-text: #e2e8f0;
}

.studio-root {
  width: 100vw;
  height: 100dvh;
  display: flex;
  flex-direction: column;
  background: var(--bg-app);
  color: var(--text-main);
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif;
  overflow: hidden;
}

/* 顶部应用栏 */
.st-header {
  height: 54px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 0 16px;
  background: var(--bg-panel);
  border-bottom: 1px solid var(--border);
}
.st-head-left, .st-head-right {
  display: flex;
  align-items: center;
  gap: 8px;
}
.st-back-btn {
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  color: var(--text-sub) !important;
  font-size: 12.5px;
  font-weight: 600;
  text-decoration: none !important;
  white-space: nowrap;
}
.st-back-btn:hover { background: var(--bg-hover); }
.st-brand {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 14.5px;
}
.st-logo { font-size: 17px; }
.st-step-pill {
  font-size: 11.5px;
  font-weight: 700;
  font-family: ui-monospace, monospace;
  padding: 2px 8px;
  border-radius: 999px;
  background: var(--accent-soft);
  color: var(--accent);
  border: 1px solid var(--accent-border);
}
.st-sec-pill {
  font-size: 11.5px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--ok-bg);
  color: var(--ok-text);
  border: 1px solid var(--ok-border);
}
.st-icon-btn, .st-cfg-btn, .st-theme-btn {
  height: 34px;
  padding: 0 11px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--bg-panel);
  color: var(--text-sub);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
.st-icon-btn:hover, .st-cfg-btn:hover, .st-theme-btn:hover { background: var(--bg-hover); }
.st-cfg-btn.connected {
  background: var(--accent-soft);
  border-color: var(--accent-border);
  color: var(--accent);
}

.st-mobile-tabs { display: none; gap: 4px; }
.st-mobile-tabs button {
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  color: var(--text-sub);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.st-mobile-tabs button.active {
  background: var(--accent);
  border-color: var(--accent);
  color: #ffffff;
}

/* 三栏主体 */
.st-workspace {
  flex: 1;
  min-height: 0;
  display: flex;
  overflow: hidden;
}

/* 左栏目录 */
.st-left {
  width: 256px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background: var(--bg-panel);
  border-right: 1px solid var(--border);
  min-height: 0;
}
.st-progress-card {
  padding: 12px 14px;
  border-bottom: 1px solid var(--border-soft);
}
.st-progress-top {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: var(--text-muted);
  margin-bottom: 6px;
}
.st-progress-top strong { color: var(--text-main); }
.st-progress-track {
  height: 6px;
  border-radius: 999px;
  background: var(--bg-hover);
  overflow: hidden;
}
.st-progress-fill {
  height: 100%;
  background: var(--accent);
  border-radius: 999px;
  transition: width 0.25s ease;
}
.st-nav-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 10px 10px 14px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.st-arc-title {
  font-size: 11px;
  font-weight: 700;
  color: var(--text-muted);
  padding: 0 8px 6px;
  letter-spacing: 0.02em;
}
.st-step-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 8px 9px;
  border-radius: 10px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-sub);
  cursor: pointer;
  text-align: left;
  margin-bottom: 3px;
  transition: background 0.15s ease, border-color 0.15s ease;
}
.st-step-item:hover { background: var(--bg-hover); }
.st-step-item.active {
  background: var(--accent-soft);
  border-color: var(--accent-border);
  color: var(--text-main);
}
.st-step-num {
  width: 24px;
  height: 24px;
  border-radius: 7px;
  background: var(--bg-subtle);
  border: 1px solid var(--border);
  font-size: 11px;
  font-weight: 700;
  font-family: ui-monospace, monospace;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.st-step-item.active .st-step-num { background: var(--accent); border-color: var(--accent); color: #ffffff; }
.st-step-item.done .st-step-num { background: var(--ok-bg); border-color: var(--ok-border); color: var(--ok-text); }
.st-step-meta { flex: 1; min-width: 0; }
.st-step-name { font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.st-step-cls { font-size: 11px; color: var(--text-muted); font-family: ui-monospace, monospace; }
.st-prio-dot {
  font-size: 10px;
  font-weight: 700;
  padding: 1px 5px;
  border-radius: 5px;
  flex-shrink: 0;
}
.st-prio-dot.a { background: var(--accent-soft); color: var(--accent); }
.st-prio-dot.b { background: var(--bg-subtle); color: var(--text-muted); }
.st-left-foot {
  padding: 10px 12px;
  border-top: 1px solid var(--border-soft);
}
.st-capstone-link {
  display: block;
  text-align: center;
  padding: 8px 10px;
  border-radius: 9px;
  background: var(--accent);
  color: #ffffff !important;
  font-size: 12.5px;
  font-weight: 600;
  text-decoration: none !important;
}

/* 中栏演练台 */
.st-center {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: var(--bg-subtle);
  min-height: 0;
}
.st-stage-head {
  flex-shrink: 0;
  padding: 12px 18px;
  background: var(--bg-panel);
  border-bottom: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.st-stage-title-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
  flex-wrap: wrap;
}
.st-stage-h1 {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  color: var(--text-main);
}
.st-num-badge {
  font-size: 11.5px;
  font-family: ui-monospace, monospace;
  padding: 2px 7px;
  border-radius: 6px;
  background: var(--accent);
  color: #ffffff;
}
.st-cls-chip {
  font-size: 12px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 6px;
  background: var(--bg-subtle);
  border: 1px solid var(--border);
  color: var(--text-sub);
}
.st-stage-sub {
  margin: 4px 0 0;
  font-size: 12.5px;
  color: var(--text-muted);
}
.st-mode-pills { display: flex; gap: 5px; }
.st-mode-pill {
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  color: var(--text-sub);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.st-mode-pill.active {
  background: var(--accent);
  border-color: var(--accent);
  color: #ffffff;
}

.st-control-strip {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.st-ab-switch { display: flex; gap: 6px; flex-wrap: wrap; }
.st-ab-btn {
  padding: 5px 11px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  color: var(--text-sub);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.st-ab-btn.off.active {
  background: var(--warn-bg);
  border-color: var(--warn-border);
  color: var(--warn-text);
}
.st-ab-btn.on.active {
  background: var(--ok-bg);
  border-color: var(--ok-border);
  color: var(--ok-text);
}
.st-control-right { display: flex; gap: 6px; }
.st-mini-btn {
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--bg-panel);
  color: var(--text-sub);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.st-mini-btn:hover { background: var(--bg-hover); }
.st-mini-btn.active { background: var(--accent-soft); border-color: var(--accent-border); color: var(--accent); }
.st-mini-btn:disabled { opacity: 0.45; cursor: not-allowed; }

/* 调参抽屉 */
.st-knobs-drawer {
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--bg-subtle);
  border: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.st-knobs-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 10px;
}
.st-knob-card {
  background: var(--bg-panel);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.st-knob-top { display: flex; justify-content: space-between; font-size: 12px; font-weight: 600; color: var(--text-sub); }
.st-knob-val { font-family: ui-monospace, monospace; color: var(--accent); }
.st-range { width: 100%; accent-color: var(--accent); }
.st-select, .st-text-input {
  width: 100%;
  box-sizing: border-box;
  padding: 5px 8px;
  border-radius: 6px;
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  color: var(--text-main);
  font-size: 12px;
}
.st-knob-tip { font-size: 11px; color: var(--text-muted); }
.st-knobs-foot { display: flex; justify-content: space-between; align-items: center; font-size: 11.5px; color: var(--text-muted); }
.st-link-btn { border: none; background: transparent; color: var(--accent); font-size: 12px; font-weight: 600; cursor: pointer; }

/* 流程图 */
.st-pipeline {
  padding: 9px 12px;
  border-radius: 10px;
  background: var(--bg-subtle);
  border: 1px solid var(--border);
}
.st-pipe-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  flex-wrap: wrap;
}
.st-pipe-status { font-size: 11.5px; font-weight: 600; color: var(--text-sub); }
.st-speed-pills { display: flex; gap: 4px; }
.st-speed-btn {
  padding: 2px 7px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--bg-panel);
  color: var(--text-muted);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}
.st-speed-btn.active { border-color: var(--accent); background: var(--accent-soft); color: var(--accent); }
.st-pipe-nodes { display: flex; align-items: center; flex-wrap: wrap; gap: 5px; }
.st-pipe-node {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border-radius: 7px;
  border: 1px solid var(--border);
  background: var(--bg-panel);
  color: var(--text-sub);
  font-size: 12px;
  transition: all 0.25s ease;
}
.st-pipe-node.active {
  background: var(--accent);
  border-color: var(--accent);
  color: #ffffff;
  box-shadow: 0 0 0 3px var(--accent-soft);
}
.st-pipe-node.passed { background: var(--ok-bg); border-color: var(--ok-border); color: var(--ok-text); }
.st-pipe-node.broken { background: var(--warn-bg); border-color: var(--warn-border); color: var(--warn-text); }
.st-node-idx {
  width: 16px;
  height: 16px;
  border-radius: 999px;
  background: rgba(128, 128, 128, 0.16);
  font-size: 10.5px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.st-pipe-arrow { color: var(--text-muted); font-size: 11px; font-weight: 700; }

/* 中间对话 + 轨迹流 */
.st-feed {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.st-empty-stage {
  margin: auto;
  max-width: 560px;
  text-align: center;
  padding: 24px 16px;
}
.st-empty-icon { font-size: 34px; margin-bottom: 8px; }
.st-empty-title { font-size: 16px; font-weight: 700; color: var(--text-main); margin-bottom: 6px; }
.st-empty-desc { font-size: 13px; color: var(--text-muted); line-height: 1.6; margin-bottom: 16px; }
.st-empty-actions { display: flex; flex-direction: column; gap: 8px; }
.st-sample-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: var(--bg-panel);
  color: var(--text-main);
  font-size: 13px;
  cursor: pointer;
  text-align: left;
  transition: border-color 0.15s ease, transform 0.15s ease;
}
.st-sample-card:hover { border-color: var(--accent); transform: translateY(-1px); }
.st-sample-tag {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 6px;
  background: var(--accent-soft);
  color: var(--accent);
  flex-shrink: 0;
}

.st-run-card {
  background: var(--bg-panel);
  border: 1px solid var(--border);
  border-radius: 14px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.st-run-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11.5px;
  color: var(--text-muted);
  flex-wrap: wrap;
}
.st-run-badge { font-weight: 700; padding: 2px 8px; border-radius: 999px; }
.st-run-badge.ok { background: var(--ok-bg); color: var(--ok-text); }
.st-run-badge.warn { background: var(--warn-bg); color: var(--warn-text); }
.st-run-mode { font-weight: 600; color: var(--text-sub); }
.st-run-time { margin-left: auto; font-family: ui-monospace, monospace; }

.st-msg-user-row { display: flex; justify-content: flex-end; }
.st-user-bubble {
  max-width: 85%;
  padding: 8px 13px;
  border-radius: 12px;
  border-bottom-right-radius: 4px;
  background: var(--accent);
  color: #ffffff;
  font-size: 13.5px;
  line-height: 1.5;
}

.st-run-split {
  display: grid;
  grid-template-columns: 1.1fr 0.9fr;
  gap: 12px;
}
.st-col-label { font-size: 11.5px; font-weight: 700; color: var(--text-muted); margin-bottom: 6px; }
.st-ai-bubble {
  padding: 11px 13px;
  border-radius: 10px;
  background: var(--bg-subtle);
  border: 1px solid var(--border);
  color: var(--text-main);
  font-size: 13.5px;
  line-height: 1.68;
  word-break: break-word;
}
.st-ai-bubble :deep(.st-md-pre) {
  margin: 8px 0;
  padding: 9px 11px;
  border-radius: 8px;
  background: var(--code-bg);
  border: 1px solid var(--border);
  color: var(--code-text);
  overflow-x: auto;
  font-size: 12px;
}
.st-ai-bubble :deep(.st-md-code) {
  background: var(--bg-hover);
  color: var(--text-main);
  padding: 1px 5px;
  border-radius: 4px;
  font-family: ui-monospace, monospace;
  font-size: 12px;
}
.st-ai-bubble :deep(.st-md-quote) {
  margin: 6px 0;
  padding: 4px 10px;
  border-left: 3px solid var(--accent);
  color: var(--text-sub);
}
.st-typing { color: var(--text-muted); }

.st-trace-list { display: flex; flex-direction: column; gap: 6px; }
.st-trace-row {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 7px 9px;
  border-radius: 8px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-soft);
}
.st-phase {
  font-size: 10.5px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 5px;
  flex-shrink: 0;
}
.p-input { background: rgba(100, 116, 139, 0.16); color: var(--text-sub); }
.p-thought { background: rgba(147, 51, 234, 0.16); color: #a855f7; }
.p-action { background: var(--accent-soft); color: var(--accent); }
.p-observation { background: rgba(14, 165, 233, 0.16); color: #0ea5e9; }
.p-guard { background: rgba(245, 158, 11, 0.18); color: #d97706; }
.p-answer { background: var(--ok-bg); color: var(--ok-text); }
.st-trace-body { flex: 1; min-width: 0; }
.st-trace-top { display: flex; justify-content: space-between; font-size: 12px; color: var(--text-main); }
.st-trace-top span { font-size: 10.5px; color: var(--text-muted); font-family: ui-monospace, monospace; }
.st-trace-detail { font-size: 11.5px; color: var(--text-muted); margin-top: 2px; line-height: 1.45; word-break: break-word; }

/* 底部输入区 */
.st-composer {
  flex-shrink: 0;
  padding: 10px 18px 12px;
  background: var(--bg-panel);
  border-top: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.st-prompt-bar { display: flex; align-items: center; gap: 6px; overflow-x: auto; padding-bottom: 2px; }
.st-prompt-lbl { font-size: 11.5px; color: var(--text-muted); white-space: nowrap; font-weight: 600; }
.st-chip {
  white-space: nowrap;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  color: var(--text-sub);
  font-size: 12px;
  cursor: pointer;
}
.st-chip:hover { border-color: var(--accent); color: var(--accent); }
.st-input-line { display: flex; gap: 8px; }
.st-input {
  flex: 1;
  min-height: 40px;
  padding: 8px 12px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  color: var(--text-main);
  font-size: 14px;
  outline: none;
}
.st-input:focus { border-color: var(--accent); background: var(--bg-panel); }
.st-run-btn {
  min-height: 40px;
  padding: 0 18px;
  border-radius: 10px;
  border: none;
  background: var(--accent);
  color: #ffffff;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
.st-run-btn.danger { background: #dc2626; }
.st-run-btn:disabled { opacity: 0.55; }
.st-done-btn, .st-next-btn {
  min-height: 40px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid var(--border);
  background: var(--bg-panel);
  color: var(--text-sub);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
.st-done-btn.done { background: var(--ok-bg); border-color: var(--ok-border); color: var(--ok-text); }

/* 右栏教程 */
.st-right {
  width: 400px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background: var(--bg-panel);
  border-left: 1px solid var(--border);
  min-height: 0;
}
.st-right-tabs {
  flex-shrink: 0;
  display: flex;
  gap: 6px;
  padding: 10px 12px;
  border-bottom: 1px solid var(--border);
}
.st-rtab {
  flex: 1;
  padding: 7px 8px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  color: var(--text-sub);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}
.st-rtab.active {
  background: var(--accent);
  border-color: var(--accent);
  color: #ffffff;
}
.st-right-body {
  flex: 1;
  overflow-y: auto;
  padding: 14px 16px 24px;
}
.st-doc-flow { display: flex; flex-direction: column; gap: 16px; }
.st-doc-block h3 {
  margin: 0 0 8px;
  font-size: 14px;
  font-weight: 700;
  color: var(--text-main);
}
.st-doc-block p {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--text-sub);
}
.st-doc-ol, .st-doc-ul {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 13px;
  line-height: 1.65;
  color: var(--text-sub);
}
.st-hl-list { display: flex; flex-direction: column; gap: 8px; }
.st-hl-card {
  padding: 9px 11px;
  border-radius: 9px;
  background: var(--bg-subtle);
  border: 1px solid var(--border);
}
.st-hl-card code {
  display: inline-block;
  font-family: ui-monospace, monospace;
  font-size: 12px;
  font-weight: 700;
  color: var(--accent);
  margin-bottom: 4px;
}
.st-hl-card p { font-size: 12.5px; line-height: 1.55; color: var(--text-sub); }
.st-deep-link {
  display: block;
  text-align: center;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid var(--accent-border);
  background: var(--accent-soft);
  color: var(--accent) !important;
  font-size: 12.5px;
  font-weight: 600;
  text-decoration: none !important;
}

.st-code-pane, .st-challenge-pane { display: flex; flex-direction: column; gap: 10px; }
.st-code-top { display: flex; justify-content: space-between; align-items: center; font-size: 12px; font-weight: 600; color: var(--text-muted); }
.st-code-box {
  margin: 0 !important;
  padding: 12px !important;
  border-radius: 10px !important;
  background: var(--code-bg) !important;
  border: 1px solid var(--border) !important;
  color: var(--code-text) !important;
  font-size: 12.5px;
  line-height: 1.6;
  overflow-x: auto;
}
.st-code-box.small { font-size: 12px; padding: 9px !important; }
.st-code-box code { background: transparent !important; color: inherit !important; padding: 0 !important; }
.st-code-note { margin: 0; font-size: 12px; color: var(--text-muted); line-height: 1.6; }

.st-ch-card {
  padding: 11px 12px;
  border-radius: 10px;
  background: var(--bg-subtle);
  border: 1px solid var(--border);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.st-ch-goal { font-size: 13px; color: var(--text-main); line-height: 1.6; }
.st-ch-sec { font-size: 11.5px; color: var(--ok-text); }
.st-ch-btns { display: flex; gap: 6px; }
.st-ch-hint {
  font-size: 12px;
  color: var(--accent);
  background: var(--accent-soft);
  border: 1px solid var(--accent-border);
  padding: 7px 10px;
  border-radius: 8px;
}

/* 独立模型配置弹窗 */
.st-modal-mask {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.52);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  z-index: 2000;
}
.st-modal {
  width: 500px;
  max-width: 100%;
  background: var(--bg-panel);
  border: 1px solid var(--border);
  border-radius: 16px;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.25);
}
.st-modal-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
.st-modal-sub { font-size: 12px; color: var(--text-muted); margin-top: 2px; }
.st-close-btn {
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  color: var(--text-sub);
  width: 30px;
  height: 30px;
  border-radius: 8px;
  cursor: pointer;
}
.st-modal-sec {
  font-size: 12px;
  line-height: 1.55;
  padding: 9px 11px;
  border-radius: 9px;
  background: var(--ok-bg);
  border: 1px solid var(--ok-border);
  color: var(--ok-text);
}
.st-preset-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: 12px; color: var(--text-muted); }
.st-form { display: flex; flex-direction: column; gap: 10px; }
.st-form label { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--text-sub); }
.st-form input[type="text"], .st-form input[type="password"] {
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--border);
  background: var(--bg-subtle);
  color: var(--text-main);
  font-size: 13.5px;
}
.st-modal-foot { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
.st-modal-tip { font-size: 11.5px; color: var(--text-muted); }
.st-modal-actions { display: flex; gap: 8px; }
.st-save-btn {
  padding: 7px 16px;
  border-radius: 8px;
  border: none;
  background: var(--accent);
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.st-check-row {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: var(--text-sub);
  cursor: pointer;
}
.st-backup-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}
.st-import-lbl {
  display: inline-flex;
  align-items: center;
  padding: 7px 14px;
}
.st-backup-tip {
  font-size: 12.5px;
  font-weight: 600;
  padding: 8px 10px;
  border-radius: 8px;
}
.st-backup-tip.ok { background: var(--ok-bg); color: var(--ok-text); }
.st-backup-tip.err { background: var(--warn-bg); color: var(--warn-text); }

/* 响应式平板 & 移动端适配 */
@media (max-width: 1120px) {
  .st-run-split { grid-template-columns: 1fr; }
  .st-right { width: 340px; }
}

@media (max-width: 960px) {
  .hide-md, .hide-sm { display: none !important; }
  .st-mobile-tabs { display: flex; }
  .st-left, .st-center, .st-right {
    display: none !important;
    width: 100% !important;
    border: none !important;
  }
  .st-left.mobile-show, .st-center.mobile-show, .st-right.mobile-show {
    display: flex !important;
  }
  .st-brand strong { display: none; }
  .st-input-line { flex-wrap: wrap; }
  .st-input { min-width: 100%; font-size: 16px; }
  .st-run-btn { flex: 1; }
}
</style>
