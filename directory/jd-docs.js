(function () {
  'use strict';

  /* ============================================================
     세리토스장로교회 교적부 — 전도회 양식 (매년 수정 · PDF · Word · 인쇄)
     1) 임원명단 · 명패   2) 전도회 회칙
     3) 회장단 모임자료   4) 정기모임 보고서
     ------------------------------------------------------------
     회장·부회장·총무·서기·회계 등 교인 실명은 공개 저장소에 두지 않습니다.
     잠금을 풀 때 같은 비밀번호로 푼 officers.enc.json 의 값이
     setEncryptedDefaults() 로 메모리에만 들어옵니다.
     ============================================================ */

  var LS_KEY = 'harvester_jd_docs_v1';
  var YEAR0 = '2027';

  var FORMS = [
    { k: 'officers', label: '1. 임원명단 · 명패' },
    { k: 'rules', label: '2. 전도회 회칙' },
    { k: 'leaders', label: '3. 회장단 모임자료' },
    { k: 'report', label: '4. 정기모임 보고서' }
  ];

  /* 표의 행 순서 (원본 PDF와 같게) */
  var OFF_ROWS = [
    { k: 'chair', label: '회장' },
    { k: 'vice', label: '부회장' },
    { k: 'staff', label: '총무' },
    { k: 'clerk', label: '서기' },
    { k: 'finance', label: '회계' },
    { k: 'memo', label: '' },
    { k: 'years', label: '출생연도' },
    { k: 'ages', label: '연령' },
    { k: 'pastor', label: '담당사역자' },
    { k: 'sponsor', label: '후원선교사' }
  ];

  /* 출생연도·연령·담당사역자·후원선교사는 공적 정보라 기본값으로 담습니다.
     회장·부회장·총무·서기·회계(교인 실명)는 비워 둡니다. */
  var DEFAULT_GROUPS = [
    { n: 1, years: '(    -1982년)', ages: '결혼-44세', pastor: '구자경목사', sponsor: '이기제 선교사' },
    { n: 2, years: '(1981-1977년)', ages: '45-49세', pastor: '강성진전도사', sponsor: '안경숙 선교사' },
    { n: 3, years: '(1976-1972년)', ages: '50-54세', pastor: '박석영목사', sponsor: '안일권 목사' },
    { n: 4, years: '(1971-1967년)', ages: '55-59세', pastor: '유효석목사', sponsor: '장석창 선교사' },
    { n: 5, years: '(1966-1962년)', ages: '60-64세', pastor: '박석영목사', sponsor: '임바울 선교사' },
    { n: 6, years: '(1961-1957년)', ages: '65-69세', pastor: '최용진목사', sponsor: '이태후 선교사' },
    { n: 7, years: '(1956-1952년)', ages: '70-74세', pastor: '임준성목사', sponsor: '김용인 선교사' },
    { n: 8, years: '(1951년-1947년)', ages: '75-79세', pastor: '최용진목사', sponsor: '김수환 선교사' },
    { n: 9, years: '(1946년~)', ages: '80세이상', pastor: '유효석목사', sponsor: '김성민 선교사' }
  ];

  /* 전도회 회칙 (2016.12.1 공표본) — 원문 그대로 기본값 */
  var RULES_BODY = [
    '제1장 총 칙',
    '   제1조(명칭) 본회는 미주한인예수교장로회 세리토스장로교회 제 (  ) 전도회라 칭한다.',
    '   제2조(목적) 본회는 그리스도의 인격을 본으로 삼고 회원상호간의 신앙향상과 친목을 도모하여 교회에 헌신봉사하며 지역사회에 복음전파 및 선교의 사명을 감당하고자 한다.',
    '   제3조(소속) 본회는 본교회 당회의 지도를 받는 세리토스장로교회의 지회로써 본 교회 내에 둔다.',
    '제2장 조직과 회원',
    '   제4조 본회는 세리토스장로교회에 소속을 둔  (  )세-(  )세 까지 남녀 교인으로 한다.',
    '            (단, 부부의 경우에는 남편의 연령에 준한다)',
    '   제5조 본회의 회원의 권리와 의무',
    '            ①본회의 회원은 발의권, 결의권, 선거권, 피선거권을 갖는다,',
    '            ②본회의 회원은 모든 회의에 참석할 의무와 회비납부의 의무를 갖는다.',
    '제3장 임원 및 부서',
    '   제6조 본회의 임원은 다음과 같다.',
    '            ①회장 1인  ②부회장 1인 (혹은 남녀 1인씩)  ③총무 1인  ④회계 1인  ⑤서기 1인',
    '   제7조 본회의 임원의 임기는 1년이며 직무는 다음과 같다.',
    '            ①회장: 회장은 본회를 대표하며, 모든 회의의 의장이 되며, 모든 운영의 일체를 총괄한다.',
    '            ②부회장: 부회장은 회장을 보좌하며, 회장 유고시 이를 대행한다.',
    '            ③총무: 총무는 본회의 제반 사업을 회장의 지시로 지휘, 감독한다.',
    '            ④회계: 회계는 본회의 재무관련 업무를 총괄 담당한다.',
    '            ⑤서기: 서기는 본회에 관련되는 모든 사무일체와 회의록 및 비품관리를 담당한다.',
    '   제8조  본회는 임원회의 결의로 필요한 부서를 둘 수 있다',
    '제4장 선 거',
    '   제9조  본회의 임원 선거는 정기총회에서 실시한다. (임원구성 중 결원시 임원단에서 임의로 충원할 수 있다.)',
    '   제10조 회장 선출은 임기 1년 후 전기의 부회장이 회장직에 자동선임 되거나, 투표로 선출한다.',
    '   제11조 부회장은 본회에 1년 이상 적을 둔 자로 무기명 투표로 재적의원 과반수의 출석과 출석의원 2/3이상의 찬성으로 선출하며, 2차에는 최고득표자로 정한다.',
    '   제12조 총무, 회계, 서기는 선임된 회장, 부회장의 추천에 의해 선임한다.',
    '   제13조 부장 및 차장의 선출은 임원회가 후보를 추천하고 회원들의 찬성으로 선임한다',
    '제5장 회 의',
    '   제14조 본회는 다음과 같이 회의를 갖는다.',
    '             ①정기총회: 매년 11월 마지막 주에 실시          ②임시총회: 필요시 임원회의에 의해 회장이 소집',
    '             ③월례회: 매월 1회, 넷째 주에 모이는 것을 원칙으로 한다.',
    '   제15조 임원회',
    '             ①임원회는 본회의 임원으로 소집한다.            ②임원회는 필요시 회장이 소집한다.',
    '             ③임원회의 임무와 권한은 본회가 위임한 일과 본회의 제반 운영을 계획,실행하여 본회에 보고한다.',
    '   제16조 모든회의 의결은 출석인원 과반수 이상의 찬성으로 한다.',
    '             (단, 회칙 수정과 개정은 출석회원2/3이상의 찬성을 얻어야한다.)',
    '제6장 재 정',
    '   제17조 본회의 재정은 회비 및 기타 찬조금으로 한다.',
    '   제18조 본회 재정의 지출은 본회의 의결에 따라 회계가 지출하는 것을 원칙으로 하며 임원회의 결의에 의하여 회계가 지출할 수 있다. (단, 긴급을 요하는 지출은 회장과 합의하에 선지출후 사후 승인을 얻는다.)',
    '   제19조 본회 회비의 결정은 총회에서 한다.',
    '제7장 부 칙',
    '   제20조 본회칙에 명시되지 아니한 사항은 교회의 통상관례나 규례에 준한다.',
    '    제21조 본회칙이 수정 또는 개정되었을 때에는 통과된 회칙 1부를 담당목사를 통하여 당회장에게 제출, 허락이 있어야 한다.',
    '   제22조 본회칙은 공표일 부터 유효하다. (회칙 공표일: 2016.12.1)'
  ].join('\n');

  /* 회장단 모임자료 — 기도자 등 교인 이름은 비워 두고 매년 직접 적습니다. */
  var LEADERS_LINES = [
    '- 기도 (   )',
    '- 신임 회장단 및 담당목사 소개 (담임목사님)',
    '- 전도회 목적과 방향',
    '- 격려',
    '- 내용:',
    '       1) 후원선교사를 위한 기도와 물질적 후원',
    '       2) 월례회를 통한 교제 활성화 (정기모임: 매월 마지막 주일)',
    '       3) 새로운 회원(주보참고), 경조사',
    '       4) 행사에 적극적인 참여',
    '       5) 전도회 헌신예배',
    '           6) 2027년 신년특별새벽기도회 특별찬양순서',
    '           (2027년1월7일(목)-7,8전도회, 1월8일(금)-4,5,6전도회',
    '           1월9일(토)-2,3전도회',
    '- 기타사항',
    '- 기도'
  ];

  /* ---------- 기본값 · 저장 ---------- */
  function defaultGroup(d) {
    return {
      n: d.n,
      chair: '', vice: '', staff: '', clerk: '', finance: '', memo: '',
      years: d.years, ages: d.ages, pastor: d.pastor, sponsor: d.sponsor
    };
  }

  function cloneDefault() {
    return {
      v: 2,
      tab: 'officers',
      title: YEAR0 + ' 전도회 임원명단 및 후원선교사',
      groups: DEFAULT_GROUPS.map(defaultGroup),
      badge: '1전도회 회장',
      name: '',
      nameSize: 108,
      rules: { title: '전도회 회칙', num: '', ageFrom: '', ageTo: '', body: RULES_BODY },
      leaders: {
        title: YEAR0 + ' 전도회장단 모임',
        dateLine: '12/6/2026(주일) @ 오후1시00분 2층 회의실',
        prayer: '',
        lines: LEADERS_LINES.slice()
      },
      report: {
        group: '', month: '', day: '', year: YEAR0, church: '세리토스장로교회',
        host: '', pray: '', preach: '', place: '', count: '', next: '', news: '',
        plan: '', fund: '', etc: '', chair: '', clerk: ''
      }
    };
  }

  function cloneObj(o) { return JSON.parse(JSON.stringify(o)); }

  function str(v) { return String(v == null ? '' : v); }

  function normalizeGroup(src, idx) {
    var base = defaultGroup(DEFAULT_GROUPS[idx] || { n: idx + 1, years: '', ages: '', pastor: '', sponsor: '' });
    if (!src || typeof src !== 'object') return base;
    base.chair = str(src.chair);
    base.vice = str(src.vice);
    base.staff = str(src.staff);
    base.clerk = str(src.clerk);
    base.finance = str(src.finance);
    base.memo = str(src.memo);
    if (src.years != null && src.years !== '') base.years = str(src.years);
    if (src.ages != null && src.ages !== '') base.ages = str(src.ages);
    if (src.pastor != null && src.pastor !== '') base.pastor = str(src.pastor);
    if (src.sponsor != null && src.sponsor !== '') base.sponsor = str(src.sponsor);
    return base;
  }

  /* 예전(1종 양식) 저장값을 4종 구조로 옮깁니다. 회장·부회장 이름은 그대로 살립니다. */
  function migrateOld(obj) {
    var d = cloneDefault();
    if (!obj || typeof obj !== 'object') return d;
    if (obj.title) {
      var t = str(obj.title);
      d.title = /연령\s*및\s*회장단/.test(t) ? d.title : t;
    }
    d.badge = str(obj.badge) || d.badge;
    d.name = str(obj.name);
    d.nameSize = Number(obj.nameSize) || d.nameSize;
    var rows = Array.isArray(obj.rows) ? obj.rows : [];
    rows.forEach(function (r, i) {
      if (i >= 9 || !r) return;
      d.groups[i].chair = str(r.chair);
      d.groups[i].vice = str(r.vice);
      if (r.pastor) d.groups[i].pastor = str(r.pastor);
    });
    return d;
  }

  var needSave = false;

  function loadState() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (!raw) { needSave = true; return cloneDefault(); }
      var obj = JSON.parse(raw);
      if (!obj || typeof obj !== 'object') return cloneDefault();
      if (Array.isArray(obj.rows) && !Array.isArray(obj.groups)) { needSave = true; return migrateOld(obj); }
      if (!Array.isArray(obj.groups) || !obj.groups.length) return cloneDefault();
      var d = cloneDefault();
      d.tab = obj.tab === 'rules' || obj.tab === 'leaders' || obj.tab === 'report' ? obj.tab : 'officers';
      d.title = str(obj.title) || d.title;
      d.badge = str(obj.badge) || d.badge;
      d.name = str(obj.name);
      d.nameSize = Number(obj.nameSize) || d.nameSize;
      d.groups = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (i) { return normalizeGroup(obj.groups[i], i); });
      if (obj.rules && typeof obj.rules === 'object') {
        d.rules.title = str(obj.rules.title) || d.rules.title;
        d.rules.num = str(obj.rules.num);
        d.rules.ageFrom = str(obj.rules.ageFrom);
        d.rules.ageTo = str(obj.rules.ageTo);
        if (typeof obj.rules.body === 'string' && obj.rules.body.trim()) d.rules.body = obj.rules.body;
      }
      if (obj.leaders && typeof obj.leaders === 'object') {
        d.leaders.title = str(obj.leaders.title) || d.leaders.title;
        d.leaders.dateLine = str(obj.leaders.dateLine);
        d.leaders.prayer = str(obj.leaders.prayer);
        if (Array.isArray(obj.leaders.lines) && obj.leaders.lines.length) {
          d.leaders.lines = obj.leaders.lines.map(str);
        }
      }
      if (obj.report && typeof obj.report === 'object') {
        Object.keys(d.report).forEach(function (k) { d.report[k] = str(obj.report[k]); });
      }
      return d;
    } catch (e) {
      return cloneDefault();
    }
  }

  var state = loadState();
  if (needSave) { try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) {} }
  var host = {};
  var busy = false;
  var bound = false;
  var containerRef = null;
  var logoCache = {};

  /* ============================================================
     4번 양식 — 모임보고서 제출 · 목사님 전용 모아보기
     · 기존 「전도회 모임보고서」 앱(fellowship-report)과 같은 Apps Script
       백엔드(action: submit · list · markRead)를 그대로 씁니다.
     · 담당자 코드는 앱에 넣지 않고, 입력받은 값을 token 으로 보내 서버가 확인합니다.
     ============================================================ */
  var RPT_API = 'https://script.google.com/macros/s/AKfycbxE6pjLMwhUt3i8DMXDoBd2DzbKqIhMJMblu3Axg_Yis7NrLdMOfD7wTp28YFh6xCQP/exec';
  var RPT_TOKEN_KEY = 'cpc_report_admin_token';
  var RPT_FIELDS = ['social', 'prayer', 'preacher', 'place', 'attendees', 'nextMeeting', 'memberNews', 'plan', 'finance', 'etc'];
  var rpt = { view: 'form', items: null, total: 0, unread: 0, filter: 'all', loading: false, sending: false, msg: '', msgOk: false, openId: '' };

  /* 보고서 미리보기 — 입력한 내용을 보고서 양식 그대로 보여 줍니다 (기본 펼침) */
  var RPT_PREV = true, rptPrevTimer = null;

  function rptToken() { try { return sessionStorage.getItem(RPT_TOKEN_KEY) || ''; } catch (e) { return ''; } }
  function rptSetToken(t) {
    try { if (t) sessionStorage.setItem(RPT_TOKEN_KEY, t); else sessionStorage.removeItem(RPT_TOKEN_KEY); } catch (e) {}
  }
  function rptApi(payload, timeoutMs) {
    var ctrl = ('AbortController' in window) ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, timeoutMs || 30000);
    var opts = {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow'
    };
    if (ctrl) opts.signal = ctrl.signal;
    return fetch(RPT_API, opts).then(function (r) {
      return r.text();
    }).then(function (txt) {
      clearTimeout(timer);
      var o;
      try { o = JSON.parse(txt); } catch (e) { throw new Error('서버 응답을 읽지 못했습니다.'); }
      if (o && o.ok === false) {
        var err = new Error(o.message || '요청을 처리하지 못했습니다.');
        err.payload = o;
        throw err;
      }
      return o;
    }, function (e) {
      clearTimeout(timer);
      throw e;
    });
  }
  function rptNote(msg, ok) {
    rpt.msg = msg;
    rpt.msgOk = ok === true;
    var el = document.getElementById('rpt-msg');
    if (el) {
      el.textContent = msg;
      el.className = 'jdf-rpt-msg' + (rpt.msgOk ? ' ok' : '') + (ok === false ? ' bad' : '');
    }
  }
  function rptGroupNum(v) {
    var n = parseInt(str(v).replace(/[^0-9]/g, ''), 10);
    return (n >= 1 && n <= 9) ? n : 0;
  }
  function rptFmtStamp(s) {
    return str(s).replace('T', ' ').slice(0, 16);
  }
  function rptWhen(d) {
    return [d.year ? str(d.year) + '년' : '', d.month ? str(d.month) + '월' : '', d.day ? str(d.day) + '일' : ''].filter(Boolean).join(' ') || '모임 날짜 미기재';
  }

  function saveState() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function esc(s) {
    return str(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function xmlEsc(s) {
    return str(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c];
    });
  }

  function toast(msg) { if (host.toast) host.toast(msg); }

  function isStandalone() {
    if (host.isStandaloneApp) return host.isStandaloneApp();
    return !!(window.navigator.standalone ||
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches));
  }

  function ymd() {
    var d = new Date();
    var p = function (n) { return n < 10 ? '0' + n : '' + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  function safeName(s) {
    return str(s).replace(/[\\/:*?"<>|\s]+/g, '_').replace(/^_+|_+$/g, '') || '전도회_양식';
  }

  /* 잠금 해제 후 불러온 officers.enc.json(jd2026 · jd2027)의 임원 이름을 메모리에만 담습니다.
     양식의 연도와 암호문의 연도가 다르면(예: 2026 명단을 2027 양식에) 이름을 채우지 않습니다. */
  function setEncryptedDefaults(off) {
    if (!off) return;
    var src = null;
    if (Array.isArray(off.groups) || Array.isArray(off.rows)) src = off;
    else if (off.jd2027 && (Array.isArray(off.jd2027.groups) || Array.isArray(off.jd2027.rows))) src = off.jd2027;
    else if (off.jd2026 && (Array.isArray(off.jd2026.groups) || Array.isArray(off.jd2026.rows))) src = off.jd2026;
    if (!src) return;
    var rows = Array.isArray(src.groups) ? src.groups : (Array.isArray(src.rows) ? src.rows : null);
    if (!rows) return;

    var formYear = (str(state.title).match(/(20\d{2})/) || [])[1] || YEAR0;
    var srcYear = (str(src.title).match(/(20\d{2})/) || [])[1] || str(src.year);
    if (srcYear && formYear && srcYear !== formYear) return;

    var useSaved = false;
    try {
      var saved = localStorage.getItem(LS_KEY);
      if (saved) {
        var o = JSON.parse(saved);
        useSaved = !!(o && Array.isArray(o.groups) && o.groups.some(function (g) {
          return g && (str(g.chair) || str(g.vice) || str(g.staff) || str(g.clerk) || str(g.finance));
        }));
      }
    } catch (e) { useSaved = false; }

    rows.forEach(function (r, i) {
      if (i >= 9 || !r) return;
      var g = state.groups[i];
      if (!g) return;
      if (useSaved && (str(g.chair) || str(g.vice) || str(g.staff) || str(g.clerk) || str(g.finance))) return;
      if (r.chair) g.chair = str(r.chair);
      if (r.vice) g.vice = str(r.vice);
      if (r.staff) g.staff = str(r.staff);
      if (r.clerk) g.clerk = str(r.clerk);
      if (r.finance) g.finance = str(r.finance);
      if (r.years) g.years = str(r.years);
      if (r.ages) g.ages = str(r.ages);
      if (r.pastor) g.pastor = str(r.pastor);
      if (r.sponsor) g.sponsor = str(r.sponsor);
    });
    saveState();
    var box = document.getElementById('v-jdform');
    if (containerRef && box && box.classList.contains('on')) render(containerRef);
  }

  /* ---------- Asset loading ---------- */
  function loadAssetBytes(path) {
    if (logoCache[path]) return Promise.resolve(logoCache[path]);
    return fetch(path, { cache: 'force-cache' }).then(function (r) {
      if (!r.ok) throw new Error('Asset load failed: ' + path);
      return r.arrayBuffer();
    }).then(function (buf) {
      var u8 = new Uint8Array(buf);
      logoCache[path] = u8;
      return u8;
    });
  }

  function bytesToDataUrl(u8, mime) {
    var bin = '';
    for (var i = 0; i < u8.length; i += 8192) {
      bin += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
    }
    return 'data:' + mime + ';base64,' + btoa(bin);
  }

  function loadLogo(kind) {
    var isTableLike = (kind === 'officers' || kind === 'report');
    return loadAssetBytes(isTableLike ? 'cpc-logo.jpeg' : 'cpc-logo-white.png')
      .then(function (u8) { return bytesToDataUrl(u8, isTableLike ? 'image/jpeg' : 'image/png'); });
  }

  /* ---------- Minimal ZIP (Store + CRC32) for DOCX ---------- */
  var CRC_TABLE = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function utf8(s) { return new TextEncoder().encode(s); }

  function concatU8(arrays) {
    var total = 0, i;
    for (i = 0; i < arrays.length; i++) total += arrays[i].length;
    var out = new Uint8Array(total), off = 0;
    for (i = 0; i < arrays.length; i++) { out.set(arrays[i], off); off += arrays[i].length; }
    return out;
  }

  function buildZip(files) {
    var d = new Date();
    var time = ((d.getHours() & 31) << 11) | ((d.getMinutes() & 63) << 5) | (Math.floor(d.getSeconds() / 2) & 31);
    var date = (((d.getFullYear() - 1980) & 127) << 9) | (((d.getMonth() + 1) & 15) << 5) | (d.getDate() & 31);
    var chunks = [], central = [], offset = 0;

    files.forEach(function (f) {
      var name = utf8(f.name);
      var data = f.data instanceof Uint8Array ? f.data : utf8(String(f.data));
      var crc = crc32(data);
      var local = new Uint8Array(30 + name.length);
      var lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, time, true);
      lv.setUint16(12, date, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, name.length, true);
      lv.setUint16(28, 0, true);
      local.set(name, 30);
      chunks.push(local, data);

      var cd = new Uint8Array(46 + name.length);
      var cv = new DataView(cd.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, time, true);
      cv.setUint16(14, date, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, name.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      cd.set(name, 46);
      central.push(cd);
      offset += local.length + data.length;
    });

    var cdBytes = concatU8(central);
    var end = new Uint8Array(22);
    var ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, cdBytes.length, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);
    return concatU8(chunks.concat([cdBytes, end]));
  }

  /* ============================================================
     인쇄/PDF 시트 (US Letter 세로 816×1056px)
     ============================================================ */
  function blankSpan(val, w) {
    var v = str(val).trim();
    if (v) return '<span class="jdp-vfill" style="min-width:' + w + 'px">' + esc(v) + '</span>';
    return '<span class="jdp-blank" style="min-width:' + w + 'px"></span>';
  }

  /* ---- 1. 임원명단 (원본처럼 1~4 / 5~9 두 표) ---- */
  function officerTableHTML(gs) {
    var head = '<thead><tr><th class="jh-rl"></th>' + gs.map(function (g) {
      return '<th>' + esc(g.n) + ' 전도회</th>';
    }).join('') + '</tr></thead>';

    var body = OFF_ROWS.map(function (row) {
      var cells = gs.map(function (g) {
        var v = str(g[row.k]);
        if (row.k === 'vice') {
          var lines = v.split(/\r?\n/).filter(function (ln) { return ln.trim() !== ''; });
          return '<td class="vice">' + lines.map(esc).join('<br>') + '</td>';
        }
        return '<td>' + esc(v) + '</td>';
      }).join('');
      return '<tr' + (row.k === 'memo' ? ' class="blankrow"' : '') + '>' +
        '<th class="jh-rl">' + esc(row.label) + '</th>' + cells + '</tr>';
    }).join('');

    return '<table class="jdp-off">' + head + '<tbody>' + body + '</tbody></table>';
  }

  function officerPageHTML(logoUrl) {
    var gs = state.groups;
    return '<div class="jdp-page jdp-off-page">' +
      '<div class="jdp-title-wrap"><span class="jdp-title">' + esc(state.title) + '</span></div>' +
      officerTableHTML(gs.slice(0, 4)) +
      officerTableHTML(gs.slice(4, 9)) +
      '<div class="jdp-logo-row">' +
        (logoUrl ? '<img src="' + logoUrl + '" alt="세리토스장로교회" class="jdp-logo">' : '') +
      '</div>' +
    '</div>';
  }

  /* ---- 2. 전도회 회칙 ---- */
  function rulesHeadHTML(fs) {
    return '<div class="jdp-doc-title" style="font-size:' + Math.round((fs || 12.4) * 2.05) + 'px">' +
      esc(state.rules.title || '전도회 회칙') + '</div>';
  }

  function ruleBlocks(fs) {
    var out = [];
    str(state.rules.body).split(/\r?\n/).forEach(function (line) {
      if (line.trim() === '') {
        out.push('<p class="rr-gap">&nbsp;</p>');
        return;
      }
      var sp = line.match(/^ */)[0].length;
      var pad = Math.round(sp * 3.0);
      var isCh = /^\s*제\s*\d+\s*장/.test(line);
      out.push('<p class="' + (isCh ? 'rr-ch' : 'rr') + '" style="padding-left:' + pad + 'px;font-size:' +
        (isCh ? Math.round(fs * 1.04 * 10) / 10 : fs) + 'px">' + esc(line.trim()) + '</p>');
    });
    return out;
  }

  /* ---- 3. 회장단 모임자료 ---- */
  function leadersHeadHTML(fs) {
    return '<div class="jdp-title-wrap jdp-lead-title">' +
      '<span class="jdp-title" style="font-size:' + Math.round((fs || 17) * 1.5) + 'px">' +
      esc(state.leaders.title) + '</span></div>';
  }

  function leaderBlocks(fs) {
    var out = [];
    var dl = str(state.leaders.dateLine).trim();
    if (dl) out.push('<p class="ld-date">' + esc(dl) + '</p>');
    state.leaders.lines.forEach(function (line) {
      if (!line.trim()) { out.push('<p class="ld-gap">&nbsp;</p>'); return; }
      var sp = line.match(/^ */)[0].length;
      out.push('<p class="ld" style="padding-left:' + Math.round(sp * 8) + 'px;font-size:' + fs + 'px">' +
        esc(line.trim()) + '</p>');
    });
    return out;
  }

  /* ---- 4. 정기모임 보고서 ---- */
  function reportPageHTML(logoUrl) {
    var r = state.report;
    var rows =
      '<tr><th>사 회</th><td>' + esc(r.host) + '</td><th>기 도</th><td>' + esc(r.pray) + '</td></tr>' +
      '<tr><th>말씀/설교자</th><td>' + esc(r.preach) + '</td><th>모임장소</th><td>' + esc(r.place) + '</td></tr>' +
      '<tr><th>참석인원</th><td>' + esc(r.count) + '</td><th>다음모임</th><td>' + esc(r.next) + '</td></tr>' +
      '<tr><th class="rl">회원동정</th><td colspan="3" class="tall">' + esc(r.news).replace(/\r?\n/g, '<br>') + '</td></tr>';

    return '<div class="jdp-page jdp-rep-page">' +
      '<div class="jdp-rep-head"><h1>' + blankSpan(r.group, 84) + ' 전도회 ' + blankSpan(r.month, 84) + ' 월 정기모임 보고서</h1></div>' +
      '<div class="jdp-rep-sub">' +
        '<div>' + blankSpan(r.month, 46) + '월 ' + blankSpan(r.day, 46) + '일 ' + blankSpan(r.year, 74) + '년</div>' +
        '<div class="jdp-rep-church">' + esc(r.church || '세리토스장로교회') + '</div>' +
      '</div>' +
      '<table class="jdp-rep-tbl"><tbody>' + rows + '</tbody></table>' +
      '<div class="jdp-rep-box">' +
        '<div class="jdp-rep-sec"><b>사업계획:</b><div>' + esc(r.plan) + '</div></div>' +
        '<div class="jdp-rep-sec"><b>회계보고:</b><div>' + esc(r.fund) + '</div></div>' +
        '<div class="jdp-rep-sec"><b>기타사항:</b><div>' + esc(r.etc) + '</div></div>' +
      '</div>' +
      '<div class="jdp-rep-sign">' +
        '<div>회장: <span class="jdp-signline">' + esc(r.chair) + '</span></div>' +
        '<div>서기: <span class="jdp-signline">' + esc(r.clerk) + '</span></div>' +
      '</div>' +
    '</div>';
  }

  /* ---- 명패 (기존) ---- */
  function nameFontSizeFor(text, base) {
    var len = str(text).replace(/\s+/g, '').length;
    var sz = Number(base) || 108;
    if (len >= 9) sz = Math.min(sz, 68);
    else if (len >= 7) sz = Math.min(sz, 82);
    else if (len === 6) sz = Math.min(sz, 94);
    return sz;
  }

  function plateSheetHTML(badge, name, nameSize, whiteLogoUrl) {
    var fsz = nameFontSizeFor(name, nameSize);
    return '<div class="jdp-page jdp-plate-page">' +
      '<div class="jdp-plate-inner">' +
        '<div class="jdp-bar-top"></div>' +
        '<div class="jdp-plate-mid">' +
          '<div class="jdp-badge">' + esc(badge) + '</div>' +
          '<div class="jdp-name" style="font-size:' + fsz + 'px">' + esc(name) + '</div>' +
        '</div>' +
        '<div class="jdp-bar-bot">' +
          (whiteLogoUrl ? '<img src="' + whiteLogoUrl + '" alt="세리토스장로교회" class="jdp-wlogo">' : '') +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function getAllChairPlates() {
    return state.groups.map(function (g) {
      return {
        badge: str(g.n) + '전도회 회장',
        name: str(g.chair).replace(/\s+/g, '') || '미정'
      };
    });
  }

  function getAllVicePlates() {
    var list = [];
    state.groups.forEach(function (g) {
      str(g.vice).split(/\r?\n/).forEach(function (ln) {
        var clean = ln.replace(/\s+/g, '');
        if (clean) list.push({ badge: str(g.n) + '전도회 부회장', name: clean });
      });
    });
    return list;
  }

  /* ============================================================
     여러 쪽으로 나누어 담기 (회칙·모임자료처럼 글이 긴 양식)
     ============================================================ */
  function buildPaged(stage, pageClass, headHTML, blocks) {
    stage.innerHTML = '';
    var pages = [];
    function newPage(first) {
      var p = document.createElement('div');
      p.className = 'jdp-page ' + pageClass;
      p.innerHTML = (first ? headHTML : (pageClass === 'jdp-text-page' ? '<div class="jdp-doc-title jdp-cont">(계속)</div>' : '')) +
        '<div class="pg-body"></div>';
      stage.appendChild(p);
      pages.push(p);
      return p.querySelector('.pg-body');
    }
    var body = newPage(true);
    blocks.forEach(function (html) {
      var holder = document.createElement('div');
      holder.innerHTML = html;
      var node = holder.firstElementChild;
      if (!node) return;
      body.appendChild(node);
      if (body.scrollHeight > body.clientHeight + 1 && body.childElementCount > 1) {
        body.removeChild(node);
        body = newPage(false);
        body.appendChild(node);
      }
    });
    return pages;
  }

  function fitPaged(stage, pageClass, headFn, blocksFn, sizes) {
    var pages = null;
    for (var i = 0; i < sizes.length; i++) {
      var fs = sizes[i];
      pages = buildPaged(stage, pageClass, headFn(fs), blocksFn(fs));
      if (pages.length === 1) return { pages: pages, fs: fs };
    }
    /* 한 쪽에 다 들어가지 않으면 가장 읽기 좋은 크기로 첫 쪽을 끝까지 채웁니다. */
    return { pages: pages, fs: sizes[sizes.length - 1] };
  }

  function composePages(stage, kind, logoUrl) {
    stage.innerHTML = '';
    if (kind === 'officers') {
      stage.innerHTML = officerPageHTML(logoUrl);
    } else if (kind === 'rules') {
      fitPaged(stage, 'jdp-text-page', rulesHeadHTML, ruleBlocks, [12.6, 12.2, 11.8, 11.4, 11, 10.6, 10.2, 9.8, 9.4]);
    } else if (kind === 'leaders') {
      fitPaged(stage, 'jdp-lead-page', leadersHeadHTML, leaderBlocks, [17.5, 16.5, 15.5, 14.5, 13.5]);
    } else if (kind === 'report') {
      stage.innerHTML = reportPageHTML(logoUrl);
      fitReportText(stage);
    } else if (kind === 'plates9') {
      stage.innerHTML = getAllChairPlates().map(function (p) {
        return plateSheetHTML(p.badge, p.name, state.nameSize, logoUrl);
      }).join('');
    } else if (kind === 'viceAll') {
      stage.innerHTML = getAllVicePlates().map(function (p) {
        return plateSheetHTML(p.badge, p.name, state.nameSize, logoUrl);
      }).join('');
    } else {
      stage.innerHTML = plateSheetHTML(state.badge, state.name, state.nameSize, logoUrl);
    }
  }

  /* 보고서 본문이 넘치면 글자를 조금씩 줄여 한 쪽에 맞춥니다. */
  function fitReportText(stage) {
    var box = stage.querySelector('.jdp-rep-box');
    if (!box) return;
    var size = 13;
    box.style.fontSize = size + 'px';
    var guard = 0;
    while (box.scrollHeight > box.clientHeight + 1 && size > 8.5 && guard < 40) {
      size -= 0.5;
      box.style.fontSize = size + 'px';
      guard++;
    }
  }

  /* ============================================================
     저장 / 공유
     ============================================================ */
  function saveBlob(blob, filename, mime) {
    var file = null;
    try { file = new File([blob], filename, { type: mime }); } catch (e) { file = null; }
    if (isStandalone() && file && navigator.share && navigator.canShare) {
      try {
        if (navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], title: filename }).then(function () {
            toast('파일을 내보냈습니다 · ' + filename);
          }, function (err) {
            if (err && err.name === 'AbortError') return;
            triggerDownload(blob, filename);
          });
          return;
        }
      } catch (e) {}
    }
    triggerDownload(blob, filename);
  }

  function triggerDownload(blob, filename) {
    try {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = filename; a.rel = 'noopener';
      document.body.appendChild(a); a.click();
      setTimeout(function () {
        if (a.parentNode) a.parentNode.removeChild(a);
        URL.revokeObjectURL(url);
      }, 4000);
      toast('저장했습니다 · ' + filename);
    } catch (e) {
      toast('저장에 실패했습니다');
    }
  }

  function labelFor(kind) {
    if (kind === 'officers') return '전도회 임원명단 및 후원선교사';
    if (kind === 'rules') return '전도회 회칙';
    if (kind === 'leaders') return '전도회장단 모임자료';
    if (kind === 'report') return '전도회 정기모임 보고서';
    if (kind === 'plates9') return '전도회 회장 명패 전체(9장)';
    if (kind === 'viceAll') return '전도회 부회장 명패 전체';
    return '전도회 명패';
  }

  function fileNameFor(kind, ext) {
    var base;
    if (kind === 'officers') base = state.title || '전도회_임원명단';
    else if (kind === 'rules') base = '전도회_회칙';
    else if (kind === 'leaders') base = state.leaders.title || '전도회장단_모임자료';
    else if (kind === 'report') base = str(state.report.group) + '전도회_' + str(state.report.month) + '월_정기모임_보고서';
    else if (kind === 'plates9') return '전도회_회장_명패_전체_' + ymd() + '.' + ext;
    else if (kind === 'viceAll') return '전도회_부회장_명패_전체_' + ymd() + '.' + ext;
    else base = str(state.badge) + '_' + str(state.name);
    return safeName(base) + '.' + ext;
  }

  /* ---------- PDF ---------- */
  function exportPdf(kind) {
    if (busy) { toast('변환 중입니다 — 잠시만 기다려 주세요'); return; }
    if (!host.ensurePdfLibs) { toast('PDF 도구를 찾을 수 없습니다'); return; }
    busy = true;
    var label = labelFor(kind);
    var fname = fileNameFor(kind, 'pdf');

    if (host.openDlg) {
      host.openDlg('<h3>' + esc(label) + ' PDF</h3><p id="jdpMsg">Letter 세로 PDF를 만드는 중입니다…</p>' +
        '<div class="dlg-actions"><button class="ghost" data-dlg="close">닫기</button></div>');
    }

    var stage = document.createElement('div');
    stage.className = 'jdp-stage';
    var canvases = [];

    Promise.all([host.ensurePdfLibs(), loadLogo(kind)]).then(function (res) {
      document.body.appendChild(stage);       // 쪽 나눔 측정을 위해 먼저 붙입니다
      composePages(stage, kind, res[1]);

      var pages = stage.querySelectorAll('.jdp-page');
      var chain = Promise.resolve();
      for (var i = 0; i < pages.length; i++) {
        (function (el, idx, total) {
          chain = chain.then(function () {
            var m = document.getElementById('jdpMsg');
            if (m) m.textContent = 'PDF 생성 중… (' + (idx + 1) + '/' + total + '쪽)';
            return window.html2canvas(el, {
              scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false,
              width: 816, height: 1056, windowWidth: 1024, windowHeight: 1200, scrollX: 0, scrollY: 0
            }).then(function (c) { canvases.push(c); });
          });
        })(pages[i], i, pages.length);
      }
      return chain;
    }).then(function () {
      var JsPDF = window.jspdf.jsPDF;
      var pdf = new JsPDF({ unit: 'mm', format: 'letter', orientation: 'portrait', compress: true });
      for (var i = 0; i < canvases.length; i++) {
        if (i) pdf.addPage('letter', 'portrait');
        pdf.addImage(canvases[i].toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, 215.9, 279.4, 'jp' + i, 'FAST');
      }
      var blob = pdf.output('blob');
      if (stage.parentNode) stage.parentNode.removeChild(stage);
      busy = false;
      window.__JD_LAST_FILE__ = { blob: blob, name: fname, mime: 'application/pdf' };
      var kb = Math.round(blob.size / 1024);
      var sz = kb >= 1024 ? (kb / 1024).toFixed(1) + 'MB' : kb + 'KB';
      if (host.openDlg) {
        host.openDlg('<h3>' + esc(label) + ' PDF</h3>' +
          '<p>Letter 세로 <b>' + canvases.length + '쪽</b> (' + sz + ') PDF를 만들었습니다.</p>' +
          '<div class="dlg-actions"><button class="primary" data-dlg="jddownload">PDF 저장 / 공유</button>' +
          '<button class="ghost" data-dlg="close">닫기</button></div>');
      }
      if (!isStandalone()) saveBlob(blob, fname, 'application/pdf');
    })['catch'](function (err) {
      if (stage.parentNode) stage.parentNode.removeChild(stage);
      busy = false;
      toast('PDF 생성 오류: ' + (err && err.message ? err.message : '알 수 없음'));
    });
  }

  /* ---------- 인쇄 (일반 브라우저: window.print / iPad 홈 화면 앱: PDF) ---------- */
  function printDoc(kind) {
    if (isStandalone()) { exportPdf(kind); return; }
    var stale = document.getElementById('jdt-print-page');
    if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
    document.body.classList.remove('jdt-printing');
    var area = document.getElementById('jd-print-area');
    if (!area) return;
    loadLogo(kind).then(function (logoUrl) {
      var stage = document.createElement('div');
      stage.className = 'jdp-stage';
      document.body.appendChild(stage);
      composePages(stage, kind, logoUrl);
      area.innerHTML = stage.innerHTML;
      document.body.removeChild(stage);

      document.body.classList.add('jd-printing');
      var done = false;
      function cleanup() {
        if (done) return;
        done = true;
        window.removeEventListener('afterprint', cleanup);
        document.removeEventListener('afterprint', cleanup);
        setTimeout(function () {
          document.body.classList.remove('jd-printing');
          area.innerHTML = '';
        }, 300);
      }
      window.addEventListener('afterprint', cleanup);
      document.addEventListener('afterprint', cleanup);
      try {
        window.print();
      } catch (e) {
        cleanup();
        exportPdf(kind);
      }
    });
  }

  /* ============================================================
     Word(.docx)
     ============================================================ */
  function docxImageBlock(rId, cx, cy, name) {
    return '<w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">' +
      '<wp:extent cx="' + cx + '" cy="' + cy + '"/>' +
      '<wp:docPr id="1" name="' + xmlEsc(name) + '"/>' +
      '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">' +
        '<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
          '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
            '<pic:nvPicPr><pic:cNvPr id="0" name="' + xmlEsc(name) + '"/><pic:cNvPicPr/></pic:nvPicPr>' +
            '<pic:blipFill><a:blip r:embed="' + rId + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>' +
            '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm>' +
              '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>' +
          '</pic:pic>' +
        '</a:graphicData>' +
      '</a:graphic>' +
    '</wp:inline></w:drawing>';
  }

  function docxRun(text, opts) {
    opts = opts || {};
    var sz = (opts.pt || 13) * 2;
    var font = opts.font || '맑은 고딕';
    var color = opts.color ? '<w:color w:val="' + opts.color + '"/>' : '';
    var bold = opts.bold ? '<w:b/><w:bCs/>' : '';
    var u = opts.underline ? '<w:u w:val="single"/>' : '';
    var lines = str(text).split(/\r?\n/);
    var inner = lines.map(function (ln, idx) {
      return (idx ? '<w:br/>' : '') + '<w:t xml:space="preserve">' + xmlEsc(ln) + '</w:t>';
    }).join('');
    return '<w:r><w:rPr><w:rFonts w:ascii="' + font + '" w:eastAsia="' + font + '" w:hAnsi="' + font + '"/>' +
      bold + u + color + '<w:sz w:val="' + sz + '"/><w:szCs w:val="' + sz + '"/></w:rPr>' + inner + '</w:r>';
  }

  function dxP(text, o) {
    o = o || {};
    var sp = '<w:spacing w:before="' + (o.before || 0) + '" w:after="' + (o.after || 0) + '"' +
      (o.line ? ' w:line="' + o.line + '" w:lineRule="auto"' : '') + '/>';
    var ind = o.indent ? '<w:ind w:left="' + o.indent + '"/>' : '';
    var jc = o.align ? '<w:jc w:val="' + o.align + '"/>' : '';
    return '<w:p><w:pPr>' + sp + ind + jc + '</w:pPr>' + docxRun(text, o) + '</w:p>';
  }

  function dxTable(rows, opts) {
    opts = opts || {};
    var widths = opts.widths || [];
    var total = widths.reduce(function (a, b) { return a + b; }, 0) || 9660;
    var grid = widths.map(function (w) { return '<w:gridCol w:w="' + w + '"/>'; }).join('');
    var bs = opts.border === false ? '<w:tblBorders><w:top w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:left w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:bottom w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:right w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:insideH w:val="none" w:sz="0" w:space="0" w:color="auto"/><w:insideV w:val="none" w:sz="0" w:space="0" w:color="auto"/></w:tblBorders>' :
      '<w:tblBorders>' +
        '<w:top w:val="single" w:sz="14" w:space="0" w:color="111111"/>' +
        '<w:left w:val="single" w:sz="14" w:space="0" w:color="111111"/>' +
        '<w:bottom w:val="single" w:sz="14" w:space="0" w:color="111111"/>' +
        '<w:right w:val="single" w:sz="14" w:space="0" w:color="111111"/>' +
        '<w:insideH w:val="single" w:sz="6" w:space="0" w:color="333333"/>' +
        '<w:insideV w:val="single" w:sz="6" w:space="0" w:color="333333"/>' +
      '</w:tblBorders>';
    var trs = rows.map(function (row) {
      var ci = 0;
      var cells = row.map(function (c) {
        var cell = (typeof c === 'string' || typeof c === 'number') ? { t: str(c) } : (c || {});
        var span = cell.span || 1;
        var w = 0;
        for (var k = 0; k < span; k++) w += widths[ci + k] || Math.floor(total / row.length);
        ci += span;
        var shd = cell.fill ? '<w:shd w:val="clear" w:color="auto" w:fill="' + cell.fill + '"/>' : '';
        var spanXml = span > 1 ? '<w:gridSpan w:val="' + span + '"/>' : '';
        return '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' + spanXml + shd +
          '<w:vAlign w:val="' + (cell.valign || 'center') + '"/>' +
          '<w:tcMar><w:top w:w="60" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/>' +
          '<w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tcMar></w:tcPr>' +
          dxP(cell.t || '', { pt: cell.pt || 10.5, bold: cell.bold, align: cell.align || 'center', line: 240 }) +
          '</w:tc>';
      }).join('');
      return '<w:tr><w:trPr><w:trHeight w:val="' + (opts.rowH || 400) + '" w:hRule="atLeast"/></w:trPr>' +
        cells + '</w:tr>';
    }).join('');
    return '<w:tbl><w:tblPr><w:tblW w:w="' + total + '" w:type="dxa"/><w:jc w:val="center"/>' + bs +
      '</w:tblPr><w:tblGrid>' + grid + '</w:tblGrid>' + trs + '</w:tbl>';
  }

  function docxBodyFor(kind) {
    var pageBreak = '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
    var sectLetter = '<w:sectPr><w:pgSz w:w="12240" w:h="15840"/>' +
      '<w:pgMar w:top="1000" w:right="1100" w:bottom="900" w:left="1100"/></w:sectPr>';

    if (kind === 'officers') {
      var widths = [1250, 2100, 2100, 2100, 2100];
      var headRow = [{ t: '', bold: true }].concat(state.groups.slice(0, 4).map(function (g) {
        return { t: str(g.n) + ' 전도회', bold: true };
      }));
      var headRow2 = [{ t: '', bold: true }].concat(state.groups.slice(4, 9).map(function (g) {
        return { t: str(g.n) + ' 전도회', bold: true };
      }));
      function dataRows(gs) {
        return OFF_ROWS.map(function (row) {
          var cells = [{ t: row.label, bold: true, align: 'center' }];
          gs.forEach(function (g) { cells.push({ t: str(g[row.k]), align: 'center' }); });
          return cells;
        });
      }
      return dxP(state.title, { pt: 20, bold: true, underline: true, align: 'center', after: 240 }) +
        dxTable([headRow].concat(dataRows(state.groups.slice(0, 4))), { widths: widths, rowH: 420 }) +
        dxP('', { pt: 8, after: 120 }) +
        dxTable([headRow2].concat(dataRows(state.groups.slice(4, 9))), { widths: widths, rowH: 420 }) +
        '<w:p><w:pPr><w:jc w:val="right"/><w:spacing w:before="240"/></w:pPr>' +
          '<w:r>' + docxImageBlock('rId1', 2160000, 728000, 'cpc-logo') + '</w:r></w:p>' +
        sectLetter;
    }

    if (kind === 'rules') {
      var body = str(state.rules.body).split(/\r?\n/).map(function (line) {
        if (!line.trim()) return dxP('', { pt: 9, after: 0 });
        var sp = line.match(/^ */)[0].length;
        var isCh = /^\s*제\s*\d+\s*장/.test(line);
        return dxP(line.trim(), {
          pt: isCh ? 11 : 10, bold: isCh, align: 'both',
          indent: Math.round(sp * 45), before: isCh ? 160 : 40, after: 20, line: 300
        });
      }).join('');
      return dxP(state.rules.title || '전도회 회칙', { pt: 20, bold: true, align: 'center', after: 320 }) + body + sectLetter;
    }

    if (kind === 'leaders') {
      var lines = state.leaders.lines.map(function (line) {
        if (!line.trim()) return dxP('', { pt: 10, after: 80 });
        var sp = line.match(/^ */)[0].length;
        return dxP(line.trim(), { pt: 13, indent: Math.round(sp * 68), after: 220, line: 300 });
      }).join('');
      return dxP(state.leaders.title, { pt: 22, bold: true, underline: true, align: 'center', after: 260 }) +
        dxP(state.leaders.dateLine, { pt: 13, align: 'right', after: 420 }) +
        lines + sectLetter;
    }

    /* report */
    var r = state.report;
    var w4 = [1500, 3330, 1500, 3330];
    var inner = [
      [{ t: '사 회', bold: true }, { t: r.host }, { t: '기 도', bold: true }, { t: r.pray }],
      [{ t: '말씀/설교자', bold: true }, { t: r.preach }, { t: '모임장소', bold: true }, { t: r.place }],
      [{ t: '참석인원', bold: true }, { t: r.count }, { t: '다음모임', bold: true }, { t: r.next }],
      [{ t: '회원동정', bold: true }, { t: r.news, span: 3, align: 'left', valign: 'top' }]
    ];
    var box = '<w:tbl><w:tblPr><w:tblW w:w="9660" w:type="dxa"/>' +
      '<w:tblBorders><w:top w:val="single" w:sz="14" w:space="0" w:color="111111"/>' +
      '<w:left w:val="single" w:sz="14" w:space="0" w:color="111111"/>' +
      '<w:bottom w:val="single" w:sz="14" w:space="0" w:color="111111"/>' +
      '<w:right w:val="single" w:sz="14" w:space="0" w:color="111111"/></w:tblBorders></w:tblPr>' +
      '<w:tblGrid><w:gridCol w:w="9660"/></w:tblGrid><w:tr><w:trPr><w:trHeight w:val="7200" w:hRule="atLeast"/></w:trPr>' +
      '<w:tc><w:tcPr><w:tcW w:w="9660" w:type="dxa"/><w:vAlign w:val="top"/></w:tcPr>' +
        dxP('사업계획:', { pt: 11, bold: true, after: 60 }) + dxP(r.plan, { pt: 10.5, after: 620 }) +
        dxP('회계보고:', { pt: 11, bold: true, after: 60 }) + dxP(r.fund, { pt: 10.5, after: 620 }) +
        dxP('기타사항:', { pt: 11, bold: true, after: 60 }) + dxP(r.etc, { pt: 10.5, after: 120 }) +
      '</w:tc></w:tr></w:tbl>';

    return '<w:p><w:pPr><w:spacing w:before="120" w:after="120"/></w:pPr>' +
        docxRun('     ', { pt: 18 }) + docxRun(str(r.group) + '     ', { pt: 18, bold: true, underline: true }) +
        docxRun('전도회 ', { pt: 18, bold: true }) + docxRun(str(r.month) + '     ', { pt: 18, bold: true, underline: true }) +
        docxRun('월 정기모임 보고서', { pt: 18, bold: true }) +
      '</w:p>' +
      dxP(str(r.month) + '월     ' + str(r.day) + '일       ' + str(r.year) + '년', { pt: 10.5, align: 'left', after: 0 }) +
      dxP(r.church || '세리토스장로교회', { pt: 10.5, align: 'right', after: 60 }) +
      dxTable(inner, { widths: w4, rowH: 460 }) +
      box +
      dxP('', { pt: 10, after: 160 }) +
      dxP('회장: ' + str(r.chair) + '                    ', { pt: 11, align: 'right', after: 80 }) +
      dxP('서기: ' + str(r.clerk) + '                    ', { pt: 11, align: 'right', after: 80 }) +
      sectLetter;
  }

  function exportDocx(kind) {
    if (busy) { toast('변환 중입니다 — 잠시만 기다려 주세요'); return; }
    busy = true;
    var fname = fileNameFor(kind, 'docx');
    var assetPath = (kind === 'officers' || kind === 'table' || kind === 'report') ? 'cpc-logo.jpeg' : 'cpc-logo-white.png';
    var imgExt = (kind === 'officers' || kind === 'table' || kind === 'report') ? 'jpeg' : 'png';
    var imgMime = (kind === 'officers' || kind === 'table' || kind === 'report') ? 'image/jpeg' : 'image/png';
    var mediaName = 'word/media/logo.' + imgExt;

    var needImg = (kind === 'officers' || kind === 'report' || kind === 'plates9' || kind === 'viceAll' || kind === 'plate');
    var imgJob = needImg ? loadAssetBytes(assetPath) : Promise.resolve(null);

    imgJob.then(function (imgBytes) {
      var bodyXml;
      if (kind === 'plates9' || kind === 'viceAll' || kind === 'plate') {
        var plates = (kind === 'plates9') ? getAllChairPlates() :
                     ((kind === 'viceAll') ? getAllVicePlates() : [{ badge: state.badge, name: state.name }]);
        bodyXml = plates.map(function (p, idx) {
          var fsz = Math.round(nameFontSizeFor(p.name, state.nameSize) * 0.72);
          var barTop = '<w:tbl><w:tblPr><w:tblW w:w="12240" w:type="dxa"/></w:tblPr>' +
            '<w:tblGrid><w:gridCol w:w="12240"/></w:tblGrid>' +
            '<w:tr><w:trPr><w:trHeight w:val="560" w:hRule="exact"/></w:trPr>' +
              '<w:tc><w:tcPr><w:tcW w:w="12240" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="4B62AC"/></w:tcPr>' +
              '<w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr></w:p></w:tc></w:tr></w:tbl>';
          var badgeTbl = '<w:tbl><w:tblPr><w:tblW w:w="6800" w:type="dxa"/><w:jc w:val="center"/></w:tblPr>' +
            '<w:tblGrid><w:gridCol w:w="6800"/></w:tblGrid>' +
            '<w:tr><w:trPr><w:trHeight w:val="820" w:hRule="atLeast"/></w:trPr>' +
              '<w:tc><w:tcPr><w:tcW w:w="6800" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="4B62AC"/>' +
              '<w:vAlign w:val="center"/><w:tcMar><w:top w:w="120" w:type="dxa"/><w:bottom w:w="120" w:type="dxa"/></w:tcMar></w:tcPr>' +
              '<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="0" w:after="0"/></w:pPr>' +
                docxRun(p.badge, { pt: 28, bold: true, color: 'FFFFFF' }) +
              '</w:p></w:tc></w:tr></w:tbl>';
          var namePara = '<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="460" w:after="900"/></w:pPr>' +
            docxRun(p.name, { pt: fsz, bold: true, color: '111111' }) + '</w:p>';
          var barBot = '<w:tbl><w:tblPr><w:tblW w:w="12240" w:type="dxa"/></w:tblPr>' +
            '<w:tblGrid><w:gridCol w:w="12240"/></w:tblGrid>' +
            '<w:tr><w:trPr><w:trHeight w:val="680" w:hRule="exact"/></w:trPr>' +
              '<w:tc><w:tcPr><w:tcW w:w="12240" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="4B62AC"/>' +
              '<w:vAlign w:val="center"/><w:tcMar><w:right w:w="320" w:type="dxa"/></w:tcMar></w:tcPr>' +
              '<w:p><w:pPr><w:jc w:val="right"/><w:spacing w:before="0" w:after="0"/></w:pPr>' +
                '<w:r>' + docxImageBlock('rId1', 1180000, 398000, 'cpc-logo-white') + '</w:r>' +
              '</w:p></w:tc></w:tr></w:tbl>';
          var spacer = '<w:p><w:pPr><w:spacing w:before="4600" w:after="400"/></w:pPr></w:p>';
          var brk = idx < plates.length - 1 ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' : '';
          return spacer + barTop + '<w:p><w:pPr><w:spacing w:before="360" w:after="0"/></w:pPr></w:p>' +
            badgeTbl + namePara + barBot + brk;
        }).join('');
        bodyXml = bodyXml +
          '<w:sectPr><w:pgSz w:w="12240" w:h="15840"/>' +
          '<w:pgMar w:top="0" w:right="0" w:bottom="0" w:left="0"/></w:sectPr>';
      } else {
        bodyXml = docxBodyFor(kind);
      }

      var contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/contenttypes">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Default Extension="' + imgExt + '" ContentType="' + imgMime + '"/>' +
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
        '</Types>';

      var rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
        '</Relationships>';

      var docRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo.' + imgExt + '"/>' +
        '</Relationships>';

      var documentXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
        'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">' +
        '<w:body>' + bodyXml + '</w:body></w:document>';

      var files = [
        { name: '[Content_Types].xml', data: contentTypes },
        { name: '_rels/.rels', data: rootRels },
        { name: 'word/_rels/document.xml.rels', data: docRels },
        { name: 'word/document.xml', data: documentXml }
      ];
      if (imgBytes) files.push({ name: mediaName, data: imgBytes });

      var zipBytes = buildZip(files);
      var mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      var blob = new Blob([zipBytes], { type: mime });
      busy = false;
      window.__JD_LAST_FILE__ = { blob: blob, name: fname, mime: mime };
      if (isStandalone() && host.openDlg) {
        host.openDlg('<h3>Word(.docx) 파일 준비 완료</h3>' +
          '<p><b>' + esc(fname) + '</b> 파일을 만들었습니다. 아래 버튼을 눌러 저장하거나 공유하세요.</p>' +
          '<div class="dlg-actions"><button class="primary" data-dlg="jddownload">Word 파일 저장 / 공유</button>' +
          '<button class="ghost" data-dlg="close">닫기</button></div>');
      } else {
        saveBlob(blob, fname, mime);
      }
    })['catch'](function (err) {
      busy = false;
      toast('Word 생성 오류: ' + (err && err.message ? err.message : '알 수 없음'));
    });
  }

  /* ============================================================
     편집 화면
     ============================================================ */
  function setPath(path, val) {
    var parts = str(path).split('.');
    var o = state;
    for (var i = 0; i < parts.length - 1; i++) {
      if (!o[parts[i]] || typeof o[parts[i]] !== 'object') o[parts[i]] = {};
      o = o[parts[i]];
    }
    o[parts[parts.length - 1]] = val;
  }

  function getPath(path) {
    var parts = str(path).split('.');
    var o = state;
    for (var i = 0; i < parts.length; i++) {
      if (o == null) return '';
      o = o[parts[i]];
    }
    return o == null ? '' : o;
  }

  function field(label, path, opts) {
    opts = opts || {};
    var val = str(getPath(path));
    var inner;
    if (opts.area) {
      inner = '<textarea class="jdf-ta" rows="' + (opts.rows || 3) + '" data-f="' + path + '" placeholder="' +
        esc(opts.ph || '') + '">' + esc(val) + '</textarea>';
    } else {
      inner = '<input type="text" class="jdf-in" data-f="' + path + '" value="' + esc(val) + '" placeholder="' +
        esc(opts.ph || '') + '">';
    }
    return '<label class="jf' + (opts.wide ? ' wide' : '') + '"><span>' + esc(label) + '</span>' + inner + '</label>';
  }

  function gfield(i, k, label, area, wide) {
    var val = str(state.groups[i][k]);
    var inner = area
      ? '<textarea class="jdf-ta" rows="2" data-g="' + i + '" data-k="' + k + '">' + esc(val) + '</textarea>'
      : '<input type="text" class="jdf-in" data-g="' + i + '" data-k="' + k + '" value="' + esc(val) + '">';
    return '<label class="jf' + (area || wide ? ' wide' : '') + '"><span>' + esc(label) + '</span>' + inner + '</label>';
  }

  function groupCardsHTML() {
    return '<div class="jdf-gcards">' + state.groups.map(function (g, i) {
      return '<div class="jdf-gcard">' +
        '<div class="jdf-gh"><b>' + esc(g.n) + ' 전도회</b><span data-gh="' + i + '">' +
          (str(g.chair).trim() || '회장 미입력') + '</span></div>' +
        '<div class="jdf-gbody">' +
          gfield(i, 'chair', '회장', false, true) +
          gfield(i, 'vice', '부회장 (줄바꿈 가능)', true) +
          gfield(i, 'staff', '총무') +
          gfield(i, 'clerk', '서기') +
          gfield(i, 'finance', '회계') +
          gfield(i, 'memo', '비고 (표의 빈 행)') +
          gfield(i, 'years', '출생연도') +
          gfield(i, 'ages', '연령') +
          gfield(i, 'pastor', '담당사역자') +
          gfield(i, 'sponsor', '후원선교사') +
        '</div>' +
      '</div>';
    }).join('') + '</div>';
  }

  function actionsHTML(kinds) {
    return '<div class="jdf-actions">' + kinds.map(function (a) {
      return '<button type="button" class="jdf-btn ' + (a.cls || '') + '" data-act="' + a.act + '">' + a.label + '</button>';
    }).join('') + '</div>';
  }

  function buildQuickChipsHtml() {
    var curBadge = str(state.badge).trim();
    var curName = str(state.name).replace(/\s+/g, '');
    var chairHtml = state.groups.map(function (g) {
      var b = str(g.n) + '전도회 회장';
      var n = str(g.chair).replace(/\s+/g, '');
      var act = (curBadge === b && curName === n) ? ' active' : '';
      return '<button type="button" class="jdf-chip' + act + '" data-jdbadge="' + esc(b) + '" data-jdname="' + esc(n) + '">' +
        esc(str(g.n) + '전도회 · ' + (str(g.chair).trim() || '미정')) + '</button>';
    }).join('');

    var viceHtml = '';
    state.groups.forEach(function (g) {
      var b = str(g.n) + '전도회 부회장';
      str(g.vice).split(/\r?\n/).forEach(function (ln) {
        var raw = ln.trim();
        if (!raw) return;
        var n = raw.replace(/\s+/g, '');
        var act = (curBadge === b && curName === n) ? ' active' : '';
        viceHtml += '<button type="button" class="jdf-chip vice' + act + '" data-jdbadge="' + esc(b) + '" data-jdname="' + esc(n) + '">' +
          esc(str(g.n) + '전도회 · ' + raw) + '</button>';
      });
    });

    return '<div class="jdf-chiprow"><span class="jdf-chiplbl">회장</span>' + chairHtml + '</div>' +
      '<div class="jdf-chiprow"><span class="jdf-chiplbl vice">부회장</span>' + viceHtml + '</div>';
  }

  function renderPreviewPlate() {
    var box = document.getElementById('jdpPreviewBox');
    if (!box) return;
    var fsz = Math.round(nameFontSizeFor(state.name, state.nameSize) * 0.42);
    box.innerHTML =
      '<div class="jdp-pv-bar"></div>' +
      '<div class="jdp-pv-mid">' +
        '<div class="jdp-pv-badge">' + esc(state.badge || ' ') + '</div>' +
        '<div class="jdp-pv-name" style="font-size:' + fsz + 'px">' + esc(state.name || ' ') + '</div>' +
      '</div>' +
      '<div class="jdp-pv-bar bot"><img src="cpc-logo-white.png" alt="세리토스장로교회"></div>';
  }

  function renderQuickChips() {
    var box = document.getElementById('jdfChipGroup');
    if (box) box.innerHTML = buildQuickChipsHtml();
  }

  function officersPanel() {
    return '<div class="jdf-card">' +
        '<div class="jdf-top">' +
          '<label class="jdf-titlelbl"><span>문서 제목 (연도 포함)</span>' +
            '<input type="text" class="jdf-titlein" data-f="title" value="' + esc(state.title) + '"></label>' +
          '<div class="jdf-topbtns">' +
            '<button type="button" class="jdf-btn" data-act="yearPlus">＋1년 (제목)</button>' +
            '<button type="button" class="jdf-btn ghost" data-act="yearMinus">−1년</button>' +
            '<button type="button" class="jdf-btn ghost" data-act="bandPlus">출생연도·연령 ＋1</button>' +
            '<button type="button" class="jdf-btn ghost" data-act="resetOfficers">초기값 복원</button>' +
          '</div>' +
        '</div>' +
        '<h3 class="jdf-sub">전도회별 임원 · 출생연도 · 연령 · 담당사역자 · 후원선교사</h3>' +
        '<p class="jdf-hint">표에 그대로 들어갑니다. 부회장은 <b>줄을 바꿔</b> 두 사람까지 적을 수 있습니다. ' +
          '출생연도·연령·담당사역자·후원선교사는 기본값이 들어 있으니 매년 <b>[출생연도·연령 ＋1]</b>만 눌러 주세요.</p>' +
        groupCardsHTML() +
        actionsHTML([
          { act: 'pdfOfficers', label: '📄 이 표 PDF', cls: 'primary' },
          { act: 'docxOfficers', label: '📘 이 표 Word(.docx)', cls: 'word' },
          { act: 'printOfficers', label: '🖨️ 표 인쇄' }
        ]) +
      '</div>' +
      '<div class="jdf-card">' +
        '<h3 class="jdf-sub">전도회 회장 · 부회장 명패 (표지)</h3>' +
        '<p class="jdf-hint">아래 <b>회장 · 부회장</b> 버튼을 누르면 바로 채워지고, 직접 수정해서 1장 또는 전체를 출력할 수 있습니다.</p>' +
        '<div class="jdf-chipgroup" id="jdfChipGroup">' + buildQuickChipsHtml() + '</div>' +
        '<div class="jdf-plategrid">' +
          '<div class="jdf-plateform">' +
            '<label><span>상단 직책 배지</span><input type="text" id="jdfBadge" value="' + esc(state.badge) + '" placeholder="예: 1전도회 회장"></label>' +
            '<label><span>이름 (큰 글씨)</span><input type="text" id="jdfName" value="' + esc(state.name) + '" placeholder="이름을 입력하세요"></label>' +
            '<label><span>이름 글자 크기 (' + state.nameSize + 'pt)</span><input type="range" id="jdfSize" min="64" max="126" value="' + state.nameSize + '"></label>' +
            '<div class="jdf-actions wrap">' +
              '<button type="button" class="jdf-btn" data-act="printPlate">🖨️ 이 명패 인쇄</button>' +
              '<button type="button" class="jdf-btn primary" data-act="pdfPlate">📄 이 명패 PDF</button>' +
              '<button type="button" class="jdf-btn word" data-act="docxPlate">📘 이 명패 Word</button>' +
            '</div>' +
            '<div class="jdf-actions wrap" style="margin-top:8px;padding-top:10px;border-top:1px dashed var(--line)">' +
              '<button type="button" class="jdf-btn primary" data-act="pdfAll">📄 회장 전체(9장) PDF</button>' +
              '<button type="button" class="jdf-btn word" data-act="docxAll">📘 회장 전체 Word</button>' +
              '<button type="button" class="jdf-btn primary" data-act="pdfViceAll">📄 부회장 전체 PDF</button>' +
              '<button type="button" class="jdf-btn word" data-act="docxViceAll">📘 부회장 전체 Word</button>' +
            '</div>' +
          '</div>' +
          '<div class="jdf-pvwrap"><div class="jdp-pv" id="jdpPreviewBox"></div></div>' +
        '</div>' +
      '</div>';
  }

  function rulesPanel() {
    return '<div class="jdf-card">' +
        '<div class="jdf-top">' +
          '<label class="jdf-titlelbl"><span>문서 제목</span>' +
            '<input type="text" class="jdf-titlein" data-f="rules.title" value="' + esc(state.rules.title) + '"></label>' +
        '</div>' +
        '<h3 class="jdf-sub">빠른 채우기</h3>' +
        '<p class="jdf-hint">전도회 번호와 연령대를 넣고 <b>[조문에 반영]</b>을 누르면 제1조·제4조의 빈칸이 채워집니다. 조문은 아래에서 직접 고칠 수 있습니다.</p>' +
        '<div class="jdf-row3">' +
          field('제 ( ) 전도회 번호', 'rules.num', { ph: '예: 4' }) +
          field('( )세 (시작)', 'rules.ageFrom', { ph: '예: 55' }) +
          field('( )세 (끝)', 'rules.ageTo', { ph: '예: 59' }) +
        '</div>' +
        '<div class="jdf-actions">' +
          '<button type="button" class="jdf-btn" data-act="rulesApply">빈칸에 반영</button>' +
          '<button type="button" class="jdf-btn ghost" data-act="rulesReset">원문(초기값) 복원</button>' +
        '</div>' +
        '<h3 class="jdf-sub" style="margin-top:16px">조문 전체 (직접 수정)</h3>' +
        '<textarea class="jdf-body" data-f="rules.body" rows="26" spellcheck="false">' + esc(state.rules.body) + '</textarea>' +
        '<p class="jdf-note">글이 길면 PDF·인쇄에서 자동으로 다음 쪽으로 넘어갑니다.</p>' +
        actionsHTML([
          { act: 'pdfRules', label: '📄 회칙 PDF', cls: 'primary' },
          { act: 'docxRules', label: '📘 회칙 Word(.docx)', cls: 'word' },
          { act: 'printRules', label: '🖨️ 회칙 인쇄' }
        ]) +
      '</div>';
  }

  function leadersPanel() {
    var lines = state.leaders.lines.map(function (ln, i) {
      return '<div class="jdf-line">' +
        '<span class="jdf-lnum">' + (i + 1) + '</span>' +
        '<textarea class="jdf-linet" rows="1" data-li="' + i + '" spellcheck="false">' + esc(ln) + '</textarea>' +
        '<span class="jdf-lctrl">' +
          '<button type="button" data-act="lineUp" data-li="' + i + '" aria-label="위로">↑</button>' +
          '<button type="button" data-act="lineDown" data-li="' + i + '" aria-label="아래로">↓</button>' +
          '<button type="button" data-act="lineDel" data-li="' + i + '" aria-label="줄 지우기">×</button>' +
        '</span>' +
      '</div>';
    }).join('');

    return '<div class="jdf-card">' +
        '<div class="jdf-top">' +
          '<label class="jdf-titlelbl"><span>문서 제목 (연도 포함)</span>' +
            '<input type="text" class="jdf-titlein" data-f="leaders.title" value="' + esc(state.leaders.title) + '"></label>' +
          '<div class="jdf-topbtns">' +
            '<button type="button" class="jdf-btn" data-act="leadYearPlus">＋1년</button>' +
            '<button type="button" class="jdf-btn ghost" data-act="leadYearMinus">−1년</button>' +
            '<button type="button" class="jdf-btn ghost" data-act="leadReset">초기값 복원</button>' +
          '</div>' +
        '</div>' +
        '<div class="jdf-row2">' +
          field('일시 · 장소', 'leaders.dateLine', { ph: '예: 12/6/2026(주일) @ 오후1시00분 2층 회의실' }) +
          field('기도자', 'leaders.prayer', { ph: '이름 (직분)' }) +
        '</div>' +
        '<p class="jdf-hint">기도자를 적으면 첫 줄 <b>- 기도 ( )</b>에 그대로 들어갑니다. 아래 줄은 <b>앞의 빈칸</b>이 들여쓰기가 됩니다.</p>' +
        '<h3 class="jdf-sub">순서 · 내용</h3>' +
        '<div class="jdf-lines">' + lines + '</div>' +
        '<div class="jdf-actions"><button type="button" class="jdf-btn ghost" data-act="lineAdd">＋ 줄 추가</button></div>' +
        actionsHTML([
          { act: 'pdfLeaders', label: '📄 모임자료 PDF', cls: 'primary' },
          { act: 'docxLeaders', label: '📘 모임자료 Word(.docx)', cls: 'word' },
          { act: 'printLeaders', label: '🖨️ 모임자료 인쇄' }
        ]) +
      '</div>';
  }

  function reportPanel() {
    return rpt.view === 'sent' ? rptCollectPanel() : (reportFormPanel() + rptTeaserHTML());
  }

  /* ---- 미리보기 (인쇄·PDF 와 같은 지면을 화면 폭에 맞춰 축소) ---- */
  function rptPreviewScale() {
    var host = document.getElementById('rptPreview');
    var page = document.getElementById('jdpPrevPage');
    if (!host || !page) return;
    var w = host.clientWidth || 640;
    var sc = Math.min(1, w / 816);
    page.style.height = Math.round(1056 * sc) + 'px';
    var pg = page.querySelector('.jdp-page');
    if (pg) pg.style.transform = 'scale(' + sc + ')';
  }
  function rptPreviewPaint() {
    var host = document.getElementById('rptPreview');
    if (!host) return;
    if (!RPT_PREV) {
      host.hidden = true;
      var st0 = document.getElementById('rptPrevStage');
      if (st0) st0.innerHTML = '';
      return;
    }
    host.hidden = false;
    var stage = document.getElementById('rptPrevStage');
    if (!stage) {
      stage = document.createElement('div');
      stage.id = 'rptPrevStage';
      stage.className = 'jdp-stage';
      stage.setAttribute('aria-hidden', 'true');
      document.body.appendChild(stage);
    }
    stage.innerHTML = reportPageHTML('');
    fitReportText(stage);
    host.innerHTML = '<div class="jdp-prev-page" id="jdpPrevPage">' + stage.innerHTML + '</div>';
    rptPreviewScale();
  }
  function rptPreviewSoon() {
    if (rptPrevTimer) clearTimeout(rptPrevTimer);
    rptPrevTimer = setTimeout(rptPreviewPaint, 180);
  }
  function rptPreviewToggle() {
    RPT_PREV = !RPT_PREV;
    var host = document.getElementById('rptPreview');
    var btn = document.getElementById('rptPrevBtn');
    if (host) host.hidden = !RPT_PREV;
    if (btn) btn.textContent = RPT_PREV ? '👁️ 미리보기 접기' : '👁️ 미리보기 펼치기';
    if (RPT_PREV) rptPreviewPaint();
  }

  function reportFormPanel() {
    return '<div class="jdf-card">' +
        '<div class="jdf-rpt-formhead">' +
          '<h3 class="jdf-sub">' + esc(str(state.report.year) || YEAR0) + ' 전도회 정기모임 보고서</h3>' +
          '<button type="button" class="jdf-btn" data-act="rptCollect">📋 전도회별 제출 내역 (목사님)</button>' +
        '</div>' +
        '<h3 class="jdf-sub">전도회 · 날짜</h3>' +
        '<p class="jdf-hint">전도회는 1~9 중에서 고르면 그 전도회 이름으로 목사님께 제출됩니다. 비워 두면 인쇄할 때 빈칸(밑줄)으로 나옵니다.</p>' +
        '<div class="jdf-row4">' +
          selectFieldJS('전도회 (제출)', 'report.group', rptGroupOptions()) +
          field('월', 'report.month', { ph: '12' }) +
          field('일', 'report.day', { ph: '7' }) +
          field('년', 'report.year', { ph: '2027' }) +
        '</div>' +
        '<div class="jdf-row2">' + field('교회 이름', 'report.church') + '</div>' +
        '<h3 class="jdf-sub" style="margin-top:16px">모임 내용</h3>' +
        '<div class="jdf-row2">' +
          field('사회', 'report.host') +
          field('기도', 'report.pray') +
          field('말씀 / 설교자', 'report.preach') +
          field('모임장소', 'report.place') +
          field('참석인원', 'report.count', { ph: '예: 18명' }) +
          field('다음모임', 'report.next', { ph: '예: 1/25(주일) 오후1시' }) +
        '</div>' +
        '<div class="jdf-row1">' + field('회원동정', 'report.news', { area: true, rows: 3, wide: true }) + '</div>' +
        '<h3 class="jdf-sub" style="margin-top:16px">본문</h3>' +
        '<div class="jdf-row1">' +
          field('사업계획', 'report.plan', { area: true, rows: 3, wide: true }) +
          field('회계보고', 'report.fund', { area: true, rows: 3, wide: true }) +
          field('기타사항', 'report.etc', { area: true, rows: 3, wide: true }) +
        '</div>' +
        '<h3 class="jdf-sub" style="margin-top:16px">서명</h3>' +
        '<div class="jdf-row2">' +
          field('회장', 'report.chair') +
          field('서기', 'report.clerk') +
        '</div>' +
        '<p class="jdf-rpt-msg' + (rpt.msgOk ? ' ok' : '') + (rpt.msg && !rpt.msgOk ? ' bad' : '') + '" id="rpt-msg">' + esc(rpt.msg) + '</p>' +
        '<div class="jdf-rpt-prevhead">' +
          '<h3 class="jdf-sub">보고서 미리보기</h3>' +
          '<span>입력한 내용이 인쇄·PDF 와 같은 양식으로 바로 보입니다</span>' +
          '<button type="button" class="jdf-btn ghost" id="rptPrevBtn" data-act="rptPreviewToggle">' +
            (RPT_PREV ? '👁️ 미리보기 접기' : '👁️ 미리보기 펼치기') + '</button>' +
        '</div>' +
        '<div class="jdf-rpt-prev" id="rptPreview"' + (RPT_PREV ? '' : ' hidden') + '></div>' +
        actionsHTML([
          { act: 'rptSubmit', label: '📤 모임보고서 제출', cls: 'primary' },
          { act: 'pdfReport', label: '📄 보고서 PDF' },
          { act: 'docxReport', label: '📘 보고서 Word(.docx)', cls: 'word' },
          { act: 'printReport', label: '🖨️ 보고서 인쇄' },
          { act: 'reportClear', label: '빈 양식으로 비우기', cls: 'ghost' }
        ]) +
        '<p class="jdf-hint" style="margin-top:8px">제출하면 목사님이 <b>[전도회별 제출 내역]</b>에서 전도회별로 모아 볼 수 있습니다. 이 기기 자동저장·PDF·Word·인쇄는 그대로 쓸 수 있습니다.</p>' +
      '</div>';
  }

  function rptGroupOptions() {
    var cur = rptGroupNum(state.report.group);
    var raw = str(state.report.group).trim();
    var h = '<option value="">선택 안 함</option>';
    for (var g = 1; g <= 9; g++) {
      h += '<option value="' + g + '"' + (cur === g ? ' selected' : '') + '>' + g + '전도회</option>';
    }
    if (raw && !cur) h = '<option value="' + esc(raw) + '" selected>' + esc(raw) + '</option>' + h;
    return h;
  }

  function selectFieldJS(label, path, optsHTML) {
    return '<label class="jf"><span>' + esc(label) + '</span>' +
      '<select class="jdf-in" data-f="' + path + '">' + optsHTML + '</select></label>';
  }

  function rptTeaserHTML() {
    return '<div class="jdf-rpt-teaser">' +
        '<div class="jdf-rpt-teaser-t"><b>📋 전도회별 제출 내역 (목사님)</b>' +
          '<span>전도회에서 제출한 모임보고서를 1~9전도회별로 모아 읽고 PDF·Word·인쇄로 남깁니다.</span></div>' +
        '<button type="button" class="jdf-btn" data-act="rptCollect">열어 보기' +
          '<span class="jdf-rpt-badge" id="rptUnread"' + (rpt.unread ? '' : ' hidden') + '>' + esc(rpt.unread || '') + '</span></button>' +
      '</div>';
  }

  function rptCollectPanel() {
    var tk = rptToken();
    if (!tk) {
      return '<div class="jdf-card">' +
          '<div class="jdf-rpt-formhead">' +
            '<h3 class="jdf-sub">📋 전도회별 제출 내역 (목사님)</h3>' +
            '<button type="button" class="jdf-btn ghost" data-act="rptBack">← 보고서 작성으로</button>' +
          '</div>' +
          '<p class="jdf-hint">전도회에서 제출한 모임보고서를 전도회별로 모아 봅니다. 담당자 코드는 이 앱에 저장하지 않고, 입력한 코드를 서버에 보내 확인합니다.</p>' +
          '<form id="rpt-lock-form" class="jdf-rpt-lock" autocomplete="off">' +
            '<input id="rpt-pw" type="password" name="cpc-report-code" inputmode="text" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off" maxlength="24" placeholder="담당자 코드" aria-label="담당자 코드" enterkeyhint="go">' +
            '<button type="submit" class="jdf-btn primary">열기</button>' +
          '</form>' +
          '<p class="jdf-rpt-msg' + (rpt.msg && !rpt.msgOk ? ' bad' : '') + '" id="rpt-msg">' + esc(rpt.msg) + '</p>' +
        '</div>';
    }
    var items = rpt.items;
    var shown = rpt.filter === 'all' ? (items || []) : (items || []).filter(function (x) { return String(x.g) === String(rpt.filter); });
    var body;
    if (rpt.loading || items === null) body = '<div class="jdf-rpt-empty"><b>불러오는 중…</b></div>';
    else if (!shown.length) {
      body = '<div class="jdf-rpt-empty"><b>제출된 보고서가 없습니다</b>' +
        (rpt.filter === 'all' ? '전도회에서 제출한 보고서가 이곳에 쌓입니다.' : rpt.filter + '전도회 보고서가 아직 없습니다.') + '</div>';
    } else body = shown.map(rptItemHTML).join('');

    return '<div class="jdf-card">' +
        '<div class="jdf-rpt-formhead">' +
          '<h3 class="jdf-sub">📋 전도회별 제출 내역 (목사님)</h3>' +
          '<div class="jdf-rpt-headbtn">' +
            '<button type="button" class="jdf-btn ghost" data-act="rptRefresh">🔄 새로고침</button>' +
            '<button type="button" class="jdf-btn ghost" data-act="rptLock">🔒 다시 잠그기</button>' +
            '<button type="button" class="jdf-btn" data-act="rptBack">← 보고서 작성</button>' +
          '</div>' +
        '</div>' +
        '<div class="jdf-rpt-sum">' +
          '<span>전체 <b>' + (rpt.loading || items === null ? '–' : (rpt.total || (items || []).length)) + '</b>건</span>' +
          '<span class="new">미열람 <b>' + (rpt.loading || items === null ? '–' : (rpt.unread || 0)) + '</b>건</span>' +
        '</div>' +
        '<div class="jdf-rpt-chips">' + rptChipsHTML() + '</div>' +
        '<div class="jdf-rpt-list">' + body + '</div>' +
        '<p class="jdf-rpt-msg' + (rpt.msgOk ? ' ok' : '') + (rpt.msg && !rpt.msgOk ? ' bad' : '') + '" id="rpt-msg">' + esc(rpt.msg) + '</p>' +
        '<p class="jdf-hint" style="margin-top:8px">보고서를 누르면 지금 양식에 내용이 채워지고, 바로 PDF·Word·인쇄로 남길 수 있습니다. 목사님 코드로 열린 화면입니다 — 다 보셨으면 [다시 잠그기]를 눌러 주세요.</p>' +
      '</div>';
  }

  function rptChipsHTML() {
    var items = rpt.items || [];
    var h = '<button type="button" class="jdf-rpt-chip' + (rpt.filter === 'all' ? ' on' : '') + '" data-act="rptFilter" data-g="all">전체 <b>' + items.length + '</b></button>';
    for (var g = 1; g <= 9; g++) {
      var n = items.filter(function (x) { return String(x.g) === String(g); }).length;
      h += '<button type="button" class="jdf-rpt-chip' + (String(rpt.filter) === String(g) ? ' on' : '') + '" data-act="rptFilter" data-g="' + g + '">' + g + '전도회 <b>' + n + '</b></button>';
    }
    return h;
  }

  function rptItemHTML(it) {
    var d = it.data || {};
    var nm = str(d.secretary).trim() || str(d.author).trim() || str(d.chair).trim();
    var sub = ['제출 ' + rptFmtStamp(it.submittedAt)];
    if (str(d.place).trim()) sub.push(str(d.place).trim());
    if (str(d.attendees).trim()) sub.push(str(d.attendees).trim() + ' 참석');
    return '<article class="jdf-rpt-item' + (it.is_read ? '' : ' unread') + (rpt.openId === it.id ? ' on' : '') + '" data-rpt-item="' + esc(it.id) + '" role="button" tabindex="0" aria-label="' + esc((it.fellowship || '') + ' 보고서 불러오기') + '">' +
        '<div class="jdf-rpt-row1">' +
          '<b>' + esc(it.fellowship || (it.g + '전도회')) + '</b>' +
          '<span class="jdf-rpt-when">' + esc(rptWhen(d)) + '</span>' +
          (nm ? '<span>· ' + esc(nm) + '</span>' : '') +
          (it.is_read ? '<span class="jdf-rpt-b ok">열람</span>' : '<span class="jdf-rpt-b new">새 보고서</span>') +
        '</div>' +
        '<div class="jdf-rpt-row2">' + esc(sub.join(' · ')) + '</div>' +
        '<div class="jdf-rpt-acts">' +
          '<button type="button" class="jdf-btn primary" data-act="rptLoad" data-id="' + esc(it.id) + '">양식으로 불러오기</button>' +
          '<button type="button" class="jdf-btn" data-act="rptPdf" data-id="' + esc(it.id) + '">📄 PDF</button>' +
          '<button type="button" class="jdf-btn word" data-act="rptDocx" data-id="' + esc(it.id) + '">📘 Word</button>' +
          '<button type="button" class="jdf-btn ghost" data-act="rptPrint" data-id="' + esc(it.id) + '">🖨️ 인쇄</button>' +
          (it.is_read ? '' : '<button type="button" class="jdf-btn ghost" data-act="rptRead" data-id="' + esc(it.id) + '">열람 확인</button>') +
        '</div>' +
      '</article>';
  }

  function rptFindItem(id) {
    var arr = rpt.items || [];
    for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return arr[i];
    return null;
  }

  function rptSubmitReport() {
    if (rpt.sending) { toast('보내는 중입니다…'); return; }
    var r = state.report;
    var g = rptGroupNum(r.group);
    var payload = {
      month: str(r.month).trim(), day: str(r.day).trim(), year: str(r.year).trim(),
      author: str(r.clerk).trim() || str(r.chair).trim(),
      chair: str(r.chair).trim(), secretary: str(r.clerk).trim(),
      social: str(r.host), prayer: str(r.pray), preacher: str(r.preach), place: str(r.place),
      attendees: str(r.count), nextMeeting: str(r.next), memberNews: str(r.news),
      plan: str(r.plan), finance: str(r.fund), etc: str(r.etc)
    };
    if (!g) { rptNote('전도회를 1~9 중에서 먼저 골라 주세요.', false); toast('전도회를 골라 주세요'); return; }
    var m = parseInt(payload.month, 10), d = parseInt(payload.day, 10), y = parseInt(payload.year, 10);
    if (!(m >= 1 && m <= 12)) { rptNote('월을 1~12 사이 숫자로 적어 주세요.', false); return; }
    if (!(d >= 1 && d <= 31)) { rptNote('일을 1~31 사이 숫자로 적어 주세요.', false); return; }
    if (!(y >= 1900 && y <= 2100)) { rptNote('연도를 네 자리로 적어 주세요.', false); return; }
    if (!RPT_FIELDS.filter(function (k) { return str(payload[k]).trim(); }).length) {
      rptNote('보고서 내용을 한 칸 이상 적어 주세요.', false); return;
    }
    rpt.sending = true;
    rptNote('제출하는 중…', null);
    rptApi({ action: 'submit', g: g, data: payload }).then(function (o) {
      rpt.sending = false;
      rptNote('✅ ' + g + '전도회 ' + m + '월 ' + d + '일 보고서를 목사님께 보냈습니다.' + (o && o.id ? ' (' + o.id + ')' : ''), true);
      toast('모임보고서를 제출했습니다');
      rpt.items = null;
    })['catch'](function (e) {
      rpt.sending = false;
      rptNote('제출하지 못했습니다 — ' + ((e && e.message) || '잠시 후 다시 시도해 주세요.'), false);
    });
  }

  function rptLoadList(silent) {
    var tk = rptToken();
    if (!tk) return;
    if (!silent) { rpt.loading = true; render(containerRef); }
    rptApi({ action: 'list', token: tk }).then(function (o) {
      rpt.items = o.items || [];
      rpt.total = o.total || rpt.items.length;
      rpt.unread = o.unread || 0;
      rpt.loading = false;
      rpt.msg = '';
      render(containerRef);
    })['catch'](function (e) {
      rpt.loading = false;
      if (e && e.payload && e.payload.code === 'auth') {
        rptSetToken('');
        rpt.items = null;
        rpt.unread = 0;
        rpt.msg = '담당자 코드가 맞지 않습니다.';
      } else {
        rpt.items = null;
        rpt.msg = '목록을 불러오지 못했습니다 — ' + ((e && e.message) || '잠시 후 다시 시도해 주세요.');
      }
      rpt.msgOk = false;
      render(containerRef);
    });
  }

  function rptOpenWithCode() {
    var el = document.getElementById('rpt-pw');
    var code = el ? str(el.value).trim() : '';
    if (!code) { rptNote('담당자 코드를 입력해 주세요.', false); return; }
    var btn = document.querySelector('#rpt-lock-form button');
    if (btn) { btn.disabled = true; btn.textContent = '확인 중…'; }
    rptApi({ action: 'list', token: code }).then(function (o) {
      rptSetToken(code);
      rpt.items = o.items || [];
      rpt.total = o.total || rpt.items.length;
      rpt.unread = o.unread || 0;
      rpt.loading = false;
      rpt.msg = '';
      rpt.filter = 'all';
      render(containerRef);
    })['catch'](function (e) {
      if (btn) { btn.disabled = false; btn.textContent = '열기'; }
      rptNote((e && e.payload && e.payload.code === 'auth') ? '담당자 코드가 맞지 않습니다.' : ((e && e.message) || '목록을 불러오지 못했습니다.'), false);
    });
  }

  function rptMarkRead(id) {
    var tk = rptToken();
    if (!tk) return;
    rptApi({ action: 'markRead', token: tk, id: id }).then(function () {
      (rpt.items || []).forEach(function (x) { if (x.id === id) x.is_read = true; });
      rpt.unread = (rpt.items || []).filter(function (x) { return !x.is_read; }).length;
      var b = document.getElementById('rptUnread');
      if (b) { b.textContent = rpt.unread ? String(rpt.unread) : ''; b.hidden = !rpt.unread; }
    })['catch'](function () {});
  }

  /* 목사님이 고른 제출본을 지금 4번 양식에 그대로 채웁니다. */
  function rptApplyItem(it, after) {
    var d = it.data || {};
    var g = rptGroupNum(it.g || d.fellowship);
    if (g) state.report.group = String(g);
    state.report.month = str(d.month).replace(/[^0-9]/g, '');
    state.report.day = str(d.day).replace(/[^0-9]/g, '');
    state.report.year = str(d.year).replace(/[^0-9]/g, '');
    state.report.church = str(d.fellowship) ? '세리토스장로교회' : (state.report.church || '세리토스장로교회');
    state.report.host = str(d.social);
    state.report.pray = str(d.prayer);
    state.report.preach = str(d.preacher);
    state.report.place = str(d.place);
    state.report.count = str(d.attendees);
    state.report.next = str(d.nextMeeting);
    state.report.news = str(d.memberNews);
    state.report.plan = str(d.plan);
    state.report.fund = str(d.finance);
    state.report.etc = str(d.etc);
    state.report.chair = str(d.chair);
    state.report.clerk = str(d.secretary);
    saveState();
    rpt.openId = it.id;
    rpt.view = 'form';
    rptMarkRead(it.id);
    render(containerRef);
    toast((it.fellowship || (g + '전도회')) + ' ' + rptWhen(d) + ' 보고서를 양식에 채웠습니다');
    if (after) after();
  }

  function rptUseItem(id, after) {
    var it = rptFindItem(id);
    if (!it) return;
    var r = state.report;
    var hasDraft = ['host', 'pray', 'preach', 'place', 'count', 'next', 'news', 'plan', 'fund', 'etc']
      .some(function (k) { return str(r[k]).trim(); });
    if (hasDraft && !window.confirm('지금 양식에 쓰고 있는 내용을 이 제출본으로 바꿀까요?\n(지금 내용은 이 기기에서 지워집니다.)')) return;
    rptApplyItem(it, after);
  }

  function render(el) {
    if (!el) return;
    containerRef = el;
    var tab = state.tab || 'officers';
    var body = tab === 'rules' ? rulesPanel() :
               (tab === 'leaders' ? leadersPanel() :
               (tab === 'report' ? reportPanel() : officersPanel()));

    el.innerHTML =
      '<div class="sec-head"><h2>전도회 양식 · 출력</h2>' +
        '<p>네 가지 양식을 한곳에서 고쳐 PDF · Word(.docx) · 인쇄로 바로 출력합니다 (수정 즉시 자동 저장)</p></div>' +
      '<div class="jdf-tabs" role="tablist" aria-label="전도회 양식 종류">' +
        FORMS.map(function (f) {
          return '<button type="button" role="tab" class="jdf-tab' + (f.k === tab ? ' on' : '') +
            '" aria-selected="' + (f.k === tab ? 'true' : 'false') + '" data-jdtab="' + f.k + '">' + f.label + '</button>';
        }).join('') +
      '</div>' +
      body;

    if (tab === 'officers') renderPreviewPlate();
    if (tab === 'report') rptPreviewPaint();
    else { var ps = document.getElementById('rptPrevStage'); if (ps) ps.innerHTML = ''; }
    autoGrowLines(el);
  }

  function autoGrowLines(root) {
    var ts = root.querySelectorAll('.jdf-linet');
    for (var i = 0; i < ts.length; i++) {
      ts[i].style.height = 'auto';
      ts[i].style.height = Math.max(38, ts[i].scrollHeight) + 'px';
    }
  }

  function bumpTitleYear(delta) {
    state.title = str(state.title).replace(/\b(19|20)\d{2}\b/g, function (y) { return String(Number(y) + delta); });
    saveState();
    render(containerRef);
    toast((delta > 0 ? '＋1년' : '−1년') + ' 제목에 반영했습니다');
  }

  function bumpBand(delta) {
    var years = function (s) {
      return str(s).replace(/\b(19|20)\d{2}\b/g, function (y) { return String(Number(y) + delta); });
    };
    var ages = function (s) {
      return str(s).replace(/(\d+)\s*-\s*(\d+)\s*세|(\d+)\s*세/g, function (m, a, b, c) {
        if (a) return (Number(a) + delta) + '-' + (Number(b) + delta) + '세';
        return (Number(c) + delta) + '세';
      });
    };
    state.title = years(state.title);
    state.groups.forEach(function (g) {
      g.years = years(g.years);
      g.ages = ages(g.ages);
    });
    saveState();
    render(containerRef);
    toast('출생연도·연령을 ' + (delta > 0 ? '＋1' : '−1') + ' 했습니다');
  }

  function applyRuleFill() {
    var b = str(state.rules.body);
    if (str(state.rules.num).trim()) {
      b = b.replace(/제\s*\(\s*[^)]{0,10}\)\s*전도회/g, '제 ( ' + str(state.rules.num).trim() + ' ) 전도회');
    }
    if (str(state.rules.ageFrom).trim() || str(state.rules.ageTo).trim()) {
      b = b.replace(/\(\s*[^)]{0,10}\)\s*세\s*-\s*\(\s*[^)]{0,10}\)\s*세/g,
        '( ' + str(state.rules.ageFrom).trim() + ' )세-( ' + str(state.rules.ageTo).trim() + ' )세');
    }
    state.rules.body = b;
    saveState();
    render(containerRef);
    toast('조문의 빈칸을 채웠습니다');
  }

  function syncPrayerLine() {
    var name = str(state.leaders.prayer).trim();
    var idx = -1;
    for (var i = 0; i < state.leaders.lines.length; i++) {
      if (/^\s*-\s*기도/.test(state.leaders.lines[i])) { idx = i; break; }
    }
    if (idx < 0) return;
    state.leaders.lines[idx] = name ? '- 기도 (' + name + ')' : '- 기도 (   )';
  }

  function moveLine(i, dir) {
    var arr = state.leaders.lines;
    var j = i + dir;
    if (i < 0 || j < 0 || i >= arr.length || j >= arr.length) return;
    var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    saveState();
    render(containerRef);
    var box = containerRef.querySelector('.jdf-lines');
    if (box) autoGrowLines(containerRef);
  }

  function bind() {
    if (bound) return;
    bound = true;

    document.addEventListener('input', function (e) {
      var t = e.target;
      if (!t.closest || !t.closest('#v-jdform')) return;
      if (t.id === 'jdfBadge') { state.badge = t.value; saveState(); renderPreviewPlate(); renderQuickChips(); return; }
      if (t.id === 'jdfName') { state.name = t.value; saveState(); renderPreviewPlate(); renderQuickChips(); return; }
      if (t.id === 'jdfSize') {
        state.nameSize = Number(t.value) || 108;
        var lbl = t.previousElementSibling;
        if (lbl) lbl.textContent = '이름 글자 크기 (' + state.nameSize + 'pt)';
        saveState();
        renderPreviewPlate();
        return;
      }
      if (t.dataset && t.dataset.li !== undefined && t.classList.contains('jdf-linet')) {
        state.leaders.lines[+t.dataset.li] = t.value;
        saveState();
        t.style.height = 'auto';
        t.style.height = Math.max(38, t.scrollHeight) + 'px';
        return;
      }
      if (t.dataset && t.dataset.f) {
        setPath(t.dataset.f, t.value);
        saveState();
        if (String(t.dataset.f).indexOf('report.') === 0) rptPreviewSoon();
        return;
      }
      if (t.dataset && t.dataset.g !== undefined && t.dataset.k) {
        var i = +t.dataset.g;
        if (!state.groups[i]) return;
        state.groups[i][t.dataset.k] = t.value;
        saveState();
        if (t.dataset.k === 'chair' || t.dataset.k === 'vice') {
          var gh = containerRef && containerRef.querySelector('[data-gh="' + i + '"]');
          if (gh) gh.textContent = str(state.groups[i].chair).trim() || '회장 미입력';
          renderQuickChips();
        }
        return;
      }
    });

    document.addEventListener('submit', function (e) {
      if (e.target && e.target.id === 'rpt-lock-form') {
        e.preventDefault();
        rptOpenWithCode();
      }
    });

    document.addEventListener('change', function (e) {
      var t = e.target;
      if (!t.closest || !t.closest('#v-jdform')) return;
      if (t.dataset && t.dataset.f) { setPath(t.dataset.f, t.value); saveState(); if (String(t.dataset.f).indexOf('report.') === 0) rptPreviewSoon(); }
    });

    document.addEventListener('click', function (e) {
      var t = e.target;
      var dlgBtn = t.closest ? t.closest('[data-dlg="jddownload"]') : null;
      if (dlgBtn && window.__JD_LAST_FILE__) {
        var lf = window.__JD_LAST_FILE__;
        saveBlob(lf.blob, lf.name, lf.mime);
        return;
      }
      if (!t.closest || !t.closest('#v-jdform')) return;

      var tabBtn = t.closest('[data-jdtab]');
      if (tabBtn) {
        state.tab = tabBtn.dataset.jdtab;
        saveState();
        render(containerRef);
        return;
      }

      var chip = t.closest('[data-jdbadge]');
      if (chip) {
        state.badge = chip.dataset.jdbadge || '';
        state.name = chip.dataset.jdname || '';
        saveState();
        var bi = document.getElementById('jdfBadge');
        var ni = document.getElementById('jdfName');
        if (bi) bi.value = state.badge;
        if (ni) ni.value = state.name;
        renderPreviewPlate();
        renderQuickChips();
        return;
      }

      var rptItemEl = t.closest ? t.closest('[data-rpt-item]') : null;
      if (rptItemEl && !t.closest('button')) {
        rptUseItem(rptItemEl.getAttribute('data-rpt-item'));
        return;
      }

      var actEl = t.closest('[data-jdact],[data-act]');
      if (!actEl) return;
      var act = actEl.dataset.jdact || actEl.dataset.act;

      if (act === 'lineUp') { moveLine(+actEl.dataset.li, -1); return; }
      if (act === 'lineDown') { moveLine(+actEl.dataset.li, 1); return; }
      if (act === 'lineDel') {
        var li = +actEl.dataset.li;
        if (state.leaders.lines.length <= 1) { toast('줄은 하나 이상 남겨 두세요'); return; }
        state.leaders.lines.splice(li, 1);
        saveState();
        render(containerRef);
        return;
      }
      if (act === 'lineAdd') {
        state.leaders.lines.push('');
        saveState();
        render(containerRef);
        var all = containerRef.querySelectorAll('.jdf-linet');
        if (all.length) all[all.length - 1].focus();
        return;
      }
      if (act === 'yearPlus') { bumpTitleYear(1); return; }
      if (act === 'yearMinus') { bumpTitleYear(-1); return; }
      if (act === 'bandPlus') { bumpBand(1); return; }
      if (act === 'leadYearPlus' || act === 'leadYearMinus') {
        var dl = act === 'leadYearPlus' ? 1 : -1;
        state.leaders.title = str(state.leaders.title).replace(/\b(19|20)\d{2}\b/g, function (y) { return String(Number(y) + dl); });
        state.leaders.dateLine = str(state.leaders.dateLine).replace(/\b(19|20)\d{2}\b/g, function (y) { return String(Number(y) + dl); });
        state.leaders.lines = state.leaders.lines.map(function (ln) {
          return str(ln).replace(/\b(19|20)\d{2}\b/g, function (y) { return String(Number(y) + dl); });
        });
        saveState();
        render(containerRef);
        toast((dl > 0 ? '＋1년' : '−1년') + ' 반영했습니다');
        return;
      }
      if (act === 'rulesApply') { applyRuleFill(); return; }
      if (act === 'rulesReset') {
        if (!window.confirm('회칙을 원문 그대로 되돌릴까요? 지금 고친 내용은 지워집니다.')) return;
        state.rules.body = RULES_BODY;
        saveState();
        render(containerRef);
        toast('회칙 원문으로 복원했습니다');
        return;
      }
      if (act === 'resetOfficers') {
        if (!window.confirm('임원명단 표를 기본값(2027)으로 되돌릴까요? 적어 둔 이름도 지워집니다.')) return;
        var keep = { title: YEAR0 + ' 전도회 임원명단 및 후원선교사', groups: DEFAULT_GROUPS.map(defaultGroup) };
        state.title = keep.title;
        state.groups = keep.groups;
        state.badge = '1전도회 회장';
        state.name = '';
        saveState();
        render(containerRef);
        toast('2027 기본값으로 복원했습니다');
        return;
      }
      if (act === 'leadReset') {
        if (!window.confirm('회장단 모임자료를 기본값으로 되돌릴까요?')) return;
        state.leaders.title = YEAR0 + ' 전도회장단 모임';
        state.leaders.dateLine = '12/6/2026(주일) @ 오후1시00분 2층 회의실';
        state.leaders.prayer = '';
        state.leaders.lines = LEADERS_LINES.slice();
        saveState();
        render(containerRef);
        toast('기본값으로 복원했습니다');
        return;
      }
      if (act === 'reportClear') {
        if (!window.confirm('보고서 내용을 모두 비울까요? (빈 양식으로 인쇄)')) return;
        Object.keys(state.report).forEach(function (k) {
          state.report[k] = (k === 'church') ? '세리토스장로교회' : (k === 'year' ? YEAR0 : '');
        });
        saveState();
        render(containerRef);
        toast('빈 양식으로 비웠습니다');
        return;
      }
      if (act === 'rptSubmit') { rptSubmitReport(); return; }
      if (act === 'rptPreviewToggle') { rptPreviewToggle(); return; }
      if (act === 'rptCollect') {
        rpt.view = 'sent'; rpt.msg = ''; rpt.msgOk = false; rpt.openId = '';
        render(containerRef);
        if (rptToken()) rptLoadList(true);
        return;
      }
      if (act === 'rptBack') { rpt.view = 'form'; rpt.msg = ''; rpt.msgOk = false; render(containerRef); return; }
      if (act === 'rptRefresh') { rptLoadList(); return; }
      if (act === 'rptLock') {
        rptSetToken(''); rpt.items = null; rpt.unread = 0; rpt.filter = 'all'; rpt.msg = '';
        render(containerRef); toast('다시 잠갔습니다'); return;
      }
      if (act === 'rptFilter') { rpt.filter = actEl.dataset.g; render(containerRef); return; }
      if (act === 'rptLoad') { rptUseItem(actEl.dataset.id); return; }
      if (act === 'rptPdf') { rptUseItem(actEl.dataset.id, function () { exportPdf('report'); }); return; }
      if (act === 'rptDocx') { rptUseItem(actEl.dataset.id, function () { exportDocx('report'); }); return; }
      if (act === 'rptPrint') { rptUseItem(actEl.dataset.id, function () { printDoc('report'); }); return; }
      if (act === 'rptRead') { rptMarkRead(actEl.dataset.id); render(containerRef); return; }
      if (act === 'pdfOfficers') { exportPdf('officers'); return; }
      if (act === 'docxOfficers') { exportDocx('officers'); return; }
      if (act === 'printOfficers') { printDoc('officers'); return; }
      if (act === 'pdfRules') { exportPdf('rules'); return; }
      if (act === 'docxRules') { exportDocx('rules'); return; }
      if (act === 'printRules') { printDoc('rules'); return; }
      if (act === 'pdfLeaders') { exportPdf('leaders'); return; }
      if (act === 'docxLeaders') { exportDocx('leaders'); return; }
      if (act === 'printLeaders') { printDoc('leaders'); return; }
      if (act === 'pdfReport') { exportPdf('report'); return; }
      if (act === 'docxReport') { exportDocx('report'); return; }
      if (act === 'printReport') { printDoc('report'); return; }
      if (act === 'printPlate') { printDoc('plate'); return; }
      if (act === 'pdfPlate') { exportPdf('plate'); return; }
      if (act === 'docxPlate') { exportDocx('plate'); return; }
      if (act === 'pdfAll') { exportPdf('plates9'); return; }
      if (act === 'docxAll') { exportDocx('plates9'); return; }
      if (act === 'pdfViceAll') { exportPdf('viceAll'); return; }
      if (act === 'docxViceAll') { exportDocx('viceAll'); return; }
    });
  }

  /* 화면 폭이 바뀌면 보고서 미리보기 배율도 다시 맞춥니다 */
  window.addEventListener('resize', function () { rptPreviewScale(); });

  /* 기도자 칸을 고치면 첫 줄을 따라 바꿉니다 (입력이 멈추면 반영) */
  var prayerTimer = null;
  document.addEventListener('input', function (e) {
    var t = e.target;
    if (!t.dataset || t.dataset.f !== 'leaders.prayer') return;
    if (prayerTimer) clearTimeout(prayerTimer);
    prayerTimer = setTimeout(function () {
      syncPrayerLine();
      saveState();
      var area = document.querySelector('.jdf-lines');
      if (area) {
        var first = area.querySelector('.jdf-linet[data-li="0"], .jdf-linet');
        if (first) {
          var idx = +first.dataset.li;
          var target = area.querySelector('.jdf-linet[data-li="' + idx + '"]');
          if (target) { target.value = state.leaders.lines[idx] || ''; target.style.height = 'auto'; target.style.height = Math.max(38, target.scrollHeight) + 'px'; }
        }
      }
    }, 400);
  });

  /* ============================================================
     전도회 회원 표 출력 (PDF · Word · 인쇄)
     · 표 데이터는 app.js 가 넘깁니다 (제목·기준·인원·열·행).
     ============================================================ */
  var TB_W = 1056, TB_H = 816;

  function tbColsHTML(cols) {
    var total = cols.reduce(function (a, c) { return a + (c.w || 0); }, 0) || 1;
    return '<colgroup>' + cols.map(function (c) {
      return '<col style="width:' + ((c.w || 0) / total * 100).toFixed(3) + '%">';
    }).join('') + '</colgroup>';
  }
  function tbMetaHTML(data) {
    return (data.meta || []).filter(function (m) { return m && str(m.value); }).map(function (m) {
      return '<span><b>' + esc(m.label) + '</b>' + esc(m.value) + '</span>';
    }).join('');
  }
  function tbPageInner(data) {
    var cols = data.columns || [];
    return '<div class="jdt-head">' +
        '<div class="jdt-brand">' + esc(data.subtitle || '세리토스장로교회 · CPC 전체 전도회') + '</div>' +
        '<div class="jdt-ttl">' + esc(data.title) + '</div>' +
        '<div class="jdt-meta">' + tbMetaHTML(data) + '</div>' +
      '</div>' +
      '<div class="jdt-tblwrap"><table class="jdt-tbl">' + tbColsHTML(cols) +
        '<thead><tr>' + cols.map(function (c) { return '<th>' + esc(c.t) + '</th>'; }).join('') + '</tr></thead>' +
        '<tbody></tbody></table></div>' +
      '<div class="jdt-foot"><span>' + esc('출력 ' + ymd() + ' · 세리토스장로교회 CPC 전체 전도회') + '</span><span class="pg"></span></div>';
  }
  function tbRowNode(row) {
    var tr = document.createElement('tr');
    tr.innerHTML = row.map(function (cell) { return '<td>' + esc(cell) + '</td>'; }).join('');
    return tr;
  }
  /* 표 행을 실측해 쪽마다 나눕니다 (긴 주소가 줄바꿈되어도 잘리지 않게). */
  function buildTablePages(data) {
    var stage = document.createElement('div');
    stage.className = 'jdt-stage';
    document.body.appendChild(stage);
    var pages = [];
    var i = 0, guard = 0;
    while (i < data.rows.length && guard++ < 600) {
      var page = document.createElement('div');
      page.className = 'jdt-page';
      page.innerHTML = tbPageInner(data);
      stage.appendChild(page);
      var tbody = page.querySelector('tbody');
      var wrap = page.querySelector('.jdt-tblwrap');
      var tbl = page.querySelector('table');
      var added = 0;
      while (i + added < data.rows.length) {
        var tr = tbRowNode(data.rows[i + added]);
        tbody.appendChild(tr);
        if (tbl.offsetHeight > wrap.clientHeight + 1 && tbody.rows.length > 1) {
          tbody.removeChild(tr);
          break;
        }
        added++;
      }
      if (!added) { tbody.appendChild(tbRowNode(data.rows[i])); added = 1; }
      i += added;
      pages.push(page);
    }
    pages.forEach(function (p, idx) {
      var pg = p.querySelector('.pg');
      if (pg) pg.textContent = (idx + 1) + ' / ' + pages.length;
    });
    return { stage: stage, pages: pages };
  }
  function tbFileName(data, ext) {
    var base = str(data.filename) || ('CPC_' + str(data.title));
    return safeName(base) + '_' + ymd() + '.' + ext;
  }

  function exportTablePdf(data) {
    if (busy) { toast('변환 중입니다 — 잠시만 기다려 주세요'); return; }
    if (!host.ensurePdfLibs) { toast('PDF 도구를 찾을 수 없습니다'); return; }
    busy = true;
    var fname = tbFileName(data, 'pdf');
    if (host.openDlg) {
      host.openDlg('<h3>' + esc(data.title) + ' PDF</h3><p id="jdpMsg">Letter 가로 PDF를 만드는 중입니다…</p>' +
        '<div class="dlg-actions"><button class="ghost" data-dlg="close">닫기</button></div>');
    }
    var built = buildTablePages(data);
    var canvases = [];
    host.ensurePdfLibs().then(function () {
      var chain = Promise.resolve();
      built.pages.forEach(function (el, idx) {
        chain = chain.then(function () {
          var m = document.getElementById('jdpMsg');
          if (m) m.textContent = 'PDF 생성 중… (' + (idx + 1) + '/' + built.pages.length + '쪽)';
          return window.html2canvas(el, {
            scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false,
            width: TB_W, height: TB_H, windowWidth: 1200, windowHeight: 900, scrollX: 0, scrollY: 0
          }).then(function (c) { canvases.push(c); });
        });
      });
      return chain;
    }).then(function () {
      var JsPDF = window.jspdf.jsPDF;
      var pdf = new JsPDF({ unit: 'mm', format: 'letter', orientation: 'landscape', compress: true });
      for (var i = 0; i < canvases.length; i++) {
        if (i) pdf.addPage('letter', 'landscape');
        pdf.addImage(canvases[i].toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, 279.4, 215.9, 'tb' + i, 'FAST');
      }
      var blob = pdf.output('blob');
      if (built.stage.parentNode) built.stage.parentNode.removeChild(built.stage);
      busy = false;
      window.__JD_LAST_FILE__ = { blob: blob, name: fname, mime: 'application/pdf' };
      var kb = Math.round(blob.size / 1024);
      var sz = kb >= 1024 ? (kb / 1024).toFixed(1) + 'MB' : kb + 'KB';
      if (host.openDlg) {
        host.openDlg('<h3>' + esc(data.title) + ' PDF</h3>' +
          '<p>Letter 가로 <b>' + canvases.length + '쪽</b> (' + sz + ') PDF를 만들었습니다.</p>' +
          '<div class="dlg-actions"><button class="primary" data-dlg="jddownload">PDF 저장 / 공유</button>' +
          '<button class="ghost" data-dlg="close">닫기</button></div>');
      }
      if (!isStandalone()) saveBlob(blob, fname, 'application/pdf');
    })['catch'](function (err) {
      if (built.stage.parentNode) built.stage.parentNode.removeChild(built.stage);
      busy = false;
      toast('PDF 생성 오류: ' + (err && err.message ? err.message : '알 수 없음'));
    });
  }

  function exportTableDocx(data) {
    if (busy) { toast('변환 중입니다 — 잠시만 기다려 주세요'); return; }
    busy = true;
    var fname = tbFileName(data, 'docx');
    try {
      var cols = data.columns || [];
      var widths = cols.map(function (c) { return c.w || 1000; });
      var head = cols.map(function (c) { return { t: c.t, bold: true, fill: 'EDF4EF', pt: 9.5, align: 'center' }; });
      var rows = data.rows.map(function (r) {
        return r.map(function (cell, ci) { return { t: str(cell), pt: 9, align: ci === 0 ? 'center' : 'left' }; });
      });
      var metaLine = (data.meta || []).filter(function (m) { return m && str(m.value); })
        .map(function (m) { return str(m.label) + ': ' + str(m.value); }).join('   ·   ');
      var bodyXml = dxP(data.title, { pt: 20, bold: true, align: 'center', after: 100 }) +
        dxP(data.subtitle || '세리토스장로교회', { pt: 10, align: 'center', after: 80 }) +
        (metaLine ? dxP(metaLine, { pt: 9.5, align: 'center', after: 200 }) : '') +
        dxTable([head].concat(rows), { widths: widths, rowH: 300 }) +
        dxP('출력 ' + ymd() + ' · 세리토스장로교회 CPC 전체 전도회', { pt: 8.5, align: 'right', before: 160 }) +
        '<w:sectPr><w:pgSz w:w="15840" w:h="12240" w:orient="landscape"/>' +
        '<w:pgMar w:top="720" w:right="720" w:bottom="720" w:left="720" w:header="360" w:footer="360" w:gutter="0"/></w:sectPr>';

      var contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/contenttypes">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
        '</Types>';
      var rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
        '</Relationships>';
      var documentXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
        'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">' +
        '<w:body>' + bodyXml + '</w:body></w:document>';
      var files = [
        { name: '[Content_Types].xml', data: contentTypes },
        { name: '_rels/.rels', data: rootRels },
        { name: 'word/document.xml', data: documentXml }
      ];
      var mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      var blob = new Blob([buildZip(files)], { type: mime });
      busy = false;
      window.__JD_LAST_FILE__ = { blob: blob, name: fname, mime: mime };
      if (isStandalone() && host.openDlg) {
        host.openDlg('<h3>Word(.docx) 파일 준비 완료</h3>' +
          '<p><b>' + esc(fname) + '</b> 파일을 만들었습니다. 아래 버튼을 눌러 저장하거나 공유하세요.</p>' +
          '<div class="dlg-actions"><button class="primary" data-dlg="jddownload">Word 파일 저장 / 공유</button>' +
          '<button class="ghost" data-dlg="close">닫기</button></div>');
      } else {
        saveBlob(blob, fname, mime);
      }
    } catch (err) {
      busy = false;
      toast('Word 생성 오류: ' + (err && err.message ? err.message : '알 수 없음'));
    }
  }

  function printTable(data) {
    if (isStandalone()) { exportTablePdf(data); return; }
    var area = document.getElementById('jd-print-area');
    if (!area) return;
    var stale = document.getElementById('jdt-print-page');
    if (stale && stale.parentNode) stale.parentNode.removeChild(stale);
    document.body.classList.remove('jdt-printing');
    var built = buildTablePages(data);
    area.innerHTML = '';
    built.pages.forEach(function (p) { area.appendChild(p); });
    if (built.stage.parentNode) built.stage.parentNode.removeChild(built.stage);
    var st = document.createElement('style');
    st.id = 'jdt-print-page';
    st.textContent = '@page{size:11in 8.5in;margin:0}';
    document.head.appendChild(st);
    document.body.classList.add('jdt-printing');
    var done = false;
    function cleanup() {
      if (done) return;
      done = true;
      window.removeEventListener('afterprint', cleanup);
      document.removeEventListener('afterprint', cleanup);
      setTimeout(function () {
        document.body.classList.remove('jdt-printing');
        area.innerHTML = '';
        if (st.parentNode) st.parentNode.removeChild(st);
      }, 300);
    }
    window.addEventListener('afterprint', cleanup);
    document.addEventListener('afterprint', cleanup);
    try { window.print(); } catch (e) { cleanup(); }
  }

  window.HarvesterJdDocs = {
    init: function (h) { host = h || {}; bind(); },
    render: render,
    /* 전도회 회원 표를 PDF · Word · 인쇄로 내보냅니다. act = 'pdf' | 'docx' | 'print' */
    memberTable: function (act, data) {
      if (!data || !Array.isArray(data.rows) || !data.rows.length) { toast('내보낼 교인이 없습니다'); return; }
      if (act === 'pdf') exportTablePdf(data);
      else if (act === 'docx') exportTableDocx(data);
      else if (act === 'print') printTable(data);
    },
    /* 네 가지 양식을 모두 기본값으로 되돌립니다. */
    reset: function () {
      state = cloneDefault();
      saveState();
      if (containerRef) render(containerRef);
    },
    setEncryptedDefaults: setEncryptedDefaults,
    exportData: function () { return cloneObj(state); },
    importData: function (d) {
      if (!d || typeof d !== 'object') return;
      if (Array.isArray(d.groups)) {
        var raw = d;
        try { localStorage.setItem(LS_KEY, JSON.stringify(raw)); } catch (e) {}
        state = loadState();
      } else if (Array.isArray(d.rows)) {
        state = migrateOld(d);
        saveState();
      } else {
        return;
      }
      if (containerRef && document.getElementById('v-jdform') && document.getElementById('v-jdform').classList.contains('on')) {
        render(containerRef);
      }
    }
  };
})();
