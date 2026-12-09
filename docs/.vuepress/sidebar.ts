import { sidebar } from "vuepress-theme-hope";

export default sidebar({
  // 场景实验室：每个 MVP 独立成菜单项，不再目录套目录
  "/agent-lab/": [
    {
      text: "弧线一 · 基础内核",
      collapsible: false,
      children: [
        "01-chat-mvp.md",
        "02-prompt-layers.md",
        "03-json-guard.md",
      ],
    },
    {
      text: "弧线二 · 记忆与知识",
      collapsible: false,
      children: [
        "04-memory-window.md",
        "05-rag-anti-hallucination.md",
        "06-hybrid-rerank.md",
      ],
    },
    {
      text: "弧线三 · 工具与 ReAct",
      collapsible: false,
      children: [
        "07-function-calling.md",
        "08-react-loop.md",
        "09-thinking-multimodal.md",
      ],
    },
    {
      text: "弧线四 · Harness 与合体",
      collapsible: false,
      children: [
        "10-multi-agent-router.md",
        "11-harness-guardrails.md",
        "12-toy-harness-capstone.md",
      ],
    },
    {
      text: "专题精讲与排坑手册",
      collapsible: false,
      children: [
        "react-and-harness.md",
        "llm-pitfalls-solutions.md",
      ],
    },
  ],

  // 分区 1：只在进入 /python-basics/ 时显示本分区侧边栏
  "/python-basics/": [
    {
      text: "第一阶段：Python 与开发基石",
      collapsible: false,
      children: [
        "01-setup-and-first-code.md",
        "02-flow-and-data.md",
        "03-functions-files-and-web.md",
        "04-oop-errors-and-http.md",
        "05-pandas-and-git.md",
      ],
    },
    {
      text: "计算机基础必修加餐",
      collapsible: false,
      children: [
        "cs-data-structures.md",
        "cs-computer-networks.md",
      ],
    },
    {
      text: "新手急救与速查词典",
      collapsible: false,
      children: [
        "troubleshooting-guide.md",
        "glossary.md",
      ],
    },
  ],

  // 分区 2：只在进入 /llm-core/ 时显示大模型核心能力侧边栏
  "/llm-core/": [
    {
      text: "第二阶段：大模型核心能力",
      collapsible: false,
      children: [
        "06-llm-principles-and-tokens.md",
        "07-llm-api-and-streaming.md",
        "08-prompt-and-json.md",
        "09-thinking-and-multimodal.md",
        "10-ollama-and-dify.md",
        "11-streamlit-chat-ui.md",
      ],
    },
  ],

  // 分区 3：只在进入 /rag-data/ 时显示 RAG 与数据问答侧边栏
  "/rag-data/": [
    {
      text: "第三阶段：RAG 知识库与数据问答",
      collapsible: false,
      children: [
        "12-document-parsing.md",
        "13-embedding-and-chunking.md",
        "14-vector-db-and-rerank.md",
        "15-text2sql.md",
        "16-rag-eval-and-finetune.md",
      ],
    },
  ],

  // 分区 4：只在进入 /agent-ops/ 时显示 Agent、框架与工程上线侧边栏
  "/agent-ops/": [
    {
      text: "工具、记忆与主流框架",
      collapsible: true,
      children: [
        "17-function-calling.md",
        "18-memory-management.md",
        "19-agent-and-workflow.md",
        "20-langchain-and-langgraph.md",
        "21-multi-agent-and-skills.md",
        "22-mcp-intro.md",
      ],
    },
    {
      text: "安全、可观测性与上线",
      collapsible: true,
      children: [
        "23-safety-cost-and-trace.md",
        "24-testing-and-deploy.md",
      ],
    },
  ],

  // 分区 5：只在进入 /capstone/ 时显示智能客服从零实战侧边栏
  "/capstone/": [
    {
      text: "终章：从零实现企业级智能客服",
      collapsible: false,
      children: [
        "live-demo.md",
        "25-cs-overview-and-data.md",
        "26-cs-code-walkthrough.md",
        "27-cs-agent-and-ui.md",
        "28-cs-run-and-next-steps.md",
        "github-pages-guide.md",
      ],
    },
  ],

  // 分区 6：逻辑学导论（第15版）大白话精讲课程
  "/logic-101/": [
    {
      text: "课程导读与路线图",
      collapsible: false,
      children: [
        "00-overview.md",
      ],
    },
    {
      text: "第一部分：逻辑与语言（已上线）",
      collapsible: false,
      children: [
        "01-basic-concepts.md",
        "02-analyzing-arguments.md",
        "03-language-and-definitions.md",
        "04-fallacies.md",
      ],
    },
  ],
});
