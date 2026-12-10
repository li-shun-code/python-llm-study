<template>
  <div class="sp-card">
    <div class="sp-head">
      <div>
        <div class="sp-title">我的学习进度</div>
        <div class="sp-sub">已掌握 <strong>{{ completedCount }}</strong> / {{ totalChapters }} 篇（{{ percent }}%）</div>
      </div>
      <div class="sp-head-actions">
        <button type="button" class="sp-backup-btn" @click="showBackup = !showBackup">
          💾 导入 / 导出个人数据
        </button>
        <a :href="continueLink" class="sp-continue-btn">
          {{ lastTitle ? `▶ 继续：${lastTitle}` : "▶ 开始第 01 篇" }}
        </a>
      </div>
    </div>

    <div v-if="showBackup" class="sp-backup-bar">
      <div class="sp-backup-info">
        <strong>跨电脑同步个人数据</strong>：一键打包导出全站学习进度、场景实验室通关记录、独立模型配置、主题偏好与客服工作台数据为本地 JSON 文件。
      </div>
      <div class="sp-backup-controls">
        <label class="sp-check">
          <input v-model="includeKeys" type="checkbox" />
          导出时包含 API Key（换电脑自用勾选；分享他人请取消）
        </label>
        <div class="sp-backup-btns">
          <button type="button" class="sp-action-btn primary" @click="handleExport">📤 导出 JSON 备份</button>
          <label class="sp-action-btn">
            📥 导入 JSON 恢复
            <input type="file" accept="application/json,.json" style="display: none" @change="handleImport" />
          </label>
        </div>
      </div>
      <div v-if="backupMsg" :class="['sp-backup-msg', backupOk ? 'ok' : 'err']">{{ backupMsg }}</div>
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
import { downloadSiteBackup, importSiteBackupText } from "./siteDataBackup";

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

const showBackup = ref(false);
const includeKeys = ref(true);
const backupMsg = ref("");
const backupOk = ref(true);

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

function handleExport() {
  const res = downloadSiteBackup(includeKeys.value);
  backupOk.value = true;
  backupMsg.value = `已导出 ${res.count} 项配置到 ${res.filename}`;
}

function handleImport(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const res = importSiteBackupText(String(reader.result || ""));
    backupOk.value = res.ok;
    backupMsg.value = res.message;
    if (res.ok) loadState();
  };
  reader.readAsText(file, "utf-8");
  input.value = "";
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
.sp-head-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.sp-title { font-size: 15px; font-weight: 700; color: #0f172a; }
.sp-sub { font-size: 13px; color: #64748b; margin-top: 2px; }
.sp-backup-btn {
  display: inline-flex;
  align-items: center;
  padding: 7px 12px;
  border-radius: 999px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #334155;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  min-height: 36px;
}
.sp-backup-btn:hover { background: #f1f5f9; }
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
.sp-backup-bar {
  margin-bottom: 14px;
  padding: 12px 14px;
  border-radius: 10px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.sp-backup-info { font-size: 12.5px; color: #334155; line-height: 1.55; }
.sp-backup-controls { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
.sp-check { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: #475569; cursor: pointer; }
.sp-backup-btns { display: flex; gap: 8px; flex-wrap: wrap; }
.sp-action-btn {
  display: inline-flex;
  align-items: center;
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}
.sp-action-btn.primary { background: #2563eb; border-color: #2563eb; color: #ffffff; }
.sp-backup-msg { font-size: 12px; font-weight: 600; padding: 6px 10px; border-radius: 7px; }
.sp-backup-msg.ok { background: #ecfdf5; color: #047857; }
.sp-backup-msg.err { background: #fef2f2; color: #b91c1c; }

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
