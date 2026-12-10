/**
 * 全站个人数据与配置导入/导出工具（纯前端，零服务器中转）
 * 自动覆盖所有 py_llm_study_* 键：学习进度、实验室通关、独立模型配置、主题偏好、智能客服数据等
 */

export interface SiteBackupPayload {
  app: "python-llm-study";
  version: number;
  exportedAt: string;
  includeApiKeys: boolean;
  data: Record<string, string>;
}

const KEY_PREFIX = "py_llm_study_";

function stripApiKeyIfNeeded(key: string, rawVal: string, includeApiKeys: boolean): string {
  if (includeApiKeys) return rawVal;
  if (key.includes("_cfg_")) {
    try {
      const obj = JSON.parse(rawVal);
      if (obj && typeof obj === "object" && "apiKey" in obj) {
        return JSON.stringify({ ...obj, apiKey: "" });
      }
    } catch {
      // 忽略
    }
  }
  return rawVal;
}

export function collectSiteBackup(includeApiKeys = true): SiteBackupPayload {
  const data: Record<string, string> = {};
  if (typeof window !== "undefined") {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.startsWith(KEY_PREFIX)) continue;
      const v = localStorage.getItem(k);
      if (v !== null) {
        data[k] = stripApiKeyIfNeeded(k, v, includeApiKeys);
      }
    }
  }
  return {
    app: "python-llm-study",
    version: 1,
    exportedAt: new Date().toISOString(),
    includeApiKeys,
    data,
  };
}

export function downloadSiteBackup(includeApiKeys = true): { count: number; filename: string } {
  const payload = collectSiteBackup(includeApiKeys);
  const count = Object.keys(payload.data).length;
  const dateStr = new Date().toISOString().slice(0, 10);
  const filename = `python-llm-study-backup-${dateStr}${includeApiKeys ? "" : "-nokey"}.json`;

  if (typeof window !== "undefined") {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
  return { count, filename };
}

export function importSiteBackupText(jsonText: string): { ok: boolean; count: number; message: string } {
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || parsed.app !== "python-llm-study" || !parsed.data || typeof parsed.data !== "object") {
      return { ok: false, count: 0, message: "文件格式不正确，请选择本网站导出的 JSON 备份文件。" };
    }

    let restored = 0;
    if (typeof window !== "undefined") {
      for (const [k, v] of Object.entries(parsed.data)) {
        if (!k.startsWith(KEY_PREFIX) || typeof v !== "string") continue;
        localStorage.setItem(k, v);
        restored++;
      }
      window.dispatchEvent(new Event("study-progress-updated"));
      window.dispatchEvent(new Event("site-config-imported"));
    }

    if (restored === 0) {
      return { ok: false, count: 0, message: "备份文件中没有找到有效的个人配置数据。" };
    }
    return {
      ok: true,
      count: restored,
      message: `已成功导入 ${restored} 项个人配置与学习数据！`,
    };
  } catch (err: any) {
    return { ok: false, count: 0, message: `JSON 解析失败：${err?.message || String(err)}` };
  }
}
