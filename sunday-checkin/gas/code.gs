/**
 * 세리토스 장로교회 · 주일 QR 출석체크 — 백엔드 (Google Apps Script)
 * 스프레드시트: CPC_주일출석_DB
 * 배포: 웹앱 · 다음 사용자로 실행: 나 · 액세스 권한: 모든 사용자
 *
 * 공개(잠금 없음) 동작은 이름 검색과 출석 기록뿐이며,
 * 전화번호·주소·생년월일은 관리자 코드(cpc8811)가 맞을 때만 돌려줍니다.
 */
var SS_ID = '1IINHp1h1DSTjZ-4QhMp7NjOjz_GLBcdyX1DG9cKEGMo';
var TZ = 'America/Los_Angeles';
var TAB = { m: 'members', a: 'attendance', n: 'notes', s: 'settings' };
var AH = ['date', 'service', 'memberId', '이름', '공동체', '교구', '순', '시각', '방법', '기록자'];
var NH = ['date', 'memberId', '이름', '연락', '심방', '메모', '수정시각'];
var MH = ['id', '이름', '성별', '직분', '교인번호', '생년월일', '공동체', '교구', '순', '순장',
  '교회학교', '전도회', '연락처1', '연락처2', '이메일', '주소', '최근심방일', '비고'];

/* ================= 진입점 ================= */
function doGet(e) { return handle_((e && e.parameter) || {}); }
function doPost(e) { return handle_(parse_(e)); }

function handle_(p) {
  try {
    var action = String(p.action || 'ping');
    var out;
    switch (action) {
      case 'ping': out = { ok: true, ts: new Date().toISOString(), v: '1.0' }; break;
      case 'setup': out = apiSetup_(p); break;
      case 'search': out = apiSearch_(p); break;
      case 'checkin': out = apiCheckin_(p); break;
      case 'today': out = apiToday_(p); break;
      case 'admin': out = apiAdmin_(p); break;
      case 'toggle': out = apiToggle_(p); break;
      case 'note': out = apiNote_(p); break;
      case 'saveCfg': out = apiSaveCfg_(p); break;
      case 'clearDay': out = apiClearDay_(p); break;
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

function sheet_(key) {
  var name = TAB[key];
  var ss = ss_();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    var hdr = key === 'm' ? MH : (key === 'a' ? AH : (key === 'n' ? NH : ['key', 'value']));
    sh.getRange(1, 1, 1, hdr.length).setValues([hdr]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function apiSetup_() {
  sheet_('m'); sheet_('a'); sheet_('n'); sheet_('s');
  var cfg = getCfg_(); saveCfg_(cfg);
  return { ok: true, cfg: publicCfg_(cfg), members: readMembers_().length };
}

/* ================= 설정 ================= */
function defaultCfg_() {
  return {
    church: '세리토스 장로교회',
    title: '주일 출석체크',
    adminCode: 'cpc8811',
    services: [
      { k: '1', label: '1부 예배', time: '07:30' },
      { k: '2', label: '2부 예배', time: '09:30' },
      { k: '3', label: '3부 예배', time: '11:30' }
    ],
    greeting: '주일 예배에 오신 것을 환영합니다'
  };
}

function getCfg_() {
  var sh = sheet_('s');
  var raw = sh.getRange('B1').getValue();
  var cfg = {};
  if (raw) { try { cfg = JSON.parse(String(raw)); } catch (e) { cfg = {}; } }
  var d = defaultCfg_();
  for (var k in d) if (!(k in cfg) || cfg[k] === null || cfg[k] === '') cfg[k] = d[k];
  if (!cfg.services || !cfg.services.length) cfg.services = d.services;
  return cfg;
}

function saveCfg_(cfg) { sheet_('s').getRange('B1').setValue(JSON.stringify(cfg)); }

function publicCfg_(cfg) {
  return {
    church: cfg.church, title: cfg.title, services: cfg.services,
    greeting: cfg.greeting
  };
}

function adminOk_(token) {
  var cfg = getCfg_();
  return String(token || '') !== '' && String(token) === String(cfg.adminCode);
}

function authFail_() { return { ok: false, code: 'auth', message: '관리자 코드가 맞지 않습니다.' }; }

function svcOf_(cfg, k) {
  var list = cfg.services || [];
  for (var i = 0; i < list.length; i++) if (String(list[i].k) === String(k)) return list[i];
  return null;
}

/* ================= 날짜·글자 ================= */
function todayStr_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
/* 시트가 날짜로 바꿔 버리면 시간대 때문에 하루 밀립니다 — 글자로 저장합니다. */
function d_(s) { return String(s || '') === '' ? '' : ("'" + String(s)); }
function nowStr_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }
function hmStr_() { return Utilities.formatDate(new Date(), TZ, 'HH:mm'); }

function fmtDate_(v) {
  if (!v) return '';
  if (v instanceof Date) {
    var tz = TZ;
    try { tz = ss_().getSpreadsheetTimeZone() || TZ; } catch (e) {}
    return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  }
  return String(v).trim();
}

function norm_(s) { return String(s || '').replace(/\s+/g, '').toLowerCase(); }

/* ================= 교인 명부 ================= */
function readMembers_() {
  var sh = sheet_('m');
  var last = sh.getLastRow();
  if (last < 2) return [];
  var values = sh.getRange(2, 1, last - 1, MH.length).getValues();
  var out = [];
  for (var i = 0; i < values.length; i++) {
    var v = values[i];
    if (!v[0]) continue;
    out.push({
      row: i + 2,
      id: String(v[0]),
      name: String(v[1] || '').trim(),
      gender: String(v[2] || ''),
      role: String(v[3] || ''),
      mno: String(v[4] || ''),
      birth: fmtDate_(v[5]),
      comm: String(v[6] || '').trim(),
      dist: String(v[7] || '').trim(),
      soon: String(v[8] || '').trim(),
      soonjang: String(v[9] || ''),
      school: String(v[10] || ''),
      fellow: String(v[11] || ''),
      phone1: String(v[12] || '').trim(),
      phone2: String(v[13] || '').trim(),
      email: String(v[14] || ''),
      addr: String(v[15] || ''),
      lastVisit: fmtDate_(v[16]),
      memo: String(v[17] || '')
    });
  }
  return out;
}

function memberById_(id) {
  var list = readMembers_();
  for (var i = 0; i < list.length; i++) if (list[i].id === String(id)) return list[i];
  return null;
}

/* 공동체·교구·순 이름을 표에 짧게 보이도록 다듬습니다. */
function shortComm_(s) {
  s = String(s || '').trim();
  if (!s) return '미지정';
  return s.replace(/\s*공동체$/, '').replace(/^미분류$/, '미분류');
}
function shortDist_(s) {
  s = String(s || '').trim();
  return s ? s : '미지정';
}
function shortSoon_(s) {
  s = String(s || '').trim();
  return s ? s : '미지정';
}

/* ================= 검색 (공개) =================
   돌려주는 것: id, 이름, 공동체, 교구, 순, 직분 — 전화·주소·생일은 절대 포함하지 않습니다. */
function apiSearch_(p) {
  var q = norm_(p.q);
  if (q.length < 1) return { ok: true, q: String(p.q || ''), list: [], more: false };
  var members = readMembers_();
  var hits = [];
  for (var i = 0; i < members.length; i++) {
    var m = members[i];
    if (!m.name) continue;
    var n = norm_(m.name);
    if (n.indexOf(q) === -1) continue;
    hits.push({
      i: (n === q ? 0 : (n.indexOf(q) === 0 ? 1 : 2)),
      len: n.length,
      a: [m.id, m.name, shortComm_(m.comm), shortDist_(m.dist), shortSoon_(m.soon), m.role || '']
    });
  }
  hits.sort(function (a, b) {
    if (a.i !== b.i) return a.i - b.i;
    if (a.len !== b.len) return a.len - b.len;
    return String(a.a[1]).localeCompare(String(b.a[1]), 'ko');
  });
  var more = hits.length > 30;
  var list = [];
  for (var j = 0; j < Math.min(30, hits.length); j++) list.push(hits[j].a);
  return { ok: true, q: String(p.q || ''), list: list, more: more, total: hits.length };
}

/* ================= 출석 ================= */
function readAtt_(date) {
  var sh = sheet_('a');
  var last = sh.getLastRow();
  var map = {};       // svc -> {id:1}
  var rows = [];      // 이 날짜 행 (row 번호 포함)
  if (last >= 2) {
    var values = sh.getRange(2, 1, last - 1, AH.length).getValues();
    for (var i = 0; i < values.length; i++) {
      var v = values[i];
      if (!v[0] || !v[1] || !v[2]) continue;
      var d = fmtDate_(v[0]);
      if (d !== date) continue;
      var svc = String(v[1]);
      var id = String(v[2]);
      if (!map[svc]) map[svc] = {};
      map[svc][id] = 1;
      rows.push({
        row: i + 2, date: d, svc: svc, id: id, name: String(v[3] || ''),
        time: String(v[7] || ''), method: String(v[8] || '')
      });
    }
  }
  return { map: map, rows: rows };
}

/* 한 예배(서비스)의 출석 명단 {교인ID:1} 안에 몇 명이 있는지 셉니다. */
function countOf_(map) {
  var n = 0;
  for (var k in map) n++;
  return n;
}

function uniqOf_(map) {
  var seen = {};
  var n = 0;
  for (var svc in map) {
    var ids = map[svc];
    for (var id in ids) if (!seen[id]) { seen[id] = 1; n++; }
  }
  return n;
}

function countsBySvc_(cfg, map) {
  var out = {};
  var list = cfg.services || [];
  for (var i = 0; i < list.length; i++) out[String(list[i].k)] = countOf_((map || {})[String(list[i].k)] || {});
  return out;
}

function apiToday_(p) {
  var cfg = getCfg_();
  var date = todayStr_();
  var att = readAtt_(date);
  return {
    ok: true, date: date, cfg: publicCfg_(cfg),
    counts: countsBySvc_(cfg, att.map), uniq: uniqOf_(att.map)
  };
}

function apiCheckin_(p) {
  var cfg = getCfg_();
  var svc = svcOf_(cfg, p.svc);
  if (!svc) return { ok: false, code: 'bad_service', message: '예배 시간을 골라 주세요.' };
  var m = memberById_(String(p.id || ''));
  if (!m) return { ok: false, code: 'not_found', message: '교인 명부에서 찾지 못했습니다.' };
  var date = todayStr_();              // 공개 출석은 언제나 '오늘'로 기록합니다.
  var att = readAtt_(date);
  var ids = (att.map[String(svc.k)] || {});
  var already = !!ids[m.id];
  if (!already) {
    sheet_('a').appendRow([d_(date), String(svc.k), m.id, m.name, shortComm_(m.comm),
      shortDist_(m.dist), shortSoon_(m.soon), hmStr_(), String(p.method || 'qr'), '']);
    if (!att.map[String(svc.k)]) att.map[String(svc.k)] = {};
    att.map[String(svc.k)][m.id] = 1;
  }
  return {
    ok: true, already: already, date: date, svc: String(svc.k), svcLabel: svc.label,
    name: m.name,
    member: { id: m.id, name: m.name, comm: shortComm_(m.comm), dist: shortDist_(m.dist), soon: shortSoon_(m.soon), role: m.role || '' },
    counts: countsBySvc_(cfg, att.map), uniq: uniqOf_(att.map),
    total: readMembers_().length
  };
}

/* ================= 관리자 ================= */
function apiAdmin_(p) {
  if (!adminOk_(p.token)) return authFail_();
  var cfg = getCfg_();
  var date = String(p.d || todayStr_());
  var members = readMembers_();
  var att = readAtt_(date);
  var notes = readNotes_(date);
  var list = [];
  var byId = {};
  for (var i = 0; i < members.length; i++) {
    var m = members[i];
    byId[m.id] = m;
    list.push([m.id, m.name, m.role || '', shortComm_(m.comm), shortDist_(m.dist), shortSoon_(m.soon),
      m.phone1 || '', m.phone2 || '', m.fellow || '', m.school || '']);
  }
  var attIds = {};
  for (var svc in att.map) for (var id in att.map[svc]) attIds[id] = 1;
  var absent = [];
  for (var j = 0; j < list.length; j++) if (!attIds[list[j][0]]) absent.push(list[j][0]);

  var noteList = {};
  for (var n = 0; n < notes.length; n++) {
    noteList[notes[n].id] = { c: notes[n].contacted, v: notes[n].visited, m: notes[n].memo };
  }

  return {
    ok: true, date: date, cfg: publicCfg_(cfg), admin: true,
    total: members.length,
    members: list,
    att: att.map,
    absent: absent,
    notes: noteList,
    notesRaw: notes,
    counts: countsBySvc_(cfg, att.map),
    uniq: uniqOf_(att.map),
    stats: { comm: groupStats_(members, attIds, 'comm'), dist: groupStats_(members, attIds, 'dist'), soon: groupStats_(members, attIds, 'soon') },
    ts: new Date().toISOString()
  };
}

function groupStats_(members, attIds, field) {
  var order = field === 'comm' ? ['생명', '믿음', '소망', '사랑', '미분류', '미배정', '미지정']
    : (field === 'dist' ? ['1교구', '2교구', '3교구', '대기', '미지정'] : ['1순', '2순', '3순', '4순', '5순', '미지정']);
  var g = {};
  for (var i = 0; i < members.length; i++) {
    var m = members[i];
    var key = field === 'comm' ? shortComm_(m.comm) : (field === 'dist' ? shortDist_(m.dist) : shortSoon_(m.soon));
    if (!g[key]) g[key] = { k: key, total: 0, att: 0 };
    g[key].total++;
    if (attIds[m.id]) g[key].att++;
  }
  var out = [];
  var used = {};
  for (var o = 0; o < order.length; o++) {
    if (g[order[o]]) { out.push(g[order[o]]); used[order[o]] = 1; }
  }
  var rest = Object.keys(g).filter(function (k) { return !used[k]; }).sort(function (a, b) { return a.localeCompare(b, 'ko'); });
  for (var r = 0; r < rest.length; r++) out.push(g[rest[r]]);
  return out;
}

function apiToggle_(p) {
  if (!adminOk_(p.token)) return authFail_();
  var cfg = getCfg_();
  var date = String(p.d || todayStr_());
  var id = String(p.id || '');
  var svc = String(p.svc || '');
  var on = String(p.on === undefined ? '1' : p.on) === '1';
  var m = memberById_(id);
  if (!m) return { ok: false, code: 'not_found' };
  if (!svcOf_(cfg, svc)) return { ok: false, code: 'bad_service' };
  var sh = sheet_('a');
  var att = readAtt_(date);
  var hits = att.rows.filter(function (r) { return r.id === id && r.svc === svc; });
  if (!on) {
    for (var i = hits.length - 1; i >= 0; i--) sh.deleteRow(hits[i].row);
  } else if (!hits.length) {
    sh.appendRow([d_(date), svc, m.id, m.name, shortComm_(m.comm), shortDist_(m.dist),
      shortSoon_(m.soon), hmStr_(), 'admin', String(p.by || '')]);
  }
  var after = readAtt_(date);
  return {
    ok: true, date: date, id: id, svc: svc, on: on,
    counts: countsBySvc_(cfg, after.map), uniq: uniqOf_(after.map)
  };
}

/* ================= 연락·심방 메모 ================= */
function readNotes_(date) {
  var sh = sheet_('n');
  var last = sh.getLastRow();
  var out = [];
  if (last < 2) return out;
  var values = sh.getRange(2, 1, last - 1, NH.length).getValues();
  for (var i = 0; i < values.length; i++) {
    var v = values[i];
    if (!v[0] || !v[1]) continue;
    if (fmtDate_(v[0]) !== date) continue;
    out.push({
      row: i + 2, date: date, id: String(v[1]), name: String(v[2] || ''),
      contacted: String(v[3] || '') === 'Y' ? 'Y' : 'N',
      visited: String(v[4] || '') === 'Y' ? 'Y' : 'N',
      memo: String(v[5] || '')
    });
  }
  return out;
}

function apiNote_(p) {
  if (!adminOk_(p.token)) return authFail_();
  var date = String(p.d || todayStr_());
  var id = String(p.id || '');
  var m = memberById_(id);
  if (!m) return { ok: false, code: 'not_found' };
  var sh = sheet_('n');
  var list = readNotes_(date);
  var target = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === id) target = list[i];
  var contacted = String(p.c === undefined ? (target ? target.contacted : 'N') : (p.c ? 'Y' : 'N')) === 'Y' ? 'Y' : 'N';
  var visited = String(p.v === undefined ? (target ? target.visited : 'N') : (p.v ? 'Y' : 'N')) === 'Y' ? 'Y' : 'N';
  var memo = p.m === undefined ? (target ? target.memo : '') : String(p.m || '');
  var row = [d_(date), m.id, m.name, contacted, visited, memo, d_(nowStr_())];
  if (target) sh.getRange(target.row, 1, 1, row.length).setValues([row]);
  else sh.appendRow(row);
  return { ok: true, date: date, id: id, note: { c: contacted, v: visited, m: memo } };
}

/* ================= 설정 저장 ================= */
function apiSaveCfg_(p) {
  if (!adminOk_(p.token)) return authFail_();
  var cur = getCfg_();
  var inc = p.cfg || {};
  for (var k in inc) {
    if (k === 'adminCode') {
      if (String(inc.adminCode || '') !== '') cur.adminCode = String(inc.adminCode);
      continue;
    }
    cur[k] = inc[k];
  }
  saveCfg_(cur);
  return { ok: true, cfg: publicCfg_(cur) };
}

/* ================= 정리 (시험 기록 삭제) ================= */
function apiClearDay_(p) {
  if (!adminOk_(p.token)) return authFail_();
  var date = String(p.d || todayStr_());
  var sh = sheet_('a');
  var att = readAtt_(date);
  for (var i = att.rows.length - 1; i >= 0; i--) sh.deleteRow(att.rows[i].row);
  var shn = sheet_('n');
  var notes = readNotes_(date);
  for (var j = notes.length - 1; j >= 0; j--) shn.deleteRow(notes[j].row);
  return { ok: true, date: date, deleted: att.rows.length, notesDeleted: notes.length };
}
