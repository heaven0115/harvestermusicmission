/**
 * CPC 늘푸른 대학 통합 웹앱 — 백엔드 (Google Apps Script)
 * 스프레드시트: CPC_늘푸른대학_DB
 * 배포: 웹앱 · 다음 사용자로 실행: 나 · 액세스 권한: 모든 사용자
 */
var SS_ID = '1hPBzqxg49ta6Aw6gf-fowPpA-suUV10M7liTQ3TClo4';
var PHOTO_FOLDER_NAME = 'CPC_늘푸른대학_사진';
var TZ = 'America/Los_Angeles';

var TABS = {
  settings: '설정',
  students: '학생명단',
  attend: '출석',
  bible: '매일성경'
};

var STUDENT_HEADERS = [
  'id', '이름', '생년월일', '출석교회', '주소(street)', 'City', 'State', 'Zip',
  '전화번호', '비상연락처', '반', '회비완납', '회비금액', '납부일', '메모',
  '서명', '사진파일ID', '사진썸네일', '등록일시', '수정일시'
];

/* ================= 진입점 ================= */
function doGet(e) { return handle_(e, 'GET'); }
function doPost(e) { return handle_(e, 'POST'); }

function handle_(e, method) {
  try {
    var p = (method === 'GET') ? ((e && e.parameter) || {}) : parseBody_(e);
    var action = String(p.action || 'state');
    var out;
    switch (action) {
      case 'ping': out = { ok: true, ts: new Date().toISOString() }; break;
      case 'setup': out = apiSetup_(); break;
      case 'state': out = apiState_(p); break;
      case 'photos': out = apiPhotos_(p); break;
      case 'photo': out = apiPhoto_(p); break;
      case 'register': out = apiRegister_(p); break;
      case 'checkin': out = apiCheckin_(p); break;
      case 'bibleCheck': out = apiBibleCheck_(p); break;
      case 'saveStudent': out = apiSaveStudent_(p); break;
      case 'deleteStudent': out = apiDeleteStudent_(p); break;
      case 'setFee': out = apiSetFee_(p); break;
      case 'savePhoto': out = apiSavePhoto_(p); break;
      case 'deletePhoto': out = apiDeletePhoto_(p); break;
      case 'saveConfig': out = apiSaveConfig_(p); break;
      case 'attendanceSet': out = apiAttendanceSet_(p); break;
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

function parseBody_(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) return (e && e.parameter) || {};
    return JSON.parse(e.postData.contents);
  } catch (err) {
    return (e && e.parameter) || {};
  }
}

/* ================= 시트 ================= */
function ss_() { return SpreadsheetApp.openById(SS_ID); }

function sheet_(key) {
  var name = TABS[key];
  var ss = ss_();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    if (key === 'students') {
      sh.getRange(1, 1, 1, STUDENT_HEADERS.length).setValues([STUDENT_HEADERS]).setFontWeight('bold');
      sh.setFrozenRows(1);
    } else if (key === 'attend') {
      sh.getRange(1, 1, 1, 7).setValues([['date', 'studentId', '이름', '반', '시각', '방법', '기록자']]).setFontWeight('bold');
      sh.setFrozenRows(1);
    } else if (key === 'bible') {
      sh.getRange(1, 1, 1, 5).setValues([['date', 'studentId', '이름', '시각', '방법']]).setFontWeight('bold');
      sh.setFrozenRows(1);
    } else {
      sh.getRange(1, 1).setValue('key');
      sh.getRange(1, 2).setValue('value');
    }
  }
  return sh;
}

function apiSetup_() {
  sheet_('settings'); sheet_('students'); sheet_('attend'); sheet_('bible');
  var cfg = getConfig_();
  saveConfig_(cfg);
  return { ok: true, cfg: publicCfg_(cfg), photoV: photosV_() };
}

/* ================= 설정 ================= */
function defaultConfig_() {
  return {
    school: 'CPC 늘푸른 대학',
    church: '세리토스 장로교회',
    term: '2026 봄학기',
    termStart: '2026-03-06',
    termEnd: '2026-06-12',
    meetDay: '매주 금요일',
    meetTime: '9:30 – 2:00',
    place: 'Faith Center 2층 예배실',
    qualify: '65세 이상',
    fee: 100,
    feeNote: '학기 회비는 신청서 제출 시 함께 납부해 주세요.',
    staff: [
      { role: '총무', name: '이병구 집사', phone: '562-455-5011' },
      { role: '학감', name: '유효석 목사', phone: '714-837-8811' }
    ],
    adminCode: 'cpc8811',
    classes: [
      { id: 'dance', name: '무용반', teacher: '' },
      { id: 'guitar', name: '기타반', teacher: '' },
      { id: 'praise', name: '찬양반', teacher: '' },
      { id: 'calligraphy', name: '서예반', teacher: '' },
      { id: 'smart', name: '스마트폰반', teacher: '' },
      { id: 'linedance', name: '라인댄스반', teacher: '' },
      { id: 'harp', name: '크로마 하프반', teacher: '' }
    ],
    bibleGoal: 20,
    giftNote: '매일성경 묵상을 꾸준히 하신 분께 선물을 드립니다.',
    dailyWord: 'https://heaven0115.github.io/harvestermusicmission/daily-word/',
    noticeReg: ''
  };
}

function getConfig_() {
  var sh = sheet_('settings');
  var raw = sh.getRange('B1').getValue();
  var cfg = {};
  if (raw) { try { cfg = JSON.parse(String(raw)); } catch (e) { cfg = {}; } }
  var d = defaultConfig_();
  for (var k in d) { if (!(k in cfg) || cfg[k] === null) cfg[k] = d[k]; }
  if (!cfg.staff || !cfg.staff.length) cfg.staff = d.staff;
  if (!cfg.classes || !cfg.classes.length) cfg.classes = d.classes;
  if (!cfg.adminCode) cfg.adminCode = d.adminCode;
  return cfg;
}

function saveConfig_(cfg) {
  sheet_('settings').getRange('B1').setValue(JSON.stringify(cfg));
}

function publicCfg_(cfg) {
  var out = {};
  for (var k in cfg) { if (k !== 'adminCode') out[k] = cfg[k]; }
  return out;
}

function adminOk_(token, cfg) {
  cfg = cfg || getConfig_();
  return String(token || '') !== '' && String(token) === String(cfg.adminCode);
}

function authFail_() {
  return { ok: false, code: 'auth', message: '관리자 코드가 맞지 않습니다.' };
}

/* ================= 날짜 ================= */
function todayStr_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
/* 시트가 '2026-12-04' 를 날짜로 바꿔 버리면 시간대 때문에 하루 밀립니다.
   날짜는 글자로 저장하도록 앞에 작은따옴표를 붙입니다. */
function d_(s) { return String(s || '') === '' ? '' : ("'" + String(s)); }
function nowStr_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }
function hmStr_() { return Utilities.formatDate(new Date(), TZ, 'HH:mm'); }

/* ================= 학생 ================= */
function readStudents_() {
  var sh = sheet_('students');
  var last = sh.getLastRow();
  if (last < 2) return [];
  var values = sh.getRange(2, 1, last - 1, STUDENT_HEADERS.length).getValues();
  var out = [];
  for (var i = 0; i < values.length; i++) {
    var v = values[i];
    if (!v[0]) continue;
    out.push({
      row: i + 2,
      id: String(v[0]),
      name: String(v[1] || ''),
      birth: fmtCellDate_(v[2]),
      church: String(v[3] || ''),
      street: String(v[4] || ''),
      city: String(v[5] || ''),
      state: String(v[6] || ''),
      zip: String(v[7] || ''),
      phone: String(v[8] || ''),
      emergency: String(v[9] || ''),
      klass: String(v[10] || ''),
      feePaid: String(v[11] || 'N') === 'Y' ? 'Y' : 'N',
      feeAmount: v[12] === '' ? '' : v[12],
      paidDate: fmtCellDate_(v[13]),
      memo: String(v[14] || ''),
      signature: String(v[15] || ''),
      photoId: String(v[16] || ''),
      thumb: String(v[17] || ''),
      createdAt: String(v[18] || ''),
      updatedAt: String(v[19] || '')
    });
  }
  return out;
}

function fmtCellDate_(v) {
  if (!v) return '';
  if (v instanceof Date) {
    var tz = TZ;
    try { tz = ss_().getSpreadsheetTimeZone() || TZ; } catch (e) {}
    return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  }
  return String(v).trim();
}

function fullStudent_(s) {
  var o = {};
  for (var k in s) { if (k !== 'row') o[k] = s[k]; }
  return o;
}

function findStudent_(students, id) {
  for (var i = 0; i < students.length; i++) if (students[i].id === String(id)) return students[i];
  return null;
}

function normPhone_(s) { return String(s || '').replace(/[^0-9]/g, ''); }

/* ================= 상태 읽기 ================= */
function apiState_(p) {
  var cfg = getConfig_();
  var admin = adminOk_(p.token, cfg);
  var students = readStudents_();
  var today = todayStr_();
  var att = readAttendance_();
  var bible = readBible_();

  var list = [];
  for (var i = 0; i < students.length; i++) {
    var s = students[i];
    if (admin) {
      list.push(fullStudent_(s));
    } else {
      list.push({ id: s.id, name: s.name, klass: s.klass });
    }
  }

  var todayIds = att.byDate[today] || [];
  var stats = bibleStats_(bible.rows, today);

  var out = {
    ok: true,
    ts: new Date().toISOString(),
    serverDate: today,
    admin: admin,
    photoV: photosV_(),
    cfg: publicCfg_(cfg),
    students: list,
    total: students.length,
    att: { date: today, ids: todayIds },
    bible: { today: bible.todayIds, stats: stats }
  };
  if (admin) {
    out.attHistory = { dates: att.dates, byDate: att.byDate };
  }
  return out;
}

function readAttendance_() {
  var sh = sheet_('attend');
  var last = sh.getLastRow();
  var rows = [];
  if (last >= 2) {
    var values = sh.getRange(2, 1, last - 1, 7).getValues();
    for (var i = 0; i < values.length; i++) {
      var v = values[i];
      if (!v[0] || !v[1]) continue;
      rows.push({
        row: i + 2,
        date: fmtCellDate_(v[0]),
        id: String(v[1]),
        name: String(v[2] || ''),
        klass: String(v[3] || ''),
        time: String(v[4] || ''),
        method: String(v[5] || ''),
        by: String(v[6] || '')
      });
    }
  }
  var byDate = {};
  var dates = [];
  for (var j = 0; j < rows.length; j++) {
    var d = rows[j].date;
    if (!byDate[d]) { byDate[d] = []; dates.push(d); }
    if (byDate[d].indexOf(rows[j].id) < 0) byDate[d].push(rows[j].id);
  }
  dates.sort();
  return { rows: rows, byDate: byDate, dates: dates };
}

function readBible_() {
  var sh = sheet_('bible');
  var last = sh.getLastRow();
  var rows = [];
  if (last >= 2) {
    var values = sh.getRange(2, 1, last - 1, 5).getValues();
    for (var i = 0; i < values.length; i++) {
      var v = values[i];
      if (!v[0] || !v[1]) continue;
      rows.push({ row: i + 2, date: fmtCellDate_(v[0]), id: String(v[1]), name: String(v[2] || ''), time: String(v[3] || '') });
    }
  }
  var today = todayStr_();
  var todayIds = [];
  for (var j = 0; j < rows.length; j++) if (rows[j].date === today) todayIds.push(rows[j].id);
  return { rows: rows, todayIds: todayIds };
}

function bibleStats_(rows, today) {
  var d = new Date(today + 'T12:00:00');
  var monthKey = today.substring(0, 7);
  var t6 = new Date(d.getTime() - 183 * 86400000);
  var t1 = new Date(d.getTime() - 365 * 86400000);
  var stats = {};
  var seen = {};
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var key = r.id + '|' + r.date;
    if (seen[key]) continue;
    seen[key] = 1;
    if (!stats[r.id]) stats[r.id] = { all: 0, month: 0, half: 0, year: 0, last: '' };
    var st = stats[r.id];
    st.all += 1;
    if (r.date.substring(0, 7) === monthKey) st.month += 1;
    var dt = new Date(r.date + 'T12:00:00');
    if (dt >= t6) st.half += 1;
    if (dt >= t1) st.year += 1;
    if (!st.last || r.date > st.last) st.last = r.date;
  }
  return stats;
}

/* ================= 등록 ================= */
function apiRegister_(p) {
  var body = p.student || p;
  var name = String(body.name || '').trim();
  var phone = String(body.phone || '').trim();
  if (!name) return { ok: false, code: 'name_required', message: '이름을 입력해 주세요.' };
  var sh = sheet_('students');
  var students = readStudents_();
  var target = null;
  for (var i = 0; i < students.length; i++) {
    var s = students[i];
    if (s.name !== name) continue;
    if (phone && normPhone_(s.phone) === normPhone_(phone)) { target = s; break; }
  }
  var now = nowStr_();
  var row = [
    target ? target.id : ('S' + new Date().getTime()),
    name,
    d_(body.birth),
    String(body.church || ''),
    String(body.street || ''),
    String(body.city || ''),
    String(body.state || ''),
    String(body.zip || ''),
    phone,
    String(body.emergency || ''),
    String(body.klass || ''),
    target ? target.feePaid : 'N',
    target ? target.feeAmount : '',
    target ? d_(target.paidDate) : '',
    target ? target.memo : '',
    String(body.signature || (target ? target.signature : '')),
    target ? target.photoId : '',
    target ? target.thumb : '',
    target ? d_(target.createdAt) : d_(now),
    d_(now)
  ];
  if (target) {
    sh.getRange(target.row, 1, 1, row.length).setValues([row]);
  } else {
    sh.appendRow(row);
  }
  var saved = readStudents_();
  var mine = null;
  for (var j = 0; j < saved.length; j++) if (saved[j].id === row[0]) mine = saved[j];
  return {
    ok: true,
    updated: !!target,
    student: mine ? {
      id: mine.id, name: mine.name, klass: mine.klass, phone: mine.phone,
      feePaid: mine.feePaid, feeAmount: mine.feeAmount
    } : null
  };
}

function apiSaveStudent_(p) {
  if (!adminOk_(p.token)) return authFail_();
  var s = p.student || {};
  var students = readStudents_();
  var t = findStudent_(students, s.id);
  if (!t) return { ok: false, code: 'not_found' };
  var vals = [
    t.id, String(s.name || t.name), d_(s.birth || ''), String(s.church || ''),
    String(s.street || ''), String(s.city || ''), String(s.state || ''), String(s.zip || ''),
    String(s.phone || ''), String(s.emergency || ''), String(s.klass || ''),
    (s.feePaid === 'Y' ? 'Y' : 'N'),
    (s.feeAmount === '' || s.feeAmount === undefined) ? '' : s.feeAmount,
    d_(s.paidDate || ''), String(s.memo || ''), String(s.signature || t.signature),
    t.photoId, t.thumb, d_(t.createdAt), d_(nowStr_())
  ];
  sheet_('students').getRange(t.row, 1, 1, vals.length).setValues([vals]);
  return { ok: true };
}

function apiDeleteStudent_(p) {
  if (!adminOk_(p.token)) return authFail_();
  var students = readStudents_();
  var t = findStudent_(students, p.id);
  if (!t) return { ok: false, code: 'not_found' };
  sheet_('students').deleteRow(t.row);
  if (t.photoId) { try { DriveApp.getFileById(t.photoId).setTrashed(true); } catch (e) {} }
  return { ok: true };
}

function apiSetFee_(p) {
  if (!adminOk_(p.token)) return authFail_();
  var students = readStudents_();
  var t = findStudent_(students, p.id);
  if (!t) return { ok: false, code: 'not_found' };
  var paid = String(p.paid) === 'Y' ? 'Y' : 'N';
  var amount = (p.amount === undefined || p.amount === '') ? (t.feeAmount || getConfig_().fee) : p.amount;
  var date = p.date || (paid === 'Y' ? todayStr_() : '');
  sheet_('students').getRange(t.row, 12, 1, 3).setValues([[paid, amount, d_(date)]]);
  return { ok: true, feePaid: paid, feeAmount: amount, paidDate: date };
}

/* ================= 사진 ================= */
function photosV_() {
  return String(sheet_('settings').getRange('B2').getValue() || '');
}
function bumpPhotos_(id) {
  sheet_('settings').getRange('B2').setValue(new Date().getTime() + ':' + String(id || ''));
}

function photoFolder_() {
  var it = DriveApp.getFoldersByName(PHOTO_FOLDER_NAME);
  if (it.hasNext()) return it.next();
  return DriveApp.createFolder(PHOTO_FOLDER_NAME);
}

function apiSavePhoto_(p) {
  if (!adminOk_(p.token)) return authFail_();
  var students = readStudents_();
  var t = findStudent_(students, p.id);
  if (!t) return { ok: false, code: 'not_found' };
  var photo = String(p.photo || '');
  var thumb = String(p.thumb || '');
  if (photo.indexOf('data:image/') !== 0) return { ok: false, code: 'bad_photo' };
  var parts = photo.split(',');
  var ext = parts[0].indexOf('png') > -1 ? 'png' : 'jpg';
  var bytes = Utilities.base64Decode(parts[1]);
  var mime = ext === 'png' ? 'image/png' : 'image/jpeg';
  var blob = Utilities.newBlob(bytes, mime, t.id + '_' + t.name + '.' + ext);
  var folder = photoFolder_();
  if (t.photoId) { try { DriveApp.getFileById(t.photoId).setTrashed(true); } catch (e) {} }
  var file = folder.createFile(blob);
  sheet_('students').getRange(t.row, 17, 1, 2).setValues([[file.getId(), thumb]]);
  bumpPhotos_(t.id);
  return { ok: true, photoId: file.getId(), thumb: thumb, photoV: photosV_() };
}

function apiDeletePhoto_(p) {
  if (!adminOk_(p.token)) return authFail_();
  var students = readStudents_();
  var t = findStudent_(students, p.id);
  if (!t) return { ok: false, code: 'not_found' };
  if (t.photoId) { try { DriveApp.getFileById(t.photoId).setTrashed(true); } catch (e) {} }
  sheet_('students').getRange(t.row, 17, 1, 2).setValues([['', '']]);
  bumpPhotos_(t.id);
  return { ok: true, photoV: photosV_() };
}

function apiPhotos_(p) {
  var cfg = getConfig_();
  var v = photosV_();
  if (p.since && String(p.since) === v) return { ok: true, v: v, unchanged: true, thumbs: {} };
  var students = readStudents_();
  var thumbs = {};
  for (var i = 0; i < students.length; i++) {
    if (students[i].thumb) thumbs[students[i].id] = students[i].thumb;
  }
  return { ok: true, v: v, thumbs: thumbs };
}

function apiPhoto_(p) {
  if (!adminOk_(p.token)) return authFail_();
  var students = readStudents_();
  var t = findStudent_(students, p.id);
  if (!t || !t.photoId) return { ok: false, code: 'no_photo' };
  var blob = DriveApp.getFileById(t.photoId).getBlob();
  var data = 'data:' + blob.getContentType() + ';base64,' + Utilities.base64Encode(blob.getBytes());
  return { ok: true, data: data };
}

/* ================= 출석 ================= */
function apiCheckin_(p) {
  var students = readStudents_();
  var t = findStudent_(students, p.studentId);
  if (!t) return { ok: false, code: 'not_found' };
  var date = String(p.date || todayStr_());
  var att = readAttendance_();
  var ids = att.byDate[date] || [];
  var already = ids.indexOf(t.id) > -1;
  if (!already) {
    sheet_('attend').appendRow([d_(date), t.id, t.name, t.klass, hmStr_(), String(p.method || 'qr'), String(p.by || '')]);
    ids = ids.concat([t.id]);
  }
  return {
    ok: true, already: already, date: date, ids: ids,
    student: { id: t.id, name: t.name, klass: t.klass }
  };
}

function apiAttendanceSet_(p) {
  if (!adminOk_(p.token)) return authFail_();
  var date = String(p.date || todayStr_());
  var ids = p.ids || [];
  var students = readStudents_();
  var map = {};
  for (var i = 0; i < students.length; i++) map[students[i].id] = students[i];
  var sh = sheet_('attend');
  var last = sh.getLastRow();
  var rows = [];
  if (last >= 2) {
    var values = sh.getRange(2, 1, last - 1, 7).getValues();
    for (var j = 0; j < values.length; j++) if (fmtCellDate_(values[j][0]) === date) rows.push(j + 2);
  }
  for (var k = rows.length - 1; k >= 0; k--) sh.deleteRow(rows[k]);
  var now = hmStr_();
  var add = [];
  for (var m = 0; m < ids.length; m++) {
    var s = map[ids[m]];
    if (!s) continue;
    add.push([d_(date), s.id, s.name, s.klass, now, 'admin', String(p.by || '')]);
  }
  if (add.length) {
    sh.getRange(sh.getLastRow() + 1, 1, add.length, 7).setValues(add);
  }
  return { ok: true, date: date, ids: ids };
}

/* ================= 매일성경 ================= */
function apiBibleCheck_(p) {
  var students = readStudents_();
  var t = findStudent_(students, p.studentId);
  if (!t) return { ok: false, code: 'not_found' };
  var date = String(p.date || todayStr_());
  var bible = readBible_();
  var already = false;
  for (var i = 0; i < bible.rows.length; i++) {
    if (bible.rows[i].id === t.id && bible.rows[i].date === date) { already = true; break; }
  }
  if (!already) {
    sheet_('bible').appendRow([d_(date), t.id, t.name, hmStr_(), String(p.method || 'app')]);
    bible.rows.push({ row: 0, date: date, id: t.id, name: t.name, time: hmStr_() });
  }
  var today = todayStr_();
  var todayIds = [];
  for (var j = 0; j < bible.rows.length; j++) if (bible.rows[j].date === today) todayIds.push(bible.rows[j].id);
  var stats = bibleStats_(bible.rows, today);
  return {
    ok: true, already: already, date: date,
    bible: { today: todayIds, stats: stats },
    student: { id: t.id, name: t.name, klass: t.klass },
    mine: stats[t.id] || { all: 0, month: 0, half: 0, year: 0, last: '' }
  };
}

/* ================= 설정 저장 ================= */
function apiSaveConfig_(p) {
  if (!adminOk_(p.token)) return authFail_();
  var cur = getConfig_();
  var inc = p.cfg || {};
  for (var k in inc) {
    if (k === 'adminCode') {
      if (String(inc.adminCode || '') !== '') cur.adminCode = String(inc.adminCode);
      continue;
    }
    cur[k] = inc[k];
  }
  saveConfig_(cur);
  return { ok: true, cfg: publicCfg_(cur) };
}
