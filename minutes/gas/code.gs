/**
 * 세리토스장로교회 · 사역자 회의록 — 백엔드 (Google Apps Script)
 *
 * 하는 일
 *  - ping              : 서버 상태 확인
 *  - transcribeMinutes : 회의 오디오(base64) → Gemini 로 받아쓰기(transcript) + 회의록 구조화 JSON
 *
 * 설정 (필수 1회, 스크립트 편집기 → 프로젝트 설정 → 스크립트 속성)
 *  - GEMINI_API_KEY : Google AI Studio 에서 발급한 Gemini API 키  ← 절대 코드·저장소에 적지 마세요.
 *  - GEMINI_MODEL   : (선택) 첫 번째로 시도할 모델 이름
 *
 * 배포: [배포] → [새 배포] → 유형: 웹 앱
 *       실행 계정: 나 · 액세스 권한: 모든 사용자 → 배포 후 나온 /exec 주소를
 *       「사역자 회의록」 앱 ⚙️ 설정 → Apps Script 웹앱 URL 에 붙여 넣습니다.
 *
 * 이 스크립트는 오디오·회의록을 시트나 드라이브에 저장하지 않습니다. 받아쓴 결과만 돌려줍니다.
 * 저장은 사용자의 기기(브라우저 localStorage)에만 이루어집니다.
 */
var TZ = 'America/Los_Angeles';
var GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';
/* Gemini 는 모델을 자주 바꿉니다. 앞 모델이 없거나 붐비면(404/400/429/5xx) 다음 후보를 시도합니다. */
var GEMINI_MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-flash-latest', 'gemini-3.1-flash-lite', 'gemini-3.8-flash'];
var MAX_AUDIO_BASE64 = 18 * 1024 * 1024; // base64 문자열 길이 상한 (대략 13MB 오디오)

/* ================= 진입점 ================= */
function doGet(e) { return handle_((e && e.parameter) || {}); }
function doPost(e) { return handle_(parse_(e)); }

function handle_(p) {
  try {
    var action = String(p.action || 'ping');
    var out;
    switch (action) {
      case 'ping': out = apiPing_(); break;
      case 'transcribeMinutes': out = apiTranscribeMinutes_(p); break;
      default: out = { ok: false, code: 'unknown_action', message: '알 수 없는 요청입니다: ' + action };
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

/* ================= 유틸 ================= */
function s_(v, max) {
  var t = String(v == null ? '' : v).replace(/\r\n/g, '\n').trim();
  return max ? t.slice(0, max) : t;
}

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

/* ================= ping ================= */
function apiPing_() {
  return { ok: true, ts: new Date().toISOString(), v: '1.0', title: '사역자 회의록', transcribe: true, hasKey: !!geminiKey_() };
}

/* ================= 회의록 프롬프트·스키마 ================= */
function minutesPrompt_(category, today) {
  return [
    '당신은 세리토스장로교회 사역 회의록 작성 도우미입니다.',
    '첨부된 오디오는 한국어 회의 녹음입니다. 회의 내용을 들은 그대로 받아쓰고(transcript), 아래 JSON 객체 하나로만 답하세요.',
    '참고: 오늘 날짜는 ' + (today || '') + '이고, 모임 분류는 "' + (category || '사역자') + '"입니다.',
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

function minutesSchema_() {
  return {
    type: 'OBJECT',
    properties: {
      title: { type: 'STRING' },
      date: { type: 'STRING' },
      attendees: { type: 'STRING' },
      summary: { type: 'STRING' },
      transcript: { type: 'STRING' },
      agenda: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: { title: { type: 'STRING' }, body: { type: 'STRING' } },
          propertyOrdering: ['title', 'body']
        }
      },
      decisions: { type: 'ARRAY', items: { type: 'STRING' } },
      tasks: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: { owner: { type: 'STRING' }, task: { type: 'STRING' }, due: { type: 'STRING' } },
          propertyOrdering: ['owner', 'task', 'due']
        }
      },
      prayers: { type: 'ARRAY', items: { type: 'STRING' } }
    },
    propertyOrdering: ['title', 'date', 'attendees', 'summary', 'transcript', 'agenda', 'decisions', 'tasks', 'prayers']
  };
}

function cleanMinutes_(obj) {
  obj = obj || {};
  var out = {
    title: s_(obj.title, 80),
    date: s_(obj.date, 20),
    attendees: s_(obj.attendees, 300),
    summary: s_(obj.summary, 1200),
    transcript: s_(obj.transcript, 40000),
    agenda: [],
    decisions: [],
    tasks: [],
    prayers: []
  };
  var ag = Array.isArray(obj.agenda) ? obj.agenda : [];
  for (var i = 0; i < ag.length && i < 15; i++) {
    var a = ag[i] || {};
    var t = s_(a.title, 160), b = s_(a.body, 3000);
    if (t || b) out.agenda.push({ title: t, body: b });
  }
  var dec = Array.isArray(obj.decisions) ? obj.decisions : [];
  for (var j = 0; j < dec.length && j < 25; j++) {
    var d = s_(dec[j], 400);
    if (d) out.decisions.push(d);
  }
  var tk = Array.isArray(obj.tasks) ? obj.tasks : [];
  for (var k = 0; k < tk.length && k < 20; k++) {
    var x = tk[k] || {};
    var o = s_(x.owner, 80), ta = s_(x.task, 500), du = s_(x.due, 80);
    if (o || ta || du) out.tasks.push({ owner: o, task: ta, due: du });
  }
  var pr = Array.isArray(obj.prayers) ? obj.prayers : [];
  for (var m = 0; m < pr.length && m < 25; m++) {
    var p = s_(pr[m], 300);
    if (p) out.prayers.push(p);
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

function normMime_(mime) {
  var m = String(mime || '').toLowerCase().trim();
  if (!m) return 'audio/webm';
  if (m.indexOf('audio/mp4') === 0 || m === 'audio/x-m4a' || m === 'audio/m4a') return 'audio/mp4';
  if (m.indexOf('audio/mpeg') === 0 || m === 'audio/mp3') return 'audio/mpeg';
  if (m.indexOf('audio/wav') === 0 || m === 'audio/x-wav') return 'audio/wav';
  if (m.indexOf('audio/ogg') === 0) return 'audio/ogg';
  if (m.indexOf('audio/webm') === 0) return 'audio/webm';
  if (m.indexOf('audio/') === 0) return m;
  return 'audio/webm';
}

/* ================= 받아쓰기 + 회의록 정리 (transcribeMinutes) ================= */
/* Gemini API 키는 스크립트 속성 GEMINI_API_KEY 에서만 읽습니다. 코드·저장소에 적지 마세요. */
function apiTranscribeMinutes_(p) {
  var key = geminiKey_();
  if (!key) return { ok: false, code: 'no_api_key', message: '서버에 Gemini API 키가 설정되지 않았습니다.' };

  var b64 = String(p.audioBase64 || p.audio_base64 || '');
  var dm = b64.match(/^data:[^;]+;base64,/i);
  if (dm) b64 = b64.slice(dm[0].length);
  b64 = b64.replace(/\s+/g, '');
  if (!b64) return { ok: false, code: 'no_audio', message: '오디오 데이터가 없습니다.' };
  if (!/^[A-Za-z0-9+/=_-]+$/.test(b64)) return { ok: false, code: 'bad_audio', message: '오디오 데이터를 읽지 못했습니다.' };
  if (b64.length > MAX_AUDIO_BASE64) return { ok: false, code: 'too_large', message: '오디오가 너무 깁니다. 나누어 녹음하거나 압축해 주세요.' };

  var mime = normMime_(p.mimeType || p.mime_type);
  var today = s_(p.today, 20) || Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  var category = s_(p.category, 20) || '사역자';

  var payload = {
    contents: [{
      role: 'user',
      parts: [
        { text: minutesPrompt_(category, today) },
        { inline_data: { mime_type: mime, data: b64 } }
      ]
    }],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 8192,
      responseMimeType: 'application/json',
      responseSchema: minutesSchema_()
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
      last = { code: 'network', message: 'network' };
      continue;
    }
    var code = res.getResponseCode();
    if (code === 200) {
      var data = null;
      try { data = JSON.parse(res.getContentText() || '{}'); } catch (e) {}
      var parsed = parseJsonLoose_(geminiText_(data));
      if (parsed && typeof parsed === 'object') {
        var out = cleanMinutes_(parsed);
        out.ok = true;
        out.model = model;
        return out;
      }
      last = { code: 'parse_failed', message: 'empty' };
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
  if (last.code === 'network') return { ok: false, code: 'network', message: 'Gemini 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.' };
  return { ok: false, code: 'gemini_error', message: 'AI 받아쓰기·정리에 문제가 생겼습니다. 잠시 후 다시 시도해 주세요.' };
}
