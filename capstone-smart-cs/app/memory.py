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
