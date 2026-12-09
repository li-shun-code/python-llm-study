import { navbar } from "vuepress-theme-hope";

export default navbar([
  {
    text: "首页",
    link: "/",
  },
  {
    text: "AI 大模型",
    children: [
      {
        text: "系统教程（01~24）",
        children: [
          {
            text: "① Python 与开发基石（01~05）",
            link: "/python-basics/01-setup-and-first-code",
          },
          {
            text: "② 大模型核心能力（06~11）",
            link: "/llm-core/06-llm-principles-and-tokens",
          },
          {
            text: "③ RAG 知识库与查库（12~16）",
            link: "/rag-data/12-document-parsing",
          },
          {
            text: "④ Agent、框架与上线（17~24）",
            link: "/agent-ops/17-function-calling",
          },
        ],
      },
      {
        text: "综合实战与速查",
        children: [
          {
            text: "🚀 企业级智能客服实战（25~28）",
            link: "/capstone/live-demo",
          },
          {
            text: "🛠️ 8 大排坑手册与 ReAct 专题",
            link: "/agent-lab/llm-pitfalls-solutions",
          },
          {
            text: "📖 报错急救与黑话词典",
            link: "/python-basics/troubleshooting-guide",
          },
        ],
      },
    ],
  },
  {
    text: "场景实验室",
    link: "/agent-lab/01-chat-mvp",
  },
  {
    text: "计算机基础",
    children: [
      {
        text: "🧱 图解数据结构与算法（全 15 讲）",
        link: "/data-structures/00-overview",
      },
      {
        text: "🌐 计算机网络实战课（全 9 讲）",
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
