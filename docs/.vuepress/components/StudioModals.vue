<template>
  <!-- 1. 真模型 API 配置弹窗 -->
  <div v-if="showModelModal" class="sm-backdrop" @click.self="$emit('close-model')">
    <div class="sm-dialog" role="dialog" aria-modal="true" aria-label="模型直连配置">
      <div class="sm-head">
        <div>
          <h3 class="sm-title">浏览器直连真模型</h3>
          <p class="sm-sub">密钥仅保存于本机浏览器 localStorage，请求直接发往所选模型厂商。</p>
        </div>
        <button type="button" class="sm-close" aria-label="关闭" @click="$emit('close-model')">×</button>
      </div>

      <div class="sm-body">
        <div class="sm-field">
          <span class="sm-label">快捷预设</span>
          <div class="sm-presets">
            <button
              v-for="p in PRESETS"
              :key="p.name"
              type="button"
              :class="['sm-preset-btn', { active: form.baseUrl === p.baseUrl }]"
              @click="applyPreset(p)"
            >
              {{ p.name }}
            </button>
          </div>
        </div>

        <div class="sm-field">
          <label class="sm-label" for="sm-base-url">Base URL（OpenAI 兼容接口）</label>
          <input
            id="sm-base-url"
            v-model.trim="form.baseUrl"
            type="text"
            class="sm-input"
            placeholder="https://api.deepseek.com/v1"
          />
        </div>

        <div class="sm-grid-2">
          <div class="sm-field">
            <label class="sm-label" for="sm-model">Model 名称</label>
            <input
              id="sm-model"
              v-model.trim="form.model"
              type="text"
              class="sm-input"
              placeholder="deepseek-chat"
            />
          </div>
          <div class="sm-field">
            <label class="sm-label" for="sm-temp">默认温度 ({{ form.temperature }})</label>
            <input
              id="sm-temp"
              v-model.number="form.temperature"
              type="range"
              min="0"
              max="1.5"
              step="0.1"
              class="sm-range"
            />
          </div>
        </div>

        <div class="sm-field">
          <label class="sm-label" for="sm-key">API Key（本地 Ollama 可填 ollama）</label>
          <div class="sm-key-row">
            <input
              id="sm-key"
              v-model.trim="form.apiKey"
              :type="showKey ? 'text' : 'password'"
              class="sm-input"
              placeholder="sk-..."
              autocomplete="off"
            />
            <button type="button" class="sm-ghost" @click="showKey = !showKey">
              {{ showKey ? "隐藏" : "显示" }}
            </button>
          </div>
        </div>

        <div v-if="testMsg" :class="['sm-notice', testOk ? 'ok' : 'err']">
          {{ testMsg }}
        </div>
      </div>

      <div class="sm-foot">
        <button type="button" class="sm-ghost danger" @click="handleClear">清空配置</button>
        <div class="sm-foot-right">
          <button
            type="button"
            class="sm-ghost"
            :disabled="testing || !canSave"
            @click="handleTest"
          >
            {{ testing ? "测试中..." : "测试连通" }}
          </button>
          <button
            type="button"
            class="sm-primary"
            :disabled="!canSave"
            @click="handleSave"
          >
            保存并启用真模型
          </button>
        </div>
      </div>
    </div>
  </div>

  <!-- 2. 进度备份与恢复弹窗 -->
  <div v-if="showBackupModal" class="sm-backdrop" @click.self="$emit('close-backup')">
    <div class="sm-dialog sm-dialog-sm" role="dialog" aria-modal="true" aria-label="进度备份与恢复">
      <div class="sm-head">
        <div>
          <h3 class="sm-title">学习进度备份与恢复</h3>
          <p class="sm-sub">当前已通关 {{ completedCount }} / {{ totalScenes }} 关，导出文件不含 API Key。</p>
        </div>
        <button type="button" class="sm-close" aria-label="关闭" @click="$emit('close-backup')">×</button>
      </div>

      <div class="sm-body">
        <div class="sm-backup-actions">
          <button type="button" class="sm-primary" @click="$emit('export-backup')">
            导出 JSON 备份
          </button>
          <label class="sm-ghost sm-file-label">
            导入 JSON 备份
            <input type="file" accept="application/json,.json" hidden @change="onFilePick" />
          </label>
        </div>

        <div v-if="backupNotice" class="sm-notice ok">{{ backupNotice }}</div>

        <div class="sm-danger-zone">
          <div>
            <div class="sm-danger-title">重置通关进度</div>
            <div class="sm-danger-desc">清空全部 20 关的打卡记录，不影响已保存的模型配置。</div>
          </div>
          <button type="button" class="sm-ghost danger" @click="$emit('reset-progress')">
            重置进度
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { testRealModelConnection, type RealModelConfig } from "./agentLabEngine";

const props = defineProps<{
  showModelModal: boolean;
  showBackupModal: boolean;
  initialConfig: RealModelConfig | null;
  completedCount: number;
  totalScenes: number;
  backupNotice: string;
}>();

const emit = defineEmits<{
  (e: "close-model"): void;
  (e: "save-model", cfg: RealModelConfig): void;
  (e: "clear-model"): void;
  (e: "close-backup"): void;
  (e: "export-backup"): void;
  (e: "import-backup", rawJson: string): void;
  (e: "reset-progress"): void;
}>();

const PRESETS = [
  { name: "DeepSeek", baseUrl: "https://api.deepseek.com/v1", model: "deepseek-chat" },
  { name: "通义千问", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", model: "qwen-plus" },
  { name: "Moonshot", baseUrl: "https://api.moonshot.cn/v1", model: "moonshot-v1-8k" },
  { name: "OpenAI", baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini" },
  { name: "Ollama 本地", baseUrl: "http://localhost:11434/v1", model: "qwen2.5:7b" },
];

const form = reactive<RealModelConfig>({
  baseUrl: "https://api.deepseek.com/v1",
  model: "deepseek-chat",
  apiKey: "",
  temperature: 0.3,
});

const showKey = ref(false);
const testing = ref(false);
const testMsg = ref("");
const testOk = ref(false);

watch(
  () => props.showModelModal,
  (open) => {
    if (open) {
      testMsg.value = "";
      if (props.initialConfig) {
        form.baseUrl = props.initialConfig.baseUrl;
        form.model = props.initialConfig.model;
        form.apiKey = props.initialConfig.apiKey;
        form.temperature = props.initialConfig.temperature ?? 0.3;
      }
    }
  }
);

const canSave = computed(() => Boolean(form.baseUrl && form.model && form.apiKey));

function applyPreset(p: { baseUrl: string; model: string }) {
  form.baseUrl = p.baseUrl;
  form.model = p.model;
  if (p.baseUrl.includes("localhost") && !form.apiKey) {
    form.apiKey = "ollama";
  }
}

async function handleTest() {
  if (!canSave.value || testing.value) return;
  testing.value = true;
  testMsg.value = "";
  const res = await testRealModelConnection({ ...form });
  testOk.value = res.ok;
  testMsg.value = res.message;
  testing.value = false;
}

function handleSave() {
  if (!canSave.value) return;
  emit("save-model", { ...form });
}

function handleClear() {
  form.apiKey = "";
  testMsg.value = "";
  emit("clear-model");
}

function onFilePick(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result === "string") {
      emit("import-backup", reader.result);
    }
  };
  reader.readAsText(file);
  input.value = "";
}
</script>

<style scoped>
.sm-backdrop {
  position: fixed;
  inset: 0;
  z-index: 90;
  background: rgba(15, 23, 42, 0.48);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.sm-dialog {
  width: 100%;
  max-width: 520px;
  border-radius: 14px;
  background: var(--st-surface);
  border: 1px solid var(--st-border);
  box-shadow: 0 20px 50px rgba(15, 23, 42, 0.2);
  color: var(--st-text);
  overflow: hidden;
}
.sm-dialog-sm {
  max-width: 440px;
}

.sm-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 18px;
  border-bottom: 1px solid var(--st-border);
}
.sm-title {
  margin: 0;
  font-size: 15px;
  font-weight: 700;
}
.sm-sub {
  margin: 4px 0 0;
  font-size: 12px;
  color: var(--st-muted);
  line-height: 1.5;
}
.sm-close {
  width: 28px;
  height: 28px;
  border-radius: 7px;
  border: 1px solid var(--st-border);
  background: transparent;
  color: var(--st-muted);
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
}
.sm-close:hover {
  color: var(--st-text);
}

.sm-body {
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.sm-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.sm-label {
  font-size: 12px;
  font-weight: 600;
  color: var(--st-text-2);
}

.sm-presets {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.sm-preset-btn {
  padding: 5px 10px;
  border-radius: 7px;
  border: 1px solid var(--st-border);
  background: var(--st-surface-2);
  color: var(--st-text-2);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}
.sm-preset-btn.active {
  border-color: var(--st-accent);
  background: var(--st-accent-soft);
  color: var(--st-accent);
  font-weight: 600;
}

.sm-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.sm-input {
  width: 100%;
  box-sizing: border-box;
  height: 36px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid var(--st-border);
  background: var(--st-surface-2);
  color: var(--st-text);
  font-size: 13px;
  outline: none;
}
.sm-input:focus {
  border-color: var(--st-accent);
}
.sm-range {
  width: 100%;
  margin-top: 8px;
  accent-color: var(--st-accent);
}
.sm-key-row {
  display: flex;
  gap: 8px;
}

.sm-notice {
  padding: 9px 11px;
  border-radius: 8px;
  font-size: 12.5px;
  line-height: 1.5;
}
.sm-notice.ok {
  background: var(--st-ok-bg);
  color: var(--st-ok-text);
  border: 1px solid var(--st-ok-border);
}
.sm-notice.err {
  background: var(--st-danger-bg);
  color: var(--st-danger-text);
  border: 1px solid var(--st-danger-border);
}

.sm-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 12px 18px;
  border-top: 1px solid var(--st-border);
  background: var(--st-surface-2);
}
.sm-foot-right {
  display: flex;
  gap: 8px;
}

.sm-primary,
.sm-ghost {
  height: 34px;
  padding: 0 13px;
  border-radius: 8px;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  white-space: nowrap;
}
.sm-primary {
  border: 1px solid var(--st-accent);
  background: var(--st-accent);
  color: #ffffff;
}
.sm-primary:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.sm-ghost {
  border: 1px solid var(--st-border);
  background: var(--st-surface);
  color: var(--st-text-2);
}
.sm-ghost:hover {
  border-color: var(--st-border-strong);
  color: var(--st-text);
}
.sm-ghost.danger {
  color: var(--st-danger-text);
  border-color: var(--st-danger-border);
}

.sm-backup-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}
.sm-file-label {
  cursor: pointer;
}

.sm-danger-zone {
  margin-top: 4px;
  padding: 12px;
  border-radius: 10px;
  border: 1px solid var(--st-danger-border);
  background: var(--st-danger-bg);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.sm-danger-title {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--st-danger-text);
}
.sm-danger-desc {
  font-size: 11.5px;
  color: var(--st-text-2);
  margin-top: 2px;
}
</style>
