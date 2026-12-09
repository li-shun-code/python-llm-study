<template>
  <div class="cs-app">
    <!-- 顶部栏：品牌 + 模型热切换 + 重置数据 -->
    <header class="cs-topbar">
      <div class="cs-brand">
        <span class="cs-logo">🎧</span>
        <div>
          <div class="cs-title">企业级智能客服系统 v2.0 · 纯前端 JS 实时版</div>
          <div class="cs-sub">
            {{ apiCfg.apiKey ? `⚡ 直连真实模型：${apiCfg.model}` : "🎭 零 Key 本地 ReAct 闭环引擎（浏览器直跑，数据存本机）" }}
          </div>
        </div>
      </div>
      <div class="cs-top-actions">
        <button type="button" class="cs-btn-ghost" @click="showModelModal = !showModelModal">
          ⚙️ 模型设置
        </button>
        <button type="button" class="cs-btn-ghost" @click="handleResetAll">
          🔄 重置数据
        </button>
      </div>
    </header>

    <!-- 模型热切换配置面板 -->
    <div v-if="showModelModal" class="cs-model-panel">
      <div class="cs-preset-row">
        <span class="cs-label-b">快捷预设：</span>
        <button type="button" class="cs-chip" @click="applyPreset('demo')">零 Key 本地引擎</button>
        <button type="button" class="cs-chip" @click="applyPreset('deepseek')">DeepSeek</button>
        <button type="button" class="cs-chip" @click="applyPreset('qwen')">通义千问</button>
        <button type="button" class="cs-chip" @click="applyPreset('ollama')">Ollama 本地</button>
      </div>
      <div class="cs-model-grid">
        <label>
          <span>Base URL</span>
          <input v-model="apiCfg.baseUrl" type="text" placeholder="https://api.deepseek.com/v1" />
        </label>
        <label>
          <span>模型名称</span>
          <input v-model="apiCfg.model" type="text" placeholder="deepseek-chat" />
        </label>
        <label>
          <span>API Key（留空即用零 Key 本地引擎）</span>
          <input v-model="apiCfg.apiKey" type="password" placeholder="sk-..." />
        </label>
      </div>
      <div class="cs-model-foot">
        <span class="cs-muted">配置与右下角 AI 助手自动同步，仅保存于你当前浏览器 localStorage。</span>
        <button type="button" class="cs-btn-primary" @click="saveApiConfig">保存并生效</button>
      </div>
    </div>

    <!-- 4 工作台切换导航（移动端横向顺滑滚动） -->
    <nav class="cs-tabs">
      <button type="button" :class="['cs-tab', { active: activeTab === 'chat' }]" @click="activeTab = 'chat'">
        💬 买家对话端
      </button>
      <button type="button" :class="['cs-tab', { active: activeTab === 'agent' }]" @click="activeTab = 'agent'">
        🧑‍💼 坐席与大额审批
        <span v-if="pendingCount > 0" class="cs-badge-red">{{ pendingCount }}</span>
      </button>
      <button type="button" :class="['cs-tab', { active: activeTab === 'kb' }]" @click="activeTab = 'kb'">
        📚 知识库热更新 ({{ store.kb_docs.length }})
      </button>
      <button type="button" :class="['cs-tab', { active: activeTab === 'ops' }]" @click="activeTab = 'ops'">
        📊 监控与 Trace ({{ store.audit_traces.length }})
      </button>
    </nav>

    <!-- ==================== Tab 1：买家对话端 ==================== -->
    <section v-show="activeTab === 'chat'" class="cs-chat-layout">
      <!-- 会话条 -->
      <div class="cs-session-bar">
        <div class="cs-session-list">
          <button
            v-for="s in store.sessions"
            :key="s.session_id"
            type="button"
            :class="['cs-sess-pill', { active: currentSessionId === s.session_id }]"
            @click="currentSessionId = s.session_id"
          >
            {{ s.title }}
          </button>
        </div>
        <button type="button" class="cs-new-sess-btn" @click="createNewSession">+ 新会话</button>
      </div>

      <!-- 一键体验核心业务闭环快捷按钮 -->
      <div class="cs-quick-row">
        <button type="button" class="cs-quick-chip" @click="quickSend('帮我查一下订单 ORD-2026001 现在到哪了？')">
          📦 查物流
        </button>
        <button type="button" class="cs-quick-chip" @click="quickSend('把订单 ORD-2026003 收货地址改成杭州市西湖区文三路 88 号')">
          ✏️ 改地址
        </button>
        <button type="button" class="cs-quick-chip" @click="quickSend('订单 ORD-2026004 申请退货退款')">
          ⚡ 小额秒退(¥159)
        </button>
        <button type="button" class="cs-quick-chip" @click="quickSend('我手机号 13800138000，订单 ORD-2026002 申请全额退款')">
          🛡️ 脱敏+大额审批(¥399)
        </button>
        <button type="button" class="cs-quick-chip" @click="quickSend('耳机质保多久？电子发票能重开吗？')">
          📚 查知识库
        </button>
        <button type="button" class="cs-quick-chip" @click="quickSend('太慢了我要投诉，立刻给我转人工客服！')">
          🧑‍💼 转人工工单
        </button>
      </div>

      <!-- 消息滚动区 -->
      <div ref="chatListEl" class="cs-messages">
        <div v-for="m in currentMessages" :key="m.id" :class="['cs-msg', m.role]">
          <div v-if="m.image_name" class="cs-img-pill">📷 {{ m.image_name }}</div>
          <div class="cs-bubble">{{ m.content }}</div>

          <div v-if="m.sources && m.sources.length" class="cs-sources">
            <span class="cs-muted">引用知识库：</span>
            <span v-for="src in m.sources" :key="src.doc_id" class="cs-src-tag">
              {{ src.title }} ({{ src.score }})
            </span>
          </div>

          <div v-if="m.role === 'assistant' && m.trace" class="cs-msg-meta">
            <details class="cs-trace-box">
              <summary>
                🔍 Trace · {{ m.trace.route }} · {{ m.trace.latency_ms }}ms
                {{ m.trace.pii_masked ? "· 🛡️已脱敏" : "" }}
              </summary>
              <div class="cs-trace-body">
                <div><strong>引擎：</strong>{{ m.trace.mode }}</div>
                <div><strong>脱敏后问题：</strong>{{ m.trace.masked_query }}</div>
                <div v-if="m.trace.kb_hits.length"><strong>RAG 命中：</strong>{{ m.trace.kb_hits.join("；") }}</div>
                <div v-if="m.trace.tools_called.length">
                  <strong>工具执行：</strong>
                  <div v-for="(t, ti) in m.trace.tools_called" :key="ti" class="cs-tool-line">
                    <code>{{ t.name }}({{ t.args }})</code> → {{ t.result }}
                  </div>
                </div>
              </div>
            </details>
            <div class="cs-fb-btns">
              <button
                type="button"
                :class="['cs-fb', { on: m.feedback === 1 }]"
                @click="setFeedback(m, 1)"
              >👍</button>
              <button
                type="button"
                :class="['cs-fb', { on: m.feedback === -1 }]"
                @click="setFeedback(m, -1)"
              >👎</button>
            </div>
          </div>
        </div>
        <div v-if="isSending" class="cs-loading">⚡ 智能客服正在思考并调用业务工具...</div>
      </div>

      <!-- 底部输入区 -->
      <div class="cs-composer">
        <div v-if="pendingImgName" class="cs-pending-img">
          📷 已选图片：{{ pendingImgName }}
          <button type="button" class="cs-x-btn" @click="clearImg">✕</button>
        </div>
        <div class="cs-input-row">
          <label class="cs-upload-btn" title="上传商品破损或截图">
            📷
            <input type="file" accept="image/*" style="display:none" @change="onPickImage" />
          </label>
          <input
            v-model="chatInput"
            type="text"
            class="cs-input"
            placeholder="输入订单号、售后问题，或点上方快捷按钮体验..."
            :disabled="isSending"
            @keydown.enter="handleSend"
          />
          <button type="button" class="cs-send-btn" :disabled="isSending" @click="handleSend">
            {{ isSending ? "处理中" : "发送" }}
          </button>
        </div>
      </div>
    </section>

    <!-- ==================== Tab 2：人工坐席与大额审批台 ==================== -->
    <section v-show="activeTab === 'agent'" class="cs-pane">
      <div class="cs-section">
        <h4 class="cs-sec-title">🛡️ 大额退款人工审批（Human-in-the-Loop · 超过 ¥200 自动拦截）</h4>
        <div v-if="!store.refund_approvals.length" class="cs-empty">
          暂无大额退款审批单。去「买家对话端」点 <strong>🛡️ 脱敏+大额审批(¥399)</strong> 即可触发一条！
        </div>
        <div v-else class="cs-card-list">
          <div v-for="apv in store.refund_approvals" :key="apv.approval_id" class="cs-item-card">
            <div class="cs-item-head">
              <strong>{{ apv.approval_id }} · 订单 {{ apv.order_id }}（¥{{ apv.amount }}）</strong>
              <span :class="['cs-status', 'st-' + apv.status]">
                {{ apv.status === "pending" ? "待审批" : apv.status === "approved" ? "已同意退款" : "已驳回" }}
              </span>
            </div>
            <div class="cs-item-desc">申请原因：{{ apv.reason }} · {{ apv.created_at }}</div>
            <div v-if="apv.status === 'pending'" class="cs-item-actions">
              <button type="button" class="cs-btn-ok" @click="decideRefund(apv, 'approved')">✅ 同意退款</button>
              <button type="button" class="cs-btn-no" @click="decideRefund(apv, 'rejected')">❌ 驳回申请</button>
            </div>
            <div v-else class="cs-muted">审批备注：{{ apv.reviewer_note }}</div>
          </div>
        </div>
      </div>

      <div class="cs-section">
        <h4 class="cs-sec-title">🧑‍💼 人工坐席工单（附 AI 自动交接摘要）</h4>
        <div v-if="!store.human_tickets.length" class="cs-empty">
          暂无人工转接工单。在对话中发送「我要投诉转人工」即可自动生成工单与 AI 交接摘要。
        </div>
        <div v-else class="cs-card-list">
          <div v-for="tk in store.human_tickets" :key="tk.ticket_id" class="cs-item-card">
            <div class="cs-item-head">
              <strong>{{ tk.ticket_id }} · 情绪：{{ tk.sentiment }}</strong>
              <span :class="['cs-status', tk.status === 'open' ? 'st-pending' : 'st-approved']">
                {{ tk.status === "open" ? "待跟进" : "已结单" }}
              </span>
            </div>
            <div class="cs-ai-summary">{{ tk.ai_summary }}</div>
            <div v-if="tk.status === 'open'" class="cs-item-actions">
              <button type="button" class="cs-btn-ok" @click="closeTicket(tk)">✅ 坐席已致电处理并结单</button>
            </div>
            <div v-else class="cs-muted">处理记录：{{ tk.agent_note }}</div>
          </div>
        </div>
      </div>

      <div class="cs-section">
        <h4 class="cs-sec-title">📦 实时订单数据库（对话查单 / 改址 / 退款实时联动）</h4>
        <div class="cs-table-wrap">
          <table class="cs-table">
            <thead>
              <tr>
                <th>订单号</th>
                <th>商品</th>
                <th>金额</th>
                <th>实时状态</th>
                <th>收货地址</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="o in store.orders" :key="o.order_id">
                <td><code>{{ o.order_id }}</code></td>
                <td>{{ o.product }}</td>
                <td>¥{{ o.amount }}</td>
                <td><span class="cs-order-st">{{ o.status }}</span></td>
                <td>{{ o.shipping_address }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- ==================== Tab 3：知识库在线管理（热更新） ==================== -->
    <section v-show="activeTab === 'kb'" class="cs-pane">
      <div class="cs-kb-form">
        <h4 class="cs-sec-title">{{ editingDocId ? `✏️ 编辑文档 (${editingDocId})` : "➕ 新增知识库条款（保存即热更新生效）" }}</h4>
        <div class="cs-kb-row">
          <input v-model="kbForm.title" type="text" class="cs-input" placeholder="条款标题（如：春节发货与运费说明）" />
          <select v-model="kbForm.category" class="cs-select">
            <option value="售后政策">售后政策</option>
            <option value="物流时效">物流时效</option>
            <option value="质保维修">质保维修</option>
            <option value="财务开票">财务开票</option>
            <option value="活动优惠">活动优惠</option>
          </select>
        </div>
        <textarea
          v-model="kbForm.content"
          rows="3"
          class="cs-textarea"
          placeholder="填写详细规则正文（修改保存后，切回「买家对话端」提问即可立刻命中最新内容！）"
        ></textarea>
        <div class="cs-item-actions">
          <button type="button" class="cs-btn-primary" @click="saveKbDoc">
            {{ editingDocId ? "💾 保存修改（热更新）" : "➕ 添加到知识库" }}
          </button>
          <button v-if="editingDocId" type="button" class="cs-btn-ghost" @click="cancelEditKb">取消编辑</button>
        </div>
      </div>

      <div class="cs-card-list">
        <div v-for="doc in store.kb_docs" :key="doc.doc_id" class="cs-item-card">
          <div class="cs-item-head">
            <strong>{{ doc.title }}</strong>
            <span class="cs-cat-tag">{{ doc.category }}</span>
          </div>
          <div class="cs-item-desc">{{ doc.content }}</div>
          <div class="cs-item-actions">
            <button type="button" class="cs-btn-ghost" @click="startEditKb(doc)">✏️ 编辑</button>
            <button type="button" class="cs-btn-no" @click="deleteKbDoc(doc.doc_id)">🗑️ 删除</button>
          </div>
        </div>
      </div>
    </section>

    <!-- ==================== Tab 4：监控大盘与全链路审计 Trace ==================== -->
    <section v-show="activeTab === 'ops'" class="cs-pane">
      <div class="cs-kpi-grid">
        <div class="cs-kpi">
          <div class="cs-kpi-num">{{ store.audit_traces.length }}</div>
          <div class="cs-kpi-label">总审计请求</div>
        </div>
        <div class="cs-kpi">
          <div class="cs-kpi-num">{{ totalToolCalls }}</div>
          <div class="cs-kpi-label">工具闭环调用</div>
        </div>
        <div class="cs-kpi">
          <div class="cs-kpi-num">{{ piiMaskedCount }}</div>
          <div class="cs-kpi-label">PII 隐私脱敏拦截</div>
        </div>
        <div class="cs-kpi">
          <div class="cs-kpi-num">{{ avgLatencyMs }}ms</div>
          <div class="cs-kpi-label">平均响应耗时</div>
        </div>
      </div>

      <div class="cs-section">
        <h4 class="cs-sec-title">🔍 全链路审计日志（Audit Traces）</h4>
        <div v-if="!store.audit_traces.length" class="cs-empty">
          还没有请求记录。去「买家对话端」聊两句，这里会自动记录每一次脱敏、RAG 命中和工具调用链路！
        </div>
        <div v-else class="cs-card-list">
          <div v-for="tr in store.audit_traces" :key="tr.trace_id" class="cs-item-card">
            <div class="cs-item-head">
              <strong>{{ tr.trace_id }} · {{ tr.route }}</strong>
              <span class="cs-muted">{{ tr.latency_ms }}ms · {{ tr.created_at }}</span>
            </div>
            <div class="cs-item-desc">
              提问（脱敏后）：{{ tr.masked_query }}
              <span v-if="tr.pii_masked" class="cs-pii-badge">🛡️ PII 已打码</span>
            </div>
            <div v-if="tr.tools_called.length" class="cs-tool-line">
              工具：{{ tr.tools_called.map((t) => `${t.name}(${t.args})`).join(" → ") }}
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref } from "vue";
import {
  createInitialStore,
  loadStore,
  resetStore,
  runSmartCSAgent,
  saveStore,
  type ApiSettings,
  type CSHumanTicket,
  type CSKbDoc,
  type CSMessage,
  type CSRefundApproval,
  type CSStore,
} from "./smartCsEngine";

const AI_CFG_KEY = "py_llm_study_ai_cfg_v1";

const store = ref<CSStore>(createInitialStore());
const activeTab = ref<"chat" | "agent" | "kb" | "ops">("chat");
const currentSessionId = ref<string>("sess-default");
const showModelModal = ref<boolean>(false);
const chatInput = ref<string>("");
const isSending = ref<boolean>(false);
const chatListEl = ref<HTMLElement | null>(null);

const pendingImgName = ref<string | undefined>(undefined);
const pendingImgB64 = ref<string | undefined>(undefined);

const editingDocId = ref<string | null>(null);
const kbForm = reactive({ title: "", category: "售后政策", content: "" });

const apiCfg = reactive<ApiSettings>({
  baseUrl: "https://api.deepseek.com/v1",
  model: "deepseek-chat",
  apiKey: "",
  temperature: 0.2,
});

const currentMessages = computed(() =>
  store.value.messages.filter((m) => m.session_id === currentSessionId.value)
);

const pendingCount = computed(
  () =>
    store.value.refund_approvals.filter((a) => a.status === "pending").length +
    store.value.human_tickets.filter((t) => t.status === "open").length
);

const totalToolCalls = computed(() =>
  store.value.audit_traces.reduce((acc, t) => acc + t.tools_called.length, 0)
);

const piiMaskedCount = computed(
  () => store.value.audit_traces.filter((t) => t.pii_masked).length
);

const avgLatencyMs = computed(() => {
  const arr = store.value.audit_traces;
  if (!arr.length) return 0;
  return Math.round(arr.reduce((acc, t) => acc + t.latency_ms, 0) / arr.length);
});

function scrollChatBottom(force = false) {
  nextTick(() => {
    const el = chatListEl.value;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 64;
    if (force || nearBottom) {
      el.scrollTop = el.scrollHeight;
    }
  });
}

function applyPreset(p: string) {
  if (p === "deepseek") {
    apiCfg.baseUrl = "https://api.deepseek.com/v1";
    apiCfg.model = "deepseek-chat";
  } else if (p === "qwen") {
    apiCfg.baseUrl = "https://dashscope.aliyuncs.com/compatible-mode/v1";
    apiCfg.model = "qwen-plus";
  } else if (p === "ollama") {
    apiCfg.baseUrl = "http://localhost:11434/v1";
    apiCfg.model = "qwen2.5:7b";
    apiCfg.apiKey = "ollama";
  } else {
    apiCfg.apiKey = "";
  }
}

function saveApiConfig() {
  if (typeof window !== "undefined") {
    localStorage.setItem(AI_CFG_KEY, JSON.stringify(apiCfg));
  }
  showModelModal.value = false;
}

function handleResetAll() {
  store.value = resetStore();
  currentSessionId.value = store.value.sessions[0].session_id;
}

function createNewSession() {
  const id = `sess-${Date.now().toString().slice(-4)}`;
  const idx = store.value.sessions.length + 1;
  store.value.sessions.push({
    session_id: id,
    title: `会话 #${idx}`,
    updated_at: new Date().toLocaleString("zh-CN", { hour12: false }),
  });
  currentSessionId.value = id;
  saveStore(store.value);
}

function onPickImage(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  pendingImgName.value = file.name;
  const reader = new FileReader();
  reader.onload = () => {
    const raw = String(reader.result || "");
    pendingImgB64.value = raw.includes(",") ? raw.split(",")[1] : raw;
  };
  reader.readAsDataURL(file);
  input.value = "";
}

function clearImg() {
  pendingImgName.value = undefined;
  pendingImgB64.value = undefined;
}

function quickSend(text: string) {
  chatInput.value = text;
  handleSend();
}

async function handleSend() {
  const text = chatInput.value.trim();
  if ((!text && !pendingImgName.value) || isSending.value) return;

  const query = text || "请帮我核验这张商品破损图片";
  const imgName = pendingImgName.value;
  const imgB64 = pendingImgB64.value;
  chatInput.value = "";
  clearImg();

  const now = new Date().toLocaleString("zh-CN", { hour12: false });
  store.value.messages.push({
    id: `u-${Date.now()}`,
    session_id: currentSessionId.value,
    role: "user",
    content: query,
    image_name: imgName,
    created_at: now,
  });

  const aiMsg: CSMessage = {
    id: `a-${Date.now() + 1}`,
    session_id: currentSessionId.value,
    role: "assistant",
    content: "",
    feedback: 0,
    created_at: now,
  };
  store.value.messages.push(aiMsg);
  scrollChatBottom(true);

  isSending.value = true;
  try {
    const res = await runSmartCSAgent(
      store.value,
      currentSessionId.value,
      query,
      imgName,
      imgB64,
      apiCfg,
      (partial) => {
        aiMsg.content = partial;
        scrollChatBottom();
      }
    );
    aiMsg.content = res.reply;
    aiMsg.sources = res.sources;
    aiMsg.trace = res.trace;
    saveStore(store.value);
  } finally {
    isSending.value = false;
    scrollChatBottom();
  }
}

function setFeedback(m: CSMessage, val: 1 | -1) {
  m.feedback = m.feedback === val ? 0 : val;
  saveStore(store.value);
}

function decideRefund(apv: CSRefundApproval, decision: "approved" | "rejected") {
  apv.status = decision;
  apv.reviewer_note = decision === "approved" ? "主管核验通过，已原路打款" : "核验未满足退货条件，已驳回";
  const order = store.value.orders.find((o) => o.order_id === apv.order_id);
  if (order) {
    order.status = decision === "approved" ? "已退款（主管审批通过）" : "退款已驳回（维持原状态）";
  }
  store.value.messages.push({
    id: `sys-${Date.now()}`,
    session_id: apv.session_id,
    role: "assistant",
    content:
      decision === "approved"
        ? `🎉 **主管审批通知**：您的大额退款申请 **${apv.approval_id}**（订单 ${apv.order_id}，¥${apv.amount}）已获主管同意，款项将原路退回！`
        : `ℹ️ **主管审批通知**：您的退款申请 **${apv.approval_id}** 未通过审核（${apv.reviewer_note}），如有疑问可随时转人工沟通。`,
    created_at: new Date().toLocaleString("zh-CN", { hour12: false }),
  });
  saveStore(store.value);
}

function closeTicket(tk: CSHumanTicket) {
  tk.status = "closed";
  tk.agent_note = "人工坐席已电话回访并妥善解决";
  saveStore(store.value);
}

function startEditKb(doc: CSKbDoc) {
  editingDocId.value = doc.doc_id;
  kbForm.title = doc.title;
  kbForm.category = doc.category;
  kbForm.content = doc.content;
}

function cancelEditKb() {
  editingDocId.value = null;
  kbForm.title = "";
  kbForm.content = "";
}

function saveKbDoc() {
  const title = kbForm.title.trim();
  const content = kbForm.content.trim();
  if (!title || !content) return;
  const now = new Date().toLocaleString("zh-CN", { hour12: false });

  if (editingDocId.value) {
    const doc = store.value.kb_docs.find((d) => d.doc_id === editingDocId.value);
    if (doc) {
      doc.title = title;
      doc.category = kbForm.category;
      doc.content = content;
      doc.updated_at = now;
    }
    cancelEditKb();
  } else {
    store.value.kb_docs.unshift({
      doc_id: `KB-${Date.now().toString().slice(-3)}`,
      title,
      category: kbForm.category,
      content,
      updated_at: now,
    });
    kbForm.title = "";
    kbForm.content = "";
  }
  saveStore(store.value);
}

function deleteKbDoc(docId: string) {
  store.value.kb_docs = store.value.kb_docs.filter((d) => d.doc_id !== docId);
  saveStore(store.value);
}

onMounted(() => {
  store.value = loadStore();
  if (store.value.sessions.length) {
    currentSessionId.value = store.value.sessions[0].session_id;
  }
  if (typeof window !== "undefined") {
    try {
      const savedCfg = localStorage.getItem(AI_CFG_KEY);
      if (savedCfg) Object.assign(apiCfg, JSON.parse(savedCfg));
    } catch {
      // 忽略
    }
  }
});
</script>

<style scoped>
.cs-app {
  margin: 16px 0 28px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 4px 24px rgba(15, 23, 42, 0.04);
  color: #0f172a;
}

.cs-topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 14px 16px;
  border-bottom: 1px solid #f1f5f9;
  background: #ffffff;
}
.cs-brand { display: flex; align-items: center; gap: 10px; }
.cs-logo { font-size: 22px; }
.cs-title { font-size: 15px; font-weight: 700; color: #0f172a; }
.cs-sub { font-size: 12px; color: #2563eb; margin-top: 2px; }
.cs-top-actions { display: flex; gap: 8px; }

.cs-btn-ghost {
  padding: 6px 12px;
  min-height: 36px;
  border-radius: 9px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #334155;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}
.cs-btn-primary {
  padding: 8px 16px;
  min-height: 38px;
  border-radius: 9px;
  border: none;
  background: #2563eb;
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.cs-model-panel {
  padding: 14px 16px;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.cs-preset-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.cs-label-b { font-size: 12.5px; font-weight: 700; color: #334155; }
.cs-chip {
  padding: 5px 10px;
  border-radius: 999px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 12px;
  cursor: pointer;
}
.cs-model-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 10px;
}
.cs-model-grid label { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: #475569; }
.cs-model-grid input {
  padding: 8px 10px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  background: #ffffff;
  color: #0f172a;
  font-size: 16px;
}
.cs-model-foot { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }

.cs-tabs {
  display: flex;
  gap: 6px;
  padding: 10px 14px;
  border-bottom: 1px solid #f1f5f9;
  background: #ffffff;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}
.cs-tab {
  white-space: nowrap;
  padding: 8px 14px;
  min-height: 38px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #475569;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.cs-tab.active {
  background: #2563eb;
  border-color: #2563eb;
  color: #ffffff;
}
.cs-badge-red {
  background: #ef4444;
  color: #ffffff;
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 999px;
}

.cs-chat-layout { display: flex; flex-direction: column; }
.cs-session-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border-bottom: 1px solid #f1f5f9;
  background: #fafbfc;
}
.cs-session-list { display: flex; gap: 6px; overflow-x: auto; }
.cs-sess-pill {
  white-space: nowrap;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #475569;
  font-size: 12px;
  cursor: pointer;
}
.cs-sess-pill.active { border-color: #2563eb; color: #1d4ed8; background: #eff6ff; font-weight: 600; }
.cs-new-sess-btn {
  white-space: nowrap;
  padding: 4px 10px;
  border-radius: 8px;
  border: 1px dashed #94a3b8;
  background: #ffffff;
  color: #334155;
  font-size: 12px;
  cursor: pointer;
}

.cs-quick-row {
  display: flex;
  gap: 6px;
  padding: 9px 14px;
  border-bottom: 1px solid #f1f5f9;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}
.cs-quick-chip {
  white-space: nowrap;
  padding: 6px 11px;
  border-radius: 999px;
  border: 1px solid #dbeafe;
  background: #f8fbff;
  color: #1d4ed8;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.cs-messages {
  height: 430px;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  background: #ffffff;
}
.cs-msg { display: flex; flex-direction: column; max-width: 90%; }
.cs-msg.user { align-self: flex-end; align-items: flex-end; }
.cs-msg.assistant { align-self: flex-start; align-items: flex-start; }
.cs-img-pill { font-size: 11.5px; background: #eff6ff; color: #1d4ed8; padding: 3px 8px; border-radius: 6px; margin-bottom: 4px; }
.cs-bubble {
  padding: 10px 14px;
  border-radius: 14px;
  font-size: 14px;
  line-height: 1.65;
  white-space: pre-wrap;
  word-break: break-word;
}
.cs-msg.user .cs-bubble { background: #2563eb; color: #ffffff; border-bottom-right-radius: 4px; }
.cs-msg.assistant .cs-bubble { background: #f8fafc; color: #0f172a; border: 1px solid #eef2f6; border-bottom-left-radius: 4px; }

.cs-sources { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 6px; align-items: center; font-size: 11.5px; }
.cs-src-tag { background: #eff6ff; color: #1d4ed8; padding: 2px 8px; border-radius: 999px; }

.cs-msg-meta { display: flex; align-items: flex-start; gap: 8px; margin-top: 6px; width: 100%; }
.cs-trace-box {
  flex: 1;
  font-size: 11.5px;
  color: #475569;
  background: #ffffff;
  border: 1px solid #eef2f6;
  border-radius: 8px;
  padding: 5px 9px;
}
.cs-trace-box summary { cursor: pointer; font-weight: 600; }
.cs-trace-body { margin-top: 5px; display: flex; flex-direction: column; gap: 3px; line-height: 1.5; }
.cs-tool-line { font-size: 11.5px; background: #f8fafc; padding: 4px 7px; border-radius: 6px; margin-top: 3px; word-break: break-all; }

.cs-fb-btns { display: flex; gap: 4px; }
.cs-fb {
  border: 1px solid #e2e8f0;
  background: #ffffff;
  border-radius: 6px;
  padding: 3px 7px;
  cursor: pointer;
  font-size: 12px;
}
.cs-fb.on { background: #eff6ff; border-color: #2563eb; }
.cs-loading { font-size: 12.5px; color: #2563eb; }

.cs-composer {
  padding: 10px 14px;
  border-top: 1px solid #f1f5f9;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.cs-pending-img {
  font-size: 12px;
  color: #1d4ed8;
  background: #eff6ff;
  padding: 4px 9px;
  border-radius: 6px;
  width: fit-content;
}
.cs-x-btn { border: none; background: transparent; color: #ef4444; font-weight: 700; cursor: pointer; margin-left: 6px; }
.cs-input-row { display: flex; gap: 8px; align-items: center; }
.cs-upload-btn {
  min-height: 44px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  display: inline-flex;
  align-items: center;
  cursor: pointer;
  font-size: 16px;
}
.cs-input {
  flex: 1;
  min-height: 44px;
  padding: 9px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  background: #ffffff;
  color: #0f172a;
  font-size: 16px;
  outline: none;
}
.cs-input:focus { border-color: #2563eb; }
.cs-send-btn {
  min-height: 44px;
  padding: 0 18px;
  border-radius: 10px;
  border: none;
  background: #2563eb;
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}

.cs-pane { padding: 16px; display: flex; flex-direction: column; gap: 18px; }
.cs-section { display: flex; flex-direction: column; gap: 10px; }
.cs-sec-title { margin: 0 !important; font-size: 14.5px; font-weight: 700; color: #0f172a; border: none !important; padding: 0 !important; }
.cs-empty { padding: 16px; border-radius: 10px; background: #f8fafc; color: #64748b; font-size: 13px; }
.cs-card-list { display: flex; flex-direction: column; gap: 10px; }
.cs-item-card {
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid #e5e7eb;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.cs-item-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 6px; font-size: 13.5px; }
.cs-item-desc { font-size: 13px; color: #475569; line-height: 1.55; }
.cs-ai-summary { font-size: 12.5px; color: #1e3a8a; background: #eff6ff; padding: 8px 10px; border-radius: 8px; line-height: 1.5; }
.cs-item-actions { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 4px; }

.cs-status { font-size: 11.5px; font-weight: 700; padding: 2px 8px; border-radius: 999px; }
.st-pending { background: #fef3c7; color: #b45309; }
.st-approved { background: #d1fae5; color: #047857; }
.st-rejected { background: #fee2e2; color: #b91c1c; }

.cs-btn-ok {
  padding: 6px 12px;
  min-height: 36px;
  border-radius: 8px;
  border: 1px solid #10b981;
  background: #ecfdf5;
  color: #047857;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}
.cs-btn-no {
  padding: 6px 12px;
  min-height: 36px;
  border-radius: 8px;
  border: 1px solid #fecaca;
  background: #fef2f2;
  color: #b91c1c;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}

.cs-table-wrap { overflow-x: auto; -webkit-overflow-scrolling: touch; }
.cs-table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
.cs-table th, .cs-table td {
  text-align: left;
  padding: 8px 10px;
  border-bottom: 1px solid #f1f5f9;
  white-space: nowrap;
}
.cs-table th { background: #f8fafc; color: #475569; font-weight: 700; }
.cs-order-st { background: #f1f5f9; color: #0f172a; padding: 2px 7px; border-radius: 6px; font-weight: 600; }

.cs-kb-form {
  padding: 14px;
  border-radius: 12px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.cs-kb-row { display: flex; gap: 8px; flex-wrap: wrap; }
.cs-select {
  min-height: 44px;
  padding: 8px 10px;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  background: #ffffff;
  color: #0f172a;
  font-size: 15px;
}
.cs-textarea {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  background: #ffffff;
  color: #0f172a;
  font-size: 15px;
  font-family: inherit;
  box-sizing: border-box;
}
.cs-cat-tag { font-size: 11.5px; background: #eff6ff; color: #1d4ed8; padding: 2px 8px; border-radius: 999px; font-weight: 600; }

.cs-kpi-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 10px;
}
.cs-kpi {
  padding: 14px;
  border-radius: 12px;
  background: #f8fafc;
  border: 1px solid #eef2f6;
  text-align: center;
}
.cs-kpi-num { font-size: 22px; font-weight: 800; color: #2563eb; }
.cs-kpi-label { font-size: 12px; color: #64748b; margin-top: 4px; }
.cs-pii-badge { margin-left: 6px; font-size: 11px; background: #fef3c7; color: #b45309; padding: 1px 6px; border-radius: 6px; font-weight: 700; }
.cs-muted { font-size: 12px; color: #64748b; }

@media (max-width: 640px) {
  .cs-messages { height: 390px; padding: 12px; }
  .cs-pane { padding: 12px; }
  .cs-kb-row { flex-direction: column; }
}
</style>
