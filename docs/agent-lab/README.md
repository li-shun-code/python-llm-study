---
title: Python Agent 场景实验室总览
---

# Python Agent 场景实验室（12 关交互式实战）

> 🚀 **[进入沉浸式三栏独立工作台（支持浅色/暗色切换、独立模型配置、#step01~#step12 直达） →](./studio.md)**

每一关都不是静态动画，而是一个完整的**四段式微实验**：
1. **A/B 翻车对照**：一键关闭本关护栏/机制，亲眼看它怎么在生产中翻车，再开启机制对比修复效果。
2. **实时参数调优**：拖动 `temperature`、`window_size`、`threshold`、`max_steps`、`refundLimit` 等参数，立刻观察执行轨迹变化。
3. **本地 Python 改 Bug 挑战**：内置纯浏览器 WebAssembly Python 沙盒（使用本地内存 Mock，**零联网、无需 API Key**），修好工程坑并跑通 `assert` 才算真正掌握。
4. **隐私安全承诺**：默认纯前端 JS 沙盒执行；若切换「浏览器直连真模型」，请求由你本机浏览器直接发往你配置的模型厂商，**密钥绝不经过任何第三方服务器**。

| 弧线 | 关卡 | 核心能力 | 优先级 |
| --- | --- | --- | --- |
| **基础内核** | [01. 最小对话 MVP](./01-chat-mvp.md) | 10 行代码接通大模型一问一答与参数控制 | A 必学 |
| **基础内核** | [02. System Prompt 三层结构](./02-prompt-layers.md) | 角色 + 边界规则 + 格式约束 | A 必学 |
| **基础内核** | [03. 强制 JSON 与格式自愈](./03-json-guard.md) | 根治不按格式输出（清洗 + Pydantic + 重试） | A 必学 |
| **记忆与知识** | [04. 滑动窗口记忆](./04-memory-window.md) | 多轮对话连续记忆与防爆窗裁剪 | A 必学 |
| **记忆与知识** | [05. RAG 检索与防幻觉](./05-rag-anti-hallucination.md) | 开卷作答 + 相似度阈值兜底拒答 | A 必学 |
| **记忆与知识** | [06. 混合检索 + Rerank 精排](./06-hybrid-rerank.md) | 向量 + BM25 精确型号召回与 RRF 融合 | B 进阶 |
| **工具与 ReAct** | [07. Function Calling 调工具](./07-function-calling.md) | 白名单工具分发，让模型指挥 Python 查真实库 | A 必学 |
| **工具与 ReAct** | [08. ReAct 思考-行动循环](./08-react-loop.md) | 多步自主循环 + `max_steps` 熔断保险丝 | A 必学 |
| **工具与 ReAct** | [09. 深度思考与看图识字](./09-thinking-multimodal.md) | 推理草稿纸 + 多模态图文核验 | B 进阶 |
| **Harness 工程** | [10. Multi-Agent 路由协作](./10-multi-agent-router.md) | 前台复合意图分诊 + 专岗协作 | B 进阶 |
| **Harness 工程** | [11. Harness 护栏与人工审批](./11-harness-guardrails.md) | PII 隐私脱敏 + 大额退款 HIL 审批 | A 必学 |
| **Harness 工程** | [12. ToyHarness 全流程合体](./12-toy-harness-capstone.md) | 11 关能力合体，直通企业客服终章 | A 必学 |

## 配套精讲与排坑指南

- [专题精讲：大白话搞懂 ReAct 循环与 Harness（马具工程）](./react-and-harness.md)
- [排坑手册：大模型应用 8 大常见问题与工程解决方案](./llm-pitfalls-solutions.md)
