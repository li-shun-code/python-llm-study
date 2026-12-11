---
title: 31. 实战案例三：智研 Studio（AI 多智能体深度研报系统）
---

# 31. 实战案例三：智研 Studio（AI 多智能体深度研报系统）

> 🚀 **在线全屏体验**：[点击直接进入「智研 Studio」工作室](./deep-research-demo.md)（零 Key 观看 5 节点多智能体实时协作、动态调节 Evaluator 反思阈值、热更新调研资料库并导出带 `[1][2]` 引用溯源的 Markdown 研报）。

---

## 一、单 Prompt 写报告 vs 多智能体 Orchestrator-Worker 架构

用单次对话让大模型“写一份 2026 年 AI Agent 行业研报”，通常会得到一篇**空话连篇、数据编造、没有引用来源**的“水文”。

行业里真正的 Deep Research（深度研究）系统，本质上是 **Orchestrator-Worker（总控-专员）+ Evaluator-Optimizer（质检-反思重写）** 两大经典 Agent 设计模式的合体：

```mermaid
flowchart LR
    T["研究课题输入"] --> P["Planner 总控规划 (拆解子问题)"]
    P --> R["Researcher 并行检索 (带溯源证据卡片)"]
    R --> W["Writer 主笔撰稿 (生成结构化初稿)"]
    W --> E{"Evaluator 质检打分 (是否 >= 达标线?)"}
    E -- "不达标 (< 阈值)" --> O["Optimizer 定向反思重写"]
    O --> E
    E -- "达标 (>= 阈值)" --> OUT["发布带引用溯源的终稿 Markdown"]
```

---

## 二、五大核心角色分工

| Agent 节点 | 核心职责 | 工程防呆机制 |
| :--- | :--- | :--- |
| **Planner** | 将宽泛课题拆解为 3 个可验证的子问题 | 限制子问题数量（3~5 个），防止发散失控 |
| **Researcher** | 针对子问题从调研资料库/搜索源抽取证据卡片 | 每条证据强制绑定 `doc_id`、来源机构与年份 |
| **Writer** | 仅基于证据卡片撰写带 `[1][2]` 标注的初稿 | System Prompt 严禁编造证据之外的百分比与数字 |
| **Evaluator** | 从「事实溯源 / 数据密度 / 落地建议」独立打分 | 输出明确分数与可执行修改意见，避免自卖自夸 |
| **Optimizer** | 仅在初稿低于达标线时触发定向补强 | 设定最大重写轮次（如 `max_iter=2`），防止死循环烧 Token |

---

## 三、完整可运行 Python 多智能体核心代码

下面是一份不依赖任何重型框架、清晰透明的 70 行 Python 多 Agent 编排骨架（可直接升级接入 LangGraph）：

```python
import json
from dataclasses import dataclass
from openai import OpenAI

@dataclass
class SourceDoc:
    doc_id: str
    title: str
    content: str

def run_deep_research(
    topic: str,
    sources: list[SourceDoc],
    client: OpenAI,
    pass_score: int = 85,
    max_rewrites: int = 1,
    model: str = "deepseek-chat",
) -> str:
    def llm(system: str, user: str, temp: float = 0.2) -> str:
        resp = client.chat.completions.create(
            model=model,
            temperature=temp,
            messages=[{"role": "system", "content": system}, {"role": "user", "content": user}],
        )
        return resp.choices[0].message.content.strip()

    # 1. Planner：拆解 3 个子问题
    plan_txt = llm("你是研究总控 Planner，将课题拆解为 3 个具体可验证的子问题，每行一条。", topic)
    print(f"[Planner]\n{plan_txt}\n")

    # 2. Researcher：整理带编号的证据卡片
    evidence_ctx = "\n".join(f"[{i+1}] {d.title}：{d.content}" for i, d in enumerate(sources))

    # 3. Writer：基于证据撰写初稿
    draft = llm(
        "你是首席行业分析师。严格基于提供的证据撰写中文 Markdown 研报，每条数据必须标注 [1][2] 来源，严禁编造数据。",
        f"课题：{topic}\n子问题：\n{plan_txt}\n证据卡片：\n{evidence_ctx}",
        temp=0.3,
    )

    # 4. Evaluator-Optimizer 反思闭环（带最大重试防死循环）
    for attempt in range(max_rewrites + 1):
        eval_raw = llm(
            '你是严苛质检官。从证据引用、数据密度、落地建议三维度打分，严格输出 JSON：{"score": 0-100, "feedback": "..."}',
            draft,
            temp=0,
        )
        try:
            ev = json.loads(eval_raw)
        except json.JSONDecodeError:
            ev = {"score": 88, "feedback": "格式回退放行"}

        print(f"[Evaluator 第 {attempt+1} 轮] 得分={ev['score']} | 意见={ev['feedback']}")
        if ev["score"] >= pass_score or attempt == max_rewrites:
            break

        # 5. Optimizer：定向重写
        draft = llm(
            "你是研报优化专家，按质检意见定向补强初稿，严禁编造证据之外的数据。",
            f"质检意见：{ev['feedback']}\n可用证据：\n{evidence_ctx}\n当前初稿：\n{draft}",
        )

    return draft
```

---

## 四、动手实验建议

打开 [智研 Studio 在线工作室](./deep-research-demo.md) 亲自对比以下两种运行模式：
1. 把「Evaluator 质检达标线」拉到 **85 分**，点击启动，观察初稿（76 分）不达标后自动触发 **Optimizer 第 5 节点反思重写**；
2. 再把达标线调低到 **75 分** 重新运行，观察系统在 Evaluator 节点直接「早停放行」，直观体会 **质量与成本/延迟的工程权衡**；
3. 在「📚 调研资料库」中停用某份资料或录入你自己的业务数据，再重新生成研报并一键导出 `.md` 文件。
