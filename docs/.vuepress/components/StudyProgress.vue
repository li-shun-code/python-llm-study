<template>
  <div class="sp-card">
    <div class="sp-head">
      <div>
        <div class="sp-title">我的学习进度</div>
        <div class="sp-sub">已掌握 <strong>{{ completedCount }}</strong> / {{ totalChapters }} 篇（{{ percent }}%）</div>
      </div>
      <a :href="continueLink" class="sp-continue-btn">
        {{ lastTitle ? `▶ 继续：${lastTitle}` : "▶ 开始第 01 篇" }}
      </a>
    </div>

    <div class="sp-bar-track">
      <div class="sp-bar-fill" :style="{ width: percent + '%' }"></div>
    </div>

    <div class="sp-stages">
      <div v-for="st in stageStats" :key="st.name" class="sp-stage-item">
        <div class="sp-stage-row">
          <span class="sp-stage-name">{{ st.name }}</span>
          <span class="sp-stage-num">{{ st.done }}/{{ st.total }}</span>
        </div>
        <div class="sp-mini-track">
          <div class="sp-mini-fill" :style="{ width: Math.round((st.done / st.total) * 100) + '%' }"></div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { withBase } from "vuepress/client";

const DONE_KEY = "py_llm_study_done_chapters_v1";
const LAST_KEY = "py_llm_study_last_chapter_v1";

const STAGES = [
  { name: "① Python 基石", prefix: "/python-basics/", ids: ["01-", "02-", "03-", "04-", "05-"] },
  { name: "② 大模型核心", prefix: "/llm-core/", ids: ["06-", "07-", "08-", "09-", "10-", "11-"] },
  { name: "③ RAG 与查库", prefix: "/rag-data/", ids: ["12-", "13-", "14-", "15-", "16-"] },
  { name: "④ Agent 与上线", prefix: "/agent-ops/", ids: ["17-", "18-", "19-", "20-", "21-", "22-", "23-", "24-"] },
  { name: "⑤ 智能客服终章", prefix: "/capstone/", ids: ["25-", "26-", "27-", "28-"] },
];

const donePaths = ref<string[]>([]);
const lastPath = ref<string>("/python-basics/01-setup-and-first-code.html");
const lastTitle = ref<string>("");

const totalChapters = 28;
const completedCount = computed(() => donePaths.value.length);
const percent = computed(() => Math.min(100, Math.round((completedCount.value / totalChapters) * 100)));
const continueLink = computed(() => withBase(lastPath.value));

const stageStats = computed(() =>
  STAGES.map((st) => {
    const done = donePaths.value.filter(
      (p) => p.includes(st.prefix) && st.ids.some((id) => p.includes(id))
    ).length;
    return { name: st.name, done, total: st.ids.length };
  })
);

function loadState() {
  if (typeof window === "undefined") return;
  try {
    const raw = localStorage.getItem(DONE_KEY);
    if (raw) donePaths.value = JSON.parse(raw);
    const last = localStorage.getItem(LAST_KEY);
    if (last) {
      const parsed = JSON.parse(last);
      if (parsed?.path) lastPath.value = parsed.path;
      if (parsed?.title) lastTitle.value = parsed.title.slice(0, 18);
    }
  } catch {
    // 忽略读取异常
  }
}

onMounted(() => {
  loadState();
  window.addEventListener("study-progress-updated", loadState);
});
</script>

<style scoped>
.sp-card {
  margin: 18px 0 24px;
  padding: 18px;
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 14px;
  box-shadow: 0 2px 12px rgba(15, 23, 42, 0.03);
}
.sp-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.sp-title { font-size: 15px; font-weight: 700; color: #0f172a; }
.sp-sub { font-size: 13px; color: #64748b; margin-top: 2px; }
.sp-continue-btn {
  display: inline-flex;
  align-items: center;
  padding: 8px 14px;
  border-radius: 999px;
  background: #2563eb;
  color: #ffffff !important;
  font-size: 13px;
  font-weight: 600;
  text-decoration: none !important;
  min-height: 38px;
}
.sp-bar-track {
  height: 8px;
  background: #f1f5f9;
  border-radius: 999px;
  overflow: hidden;
  margin-bottom: 14px;
}
.sp-bar-fill {
  height: 100%;
  background: linear-gradient(90deg, #2563eb, #3b82f6);
  border-radius: 999px;
  transition: width 0.3s ease;
}
.sp-stages {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(145px, 1fr));
  gap: 10px;
}
.sp-stage-item {
  background: #f8fafc;
  border: 1px solid #f1f5f9;
  border-radius: 10px;
  padding: 9px 10px;
}
.sp-stage-row {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #334155;
  font-weight: 600;
  margin-bottom: 6px;
}
.sp-stage-num { color: #2563eb; }
.sp-mini-track { height: 5px; background: #e2e8f0; border-radius: 999px; overflow: hidden; }
.sp-mini-fill { height: 100%; background: #2563eb; border-radius: 999px; transition: width 0.25s ease; }

@media (max-width: 640px) {
  .sp-card { padding: 14px; }
  .sp-continue-btn { width: 100%; justify-content: center; min-height: 44px; }
  .sp-stages { grid-template-columns: 1fr 1fr; }
}
</style>
