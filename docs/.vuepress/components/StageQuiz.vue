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

const props = defineProps<{ stage: string }>();

interface QuizQ {
  question: string;
  options: string[];
  answer: number;
  explain: string;
}

const QUIZ_BANK: Record<string, { title: string; questions: QuizQ[] }> = {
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
