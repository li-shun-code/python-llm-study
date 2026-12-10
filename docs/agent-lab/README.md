---
title: Python Agent 场景实验室总览
---

# Python Agent 场景实验室（20 关现代智能体工程实战）

> 🚀 **[进入沉浸式三栏独立工作台（20 关完整体验 · 浅色/暗色切换 · 独立模型配置 · `#step01`~`#step20` 直达） →](./studio.md)**

本实验室对标现代 Agentic AI 工程体系（覆盖 Anthropic 五大工作流编排模式、长短期记忆、上下文工程、Agentic 混合检索、MCP 协议、Agent Hooks 拦截器、Harness 护栏与 LLM-as-a-Judge 自动化评测）。每一关都是一个完整的**四段式微实验**：

1. **A/B 翻车对照**：一键关闭本关护栏/机制，亲眼看它在生产中怎么翻车，再开启机制同屏对比修复效果。
2. **实时参数调优与真实状态**：拖动 `temperature`、`window_size`、`tokenBudget`、`threshold`、`max_steps`、`passScore`、`refundLimit` 等参数，并在记忆关卡中真实跨轮累积对话与用户画像。
3. **本地 Python 改 Bug 挑战**：内置纯浏览器 WebAssembly Python 沙盒（纯内存 Mock，**零联网、无需 API Key**），亲手修好真实工程坑并跑通 `assert` 才算过关。
4. **隐私安全承诺**：默认纯前端 JS 沙盒执行；若切换「直连真模型」，所有请求由你本机浏览器直接发往你配置的模型厂商，**密钥绝不经过任何第三方服务器**。

## 5 大弧线 · 20 关全景路线图

| 弧线 | 关卡 | 核心工程能力 | 优先级 |
| --- | --- | --- | --- |
| **弧线一 · 基础内核** | [01. 最小对话 MVP](/agent-lab/studio.html#step01) | 10 行代码接通大模型，掌控 `temperature` / `max_tokens` / `timeout` | A 必学 |
| **弧线一 · 基础内核** | [02. System Prompt 三层结构](/agent-lab/studio.html#step02) | 角色设定 + 越界拒答边界 + 输出格式约束 | A 必学 |
| **弧线一 · 基础内核** | [03. 强制 JSON 与格式自愈](/agent-lab/studio.html#step03) | 清洗脏文本 + Schema 校验 + 报错回喂自动重试闭环 | A 必学 |
| **弧线二 · 上下文、记忆与检索** | [04. 滑动窗口记忆](/agent-lab/studio.html#step04) | 真实多轮会话记忆与滑动窗口防爆窗裁剪 | A 必学 |
| **弧线二 · 上下文、记忆与检索** | [05. 长期记忆与用户画像](/agent-lab/studio.html#step05) | 跨会话事实抽取、持久化画像与冲突覆盖消解 | A 必学 |
| **弧线二 · 上下文、记忆与检索** | [06. 上下文工程与防腐烂](/agent-lab/studio.html#step06) | Token 预算分配、工具报文白名单瘦身与滚动摘要压缩 | A 必学 |
| **弧线二 · 上下文、记忆与检索** | [07. RAG 检索与防幻觉](/agent-lab/studio.html#step07) | 切块召回开卷作答 + 相似度阈值短路拒答 | A 必学 |
| **弧线二 · 上下文、记忆与检索** | [08. 混合检索与 Agentic RAG](/agent-lab/studio.html#step08) | 向量 + BM25 + RRF + Rerank + 闲聊跳过检索路由 | B 进阶 |
| **弧线三 · 工具、协议与 ReAct 核心** | [09. Function Calling 调工具](/agent-lab/studio.html#step09) | 白名单工具注册表 + 严格 Schema 参数校验 | A 必学 |
| **弧线三 · 工具、协议与 ReAct 核心** | [10. MCP 标准工具协议](/agent-lab/studio.html#step10) | `tools/list` 动态发现与跨 Server 热插拔调用 | A 必学 |
| **弧线三 · 工具、协议与 ReAct 核心** | [11. ReAct 思考-行动循环](/agent-lab/studio.html#step11) | 多步自主推理闭环 + `max_steps` 熔断保险丝 | A 必学 |
| **弧线三 · 工具、协议与 ReAct 核心** | [12. 深度思考与多模态核验](/agent-lab/studio.html#step12) | 推理草稿纸分离 + 多模态图文联合诊断 | B 进阶 |
| **弧线四 · 五大工作流编排模式** | [13. Prompt Chaining 与程序门禁](/agent-lab/studio.html#step13) | 拆解串行流水线 + 确定性 Gate 拦截防幻觉传导 | A 必学 |
| **弧线四 · 五大工作流编排模式** | [14. 并行化与多路投票共识](/agent-lab/studio.html#step14) | 并发分片降低延迟 + Quorum 多数投票降错判 | B 进阶 |
| **弧线四 · 五大工作流编排模式** | [15. Evaluator-Optimizer 反思闭环](/agent-lab/studio.html#step15) | 生成-挑刺-定向重写 + 达标早停与最大轮次保护 | B 进阶 |
| **弧线四 · 五大工作流编排模式** | [16. Orchestrator-Workers 多智能体](/agent-lab/studio.html#step16) | 总控拆解复合诉求 + 专岗并行执行与汇总 | B 进阶 |
| **弧线五 · Harness 护栏、Hooks 与评测上线** | [17. Agent Hooks 生命周期拦截](/agent-lab/studio.html#step17) | `preToolUse` 高危阻断 + `postToolUse` 全自动审计 | A 必学 |
| **弧线五 · Harness 护栏、Hooks 与评测上线** | [18. Harness 安全护栏与人工审批](/agent-lab/studio.html#step18) | 本地 PII 脱敏 + 提示词注入拦截 + 大额 HIL 审批 | A 必学 |
| **弧线五 · Harness 护栏、Hooks 与评测上线** | [19. 自动化评测与 LLM-as-a-Judge](/agent-lab/studio.html#step19) | 黄金回归测试集 + 多维打分 + 上线门禁防退化 | A 必学 |
| **弧线五 · Harness 护栏、Hooks 与评测上线** | [20. ToyHarness 全流程合体](/agent-lab/studio.html#step20) | 19 关能力合体，直通企业级智能客服终章 | A 必学 |

## 配套精讲与排坑指南

- [专题精讲：大白话搞懂 ReAct 循环与 Harness（马具工程）](./react-and-harness.md)
- [排坑手册：大模型应用 8 大常见问题与工程解决方案](./llm-pitfalls-solutions.md)
