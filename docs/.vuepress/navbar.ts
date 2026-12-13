import { navbar } from "vuepress-theme-hope";

export default navbar([
  {
    text: "首页",
    link: "/",
  },
  {
    text: "Python 基础",
    link: "/python-basics/01-day",
  },
  {
    text: "AI 大模型",
    children: [
      {
        text: "微软官方开源课程",
        children: [
          {
            text: "① 生成式 AI 入门（00~11）",
            link: "/llm-core/00-course-setup",
          },
          {
            text: "② RAG、微调与工程进阶（12~21）",
            link: "/rag-data/12-designing-ux-for-ai-applications",
          },
          {
            text: "③ AI 智能体完整课程（00~18）",
            link: "/agent-ops/00-course-setup",
          },
        ],
      },
      {
        text: "Vibe Coding 与综合实战",
        children: [
          {
            text: "⚡ Easy-Vibe · AI 编码实战课",
            link: "/vibe-coding/00-introduction",
          },
          {
            text: "🚀 企业级智能客服实战（25~28）",
            link: "/capstone/live-demo",
          },
          {
            text: "📊 数语 Copilot · AI Text2SQL 问数",
            link: "/capstone/data-copilot-demo",
          },
          {
            text: "⚖️ 法盾 Audit · AI 合同审查与风控",
            link: "/capstone/contract-audit-demo",
          },
          {
            text: "🔬 智研 Studio · 多智能体深度研报",
            link: "/capstone/deep-research-demo",
          },
        ],
      },
    ],
  },
  {
    text: "Agent 实验室",
    children: [
      {
        text: "🧪 从 0 到 1 构建 Agent Harness（17 讲）",
        link: "/agent-lab/",
      },
      {
        text: "🚀 沉浸式交互工作台（ToyAgentStudio）",
        link: "/agent-lab/studio",
      },
    ],
  },
  {
    text: "计算机基础",
    children: [
      {
        text: "🧱 《Hello 算法》图解数据结构与算法",
        link: "/data-structures/01-01-exercises",
      },
      {
        text: "🌐 图解计算机网络（全 16 讲）",
        link: "/computer-networks/01-osi-model",
      },
    ],
  },
  {
    text: "通识思维",
    children: [
      {
        text: "🧠 逻辑学导论（第15版）精讲",
        link: "/logic-101/00-overview",
      },
    ],
  },
]);
