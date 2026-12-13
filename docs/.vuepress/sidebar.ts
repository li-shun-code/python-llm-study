import { sidebar } from "vuepress-theme-hope";

export default sidebar({
  "/python-basics/": [
    {
      "text": "30-Days-Of-Python · 基础语法（Day 01~10）",
      "collapsible": false,
      "children": [
        "01-day.md",
        "02-day.md",
        "03-day.md",
        "04-day.md",
        "05-day.md",
        "06-day.md",
        "07-day.md",
        "08-day.md",
        "09-day.md",
        "10-day.md"
      ]
    },
    {
      "text": "30-Days-Of-Python · 函数与进阶（Day 11~20）",
      "collapsible": true,
      "children": [
        "11-day.md",
        "12-day.md",
        "13-day.md",
        "14-day.md",
        "15-day.md",
        "16-day.md",
        "17-day.md",
        "18-day.md",
        "19-day.md",
        "20-day.md"
      ]
    },
    {
      "text": "30-Days-Of-Python · 面向对象与 Web（Day 21~30）",
      "collapsible": true,
      "children": [
        "21-day.md",
        "22-day.md",
        "23-day.md",
        "24-day.md",
        "25-day.md",
        "26-day.md",
        "27-day.md",
        "28-day.md",
        "29-day.md",
        "30-day.md"
      ]
    }
  ],
  "/llm-core/": [
    {
      "text": "微软官方 · 生成式 AI 入门（00~11）",
      "collapsible": false,
      "children": [
        "00-course-setup.md",
        "01-introduction-to-genai.md",
        "02-exploring-and-comparing-different-llms.md",
        "03-using-generative-ai-responsibly.md",
        "04-prompt-engineering-fundamentals.md",
        "05-advanced-prompts.md",
        "06-text-generation-apps.md",
        "07-building-chat-applications.md",
        "08-building-search-applications.md",
        "09-building-image-applications.md",
        "10-building-low-code-ai-applications.md",
        "11-integrating-with-function-calling.md"
      ]
    }
  ],
  "/rag-data/": [
    {
      "text": "微软官方 · RAG、微调与工程进阶（12~21）",
      "collapsible": false,
      "children": [
        "12-designing-ux-for-ai-applications.md",
        "13-securing-ai-applications.md",
        "14-the-generative-ai-application-lifecycle.md",
        "15-rag-and-vector-databases.md",
        "16-open-source-models.md",
        "17-ai-agents.md",
        "18-fine-tuning.md",
        "19-slm.md",
        "20-mistral.md",
        "21-meta.md"
      ]
    }
  ],
  "/agent-ops/": [
    {
      "text": "微软官方 · AI 智能体基础与设计模式（00~09）",
      "collapsible": false,
      "children": [
        "00-course-setup.md",
        "01-intro-to-ai-agents.md",
        "02-explore-agentic-frameworks.md",
        "03-agentic-design-patterns.md",
        "04-tool-use.md",
        "05-agentic-rag.md",
        "06-building-trustworthy-agents.md",
        "07-planning-design.md",
        "08-multi-agent.md",
        "09-metacognition.md"
      ]
    },
    {
      "text": "微软官方 · 协议、记忆、生产与安全（10~18）",
      "collapsible": true,
      "children": [
        "10-ai-agents-production.md",
        "11-agentic-protocols.md",
        "12-context-engineering.md",
        "13-agent-memory.md",
        "14-microsoft-agent-framework.md",
        "15-browser-use.md",
        "16-deploying-scalable-agents.md",
        "17-creating-local-ai-agents.md",
        "18-securing-ai-agents.md"
      ]
    }
  ],
  "/agent-lab/": [
    {
      "text": "总览与交互工作台",
      "collapsible": false,
      "children": [
        "README.md",
        "studio.md"
      ]
    },
    {
      "text": "一 · 核心循环、工具与安全护栏（s01~s04）",
      "collapsible": false,
      "children": [
        "s01-agent-loop.md",
        "s02-tool-use.md",
        "s03-permission.md",
        "s04-hooks.md"
      ]
    },
    {
      "text": "二 · 规划、子代理、上下文与记忆（s05~s09）",
      "collapsible": false,
      "children": [
        "s05-todo-write.md",
        "s06-subagent.md",
        "s07-skill-loading.md",
        "s08-context-compact.md",
        "s09-memory.md"
      ]
    },
    {
      "text": "三 · 任务系统、后台调度与多智能体（s10~s14）",
      "collapsible": false,
      "children": [
        "s10-task-system.md",
        "s11-background-tasks.md",
        "s12-cron-scheduler.md",
        "s13-agent-teams.md",
        "s14-mcp-plugin.md"
      ]
    },
    {
      "text": "四 · Harness 合体与工作流运行时（s15~s17）",
      "collapsible": false,
      "children": [
        "s15-integrated-harness.md",
        "s16-workflow-runtime.md",
        "s17-goal-loop.md"
      ]
    }
  ],
  "/vibe-coding/": [
    {
      "text": "第一阶段 · 从零做出原型",
      "collapsible": false,
      "children": [
        "00-introduction.md",
        "01-learning-map.md",
        "02-ai-capabilities-through-games.md",
        "03-finding-great-idea.md",
        "04-introduction-to-ai-ide.md",
        "05-building-prototype.md",
        "06-integrating-ai-capabilities.md",
        "07-complete-project-practice.md",
        "08-common-errors.md"
      ]
    },
    {
      "text": "第二阶段 · 全栈工程与上线",
      "collapsible": false,
      "children": [
        "09-database-supabase.md",
        "10-ai-interface-code.md",
        "11-git-workflow.md",
        "12-deployment.md",
        "13-dify-knowledge-base.md"
      ]
    }
  ],
  "/data-structures/": [
    {
      "text": "第 2 章 · 复杂度分析",
      "collapsible": false,
      "children": [
        "01-01-exercises.md",
        "01-02-iteration_and_recursion.md",
        "01-03-performance_evaluation.md",
        "01-04-space_complexity.md",
        "01-05-summary.md",
        "01-06-time_complexity.md"
      ]
    },
    {
      "text": "第 3 章 · 数据结构",
      "collapsible": false,
      "children": [
        "02-01-basic_data_types.md",
        "02-02-character_encoding.md",
        "02-03-classification_of_data_structure.md",
        "02-04-exercises.md",
        "02-05-number_encoding.md",
        "02-06-summary.md"
      ]
    },
    {
      "text": "第 4 章 · 数组与链表",
      "collapsible": true,
      "children": [
        "03-01-array.md",
        "03-02-exercises.md",
        "03-03-linked_list.md",
        "03-04-list.md",
        "03-05-ram_and_cache.md",
        "03-06-summary.md"
      ]
    },
    {
      "text": "第 5 章 · 栈与队列",
      "collapsible": true,
      "children": [
        "04-01-deque.md",
        "04-02-exercises.md",
        "04-03-queue.md",
        "04-04-stack.md",
        "04-05-summary.md"
      ]
    },
    {
      "text": "第 6 章 · 哈希表",
      "collapsible": true,
      "children": [
        "05-01-exercises.md",
        "05-02-hash_algorithm.md",
        "05-03-hash_collision.md",
        "05-04-hash_map.md",
        "05-05-summary.md"
      ]
    },
    {
      "text": "第 7 章 · 树",
      "collapsible": true,
      "children": [
        "06-01-array_representation_of_tree.md",
        "06-02-avl_tree.md",
        "06-03-binary_search_tree.md",
        "06-04-binary_tree.md",
        "06-05-binary_tree_traversal.md",
        "06-06-exercises.md",
        "06-07-summary.md"
      ]
    },
    {
      "text": "第 8 章 · 堆",
      "collapsible": true,
      "children": [
        "07-01-build_heap.md",
        "07-02-exercises.md",
        "07-03-heap.md",
        "07-04-summary.md",
        "07-05-top_k.md"
      ]
    },
    {
      "text": "第 9 章 · 图",
      "collapsible": true,
      "children": [
        "08-01-exercises.md",
        "08-02-graph.md",
        "08-03-graph_operations.md",
        "08-04-graph_traversal.md",
        "08-05-summary.md"
      ]
    },
    {
      "text": "第 10 章 · 搜索",
      "collapsible": true,
      "children": [
        "09-01-binary_search.md",
        "09-02-binary_search_edge.md",
        "09-03-binary_search_insertion.md",
        "09-04-exercises.md",
        "09-05-replace_linear_by_hashing.md",
        "09-06-searching_algorithm_revisited.md",
        "09-07-summary.md"
      ]
    },
    {
      "text": "第 11 章 · 排序",
      "collapsible": true,
      "children": [
        "10-01-bubble_sort.md",
        "10-02-bucket_sort.md",
        "10-03-counting_sort.md",
        "10-04-exercises.md",
        "10-05-heap_sort.md",
        "10-06-insertion_sort.md",
        "10-07-merge_sort.md",
        "10-08-quick_sort.md",
        "10-09-radix_sort.md",
        "10-10-selection_sort.md",
        "10-11-sorting_algorithm.md",
        "10-12-summary.md"
      ]
    },
    {
      "text": "第 12 章 · 分治",
      "collapsible": true,
      "children": [
        "11-01-binary_search_recur.md",
        "11-02-build_binary_tree_problem.md",
        "11-03-divide_and_conquer.md",
        "11-04-exercises.md",
        "11-05-hanota_problem.md",
        "11-06-summary.md"
      ]
    },
    {
      "text": "第 13 章 · 回溯",
      "collapsible": true,
      "children": [
        "12-01-backtracking_algorithm.md",
        "12-02-exercises.md",
        "12-03-n_queens_problem.md",
        "12-04-permutations_problem.md",
        "12-05-subset_sum_problem.md",
        "12-06-summary.md"
      ]
    },
    {
      "text": "第 14 章 · 动态规划",
      "collapsible": true,
      "children": [
        "13-01-dp_problem_features.md",
        "13-02-dp_solution_pipeline.md",
        "13-03-edit_distance_problem.md",
        "13-04-exercises.md",
        "13-05-intro_to_dynamic_programming.md",
        "13-06-knapsack_problem.md",
        "13-07-summary.md",
        "13-08-unbounded_knapsack_problem.md"
      ]
    },
    {
      "text": "第 15 章 · 贪心",
      "collapsible": true,
      "children": [
        "14-01-exercises.md",
        "14-02-fractional_knapsack_problem.md",
        "14-03-greedy_algorithm.md",
        "14-04-max_capacity_problem.md",
        "14-05-max_product_cutting_problem.md",
        "14-06-summary.md"
      ]
    }
  ],
  "/computer-networks/": [
    {
      "text": "一 · 网络模型与底层通信",
      "collapsible": false,
      "children": [
        "01-osi-model.md",
        "02-tcp-ip.md",
        "03-mac-address.md",
        "04-frame-and-switches.md",
        "05-switches.md"
      ]
    },
    {
      "text": "二 · 网络层、IP 与路由",
      "collapsible": false,
      "children": [
        "06-ipv4.md",
        "07-subnet-mask.md",
        "08-subnetting-and-cidr.md",
        "09-arp.md",
        "10-routers-and-nat.md",
        "11-nat.md"
      ]
    },
    {
      "text": "三 · 传输层、应用层与安全排障",
      "collapsible": false,
      "children": [
        "12-tcp.md",
        "13-udp.md",
        "14-dns.md",
        "15-network-security.md",
        "16-troubleshooting.md"
      ]
    }
  ],
  "/capstone/": [
    {
      "text": "实战一：企业级智能客服（25~28）",
      "collapsible": false,
      "children": [
        "live-demo.md",
        "25-cs-overview-and-data.md",
        "26-cs-code-walkthrough.md",
        "27-cs-agent-and-ui.md",
        "28-cs-run-and-next-steps.md",
        "github-pages-guide.md"
      ]
    },
    {
      "text": "更多完整大模型应用案例（29~31）",
      "collapsible": false,
      "children": [
        "data-copilot-demo.md",
        "29-data-copilot-guide.md",
        "contract-audit-demo.md",
        "30-contract-audit-guide.md",
        "deep-research-demo.md",
        "31-deep-research-guide.md"
      ]
    }
  ],
  "/logic-101/": [
    {
      "text": "课程导读与逻辑史",
      "collapsible": false,
      "children": [
        "00-overview.md",
        "00-history-of-logic.md"
      ]
    },
    {
      "text": "第一部分：逻辑与语言",
      "collapsible": false,
      "children": [
        "01-basic-concepts.md",
        "02-analyzing-arguments.md",
        "03-language-and-definitions.md",
        "04-fallacies.md"
      ]
    },
    {
      "text": "第二部分 A 篇：三段论逻辑",
      "collapsible": false,
      "children": [
        "05-categorical-propositions.md",
        "06-categorical-syllogisms.md",
        "07-arguments-in-ordinary-language.md"
      ]
    }
  ]
});
