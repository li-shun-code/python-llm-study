<template>
  <Teleport to="body">
    <div
      v-if="isOpen"
      class="mmv-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="流程图全屏查看"
      @click.self="closeModal"
    >
      <div class="mmv-modal">
        <div class="mmv-toolbar">
          <div class="mmv-title">🔍 流程图全屏查看（支持拖动与缩放）</div>
          <div class="mmv-controls">
            <button type="button" class="mmv-btn" @click="zoomOut" title="缩小">−</button>
            <button type="button" class="mmv-btn mmv-pct" @click="resetZoom" title="重置缩放">
              {{ Math.round(scale * 100) }}%
            </button>
            <button type="button" class="mmv-btn" @click="zoomIn" title="放大">＋</button>
            <button type="button" class="mmv-btn mmv-close" @click="closeModal" title="关闭">✕ 关闭</button>
          </div>
        </div>
        <div ref="stageRef" class="mmv-stage">
          <div
            class="mmv-canvas"
            :style="{
              width: canvasWidth ? `${Math.round(canvasWidth * scale)}px` : '100%',
            }"
            v-html="activeSvgHtml"
          />
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from "vue";
import { useRouter } from "vuepress/client";

const isOpen = ref(false);
const activeSvgHtml = ref("");
const scale = ref(1);
const canvasWidth = ref(0);
const stageRef = ref<HTMLElement | null>(null);

const router = useRouter();
let observer: MutationObserver | null = null;
let enhanceTimer: number | null = null;

function parseSvgIntrinsicSize(svg: SVGSVGElement): { w: number; h: number } {
  const vb = svg.getAttribute("viewBox");
  if (vb) {
    const parts = vb.trim().split(/[\s,]+/).map(Number);
    if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
      return { w: parts[2], h: parts[3] };
    }
  }
  const rect = svg.getBoundingClientRect();
  return { w: rect.width || 640, h: rect.height || 360 };
}

function openSvgModal(svg: SVGSVGElement) {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const { w } = parseSvgIntrinsicSize(svg);
  clone.removeAttribute("height");
  clone.style.width = "100%";
  clone.style.maxWidth = "none";
  clone.style.height = "auto";
  clone.style.display = "block";

  activeSvgHtml.value = clone.outerHTML;
  const vw = Math.max(window.innerWidth - 36, 300);
  canvasWidth.value = Math.max(w, vw);
  // 移动端打开时自动给到一个清晰可读的初始比例
  scale.value = window.innerWidth <= 768 ? 1.15 : 1;
  isOpen.value = true;
  document.documentElement.style.overflow = "hidden";

  nextTick(() => {
    if (stageRef.value) {
      stageRef.value.scrollLeft = 0;
      stageRef.value.scrollTop = 0;
    }
  });
}

function closeModal() {
  isOpen.value = false;
  document.documentElement.style.overflow = "";
}

function zoomIn() {
  scale.value = Math.min(2.6, +(scale.value + 0.25).toFixed(2));
}

function zoomOut() {
  scale.value = Math.max(0.5, +(scale.value - 0.25).toFixed(2));
}

function resetZoom() {
  scale.value = 1;
}

function enhanceMermaidWrappers() {
  if (typeof document === "undefined") return;
  const isMobile = window.innerWidth <= 768;
  const wrappers = document.querySelectorAll<HTMLElement>(".mermaid-wrapper");

  wrappers.forEach((wrapper) => {
    const svg = wrapper.querySelector<SVGSVGElement>("svg");
    if (!svg) return;

    const { w } = parseSvgIntrinsicSize(svg);
    const boxWidth = Math.max(wrapper.clientWidth - 24, 280);

    // 移动端防止宽流程图被压扁成极小字体：保留清晰可读宽度，支持顺滑横向滑动
    if (isMobile && w > boxWidth * 1.12) {
      const targetW = Math.min(Math.max(Math.round(w * 0.85), boxWidth), 960);
      svg.style.width = `${targetW}px`;
      svg.style.minWidth = `${targetW}px`;
      svg.style.maxWidth = "none";
      svg.style.height = "auto";
      wrapper.dataset.mmvScrollable = "true";
    } else if (!isMobile) {
      svg.style.minWidth = "";
      svg.style.width = "";
      svg.style.maxWidth = "100%";
      wrapper.dataset.mmvScrollable = "false";
    }

    if (wrapper.dataset.mmvBound === "1") return;
    wrapper.dataset.mmvBound = "1";

    // 在流程图顶部挂载轻量工具栏（不破坏原始 Mermaid 节点）
    const bar = document.createElement("div");
    bar.className = "mmv-inline-bar";

    const hint = document.createElement("span");
    hint.className = "mmv-inline-hint";
    hint.textContent = isMobile ? "↔ 左右滑动 · 点击全屏缩放" : "点击流程图可全屏放大";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "mmv-inline-zoom-btn";
    btn.textContent = "🔍 全屏查看";
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const liveSvg = wrapper.querySelector<SVGSVGElement>("svg");
      if (liveSvg) openSvgModal(liveSvg);
    });

    bar.appendChild(hint);
    bar.appendChild(btn);

    const parent = wrapper.parentElement;
    if (parent && !wrapper.previousElementSibling?.classList.contains("mmv-inline-bar")) {
      parent.insertBefore(bar, wrapper);
    }

    svg.style.cursor = "zoom-in";
    svg.addEventListener("click", () => {
      const liveSvg = wrapper.querySelector<SVGSVGElement>("svg");
      if (liveSvg) openSvgModal(liveSvg);
    });
  });
}

function scheduleEnhance() {
  if (enhanceTimer) window.clearTimeout(enhanceTimer);
  enhanceTimer = window.setTimeout(enhanceMermaidWrappers, 160);
}

function onKeyDown(e: KeyboardEvent) {
  if (e.key === "Escape" && isOpen.value) {
    closeModal();
  }
}

onMounted(() => {
  scheduleEnhance();
  observer = new MutationObserver(() => scheduleEnhance());
  observer.observe(document.body, { childList: true, subtree: true });
  window.addEventListener("resize", scheduleEnhance);
  window.addEventListener("keydown", onKeyDown);
  router.afterEach(() => {
    setTimeout(scheduleEnhance, 260);
  });
});

onBeforeUnmount(() => {
  if (observer) observer.disconnect();
  if (enhanceTimer) window.clearTimeout(enhanceTimer);
  window.removeEventListener("resize", scheduleEnhance);
  window.removeEventListener("keydown", onKeyDown);
  document.documentElement.style.overflow = "";
});
</script>

<style scoped>
.mmv-backdrop {
  position: fixed;
  inset: 0;
  z-index: 2000;
  background: rgba(15, 23, 42, 0.72);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: max(12px, env(safe-area-inset-top)) 12px max(12px, env(safe-area-inset-bottom));
  box-sizing: border-box;
}

.mmv-modal {
  width: 100%;
  height: 100%;
  max-width: 1280px;
  max-height: 92dvh;
  background: #ffffff;
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  box-shadow: 0 24px 64px rgba(15, 23, 42, 0.35);
}

.mmv-toolbar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 14px;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  flex-wrap: wrap;
}

.mmv-title {
  font-size: 13px;
  font-weight: 700;
  color: #0f172a;
}

.mmv-controls {
  display: flex;
  align-items: center;
  gap: 6px;
}

.mmv-btn {
  height: 32px;
  min-width: 34px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #1e293b;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.mmv-btn:hover {
  border-color: #2563eb;
  color: #1d4ed8;
}

.mmv-pct {
  min-width: 54px;
  font-variant-numeric: tabular-nums;
}

.mmv-close {
  background: #eff6ff;
  border-color: #bfdbfe;
  color: #1d4ed8;
}

.mmv-stage {
  flex: 1;
  min-height: 0;
  overflow: auto;
  -webkit-overflow-scrolling: touch;
  padding: 18px;
  background: #ffffff;
}

.mmv-canvas {
  margin: 0 auto;
  transition: width 0.15s ease;
}

@media (max-width: 640px) {
  .mmv-backdrop {
    padding: env(safe-area-inset-top) 0 env(safe-area-inset-bottom);
  }
  .mmv-modal {
    max-height: 100dvh;
    border-radius: 0;
  }
  .mmv-title {
    font-size: 12px;
  }
  .mmv-btn {
    height: 30px;
    padding: 0 8px;
    font-size: 12px;
  }
  .mmv-stage {
    padding: 12px;
  }
}
</style>
