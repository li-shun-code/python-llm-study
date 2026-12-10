---
title: 课程导读：什么是 Vibe Coding（AI 编码）？
order: 0
---

# 课程导读：什么是 Vibe Coding（AI 编码实战课）

> **为什么专门开一门 Vibe Coding 课？**
> 2025 年以来，软件开发发生了过去 20 年最大的一次范式转移：写代码从“逐行手敲语法”，变成了**“用自然语言定义目标、拆解规格、指挥 AI 编码代理（Coding Agent）写代码并做工程验收”**。
> 但现实是：很多人用 AI 写代码，**前 30 分钟爽飞了，第 3 天代码直接烂尾改不动，上线还爆出密钥泄露或越权漏洞**。
> 这套课程整理了全球一线团队与官方文档（Andrej Karpathy、Claude Code 官方最佳实践、Spec-Driven Development、USENIX Security / Veracode 安全研究等）的核心方法论，教你**从“盲目凭感觉写原型”升级到“能稳定交付生产项目的 AI 编码工程”**。

## 1. 先搞懂概念：什么是真正的 Vibe Coding？

2025 年 2 月，OpenAI 联合创始人 **Andrej Karpathy** 提出了 **Vibe Coding（氛围编程）** 这个词。他的原话大意是：
> “一种全新的编程方式——完全顺着感觉走，拥抱指数级效率提升，甚至忘记代码本身的存在。”

但在真实工程里，业界（如 Google Cloud、独立开发者 Simon Willison 等）很快就划出了一条极其重要的**分界线**：

| 维度 | 纯 Vibe Coding（氛围原型派） | 负责任的 AI 编码 / Agentic Engineering（工程实战派） |
| --- | --- | --- |
| **核心做法** | 全靠聊天让 AI 写代码，不看源码，报错就把错误信息原样贴回去让 AI 修 | 把 AI 当成超强结对程序员/执行代理：人负责定规格、拆任务、审 Diff、跑测试与把控安全 |
| **最适合场景** | 周末灵感小工具、一次性脚本、快速演示给老板/客户看的 UI 原型 | 真正要给用户用、连真实数据库、涉及登录支付、需要长期维护的项目 |
| **最大优势** | 极速出活，几分钟就能把脑海里的想法变成能点的网页 | 兼顾 3~5 倍开发提速 + 代码可控、可维护、不埋安全雷 |
| **最大风险** | 一旦功能变复杂，容易陷入“改好 A 搞坏 B”的死循环，且暗藏严重安全漏洞 | 需要前期多花 10 分钟写清规格（Spec）和规则文件（`AGENTS.md`） |

::: tip 一句话记住本课程的核心心法
**做原型可以 100% 放飞 Vibe Coding；但只要项目准备长期迭代或连接真实用户数据，就必须升级为「规格驱动 + 上下文工程 + 自动验收 + 安全安检」的 AI 工程工作流！**
:::

## 2. 本课程 6 讲完整学习路线图

```mermaid
flowchart LR
    C1["第 1 讲\n工具全景与选型\nApp Builder vs Coding Agent"]
    C2["第 2 讲\n规格驱动开发 SDD\n先写 Spec 再写代码"]
    C3["第 3 讲\n上下文与规则工程\nAGENTS.md + 确定性护栏"]
    C4["第 4 讲\n闭环测试与 Debug\n让 AI 自己跑验收"]
    C5["第 5 讲\n安全天坑与上线安检\n防投毒/越权/密钥泄露"]
    C1 --> C2 --> C3 --> C4 --> C5
```

- **[第 1 讲：2026 AI 编码工具全景与选型指南](/vibe-coding/01-tools-landscape.md)**：彻底分清「浏览器一键生成派」（Lovable / Bolt / v0 / Replit）与「源码掌控 Agent 派」（Cursor / Claude Code / Copilot / Codex / Antigravity CLI），并给出最强组合拳。
- **[第 2 讲：别直接让 AI 写代码！先学规格驱动开发（SDD）](/vibe-coding/02-spec-and-prompting.md)**：掌握 `Specify → Plan → Break down → Implement` 四步法，学会写带 **Non-Goals（明确不做什么）** 的高质量 Spec 模板。
- **[第 3 讲：上下文工程：`AGENTS.md` / `CLAUDE.md` 与确定性护栏](/vibe-coding/03-context-and-rules.md)**：学会用最短的规则文件告诉 AI “看代码看不到的项目规矩”，分清“口头叮嘱（非确定性）”与“工具强制卡点（确定性）”，彻底告别 Context Rot（越聊越笨）。
- **[第 4 讲：闭环验证：让 AI 自己跑测试、抓 Bug 与 Git 救命流](/vibe-coding/04-debug-test-and-workflow.md)**：把“AI 觉得写完了”变成“测试和构建真正跑通了”，同时识破“AI 写假测试糊弄人”的陷阱。
- **[第 5 讲：上线前必看：Vibe Coding 六大安全天坑与安检清单](/vibe-coding/05-security-and-pitfalls.md)**：用真实安全研究数据拆解幻觉包名投毒（Slopsquatting）、越权（IDOR）、前端密钥泄露、越改越烂等致命坑，附 10 项上线安检表与通关自测。

## 3. 本课程参考的权威公开资料

- [Google Cloud: Vibe Coding Explained — Tools and Guides](https://cloud.google.com/discover/what-is-vibe-coding)
- [Claude Code Official Docs: Best Practices for Claude Code](https://code.claude.com/docs/en/best-practices)
- [Nimbalyst: Spec-Driven Development with Coding Agents](https://nimbalyst.com/blog/spec-driven-development-with-coding-agents/)
- [Tweag: Agentic Coding Handbook — Vibe Coding Philosophy](https://tweag.github.io/agentic-coding-handbook/VIBE_CODING/)
- [Appwrite & VibeReady: Best Vibe Coding Tools in 2026 Comparison](https://appwrite.io/blog/post/comparing-vibe-coding-tools)
- [Arnica & Cycode: Vibe Coding Security Risks You Can't Ignore (2026)](https://www.arnica.io/blog/vibe-coding-security-risks)
