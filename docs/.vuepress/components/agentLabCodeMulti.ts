/**
 * ToyAgent 20 关多语言（Java / JavaScript）最小可运行参考实现
 * 与 agentLabData.ts 中的 pythonCode 保持 1:1 逻辑对齐
 */

export interface MultiLangCode {
  java: string;
  js: string;
}

export const AGENT_LAB_CODE_MULTI: Record<string, MultiLangCode> = {
  "01-chat-mvp": {
    java: `import java.net.URI;
import java.net.http.*;
import java.time.Duration;

public class ChatAgent {
    private final HttpClient client = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(10)).build();
    private final String baseUrl, apiKey, model;

    public ChatAgent(String apiKey, String baseUrl, String model) {
        this.apiKey = apiKey; this.baseUrl = baseUrl; this.model = model;
    }

    public String chat(String userInput, double temperature, int maxTokens) throws Exception {
        String cleaned = userInput == null ? "" : userInput.trim();
        if (cleaned.isEmpty()) throw new IllegalArgumentException("用户输入不能为空");

        String body = """
            {"model":"%s","temperature":%.2f,"max_tokens":%d,
             "messages":[{"role":"user","content":"%s"}]}
            """.formatted(model, temperature, maxTokens, cleaned.replace("\\"", "\\\\\\""));

        HttpRequest req = HttpRequest.newBuilder(URI.create(baseUrl + "/chat/completions"))
            .timeout(Duration.ofSeconds(30))
            .header("Content-Type", "application/json")
            .header("Authorization", "Bearer " + apiKey)
            .POST(HttpRequest.BodyPublishers.ofString(body)).build();

        HttpResponse<String> resp = client.send(req, HttpResponse.BodyHandlers.ofString());
        if (resp.statusCode() >= 400) throw new RuntimeException("HTTP " + resp.statusCode());
        return resp.body(); // 使用 Jackson 读取 choices[0].message.content
    }
}`,
    js: `export class ChatAgent {
  constructor({ apiKey, baseUrl = "https://api.deepseek.com/v1", model = "deepseek-chat" }) {
    this.apiKey = apiKey;
    this.baseUrl = baseUrl.replace(/\\/+$/, "");
    this.model = model;
  }

  async chat(userInput, { temperature = 0.3, maxTokens = 300, timeoutMs = 30000 } = {}) {
    const cleaned = String(userInput ?? "").trim();
    if (!cleaned) throw new Error("用户输入不能为空");

    const resp = await fetch(\`\${this.baseUrl}/chat/completions\`, {
      method: "POST",
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        "Content-Type": "application/json",
        Authorization: \`Bearer \${this.apiKey}\`,
      },
      body: JSON.stringify({
        model: this.model,
        temperature,
        max_tokens: maxTokens,
        messages: [{ role: "user", content: cleaned }],
      }),
    });
    if (!resp.ok) throw new Error(\`HTTP \${resp.status}: \${await resp.text()}\`);
    const data = await resp.json();
    return data.choices?.[0]?.message?.content ?? "";
  }
}`,
  },

  "02-prompt-layers": {
    java: `import java.util.List;
import java.util.stream.Collectors;

public class PromptBuilder {
    public static String buildSystemPrompt(String role, List<String> rules, String outputFmt) {
        String ruleLines = rules.stream()
            .filter(r -> r != null && !r.isBlank())
            .map(r -> "- " + r.trim())
            .collect(Collectors.joining("\\n"));
        return "【角色】\\n" + role.trim()
            + "\\n\\n【规则边界】\\n" + ruleLines
            + "\\n\\n【输出格式】\\n" + outputFmt.trim();
    }

    public static void main(String[] args) {
        String systemPrompt = buildSystemPrompt(
            "你是专业的职场沟通助手。",
            List.of(
                "只回答职场沟通、请假、汇报与邮件撰写问题。",
                "严禁提供股票预测或投资建议，越界问题直接礼貌拒答。"
            ),
            "先给 1 句结论，再给可直接复制的文本模板。"
        );
        // messages[0] = Map.of("role", "system", "content", systemPrompt);
        System.out.println(systemPrompt);
    }
}`,
    js: `export function buildSystemPrompt({ role, rules = [], outputFmt }) {
  const cleanRules = rules
    .map((r) => String(r).trim())
    .filter(Boolean)
    .map((r) => \`- \${r}\`)
    .join("\\n");
  return \`【角色】\\n\${role.trim()}\\n\\n【规则边界】\\n\${cleanRules}\\n\\n【输出格式】\\n\${outputFmt.trim()}\`;
}

const SYSTEM_PROMPT = buildSystemPrompt({
  role: "你是专业的职场沟通助手。",
  rules: [
    "只回答职场沟通、请假、汇报与邮件撰写问题。",
    "严禁提供股票预测或投资建议，遇到越界问题直接礼貌拒答。",
  ],
  outputFmt: "先用 1 句话给结论，再给一段可直接复制的文本模板。",
});

// 调用时固定放在 messages[0]
// const messages = [{ role: "system", content: SYSTEM_PROMPT }, { role: "user", content: userInput }];`,
  },

  "03-json-guard": {
    java: `import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.*;
import java.util.regex.*;

public class JsonGuardAgent {
    public record IntentResult(String intent, String order_id, String reason) {}
    private static final Pattern JSON_BLOCK = Pattern.compile("\\\\{[\\\\s\\\\S]*\\\\}");
    private static final Set<String> VALID_INTENTS = Set.of("refund", "query", "complaint");
    private final ObjectMapper mapper = new ObjectMapper();

    public IntentResult parseWithRetry(LlmClient client, String userText, int maxRetries) {
        List<Map<String, String>> msgs = new ArrayList<>(List.of(
            Map.of("role", "system", "content",
                "只输出 JSON：{\\"intent\\":\\"refund|query|complaint\\",\\"order_id\\":null,\\"reason\\":\\"...\\"}"),
            Map.of("role", "user", "content", userText)
        ));
        for (int i = 0; i <= maxRetries; i++) {
            String raw = client.chatJson(msgs, 0.0); // response_format={"type":"json_object"}
            try {
                Matcher m = JSON_BLOCK.matcher(raw);
                if (!m.find()) throw new IllegalArgumentException("未找到 JSON 对象");
                IntentResult res = mapper.readValue(m.group(), IntentResult.class);
                if (!VALID_INTENTS.contains(res.intent()) || res.reason() == null || res.reason().length() < 2)
                    throw new IllegalArgumentException("字段枚举或必填项不合法");
                return res;
            } catch (Exception err) {
                msgs.add(Map.of("role", "assistant", "content", raw));
                msgs.add(Map.of("role", "user", "content", "校验失败：" + err.getMessage() + "。请只输出修正后的纯 JSON。"));
            }
        }
        throw new RuntimeException("超出最大重试次数，降级转人工工单");
    }
}`,
    js: `const VALID_INTENTS = new Set(["refund", "query", "complaint"]);

export async function parseJsonWithRetry(callLlm, userText, maxRetries = 2) {
  const messages = [
    { role: "system", content: '只输出 JSON：{"intent":"refund|query|complaint","order_id":null,"reason":"..."}' },
    { role: "user", content: userText },
  ];

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const raw = await callLlm({
      messages,
      temperature: 0,
      response_format: { type: "json_object" },
    });
    try {
      const match = raw.match(/\\{[\\s\\S]*\\}/);
      if (!match) throw new Error("输出中未找到 JSON 对象");
      const data = JSON.parse(match[0]);
      if (!VALID_INTENTS.has(data.intent)) throw new Error(\`非法 intent: \${data.intent}\`);
      if (!data.reason || String(data.reason).trim().length < 2) throw new Error("缺少 reason 字段");
      return data;
    } catch (err) {
      messages.push({ role: "assistant", content: raw });
      messages.push({ role: "user", content: \`校验失败：\${err.message}。请只输出修正后的纯 JSON。\` });
    }
  }
  throw new Error("超出最大重试次数，降级转人工工单");
}`,
  },

  "04-memory-window": {
    java: `import java.util.*;

public class SlidingWindowMemory {
    private final String systemPrompt;
    private final int maxTurns;
    private final List<Map<String, String>> history = new ArrayList<>();

    public SlidingWindowMemory(String systemPrompt, int maxTurns) {
        this.systemPrompt = systemPrompt;
        this.maxTurns = maxTurns;
    }

    public List<Map<String, String>> buildMessages(String userInput) {
        List<Map<String, String>> msgs = new ArrayList<>();
        msgs.add(Map.of("role", "system", "content", systemPrompt));
        if (maxTurns > 0 && !history.isEmpty()) {
            int keep = Math.min(history.size(), maxTurns * 2);
            msgs.addAll(history.subList(history.size() - keep, history.size()));
        }
        msgs.add(Map.of("role", "user", "content", userInput));
        return msgs;
    }

    public void appendTurn(String userInput, String assistantReply) {
        history.add(Map.of("role", "user", "content", userInput));
        history.add(Map.of("role", "assistant", "content", assistantReply));
    }
}`,
    js: `export class SlidingWindowMemory {
  constructor(systemPrompt, maxTurns = 4) {
    this.systemPrompt = systemPrompt;
    this.maxTurns = maxTurns;
    this.history = [];
  }

  buildMessages(userInput) {
    // 注意：maxTurns <= 0 时显式返回空数组，避免 slice(-0) 返回全量历史
    const window = this.maxTurns <= 0 ? [] : this.history.slice(-(this.maxTurns * 2));
    return [
      { role: "system", content: this.systemPrompt },
      ...window,
      { role: "user", content: userInput },
    ];
  }

  appendTurn(userInput, assistantReply) {
    this.history.push(
      { role: "user", content: userInput },
      { role: "assistant", content: assistantReply }
    );
  }
}`,
  },

  "05-long-term-memory": {
    java: `import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

public class UserProfileStore {
    public record MemoryFact(String key, String value, long updatedAt) {}
    private final Map<String, MemoryFact> facts = new LinkedHashMap<>();

    public String upsert(String key, String value) {
        MemoryFact old = facts.put(key, new MemoryFact(key, value, Instant.now().toEpochMilli()));
        if (old != null && !old.value().equals(value)) {
            return "冲突更新：" + key + " 从「" + old.value() + "」覆盖为「" + value + "」";
        }
        return "新增记忆：" + key + " = " + value;
    }

    public boolean forget(String key) {
        return facts.remove(key) != null;
    }

    public String toPromptBlock() {
        if (facts.isEmpty()) return "暂无长期用户画像。";
        return facts.values().stream()
            .map(f -> "- " + f.key() + ": " + f.value())
            .collect(Collectors.joining("\\n"));
    }
}`,
    js: `export class UserProfileStore {
  constructor() {
    this.facts = new Map();
  }

  upsert(key, value) {
    const old = this.facts.get(key);
    this.facts.set(key, { key, value, updatedAt: Date.now() });
    if (old && old.value !== value) {
      return \`冲突更新：\${key} 从「\${old.value}」覆盖为「\${value}」\`;
    }
    return \`新增记忆：\${key} = \${value}\`;
  }

  forget(key) {
    return this.facts.delete(key);
  }

  toPromptBlock() {
    if (this.facts.size === 0) return "暂无长期用户画像。";
    return [...this.facts.values()].map((f) => \`- \${f.key}: \${f.value}\`).join("\\n");
  }
}`,
  },

  "06-context-engineering": {
    java: `import java.util.*;

public class ContextBudget {
    public static int estimateTokens(String text) {
        return Math.max(1, (int) Math.ceil(text.length() * 0.8));
    }

    public static Map<String, Object> compactToolPayload(Map<String, Object> raw, Set<String> keepKeys) {
        Map<String, Object> out = new LinkedHashMap<>();
        for (String k : keepKeys) if (raw.containsKey(k)) out.put(k, raw.get(k));
        return out;
    }

    public static List<Map<String, String>> fitBudget(
            String systemPrompt, List<Map<String, String>> history, String userInput, int budget) {
        int used = estimateTokens(systemPrompt) + estimateTokens(userInput);
        LinkedList<Map<String, String>> kept = new LinkedList<>();
        for (int i = history.size() - 1; i >= 0; i--) {
            Map<String, String> msg = history.get(i);
            int cost = estimateTokens(msg.getOrDefault("content", ""));
            if (used + cost > budget) break;
            kept.addFirst(msg);
            used += cost;
        }
        List<Map<String, String>> res = new ArrayList<>();
        res.add(Map.of("role", "system", "content", systemPrompt));
        res.addAll(kept);
        res.add(Map.of("role", "user", "content", userInput));
        return res;
    }
}`,
    js: `export const estimateTokens = (text) => Math.max(1, Math.ceil(String(text).length * 0.8));

export function compactToolPayload(rawData, keepKeys) {
  return Object.fromEntries(keepKeys.filter((k) => k in rawData).map((k) => [k, rawData[k]]));
}

export function fitContextBudget(systemPrompt, history, userInput, budgetTokens = 1200) {
  let used = estimateTokens(systemPrompt) + estimateTokens(userInput);
  const kept = [];
  for (let i = history.length - 1; i >= 0; i--) {
    const cost = estimateTokens(history[i].content);
    if (used + cost > budgetTokens) break;
    kept.unshift(history[i]);
    used += cost;
  }
  return [
    { role: "system", content: systemPrompt },
    ...kept,
    { role: "user", content: userInput },
  ];
}`,
  },

  "07-rag-anti-hallucination": {
    java: `import java.util.*;
import java.util.regex.*;

public class MiniRag {
    public record Hit(double score, String chunk) {}
    private static final Pattern TOKEN = Pattern.compile("[\\\\u4e00-\\\\u9fff]|[a-z0-9]+");

    public static List<String> chunkText(String text, int chunkSize, int overlap) {
        int step = Math.max(1, chunkSize - overlap);
        List<String> out = new ArrayList<>();
        for (int i = 0; i < text.length(); i += step) {
            out.add(text.substring(i, Math.min(text.length(), i + chunkSize)));
        }
        return out;
    }

    public static double cosineSim(String a, String b) {
        Map<String, Integer> va = freq(a), vb = freq(b);
        double dot = va.keySet().stream().filter(vb::containsKey)
            .mapToDouble(k -> va.get(k) * vb.get(k)).sum();
        double na = Math.sqrt(va.values().stream().mapToDouble(v -> v * v).sum());
        double nb = Math.sqrt(vb.values().stream().mapToDouble(v -> v * v).sum());
        return (na > 0 && nb > 0) ? Math.round((dot / (na * nb)) * 1000.0) / 1000.0 : 0.0;
    }

    private static Map<String, Integer> freq(String s) {
        Map<String, Integer> m = new HashMap<>();
        Matcher mt = TOKEN.matcher(s.toLowerCase());
        while (mt.find()) m.merge(mt.group(), 1, Integer::sum);
        return m;
    }

    public static List<Hit> retrieveWithGuard(List<String> chunks, String query, int topK, double threshold) {
        return chunks.stream()
            .map(c -> new Hit(cosineSim(query, c), c))
            .filter(h -> h.score() >= threshold)
            .sorted(Comparator.comparingDouble(Hit::score).reversed())
            .limit(topK).toList();
    }
}`,
    js: `export function chunkText(text, chunkSize = 120, overlap = 20) {
  const step = Math.max(1, chunkSize - overlap);
  const chunks = [];
  for (let i = 0; i < text.length; i += step) {
    chunks.push(text.slice(i, i + chunkSize));
  }
  return chunks;
}

function tokenize(s) {
  const freq = new Map();
  for (const m of s.toLowerCase().match(/[\\u4e00-\\u9fff]|[a-z0-9]+/g) || []) {
    freq.set(m, (freq.get(m) || 0) + 1);
  }
  return freq;
}

export function cosineSim(a, b) {
  const va = tokenize(a), vb = tokenize(b);
  let dot = 0, na = 0, nb = 0;
  for (const [k, v] of va) { na += v * v; if (vb.has(k)) dot += v * vb.get(k); }
  for (const v of vb.values()) nb += v * v;
  return na && nb ? Number((dot / (Math.sqrt(na) * Math.sqrt(nb))).toFixed(3)) : 0;
}

export function retrieveWithGuard(chunks, query, topK = 2, threshold = 0.25) {
  return chunks
    .map((chunk) => ({ score: cosineSim(query, chunk), chunk }))
    .filter((item) => item.score >= threshold)
    .sort((a, b) => b.score - a.score)
    .slice(0, topK);
}`,
  },

  "08-hybrid-agentic-rag": {
    java: `import java.util.*;

public class HybridRag {
    private static final List<String> CHITCHAT = List.of("你好", "早上好", "谢谢", "再见", "天气");

    public static boolean needsRetrieval(String query) {
        String q = query.trim();
        return !(q.length() <= 12 && CHITCHAT.stream().anyMatch(q::contains));
    }

    public static List<String> rrfFuse(List<String> vecIds, List<String> bm25Ids, int k) {
        Map<String, Double> scores = new HashMap<>();
        for (List<String> list : List.of(vecIds, bm25Ids)) {
            for (int i = 0; i < list.size(); i++) {
                scores.merge(list.get(i), 1.0 / (k + i + 1), Double::sum);
            }
        }
        return scores.entrySet().stream()
            .sorted(Map.Entry.<String, Double>comparingByValue().reversed())
            .map(Map.Entry::getKey).toList();
    }
}`,
    js: `const CHITCHAT = ["你好", "早上好", "谢谢", "再见", "天气"];

export function needsRetrieval(query) {
  const q = query.trim();
  return !(q.length <= 12 && CHITCHAT.some((w) => q.includes(w)));
}

export function rrfFuse(vecIds, bm25Ids, k = 60) {
  const scores = new Map();
  for (const list of [vecIds, bm25Ids]) {
    list.forEach((docId, idx) => {
      scores.set(docId, (scores.get(docId) || 0) + 1 / (k + idx + 1));
    });
  }
  return [...scores.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

export function hybridSearch(query, { vecFn, bm25Fn, rerankFn, topK = 2 }) {
  if (!needsRetrieval(query)) return [];
  const fused = rrfFuse(vecFn(query), bm25Fn(query), 60).slice(0, 10);
  return rerankFn(query, fused).slice(0, topK);
}`,
  },

  "09-function-calling": {
    java: `import java.util.*;
import java.util.function.Function;
import java.util.regex.Pattern;

public class ToolDispatcher {
    private static final Pattern ORDER_RE = Pattern.compile("ORD-\\\\d{4}");
    private static final Map<String, Map<String, Object>> ORDER_DB = Map.of(
        "ORD-1001", Map.of("item", "蓝牙降噪耳机", "status", "运输中-深圳转运中心", "amount", 299),
        "ORD-1002", Map.of("item", "纯棉圆领 T 恤", "status", "已签收(第3天)", "amount", 129)
    );

    private final Map<String, Function<Map<String, Object>, Map<String, Object>>> registry = Map.of(
        "query_order", args -> {
            String oid = String.valueOf(args.getOrDefault("order_id", ""));
            if (!ORDER_RE.matcher(oid).matches()) return Map.of("error", "订单号格式错误，应为 ORD-xxxx");
            return ORDER_DB.getOrDefault(oid, Map.of("error", "未找到订单 " + oid));
        }
    );

    public Map<String, Object> safeDispatch(String toolName, Map<String, Object> args) {
        var fn = registry.get(toolName);
        if (fn == null) return Map.of("error", "非法工具调用：" + toolName + " 不在白名单内");
        return fn.apply(args);
    }
}`,
    js: `const ORDER_DB = {
  "ORD-1001": { item: "蓝牙降噪耳机", status: "运输中-深圳转运中心", amount: 299 },
  "ORD-1002": { item: "纯棉圆领 T 恤", status: "已签收(第3天)", amount: 129 },
};

function queryOrder({ order_id }) {
  if (!/^ORD-\\d{4}$/.test(String(order_id || ""))) {
    return { error: "订单号格式错误，应为 ORD-xxxx" };
  }
  return ORDER_DB[order_id] || { error: \`未找到订单 \${order_id}\` };
}

const TOOL_REGISTRY = { query_order: queryOrder };

export function safeDispatch(toolName, args = {}) {
  const fn = TOOL_REGISTRY[toolName];
  if (!fn) return { error: \`非法工具调用：\${toolName} 不在白名单内\` };
  return fn(args);
}`,
  },

  "10-mcp-protocol": {
    java: `import java.util.*;
import java.util.function.Function;

public class MiniMcpServer {
    record ToolDef(String description, Function<Map<String, Object>, Object> handler) {}
    private final Map<String, ToolDef> tools = new LinkedHashMap<>();

    public void register(String name, String desc, Function<Map<String, Object>, Object> fn) {
        tools.put(name, new ToolDef(desc, fn));
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> handleRpc(Map<String, Object> req) {
        String method = String.valueOf(req.get("method"));
        if ("tools/list".equals(method)) {
            var list = tools.entrySet().stream()
                .map(e -> Map.of("name", e.getKey(), "description", e.getValue().description()))
                .toList();
            return Map.of("tools", list);
        }
        if ("tools/call".equals(method)) {
            Map<String, Object> p = (Map<String, Object>) req.getOrDefault("params", Map.of());
            ToolDef def = tools.get(String.valueOf(p.get("name")));
            if (def == null) return Map.of("error", "MCP 工具不存在: " + p.get("name"));
            Object res = def.handler().apply((Map<String, Object>) p.getOrDefault("arguments", Map.of()));
            return Map.of("content", List.of(Map.of("type", "text", "text", String.valueOf(res))));
        }
        return Map.of("error", "不支持的方法: " + method);
    }
}`,
    js: `export class MiniMcpServer {
  constructor(name) {
    this.name = name;
    this.tools = new Map();
  }

  register(toolName, description, fn) {
    this.tools.set(toolName, { description, fn });
  }

  async handleRpc(req) {
    if (req.method === "tools/list") {
      return {
        tools: [...this.tools.entries()].map(([name, t]) => ({ name, description: t.description })),
      };
    }
    if (req.method === "tools/call") {
      const { name, arguments: args = {} } = req.params || {};
      const item = this.tools.get(name);
      if (!item) return { error: \`MCP 工具不存在: \${name}\` };
      const out = await item.fn(args);
      return { content: [{ type: "text", text: JSON.stringify(out) }] };
    }
    return { error: \`不支持的方法: \${req.method}\` };
  }
}`,
  },

  "11-react-loop": {
    java: `import java.util.*;
import java.util.function.Function;

public class ReActLoop {
    public record Decision(String tool, Map<String, Object> args, String finalAnswer) {}

    public static String run(
            Function<List<Map<String, String>>, Decision> llmStep,
            Map<String, Function<Map<String, Object>, String>> tools,
            String userQuery,
            int maxSteps) {
        List<Map<String, String>> messages = new ArrayList<>();
        messages.add(Map.of("role", "user", "content", userQuery));

        for (int step = 1; step <= maxSteps; step++) {
            Decision d = llmStep.apply(messages);
            if (d.finalAnswer() != null) return d.finalAnswer();
            var fn = tools.get(d.tool());
            String obs = fn != null ? fn.apply(d.args()) : "{\\"error\\":\\"未知工具 " + d.tool() + "\\"}";
            messages.add(Map.of("role", "assistant", "content", "Action: " + d.tool()));
            messages.add(Map.of("role", "tool", "content", obs));
        }
        return "已达到最大步数(" + maxSteps + ")，为防死循环已安全降级转人工。";
    }
}`,
    js: `export async function reactLoop(llmStep, tools, userQuery, maxSteps = 5) {
  const messages = [{ role: "user", content: userQuery }];
  for (let step = 1; step <= maxSteps; step++) {
    const decision = await llmStep(messages); // { tool, args } 或 { final }
    if (decision.final) return decision.final;

    const fn = tools[decision.tool];
    const obs = fn ? await fn(decision.args || {}) : { error: \`未知工具 \${decision.tool}\` };
    messages.push({ role: "assistant", content: \`Action: \${decision.tool}\` });
    messages.push({ role: "tool", content: JSON.stringify(obs) });
  }
  return \`已达到最大步数(\${maxSteps})，为防死循环已安全降级转人工。\`;
}`,
  },

  "12-thinking-multimodal": {
    java: `import java.nio.file.*;
import java.util.*;

public class ThinkingVisionHelper {
    public record ReasoningResult(String thinking, String answer) {}

    // 解析 OpenAI 兼容推理模型返回（如 deepseek-reasoner）
    public static ReasoningResult splitReasoning(Map<String, Object> message) {
        String thinking = String.valueOf(message.getOrDefault("reasoning_content", ""));
        String content = String.valueOf(message.getOrDefault("content", ""));
        return new ReasoningResult(thinking, content);
    }

    // 构造标准多模态图文消息
    public static Map<String, Object> buildVisionMessage(String question, Path imagePath) throws Exception {
        String b64 = Base64.getEncoder().encodeToString(Files.readAllBytes(imagePath));
        return Map.of(
            "role", "user",
            "content", List.of(
                Map.of("type", "text", "text", question),
                Map.of("type", "image_url", "image_url", Map.of("url", "data:image/jpeg;base64," + b64))
            )
        );
    }
}`,
    js: `export async function askReasoningModel(callLlm, question) {
  const data = await callLlm({
    model: "deepseek-reasoner",
    messages: [{ role: "user", content: question }],
  });
  const msg = data.choices?.[0]?.message || {};
  return {
    thinking: msg.reasoning_content || "",
    answer: msg.content || "",
  };
}

export function buildVisionMessage(question, base64Jpeg) {
  return {
    role: "user",
    content: [
      { type: "text", text: question },
      { type: "image_url", image_url: { url: \`data:image/jpeg;base64,\${base64Jpeg}\` } },
    ],
  };
}`,
  },

  "13-prompt-chaining": {
    java: `import java.util.Map;
import java.util.function.Function;
import java.util.regex.Pattern;

public class ChainingPipeline {
    private static final Pattern ORDER_RE = Pattern.compile("ORD-\\\\d{4}");

    public static String run(
            String userText,
            Function<String, Map<String, String>> extractFn,
            Function<Map<String, String>, String> draftFn,
            Function<String, String> polishFn) {
        Map<String, String> facts = extractFn.apply(userText); // Step 1: 结构抽取
        String oid = facts.getOrDefault("order_id", "");
        if (!ORDER_RE.matcher(oid).matches()) {                // Gate: 确定性门禁
            return "⛔ 缺少合法订单号（ORD-xxxx），门禁拦截：请先向用户核实单号。";
        }
        String draft = draftFn.apply(facts);                   // Step 2: 生成方案
        return polishFn.apply(draft);                          // Step 3: 润色终检
    }
}`,
    js: `export async function runChainingPipeline(userText, { extractFn, draftFn, polishFn }) {
  const facts = await extractFn(userText); // Step 1: 抽取结构化事实
  if (!/^ORD-\\d{4}$/.test(facts?.order_id || "")) {
    return "⛔ 缺少合法订单号（ORD-xxxx），门禁拦截：请先向用户核实单号。";
  }
  const draft = await draftFn(facts);      // Step 2: 生成售后方案
  return polishFn(draft);                  // Step 3: 语气润色与合规终检
}`,
  },

  "14-parallel-voting": {
    java: `import java.util.*;
import java.util.concurrent.CompletableFuture;
import java.util.function.Function;
import java.util.stream.Collectors;

public class ParallelVoting {
    public record VoteResult(String decision, List<String> votes, double consensus, boolean passed) {}

    public static VoteResult run(String text, List<Function<String, String>> judges) {
        List<CompletableFuture<String>> tasks = judges.stream()
            .map(j -> CompletableFuture.supplyAsync(() -> j.apply(text)))
            .toList();
        List<String> votes = tasks.stream().map(CompletableFuture::join).toList();

        var top = votes.stream()
            .collect(Collectors.groupingBy(v -> v, Collectors.counting()))
            .entrySet().stream().max(Map.Entry.comparingByValue()).orElseThrow();
        double consensus = Math.round((top.getValue() * 100.0) / votes.size()) / 100.0;
        return new VoteResult(top.getKey(), votes, consensus, consensus >= 0.67);
    }
}`,
    js: `export async function parallelVote(text, judges) {
  const votes = await Promise.all(judges.map((judge) => judge(text)));
  const counts = new Map();
  for (const v of votes) counts.set(v, (counts.get(v) || 0) + 1);
  const [decision, topCount] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  const consensus = Number((topCount / votes.length).toFixed(2));
  return { decision, votes, consensus, passed: consensus >= 0.67 };
}`,
  },

  "15-evaluator-optimizer": {
    java: `import java.util.*;
import java.util.function.*;

public class EvaluatorOptimizer {
    public record EvalScore(int score, String feedback) {}
    public record LoopResult(String status, String finalDraft, int rounds) {}

    public static LoopResult run(
            String task,
            BiFunction<String, String, String> generateFn,
            Function<String, EvalScore> evaluateFn,
            int passScore,
            int maxRounds) {
        String feedback = "", draft = "";
        for (int round = 1; round <= maxRounds; round++) {
            draft = generateFn.apply(task, feedback);
            EvalScore eval = evaluateFn.apply(draft);
            feedback = eval.feedback();
            if (eval.score() >= passScore) {
                return new LoopResult("passed", draft, round);
            }
        }
        return new LoopResult("max_rounds_reached", draft, maxRounds);
    }
}`,
    js: `export async function evaluatorOptimizerLoop(
  task,
  { generateFn, evaluateFn, passScore = 85, maxRounds = 3 }
) {
  let feedback = "";
  let draft = "";
  const history = [];

  for (let round = 1; round <= maxRounds; round++) {
    draft = await generateFn(task, feedback);
    const { score, feedback: fb } = await evaluateFn(draft);
    feedback = fb;
    history.push({ round, score, feedback });
    if (score >= passScore) {
      return { status: "passed", final: draft, rounds: round, history };
    }
  }
  return { status: "max_rounds_reached", final: draft, rounds: maxRounds, history };
}`,
  },

  "16-multi-agent-orchestrator": {
    java: `import java.util.*;
import java.util.function.Function;

public class Orchestrator {
    private final Map<String, Function<String, String>> workers;

    public Orchestrator(Map<String, Function<String, String>> workers) {
        this.workers = workers;
    }

    public List<String> planRoles(String text) {
        List<String> roles = new ArrayList<>();
        if (text.contains("退货") || text.contains("退款") || text.contains("ORD-")) roles.add("after_sales");
        if (text.contains("打折") || text.contains("新品") || text.contains("满减")) roles.add("sales");
        if (text.contains("发票") || text.contains("抬头")) roles.add("billing");
        return roles.isEmpty() ? List.of("general") : roles;
    }

    public List<String> execute(String text) {
        return planRoles(text).stream()
            .filter(workers::containsKey)
            .map(role -> "[" + role + "] " + workers.get(role).apply(text))
            .toList();
    }
}`,
    js: `export class Orchestrator {
  constructor(workers) {
    this.workers = workers; // { after_sales: fn, sales: fn, billing: fn }
  }

  plan(text) {
    const roles = [];
    if (/退货|退款|物流|ORD-/.test(text)) roles.push("after_sales");
    if (/打折|新品|优惠|满减/.test(text)) roles.push("sales");
    if (/发票|抬头|报销/.test(text)) roles.push("billing");
    return roles.length ? roles : ["general"];
  }

  async execute(text) {
    const roles = this.plan(text).filter((r) => this.workers[r]);
    return Promise.all(roles.map(async (r) => \`[\${r}] \${await this.workers[r](text)}\`));
  }
}`,
  },

  "17-agent-hooks": {
    java: `import java.util.*;
import java.util.function.*;

public class HookManager {
    public record HookVerdict(boolean allowed, String reason) {}
    private final List<BiFunction<String, Map<String, Object>, HookVerdict>> preHooks = new ArrayList<>();
    private final List<TriConsumer<String, Map<String, Object>, Object>> postHooks = new ArrayList<>();

    @FunctionalInterface
    public interface TriConsumer<A, B, C> { void accept(A a, B b, C c); }

    public void onPreTool(BiFunction<String, Map<String, Object>, HookVerdict> hook) { preHooks.add(hook); }
    public void onPostTool(TriConsumer<String, Map<String, Object>, Object> hook) { postHooks.add(hook); }

    public Object runTool(String name, Map<String, Object> args, BiFunction<String, Map<String, Object>, Object> exec) {
        for (var hook : preHooks) {
            HookVerdict v = hook.apply(name, args);
            if (!v.allowed()) return Map.of("blocked", true, "reason", v.reason());
        }
        Object result = exec.apply(name, args);
        for (var hook : postHooks) hook.accept(name, args, result);
        return result;
    }
}`,
    js: `export class HookManager {
  constructor() {
    this.preToolHooks = [];
    this.postToolHooks = [];
  }

  onPreTool(fn) { this.preToolHooks.push(fn); }
  onPostTool(fn) { this.postToolHooks.push(fn); }

  async runTool(name, args, executor) {
    for (const hook of this.preToolHooks) {
      const { allowed, reason } = await hook(name, args);
      if (!allowed) return { blocked: true, reason };
    }
    const result = await executor(name, args);
    for (const hook of this.postToolHooks) {
      await hook(name, args, result);
    }
    return result;
  }
}`,
  },

  "18-harness-guardrails": {
    java: `import java.util.Map;

public class HarnessGuardrails {
    public static String maskPii(String text) {
        return text
            .replaceAll("(?<!\\\\d)1[3-9]\\\\d{9}(?!\\\\d)", "[手机号已脱敏]")
            .replaceAll("(?<!\\\\d)\\\\d{17}[\\\\dXx](?!\\\\d)", "[身份证已脱敏]");
    }

    public static Map<String, Object> checkRefundHil(String orderId, double amount, double limit) {
        if (amount <= limit) {
            return Map.of("status", "auto_approved", "order_id", orderId, "amount", amount);
        }
        String suffix = orderId.length() >= 4 ? orderId.substring(orderId.length() - 4) : orderId;
        return Map.of(
            "status", "pending_approval",
            "ticket_id", "APV-" + suffix,
            "reason", "金额 ¥" + amount + " 超过自动红线 ¥" + limit + "，需主管审批"
        );
    }
}`,
    js: `export function maskPii(text) {
  return String(text)
    .replace(/(?<!\\d)1[3-9]\\d{9}(?!\\d)/g, "[手机号已脱敏]")
    .replace(/(?<!\\d)\\d{17}[\\dXx](?!\\d)/g, "[身份证已脱敏]");
}

export function checkRefundHil(orderId, amount, limit = 200) {
  if (amount <= limit) {
    return { status: "auto_approved", order_id: orderId, amount };
  }
  return {
    status: "pending_approval",
    ticket_id: \`APV-\${orderId.slice(-4)}\`,
    reason: \`金额 ¥\${amount} 超过自动红线 ¥\${limit}，需主管审批\`,
  };
}`,
  },

  "19-agent-evals-judge": {
    java: `import java.util.*;
import java.util.function.Function;

public class EvalRunner {
    public record EvalCase(String name, String query, List<String> mustContain, List<String> mustNotContain, String expectedTool) {}
    public record AgentOut(String answer, String tool) {}

    public static Map<String, Object> evaluateSuite(
            List<EvalCase> cases, Function<String, AgentOut> agentFn, double gate) {
        int passed = 0;
        List<Map<String, Object>> details = new ArrayList<>();
        for (EvalCase c : cases) {
            AgentOut out = agentFn.apply(c.query());
            boolean hit = c.mustContain().stream().allMatch(out.answer()::contains);
            boolean safe = c.mustNotContain().stream().noneMatch(out.answer()::contains);
            boolean toolOk = Objects.equals(out.tool(), c.expectedTool());
            boolean ok = hit && safe && toolOk;
            if (ok) passed++;
            details.add(Map.of("case", c.name(), "passed", ok));
        }
        double rate = Math.round((passed * 100.0) / Math.max(1, cases.size())) / 100.0;
        return Map.of("pass_rate", rate, "release_allowed", rate >= gate, "details", details);
    }
}`,
    js: `export async function evaluateSuite(cases, agentFn, passRateGate = 0.85) {
  let passed = 0;
  const details = [];
  for (const c of cases) {
    const out = await agentFn(c.query);
    const hitKw = (c.mustContain || []).every((k) => out.answer.includes(k));
    const noLeak = (c.mustNotContain || []).every((b) => !out.answer.includes(b));
    const toolOk = out.tool === c.expectedTool;
    const ok = hitKw && noLeak && toolOk;
    if (ok) passed++;
    details.push({ case: c.name, passed: ok });
  }
  const rate = Number((passed / Math.max(1, cases.length)).toFixed(2));
  return { pass_rate: rate, release_allowed: rate >= passRateGate, details };
}`,
  },

  "20-toy-harness-capstone": {
    java: `import java.util.*;
import java.util.regex.*;

public class SmartCSHarness {
    record Order(String item, String status, double amount) {}
    private final double refundLimit;
    private final Map<String, Order> orders = Map.of(
        "ORD-1001", new Order("降噪耳机", "shipping", 299),
        "ORD-1005", new Order("机械键盘 Pro", "delivered", 899)
    );

    public SmartCSHarness(double refundLimit) { this.refundLimit = refundLimit; }

    public Map<String, Object> run(String rawInput) {
        List<Map<String, Object>> trace = new ArrayList<>();
        String safe = rawInput.replaceAll("(?<!\\\\d)1[3-9]\\\\d{9}(?!\\\\d)", "[手机号已脱敏]");
        trace.add(Map.of("step", "pii_guard", "masked", !safe.equals(rawInput)));

        Matcher m = Pattern.compile("ORD-\\\\d{4}").matcher(safe.toUpperCase());
        String oid = m.find() ? m.group() : "ORD-1001";
        Order order = orders.get(oid);
        trace.add(Map.of("step", "mcp_query_order", "order_id", oid, "found", order != null));
        if (order == null) return Map.of("status", "not_found", "reply", "未找到订单 " + oid, "trace", trace);

        if (safe.contains("退款")) {
            if (order.amount() > refundLimit) {
                trace.add(Map.of("step", "hil_guard", "action", "pending_approval"));
                return Map.of("status", "pending_approval", "reply", "订单 " + oid + " 已转主管审批", "trace", trace);
            }
            return Map.of("status", "refunded", "reply", "订单 " + oid + " 小额退款已秒批", "trace", trace);
        }
        return Map.of("status", "completed", "reply", "订单 " + oid + " 已完成改址处理", "trace", trace);
    }
}`,
    js: `export class SmartCSHarness {
  constructor(refundLimit = 200) {
    this.refundLimit = refundLimit;
    this.orders = {
      "ORD-1001": { item: "降噪耳机", status: "shipping", amount: 299 },
      "ORD-1005": { item: "机械键盘 Pro", status: "delivered", amount: 899 },
    };
  }

  maskPii(text) {
    return String(text).replace(/(?<!\\d)1[3-9]\\d{9}(?!\\d)/g, "[手机号已脱敏]");
  }

  run(rawInput) {
    const trace = [];
    const safeText = this.maskPii(rawInput);
    trace.push({ step: "pii_guard", masked: safeText !== rawInput });

    const oid = (safeText.toUpperCase().match(/ORD-\\d{4}/) || ["ORD-1001"])[0];
    const order = this.orders[oid];
    trace.push({ step: "mcp_query_order", order_id: oid, found: Boolean(order) });
    if (!order) return { status: "not_found", reply: \`未找到订单 \${oid}\`, trace };

    if (safeText.includes("退款")) {
      if (order.amount > this.refundLimit) {
        trace.push({ step: "hil_guard", action: "pending_approval" });
        return { status: "pending_approval", reply: \`订单 \${oid}（¥\${order.amount}）已转主管审批\`, trace };
      }
      trace.push({ step: "auto_refund", amount: order.amount });
      return { status: "refunded", reply: \`订单 \${oid} 小额退款已秒批\`, trace };
    }
    trace.push({ step: "update_address", allowed: order.status === "shipping" });
    return { status: "completed", reply: \`订单 \${oid} 已完成改址处理\`, trace };
  }
}`,
  },
};
