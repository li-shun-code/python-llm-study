<template>
  <div class="anim-card">
    <div class="anim-card-header">
      <div class="anim-card-title-wrap">
        <span class="anim-dot"></span>
        <span class="anim-badge">交互动画图解</span>
        <strong class="anim-card-title">{{ title }}</strong>
      </div>
      <div class="anim-card-actions">
        <button type="button" class="anim-btn" @click="reloadFrame" title="重新加载动画">
          ↻ 重置
        </button>
        <a :href="iframeSrc" target="_blank" rel="noopener noreferrer" class="anim-btn">
          ↗ 全屏打开
        </a>
      </div>
    </div>
    <div class="anim-frame-wrap">
      <iframe
        ref="iframeRef"
        :key="frameKey"
        :src="iframeSrc"
        :style="{ height: currentHeight + 'px' }"
        class="anim-iframe"
        frameborder="0"
        scrolling="auto"
        :title="title"
        @load="syncHeight"
      />
    </div>
    <p v-if="caption" class="anim-caption">{{ caption }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { withBase } from "vuepress/client";

const props = withDefaults(
  defineProps<{
    file: string;
    title: string;
    height?: number | string;
    caption?: string;
  }>(),
  {
    height: 480,
    caption: "",
  }
);

const frameKey = ref(0);
const iframeRef = ref<HTMLIFrameElement | null>(null);
const initialHeight = computed(() =>
  typeof props.height === "number" ? props.height : parseInt(String(props.height), 10) || 480
);
const currentHeight = ref(initialHeight.value);

const iframeSrc = computed(() => {
  const cleanFile = props.file.replace(/^\/+/, "");
  return withBase(`/animations/${cleanFile}`);
});

function clampHeight(raw: number): number {
  return Math.min(Math.max(Math.ceil(raw), 260), 1800);
}

const syncHeight = () => {
  const el = iframeRef.value;
  if (!el) return;
  try {
    const doc = el.contentDocument || el.contentWindow?.document;
    // 严格测量真实内容容器（.wrap 或首元素），绝不使用 body.scrollHeight 避免无限增高死循环
    const contentEl =
      (doc?.querySelector(".wrap") as HTMLElement | null) ||
      (doc?.body?.firstElementChild as HTMLElement | null);
    if (contentEl) {
      const h = clampHeight(contentEl.getBoundingClientRect().height + 36);
      if (Math.abs(h - currentHeight.value) > 8) {
        currentHeight.value = h;
      }
    }
  } catch {
    // 降级保留默认高度
  }
};

const onMessage = (event: MessageEvent) => {
  if (!iframeRef.value || event.source !== iframeRef.value.contentWindow) return;
  if (event.data && event.data.type === "anim-resize" && typeof event.data.height === "number") {
    // 仅接受基于内容容器测量的高度，不再额外 +8 防止死循环
    const h = clampHeight(event.data.height);
    if (Math.abs(h - currentHeight.value) > 8) {
      currentHeight.value = h;
    }
  }
};

onMounted(() => {
  window.addEventListener("message", onMessage);
});

onBeforeUnmount(() => {
  window.removeEventListener("message", onMessage);
});

const reloadFrame = () => {
  frameKey.value += 1;
};
</script>

<style scoped>
.anim-card {
  margin: 1.5rem 0;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  overflow: hidden;
  background: #ffffff;
  box-shadow: 0 4px 18px rgba(15, 23, 42, 0.04);
}

.anim-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  background: #f8fafc;
  border-bottom: 1px solid #e2e8f0;
  flex-wrap: wrap;
}

.anim-card-title-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.92rem;
}

.anim-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #10b981;
}

.anim-badge {
  font-size: 0.72rem;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 999px;
  background: #eff6ff;
  color: #1d4ed8;
}

.anim-card-title { color: #0f172a; }

.anim-card-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.anim-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border-radius: 6px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #334155;
  font-size: 0.78rem;
  text-decoration: none !important;
  cursor: pointer;
}

.anim-frame-wrap {
  width: 100%;
  background: #ffffff;
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

.anim-iframe {
  display: block;
  width: 100%;
  border: none;
  background: #ffffff;
}

.anim-caption {
  margin: 0;
  padding: 8px 14px;
  font-size: 0.82rem;
  color: #475569;
  background: #f8fafc;
  border-top: 1px solid #e2e8f0;
}

@media (max-width: 640px) {
  .anim-card-header {
    padding: 8px 10px;
    gap: 8px;
  }

  .anim-card-title-wrap {
    font-size: 0.84rem;
    flex: 1;
    min-width: 0;
  }

  .anim-badge {
    display: none;
  }

  .anim-btn {
    padding: 4px 8px;
    font-size: 0.74rem;
  }
}
</style>
