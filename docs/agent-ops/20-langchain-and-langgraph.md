---
title: 20. 主流框架实战：LangChain 1.x 与 LangGraph 状态图
order: 20
---

# 20. 主流框架实战：LangChain 1.x 与 LangGraph 状态图

> **本章学习目标**
> 1. 理解为什么教程前面先教你手写原生循环，现在才引入 **LangChain / LangGraph**：先懂底层原理，再用框架提效才不会被“黑盒子”坑。
> 2. 5 分钟听懂 **LangGraph 的三个核心概念**：共享小纸条（`State`）、干活的工位（`Node`）、决定往哪走的红绿灯（`Edge`）。
> 3. 掌握企业级应用最刚需的 **Human-in-the-Loop（人工审批断点）**——让 AI 遇到大额退款等敏感动作时自动暂停，等人类点头再继续！

## 1. 为什么要学框架？原生代码 vs LangChain / LangGraph

前面三章我们用纯 Python 手写了工具调用、记忆管理和 Agent 循环，你已经完全看透了底层的秘密。但在真实企业项目里，如果流程有七八个分支、需要随时保存进度、断电重启能接着跑、还得在关键节点暂停等老板审批——全靠自己手写 `while` 循环会非常累。

这就是市面最主流的开源组合 **LangChain 1.x + LangGraph** 登场的原因：
- **LangChain 1.x**：帮你把几十家模型 API、文档加载器、工具封装、常用 `create_agent` 模版和中间件打包好，少写大量重复胶水代码。
- **LangGraph**：把 Agent 干活的过程画成一张**清晰可控的流程图（状态图 StateGraph）**，想在哪循环、在哪分叉、在哪暂停等人工审批，全都在图上明明白白规定好！

## 2. 交互动画：看懂 LangGraph 状态图与“人工审批断点”

点击下面动画的「执行下一步」，观察当用户申请 **¥1,299 大额退款** 时，LangGraph 怎么流转共享状态、并在敏感操作前自动冻结等待你在页面上点「同意」或「驳回」：

<AnimDiagram
  file="langgraph-state-flow.html"
  title="LangGraph 状态图与人工审批（Human-in-the-Loop）交互演示"
  height="460"
  caption="逐步执行大额退款流程，体验 LangGraph 如何在敏感操作前自动暂停，等待主管点击同意或驳回后继续运行。"
/>

## 3. 零门槛上手：核心代码结构长什么样？

仓库里准备了可直接运行的 `examples/12_langgraph_agent_demo.py`（无需安装重型依赖就能跑通完整状态流转，方便先吃透逻辑）：

```bash
python examples/12_langgraph_agent_demo.py
```

当你正式在项目里安装 `pip install langgraph` 后，把这些节点拼成真实状态图只需要短短 10 行代码：

```python
from langgraph.graph import StateGraph, START, END

# 1. 创建一张带共享小纸条（RefundState）的状态图
builder = StateGraph(RefundState)

# 2. 注册各个干活的工位（Node）
builder.add_node("parse", parse_request_node)
builder.add_node("auto_refund", auto_refund_node)
builder.add_node("human_approval", human_approval_node)

# 3. 连线：起点 -> 解析 -> 按金额条件分流 -> 各自结束
builder.add_edge(START, "parse")
builder.add_conditional_edges(
    "parse",
    route_by_amount,  # 返回 "auto_refund" 或 "human_approval"
    {"auto_refund": "auto_refund", "human_approval": "human_approval"},
)
builder.add_edge("auto_refund", END)
builder.add_edge("human_approval", END)

app = builder.compile()
```

::: tip 选型建议：什么时候手写原生 API，什么时候上框架？
- **简单单轮问答 / 轻量 RAG / 小工具**：直接用官方 `openai` SDK，轻快、零学习负担、出错一眼看清。
- **多分支审批、长任务断点续跑、复杂多步 Agent**：上 **LangGraph**，状态管理和人工介入能帮你省下几百行容易出 Bug 的代码。
:::

## 4. 课后动手练习

1. 运行 `python examples/12_langgraph_agent_demo.py`，观察 ¥89 小额退款和 ¥1,299 大额退款分别走了哪条分支。
2. 试着把代码里的 `supervisor_decision = True` 改成 `False`，重新运行一次，看看主管驳回后 AI 会输出什么安抚话术。

::: details 💡 点击查看参考答案与思路
把 `supervisor_decision = False` 后再次运行，状态图会从 `human_approval_node` 恢复并走驳回分支，输出：「抱歉，订单 ORD-2026001 暂未通过大额直退审核，专员将致电联系您。」——全程不需要改图结构和条件边。
:::
