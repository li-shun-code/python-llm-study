---
title: 场景实验室总览（20 关交互工作台）
---

# Agent 场景实验室（20 关渐进式工作台）

这里把现代大模型应用与 Agent 工程拆成 **5 条能力弧线、20 个可交互实验关卡**——从 10 行最小对话 MVP 起步，逐关叠加 System Prompt、JSON 自愈、滑动窗口记忆、长期画像、上下文压缩、混合 RAG、Function Calling、MCP、ReAct、工作流编排、Hooks、Harness 护栏与自动化评测。

::: tip 立即开始动手实验
**[打开 20 关场景实验室交互工作台 →](/agent-lab/studio.html)**

每一关均支持：
- **本地沙盒 / 浏览器直连真模型**：默认零配置秒跑；配置 DeepSeek / 通义千问 / OpenAI / 本地 Ollama 后可由本机浏览器直连真实 SSE 流式接口（密钥仅存本地 `localStorage`）。
- **机制开启 vs 翻车对照（A/B 实验）**：一键并排对比「裸奔翻车」与「工程护栏生效」的真实差异。
- **执行轨迹与 HTTP/SSE 报文透视**：逐步查看每一步状态变化与底层 JSON / SSE 数据流。
- **Python / Java / JavaScript 多语言源码 + 浏览器本地改 Bug 挑战 + 面试问答与自测**。
:::

## 20 关能力演进地图

| 弧线 | 关卡直达 | 核心增量能力 | 建议优先级 |
| --- | --- | --- | --- |
| **弧线一 · 基础内核** | [01. 最小对话 MVP](/agent-lab/studio.html#step01) | 判空 + 超时保护，`temperature` / `max_tokens` 控制 | A 必学 |
| **弧线一 · 基础内核** | [02. System Prompt 三层结构](/agent-lab/studio.html#step02) | 角色设定 + 越界拒答边界 + 输出格式契约 | A 必学 |
| **弧线一 · 基础内核** | [03. 强制 JSON 与格式自愈](/agent-lab/studio.html#step03) | 脏外壳清洗 + Schema 校验 + 报错回喂重试闭环 | A 必学 |
| **弧线二 · 上下文、记忆与检索** | [04. 滑动窗口短期记忆](/agent-lab/studio.html#step04) | 真实多轮会话状态维护与滑动窗口防爆窗裁剪 | A 必学 |
| **弧线二 · 上下文、记忆与检索** | [05. 长期画像记忆与冲突更新](/agent-lab/studio.html#step05) | 跨会话事实抽取、持久化画像与冲突覆盖消解 | A 必学 |
| **弧线二 · 上下文、记忆与检索** | [06. 上下文工程与 Token 预算压缩](/agent-lab/studio.html#step06) | Token 预算分配、工具报文白名单瘦身与滚动摘要 | A 必学 |
| **弧线二 · 上下文、记忆与检索** | [07. RAG 检索与防幻觉](/agent-lab/studio.html#step07) | 文档重叠切块召回 + 相似度阈值短路拒答 | A 必学 |
| **弧线二 · 上下文、记忆与检索** | [08. 混合检索 + Rerank 与 Agentic RAG](/agent-lab/studio.html#step08) | 向量 + BM25 + RRF + Rerank + 闲聊跳过检索路由 | B 进阶 |
| **弧线三 · 工具、协议与 ReAct 核心** | [09. Function Calling 白名单调工具](/agent-lab/studio.html#step09) | 白名单工具注册表 + 严格 Schema 参数校验 | A 必学 |
| **弧线三 · 工具、协议与 ReAct 核心** | [10. MCP 标准化工具协议](/agent-lab/studio.html#step10) | `tools/list` 动态发现与跨 Server 热插拔调用 | A 必学 |
| **弧线三 · 工具、协议与 ReAct 核心** | [11. ReAct 思考-行动-观察循环](/agent-lab/studio.html#step11) | 多步自主推理闭环 + `max_steps` 熔断保险丝 | A 必学 |
| **弧线三 · 工具、协议与 ReAct 核心** | [12. 推理模型与多模态视觉](/agent-lab/studio.html#step12) | `reasoning_content` 草稿纸分离 + 图文联合诊断 | B 进阶 |
| **弧线四 · 五大工作流编排模式** | [13. Prompt Chaining 链式流水线与门禁](/agent-lab/studio.html#step13) | 拆解串行流水线 + 确定性 Gate 拦截防幻觉传导 | A 必学 |
| **弧线四 · 五大工作流编排模式** | [14. Parallelization 并行分片与投票共识](/agent-lab/studio.html#step14) | 并发分片降低延迟 + Quorum 多数投票降错判 | B 进阶 |
| **弧线四 · 五大工作流编排模式** | [15. Evaluator-Optimizer 反思自检循环](/agent-lab/studio.html#step15) | 生成-挑刺-定向重写 + 达标早停与最大轮次保护 | A 必学 |
| **弧线四 · 五大工作流编排模式** | [16. Multi-Agent 路由与主管-工人编排](/agent-lab/studio.html#step16) | 总控拆解复合诉求 + 专岗并行执行与统一汇总 | B 进阶 |
| **弧线五 · Harness 护栏、Hooks 与评测上线** | [17. Agent Hooks 生命周期拦截器](/agent-lab/studio.html#step17) | `preToolUse` 高危阻断 + `postToolUse` 全自动审计 | A 必学 |
| **弧线五 · Harness 护栏、Hooks 与评测上线** | [18. Harness 护栏：PII 脱敏与 HIL 人工审批](/agent-lab/studio.html#step18) | 本地 PII 脱敏 + 提示词注入拦截 + 大额人工审批 | A 必学 |
| **弧线五 · Harness 护栏、Hooks 与评测上线** | [19. 自动化评测与 LLM-as-a-Judge](/agent-lab/studio.html#step19) | 黄金回归测试集 + 多维打分 + 上线门禁防退化 | A 必学 |
| **弧线五 · Harness 护栏、Hooks 与评测上线** | [20. ToyHarness 全流程合体（终章）](/agent-lab/studio.html#step20) | 19 关能力合体，直通企业级智能客服实战终章 | A 必学 |

## 配套专题与排坑手册

- [专题精讲：大白话搞懂 ReAct 循环与 Harness（马具工程）](/agent-lab/react-and-harness.md)
- [排坑手册：大模型应用 8 大常见问题与工程解决方案](/agent-lab/llm-pitfalls-solutions.md)
