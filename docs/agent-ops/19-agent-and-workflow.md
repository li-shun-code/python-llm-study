---
title: 19. Agent 智能体：让 AI 自己动脑多步干活
order: 19
---

# 19. Agent 智能体：让 AI 自己动脑多步干活

前面的章节里，大模型每次只做“一问一答”的静态推理。但真实业务往往需要**多步拆解、查资料、算数据、遇错重试**——这正是 Workflow（工作流）与 Agent（智能体）的用武之地。

本章综合 Anthropic 官方工程指南《Building Effective Agents》、经典 ReAct / Plan-and-Execute / Reflection 范式与 Datawhale《Hello-Agents》架构实践，讲透**何时该用工作流、何时才上 Agent**，并带你零框架手写一个带四层生产防护罩的 ReAct Agent 引擎。

## 一、Anthropic 核心工程共识：Workflow vs Autonomous Agent

Anthropic 在《Building Effective Agents》中划出了一条极其关键的架构分界线：

- **Workflow（确定性工作流）**：由开发者通过**预定义代码路径**编排多个 LLM 调用与工具，流程走向在代码里是确定的。
- **Autonomous Agent（自主智能体）**：由 LLM **动态决定**下一步做什么、调哪个工具、何时结束，控制权交给模型。

工程界最核心的一条铁律是：**能用确定性工作流解决的问题，绝对不要盲目上全自主 Agent。**

| 对比维度 | Workflow（确定性工作流） | Autonomous Agent（自主智能体） |
| :--- | :--- | :--- |
| **执行路径** | 代码硬编码有向图，确定性高 | 模型动态规划，路径不可预先穷举 |
| **Token 成本** | 可精确预估，通常为固定调用次数 | 随探索步数指数膨胀，易因试错烧钱 |
| **可控与安全性** | 边界清晰，高危节点可强制加审批 | 易受间接注入或幻觉诱导偏离目标 |
| **可测试性** | 单节点可做单元测试与回归评测 | 轨迹发散，需要端到端沙盒与轨迹评测 |
| **典型适用场景** | 客服工单分流、合同审查、固定研报生成 | 开放式代码修复、深度竞品调研、复杂排障 |

**演进原则**：先用单次增强型 LLM（检索 + 工具 + 记忆）验证；任务变复杂时升级为确定性 Workflow；**只有当任务步骤无法预先穷举、必须根据环境反馈动态探索时**，才引入自主 Agent。

## 二、五大经典 Workflow 编排模式

在跃升到全自主 Agent 之前，90% 的企业级 AI 应用都可以通过以下五种经典 Workflow 组合搞定：

```mermaid
flowchart TB
    subgraph S1["1. Prompt Chaining (提示词链)"]
        direction LR
        C1["步骤1: 生成大纲"] --> G{"质量门禁 Gate"} -->|"通过"| C2["步骤2: 扩写正文"]
    end
    subgraph S2["2. Routing (意图路由)"]
        direction LR
        R0["用户输入"] --> R1{"分类路由器"}
        R1 -->|"账单"| R2["财务专员 Prompt"]
        R1 -->|"技术"| R3["排障专家 Prompt"]
    end
    subgraph S3["4. Orchestrator-Workers & 5. Evaluator-Optimizer"]
        direction LR
        O1["编排者动态拆解"] --> W1["Worker A / B / C"] --> SY["汇总合成"]
        SY --> EV{"评审器 Evaluator"}
        EV -->|"打回重写"| SY
        EV -->|"达标输出"| END["最终交付"]
    end
```

1. **Prompt Chaining（提示词链）**：把复杂任务拆成顺序执行的子步骤，上一步输出作为下一步输入，中间可插入确定性代码校验（Gate）。适用：先写大纲再写全文、先提取实体再翻译润色。
2. **Routing（意图路由分流）**：先用轻量模型分类用户意图，再路由到各自专属的 Prompt、知识库或不同规格模型（简单问题走低价小模型，复杂推理走旗舰模型）。适用：多业务线客服、成本分层调度。
3. **Parallelization（并行拆分与投票）**：包含两种子形态——**Sectioning（切片并行）**将独立子任务并发执行以压低延迟（如一边生成回答、一边并行做合规审核）；**Voting（多数表决）**对高风险判断并发跑多次取共识（如安全漏洞审计）。
4. **Orchestrator-Workers（动态任务拆解）**：由中心编排模型根据输入实时决定需要拆出多少个、哪些类型的子任务，分发给 Worker 并行执行后再汇总。它与 Parallelization 的核心区别在于**子任务清单不是写死的，而是运行时动态生成的**。适用：跨多文件重构代码、多维度深度检索。
5. **Evaluator-Optimizer（生成-评审反思闭环）**：落地 Reflection 范式——一个模型负责生成（Generator），另一个模型（或严格 Rubric 规则）负责挑刺打分（Evaluator），不达标则携带具体修改意见打回重做。适用：文学翻译打磨、SQL/代码生成后跑单测再修复。

## 三、ReAct 核心范式与 Plan-and-Execute 对比

当任务彻底开放（例如“查一下最近三天订单量异常的原因并生成简报”）时，就需要引入自主 Agent。目前最基础也最常青的范式是 **ReAct（Reasoning + Acting）**——把“思考推理”与“外部行动”交替放进同一个 `while` 循环中。

<AnimDiagram
  file="agent-react-loop.html"
  title="Agent ReAct 思考-行动-观察循环实时轨迹演示"
  height="460"
  caption="其实底层一点都不神秘：就是一个 while 循环！只要 AI 说还要调工具就继续转，一旦 AI 觉得信息够了就跳出循环给出最终答案。"
/>

每一次迭代都严格遵循 **Thought -> Action -> Observation** 闭环：
- **Thought（思考）**：结合历史轨迹评估当前缺什么信息、下一步该调什么工具。
- **Action（行动）**：输出结构化的 Function Call（工具名 + JSON 参数）。
- **Observation（观察）**：宿主程序执行工具并把真实结果以 `role: "tool"` 消息写回上下文，供下一轮思考使用。

### ReAct vs Plan-and-Execute（先规划后执行）

随着任务步骤拉长（超过 8～10 步），纯 ReAct 容易出现“边走边看导致偏题”的问题，Datawhale《Hello-Agents》等架构实践中常引入 **Plan-and-Execute** 进行互补：

| 对比项 | ReAct（边想边做） | Plan-and-Execute（先规划后执行） |
| :--- | :--- | :--- |
| **核心机制** | 单步 Thought -> Action -> Observation 滚动推进 | Planner 先输出完整步骤清单，Executor 逐项执行，必要时 Re-plan |
| **全局视野** | 偏局部贪心，长链路易忘最初目标 | 全局结构清晰，不易漏掉子任务 |
| **环境适应力** | 极强，每一步都能立刻响应工具报错或意外结果 | 较弱，若前期假设出错需触发重规划（Re-plan） |
| **成本与延迟** | 每步都需大模型推理，长任务上下文滚雪球 | 可用强模型做 Planner、低价快模型做 Executor，总成本更优 |

## 四、零框架手写生产级 ReAct Agent 引擎

Anthropic 明确建议：**学习与落地早期，直接基于原生 LLM SDK 编写透明的循环代码，不要一开始就套黑盒重框架。**

配套脚本位于 `examples/06_mini_agent.py`。下面给出生产级升级版实现，在基础 `while` 循环上叠加了**四大生产防护罩**：
1. **`max_steps` 步数熔断**：防止无限推理。
2. **重复调用死循环检测（Loop Detection）**：监控 `(tool_name, args)` 重复次数，卡死立即熔断。
3. **总 Token 预算上限（Token Budget）**：实时累加 `usage.total_tokens`，超预算立刻止损。
4. **全链路轨迹日志（Trajectory Logging）**：记录每一步的工具入参、耗时、返回值与终止原因，方便复盘与评测。

```python
import json
import os
import time
from collections import Counter
from typing import Any, Callable
from openai import OpenAI

client = OpenAI(
    api_key=os.getenv("OPENAI_API_KEY"),
    base_url=os.getenv("OPENAI_BASE_URL"),
)
MODEL = os.getenv("LLM_MODEL", "gpt-4o-mini")


# --- 1. 定义业务工具与 Schema（ACI 工具接口描述务必清晰） ---
def get_order_stats(date: str) -> str:
    mock_db = {
        "2026-12-11": {"orders": 1240, "refund_rate": 0.021},
        "2026-12-12": {"orders": 610, "refund_rate": 0.089},
    }
    data = mock_db.get(date)
    if not data:
        return json.dumps({"error": f"未找到 {date} 的订单数据，可查日期: 2026-12-11, 2026-12-12"}, ensure_ascii=False)
    return json.dumps(data, ensure_ascii=False)


def search_incident_log(date: str) -> str:
    if date == "2026-12-12":
        return json.dumps({"incident": "14:00-17:30 支付网关超时，导致下单失败率飙升"}, ensure_ascii=False)
    return json.dumps({"incident": "当日无系统故障记录"}, ensure_ascii=False)


TOOL_REGISTRY: dict[str, Callable[..., str]] = {
    "get_order_stats": get_order_stats,
    "search_incident_log": search_incident_log,
}

TOOLS_SCHEMA = [
    {
        "type": "function",
        "function": {
            "name": "get_order_stats",
            "description": "按 YYYY-MM-DD 查询指定日期的订单量与退款率。",
            "parameters": {
                "type": "object",
                "properties": {"date": {"type": "string", "description": "日期，格式 YYYY-MM-DD"}},
                "required": ["date"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "search_incident_log",
            "description": "按 YYYY-MM-DD 查询当日线上故障与告警记录。",
            "parameters": {
                "type": "object",
                "properties": {"date": {"type": "string", "description": "日期，格式 YYYY-MM-DD"}},
                "required": ["date"],
            },
        },
    },
]


# --- 2. 生产级 ReAct Agent 引擎（含四大防护罩） ---
def run_react_agent(
    user_query: str,
    max_steps: int = 6,
    max_total_tokens: int = 8000,
    max_repeat_call: int = 2,
) -> dict[str, Any]:
    messages: list[dict[str, Any]] = [
        {"role": "system", "content": "你是电商运维分析 Agent。按需调用工具收集证据，得出准确结论；若信息不足请明确说明。"},
        {"role": "user", "content": user_query},
    ]
    trajectory: list[dict[str, Any]] = []
    call_counter: Counter[tuple[str, str]] = Counter()
    total_tokens = 0

    for step in range(1, max_steps + 1):
        t0 = time.perf_counter()
        resp = client.chat.completions.create(
            model=MODEL,
            messages=messages,
            tools=TOOLS_SCHEMA,
            tool_choice="auto",
            temperature=0,
        )
        latency_ms = round((time.perf_counter() - t0) * 1000, 1)
        step_tokens = resp.usage.total_tokens if resp.usage else 0
        total_tokens += step_tokens

        msg = resp.choices[0].message
        messages.append(msg.model_dump(exclude_none=True))

        # 无工具调用 -> 任务完成，跳出循环
        if not msg.tool_calls:
            trajectory.append({"step": step, "type": "final", "tokens": step_tokens, "latency_ms": latency_ms})
            return {"status": "completed", "answer": msg.content, "total_tokens": total_tokens, "trajectory": trajectory}

        # 防护罩 1：Token 预算熔断
        if total_tokens > max_total_tokens:
            return {"status": "token_budget_exceeded", "answer": "超出 Token 预算，已安全中止。", "total_tokens": total_tokens, "trajectory": trajectory}

        for tc in msg.tool_calls:
            name = tc.function.name
            raw_args = tc.function.arguments or "{}"
            canonical_key = (name, json.dumps(json.loads(raw_args), sort_keys=True)) if raw_args.startswith("{") else (name, raw_args)
            call_counter[canonical_key] += 1

            # 防护罩 2：同参数重复调用死循环检测
            if call_counter[canonical_key] > max_repeat_call:
                return {"status": "loop_detected", "answer": f"检测到重复调用 {name}({raw_args})，已触发防死循环熔断。", "total_tokens": total_tokens, "trajectory": trajectory}

            # 工具执行异常捕获：将报错文本作为 Observation 返回，给模型自我修正机会
            try:
                fn = TOOL_REGISTRY[name]
                args = json.loads(raw_args)
                observation = fn(**args)
            except Exception as exc:
                observation = json.dumps({"error": f"工具执行失败: {exc}"}, ensure_ascii=False)

            messages.append({"role": "tool", "tool_call_id": tc.id, "content": observation})
            trajectory.append({
                "step": step,
                "type": "tool_call",
                "tool": name,
                "args": raw_args,
                "observation": observation,
                "tokens": step_tokens,
                "latency_ms": latency_ms,
            })

    # 防护罩 3：最大步数熔断
    return {"status": "max_steps_exceeded", "answer": "达到最大推理步数，任务未能在限定步数内收敛。", "total_tokens": total_tokens, "trajectory": trajectory}


if __name__ == "__main__":
    result = run_react_agent("请对比 2026-12-11 和 2026-12-12 的订单表现，并排查异常原因。")
    print("状态:", result["status"], "| 总 Token:", result["total_tokens"])
    print("最终回答:\n", result["answer"])
    print("轨迹步数:", len(result["trajectory"]))
```

配置环境变量后，在项目根目录运行以下命令体验完整轨迹：

```bash
python examples/06_mini_agent.py
```

## 五、生产避坑指南

1. **重视 ACI（Agent-Computer Interface），打磨工具文档比调 Prompt 更有效**：Anthropic 指出，很多 Agent 调错工具并非模型笨，而是工具命名含糊、参数缺示例、错误提示无指导。给工具写清晰的 `description`、明确日期格式（如 `YYYY-MM-DD`），并在报错时返回“可执行的修复建议”。
2. **切忌把原始大对象直接塞回 Observation**：数据库查出 500 行 JSON 或完整网页 HTML 直接写进 `role: "tool"`，一两轮就会撑爆上下文窗口并大幅稀释注意力。必须在工具层做字段裁剪、分页或截断摘要。
3. **工具异常绝不能直接 `raise` 搞崩主循环**：把可控异常（参数缺失、查无此数据、接口超时）序列化为清晰的错误文本返回给模型，模型往往能在下一轮自行修正参数重试。
4. **高危写操作必须加沙盒与人工确认（HITL）**：涉及删库、退款、发邮件、执行 Shell 命令的工具，必须隔离在无状态沙盒中，并在执行前暂停循环等待人工审批。

## 六、分层课后练习

### 基础题：Workflow 与 Agent 架构选型
判断以下三个需求分别最适合哪种模式，并说明理由：(1) 将客服来电录音转写后，按“投诉/咨询/售后”分发给不同部门汇总；(2) 给一段 Python 业务代码自动补全单元测试，跑 `pytest` 失败后根据报错继续修改直到全绿；(3) 给定一个模糊的商业问题，让 AI 自由上网检索并反复追问验证直至写出深度报告。

::: details 参考答案
1. **Routing（意图路由）**：分类清晰、处理路径固定，确定性工作流成本最低且最可控。
2. **Evaluator-Optimizer（生成-评审闭环）**：`pytest` 运行结果是天然的确定性 Evaluator，形成“生成代码 -> 跑测试 -> 按报错修复”的反思闭环。
3. **Autonomous Agent（ReAct 或 Plan-and-Execute）**：检索路径与追问深度无法预先写死，必须根据每次搜索结果动态调整下一步动作。
:::

### 进阶题：为引擎增加 Observation 长度截断保护
在 `run_react_agent` 中，若某个外部工具返回了超过 2,000 字符的冗长文本，请写出一个截断保护辅助函数，保留首尾关键信息并附带截断提示，避免撑爆上下文。

::: details 参考答案
```python
def truncate_observation(text: str, max_chars: int = 2000) -> str:
    if len(text) <= max_chars:
        return text
    head = text[: max_chars // 2]
    tail = text[-(max_chars // 2) :]
    omitted = len(text) - max_chars
    return f"{head}\n...[已省略中间 {omitted} 字符，请缩小查询范围]...\n{tail}"
```
:::

### 挑战题：给高危工具加上 Human-in-the-Loop 审批拦截
假设新增一个写操作工具 `issue_refund(order_id: str, amount: float)`，要求在 `run_react_agent` 的工具执行前拦截高危工具集合 `SENSITIVE_TOOLS = {"issue_refund"}`，向人工展示参数并在确认后才真正执行，若人工拒绝则将拒绝原因作为 Observation 返回给模型。

::: details 参考答案
```python
SENSITIVE_TOOLS = {"issue_refund"}

if name in SENSITIVE_TOOLS:
    confirm = input(f"[人工审批] Agent 请求执行高危工具 {name}({raw_args})，是否放行？(y/n): ").strip().lower()
    if confirm != "y":
        observation = json.dumps({"status": "rejected_by_human", "reason": "人工审批未通过，请勿继续退款并向用户说明"}, ensure_ascii=False)
    else:
        observation = TOOL_REGISTRY[name](**json.loads(raw_args))
```
:::
