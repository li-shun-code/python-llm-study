"""
案例 11：Text2SQL —— 用大白话查数据库（带只读安全护栏，零 Key 可直接运行）
运行方式：python examples/11_text2sql_demo.py
"""
import os
import re
import sqlite3

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass


def init_demo_db() -> sqlite3.Connection:
    """在内存里创建一个迷你的商城订单数据库，方便直接体验"""
    conn = sqlite3.connect(":memory:")
    cur = conn.cursor()
    cur.execute(
        """
        CREATE TABLE orders (
            order_id TEXT PRIMARY KEY,
            region TEXT,
            product TEXT,
            amount REAL,
            status TEXT
        )
        """
    )
    rows = [
        ("ORD-001", "华东", "降噪耳机 Pro", 1299.0, "已签收"),
        ("ORD-002", "华南", "机械键盘 K8", 499.0, "已签收"),
        ("ORD-003", "华东", "便携充电宝", 159.0, "已退货"),
        ("ORD-004", "华东", "降噪耳机 Pro", 1299.0, "已签收"),
        ("ORD-005", "华北", "蓝牙音箱 Mini", 299.0, "运输中"),
    ]
    cur.executemany("INSERT INTO orders VALUES (?, ?, ?, ?, ?)", rows)
    conn.commit()
    return conn


def is_safe_select_sql(sql: str) -> bool:
    """
    安全护栏（非常重要！）：
    只允许 SELECT 查询，严禁模型生成 DROP / DELETE / UPDATE / INSERT 等删改语句。
    """
    cleaned = sql.strip().upper()
    if not cleaned.startswith("SELECT"):
        return False
    forbidden = ("DROP ", "DELETE ", "UPDATE ", "INSERT ", "ALTER ", ";--")
    return not any(word in cleaned for word in forbidden)


def nl_to_sql(question: str) -> str:
    """把自然语言问题转成 SQL（配置了 API Key 用大模型，未配置则用内置演示映射）"""
    api_key = os.getenv("OPENAI_API_KEY", "")
    if not api_key:
        if "华东" in question and "总金额" in question:
            return "SELECT SUM(amount) AS total_amount FROM orders WHERE region = '华东' AND status = '已签收'"
        return "SELECT product, COUNT(*) AS cnt, SUM(amount) AS total FROM orders GROUP BY product ORDER BY total DESC"

    schema_prompt = """你是 SQLite 专家。数据库只有一张表：
orders(order_id TEXT, region TEXT, product TEXT, amount REAL, status TEXT)
其中 status 取值为：'已签收'、'已退货'、'运输中'；region 取值为：'华东'、'华南'、'华北'。
请只输出一条合法的 SELECT SQL 语句，不要输出任何解释或 Markdown 标记。"""

    from openai import OpenAI

    client = OpenAI(
        api_key=api_key,
        base_url=os.getenv("OPENAI_BASE_URL", "https://api.deepseek.com"),
    )
    resp = client.chat.completions.create(
        model=os.getenv("LLM_MODEL", "deepseek-chat"),
        temperature=0.0,
        messages=[
            {"role": "system", "content": schema_prompt},
            {"role": "user", "content": question},
        ],
    )
    raw = resp.choices[0].message.content.strip()
    return re.sub(r"^```sql\s*|\s*```$", "", raw, flags=re.IGNORECASE).strip()


if __name__ == "__main__":
    conn = init_demo_db()
    q = "帮我查一下华东区已经签收的订单总金额是多少？"
    print("用户提问：", q)

    sql = nl_to_sql(q)
    print("AI 生成的 SQL：", sql)

    if not is_safe_select_sql(sql):
        raise ValueError("拦截到非只读 SQL，拒绝执行！")

    result = conn.execute(sql).fetchall()
    print("数据库查询结果：", result)
    print(f"最终人话汇总：华东区已签收订单的总金额为 ¥{result[0][0]:.2f} 元。")
