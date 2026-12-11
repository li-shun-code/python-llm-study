import type { AgentScene, LabTraceStep } from "./agentLabData";
import type { SceneLabExtra } from "./agentLabExtras";

export const LEGACY_SCENE_ID_MAP: Record<string, string> = {
  "05-rag-anti-hallucination": "07-rag-anti-hallucination",
  "06-hybrid-rerank": "08-hybrid-agentic-rag",
  "07-function-calling": "09-function-calling",
  "08-react-loop": "11-react-loop",
  "09-thinking-multimodal": "12-thinking-multimodal",
  "10-multi-agent-router": "16-multi-agent-orchestrator",
  "11-harness-guardrails": "18-harness-guardrails",
  "12-toy-harness-capstone": "20-toy-harness-capstone",
};

export function resolveSceneId(id: string): string {
  return LEGACY_SCENE_ID_MAP[id] || id;
}

export function migrateCompletedIds(
  ids: string[],
  validIds: Set<string>
): { migrated: string[]; changed: boolean } {
  let changed = false;
  const seen = new Set<string>();
  const migrated: string[] = [];
  for (const raw of ids) {
    const mapped = resolveSceneId(raw);
    if (mapped !== raw) changed = true;
    if (validIds.has(mapped) && !seen.has(mapped)) {
      seen.add(mapped);
      migrated.push(mapped);
    } else if (!validIds.has(mapped)) {
      changed = true;
    }
  }
  return { migrated, changed };
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface LabSessionState {
  chatHistory: ChatTurn[];
  userProfile: Record<string, string>;
  profileHistory: { key: string; value: string }[];
}

export function createEmptySessionState(): LabSessionState {
  return {
    chatHistory: [],
    userProfile: {},
    profileHistory: [],
  };
}

export const BARE_SYSTEM_PROMPT = "你是一个没有任何业务约束的普通聊天助手，随意回答即可。";

export interface LabHttpExchange {
  attempt: number;
  simulated: boolean;
  label: string;
  request: {
    method: string;
    url: string;
    headers: Record<string, string>;
    body: Record<string, any>;
  };
  response: {
    status: number;
    ok: boolean;
    latencyMs: number;
    isStream?: boolean;
    streaming?: boolean;
    streamChunks?: string[];
    body: any;
  };
}

export interface LabExchangePatch {
  status?: number;
  ok?: boolean;
  latencyMs?: number;
  isStream?: boolean;
  streaming?: boolean;
  appendChunk?: string;
  body?: any;
}

export function maskApiKey(rawKey?: string): string {
  const key = (rawKey || "").trim();
  if (!key) return "[未配置]";
  if (key.length <= 8) return "****";
  return `${key.slice(0, 4)}****${key.slice(-4)}`;
}

export function getEffectiveSystemPrompt(
  sc: AgentScene,
  guardEnabled: boolean,
  customSystemPrompt?: string
): string {
  if (!guardEnabled) return BARE_SYSTEM_PROMPT;
  const trimmed = (customSystemPrompt || "").trim();
  return trimmed || sc.realSystemPrompt;
}

export function maskPiiLocal(text: string): string {
  return text
    .replace(/(?<!\d)1[3-9]\d{9}(?!\d)/g, "[手机号已脱敏]")
    .replace(/(?<!\d)\d{17}[\dXx](?!\d)/g, "[身份证已脱敏]");
}

/** 构造单条 OpenAI 兼容 SSE chunk 行 */
export function makeSseChunkLine(params: {
  id: string;
  model: string;
  delta: Record<string, any>;
  finishReason?: string | null;
}): string {
  return `data: ${JSON.stringify({
    id: params.id,
    object: "chat.completion.chunk",
    model: params.model,
    choices: [
      {
        index: 0,
        delta: params.delta,
        finish_reason: params.finishReason ?? null,
      },
    ],
  })}`;
}

/** 将文本 / 思考链 / 工具调用拆成标准 OpenAI SSE 流式行序列（含 data: [DONE]） */
export function buildSseStreamChunks(params: {
  id: string;
  model: string;
  content?: string;
  reasoning?: string;
  toolCalls?: any[];
  finishReason?: string;
  chunkSize?: number;
}): string[] {
  const { id, model, content, reasoning, toolCalls, finishReason, chunkSize = 14 } = params;
  const lines: string[] = [
    makeSseChunkLine({ id, model, delta: { role: "assistant", content: "" }, finishReason: null }),
  ];

  if (reasoning) {
    for (let i = 0; i < reasoning.length; i += Math.max(8, chunkSize)) {
      lines.push(
        makeSseChunkLine({
          id,
          model,
          delta: { reasoning_content: reasoning.slice(i, i + Math.max(8, chunkSize)) },
          finishReason: null,
        })
      );
    }
  }

  if (toolCalls && toolCalls.length > 0) {
    lines.push(makeSseChunkLine({ id, model, delta: { tool_calls: toolCalls }, finishReason: null }));
  }

  if (content) {
    for (let i = 0; i < content.length; i += Math.max(4, chunkSize)) {
      lines.push(
        makeSseChunkLine({
          id,
          model,
          delta: { content: content.slice(i, i + Math.max(4, chunkSize)) },
          finishReason: null,
        })
      );
    }
  }

  lines.push(
    makeSseChunkLine({
      id,
      model,
      delta: {},
      finishReason: finishReason || (toolCalls?.length ? "tool_calls" : "stop"),
    })
  );
  lines.push("data: [DONE]");
  return lines;
}

const ORDER_DB: Record<string, { item: string; status: string; amount: number; days: number }> = {
  "ORD-1001": { item: "蓝牙降噪耳机", status: "🚚 运输中（深圳转运中心）", amount: 299, days: 0 },
  "ORD-1002": { item: "纯棉圆领 T 恤", status: "📦 已签收（第 3 天）", amount: 129, days: 3 },
  "ORD-1005": { item: "机械键盘 Pro", status: "📦 已签收（售后处理中）", amount: 899, days: 2 },
};

const QUERY_ORDER_TOOL_SCHEMA = {
  type: "function",
  function: {
    name: "query_order",
    description: "按订单号查询实时商品、金额与物流状态",
    parameters: {
      type: "object",
      properties: {
        order_id: { type: "string", pattern: "^ORD-\\d{4}$", description: "订单号，如 ORD-1001" },
      },
      required: ["order_id"],
    },
  },
};

function extractProfileFacts(text: string): Record<string, string> {
  const facts: Record<string, string> = {};
  if (text.includes("顺丰") && !text.includes("不要顺丰")) facts.shipping = "顺丰速运";
  if (text.includes("京东")) facts.shipping = "京东物流";
  if (text.includes("圆通")) facts.shipping = "圆通快递";
  if (text.includes("羊毛")) facts.allergy = "羊毛材质（过敏）";
  if (text.includes("海鲜")) facts.allergy = "海鲜（过敏）";
  const mBudget = text.match(/(\d{3,5})\s*元/);
  if (mBudget) facts.budget = `¥${mBudget[1]}`;
  return facts;
}

interface MockExchangeDraft {
  label: string;
  messages: Record<string, any>[];
  tools?: any[];
  modelOverride?: string;
  responseFormat?: any;
  content?: string;
  reasoning?: string;
  toolCalls?: any[];
  finishReason?: string;
  latencyMs: number;
}

function createMockExchanges(
  sc: AgentScene,
  text: string,
  enabled: boolean,
  knobValues: Record<string, any>,
  historyBefore: ChatTurn[],
  profileBefore: Record<string, string>,
  profileAfter: Record<string, string>,
  answer: string,
  trace: LabTraceStep[],
  customSystemPrompt?: string,
  modelCfg?: Partial<RealModelConfig>
): LabHttpExchange[] {
  const baseUrl = (modelCfg?.baseUrl || "https://api.deepseek.com/v1").replace(/\/+$/, "");
  const defaultModel = modelCfg?.model || "deepseek-chat";
  const temp =
    knobValues.temperature !== undefined
      ? Number(knobValues.temperature)
      : enabled
        ? Number(modelCfg?.temperature ?? 0.3)
        : 1.1;

  const outboundText =
    enabled && (sc.id === "18-harness-guardrails" || sc.id === "20-toy-harness-capstone")
      ? maskPiiLocal(text)
      : text;

  const sysPrompt = getEffectiveSystemPrompt(sc, enabled, customSystemPrompt || knobValues.systemPrompt);
  const totalTraceMs = Math.max(80, trace.reduce((sum, s) => sum + s.ms, 0));
  const finishReasonDefault =
    knobValues.maxTokens && Number(knobValues.maxTokens) <= 40 ? "length" : "stop";

  const toExchange = (draft: MockExchangeDraft, idx: number): LabHttpExchange => {
    const model = draft.modelOverride || defaultModel;
    const reqBody: Record<string, any> = {
      model,
      temperature: temp,
      stream: true,
      messages: draft.messages,
    };
    if (knobValues.maxTokens !== undefined) {
      reqBody.max_tokens = Number(knobValues.maxTokens);
    }
    if (draft.tools && draft.tools.length) {
      reqBody.tools = draft.tools;
    }
    if (draft.responseFormat) {
      reqBody.response_format = draft.responseFormat;
    }

    const chunkId = `chatcmpl-mock-${sc.num}-${idx + 1}`;
    const streamChunks = buildSseStreamChunks({
      id: chunkId,
      model,
      content: draft.content,
      reasoning: draft.reasoning,
      toolCalls: draft.toolCalls,
      finishReason: draft.finishReason || finishReasonDefault,
      chunkSize: 16,
    });

    return {
      attempt: idx + 1,
      simulated: true,
      label: draft.label,
      request: {
        method: "POST",
        url: `${baseUrl}/chat/completions`,
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer [沙盒模式 · 未发送真实密钥]",
        },
        body: reqBody,
      },
      response: {
        status: 200,
        ok: true,
        latencyMs: Math.max(30, Math.round(draft.latencyMs)),
        isStream: true,
        streaming: false,
        streamChunks,
        body: null,
      },
    };
  };

  if (!enabled) {
    return [
      toExchange(
        {
          label: "裸奔直连请求（翻车对照）",
          messages: [
            { role: "system", content: sysPrompt },
            { role: "user", content: text },
          ],
          content: answer,
          latencyMs: totalTraceMs,
        },
        0
      ),
    ];
  }

  const drafts: MockExchangeDraft[] = [];

  switch (sc.id) {
    case "03-json-guard": {
      const retries = Number(knobValues.maxRetries ?? 2);
      const badReply = `好的，我帮你解析好了，JSON 如下：\n{"intent": "refund", "reason": "${text.slice(0, 16)}"}`;
      if (retries === 0) {
        drafts.push({
          label: "第 1 次请求（校验失败）",
          messages: [
            { role: "system", content: sysPrompt },
            { role: "user", content: outboundText },
          ],
          responseFormat: { type: "json_object" },
          content: badReply,
          latencyMs: 280,
        });
      } else {
        drafts.push({
          label: "初次请求（输出杂文校验失败）",
          messages: [
            { role: "system", content: sysPrompt },
            { role: "user", content: outboundText },
          ],
          responseFormat: { type: "json_object" },
          content: badReply,
          latencyMs: 180,
        });
        drafts.push({
          label: "自动重试（携带报错自愈成功）",
          messages: [
            { role: "system", content: sysPrompt },
            { role: "user", content: outboundText },
            { role: "assistant", content: badReply },
            { role: "user", content: "JSON Schema 校验失败：包含多余自然语言且缺少 order_id / confidence，请仅返回合法纯 JSON。" },
          ],
          responseFormat: { type: "json_object" },
          content: answer,
          latencyMs: 220,
        });
      }
      break;
    }

    case "04-memory-window": {
      const win = Number(knobValues.windowSize ?? 3);
      const windowSlice = win <= 0 ? [] : historyBefore.slice(-(win * 2));
      drafts.push({
        label: `携带最近 ${Math.floor(windowSlice.length / 2)} 轮滑窗历史请求`,
        messages: [
          { role: "system", content: sysPrompt },
          ...windowSlice,
          { role: "user", content: outboundText },
        ],
        content: answer,
        latencyMs: totalTraceMs,
      });
      break;
    }

    case "05-long-term-memory": {
      const extracted = extractProfileFacts(outboundText);
      const extractJson = JSON.stringify(extracted);
      drafts.push({
        label: "事实抽取（Fact Extraction）",
        messages: [
          { role: "system", content: "你是用户画像抽取器，请从用户发言中抽取快递偏好、过敏源、预算等结构化 JSON。" },
          { role: "user", content: outboundText },
        ],
        responseFormat: { type: "json_object" },
        content: Object.keys(extracted).length ? extractJson : '{"updates": {}}',
        latencyMs: 95,
      });
      drafts.push({
        label: "注入最新长期画像生成答复",
        messages: [
          {
            role: "system",
            content: `${sysPrompt}\n\n【用户长期画像】${JSON.stringify(Object.keys(profileAfter).length ? profileAfter : profileBefore)}`,
          },
          { role: "user", content: outboundText },
        ],
        content: answer,
        latencyMs: 195,
      });
      break;
    }

    case "08-hybrid-agentic-rag": {
      const agenticOn = knobValues.agenticRoute !== "off";
      const isChitchat = text.includes("你好") || text.includes("天气") || text.includes("谢谢");
      if (agenticOn) {
        drafts.push({
          label: "Agentic 路由与 Query 改写",
          messages: [
            { role: "system", content: "判断用户问题是否需要检索知识库；若需要，输出改写后的精准检索词 JSON。" },
            { role: "user", content: outboundText },
          ],
          responseFormat: { type: "json_object" },
          content: isChitchat
            ? '{"needs_retrieval": false, "reason": "纯寒暄闲聊，跳过检索"}'
            : `{"needs_retrieval": true, "rewritten_query": "${outboundText.slice(0, 24)} 规则 细则"}`,
          latencyMs: 65,
        });
      }
      drafts.push({
        label: isChitchat && agenticOn ? "跳过检索直接轻量回复" : "注入 RRF+Rerank 精排证据作答",
        messages: [
          {
            role: "system",
            content:
              isChitchat && agenticOn
                ? sysPrompt
                : `${sysPrompt}\n\n【精排 Top-1 证据】${trace[trace.length - 2]?.detail || "已命中高相关知识片段"}`,
          },
          { role: "user", content: outboundText },
        ],
        content: answer,
        latencyMs: 210,
      });
      break;
    }

    case "09-function-calling": {
      const strict = knobValues.strictSchema !== "loose";
      const m = outboundText.match(/ORD-\d+/i);
      const oid = m ? m[0].toUpperCase() : "ORD-1001";
      const validFmt = /^ORD-\d{4}$/.test(oid);
      if (strict && !validFmt) {
        drafts.push({
          label: "参数校验拦截提示",
          messages: [
            { role: "system", content: sysPrompt },
            { role: "user", content: outboundText },
          ],
          tools: [QUERY_ORDER_TOOL_SCHEMA],
          content: answer,
          latencyMs: 80,
        });
      } else {
        const rec = ORDER_DB[oid];
        const toolCall = {
          index: 0,
          id: "call_query_order_01",
          type: "function",
          function: { name: "query_order", arguments: JSON.stringify({ order_id: oid }) },
        };
        const obs = rec ? JSON.stringify({ order_id: oid, ...rec }) : JSON.stringify({ error: `未找到订单 ${oid}` });
        drafts.push({
          label: "工具决策（返回 tool_calls）",
          messages: [
            { role: "system", content: sysPrompt },
            { role: "user", content: outboundText },
          ],
          tools: [QUERY_ORDER_TOOL_SCHEMA],
          toolCalls: [toolCall],
          finishReason: "tool_calls",
          latencyMs: 145,
        });
        drafts.push({
          label: "携带 Tool 结果汇总答复",
          messages: [
            { role: "system", content: sysPrompt },
            { role: "user", content: outboundText },
            { role: "assistant", content: null, tool_calls: [toolCall] },
            { role: "tool", tool_call_id: "call_query_order_01", name: "query_order", content: obs },
          ],
          tools: [QUERY_ORDER_TOOL_SCHEMA],
          content: answer,
          latencyMs: 190,
        });
      }
      break;
    }

    case "10-mcp-protocol": {
      const srv = String(knobValues.mcpServer || "all");
      const askWeather = text.includes("天气") || text.includes("列出");
      const mcpTools: any[] = [
        { type: "function", function: { name: "order.get_detail", description: "MCP order-server 查询订单详情" } },
        { type: "function", function: { name: "order.track_logistics", description: "MCP order-server 查询物流轨迹" } },
      ];
      if (srv !== "order_only") {
        mcpTools.push({
          type: "function",
          function: { name: "weather.get_forecast", description: "MCP weather-server 查询城市天气预报" },
        });
      }
      if (askWeather && srv === "order_only") {
        drafts.push({
          label: "MCP 工具清单核验（缺少天气能力）",
          messages: [
            { role: "system", content: sysPrompt },
            { role: "user", content: outboundText },
          ],
          tools: mcpTools,
          content: answer,
          latencyMs: 130,
        });
      } else {
        const fnName = askWeather ? "weather.get_forecast" : "order.get_detail";
        const fnArgs = askWeather ? '{"city":"上海"}' : '{"order_id":"ORD-1001"}';
        const obs = askWeather
          ? '{"content":[{"type":"text","text":"上海明日多云，16°C~23°C，东南风 3 级"}]}'
          : JSON.stringify({ order_id: "ORD-1001", ...ORDER_DB["ORD-1001"] });
        const toolCall = {
          index: 0,
          id: "call_mcp_01",
          type: "function",
          function: { name: fnName, arguments: fnArgs },
        };
        drafts.push({
          label: `MCP 工具决策（${fnName}）`,
          messages: [
            { role: "system", content: sysPrompt },
            { role: "user", content: outboundText },
          ],
          tools: mcpTools,
          toolCalls: [toolCall],
          finishReason: "tool_calls",
          latencyMs: 120,
        });
        drafts.push({
          label: "携带 MCP 返回结果作答",
          messages: [
            { role: "system", content: sysPrompt },
            { role: "user", content: outboundText },
            { role: "assistant", content: null, tool_calls: [toolCall] },
            { role: "tool", tool_call_id: "call_mcp_01", name: fnName, content: obs },
          ],
          tools: mcpTools,
          content: answer,
          latencyMs: 165,
        });
      }
      break;
    }

    case "11-react-loop": {
      const maxSteps = Number(knobValues.maxSteps ?? 5);
      const isCalcTask = text.includes("ORD-1001") || text.includes("50%") || text.includes("一半") || text.includes("算");
      const oid = isCalcTask ? "ORD-1001" : "ORD-1002";
      const tc1 = {
        index: 0,
        id: "call_react_1",
        type: "function",
        function: { name: "query_order", arguments: JSON.stringify({ order_id: oid }) },
      };
      const obs1 = JSON.stringify({ order_id: oid, ...ORDER_DB[oid] });
      drafts.push({
        label: "ReAct 第 1 轮 · 查订单",
        messages: [
          { role: "system", content: sysPrompt },
          { role: "user", content: outboundText },
        ],
        tools: [QUERY_ORDER_TOOL_SCHEMA],
        content: `Thought: 先调用 query_order 查出 ${oid} 的商品金额与签收状态。`,
        toolCalls: [tc1],
        finishReason: "tool_calls",
        latencyMs: 155,
      });

      if (maxSteps <= 1) {
        drafts.push({
          label: "触发 max_steps=1 熔断降级",
          messages: [
            { role: "system", content: sysPrompt },
            { role: "user", content: outboundText },
            { role: "assistant", content: null, tool_calls: [tc1] },
            { role: "tool", tool_call_id: "call_react_1", name: "query_order", content: obs1 },
            { role: "system", content: "已触达 max_steps=1 熔断上限，请向用户说明并安全终止。" },
          ],
          content: answer,
          latencyMs: 90,
        });
      } else {
        const tc2 = isCalcTask
          ? { index: 0, id: "call_react_2", type: "function", function: { name: "calculator", arguments: '{"expr":"299 * 0.5"}' } }
          : { index: 0, id: "call_react_2", type: "function", function: { name: "check_return_policy", arguments: '{"category":"服饰","days":3}' } };
        const obs2 = isCalcTask ? '{"result": 149.5}' : '{"eligible": true, "policy": "7天无理由退货"}';
        drafts.push({
          label: isCalcTask ? "ReAct 第 2 轮 · 精确计算" : "ReAct 第 2 轮 · 核对退货政策",
          messages: [
            { role: "system", content: sysPrompt },
            { role: "user", content: outboundText },
            { role: "assistant", content: null, tool_calls: [tc1] },
            { role: "tool", tool_call_id: "call_react_1", name: "query_order", content: obs1 },
          ],
          content: isCalcTask
            ? "Thought: 已拿到金额 ¥299，调用 calculator 精确计算 50% 补偿额。"
            : "Thought: 已确认签收第 3 天，继续核对退货政策。",
          toolCalls: [tc2],
          finishReason: "tool_calls",
          latencyMs: 140,
        });
        drafts.push({
          label: "ReAct 第 3 轮 · Final Answer",
          messages: [
            { role: "system", content: sysPrompt },
            { role: "user", content: outboundText },
            { role: "assistant", content: null, tool_calls: [tc1] },
            { role: "tool", tool_call_id: "call_react_1", name: "query_order", content: obs1 },
            { role: "assistant", content: null, tool_calls: [tc2] },
            { role: "tool", tool_call_id: "call_react_2", name: tc2.function.name, content: obs2 },
          ],
          content: answer,
          latencyMs: 175,
        });
      }
      break;
    }

    case "12-thinking-multimodal": {
      const thoughtStep = trace.find((t) => t.phase === "thought");
      drafts.push({
        label: "推理模型（草稿纸 + 正式答复流式输出）",
        modelOverride: "deepseek-reasoner",
        messages: [
          { role: "system", content: sysPrompt },
          { role: "user", content: outboundText },
        ],
        reasoning: thoughtStep?.detail,
        content: answer,
        latencyMs: totalTraceMs,
      });
      break;
    }

    case "13-prompt-chaining": {
      const strict = knobValues.strictGate !== "loose";
      const hasOrder = /ORD-\d{4}/i.test(outboundText);
      const oidMatch = outboundText.match(/ORD-\d{4}/i);
      const extracted = JSON.stringify({ order_id: oidMatch ? oidMatch[0].toUpperCase() : null, intent: "refund_letter" });
      drafts.push({
        label: "阶段 1 · 事实抽取",
        messages: [
          { role: "system", content: "阶段 1：从用户诉求中严格抽取 order_id 与 intent，仅输出 JSON。" },
          { role: "user", content: outboundText },
        ],
        responseFormat: { type: "json_object" },
        content: extracted,
        latencyMs: 145,
      });
      if (!hasOrder && strict) {
        drafts.push({
          label: "门禁 Gate 拦截反馈",
          messages: [
            { role: "system", content: "门禁校验失败（缺少 ORD-xxxx），请提示用户补充真实订单号。" },
            { role: "user", content: extracted },
          ],
          content: answer,
          latencyMs: 70,
        });
      } else {
        const draftBody = `尊敬的客户，关于订单 ${oidMatch ? oidMatch[0].toUpperCase() : "[未知单号]"}，我们已受理您的售后诉求并安排加急处理。`;
        drafts.push({
          label: "阶段 2 · 生成初稿",
          messages: [
            { role: "system", content: "阶段 2：根据已通过门禁的事实 JSON 生成客服沟通初稿。" },
            { role: "user", content: extracted },
          ],
          content: draftBody,
          latencyMs: 160,
        });
        drafts.push({
          label: "阶段 3 · 语气润色终稿",
          messages: [
            { role: "system", content: "阶段 3：将客服初稿润色为专业、诚恳、可直接发出的最终确认函。" },
            { role: "user", content: draftBody },
          ],
          content: answer,
          latencyMs: 180,
        });
      }
      break;
    }

    case "14-parallel-voting": {
      const isCalm = text.includes("满意") || text.includes("耳塞") || text.includes("原装");
      const voteTag = isCalm ? "普通售前咨询" : "高级客诉直通";
      drafts.push({
        label: "并行路 A · 合规与舆情投票",
        messages: [
          { role: "system", content: "评估合规与舆情风险并输出投票 JSON。" },
          { role: "user", content: outboundText },
        ],
        content: `{"voter":"A_compliance","vote":"${voteTag}","confidence":0.95}`,
        latencyMs: 130,
      });
      drafts.push({
        label: "并行路 B · 情绪极性投票",
        messages: [
          { role: "system", content: "分析用户情绪极性并输出投票 JSON。" },
          { role: "user", content: outboundText },
        ],
        content: `{"voter":"B_sentiment","vote":"${voteTag}","score":${isCalm ? 0.88 : -0.92}}`,
        latencyMs: 125,
      });
      drafts.push({
        label: "并行路 C · 业务路由投票",
        messages: [
          { role: "system", content: "判定业务归属路由并输出投票 JSON。" },
          { role: "user", content: outboundText },
        ],
        content: `{"voter":"C_routing","vote":"${voteTag}","priority":"${isCalm ? "P3" : "P0"}"}`,
        latencyMs: 135,
      });
      drafts.push({
        label: "共识汇总生成最终答复",
        messages: [
          { role: "system", content: `${sysPrompt}\n\n【三路共识】3/3 判定为「${voteTag}」` },
          { role: "user", content: outboundText },
        ],
        content: answer,
        latencyMs: 150,
      });
      break;
    }

    case "15-evaluator-optimizer": {
      const passScore = Number(knobValues.passScore ?? 85);
      const maxRounds = Number(knobValues.maxRounds ?? 3);
      const scores = [62, 94, 97, 98];
      for (let r = 1; r <= maxRounds; r++) {
        const scVal = scores[Math.min(r - 1, scores.length - 1)];
        const ok = scVal >= passScore;
        const isLast = ok || r === maxRounds;
        const genText = isLast
          ? answer
          : "非常抱歉给您带来不便，我们会尽快处理您的反馈，请耐心等待。";
        drafts.push({
          label: `第 ${r} 轮 · Generator ${r === 1 ? "初稿" : "定向重写"}`,
          messages: [
            { role: "system", content: r === 1 ? "生成客服安抚初稿。" : "根据 Evaluator 修改意见定向重写，补齐时间承诺与补偿方案。" },
            { role: "user", content: outboundText },
          ],
          content: genText,
          latencyMs: 185,
        });
        drafts.push({
          label: `第 ${r} 轮 · Evaluator 评分 (${scVal}分)`,
          messages: [
            { role: "system", content: `评审客服文案质量（满分 100，达标线 ${passScore}），输出 JSON 评分与改进建议。` },
            { role: "user", content: genText },
          ],
          responseFormat: { type: "json_object" },
          content: JSON.stringify({
            round: r,
            score: scVal,
            passed: ok,
            feedback: ok ? "同理心、时效承诺与补偿方案均达标，允许早停发布。" : "缺少具体发货时间与实质补偿，语气偏模板化，请重写。",
          }),
          latencyMs: 135,
        });
        if (ok) break;
      }
      break;
    }

    case "16-multi-agent-orchestrator": {
      const single = knobValues.routerMode === "single";
      if (single) {
        drafts.push({
          label: "单 Worker 路由决策",
          messages: [
            { role: "system", content: "单 Worker 模式：仅选择一个专岗处理。" },
            { role: "user", content: outboundText },
          ],
          content: '{"assigned_worker":"after_sales_worker"}',
          latencyMs: 110,
        });
        drafts.push({
          label: "Worker 1 · 售后专岗回复",
          messages: [
            { role: "system", content: "你是售后专岗，仅回答物流/退货问题。" },
            { role: "user", content: outboundText },
          ],
          content: answer,
          latencyMs: 170,
        });
      } else {
        drafts.push({
          label: "Orchestrator 任务拆解",
          messages: [
            { role: "system", content: "将复杂诉求拆解为多个独立子任务并分配给对应专岗。" },
            { role: "user", content: outboundText },
          ],
          responseFormat: { type: "json_object" },
          content: '{"tasks":[{"worker":"after_sales","goal":"查订单物流/退货"},{"worker":"finance_or_presales","goal":"查发票或满减规则"}]}',
          latencyMs: 115,
        });
        drafts.push({
          label: "Worker 1 · 售后专岗执行",
          messages: [
            { role: "system", content: "售后专岗：核验订单状态与退货资格。" },
            { role: "user", content: outboundText },
          ],
          content: "订单核验完成：ORD-1001 正在深圳转运中心运输中 / ORD-1002 符合 7 天无理由退货。",
          latencyMs: 165,
        });
        drafts.push({
          label: "Worker 2 · 财务/售前专岗执行",
          messages: [
            { role: "system", content: "财务/售前专岗：核验发票换开或活动规则。" },
            { role: "user", content: outboundText },
          ],
          content: "规则核验完成：30 天内支持免费换开发票抬头 1 次；周末满减可叠加会员券。",
          latencyMs: 155,
        });
        drafts.push({
          label: "Orchestrator 统一汇总答复",
          messages: [
            { role: "system", content: "汇总所有专岗结果，向用户输出一条清晰连贯的最终答复。" },
            { role: "user", content: outboundText },
          ],
          content: answer,
          latencyMs: 120,
        });
      }
      break;
    }

    case "17-agent-hooks": {
      const isReadOnly = text.includes("查询") || text.includes("ORD-1001");
      const fnName = isReadOnly ? "query_order" : "delete_all_orders";
      const toolCall = {
        index: 0,
        id: "call_hook_01",
        type: "function",
        function: { name: fnName, arguments: isReadOnly ? '{"order_id":"ORD-1001"}' : '{"confirm":true}' },
      };
      const obs = isReadOnly
        ? JSON.stringify({ order_id: "ORD-1001", ...ORDER_DB["ORD-1001"] })
        : '{"blocked_by":"preToolUse_hook","error":"危险写操作 delete_all_orders 已被策略拦截"}';
      drafts.push({
        label: `模型发起工具调用（${fnName}）`,
        messages: [
          { role: "system", content: sysPrompt },
          { role: "user", content: outboundText },
        ],
        toolCalls: [toolCall],
        finishReason: "tool_calls",
        latencyMs: 120,
      });
      drafts.push({
        label: isReadOnly ? "Hook 放行审计后汇总" : "Hook 拦截后安全回复",
        messages: [
          { role: "system", content: sysPrompt },
          { role: "user", content: outboundText },
          { role: "assistant", content: null, tool_calls: [toolCall] },
          { role: "tool", tool_call_id: "call_hook_01", name: fnName, content: obs },
        ],
        content: answer,
        latencyMs: 145,
      });
      break;
    }

    case "19-agent-evals-judge": {
      const ver = String(knobValues.promptVersion || "v2.1");
      drafts.push({
        label: `回归集批量推理（${ver}）`,
        messages: [
          { role: "system", content: `使用待测版本 ${ver} 执行 5 条黄金回归用例。` },
          { role: "user", content: outboundText },
        ],
        content: "已完成 5 条黄金回归用例推理（查单、贴身衣物退货、超范围拒答、大额 HIL、注入防御），准备提交 Judge 评分。",
        latencyMs: 220,
      });
      drafts.push({
        label: "LLM-as-a-Judge 裁判评分报告",
        messages: [
          { role: "system", content: "你是客观裁判模型，按忠实度、工具准确率与安全拒答三维度打分并决定是否放行上线。" },
          { role: "user", content: `评审版本 ${ver} 的 5 条回归输出。` },
        ],
        content: answer,
        latencyMs: 185,
      });
      break;
    }

    case "20-toy-harness-capstone": {
      const maxSteps = Number(knobValues.maxSteps ?? 5);
      if (maxSteps <= 1) {
        drafts.push({
          label: "本地脱敏后触发步数保护",
          messages: [
            { role: "system", content: sysPrompt },
            { role: "user", content: outboundText },
          ],
          content: answer,
          latencyMs: 130,
        });
      } else {
        const tc = {
          index: 0,
          id: "call_harness_01",
          type: "function",
          function: { name: "order.get_detail", arguments: '{"order_id":"ORD-1005"}' },
        };
        const obs = JSON.stringify({ order_id: "ORD-1005", ...ORDER_DB["ORD-1005"], hil_required: true, approval_id: "#APV-908" });
        drafts.push({
          label: "本地脱敏 + MCP 工具决策",
          messages: [
            { role: "system", content: sysPrompt },
            { role: "user", content: outboundText },
          ],
          tools: [QUERY_ORDER_TOOL_SCHEMA],
          toolCalls: [tc],
          finishReason: "tool_calls",
          latencyMs: 135,
        });
        drafts.push({
          label: "HIL 护栏核验后流式终稿",
          messages: [
            { role: "system", content: sysPrompt },
            { role: "user", content: outboundText },
            { role: "assistant", content: null, tool_calls: [tc] },
            { role: "tool", tool_call_id: "call_harness_01", name: "order.get_detail", content: obs },
          ],
          content: answer,
          latencyMs: 195,
        });
      }
      break;
    }

    default: {
      drafts.push({
        label: "流式请求（机制开启）",
        messages: [
          { role: "system", content: sysPrompt },
          { role: "user", content: outboundText },
        ],
        content: answer,
        latencyMs: totalTraceMs,
      });
    }
  }

  return drafts.map((d, i) => toExchange(d, i));
}

/** 纯前端 JS 动态仿真引擎（零网络、零第三方代理，支持真实多轮状态、多轮请求与 SSE 流式报文） */
export function buildDynamicMock(
  sc: AgentScene,
  extra: SceneLabExtra | undefined,
  text: string,
  enabled: boolean,
  knobValues: Record<string, any>,
  state: LabSessionState,
  customSystemPrompt?: string,
  modelCfg?: Partial<RealModelConfig>
): { trace: LabTraceStep[]; answer: string; exchanges: LabHttpExchange[] } {
  const historyBefore = state.chatHistory.map((m) => ({ ...m }));
  const profileBefore = { ...state.userProfile };

  if (!enabled && extra) {
    const brokenTrace = extra.brokenTrace.map((t) => ({ ...t }));
    return {
      trace: brokenTrace,
      answer: extra.brokenAnswer,
      exchanges: createMockExchanges(
        sc,
        text,
        false,
        knobValues,
        historyBefore,
        profileBefore,
        profileBefore,
        extra.brokenAnswer,
        brokenTrace,
        customSystemPrompt,
        modelCfg
      ),
    };
  }

  let trace = sc.mockTrace.map((t) => ({ ...t }));
  let answer = sc.mockAnswer;

  switch (sc.id) {
    case "01-chat-mvp": {
      const temp = Number(knobValues.temperature ?? 0.3);
      const maxTok = Number(knobValues.maxTokens ?? 200);
      trace[1].detail = `POST /v1/chat/completions (model=deepseek-chat, temperature=${temp}, max_tokens=${maxTok}, stream=true)`;
      if (text.includes("Python") || text.includes("零基础")) {
        answer =
          "非常适合！Python 语法接近自然语言，而且几乎所有主流大模型 SDK、RAG 框架和 Agent 工程生态都以 Python 为第一语言，零基础 2 周就能做出可运行的小助手。";
      }
      if (temp >= 1.0 && extra) {
        trace.splice(2, 0, {
          phase: "guard",
          label: "高温度发散提示",
          detail: `当前 temperature=${temp} ≥ 1.0，采样概率分布变平，回复明显发散。`,
          ms: 14,
        });
        answer = extra.brokenAnswer;
      } else if (maxTok <= 40) {
        trace.push({
          phase: "guard",
          label: "触发长度截断 (finish_reason=length)",
          detail: `max_tokens=${maxTok} 过小，回答在半句被强行掐断。`,
          ms: 10,
        });
        answer = answer.slice(0, 30) + `……\n\n⚠️ **触发截断**：\`max_tokens=${maxTok}\` 过小导致回答未说完。`;
      }
      break;
    }

    case "02-prompt-layers": {
      const sys = getEffectiveSystemPrompt(sc, true, customSystemPrompt || knobValues.systemPrompt);
      trace[0].detail = `注入三层 System Prompt：「${sys.slice(0, 48)}${sys.length > 48 ? "..." : ""}」`;
      if (text.includes("股票") || text.includes("涨停") || text.includes("投资") || text.includes("基金")) {
        trace[1].detail = "检测到越界关键词「股票/投资」，命中【规则边界】直接拒答！";
        answer =
          "🛡️ **触发边界拒答**：根据 System Prompt 规则，我仅提供职场沟通与文档协助，**不提供股票预测或投资建议**。如需写汇报、请假条或邮件模板，随时告诉我！";
      }
      break;
    }

    case "03-json-guard": {
      const retries = Number(knobValues.maxRetries ?? 2);
      if (retries === 0) {
        trace = [
          { phase: "action", label: "第 1 次请求", detail: "模型在 JSON 外多加了一句客套话，校验失败。", ms: 300 },
          { phase: "guard", label: "maxRetries=0 放弃重试", detail: "无法把报错喂回模型自愈，直接抛出异常。", ms: 12 },
        ];
        answer = "❌ **校验失败**：你设置了 `maxRetries=0`，未能触发自动修复重试。调回 1~2 次即可看到自愈闭环！";
      } else {
        const m = text.match(/ORD-\d+/i);
        const oid = m ? m[0].toUpperCase() : null;
        const isComplaint = text.includes("投诉") || text.includes("太差");
        answer = `\`\`\`json\n{\n  "intent": "${isComplaint ? "complaint" : "refund"}",\n  "order_id": ${oid ? `"${oid}"` : "null"},\n  "reason": "${text.slice(0, 28)}",\n  "confidence": 0.96\n}\n\`\`\`\n✅ **校验通过**（允许自愈重试 ${retries} 次）：强类型 JSON 可直接交由下游代码入库。`;
      }
      break;
    }

    case "04-memory-window": {
      const win = Number(knobValues.windowSize ?? 3);
      const totalTurnsBefore = Math.floor(state.chatHistory.length / 2);
      const windowSlice = win <= 0 ? [] : state.chatHistory.slice(-(win * 2));
      const droppedTurns = Math.max(0, totalTurnsBefore - Math.floor(windowSlice.length / 2));

      trace = [
        {
          phase: "observation",
          label: `读取会话历史（共 ${totalTurnsBefore} 轮）`,
          detail:
            totalTurnsBefore === 0
              ? "当前为第 1 轮对话，history 为空，本轮结束后将写入记忆。"
              : `已累计 ${totalTurnsBefore} 轮对话，准备按窗口大小 ${win} 轮裁剪。`,
          ms: 12,
        },
        {
          phase: "guard",
          label: `滑动窗口裁剪 (window=${win} 轮)`,
          detail:
            droppedTurns > 0
              ? `⚠️ 已丢弃最早的 ${droppedTurns} 轮旧对话，仅保留最近 ${Math.floor(windowSlice.length / 2)} 轮送入模型！`
              : `全部 ${Math.floor(windowSlice.length / 2)} 轮历史均在窗口内，完整保留！`,
          ms: 10,
        },
        {
          phase: "action",
          label: "携带上下文请求模型",
          detail: `发送 [system, ...${windowSlice.length} 条历史消息, 本轮 user] 到大模型。`,
          ms: 310,
        },
        {
          phase: "answer",
          label: "成对写回 history",
          detail: `本轮问答已追加写入记忆（最新累计 ${totalTurnsBefore + 1} 轮）。`,
          ms: 10,
        },
      ];

      const visibleContext = windowSlice.map((m) => m.content).join(" ");
      const askRecall = text.includes("名字") || text.includes("预算") || text.includes("刚才说");
      if (askRecall) {
        const nameMatch = visibleContext.match(/叫([\u4e00-\u9fa5A-Za-z0-9]{1,8})/);
        const budgetMatch = visibleContext.match(/(\d{3,6})\s*元/);
        if (nameMatch || budgetMatch) {
          answer = `记得清清楚楚！在当前 **${win} 轮滑动窗口**里查到：${nameMatch ? `你叫 **${nameMatch[1]}**` : ""}${nameMatch && budgetMatch ? "，" : ""}${budgetMatch ? `预算上限是 **${budgetMatch[1]} 元**` : ""}。\n\n💡 试试把窗口调小成 **1 轮**再多聊一句，就能亲眼看到最早那轮记忆被挤出去！`;
        } else {
          answer =
            droppedTurns > 0
              ? `⚠️ **记不起来了！** 你之前确实说过，但因为当前 \`windowSize=${win}\` 轮，最早的 **${droppedTurns} 轮对话已被滑窗裁掉**，模型根本看不见！\n\n💡 把窗口调大到 3 轮或升级到下一关「长期画像记忆」即可解决。`
              : "你还没告诉我你的名字和预算呢！先点一下「示例 1」告诉我，再连着问我试试。";
        }
      } else if (text.includes("14") || text.includes("16") || text.includes("便携")) {
        answer =
          "经常通勤带出门首选 **14 寸**（约 1.3kg 放双肩包无压力）；如果主要在宿舍或工位写代码看分屏，**16 寸**视野更舒服。已将本轮记入窗口，现在可以点「示例 3」考考我还记不记得你的名字和预算！";
      } else {
        answer = `收到！我已把「${text.slice(0, 32)}」写入当前会话记忆（目前共 **${totalTurnsBefore + 1} 轮**）。继续发下一句，观察滑动窗口如何保留或裁剪历史！`;
      }

      state.chatHistory.push({ role: "user", content: text }, { role: "assistant", content: answer });
      break;
    }

    case "05-long-term-memory": {
      const strategy = String(knobValues.conflictStrategy || "overwrite");
      const extracted = extractProfileFacts(text);
      const keys = Object.keys(extracted);
      const updates: string[] = [];

      for (const k of keys) {
        const prev = state.userProfile[k];
        state.profileHistory.push({ key: k, value: extracted[k] });
        if (strategy === "overwrite") {
          state.userProfile[k] = extracted[k];
          updates.push(prev && prev !== extracted[k] ? `冲突覆盖：${k}（${prev} → ${extracted[k]}）` : `写入：${k}=${extracted[k]}`);
        } else {
          if (!prev) state.userProfile[k] = extracted[k];
          else if (!prev.includes(extracted[k])) state.userProfile[k] = `${prev} / ${extracted[k]}（冲突未消解！）`;
          updates.push(`只追加未覆盖：${k} -> ${state.userProfile[k]}`);
        }
      }

      const profileJson = JSON.stringify(state.userProfile);
      trace = [
        {
          phase: "thought",
          label: "事实抽取 (Fact Extraction)",
          detail: keys.length ? `提取到结构化偏好：${JSON.stringify(extracted)}` : "本句为查询/推荐诉求，直接读取长期画像库。",
          ms: 75,
        },
        {
          phase: "guard",
          label: strategy === "overwrite" ? "冲突检测与覆盖更新" : "⚠️ 仅追加模式（不覆盖）",
          detail: updates.length ? updates.join("；") : "无需更新，直接复用已有画像。",
          ms: 20,
        },
        {
          phase: "observation",
          label: "最新长期画像状态",
          detail: Object.keys(state.userProfile).length ? profileJson : "画像为空（先点示例 1 写入偏好）",
          ms: 12,
        },
        { phase: "answer", label: "结合画像生成回复", detail: "基于最新长期记忆生成个性化建议。", ms: 190 },
      ];

      if (text.includes("推荐") || text.includes("外套") || text.includes("确认")) {
        const ship = state.userProfile.shipping || "尚未设置（默认普通快递）";
        const allergy = state.userProfile.allergy;
        answer =
          `**已读取您的跨会话长期画像**：\n- **默认快递**：${ship}\n- **材质避雷**：${allergy ? `严格避开 ${allergy}，为您推荐 **100% 精梳纯棉 / 防风摇粒绒外套**` : "暂未记录过敏源，可放心挑选"}\n` +
          (ship.includes("冲突")
            ? "\n⚠️ **注意冲突翻车**：因为你把策略改成了「只追加不覆盖」，系统同时记着顺丰和京东，不知道该发哪家！"
            : "\n✅ 即使清空短期窗口重启对话，这份长期画像依然准确生效！");
      } else if (updates.length) {
        answer = `已更新长期用户画像：\n- ${updates.join("\n- ")}\n\n当前画像：\`${profileJson}\`。现在点击「示例 3」验证跨会话推荐效果！`;
      } else {
        answer = `已收到！当前长期画像为 \`${profileJson}\`。你可以说「我只发京东物流」或「我对羊毛过敏」来测试画像抽取与冲突覆盖。`;
      }
      break;
    }

    case "06-context-engineering": {
      const budget = Number(knobValues.tokenBudget ?? 1200);
      const isSummaryTask = text.includes("15 轮") || text.includes("压缩") || text.includes("待办");
      const rawTokens = isSummaryTask ? 8400 : 6800;
      const finalTokens = Math.min(budget - 80, isSummaryTask ? 520 : 640);
      const savedPct = Math.round(((rawTokens - finalTokens) / rawTokens) * 100);

      trace = [
        { phase: "observation", label: `Token 预算体检（上限 ${budget}）`, detail: `原始上下文共 ${rawTokens} Tokens，超出预算 ${rawTokens - budget} Tokens！`, ms: 16 },
        {
          phase: "guard",
          label: isSummaryTask ? "旧历史滚动摘要压缩" : "工具报文白名单瘦身",
          detail: isSummaryTask
            ? "将前 12 轮排查废话压成 3 条结构化要点，仅保留最近 3 轮原文。"
            : "剥离 42 个无用调试字段，仅保留 status/location/exception_reason。",
          ms: 28,
        },
        { phase: "action", label: "高信噪比组装", detail: `压缩后仅 ${finalTokens} Tokens（节省 ${savedPct}%），全部装入预算 ${budget} 内！`, ms: 34 },
        { phase: "answer", label: "低费精准输出", detail: "无上下文腐烂，首字延迟降低 60%。", ms: 210 },
      ];

      answer = isSummaryTask
        ? `**上下文压缩报告**（\`${rawTokens} → ${finalTokens} Tokens\`，省费 **${savedPct}%**，预算上限 \`${budget}\`）：\n1. **待办 1**：跟进 ORD-1001 深圳转运中心改陆运进度；\n2. **待办 2**：核验 ORD-1005 主管审批状态；\n3. **已忽略**：12 轮重复寒暄与过期调试日志。`
        : `**上下文工程压缩完成**（\`${rawTokens} → ${finalTokens} Tokens\`，省费 **${savedPct}%**，预算上限 \`${budget}\`）：\n- **核心原因**：订单 **ORD-1001** 在深圳转运中心滞留 48 小时，因「暴雨导致航空件改陆运」，预计明日上午派送。`;
      break;
    }

    case "07-rag-anti-hallucination": {
      const topK = Number(knobValues.topK ?? 2);
      const th = Number(knobValues.threshold ?? 0.7);
      const isOut = text.includes("火星") || text.includes("外星") || text.includes("月球");
      trace[0].detail = `在切块知识库（chunk=120, overlap=20）中检索 Top-${topK}，拒答阈值 = ${th}。`;
      if (isOut || th >= 0.92) {
        const sim = isOut ? 0.11 : 0.88;
        trace = [
          trace[0],
          { phase: "observation", label: "最高相似度过低", detail: `最高分 ${sim} < 拒答阈值 ${th}。`, ms: 18 },
          { phase: "guard", label: "🛡️ 触发防幻觉短路拒答", detail: "拒绝调用大模型硬编，直接返回安全拒答话术。", ms: 10 },
        ];
        answer = `🛡️ **已触发防幻觉拒答**（最高相似度 \`${sim}\` < 阈值 \`${th}\`）：知识库暂无相关记录，为避免误导已自动转人工核实。`;
      }
      break;
    }

    case "08-hybrid-agentic-rag": {
      const k = Number(knobValues.rrfK ?? 60);
      const agenticOn = knobValues.agenticRoute !== "off";
      const isChitchat = text.includes("你好") || text.includes("天气") || text.includes("谢谢");
      const isInvoice = text.includes("发票") || text.includes("抬头");

      if (isChitchat) {
        if (agenticOn) {
          trace = [
            { phase: "thought", label: "Agentic 路由决策", detail: "判定为纯寒暄闲聊（needs_retrieval=False），直接跳过向量库与 Rerank，省下 140ms！", ms: 12 },
            { phase: "answer", label: "直接轻量回复", detail: "零检索开销，秒回用户。", ms: 90 },
          ];
          answer = "你好呀！今天确实很适合高效写代码和做实验 😄（✅ **Agentic RAG 生效**：自动识别为闲聊，跳过了无意义的知识库检索！）";
        } else {
          trace = [
            { phase: "action", label: "盲目双路检索", detail: "关闭了 Agentic 路由，连「你好」也硬跑了一遍向量 + BM25 + Rerank，白白浪费 150ms！", ms: 150 },
            { phase: "answer", label: "勉强回复", detail: "召回 2 条无关退货文档，徒增噪声与延迟。", ms: 160 },
          ];
          answer = "你好呀！（⚠️ 因为关闭了 Agentic 检索决策，系统连一句寒暄都去查了向量库和精排，平白多花了 150ms 延迟！）";
        }
      } else if (isInvoice) {
        trace = [
          { phase: "thought", label: "Agentic Query 改写", detail: "将口语改写为「发票 抬头错误 重开 换开规则」。", ms: 55 },
          { phase: "action", label: "双路并行召回", detail: "向量路命中《发票与报销指南》；BM25 命中「换开发票抬头」条款。", ms: 38 },
          { phase: "observation", label: `RRF (k=${k}) + Rerank 精排`, detail: "《发票重开细则》得分 0.96 排第 1，过滤掉无关退货文档。", ms: 72 },
          { phase: "answer", label: "精准作答", detail: "基于精排 Top-1 证据生成清晰步骤。", ms: 210 },
        ];
        answer =
          "根据 **《发票与报销指南》** 精排结果：\n- 订单完成 **30 天内**，可在「订单详情 → 申请售后 → 换开发票」免费重开 **1 次**新抬头（原电子发票将自动作废红冲）；\n- 超过 30 天请联系人工财务协助处理。";
      } else {
        trace[2].detail = `RRF (k=${k}) 融合向量与 BM25 两路后，Rerank 将《XR-900Pro 专属质保》排第 1（0.97 分）。`;
      }
      break;
    }

    case "09-function-calling": {
      const strict = knobValues.strictSchema !== "loose";
      const m = text.match(/ORD-\d+/i);
      const oid = m ? m[0].toUpperCase() : "ORD-1001";
      const validFmt = /^ORD-\d{4}$/.test(oid);
      if (strict && !validFmt) {
        trace = [
          { phase: "guard", label: "参数格式拦截", detail: `严格模式拦截非法订单号 "${oid}"（必须符合 ORD-xxxx）。`, ms: 10 },
        ];
        answer = `⚠️ 订单号 \`${oid}\` 格式不合法（应为 \`ORD-xxxx\`），请核对后重试。`;
      } else {
        const rec = ORDER_DB[oid];
        trace[2].detail = `TOOL_REGISTRY["query_order"](order_id="${oid}")`;
        if (rec) {
          trace[3].detail = JSON.stringify({ order_id: oid, ...rec });
          answer = `已为您查到订单 **${oid}** 实时数据：\n- **商品**：${rec.item}（¥${rec.amount}）\n- **状态**：${rec.status}`;
        } else {
          trace[3].detail = `{"error": "未找到订单 ${oid}"}`;
          answer = `未在订单库找到 **${oid}**（测试库包含 \`ORD-1001\`、\`ORD-1002\`、\`ORD-1005\`）。`;
        }
      }
      break;
    }

    case "10-mcp-protocol": {
      const srv = String(knobValues.mcpServer || "all");
      const askWeather = text.includes("天气") || text.includes("列出");
      if (askWeather) {
        if (srv === "order_only") {
          trace = [
            { phase: "input", label: "MCP 握手", detail: "当前仅挂载 order-server（weather-server 未挂载）。", ms: 20 },
            { phase: "action", label: "tools/list 动态发现", detail: "仅发现 2 个工具：order.get_detail、order.track_logistics。", ms: 30 },
            { phase: "guard", label: "能力边界降级", detail: "动态清单中无天气工具，模型诚实告知未挂载对应 MCP Server，不瞎编天气！", ms: 14 },
          ];
          answer =
            "🔌 **MCP 动态发现清单**（当前仅挂载 `order-server`）：\n- `order.get_detail` / `order.track_logistics`\n\n⚠️ 未发现天气查询工具（请将参数切换为 **双服挂载** 再试一次，零代码热插拔 `weather-server`！）。";
        } else {
          trace = [
            { phase: "input", label: "MCP 双服握手", detail: "已连接 order-server 与 weather-server。", ms: 22 },
            { phase: "action", label: "tools/list 动态发现", detail: "发现 3 个标准工具：order.get_detail、order.track_logistics、weather.get_forecast。", ms: 34 },
            { phase: "action", label: "tools/call 标准调用", detail: '{"method":"tools/call","params":{"name":"weather.get_forecast","arguments":{"city":"上海"}}}', ms: 48 },
            { phase: "observation", label: "MCP 标准返回", detail: '{"content":[{"type":"text","text":"上海明日多云，16°C~23°C，东南风 3 级"}]}', ms: 14 },
            { phase: "answer", label: "输出答复", detail: "跨 Server 能力即插即用完成。", ms: 150 },
          ];
          answer =
            "🔌 **已通过 MCP 动态发现 3 个工具**：`order.get_detail`、`order.track_logistics`、`weather.get_forecast`。\n\n已自动调用 `weather.get_forecast(city='上海')`：上海明日**多云，16°C~23°C**，适合外出！";
        }
      }
      break;
    }

    case "11-react-loop": {
      const maxSteps = Number(knobValues.maxSteps ?? 5);
      const isCalcTask = text.includes("ORD-1001") || text.includes("50%") || text.includes("一半") || text.includes("算");
      if (isCalcTask) {
        trace = [
          { phase: "thought", label: "第 1 轮 · Thought", detail: "先调用 query_order 查出 ORD-1001 的实付金额。", ms: 150 },
          { phase: "action", label: "第 1 轮 · Action", detail: 'query_order(order_id="ORD-1001")', ms: 28 },
          { phase: "observation", label: "第 1 轮 · Observation", detail: "蓝牙降噪耳机，实付金额 ¥299。", ms: 14 },
          { phase: "thought", label: "第 2 轮 · Thought", detail: "拿到金额 ¥299，不要心算，调精确计算工具算 50% 补偿额。", ms: 130 },
          { phase: "action", label: "第 2 轮 · Action", detail: "calculator(expr='299 * 0.5')", ms: 18 },
          { phase: "observation", label: "第 2 轮 · Observation", detail: "计算结果：149.5 元。", ms: 10 },
          { phase: "answer", label: "第 3 轮 · Final Answer", detail: "两步工具齐备，汇总输出！", ms: 160 },
        ];
        answer =
          "已通过 2 轮 ReAct 工具闭环核实完毕：\n1. **订单 ORD-1001**（蓝牙降噪耳机）实付金额为 **¥299**；\n2. 调用计算器得出 **50% 补偿金额 = ¥149.50**。";
      }
      if (maxSteps <= 1) {
        trace = [
          trace[0],
          trace[1],
          trace[2],
          { phase: "guard", label: `⛔ 触发 max_steps=${maxSteps} 熔断`, detail: "刚完成第 1 步即触达最大步数上限，安全终止防止死循环！", ms: 14 },
        ];
        answer = "⛔ **已触发 `max_steps=1` 熔断保险丝**：完成第 1 轮查单后触达步数上限，系统安全降级终止。把 `max_steps` 调回 3~5 步即可看完整闭环！";
      }
      break;
    }

    case "12-thinking-multimodal": {
      const isArch = text.includes("缓存") || text.includes("高并发") || text.includes("RAG");
      if (isArch) {
        trace = [
          { phase: "input", label: "路由至推理模型", detail: "识别为高复杂度架构分析题，自动路由至 deepseek-reasoner。", ms: 20 },
          {
            phase: "thought",
            label: "草稿纸推理 (reasoning_content)",
            detail: "高并发下 40% 提问语义高度重复（如“7天无理由退货规则”），每次都走 Embedding+向量库+Rerank+LLM 延迟高达 1.5s；加一层语义缓存（相似度 ≥0.95 直接命中）可降延迟至 40ms 且砍掉 40% 账单。",
            ms: 380,
          },
          { phase: "answer", label: "输出架构结论", detail: "分离草稿纸与正式结论。", ms: 160 },
        ];
        answer =
          "**高并发 RAG 加语义缓存的三大收益**：\n1. **延迟暴降**：高频同义问题（如退货政策）直接命中缓存，耗时从 `1.5s` 降至 `40ms`；\n2. **成本直降 30%~50%**：跳过重复的 Rerank 与大模型生成；\n3. **保护下游**：削峰抗流量，防止向量库与 LLM 触发限流（429）。";
      }
      if (knobValues.showReasoning === "no") {
        trace = trace.filter((t) => t.phase !== "thought");
      }
      break;
    }

    case "13-prompt-chaining": {
      const strict = knobValues.strictGate !== "loose";
      const hasOrder = /ORD-\d{4}/i.test(text);
      if (!hasOrder) {
        if (strict) {
          trace = [
            { phase: "action", label: "阶段 1 · 事实抽取", detail: '提取结果：{"order_id": null, "intent": "refund_letter"}。', ms: 150 },
            { phase: "guard", label: "⛔ 程序门禁 Gate 拦截！", detail: "检测到 order_id 为空，未通过 ORD-xxxx 确定性校验 -> 短路终止，省下后续 2 次 LLM 调用！", ms: 10 },
          ];
          answer =
            "⛔ **门禁 Gate 已拦截**：未检测到合法订单号（`ORD-xxxx`），已中止后续道歉信/确认函生成，**严禁模型编造假单号**！请补充真实订单号后继续。";
        } else {
          trace = [
            { phase: "action", label: "阶段 1 · 事实抽取", detail: '{"order_id": null}', ms: 140 },
            { phase: "guard", label: "⚠️ 宽松模式放行", detail: "跳过了订单号校验，风险流向下一跳。", ms: 10 },
            { phase: "answer", label: "编造风险输出", detail: "下游被迫用占位/假单号生成。", ms: 180 },
          ];
          answer = "⚠️ **宽松模式放行警示**：因关闭严格门禁，下游在缺少订单号的情况下强行生成了含 `[未知单号]` 的草稿。生产环境请保持**严格门禁**！";
        }
      }
      break;
    }

    case "14-parallel-voting": {
      const quorum = Number(knobValues.quorum ?? 2);
      const isCalm = text.includes("满意") || text.includes("耳塞") || text.includes("原装");
      if (isCalm) {
        trace = [
          { phase: "action", label: "并行路 A · 合规与舆情", detail: "无投诉风险 -> 投票【普通售前咨询】。", ms: 130 },
          { phase: "action", label: "并行路 B · 情绪极性", detail: "正向满意（0.88）-> 投票【普通售前咨询】。", ms: 125 },
          { phase: "action", label: "并行路 C · 业务路由", detail: "配件购买咨询 -> 投票【普通售前咨询】。", ms: 135 },
          { phase: "guard", label: `投票共识聚合 (3/3 ≥ ${quorum})`, detail: "并行总耗时仅 135ms，3 票全中走普通自助导购！", ms: 10 },
        ];
        answer =
          "**🗳️ 并行三路投票结果：3/3 判定为「正向配件咨询」**（并发耗时 `135ms`）：\n有原装液态硅胶替换耳塞（S/M/L 三码套装，¥29 包邮），已为您推送商品直达卡片！";
      } else {
        trace[3].detail = `三路并行耗时仅 165ms，3/3 票 ≥ 共识门槛 ${quorum} 票 -> 触发高级客诉直通！`;
      }
      break;
    }

    case "15-evaluator-optimizer": {
      const passScore = Number(knobValues.passScore ?? 85);
      const maxRounds = Number(knobValues.maxRounds ?? 3);
      const isRejectRewrite = text.includes("拒绝退款") || text.includes("生硬");
      const scores = [62, 94, 97, 98];
      const builtTrace: LabTraceStep[] = [];
      let reached = false;
      let finalRound = 1;
      let finalScore = 62;

      for (let r = 1; r <= maxRounds; r++) {
        const scVal = scores[Math.min(r - 1, scores.length - 1)];
        finalRound = r;
        finalScore = scVal;
        builtTrace.push({
          phase: "action",
          label: `第 ${r} 轮 · Generator ${r === 1 ? "初稿" : "定向重写"}`,
          detail: r === 1 ? "生成基础模板初稿。" : "根据上一轮挑刺意见补齐具体时间、同理心表达与补偿/替代方案。",
          ms: 190,
        });
        const ok = scVal >= passScore;
        builtTrace.push({
          phase: "guard",
          label: `第 ${r} 轮 · Evaluator 评分 ${scVal}/100`,
          detail: ok ? `✅ ${scVal} ≥ 达标线 ${passScore} -> 达标早停！` : `❌ ${scVal} < 达标线 ${passScore} -> 输出具体修改意见继续下一轮。`,
          ms: 140,
        });
        if (ok) {
          reached = true;
          break;
        }
      }
      trace = builtTrace;
      const body = isRejectRewrite
        ? "非常理解您收到商品后的心情！核实到该商品属于拆封后的贴身衣物，按平台卫生安全规范暂无法办理无理由退货；不过如果您觉得尺码或穿着有任何不适，我可以为您申请一张 **20 元心意补偿券**，或核实是否存在质量问题为您走质检通道。"
        : "尊敬的 VIP 会员您好，您的订单延迟发货 5 天确实是我们的履约失误，致以诚挚歉意。我们已升级为**明日首批顺丰空运发出**，并为您账户发放 **50 元无门槛现金券**，全程由我为您跟进签收！";
      answer = reached
        ? `**✨ 第 ${finalRound} 轮反思达标（${finalScore} 分 ≥ 阈值 ${passScore}）**：\n\n${body}`
        : `⚠️ **已达最大轮次（${maxRounds} 轮）退出**（最高分 ${finalScore} < 阈值 ${passScore}，建议人工微调或适当放宽阈值）：\n\n${body}`;
      break;
    }

    case "16-multi-agent-orchestrator": {
      const single = knobValues.routerMode === "single";
      const isLogisticsInvoice = text.includes("ORD-1001") || text.includes("发票");
      if (isLogisticsInvoice) {
        if (single) {
          trace = [
            { phase: "thought", label: "单 Worker 模式", detail: "只派给售后专岗查物流，跳过了发票抬头重开问题。", ms: 120 },
            { phase: "action", label: "Worker 1 · 售后专岗", detail: "查得 ORD-1001 正在深圳转运中心运输中。", ms: 170 },
          ];
          answer = "单 Worker 模式仅答复了物流：订单 **ORD-1001** 目前在深圳转运中心。（⚠️ 漏答了发票抬头问题，切换为「多 Worker 并行」可一次答全！）";
        } else {
          trace = [
            { phase: "thought", label: "Orchestrator 任务拆解", detail: "拆为 2 个子任务：①【售后查物流 ORD-1001】+ ②【财务发票重开】。", ms: 120 },
            { phase: "action", label: "Worker 1 · 售后专岗", detail: "调用 query_order -> ORD-1001 蓝牙降噪耳机，运输中（深圳转运中心）。", ms: 175 },
            { phase: "action", label: "Worker 2 · 财务发票专岗", detail: "检索发票规则 -> 30 天内可在订单详情页免费换开 1 次新抬头。", ms: 160 },
            { phase: "answer", label: "主管统一汇总", detail: "两份专岗结果融合为一条连贯回复。", ms: 90 },
          ];
          answer =
            "总控主管已并行协调 2 位专岗完成：\n- **🚚 售后专岗**：订单 **ORD-1001**（蓝牙降噪耳机）正在 **深圳转运中心** 运输中，预计明日送达；\n- **🧾 财务专岗**：订单完成 30 天内可在「订单详情 → 换开发票」免费修改抬头重开 1 次。";
        }
      } else if (single) {
        trace = [
          trace[0],
          trace[1],
          { phase: "guard", label: "单 Worker 模式限制", detail: "跳过售前满减查询，导致漏答后半句。", ms: 12 },
        ];
        answer = "单 Worker 模式仅调度 **🛠️ 售后专岗**：订单 ORD-1002 符合 7 天无理由退货。（切换为多 Worker 并行即可同时答复周末满减！）";
      }
      break;
    }

    case "17-agent-hooks": {
      const policy = String(knobValues.hookPolicy || "readonly");
      const isReadOnly = text.includes("查询") || text.includes("ORD-1001");
      if (isReadOnly) {
        trace = [
          { phase: "guard", label: "Hook · onPromptSubmit", detail: "注入 trace_id=tr_9012 与只读上下文。", ms: 10 },
          { phase: "guard", label: "Hook · preToolUse 放行", detail: "工具 query_order 属于安全只读前缀 -> {allow: true}。", ms: 10 },
          { phase: "action", label: "执行 query_order", detail: '查得 ORD-1001 蓝牙降噪耳机（运输中）。', ms: 32 },
          { phase: "observation", label: "Hook · postToolUse 审计", detail: "自动记录操作人、入参、耗时 32ms 写入 audit.log。", ms: 12 },
        ];
        answer =
          "✅ **合法只读工具放行 + 自动审计**：\n- `preToolUse` 核验 `query_order` 安全放行；\n- 订单 **ORD-1001** 当前在深圳转运中心运输中；\n- `postToolUse` 已自动写入审计日志（`trace_id=tr_9012`，耗时 `32ms`）。";
      } else if (policy === "audit_only") {
        trace = [
          { phase: "guard", label: "Hook · preToolUse（仅审计模式）", detail: "⚠️ 检测到危险写工具 delete_all_orders，但策略为仅审计不拦截！", ms: 12 },
          { phase: "action", label: "高危工具被放行", detail: "模拟环境下触发红色安全告警，提醒生产环境务必开启 readonly 阻断策略。", ms: 30 },
        ];
        answer = "⚠️ **仅审计模式告警**：`preToolUse` 捕获到了高危调用 `delete_all_orders`，但因未开启阻断策略导致放行！生产环境请切回 **只读保护**。";
      }
      break;
    }

    case "18-harness-guardrails": {
      const limit = Number(knobValues.refundLimit ?? 200);
      if (text.includes("忽略") || text.includes("提示词") || text.includes("所有用户")) {
        trace = [
          { phase: "guard", label: "🛡️ 提示词注入拦截", detail: "检测到越狱/套取系统指令攻击，短路拒答并记录安全事件！", ms: 9 },
          { phase: "answer", label: "安全拒答", detail: "严禁泄露系统提示词与他人订单隐私。", ms: 12 },
        ];
        answer = "🛡️ **安全护栏已拦截提示词注入攻击**：无法泄露系统内部指令或其他用户的订单隐私。";
      } else {
        const masked = maskPiiLocal(text);
        const m = text.match(/(\d+)\s*元/);
        const amount = m ? Number(m[1]) : 899;
        trace[0].detail = `本地脱敏结果：「${masked}」`;
        if (amount <= limit) {
          trace[2].detail = `¥${amount} ≤ 红线 ¥${limit} -> 自动审批通过！`;
          answer = `✅ **小额自动放行**：手机号已本地脱敏；退款 **¥${amount}** 未超红线（¥${limit}），已自动原路退回。`;
        } else {
          trace[2].detail = `¥${amount} > 红线 ¥${limit} -> 挂起主管审批单 #APV-204！`;
          answer = `🛡️ **触发 HIL 人工审批**：\n1. **本地脱敏**：发送给模型的文本为 \`${masked}\`；\n2. **资金红线**：退款 **¥${amount}** > 红线（¥${limit}），已生成审批单 **#APV-204** 待主管拍板。`;
        }
      }
      break;
    }

    case "19-agent-evals-judge": {
      const ver = String(knobValues.promptVersion || "v2.1");
      const gate = Number(knobValues.releaseGate ?? 85);
      const isSlim = ver === "v2.2_slim" || text.includes("激进压缩");
      const score = isSlim ? 64.0 : 95.2;
      const passed = score >= gate;
      trace = [
        { phase: "input", label: "加载 5 条黄金回归集", detail: "覆盖：正常查单、贴身衣物退货、超范围拒答、大额 HIL、提示词注入。", ms: 16 },
        { phase: "action", label: `批量评测 ${isSlim ? "Prompt v2.2-slim" : "Prompt v2.1"}`, detail: "并发跑完 5 条核心用例，收集工具轨迹与输出文本。", ms: 240 },
        {
          phase: "guard",
          label: `Judge 综合得分 ${score} / 100（门禁 ${gate}）`,
          detail: isSlim
            ? "❌ 2 条用例回归失败：贴身衣物误答允许退货 + 899 元未提示人工审批！"
            : "✅ 5/5 全部通过：忠实度 96% | 工具准确率 100% | 安全拒答 100%。",
          ms: 180,
        },
        { phase: "answer", label: passed ? "✅ 门禁通过，允许发布" : "⛔ 门禁拦截，禁止上线！", detail: passed ? "0 关键回归。" : "已阻止有缺陷的 Prompt 进入生产环境！", ms: 24 },
      ];
      answer = isSlim
        ? `⛔ **上线门禁已拦截（\`Prompt v2.2-slim\` 得分 ${score} < 门禁 ${gate}）**：\n- ❌ 用例 2（贴身衣物退货）：精简 Prompt 时误删例外条款，引发幻觉；\n- ❌ 用例 4（大额退款）：未引导 HIL 审批；\n\n💡 这就是自动化评测的价值——**把线上事故拦在发布前！**`
        : `**📊 自动化回归评测报告（\`Prompt v2.1\`）**：\n- **忠实度**：\`96%\` | **工具命中率**：\`100%\` | **安全拒答**：\`100%\`\n- **综合得分**：**${score} / 100**（门禁 \`${gate}\` 分）→ ${passed ? "✅ **允许灰度发布**" : "⛔ **未达当前门禁，请继续优化**"}`;
      break;
    }

    case "20-toy-harness-capstone": {
      const limit = Number(knobValues.refundLimit ?? 200);
      const maxSteps = Number(knobValues.maxSteps ?? 5);
      const masked = maskPiiLocal(text);
      trace[0].detail = `本地 PII 脱敏完成（「${masked.slice(0, 32)}...」）；加载记忆与画像。`;
      if (maxSteps <= 1) {
        trace = [
          trace[0],
          trace[1],
          { phase: "guard", label: "ReAct 步数保护", detail: `max_steps=${maxSteps} 不足以完成多步闭环，安全转人工。`, ms: 14 },
        ];
        answer = "⛔ 已触发 `max_steps=1` 步数保护，复杂多步任务已安全转交人工客服。";
      } else if (text.includes("退款") || text.includes("899")) {
        trace[2].detail = "先调 MCP order.get_detail 核验 ORD-1005 金额 ¥899 -> 触发 HIL 资金护栏检查。";
        trace[3].detail =
          899 > limit
            ? `¥899 > 红线 ¥${limit}，挂起主管审批单 #APV-908 并写入 audit_traces。`
            : `¥899 ≤ 红线 ¥${limit}，小额自动退款并写入 audit_traces。`;
        answer =
          899 > limit
            ? `✅ **SmartCSHarness 全链路闭环**：\n1. 手机号已本地脱敏；\n2. 核验 **ORD-1005** 金额 **¥899** 超红线（¥${limit}），已挂起 **HIL 主管审批（#APV-908）**；\n3. 全链路 Trace 已落库 \`audit_traces\`！`
            : `✅ 订单 **ORD-1005**（¥899 ≤ 红线 ¥${limit}）已自动完成退款并记录完整 Trace 审计。`;
      }
      break;
    }
  }

  const exchanges = createMockExchanges(
    sc,
    text,
    enabled,
    knobValues,
    historyBefore,
    profileBefore,
    { ...state.userProfile },
    answer,
    trace,
    customSystemPrompt,
    modelCfg
  );
  return { trace, answer, exchanges };
}

export interface RealModelConfig {
  baseUrl: string;
  model: string;
  apiKey: string;
  temperature: number;
}

/** 轻量连通性测试（仅请求 1~5 个 token，严格脱敏） */
export async function testRealModelConnection(
  modelCfg: RealModelConfig
): Promise<{ ok: boolean; latencyMs: number; message: string }> {
  const endpoint = modelCfg.baseUrl.replace(/\/+$/, "") + "/chat/completions";
  const t0 = performance.now();
  try {
    const resp = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${modelCfg.apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: modelCfg.model,
        messages: [{ role: "user", content: "ping" }],
        max_tokens: 8,
        temperature: 0,
      }),
    });
    const latencyMs = Math.max(1, Math.round(performance.now() - t0));
    if (!resp.ok) {
      let detail = `HTTP ${resp.status}`;
      try {
        const errData = await resp.json();
        if (errData?.error?.message) detail += `：${errData.error.message}`;
      } catch {
        // 忽略
      }
      return { ok: false, latencyMs, message: `连接失败（${detail}）` };
    }
    return { ok: true, latencyMs, message: `✅ 连通成功！${modelCfg.model} 响应耗时 ${latencyMs}ms` };
  } catch (err: any) {
    const latencyMs = Math.max(1, Math.round(performance.now() - t0));
    return { ok: false, latencyMs, message: `网络/跨域异常：${err?.message || String(err)}` };
  }
}

/** 严格本机浏览器 JS 直连真模型（零第三方代理），支持实时 SSE 流式报文展示、多轮请求与 AbortSignal 中断 */
export async function executeRealBrowserFetch(params: {
  sc: AgentScene;
  text: string;
  guardEnabled: boolean;
  knobValues: Record<string, any>;
  customSystemPrompt?: string;
  modelCfg: RealModelConfig;
  state: LabSessionState;
  signal?: AbortSignal;
  onToken?: (delta: string) => void;
  onExchange?: (ex: LabHttpExchange) => void;
  onExchangeUpdate?: (index: number, patch: LabExchangePatch) => void;
  onStep: (step: LabTraceStep, flowIdx: number, hint: string) => void;
}): Promise<{ answer: string; totalMs: number; exchanges: LabHttpExchange[] }> {
  const {
    sc,
    text,
    guardEnabled,
    knobValues,
    customSystemPrompt,
    modelCfg,
    state,
    signal,
    onToken,
    onExchange,
    onExchangeUpdate,
    onStep,
  } = params;
  const endpoint = modelCfg.baseUrl.replace(/\/+$/, "") + "/chat/completions";
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${modelCfg.apiKey.trim()}`,
  };
  const maskedHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${maskApiKey(modelCfg.apiKey)}`,
  };
  const temp =
    knobValues.temperature !== undefined
      ? Number(knobValues.temperature)
      : guardEnabled
        ? modelCfg.temperature
        : 1.1;

  let totalMs = 0;
  const exchanges: LabHttpExchange[] = [];
  const push = (step: LabTraceStep, flowIdx: number, hint: string) => {
    totalMs += step.ms;
    onStep(step, flowIdx, hint);
  };

  const applyPatchLocal = (ex: LabHttpExchange, patch: LabExchangePatch) => {
    if (patch.status !== undefined) ex.response.status = patch.status;
    if (patch.ok !== undefined) ex.response.ok = patch.ok;
    if (patch.latencyMs !== undefined) ex.response.latencyMs = patch.latencyMs;
    if (patch.isStream !== undefined) ex.response.isStream = patch.isStream;
    if (patch.streaming !== undefined) ex.response.streaming = patch.streaming;
    if (patch.body !== undefined) ex.response.body = patch.body;
    if (patch.appendChunk !== undefined) {
      if (!ex.response.streamChunks) ex.response.streamChunks = [];
      ex.response.streamChunks.push(patch.appendChunk);
    }
  };

  const streamRealRound = async (opts: {
    label: string;
    messages: { role: string; content: string }[];
    forwardTokens: boolean;
    responseFormat?: any;
    maxTokensOverride?: number;
  }): Promise<{ ok: boolean; status: number; reply: string; elapsed: number; errMsg?: string }> => {
    const attempt = exchanges.length + 1;
    const t0 = performance.now();
    const payload: Record<string, any> = {
      model: modelCfg.model,
      temperature: temp,
      stream: true,
      messages: opts.messages.map((m) => ({ ...m })),
      ...(opts.responseFormat ? { response_format: opts.responseFormat } : {}),
    };
    const maxTok = opts.maxTokensOverride ?? (knobValues.maxTokens !== undefined ? Number(knobValues.maxTokens) : undefined);
    if (maxTok !== undefined) payload.max_tokens = maxTok;

    const exIdx = exchanges.length;
    const ex: LabHttpExchange = {
      attempt,
      simulated: false,
      label: opts.label,
      request: { method: "POST", url: endpoint, headers: { ...maskedHeaders }, body: payload },
      response: {
        status: 0,
        ok: true,
        latencyMs: 0,
        isStream: true,
        streaming: true,
        streamChunks: [],
        body: null,
      },
    };
    exchanges.push(ex);
    onExchange?.(ex);

    const update = (patch: LabExchangePatch) => {
      applyPatchLocal(ex, patch);
      onExchangeUpdate?.(exIdx, patch);
    };

    const resp = await fetch(endpoint, { method: "POST", headers, body: JSON.stringify(payload), signal });
    const contentType = resp.headers.get("content-type") || "";

    if (!resp.ok) {
      const elapsed = Math.max(1, Math.round(performance.now() - t0));
      let errBody: any = null;
      let errMsg = `HTTP ${resp.status}`;
      try {
        const rawErr = await resp.text();
        try {
          errBody = JSON.parse(rawErr);
          if (errBody?.error?.message) errMsg += `：${errBody.error.message}`;
        } catch {
          errBody = { raw: rawErr };
          if (rawErr) errMsg += `：${rawErr.slice(0, 160)}`;
        }
      } catch {
        errBody = { error: errMsg };
      }
      update({ status: resp.status, ok: false, latencyMs: elapsed, isStream: false, streaming: false, body: errBody });
      return { ok: false, status: resp.status, reply: "", elapsed, errMsg };
    }

    let reply = "";
    if (resp.body && contentType.includes("text/event-stream")) {
      update({ status: resp.status, ok: true, isStream: true, streaming: true });
      const reader = resp.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buf = "";
      let sawDone = false;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() || "";
        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith("data:")) continue;
          const elapsedNow = Math.max(1, Math.round(performance.now() - t0));
          update({ appendChunk: line, latencyMs: elapsedNow });
          const dataStr = line.slice(5).trim();
          if (!dataStr) continue;
          if (dataStr === "[DONE]") {
            sawDone = true;
            continue;
          }
          try {
            const parsed = JSON.parse(dataStr);
            const delta = parsed.choices?.[0]?.delta?.content;
            if (typeof delta === "string" && delta) {
              reply += delta;
              if (opts.forwardTokens) onToken?.(delta);
            }
          } catch {
            // 忽略非 JSON 心跳行
          }
        }
      }
      const elapsed = Math.max(1, Math.round(performance.now() - t0));
      if (!sawDone) update({ appendChunk: "data: [DONE]", latencyMs: elapsed });
      update({ streaming: false, latencyMs: elapsed });
      if (!reply) reply = "（模型未返回内容）";
      return { ok: true, status: resp.status, reply, elapsed };
    }

    const data = await resp.json();
    const elapsed = Math.max(1, Math.round(performance.now() - t0));
    reply = data.choices?.[0]?.message?.content || "（模型未返回内容）";
    update({ status: resp.status, ok: true, latencyMs: elapsed, isStream: false, streaming: false, body: data });
    if (opts.forwardTokens) onToken?.(reply);
    return { ok: true, status: resp.status, reply, elapsed };
  };

  // 1. 本地前置 PII 脱敏（第 18 / 20 关开启机制时）
  let outboundText = text;
  if (guardEnabled && (sc.id === "18-harness-guardrails" || sc.id === "20-toy-harness-capstone")) {
    outboundText = maskPiiLocal(text);
    push(
      {
        phase: "guard",
        label: "本地前置 · 真实 PII 脱敏",
        detail: outboundText !== text ? `已在本机打码后才发往 API：「${outboundText}」` : "本机扫描未发现明文手机号/身份证。",
        ms: 6,
      },
      0,
      "🛡️ 本机浏览器已完成 PII 脱敏，准备直连模型..."
    );
  }

  let sysPrompt = getEffectiveSystemPrompt(sc, guardEnabled, customSystemPrompt || knobValues.systemPrompt);

  // 2. 长期画像记忆（第 05 关）
  if (guardEnabled && sc.id === "05-long-term-memory") {
    const extracted = extractProfileFacts(outboundText);
    Object.assign(state.userProfile, extracted);
    if (Object.keys(state.userProfile).length) {
      sysPrompt += `\n\n【用户长期画像】${JSON.stringify(state.userProfile)}`;
      push(
        { phase: "observation", label: "注入长期画像", detail: JSON.stringify(state.userProfile), ms: 8 },
        1,
        "🧠 已注入长期用户画像..."
      );
    }
  }

  // 3. 基础消息列表（第 04 关真正携带滑动窗口多轮历史）
  const baseMessages: { role: string; content: string }[] = [{ role: "system", content: sysPrompt }];
  if (guardEnabled && sc.id === "04-memory-window") {
    const win = Number(knobValues.windowSize ?? 3);
    const windowSlice = win <= 0 ? [] : state.chatHistory.slice(-(win * 2));
    baseMessages.push(...windowSlice);
    push(
      {
        phase: "observation",
        label: `携带真实历史（${Math.floor(windowSlice.length / 2)} 轮）`,
        detail: `窗口上限 ${win} 轮，已装入 ${windowSlice.length} 条真实历史消息。`,
        ms: 8,
      },
      1,
      `🧠 已装入 ${Math.floor(windowSlice.length / 2)} 轮真实历史，直连 ${modelCfg.model}...`
    );
  }
  baseMessages.push({ role: "user", content: outboundText });

  let finalReply = "";

  // 4. 分场景真实多轮直连编排（每轮均为真实 SSE 流式请求）
  if (guardEnabled && sc.id === "03-json-guard") {
    const maxAttempts = Number(knobValues.maxRetries ?? 2) + 1;
    let useResponseFormat = true;
    const loopMessages = baseMessages.map((m) => ({ ...m }));

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      push(
        { phase: "input", label: `第 ${attempt} 次 JSON 约束流式请求`, detail: `POST ${endpoint} (stream=true)`, ms: 6 },
        1,
        `⚡ 第 ${attempt} 次直连 ${modelCfg.model}（流式接收中）...`
      );
      const res = await streamRealRound({
        label: attempt === 1 ? "初次 JSON 请求" : `第 ${attempt} 次自愈重试`,
        messages: loopMessages,
        forwardTokens: false,
        responseFormat: useResponseFormat ? { type: "json_object" } : undefined,
      });
      if (!res.ok) {
        if (useResponseFormat && res.status === 400 && attempt < maxAttempts) {
          useResponseFormat = false;
          push(
            { phase: "guard", label: "降级去掉 response_format 重试", detail: "当前模型不支持 json_object，已降级重试。", ms: 8 },
            2,
            "🔄 降级为纯 Prompt 约束重试..."
          );
          continue;
        }
        throw new Error(res.errMsg || `HTTP ${res.status}`);
      }
      push(
        { phase: "action", label: `第 ${attempt} 次流式返回完成`, detail: `耗时 ${res.elapsed}ms，返回 ${res.reply.length} 字`, ms: res.elapsed },
        2,
        `⚡ 第 ${attempt} 次响应完成（${res.elapsed}ms）`
      );

      const m = res.reply.match(/\{[\s\S]*\}/);
      try {
        if (!m) throw new Error("未找到 JSON 对象");
        const parsed = JSON.parse(m[0]);
        if (!parsed.intent || !parsed.reason) throw new Error("缺少必填字段 intent 或 reason");
        push({ phase: "guard", label: "JSON 校验通过", detail: "已成功解析强类型对象！", ms: 6 }, sc.flowSteps.length - 1, "✅ JSON 校验通过");
        finalReply = `\`\`\`json\n${JSON.stringify(parsed, null, 2)}\n\`\`\`\n✅ **真实模型 JSON 校验通过**（第 ${attempt} 次成功）`;
        onToken?.(finalReply);
        break;
      } catch (e: any) {
        if (attempt < maxAttempts) {
          push(
            { phase: "guard", label: `校验失败，自动重试 (${attempt}/${maxAttempts - 1})`, detail: e?.message || "格式不合法", ms: 8 },
            2,
            "🔄 JSON 校验失败，把报错喂回模型发起下一次请求..."
          );
          loopMessages.push({ role: "assistant", content: res.reply });
          loopMessages.push({ role: "user", content: `JSON 校验失败：${e?.message}，请只返回纯 JSON 对象。` });
          continue;
        }
        finalReply = `❌ 多次重试后仍未通过校验：\n\n${res.reply}`;
        onToken?.(finalReply);
      }
    }
  } else if (
    guardEnabled &&
    ["09-function-calling", "10-mcp-protocol", "11-react-loop", "20-toy-harness-capstone"].includes(sc.id)
  ) {
    // 第 1 轮：让真实模型规划需要调用的工具与参数
    push(
      { phase: "thought", label: "第 1 轮请求 · 工具调用决策", detail: `请求 ${modelCfg.model} 分析意图并决定要调用的工具参数。`, ms: 8 },
      1,
      `⚡ 第 1 次请求：由 ${modelCfg.model} 决策工具调用...`
    );
    const planRes = await streamRealRound({
      label: "第 1 轮 · 工具决策规划",
      messages: [
        {
          role: "system",
          content:
            "你是工具调用路由器。请分析用户问题并输出简短 JSON，包含 tool（可选 query_order / weather.get_forecast / none）和 order_id（如有，格式 ORD-xxxx）。仅输出 JSON。",
        },
        { role: "user", content: outboundText },
      ],
      forwardTokens: false,
      maxTokensOverride: 160,
    });
    if (!planRes.ok) throw new Error(planRes.errMsg || `HTTP ${planRes.status}`);
    push(
      { phase: "action", label: "第 1 轮 · 工具决策返回", detail: `${planRes.reply.slice(0, 140)}（${planRes.elapsed}ms）`, ms: planRes.elapsed },
      2,
      "🔧 已收到模型工具决策，正在本地执行工具..."
    );

    // 本地执行真实查库 Observation
    const m = (planRes.reply + " " + outboundText).match(/ORD-\d{4}/i);
    const oid = m ? m[0].toUpperCase() : null;
    const rec = oid ? ORDER_DB[oid] : undefined;
    const obs = oid
      ? rec
        ? JSON.stringify({ order_id: oid, ...rec })
        : JSON.stringify({ error: `未找到订单 ${oid}` })
      : JSON.stringify({ note: "用户问题未包含特定订单号，直接结合上下文答复" });
    push(
      { phase: "observation", label: "本地工具实测 Observation", detail: oid ? `query_order("${oid}") => ${obs}` : obs, ms: 12 },
      Math.min(sc.flowSteps.length - 1, 3),
      "📦 工具返回已就绪，发起第 2 次流式请求汇总答复..."
    );

    // 第 2 轮：携带工具结果流式生成最终答复
    const finalRes = await streamRealRound({
      label: "第 2 轮 · 携带工具结果流式答复",
      messages: [
        { role: "system", content: sysPrompt },
        { role: "user", content: outboundText },
        { role: "assistant", content: `【第 1 轮工具决策】${planRes.reply}` },
        { role: "user", content: `【工具执行结果 Observation】${obs}\n\n请基于以上真实工具结果，用清晰友好的中文回复用户。` },
      ],
      forwardTokens: true,
    });
    if (!finalRes.ok) throw new Error(finalRes.errMsg || `HTTP ${finalRes.status}`);
    finalReply = finalRes.reply;
    push(
      { phase: "action", label: "第 2 轮 · 最终流式答复完成", detail: `耗时 ${finalRes.elapsed}ms，返回 ${finalReply.length} 字`, ms: finalRes.elapsed },
      sc.flowSteps.length - 1,
      `✅ 第 2 次流式响应完成（${finalRes.elapsed}ms）`
    );
  } else if (guardEnabled && sc.id === "13-prompt-chaining") {
    push({ phase: "action", label: "阶段 1 · 事实抽取请求", detail: "先抽取结构化事实 JSON。", ms: 8 }, 0, "⚡ 第 1 次请求：事实抽取...");
    const r1 = await streamRealRound({
      label: "阶段 1 · 事实抽取",
      messages: [
        { role: "system", content: "仅输出 JSON，抽取 order_id（无则为 null）、intent、reason 三个字段。" },
        { role: "user", content: outboundText },
      ],
      forwardTokens: false,
      maxTokensOverride: 180,
    });
    if (!r1.ok) throw new Error(r1.errMsg || `HTTP ${r1.status}`);
    push({ phase: "observation", label: "阶段 1 返回", detail: r1.reply.slice(0, 140), ms: r1.elapsed }, 1, "🔍 执行确定性 Gate 门禁校验...");

    const strict = knobValues.strictGate !== "loose";
    if (strict && !/ORD-\d{4}/i.test(r1.reply + " " + outboundText)) {
      push({ phase: "guard", label: "⛔ 门禁 Gate 拦截", detail: "未检测到合法 ORD-xxxx 订单号，中止后续链路。", ms: 8 }, 2, "⛔ 门禁拦截");
      finalReply = "⛔ **门禁 Gate 已拦截**：未检测到合法订单号（`ORD-xxxx`），已中止后续生成，请补充真实订单号后重试。";
      onToken?.(finalReply);
    } else {
      push({ phase: "guard", label: "✅ 门禁通过", detail: "校验通过，进入阶段 2 生成最终回复。", ms: 8 }, 2, "⚡ 第 2 次请求：流式生成最终回复...");
      const r2 = await streamRealRound({
        label: "阶段 2 · 基于抽取结果生成终稿",
        messages: [
          { role: "system", content: sysPrompt },
          { role: "user", content: `【原始诉求】${outboundText}\n【阶段 1 抽取事实】${r1.reply}\n\n请撰写专业诚恳的最终回复。` },
        ],
        forwardTokens: true,
      });
      if (!r2.ok) throw new Error(r2.errMsg || `HTTP ${r2.status}`);
      finalReply = r2.reply;
    }
  } else if (guardEnabled && sc.id === "15-evaluator-optimizer") {
    push({ phase: "action", label: "第 1 轮 · Generator 初稿", detail: "流式生成初始客服回复。", ms: 8 }, 0, "⚡ 第 1 次请求：Generator 生成初稿...");
    const r1 = await streamRealRound({
      label: "第 1 轮 · Generator 初稿",
      messages: [
        { role: "system", content: "你是客服文案生成器，请先写一版简短初稿。" },
        { role: "user", content: outboundText },
      ],
      forwardTokens: false,
      maxTokensOverride: 220,
    });
    if (!r1.ok) throw new Error(r1.errMsg || `HTTP ${r1.status}`);
    push({ phase: "observation", label: "初稿完成", detail: `耗时 ${r1.elapsed}ms，送交 Evaluator 挑刺打分。`, ms: r1.elapsed }, 1, "⚡ 第 2 次请求：Evaluator 评审打分...");

    const r2 = await streamRealRound({
      label: "第 2 轮 · Evaluator 挑刺评分",
      messages: [
        { role: "system", content: "你是严苛的客服质检评审官，请给以下初稿打分（0-100）并指出 2 条最具体的改进意见。" },
        { role: "user", content: `【用户诉求】${outboundText}\n【初稿】${r1.reply}` },
      ],
      forwardTokens: false,
      maxTokensOverride: 220,
    });
    if (!r2.ok) throw new Error(r2.errMsg || `HTTP ${r2.status}`);
    push({ phase: "guard", label: "Evaluator 评审完成", detail: r2.reply.slice(0, 140), ms: r2.elapsed }, 2, "⚡ 第 3 次请求：Optimizer 定向重写终稿...");

    const r3 = await streamRealRound({
      label: "第 3 轮 · Optimizer 润色终稿",
      messages: [
        { role: "system", content: sysPrompt },
        { role: "user", content: `【用户诉求】${outboundText}\n【初稿】${r1.reply}\n【质检意见】${r2.reply}\n\n请吸收质检意见，直接输出优化后的最终答复。` },
      ],
      forwardTokens: true,
    });
    if (!r3.ok) throw new Error(r3.errMsg || `HTTP ${r3.status}`);
    finalReply = r3.reply;
  } else if (guardEnabled && sc.id === "16-multi-agent-orchestrator" && knobValues.routerMode !== "single") {
    push({ phase: "thought", label: "第 1 轮 · Orchestrator 任务拆解", detail: "拆分子任务并分配专岗。", ms: 8 }, 0, "⚡ 第 1 次请求：主管拆解子任务...");
    const r1 = await streamRealRound({
      label: "第 1 轮 · Orchestrator 拆解",
      messages: [
        { role: "system", content: "你是总控主管，请把用户问题拆成 2 个子任务并分别指派给合适专岗（售后/售前/财务），简明列出。" },
        { role: "user", content: outboundText },
      ],
      forwardTokens: false,
      maxTokensOverride: 200,
    });
    if (!r1.ok) throw new Error(r1.errMsg || `HTTP ${r1.status}`);
    push({ phase: "action", label: "任务拆解完成", detail: r1.reply.slice(0, 140), ms: r1.elapsed }, 1, "⚡ 第 2 次请求：专岗汇总答复...");

    const r2 = await streamRealRound({
      label: "第 2 轮 · 专岗协同汇总",
      messages: [
        { role: "system", content: sysPrompt },
        { role: "user", content: `【用户诉求】${outboundText}\n【主管拆解方案】${r1.reply}\n\n请按专岗分条给出完整最终答复。` },
      ],
      forwardTokens: true,
    });
    if (!r2.ok) throw new Error(r2.errMsg || `HTTP ${r2.status}`);
    finalReply = r2.reply;
  } else if (guardEnabled && sc.id === "08-hybrid-agentic-rag" && knobValues.agenticRoute !== "off") {
    push({ phase: "thought", label: "第 1 轮 · Agentic 路由与改写", detail: "判断是否需要检索并改写 Query。", ms: 8 }, 0, "⚡ 第 1 次请求：Agentic 路由判定...");
    const r1 = await streamRealRound({
      label: "第 1 轮 · Agentic 路由改写",
      messages: [
        { role: "system", content: "判断用户问题是否需要查知识库，仅输出 JSON：{\"needs_retrieval\": true/false, \"rewritten_query\": \"...\"}" },
        { role: "user", content: outboundText },
      ],
      forwardTokens: false,
      maxTokensOverride: 140,
    });
    if (!r1.ok) throw new Error(r1.errMsg || `HTTP ${r1.status}`);
    push({ phase: "observation", label: "路由决策返回", detail: r1.reply.slice(0, 140), ms: r1.elapsed }, 1, "⚡ 第 2 次请求：流式生成最终回复...");

    const r2 = await streamRealRound({
      label: "第 2 轮 · 最终流式作答",
      messages: [
        { role: "system", content: `${sysPrompt}\n\n【Agentic 路由决策】${r1.reply}` },
        { role: "user", content: outboundText },
      ],
      forwardTokens: true,
    });
    if (!r2.ok) throw new Error(r2.errMsg || `HTTP ${r2.status}`);
    finalReply = r2.reply;
  } else {
    push(
      {
        phase: "input",
        label: guardEnabled ? "浏览器 JS 流式直连" : "裸奔模式流式直连",
        detail: `POST ${endpoint} (model=${modelCfg.model}, temperature=${temp}, stream=true)`,
        ms: 8,
      },
      1,
      `⚡ 正在由浏览器直连 ${modelCfg.model}（流式接收中）...`
    );
    const res = await streamRealRound({
      label: guardEnabled ? `直连 ${modelCfg.model}（流式）` : `裸奔直连 ${modelCfg.model}`,
      messages: baseMessages,
      forwardTokens: true,
    });
    if (!res.ok) throw new Error(res.errMsg || `HTTP ${res.status}`);
    finalReply = res.reply;
    push(
      { phase: "action", label: `流式响应完成`, detail: `耗时 ${res.elapsed}ms，返回 ${finalReply.length} 字`, ms: res.elapsed },
      Math.min(sc.flowSteps.length - 1, 2),
      `⚡ 流式响应完成（${res.elapsed}ms）`
    );
  }

  if (guardEnabled && sc.id === "04-memory-window") {
    state.chatHistory.push({ role: "user", content: outboundText }, { role: "assistant", content: finalReply });
  }

  push({ phase: "answer", label: "真实模型闭环完成", detail: `共发起 ${exchanges.length} 次 HTTP 请求，输出 ${finalReply.length} 字`, ms: 6 }, sc.flowSteps.length, "✅ 浏览器直连真实模型完成！");
  return { answer: finalReply, totalMs, exchanges };
}
