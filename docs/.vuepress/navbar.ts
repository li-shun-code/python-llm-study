import { navbar } from "vuepress-theme-hope";

export default navbar([
  {
    text: "首页",
    link: "/",
  },
  {
    text: "Python 基础",
    link: "/python-basics/01-setup-and-first-code",
  },
  {
    text: "Java 面试",
    children: [
      {
        text: "☕ Java 后端高频面试题库（全 12 篇）",
        link: "/java-interview/00-overview",
      },
      {
        text: "🧱 Java 基础 / 集合 / JUC / JVM（01~04）",
        link: "/java-interview/01-java-basics",
      },
      {
        text: "⚙️ Spring / MySQL / Redis（05~07）",
        link: "/java-interview/05-spring-springboot",
      },
      {
        text: "🚀 分布式 / 系统设计 / 100 题速刷（08~10）",
        link: "/java-interview/08-mq-microservices",
      },
      {
        text: "🤖 2026 AI 时代新题 + 业务手撕与云原生（11~12）",
        link: "/java-interview/11-ai-era-new-questions",
      },
    ],
  },
  {
    text: "AI 大模型",
    children: [
      {
        text: "系统教程",
        children: [
          {
            text: "📚 AI Agent 通识教程（29 章可视化 + 题库）",
            link: "/agent-lab/guide",
          },
          {
            text: "① 大模型核心能力（06~11）",
            link: "/llm-core/06-llm-principles-and-tokens",
          },
          {
            text: "② RAG 知识库与查库（12~16）",
            link: "/rag-data/12-document-parsing",
          },
          {
            text: "③ Agent、框架与上线（17~24）",
            link: "/agent-ops/17-function-calling",
          },
        ],
      },
      {
        text: "综合实战与 AI 编码",
        children: [
          {
            text: "⚡ Vibe Coding：AI 编码实战课（全 6 讲）",
            link: "/vibe-coding/00-overview",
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
          {
            text: "🛠️ 8 大排坑手册与 ReAct 专题",
            link: "/agent-lab/llm-pitfalls-solutions",
          },
          {
            text: "📖 大模型黑话速查词典",
            link: "/python-basics/glossary",
          },
        ],
      },
    ],
  },
  {
    text: "Agent 教程",
    link: "/agent-lab/guide",
  },
  {
    text: "场景实验室",
    link: "/agent-lab/studio",
  },
  {
    text: "计算机基础",
    children: [
      {
        text: "🧱 图解数据结构与算法（全 15 讲）",
        link: "/data-structures/00-overview",
      },
      {
        text: "🌐 图解计算机网络（全 13 讲 · 动画 + Python）",
        link: "/computer-networks/00-overview",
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
