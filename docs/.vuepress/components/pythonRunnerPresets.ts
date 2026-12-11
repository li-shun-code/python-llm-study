import { DS_PYTHON_PRESETS } from "./dsRunnerPresets";
import { NET_PYTHON_PRESETS } from "./netRunnerPresets";

export interface PythonPreset {
  title: string;
  code: string;
}

export const PYTHON_PRESETS: Record<string, PythonPreset> = {
  ...DS_PYTHON_PRESETS,
  ...NET_PYTHON_PRESETS,
  "ch01-cost": {
    title: "动手试跑 01：变量、f-string 与 AI 费用估算器",
    code: `bot_name = "小智客服"
daily_chats = 120
cost_per_chat = 0.002  # 假设每次对话约 2 厘钱
days = 30

monthly_cost = daily_chats * cost_per_chat * days

print(f"=== {bot_name} 费用估算器 ===")
print(f"每天 {daily_chats} 次对话，连续运行 {days} 天")
print(f"预计总费用：{monthly_cost:.2f} 元")

# 试着把上面的 daily_chats 改成 500，再点一次「▶ 运行 Python」看看！`,
  },

  "ch02-orders": {
    title: "动手试跑 02：字典查订单 & OpenAI messages 消息列表",
    code: `ORDERS = {
    "ORD-2026001": {"product": "降噪无线耳机 Pro", "status": "已发货", "carrier": "顺丰 SF10293847"},
    "ORD-2026002": {"product": "机械键盘 87 键", "status": "待发货", "carrier": "仓库打包中"},
}

# 1. 模拟批量查询 3 个订单（故意包含 1 个不存在的订单）
for oid in ["ORD-2026001", "ORD-2026002", "ORD-9999999"]:
    order = ORDERS.get(oid)
    if order:
        print(f"✅ {oid} | {order['product']} | {order['status']} | {order['carrier']}")
    else:
        print(f"❌ 未找到订单 {oid}，已安全兜底不报错")

# 2. 大模型最常见的 list[dict] 对话格式
messages = [
    {"role": "system", "content": "你是热情的电商客服助手。"},
    {"role": "user", "content": "耳机有货吗？"},
    {"role": "assistant", "content": "有货，18点前下单当天发！"},
    {"role": "user", "content": "那我要投诉快递太慢！"},
]

print("\\n--- 筛选包含投诉关键词的用户消息 ---")
for m in messages:
    if m["role"] == "user" and "投诉" in m["content"]:
        print("🚨 触发转人工预警：", m["content"])`,
  },

  "ch06-tokens": {
    title: "动手试跑 06：中英文 Token 估算器与月度账单计算",
    code: `def estimate_tokens(text: str) -> int:
    """零依赖粗略估算中英混排 Token 数（中文约 1.2，英文/数字约 0.35）"""
    zh_count = sum(1 for ch in text if "\\u4e00" <= ch <= "\\u9fff")
    other_count = len(text) - zh_count
    return max(1, round(zh_count * 1.2 + other_count * 0.35))

system_prompt = "你是专业电商售后客服，请严格依据知识库条款回答，严禁编造政策。"
rag_context = "【退换货政策】自签收起 7 天内未拆封支持无理由退货；质量问题 15 天内包退换，运费由商家承担。" * 3
user_question = "我的蓝牙耳机 ORD-2026001 拆封用了 3 天发现左耳没声音，能退吗？运费谁出？"

in_tokens = estimate_tokens(system_prompt + rag_context + user_question)
out_tokens = 220  # 假设每次回复约 220 Token

# 以常见高性价比模型单价为例（元 / 百万 Token）
input_price_per_m = 2.0
output_price_per_m = 8.0

daily_requests = 1000  # 每天 1000 次对话
cost_per_call = (in_tokens * input_price_per_m + out_tokens * output_price_per_m) / 1_000_000
monthly_cost = cost_per_call * daily_requests * 30

print(f"本次输入约 {in_tokens} Tokens，输出约 {out_tokens} Tokens")
print(f"单次对话成本：¥{cost_per_call:.5f} 元")
print(f"按每天 {daily_requests} 次对话计算，每月总费用：¥{monthly_cost:.2f} 元")`,
  },

  "ch12-doc-clean": {
    title: "动手试跑 12：脏 PDF 清洗器与表格转自然语言卡片",
    code: `import re

raw_pdf_text = """
XX公司内部机密 · 严禁外传
第一章 退换货总则
自签收次日起 7 天内，保持商品完好且未激活，支持无理由退货。



第 1 页 共 12 页
XX公司内部机密 · 严禁外传
第二章 运费承担标准
因商品质量问题导致的退换货，往返运费全部由商家承担。
第 2 页 / 12 页
"""

def clean_document(text: str) -> str:
    text = re.sub(r"XX公司内部机密[^\\n]*", "", text)
    text = re.sub(r"第\\s*\\d+\\s*页\\s*(?:[/／共]\\s*\\d+\\s*页)?", "", text)
    text = re.sub(r"\\n{2,}", "\\n", text)
    return text.strip()

print("=== 1. 清洗后的干净正文 ===")
print(clean_document(raw_pdf_text))

# 2. 模拟把表格数据转成 RAG 高命中自然语言卡片
rows = [
    {"name": "降噪无线耳机 Pro", "price": 599, "return_rule": "7天未拆封无理由退货", "warranty": "1年质保"},
    {"name": "机械键盘 87 键", "price": 399, "return_rule": "7天无理由退货", "warranty": "2年质保"},
]

print("\\n=== 2. 表格转 RAG 自然语言卡片 ===")
for r in rows:
    print(f"【商品：{r['name']}】售价 ¥{r['price']} 元；售后规则：{r['return_rule']}；质保：{r['warranty']}。")`,
  },

  "ch15-text2sql": {
    title: "动手试跑 15：浏览器真跑 SQLite3 + Text2SQL 只读安全护栏",
    code: `import re
import sqlite3

# 1. 创建内存版 SQLite 订单表并写入 5 条真实测试数据
conn = sqlite3.connect(":memory:")
cur = conn.cursor()
cur.execute("""
CREATE TABLE orders (
    order_id TEXT, region TEXT, product TEXT, amount REAL, status TEXT
)
""")
cur.executemany(
    "INSERT INTO orders VALUES (?, ?, ?, ?, ?)",
    [
        ("ORD-2026001", "华东", "降噪耳机 Pro", 1299.0, "已签收"),
        ("ORD-2026002", "华东", "降噪耳机 Pro", 1299.0, "已签收"),
        ("ORD-2026003", "华北", "机械键盘 87 键", 399.0, "已退货"),
        ("ORD-2026004", "华南", "便携充电宝", 169.0, "已签收"),
        ("ORD-2026005", "华东", "机械键盘 87 键", 399.0, "运输中"),
    ],
)

# 2. 代码级只读安全护栏
FORBIDDEN = re.compile(r"\\b(DROP|DELETE|UPDATE|INSERT|ALTER|TRUNCATE|ATTACH|PRAGMA)\\b", re.I)

def is_safe_select(sql: str) -> bool:
    cleaned = sql.strip().rstrip(";")
    if ";" in cleaned:
        return False  # 拦截多语句注入
    if not re.match(r"^(SELECT|WITH)\\b", cleaned, re.I):
        return False
    return not bool(FORBIDDEN.search(cleaned))

def run_guarded_sql(sql: str):
    if not is_safe_select(sql):
        print(f"🛡️ [安全护栏已拦截] 危险 SQL：{sql}")
        return
    rows = cur.execute(sql).fetchall()
    print(f"✅ [执行成功] {sql}")
    print(f"   查询结果：{rows}")

# 3. 分别测试：正常汇总查询、分组排名查询、以及恶意删表攻击！
run_guarded_sql("SELECT SUM(amount) FROM orders WHERE region = '华东' AND status = '已签收'")
run_guarded_sql("SELECT product, COUNT(*), SUM(amount) FROM orders WHERE status = '已签收' GROUP BY product")
run_guarded_sql("DELETE FROM orders WHERE region = '华东'")
run_guarded_sql("SELECT * FROM orders; DROP TABLE orders")`,
  },

  "ch17-tools": {
    title: "动手试跑 17：Function Calling 工具注册表 + 安全调度器",
    code: `import json

# 1. 本地真实业务工具函数
ORDERS = {
    "ORD-2026001": {"product": "降噪无线耳机 Pro", "status": "已发货", "carrier": "顺丰 SF10293847", "amount": 599.0},
    "ORD-2026002": {"product": "机械键盘 87 键", "status": "待发货", "carrier": "打包中", "amount": 399.0},
}

def query_order(order_id: str) -> dict:
    order = ORDERS.get(order_id.strip().upper())
    if not order:
        return {"ok": False, "error": f"未找到订单 {order_id}，请提醒用户核对订单号"}
    return {"ok": True, "order_id": order_id.upper(), **order}

def calc_refund(amount: float, days_used: int) -> dict:
    eligible = days_used <= 7
    return {"ok": True, "eligible": eligible, "refund_amount": amount if eligible else 0.0}

# 2. 工具注册表（路由分发字典）
TOOL_REGISTRY = {
    "query_order": query_order,
    "calc_refund": calc_refund,
}

def dispatch_tool_call(tool_call: dict) -> str:
    """安全执行大模型发来的单个 tool_call，永远返回合法 JSON 字符串"""
    name = tool_call["name"]
    func = TOOL_REGISTRY.get(name)
    if not func:
        return json.dumps({"ok": False, "error": f"未知工具：{name}"}, ensure_ascii=False)
    try:
        args = json.loads(tool_call["arguments"])
        result = func(**args)
        return json.dumps(result, ensure_ascii=False)
    except Exception as e:
        return json.dumps({"ok": False, "error": f"参数或执行异常：{e}"}, ensure_ascii=False)

# 3. 模拟大模型第 1 轮发回的 3 个 tool_calls（正常查询、不存在的订单、以及幻觉编造的工具名）
mock_llm_calls = [
    {"id": "call_1", "name": "query_order", "arguments": '{"order_id": "ORD-2026001"}'},
    {"id": "call_2", "name": "query_order", "arguments": '{"order_id": "ORD-9999999"}'},
    {"id": "call_3", "name": "hack_database", "arguments": "{}"},
]

for tc in mock_llm_calls:
    tool_result = dispatch_tool_call(tc)
    print(f"[{tc['id']}] 调用 {tc['name']} -> 返回 role=tool 内容：{tool_result}")`,
  },

  "ch18-memory": {
    title: "动手试跑 18：三层记忆管理器（滑动窗口 + 实体提取 + 多用户隔离）",
    code: `import re

class SessionMemory:
    def __init__(self, max_turns: int = 2):
        self.max_turns = max_turns
        self.recent = []          # 滑动窗口：存最近 N 轮 (user, assistant)
        self.summary_notes = []   # 滑出窗口的旧对话精华笔记
        self.entities = {}        # 永不丢失的关键实体卡片

    def add_turn(self, user_msg: str, ai_msg: str):
        # 1. 自动抓取关键实体（订单号），滑出窗口也绝不遗忘
        match = re.search(r"ORD-\\d{7}", user_msg.upper())
        if match:
            self.entities["last_order_id"] = match.group(0)

        self.recent.append((user_msg, ai_msg))

        # 2. 超出窗口时，把最早一轮压成极短笔记后移出
        if len(self.recent) > self.max_turns:
            old_u, old_a = self.recent.pop(0)
            self.summary_notes.append(f"用户曾问「{old_u[:18]}...」")

    def build_messages(self, system_prompt: str, new_question: str) -> list:
        extra = []
        if self.entities:
            extra.append(f"【关键实体卡片】{self.entities}")
        if self.summary_notes:
            extra.append(f"【早期摘要】{'；'.join(self.summary_notes)}")
        full_sys = system_prompt + ("\\n" + "\\n".join(extra) if extra else "")

        msgs = [{"role": "system", "content": full_sys}]
        for u, a in self.recent:
            msgs.append({"role": "user", "content": u})
            msgs.append({"role": "assistant", "content": a})
        msgs.append({"role": "user", "content": new_question})
        return msgs

# 多用户 session_id 隔离仓库（防止不同用户聊天串台！）
STORE = {}
def get_memory(session_id: str) -> SessionMemory:
    if session_id not in STORE:
        STORE[session_id] = SessionMemory(max_turns=2)
    return STORE[session_id]

# 模拟用户小明连续聊 3 轮（窗口只留 2 轮）
ming = get_memory("user_ming")
ming.add_turn("帮我查一下订单 ORD-2026001 发货了吗", "已通过顺丰发出")
ming.add_turn("运费险怎么赔付？", "退货签收后自动理赔首重")
ming.add_turn("客服几点下班？", "人工客服每日 9:00-22:00 在线")

# 第 4 轮：虽然第 1 轮已滑出窗口，但实体卡片依然牢牢记着订单号！
payload = ming.build_messages("你是电商客服。", "对了，我最开始问的那个订单能退货吗？")
print(f"当前发给大模型的总消息条数：{len(payload)} 条（已自动瘦身！）")
for m in payload:
    print(f"[{m['role']}] {m['content']}")`,
  },

  "ch21-multi-agent": {
    title: "动手试跑 21：Router 路由分诊 + 3 位专员多智能体协作",
    code: `def policy_agent(query: str) -> str:
    return "[政策专员 · 仅挂载 RAG 知识库] 已检索退换货条款：7 天未激活支持无理由退货，质量问题运费商家承担。"

def order_agent(query: str) -> str:
    return "[订单专员 · 仅挂载查单 SQL 工具] 已实时核验订单状态：ORD-2026001 已发货（顺丰 SF10293847）。"

def human_handoff_agent(query: str) -> str:
    return "[情绪安抚专员 · 仅挂载工单工具] 检测到高优先级情绪/投诉，已生成 P1 工单并秒转人工坐席！"

def router_supervisor(user_query: str) -> dict:
    """轻量路由分诊器：决定把问题派给哪位专员（线上可用极便宜的小模型做分类）"""
    if any(k in user_query for k in ["投诉", "人工", "骗子", "差评"]):
        route, fn = "human_handoff", human_handoff_agent
    elif any(k in user_query for k in ["ORD-", "订单", "快递", "发货", "物流"]):
        route, fn = "order_specialist", order_agent
    else:
        route, fn = "policy_specialist", policy_agent
    return {"route": route, "reply": fn(user_query)}

test_queries = [
    "耳机拆封后还能 7 天无理由退货吗？",
    "帮我查一下 ORD-2026001 到哪了？",
    "你们发货太慢了，我要投诉找人工！",
]

for q in test_queries:
    res = router_supervisor(q)
    print(f"用户：{q}")
    print(f"  -> 分诊路由：{res['route']}")
    print(f"  -> 专员回复：{res['reply']}\\n")`,
  },

  "ch23-pii-trace": {
    title: "动手试跑 23：可逆隐私脱敏器（Mask/Unmask）+ Trace 日志生成",
    code: `import json
import re
import time

def mask_pii(text: str):
    """把手机号、身份证、邮箱替换成可逆占位符，返回 (脱敏文本, 本地映射表)"""
    mapping = {}
    patterns = [
        ("PHONE", r"(?<!\\d)(1[3-9]\\d{9})(?!\\d)"),
        ("IDCARD", r"(?<!\\d)(\\d{17}[\\dXx])(?!\\d)"),
        ("EMAIL", r"([a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\\.[a-zA-Z0-9-.]+)"),
    ]
    masked = text
    for label, pat in patterns:
        idx = 1
        def _repl(m):
            nonlocal idx
            token = f"[{label}_{idx}]"
            mapping[token] = m.group(1)
            idx += 1
            return token
        masked = re.sub(pat, _repl, masked)
    return masked, mapping

def unmask_pii(text: str, mapping: dict) -> str:
    for token, raw in mapping.items():
        text = text.replace(token, raw)
    return text

user_input = "我叫小明，手机 13800138000，邮箱 ming@example.com，身份证 11010119900101123X，帮查 ORD-2026001"
safe_text, secret_map = mask_pii(user_input)

print("1️⃣ 发给云端大模型的安全文本：")
print("  ", safe_text)
print("2️⃣ 仅保存在本地内存的映射表：")
print("  ", secret_map)

# 模拟大模型回复后，本地按需还原给用户自己看
ai_reply = "已收到，我们会把物流短信发到您的手机 [PHONE_1] 并抄送 [EMAIL_1]。"
print("3️⃣ 本地还原后的最终回复：")
print("  ", unmask_pii(ai_reply, secret_map))

# 4. 输出一条标准结构化 Trace 体检日志
trace_log = {
    "trace_id": f"tr_{int(time.time())}",
    "pii_masked_count": len(secret_map),
    "rag_hits": 2,
    "tool_called": "query_order",
    "tokens": {"input": 480, "output": 120},
    "cost_cny": round((480 * 2 + 120 * 8) / 1_000_000, 6),
    "latency_ms": 860,
}
print("\\n4️⃣ 结构化 Trace 行车记录仪日志：")
print(json.dumps(trace_log, ensure_ascii=False, indent=2))`,
  },

  "cs-ds-perf": {
    title: "动手试跑 DS-01：list vs set 查找速度对比 + deque 滑动窗口 + heapq Top-K 召回",
    code: `import heapq
import time
from collections import deque

# 1. 实测 O(n) 列表查找 vs O(1) 哈希集合查找（50,000 条知识库 ID）
kb_list = [f"DOC-{i:06d}" for i in range(50000)]
kb_set = set(kb_list)
target = "DOC-049999"

t0 = time.perf_counter()
for _ in range(200):
    _ = target in kb_list
list_ms = (time.perf_counter() - t0) * 1000

t0 = time.perf_counter()
for _ in range(200):
    _ = target in kb_set
set_ms = (time.perf_counter() - t0) * 1000

print("1️⃣ 查找 200 次耗时对比：")
print(f"   list O(n) = {list_ms:.2f} ms | set O(1) = {set_ms:.4f} ms（快了约 {list_ms / max(set_ms, 0.0001):.0f} 倍！）")

# 2. 双端队列 deque(maxlen=3)：一行代码实现 O(1) 滑动窗口记忆
window = deque(maxlen=3)
for turn in ["第1轮：你好", "第2轮：查订单", "第3轮：问运费", "第4轮：要退货"]:
    window.append(turn)
print(f"\\n2️⃣ deque 自动滑动窗口（只留最近 3 轮）：{list(window)}")

# 3. 堆 heapq.nlargest：模拟 RAG 从海量片段里极速捞出相似度 Top-3
rag_scores = [
    (0.42, "关于公司简介"),
    (0.93, "7天无理由退货核心条款"),
    (0.61, "会员积分规则"),
    (0.89, "质量问题商家承担往返运费"),
    (0.77, "电子发票开具说明"),
    (0.85, "未拆封数码产品退换细则"),
]
top3 = heapq.nlargest(3, rag_scores, key=lambda x: x[0])
print("\\n3️⃣ heapq 极速捞出 RAG 相似度 Top-3：")
for score, text in top3:
    print(f"   [{score:.2f}] {text}")`,
  },

  "cs-ds-graph": {
    title: "动手试跑 DS-02：用「栈」校验 JSON 括号 + 用「图 BFS」编排 Agent 工作流",
    code: `from collections import deque

# 1. 栈（LIFO 后进先出）：检查大模型输出的 JSON 括号是否成对闭合
def is_brackets_valid(text: str) -> bool:
    stack = []
    pairs = {"}": "{", "]": "[", ")": "("}
    for ch in text:
        if ch in "{[(":
            stack.append(ch)
        elif ch in "}])":
            if not stack or stack.pop() != pairs[ch]:
                return False
    return len(stack) == 0

samples = [
    '{"intent": "refund", "items": [{"id": 1}]}',
    '{"intent": "refund", "items": [{"id": 1}]',  # 故意少一个 }
]
print("1️⃣ 用栈校验 JSON 括号闭合：")
for s in samples:
    print(f"   {'✅ 合法' if is_brackets_valid(s) else '❌ 残缺'} -> {s}")

# 2. 有向图（Graph）+ 广度优先遍历（BFS）：模拟 LangGraph / Dify 工作流调度顺序
workflow_graph = {
    "用户输入": ["意图分诊"],
    "意图分诊": ["RAG 查政策", "SQL 查订单"],
    "RAG 查政策": ["大模型汇总"],
    "SQL 查订单": ["大模型汇总"],
    "大模型汇总": ["合规安检"],
    "合规安检": [],
}

def run_bfs(graph: dict, start: str) -> list:
    visited = {start}
    queue = deque([start])
    order = []
    while queue:
        node = queue.popleft()
        order.append(node)
        for nxt in graph.get(node, []):
            if nxt not in visited:
                visited.add(nxt)
                queue.append(nxt)
    return order

print("\\n2️⃣ 用有向图 BFS 跑通 Agent 工作流节点顺序：")
print("   -> ".join(run_bfs(workflow_graph, "用户输入")))`,
  },

  "cs-net-http": {
    title: "动手试跑 NET-01：剖析 HTTP API 请求与状态码自动重试策略",
    code: `import json

# 1. 构造一条标准调用大模型 API 的 HTTP POST 请求结构
http_request = {
    "method": "POST",
    "url": "https://api.example-llm.com/v1/chat/completions",
    "headers": {
        "Authorization": "Bearer <YOUR_API_KEY>",
        "Content-Type": "application/json",
    },
    "body": {
        "model": "deepseek-chat",
        "temperature": 0.2,
        "messages": [{"role": "user", "content": "用一句话解释什么是 HTTP 状态码 429"}],
    },
}

print("1️⃣ 发往大模型的标准 HTTP POST 报文核心字段：")
print(f"   {http_request['method']} {http_request['url']}")
print(f"   Headers: {json.dumps(http_request['headers'], ensure_ascii=False)}")
print(f"   Body:    {json.dumps(http_request['body'], ensure_ascii=False)}\\n")

# 2. 生产级 HTTP 状态码分诊与指数退避重试决策器
def handle_http_status(status_code: int, attempt: int = 1) -> str:
    if status_code == 200:
        return "✅ 200 OK：请求成功，直接解析 JSON 响应。"
    if status_code == 401:
        return "❌ 401 Unauthorized：API Key 填错或过期，切勿重试，请立即核对密钥！"
    if status_code == 404:
        return "❌ 404 Not Found：接口路径或模型名拼错了，请检查 base_url 和 model。"
    if status_code == 429:
        wait_sec = 2 ** attempt  # 指数退避：2s -> 4s -> 8s
        return f"⏳ 429 Too Many Requests：触发限流！采用指数退避，等待 {wait_sec} 秒后第 {attempt + 1} 次重试。"
    if status_code in (500, 502, 503, 504):
        wait_sec = 2 ** attempt
        return f"🔄 {status_code} 服务端临时故障/网关超时：等待 {wait_sec} 秒后重试或切换备用模型。"
    return f"⚠️ 其他状态码 {status_code}：记录日志并人工排查。"

print("2️⃣ 常见大模型接口状态码自动决策演示：")
for code, retry in [(200, 1), (401, 1), (429, 1), (429, 2), (504, 1)]:
    print("  ", handle_http_status(code, retry))`,
  },

  "cs-net-sse": {
    title: "动手试跑 NET-02：亲手解析大模型 SSE 流式打字机报文（data: ...）",
    code: `import json

# 模拟大模型服务器通过 SSE（text/event-stream）逐块推过来的真实原始报文
raw_sse_stream = [
    'data: {"choices": [{"delta": {"content": "你好"}}]}',
    'data: {"choices": [{"delta": {"content": "！流式输出"}}]}',
    'data: {"choices": [{"delta": {"content": "底层靠的就是 "}}]}',
    'data: {"choices": [{"delta": {"content": "HTTP 长连接 + SSE 协议。"}}]}',
    'data: [DONE]',
]

print("📡 开始逐帧接收并解析 SSE 数据流：\\n")
full_reply = ""

for idx, line in enumerate(raw_sse_stream, start=1):
    if not line.startswith("data: "):
        continue
    payload = line[6:].strip()

    if payload == "[DONE]":
        print(f"  [帧 {idx}] 收到结束信号 [DONE]，安全关闭流！")
        break

    chunk = json.loads(payload)
    delta_text = chunk["choices"][0]["delta"].get("content", "")
    full_reply += delta_text
    print(f"  [帧 {idx}] 吐出增量片段：{delta_text!r}  ->  当前屏幕文字：{full_reply}")

print(f"\\n✅ 完整拼接结果：{full_reply}")`,
  },

  "cs-net-binary": {
    title: "动手试跑 NET-00：零基础 3 分钟看懂 IPv4 与 32 位二进制互转",
    code: `ip_str = "192.168.1.10"
parts = [int(p) for p in ip_str.split(".")]

print(f"IP 地址：{ip_str}")
print("拆成 4 段十进制 -> 每段转成 8 位二进制（0~255）：\\n")

bin_parts = []
for p in parts:
    b = format(p, "08b")
    bin_parts.append(b)
    print(f"  十进制 {p:>3}  ===>  二进制 {b}")

full_32bit = "".join(bin_parts)
print(f"\\n拼接起来就是电脑底层真正看到的 32 位地址：")
print(f"  {'.'.join(bin_parts)}  (共 {len(full_32bit)} 个 0 和 1)")

# 顺便算一下：为什么 100 兆宽带下载只有 12.5 MB/s？
mbps = 100
print(f"\\n💡 宽带换算：{mbps} Mbps（小b） ÷ 8 = {mbps / 8:.1f} MB/s（大B）")`,
  },

  "cs-net-cidr": {
    title: "动手试跑 NET-00：Python CIDR 子网计算器（配安全组 / Docker 网段必备）",
    code: `import ipaddress

cidrs = [
    "192.168.1.0/24",
    "10.0.0.0/16",
    "192.168.1.10/32",
]

print("🌐 常见 CIDR 网段一键解析：\\n")
for c in cidrs:
    net = ipaddress.ip_network(c, strict=False)
    hosts = list(net.hosts()) if net.num_addresses <= 512 else None
    print(f"网段：{c}")
    print(f"  子网掩码：{net.netmask}")
    print(f"  总地址数：{net.num_addresses}")
    if hosts:
        print(f"  可用 IP 范围：{hosts[0]} ~ {hosts[-1]}（共 {len(hosts)} 台设备）")
    elif net.prefixlen == 32:
        print(f"  精确单机 IP：{net.network_address}（常用于安全组白名单）")
    else:
        print(f"  可用主机数：{net.num_addresses - 2} 台（范围 {net.network_address + 1} ~ {net.broadcast_address - 1}）")
    print()

# 判断两台机器是否在同一局域网（同一网段）
lan = ipaddress.ip_network("192.168.1.0/24")
for ip_str in ["192.168.1.88", "192.168.2.88"]:
    inside = ipaddress.ip_address(ip_str) in lan
    print(f"检查 {ip_str} 是否在 {lan} 内 -> {'✅ 是，可直接通过交换机互通' if inside else '❌ 否，必须经过路由器转发'}")`,
  },
};
