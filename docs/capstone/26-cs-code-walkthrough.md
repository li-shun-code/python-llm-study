---
title: 26. 从零实现智能客服（二）：热更新 RAG 与 5 大业务闭环工具
order: 26
---

# 26. 从零实现智能客服（二）：热更新 RAG 与 5 大业务闭环工具

> **本篇目标（亲手写出“记忆、知识库和手脚”）**
> 1. 写出 `app/memory.py`：实现多会话持久化存取，并自动生成 **AI 坐席交接摘要**。
> 2. 写出 `app/rag.py`：实现 **BM25 + 语义双字组混合检索 + Rerank 精排**，且支持网页修改知识库后 **毫秒级热更新**。
> 3. 写出 `app/tools.py`：实现 5 大业务闭环工具（查单、改址、分级退款审批、查政策、转人工）与坐席后台管理接口。

## 1. 写出 `app/memory.py`：持久化记忆 + AI 交接摘要

市面优秀客服系统有一个非常加分的细节：**客户转人工时，坐席不需要问“您刚才遇到什么问题？”**。因为我们在 `memory.py` 里加了一个 `build_handoff_summary()` 函数，自动把客户最近 3 轮诉求浓缩成一句话交给坐席：

```python
def build_handoff_summary(self, session_id: str, latest_msg: str) -> str:
    """为人工坐席生成简洁交接摘要，避免坐席让客户重复描述问题"""
    recent = self.get_recent_turns(session_id, max_turns=3)
    user_lines = [m["content"] for m in recent if m["role"] == "user"]
    if latest_msg and (not user_lines or user_lines[-1] != latest_msg):
        user_lines.append(latest_msg)
    history_brief = " → ".join(x[:45] for x in user_lines[-3:])
    return f"客户近期诉求轨迹：{history_brief}。建议坐席优先核实订单状态并安抚情绪。"
```

同时，`append_message()` 和 `set_feedback()` 会把每条消息、引用出处、耗时和买家的 👍/👎 满意度直接落入 SQLite 的 `messages` 表。

## 2. 写出 `app/rag.py`：混合检索 + Rerank + 秒级热更新

把第 14 篇学到的知识真正用起来！我们的 `HotReloadRAG` 做了三层设计：
1. **数据源直接连 SQLite `kb_docs` 表**：只要运营同学在网页后台新增/编辑/删除了一条政策，调用一次 `rag_engine.reload()`，几毫秒就重建好索引，**完全不用重启服务器**！
2. **粗排两路召回 + RRF 融合**：一路用 BM25 死盯精确型号与专有名词，另一路用中文双字组（Bigram）做语义重合匹配，再用 RRF 倒数排名合并。
3. **二阶段 Rerank 精排 + 低分拒答门槛（`min_score=0.25`）**：把真正命中用户意图（如运费、发票、质保）的条款顶到第 1 名；如果知识库里压根没相关内容，直接返回空列表让客服老实拒答，杜绝胡编。

## 3. 写出 `app/tools.py`：5 大真实落库业务闭环工具

这一步是“聊天机器人”进化成“能办事的数字员工”的分水岭。我们在 `app/tools.py` 里实现 5 个真正读写 SQLite 数据库的工具：

### ① 改地址工具（`update_shipping_address`）：带业务安全校验
只有状态为 `待发货` 的订单才允许改地址；一旦已经发出，立刻安全拦截并提示联系快递员：

```python
if "待发货" not in row["status"]:
    return {
        "success": False,
        "message": f"订单 {clean_id} 当前状态为「{row['status']}」，已发出无法自助改址，建议联系快递员或转人工拦截。",
    }
conn.execute("UPDATE orders SET shipping_address = ? WHERE order_id = ?", (addr, clean_id))
```

### ② 分级退款工具（`apply_refund`）：落地 Human-in-the-Loop（人工审批）
把第 20 篇学到的“大额操作暂停等主管审批”做成真实落库流程：

```python
amount = float(row["amount"])
if amount <= settings.AUTO_REFUND_LIMIT:  # <= 200 元自动极速退
    conn.execute("UPDATE orders SET status = '已退款（自动极速退）' WHERE order_id = ?", (clean_id,))
    return {"success": True, "mode": "auto_approved", ...}

# > 200 元：写入 refund_approvals 审批队列，等待主管在坐席后台点「同意」或「驳回」
conn.execute("INSERT INTO refund_approvals (...) VALUES (..., 'pending', ...)")
conn.execute("UPDATE orders SET status = '退款审批中（待主管确认）' WHERE order_id = ?", (clean_id,))
```

### ③ 主管审批联动（`decide_refund_approval`）
当客服主管在网页后台点击 **同意退款** 或 **驳回** 时，`decide_refund_approval()` 会同时更新 `refund_approvals` 审批表和 `orders` 订单表的真实状态，形成 100% 数据闭环！

### ④ 知识库在线 CRUD + 运营看板统计
`tools.py` 末尾还封装了：
- `create_kb_doc` / `update_kb_doc` / `delete_kb_doc`（每次改动末尾自动调用 `rag_engine.reload()`）；
- `save_audit_trace` / `list_audit_traces`（记录每轮脱敏提问、路由、工具、命中知识与耗时）；
- `get_analytics_summary`（实时统计总会话数、AI 自主解决率、客户点赞满意度 CSAT、待审批退款数与平均耗时）。

## 4. 本步验收：测试 RAG 检索与改址/退款工具

运行下面这行小测试，亲眼看看工具能不能查出订单和知识库：

```bash
python3 -c "from app.tools import query_order, search_knowledge_base; print(query_order('ORD-2026003')['status']); print(search_knowledge_base('运费谁出')[0]['title'])"
```

## 完整源码对照（可直接复制到你新建的对应文件）

::: details 📋 展开完整可复制代码：app/memory.py（持久化多会话与交接摘要完整代码）

```python
"""SQLite 持久化多会话记忆管理（支持刷新/重启不丢记录、点赞反馈与 AI 交接摘要）"""
import json
from datetime import datetime
from typing import Any, Dict, List, Optional
from app.config import settings
from app.database import get_conn


class PersistentMemoryStore:
    def ensure_session(self, session_id: str, first_message: str = "") -> None:
        now = datetime.now().isoformat(timespec="seconds")
        title = (first_message.strip()[:22] + "...") if len(first_message.strip()) > 22 else (first_message.strip() or "新对话")
        with get_conn() as conn:
            row = conn.execute("SELECT session_id FROM sessions WHERE session_id = ?", (session_id,)).fetchone()
            if not row:
                conn.execute(
                    "INSERT INTO sessions (session_id, title, created_at, updated_at) VALUES (?, ?, ?, ?)",
                    (session_id, title, now, now),
                )
            else:
                conn.execute("UPDATE sessions SET updated_at = ? WHERE session_id = ?", (now, session_id))

    def append_message(
        self,
        session_id: str,
        role: str,
        content: str,
        image_name: Optional[str] = None,
        route: Optional[str] = None,
        sources: Optional[List[Dict[str, Any]]] = None,
        latency_ms: int = 0,
    ) -> int:
        self.ensure_session(session_id, content if role == "user" else "")
        now = datetime.now().isoformat(timespec="seconds")
        sources_json = json.dumps(sources or [], ensure_ascii=False)
        with get_conn() as conn:
            cur = conn.execute(
                """
                INSERT INTO messages (session_id, role, content, image_name, route, sources_json, feedback, latency_ms, created_at)
                VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
                """,
                (session_id, role, content, image_name, route, sources_json, latency_ms, now),
            )
            return int(cur.lastrowid)

    def get_recent_turns(self, session_id: str, max_turns: Optional[int] = None) -> List[Dict[str, str]]:
        limit = (max_turns or settings.MAX_RECENT_TURNS) * 2
        with get_conn() as conn:
            rows = conn.execute(
                """
                SELECT role, content FROM messages
                WHERE session_id = ?
                ORDER BY id DESC LIMIT ?
                """,
                (session_id, limit),
            ).fetchall()
        return [{"role": r["role"], "content": r["content"]} for r in reversed(rows)]

    def get_session_messages(self, session_id: str) -> List[Dict[str, Any]]:
        with get_conn() as conn:
            rows = conn.execute(
                "SELECT * FROM messages WHERE session_id = ? ORDER BY id ASC",
                (session_id,),
            ).fetchall()
        result = []
        for r in rows:
            item = dict(r)
            item["sources"] = json.loads(item.pop("sources_json") or "[]")
            result.append(item)
        return result

    def list_sessions(self) -> List[Dict[str, Any]]:
        with get_conn() as conn:
            rows = conn.execute(
                """
                SELECT s.session_id, s.title, s.created_at, s.updated_at,
                       COUNT(m.id) AS message_count
                FROM sessions s
                LEFT JOIN messages m ON s.session_id = m.session_id
                GROUP BY s.session_id
                ORDER BY s.updated_at DESC
                LIMIT 30
                """
            ).fetchall()
        return [dict(r) for r in rows]

    def set_feedback(self, message_id: int, feedback: int) -> bool:
        with get_conn() as conn:
            cur = conn.execute("UPDATE messages SET feedback = ? WHERE id = ?", (feedback, message_id))
            return cur.rowcount > 0

    def reset(self, session_id: str) -> None:
        with get_conn() as conn:
            conn.execute("DELETE FROM messages WHERE session_id = ?", (session_id,))
            conn.execute("DELETE FROM sessions WHERE session_id = ?", (session_id,))

    def build_handoff_summary(self, session_id: str, latest_msg: str) -> str:
        """为人工坐席生成简洁交接摘要，避免坐席让客户重复描述问题"""
        recent = self.get_recent_turns(session_id, max_turns=3)
        user_lines = [m["content"] for m in recent if m["role"] == "user"]
        if latest_msg and (not user_lines or user_lines[-1] != latest_msg):
            user_lines.append(latest_msg)
        history_brief = " → ".join(x[:45] for x in user_lines[-3:])
        return f"客户近期诉求轨迹：{history_brief}。建议坐席优先核实订单状态并安抚情绪。"


memory_store = PersistentMemoryStore()
```

:::

::: details 📋 展开完整可复制代码：app/rag.py（混合检索 + Rerank + 热更新完整代码）

```python
"""在线热更新 RAG 知识库引擎：混合检索（BM25 关键词 + 语义双字组）+ RRF 融合 + Rerank 精排"""
import math
import re
from collections import Counter
from typing import Any, Dict, List, Optional
from app.database import get_conn


def _tokenize_cn_en(text: str) -> List[str]:
    """轻量中英文分词：保留英文型号/数字整词，并对中文生成单字与双字词组（Bigram）"""
    text = text.lower()
    en_tokens = re.findall(r"[a-z0-9\-]+", text)
    cn_chars = re.findall(r"[\u4e00-\u9fff]", text)
    cn_bigrams = [cn_chars[i] + cn_chars[i + 1] for i in range(len(cn_chars) - 1)]
    return en_tokens + cn_chars + cn_bigrams


class HotReloadRAG:
    def __init__(self) -> None:
        self.docs: List[Dict[str, Any]] = []
        self._doc_tokens: List[List[str]] = []
        self._df: Counter = Counter()
        self._avg_len: float = 1.0
        self.reload()

    def reload(self) -> int:
        """从 SQLite kb_docs 表重新加载全部文档并重建检索索引（毫秒级热更新）"""
        with get_conn() as conn:
            rows = conn.execute("SELECT * FROM kb_docs ORDER BY doc_id ASC").fetchall()
        self.docs = [dict(r) for r in rows]
        self._doc_tokens = [_tokenize_cn_en(f"{d['title']} {d['category']} {d['content']}") for d in self.docs]
        self._df = Counter()
        total_len = 0
        for tokens in self._doc_tokens:
            total_len += len(tokens)
            for t in set(tokens):
                self._df[t] += 1
        self._avg_len = max(total_len / max(len(self.docs), 1), 1.0)
        return len(self.docs)

    def _bm25_score(self, q_tokens: List[str], doc_idx: int) -> float:
        tokens = self._doc_tokens[doc_idx]
        if not tokens:
            return 0.0
        tf = Counter(tokens)
        n = max(len(self.docs), 1)
        k1, b = 1.5, 0.75
        score = 0.0
        for qt in set(q_tokens):
            if qt not in tf:
                continue
            df = self._df.get(qt, 0)
            idf = math.log((n - df + 0.5) / (df + 0.5) + 1.0)
            freq = tf[qt]
            denom = freq + k1 * (1 - b + b * (len(tokens) / self._avg_len))
            score += idf * (freq * (k1 + 1)) / max(denom, 1e-6)
        return score

    def _semantic_overlap(self, q_tokens: List[str], doc_idx: int) -> float:
        """基于加权词组重合的轻量语义相似度（零重型模型依赖，秒启动）"""
        q_set = set(q_tokens)
        d_set = set(self._doc_tokens[doc_idx])
        if not q_set or not d_set:
            return 0.0
        common = q_set & d_set
        # 双字词组与英文型号权重更高
        weight_common = sum(2.0 if len(t) >= 2 else 0.6 for t in common)
        weight_q = sum(2.0 if len(t) >= 2 else 0.6 for t in q_set)
        return weight_common / max(weight_q, 1e-6)

    def _rerank_score(self, query: str, doc: Dict[str, Any], rrf_base: float) -> float:
        """二阶段精排打分：综合 RRF 粗排分 + 标题命中加权 + 核心业务意图标配"""
        score = rrf_base * 18.0
        title_text = doc["title"]
        full_text = f"{doc['title']} {doc['content']}"

        # 标题核心词命中额外加分
        q_bigrams = [t for t in _tokenize_cn_en(query) if len(t) >= 2]
        title_hits = sum(1 for bg in set(q_bigrams) if bg in title_text.lower())
        score += min(title_hits * 0.14, 0.35)

        # 典型业务同义意图精排校正
        intent_boosts = [
            (["运费", "快递费", "邮费"], ["运费", "运费险"]),
            (["退货", "无理由", "拆封", "激活"], ["退换货", "7 日", "无理由"]),
            (["发票", "开票", "税号", "报销"], ["发票", "开票"]),
            (["保修", "质保", "坏了", "维修", "寄修"], ["质保", "维修", "联保"]),
            (["发货", "几天到", "快递", "时效", "多久"], ["发货", "顺丰", "送达"]),
        ]
        for q_kws, d_kws in intent_boosts:
            if any(k in query for k in q_kws) and any(k in full_text for k in d_kws):
                score += 0.28

        return round(min(score, 0.99), 3)

    def search(self, query: str, top_k: int = 2, category: Optional[str] = None, min_score: float = 0.25) -> List[Dict[str, Any]]:
        if not self.docs:
            self.reload()
        q_tokens = _tokenize_cn_en(query)
        if not q_tokens:
            return []

        candidate_indices = [
            i for i, d in enumerate(self.docs) if not category or d["category"] == category
        ]
        if not candidate_indices:
            return []

        # 路线 1：BM25 关键词排序
        bm25_ranked = sorted(candidate_indices, key=lambda i: self._bm25_score(q_tokens, i), reverse=True)
        # 路线 2：语义词组排序
        sem_ranked = sorted(candidate_indices, key=lambda i: self._semantic_overlap(q_tokens, i), reverse=True)

        # RRF 倒数排名融合
        rrf_scores: Dict[int, float] = {}
        k_const = 60
        for rank, idx in enumerate(bm25_ranked, start=1):
            if self._bm25_score(q_tokens, idx) > 0:
                rrf_scores[idx] = rrf_scores.get(idx, 0.0) + 1.0 / (k_const + rank)
        for rank, idx in enumerate(sem_ranked, start=1):
            if self._semantic_overlap(q_tokens, idx) > 0.05:
                rrf_scores[idx] = rrf_scores.get(idx, 0.0) + 1.0 / (k_const + rank)

        if not rrf_scores:
            return []

        # 二阶段 Rerank 精排
        reranked = []
        for idx, rrf_val in rrf_scores.items():
            doc = self.docs[idx]
            final_score = self._rerank_score(query, doc, rrf_val)
            if final_score >= min_score:
                reranked.append(
                    {
                        "doc_id": doc["doc_id"],
                        "title": doc["title"],
                        "category": doc["category"],
                        "content": doc["content"],
                        "score": final_score,
                    }
                )
        reranked.sort(key=lambda x: x["score"], reverse=True)
        return reranked[:top_k]


rag_engine = HotReloadRAG()
```

:::

::: details 📋 展开完整可复制代码：app/tools.py（5 大闭环工具与坐席后台 CRUD 完整代码）

```python
"""业务闭环工具层与后台管理 CRUD：查单、改址、分级退款审批、工单流转、知识库维护与运营看板"""
import uuid
from datetime import datetime
from typing import Any, Dict, List, Optional
from app.config import settings
from app.database import get_conn
from app.rag import rag_engine


# ======================== 1. 五大 AI 业务闭环工具 ========================

def query_order(order_id: str) -> Dict[str, Any]:
    """工具 1：根据订单号查询真实订单、物流与收货地址"""
    clean_id = order_id.strip().upper()
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM orders WHERE order_id = ?", (clean_id,)).fetchone()
    if not row:
        return {
            "found": False,
            "error": f"未查到订单 {clean_id}，当前演示库内置订单为 ORD-2026001 / ORD-2026002 / ORD-2026003 / ORD-2026004。",
        }
    data = dict(row)
    data["found"] = True
    data["activated"] = bool(data["activated"])
    return data


def update_shipping_address(order_id: str, new_address: str) -> Dict[str, Any]:
    """工具 2：修改待发货订单的收货地址（已发货/已签收订单自动安全拦截）"""
    clean_id = order_id.strip().upper()
    addr = new_address.strip()
    if len(addr) < 4:
        return {"success": False, "message": "新收货地址过短，请提供完整的省市区与详细门牌地址。"}

    with get_conn() as conn:
        row = conn.execute("SELECT * FROM orders WHERE order_id = ?", (clean_id,)).fetchone()
        if not row:
            return {"success": False, "message": f"未查到订单 {clean_id}，无法修改地址。"}
        if "待发货" not in row["status"]:
            return {
                "success": False,
                "order_id": clean_id,
                "current_status": row["status"],
                "message": f"订单 {clean_id} 当前状态为「{row['status']}」，已发出无法自助改址，建议联系快递员或转人工拦截。",
            }
        old_addr = row["shipping_address"]
        conn.execute("UPDATE orders SET shipping_address = ? WHERE order_id = ?", (addr, clean_id))
    return {
        "success": True,
        "order_id": clean_id,
        "old_address": old_addr,
        "new_address": addr,
        "message": f"已将待发货订单 {clean_id} 的收货地址更新为：{addr}",
    }


def apply_refund(order_id: str, session_id: str, reason: str = "买家申请退货退款") -> Dict[str, Any]:
    """
    工具 3：发起退货退款（分级审批闭环 / Human-in-the-Loop）
    - 金额 <= 200 元：自动极速退款并更新订单状态
    - 金额 > 200 元：生成待审批单，暂停打款，等待客服主管在后台点同意/驳回
    """
    clean_id = order_id.strip().upper()
    now = datetime.now().isoformat(timespec="seconds")

    with get_conn() as conn:
        row = conn.execute("SELECT * FROM orders WHERE order_id = ?", (clean_id,)).fetchone()
        if not row:
            return {"success": False, "message": f"未查到订单 {clean_id}，无法提交退款。"}

        if "已退款" in row["status"] or "退款审批中" in row["status"]:
            return {
                "success": False,
                "order_id": clean_id,
                "message": f"订单 {clean_id} 当前已处于「{row['status']}」状态，无需重复申请。",
            }

        amount = float(row["amount"])
        if amount <= settings.AUTO_REFUND_LIMIT:
            conn.execute("UPDATE orders SET status = '已退款（自动极速退）' WHERE order_id = ?", (clean_id,))
            return {
                "success": True,
                "mode": "auto_approved",
                "order_id": clean_id,
                "product": row["product"],
                "amount": amount,
                "message": f"订单 {clean_id}（{row['product']}，¥{amount:.2f}）金额在 ¥{settings.AUTO_REFUND_LIMIT:.0f} 自动极速退款额度内，已自动审核通过并原路退回！",
            }

        approval_id = f"RF-{datetime.now().strftime('%Y%m%d%H%M%S')}-{uuid.uuid4().hex[:4].upper()}"
        conn.execute(
            """
            INSERT INTO refund_approvals (approval_id, order_id, session_id, amount, reason, status, reviewer_note, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, 'pending', '', ?, ?)
            """,
            (approval_id, clean_id, session_id, amount, reason, now, now),
        )
        conn.execute("UPDATE orders SET status = '退款审批中（待主管确认）' WHERE order_id = ?", (clean_id,))

    return {
        "success": True,
        "mode": "pending_human_approval",
        "approval_id": approval_id,
        "order_id": clean_id,
        "product": row["product"],
        "amount": amount,
        "message": (
            f"订单 {clean_id}（{row['product']}，¥{amount:.2f}）超过 ¥{settings.AUTO_REFUND_LIMIT:.0f} 自动退额度，"
            f"已触发人工审批断点并生成审批单 **{approval_id}**。请前往顶部「坐席工单与审批」标签页由主管一键同意或驳回。"
        ),
    }


def search_knowledge_base(query: str, category: Optional[str] = None) -> List[Dict[str, Any]]:
    """工具 4：混合检索 + Rerank 精排知识库"""
    return rag_engine.search(query, top_k=2, category=category)


def escalate_to_human(
    session_id: str,
    reason: str,
    sentiment: str,
    user_message: str,
    ai_summary: str = "",
) -> Dict[str, str]:
    """工具 5：创建带 AI 交接摘要的人工坐席工单"""
    now = datetime.now()
    ticket_id = f"TK-{now.strftime('%Y%m%d%H%M%S')}-{uuid.uuid4().hex[:3].upper()}"
    ts = now.isoformat(timespec="seconds")
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO human_tickets (ticket_id, session_id, reason, sentiment, user_message, ai_summary, status, agent_note, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, 'open', '', ?, ?)
            """,
            (ticket_id, session_id, reason, sentiment, user_message, ai_summary, ts, ts),
        )
    return {"ticket_id": ticket_id, "status": "已分配高级人工坐席", "ai_summary": ai_summary}


# ======================== 2. 坐席后台与运维管理 CRUD ========================

def list_orders() -> List[Dict[str, Any]]:
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM orders ORDER BY order_id ASC").fetchall()
    return [dict(r) for r in rows]


def list_tickets() -> List[Dict[str, Any]]:
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM human_tickets ORDER BY created_at DESC LIMIT 30").fetchall()
    return [dict(r) for r in rows]


def update_ticket(ticket_id: str, status: str, agent_note: str) -> Optional[Dict[str, Any]]:
    now = datetime.now().isoformat(timespec="seconds")
    with get_conn() as conn:
        cur = conn.execute(
            "UPDATE human_tickets SET status = ?, agent_note = ?, updated_at = ? WHERE ticket_id = ?",
            (status, agent_note, now, ticket_id),
        )
        if cur.rowcount == 0:
            return None
        row = conn.execute("SELECT * FROM human_tickets WHERE ticket_id = ?", (ticket_id,)).fetchone()
    return dict(row) if row else None


def list_refund_approvals() -> List[Dict[str, Any]]:
    with get_conn() as conn:
        rows = conn.execute(
            """
            SELECT r.*, o.product, o.status AS order_status
            FROM refund_approvals r
            LEFT JOIN orders o ON r.order_id = o.order_id
            ORDER BY r.created_at DESC LIMIT 30
            """
        ).fetchall()
    return [dict(r) for r in rows]


def decide_refund_approval(approval_id: str, decision: str, reviewer_note: str = "") -> Optional[Dict[str, Any]]:
    """主管在坐席后台点击「同意退款」或「驳回」，实时联动回写订单表"""
    now = datetime.now().isoformat(timespec="seconds")
    with get_conn() as conn:
        row = conn.execute("SELECT * FROM refund_approvals WHERE approval_id = ?", (approval_id,)).fetchone()
        if not row:
            return None
        conn.execute(
            "UPDATE refund_approvals SET status = ?, reviewer_note = ?, updated_at = ? WHERE approval_id = ?",
            (decision, reviewer_note, now, approval_id),
        )
        new_order_status = "已退款（主管审批通过）" if decision == "approved" else "已签收（退款申请已驳回）"
        conn.execute("UPDATE orders SET status = ? WHERE order_id = ?", (new_order_status, row["order_id"]))
        updated = conn.execute("SELECT * FROM refund_approvals WHERE approval_id = ?", (approval_id,)).fetchone()
    return dict(updated) if updated else None


def list_kb_docs() -> List[Dict[str, Any]]:
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM kb_docs ORDER BY updated_at DESC, doc_id ASC").fetchall()
    return [dict(r) for r in rows]


def create_kb_doc(title: str, category: str, content: str) -> Dict[str, Any]:
    doc_id = f"KB-{uuid.uuid4().hex[:6].upper()}"
    now = datetime.now().isoformat(timespec="seconds")
    with get_conn() as conn:
        conn.execute(
            "INSERT INTO kb_docs (doc_id, title, category, content, updated_at) VALUES (?, ?, ?, ?, ?)",
            (doc_id, title.strip(), category.strip(), content.strip(), now),
        )
    rag_engine.reload()
    return {"doc_id": doc_id, "title": title.strip(), "category": category.strip(), "content": content.strip(), "updated_at": now}


def update_kb_doc(doc_id: str, title: str, category: str, content: str) -> Optional[Dict[str, Any]]:
    now = datetime.now().isoformat(timespec="seconds")
    with get_conn() as conn:
        cur = conn.execute(
            "UPDATE kb_docs SET title = ?, category = ?, content = ?, updated_at = ? WHERE doc_id = ?",
            (title.strip(), category.strip(), content.strip(), now, doc_id),
        )
        if cur.rowcount == 0:
            return None
    rag_engine.reload()
    return {"doc_id": doc_id, "title": title.strip(), "category": category.strip(), "content": content.strip(), "updated_at": now}


def delete_kb_doc(doc_id: str) -> bool:
    with get_conn() as conn:
        cur = conn.execute("DELETE FROM kb_docs WHERE doc_id = ?", (doc_id,))
    if cur.rowcount > 0:
        rag_engine.reload()
        return True
    return False


# ======================== 3. Trace 审计与运营看板指标 ========================

def save_audit_trace(
    session_id: str,
    masked_query: str,
    route: str,
    tools_called: List[str],
    kb_hits: List[str],
    latency_ms: int,
    pii_masked: bool,
) -> str:
    trace_id = f"TR-{datetime.now().strftime('%H%M%S')}-{uuid.uuid4().hex[:4].upper()}"
    now = datetime.now().isoformat(timespec="seconds")
    with get_conn() as conn:
        conn.execute(
            """
            INSERT INTO audit_traces (trace_id, session_id, masked_query, route, tools_called, kb_hits, latency_ms, pii_masked, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                trace_id,
                session_id,
                masked_query[:200],
                route,
                ", ".join(tools_called),
                ", ".join(kb_hits),
                latency_ms,
                1 if pii_masked else 0,
                now,
            ),
        )
    return trace_id


def list_audit_traces(limit: int = 30) -> List[Dict[str, Any]]:
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM audit_traces ORDER BY created_at DESC LIMIT ?", (limit,)).fetchall()
    return [dict(r) for r in rows]


def get_analytics_summary() -> Dict[str, Any]:
    with get_conn() as conn:
        total_sessions = conn.execute("SELECT COUNT(*) FROM sessions").fetchone()[0]
        total_traces = conn.execute("SELECT COUNT(*) FROM audit_traces").fetchone()[0]
        handoff_count = conn.execute("SELECT COUNT(*) FROM audit_traces WHERE route = 'handoff'").fetchone()[0]
        avg_latency = conn.execute("SELECT COALESCE(AVG(latency_ms), 0) FROM audit_traces").fetchone()[0]
        pending_refunds = conn.execute("SELECT COUNT(*) FROM refund_approvals WHERE status = 'pending'").fetchone()[0]
        open_tickets = conn.execute("SELECT COUNT(*) FROM human_tickets WHERE status != 'resolved'").fetchone()[0]
        kb_count = conn.execute("SELECT COUNT(*) FROM kb_docs").fetchone()[0]

        likes = conn.execute("SELECT COUNT(*) FROM messages WHERE feedback = 1").fetchone()[0]
        dislikes = conn.execute("SELECT COUNT(*) FROM messages WHERE feedback = -1").fetchone()[0]

        route_rows = conn.execute(
            "SELECT route, COUNT(*) AS cnt FROM audit_traces GROUP BY route ORDER BY cnt DESC"
        ).fetchall()

    ai_resolved_rate = round(((total_traces - handoff_count) / total_traces) * 100, 1) if total_traces else 100.0
    csat_rate = round((likes / (likes + dislikes)) * 100, 1) if (likes + dislikes) else 100.0

    return {
        "total_sessions": total_sessions,
        "total_turns": total_traces,
        "ai_resolved_rate": ai_resolved_rate,
        "handoff_count": handoff_count,
        "avg_latency_ms": int(avg_latency),
        "pending_refunds": pending_refunds,
        "open_tickets": open_tickets,
        "kb_count": kb_count,
        "csat_rate": csat_rate,
        "likes": likes,
        "dislikes": dislikes,
        "route_distribution": [dict(r) for r in route_rows],
    }


TOOLS_SCHEMA = [
    {
        "type": "function",
        "function": {
            "name": "query_order",
            "description": "根据订单号查询商品名称、金额、物流状态、收货地址、签收天数及是否已激活。",
            "parameters": {
                "type": "object",
                "properties": {"order_id": {"type": "string", "description": "订单号，例如 ORD-2026001"}},
                "required": ["order_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "update_shipping_address",
            "description": "为尚未发货（待发货）的订单修改收货地址。",
            "parameters": {
                "type": "object",
                "properties": {
                    "order_id": {"type": "string", "description": "订单号"},
                    "new_address": {"type": "string", "description": "新的完整收货地址"},
                },
                "required": ["order_id", "new_address"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "apply_refund",
            "description": "为指定订单提交退货退款申请（200 元以内自动极速退，超过 200 元自动发起人工审批单）。",
            "parameters": {
                "type": "object",
                "properties": {
                    "order_id": {"type": "string", "description": "订单号"},
                    "reason": {"type": "string", "description": "退款原因"},
                },
                "required": ["order_id"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_knowledge_base",
            "description": "检索商城官方售后、运费、物流、质保与发票政策知识库。",
            "parameters": {
                "type": "object",
                "properties": {"query": {"type": "string", "description": "检索问题"}},
                "required": ["query"],
            },
        },
    },
]
```

:::

👉 **[下一步：27. 从零实现智能客服（三）—— 组装客服大脑、SSE 流式与双端 4 大工作台 →](/capstone/27-cs-agent-and-ui.md)**
