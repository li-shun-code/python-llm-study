<template>
  <div class="cs-shell">
    <!-- 顶部独立应用导航栏 -->
    <header class="cs-header">
      <div class="cs-header-left">
        <button type="button" class="cs-back-btn" title="返回课程首页" @click="navigateTo('/')">
          ← 返回首页
        </button>
        <div class="cs-brand">
          <div class="cs-brand-icon">🎧</div>
          <div class="cs-brand-text">
            <div class="cs-brand-title">智服 Desk · 企业级智能客服 v2.0</div>
            <div class="cs-brand-status">
              <span :class="['cs-status-dot', apiCfg.apiKey ? 'live' : 'local']"></span>
              <span>{{ apiCfg.apiKey ? `直连 ${apiCfg.model}` : "零 Key 本地 ReAct 引擎" }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 中央 4 大工作台切换器 -->
      <nav class="cs-nav-pills">
        <button
          type="button"
          :class="['cs-nav-pill', { active: activeTab === 'chat' }]"
          @click="activeTab = 'chat'"
        >
          <span>💬</span>
          <span>买家对话</span>
        </button>
        <button
          type="button"
          :class="['cs-nav-pill', { active: activeTab === 'agent' }]"
          @click="activeTab = 'agent'"
        >
          <span>🧑‍💼</span>
          <span>坐席审批</span>
          <span v-if="pendingCount > 0" class="cs-pill-badge">{{ pendingCount }}</span>
        </button>
        <button
          type="button"
          :class="['cs-nav-pill', { active: activeTab === 'kb' }]"
          @click="activeTab = 'kb'"
        >
          <span>📚</span>
          <span>知识库</span>
          <span class="cs-pill-count">{{ store.kb_docs.length }}</span>
        </button>
        <button
          type="button"
          :class="['cs-nav-pill', { active: activeTab === 'ops' }]"
          @click="activeTab = 'ops'"
        >
          <span>📊</span>
          <span>监控 Trace</span>
          <span class="cs-pill-count">{{ store.audit_traces.length }}</span>
        </button>
      </nav>

      <!-- 右侧操作区 -->
      <div class="cs-header-right">
        <button type="button" class="cs-tool-btn" @click="showModelModal = true">
          ⚙️ 模型
        </button>
        <button type="button" class="cs-tool-btn" @click="handleResetAll">
          🔄 重置
        </button>
        <button type="button" class="cs-tool-btn cs-doc-link" @click="navigateTo('/capstone/25-cs-overview-and-data.html')">
          📖 源码教程
        </button>
      </div>
    </header>

    <!-- 模型配置弹窗（居中浮层，不挤压主界面） -->
    <div v-if="showModelModal" class="cs-modal-mask" @click.self="showModelModal = false">
      <div class="cs-modal">
        <div class="cs-modal-head">
          <div>
            <div class="cs-modal-title">⚙️ 模型与引擎热切换</div>
            <div class="cs-modal-sub">留空 API Key 即可零成本运行本地完整 ReAct 工具闭环</div>
          </div>
          <button type="button" class="cs-close-btn" @click="showModelModal = false">✕</button>
        </div>

        <div class="cs-preset-row">
          <button type="button" class="cs-chip" @click="applyPreset('demo')">🎭 零 Key 本地引擎</button>
          <button type="button" class="cs-chip" @click="applyPreset('deepseek')">DeepSeek</button>
          <button type="button" class="cs-chip" @click="applyPreset('qwen')">通义千问</button>
          <button type="button" class="cs-chip" @click="applyPreset('ollama')">Ollama 本地</button>
        </div>

        <div class="cs-modal-form">
          <label>
            <span>API Base URL</span>
            <input v-model="apiCfg.baseUrl" type="text" placeholder="https://api.deepseek.com/v1" />
          </label>
          <label>
            <span>模型名称</span>
            <input v-model="apiCfg.model" type="text" placeholder="deepseek-chat" />
          </label>
          <label>
            <span>API Key（仅存当前浏览器 localStorage）</span>
            <input v-model="apiCfg.apiKey" type="password" placeholder="留空即使用零 Key 本地引擎" />
          </label>
        </div>

        <div class="cs-modal-foot">
          <button type="button" class="cs-btn-ghost" @click="showModelModal = false">取消</button>
          <button type="button" class="cs-btn-primary" @click="saveApiConfig">保存并立即生效</button>
        </div>
      </div>
    </div>

    <!-- ==================== 工作台 1：买家对话（三栏 SaaS 布局） ==================== -->
    <main v-show="activeTab === 'chat'" class="cs-chat-workspace">
      <!-- 左栏：会话列表 + 3步体验指引 -->
      <aside class="cs-left-rail">
        <button type="button" class="cs-new-chat-btn" @click="createNewSession">
          ＋ 新建买家会话
        </button>

        <div class="cs-rail-label">会话列表 ({{ store.sessions.length }})</div>
        <div class="cs-session-stack">
          <button
            v-for="s in store.sessions"
            :key="s.session_id"
            type="button"
            :class="['cs-sess-item', { active: currentSessionId === s.session_id }]"
            @click="currentSessionId = s.session_id"
          >
            <div class="cs-sess-name">{{ s.title }}</div>
            <div class="cs-sess-meta">{{ getSessionMsgCount(s.session_id) }} 条消息 · {{ s.updated_at.slice(-8) }}</div>
          </button>
        </div>

        <div class="cs-guide-card">
          <div class="cs-guide-title">✨ 推荐 3 步必玩体验</div>
          <ol class="cs-guide-steps">
            <li>点右侧 <strong>查物流 / 改地址</strong>，看右侧订单库实时变更</li>
            <li>点 <strong>大额审批(¥399)</strong>，切「坐席审批」亲自同意打款</li>
            <li>去 <strong>知识库</strong> 改一条条款，回来提问验证秒级热更新</li>
          </ol>
        </div>
      </aside>

      <!-- 中栏：主对话流 + 底部快捷场景与输入栏 -->
      <section class="cs-chat-main">
        <!-- 移动端紧凑会话栏 -->
        <div class="cs-mobile-sessbar">
          <div class="cs-mobile-sess-list">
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
          <button type="button" class="cs-new-pill" @click="createNewSession">+ 新会话</button>
        </div>

        <div ref="chatListEl" class="cs-messages">
          <div
            v-for="m in currentMessages"
            :key="m.id"
            :class="['cs-msg-row', m.role]"
          >
            <div class="cs-msg-avatar">{{ m.role === "user" ? "🧑" : "🤖" }}</div>
            <div class="cs-msg-col">
              <div v-if="m.image_name" class="cs-img-pill">📷 {{ m.image_name }}</div>
              <div class="cs-bubble" v-html="formatMessageHtml(m.content)"></div>

              <div v-if="m.sources && m.sources.length" class="cs-sources">
                <span class="cs-muted">📚 命中知识库：</span>
                <span v-for="src in m.sources" :key="src.doc_id" class="cs-src-tag">
                  {{ src.title }} · {{ src.score }}
                </span>
              </div>

              <div v-if="m.role === 'assistant' && m.trace" class="cs-msg-meta">
                <details class="cs-trace-box">
                  <summary>
                    🔍 Trace · {{ m.trace.route }} · {{ m.trace.latency_ms }}ms
                    {{ m.trace.pii_masked ? " · 🛡️ 已脱敏" : "" }}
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
                  <button type="button" :class="['cs-fb', { on: m.feedback === 1 }]" @click="setFeedback(m, 1)">👍</button>
                  <button type="button" :class="['cs-fb', { on: m.feedback === -1 }]" @click="setFeedback(m, -1)">👎</button>
                </div>
              </div>
            </div>
          </div>

          <div v-if="isSending" class="cs-msg-row assistant">
            <div class="cs-msg-avatar">🤖</div>
            <div class="cs-typing-bubble">
              <span class="cs-dot"></span><span class="cs-dot"></span><span class="cs-dot"></span>
              <span class="cs-typing-text">智能客服正在思考并调用工具...</span>
            </div>
          </div>
        </div>

        <!-- 底部场景快捷触发条 + 输入框 -->
        <div class="cs-composer-wrap">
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
            <button type="button" class="cs-quick-chip highlight" @click="quickSend('我手机号 13800138000，订单 ORD-2026002 申请全额退款')">
              🛡️ 脱敏+大额审批(¥399)
            </button>
            <button type="button" class="cs-quick-chip" @click="quickSend('耳机质保多久？电子发票能重开吗？')">
              📚 查知识库
            </button>
            <button type="button" class="cs-quick-chip" @click="quickSend('太慢了我要投诉，立刻给我转人工客服！')">
              🧑‍💼 转人工工单
            </button>
          </div>

          <div v-if="pendingImgName" class="cs-pending-img">
            📷 已选图片：{{ pendingImgName }}
            <button type="button" class="cs-x-btn" @click="clearImg">✕</button>
          </div>

          <div class="cs-input-box">
            <label class="cs-upload-btn" title="上传商品破损或截图">
              📷
              <input type="file" accept="image/*" style="display:none" @change="onPickImage" />
            </label>
            <input
              v-model="chatInput"
              type="text"
              class="cs-input"
              placeholder="输入订单号、售后问题，或点上方场景按钮一键体验..."
              :disabled="isSending"
              @keydown.enter="handleSend"
            />
            <button type="button" class="cs-send-btn" :disabled="isSending" @click="handleSend">
              {{ isSending ? "处理中" : "发送" }}
            </button>
          </div>
        </div>
      </section>

      <!-- 右栏：实时订单快照 & 待办提醒（桌面端宽屏显示） -->
      <aside class="cs-right-rail">
        <div v-if="pendingCount > 0" class="cs-alert-banner" @click="activeTab = 'agent'">
          <div>
            <div class="cs-alert-title">🔔 有 {{ pendingCount }} 条待人工处理</div>
            <div class="cs-alert-sub">大额退款审批或人工工单待确认</div>
          </div>
          <span class="cs-alert-go">去处理 →</span>
        </div>

        <div class="cs-rail-label">实时订单库（点击快速查询）</div>
        <div class="cs-order-cards">
          <button
            v-for="o in store.orders"
            :key="o.order_id"
            type="button"
            class="cs-order-mini"
            @click="quickSend(`帮我查一下订单 ${o.order_id} 的最新状态和收货地址`)"
          >
            <div class="cs-order-mini-top">
              <code>{{ o.order_id }}</code>
              <span class="cs-order-price">¥{{ o.amount }}</span>
            </div>
            <div class="cs-order-prod">{{ o.product }}</div>
            <div class="cs-order-foot">
              <span :class="['cs-st-pill', getOrderPillClass(o.status)]">{{ o.status }}</span>
            </div>
            <div class="cs-order-addr">📍 {{ o.shipping_address }}</div>
          </button>
        </div>
      </aside>
    </main>

    <!-- ==================== 工作台 2：人工坐席与大额审批台 ==================== -->
    <main v-show="activeTab === 'agent'" class="cs-page-scroll">
      <div class="cs-container">
        <div class="cs-two-col">
          <div class="cs-panel">
            <div class="cs-panel-head">
              <h3>🛡️ 大额退款人工审批（> ¥200 自动拦截）</h3>
              <span class="cs-pill-count">{{ store.refund_approvals.length }} 条</span>
            </div>
            <div v-if="!store.refund_approvals.length" class="cs-empty">
              暂无大额退款审批单。去「买家对话」点击 <strong>🛡️ 脱敏+大额审批(¥399)</strong> 即可实时触发！
            </div>
            <div v-else class="cs-card-list">
              <div v-for="apv in store.refund_approvals" :key="apv.approval_id" class="cs-item-card">
                <div class="cs-item-head">
                  <strong>{{ apv.approval_id }} · 订单 {{ apv.order_id }}（¥{{ apv.amount }}）</strong>
                  <span :class="['cs-status', 'st-' + apv.status]">
                    {{ apv.status === "pending" ? "待审批" : apv.status === "approved" ? "已同意退款" : "已驳回" }}
                  </span>
                </div>
                <div class="cs-item-desc">原因：{{ apv.reason }} · {{ apv.created_at }}</div>
                <div v-if="apv.status === 'pending'" class="cs-item-actions">
                  <button type="button" class="cs-btn-ok" @click="decideRefund(apv, 'approved')">✅ 同意退款</button>
                  <button type="button" class="cs-btn-no" @click="decideRefund(apv, 'rejected')">❌ 驳回申请</button>
                </div>
                <div v-else class="cs-muted">审批备注：{{ apv.reviewer_note }}</div>
              </div>
            </div>
          </div>

          <div class="cs-panel">
            <div class="cs-panel-head">
              <h3>🧑‍💼 人工坐席工单（含 AI 交接摘要）</h3>
              <span class="cs-pill-count">{{ store.human_tickets.length }} 条</span>
            </div>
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
        </div>

        <div class="cs-panel">
          <div class="cs-panel-head">
            <h3>📦 实时订单数据库（与买家对话、审批状态实时同步）</h3>
          </div>
          <div class="cs-table-wrap">
            <table class="cs-table">
              <thead>
                <tr>
                  <th>订单号</th>
                  <th>商品名称</th>
                  <th>实付金额</th>
                  <th>实时状态</th>
                  <th>收货地址</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="o in store.orders" :key="o.order_id">
                  <td><code>{{ o.order_id }}</code></td>
                  <td><strong>{{ o.product }}</strong></td>
                  <td>¥{{ o.amount }}</td>
                  <td><span :class="['cs-st-pill', getOrderPillClass(o.status)]">{{ o.status }}</span></td>
                  <td>{{ o.shipping_address }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </main>

    <!-- ==================== 工作台 3：知识库在线管理（热更新） ==================== -->
    <main v-show="activeTab === 'kb'" class="cs-page-scroll">
      <div class="cs-container">
        <div class="cs-panel">
          <div class="cs-panel-head">
            <h3>{{ editingDocId ? `✏️ 编辑知识库条款 (${editingDocId})` : "➕ 新增知识库条款（保存即秒级热更新生效）" }}</h3>
          </div>
          <div class="cs-kb-form">
            <div class="cs-kb-row">
              <input v-model="kbForm.title" type="text" class="cs-form-input" placeholder="条款标题（如：春节发货与运费说明）" />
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
              placeholder="填写详细规则正文（修改保存后，切回「买家对话」提问即可立刻命中最新内容！）"
            ></textarea>
            <div class="cs-item-actions">
              <button type="button" class="cs-btn-primary" @click="saveKbDoc">
                {{ editingDocId ? "💾 保存修改（立即生效）" : "➕ 添加到知识库" }}
              </button>
              <button v-if="editingDocId" type="button" class="cs-btn-ghost" @click="cancelEditKb">取消编辑</button>
            </div>
          </div>
        </div>

        <div class="cs-kb-grid">
          <div v-for="doc in store.kb_docs" :key="doc.doc_id" class="cs-item-card">
            <div class="cs-item-head">
              <strong>{{ doc.title }}</strong>
              <span class="cs-cat-tag">{{ doc.category }}</span>
            </div>
            <div class="cs-item-desc">{{ doc.content }}</div>
            <div class="cs-kb-foot">
              <span class="cs-muted">{{ doc.doc_id }} · 更新于 {{ doc.updated_at }}</span>
              <div class="cs-item-actions">
                <button type="button" class="cs-btn-ghost sm" @click="startEditKb(doc)">✏️ 编辑</button>
                <button type="button" class="cs-btn-no sm" @click="deleteKbDoc(doc.doc_id)">🗑️ 删除</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>

    <!-- ==================== 工作台 4：监控大盘与全链路 Trace ==================== -->
    <main v-show="activeTab === 'ops'" class="cs-page-scroll">
      <div class="cs-container">
        <div class="cs-kpi-grid">
          <div class="cs-kpi">
            <div class="cs-kpi-icon blue">📈</div>
            <div>
              <div class="cs-kpi-num">{{ store.audit_traces.length }}</div>
              <div class="cs-kpi-label">总审计请求</div>
            </div>
          </div>
          <div class="cs-kpi">
            <div class="cs-kpi-icon green">🛠️</div>
            <div>
              <div class="cs-kpi-num">{{ totalToolCalls }}</div>
              <div class="cs-kpi-label">工具闭环调用</div>
            </div>
          </div>
          <div class="cs-kpi">
            <div class="cs-kpi-icon amber">🛡️</div>
            <div>
              <div class="cs-kpi-num">{{ piiMaskedCount }}</div>
              <div class="cs-kpi-label">PII 隐私脱敏</div>
            </div>
          </div>
          <div class="cs-kpi">
            <div class="cs-kpi-icon purple">⚡</div>
            <div>
              <div class="cs-kpi-num">{{ avgLatencyMs }}ms</div>
              <div class="cs-kpi-label">平均响应耗时</div>
            </div>
          </div>
        </div>

        <div class="cs-panel">
          <div class="cs-panel-head">
            <h3>🔍 全链路审计日志（Audit Traces）</h3>
          </div>
          <div v-if="!store.audit_traces.length" class="cs-empty">
            还没有请求记录。去「买家对话」聊两句，这里会自动记录每一次脱敏、RAG 命中和工具调用链路！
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
                工具链路：{{ tr.tools_called.map((t) => `${t.name}(${t.args})`).join(" → ") }}
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref } from "vue";
import { useRouter } from "vuepress/client";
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

const router = useRouter();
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

function navigateTo(path: string) {
  router.push(path).then(() => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("pwa-route-updated"));
    }
  });
}

function getSessionMsgCount(sessionId: string): number {
  return store.value.messages.filter((m) => m.session_id === sessionId).length;
}

function getOrderPillClass(status: string): string {
  if (status.includes("已退款") || status.includes("签收")) return "ok";
  if (status.includes("审批") || status.includes("驳回")) return "warn";
  return "info";
}

function formatMessageHtml(text: string): string {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  return escaped
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\n/g, "<br>");
}

function scrollChatBottom(force = false) {
  nextTick(() => {
    const el = chatListEl.value;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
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
    title: `买家会话 #${idx}`,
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
  activeTab.value = "chat";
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
.cs-shell,
.cs-shell *,
.cs-shell *::before,
.cs-shell *::after {
  box-sizing: border-box;
}

.cs-shell {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 200;
  width: 100%;
  max-width: 100vw;
  height: 100dvh;
  display: flex;
  flex-direction: column;
  background: #f8fafc;
  color: #0f172a;
  overflow: hidden;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif;
}

/* 顶部独立 SaaS 应用栏 */
.cs-header {
  width: 100%;
  max-width: 100%;
  min-width: 0;
  min-height: 58px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 6px 16px;
  background: #ffffff;
  border-bottom: 1px solid #e5e7eb;
  z-index: 20;
  overflow: hidden;
}

.cs-header-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  flex: 0 1 auto;
}
.cs-back-btn {
  display: inline-flex;
  align-items: center;
  padding: 6px 11px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #475569 !important;
  font-size: 12.5px;
  font-weight: 600;
  text-decoration: none !important;
  white-space: nowrap;
  transition: all 0.15s ease;
}
.cs-back-btn:hover {
  background: #eff6ff;
  border-color: #bfdbfe;
  color: #1d4ed8 !important;
}

.cs-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.cs-brand-icon {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  background: linear-gradient(135deg, #2563eb, #3b82f6);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 17px;
  flex-shrink: 0;
  box-shadow: 0 3px 10px rgba(37, 99, 235, 0.25);
}
.cs-brand-text {
  min-width: 0;
}
.cs-brand-title {
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
  line-height: 1.25;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cs-brand-status {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  color: #64748b;
  white-space: nowrap;
}
.cs-status-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}
.cs-status-dot.local { background: #10b981; }
.cs-status-dot.live { background: #2563eb; }

/* 居中分段式工作台导航 */
.cs-nav-pills {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  border-radius: 12px;
  background: #f1f5f9;
  min-width: 0;
  flex-shrink: 1;
  overflow-x: auto;
  scrollbar-width: none;
}
.cs-nav-pills::-webkit-scrollbar { display: none; }
.cs-nav-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 13px;
  border-radius: 9px;
  border: none;
  background: transparent;
  color: #475569;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}
.cs-nav-pill:hover { color: #0f172a; }
.cs-nav-pill.active {
  background: #ffffff;
  color: #2563eb;
  box-shadow: 0 1px 4px rgba(15, 23, 42, 0.08);
}
.cs-pill-badge {
  background: #ef4444;
  color: #ffffff;
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 999px;
}
.cs-pill-count {
  font-size: 11px;
  color: #64748b;
  background: #e2e8f0;
  padding: 1px 6px;
  border-radius: 999px;
}
.cs-nav-pill.active .cs-pill-count {
  background: #eff6ff;
  color: #2563eb;
}

.cs-header-right {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-shrink: 0;
}
.cs-tool-btn {
  padding: 6px 11px;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #334155 !important;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  text-decoration: none !important;
  white-space: nowrap;
  transition: all 0.15s ease;
}
.cs-tool-btn:hover {
  background: #f8fafc;
  border-color: #cbd5e1;
}
.cs-doc-link {
  background: #eff6ff;
  border-color: #bfdbfe;
  color: #1d4ed8 !important;
}

/* 模型配置弹窗 */
.cs-modal-mask {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  z-index: 100;
}
.cs-modal {
  width: 480px;
  max-width: 100%;
  background: #ffffff;
  border-radius: 16px;
  padding: 20px;
  box-shadow: 0 20px 60px rgba(15, 23, 42, 0.2);
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.cs-modal-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
}
.cs-modal-title { font-size: 16px; font-weight: 700; color: #0f172a; }
.cs-modal-sub { font-size: 12.5px; color: #64748b; margin-top: 2px; }
.cs-close-btn {
  border: none;
  background: #f1f5f9;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  cursor: pointer;
  color: #475569;
  font-weight: 700;
}
.cs-preset-row { display: flex; flex-wrap: wrap; gap: 6px; }
.cs-chip {
  padding: 6px 11px;
  border-radius: 999px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #334155;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.cs-chip:hover { border-color: #2563eb; color: #1d4ed8; background: #eff6ff; }
.cs-modal-form { display: flex; flex-direction: column; gap: 10px; }
.cs-modal-form label { display: flex; flex-direction: column; gap: 4px; font-size: 12.5px; font-weight: 600; color: #334155; }
.cs-modal-form input {
  padding: 9px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 9px;
  font-size: 14px;
  outline: none;
}
.cs-modal-form input:focus { border-color: #2563eb; }
.cs-modal-foot { display: flex; justify-content: flex-end; gap: 8px; margin-top: 4px; }

/* 工作台 1：三栏全屏布局（minmax(0, 1fr) + min-width: 0 彻底防止中栏撑爆右栏） */
.cs-chat-workspace {
  flex: 1;
  width: 100%;
  max-width: 100%;
  min-width: 0;
  min-height: 0;
  display: grid;
  grid-template-columns: 236px minmax(0, 1fr) 276px;
  overflow: hidden;
}

.cs-left-rail {
  min-width: 0;
  background: #fafbfc;
  border-right: 1px solid #e5e7eb;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
}
.cs-new-chat-btn {
  width: 100%;
  padding: 10px 12px;
  border-radius: 10px;
  border: 1px solid #bfdbfe;
  background: #eff6ff;
  color: #1d4ed8;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
}
.cs-new-chat-btn:hover { background: #dbeafe; }

.cs-rail-label {
  font-size: 11.5px;
  font-weight: 700;
  color: #64748b;
  letter-spacing: 0.02em;
}
.cs-session-stack {
  display: flex;
  flex-direction: column;
  gap: 6px;
  flex: 1;
  overflow-y: auto;
}
.cs-sess-item {
  text-align: left;
  padding: 10px 11px;
  border-radius: 10px;
  border: 1px solid transparent;
  background: transparent;
  cursor: pointer;
  transition: all 0.15s ease;
}
.cs-sess-item:hover { background: #f1f5f9; }
.cs-sess-item.active {
  background: #ffffff;
  border-color: #dbeafe;
  box-shadow: 0 2px 8px rgba(37, 99, 235, 0.06);
}
.cs-sess-name { font-size: 13px; font-weight: 600; color: #0f172a; }
.cs-sess-item.active .cs-sess-name { color: #1d4ed8; }
.cs-sess-meta { font-size: 11px; color: #94a3b8; margin-top: 2px; }

.cs-guide-card {
  padding: 12px;
  border-radius: 12px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
}
.cs-guide-title { font-size: 12.5px; font-weight: 700; color: #0f172a; margin-bottom: 6px; }
.cs-guide-steps {
  margin: 0;
  padding-left: 16px;
  font-size: 11.5px;
  color: #475569;
  line-height: 1.6;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

/* 中央聊天流 */
.cs-chat-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
  max-width: 100%;
  min-height: 0;
  overflow: hidden;
  background: #ffffff;
}
.cs-mobile-sessbar { display: none; }

.cs-messages {
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  -webkit-overflow-scrolling: touch;
  padding: 20px 22px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.cs-msg-row {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  max-width: 82%;
}
.cs-msg-row.user {
  align-self: flex-end;
  flex-direction: row-reverse;
}
.cs-msg-row.assistant {
  align-self: flex-start;
}
.cs-msg-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: #f1f5f9;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  flex-shrink: 0;
}
.cs-msg-row.user .cs-msg-avatar { background: #dbeafe; }
.cs-msg-col {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.cs-msg-row.user .cs-msg-col { align-items: flex-end; }
.cs-img-pill {
  font-size: 11.5px;
  background: #eff6ff;
  color: #1d4ed8;
  padding: 3px 9px;
  border-radius: 6px;
  margin-bottom: 5px;
}
.cs-bubble {
  padding: 11px 15px;
  border-radius: 15px;
  font-size: 14px;
  line-height: 1.68;
  word-break: break-word;
}
.cs-msg-row.user .cs-bubble {
  background: #2563eb;
  color: #ffffff;
  border-top-right-radius: 4px;
  box-shadow: 0 3px 12px rgba(37, 99, 235, 0.18);
}
.cs-msg-row.assistant .cs-bubble {
  background: #f8fafc;
  color: #0f172a;
  border: 1px solid #e2e8f0;
  border-top-left-radius: 4px;
}
.cs-bubble :deep(code) {
  background: rgba(15, 23, 42, 0.06);
  padding: 1px 5px;
  border-radius: 4px;
  font-size: 12.5px;
}
.cs-msg-row.user .cs-bubble :deep(code) {
  background: rgba(255, 255, 255, 0.2);
}

.cs-sources { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 7px; align-items: center; font-size: 11.5px; }
.cs-src-tag { background: #eff6ff; color: #1d4ed8; padding: 2px 9px; border-radius: 999px; font-weight: 500; }

.cs-msg-meta { display: flex; align-items: flex-start; gap: 8px; margin-top: 7px; width: 100%; }
.cs-trace-box {
  flex: 1;
  font-size: 11.5px;
  color: #475569;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 9px;
  padding: 6px 10px;
}
.cs-trace-box summary { cursor: pointer; font-weight: 600; }
.cs-trace-body { margin-top: 6px; display: flex; flex-direction: column; gap: 4px; line-height: 1.5; }
.cs-tool-line { font-size: 11.5px; background: #f8fafc; padding: 5px 8px; border-radius: 6px; margin-top: 3px; word-break: break-all; }

.cs-fb-btns { display: flex; gap: 4px; }
.cs-fb {
  border: 1px solid #e2e8f0;
  background: #ffffff;
  border-radius: 7px;
  padding: 4px 8px;
  cursor: pointer;
  font-size: 12px;
}
.cs-fb.on { background: #eff6ff; border-color: #2563eb; }

.cs-typing-bubble {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 10px 14px;
  border-radius: 14px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  font-size: 12.5px;
  color: #2563eb;
}
.cs-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #2563eb;
  animation: cs-bounce 1.2s infinite ease-in-out;
}
.cs-dot:nth-child(2) { animation-delay: 0.2s; }
.cs-dot:nth-child(3) { animation-delay: 0.4s; }
.cs-typing-text { margin-left: 4px; }
@keyframes cs-bounce {
  0%, 80%, 100% { opacity: 0.25; transform: scale(0.85); }
  40% { opacity: 1; transform: scale(1.1); }
}

/* 底部输入区 */
.cs-composer-wrap {
  min-width: 0;
  max-width: 100%;
  padding: 10px 18px calc(14px + env(safe-area-inset-bottom));
  border-top: 1px solid #f1f5f9;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.cs-quick-row {
  min-width: 0;
  max-width: 100%;
  display: flex;
  gap: 6px;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  padding-bottom: 2px;
}
.cs-quick-chip {
  white-space: nowrap;
  padding: 6px 11px;
  border-radius: 999px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #334155;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}
.cs-quick-chip:hover { border-color: #93c5fd; background: #eff6ff; color: #1d4ed8; }
.cs-quick-chip.highlight {
  border-color: #bfdbfe;
  background: #eff6ff;
  color: #1d4ed8;
}

.cs-pending-img {
  font-size: 12px;
  color: #1d4ed8;
  background: #eff6ff;
  padding: 4px 10px;
  border-radius: 7px;
  width: fit-content;
}
.cs-x-btn { border: none; background: transparent; color: #ef4444; font-weight: 700; cursor: pointer; margin-left: 6px; }

.cs-input-box {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 14px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.03);
}
.cs-input-box:focus-within { border-color: #2563eb; box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.08); }
.cs-upload-btn {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: #f8fafc;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 17px;
  flex-shrink: 0;
}
.cs-upload-btn:hover { background: #eff6ff; }
.cs-input {
  flex: 1;
  border: none;
  background: transparent;
  color: #0f172a;
  font-size: 15px;
  outline: none;
  min-width: 0;
}
.cs-send-btn {
  height: 38px;
  padding: 0 18px;
  border-radius: 10px;
  border: none;
  background: #2563eb;
  color: #ffffff;
  font-size: 13.5px;
  font-weight: 600;
  cursor: pointer;
  flex-shrink: 0;
}
.cs-send-btn:hover { background: #1d4ed8; }
.cs-send-btn:disabled { opacity: 0.6; }

/* 右栏：实时订单快照 */
.cs-right-rail {
  min-width: 0;
  background: #fafbfc;
  border-left: 1px solid #e5e7eb;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
}
.cs-alert-banner {
  padding: 11px 12px;
  border-radius: 11px;
  background: #fef2f2;
  border: 1px solid #fecaca;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  cursor: pointer;
}
.cs-alert-title { font-size: 12.5px; font-weight: 700; color: #b91c1c; }
.cs-alert-sub { font-size: 11px; color: #dc2626; margin-top: 2px; }
.cs-alert-go { font-size: 12px; font-weight: 700; color: #b91c1c; white-space: nowrap; }

.cs-order-cards { display: flex; flex-direction: column; gap: 9px; }
.cs-order-mini {
  text-align: left;
  padding: 11px 12px;
  border-radius: 11px;
  border: 1px solid #e5e7eb;
  background: #ffffff;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 4px;
  transition: all 0.15s ease;
}
.cs-order-mini:hover {
  border-color: #93c5fd;
  transform: translateY(-1px);
  box-shadow: 0 3px 10px rgba(37, 99, 235, 0.06);
}
.cs-order-mini-top { display: flex; justify-content: space-between; align-items: center; font-size: 12px; }
.cs-order-mini-top code { color: #1d4ed8; font-weight: 700; }
.cs-order-price { font-weight: 700; color: #0f172a; }
.cs-order-prod { font-size: 12.5px; font-weight: 600; color: #334155; }
.cs-order-addr { font-size: 11px; color: #64748b; line-height: 1.4; }

.cs-st-pill {
  display: inline-block;
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 999px;
}
.cs-st-pill.info { background: #eff6ff; color: #1d4ed8; }
.cs-st-pill.ok { background: #ecfdf5; color: #047857; }
.cs-st-pill.warn { background: #fef3c7; color: #b45309; }

/* 工作台 2 / 3 / 4：全屏居中容器 */
.cs-page-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 22px 24px 40px;
}
.cs-container {
  max-width: 1120px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.cs-two-col {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.cs-panel {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 14px;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.02);
}
.cs-panel-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.cs-panel-head h3 {
  margin: 0 !important;
  padding: 0 !important;
  border: none !important;
  font-size: 15px;
  font-weight: 700;
  color: #0f172a;
}

.cs-empty {
  padding: 22px 16px;
  border-radius: 10px;
  background: #f8fafc;
  color: #64748b;
  font-size: 13px;
  text-align: center;
}
.cs-card-list { display: flex; flex-direction: column; gap: 10px; }
.cs-kb-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 12px;
}
.cs-item-card {
  padding: 14px 15px;
  border-radius: 12px;
  border: 1px solid #e5e7eb;
  background: #ffffff;
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.cs-item-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 6px; font-size: 13.5px; }
.cs-item-desc { font-size: 13px; color: #475569; line-height: 1.6; }
.cs-ai-summary { font-size: 12.5px; color: #1e3a8a; background: #eff6ff; padding: 9px 11px; border-radius: 9px; line-height: 1.55; }
.cs-item-actions { display: flex; gap: 8px; flex-wrap: wrap; }
.cs-kb-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-top: auto;
  padding-top: 6px;
  border-top: 1px solid #f1f5f9;
}

.cs-status { font-size: 11.5px; font-weight: 700; padding: 2px 9px; border-radius: 999px; }
.st-pending { background: #fef3c7; color: #b45309; }
.st-approved { background: #d1fae5; color: #047857; }
.st-rejected { background: #fee2e2; color: #b91c1c; }

.cs-btn-primary {
  padding: 8px 16px;
  border-radius: 9px;
  border: none;
  background: #2563eb;
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.cs-btn-ghost {
  padding: 7px 13px;
  border-radius: 9px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #334155;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}
.cs-btn-ok {
  padding: 6px 12px;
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
  border-radius: 8px;
  border: 1px solid #fecaca;
  background: #fef2f2;
  color: #b91c1c;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}
.sm { padding: 4px 10px; font-size: 12px; }

.cs-table-wrap { overflow-x: auto; }
.cs-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.cs-table th, .cs-table td {
  text-align: left;
  padding: 10px 12px;
  border-bottom: 1px solid #f1f5f9;
  white-space: nowrap;
}
.cs-table th { background: #f8fafc; color: #475569; font-weight: 700; }

.cs-kb-form { display: flex; flex-direction: column; gap: 10px; }
.cs-kb-row { display: flex; gap: 10px; }
.cs-form-input {
  flex: 1;
  padding: 9px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  font-size: 14px;
  outline: none;
}
.cs-form-input:focus { border-color: #2563eb; }
.cs-select {
  padding: 9px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  background: #ffffff;
  font-size: 14px;
}
.cs-textarea {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid #cbd5e1;
  border-radius: 10px;
  font-size: 14px;
  font-family: inherit;
  box-sizing: border-box;
  outline: none;
}
.cs-textarea:focus { border-color: #2563eb; }
.cs-cat-tag { font-size: 11.5px; background: #eff6ff; color: #1d4ed8; padding: 2px 9px; border-radius: 999px; font-weight: 600; }

.cs-kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
}
.cs-kpi {
  padding: 16px 18px;
  border-radius: 14px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  display: flex;
  align-items: center;
  gap: 14px;
}
.cs-kpi-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
}
.cs-kpi-icon.blue { background: #eff6ff; }
.cs-kpi-icon.green { background: #ecfdf5; }
.cs-kpi-icon.amber { background: #fef3c7; }
.cs-kpi-icon.purple { background: #f5f3ff; }
.cs-kpi-num { font-size: 22px; font-weight: 800; color: #0f172a; line-height: 1.2; }
.cs-kpi-label { font-size: 12px; color: #64748b; margin-top: 2px; }

.cs-pii-badge { margin-left: 6px; font-size: 11px; background: #fef3c7; color: #b45309; padding: 1px 7px; border-radius: 6px; font-weight: 700; }
.cs-muted { font-size: 12px; color: #64748b; }

/* 响应式：1360px 以下笔记本桌面端紧凑排布，确保顶部与三栏 100% 完整显示 */
@media (max-width: 1360px) {
  .cs-header {
    padding: 6px 12px;
    gap: 8px;
  }
  .cs-brand-title { font-size: 13px; }
  .cs-nav-pill { padding: 5px 9px; font-size: 12.5px; }
  .cs-tool-btn, .cs-back-btn { padding: 5px 9px; font-size: 12px; }
  .cs-chat-workspace { grid-template-columns: 208px minmax(0, 1fr) 248px; }
}

/* 响应式：1180px 以下隐藏右栏（订单库可在「坐席审批」工作台随时查看） */
@media (max-width: 1180px) {
  .cs-brand-status { display: none; }
  .cs-chat-workspace { grid-template-columns: 206px minmax(0, 1fr); }
  .cs-right-rail { display: none; }
}

/* 响应式：980px 以下顶部导航双行优雅换行，绝不裁切右侧按钮 */
@media (max-width: 980px) {
  .cs-header {
    height: auto;
    flex-wrap: wrap;
    padding: 8px 12px;
    gap: 8px;
  }
  .cs-nav-pills {
    order: 3;
    width: 100%;
    justify-content: space-between;
  }
}

/* 响应式：平板与手机端单栏全屏体验 */
@media (max-width: 860px) {
  .cs-header {
    padding: calc(8px + env(safe-area-inset-top)) 12px 8px;
  }
  .cs-brand-status,
  .cs-doc-link { display: none; }
  .cs-brand-icon { width: 28px; height: 28px; font-size: 14px; border-radius: 8px; }
  .cs-brand-title { font-size: 13px; max-width: 140px; }
  .cs-chat-workspace { grid-template-columns: minmax(0, 1fr); }
  .cs-left-rail { display: none; }
  .cs-mobile-sessbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding: 8px 12px;
    border-bottom: 1px solid #f1f5f9;
    background: #fafbfc;
    min-width: 0;
  }
  .cs-mobile-sess-list { display: flex; gap: 6px; overflow-x: auto; min-width: 0; }
  .cs-sess-pill {
    white-space: nowrap;
    padding: 4px 10px;
    border-radius: 999px;
    border: 1px solid #e2e8f0;
    background: #ffffff;
    color: #475569;
    font-size: 12px;
  }
  .cs-sess-pill.active { border-color: #2563eb; color: #1d4ed8; background: #eff6ff; font-weight: 600; }
  .cs-new-pill {
    white-space: nowrap;
    padding: 4px 10px;
    border-radius: 8px;
    border: 1px dashed #94a3b8;
    background: #ffffff;
    font-size: 12px;
    flex-shrink: 0;
  }
  .cs-messages { padding: 14px 12px; }
  .cs-msg-row { max-width: 94%; }
  .cs-composer-wrap { padding: 8px 12px calc(10px + env(safe-area-inset-bottom)); }
  .cs-input { font-size: 16px; }
  .cs-modal { max-height: 88dvh; overflow-y: auto; }
  .cs-two-col { grid-template-columns: 1fr; }
  .cs-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .cs-kb-row { flex-direction: column; }
  .cs-page-scroll { padding: 14px 12px 28px; }
}
</style>
