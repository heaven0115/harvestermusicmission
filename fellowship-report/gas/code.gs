/**
 * 세리토스장로교회 · 전도회 모임 보고서 — 백엔드 (Google Apps Script)
 * 스프레드시트: CPC_전도회_모임보고서_DB
 * 배포: 웹앱 · 다음 사용자로 실행: 나 · 액세스 권한: 모든 사용자
 *
 * 공개 동작은 보고서 제출(submit)과 ping 뿐입니다.
 * 저장된 보고서의 목록·내용은 list, 열람 표시는 markRead, 삭제는 delete 이며
 * 모두 서버에서 관리자 코드가 맞을 때만 실행됩니다. (코드는 저장소에 없습니다)
 */
var SS_ID = '1GfMsI0m2i8ZiuFlECZI-GB_y3oJ5jv_G8SSxUH7e_ko';
var TZ = 'America/Los_Angeles';
var T_REPORTS = 'reports';
var T_SETTINGS = 'settings';

var HDR = ['id', 'submittedAt', 'fellowship', 'month', 'day', 'year', 'author', 'chair', 'secretary',
  'social', 'prayer', 'preacher', 'place', 'attendees', 'nextMeeting',
  'memberNews', 'plan', 'finance', 'etc', 'is_read', 'read_at'];

var MAX_JSON = 20000;

/* ================= 진입점 ================= */
function doGet(e) { return handle_((e && e.parameter) || {}); }
function doPost(e) { return handle_(parse_(e)); }

function handle_(p) {
  try {
    var action = String(p.action || 'ping');
    var out;
    switch (action) {
      case 'ping': out = apiPing_(); break;
      case 'submit': out = apiSubmit_(p); break;
      case 'list': out = apiList_(p); break;
      case 'markRead': out = apiMarkRead_(p); break;
      case 'delete': out = apiDelete_(p); break;
      case 'setup': out = apiSetup_(p); break;
      default: out = { ok: false, code: 'unknown_action', action: action };
    }
    return json_(out);
  } catch (err) {
    return json_({ ok: false, code: 'error', message: String((err && err.message) || err) });
  }
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function parse_(e) {
  try {
    if (e && e.postData && e.postData.contents) {
      var t = e.postData.contents;
      t = t.replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"'); // iOS 둥근 따옴표
      return JSON.parse(t);
    }
    return (e && e.parameter) || {};
  } catch (err) {
    return (e && e.parameter) || {};
  }
}

/* ================= 시트 ================= */
function ss_() { return SpreadsheetApp.openById(SS_ID); }

function reportsSheet_() {
  var ss = ss_();
  var sh = ss.getSheetByName(T_REPORTS);
  if (!sh) {
    sh = ss.insertSheet(T_REPORTS);
    sh.getRange(1, 1, 1, HDR.length).setValues([HDR]).setFontWeight('bold');
    sh.setFrozenRows(1);
    formatText_(sh);
  }
  return sh;
}

/* 시트가 "1월 11일" 같은 글자를 날짜로 바꿔 버리지 않도록 데이터 영역을 텍스트로 고정합니다. */
function formatText_(sh) {
  var rows = Math.max(sh.getMaxRows() - 1, 1);
  sh.getRange(2, 1, rows, HDR.length).setNumberFormat('@');
}

function settingsSheet_() {
  var ss = ss_();
  var sh = ss.getSheetByName(T_SETTINGS);
  if (!sh) {
    sh = ss.insertSheet(T_SETTINGS);
    sh.getRange(1, 1, 1, 2).setValues([['config', '{}']]);
  }
  return sh;
}

/* ================= 설정·관리자 코드 ================= */
function getCfg_() {
  var cfg = {};
  try {
    var raw = settingsSheet_().getRange('B1').getValue();
    if (raw) cfg = JSON.parse(String(raw)) || {};
  } catch (e) { cfg = {}; }
  return cfg;
}

function adminCode_() {
  var cfg = getCfg_();
  var code = String(cfg.adminCode || '').trim();
  if (!code) {
    try { code = String(PropertiesService.getScriptProperties().getProperty('ADMIN_CODE') || '').trim(); } catch (e) {}
  }
  return code;
}

function adminOk_(token) {
  var code = adminCode_();
  var t = String(token == null ? '' : token).trim();
  if (!code || !t) return false;
  return t === code;
}

function authFail_() {
  return { ok: false, code: 'auth', message: '관리자 코드가 맞지 않습니다.' };
}

/* ================= 유틸 ================= */
function nowStr_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }
function todayStr_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function s_(v, max) {
  var t = String(v == null ? '' : v).replace(/\r\n/g, '\n').trim();
  return max ? t.slice(0, max) : t;
}
function intOr_(v, min, max, dflt) {
  var n = parseInt(v, 10);
  if (isNaN(n) || n < min || n > max) return dflt;
  return n;
}
function gNum_(v) {
  var n = parseInt(String(v == null ? '' : v), 10);
  return (n >= 1 && n <= 9) ? n : 0;
}

/* ================= API ================= */
function apiPing_() {
  return { ok: true, ts: new Date().toISOString(), v: '1.0', title: '전도회 모임 보고서' };
}

function apiSubmit_(p) {
  var g = gNum_(p.g);
  if (!g) return { ok: false, code: 'bad_group', message: '전도회 번호(1~9)가 올바르지 않습니다.' };

  var d = p.data;
  if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { d = null; } }
  if (!d || typeof d !== 'object') return { ok: false, code: 'bad_data' };

  var data = {
    fellowship: g + '전도회',
    month: intOr_(d.month, 1, 12, 0) || '',
    day: intOr_(d.day, 1, 31, 0) || '',
    year: intOr_(d.year, 1900, 2100, 0) || '',
    author: s_(d.author, 30),
    chair: s_(d.chair, 30),
    secretary: s_(d.secretary, 30),
    social: s_(d.social, 80),
    prayer: s_(d.prayer, 80),
    preacher: s_(d.preacher, 120),
    place: s_(d.place, 160),
    attendees: s_(d.attendees, 80),
    nextMeeting: s_(d.nextMeeting, 120),
    memberNews: s_(d.memberNews, 900),
    plan: s_(d.plan, 1200),
    finance: s_(d.finance, 1200),
    etc: s_(d.etc, 900)
  };

  var filled = ['social', 'prayer', 'preacher', 'place', 'attendees', 'nextMeeting',
    'memberNews', 'plan', 'finance', 'etc'].filter(function (k) { return data[k]; });
  if (!filled.length) return { ok: false, code: 'empty', message: '보고서 내용을 한 칸 이상 적어 주세요.' };

  var blob = JSON.stringify(data);
  if (blob.length > MAX_JSON) return { ok: false, code: 'too_long', message: '내용이 너무 깁니다.' };

  var id = 'R' + Utilities.formatDate(new Date(), TZ, 'yyMMddHHmmss') +
    String(Math.floor(Math.random() * 900) + 100);
  var row = [id, nowStr_(), g + '전도회', data.month, data.day, data.year,
    data.author, data.chair, data.secretary,
    data.social, data.prayer, data.preacher, data.place, data.attendees, data.nextMeeting,
    data.memberNews, data.plan, data.finance, data.etc, 0, ''];
  // appendRow 는 UI 입력처럼 값을 해석해 "2026-12-05 17:54" 을 날짜로 바꿔 버립니다.
  // setValues (RAW) 로 적어 글자 그대로 보관합니다.
  var sh = reportsSheet_();
  var at = Math.max(sh.getLastRow() + 1, 2);
  sh.getRange(at, 1, 1, HDR.length).setValues([row]);
  return { ok: true, id: id, submittedAt: nowStr_() };
}

function apiSetup_(p) {
  if (!adminOk_(p.token)) return authFail_();
  formatText_(reportsSheet_());
  return { ok: true, msg: 'reports 시트를 텍스트 형식으로 정리했습니다.' };
}

/* 셀 값이 날짜로 들어와 있으면 사람이 읽는 글자로 돌려놓습니다. */
function cellStr_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd');
  return String(v == null ? '' : v);
}
function cellStamp_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, TZ, 'yyyy-MM-dd HH:mm:ss');
  return String(v == null ? '' : v);
}
function yearOf_(v, fallback) {
  if (v instanceof Date) return parseInt(Utilities.formatDate(v, TZ, 'yyyy'), 10);
  var n = parseInt(String(v).replace(/[^0-9]/g, ''), 10);
  if (!isNaN(n) && n >= 1900 && n <= 2100) return n;
  return fallback || '';
}

function apiList_(p) {
  if (!adminOk_(p.token)) return authFail_();
  var sh = reportsSheet_();
  var last = sh.getLastRow();
  if (last < 2) return { ok: true, items: [], total: 0, unread: 0 };
  var vals = sh.getRange(2, 1, last - 1, HDR.length).getValues();
  var items = [];
  for (var i = vals.length - 1; i >= 0; i--) {
    var r = vals[i];
    if (!String(r[0] || '').trim()) continue;
    var g = parseInt(String(r[2]), 10) || gNum_(String(r[2]).replace(/[^0-9]/g, ''));
    items.push({
      id: String(r[0]),
      submittedAt: cellStamp_(r[1]),
      g: g,
      fellowship: g + '전도회',
      author: cellStr_(r[6]),
      is_read: String(r[19]) === '1' || r[19] === true,
      read_at: cellStamp_(r[20]),
      data: {
        fellowship: g + '전도회',
        month: cellStr_(r[3]), day: cellStr_(r[4]), year: yearOf_(r[5]),
        author: cellStr_(r[6]), chair: cellStr_(r[7]), secretary: cellStr_(r[8]),
        social: cellStr_(r[9]), prayer: cellStr_(r[10]), preacher: cellStr_(r[11]),
        place: cellStr_(r[12]), attendees: cellStr_(r[13]), nextMeeting: cellStr_(r[14]),
        memberNews: cellStr_(r[15]), plan: cellStr_(r[16]), finance: cellStr_(r[17]),
        etc: cellStr_(r[18])
      }
    });
  }
  var unread = items.filter(function (x) { return !x.is_read; }).length;
  return { ok: true, items: items, total: items.length, unread: unread };
}

function findRow_(sh, id) {
  var last = sh.getLastRow();
  if (last < 2) return 0;
  var ids = sh.getRange(2, 1, last - 1, 1).getValues();
  for (var i = 0; i < ids.length; i++) {
    if (String(ids[i][0]) === String(id)) return i + 2;
  }
  return 0;
}

function apiMarkRead_(p) {
  if (!adminOk_(p.token)) return authFail_();
  var id = s_(p.id, 40);
  if (!id) return { ok: false, code: 'bad_id' };
  var sh = reportsSheet_();
  var row = findRow_(sh, id);
  if (!row) return { ok: false, code: 'not_found' };
  sh.getRange(row, 20, 1, 2).setValues([[1, nowStr_()]]);
  return { ok: true, id: id, read_at: nowStr_() };
}

function apiDelete_(p) {
  if (!adminOk_(p.token)) return authFail_();
  var id = s_(p.id, 40);
  if (!id) return { ok: false, code: 'bad_id' };
  var sh = reportsSheet_();
  var row = findRow_(sh, id);
  if (!row) return { ok: false, code: 'not_found' };
  sh.deleteRow(row);
  return { ok: true, id: id, deleted: true };
}
