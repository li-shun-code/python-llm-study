<template>
  <aside class="ins-root">
    <!-- 扁平 4 标签栏（彻底消除两层嵌套标签） -->
    <div class="ins-tabs" role="tablist">
      <button
        type="button"
        role="tab"
        :aria-selected="activeTab === 'guide'"
        :class="['ins-tab', { active: activeTab === 'guide' }]"
        @click="activeTab = 'guide'"
      >
        原理速查
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="activeTab === 'code'"
        :class="['ins-tab', { active: activeTab === 'code' }]"
        @click="activeTab = 'code'"
      >
        核心源码
      </button>
      <button
        v-if="extra"
        type="button"
        role="tab"
        :aria-selected="activeTab === 'challenge'"
        :class="['ins-tab', { active: activeTab === 'challenge' }]"
        @click="activeTab = 'challenge'"
      >
        改 Bug
      </button>
      <button
        v-if="tutorial"
        type="button"
        role="tab"
        :aria-selected="activeTab === 'quiz'"
        :class="['ins-tab', { active: activeTab === 'quiz' }]"
        @click="activeTab = 'quiz'"
      >
        自测与面试
        <span v-if="quizTotal > 0" class="ins-tab-badge">
          {{ quizCorrectCount }}/{{ quizTotal }}
        </span>
      </button>
    </div>

    <!-- 内容滚动区 -->
    <div class="ins-body">
      <!-- Tab 1: 原理速查 -->
      <div v-if="activeTab === 'guide'" class="ins-stack">
        <div v-if="tutorial" class="ins-summary-card">
          <div class="ins-summary-label">本关核心增量</div>
          <p class="ins-summary-text">{{ tutorial.summary }}</p>
          <a :href="docHref" class="ins-doc-link">
            精读配套章节：{{ scene.docLabel }} ↗
          </a>
        </div>

        <template v-if="tutorial">
          <section class="ins-section">
            <h4 class="ins-h4">为什么需要这一步</h4>
            <p class="ins-p">{{ tutorial.whyItMatters }}</p>
          </section>

          <section class="ins-section">
            <h4 class="ins-h4">底层原理</h4>
            <p class="ins-p">{{ tutorial.principle }}</p>
          </section>

          <section v-if="tutorial.flowBreakdown.length" class="ins-section">
            <h4 class="ins-h4">执行链路拆解</h4>
            <ol class="ins-steps">
              <li v-for="(item, idx) in tutorial.flowBreakdown" :key="idx" class="ins-step-item">
                <span class="ins-step-num">{{ idx + 1 }}</span>
                <div class="ins-step-copy">
                  <div class="ins-step-title">{{ item.step }}</div>
                  <div class="ins-step-detail">{{ item.detail }}</div>
                </div>
              </li>
            </ol>
          </section>

          <section v-if="tutorial.compareRows.length" class="ins-section">
            <h4 class="ins-h4">{{ tutorial.compareTitle }}</h4>
            <div class="ins-table-wrap">
              <table class="ins-table">
                <thead>
                  <tr>
                    <th>{{ tutorial.compareHeaders[0] }}</th>
                    <th>{{ tutorial.compareHeaders[1] }}</th>
                    <th>{{ tutorial.compareHeaders[2] }}</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="(row, rIdx) in tutorial.compareRows" :key="rIdx">
                    <td class="ins-td-strong">{{ row.item }}</td>
                    <td>{{ row.spec }}</td>
                    <td>{{ row.scene }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section v-if="tutorial.pitfalls.length" class="ins-section">
            <h4 class="ins-h4">常见工程避坑</h4>
            <ul class="ins-pitfalls">
              <li v-for="(pit, pIdx) in tutorial.pitfalls" :key="pIdx">{{ pit }}</li>
            </ul>
          </section>
        </template>
      </div>

      <!-- Tab 2: 核心源码 -->
      <div v-else-if="activeTab === 'code'" class="ins-stack">
        <div class="ins-code-toolbar">
          <div class="ins-lang-pills">
            <button
              v-for="l in LANGS"
              :key="l.key"
              type="button"
              :class="['ins-lang-btn', { active: codeLang === l.key }]"
              @click="codeLang = l.key"
            >
              {{ l.label }}
            </button>
          </div>
          <button type="button" class="ins-copy-btn" @click="copyActiveCode">
            {{ copied ? "已复制" : "复制代码" }}
          </button>
        </div>

        <pre class="ins-code-pre"><code v-html="highlightedCode"></code></pre>

        <section v-if="tutorial?.codeHighlights?.length" class="ins-section">
          <h4 class="ins-h4">关键行精讲</h4>
          <div class="ins-hl-list">
            <div v-for="(hl, hIdx) in tutorial.codeHighlights" :key="hIdx" class="ins-hl-item">
              <code class="ins-hl-code">{{ hl.code }}</code>
              <p class="ins-hl-desc">{{ hl.desc }}</p>
            </div>
          </div>
        </section>
      </div>

      <!-- Tab 3: 本地改 Bug 挑战 -->
      <div v-else-if="activeTab === 'challenge' && extra" class="ins-stack">
        <div class="ins-challenge-card">
          <div class="ins-challenge-head">
            <span class="ins-badge-ok">浏览器本地 Python · 零联网</span>
          </div>
          <p class="ins-challenge-goal">{{ extra.challengeGoal }}</p>
          <div class="ins-challenge-actions">
            <button type="button" class="ins-ghost-btn" @click="showHint = !showHint">
              {{ showHint ? "收起提示" : "思路提示" }}
            </button>
            <button type="button" class="ins-ghost-btn" @click="showSolution = !showSolution">
              {{ showSolution ? "收起参考答案" : "参考修复" }}
            </button>
          </div>
          <div v-if="showHint" class="ins-hint-box">{{ extra.challengeHint }}</div>
          <pre
            v-if="showSolution"
            class="ins-code-pre ins-sol-pre"
          ><code v-html="highlightCode(extra.challengeSolution, 'python')"></code></pre>
        </div>

        <PythonRunner
          :key="scene.id"
          :title="extra.challengeTitle"
          :initial-code="extra.challengeCode"
        />
      </div>

      <!-- Tab 4: 自测与面试 -->
      <div v-else-if="activeTab === 'quiz' && tutorial" class="ins-stack">
        <section v-if="tutorial.quizzes.length" class="ins-section">
          <div class="ins-quiz-head">
            <h4 class="ins-h4">本关自测</h4>
            <button
              v-if="Object.keys(quizAnswers).length > 0"
              type="button"
              class="ins-text-btn"
              @click="resetQuiz"
            >
              重做
            </button>
          </div>

          <div
            v-for="(qz, qIdx) in tutorial.quizzes"
            :key="qIdx"
            class="ins-quiz-card"
          >
            <div class="ins-quiz-q">{{ qIdx + 1 }}. {{ qz.q }}</div>
            <div class="ins-quiz-opts">
              <button
                v-for="(opt, oIdx) in qz.options"
                :key="oIdx"
                type="button"
                :class="[
                  'ins-quiz-opt',
                  {
                    selected: quizAnswers[qIdx] === oIdx,
                    correct: quizAnswers[qIdx] !== undefined && oIdx === qz.answer,
                    wrong: quizAnswers[qIdx] === oIdx && oIdx !== qz.answer,
                  },
                ]"
                @click="selectQuizOption(qIdx, oIdx)"
              >
                <span class="ins-opt-key">{{ String.fromCharCode(65 + oIdx) }}</span>
                <span>{{ opt }}</span>
              </button>
            </div>
            <div v-if="quizAnswers[qIdx] !== undefined" class="ins-quiz-explain">
              {{ quizAnswers[qIdx] === qz.answer ? "回答正确：" : "解析：" }}{{ qz.explain }}
            </div>
          </div>
        </section>

        <section v-if="tutorial.interviewQAs.length" class="ins-section">
          <h4 class="ins-h4">高频面试追问</h4>
          <div class="ins-qa-list">
            <details
              v-for="(qa, qaIdx) in tutorial.interviewQAs"
              :key="qaIdx"
              class="ins-qa-card"
              :open="qaIdx === 0"
            >
              <summary class="ins-qa-q">{{ qa.q }}</summary>
              <div class="ins-qa-body">
                <p class="ins-qa-a">{{ qa.a }}</p>
                <div v-if="qa.tip" class="ins-qa-tip">加分点：{{ qa.tip }}</div>
              </div>
            </details>
          </div>
        </section>
      </div>
    </div>

    <!-- 底部关卡切换与通关打卡 -->
    <div class="ins-footer">
      <button
        type="button"
        class="ins-nav-btn"
        :disabled="!hasPrev"
        @click="$emit('prev')"
      >
        ← 上一关
      </button>

      <button
        type="button"
        :class="['ins-done-btn', { done: isDone }]"
        @click="$emit('toggle-done')"
      >
        {{ isDone ? "✓ 本关已通关" : "标记通关" }}
      </button>

      <button
        type="button"
        class="ins-nav-btn primary"
        :disabled="!hasNext"
        @click="$emit('next')"
      >
        下一关 →
      </button>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import type { AgentScene } from "./agentLabData";
import type { SceneLabExtra } from "./agentLabExtras";
import type { StepTutorial } from "./agentLabTutorials";
import { AGENT_LAB_CODE_MULTI } from "./agentLabCodeMulti";
import { highlightCode } from "./codeHighlight";
import PythonRunner from "./PythonRunner.vue";

const props = defineProps<{
  scene: AgentScene;
  extra?: SceneLabExtra;
  tutorial?: StepTutorial;
  docHref: string;
  isDone: boolean;
  hasPrev: boolean;
  hasNext: boolean;
}>();

defineEmits<{
  (e: "prev"): void;
  (e: "next"): void;
  (e: "toggle-done"): void;
}>();

type InspectorTab = "guide" | "code" | "challenge" | "quiz";
type CodeLang = "python" | "java" | "js";

const LANGS: { key: CodeLang; label: string }[] = [
  { key: "python", label: "Python" },
  { key: "java", label: "Java" },
  { key: "js", label: "JavaScript" },
];

const activeTab = ref<InspectorTab>("guide");
const codeLang = ref<CodeLang>("python");
const copied = ref(false);
const showHint = ref(false);
const showSolution = ref(false);
const quizAnswers = reactive<Record<number, number>>({});

const activeCode = computed(() => {
  if (codeLang.value === "python") return props.scene.pythonCode;
  const multi = AGENT_LAB_CODE_MULTI[props.scene.id];
  if (codeLang.value === "java") return multi?.java || props.scene.pythonCode;
  return multi?.js || props.scene.pythonCode;
});

const highlightedCode = computed(() => highlightCode(activeCode.value, codeLang.value));

const quizTotal = computed(() => props.tutorial?.quizzes?.length || 0);
const quizCorrectCount = computed(() => {
  const list = props.tutorial?.quizzes || [];
  return list.reduce((acc, qz, idx) => acc + (quizAnswers[idx] === qz.answer ? 1 : 0), 0);
});

watch(
  () => props.scene.id,
  () => {
    showHint.value = false;
    showSolution.value = false;
    copied.value = false;
    Object.keys(quizAnswers).forEach((k) => delete quizAnswers[Number(k)]);
  }
);

function selectQuizOption(qIdx: number, oIdx: number) {
  quizAnswers[qIdx] = oIdx;
}

function resetQuiz() {
  Object.keys(quizAnswers).forEach((k) => delete quizAnswers[Number(k)]);
}

async function copyActiveCode() {
  if (typeof navigator === "undefined" || !navigator.clipboard) return;
  try {
    await navigator.clipboard.writeText(activeCode.value);
    copied.value = true;
    setTimeout(() => {
      copied.value = false;
    }, 1500);
  } catch {
    // 忽略剪贴板权限错误
  }
}
</script>

<style scoped>
.ins-root {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  background: var(--st-surface);
  color: var(--st-text);
}

.ins-tabs {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 8px 12px 0;
  border-bottom: 1px solid var(--st-border);
  background: var(--st-surface);
  flex-shrink: 0;
}

.ins-tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 8px 11px 10px;
  border: none;
  background: transparent;
  color: var(--st-muted);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  transition: color 0.15s ease;
}
.ins-tab:hover {
  color: var(--st-text);
}
.ins-tab.active {
  color: var(--st-text);
  font-weight: 600;
}
.ins-tab.active::after {
  content: "";
  position: absolute;
  left: 10px;
  right: 10px;
  bottom: -1px;
  height: 2px;
  border-radius: 2px;
  background: var(--st-accent);
}

.ins-tab-badge {
  font-size: 11px;
  font-family: ui-monospace, SFMono-Regular, monospace;
  padding: 1px 5px;
  border-radius: 999px;
  background: var(--st-surface-2);
  color: var(--st-muted);
}

.ins-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 16px;
}

.ins-stack {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.ins-summary-card {
  padding: 14px;
  border-radius: 10px;
  background: var(--st-surface-2);
  border: 1px solid var(--st-border);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ins-summary-label {
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--st-accent);
}
.ins-summary-text {
  margin: 0;
  font-size: 13.5px;
  line-height: 1.65;
  color: var(--st-text);
}
.ins-doc-link {
  align-self: flex-start;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--st-accent) !important;
  text-decoration: none !important;
}
.ins-doc-link:hover {
  text-decoration: underline !important;
}

.ins-section {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ins-h4 {
  margin: 0;
  font-size: 13px;
  font-weight: 700;
  color: var(--st-text);
}

.ins-p {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--st-text-2);
}

.ins-steps {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ins-step-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 9px 11px;
  border-radius: 8px;
  background: var(--st-surface-2);
  border: 1px solid var(--st-border);
}
.ins-step-num {
  width: 20px;
  height: 20px;
  border-radius: 6px;
  background: var(--st-accent-soft);
  color: var(--st-accent);
  font-size: 11.5px;
  font-weight: 700;
  font-family: ui-monospace, SFMono-Regular, monospace;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 1px;
}
.ins-step-copy {
  min-width: 0;
  flex: 1;
}
.ins-step-title {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--st-text);
}
.ins-step-detail {
  font-size: 12px;
  line-height: 1.55;
  color: var(--st-muted);
  margin-top: 2px;
}

.ins-table-wrap {
  overflow-x: auto;
  border: 1px solid var(--st-border);
  border-radius: 8px;
}
.ins-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 12px;
  margin: 0 !important;
  display: table !important;
}
.ins-table th,
.ins-table td {
  padding: 7px 9px;
  text-align: left;
  border-bottom: 1px solid var(--st-border);
  border-left: none;
  border-right: none;
  line-height: 1.5;
  color: var(--st-text-2);
}
.ins-table th {
  background: var(--st-surface-2);
  font-weight: 600;
  color: var(--st-text);
}
.ins-table tr:last-child td {
  border-bottom: none;
}
.ins-td-strong {
  font-weight: 600;
  color: var(--st-text) !important;
  white-space: nowrap;
}

.ins-pitfalls {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12.5px;
  line-height: 1.65;
  color: var(--st-text-2);
}

/* 源码区 */
.ins-code-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.ins-lang-pills {
  display: inline-flex;
  padding: 3px;
  border-radius: 8px;
  background: var(--st-surface-2);
  border: 1px solid var(--st-border);
  gap: 2px;
}
.ins-lang-btn {
  padding: 4px 10px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--st-muted);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.ins-lang-btn.active {
  background: var(--st-surface);
  color: var(--st-text);
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
}

.ins-copy-btn,
.ins-ghost-btn {
  padding: 5px 10px;
  border-radius: 7px;
  border: 1px solid var(--st-border);
  background: var(--st-surface);
  color: var(--st-text-2);
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}
.ins-copy-btn:hover,
.ins-ghost-btn:hover {
  border-color: var(--st-border-strong);
  color: var(--st-text);
}

.ins-code-pre {
  margin: 0 !important;
  padding: 13px 14px !important;
  border-radius: 10px !important;
  background: var(--st-code-bg) !important;
  border: 1px solid var(--st-border) !important;
  color: var(--st-text) !important;
  font-size: 12.5px;
  line-height: 1.6;
  overflow-x: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}
.ins-code-pre code {
  background: transparent !important;
  color: inherit !important;
  padding: 0 !important;
}

.ins-hl-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ins-hl-item {
  padding: 9px 11px;
  border-radius: 8px;
  background: var(--st-surface-2);
  border: 1px solid var(--st-border);
}
.ins-hl-code {
  display: inline-block;
  font-size: 12px;
  font-family: ui-monospace, SFMono-Regular, monospace;
  color: var(--st-accent);
  background: var(--st-accent-soft);
  padding: 1px 6px;
  border-radius: 5px;
  word-break: break-all;
}
.ins-hl-desc {
  margin: 5px 0 0;
  font-size: 12.5px;
  line-height: 1.55;
  color: var(--st-text-2);
}

/* 改 Bug 挑战 */
.ins-challenge-card {
  padding: 13px 14px;
  border-radius: 10px;
  background: var(--st-surface-2);
  border: 1px solid var(--st-border);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ins-challenge-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.ins-badge-ok {
  font-size: 11.5px;
  font-weight: 600;
  color: var(--st-ok-text);
  background: var(--st-ok-bg);
  padding: 2px 8px;
  border-radius: 999px;
}
.ins-challenge-goal {
  margin: 0;
  font-size: 13px;
  line-height: 1.65;
  color: var(--st-text);
}
.ins-challenge-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.ins-hint-box {
  padding: 9px 11px;
  border-radius: 8px;
  background: var(--st-accent-soft);
  color: var(--st-text);
  font-size: 12.5px;
  line-height: 1.6;
}
.ins-sol-pre {
  max-height: 220px;
}

/* 自测与面试 */
.ins-quiz-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.ins-text-btn {
  border: none;
  background: transparent;
  color: var(--st-accent);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.ins-quiz-card {
  padding: 12px;
  border-radius: 10px;
  background: var(--st-surface-2);
  border: 1px solid var(--st-border);
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.ins-quiz-q {
  font-size: 13px;
  font-weight: 600;
  line-height: 1.55;
  color: var(--st-text);
}
.ins-quiz-opts {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ins-quiz-opt {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--st-border);
  background: var(--st-surface);
  color: var(--st-text-2);
  font-size: 12.5px;
  line-height: 1.5;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;
}
.ins-quiz-opt:hover {
  border-color: var(--st-border-strong);
}
.ins-quiz-opt.correct {
  border-color: var(--st-ok-border);
  background: var(--st-ok-bg);
  color: var(--st-ok-text);
}
.ins-quiz-opt.wrong {
  border-color: var(--st-danger-border);
  background: var(--st-danger-bg);
  color: var(--st-danger-text);
}
.ins-opt-key {
  font-family: ui-monospace, SFMono-Regular, monospace;
  font-weight: 700;
  font-size: 11.5px;
  flex-shrink: 0;
  margin-top: 1px;
}
.ins-quiz-explain {
  font-size: 12px;
  line-height: 1.6;
  color: var(--st-text-2);
  padding-top: 6px;
  border-top: 1px solid var(--st-border);
}

.ins-qa-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ins-qa-card {
  border-radius: 10px;
  border: 1px solid var(--st-border);
  background: var(--st-surface-2);
  overflow: hidden;
}
.ins-qa-q {
  padding: 10px 12px;
  font-size: 13px;
  font-weight: 600;
  color: var(--st-text);
  cursor: pointer;
  line-height: 1.5;
}
.ins-qa-body {
  padding: 0 12px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ins-qa-a {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.65;
  color: var(--st-text-2);
}
.ins-qa-tip {
  font-size: 12px;
  line-height: 1.55;
  color: var(--st-accent);
  background: var(--st-accent-soft);
  padding: 6px 9px;
  border-radius: 7px;
}

/* 底部导航 */
.ins-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 14px;
  border-top: 1px solid var(--st-border);
  background: var(--st-surface);
  flex-shrink: 0;
}
.ins-nav-btn,
.ins-done-btn {
  height: 34px;
  padding: 0 12px;
  border-radius: 8px;
  border: 1px solid var(--st-border);
  background: var(--st-surface);
  color: var(--st-text-2);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}
.ins-nav-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.ins-nav-btn.primary {
  background: var(--st-accent);
  border-color: var(--st-accent);
  color: #ffffff;
}
.ins-done-btn.done {
  background: var(--st-ok-bg);
  border-color: var(--st-ok-border);
  color: var(--st-ok-text);
}
</style>
