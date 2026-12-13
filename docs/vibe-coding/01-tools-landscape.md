---
title: 第 1 讲：2026 AI 编码工具全景与选型指南
order: 1
---

# 第 1 讲：2026 AI 编码工具全景与选型指南

> **本讲学习目标**
> 1. 面对市面上十几个爆火的 AI 编码工具，不再选择困难，一眼看懂它们分属哪两大阵营。
> 2. 清楚每个主流工具（Cursor、Claude Code、GitHub Copilot、Codex、Lovable、Bolt、v0 等）的真实强项与天花板。
> 3. 掌握个人开发者与小团队最香的 **“原型 + 工程”组合拳**。

---

## 1. 一张图看懂两大阵营：App Builder vs Coding Agent

市面上所有 Vibe Coding 工具，本质上只分两大类：

```mermaid
flowchart TB
    Root["2026 AI 编码工具全景"]
    Root --> A["阵营一：浏览器一键建站派 (App Builders)\n对话输入 → 直接生成并托管线上网址\n代表：Lovable / Bolt / v0 / Replit / AI Studio"]
    Root --> B["阵营二：源码掌控代理派 (Coding Agents & AI IDEs)\n直接读写本地代码仓库、跑命令行与测试\n代表：Cursor / Claude Code / Copilot / Codex / Antigravity CLI"]
```

### 阵营一：浏览器一键建站派（App Builders）—— 零环境，10 分钟出 Demo

适合**产品经理、设计师、完全不懂环境配置的零基础新手，或者想在 15 分钟内做出一个高颜值前端原型**的人。

| 工具 | 核心特点 | 最适合做什么 | 需要注意的天花板 |
| --- | --- | --- | --- |
| **Lovable** | 对话生成全栈 Web 应用，界面审美极佳，原生集成 Supabase 后端与一键发布 | 非技术创作者快速做 SaaS MVP、落地页、内部小工具 | 复杂自定义业务逻辑一旦超出模板路径，改起来容易反复拉扯；务必尽早同步到 GitHub |
| **Bolt (bolt.new)** | 浏览器内置 WebContainer 沙箱，支持实时跑 Node 全栈代码并预览 | 快速验证全栈交互原型、前端组件实验 | 项目文件变多后上下文容易膨胀，建议原型成型后导出到本地 IDE 接管 |
| **v0 (Vercel)** | Vercel 出品，擅长生成极高水准的 React / Next.js + Tailwind / shadcn UI | 快速画现代感极强的前端页面、后台仪表盘 UI | 极度侧重 Next.js 生态；注意别把服务端密钥误写进 `NEXT_PUBLIC_` 前缀变量 |
| **Replit Agent** | 云端一体化 IDE + 数据库 + 部署，全程不用装本地环境 | 从零到一云端写完并直接部署上线的小型应用 | 免费托管有限制，重度工程团队仍更偏好本地 Git + 自有 CI/CD |
| **Google AI Studio (Build)** | 直接用 Gemini 模型在浏览器里生成并预览交互式应用 | 零成本快速试错、结合 Gemini 多模态能力的交互 Demo | 适合快速验证创意，生产部署需迁出到常规代码仓库 |

### 阵营二：源码掌控代理派（Coding Agents & AI IDEs）—— 正经写工程的主力

适合**准备真正长期维护代码、做中大型项目、写后端/脚本/自动化测试**的开发者。它们的核心能力是：**直接读你的整个代码仓库、同时修改多个文件、自己在终端跑构建和测试并修复报错！**

| 工具 | 形态 | 2026 真实口碑与强项 | 最适合谁 |
| --- | --- | --- | --- |
| **Cursor** | AI 原生 IDE（基于 VS Code） | 综合体验最强的 AI 代码编辑器：Tab 补全丝滑、Composer 多文件重构强、`.cursorrules` / `AGENTS.md` 生态成熟 | 绝大多数日常开发者的主力编辑器 |
| **Claude Code** | 终端原生 Agent（CLI） | Stack Overflow 2026 调研中 Coding Agent 使用率第一（65.5%）；擅长跨多文件深度重构、跑命令验收、配合 Hooks 做确定性护栏 | 喜欢终端高效工作流、处理复杂多文件工程与架构重构的开发者 |
| **GitHub Copilot** | VS Code / JetBrains 插件 + 云端 Agent | 与 GitHub PR、Issue、团队权限无缝集成，起步价低，企业合规省心 | 已经在重度使用 VS Code + GitHub 的团队 |
| **OpenAI Codex** | CLI / 云端编码代理 | ChatGPT 订阅自带，擅长异步在沙箱里跑任务、修 Bug、提 PR | 已有 ChatGPT Plus/Pro 订阅、想并行派发多个独立任务的开发者 |
| **Antigravity CLI / Devin Desktop (原 Windsurf)** | 终端 Agent / Agentic IDE | 提供免费额度或深度代理式自动编辑体验，适合体验多代理工作流 | 想低成本尝鲜或对比多家模型代理能力的开发者 |

---

## 2. 怎么选？照着这张“30 秒决策表”直接拿走

1. **我完全没装过环境，只想 10 分钟做出一个能发给朋友点的网页**  
   → 直接用 **Lovable / Bolt / v0**。
2. **我要做一个真正长期迭代的个人项目或公司业务系统**  
   → 主力用 **Cursor**（可视化看 Diff、做微调最舒服）+ **Claude Code / Codex**（放终端里跑跨文件大改造和自动化测试）。
3. **最强实战组合拳（2026 独立开发者标配）**：
   - **第 1 步（0 → 0.5）**：用 **v0 / Lovable** 快速把首页、后台 UI 视觉稿聊出来，立刻点 **Sync to GitHub** 导出源码仓库；
   - **第 2 步（0.5 → 1.0）**：本地 `git clone` 下来，用 **Cursor + Claude Code** 接管，补齐真实后端接口、数据库、鉴权与自动化测试；
   - **第 3 步（统一规矩）**：在项目根目录放一份 **`AGENTS.md`**——因为现在主流 Coding Agent 基本都支持读取 `AGENTS.md`，换工具也不用重写项目说明书！

::: tip 工具重要，但“怎么指挥工具”更重要
2026 年大家普遍形成一个共识：**模型能力差距在缩小，真正拉开 10 倍效率差距的，是你的工作流（Harness）**——有没有先写规格、有没有给 AI 自动验收的测试命令、有没有管好上下文。下一讲我们立刻学最重要的一招：**规格驱动开发（SDD）**！
:::
