<template>
  <div v-if="!isStandaloneApp" class="ai-assistant-root">
    <!-- 底部简洁悬浮头像按钮：AI 助手（iPhone 16 Pro 安全区适配） -->
    <div v-if="!isOpen" class="ai-fab-bar">
      <button
        type="button"
        class="ai-fab"
        @click="isOpen = true"
        aria-label="打开 AI 学习助手"
        title="打开纯前端真实 AI 学习助手（零后端）"
      >
        <span class="ai-fab-avatar">🤖</span>
      </button>
    </div>

    <!-- 展开的纯白极简 AI 学习助手（移动端自动全屏适配 iPhone 16 Pro） -->
    <div v-else :class="['ai-drawer', { expanded: isExpanded }]">
      <div class="ai-header">
        <div class="ai-title-box">
          <span class="ai-avatar">🤖</span>
          <div>
            <div class="ai-title">AI 学习助手 · 纯前端零后端</div>
            <div class="ai-subtitle">
              {{ hasRealModel ? `直连 ${apiConfig.model}` : "免 Key 本地模式（可配真实 API）" }}
            </div>
          </div>
        </div>
        <div class="ai-head-actions">
          <button type="button" class="ai-icon-btn" @click="showSettings = !showSettings">
            ⚙️ {{ showSettings ? "收起" : "模型" }}
          </button>
          <button type="button" class="ai-icon-btn hide-mobile" @click="isExpanded = !isExpanded">
            {{ isExpanded ? "⤡" : "⤢" }}
          </button>
          <button type="button" class="ai-icon-btn" @click="clearChat" title="清空会话">🗑️</button>
          <button type="button" class="ai-icon-btn" @click="isOpen = false" title="关闭">✕</button>
        </div>
      </div>

      <!-- 当前页面上下文感知提示条 -->
      <div v-if="currentPageTitle" class="ai-context-bar">
        <span class="ai-ctx-text">📍 当前阅读：{{ currentPageTitle }}</span>
        <div class="ai-ctx-btns">
          <button type="button" class="ai-ctx-btn" @click="askSummarizeCurrentPage">📋 总结本页</button>
          <button type="button" class="ai-ctx-btn" @click="askExplainCurrentPage">💡 白话重讲</button>
          <button type="button" class="ai-ctx-btn" @click="askQuizCurrentPage">📝 出2题考我</button>
        </div>
      </div>

      <!-- 实时技术开关栏 -->
      <div class="ai-toggles">
        <label class="ai-toggle"><input type="checkbox" v-model="features.rag" /> 📚 RAG</label>
        <label class="ai-toggle"><input type="checkbox" v-model="features.tools" /> 🛠️ 工具</label>
        <label class="ai-toggle"><input type="checkbox" v-model="features.piiMask" /> 🛡️ 脱敏</label>
        <label class="ai-toggle"><input type="checkbox" v-model="features.memory" /> 🧠 记忆({{ apiConfig.memoryTurns }}轮)</label>
      </div>

      <!-- 模型与参数设置面板 -->
      <div v-if="showSettings" class="ai-settings">
        <div class="ai-preset-row">
          <span class="ai-set-label">预设：</span>
          <button type="button" class="ai-chip" @click="applyPreset('deepseek')">DeepSeek</button>
          <button type="button" class="ai-chip" @click="applyPreset('qwen')">通义千问</button>
          <button type="button" class="ai-chip" @click="applyPreset('ollama')">Ollama</button>
          <button type="button" class="ai-chip" @click="applyPreset('demo')">零Key体验</button>
        </div>
        <div class="ai-form-grid">
          <label>
            <span>API Base URL</span>
            <input v-model="apiConfig.baseUrl" type="text" placeholder="https://api.deepseek.com/v1" />
          </label>
          <label>
            <span>模型名称</span>
            <input v-model="apiConfig.model" type="text" placeholder="deepseek-chat" />
          </label>
          <label>
            <span>API Key（仅存本机浏览器 localStorage）</span>
            <input v-model="apiConfig.apiKey" type="password" placeholder="本地模型可留空；云端 API 填 Key" />
          </label>
          <label>
            <span>AI 人设（System Prompt）</span>
            <select v-model="apiConfig.persona">
              <option value="teacher">零基础大白话老师</option>
              <option value="debugger">严谨代码排错师</option>
              <option value="interviewer">大模型面试官</option>
            </select>
          </label>
          <label>
            <span>温度 Temperature：<strong>{{ apiConfig.temperature }}</strong></span>
            <input v-model.number="apiConfig.temperature" type="range" min="0" max="1.5" step="0.1" />
          </label>
          <label>
            <span>记忆轮数：<strong>{{ apiConfig.memoryTurns }}</strong> 轮</span>
            <input v-model.number="apiConfig.memoryTurns" type="range" min="1" max="8" step="1" />
          </label>
        </div>
        <div class="ai-set-foot">
          <span class="ai-set-tip">连 Ollama 需设 <code>OLLAMA_ORIGINS=*</code></span>
          <button type="button" class="ai-save-btn" @click="saveConfig">保存</button>
        </div>
      </div>

      <!-- 快捷技术体验按钮 -->
      <div class="ai-quick-bar">
        <button type="button" class="ai-chip" @click="quickAsk('RAG 和微调（LoRA）有什么区别？我该怎么选？')">RAG vs 微调</button>
        <button type="button" class="ai-chip" @click="quickAsk('帮我估算一下这段话大概多少 Token、调 DeepSeek 要花多少钱：零基础学 Python 大模型开发真的不难！')">算 Token 费用</button>
        <button type="button" class="ai-chip" @click="quickAsk('我运行代码报错 ModuleNotFoundError: No module named fastapi 怎么办？')">报错急救</button>
        <button type="button" class="ai-chip" @click="quickAsk('我手机号 13800138000，完全零基础，帮我规划一个学习路线')">脱敏+路线</button>
      </div>

      <!-- 对话内容区 -->
      <div ref="msgContainer" class="ai-messages">
        <div v-for="(m, idx) in messages" :key="idx" :class="['ai-msg', m.role]">
          <div v-if="m.imageName" class="ai-img-tag">📷 {{ m.imageName }}</div>

          <details v-if="m.reasoning" class="ai-thinking">
            <summary>🧠 模型草稿纸思考过程（Thinking）</summary>
            <div class="ai-thinking-body">{{ m.reasoning }}</div>
          </details>

          <div class="ai-bubble" v-html="renderMarkdown(m.content)"></div>

          <div v-if="m.citations && m.citations.length" class="ai-citations">
            <span class="ai-cite-label">📖 参考：</span>
            <a
              v-for="c in m.citations"
              :key="c.id"
              :href="resolveLink(c.path)"
              class="ai-cite-link"
              @click="isOpen = false"
            >
              {{ c.title }}
            </a>
          </div>

          <details v-if="m.trace" class="ai-trace">
            <summary>🔍 Trace · {{ m.trace.mode }} · {{ m.trace.latencyMs }}ms · ~{{ m.trace.tokens }}T</summary>
            <div class="ai-trace-body">
              <div><strong>参数：</strong>T={{ m.trace.temperature }}，记忆={{ m.trace.historyCount }}条，页面感知={{ m.trace.pageTitle || "首页" }}</div>
              <div><strong>脱敏：</strong>{{ m.trace.piiMasked ? "✅ 已拦截打码" : "无敏感信息" }}</div>
              <div><strong>RAG：</strong>{{ m.trace.ragHits.length ? m.trace.ragHits.join("、") : "未命中" }}</div>
              <div v-if="m.trace.tools.length">
                <strong>工具：</strong>
                <div v-for="(t, ti) in m.trace.tools" :key="ti" class="ai-tool-log">
                  <code>{{ t.name }}({{ t.args }})</code> → {{ t.resultPreview }}
                </div>
              </div>
            </div>
          </details>
        </div>

        <div v-if="isLoading" class="ai-status-line">⚡ {{ statusText }}</div>
      </div>

      <!-- 底部输入区（16px 防 iOS Safari 自动放大 + 安全区适配） -->
      <div class="ai-composer">
        <div v-if="pendingImgName" class="ai-pending-img">
          📷 {{ pendingImgName }}
          <button type="button" class="ai-clear-img" @click="clearPendingImg">✕</button>
        </div>
        <div class="ai-input-row">
          <label class="ai-upload-btn" title="传图体验多模态">
            📷
            <input type="file" accept="image/*" style="display:none" @change="onImageSelected" />
          </label>
          <input
            v-model="userInput"
            type="text"
            class="ai-input"
            placeholder="提问、贴报错，或点上方「重讲本页 / 考我」..."
            :disabled="isLoading"
            @keydown.enter="handleSend"
          />
          <button type="button" class="ai-send-btn" :disabled="isLoading" @click="handleSend">
            {{ isLoading ? "..." : "发送" }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from "vue";
import { useRoute, withBase } from "vuepress/client";
import {
  estimateTokenCost,
  lookupErrorFix,
  recommendStudyPath,
  searchTutorialKB,
} from "./tutorialKbData";
import { highlightCode } from "./codeHighlight";

interface ToolTraceItem {
  name: string;
  args: string;
  resultPreview: string;
}

interface MessageItem {
  role: "user" | "assistant";
  content: string;
  reasoning?: string;
  imageName?: string;
  citations?: { id: string; title: string; path: string; score: number }[];
  trace?: {
    mode: string;
    latencyMs: number;
    tokens: number;
    temperature: number;
    historyCount: number;
    piiMasked: boolean;
    pageTitle: string;
    ragHits: string[];
    tools: ToolTraceItem[];
  };
}

const STORAGE_CFG_KEY = "py_llm_study_ai_cfg_v1";
const STORAGE_MSG_KEY = "py_llm_study_ai_msgs_v1";
const LAST_KEY = "py_llm_study_last_chapter_v1";

const route = useRoute();
const isOpen = ref(false);
const isExpanded = ref(false);
const showSettings = ref(false);
const isLoading = ref(false);
const statusText = ref("思考中...");
const userInput = ref("");
const msgContainer = ref<HTMLElement | null>(null);

const pendingImgB64 = ref<string | null>(null);
const pendingImgName = ref<string | null>(null);

const currentPageTitle = ref("");
const currentPageExcerpt = ref("");
const currentPageHeadings = ref<string[]>([]);
const currentVisibleSection = ref("");
const guideFrameContext = ref<{
  title: string;
  headings: string[];
  excerpt: string;
  visibleSection?: string;
} | null>(null);
const isStandaloneApp = computed(
  () => route.path.includes("/capstone/live-demo") || route.path.includes("/agent-lab/studio")
);
const isChapterPage = computed(() => /\/\d{2}-/.test(route.path));

function isLocalBaseUrl(url: string): boolean {
  return /^https?:\/\/(127\.0\.0\.1|localhost|0\.0\.0\.0|\[::1\])(?::\d+)?/i.test(url.trim());
}

const hasRealModel = computed(() =>
  Boolean(apiConfig.apiKey.trim() || (apiConfig.baseUrl.trim() && isLocalBaseUrl(apiConfig.baseUrl)))
);

const features = reactive({
  rag: true,
  tools: true,
  piiMask: true,
  memory: true,
});

const apiConfig = reactive({
  baseUrl: "https://api.deepseek.com/v1",
  model: "deepseek-chat",
  apiKey: "",
  temperature: 0.3,
  memoryTurns: 4,
  persona: "teacher",
});

const defaultWelcome: MessageItem = {
  role: "assistant",
  content:
    "你好！我是跑在你浏览器里的**纯前端 AI 助手**（零后端）。\n\n我能感知你**当前正在读的章节**，点上方「💡 白话重讲本页」或「📝 出2题考我」就能立刻巩固；也可以点右上角「⚙️ 模型」填 DeepSeek / 通义千问 Key 或连本机 Ollama 体验真实流式对话！",
};

const messages = ref<MessageItem[]>([defaultWelcome]);

const PERSONA_PROMPTS: Record<string, string> = {
  teacher: "你是一位耐心、风趣的 Python 大模型零基础导师。请用生活大白话回答，并结合用户正在阅读的当前章节内容讲解。",
  debugger: "你是一位严谨的 Python 代码排错专家。先一句话指出根因，再给可直接复制运行的修复命令或代码。",
  interviewer: "你是一位资深 AI 应用开发面试官。回答完核心原理后，顺带提炼 1 条真实工程选型追问点。",
};

const OPENAI_TOOLS = [
  {
    type: "function",
    function: {
      name: "search_tutorial_kb",
      description: "检索本教程 28 篇章节知识点与附录",
      parameters: { type: "object", properties: { query: { type: "string" } }, required: ["query"] },
    },
  },
  {
    type: "function",
    function: {
      name: "estimate_token_cost",
      description: "估算文本的 Token 数与大模型调用人民币成本",
      parameters: { type: "object", properties: { text: { type: "string" } }, required: ["text"] },
    },
  },
  {
    type: "function",
    function: {
      name: "lookup_error_fix",
      description: "查询 Python 与大模型常见报错的急救修复方案",
      parameters: { type: "object", properties: { error_text: { type: "string" } }, required: ["error_text"] },
    },
  },
  {
    type: "function",
    function: {
      name: "recommend_study_path",
      description: "按学习目标推荐本教程的分阶段学习路线",
      parameters: { type: "object", properties: { goal: { type: "string" } }, required: ["goal"] },
    },
  },
];

function resolveLink(path: string): string {
  return withBase(path);
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatInlineMd(text: string): string {
  const inlineCodes: string[] = [];
  let s = text.replace(/`([^`\n]+)`/g, (_, code) => {
    const idx = inlineCodes.push(`<code class="ai-inline-code">${code}</code>`) - 1;
    return `%%INLINECODE_${idx}%%`;
  });

  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)/g, (_, label, url) => {
    const isExternal = url.startsWith("http");
    const attrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : "";
    return `<a href="${url}"${attrs}>${label}</a>`;
  });
  s = s.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  s = s.replace(/__(.+?)__/g, "<strong>$1</strong>");
  s = s.replace(/(?<!\*)\*([^\*\n]+)\*(?!\*)/g, "<em>$1</em>");
  s = s.replace(/%%INLINECODE_(\d+)%%/g, (_, idx) => inlineCodes[Number(idx)] || "");
  return s;
}

function renderMarkdown(raw: string): string {
  if (!raw) return "";
  const codeBlocks: string[] = [];
  const extracted = raw.replace(/\r\n/g, "\n").replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (_, lang, code) => {
    const langTag = lang ? `<span class="ai-code-lang">${escapeHtml(lang)}</span>` : "";
    const highlighted = highlightCode(code.replace(/\n$/, ""), lang);
    const html = `<pre class="ai-code-block theme-dark">${langTag}<code>${highlighted}</code></pre>`;
    const idx = codeBlocks.push(html) - 1;
    return `\n%%CODEBLOCK_${idx}%%\n`;
  });
  const withPlaceholders = escapeHtml(extracted);

  const lines = withPlaceholders.split("\n");
  const out: string[] = [];
  let inUl = false;
  let inOl = false;

  const closeLists = () => {
    if (inUl) { out.push("</ul>"); inUl = false; }
    if (inOl) { out.push("</ol>"); inOl = false; }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    const cbMatch = trimmed.match(/^%%CODEBLOCK_(\d+)%%$/);
    if (cbMatch) {
      closeLists();
      out.push(codeBlocks[Number(cbMatch[1])] || "");
      continue;
    }
    if (!trimmed) {
      closeLists();
      out.push("<div class=\"ai-md-gap\"></div>");
      continue;
    }
    const hMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
    if (hMatch) {
      closeLists();
      out.push(`<div class="ai-md-h">${formatInlineMd(hMatch[1])}</div>`);
      continue;
    }
    const bqMatch = trimmed.match(/^&gt;\s?(.*)$/);
    if (bqMatch) {
      closeLists();
      out.push(`<blockquote class="ai-md-quote">${formatInlineMd(bqMatch[1])}</blockquote>`);
      continue;
    }
    const ulMatch = trimmed.match(/^[-*•]\s+(.+)$/);
    if (ulMatch) {
      if (inOl) { out.push("</ol>"); inOl = false; }
      if (!inUl) { out.push("<ul class=\"ai-md-list\">"); inUl = true; }
      out.push(`<li>${formatInlineMd(ulMatch[1])}</li>`);
      continue;
    }
    const olMatch = trimmed.match(/^\d+\.\s+(.+)$/);
    if (olMatch) {
      if (inUl) { out.push("</ul>"); inUl = false; }
      if (!inOl) { out.push("<ol class=\"ai-md-list\">"); inOl = true; }
      out.push(`<li>${formatInlineMd(olMatch[1])}</li>`);
      continue;
    }
    closeLists();
    out.push(`<p class="ai-md-p">${formatInlineMd(line)}</p>`);
  }
  closeLists();
  return out.join("");
}

function cleanHeadingText(raw: string | null | undefined): string {
  return (raw || "").replace(/^#+\s*|\s*#+$/g, "").replace(/\s+/g, " ").trim();
}

function onGuideMessage(event: MessageEvent) {
  const data = event.data;
  if (!data || data.type !== "ai-agent-guide:chapter") return;
  const displayTitle =
    data.num !== null && data.num !== undefined && data.title
      ? `第${data.num}章 ${data.title}`
      : data.title || "AI Agent 通识教程";
  guideFrameContext.value = {
    title: displayTitle,
    headings: Array.isArray(data.headings) ? data.headings : [],
    excerpt: typeof data.excerpt === "string" ? data.excerpt : "",
  };
  if (route.path.includes("/agent-lab/guide")) {
    currentPageTitle.value = displayTitle;
    currentPageHeadings.value = guideFrameContext.value.headings;
    currentPageExcerpt.value = guideFrameContext.value.excerpt.slice(0, 3600);
    currentVisibleSection.value = "";
  }
}

function capturePageContextNow() {
  if (typeof window === "undefined") return;

  // Agent 通识教程通过 iframe 嵌入，优先直接读取同源 iframe 内的当前章节内容
  if (route.path.includes("/agent-lab/guide")) {
    try {
      const iframe = document.querySelector<HTMLIFrameElement>("iframe.embed-app-frame");
      const frameDoc = iframe?.contentDocument;
      const contentBody = frameDoc?.getElementById("contentBody");
      if (frameDoc && contentBody) {
        const breadcrumbText = cleanHeadingText(frameDoc.getElementById("breadcrumb")?.textContent);
        const chapterTitle = cleanHeadingText(frameDoc.body?.dataset?.chapterTitle);
        const h1Text = cleanHeadingText(contentBody.querySelector("h1")?.textContent);
        const title = h1Text || chapterTitle || (breadcrumbText && breadcrumbText !== "首页" ? breadcrumbText : "AI Agent 通识教程");
        const headingEls = Array.from(contentBody.querySelectorAll("h2.section-heading, h3.sub-heading"));
        const headings = headingEls
          .map((el) => cleanHeadingText(el.textContent))
          .filter(Boolean)
          .slice(0, 20);
        let visibleSec = "";
        for (const el of headingEls) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= 160) {
            visibleSec = cleanHeadingText(el.textContent);
          } else {
            break;
          }
        }
        const clone = contentBody.cloneNode(true) as HTMLElement;
        clone.querySelectorAll("script, style, svg").forEach((el) => el.remove());
        const rawText = (clone.textContent || "").replace(/\s+/g, " ").trim();
        currentPageTitle.value = title;
        currentPageHeadings.value = headings;
        currentVisibleSection.value = visibleSec;
        currentPageExcerpt.value = rawText.slice(0, 3600);
        return;
      }
    } catch {
      // 忽略 iframe 访问异常，回退到 postMessage 缓存
    }
    if (guideFrameContext.value) {
      currentPageTitle.value = guideFrameContext.value.title;
      currentPageHeadings.value = guideFrameContext.value.headings;
      currentVisibleSection.value = guideFrameContext.value.visibleSection || "";
      currentPageExcerpt.value = guideFrameContext.value.excerpt.slice(0, 3600);
      return;
    }
  } else {
    guideFrameContext.value = null;
  }

  const h1El = document.querySelector(".vp-page-title h1, .theme-hope-content h1, [vp-content] h1, main h1, h1");
  const docTitleFallback = (document.title || "").split("|")[0]?.trim() || "";
  const title = cleanHeadingText(h1El?.textContent) || docTitleFallback;

  const contentEl = document.querySelector("[vp-content], .theme-hope-content, .vp-content, main article, main");
  const headingEls = contentEl ? Array.from(contentEl.querySelectorAll("h2, h3")) : [];
  const headings = headingEls
    .map((el) => cleanHeadingText(el.textContent))
    .filter(Boolean)
    .slice(0, 20);

  let visibleSec = "";
  for (const el of headingEls) {
    const rect = el.getBoundingClientRect();
    if (rect.top <= 160) {
      visibleSec = cleanHeadingText(el.textContent);
    } else {
      break;
    }
  }

  const rawText = contentEl?.textContent?.replace(/\s+/g, " ").trim() || "";
  currentPageTitle.value = title;
  currentPageHeadings.value = headings;
  currentVisibleSection.value = visibleSec;
  currentPageExcerpt.value = rawText.slice(0, 3600);

  if (isChapterPage.value && title) {
    try {
      localStorage.setItem(LAST_KEY, JSON.stringify({ path: route.path, title }));
      window.dispatchEvent(new Event("study-progress-updated"));
    } catch {
      // 忽略
    }
  }
}

function syncCurrentPageContext() {
  if (typeof window === "undefined") return;
  nextTick(() => {
    capturePageContextNow();
    setTimeout(capturePageContextNow, 150);
  });
}


function maskPII(text: string): { masked: string; changed: boolean } {
  const out = text
    .replace(/(?<!\d)(1[3-9]\d{9})(?!\d)/g, "[手机号已脱敏]")
    .replace(/[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+/g, "[邮箱已脱敏]")
    .replace(/(?<!\d)(\d{17}[\dXx])(?!\d)/g, "[身份证已脱敏]");
  return { masked: out, changed: out !== text };
}

function scrollToBottom(force = false) {
  nextTick(() => {
    const el = msgContainer.value;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 64;
    if (force || nearBottom) {
      el.scrollTop = el.scrollHeight;
    }
  });
}

function persistMessages() {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_MSG_KEY, JSON.stringify(messages.value.slice(-20)));
  } catch {
    // 忽略
  }
}

function saveConfig() {
  if (typeof window !== "undefined") localStorage.setItem(STORAGE_CFG_KEY, JSON.stringify(apiConfig));
  showSettings.value = false;
}

function applyPreset(name: string) {
  if (name === "deepseek") {
    apiConfig.baseUrl = "https://api.deepseek.com/v1";
    apiConfig.model = "deepseek-chat";
  } else if (name === "qwen") {
    apiConfig.baseUrl = "https://dashscope.aliyuncs.com/compatible-mode/v1";
    apiConfig.model = "qwen-plus";
  } else if (name === "ollama") {
    apiConfig.baseUrl = "http://localhost:11434/v1";
    apiConfig.model = "qwen2.5:7b";
    apiConfig.apiKey = "ollama";
  } else {
    apiConfig.apiKey = "";
  }
}

function clearChat() {
  messages.value = [defaultWelcome];
  persistMessages();
}

function clearPendingImg() {
  pendingImgB64.value = null;
  pendingImgName.value = null;
}

function onImageSelected(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  pendingImgName.value = file.name;
  const reader = new FileReader();
  reader.onload = () => {
    const res = String(reader.result || "");
    pendingImgB64.value = res.includes(",") ? res.split(",")[1] : res;
  };
  reader.readAsDataURL(file);
  input.value = "";
}

function executeLocalTool(name: string, args: Record<string, any>): any {
  if (name === "search_tutorial_kb") {
    return searchTutorialKB(String(args.query || ""), 3).map((h) => ({
      title: h.chunk.title,
      summary: h.chunk.summary,
      score: h.score,
    }));
  }
  if (name === "estimate_token_cost") return estimateTokenCost(String(args.text || ""));
  if (name === "lookup_error_fix") return lookupErrorFix(String(args.error_text || ""));
  if (name === "recommend_study_path") return recommendStudyPath(String(args.goal || ""));
  return { error: `未知工具: ${name}` };
}

function askSummarizeCurrentPage() {
  quickAsk(`请帮我结构化总结当前这一页《${currentPageTitle.value}》的核心内容与关键要点。`);
}

function askExplainCurrentPage() {
  quickAsk(`请用更生活化的大白话，重新帮我讲透当前这一页《${currentPageTitle.value}》最核心的知识点！`);
}

function askQuizCurrentPage() {
  quickAsk(`请围绕我当前正在读的《${currentPageTitle.value}》，出 2 道零基础自测小问题考考我，并附简短答案提示！`);
}

function quickAsk(text: string) {
  userInput.value = text;
  handleSend();
}

async function handleSend() {
  const rawText = userInput.value.trim();
  if ((!rawText && !pendingImgB64.value) || isLoading.value) return;

  // 发送前实时抓取一次页面正文与当前阅读小节，确保上下文永不过期
  capturePageContextNow();

  const t0 = performance.now();
  const textToProcess = rawText || "请帮我分析这张图片的内容";
  userInput.value = "";

  const piiRes = features.piiMask ? maskPII(textToProcess) : { masked: textToProcess, changed: false };
  const imgB64 = pendingImgB64.value;
  const imgName = pendingImgName.value;
  clearPendingImg();

  messages.value.push({ role: "user", content: piiRes.masked, imageName: imgName || undefined });
  scrollToBottom(true);

  isLoading.value = true;
  const toolLogs: ToolTraceItem[] = [];
  const ragHits = features.rag ? searchTutorialKB(piiRes.masked + " " + currentPageTitle.value, 3) : [];
  const citations = ragHits.map((h) => ({
    id: h.chunk.id,
    title: h.chunk.title,
    path: h.chunk.path,
    score: h.score,
  }));

  const historyMsgs = features.memory
    ? messages.value
        .slice(1, -1)
        .slice(-(apiConfig.memoryTurns * 2))
        .map((m) => ({ role: m.role, content: m.content }))
    : [];

  const assistantMsg: MessageItem = { role: "assistant", content: "", reasoning: "", citations };
  messages.value.push(assistantMsg);

  try {
    if (hasRealModel.value) {
      await runRealBrowserLLM(piiRes.masked, imgB64, historyMsgs, ragHits, toolLogs, assistantMsg);
    } else {
      await runLocalDemoEngine(piiRes.masked, imgName, ragHits, toolLogs, assistantMsg);
    }
  } catch (err: any) {
    assistantMsg.content = `⚠️ 浏览器直连 API 失败：${err?.message || String(err)}\n\n可点「⚙️ 模型 → 零Key体验」切回本地模式，或检查 Key / Ollama CORS（OLLAMA_ORIGINS=*）。`;
  } finally {
    const latencyMs = Math.max(1, Math.round(performance.now() - t0));
    const totalTokens = estimateTokenCost(piiRes.masked + assistantMsg.content).estimated_tokens;
    assistantMsg.trace = {
      mode: hasRealModel.value ? `直连 ${apiConfig.model}` : "零Key本地引擎",
      latencyMs,
      tokens: totalTokens,
      temperature: apiConfig.temperature,
      historyCount: historyMsgs.length,
      piiMasked: piiRes.changed,
      pageTitle: currentPageTitle.value,
      ragHits: ragHits.map((h) => `${h.chunk.title}(${h.score})`),
      tools: toolLogs,
    };
    isLoading.value = false;
    persistMessages();
    scrollToBottom();
  }
}

async function runRealBrowserLLM(
  query: string,
  imgB64: string | null,
  history: { role: string; content: string }[],
  ragHits: ReturnType<typeof searchTutorialKB>,
  toolLogs: ToolTraceItem[],
  targetMsg: MessageItem
) {
  const endpoint = apiConfig.baseUrl.replace(/\/+$/, "") + "/chat/completions";
  const outlineText = currentPageHeadings.value.length
    ? `\n页面小节目录：${currentPageHeadings.value.join(" / ")}`
    : "";
  const visibleText = currentVisibleSection.value
    ? `\n用户当前滚动停留的小节：${currentVisibleSection.value}`
    : "";
  const pageCtx = currentPageTitle.value || currentPageExcerpt.value
    ? `\n\n【用户当前正在阅读的页面】\n页面标题：《${currentPageTitle.value || "当前页面"}》\n页面路径：${route.path}${visibleText}${outlineText}\n页面正文内容：${currentPageExcerpt.value}\n\n【重要规则】当用户发出未指定具体主题的简短指令（如「总结」「总结一下」「概括」「梳理重点」「讲讲」「出题」「举个例子」等）时，必须默认针对上面【用户当前正在阅读的页面】内容直接作答，不要反问用户要总结什么。`
    : "";
  const ragCtx = ragHits.length
    ? "\n\n【本教程 RAG 检索参考】\n" + ragHits.map((h, i) => `${i + 1}. 《${h.chunk.title}》：${h.chunk.summary}`).join("\n")
    : "";
  const systemContent = (PERSONA_PROMPTS[apiConfig.persona] || PERSONA_PROMPTS.teacher) + pageCtx + ragCtx;

  const userContent: any = imgB64
    ? [
        { type: "text", text: query },
        { type: "image_url", image_url: { url: `data:image/jpeg;base64,${imgB64}` } },
      ]
    : query;

  const reqMessages: any[] = [{ role: "system", content: systemContent }, ...history, { role: "user", content: userContent }];

  const reqHeaders: Record<string, string> = { "Content-Type": "application/json" };
  if (apiConfig.apiKey.trim()) {
    reqHeaders.Authorization = `Bearer ${apiConfig.apiKey.trim()}`;
  }

  if (features.tools && !imgB64) {
    statusText.value = "正在判断是否需要调用前端工具...";
    const probeResp = await fetch(endpoint, {
      method: "POST",
      headers: reqHeaders,
      body: JSON.stringify({
        model: apiConfig.model,
        messages: reqMessages,
        tools: OPENAI_TOOLS,
        tool_choice: "auto",
        temperature: apiConfig.temperature,
      }),
    });
    if (!probeResp.ok) throw new Error(`HTTP ${probeResp.status}`);
    const probeJson = await probeResp.json();
    const firstMsg = probeJson.choices?.[0]?.message;

    if (firstMsg?.tool_calls?.length) {
      reqMessages.push(firstMsg);
      for (const tc of firstMsg.tool_calls) {
        const fnName = tc.function?.name;
        const parsedArgs = JSON.parse(tc.function?.arguments || "{}");
        statusText.value = `执行工具：${fnName}...`;
        const toolResult = executeLocalTool(fnName, parsedArgs);
        toolLogs.push({
          name: fnName,
          args: JSON.stringify(parsedArgs),
          resultPreview: JSON.stringify(toolResult).slice(0, 120),
        });
        reqMessages.push({ role: "tool", tool_call_id: tc.id, content: JSON.stringify(toolResult) });
      }
    } else if (firstMsg?.content) {
      if (firstMsg.reasoning_content) targetMsg.reasoning = firstMsg.reasoning_content;
      await typewriterAppend(firstMsg.content, targetMsg);
      return;
    }
  }

  statusText.value = `正在流式接收 ${apiConfig.model} 回复...`;
  const streamResp = await fetch(endpoint, {
    method: "POST",
    headers: reqHeaders,
    body: JSON.stringify({
      model: apiConfig.model,
      messages: reqMessages,
      temperature: apiConfig.temperature,
      stream: true,
    }),
  });
  if (!streamResp.ok || !streamResp.body) throw new Error(`HTTP ${streamResp.status}`);

  const reader = streamResp.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const payload = trimmed.slice(5).trim();
      if (payload === "[DONE]") return;
      try {
        const chunk = JSON.parse(payload);
        const delta = chunk.choices?.[0]?.delta;
        if (delta?.reasoning_content) targetMsg.reasoning = (targetMsg.reasoning || "") + delta.reasoning_content;
        if (delta?.content) {
          targetMsg.content += delta.content;
          scrollToBottom();
        }
      } catch {
        // 忽略半包
      }
    }
  }
}

async function runLocalDemoEngine(
  query: string,
  imgName: string | null,
  ragHits: ReturnType<typeof searchTutorialKB>,
  toolLogs: ToolTraceItem[],
  targetMsg: MessageItem
) {
  statusText.value = "正在结合当前页面与教程知识库生成答复...";
  await new Promise((r) => setTimeout(r, 150));

  const isSummaryIntent = /(总结|概括|梳理|重点|要点|提炼|大纲|复习|讲了啥|讲什么)/.test(query);
  let reply = "";
  if (isSummaryIntent && (currentPageTitle.value || currentPageExcerpt.value)) {
    const top = ragHits[0]?.chunk;
    const outlineList = currentPageHeadings.value.length
      ? currentPageHeadings.value.slice(0, 8).map((h, i) => `${i + 1}. ${h}`).join("\n")
      : "";
    const secLine = currentVisibleSection.value ? `（你当前浏览到：**${currentVisibleSection.value}**）` : "";
    reply =
      `帮你总结当前正在看的 **《${currentPageTitle.value || "本页内容"}》**${secLine}：\n\n` +
      `📌 **核心主旨**：${top ? top.summary : currentPageExcerpt.value.slice(0, 180) + "..."}\n\n` +
      (outlineList ? `🗂️ **本页知识结构**：\n${outlineList}\n\n` : "") +
      `💡 如需更细致的逐段提炼或个性化答疑，可在右上角「⚙️ 模型」配置 API Key 开启真实大模型总结。`;
  } else if (query.includes("考考我") && currentPageTitle.value) {
    const top = ragHits[0]?.chunk;
    reply =
      `针对你正在读的 **《${currentPageTitle.value}》**，来 2 道快问快答检验掌握度：\n\n` +
      `**问题 1**：用你自己的大白话说说，本节核心技术（${top ? top.keywords.slice(0, 3).join(" / ") : "本章核心概念"}）是为了解决什么痛点？\n` +
      `**问题 2**：如果把它用到终章「智能客服系统」里，它应该放在整个流程的哪一步？\n\n` +
      `💡 你可以直接把你的回答打在下面发给我（配置真实 API Key 后我还能逐字给你打分点评）！`;
  } else if (query.includes("重讲本页") && currentPageTitle.value) {
    const top = ragHits[0]?.chunk;
    reply =
      `用最简单的大白话帮你抓一下 **《${currentPageTitle.value}》** 的重点：\n\n` +
      `📌 **核心一句话**：${top ? top.summary : currentPageExcerpt.value.slice(0, 160)}\n\n` +
      `✅ **学习建议**：先看懂本章的图解和类比，再对照核心代码跑通最小案例，最后用阶段自测检验掌握度。`;
  } else if (imgName) {
    reply = `已收到图片 \`${imgName}\`！在「⚙️ 模型」填入支持多模态的 API Key（如通义千问 \`qwen-vl-plus\`）即可体验浏览器直连看图识字和报错截图排障。`;
  } else if (features.tools && (query.includes("Token") || query.includes("token") || query.includes("多少钱") || query.includes("估算"))) {
    const res = executeLocalTool("estimate_token_cost", { text: query });
    toolLogs.push({ name: "estimate_token_cost", args: JSON.stringify({ text: query.slice(0, 20) }), resultPreview: `${res.estimated_tokens} Tokens` });
    reply = `调用 \`estimate_token_cost\` 结果：\n- 字符数：${res.chars} 字\n- 估算 Token：约 **${res.estimated_tokens} Tokens**\n- DeepSeek 成本：${res.deepseek_cost_cny}\n- 旗舰模型成本：${res.flagship_cost_cny}`;
  } else if (features.tools && (query.includes("报错") || query.includes("Error") || query.includes("error") || query.includes("401") || query.includes("429") || query.includes("ModuleNotFound"))) {
    const res = executeLocalTool("lookup_error_fix", { error_text: query });
    toolLogs.push({ name: "lookup_error_fix", args: JSON.stringify({ error_text: query.slice(0, 24) }), resultPreview: res.matched });
    reply = `匹配到 **${res.matched}**\n\n**修复步骤**：\n${res.fix}`;
  } else if (features.tools && (query.includes("路线") || query.includes("怎么学") || query.includes("规划"))) {
    const res = executeLocalTool("recommend_study_path", { goal: query });
    toolLogs.push({ name: "recommend_study_path", args: JSON.stringify({ goal: res.goal }), resultPreview: `${res.stages.length} 阶段` });
    reply = `为你定制【${res.goal}】学习路线：\n\n` + res.stages.map((s: string, i: number) => `${i + 1}. ${s}`).join("\n");
  } else if (ragHits.length) {
    reply =
      `结合教程 RAG 检索，最相关的是 **《${ragHits[0].chunk.title}》**：\n\n${ragHits[0].chunk.summary}\n\n` +
      `👉 点下方蓝色标签可直接跳转；在右上角「⚙️ 模型」填入 API Key 即可解锁真实大模型深度自由问答！`;
  } else {
    reply = `我在本教程知识库里暂未找到直接匹配内容（RAG 拒答保护）。你可以问具体技术词、贴报错，或在「⚙️ 模型」配置 API Key 自由聊天！`;
  }

  await typewriterAppend(reply, targetMsg);
}

async function typewriterAppend(fullText: string, targetMsg: MessageItem) {
  for (let i = 0; i < fullText.length; i += 6) {
    targetMsg.content += fullText.slice(i, i + 6);
    scrollToBottom();
    await new Promise((r) => setTimeout(r, 12));
  }
}

watch(() => route.path, syncCurrentPageContext);
watch(isOpen, (opened) => {
  if (opened) capturePageContextNow();
});

onMounted(() => {
  try {
    const savedCfg = localStorage.getItem(STORAGE_CFG_KEY);
    if (savedCfg) Object.assign(apiConfig, JSON.parse(savedCfg));
    const savedMsgs = localStorage.getItem(STORAGE_MSG_KEY);
    if (savedMsgs) {
      const parsed = JSON.parse(savedMsgs);
      if (Array.isArray(parsed) && parsed.length) messages.value = parsed;
    }
  } catch {
    // 忽略
  }
  window.addEventListener("message", onGuideMessage);
  syncCurrentPageContext();
});

onBeforeUnmount(() => {
  window.removeEventListener("message", onGuideMessage);
});
</script>

<style scoped>
.ai-assistant-root {
  position: fixed;
  right: 16px;
  bottom: calc(16px + env(safe-area-inset-bottom));
  z-index: 999;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif;
}

.ai-fab-bar {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ai-fab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  padding: 0;
  border-radius: 50%;
  border: 1px solid #2563eb;
  background: #2563eb;
  color: #ffffff;
  cursor: pointer;
  box-shadow: 0 6px 20px rgba(37, 99, 235, 0.28);
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}
.ai-fab:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 24px rgba(37, 99, 235, 0.36);
}
.ai-fab-avatar {
  font-size: 22px;
  line-height: 1;
}

.ai-drawer {
  width: 420px;
  max-width: calc(100vw - 24px);
  height: 620px;
  max-height: calc(100vh - 40px);
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  box-shadow: 0 18px 48px rgba(15, 23, 42, 0.14);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: #0f172a;
}
.ai-drawer.expanded {
  width: 660px;
  height: 740px;
}

.ai-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 14px;
  background: #ffffff;
  border-bottom: 1px solid #f1f5f9;
  gap: 8px;
}
.ai-title-box { display: flex; align-items: center; gap: 8px; }
.ai-avatar { font-size: 20px; }
.ai-title { font-size: 14px; font-weight: 700; color: #0f172a; }
.ai-subtitle { font-size: 11px; color: #2563eb; }
.ai-head-actions { display: flex; gap: 6px; align-items: center; }
.ai-icon-btn {
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #334155;
  padding: 5px 9px;
  min-height: 32px;
  border-radius: 8px;
  font-size: 12px;
  cursor: pointer;
}

.ai-context-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  padding: 8px 12px;
  background: #f8fafc;
  border-bottom: 1px solid #f1f5f9;
  font-size: 11.5px;
}
.ai-ctx-text { color: #475569; font-weight: 600; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ai-ctx-btns { display: flex; gap: 6px; }
.ai-ctx-btn {
  border: 1px solid #bfdbfe;
  background: #eff6ff;
  color: #1d4ed8;
  padding: 4px 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
}

.ai-toggles {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  padding: 7px 12px;
  background: #ffffff;
  border-bottom: 1px solid #f1f5f9;
  font-size: 12px;
  color: #475569;
}
.ai-toggle { display: inline-flex; align-items: center; gap: 4px; cursor: pointer; }

.ai-settings {
  padding: 12px;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  font-size: 12.5px;
  max-height: 290px;
  overflow-y: auto;
}
.ai-preset-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-bottom: 8px; }
.ai-set-label { font-weight: 700; color: #475569; }
.ai-form-grid { display: flex; flex-direction: column; gap: 8px; }
.ai-form-grid label { display: flex; flex-direction: column; gap: 3px; color: #334155; font-size: 12px; }
.ai-form-grid input[type="text"],
.ai-form-grid input[type="password"],
.ai-form-grid select {
  padding: 8px 10px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  background: #ffffff;
  color: #0f172a;
  font-size: 16px;
}
.ai-set-foot { display: flex; justify-content: space-between; align-items: center; margin-top: 10px; }
.ai-set-tip { font-size: 11px; color: #64748b; }
.ai-save-btn {
  padding: 7px 16px;
  border-radius: 8px;
  border: none;
  background: #2563eb;
  color: #ffffff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.ai-quick-bar {
  display: flex;
  gap: 6px;
  padding: 8px 12px;
  background: #ffffff;
  border-bottom: 1px solid #f1f5f9;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
  flex-shrink: 0;
}
.ai-chip {
  white-space: nowrap;
  padding: 5px 10px;
  border-radius: 999px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #334155;
  font-size: 12px;
  cursor: pointer;
}

.ai-messages {
  flex: 1;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  background: #ffffff;
}
.ai-msg { display: flex; flex-direction: column; max-width: 92%; }
.ai-msg.user { align-self: flex-end; align-items: flex-end; }
.ai-msg.assistant { align-self: flex-start; align-items: flex-start; }
.ai-img-tag { font-size: 11.5px; background: #eff6ff; color: #1d4ed8; padding: 3px 8px; border-radius: 6px; margin-bottom: 4px; }
.ai-bubble {
  padding: 10px 13px;
  border-radius: 14px;
  font-size: 14px;
  line-height: 1.65;
  white-space: normal;
  word-break: break-word;
}
.ai-msg.user .ai-bubble { background: #2563eb; color: #ffffff; border-bottom-right-radius: 4px; }
.ai-msg.assistant .ai-bubble { background: #f8fafc; color: #0f172a; border: 1px solid #eef2f6; border-bottom-left-radius: 4px; }
.ai-bubble :deep(.ai-md-p) { margin: 0 0 4px; }
.ai-bubble :deep(.ai-md-p:last-child) { margin-bottom: 0; }
.ai-bubble :deep(.ai-md-gap) { height: 6px; }
.ai-bubble :deep(.ai-md-h) { font-size: 14.5px; font-weight: 700; margin: 6px 0 4px; }
.ai-bubble :deep(.ai-md-list) { margin: 4px 0; padding-left: 18px; }
.ai-bubble :deep(.ai-md-list li) { margin: 2px 0; }
.ai-bubble :deep(.ai-md-quote) { margin: 6px 0; padding: 4px 10px; border-left: 3px solid #93c5fd; background: rgba(37, 99, 235, 0.05); border-radius: 4px; color: #334155; }
.ai-bubble :deep(strong) { font-weight: 700; }
.ai-bubble :deep(.ai-inline-code) { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12.5px; padding: 1px 5px; border-radius: 4px; background: rgba(15, 23, 42, 0.07); }
.ai-msg.user .ai-bubble :deep(.ai-inline-code) { background: rgba(255, 255, 255, 0.22); color: #ffffff; }
.ai-bubble :deep(.ai-code-block) { position: relative; margin: 8px 0; padding: 10px 12px; border-radius: 8px; background: #0f172a; color: #f8fafc; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 12.5px; line-height: 1.55; overflow-x: auto; white-space: pre; }
.ai-bubble :deep(.ai-code-lang) { display: block; font-size: 10.5px; color: #94a3b8; margin-bottom: 4px; text-transform: uppercase; }
.ai-bubble :deep(a) { color: #2563eb; text-decoration: underline; }
.ai-msg.user .ai-bubble :deep(a) { color: #dbeafe; }

.ai-thinking {
  width: 100%;
  margin-bottom: 6px;
  background: #faf5ff;
  border: 1px dashed #c4b5fd;
  border-radius: 8px;
  padding: 6px 9px;
  font-size: 12px;
  color: #5b21b6;
}
.ai-thinking-body { margin-top: 5px; white-space: pre-wrap; }

.ai-citations { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 6px; align-items: center; }
.ai-cite-label { font-size: 11.5px; color: #64748b; }
.ai-cite-link {
  font-size: 11.5px;
  padding: 3px 8px;
  border-radius: 999px;
  background: #eff6ff;
  color: #1d4ed8 !important;
  border: 1px solid #dbeafe;
  text-decoration: none !important;
}

.ai-trace {
  margin-top: 6px;
  font-size: 11.5px;
  color: #64748b;
  background: #ffffff;
  border: 1px solid #eef2f6;
  border-radius: 8px;
  padding: 5px 9px;
  width: 100%;
}
.ai-trace summary { cursor: pointer; font-weight: 600; color: #475569; }
.ai-trace-body { margin-top: 5px; display: flex; flex-direction: column; gap: 3px; line-height: 1.5; }
.ai-tool-log { background: #f8fafc; padding: 3px 6px; border-radius: 4px; margin-top: 2px; }
.ai-status-line { font-size: 12.5px; color: #2563eb; font-weight: 500; }

.ai-composer {
  padding: 10px 12px calc(10px + env(safe-area-inset-bottom));
  background: #ffffff;
  border-top: 1px solid #f1f5f9;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ai-pending-img {
  font-size: 12px;
  color: #1d4ed8;
  background: #eff6ff;
  padding: 4px 9px;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: fit-content;
}
.ai-clear-img { border: none; background: transparent; cursor: pointer; color: #ef4444; font-weight: 700; }
.ai-input-row { display: flex; gap: 7px; align-items: center; }
.ai-upload-btn {
  padding: 9px 11px;
  min-height: 44px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  cursor: pointer;
  font-size: 16px;
  display: inline-flex;
  align-items: center;
}
.ai-input {
  flex: 1;
  padding: 10px 12px;
  min-height: 44px;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #0f172a;
  font-size: 16px;
  outline: none;
}
.ai-input:focus { border-color: #2563eb; background: #ffffff; }
.ai-send-btn {
  padding: 0 16px;
  min-height: 44px;
  border-radius: 10px;
  border: none;
  background: #2563eb;
  color: #ffffff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
}
.ai-send-btn:disabled { opacity: 0.6; }

/* iPhone 16 Pro 及移动端全屏纯白抽屉适配 */
@media (max-width: 640px) {
  .ai-assistant-root {
    right: 12px;
    bottom: calc(12px + env(safe-area-inset-bottom));
  }
  .hide-mobile { display: none; }
  .ai-drawer {
    position: fixed;
    inset: 0;
    width: 100vw !important;
    max-width: 100vw !important;
    height: 100dvh !important;
    max-height: 100dvh !important;
    border-radius: 0;
    border: none;
    padding-top: env(safe-area-inset-top);
  }
}
</style>
