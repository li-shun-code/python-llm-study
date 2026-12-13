import { sidebar } from "vuepress-theme-hope";

export default sidebar({
  // 场景实验室：ToyAgent 26 关交互工作台 + AI Agent 29 章通识教程
  "/agent-lab/": [
    {
      text: "ToyAgent 实验室与通识教程",
      collapsible: false,
      children: [
        "README.md",
        "studio.md",
        "guide.md",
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
      collapsible: false,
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
      collapsible: false,
      children: [
        "23-safety-cost-and-trace.md",
        "24-testing-and-deploy.md",
      ],
    },
  ],

  // 分区 5：只在进入 /capstone/ 时显示综合大模型实战侧边栏
  "/capstone/": [
    {
      text: "实战一：企业级智能客服（25~28）",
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
    {
      text: "更多完整大模型应用案例（29~31）",
      collapsible: false,
      children: [
        "data-copilot-demo.md",
        "29-data-copilot-guide.md",
        "contract-audit-demo.md",
        "30-contract-audit-guide.md",
        "deep-research-demo.md",
        "31-deep-research-guide.md",
      ],
    },
  ],

  // 分区 6：计算机网络零基础 12 章完整课程
  "/computer-networks/": [
    {
      text: "课程导读与学习地图",
      collapsible: false,
      children: [
        "00-overview.md",
      ],
    },
    {
      text: "一 · 底层通信基石（第 1~3 章）",
      collapsible: false,
      children: [
        "01-what-is-network-and-performance.md",
        "02-physical-layer-and-media.md",
        "03-data-link-layer-mac-and-switch.md",
      ],
    },
    {
      text: "二 · 网络层与全球寻址（第 4~5 章）",
      collapsible: false,
      children: [
        "04-ip-binary-and-subnet-cidr.md",
        "05-arp-icmp-dhcp-and-routing.md",
      ],
    },
    {
      text: "三 · 传输层与可靠通信（第 6~8 章）",
      collapsible: false,
      children: [
        "06-ports-udp-and-reliable-transmission.md",
        "07-tcp-handshake-and-flow-control.md",
        "08-tcp-states-and-troubleshooting.md",
      ],
    },
    {
      text: "四 · 应用层与工程安全（第 9~12 章）",
      collapsible: false,
      children: [
        "09-dns-ftp-email-and-url-journey.md",
        "10-http-sse-websocket-and-evolution.md",
        "11-https-tls-and-network-security.md",
        "12-cors-nginx-socket-and-tools.md",
      ],
    },
  ],

  // 分区 7：逻辑学导论（第15版）完整重译课程
  "/logic-101/": [
    {
      text: "课程导读与逻辑史",
      collapsible: false,
      children: [
        "00-overview.md",
        "00-history-of-logic.md",
      ],
    },
    {
      text: "第一部分：逻辑与语言",
      collapsible: false,
      children: [
        "01-basic-concepts.md",
        "02-analyzing-arguments.md",
        "03-language-and-definitions.md",
        "04-fallacies.md",
      ],
    },
    {
      text: "第二部分 A 篇：三段论逻辑",
      collapsible: false,
      children: [
        "05-categorical-propositions.md",
        "06-categorical-syllogisms.md",
        "07-arguments-in-ordinary-language.md",
      ],
    },
  ],

  // 分区 8：数据结构独立课程（工程与面试双修 · Python 实操）
  "/data-structures/": [
    {
      text: "一、导读与基本功",
      collapsible: false,
      children: [
        "00-overview.md",
        "01-complexity.md",
      ],
    },
    {
      text: "二、线性结构（最高频）",
      collapsible: false,
      children: [
        "02-array-and-linked-list.md",
        "03-stack-and-queue.md",
        "04-hash-table.md",
        "05-string-matching.md",
      ],
    },
    {
      text: "三、树、堆与图（中高级分水岭）",
      collapsible: false,
      children: [
        "06-binary-tree.md",
        "07-balanced-tree-and-bplus.md",
        "08-heap-and-priority-queue.md",
        "09-graph.md",
      ],
    },
    {
      text: "四、查找、排序与工程实战",
      collapsible: false,
      children: [
        "10-search-and-sort.md",
        "11-engineering-patterns.md",
      ],
    },
    {
      text: "五、图解核心算法专题",
      collapsible: false,
      children: [
        "12-two-pointers-and-sliding-window.md",
        "13-backtracking-and-pruning.md",
        "14-dp-and-greedy.md",
      ],
    },
  ],

  // 分区 9：Vibe Coding（AI 编码实战课）
  "/vibe-coding/": [
    {
      text: "课程导读",
      collapsible: false,
      children: [
        "00-overview.md",
      ],
    },
    {
      text: "核心实战 5 讲",
      collapsible: false,
      children: [
        "01-tools-landscape.md",
        "02-spec-and-prompting.md",
        "03-context-and-rules.md",
        "04-debug-test-and-workflow.md",
        "05-security-and-pitfalls.md",
      ],
    },
  ],

  // 分区 10：Java 后端高频面试题库（导读 + 12 篇）
  "/java-interview/": [
    {
      text: "导读与 2026 刷题路线",
      collapsible: false,
      children: [
        "00-overview.md",
      ],
    },
    {
      text: "一 · Java 语言核心与虚拟机（01~04）",
      collapsible: false,
      children: [
        "01-java-basics.md",
        "02-collections.md",
        "03-concurrency-juc.md",
        "04-jvm.md",
      ],
    },
    {
      text: "二 · 主流框架与数据存储（05~07）",
      collapsible: false,
      children: [
        "05-spring-springboot.md",
        "06-mysql.md",
        "07-redis.md",
      ],
    },
    {
      text: "三 · 分布式、系统设计与 2026 新考法（08~12）",
      collapsible: false,
      children: [
        "08-mq-microservices.md",
        "09-system-design-scenarios.md",
        "10-rapid-review-100.md",
        "11-ai-era-new-questions.md",
        "12-hand-coding-and-cloud-native.md",
      ],
    },
  ],
});
