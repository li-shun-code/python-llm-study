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
    title: "计算机网络第 1 章（分层、IP 与端口）通关自测",
    questions: [
      {
        question: "把 FastAPI 后端打包进 Docker 容器运行时，--host 参数应该监听哪个地址才能让宿主机正常访问？",
        options: ["127.0.0.1（仅本机回环）", "0.0.0.0（全网卡监听）", "192.168.0.1"],
        answer: 1,
        explain: "容器内如果只监听 127.0.0.1，只有容器自己内部能连，宿主机做端口映射也连不进去；必须监听 0.0.0.0。",
      },
      {
        question: "在 TCP/IP 四层模型中，IP 地址和端口号（Port）分别位于哪一层？",
        options: [
          "IP 在网络层（找哪台电脑），端口在传输层（找电脑里的哪个程序）",
          "IP 和端口都在应用层",
          "端口在网络层，IP 在传输层",
        ],
        answer: 0,
        explain: "IP 负责把包裹送到目标写字楼（主机），端口负责在传输层把数据交给具体房间号（进程）。",
      },
      {
        question: "家里 10 台手机电脑连同一个 Wi-Fi，为什么都能共用运营商分配的 1 个公网 IP 上网？",
        options: ["因为每台设备自己随机换公网 IP", "靠路由器的 NAT（网络地址转换）统一对外转发和回传", "因为 DNS 替它们合并了流量"],
        answer: 1,
        explain: "NAT 让局域网内网 IP（如 192.168.x.x）通过路由器共享同一个公网 IP 访问互联网。",
      },
    ],
  },
  "net-2": {
    title: "计算机网络第 2 章（子网掩码 CIDR、ARP 与局域网）通关自测",
    questions: [
      {
        question: "配置云服务器安全组时，只想放行你自己办公室的单个 IP（如 203.0.113.5），CIDR 应该写成什么？",
        options: ["203.0.113.5/32", "203.0.113.5/24", "0.0.0.0/0"],
        answer: 0,
        explain: "/32 表示 32 位全部锁死，只匹配这唯一 1 台机器；0.0.0.0/0 则是对全世界公网开放，数据库端口严禁这样配。",
      },
      {
        question: "同一局域网内，你的电脑知道网关的 IP（192.168.1.1），但不知道它的 MAC 地址，会用什么协议查询？",
        options: ["DNS", "ARP（地址解析协议）", "HTTP"],
        answer: 1,
        explain: "ARP 在局域网内发广播“谁的 IP 是 192.168.1.1”，由目标机器单播回复自己的 MAC 地址。",
      },
      {
        question: "执行 traceroute 查看数据包一路经过了哪些路由器，它巧妙利用了 IP 包里的什么机制和协议？",
        options: [
          "递增 TTL（每跳减 1，归零触发路由器返回 ICMP 超时报文）",
          "不断增大 HTTP 请求体大小",
          "利用 DHCP 重新分配 IP",
        ],
        answer: 0,
        explain: "traceroute 把 TTL 从 1、2、3 逐次递增，每跳路由器把 TTL 减到 0 时都会回发一条 ICMP Time Exceeded，从而暴露沿途每一跳。",
      },
    ],
  },
  "net-3": {
    title: "计算机网络第 3 章（TCP、UDP 与 HTTPS）通关自测",
    questions: [
      {
        question: "开发一个“实时语音对话 Agent”和一个“调用大模型 JSON 接口”，传输层分别更适合选什么？",
        options: [
          "实时语音优先低延迟的 UDP；大模型 JSON/SSE 接口必选可靠的 TCP",
          "两个都必须用 UDP",
          "实时语音用 TCP，JSON 接口用 UDP",
        ],
        answer: 0,
        explain: "语音对延迟极度敏感、偶尔丢一帧无妨，适合 UDP；JSON 和文本少一个字节就会解析报错，必须用 100% 可靠的 TCP。",
      },
      {
        question: "TCP 断开连接为什么需要“四次挥手”，比建立连接的“三次握手”多一次？",
        options: [
          "因为 TCP 规定断开必须多发一次确认密码",
          "因为服务器收到关闭请求时可能还有剩余数据没发完，必须先回 ACK，发完数据后再单独发 FIN",
          "因为网络在断开时一定会丢一次包",
        ],
        answer: 1,
        explain: "TCP 是全双工通信，服务端收到 FIN 后往往还要把缓冲区里剩余数据发完，因此 ACK 和 FIN 拆成了两步。",
      },
      {
        question: "HTTPS（TLS）在实际传输大量对话数据时，采用的是哪种加密策略？",
        options: [
          "全程只用非对称加密",
          "握手阶段用非对称加密 + CA 证书安全协商出一把临时密钥，后续全程用高速的对称加密传输数据",
          "只加密网址，不加密请求体 Body",
        ],
        answer: 1,
        explain: "非对称加密安全但慢，对称加密极快；HTTPS 巧妙结合两者优势，兼顾安全性与传输性能。",
      },
    ],
  },
  "net-4": {
    title: "计算机网络第 4 章（TCP 进阶与线上排障）通关自测",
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
          "完全是同一个东西",
          "HTTP Keep-Alive 是应用层复用 TCP 长连接发多个请求；TCP Keepalive 是传输层定时发空包探测对端是否死机",
          "HTTP Keep-Alive 只用于 UDP",
        ],
        answer: 1,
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
        explain: "TCP 只保证字节按序到达，不管你发了几次 send()，因此协议设计上常用分隔符（如 \\r\\n\\r\\n）或长度头（Content-Length）划分消息。",
      },
    ],
  },
  "net-5": {
    title: "计算机网络第 5 章（HTTP API 与 SSE 流式）通关自测",
    questions: [
      {
        question: "调用大模型 API 时分别收到 401 和 429 状态码，正确的处理方式是？",
        options: [
          "401 和 429 都应该立刻无限循环重试",
          "401（密钥错误）立即停止并核对 API Key，不要重试；429（限流）采用指数退避延迟重试",
          "429 应该直接卸载 Python",
        ],
        answer: 1,
        explain: "400/401/403/404 属于参数或认证错误，重试毫无意义；429 和 5xx 才是适合指数退避重试的临时故障。",
      },
      {
        question: "大模型网页端“逐字打字机”输出（OpenAI / DeepSeek 标准），底层最常用的协议是？",
        options: [
          "SSE（Server-Sent Events，响应头为 text/event-stream 的单向流式推送）",
          "每隔 10 毫秒发一次短轮询",
          "FTP 文件传输协议",
        ],
        answer: 0,
        explain: "文本对话只需要服务端单向持续把生成的 token 推给前端，基于普通 HTTP 的 SSE 最轻巧、兼容性最好。",
      },
      {
        question: "在标准大模型 SSE 流式响应中，客户端读到哪一行就知道 AI 已经完整说完、可以关闭流了？",
        options: ["data: [DONE]", "HTTP/1.1 404", "content: null"],
        answer: 0,
        explain: "OpenAI 兼容格式的 SSE 流会逐帧发送 data: {...}，全部生成完毕后以 data: [DONE] 作为结束标记。",
      },
    ],
  },
  "net-6": {
    title: "计算机网络第 6 章（HTTP 演进、缓存与鉴权）通关自测",
    questions: [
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
        options: ["200 OK 并重新传一遍大文件", "304 Not Modified（协商缓存命中，不传正文直接用本地缓存）", "404 Not Found"],
        answer: 1,
        explain: "304 Not Modified 是协商缓存命中的标志，告诉浏览器本地缓存依然有效，大幅节省带宽。",
      },
      {
        question: "关于 JWT（JSON Web Token），下面哪句话是正确的？",
        options: [
          "JWT 正文默认经过加密，可以放心把用户明文密码塞进去",
          "JWT 正文只是 Base64 编码（防篡改但不保密），严禁在里面存放密码等敏感机密",
          "JWT 必须每次查 MySQL 才能校验",
        ],
        answer: 1,
        explain: "JWT 靠签名防止被篡改，但 Payload 任何人都能 Base64 解码看到，绝不能放密码。",
      },
    ],
  },
  "net-7": {
    title: "计算机网络第 7 章（CORS、代理与排障）通关自测",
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
        question: "本地启动 FastAPI 时报错 Address already in use（8000 端口被占用），在 macOS / Linux 终端怎么快速查出是谁占的？",
        options: ["lsof -i :8000", "ping 8000", "nslookup 8000"],
        answer: 0,
        explain: "lsof -i :8000 可以立刻列出占用 8000 端口的进程名与 PID，方便决定是否 kill 释放。",
      },
    ],
  },
  "net-8": {
    title: "计算机网络第 8 章（网络安全攻防与抓包实战）通关自测",
    questions: [
      {
        question: "给登录 Cookie 加上 HttpOnly 属性，主要是为了防御哪种攻击偷走 Cookie？",
        options: ["XSS（跨站脚本攻击，防止恶意 JS 读取 document.cookie）", "SYN Flood 攻击", "DNS 劫持"],
        answer: 0,
        explain: "HttpOnly 禁止浏览器里的 JavaScript 读取该 Cookie，能大幅降低 XSS 攻击窃取登录凭证的风险。",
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
      {
        question: "在 Wireshark 中排查接口莫名卡顿，想一键筛出网络里发生丢包重传的 TCP 包，应该输入哪个过滤器？",
        options: ["tcp.analysis.retransmission", "http.status == 200", "dns.qry.name"],
        answer: 0,
        explain: "tcp.analysis.retransmission 是 Wireshark 排查弱网丢包与接口偶发高延迟的王牌过滤表达式。",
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
