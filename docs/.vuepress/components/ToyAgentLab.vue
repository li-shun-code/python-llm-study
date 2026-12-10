<template>
  <div class="lab-single">
    <!-- 顶部栏：关卡标识 + 模式切换 -->
    <div class="lab-topbar">
      <div class="lab-topbar-left">
        <span class="lab-kicker">第 {{ currentScene.num }} / {{ totalScenes }} 关 · {{ currentScene.className }}</span>
        <span :class="['lab-prio-pill', currentScene.priority.startsWith('A') ? 'prio-a' : 'prio-b']">
          {{ currentScene.priority }}
        </span>
        <span class="lab-stat">总进度 {{ completedIds.length }}/{{ totalScenes }}</span>
      </div>

      <div class="lab-mode-switch">
        <button
          type="button"
          :class="['lab-mode-btn', { active: runMode === 'mock' }]"
          @click="runMode = 'mock'"
        >
          🎭 本地 JS 沙盒
        </button>
        <button
          type="button"
          :class="['lab-mode-btn', { active: runMode === 'real' }]"
          @click="switchToRealMode"
        >
          ⚡ 浏览器直连真模型{{ savedApiModel ? ` (${savedApiModel})` : "" }}
        </button>
      </div>
    </div>

    <!-- 能力增量 + 关联教程链接 -->
    <div class="lab-intro-bar">
      <div class="lab-delta">✨ {{ currentScene.addedCapability }}</div>
      <div class="lab-intro-right">
        <span class="lab-sec-badge" title="所有真模型请求均由你本机浏览器直接发起，绝不经过任何第三方中转">
          🔒 纯前端 JS 执行 · 密钥不经第三方
        </span>
        <a :href="resolveLink(currentScene.docPath)" class="lab-doc-link">
          📖 {{ currentScene.docLabel }} →
        </a>
      </div>
    </div>

    <!-- A/B 机制对照开关（翻车现场 vs 开启机制） -->
    <div v-if="currentExtra" class="lab-ab-bar">
      <div class="lab-ab-left">
        <span class="lab-ab-title">🔬 A/B 对照实验：</span>
        <div class="lab-ab-toggle">
          <button
            type="button"
            :class="['lab-ab-btn off', { active: !guardEnabled }]"
            :disabled="isRunning"
            @click="guardEnabled = false"
          >
            🚨 {{ currentExtra.abLabels.off }}
          </button>
          <button
            type="button"
            :class="['lab-ab-btn on', { active: guardEnabled }]"
            :disabled="isRunning"
            @click="guardEnabled = true"
          >
            🛡️ {{ currentExtra.abLabels.on }}
          </button>
        </div>
      </div>
      <div :class="['lab-ab-desc', guardEnabled ? 'is-on' : 'is-off']">
        {{ guardEnabled ? currentExtra.abLabels.onDesc : currentExtra.abLabels.offDesc }}
      </div>
    </div>

    <!-- 实时动态流程图 -->
    <div class="lab-flow-box">
      <div class="lab-flow-head">
        <div class="lab-flow-label">
          {{ activeStepHint || "⚡ 执行流程图（运行后逐步点亮每一步）" }}
        </div>
        <div class="lab-speed-group">
          <button
            v-for="sp in SPEEDS"
            :key="sp.key"
            type="button"
            :class="['lab-speed-btn', { active: speedKey === sp.key }]"
            @click="speedKey = sp.key"
          >
            {{ sp.label }}
          </button>
        </div>
      </div>
      <div class="lab-flow-nodes">
        <template v-for="(step, idx) in currentScene.flowSteps" :key="step">
          <div
            :class="[
              'lab-flow-node',
              {
                active: activeFlowIdx === idx,
                passed: activeFlowIdx > idx || (!isRunning && visibleTrace.length > 0),
                broken: !guardEnabled && activeFlowIdx >= idx && visibleTrace.length > 0,
              },
            ]"
          >
            <span class="lab-flow-idx">{{ idx + 1 }}</span>
            <span>{{ step }}</span>
          </div>
          <span v-if="idx < currentScene.flowSteps.length - 1" class="lab-flow-arrow">→</span>
        </template>
      </div>
    </div>

    <!-- 三标签切换：在线实验 / 改 Bug 挑战 / 极简源码 -->
    <div class="lab-tabs">
      <button type="button" :class="['lab-tab', { active: activeTab === 'run' }]" @click="activeTab = 'run'">
        ▶ 在线实验 & 实时轨迹
      </button>
      <button
        v-if="currentExtra"
        type="button"
        :class="['lab-tab', { active: activeTab === 'challenge' }]"
        @click="activeTab = 'challenge'"
      >
        🧪 本地改 Bug 挑战
      </button>
      <button type="button" :class="['lab-tab', { active: activeTab === 'code' }]" @click="activeTab = 'code'">
        🐍 极简 Python MVP 源码
      </button>
    </div>

    <!-- 面板 1：在线实验 + 参数调节 + 执行轨迹 -->
    <div v-show="activeTab === 'run'" class="lab-panel">
      <!-- 实时可调参数区 -->
      <div v-if="currentExtra && currentExtra.knobs.length" class="lab-knobs-box">
        <div class="lab-knobs-head">
          <span>🎛️ 实时可调参数（修改后点「运行本关」直接观察结果变化）</span>
          <button type="button" class="lab-knob-reset" @click="resetKnobs">↺ 重置参数</button>
        </div>
        <div class="lab-knobs-grid">
          <div v-for="knob in currentExtra.knobs" :key="knob.key" class="lab-knob-item">
            <div class="lab-knob-label-row">
              <label :for="'knob-' + knob.key">{{ knob.label }}</label>
              <span v-if="knob.type === 'range'" class="lab-knob-val">
                {{ knobValues[knob.key] }}{{ knob.unit ? ` ${knob.unit}` : "" }}
              </span>
            </div>

            <input
              v-if="knob.type === 'range'"
              :id="'knob-' + knob.key"
              v-model.number="knobValues[knob.key]"
              type="range"
              :min="knob.min"
              :max="knob.max"
              :step="knob.step"
              class="lab-range"
              :disabled="isRunning"
            />
            <select
              v-else-if="knob.type === 'select'"
              :id="'knob-' + knob.key"
              v-model="knobValues[knob.key]"
              class="lab-select"
              :disabled="isRunning"
            >
              <option v-for="opt in knob.options" :key="opt.value" :value="opt.value">
                {{ opt.label }}
              </option>
            </select>
            <input
              v-else
              :id="'knob-' + knob.key"
              v-model="knobValues[knob.key]"
              type="text"
              class="lab-knob-text"
              :disabled="isRunning"
            />
            <div v-if="knob.tip" class="lab-knob-tip">{{ knob.tip }}</div>
          </div>
        </div>
      </div>

      <div class="lab-prompts">
        <span class="lab-prompts-label">一键试跑：</span>
        <button
          v-for="(p, pi) in currentScene.samplePrompts"
          :key="pi"
          type="button"
          class="lab-prompt-chip"
          :disabled="isRunning"
          @click="runWithPrompt(p)"
        >
          {{ p }}
        </button>
      </div>

      <div class="lab-input-row">
        <input
          v-model="promptInput"
          type="text"
          class="lab-input"
          placeholder="输入你想测试的话，或直接点上方「一键试跑」..."
          :disabled="isRunning"
          @keydown.enter="runCurrentScene"
        />
        <button
          type="button"
          :class="['lab-run-btn', { danger: !guardEnabled }]"
          :disabled="isRunning"
          @click="runCurrentScene"
        >
          {{ isRunning ? "运行中..." : guardEnabled ? "▶ 运行（机制开启）" : "▶ 运行（看翻车）" }}
        </button>
      </div>

      <div v-if="modeHint" class="lab-hint">{{ modeHint }}</div>

      <div v-if="lastPrompt || outputText || isRunning" class="lab-result-grid">
        <div class="lab-chat-result">
          <div v-if="lastPrompt" class="lab-msg-user">
            <span class="lab-role">你</span>
            <div class="lab-user-text">{{ lastPrompt }}</div>
          </div>
          <div class="lab-msg-ai">
            <span class="lab-role">
              {{ currentScene.className }}
              <em :class="['lab-state-tag', lastRunGuard ? 'ok' : 'warn']">
                {{ lastRunGuard ? "机制开启" : "翻车对照" }}
              </em>
            </span>
            <div
              class="lab-ai-text"
              v-html="outputText ? renderMarkdown(outputText) : '正在按步骤执行智能体流程...'"
            ></div>
          </div>
        </div>

        <div v-if="visibleTrace.length" class="lab-trace-panel">
          <div class="lab-trace-title">🔍 执行轨迹（{{ visibleTrace.length }} 步 · 约 {{ totalMs }}ms）</div>
          <div class="lab-trace-list">
            <div v-for="(st, si) in visibleTrace" :key="si" class="lab-trace-item">
              <span :class="['lab-phase-tag', 'phase-' + st.phase]">{{ phaseName(st.phase) }}</span>
              <div class="lab-trace-content">
                <div class="lab-trace-head">
                  <strong>{{ st.label }}</strong>
                  <span class="lab-trace-ms">{{ st.ms }}ms</span>
                </div>
                <div class="lab-trace-detail">{{ st.detail }}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 面板 2：本地 Python 改 Bug 挑战（纯 Pyodide 本地运行，零联网、零 API Key） -->
    <div v-if="currentExtra" v-show="activeTab === 'challenge'" class="lab-panel">
      <div class="lab-challenge-banner">
        <div class="lab-challenge-goal">
          <strong>🎯 破关任务：</strong>{{ currentExtra.challengeGoal }}
        </div>
        <div class="lab-challenge-meta">
          <span>🔒 本挑战在浏览器本地 WebAssembly Python 中运行，使用纯内存 Mock 函数，不联网也不需要任何 API Key。</span>
        </div>
        <div class="lab-challenge-actions">
          <button type="button" class="lab-sec-toggle" @click="showHint = !showHint">
            {{ showHint ? "隐藏提示" : "💡 查看思路提示" }}
          </button>
          <button type="button" class="lab-sec-toggle" @click="showSolution = !showSolution">
            {{ showSolution ? "隐藏参考答案" : "🔑 查看参考修复" }}
          </button>
        </div>
        <div v-if="showHint" class="lab-challenge-hint">💡 {{ currentExtra.challengeHint }}</div>
        <pre v-if="showSolution" class="lab-solution-pre"><code v-html="highlightCode(currentExtra.challengeSolution, 'python')"></code></pre>
      </div>

      <PythonRunner
        :key="currentScene.id"
        :title="currentExtra.challengeTitle"
        :initial-code="currentExtra.challengeCode"
      />
    </div>

    <!-- 面板 3：极简 Python MVP 源码 -->
    <div v-show="activeTab === 'code'" class="lab-panel">
      <div class="lab-code-bar">
        <span>🐍 {{ currentScene.className }} 最小可运行核心代码（供复制到本地项目参考）</span>
        <button type="button" class="lab-copy-btn" @click="copyCode">
          {{ copied ? "✅ 已复制" : "📋 复制代码" }}
        </button>
      </div>
      <pre class="lab-code-pre"><code v-html="highlightCode(currentScene.pythonCode, 'python')"></code></pre>
    </div>

    <!-- 底部通关打卡 + 上下关切换 -->
    <div class="lab-footer-nav">
      <a v-if="prevScene" :href="resolveLink(`/agent-lab/studio.html#step${prevScene.num}`)" class="lab-nav-btn">
        ← 第 {{ prevScene.num }} 关：{{ prevScene.title }}
      </a>
      <span v-else class="lab-nav-placeholder"></span>

      <button
        type="button"
        :class="['lab-done-btn', { done: completedIds.includes(currentScene.id) }]"
        @click="toggleDone(currentScene.id)"
      >
        {{ completedIds.includes(currentScene.id) ? "✅ 本关已通关" : "○ 标记本关已掌握" }}
      </button>

      <a v-if="nextScene" :href="resolveLink(`/agent-lab/studio.html#step${nextScene.num}`)" class="lab-nav-btn primary">
        第 {{ nextScene.num }} 关：{{ nextScene.title }} →
      </a>
      <a v-else :href="resolveLink('/capstone/live-demo.html')" class="lab-nav-btn primary">
        进入终章：智能客服实战 →
      </a>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from "vue";
import { withBase } from "vuepress/client";
import { AGENT_SCENES, type AgentScene, type LabTraceStep } from "./agentLabData";
import { AGENT_LAB_EXTRAS, type SceneLabExtra } from "./agentLabExtras";
import {
  buildDynamicMock,
  createEmptySessionState,
  executeRealBrowserFetch,
  migrateCompletedIds,
  resolveSceneId,
} from "./agentLabEngine";
import { highlightCode } from "./codeHighlight";
import PythonRunner from "./PythonRunner.vue";

const props = withDefaults(
  defineProps<{
    sceneId?: string;
  }>(),
  {
    sceneId: "01-chat-mvp",
  }
);

const LAB_DONE_KEY = "py_llm_study_lab_done_v1";
const AI_CFG_KEY = "py_llm_study_ai_cfg_v1";
const totalScenes = AGENT_SCENES.length;
const sessionState = reactive(createEmptySessionState());

const currentIndex = computed(() => {
  const mapped = resolveSceneId(props.sceneId);
  const idx = AGENT_SCENES.findIndex((s) => s.id === mapped);
  return idx >= 0 ? idx : 0;
});

const currentScene = computed<AgentScene>(() => AGENT_SCENES[currentIndex.value]);
const currentExtra = computed<SceneLabExtra | undefined>(() => AGENT_LAB_EXTRAS[currentScene.value.id]);
const prevScene = computed(() => (currentIndex.value > 0 ? AGENT_SCENES[currentIndex.value - 1] : null));
const nextScene = computed(() =>
  currentIndex.value < AGENT_SCENES.length - 1 ? AGENT_SCENES[currentIndex.value + 1] : null
);

const SPEEDS = [
  { key: "slow", label: "超慢 0.5x", stepMs: 1400, charStep: 2, charMs: 28 },
  { key: "normal", label: "教学 1x", stepMs: 800, charStep: 3, charMs: 22 },
  { key: "fast", label: "快速 2x", stepMs: 320, charStep: 6, charMs: 14 },
] as const;

const speedKey = ref<"slow" | "normal" | "fast">("normal");
const activeStepHint = ref<string>("");
const currentSpeed = computed(() => SPEEDS.find((s) => s.key === speedKey.value) || SPEEDS[1]);

const activeTab = ref<"run" | "challenge" | "code">("run");
const runMode = ref<"mock" | "real">("mock");
const guardEnabled = ref<boolean>(true);
const lastRunGuard = ref<boolean>(true);
const knobValues = reactive<Record<string, any>>({});

const promptInput = ref<string>(currentScene.value.samplePrompts[0] || "");
const lastPrompt = ref<string>("");
const outputText = ref<string>("");
const visibleTrace = ref<LabTraceStep[]>([]);
const activeFlowIdx = ref<number>(-1);
const isRunning = ref<boolean>(false);
const copied = ref<boolean>(false);
const modeHint = ref<string>("");
const completedIds = ref<string[]>([]);
const savedApiModel = ref<string>("");
const showHint = ref<boolean>(false);
const showSolution = ref<boolean>(false);

const totalMs = computed(() => visibleTrace.value.reduce((acc, item) => acc + item.ms, 0));

function resetKnobs() {
  Object.keys(knobValues).forEach((k) => delete knobValues[k]);
  if (currentExtra.value) {
    for (const k of currentExtra.value.knobs) {
      knobValues[k.key] = k.defaultValue;
    }
  }
}

resetKnobs();

watch(
  () => props.sceneId,
  () => {
    promptInput.value = currentScene.value.samplePrompts[0] || "";
    lastPrompt.value = "";
    outputText.value = "";
    visibleTrace.value = [];
    activeFlowIdx.value = -1;
    activeStepHint.value = "";
    modeHint.value = "";
    guardEnabled.value = true;
    showHint.value = false;
    showSolution.value = false;
    activeTab.value = "run";
    sessionState.chatHistory.splice(0, sessionState.chatHistory.length);
    Object.keys(sessionState.userProfile).forEach((k) => delete sessionState.userProfile[k]);
    sessionState.profileHistory.splice(0, sessionState.profileHistory.length);
    resetKnobs();
  }
);

function resolveLink(path: string): string {
  return withBase(path);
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

  text = text.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (_m, lang, code) => {
    const idx = blocks.length;
    blocks.push(`<pre class="lab-md-pre"><code>${highlightCode(code.replace(/\n$/, ""), lang)}</code></pre>`);
    return `@@BLOCK_${idx}@@`;
  });

  const inlineCodes: string[] = [];
  text = text.replace(/`([^`\n]+)`/g, (_m, code) => {
    const idx = inlineCodes.length;
    inlineCodes.push(`<code class="lab-md-code">${escapeHtml(code)}</code>`);
    return `@@CODE_${idx}@@`;
  });

  text = escapeHtml(text);
  text = text.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/(^|\n)&gt;\s?(.+)/g, '$1<blockquote class="lab-md-quote">$2</blockquote>');
  text = text.replace(/\n/g, "<br>");

  inlineCodes.forEach((html, i) => {
    text = text.replace(`@@CODE_${i}@@`, html);
  });
  blocks.forEach((html, i) => {
    text = text.replace(`@@BLOCK_${i}@@`, html);
  });
  return text;
}

function loadSavedConfig(): { baseUrl: string; model: string; apiKey: string; temperature?: number } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(AI_CFG_KEY);
    if (!raw) return null;
    const cfg = JSON.parse(raw);
    if (cfg?.apiKey && cfg?.baseUrl && cfg?.model) {
      savedApiModel.value = cfg.model;
      return cfg;
    }
  } catch {
    // 忽略
  }
  return null;
}

function switchToRealMode() {
  const cfg = loadSavedConfig();
  if (!cfg) {
    modeHint.value =
      "提示：请先点右下角「🤖 AI 助手 → ⚙️ 模型」填入你自己的 DeepSeek / 通义千问 Key 或本地 Ollama 配置。密钥仅保存在你的浏览器 localStorage，直接由本机浏览器发往模型厂商，不经过任何第三方服务器。";
    runMode.value = "mock";
    return;
  }
  modeHint.value = "";
  runMode.value = "real";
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

function persistDone() {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(LAB_DONE_KEY, JSON.stringify(completedIds.value));
    window.dispatchEvent(new Event("study-progress-updated"));
  } catch {
    // 忽略
  }
}

function runWithPrompt(p: string) {
  promptInput.value = p;
  runCurrentScene();
}

async function runCurrentScene() {
  const text = promptInput.value.trim() || currentScene.value.samplePrompts[0];
  if (!text || isRunning.value) return;

  isRunning.value = true;
  modeHint.value = "";
  lastPrompt.value = text;
  lastRunGuard.value = guardEnabled.value;
  outputText.value = "";
  visibleTrace.value = [];
  activeFlowIdx.value = 0;

  const sc = currentScene.value;
  const flowCount = sc.flowSteps.length;

  try {
    if (runMode.value === "real") {
      const cfg = loadSavedConfig();
      if (!cfg) {
        runMode.value = "mock";
      } else {
        const res = await executeRealBrowserFetch({
          sc,
          text,
          guardEnabled: guardEnabled.value,
          knobValues,
          modelCfg: {
            baseUrl: cfg.baseUrl,
            model: cfg.model,
            apiKey: cfg.apiKey,
            temperature: cfg.temperature ?? 0.3,
          },
          state: sessionState,
          onStep: (step, flowIdx, hint) => {
            visibleTrace.value.push(step);
            activeFlowIdx.value = flowIdx;
            activeStepHint.value = hint;
          },
        });
        outputText.value = res.answer;
        activeFlowIdx.value = flowCount;
        markDone(sc.id);
        return;
      }
    }

    const { trace, answer } = buildDynamicMock(
      sc,
      currentExtra.value,
      text,
      guardEnabled.value,
      knobValues,
      sessionState
    );

    for (let i = 0; i < trace.length; i++) {
      const stepObj = trace[i];
      activeFlowIdx.value = Math.min(
        flowCount - 1,
        Math.round((i / Math.max(1, trace.length - 1)) * (flowCount - 1))
      );
      activeStepHint.value = `⏳ 正在执行第 ${i + 1}/${trace.length} 步：${stepObj.label}`;
      visibleTrace.value.push(stepObj);
      await new Promise((r) => setTimeout(r, currentSpeed.value.stepMs));
    }
    activeFlowIdx.value = flowCount;
    activeStepHint.value = "✍️ 所有前置步骤完成，正在生成最终答复...";

    let idx = 0;
    while (idx < answer.length) {
      const sp = currentSpeed.value;
      outputText.value += answer.slice(idx, idx + sp.charStep);
      idx += sp.charStep;
      await new Promise((r) => setTimeout(r, sp.charMs));
    }
    activeStepHint.value = guardEnabled.value
      ? "✅ 执行完成！试试切换「关闭机制」或调整参数对比效果，也可点上方「🧪 本地改 Bug 挑战」动手写代码"
      : "🚨 翻车对照完成！现在切回「🛡️ 开启机制」再跑一遍，直观感受工程护栏的价值";
    markDone(sc.id);
  } catch (err: any) {
    outputText.value = `❌ 请求失败：${err?.message || String(err)}（请检查模型配置或切回「本地 JS 沙盒」继续实验）`;
  } finally {
    isRunning.value = false;
  }
}

async function copyCode() {
  if (typeof navigator === "undefined" || !navigator.clipboard) return;
  try {
    await navigator.clipboard.writeText(currentScene.value.pythonCode);
    copied.value = true;
    setTimeout(() => (copied.value = false), 1600);
  } catch {
    // 忽略
  }
}

onMounted(() => {
  loadSavedConfig();
  if (typeof window !== "undefined") {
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
  }
});
</script>

<style scoped>
.lab-single {
  margin: 16px 0 28px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 16px;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow: 0 2px 16px rgba(15, 23, 42, 0.03);
  color: #0f172a;
}

.lab-topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding-bottom: 12px;
  border-bottom: 1px solid #f1f5f9;
}
.lab-topbar-left { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.lab-kicker { font-size: 13px; font-weight: 700; color: #0f172a; font-family: ui-monospace, SFMono-Regular, monospace; }
.lab-prio-pill { font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 999px; }
.prio-a { background: #dbeafe; color: #1d4ed8; }
.prio-b { background: #f1f5f9; color: #64748b; }
.lab-stat { font-size: 12px; color: #64748b; }

.lab-mode-switch { display: flex; gap: 6px; flex-wrap: wrap; }
.lab-mode-btn {
  padding: 6px 12px;
  min-height: 36px;
  border-radius: 999px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #475569;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.lab-mode-btn.active { background: #2563eb; border-color: #2563eb; color: #ffffff; }

.lab-intro-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}
.lab-intro-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.lab-delta {
  font-size: 13px;
  font-weight: 600;
  color: #0369a1;
  background: #f0f9ff;
  border: 1px solid #bae6fd;
  padding: 5px 12px;
  border-radius: 9px;
}
.lab-sec-badge {
  font-size: 11.5px;
  font-weight: 600;
  color: #047857;
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  padding: 4px 10px;
  border-radius: 999px;
}
.lab-doc-link {
  font-size: 12.5px;
  font-weight: 600;
  color: #2563eb !important;
  text-decoration: none !important;
}

/* A/B 对照开关栏 */
.lab-ab-bar {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  border-radius: 12px;
  background: #fafbfc;
  border: 1px solid #e2e8f0;
}
.lab-ab-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.lab-ab-title { font-size: 12.5px; font-weight: 700; color: #334155; }
.lab-ab-toggle { display: flex; flex-wrap: wrap; gap: 6px; }
.lab-ab-btn {
  padding: 6px 12px;
  border-radius: 9px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #475569;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}
.lab-ab-btn.off.active {
  background: #fef2f2;
  border-color: #ef4444;
  color: #b91c1c;
}
.lab-ab-btn.on.active {
  background: #ecfdf5;
  border-color: #10b981;
  color: #047857;
}
.lab-ab-desc {
  font-size: 12px;
  line-height: 1.5;
  padding: 6px 10px;
  border-radius: 8px;
}
.lab-ab-desc.is-on { background: #f0fdf4; color: #166534; }
.lab-ab-desc.is-off { background: #fef2f2; color: #991b1b; }

/* 流程图 */
.lab-flow-box {
  background: #f8fafc;
  border: 1px solid #eef2f6;
  border-radius: 12px;
  padding: 12px 14px;
}
.lab-flow-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
}
.lab-flow-label { font-size: 12px; font-weight: 700; color: #334155; }
.lab-speed-group { display: flex; gap: 4px; }
.lab-speed-btn {
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #64748b;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
}
.lab-speed-btn.active { border-color: #2563eb; background: #eff6ff; color: #1d4ed8; }
.lab-flow-nodes { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
.lab-flow-node {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 11px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  font-size: 12.5px;
  color: #334155;
  transition: all 0.3s ease;
}
.lab-flow-node.active {
  border-color: #2563eb;
  background: #2563eb;
  color: #ffffff;
  box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.16);
}
.lab-flow-node.passed { border-color: #a7f3d0; background: #ecfdf5; color: #047857; }
.lab-flow-node.broken { border-color: #fecaca; background: #fef2f2; color: #b91c1c; }
.lab-flow-idx {
  width: 18px;
  height: 18px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.08);
  font-size: 11px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.lab-flow-node.active .lab-flow-idx { background: rgba(255, 255, 255, 0.25); color: #ffffff; }
.lab-flow-arrow { color: #94a3b8; font-weight: 700; font-size: 12px; }

/* 标签页 */
.lab-tabs { display: flex; gap: 8px; border-bottom: 1px solid #f1f5f9; padding-bottom: 10px; flex-wrap: wrap; }
.lab-tab {
  padding: 7px 14px;
  min-height: 38px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #475569;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.lab-tab.active { background: #0f172a; border-color: #0f172a; color: #ffffff; }

.lab-panel { display: flex; flex-direction: column; gap: 12px; }

/* 实时参数调节面板 */
.lab-knobs-box {
  padding: 12px 14px;
  border-radius: 12px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.lab-knobs-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  font-weight: 700;
  color: #334155;
  gap: 8px;
  flex-wrap: wrap;
}
.lab-knob-reset {
  padding: 3px 9px;
  border-radius: 7px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #475569;
  font-size: 11.5px;
  cursor: pointer;
}
.lab-knobs-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 12px;
}
.lab-knob-item {
  display: flex;
  flex-direction: column;
  gap: 5px;
  background: #ffffff;
  border: 1px solid #eef2f6;
  border-radius: 10px;
  padding: 9px 11px;
}
.lab-knob-label-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12.5px;
  font-weight: 600;
  color: #1e293b;
}
.lab-knob-val {
  font-family: ui-monospace, monospace;
  font-size: 12px;
  color: #2563eb;
  font-weight: 700;
}
.lab-range { width: 100%; accent-color: #2563eb; cursor: pointer; }
.lab-select, .lab-knob-text {
  width: 100%;
  box-sizing: border-box;
  padding: 6px 9px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0f172a;
  font-size: 12.5px;
}
.lab-knob-tip { font-size: 11.5px; color: #64748b; line-height: 1.4; }

.lab-prompts { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.lab-prompts-label { font-size: 12px; color: #64748b; font-weight: 600; }
.lab-prompt-chip {
  padding: 5px 11px;
  border-radius: 999px;
  border: 1px solid #dbeafe;
  background: #f8fbff;
  color: #1d4ed8;
  font-size: 12.5px;
  cursor: pointer;
  text-align: left;
}
.lab-prompt-chip:hover { background: #eff6ff; }

.lab-input-row { display: flex; gap: 8px; }
.lab-input {
  flex: 1;
  min-height: 44px;
  padding: 10px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  background: #ffffff;
  color: #0f172a;
  font-size: 16px;
  outline: none;
}
.lab-input:focus { border-color: #2563eb; }
.lab-run-btn {
  min-height: 44px;
  padding: 0 20px;
  border-radius: 10px;
  border: none;
  background: #2563eb;
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
.lab-run-btn.danger { background: #dc2626; }
.lab-run-btn:disabled { opacity: 0.6; }

.lab-hint {
  font-size: 12.5px;
  color: #b45309;
  background: #fffbeb;
  border: 1px solid #fde68a;
  padding: 8px 12px;
  border-radius: 10px;
}

.lab-result-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}
.lab-chat-result {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border-radius: 12px;
  border: 1px solid #eef2f6;
  background: #fafbfc;
}
.lab-msg-user, .lab-msg-ai { display: flex; flex-direction: column; gap: 4px; }
.lab-role { font-size: 11.5px; font-weight: 700; color: #64748b; display: flex; align-items: center; gap: 6px; }
.lab-state-tag { font-style: normal; font-size: 10.5px; padding: 1px 7px; border-radius: 999px; }
.lab-state-tag.ok { background: #d1fae5; color: #047857; }
.lab-state-tag.warn { background: #fee2e2; color: #b91c1c; }
.lab-user-text {
  align-self: flex-start;
  background: #2563eb;
  color: #ffffff;
  padding: 8px 12px;
  border-radius: 10px;
  font-size: 13.5px;
}
.lab-ai-text {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  color: #0f172a;
  padding: 11px 14px;
  border-radius: 10px;
  font-size: 13.5px;
  line-height: 1.7;
  word-break: break-word;
}
.lab-ai-text :deep(.lab-md-pre) {
  margin: 8px 0;
  padding: 10px 12px;
  border-radius: 8px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  overflow-x: auto;
  font-size: 12.5px;
}
.lab-ai-text :deep(.lab-md-code) {
  background: #f1f5f9;
  color: #0f172a;
  padding: 1px 5px;
  border-radius: 5px;
  font-family: ui-monospace, monospace;
  font-size: 12.5px;
}
.lab-ai-text :deep(.lab-md-quote) {
  margin: 6px 0;
  padding: 4px 10px;
  border-left: 3px solid #cbd5e1;
  color: #475569;
  background: #f8fafc;
}

.lab-trace-panel {
  padding: 14px;
  border-radius: 12px;
  border: 1px solid #eef2f6;
  background: #ffffff;
}
.lab-trace-title { font-size: 12.5px; font-weight: 700; color: #334155; margin-bottom: 10px; }
.lab-trace-list { display: flex; flex-direction: column; gap: 8px; }
.lab-trace-item {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 9px;
  background: #fafbfc;
  border: 1px solid #f1f5f9;
}
.lab-phase-tag {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 6px;
  flex-shrink: 0;
  margin-top: 1px;
}
.phase-input { background: #f1f5f9; color: #475569; }
.phase-thought { background: #f3e8ff; color: #7e22ce; }
.phase-action { background: #dbeafe; color: #1d4ed8; }
.phase-observation { background: #e0f2fe; color: #0369a1; }
.phase-guard { background: #fef3c7; color: #b45309; }
.phase-answer { background: #d1fae5; color: #047857; }
.lab-trace-content { flex: 1; min-width: 0; }
.lab-trace-head { display: flex; justify-content: space-between; align-items: center; font-size: 12.5px; color: #0f172a; }
.lab-trace-ms { font-size: 11px; color: #94a3b8; font-family: ui-monospace, monospace; }
.lab-trace-detail { font-size: 12px; color: #475569; margin-top: 2px; line-height: 1.5; word-break: break-word; }

/* 改 Bug 挑战区 */
.lab-challenge-banner {
  padding: 12px 14px;
  border-radius: 12px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.lab-challenge-goal { font-size: 13.5px; color: #0f172a; line-height: 1.6; }
.lab-challenge-meta { font-size: 12px; color: #047857; }
.lab-challenge-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.lab-sec-toggle {
  padding: 5px 11px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.lab-challenge-hint {
  font-size: 12.5px;
  color: #1d4ed8;
  background: #eff6ff;
  border: 1px solid #dbeafe;
  padding: 8px 10px;
  border-radius: 8px;
}
.lab-solution-pre {
  margin: 0 !important;
  padding: 10px 12px !important;
  border-radius: 8px !important;
  background: #ffffff !important;
  border: 1px solid #e2e8f0 !important;
  font-size: 12.5px;
  overflow-x: auto;
}

.lab-code-bar { display: flex; justify-content: space-between; align-items: center; font-size: 12.5px; font-weight: 600; color: #334155; }
.lab-copy-btn {
  padding: 5px 11px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 12px;
  cursor: pointer;
}
.lab-code-pre {
  margin: 0 !important;
  padding: 14px !important;
  border-radius: 12px !important;
  background: #f8fafc !important;
  border: 1px solid #e2e8f0 !important;
  color: #0f172a !important;
  overflow-x: auto;
  font-size: 13px;
  line-height: 1.6;
}
.lab-code-pre code { background: transparent !important; color: #0f172a !important; padding: 0 !important; }

.lab-footer-nav {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding-top: 14px;
  border-top: 1px solid #f1f5f9;
  flex-wrap: wrap;
}
.lab-nav-btn, .lab-done-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 40px;
  padding: 7px 14px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #334155 !important;
  font-size: 13px;
  font-weight: 600;
  text-decoration: none !important;
  cursor: pointer;
}
.lab-nav-btn.primary { background: #2563eb; border-color: #2563eb; color: #ffffff !important; }
.lab-done-btn.done { background: #ecfdf5; border-color: #a7f3d0; color: #047857 !important; }

@media (max-width: 820px) {
  .lab-single { padding: 14px; }
  .lab-result-grid { grid-template-columns: 1fr; }
  .lab-input-row { flex-direction: column; }
  .lab-run-btn { width: 100%; }
  .lab-footer-nav { flex-direction: column; align-items: stretch; }
}
</style>
