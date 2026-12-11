<template>
  <div class="rm-wrap">
    <div class="rm-head">
      <div>
        <div class="rm-title">🗺️ 全站课程全景地图</div>
        <div class="rm-sub">按「Python 基础 · AI 大模型 · 计算机基础 · 通识思维」四大体系清晰归类，点卡片直达</div>
      </div>
      <div class="rm-filters">
        <button type="button" :class="['rm-fbtn', { active: filter === 'all' }]" @click="filter = 'all'">全部</button>
        <button type="button" :class="['rm-fbtn', { active: filter === 'python' }]" @click="filter = 'python'">Python 基础</button>
        <button type="button" :class="['rm-fbtn', { active: filter === 'ai' }]" @click="filter = 'ai'">AI 大模型</button>
        <button type="button" :class="['rm-fbtn', { active: filter === 'cs' }]" @click="filter = 'cs'">计算机基础</button>
        <button type="button" :class="['rm-fbtn', { active: filter === 'thinking' }]" @click="filter = 'thinking'">通识思维</button>
      </div>
    </div>

    <div class="rm-tiers">
      <div v-for="tier in filteredTiers" :key="tier.name" class="rm-tier">
        <div class="rm-tier-head">
          <span :class="['rm-tier-badge', `cat-${tier.category}`]">{{ tier.badge }}</span>
          <span class="rm-tier-name">{{ tier.name }}</span>
          <span class="rm-tier-desc">{{ tier.desc }}</span>
        </div>
        <div class="rm-grid">
          <a
            v-for="node in tier.nodes"
            :key="node.path"
            :href="resolveLink(node.path)"
            class="rm-node"
          >
            <div class="rm-node-top">
              <span class="rm-node-code">{{ node.code }}</span>
              <span :class="['rm-prio', node.tagType === 'core' ? 'pa' : 'pb']">{{ node.tag }}</span>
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
import { computed, ref } from "vue";
import { withBase } from "vuepress/client";

type CategoryKey = "python" | "ai" | "cs" | "thinking";

interface RoadNode {
  code: string;
  title: string;
  tip: string;
  path: string;
  tag: string;
  tagType: "core" | "extra";
}

interface RoadTier {
  category: CategoryKey;
  badge: string;
  name: string;
  desc: string;
  nodes: RoadNode[];
}

const filter = ref<"all" | CategoryKey>("all");

const TIERS: RoadTier[] = [
  {
    category: "python",
    badge: "体系一 · Python 基础",
    name: "Python 零基础语法与工程工具（01~05 篇）",
    desc: "独立打牢 Python 语言、异步网络、Pandas 与 Git 协作基本功",
    nodes: [
      { code: "01-02", title: "环境安装、语法与数据结构", tip: "虚拟环境、变量、条件循环、列表字典与在线试跑", path: "/python-basics/01-setup-and-first-code.html", tag: "零基础起点", tagType: "core" },
      { code: "03-04", title: "函数、异步、面向对象与 HTTP", tip: "读写文件、async/await、类与异常、httpx 与第一个接口", path: "/python-basics/03-functions-files-and-web.html", tag: "核心语法", tagType: "core" },
      { code: "05", title: "Pandas 表格处理与 Git 协作", tip: "清洗 Excel/CSV 数据表，掌握团队 Git 提交与分支协作", path: "/python-basics/05-pandas-and-git.html", tag: "工程必备", tagType: "extra" },
      { code: "急救包", title: "新手常见报错急救与镜像源", tip: "pip 安装慢、依赖冲突、环境变量等高频报错速查", path: "/python-basics/troubleshooting-guide.html", tag: "速查工具", tagType: "extra" },
    ],
  },
  {
    category: "ai",
    badge: "体系二 · AI 大模型工程",
    name: "大模型核心 → RAG → Agent 系统教程（06~24 篇）",
    desc: "聚焦大模型应用开发：API、结构化输出、知识库检索、Vibe Coding 与智能体编排",
    nodes: [
      { code: "06-11", title: "大模型核心能力", tip: "Token 原理、流式输出、Prompt/JSON 校验、多模态与 Ollama", path: "/llm-core/06-llm-principles-and-tokens.html", tag: "AI 必学", tagType: "core" },
      { code: "12-16", title: "RAG 知识库与查库", tip: "文档解析、向量切块、BM25+Rerank、Text2SQL 与微调选型", path: "/rag-data/12-document-parsing.html", tag: "AI 必学", tagType: "core" },
      { code: "17-24", title: "Agent、框架与上线", tip: "Function Calling、记忆管理、LangGraph、MCP、安全与部署", path: "/agent-ops/17-function-calling.html", tag: "工程进阶", tagType: "extra" },
      { code: "全 6 讲", title: "Vibe Coding（AI 编码实战）", tip: "2026 工具选型、SDD 规格驱动、AGENTS.md 护栏与 6 大安全排雷", path: "/vibe-coding/00-overview.html", tag: "新课上线", tagType: "core" },
    ],
  },
  {
    category: "ai",
    badge: "体系二 · AI 实验与全栈实战",
    name: "场景实验室（12 关）+ 4 大完整企业级 AI 应用工作台",
    desc: "全部支持零 Key 开箱试玩 + 直连真模型流式响应 + 数据热更新 + 完整源码教程",
    nodes: [
      { code: "LAB 1-12", title: "12 关 Agent 场景实验室", tip: "零 Key 跑通对话→RAG→ReAct→Harness 实时流式轨迹", path: "/agent-lab/01-chat-mvp.html", tag: "互动实验", tagType: "core" },
      { code: "专题+排坑", title: "ReAct / Harness 与 8 大排坑", tip: "彻底解决模型幻觉、JSON 格式错乱、工具死循环与失忆", path: "/agent-lab/llm-pitfalls-solutions.html", tag: "高频必看", tagType: "core" },
      { code: "应用 1", title: "智能客服 v2.0（双端闭环）", tip: "混合 RAG + 工具调用 + 大额退款 HIL 审批 + 知识库热更新", path: "/capstone/live-demo.html", tag: "在线试玩", tagType: "core" },
      { code: "应用 2", title: "数语 Copilot（Text2SQL 问数）", tip: "语义层口径 + 只读 SQL 注入护栏 + 实时订单表 + 柱状图", path: "/capstone/data-copilot-demo.html", tag: "新应用", tagType: "core" },
      { code: "应用 3", title: "法盾 Audit（合同审查风控）", tip: "条款切分 + 红线 RAG + 原文/修订 Diff + 法务 HIL 审批", path: "/capstone/contract-audit-demo.html", tag: "新应用", tagType: "core" },
      { code: "应用 4", title: "智研 Studio（多 Agent 研报）", tip: "Planner→Researcher→Writer→Evaluator→Optimizer 反思闭环", path: "/capstone/deep-research-demo.html", tag: "新应用", tagType: "core" },
    ],
  },
  {
    category: "cs",
    badge: "体系三 · 计算机基础",
    name: "工程师底层内功双必修",
    desc: "工程与面试双修，配交互步进动画、Python 在线实测与抓包排障",
    nodes: [
      { code: "全 15 讲", title: "图解数据结构与算法", tip: "复杂度、线性表、哈希、树/堆/图、双指针、回溯与动态规划", path: "/data-structures/00-overview.html", tag: "CS 必修", tagType: "core" },
      { code: "全 9 讲", title: "计算机网络实战课", tip: "分层寻址、CIDR/ARP、TCP/TLS、HTTP/SSE、跨域代理与抓包", path: "/computer-networks/00-overview.html", tag: "CS 必修", tagType: "core" },
    ],
  },
  {
    category: "thinking",
    badge: "体系四 · 通识与思维",
    name: "经典名著大白话重译精讲",
    desc: "告别拗口翻译腔，用中国生活/职场案例与互动自测吃透底层思维",
    nodes: [
      { code: "导读+逻辑史", title: "逻辑学导论（第15版）导读", tip: "全书 14 章路线图、拗口术语黑话翻译表与极简逻辑史", path: "/logic-101/00-overview.html", tag: "入门必读", tagType: "core" },
      { code: "第 1~4 章", title: "第一部分：逻辑与语言", tip: "命题与论证、结构图示法、语言定义与 19 种非形式谬误反杀", path: "/logic-101/01-basic-concepts.html", tag: "已上线", tagType: "core" },
      { code: "第 5~7 章", title: "第二部分 A 篇：三段论逻辑", tip: "直言命题、对当方阵、文恩图解法与日常语言标准化推理", path: "/logic-101/05-categorical-propositions.html", tag: "已上线", tagType: "extra" },
    ],
  },
];

const filteredTiers = computed(() =>
  TIERS.filter((t) => filter.value === "all" || t.category === filter.value)
);

function resolveLink(path: string): string {
  return withBase(path);
}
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
.rm-filters { display: flex; flex-wrap: wrap; gap: 6px; }
.rm-fbtn {
  padding: 6px 13px;
  min-height: 36px;
  border-radius: 999px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #475569;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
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
  padding: 3px 9px;
  border-radius: 999px;
}
.rm-tier-badge.cat-python { color: #b45309; background: #fef3c7; }
.rm-tier-badge.cat-ai { color: #1d4ed8; background: #eff6ff; }
.rm-tier-badge.cat-cs { color: #047857; background: #ecfdf5; }
.rm-tier-badge.cat-thinking { color: #7c3aed; background: #f5f3ff; }

.rm-tier-name { font-size: 14.5px; font-weight: 700; color: #0f172a; }
.rm-tier-desc { font-size: 12.5px; color: #64748b; }

.rm-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 10px;
}
.rm-node {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 13px;
  border-radius: 10px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  text-decoration: none !important;
  transition: transform 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
}
.rm-node:hover {
  border-color: #2563eb;
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(37, 99, 235, 0.08);
}
.rm-node-top { display: flex; justify-content: space-between; align-items: center; }
.rm-node-code { font-size: 11.5px; font-weight: 700; color: #2563eb; }
.rm-prio { font-size: 10.5px; font-weight: 700; padding: 1px 7px; border-radius: 6px; }
.pa { background: #dbeafe; color: #1d4ed8; }
.pb { background: #f1f5f9; color: #64748b; }
.rm-node-title { font-size: 13.5px; font-weight: 700; color: #0f172a; }
.rm-node-tip { font-size: 12px; color: #64748b; line-height: 1.5; }

@media (max-width: 640px) {
  .rm-wrap { padding: 14px; }
  .rm-grid { grid-template-columns: 1fr; }
}
</style>
