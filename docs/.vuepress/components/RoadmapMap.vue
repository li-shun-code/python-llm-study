<template>
  <div class="rm-wrap">
    <div class="rm-head">
      <div>
        <div class="rm-title">🗺️ 三层通关学习路书地图</div>
        <div class="rm-sub">借鉴「通识教程 → 场景实验室 → 全栈工程」三段式，按 A 必学 / B 进阶清晰通关</div>
      </div>
      <div class="rm-filters">
        <button type="button" :class="['rm-fbtn', { active: filter === 'all' }]" @click="filter = 'all'">全部</button>
        <button type="button" :class="['rm-fbtn', { active: filter === 'A' }]" @click="filter = 'A'">A 核心必学</button>
        <button type="button" :class="['rm-fbtn', { active: filter === 'B' }]" @click="filter = 'B'">B 进阶拓展</button>
      </div>
    </div>

    <div class="rm-tiers">
      <div v-for="tier in filteredTiers" :key="tier.name" class="rm-tier">
        <div class="rm-tier-head">
          <span class="rm-tier-badge">{{ tier.badge }}</span>
          <span class="rm-tier-name">{{ tier.name }}</span>
          <span class="rm-tier-desc">{{ tier.desc }}</span>
        </div>
        <div class="rm-grid">
          <a
            v-for="node in tier.nodes"
            :key="node.path"
            :href="resolveLink(node.path)"
            :class="['rm-node', { done: isNodeDone(node.path) }]"
          >
            <div class="rm-node-top">
              <span class="rm-node-code">{{ isNodeDone(node.path) ? "✅" : node.code }}</span>
              <span :class="['rm-prio', node.prio === 'A' ? 'pa' : 'pb']">{{ node.prio }}</span>
            </div>
            <div class="rm-node-title">{{ node.title }}</div>
            <div class="rm-node-tip">{{ node.tip }}</div>
          </a>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { withBase } from "vuepress/client";

interface RoadNode {
  code: string;
  title: string;
  tip: string;
  path: string;
  prio: "A" | "B";
}

interface RoadTier {
  badge: string;
  name: string;
  desc: string;
  nodes: RoadNode[];
}

const DONE_KEY = "py_llm_study_done_chapters_v1";
const LAB_DONE_KEY = "py_llm_study_lab_done_v1";

const filter = ref<"all" | "A" | "B">("all");
const donePaths = ref<string[]>([]);
const labDoneCount = ref<number>(0);

const TIERS: RoadTier[] = [
  {
    badge: "第一层 · 通识与核心技能",
    name: "Python 基石 + 大模型 + RAG",
    desc: "零基础打牢语法、API、提示词与知识库检索",
    nodes: [
      { code: "01-05", title: "Python 基石与工具", tip: "环境、语法、类与异常、httpx、Pandas/Git", path: "/python-basics/01-setup-and-first-code.html", prio: "A" },
      { code: "CS 基础", title: "数据结构与计算机网络", tip: "Big O、哈希/堆/图、HTTP/HTTPS、SSE 流式与排障", path: "/python-basics/cs-data-structures.html", prio: "A" },
      { code: "06-08", title: "API、流式与结构化", tip: "Token 原理、流式打字机、Prompt 与 JSON 强校验", path: "/llm-core/06-llm-principles-and-tokens.html", prio: "A" },
      { code: "09-11", title: "推理/多模态/Ollama/UI", tip: "深度思考模型、看图识字、本地部署与聊天网页", path: "/llm-core/09-thinking-and-multimodal.html", prio: "B" },
      { code: "12-14", title: "文档解析与混合 RAG", tip: "PDF 清洗、向量切块、BM25+向量与 Rerank 精排", path: "/rag-data/12-document-parsing.html", prio: "A" },
      { code: "15-16", title: "Text2SQL 与微调选型", tip: "自然语言查数据库、RAG 评测与何时选 LoRA", path: "/rag-data/15-text2sql.html", prio: "B" },
    ],
  },
  {
    badge: "第二层 · 场景实验室与排坑",
    name: "ToyAgent 拆解 + ReAct / Harness + 排坑手册",
    desc: "像拆乐高一样在线跑通每个核心机制，根治幻觉与格式失控",
    nodes: [
      { code: "LAB", title: "12 关 Agent 场景实验室", tip: "零 Key 跑通对话→RAG→ReAct→Harness 实时轨迹", path: "/agent-lab/01-chat-mvp.html", prio: "A" },
      { code: "专题", title: "ReAct 循环与 Harness 马具工程", tip: "大白话拆解思考循环 + 5 大马具护栏核心件", path: "/agent-lab/react-and-harness.html", prio: "A" },
      { code: "排坑", title: "8 大疑难杂症与解决方案", tip: "模型幻觉、不按 JSON 输出、死循环、失忆全解", path: "/agent-lab/llm-pitfalls-solutions.html", prio: "A" },
      { code: "17-20", title: "工具、记忆与 LangGraph", tip: "Function Calling、记忆裁剪与状态图人工断点", path: "/agent-ops/17-function-calling.html", prio: "A" },
      { code: "21-24", title: "Multi-Agent / MCP / 上线", tip: "多智能体协作、MCP 协议、安全护栏与 Docker 部署", path: "/agent-ops/21-multi-agent-and-skills.html", prio: "B" },
    ],
  },
  {
    badge: "第三层 · 全栈综合工程",
    name: "从零实现企业级智能客服系统 v2.0",
    desc: "把所有技术合体成一个可运行、可运维的完整双端系统",
    nodes: [
      { code: "LIVE", title: "在线体验：智能客服 JS 版", tip: "零后端直接玩 4 大工作台、大额审批与知识库热更新", path: "/capstone/live-demo.html", prio: "A" },
      { code: "25", title: "架构与 7 张表设计", tip: "从建目录开始，订单/会话/知识库/审批/审计表", path: "/capstone/25-cs-overview-and-data.html", prio: "A" },
      { code: "26", title: "混合 RAG 与 5 大工具", tip: "BM25+精排热更新、查单/改址/大小额退款分流", path: "/capstone/26-cs-code-walkthrough.html", prio: "A" },
      { code: "27", title: "ReAct 引擎与纯白双端 UI", tip: "SSE 流式、模型热切换、买家端 + 人工坐席工作台", path: "/capstone/27-cs-agent-and-ui.html", prio: "A" },
      { code: "28", title: "端到端验收与进阶", tip: "10 项自动化测试验收、免费部署到 GitHub Pages", path: "/capstone/28-cs-run-and-next-steps.html", prio: "A" },
    ],
  },
];

const filteredTiers = computed(() =>
  TIERS.map((t) => ({
    ...t,
    nodes: t.nodes.filter((n) => filter.value === "all" || n.prio === filter.value),
  })).filter((t) => t.nodes.length > 0)
);

function resolveLink(path: string): string {
  return withBase(path);
}

function isNodeDone(path: string): boolean {
  if (path === "/agent-lab/") return labDoneCount.value >= 12;
  return donePaths.value.some((p) => p.includes(path.replace(".html", "")));
}

function syncProgress() {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(DONE_KEY);
    if (raw) donePaths.value = JSON.parse(raw);
    const labRaw = localStorage.getItem(LAB_DONE_KEY);
    if (labRaw) labDoneCount.value = JSON.parse(labRaw).length;
  } catch {
    // 忽略
  }
}

onMounted(() => {
  syncProgress();
  window.addEventListener("study-progress-updated", syncProgress);
});
</script>

<style scoped>
.rm-wrap {
  margin: 20px 0 28px;
  padding: 20px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 16px;
  box-shadow: 0 2px 14px rgba(15, 23, 42, 0.03);
}
.rm-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 18px;
}
.rm-title { font-size: 17px; font-weight: 700; color: #0f172a; }
.rm-sub { font-size: 13px; color: #64748b; margin-top: 2px; }
.rm-filters { display: flex; gap: 6px; }
.rm-fbtn {
  padding: 6px 12px;
  min-height: 36px;
  border-radius: 999px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #475569;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}
.rm-fbtn.active { background: #2563eb; border-color: #2563eb; color: #ffffff; }

.rm-tiers { display: flex; flex-direction: column; gap: 18px; }
.rm-tier {
  padding: 14px;
  border-radius: 12px;
  background: #fafbfc;
  border: 1px solid #f1f5f9;
}
.rm-tier-head {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}
.rm-tier-badge {
  font-size: 11.5px;
  font-weight: 700;
  color: #1d4ed8;
  background: #eff6ff;
  padding: 3px 9px;
  border-radius: 999px;
}
.rm-tier-name { font-size: 14.5px; font-weight: 700; color: #0f172a; }
.rm-tier-desc { font-size: 12.5px; color: #64748b; }

.rm-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 10px;
}
.rm-node {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px;
  border-radius: 10px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  text-decoration: none !important;
  transition: transform 0.15s ease, border-color 0.15s ease;
}
.rm-node:hover {
  border-color: #2563eb;
  transform: translateY(-2px);
}
.rm-node.done {
  border-color: #a7f3d0;
  background: #f0fdf4;
}
.rm-node-top { display: flex; justify-content: space-between; align-items: center; }
.rm-node-code { font-size: 11.5px; font-weight: 700; color: #2563eb; }
.rm-prio { font-size: 10.5px; font-weight: 700; padding: 1px 6px; border-radius: 6px; }
.pa { background: #dbeafe; color: #1d4ed8; }
.pb { background: #f1f5f9; color: #64748b; }
.rm-node-title { font-size: 13.5px; font-weight: 700; color: #0f172a; }
.rm-node-tip { font-size: 12px; color: #64748b; line-height: 1.45; }

@media (max-width: 640px) {
  .rm-wrap { padding: 14px; }
  .rm-grid { grid-template-columns: 1fr; }
}
</style>
