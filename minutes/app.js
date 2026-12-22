/* 세리토스장로교회 · 사역자 회의록 (2026-12-22)
   — 브라우저 녹음(시작·일시정지·계속·종료) + 실시간 받아쓰기 미리보기
   — 녹음 종료 후 자동 받아쓰기·회의록 정리 (Apps Script 백엔드 또는 기기 로컬 Gemini 키, 없으면 로컬 정리 엔진)
   — 안건별 논의 · 결정사항 · 담당자·마감일 · 기도제목 5대 항목 편집
   — 지난 회의록 목록·검색·복사·공유·.md/.txt/JSON · US Letter 인쇄/PDF
   ※ API 키는 저장소에 없습니다. 앱 설정에서 입력한 키는 이 기기 브라우저 localStorage 에만 저장됩니다. */
(function () {
  'use strict';

  var LS_ITEMS = 'hm_minutes_items_v1';
  var LS_SET = 'hm_minutes_settings_v1';
  var LS_DRAFT = 'hm_minutes_draft_v1';
  /* 사역자 회의록 전용 Apps Script 웹앱 (프로젝트: CPC 사역자 회의록 백엔드 · heaven0115@gmail.com)
     ⚙️ 설정에서 이 기기에 다른 URL을 넣으면 그 값이 우선합니다. */
  var DEFAULT_API_URL = 'https://script.google.com/macros/s/AKfycbxiziO48kWyB-4pbDQlLz9VFFOOPxTvJtZvkeevuhvBqGYQkFchIDBXnCpixyqEDWGA/exec';
  var CATS = ['사역자', '4전도회', '9전도회', '기타'];
  var GEMINI_MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-flash-latest', 'gemini-3.1-flash-lite', 'gemini-3.8-flash'];
  var MAX_AUDIO_B64 = 18 * 1024 * 1024;

  var state = {
    tab: 'rec',
    items: [],
    settings: { apiUrl: '', geminiKey: '', defaultCategory: '사역자' },
    roomCat: '',
    draft: null,
    filter: 'all',
    search: '',
    unsaved: false,
    pipeBusy: false,
    pipeSteps: [],
    confirmResolve: null,
    rec: {
      status: 'idle',
      mediaRecorder: null,
      stream: null,
      chunks: [],
      mime: '',
      startedAt: 0,
      elapsedBefore: 0,
      timer: null,
      audioCtx: null,
      analyser: null,
      srcNode: null,
      raf: 0,
      meterFallback: false,
      liveFinal: '',
      liveInterim: '',
      recog: null,
      recogWanted: false,
      srDenied: false,
      blob: null,
      blobUrl: '',
      fileName: '',
      durationSec: 0,
      kind: ''
    }
  };
  var isEmbed = false;
  var el = {};
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
  var draftTimer = null;

  function $(id) { return document.getElementById(id); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function s_(v) { return String(v == null ? '' : v).replace(/\r\n/g, '\n').trim(); }
  function pad2(n) { n = String(n); return n.length < 2 ? '0' + n : n; }
  function uid() { return 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function getParam(k) {
    try { return new URLSearchParams(location.search).get(k) || ''; } catch (e) { return ''; }
  }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }

  /* ---------- 날짜·시간 ---------- */
  function todayStr(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function parseIso(iso) {
    var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  function fmtDateKor(iso) {
    var d = parseIso(iso);
    if (!d) return iso || '';
    var wd = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
    return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + wd + ')';
  }
  function fmtDateShort(iso) {
    var d = parseIso(iso);
    if (!d) return iso || '';
    var wd = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
    return d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate()) + ' (' + wd + ')';
  }
  function normDate(v) {
    if (!v) return '';
    var t = String(v).trim();
    var m = t.match(/(\d{4})\s*[.\-\/년]\s*(\d{1,2})\s*[.\-\/월]\s*(\d{1,2})/);
    if (m) return m[1] + '-' + pad2(m[2]) + '-' + pad2(m[3]);
    m = t.match(/^(\d{4})(\d{2})(\d{2})$/);
    if (m) return m[1] + '-' + m[2] + '-' + m[3];
    m = t.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
    if (m) return todayStr().slice(0, 4) + '-' + pad2(m[1]) + '-' + pad2(m[2]);
    m = t.match(/^(\d{1,2})\s*[.\-\/]\s*(\d{1,2})$/);
    if (m) return todayStr().slice(0, 4) + '-' + pad2(m[1]) + '-' + pad2(m[2]);
    return '';
  }
  function fmtTimer(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return h > 0 ? (pad2(h) + ':' + pad2(m) + ':' + pad2(s)) : (pad2(m) + ':' + pad2(s));
  }
  function fmtSize(bytes) {
    if (!bytes && bytes !== 0) return '';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + ' KB';
    return (bytes / 1024 / 1024).toFixed(1) + ' MB';
  }

  /* ---------- 문자열·따옴표 정규화 ---------- */
  function normalizeQuotes(t) {
    return String(t == null ? '' : t)
      .replace(/[\u2018\u2019\u201A\u201B\uFF07]/g, "'")
      .replace(/[\u201C\u201D\u201E\u201F\uFF02]/g, '"')
      .replace(/\u2026/g, '...')
      .replace(/\u00A0/g, ' ')
      .replace(/^\uFEFF/, '');
  }

  /* ---------- 데이터 ---------- */
  function blankMeeting(cat) {
    cat = cat || defaultCat();
    return {
      id: '', title: defaultTitle(cat), category: cat, date: todayStr(),
      attendees: '', summary: '',
      agenda: [{ title: '', body: '' }],
      decisions: [''],
      tasks: [{ owner: '', task: '', due: '' }],
      prayers: [''],
      transcript: '', durationSec: 0, createdAt: 0, updatedAt: 0, source: ''
    };
  }
  function defaultCat() { return state.roomCat || state.settings.defaultCategory || '사역자'; }
  function defaultTitle(cat) {
    if (!cat || cat === '사역자') return '사역자 회의록';
    if (cat === '기타') return '회의록';
    return cat + ' 회의록';
  }
  function isDefaultTitle(title, cat) {
    var t = String(title || '').trim();
    return !t || t === '사역자 회의록' || t === '회의록' || t === '4전도회 회의록' || t === '9전도회 회의록' || t === defaultTitle(cat);
  }
  function ensureLists(m) {
    if (!m) return m;
    if (!Array.isArray(m.agenda)) m.agenda = [];
    m.agenda = m.agenda.map(function (a) { return { title: s_(a && a.title), body: s_(a && a.body) }; });
    if (!Array.isArray(m.decisions)) m.decisions = [];
    m.decisions = m.decisions.map(s_);
    if (!Array.isArray(m.tasks)) m.tasks = [];
    m.tasks = m.tasks.map(function (t) { return { owner: s_(t && t.owner), task: s_(t && t.task), due: s_(t && t.due) }; });
    if (!Array.isArray(m.prayers)) m.prayers = [];
    m.prayers = m.prayers.map(s_);
    if (!m.category || CATS.indexOf(m.category) < 0) m.category = '기타';
    if (!m.date) m.date = todayStr();
    if (typeof m.title !== 'string') m.title = '';
    if (typeof m.attendees !== 'string') m.attendees = '';
    if (typeof m.summary !== 'string') m.summary = '';
    if (typeof m.transcript !== 'string') m.transcript = '';
    return m;
  }
  function hasAnyContent(m) {
    if (!m) return false;
    return !!(s_(m.title) || s_(m.attendees) || s_(m.transcript) || s_(m.summary) ||
      m.agenda.some(function (a) { return a.title || a.body; }) ||
      m.decisions.some(function (d) { return s_(d); }) ||
      m.tasks.some(function (t) { return t.owner || t.task || t.due; }) ||
      m.prayers.some(function (p) { return s_(p); }));
  }
  function ensureDraft() {
    if (!state.draft) state.draft = ensureLists(blankMeeting());
    return state.draft;
  }
  function loadItems() {
    try {
      var o = JSON.parse(lsGet(LS_ITEMS) || '[]');
      state.items = Array.isArray(o) ? o.map(function (m) { return ensureLists(m); }).filter(function (m) { return m && m.id; }) : [];
    } catch (e) { state.items = []; }
  }
  function saveItems() { lsSet(LS_ITEMS, JSON.stringify(state.items)); }
  function loadSettings() {
    try {
      var o = JSON.parse(lsGet(LS_SET) || '{}');
      if (o && typeof o === 'object') {
        state.settings.apiUrl = String(o.apiUrl || '').trim() || DEFAULT_API_URL;
        state.settings.geminiKey = String(o.geminiKey || '').trim();
        state.settings.defaultCategory = CATS.indexOf(o.defaultCategory) >= 0 ? o.defaultCategory : '사역자';
      }
    } catch (e) {}
  }
  function saveSettings() { lsSet(LS_SET, JSON.stringify(state.settings)); }
  function persistDraft() { if (state.draft) lsSet(LS_DRAFT, JSON.stringify(state.draft)); }
  function scheduleDraftSave() {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(persistDraft, 350);
  }
  function loadDraft() {
    try {
      var o = JSON.parse(lsGet(LS_DRAFT) || 'null');
      if (o && typeof o === 'object' && !Array.isArray(o)) return ensureLists(o);
    } catch (e) {}
    return null;
  }
  function hasAi() { return !!(state.settings.apiUrl || state.settings.geminiKey); }

  /* ---------- 토스트·모달 ---------- */
  var toastTimer = null;
  function toast(msg, isErr) {
    if (!el.toast) return;
    el.toast.textContent = msg;
    el.toast.style.background = isErr ? 'rgba(150,32,24,.95)' : 'rgba(23,32,51,.94)';
    el.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.hidden = true; }, isErr ? 4200 : 2600);
  }
  function openModal(html) {
    el.modalCard.innerHTML = html;
    el.modal.hidden = false;
    var f = el.modalCard.querySelector('input,textarea,select,button');
    if (f && !/data-modal-cancel|data-modal-close/.test(f.outerHTML || '')) { try { f.focus(); } catch (e) {} }
  }
  function closeModal() {
    el.modal.hidden = true;
    el.modalCard.innerHTML = '';
  }
  function uiConfirm(opts) {
    return new Promise(function (resolve) {
      state.confirmResolve = resolve;
      openModal(
        '<div class="modal-ico">' + esc(opts.icon || '❓') + '</div>' +
        '<h2 class="modal-title">' + esc(opts.title || '확인') + '</h2>' +
        '<p class="modal-desc">' + esc(opts.desc || '') + '</p>' +
        '<div class="modal-actions">' +
          '<button type="button" class="btn btn-ghost" data-modal-cancel>' + esc(opts.cancelText || '취소') + '</button>' +
          '<button type="button" class="btn ' + (opts.danger ? 'btn-danger' : 'btn-primary') + '" data-modal-ok>' + esc(opts.okText || '확인') + '</button>' +
        '</div>'
      );
    });
  }
  function answerConfirm(ok) {
    var r = state.confirmResolve;
    state.confirmResolve = null;
    closeModal();
    if (r) r(ok);
  }
  function uiAlert(opts) {
    openModal(
      '<div class="modal-ico">' + esc(opts.icon || 'ℹ️') + '</div>' +
      '<h2 class="modal-title">' + esc(opts.title || '') + '</h2>' +
      '<p class="modal-desc">' + esc(opts.desc || '') + '</p>' +
      '<div class="modal-actions"><button type="button" class="btn btn-primary" data-modal-ok>확인</button></div>'
    );
    state.confirmResolve = null;
  }
  function uiCopyModal(text) {
    openModal(
      '<div class="modal-ico">📋</div><h2 class="modal-title">복사할 내용</h2>' +
      '<p class="modal-desc">이 기기에서는 자동 복사가 막혀 있어요. 아래 글을 길게 눌러 모두 선택한 뒤 복사해 주세요.</p>' +
      '<textarea class="modal-copy-box" id="copy-fallback-text" readonly>' + esc(text) + '</textarea>' +
      '<div class="modal-actions"><button type="button" class="btn btn-primary" data-modal-ok>확인</button></div>'
    );
    state.confirmResolve = null;
    var box = $('copy-fallback-text');
    if (box) { setTimeout(function () { try { box.focus(); box.select(); } catch (e) {} }, 60); }
  }

  /* ---------- 복사·공유·저장 ---------- */
  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:0;left:-9999px;opacity:0;font-size:16px';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, text.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }
  function copyPlain(text, okMsg) {
    okMsg = okMsg || '복사했습니다. 카톡·문자에 붙여 넣어 공유하세요.';
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { toast(okMsg); }, function () {
        if (legacyCopy(text)) toast(okMsg); else uiCopyModal(text);
      });
      return;
    }
    if (legacyCopy(text)) toast(okMsg); else uiCopyModal(text);
  }
  function buildShareText(m, withSummary) {
    m = m || state.draft || blankMeeting();
    var L = [];
    L.push('🎙️ ' + (s_(m.title) || defaultTitle(m.category)));
    L.push('📅 ' + [m.category || '기타', fmtDateKor(m.date)].filter(Boolean).join(' · '));
    if (s_(m.attendees)) L.push('👥 참석: ' + s_(m.attendees));
    L.push('');
    if (withSummary !== false && s_(m.summary)) { L.push('■ 요약'); L.push(s_(m.summary)); L.push(''); }
    L.push('■ 안건별 논의');
    var ag = (m.agenda || []).filter(function (a) { return a && (s_(a.title) || s_(a.body)); });
    if (ag.length) {
      ag.forEach(function (a, i) {
        L.push((i + 1) + '. ' + (s_(a.title) || ('안건 ' + (i + 1))));
        if (s_(a.body)) s_(a.body).split('\n').forEach(function (ln) { L.push('   ' + ln); });
      });
    } else L.push('(없음)');
    L.push('');
    L.push('■ 결정사항');
    var dec = (m.decisions || []).filter(function (x) { return s_(x); });
    if (dec.length) dec.forEach(function (x) { L.push('• ' + s_(x)); }); else L.push('(없음)');
    L.push('');
    L.push('■ 담당자 · 마감일');
    var tk = (m.tasks || []).filter(function (t) { return t && (s_(t.owner) || s_(t.task) || s_(t.due)); });
    if (tk.length) tk.forEach(function (t) {
      var line = s_(t.owner) || '담당 미정';
      if (s_(t.task)) line += ' — ' + s_(t.task);
      if (s_(t.due)) line += ' (마감: ' + s_(t.due) + ')';
      L.push('• ' + line);
    }); else L.push('(없음)');
    L.push('');
    L.push('■ 기도제목');
    var pr = (m.prayers || []).filter(function (x) { return s_(x); });
    if (pr.length) pr.forEach(function (x) { L.push('🙏 ' + s_(x)); }); else L.push('(없음)');
    L.push('');
    L.push('— 세리토스장로교회 사역자 회의록');
    return L.join('\n');
  }
  function buildMarkdown(m) {
    m = m || state.draft || blankMeeting();
    var L = [];
    L.push('# ' + (s_(m.title) || defaultTitle(m.category)));
    L.push('');
    L.push('- **모임 분류**: ' + (m.category || '기타'));
    L.push('- **날짜**: ' + fmtDateKor(m.date));
    if (s_(m.attendees)) L.push('- **참석자**: ' + s_(m.attendees));
    L.push('');
    if (s_(m.summary)) { L.push('## 요약'); L.push(s_(m.summary)); L.push(''); }
    L.push('## 안건별 논의');
    var ag = (m.agenda || []).filter(function (a) { return a && (s_(a.title) || s_(a.body)); });
    if (ag.length) {
      ag.forEach(function (a, i) {
        L.push('### ' + (i + 1) + '. ' + (s_(a.title) || ('안건 ' + (i + 1))));
        if (s_(a.body)) L.push(s_(a.body));
        L.push('');
      });
    } else { L.push('(없음)'); L.push(''); }
    L.push('## 결정사항');
    var dec = (m.decisions || []).filter(function (x) { return s_(x); });
    if (dec.length) dec.forEach(function (x) { L.push('- ' + s_(x)); }); else L.push('- (없음)');
    L.push('');
    L.push('## 담당자 · 마감일');
    var tk = (m.tasks || []).filter(function (t) { return t && (s_(t.owner) || s_(t.task) || s_(t.due)); });
    if (tk.length) {
      L.push('| 담당자 | 할 일 | 마감일 |');
      L.push('| --- | --- | --- |');
      tk.forEach(function (t) { L.push('| ' + (s_(t.owner) || '-').replace(/\|/g, '\\|') + ' | ' + (s_(t.task) || '-').replace(/\|/g, '\\|') + ' | ' + (s_(t.due) || '-').replace(/\|/g, '\\|') + ' |'); });
    } else L.push('(없음)');
    L.push('');
    L.push('## 기도제목');
    var pr = (m.prayers || []).filter(function (x) { return s_(x); });
    if (pr.length) pr.forEach(function (x) { L.push('- ' + s_(x)); }); else L.push('- (없음)');
    L.push('');
    if (s_(m.transcript)) { L.push('## 전체 받아쓰기 원문'); L.push(''); L.push(s_(m.transcript)); L.push(''); }
    L.push('---');
    L.push('세리토스장로교회 · 사역자 회의록');
    return L.join('\n');
  }
  function fileBase(m) {
    var t = (s_(m.title) || defaultTitle(m.category)).replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, '_').slice(0, 40);
    return '회의록_' + (m.date || todayStr()) + '_' + t;
  }
  function downloadBlob(name, content, mime) {
    try {
      var blob = content instanceof Blob ? content : new Blob([content], { type: (mime || 'text/plain') + ';charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = name;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { try { document.body.removeChild(a); URL.revokeObjectURL(url); } catch (e) {} }, 1500);
    } catch (e) { toast('파일로 저장하지 못했습니다.', true); }
  }
  function shareDraft() {
    var m = ensureDraft();
    if (!hasAnyContent(m)) { toast('공유할 회의록 내용이 없습니다.', true); return; }
    var text = buildShareText(m);
    if (navigator.share) {
      navigator.share({ title: s_(m.title) || defaultTitle(m.category), text: text }).catch(function (e) {
        if (e && e.name === 'AbortError') return;
        copyPlain(text, '공유할 내용을 복사했습니다.');
      });
      return;
    }
    copyPlain(text, '공유할 내용을 복사했습니다.');
  }

  /* ---------- 인쇄 (US Letter) ---------- */
  function buildPrintHtml(m) {
    m = m || blankMeeting();
    var e = esc;
    var css =
      '@page{size:Letter;margin:0.5in}' +
      'html,body{margin:0;padding:0;background:#fff}' +
      'body{font-family:"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif;color:#111;font-size:11pt;line-height:1.55}' +
      '.pr-doc{width:7.5in;max-width:100%;margin:0 auto;padding:0}' +
      '.pr-doc h1{font-size:18pt;margin:0 0 2pt;letter-spacing:-.02em}' +
      '.pr-doc .pr-sub{font-size:10.5pt;color:#444;margin:0 0 2pt}' +
      '.pr-doc .pr-meta{font-size:10pt;color:#333;margin:4pt 0 10pt;border-bottom:1.5pt solid #1c3a6e;padding-bottom:6pt}' +
      '.pr-doc h2{font-size:12.5pt;color:#1c3a6e;margin:14pt 0 5pt;padding-bottom:2pt;border-bottom:.8pt solid #c9d3e6;break-after:avoid}' +
      '.pr-doc p{margin:0 0 4pt;white-space:pre-line}' +
      '.pr-doc ol,.pr-doc ul{margin:0 0 6pt;padding-left:18pt}' +
      '.pr-doc li{margin:0 0 3pt}' +
      '.pr-doc .pr-agenda-title{font-weight:700;margin:4pt 0 1pt}' +
      '.pr-doc table{width:100%;border-collapse:collapse;font-size:10pt;margin-bottom:6pt}' +
      '.pr-doc th,.pr-doc td{border:.8pt solid #9aa7bd;padding:4pt 6pt;text-align:left;vertical-align:top}' +
      '.pr-doc th{background:#eef3fc;color:#1c3a6e;font-weight:700}' +
      '.pr-doc .pr-foot{margin-top:16pt;padding-top:5pt;border-top:.8pt solid #c9d3e6;font-size:8.5pt;color:#666}' +
      '@media screen{body{background:#f4f6fb;padding:24px 14px}.pr-doc{background:#fff;padding:0.5in;box-shadow:0 4px 20px rgba(16,32,64,.12)}}' +
      '@media print{body{padding:0}.pr-doc{padding:0;box-shadow:none}}';
    var H = [];
    H.push('<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>' + e(s_(m.title) || '회의록') + '</title><style>' + css + '</style></head><body><div class="pr-doc">');
    H.push('<h1>' + e(s_(m.title) || defaultTitle(m.category)) + '</h1>');
    H.push('<p class="pr-sub">세리토스장로교회 · ' + e(m.category || '기타') + '</p>');
    H.push('<p class="pr-meta"><b>날짜</b> ' + e(fmtDateKor(m.date)) + (s_(m.attendees) ? '&nbsp;&nbsp;|&nbsp;&nbsp;<b>참석자</b> ' + e(s_(m.attendees)) : '') + '</p>');
    if (s_(m.summary)) { H.push('<h2>요약</h2><p>' + e(s_(m.summary)) + '</p>'); }
    H.push('<h2>안건별 논의</h2>');
    var ag = (m.agenda || []).filter(function (a) { return a && (s_(a.title) || s_(a.body)); });
    if (ag.length) {
      H.push('<ol>');
      ag.forEach(function (a) {
        H.push('<li><div class="pr-agenda-title">' + e(s_(a.title) || '안건') + '</div>' + (s_(a.body) ? '<p>' + e(s_(a.body)) + '</p>' : '') + '</li>');
      });
      H.push('</ol>');
    } else H.push('<p>(없음)</p>');
    H.push('<h2>결정사항</h2>');
    var dec = (m.decisions || []).filter(function (x) { return s_(x); });
    if (dec.length) { H.push('<ul>'); dec.forEach(function (x) { H.push('<li>' + e(s_(x)) + '</li>'); }); H.push('</ul>'); }
    else H.push('<p>(없음)</p>');
    H.push('<h2>담당자 · 마감일</h2>');
    var tk = (m.tasks || []).filter(function (t) { return t && (s_(t.owner) || s_(t.task) || s_(t.due)); });
    if (tk.length) {
      H.push('<table><thead><tr><th style="width:22%">담당자</th><th>할 일</th><th style="width:26%">마감일</th></tr></thead><tbody>');
      tk.forEach(function (t) { H.push('<tr><td>' + e(s_(t.owner) || '-') + '</td><td>' + e(s_(t.task) || '-') + '</td><td>' + e(s_(t.due) || '-') + '</td></tr>'); });
      H.push('</tbody></table>');
    } else H.push('<p>(없음)</p>');
    H.push('<h2>기도제목</h2>');
    var pr = (m.prayers || []).filter(function (x) { return s_(x); });
    if (pr.length) { H.push('<ul>'); pr.forEach(function (x) { H.push('<li>' + e(s_(x)) + '</li>'); }); H.push('</ul>'); }
    else H.push('<p>(없음)</p>');
    H.push('<p class="pr-foot">세리토스장로교회 사역자 회의록 · ' + e(todayStr()) + ' 출력 · US Letter(8.5×11in)</p>');
    H.push('</div></body></html>');
    return H.join('');
  }
  function printMinutes() {
    var m = ensureDraft();
    if (!hasAnyContent(m)) { toast('인쇄할 회의록 내용이 없습니다.', true); return; }
    var html = buildPrintHtml(m);
    var w = null;
    try { w = window.open('', '_blank'); } catch (e) { w = null; }
    if (w && w.document) {
      w.document.open(); w.document.write(html); w.document.close();
      try { w.focus(); } catch (e) {}
      setTimeout(function () { try { w.print(); } catch (e) {} }, 450);
      return;
    }
    // 팝업이 막힌 경우 이 화면에서 바로 인쇄 (US Letter @page)
    var m2 = html.match(/<body[^>]*>([\s\S]*)<\/body>/i);
    var style = html.match(/<style>([\s\S]*?)<\/style>/i);
    el.printRoot.innerHTML = '<style>' + (style ? style[1] : '') + '</style>' + (m2 ? m2[1] : '');
    setTimeout(function () { try { window.print(); } catch (e) {} }, 120);
  }

  /* =========================================================
     로컬 회의록 정리 엔진 (키·백엔드 없이도 5대 항목 구조화)
     ========================================================= */
  function splitSentences(text) {
    var out = [];
    String(text || '').split(/\n+/).forEach(function (line) {
      line = line.trim();
      if (!line) return;
      var parts = line.match(/[^.!?。]+[.!?。]*/g) || [line];
      parts.forEach(function (p) { p = p.trim(); if (p) out.push(p); });
    });
    return out;
  }
  function cleanDecision(s) {
    var t = String(s || '').trim().replace(/[.!?。]+$/, '').trim();
    t = t.replace(/\s*(?:했습니다|했음|합니다|입니다|이다|한다|함)$/, '');
    t = t.replace(/하기로\s*했$/, '하기로 함');
    t = t.replace(/기로\s*결정$/, '기로 결정');
    return t.trim();
  }
  function splitPrayerItems(p) {
    p = String(p || '').trim().replace(/^[,\s]+|[.\s]+$/g, '');
    if (!p) return [];
    var arr = p.split(/\s*,\s*|\s*·\s*|\s+및\s+|\s+그리고\s+|\s+(?:과|와)\s+/);
    if (arr.length === 1) arr = p.split(/(?:과|와)\s+/);
    return arr.map(function (x) { return x.replace(/^(?:그리고|또한|및)\s+/, '').trim(); })
      .filter(function (x) { return x.length >= 2 && x.length <= 80; });
  }
  function localOrganize(rawText, opts) {
    opts = opts || {};
    var text = normalizeQuotes(rawText).replace(/\r\n/g, '\n').trim();
    var out = { title: '', date: '', attendees: '', summary: '', agenda: [], decisions: [], tasks: [], prayers: [] };
    if (!text) return out;
    var today = opts.date || todayStr();
    var year = today.slice(0, 4);

    // 날짜
    var dm = text.match(/(\d{4})\s*년\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
    if (dm) out.date = dm[1] + '-' + pad2(dm[2]) + '-' + pad2(dm[3]);
    else {
      dm = text.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
      if (dm) out.date = year + '-' + pad2(dm[1]) + '-' + pad2(dm[2]);
      else if (/오늘/.test(text)) out.date = today;
    }

    // 제목
    var tm = text.match(/([가-힣A-Za-z0-9]{1,10})\s*회의\s*(?:를\s*)?(?:시작|시작하|입니다|였습니다|는|를)/);
    if (tm) out.title = (tm[1] + ' 회의').trim();
    if (!out.title && opts.category === '사역자' && /사역자/.test(text)) out.title = '사역자 회의';
    if (!out.title && opts.category && opts.category !== '기타') out.title = defaultTitle(opts.category);

    // 참석자
    var am = text.match(/참석자(?:들은|들은요|는|은|:)?\s*([^\n]+)/);
    if (am) {
      var namesRaw = am[1].split(/[.。]/)[0].replace(/(?:이십니다|입니다|입니다만)/g, '').trim();
      var names = namesRaw.split(/\s*(?:,|·|、|\/|\s와\s|\s과\s|\s및\s)\s*/)
        .map(function (n) { return n.replace(/^(?:그리고|또한)\s*/, '').trim(); })
        .filter(function (n) { return n && n.length <= 20; });
      out.attendees = names.join(', ');
    }

    // 문장 분류
    var sentences = splitSentences(text);
    var curAgenda = null;
    var lastDecision = '';
    var lastAgendaTitle = '';
    sentences.forEach(function (sent) {
      var t = sent.trim().replace(/^[-•·*]\s*/, '');
      var plain = t.replace(/[.!?。]+$/, '').trim();
      if (!plain) return;

      // 인사·진행 멘트
      if (/회의(?:를|가|는)?\s*(?:시작|시작하|열|진행)/.test(plain) && plain.length < 40) return;
      if (/^(?:네|예|자|그럼|그러면|감사합니다|수고하셨습니다)[,.\s!]/.test(plain) && plain.length < 14) return;
      if (/^참석자/.test(plain)) return;
      if (/^(?:오늘|지금)\s*\d{1,2}\s*월\s*\d{1,2}\s*일/.test(plain) && /회의/.test(plain) && plain.length < 45) return;

      // 기도제목
      if (/기도제목|위해\s*기도|위한\s*기도|기도\s*합시다|기도합니다|기도하겠습니다/.test(plain)) {
        var p = plain;
        var gi = p.search(/기도제목(?:은|는|:)?\s*/);
        if (gi >= 0) p = p.slice(gi).replace(/^기도제목(?:은|는|:)?\s*/, '');
        p = p.replace(/^(?:그리고|또한|끝으로|마지막으로)\s*/, '');
        p = p.replace(/\s*(?:을|를|이|가)?\s*위해\s*기도(?:\s*(?:합시다|합니다|하겠습니다|드립니다|드리겠습니다|합니다요|드려요))?$/, '');
        p = p.replace(/\s*등(?:이|을|도)?\s*위해\s*기도(?:\s*(?:합시다|합니다|하겠습니다|드립니다))?$/, '');
        p = p.replace(/\s*기도(?:합시다|합니다|하겠습니다|드립니다)$/, '').trim();
        var items = splitPrayerItems(p);
        if (items.length) { items.forEach(function (it) { out.prayers.push(it); }); return; }
        if (p && p.length <= 80) { out.prayers.push(p); return; }
      }

      // 담당자·마감일
      var hasDue = /(마감|까지)/.test(plain);
      var hasOwner = /(담당자|담당은|담당\s*[:：]|맡아|맡기로|책임)/.test(plain);
      if (hasDue && (hasOwner || /(담당|마감)/.test(plain))) {
        var owner = '', due = '';
        var om = plain.match(/담당자?(?:는|은|:)?\s*([가-힣A-Za-z0-9]{1,12}(?:님|목사|장로|권사|집사|전도사|형제|자매|팀|부|위원회|찬양대|부서|반))?/);
        if (om && om[1]) owner = om[1].trim();
        var dum = plain.match(/마감일?(?:은|는|:)?\s*(.+?)(?:까지)?(?:입니다|이다|입니다만|로)?$/);
        if (dum && dum[1]) due = dum[1].replace(/까지/g, '').replace(/(?:입니다|이다|입니다만|로)$/, '').trim();
        else { var dum2 = plain.match(/([^,\s][^,]*?\d{1,2}\s*월\s*\d{1,2}\s*일[^,]*?)(?:까지|까지입니다)/); if (dum2) due = dum2[1].replace(/까지/g, '').trim(); }
        var taskText = '';
        var tmatch = plain.match(/^(.+?)(?:은|는)\s*(?:담당|맡)/);
        if (tmatch && tmatch[1] && !/담당자?$/.test(tmatch[1].trim())) taskText = tmatch[1].trim();
        if (!taskText) taskText = lastDecision || lastAgendaTitle || '';
        if (owner || due) { out.tasks.push({ owner: owner, task: taskText, due: due }); return; }
      }

      // 결정사항
      if (/(결정|합의|승인|채택|하기로|기로\s*(?:했|정|함)|로\s*정했|로\s*정합|확정)/.test(plain)) {
        var d = cleanDecision(plain);
        if (d) { out.decisions.push(d); lastDecision = d; return; }
      }

      // 안건
      if (/안건/.test(plain) || /^(?:제\s*\d+\s*안건|안건\s*\d+|\d+[.)]\s*\S|첫째|둘째|셋째|넷째|다섯째|첫\s*번째|두\s*번째|세\s*번째|넷\s*번째)/.test(plain)) {
        var at = plain;
        if (/안건/.test(at)) at = at.replace(/^.*?안건(?:\s*\d+)?\s*(?:은|는|:)?\s*/, '');
        at = at.replace(/^(?:첫째|둘째|셋째|넷째|다섯째|첫\s*번째|두\s*번째|세\s*번째|넷\s*번째|제\s*\d+\s*안건|안건\s*\d+|\d+[.)])\s*[,.:：]?\s*/, '');
        at = at.replace(/\s*(?:입니다|이다|였습니다|에\s*대해|에\s*관한|을\s*논의|를\s*논의)$/, '').replace(/[.!?。]+$/, '').trim();
        if (at) { var n1a = { title: at, body: '' }; out.agenda.push(n1a); curAgenda = n1a; lastAgendaTitle = at; return; }
      }

      // 그 밖의 문장 → 현재 안건의 논의 내용
      if (curAgenda) curAgenda.body = curAgenda.body ? (curAgenda.body + ' ' + plain) : plain;
      else { var n2a = { title: '논의 사항', body: plain }; out.agenda.push(n2a); curAgenda = n2a; }
    });

    // 요약
    var parts = [];
    if (out.agenda.length) parts.push('안건 ' + out.agenda.length + '건');
    if (out.decisions.length) parts.push('결정 ' + out.decisions.length + '건');
    if (out.tasks.length) parts.push('담당 ' + out.tasks.length + '건');
    if (out.prayers.length) parts.push('기도제목 ' + out.prayers.length + '건');
    if (parts.length) {
      out.summary = '주요 안건: ' + (out.agenda[0] ? out.agenda[0].title : (out.title || '회의')) +
        (out.agenda[0] && out.agenda[0].body ? ' — ' + out.agenda[0].body.slice(0, 60) : '') +
        ' · ' + parts.join(' · ');
    }
    return out;
  }

  /* =========================================================
     녹음 (MediaRecorder) · 음량계 · 실시간 받아쓰기
     ========================================================= */
  function pickMime() {
    if (!window.MediaRecorder) return '';
    if (typeof MediaRecorder.isTypeSupported !== 'function') return '';
    var cands = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/mpeg'];
    for (var i = 0; i < cands.length; i++) {
      try { if (MediaRecorder.isTypeSupported(cands[i])) return cands[i]; } catch (e) {}
    }
    return '';
  }
  function extForMime(mime) {
    mime = String(mime || '').toLowerCase();
    if (mime.indexOf('mp4') >= 0) return 'm4a';
    if (mime.indexOf('mpeg') >= 0 || mime.indexOf('mp3') >= 0) return 'mp3';
    if (mime.indexOf('ogg') >= 0) return 'ogg';
    if (mime.indexOf('wav') >= 0) return 'wav';
    if (mime.indexOf('webm') >= 0) return 'webm';
    return 'webm';
  }
  function mimeForExt(name) {
    name = String(name || '').toLowerCase();
    if (/\.m4a$/.test(name)) return 'audio/mp4';
    if (/\.mp3$/.test(name)) return 'audio/mpeg';
    if (/\.wav$/.test(name)) return 'audio/wav';
    if (/\.ogg$/.test(name)) return 'audio/ogg';
    if (/\.webm$/.test(name)) return 'audio/webm';
    if (/\.mp4$/.test(name)) return 'audio/mp4';
    return 'audio/webm';
  }
  function speechSupported() { return !!SR; }
  function canRecord() { return !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }

  function recElapsed() {
    var r = state.rec;
    return r.elapsedBefore + (r.status === 'recording' && r.startedAt ? (Date.now() - r.startedAt) / 1000 : 0);
  }
  function startTimer() {
    var r = state.rec;
    if (r.timer) clearInterval(r.timer);
    el.recTimer.textContent = fmtTimer(Math.floor(recElapsed()));
    r.timer = setInterval(function () {
      el.recTimer.textContent = fmtTimer(Math.floor(recElapsed()));
    }, 200);
  }
  function stopTimer() { if (state.rec.timer) { clearInterval(state.rec.timer); state.rec.timer = null; } }

  function startMeter(stream) {
    var r = state.rec;
    stopMeter();
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC || !stream) throw new Error('no audio ctx');
      r.audioCtx = new AC();
      r.srcNode = r.audioCtx.createMediaStreamSource(stream);
      r.analyser = r.audioCtx.createAnalyser();
      r.analyser.fftSize = 256;
      r.srcNode.connect(r.analyser);
      var buf = new Uint8Array(r.analyser.frequencyBinCount);
      var tick = function () {
        if (state.rec.status !== 'recording' || !state.rec.analyser) return;
        state.rec.analyser.getByteFrequencyData(buf);
        var sum = 0;
        for (var i = 0; i < buf.length; i++) sum += buf[i];
        var avg = sum / buf.length;
        var pct = Math.min(100, Math.max(4, Math.round(avg * 2.6)));
        el.meterFill.style.width = pct + '%';
        state.rec.raf = requestAnimationFrame(tick);
      };
      tick();
    } catch (e) {
      r.meterFallback = true;
      el.meterFill.classList.add('is-fallback');
    }
  }
  function stopMeter() {
    var r = state.rec;
    if (r.raf) { try { cancelAnimationFrame(r.raf); } catch (e) {} r.raf = 0; }
    el.meterFill.classList.remove('is-fallback');
    el.meterFill.style.width = '0%';
    try { if (r.srcNode) r.srcNode.disconnect(); } catch (e) {}
    try { if (r.audioCtx && r.audioCtx.state !== 'closed') r.audioCtx.close(); } catch (e) {}
    r.audioCtx = null; r.analyser = null; r.srcNode = null; r.meterFallback = false;
  }

  function setLiveState(txt) { if (el.recLiveState) el.recLiveState.textContent = txt || ''; }
  function renderLive() {
    var r = state.rec;
    var fin = r.liveFinal || '';
    var it = r.liveInterim || '';
    var show = (r.status === 'recording' || r.status === 'paused') || !!fin || !!it;
    el.recLive.hidden = !show;
    if (!show) return;
    el.recLiveText.innerHTML = esc(fin) + (it ? '<span class="interim">' + esc(it) + '</span>' : '');
    el.recLiveText.scrollTop = el.recLiveText.scrollHeight;
  }
  function startRecognition() {
    if (!SR) return;
    try {
      var r = new SR();
      r.lang = 'ko-KR';
      r.continuous = true;
      r.interimResults = true;
      r.maxAlternatives = 1;
      r.onresult = function (ev) {
        var interim = '', fin = '';
        for (var i = ev.resultIndex; i < ev.results.length; i++) {
          var res = ev.results[i];
          if (!res) continue;
          if (res.isFinal) fin += res[0].transcript + ' ';
          else interim += res[0].transcript;
        }
        if (fin) state.rec.liveFinal += fin;
        state.rec.liveInterim = interim;
        setLiveState('듣는 중…');
        renderLive();
      };
      r.onerror = function (ev) {
        var err = ev && ev.error;
        if (err === 'not-allowed' || err === 'service-not-allowed') {
          state.rec.srDenied = true;
          state.rec.recogWanted = false;
          setLiveState('마이크 받아쓰기 권한이 없어요');
        } else if (err === 'no-speech' || err === 'aborted') {
          setLiveState('');
        } else {
          setLiveState('받아쓰기 일시 중단');
        }
      };
      r.onend = function () {
        if (state.rec.recogWanted && state.rec.status === 'recording' && !state.rec.srDenied) {
          setTimeout(function () {
            if (state.rec.recogWanted && state.rec.status === 'recording') startRecognition();
          }, 250);
        }
      };
      state.rec.recog = r;
      r.start();
      setLiveState('듣는 중…');
      renderLive();
    } catch (e) { state.rec.recog = null; }
  }
  function stopRecognition() {
    state.rec.recogWanted = false;
    try { if (state.rec.recog) state.rec.recog.stop(); } catch (e) {}
    state.rec.recog = null;
  }

  function setStatus(status, text) {
    el.recStage.setAttribute('data-status', status);
    el.recStatusText.textContent = text;
  }
  function updateRecUI() {
    var st = state.rec.status;
    el.recStage.setAttribute('data-status', st);
    el.btnStart.hidden = !(st === 'idle' || st === 'done');
    el.btnStart.textContent = st === 'done' ? '● 다시 녹음' : '● 녹음 시작';
    el.btnPause.hidden = st !== 'recording';
    el.btnResume.hidden = st !== 'paused';
    el.btnStop.hidden = !(st === 'recording' || st === 'paused');
    el.recCard.setAttribute('data-status', st);
    var labels = { idle: '녹음 준비', recording: '녹음 중…', paused: '일시정지됨', processing: '녹음을 마무리하는 중…', done: '녹음 완료' };
    el.recStatusText.textContent = labels[st] || '녹음 준비';
  }

  function cleanupStream() {
    var r = state.rec;
    try { if (r.stream) r.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} }); } catch (e) {}
    r.stream = null;
  }
  function resetPlayback() {
    var r = state.rec;
    if (r.blobUrl) { try { URL.revokeObjectURL(r.blobUrl); } catch (e) {} }
    r.blobUrl = ''; r.blob = null; r.fileName = ''; r.durationSec = 0; r.kind = '';
    el.audioEl.removeAttribute('src');
    try { el.audioEl.load(); } catch (e) {}
    el.recPlay.hidden = true;
    el.recPipe.hidden = true;
    el.btnPipeAi.hidden = true;
    state.pipeSteps = [];
  }
  function resetAllRecorder() {
    var r = state.rec;
    stopTimer(); stopMeter(); stopRecognition(); cleanupStream();
    try { if (r.mediaRecorder && r.mediaRecorder.state !== 'inactive') r.mediaRecorder.stop(); } catch (e) {}
    r.mediaRecorder = null; r.chunks = []; r.liveFinal = ''; r.liveInterim = '';
    r.elapsedBefore = 0; r.startedAt = 0; r.status = 'idle';
    el.recTimer.textContent = '00:00';
    el.recLive.hidden = true; el.recLiveText.innerHTML = '';
    resetPlayback();
    updateRecUI();
  }
  function updateFileInfo() {
    var r = state.rec;
    var bits = [];
    if (r.fileName) bits.push(r.kind === 'file' ? '📁 ' + r.fileName : '🎙️ ' + r.fileName);
    if (r.durationSec) bits.push(fmtTimer(r.durationSec));
    if (r.blob && r.blob.size) bits.push(fmtSize(r.blob.size));
    el.recFileInfo.textContent = bits.join(' · ');
  }
  function setupPlayback(blob, fileName, durationSec, kind) {
    var r = state.rec;
    if (r.blobUrl) { try { URL.revokeObjectURL(r.blobUrl); } catch (e) {} }
    r.blob = blob;
    r.fileName = fileName || ('meeting-' + todayStr() + '.' + extForMime(blob.type));
    r.blobUrl = URL.createObjectURL(blob);
    r.durationSec = durationSec || r.durationSec || 0;
    r.kind = kind || '';
    el.audioEl.src = r.blobUrl;
    el.audioEl.load();
    el.btnSaveAudio.href = r.blobUrl;
    el.btnSaveAudio.download = r.fileName;
    el.recPlay.hidden = false;
    updateFileInfo();
  }

  function startRecording() {
    if (!canRecord()) {
      toast('이 브라우저에서는 마이크 녹음을 지원하지 않아요. 「오디오 파일 불러오기」를 이용해 주세요.', true);
      return;
    }
    var r = state.rec;
    r.chunks = []; r.liveFinal = ''; r.liveInterim = '';
    r.srDenied = false; r.elapsedBefore = 0; r.startedAt = 0; r.durationSec = 0;
    resetPlayback();
    navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
    }).then(function (stream) {
      var mime = pickMime();
      var mr;
      try { mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream); }
      catch (e) {
        try { mr = new MediaRecorder(stream); }
        catch (e2) {
          try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e3) {}
          toast('녹음을 시작하지 못했습니다. 오디오 파일 불러오기를 이용해 주세요.', true);
          return;
        }
      }
      r.stream = stream;
      r.mediaRecorder = mr;
      r.mime = mr.mimeType || mime || 'audio/webm';
      mr.ondataavailable = function (ev) { if (ev.data && ev.data.size > 0) r.chunks.push(ev.data); };
      mr.onstop = function () { finalizeRecording(); };
      mr.onerror = function () { toast('녹음 중 문제가 생겼습니다.', true); };
      try { mr.start(1000); } catch (e) { try { mr.start(); } catch (e2) {} }
      r.status = 'recording';
      r.startedAt = Date.now();
      r.elapsedBefore = 0;
      updateRecUI();
      startTimer();
      startMeter(stream);
      r.recogWanted = true;
      if (SR) startRecognition(); else setLiveState('이 브라우저는 실시간 받아쓰기 미지원');
      renderLive();
    }, function (err) {
      var msg = '마이크를 사용할 수 없습니다.';
      if (err && err.name === 'NotAllowedError') msg = '마이크 권한이 꺼져 있어요. 브라우저 설정에서 마이크를 허용해 주세요.';
      else if (err && err.name === 'NotFoundError') msg = '마이크를 찾지 못했습니다.';
      toast(msg + ' 오디오 파일 불러오기도 됩니다.', true);
      setStatus('idle', '녹음 준비');
    });
  }
  function pauseRecording() {
    var r = state.rec;
    if (r.status !== 'recording' || !r.mediaRecorder) return;
    try { r.mediaRecorder.pause(); } catch (e) {}
    r.elapsedBefore = recElapsed();
    r.startedAt = 0;
    r.status = 'paused';
    stopTimer();
    stopRecognition();
    stopMeter();
    el.recTimer.textContent = fmtTimer(Math.floor(r.elapsedBefore));
    updateRecUI();
    setLiveState('일시정지됨');
  }
  function resumeRecording() {
    var r = state.rec;
    if (r.status !== 'paused' || !r.mediaRecorder) return;
    try { r.mediaRecorder.resume(); } catch (e) {}
    r.startedAt = Date.now();
    r.status = 'recording';
    startTimer();
    if (r.stream) startMeter(r.stream);
    r.recogWanted = true;
    if (SR) startRecognition();
    updateRecUI();
  }
  function stopRecording() {
    var r = state.rec;
    if (r.status !== 'recording' && r.status !== 'paused') return;
    if (r.status === 'recording') r.elapsedBefore = recElapsed();
    r.startedAt = 0;
    stopTimer();
    stopRecognition();
    stopMeter();
    r.status = 'processing';
    el.recTimer.textContent = fmtTimer(Math.floor(r.elapsedBefore));
    updateRecUI();
    try { if (r.mediaRecorder) r.mediaRecorder.stop(); } catch (e) { finalizeRecording(); }
  }
  function finalizeRecording() {
    var r = state.rec;
    if (r.status === 'done' || r.status === 'idle') return;
    var dur = Math.round(r.elapsedBefore || recElapsed());
    var mime = r.mime || (r.chunks[0] && r.chunks[0].type) || 'audio/webm';
    var blob = new Blob(r.chunks, { type: mime });
    cleanupStream();
    r.mediaRecorder = null;
    r.status = 'done';
    r.elapsedBefore = dur;
    r.startedAt = 0;
    updateRecUI();
    el.recTimer.textContent = fmtTimer(dur);
    el.recStatusText.textContent = '녹음 완료 · ' + fmtTimer(dur);
    setupPlayback(blob, 'meeting-' + todayStr() + '_' + (new Date().getHours() < 10 ? '0' : '') + new Date().getHours() + new Date().getMinutes() + '.' + extForMime(mime), dur, 'recording');

    var live = (r.liveFinal || '').trim();
    if (live) {
      var d = ensureDraft();
      d.transcript = live;
      d.durationSec = dur;
      el.transcriptInput.value = live;
      updateTranscriptCount();
      scheduleDraftSave();
    }
    if (hasAi()) {
      runAiPipeline();
    } else if (live) {
      localOrganizeFromText(live, true);
      showPipe('local');
    } else {
      showPipe('noai');
      el.transcriptInput.focus();
    }
  }

  function onAudioFile(ev) {
    var f = ev.target.files && ev.target.files[0];
    ev.target.value = '';
    if (!f) return;
    if (state.rec.status === 'recording' || state.rec.status === 'paused') { toast('먼저 녹음을 멈춰 주세요.', true); return; }
    if (f.size > 40 * 1024 * 1024) { toast('오디오 파일이 너무 큽니다(40MB 이하).', true); return; }
    resetAllRecorder();
    state.rec.blob = f;
    state.rec.mime = f.type || mimeForExt(f.name);
    state.rec.status = 'done';
    state.rec.chunks = [];
    setupPlayback(f, f.name || ('meeting.' + extForMime(state.rec.mime)), 0, 'file');
    updateRecUI();
    el.recStatusText.textContent = '오디오 파일을 불러왔습니다';
    // 길이 읽기
    try {
      var probe = new Audio();
      probe.preload = 'metadata';
      probe.onloadedmetadata = function () {
        if (isFinite(probe.duration)) { state.rec.durationSec = Math.round(probe.duration); updateFileInfo(); }
      };
      probe.src = state.rec.blobUrl;
    } catch (e) {}
    if (hasAi()) runAiPipeline();
    else { showPipe('noai-upload'); toast('오디오를 불러왔습니다. 받아쓰기 원문을 붙여넣고 「회의록으로 정리」를 눌러 주세요.'); }
  }

  /* =========================================================
     녹음 종료 후 자동 정리 파이프라인
     ========================================================= */
  function renderPipe() {
    el.recPipe.hidden = false;
    el.recPipeSteps.innerHTML = (state.pipeSteps || []).map(function (st) {
      var ico = st.state === 'done' ? '✅' : st.state === 'run' ? '⏳' : st.state === 'err' ? '⚠️' : st.state === 'skip' ? '○' : '○';
      return '<div class="pipe-step is-' + esc(st.state || 'skip') + '" data-pipe="' + esc(st.key) + '"><span class="ps-ico">' + ico + '</span><span>' + esc(st.label) + '</span></div>';
    }).join('');
  }
  function setPipe(steps, msg) {
    state.pipeSteps = steps || [];
    renderPipe();
    el.recPipeMsg.textContent = msg || '';
    el.btnPipeAi.hidden = true;
  }
  function setPipeStep(key, st) {
    (state.pipeSteps || []).forEach(function (x) { if (x.key === key) x.state = st; });
    renderPipe();
  }
  function setPipeMsg(msg) { el.recPipeMsg.textContent = msg || ''; }
  function showPipeActions(show) { el.btnPipeAi.hidden = !show; }
  function showPipe(mode) {
    if (mode === 'local') {
      setPipe([
        { key: 'local', label: '실시간 받아쓰기 결과를 5대 항목으로 정리했습니다 (로컬 정리 엔진)', state: 'done' }
      ], '받아쓰기 원문을 고친 뒤 「✨ 회의록으로 정리」를 다시 누르면 새 내용으로 정리됩니다. AI 받아쓰기를 쓰려면 ⚙️ 설정에서 연결하세요.');
    } else if (mode === 'noai') {
      setPipe([
        { key: 'stt', label: '자동 받아쓰기 — AI 연결 전 (⚙️ 설정에서 Apps Script URL 또는 Gemini 키 연결)', state: 'skip' },
        { key: 'local', label: '받아쓰기 원문을 붙여넣으면 로컬 정리 엔진이 5대 항목으로 정리합니다', state: 'skip' }
      ], '녹음이 끝났어요. 이 브라우저는 실시간 받아쓰기를 지원하지 않거나 결과가 비어 있습니다.\n받아쓰기 원문을 붙여넣고 「✨ 회의록으로 정리」를 눌러 주세요.');
    } else if (mode === 'noai-upload') {
      setPipe([
        { key: 'stt', label: '자동 받아쓰기 — AI 연결 전 (⚙️ 설정에서 Apps Script URL 또는 Gemini 키 연결)', state: 'skip' },
        { key: 'local', label: '받아쓰기 원문을 붙여넣으면 로컬 정리 엔진이 5대 항목으로 정리합니다', state: 'skip' }
      ], '오디오를 불러왔어요. AI로 받아쓰려면 ⚙️ 설정에서 Apps Script URL 또는 Gemini API 키를 연결해 주세요.');
    }
  }

  function geminiText(data) {
    try {
      var parts = data.candidates[0].content.parts || [];
      var buf = '';
      for (var i = 0; i < parts.length; i++) {
        var pt = parts[i] || {};
        if (pt.thought === true) continue;
        if (typeof pt.text === 'string') buf += pt.text;
      }
      return buf;
    } catch (e) { return ''; }
  }
  function parseJsonLoose(txt) {
    var t = String(txt || '').trim();
    if (!t) return null;
    try { return JSON.parse(t); } catch (e) {}
    t = t.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    try { return JSON.parse(t); } catch (e) {}
    var a = t.indexOf('{'), b = t.lastIndexOf('}');
    if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch (e) {} }
    return null;
  }
  function minutesPrompt(category, today) {
    return [
      '당신은 세리토스장로교회 사역 회의록 작성 도우미입니다.',
      '첨부된 오디오는 한국어 회의 녹음입니다. 회의 내용을 들은 그대로 받아쓰고(transcript), 아래 JSON 객체 하나로만 답하세요.',
      '참고: 오늘 날짜는 ' + today + '이고, 모임 분류는 "' + (category || '사역자') + '"입니다.',
      '',
      'JSON 키:',
      '- title: 회의 제목 (예: "사역자 회의")',
      '- date: 회의 날짜 YYYY-MM-DD (녹음에서 날짜를 말하면 그 날짜, 없으면 오늘)',
      '- attendees: 참석자 이름을 쉼표로 구분한 문자열',
      '- summary: 회의 전체를 2~3문장으로 요약',
      '- transcript: 전체 받아쓰기 원문 (말한 순서대로, 화자 구분이 들리면 "이름: ..." 형식, 들리지 않는 부분은 [불명확])',
      '- agenda: 안건별 논의 배열 [{ "title": "안건 제목", "body": "논의 내용을 자세히" }]',
      '- decisions: 결정사항 문자열 배열',
      '- tasks: 담당자·마감일 배열 [{ "owner": "담당자", "task": "할 일", "due": "마감일 (예: 12월 24일 수요일)" }]',
      '- prayers: 기도제목 문자열 배열',
      '',
      '규칙:',
      '1. 반드시 오디오에서 들린 내용만 쓰고 추측하지 마세요.',
      '2. agenda는 안건마다 title과 body를 충실히(사실·의견·근거·일정 포함) 적으세요.',
      '3. 비어 있는 항목은 빈 배열 [] 로 두세요.',
      '4. 설명 없이 JSON 객체 하나만 출력하세요.'
    ].join('\n');
  }
  function callBackend(p) {
    var url = (state.settings.apiUrl || '').trim();
    var ctrl = ('AbortController' in window) ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 180000);
    var opts = {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(p),
      redirect: 'follow'
    };
    if (ctrl) opts.signal = ctrl.signal;
    return fetch(url, opts).then(function (r) { return r.text(); }).then(function (txt) {
      clearTimeout(timer);
      var o;
      try { o = JSON.parse(normalizeQuotes(txt)); } catch (e) { throw new Error('서버 응답을 읽지 못했습니다.'); }
      if (o && o.ok === false) {
        var err = new Error(o.message || '요청을 처리하지 못했습니다.');
        err.code = o.code || '';
        throw err;
      }
      return o;
    }, function (e) {
      clearTimeout(timer);
      var msg = (e && e.name === 'AbortError') ? 'AI 응답이 오래 걸려 멈췄습니다. 다시 시도해 주세요.' : '네트워크 오류로 AI 서버에 연결하지 못했습니다.';
      var err2 = new Error(msg); err2.code = 'network'; throw err2;
    });
  }
  function callGeminiDirect(b64, mime) {
    var key = (state.settings.geminiKey || '').trim();
    var d = state.draft || {};
    var prompt = minutesPrompt(d.category, todayStr());
    var body = JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: prompt }, { inlineData: { mimeType: mime, data: b64 } }] }],
      generationConfig: { temperature: 0.2, maxOutputTokens: 8192, responseMimeType: 'application/json' }
    });
    var idx = 0;
    var lastErr = null;
    function next() {
      if (idx >= GEMINI_MODELS.length) {
        return Promise.reject(lastErr || Object.assign(new Error('Gemini 모델을 지금 사용할 수 없습니다. 잠시 후 다시 시도해 주세요.'), { code: 'gemini_error' }));
      }
      var model = GEMINI_MODELS[idx++];
      var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(key);
      return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body }).then(function (r) {
        return r.text().then(function (txt) {
          var o = {};
          try { o = JSON.parse(txt || '{}'); } catch (e) {}
          if (r.ok) {
            var parsed = parseJsonLoose(geminiText(o));
            if (parsed && typeof parsed === 'object') { parsed.ok = true; parsed.model = model; return parsed; }
            lastErr = Object.assign(new Error('AI 응답을 읽지 못했습니다.'), { code: 'parse_failed' });
            return next();
          }
          var emsg = (o && o.error && o.error.message) || ('HTTP ' + r.status);
          if (/API key not valid|API_KEY_INVALID/i.test(emsg)) {
            return Promise.reject(Object.assign(new Error('Gemini API 키가 올바르지 않습니다. 설정에서 확인해 주세요.'), { code: 'bad_api_key' }));
          }
          if (r.status === 404 || r.status === 400 || r.status === 429 || r.status >= 500) {
            lastErr = Object.assign(new Error(r.status === 429 ? '지금 사용량이 잠시 몰렸습니다. 1~2분 뒤 다시 시도해 주세요.' : ('Gemini 모델 사용 불가: ' + emsg)), { code: r.status === 429 ? 'rate_limit' : 'model_unavailable' });
            return next();
          }
          return Promise.reject(Object.assign(new Error(emsg), { code: 'gemini_error' }));
        });
      }, function () {
        lastErr = Object.assign(new Error('네트워크 오류로 Gemini에 연결하지 못했습니다.'), { code: 'network' });
        return next();
      });
    }
    return next();
  }

  function runAiPipeline() {
    var r = state.rec;
    var blob = r.blob;
    if (!blob) return;
    if (!hasAi()) { showPipe(r.kind === 'file' ? 'noai-upload' : 'noai'); return; }
    if (state.pipeBusy) return;
    state.pipeBusy = true;
    setPipe([
      { key: 'prep', label: '오디오 준비', state: 'run' },
      { key: 'stt', label: 'AI 받아쓰기 · 회의록 정리', state: 'skip' },
      { key: 'fill', label: '회의록 5대 항목에 채우기', state: 'skip' }
    ], 'AI가 녹음을 듣고 받아쓰는 중이에요… (1~2분 걸릴 수 있습니다)');
    var fr = new FileReader();
    fr.onload = function () {
      var b64 = String(fr.result || '');
      var ci = b64.indexOf(',');
      if (ci >= 0) b64 = b64.slice(ci + 1);
      if (b64.length > MAX_AUDIO_B64) {
        state.pipeBusy = false;
        setPipeStep('prep', 'err');
        setPipeMsg('오디오가 너무 길어요(약 13MB 초과). 나누어 녹음하거나 오디오를 압축해 주세요.');
        showPipeActions(true);
        return;
      }
      setPipeStep('prep', 'done');
      setPipeStep('stt', 'run');
      var mime = blob.type || r.mime || 'audio/webm';
      var d = ensureDraft();
      var p = (state.settings.apiUrl || '').trim()
        ? callBackend({ action: 'transcribeMinutes', audioBase64: b64, mimeType: mime, durationSec: r.durationSec || 0, category: d.category || '사역자', today: todayStr() })
        : callGeminiDirect(b64, mime);
      p.then(function (res) {
        state.pipeBusy = false;
        setPipeStep('stt', 'done');
        setPipeStep('fill', 'run');
        applyAiResult(res);
        setPipeStep('fill', 'done');
        var model = res && res.model ? (' · ' + res.model) : '';
        setPipeMsg('AI가 받아쓰고 정리한 회의록을 채웠습니다' + model + '. 내용을 확인하고 고친 뒤 「💾 저장」을 눌러 주세요.');
        showPipeActions(false);
        toast('AI 회의록 정리가 끝났습니다.');
      }).catch(function (err) {
        state.pipeBusy = false;
        var msg = (err && err.message) || 'AI 정리에 실패했습니다.';
        if (err && err.code === 'no_api_key') msg = '서버에 Gemini API 키가 아직 설정되지 않았어요. 관리자가 Apps Script 속성 GEMINI_API_KEY를 넣어야 동작합니다.';
        setPipeStep('stt', 'err');
        setPipeMsg(msg + '\n받아쓰기 원문을 붙여넣고 「✨ 회의록으로 정리」를 눌러도 됩니다.');
        showPipeActions(true);
      });
    };
    fr.onerror = function () {
      state.pipeBusy = false;
      setPipeStep('prep', 'err');
      setPipeMsg('오디오 파일을 읽지 못했습니다.');
      showPipeActions(true);
    };
    fr.readAsDataURL(blob);
  }

  function applyAiResult(res) {
    if (!res) return;
    var d = ensureDraft();
    if (res.transcript) {
      d.transcript = s_(res.transcript);
      el.transcriptInput.value = d.transcript;
    }
    if (s_(res.title)) d.title = s_(res.title);
    var nd = normDate(res.date);
    if (nd) d.date = nd;
    if (res.attendees) d.attendees = Array.isArray(res.attendees) ? res.attendees.join(', ') : s_(res.attendees);
    if (s_(res.summary)) d.summary = s_(res.summary);
    if (Array.isArray(res.agenda) && res.agenda.length) {
      d.agenda = res.agenda.map(function (a) {
        return { title: s_(a && (a.title || a.name)), body: s_(a && (a.body || a.detail || a.discussion || a.content)) };
      });
    }
    if (Array.isArray(res.decisions)) d.decisions = res.decisions.map(s_).filter(Boolean);
    if (Array.isArray(res.tasks)) {
      d.tasks = res.tasks.map(function (t) {
        return { owner: s_(t && (t.owner || t.who)), task: s_(t && (t.task || t.todo || t.what)), due: s_(t && (t.due || t.deadline || t.until)) };
      });
    }
    if (Array.isArray(res.prayers)) d.prayers = res.prayers.map(s_).filter(Boolean);
    if (!d.agenda.length) d.agenda = [{ title: '', body: '' }];
    if (!d.decisions.length) d.decisions = [''];
    if (!d.tasks.length) d.tasks = [{ owner: '', task: '', due: '' }];
    if (!d.prayers.length) d.prayers = [''];
    d.source = 'ai';
    if (state.rec.durationSec) d.durationSec = state.rec.durationSec;
    ensureLists(d);
    state.unsaved = true;
    renderEditor();
    scheduleDraftSave();
    updateTranscriptCount();
    scrollToEditor();
  }
  function localOrganizeFromText(text, auto) {
    var t = normalizeQuotes(text || '').trim();
    if (!t) { if (!auto) toast('받아쓰기 원문이 비어 있습니다. 먼저 녹음하거나 원문을 붙여넣어 주세요.', true); return; }
    var d = ensureDraft();
    var keepTitle = !isDefaultTitle(d.title, d.category) ? d.title : '';
    var r = localOrganize(t, { category: d.category, date: d.date || todayStr() });
    d.title = keepTitle || r.title || d.title || defaultTitle(d.category);
    if (r.date) d.date = r.date;
    if (r.attendees) d.attendees = r.attendees;
    if (r.summary) d.summary = r.summary;
    d.agenda = r.agenda.length ? r.agenda : (d.agenda && d.agenda.length ? d.agenda : [{ title: '', body: '' }]);
    d.decisions = r.decisions.length ? r.decisions : [''];
    d.tasks = r.tasks.length ? r.tasks : [{ owner: '', task: '', due: '' }];
    d.prayers = r.prayers.length ? r.prayers : [''];
    d.transcript = t;
    d.source = 'local';
    if (state.rec.durationSec) d.durationSec = state.rec.durationSec;
    ensureLists(d);
    state.unsaved = true;
    renderEditor();
    scheduleDraftSave();
    updateTranscriptCount();
    if (!auto) toast('5대 항목으로 정리했습니다. 내용을 확인하고 고쳐 주세요.');
    scrollToEditor();
  }
  function scrollToEditor() {
    if (el.editorCard.hidden) return;
    setTimeout(function () {
      try { el.editorCard.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
    }, 60);
  }

  /* =========================================================
     편집기
     ========================================================= */
  function renderRecCats() {
    var d = ensureDraft();
    el.recCats.innerHTML = CATS.map(function (c) {
      return '<button type="button" class="chip' + (d.category === c ? ' is-on' : '') + '" data-rec-cat="' + esc(c) + '">' + esc(c) + '</button>';
    }).join('');
  }
  function renderEditor() {
    var d = ensureDraft();
    el.editorCard.hidden = false;
    el.edTitle.value = d.title || '';
    el.edCat.value = CATS.indexOf(d.category) >= 0 ? d.category : '기타';
    el.edDate.value = d.date || '';
    el.edAttendees.value = d.attendees || '';
    if (d.summary) { el.edSummaryWrap.textContent = '요약: ' + d.summary; el.edSummaryWrap.hidden = false; }
    else { el.edSummaryWrap.hidden = true; }
    el.edTranscript.value = d.transcript || '';
    renderAgenda();
    renderDecisions();
    renderTasks();
    renderPrayers();
    el.btnDel.hidden = !d.id;
    el.edSavedState.textContent = d.id ? ('최초 저장 ' + fmtStamp(d.createdAt) + (d.updatedAt ? ' · 최근 수정 ' + fmtStamp(d.updatedAt) : '')) : '아직 저장되지 않음';
    if (state.unsaved && d.id) el.edSavedState.textContent = '⏳ 저장 전 변경사항 있음';
    renderRecCats();
    updateTranscriptMeta();
    schedulePostHeight();
  }
  function fmtStamp(ts) {
    if (!ts) return '';
    var d = new Date(ts);
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function updateTranscriptMeta() {
    var t = (state.draft && state.draft.transcript) || '';
    el.edTranscriptMeta.textContent = t ? (t.length + '자') : '';
  }
  function renderAgenda() {
    var a = state.draft.agenda || [];
    var has = a.some(function (x) { return x.title || x.body; });
    el.edAgenda.innerHTML = (has ? a : []).map(function (x, i) {
      return '<div class="ed-item" data-list="agenda" data-i="' + i + '">' +
        '<span class="ed-num">' + (i + 1) + '</span>' +
        '<div class="ed-body">' +
          '<input type="text" data-k="agenda" data-i="' + i + '" data-f="title" value="' + esc(x.title) + '" placeholder="안건 제목 (예: 성탄절 예배 준비)" autocomplete="off">' +
          '<textarea data-k="agenda" data-i="' + i + '" data-f="body" rows="2" placeholder="논의 내용을 자세히">' + esc(x.body) + '</textarea>' +
        '</div>' +
        '<button type="button" class="ed-del" data-del="agenda" data-i="' + i + '" aria-label="안건 삭제">✕</button>' +
      '</div>';
    }).join('') + (has ? '' : '<p class="ed-empty">아직 안건이 없습니다. 「＋ 안건 추가」로 넣어 주세요.</p>');
  }
  function renderDecisions() {
    var arr = state.draft.decisions || [];
    var has = arr.some(function (x) { return s_(x); });
    el.edDecisions.innerHTML = (has ? arr : []).map(function (x, i) {
      return '<div class="ed-item" data-list="decisions" data-i="' + i + '">' +
        '<span class="ed-num">•</span>' +
        '<div class="ed-body"><input type="text" data-k="decisions" data-i="' + i + '" value="' + esc(x) + '" placeholder="결정사항" autocomplete="off"></div>' +
        '<button type="button" class="ed-del" data-del="decisions" data-i="' + i + '" aria-label="결정사항 삭제">✕</button>' +
      '</div>';
    }).join('') + (has ? '' : '<p class="ed-empty">아직 결정사항이 없습니다.</p>');
  }
  function renderTasks() {
    var arr = state.draft.tasks || [];
    var has = arr.some(function (t) { return t.owner || t.task || t.due; });
    el.edTasks.innerHTML = (has ? arr : []).map(function (t, i) {
      return '<div class="ed-item" data-list="tasks" data-i="' + i + '">' +
        '<span class="ed-num">👤</span>' +
        '<div class="ed-task-row">' +
          '<input type="text" data-k="tasks" data-i="' + i + '" data-f="owner" value="' + esc(t.owner) + '" placeholder="담당자" autocomplete="off">' +
          '<input type="text" class="ed-task-task" data-k="tasks" data-i="' + i + '" data-f="task" value="' + esc(t.task) + '" placeholder="할 일" autocomplete="off">' +
          '<input type="text" data-k="tasks" data-i="' + i + '" data-f="due" value="' + esc(t.due) + '" placeholder="마감일" autocomplete="off">' +
        '</div>' +
        '<button type="button" class="ed-del" data-del="tasks" data-i="' + i + '" aria-label="담당 삭제">✕</button>' +
      '</div>';
    }).join('') + (has ? '' : '<p class="ed-empty">아직 정해진 담당·마감일이 없습니다.</p>');
  }
  function renderPrayers() {
    var arr = state.draft.prayers || [];
    var has = arr.some(function (x) { return s_(x); });
    el.edPrayers.innerHTML = (has ? arr : []).map(function (x, i) {
      return '<div class="ed-item" data-list="prayers" data-i="' + i + '">' +
        '<span class="ed-num">🙏</span>' +
        '<div class="ed-body"><input type="text" data-k="prayers" data-i="' + i + '" value="' + esc(x) + '" placeholder="기도제목" autocomplete="off"></div>' +
        '<button type="button" class="ed-del" data-del="prayers" data-i="' + i + '" aria-label="기도제목 삭제">✕</button>' +
      '</div>';
    }).join('') + (has ? '' : '<p class="ed-empty">아직 기도제목이 없습니다.</p>');
  }
  function markUnsaved() {
    state.unsaved = true;
    if (state.draft && state.draft.id) el.edSavedState.textContent = '⏳ 저장 전 변경사항 있음';
    scheduleDraftSave();
  }
  function renderListOf(kind) {
    if (kind === 'agenda') renderAgenda();
    else if (kind === 'decisions') renderDecisions();
    else if (kind === 'tasks') renderTasks();
    else if (kind === 'prayers') renderPrayers();
  }

  function updateTranscriptCount() {
    var t = (el.transcriptInput.value || '').trim();
    el.transcriptCount.textContent = t ? (t.length + '자') : '';
  }

  function saveToItems() {
    var d = ensureDraft();
    d.title = s_(el.edTitle.value) || defaultTitle(d.category);
    d.date = el.edDate.value || todayStr();
    d.attendees = s_(el.edAttendees.value);
    d.transcript = s_(el.edTranscript.value || el.transcriptInput.value);
    // 빈 줄은 정리하되 최소 1개는 남김
    if (!d.agenda.length) d.agenda = [{ title: '', body: '' }];
    if (!d.decisions.length) d.decisions = [''];
    if (!d.tasks.length) d.tasks = [{ owner: '', task: '', due: '' }];
    if (!d.prayers.length) d.prayers = [''];
    ensureLists(d);
    var now = Date.now();
    d.updatedAt = now;
    if (!d.createdAt) d.createdAt = now;
    if (!d.id) d.id = uid();
    if (state.rec.durationSec) d.durationSec = state.rec.durationSec;
    var idx = -1;
    for (var i = 0; i < state.items.length; i++) { if (state.items[i].id === d.id) { idx = i; break; } }
    var copy = JSON.parse(JSON.stringify(d));
    if (idx >= 0) state.items[idx] = copy; else state.items.unshift(copy);
    saveItems();
    persistDraft();
    state.unsaved = false;
    el.btnDel.hidden = false;
    el.edSavedState.textContent = '✅ 저장됨 ' + pad2(new Date().getHours()) + ':' + pad2(new Date().getMinutes());
    renderList(); updateCount();
    toast('회의록을 저장했습니다. 「지난 회의록」에서 다시 열어볼 수 있습니다.');
    schedulePostHeight();
  }
  function deleteCurrentDraft() {
    var d = ensureDraft();
    if (!d.id) { toast('저장된 회의록이 아닙니다.', true); return; }
    uiConfirm({ icon: '🗑️', title: '회의록 삭제', desc: '「' + (d.title || '회의록') + '」을(를) 삭제할까요?\n삭제하면 되돌릴 수 없습니다.', okText: '삭제', danger: true }).then(function (ok) {
      if (!ok) return;
      state.items = state.items.filter(function (m) { return m.id !== d.id; });
      saveItems();
      state.draft = ensureLists(blankMeeting(d.category));
      state.unsaved = false;
      el.transcriptInput.value = '';
      el.editorCard.hidden = true;
      lsDel(LS_DRAFT);
      renderList(); updateCount(); renderRecCats(); updateTranscriptCount();
      toast('삭제했습니다.');
    });
  }

  /* =========================================================
     지난 회의록
     ========================================================= */
  function updateCount() { el.tabCount.textContent = String(state.items.length); }
  function renderListFilters() {
    var opts = [{ k: 'all', l: '전체' }].concat(CATS.map(function (c) { return { k: c, l: c }; }));
    el.listFilters.innerHTML = opts.map(function (o) {
      return '<button type="button" class="chip' + (state.filter === o.k ? ' is-on' : '') + '" data-filter="' + esc(o.k) + '">' + esc(o.l) + '</button>';
    }).join('');
  }
  function listHay(m) {
    return [
      m.title, m.attendees, m.summary, m.transcript, m.category, m.date,
      (m.decisions || []).join(' '), (m.prayers || []).join(' '),
      (m.agenda || []).map(function (a) { return (a.title || '') + ' ' + (a.body || ''); }).join(' '),
      (m.tasks || []).map(function (t) { return (t.owner || '') + ' ' + (t.task || '') + ' ' + (t.due || ''); }).join(' ')
    ].join(' ').toLowerCase();
  }
  function emptyBox(title, sub) {
    return '<div class="empty"><strong>' + esc(title) + '</strong>' + esc(sub || '') + '</div>';
  }
  function renderList() {
    if (!el.list) return;
    renderListFilters();
    var q = (state.search || '').trim().toLowerCase();
    var sorted = state.items.slice().sort(function (a, b) {
      return String(b.date || '').localeCompare(String(a.date || '')) || ((b.updatedAt || 0) - (a.updatedAt || 0));
    });
    if (!sorted.length) {
      el.list.innerHTML = emptyBox('아직 저장된 회의록이 없습니다', '녹음하고 정리한 뒤 「💾 저장」을 누르면 여기에 차례로 쌓입니다.');
      return;
    }
    var out = sorted.filter(function (m) {
      if (state.filter !== 'all' && m.category !== state.filter) return false;
      if (!q) return true;
      return listHay(m).indexOf(q) >= 0;
    });
    if (!out.length) {
      el.list.innerHTML = emptyBox('찾는 회의록이 없습니다', '다른 검색어나 분류를 골라 보세요.');
      return;
    }
    el.list.innerHTML = out.map(function (m) {
      var cnt = [];
      if ((m.decisions || []).filter(function (x) { return s_(x); }).length) cnt.push('결정 ' + m.decisions.filter(function (x) { return s_(x); }).length);
      if ((m.tasks || []).filter(function (t) { return t.owner || t.task || t.due; }).length) cnt.push('담당 ' + m.tasks.filter(function (t) { return t.owner || t.task || t.due; }).length);
      if ((m.prayers || []).filter(function (x) { return s_(x); }).length) cnt.push('기도 ' + m.prayers.filter(function (x) { return s_(x); }).length);
      var prev = '';
      var ag0 = (m.agenda || []).filter(function (a) { return a && (a.title || a.body); })[0];
      if (ag0) prev = (ag0.title || '') + (ag0.body ? ' — ' + ag0.body : '');
      else if (m.summary) prev = m.summary;
      return '<article class="m-card" data-id="' + esc(m.id) + '">' +
        '<div class="m-card-top"><span class="badge cat-' + esc(m.category || '기타') + '">' + esc(m.category || '기타') + '</span><span class="m-date">' + esc(fmtDateShort(m.date)) + '</span></div>' +
        '<h3 class="m-title" data-act="open" data-id="' + esc(m.id) + '">' + esc(m.title || defaultTitle(m.category)) + '</h3>' +
        (m.attendees ? '<p class="m-sub">👥 참석: ' + esc(m.attendees) + '</p>' : '') +
        (prev ? '<p class="m-prev">' + esc(prev.slice(0, 180)) + '</p>' : '') +
        (cnt.length ? '<div class="m-stats">' + cnt.map(function (c) { return '<span class="m-stat">' + esc(c) + '</span>'; }).join('') + '</div>' : '') +
        '<div class="m-card-actions">' +
          '<button type="button" class="btn btn-primary" data-act="open" data-id="' + esc(m.id) + '">열기</button>' +
          '<button type="button" class="btn btn-ghost" data-act="copy" data-id="' + esc(m.id) + '">📋 복사</button>' +
          '<button type="button" class="btn btn-danger" data-act="del" data-id="' + esc(m.id) + '">🗑 삭제</button>' +
        '</div>' +
      '</article>';
    }).join('');
    schedulePostHeight();
  }
  function findItem(id) {
    for (var i = 0; i < state.items.length; i++) if (state.items[i].id === id) return state.items[i];
    return null;
  }
  function openItem(id) {
    var m = findItem(id);
    if (!m) { toast('회의록을 찾지 못했습니다.', true); return; }
    state.draft = ensureLists(JSON.parse(JSON.stringify(m)));
    state.unsaved = false;
    el.transcriptInput.value = state.draft.transcript || '';
    updateTranscriptCount();
    renderEditor();
    persistDraft();
    switchTab('rec');
    scrollToEditor();
  }
  function deleteItemById(id) {
    var m = findItem(id);
    if (!m) return;
    uiConfirm({ icon: '🗑️', title: '회의록 삭제', desc: '「' + (m.title || '회의록') + '」을(를) 삭제할까요?\n삭제하면 되돌릴 수 없습니다.', okText: '삭제', danger: true }).then(function (ok) {
      if (!ok) return;
      state.items = state.items.filter(function (x) { return x.id !== id; });
      saveItems();
      if (state.draft && state.draft.id === id) {
        state.draft.id = ''; state.draft.createdAt = 0;
        persistDraft();
      }
      renderList(); updateCount();
      toast('삭제했습니다.');
    });
  }

  /* =========================================================
     설정 · 백업 · 복원
     ========================================================= */
  function openSettings() {
    var st = state.settings;
    openModal(
      '<div class="modal-ico">⚙️</div><h2 class="modal-title">설정</h2>' +
      '<form class="modal-form" id="settings-form" autocomplete="off">' +
        '<label>모임 분류 기본값<select name="defaultCategory">' + CATS.map(function (c) { return '<option' + (st.defaultCategory === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></label>' +
        '<label>Apps Script 웹앱 URL (선택)<input type="url" name="apiUrl" value="' + esc(st.apiUrl) + '" placeholder="https://script.google.com/macros/s/…/exec"></label>' +
        '<label>내 Gemini API 키 (선택)<input type="password" name="geminiKey" value="' + esc(st.geminiKey) + '" placeholder="AIza…" autocomplete="off" spellcheck="false"></label>' +
        '<div class="modal-note">· <b>Gemini API 키</b>는 이 기기 브라우저(<b>localStorage</b>)에만 저장되고, 받아쓰기 요청 때만 Google Gemini로 전송됩니다. 저장소·서버에는 저장되지 않습니다.<br>' +
        '· <b>Apps Script URL</b>은 사역자 회의록 전용 서버가 기본으로 연결되어 있고, 주소 칸을 비우고 저장해도 기본 서버로 돌아옵니다. 서버 속성의 키를 쓰므로 여기에 키를 넣지 않아도 됩니다.<br>' +
        '· 실시간 받아쓰기: ' + (speechSupported() ? '이 브라우저 지원 ✓' : '이 브라우저는 미지원 — 녹음 후 AI 받아쓰기 또는 원문 붙여넣기') + '<br>' +
        '· 녹음·Gemini 받아쓰기를 쓰려면 HTTPS(GitHub Pages)로 열어야 합니다.</div>' +
        '<div class="modal-section"><h3>💾 백업 · 복원 (JSON)</h3>' +
          '<div class="btn-row" style="margin-top:0">' +
            '<button type="button" class="btn btn-ghost" id="btn-backup">JSON 백업 내려받기</button>' +
            '<button type="button" class="btn btn-ghost" id="btn-restore">JSON 가져오기</button>' +
          '</div>' +
        '</div>' +
        '<button type="submit" class="btn btn-primary btn-block">설정 저장</button>' +
        '<button type="button" class="btn btn-ghost btn-block" data-modal-close>닫기</button>' +
      '</form>'
    );
  }
  function saveSettingsForm(form) {
    state.settings.defaultCategory = CATS.indexOf(form.elements.defaultCategory.value) >= 0 ? form.elements.defaultCategory.value : '사역자';
    state.settings.apiUrl = String(form.elements.apiUrl.value || '').trim() || DEFAULT_API_URL;
    state.settings.geminiKey = String(form.elements.geminiKey.value || '').trim();
    saveSettings();
    closeModal();
    toast('설정을 저장했습니다.');
    if (state.draft && isDefaultTitle(state.draft.title, state.draft.category) && !state.roomCat) {
      state.draft.category = state.settings.defaultCategory;
      state.draft.title = defaultTitle(state.draft.category);
      renderRecCats();
      if (!el.editorCard.hidden) renderEditor();
      scheduleDraftSave();
    }
    if (state.rec.blob && hasAi() && !state.pipeBusy) showPipeActions(true);
  }
  function downloadBackup() {
    var payload = { app: 'hm-minutes', version: 1, exportedAt: new Date().toISOString(), items: state.items };
    downloadBlob('회의록_백업_' + todayStr() + '.json', JSON.stringify(payload, null, 2), 'application/json');
    toast('JSON 백업을 내려받았습니다.');
  }
  function openRestoreModal() {
    openModal(
      '<div class="modal-ico">📥</div><h2 class="modal-title">회의록 JSON 가져오기</h2>' +
      '<p class="modal-desc">다른 기기에서 백업한 JSON을 아래에 붙여넣거나 파일로 골라 주세요. 아이패드의 둥근 따옴표(“ ”)는 자동으로 바꿔 읽습니다.</p>' +
      '<textarea class="modal-copy-box" id="restore-text" placeholder="여기에 JSON 붙여넣기"></textarea>' +
      '<div class="btn-row">' +
        '<button type="button" class="btn btn-ghost" id="btn-restore-file">📄 파일 고르기</button>' +
        '<button type="button" class="btn btn-primary" id="btn-restore-apply">가져오기</button>' +
      '</div>' +
      '<p class="msg" id="restore-msg"></p>' +
      '<button type="button" class="btn btn-ghost btn-block" data-modal-close>닫기</button>'
    );
  }
  function importJsonText(txt) {
    var msg = $('restore-msg');
    try {
      var t = normalizeQuotes(String(txt || '')).trim();
      if (!t) throw new Error('가져올 JSON이 비어 있습니다.');
      var o;
      try { o = JSON.parse(t); } catch (e) {
        var a = t.indexOf('['), b = t.lastIndexOf(']');
        if (a >= 0 && b > a) { try { o = JSON.parse(t.slice(a, b + 1)); } catch (e2) { throw new Error('JSON 형식을 읽지 못했습니다.'); } }
        else throw new Error('JSON 형식을 읽지 못했습니다.');
      }
      var arr = Array.isArray(o) ? o : (o && Array.isArray(o.items) ? o.items : (o && o.id ? [o] : null));
      if (!arr) throw new Error('회의록 목록(JSON)이 아닙니다.');
      var added = 0, updated = 0;
      arr.forEach(function (raw) {
        if (!raw || typeof raw !== 'object') return;
        var m = ensureLists(JSON.parse(JSON.stringify(raw)));
        if (!m.id) m.id = uid();
        if (!m.createdAt) m.createdAt = m.updatedAt || Date.now();
        if (!m.updatedAt) m.updatedAt = Date.now();
        var idx = -1;
        for (var i = 0; i < state.items.length; i++) if (state.items[i].id === m.id) { idx = i; break; }
        if (idx >= 0) {
          if ((m.updatedAt || 0) >= (state.items[idx].updatedAt || 0)) { state.items[idx] = m; updated++; }
        } else { state.items.unshift(m); added++; }
      });
      saveItems(); renderList(); updateCount();
      if (msg) { msg.className = 'msg ok'; msg.textContent = '가져왔습니다 · 새로 ' + added + '건, 갱신 ' + updated + '건'; }
      toast('회의록 ' + (added + updated) + '건을 가져왔습니다.');
      setTimeout(closeModal, 900);
    } catch (err) {
      if (msg) { msg.className = 'msg'; msg.textContent = (err && err.message) || '가져오지 못했습니다.'; }
    }
  }

  /* ---------- 임베드(소통방 iframe) 높이 알림 ---------- */
  var heightTimer = null;
  function schedulePostHeight() {
    if (!isEmbed) return;
    clearTimeout(heightTimer);
    heightTimer = setTimeout(postHeight, 180);
  }
  function postHeight() {
    if (!isEmbed) return;
    try {
      var h = Math.ceil(document.documentElement.scrollHeight) + 8;
      window.parent.postMessage({ type: 'hm-minutes-height', height: h }, '*');
    } catch (e) {}
  }

  /* ---------- 탭 ---------- */
  function switchTab(tab) {
    state.tab = tab === 'list' ? 'list' : 'rec';
    el.viewRec.hidden = state.tab !== 'rec';
    el.viewList.hidden = state.tab !== 'list';
    el.tabRec.classList.toggle('is-active', state.tab === 'rec');
    el.tabList.classList.toggle('is-active', state.tab === 'list');
    if (state.tab === 'list') renderList();
    schedulePostHeight();
  }

  /* =========================================================
     이벤트 연결
     ========================================================= */
  function cacheElements() {
    el.topbar = $('topbar');
    el.tabRec = $('tab-rec');
    el.tabList = $('tab-list');
    el.tabCount = $('tab-count');
    el.viewRec = $('view-rec');
    el.viewList = $('view-list');
    el.recCard = $('rec-card');
    el.recCats = $('rec-cats');
    el.recStage = $('rec-stage');
    el.recTimer = $('rec-timer');
    el.recStatusText = $('rec-status-text');
    el.meterFill = $('rec-meter-fill');
    el.btnStart = $('btn-rec-start');
    el.btnPause = $('btn-rec-pause');
    el.btnResume = $('btn-rec-resume');
    el.btnStop = $('btn-rec-stop');
    el.btnUpload = $('btn-upload');
    el.audioFile = $('audio-file');
    el.recLive = $('rec-live');
    el.recLiveState = $('rec-live-state');
    el.recLiveText = $('rec-live-text');
    el.recPlay = $('rec-play');
    el.audioEl = $('audio-el');
    el.recFileInfo = $('rec-file-info');
    el.btnSaveAudio = $('btn-save-audio');
    el.btnRecReset = $('btn-rec-reset');
    el.recPipe = $('rec-pipe');
    el.recPipeSteps = $('rec-pipe-steps');
    el.recPipeMsg = $('rec-pipe-msg');
    el.btnPipeAi = $('btn-pipe-ai');
    el.supportHint = $('rec-support-hint');
    el.transcriptInput = $('transcript-input');
    el.transcriptCount = $('transcript-count');
    el.btnOrganize = $('btn-organize');
    el.btnNewBlank = $('btn-new-blank');
    el.editorCard = $('editor-card');
    el.edTitle = $('ed-title');
    el.edCat = $('ed-cat');
    el.edDate = $('ed-date');
    el.edAttendees = $('ed-attendees');
    el.edSummaryWrap = $('ed-summary-wrap');
    el.edAgenda = $('ed-agenda');
    el.edDecisions = $('ed-decisions');
    el.edTasks = $('ed-tasks');
    el.edPrayers = $('ed-prayers');
    el.edTranscript = $('ed-transcript');
    el.edTranscriptMeta = $('ed-transcript-meta');
    el.edSavedState = $('ed-saved-state');
    el.btnSave = $('btn-save');
    el.btnCopy = $('btn-copy');
    el.btnShare = $('btn-share');
    el.btnMd = $('btn-md');
    el.btnTxt = $('btn-txt');
    el.btnPrint = $('btn-print');
    el.btnDel = $('btn-del');
    el.listSearch = $('list-search');
    el.listFilters = $('list-filters');
    el.list = $('list');
    el.printRoot = $('print-root');
    el.modal = $('modal');
    el.modalCard = $('modal-card');
    el.toast = $('toast');
    el.jsonFile = $('json-file');
    el.btnSettings = $('btn-settings');
  }

  function updateSupportHint() {
    var bits = [];
    if (canRecord()) bits.push('브라우저에서 바로 녹음할 수 있어요.');
    else bits.push('이 브라우저는 녹음을 지원하지 않아요 — 오디오 파일 불러오기를 쓰세요.');
    if (speechSupported()) bits.push('실시간 받아쓰기 지원 ✓');
    else bits.push('실시간 받아쓰기 미지원 — AI 받아쓰기 또는 원문 붙여넣기');
    el.supportHint.textContent = bits.join(' ');
  }

  function bindEvents() {
    el.tabRec.addEventListener('click', function () { switchTab('rec'); });
    el.tabList.addEventListener('click', function () { switchTab('list'); });
    el.btnSettings.addEventListener('click', openSettings);

    // 녹음
    el.btnStart.addEventListener('click', startRecording);
    el.btnPause.addEventListener('click', pauseRecording);
    el.btnResume.addEventListener('click', resumeRecording);
    el.btnStop.addEventListener('click', stopRecording);
    el.btnUpload.addEventListener('click', function () { el.audioFile.click(); });
    el.audioFile.addEventListener('change', onAudioFile);
    el.btnRecReset.addEventListener('click', function () {
      resetAllRecorder();
      toast('녹음을 지우고 처음부터 시작할 수 있습니다.');
    });
    el.btnPipeAi.addEventListener('click', function () { runAiPipeline(); });

    // 분류 칩 (녹음 카드)
    el.recCats.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-rec-cat]');
      if (!b) return;
      var c = b.getAttribute('data-rec-cat');
      var d = ensureDraft();
      var prevDefault = isDefaultTitle(d.title, d.category);
      d.category = c;
      if (prevDefault) d.title = defaultTitle(c);
      if (!el.editorCard.hidden) renderEditor(); else renderRecCats();
      scheduleDraftSave();
    });

    // 받아쓰기 원문
    el.transcriptInput.addEventListener('input', function () {
      var d = ensureDraft();
      d.transcript = el.transcriptInput.value;
      if (!el.editorCard.hidden) { el.edTranscript.value = d.transcript; updateTranscriptMeta(); }
      updateTranscriptCount();
      markUnsaved();
    });
    el.btnOrganize.addEventListener('click', function () {
      var txt = (el.transcriptInput.value || '').trim() || ((state.draft && state.draft.transcript) || '').trim();
      if (!txt) { toast('받아쓰기 원문이 비어 있습니다. 먼저 녹음하거나 원문을 붙여넣어 주세요.', true); return; }
      if (!el.transcriptInput.value.trim()) el.transcriptInput.value = txt;
      localOrganizeFromText(txt, false);
    });
    el.btnNewBlank.addEventListener('click', function () {
      if (!state.draft) state.draft = ensureLists(blankMeeting());
      state.unsaved = true;
      renderEditor();
      persistDraft();
      try { el.edTitle.focus(); el.edTitle.select(); } catch (e) {}
      scrollToEditor();
    });

    // 편집기 — 입력
    function onEditorInput(ev) {
      var t = ev.target;
      if (!t) return;
      var d = ensureDraft();
      var id = t.id;
      if (id === 'ed-title') d.title = t.value;
      else if (id === 'ed-cat') { var prevDef = isDefaultTitle(d.title, d.category); d.category = t.value; if (prevDef) { d.title = defaultTitle(d.category); el.edTitle.value = d.title; } renderRecCats(); }
      else if (id === 'ed-date') d.date = t.value;
      else if (id === 'ed-attendees') d.attendees = t.value;
      else if (id === 'ed-transcript') { d.transcript = t.value; el.transcriptInput.value = t.value; updateTranscriptCount(); updateTranscriptMeta(); }
      else if (t.dataset && t.dataset.k) {
        var k = t.dataset.k, i = Number(t.dataset.i), f = t.dataset.f;
        if (k === 'agenda' && d.agenda[i]) d.agenda[i][f] = t.value;
        else if (k === 'tasks' && d.tasks[i]) d.tasks[i][f] = t.value;
        else if ((k === 'decisions' || k === 'prayers') && typeof d[k][i] === 'string') d[k][i] = t.value;
      }
      markUnsaved();
    }
    el.editorCard.addEventListener('input', onEditorInput);
    el.editorCard.addEventListener('change', function (ev) {
      if (ev.target && (ev.target.id === 'ed-cat' || ev.target.id === 'ed-date')) onEditorInput(ev);
    });
    el.editorCard.addEventListener('click', function (ev) {
      var add = ev.target.closest('[data-add]');
      if (add) {
        var d = ensureDraft();
        var kind = add.getAttribute('data-add');
        if (kind === 'agenda') d.agenda.push({ title: '', body: '' });
        else if (kind === 'decision') d.decisions.push('');
        else if (kind === 'task') d.tasks.push({ owner: '', task: '', due: '' });
        else if (kind === 'prayer') d.prayers.push('');
        renderListOf(kind === 'decision' ? 'decisions' : kind === 'prayer' ? 'prayers' : kind === 'task' ? 'tasks' : 'agenda');
        var box = kind === 'agenda' ? el.edAgenda : kind === 'decision' ? el.edDecisions : kind === 'task' ? el.edTasks : el.edPrayers;
        var rows = box.querySelectorAll('.ed-item');
        if (rows.length) {
          var firstInput = rows[rows.length - 1].querySelector('input,textarea');
          if (firstInput) { try { firstInput.focus(); } catch (e) {} }
        }
        markUnsaved();
        schedulePostHeight();
        return;
      }
      var del = ev.target.closest('[data-del]');
      if (del) {
        var d2 = ensureDraft();
        var k2 = del.getAttribute('data-del'), i2 = Number(del.getAttribute('data-i'));
        if (k2 === 'agenda') d2.agenda.splice(i2, 1);
        else if (k2 === 'decisions') d2.decisions.splice(i2, 1);
        else if (k2 === 'tasks') d2.tasks.splice(i2, 1);
        else if (k2 === 'prayers') d2.prayers.splice(i2, 1);
        renderListOf(k2);
        markUnsaved();
        schedulePostHeight();
      }
    });

    // 편집기 — 저장·복사·공유·파일·인쇄·삭제
    el.btnSave.addEventListener('click', saveToItems);
    el.btnDel.addEventListener('click', deleteCurrentDraft);
    el.btnCopy.addEventListener('click', function () {
      if (!hasAnyContent(state.draft)) { toast('복사할 회의록 내용이 없습니다.', true); return; }
      copyPlain(buildShareText(state.draft));
    });
    el.btnShare.addEventListener('click', shareDraft);
    el.btnMd.addEventListener('click', function () {
      if (!hasAnyContent(state.draft)) { toast('저장할 회의록 내용이 없습니다.', true); return; }
      downloadBlob(fileBase(state.draft) + '.md', buildMarkdown(state.draft), 'text/markdown');
      toast('.md 파일로 저장했습니다.');
    });
    el.btnTxt.addEventListener('click', function () {
      if (!hasAnyContent(state.draft)) { toast('저장할 회의록 내용이 없습니다.', true); return; }
      downloadBlob(fileBase(state.draft) + '.txt', buildShareText(state.draft), 'text/plain');
      toast('.txt 파일로 저장했습니다.');
    });
    el.btnPrint.addEventListener('click', printMinutes);

    // 지난 회의록
    el.listSearch.addEventListener('input', function () {
      state.search = el.listSearch.value || '';
      renderList();
    });
    el.listFilters.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-filter]');
      if (!b) return;
      state.filter = b.getAttribute('data-filter');
      renderList();
    });
    el.list.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-act]');
      if (!b) return;
      var act = b.getAttribute('data-act'), id = b.getAttribute('data-id');
      if (act === 'open') openItem(id);
      else if (act === 'copy') { var m = findItem(id); if (m) copyPlain(buildShareText(m)); }
      else if (act === 'del') deleteItemById(id);
    });

    // 모달
    el.modal.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-modal-close]')) { if (state.confirmResolve) answerConfirm(false); else closeModal(); return; }
      if (ev.target.closest('[data-modal-cancel]')) { answerConfirm(false); return; }
      if (ev.target.closest('[data-modal-ok]')) { if (state.confirmResolve) answerConfirm(true); else closeModal(); return; }
      var b = ev.target.closest('button');
      if (!b) return;
      if (b.id === 'btn-backup') { downloadBackup(); return; }
      if (b.id === 'btn-restore') { openRestoreModal(); return; }
      if (b.id === 'btn-restore-file') { el.jsonFile.click(); return; }
      if (b.id === 'btn-restore-apply') { importJsonText(($('restore-text') || {}).value || ''); return; }
    });
    el.modal.addEventListener('submit', function (ev) {
      if (ev.target && ev.target.id === 'settings-form') { ev.preventDefault(); saveSettingsForm(ev.target); }
    });
    el.jsonFile.addEventListener('change', function (ev) {
      var f = ev.target.files && ev.target.files[0];
      ev.target.value = '';
      if (!f) return;
      var fr = new FileReader();
      fr.onload = function () { importJsonText(String(fr.result || '')); };
      fr.readAsText(f, 'utf-8');
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !el.modal.hidden) { if (state.confirmResolve) answerConfirm(false); else closeModal(); }
    });

    window.addEventListener('resize', schedulePostHeight);
    if (window.ResizeObserver) {
      try { new ResizeObserver(schedulePostHeight).observe(document.body); } catch (e) {}
    }
  }

  /* ---------- 초기화 ---------- */
  function init() {
    cacheElements();
    loadSettings();
    loadItems();
    var room = getParam('room').toLowerCase();
    if (room === 'cpc4') state.roomCat = '4전도회';
    else if (room === 'cpc9') state.roomCat = '9전도회';
    else if (room === 'staff') state.roomCat = '사역자';
    isEmbed = getParam('embed') === '1';
    if (isEmbed) document.body.classList.add('is-embed');

    bindEvents();
    updateSupportHint();

    var loaded = loadDraft();
    var showEditor = false;
    if (loaded && hasAnyContent(loaded)) { state.draft = loaded; showEditor = true; }
    else { state.draft = ensureLists(blankMeeting(defaultCat())); }
    ensureLists(state.draft);
    el.transcriptInput.value = state.draft.transcript || '';
    updateTranscriptCount();
    renderRecCats();
    renderEditor();
    if (!showEditor) {
      // 빈 회의록으로 시작할 때는 편집기를 접어 둡니다.
      el.editorCard.hidden = true;
    }
    renderList();
    updateCount();
    updateRecUI();
    setTabInitial();
    schedulePostHeight();
  }
  function setTabInitial() { switchTab('rec'); }

  /* 테스트·디버그용 최소 공개(비밀값 없음) */
  window.HMMinutes = {
    localOrganize: localOrganize,
    shareText: function () { return buildShareText(ensureDraft()); },
    markdown: function () { return buildMarkdown(ensureDraft()); },
    getDraft: function () { return JSON.parse(JSON.stringify(ensureDraft())); },
    getItems: function () { return JSON.parse(JSON.stringify(state.items)); },
    save: saveToItems,
    state: state
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
