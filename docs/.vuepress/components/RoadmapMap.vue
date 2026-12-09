<template>
  <div class="rm-wrap">
    <div class="rm-head">
      <div>
        <div class="rm-title">🗺️ 全站课程全景地图</div>
        <div class="rm-sub">按「AI 大模型工程 · 计算机基础 · 通识思维」三大体系清晰归类，点卡片直达对应课程</div>
      </div>
      <div class="rm-filters">
        <button type="button" :class="['rm-fbtn', { active: filter === 'all' }]" @click="filter = 'all'">全部</button>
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

type CategoryKey = "ai" | "cs" | "thinking";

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
    category: "ai",
    badge: "体系一 · AI 大模型工程",
    name: "系统教程（01~24 篇）",
    desc: "从零基础 Python 到大模型 API、混合 RAG、LangGraph 与工程上线",
    nodes: [
      { code: "01-05", title: "Python 与开发基石", tip: "环境搭建、语法、函数与异步、类与 HTTP、Pandas/Git", path: "/python-basics/01-setup-and-first-code.html", tag: "必学", tagType: "core" },
      { code: "06-11", title: "大模型核心能力", tip: "Token 原理、流式输出、Prompt/JSON 校验、多模态与 Ollama", path: "/llm-core/06-llm-principles-and-tokens.html", tag: "必学", tagType: "core" },
      { code: "12-16", title: "RAG 知识库与查库", tip: "文档解析、向量切块、BM25+Rerank、Text2SQL 与微调选型", path: "/rag-data/12-document-parsing.html", tag: "必学", tagType: "core" },
      { code: "17-24", title: "Agent、框架与上线", tip: "Function Calling、记忆管理、LangGraph、MCP、安全与部署", path: "/agent-ops/17-function-calling.html", tag: "进阶", tagType: "extra" },
    ],
  },
  {
    category: "ai",
    badge: "体系一 · 动手实验与终章",
    name: "场景实验室（12 关）+ 企业级智能客服实战",
    desc: "边拆边跑实时看轨迹，最终合体成可运维的双端全栈系统",
    nodes: [
      { code: "LAB 1-12", title: "12 关 Agent 场景实验室", tip: "零 Key 跑通对话→RAG→ReAct→Harness 实时轨迹与源码", path: "/agent-lab/01-chat-mvp.html", tag: "互动实验", tagType: "core" },
      { code: "专题+排坑", title: "ReAct / Harness 与 8 大排坑", tip: "彻底解决模型幻觉、JSON 格式错乱、工具死循环与失忆", path: "/agent-lab/llm-pitfalls-solutions.html", tag: "高频必看", tagType: "core" },
      { code: "LIVE", title: "在线体验：智能客服 v2.0", tip: "零后端直接玩 4 大工作台、大额审批与知识库热更新", path: "/capstone/live-demo.html", tag: "在线试玩", tagType: "core" },
      { code: "25-28", title: "智能客服从零全栈实现", tip: "7 张数据库表、混合 RAG + 5 大工具、双端 UI 与端到端验收", path: "/capstone/25-cs-overview-and-data.html", tag: "全栈终章", tagType: "extra" },
    ],
  },
  {
    category: "cs",
    badge: "体系二 · 计算机基础",
    name: "工程师底层内功双必修",
    desc: "工程与面试双修，配交互步进动画、Python 在线实测与抓包排障",
    nodes: [
      { code: "全 15 讲", title: "图解数据结构与算法", tip: "复杂度、线性表、哈希、树/堆/图、双指针、回溯与动态规划", path: "/data-structures/00-overview.html", tag: "CS 必修", tagType: "core" },
      { code: "全 9 讲", title: "计算机网络实战课", tip: "分层寻址、CIDR/ARP、TCP/TLS、HTTP/SSE、跨域代理与抓包", path: "/computer-networks/00-overview.html", tag: "CS 必修", tagType: "core" },
    ],
  },
  {
    category: "thinking",
    badge: "体系三 · 通识与思维",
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
