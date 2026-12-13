---
title: 20. 主流框架实战：LangChain 1.x 与 LangGraph 状态图
order: 20
---

# 20. 主流框架实战：LangChain 1.x 与 LangGraph 状态图

前几章我们用原生 SDK 手写了 ReAct 循环、工具调用与记忆管理。当业务演化到**多分支审核、长时断点续跑、人工介入审批（Human-in-the-Loop）**时，手写 `while True` 会迅速膨胀为难以维护的面条代码——这正是 **LangGraph 1.x 状态图**登场的意义。

<AnimDiagram
  file="langgraph-state-flow.html"
  title="LangGraph 状态图与人工审批（Human-in-the-Loop）交互演示"
  height="460"
  caption="逐步执行大额退款流程，体验 LangGraph 如何在敏感操作前自动暂停，等待主管点击同意或驳回后继续运行。"
/>

## 一、框架演进与理性选型：为什么告别 `AgentExecutor`？

在早期 LangChain 0.x 时代，开发者普遍使用 `AgentExecutor` 与 `LLMChain`。但生产实践暴露了它的致命短板：**黑盒循环不可控**——既无法在敏感操作前优雅挂起等待人工审批，也难以做断点持久化与状态回滚。

因此，**LangChain 1.x / LangGraph 1.x** 完成了彻底的架构分层：
- 旧版 `AgentExecutor`、`LLMChain` 已被移入 `langchain-classic` 并停止主线演进；
- 上层开箱即用的 `langchain.agents.create_agent`（取代旧版 `create_react_agent`）底层直接运行在 **LangGraph** 运行时之上；
- 复杂自定义工作流则直接使用 **LangGraph `StateGraph`**，将“确定性业务规则”与“大模型自主决策”编排进同一张有向状态图。

选型切忌盲从框架，按业务复杂度理性匹配：

| 方案 | 核心定位 | 优势 | 局限 | 推荐适用场景 |
| :--- | :--- | :--- | :--- | :--- |
| 原生 SDK 手写 | 零抽象直接调 API | 最轻量、调试透明、无依赖冲突 | 断点持久化与人工审批需自建 | 单步问答、简单 RAG、1~3 个工具的轻量 Agent |
| LangGraph 1.x | 底层有状态图编排运行时 | 确定性路由、原生 Checkpointer、中断恢复与时间旅行 | 需理解图状态与 Reducer 概念 | 审批流、多步风控、客服工单、长时可恢复任务 |
| OpenAI Agents SDK | 轻量多 Agent 交接（Handoffs） | 上手极快、Tracing 开箱即用 | 复杂状态持久化与图拓扑表达偏弱 | 围绕 OpenAI 生态的快速原型与轻量协作 |
| CrewAI | 角色驱动多智能体编排 | 按岗位/任务声明式建模直观 | 细粒度状态回滚与自定义控制流受限 | 内容生产流水线、调研报告生成等固定协作流 |

## 二、LangGraph 四大核心原语精讲

LangGraph 的本质是一个**带持久化快照的有限状态机（FSM）**。掌握以下 4 个原语即可驾驭 90% 的生产架构：

```mermaid
flowchart LR
    S(["START"]) --> A["agent 节点 (LLM 决策)"]
    A -->|"普通工具调用"| T["tools 节点 (ToolNode)"]
    T --> A
    A -->|"大额退款 > 500元"| H["human_approval 节点 (interrupt 挂起)"]
    H -->|"主管同意"| E["execute_refund 节点 (执行退款)"]
    H -->|"主管驳回"| R["reject_notice 节点 (礼貌告知)"]
    A -->|"无需工具直接回复"| Z(["END"])
    E --> Z
    R --> Z
```

### 1. State（全局共享状态）与 `add_messages` Reducer
图上所有节点共享同一份 `State`（通常用 `TypedDict` 定义）。**最容易踩的坑是状态覆盖**：默认情况下，节点返回 `{"messages": [ai_msg]}` 会直接**覆盖**整个列表，导致历史对话瞬间丢失。

通过 `Annotated[list, add_messages]` 指定 Reducer（归约函数），LangGraph 会自动将新消息**追加**到历史列表末尾，并支持按消息 ID 做原地更新：

```python
from typing import Annotated, TypedDict
from langchain_core.messages import AnyMessage
from langgraph.graph.message import add_messages

class RefundState(TypedDict):
    # 使用 add_messages Reducer：节点只需返回增量消息，框架自动合并历史
    messages: Annotated[list[AnyMessage], add_messages]
    order_id: str
    refund_amount: float
    approval_status: str  # "pending" | "approved" | "rejected"
```

### 2. Nodes（计算节点）
节点就是普通的 Python 函数（或 `ToolNode` 预置节点），接收当前 `state`，只返回需要更新的**局部字段字典**。例如 LLM 推理节点负责调用绑定了工具的模型，而 `langgraph.prebuilt.ToolNode` 会自动解析最后一条 `AIMessage` 中的 `tool_calls` 并批量执行工具。

### 3. Edges & Conditional Edges（普通边与条件路由边）
- **普通边（`add_edge`）**：固定流转，如 `tools -> agent`。
- **条件边（`add_conditional_edges`）**：根据路由函数的返回值动态决定下一个节点——既可以根据模型是否产出 `tool_calls` 路由，也可以按业务硬规则（如 `refund_amount > 500`）强制切入审批分支，彻底杜绝大模型“忘走审批”。

### 4. Checkpointer（检查点持久化）与 `thread_id`
图每执行完一个 Super-step，Checkpointer 都会自动把当前完整 `State` 拍一份快照存入存储后端：
- **开发调试**：`InMemorySaver`（旧名 `MemorySaver`，位于 `langgraph.checkpoint.memory`，进程重启即丢失）。
- **本地/单机持久化**：`SqliteSaver`（独立包 `langgraph-checkpoint-sqlite`）。
- **生产高可用**：`PostgresSaver` / `AsyncPostgresSaver`（独立包 `langgraph-checkpoint-postgres`）。

每次调用传入 `config = {"configurable": {"thread_id": "order-8891"}}` 作为会话隔离主键，不仅能自动延续多轮记忆，还支持**时间旅行（Time Travel）**：调用 `graph.get_state_history(config)` 列出历史 `checkpoint_id`，即可把状态回滚到出错前的任意一步重新分叉执行。

## 三、生产王牌实战：Human-in-the-Loop 人工审批

在财务打款、大额退款、删库等高危操作中，仅靠 Prompt 叮嘱远远不够。LangGraph 1.x 提供了原生原语 **`interrupt()` + `Command(resume=...)`**：
1. 节点内部调用 `interrupt(payload)`，图会立刻**挂起**，将当前状态持久化到 Checkpointer，并把 `payload` 暴露在返回结果的 `result["__interrupt__"]` 中；
2. 哪怕主管 3 小时后才在后台点击“同意”，后端只需用**同一个 `thread_id`** 传入 `Command(resume={"approved": True, "comment": "核实无误"})`，图便自动唤醒，该字典直接作为 `interrupt()` 的返回值继续向下执行。

你可以先运行本仓库自带的演示脚本感受整体流程：

```bash
python examples/12_langgraph_agent_demo.py
```

下面是一套完整、可直接理解的 LangGraph 1.x 大额退款审批状态图实战代码：

```python
from typing import Annotated, Literal, TypedDict
from langchain_core.messages import AIMessage, AnyMessage, HumanMessage
from langchain_core.tools import tool
from langchain_openai import ChatOpenAI
from langgraph.checkpoint.memory import InMemorySaver
from langgraph.graph import END, START, StateGraph
from langgraph.graph.message import add_messages
from langgraph.prebuilt import ToolNode
from langgraph.types import Command, interrupt

class RefundState(TypedDict):
    messages: Annotated[list[AnyMessage], add_messages]
    order_id: str
    refund_amount: float
    approval_status: str

@tool
def query_order_status(order_id: str) -> str:
    """查询订单状态与实付金额。"""
    return f"订单 {order_id} 已签收，实付 899.0 元，处于 7 天售后期内。"

tools = [query_order_status]
llm = ChatOpenAI(model="gpt-4.1-mini", temperature=0).bind_tools(tools)

def agent_node(state: RefundState) -> dict:
    """LLM 推理节点：决定调用查询工具或进入退款流转。"""
    response = llm.invoke(state["messages"])
    return {"messages": [response]}

def route_after_agent(state: RefundState) -> Literal["tools", "human_approval", "execute_refund", "__end__"]:
    last_msg = state["messages"][-1]
    if getattr(last_msg, "tool_calls", None):
        return "tools"
    if state["refund_amount"] > 500 and state["approval_status"] == "pending":
        return "human_approval"
    if state["refund_amount"] > 0 and state["approval_status"] == "pending":
        return "execute_refund"
    return "__end__"

def human_approval_node(state: RefundState) -> Command[Literal["execute_refund", "reject_notice"]]:
    """高危审批节点：使用 interrupt() 挂起，等待主管决策。"""
    # 重要规范：interrupt() 之前不要放置写库/发消息等副作用代码
    decision = interrupt({
        "action": "大额退款审批",
        "order_id": state["order_id"],
        "refund_amount": state["refund_amount"],
        "prompt": "请主管确认是否批准该笔大额退款？",
    })
    if decision.get("approved"):
        return Command(update={"approval_status": "approved"}, goto="execute_refund")
    return Command(
        update={
            "approval_status": "rejected",
            "messages": [AIMessage(content=f"主管已驳回退款，原因：{decision.get('reason', '不符合条件')}")],
        },
        goto="reject_notice",
    )

def execute_refund_node(state: RefundState) -> dict:
    return {
        "approval_status": "approved",
        "messages": [AIMessage(content=f"已为订单 {state['order_id']} 执行退款 {state['refund_amount']} 元。")],
    }

def reject_notice_node(state: RefundState) -> dict:
    return {}

builder = StateGraph(RefundState)
builder.add_node("agent", agent_node)
builder.add_node("tools", ToolNode(tools))
builder.add_node("human_approval", human_approval_node)
builder.add_node("execute_refund", execute_refund_node)
builder.add_node("reject_notice", reject_notice_node)

builder.add_edge(START, "agent")
builder.add_conditional_edges("agent", route_after_agent)
builder.add_edge("tools", "agent")
builder.add_edge("execute_refund", END)
builder.add_edge("reject_notice", END)

# 使用 interrupt() 必须挂载 Checkpointer（生产请换 PostgresSaver）
graph = builder.compile(checkpointer=InMemorySaver())

if __name__ == "__main__":
    config = {"configurable": {"thread_id": "refund-ticket-2026"}}
    # 第 1 步：启动流程，命中 >500 元阈值后在 human_approval 自动挂起
    paused = graph.invoke(
        {
            "messages": [HumanMessage(content="帮我查下订单 ORD-9921 并申请 899 元全额退款")],
            "order_id": "ORD-9921",
            "refund_amount": 899.0,
            "approval_status": "pending",
        },
        config=config,
    )
    print("流程已挂起，待审批载荷：", paused["__interrupt__"])

    # 第 2 步：主管点击同意后，用相同 thread_id 注入 Command(resume=...) 恢复执行
    resumed = graph.invoke(
        Command(resume={"approved": True, "reason": "破损照片核实属实"}),
        config=config,
    )
    print("恢复执行结果：", resumed["messages"][-1].content)
```

## 四、流式输出模式与高频踩坑 FAQ

### 1. 两种最常用的 `stream_mode`
生产前端既要展示“节点步骤进度条”，又要实现“大模型逐字打字机效果”，LangGraph 原生支持组合流式输出：

```python
# 模式 A：stream_mode="updates" -> 每跑完一个节点推送增量状态（适合渲染步骤卡片/工具日志）
for chunk in graph.stream(inputs, config=config, stream_mode="updates"):
    print("[节点更新]", chunk)

# 模式 B：stream_mode="messages" -> 逐 Token 推送 (message_chunk, metadata)（适合打字机 UI）
for msg_chunk, meta in graph.stream(inputs, config=config, stream_mode="messages"):
    if msg_chunk.content and meta.get("langgraph_node") == "agent":
        print(msg_chunk.content, end="", flush=True)
```

### 2. 生产高频踩坑 FAQ
- **踩坑 1：恢复 `interrupt()` 时，节点里的发邮件/写库代码执行了两遍！**
  - **原因**：LangGraph 恢复中断时，会**从该节点的开头重新执行**，直到命中 `interrupt()` 并直接返回 `resume` 值。
  - **解法**：`interrupt()` 之前只写纯读取/组装载荷逻辑，所有副作用操作一律放在 `interrupt()` 之后或拆到独立的下游节点（如上文的 `execute_refund_node`）。
- **踩坑 2：在单个节点里写 `while True` + `interrupt()` 循环向用户反复追问。**
  - **原因**：每次恢复都会从头重放循环，导致重放次数呈平方级增长且极易错位。
  - **解法**：单节点只调用一次 `interrupt()`，校验不通过时通过条件边路由回自身节点重新触发。
- **踩坑 3：忘记传 `checkpointer` 或换了 `thread_id` 导致恢复失败。**
  - **解法**：`compile(checkpointer=...)` 是启用中断与记忆的硬前提；恢复时必须复用原 `thread_id`，且传给 `interrupt()` 与 `Command(resume=...)` 的载荷必须是可 JSON 序列化的基础类型。

## 五、分层课后练习

### 练习 1（基础）：给状态图加上“人工修改退款金额”能力
改造上文的 `human_approval_node`：主管在审批时除了“同意/驳回”，还可以输入一个**折中退款金额**（如 `adjusted_amount: 300.0`），恢复执行后用主管修改后的金额完成退款。

### 练习 2（进阶）：体验时间旅行（Time Travel）回滚
运行 `examples/12_langgraph_agent_demo.py` 或上述退款图，在流程结束后调用 `list(graph.get_state_history(config))` 打印每个历史检查点的 `checkpoint_id` 与 `next` 节点，选出进入审批前的检查点重新分叉执行一次“驳回”路径。

### 练习 3（架构思考）：设计生产级异步审批接口
在 FastAPI + PostgreSQL 架构中，前端用户发起退款请求触发 `interrupt()` 后 HTTP 连接不能一直卡住等待主管点击。请设计两个 REST 接口（提交工单 + 主管审批回调）的交互时序与 `PostgresSaver` 接入方式。

::: details 点击查看参考答案与设计思路

**练习 1 参考改动**
```python
def human_approval_node(state: RefundState) -> Command[Literal["execute_refund", "reject_notice"]]:
    decision = interrupt({
        "order_id": state["order_id"],
        "refund_amount": state["refund_amount"],
        "hint": "返回 approved(bool) 及可选 adjusted_amount(float)",
    })
    if decision.get("approved"):
        final_amount = decision.get("adjusted_amount", state["refund_amount"])
        return Command(
            update={"approval_status": "approved", "refund_amount": final_amount},
            goto="execute_refund",
        )
    return Command(update={"approval_status": "rejected"}, goto="reject_notice")
```

**练习 2 参考代码**
```python
history = list(graph.get_state_history(config))
for snap in history:
    print(snap.config["configurable"]["checkpoint_id"], "-> next:", snap.next)

# 找到停在 human_approval 之前的快照，用它的 config 分叉重跑
target_snap = next(s for s in history if "human_approval" in s.next)
forked = graph.invoke(
    Command(resume={"approved": False, "reason": "复核发现超期"}),
    config=target_snap.config,
)
```

**练习 3 生产异步审批接口设计**
1. **持久化初始化**：应用启动时用 `AsyncPostgresSaver.from_conn_string(DB_URI)` 初始化并执行 `await checkpointer.setup()`，编译为全局异步图 `graph = builder.compile(checkpointer=checkpointer)`。
2. **接口 1 `POST /api/refunds/start`**：生成唯一 `thread_id`（如工单号），调用 `result = await graph.ainvoke(payload, config={"configurable": {"thread_id": thread_id}})`。检测到 `"__interrupt__" in result` 时，立即向前端返回 `202 Accepted` 及 `thread_id`、`interrupt` 载荷，并向审批后台推送待办卡片，HTTP 请求直接释放。
3. **接口 2 `POST /api/refunds/{thread_id}/approve`**：主管在后台点击同意/驳回时调用该接口，后端校验主管权限后执行 `await graph.ainvoke(Command(resume=body.model_dump()), config={"configurable": {"thread_id": thread_id}})`，图从 PostgreSQL 恢复快照完成退款并推送最终结果通知。

:::
