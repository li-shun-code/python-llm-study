import type { StepTutorial } from "./agentLabTutorials";

export const AGENT_LAB_TUTORIALS_PART1: Record<string, StepTutorial> = {
  "01-chat-mvp": {
    summary: "用最精简的 OpenAI 兼容协议跑通「请求 → 采样控制 → 响应」骨架，建立所有智能体的最小地基。",
    whyItMatters:
      "很多新手第一次调通大模型 API 就直接接业务，结果没配 temperature、max_tokens 和 timeout，也没有过滤空白输入：同一个问题答得忽冷忽热、回复写到一半突然截断、网络抖动把整个后端线程池卡死，甚至被前端空回车刷爆账单。所有复杂 Agent 都长在这 10 行底层骨架上。",
    principle:
      "大语言模型本质上是「按概率逐个预测下一个 Token」的自回归函数。调用方把对话包装成 messages 数组发给推理服务端，服务端根据 temperature（温度）和 top_p 调整词表概率分布后逐 Token 采样，直到命中结束符（EOS）或达到 max_tokens 上限才停止返回。",
    flowBreakdown: [
      { step: "1. 输入前置清洗", detail: "对用户输入执行 .strip() 判空与长度限制，拦截无效请求，避免白花 Token 费。" },
      { step: "2. 组装标准消息体", detail: "按 OpenAI 兼容协议构造 messages=[{role, content}]，附带 model、temperature、max_tokens。" },
      { step: "3. 带超时发起调用", detail: "在客户端显式配置 timeout（如 30s）与有限重试，防止上游卡顿拖垮自身服务。" },
      { step: "4. 安全提取结果", detail: "读取 choices[0].message.content，并记录 prompt_tokens / completion_tokens 便于成本核算。" },
    ],
    compareTitle: "Temperature 采样参数选型对照",
    compareHeaders: ["Temperature 区间", "输出特征", "典型适用场景"],
    compareRows: [
      { item: "0.0 ~ 0.2", spec: "几乎确定性输出，同一问题结果高度一致", scene: "客服政策问答、JSON 提取、SQL/代码生成" },
      { item: "0.3 ~ 0.6", spec: "兼顾准确度与自然表达，措辞略有变化", scene: "常规智能助手、知识总结、技术文档润色" },
      { item: "0.7 ~ 1.0+", spec: "发散度高、创意强，但事实幻觉风险上升", scene: "头脑风暴、营销文案、故事创作" },
    ],
    codeHighlights: [
      { code: "OpenAI(api_key=..., base_url=..., timeout=30.0)", desc: "统一 OpenAI 兼容客户端，切换 DeepSeek/通义/Ollama 只需改 base_url 和 model；显式设超时防挂死。" },
      { code: 'cleaned = user_text.strip(); if not cleaned: return', desc: "入口防御：拦截纯空格、空回车或超长灌水输入，直接省下无效请求费用。" },
      { code: "temperature=0.3, max_tokens=300", desc: "同时约束随机性与输出上限，避免答复发散跑偏或被恶意诱导生成超长废话。" },
    ],
    pitfalls: [
      "切忌依赖 SDK 默认超时：生产环境必须显式设置 timeout（如 20~30s），并对 429/5xx 做带指数退避的有限重试。",
      "不要同时大幅调高 temperature 和 top_p：工程上通常只调其中一个（推荐优先调 temperature），另一个保持默认。",
      "API Key 永远通过环境变量或密钥管理服务注入，前端纯静态项目只能存用户本地 localStorage，严禁硬编码提交 Git。",
    ],
    interviewQAs: [
      {
        q: "为什么大模型 API 的 temperature=0 有时候输出仍然不完全一样？",
        a: "即便设 temperature=0（贪心采样），底层 GPU 浮点并行计算的非确定性、MoE 模型的动态 Batch 路由调度以及服务端版本热更新，仍可能导致极少数 Token 概率几乎相同时出现微小差异。",
        tip: "面试官加分项：补充说明在需要强可复现评测时，可配合固定 seed 参数（若模型支持）并做多次采样求平均。",
      },
      {
        q: "max_tokens 设置过小和过大分别会带来什么工程问题？",
        a: "设太小会导致回答说到一半触发 finish_reason='length' 被硬截断（尤其是 JSON 会直接语法损坏）；设过大则容易在异常循环输出时刷爆 Token 费用并拉长首尾延迟。",
        tip: "面试官加分项：指出上线后必须检查 finish_reason，遇到 length 截断要触发续写或告警。",
      },
    ],
    quizzes: [
      {
        q: "以下哪个场景最适合将 temperature 设置为 0.0 ~ 0.2？",
        options: ["写一首风格奔放的现代诗", "从用户投诉中稳定抽取订单号和退款原因 JSON", "为新品起 20 个脑洞大开的广告语", "角色扮演开放式聊天"],
        answer: 1,
        explain: "结构化抽取、客服政策问答和代码生成要求高确定性与低幻觉，应使用低 temperature（0.0~0.2）。",
      },
      {
        q: "当响应里的 finish_reason 为 'length' 时，通常说明发生了什么？",
        options: ["用户输入太短被拒绝", "模型输出达到了 max_tokens 上限而被截断", "API Key 余额不足", "触发了安全内容审核拦截"],
        answer: 1,
        explain: "finish_reason='length' 表示生成长度触达 max_tokens 或上下文窗口上限，内容很可能未说完。",
      },
    ],
  },

  "02-prompt-layers": {
    summary: "用「角色 + 规则边界 + 输出格式」三层 System Prompt 把通用大模型收敛为可控的业务专家。",
    whyItMatters:
      "裸奔调用大模型时，用户问一句「顺便帮我写个冒泡排序」或「给我打五折行不行」，客服机器人往往热心照办，既暴露业务边界又造成合规事故。把业务宪法写进高优先级的 system 角色，是零代码成本提升可控性的第一步。",
    principle:
      "在 OpenAI 兼容消息协议中，messages 数组分为 system、user、assistant 三种核心角色。模型在指令微调（SFT）与对齐阶段被训练为优先服从 system 指令；将 System Prompt 结构化拆层后，注意力更容易稳定锚定身份、禁区与输出模板，显著降低长上下文里的指令漂移。",
    flowBreakdown: [
      { step: "1. Role（角色与语气）", detail: "定义专业身份、服务对象和回复基调（如「冷静、专业、不说教的电商售后顾问」）。" },
      { step: "2. Rules（边界与拒答）", detail: "明确「能做什么」与「不能做什么」，并给出具体的越界拒答话术模板。" },
      { step: "3. Format（输出契约）", detail: "约定固定的段落结构（如【结论】+【依据】+【下一步】），降低用户阅读成本。" },
      { step: "4. Few-Shot（少样本示例）", detail: "遇到容易跑偏的边界 case，补 1~2 组输入/输出示范，比写十句抽象形容词更有效。" },
    ],
    compareTitle: "三种提示词写法效果对比",
    compareHeaders: ["写法级别", "典型示例", "工程稳定性"],
    compareRows: [
      { item: "口语一句话", spec: "「你是一个好客服，请礼貌回答问题」", scene: "极易越界、格式漂移，基本不可上线" },
      { item: "三层结构化", spec: "角色 + 明确红线/拒答话术 + 固定输出模板", scene: "日常问答与客服场景主力方案，稳定可控" },
      { item: "结构化 + Few-Shot", spec: "三层结构 + 2 组正反边界对话示例", scene: "复杂分类、特定语气或严格格式场景最优" },
    ],
    codeHighlights: [
      { code: "SYSTEM_PROMPT = '【角色】...\\n【规则】...\\n【格式】...'", desc: "用清晰分节标题（Markdown 或 XML 标签）隔离不同约束，模型遵循度显著高于一大段纯文字。" },
      { code: '{"role": "system", "content": SYSTEM_PROMPT}', desc: "固定放在 messages 索引 0 的位置，保证在多轮对话中始终处于最高权重位。" },
      { code: "越界时统一回复：'抱歉，该问题超出服务范围...'", desc: "给出正面替代话术，避免模型自己发挥出带承诺性的危险回答。" },
    ],
    pitfalls: [
      "少写空泛的负面禁令（如「不要乱说」），多写正向动作与替代话术（「查无依据时直接说明并引导转人工」）。",
      "提示词属于概率性软约束：涉及资金审批、权限控制、敏感词拦截等硬红线，绝不能只靠 System Prompt 兜底。",
      "把 System Prompt 抽离为独立模板文件并纳入 Git 版本管理，每次修改都要跑回归集对比效果。",
    ],
    interviewQAs: [
      {
        q: "为什么在 System Prompt 里使用 Markdown 标题或 XML 标签（如 <rules>）效果更好？",
        a: "大语言模型在预训练和指令微调阶段接触了海量代码与结构化文档，明确的分隔符能帮助注意力机制清晰区分「指令区」「参考资料区」和「用户输入区」，既提升遵循率，也降低间接提示词注入风险。",
        tip: "面试官加分项：提到将不可信的用户输入用独立标签包裹，能减少模型把用户文本误当系统指令的概率。",
      },
      {
        q: "System Prompt 写得越长越详细，效果一定越好吗？",
        a: "不是。过长且存在隐性矛盾的提示词会稀释注意力（尤其在中间段落出现 Lost in the Middle），还会每轮重复消耗大量 Input Token。应保持精炼、无冲突，必要时按意图动态路由不同子提示词。",
        tip: "面试官加分项：结合 Prompt Caching 说明把静态 System Prompt 放最前面可显著降低重复计费。",
      },
    ],
    quizzes: [
      {
        q: "当需要限制客服机器人绝不回答「编程题或竞品对比」时，哪种写法最有效？",
        options: [
          "在末尾加一句「请尽量专业一点」",
          "明确划定服务范围，并直接给出越界时的标准拒答话术模板",
          "把 temperature 调高到 1.2 让模型自由发挥",
          "把规则藏在 user 消息的最后一句",
        ],
        answer: 1,
        explain: "明确边界 + 正面替代话术放在高优先级 system 消息中，能让模型在遇到越界提问时稳定触发预设拒答。",
      },
      {
        q: "对于「超过 200 元的退款必须经过主管审批」这类资金红线，最可靠的落地方式是？",
        options: [
          "在 System Prompt 里加粗写三遍「严禁直接退款」",
          "用确定性代码（工具层/护栏层）做金额拦截，提示词只负责话术引导",
          "降低 max_tokens 到 50",
          "多给模型举两个聊天例子",
        ],
        answer: 1,
        explain: "提示词本质上是概率软约束，资金与权限红线必须由确定性后端代码强制拦截。",
      },
    ],
  },

  "03-json-guard": {
    summary: "用「JSON Mode + 外壳剥离 + Schema 强校验 + 报错回喂自愈」把自然语言稳定变成程序可直接消费的结构化对象。",
    whyItMatters:
      "下游业务系统（入库、建工单、调接口）需要的是严格的 JSON 字段，而不是一段客套话。哪怕你在 Prompt 里写「只输出 JSON」，模型仍经常包一层 ```json 代码块、拼错字段名、漏掉必填项，或者把枚举值改写，直接导致后端 `json.loads()` 崩溃。",
    principle:
      "工业级结构化输出采用四层漏斗：第 1 层在采样阶段通过 response_format（或 Structured Outputs）压制非 JSON 语法；第 2 层用正则兜底剥离 Markdown 围栏与前后寒暄；第 3 层用 Pydantic/Schema 校验字段类型与枚举值；第 4 层把精确的校验报错原文回喂给模型定向修复，同时用 max_retries 限制重试次数。",
    flowBreakdown: [
      { step: "1. 低温度 + JSON 约束", detail: "设置 temperature=0 与 response_format={type:'json_object'}，并在 Prompt 写明字段与枚举。" },
      { step: "2. 脏外壳清洗", detail: "正则提取首尾花括号 {...}，剥离 ```json 围栏或模型附带的解释文字。" },
      { step: "3. Schema 强校验", detail: "检查必填字段、数据类型、数值范围和合法枚举，防止「语法对但业务错」。" },
      { step: "4. 报错回喂自愈", detail: "校验失败时将具体错误原因追加进 messages 让模型修正，最多重试 2 次，超限走降级。" },
    ],
    compareTitle: "结构化输出四档可靠性方案对比",
    compareHeaders: ["方案", "能保证什么", "仍可能出现的问题"],
    compareRows: [
      { item: "纯 Prompt 要求", spec: "成本最低，零接口依赖", scene: "频繁附带 Markdown 外壳、漏字段或语法报错" },
      { item: "JSON Mode", spec: "100% 保证输出合法 JSON 语法", scene: "不保证字段名正确、不保证枚举值合法" },
      { item: "JSON Mode + Pydantic 自愈", spec: "语法 + 字段类型 + 业务枚举全校验", scene: "极端情况多 1~2 次重试耗时，生产通用首选" },
    ],
    codeHighlights: [
      { code: 'response_format={"type": "json_object"}', desc: "在解码采样层限制非法字符，保证返回一定是可解析的 JSON 语法。" },
      { code: 'm = re.search(r"\\{[\\s\\S]*\\}", raw)', desc: "即使底层模型不支持 JSON Mode 或夹带了 ```json，也能可靠剥出核心对象。" },
      { code: "messages.append({'role':'user', 'content': f'校验失败:{err}，请修正'})", desc: "把具体报错字段反馈给模型，自愈成功率通常高于盲目重跑。" },
    ],
    pitfalls: [
      "开启 JSON Mode 时，必须在 Prompt 中显式包含「JSON」字样，否则部分 OpenAI 兼容接口会直接报 400 错误。",
      "自愈重试一定要设上限（一般 max_retries=2），超限后记录原始响应并走人工/默认值降级，严禁 while True 死循环烧费。",
      "字段命名尽量语义直观（如 order_id 而非 f1），并在 Schema 注释中列出所有允许的枚举值。",
    ],
    interviewQAs: [
      {
        q: "JSON Mode 和 Structured Outputs（严格 JSON Schema 解码）有什么本质区别？",
        a: "JSON Mode 只保证输出符合 JSON 语法，但模型仍可能漏字段、改字段名或填错类型；Structured Outputs 通过有限状态机（FSM / Grammar Constrained Decoding）在每一步 Token 采样时直接屏蔽不符合目标 JSON Schema 的 Token，能 100% 保证结构合规。",
        tip: "面试官加分项：说明即使开启了 Structured Outputs，业务语义（如订单号是否存在于数据库）仍需代码二次校验。",
      },
      {
        q: "模型结构化输出校验失败后，直接重试和「报错回喂重试」区别在哪？",
        a: "直接重试在 temperature=0 时几乎会复现一模一样的错误；而把 Pydantic/Schema 的具体报错信息（如缺了哪个字段、枚举只允许哪些值）追加进对话历史，相当于给模型提供了定向修正信号，首轮修复率极高。",
        tip: "面试官加分项：补充提到重试必须带 max_retries 熔断与监控指标，长期高重试率说明 Prompt 或 Schema 设计有缺陷。",
      },
    ],
    quizzes: [
      {
        q: "关于 response_format={'type': 'json_object'}（JSON Mode），以下说法正确的是？",
        options: [
          "开启后就完全不需要再做业务字段校验了",
          "它保证语法是合法 JSON，但仍需代码校验字段完整性与枚举值",
          "开启后会自动把 temperature 强制设为 1.0",
          "开启后无法在 System Prompt 中写业务规则",
        ],
        answer: 1,
        explain: "JSON Mode 仅约束 JSON 语法合法性，业务字段名、类型与枚举值仍需 Pydantic 或确定性代码校验。",
      },
      {
        q: "当校验失败触发「报错回喂自愈」时，最关键的防失控措施是？",
        options: [
          "不断调高 temperature 直到蒙对为止",
          "设置最大重试次数（如 max_retries=2）并在超限后安全降级",
          "把历史消息全部清空再重试",
          "让前端弹窗展示 Python 报错堆栈",
        ],
        answer: 1,
        explain: "有界重试 + 降级兜底是生产环境防止死循环烧费与超时雪崩的硬规则。",
      },
    ],
  },

  "04-memory-window": {
    summary: "理解大模型无状态本质，用「滑动窗口裁剪 + System 锚定」实现可控成本的多轮连续对话。",
    whyItMatters:
      "大模型 API 每次请求都是完全独立的「金鱼记忆」——你不把历史对话重新发过去，它根本不知道上一句聊了什么。但反过来，如果把几十轮聊天记录原封不动全塞进去，不仅单次 Token 费呈平方级暴涨，还会很快撞破上下文窗口上限导致报错。",
    principle:
      "所谓「多轮对话」，本质是服务端或客户端在每次请求前把 [system, ...history, current_user] 拼成完整 messages 数组重发。滑动窗口（Sliding Window）策略只保留最近 N 轮（即最近 2N 条 user/assistant 消息），同时把 System Prompt 永远钉在索引 0，兼顾短期连贯性与 Token 预算上限。",
    flowBreakdown: [
      { step: "1. 读取会话历史", detail: "按 session_id 从内存/Redis/数据库取出该用户的历史问答对。" },
      { step: "2. 窗口切片裁剪", detail: "只取最近 max_turns * 2 条消息（特别注意 max_turns=0 的负零切片坑）。" },
      { step: "3. 拼装完整上下文", detail: "按 [system] + window + [本轮 user] 顺序组装，保证系统指令不被裁掉。" },
      { step: "4. 成对回写历史", detail: "模型成功返回后，再把本轮 user 与 assistant 成对写入历史，保持角色严格交替。" },
    ],
    compareTitle: "三种短期对话记忆策略对比",
    compareHeaders: ["记忆策略", "Token 成本", "优缺点与适用场景"],
    compareRows: [
      { item: "全量拼接", spec: "随轮次线性/平方级暴涨", scene: "仅适合 3~5 轮以内的极短会话，长对话必爆窗" },
      { item: "固定滑动窗口", spec: "严格封顶（O(N) 常量上限）", scene: "实现简单、延迟稳，适合绝大多数客服与闲聊" },
      { item: "窗口 + 滚动摘要", spec: "低且平稳（多一次轻量摘要）", scene: "超长任务型对话，早期关键事实浓缩为摘要保留" },
    ],
    codeHighlights: [
      { code: "window = [] if max_turns <= 0 else history[-(max_turns * 2):]", desc: "规避 Python 经典陷阱：当 k=0 时 history[-0:] 等于 history[0:] 会把全量历史都带进去！" },
      { code: "messages = [system_msg] + window + [user_msg]", desc: "System Prompt 永远独立置于首位，绝不参与滑动窗口淘汰。" },
      { code: "history.extend([user_msg, assistant_msg])", desc: "仅在请求成功后成对追加，防止网络报错留下悬空的连续两条 user 消息。" },
    ],
    pitfalls: [
      "Python 切片 `history[-0:]` 会返回完整列表而非空列表，窗口为 0 时必须显式分支判断。",
      "生产环境多实例部署时，对话历史不能只存在单机内存列表里，必须按 session_id 持久化到 Redis 或数据库。",
      "若对话中穿插了 tool_calls 与 role='tool' 消息，裁剪窗口时不能把 tool_call 和对应的 tool_result 拆散，否则接口会直接报 400。",
    ],
    interviewQAs: [
      {
        q: "为什么说大模型接口本身是无状态的？多轮对话的成本为什么会越来越贵？",
        a: "HTTP API 每次调用彼此独立，服务端不会替你记住上一轮内容。为了维持上下文，客户端每轮都必须把历史消息重新作为 Input Token 发送一遍；第 k 轮要重传前 k-1 轮内容，因此累计 Input Token 随轮次呈 O(k²) 增长。",
        tip: "面试官加分项：顺带提到 Prefix/Prompt Caching 可以对前面不变的历史前缀命中缓存，将重复输入成本降低 50%~90%。",
      },
      {
        q: "滑动窗口裁剪带工具调用（Tool Calls）的历史记录时，最容易踩什么坑？",
        a: "如果机械按条数切片，可能把 assistant 的 tool_calls 裁掉却留下了孤立的 role='tool' 消息（或反之），OpenAI/Claude 等严格校验消息配对协议的接口会直接返回 400 Bad Request。裁剪必须以「完整一轮交互」为原子边界。",
        tip: "面试官加分项：说明可以在裁剪后将过旧的冗长工具返回替换为简短摘要占位符。",
      },
    ],
    quizzes: [
      {
        q: "在 Python 中，当 max_turns = 0 时，执行 history[-(max_turns * 2):] 的结果是？",
        options: ["返回空列表 []", "返回完整列表 history 的浅拷贝", "抛出 IndexError 异常", "返回最后一条消息"],
        answer: 1,
        explain: "-(0 * 2) 等于 0，history[0:] 会返回整个历史列表！因此必须单独判断 max_turns <= 0 返回 []。",
      },
      {
        q: "滑动窗口裁剪时，以下哪项内容绝对不应该被裁掉？",
        options: ["10 轮之前的寒暄消息", "索引 0 位置的 System Prompt", "已经过期的一次性查询结果", "重复的确认话术"],
        answer: 1,
        explain: "System Prompt 定义了身份、规则和格式，必须始终锚定在 messages 最前面。",
      },
    ],
  },

  "05-long-term-memory": {
    summary: "把用户跨会话的稳定偏好抽取成结构化画像（Upsert / Forget），让 Agent 真正「记得你是谁」。",
    whyItMatters:
      "滑动窗口解决的只是「同一场对话」里的短期记忆。只要用户刷新页面或隔天新建会话，窗口就清零了——用户昨天刚强调「我喜欢顺丰包邮、不要电话推销、默认发深圳地址」，今天又得重说一遍，体验瞬间退回十年前的机械客服。",
    principle:
      "长期记忆的核心架构是「读写分离 + 事实去重」：写入侧在对话中识别并抽取高价值的稳定事实（偏好、身份、常用约束），按固定 Key 执行冲突覆盖（Upsert）而不是无脑追加；读取侧在新会话启动时，按 user_id 检索最新画像并格式化注入 System Prompt，同时支持用户主动要求遗忘（Forget）。",
    flowBreakdown: [
      { step: "1. 事实抽取（Extract）", detail: "从对话中识别跨会话仍有效的稳定偏好（如地址、禁忌、称呼），过滤一次性闲聊。" },
      { step: "2. 冲突覆盖（Upsert）", detail: "同一维度（如 preferred_courier）用新值覆盖旧值，防止画像里同时出现「要顺丰」和「不要顺丰」。" },
      { step: "3. 跨会话注入（Recall）", detail: "新会话初始化时将画像渲染为结构化清单拼进 System Prompt，实现「秒懂老用户」。" },
      { step: "4. 显式遗忘（Forget）", detail: "提供删除指定记忆项的能力，满足隐私合规（GDPR/个人信息保护）与纠错需求。" },
    ],
    compareTitle: "短期记忆、工作记忆与长期记忆分工",
    compareHeaders: ["记忆层级", "生命周期与载体", "存放什么内容"],
    compareRows: [
      { item: "短期记忆（STM）", spec: "单次会话，滑动窗口 messages", scene: "最近 3~8 轮对话上下文、指代消解" },
      { item: "工作记忆（WM）", spec: "单次任务执行期间的 State", scene: "当前 ReAct 推理中间结果、已查订单草稿" },
      { item: "长期记忆（LTM）", spec: "跨会话持久化（KV/向量库）", scene: "用户稳定偏好、历史购买画像、固定工作习惯" },
    ],
    codeHighlights: [
      { code: "store.upsert(user_id, key, value, updated_at=...)", desc: "按稳定 Key 覆写并记录时间戳，从根源避免新旧偏好打架。" },
      { code: "store.forget(user_id, key)", desc: "当用户说「别记我手机号」或偏好失效时，支持精确擦除。" },
      { code: "to_prompt_block(profile)", desc: "将结构化字典渲染为紧凑的【已知用户画像】文本块注入 System Prompt。" },
    ],
    pitfalls: [
      "严格区分「一次性意图」和「长期偏好」：用户今天说「帮我买张去上海的票」是临时任务，不要错误写进「常驻城市=上海」。",
      "长期记忆必须严格按 user_id / tenant_id 隔离，绝不允许跨用户串号泄露隐私。",
      "定期做记忆衰减或过期清理：附带 updated_at 与置信度，长期未验证的旧画像应降权或提醒确认。",
    ],
    interviewQAs: [
      {
        q: "长期记忆系统最常见的「记忆污染 / 记忆冲突」问题怎么解决？",
        a: "第一是准入门禁，只抽取跨会话稳定事实，拒绝临时状态；第二是 Upsert 合并策略（Mem0 / Zep 常用做法），写入前先检索相似旧记忆，判断是 ADD、UPDATE 还是 DELETE，用新事实覆盖矛盾旧事实；第三是附带时间戳与来源，冲突时以最新为准。",
        tip: "面试官加分项：提到把用户主动确认的偏好设为高优先级，高于模型隐式推断的偏好。",
      },
      {
        q: "长期记忆该用 KV 关系库还是向量数据库存储？",
        a: "结构化高频画像（昵称、会员等级、默认地址、核心偏好）用 KV/关系库按 user_id 精确读写最稳；非结构化的历史情景片段（如上个月讨论过的方案细节）用向量库按语义 Top-K 召回。生产中往往是「KV 画像 + 向量情景记忆」混合架构。",
        tip: "面试官加分项：指出画像条目少时直接全量注入 System Prompt，条数多后再按当前问题做语义筛选。",
      },
    ],
    quizzes: [
      {
        q: "用户上周说「以后默认发顺丰」，今天说「以后改发京东物流」，长期记忆系统应该怎么做？",
        options: [
          "两条都原样追加进 Prompt，让模型自己猜",
          "按 preferred_courier Key 执行 Upsert 覆盖为京东物流并更新时间戳",
          "直接清空该用户的全部记忆",
          "忽略今天的说法，坚持最初记录",
        ],
        answer: 1,
        explain: "冲突覆盖（Upsert）能保证同一维度的用户偏好始终唯一且最新，避免矛盾指令导致模型困惑。",
      },
      {
        q: "以下哪条信息最适合写入用户的长期记忆画像？",
        options: [
          "「帮我算一下 123 * 456」",
          "「我对花生过敏，以后推荐零食绝对不要含坚果」",
          "「今天北京天气怎么样」",
          "「把上面那段话翻译成英文」",
        ],
        answer: 1,
        explain: "过敏禁忌属于跨会话长期稳定且高价值的个人约束，其余均为一次性临时任务。",
      },
    ],
  },

  "06-context-engineering": {
    summary: "用「工具报文瘦身 + Token 预算分配 + 旧历史摘要」提升上下文信噪比，花更少的钱得到更准的回答。",
    whyItMatters:
      "很多 Agent 变笨并不是模型能力不行，而是上下文被垃圾信息淹没了：一次数据库查询吐出 80 个字段的巨型 JSON、10 轮废话占满 90% 窗口，真正关键的系统规则和最新问题被挤在中间（Lost in the Middle），既烧钱又让模型频频答非所问。",
    principle:
      "上下文工程（Context Engineering）把上下文窗口当成稀缺的「CPU 内存」来精细调度：在请求发出前按固定预算（Token Budget）分配配额——先保留不可动摇的系统指令与本轮问题，再对工具返回做白名单字段裁剪（Tool Payload Compaction），最后倒序装入最新对话，超预算的早期对话压缩成几行核心摘要。",
    flowBreakdown: [
      { step: "1. 工具报文瘦身", detail: "只保留业务真正需要的 4~6 个核心字段（keep_keys），直接砍掉 70%+ 无关元数据和日志噪声。" },
      { step: "2. 预算倒序装配", detail: "先扣除 system + 当前问题 + 证据的 Token，剩余预算从最新一轮往回装入历史。" },
      { step: "3. 溢出历史摘要", detail: "放不进预算的早期对话不是一丢了之，而是提取实体（订单号、金额、约定）压缩为 1 段摘要。" },
      { step: "4. 位置优化排布", detail: "将高权重指令放最前、最新证据与用户问题放最后，避开注意力衰减最严重的中间区域。" },
    ],
    compareTitle: "Context Engineering 核心优化手段对比",
    compareHeaders: ["优化手段", "主要收益", "工程实现要点"],
    compareRows: [
      { item: "Tool 输出裁剪", spec: "Token 暴降 50%~80%，显著降幻觉", scene: "在工具层用白名单字段投影，不把原始 DB 行全吐给 LLM" },
      { item: "预算倒序装配", spec: "永不触发超长报错，成本可预测", scene: "发送前估算 Token，优先保全最新轮次" },
      { item: "滚动摘要压缩", spec: "保留长程关键事实，省空间", scene: "摘要 Prompt 明确要求保留数字、编号与未决事项" },
    ],
    codeHighlights: [
      { code: "compact = {k: raw[k] for k in keep_keys if k in raw}", desc: "白名单投影裁剪工具返回，彻底消除无用字段对模型注意力的干扰。" },
      { code: "for msg in reversed(history): if used + cost <= budget: ...", desc: "按剩余预算倒序装入，确保离当前最近的上下文优先保留。" },
      { code: "estimate_tokens(text)", desc: "请求发出前做轻量 Token 估算与硬熔断，把单次成本锁死在预算红线内。" },
    ],
    pitfalls: [
      "不要迷信「百万上下文窗口」就把整库日志全塞进去：窗口越大，推理延迟越高、费用越贵，且无关噪声越多（Context Rot）准确率反而下降。",
      "摘要压缩时必须强制保留「硬实体」（订单号、时间、金额、约束条件），否则摘要后模型会丢失关键参数。",
      "对单个工具返回必须设置硬字符上限（如 4000 字符），超长内容只返回 Top 片段并提示分页或过滤查询。",
    ],
    interviewQAs: [
      {
        q: "2025~2026 年大家都在讲 Context Engineering（上下文工程），它和传统 Prompt Engineering 有什么区别？",
        a: "Prompt Engineering 聚焦于「怎么写好静态指令文本」；Context Engineering 是更宏观的系统工程，关注在有限窗口与成本预算下，动态决定「每一轮到底把哪些系统规则、历史摘要、RAG 证据、裁剪后的工具输出和长期记忆，按什么顺序装进上下文」，核心指标是信噪比。",
        tip: "面试官加分项：结合 Lost in the Middle 和 Context Rot 现象说明「给得多 ≠ 答得准」。",
      },
      {
        q: "如果一个工具查询返回了 200 条商品列表，工程上应该如何处理才不撑爆上下文？",
        a: "三步法：第一，工具参数支持分页/过滤（limit、fields）；第二，代码层做字段白名单投影，只留 id、名称、价格、库存等核心键；第三，超过阈值时只返回前 N 条并在结果中附带 total_count 与「请缩小筛选条件」提示，引导 Agent 二次精确查询。",
        tip: "面试官加分项：提到大文件/大结果可写入临时文件或工作区，只把文件路径和前几行摘要放进上下文（Offloading）。",
      },
    ],
    quizzes: [
      {
        q: "为什么在拥有 128K 超大上下文窗口的模型上，依然需要做 Context Engineering？",
        options: [
          "因为大模型不能处理中文长文本",
          "因为塞入过多无关噪声会导致注意力稀释（准确率下降）、延迟飙升且 Token 成本大增",
          "因为超过 1000 字 API 就会强制报错",
          "只是为了兼容老旧浏览器",
        ],
        answer: 1,
        explain: "上下文窗口大不代表信噪比高，无关信息会引发 Context Rot、拖慢 TTFT 延迟并推高费用。",
      },
      {
        q: "当历史对话超出 Token 预算时，以下哪种处理顺序最合理？",
        options: [
          "先删 System Prompt，尽量保留早期寒暄",
          "保留 System Prompt 与本轮问题，倒序保留最新几轮，将更早历史压缩为含关键实体的摘要",
          "随机删除一半历史消息",
          "直接拒绝回答用户",
        ],
        answer: 1,
        explain: "锚定指令与最新轮次 + 早期摘要压缩，能在严格控费的同时最大程度保留任务连贯性。",
      },
    ],
  },

  "07-rag-anti-hallucination": {
    summary: "搭建「重叠切片 → 检索召回 → 阈值拒答门禁 → 溯源生成」完整 RAG 闭环，根治私有知识幻觉。",
    whyItMatters:
      "大模型训练截止后根本不知道你们公司最新的退换货条款、内部流程或私有手册。直接问它，它不仅不会老实说「不知道」，反而会用极其自信的语气编造一条看似合理的假政策——这就是让企业最头疼的「幻觉事故」。",
    principle:
      "RAG（Retrieval-Augmented Generation，检索增强生成）把「闭卷瞎猜」变成「开卷查书」：离线阶段把私有文档按带重叠窗口（Overlap）的策略切分成小块并建索引；在线阶段先检索与问题最相关的 Top-K 片段，经过相似度阈值门禁（低于阈值直接短路拒答），最后把命中的原文塞进上下文并要求模型严格照卷作答、标明出处。",
    flowBreakdown: [
      { step: "1. 重叠切片（Chunking）", detail: "将长文档切成 300~500 字卡片，相邻块保留 10%~20% 重叠区，避免把前提与例外切散。" },
      { step: "2. 相似度召回（Retrieve）", detail: "把用户问题与切片做语义匹配，挑出分数最高的 Top-K 候选证据。" },
      { step: "3. 阈值门禁（Threshold Gate）", detail: "若最高相似度低于预设门禁（如 0.35），直接短路拒答，绝不硬塞不相关文本误导模型。" },
      { step: "4. 约束生成与溯源", detail: "配合低温度（0.1）与「仅依据参考资料回答」指令，输出答案并附上命中来源标题。" },
    ],
    compareTitle: "文档切分（Chunking）常见策略对比",
    compareHeaders: ["切分方式", "特点", "工程建议"],
    compareRows: [
      { item: "固定字符硬切", spec: "实现最简单，但易拦腰切断完整句子", scene: "仅适合快速验证 Demo，不推荐直接上线" },
      { item: "递归语义+重叠切分", spec: "优先按标题/段落/句号切，保留 15% Overlap", scene: "绝大多数 PDF/Markdown/手册的通用主力方案" },
      { item: "父子文档（Parent-Child）", spec: "小块用于精确检索，命中后返回大块上下文", scene: "条款复杂、前后文依赖强的法务/制度文档" },
    ],
    codeHighlights: [
      { code: "step = max(1, chunk_size - overlap)", desc: "重叠窗口保证跨段边界的关键例外条款（如「但定制商品除外」）不会在切分时丢失。" },
      { code: "hits = [c for c in scored if c.score >= threshold]", desc: "无合格证据立刻短路拒答，既省 LLM 调用费，又从源头阻断幻觉。" },
      { code: "temperature=0.1 + '严禁编造参考资料外的内容'", desc: "双保险约束模型只做「忠实整理」而非「自由创作」。" },
    ],
    pitfalls: [
      "切忌用固定字数硬切却不留 Overlap：很多政策「前一句说支持退货，后一句说拆封除外」，一刀切开就会酿成客诉。",
      "相似度阈值不能拍脑袋写死：不同 Embedding 模型的余弦分数分布差异很大，必须用真实正反例测试集标定。",
      "知识库更新时必须同步删除并重建旧切片，否则新旧条款同时被召回，模型会自相矛盾。",
    ],
    interviewQAs: [
      {
        q: "RAG 效果不好（答不准或漏答），你会按什么顺序排查定位？",
        a: "严格按链路二分排查：先看「召回层」——正确答案所在的文档块有没有进 Top-K？没进就是切分太碎/太粗、文档解析丢表格、或检索模型不匹配；进了却答错就是「生成层」——上下文噪声太多、Prompt 约束太弱或温度太高。绝大多数 RAG 事故出在召回与文档清洗，而不是大模型本身。",
        tip: "面试官加分项：提出用 Recall@K（召回率）与 Faithfulness（忠实度）把检索评估和生成评估拆开量化。",
      },
      {
        q: "为什么要给每个文档切片（Chunk）拼接所属标题/路径元信息？",
        a: "单独看一个切片「保修期为 2 年，人为损坏除外」，脱离上下文根本不知道说的是耳机还是电脑。把文档标题和章节路径拼进切片头部（Contextual Chunking），能同时显著提升检索召回率与生成准确度。",
        tip: "面试官加分项：提到 Anthropic 的 Contextual Retrieval 思路，离线为切片补充简短背景说明。",
      },
    ],
    quizzes: [
      {
        q: "在 RAG 文档切分时设置 overlap（重叠窗口，如 15%）的核心目的是什么？",
        options: [
          "为了把向量数据库体积撑大一倍",
          "防止关键语义或例外条款恰好落在切分边界而被拦腰截断",
          "为了让大模型输出更长的废话",
          "替代相似度阈值门禁",
        ],
        answer: 1,
        explain: "重叠窗口让相邻切片共享边界上下文，极大降低把主句与补充/例外条件切散的风险。",
      },
      {
        q: "当用户提问在知识库中最高相似度低于门禁阈值时，系统最合理的做法是？",
        options: [
          "把分数最低的 3 条资料硬塞给模型让它尽力回答",
          "直接短路拒答或引导转人工，避免模型凭空编造",
          "自动调高 temperature 到 1.2 重新生成",
          "直接返回 500 服务器错误",
        ],
        answer: 1,
        explain: "低于阈值说明知识库里没有可靠依据，短路拒答能同时保住准确度与 Token 成本。",
      },
    ],
  },

  "08-hybrid-agentic-rag": {
    summary: "升级「意图门控 + 向量/BM25 双路召回 + RRF 融合 + Rerank 精排」，解决专业型号与专有名词查不到难题。",
    whyItMatters:
      "纯向量检索擅长理解「退货运费怎么算」这类同义表达，但一遇到精确编号（如型号 `AX-900Pro`、错误码 `ERR_4092`、SKU 编码）往往直接抓瞎；同时如果用户只发一句「你好谢谢」，也去查一遍向量库，既浪费算力又凭空多出 300ms 延迟。",
    principle:
      "Agentic 混合 RAG 引入三层演进：首先由轻量门控判断是否需要查库（闲聊直接跳过）；其次并行执行「向量语义检索（抓意思）」与「BM25 关键词检索（抓精确型号/代码）」；接着用 RRF（倒数排名融合）公平合并两路不同量纲的结果；最后用交叉编码器（Cross-Encoder Rerank）对粗排 Top-20 做精排，只把最精准的 Top-2~3 送给大模型。",
    flowBreakdown: [
      { step: "1. 检索意图门控", detail: "识别纯寒暄/无需查库的请求直接跳过检索，大幅降低平均延迟与算力消耗。" },
      { step: "2. 双路并行粗排", detail: "向量检索捕获同义表达，BM25 精确命中型号、专有名词和错误码，互补短板。" },
      { step: "3. RRF 倒数排名融合", detail: "按 score = Σ 1/(k + rank) 融合两路排名，无需手工调归一化权重，稳定可靠。" },
      { step: "4. Rerank 精排截断", detail: "用 Cross-Encoder 对前 10~20 候选做精细相关性打分，只喂 Top-2~3 给 LLM。" },
    ],
    compareTitle: "三种检索架构能力对比",
    compareHeaders: ["检索方案", "强项", "明显短板"],
    compareRows: [
      { item: "纯 BM25 关键词", spec: "型号/编号/专有名词精确命中，极快", scene: "换个同义词就查不到（如「邮费」查不到「运费」）" },
      { item: "纯向量语义检索", spec: "擅长同义词、口语化语义理解", scene: "精确型号、错误码、罕见术语召回差" },
      { item: "混合检索 + RRF + Rerank", spec: "兼顾语义理解与精确匹配，精排纯度高", scene: "架构稍复杂，但已是生产级 RAG 标配" },
    ],
    codeHighlights: [
      { code: "if not needs_retrieval(query): return direct_chat()", desc: "Agentic 路由第一关：不需要查知识库的闲聊直接放行。" },
      { code: "rrf_score[doc_id] += 1.0 / (60 + rank)", desc: "RRF 经典常数 k=60，仅依赖名次而非原始分数，天然解决两路打分尺度不一致问题。" },
      { code: "top_docs = rerank(query, rrf_candidates[:20])[:3]", desc: "粗排求全（Recall），精排求准（Precision），两者分工把延迟和成本控制在最优区间。" },
    ],
    pitfalls: [
      "绝对不要拿 Rerank 模型直接扫全库：Cross-Encoder 需逐对计算 Query+Doc 交互，只应作用于粗排后的 Top-15~30。",
      "中文+英文混合分词时，注意保留字母、数字与连字符（如 `ORD-1001`、`AX-900`），避免分词器把型号拆成碎片。",
      "当用户提问依赖上文指代（如「那它的质保期呢？」），检索前要先做 Query Rewrite（问题改写）补全主语再查库。",
    ],
    interviewQAs: [
      {
        q: "为什么 RRF（Reciprocal Rank Fusion）比直接把向量分数和 BM25 分数加权相加更好？",
        a: "向量余弦相似度在 [0, 1] 之间，而 BM25 分数没有固定上限（可能是 3.5 也可能是 28.0），两路分数分布与量纲完全不同，直接线性加权极难调参且换库就失效；RRF 只使用排序名次 `1/(k+rank)`，完全免疫量纲差异，工程鲁棒性极高。",
        tip: "面试官加分项：指出在特别强调精确编号匹配的业务里，可以给两路 RRF 加上权重系数 w_bm25 / w_vec。",
      },
      {
        q: "双塔（Bi-Encoder / Embedding）和交叉编码器（Cross-Encoder / Rerank）有什么区别？",
        a: "Bi-Encoder 把 Query 和 Doc 分别独立编码成向量，Doc 可离线预计算，毫秒级查百万文档，但缺失词级细粒度交互；Cross-Encoder 把 Query 和 Doc 拼在一起做全注意力计算，准确度大幅提升，但无法离线预计算，所以工程上组成「Bi-Encoder 粗排 + Cross-Encoder 精排」两阶段漏斗。",
        tip: "面试官加分项：顺带提到多轮对话中的 Query Rewrite 与 HyDE（假设性文档嵌入）技巧。",
      },
    ],
    quizzes: [
      {
        q: "用户在客服里输入「AX-900Pro 报错 ERR_4092 怎么处理」，哪一路检索对精准命中错误码最关键？",
        options: ["纯随机采样", "BM25 精确关键词检索", "调高 temperature", "仅依赖 System Prompt"],
        answer: 1,
        explain: "精确型号、错误码和编号属于字面强匹配场景，BM25 关键词检索远比纯语义向量稳健。",
      },
      {
        q: "关于 Rerank（精排）在 RAG 链路中的正确用法是？",
        options: [
          "直接对知识库全量 10 万个切片做 Rerank",
          "先用混合检索粗排召回 Top-15~20，再用 Rerank 精排选出 Top-2~3 喂给模型",
          "把 Rerank 放在大模型生成答案之后",
          "有了 Rerank 就不需要做文档切分了",
        ],
        answer: 1,
        explain: "粗排保证召回覆盖率与速度，Rerank 聚焦少量候选做高精度排序，兼顾效果与延迟。",
      },
    ],
  },

  "09-function-calling": {
    summary: "通过「JSON Schema 声明 + 白名单分发 + 两段式回传」，让大模型安全长出查库与办业务的「手脚」。",
    whyItMatters:
      "纯聊天模型被困在文字世界里：用户问「订单 ORD-1001 发到哪了？」，它要么两手一摊让用户自己查，要么编造假物流。但反过来，如果直接把模型吐出来的函数名用 `eval()` 执行而不做白名单与参数校验，一次幻觉或提示词注入就能打穿后端系统。",
    principle:
      "Function Calling 的核心设计是「决策与执行彻底解耦」：大模型永远不直接碰数据库或执行代码！第 1 轮调用时，我们把工具说明书（TOOLS JSON Schema）附带给模型，模型判断需要查库时只返回一张结构化「工单（tool_calls）」；本地 Python 程序先过白名单字典与正则参数校验，安全执行真实函数，再把查询结果以 `role='tool'` 发回模型做第 2 轮自然语言总结。",
    flowBreakdown: [
      { step: "1. 挂载工具说明书", detail: "通过 tools 参数传入函数名、用途描述与 JSON Schema 参数定义。" },
      { step: "2. 模型生成调用工单", detail: "模型分析意图后不直接瞎答，而是返回 tool_calls=[{id, name, arguments}]。" },
      { step: "3. 白名单校验与执行", detail: "本地代码查 TOOL_REGISTRY 白名单、校验入参正则格式，安全调用真实函数。" },
      { step: "4. 回传结果生成答复", detail: "将执行结果以 role='tool' + tool_call_id 追加进 messages，由模型整理成人话回复。" },
    ],
    compareTitle: "工具调用安全防御要点对比",
    compareHeaders: ["风险点", "危险写法", "生产级安全写法"],
    compareRows: [
      { item: "工具分发", spec: "eval(name)(**args) 动态执行", scene: "显式 TOOL_REGISTRY 白名单字典查找，未知一律拦截" },
      { item: "参数校验", spec: "直接把模型参数拼进 SQL", scene: "Pydantic/正则强校验 + 参数化查询，防注入" },
      { item: "返回体积", spec: "把数据库 50 个字段原样返回", scene: "裁剪核心 5 字段 + 异常返回清晰 error 说明" },
    ],
    codeHighlights: [
      { code: "TOOLS = [{'type':'function', 'function':{'name':..., 'parameters':...}}]", desc: "Schema 里的 description 和格式示例（如 ORD-1001）直接决定模型选工具和填参数的准确率。" },
      { code: "fn = TOOL_REGISTRY.get(call.function.name)", desc: "白名单注册表分发：哪怕模型产生幻觉编出一个 delete_all_db，也会被安全拦截。" },
      { code: "{'role':'tool', 'tool_call_id': call.id, 'content': json.dumps(res)}", desc: "tool_call_id 必须与上一轮 assistant 的 tool_calls.id 严格一一对应。" },
    ],
    pitfalls: [
      "工具数量过多（如一次塞 40 个工具）会导致模型选错工具且大幅消耗 Input Token，建议按意图路由只挂载当前相关的 3~8 个工具。",
      "参数 description 务必写清格式、单位和示例（如「订单号，格式为 ORD-xxxx」），比改模型本身提效更快。",
      "查不到数据时不要抛未捕获异常，应返回 `{\"ok\": false, \"error\": \"未找到订单 ORD-9999\"}`，让模型自然提示用户核对。",
    ],
    interviewQAs: [
      {
        q: "Function Calling 执行工具时，究竟是大模型执行的代码，还是我们的业务程序执行的代码？",
        a: "完全是我们自己的业务程序执行的。大模型只负责根据上下文和工具 Schema 输出结构化的「调用意图 JSON（函数名 + 参数）」，真正做鉴权、校验、查库、发 HTTP 请求的是宿主程序，这样才能把安全边界牢牢控制在开发者手里。",
        tip: "面试官加分项：顺带区分「只读工具（查订单）」与「写操作工具（退款/改址）」应实施不同的审批权限分级。",
      },
      {
        q: "如何提升大模型 Function Calling 的工具选择与参数填充准确率？",
        a: "四板斧：① 工具职责单一清晰，避免两个工具功能重叠；② description 写明「何时用、何时不用」及参数格式示例；③ 善用 JSON Schema 的 enum、required 与类型约束；④ 减少单次挂载工具总数，并用真实失败 case 补充少样本示范。",
        tip: "面试官加分项：提到并行工具调用（Parallel Tool Calling）可让模型一次返回多个独立 tool_calls 降低往返轮次。",
      },
    ],
    quizzes: [
      {
        q: "在 Function Calling 两段式往返中，把本地函数执行结果传回给模型时，消息的 role 应设为？",
        options: ["system", "tool（并携带对应的 tool_call_id）", "assistant", "admin"],
        answer: 1,
        explain: "OpenAI 兼容协议规定工具执行结果必须以 role='tool' 且匹配原 tool_call_id 的形式回传。",
      },
      {
        q: "为了防止模型幻觉调用未授权函数或被注入恶意函数名，最核心的代码防线是？",
        options: [
          "用 Python 的 eval() 动态运行任意函数名",
          "使用显式白名单字典 TOOL_REGISTRY 映射，并对入参做 Schema/正则校验",
          "把所有数据库密码写进 System Prompt",
          "关闭 JSON 解析报错",
        ],
        answer: 1,
        explain: "显式白名单注册表 + 入参强校验是工具执行层的绝对底线，严禁 eval/exec。",
      },
    ],
  },

  "10-mcp-protocol": {
    summary: "掌握 MCP（Model Context Protocol）标准协议，用「动态发现 tools/list + 统一调用 tools/call」告别 N×M 胶水代码。",
    whyItMatters:
      "以前你有 5 个 AI 客户端（Cursor、Claude、自研客服、内部助手）和 10 个外部系统（数据库、GitHub、飞书、Jira、订单库），就得写 5×10 = 50 套互不兼容的胶水插件；任何一个接口改参数，所有 Agent 全得跟着改代码重新发版。",
    principle:
      "MCP（Model Context Protocol）被称为「AI 世界的 USB-C 接口」。它基于标准 JSON-RPC 2.0 协议，将能力提供方抽象为 MCP Server（暴露 Tools / Resources / Prompts），将智能体宿主抽象为 MCP Client。Client 启动时通过 `tools/list` 动态拉取工具清单与 Schema，需要行动时发 `tools/call` 统一调用，实现智能体与外部系统的彻底解耦。",
    flowBreakdown: [
      { step: "1. 建立协议连接", detail: "本地工具常用 stdio 管道通信，跨网络微服务常用 Streamable HTTP / SSE 通信。" },
      { step: "2. 动态能力发现", detail: "Client 发送 tools/list，Server 返回当前所有可用工具名、描述与 inputSchema。" },
      { step: "3. 标准化工具调用", detail: "模型选定工具后，Client 发送 tools/call（带 name 与 arguments）触发 Server 执行。" },
      { step: "4. 统一信封回传", detail: "Server 返回标准 {content:[{type:'text', text:...}]} 信封，Client 原样交回模型推理。" },
    ],
    compareTitle: "Function Calling 与 MCP 协议关系对比",
    compareHeaders: ["维度", "Function Calling", "MCP（Model Context Protocol）"],
    compareRows: [
      { item: "所在层级", spec: "模型层能力（LLM 怎么提出调用请求）", scene: "传输与生态协议层（工具如何标准化封装与发现）" },
      { item: "耦合方式", spec: "工具代码通常写死在当前 Agent 进程内", scene: "Server 独立部署，任意 MCP Client 即插即用" },
      { item: "协同关系", spec: "两者不是替代关系，而是上下游配合", scene: "MCP 发现工具 Schema → 喂给模型做 Function Calling" },
    ],
    codeHighlights: [
      { code: '{"jsonrpc":"2.0", "method":"tools/list", "id":1}', desc: "无需硬编码工具列表，新增工具只需在 Server 端发布，Client 自动发现。" },
      { code: '{"jsonrpc":"2.0", "method":"tools/call", "params":{"name":..., "arguments":...}}', desc: "统一调用协议，屏蔽底层 Python/Java/Go/数据库等各种异构实现。" },
      { code: '{"content":[{"type":"text", "text": json_str}]}', desc: "标准返回信封格式，同时支持文本、图片与嵌入式资源。" },
    ],
    pitfalls: [
      "不要一口气挂载十几个 MCP Server 塞进上百个工具：工具过多会急剧拉高 Token 费并导致模型选工具准确率暴跌，需做按需路由或工具检索。",
      "接入第三方 MCP Server 时必须遵循最小权限原则（只读 Token、目录沙箱、调用超时），谨防 Tool Poisoning（恶意工具描述注入）。",
      "MCP 只负责标准通信，不自带业务审批；涉及资金、删库、发邮件等写操作，仍需在 Client 侧叠加 Hooks 或人工确认门禁。",
    ],
    interviewQAs: [
      {
        q: "面试高频题：有了 Function Calling，为什么还需要 MCP？它们是什么关系？",
        a: "Function Calling 解决的是「模型如何输出结构化调用意图」，但工具的定义、鉴权、运行和复用各家各自为战（N×M 集成爆炸）；MCP 解决的是「工具提供方（Server）和智能体宿主（Client）之间的标准化接入协议」（把 N×M 降成 N+M）。实际落地中两者配合使用：Client 通过 MCP 动态拿到工具清单，再转成 Function Calling 的 tools 参数交给模型。",
        tip: "面试官加分项：顺带说出 MCP 暴露的三大原语——Tools（模型可控动作）、Resources（只读上下文数据）、Prompts（可复用指令模板）。",
      },
      {
        q: "MCP 协议的两种主要传输方式 stdio 和 Streamable HTTP 分别适合什么场景？",
        a: "stdio 通过子进程标准输入/输出通信，零网络开销、配置简单，适合本机桌面端（如 IDE、本地文件系统、本地 CLI 工具）；Streamable HTTP 走标准 HTTP/SSE，支持远程多租户、鉴权（OAuth/Bearer）、负载均衡和统一审计网关，适合企业生产微服务环境。",
        tip: "面试官加分项：提到企业落地时通常需要一层 MCP Gateway 做统一鉴权、限流和审计日志。",
      },
    ],
    quizzes: [
      {
        q: "MCP 协议中，客户端用来动态获取服务端暴露了哪些工具及其参数 Schema 的标准方法是？",
        options: ["tools/discover_all", "tools/list", "system/get_api", "agent/fetch"],
        answer: 1,
        explain: "MCP 规范使用 JSON-RPC 方法 tools/list 进行工具能力发现，使用 tools/call 执行具体调用。",
      },
      {
        q: "关于 Function Calling 与 MCP 的关系，以下哪项描述最准确？",
        options: [
          "MCP 出现后，大模型不再需要 Function Calling 能力",
          "MCP 负责标准化工具发现与调用协议，Function Calling 负责模型决策调用，两者上下游配合",
          "MCP 只能用于 Python 语言",
          "Function Calling 比 MCP 更适合跨团队复用外部工具",
        ],
        answer: 1,
        explain: "MCP 统一了工具接入生态，获取到的工具 Schema 最终仍通过 Function Calling（或等价机制）驱动模型决策。",
      },
    ],
  },
};
