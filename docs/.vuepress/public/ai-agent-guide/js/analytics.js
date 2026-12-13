/* 本地静态部署：禁用外部第三方统计 */
const BaiduAnalytics = {
  init() {},
  trackPageView() {},
  trackEvent() {}
};
window.BaiduAnalytics = BaiduAnalytics;
