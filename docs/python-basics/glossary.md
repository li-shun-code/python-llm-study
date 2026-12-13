---
title: 附录 C：大模型黑话 · 大白话速查词典
order: 100
---

# 附录 C：大模型黑话 · 大白话速查词典

> **使用方式**：看教程或看行业文章时，突然冒出看不懂的英文缩写别慌，3 秒在这里查到**一句话生活类比**，点右侧链接可直达对应精讲章节。

## 一、大模型与提示词基础

| 黑话 / 缩写 | 一句话大白话解释 | 精讲章节 |
| --- | --- | --- |
| **Token** | 大模型计费和读字的最小积木块（大约 1.5 个中文字或 1 个短英文词算 1 个 Token） | [第 06 篇](/llm-core/06-llm-principles-and-tokens.md) |
| **Temperature（温度）** | 控制 AI 说话“有多放飞”的旋钮：`0.0` 像严谨会计一板一眼，`1.0` 像诗人脑洞大开 | [第 06 篇](/llm-core/06-llm-principles-and-tokens.md) |
| **SSE 流式输出** | 让 AI 像打字机一样一边想一边逐字蹦出来，不用干等 10 秒才看到整段话 | [第 07 篇](/llm-core/07-llm-api-and-streaming.md) |
| **Prompt / System Prompt** | 你给 AI 下达的指令；`System Prompt` 是贴在 AI 脑门上的“最高岗位守则” | [第 08 篇](/llm-core/08-prompt-and-json.md) |
| **Few-shot（少样本举例）** | 与其讲一堆大道理，不如在提示词里直接给 AI 看 2~3 个标准例子让它照抄格式 | [第 08 篇](/llm-core/08-prompt-and-json.md) |
| **Thinking / 推理模型** | 像 DeepSeek-R1 这样“先在草稿纸里验算一遍再开口”的模型，适合算账和难题排错 | [第 09 篇](/llm-core/09-thinking-and-multimodal.md) |
| **多模态（Multimodal）** | 不只会读纯文字，还能直接看懂图片、发票、报错截图甚至听语音的模型 | [第 09 篇](/llm-core/09-thinking-and-multimodal.md) |
| **Ollama** | 把开源大模型免费装到自己电脑里跑的“软件商店”，断网也能用、隐私不出门 | [第 10 篇](/llm-core/10-ollama-and-dify.md) |

## 二、RAG 知识库与数据问答

| 黑话 / 缩写 | 一句话大白话解释 | 精讲章节 |
| --- | --- | --- |
| **RAG（检索增强生成）** | 给 AI 搞“开卷考试”：回答前先去你的专属资料库翻出最相关的几段，照着参考书答 | [第 13 篇](/rag-data/13-embedding-and-chunking.md) |
| **Embedding（向量化）** | 把一句话翻译成一串数字坐标，意思越接近的两句话坐标离得越近 | [第 13 篇](/rag-data/13-embedding-and-chunking.md) |
| **Chunk & Overlap** | 把长文档切成小段（Chunk），相邻两段头尾稍微重叠一点（Overlap）防止把关键句切腰斩 | [第 13 篇](/rag-data/13-embedding-and-chunking.md) |
| **向量数据库（如 Chroma）** | 专门用来永久存放文字数字坐标、并在几毫秒内找出最相似资料的“超级书柜” | [第 14 篇](/rag-data/14-vector-db-and-rerank.md) |
| **BM25 & RRF 混合搜索** | 语义搜索懂同义词、BM25 死盯精确型号，RRF 把两条路的排名合并取长补短 | [第 14 篇](/rag-data/14-vector-db-and-rerank.md) |
| **Rerank（重排序精排）** | 粗排先捞 20 条候选，Rerank 像“终面考官”逐字精读打分，把最准的 2 条顶到第一 | [第 14 篇](/rag-data/14-vector-db-and-rerank.md) |
| **Text2SQL** | 让大模型把中文大白话翻译成只读 SQL 语句去查数据库，解决 RAG 算不准账的痛点 | [第 15 篇](/rag-data/15-text2sql.md) |
| **Fine-tuning / LoRA 微调** | 拿几千道题给模型做“考前刷题特训”，适合固化特定说话风格，不适合存天天变的商品数据 | [第 16 篇](/rag-data/16-rag-eval-and-finetune.md) |

## 三、Agent、框架与工程上线

| 黑话 / 缩写 | 一句话大白话解释 | 精讲章节 |
| --- | --- | --- |
| **Function Calling** | 给 AI 装上“手脚”，让它能自己决定去调用你写的查订单、改地址、发退款函数 | [第 17 篇](/agent-ops/17-function-calling.md) |
| **Memory（滑动窗口）** | 只把最近几轮聊天塞给 AI，太久远的对话压缩成摘要，既不健忘又省钱 | [第 18 篇](/agent-ops/18-memory-management.md) |
| **ReAct 循环** | AI 自己“思考 → 调工具 → 看结果 → 再思考”的多步自主干活模式 | [第 19 篇](/agent-ops/19-agent-and-workflow.md) |
| **LangGraph 状态图** | 把 Agent 干活画成清晰可控的流程图，支持条件分叉、断点续跑与人工介入 | [第 20 篇](/agent-ops/20-langchain-and-langgraph.md) |
| **Human-in-the-Loop** | 遇到大额退款等高风险操作时，AI 自动暂停挂起，等人类主管点“同意”再继续 | [第 20 篇](/agent-ops/20-langchain-and-langgraph.md) |
| **Multi-Agent（多智能体）** | 像公司部门一样拆成主管 + 数据/政策/写作专员分工协作，比一个全能员工更稳 | [第 21 篇](/agent-ops/21-multi-agent-and-skills.md) |
| **Agent Skills（SKILL.md）** | 把一项岗位 SOP 规范和脚本打包成技能文件夹，AI 需要时才按需翻开执行 | [第 21 篇](/agent-ops/21-multi-agent-and-skills.md) |
| **MCP / A2A 协议** | MCP 是 AI 连外部工具的“USB-C 统一插头”；A2A 是不同 AI 智能体之间互相沟通派单的协议 | [第 22 篇](/agent-ops/22-mcp-intro.md) |
| **Pydantic** | Python 里的“数据安检员”，专门检查前端或大模型返回的数据字段格式对不对 | [第 04 篇](/python-basics/04-oop-errors-and-http.md) |
| **Trace（可观测性）** | AI 应用的“行车记录仪”，完整记录每轮提问耗时、命中文档、调用工具和脱敏状态 | [第 23 篇](/agent-ops/23-safety-cost-and-trace.md) |
