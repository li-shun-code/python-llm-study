---
title: 15. Text2SQL：用大白话直接查表格和数据库
order: 15
---

# 15. Text2SQL：用大白话直接查表格和数据库

业务同事最常问的问题往往不是“退货流程怎么写”，而是“上个月华东区客单价最高的前 5 个品类，同比涨了多少？”。这类问题涉及精确聚合、排序、跨表关联与实时数据，纯向量检索（RAG）几乎必然胡算一通。**Text2SQL（也称 NL2SQL）** 的核心思路很直接：让大模型把自然语言翻译成可执行 SQL，把计算交给数据库引擎，再由模型把查询结果翻译成易懂的业务结论。

## 一、RAG vs Text2SQL：边界划分与协同架构

在企业级 AI 应用中，RAG 与 Text2SQL 不是二选一，而是互补关系：

| 维度 | RAG（检索增强生成） | Text2SQL（自然语言查库） | 混合协同（Agent Router） |
| :--- | :--- | :--- | :--- |
| **擅长数据类型** | 非结构化文档（PDF、制度、FAQ） | 结构化表（MySQL、PostgreSQL、Excel） | 跨库 + 文档联合分析 |
| **典型提问** | “年假怎么折算？”“报销标准是什么？” | “Q3 华南区净销售额 Top 5 客户是谁？” | “查出 Q3 销量下滑的品类，并结合复盘文档总结原因” |
| **核心瓶颈** | 切分粒度、召回率与重排 | Schema 歧义、业务口径与 SQL 安全 | 意图路由准确率与多步编排 |
| **幻觉风险点** | 数学统计与跨页汇总极易出错 | 字段拼错、漏掉软删除或权限条件 | 多源口径不一致 |

生产系统通常在入口放置一个轻量**意图路由器（Router）**，将问题分发至对应通道，必要时先查库拿数据，再查文档补背景：

```mermaid
flowchart LR
    U["用户自然语言提问"] --> R["意图路由器 (Router)"]
    R -->|"文档/制度类"| RAG["RAG 向量检索"]
    R -->|"统计/明细类"| SL["Schema Linking + Few-Shot 召回"]
    SL --> GEN["LLM 生成 SQL"]
    GEN --> AST["SQLGlot AST 校验 + LIMIT 注入"]
    AST --> DB["只读数据库执行 (含租户隔离)"]
    DB -->|"报错/空结果 (最多重试 2 次)"| GEN
    DB -->|"脱敏结果集"| ANS["LLM 生成自然语言洞察"]
    RAG --> ANS
```

## 二、企业级 Text2SQL 准确率翻倍的 4 大核心技术

把整库 DDL 直接塞进 Prompt 让模型写 SQL，在学术评测集上能跑到 80%，但放到真实企业库里准确率往往暴跌到 20% 左右。想达到生产可用水平，必须补齐以下四块工程拼图。

### 1. 高质量 Schema 语义层（Semantic Layer）

企业数据库的字段名经常充斥 `t_ord_01`、`sts`、`amt_cny` 这类缩写，模型根本猜不到含义。**不要只丢裸 DDL**，务必在上下文中补充三类语义信息：字段中文注释、枚举值采样（`SELECT DISTINCT`）、以及统一的业务指标口径定义。

```sql
-- 1. 带中文注释与外键关系的精简 DDL
CREATE TABLE orders (
    order_id VARCHAR(32) PRIMARY KEY, -- 订单唯一编号
    tenant_id VARCHAR(16),            -- 租户ID（多租户隔离必填）
    region VARCHAR(16),               -- 大区，枚举值: '华东', '华北', '华南', '西南'
    status VARCHAR(16),               -- 订单状态，枚举值: 'PAID', 'REFUNDED', 'CANCELLED'
    pay_amount DECIMAL(12, 2),        -- 实付金额（人民币元）
    is_deleted TINYINT DEFAULT 0,     -- 软删除标记：0=有效，1=已删除
    created_at DATETIME               -- 下单时间
);

-- 2. 业务指标口径字典（直接写入 System Prompt，杜绝口径漂移）
-- [GMV] = SUM(pay_amount) WHERE is_deleted = 0 AND status IN ('PAID', 'REFUNDED')
-- [净销售额] = SUM(pay_amount) WHERE is_deleted = 0 AND status = 'PAID'
```

::: tip 枚举值采样为什么立竿见影？
用户问“华东区已退款订单”，数据库里存的可能是 `region = '华东'` 而非 `'华东区'`，状态可能是 `'REFUNDED'` 而非 `'已退款'`。提前对低基数枚举列跑一次 `SELECT DISTINCT col FROM tbl LIMIT 10` 拼进 Schema 描述，能直接消除一半以上的“查出空结果”问题。
:::

### 2. Schema Linking（动态表/列裁剪）

真实企业数仓动辄 100+ 张表、上千个字段。全量塞进 Prompt 不仅烧 Token，更会让模型注意力分散、频繁写错 `JOIN` 键。**Schema Linking** 的标准做法是：
1. 离线为每张表生成“表级摘要卡片”（表名 + 业务用途 + 核心字段 + 常用关联表），写入向量库；
2. 用户提问时，先检索出最相关的 **Top 3~5 张表**（并自动补全其外键关联表）；
3. 仅把裁剪后的精简 Schema 喂给 LLM 生成 SQL。

### 3. Few-Shot 历史正确 SQL 知识库

企业报表查询有极强的复用性。把数据分析师审核通过的“高频问题 + 标准 SQL”沉淀成 **Golden SQL 知识库** 并做向量索引。每次提问时，动态召回最相似的 **2~3 条历史 SQL** 作为 Few-Shot 示例放进 Prompt。这比空洞地写十条规则更能稳定模型的方言习惯（如 MySQL 的 `DATE_FORMAT` vs PostgreSQL 的 `DATE_TRUNC`）和复杂嵌套逻辑。

### 4. Execution-Guided Self-Healing（执行反馈自愈循环）

即便准备充分，模型首次生成的 SQL 仍可能遇到列名拼写偏差、分组遗漏或日期格式报错。把数据库返回的报错信息（或异常空结果提示）回传给模型，限定**最多自愈修正 2 次**，可将端到端执行成功率再拉高 15%~25%：

```python
import sqlite3
from typing import Callable

def text2sql_with_self_healing(
    question: str,
    schema_context: str,
    llm_generate_sql: Callable[[str], str],
    conn: sqlite3.Connection,
    validate_sql: Callable[[str], str],
    max_retries: int = 2,
) -> dict:
    """带 AST 安全校验与执行反馈自愈的 Text2SQL 闭环"""
    error_feedback = ""

    for attempt in range(max_retries + 1):
        prompt = (
            f"请根据以下表结构与口径，生成一条只读 SQLite 查询语句（仅输出 SQL，不要解释）：\n"
            f"{schema_context}\n\n用户问题：{question}"
        )
        if error_feedback:
            prompt += f"\n\n上一次生成的 SQL 执行失败，请根据报错精准修正：\n{error_feedback}"

        raw_sql = llm_generate_sql(prompt)
        try:
            # 1. 执行前必须过 AST 安全校验与 LIMIT 注入
            safe_sql = validate_sql(raw_sql)
            # 2. 在只读连接上执行
            cursor = conn.execute(safe_sql)
            columns = [desc[0] for desc in cursor.description]
            rows = cursor.fetchall()

            # 3. 若返回空结果且仍有重试次数，提示模型检查枚举值或过滤条件
            if not rows and attempt < max_retries:
                error_feedback = (
                    f"SQL: {safe_sql}\n现象: 查询结果为空。"
                    "请检查 WHERE 枚举值大小写、日期区间或软删除条件是否过严。"
                )
                continue

            return {"sql": safe_sql, "columns": columns, "rows": rows, "attempts": attempt + 1}

        except Exception as exc:
            error_feedback = f"SQL: {raw_sql}\n错误详情: {exc}"

    raise RuntimeError(f"经过 {max_retries + 1} 次尝试仍未生成有效 SQL，最后错误：{error_feedback}")
```

## 三、生产级四层安全防线（绝不只靠正则！）

让大模型生成的 SQL 直连数据库，是整个 AI 应用架构中风险最高的环节之一。**千万不要只用 `if "DROP" in sql.upper()` 这种正则黑名单**——攻击者用注释绕过（`DR/**/OP`）、多语句分号注入（`SELECT 1; DELETE FROM users;`）或子查询就能轻松击穿。生产环境必须落实四层纵深防御：

### 1. SQLGlot AST 静态安全校验 + 自动注入 `LIMIT`

用无依赖 SQL 解析器 `sqlglot`（`pip install sqlglot`）把 SQL 解析为抽象语法树（AST），从语法结构层锁死只读边界：

```python
import sqlglot
from sqlglot import exp

# 明确禁止出现在 AST 任意层级的写/元数据/命令节点
FORBIDDEN_NODES = (
    exp.Insert, exp.Update, exp.Delete, exp.Drop, exp.Alter,
    exp.Create, exp.Command, exp.TruncateTable, exp.Merge,
)

def validate_and_guard_sql(raw_sql: str, dialect: str = "sqlite", max_rows: int = 100) -> str:
    """AST 级只读校验：单语句 + 仅允许 Select 根节点 + 强制注入 LIMIT"""
    cleaned = raw_sql.strip().strip("`").removeprefix("sql").strip()
    statements = [s for s in sqlglot.parse(cleaned, read=dialect) if s is not None]

    # 防线 A：严格限制单条语句，彻底封堵分号多语句注入
    if len(statements) != 1:
        raise ValueError(f"安全拦截：仅允许单条 SQL，检测到 {len(statements)} 条语句")

    ast = statements[0]

    # 防线 B：根节点必须是 SELECT（兼容 WITH CTE 包裹的 Select）
    if not isinstance(ast, exp.Select):
        raise ValueError(f"安全拦截：仅允许 SELECT 查询，拒绝 {type(ast).__name__}")

    # 防线 C：遍历整棵语法树，禁止任何嵌套写操作或未知命令节点
    for node_type in FORBIDDEN_NODES:
        if next(ast.find_all(node_type), None) is not None:
            raise ValueError(f"安全拦截：检测到禁止的语法节点 {node_type.__name__}")

    # 防线 D：若原 SQL 未写 LIMIT，自动注入 LIMIT 100 防止拖库与 OOM
    if ast.args.get("limit") is None:
        ast = ast.limit(max_rows)

    return ast.sql(dialect=dialect)
```

### 2. 数据库层只读账号 + 行级权限（Tenant ID 过滤）

应用层校验再严，数据库本身也必须做到**最小权限原则**：
- **独立只读账号**：只授予 `SELECT` 权限，且仅开放业务分析视图（View），不直接暴露底层敏感表。
- **行级隔离（Row-Level Security）**：多租户 SaaS 中绝不能指望 LLM 记得拼 `WHERE tenant_id = ?`。正确做法是在 PostgreSQL 启用原生 RLS 策略，或在连接池/AST 改写层强制给每个查询表追加当前登录用户的 `tenant_id` 条件，从根源杜绝越权查别人数据。

### 3. 查询超时熔断与资源限流

大表无索引 `JOIN` 很容易把生产库 CPU 打满。必须在数据库连接层强制设置**超时熔断**：
- PostgreSQL：`SET statement_timeout = '5000ms';`
- MySQL：`SET SESSION max_execution_time = 5000;`
- 尽量将 Text2SQL 流量路由到**只读从库（Read Replica）**或分析型数仓（ClickHouse / Doris），绝不直连核心交易主库。

### 4. 结果脱敏后再交给大模型总结

在把查询返回的 `rows` 喂给 LLM 生成“人话回答”前，先在 Python 层按列名或正则做**PII 脱敏**（如手机号 `138****5678`、身份证号仅留前 3 后 4 位、邮箱掩码），防止用户敏感隐私随着 Prompt 发送到外部大模型 API。

## 四、动手运行：交互演练与完整 Demo

先在下方在线运行器体验 Text2SQL 的核心解析与执行流程：

<PythonRunner preset="ch15-text2sql" />

完整本地工程脚本已内置在项目目录 `examples/11_text2sql_demo.py` 中，包含 SQLite 模拟库构建、Schema 注入、SQL 生成与执行完整链路，在终端运行即可体验：

```bash
python examples/11_text2sql_demo.py
```

## 五、分层课后练习

### 基础题：强化 SQLGlot 白名单表校验

在上面的 `validate_and_guard_sql` 函数中增加一个参数 `allowed_tables: set[str]`，利用 `ast.find_all(exp.Table)` 提取 SQL 中引用的所有表名：只要出现不在 `allowed_tables` 白名单内的表（例如试图偷查 `sys_users` 或 `sqlite_master`），立即抛出 `ValueError` 拦截。

### 进阶题：设计“净销售额”口径防漂移与脱敏管道

1. 业务表 `orders` 包含 `customer_phone`（手机号）、`status`（`PAID` / `REFUNDED`）、`is_deleted`（0/1）。请写一个 Python 脱敏函数 `mask_query_rows(columns, rows)`，自动识别列名包含 `phone` 或 `mobile` 的列，将 11 位手机号脱敏为 `138****5678` 后再返回给 LLM。
2. 思考：如果用户问“上个月净销售额是多少？”，为了确保模型 100% 不漏掉 `is_deleted = 0` 和 `status = 'PAID'`，除了写进 Prompt，在数据库层还有哪种更稳妥的工程方案？

::: details 参考答案

#### 基础题参考代码

```python
import sqlglot
from sqlglot import exp

def check_table_whitelist(sql: str, allowed_tables: set[str], dialect: str = "sqlite") -> None:
    ast = sqlglot.parse_one(sql, read=dialect)
    referenced = {tbl.name.lower() for tbl in ast.find_all(exp.Table) if tbl.name}
    illegal = referenced - {t.lower() for t in allowed_tables}
    if illegal:
        raise ValueError(f"安全拦截：禁止访问未授权表 {sorted(illegal)}")

# 测试：放行 orders，拦截 sqlite_master
check_table_whitelist("SELECT * FROM orders LIMIT 10", {"orders", "products"})
# check_table_whitelist("SELECT name FROM sqlite_master", {"orders"}) -> 抛出 ValueError
```

#### 进阶题参考答案

```python
import re

def mask_query_rows(columns: list[str], rows: list[tuple]) -> list[dict]:
    """对结果集中的敏感手机号列执行脱敏后再交给 LLM 总结"""
    phone_pattern = re.compile(r"(1[3-9]\d)\d{4}(\d{4})")
    masked_records = []
    for row in rows:
        record = {}
        for col, val in zip(columns, row):
            if val is not None and any(k in col.lower() for k in ("phone", "mobile")):
                record[col] = phone_pattern.sub(r"\1****\2", str(val))
            else:
                record[col] = val
        masked_records.append(record)
    return masked_records
```

**口径防漂移工程方案**：在数据库层直接创建业务宽表视图（如 `CREATE VIEW v_valid_orders AS SELECT ... FROM orders WHERE is_deleted = 0;`），只把视图暴露给 Text2SQL 的只读账号。这样无论模型怎么写 `WHERE`，都不会误算软删除数据，把易错的隐性条件彻底下沉到数据库层固化。

:::
