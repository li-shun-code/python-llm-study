import { navbar } from "vuepress-theme-hope";

export default navbar([
  {
    text: "首页",
    link: "/",
  },
  {
    text: "系统教程",
    children: [
      {
        text: "① Python 与开发基石（01~05）",
        link: "/python-basics/01-setup-and-first-code",
      },
      {
        text: "💻 数据结构与计算机网络（必修加餐）",
        link: "/python-basics/cs-data-structures",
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
    text: "场景实验室",
    link: "/agent-lab/01-chat-mvp",
  },
  {
    text: "排坑指南",
    link: "/agent-lab/llm-pitfalls-solutions",
  },
  {
    text: "逻辑学导论",
    link: "/logic-101/00-overview",
  },
  {
    text: "智能客服实战",
    link: "/capstone/live-demo",
  },
]);
