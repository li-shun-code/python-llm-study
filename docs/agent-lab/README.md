---
title: ToyAgent 场景实验室与 AI Agent 通识教程总览
---

# ToyAgent 26 关场景实验室 & AI Agent 通识教程

本专区基于开源项目 [fuzhengwei/ToyAgent](https://github.com/fuzhengwei/ToyAgent)（Apache-2.0）与 [fuzhengwei/ai-agent-guide](https://github.com/fuzhengwei/ai-agent-guide)（Apache-2.0 / MIT）完整集成，并改造为 **100% 纯静态浏览器端引擎**，无需部署后端即可在 GitHub Pages 直接交互运行。

::: tip 立即开始
- **[打开 ToyAgent 26 关场景实验室 →](/agent-lab/studio.html)**（3D 学习地图 + 7 套主题 + 27 篇原理文章 + Java/Python/TS/Go/JS 五语言代码切换 + Mermaid 执行流程图 + 本地 Mock / 真模型直连）
- **[打开 AI Agent 通识教程（29 章可视化）→](/agent-lab/guide.html)**（30 篇渐进式章节 + 111 个交互动画 + 面试八股 + 模拟考试 + 阅读进度 + AI 学习助手）
:::

## ToyAgent 26 个渐进式场景地图

| 弧线 | 场景直达 | 接口类 | 核心增量能力 |
| --- | --- | --- | --- |
| **基础内核** | [01. 对话智能体](/agent-lab/studio.html#step01) | `ChatAgent` | 最小 MVP：接通模型 `chat(input)` |
| **基础内核** | [02. 提示词工程](/agent-lab/studio.html#step02) | `PromptAgent` | 系统提示词三层结构 |
| **基础内核** | [03. ReAct 智能体](/agent-lab/studio.html#step03) | `ReActAgent` | 思考-行动-观察循环 |
| **基础内核** | [04. 工具调用](/agent-lab/studio.html#step04) | `ToolCallAgent` | Function Calling 给模型装上手脚 |
| **记忆与知识** | [05. 记忆系统](/agent-lab/studio.html#step05) | `MemoryAgent` | 多轮记忆 + 上下文压缩 |
| **记忆与知识** | [06. 意图路由](/agent-lab/studio.html#step06) | `RouterAgent` | 意图识别 + 决策中枢 |
| **记忆与知识** | [07. RAG 检索增强](/agent-lab/studio.html#step07) | `RagAgent` | 检索增强生成，戴着资料说话 |
| **记忆与知识** | [08. LLM-Wiki 知识编译](/agent-lab/studio.html#step08) | `WikiAgent` | 知识编译一次、持久维护、增量沉淀 |
| **工具的进化** | [09. MCP 协议](/agent-lab/studio.html#step09) | `McpAgent` | 工具标准化接口 `tools/list` + `tools/call` |
| **工具的进化** | [10. 技能编排](/agent-lab/studio.html#step10) | `SkillAgent` | Skills L0/L1/L2 工具组合与复用 |
| **工具的进化** | [11. 工具注册表](/agent-lab/studio.html#step11) | `RegistryAgent` | `ToolDefinition` 协议：注册/发现/热注销 |
| **协作与派遣** | [12. 多智能体协作](/agent-lab/studio.html#step12) | `MultiAgent` | 规划-研究-写作-审查流水线 |
| **协作与派遣** | [13. 子代理](/agent-lab/studio.html#step13) | `SubagentAgent` | `spawn` 全新上下文 / `fork` 继承父会话 |
| **协作与派遣** | [14. A2A 协作](/agent-lab/studio.html#step14) | `A2AAgent` | Agent Card 名片发现 + `task_id` 跨代理协作 |
| **运行时与工程化** | [15. Loop 运行时](/agent-lab/studio.html#step15) | `LoopAgent` | 守卫 + 保险丝 + 兜底 |
| **运行时与工程化** | [16. 工作流状态机](/agent-lab/studio.html#step16) | `WorkflowAgent` | LangGraph 思想：节点 + 条件边 + 状态 |
| **运行时与工程化** | [17. ReAct 运行时](/agent-lab/studio.html#step17) | `RuntimeAgent` | turn/step 两级循环 + 上下文裁剪 + `TurnEndReason` |
| **运行时与工程化** | [18. 全流程智能体](/agent-lab/studio.html#step18) | `FullAgent` | 守卫 + 记忆 + ReAct + 工具 + 保险丝综合链路 |
| **人机协同与安全** | [19. 人工介入](/agent-lab/studio.html#step19) | `AskAgent` | `ask_user_question`：提问挂起 → 人工答复续跑 |
| **人机协同与安全** | [20. 审批门禁](/agent-lab/studio.html#step20) | `ApprovalAgent` | 风险分级 + 审批挂起 + 会话免审 + 超时拒绝 |
| **人机协同与安全** | [21. 沙箱纵深防御](/agent-lab/studio.html#step21) | `SandboxAgent` | 策略 / 黑名单 / 边界 / 规范化四层拦截 |
| **人机协同与安全** | [22. 事件溯源](/agent-lab/studio.html#step22) | `EventSourcedAgent` | JSONL 事件流 append-only + 回放投影重建状态 |
| **扩展与形态** | [23. 插件机制](/agent-lab/studio.html#step23) | `PluginAgent` | `AgentPlugin` 契约 + 隔离加载 + 批量注册/注销 |
| **扩展与形态** | [24. Hooks 钩子](/agent-lab/studio.html#step24) | `HooksAgent` | `before` 拦截改写 / `after` 脱敏审计 |
| **扩展与形态** | [25. CLI 智能体](/agent-lab/studio.html#step25) | `CliAgent` | 终端 REPL + 沙箱 Shell 执行器 |
| **扩展与形态** | [26. 定时工具](/agent-lab/studio.html#step26) | `ScheduleAgent` | 一次性 / 循环调度 + 事件日志落盘回看 |

## 配套专题与排坑手册

- [专题精讲：大白话搞懂 ReAct 循环与 Harness（马具工程）](/agent-lab/react-and-harness.md)
- [排坑手册：大模型应用 8 大常见问题与工程解决方案](/agent-lab/llm-pitfalls-solutions.md)
