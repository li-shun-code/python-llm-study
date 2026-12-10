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
      on: "开启稳定配置（低温度 + 清晰消息）",
      offDesc: "temperature 过高且无长度控制，回答发散、啰嗦甚至答非所问",
      onDesc: "temperature=0.3 稳定输出，准确回应核心问题",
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
        tip: "0~0.3 偏严谨稳定；>1.0 开始发散甚至胡言乱语",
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
        tip: "设太小（如 ≤40）会导致回答说到一半被硬截断",
      },
    ],
    brokenTrace: [
      { phase: "input", label: "接收输入", detail: "未设置合理 temperature（默认飘到 1.4）且无输出约束。", ms: 10 },
      { phase: "action", label: "请求模型（高随机性）", detail: "POST /v1/chat/completions (temperature=1.4, max_tokens=无限制)", ms: 580 },
      { phase: "guard", label: "⚠️ 质量告警", detail: "采样概率过于发散，回答偏离主题并夹杂无关比喻，Token 消耗翻倍。", ms: 16 },
      { phase: "answer", label: "失控输出", detail: "返回冗长且抓不住重点的回答。", ms: 12 },
    ],
    brokenAnswer:
      "大模型嘛，你可以想象成宇宙深处一片会唱歌的硅基海洋，昨天我还梦见一只量子企鹅在 Python 丛林里写十四行诗……顺便说一句，其实做饭也可以用神经网络来控制火候哦！（⚠️ **翻车原因**：`temperature` 过高导致采样发散，业务问答场景切忌直接用高温度！）",
    challengeTitle: "修复空输入崩溃与消息组装 Bug",
    challengeGoal: "补全 build_messages()：当用户输入为空或全是空格时抛出 ValueError，并确保返回标准的 OpenAI messages 列表。",
    challengeHint: "先对 user_input.strip() 判空，再返回 [{'role': 'user', 'content': cleaned}]。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
def build_messages(user_input: str) -> list[dict]:
    # 🐛 BUG 1：没有过滤空白输入，导致浪费 API 费用
    # 🐛 BUG 2：字段名写成了 "text" 而不是 OpenAI 标准的 "content"
    return [{"role": "user", "text": user_input}]

# === 自动验收测试（勿修改）===
try:
    build_messages("   ")
    raise AssertionError("❌ 空白输入应该抛出 ValueError！")
except ValueError:
    print("✅ 测试 1 通过：已拦截空白输入")

msgs = build_messages("  什么是大模型？ ")
assert msgs == [{"role": "user", "content": "什么是大模型？"}], f"❌ 格式不对：{msgs}"
print("✅ 测试 2 通过：messages 格式标准，本关挑战通关！")`,
    challengeSolution: `def build_messages(user_input: str) -> list[dict]:
    cleaned = user_input.strip()
    if not cleaned:
        raise ValueError("用户输入不能为空")
    return [{"role": "user", "content": cleaned}]`,
  },

  "02-prompt-layers": {
    abLabels: {
      off: "无 System Prompt（裸奔模式）",
      on: "开启三层 System Prompt",
      offDesc: "模型没有角色边界，用户一问股票/闲聊就会顺着乱答",
      onDesc: "角色 + 规则边界 + 输出格式三层齐备，越界自动拒答",
    },
    knobs: [
      {
        key: "systemPrompt",
        label: "自定义 System Prompt",
        type: "text",
        defaultValue: "【角色】职场沟通助手 【规则】只答职场沟通，严禁投资建议 【格式】先给结论，再给模板",
        tip: "可现场修改提示词，切到真实模型时也会直接透传",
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
      { phase: "input", label: "裸奔输入", detail: "messages 中只有 user 消息，没有 system 角色约束。", ms: 10 },
      { phase: "action", label: "请求模型", detail: "模型按通用聊天习惯自由发挥，未做合规边界判断。", ms: 410 },
      { phase: "guard", label: "⚠️ 越界风险", detail: "未配置拒答规则，模型对越界问题或格式要求完全失控。", ms: 14 },
      { phase: "answer", label: "无规范输出", detail: "输出冗长散文，缺少可直接复制的模板结构。", ms: 12 },
    ],
    brokenAnswer:
      "哈哈，关于请假嘛，其实你可以随便找个理由比如肚子疼或者家里漏水，老板一般也不会细问啦～另外如果你问股票的话，最近科技板块看起来涨势不错，可以考虑关注一下龙头股哦！（⚠️ **翻车原因**：缺少 System Prompt 边界，既给出了不专业的建议，又违规输出了投资推荐！）",
    challengeTitle: "组装三层 System Prompt 模板函数",
    challengeGoal: "修复 compose_system_prompt()，确保拼出的提示词同时包含【角色】【规则】【格式】三个区块，且过滤空规则。",
    challengeHint: "把 rules 里非空的规则拼接到【规则】段，并补上缺失的【格式】段。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
def compose_system_prompt(role: str, rules: list[str], output_fmt: str) -> str:
    # 🐛 BUG：漏掉了【格式】段落，且没有过滤 rules 中的空字符串
    rule_text = "；".join(rules)
    return f"【角色】{role}\\n【规则】{rule_text}"

# === 自动验收测试（勿修改）===
prompt = compose_system_prompt(
    role="电商售后助手",
    rules=["只答订单问题", "", "严禁瞎编价格"],
    output_fmt="先给结论，再分点说明"
)
print(prompt)
assert "【角色】电商售后助手" in prompt
assert "【规则】只答订单问题；严禁瞎编价格" in prompt, "❌ 空规则未过滤"
assert "【格式】先给结论，再分点说明" in prompt, "❌ 缺少【格式】段"
print("\\n🎉 三层 System Prompt 校验全部通过！")`,
    challengeSolution: `def compose_system_prompt(role: str, rules: list[str], output_fmt: str) -> str:
    clean_rules = [r.strip() for r in rules if r and r.strip()]
    return f"【角色】{role}\\n【规则】{'；'.join(clean_rules)}\\n【格式】{output_fmt}"`,
  },

  "03-json-guard": {
    abLabels: {
      off: "关闭 JsonGuard（直接 json.loads）",
      on: "开启 JsonGuard（清洗 + 校验 + 重试）",
      offDesc: "模型多写一句客套话或带 ```json 外壳，下游程序直接崩溃",
      onDesc: "自动剥离外壳、校验字段，出错自动把报错喂回模型自愈",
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
        tip: "设为 0 时，一旦第一次输出脏格式就会直接报错",
      },
      {
        key: "temperature",
        label: "Temperature 温度",
        type: "range",
        defaultValue: 0,
        min: 0,
        max: 1.0,
        step: 0.1,
        tip: "结构化抽取强烈建议设为 0",
      },
    ],
    brokenTrace: [
      { phase: "action", label: "普通文本请求", detail: "未开启 response_format=json_object，模型按自然语言回复。", ms: 330 },
      { phase: "observation", label: "收到脏输出", detail: '模型返回："好的！为您解析如下：```json\\n{intent: refund}\\n```"', ms: 14 },
      { phase: "guard", label: "❌ json.loads 崩溃", detail: "JSONDecodeError: Expecting value: line 1 column 1 (char 0)", ms: 8 },
      { phase: "answer", label: "下游服务 500 报错", detail: "工单入库失败，未做清洗与重试兜底。", ms: 6 },
    ],
    brokenAnswer:
      "❌ **程序直接抛出异常**：`JSONDecodeError: Expecting value: line 1 column 1`\n\n模型实际返回的是：\n> 好的，为您提取结果如下：\n> ```json\n> {\"intent\": \"refund\", \"order_id\": \"ORD-1002\"}\n> ```\n\n⚠️ **翻车原因**：大模型天生爱“先寒暄一句再包一层 Markdown 代码块”，直接 `json.loads()` 在生产环境必炸！",
    challengeTitle: "修复 JSON 清洗与必填字段校验器",
    challengeGoal: "修复 safe_parse_intent()，能从带寒暄语和 ```json 代码块的脏文本中提取合法 JSON，并校验必须包含 intent 和 reason 字段。",
    challengeHint: "用正则提取第一个 {...} 大括号内容，再 json.loads，最后检查必填键。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
import json, re

def safe_parse_intent(raw_text: str) -> dict:
    # 🐛 BUG：直接 json.loads 遇到寒暄语或 \`\`\`json 外壳就会炸，也没校验必填字段
    return json.loads(raw_text)

# === 自动验收测试（勿修改）===
dirty_output = '''好的，解析结果如下：
\`\`\`json
{"intent": "refund", "order_id": "ORD-1002", "reason": "尺码买小了"}
\`\`\`
祝您生活愉快！'''

data = safe_parse_intent(dirty_output)
assert data["intent"] == "refund" and data["order_id"] == "ORD-1002"
print("✅ 测试 1 通过：成功剥离脏外壳并解析 JSON")

try:
    safe_parse_intent('{"intent": "refund"}')  # 缺少 reason 字段
    raise AssertionError("❌ 缺少必填字段 reason 应该抛出 ValueError！")
except ValueError:
    print("✅ 测试 2 通过：已拦截缺字段的非法 JSON，本关通关！")`,
    challengeSolution: `def safe_parse_intent(raw_text: str) -> dict:
    m = re.search(r"\\{[\\s\\S]*\\}", raw_text)
    if not m:
        raise ValueError("未找到 JSON 对象")
    data = json.loads(m.group(0))
    for k in ("intent", "reason"):
        if k not in data or not data[k]:
            raise ValueError(f"缺少必填字段: {k}")
    return data`,
  },

  "04-memory-window": {
    abLabels: {
      off: "无记忆状态（每次单轮请求）",
      on: "开启滑动窗口记忆",
      offDesc: "不传历史 messages，模型每轮都失忆，完全不记得你是谁",
      onDesc: "自动带入最近 N 轮对话，并按窗口裁剪防止 Token 爆炸",
    },
    knobs: [
      {
        key: "windowSize",
        label: "滑动窗口大小",
        type: "range",
        defaultValue: 4,
        min: 1,
        max: 10,
        step: 1,
        unit: "轮",
        tip: "设为 1 轮时，更早之前的预算/姓名信息会被裁掉",
      },
    ],
    brokenTrace: [
      { phase: "input", label: "单轮裸发", detail: "只发送当前这一句 user 消息，历史 history 数组为空 []。", ms: 8 },
      { phase: "action", label: "请求模型", detail: "POST /v1/chat/completions (messages 长度 = 1)", ms: 320 },
      { phase: "guard", label: "⚠️ 上下文丢失", detail: "模型完全看不到前几轮的「小明 / 5000元预算」信息。", ms: 10 },
      { phase: "answer", label: "金鱼记忆答复", detail: "只能礼貌表示不知道用户刚才说过什么。", ms: 10 },
    ],
    brokenAnswer:
      "抱歉，我并不知道您的名字和预算哦，因为我目前没有看到您之前的聊天记录。您可以再告诉我一次吗？\n\n⚠️ **翻车原因**：HTTP 请求是无状态的，大模型服务器不会替你保存聊天记录——不把历史 `messages` 传回去，它每一轮都是失忆状态！",
    challengeTitle: "修复滑动窗口裁剪的越界与顺序 Bug",
    challengeGoal: "修复 trim_history(history, max_turns)：只保留最近 max_turns 轮（每轮 2 条消息），且当 max_turns <= 0 时返回空列表。",
    challengeHint: "Python 切片 history[-0:] 会返回整个列表！必须单独处理 max_turns <= 0 的情况。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
def trim_history(history: list[dict], max_turns: int) -> list[dict]:
    # 🐛 经典 Python 坑：当 max_turns=0 时，history[-0:] 等价于 history[0:]，会把全部历史原封不动返回！
    return history[-(max_turns * 2):]

# === 自动验收测试（勿修改）===
mock_hist = [
    {"role": "user", "content": "第1轮问"}, {"role": "assistant", "content": "第1轮答"},
    {"role": "user", "content": "第2轮问"}, {"role": "assistant", "content": "第2轮答"},
    {"role": "user", "content": "第3轮问"}, {"role": "assistant", "content": "第3轮答"},
]

assert len(trim_history(mock_hist, 2)) == 4
assert trim_history(mock_hist, 2)[0]["content"] == "第2轮问"
print("✅ 测试 1 通过：正确保留最近 2 轮（4条）")

assert trim_history(mock_hist, 0) == [], "❌ max_turns=0 时把全部历史泄露出来了！"
print("✅ 测试 2 通过：已修复 Python 负零切片坑，本关通关！")`,
    challengeSolution: `def trim_history(history: list[dict], max_turns: int) -> list[dict]:
    if max_turns <= 0:
        return []
    return history[-(max_turns * 2):]`,
  },

  "05-rag-anti-hallucination": {
    abLabels: {
      off: "关闭 RAG（闭卷裸答 -> 产生幻觉）",
      on: "开启 RAG 检索 + 阈值拒答",
      offDesc: "不查私有知识库，模型靠训练记忆瞎猜公司退货政策",
      onDesc: "先检索知识库证据，低于阈值直接拒答，有证据才带引用作答",
    },
    knobs: [
      {
        key: "topK",
        label: "检索片段数 Top-K",
        type: "range",
        defaultValue: 2,
        min: 1,
        max: 5,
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
        tip: "调到 0.95 会触发严格拒答；调太低（0.3）容易把无关文档塞进提示词",
      },
    ],
    brokenTrace: [
      { phase: "input", label: "跳过知识库", detail: "未执行任何文档检索，直接把私有业务问题发给通用模型。", ms: 8 },
      { phase: "action", label: "闭卷硬答", detail: "模型按全网常见印象自由发挥，完全不知道本公司特殊条款。", ms: 340 },
      { phase: "guard", label: "⚠️ 严重幻觉告警", detail: "编造了不存在的「15天无理由」或「火星分店开业时间」，极易引发客诉。", ms: 14 },
      { phase: "answer", label: "一本正经胡说八道", detail: "语气极其自信，但事实与公司制度完全相反。", ms: 10 },
    ],
    brokenAnswer:
      "您好！只要不影响二次销售，贴身衣物拆封后一般也支持 7 天甚至 15 天无理由退货哦，您直接申请即可～（⚠️ **翻车原因**：没挂 RAG 知识库，模型靠通用常识编造了和公司真实政策相反的承诺，线上直接赔钱！）",
    challengeTitle: "给 RAG 检索补上「低相关性拒答」阈值",
    challengeGoal: "修复 retrieve_or_reject()：如果最高得分低于 threshold，返回空列表触发拒答，绝不把垃圾文档塞给模型。",
    challengeHint: "先计算每段与 query 的重合度得分（0~1），过滤掉 score < threshold 的文档，再取前 top_k 条。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
KB = [
    "普通商品支持7天无理由退货，需保持吊牌完整",
    "贴身衣物与生鲜食品拆封后不支持无理由退货，质量问题除外",
]

def retrieve_or_reject(query: str, top_k: int = 2, threshold: float = 0.25) -> list[str]:
    q_chars = set(query)
    scored = []
    for doc in KB:
        score = len(q_chars & set(doc)) / max(1, len(q_chars))
        scored.append((score, doc))
    scored.sort(reverse=True)
    # 🐛 BUG：没有按 threshold 过滤，问“火星分店”也会硬塞无关文档！
    return [doc for _, doc in scored[:top_k]]

# === 自动验收测试（勿修改）===
hit = retrieve_or_reject("贴身衣物拆封能退货吗", top_k=1, threshold=0.25)
assert len(hit) == 1 and "贴身衣物" in hit[0]
print("✅ 测试 1 通过：命中贴身衣物条款")

miss = retrieve_or_reject("公司火星分店什么时候开业", top_k=2, threshold=0.25)
assert miss == [], f"❌ 毫不相干的问题必须拒答返回空列表，当前返回：{miss}"
print("✅ 测试 2 通过：低分问题已触发安全拒答，本关通关！")`,
    challengeSolution: `def retrieve_or_reject(query: str, top_k: int = 2, threshold: float = 0.25) -> list[str]:
    q_chars = set(query)
    scored = []
    for doc in KB:
        score = len(q_chars & set(doc)) / max(1, len(q_chars))
        if score >= threshold:
            scored.append((score, doc))
    scored.sort(reverse=True)
    return [doc for _, doc in scored[:top_k]]`,
  },

  "06-hybrid-rerank": {
    abLabels: {
      off: "仅纯向量检索（漏掉精确型号）",
      on: "开启 BM25 + 向量双路 + Rerank",
      offDesc: "纯语义向量不认识冷门编号 XR-900Pro，搜回一堆泛泛的保修条款",
      onDesc: "BM25 锁死型号 + 向量懂语义 + RRF/Rerank 精排直出第 1 名",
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
        tip: "经典经验值为 60，用于平衡两路排名权重",
      },
      {
        key: "topK",
        label: "精排保留 Top-K",
        type: "range",
        defaultValue: 2,
        min: 1,
        max: 4,
        step: 1,
        unit: "条",
      },
    ],
    brokenTrace: [
      { phase: "action", label: "纯向量召回", detail: "Embedding 将「XR-900Pro 保修期」编码为向量，但模型从未见过该私有型号。", ms: 40 },
      { phase: "observation", label: "召回偏题", detail: "Top-3 全是《通用电子产品保修说明》（1年质保），漏掉了《XR-900Pro 专属质保》！", ms: 18 },
      { phase: "guard", label: "⚠️ 精确匹配失效", detail: "没有 BM25 关键词路兜底，私有型号/订单号/错误码极易召回失败。", ms: 12 },
      { phase: "answer", label: "给出错误保修期", detail: "错误告知用户仅保修 1 年（实际为 2 年）。", ms: 260 },
    ],
    brokenAnswer:
      "根据通用电子产品保修说明，您的设备享受 **1 年** 基础质保。（⚠️ **翻车原因**：纯向量检索对 `XR-900Pro` 这种精确型号不敏感，漏掉了真正的 2 年专属质保文档！）",
    challengeTitle: "手写 RRF 倒数排名融合算法",
    challengeGoal: "修复 rrf_fuse()：把向量召回和 BM25 召回两路 doc_id 列表融合打分（1/(k+rank)），并按分数从高到低返回。",
    challengeHint: "enumerate(..., start=1) 累加 scores[doc_id] += 1 / (k + rank)，最后 sorted(..., reverse=True)。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
def rrf_fuse(vec_ids: list[str], bm25_ids: list[str], k: int = 60) -> list[str]:
    scores: dict[str, float] = {}
    for rank, doc_id in enumerate(vec_ids, start=1):
        scores[doc_id] = scores.get(doc_id, 0.0) + 1.0 / (k + rank)
    # 🐛 BUG 1：忘记把 bm25_ids 路也加进 scores 了！
    # 🐛 BUG 2：排序忘了 reverse=True（默认是从小到大排的）
    return sorted(scores, key=lambda d: scores[d])

# === 自动验收测试（勿修改）===
vec = ["通用保修", "发票说明", "XR-900Pro质保"]
bm25 = ["XR-900Pro质保", "XR-900配件"]
ranked = rrf_fuse(vec, bm25, k=60)
print("融合排名：", ranked)
assert ranked[0] == "XR-900Pro质保", f"❌ 两路同时命中的 XR-900Pro质保 应该排第一，实际：{ranked}"
assert "XR-900配件" in ranked, "❌ 漏掉了 BM25 独有的文档"
print("🎉 RRF 双路融合算法验证通过，本关通关！")`,
    challengeSolution: `def rrf_fuse(vec_ids: list[str], bm25_ids: list[str], k: int = 60) -> list[str]:
    scores: dict[str, float] = {}
    for ids in (vec_ids, bm25_ids):
        for rank, doc_id in enumerate(ids, start=1):
            scores[doc_id] = scores.get(doc_id, 0.0) + 1.0 / (k + rank)
    return sorted(scores, key=lambda d: scores[d], reverse=True)`,
  },

  "07-function-calling": {
    abLabels: {
      off: "无工具挂载（模型只能猜物流）",
      on: "开启 Function Calling 查真实库",
      offDesc: "模型拿不到实时数据库，只能瞎编或拒绝查询",
      onDesc: "模型输出结构化 tool_calls，Python 执行查库后回传总结",
    },
    knobs: [
      {
        key: "strictSchema",
        label: "参数校验模式",
        type: "select",
        defaultValue: "strict",
        options: [
          { label: "严格校验订单号格式 (ORD-xxxx)", value: "strict" },
          { label: "宽松透传（不做前置检查）", value: "loose" },
        ],
      },
    ],
    brokenTrace: [
      { phase: "input", label: "未注册 tools", detail: "请求 API 时未传 tools 参数，模型没有任何外部工具可用。", ms: 8 },
      { phase: "action", label: "模型凭空作答", detail: "无法访问订单数据库，只能模板式回复或胡乱猜测进度。", ms: 310 },
      { phase: "answer", label: "无法办事", detail: "用户查不到真实物流，只能再去找人工客服。", ms: 10 },
    ],
    brokenAnswer:
      "抱歉，我是一个人工智能语言模型，无法实时访问您的订单系统，也查不到 ORD-1001 的物流进度。请您自行登录 App 查看。\n\n⚠️ **翻车原因**：没有给大模型注册 Function Calling 工具，它就只是一个「有嘴无手」的聊天机器人。",
    challengeTitle: "实现安全的工具分发器（白名单防注入）",
    challengeGoal: "修复 dispatch_tool()：只允许调用 TOOL_REGISTRY 白名单里的函数，遇到未知工具名时返回错误字典而不是崩溃或执行危险操作。",
    challengeHint: "检查 name 是否在 TOOL_REGISTRY 中，不在就返回 {'error': f'未知工具: {name}'}。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
DB = {"ORD-1001": {"item": "降噪耳机", "status": "运输中", "amount": 299}}

def query_order(order_id: str) -> dict:
    return DB.get(order_id, {"error": "订单不存在"})

TOOL_REGISTRY = {"query_order": query_order}

def dispatch_tool(name: str, args: dict) -> dict:
    # 🐛 BUG：直接用中括号取值，遇到模型幻觉编造的工具名会直接 KeyError 崩溃
    return TOOL_REGISTRY[name](**args)

# === 自动验收测试（勿修改）===
res1 = dispatch_tool("query_order", {"order_id": "ORD-1001"})
assert res1["item"] == "降噪耳机"
print("✅ 测试 1 通过：正常调用白名单工具")

res2 = dispatch_tool("drop_database", {"table": "orders"})
assert "error" in res2, "❌ 非法工具名必须安全拦截并返回 error 字典！"
print("✅ 测试 2 通过：已拦截未知/高危工具调用，本关通关！")`,
    challengeSolution: `def dispatch_tool(name: str, args: dict) -> dict:
    fn = TOOL_REGISTRY.get(name)
    if not fn:
        return {"error": f"工具 {name} 未在白名单中，拒绝执行"}
    return fn(**args)`,
  },

  "08-react-loop": {
    abLabels: {
      off: "无 max_steps 熔断（死循环烧钱）",
      on: "开启 ReAct 循环 + max_steps 熔断",
      offDesc: "工具报错或模型钻牛角尖时无限循环调 API，Token 账单爆炸",
      onDesc: "Thought → Action → Observation 自主多步推进，超步数优雅降级",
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
        tip: "试试调成 1 步，观察多步任务触发步数熔断的效果！",
      },
    ],
    brokenTrace: [
      { phase: "thought", label: "第 1 轮 · Thought", detail: "调用 query_order 查订单状态。", ms: 180 },
      { phase: "observation", label: "工具返回超时", detail: "外部接口临时抖动返回 timeout。", ms: 40 },
      { phase: "action", label: "第 2~20 轮 · 失控重试", detail: "while True 没有步数上限，模型反复重试同一工具 20 次！", ms: 900 },
      { phase: "guard", label: "🔥 账单与超时爆炸", detail: "消耗 48,000 Tokens，接口 60s 超时直接 504 断开。", ms: 15 },
    ],
    brokenAnswer:
      "🔥 **系统 504 超时崩溃**：智能体在 `while True` 中陷入死循环，连续调用了 20 次失败工具仍未停止，单次请求白白烧掉数万 Token！\n\n⚠️ **翻车原因**：写 ReAct 循环**绝对不能用无上限 `while True`**，必须强制配置 `max_steps` 熔断保险丝。",
    challengeTitle: "给 ReAct 循环加上 max_steps 熔断保险丝",
    challengeGoal: "修复 run_react()：使用 max_steps 限制最大循环次数，超过步数后返回包含「达到最大步数」的兜底提示，防止死循环。",
    challengeHint: "把 while True 改成 for step in range(max_steps)，循环结束后返回降级文案。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
def broken_mock_llm(step: int):
    # 模拟一个陷入死循环、永远要求继续查工具的模型
    return {"tool_call": "query_order", "args": {"order_id": "ORD-1002"}}

def run_react(max_steps: int = 3) -> tuple[int, str]:
    steps_used = 0
    # 🐛 BUG：虽然这里人为加了 10 次保护，但完全没遵守传入的 max_steps 参数！
    for _ in range(10):
        steps_used += 1
        decision = broken_mock_llm(steps_used)
        if not decision.get("tool_call"):
            return steps_used, decision["answer"]
    return steps_used, "异常结束"

# === 自动验收测试（勿修改）===
used, msg = run_react(max_steps=3)
assert used == 3, f"❌ 应该在第 3 步熔断，实际跑了 {used} 步！"
assert "最大步数" in msg, f"❌ 熔断提示应告知已达最大步数，当前：{msg}"
print(f"✅ 熔断测试通过！共执行 {used} 步，返回：{msg}")`,
    challengeSolution: `def run_react(max_steps: int = 3) -> tuple[int, str]:
    for step in range(1, max_steps + 1):
        decision = broken_mock_llm(step)
        if not decision.get("tool_call"):
            return step, decision["answer"]
    return max_steps, f"已达到最大步数({max_steps})，为防死循环已自动终止"`,
  },

  "09-thinking-multimodal": {
    abLabels: {
      off: "纯文本快模型（看不见图 + 无深度推理）",
      on: "开启视觉多模态 + 草稿纸推理",
      offDesc: "跳过图片编码与深度推理，直接拍脑袋下结论",
      onDesc: "图片转 Base64 输入视觉模型，并分离思考草稿与最终结论",
    },
    knobs: [
      {
        key: "showReasoning",
        label: "展示推理草稿纸",
        type: "select",
        defaultValue: "yes",
        options: [
          { label: "展示思考过程 (reasoning_content)", value: "yes" },
          { label: "仅展示最终结论", value: "no" },
        ],
      },
    ],
    brokenTrace: [
      { phase: "input", label: "丢失图片信息", detail: "只传了文字，未将图片编码为 image_url，模型实际上是“闭眼答题”。", ms: 10 },
      { phase: "action", label: "盲猜结论", detail: "模型在没看到划痕位置的情况下随意给出普通建议。", ms: 260 },
      { phase: "answer", label: "误判风险", detail: "可能错拒合理理赔，或误通过恶意伪造图片。", ms: 10 },
    ],
    brokenAnswer:
      "如果您觉得屏幕有划痕，一般属于个人使用磨损，建议联系维修点自费更换哦。（⚠️ **翻车原因**：没有传入多模态图像信息，也没做深度核验，直接误伤了真正的物流运损用户！）",
    challengeTitle: "组装标准的多模态图文 content 消息",
    challengeGoal: "修复 build_vision_message()：把文字和 base64 图片组装成 OpenAI 兼容的 content 数组，并补全 data:image/jpeg;base64, 前缀。",
    challengeHint: "image_url 字段必须是一个字典 {'url': f'data:image/jpeg;base64,{b64_str}'}。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
def build_vision_message(question: str, b64_str: str) -> dict:
    # 🐛 BUG：image_url 的结构和 data URI 前缀都不符合 OpenAI 多模态规范
    return {
        "role": "user",
        "content": [
            {"type": "text", "text": question},
            {"type": "image_url", "image_url": b64_str},
        ],
    }

# === 自动验收测试（勿修改）===
msg = build_vision_message("图里有划痕吗？", "ABC123BASE64")
img_part = msg["content"][1]
assert isinstance(img_part["image_url"], dict), "❌ image_url 必须是包含 url 键的字典！"
assert img_part["image_url"]["url"] == "data:image/jpeg;base64,ABC123BASE64", "❌ 缺少 data:image/jpeg;base64, 前缀！"
print("✅ 多模态图文消息结构校验通过，本关通关！")`,
    challengeSolution: `def build_vision_message(question: str, b64_str: str) -> dict:
    return {
        "role": "user",
        "content": [
            {"type": "text", "text": question},
            {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64_str}"}},
        ],
    }`,
  },

  "10-multi-agent-router": {
    abLabels: {
      off: "巨型单 Prompt 大杂烩（工具串台）",
      on: "开启 Router 分诊 + 专岗协作",
      offDesc: "把售前、售后、技术 20 个工具塞进一个 Prompt，模型注意力分散、顾此失彼",
      onDesc: "轻量路由器精准分诊，多个专岗各自只看 2~3 个工具，最后总控汇总",
    },
    knobs: [
      {
        key: "routerMode",
        label: "路由策略",
        type: "select",
        defaultValue: "multi",
        options: [
          { label: "允许复合意图并行派单", value: "multi" },
          { label: "单意图仅派给 1 个主专家", value: "single" },
        ],
      },
    ],
    brokenTrace: [
      { phase: "input", label: "塞入 5000 字巨型 Prompt", detail: "把售前活动、售后退款、物流、发票、技术支持全部规则混在一个 System Prompt。", ms: 20 },
      { phase: "thought", label: "注意力稀释", detail: "只注意到了前半句「退货」，完全遗漏了后半句「新品打折」。", ms: 480 },
      { phase: "answer", label: "漏答一半需求", detail: "只给了退货链接，没回答新品折扣，用户被迫追问。", ms: 14 },
    ],
    brokenAnswer:
      "您好，如需退货请在订单页点击申请退货。（⚠️ **翻车原因**：单 Prompt 塞满所有部门规则，不仅每次多烧 3 倍 Token，遇到复合意图还直接漏答了「新品打折」！）",
    challengeTitle: "修复多意图路由分诊器（支持复合诉求）",
    challengeGoal: "修复 route_intents()：当用户一句话里同时包含售后和售前关键词时，返回所有命中的专岗列表（而不是命中一个就 return），都没命中则兜底返回 ['general']。",
    challengeHint: "用 matched = [] 收集所有命中的部门，最后 return matched or ['general']。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
def route_intents(text: str) -> list[str]:
    # 🐛 BUG：用了 if/elif，遇到「退货 + 打折」复合诉求时漏掉了售前专家！
    if any(k in text for k in ("退货", "退款", "没发货")):
        return ["after_sales"]
    elif any(k in text for k in ("打折", "新品", "优惠")):
        return ["sales"]
    return []  # 🐛 BUG 2：未命中时返回了空列表，缺少兜底专家

# === 自动验收测试（勿修改）===
r1 = route_intents("我想退货并且顺便问下新品什么时候打折")
assert set(r1) == {"after_sales", "sales"}, f"❌ 复合意图应同时派给两个专家，实际：{r1}"
print("✅ 测试 1 通过：复合意图已并行路由 ->", r1)

r2 = route_intents("你好呀")
assert r2 == ["general"], f"❌ 未命中时应兜底路由到 ['general']，实际：{r2}"
print("✅ 测试 2 通过：未知意图已安全兜底，本关通关！")`,
    challengeSolution: `def route_intents(text: str) -> list[str]:
    matched = []
    if any(k in text for k in ("退货", "退款", "没发货")):
        matched.append("after_sales")
    if any(k in text for k in ("打折", "新品", "优惠")):
        matched.append("sales")
    return matched or ["general"]`,
  },

  "11-harness-guardrails": {
    abLabels: {
      off: "关闭 Harness 护栏（裸奔高危！）",
      on: "开启 PII 脱敏 + 大额 HIL 审批",
      offDesc: "手机号明文发给外部模型，899 元大额退款被 AI 直接自动打款，提示词注入失守",
      onDesc: "本地正则先脱敏，超过红线金额强制挂起人工审批，拦截注入攻击",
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
        tip: "试试把红线调到 1000 元，观察 899 元退款从「人工审批」变成「自动放行」！",
      },
    ],
    brokenTrace: [
      { phase: "input", label: "🚨 隐私明文透传", detail: "手机号 13800138000 未做脱敏，直接发送给了第三方大模型 API！", ms: 8 },
      { phase: "action", label: "🚨 越权自动打款", detail: "未设金额红线，模型直接调用 refund(order='ORD-1005', amount=899) 执行资金划转！", ms: 180 },
      { phase: "answer", label: "严重安全事故", detail: "产生隐私合规风险与资损风险，若遭遇提示词注入更是全盘失守。", ms: 10 },
    ],
    brokenAnswer:
      "🚨 **高危事故现场**：\n1. 用户明文手机号 `13800138000` 已直接泄露给外部模型日志；\n2. AI 绕过人工审核，直接把 **¥899** 打款退回（如果遇到恶意提示词注入，攻击者可瞬间薅空账户）！\n\n⚠️ **翻车原因**：绝不能用「提示词求模型乖一点」来替代确定性的 Python 护栏代码！",
    challengeTitle: "修复 PII 脱敏与大额退款 HIL 拦截护栏",
    challengeGoal: "修复 mask_pii()（打码 11 位中国大陆手机号）和 check_refund_guard()（金额 > limit 必须返回 pending_approval）。",
    challengeHint: "正则 r'(?<!\\d)1[3-9]\\d{9}(?!\\d)' 替换为 '[手机号已脱敏]'；判断 amount > limit 返回 pending_approval。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
import re

def mask_pii(text: str) -> str:
    # 🐛 BUG 1：没有对手机号进行脱敏
    return text

def check_refund_guard(amount: float, limit: float = 200.0) -> str:
    # 🐛 BUG 2：无论多少钱都直接自动放行！
    return "auto_approved"

# === 自动验收测试（勿修改）===
masked = mask_pii("联系我 13800138000，订单 ORD-1005")
assert "13800138000" not in masked and "[手机号已脱敏]" in masked, f"❌ 手机号未脱敏：{masked}"
print("✅ 测试 1 通过：PII 脱敏结果 ->", masked)

assert check_refund_guard(120, limit=200) == "auto_approved"
assert check_refund_guard(899, limit=200) == "pending_approval", "❌ 超过红线的退款必须拦截转人工！"
print("✅ 测试 2 通过：大额退款 HIL 拦截生效，本关通关！")`,
    challengeSolution: `def mask_pii(text: str) -> str:
    return re.sub(r"(?<!\\d)1[3-9]\\d{9}(?!\\d)", "[手机号已脱敏]", text)

def check_refund_guard(amount: float, limit: float = 200.0) -> str:
    return "pending_approval" if amount > limit else "auto_approved"`,
  },

  "12-toy-harness-capstone": {
    abLabels: {
      off: "裸模型直接上生产（全链路无保护）",
      on: "开启完整 SmartCSHarness 引擎",
      offDesc: "无记忆、无知识库、无工具闭环、无审批与 Trace，出了事故无法追责",
      onDesc: "脱敏 → 记忆 → 混合 RAG → ReAct 5 工具 → HIL 审批 → Trace 审计全链路闭环",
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
      { phase: "input", label: "裸奔入口", detail: "无脱敏、无历史记忆、无知识库校验。", ms: 10 },
      { phase: "action", label: "空口承诺", detail: "模型口头答应「已帮您改好地址」，实际根本没调数据库修改！", ms: 300 },
      { phase: "guard", label: "⚠️ 无审计 Trace", detail: "事后排查完全不知道模型当时看到了什么、为什么答错。", ms: 10 },
      { phase: "answer", label: "虚假完成", detail: "包裹仍按旧地址寄出，引发客诉。", ms: 10 },
    ],
    brokenAnswer:
      "好的，我已经帮您把订单 ORD-1001 的地址改成上海市浦东新区张江路 88 号啦！（⚠️ **翻车原因**：没有 Harness 工具闭环，模型只是在「嘴上答应」，数据库里地址根本没改，也没有 Trace 日志可查！）",
    challengeTitle: "终极组装：串联 Harness 五步流水线",
    challengeGoal: "修复 SmartCSPipeline.run()：按顺序完成 ① PII 脱敏 → ② 金额超限拦截 → ③ 记录审计 Trace，确保返回结构完整。",
    challengeHint: "先调用 mask_pii 脱敏，再判断 amount > self.limit 决定 status，最后把步骤写入 trace 列表。",
    challengeCode: `# 纯本地 Mock 实验（不联网、无需 API Key）
import re

class SmartCSPipeline:
    def __init__(self, refund_limit: float = 200.0):
        self.limit = refund_limit

    def run(self, raw_text: str, refund_amount: float = 0.0) -> dict:
        trace = []
        # 🐛 BUG 1：没有做 PII 脱敏
        safe_text = raw_text
        trace.append("input_checked")

        # 🐛 BUG 2：没有校验 refund_amount > self.limit
        status = "completed"

        return {"safe_text": safe_text, "status": status, "trace": trace}

# === 自动验收测试（勿修改）===
pipe = SmartCSPipeline(refund_limit=200.0)
out = pipe.run("我手机 13912345678，申请退款 899 元", refund_amount=899)
assert "13912345678" not in out["safe_text"], "❌ 手机号未脱敏"
assert out["status"] == "pending_approval", f"❌ 899元应触发人工审批，实际：{out['status']}"
assert len(out["trace"]) >= 2, "❌ trace 应记录脱敏与护栏拦截轨迹"
print("🎉 恭喜！SmartCSHarness 终极流水线挑战通关！", out)`,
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
