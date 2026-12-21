/**
 * 세리토스장로교회 · 전도회 모임 보고서 — 백엔드 (Google Apps Script)
 * 스프레드시트: CPC_전도회_모임보고서_DB
 * 배포: 웹앱 · 다음 사용자로 실행: 나 · 액세스 권한: 모든 사용자
 *
 * 공개 동작은 보고서 제출(submit), 상태 확인(ping), 손글씨 사진 읽기(ocrReport)입니다.
 * ocrReport 는 Gemini API 키를 스크립트 속성 GEMINI_API_KEY 에서만 읽으며(저장소·코드에 없음),
 * 읽은 내용을 돌려줄 뿐 사진이나 결과를 시트·드라이브에 저장하지 않습니다.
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
      case 'ocrReport': out = apiOcrReport_(p); break;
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
  return { ok: true, ts: new Date().toISOString(), v: '1.1', title: '전도회 모임 보고서', ocr: true };
}

/* ================= 손글씨 사진 → 보고서 자동 기입 (ocrReport) ================= */
/* Gemini API 키는 스크립트 속성 GEMINI_API_KEY 에서만 읽습니다. 코드·저장소에 적지 마세요. */
var GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';
/* Gemini 는 모델을 자주 바꿉니다. 앞 모델이 없거나 붐비면(404/429/5xx) 다음 후보를 시도합니다. */
var GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-flash-latest', 'gemini-2.5-flash'];
var MAX_OCR_BASE64 = 8 * 1024 * 1024; // base64 문자열 길이 상한(대략 6MB 사진)
var OCR_LIMITS = {
  fellowship: 30, month: 2, day: 2, year: 4, chair: 30, secretary: 30,
  social: 80, prayer: 80, preacher: 120, place: 160, attendees: 80, nextMeeting: 120,
  memberNews: 900, plan: 1200, finance: 1200, etc: 900
};

function geminiKey_() {
  try { return String(PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY') || '').trim(); }
  catch (e) { return ''; }
}

function geminiModels_() {
  var list = [];
  try {
    var pick = String(PropertiesService.getScriptProperties().getProperty('GEMINI_MODEL') || '').trim();
    if (pick) list.push(pick);
  } catch (e) {}
  for (var i = 0; i < GEMINI_MODELS.length; i++) {
    if (list.indexOf(GEMINI_MODELS[i]) < 0) list.push(GEMINI_MODELS[i]);
  }
  return list;
}

function ocrPrompt_() {
  return [
    '이 사진은 세리토스장로교회 전도회 정기모임 보고서를 손으로 적은 종이입니다.',
    '사진에서 아래 JSON 키에 해당하는 내용만 정확히 읽어 하나의 JSON 객체로만 답하세요.',
    '',
    '키 설명:',
    '- fellowship: 전도회 (보이는 그대로, 예: "3전도회")',
    '- month: 모임 월 (숫자만, 예: "12")',
    '- day: 모임 일 (숫자만, 예: "21")',
    '- year: 모임 연도 (네 자리 숫자, 예: "2026")',
    '- chair: 회장 이름',
    '- secretary: 서기 이름',
    '- social: 사회 (사회자 이름)',
    '- prayer: 기도 (기도자 이름)',
    '- preacher: 말씀/설교자 (성경 본문과 설교자)',
    '- place: 모임장소',
    '- attendees: 참석인원 (예: "18명")',
    '- nextMeeting: 다음모임 (날짜·시간·장소)',
    '- memberNews: 회원동정 (경조사·입원·이사·새가족 등)',
    '- plan: 사업계획',
    '- finance: 회계보고 (이월·수입·지출·잔액)',
    '- etc: 기타사항',
    '',
    '규칙:',
    '1. 사진에서 실제로 눈으로 읽히는 글자만 옮기세요. 읽히지 않거나 비어 있는 칸은 반드시 "" (빈 문자열)로 두세요.',
    '2. 추측하거나 지어내지 마세요. 흐려서 확실하지 않으면 "" 로 두세요.',
    '3. 이름·숫자·금액은 보이는 그대로 적고, 줄바꿈은 \\n 으로 유지하세요.',
    '4. 설명이나 인사말 없이 JSON 객체 하나만 출력하세요.'
  ].join('\n');
}

function ocrSchema_() {
  var keys = Object.keys(OCR_LIMITS);
  var props = {};
  for (var i = 0; i < keys.length; i++) props[keys[i]] = { type: 'STRING' };
  return { type: 'OBJECT', properties: props, propertyOrdering: keys };
}

function cleanOcrFields_(obj) {
  var out = {};
  var keys = Object.keys(OCR_LIMITS);
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    var v = (obj && obj[k] != null) ? String(obj[k]) : '';
    v = v.replace(/\r\n/g, '\n').trim();
    if (k === 'month' || k === 'day' || k === 'year') v = v.replace(/[^0-9]/g, '');
    out[k] = v.slice(0, OCR_LIMITS[k]);
  }
  return out;
}

function geminiText_(data) {
  try {
    var parts = data.candidates[0].content.parts || [];
    var buf = '';
    for (var i = 0; i < parts.length; i++) {
      var pt = parts[i] || {};
      if (pt.thought === true) continue; // 사고 과정 조각은 건너뜀
      if (typeof pt.text === 'string') buf += pt.text;
    }
    return buf;
  } catch (e) { return ''; }
}

function parseJsonLoose_(txt) {
  var t = String(txt || '').trim();
  if (!t) return null;
  try { return JSON.parse(t); } catch (e) {}
  t = t.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try { return JSON.parse(t); } catch (e) {}
  var a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a >= 0 && b > a) { try { return JSON.parse(t.slice(a, b + 1)); } catch (e) {} }
  return null;
}

function geminiErrInfo_(res) {
  var info = { http: res.getResponseCode(), status: '', msg: '' };
  try {
    var o = JSON.parse(res.getContentText() || '{}');
    if (o && o.error) { info.status = String(o.error.status || ''); info.msg = String(o.error.message || ''); }
  } catch (e) {}
  return info;
}

function apiOcrReport_(p) {
  var key = geminiKey_();
  if (!key) return { ok: false, code: 'no_api_key', message: '서버에 Gemini API 키가 설정되지 않았습니다.' };

  var b64 = String(p.imageBase64 || p.image_base64 || '');
  var dm = b64.match(/^data:[^;]+;base64,/i);
  if (dm) b64 = b64.slice(dm[0].length);
  b64 = b64.replace(/\s+/g, '');
  if (!b64) return { ok: false, code: 'no_image', message: '사진 데이터가 없습니다.' };
  if (!/^[A-Za-z0-9+/=_-]+$/.test(b64)) return { ok: false, code: 'bad_image', message: '사진 데이터를 읽지 못했습니다.' };
  if (b64.length > MAX_OCR_BASE64) return { ok: false, code: 'too_large', message: '사진이 너무 큽니다. 다시 찍거나 크기를 줄여 주세요.' };

  var mime = String(p.mimeType || 'image/jpeg').toLowerCase().trim();
  if (mime === 'image/jpg') mime = 'image/jpeg';
  if (['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'].indexOf(mime) < 0) mime = 'image/jpeg';

  var payload = {
    contents: [{
      role: 'user',
      parts: [
        { text: ocrPrompt_() },
        { inline_data: { mime_type: mime, data: b64 } }
      ]
    }],
    generationConfig: {
      temperature: 0,
      maxOutputTokens: 4096,
      responseMimeType: 'application/json',
      responseSchema: ocrSchema_()
    }
  };
  var body = JSON.stringify(payload);
  var models = geminiModels_();
  var last = { code: 'gemini_error', message: '' };

  for (var i = 0; i < models.length; i++) {
    var model = models[i];
    var url = GEMINI_API_BASE + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(key);
    var res;
    try {
      res = UrlFetchApp.fetch(url, {
        method: 'post',
        contentType: 'application/json; charset=utf-8',
        payload: body,
        muteHttpExceptions: true,
        followRedirects: true
      });
    } catch (e) {
      last = { code: 'gemini_error', message: 'network' };
      continue;
    }
    var code = res.getResponseCode();
    if (code === 200) {
      var data = null;
      try { data = JSON.parse(res.getContentText() || '{}'); } catch (e) {}
      var parsed = parseJsonLoose_(geminiText_(data));
      if (parsed && typeof parsed === 'object') {
        return { ok: true, fields: cleanOcrFields_(parsed), model: model };
      }
      last = { code: 'ocr_failed', message: 'empty' };
      continue;
    }
    var ge = geminiErrInfo_(res);
    if (/API key not valid|API_KEY_INVALID/i.test(ge.msg)) {
      return { ok: false, code: 'bad_api_key', message: '서버에 설정된 Gemini API 키가 올바르지 않습니다.' };
    }
    if (code === 403 && ge.status === 'PERMISSION_DENIED') {
      return { ok: false, code: 'gemini_error', message: 'Gemini API를 사용할 수 없습니다. API 키와 API 사용 설정을 확인해 주세요.' };
    }
    if (code === 404 || code === 400 || code === 429 || code >= 500) {
      // 모델 이름이 바뀌었거나 붐비는 경우 — 다음 후보 모델을 시도합니다.
      last = { code: (code === 429 ? 'rate_limit' : 'model_unavailable'), message: ge.msg };
      continue;
    }
    last = { code: 'gemini_error', message: ge.msg || ('HTTP ' + code) };
  }

  if (last.code === 'rate_limit') return { ok: false, code: 'rate_limit', message: '지금 사용량이 잠시 몰렸습니다. 1~2분 뒤에 다시 시도해 주세요.' };
  if (last.code === 'ocr_failed') return { ok: false, code: 'ocr_failed', message: '손글씨를 읽지 못했습니다. 밝고 또렷하게 다시 찍어 주세요.' };
  return { ok: false, code: 'gemini_error', message: '손글씨 읽기 서비스에 문제가 생겼습니다. 잠시 후 다시 시도해 주세요.' };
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
