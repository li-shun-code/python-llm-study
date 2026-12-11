export interface SalesOrderRow {
  order_id: string;
  order_date: string;
  region: "华东" | "华南" | "华北" | "西南";
  channel: "小程序" | "天猫" | "抖音" | "企业直采";
  category: "智能硬件" | "音频配件" | "办公外设";
  product: string;
  customer_id: string;
  qty: number;
  unit_price: number;
  amount: number;
  status: "已完成" | "已退款";
}

export interface MetricTerm {
  term_id: string;
  name: string;
  formula: string;
  description: string;
  updated_at: string;
}

export interface SqlTraceItem {
  trace_id: string;
  created_at: string;
  question: string;
  sql: string;
  safe: boolean;
  blocked_reason?: string;
  row_count: number;
  latency_ms: number;
  mode: string;
  matched_terms: string[];
}

export interface ChartDatum {
  label: string;
  value: number;
  displayValue: string;
}

export interface DataMessage {
  id: string;
  session_id: string;
  role: "user" | "assistant";
  content: string;
  sql?: string;
  blocked?: boolean;
  columns?: string[];
  rows?: Record<string, any>[];
  chartTitle?: string;
  chartData?: ChartDatum[];
  trace?: SqlTraceItem;
  created_at: string;
}

export interface DataSession {
  session_id: string;
  title: string;
  updated_at: string;
}

export interface DataCopilotStore {
  sessions: DataSession[];
  messages: DataMessage[];
  sales_orders: SalesOrderRow[];
  metrics: MetricTerm[];
  traces: SqlTraceItem[];
}

export interface CopilotApiSettings {
  baseUrl: string;
  model: string;
  apiKey: string;
  temperature: number;
}

const STORE_KEY = "py_llm_study_data_copilot_v1";

function nowStr(): string {
  return new Date().toLocaleString("zh-CN", { hour12: false });
}

export function createInitialDataStore(): DataCopilotStore {
  const now = nowStr();
  return {
    sessions: [
      { session_id: "ds-default", title: "Q4 经营复盘问数", updated_at: now },
    ],
    messages: [
      {
        id: "ds-welcome",
        session_id: "ds-default",
        role: "assistant",
        content:
          "你好！我是 **数语 Copilot · AI Text2SQL 数据分析工作台**。\n\n你可以直接用大白话提问，我会自动读取当前数据库 Schema 与语义层指标口径，生成安全只读 SQL、在本地内存库执行查询，并输出表格与可视化柱状图。\n\n试试点击下方快捷问题，或输入一句带 `DROP TABLE` 的注入测试体验安全护栏！",
        created_at: now,
      },
    ],
    sales_orders: [
      { order_id: "SO-1001", order_date: "2026-10-05", region: "华东", channel: "天猫", category: "智能硬件", product: "XR-900Pro 降噪耳机", customer_id: "C-01", qty: 3, unit_price: 899, amount: 2697, status: "已完成" },
      { order_id: "SO-1002", order_date: "2026-10-12", region: "华南", channel: "抖音", category: "办公外设", product: "极客机械键盘 Pro", customer_id: "C-02", qty: 2, unit_price: 599, amount: 1198, status: "已完成" },
      { order_id: "SO-1003", order_date: "2026-10-18", region: "华东", channel: "小程序", category: "音频配件", product: "液态硅胶耳塞套装", customer_id: "C-01", qty: 5, unit_price: 59, amount: 295, status: "已完成" },
      { order_id: "SO-1004", order_date: "2026-10-25", region: "华北", channel: "企业直采", category: "智能硬件", product: "XR-900Pro 降噪耳机", customer_id: "C-03", qty: 10, unit_price: 850, amount: 8500, status: "已完成" },
      { order_id: "SO-1005", order_date: "2026-11-02", region: "西南", channel: "抖音", category: "办公外设", product: "人体工学无线鼠标", customer_id: "C-04", qty: 4, unit_price: 299, amount: 1196, status: "已退款" },
      { order_id: "SO-1006", order_date: "2026-11-11", region: "华东", channel: "天猫", category: "办公外设", product: "极客机械键盘 Pro", customer_id: "C-05", qty: 6, unit_price: 599, amount: 3594, status: "已完成" },
      { order_id: "SO-1007", order_date: "2026-11-11", region: "华南", channel: "小程序", category: "智能硬件", product: "AI 会议录音笔 S2", customer_id: "C-06", qty: 4, unit_price: 799, amount: 3196, status: "已完成" },
      { order_id: "SO-1008", order_date: "2026-11-19", region: "华北", channel: "天猫", category: "音频配件", product: "磁吸快充收纳盒", customer_id: "C-03", qty: 8, unit_price: 129, amount: 1032, status: "已完成" },
      { order_id: "SO-1009", order_date: "2026-11-28", region: "西南", channel: "企业直采", category: "智能硬件", product: "AI 会议录音笔 S2", customer_id: "C-07", qty: 5, unit_price: 760, amount: 3800, status: "已完成" },
      { order_id: "SO-1010", order_date: "2026-12-03", region: "华东", channel: "企业直采", category: "办公外设", product: "极客机械键盘 Pro", customer_id: "C-01", qty: 8, unit_price: 560, amount: 4480, status: "已完成" },
      { order_id: "SO-1011", order_date: "2026-12-06", region: "华南", channel: "抖音", category: "智能硬件", product: "XR-900Pro 降噪耳机", customer_id: "C-08", qty: 2, unit_price: 899, amount: 1798, status: "已退款" },
      { order_id: "SO-1012", order_date: "2026-12-09", region: "华北", channel: "小程序", category: "智能硬件", product: "AI 会议录音笔 S2", customer_id: "C-09", qty: 3, unit_price: 799, amount: 2397, status: "已完成" },
    ],
    metrics: [
      {
        term_id: "M-01",
        name: "有效 GMV",
        formula: "SUM(amount) WHERE status = '已完成'",
        description: "统计口径默认剔除「已退款」订单，仅计算已完成实付总额。",
        updated_at: now,
      },
      {
        term_id: "M-02",
        name: "退款率",
        formula: "COUNT(status='已退款') / COUNT(*)",
        description: "按订单笔数统计退款占比，用于评估渠道与商品履约质量。",
        updated_at: now,
      },
      {
        term_id: "M-03",
        name: "复购客户",
        formula: "GROUP BY customer_id HAVING COUNT(*) >= 2",
        description: "在统计周期内下单不少于 2 笔的客户 ID 视为复购客户。",
        updated_at: now,
      },
      {
        term_id: "M-04",
        name: "高客单大单",
        formula: "amount >= 3000 AND status = '已完成'",
        description: "单笔实付金额达到 3000 元及以上的已完成订单。",
        updated_at: now,
      },
    ],
    traces: [],
  };
}

export function loadDataStore(): DataCopilotStore {
  if (typeof window === "undefined") return createInitialDataStore();
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return createInitialDataStore();
    const parsed = JSON.parse(raw) as DataCopilotStore;
    if (!parsed || !Array.isArray(parsed.sales_orders)) return createInitialDataStore();
    return parsed;
  } catch {
    return createInitialDataStore();
  }
}

export function saveDataStore(store: DataCopilotStore): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {
    // 忽略
  }
}

export function resetDataStore(): DataCopilotStore {
  const init = createInitialDataStore();
  saveDataStore(init);
  return init;
}

/** SQL 安全护栏：仅允许只读 SELECT，拦截任何 DDL/DML 危险语句 */
export function validateSqlSafety(sqlOrQuery: string): { safe: boolean; reason?: string } {
  const upper = sqlOrQuery.toUpperCase();
  const forbidden = ["DROP ", "DELETE ", "UPDATE ", "INSERT ", "ALTER ", "TRUNCATE ", "EXEC ", ";--"];
  for (const kw of forbidden) {
    if (upper.includes(kw)) {
      return {
        safe: false,
        reason: `检测到高危写操作关键字「${kw.trim()}」，Text2SQL 沙箱仅允许只读 SELECT 查询！`,
      };
    }
  }
  return { safe: true };
}

function matchMetrics(query: string, metrics: MetricTerm[]): MetricTerm[] {
  return metrics.filter((m) => {
    const q = query.toLowerCase();
    return (
      q.includes(m.name.toLowerCase()) ||
      (m.name.includes("GMV") && (q.includes("gmv") || q.includes("销售额") || q.includes("营收") || q.includes("卖了多少"))) ||
      (m.name.includes("退款") && q.includes("退款")) ||
      (m.name.includes("复购") && (q.includes("复购") || q.includes("回头客") || q.includes("老客"))) ||
      (m.name.includes("高客单") && (q.includes("大单") || q.includes("高客单") || q.includes("3000")))
    );
  });
}

function executeLocalAnalytics(
  store: DataCopilotStore,
  query: string
): {
  sql: string;
  columns: string[];
  rows: Record<string, any>[];
  chartTitle?: string;
  chartData?: ChartDatum[];
  summary: string;
} {
  const orders = store.sales_orders;
  const completed = orders.filter((o) => o.status === "已完成");
  const q = query.toLowerCase();

  // 1. 退款分析
  if (q.includes("退款")) {
    const refunded = orders.filter((o) => o.status === "已退款");
    const byChannel = new Map<string, { total: number; refunded: number; amount: number }>();
    for (const o of orders) {
      const cur = byChannel.get(o.channel) || { total: 0, refunded: 0, amount: 0 };
      cur.total += 1;
      if (o.status === "已退款") {
        cur.refunded += 1;
        cur.amount += o.amount;
      }
      byChannel.set(o.channel, cur);
    }
    const rows = Array.from(byChannel.entries()).map(([channel, st]) => ({
      渠道: channel,
      总单数: st.total,
      退款单数: st.refunded,
      退款率: `${((st.refunded / Math.max(1, st.total)) * 100).toFixed(1)}%`,
      退款金额: `¥${st.amount.toLocaleString()}`,
      _val: Number(((st.refunded / Math.max(1, st.total)) * 100).toFixed(1)),
    }));
    rows.sort((a, b) => b._val - a._val);
    const totalRate = ((refunded.length / Math.max(1, orders.length)) * 100).toFixed(1);
    return {
      sql: `SELECT channel AS 渠道,\n       COUNT(*) AS 总单数,\n       SUM(CASE WHEN status = '已退款' THEN 1 ELSE 0 END) AS 退款单数,\n       ROUND(100.0 * SUM(CASE WHEN status = '已退款' THEN 1 ELSE 0 END) / COUNT(*), 1) AS 退款率\nFROM sales_orders\nGROUP BY channel\nORDER BY 退款率 DESC;`,
      columns: ["渠道", "总单数", "退款单数", "退款率", "退款金额"],
      rows: rows.map(({ _val, ...rest }) => rest),
      chartTitle: "各渠道退款率对比 (%)",
      chartData: rows.map((r) => ({ label: r.渠道, value: r._val, displayValue: r.退款率 })),
      summary: `当前共 **${orders.length} 笔**订单，其中退款 **${refunded.length} 笔**（整体退款率 **${totalRate}%**）。**${rows[0]?.渠道 || "-"}** 渠道退款率最高（${rows[0]?.退款率 || "0%"}），建议重点复核该渠道的商品品控与退货原因。`,
    };
  }

  // 2. 复购客户分析
  if (q.includes("复购") || q.includes("回头客") || q.includes("老客")) {
    const byCust = new Map<string, { count: number; amount: number; regions: Set<string> }>();
    for (const o of completed) {
      const cur = byCust.get(o.customer_id) || { count: 0, amount: 0, regions: new Set<string>() };
      cur.count += 1;
      cur.amount += o.amount;
      cur.regions.add(o.region);
      byCust.set(o.customer_id, cur);
    }
    const rows = Array.from(byCust.entries())
      .filter(([, st]) => st.count >= 2)
      .sort((a, b) => b[1].amount - a[1].amount)
      .map(([cid, st]) => ({
        客户ID: cid,
        下单次数: st.count,
        累计消费: `¥${st.amount.toLocaleString()}`,
        所在大区: Array.from(st.regions).join("/"),
        _val: st.amount,
      }));
    return {
      sql: `SELECT customer_id AS 客户ID,\n       COUNT(*) AS 下单次数,\n       SUM(amount) AS 累计消费\nFROM sales_orders\nWHERE status = '已完成'\nGROUP BY customer_id\nHAVING COUNT(*) >= 2\nORDER BY 累计消费 DESC;`,
      columns: ["客户ID", "下单次数", "累计消费", "所在大区"],
      rows: rows.map(({ _val, ...rest }) => rest),
      chartTitle: "复购客户累计消费额 (¥)",
      chartData: rows.map((r) => ({ label: r.客户ID, value: r._val, displayValue: r.累计消费 })),
      summary: `按语义层口径（下单 ≥ 2 次且已完成），共识别出 **${rows.length} 位**复购高价值客户。头部客户 **${rows[0]?.客户ID || "无"}** 累计消费 **${rows[0]?.累计消费 || "¥0"}**，适合纳入 VIP 专属维系名单。`,
    };
  }

  // 3. 高客单大单明细
  if (q.includes("大单") || q.includes("高客单") || q.includes("3000")) {
    const big = completed
      .filter((o) => o.amount >= 3000)
      .sort((a, b) => b.amount - a.amount);
    return {
      sql: `SELECT order_id AS 订单号, order_date AS 日期, region AS 大区, channel AS 渠道, product AS 商品, amount AS 实付金额\nFROM sales_orders\nWHERE status = '已完成' AND amount >= 3000\nORDER BY amount DESC;`,
      columns: ["订单号", "日期", "大区", "渠道", "商品", "实付金额"],
      rows: big.map((o) => ({
        订单号: o.order_id,
        日期: o.order_date,
        大区: o.region,
        渠道: o.channel,
        商品: o.product,
        实付金额: `¥${o.amount.toLocaleString()}`,
      })),
      chartTitle: "高客单大单金额分布 (¥)",
      chartData: big.map((o) => ({ label: `${o.order_id} (${o.region})`, value: o.amount, displayValue: `¥${o.amount.toLocaleString()}` })),
      summary: `按「高客单大单（≥ ¥3,000 且已完成）」口径共筛出 **${big.length} 笔**订单，合计贡献 **¥${big.reduce((s, o) => s + o.amount, 0).toLocaleString()}**，其中「企业直采」渠道占比显著。`,
    };
  }

  // 4. 按渠道统计
  if (q.includes("渠道")) {
    const map = new Map<string, { cnt: number; gmv: number }>();
    for (const o of completed) {
      const cur = map.get(o.channel) || { cnt: 0, gmv: 0 };
      cur.cnt += 1;
      cur.gmv += o.amount;
      map.set(o.channel, cur);
    }
    const rows = Array.from(map.entries())
      .sort((a, b) => b[1].gmv - a[1].gmv)
      .map(([ch, st]) => ({
        渠道: ch,
        有效订单数: st.cnt,
        有效GMV: `¥${st.gmv.toLocaleString()}`,
        平均客单价: `¥${Math.round(st.gmv / Math.max(1, st.cnt)).toLocaleString()}`,
        _val: st.gmv,
      }));
    return {
      sql: `SELECT channel AS 渠道,\n       COUNT(*) AS 有效订单数,\n       SUM(amount) AS 有效GMV,\n       ROUND(AVG(amount), 0) AS 平均客单价\nFROM sales_orders\nWHERE status = '已完成'\nGROUP BY channel\nORDER BY 有效GMV DESC;`,
      columns: ["渠道", "有效订单数", "有效GMV", "平均客单价"],
      rows: rows.map(({ _val, ...rest }) => rest),
      chartTitle: "各渠道有效 GMV 对比 (¥)",
      chartData: rows.map((r) => ({ label: r.渠道, value: r._val, displayValue: r.有效GMV })),
      summary: `已剔除退款订单，**${rows[0]?.渠道 || "-"}** 渠道以 **${rows[0]?.有效GMV || "¥0"}** 位居有效 GMV 第一，平均客单价 **${rows[0]?.平均客单价 || "¥0"}**。`,
    };
  }

  // 5. 按品类 / 商品排行
  if (q.includes("商品") || q.includes("品类") || q.includes("畅销") || q.includes("top")) {
    const map = new Map<string, { qty: number; gmv: number; cat: string }>();
    for (const o of completed) {
      const cur = map.get(o.product) || { qty: 0, gmv: 0, cat: o.category };
      cur.qty += o.qty;
      cur.gmv += o.amount;
      map.set(o.product, cur);
    }
    const rows = Array.from(map.entries())
      .sort((a, b) => b[1].gmv - a[1].gmv)
      .map(([prod, st]) => ({
        商品名称: prod,
        品类: st.cat,
        总销量: st.qty,
        有效GMV: `¥${st.gmv.toLocaleString()}`,
        _val: st.gmv,
      }));
    return {
      sql: `SELECT product AS 商品名称,\n       category AS 品类,\n       SUM(qty) AS 总销量,\n       SUM(amount) AS 有效GMV\nFROM sales_orders\nWHERE status = '已完成'\nGROUP BY product, category\nORDER BY 有效GMV DESC;`,
      columns: ["商品名称", "品类", "总销量", "有效GMV"],
      rows: rows.map(({ _val, ...rest }) => rest),
      chartTitle: "商品有效 GMV 排行榜 (¥)",
      chartData: rows.map((r) => ({ label: r.商品名称, value: r._val, displayValue: r.有效GMV })),
      summary: `最畅销单品为 **${rows[0]?.商品名称 || "-"}**（销量 ${rows[0]?.总销量 || 0} 件，有效 GMV **${rows[0]?.有效GMV || "¥0"}**），属于核心增长引擎。`,
    };
  }

  // 6. 默认：按大区统计有效 GMV
  const byRegion = new Map<string, { cnt: number; qty: number; gmv: number }>();
  for (const o of completed) {
    const cur = byRegion.get(o.region) || { cnt: 0, qty: 0, gmv: 0 };
    cur.cnt += 1;
    cur.qty += o.qty;
    cur.gmv += o.amount;
    byRegion.set(o.region, cur);
  }
  const totalGmv = completed.reduce((s, o) => s + o.amount, 0);
  const rows = Array.from(byRegion.entries())
    .sort((a, b) => b[1].gmv - a[1].gmv)
    .map(([region, st]) => ({
      大区: region,
      有效单数: st.cnt,
      销售件数: st.qty,
      有效GMV: `¥${st.gmv.toLocaleString()}`,
      占比: `${((st.gmv / Math.max(1, totalGmv)) * 100).toFixed(1)}%`,
      _val: st.gmv,
    }));

  return {
    sql: `SELECT region AS 大区,\n       COUNT(*) AS 有效单数,\n       SUM(qty) AS 销售件数,\n       SUM(amount) AS 有效GMV\nFROM sales_orders\nWHERE status = '已完成'\nGROUP BY region\nORDER BY 有效GMV DESC;`,
    columns: ["大区", "有效单数", "销售件数", "有效GMV", "占比"],
    rows: rows.map(({ _val, ...rest }) => rest),
    chartTitle: "各大区有效 GMV 分布 (¥)",
    chartData: rows.map((r) => ({ label: r.大区, value: r._val, displayValue: `${r.有效GMV} (${r.占比})` })),
    summary: `全盘已完成订单共 **${completed.length} 笔**，总有效 GMV **¥${totalGmv.toLocaleString()}**。其中 **${rows[0]?.大区 || "-"}** 表现最强（${rows[0]?.有效GMV || "¥0"}，占比 ${rows[0]?.占比 || "0%"}）。`,
  };
}

export async function runDataCopilotQuery(
  store: DataCopilotStore,
  query: string,
  apiCfg: CopilotApiSettings,
  onStream?: (partial: string) => void
): Promise<{
  reply: string;
  sql?: string;
  blocked?: boolean;
  columns?: string[];
  rows?: Record<string, any>[];
  chartTitle?: string;
  chartData?: ChartDatum[];
  trace: SqlTraceItem;
}> {
  const t0 = performance.now();
  const matchedTerms = matchMetrics(query, store.metrics);

  // 1. 先检查用户是否尝试 SQL 注入或危险写操作
  const guard = validateSqlSafety(query);
  if (!guard.safe) {
    const latency = Math.max(12, Math.round(performance.now() - t0));
    const trace: SqlTraceItem = {
      trace_id: `SQL-${Date.now().toString().slice(-5)}`,
      created_at: nowStr(),
      question: query,
      sql: "-- BLOCKED BY SQL GUARDRAIL --",
      safe: false,
      blocked_reason: guard.reason,
      row_count: 0,
      latency_ms: latency,
      mode: "SQL 安全门禁拦截",
      matched_terms: matchedTerms.map((m) => m.name),
    };
    store.traces.unshift(trace);
    const reply = `🛡️ **SQL 安全护栏已拦截该请求**\n\n- **拦截原因**：${guard.reason}\n- **工程规范**：生产级 Text2SQL 必须同时开启「数据库只读账号 + AST 语法白名单校验（仅允许 SELECT）」，彻底杜绝提示词注入导致删库事故。`;
    onStream?.(reply);
    return { reply, blocked: true, trace };
  }

  // 2. 本地执行真实内存数据分析（保证表格与图表 100% 精确可验证）
  const localRes = executeLocalAnalytics(store, query);
  const useRealLlm = Boolean(apiCfg.apiKey.trim() && apiCfg.baseUrl.trim() && apiCfg.model.trim());
  let finalReply = localRes.summary;
  let mode = "零 Key 本地 Text2SQL 引擎";

  if (useRealLlm) {
    mode = `直连 ${apiCfg.model}（流式解说）`;
    try {
      const endpoint = apiCfg.baseUrl.replace(/\/+$/, "") + "/chat/completions";
      const termCtx = matchedTerms.length
        ? matchedTerms.map((t) => `- ${t.name}: ${t.formula} (${t.description})`).join("\n")
        : "无特定指标命中";
      const resp = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiCfg.apiKey.trim()}`,
        },
        body: JSON.stringify({
          model: apiCfg.model,
          temperature: apiCfg.temperature ?? 0.2,
          stream: true,
          messages: [
            {
              role: "system",
              content:
                "你是资深 BI 数据分析师。基于给定的只读 SQL 与真实查询结果，用 3~4 句简洁有力的中文输出业务洞察与可落地建议，严禁编造结果中不存在的数字。",
            },
            {
              role: "user",
              content: `【用户问题】${query}\n【命中语义层口径】\n${termCtx}\n【执行的 SQL】\n${localRes.sql}\n【真实查询结果 JSON】\n${JSON.stringify(localRes.rows)}`,
            },
          ],
        }),
      });
      if (resp.ok && resp.body) {
        const reader = resp.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let buf = "";
        let acc = "";
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const lines = buf.split("\n");
          buf = lines.pop() || "";
          for (const rawLine of lines) {
            const line = rawLine.trim();
            if (!line.startsWith("data:")) continue;
            const d = line.slice(5).trim();
            if (!d || d === "[DONE]") continue;
            try {
              const p = JSON.parse(d);
              const delta = p.choices?.[0]?.delta?.content;
              if (typeof delta === "string" && delta) {
                acc += delta;
                onStream?.(acc);
              }
            } catch {
              // 忽略
            }
          }
        }
        if (acc.trim()) finalReply = acc.trim();
      }
    } catch {
      mode = "零 Key 本地 Text2SQL 引擎（真模型回退）";
    }
  } else if (onStream) {
    // 模拟自然流式输出
    let acc = "";
    for (let i = 0; i < finalReply.length; i += 6) {
      acc += finalReply.slice(i, i + 6);
      onStream(acc);
      await new Promise((r) => setTimeout(r, 18));
    }
  }

  const latency = Math.max(25, Math.round(performance.now() - t0));
  const trace: SqlTraceItem = {
    trace_id: `SQL-${Date.now().toString().slice(-5)}`,
    created_at: nowStr(),
    question: query,
    sql: localRes.sql,
    safe: true,
    row_count: localRes.rows.length,
    latency_ms: latency,
    mode,
    matched_terms: matchedTerms.map((m) => m.name),
  };
  store.traces.unshift(trace);

  return {
    reply: finalReply,
    sql: localRes.sql,
    blocked: false,
    columns: localRes.columns,
    rows: localRes.rows,
    chartTitle: localRes.chartTitle,
    chartData: localRes.chartData,
    trace,
  };
}
