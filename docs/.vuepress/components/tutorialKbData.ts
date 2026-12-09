export interface KBChunk {
  id: string;
  title: string;
  stage: string;
  path: string;
  keywords: string[];
  summary: string;
}

export const TUTORIAL_KB: KBChunk[] = [
  {
    id: "01",
    title: "01. 环境搭建与第一行代码",
    stage: "Python 基石",
    path: "/python-basics/01-setup-and-first-code.html",
    keywords: ["安装", "python", "vscode", "venv", "虚拟环境", "pip", "print", "变量", "字符串"],
    summary: "介绍从零安装 Python 3.11+、VS Code、创建 venv 虚拟环境隔离依赖，以及写出第一行 print 和变量字符串操作。",
  },
  {
    id: "02",
    title: "02. 流程控制与数据结构",
    stage: "Python 基石",
    path: "/python-basics/02-flow-and-data.html",
    keywords: ["if", "else", "for", "while", "列表", "list", "字典", "dict", "json", "循环"],
    summary: "用生活例子讲透 if/else 条件判断、for/while 循环，以及大模型开发最高频的列表（list）与字典（dict）嵌套结构。",
  },
  {
    id: "03",
    title: "03. 函数、读文件、异步并发与第一个网页接口",
    stage: "Python 基石",
    path: "/python-basics/03-functions-files-and-web.html",
    keywords: ["def", "函数", "open", "文件", "async", "await", "异步", "fastapi", "uvicorn"],
    summary: "学会封装 def 函数、with open 读写本地文档、用点奶茶动画理解 async/await 异步并发，并跑起第一个 FastAPI 接口。",
  },
  {
    id: "04",
    title: "04. 类与对象、异常处理与网络请求",
    stage: "Python 基石",
    path: "/python-basics/04-oop-errors-and-http.html",
    keywords: ["class", "类", "对象", "try", "except", "异常", "httpx", "requests", "pydantic"],
    summary: "用模具与饼干讲懂 class 与对象、用 try/except 防止程序崩溃、用 httpx 调网络接口，以及用 Pydantic 做数据安检。",
  },
  {
    id: "05",
    title: "05. Pandas 表格处理与 Git 协作基础",
    stage: "Python 基石",
    path: "/python-basics/05-pandas-and-git.html",
    keywords: ["pandas", "excel", "csv", "清洗", "去重", "git", "github", "commit", "push"],
    summary: "学会用 Pandas 读写和清洗 Excel/CSV 做知识库与测试集，掌握 git init/add/commit/push 5 条高频存档命令。",
  },
  {
    id: "06",
    title: "06. 大模型原理、Token 与采样参数",
    stage: "大模型核心",
    path: "/llm-core/06-llm-principles-and-tokens.html",
    keywords: ["token", "温度", "temperature", "top_p", "采样", "幻觉", "原理", "上下文窗口"],
    summary: "用文字接龙讲懂大模型工作原理、Token 计费单位，以及 Temperature（温度）与 Top-P 参数如何影响 AI 回答稳定度。",
  },
  {
    id: "07",
    title: "07. API 调用、流式输出与多模型切换",
    stage: "大模型核心",
    path: "/llm-core/07-llm-api-and-streaming.html",
    keywords: ["api", "openai", "deepseek", "通义千问", "stream", "流式", "sse", "base_url", "key"],
    summary: "学会用统一 OpenAI 兼容格式调用 DeepSeek/通义千问，掌握 stream=True 打字机流式输出与 .env 密钥保护。",
  },
  {
    id: "08",
    title: "08. 提示词工程与结构化 JSON 输出",
    stage: "大模型核心",
    path: "/llm-core/08-prompt-and-json.html",
    keywords: ["prompt", "提示词", "system", "few-shot", "json", "结构化", "提示词注入"],
    summary: "掌握高情商 System Prompt 四要素、Few-shot 举例法、强制返回合法 JSON 给代码解析，以及防范提示词注入套话。",
  },
  {
    id: "09",
    title: "09. 推理模型（Thinking）与多模态实战",
    stage: "大模型核心",
    path: "/llm-core/09-thinking-and-multimodal.html",
    keywords: ["推理模型", "thinking", "deepseek-r1", "reasoning_content", "多模态", "图片", "ocr", "base64", "发票"],
    summary: "对比普通对话模型与推理模型（如 DeepSeek-R1）的 Prompt 写法差异，并实战把图片转 Base64 让多模态模型看图识字。",
  },
  {
    id: "10",
    title: "10. 本地免费跑模型（Ollama）与低代码平台（Dify）",
    stage: "大模型核心",
    path: "/llm-core/10-ollama-and-dify.html",
    keywords: ["ollama", "本地部署", "开源模型", "免费", "dify", "coze", "扣子", "低代码"],
    summary: "3 分钟用 Ollama 在自己电脑零费用跑开源大模型（兼容 OpenAI 接口 localhost:11434/v1），以及 Dify/Coze 与写代码的选型对比。",
  },
  {
    id: "11",
    title: "11. 30 行代码搭 AI 聊天界面（Streamlit）",
    stage: "大模型核心",
    path: "/llm-core/11-streamlit-chat-ui.html",
    keywords: ["streamlit", "gradio", "聊天界面", "网页", "ui", "session_state", "write_stream"],
    summary: "零前端基础用 30 行纯 Python + Streamlit 搭出带历史记录与打字机流式输出的 AI 聊天网页，并对比 Streamlit/Gradio/FastAPI。",
  },
  {
    id: "12",
    title: "12. 真实文档解析：PDF、Word、Excel 与表格处理",
    stage: "RAG 与查库",
    path: "/rag-data/12-document-parsing.html",
    keywords: ["pdf", "word", "docx", "excel", "表格", "pymupdf", "docling", "mineru", "扫描件"],
    summary: "解决双栏 PDF、跨页表格和扫描件解析难题，选型 PyMuPDF/Docling/MinerU，把杂乱文档洗成干净 Markdown 再入库。",
  },
  {
    id: "13",
    title: "13. 文本切分（Chunking）与向量化（Embedding）",
    stage: "RAG 与查库",
    path: "/rag-data/13-embedding-and-chunking.html",
    keywords: ["rag", "embedding", "向量", "chunk", "切块", "重叠", "overlap", "余弦相似度", "开卷考试"],
    summary: "用开卷考试类比秒懂 RAG 原理，掌握文档按段落切块 + 重叠窗口（Overlap）以及把文字变成向量坐标找相似内容。",
  },
  {
    id: "14",
    title: "14. 向量数据库、混合检索与 Rerank 重排序实战",
    stage: "RAG 与查库",
    path: "/rag-data/14-vector-db-and-rerank.html",
    keywords: ["chroma", "向量数据库", "bm25", "混合搜索", "rrf", "rerank", "重排序", "精排", "metadata"],
    summary: "上手 Chroma 本地向量库与 metadata 分类过滤，掌握语义 + BM25 混合搜索、RRF 融合以及二阶段 Rerank 精排实战。",
  },
  {
    id: "15",
    title: "15. Text2SQL：用大白话直接查表格和数据库",
    stage: "RAG 与查库",
    path: "/rag-data/15-text2sql.html",
    keywords: ["text2sql", "sql", "sqlite", "mysql", "数据库", "统计", "汇总", "只读", "安全护栏"],
    summary: "讲清 RAG 查文档 vs Text2SQL 精准算账统计的分工，实战把中文大白话安全转成只读 SELECT SQL 并防止删库。",
  },
  {
    id: "16",
    title: "16. RAG 调优、自动打分与「RAG vs 微调（LoRA）」选型",
    stage: "RAG 与查库",
    path: "/rag-data/16-rag-eval-and-finetune.html",
    keywords: ["评测", "打分", "改写", "拒答", "微调", "lora", "fine-tuning", "选型"],
    summary: "掌握检索/生成两步排错法、问题改写、拒答阈值、LLM 自动阅卷打分，以及 Prompt、RAG 与 LoRA 微调的选型决策。",
  },
  {
    id: "17",
    title: "17. Function Calling —— 让 AI 学会查真实数据",
    stage: "Agent 与上线",
    path: "/agent-ops/17-function-calling.html",
    keywords: ["function calling", "工具调用", "tools", "schema", "查订单", "闭环"],
    summary: "掌握 Function Calling 协议，给大模型写工具说明书（JSON Schema），让 AI 决定何时调用 Python 函数查订单办业务。",
  },
  {
    id: "18",
    title: "18. 多轮对话记忆管理（滑动窗口与摘要压缩）",
    stage: "Agent 与上线",
    path: "/agent-ops/18-memory-management.html",
    keywords: ["memory", "记忆", "多轮对话", "滑动窗口", "摘要", "session", "省钱"],
    summary: "解决 AI 健忘与上下文超长费钱问题，掌握滑动窗口保留最近 N 轮 + 旧对话摘要压缩 + 按 session_id 隔离多用户。",
  },
  {
    id: "19",
    title: "19. Agent 核心循环（ReAct）与工作流编排",
    stage: "Agent 与上线",
    path: "/agent-ops/19-agent-and-workflow.html",
    keywords: ["agent", "智能体", "react", "思考", "行动", "循环", "工作流", "workflow"],
    summary: "理解 Thought → Action → Observation 自主思考循环，学会设置最大步数防止死循环，以及何时用固定工作流 vs 自由 Agent。",
  },
  {
    id: "20",
    title: "20. 主流框架实战：LangChain 1.x 与 LangGraph 状态图",
    stage: "Agent 与上线",
    path: "/agent-ops/20-langchain-and-langgraph.html",
    keywords: ["langchain", "langgraph", "stategraph", "状态图", "人工审批", "human-in-the-loop", "interrupt"],
    summary: "掌握 LangGraph 的 State、Node、条件边与 Human-in-the-Loop 人工审批断点，在大额退款等敏感动作前暂停等人工确认。",
  },
  {
    id: "21",
    title: "21. 多智能体协作（Multi-Agent）与 Agent Skills",
    stage: "Agent 与上线",
    path: "/agent-ops/21-multi-agent-and-skills.html",
    keywords: ["multi-agent", "多智能体", "supervisor", "分工", "skills", "skill.md", "a2a"],
    summary: "学会 Supervisor 主管派单与多专员分工协作，理解 2026 前沿标准 Agent Skills（SKILL.md 能力打包）和 A2A 协议。",
  },
  {
    id: "22",
    title: "22. MCP 模型上下文协议实战",
    stage: "Agent 与上线",
    path: "/agent-ops/22-mcp-intro.html",
    keywords: ["mcp", "usb-c", "协议", "server", "client", "插件"],
    summary: "用 USB-C 统一接口类比看懂 MCP 协议，了解如何一次封装工具服务，同时接入多个大模型客户端复用。",
  },
  {
    id: "23",
    title: "23. 隐私打码、成本控制与 Trace 可观测性",
    stage: "Agent 与上线",
    path: "/agent-ops/23-safety-cost-and-trace.html",
    keywords: ["脱敏", "隐私", "打码", "缓存", "省钱", "trace", "可观测性", "langfuse", "日志"],
    summary: "学会手机号/邮箱/身份证正则脱敏、大小模型搭配与缓存省钱技巧，以及用 Trace 记录调用链耗时与命中情况排查线上问题。",
  },
  {
    id: "24",
    title: "24. 上线前体检：自动测试与一键打包（Docker）",
    stage: "Agent 与上线",
    path: "/agent-ops/24-testing-and-deploy.html",
    keywords: ["测试", "testclient", "docker", "dockerfile", "部署", "上线", "容器"],
    summary: "用 FastAPI TestClient 写 1 秒自动回归测试，用带家具的集装箱类比秒懂 Dockerfile 一键打包部署。",
  },
  {
    id: "25",
    title: "25~28. 终章：从零实现企业级智能客服系统 v2.0",
    stage: "终章实战",
    path: "/capstone/25-cs-overview-and-data.html",
    keywords: ["智能客服", "终章", "双端工作台", "工单", "退款审批", "热更新", "sqlite", "项目实战"],
    summary: "4 篇手把手带你从零实现双端 4 工作台智能客服：SQLite 7 表持久化、5 大业务闭环工具、大额退款审批、知识库在线热更新与 Trace 看板。",
  },
  {
    id: "A",
    title: "附录 A：新手常见报错急救与国内镜像源",
    stage: "实用附录",
    path: "/python-basics/troubleshooting-guide.html",
    keywords: ["报错", "error", "modulenotfounderror", "401", "429", "镜像源", "清华源", "jsondecodeerror", "超时"],
    summary: "汇总零基础最高频的 8 类环境与 API 报错一键排查方案，以及 pip 国内清华/阿里镜像源加速配置。",
  },
  {
    id: "B",
    title: "附录 B：把本教程免费发布到 GitHub Pages",
    stage: "实用附录",
    path: "/capstone/github-pages-guide.html",
    keywords: ["github pages", "部署", "发布", "actions", "base", "白屏", "静态网站", "vuepress"],
    summary: "保姆级图文步骤教你把 VuePress 教程推到 GitHub 仓库、开启 GitHub Actions 自动部署，并避开 base 路径白屏大坑。",
  },
  {
    id: "LAB",
    title: "Python Agent 场景实验室（12 关渐进式拆解）",
    stage: "场景实验室",
    path: "/agent-lab/",
    keywords: ["toyagent", "场景实验室", "mvp", "mock", "轨迹", "流程图", "渐进式", "实验"],
    summary: "借鉴 ToyAgent 思路打造的 12 关渐进式在线实验：从 10 行 ChatAgent 到 RAG、ReAct、Harness 护栏与智能客服全流程，支持零 Key Mock 剧本与真模型双模式。",
  },
  {
    id: "REACT-HARNESS",
    title: "专题精讲：ReAct 循环与 Harness（马具工程）",
    stage: "场景实验室",
    path: "/agent-lab/react-and-harness.html",
    keywords: ["react", "循环", "thought", "action", "observation", "harness", "hermess", "马具", "toyharness", "护栏", "hil", "max_steps"],
    summary: "用侦探破案讲透 ReAct 思考-行动-观察循环与 max_steps 熔断，用千里马与马具讲透 Harness 工程的 5 大核心件（护栏审批、上下文、工具沙箱、Trace、评测）。",
  },
  {
    id: "PITFALLS",
    title: "排坑手册：大模型应用 8 大常见问题与工程解决方案",
    stage: "场景实验室",
    path: "/agent-lab/llm-pitfalls-solutions.html",
    keywords: ["幻觉", "胡说八道", "格式", "不按格式", "json", "jsondecodeerror", "死循环", "失忆", "超长", "答非所问", "排坑", "解决方案", "429", "注入"],
    summary: "汇总生产级 8 大高频疑难杂症解法：模型幻觉 4 层防御、不按 JSON 格式输出的 Pydantic+报错自愈重试循环、工具死循环、失忆截断、RAG 搜不准、慢响应、安全注入与费用失控。",
  },
];

function tokenize(text: string): string[] {
  const lower = text.toLowerCase();
  const en = lower.match(/[a-z0-9_\-\.]+/g) || [];
  const cn = lower.match(/[\u4e00-\u9fff]/g) || [];
  const bigrams: string[] = [];
  for (let i = 0; i < cn.length - 1; i++) {
    bigrams.push(cn[i] + cn[i + 1]);
  }
  return [...en, ...cn, ...bigrams];
}

export interface SearchHit {
  chunk: KBChunk;
  score: number;
}

/** 纯前端混合检索（关键词命中 + Bigram 语义重合 + 标题加权） */
export function searchTutorialKB(query: string, topK = 3): SearchHit[] {
  const qTokens = tokenize(query);
  if (!qTokens.length) return [];
  const qSet = new Set(qTokens);
  const qLower = query.toLowerCase();

  const scored = TUTORIAL_KB.map((chunk) => {
    const docText = `${chunk.title} ${chunk.keywords.join(" ")} ${chunk.summary}`;
    const dSet = new Set(tokenize(docText));
    let commonWeight = 0;
    let totalWeight = 0;
    qSet.forEach((t) => {
      const w = t.length >= 2 ? 2.0 : 0.6;
      totalWeight += w;
      if (dSet.has(t)) commonWeight += w;
    });
    let score = commonWeight / Math.max(totalWeight, 1);

    // 关键词精确命中加权
    for (const kw of chunk.keywords) {
      if (qLower.includes(kw.toLowerCase())) {
        score += 0.24;
      }
    }
    return { chunk, score: Math.min(Number(score.toFixed(3)), 0.99) };
  })
    .filter((x) => x.score >= 0.22)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, topK);
}

/** 前端工具 2：估算 Token 数与调用成本 */
export function estimateTokenCost(text: string): {
  chars: number;
  estimated_tokens: number;
  deepseek_cost_cny: string;
  flagship_cost_cny: string;
} {
  const cnChars = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const otherChars = text.length - cnChars;
  // 中文约 1.5 字 ≈ 1 Token，英文约 4 字符 ≈ 1 Token
  const tokens = Math.max(1, Math.ceil(cnChars * 0.7 + otherChars * 0.28));
  const ds = ((tokens / 1_000_000) * 2.0).toFixed(6);
  const flag = ((tokens / 1_000_000) * 18.0).toFixed(6);
  return {
    chars: text.length,
    estimated_tokens: tokens,
    deepseek_cost_cny: `约 ¥${ds}（按 ¥2/百万 Token 估算）`,
    flagship_cost_cny: `约 ¥${flag}（按 ¥18/百万 Token 估算）`,
  };
}

/** 前端工具 3：新手高频报错急救查询 */
export function lookupErrorFix(errorText: string): { matched: string; fix: string } {
  const low = errorText.toLowerCase();
  if (low.includes("modulenotfound") || low.includes("no module named")) {
    return {
      matched: "ModuleNotFoundError（找不到模块/包）",
      fix: "1) 先确认激活了正确的虚拟环境（或检查 `which python3` 是否和 `pip` 是同一个 Python）；2) 用 `python3 -m pip install 包名 -i https://pypi.tuna.tsinghua.edu.cn/simple` 安装。",
    };
  }
  if (low.includes("401") || low.includes("unauthorized") || low.includes("invalid api key")) {
    return {
      matched: "401 Unauthorized（API Key 无效或未读取）",
      fix: "1) 检查 `.env` 中 `OPENAI_API_KEY` 或 `LLM_API_KEY` 前后有没有多余空格或引号；2) 确认 `base_url` 与该平台的 Key 匹配（DeepSeek Key 不能填到阿里云地址）。",
    };
  }
  if (low.includes("429") || low.includes("rate limit") || low.includes("quota")) {
    return {
      matched: "429 Rate Limit / 余额不足",
      fix: "说明触发了频率限制或账户欠费。检查平台余额，或在代码里加 `time.sleep(1)` 放慢请求并给重复 FAQ 加缓存。",
    };
  }
  if (low.includes("jsondecode") || low.includes("expecting value")) {
    return {
      matched: "JSONDecodeError（AI 返回的不是纯 JSON）",
      fix: "大模型常在 JSON 外面套 ```json ... ``` 代码块。调 API 时加上 `response_format={'type': 'json_object'}`，解析前先用正则剥离 Markdown 反引号。",
    };
  }
  if (low.includes("cors") || low.includes("failed to fetch")) {
    return {
      matched: "浏览器直连跨域（CORS）或网络不通",
      fix: "如果连本机 Ollama 报跨域，启动前设置环境变量 `OLLAMA_ORIGINS=*`；如果连云端 API 失败，检查 Base URL 是否以 `/v1` 结尾以及网络代理。",
    };
  }
  return {
    matched: "通用排错建议",
    fix: "请把报错的最后一行英文贴给我（例如 ModuleNotFoundError / 401 / 429 / JSONDecodeError），或直接查阅《附录 A：新手常见报错急救与国内镜像源》。",
  };
}

/** 前端工具 4：按目标生成学习路线 */
export function recommendStudyPath(goal: string): { goal: string; stages: string[] } {
  if (goal.includes("零基础") || goal.includes("完全不会")) {
    return {
      goal: "完全零基础稳扎稳打",
      stages: [
        "第 1 周：第 01 ~ 05 篇（装环境、语法、类与异常、Pandas 与 Git）",
        "第 2 周：第 06 ~ 11 篇（调 API、提示词、多模态、Ollama、30 行搭 Streamlit 网页）",
        "第 3 周：第 12 ~ 16 篇（PDF 解析、混合检索 + Rerank、Text2SQL 与微调选型）",
        "第 4 周：第 17 ~ 28 篇（工具调用、LangGraph、多智能体 + 从零跑通智能客服终章）",
      ],
    };
  }
  if (goal.includes("知识库") || goal.includes("rag")) {
    return {
      goal: "速成企业 RAG 知识库与查库问答",
      stages: [
        "先看第 07~08 篇（API 与结构化输出）",
        "精读第 12~16 篇（PDF 表格解析 → 切块向量 → Chroma + Rerank → Text2SQL → 自动评测）",
        "直接动手改第 26 篇智能客服的 `app/rag.py` 和知识库在线管理台",
      ],
    };
  }
  return {
    goal: "AI 应用全栈实战与项目落地",
    stages: [
      "快速过一遍第 04、07、08 篇夯实接口与提示词",
      "重点攻坚第 14 篇（混合检索+Rerank）、第 17 篇（工具调用）、第 20 篇（LangGraph 人工审批）",
      "跟着第 25~28 篇从零亲手实现并部署双端 4 工作台智能客服系统",
    ],
  };
}
