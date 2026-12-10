export interface StepTutorial {
  principle: string;
  codeHighlights: { code: string; desc: string }[];
  pitfalls: string[];
}

export const AGENT_LAB_TUTORIALS: Record<string, StepTutorial> = {
  "01-chat-mvp": {
    principle:
      "大模型按概率预测下一个词。temperature 控制采样随机性（越低越稳定，越高越发散），max_tokens 限制最大输出长度，timeout 与空输入拦截则是调用接口的基础保护。",
    codeHighlights: [
      { code: "OpenAI(..., timeout=30.0)", desc: "为外部 API 调用设置超时，避免网络抖动拖死请求。" },
      { code: 'messages=[{"role": "user", "content": cleaned}]', desc: "OpenAI 兼容消息结构，发送前先 .strip() 过滤空白输入。" },
      { code: "temperature=0.3, max_tokens=300", desc: "显式约束采样温度与最大字数，保证输出稳定、成本可控。" },
    ],
    pitfalls: [
      "生产调用必须显式配置 timeout 与有限重试，不能依赖默认无限等待。",
      "入口处拦截空字符串与超长无效输入，避免浪费 Token。",
      "API Key 仅保存在环境变量或本机存储，严禁写入代码仓库。",
    ],
  },
  "02-prompt-layers": {
    principle:
      "messages 数组中的 role='system' 具有最高指令优先级。将其拆分为「角色 + 规则边界 + 输出格式」三层，可以把通用模型收敛到特定业务场景。",
    codeHighlights: [
      { code: "【角色】Role", desc: "设定专业身份与语气，统一回复风格。" },
      { code: "【规则边界】Rules", desc: "明确禁止范围与越界拒答话术，防止答非所问。" },
      { code: "【输出格式】Format", desc: "约定固定结构（如结论 + 正文），方便下游阅读或解析。" },
    ],
    pitfalls: [
      "给出正面替代话术（遇到越界时如何回复）比单纯写「不要乱答」更有效。",
      "提示词属于软约束，高危业务红线不能仅靠提示词兜底。",
      "将核心 System Prompt 独立配置并做版本管理，便于回归对比。",
    ],
  },
  "03-json-guard": {
    principle:
      "JSON Mode 只保证语法合法，不保证字段名和枚举值符合业务要求。工程上通过「采样约束 + 正则剥离外壳 + Schema 强校验 + 报错回喂重试」确保稳定输出结构化数据。",
    codeHighlights: [
      { code: 'response_format={"type": "json_object"}', desc: "采样层约束输出合法 JSON，配合 temperature=0 最稳。" },
      { code: 're.search(r"\\{[\\s\\S]*\\}", raw)', desc: "兜底剥离模型附带的寒暄语和 Markdown 代码块外壳。" },
      { code: "except ValidationError -> 回喂重试", desc: "将校验报错原文追加进 messages，让模型定向修正。" },
    ],
    pitfalls: [
      "自愈重试必须设置上限（通常 max_retries=2），防止死循环烧费。",
      "在 System Prompt 中明确写出字段名与允许的枚举值，可大幅提升首轮通过率。",
      "超过重试上限后记录原始输出并降级处理，不向终端用户暴露异常栈。",
    ],
  },
  "04-memory-window": {
    principle:
      "大模型接口本身无状态。多轮连续对话由程序每次重新拼接 [system, ...最近 N 轮 history, 本轮 user] 实现；滑动窗口只保留最近 N 轮（2N 条消息），在连贯性与 Token 成本间取得平衡。",
    codeHighlights: [
      { code: "window = [] if max_turns <= 0 else history[-(max_turns * 2):]", desc: "规避 Python 负零切片坑，精确截取最近 N 轮。" },
      { code: "[system] + window + [user]", desc: "System Prompt 固定置于首位，不参与裁剪。" },
      { code: "成对写入 user + assistant", desc: "收到回复后再成对追加历史，保持角色严格交替。" },
    ],
    pitfalls: [
      "Python 中 max_turns=0 时 history[-0:] 等价于 history[0:]，必须单独判零。",
      "会话历史需按 session_id 持久化到数据库或缓存，避免服务重启后失忆。",
    ],
  },
  "05-long-term-memory": {
    principle:
      "长期记忆通过事实抽取将用户的稳定偏好沉淀为结构化画像，跨会话自动注入 System Prompt；写入时按 Key 做冲突覆盖（Upsert），并支持显式删除（Forget）。",
    codeHighlights: [
      { code: "upsert(key, value)", desc: "按稳定 Key 覆盖旧偏好，避免同一维度出现冲突记录。" },
      { code: "forget(key)", desc: "支持按需删除指定记忆项，满足合规与纠错要求。" },
      { code: "to_prompt_block()", desc: "新会话启动时将最新画像格式化后注入上下文。" },
    ],
    pitfalls: [
      "只沉淀稳定偏好与身份事实，不把一次性临时对话写入长期画像。",
      "每条记录建议附带 updated_at 时间戳，便于过期清理。",
      "长期记忆必须严格按 user_id 隔离，防止跨用户串数据。",
    ],
  },
  "06-context-engineering": {
    principle:
      "上下文工程的核心是控制信噪比与 Token 预算：先按白名单字段裁剪冗长的工具返回报文，再按预算倒序装入最新历史，超预算的早期对话压缩为简短摘要。",
    codeHighlights: [
      { code: "compact_tool_payload(raw, keep_keys)", desc: "只保留业务所需核心字段，大幅压缩工具报文体积。" },
      { code: "for msg in reversed(history)", desc: "预算受限时倒序装入，优先保留最近几轮对话。" },
      { code: "estimate_tokens(text)", desc: "在请求发出前估算开销，把单次成本控制在预算内。" },
    ],
    pitfalls: [
      "关键指令与最新证据应放在上下文开头或末尾，避开模型最易忽略的中间区域。",
      "摘要压缩旧历史时需保留订单号、金额、约束条件等关键实体。",
      "对工具返回设置硬字符上限，防止单次大查询撑爆上下文。",
    ],
  },
  "07-rag-anti-hallucination": {
    principle:
      "RAG（检索增强生成）先对私有文档做带重叠窗口的切片并入库，提问时先检索 Top-K 证据再作答；若最高相似度低于阈值则直接短路拒答，避免模型凭空编造。",
    codeHighlights: [
      { code: "step = max(1, chunk_size - overlap)", desc: "保留 10%~20% 重叠窗口，防止把关键例外条款从段尾切丢。" },
      { code: "if score >= threshold", desc: "相似度低于门禁直接拒答，既省 Token 又压低幻觉。" },
      { code: "temperature=0.1", desc: "低温度配合「仅依据参考资料作答」指令，减少发散编造。" },
    ],
    pitfalls: [
      "优先按标题和段落语义切块，避免按固定字数硬切破坏句意。",
      "拒答阈值需用实际正反例测试集标定，不同向量模型的分数分布差异较大。",
      "源文档更新时必须同步删除并重建旧切片，防止引用过期条款。",
    ],
  },
  "08-hybrid-agentic-rag": {
    principle:
      "Agentic 混合 RAG 先判断问题是否需要查库（闲聊直接跳过），再并行执行向量检索（语义匹配）与 BM25 检索（精确型号/编号），最后通过 RRF 倒数排名融合与 Rerank 精排挑出最优证据。",
    codeHighlights: [
      { code: "needs_retrieval(query)", desc: "无需检索的寒暄直接跳过查库，降低延迟。" },
      { code: "1.0 / (k + rank)", desc: "RRF 仅依赖排名位置，公平融合不同量纲的检索结果。" },
      { code: "Rerank Top-2", desc: "粗排召回候选集后，精排只向模型送入前 2~3 条高纯度片段。" },
    ],
    pitfalls: [
      "Rerank 计算开销高，仅应作用于粗排后的少量候选（如 Top-20）。",
      "分词时保留英文、数字与连字符，避免把型号或错误码切碎。",
      "为每个切片拼接所属文档标题，防止脱离语境产生歧义。",
    ],
  },
  "09-function-calling": {
    principle:
      "Function Calling 将决策与执行解耦：模型依据 TOOLS JSON Schema 输出结构化工具名与参数，本地代码通过白名单字典校验并执行真实函数，再把结果交回模型组织答复。",
    codeHighlights: [
      { code: "TOOLS JSON Schema", desc: "声明工具用途与参数类型，描述越准确模型传参越稳。" },
      { code: "TOOL_REGISTRY.get(name)", desc: "白名单分发，拦截模型幻觉生成的未知工具名。" },
      { code: 're.fullmatch(r"ORD-\\d{4}", oid)', desc: "执行前校验参数格式，拦住非法入参。" },
    ],
    pitfalls: [
      "严禁对模型输出的工具名或参数执行 eval/exec。",
      "在参数描述中附带格式示例（如 ORD-1001），可显著降低传参错误率。",
      "查询无结果时返回清晰的结构化 error 字段，让模型自然引导用户核对。",
    ],
  },
  "10-mcp-protocol": {
    principle:
      "MCP（Model Context Protocol）用统一的 JSON-RPC 协议解耦智能体与外部工具：客户端通过 tools/list 动态发现服务端暴露的能力，再通过 tools/call 统一调用，避免为每个系统写死胶水代码。",
    codeHighlights: [
      { code: 'method: "tools/list"', desc: "动态获取 Server 暴露的工具清单与参数 Schema。" },
      { code: 'method: "tools/call"', desc: "按统一协议触发工具执行，屏蔽底层服务实现差异。" },
      { code: '{"content": [{"type": "text", ...}]}', desc: "标准化工具返回信封，方便任意客户端直接消费。" },
    ],
    pitfalls: [
      "按场景动态挂载必要工具，单次请求暴露过多工具会降低模型选择准确率。",
      "接入外部 MCP Server 时必须配置最小权限与调用超时。",
      "带写入或删除副作用的工具应叠加前置拦截或人工确认。",
    ],
  },
  "11-react-loop": {
    principle:
      "ReAct（Reason + Act）循环让模型在每轮根据已有信息决定调用工具还是直接回答；程序执行工具后将 Observation 写回 messages，驱动下一轮推理，并通过 max_steps 熔断兜底。",
    codeHighlights: [
      { code: "for step in range(1, max_steps + 1)", desc: "用有界循环替代 while True，控制延迟与费用上限。" },
      { code: "messages.append({'role':'tool', ...})", desc: "把工具结果作为 Observation 回喂上下文，支撑多步推理。" },
      { code: "if 'final' in decision: return", desc: "信息齐备时立即结束循环，避免多余调用。" },
    ],
    pitfalls: [
      "工具报错时把简明错误作为 Observation 回传模型，让其自行调整策略而非直接崩溃。",
      "常规业务 max_steps 设为 5~8 步即可；频繁超限往往说明工具粒度过碎。",
      "记录每步入参、出参与耗时，便于定位多步执行中的异常环节。",
    ],
  },
  "12-thinking-multimodal": {
    principle:
      "多模态输入通过 content 数组同时传入文本与 Base64 图片；原生推理模型会将内部思考写入 reasoning_content、最终结论写入 content，工程上需分开提取，并按复杂度做快慢模型路由。",
    codeHighlights: [
      { code: 'getattr(msg, "reasoning_content", "")', desc: "兼容提取思考草稿纸，普通模型无该字段时不报错。" },
      { code: '{"type":"image_url","image_url":{"url":"data:image/jpeg;base64,..."}}', desc: "OpenAI 兼容多模态图片消息格式。" },
      { code: "快慢模型路由", desc: "简单问答走快模型，复杂排障或识图再切推理/视觉模型。" },
    ],
    pitfalls: [
      "上传图片前压缩至合适分辨率（如长边 1024px），降低延迟与 Token 消耗。",
      "原生推理模型已自带思考过程，无需额外编写冗长的分步思考提示词。",
      "含个人证件或快递面单的图片入库前应做敏感信息打码。",
    ],
  },
  "13-prompt-chaining": {
    principle:
      "Prompt Chaining 将复杂任务拆成多步串联流水线，并在关键阶段之间插入确定性程序门禁（Gate）：上一步产物不合规时立刻短路拦截，防止错误向后续步骤放大。",
    codeHighlights: [
      { code: "facts = extract_fn(user_text)", desc: "首阶段专注结构化提取，任务单一、准确率更高。" },
      { code: "ok, msg = gate_check(facts)", desc: "用确定性代码校验关键字段，不通过立刻熔断。" },
      { code: "draft → polish", desc: "业务方案生成与语气润色分离，便于独立调优。" },
    ],
    pitfalls: [
      "串联跳数通常控制在 2~4 步，过多环节会明显拉长端到端延迟。",
      "门禁逻辑优先用正则、Schema 或数据库查询等确定性代码实现。",
      "记录每一步的中间产物，方便定位质量下降发生在哪个环节。",
    ],
  },
  "14-parallel-voting": {
    principle:
      "并行化包含分片并行（同时执行多路独立检查，总耗时取决于最慢一路）与多数投票（多路评审按共识拍板，意见分裂时降级人工），兼顾吞吐速度与风控稳健性。",
    codeHighlights: [
      { code: "asyncio.gather(*tasks)", desc: "并发执行多路审核任务，压缩总等待时间。" },
      { code: "Counter(votes).most_common(1)", desc: "统计多数票结果，平滑单次模型波动。" },
      { code: "count < quorum -> human_review", desc: "未达到共识门槛时自动降级人工复核。" },
    ],
    pitfalls: [
      "多路投票应为不同路径配置差异化视角或提示词，避免输出高度同质化。",
      "高并发调用需配合 Semaphore 控制速率，防止触发接口限流。",
      "仅在风控、审核等高价值节点使用多路投票，避免普通请求成倍增加费用。",
    ],
  },
  "15-evaluator-optimizer": {
    principle:
      "Evaluator-Optimizer 将生成与评审拆给两个独立角色：Generator 起草后，Evaluator 对照明确清单打分并给出修改意见，Generator 带着意见定向重写，直到达标或触达最大轮次。",
    codeHighlights: [
      { code: "draft = generate_fn(task, feedback)", desc: "将具体修改意见喂回生成器，定向修补短板。" },
      { code: "score, feedback = evaluate_fn(draft)", desc: "独立评审者按清单打分，避免模型自我肯定。" },
      { code: "if score >= pass_score: return", desc: "达到质量线即早停，配合 max_rounds 防止无限循环。" },
    ],
    pitfalls: [
      "评分维度必须具体可核验（如是否包含关键事实与语气要求），避免空泛打分。",
      "max_rounds 通常设为 2~3 轮，更多轮次往往意味着缺少必要输入信息。",
      "该模式延迟较高，更适合邮件起草、报告生成、代码修复等异步或非即时场景。",
    ],
  },
  "16-multi-agent-orchestrator": {
    principle:
      "Orchestrator-Workers（主管-工人模式）由轻量主管拆解复合意图并派发子任务，各专岗 Worker 仅持有专属提示词与少量工具，完成后由主管汇总输出，避免单 Agent 塞入过多工具导致串台或漏答。",
    codeHighlights: [
      { code: "Orchestrator.plan(text)", desc: "识别复合诉求并拆成多个独立子任务，而非强行单选。" },
      { code: "SpecialistWorker", desc: "隔离各专岗的上下文与工具集，提高单任务准确率。" },
      { code: "return roles or ['general']", desc: "未命中专岗时安全回落到通用助手。" },
    ],
    pitfalls: [
      "工具数量较少（如 ≤ 3 个）时优先使用单 Agent，避免过度拆分增加延迟。",
      "若允许子 Agent 互相转交，需设置最大转交次数防止循环。",
      "总控汇总阶段应统一语气与结构，避免回复像多段生硬拼接。",
    ],
  },
  "17-agent-hooks": {
    principle:
      "Agent Hooks 在执行生命周期的关键切面（输入提交、工具调用前、工具调用后）挂载可插拔钩子，将权限拦截、参数校验与审计日志从业务循环中解耦出来。",
    codeHighlights: [
      { code: "preToolUse -> (allowed, reason)", desc: "工具执行前统一鉴权与风控，返回 False 直接阻断。" },
      { code: "postToolUse(name, args, result)", desc: "工具执行后统一写入审计日志与耗时指标。" },
      { code: "插件化注册", desc: "新增安全策略只需注册新 Hook，无需修改主循环代码。" },
    ],
    pitfalls: [
      "钩子本身需捕获异常并保持轻量，防止辅助逻辑拖垮主流程。",
      "安全拦截类 Hook 应遵循 Fail-Closed 原则（异常时默认拒绝）。",
      "同步阻断逻辑与异步审计落库应分开处理，降低响应延迟。",
    ],
  },
  "18-harness-guardrails": {
    principle:
      "Harness 护栏坚持「概率决策 + 确定性防线」：请求发出前本地脱敏 PII（手机号、身份证等），提示词注入直接短路拦截，涉及大额资金或不可逆写操作时由代码强制转入 HIL 人工审批。",
    codeHighlights: [
      { code: "mask_pii(raw_text)", desc: "在离开本机前正则打码敏感信息，源头防止隐私外泄。" },
      { code: "if amount > limit: pending_approval", desc: "资金红线写死在确定性代码中，不依赖提示词自觉。" },
      { code: "注入特征短路拦截", desc: "检测到越狱或套取指令话术时直接安全拒答。" },
    ],
    pitfalls: [
      "严格区分只读与写操作，涉及资金、改址、删数据必须分级审批。",
      "人工审批工单需携带幂等键（如 order_id + action），防止重复执行。",
      "如需本地还原脱敏占位符，映射表仅保存在本地内存，绝不发给模型。",
    ],
  },
  "19-agent-evals-judge": {
    principle:
      "Agent Evals 通过沉淀覆盖正常、边界、拒答与攻击场景的黄金测试集，在每次修改 Prompt 或模型后自动运行「规则断言 + LLM-as-a-Judge 忠实度评分」，低于门禁分禁止发布。",
    codeHighlights: [
      { code: "must_contain + must_not_contain", desc: "低成本确定性正反断言，快速拦截漏答与违规承诺。" },
      { code: "LLM-as-a-Judge", desc: "用强模型按固定量表评估忠实度、相关性与表达质量。" },
      { code: "release_allowed = rate >= gate", desc: "将评测通过率变成硬性发布门禁，防止盲改回归。" },
    ],
    pitfalls: [
      "每次线上客诉或异常 case 脱敏后应立刻补入黄金测试集，持续巩固回归防线。",
      "Judge 优先选用更稳定的强模型并设 temperature=0，降低评分抖动。",
      "评测报告应同时跟踪准确率、P95 延迟与单次平均 Token 成本。",
    ],
  },
  "20-toy-harness-capstone": {
    principle:
      "生产级 Harness 引擎将输入脱敏、记忆与检索、多步工具闭环、生命周期钩子与人工审批串成统一管线，并为每次请求落库完整 Trace 以便审计回放。",
    codeHighlights: [
      { code: "脱敏 → 记忆 → 混合检索", desc: "入口先保合规，再装配高信噪比上下文证据。" },
      { code: "ReAct + MCP + Hooks/HIL", desc: "支持多步自主查办，高危写操作自动卡点审批。" },
      { code: "audit_traces 全链路落库", desc: "记录每步耗时、参数与结果，支撑排障与回归评测。" },
    ],
    pitfalls: [
      "上线前需对完整管线跑通回归测试集，确认安全护栏与业务准确率均达标。",
      "线上重点监控 P95 延迟、单次 Token 成本、工具成功率与人工转接率。",
    ],
  },
};
