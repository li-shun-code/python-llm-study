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
