<template>
  <div class="sq-card">
    <div class="sq-head">
      <div>
        <span class="sq-badge">阶段通关自测</span>
        <strong class="sq-title">{{ quizData.title }}</strong>
      </div>
      <span v-if="answeredCount > 0" class="sq-score">
        已答 {{ answeredCount }}/{{ quizData.questions.length }} · 答对 {{ correctCount }} 题
      </span>
    </div>

    <div v-for="(q, qi) in quizData.questions" :key="qi" class="sq-qbox">
      <div class="sq-q">{{ qi + 1 }}. {{ q.question }}</div>
      <div class="sq-opts">
        <button
          v-for="(opt, oi) in q.options"
          :key="oi"
          type="button"
          :class="[
            'sq-opt',
            answers[qi] === oi && oi === q.answer ? 'correct' : '',
            answers[qi] === oi && oi !== q.answer ? 'wrong' : '',
            answers[qi] !== undefined && oi === q.answer ? 'reveal-correct' : '',
          ]"
          @click="selectOption(qi, oi)"
        >
          {{ opt }}
        </button>
      </div>
      <div v-if="answers[qi] !== undefined" class="sq-explain">
        <strong>{{ answers[qi] === q.answer ? "✅ 回答正确！" : "❌ 再看看：" }}</strong>
        {{ q.explain }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive } from "vue";
import { DS_QUIZ_BANK, type QuizQ } from "./dsQuizBank";

const props = defineProps<{ stage: string }>();

const QUIZ_BANK: Record<string, { title: string; questions: QuizQ[] }> = {
  ...DS_QUIZ_BANK,
  "1": {
    title: "第一阶段（Python 基石）通关自测",
    questions: [
      {
        question: "调用大模型 API 或读写网络数据时，为什么推荐包一层 try / except？",
        options: ["让代码跑得更快", "防止网络抖动或格式异常直接让整个程序崩溃", "Python 规定必须写，否则报语法错"],
        answer: 1,
        explain: "try / except 就像安全气囊，遇到超时或 JSON 异常时能优雅降级提示，不会让程序直接死掉。",
      },
      {
        question: "在 Pandas 清洗公司 Excel 知识库前，最应该优先做哪一步？",
        options: ["把所有文字全部转成大写", "去重并过滤掉答案为空的脏数据行", "把表格转成图片再保存"],
        answer: 1,
        explain: "“垃圾进，垃圾出”，去掉重复行和空答案能让后续 RAG 检索准确率大幅提升。",
      },
      {
        question: "为什么处理多个 AI 网络请求时，FastAPI 常使用 async / await？",
        options: ["可以在等待网络回复时先去接待下一个用户（拿号并行）", "可以让大模型算得更准", "可以省掉 API Key"],
        answer: 0,
        explain: "就像点奶茶拿号并行，不干等第 1 杯做好就能同时处理第 2、3 个请求，大幅提升并发体验。",
      },
    ],
  },
  "2": {
    title: "第二阶段（大模型核心能力）通关自测",
    questions: [
      {
        question: "做严谨的客服政策问答或 JSON 字段提取时，Temperature（温度）应该怎么设？",
        options: ["调高到 1.2 让 AI 更有创意", "调低到 0.0 ~ 0.2 让输出更稳定严谨", "温度不影响输出结果"],
        answer: 1,
        explain: "低温度让模型稳定选择概率最高的标准答案，大幅减少胡说八道和 JSON 跑偏。",
      },
      {
        question: "给 DeepSeek-R1 这类推理模型（Thinking 模型）写提示词，哪种方式更好？",
        options: ["直接说清目标、背景和约束，少强行干预它的思考步骤", "必须手写 10 个详细例子强制规定每一步怎么想", "不能用中文提问"],
        answer: 0,
        explain: "推理模型自带内部草稿纸验算能力，直接给清目标和边界效果最好，过度教条反而限制发挥。",
      },
      {
        question: "想在自己电脑上零 API 费用、断网也能跑开源大模型，首选哪个工具？",
        options: ["Ollama", "Excel", "Photoshop"],
        answer: 0,
        explain: "Ollama 一行命令就能拉起本地开源模型，并且自带兼容 OpenAI 格式的 localhost:11434/v1 接口。",
      },
    ],
  },
  "3": {
    title: "第三阶段（RAG 与数据问答）通关自测",
    questions: [
      {
        question: "老板问「上个月华东区已签收订单总金额是多少？」，应该用哪种技术？",
        options: ["把几万条订单塞进 RAG 知识库猜总数", "Text2SQL 把大白话安全转成只读 SELECT 语句查数据库", "调高大模型温度让它自己估"],
        answer: 1,
        explain: "RAG 擅长查文字政策，但统计汇总必须靠 Text2SQL 让数据库精准计算，并加上只读安全护栏。",
      },
      {
        question: "混合检索（语义 + BM25）后面为什么经常还要加一个 Rerank 模型？",
        options: ["粗排先快速捞出候选，Rerank 像终面考官逐字精读把最准的顶到第 1 名", "用来压缩图片大小", "用来替代数据库存储"],
        answer: 0,
        explain: "粗排求快求全，Rerank 求准，两阶段配合能把真正回答问题的条款精准排在最前面。",
      },
      {
        question: "公司每天上新 50 款商品且价格经常变动，应该用 RAG 还是微调（LoRA）？",
        options: ["微调（每天重新训练模型）", "RAG / 查数据库（改数据秒级生效、零训练成本）", "都不行，只能人工回复"],
        answer: 1,
        explain: "高频变化的事实知识用 RAG 或查库；微调只适合固化长期不变的说话风格或极速格式习惯。",
      },
    ],
  },
  "4": {
    title: "第四阶段（Agent、框架与上线）通关自测",
    questions: [
      {
        question: "遇到「大额退款 ¥1,299」这类高风险业务动作，LangGraph 最推荐的做法是？",
        options: ["让 AI 自己直接打款", "配置条件路由 + Human-in-the-Loop 人工审批断点，暂停等主管确认", "直接关闭整个客服系统"],
        answer: 1,
        explain: "敏感资金操作必须保留人类最终决定权，LangGraph 的状态图和审批断点正是为此而生。",
      },
      {
        question: "MCP 和 A2A 两个协议的核心区别是什么？",
        options: ["MCP 是 AI 连外部工具/数据的统一插头；A2A 是不同 AI 智能体之间互相协作派单", "两者完全一样", "MCP 只能用于画图"],
        answer: 0,
        explain: "记住一句话：MCP = AI ↔ 工具（USB-C 插头）；A2A = AI ↔ AI（跨智能体协作）。",
      },
      {
        question: "为什么个人订单查询的结果绝对不能放进全局公共缓存复用？",
        options: ["因为订单文字太长", "会导致 A 用户看到 B 用户的隐私订单，造成跨用户数据泄露", "因为缓存不支持数字"],
        answer: 1,
        explain: "通用政策（如退货运费规则）适合缓存省钱，但含个人隐私的订单查询绝不能跨用户共享缓存。",
      },
    ],
  },
  "5": {
    title: "终章（智能客服系统 v2.0）架构复盘自测",
    questions: [
      {
        question: "当运营同学在「知识库在线管理」新增一条政策并保存后，为什么不用重启服务就能立刻问到？",
        options: ["因为后端保存进 SQLite 后自动调用了 rag_engine.reload() 秒级重建索引", "因为浏览器自己记住了", "因为电脑自动重启了"],
        answer: 0,
        explain: "热更新设计让知识库增删改查后毫秒级重建内存检索索引，真正实现不停机运维。",
      },
      {
        question: "买家情绪激动要求转人工时，我们的系统为什么自动生成「AI 交接摘要」？",
        options: ["为了让人工坐席一眼看懂客户诉求和已查信息，避免让客户重复说一遍", "为了凑字数", "为了发朋友圈"],
        answer: 0,
        explain: "人机平滑交接是衡量企业级智能客服体验的核心指标，交接摘要能极大降低客户烦躁感。",
      },
    ],
  },
  "logic-1": {
    title: "逻辑学第 1 章（基本概念）通关自测",
    questions: [
      {
        question: "“因为今天早上下了特大暴雨，所以早高峰全城严重堵车。”这句话属于论证还是说明？",
        options: [
          "论证：试图说服听众相信今天早高峰堵车了",
          "说明：早高峰堵车是大家已知的事实，句子是在解释为什么堵车",
          "既不是论证也不是说明，只是一个感叹句",
        ],
        answer: 1,
        explain: "区分论证与说明的铁律：如果结果（Q）已经是大家公认的既成事实，说“因为 P”就是在找原因，属于说明（Explanation）。",
      },
      {
        question: "“如果明天台风登陆，学校就停课。”这句话本身构成一个论证吗？",
        options: [
          "构成，因为它有“如果……就……”",
          "不构成，它只是一个条件复合命题，既没说台风会来，也没说学校真停课了",
          "构成，它是一个归纳论证",
        ],
        answer: 1,
        explain: "单独的条件句（假言命题）只陈述条件关系，不包含“前提推结论”的断定，因此不是论证。",
      },
      {
        question: "“所有鱼都会在天上飞；老虎是鱼；所以老虎会在天上飞。”这个演绎论证是？",
        options: [
          "有效，但不可靠（结构完全严密，只是前提不符合事实）",
          "无效，因为前提和结论都是瞎编的假话",
          "既有效又可靠",
        ],
        answer: 0,
        explain: "有效性（Validity）只看推理结构！假设前两句是真的，第三句就不得不真，所以它有效；但因为前提实际为假，所以它不可靠（Unsound）。",
      },
      {
        question: "区分“演绎论证”和“归纳论证”最准确的标准是什么？",
        options: [
          "演绎一定从一般到特殊，归纳一定从特殊到一般",
          "演绎宣称前提若全真则结论 100% 必然为真；归纳只宣称结论大概率为真",
          "演绎句子更长，归纳句子更短",
        ],
        answer: 1,
        explain: "柯匹第 15 版特别强调：不要死背“一般到特殊”，核心区别在于前提给结论提供的是“必然性（100%）”还是“或然性（概率）”。",
      },
    ],
  },
  "logic-2": {
    title: "逻辑学第 2 章（论证的分析）通关自测",
    questions: [
      {
        question: "① 只有刷工牌才能进研发区。② 小林今天忘带工牌了。所以 ③ 小林今天进不去研发区。① 和 ② 属于什么关系？",
        options: [
          "独立前提（各自都能单独推出 ③）",
          "联合前提（必须捆绑在一起才能推出 ③，缺一不可）",
          "链式前提（① 推出 ②，② 推出 ③）",
        ],
        answer: 1,
        explain: "单独看 ①（没提小林）或单独看 ②（没说门禁规则）都推不出 ③，必须打包发力，所以是典型的联合前提（Linked Premises）。",
      },
      {
        question: "在分析一段夹杂情绪的发言时，遇到反问句“难道你想让线上数据库崩掉吗？”，应该怎么处理？",
        options: [
          "因为是问句，直接当成废话删掉",
          "还原成它实际表达的命题：“我们绝不能让线上数据库崩掉”",
          "把它改成感叹句保留",
        ],
        answer: 1,
        explain: "反问句表面带问号，实则在强烈断定一个命题，做论证重塑（改写）时必须把它还原为陈述命题。",
      },
      {
        question: "在复杂论证中，如果命题 ① 推出命题 ②，命题 ② 又作为理由推出最终结论 ③，那么 ② 叫做什么？",
        options: ["隐含前提", "中间结论（子结论）", "冗余废话"],
        answer: 1,
        explain: "在链式/复合论证中，承上启下的命题既是前一步的结论，又是后一步的前提，称为中间结论（子结论）。",
      },
    ],
  },
  "logic-3": {
    title: "逻辑学第 3 章（语言与定义）通关自测",
    questions: [
      {
        question: "甲说“这款手机很便宜（指在旗舰机里性价比高）”，乙说“一点都不便宜（指 4999 元超过他预算）”，两人其实对价格数字没分歧。这属于？",
        options: ["真正的实质论争", "单纯的言语论争（对同一个词的定义不同）", "说服定义"],
        answer: 1,
        explain: "双方对事实（价格 4999 元）完全没分歧，只是对“便宜”一词的参照标准不同，对齐定义即可消除争执。",
      },
      {
        question: "把“法律”定义为“强者用来压迫弱者的冷酷锁链”，这属于哪种定义？",
        options: ["词典定义", "精确定义", "说服定义（暗藏强烈情感立场）"],
        answer: 2,
        explain: "说服定义（Persuasive Definition）披着下定义的外衣，用带强烈褒贬的情感词汇企图左右听众态度。",
      },
      {
        question: "按照概念的“内涵”与“外延”规律，从“程序员”变成“会写 Rust 的北京后端程序员”，发生了什么变化？",
        options: [
          "内涵增加，外延缩小（条件更严，符合的人更少）",
          "内涵减少，外延扩大",
          "内涵和外延同时扩大",
        ],
        answer: 0,
        explain: "限制条件（内涵）越多，能够满足条件的具体对象集合（外延）就越窄，两者呈反向变化。",
      },
    ],
  },
  "logic-4": {
    title: "逻辑学第 4 章（非形式谬误）通关自测",
    questions: [
      {
        question: "甲：“我觉得应该给小学生减少一点作业量。”乙：“你竟然想让孩子们彻底荒废学业、变成文盲！”乙犯了什么谬误？",
        options: ["稻草人谬误（故意歪曲夸大对方观点再攻击）", "分解谬误", "诉诸无知"],
        answer: 0,
        explain: "把“适当减负”扭曲成“荒废学业当文盲”这个极易攻击的假靶子，是教科书级的稻草人谬误（Straw Man）。",
      },
      {
        question: "“你现在还经常在开会时偷偷刷短视频吗？”这种不管答是或否都会中招的提问，属于？",
        options: ["红鲱鱼谬误", "复杂问语（暗藏未经证实的预设）", "合成谬误"],
        answer: 1,
        explain: "复杂问语（Complex Question）在问题里塞了“你以前开会刷过短视频”的隐含预设，正确应对是直接拆穿预设而非答是/否。",
      },
      {
        question: "“这家科技巨头的年利润超过 1000 亿，老刘在那里做保安，所以老刘肯定年薪百万。”这犯了什么谬误？",
        options: ["合成谬误", "分解谬误（把整体的属性硬安到单个成员身上）", "诉诸不当权威"],
        answer: 1,
        explain: "公司整体赚钱（整体属性）不代表里面的每个员工都有钱（个体属性），这是典型的分解谬误（Division）。",
      },
      {
        question: "“没人能证明这款量子手环没有保健功效，所以它一定能治百病！”这犯了什么谬误？",
        options: ["诉诸无知（把‘没证明假’当成‘是真的’）", "循环论证", "偶性谬误"],
        answer: 0,
        explain: "诉诸无知（Appeal to Ignorance）把举证责任甩给别人，错误地把“缺乏反证”当成“已经证实”。",
      },
    ],
  },
  "net-1": {
    title: "计算机网络第 1 章（网络概述与性能指标）通关自测",
    questions: [
      {
        question: "家里办了“100 兆（100 Mbps）宽带”，用浏览器下载大文件时理论最高速度大约是多少 MB/s？",
        options: ["100 MB/s", "12.5 MB/s（因为 1 Byte = 8 bit，100 ÷ 8 = 12.5）", "50 MB/s"],
        answer: 1,
        explain: "宽带速率单位是 bps（小 b，比特每秒），下载软件显示的是 B/s（大 B，字节每秒），两者相差 8 倍。",
      },
      {
        question: "为什么现代互联网采用“分组交换”而不是像早期电话那样用“电路交换”？",
        options: [
          "分组交换把数据拆成小包裹共享公路，既不独占浪费线路，某条光缆断了还能自动绕路",
          "因为电路交换不能传文字",
          "因为分组交换不需要路由器",
        ],
        answer: 0,
        explain: "计算机发数据经常一阵一阵的，分组交换能按需共享带宽、多路并发且抗毁性强。",
      },
      {
        question: "晚高峰打游戏突然“跳 Ping 卡顿”，甚至出现丢包，通常是 4 种时延里的哪一种飙高了？",
        options: ["排队时延（路由器门口堵车排队，队列满时直接丢包）", "光速传播时延", "网卡插头接触不良"],
        answer: 0,
        explain: "光速传播时延是物理距离决定的基本不变，晚高峰堵车主要卡在路由器的排队时延和队列溢出丢包。",
      },
    ],
  },
  "net-2": {
    title: "计算机网络第 2 章（物理层与传输介质）通关自测",
    questions: [
      {
        question: "普通家用网线（双绞线）和入户玻璃光纤相比，为什么跨省长途骨干网全都用光纤？",
        options: [
          "网线超过 100 米电信号就严重衰减，而光纤靠光全反射损耗极低、抗电磁干扰且带宽极大",
          "因为光纤比铜线更耐折弯",
          "因为网线不能传数字 0 和 1",
        ],
        answer: 0,
        explain: "双绞线有效传输距离通常只有 100 米；单模光纤可以跑几十公里甚至跨洋海底光缆，配合波分复用带宽惊人。",
      },
      {
        question: "早期的物理层多口设备“集线器（Hub）”为什么会被现代网络淘汰？",
        options: [
          "它完全看不懂地址，收到包就无脑复制发给所有口，既不安全又极易引发“冲突撞车”",
          "它太贵了",
          "它只能插 2 根网线",
        ],
        answer: 0,
        explain: "集线器所有网口共享同一个冲突域，同一时刻只能有 1 台电脑说话，效率极低。",
      },
      {
        question: "家里无线路由器同时发出 2.4GHz 和 5GHz 两个 Wi-Fi，穿两堵水泥墙的卧室连哪个更稳？",
        options: ["2.4GHz（波长长、穿墙能力强，虽然极限速度比 5GHz 慢）", "5GHz（穿墙最强）", "两个穿墙完全一样"],
        answer: 0,
        explain: "频率越低穿墙越强，2.4GHz 穿墙远但易受干扰，5GHz 速度快但穿墙衰减明显。",
      },
    ],
  },
  "net-3": {
    title: "计算机网络第 3 章（数据链路层、MAC 与交换机）通关自测",
    questions: [
      {
        question: "数据链路层为了防止“数据正文里刚好出现结束标记”导致提前截断，采用什么办法实现透明传输？",
        options: [
          "转义字符或零比特填充法（比如每看到连续 5 个 1 就强行插一个 0）",
          "直接把用户图片删掉",
          "改用 UDP 传输",
        ],
        answer: 0,
        explain: "发送方通过字节填充或零比特填充打破结束符形态，接收方再自动还原，就能透明传输任意内容。",
      },
      {
        question: "同一台二层交换机上插了 A、B、C 三台电脑，A 给 B 发数据时，为什么 C 收不到也不会干扰？",
        options: [
          "交换机通过自学习记录了每台电脑的 MAC 地址对应哪个网口，直接点对点转发，隔离了冲突域",
          "因为交换机把 C 断电了",
          "因为 MAC 地址是加密的",
        ],
        answer: 0,
        explain: "交换机维护着一张“MAC 地址 -> 端口号”转发表，查到后精准直达目标端口。",
      },
      {
        question: "以太网规定一帧数据正文的最大长度（MTU）通常是 1500 字节，那么 MAC 地址的长度是多少？",
        options: ["48 位（6 字节，例如 a4:83:e7:12:34:56）", "32 位（4 字节）", "128 位（16 字节）"],
        answer: 0,
        explain: "MAC 地址出厂烧录在网卡里，固定 48 位（6 字节），通常写成 6 组十六进制数。",
      },
    ],
  },
  "net-4": {
    title: "计算机网络第 4 章（二进制、IP 与 CIDR）通关自测",
    questions: [
      {
        question: "IPv4 地址每段数字最大为什么只能写到 255？",
        options: [
          "因为每段占 8 个二进制位，8 个 1（11111111）加起来刚好等于 255",
          "因为人类规定不能超过 255",
          "因为每段只有 4 位二进制",
        ],
        answer: 0,
        explain: "IPv4 总共 32 位分成 4 段，每段 8 位（00000000 ~ 11111111），对应十进制就是 0 ~ 255。",
      },
      {
        question: "网段 192.168.1.0/24 对应的子网掩码和实际可分配给设备的 IP 数量分别是？",
        options: [
          "子网掩码 255.255.255.0，可用 254 台（去掉全 0 网络地址和全 1 广播地址）",
          "子网掩码 255.255.0.0，可用 256 台",
          "子网掩码 255.255.255.255，可用 1 台",
        ],
        answer: 0,
        explain: "/24 表示前 24 位为网络位（255.255.255.0），剩 8 位主机位共 256 个地址，减去头尾 2 个保留地址剩 254 个。",
      },
      {
        question: "家里 10 台手机电脑连同一个 Wi-Fi，为什么都能共用运营商分配的 1 个公网 IP 上网？",
        options: ["靠路由器的 NAT（网络地址转换）统一对外转发和回传", "每台手机自己随机抢公网 IP", "靠交换机自学习"],
        answer: 0,
        explain: "内网设备用私网 IP（如 192.168.x.x），经过家里路由器时由 NAT 统一转成公网 IP 通信。",
      },
    ],
  },
  "net-5": {
    title: "计算机网络第 5 章（ARP、DHCP、ICMP 与路由）通关自测",
    questions: [
      {
        question: "新手机连上咖啡厅 Wi-Fi 后 1 秒内自动拿到了 IP、掩码、网关和 DNS，靠的是哪个协议？",
        options: ["DHCP（通过 Discover-Offer-Request-ACK 四步动态分配）", "ARP", "SMTP"],
        answer: 0,
        explain: "DHCP 负责给新接入局域网的设备自动租借 IP 地址及全套网络配置。",
      },
      {
        question: "你的电脑想访问百度（外网 IP），出发前它会用 ARP 协议广播询问谁的 MAC 地址？",
        options: [
          "询问家里“默认网关（路由器）”的 MAC 地址，因为要先交给网关转发出去",
          "直接广播问百度北京机房服务器的 MAC 地址",
          "不需要 MAC 地址",
        ],
        answer: 0,
        explain: "ARP 广播只在当前局域网内有效，跨网段访问时目的 MAC 永远填下一跳默认网关的 MAC。",
      },
      {
        question: "路由器路由表里同时存在 192.168.0.0/16 和 192.168.1.0/24 都能匹配目的 IP 192.168.1.88，它会走哪条？",
        options: ["192.168.1.0/24（遵循最长前缀匹配原则，/24 比 /16 更精确）", "192.168.0.0/16", "随机选一条"],
        answer: 0,
        explain: "路由表查表铁律是“最长前缀匹配”，前缀越长代表范围越精确，优先命中。",
      },
    ],
  },
  "net-6": {
    title: "计算机网络第 6 章（端口、UDP 与可靠传输）通关自测",
    questions: [
      {
        question: "开发一个“实时语音通话系统”和一个“调用大模型 JSON 接口”，传输层分别更适合选什么？",
        options: [
          "实时语音优先低延迟的 UDP；大模型 JSON/SSE 接口必选可靠的 TCP",
          "两个都必须用 UDP",
          "实时语音用 TCP，JSON 接口用 UDP",
        ],
        answer: 0,
        explain: "语音对延迟极度敏感、偶尔丢一帧无妨，适合 UDP；JSON 和文本少一个字节就会解析报错，必须用 TCP。",
      },
      {
        question: "为什么“停等协议（发 1 个等 1 个）”效率太低，必须演进成“滑动窗口”？",
        options: [
          "因为等待往返确认（RTT）期间线路完全闲着，滑动窗口允许一口气连发多个包形成流水线",
          "因为停等协议不能设置超时重传",
          "因为滑动窗口不用确认 ACK",
        ],
        answer: 0,
        explain: "滑动窗口让发送方不必傻等上一个包的回执就能持续发送，极大提升了跨城长距离带宽利用率。",
      },
      {
        question: "在网络工程里常说的“套接字（Socket）”由哪两部分组成？",
        options: ["IP 地址 + 端口号（例如 192.168.1.10:8000）", "MAC 地址 + 域名", "子网掩码 + 网关"],
        answer: 0,
        explain: "IP 锁定哪台机器，端口号锁定机器里的哪个软件进程，两者合称 Socket。",
      },
    ],
  },
  "net-7": {
    title: "计算机网络第 7 章（TCP 报文、握手与拥塞控制）通关自测",
    questions: [
      {
        question: "TCP 三次握手第 ① 步客户端发 SYN=1, seq=100，第 ② 步服务器回复时 ack 确认号应该填多少？",
        options: ["ack = 101（因为 SYN 消耗 1 个序号，表示盼你下次从 101 发）", "ack = 100", "ack = 0"],
        answer: 0,
        explain: "确认号 ack 表示“期待对方下一个发送的字节序号”，SYN 约定占 1 个序号，故 ack = 100 + 1 = 101。",
      },
      {
        question: "TCP 断开连接为什么需要“四次挥手”，比建立连接的“三次握手”多一次？",
        options: [
          "因为服务器收到 FIN 时可能还有剩余数据没发完，必须先回 ACK，发完数据后再单独发 FIN",
          "因为 TCP 规定断开必须多输一次密码",
          "因为断开时一定会丢包",
        ],
        answer: 0,
        explain: "TCP 是全双工通信，服务端收到 FIN 后往往还要把缓冲区里剩余数据发完，因此 ACK 和 FIN 拆成了两步。",
      },
      {
        question: "TCP 的“流量控制”和“拥塞控制”分别在照顾谁？",
        options: [
          "流量控制照顾接收方内存缓冲区（防撑爆）；拥塞控制照顾中间整个网络公路（防路由器堵死）",
          "两个完全一样，都是照顾接收方",
          "流量控制只用于 UDP",
        ],
        answer: 0,
        explain: "流量控制靠接收方汇报的 rwnd 窗口；拥塞控制靠慢启动、拥塞避免、快重传动态探测网络路况。",
      },
    ],
  },
  "net-8": {
    title: "计算机网络第 8 章（TCP 状态机、粘包与排障）通关自测",
    questions: [
      {
        question: "线上用 ss -ant 排查发现服务器堆积了成千上万个 CLOSE_WAIT 连接，最可能的原因是？",
        options: [
          "对方已经关闭连接，但自己程序代码漏掉了 close() 导致连接泄漏",
          "网线被拔掉了",
          "DNS 服务器崩了",
        ],
        answer: 0,
        explain: "CLOSE_WAIT 是被动关闭方收到 FIN 回完 ACK 后等待应用层调用 close() 的状态，大量堆积 99% 是代码忘记关闭流/连接。",
      },
      {
        question: "HTTP Keep-Alive 和 TCP Keepalive 的核心区别是什么？",
        options: [
          "HTTP Keep-Alive 是应用层复用 TCP 长连接发多个请求；TCP Keepalive 是传输层定时发空包探测对端是否死机",
          "完全是同一个东西",
          "HTTP Keep-Alive 只用于 UDP",
        ],
        answer: 0,
        explain: "一个是为了少握手、提性能（应用层长连接复用），一个是为了清理死链（传输层心跳保活）。",
      },
      {
        question: "为什么 TCP 会出现“粘包”和“拆包”现象？",
        options: [
          "因为 TCP 是面向字节流的自来水管，没有天然的消息边界，需要应用层靠长度头或分隔符自己切分",
          "因为 TCP 经常丢包",
          "因为网卡驱动有 Bug",
        ],
        answer: 0,
        explain: "TCP 只保证字节按序到达，不管你发了几次 send()，因此协议设计上常用分隔符（如 \r\n\r\n）或长度头（Content-Length）划分消息。",
      },
    ],
  },
  "net-9": {
    title: "计算机网络第 9 章（DNS、FTP/邮件与 URL 全景）通关自测",
    questions: [
      {
        question: "你的电脑向本地 DNS 发起域名查询（“你帮我查到底给我结果”）属于什么查询？本地 DNS 向根/顶级服务器逐级问路属于什么查询？",
        options: [
          "前者是递归查询，后者是迭代查询",
          "两个都是递归查询",
          "前者是迭代查询，后者是递归查询",
        ],
        answer: 0,
        explain: "本地 DNS 替你跑腿问到底叫递归；根服务器只告诉你下一站去问谁，不替你跑腿，叫迭代。",
      },
      {
        question: "现代邮箱客户端（手机和电脑同时收邮件，手机删一封电脑也同步消失）主要用哪种收信协议？",
        options: ["IMAP（云端双向同步）", "POP3（下载到本地默认删云端）", "SMTP（只管发信）"],
        answer: 0,
        explain: "SMTP 负责发信，POP3 偏本地离线下载，IMAP 支持多设备与服务器双向同步。",
      },
      {
        question: "在浏览器输入网址按回车后，在发送真正的 HTTP GET 请求之前，通常需要先完成哪三件事？",
        options: [
          "DNS 解析查 IP → ARP 查网关 MAC → TCP 三次握手（及 HTTPS 的 TLS 握手）",
          "直接发 HTTP 请求，不需要其他步骤",
          "先发 SMTP 再发 FTP",
        ],
        answer: 0,
        explain: "先查到对方 IP，再经由三次握手与 TLS 建好安全通道（底层靠 ARP 找网关），最后才发送 HTTP 报文。",
      },
    ],
  },
  "net-10": {
    title: "计算机网络第 10 章（HTTP、SSE 与 HTTP/3）通关自测",
    questions: [
      {
        question: "调用大模型 API 时分别收到 401 和 429 状态码，正确的处理方式是？",
        options: [
          "401（密钥错误）立即停止并核对 API Key，不要重试；429（限流）采用指数退避延迟重试",
          "401 和 429 都应该立刻无限循环重试",
          "429 应该直接卸载 Python",
        ],
        answer: 0,
        explain: "400/401/403/404 属于参数或认证错误，重试毫无意义；429 和 5xx 才是适合指数退避重试的临时故障。",
      },
      {
        question: "HTTP/3（QUIC）为什么放弃 TCP 改用基于 UDP 实现？",
        options: [
          "为了彻底消灭 TCP 层“丢一个包全流一起卡住”的队头阻塞，并支持 Wi-Fi 切 5G 无缝不断线",
          "因为 UDP 永远不会丢包",
          "因为 TCP 已经不能在手机上运行了",
        ],
        answer: 0,
        explain: "QUIC 在 UDP 之上实现了多流独立的可靠传输，单个流丢包不影响其他流，且合并了 TLS 1.3 握手更快。",
      },
      {
        question: "浏览器带着 If-None-Match（ETag 指纹）去问服务器资源有没有更新，如果文件没变，服务器会返回什么状态码？",
        options: ["304 Not Modified（协商缓存命中，不传正文直接用本地缓存）", "200 OK 并重新传一遍大文件", "404 Not Found"],
        answer: 0,
        explain: "304 Not Modified 是协商缓存命中的标志，告诉浏览器本地缓存依然有效，大幅节省带宽。",
      },
    ],
  },
  "net-11": {
    title: "计算机网络第 11 章（HTTPS/TLS 与网络安全）通关自测",
    questions: [
      {
        question: "HTTPS（TLS）在实际传输大量对话数据时，采用的是哪种加密策略？",
        options: [
          "握手阶段用非对称加密 + CA 证书安全协商出一把临时密钥，后续全程用高速的对称加密传输数据",
          "全程只用非对称加密",
          "只加密网址，不加密请求体 Body",
        ],
        answer: 0,
        explain: "非对称加密安全但慢，对称加密极快；HTTPS 巧妙结合两者优势，兼顾安全性与传输性能。",
      },
      {
        question: "给登录 Cookie 加上 HttpOnly 属性，主要是为了防御哪种攻击偷走 Cookie？",
        options: ["XSS（跨站脚本攻击，防止恶意 JS 读取 document.cookie）", "SYN Flood 攻击", "DNS 劫持"],
        answer: 0,
        explain: "HttpOnly 禁止浏览器里的 JavaScript 读取该 Cookie，能大幅降低 XSS 攻击窃取登录凭证的风险。",
      },
      {
        question: "配置云服务器安全组时，数据库 MySQL（3306 端口）能不能对 0.0.0.0/0 开放？",
        options: [
          "绝对禁止！应只对内网或指定固定 IP（/32）开放，公网只开放 80/443",
          "可以，方便随时随地连",
          "必须对 0.0.0.0/0 开放才能启动",
        ],
        answer: 0,
        explain: "遵循最小权限原则，数据库和缓存端口一旦对 0.0.0.0/0 公网开放，几分钟内就会遭到自动化扫描与爆破攻击。",
      },
    ],
  },
  "net-12": {
    title: "计算机网络第 12 章（CORS、代理与排障抓包）通关自测",
    questions: [
      {
        question: "前端网页（localhost:5173）调后端（localhost:8000）报 CORS 错，但用 Python httpx 调同一个接口却成功，为什么？",
        options: [
          "CORS 是浏览器的同源安全拦截机制，Python 不是浏览器所以不受限制；只需在后端配 CORSMiddleware 放行即可",
          "说明后端代码写错了，Python 能通只是巧合",
          "因为 5173 端口不能访问互联网",
        ],
        answer: 0,
        explain: "CORS 由浏览器强制执行以保护用户安全，正确解法是在后端响应头中返回允许跨域的 Access-Control-Allow-Origin。",
      },
      {
        question: "在 Nginx 后面代理一个大模型 SSE 流式接口，前端却卡住十几秒后一次性蹦出全文，最可能漏配了什么？",
        options: [
          "漏配了 proxy_buffering off;，导致 Nginx 把流式分片攒满缓冲区才一起发出",
          "漏装了 MySQL 数据库",
          "电脑内存不够",
        ],
        answer: 0,
        explain: "Nginx 默认开启代理缓冲，会破坏 SSE 的实时逐字推送效果，代理流式接口务必关闭 proxy_buffering。",
      },
      {
        question: "想在 Linux 服务器上抓取 8000 端口的所有流量并保存为 capture.pcap 拖回本地用 Wireshark 分析，应运行哪条命令？",
        options: [
          "sudo tcpdump -i any port 8000 -w capture.pcap",
          "ping -c 4 8000 > capture.pcap",
          "curl -v 8000 > capture.pcap",
        ],
        answer: 0,
        explain: "tcpdump 的 -i any 表示监听所有网卡，port 8000 过滤端口，-w 保存为标准 .pcap 抓包文件。",
      },
    ],
  },
  "vibe-1": {
    title: "Vibe Coding（AI 编码实战）通关自测",
    questions: [
      {
        question: "在规格驱动开发（SDD）中，为什么必须在 SPEC.md 里专门写一段“Non-Goals（明确不做什么）”？",
        options: [
          "用来凑文档字数",
          "防止 AI 编码代理自作聪明扩大改动范围、顺手重构无关模块导致 Diff 失控",
          "因为大模型只读 Non-Goals 这一段",
        ],
        answer: 1,
        explain: "AI 编码代理在没有明确边界时非常容易过度发挥，写清 Non-Goals 是性价比最高的防乱改护栏。",
      },
      {
        question: "“禁止读取或提交 .env 密钥文件”这类零容忍红线，最可靠的执行方式是？",
        options: [
          "只在聊天 Prompt 里反复提醒 AI 别碰 .env",
          "配置确定性护栏（权限黑名单 Deny Rules / Sandbox 沙箱 / Git Pre-commit 扫描）由底层强制拦截",
          "把 .env 改名成 .env2",
        ],
        answer: 1,
        explain: "Prompt 和 AGENTS.md 属于非确定性软约束，模型长对话时可能遗忘；零容忍红线必须交给确定性工具 100% 强制执行。",
      },
      {
        question: "什么是 AI 编码中极其危险的“Slopsquatting（幻觉包名投毒）”？",
        options: [
          "黑客抢注大模型经常编造出来的假依赖包名并植入恶意代码，等开发者盲目执行安装命令中招",
          "AI 写的代码缩进不对齐",
          "浏览器缓存占满硬盘",
        ],
        answer: 0,
        explain: "USENIX Security 研究发现约 19.7% 的 AI 代码包含假包名且 43% 可稳定复现，安装陌生包前务必核验官网真实性。",
      },
      {
        question: "AI 生成后端订单查询接口时，最容易漏写导致越权漏洞（IDOR）的检查是？",
        options: [
          "忘了写 HTTP GET 路由",
          "只校验了“用户已登录（认证）”，却忘了校验“这条订单归属于当前用户（授权）”",
          "忘了给接口加注释",
        ],
        answer: 1,
        explain: "认证（你是谁）≠ 授权（你有没有权看这条数据），AI 极易漏掉数据归属校验，上线前必须逐接口复核。",
      },
    ],
  },
};

const quizData = computed(() => QUIZ_BANK[props.stage] || QUIZ_BANK["1"]);
const answers = reactive<Record<number, number>>({});

const answeredCount = computed(() => Object.keys(answers).length);
const correctCount = computed(() =>
  quizData.value.questions.reduce((acc, q, idx) => acc + (answers[idx] === q.answer ? 1 : 0), 0)
);

function selectOption(qi: number, oi: number) {
  answers[qi] = oi;
}
</script>

<style scoped>
.sq-card {
  margin: 22px 0;
  padding: 18px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.03);
}
.sq-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 14px;
  padding-bottom: 10px;
  border-bottom: 1px solid #f1f5f9;
}
.sq-badge {
  display: inline-block;
  font-size: 11.5px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  background: #eff6ff;
  color: #2563eb;
  margin-right: 8px;
}
.sq-title { font-size: 14.5px; color: #0f172a; }
.sq-score { font-size: 12.5px; font-weight: 600; color: #2563eb; }
.sq-qbox { margin-bottom: 16px; }
.sq-qbox:last-child { margin-bottom: 0; }
.sq-q { font-size: 14px; font-weight: 600; color: #0f172a; margin-bottom: 8px; line-height: 1.55; }
.sq-opts { display: flex; flex-direction: column; gap: 7px; }
.sq-opt {
  text-align: left;
  padding: 10px 12px;
  min-height: 44px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #334155;
  font-size: 13.5px;
  line-height: 1.45;
  cursor: pointer;
  transition: all 0.15s ease;
}
.sq-opt:hover { border-color: #93c5fd; background: #f8fafc; }
.sq-opt.correct,
.sq-opt.reveal-correct {
  border-color: #10b981;
  background: #ecfdf5;
  color: #065f46;
  font-weight: 600;
}
.sq-opt.wrong {
  border-color: #ef4444;
  background: #fef2f2;
  color: #991b1b;
}
.sq-explain {
  margin-top: 8px;
  padding: 9px 12px;
  border-radius: 8px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  font-size: 13px;
  color: #334155;
  line-height: 1.6;
}
</style>
