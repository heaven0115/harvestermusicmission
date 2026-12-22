/* 사역보고서 웹앱
   - 원본 워드 양식(template.docx)의 XML을 그대로 열어 값만 치환해 .docx를 만듭니다.
   - 화면 미리보기/인쇄도 같은 표 구조·글꼴·여백을 사용합니다. */
(function () {
  'use strict';

  /* 화면에서 생기는 자바스크립트 오류를 모아 두어 점검할 수 있게 합니다. */
  try {
    window.__reportErrors = [];
    window.addEventListener('error', function (e) {
      window.__reportErrors.push(String((e && e.message) || e));
    });
    window.addEventListener('unhandledrejection', function (e) {
      var r = e && e.reason;
      window.__reportErrors.push('rejection: ' + String((r && r.message) || r));
    });
  } catch (e) { /* 무시 */ }

  var LS_KEY = 'ministry-report-v1';
  var DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  var W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  var TITLE = '유효석 목사 주간 사역 및 심방 보고서';
  var SEC1 = '사역 내용';
  var SEC2 = '주간 심방 내용 (담임목사님이 알아야 할 내용 및 심방 필요)';
  var SEC3 = '비고 (메모 및 사진)';
  var SEC3_HEAD = '비고·사진';   // 표 오른쪽 4번째 열 머리글
  var DEFAULT_VISITS = ['찬양대', '결석자전화심방', '수요새벽예배', '토요새벽예배', '주일사역'];   // 2026-12-22 사용자 요청 기본 세팅
  var TOTAL_ROWS = 36;          // 원본 워드 폼의 전체 행 수
  var ROWS_BEFORE_VISITS = 10;  // 스페이서 + 제목 + 섹션1 + 6일 + 섹션2

  /* 사진: 넣을 때 캔버스로 줄여 저장합니다(아이폰 원본은 수 MB라 localStorage에 그대로 못 들어갑니다). */
  var PHOTO_MAX_W = 1200;            // 가로 최대 px
  var PHOTO_MAX_H = 1600;            // 세로 최대 px
  var PHOTO_TARGET_BYTES = 150 * 1024;  // 사진 한 장 목표 용량
  /* 품질을 먼저 낮추고, 그래도 크면 해상도를 조금씩 줄입니다. */
  var PHOTO_LADDER = [[1, 0.82], [1, 0.7], [1, 0.6], [0.85, 0.55], [0.72, 0.5]];

  /* ------------------------------------------------------------------ *
   *  날짜 도우미
   * ------------------------------------------------------------------ */
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function parseISO(s) {
    var a = String(s).split('-').map(Number);
    return new Date(a[0], (a[1] || 1) - 1, a[2] || 1);
  }
  function addDays(s, n) { var d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); }
  function wdName(s) { return WD[parseISO(s).getDay()]; }
  function md(s) { var d = parseISO(s); return (d.getMonth() + 1) + '/' + d.getDate(); }
  function fmtSubmit(s) {
    var d = parseISO(s);
    return pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()) + '.' + String(d.getFullYear()).slice(2);
  }
  function koreanRange(a, b) {
    var da = parseISO(a), db = parseISO(b);
    var head = da.getFullYear() + '년 ' + (da.getMonth() + 1) + '월 ' + da.getDate() + '일';
    if (da.getMonth() === db.getMonth() && da.getFullYear() === db.getFullYear()) {
      return head + ' ~ ' + db.getDate() + '일';
    }
    return head + ' ~ ' + (db.getMonth() + 1) + '월 ' + db.getDate() + '일';
  }
  function todayISO() { var n = new Date(); return iso(new Date(n.getFullYear(), n.getMonth(), n.getDate())); }
  /* 화요일에 보고하면 지난주 화~주일: 가장 최근 화요일(오늘이 화요일이면 지난 화요일) */
  function thisWeekStart() {
    var n = new Date();
    var t = new Date(n.getFullYear(), n.getMonth(), n.getDate());
    var back = (t.getDay() - 2 + 7) % 7;
    if (back === 0) { back = 7; }
    t.setDate(t.getDate() - back);
    return iso(t);
  }

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function escAttr(s) {
    return escHtml(s).replace(/"/g, '&quot;');
  }
  function textLines(t) {
    var s = String(t == null ? '' : t).replace(/\r\n?/g, '\n');
    if (!s) { return ['']; }
    return s.split('\n');
  }
  function qs(sel) { return document.querySelector(sel); }

  /* ------------------------------------------------------------------ *
   *  상태 저장
   * ------------------------------------------------------------------ */
  var state = { v: 1, current: null, settings: { to: '', cc: '' }, weeks: {} };

  function blankWeek(start) {
    var days = [];
    for (var i = 0; i < 6; i++) { days.push({ date: addDays(start, i), text: '' }); }
    var sun = days[5].date;
    var today = todayISO();
    var submit = sun;
    if (today > sun && today <= addDays(sun, 2)) { submit = today; }
    var visits = DEFAULT_VISITS.map(function (n) { return { name: n, text: '' }; });
    return { start: start, submit: submit, days: days, visits: visits, note: { memo: '', photos: [] } };
  }

  function currentWeek() {
    if (!state.weeks[state.current]) { state.weeks[state.current] = blankWeek(state.current); }
    return state.weeks[state.current];
  }

  function normalizeWeek(k) {
    var w = state.weeks[k];
    if (!w || typeof w !== 'object') { state.weeks[k] = blankWeek(k); return; }
    normalizeWeekObj(k, w);
  }
  /* 주간 객체 하나를 표준 모양으로 맞춥니다(클라우드에서 받은 사본에도 씁니다). */
  function normalizeWeekObj(k, w) {
    if (!w || typeof w !== 'object') { return; }
    if (!Array.isArray(w.days) || w.days.length !== 6) {
      var days = [];
      for (var i = 0; i < 6; i++) { days.push({ date: addDays(k, i), text: '' }); }
      if (Array.isArray(w.days)) {
        w.days.slice(0, 6).forEach(function (d, j) {
          if (d && d.date) { days[j] = { date: d.date, text: String(d.text || '') }; }
        });
      }
      w.days = days;
    }
    w.days.forEach(function (d) { if (!d || !d.date) { d.date = k; } d.text = String(d.text == null ? '' : d.text); });
    if (!w.submit) { w.submit = w.days[5].date; }
    if (!Array.isArray(w.visits)) {
      w.visits = DEFAULT_VISITS.map(function (n) { return { name: n, text: '' }; });
    }
    w.visits = w.visits.map(function (v) {
      return { name: String((v && v.name) || ''), text: String((v && v.text) || '') };
    });
    /* 이미 저장해 둔 주간의 심방 항목은 그대로 둡니다.
       심방 행이 하나도 없거나 전부 비어 있는 주간에만 새 기본 항목 5개를 채웁니다. */
    if (!w.visits.length || w.visits.every(function (v) { return !v.name.trim() && !v.text.trim(); })) {
      w.visits = DEFAULT_VISITS.map(function (n) { return { name: n, text: '' }; });
    }
    if (!w.note || typeof w.note !== 'object') { w.note = { memo: '', photos: [] }; }
    w.note.memo = String(w.note.memo == null ? '' : w.note.memo);
    if (!Array.isArray(w.note.photos)) { w.note.photos = []; }
    w.note.photos = w.note.photos.filter(function (p) {
      return p && typeof p.data === 'string' && p.data.indexOf('data:image/') === 0;
    }).map(function (p, i) {
      return {
        id: String(p.id || ('p' + i + '_' + Date.now())),
        data: p.data,
        caption: String(p.caption == null ? '' : p.caption),
        w: Number(p.w) || 0,
        h: Number(p.h) || 0
      };
    });
    w.start = w.start || k;
  }

  var saveTimer = null;
  function save() {
    if (saveTimer) { clearTimeout(saveTimer); }
    saveTimer = setTimeout(function () { flushSave(); }, 200);
  }
  function flushSave() {
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }
    var ok = writeLocal();
    if (ok) { cloudScan(); }
    return ok;
  }
  function writeLocal() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(state));
      setStatus('자동 저장됨', true);
      return true;
    } catch (e) {
      var full = !!(e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22 || e.code === 1014));
      setStatus(full ? '저장 공간 부족 — 사진을 줄여 주세요' : '저장 실패 — 저장 공간을 확인해 주세요', false);
      return false;
    }
  }
  function setStatus(text, ok) {
    var el = qs('#saveState');
    if (!el) { return; }
    el.textContent = text;
    el.className = 'sub' + (ok ? ' on' : '');
  }

  function load() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (raw) {
        var p = JSON.parse(raw);
        if (p && typeof p === 'object') {
          state.settings = (p.settings && typeof p.settings === 'object') ? p.settings : { to: '', cc: '' };
          state.weeks = (p.weeks && typeof p.weeks === 'object') ? p.weeks : {};
          state.current = p.current || null;
        }
      }
    } catch (e) {
      setStatus('저장된 자료를 읽지 못했습니다', false);
    }
    if (!state.current || !state.weeks[state.current]) { state.current = thisWeekStart(); }
    Object.keys(state.weeks).forEach(normalizeWeek);
    currentWeek();
    flushSave();
  }

  /* ------------------------------------------------------------------ *
   *  ☁ Supabase 클라우드 동기화 + 관리자 잠금 (2026-12-22)
   *  - 데이터는 Supabase RPC(security definer)로만 오갑니다.
   *      mr_list_weeks(p_pin) / mr_upsert_week(p_pin, p_week_start, p_payload)
   *    서버가 bcrypt 해시로 비밀번호를 확인하므로 공개 소스에는 비밀번호가 없습니다.
   *  - 비밀번호는 이 기기 브라우저 저장소(mr_admin_pin_v1)에만 둡니다.
   *  - Supabase SQL 설정 전이거나 오프라인이어도 이 기기 저장(localStorage)으로 그대로 동작합니다.
   * ------------------------------------------------------------------ */
  var SB_URL = 'https://ucjatlhehtxsynvjvrwb.supabase.co';
  var SB_KEY = 'sb_publishable_Mbq-EqecF3uvYA3XBj8JHw_SpRd4gpD';
  var LS_PIN = 'mr_admin_pin_v1';
  var LS_SYNC = 'mr_sync_meta_v1';

  var cloud = {
    mode: 'locked',        // locked(잠김) | cloud(클라우드 연결) | pending(준비 대기·기기 저장)
    pin: '',
    busy: false,
    rerun: false,
    pushTimer: null,
    lastOk: true,
    lastSyncAt: 0,
    lastRetryAt: 0,
    repullNeeded: false,
    dirty: {},             // week_start -> true (아직 클라우드에 못 올린 이 기기 변경)
    meta: { synced: {}, ts: {}, hashes: {} }   // synced: 마지막으로 맞춘 해시 · ts: 이 기기 마지막 수정 시각 · hashes: 저장된 해시
  };

  function loadSyncMeta() {
    try {
      var m = JSON.parse(localStorage.getItem(LS_SYNC) || 'null');
      if (m && typeof m === 'object') {
        cloud.meta.synced = (m.synced && typeof m.synced === 'object') ? m.synced : {};
        cloud.meta.ts = (m.ts && typeof m.ts === 'object') ? m.ts : {};
        cloud.meta.hashes = (m.hashes && typeof m.hashes === 'object') ? m.hashes : {};
        cloud.dirty = (m.dirty && typeof m.dirty === 'object') ? m.dirty : {};
      }
    } catch (e) { /* 무시 */ }
  }
  function saveSyncMeta() {
    try {
      localStorage.setItem(LS_SYNC, JSON.stringify({ synced: cloud.meta.synced, ts: cloud.meta.ts, hashes: cloud.meta.hashes, dirty: cloud.dirty }));
    } catch (e) { /* 무시 */ }
  }

  /* 주간 내용을 고정된 순서의 모양으로 → 내용이 같으면 항상 같은 해시가 나옵니다. */
  function canonWeek(w) {
    var out = {
      start: String((w && w.start) || ''),
      submit: String((w && w.submit) || ''),
      days: [],
      visits: [],
      note: { memo: String((w && w.note && w.note.memo) || ''), photos: [] }
    };
    var days = (w && Array.isArray(w.days)) ? w.days : [];
    days.forEach(function (d) { out.days.push({ date: String((d && d.date) || ''), text: String((d && d.text) || '') }); });
    var visits = (w && Array.isArray(w.visits)) ? w.visits : [];
    visits.forEach(function (v) { out.visits.push({ name: String((v && v.name) || ''), text: String((v && v.text) || '') }); });
    var photos = (w && w.note && Array.isArray(w.note.photos)) ? w.note.photos : [];
    photos.forEach(function (p) {
      out.note.photos.push({ id: String(p.id || ''), data: String(p.data || ''), caption: String(p.caption || ''), w: Number(p.w) || 0, h: Number(p.h) || 0 });
    });
    return out;
  }
  function hashStr(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
    }
    return s.length.toString(36) + '.' + h.toString(36);
  }
  function weekHash(w) { return hashStr(JSON.stringify(canonWeek(w))); }

  /* 어느 주간에 내용이 더 들어 있는지 비교하는 점수 (빈 주간은 0) */
  function weekScore(w) {
    if (!w) { return 0; }
    var c = canonWeek(w), s = 0;
    c.days.forEach(function (d) { s += d.text.trim().length; });
    c.visits.forEach(function (v) {
      s += v.text.trim().length;
      if (v.name && DEFAULT_VISITS.indexOf(v.name) < 0) { s += 5; }
    });
    s += c.note.memo.trim().length;
    s += c.note.photos.length * 50;
    return s;
  }
  function weekHasContent(w) { return weekScore(w) > 0; }

  /* ---------------- Supabase RPC ---------------- */
  async function sbRpc(fn, body) {
    var res = await fetch(SB_URL + '/rest/v1/rpc/' + fn, {
      method: 'POST',
      headers: { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
      cache: 'no-store'
    });
    var txt = await res.text(), j = null;
    try { j = txt ? JSON.parse(txt) : null; } catch (e) { j = null; }
    if (!res.ok) {
      var err = new Error((j && j.message) || ('HTTP ' + res.status));
      err.code = (j && (j.code || j.hint)) || '';
      err.status = res.status;
      throw err;
    }
    return j;
  }
  function sbMissing(e) {
    return /could not find the function|PGRST202|does not exist|schema cache|404/i.test(String((e && e.message) || e) + ' ' + String((e && e.code) || ''));
  }
  function sbInvalidPin(e) {
    return /invalid_pin|28000/i.test(String((e && e.message) || e) + ' ' + String((e && e.code) || ''));
  }
  function sbNetwork(e) { return !e || e.status == null; }

  /* ---------------- 상단 상태 칩 ---------------- */
  function setSyncChip(kind, text) {
    var chip = qs('#syncChip');
    if (!chip) { return; }
    chip.className = 'sync-chip ' + kind;
    chip.textContent = text;
  }
  function hhmmNow() { var d = new Date(); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function chipOk() { setSyncChip('ok', '☁ 동기화됨 ' + hhmmNow()); }
  function chipPending() { setSyncChip('pending', '☁ 클라우드 준비 대기(기기 저장 중)'); }
  function chipLocked() { setSyncChip('locked', '🔒 잠금'); }

  /* ---------------- 관리자 잠금 화면 ---------------- */
  function gateMsg(t) {
    var m = qs('#lockMsg');
    if (!m) { return; }
    m.textContent = t || '';
    m.hidden = !t;
  }
  function showGate(msg) {
    var g = qs('#lockGate');
    if (!g) { return; }
    g.hidden = false;
    document.documentElement.classList.add('mr-locked');
    var lk = qs('#btnLock'); if (lk) { lk.hidden = true; }
    gateMsg(msg || '');
    var inp = qs('#lockPin');
    if (inp) {
      inp.value = '';
      setTimeout(function () { try { inp.focus(); } catch (e) { /* 무시 */ } }, 80);
    }
  }
  function hideGate() {
    var g = qs('#lockGate');
    if (g) { g.hidden = true; }
    document.documentElement.classList.remove('mr-locked');
    var lk = qs('#btnLock'); if (lk) { lk.hidden = false; }
    gateMsg('');
    /* 잠금 화면을 닫을 때 입력칸에 남아 있는 포커스를 내려놓습니다(첫 동기화가 편집 중으로 오해하지 않게). */
    try {
      var a = document.activeElement;
      if (a && a !== document.body && a.blur) { a.blur(); }
    } catch (e) { /* 무시 */ }
  }

  async function gateSubmit() {
    var inp = qs('#lockPin'), btn = qs('#lockGo');
    if (!inp || !btn || btn.disabled) { return; }
    var pin = String(inp.value || '').trim();
    if (!pin) { gateMsg('비밀번호를 입력해 주세요.'); try { inp.focus(); } catch (e) {} return; }
    var oldLabel = btn.textContent;
    btn.disabled = true; btn.textContent = '확인 중…';
    gateMsg('');
    try {
      await sbRpc('mr_list_weeks', { p_pin: pin });
      cloud.pin = pin;
      cloud.mode = 'cloud';
      cloud.lastOk = true;
      try { localStorage.setItem(LS_PIN, pin); } catch (e) { /* 무시 */ }
      hideGate();
      setSyncChip('syncing', '🔄 동기화 중…');
      await cloudSync('login');
    } catch (e) {
      if (sbInvalidPin(e)) {
        gateMsg('비밀번호가 맞지 않습니다. 다시 입력해 주세요.');
        try { inp.select(); } catch (x) { /* 무시 */ }
      } else {
        /* Supabase SQL 설정 전이거나 네트워크가 안 될 때 → 이 기기 저장으로 부드럽게 계속 */
        cloud.pin = pin;
        cloud.mode = 'pending';
        try { localStorage.setItem(LS_PIN, pin); } catch (x) { /* 무시 */ }
        hideGate();
        chipPending();
        toast('☁ 클라우드 설정 전이라 이 기기에 저장합니다. 설정되면 자동으로 연결됩니다.', 4200);
      }
    } finally {
      btn.disabled = false;
      btn.textContent = oldLabel;
    }
  }

  function cloudLock() {
    if (!window.confirm('잠그면 이 기기에서 자동 로그인이 풀립니다.\n(이 기기에 저장된 사역보고서 내용은 그대로 남습니다.)\n잠글까요?')) { return; }
    try { localStorage.removeItem(LS_PIN); } catch (e) { /* 무시 */ }
    cloud.pin = '';
    cloud.mode = 'locked';
    if (cloud.pushTimer) { clearTimeout(cloud.pushTimer); cloud.pushTimer = null; }
    cloud.repullNeeded = false;
    chipLocked();
    showGate('잠겼습니다. 다시 열려면 비밀번호를 입력해 주세요.');
  }

  /* ---------------- 동기화 ---------------- */
  function isEditing() {
    var a = document.activeElement;
    if (!a) { return false; }
    var t = a.tagName;
    if (t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT') { return true; }
    return !!a.isContentEditable;
  }

  /* 이 기기 저장이 바뀌었는지 해시로 살펴 dirty 표시 → 600ms 뒤 클라우드에 올림 */
  function cloudScan() {
    var changed = false;
    Object.keys(state.weeks).forEach(function (k) {
      var h = weekHash(state.weeks[k]);
      if (cloud.meta.hashes[k] !== h) {
        cloud.meta.hashes[k] = h;
        cloud.meta.ts[k] = Date.now();
        cloud.dirty[k] = true;
        changed = true;
      }
    });
    Object.keys(cloud.dirty).forEach(function (k) {
      if (!state.weeks[k]) { delete cloud.dirty[k]; changed = true; }
    });
    if (!changed) { return; }
    saveSyncMeta();
    if (cloud.mode === 'cloud' && Object.keys(cloud.dirty).length) {
      if (cloud.pushTimer) { clearTimeout(cloud.pushTimer); }
      setSyncChip('syncing', '🔄 저장 중…');
      cloud.pushTimer = setTimeout(function () {
        cloud.pushTimer = null;
        cloudPushOnly();
      }, 600);
    }
  }

  async function flushDirty() {
    var keys = Object.keys(cloud.dirty);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var wk = state.weeks[k];
      if (!wk) { delete cloud.dirty[k]; continue; }
      if (!weekHasContent(wk) && !cloud.meta.synced[k]) { delete cloud.dirty[k]; continue; }
      var payload = canonWeek(wk);
      var sent = hashStr(JSON.stringify(payload));
      await sbRpc('mr_upsert_week', { p_pin: cloud.pin, p_week_start: k, p_payload: payload });
      var nowH = state.weeks[k] ? weekHash(state.weeks[k]) : '';
      if (nowH === sent) {
        cloud.meta.synced[k] = sent;
        cloud.meta.hashes[k] = sent;
        cloud.meta.ts[k] = Date.now();
        delete cloud.dirty[k];
      }
      /* 올리는 동안 다시 고친 주간은 dirty 로 남아 다음 저장 때 또 올라갑니다. */
    }
    saveSyncMeta();
  }

  function handleCloudErr(e) {
    if (sbInvalidPin(e)) {
      try { localStorage.removeItem(LS_PIN); } catch (x) { /* 무시 */ }
      cloud.pin = '';
      cloud.mode = 'locked';
      chipLocked();
      showGate('비밀번호가 바뀌었거나 맞지 않습니다. 다시 입력해 주세요.');
      return 'pin';
    }
    if (sbMissing(e) || sbNetwork(e)) {
      cloud.mode = 'pending';
      chipPending();
      return 'pending';
    }
    cloud.lastOk = false;
    setSyncChip('error', '⚠ 동기화 오류 · 다시 시도');
    return 'error';
  }

  /* 클라우드 목록과 이 기기를 맞춥니다.
     규칙: ① 이 기기에만 있는 주간은 올림 ② 이 기기만 바뀌었으면 올림 ③ 클라우드만 바뀌었으면 내려 받음
           ④ 첫 연결에서 내용이 다르면 내용이 더 많은 쪽, 같으면 최신 시각 → 그래도 같으면 이 기기 우선. */
  async function cloudApplyRows(rows, force) {
    var cloudMap = {};
    (Array.isArray(rows) ? rows : []).forEach(function (r) {
      if (!r || !isISODate(r.week_start) || !r.payload || typeof r.payload !== 'object') { return; }
      var pw = JSON.parse(JSON.stringify(r.payload));
      pw.start = pw.start || r.week_start;
      normalizeWeekObj(r.week_start, pw);
      cloudMap[r.week_start] = { week: pw, hash: weekHash(pw), updated_at: Date.parse(r.updated_at) || 0 };
    });

    var keys = {}, pushes = [], pulls = [];
    Object.keys(state.weeks).forEach(function (k) { keys[k] = 1; });
    Object.keys(cloudMap).forEach(function (k) { keys[k] = 1; });

    Object.keys(keys).sort().forEach(function (k) {
      var lw = state.weeks[k] || null;
      var cr = cloudMap[k] || null;
      if (lw && !cr) {
        if (weekHasContent(lw) || cloud.dirty[k]) { pushes.push(k); }
        return;
      }
      if (!lw && cr) { pulls.push(k); return; }
      var lh = weekHash(lw);
      if (lh === cr.hash) {
        cloud.meta.synced[k] = lh;
        cloud.meta.hashes[k] = lh;
        if (!cloud.meta.ts[k]) { cloud.meta.ts[k] = cr.updated_at || Date.now(); }
        delete cloud.dirty[k];
        return;
      }
      var sh = cloud.meta.synced[k] || null;
      if (sh === lh) { pulls.push(k); return; }        // 이 기기는 그대로 · 클라우드가 바뀜
      if (sh === cr.hash) { pushes.push(k); return; }  // 클라우드는 그대로 · 이 기기가 바뀜
      if (!sh) {
        var ls = weekScore(lw), cs = weekScore(cr.week);
        if (ls > cs) { pushes.push(k); return; }
        if (cs > ls) { pulls.push(k); return; }
        var lts0 = cloud.meta.ts[k] || 0;
        if (lts0 > cr.updated_at) { pushes.push(k); return; }
        if (cr.updated_at > lts0) { pulls.push(k); return; }
        if (ls === 0) { pulls.push(k); } else { pushes.push(k); }
        return;
      }
      /* 양쪽 다 바뀜 → 시각, 같으면 내용 많은 쪽 */
      var lts = cloud.meta.ts[k] || 0;
      if (lts > cr.updated_at) { pushes.push(k); return; }
      if (cr.updated_at > lts) { pulls.push(k); return; }
      if (weekScore(lw) >= weekScore(cr.week)) { pushes.push(k); } else { pulls.push(k); }
    });

    /* 편집 중에는 내려받기를 잠시 미룹니다(타이핑이 끊기지 않게). 수동 동기화(force)는 바로 받습니다. */
    if (pulls.length && !force && isEditing()) {
      cloud.repullNeeded = true;
      pulls = [];
    }

    if (pulls.length) {
      var overwrite = pulls.some(function (k) { return !!state.weeks[k]; });
      if (overwrite) { try { snapshot(); } catch (e) { /* 무시 */ } }
      pulls.forEach(function (k) {
        var cr = cloudMap[k];
        state.weeks[k] = cr.week;
        cloud.meta.synced[k] = cr.hash;
        cloud.meta.hashes[k] = cr.hash;
        cloud.meta.ts[k] = cr.updated_at || Date.now();
        delete cloud.dirty[k];
      });
      if (!state.weeks[state.current]) { state.current = thisWeekStart(); }
      currentWeek();
      writeLocal();
      saveSyncMeta();
      renderAll();
    }

    if (pushes.length) {
      pushes.forEach(function (k) { cloud.dirty[k] = true; });
      saveSyncMeta();
    }
    if (Object.keys(cloud.dirty).length) { await flushDirty(); }
  }

  async function cloudSync(reason) {
    if (cloud.mode !== 'cloud') { return; }
    if (cloud.busy) { cloud.rerun = true; return; }
    cloud.busy = true;
    try {
      if (reason === 'manual') { setSyncChip('syncing', '🔄 동기화 중…'); }
      var rows = await sbRpc('mr_list_weeks', { p_pin: cloud.pin });
      await cloudApplyRows(rows, reason === 'manual');
      cloud.lastOk = true;
      cloud.lastSyncAt = Date.now();
      if (Object.keys(cloud.dirty).length === 0) { chipOk(); }
      if (reason === 'manual') { toast('☁ 클라우드와 동기화했습니다' + (reason === 'manual' ? ' · ' + hhmmNow() : '')); }
    } catch (e) {
      var kind = handleCloudErr(e);
      if (reason === 'manual' && kind === 'error') {
        toast('동기화에 실패했습니다. 이 기기에 저장된 내용은 그대로입니다.');
      }
    } finally {
      cloud.busy = false;
      if (cloud.rerun) {
        cloud.rerun = false;
        setTimeout(function () { cloudSync('rerun'); }, 60);
      }
    }
  }

  async function cloudPushOnly() {
    if (cloud.mode !== 'cloud') { return; }
    if (cloud.busy) { cloud.rerun = true; return; }
    cloud.busy = true;
    try {
      if (Object.keys(cloud.dirty).length) { await flushDirty(); }
      cloud.lastOk = true;
      cloud.lastSyncAt = Date.now();
      if (Object.keys(cloud.dirty).length === 0) { chipOk(); }
    } catch (e) {
      handleCloudErr(e);
    } finally {
      cloud.busy = false;
      if (cloud.rerun) {
        cloud.rerun = false;
        setTimeout(function () { cloudSync('rerun'); }, 60);
      }
    }
  }

  async function cloudRetryPending() {
    if (cloud.mode !== 'pending') { return; }
    if (Date.now() - cloud.lastRetryAt < 8000) { return; }
    cloud.lastRetryAt = Date.now();
    setSyncChip('syncing', '🔄 연결 확인 중…');
    try {
      await sbRpc('mr_list_weeks', { p_pin: cloud.pin });
      cloud.mode = 'cloud';
      await cloudSync('retry');
    } catch (e) {
      if (sbInvalidPin(e)) { handleCloudErr(e); return; }
      if (sbMissing(e) || sbNetwork(e)) { chipPending(); return; }
      handleCloudErr(e);
    }
  }

  function cloudMaybePull() {
    if (cloud.mode === 'pending') { cloudRetryPending(); return; }
    if (cloud.mode !== 'cloud') { return; }
    if (cloud.busy || cloud.pushTimer) { return; }
    if (Date.now() - cloud.lastSyncAt < 4000) { return; }
    cloudSync('pull');
  }

  function cloudInit() {
    loadSyncMeta();
    var saved = '';
    try { saved = localStorage.getItem(LS_PIN) || ''; } catch (e) { /* 무시 */ }
    if (saved) {
      cloud.pin = saved;
      cloud.mode = 'cloud';
      var lk = qs('#btnLock'); if (lk) { lk.hidden = false; }
      setSyncChip('syncing', '🔄 동기화 중…');
      cloudSync('auto');
    } else {
      cloud.mode = 'locked';
      chipLocked();
      showGate('');
    }
  }

  if (qs('#syncChip')) {
    qs('#syncChip').addEventListener('click', function () {
      if (cloud.mode === 'locked') { showGate(''); return; }
      if (cloud.mode === 'pending') { cloudRetryPending(); return; }
      if (cloud.busy) { toast('동기화 중…', 1500); return; }
      cloudSync('manual');
    });
  }
  if (qs('#btnLock')) { qs('#btnLock').addEventListener('click', cloudLock); }
  if (qs('#lockGo')) { qs('#lockGo').addEventListener('click', gateSubmit); }
  if (qs('#lockPin')) {
    qs('#lockPin').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); gateSubmit(); }
    });
    qs('#lockPin').addEventListener('input', function () { gateMsg(''); });
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) { cloudMaybePull(); } });
  window.addEventListener('focus', function () { cloudMaybePull(); });
  window.addEventListener('online', function () { cloud.lastRetryAt = 0; cloudMaybePull(); });
  document.addEventListener('focusout', function () {
    if (!cloud.repullNeeded) { return; }
    setTimeout(function () {
      if (cloud.repullNeeded && !isEditing() && cloud.mode === 'cloud') {
        cloud.repullNeeded = false;
        cloudSync('after-edit');
      }
    }, 500);
  });

  /* 점검용: 콘솔에서 동기화 상태를 볼 수 있게 합니다. */
  window.__mrCloud = function () {
    return {
      mode: cloud.mode, busy: cloud.busy, lastOk: cloud.lastOk, lastSyncAt: cloud.lastSyncAt,
      current: state.current,
      dirty: Object.keys(cloud.dirty), synced: Object.keys(cloud.meta.synced), weeks: Object.keys(state.weeks)
    };
  };

  /* ------------------------------------------------------------------ *
   *  URL 해시(#fill=...) 자동 입력
   *  - 링크 하나를 누르면 그 주 사역 기록·심방·비고가 채워집니다.
   *  - 형식: #fill=<UTF-8 JSON의 Base64URL> (-, _ 사용, = 패딩 없어도 됨)
   *    { "start": "2026-12-08", "days": { "2026-12-08": "헌금 디파짓" },
   *      "visits": [ { "name": "찬양대", "text": "..." } ], "memo": "..." }
   *  - 이미 적어 둔 내용은 그대로 두고, 없는 내용만 덧붙입니다(중복 방지).
   * ------------------------------------------------------------------ */
  function b64urlToUtf8(s) {
    var b = String(s == null ? '' : s).replace(/-/g, '+').replace(/_/g, '/').replace(/[\s=]+/g, '');
    if (!b) { return ''; }
    while (b.length % 4) { b += '='; }
    var bin = atob(b);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) { bytes[i] = bin.charCodeAt(i); }
    if (window.TextDecoder) { return new TextDecoder('utf-8').decode(bytes); }
    var out = '';
    for (var j = 0; j < bytes.length; j++) { out += '%' + ('0' + bytes[j].toString(16)).slice(-2); }
    return decodeURIComponent(out);
  }

  /* 어떤 날짜가 속한 주간(화요일 시작)의 시작일 */
  function weekStartOf(dateISO) {
    var back = (parseISO(dateISO).getDay() - 2 + 7) % 7;
    return addDays(dateISO, -back);
  }

  function isISODate(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s == null ? '' : s)); }

  /* 기존 글에 새 글을 덧붙임: 비어 있으면 그대로, 이미 들어 있으면 그대로(중복 방지) */
  function mergeText(cur, add) {
    var a = String(cur == null ? '' : cur);
    var b = String(add == null ? '' : add).trim();
    if (!b) { return a; }
    if (!a.trim()) { return b; }
    if (a.indexOf(b) >= 0) { return a; }
    return a.replace(/[\s,]+$/, '') + '\n' + b;
  }

  function applyFillHash() {
    var h = String(location.hash || '');
    if (h.indexOf('#fill=') !== 0) { return false; }

    var data = null;
    try {
      data = JSON.parse(b64urlToUtf8(h.slice(6)));
    } catch (e) {
      data = null;
    }
    if (!data || typeof data !== 'object') {
      toast('자동 입력 링크를 읽지 못했습니다. 링크가 잘리지 않았는지 확인해 주세요.', 4000);
      history.replaceState(null, '', location.pathname + location.search);
      return false;
    }

    var dayMap = (data.days && typeof data.days === 'object' && !Array.isArray(data.days)) ? data.days : {};
    var dayKeys = Object.keys(dayMap).filter(isISODate).sort();

    var start = isISODate(data.start) ? weekStartOf(String(data.start))
      : (dayKeys.length ? weekStartOf(dayKeys[0]) : thisWeekStart());

    /* 이번 주 + 날짜가 걸친 다른 주까지 확보 */
    function ensureWeek(ws) {
      if (!state.weeks[ws]) { state.weeks[ws] = blankWeek(ws); }
      normalizeWeek(ws);
      return state.weeks[ws];
    }

    var touched = [];
    var filledDays = [];

    dayKeys.forEach(function (d) {
      var txt = dayMap[d];
      if (typeof txt !== 'string' || !txt.trim()) { return; }
      var ws = weekStartOf(d);
      var wk = ensureWeek(ws);
      var idx = -1;
      wk.days.forEach(function (x, i) { if (x.date === d) { idx = i; } });
      if (idx < 0) { return; }
      wk.days[idx].text = mergeText(wk.days[idx].text, txt);
      filledDays.push(md(d));
      touched.push(ws);
    });

    var visits = Array.isArray(data.visits) ? data.visits : [];
    if (visits.length) {
      var wkv = ensureWeek(start);
      visits.forEach(function (v) {
        if (!v || typeof v !== 'object') { return; }
        var name = String(v.name == null ? '' : v.name).trim();
        var text = String(v.text == null ? '' : v.text);
        if (!name) { return; }
        var found = null;
        wkv.visits.forEach(function (x) { if (!found && x.name.trim() === name) { found = x; } });
        if (found) { found.text = mergeText(found.text, text); }
        else { wkv.visits.push({ name: name, text: String(text).trim() }); }
      });
      touched.push(start);
    }

    if (typeof data.memo === 'string' && data.memo.trim()) {
      var wkm = ensureWeek(start);
      if (!wkm.note || typeof wkm.note !== 'object') { wkm.note = { memo: '', photos: [] }; }
      wkm.note.memo = mergeText(wkm.note.memo, data.memo);
      touched.push(start);
    }

    state.current = start;
    currentWeek();
    flushSave();
    renderAll();
    setTimeout(fitPaper, 60);

    /* 새로고침 때 다시 적용되지 않도록 주소에서 해시를 지웁니다. */
    history.replaceState(null, '', location.pathname + location.search);

    var parts = filledDays.slice();
    if (visits.length) { parts.push('심방 ' + visits.length + '건'); }
    if (typeof data.memo === 'string' && data.memo.trim()) { parts.push('비고'); }
    toast('✅ 자동 입력 완료' + (parts.length ? ' (' + parts.join(', ') + ')' : ''), 4000);
    return true;
  }

  /* ------------------------------------------------------------------ *
   *  화면 그리기
   * ------------------------------------------------------------------ */
  function dateLabel(wk, i) {
    var d = wk.days[i].date;
    if (i === 0) { return md(d); }
    var prev = parseISO(wk.days[i - 1].date);
    var cur = parseISO(d);
    if (prev.getMonth() !== cur.getMonth() || prev.getFullYear() !== cur.getFullYear()) { return md(d); }
    return String(cur.getDate());
  }

  function renderWeekBar() {
    var wk = currentWeek();
    qs('#weekLabel').textContent = md(wk.days[0].date) + '(' + wdName(wk.days[0].date) + ') ~ ' +
      md(wk.days[5].date) + '(' + wdName(wk.days[5].date) + ')';
    qs('#submitDate').value = wk.submit;
    qs('#submitFmt').textContent = fmtSubmit(wk.submit);
    qs('#previewMeta').textContent = '제출일 ' + fmtSubmit(wk.submit) + ' · ' + koreanRange(wk.days[0].date, wk.days[5].date);
  }

  function renderQuickDates() {
    var wk = currentWeek();
    var sel = qs('#qDate');
    var cur = sel.value;
    var html = '';
    wk.days.forEach(function (d) {
      html += '<option value="' + d.date + '">' + md(d.date) + '(' + wdName(d.date) + ')</option>';
    });
    sel.innerHTML = html;
    if (cur && wk.days.some(function (d) { return d.date === cur; })) { sel.value = cur; }
    else { sel.value = wk.days[0].date; }
  }

  function renderLog() {
    var wk = currentWeek();
    var today = todayISO();
    var html = '';
    wk.days.forEach(function (d, i) {
      var w = wdName(d.date);
      var cls = (w === '일') ? 'sun' : (w === '토' ? 'sat' : '');
      html += '<div class="daycard' + (d.date === today ? ' today' : '') + '">' +
        '<div class="dayhead">' +
        '<input type="date" value="' + d.date + '" data-day-date="' + i + '" aria-label="날짜">' +
        '<span class="wd-badge ' + cls + '">' + w + '</span>' +
        '<span class="dlabel">' + dateLabel(wk, i) + '</span>' +
        '<span class="count">' + (d.text ? d.text.length : 0) + '자</span>' +
        '</div>' +
        '<textarea data-day-text="' + i + '" rows="2" placeholder="이 날 한 사역을 적어 주세요. (예: 수요새벽예배 설교, 저녁예배 미디어 지원)">' +
        escHtml(d.text) + '</textarea>' +
        '</div>';
    });
    qs('#dayList').innerHTML = html;
  }

  function renderChips() {
    var wk = currentWeek();
    var existing = wk.visits.map(function (v) { return v.name; });
    var html = '';
    DEFAULT_VISITS.forEach(function (n) {
      if (existing.indexOf(n) >= 0) { return; }
      html += '<button class="chip" data-chip="' + escAttr(n) + '">＋ ' + escHtml(n) + '</button>';
    });
    qs('#visitChips').innerHTML = html;
  }

  function renderVisit() {
    var wk = currentWeek();
    var html = '';
    wk.visits.forEach(function (v, i) {
      html += '<div class="visit-item">' +
        '<div class="visit-row1">' +
        '<input type="text" value="' + escAttr(v.name) + '" data-visit-name="' + i + '" placeholder="항목 (예: 찬양대)">' +
        '<button class="del-btn" data-visit-del="' + i + '" aria-label="이 항목 삭제">✕</button>' +
        '</div>' +
        '<textarea data-visit-text="' + i + '" rows="2" placeholder="내용을 적어 주세요.">' + escHtml(v.text) + '</textarea>' +
        '</div>';
    });
    if (!wk.visits.length) {
      html = '<p class="hint">아직 항목이 없습니다. 아래 “새 항목 추가”를 눌러 주세요.</p>';
    }
    qs('#visitList').innerHTML = html;
  }

  function dataUrlBytes(data) {
    var s = String(data || '');
    var i = s.indexOf(',');
    if (i < 0) { return 0; }
    return Math.round((s.length - i - 1) * 0.75);
  }
  function fmtSize(bytes) {
    if (!bytes) { return '0KB'; }
    if (bytes < 1024 * 1024) { return Math.max(1, Math.round(bytes / 1024)) + 'KB'; }
    return (bytes / (1024 * 1024)).toFixed(1) + 'MB';
  }
  function findPhoto(id) {
    var list = currentWeek().note.photos;
    for (var i = 0; i < list.length; i++) { if (list[i].id === id) { return list[i]; } }
    return null;
  }

  function renderNote() {
    var note = currentWeek().note;
    var memo = qs('#noteMemo');
    if (memo && document.activeElement !== memo) { memo.value = note.memo; }

    var html = '';
    var bytes = 0;
    note.photos.forEach(function (p, i) {
      var b = dataUrlBytes(p.data);
      bytes += b;
      html += '<div class="photo-item" data-photo="' + escAttr(p.id) + '">' +
        '<div class="photo-thumb"><img src="' + escAttr(p.data) + '" alt="' +
        escAttr(p.caption || ('비고 사진 ' + (i + 1))) + '"></div>' +
        '<div class="photo-row2">' +
        '<input type="text" data-photo-caption="' + escAttr(p.id) + '" placeholder="사진 설명 (선택)" value="' + escAttr(p.caption) + '">' +
        '<button class="del-btn" data-photo-del="' + escAttr(p.id) + '" aria-label="이 사진 삭제">✕</button>' +
        '</div>' +
        '<div class="photo-meta">' + (i + 1) + '번째 · ' + (p.w || '?') + '×' + (p.h || '?') + ' · ' + fmtSize(b) + '</div>' +
        '</div>';
    });
    qs('#photoList').innerHTML = html ||
      '<p class="photo-empty">아직 사진이 없습니다. “사진 추가”를 눌러 아이폰 사진첩에서 고르세요.<br>여러 장을 한 번에 고를 수 있습니다.</p>';

    var meta = qs('#photoMeta');
    var heavy = bytes > 1.6 * 1024 * 1024;
    meta.textContent = note.photos.length
      ? '사진 ' + note.photos.length + '장 · 약 ' + fmtSize(bytes) + (heavy ? ' — 저장 공간이 거의 찼습니다' : '')
      : '사진 없음';
    meta.className = 'hint' + (heavy ? ' warn' : '');
  }

  /* 사진 파일 → 줄인 JPEG(dataURL) */
  function readImageFile(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('사진을 읽지 못했습니다.')); };
      img.src = url;
    });
  }
  function compressPhoto(img) {
    var sw = img.naturalWidth || img.width, sh = img.naturalHeight || img.height;
    if (!sw || !sh) { throw new Error('사진 크기를 읽지 못했습니다.'); }
    var base = Math.min(1, PHOTO_MAX_W / sw, PHOTO_MAX_H / sh);
    var best = null;
    for (var i = 0; i < PHOTO_LADDER.length; i++) {
      var w = Math.max(1, Math.round(sw * base * PHOTO_LADDER[i][0]));
      var h = Math.max(1, Math.round(sh * base * PHOTO_LADDER[i][0]));
      var cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      var ctx = cv.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.imageSmoothingEnabled = true;
      if ('imageSmoothingQuality' in ctx) { ctx.imageSmoothingQuality = 'high'; }
      ctx.drawImage(img, 0, 0, w, h);
      var data = cv.toDataURL('image/jpeg', PHOTO_LADDER[i][1]);
      best = { data: data, w: w, h: h };
      if (dataUrlBytes(data) <= PHOTO_TARGET_BYTES) { return best; }
    }
    return best;
  }

  async function addPhotos(files) {
    var list = Array.prototype.slice.call(files || []);
    if (!list.length) { return; }
    var wk = currentWeek();
    var busy = qs('#photoBusy');
    var btn = qs('#btnAddPhoto');
    if (busy) { busy.hidden = false; }
    if (btn) { btn.disabled = true; }
    var added = 0;
    var failed = [];
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      try {
        var img = await readImageFile(f);
        var out = compressPhoto(img);
        wk.note.photos.push({
          id: 'p' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
          data: out.data, caption: '', w: out.w, h: out.h
        });
        if (!flushSave()) {
          wk.note.photos.pop();
          flushSave();
          failed.push((f.name || '사진') + ' (저장 공간 부족)');
          break;
        }
        added++;
        renderNote();
        renderPreview();
      } catch (err) {
        failed.push(f && f.name ? f.name : '사진');
      }
    }
    if (busy) { busy.hidden = true; }
    if (btn) { btn.disabled = false; }
    renderNote();
    renderPreview();
    if (added && !failed.length) { toast('사진 ' + added + '장을 넣었습니다.'); }
    else if (added && failed.length) { toast('사진 ' + added + '장을 넣었습니다. ' + failed.length + '장은 넣지 못했습니다.'); }
    else if (failed.length) { toast('사진을 넣지 못했습니다: ' + failed.join(', ')); }
  }

  /* 표 오른쪽 4번째 열(17.86%)의 비고·사진 칸.
     메모를 위에 두고 사진은 폭 100%로 세로로 차곡차곡 쌓습니다. */
  function noteCellHtml(wk, span) {
    var note = wk.note;
    var html = '<td class="note-cell" rowspan="' + span + '">';
    html += '<div class="note-memo" contenteditable="true" data-edit="note" data-placeholder="비고 메모">' +
      escHtml(note.memo).replace(/\n/g, '<br>') + '</div>';
    note.photos.forEach(function (p, i) {
      html += '<figure class="pv-photo"><img src="' + escAttr(p.data) + '" alt="' +
        escAttr(p.caption || ('비고 사진 ' + (i + 1))) + '">' +
        (p.caption ? '<figcaption>' + escHtml(p.caption) + '</figcaption>' : '') + '</figure>';
    });
    html += '</td>';
    return html;
  }

  function renderPreview() {
    var wk = currentWeek();
    var html = '';
    var blanks = blankRowCount(wk);
    /* 오른쪽 비고·사진 칸은 11/24 행부터 표 맨 아래 행까지 세로로 하나로 이어집니다. */
    var noteSpan = 6 + 1 + wk.visits.length + blanks;   // 날짜 6행 + 심방 머리행 + 심방 항목 + 빈 행
    html += '<tr class="spacer"><td colspan="4"></td></tr>';
    html += '<tr class="title"><td colspan="4"><p>' + escHtml(TITLE) + '</p>' +
      '<p>제출일: ' + escHtml(fmtSubmit(wk.submit)) + '</p></td></tr>';
    /* 사역 내용 머리행: 1~3열 병합 + 4열 비고·사진 머리글 */
    html += '<tr class="sec"><td colspan="3">' + escHtml(SEC1) + '</td>' +
      '<td class="note-head">' + escHtml(SEC3_HEAD) + '</td></tr>';
    wk.days.forEach(function (d, i) {
      html += '<tr class="day' + (i === 0 ? ' note-start' : '') + '"><td class="date-cell">' + escHtml(dateLabel(wk, i)) + '</td><td></td>' +
        '<td contenteditable="true" data-edit="day:' + i + '">' + escHtml(d.text).replace(/\n/g, '<br>') + '</td>';
      if (i === 0) { html += noteCellHtml(wk, noteSpan); }
      html += '</tr>';
    });
    /* 주간 심방 내용 머리행: 1~3열만 병합해 오른쪽 비고 칸이 끊기지 않게 */
    html += '<tr class="sec"><td colspan="3">' + escHtml(SEC2) + '</td></tr>';
    wk.visits.forEach(function (v, i) {
      html += '<tr class="visit"><td contenteditable="true" data-edit="vname:' + i + '">' + escHtml(v.name) + '</td><td></td>' +
        '<td contenteditable="true" data-edit="vtext:' + i + '">' + escHtml(v.text).replace(/\n/g, '<br>') + '</td></tr>';
    });
    for (var i = 0; i < blanks; i++) {
      html += '<tr class="blank"><td></td><td></td><td></td></tr>';
    }
    qs('#reportBody').innerHTML = html;
    fitPaper();
  }

  function renderAll() {
    renderWeekBar();
    renderQuickDates();
    renderLog();
    renderChips();
    renderVisit();
    renderNote();
    renderPreview();
    syncTopOffset();
  }

  /* 빈 행 수: 원본 양식과 같은 36행을 유지합니다(비고·사진은 오른쪽 열 안에 들어감). */
  function blankRowCount(wk) {
    var visits = (wk && wk.visits) ? wk.visits.length : 0;
    return Math.max(0, (TOTAL_ROWS - ROWS_BEFORE_VISITS) - visits);
  }

  /* ------------------------------------------------------------------ *
   *  미리보기 배율
   * ------------------------------------------------------------------ */
  var zoomFit = true;
  function fitPaper() {
    var wrap = qs('#paperScroll');
    var paper = qs('#paper');
    var scaleWrap = qs('#paperScale');
    if (!wrap || !paper || !scaleWrap) { return; }
    var avail = wrap.clientWidth - 24;
    var w = paper.offsetWidth || 816;
    if (!w) { return; }
    var k = 1;
    if (zoomFit && avail > 80) { k = Math.min(1, avail / w); }
    if (k < 0.999) {
      paper.style.transform = 'scale(' + k + ')';
      scaleWrap.style.width = Math.round(w * k) + 'px';
      scaleWrap.style.height = Math.round(paper.offsetHeight * k) + 'px';
    } else {
      paper.style.transform = '';
      scaleWrap.style.width = w + 'px';
      scaleWrap.style.height = paper.offsetHeight + 'px';
    }
    qs('#btnZoom').textContent = zoomFit ? '100%' : '맞춤';
  }

  function syncTopOffset() {
    var tb = document.querySelector('.topbar');
    if (!tb) { return; }
    document.documentElement.style.setProperty('--topbar-h', tb.offsetHeight + 'px');
  }

  /* ------------------------------------------------------------------ *
   *  입력 처리
   * ------------------------------------------------------------------ */
  var dayList = qs('#dayList');
  dayList.addEventListener('input', function (e) {
    var t = e.target;
    if (t && t.matches && t.matches('textarea[data-day-text]')) {
      var i = Number(t.getAttribute('data-day-text'));
      currentWeek().days[i].text = t.value;
      var card = t.closest ? t.closest('.daycard') : null;
      var cnt = card ? card.querySelector('.count') : null;
      if (cnt) { cnt.textContent = t.value.length + '자'; }
      renderPreview();
      save();
    }
  });
  dayList.addEventListener('change', function (e) {
    var t = e.target;
    if (t && t.matches && t.matches('input[data-day-date]')) {
      var i = Number(t.getAttribute('data-day-date'));
      var v = t.value;
      if (!v) { return; }
      currentWeek().days[i].date = v;
      renderWeekBar();
      renderQuickDates();
      renderPreview();
      save();
      renderLog();
    }
  });

  var visitList = qs('#visitList');
  visitList.addEventListener('input', function (e) {
    var t = e.target;
    if (!t || !t.matches) { return; }
    var wk = currentWeek();
    if (t.matches('input[data-visit-name]')) {
      wk.visits[Number(t.getAttribute('data-visit-name'))].name = t.value;
      renderPreview(); save();
    } else if (t.matches('textarea[data-visit-text]')) {
      wk.visits[Number(t.getAttribute('data-visit-text'))].text = t.value;
      renderPreview(); save();
    }
  });
  visitList.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.matches || !t.matches('[data-visit-del]')) { return; }
    var i = Number(t.getAttribute('data-visit-del'));
    var wk = currentWeek();
    if (!wk.visits[i]) { return; }
    var name = wk.visits[i].name || '이 항목';
    if (wk.visits[i].text && !window.confirm('“' + name + '” 내용을 지웁니다. 계속할까요?')) { return; }
    wk.visits.splice(i, 1);
    renderVisit(); renderChips(); renderPreview(); save();
  });

  qs('#visitChips').addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.matches || !t.matches('[data-chip]')) { return; }
    var name = t.getAttribute('data-chip');
    var wk = currentWeek();
    if (wk.visits.some(function (v) { return v.name === name; })) { return; }
    wk.visits.push({ name: name, text: '' });
    renderVisit(); renderChips(); renderPreview(); save();
  });

  qs('#btnAddVisit').addEventListener('click', function () {
    var wk = currentWeek();
    wk.visits.push({ name: '', text: '' });
    renderVisit(); renderChips(); renderPreview(); save();
    var list = qs('#visitList');
    var inputs = list.querySelectorAll('input[data-visit-name]');
    if (inputs.length) { inputs[inputs.length - 1].focus(); }
  });

  /* 비고 메모 */
  qs('#noteMemo').addEventListener('input', function (e) {
    currentWeek().note.memo = e.target.value;
    renderPreview();
    save();
  });

  /* 비고 사진 */
  var filePhotos = qs('#filePhotos');
  qs('#btnAddPhoto').addEventListener('click', function () { filePhotos.click(); });
  filePhotos.addEventListener('change', function (e) {
    var files = e.target.files ? Array.prototype.slice.call(e.target.files) : [];
    e.target.value = '';
    if (files.length) { addPhotos(files); }
  });

  var photoList = qs('#photoList');
  photoList.addEventListener('input', function (e) {
    var t = e.target;
    if (!t || !t.matches || !t.matches('input[data-photo-caption]')) { return; }
    var p = findPhoto(t.getAttribute('data-photo-caption'));
    if (!p) { return; }
    p.caption = t.value;
    renderPreview();
    save();
  });
  photoList.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.matches || !t.matches('[data-photo-del]')) { return; }
    var wk = currentWeek();
    var id = t.getAttribute('data-photo-del');
    var idx = -1;
    wk.note.photos.forEach(function (p, i) { if (p.id === id) { idx = i; } });
    if (idx < 0) { return; }
    if (!window.confirm('이 사진(' + (idx + 1) + '번째)을 지웁니다. 계속할까요?')) { return; }
    wk.note.photos.splice(idx, 1);
    renderNote();
    renderPreview();
    save();
  });

  qs('#btnGoNote').addEventListener('click', function () { showTab('note'); });

  /* 빠른 기록 */
  qs('#qAdd').addEventListener('click', quickAdd);
  qs('#qText').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); quickAdd(); }
  });
  function quickAdd() {
    var input = qs('#qText');
    var txt = input.value.trim();
    if (!txt) { input.focus(); return; }
    var dt = qs('#qDate').value;
    var wk = currentWeek();
    var idx = -1;
    wk.days.forEach(function (d, i) { if (d.date === dt) { idx = i; } });
    if (idx < 0) { toast('이 주간에 없는 날짜입니다. 날짜 카드에서 직접 고쳐 주세요.'); return; }
    var cur = wk.days[idx].text;
    wk.days[idx].text = cur.trim() ? cur.replace(/[\s,]+$/, '') + ', ' + txt : txt;
    input.value = '';
    renderLog();
    renderPreview();
    save();
    input.focus();
  }

  /* 제출일 */
  qs('#submitDate').addEventListener('change', function (e) {
    var v = e.target.value;
    if (!v) { return; }
    currentWeek().submit = v;
    renderWeekBar();
    renderPreview();
    save();
  });

  /* 주 이동 */
  function gotoWeek(start) {
    state.current = start;
    currentWeek();
    flushSave();
    renderAll();
    setStatus('자동 저장됨', true);
  }
  qs('#prevWeek').addEventListener('click', function () { gotoWeek(addDays(state.current, -7)); });
  qs('#nextWeek').addEventListener('click', function () { gotoWeek(addDays(state.current, 7)); });
  qs('#thisWeek').addEventListener('click', function () { gotoWeek(thisWeekStart()); });
  qs('#weekLabel').addEventListener('click', function () { gotoWeek(thisWeekStart()); });

  /* 주간 날짜 다시 세팅 */
  qs('#btnFillWeek').addEventListener('click', function () {
    var wk = currentWeek();
    if (!window.confirm('이 주간 6일의 날짜를 ' + md(addDays(state.current, 0)) + '부터 화~주일로 다시 맞춥니다. 계속할까요?')) { return; }
    for (var i = 0; i < 6; i++) { wk.days[i].date = addDays(state.current, i); }
    wk.submit = wk.days[5].date;
    renderAll();
    save();
    toast('날짜를 화~주일로 다시 맞췄습니다.');
  });

  /* 보고서 표 안에서 바로 고치기 (표 칸과 오른쪽 비고 메모 모두) */
  var reportBody = qs('#reportBody');
  reportBody.addEventListener('input', function (e) {
    var el = e.target;
    if (el && el.matches && el.matches('[contenteditable="true"]')) {
      commitCell(el);
      save();
    }
  });
  reportBody.addEventListener('focusout', function (e) {
    var el = e.target;
    if (!el || !el.matches || !el.matches('[contenteditable="true"]')) { return; }
    commitCell(el);
    renderLog();
    renderVisit();
    renderNote();
    renderPreview();
    save();
  });
  function commitCell(td) {
    var key = td.getAttribute('data-edit');
    if (!key) { return; }
    var parts = key.split(':');
    var kind = parts[0];
    var idx = Number(parts[1]);
    var text = td.innerText != null ? td.innerText : td.textContent;
    text = text.replace(/\r/g, '').replace(/\n+$/, '');
    var wk = currentWeek();
    if (kind === 'day' && wk.days[idx]) { wk.days[idx].text = text; }
    else if (kind === 'vname' && wk.visits[idx]) { wk.visits[idx].name = text; }
    else if (kind === 'vtext' && wk.visits[idx]) { wk.visits[idx].text = text; }
    else if (kind === 'note') { wk.note.memo = text; }
  }

  /* 배율 */
  qs('#btnZoom').addEventListener('click', function () {
    zoomFit = !zoomFit;
    fitPaper();
  });

  /* 탭 */
  function showTab(t) {
    document.body.setAttribute('data-tab', t);
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (x) {
      x.classList.toggle('active', x.getAttribute('data-tab') === t);
    });
    if (t === 'preview') { setTimeout(fitPaper, 30); }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) {
    b.addEventListener('click', function () { showTab(b.getAttribute('data-tab')); });
  });

  /* ------------------------------------------------------------------ *
   *  워드(.docx) 만들기 — 원본 양식 XML 치환
   * ------------------------------------------------------------------ */
  function childEls(node, localName) {
    var out = [];
    var kids = node.childNodes;
    for (var i = 0; i < kids.length; i++) {
      var n = kids[i];
      if (n.nodeType === 1 && n.localName === localName) { out.push(n); }
    }
    return out;
  }
  function descendants(node, localName) {
    return Array.prototype.slice.call(node.getElementsByTagNameNS(W_NS, localName));
  }
  function wEl(doc, tag) { return doc.createElementNS(W_NS, 'w:' + tag); }

  function setParagraphText(p, text) {
    var doc = p.ownerDocument;
    var runs = descendants(p, 'r');
    var rPr = runs.length ? childEls(runs[0], 'rPr')[0] : null;
    var rPrClone = rPr ? rPr.cloneNode(true) : null;
    runs.forEach(function (r) { p.removeChild(r); });
    if (text !== null && text !== undefined && text !== '') {
      var r = wEl(doc, 'r');
      if (rPrClone) { r.appendChild(rPrClone); }
      var t = wEl(doc, 't');
      t.setAttribute('xml:space', 'preserve');
      t.textContent = text;
      r.appendChild(t);
      p.appendChild(r);
    }
  }

  function fillCell(cell, lines) {
    var doc = cell.ownerDocument;
    var paras = childEls(cell, 'p');
    if (!paras.length) { return; }
    var proto = paras[0];
    var pPr = childEls(proto, 'pPr')[0];
    var pPrClone = pPr ? pPr.cloneNode(true) : null;
    var runs = descendants(proto, 'r');
    var rPr = runs.length ? childEls(runs[0], 'rPr')[0] : null;
    var rPrClone = rPr ? rPr.cloneNode(true) : null;
    paras.forEach(function (p) { cell.removeChild(p); });
    var arr = (lines && lines.length) ? lines : [''];
    arr.forEach(function (line) {
      var p = wEl(doc, 'p');
      if (pPrClone) { p.appendChild(pPrClone.cloneNode(true)); }
      if (line !== '') {
        var r = wEl(doc, 'r');
        if (rPrClone) { r.appendChild(rPrClone.cloneNode(true)); }
        var t = wEl(doc, 't');
        t.setAttribute('xml:space', 'preserve');
        t.textContent = line;
        r.appendChild(t);
        p.appendChild(r);
      }
      cell.appendChild(p);
    });
  }

  /* 날짜 칸을 가로·세로 가운데 정렬 (원본 양식의 3~4행은 이미 가운데지만
     5~8행은 양쪽 정렬 + 첫줄 들여쓰기로 되어 있어 워드 결과도 가운데로 맞춥니다). */
  function centerCellParagraphs(cell) {
    var doc = cell.ownerDocument;
    childEls(cell, 'p').forEach(function (p) {
      var pPr = childEls(p, 'pPr')[0];
      if (!pPr) {
        pPr = wEl(doc, 'pPr');
        p.insertBefore(pPr, p.firstChild);
      }
      var ind = childEls(pPr, 'ind')[0];
      if (ind) { pPr.removeChild(ind); }
      var jc = childEls(pPr, 'jc')[0];
      if (!jc) {
        jc = wEl(doc, 'jc');
        var rPr = childEls(pPr, 'rPr')[0];
        if (rPr) { pPr.insertBefore(jc, rPr); } else { pPr.appendChild(jc); }
      }
      jc.setAttributeNS(W_NS, 'w:val', 'center');
    });
  }
  function centerCellVertically(cell) {
    var doc = cell.ownerDocument;
    var tcPr = childEls(cell, 'tcPr')[0];
    if (!tcPr) { return; }
    var va = childEls(tcPr, 'vAlign')[0];
    if (!va) {
      va = wEl(doc, 'vAlign');
      tcPr.appendChild(va);
    }
    va.setAttributeNS(W_NS, 'w:val', 'center');
  }

  /* 행 안의 글자 크기를 원본 본문 크기(11pt = 22 half-points)로 맞춥니다.
     원본 양식의 일부 셀은 12pt로 되어 있어 그대로 복제하면 크기가 달라집니다. */
  function normalizeRowSize(row, half) {
    ['sz', 'szCs'].forEach(function (tag) {
      descendants(row, tag).forEach(function (el) { el.setAttributeNS(W_NS, 'w:val', String(half)); });
    });
  }

  /* ------------------------------------------------------------------ *
   *  비고란(메모·사진) — 원본 표 디자인을 이어받아 워드를 만듭니다
   * ------------------------------------------------------------------ */
  var XMLNS_DECL = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"' +
    ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"' +
    ' xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"' +
    ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"' +
    ' xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"';
  var TC_BORDER = '<w:tcBorders>' +
    '<w:top w:val="single" w:sz="4" w:space="0" w:color="auto"/>' +
    '<w:left w:val="single" w:sz="4" w:space="0" w:color="auto"/>' +
    '<w:bottom w:val="single" w:sz="4" w:space="0" w:color="auto"/>' +
    '<w:right w:val="single" w:sz="4" w:space="0" w:color="auto"/>' +
    '</w:tcBorders>';
  var BODY_RPR = '<w:rPr><w:rFonts w:asciiTheme="majorHAnsi" w:eastAsiaTheme="majorHAnsi" w:hAnsiTheme="majorHAnsi" w:hint="eastAsia"/>' +
    '<w:b/><w:bCs/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr>';
  var CAP_RPR = '<w:rPr><w:rFonts w:eastAsiaTheme="minorHAnsi"/><w:sz w:val="16"/><w:szCs w:val="16"/></w:rPr>';

  /* 오른쪽 4열(비고·사진) 치수 — 원본 양식 기준 */
  var NOTE_COL_W = 1842;      // 4열 폭 (twips, 전체 10314의 17.86%)
  var NOTE_GRID3_W = 8472;    // 1~3열 합 (1809+1134+5529)
  var NOTE_IMG_W = 1024000;   // 사진 폭 (EMU, 약 1.12in — 4열 안쪽 1626tw 안에 들어감)

  function xesc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function parseXmlFragment(xml) {
    var d = new DOMParser().parseFromString('<root ' + XMLNS_DECL + '>' + xml + '</root>', 'application/xml');
    if (d.getElementsByTagName('parsererror').length) { throw new Error('비고란 서식을 만들지 못했습니다.'); }
    return d.documentElement;
  }
  function appendXml(parent, xml) {
    var frag = parseXmlFragment(xml);
    var doc = parent.ownerDocument;
    Array.prototype.slice.call(frag.childNodes).forEach(function (n) {
      if (n.nodeType === 1) { parent.appendChild(doc.importNode(n, true)); }
    });
  }

  function memoP(text) {
    var body = text ? ('<w:r>' + BODY_RPR + '<w:t xml:space="preserve">' + xesc(text) + '</w:t></w:r>') : '';
    return '<w:p><w:pPr><w:pStyle w:val="a3"/><w:spacing w:before="20" w:after="20"/><w:jc w:val="left"/>' + BODY_RPR + '</w:pPr>' + body + '</w:p>';
  }

  /* ---- 오른쪽 4열 비고·사진 칸 ---- */
  function noteHeadCellXml() {
    return '<w:tc><w:tcPr><w:tcW w:w="' + NOTE_COL_W + '" w:type="dxa"/>' + TC_BORDER +
      '<w:shd w:val="pct25" w:color="auto" w:fill="auto"/><w:vAlign w:val="center"/></w:tcPr>' +
      '<w:p><w:pPr><w:spacing w:before="0" w:after="0"/><w:jc w:val="center"/>' + BODY_RPR + '</w:pPr>' +
      '<w:r>' + BODY_RPR + '<w:t xml:space="preserve">' + xesc(SEC3_HEAD) + '</w:t></w:r></w:p></w:tc>';
  }

  function noteMergeCellXml() {
    return '<w:tc><w:tcPr><w:tcW w:w="' + NOTE_COL_W + '" w:type="dxa"/><w:vMerge/>' + TC_BORDER +
      '<w:vAlign w:val="top"/></w:tcPr>' +
      '<w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr></w:p></w:tc>';
  }

  function notePhotoXml(photo, rel) {
    var pw = Number(photo.w) || 4, ph = Number(photo.h) || 3;
    var ar = ph / pw;
    var cx = NOTE_IMG_W, cy = Math.max(1, Math.round(NOTE_IMG_W * ar));
    var out = '<w:p><w:pPr><w:spacing w:before="80" w:after="0"/><w:jc w:val="center"/></w:pPr>' +
      '<w:r>' + drawingXml(rel, cx, cy) + '</w:r></w:p>';
    if (photo.caption) {
      out += '<w:p><w:pPr><w:spacing w:before="0" w:after="80"/><w:jc w:val="center"/>' + CAP_RPR + '</w:pPr>' +
        '<w:r>' + CAP_RPR + '<w:t xml:space="preserve">' + xesc(photo.caption) + '</w:t></w:r></w:p>';
    } else {
      out += '<w:p><w:pPr><w:spacing w:before="0" w:after="80"/></w:pPr></w:p>';
    }
    return out;
  }

  /* 4열 첫 칸: vMerge 시작 + 비고 메모 + 사진들 */
  function noteCellXml(note, rels) {
    var out = '';
    var memo = String(note.memo == null ? '' : note.memo);
    if (memo) { textLines(memo).forEach(function (l) { out += memoP(l); }); }
    (note.photos || []).forEach(function (p, i) {
      if (!rels[i]) { return; }
      out += notePhotoXml(p, rels[i]);
    });
    if (!out) { out = '<w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr></w:p>'; }
    return '<w:tc><w:tcPr><w:tcW w:w="' + NOTE_COL_W + '" w:type="dxa"/><w:vMerge w:val="restart"/>' + TC_BORDER +
      '<w:vAlign w:val="top"/></w:tcPr>' + out + '</w:tc>';
  }

  /* XML 문자열 한 개를 현재 문서의 요소로 */
  function importXmlEl(doc, xml) {
    var frag = parseXmlFragment(xml);
    for (var i = 0; i < frag.childNodes.length; i++) {
      if (frag.childNodes[i].nodeType === 1) { return doc.importNode(frag.childNodes[i], true); }
    }
    return null;
  }

  /* 첫 칸의 gridSpan·tcW를 1~3열 폭으로 줄입니다. */
  function setGrid3(cell) {
    var tcPr = childEls(cell, 'tcPr')[0];
    if (!tcPr) { return; }
    var gs = childEls(tcPr, 'gridSpan')[0];
    if (gs) { gs.setAttributeNS(W_NS, 'w:val', '3'); } else {
      var g = wEl(cell.ownerDocument, 'gridSpan');
      g.setAttributeNS(W_NS, 'w:val', '3');
      var tw0 = childEls(tcPr, 'tcW')[0];
      if (tw0 && tw0.nextSibling) { tcPr.insertBefore(g, tw0.nextSibling); } else { tcPr.appendChild(g); }
    }
    var tw = childEls(tcPr, 'tcW')[0];
    if (tw) { tw.setAttributeNS(W_NS, 'w:w', String(NOTE_GRID3_W)); }
  }

  /* 그림 한 장(inline) — EMU 크기로 넣어 워드·한컴·Pages에서 넘치지 않게 합니다. */
  function drawingXml(rel, cxEmu, cyEmu) {
    return '<w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">' +
      '<wp:extent cx="' + cxEmu + '" cy="' + cyEmu + '"/>' +
      '<wp:effectExtent l="0" t="0" r="0" b="0"/>' +
      '<wp:docPr id="' + rel.docPr + '" name="' + xesc(rel.name) + '"/>' +
      '<wp:cNvGraphicFramePr><a:graphicFrameLocks noChangeAspect="1"/></wp:cNvGraphicFramePr>' +
      '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
      '<pic:pic><pic:nvPicPr><pic:cNvPr id="' + rel.docPr + '" name="' + xesc(rel.name) + '"/><pic:cNvPicPr/></pic:nvPicPr>' +
      '<pic:blipFill><a:blip r:embed="' + rel.rid + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>' +
      '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cxEmu + '" cy="' + cyEmu + '"/></a:xfrm>' +
      '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>' +
      '</a:graphicData></a:graphic></wp:inline></w:drawing>';
  }

  /* 사진을 워드 패키지(word/media)·관계(rels)·콘텐츠 타입에 등록합니다. */
  async function registerImages(zip, photos) {
    var out = [];
    var relsFile = zip.file('word/_rels/document.xml.rels');
    var relsXml = relsFile ? await relsFile.async('string') :
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>';
    var addRel = '';
    photos.forEach(function (p, i) {
      var n = i + 1;
      var name = 'report_img_' + n + '.jpg';
      var b64 = String(p.data || '').split(',')[1] || '';
      if (!b64) { throw new Error('사진 ' + n + '번째 데이터가 비어 있습니다.'); }
      zip.file('word/media/' + name, b64, { base64: true });
      var rid = 'rId' + (100 + n);
      addRel += '<Relationship Id="' + rid + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/' + name + '"/>';
      out.push({ rid: rid, name: name, docPr: 900 + n });
    });
    if (addRel) {
      relsXml = relsXml.replace('</Relationships>', addRel + '</Relationships>');
      zip.file('word/_rels/document.xml.rels', relsXml);
    }
    var ctFile = zip.file('[Content_Types].xml');
    if (ctFile) {
      var ctXml = await ctFile.async('string');
      var add = '';
      if (!/Extension="jpe?g"/i.test(ctXml)) { add += '<Default Extension="jpg" ContentType="image/jpeg"/>'; }
      if (!/Extension="jpeg"/i.test(ctXml)) { add += '<Default Extension="jpeg" ContentType="image/jpeg"/>'; }
      if (add) { zip.file('[Content_Types].xml', ctXml.replace('</Types>', add + '</Types>')); }
    }
    return out;
  }

  async function buildDocx() {
    if (typeof JSZip === 'undefined') { throw new Error('압축 라이브러리를 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.'); }
    var res = await fetch('template.docx', { cache: 'no-store' });
    if (!res.ok) { throw new Error('원본 양식(template.docx)을 불러오지 못했습니다 (' + res.status + ')'); }
    var buf = await res.arrayBuffer();
    var zip = await JSZip.loadAsync(buf);
    var f = zip.file('word/document.xml');
    if (!f) { throw new Error('원본 양식 안에 document.xml이 없습니다.'); }
    var xmlStr = await f.async('string');
    var doc = new DOMParser().parseFromString(xmlStr, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) { throw new Error('원본 양식의 XML을 읽지 못했습니다.'); }
    var tbls = doc.getElementsByTagNameNS(W_NS, 'tbl');
    if (!tbls.length) { throw new Error('원본 양식에서 표를 찾지 못했습니다.'); }
    var tbl = tbls[0];
    var rows = childEls(tbl, 'tr');
    if (rows.length < 16) { throw new Error('원본 양식의 표 구조가 예상과 다릅니다.'); }

    var wk = currentWeek();

    // 1) 제목 + 제출일
    var titleCells = childEls(rows[1], 'tc');
    var titleParas = titleCells.length ? childEls(titleCells[0], 'p') : [];
    if (titleParas[0]) { setParagraphText(titleParas[0], TITLE); }
    if (titleParas[1]) { setParagraphText(titleParas[1], '제출일: ' + fmtSubmit(wk.submit)); }

    // 2) 사역 내용 머리행: 1~3열 병합 + 4열 비고·사진 머리글
    var sec1Cells = childEls(rows[2], 'tc');
    if (sec1Cells.length) {
      setGrid3(sec1Cells[0]);
      rows[2].appendChild(importXmlEl(doc, noteHeadCellXml()));
    }

    // 3) 날짜별 사역 6행 + 오른쪽 비고·사진 열(11/24 행부터 표 끝까지 세로 병합)
    var note = wk.note;
    var photoRels = note.photos.length ? await registerImages(zip, note.photos) : [];
    for (var i = 0; i < 6; i++) {
      var row = rows[3 + i];
      if (!row) { continue; }
      var cells = childEls(row, 'tc');
      if (!cells.length) { continue; }
      fillCell(cells[0], [dateLabel(wk, i)]);
      centerCellParagraphs(cells[0]);
      centerCellVertically(cells[0]);
      if (cells[2]) { fillCell(cells[2], textLines(wk.days[i].text)); }
      if (cells[3]) {
        var nc = importXmlEl(doc, i === 0 ? noteCellXml(note, photoRels) : noteMergeCellXml());
        if (nc) { row.replaceChild(nc, cells[3]); }
      }
    }

    // 4) 주간 심방 내용 머리행: 1~3열만 병합하고 4열은 세로 병합을 이어 갑니다
    var sec2Cells = childEls(rows[9], 'tc');
    if (sec2Cells.length) {
      setGrid3(sec2Cells[0]);
      rows[9].appendChild(importXmlEl(doc, noteMergeCellXml()));
    }

    // 5) 심방 항목 행 + 빈 행 (각 행 4열은 vMerge continue)
    var itemTpl = rows[12].cloneNode(true);
    var blankTpl = rows[15].cloneNode(true);
    rows.slice(10).forEach(function (r) { tbl.removeChild(r); });
    wk.visits.forEach(function (v) {
      var r = itemTpl.cloneNode(true);
      normalizeRowSize(r, 22);
      var cs = childEls(r, 'tc');
      fillCell(cs[0], v.name ? [v.name] : ['']);
      if (cs[2]) { fillCell(cs[2], textLines(v.text)); }
      if (cs[3]) {
        var mc = importXmlEl(r.ownerDocument, noteMergeCellXml());
        if (mc) { r.replaceChild(mc, cs[3]); }
      }
      tbl.appendChild(r);
    });

    var blanks = blankRowCount(wk);
    for (var b = 0; b < blanks; b++) {
      var br = blankTpl.cloneNode(true);
      var bcs = childEls(br, 'tc');
      if (bcs[3]) {
        var bm = importXmlEl(br.ownerDocument, noteMergeCellXml());
        if (bm) { br.replaceChild(bm, bcs[3]); }
      }
      tbl.appendChild(br);
    }
    // 6) zip 다시 만들기
    try {
      doc.documentElement.setAttributeNS('http://www.w3.org/2000/xmlns/', 'xmlns:a', 'http://schemas.openxmlformats.org/drawingml/2006/main');
      doc.documentElement.setAttributeNS('http://www.w3.org/2000/xmlns/', 'xmlns:pic', 'http://schemas.openxmlformats.org/drawingml/2006/picture');
    } catch (e) { /* 직렬화할 때 자동으로 붙습니다 */ }
    var out = new XMLSerializer().serializeToString(doc);
    if (out.indexOf('<?xml') !== 0) {
      out = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n' + out;
    }
    zip.file('word/document.xml', out);
    return await zip.generateAsync({
      type: 'blob',
      mimeType: DOCX_MIME,
      compression: 'DEFLATE',
      compressionOptions: { level: 6 }
    });
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(url);
      if (a.parentNode) { a.parentNode.removeChild(a); }
    }, 5000);
  }

  var busy = false;
  async function saveDocx() {
    if (busy) { return; }
    busy = true;
    var btn = qs('#btnDocx');
    var btn2 = qs('#btnDocx2');
    var old = btn ? btn.textContent : '';
    if (btn) { btn.textContent = '만드는 중…'; }
    if (btn2) { btn2.disabled = true; }
    try {
      flushSave();
      var blob = await buildDocx();
      downloadBlob(blob, '사역보고서_' + currentWeek().submit + '.docx');
      toast('워드 파일을 만들었습니다. 다운로드 폴더를 확인해 주세요.');
    } catch (err) {
      toast('워드 저장 실패: ' + (err && err.message ? err.message : err));
    } finally {
      busy = false;
      if (btn) { btn.textContent = old; }
      if (btn2) { btn2.disabled = false; }
    }
  }
  qs('#btnDocx').addEventListener('click', saveDocx);
  qs('#btnDocx2').addEventListener('click', saveDocx);

  /* 인쇄 / PDF
     홈 화면에 추가한 웹앱(PWA standalone)이나 인앱 브라우저에서는 window.print()가
     브라우저 차원에서 막혀 반응이 없으므로, 직접 US Letter PDF 파일을 만들어 저장·공유합니다.
     일반 Safari 등 브라우저에서는 클릭 안에서 동기적으로 window.print()를 호출합니다. */
  var PDF_LIBS = {};
  var pdfBusy = false;
  var lastPdfBlob = null;
  var lastPdfName = '';

  function isStandaloneApp() {
    try {
      if (window.navigator && window.navigator.standalone === true) { return true; }
      if (window.matchMedia) {
        var qs = ['(display-mode: standalone)', '(display-mode: fullscreen)', '(display-mode: minimal-ui)'];
        for (var i = 0; i < qs.length; i++) {
          try { if (window.matchMedia(qs[i]).matches) { return true; } } catch (e) { /* 무시 */ }
        }
      }
      var ua = (navigator.userAgent || '');
      if (/KAKAOTALK|NAVER|FBAN|FBAV|Instagram|Line\//i.test(ua)) { return true; }
    } catch (e) { /* 무시 */ }
    return false;
  }

  function pdfLoadScript(key, url) {
    if (PDF_LIBS[key]) { return PDF_LIBS[key]; }
    PDF_LIBS[key] = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = url;
      s.async = true;
      s.onload = function () { resolve(true); };
      s.onerror = function () { delete PDF_LIBS[key]; reject(new Error('PDF 도구를 불러오지 못했습니다.')); };
      document.head.appendChild(s);
    });
    return PDF_LIBS[key];
  }

  function ensurePdfLibs() {
    var jobs = [];
    if (!window.html2canvas) { jobs.push(pdfLoadScript('h2c', '../teaching/vendor/html2canvas.min.js?v=1.4.1')); }
    if (!(window.jspdf && window.jspdf.jsPDF)) { jobs.push(pdfLoadScript('jspdf', '../teaching/vendor/jspdf.umd.min.js?v=2.5.2')); }
    return Promise.all(jobs).then(function () {
      if (!window.html2canvas || !(window.jspdf && window.jspdf.jsPDF)) {
        throw new Error('PDF 도구를 불러오지 못했습니다.');
      }
    });
  }

  function pdfInkRows(canvas) {
    var w = canvas.width;
    var h = canvas.height;
    var data = null;
    try {
      data = canvas.getContext('2d').getImageData(0, 0, w, h).data;
    } catch (e) { return null; }
    var ink = new Uint8Array(h);
    var stepX = w > 900 ? 2 : 1;
    for (var y = 0; y < h; y++) {
      var off = y * w * 4;
      for (var x = 0; x < w; x += stepX) {
        var p = off + x * 4;
        if (data[p] < 190 || data[p + 1] < 190 || data[p + 2] < 190) { ink[y] = 1; break; }
      }
    }
    return ink;
  }

  function pdfCutRow(inkRows, scale, pageH) {
    var h = inkRows.length;
    if (!h) { return h; }
    var minGap = Math.max(4, Math.round(5 * scale));
    var y = h - 1;
    while (y >= 0 && !inkRows[y]) { y--; }
    var lastInk = y;
    if (lastInk < 0 || lastInk < h - minGap) { return h; }
    var limit = Math.max(0, lastInk - Math.round(pageH * 0.55 * scale));
    var best = 0;
    var run = 0;
    for (var i = lastInk; i >= limit; i--) {
      if (!inkRows[i]) { run += 1; continue; }
      if (run >= minGap) { best = i + Math.round(run / 2); break; }
      run = 0;
    }
    return best || h;
  }

  function pdfCropCanvas(canvas, keepCssPx, pageW) {
    var scale = canvas.width / pageW;
    var h = Math.max(1, Math.min(canvas.height, Math.round(keepCssPx * scale)));
    if (h >= canvas.height - 1) { return canvas; }
    var out = document.createElement('canvas');
    out.width = canvas.width;
    out.height = h;
    try { out.getContext('2d').drawImage(canvas, 0, 0); } catch (e) { return canvas; }
    return out;
  }

  function openPdfModal(msg, ready) {
    var modal = qs('#pdfModal');
    var msgEl = qs('#pdfModalMsg');
    var shareBtn = qs('#pdfShareBtn');
    var dlBtn = qs('#pdfDownloadBtn');
    if (msgEl) { msgEl.textContent = msg; }
    if (shareBtn) { shareBtn.hidden = !ready; }
    if (dlBtn) { dlBtn.hidden = !ready; }
    if (modal) { modal.hidden = false; }
  }
  function closePdfModal() {
    var modal = qs('#pdfModal');
    if (modal) { modal.hidden = true; }
  }
  if (qs('#pdfModalClose')) { qs('#pdfModalClose').addEventListener('click', closePdfModal); }
  if (qs('#pdfModal')) {
    qs('#pdfModal').addEventListener('click', function (e) {
      if (e.target === qs('#pdfModal')) { closePdfModal(); }
    });
  }
  if (qs('#pdfShareBtn')) {
    qs('#pdfShareBtn').addEventListener('click', function () {
      if (!lastPdfBlob) { return; }
      var file = null;
      try { file = new File([lastPdfBlob], lastPdfName, { type: 'application/pdf' }); } catch (e) { file = null; }
      var canShare = false;
      if (file && navigator.share && navigator.canShare) {
        try { canShare = navigator.canShare({ files: [file] }); } catch (e) { canShare = false; }
      }
      if (canShare) {
        navigator.share({ files: [file], title: lastPdfName }).then(function () {
          toast('PDF를 내보냈습니다.');
          closePdfModal();
        }, function (err) {
          if (err && err.name === 'AbortError') { return; }
          downloadBlob(lastPdfBlob, lastPdfName);
          toast('PDF 파일을 내려받았습니다.');
        });
      } else {
        downloadBlob(lastPdfBlob, lastPdfName);
        toast('PDF 파일을 내려받았습니다.');
      }
    });
  }
  if (qs('#pdfDownloadBtn')) {
    qs('#pdfDownloadBtn').addEventListener('click', function () {
      if (!lastPdfBlob) { return; }
      downloadBlob(lastPdfBlob, lastPdfName);
      toast('PDF 파일을 내려받았습니다.');
    });
  }

  async function exportPdfDirect() {
    if (pdfBusy) { return; }
    pdfBusy = true;
    lastPdfBlob = null;
    lastPdfName = '사역보고서_' + currentWeek().submit + '.pdf';
    openPdfModal('PDF 도구를 준비하고 있습니다…', false);
    var host = null;
    try {
      await ensurePdfLibs();
      openPdfModal('보고서 페이지를 PDF로 만드는 중입니다…', false);

      var pageW = 720; /* 7.5in at 96dpi (US Letter 8.5in - 좌우 여백 0.5in×2) */
      var pageH = 960; /* 10.0in at 96dpi (US Letter 11in - 상하 여백 0.5in×2) */
      host = document.createElement('div');
      host.className = 'pdf-export-host';
      var paperClone = qs('#paper').cloneNode(true);
      paperClone.removeAttribute('id');
      var tbl = paperClone.querySelector('table');
      if (tbl) { tbl.removeAttribute('id'); }
      host.appendChild(paperClone);
      document.body.appendChild(host);

      var imgs = host.querySelectorAll('img');
      await Promise.all(Array.prototype.map.call(imgs, function (im) {
        if (im.complete) { return Promise.resolve(); }
        return new Promise(function (res) {
          im.onload = res;
          im.onerror = res;
          setTimeout(res, 2000);
        });
      }));

      var totalH = Math.ceil(paperClone.getBoundingClientRect().height) || 960;
      var canvases = [];
      var start = 0;
      var guard = 0;
      while (totalH - start > 4 && guard < 20) {
        guard += 1;
        var left = totalH - start;
        var lastPage = (left <= pageH);
        var hPx = lastPage ? (left + 40) : pageH;
        var sheet = document.createElement('div');
        sheet.className = 'pdf-export-sheet';
        sheet.style.cssText = 'position:relative;width:' + pageW + 'px;height:' + hPx + 'px;overflow:hidden;background:#fff;';
        var inner = document.createElement('div');
        inner.style.cssText = 'position:absolute;left:0;top:' + (-start) + 'px;width:' + pageW + 'px;background:#fff;';
        inner.appendChild(paperClone.cloneNode(true));
        sheet.appendChild(inner);
        document.body.appendChild(sheet);

        var canvas = null;
        try {
          canvas = await window.html2canvas(sheet, {
            scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false,
            width: pageW, height: hPx, windowWidth: 1024, windowHeight: 1200, scrollX: 0, scrollY: 0
          });
        } finally {
          if (sheet.parentNode) { sheet.parentNode.removeChild(sheet); }
        }

        var scale = canvas.width / pageW;
        var ink = pdfInkRows(canvas);
        var cutRow = canvas.height;
        if (ink) {
          if (lastPage) {
            var y2 = ink.length - 1;
            while (y2 >= 0 && !ink[y2]) { y2--; }
            cutRow = (y2 < 0) ? ink.length : Math.min(ink.length, y2 + Math.round(8 * scale));
          } else {
            cutRow = pdfCutRow(ink, scale, pageH);
          }
        }
        var keptCss = cutRow ? (cutRow / scale) : hPx;
        var cropped = pdfCropCanvas(canvas, Math.max(8, keptCss), pageW);
        var croppedInk = pdfInkRows(cropped);
        var hasInk = true;
        if (croppedInk) {
          hasInk = false;
          for (var r = 0; r < croppedInk.length; r++) { if (croppedInk[r]) { hasInk = true; break; } }
        }
        if (hasInk || !canvases.length) { canvases.push(cropped); }
        start += Math.max(8, keptCss);
      }

      var JsPDF = window.jspdf.jsPDF;
      var pdf = new JsPDF({ unit: 'mm', format: 'letter', orientation: 'portrait', compress: true });
      var leftMm = 12.7;
      var topMm = 12.7;
      var bwMm = 190.5; /* 7.5in */
      for (var i = 0; i < canvases.length; i++) {
        if (i) { pdf.addPage(); }
        var bhMm = canvases[i].height * (bwMm / canvases[i].width);
        pdf.addImage(canvases[i].toDataURL('image/jpeg', 0.95), 'JPEG', leftMm, topMm, bwMm, bhMm, 'p' + i, 'FAST');
      }
      lastPdfBlob = pdf.output('blob');
      openPdfModal('PDF(' + canvases.length + '쪽)가 준비되었습니다. 아래 버튼을 눌러 저장하거나 인쇄해 주세요.', true);
    } catch (err) {
      openPdfModal('PDF 만들기 실패: ' + (err && err.message ? err.message : err), false);
    } finally {
      if (host && host.parentNode) { host.parentNode.removeChild(host); }
      pdfBusy = false;
    }
  }

  function printReport() {
    flushSave();
    if (document.activeElement && document.activeElement.blur) { document.activeElement.blur(); }
    if (isStandaloneApp()) {
      exportPdfDirect();
      return;
    }
    document.title = '사역보고서_' + fmtSubmit(currentWeek().submit);
    window.print();
    setTimeout(function () { document.title = '사역보고서 · 유효석 목사'; }, 1500);
  }
  qs('#btnPrint').addEventListener('click', printReport);
  qs('#btnPrint2').addEventListener('click', printReport);

  /* ------------------------------------------------------------------ *
   *  이메일
   * ------------------------------------------------------------------ */
  function buildSubject() {
    var wk = currentWeek();
    return TITLE + ' (' + md(wk.days[0].date) + '~' + md(wk.days[5].date) + ')';
  }
  function buildBody() {
    var wk = currentWeek();
    var out = [];
    out.push(TITLE);
    out.push('제출일: ' + fmtSubmit(wk.submit) + '  (' + koreanRange(wk.days[0].date, wk.days[5].date) + ')');
    out.push('');
    out.push('■ ' + SEC1);
    wk.days.forEach(function (d) {
      var t = String(d.text || '').trim();
      out.push('· ' + md(d.date) + '(' + wdName(d.date) + ') ' + (t ? t.replace(/\n/g, ' / ') : '-'));
    });
    out.push('');
    out.push('■ ' + SEC2);
    var any = false;
    wk.visits.forEach(function (v) {
      var name = String(v.name || '').trim();
      var t = String(v.text || '').trim();
      if (!name && !t) { return; }
      any = true;
      out.push('· ' + (name || '(항목)'));
      if (t) { t.split('\n').forEach(function (l) { out.push('   ' + l); }); }
    });
    if (!any) { out.push('(없음)'); }

    var memo = String(wk.note.memo || '').trim();
    var photos = wk.note.photos.length;
    if (memo || photos) {
      out.push('');
      out.push('■ 비고');
      if (memo) { memo.split('\n').forEach(function (l) { out.push(l.trim() ? '· ' + l : ''); }); }
      if (photos) { out.push('(비고 사진 ' + photos + '장은 워드/PDF 파일에 포함)'); }
    }
    return out.join('\n');
  }

  function openMail() {
    var wk = currentWeek();
    qs('#mailTo').value = state.settings.to || '';
    qs('#mailCc').value = state.settings.cc || '';
    qs('#mailSubject').value = buildSubject();
    qs('#mailBody').value = buildBody();
    qs('#mailModal').hidden = false;
  }
  function closeMail() { qs('#mailModal').hidden = true; }
  qs('#btnMail').addEventListener('click', openMail);
  qs('#mailClose').addEventListener('click', closeMail);
  qs('#mailModal').addEventListener('click', function (e) {
    if (e.target === qs('#mailModal')) { closeMail(); }
  });
  function rememberRecipients() {
    state.settings.to = qs('#mailTo').value.trim();
    state.settings.cc = qs('#mailCc').value.trim();
    save();
  }
  qs('#mailTo').addEventListener('change', rememberRecipients);
  qs('#mailCc').addEventListener('change', rememberRecipients);

  qs('#copySubject').addEventListener('click', function () {
    copyText(qs('#mailSubject').value, '제목을 복사했습니다.');
  });
  qs('#copyBody').addEventListener('click', function () {
    copyText(qs('#mailBody').value, '본문을 복사했습니다.');
  });
  qs('#openMail').addEventListener('click', function () {
    rememberRecipients();
    var to = qs('#mailTo').value.trim();
    var cc = qs('#mailCc').value.trim();
    var subj = qs('#mailSubject').value;
    var body = qs('#mailBody').value.replace(/\n/g, '\r\n');
    var url = 'mailto:' + encodeURIComponent(to) + '?' +
      (cc ? 'cc=' + encodeURIComponent(cc) + '&' : '') +
      'subject=' + encodeURIComponent(subj) + '&body=' + encodeURIComponent(body);
    window.location.href = url;
  });

  function copyText(txt, okMsg) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { toast(okMsg); }, function () { fallbackCopy(txt, okMsg); });
    } else {
      fallbackCopy(txt, okMsg);
    }
  }
  function fallbackCopy(txt, msg) {
    var ta = document.createElement('textarea');
    ta.value = txt;
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try {
      document.execCommand('copy');
      toast(msg);
    } catch (e) {
      toast('복사하지 못했습니다. 내용을 직접 선택해 주세요.');
    }
    document.body.removeChild(ta);
  }

  /* ------------------------------------------------------------------ *
   *  JSON 백업 / 복원
   * ------------------------------------------------------------------ */
  function snapshot() {
    try {
      var keys = [];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf(LS_KEY + '-snapshot-') === 0) { keys.push(k); }
      }
      keys.sort();
      while (keys.length >= 3) { localStorage.removeItem(keys.shift()); }
      localStorage.setItem(LS_KEY + '-snapshot-' + Date.now(), JSON.stringify(state));
    } catch (e) { /* 저장 공간이 없으면 건너뜀 */ }
  }

  qs('#btnBackup').addEventListener('click', function () {
    flushSave();
    var blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    downloadBlob(blob, '사역보고서_백업_' + todayISO() + '.json');
    toast('백업 파일을 내려받았습니다.');
  });

  qs('#btnRestore').addEventListener('click', function () { qs('#fileRestore').click(); });
  qs('#fileRestore').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) { return; }
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var p = JSON.parse(String(reader.result));
        if (!p || typeof p !== 'object' || !p.weeks || typeof p.weeks !== 'object') {
          throw new Error('사역보고서 백업 파일이 아닙니다.');
        }
        snapshot();
        Object.keys(p.weeks).forEach(function (k) {
          state.weeks[k] = p.weeks[k];
          normalizeWeek(k);
        });
        if (p.settings && typeof p.settings === 'object') { state.settings = p.settings; }
        if (p.current && state.weeks[p.current]) { state.current = p.current; }
        if (!state.weeks[state.current]) { state.current = thisWeekStart(); }
        currentWeek();
        flushSave();
        renderAll();
        toast('백업을 복원했습니다 (' + Object.keys(p.weeks).length + '주). 복원 전 자료는 따로 보관했습니다.');
      } catch (err) {
        toast('복원 실패: ' + (err && err.message ? err.message : err));
      }
      e.target.value = '';
    };
    reader.readAsText(file);
  });

  /* ------------------------------------------------------------------ *
   *  토스트
   * ------------------------------------------------------------------ */
  var toastTimer = null;
  function toast(msg, ms) {
    var el = qs('#toast');
    if (!el) { return; }
    el.textContent = msg;
    el.hidden = false;
    if (toastTimer) { clearTimeout(toastTimer); }
    toastTimer = setTimeout(function () { el.hidden = true; }, Number(ms) > 0 ? Number(ms) : 3200);
  }

  /* ------------------------------------------------------------------ *
   *  시작
   * ------------------------------------------------------------------ */
  window.addEventListener('resize', function () { syncTopOffset(); fitPaper(); });
  window.addEventListener('orientationchange', function () { setTimeout(function () { syncTopOffset(); fitPaper(); }, 200); });
  window.addEventListener('beforeprint', function () {
    if (document.activeElement && document.activeElement.blur) { document.activeElement.blur(); }
  });

  loadSyncMeta();
  load();
  if (!applyFillHash()) { renderAll(); }
  cloudInit();
  setTimeout(fitPaper, 120);

  /* 앱을 켜 둔 상태에서 #fill= 링크를 다시 누른 경우 */
  window.addEventListener('hashchange', function () {
    if (String(location.hash || '').indexOf('#fill=') === 0) { applyFillHash(); }
  });
  if (window.ResizeObserver) {
    try {
      new ResizeObserver(function () { fitPaper(); }).observe(qs('#paperScroll'));
    } catch (e) { /* 무시 */ }
  }
})();
