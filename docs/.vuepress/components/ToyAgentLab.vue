<template>
  <div class="lab-single">
    <!-- 顶部栏：模式切换 + 关联教程 + 通关状态 -->
    <div class="lab-topbar">
      <div class="lab-topbar-left">
        <span class="lab-kicker">第 {{ currentScene.num }} / 12 关 · {{ currentScene.className }}</span>
        <span :class="['lab-prio-pill', currentScene.priority.startsWith('A') ? 'prio-a' : 'prio-b']">
          {{ currentScene.priority }}
        </span>
        <span class="lab-stat">总进度 {{ completedIds.length }}/12</span>
      </div>

      <div class="lab-mode-switch">
        <button
          type="button"
          :class="['lab-mode-btn', { active: runMode === 'mock' }]"
          @click="runMode = 'mock'"
        >
          🎭 Mock 剧本
        </button>
        <button
          type="button"
          :class="['lab-mode-btn', { active: runMode === 'real' }]"
          @click="switchToRealMode"
        >
          ⚡ 真实模型{{ savedApiModel ? ` (${savedApiModel})` : "" }}
        </button>
      </div>
    </div>

    <!-- 能力增量 + 关联教程链接 -->
    <div class="lab-intro-bar">
      <div class="lab-delta">✨ {{ currentScene.addedCapability }}</div>
      <a :href="resolveLink(currentScene.docPath)" class="lab-doc-link">
        📖 {{ currentScene.docLabel }} →
      </a>
    </div>

    <!-- 实时动态流程图（运行时逐节点慢速点亮 + 可调播放速度） -->
    <div class="lab-flow-box">
      <div class="lab-flow-head">
        <div class="lab-flow-label">
          {{ activeStepHint || "⚡ 执行流程图（运行后逐步慢速点亮每一步）" }}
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

    <!-- 简洁两标签切换：在线运行与轨迹 / 极简 Python 源码 -->
    <div class="lab-tabs">
      <button type="button" :class="['lab-tab', { active: activeTab === 'run' }]" @click="activeTab = 'run'">
        ▶ 在线试跑 & 实时轨迹
      </button>
      <button type="button" :class="['lab-tab', { active: activeTab === 'code' }]" @click="activeTab = 'code'">
        🐍 极简 Python MVP 源码
      </button>
    </div>

    <!-- 面板 1：在线运行 + 执行轨迹 -->
    <div v-show="activeTab === 'run'" class="lab-panel">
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
          class="lab-run-btn"
          :disabled="isRunning"
          @click="runCurrentScene"
        >
          {{ isRunning ? "运行中..." : "▶ 运行本关" }}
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
            <span class="lab-role">{{ currentScene.className }}</span>
            <div class="lab-ai-text">{{ outputText || "正在按步骤执行智能体流程..." }}</div>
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

    <!-- 面板 2：极简 Python 源码 -->
    <div v-show="activeTab === 'code'" class="lab-panel">
      <div class="lab-code-bar">
        <span>🐍 {{ currentScene.className }} 最小可运行核心代码</span>
        <button type="button" class="lab-copy-btn" @click="copyCode">
          {{ copied ? "✅ 已复制" : "📋 复制代码" }}
        </button>
      </div>
      <pre class="lab-code-pre"><code>{{ currentScene.pythonCode }}</code></pre>
    </div>

    <!-- 底部通关打卡 + 真实页面上下关切换 -->
    <div class="lab-footer-nav">
      <a v-if="prevScene" :href="resolveLink(`/agent-lab/${prevScene.id}.html`)" class="lab-nav-btn">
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

      <a v-if="nextScene" :href="resolveLink(`/agent-lab/${nextScene.id}.html`)" class="lab-nav-btn primary">
        第 {{ nextScene.num }} 关：{{ nextScene.title }} →
      </a>
      <a v-else :href="resolveLink('/capstone/live-demo.html')" class="lab-nav-btn primary">
        进入终章：智能客服实战 →
      </a>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { withBase } from "vuepress/client";
import { AGENT_SCENES, type AgentScene, type LabTraceStep } from "./agentLabData";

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

const currentIndex = computed(() => {
  const idx = AGENT_SCENES.findIndex((s) => s.id === props.sceneId);
  return idx >= 0 ? idx : 0;
});

const currentScene = computed<AgentScene>(() => AGENT_SCENES[currentIndex.value]);
const prevScene = computed(() => (currentIndex.value > 0 ? AGENT_SCENES[currentIndex.value - 1] : null));
const nextScene = computed(() =>
  currentIndex.value < AGENT_SCENES.length - 1 ? AGENT_SCENES[currentIndex.value + 1] : null
);

const SPEEDS = [
  { key: "slow", label: "超慢 0.5x", stepMs: 1800, charStep: 1, charMs: 36 },
  { key: "normal", label: "教学 1x", stepMs: 1100, charStep: 2, charMs: 30 },
  { key: "fast", label: "快速 2x", stepMs: 420, charStep: 5, charMs: 18 },
] as const;

const speedKey = ref<"slow" | "normal" | "fast">("normal");
const activeStepHint = ref<string>("");
const currentSpeed = computed(() => SPEEDS.find((s) => s.key === speedKey.value) || SPEEDS[1]);

const activeTab = ref<"run" | "code">("run");
const runMode = ref<"mock" | "real">("mock");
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

const totalMs = computed(() => visibleTrace.value.reduce((acc, item) => acc + item.ms, 0));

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
    activeTab.value = "run";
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
    modeHint.value = "提示：请先点右下角「🤖 AI 助手 → ⚙️ 模型」填入 DeepSeek / 通义千问 Key 或 Ollama 配置，即可直连真实大模型！已保持 Mock 剧本模式。";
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
        await runRealModel(sc, text, cfg);
        markDone(sc.id);
        return;
      }
    }

    for (let i = 0; i < sc.mockTrace.length; i++) {
      const stepObj = sc.mockTrace[i];
      activeFlowIdx.value = Math.min(
        flowCount - 1,
        Math.round((i / Math.max(1, sc.mockTrace.length - 1)) * (flowCount - 1))
      );
      activeStepHint.value = `⏳ 正在执行第 ${i + 1}/${sc.mockTrace.length} 步：${stepObj.label}`;
      visibleTrace.value.push(stepObj);
      await new Promise((r) => setTimeout(r, currentSpeed.value.stepMs));
    }
    activeFlowIdx.value = flowCount;
    activeStepHint.value = "✍️ 所有前置步骤完成，正在流式生成最终答复...";

    const full = sc.mockAnswer;
    let idx = 0;
    while (idx < full.length) {
      const sp = currentSpeed.value;
      outputText.value += full.slice(idx, idx + sp.charStep);
      idx += sp.charStep;
      await new Promise((r) => setTimeout(r, sp.charMs));
    }
    activeStepHint.value = "✅ 本关执行完成！可切换速度重跑，或查看「极简 Python MVP 源码」";
    markDone(sc.id);
  } finally {
    isRunning.value = false;
  }
}

async function runRealModel(
  sc: AgentScene,
  text: string,
  cfg: { baseUrl: string; model: string; apiKey: string; temperature?: number }
) {
  const t0 = performance.now();
  visibleTrace.value.push({
    phase: "input",
    label: "组装场景提示词",
    detail: `加载 ${sc.className} 专属 System Prompt，目标模型：${cfg.model}`,
    ms: 12,
  });
  activeFlowIdx.value = 1;

  const endpoint = cfg.baseUrl.replace(/\/+$/, "") + "/chat/completions";
  const resp = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${cfg.apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: cfg.model,
      temperature: cfg.temperature ?? 0.3,
      messages: [
        { role: "system", content: sc.realSystemPrompt },
        { role: "user", content: text },
      ],
    }),
  });

  if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
  activeFlowIdx.value = Math.max(2, sc.flowSteps.length - 1);
  const data = await resp.json();
  const reply = data.choices?.[0]?.message?.content || "（模型未返回内容）";
  const elapsed = Math.max(1, Math.round(performance.now() - t0));

  visibleTrace.value.push({
    phase: "action",
    label: `真实调用 ${cfg.model}`,
    detail: `POST ${endpoint} 完成，耗时 ${elapsed}ms`,
    ms: elapsed,
  });
  visibleTrace.value.push({
    phase: "answer",
    label: "返回真实模型回复",
    detail: `输出长度 ${reply.length} 字`,
    ms: 10,
  });
  activeFlowIdx.value = sc.flowSteps.length;
  outputText.value = reply;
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
      if (raw) completedIds.value = JSON.parse(raw);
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
.lab-delta {
  font-size: 13px;
  font-weight: 600;
  color: #0369a1;
  background: #f0f9ff;
  border: 1px solid #bae6fd;
  padding: 5px 12px;
  border-radius: 9px;
}
.lab-doc-link {
  font-size: 12.5px;
  font-weight: 600;
  color: #2563eb !important;
  text-decoration: none !important;
}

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
  transition: all 0.35s ease;
}
.lab-flow-node.active {
  border-color: #2563eb;
  background: #2563eb;
  color: #ffffff;
  box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.18);
  transform: scale(1.03);
}
.lab-flow-node.passed { border-color: #a7f3d0; background: #ecfdf5; color: #047857; }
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

.lab-tabs { display: flex; gap: 8px; border-bottom: 1px solid #f1f5f9; padding-bottom: 10px; }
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
.lab-role { font-size: 11.5px; font-weight: 700; color: #64748b; }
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
  white-space: pre-wrap;
  word-break: break-word;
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
  animation: labStepIn 0.35s ease;
}
@keyframes labStepIn {
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: translateY(0); }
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
