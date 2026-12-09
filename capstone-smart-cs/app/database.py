"""SQLite 持久化数据库层：统一管理订单、会话、消息、知识库、工单、退款审批与 Trace 审计表"""
import sqlite3
from datetime import datetime
from pathlib import Path
from app.config import settings


def get_conn() -> sqlite3.Connection:
    settings.DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(settings.DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def _seed_kb_from_markdown(conn: sqlite3.Connection) -> None:
    """首次启动时，自动把 data/knowledge_base.md 导入到 kb_docs 表中"""
    count = conn.execute("SELECT COUNT(*) FROM kb_docs").fetchone()[0]
    if count > 0 or not Path(settings.KB_PATH).exists():
        return

    raw = Path(settings.KB_PATH).read_text(encoding="utf-8")
    now = datetime.now().isoformat(timespec="seconds")
    idx = 1
    for block in raw.split("\n## "):
        block = block.strip()
        if not block or block.startswith("# "):
            continue
        lines = block.splitlines()
        title = lines[0].strip()
        content = "\n".join(lines[1:]).strip()
        if not content:
            continue
        category = "售后政策"
        if "发货" in title or "物流" in title:
            category = "物流时效"
        elif "发票" in title:
            category = "财务开票"
        elif "质保" in title or "维修" in title:
            category = "质保维修"
        conn.execute(
            "INSERT INTO kb_docs (doc_id, title, category, content, updated_at) VALUES (?, ?, ?, ?, ?)",
            (f"KB-{idx:03d}", title, category, content, now),
        )
        idx += 1


def init_db() -> None:
    """初始化企业级智能客服所需的 7 张核心业务表并写入幂等演示数据"""
    with get_conn() as conn:
        # 1. 订单表（含收货地址与退款状态，支持查单、改址、退款闭环）
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS orders (
                order_id TEXT PRIMARY KEY,
                product TEXT NOT NULL,
                category TEXT NOT NULL,
                amount REAL NOT NULL,
                status TEXT NOT NULL,
                shipping_address TEXT NOT NULL DEFAULT '上海市浦东新区张江高科园区 88 号',
                carrier TEXT,
                tracking_no TEXT,
                days_since_signed INTEGER DEFAULT 0,
                activated INTEGER DEFAULT 0
            )
            """
        )
        # 兼容旧库：若旧 orders 表缺少 shipping_address 列则自动补齐
        cols = [r["name"] for r in conn.execute("PRAGMA table_info(orders)").fetchall()]
        if "shipping_address" not in cols:
            conn.execute(
                "ALTER TABLE orders ADD COLUMN shipping_address TEXT NOT NULL DEFAULT '上海市浦东新区张江高科园区 88 号'"
            )

        # 2. 会话表（支持多会话持久化切换）
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS sessions (
                session_id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )

        # 3. 聊天消息表（持久化每条对话、引用来源与点赞/点踩满意度）
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_id TEXT NOT NULL,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                image_name TEXT,
                route TEXT,
                sources_json TEXT,
                feedback INTEGER DEFAULT 0,
                latency_ms INTEGER DEFAULT 0,
                created_at TEXT NOT NULL
            )
            """
        )

        # 4. 在线知识库表（支持网页增删改查 + 热更新）
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS kb_docs (
                doc_id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                category TEXT NOT NULL,
                content TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )

        # 5. 人工坐席工单表（带 AI 自动交接摘要与状态流转）
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS human_tickets (
                ticket_id TEXT PRIMARY KEY,
                session_id TEXT NOT NULL,
                reason TEXT NOT NULL,
                sentiment TEXT NOT NULL,
                user_message TEXT NOT NULL,
                ai_summary TEXT DEFAULT '',
                status TEXT DEFAULT 'open',
                agent_note TEXT DEFAULT '',
                created_at TEXT NOT NULL,
                updated_at TEXT DEFAULT ''
            )
            """
        )
        t_cols = [r["name"] for r in conn.execute("PRAGMA table_info(human_tickets)").fetchall()]
        if "ai_summary" not in t_cols:
            conn.execute("ALTER TABLE human_tickets ADD COLUMN ai_summary TEXT DEFAULT ''")
        if "status" not in t_cols:
            conn.execute("ALTER TABLE human_tickets ADD COLUMN status TEXT DEFAULT 'open'")
        if "agent_note" not in t_cols:
            conn.execute("ALTER TABLE human_tickets ADD COLUMN agent_note TEXT DEFAULT ''")
        if "updated_at" not in t_cols:
            conn.execute("ALTER TABLE human_tickets ADD COLUMN updated_at TEXT DEFAULT ''")

        # 6. 大额退款人工审批表（Human-in-the-Loop）
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS refund_approvals (
                approval_id TEXT PRIMARY KEY,
                order_id TEXT NOT NULL,
                session_id TEXT NOT NULL,
                amount REAL NOT NULL,
                reason TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending',
                reviewer_note TEXT DEFAULT '',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )

        # 7. 全链路 Trace 审计表（可观测性与隐私脱敏记录）
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS audit_traces (
                trace_id TEXT PRIMARY KEY,
                session_id TEXT NOT NULL,
                masked_query TEXT NOT NULL,
                route TEXT NOT NULL,
                tools_called TEXT DEFAULT '',
                kb_hits TEXT DEFAULT '',
                latency_ms INTEGER DEFAULT 0,
                pii_masked INTEGER DEFAULT 0,
                created_at TEXT NOT NULL
            )
            """
        )

        # 写入 4 笔覆盖所有演示场景的示例订单（幂等）
        sample_orders = [
            ("ORD-2026001", "主动降噪无线耳机 Pro", "数码耳机", 599.0, "已发货（到达深圳转运中心）", "上海市浦东新区张江路 88 号", "顺丰速运", "SF10293847", 0, 0),
            ("ORD-2026002", "入耳式降噪耳机 Air", "数码耳机", 399.0, "已签收", "北京市朝阳区望京 SOHO T1", "京东物流", "JD88492011", 5, 0),
            ("ORD-2026003", "机械键盘 87 键", "数码配件", 329.0, "待发货（仓库打包中）", "广州市天河区体育西路 101 号", None, None, 0, 0),
            ("ORD-2026004", "便携磁吸充电宝 10000mAh", "数码配件", 159.0, "已签收", "深圳市南山区科技园 18 号", "顺丰速运", "SF99887766", 3, 0),
        ]
        conn.executemany(
            """
            INSERT OR IGNORE INTO orders
            (order_id, product, category, amount, status, shipping_address, carrier, tracking_no, days_since_signed, activated)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            sample_orders,
        )

        _seed_kb_from_markdown(conn)


init_db()
