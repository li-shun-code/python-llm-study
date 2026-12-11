<template>
  <div class="ca-app">
    <!-- 顶部栏 -->
    <header class="ca-topbar">
      <div class="ca-brand-area">
        <a :href="withBase('/')" class="ca-back-btn">← 首页</a>
        <div class="ca-brand">
          <span class="ca-logo">⚖️</span>
          <div>
            <div class="ca-title">法盾 Audit · AI 合同审查与合规风控工作台</div>
            <div class="ca-sub">条款切分 · 红线 RAG 检索 · 原文/修订对比 · HIL 法务复核</div>
          </div>
        </div>
      </div>

      <nav class="ca-tabs">
        <button type="button" :class="['ca-tab', { active: activeTab === 'review' }]" @click="activeTab = 'review'">
          📝 合同审查台
        </button>
        <button type="button" :class="['ca-tab', { active: activeTab === 'hil' }]" @click="activeTab = 'hil'">
          ⚖️ 法务复核 HIL
          <span v-if="pendingHilCount" class="ca-badge warn">{{ pendingHilCount }}</span>
        </button>
        <button type="button" :class="['ca-tab', { active: activeTab === 'rules' }]" @click="activeTab = 'rules'">
          📚 合规红线库 <span class="ca-badge">{{ store.rules.length }}</span>
        </button>
        <button type="button" :class="['ca-tab', { active: activeTab === 'trace' }]" @click="activeTab = 'trace'">
          📊 风控监控 <span class="ca-badge">{{ store.traces.length }}</span>
        </button>
      </nav>

      <div class="ca-actions">
        <button type="button" :class="['ca-act-btn', { connected: hasRealKey }]" @click="showModelModal = true">
          {{ hasRealKey ? `🟢 ${apiCfg.model}` : "⚡ 零Key本地模式" }}
        </button>
        <button type="button" class="ca-act-btn" @click="handleReset">🔄 重置</button>
        <a :href="withBase('/capstone/30-contract-audit-guide.html')" class="ca-act-btn primary">📖 源码教程</a>
      </div>
    </header>

    <!-- Tab 1: 合同审查台 -->
    <main v-if="activeTab === 'review'" class="ca-review-layout">
      <!-- 左侧：合同模板与正文编辑 -->
      <section class="ca-editor-pane">
        <div class="ca-pane-head">
          <div class="ca-tpl-bar">
            <button
              v-for="tpl in store.templates"
              :key="tpl.contract_id"
              type="button"
              :class="['ca-tpl-btn', { active: selectedContractId === tpl.contract_id }]"
              @click="selectTemplate(tpl)"
            >
              {{ tpl.category }}
            </button>
          </div>
          <button type="button" class="ca-primary-btn" :disabled="isAuditing" @click="startAudit">
            {{ isAuditing ? "审查中..." : "🔍 一键 AI 红线审查" }}
          </button>
        </div>

        <div class="ca-contract-title">{{ currentTitle }}</div>
        <textarea
          v-model="contractText"
          class="ca-textarea"
          placeholder="可选择上方预设模板，或直接粘贴任意合同正文..."
        ></textarea>

        <div class="ca-revised-box">
          <div class="ca-revised-head">
            <span>📄 采纳法务修订后的合同终稿预览（已采纳 {{ acceptedCurrentCount }} 处）</span>
            <button type="button" class="ca-mini-btn" @click="copyRevised">
              {{ copiedTip ? "✅ 已复制" : "📋 复制终稿" }}
            </button>
          </div>
          <pre class="ca-revised-pre">{{ revisedPreview }}</pre>
        </div>
      </section>

      <!-- 右侧：风险报告与 Diff 修订卡片 -->
      <section class="ca-result-pane">
        <div class="ca-score-card">
          <div class="ca-score-circle" :class="scoreClass">
            <div class="ca-score-num">{{ currentScore }}</div>
            <div class="ca-score-lbl">健康分</div>
          </div>
          <div class="ca-score-body">
            <div class="ca-score-title">AI 风控审查结论</div>
            <div class="ca-score-summary" v-html="renderMd(auditSummary)"></div>
            <div v-if="progressMsg" class="ca-progress">{{ progressMsg }}</div>
          </div>
        </div>

        <div v-if="!currentFindings.length" class="ca-empty">
          点击左上角「🔍 一键 AI 红线审查」，系统会自动切分条款、检索企业合规红线库并输出原文 vs 建议修改对比。
        </div>

        <div v-else class="ca-finding-list">
          <div v-for="f in currentFindings" :key="f.finding_id" class="ca-finding-card">
            <div class="ca-finding-head">
              <span :class="['ca-level', f.level]">
                {{ f.level === "high" ? "🔴 高危红线" : f.level === "medium" ? "🟠 中危提示" : "🟡 低危建议" }}
              </span>
              <strong>{{ f.rule_title }}</strong>
              <span :class="['ca-hil-tag', f.hil_status]">
                {{ f.hil_status === "pending" ? "待法务复核" : f.hil_status === "accepted" ? "✅ 已采纳修订" : "已忽略" }}
              </span>
            </div>

            <div class="ca-diff-grid">
              <div class="ca-diff-old">
                <div class="ca-diff-lbl">❌ 原文风险条款</div>
                <p>{{ f.original_excerpt }}</p>
              </div>
              <div class="ca-diff-new">
                <div class="ca-diff-lbl">✅ 建议修改为（红线标准条款）</div>
                <p>{{ f.suggested_revision }}</p>
              </div>
            </div>

            <div class="ca-reason">💡 风险依据：{{ f.risk_reason }}</div>

            <div class="ca-finding-actions">
              <button
                type="button"
                class="ca-accept-btn"
                :disabled="f.hil_status === 'accepted'"
                @click="setFindingStatus(f, 'accepted')"
              >
                ✅ 采纳并替换至终稿
              </button>
              <button
                type="button"
                class="ca-dismiss-btn"
                :disabled="f.hil_status === 'dismissed'"
                @click="setFindingStatus(f, 'dismissed')"
              >
                忽略此条
              </button>
            </div>
          </div>
        </div>
      </section>
    </main>

    <!-- Tab 2: 法务复核 HIL -->
    <main v-else-if="activeTab === 'hil'" class="ca-panel-page">
      <div class="ca-panel-head">
        <div>
          <h2>⚖️ 法务人工复核队列（Human-in-the-Loop）</h2>
          <p>所有 AI 检出的高危条款均不可直接静默签发，须由法务专员审批采纳或驳回，决定将实时同步回合同终稿。</p>
        </div>
        <div class="ca-kpi-strip">
          <div class="ca-kpi"><span>待复核</span><strong class="danger-txt">{{ pendingHilCount }}</strong></div>
          <div class="ca-kpi"><span>已采纳</span><strong>{{ acceptedTotalCount }}</strong></div>
          <div class="ca-kpi"><span>总检出</span><strong>{{ store.findings.length }}</strong></div>
        </div>
      </div>

      <div v-if="!store.findings.length" class="ca-empty">
        暂无待复核风险项，请先在「📝 合同审查台」发起一次审查。
      </div>
      <div v-else class="ca-hil-list">
        <div v-for="f in store.findings" :key="f.finding_id" class="ca-finding-card">
          <div class="ca-finding-head">
            <span :class="['ca-level', f.level]">{{ f.level === "high" ? "🔴 高危" : "🟠 中危" }}</span>
            <strong>[{{ f.contract_title }}] {{ f.rule_title }}</strong>
            <span :class="['ca-hil-tag', f.hil_status]">
              {{ f.hil_status === "pending" ? "待审批" : f.hil_status === "accepted" ? "✅ 已采纳" : "已忽略" }}
            </span>
          </div>
          <div class="ca-diff-grid">
            <div class="ca-diff-old"><div class="ca-diff-lbl">原文</div><p>{{ f.original_excerpt }}</p></div>
            <div class="ca-diff-new"><div class="ca-diff-lbl">标准替换条款</div><p>{{ f.suggested_revision }}</p></div>
          </div>
          <div class="ca-finding-actions">
            <button type="button" class="ca-accept-btn" @click="setFindingStatus(f, 'accepted')">✅ 审批通过并采纳修订</button>
            <button type="button" class="ca-dismiss-btn" @click="setFindingStatus(f, 'dismissed')">驳回 / 忽略</button>
          </div>
        </div>
      </div>
    </main>

    <!-- Tab 3: 合规红线库 -->
    <main v-else-if="activeTab === 'rules'" class="ca-panel-page">
      <div class="ca-panel-head">
        <div>
          <h2>📚 企业法务合规红线库（RAG 知识库）</h2>
          <p>支持热更新新增红线规则，保存后立即对下一次合同审查生效，无需重新训练模型。</p>
        </div>
      </div>

      <form class="ca-rule-form" @submit.prevent="addRule">
        <input v-model="newRule.title" type="text" placeholder="红线规则标题（如：禁止管辖地单方仲裁）" required />
        <select v-model="newRule.category">
          <option value="资金违约">资金违约</option>
          <option value="知识产权">知识产权</option>
          <option value="数据安全">数据安全</option>
          <option value="劳动竞业">劳动竞业</option>
          <option value="自动续约">自动续约</option>
        </select>
        <select v-model="newRule.level">
          <option value="high">高危红线</option>
          <option value="medium">中危提示</option>
          <option value="low">低危建议</option>
        </select>
        <input v-model="newRule.keywords" type="text" placeholder="触发关键词（逗号分隔，如：放弃诉讼,注册地仲裁）" required />
        <input v-model="newRule.standard_clause" type="text" placeholder="标准替换条款" required />
        <button type="submit" class="ca-primary-btn">+ 热更新红线</button>
      </form>

      <div class="ca-rule-grid">
        <div v-for="r in store.rules" :key="r.rule_id" class="ca-rule-card">
          <div class="ca-finding-head">
            <span :class="['ca-level', r.level]">{{ r.level === "high" ? "🔴 高危" : r.level === "medium" ? "🟠 中危" : "🟡 低危" }}</span>
            <strong>{{ r.title }}</strong>
            <button type="button" class="ca-del-btn" @click="deleteRule(r.rule_id)">删除</button>
          </div>
          <div class="ca-kw-row">
            <span v-for="kw in r.keywords" :key="kw" class="ca-kw-chip">{{ kw }}</span>
          </div>
          <div class="ca-rule-std"><strong>标准条款：</strong>{{ r.standard_clause }}</div>
          <div class="ca-rule-exp">{{ r.explanation }}</div>
        </div>
      </div>
    </main>

    <!-- Tab 4: 风控监控 -->
    <main v-else class="ca-panel-page">
      <div class="ca-panel-head">
        <div>
          <h2>📊 合同审查风控监控与 Trace 日志</h2>
          <p>追踪每次审查的检出风险数、高危红线命中率与模型调用耗时。</p>
        </div>
        <div class="ca-kpi-strip">
          <div class="ca-kpi"><span>累计审查</span><strong>{{ store.traces.length }} 份</strong></div>
          <div class="ca-kpi"><span>高危拦截</span><strong class="danger-txt">{{ totalHighHits }} 处</strong></div>
        </div>
      </div>

      <div v-if="!store.traces.length" class="ca-empty">
        暂无审查记录，请先在「📝 合同审查台」运行一次审查。
      </div>
      <div v-else class="ca-hil-list">
        <div v-for="t in store.traces" :key="t.trace_id" class="ca-trace-card">
          <div class="ca-finding-head">
            <strong>{{ t.contract_title }}</strong>
            <span :class="['ca-level', t.score < 60 ? 'high' : 'medium']">健康分 {{ t.score }}/100</span>
            <span class="ca-trace-meta">{{ t.created_at }} · {{ t.latency_ms }}ms · {{ t.mode }}</span>
          </div>
          <div class="ca-reason">共检出 {{ t.total_findings }} 处风险（其中高危 {{ t.high_count }} 处）</div>
        </div>
      </div>
    </main>

    <!-- 模型配置弹窗 -->
    <div v-if="showModelModal" class="ca-modal-mask" @click.self="showModelModal = false">
      <div class="ca-modal">
        <div class="ca-modal-head">
          <h3>⚡ 大模型 API 配置（与全站共享）</h3>
          <button type="button" class="ca-close-btn" @click="showModelModal = false">✕</button>
        </div>
        <p class="ca-modal-tip">
          留空 API Key 时使用<strong>零 Key 本地 RAG 红线审查引擎</strong>；配置 Key 后将调用真模型生成高管视角的签约风控综述。
        </p>
        <label class="ca-field"><span>Base URL</span><input v-model="apiCfg.baseUrl" type="text" /></label>
        <label class="ca-field"><span>Model</span><input v-model="apiCfg.model" type="text" /></label>
        <label class="ca-field"><span>API Key</span><input v-model="apiCfg.apiKey" type="password" placeholder="sk-...（可留空）" /></label>
        <div class="ca-modal-foot">
          <button type="button" class="ca-act-btn" @click="clearApiKey">回本地模式</button>
          <button type="button" class="ca-primary-btn" @click="saveApiConfig">保存配置</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from "vue";
import { withBase } from "vuepress/client";
import {
  buildRevisedContractText,
  createInitialContractStore,
  loadContractStore,
  resetContractStore,
  runContractAudit,
  saveContractStore,
  type AuditApiSettings,
  type ContractAuditStore,
  type ContractTemplate,
  type RedlineRule,
  type RiskFinding,
  type RiskLevel,
} from "./contractAuditEngine";

const AI_CFG_KEY = "py_llm_study_ai_cfg_v1";

const activeTab = ref<"review" | "hil" | "rules" | "trace">("review");
const store = reactive<ContractAuditStore>(createInitialContractStore());
const selectedContractId = ref("CT-SAAS");
const currentTitle = ref(store.templates[0].title);
const contractText = ref(store.templates[0].content);
const isAuditing = ref(false);
const progressMsg = ref("");
const auditSummary = ref("点击「🔍 一键 AI 红线审查」开始自动切分条款、匹配企业红线库并生成修订建议。");
const currentScore = ref(100);
const copiedTip = ref(false);
const showModelModal = ref(false);

const apiCfg = reactive<AuditApiSettings>({
  baseUrl: "https://api.deepseek.com/v1",
  model: "deepseek-chat",
  apiKey: "",
  temperature: 0.2,
});

const newRule = reactive({
  title: "",
  category: "资金违约" as RedlineRule["category"],
  level: "high" as RiskLevel,
  keywords: "",
  standard_clause: "",
});

const hasRealKey = computed(() => Boolean(apiCfg.apiKey.trim() && apiCfg.baseUrl.trim()));

const currentFindings = computed(() =>
  store.findings.filter((f) => f.contract_id === selectedContractId.value)
);

const pendingHilCount = computed(
  () => store.findings.filter((f) => f.hil_status === "pending").length
);

const acceptedTotalCount = computed(
  () => store.findings.filter((f) => f.hil_status === "accepted").length
);

const acceptedCurrentCount = computed(
  () => currentFindings.value.filter((f) => f.hil_status === "accepted").length
);

const totalHighHits = computed(() =>
  store.traces.reduce((s, t) => s + t.high_count, 0)
);

const revisedPreview = computed(() =>
  buildRevisedContractText(contractText.value, currentFindings.value)
);

const scoreClass = computed(() => {
  if (currentScore.value >= 80) return "good";
  if (currentScore.value >= 50) return "mid";
  return "bad";
});

onMounted(() => {
  const loaded = loadContractStore();
  Object.assign(store, loaded);
  if (store.templates.length) {
    selectedContractId.value = store.templates[0].contract_id;
    currentTitle.value = store.templates[0].title;
    contractText.value = store.templates[0].content;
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

function renderMd(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\n/g, "<br>");
}

function selectTemplate(tpl: ContractTemplate) {
  selectedContractId.value = tpl.contract_id;
  currentTitle.value = tpl.title;
  contractText.value = tpl.content;
  const existing = store.findings.filter((f) => f.contract_id === tpl.contract_id);
  const high = existing.filter((f) => f.level === "high").length;
  const med = existing.filter((f) => f.level === "medium").length;
  currentScore.value = existing.length ? Math.max(15, 100 - high * 20 - med * 10) : 100;
  auditSummary.value = existing.length
    ? `已加载该合同历史审查结果（共 ${existing.length} 处风险），可重新点击审查按钮刷新。`
    : "已切换合同模板，点击「🔍 一键 AI 红线审查」开始扫描。";
}

async function startAudit() {
  if (!contractText.value.trim() || isAuditing.value) return;
  isAuditing.value = true;
  progressMsg.value = "正在初始化审查引擎...";
  try {
    const res = await runContractAudit(
      store,
      selectedContractId.value,
      currentTitle.value,
      contractText.value,
      apiCfg,
      (msg) => {
        progressMsg.value = msg;
      }
    );
    currentScore.value = res.score;
    auditSummary.value = res.summary;
    progressMsg.value = "";
  } finally {
    isAuditing.value = false;
  }
}

function setFindingStatus(f: RiskFinding, status: "accepted" | "dismissed") {
  f.hil_status = status;
  saveContractStore(store);
}

async function copyRevised() {
  try {
    await navigator.clipboard.writeText(revisedPreview.value);
    copiedTip.value = true;
    setTimeout(() => (copiedTip.value = false), 1800);
  } catch {
    // 忽略
  }
}

function addRule() {
  const kws = newRule.keywords
    .split(/[,，、\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!newRule.title.trim() || !kws.length) return;
  store.rules.unshift({
    rule_id: `R-0${store.rules.length + 1}`,
    title: newRule.title.trim(),
    category: newRule.category,
    level: newRule.level,
    keywords: kws,
    standard_clause: newRule.standard_clause.trim(),
    explanation: `自定义企业法务红线（命中关键词：${kws.join("、")}）。`,
    updated_at: new Date().toLocaleString("zh-CN", { hour12: false }),
  });
  newRule.title = "";
  newRule.keywords = "";
  newRule.standard_clause = "";
  saveContractStore(store);
}

function deleteRule(id: string) {
  store.rules = store.rules.filter((r) => r.rule_id !== id);
  saveContractStore(store);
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
  const init = resetContractStore();
  Object.assign(store, init);
  selectTemplate(store.templates[0]);
}
</script>

<style scoped>
.ca-app {
  height: 100dvh;
  display: flex;
  flex-direction: column;
  background: #f8fafc;
  color: #0f172a;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  overflow: hidden;
}
.ca-topbar {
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
.ca-brand-area { display: flex; align-items: center; gap: 10px; }
.ca-back-btn {
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #334155;
  font-size: 12.5px;
  font-weight: 600;
  text-decoration: none;
}
.ca-brand { display: flex; align-items: center; gap: 8px; }
.ca-logo { font-size: 22px; }
.ca-title { font-size: 14.5px; font-weight: 700; }
.ca-sub { font-size: 11.5px; color: #64748b; }

.ca-tabs { display: flex; gap: 6px; flex-wrap: wrap; }
.ca-tab {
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
.ca-tab.active { background: #2563eb; border-color: #2563eb; color: #ffffff; }
.ca-badge {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.08);
}
.ca-badge.warn { background: #dc2626; color: #ffffff; }
.ca-tab.active .ca-badge { background: rgba(255, 255, 255, 0.22); color: #ffffff; }

.ca-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.ca-act-btn {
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
.ca-act-btn.connected { border-color: #16a34a; color: #15803d; background: #f0fdf4; }
.ca-act-btn.primary { background: #eff6ff; border-color: #bfdbfe; color: #1d4ed8; }

.ca-review-layout {
  flex: 1;
  display: grid;
  grid-template-columns: 1fr 1.15fr;
  gap: 16px;
  padding: 16px;
  min-height: 0;
  overflow: hidden;
}
.ca-editor-pane, .ca-result-pane {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
  overflow-y: auto;
}
.ca-pane-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}
.ca-tpl-bar { display: flex; gap: 6px; flex-wrap: wrap; }
.ca-tpl-btn {
  padding: 6px 11px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.ca-tpl-btn.active { background: #eff6ff; border-color: #2563eb; color: #1d4ed8; }
.ca-primary-btn {
  padding: 8px 15px;
  border-radius: 9px;
  border: none;
  background: #2563eb;
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.ca-primary-btn:disabled { opacity: 0.6; cursor: not-allowed; }
.ca-contract-title { font-size: 14px; font-weight: 700; color: #1e293b; }
.ca-textarea {
  min-height: 240px;
  flex: 1;
  padding: 14px;
  border-radius: 12px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  font-size: 13px;
  line-height: 1.7;
  resize: vertical;
  outline: none;
}
.ca-textarea:focus { border-color: #2563eb; }

.ca-revised-box {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 12px;
}
.ca-revised-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12.5px;
  font-weight: 700;
  margin-bottom: 8px;
}
.ca-mini-btn {
  padding: 4px 10px;
  border-radius: 6px;
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  font-size: 12px;
  cursor: pointer;
}
.ca-revised-pre {
  margin: 0;
  max-height: 150px;
  overflow-y: auto;
  white-space: pre-wrap;
  font-size: 12px;
  line-height: 1.6;
  color: #334155;
  background: #f8fafc;
  padding: 10px;
  border-radius: 8px;
}

.ca-score-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 16px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
}
.ca-score-circle {
  width: 68px;
  height: 68px;
  border-radius: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  font-weight: 800;
}
.ca-score-circle.good { background: #dcfce7; color: #166534; }
.ca-score-circle.mid { background: #fef3c7; color: #b45309; }
.ca-score-circle.bad { background: #fee2e2; color: #b91c1c; }
.ca-score-num { font-size: 22px; line-height: 1; }
.ca-score-lbl { font-size: 10.5px; margin-top: 2px; }
.ca-score-title { font-size: 13.5px; font-weight: 700; margin-bottom: 4px; }
.ca-score-summary { font-size: 12.5px; color: #475569; line-height: 1.6; }
.ca-progress { margin-top: 6px; font-size: 12px; color: #2563eb; font-weight: 600; }

.ca-finding-list, .ca-hil-list { display: flex; flex-direction: column; gap: 12px; }
.ca-finding-card, .ca-trace-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ca-finding-head { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; }
.ca-level {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
}
.ca-level.high { background: #fee2e2; color: #991b1b; }
.ca-level.medium { background: #ffedd5; color: #9a3412; }
.ca-level.low { background: #fef9c3; color: #854d0e; }
.ca-hil-tag {
  margin-left: auto;
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 6px;
}
.ca-hil-tag.pending { background: #eff6ff; color: #1d4ed8; }
.ca-hil-tag.accepted { background: #dcfce7; color: #166534; }
.ca-hil-tag.dismissed { background: #f1f5f9; color: #64748b; }

.ca-diff-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.ca-diff-old {
  padding: 10px;
  border-radius: 8px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  font-size: 12.5px;
}
.ca-diff-new {
  padding: 10px;
  border-radius: 8px;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
  font-size: 12.5px;
}
.ca-diff-lbl { font-size: 11.5px; font-weight: 700; margin-bottom: 4px; }
.ca-diff-old p, .ca-diff-new p { margin: 0; line-height: 1.55; color: #1e293b; }
.ca-reason { font-size: 12.5px; color: #475569; }
.ca-finding-actions { display: flex; gap: 8px; }
.ca-accept-btn {
  padding: 6px 12px;
  border-radius: 8px;
  border: none;
  background: #16a34a;
  color: #ffffff;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.ca-accept-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.ca-dismiss-btn {
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #475569;
  font-size: 12px;
  cursor: pointer;
}

.ca-panel-page {
  flex: 1;
  overflow-y: auto;
  padding: 20px 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.ca-panel-head { display: flex; justify-content: space-between; align-items: flex-start; flex-wrap: wrap; gap: 12px; }
.ca-panel-head h2 { margin: 0 0 4px; font-size: 18px; }
.ca-panel-head p { margin: 0; font-size: 13px; color: #64748b; }
.ca-kpi-strip { display: flex; gap: 10px; }
.ca-kpi {
  padding: 8px 14px;
  border-radius: 10px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  min-width: 90px;
}
.ca-kpi span { font-size: 11.5px; color: #64748b; }
.ca-kpi strong { font-size: 16px; }
.danger-txt { color: #dc2626 !important; }

.ca-rule-form {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
}
.ca-rule-form input, .ca-rule-form select {
  padding: 7px 10px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  font-size: 12.5px;
}
.ca-rule-form input { flex: 1; min-width: 170px; }
.ca-rule-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 12px; }
.ca-rule-card {
  padding: 14px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ca-kw-row { display: flex; flex-wrap: wrap; gap: 5px; }
.ca-kw-chip {
  font-size: 11px;
  padding: 2px 7px;
  border-radius: 6px;
  background: #eff6ff;
  color: #1d4ed8;
}
.ca-rule-std { font-size: 12.5px; color: #166534; background: #f0fdf4; padding: 8px; border-radius: 8px; line-height: 1.5; }
.ca-rule-exp { font-size: 12px; color: #64748b; }
.ca-del-btn {
  margin-left: auto;
  border: none;
  background: #fef2f2;
  color: #dc2626;
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 11.5px;
  cursor: pointer;
}
.ca-empty {
  padding: 36px;
  text-align: center;
  background: #ffffff;
  border: 1px dashed #cbd5e1;
  border-radius: 12px;
  color: #64748b;
}
.ca-trace-meta { margin-left: auto; font-size: 11.5px; color: #64748b; }

.ca-modal-mask {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.45);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 999;
  padding: 16px;
}
.ca-modal {
  width: 100%;
  max-width: 440px;
  background: #ffffff;
  border-radius: 16px;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.ca-modal-head { display: flex; justify-content: space-between; align-items: center; }
.ca-modal-head h3 { margin: 0; font-size: 16px; }
.ca-close-btn { border: none; background: none; font-size: 18px; cursor: pointer; }
.ca-modal-tip { margin: 0; font-size: 12.5px; color: #475569; line-height: 1.5; }
.ca-field { display: flex; flex-direction: column; gap: 4px; font-size: 12px; font-weight: 600; }
.ca-field input { padding: 8px 10px; border-radius: 8px; border: 1px solid #cbd5e1; font-size: 13px; }
.ca-modal-foot { display: flex; justify-content: flex-end; gap: 8px; }

@media (max-width: 900px) {
  .ca-review-layout { grid-template-columns: 1fr; overflow-y: auto; }
  .ca-diff-grid { grid-template-columns: 1fr; }
}
</style>
