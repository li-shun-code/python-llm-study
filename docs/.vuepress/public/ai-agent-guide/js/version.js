/**
 * 版本检测（静态子路径安全版，不清理站点其他 localStorage 键）
 */
(function() {
  const VERSION_KEY = 'ai-agent-guide-version';
  async function checkVersion() {
    try {
      const response = await fetch('version.json?t=' + Date.now());
      if (!response.ok) return;
      const data = await response.json();
      if (data && data.version) {
        localStorage.setItem(VERSION_KEY, data.version);
      }
    } catch (e) {
      // 忽略
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', checkVersion);
  } else {
    checkVersion();
  }
})();
