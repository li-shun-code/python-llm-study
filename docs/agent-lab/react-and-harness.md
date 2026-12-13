---
title: 专题精讲：大白话搞懂 ReAct 循环与 Harness（马具工程）
---

# 专题精讲：大白话搞懂 ReAct 循环与 Harness（马具工程）

学到智能体（Agent）阶段，你最常听到的两个词就是 **ReAct 循环** 和 **Harness（马具工程）**。它们听起来很学术，其实用两个生活画面一分钟就能彻底讲透。

## 一、什么是 ReAct 循环？（把智能体想成“会边查边想的侦探”）

**ReAct = Reasoning（思考） + Acting（行动）**。

普通聊天机器人是**一锤子买卖**：你问一句，它直接凭脑子里的记忆闷头答一句；如果它不知道你的订单号、今天天气或数据库里的余额，就只能开始瞎编。

而 **ReAct 智能体** 像一位办案侦探（或炒菜的大厨），拿到复杂任务后不是闷头乱答，而是进入一个 **「想 → 做 → 看结果 → 再想」** 的循环：

```mermaid
flowchart LR
    U["用户提出复杂需求"] --> T["① Thought 思考\n我现在缺什么信息？下一步调谁？"]
    T --> D{"信息够了吗？"}
    D -- "还不够" --> A["② Action 行动\n输出工具名与参数"]
    A --> O["③ Observation 观察\nPython 执行工具并返回真实结果"]
    O --> T
    D -- "信息齐全" --> F["④ Final Answer\n整理人话回复用户"]
```

### 举个真实客服例子

买家问：**“帮我查下订单 ORD-1002 能不能退货，能的话退完多久到账？”**

1. **第 1 轮 Thought**：我不知道 ORD-1002 是什么商品、签收几天了，先去查订单！
2. **第 1 轮 Action**：调用 `query_order("ORD-1002")`。
3. **第 1 轮 Observation**：Python 查 SQLite 返回：`纯棉T恤 ¥129，已签收 3 天`。
4. **第 2 轮 Thought**：签收 3 天符合 7 天无理由，但我还不确定退款到账要几天，再去查一下知识库规则！
5. **第 2 轮 Action**：调用 `search_kb("退款多久到账")`。
6. **第 2 轮 Observation**：知识库返回：`¥200 以内小额退款自动秒批，1~3 个工作日原路退回`。
7. **第 3 轮 Final Answer**：两条信息齐了，终止循环，把准确答案清晰告诉买家。

### 35 行零依赖 Python 写透 ReAct 核心循环

你完全不需要一上来就装很重的框架，ReAct 的核心其实就是一个带 **“最大步数保险丝（`max_steps`）”** 的 `for` 循环：

```python
import json
from openai import OpenAI

def run_react_agent(client: OpenAI, user_query: str, tool_funcs: dict, tool_schemas: list, max_steps: int = 5) -> str:
    messages = [
        {"role": "system", "content": "你是严谨的电商客服，缺数据时必须调工具核实，绝不猜测。"},
        {"role": "user", "content": user_query},
    ]

    for step in range(1, max_steps + 1):
        # 1. Thought：让大模型决定是“直接回答”还是“继续调工具”
        msg = client.chat.completions.create(
            model="deepseek-chat",
            messages=messages,
            tools=tool_schemas,
            temperature=0.1,
        ).choices[0].message
        messages.append(msg)

        # 如果模型没有提出调用任何工具，说明它已经想明白了，结束循环！
        if not msg.tool_calls:
            return msg.content or ""

        # 2. Action & Observation：Python 真正执行工具，并把真实结果塞回对话历史
        for tc in msg.tool_calls:
            fn_name = tc.function.name
            fn_args = json.loads(tc.function.arguments)
            try:
                result = tool_funcs[fn_name](**fn_args)
            except Exception as e:
                # 工具出错也不要崩溃，把报错当成 Observation 喂给模型让它自己修正参数！
                result = {"error": f"工具执行失败：{e}"}

            messages.append({
                "role": "tool",
                "tool_call_id": tc.id,
                "content": json.dumps(result, ensure_ascii=False),
            })

    # 3. 保险丝熔断：防止模型陷入死循环白烧 Token
    return "处理步骤过多，为防止死循环已自动停止，正在为您转接人工客服。"
```

::: tip 新手最容易踩的 2 个 ReAct 坑
1. **忘加 `max_steps` 熔断**：如果某个工具一直返回报错，模型可能会死磕重试 50 次，瞬间烧光账单。一定要把最大步数卡死在 `4~8` 步。
2. **工具报错直接 `raise` 崩溃**：正确做法是把错误信息封装成 `{"error": "..."}` 返回给模型，大模型看到报错（比如“日期格式应为 YYYY-MM-DD”）后，下一轮往往能自己把参数改对！
:::

## 二、什么是 Harness（马具工程）？

你最近在 Anthropic 官方文章、或者小傅哥的 `ToyHarness` 项目里常看到 **Harness（直译“马具 / 挽具”）** 这个词。为什么 2026 年做 AI 工程的人都在谈 Harness？

用一句话就能彻底懂：

> **大模型就像一匹跑得飞快、力量惊人、但偶尔会受惊乱跑的“千里马”；而 Harness（马具工程），就是你用确定性代码给它套上的马鞍、缰绳、眼罩和仪表盘。**

只靠写几行 Prompt + 一个 `while` 循环叫 **Demo（玩具）**；给它套上完整的 Harness 之后，才能变成敢给真实客户用的 **生产级智能体**。

### Harness 马具工程的 5 大核心件

| 马具部件 | 对应工程模块 | 解决什么要命问题 | 在本教程终章客服里的实现 |
| --- | --- | --- | --- |
| **1. 缰绳（护栏与审批）** | Guardrails + HIL 人工审批 | 防止模型乱发钱、乱删库、泄露手机号、被提示词注入带偏 | `tools.py` 中 ≤¥200 自动退、>¥200 强制挂起走主管审批；输入先做 PII 正则脱敏 |
| **2. 粮袋（上下文与记忆）** | Context & Memory Manager | 防止聊久了失忆、Token 爆窗报错、关键规则被挤掉 | `memory.py` 的 SQLite 多会话持久化 + 滑动窗口裁剪 + 转人工摘要 |
| **3. 马蹄铁（工具执行器）** | Tool Sandbox & Retry | 防止工具参数瞎编、超时卡死、重复扣款（幂等） | Pydantic 参数强校验 + 异常兜底回传 + `max_steps` 熔断 |
| **4. 仪表盘（可观测性）** | Trace & Audit Logs | 出错时能像查监控录像一样复盘：每一步花了多少毫秒、调了什么工具 | `audit_traces` 审计表 + 前端实时 Trace 透视面板 |
| **5. 训马场（评测与回归）** | Automated Evals | 改了一句 Prompt 后，怎么确保老功能没改坏？ | `test_api.py` 10 项端到端自动化回归测试 |

### 一张图看懂 ReAct 和 Harness 的关系

```mermaid
flowchart TB
    subgraph H["🐎 Harness 马具工程（确定性 Python 外壳，负责稳、准、安全）"]
        G1["① 入口护栏：PII 脱敏 / 防注入 / 限流"]
        M["② 上下文管理：加载近期记忆 + 混合 RAG 证据"]
        subgraph R["🧠 ReAct 核心循环（概率性大模型引擎，负责思考与决策）"]
            T["Thought 思考"] --> A["Action 选工具"] --> O["Observation 看结果"]
            O --> T
        end
        G2["③ 动作护栏：参数校验 / 大额操作 HIL 人工审批 / max_steps 熔断"]
        TR["④ 仪表盘：SSE 流式输出 + 全链路 Trace 落库审计"]
        G1 --> M --> R --> G2 --> TR
    end
```

### 动手体验

现在就可以进入 [20 关场景实验室](./studio.html)，依次试跑：
- [第 11 关 `ReActAgent`](./studio.html#step11)（亲眼看两轮 Thought → Action → Observation 怎么跑完）
- [第 18 关 `HarnessGuardAgent`](./studio.html#step18)（看手机号脱敏和大额 ¥899 退款怎么被 Harness 缰绳稳稳拦住）
- [第 20 关 `SmartCSHarness`](./studio.html#step20)（看全部部件合体后的完整轨迹）
