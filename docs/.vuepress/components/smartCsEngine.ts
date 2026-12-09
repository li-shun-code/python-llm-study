/**
 * 企业级智能客服系统 v2.0 —— 纯前端 JS/TS 引擎（零后端，1:1 复刻 Python 终章架构）
 * 包含：7 张业务数据表（localStorage 持久化）、混合检索 RAG（BM25+Bigram 热更新）、
 *       PII 隐私脱敏、5 大业务闭环工具、ReAct 循环（支持零 Key 本地引擎 & 真实 OpenAI 兼容 API）
 */

export interface CSOrder {
  order_id: string;
  product: string;
  category: string;
  amount: number;
  status: string;
  shipping_address: string;
  carrier: string | null;
  tracking_no: string | null;
  days_since_signed: number;
}

export interface CSKbDoc {
  doc_id: string;
  title: string;
  category: string;
  content: string;
  updated_at: string;
}

export interface CSMessage {
  id: string;
  session_id: string;
  role: "user" | "assistant";
  content: string;
  image_name?: string;
  sources?: { doc_id: string; title: string; score: number }[];
  trace?: CSTrace;
  feedback?: 0 | 1 | -1;
  created_at: string;
}

export interface CSSession {
  session_id: string;
  title: string;
  updated_at: string;
}

export interface CSHumanTicket {
  ticket_id: string;
  session_id: string;
  reason: string;
  sentiment: string;
  user_message: string;
  ai_summary: string;
  status: "open" | "closed";
  agent_note: string;
  created_at: string;
}

export interface CSRefundApproval {
  approval_id: string;
  order_id: string;
  session_id: string;
  amount: number;
  reason: string;
  status: "pending" | "approved" | "rejected";
  reviewer_note: string;
  created_at: string;
}

export interface CSTrace {
  trace_id: string;
  session_id: string;
  masked_query: string;
  mode: string;
  route: string;
  tools_called: { name: string; args: string; result: string }[];
  kb_hits: string[];
  latency_ms: number;
  pii_masked: boolean;
  created_at: string;
}

export interface CSStore {
  orders: CSOrder[];
  kb_docs: CSKbDoc[];
  sessions: CSSession[];
  messages: CSMessage[];
  human_tickets: CSHumanTicket[];
  refund_approvals: CSRefundApproval[];
  audit_traces: CSTrace[];
}

const STORE_KEY = "py_llm_study_smart_cs_js_v2";
const nowStr = () => new Date().toLocaleString("zh-CN", { hour12: false });

export function createInitialStore(): CSStore {
  const now = nowStr();
  return {
    orders: [
      {
        order_id: "ORD-2026001",
        product: "主动降噪无线耳机 Pro",
        category: "数码耳机",
        amount: 599,
        status: "已发货（到达深圳转运中心）",
        shipping_address: "上海市浦东新区张江路 88 号",
        carrier: "顺丰速运",
        tracking_no: "SF10293847",
        days_since_signed: 0,
      },
      {
        order_id: "ORD-2026002",
        product: "入耳式降噪耳机 Air",
        category: "数码耳机",
        amount: 399,
        status: "已签收",
        shipping_address: "北京市朝阳区望京 SOHO T1",
        carrier: "京东物流",
        tracking_no: "JD88492011",
        days_since_signed: 5,
      },
      {
        order_id: "ORD-2026003",
        product: "机械键盘 87 键",
        category: "数码配件",
        amount: 329,
        status: "待发货（仓库打包中）",
        shipping_address: "广州市天河区体育西路 101 号",
        carrier: null,
        tracking_no: null,
        days_since_signed: 0,
      },
      {
        order_id: "ORD-2026004",
        product: "便携磁吸充电宝 10000mAh",
        category: "数码配件",
        amount: 159,
        status: "已签收",
        shipping_address: "深圳市南山区科技园 18 号",
        carrier: "顺丰速运",
        tracking_no: "SF99887766",
        days_since_signed: 3,
      },
    ],
    kb_docs: [
      {
        doc_id: "KB-001",
        title: "7天无理由退换货与大额审批政策",
        category: "售后政策",
        content:
          "普通数码配件与未激活耳机签收 7 天内支持无理由退货。单笔退款金额 ≤ 200 元系统自动秒批，1~3 个工作日原路退回；超过 200 元的大额退款需触发人工主管审批（HIL）以保障资金安全。",
        updated_at: now,
      },
      {
        doc_id: "KB-002",
        title: "发货时效与修改收货地址规则",
        category: "物流时效",
        content:
          "现货订单 24 小时内发货（顺丰/京东随机）。状态为「待发货」的订单支持自助即时修改收货地址；已经发货或已签收的订单无法直接改址，需转人工联系快递网点拦截。",
        updated_at: now,
      },
      {
        doc_id: "KB-003",
        title: "质保维修与运损理赔说明",
        category: "质保维修",
        content:
          "耳机与键盘整机享受 1 年官方免费质保，充电宝享受 18 个月质保。如收到包裹有外箱破损或外观划痕，上传破损照片核验后可免运费极速补发或全额退款。",
        updated_at: now,
      },
      {
        doc_id: "KB-004",
        title: "电子发票开具与重开指南",
        category: "财务开票",
        content:
          "订单签收后 30 天内可在订单页申请增值税电子普通发票（默认发送至邮箱）。若发票抬头填写错误，支持免费作废重开 1 次。",
        updated_at: now,
      },
    ],
    sessions: [
      { session_id: "sess-default", title: "默认咨询会话", updated_at: now },
    ],
    messages: [
      {
        id: "msg-welcome",
        session_id: "sess-default",
        role: "assistant",
        content:
          "您好！我是运行在您浏览器里的 **企业级智能客服 v2.0（纯 JS 零后端版）**。\n\n您可以直接点击下方快捷场景，亲手体验：\n- 📦 查订单物流（`ORD-2026001` ~ `ORD-2026004`）\n- ✏️ 改收货地址（`ORD-2026003` 待发货可直接改）\n- 💰 大小额退款分流（`ORD-2026004` ¥159 自动秒退；`ORD-2026002` ¥399 触发主管审批，可切到第 2 个 Tab 亲自审批！）\n- 📚 知识库热更新（在第 3 个 Tab 改完规则，回来立刻生效！）",
        created_at: now,
      },
    ],
    human_tickets: [],
    refund_approvals: [],
    audit_traces: [],
  };
}

export function loadStore(): CSStore {
  if (typeof window === "undefined") return createInitialStore();
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.orders) && Array.isArray(parsed.kb_docs)) {
        return parsed;
      }
    }
  } catch {
    // 忽略读取失败
  }
  return createInitialStore();
}

export function saveStore(store: CSStore): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {
    // 忽略配额异常
  }
}

export function resetStore(): CSStore {
  const fresh = createInitialStore();
  saveStore(fresh);
  return fresh;
}

/** PII 隐私脱敏护栏 */
export function maskPII(text: string): { masked: string; changed: boolean } {
  const out = text
    .replace(/(?<!\d)(1[3-9]\d{9})(?!\d)/g, "[手机号已脱敏]")
    .replace(/[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+/g, "[邮箱已脱敏]")
    .replace(/(?<!\d)(\d{17}[\dXx])(?!\d)/g, "[身份证已脱敏]");
  return { masked: out, changed: out !== text };
}

/** 纯 JS 混合检索 RAG（BM25 词频 + 中文 Bigram + 标题加权 Rerank） */
function tokenize(text: string): string[] {
  const low = text.toLowerCase();
  const en = low.match(/[a-z0-9\-_]+/g) || [];
  const cn = low.match(/[\u4e00-\u9fff]/g) || [];
  const bigrams: string[] = [];
  for (let i = 0; i < cn.length - 1; i++) bigrams.push(cn[i] + cn[i + 1]);
  return [...en, ...cn, ...bigrams];
}

export function hybridSearchKB(
  docs: CSKbDoc[],
  query: string,
  topK = 2
): { doc: CSKbDoc; score: number }[] {
  const qTokens = Array.from(new Set(tokenize(query)));
  if (!qTokens.length || !docs.length) return [];

  const results = docs
    .map((doc) => {
      const titleTokens = new Set(tokenize(doc.title + " " + doc.category));
      const bodyTokens = new Set(tokenize(doc.content));
      let hitWeight = 0;
      let totalWeight = 0;
      for (const tk of qTokens) {
        const w = tk.length >= 2 ? 2.2 : 0.6;
        totalWeight += w;
        if (titleTokens.has(tk)) hitWeight += w * 1.45;
        else if (bodyTokens.has(tk)) hitWeight += w;
      }
      const score = Math.min(0.99, Number((hitWeight / Math.max(totalWeight, 1)).toFixed(3)));
      return { doc, score };
    })
    .filter((item) => item.score >= 0.2)
    .sort((a, b) => b.score - a.score);

  return results.slice(0, topK);
}

/** 5 大业务闭环工具定义（供真实 LLM Function Calling 使用） */
export const CS_OPENAI_TOOLS = [
  {
    type: "function",
    function: {
      name: "query_order",
      description: "根据订单号（如 ORD-2026001）查询商品、金额、物流状态和收货地址",
      parameters: {
        type: "object",
        properties: { order_id: { type: "string", description: "订单号，例如 ORD-2026001" } },
        required: ["order_id"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_shipping_address",
      description: "修改订单收货地址（仅待发货状态允许直接修改）",
      parameters: {
        type: "object",
        properties: {
          order_id: { type: "string" },
          new_address: { type: "string" },
        },
        required: ["order_id", "new_address"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "apply_refund",
      description: "为订单申请退款（<=200元自动秒批，>200元触发主管人工审批）",
      parameters: {
        type: "object",
        properties: {
          order_id: { type: "string" },
          reason: { type: "string" },
        },
        required: ["order_id", "reason"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_knowledge_base",
      description: "检索企业售后政策、发货规则、质保与发票知识库",
      parameters: {
        type: "object",
        properties: { query: { type: "string" } },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "escalate_to_human",
      description: "当用户要求转人工、情绪激动或遇到无法自动处理的问题时，创建人工坐席工单",
      parameters: {
        type: "object",
        properties: {
          reason: { type: "string" },
          sentiment: { type: "string", description: "平静 / 焦急 / 不满" },
        },
        required: ["reason"],
      },
    },
  },
];

/** 5 大业务闭环工具真实执行器（直接读写浏览器 Store） */
export function executeCSTool(
  store: CSStore,
  sessionId: string,
  userMessage: string,
  name: string,
  args: Record<string, any>
): Record<string, any> {
  const now = nowStr();

  if (name === "query_order") {
    const oid = String(args.order_id || "").toUpperCase();
    const order = store.orders.find((o) => o.order_id === oid);
    if (!order) return { ok: false, error: `未找到订单 ${oid}，可用示例单号：ORD-2026001 ~ ORD-2026004` };
    return { ok: true, order };
  }

  if (name === "update_shipping_address") {
    const oid = String(args.order_id || "").toUpperCase();
    const newAddr = String(args.new_address || "").trim();
    const order = store.orders.find((o) => o.order_id === oid);
    if (!order) return { ok: false, error: `未找到订单 ${oid}` };
    if (!order.status.includes("待发货")) {
      return {
        ok: false,
        error: `订单 ${oid} 当前状态为「${order.status}」，已出库无法自助改址，建议转人工联系快递拦截。`,
      };
    }
    const oldAddr = order.shipping_address;
    order.shipping_address = newAddr || oldAddr;
    saveStore(store);
    return { ok: true, order_id: oid, old_address: oldAddr, new_address: order.shipping_address };
  }

  if (name === "apply_refund") {
    const oid = String(args.order_id || "").toUpperCase();
    const reason = String(args.reason || "买家申请退货退款");
    const order = store.orders.find((o) => o.order_id === oid);
    if (!order) return { ok: false, error: `未找到订单 ${oid}` };
    if (order.status.includes("已退款")) {
      return { ok: false, error: `订单 ${oid} 已完成退款，请勿重复申请。` };
    }
    if (order.amount <= 200) {
      order.status = "已退款（小额自动秒批）";
      saveStore(store);
      return {
        ok: true,
        mode: "auto_approved",
        order_id: oid,
        amount: order.amount,
        message: `金额 ¥${order.amount} ≤ ¥200 红线，已自动秒批退款，预计 1~3 个工作日原路到账。`,
      };
    }
    // 超过 ¥200 -> 触发 Harness HIL 人工主管审批
    const approvalId = `APV-${Date.now().toString().slice(-4)}`;
    order.status = "退款审核中（待主管审批）";
    store.refund_approvals.unshift({
      approval_id: approvalId,
      order_id: oid,
      session_id: sessionId,
      amount: order.amount,
      reason,
      status: "pending",
      reviewer_note: "",
      created_at: now,
    });
    saveStore(store);
    return {
      ok: true,
      mode: "pending_approval",
      approval_id: approvalId,
      order_id: oid,
      amount: order.amount,
      message: `金额 ¥${order.amount} 超过自动退款上限（¥200），已生成主管审批单 ${approvalId}，请切到「人工坐席与审批台」亲自审批！`,
    };
  }

  if (name === "search_knowledge_base") {
    const q = String(args.query || userMessage);
    const hits = hybridSearchKB(store.kb_docs, q, 2);
    if (!hits.length) return { ok: true, hits: [], message: "知识库未命中相关条目" };
    return {
      ok: true,
      hits: hits.map((h) => ({
        doc_id: h.doc.doc_id,
        title: h.doc.title,
        score: h.score,
        content: h.doc.content,
      })),
    };
  }

  if (name === "escalate_to_human") {
    const ticketId = `TK-${Date.now().toString().slice(-4)}`;
    const reason = String(args.reason || "用户主动要求转人工");
    const sentiment = String(args.sentiment || "焦急");
    const recent = store.messages
      .filter((m) => m.session_id === sessionId)
      .slice(-4)
      .map((m) => `${m.role === "user" ? "买家" : "AI"}：${m.content.slice(0, 45)}`)
      .join(" | ");
    store.human_tickets.unshift({
      ticket_id: ticketId,
      session_id: sessionId,
      reason,
      sentiment,
      user_message: userMessage,
      ai_summary: `【AI 交接摘要】诉求：${reason}；情绪：${sentiment}；近期上下文：${recent || userMessage}`,
      status: "open",
      agent_note: "",
      created_at: now,
    });
    saveStore(store);
    return { ok: true, ticket_id: ticketId, message: `已创建人工工单 ${ticketId} 并附上 AI 交接摘要` };
  }

  return { ok: false, error: `未知工具: ${name}` };
}

export interface ApiSettings {
  baseUrl: string;
  model: string;
  apiKey: string;
  temperature: number;
}

/** 统一主引擎：自动选择「真实浏览器直连 LLM」或「零 Key 本地 ReAct 闭环引擎」 */
export async function runSmartCSAgent(
  store: CSStore,
  sessionId: string,
  rawInput: string,
  imageName: string | undefined,
  imageB64: string | undefined,
  apiCfg: ApiSettings,
  onStreamChunk: (partial: string) => void
): Promise<{
  reply: string;
  sources: { doc_id: string; title: string; score: number }[];
  trace: CSTrace;
}> {
  const t0 = performance.now();
  const { masked, changed: piiMasked } = maskPII(rawInput);
  const toolsCalled: { name: string; args: string; result: string }[] = [];
  const kbHits = hybridSearchKB(store.kb_docs, masked, 2);
  const sources = kbHits.map((h) => ({ doc_id: h.doc.doc_id, title: h.doc.title, score: h.score }));

  let reply = "";
  let route = "知识库问答";
  const mode = apiCfg.apiKey.trim() ? `直连 ${apiCfg.model}` : "零Key本地引擎";

  if (apiCfg.apiKey.trim()) {
    try {
      const res = await runRealReActLoop(
        store,
        sessionId,
        masked,
        imageB64,
        kbHits,
        apiCfg,
        toolsCalled,
        onStreamChunk
      );
      reply = res.reply;
      route = toolsCalled.length ? `ReAct 工具(${toolsCalled.map((t) => t.name).join("+")})` : "大模型直答";
    } catch (err: any) {
      reply = `⚠️ 浏览器直连 API 失败（${err?.message || err}），已提示排查：请检查 Key / Base URL，或在右上角「⚙️ 模型」切回「零Key本地引擎」。`;
      onStreamChunk(reply);
    }
  } else {
    const localRes = runLocalReActEngine(store, sessionId, masked, imageName, kbHits, toolsCalled);
    reply = localRes.reply;
    route = localRes.route;
    // 模拟平滑流式打字机
    for (let i = 0; i < reply.length; i += 8) {
      onStreamChunk(reply.slice(0, i + 8));
      await new Promise((r) => setTimeout(r, 14));
    }
    onStreamChunk(reply);
  }

  const trace: CSTrace = {
    trace_id: `TR-${Date.now().toString().slice(-5)}`,
    session_id: sessionId,
    masked_query: masked,
    mode,
    route,
    tools_called: toolsCalled,
    kb_hits: kbHits.map((h) => `${h.doc.title}(${h.score})`),
    latency_ms: Math.max(12, Math.round(performance.now() - t0)),
    pii_masked: piiMasked,
    created_at: nowStr(),
  };

  store.audit_traces.unshift(trace);
  if (store.audit_traces.length > 50) store.audit_traces.length = 50;
  saveStore(store);

  return { reply, sources, trace };
}

/** 零 Key 本地 ReAct 引擎（完整执行 5 大真实工具 + 热更新 RAG） */
function runLocalReActEngine(
  store: CSStore,
  sessionId: string,
  masked: string,
  imageName: string | undefined,
  kbHits: { doc: CSKbDoc; score: number }[],
  toolsCalled: { name: string; args: string; result: string }[]
): { reply: string; route: string } {
  const oidMatch = masked.match(/ORD-\d+/i);
  const oid = oidMatch ? oidMatch[0].toUpperCase() : "";

  // 1. 多模态破损图核验场景
  if (imageName) {
    const hit = kbHits[0];
    const reply =
      `📷 已收到您上传的图片 \`${imageName}\`。\n\n` +
      `根据质保与运损理赔规则${hit ? `（参考《${hit.doc.title}》）` : ""}：如果商品外箱或外观存在运输破损，我们支持**免运费极速补发或全额退款**。\n\n` +
      `👉 请告诉我您的订单号（例如 \`ORD-2026004\` 或 \`ORD-2026002\`），我立刻帮您发起售后处理！（配置支持视觉的模型 Key 后可开启真实图像识别）`;
    return { reply, route: "多模态售后核验" };
  }

  // 2. 转人工 / 投诉情绪检测
  if (/人工|投诉|太慢|骗子|找主管|气死/.test(masked)) {
    const res = executeCSTool(store, sessionId, masked, "escalate_to_human", {
      reason: masked.slice(0, 40),
      sentiment: /投诉|气死|骗子/.test(masked) ? "不满" : "焦急",
    });
    toolsCalled.push({ name: "escalate_to_human", args: JSON.stringify({ reason: masked.slice(0, 24) }), result: res.message });
    return {
      reply: `非常抱歉给您带来不便！我已立刻为您创建人工专属工单 **${res.ticket_id}**，并附上了完整的 AI 交接摘要。\n\n👉 您可以切到上方 **「人工坐席与审批台」** Tab，亲自扮演客服主管查看这条工单并处理结单！`,
      route: "人工转接闭环",
    };
  }

  // 3. 修改收货地址
  if (/改址|改.*地址|修改.*地址|换.*地址/.test(masked)) {
    const targetOid = oid || "ORD-2026003";
    const addrMatch = masked.match(/(?:改成|改为|换到|修改为|地址[:：]?)\s*([^\n，。！？]+)/);
    const newAddr = addrMatch ? addrMatch[1].trim() : "杭州市西湖区文三路 99 号";
    const res = executeCSTool(store, sessionId, masked, "update_shipping_address", {
      order_id: targetOid,
      new_address: newAddr,
    });
    toolsCalled.push({
      name: "update_shipping_address",
      args: JSON.stringify({ order_id: targetOid, new_address: newAddr }),
      result: res.ok ? `新地址：${res.new_address}` : res.error,
    });
    if (res.ok) {
      return {
        reply: `✅ 已成功修改订单 **${res.order_id}** 的收货地址：\n- **原地址**：${res.old_address}\n- **新地址**：**${res.new_address}**\n\n👉 切到「人工坐席与审批台」底部的实时订单表，可以看到数据库已同步更新！`,
        route: "工具闭环 · 改址",
      };
    }
    return { reply: `⚠️ 无法自动改址：${res.error}`, route: "工具拦截 · 改址" };
  }

  // 4. 申请退款（大小额自动分流 + HIL 主管审批）
  if (/退款|退货|退钱/.test(masked)) {
    if (!oid) {
      return {
        reply:
          "好的，我可以帮您核验并办理退款！请提供您的订单号：\n- 试一试小额自动秒退：输入 `订单 ORD-2026004 申请退款`\n- 试一试大额人工审批：输入 `订单 ORD-2026002 申请退款`",
        route: "反问补齐参数",
      };
    }
    const qRes = executeCSTool(store, sessionId, masked, "query_order", { order_id: oid });
    toolsCalled.push({ name: "query_order", args: JSON.stringify({ order_id: oid }), result: qRes.ok ? `${qRes.order.product} ¥${qRes.order.amount}` : qRes.error });
    if (!qRes.ok) return { reply: `⚠️ ${qRes.error}`, route: "查单失败" };

    const rRes = executeCSTool(store, sessionId, masked, "apply_refund", { order_id: oid, reason: masked });
    toolsCalled.push({ name: "apply_refund", args: JSON.stringify({ order_id: oid }), result: rRes.message || rRes.error });
    if (!rRes.ok) return { reply: `⚠️ ${rRes.error}`, route: "退款拦截" };

    if (rRes.mode === "auto_approved") {
      return {
        reply: `✅ **小额退款已自动秒批**！\n- **订单**：${oid}（${qRes.order.product}）\n- **退款金额**：¥${rRes.amount}（≤ ¥200 自动审批线）\n- **进度**：已原路发起退款，预计 1~3 个工作日到账。`,
        route: "ReAct · 小额秒退",
      };
    }
    return {
      reply: `🛡️ **大额退款已触发人工主管审批（HIL）**！\n- **订单**：${oid}（${qRes.order.product}）\n- **退款金额**：**¥${rRes.amount}**（超过 ¥200 自动审批红线）\n- **审批单号**：**${rRes.approval_id}**\n\n👉 请点击上方 **「人工坐席与审批台」** Tab，亲自点「✅ 同意退款」或「❌ 驳回」体验 Human-in-the-Loop 闭环！`,
      route: "ReAct · 大额 HIL 审批",
    };
  }

  // 5. 查订单物流
  if (oid || /查.*订单|物流|快递|到哪了/.test(masked)) {
    const targetOid = oid || "ORD-2026001";
    const res = executeCSTool(store, sessionId, masked, "query_order", { order_id: targetOid });
    toolsCalled.push({ name: "query_order", args: JSON.stringify({ order_id: targetOid }), result: res.ok ? res.order.status : res.error });
    if (!res.ok) return { reply: `⚠️ ${res.error}`, route: "查单失败" };
    const o: CSOrder = res.order;
    return {
      reply:
        `📦 已为您查到订单 **${o.order_id}** 的实时状态：\n` +
        `- **商品**：${o.product}（¥${o.amount}）\n` +
        `- **当前状态**：${o.status}\n` +
        `- **物流信息**：${o.carrier ? `${o.carrier} ${o.tracking_no}` : "暂未出库"}\n` +
        `- **收货地址**：${o.shipping_address}`,
      route: "工具闭环 · 查订单",
    };
  }

  // 6. 混合检索 RAG 回答（支持知识库 Tab 热更新后立刻生效！）
  if (kbHits.length > 0) {
    const top = kbHits[0];
    toolsCalled.push({
      name: "search_knowledge_base",
      args: JSON.stringify({ query: masked.slice(0, 24) }),
      result: `命中《${top.doc.title}》(score=${top.score})`,
    });
    return {
      reply:
        `根据最新知识库 **《${top.doc.title}》** 为您解答：\n\n${top.doc.content}\n\n` +
        `💡 *小实验*：你可以去上方 **「知识库在线管理」** 修改这条规则（比如把退货天数改成 15 天），再回来问同样的问题，结果会立刻热更新！`,
      route: "混合 RAG 检索",
    };
  }

  return {
    reply:
      "抱歉，当前知识库中暂未查到相关条款（已触发防幻觉拒答保护）。\n\n您可以试着：\n1. 查询订单（如 `帮我查下 ORD-2026001`）\n2. 体验改址或退款（如 `ORD-2026002 申请退款`）\n3. 直接说「转人工」生成坐席工单，或在右上角配置真实大模型 API Key 自由对话！",
    route: "防幻觉拒答兜底",
  };
}

/** 真实浏览器直连 LLM + ReAct Function Calling 循环（max_steps=4） */
async function runRealReActLoop(
  store: CSStore,
  sessionId: string,
  masked: string,
  imageB64: string | undefined,
  kbHits: { doc: CSKbDoc; score: number }[],
  apiCfg: ApiSettings,
  toolsCalled: { name: string; args: string; result: string }[],
  onStreamChunk: (partial: string) => void
): Promise<{ reply: string }> {
  const endpoint = apiCfg.baseUrl.replace(/\/+$/, "") + "/chat/completions";
  const kbCtx = kbHits.length
    ? "\n\n【当前命中知识库参考】\n" + kbHits.map((h, i) => `[资料${i + 1}] 《${h.doc.title}》：${h.doc.content}`).join("\n")
    : "";

  const history = store.messages
    .filter((m) => m.session_id === sessionId)
    .slice(-8)
    .map((m) => ({ role: m.role, content: m.content }));

  const userContent: any = imageB64
    ? [
        { type: "text", text: masked },
        { type: "image_url", image_url: { url: `data:image/jpeg;base64,${imageB64}` } },
      ]
    : masked;

  const reqMessages: any[] = [
    {
      role: "system",
      content:
        "你是专业的企业级电商智能客服。查订单、改地址、申请退款、查政策、转人工时必须优先调用工具核实真实数据，严禁编造。语气简洁友善。" + kbCtx,
    },
    ...history,
    { role: "user", content: userContent },
  ];

  // ReAct 循环（最多 4 步防死循环）
  for (let step = 0; step < 4; step++) {
    const resp = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiCfg.apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: apiCfg.model,
        messages: reqMessages,
        tools: imageB64 ? undefined : CS_OPENAI_TOOLS,
        tool_choice: imageB64 ? undefined : "auto",
        temperature: apiCfg.temperature,
      }),
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const json = await resp.json();
    const msg = json.choices?.[0]?.message;
    if (!msg) break;

    if (msg.tool_calls && msg.tool_calls.length > 0) {
      reqMessages.push(msg);
      for (const tc of msg.tool_calls) {
        const fnName = tc.function?.name;
        const parsedArgs = JSON.parse(tc.function?.arguments || "{}");
        const toolRes = executeCSTool(store, sessionId, masked, fnName, parsedArgs);
        toolsCalled.push({
          name: fnName,
          args: JSON.stringify(parsedArgs),
          result: JSON.stringify(toolRes).slice(0, 120),
        });
        reqMessages.push({
          role: "tool",
          tool_call_id: tc.id,
          content: JSON.stringify(toolRes),
        });
      }
      continue;
    }

    const finalReply = msg.content || "（模型未返回内容）";
    onStreamChunk(finalReply);
    return { reply: finalReply };
  }

  const fallback = "已达到最大思考步数，为防死循环已自动停止，建议转人工坐席跟进。";
  onStreamChunk(fallback);
  return { reply: fallback };
}
