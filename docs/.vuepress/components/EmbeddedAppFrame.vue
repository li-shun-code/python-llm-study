<template>
  <div class="embed-app-root">
    <iframe
      ref="frameRef"
      :src="iframeSrc"
      :title="title"
      class="embed-app-frame"
      allow="clipboard-read; clipboard-write"
      @load="onFrameLoad"
    ></iframe>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import { withBase } from "vuepress/client";

const props = defineProps<{
  src: string;
  title?: string;
}>();

const frameRef = ref<HTMLIFrameElement | null>(null);
const initialHash = ref<string>(typeof window !== "undefined" ? window.location.hash : "");

const iframeSrc = computed(() => {
  const base = withBase(props.src);
  return initialHash.value ? `${base}${initialHash.value}` : base;
});

function syncParentHashFromFrame() {
  try {
    const win = frameRef.value?.contentWindow;
    if (!win) return;
    const h = win.location.hash || "";
    if (h !== window.location.hash) {
      window.history.replaceState(null, "", h || window.location.pathname + window.location.search);
      window.dispatchEvent(new Event("pwa-route-updated"));
    }
  } catch {
    // 忽略跨域限制
  }
}

function onFrameLoad() {
  try {
    const win = frameRef.value?.contentWindow;
    if (!win) return;
    win.addEventListener("hashchange", syncParentHashFromFrame);
  } catch {
    // 忽略
  }
}

function onParentHashChange() {
  try {
    const win = frameRef.value?.contentWindow;
    if (!win) return;
    const h = window.location.hash || "";
    if (win.location.hash !== h) {
      win.location.hash = h;
    }
  } catch {
    // 忽略
  }
}

onMounted(() => {
  if (typeof window !== "undefined") {
    window.addEventListener("hashchange", onParentHashChange);
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
  }
});

onBeforeUnmount(() => {
  if (typeof window !== "undefined") {
    window.removeEventListener("hashchange", onParentHashChange);
    document.documentElement.style.overflow = "";
    document.body.style.overflow = "";
  }
});
</script>

<style scoped>
.embed-app-root {
  position: fixed;
  inset: 0;
  z-index: 40;
  width: 100%;
  height: 100vh;
  height: 100dvh;
  background: #ffffff;
  overflow: hidden;
}

.embed-app-frame {
  width: 100%;
  height: 100%;
  border: none;
  display: block;
}
</style>
