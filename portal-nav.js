/* =========================================================
   Harvester Ministry · 하위 사역 앱 공통 내비게이션
   portal-nav.js  ·  v20261212a
   ---------------------------------------------------------
   · 28개 하위 앱 어디에서나 화면 하단(좌측)에 작고 반투명한
     알약형 바를 띄웁니다:  ◀ 뒤로 · 로고(메인 포털) · ▶ 앞으로
   · [v20261208a] 목사님 본인 기기 전용으로 전환 — 기본값은 숨김.
     localStorage 'hm_portal_owner' === '1' 인 기기에서만 그립니다.
       a) 포털 루트(index.html)를 한 번 열면 index.html이 플래그 기록
       b) 포털 루트에서 링크로 넘어오면(document.referrer) 플래그 기록
       c) 주소창 ?portal=1 로 켜고, ?portal=0 으로 끄기
   · [v20261212a] 오늘·누적 방문자 수 집계
       - 일반 방문자도 페이지에 들어오면 앱별 방문을 1회 기록합니다.
         (같은 탭에서 새로고침하면 중복 기록하지 않고 조회만 합니다)
       - 'meditation'(개인용 조회 전용 앱)은 기록하지 않습니다.
       - 값은 window.__hmAppVisitStats 에 담고 'hm:visit-stats'
         커스텀 이벤트로 각 앱에 알려 줍니다.
       - 목사님 기기 바에는  👥 오늘 N · 누적 N  배지를 함께 그립니다.
       - RPC가 아직 없거나 실패하면 조용히 '–' 로 표시합니다.
   · Shadow DOM + hm-portal-nav 접두사로 각 앱의 CSS/레이아웃과
     완전히 격리합니다.
   · 인쇄·PDF 출력에서는 보이지 않습니다.
   ========================================================= */
(function () {
  'use strict';

  if (window.__hmPortalNavLoaded) return;

  /* ── 메인 포털 주소: 이 스크립트가 있는 폴더(저장소 루트) ── */
  var scriptEl = document.currentScript || document.querySelector('script[src*="portal-nav.js"]');
  var rootUrl = '../';
  if (scriptEl && scriptEl.src) {
    try { rootUrl = new URL('.', scriptEl.src).href; } catch (e) { /* 기본값 유지 */ }
  }

  /* ── 목사님 기기 전용 표시 (기본값: 숨김) ─────────────────
     성도·외부 방문자가 하위 앱 주소를 직접 열면 바를 그리지 않습니다.
     (방문자 수 집계는 아래에서 모든 방문자에게 그대로 동작합니다.)
     ─────────────────────────────────────────────────────── */
  var OWNER_KEY = 'hm_portal_owner';
  var owner = false;

  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { window.localStorage.removeItem(k); } catch (e) {} }

  /* 포털 루트(이 스크립트가 있는 저장소 루트)에서 넘어왔는지 */
  function fromPortal() {
    var ref = document.referrer || '';
    if (!ref) return false;
    try {
      var r = new URL(ref);
      var p = new URL(rootUrl, window.location.href);
      if (r.origin !== p.origin) return false;
      function norm(path) {
        var s = path.replace(/index\.html?$/i, '');
        if (s.charAt(s.length - 1) !== '/') s += '/';
        return s;
      }
      return norm(r.pathname) === norm(p.pathname);
    } catch (e) {
      return false;
    }
  }

  /* 주소의 ?portal=1 / ?portal=0 */
  var portalParam = null;
  try {
    var sp = new URLSearchParams(window.location.search);
    if (sp.has('portal')) portalParam = sp.get('portal');
  } catch (e) {
    var mt = /[?&]portal=([^&#]*)/.exec(window.location.search);
    if (mt) portalParam = decodeURIComponent(mt[1]);
  }

  if (portalParam === '0') {
    lsDel(OWNER_KEY);
    owner = false;
  } else if (portalParam === '1') {
    lsSet(OWNER_KEY, '1');
    owner = true;
  } else if (lsGet(OWNER_KEY) === '1') {
    owner = true;
  } else if (fromPortal()) {
    lsSet(OWNER_KEY, '1');
    owner = true;
  }

  /* =========================================================
     오늘 · 누적 방문자 수  (일반 방문자 포함 전원)
     ========================================================= */
  var SB_URL = 'https://ucjatlhehtxsynvjvrwb.supabase.co';
  var SB_KEY = 'sb_publishable_Mbq-EqecF3uvYA3XBj8JHw_SpRd4gpD';
  var TZ = 'Asia/Seoul';
  var NO_RECORD = { meditation: 1 };   /* 개인용 조회 전용 앱은 집계 제외 */

  /* 주소에서 앱 ID 추출: /harvestermusicmission/choir-ppt/ → choir-ppt */
  var appId = null;
  try {
    var basePath = new URL(rootUrl, window.location.href).pathname;
    var here = window.location.pathname;
    var baseNorm = basePath.replace(/\/+$/, '');
    var hereNorm = here.replace(/\/+$/, '');
    if (hereNorm !== baseNorm && hereNorm.indexOf(baseNorm + '/') === 0) {
      var rel = hereNorm.slice(baseNorm.length + 1);
      var seg = rel.split('/')[0] || '';
      seg = seg.replace(/index\.html?$/i, '');
      if (/^[a-z0-9][a-z0-9_-]*$/i.test(seg)) appId = seg;
    }
  } catch (e) { appId = null; }

  var stats = {
    appId: appId,
    today_visits: null,
    total_visits: null,
    date: null,
    error: null
  };
  window.__hmAppVisitStats = stats;

  function todayInSeoul() {
    try {
      var parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit'
      }).formatToParts(new Date());
      var p = {};
      parts.forEach(function (x) { p[x.type] = x.value; });
      return p.year + '-' + p.month + '-' + p.day;
    } catch (e) {
      var d = new Date(Date.now() + 9 * 3600 * 1000);
      return d.toISOString().slice(0, 10);
    }
  }

  function rpc(name, params) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? window.setTimeout(function () { ctrl.abort(); }, 12000) : null;
    var opts = {
      method: 'POST',
      headers: {
        'apikey': SB_KEY,
        'Authorization': 'Bearer ' + SB_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(params || {})
    };
    if (ctrl) opts.signal = ctrl.signal;

    return fetch(SB_URL + '/rest/v1/rpc/' + name, opts).then(function (res) {
      if (timer) window.clearTimeout(timer);
      if (!res.ok) throw new Error('rpc ' + name + ' ' + res.status);
      return res.text().then(function (txt) {
        if (!txt) return null;
        try { return JSON.parse(txt); } catch (e) { return null; }
      });
    }, function (e) {
      if (timer) window.clearTimeout(timer);
      throw e;
    });
  }

  var statEls = null;   /* 바를 그린 뒤 채워짐 */

  function fmt(n) {
    try { return Number(n || 0).toLocaleString('ko-KR'); } catch (e) { return String(Number(n || 0)); }
  }

  function paintStats() {
    var t = stats.today_visits == null ? '–' : fmt(stats.today_visits);
    var n = stats.total_visits == null ? '–' : fmt(stats.total_visits);
    if (statEls) {
      statEls.today.textContent = t;
      statEls.total.textContent = n;
    }
    try {
      var detail = {
        appId: stats.appId,
        date: stats.date,
        today_visits: stats.today_visits,
        total_visits: stats.total_visits
      };
      window.dispatchEvent(new CustomEvent('hm:visit-stats', { detail: detail }));
      document.dispatchEvent(new CustomEvent('hm:visit-stats', { detail: detail }));
    } catch (e) { /* 이벤트를 지원하지 않는 환경은 window.__hmAppVisitStats 사용 */ }
  }

  function applyStats(d) {
    if (Array.isArray(d)) d = d[0];
    if (!d || typeof d !== 'object') return false;
    if (d.today_visits == null && d.total_visits == null) return false;
    stats.today_visits = Number(d.today_visits || 0);
    stats.total_visits = Number(d.total_visits || 0);
    stats.error = null;
    paintStats();
    return true;
  }

  function failStats() {
    stats.today_visits = null;
    stats.total_visits = null;
    stats.error = 'unavailable';
    paintStats();
  }

  if (appId) {
    stats.date = todayInSeoul();
    var seenKey = 'hm_visited_' + appId + '_' + stats.date;
    var seen = false;
    try { seen = window.sessionStorage.getItem(seenKey) === '1'; } catch (e) { seen = false; }

    var record = !seen && !NO_RECORD[appId];
    var callName = record ? 'record_app_visit' : 'get_app_stats';

    rpc(callName, { p_app_id: appId, p_date: stats.date })
      .then(function (d) {
        if (applyStats(d)) {
          if (record) { try { window.sessionStorage.setItem(seenKey, '1'); } catch (e) {} }
          return;
        }
        /* 기록이 막 끝났거나 응답이 비어 있으면 조회로 한 번 더 */
        return rpc('get_app_stats', { p_app_id: appId, p_date: stats.date })
          .then(function (d2) {
            if (applyStats(d2)) { try { window.sessionStorage.setItem(seenKey, '1'); } catch (e) {} }
            else failStats();
          });
      })
      .catch(function () {
        /* RPC가 아직 없거나 실패 — 조회로 한 번만 더 시도하고, 그래도 안 되면 '–' */
        rpc('get_app_stats', { p_app_id: appId, p_date: stats.date })
          .then(function (d) { if (!applyStats(d)) failStats(); })
          .catch(function () { failStats(); });
      });
  }

  /* 목사님 기기가 아니면 바는 그리지 않고 끝냄 (집계는 위에서 이미 진행) */
  if (!owner) {
    window.__hmPortalNavLoaded = true;
    return;
  }

  /* ── 아이콘 ───────────────────────────────────────────── */
  var ICON_BACK =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 5.5 8 12l6.5 6.5"/></svg>';
  var ICON_FWD =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 5.5 16 12l-6.5 6.5"/></svg>';
  var ICON_HOME =
    '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M16 7.4v4.6M14 9.7h4"/>' +
    '<path d="M7.8 24.6v-8.1L16 10.6l8.2 5.9v8.1"/>' +
    '<path d="M12.4 24.6v-3.4a3.6 3.6 0 0 1 7.2 0v3.4"/>' +
    '</svg>';
  var ICON_FOLD =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9.5 12 15.5l6-6"/></svg>';

  /* ── 스타일 (Shadow DOM 안에서만 적용) ────────────────── */
  var CSS = [
    ':host{',
    '  all:initial;',
    '  position:fixed;',
    '  left:calc(10px + env(safe-area-inset-left,0px));',
    '  bottom:calc(var(--hm-offset,10px) + env(safe-area-inset-bottom,0px));',
    /* 잠금화면·모달 위에서도 항상 눌리도록 가장 위에 (각 앱 최고 z-index 10000) */
    '  z-index:100000;',
    '  display:block;',
    '  font-family:-apple-system,BlinkMacSystemFont,"Pretendard","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;',
    '  -webkit-text-size-adjust:100%;',
    '  -webkit-tap-highlight-color:transparent;',
    '}',
    '.bar{',
    '  display:flex;align-items:center;gap:2px;',
    '  padding:3px;border-radius:999px;',
    '  background:rgba(15,23,42,.82);',
    '  border:1px solid rgba(255,255,255,.22);',
    '  box-shadow:0 10px 24px -14px rgba(15,23,42,.85),inset 0 1px 0 rgba(255,255,255,.14);',
    '  -webkit-backdrop-filter:saturate(180%) blur(12px);',
    '  backdrop-filter:saturate(180%) blur(12px);',
    '  opacity:.9;',
    '  transition:opacity .18s ease;',
    '  max-width:calc(100vw - 20px);',
    '}',
    '.bar:hover,.bar:focus-within{opacity:1;}',
    '.btn{',
    '  -webkit-appearance:none;appearance:none;',
    '  display:inline-flex;align-items:center;justify-content:center;gap:5px;',
    '  height:34px;min-width:34px;padding:0 7px;margin:0;',
    '  border:0;border-radius:999px;',
    '  background:transparent;color:#F8FAFC;',
    '  font-family:inherit;font-size:12.5px;font-weight:700;line-height:1;letter-spacing:-.01em;',
    '  text-decoration:none;cursor:pointer;touch-action:manipulation;',
    '  transition:background .15s ease,transform .12s ease;',
    '}',
    '.btn:hover{background:rgba(255,255,255,.16);}',
    '.btn:active{transform:scale(.94);}',
    '.btn:focus-visible{outline:2px solid #C9A227;outline-offset:2px;}',
    '.btn svg{display:block;width:17px;height:17px;flex:0 0 auto;}',
    '.btn.home{padding:0 11px 0 8px;background:rgba(255,255,255,.11);}',
    '.btn.home svg{width:19px;height:19px;color:#F4D97B;}',
    '.btn.home:hover{background:rgba(255,255,255,.22);}',
    '.sep{width:1px;height:16px;flex:0 0 auto;background:rgba(255,255,255,.18);margin:0 1px;}',
    '.stat{',
    '  display:inline-flex;align-items:center;gap:4px;',
    '  height:34px;padding:0 8px;margin:0;',
    '  font-size:10.8px;font-weight:600;line-height:1;letter-spacing:-.01em;',
    '  color:#CBD5E1;white-space:nowrap;',
    '}',
    '.stat .ico{font-size:11.5px;line-height:1;opacity:.92;}',
    '.stat b{color:#F8FAFC;font-weight:800;font-variant-numeric:tabular-nums;}',
    '.stat .dot{opacity:.45;margin:0 -1px;}',
    '.fold{min-width:26px;padding:0 4px;color:#CBD5E1;}',
    '.fold svg{width:14px;height:14px;}',
    '.bar.is-min .btn.back,.bar.is-min .btn.fwd,.bar.is-min .lbl,.bar.is-min .sep,.bar.is-min .stat{display:none;}',
    '.bar.is-min .btn.home{width:36px;padding:0;}',
    '.bar.is-min .fold svg{transform:rotate(180deg);}',
    '@media print{:host{display:none !important;}}',
    '@media (prefers-reduced-motion:reduce){.bar,.btn{transition:none;}}'
  ].join('\n');

  /* ── 마크업 ───────────────────────────────────────────── */
  var host = document.createElement('div');
  host.className = 'hm-portal-nav';
  host.setAttribute('data-hm-portal-nav', '20261212a');

  var shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML =
    '<style>' + CSS + '</style>' +
    '<div class="bar" role="navigation" aria-label="포털 이동">' +
      '<button type="button" class="btn back" title="뒤로" aria-label="뒤로 가기">' + ICON_BACK + '</button>' +
      '<a class="btn home" href="' + rootUrl + '" title="사역 통합 포털 메인" aria-label="사역 통합 포털 메인으로">' +
        ICON_HOME + '<span class="lbl">메인</span>' +
      '</a>' +
      '<button type="button" class="btn fwd" title="앞으로" aria-label="앞으로 가기">' + ICON_FWD + '</button>' +
      '<span class="stat" role="status" aria-live="polite" title="이 앱의 오늘 · 누적 방문자 수">' +
        '<span class="ico" aria-hidden="true">👥</span>' +
        '<span>오늘 <b class="st-today">–</b></span>' +
        '<span class="dot" aria-hidden="true">·</span>' +
        '<span>누적 <b class="st-total">–</b></span>' +
      '</span>' +
      '<span class="sep" aria-hidden="true"></span>' +
      '<button type="button" class="btn fold" title="내비게이션 접기" aria-label="내비게이션 접기" aria-expanded="true">' + ICON_FOLD + '</button>' +
    '</div>';

  var bar = shadow.querySelector('.bar');
  var backBtn = shadow.querySelector('.back');
  var fwdBtn = shadow.querySelector('.fwd');
  var foldBtn = shadow.querySelector('.fold');

  statEls = {
    today: shadow.querySelector('.st-today'),
    total: shadow.querySelector('.st-total')
  };
  paintStats();   /* 이미 받아 둔 값이 있으면 바로 반영 */

  /* ── 접기/펼치기 (기기별 기억) ────────────────────────── */
  var KEY = 'hm-portal-nav-min';
  function setMin(min, save) {
    bar.classList.toggle('is-min', min);
    foldBtn.setAttribute('aria-expanded', String(!min));
    foldBtn.setAttribute('aria-label', min ? '내비게이션 펼치기' : '내비게이션 접기');
    foldBtn.setAttribute('title', min ? '펼치기' : '접기');
    if (save) { try { localStorage.setItem(KEY, min ? '1' : '0'); } catch (e) {} }
  }
  try { if (localStorage.getItem(KEY) === '1') setMin(true, false); } catch (e) {}

  foldBtn.addEventListener('click', function () {
    setMin(!bar.classList.contains('is-min'), true);
  });

  /* ── 뒤로 / 앞으로 ────────────────────────────────────── */
  backBtn.addEventListener('click', function () { window.history.back(); });
  fwdBtn.addEventListener('click', function () { window.history.forward(); });

  document.body.appendChild(host);

  /* ── 앱 하단 고정 탭바를 가리지 않도록 높이를 비켜 놓기 ── */
  var SELECTOR = '.tabs,.tabbar,.tab-bar,.bottom-bar,.bottom-nav,.bottomnav,.dock,.toolbar,nav,footer';
  function placeAboveBottomBars() {
    var vh = window.innerHeight || document.documentElement.clientHeight;
    var vw = window.innerWidth || document.documentElement.clientWidth;
    var top = vh;
    var nodes = document.body.querySelectorAll(SELECTOR);
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el === host) continue;
      var cs = window.getComputedStyle(el);
      if (cs.position !== 'fixed') continue;
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      if (parseFloat(cs.opacity || '1') < 0.1) continue;
      var r = el.getBoundingClientRect();
      if (r.height < 28 || r.height > 140) continue;
      if (r.width < vw * 0.6) continue;
      if (r.bottom < vh - 2) continue;
      if (r.top < top) top = r.top;
    }
    var offset = vh - top + 8;
    if (!isFinite(offset) || offset < 10) offset = 10;
    if (offset > 120) offset = 120;
    host.style.setProperty('--hm-offset', Math.round(offset) + 'px');
  }

  var raf = 0;
  function schedule() {
    if (raf) return;
    raf = window.requestAnimationFrame(function () {
      raf = 0;
      try { placeAboveBottomBars(); } catch (e) {}
    });
  }

  /* 하단 바가 나중에 생기거나 높이가 바뀌면(잠금 해제 등) 다시 비켜 놓음 */
  var ro = ('ResizeObserver' in window) ? new ResizeObserver(schedule) : null;
  var watched = [];
  function watchBottomBars() {
    if (!ro) return;
    var nodes = document.body.querySelectorAll(SELECTOR);
    for (var i = 0; i < nodes.length; i++) {
      if (watched.indexOf(nodes[i]) !== -1) continue;
      watched.push(nodes[i]);
      ro.observe(nodes[i]);
    }
  }

  schedule();
  watchBottomBars();
  window.addEventListener('load', function () { watchBottomBars(); schedule(); });
  window.setTimeout(function () { watchBottomBars(); schedule(); }, 600);
  window.setTimeout(function () { watchBottomBars(); schedule(); }, 1800);
  window.addEventListener('resize', schedule);
  window.addEventListener('orientationchange', schedule);

  /* 앱이 나중에 DOM을 다시 그리며 하단 바를 만들 때도 따라감 */
  if ('MutationObserver' in window) {
    var moTimer = 0;
    var mo = new MutationObserver(function () {
      if (moTimer) return;
      moTimer = window.setTimeout(function () {
        moTimer = 0;
        watchBottomBars();
        schedule();
      }, 250);
    });
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style', 'hidden'] });
  }

  /* ── 인쇄·PDF에서는 확실히 숨김 ───────────────────────── */
  function hideForPrint() { host.style.display = 'none'; }
  function showAfterPrint() { host.style.display = ''; }
  window.addEventListener('beforeprint', hideForPrint);
  window.addEventListener('afterprint', showAfterPrint);

  window.__hmPortalNavLoaded = true;
})();
