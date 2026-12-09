---
title: 25. 从零实现智能客服（一）：蓝图、建目录与 7 张核心表
order: 25
---

# 25. 从零实现智能客服（一）：蓝图、建目录与 7 张核心表

> **本篇目标（动手从零搭骨架）**
> 1. 对标市面成熟的「AI 客服 + 工单中台」产品，看懂我们要亲手造出的 **双端 4 大工作台** 全貌。
> 2. 从建空文件夹开始，一步步写好 `config.py`、**7 张 SQLite 持久化业务表（`database.py`）** 和数据安检模型 `schemas.py`。

## 1. 先看全景蓝图：我们造的不是玩具，是双端闭环系统

市面上的真实电商智能客服，绝不只是“聊两句天”，而是包含 **买家聊天端 + 客服坐席审批后台 + 知识库在线管理 + 运营 Trace 看板** 的完整业务闭环：

<AnimDiagram
  file="smart-cs-architecture.html"
  title="企业级智能客服系统全链路架构交互图解"
  height="460"
  caption="点击交互动画，看一条买家消息如何经过隐私脱敏、RAG 检索、工具闭环、人工审批与 Trace 审计。"
/>

## 2. 第一步：从零建立项目文件夹

在你的电脑上新建一个目录 `capstone-smart-cs`（仓库中已同步放好完整参考代码，你可以边照着敲边对照），目录结构清晰到一眼就能看懂：

```text
capstone-smart-cs/
├── app/
│   ├── config.py        # 第 1 步：读取 .env 密钥与自动退款上限配置
│   ├── database.py      # 第 1 步：初始化 7 张 SQLite 业务表与演示订单
│   ├── schemas.py       # 第 1 步：Pydantic 接口数据安检模板
│   ├── memory.py        # 第 2 步：SQLite 多会话持久化与 AI 交接摘要
│   ├── rag.py           # 第 2 步：混合检索 + Rerank 精排 + 秒级热更新
│   ├── tools.py         # 第 2 步：5 大业务闭环工具 + 坐席后台 CRUD
│   ├── llm_client.py    # 第 3 步：兼容 DeepSeek / 通义千问 / Ollama 的统一客户端
│   ├── agent.py         # 第 3 步：客服大脑（脱敏 + 多模态 + 路由 + SSE 流式）
│   └── main.py          # 第 3 步：FastAPI 网站总入口（全部 API 路由）
├── data/
│   └── knowledge_base.md # 初始 5 条商城售后政策（首次启动自动导入数据库）
├── static/
│   └── index.html       # 第 3 步：纯白 4 标签双端工作台网页
├── test_api.py          # 第 4 步：10 项全链路自动化回归测试
└── requirements.txt     # 依赖清单
```

在终端里敲命令建目录并装好基础依赖：

```bash
mkdir -p capstone-smart-cs/app capstone-smart-cs/data capstone-smart-cs/static
cd capstone-smart-cs
pip install fastapi uvicorn openai pydantic python-dotenv httpx
```

## 3. 第二步：写出 `app/config.py`（全局配置开关）

先写配置模块，规定好 **200 元以内自动极速退款，超过 200 元必须人工主管审批**，并支持“不填 API Key 时自动进入零费用本地完整演示模式”：

```python
import os
from pathlib import Path

try:
    from dotenv import load_dotenv
    load_dotenv(Path(__file__).resolve().parent.parent / ".env")
except ImportError:
    pass

BASE_DIR = Path(__file__).resolve().parent.parent

class Settings:
    LLM_API_KEY: str = os.getenv("LLM_API_KEY", "").strip()
    LLM_BASE_URL: str = os.getenv("LLM_BASE_URL", "https://api.deepseek.com").strip()
    LLM_MODEL: str = os.getenv("LLM_MODEL", "deepseek-chat").strip()
    VISION_MODEL: str = os.getenv("VISION_MODEL", "qwen-vl-plus").strip()
    KB_PATH: Path = BASE_DIR / "data" / "knowledge_base.md"
    DB_PATH: Path = BASE_DIR / "data" / "smart_cs.db"
    MAX_RECENT_TURNS: int = 6
    AUTO_REFUND_LIMIT: float = 200.0  # 分级退款阈值

    @property
    def is_llm_configured(self) -> bool:
        return bool(self.LLM_API_KEY) and not self.LLM_API_KEY.startswith("sk-your-")

settings = Settings()
```

## 4. 第三步：写出 `app/database.py`（7 张 SQLite 业务表）

为什么真实项目不能只把数据存在 Python 列表里？因为程序一重启，聊天记录、改过的收货地址、主管审批的退款全丢了！用 Python 内置的 **SQLite**（零安装，数据存成单个 `data/smart_cs.db` 文件）建好这 7 张表：

| 表名 | 存什么数据？ | 对应哪个真实功能？ |
| --- | --- | --- |
| `orders` | 订单号、商品、金额、状态、**收货地址**、快递单号 | 查订单物流、待发货改址、退款状态联动 |
| `sessions` | 会话 ID、标题、更新时间 | 买家左侧多会话列表持久化 |
| `messages` | 每条聊天记录、引用来源、**点赞/点踩（`feedback`）**、耗时 | 聊天记录刷新不丢 + CSAT 满意度统计 |
| `kb_docs` | 政策编号、标题、分类、正文 | 知识库网页在线增删改查 + 热更新 |
| `human_tickets` | 工单号、**AI 自动交接摘要**、状态（待处理/处理中/已结单）、坐席备注 | 坐席工单处理台 |
| `refund_approvals` | 审批单号、订单号、金额、状态（pending/approved/rejected） | 大额退款 Human-in-the-Loop 主管审批队列 |
| `audit_traces` | Trace ID、脱敏提问、路由、调用工具、命中知识、耗时 ms | 运营监控看板与全链路 Trace 排查 |

在 `app/database.py` 中，我们同时预置了 **4 笔覆盖所有演示场景的订单**：
- `ORD-2026001`（¥599，已发货）→ 测试查物流 & 改址被安全拦截
- `ORD-2026002`（¥399，已签收 5 天未激活）→ 测试查单联合政策判断 & **大额退款人工审批**
- `ORD-2026003`（¥329，待发货）→ 测试 **买家自助修改收货地址**
- `ORD-2026004`（¥159，已签收 3 天）→ 测试 **≤ ¥200 自动极速退款**

## 5. 第四步：写出 `app/schemas.py`（接口数据安检模板）

用第 04 篇学过的 Pydantic 定义前后端通信格式，重点把关三件事：
- 买家发送消息 `ChatRequest` 允许附带可选的 `image_base64`（用于传商品破损图或发票）；
- 坐席更新工单 `TicketUpdateRequest` 用正则严格限定状态只能是 `open` / `in_progress` / `resolved`；
- 主管审批退款 `RefundDecisionRequest` 严格限定只能是 `approved`（同意）或 `rejected`（驳回）。

## 6. 本步验收：1 行命令检查数据库有没有建好

在 `capstone-smart-cs` 目录下运行下面命令，只要看到输出 `7` 张表和 `4` 笔预置订单，说明地基已经稳稳打好！

```bash
python3 -c "from app.database import get_conn; c=get_conn(); print('数据表数量:', len(c.execute(\"SELECT name FROM sqlite_master WHERE type='table'\").fetchall())); print('演示订单数:', c.execute('SELECT COUNT(*) FROM orders').fetchone()[0])"
```

## 完整源码对照（可直接复制到你新建的对应文件）

::: details 📋 展开完整可复制代码：app/database.py（7 张核心业务表完整可复制代码）

```python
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
```

:::

::: details 📋 展开完整可复制代码：app/schemas.py（Pydantic 接口模型完整可复制代码）

```python
"""接口请求与响应数据模型（Pydantic 数据安检员）"""
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class ChatRequest(BaseModel):
    session_id: str = Field(default="demo-user", min_length=1, max_length=64)
    message: str = Field(..., min_length=1, max_length=2000)
    image_base64: Optional[str] = Field(default=None, description="可选：买家上传的商品破损图或发票 Base64")
    image_name: Optional[str] = Field(default=None, description="可选：图片文件名")


class SourceItem(BaseModel):
    doc_id: str = ""
    title: str
    category: str = ""
    score: float


class TraceInfo(BaseModel):
    trace_id: str = ""
    mode: str
    route: str
    pii_masked: bool
    tools_called: List[str] = Field(default_factory=list)
    latency_ms: int = 0


class ChatResponse(BaseModel):
    session_id: str
    message_id: int = 0
    reply: str
    handoff_to_human: bool = False
    ticket_id: Optional[str] = None
    approval_id: Optional[str] = None
    sources: List[SourceItem] = Field(default_factory=list)
    trace: TraceInfo


class FeedbackRequest(BaseModel):
    feedback: int = Field(..., description="1 表示满意点赞，-1 表示不满意点踩")


class KBDocCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=120)
    category: str = Field(default="售后政策", min_length=1, max_length=40)
    content: str = Field(..., min_length=5, max_length=5000)


class TicketUpdateRequest(BaseModel):
    status: str = Field(..., pattern="^(open|in_progress|resolved)$")
    agent_note: str = Field(default="", max_length=1000)


class RefundDecisionRequest(BaseModel):
    decision: str = Field(..., pattern="^(approved|rejected)$")
    reviewer_note: str = Field(default="", max_length=500)


class GenericResponse(BaseModel):
    status: str
    data: Optional[Dict[str, Any]] = None
```

:::

👉 **[下一步：26. 从零实现智能客服（二）—— 热更新 RAG 与 5 大业务闭环工具 →](/capstone/26-cs-code-walkthrough.md)**
