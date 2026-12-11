<template>
  <div class="dr-app">
    <!-- 顶部栏 -->
    <header class="dr-topbar">
      <div class="dr-brand-area">
        <a :href="withBase('/')" class="dr-back-btn">← 首页</a>
        <div class="dr-brand">
          <span class="dr-logo">🔬</span>
          <div>
            <div class="dr-title">智研 Studio · 多智能体深度研报工作室</div>
            <div class="dr-sub">Planner → Researcher → Writer → Evaluator → Optimizer 反思闭环</div>
          </div>
        </div>
      </div>

      <nav class="dr-tabs">
        <button type="button" :class="['dr-tab', { active: activeTab === 'studio' }]" @click="activeTab = 'studio'">
          🔬 研报流水线
        </button>
        <button type="button" :class="['dr-tab', { active: activeTab === 'evidence' }]" @click="activeTab = 'evidence'">
          🗂️ 证据与引用 <span class="dr-badge">{{ currentCitedDocs.length }}</span>
        </button>
        <button type="button" :class="['dr-tab', { active: activeTab === 'sources' }]" @click="activeTab = 'sources'">
          📚 调研资料库 <span class="dr-badge">{{ store.sources.length }}</span>
        </button>
        <button type="button" :class="['dr-tab', { active: activeTab === 'trace' }]" @click="activeTab = 'trace'">
          📊 Agent Trace <span class="dr-badge">{{ store.reports.length }}</span>
        </button>
      </nav>

      <div class="dr-actions">
        <button type="button" :class="['dr-act-btn', { connected: hasRealKey }]" @click="showModelModal = true">
          {{ hasRealKey ? `🟢 ${apiCfg.model}` : "⚡ 零Key本地模式" }}
        </button>
        <button type="button" class="dr-act-btn" @click="handleReset">🔄 重置</button>
        <a :href="withBase('/capstone/31-deep-research-guide.html')" class="dr-act-btn primary">📖 源码教程</a>
      </div>
    </header>

    <!-- Tab 1: 研报流水线 -->
    <main v-if="activeTab === 'studio'" class="dr-studio-layout">
      <!-- 左侧：课题输入 + 多 Agent 节点实时进度 -->
      <section class="dr-left-pane">
        <div class="dr-card">
          <div class="dr-card-title">🎯 发起深度调研课题</div>
          <div class="dr-preset-row">
            <button
              v-for="p in TOPIC_PRESETS"
              :key="p"
              type="button"
              class="dr-chip"
              :disabled="isRunning"
              @click="topicInput = p"
            >
              {{ p }}
            </button>
          </div>
          <textarea
            v-model="topicInput"
            class="dr-topic-input"
            rows="3"
            placeholder="输入研究主题，如：2026 年企业级 AI Agent 落地 ROI 与架构选型..."
            :disabled="isRunning"
          ></textarea>

          <div class="dr-slider-row">
            <label>
              <span>Evaluator 质检达标线：<strong>{{ passScore }} 分</strong>（低于则自动触发 Optimizer 反思重写）</span>
            </label>
            <input v-model.number="passScore" type="range" min="70" max="95" step="5" :disabled="isRunning" />
          </div>

          <button type="button" class="dr-primary-btn" :disabled="isRunning || !topicInput.trim()" @click="startResearch">
            {{ isRunning ? "⚡ 多智能体协同撰稿中..." : "🚀 启动多 Agent 深度研报流水线" }}
          </button>
        </div>

        <!-- 实时节点进度 -->
        <div class="dr-card dr-steps-card">
          <div class="dr-card-title">🤖 Orchestrator-Worker 执行进度</div>
          <div v-if="!liveSteps.length" class="dr-empty-mini">
            启动后将在此实时展示 Planner → Researcher → Writer → Evaluator → Optimizer 各节点状态与耗时。
          </div>
          <div v-else class="dr-step-list">
            <div v-for="st in liveSteps" :key="st.node" :class="['dr-step-item', st.status]">
              <div class="dr-step-head">
                <span class="dr-node-tag">{{ st.node }}</span>
                <strong>{{ st.title }}</strong>
                <span class="dr-step-ms">
                  {{ st.status === "done" ? `✅ ${st.ms}ms` : st.status === "running" ? "⏳ 执行中" : "⏸ 等待" }}
                </span>
              </div>
              <div class="dr-step-detail">{{ st.detail }}</div>
            </div>
          </div>
        </div>
      </section>

      <!-- 右侧：流式 Markdown 研报预览 -->
      <section class="dr-right-pane">
        <div class="dr-report-bar">
          <div>
            <strong>📑 生成的深度研报（带 [1][2] 溯源标注）</strong>
            <span v-if="activeReport" class="dr-score-pill">
              初稿 {{ activeReport.draft_score }} 分 → 终审 {{ activeReport.final_score }} 分
            </span>
          </div>
          <div class="dr-report-acts">
            <button type="button" class="dr-mini-btn" :disabled="!liveMarkdown" @click="copyMarkdown">
              {{ copiedTip ? "✅ 已复制" : "📋 复制 Markdown" }}
            </button>
            <button type="button" class="dr-mini-btn" :disabled="!liveMarkdown" @click="downloadMarkdown">
              ⬇️ 导出 .md
            </button>
          </div>
        </div>

        <div class="dr-report-body">
          <div v-if="!liveMarkdown" class="dr-empty">
            选择左侧预设课题或输入自定义主题，点击「🚀 启动多 Agent 深度研报流水线」即可观看多智能体拆解子问题、交叉引证与 Evaluator 反思打分全过程。
          </div>
          <div v-else class="dr-md-article" v-html="renderRichMd(liveMarkdown)"></div>
        </div>
      </section>
    </main>

    <!-- Tab 2: 证据与引用 -->
    <main v-else-if="activeTab === 'evidence'" class="dr-panel-page">
      <div class="dr-panel-head">
        <div>
          <h2>🗂️ 本次研报命中的证据卡片与引用溯源</h2>
          <p>每一条核心结论均严格绑定调研资料库原文，防止大模型凭空捏造行业数据。</p>
        </div>
      </div>

      <div v-if="!currentCitedDocs.length" class="dr-empty">
        尚未生成研报，请先在「🔬 研报流水线」运行一次深度调研。
      </div>
      <div v-else class="dr-source-grid">
        <div v-for="(doc, idx) in currentCitedDocs" :key="doc.doc_id" class="dr-source-card">
          <div class="dr-source-top">
            <span class="dr-cite-num">[{{ idx + 1 }}]</span>
            <strong>{{ doc.title }}</strong>
          </div>
          <div class="dr-source-meta">{{ doc.source }} · {{ doc.year }} · {{ doc.doc_id }}</div>
          <p class="dr-source-content">{{ doc.content }}</p>
          <div class="dr-tag-row">
            <span v-for="t in doc.tags" :key="t" class="dr-tag">{{ t }}</span>
          </div>
        </div>
      </div>
    </main>

    <!-- Tab 3: 调研资料库 -->
    <main v-else-if="activeTab === 'sources'" class="dr-panel-page">
      <div class="dr-panel-head">
        <div>
          <h2>📚 调研资料库（热更新与开关控制）</h2>
          <p>你可以关闭某份旧报告或新增自定义行业研报数据，下一次运行流水线时 Researcher 会立即按最新资料库检索引用。</p>
        </div>
      </div>

      <form class="dr-source-form" @submit.prevent="addSource">
        <input v-model="newSrc.title" type="text" placeholder="资料标题" required />
        <input v-model="newSrc.source" type="text" placeholder="来源机构（如：Gartner / 内部复盘）" required />
        <input v-model="newSrc.tags" type="text" placeholder="标签（逗号分隔，如：Agent,成本）" required />
        <textarea v-model="newSrc.content" rows="2" placeholder="核心数据与结论摘录..." required></textarea>
        <button type="submit" class="dr-primary-btn">+ 录入调研资料</button>
      </form>

      <div class="dr-source-grid">
        <div v-for="doc in store.sources" :key="doc.doc_id" :class="['dr-source-card', { disabled: !doc.enabled }]">
          <div class="dr-source-top">
            <strong>{{ doc.title }}</strong>
            <label class="dr-toggle">
              <input type="checkbox" v-model="doc.enabled" @change="saveResearchStore(store)" />
              <span>{{ doc.enabled ? "已启用" : "已停用" }}</span>
            </label>
          </div>
          <div class="dr-source-meta">{{ doc.source }} · {{ doc.year }}</div>
          <p class="dr-source-content">{{ doc.content }}</p>
          <div class="dr-tag-row">
            <span v-for="t in doc.tags" :key="t" class="dr-tag">{{ t }}</span>
          </div>
        </div>
      </div>
    </main>

    <!-- Tab 4: Agent Trace -->
    <main v-else class="dr-panel-page">
      <div class="dr-panel-head">
        <div>
          <h2>📊 多智能体历史研报与反思评分 Trace</h2>
          <p>复盘每次多 Agent 编排的子问题拆解、Evaluator 打分、是否触发 Optimizer 重写与总耗时。</p>
        </div>
      </div>

      <div v-if="!store.reports.length" class="dr-empty">
        暂无历史研报记录，请先在「🔬 研报流水线」生成一份研报。
      </div>
      <div v-else class="dr-trace-list">
        <div v-for="r in store.reports" :key="r.report_id" class="dr-trace-card">
          <div class="dr-source-top">
            <strong>{{ r.topic }}</strong>
            <span class="dr-score-pill">
              初稿 {{ r.draft_score }} → 终审 {{ r.final_score }} 分 {{ r.rewritten ? "（已触发反思重写）" : "（一次通过）" }}
            </span>
          </div>
          <div class="dr-source-meta">{{ r.created_at }} · 总耗时 {{ r.total_ms }}ms · {{ r.mode }}</div>
          <div class="dr-eval-fb">🧪 Evaluator 评审：{{ r.evaluator_feedback }}</div>
          <div class="dr-trace-acts">
            <button type="button" class="dr-mini-btn" @click="loadHistoryReport(r)">查看该份研报</button>
          </div>
        </div>
      </div>
    </main>

    <!-- 模型配置弹窗 -->
    <div v-if="showModelModal" class="dr-modal-mask" @click.self="showModelModal = false">
      <div class="dr-modal">
        <div class="dr-modal-head">
          <h3>⚡ 大模型 API 配置（与全站共享）</h3>
          <button type="button" class="dr-close-btn" @click="showModelModal = false">✕</button>
        </div>
        <p class="dr-modal-tip">
          留空 API Key 时使用<strong>零 Key 本地多 Agent 编排引擎</strong>；填入 Key 后 Writer 节点将直连真模型流式撰稿。
        </p>
        <label class="dr-field"><span>Base URL</span><input v-model="apiCfg.baseUrl" type="text" /></label>
        <label class="dr-field"><span>Model</span><input v-model="apiCfg.model" type="text" /></label>
        <label class="dr-field"><span>API Key</span><input v-model="apiCfg.apiKey" type="password" placeholder="sk-...（可留空）" /></label>
        <div class="dr-modal-foot">
          <button type="button" class="dr-act-btn" @click="clearApiKey">回本地模式</button>
          <button type="button" class="dr-primary-btn" @click="saveApiConfig">保存配置</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { withBase } from "vuepress/client";
import {
  createInitialResearchStore,
  loadResearchStore,
  resetResearchStore,
  runDeepResearchPipeline,
  saveResearchStore,
  type AgentNodeStep,
  type DeepResearchStore,
  type ResearchApiSettings,
  type ResearchReport,
} from "./deepResearchEngine";

const AI_CFG_KEY = "py_llm_study_ai_cfg_v1";

const activeTab = ref<"studio" | "evidence" | "sources" | "trace">("studio");
const store = reactive<DeepResearchStore>(createInitialResearchStore());

const TOPIC_PRESETS = [
  "2026 企业级 AI Agent 落地 ROI 与工程架构选型",
  "RAG 混合检索 vs 1M 长上下文：成本与延迟深度对比",
  "Vibe Coding（AI 编码）团队提效与安全审计指南",
];

const topicInput = ref(TOPIC_PRESETS[0]);
const passScore = ref(85);
const isRunning = ref(false);
const liveSteps = ref<AgentNodeStep[]>([]);
const liveMarkdown = ref("");
const activeReport = ref<ResearchReport | null>(null);
const copiedTip = ref(false);
const showModelModal = ref(false);

const apiCfg = reactive<ResearchApiSettings>({
  baseUrl: "https://api.deepseek.com/v1",
  model: "deepseek-chat",
  apiKey: "",
  temperature: 0.3,
});

const newSrc = reactive({
  title: "",
  source: "",
  tags: "",
  content: "",
});

const hasRealKey = computed(() => Boolean(apiCfg.apiKey.trim() && apiCfg.baseUrl.trim()));
const currentCitedDocs = computed(() => activeReport.value?.cited_docs || []);

onMounted(() => {
  const loaded = loadResearchStore();
  Object.assign(store, loaded);
  if (store.reports.length) {
    loadHistoryReport(store.reports[0], false);
  }
  try {
    const rawCfg = localStorage.getItem(AI_CFG_KEY);
    if (rawCfg) {
      const parsed = JSON.parse(rawCfg);
      if (parsed.baseUrl) apiCfg.baseUrl = parsed.baseUrl;
      if (parsed.model) apiCfg.model = parsed.model;
      if (typeof parsed.apiKey === "string") apiCfg.apiKey = parsed.apiKey;
    }
  } catch {
    // 忽略
  }
});

function renderRichMd(md: string): string {
  const esc = md
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return esc
    .replace(/^### (.+)$/gm, "<h3>$1</h3>")
    .replace(/^## (.+)$/gm, "<h2>$1</h2>")
    .replace(/^# (.+)$/gm, "<h1>$1</h1>")
    .replace(/^&gt; (.+)$/gm, "<blockquote>$1</blockquote>")
    .replace(/^- (.+)$/gm, "<li>$1</li>")
    .replace(/^\d+\. (.+)$/gm, "<li>$1</li>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\[(\d+)\]/g, '<span class="dr-cite-inline">[$1]</span>')
    .replace(/\n\n/g, "<br><br>")
    .replace(/\n/g, "<br>");
}

async function startResearch() {
  const topic = topicInput.value.trim();
  if (!topic || isRunning.value) return;
  isRunning.value = true;
  liveMarkdown.value = "";
  activeReport.value = null;
  try {
    const report = await runDeepResearchPipeline({
      store,
      topic,
      passScore: passScore.value,
      apiCfg,
      onStepUpdate: (steps) => {
        liveSteps.value = steps;
      },
      onStreamMarkdown: (md) => {
        liveMarkdown.value = md;
      },
    });
    activeReport.value = report;
    liveMarkdown.value = report.markdown;
    liveSteps.value = report.steps;
  } finally {
    isRunning.value = false;
  }
}

function loadHistoryReport(r: ResearchReport, switchTab = true) {
  activeReport.value = r;
  liveMarkdown.value = r.markdown;
  liveSteps.value = r.steps;
  topicInput.value = r.topic;
  if (switchTab) activeTab.value = "studio";
}

async function copyMarkdown() {
  if (!liveMarkdown.value) return;
  try {
    await navigator.clipboard.writeText(liveMarkdown.value);
    copiedTip.value = true;
    setTimeout(() => (copiedTip.value = false), 1800);
  } catch {
    // 忽略
  }
}

function downloadMarkdown() {
  if (!liveMarkdown.value) return;
  const blob = new Blob([liveMarkdown.value], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `deep-research-${Date.now()}.md`;
  a.click();
  URL.revokeObjectURL(url);
}

function addSource() {
  if (!newSrc.title.trim() || !newSrc.content.trim()) return;
  const tags = newSrc.tags
    .split(/[,，、\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  store.sources.unshift({
    doc_id: `SRC-${store.sources.length + 1}`,
    title: newSrc.title.trim(),
    source: newSrc.source.trim() || "用户自定义资料",
    year: "2026",
    tags: tags.length ? tags : ["自定义"],
    content: newSrc.content.trim(),
    enabled: true,
  });
  newSrc.title = "";
  newSrc.source = "";
  newSrc.tags = "";
  newSrc.content = "";
  saveResearchStore(store);
}

function saveApiConfig() {
  try {
    localStorage.setItem(AI_CFG_KEY, JSON.stringify({ ...apiCfg }));
  } catch {
    // 忽略
  }
  showModelModal.value = false;
}

function clearApiKey() {
  apiCfg.apiKey = "";
  saveApiConfig();
}

function handleReset() {
  const init = resetResearchStore();
  Object.assign(store, init);
  liveSteps.value = [];
  liveMarkdown.value = "";
  activeReport.value = null;
}
</script>

<style scoped>
.dr-app {
  height: 100dvh;
  display: flex;
  flex-direction: column;
  background: #f8fafc;
  color: #0f172a;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  overflow: hidden;
}
.dr-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 16px;
  background: #ffffff;
  border-bottom: 1px solid #e2e8f0;
  flex-shrink: 0;
  flex-wrap: wrap;
}
.dr-brand-area { display: flex; align-items: center; gap: 10px; }
.dr-back-btn {
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #334155;
  font-size: 12.5px;
  font-weight: 600;
  text-decoration: none;
}
.dr-brand { display: flex; align-items: center; gap: 8px; }
.dr-logo { font-size: 22px; }
.dr-title { font-size: 14.5px; font-weight: 700; }
.dr-sub { font-size: 11.5px; color: #64748b; }

.dr-tabs { display: flex; gap: 6px; flex-wrap: wrap; }
.dr-tab {
  padding: 6px 12px;
  border-radius: 999px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #475569;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.dr-tab.active { background: #2563eb; border-color: #2563eb; color: #ffffff; }
.dr-badge {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.08);
}
.dr-tab.active .dr-badge { background: rgba(255, 255, 255, 0.22); color: #ffffff; }

.dr-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.dr-act-btn {
  padding: 6px 11px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #334155;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  text-decoration: none;
}
.dr-act-btn.connected { border-color: #16a34a; color: #15803d; background: #f0fdf4; }
.dr-act-btn.primary { background: #eff6ff; border-color: #bfdbfe; color: #1d4ed8; }

.dr-studio-layout {
  flex: 1;
  display: grid;
  grid-template-columns: 390px 1fr;
  gap: 16px;
  padding: 16px;
  min-height: 0;
  overflow: hidden;
}
.dr-left-pane {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-height: 0;
  overflow-y: auto;
}
.dr-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.dr-card-title { font-size: 13.5px; font-weight: 700; color: #0f172a; }
.dr-preset-row { display: flex; flex-wrap: wrap; gap: 6px; }
.dr-chip {
  padding: 4px 9px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #334155;
  font-size: 11.5px;
  text-align: left;
  cursor: pointer;
}
.dr-chip:hover { border-color: #2563eb; color: #2563eb; background: #eff6ff; }
.dr-topic-input {
  padding: 10px;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  font-size: 13px;
  line-height: 1.5;
  resize: vertical;
  outline: none;
}
.dr-topic-input:focus { border-color: #2563eb; }
.dr-slider-row { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: #475569; }
.dr-primary-btn {
  padding: 9px 14px;
  border-radius: 10px;
  border: none;
  background: #2563eb;
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.dr-primary-btn:disabled { opacity: 0.55; cursor: not-allowed; }

.dr-steps-card { flex: 1; }
.dr-empty-mini { font-size: 12.5px; color: #64748b; line-height: 1.55; }
.dr-step-list { display: flex; flex-direction: column; gap: 8px; }
.dr-step-item {
  padding: 10px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
}
.dr-step-item.running { border-color: #3b82f6; background: #eff6ff; }
.dr-step-item.done { border-color: #bbf7d0; background: #f0fdf4; }
.dr-step-head { display: flex; align-items: center; gap: 6px; font-size: 12.5px; }
.dr-node-tag {
  font-size: 10.5px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 6px;
  background: #0f172a;
  color: #ffffff;
}
.dr-step-ms { margin-left: auto; font-size: 11px; color: #475569; }
.dr-step-detail { margin-top: 5px; font-size: 12px; color: #475569; line-height: 1.5; }

.dr-right-pane {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}
.dr-report-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px 16px;
  border-bottom: 1px solid #e2e8f0;
  background: #f8fafc;
}
.dr-score-pill {
  margin-left: 8px;
  font-size: 11.5px;
  font-weight: 700;
  padding: 2px 9px;
  border-radius: 999px;
  background: #dcfce7;
  color: #166534;
}
.dr-report-acts { display: flex; gap: 6px; }
.dr-mini-btn {
  padding: 5px 10px;
  border-radius: 7px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  font-size: 12px;
  cursor: pointer;
}
.dr-report-body {
  flex: 1;
  overflow-y: auto;
  padding: 20px 26px;
}
.dr-md-article { font-size: 14px; line-height: 1.75; color: #1e293b; }
.dr-md-article :deep(h1) { font-size: 21px; margin: 0 0 12px; color: #0f172a; }
.dr-md-article :deep(h2) { font-size: 16.5px; margin: 18px 0 8px; color: #0f172a; border-bottom: 1px solid #f1f5f9; padding-bottom: 4px; }
.dr-md-article :deep(h3) { font-size: 14.5px; margin: 12px 0 6px; color: #1e293b; }
.dr-md-article :deep(blockquote) {
  margin: 10px 0;
  padding: 10px 14px;
  border-left: 3px solid #2563eb;
  background: #eff6ff;
  border-radius: 0 8px 8px 0;
  font-size: 13px;
}
.dr-md-article :deep(li) { margin: 4px 0 4px 18px; }
.dr-md-article :deep(.dr-cite-inline) {
  display: inline-block;
  font-size: 11px;
  font-weight: 700;
  padding: 0 5px;
  margin: 0 2px;
  border-radius: 4px;
  background: #dbeafe;
  color: #1d4ed8;
}

.dr-panel-page {
  flex: 1;
  overflow-y: auto;
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.dr-panel-head h2 { margin: 0 0 4px; font-size: 18px; }
.dr-panel-head p { margin: 0; font-size: 13px; color: #64748b; }

.dr-source-form {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  padding: 14px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
}
.dr-source-form input, .dr-source-form textarea {
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  font-size: 12.5px;
}
.dr-source-form textarea { grid-column: 1 / -1; }
.dr-source-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 12px; }
.dr-source-card, .dr-trace-card {
  padding: 14px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.dr-source-card.disabled { opacity: 0.55; }
.dr-source-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.dr-cite-num {
  padding: 2px 7px;
  border-radius: 6px;
  background: #2563eb;
  color: #ffffff;
  font-size: 11.5px;
  font-weight: 700;
}
.dr-source-meta { font-size: 11.5px; color: #64748b; }
.dr-source-content { margin: 0; font-size: 12.5px; color: #334155; line-height: 1.6; }
.dr-tag-row { display: flex; gap: 5px; flex-wrap: wrap; }
.dr-tag { font-size: 11px; padding: 2px 7px; border-radius: 6px; background: #f1f5f9; color: #475569; }
.dr-toggle { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; cursor: pointer; }
.dr-trace-list { display: flex; flex-direction: column; gap: 12px; }
.dr-eval-fb { font-size: 12.5px; color: #1e293b; background: #f8fafc; padding: 8px 10px; border-radius: 8px; }
.dr-empty {
  padding: 36px;
  text-align: center;
  background: #ffffff;
  border: 1px dashed #cbd5e1;
  border-radius: 12px;
  color: #64748b;
}

.dr-modal-mask {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 999;
  padding: 16px;
}
.dr-modal {
  width: 100%;
  max-width: 440px;
  background: #ffffff;
  border-radius: 16px;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.dr-modal-head { display: flex; justify-content: space-between; align-items: center; }
.dr-modal-head h3 { margin: 0; font-size: 16px; }
.dr-close-btn { border: none; background: none; font-size: 18px; cursor: pointer; }
.dr-modal-tip { margin: 0; font-size: 12.5px; color: #475569; line-height: 1.5; }
.dr-field { display: flex; flex-direction: column; gap: 4px; font-size: 12px; font-weight: 600; }
.dr-field input { padding: 8px 10px; border-radius: 8px; border: 1px solid #cbd5e1; font-size: 13px; }
.dr-modal-foot { display: flex; justify-content: flex-end; gap: 8px; }

@media (max-width: 900px) {
  .dr-studio-layout { grid-template-columns: 1fr; overflow-y: auto; }
  .dr-source-form { grid-template-columns: 1fr; }
}
</style>
