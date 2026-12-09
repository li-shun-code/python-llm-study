---
title: Python Agent 场景实验室总览
---

# Python Agent 场景实验室（12 关渐进式 MVP）

每一关都是一个独立的最小可运行 MVP，左侧目录直接点选任意一关即可在线试跑（默认零 Key Mock 剧本，也可切真模型），无需目录套目录。

| 弧线 | 关卡 | 核心能力 | 优先级 |
| --- | --- | --- | --- |
| **基础内核** | [01. 最小对话 MVP](./01-chat-mvp.md) | 10 行代码接通大模型一问一答 | A 必学 |
| **基础内核** | [02. System Prompt 三层结构](./02-prompt-layers.md) | 角色 + 边界规则 + 格式约束 | A 必学 |
| **基础内核** | [03. 强制 JSON 与格式自愈](./03-json-guard.md) | 根治不按格式输出（Pydantic + 报错自愈） | A 必学 |
| **记忆与知识** | [04. 滑动窗口记忆](./04-memory-window.md) | 多轮对话连续记忆与防爆窗裁剪 | A 必学 |
| **记忆与知识** | [05. RAG 检索与防幻觉](./05-rag-anti-hallucination.md) | 开卷作答 + 相似度阈值兜底拒答 | A 必学 |
| **记忆与知识** | [06. 混合检索 + Rerank 精排](./06-hybrid-rerank.md) | 向量 + BM25 精确型号召回与精排 | B 进阶 |
| **工具与 ReAct** | [07. Function Calling 调工具](./07-function-calling.md) | 让模型指挥 Python 查真实订单库 | A 必学 |
| **工具与 ReAct** | [08. ReAct 思考-行动循环](./08-react-loop.md) | 多步自主循环 + `max_steps` 熔断 | A 必学 |
| **工具与 ReAct** | [09. 深度思考与看图识字](./09-thinking-multimodal.md) | 推理草稿纸 + 多模态视觉核验 | B 进阶 |
| **Harness 工程** | [10. Multi-Agent 路由协作](./10-multi-agent-router.md) | 前台分诊 + 售前/售后专岗分工 | B 进阶 |
| **Harness 工程** | [11. Harness 护栏与人工审批](./11-harness-guardrails.md) | PII 隐私脱敏 + 大额退款 HIL 审批 | A 必学 |
| **Harness 工程** | [12. ToyHarness 全流程合体](./12-toy-harness-capstone.md) | 11 关能力合体，直通企业客服终章 | A 必学 |

## 配套精讲与排坑指南

- [专题精讲：大白话搞懂 ReAct 循环与 Harness（马具工程）](./react-and-harness.md)
- [排坑手册：大模型应用 8 大常见问题与工程解决方案](./llm-pitfalls-solutions.md)
