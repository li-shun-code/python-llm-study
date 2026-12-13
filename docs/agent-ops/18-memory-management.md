---
title: 18. Memory 记忆管理：怎么让 AI 记住前面聊过的话？
order: 18
---

# 18. Memory 记忆管理：怎么让 AI 记住前面聊过的话？

很多初学者第一次把大模型接入产品时，都会踩进同一个坑：第一轮告诉 AI「我叫林舟，订单号是 ORD-2026-8841」，第二轮问「帮我查下刚才那个订单」，结果 AI 一脸茫然地说「请问您的订单号是多少？」。

原因很简单：**大模型 API 本质上是完全无状态（Stateless）的 HTTP 接口**。服务端不会在两次请求之间替你保存对话状态；AI 之所以「显得有记忆」，完全是因为客户端每次都把历史消息打包塞进 `messages` 数组重新发给模型。

## 1. 无状态 API 与长对话的三大灾难

如果只是简单粗暴地把每轮聊天不断 `append` 到 `messages` 里全量回传，线上跑到 20 轮左右就会立刻撞上三大工程灾难：

1. **Token 账单呈二次方（平方级）爆炸**：假设每轮新增 500 Token，第 1 轮发 500，第 2 轮发 1,000，第 3 轮发 1,500……聊完 N 轮的总输入 Token 为 `500 * N * (N + 1) / 2`。聊 50 轮累计消耗的输入 Token 超过 63 万，哪怕单轮只问了一句「好的」，也要为前面几十轮历史重复买单。
2. **中间信息遗忘（Lost in the Middle）**：研究表明，大模型对超长上下文的注意力呈「U 形分布」——对最开头（System Prompt）和最末尾（最近几轮）关注度最高，夹在中间的订单号、约束条件极易被模型忽略或产生幻觉。
3. **上下文窗口溢出直接报错**：一旦 `messages` 总长度突破模型上下文上限（或触发平台单次请求长度限制），接口直接抛出 `400 BadRequestError`，整个会话彻底卡死。

## 2. 现代 Agent 记忆分层架构（2025-2026 工程共识）

现代 Agent 框架（参考 CoALA 认知架构、LangGraph、Mem0、Zep）不再把「历史聊天记录」混为一谈，而是拆分为**短期工作记忆**与**长期跨会话记忆**两层：

```mermaid
flowchart TB
    User["用户输入 (Current Turn)"] --> Router["记忆编排层 (Memory Manager)"]
    subgraph STM["短期工作记忆 (Short-Term / Thread Scope)"]
        Sys["系统指令 (System Prompt)"]
        Sum["增量摘要 (Running Summary)"]
        Ent["关键实体槽位 (Entity Slots: 订单号/金额)"]
        Win["最近 N 轮原文 (Sliding Window + 原子工具组)"]
    end
    subgraph LTM["长期跨会话记忆 (Long-Term / User Scope)"]
        Sem["语义记忆 (Semantic: 用户画像与事实)"]
        Epi["情节记忆 (Episodic: 历史成功案例/决策)"]
        Pro["程序记忆 (Procedural: 动态演化的规则/Prompt)"]
    end
    Router --> STM
    Router <-->|"检索与异步写入 (Mem0 / Zep / LangGraph Store)"| LTM
    STM --> Prompt["组装受 Token 预算保护的最终 messages"]
    Prompt --> LLM["LLM API (/chat/completions)"]
```

### 2.1 短期记忆 vs 长期记忆

- **短期记忆（Short-Term / Working Memory）**：作用域限定在**单个会话（`session_id` / `thread_id`）**内，解决「当下这通对话如何既省 Token 又不丢上下文」。核心手段是滑动窗口、Token 预算裁剪与增量摘要压缩（如 LangGraph 的 `Checkpointer`）。
- **长期记忆（Long-Term Memory）**：作用域跨越多个会话，按 `user_id` 或命名空间持久化，解决「下周再打开对话，AI 依然记得你的偏好与历史事实」。业界按认知心理学分为三类：
  - **语义记忆（Semantic）**：关于用户的稳定事实与画像（如「技术栈是 Python + FastAPI」「偏好简洁结论」）。
  - **情节记忆（Episodic）**：过去发生过的具体经历与成功示范（如「上次排查 Redis 慢查询的完整步骤」），常以 Few-shot 形式召回。
  - **程序记忆（Procedural）**：Agent 怎么做事的规则与操作手册，可根据用户反馈动态迭代更新 System Prompt。

### 2.2 业界主流长期记忆方案速览

- **LangGraph Store**：通过 `Checkpointer` 管会话内短期状态，用 `BaseStore`（命名空间 + JSON 文档 + 向量检索）管跨会话长期记忆，支持「热路径同步写入」与「后台异步提炼」两种模式。
- **Mem0**：主打**蒸馏优先（Distillation-First）**架构，不存冗长对话原文，而是自动提取原子事实并执行冲突检测与去重更新（例如用户搬家后自动覆盖旧地址），在超长对话基准下能把检索上下文压得很紧凑。
- **Zep（Graphiti）**：主打**时序知识图谱（Temporal Knowledge Graph）**，为每条事实关系打上生效/失效时间戳，适合需要追踪「事实随时间演变」或融合 CRM/工单等结构化业务数据的企业级场景。

## 3. 四大短期记忆管理策略对比

在单次会话内，应根据业务对精度与成本的要求组合使用以下四种策略：

| 策略名称 | 核心做法 | Token 成本 | 关键信息保留度 | 典型缺点与适用场景 |
| :--- | :--- | :--- | :--- | :--- |
| 全量拼接（Full Buffer） | 历史消息原样全部回传 | 极高（平方级增长） | 前期高，后期受中间遗忘影响 | 仅适合 5~8 轮以内的极短测试或超低频问答 |
| 滑动窗口（Sliding Window） | 只保留最近 K 轮原文，丢弃更早消息 | 恒定且极低 | 低（窗口外彻底失忆） | 闲聊机器人可用；客服/任务型 Agent 会丢掉开头的订单号 |
| 增量摘要 + 窗口（Summary + Window） | 滑出窗口的旧对话浓缩成滚动摘要，叠加最近 2~4 轮原文 | 低且平稳 | 中高（主线剧情不丢） | 通用最佳实践；唯一风险是压缩时可能漏掉精确编号/数字 |
| 实体记忆（Entity Memory） | 额外用正则或轻量模型抽取出订单号、金额、偏好存入结构化槽位 | 极低 | 极高（精确字段永不模糊） | 与「摘要 + 窗口」强强联合，是电商/运维/金融 Agent 标配 |

<AnimDiagram
  file="memory-window.html"
  title="多轮对话 Memory 策略与字数预算对比动画"
  height="490"
  caption="最聪明的办法是「摘要压缩 + 最近 2~4 轮原文」：旧聊天浓缩成一句小笔记，既省钱又不会忘记关键订单号！"
/>

## 4. 生产级实战：带 Token 预算与 SQLite 持久化的记忆管理器

直接落地生产环境时，除了「摘要 + 窗口 + 实体槽位 + SQLite 持久化」，还有一个极其隐蔽但致命的工程红线：

> **致命避坑：绝不能拆散 `assistant(tool_calls)` 与 `tool` 消息对！**
> 在 OpenAI Chat Completions 协议中，只要某条 `assistant` 消息包含 `tool_calls`，紧随其后的若干条 `role="tool"` 消息必须成组出现。如果你按条数生硬地执行 `messages[-6:]` 切片，一旦切在中间留下孤立的 `tool` 消息或缺少响应的 `tool_calls`，服务端会**立刻返回 `400 BadRequestError`**。
> 正确做法是：**先将历史消息按「原子单元（Atomic Unit）」分组**（一条普通消息为一个单元，一组 `assistant(tool_calls) + 对应 tool 回复` 打包为一个不可分割的单元），再以单元为单位进行裁剪或摘要压缩。

下面给出可直接落地的 `ProductionMemoryManager` 核心实现（完整运行版参见项目脚本 `examples/05_memory_manager.py`）：

```python
# examples/05_memory_manager.py 核心生产架构
import json
import re
import sqlite3
import time
from typing import Callable

ENTITY_PATTERNS = {
    "order_id": re.compile(r"\bORD-\d{4}-\d{4,6}\b"),
    "amount": re.compile(r"(?:¥|RMB|USD|\$)\s?\d+(?:\.\d{1,2})?"),
}

class ProductionMemoryManager:
    def __init__(
        self,
        db_path: str = "agent_memory.db",
        max_tokens: int = 3000,
        keep_recent_units: int = 4,
        summarizer: Callable[[str, list[dict]], str] | None = None,
    ):
        self.db_path = db_path
        self.max_tokens = max_tokens
        self.keep_recent_units = keep_recent_units
        self.summarizer = summarizer or self._fallback_summarizer
        self._init_db()

    def _init_db(self) -> None:
        with sqlite3.connect(self.db_path) as conn:
            conn.execute("""
                CREATE TABLE IF NOT EXISTS sessions (
                    session_id TEXT PRIMARY KEY,
                    summary TEXT DEFAULT '',
                    entities_json TEXT DEFAULT '{}',
                    updated_at REAL NOT NULL
                )
            """)
            conn.execute("""
                CREATE TABLE IF NOT EXISTS messages (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    session_id TEXT NOT NULL,
                    payload_json TEXT NOT NULL,
                    created_at REAL NOT NULL
                )
            """)

    @staticmethod
    def _estimate_tokens(messages: list[dict]) -> int:
        # 轻量估算：中英混合按 ~2.5 字符 ≈ 1 Token，生产可换 tiktoken
        total_chars = sum(len(json.dumps(m, ensure_ascii=False)) for m in messages)
        return max(1, int(total_chars / 2.5))

    @staticmethod
    def _group_atomic_units(messages: list[dict]) -> list[list[dict]]:
        """把 assistant(tool_calls) 与后续所有 tool 消息绑定为不可拆分的原子单元。"""
        units: list[list[dict]] = []
        i = 0
        while i < len(messages):
            msg = messages[i]
            if msg.get("role") == "assistant" and msg.get("tool_calls"):
                group = [msg]
                i += 1
                while i < len(messages) and messages[i].get("role") == "tool":
                    group.append(messages[i])
                    i += 1
                units.append(group)
            else:
                units.append([msg])
                i += 1
        return units

    @staticmethod
    def _fallback_summarizer(old_summary: str, evicted: list[dict]) -> str:
        # 生产环境应调用低价小模型做增量压缩，此处提供无依赖兜底摘要
        snippets = [
            f"{m['role']}: {(m.get('content') or '')[:40]}"
            for m in evicted if m.get("role") in ("user", "assistant")
        ]
        merged = (old_summary + " | " if old_summary else "") + " ; ".join(snippets)
        return merged[-600:]  # 控制摘要自身上限

    def add_message(self, session_id: str, message: dict) -> None:
        now = time.time()
        with sqlite3.connect(self.db_path) as conn:
            conn.execute(
                "INSERT OR IGNORE INTO sessions(session_id, updated_at) VALUES(?, ?)",
                (session_id, now),
            )
            conn.execute(
                "INSERT INTO messages(session_id, payload_json, created_at) VALUES(?, ?, ?)",
                (session_id, json.dumps(message, ensure_ascii=False), now),
            )
            # 同步提取关键实体写入槽位，防止后续摘要压缩丢失精确编号
            text = str(message.get("content") or "")
            row = conn.execute(
                "SELECT entities_json FROM sessions WHERE session_id=?", (session_id,)
            ).fetchone()
            entities = json.loads(row[0]) if row else {}
            for key, pattern in ENTITY_PATTERNS.items():
                if match := pattern.search(text):
                    entities[key] = match.group(0)
            conn.execute(
                "UPDATE sessions SET entities_json=?, updated_at=? WHERE session_id=?",
                (json.dumps(entities, ensure_ascii=False), now, session_id),
            )

    def build_context(self, session_id: str, system_prompt: str) -> list[dict]:
        with sqlite3.connect(self.db_path) as conn:
            row = conn.execute(
                "SELECT summary, entities_json FROM sessions WHERE session_id=?",
                (session_id,),
            ).fetchone()
            summary = row[0] if row else ""
            entities = json.loads(row[1]) if row else {}
            msg_rows = conn.execute(
                "SELECT id, payload_json FROM messages WHERE session_id=? ORDER BY id ASC",
                (session_id,),
            ).fetchall()

        raw_msgs = [json.loads(r[1]) for r in msg_rows]
        units = self._group_atomic_units(raw_msgs)

        # 超出 Token 预算时，按原子单元从最旧端触发增量压缩，绝不拆散 tool 调用对
        while len(units) > self.keep_recent_units:
            candidate = self._assemble(system_prompt, summary, entities, units)
            if self._estimate_tokens(candidate) <= self.max_tokens:
                break
            evicted_unit = units.pop(0)
            summary = self.summarizer(summary, evicted_unit)
            evicted_count = len(evicted_unit)
            evicted_ids = [r[0] for r in msg_rows[:evicted_count]]
            msg_rows = msg_rows[evicted_count:]
            with sqlite3.connect(self.db_path) as conn:
                conn.executemany("DELETE FROM messages WHERE id=?", [(i,) for i in evicted_ids])
                conn.execute(
                    "UPDATE sessions SET summary=?, updated_at=? WHERE session_id=?",
                    (summary, time.time(), session_id),
                )

        return self._assemble(system_prompt, summary, entities, units)

    @staticmethod
    def _assemble(system_prompt: str, summary: str, entities: dict, units: list[list[dict]]) -> list[dict]:
        sys_parts = [system_prompt]
        if entities:
            sys_parts.append(f"[已锁定关键实体] {json.dumps(entities, ensure_ascii=False)}")
        if summary:
            sys_parts.append(f"[历史对话摘要] {summary}")
        result = [{"role": "system", "content": "\n\n".join(sys_parts)}]
        for unit in units:
            result.extend(unit)
        return result

    def purge_expired(self, ttl_days: int = 30) -> int:
        """按 TTL 清理超期冷会话，控制存储膨胀与合规风险。"""
        cutoff = time.time() - ttl_days * 86400
        with sqlite3.connect(self.db_path) as conn:
            expired = conn.execute(
                "SELECT session_id FROM sessions WHERE updated_at < ?", (cutoff,)
            ).fetchall()
            for (sid,) in expired:
                conn.execute("DELETE FROM messages WHERE session_id=?", (sid,))
                conn.execute("DELETE FROM sessions WHERE session_id=?", (sid,))
            return len(expired)

    def forget_session(self, session_id: str) -> None:
        """响应用户「忘掉这段对话」请求，彻底物理删除历史与实体。"""
        with sqlite3.connect(self.db_path) as conn:
            conn.execute("DELETE FROM messages WHERE session_id=?", (session_id,))
            conn.execute("DELETE FROM sessions WHERE session_id=?", (session_id,))
```

在终端运行项目配套脚本，观察多轮对话在触发预算上限后如何自动执行摘要压缩与实体保留：

```bash
python examples/05_memory_manager.py
```

你也可以直接在下方交互沙盒中修改窗口大小与预算阈值，实时体验记忆裁剪效果：

<PythonRunner preset="ch18-memory" />

## 5. 隐私合规与生命周期治理

上线面向真实用户的长期记忆系统前，必须补齐三项治理机制，否则极易引发数据泄露或记忆污染：

1. **租户与用户强隔离**：所有 SQL 查询与向量检索必须强制带 `user_id`（及多租户下的 `org_id`）过滤条件，严禁仅凭语义相似度跨用户召回记忆。
2. **TTL 过期与分级清理**：原始对话明细建议设置 7~30 天 TTL（调用 `purge_expired` 定时任务清理）；提炼后的长期画像则记录 `last_verified_at`，长期未命中的陈旧事实自动降权或归档。
3. **被遗忘权（Right to be Forgotten）与纠偏**：当用户说「忘掉我刚才说的手机号」或注销账号时，必须同时删除短期会话记录（`forget_session`）、长期事实表与向量库中的对应条目，避免「删了数据库却还留在向量索引里」的幽灵记忆。

## 6. 分层课后练习

**基础题**：运行 `python examples/05_memory_manager.py`，在对话第 1 轮输入包含订单号 `ORD-2026-9912` 和金额 `¥599.00` 的内容，随后连续闲聊 8 轮其他话题，最后询问「我最初那个订单号和金额是多少？」，验证实体槽位是否成功跨过滑动窗口保留下来。

::: details 参考答案
1. 在 `examples/05_memory_manager.py` 中将 `keep_recent_units` 设为 `2`、`max_tokens` 设为 `600`，强制第 4~5 轮即触发压缩。
2. 观察最终打印出的 `system` 消息，确认 `[已锁定关键实体]` 中保留了 `{"order_id": "ORD-2026-9912", "amount": "¥599.00"}`。
3. 即使第 1 轮原文已被裁剪出窗口，模型仍能准确报出订单号与金额。
:::

**进阶题**：为 `ProductionMemoryManager` 接入真实的轻量大模型作为 `summarizer`（例如 `deepseek-chat` 或 `gpt-4.1-mini`），要求 Prompt 明确指示模型「合并旧摘要与新增淘汰对话，输出不超过 150 字的要点清单，严禁编造未出现的事实」，并把单次摘要调用的耗时与 Token 成本打印出来。

::: details 参考答案
```python
from examples.common import get_client, get_model

def llm_summarizer(old_summary: str, evicted: list[dict]) -> str:
    client = get_client(timeout=15.0)
    dialogue = "\n".join(f"{m['role']}: {m.get('content', '')}" for m in evicted)
    resp = client.chat.completions.create(
        model=get_model(),
        temperature=0.1,
        max_tokens=200,
        messages=[
            {"role": "system", "content": "你是对话摘要助手。请将旧摘要与新增片段合并为 150 字以内的客观要点，保留待办与结论，禁止编造。"},
            {"role": "user", "content": f"旧摘要：{old_summary or '无'}\n\n新增淘汰片段：\n{dialogue}"},
        ],
    )
    return (resp.choices[0].message.content or old_summary).strip()
```
:::

**挑战题**：设计一个单元测试，向 `ProductionMemoryManager` 写入包含 `assistant(tool_calls)` + 2 条 `tool` 消息的历史记录，故意把 `max_tokens` 调小强制触发裁剪，断言最终生成的 `build_context()` 结果中：要么这 3 条消息同时存在，要么同时被淘汰，绝不出现孤立的 `tool` 消息。

::: details 参考答案
```python
def test_atomic_tool_pair_never_split(tmp_path):
    mgr = ProductionMemoryManager(db_path=str(tmp_path / "m.db"), max_tokens=180, keep_recent_units=2)
    sid = "s-tool-test"
    mgr.add_message(sid, {"role": "user", "content": "帮我查北京和上海天气"})
    mgr.add_message(sid, {
        "role": "assistant",
        "content": None,
        "tool_calls": [
            {"id": "call_1", "type": "function", "function": {"name": "weather", "arguments": '{"city":"北京"}'}},
            {"id": "call_2", "type": "function", "function": {"name": "weather", "arguments": '{"city":"上海"}'}},
        ],
    })
    mgr.add_message(sid, {"role": "tool", "tool_call_id": "call_1", "content": "晴 20C"})
    mgr.add_message(sid, {"role": "tool", "tool_call_id": "call_2", "content": "多云 22C"})
    mgr.add_message(sid, {"role": "assistant", "content": "北京晴 20C，上海多云 22C。"})
    mgr.add_message(sid, {"role": "user", "content": "谢谢，再讲个长笑话" + "哈" * 300})

    ctx = mgr.build_context(sid, "你是天气助手")
    roles = [m["role"] for m in ctx]
    for idx, msg in enumerate(ctx):
        if msg["role"] == "tool":
            # 任何 tool 消息之前都必须在同一组内存在带 tool_calls 的 assistant
            assert any(m.get("tool_calls") for m in ctx[:idx]), f"发现孤立 tool 消息: {roles}"
```
:::
