<template>
  <div class="pyr-card">
    <div class="pyr-head">
      <div class="pyr-title-wrap">
        <span class="pyr-badge">🐍 浏览器直跑 Python 3.12</span>
        <strong class="pyr-title">{{ displayTitle }}</strong>
      </div>
      <span class="pyr-hint">纯前端 WebAssembly 运行，可直接改代码</span>
    </div>

    <div class="pyr-editor-wrap">
      <textarea
        v-model="code"
        class="pyr-editor"
        :rows="editorRows"
        spellcheck="false"
        autocapitalize="off"
        autocomplete="off"
        autocorrect="off"
      ></textarea>
    </div>

    <div class="pyr-toolbar">
      <div class="pyr-actions-left">
        <button type="button" class="pyr-run-btn" :disabled="isRunning" @click="runPython">
          {{ isRunning ? statusText : "▶ 运行 Python" }}
        </button>
        <button type="button" class="pyr-sec-btn" :disabled="isRunning" @click="resetCode">
          ↺ 恢复默认
        </button>
        <button type="button" class="pyr-sec-btn" @click="copyCode">
          {{ copied ? "✅ 已复制" : "📋 复制" }}
        </button>
      </div>
      <span v-if="elapsedMs !== null" class="pyr-meta">⏱️ {{ elapsedMs }}ms</span>
    </div>

    <div v-if="output || errorMsg || isRunning" class="pyr-console">
      <div class="pyr-console-label">
        {{ errorMsg ? "❌ 运行报错" : "📤 运行输出" }}
      </div>
      <pre v-if="output" class="pyr-out">{{ output }}</pre>
      <pre v-if="errorMsg" class="pyr-err">{{ errorMsg }}</pre>
      <div v-if="isRunning && !output && !errorMsg" class="pyr-loading">{{ statusText }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from "vue";
import { PYTHON_PRESETS } from "./pythonRunnerPresets";

const props = withDefaults(
  defineProps<{
    preset?: string;
    title?: string;
    initialCode?: string;
  }>(),
  {
    preset: "",
    title: "",
    initialCode: "",
  }
);

const presetItem = computed(() => (props.preset ? PYTHON_PRESETS[props.preset] : undefined));
const displayTitle = computed(() => props.title || presetItem.value?.title || "在线动手试跑");
const defaultCode = computed(() => (props.initialCode || presetItem.value?.code || 'print("Hello Python!")').trim());

const code = ref<string>(defaultCode.value);
const output = ref<string>("");
const errorMsg = ref<string>("");
const isRunning = ref<boolean>(false);
const statusText = ref<string>("运行中...");
const elapsedMs = ref<number | null>(null);
const copied = ref<boolean>(false);

const editorRows = computed(() => {
  const lines = code.value.split("\n").length;
  return Math.min(Math.max(lines + 1, 5), 22);
});

const PYODIDE_CDN_URL = "https://cdn.jsdelivr.net/pyodide/v0.27.4/full/pyodide.js";

function loadPyodideScript(): Promise<void> {
  const w = window as any;
  if (typeof w.loadPyodide === "function") return Promise.resolve();
  if (w.__pyodideScriptPromise) return w.__pyodideScriptPromise;

  w.__pyodideScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${PYODIDE_CDN_URL}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Pyodide 脚本加载失败，请检查网络连接")), {
        once: true,
      });
      return;
    }
    const script = document.createElement("script");
    script.src = PYODIDE_CDN_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      w.__pyodideScriptPromise = undefined;
      reject(new Error("Pyodide 脚本加载失败，请检查网络连接"));
    };
    document.head.appendChild(script);
  });

  return w.__pyodideScriptPromise;
}

async function getPyodide(): Promise<any> {
  const w = window as any;
  if (!w.__pyodidePromise) {
    statusText.value = "首次按需加载 Python 引擎（约 2~4 秒）...";
    w.__pyodidePromise = (async () => {
      await loadPyodideScript();
      if (typeof w.loadPyodide !== "function") {
        throw new Error("Python 引擎初始化失败，请稍后重试");
      }
      return await w.loadPyodide();
    })();
  }
  try {
    return await w.__pyodidePromise;
  } catch (err) {
    w.__pyodidePromise = undefined;
    throw err;
  }
}

async function runPython() {
  if (typeof window === "undefined" || isRunning.value) return;
  isRunning.value = true;
  output.value = "";
  errorMsg.value = "";
  elapsedMs.value = null;

  const outLines: string[] = [];
  const errLines: string[] = [];

  try {
    const pyodide = await getPyodide();
    statusText.value = "正在执行...";
    const t0 = performance.now();

    pyodide.setStdout({ batched: (line: string) => outLines.push(line) });
    pyodide.setStderr({ batched: (line: string) => errLines.push(line) });

    await pyodide.runPythonAsync(code.value);

    output.value = outLines.join("\n") || (errLines.length ? "" : "（运行成功，无 print 输出）");
    errorMsg.value = errLines.join("\n");
    elapsedMs.value = Math.max(1, Math.round(performance.now() - t0));
  } catch (err: any) {
    output.value = outLines.join("\n");
    errorMsg.value = err?.message || String(err);
  } finally {
    isRunning.value = false;
  }
}

function resetCode() {
  code.value = defaultCode.value;
  output.value = "";
  errorMsg.value = "";
  elapsedMs.value = null;
}

async function copyCode() {
  if (typeof navigator === "undefined" || !navigator.clipboard) return;
  try {
    await navigator.clipboard.writeText(code.value);
    copied.value = true;
    setTimeout(() => (copied.value = false), 1500);
  } catch {
    // 忽略
  }
}
</script>

<style scoped>
.pyr-card {
  margin: 18px 0 24px;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  background: #ffffff;
  overflow: hidden;
  box-shadow: 0 2px 14px rgba(15, 23, 42, 0.03);
}
.pyr-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px 14px;
  background: #f8fafc;
  border-bottom: 1px solid #eef2f6;
}
.pyr-title-wrap { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.pyr-badge {
  font-size: 11.5px;
  font-weight: 700;
  color: #1d4ed8;
  background: #eff6ff;
  border: 1px solid #dbeafe;
  padding: 2px 8px;
  border-radius: 999px;
}
.pyr-title { font-size: 13.5px; color: #0f172a; }
.pyr-hint { font-size: 11.5px; color: #64748b; }
.pyr-editor-wrap { background: #ffffff; }
.pyr-editor {
  display: block;
  width: 100%;
  box-sizing: border-box;
  border: none;
  outline: none;
  padding: 14px;
  background: #ffffff;
  color: #0f172a;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 13.5px;
  line-height: 1.65;
  resize: vertical;
  tab-size: 4;
}
.pyr-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding: 9px 14px;
  background: #fafbfc;
  border-top: 1px solid #f1f5f9;
}
.pyr-actions-left { display: flex; gap: 8px; flex-wrap: wrap; }
.pyr-run-btn {
  min-height: 38px;
  padding: 6px 16px;
  border-radius: 9px;
  border: none;
  background: #2563eb;
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
.pyr-run-btn:disabled { opacity: 0.65; cursor: wait; }
.pyr-sec-btn {
  min-height: 38px;
  padding: 6px 12px;
  border-radius: 9px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #475569;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}
.pyr-meta { font-size: 12px; color: #64748b; font-family: ui-monospace, monospace; }
.pyr-console { padding: 12px 14px; border-top: 1px solid #eef2f6; background: #f8fafc; }
.pyr-console-label { font-size: 11.5px; font-weight: 700; color: #64748b; margin-bottom: 6px; }
.pyr-out, .pyr-err {
  margin: 0 !important;
  padding: 10px 12px !important;
  border-radius: 9px !important;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 13px;
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-word;
}
.pyr-out { background: #ffffff !important; border: 1px solid #e2e8f0; color: #0f172a !important; }
.pyr-err { background: #fef2f2 !important; border: 1px solid #fecaca; color: #b91c1c !important; }
.pyr-loading { font-size: 12.5px; color: #2563eb; }

@media (max-width: 640px) {
  .pyr-editor { font-size: 16px; }
  .pyr-run-btn { flex: 1; }
}
</style>
