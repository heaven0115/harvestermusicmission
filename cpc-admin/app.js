/* app.js — 시작 */
(function () {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => window.CPC.boot());
  } else {
    window.CPC.boot();
  }
  // 서비스워커 없이도 홈 화면 앱으로 동작. 화면 회전·키보드 대응
  window.addEventListener('orientationchange', () => setTimeout(() => window.CPC.fitPreview(), 250));
})();
