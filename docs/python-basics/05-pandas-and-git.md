---
title: 05. Pandas 表格处理与 Git 协作基础
order: 5
---

# 05. Pandas 表格处理与 Git 协作基础

写完前四章，你已经能用 Python 脚本调通 API、读写 JSON 了。但在真实的 AI 应用工程中，代码往往只占 30% 的工作量，另外 70% 的时间都花在两件事上：**把脏乱的业务数据洗成模型爱吃的格式**，以及**在多人协作时守住代码与密钥底线**。

这一章是第一阶段的收官硬核课，我们把 **Pandas 2.x 数据工程** 与 **Git 团队协作** 放在真实大模型研发场景中一次讲透。

## 一、Pandas 在大模型工程中的四大真实战场

| 真实战场 | 典型原始数据 | Pandas 承担的核心任务 | 最终产出物 |
| :--- | :--- | :--- | :--- |
| **1. FAQ 知识库清洗** | 运营给的多 Sheet Excel、客服导出 CSV | 去重、去空行、正则脱敏手机号/订单号、合并标题与正文 | 干净的入库切片表（CSV/JSON） |
| **2. RAG 评测集构建** | 人工标注的 Golden Dataset 表格 | 抽样分层、过滤低质量样本、对比 `ground_truth` 与模型输出 | 标准化评测输入表 |
| **3. API 日志与 Token 成本分析** | 嵌套 JSON 格式的调用日志 | `json_normalize` 展平字段、`groupby` 统计各模型耗时与费用 | 成本监控与 P95 延迟报表 |
| **4. 微调数据（SFT）导出** | 多轮对话表、业务问答对 | 估算每条样本 Token 数、截断超长文本、拼装 `messages` 结构 | OpenAI / LLaMA-Factory 兼容 JSONL |

一句话总结：**垃圾进，垃圾出（Garbage In, Garbage Out）**。Prompt 写得再花哨，如果喂给 RAG 的知识库里全是重复条目、乱码和 HTML 脏标签，检索准确率一样崩盘。

## 二、Pandas 2.x 核心操作精讲

开始前，确保环境中已安装 Pandas 与 Excel 读写引擎：

```bash
pip install "pandas>=2.2" openpyxl
```

### 1. 两个核心数据结构：`Series` 与 `DataFrame`

- **`Series`**：带索引标签的一维数组，相当于 Excel 中的**某一列**。
- **`DataFrame`**：由多个共享同一行索引的 `Series` 拼成的二维表格，相当于 Excel 中的**一张工作表**。

```python
import pandas as pd

records = [
    {"model": "gpt-4o-mini", "prompt_tokens": 320, "completion_tokens": 110, "latency_ms": 620},
    {"model": "deepseek-chat", "prompt_tokens": 450, "completion_tokens": 230, "latency_ms": 890},
    {"model": "gpt-4o-mini", "prompt_tokens": 180, "completion_tokens": 95, "latency_ms": 510},
]
df = pd.DataFrame(records)
print(df.shape, "\n", df.dtypes)
```

### 2. 读取与导出：CSV / Excel / JSON / JSONL（中文乱码避坑）

```python
import pandas as pd

# 读取 CSV（显式指定 dtype 防止订单号前导零丢失）
df_csv = pd.read_csv("faq_raw.csv", encoding="utf-8", dtype={"ticket_id": str})

# 读取 Excel（sheet_name=None 可一次读出所有 Sheet 的字典）
df_xlsx = pd.read_excel("tickets.xlsx", sheet_name="2026Q4")

# 读取 JSONL（大模型评测/微调的事实标准格式）
df_jsonl = pd.read_json("eval_set.jsonl", lines=True)

# 导出 CSV 给运营同事用 Excel 直接双击打开：必须用 utf-8-sig（带 BOM 头），否则中文乱码！
df_csv.to_csv("faq_clean.csv", index=False, encoding="utf-8-sig")

# 导出 JSONL 给 RAG / 微调管道：orient="records" + lines=True + force_ascii=False
df_jsonl.to_json("train_sft.jsonl", orient="records", lines=True, force_ascii=False)
```

### 3. 精准筛选：`loc` vs `iloc`、布尔掩码与 `.query()`

| 方式 | 依据 | 切片区间规则 | 适用场景 |
| :--- | :--- | :--- | :--- |
| **`df.loc[行标签, 列名]`** | 索引名、列名、布尔掩码 | **闭区间**（包含终点） | 90% 的业务筛选与精准赋值 |
| **`df.iloc[行位置, 列位置]`** | 整数下标（从 `0` 开始） | **左闭右开**（同 Python 列表） | 取前 N 行、按列位置切片 |
| **`df.query("表达式")`** | 类 SQL 字符串表达式 | 返回新 DataFrame | 多条件组合筛选，可读性极高 |

```python
# 1. 布尔掩码组合筛选（Pandas 里用 & | ~，每个条件必须加括号）
mask = (df["model"] == "gpt-4o-mini") & (df["latency_ms"] < 600)
fast_calls = df.loc[mask, ["model", "prompt_tokens", "latency_ms"]]

# 2. 用 .query() 写多条件，支持用 @ 引用外部 Python 变量
threshold = 600
fast_calls_v2 = df.query("model == 'gpt-4o-mini' and latency_ms < @threshold")
```

### 4. 彻底避开 `SettingWithCopyWarning`

```python
# ❌ 反面教材：链式索引赋值！修改可能静默失效并在 Pandas 3.0 报错
df[df["latency_ms"] > 800]["is_slow"] = True

# ✅ 正确姿势 1：原地修改原表，必须用单一 .loc[行条件, 列名] = 值
df.loc[df["latency_ms"] > 800, "is_slow"] = True

# ✅ 正确姿势 2：基于子集做后续清洗加工时，显式 .copy() 切断引用关系
sub = df.loc[df["model"] == "gpt-4o-mini"].copy()
sub["cost_usd"] = sub["prompt_tokens"] * 0.00000015
```

### 5. 数据清洗五板斧 + 分组聚合 + `json_normalize` 展平日志

在 Pandas 中优先使用 C 底层**向量化操作**，拒绝 `df.iterrows()` 慢循环：

```python
# 分组命名聚合：按模型统计调用次数、总 Token、平均延迟、P95 延迟
report = (
    df.groupby("model", as_index=False)
    .agg(
        call_count=("prompt_tokens", "count"),
        total_prompt_tokens=("prompt_tokens", "sum"),
        avg_latency_ms=("latency_ms", "mean"),
        p95_latency_ms=("latency_ms", lambda s: s.quantile(0.95)),
    )
    .sort_values("call_count", ascending=False)
)

# 展平嵌套 API 日志（sep="_" 避免列名含点号，方便后续 .query()）
api_logs = [
    {
        "request_id": "req_101",
        "model": "gpt-4o-mini",
        "usage": {"prompt_tokens": 310, "completion_tokens": 120, "total_tokens": 430},
        "meta": {"user_id": "u_88", "scene": "rag_qa"},
    }
]
flat_logs = pd.json_normalize(api_logs, sep="_")
print(flat_logs[["request_id", "model", "usage_total_tokens", "meta_scene"]])
```

## 三、综合实战：电商客服工单清洗 → 统计报表 → 导出 RAG/微调 JSONL

```python
"""
实战脚本：电商客服工单数据工程流水线
功能：脏数据清洗脱敏 -> 品类高频与耗时统计 -> 导出 RAG CSV & SFT/Eval JSONL
"""
import json
from pathlib import Path
import pandas as pd

raw_tickets = pd.DataFrame([
    {
        "ticket_id": "T1001", "category": " 退换货 ", "response_sec": "45",
        "user_query": "我买的耳机左耳没声音，手机号13987654321，怎么换货？",
        "agent_reply": "<p>您好，请拍一段故障视频，在订单页申请【质量问题换货】，运费由平台承担。</p>",
        "resolved": True,
    },
    {
        "ticket_id": "T1002", "category": "退换货", "response_sec": "45",
        "user_query": "我买的耳机左耳没声音，手机号13987654321，怎么换货？",
        "agent_reply": "<p>您好，请拍一段故障视频，在订单页申请【质量问题换货】，运费由平台承担。</p>",
        "resolved": True,
    },
    {
        "ticket_id": "T1003", "category": "物流配送", "response_sec": "120",
        "user_query": "快递显示已签收但我没收到，联系邮箱 test@example.com  \n ",
        "agent_reply": "非常抱歉！已为您登记物流核查，2小时内由快递网点回电确认签收底单。",
        "resolved": True,
    },
    {
        "ticket_id": "T1004", "category": "物流配送", "response_sec": "N/A",
        "user_query": "偏远地区发什么快递？",
        "agent_reply": "新疆、西藏默认发顺丰陆运或邮政EMS，时效约4-6天。",
        "resolved": True,
    },
    {
        "ticket_id": "T1005", "category": None, "response_sec": "300",
        "user_query": "在吗？",
        "agent_reply": "您好请问有什么可以帮您？",
        "resolved": False,
    },
    {
        "ticket_id": "T1006", "category": "发票税务", "response_sec": "35",
        "user_query": "确认收货后怎么补开电子专票？",
        "agent_reply": "在【我的订单-申请开票】选择增值税电子专用发票，填写企业税号后24小时内发送至邮箱。",
        "resolved": True,
    },
])


def clean_tickets(df: pd.DataFrame) -> pd.DataFrame:
    out = df.loc[df["resolved"] == True].dropna(subset=["user_query", "agent_reply"]).copy()
    out["category"] = out["category"].fillna("其他").str.strip()

    for col in ["user_query", "agent_reply"]:
        out[col] = (
            out[col]
            .str.replace(r"<[^>]+>", "", regex=True)
            .str.replace(r"1[3-9]\d{9}", "[PHONE]", regex=True)
            .str.replace(r"[\w.+-]+@[\w-]+\.[\w.-]+", "[EMAIL]", regex=True)
            .str.replace(r"\s+", " ", regex=True)
            .str.strip()
        )

    out = out.loc[out["user_query"].str.len() >= 6].copy()
    out = out.drop_duplicates(subset=["user_query"], keep="first")
    out["response_sec"] = pd.to_numeric(out["response_sec"], errors="coerce")
    out["rag_content"] = (
        "【品类】" + out["category"] + "\n"
        + "【用户问题】" + out["user_query"] + "\n"
        + "【标准回复】" + out["agent_reply"]
    )
    out["est_tokens"] = (out["rag_content"].str.len() * 1.5).astype(int)
    return out.reset_index(drop=True)


clean_df = clean_tickets(raw_tickets)
summary_df = (
    clean_df.groupby("category", as_index=False)
    .agg(
        ticket_count=("ticket_id", "count"),
        avg_response_sec=("response_sec", "mean"),
        avg_est_tokens=("est_tokens", "mean"),
    )
    .sort_values("ticket_count", ascending=False)
)
print("=== 各品类统计报表 ===")
print(summary_df.to_string(index=False))

out_dir = Path("output")
out_dir.mkdir(exist_ok=True)
clean_df[["ticket_id", "category", "user_query", "agent_reply", "rag_content", "est_tokens"]].to_csv(
    out_dir / "rag_kb_clean.csv", index=False, encoding="utf-8-sig"
)

with (out_dir / "customer_service_sft.jsonl").open("w", encoding="utf-8") as f:
    for row in clean_df.itertuples(index=False):
        sample = {
            "messages": [
                {"role": "system", "content": f"你是专业电商客服，当前咨询品类：{row.category}。"},
                {"role": "user", "content": row.user_query},
                {"role": "assistant", "content": row.agent_reply},
            ]
        }
        f.write(json.dumps(sample, ensure_ascii=False) + "\n")
```

## 四、Git 工程协作：从入门到救命

### 1. Git 四区域架构

```mermaid
flowchart LR
    WD["工作区 (Working Directory)"]
    SA["暂存区 (Staging Area / Index)"]
    LR["本地仓库 (Local Repository)"]
    RR["远程仓库 (Remote: GitHub/GitLab)"]

    WD -->|"git add <file>"| SA
    SA -->|"git commit -m 'msg'"| LR
    LR -->|"git push origin main"| RR
    RR -->|"git fetch / git pull"| LR
    SA -.->|"git restore --staged <file>"| WD
    LR -.->|"git restore <file>"| WD
```

### 2. 日常高频命令与分支协作

```bash
# 基础闭环
git status
git diff                 # 查看工作区未暂存改动
git add src/cleaner.py
git commit -m "feat(data): 新增电商工单脱敏与 JSONL 导出脚本"
git pull --rebase origin main
git push origin main

# 分支管理（Git 2.23+ 推荐 git switch）
git switch -c feat/add-reranker
# ... 开发并提交 ...
git switch main
git merge feat/add-reranker
git branch -d feat/add-reranker
```

遇到合并冲突（`<<<<<<< HEAD` / `=======` / `>>>>>>>`）时：人工决定保留内容并**删净所有冲突标记** → `git add 冲突文件` → `git commit`（随时可用 `git merge --abort` 反悔）。

### 3. 四大临时救急神器：`stash`、`restore`、`reset` vs `revert`

| 命令 | 对提交历史的影响 | 暂存区 / 工作区变化 | 适用场景 |
| :--- | :--- | :--- | :--- |
| **`git stash push -u -m "WIP"`** | 不产生提交 | 改动存入临时储物柜，工作区变干净 | 写到一半需紧急切分支修 Bug，修完用 `git stash pop` 取回 |
| **`git restore <file>`** | 不产生提交 | 撤销工作区未暂存修改（加 `--staged` 撤销暂存） | 改乱了某个文件想还原 |
| **`git reset --soft HEAD~1`** | 抹掉最近 1 次提交 | 改动保留在暂存区（`--mixed` 退回工作区） | 仅限**本地未推送**提交重新打包 |
| **`git revert <commit_hash>`** | **新增**一条反向抵消提交 | 不改写历史，绝对安全 | **已推送到公共分支**后的标准安全回滚方式 |

### 4. AI 项目致命红线：`.gitignore` 与 API Key 泄露止损 SOP

建项目第一天就在根目录写好 `.gitignore`，严格拦截三类危险文件：**密钥（`.env`、`*.key`）**、**大模型权重（`*.safetensors`、`*.gguf`、`*.bin`）**、**本地向量库与缓存（`chroma_db/`、`__pycache__/`、`.venv/`）**，仅提交脱敏的 `.env.example` 作为团队模板。

万一不小心把 `.env` 提交并推送到了远程仓库，**仅仅删文件再 `commit` 完全没用**（历史快照里仍留着明文密钥）。请严格执行 **4 步止损 SOP**：
1. **30 秒内立即吊销并轮换密钥**：登录模型厂商控制台撤销旧 API Key 并生成新 Key。
2. **从 Git 追踪中移除但保留本地文件**：执行 `git rm --cached .env`，把 `.env` 写入 `.gitignore` 并提交。
3. **清理历史记录**：若为私有仓库需彻底抹除历史，使用 `git filter-repo --path .env --invert-paths` 清理后通知团队重新同步。
4. **开启预防机制**：启用 GitHub Secret Scanning，或在本地配置 `pre-commit` + `gitleaks` 钩子自动拦截密钥提交。

## 五、分层课后练习

1. **【基础题】Pandas 清洗扩展**：修改第三节的 `clean_tickets` 函数，新增一条脱敏规则：把 18 位身份证号替换为 `[ID_CARD]`，并把清洗结果同时导出为 `clean.parquet` 或 `clean.csv`。
2. **【进阶题】Git 冲突实战**：在一个测试目录中初始化 Git 仓库，创建 `config.py` 写入 `TOP_K = 5` 并提交；新开分支 `feat/tune` 将其改为 `TOP_K = 10` 提交；切回 `main` 将其改为 `TOP_K = 8` 提交；最后在 `main` 上执行 `git merge feat/tune`，亲手解决冲突并提交。

::: details 💡 点击查看参考答案与完整代码
**1. 身份证脱敏正则**：
```python
out[col] = out[col].str.replace(r"\b\d{17}[\dXx]\b", "[ID_CARD]", regex=True)
```
**2. Git 冲突解决关键命令**：
```bash
git merge feat/tune          # 触发 CONFLICT
# 手动编辑 config.py 删除 <<< === >>> 标记，保留最终值 TOP_K = 10
git add config.py
git commit -m "merge: 解决 TOP_K 参数冲突"
```
:::

<StageQuiz stage="1" />

::: tip 第一阶段通关！
恭喜你！到这里，你已经具备了从零开发 Python 大模型应用所需的全部工程基石。
下一阶段，我们正式进入 **大模型核心能力**：动手吃透 Transformer/Token 底层原理、流式 API、结构化提示词工程、推理模型与多模态、本地 Ollama/Dify 以及 Streamlit 聊天应用！

👉 **[进入第二阶段：06. 大模型原理、Token 与采样参数 →](/llm-core/06-llm-principles-and-tokens.md)**
:::
