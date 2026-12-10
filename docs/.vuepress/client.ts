import { defineClientConfig } from "vuepress/client";
import AnimDiagram from "./components/AnimDiagram.vue";
import StudyProgress from "./components/StudyProgress.vue";
import StageQuiz from "./components/StageQuiz.vue";
import TutorialAIAssistant from "./components/TutorialAIAssistant.vue";
import ToyAgentLab from "./components/ToyAgentLab.vue";
import RoadmapMap from "./components/RoadmapMap.vue";
import SmartCSDemo from "./components/SmartCSDemo.vue";
import PythonRunner from "./components/PythonRunner.vue";
import ToyAgentStudio from "./components/ToyAgentStudio.vue";
import MermaidMobileViewer from "./components/MermaidMobileViewer.vue";

const LAST_ROUTE_KEY = "py_llm_study_last_route_v1";
const PWA_BOOT_KEY = "py_llm_study_pwa_booted_v1";

interface SavedRouteState {
  fullPath: string;
  scrollY: number;
  ts: number;
}

export default defineClientConfig({
  enhance({ app, router }) {
    app.component("AnimDiagram", AnimDiagram);
    app.component("StudyProgress", StudyProgress);
    app.component("StageQuiz", StageQuiz);
    app.component("ToyAgentLab", ToyAgentLab);
    app.component("RoadmapMap", RoadmapMap);
    app.component("SmartCSDemo", SmartCSDemo);
    app.component("PythonRunner", PythonRunner);
    app.component("ToyAgentStudio", ToyAgentStudio);

    if (typeof window === "undefined") return;

    const getCurrentFullPath = (fallbackPath?: string): string => {
      const basePath = fallbackPath || router.currentRoute.value.fullPath || "/";
      const liveHash = window.location.hash || "";
      if (liveHash && !basePath.includes("#")) {
        return `${basePath}${liveHash}`;
      }
      if (liveHash && basePath.includes("#")) {
        return `${basePath.split("#")[0]}${liveHash}`;
      }
      return basePath;
    };

    const saveCurrentRoute = (explicitPath?: string) => {
      try {
        const fullPath = getCurrentFullPath(explicitPath);
        if (!fullPath.startsWith("/")) return;
        const payload: SavedRouteState = {
          fullPath,
          scrollY: Math.max(0, Math.round(window.scrollY || 0)),
          ts: Date.now(),
        };
        localStorage.setItem(LAST_ROUTE_KEY, JSON.stringify(payload));
      } catch {
        // 忽略隐私模式或存储受限错误
      }
    };

    let restoredDone = false;

    router.isReady().then(async () => {
      const isStandalone =
        Boolean(window.matchMedia?.("(display-mode: standalone)")?.matches) ||
        (window.navigator as any).standalone === true;

      const isColdLaunch = isStandalone && !sessionStorage.getItem(PWA_BOOT_KEY);
      if (isStandalone) {
        sessionStorage.setItem(PWA_BOOT_KEY, "1");
      }

      if (isColdLaunch) {
        try {
          const raw = localStorage.getItem(LAST_ROUTE_KEY);
          if (raw) {
            const saved = JSON.parse(raw) as SavedRouteState;
            const currentFull = getCurrentFullPath();
            if (
              saved?.fullPath &&
              saved.fullPath.startsWith("/") &&
              saved.fullPath !== currentFull
            ) {
              const resolved = router.resolve(saved.fullPath);
              if (resolved.matched.length > 0) {
                await router.replace(saved.fullPath);
                if (typeof saved.scrollY === "number" && saved.scrollY > 0) {
                  setTimeout(() => {
                    window.scrollTo({ top: saved.scrollY, behavior: "auto" });
                  }, 120);
                }
              }
            }
          }
        } catch {
          // 忽略损坏缓存
        }
      }

      restoredDone = true;
      saveCurrentRoute();
    });

    router.afterEach((to) => {
      if (!restoredDone) return;
      saveCurrentRoute(to.fullPath);
    });

    window.addEventListener("hashchange", () => {
      if (restoredDone) saveCurrentRoute();
    });
    window.addEventListener("pwa-route-updated", () => {
      if (restoredDone) saveCurrentRoute();
    });
    window.addEventListener("pagehide", () => {
      if (restoredDone) saveCurrentRoute();
    });
    document.addEventListener("visibilitychange", () => {
      if (restoredDone && document.visibilityState === "hidden") {
        saveCurrentRoute();
      }
    });
  },
  rootComponents: [TutorialAIAssistant, MermaidMobileViewer],
});
