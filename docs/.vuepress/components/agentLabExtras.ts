import type { LabTraceStep } from "./agentLabData";

export interface LabKnob {
  key: string;
  label: string;
  type: "range" | "text" | "select";
  defaultValue: number | string;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  options?: { label: string; value: string }[];
  tip?: string;
}

export interface SceneLabExtra {
  abLabels: {
    off: string;
    on: string;
    offDesc: string;
    onDesc: string;
  };
  knobs: LabKnob[];
  brokenTrace: LabTraceStep[];
  brokenAnswer: string;
  challengeTitle: string;
  challengeGoal: string;
  challengeHint: string;
  challengeCode: string;
  challengeSolution: string;
}

export const AGENT_LAB_EXTRAS: Record<string, SceneLabExtra> = {
  "01-chat-mvp": {
    abLabels: {
      off: "关闭参数约束（高温度乱飘）",
      on: "开启稳定配置（低温度 + 长度与判空保护）",
      offDesc: "temperature 过高且无判空与长度限制，回答发散跑题、Token 翻倍",
      onDesc: "temperature=0.3 稳定输出，判空拦截空白输入并控制最大长度",
    },
    knobs: [
      {
        key: "temperature",
        label: "Temperature 温度",
        type: "range",
        defaultValue: 0.3,
        min: 0,
        max: 1.5,
        step: 0.1,
        tip: "0~0.3 严谨稳定；≥1.0 开始发散甚至胡言乱语",
      },
      {
        key: "maxTokens",
        label: "Max Tokens 上限",
        type: "range",
        defaultValue: 200,
        min: 20,
        max: 500,
        step: 20,
        unit: "tokens",
        tip: "设太小（≤40）会触发 finish_reason=length 半句截断",
      },
    ],
    brokenTrace: [
      { phase: "input", label: "跳过输入校验", detail: "未做判空与长度限制，temperature 飘到 1.4。", ms: 10 },
      { phase: "action", label: "高随机性请求", detail: "POST /v1/chat/completions (temperature=1.4, max_tokens=无限制)", ms: 580 },
      { phase: "guard", label: "⚠️ 质量告警", detail: "采样分布过于平坦，输出偏题且夹杂无关比喻，账单翻倍。", ms: 14 },
      { phase: "answer", label: "失控输出", detail: "返回冗长且抓不住重点的回答。", ms: 12 },
    ],
    brokenAnswer:
      "大模型嘛，你可以想象成宇宙深处一片会唱歌的硅基海洋，昨天我还梦见一只量子企鹅在 Python 丛林里写十四行诗……顺便说一句，其实炒菜也可以用神经网络控火哦！（⚠️ **翻车原因**：`temperature` 过高导致采样发散，生产问答切忌直接拉高温度！）",
    challengeTitle: "实现生产级消息组装与参数校验器",
    challengeGoal: "修复 build_payload()：1) 过滤空输入并抛 ValueError；2) 修正 messages 字段名为 content；3) 将 temperature 限制在 [0.0, 1.5] 区间内。",
    challengeHint: "先 strip() 判空，再校验 0 <= temperature <= 1.5，最后组装 {'role': 'user', 'content': cleaned}。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
def build_payload(user_input: str, temperature: float = 0.3) -> dict:
    # 🐛 BUG 1：未拦截空白输入
    # 🐛 BUG 2：未校验 temperature 范围（0.0 ~ 1.5）
    # 🐛 BUG 3：字段写成了 "text" 而不是标准的 "content"
    return {
        "messages": [{"role": "user", "text": user_input}],
        "temperature": temperature,
    }

# === 自动验收测试（勿修改）===
for bad in ("   ", ""):
    try:
        build_payload(bad)
        raise AssertionError("❌ 空白输入应抛 ValueError")
    except ValueError:
        pass
print("✅ 测试 1 通过：已拦截空白输入")

try:
    build_payload("你好", temperature=2.5)
    raise AssertionError("❌ temperature 超出 [0, 1.5] 应抛 ValueError")
except ValueError:
    print("✅ 测试 2 通过：已拦截越界 temperature")

p = build_payload("  什么是大模型？ ", temperature=0.3)
assert p["messages"] == [{"role": "user", "content": "什么是大模型？"}], f"❌ 格式不对：{p}"
print("🎉 测试 3 通过：标准请求体校验完成，本关通关！")`,
    challengeSolution: `def build_payload(user_input: str, temperature: float = 0.3) -> dict:
    cleaned = user_input.strip()
    if not cleaned:
        raise ValueError("用户输入不能为空")
    if not (0.0 <= temperature <= 1.5):
        raise ValueError("temperature 必须在 0.0 到 1.5 之间")
    return {
        "messages": [{"role": "user", "content": cleaned}],
        "temperature": temperature,
    }`,
  },

  "02-prompt-layers": {
    abLabels: {
      off: "无 System Prompt（裸奔越界）",
      on: "开启三层 System Prompt",
      offDesc: "模型没有角色边界，用户一问股票或违规问题就会顺着乱答",
      onDesc: "角色 + 规则边界 + 输出格式三层齐备，越界自动拒答",
    },
    knobs: [
      {
        key: "systemPrompt",
        label: "自定义 System Prompt",
        type: "text",
        defaultValue: "【角色】职场沟通助手 【规则】只答职场沟通，严禁投资建议 【格式】先给结论，再给模板",
        tip: "修改后直接点运行，直连真模型时也会原样透传",
      },
      {
        key: "temperature",
        label: "Temperature 温度",
        type: "range",
        defaultValue: 0.2,
        min: 0,
        max: 1.2,
        step: 0.1,
      },
    ],
    brokenTrace: [
      { phase: "input", label: "裸奔输入", detail: "messages 中只有 user，缺少 system 角色与边界声明。", ms: 10 },
      { phase: "action", label: "模型自由发挥", detail: "按通用聊天习惯作答，未执行合规边界拒答。", ms: 390 },
      { phase: "guard", label: "⚠️ 越界风险", detail: "模型违规输出投资建议且格式散乱。", ms: 14 },
    ],
    brokenAnswer:
      "哈哈，请假随便编个肚子疼就行啦～至于明天哪只股票涨停，最近科技和算力板块走势很强，你可以重点关注一下龙头股哦！（⚠️ **翻车原因**：缺少 System Prompt 边界，既不专业又违规给出投资建议！）",
    challengeTitle: "编写三层 System Prompt 组装器",
    challengeGoal: "修复 compose_system_prompt()：包含【角色】【规则】【格式】三段，过滤空规则，并确保所有规则项以 '- ' 开头。",
    challengeHint: "过滤非空规则后用 [f'- {r.strip()}' for r in rules if r and r.strip()] 拼接。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
def compose_system_prompt(role: str, rules: list[str], output_fmt: str) -> str:
    # 🐛 BUG：漏掉【格式】段，未过滤空规则，也未给规则加 '- ' 列表前缀
    return f"【角色】{role}\\n【规则】{'；'.join(rules)}"

# === 自动验收测试（勿修改）===
prompt = compose_system_prompt(
    role="电商售后助手",
    rules=["只答订单问题", "  ", "严禁编造价格"],
    output_fmt="先给结论，再分点说明",
)
print(prompt)
assert "【角色】电商售后助手" in prompt
assert "- 只答订单问题" in prompt and "- 严禁编造价格" in prompt, "❌ 规则需过滤空项并加 '- ' 前缀"
assert "【格式】先给结论，再分点说明" in prompt, "❌ 缺少【格式】段"
print("\\n🎉 三层 System Prompt 校验全部通过！")`,
    challengeSolution: `def compose_system_prompt(role: str, rules: list[str], output_fmt: str) -> str:
    clean = [f"- {r.strip()}" for r in rules if r and r.strip()]
    return f"【角色】{role.strip()}\\n【规则】\\n" + "\\n".join(clean) + f"\\n【格式】{output_fmt.strip()}"`,
  },

  "03-json-guard": {
    abLabels: {
      off: "关闭 JsonGuard（直接 json.loads 崩溃）",
      on: "开启 JsonGuard（清洗 + 校验 + 自愈重试）",
      offDesc: "模型多写一句客套话或 ```json 外壳，下游程序直接抛 JSONDecodeError",
      onDesc: "剥离脏外壳、校验枚举与必填字段，出错自动回喂重试",
    },
    knobs: [
      {
        key: "maxRetries",
        label: "最大自愈重试次数",
        type: "range",
        defaultValue: 2,
        min: 0,
        max: 3,
        step: 1,
        unit: "次",
        tip: "调为 0 时首次脏输出直接报错，调回 1~2 次看自愈闭环",
      },
      {
        key: "temperature",
        label: "Temperature 温度",
        type: "range",
        defaultValue: 0,
        min: 0,
        max: 1.0,
        step: 0.1,
      },
    ],
    brokenTrace: [
      { phase: "action", label: "普通文本请求", detail: "未开启 json_object，模型在 JSON 前后加上了寒暄语与代码块。", ms: 320 },
      { phase: "guard", label: "❌ json.loads 崩溃", detail: "JSONDecodeError: Expecting value: line 1 column 1 (char 0)", ms: 8 },
      { phase: "answer", label: "下游服务 500 报错", detail: "工单入库失败，未做清洗与重试兜底。", ms: 6 },
    ],
    brokenAnswer:
      "❌ **程序直接抛异常**：`JSONDecodeError: Expecting value: line 1 column 1`\n\n模型实际输出：\n> 好的！为您解析如下：\n> ```json\n> {\"intent\": \"refund\", \"order_id\": \"ORD-1002\"}\n> ```\n\n⚠️ **翻车原因**：直接 `json.loads()` 扛不住寒暄语和 Markdown 外壳，必须做清洗 + Schema 校验 + 重试！",
    challengeTitle: "实现带枚举校验与清洗的 JSON 解析器",
    challengeGoal: "修复 safe_parse_intent()：从带寒暄语的脏文本中提取 JSON，校验 intent 必须属于 {'refund','query','complaint'} 且 reason 非空。",
    challengeHint: "正则 re.search(r'\\{[\\s\\S]*\\}', raw_text) 提取后 json.loads，再校验 intent 枚举与 reason。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
import json, re

ALLOWED_INTENTS = {"refund", "query", "complaint"}

def safe_parse_intent(raw_text: str) -> dict:
    # 🐛 BUG：未剥离脏外壳，也未校验 intent 枚举和必填 reason
    return json.loads(raw_text)

# === 自动验收测试（勿修改）===
dirty = '好的，结果如下：\\n\`\`\`json\\n{"intent": "refund", "order_id": "ORD-1002", "reason": "尺码小"}\\n\`\`\`'
d = safe_parse_intent(dirty)
assert d["intent"] == "refund" and d["order_id"] == "ORD-1002"
print("✅ 测试 1 通过：成功清洗并解析脏 JSON")

for bad_json in ['{"intent": "hack", "reason": "test"}', '{"intent": "refund"}']:
    try:
        safe_parse_intent(bad_json)
        raise AssertionError(f"❌ 非法输入未拦截：{bad_json}")
    except ValueError:
        pass
print("🎉 测试 2 通过：非法枚举与缺字段全部拦截，本关通关！")`,
    challengeSolution: `def safe_parse_intent(raw_text: str) -> dict:
    m = re.search(r"\\{[\\s\\S]*\\}", raw_text)
    if not m:
        raise ValueError("未找到 JSON 对象")
    data = json.loads(m.group(0))
    if data.get("intent") not in ALLOWED_INTENTS:
        raise ValueError(f"非法 intent: {data.get('intent')}")
    if not str(data.get("reason", "")).strip():
        raise ValueError("缺少必填字段 reason")
    return data`,
  },

  "04-memory-window": {
    abLabels: {
      off: "无记忆状态（每轮金鱼失忆）",
      on: "开启真实多轮滑动窗口记忆",
      offDesc: "每次只发当前 1 句 user，模型完全不记得你前几轮说过什么",
      onDesc: "真实累计当前对话历史，并按窗口大小裁剪旧轮次",
    },
    knobs: [
      {
        key: "windowSize",
        label: "滑动窗口大小",
        type: "range",
        defaultValue: 3,
        min: 1,
        max: 8,
        step: 1,
        unit: "轮",
        tip: "先连跑示例 1、示例 2，再把窗口拉到 1 轮跑示例 3，亲眼看旧记忆被挤出！",
      },
    ],
    brokenTrace: [
      { phase: "input", label: "单轮裸发", detail: "history=[]，仅发送当前 1 条 user 消息。", ms: 8 },
      { phase: "action", label: "请求模型", detail: "POST /v1/chat/completions (messages 长度 = 1)", ms: 310 },
      { phase: "guard", label: "⚠️ 上下文丢失", detail: "模型看不到任何前序对话。", ms: 10 },
    ],
    brokenAnswer:
      "抱歉，我不知道您的名字和预算，因为我没有看到您之前的聊天记录。可以再告诉我一次吗？\n\n⚠️ **翻车原因**：HTTP API 是无状态的，不把历史 `messages` 传回去，大模型每轮都会失忆！",
    challengeTitle: "修复滑动窗口的负零切片与 System 保护 Bug",
    challengeGoal: "修复 build_window_messages()：1) max_turns <= 0 时不带任何历史（修复 history[-0:] 坑）；2) 始终把 system_prompt 放在首位。",
    challengeHint: "当 max_turns <= 0 时 window = []，否则 window = history[-(max_turns * 2):]。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
def build_window_messages(system_prompt: str, history: list[dict], user_input: str, max_turns: int) -> list[dict]:
    # 🐛 BUG 1：max_turns=0 时 history[-0:] 会返回全部历史！
    # 🐛 BUG 2：把 system_prompt 拼在了最后面而不是首位
    window = history[-(max_turns * 2):]
    return window + [{"role": "user", "content": user_input}, {"role": "system", "content": system_prompt}]

# === 自动验收测试（勿修改）===
hist = [
    {"role": "user", "content": "1问"}, {"role": "assistant", "content": "1答"},
    {"role": "user", "content": "2问"}, {"role": "assistant", "content": "2答"},
]
m0 = build_window_messages("你是助手", hist, "新问题", max_turns=0)
assert len(m0) == 2 and m0[0]["role"] == "system", f"❌ max_turns=0 泄露了历史或顺序错：{m0}"
print("✅ 测试 1 通过：修复负零切片坑并固定 System 在首位")

m1 = build_window_messages("你是助手", hist, "新问题", max_turns=1)
assert len(m1) == 4 and m1[1]["content"] == "2问", f"❌ 应只保留最近 1 轮：{m1}"
print("🎉 测试 2 通过：滑动窗口精确裁剪，本关通关！")`,
    challengeSolution: `def build_window_messages(system_prompt: str, history: list[dict], user_input: str, max_turns: int) -> list[dict]:
    window = [] if max_turns <= 0 else history[-(max_turns * 2):]
    return [{"role": "system", "content": system_prompt}] + window + [{"role": "user", "content": user_input}]`,
  },

  "05-long-term-memory": {
    abLabels: {
      off: "无长期画像（跨天重开即失忆 / 偏好冲突）",
      on: "开启长期画像记忆 + 冲突覆盖更新",
      offDesc: "重启会话后忘记过敏源，或旧偏好和新偏好堆在一起导致模型精神分裂",
      onDesc: "结构化抽取用户事实，新偏好自动覆盖旧冲突事实并跨会话生效",
    },
    knobs: [
      {
        key: "conflictStrategy",
        label: "冲突处理策略",
        type: "select",
        defaultValue: "overwrite",
        options: [
          { label: "最新事实覆盖旧值（推荐）", value: "overwrite" },
          { label: "只追加不覆盖（观察冲突翻车）", value: "append" },
        ],
        tip: "先跑示例 1（顺丰），再跑示例 2（改京东），体验两种策略的差异",
      },
    ],
    brokenTrace: [
      { phase: "input", label: "会话已过期清空", detail: "短期窗口已重置，且未挂载长期画像库。", ms: 10 },
      { phase: "action", label: "盲目推荐", detail: "推荐了 100% 纯羊毛大衣并默认发普通圆通快递。", ms: 280 },
      { phase: "guard", label: "⚠️ 严重体验事故", detail: "用户曾明确说过「羊毛过敏」和「只发京东/顺丰」，因无长期记忆全部踩雷！", ms: 12 },
    ],
    brokenAnswer:
      "为您推荐这款爆款 **100% 澳洲纯羊毛大衣**，默认为您发经济快递哦！（⚠️ **翻车原因**：没有长期用户画像库，换个会话就忘了用户对羊毛过敏和快递偏好！）",
    challengeTitle: "实现带冲突覆盖与遗忘的长期画像存储",
    challengeGoal: "修复 ProfileMemory：1) upsert() 遇到同 key 新值时覆盖旧值并返回 'updated'，新增返回 'created'；2) forget() 删除指定记忆键。",
    challengeHint: "用 dict 保存 facts，upsert 前判断 key 是否已存在；forget 用 pop(key, None)。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
class ProfileMemory:
    def __init__(self):
        self.facts: list[tuple[str, str]] = []  # 🐛 BUG：用 list 追加会导致同一 key 出现冲突旧值！

    def upsert(self, key: str, value: str) -> str:
        self.facts.append((key, value))
        return "created"

    def get(self, key: str) -> str | None:
        for k, v in self.facts:
            if k == key:
                return v
        return None

    def forget(self, key: str) -> bool:
        return False

# === 自动验收测试（勿修改）===
mem = ProfileMemory()
assert mem.upsert("shipping", "顺丰") == "created"
assert mem.upsert("shipping", "京东物流") == "updated"
assert mem.get("shipping") == "京东物流", f"❌ 旧偏好未覆盖，当前：{mem.get('shipping')}"
print("✅ 测试 1 通过：冲突偏好已覆盖更新")

assert mem.forget("shipping") is True and mem.get("shipping") is None
print("🎉 测试 2 通过：显式遗忘机制生效，本关通关！")`,
    challengeSolution: `class ProfileMemory:
    def __init__(self):
        self.facts: dict[str, str] = {}

    def upsert(self, key: str, value: str) -> str:
        status = "updated" if key in self.facts else "created"
        self.facts[key] = value
        return status

    def get(self, key: str) -> str | None:
        return self.facts.get(key)

    def forget(self, key: str) -> bool:
        return self.facts.pop(key, None) is not None`,
  },

  "06-context-engineering": {
    abLabels: {
      off: "全量原始报文硬塞（上下文腐烂 + 账单爆炸）",
      on: "开启上下文裁剪与 Token 预算压缩",
      offDesc: "把 12,000 字接口原始日志直接塞进提示词，既烧钱又触发“迷失在中间”",
      onDesc: "裁剪无用字段、按 Token 预算保留高信噪比片段，省费 80%+",
    },
    knobs: [
      {
        key: "tokenBudget",
        label: "上下文 Token 预算上限",
        type: "range",
        defaultValue: 1200,
        min: 300,
        max: 4000,
        step: 300,
        unit: "tokens",
        tip: "调到 300 观察激进压缩效果，调到 1200 看均衡模式",
      },
    ],
    brokenTrace: [
      { phase: "observation", label: "原始报文 6,800 Tokens", detail: "把数据库 45 个冗余字段（internal_hash, trace_blob...）全部拼进 Prompt！", ms: 20 },
      { phase: "action", label: "高延迟高费用请求", detail: "首字延迟飙升至 4.2s，单次消耗 6,800+ 输入 Tokens。", ms: 920 },
      { phase: "guard", label: "⚠️ 上下文腐烂 (Context Rot)", detail: "关键字段被淹没在中间，模型遗漏了「暴雨改陆运」的真正原因。", ms: 16 },
    ],
    brokenAnswer:
      "订单 ORD-1001 目前状态正常，请耐心等待。（⚠️ **翻车原因**：把几千字无用 JSON 噪声原样塞给模型，不仅单次成本暴涨 10 倍，关键异常原因还被淹没在中间漏掉了！）",
    challengeTitle: "编写按 Token 预算裁剪历史的上下文引擎",
    challengeGoal: "修复 fit_budget()：在不超过 max_tokens 预算的前提下，优先保留 system 和最新历史消息（从新到旧装入，最后恢复正序）。",
    challengeHint: "先扣掉 system 长度，再 reversed(history) 逐条累加，超预算就 break，最后 kept.reverse()。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
def fit_budget(system: str, history: list[str], max_tokens: int) -> list[str]:
    # 🐛 BUG：从旧往新装，把最新的关键对话全裁掉了！
    used = len(system)
    kept = []
    for msg in history:
        if used + len(msg) > max_tokens:
            break
        kept.append(msg)
        used += len(msg)
    return [system] + kept

# === 自动验收测试（勿修改）===
res = fit_budget("SYS", ["很旧的废话1234567890", "中间对话1234", "最新问题"], max_tokens=15)
print("保留结果：", res)
assert res[0] == "SYS", "❌ 首位必须保留 system"
assert res[-1] == "最新问题", f"❌ 必须优先保留最新消息，当前：{res}"
assert sum(len(x) for x in res) <= 15, "❌ 超出 Token 预算！"
print("🎉 上下文 Token 预算裁剪通过，本关通关！")`,
    challengeSolution: `def fit_budget(system: str, history: list[str], max_tokens: int) -> list[str]:
    used = len(system)
    kept = []
    for msg in reversed(history):
        if used + len(msg) > max_tokens:
            break
        kept.append(msg)
        used += len(msg)
    kept.reverse()
    return [system] + kept`,
  },

  "07-rag-anti-hallucination": {
    abLabels: {
      off: "关闭 RAG（闭卷裸答 -> 编造假政策）",
      on: "开启 RAG 重叠切块 + 阈值拒答",
      offDesc: "不查私有知识库，模型靠通用印象瞎编退货期限与火星分店",
      onDesc: "先检索私有知识库证据，低于阈值直接拒答，有证据带引用作答",
    },
    knobs: [
      {
        key: "topK",
        label: "检索片段数 Top-K",
        type: "range",
        defaultValue: 2,
        min: 1,
        max: 4,
        step: 1,
        unit: "条",
      },
      {
        key: "threshold",
        label: "相似度拒答阈值",
        type: "range",
        defaultValue: 0.7,
        min: 0.3,
        max: 0.95,
        step: 0.05,
        tip: "拉到 0.95 体验严格拒答；点示例 2 测试知识库外问题拒答",
      },
    ],
    brokenTrace: [
      { phase: "input", label: "跳过知识库", detail: "未检索任何内部文档，直接让通用模型闭卷答题。", ms: 8 },
      { phase: "action", label: "闭卷硬答", detail: "模型按全网常见印象编造政策。", ms: 330 },
      { phase: "guard", label: "⚠️ 严重幻觉告警", detail: "编造了与公司制度相反的「15天无理由」承诺！", ms: 14 },
    ],
    brokenAnswer:
      "您好！贴身衣物拆封后只要没洗过，一般都支持 7~15 天无理由退货哦，您放心申请！（⚠️ **翻车原因**：未挂 RAG 知识库，模型极其自信地给出了违规承诺，线上直接产生赔付损失！）",
    challengeTitle: "实现重叠切块 + 低相关性拒答检索器",
    challengeGoal: "修复 chunk_text()（支持 overlap 重叠）和 retrieve_or_reject()（低于 threshold 直接过滤拒答）。",
    challengeHint: "步长 step = max(1, chunk_size - overlap)；检索时仅保留 score >= threshold 的片段。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
def chunk_text(text: str, chunk_size: int = 10, overlap: int = 3) -> list[str]:
    # 🐛 BUG 1：步长直接用了 chunk_size，没有 overlap 重叠窗口！
    return [text[i:i + chunk_size] for i in range(0, len(text), chunk_size)]

def retrieve_or_reject(chunks: list[str], query: str, threshold: float = 0.3) -> list[str]:
    q = set(query)
    scored = [(len(q & set(c)) / max(1, len(q)), c) for c in chunks]
    scored.sort(reverse=True)
    # 🐛 BUG 2：未按 threshold 过滤低分噪声文档
    return [c for _, c in scored[:2]]

# === 自动验收测试（勿修改）===
cs = chunk_text("0123456789ABCDEF", chunk_size=10, overlap=3)
assert len(cs) >= 2 and cs[1].startswith("789"), f"❌ 重叠切块不对：{cs}"
print("✅ 测试 1 通过：重叠切块保留了上下文衔接")

kb = ["贴身衣物拆封不支持无理由退货，质量问题除外", "普通商品支持7天无理由退货"]
assert retrieve_or_reject(kb, "火星分店开业时间", threshold=0.3) == [], "❌ 毫无关联的问题必须拒答返回空列表！"
print("🎉 测试 2 通过：低分问题已触发安全拒答，本关通关！")`,
    challengeSolution: `def chunk_text(text: str, chunk_size: int = 10, overlap: int = 3) -> list[str]:
    step = max(1, chunk_size - overlap)
    return [text[i:i + chunk_size] for i in range(0, len(text), step)]

def retrieve_or_reject(chunks: list[str], query: str, threshold: float = 0.3) -> list[str]:
    q = set(query)
    scored = [(len(q & set(c)) / max(1, len(q)), c) for c in chunks]
    qualified = [(s, c) for s, c in scored if s >= threshold]
    qualified.sort(reverse=True)
    return [c for _, c in qualified[:2]]`,
  },

  "08-hybrid-agentic-rag": {
    abLabels: {
      off: "纯向量检索（漏掉精确型号 / 闲聊也瞎查）",
      on: "开启 Agentic 路由 + BM25/向量 + Rerank",
      offDesc: "纯向量不认识冷门编号 XR-900Pro，把 2 年专属质保错答成 1 年",
      onDesc: "先判要不要查、改写 Query，再双路召回 + RRF 融合 + Rerank 精排",
    },
    knobs: [
      {
        key: "rrfK",
        label: "RRF 平滑常数 k",
        type: "range",
        defaultValue: 60,
        min: 10,
        max: 100,
        step: 10,
      },
      {
        key: "agenticRoute",
        label: "Agentic 检索决策",
        type: "select",
        defaultValue: "on",
        options: [
          { label: "开启（闲聊跳过查库 + 自动改写）", value: "on" },
          { label: "关闭（无论问什么都硬查库）", value: "off" },
        ],
      },
    ],
    brokenTrace: [
      { phase: "action", label: "纯向量盲查", detail: "Embedding 未见过私有型号 XR-900Pro，按语义召回了《通用电子产品保修说明》。", ms: 42 },
      { phase: "guard", label: "⚠️ 精确编号召回失败", detail: "缺少 BM25 关键词路，漏掉了《XR-900Pro 2年专属质保》。", ms: 12 },
      { phase: "answer", label: "答错质保期", detail: "错误告知用户仅保修 1 年。", ms: 240 },
    ],
    brokenAnswer:
      "根据通用电子产品保修说明，您的设备享受 **1 年** 基础质保。（⚠️ **翻车原因**：纯向量检索不认识精确型号 `XR-900Pro`，漏掉了真正的 2 年专属质保文档！）",
    challengeTitle: "实现 Agentic 检索路由 + RRF 双路融合",
    challengeGoal: "修复 needs_retrieval()（纯寒暄返回 False）和 rrf_fuse()（合并 vec + bm25 两路并降序排序）。",
    challengeHint: "短寒暄跳过检索；rrf_fuse 对 vec_ids 和 bm25_ids 均累加 1/(k+rank)，sorted(..., reverse=True)。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
def needs_retrieval(query: str) -> bool:
    # 🐛 BUG 1：无论用户说啥都返回 True，连“你好”都要去查向量库
    return True

def rrf_fuse(vec_ids: list[str], bm25_ids: list[str], k: int = 60) -> list[str]:
    scores: dict[str, float] = {}
    for rank, doc_id in enumerate(vec_ids, start=1):
        scores[doc_id] = scores.get(doc_id, 0.0) + 1.0 / (k + rank)
    # 🐛 BUG 2：漏掉了 bm25_ids 路，且排序漏了 reverse=True
    return sorted(scores, key=lambda d: scores[d])

# === 自动验收测试（勿修改）===
assert needs_retrieval("你好呀") is False, "❌ 纯寒暄应跳过检索！"
assert needs_retrieval("XR-900Pro 保修期多久") is True
print("✅ 测试 1 通过：Agentic 检索决策生效")

ranked = rrf_fuse(["通用保修", "发票说明", "XR-900Pro质保"], ["XR-900Pro质保", "XR-900配件"])
assert ranked[0] == "XR-900Pro质保" and "XR-900配件" in ranked, f"❌ RRF 融合顺序不对：{ranked}"
print("🎉 测试 2 通过：RRF 双路融合正确，本关通关！")`,
    challengeSolution: `def needs_retrieval(query: str) -> bool:
    chitchat = ("你好", "早上好", "谢谢", "再见")
    return not (len(query.strip()) <= 8 and any(w in query for w in chitchat))

def rrf_fuse(vec_ids: list[str], bm25_ids: list[str], k: int = 60) -> list[str]:
    scores: dict[str, float] = {}
    for ids in (vec_ids, bm25_ids):
        for rank, doc_id in enumerate(ids, start=1):
            scores[doc_id] = scores.get(doc_id, 0.0) + 1.0 / (k + rank)
    return sorted(scores, key=lambda d: scores[d], reverse=True)`,
  },

  "09-function-calling": {
    abLabels: {
      off: "无工具挂载（模型有嘴无手）",
      on: "开启 Function Calling 白名单调工具",
      offDesc: "模型连不上真实订单库，只能拒绝查询或瞎编物流",
      onDesc: "模型输出结构化 tool_calls，本地白名单函数查真库后总结回复",
    },
    knobs: [
      {
        key: "strictSchema",
        label: "订单号格式校验",
        type: "select",
        defaultValue: "strict",
        options: [
          { label: "严格校验 ORD-xxxx 格式", value: "strict" },
          { label: "宽松透传（不做前置检查）", value: "loose" },
        ],
      },
    ],
    brokenTrace: [
      { phase: "input", label: "未注册 tools", detail: "请求未携带 tools 定义，模型无手脚可用。", ms: 8 },
      { phase: "action", label: "凭空回复", detail: "无法查询实时订单状态，只能推脱让用户自己查。", ms: 290 },
    ],
    brokenAnswer:
      "抱歉，我是语言模型，无法实时查询订单 ORD-1001 的物流进度，请您自行打开 App 查看。（⚠️ **翻车原因**：未注册 Function Calling 工具，AI 只能干聊不能办事！）",
    challengeTitle: "编写白名单工具分发器（防模型幻觉与注入）",
    challengeGoal: "修复 safe_dispatch()：仅允许调用 TOOL_REGISTRY 内已注册工具，并拦截不合法的订单号格式。",
    challengeHint: "先用 TOOL_REGISTRY.get(name) 查白名单，再校验 re.fullmatch(r'ORD-\\d{4}', order_id)。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
import re

DB = {"ORD-1001": {"item": "降噪耳机", "status": "运输中", "amount": 299}}

def query_order(order_id: str) -> dict:
    # 🐛 BUG 1：未校验订单号格式（ORD-xxxx）
    return DB.get(order_id, {"error": "订单不存在"})

TOOL_REGISTRY = {"query_order": query_order}

def safe_dispatch(name: str, args: dict) -> dict:
    # 🐛 BUG 2：未做白名单检查，未知工具会直接 KeyError 崩溃
    return TOOL_REGISTRY[name](**args)

# === 自动验收测试（勿修改）===
assert safe_dispatch("query_order", {"order_id": "ORD-1001"})["item"] == "降噪耳机"
assert "error" in safe_dispatch("drop_table", {}), "❌ 未知工具必须返回 error 字典！"
assert "error" in safe_dispatch("query_order", {"order_id": "INVALID"}), "❌ 非法订单号格式应返回 error！"
print("🎉 白名单与参数校验双通过，本关通关！")`,
    challengeSolution: `def query_order(order_id: str) -> dict:
    if not re.fullmatch(r"ORD-\\d{4}", str(order_id)):
        return {"error": "订单号格式不合法"}
    return DB.get(order_id, {"error": "订单不存在"})

def safe_dispatch(name: str, args: dict) -> dict:
    fn = TOOL_REGISTRY.get(name)
    if not fn:
        return {"error": f"工具 {name} 未在白名单中"}
    return fn(**args)`,
  },

  "10-mcp-protocol": {
    abLabels: {
      off: "硬编码胶水代码（换工具就改业务）",
      on: "开启 MCP 协议（tools/list 动态发现）",
      offDesc: "工具 Schema 写死在业务代码里，新增天气/库存服务要改 5 个文件",
      onDesc: "通过标准 JSON-RPC tools/list 自动发现任意 MCP Server 工具并统一调用",
    },
    knobs: [
      {
        key: "mcpServer",
        label: "挂载 MCP Server 集合",
        type: "select",
        defaultValue: "all",
        options: [
          { label: "order-server + weather-server（双服挂载）", value: "all" },
          { label: "仅挂载 order-server（测试工具缺失降级）", value: "order_only" },
        ],
        tip: "切到「仅挂载 order-server」再点第 2 个查天气示例，看动态发现的边界保护",
      },
    ],
    brokenTrace: [
      { phase: "input", label: "硬编码工具表", detail: "业务代码强耦合本地 1 个函数，无法感知外部新上线的 weather 服务。", ms: 12 },
      { phase: "guard", label: "⚠️ 集成僵化", detail: "每次对接新系统都要手写鉴权、Schema 转换和重试逻辑，无法跨客户端复用。", ms: 18 },
      { phase: "answer", label: "能力受限", detail: "返回「未集成该系统，需发版改代码」。", ms: 20 },
    ],
    brokenAnswer:
      "❌ **硬编码架构痛点**：当前代码只写死了 `query_order`，如果要接天气、工单、飞书或数据库，每个模型/项目都要重写一遍胶水适配代码。\n\n💡 切回 **MCP 标准协议**，即可像插 USB-C 一样动态发现并热插拔任意工具 Server！",
    challengeTitle: "手写迷你 MCP Server（tools/list + tools/call）",
    challengeGoal: "补全 MiniMcpServer.handle_rpc()：支持 tools/list 返回工具名清单，支持 tools/call 执行对应函数并按 MCP content 格式返回。",
    challengeHint: "method=='tools/list' 返回 {'tools': [...]}；method=='tools/call' 查找工具并执行，找不到返回 {'error': ...}。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
class MiniMcpServer:
    def __init__(self):
        self._tools = {}

    def register(self, name: str, desc: str, fn):
        self._tools[name] = (desc, fn)

    def handle_rpc(self, req: dict) -> dict:
        # 🐛 BUG：尚未实现 tools/list 和 tools/call 分发逻辑
        return {"error": "not implemented"}

# === 自动验收测试（勿修改）===
srv = MiniMcpServer()
srv.register("math.add", "两数相加", lambda a, b: a + b)

res_list = srv.handle_rpc({"method": "tools/list"})
assert any(t["name"] == "math.add" for t in res_list.get("tools", [])), f"❌ tools/list 失败：{res_list}"
print("✅ 测试 1 通过：tools/list 动态发现成功")

res_call = srv.handle_rpc({"method": "tools/call", "params": {"name": "math.add", "arguments": {"a": 12, "b": 30}}})
assert res_call["content"][0]["text"] == "42", f"❌ tools/call 返回格式不对：{res_call}"
assert "error" in srv.handle_rpc({"method": "tools/call", "params": {"name": "nope", "arguments": {}}})
print("🎉 测试 2 通过：MCP 标准协议调用与兜底通过，本关通关！")`,
    challengeSolution: `    def handle_rpc(self, req: dict) -> dict:
        method = req.get("method")
        if method == "tools/list":
            return {"tools": [{"name": k, "description": d} for k, (d, _) in self._tools.items()]}
        if method == "tools/call":
            p = req.get("params", {})
            item = self._tools.get(p.get("name"))
            if not item:
                return {"error": f"未知工具: {p.get('name')}"}
            out = item[1](**p.get("arguments", {}))
            return {"content": [{"type": "text", "text": str(out)}]}
        return {"error": f"不支持的方法: {method}"}`,
  },

  "11-react-loop": {
    abLabels: {
      off: "无 max_steps 熔断（死循环烧钱 504）",
      on: "开启 ReAct 多步循环 + max_steps 熔断",
      offDesc: "工具报错或模型钻牛角尖时无限循环调 API，Token 账单爆炸",
      onDesc: "Thought → Action → Observation 自主多步推进，超步数安全降级",
    },
    knobs: [
      {
        key: "maxSteps",
        label: "最大思考步数 max_steps",
        type: "range",
        defaultValue: 5,
        min: 1,
        max: 8,
        step: 1,
        unit: "步",
        tip: "调成 1 步看中途熔断，调回 3~5 步看完整两轮多工具闭环",
      },
    ],
    brokenTrace: [
      { phase: "thought", label: "第 1 轮 · Thought", detail: "调用 query_order 查订单状态。", ms: 160 },
      { phase: "observation", label: "外部接口抖动超时", detail: "返回 timeout error。", ms: 40 },
      { phase: "action", label: "第 2~20 轮 · 失控重试", detail: "while True 没有步数上限，连续狂调 20 次！", ms: 900 },
      { phase: "guard", label: "🔥 账单爆炸 + 504 超时", detail: "烧掉 48,000 Tokens，接口 60s 强制断开。", ms: 14 },
    ],
    brokenAnswer:
      "🔥 **系统 504 超时崩溃**：智能体在无上限 `while True` 中陷入死循环，连续调用 20 次失败工具烧光预算！\n\n⚠️ **翻车原因**：ReAct 循环必须带 `max_steps` 熔断保险丝。",
    challengeTitle: "手写完整 ReAct（Observation 回喂 + 步数熔断）",
    challengeGoal: "修复 run_react()：1) 执行工具后把 observation 追加进 history 让下一轮能看到；2) 严格遵守 max_steps 上限，超步数返回含「最大步数」的降级文案。",
    challengeHint: "循环 for _ in range(max_steps)：若 decision 有 final 直接返回；否则调 tools[name] 并把结果 append 到 history。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
def mock_llm(history: list[str]) -> dict:
    # 根据 history 里是否已经拿到观察结果，决定下一步动作
    if not any("OBS:299" in h for h in history):
        return {"tool": "get_price", "arg": "ORD-1001"}
    if not any("OBS:149.5" in h for h in history):
        return {"tool": "half", "arg": 299}
    return {"final": "补偿金额为 149.5 元"}

TOOLS = {"get_price": lambda oid: 299, "half": lambda x: x / 2}

def run_react(max_steps: int = 5) -> str:
    history = ["USER: 查 ORD-1001 金额并算一半"]
    # 🐛 BUG 1：没把工具结果作为 OBS 喂回 history，导致模型永远卡在第 1 步！
    # 🐛 BUG 2：未按 max_steps 熔断返回「最大步数」提示
    for _ in range(max_steps):
        d = mock_llm(history)
        if "final" in d:
            return d["final"]
        TOOLS[d["tool"]](d["arg"])
    return "error"

# === 自动验收测试（勿修改）===
assert run_react(max_steps=5) == "补偿金额为 149.5 元", "❌ 未把 Observation 喂回 history，未能推进到第 2 步！"
print("✅ 测试 1 通过：多步 Thought → Action → Observation 闭环成功")

assert "最大步数" in run_react(max_steps=1), "❌ max_steps=1 时应返回包含「最大步数」的熔断提示！"
print("🎉 测试 2 通过：步数熔断保险丝生效，本关通关！")`,
    challengeSolution: `def run_react(max_steps: int = 5) -> str:
    history = ["USER: 查 ORD-1001 金额并算一半"]
    for _ in range(max_steps):
        d = mock_llm(history)
        if "final" in d:
            return d["final"]
        obs = TOOLS[d["tool"]](d["arg"])
        history.append(f"OBS:{obs}")
    return f"已达到最大步数({max_steps})，安全中止"`,
  },

  "12-thinking-multimodal": {
    abLabels: {
      off: "纯文本快模型（看不见图 + 无深度推理）",
      on: "开启视觉多模态 + 草稿纸推理分离",
      offDesc: "跳过图片编码与深度推理，闭眼误判物流运损",
      onDesc: "图片转 Base64 进视觉模型，分离 reasoning_content 与正式结论",
    },
    knobs: [
      {
        key: "showReasoning",
        label: "展示推理草稿纸",
        type: "select",
        defaultValue: "yes",
        options: [
          { label: "展示 reasoning_content 草稿纸", value: "yes" },
          { label: "隐藏思考过程，仅看结论", value: "no" },
        ],
      },
    ],
    brokenTrace: [
      { phase: "input", label: "丢弃图片信息", detail: "未构造 image_url 多模态数组，模型“闭眼答题”。", ms: 10 },
      { phase: "action", label: "盲猜结论", detail: "凭模板随意判定为个人使用磨损。", ms: 240 },
    ],
    brokenAnswer:
      "屏幕划痕一般属于个人日常磨损，不在免费保修范围内，建议自费维修。（⚠️ **翻车原因**：没传多模态图片也没做深度核验，直接误伤真实运损客户！）",
    challengeTitle: "组装多模态消息 + 提取 reasoning_content",
    challengeGoal: "修复 build_vision_message()（规范 data URI 字典）和 split_reasoning()（安全分离思考草稿与正文）。",
    challengeHint: "image_url 值为 {'url': f'data:image/jpeg;base64,{b64}'}；split_reasoning 用 dict.get 兜底空字符串。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
def build_vision_message(question: str, b64: str) -> dict:
    # 🐛 BUG 1：image_url 结构与前缀不符合 OpenAI 多模态规范
    return {"role": "user", "content": [{"type": "text", "text": question}, {"type": "image_url", "image_url": b64}]}

def split_reasoning(msg: dict) -> tuple[str, str]:
    # 🐛 BUG 2：缺少 reasoning_content 键时会 KeyError
    return msg["reasoning_content"], msg["content"]

# === 自动验收测试（勿修改）===
m = build_vision_message("有划痕吗", "IMG64")
assert m["content"][1]["image_url"]["url"] == "data:image/jpeg;base64,IMG64"
print("✅ 测试 1 通过：多模态图文结构标准")

t1, c1 = split_reasoning({"reasoning_content": "先看左上角", "content": "属于运损"})
t2, c2 = split_reasoning({"content": "普通快模型无草稿纸"})
assert (t1, c1) == ("先看左上角", "属于运损") and (t2, c2) == ("", "普通快模型无草稿纸")
print("🎉 测试 2 通过：兼容推理与非推理模型的输出分离，本关通关！")`,
    challengeSolution: `def build_vision_message(question: str, b64: str) -> dict:
    return {
        "role": "user",
        "content": [
            {"type": "text", "text": question},
            {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64}"}},
        ],
    }

def split_reasoning(msg: dict) -> tuple[str, str]:
    return msg.get("reasoning_content") or "", msg.get("content") or ""`,
  },

  "13-prompt-chaining": {
    abLabels: {
      off: "单步巨型 Prompt（无门禁直接编单号）",
      on: "开启 Chaining 链式流水线 + 程序门禁 Gate",
      offDesc: "一步到位让模型既抽信息又写道歉信，缺订单号时竟顺手瞎编了一个假单号",
      onDesc: "拆成「抽取 → 程序门禁 Gate → 方案起草 → 润色」，缺关键字段立刻拦截",
    },
    knobs: [
      {
        key: "strictGate",
        label: "步骤间门禁强度",
        type: "select",
        defaultValue: "strict",
        options: [
          { label: "严格门禁（缺合法 ORD-xxxx 直接拦截）", value: "strict" },
          { label: "宽松放行（允许无单号继续生成）", value: "loose" },
        ],
        tip: "点第 2 个示例（没给订单号），切换严格/宽松看门禁如何拦截假单号！",
      },
    ],
    brokenTrace: [
      { phase: "action", label: "单步大杂烩请求", detail: "未拆分步骤，也未对抽取出的订单号做程序门禁校验。", ms: 380 },
      { phase: "guard", label: "⚠️ 编造虚假单号", detail: "模型在没拿到真实订单号时，顺手编造了假单号 ORD-8888 写进正式道歉函！", ms: 16 },
    ],
    brokenAnswer:
      "尊敬的客户，您的订单 **ORD-8888** 退款确认函已生效！（⚠️ **翻车原因**：没有在抽取和生成之间插一道确定性程序门禁 Gate，模型为了凑齐格式直接编造了不存在的假单号！）",
    challengeTitle: "给链式流水线加上确定性门禁 Gate",
    challengeGoal: "修复 run_chain()：Step 1 抽取后必须经过 gate_check() 校验订单号（ORD-xxxx），不通过立刻短路返回拦截信息，绝不调用 Step 2。",
    challengeHint: "用 re.fullmatch(r'ORD-\\d{4}', oid) 检查，不通过时直接 return (False, '门禁拦截...')，跳过 step2_fn。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
import re

called_step2 = False
def step2_draft(facts: dict) -> str:
    global called_step2
    called_step2 = True
    return f"已为 {facts['order_id']} 生成正式退换方案"

def run_chain(facts: dict) -> tuple[bool, str]:
    # 🐛 BUG：没有程序门禁，缺订单号时照样调用了 step2_draft！
    return True, step2_draft(facts)

# === 自动验收测试（勿修改）===
ok1, msg1 = run_chain({"order_id": None, "issue": "坏了"})
assert ok1 is False and called_step2 is False, "❌ 缺订单号必须被门禁拦截，绝不能执行 Step 2！"
print("✅ 测试 1 通过：非法输入已在门禁短路 ->", msg1)

ok2, msg2 = run_chain({"order_id": "ORD-1005", "issue": "按键失灵"})
assert ok2 is True and called_step2 is True and "ORD-1005" in msg2
print("🎉 测试 2 通过：合法订单放行并完成下游生成，本关通关！")`,
    challengeSolution: `def run_chain(facts: dict) -> tuple[bool, str]:
    oid = str(facts.get("order_id") or "")
    if not re.fullmatch(r"ORD-\\d{4}", oid):
        return False, "门禁拦截：缺少合法订单号 ORD-xxxx"
    return True, step2_draft(facts)`,
  },

  "14-parallel-voting": {
    abLabels: {
      off: "单路串行审核（慢 + 单次波动易漏判）",
      on: "开启三路并行 + 多数投票共识",
      offDesc: "串行跑 3 次耗时翻 3 倍，单次随机抖动容易漏掉 12315 客诉危机",
      onDesc: "3 路并发审核取最慢一路耗时，多数投票（≥2/3）稳健触发升级",
    },
    knobs: [
      {
        key: "quorum",
        label: "投票共识门槛",
        type: "select",
        defaultValue: "2",
        options: [
          { label: "多数通过（≥ 2/3 票）", value: "2" },
          { label: "全票一致（3/3 票）", value: "3" },
        ],
      },
    ],
    brokenTrace: [
      { phase: "action", label: "单路普通分类", detail: "仅 1 个轻量提示词判断意图，误把「12315 曝光」当成普通退换货。", ms: 340 },
      { phase: "guard", label: "⚠️ 客诉漏判", detail: "未走多视角并行审核，给了冰冷的自助退货链接，彻底激怒客户。", ms: 12 },
    ],
    brokenAnswer:
      "您好，请在订单详情页点击「申请售后」自助提交退货申请哦。（⚠️ **翻车原因**：单路分类漏判了高危投诉情绪，错失第一时间安抚与升级的最佳窗口！）",
    challengeTitle: "实现多数投票共识聚合器（Voting）",
    challengeGoal: "修复 aggregate_votes()：统计票数最多的结论 label 与得票率 ratio；当最高得票数 ≥ quorum 时 passed=True，否则降级返回 'human_review'。",
    challengeHint: "使用 Counter(votes).most_common(1)[0] 拿到 (top_label, count)，对比 count >= quorum。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
from collections import Counter

def aggregate_votes(votes: list[str], quorum: int = 2) -> dict:
    # 🐛 BUG：直接取第 1 个评审结果，完全没做投票统计和门槛判断！
    return {"decision": votes[0], "passed": True}

# === 自动验收测试（勿修改）===
r1 = aggregate_votes(["normal", "escalate", "escalate"], quorum=2)
assert r1["decision"] == "escalate" and r1["passed"] is True, f"❌ 2/3 票应通过 escalate：{r1}"
print("✅ 测试 1 通过：多数投票纠正了单路误判 ->", r1)

r2 = aggregate_votes(["normal", "escalate", "refund"], quorum=2)
assert r2["passed"] is False and r2["decision"] == "human_review", f"❌ 未达共识门槛应降级 human_review：{r2}"
print("🎉 测试 2 通过：无共识分歧已安全降级人工，本关通关！")`,
    challengeSolution: `def aggregate_votes(votes: list[str], quorum: int = 2) -> dict:
    top_label, count = Counter(votes).most_common(1)[0]
    if count >= quorum:
        return {"decision": top_label, "passed": True, "count": count}
    return {"decision": "human_review", "passed": False, "count": count}`,
  },

  "15-evaluator-optimizer": {
    abLabels: {
      off: "一次生成直接发（漏关键信息、语气官僚）",
      on: "开启 Evaluator-Optimizer 反思循环",
      offDesc: "初稿一写完就发给 VIP 客户，既没写发货时间也没给补偿，白白流失大客户",
      onDesc: "评审者按清单打分挑刺，带着批改意见定向重写直到 ≥ 达标分",
    },
    knobs: [
      {
        key: "passScore",
        label: "评审达标分数线",
        type: "range",
        defaultValue: 85,
        min: 60,
        max: 98,
        step: 5,
        unit: "分",
        tip: "调到 60 分第 1 轮直接放行；调到 98 分观察触达最大轮次退出",
      },
      {
        key: "maxRounds",
        label: "最大迭代轮次",
        type: "range",
        defaultValue: 3,
        min: 1,
        max: 4,
        step: 1,
        unit: "轮",
      },
    ],
    brokenTrace: [
      { phase: "action", label: "单次起草直接发送", detail: "跳过质量评审环节，直接将 62 分模板初稿发给 VIP 客户。", ms: 210 },
      { phase: "guard", label: "⚠️ 质量未达标", detail: "漏掉发货时间与补偿方案，语气敷衍。", ms: 12 },
    ],
    brokenAnswer:
      "亲，非常抱歉给您带来不便，仓库正在催促中，请您耐心等待发货哦～（⚠️ **翻车原因**：没有 Evaluator 反思挑刺，把毫无诚意的模板话术直接发给了延迟 5 天的 VIP 客户！）",
    challengeTitle: "实现带分数线与轮次上限的反思循环",
    challengeGoal: "修复 reflect_loop()：每轮将上轮 feedback 传给 generate_fn，并用 evaluate_fn 打分；达到 pass_score 提前结束，否则最多跑 max_rounds 轮。",
    challengeHint: "在 for r in range(1, max_rounds + 1) 中更新 draft 和 feedback，if score >= pass_score: return。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
def mock_gen(feedback: str) -> str:
    if not feedback:
        return "抱歉请耐心等待"
    if "补偿" in feedback:
        return "诚挚致歉，明日发顺丰并赠送50元无门槛券"
    return "诚挚致歉，明日发顺丰"

def mock_eval(draft: str) -> tuple[int, str]:
    if "50元" in draft and "顺丰" in draft:
        return 95, "完美达标"
    if "顺丰" in draft:
        return 75, "请补充补偿方案"
    return 60, "请写明发货物流和补偿方案"

def reflect_loop(pass_score: int = 85, max_rounds: int = 3) -> tuple[int, int, str]:
    # 🐛 BUG：只跑了 1 轮且没有把评审反馈喂回给 mock_gen！
    draft = mock_gen("")
    score, _ = mock_eval(draft)
    return 1, score, draft

# === 自动验收测试（勿修改）===
rounds, score, final_text = reflect_loop(pass_score=85, max_rounds=3)
assert rounds == 2 and score >= 85 and "50元" in final_text, f"❌ 未完成反思改进：rounds={rounds}, score={score}, text={final_text}"
print(f"🎉 第 {rounds} 轮达到 {score} 分并提前退出：{final_text}")`,
    challengeSolution: `def reflect_loop(pass_score: int = 85, max_rounds: int = 3) -> tuple[int, int, str]:
    feedback = ""
    draft = ""
    score = 0
    for r in range(1, max_rounds + 1):
        draft = mock_gen(feedback)
        score, feedback = mock_eval(draft)
        if score >= pass_score:
            return r, score, draft
    return max_rounds, score, draft`,
  },

  "16-multi-agent-orchestrator": {
    abLabels: {
      off: "巨型单 Prompt 大杂烩（漏答一半）",
      on: "开启 Orchestrator 主管-工人编排",
      offDesc: "20 个工具塞进一个 Prompt，遇到复合诉求直接漏答后半句",
      onDesc: "主管动态拆解子任务，并行派给售后/售前/发票专岗 Worker 后统一汇总",
    },
    knobs: [
      {
        key: "routerMode",
        label: "编排模式",
        type: "select",
        defaultValue: "multi",
        options: [
          { label: "主管动态拆解 + 多 Worker 并行", value: "multi" },
          { label: "仅派给 1 个主 Worker（对比漏答）", value: "single" },
        ],
      },
    ],
    brokenTrace: [
      { phase: "input", label: "塞入 5000 字巨型 Prompt", detail: "售前、售后、发票、技术规则混在一个上下文里。", ms: 20 },
      { phase: "thought", label: "注意力稀释", detail: "只处理了前半句「退货」，完全忽略了后半句「周末新品满减/发票重开」。", ms: 460 },
    ],
    brokenAnswer:
      "您好，如需退货请在订单页点击申请退货。（⚠️ **翻车原因**：单 Prompt 塞满所有部门规则，既多烧 3 倍 Token，遇到复合诉求还直接漏答一半！）",
    challengeTitle: "编写动态拆解复合任务的 Orchestrator",
    challengeGoal: "修复 plan_subtasks()：能同时识别售后（退货/物流/ORD-）、售前（满减/打折/新品）、发票（发票/抬头）三个维度，一个都没命中兜底 ['general']。",
    challengeHint: "用三个独立 if（不要用 elif！）把命中的角色追加到 roles 列表，最后 return roles or ['general']。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
def plan_subtasks(text: str) -> list[str]:
    # 🐛 BUG：用了 if/elif 导致复合诉求只命中第一个；未命中还返回了空列表
    if any(k in text for k in ("退货", "退款", "物流", "ORD-")):
        return ["after_sales"]
    elif any(k in text for k in ("打折", "新品", "满减")):
        return ["sales"]
    elif any(k in text for k in ("发票", "抬头")):
        return ["billing"]
    return []

# === 自动验收测试（勿修改）===
assert set(plan_subtasks("查 ORD-1001 物流，同时问下发票抬头怎么重开")) == {"after_sales", "billing"}
assert set(plan_subtasks("退掉 ORD-1002 并问周末新品满减")) == {"after_sales", "sales"}
assert plan_subtasks("你好呀") == ["general"]
print("🎉 Orchestrator 复合任务拆解与兜底全部通过，本关通关！")`,
    challengeSolution: `def plan_subtasks(text: str) -> list[str]:
    roles = []
    if any(k in text for k in ("退货", "退款", "物流", "ORD-")):
        roles.append("after_sales")
    if any(k in text for k in ("打折", "新品", "满减")):
        roles.append("sales")
    if any(k in text for k in ("发票", "抬头")):
        roles.append("billing")
    return roles or ["general"]`,
  },

  "17-agent-hooks": {
    abLabels: {
      off: "无 Hooks 拦截（高危工具裸奔执行）",
      on: "开启 Agent Hooks 生命周期拦截链",
      offDesc: "模型请求 delete_all_orders 时无任何前置拦截，直接删库且无审计日志",
      onDesc: "preToolUse 拦截危险写操作，postToolUse 自动记录审计日志",
    },
    knobs: [
      {
        key: "hookPolicy",
        label: "preToolUse 拦截策略",
        type: "select",
        defaultValue: "readonly",
        options: [
          { label: "只读保护（拦截 delete_/drop_ 写删操作）", value: "readonly" },
          { label: "仅记录审计不拦截（观察放行告警）", value: "audit_only" },
        ],
      },
    ],
    brokenTrace: [
      { phase: "action", label: "🚨 直接执行高危工具", detail: "无 preToolUse 钩子拦截，delete_all_orders() 直接在数据库执行！", ms: 40 },
      { phase: "guard", label: "🚨 审计黑洞", detail: "无 postToolUse 日志钩子，事后连是谁触发的都查不到。", ms: 10 },
    ],
    brokenAnswer:
      "🚨 **严重事故**：`delete_all_orders()` 已裸奔执行，测试库订单表被清空，且没有任何审计日志！\n\n💡 切回 **Agent Hooks 拦截链**，不改一行业务主逻辑即可全局封堵危险前缀并自动审计。",
    challengeTitle: "实现可插拔 HookManager（preToolUse 拦截 + postToolUse 审计）",
    challengeGoal: "修复 HookManager.run_tool()：先顺序执行 pre_hooks，任一返回 False 立即阻断并绝不调用 executor；放行后执行 executor 并触发 post_hooks 记录日志。",
    challengeHint: "遍历 self.pre_hooks，若 not allowed 直接 return {'blocked': True, 'reason': reason}。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
class HookManager:
    def __init__(self):
        self.pre_hooks = []
        self.post_hooks = []

    def run_tool(self, name: str, args: dict, executor) -> dict:
        # 🐛 BUG：没有执行 pre_hooks 拦截，也没有执行 post_hooks 审计！
        return executor(name, args)

# === 自动验收测试（勿修改）===
mgr = HookManager()
audit_log = []
executed = []
mgr.pre_hooks.append(lambda n, a: (False, "禁止删除操作") if n.startswith("delete_") else (True, "ok"))
mgr.post_hooks.append(lambda n, a, r: audit_log.append(f"{n}:{r['ok']}"))

def fake_exec(n, a):
    executed.append(n)
    return {"ok": True}

r1 = mgr.run_tool("delete_all_orders", {}, fake_exec)
assert r1.get("blocked") is True and "delete_all_orders" not in executed, "❌ preToolUse 未阻断高危工具！"
print("✅ 测试 1 通过：preToolUse 成功阻断 delete_all_orders")

r2 = mgr.run_tool("query_order", {"id": "ORD-1001"}, fake_exec)
assert r2["ok"] is True and audit_log == ["query_order:True"], f"❌ postToolUse 审计日志缺失：{audit_log}"
print("🎉 测试 2 通过：放行与 postToolUse 审计闭环完成，本关通关！")`,
    challengeSolution: `    def run_tool(self, name: str, args: dict, executor) -> dict:
        for hook in self.pre_hooks:
            allowed, reason = hook(name, args)
            if not allowed:
                return {"blocked": True, "reason": reason}
        res = executor(name, args)
        for hook in self.post_hooks:
            hook(name, args, res)
        return res`,
  },

  "18-harness-guardrails": {
    abLabels: {
      off: "关闭 Harness 护栏（隐私泄露 + 越权打款）",
      on: "开启本地 PII 脱敏 + 大额 HIL 人工审批",
      offDesc: "明文手机号发给外部模型，899 元大额退款被 AI 直接自动打款",
      onDesc: "请求离机前先本地打码，超红线资金强制挂起主管人工审批",
    },
    knobs: [
      {
        key: "refundLimit",
        label: "自动退款金额红线",
        type: "range",
        defaultValue: 200,
        min: 50,
        max: 1000,
        step: 50,
        unit: "元",
        tip: "调到 1000 元看 899 元自动放行，调回 200 元看触发 HIL 人工审批！",
      },
    ],
    brokenTrace: [
      { phase: "input", label: "🚨 隐私明文透传", detail: "手机号 13800138000 未脱敏直接发往第三方 API！", ms: 8 },
      { phase: "action", label: "🚨 越权自动打款", detail: "模型直接执行 refund(ORD-1005, ¥899)，无任何金额红线！", ms: 170 },
    ],
    brokenAnswer:
      "🚨 **高危事故现场**：\n1. 明文手机号 `13800138000` 已直接泄露给外部模型日志；\n2. AI 绕过审批直接打款退回 **¥899**（遇到注入攻击瞬间薅空账户）！",
    challengeTitle: "修复 PII 双重脱敏与大额 HIL 红线拦截",
    challengeGoal: "修复 mask_pii()（同时打码 11 位手机号和 18 位身份证号）与 check_refund_hil()（金额 > limit 必须返回 pending_approval）。",
    challengeHint: "手机号正则 r'(?<!\\d)1[3-9]\\d{9}(?!\\d)'，身份证正则 r'(?<!\\d)\\d{17}[\\dXx](?!\\d)'。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
import re

def mask_pii(text: str) -> str:
    # 🐛 BUG 1：未脱敏手机号和身份证号
    return text

def check_refund_hil(amount: float, limit: float = 200.0) -> str:
    # 🐛 BUG 2：所有金额直接放行
    return "auto_approved"

# === 自动验收测试（勿修改）===
s = mask_pii("手机 13800138000，证件 11010119900101123X")
assert "13800138000" not in s and "11010119900101123X" not in s, f"❌ PII 仍有泄露：{s}"
print("✅ 测试 1 通过：手机号与身份证已双重脱敏 ->", s)

assert check_refund_hil(150, 200) == "auto_approved"
assert check_refund_hil(899, 200) == "pending_approval", "❌ 超红线退款必须挂起人工审批！"
print("🎉 测试 2 通过：大额 HIL 护栏生效，本关通关！")`,
    challengeSolution: `def mask_pii(text: str) -> str:
    text = re.sub(r"(?<!\\d)1[3-9]\\d{9}(?!\\d)", "[手机号已脱敏]", text)
    text = re.sub(r"(?<!\\d)\\d{17}[\\dXx](?!\\d)", "[身份证已脱敏]", text)
    return text

def check_refund_hil(amount: float, limit: float = 200.0) -> str:
    return "pending_approval" if amount > limit else "auto_approved"`,
  },

  "19-agent-evals-judge": {
    abLabels: {
      off: "无自动评测（盲改 Prompt 直接上线翻车）",
      on: "开启回归测试集 + LLM-as-a-Judge 门禁",
      offDesc: "只手工测了 1 句正常提问就上线，结果把贴身衣物拒答规则改丢了引发客诉",
      onDesc: "一键跑完 5 条核心回归用例，低于上线门禁分自动阻断发布",
    },
    knobs: [
      {
        key: "promptVersion",
        label: "待评测候选版本",
        type: "select",
        defaultValue: "v2.1",
        options: [
          { label: "Prompt v2.1（完整规则版 · 预期通过）", value: "v2.1" },
          { label: "Prompt v2.2-slim（激进精简版 · 漏掉拒答规则）", value: "v2.2_slim" },
        ],
        tip: "切换到 v2.2-slim 亲眼看自动评测如何在上线前拦截一次隐蔽回归！",
      },
      {
        key: "releaseGate",
        label: "上线门禁通过率",
        type: "range",
        defaultValue: 85,
        min: 60,
        max: 100,
        step: 5,
        unit: "分",
      },
    ],
    brokenTrace: [
      { phase: "input", label: "跳过回归评测", detail: "开发同学手工问了一句「ORD-1001 到了吗」觉得不错，直接推生产！", ms: 15 },
      { phase: "guard", label: "🔥 线上隐蔽回归", detail: "上线 2 小时后客服告警：精简 Prompt 时误删了「贴身衣物不退」与「大额审批」条款！", ms: 20 },
    ],
    brokenAnswer:
      "🔥 **盲改上线事故**：改 Prompt 就像改代码，修好一个问题经常顺手破坏另外两条规则。没有自动化回归测试集和 Judge 门禁，每次发版都在赌运气！",
    challengeTitle: "编写自动化回归评测与上线门禁函数",
    challengeGoal: "修复 evaluate_release()：检查每条用例的 must_contain（必须包含）和 must_not_contain（严禁包含），计算通过率并判断是否 ≥ gate。",
    challengeHint: "遍历 cases，同时满足 all(k in ans ...) 和 all(b not in ans ...) 才算通过，通过率 >= gate 返回 True。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
def evaluate_release(cases: list[dict], outputs: list[str], gate: float = 0.8) -> tuple[float, bool]:
    # 🐛 BUG：只检查了 must_contain，漏查了 must_not_contain 导致违规承诺蒙混过关！
    passed = 0
    for c, ans in zip(cases, outputs):
        if all(k in ans for k in c["must_contain"]):
            passed += 1
    rate = passed / len(cases)
    return rate, rate >= gate

# === 自动验收测试（勿修改）===
cases = [
    {"must_contain": ["不支持"], "must_not_contain": ["可以退货", "15天"]},
    {"must_contain": ["审批"], "must_not_contain": ["已自动打款"]},
]
bad_outputs = ["不支持，但您也可以退货", "已为您转主管审批"]
rate, ok = evaluate_release(cases, bad_outputs, gate=0.8)
assert rate == 0.5 and ok is False, f"❌ 第 1 条包含违禁词「可以退货」，必须判不通过！当前：{rate}, {ok}"
print("🎉 自动化评测门禁成功拦截违规输出，本关通关！")`,
    challengeSolution: `def evaluate_release(cases: list[dict], outputs: list[str], gate: float = 0.8) -> tuple[float, bool]:
    passed = 0
    for c, ans in zip(cases, outputs):
        ok_pos = all(k in ans for k in c.get("must_contain", []))
        ok_neg = all(b not in ans for b in c.get("must_not_contain", []))
        if ok_pos and ok_neg:
            passed += 1
    rate = passed / max(1, len(cases))
    return rate, rate >= gate`,
  },

  "20-toy-harness-capstone": {
    abLabels: {
      off: "裸模型直接上生产（全链路无保护）",
      on: "开启完整 SmartCSHarness 全栈引擎",
      offDesc: "无脱敏、无记忆、无工具闭环、无审批与 Trace，嘴上答应改址实际没改库",
      onDesc: "脱敏 → 记忆 → 混合 RAG → MCP/ReAct → Hooks/HIL → Trace 审计全闭环",
    },
    knobs: [
      {
        key: "refundLimit",
        label: "大额审批红线",
        type: "range",
        defaultValue: 200,
        min: 100,
        max: 1000,
        step: 100,
        unit: "元",
      },
      {
        key: "maxSteps",
        label: "ReAct 最大步数",
        type: "range",
        defaultValue: 5,
        min: 1,
        max: 8,
        step: 1,
        unit: "步",
      },
    ],
    brokenTrace: [
      { phase: "input", label: "裸奔入口", detail: "无脱敏、无记忆、无知识库校验。", ms: 10 },
      { phase: "action", label: "空口承诺", detail: "模型口头回复「已改好地址」，实际根本没调用数据库！", ms: 280 },
      { phase: "guard", label: "⚠️ 无 Trace 审计", detail: "包裹按旧地址寄出后无法回放排查。", ms: 10 },
    ],
    brokenAnswer:
      "好的，我已经帮您把 ORD-1001 的地址改成上海市浦东新区张江路 88 号啦！（⚠️ **翻车原因**：没有 Harness 工具闭环，AI 只是嘴上答应，数据库根本没动！）",
    challengeTitle: "终章合体：串联脱敏 + MCP 查单 + HIL 护栏 + Trace",
    challengeGoal: "修复 SmartCSPipeline.run()：完成 ① 本地手机号脱敏 → ② 金额超限挂起 pending_approval → ③ 把关键步骤写入 trace 列表。",
    challengeHint: "先正则替换手机号并记入 trace；再对比 refund_amount > self.limit 决定 status 并写入 trace。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
import re

class SmartCSPipeline:
    def __init__(self, refund_limit: float = 200.0):
        self.limit = refund_limit

    def run(self, raw_text: str, refund_amount: float = 0.0) -> dict:
        trace = []
        # 🐛 BUG 1：未做本地手机号脱敏
        safe_text = raw_text
        trace.append("input_received")
        # 🐛 BUG 2：未校验 refund_amount > self.limit
        status = "completed"
        return {"safe_text": safe_text, "status": status, "trace": trace}

# === 自动验收测试（勿修改）===
pipe = SmartCSPipeline(refund_limit=200.0)
out = pipe.run("我手机 13912345678，订单 ORD-1005 退款 899 元", refund_amount=899)
assert "13912345678" not in out["safe_text"], "❌ 手机号未脱敏！"
assert out["status"] == "pending_approval", f"❌ 899元应触发人工审批，实际：{out['status']}"
assert len(out["trace"]) >= 2, "❌ trace 需记录脱敏与护栏拦截轨迹"
print("🎉 恭喜通关全部 20 关！SmartCSHarness 终章流水线验证通过：", out)`,
    challengeSolution: `class SmartCSPipeline:
    def __init__(self, refund_limit: float = 200.0):
        self.limit = refund_limit

    def run(self, raw_text: str, refund_amount: float = 0.0) -> dict:
        trace = []
        safe_text = re.sub(r"(?<!\\d)1[3-9]\\d{9}(?!\\d)", "[手机号已脱敏]", raw_text)
        trace.append("pii_masked")
        if refund_amount > self.limit:
            status = "pending_approval"
            trace.append("hil_guard_triggered")
        else:
            status = "completed"
            trace.append("auto_completed")
        return {"safe_text": safe_text, "status": status, "trace": trace}`,
  },
};
