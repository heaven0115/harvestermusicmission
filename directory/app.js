(function () {
  'use strict';

  /* ============================================================
     세리토스장로교회 교적부
     단일 오프라인 HTML 앱 (외부 CDN·라이브러리 없음)
     ============================================================ */

  var ROWS = (window.__ROWS__ || []).slice();

  /* ---------- 직접 추가·삭제한 교인 (이 기기의 localStorage에만 저장) ----------
     추가한 교인은 명부 뒤에 붙여 기존 교인의 번호(i)를 그대로 둡니다.
     삭제는 줄을 지우지 않고 '숨김'으로 표시해 즐겨찾기·메모·사진·심방 기록이 어긋나지 않게 합니다. */
  var PEOPLE_LS = 'hb_kyobo_people_v1';
  var ADDED = [], DELKEY = {};
  (function loadPeople() {
    try {
      var raw = localStorage.getItem(PEOPLE_LS);
      if (!raw) return;
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return;
      if (Array.isArray(o.added)) {
        o.added.forEach(function (p) {
          if (p && typeof p === 'object' && p.n) { ADDED.push(p); ROWS.push(p); }
        });
      }
      if (o.deleted && typeof o.deleted === 'object') DELKEY = o.deleted;
    } catch (e) { ADDED = []; DELKEY = {}; }
  })();
  var TOTAL = ROWS.length;
  var CHO = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
  var TODAY = new Date();
  var CHUNK = 60;

  /* ---------- helpers ---------- */
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function digits(s) { return String(s || '').replace(/[^0-9]/g, ''); }
  function nospace(s) { return String(s || '').toLowerCase().replace(/\s+/g, ''); }
  function chosung(s) {
    var o = '';
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      o += (c >= 0xAC00 && c <= 0xD7A3) ? CHO[Math.floor((c - 0xAC00) / 588)] : s.charAt(i);
    }
    return o;
  }
  function nf(n) { return (n || 0).toLocaleString('ko-KR'); }
  function ageOf(r) {
    if (!r.b) return '';
    var p = r.b.split('-'), y = +p[0], m = +p[1], d = +p[2];
    if (!y || !m || !d) return '';
    var a = TODAY.getFullYear() - y;
    var tm = TODAY.getMonth() + 1, td = TODAY.getDate();
    if (tm < m || (tm === m && td < d)) a--;
    return a >= 0 ? a : '';
  }
  function birthText(r) {
    if (!r.b) return r.by ? r.by + '년생 <span class="em">(월·일 미상)</span>' : '미상';
    var p = r.b.split('-');
    return p[0] + '년 ' + (+p[1]) + '월 ' + (+p[2]) + '일';
  }
  function birthPlain(r) {
    if (!r.b) return r.by ? r.by + '년생 · 월·일 미상' : '생년월일 미상';
    var p = r.b.split('-');
    return p[0] + '년 ' + (+p[1]) + '월 ' + (+p[2]) + '일';
  }
  function relClean(s) {
    return String(s || '').replace(/\s*의\s*/, ' · ').replace(/\s+/g, ' ').trim();
  }
  function icon(name) {
    var p = {
      star: '<path d="M12 3.6l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-3-5.3 3 1.1-6L3.4 9.9l6-.8z"/>',
      search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/>',
      users: '<path d="M16 19v-1.5a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4V19"/><circle cx="9" cy="7" r="3.4"/><path d="M22 19v-1.5a4 4 0 0 0-3-3.87"/><path d="M16.5 4.1a3.4 3.4 0 0 1 0 6.5"/>',
      cake: '<path d="M4 20h16"/><path d="M5 20v-5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v5"/><path d="M12 13V9"/><path d="M12 6.5c.9-.9.9-2.1 0-3-.9.9-.9 2.1 0 3z"/><path d="M8 13V10"/><path d="M16 13V10"/>',
      bookmark: '<path d="M6 4h12v17l-6-4.2L6 21z"/>',
      chart: '<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M22 20H2"/>',
      phone: '<path d="M6.5 3.5h3l1.6 4-2 1.4a12 12 0 0 0 5.9 5.9l1.4-2 4 1.6v3a2.5 2.5 0 0 1-2.7 2.5A16.5 16.5 0 0 1 4 6.2 2.5 2.5 0 0 1 6.5 3.5z"/>',
      sms: '<path d="M21 12a8 8 0 0 1-8 8H8l-4 2 1.2-4A8 8 0 1 1 21 12z"/>',
      mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M4 7l8 6 8-6"/>',
      map: '<path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/>',
      apple: '<path d="M15.5 3.5c0 1.4-.6 2.6-1.6 3.5-.9.8-2 1.3-3 1.2-.1-1.4.5-2.7 1.5-3.6 1-.9 2.4-1.4 3.1-1.1z"/><path d="M18.5 16.8c-.6 1.4-1.4 2.7-2.6 4-.9 1-1.7 1.4-2.6 1.3-.7 0-1.5-.2-2.3-.6-.8-.3-1.5-.5-2.1-.5-.7 0-1.4.2-2.2.5-.8.4-1.5.6-2 .6-.9 0-1.7-.5-2.6-1.5C-.1 17.6-.6 13.4 1 10.6c.8-1.4 2.1-2.5 3.6-2.6.8 0 1.7.3 2.8.7.9.3 1.4.5 1.8.5.3 0 .9-.2 1.9-.6 1.1-.4 2-.6 2.6-.5 1.8.2 3.2 1.1 4.1 2.6-1.6 1-2.4 2.4-2.3 4.2 0 1.4.6 2.6 1.6 3.4.3.2.5.4.8.5z"/>',
      close: '<path d="M6 6l12 12M18 6L6 18"/>',
      check: '<path d="M4.5 12.5l4.5 4.5L19.5 6.5"/>',
      down: '<path d="M12 4v11"/><path d="M7.5 10.5L12 15l4.5-4.5"/><path d="M5 20h14"/>',
      up: '<path d="M12 20V9"/><path d="M7.5 13.5L12 9l4.5 4.5"/><path d="M5 4h14"/>',
      print: '<path d="M7 8V3h10v5"/><rect x="4" y="8" width="16" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
      csv: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6"/><path d="M9 17h6"/>',
      wheat: '<path d="M12 21V9"/><path d="M12 9c0-2.2 1.3-3.7 3.4-4.4-.2 2.3-1.5 3.7-3.4 4.4z"/><path d="M12 9c0-2.2-1.3-3.7-3.4-4.4.2 2.3 1.5 3.7 3.4 4.4z"/><path d="M12 13.5c0-2.2 1.3-3.7 3.4-4.4-.2 2.3-1.5 3.7-3.4 4.4z"/><path d="M12 13.5c0-2.2-1.3-3.7-3.4-4.4.2 2.3 1.5 3.7 3.4 4.4z"/><path d="M12 18c0-2.2 1.3-3.7 3.4-4.4-.2 2.3-1.5 3.7-3.4 4.4z"/><path d="M12 18c0-2.2-1.3-3.7-3.4-4.4.2 2.3 1.5 3.7 3.4 4.4z"/>',
      chev: '<path d="M6 9l6 6 6-6"/>',
      layers: '<path d="M12 3.2l8.4 4.4L12 12 3.6 7.6z"/><path d="M3.6 12.2L12 16.6l8.4-4.4"/><path d="M3.6 16.6L12 21l8.4-4.4"/>',
      camera: '<path d="M3.6 8.6h2.7L7.8 5.8h8.4l1.5 2.8h2.7a1.6 1.6 0 0 1 1.6 1.6v7.6a1.6 1.6 0 0 1-1.6 1.6H3.6A1.6 1.6 0 0 1 2 17.8v-7.6a1.6 1.6 0 0 1 1.6-1.6z"/><circle cx="12" cy="13.4" r="3.3"/>',
      trash: '<path d="M4 7h16"/><path d="M9.4 7V4.7h5.2V7"/><path d="M6.6 7l.9 12.1a1.7 1.7 0 0 0 1.7 1.6h5.6a1.7 1.7 0 0 0 1.7-1.6L17.4 7"/>',
      doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M8 13h8"/><path d="M8 17h5"/>',
      empty: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'
    }[name] || '';
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  }

  /* ---------- 전도회 (연도별 기준 · 기본 2027년) ----------
     2027년 기준 출생연도: 청년부 1993~2008, 1전도회 1982~1992, 2 1977~1981, …
     연도를 바꾸면 출생연도 경계가 (연도 − 2027)만큼 함께 움직입니다.
     전도회의 연령 이름(45~49세 등)은 해마다 같고 출생연도만 1년씩 밀립니다. */
  var JD_BASE_YEAR = 2027;
  var JD_YEAR_MIN = 2015, JD_YEAR_MAX = 2035;
  var JD_YEAR = JD_BASE_YEAR;   // 지금 화면이 쓰는 기준 연도

  /* y0 = 가장 이른 출생연도, y1 = 가장 늦은 출생연도 (0 = 그쪽에 제한 없음) — 2027년 기준 */
  var JD_DEFS = [
    { k: 'youth', name: '청년부', short: '청년부', band: '만 19~34세', y0: 1993, y1: 2008, memo: '기혼으로 표기된 분은 제1전도회' },
    { k: '1', name: '제1전도회', short: '1전도회', band: '~44세', y0: 1982, y1: 1992, memo: '청년부 연령대 기혼자 포함' },
    { k: '2', name: '제2전도회', short: '2전도회', band: '45~49세', y0: 1977, y1: 1981 },
    { k: '3', name: '제3전도회', short: '3전도회', band: '50~54세', y0: 1972, y1: 1976 },
    { k: '4', name: '제4전도회', short: '4전도회', band: '55~59세', y0: 1967, y1: 1971 },
    { k: '5', name: '제5전도회', short: '5전도회', band: '60~64세', y0: 1962, y1: 1966 },
    { k: '6', name: '제6전도회', short: '6전도회', band: '65~69세', y0: 1957, y1: 1961 },
    { k: '7', name: '제7전도회', short: '7전도회', band: '70~74세', y0: 1952, y1: 1956 },
    { k: '8', name: '제8전도회', short: '8전도회', band: '75~79세', y0: 1947, y1: 1951 },
    { k: '9', name: '제9전도회', short: '9전도회', band: '80세 이상', y0: 0, y1: 1946 },
    { k: 'cs', name: '교회학교·다음세대', short: '교회학교', band: '18세 이하', y0: 2009, y1: 0 },
    { k: 'nb', name: '생년월일 미상', short: '미상', band: '생일 미기재', y0: 0, y1: 0 }
  ];

  /* 연도별 담당교역자 — 2027년부터 바뀐 명단 */
  var JD_PASTORS = {
    2026: { '1': '구자경 목사', '2': '박석영 목사', '3': '유효석 목사', '4': '최용진 목사', '5': '유효석 목사', '6': '유효석 목사', '7': '최용진 목사', '8': '박석영 목사', '9': '유연일 목사' },
    2027: { '1': '구자경 목사', '2': '강성진 전도사', '3': '박석영 목사', '4': '유효석 목사', '5': '박석영 목사', '6': '최용진 목사', '7': '임준성 목사', '8': '최용진 목사', '9': '유효석 목사' }
  };
  /* 후원선교사 (2027년) */
  var JD_SPONSORS = {
    '1': '이기제 선교사', '2': '안경숙 선교사', '3': '안일권 목사', '4': '장석창 선교사', '5': '임바울 선교사',
    '6': '이태후 선교사', '7': '김용인 선교사', '8': '김수환 선교사', '9': '김성민 선교사'
  };

  var JD_LIST = [];
  var JD_MAP = {};
  var JD_OFFICERS = {};   // 연도 -> { '1': { chair, vice }, … } — officers.enc.json을 잠금 해제할 때 채웁니다

  function jdYearsText(def, year) {
    var off = year - JD_BASE_YEAR;
    if (!def.y0 && !def.y1) return '';
    if (!def.y0) return (def.y1 + off) + '년생 이전';
    if (!def.y1) return (def.y0 + off) + '년생 이후';
    return (def.y0 + off) + '~' + (def.y1 + off) + '년생';
  }
  /* 그 해 자료가 없으면 가장 가까운 해의 명단을 그대로 씁니다. */
  function jdNearestYear(map, year) {
    if (map[year]) return year;
    var ks = Object.keys(map).map(Number).sort(function (a, b) { return a - b; });
    if (!ks.length) return 0;
    var best = ks[0];
    for (var i = 1; i < ks.length; i++) {
      var d = Math.abs(ks[i] - year), bd = Math.abs(best - year);
      if (d < bd || (d === bd && ks[i] > best)) best = ks[i];
    }
    return best;
  }
  function jdIsGroup(k) { return /^[1-9]$/.test(String(k)); }
  function buildJdList(year) {
    var pYear = jdNearestYear(JD_PASTORS, year), oYear = jdNearestYear(JD_OFFICERS, year);
    var pm = JD_PASTORS[pYear] || {}, om = JD_OFFICERS[oYear] || {};
    JD_LIST = JD_DEFS.map(function (def) {
      var d = { k: def.k, name: def.name, short: def.short, band: def.band, years: jdYearsText(def, year), memo: def.memo || '' };
      if (jdIsGroup(def.k)) {
        d.pastor = pm[def.k] || '';
        d.sponsor = JD_SPONSORS[def.k] || '';
        var o = om[def.k];
        if (o) { d.chair = o.chair || ''; d.vice = o.vice || ''; }
      }
      return d;
    });
    JD_MAP = {};
    JD_LIST.forEach(function (d) { JD_MAP[d.k] = d; });
  }
  buildJdList(JD_YEAR);

  /* officers.enc.json의 jd2026 · jd2027은 만든 시기에 따라 두 모양이 섞여 있습니다.
       · rows / groups 배열 : [{ group: '1전도회' | n: 1, chair, vice, … }, …]
       · 키-값 객체        : { '1': { chair, viceM, viceF }, … }        (jeondo 앱과 같은 모양)
     어느 쪽이든 회장·부회장만 뽑아 같은 모양으로 맞춥니다. 이름은 브라우저 메모리에만 둡니다. */
  function jdTxt(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); }
  function jdViceOf(r) {
    var raw = [r.vice, r.viceM, r.viceF, r['부회장']];
    var out = [];
    raw.forEach(function (v) {
      jdTxt(v).split(/\s*[·,\n]\s*/).forEach(function (p) {
        p = jdTxt(p);
        if (p && out.indexOf(p) < 0) out.push(p);
      });
    });
    return out.join(' · ');
  }
  function jdOfficersMapOf(src) {
    var out = {};
    if (!src || typeof src !== 'object') return out;
    var arr = Array.isArray(src.groups) ? src.groups : (Array.isArray(src.rows) ? src.rows : null);
    if (arr) {
      arr.forEach(function (r, i) {
        if (!r || typeof r !== 'object') return;
        var m = String(r.n != null ? r.n : (r.group || '')).match(/\d+/);
        var k = m ? String(+m[0]) : String(i + 1);
        if (!jdIsGroup(k)) return;
        var chair = jdTxt(r.chair || r['회장']);
        var vice = jdViceOf(r);
        if (chair || vice) out[k] = { chair: chair, vice: vice };
      });
      return out;
    }
    var mapSrc = (src.groups && typeof src.groups === 'object') ? src.groups : src;
    Object.keys(mapSrc).forEach(function (key) {
      var m = String(key).match(/^\s*(\d+)\s*(전도회)?\s*$/);
      if (!m) return;
      var v = mapSrc[key];
      if (!v || typeof v !== 'object') return;
      var chair = jdTxt(v.chair || v['회장']);
      var vice = jdViceOf(v);
      if (chair || vice) out[String(+m[1])] = { chair: chair, vice: vice };
    });
    return out;
  }
  /* 잠금을 풀 때 같은 비밀번호로 푼 officers.enc.json의 jd2026 · jd2027을 연도별로 담습니다. */
  function applyOfficers(off) {
    var src = off || window.__OFFICERS__;
    JD_OFFICERS = {};
    if (src && typeof src === 'object') {
      Object.keys(src).forEach(function (key) {
        var m = String(key).match(/^jd(20\d{2})$/);
        if (!m) return;
        JD_OFFICERS[+m[1]] = jdOfficersMapOf(src[key]);
      });
    }
    if (window.HarvesterJdDocs && window.HarvesterJdDocs.setEncryptedDefaults) {
      try { if (src) window.HarvesterJdDocs.setEncryptedDefaults(src); } catch (e) {}
    }
    buildJdList(JD_YEAR);
  }
  window.HarvesterDirectory = { applyOfficers: applyOfficers };
  function jdInfo(x) { return JD_MAP[x._jd] || JD_MAP.nb; }
  // 상세 모달·카드에서 쓰는 전도회 표기
  function jdBadgeHTML(x) {
    if (x._jd === 'nb' || !JD_MAP[x._jd]) return '<span class="jd-b none">전도회 미정</span>';
    return '<span class="jd-b">' + esc(JD_MAP[x._jd].name) + '</span>';
  }
  function jdCellHTML(x) {
    var d = jdInfo(x);
    if (x._jd === 'nb' || !JD_MAP[x._jd]) {
      return '<span class="em">전도회 미정</span> <span class="jd-meta">생년월일 미기재</span>';
    }
    return '<b>' + esc(d.name) + '</b> ' +
      '<span class="jd-meta">(' + esc(d.band) + (d.years ? ' · ' + esc(d.years) : '') + ')</span>';
  }
  function jdShortOf(x) {
    return (x._jd !== 'nb' && JD_MAP[x._jd]) ? JD_MAP[x._jd].short : '';
  }
  /* 기준 연도(year)에 따른 전도회 — 연도가 1년 바뀌면 출생연도 경계가 1년 함께 움직입니다. */
  function jdOf(x, year) {
    var y = x.b ? +x.b.slice(0, 4) : (x.by ? +x.by : 0);
    if (!y) return 'nb';
    var off = (year || JD_YEAR) - JD_BASE_YEAR;
    if (y >= 2009 + off) return 'cs';
    if (y >= 1993 + off) return (x.mg === '기혼' || x.mg === '사별') ? '1' : 'youth';
    if (y >= 1982 + off) return '1';
    if (y >= 1977 + off) return '2';
    if (y >= 1972 + off) return '3';
    if (y >= 1967 + off) return '4';
    if (y >= 1962 + off) return '5';
    if (y >= 1957 + off) return '6';
    if (y >= 1952 + off) return '7';
    if (y >= 1947 + off) return '8';
    return '9';
  }

  /* ---------- index ---------- */
  var FAM = {}, DEL = {}, LIVE = [];
  function indexRow(r) {
    r._n = nospace(r.n);
    r._cho = chosung(r.n);
    r._num = [r.p1, r.p2, r.mn, r.ad, r.b].map(digits).filter(Boolean).join('|');
    r._phones = [digits(r.p1), digits(r.p2)].filter(Boolean);
    r._hay = [r.n, r.ad, r.sp, r.ld, r.c, r.d, r.g, r.rs, r.rc, r.em, r.mn, r.hr, r.inv, r.rt, r.nt || '']
      .concat((r.dv || []).map(function (v) { return [v.d, v.t, v.p, v.s, v.w].filter(Boolean).join(' '); }))
      .map(nospace).filter(Boolean).join('\u0001');
    r._age = ageOf(r);
    r._jd = jdOf(r, JD_YEAR);
  }
  /* 교인의 고정 열쇠 — 명부가 다시 만들어져도 삭제 표시가 같은 사람을 가리키도록 */
  function personKeyOf(x) {
    return x._aid ? ('a:' + x._aid) : ('b:' + (x.mn || '') + '|' + x.n + '|' + (x.b || x.by || ''));
  }
  function reindexRows() {
    FAM = {};
    for (var i = 0; i < ROWS.length; i++) { ROWS[i].i = i; indexRow(ROWS[i]); }
    ROWS.forEach(function (x) { if (x.mn) { (FAM[x.mn] = FAM[x.mn] || []).push(x.i); } });
  }
  function resolveDeleted() {
    DEL = {};
    ROWS.forEach(function (x) { if (DELKEY[personKeyOf(x)]) DEL[x.i] = 1; });
    LIVE = ROWS.filter(function (x) { return !DEL[x.i]; });
    TOTAL = LIVE.length;
  }
  reindexRows();
  resolveDeleted();

  /* ---------- store (localStorage) ---------- */
  var LS = 'hb_kyobo_v1';
  var FAV = {}, MEMO = {}, VISIT = {}, VMETA = {}, storeOK = true;
  try {
    var rawStore = localStorage.getItem(LS);
    if (rawStore) {
      var o = JSON.parse(rawStore);
      if (o && typeof o === 'object') {
        FAV = o.fav || {}; MEMO = o.memo || {}; VISIT = o.visit || {}; VMETA = o.visitMeta || {};
      }
    }
    localStorage.setItem(LS + '_t', '1');
    localStorage.removeItem(LS + '_t');
  } catch (e) { storeOK = false; FAV = FAV || {}; MEMO = MEMO || {}; }
  function persist() {
    if (!storeOK) return;
    try { localStorage.setItem(LS, JSON.stringify({ v: 3, fav: FAV, memo: MEMO, visit: VISIT, visitMeta: VMETA })); }
    catch (e) { storeOK = false; showStoreBanner(); }
  }
  function showStoreBanner() {
    var b = document.getElementById('storeBanner');
    if (b) b.classList.add('on');
  }

  /* ---------- 추가·삭제한 교인 저장 ---------- */
  var PERSON_FIELDS = ['n', 's', 'r', 'rs', 'rc', 'c', 'd', 'g', 'ld', 'p1', 'p2', 'em', 'ad', 'sp', 'mn', 'nt', 'l', 'b', 'by', 'rd', 'rt', '_aid'];
  function plainPerson(x) {
    var out = {};
    PERSON_FIELDS.forEach(function (k) { if (x[k] !== undefined && x[k] !== '') out[k] = x[k]; });
    return out;
  }
  function persistPeople() {
    try {
      localStorage.setItem(PEOPLE_LS, JSON.stringify({
        v: 1,
        added: ADDED.map(plainPerson),
        deleted: DELKEY
      }));
    } catch (e) { showStoreBanner(); }
  }
  /* 추가·삭제 뒤 화면 전체를 새 명단으로 다시 그린다 */
  function refreshPeople() {
    resolveDeleted();
    reindexRows();
    TREE = null; STATS = null; HH_CACHE = null;
    var totals = document.querySelectorAll('[data-total]');
    for (var i = 0; i < totals.length; i++) totals[i].textContent = nf(TOTAL);
    var topN = document.querySelector('.brand-text p b');
    if (topN) topN.textContent = nf(TOTAL);
    buildFilterOptions();
    updateDelBtn();
    updateTabBadges();
    if (S.view === 'groups') renderGroups();
    else if (S.view === 'jd') renderJd();
    else if (S.view === 'birth') renderBirth();
    else if (S.view === 'memo') renderMemos();
    else if (S.view === 'visit') renderVisit();
    else if (S.view === 'stats') renderStats();
    else applyFilters();
  }
  function updateDelBtn() {
    var b = document.getElementById('restoreDel');
    if (!b) return;
    var n = Object.keys(DELKEY).length;
    if (n) { b.hidden = false; b.textContent = '삭제 복구 ' + n; }
    else { b.hidden = true; b.textContent = '삭제 복구'; }
  }

  /* ---------- photo store (IndexedDB · 사진은 localStorage 5MB 제한 밖에 둡니다) ---------- */
  var PHOTO = {};        // 교인 index -> dataURL(JPEG 240px)
  var PHOTO_LOADED = false;  // 저장소에서 모두 읽어 왔는지
  var PHOTO_DB = null;
  var PHOTO_DB_FAILED = false;
  function photoDB(cb) {
    if (PHOTO_DB) { cb(PHOTO_DB); return; }
    if (PHOTO_DB_FAILED || !window.indexedDB) { cb(null); return; }
    var req;
    try { req = window.indexedDB.open('hb_kyobo_photos', 1); } catch (e) { PHOTO_DB_FAILED = true; cb(null); return; }
    req.onupgradeneeded = function () {
      var db = req.result;
      if (!db.objectStoreNames.contains('p')) db.createObjectStore('p');
    };
    req.onsuccess = function () { PHOTO_DB = req.result; cb(PHOTO_DB); };
    req.onerror = function () { PHOTO_DB_FAILED = true; cb(null); };
    req.onblocked = function () { PHOTO_DB_FAILED = true; cb(null); };
  }
  var PHOTO_DEL = {};   // 직접 [사진 삭제]한 교인 — 기본 사진을 다시 채우지 않도록
  try {
    var _pdRaw = localStorage.getItem('hb_kyobo_photos_del');
    if (_pdRaw) PHOTO_DEL = JSON.parse(_pdRaw) || {};
  } catch (e) { PHOTO_DEL = {}; }
  function photoDelMark(id, on) {
    if (on) PHOTO_DEL[id] = 1; else delete PHOTO_DEL[id];
    try { localStorage.setItem('hb_kyobo_photos_del', JSON.stringify(PHOTO_DEL)); } catch (e) {}
  }
  function photosLoad(cb) {
    photoDB(function (db) {
      if (!db) { mergeSeed({}); cb(false); return; }
      try {
        var out = {}, tx = db.transaction('p', 'readonly');
        var rq = tx.objectStore('p').openCursor();
        rq.onsuccess = function () {
          var cur = rq.result;
          if (cur) { if (typeof cur.value === 'string') out[cur.key] = cur.value; cur.continue(); }
          else { mergeSeed(out); cb(true); }
        };
        rq.onerror = function () { cb(false); };
      } catch (e) { cb(false); }
    });
  }
  /* 교적부에 기본으로 담아 둔 사진(window.__PHOTOS__)을 메모리에 얹습니다.
     기기에 저장된 사진(직접 올린·바꾼 사진)이 있으면 그 사진이 우선이고,
     [사진 삭제]로 지운 교인은 다시 채우지 않습니다. */
  function mergeSeed(stored) {
    PHOTO = stored || {};
    var seed = window.__PHOTOS__, k;
    if (!seed) return;
    for (k in seed) {
      if (seed[k] && ROWS[k] && !PHOTO[k] && !PHOTO_DEL[k]) PHOTO[k] = seed[k];
    }
  }
  function photoPut(id, data, cb) {
    PHOTO[id] = data;
    photoDelMark(id, false);
    photoDB(function (db) {
      if (!db) { if (cb) cb(false); return; }
      try {
        var tx = db.transaction('p', 'readwrite');
        tx.objectStore('p').put(data, id);
        tx.oncomplete = function () { if (cb) cb(true); };
        tx.onerror = function () { if (cb) cb(false); };
        tx.onabort = function () { if (cb) cb(false); };
      } catch (e) { if (cb) cb(false); }
    });
  }
  function photoRemove(id, cb) {
    delete PHOTO[id];
    photoDelMark(id, true);
    photoDB(function (db) {
      if (!db) { if (cb) cb(false); return; }
      try {
        var tx = db.transaction('p', 'readwrite');
        tx.objectStore('p').delete(id);
        tx.oncomplete = function () { if (cb) cb(true); };
        tx.onerror = function () { if (cb) cb(false); };
      } catch (e) { if (cb) cb(false); }
    });
  }
  function photoCount() {
    var n = 0;
    for (var k in PHOTO) { if (PHOTO[k] && ROWS[k]) n++; }
    return n;
  }
  function avHTML(x, cls) {
    var p = PHOTO[x.i];
    if (p) return '<span class="' + cls + ' has-img"><img src="' + p + '" alt="' + esc(x.n) + ' 사진" loading="lazy"></span>';
    return '<span class="' + cls + '">' + esc(x.n.slice(0, 1)) + '</span>';
  }

  /* ---------- state ---------- */
  var S = {
    view: 'search', q: '', f: { c: '', jd: '', d: '', g: '', r: '', ct: '', photo: '' },
    onlyFav: false, sort: 'name', list: [], shown: 0, mode: 'card',
    month: TODAY.getMonth() + 1, openC: {}, openD: {}, openJ: {}, modal: null
  };
  try { if (localStorage.getItem('hb_kyobo_mode') === 'table') S.mode = 'table'; } catch (e) {}
  function setMode(m, noRender) {
    S.mode = (m === 'table') ? 'table' : 'card';
    try { localStorage.setItem('hb_kyobo_mode', S.mode); } catch (e) {}
    var c = document.getElementById('modeCard'), t = document.getElementById('modeTable');
    if (c) c.setAttribute('aria-pressed', String(S.mode === 'card'));
    if (t) t.setAttribute('aria-pressed', String(S.mode === 'table'));
    if (!noRender) renderList(true);
  }
  var TREE = null, STATS = null;

  /* ---------- dom ---------- */
  var $ = function (id) { return document.getElementById(id); };
  var listEl = $('list'), resCount = $('resCount'), resNote = $('resNote');
  var qEl = $('q'), qClear = $('qclear');
  var modal = $('memberModal');
  var mHead = modal ? modal.querySelector('.sheet-head') : null;
  var mBody = modal ? modal.querySelector('.sheet-body') : null;
  var mFoot = modal ? modal.querySelector('.sheet-foot') : null;
  var dlg = $('dlg'), dlgCard = $('dlgCard');
  var toastEl = $('toast');
  var toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('on'); }, 2200);
  }

  /* ---------- filtering ---------- */
  function matchToken(x, t) {
    if (/^[ㄱ-ㅎ]+$/.test(t)) return x._cho.indexOf(t) === 0 || x._cho.indexOf(t) > -1;
    if (x._hay.indexOf(t) > -1) return true;
    var d = digits(t);
    if (d.length >= 2 && x._num.indexOf(d) > -1) return true;
    return false;
  }
  function passes(x, toks) {
    if (DEL[x.i]) return false;
    if (S.onlyFav && !FAV[x.i]) return false;
    if (S.f.c) {
      if (S.f.c === '__none__') { if (x.c) return false; }
      else if (x.c !== S.f.c) return false;
    }
    if (S.f.d) {
      if (S.f.d === '__none__') { if (x.d) return false; }
      else if (x.d !== S.f.d) return false;
    }
    if (S.f.g) {
      if (S.f.g === '__none__') { if (x.g) return false; }
      else if (x.g !== S.f.g) return false;
    }
    if (S.f.r) {
      if (S.f.r === '__none__') { if (x.rc) return false; }
      else if (x.rc !== S.f.r) return false;
    }
    if (S.f.ct === 'y' && !(x.p1 || x.p2)) return false;
    if (S.f.ct === 'n' && (x.p1 || x.p2)) return false;
    if (S.f.jd) {
      if (S.f.jd === '__none__') { if (x._jd !== 'nb') return false; }
      else if (x._jd !== S.f.jd) return false;
    }
    if (S.f.photo === 'y' && !PHOTO[x.i]) return false;
    if (S.f.photo === 'n' && PHOTO[x.i]) return false;
    for (var k = 0; k < toks.length; k++) { if (!matchToken(x, toks[k])) return false; }
    return true;
  }
  function score(x, toks) {
    var s = 0;
    for (var k = 0; k < toks.length; k++) {
      var t = toks[k], sc = 5;
      if (/^[ㄱ-ㅎ]+$/.test(t)) {
        if (x._cho === t) sc = 0;
        else if (x._cho.indexOf(t) === 0) sc = 1;
        else sc = 3;
      } else {
        if (x._n === t) sc = 0;
        else if (x._n.indexOf(t) === 0) sc = 1;
        else if (x._n.indexOf(t) > -1) sc = 2;
        else if (x._cho.indexOf(t) === 0) sc = 3;
        else sc = 5;
      }
      var dg = digits(t);
      if (dg && dg.length >= 2) {
        var pk = 6;
        for (var q = 0; q < x._phones.length; q++) {
          var pn = x._phones[q];
          if (pn === dg) { pk = 0; break; }
          else if (pn.slice(-dg.length) === dg) pk = Math.min(pk, 1);
          else if (pn.indexOf(dg) > -1) pk = Math.min(pk, 2);
        }
        if (!/^[0-9]+$/.test(t)) pk = Math.min(pk, sc);
        if (pk < sc) sc = pk;
      }
      s += sc;
    }
    return s;
  }
  function sortList(arr) {
    var toks = S.q.trim().split(/\s+/).filter(Boolean).map(function (t) { return t.toLowerCase(); });
    if (toks.length && S.sort === 'name') {
      var cache = {};
      arr.forEach(function (x) { cache[x.i] = score(x, toks); });
      arr.sort(function (a, b) {
        var d = cache[a.i] - cache[b.i];
        if (d) return d;
        return a.n.localeCompare(b.n, 'ko');
      });
      return;
    }
    if (S.sort === 'age-desc' || S.sort === 'age-asc') {
      var dir = S.sort === 'age-desc' ? -1 : 1;
      arr.sort(function (a, b) {
        var aa = a._age === '' ? -1 : a._age, bb = b._age === '' ? -1 : b._age;
        if (aa === bb) return a.n.localeCompare(b.n, 'ko');
        if (aa === -1) return 1;
        if (bb === -1) return -1;
        return (aa - bb) * dir;
      });
    } else if (S.sort === 'reg-desc') {
      arr.sort(function (a, b) {
        var ad = a.rd || '0000', bd = b.rd || '0000';
        if (ad === bd) return a.n.localeCompare(b.n, 'ko');
        return ad < bd ? 1 : -1;
      });
    } else {
      arr.sort(function (a, b) { return a.n.localeCompare(b.n, 'ko'); });
    }
  }
  function applyFilters() {
    var toks = S.q.trim().split(/\s+/).filter(Boolean).map(function (t) { return t.toLowerCase(); });
    var out = [];
    for (var k = 0; k < LIVE.length; k++) { if (passes(LIVE[k], toks)) out.push(LIVE[k]); }
    sortList(out);
    S.list = out;
    updateBar();
    renderList(true);
    syncFilterOptions();
  }
  function updateBar() {
    resCount.textContent = nf(S.list.length);
    var note = [];
    if (S.q.trim()) note.push('“' + S.q.trim() + '”');
    if (S.onlyFav) note.push('즐겨찾기만');
    var fl = [];
    if (S.f.c) fl.push(S.f.c === '__none__' ? '공동체 미지정' : S.f.c);
    if (S.f.d) fl.push(S.f.d === '__none__' ? '교구 미지정' : S.f.d);
    if (S.f.g) fl.push(S.f.g === '__none__' ? '순 미지정' : S.f.g);
    if (S.f.r) fl.push(S.f.r === '__none__' ? '직분 없음' : S.f.r);
    if (S.f.ct === 'y') fl.push('연락처 있음');
    if (S.f.ct === 'n') fl.push('연락처 없음');
    if (S.f.jd) fl.push(S.f.jd === '__none__' ? '생년월일 미상' : (JD_MAP[S.f.jd] ? JD_MAP[S.f.jd].name + ' · ' + JD_YEAR + '년' : S.f.jd));
    if (S.f.photo === 'y') fl.push('사진 등록됨');
    if (S.f.photo === 'n') fl.push('사진 없음');
    if (fl.length) note.push(fl.join(' · '));
    if (!note.length) note.push('');
    resNote.textContent = note.join(' ') ? '(' + note.join(' ') + ')' : '';
  }

  /* ---------- card ---------- */
  function cardHTML(x) {
    var fav = !!FAV[x.i];
    var memo = (MEMO[x.i] || '').trim();
    var fam = (FAM[x.mn] || []).length;
    var tel = x.p1 || x.p2 || '';
    var rel = [];
    if (x.c) rel.push(esc(x.c)); if (x.d) rel.push(esc(x.d)); if (x.g) rel.push(esc(x.g));
    var relTxt = rel.length ? rel.join('<span class="dot-sep">·</span>')
      : '<span class="unassigned">공동체 미지정</span>';
    var jdShort = jdShortOf(x);
    if (jdShort) relTxt += '<span class="jd-sub">' + esc(jdShort) + '</span>';
    var chips = '';
    if (x._aid) chips += '<span class="chip added">직접 추가</span>';
    if (fam > 1) chips += '<span class="chip fam">가족 ' + fam + '명</span>';
    if (memo) chips += '<span class="chip memo">메모</span>';
    if (x.dv && x.dv.length) chips += '<button type="button" class="chip dv dvchip" data-dvchip="1" aria-label="디모데 심방 기록 보기">디모데 심방 ' + x.dv.length + '</button>';
    if (x.nt) chips += '<span class="chip nt">특이사항</span>';
    if (x.b && +x.b.slice(5, 7) === TODAY.getMonth() + 1) {
      chips += '<span class="chip bday">' + (+x.b.slice(5, 7)) + '월 생일</span>';
    }
    return '<article class="card' + (fav ? ' has-fav' : '') + '" data-id="' + x.i + '" role="button" tabindex="0" aria-label="' + esc(x.n) + ' 상세 보기">' +
      (PHOTO[x.i] ? '<span class="card-av"><img src="' + PHOTO[x.i] + '" alt="' + esc(x.n) + ' 사진" loading="lazy"></span>' : '') +
      '<div class="card-main">' +
        '<div class="card-top"><span class="nm">' + esc(x.n) + '</span>' +
          (x.rs ? '<span class="role-b">' + esc(x.rs) + '</span>' : '') +
          (x.s ? '<span class="sex-b">' + esc(x.s) + '</span>' : '') +
          (x._age !== '' ? '<span class="age-t">만 ' + x._age + '세</span>' : '') +
        '</div>' +
        '<div class="card-sub">' + relTxt + '</div>' +
        (tel ? '<div class="card-tel">' + esc(tel) + '</div>'
             : (x.ad ? '<div class="card-addr">' + esc(x.ad) + '</div>' : '')) +
        (chips ? '<div class="card-chips">' + chips + '</div>' : '') +
      '</div>' +
      '<button class="fav' + (fav ? ' on' : '') + '" data-fav="' + x.i + '" aria-pressed="' + fav + '" aria-label="' + esc(x.n) + ' 즐겨찾기">' + icon('star') + '</button>' +
    '</article>';
  }
  function emptyHTML(title, msg) {
    return '<div class="empty">' + icon('empty') + '<strong>' + esc(title) + '</strong><p>' + msg + '</p></div>';
  }
  function clearListFooter() {
    var a = $('loadMore'); if (a) a.remove();
    var b = $('listEnd'); if (b) b.remove();
  }
  function updateListFooter() {
    clearListFooter();
    if (!S.list.length) return;
    if (S.shown < S.list.length) {
      listEl.insertAdjacentHTML('afterend', '<button class="loadmore" id="loadMore">더 보기 · ' + nf(S.list.length - S.shown) + '명 남음</button>');
    } else if (S.list.length > CHUNK) {
      listEl.insertAdjacentHTML('afterend', '<div class="list-end" id="listEnd">' + nf(S.list.length) + '명 모두 표시했습니다</div>');
    }
  }
  /* ---------- 표(Table) 보기 ---------- */
  function tableShellHTML() {
    return '<div class="tblwrap"><table class="mtbl"><thead><tr>' +
      '<th class="c-num">연번</th><th class="c-name">이름</th><th class="c-org">공동체 · 교구 · 순</th>' +
      '<th class="c-tel">연락처</th><th class="c-birth">생년월일 · 나이</th><th class="c-ad">주소</th><th class="c-mng">관리</th>' +
      '</tr></thead><tbody></tbody></table></div>';
  }
  function tableRowHTML(x, n) {
    var org = [x.c, x.d, x.g].filter(Boolean);
    var tel = x.p1 || x.p2 || '';
    var hasB = x.b && /^\d{4}-\d{2}-\d{2}$/.test(x.b) && +x.b.slice(5, 7) > 0 && +x.b.slice(8, 10) > 0;
    var birth = hasB ? (x.b.slice(0, 4) + '.' + x.b.slice(5, 7) + '.' + x.b.slice(8, 10))
      : (x.by && +x.by ? x.by + '년생' : '');
    var age = x._age !== '' ? ' <span class="tg">만 ' + x._age + '</span>' : '';
    return '<tr data-id="' + x.i + '">' +
      '<td class="c-num">' + n + '</td>' +
      '<td class="c-name"><b>' + esc(x.n) + '</b>' +
        (x.rs ? '<span class="role-b">' + esc(x.rs) + '</span>' : '') +
        (x.s ? '<span class="sex-b">' + esc(x.s) + '</span>' : '') +
        (x._aid ? '<span class="chip added">직접 추가</span>' : '') + '</td>' +
      '<td class="c-org">' + (org.length
        ? org.map(function (v) { return esc(v); }).join('<span class="dot-sep">·</span>')
        : '<span class="unassigned">미지정</span>') + '</td>' +
      '<td class="c-tel">' + (tel ? esc(tel) : '<span class="em">없음</span>') + '</td>' +
      '<td class="c-birth">' + (birth ? esc(birth) : '<span class="em">미상</span>') + age + '</td>' +
      '<td class="c-ad">' + (x.ad ? esc(x.ad) : '') + '</td>' +
      '<td class="c-mng"><button class="tmb" data-open="' + x.i + '">상세</button>' +
        '<button class="tmb del" data-del="' + x.i + '">삭제</button></td>' +
      '</tr>';
  }
  function renderList(reset) {
    if (reset) { listEl.innerHTML = ''; S.shown = 0; clearListFooter(); }
    if (listEl.classList.contains('tbl-mode') !== (S.mode === 'table'))
      listEl.classList.toggle('tbl-mode', S.mode === 'table');
    if (!S.list.length) {
      listEl.innerHTML = emptyHTML('검색 결과가 없습니다', '이름·초성(ㄱㅌㅎ)·전화번호 뒤 4자리·주소·헌금번호로 다시 찾아보세요.<br>필터를 <b>초기화</b>하면 전체 명단이 보입니다.');
      clearListFooter();
      return;
    }
    var end = Math.min(S.shown + CHUNK, S.list.length);
    if (S.mode === 'table') {
      if (reset) listEl.innerHTML = tableShellHTML();
      var tb = listEl.querySelector('.mtbl tbody');
      var th = '';
      for (var j = S.shown; j < end; j++) th += tableRowHTML(S.list[j], j + 1);
      if (tb) tb.insertAdjacentHTML('beforeend', th);
      S.shown = end;
      updateListFooter();
      return;
    }
    var html = '';
    for (var k = S.shown; k < end; k++) html += cardHTML(S.list[k]);
    listEl.insertAdjacentHTML('beforeend', html);
    S.shown = end;
    updateListFooter();
  }
  function moreItems() {
    if (S.shown >= S.list.length) return;
    renderList(false);
  }

  /* ---------- filters ---------- */
  function uniqBy(arr, key) {
    var m = {}, out = [];
    arr.forEach(function (x) { var v = x[key] || ''; if (!(v in m)) { m[v] = 0; out.push(v); } m[v]++; });
    out.counts = m;
    return out;
  }
  var COMM_ORDER = ['믿음공동체', '소망공동체', '사랑공동체', '생명공동체', '미분류 공동체', '미배정'];
  function buildFilterOptions() {
    buildRoleOptions();
    var comms = {};
    LIVE.forEach(function (x) { if (x.c) comms[x.c] = (comms[x.c] || 0) + 1; });
    var order = [];
    COMM_ORDER.forEach(function (c) { if (comms[c]) order.push(c); });
    Object.keys(comms).forEach(function (c) { if (order.indexOf(c) < 0) order.push(c); });
    fillSelect($('f-comm'), '전체 공동체', order.map(function (c) { return { v: c, l: c + ' (' + nf(comms[c]) + ')' }; }),
      [{ v: '__none__', l: '공동체 미지정 (' + nf(TOTAL - order.reduce(function (s, c) { return s + comms[c]; }, 0)) + ')' }]);
    fillSelect($('f-role'), '전체 직분', ROLE_OPTS);
    fillSelect($('f-ct'), '연락처 전체', [{ v: 'y', l: '연락처 있음' }, { v: 'n', l: '연락처 없음' }]);
    var jc = {};
    LIVE.forEach(function (x) { jc[x._jd] = (jc[x._jd] || 0) + 1; });
    fillSelect($('f-jd'), '전체 전도회 · ' + JD_YEAR + '년', JD_LIST.filter(function (d) { return jc[d.k]; }).map(function (d) {
      return { v: d.k, l: d.name + ' (' + nf(jc[d.k]) + ')' };
    }));
    syncFilterOptions();
  }
  var ROLE_OPTS = [];
  function buildRoleOptions() {
    var roleMap = {};
    LIVE.forEach(function (x) { if (x.rc) roleMap[x.rc] = (roleMap[x.rc] || 0) + 1; });
    ROLE_OPTS = Object.keys(roleMap).sort(function (a, b) { return roleMap[b] - roleMap[a]; })
      .map(function (k) { return { v: k, l: k + ' (' + nf(roleMap[k]) + ')' }; });
  }
  function fillSelect(sel, allLabel, opts, tail) {
    var h = '<option value="">' + allLabel + '</option>';
    opts.forEach(function (o) { h += '<option value="' + esc(o.v) + '">' + esc(o.l) + '</option>'; });
    if (tail) tail.forEach(function (o) { h += '<option value="' + esc(o.v) + '">' + esc(o.l) + '</option>'; });
    var cur = sel.value;
    sel.innerHTML = h;
    if (cur && sel.querySelector('option[value="' + cur + '"]')) sel.value = cur;
  }
  function syncFilterOptions() {
    // 교구: 공동체 선택에 연동
    var dmap = {}, gmap = {};
    LIVE.forEach(function (x) {
      if (S.f.c && (S.f.c === '__none__' ? !!x.c : x.c !== S.f.c)) return;
      if (x.d) dmap[x.d] = (dmap[x.d] || 0) + 1;
      if (S.f.d && (S.f.d === '__none__' ? !!x.d : x.d !== S.f.d)) return;
      if (x.g) gmap[x.g] = (gmap[x.g] || 0) + 1;
    });
    var dOrder = Object.keys(dmap).sort();
    fillSelect($('f-dist'), '전체 교구', dOrder.map(function (d) { return { v: d, l: d + ' (' + nf(dmap[d]) + ')' }; }),
      [{ v: '__none__', l: '교구 미지정' }]);
    var gOrder = Object.keys(gmap).sort(function (a, b) { return (+a.replace(/\D/g, '') || 99) - (+b.replace(/\D/g, '') || 99); });
    fillSelect($('f-grp'), '전체 순', gOrder.map(function (g) { return { v: g, l: g + ' (' + nf(gmap[g]) + ')' }; }),
      [{ v: '__none__', l: '순 미지정' }]);
    if (S.f.d && !$('f-dist').querySelector('option[value="' + S.f.d.replace(/"/g, '\\"') + '"]')) S.f.d = '';
    if (S.f.g && !$('f-grp').querySelector('option[value="' + S.f.g.replace(/"/g, '\\"') + '"]')) S.f.g = '';
    $('f-dist').value = S.f.d;
    $('f-grp').value = S.f.g;
    $('f-comm').value = S.f.c;
    $('f-role').value = S.f.r;
    $('f-ct').value = S.f.ct;
    if ($('f-jd')) $('f-jd').value = S.f.jd;
    if ($('f-photo')) $('f-photo').value = S.f.photo;
  }

  /* ---------- member sheet ---------- */
  function kvRow(label, val) {
    if (val === '' || val == null) return '';
    return '<dt>' + esc(label) + '</dt><dd>' + val + '</dd>';
  }
  /* ---------- 명단 추가 · 수정 · 삭제 · 복구 ---------- */
  function fval(id) {
    var e = document.getElementById(id);
    return e ? String(e.value || '').replace(/\s+/g, ' ').trim() : '';
  }
  function parseBirthText(t) {
    var out = { b: '', by: '' };
    var s = String(t || '').trim();
    if (!s) return out;
    var nums = s.match(/\d+/g) || [];
    if (!nums.length) return out;
    var y = '', m = '', d = '';
    if (nums.length === 1) {
      if (nums[0].length === 8) { y = nums[0].slice(0, 4); m = nums[0].slice(4, 6); d = nums[0].slice(6, 8); }
      else if (nums[0].length === 4) { y = nums[0]; }
    } else if (nums.length >= 3) {
      if (nums[2].length === 4 && nums[0].length <= 2) { y = nums[2]; m = nums[0]; d = nums[1]; }
      else { y = nums[0]; m = nums[1]; d = nums[2]; }
    } else if (nums.length === 2) {
      if (nums[1].length === 4) { y = nums[1]; m = nums[0]; }
      else { y = nums[0]; m = nums[1]; }
    }
    if (!/^\d{4}$/.test(y)) return out;
    out.by = String(+y);
    if (m && d && +m >= 1 && +m <= 12 && +d >= 1 && +d <= 31) out.b = y + '-' + pad(+m) + '-' + pad(+d);
    return out;
  }
  function datalistHTML(id, vals) {
    var u = [];
    vals.forEach(function (v) { if (v && u.indexOf(v) < 0) u.push(v); });
    if (!u.length) return '';
    return '<datalist id="' + id + '">' + u.map(function (v) { return '<option value="' + esc(v) + '"></option>'; }).join('') + '</datalist>';
  }
  function memberFormHTML(x) {
    var v = x || {};
    var comms = [], dists = [], grps = [], roles = [];
    LIVE.forEach(function (r) {
      if (r.c && comms.indexOf(r.c) < 0) comms.push(r.c);
      if (r.d && dists.indexOf(r.d) < 0) dists.push(r.d);
      if (r.g && grps.indexOf(r.g) < 0) grps.push(r.g);
      var rv = r.r || r.rs;
      if (rv && roles.indexOf(rv) < 0) roles.push(rv);
    });
    grps.sort(function (a, b) { return (+a.replace(/\D/g, '') || 99) - (+b.replace(/\D/g, '') || 99); });
    dists.sort(function (a, b) { return (+a.replace(/\D/g, '') || 99) - (+b.replace(/\D/g, '') || 99); });
    function field(id, label, val, o) {
      o = o || {};
      var cls = 'f' + (o.full ? ' full' : '');
      var lab = '<label for="' + id + '"' + (o.req ? ' class="req"' : '') + '>' + label + '</label>';
      if (o.select) return '<div class="' + cls + '">' + lab + '<select id="' + id + '">' + o.select + '</select></div>';
      var im = o.mode || 'text';
      return '<div class="' + cls + '">' + lab +
        '<input id="' + id + '" type="text" inputmode="' + im + '" autocomplete="off" autocapitalize="off" spellcheck="false"' +
        (o.list ? ' list="' + o.list + '"' : '') +
        ' placeholder="' + esc(o.ph || '') + '" value="' + esc(val == null ? '' : val) + '">' +
        '</div>';
    }
    var sexSel = '';
    ['', '남', '여'].forEach(function (s) {
      sexSel += '<option value="' + s + '"' + ((v.s || '') === s ? ' selected' : '') + '>' + (s || '미상') + '</option>';
    });
    var lunarSel = '';
    ['양', '음'].forEach(function (s) {
      lunarSel += '<option value="' + s + '"' + ((v.l || '양') === s ? ' selected' : '') + '>' + s + '력</option>';
    });
    return '<div class="mform">' +
      field('mfName', '이름', v.n, { req: true, ph: '홍길동' }) +
      field('mfSex', '성별', '', { select: sexSel }) +
      field('mfRole', '직분', v.r || v.rs, { full: true, list: 'dlRole', ph: '집사 · 권사 · 장로 등 (없으면 비워 두세요)' }) +
      field('mfComm', '공동체', v.c, { list: 'dlComm', ph: '믿음 · 소망 · 사랑 · 생명' }) +
      field('mfDist', '교구', v.d, { list: 'dlDist', ph: '1교구' }) +
      field('mfGrp', '순', v.g, { list: 'dlGrp', ph: '3순' }) +
      field('mfLead', '순장', v.ld, { ph: '순장 이름' }) +
      field('mfBirth', '생년월일', v.b, { ph: '1978-01-15' }) +
      field('mfLunar', '음·양력', '', { select: lunarSel }) +
      field('mfP1', '연락처 1', v.p1, { ph: '714-555-0100' }) +
      field('mfP2', '연락처 2', v.p2, { ph: '배우자·자택 등' }) +
      field('mfEm', '이메일', v.em, { ph: 'name@example.com' }) +
      field('mfAd', '주소', v.ad, { full: true, ph: '13000 BEACH ST. CERRITOS CA' }) +
      field('mfSp', '배우자', v.sp, {}) +
      field('mfFam', '가족 묶음 (헌금번호)', v.mn, { ph: '가족끼리 같은 번호' }) +
      '<div class="f full"><label for="mfNote">비고</label><textarea id="mfNote" placeholder="메모 · 기타사항">' + esc(v.nt || '') + '</textarea></div>' +
      '</div>' +
      datalistHTML('dlComm', comms) + datalistHTML('dlDist', dists) + datalistHTML('dlGrp', grps) + datalistHTML('dlRole', roles) +
      '<p class="formhint">전화번호·생년월일은 <b>-</b> <b>/</b> <b>( )</b> 공백을 그대로 적어도 됩니다.<br>' +
      '추가한 교인은 이 기기에만 저장됩니다. 상단 [백업]으로 JSON을 받아 두면 다른 기기에서도 [복원]할 수 있습니다.</p>';
  }
  function openMemberForm(id) {
    var x = (id === null || id === undefined) ? null : ROWS[id];
    if (id !== null && id !== undefined && !x) return;
    openDlg('<h3>' + (x ? '교인 정보 고치기' : '명단에 교인 추가') + '</h3>' +
      '<p style="margin-bottom:12px">' + (x ? '<b>' + esc(x.n) + '</b> 님의 정보를 고칩니다.' : '새 교인을 이 기기의 명단에 더합니다. 이름만 있으면 저장됩니다.') + '</p>' +
      memberFormHTML(x) +
      '<div class="dlg-actions"><button class="primary" data-dlg="saveMember" data-k="' + (x ? x.i : '') + '">' + (x ? '저장' : '명단에 추가') + '</button>' +
      '<button class="ghost" data-dlg="close">취소</button></div>', true);
    var f = document.getElementById('mfName');
    if (f && !x) { try { f.focus({ preventScroll: true }); } catch (e) { } }
  }
  function saveMemberForm(id) {
    var noteEl = document.getElementById('mfNote');
    var f = {
      n: fval('mfName'), s: fval('mfSex'), r: fval('mfRole'), c: fval('mfComm'), d: fval('mfDist'), g: fval('mfGrp'),
      ld: fval('mfLead'), p1: fval('mfP1'), p2: fval('mfP2'), em: fval('mfEm'), b: fval('mfBirth'), l: fval('mfLunar'),
      ad: fval('mfAd'), sp: fval('mfSp'), mn: fval('mfFam'), nt: noteEl ? String(noteEl.value || '').trim() : ''
    };
    if (!f.n) { toast('이름을 적어 주세요'); var ne = document.getElementById('mfName'); if (ne) ne.focus(); return; }
    var bp = parseBirthText(f.b);
    if (f.b && !bp.b && !bp.by) { toast('생년월일은 1978-01-15 처럼 적어 주세요'); var be = document.getElementById('mfBirth'); if (be) be.focus(); return; }
    var isNew = (id === null || id === undefined || id === '' || !ROWS[+id]);
    var tgt = isNew ? {} : ROWS[+id];
    if (isNew) tgt._aid = 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
    tgt.n = f.n;
    tgt.s = f.s;
    tgt.r = f.r; tgt.rs = f.r; tgt.rc = f.r;
    tgt.c = f.c; tgt.d = f.d; tgt.g = f.g; tgt.ld = f.ld;
    tgt.p1 = f.p1; tgt.p2 = f.p2; tgt.em = f.em;
    tgt.ad = f.ad; tgt.sp = f.sp; tgt.mn = f.mn; tgt.nt = f.nt;
    tgt.l = f.l || '양';
    tgt.b = bp.b; tgt.by = bp.by;
    if (!tgt.rd) tgt.rd = ymd(new Date());
    if (!tgt.rt) tgt.rt = '직접 추가';
    if (isNew) { ROWS.push(tgt); ADDED.push(tgt); }
    persistPeople();
    closeDlg();
    if (!isNew && modal.classList.contains('on')) closeMember(true);
    refreshPeople();
    toast(isNew ? (f.n + ' 님을 명단에 추가했습니다') : (f.n + ' 님 정보를 고쳤습니다'));
  }
  function askDeleteMember(id) {
    var x = ROWS[id];
    if (!x) return;
    openDlg('<h3>명단에서 삭제</h3><p><b>' + esc(x.n) + '</b> 님을 이 기기의 명단에서 감춥니다.<br>' +
      (x._aid
        ? '이 기기에서 추가한 교인이라 이 기기 목록에서만 사라집니다.'
        : '교적부 원본 파일은 그대로 있고, 명단 [삭제 복구]에서 언제든 되살릴 수 있습니다.') +
      '</p><div class="dlg-actions"><button class="primary" data-dlg="delMemberOk" data-k="' + id + '">삭제</button>' +
      '<button class="ghost" data-dlg="close">취소</button></div>');
  }
  function doDeleteMember(id) {
    var x = ROWS[id];
    if (!x) { closeDlg(); return; }
    DELKEY[personKeyOf(x)] = x.n;
    persistPeople();
    closeDlg();
    closeMember(true);
    refreshPeople();
    toast(x.n + ' 님을 명단에서 삭제했습니다 · [삭제 복구]에서 되살릴 수 있습니다');
  }
  function openDeletedList() {
    var keys = Object.keys(DELKEY);
    var h = '<h3>삭제한 교인 복구</h3>';
    if (!keys.length) h += '<p>삭제한 교인이 없습니다.</p>';
    else {
      h += '<p>이 기기에서 감춘 교인 <b>' + keys.length + '명</b>입니다. [복구]를 누르면 명단에 다시 나타납니다.</p><div class="restlist">';
      keys.forEach(function (k) {
        h += '<div class="restrow"><span class="rname">' + esc(DELKEY[k] || '(이름 없음)') + '</span>' +
          '<button class="tmb" data-restore="' + esc(k) + '">복구</button></div>';
      });
      h += '</div>';
    }
    h += '<div class="dlg-actions"><button class="ghost" data-dlg="close">닫기</button></div>';
    openDlg(h);
  }
  function restorePerson(key) {
    delete DELKEY[key];
    persistPeople();
    refreshPeople();
    openDeletedList();
    toast('명단에 다시 넣었습니다');
  }

  function openMember(id, scrollVisit) {
    var x = ROWS[id];
    if (!x) return;
    S.modal = id;
    var tel = digits(x.p1 || x.p2 || '');
    var mapsQ = encodeURIComponent(x.ad || x.n);
    var famIds = (FAM[x.mn] || []).filter(function (f) { return f !== x.i; });
    var memoVal = MEMO[x.i] || '';

    var kv1 = kvRow('전도회', jdCellHTML(x)) +
      kvRow('공동체', x.c ? esc(x.c) : '<span class="em">미지정</span>') +
      kvRow('교구', x.d ? esc(x.d) : '<span class="em">미지정</span>') +
      kvRow('순', x.g ? esc(x.g) : '<span class="em">미지정</span>') +
      kvRow('순장', x.ld ? esc(x.ld) : '<span class="em">미지정</span>');

    var kv2 = kvRow('성별', esc(x.s || '미상')) +
      kvRow('직분', x.r ? esc(x.r) : '<span class="em">없음</span>') +
      kvRow('생년월일', birthText(x) + (x.b ? ' <span class="em">(' + (x.l || '양') + '력)</span>' : '')) +
      kvRow('나이', x._age !== '' ? '만 ' + x._age + '세' : '<span class="em">미상</span>') +
      kvRow('배우자', esc(x.sp || '')) +
      kvRow('결혼', esc(x.mg || '')) +
      kvRow('신앙세대주 관계', esc(relClean(x.hr))) +
      kvRow('헌금번호', x.mn ? esc(x.mn) : '<span class="em">없음</span>');

    var kv3 = kvRow('연락처 1', x.p1 ? '<a href="tel:' + digits(x.p1) + '">' + esc(x.p1) + '</a>' : '<span class="em">없음</span>') +
      kvRow('연락처 2', x.p2 ? '<a href="tel:' + digits(x.p2) + '">' + esc(x.p2) + '</a>' : '') +
      kvRow('이메일', x.em ? '<a href="mailto:' + esc(x.em) + '">' + esc(x.em) + '</a>' : '') +
      kvRow('주소', x.ad ? '<a href="https://www.google.com/maps/search/?api=1&query=' + mapsQ + '" target="_blank" rel="noopener">' + esc(x.ad) + '</a>' : '');

    var kv4 = kvRow('등록일', esc(x.rd || '')) +
      kvRow('등록구분', esc(x.rt || '')) +
      kvRow('최종수정일', esc(x.md || '')) +
      kvRow('최종심방일', x.vd ? esc(x.vd) : '<span class="em">기록 없음</span>') +
      kvRow('기타사항', x.nt ? esc(x.nt) : '');

    var famHTML = famIds.length ? '<div class="fam">' + famIds.map(function (fid) {
      var f = ROWS[fid];
      return '<button class="fam-btn" data-m="' + fid + '">' +
        avHTML(f, 'favatar') +
        '<span class="fmain"><span class="fname">' + esc(f.n) +
          (f.rs ? '<span class="role-b">' + esc(f.rs) + '</span>' : '') +
          (f._age !== '' ? '<span class="age-t">만 ' + f._age + '세</span>' : '') +
        '</span><span class="frel">' + esc(relClean(f.hr) || (f.sp ? '배우자 ' + f.sp : '')) +
          (f.p1 ? ' · ' + esc(f.p1) : '') + '</span></span>' +
        '<span class="fgo">' + icon('chev') + '</span></button>';
    }).join('') + '</div>'
      : '<p style="font-size:14px;color:#8A968F;font-weight:600">같은 헌금번호로 묶인 가족이 없습니다.</p>';

    mHead.innerHTML =
      '<div class="pbox"><button class="pav' + (PHOTO[x.i] ? ' has-img' : '') + '" data-act="pickPhoto" aria-label="' + (PHOTO[x.i] ? '사진 변경' : '사진 올리기') + '">' +
        (PHOTO[x.i] ? '<img src="' + PHOTO[x.i] + '" alt="' + esc(x.n) + ' 사진">' : '<span class="pini">' + esc(x.n.slice(0, 1)) + '</span>') +
        '<span class="pcam">' + icon('camera') + '</span>' +
      '</button></div>' +
      '<div class="ht"><h2>' + esc(x.n) + (x.rs ? '<span class="role-b">' + esc(x.rs) + '</span>' : '') +
        jdBadgeHTML(x) + '</h2>' +
      '<div class="hsub">' + (x.s ? esc(x.s) + ' · ' : '') +
        (x._age !== '' ? '만 ' + x._age + '세 · ' : '') +
        (x.c ? esc(x.c) : '공동체 미지정') +
        (x.d ? ' · ' + esc(x.d) : '') + (x.g ? ' · ' + esc(x.g) : '') +
        (x.dv && x.dv.length ? '<button type="button" class="chip dv" data-act="scrollVisit" aria-label="심방 기록으로 이동">디모데 심방 ' + x.dv.length + '</button>' : '') +
        (x.nt ? '<span class="chip nt">특이사항</span>' : '') +
      '</div>' +
      '<div class="pacts"><button class="plink" data-act="pickPhoto">' + icon('camera') + (PHOTO[x.i] ? '사진 변경' : '사진 올리기') + '</button>' +
        (PHOTO[x.i] ? '<button class="plink del" data-act="delPhoto">' + icon('trash') + '사진 삭제</button>' : '') +
        (x._aid ? '<button class="plink" data-act="editMember">정보 수정</button>' : '') +
      '</div></div>' +
      '<button class="sheet-close" data-act="closeSheet" aria-label="닫기">' + icon('close') + '</button>';

    mBody.innerHTML =
      '<div class="actrow">' +
        '<a class="act" href="tel:' + tel + '" ' + (tel ? '' : 'aria-disabled="true"') + '>' + icon('phone') + '전화</a>' +
        '<a class="act" href="sms:' + tel + '" ' + (tel ? '' : 'aria-disabled="true"') + '>' + icon('sms') + '문자</a>' +
        '<a class="act" href="mailto:' + esc(x.em || '') + '" ' + (x.em ? '' : 'aria-disabled="true"') + '>' + icon('mail') + '이메일</a>' +
        '<a class="act" href="https://www.google.com/maps/search/?api=1&query=' + mapsQ + '" target="_blank" rel="noopener" ' + (x.ad ? '' : 'aria-disabled="true"') + '>' + icon('map') + '구글지도</a>' +
        '<a class="act" href="https://maps.apple.com/?q=' + mapsQ + '" target="_blank" rel="noopener" ' + (x.ad ? '' : 'aria-disabled="true"') + '>' + icon('apple') + '애플지도</a>' +
      '</div>' +
      '<div class="kvsec"><h3>소속</h3><dl class="kv">' + kv1 + '</dl></div>' +
      '<div class="kvsec"><h3>인적사항</h3><dl class="kv">' + kv2 + '</dl></div>' +
      '<div class="kvsec"><h3>연락·주소</h3><dl class="kv">' + kv3 + '</dl></div>' +
      '<div class="kvsec"><h3>행정</h3><dl class="kv">' + kv4 + '</dl></div>' +
      '<div class="kvsec"><h3>가족 ' + (famIds.length + 1) + '명</h3>' + famHTML + '</div>' +
      '<div class="kvsec"><h3>개인 메모</h3><div class="memobox">' +
        '<textarea id="memoText" placeholder="이 교인에 대한 메모를 남겨 두세요. (이 기기에만 저장됩니다)" maxlength="2000">' + esc(memoVal) + '</textarea>' +
        '<div class="memofoot"><span class="saved" id="memoSaved">' + '저장되었습니다' + '</span>' +
        '<span class="hint">자동 저장 · 이 기기 브라우저에만</span></div>' +
      '</div></div>' +
      '<div class="kvsec"><h3>심방 기록</h3><div id="visitSec">' + visitSecHTML(x) + '</div></div>' +
      (x.dp && x.dp.length ? '<div class="kvsec"><h3>기도제목(디모데)</h3>' + praySecHTML(x) + '</div>' : '');

    mFoot.innerHTML =
      '<button class="fbtn print" data-act="vcOpen" data-mid="' + x.i + '">' + icon('print') + '심방교적부</button>' +
      '<button class="fbtn' + (FAV[x.i] ? ' on' : '') + '" data-act="toggleFav" id="footFav">' + icon('star') + (FAV[x.i] ? '즐겨찾기 해제' : '즐겨찾기') + '</button>' +
      '<button class="fbtn del" data-act="delMember">' + icon('trash') + '삭제</button>' +
      '<button class="fbtn primary" data-act="closeSheet">닫기</button>';

    var mt = $('memoText');
    var tmr = null;
    mt.addEventListener('input', function () {
      clearTimeout(tmr);
      tmr = setTimeout(function () {
        var v = mt.value.trim();
        if (v) MEMO[x.i] = v; else delete MEMO[x.i];
        persist();
        var s = $('memoSaved');
        if (s) { s.classList.add('on'); clearTimeout(s._t); s._t = setTimeout(function () { s.classList.remove('on'); }, 1600); }
      }, 450);
    });

    modal.classList.add('on');
    document.body.style.overflow = 'hidden';
    pushModalState();
    var body = document.querySelector('.sheet-body');
    if (body) {
      body.scrollTop = 0;
      if (scrollVisit) setTimeout(function () { scrollToVisitSec(false); }, 60);
    }
  }
  /* 상세 창 안에서 「심방 기록」 칸으로 곧바로 내려간다 (카드의 디모데 심방 칩에서 들어올 때) */
  function scrollToVisitSec(smooth) {
    var body = document.querySelector('.sheet-body');
    var sec = document.getElementById('visitSec');
    if (!body || !sec) return;
    var host = sec.closest('.kvsec') || sec;
    var top = host.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop - 6;
    if (top < 0) top = 0;
    try { body.scrollTo({ top: top, behavior: smooth === false ? 'auto' : 'smooth' }); }
    catch (e) { body.scrollTop = top; }
  }
  var modalPushed = false;
  function pushModalState() {
    if (modalPushed) return;
    try { history.pushState({ hbm: 1 }, ''); modalPushed = true; } catch (e) { }
  }
  function closeMember(skipHistory) {
    if (!modal.classList.contains('on')) return;
    modal.classList.remove('on');
    document.body.style.overflow = '';
    S.modal = null;
    refreshAfterEdit();
    if (modalPushed && !skipHistory) { modalPushed = false; try { history.back(); } catch (e) { } }
    else modalPushed = false;
  }
  function refreshAfterEdit() {
    if (S.view === 'search') { renderList(true); }
    else if (S.view === 'memo') renderMemos();
    else if (S.view === 'visit') renderVisit();
    updateTabBadges();
  }
  function toggleFav(id) {
    var k = Number(id);
    if (FAV[k]) delete FAV[k]; else FAV[k] = 1;
    persist();
    // update cards in place
    var cards = document.querySelectorAll('.card[data-id="' + k + '"]');
    for (var c = 0; c < cards.length; c++) {
      var btn = cards[c].querySelector('.fav');
      var on = !!FAV[k];
      if (btn) { btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', on); }
      cards[c].classList.toggle('has-fav', on);
    }
    var ff = $('footFav');
    if (ff && S.modal === k) {
      ff.classList.toggle('on', !!FAV[k]);
      ff.innerHTML = icon('star') + (FAV[k] ? '즐겨찾기 해제' : '즐겨찾기');
    }
    updateTabBadges();
    toast(FAV[k] ? '즐겨찾기에 담았습니다' : '즐겨찾기에서 뺐습니다');
    if (S.view === 'memo') renderMemos();
  }

  /* ---------- 사진 올리기 · 매칭 ---------- */
  var photoTarget = null;
  var MATCH = null;

  function pickPhoto(id) {
    var f = $('photoFile');
    if (!f) { toast('이 기기에서는 사진을 고를 수 없습니다'); return; }
    photoTarget = Number(id);
    try { f.value = ''; } catch (e) { }
    f.click();
  }
  function shrinkImage(file, cb) {
    var url = null;
    try { url = URL.createObjectURL(file); } catch (e) { cb(null); return; }
    var img = new Image();
    img.onload = function () {
      try {
        var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
        if (!w || !h) throw new Error('empty');
        var side = Math.min(w, h);
        var sx = Math.round((w - side) / 2), sy = Math.round((h - side) / 2);
        var SZ = 240;
        var c = document.createElement('canvas');
        c.width = SZ; c.height = SZ;
        var g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, SZ, SZ);
        g.drawImage(img, sx, sy, side, side, 0, 0, SZ, SZ);
        var data = c.toDataURL('image/jpeg', 0.72);
        try { URL.revokeObjectURL(url); } catch (e2) { }
        if (!data || data.indexOf('data:image/jpeg') !== 0) { cb(null); return; }
        cb(data);
      } catch (e) {
        try { URL.revokeObjectURL(url); } catch (e2) { }
        cb(null);
      }
    };
    img.onerror = function () {
      try { URL.revokeObjectURL(url); } catch (e) { }
      cb(null);
    };
    img.src = url;
  }
  function savePhotoFile(file) {
    var id = photoTarget;
    if (!file || id === null || id === undefined) return;
    var x = ROWS[id];
    if (!x) return;
    if (file.size > 25 * 1024 * 1024) { toast('사진이 너무 큽니다 · 25MB 이하만 가능'); return; }
    toast('사진을 준비하고 있습니다…');
    shrinkImage(file, function (data) {
      if (!data) { toast('이 사진은 열 수 없습니다 · JPG로 다시 시도해 주세요'); return; }
      photoPut(id, data, function (ok) {
        toast(ok ? (x.n + ' 사진을 저장했습니다') : '이번에만 표시됩니다 · 메모 백업으로 보관해 주세요');
        refreshPhotoUI(id);
        if (MATCH) { MATCH.k++; renderMatch(); }
      });
    });
  }
  function askDeletePhoto(id) {
    var x = ROWS[id];
    if (!x) return;
    openDlg('<h3>사진 삭제</h3><p><b>' + esc(x.n) + '</b> 님의 사진을 이 기기에서 지웁니다.</p>' +
      '<div class="dlg-actions"><button class="primary" data-dlg="photodel">삭제</button>' +
      '<button class="ghost" data-dlg="close">취소</button></div>');
  }
  function refreshPhotoUI(id) {
    var x = ROWS[id];
    if (!x) return;
    if (S.modal === id) {
      var pav = mHead.querySelector('.pav');
      if (pav) {
        if (PHOTO[id]) {
          pav.classList.add('has-img');
          pav.innerHTML = '<img src="' + PHOTO[id] + '" alt="' + esc(x.n) + ' 사진"><span class="pcam">' + icon('camera') + '</span>';
        } else {
          pav.classList.remove('has-img');
          pav.innerHTML = '<span class="pini">' + esc(x.n.slice(0, 1)) + '</span><span class="pcam">' + icon('camera') + '</span>';
        }
        pav.setAttribute('aria-label', PHOTO[id] ? '사진 변경' : '사진 올리기');
      }
      var pacts = mHead.querySelector('.pacts');
      if (pacts) {
        pacts.innerHTML = '<button class="plink" data-act="pickPhoto">' + icon('camera') + (PHOTO[id] ? '사진 변경' : '사진 올리기') + '</button>' +
          (PHOTO[id] ? '<button class="plink del" data-act="delPhoto">' + icon('trash') + '사진 삭제</button>' : '') +
          (x._aid ? '<button class="plink" data-act="editMember">정보 수정</button>' : '');
      }
    }
    var cards = document.querySelectorAll('.card[data-id="' + id + '"], .mini-av[data-photo-of="' + id + '"]');
    for (var c = 0; c < cards.length; c++) {
      var el = cards[c];
      if (el.classList.contains('card-av')) {
        if (PHOTO[id]) el.innerHTML = '<img src="' + PHOTO[id] + '" alt="' + esc(x.n) + ' 사진" loading="lazy">';
      }
    }
    var card = document.querySelector('.card[data-id="' + id + '"]');
    if (card) {
      var av = card.querySelector('.card-av');
      if (PHOTO[id]) {
        if (!av) { av = document.createElement('span'); av.className = 'card-av'; card.insertBefore(av, card.firstChild); }
        av.innerHTML = '<img src="' + PHOTO[id] + '" alt="' + esc(x.n) + ' 사진" loading="lazy">';
      } else if (av) {
        av.parentNode.removeChild(av);
      }
    }
    if (S.view === 'memo') renderMemos();
    else if (S.view === 'jd') renderJd();
    else if (S.view === 'stats') { STATS = null; renderStats(); }
    if (S.view === 'search' && S.f.photo) applyFilters();
    updateTabBadges();
  }

  /* ---------- 빠른 사진 매칭 ---------- */
  function openPhotoMatch(ids) {
    var list = ids || LIVE.filter(function (x) { return !PHOTO[x.i]; }).map(function (x) { return x.i; });
    if (!list.length) { toast('모든 교인에게 사진이 등록되어 있습니다'); return; }
    MATCH = { ids: list, k: 0 };
    renderMatch();
  }
  function renderMatch() {
    if (!MATCH) return;
    if (MATCH.k >= MATCH.ids.length) {
      openDlg('<h3>사진 매칭</h3><p>사진이 없는 교인을 모두 살펴보았습니다.<br>사진 등록 <b>' + nf(photoCount()) + '명</b> / 전체 ' + nf(TOTAL) + '명</p>' +
        '<div class="dlg-actions"><button class="primary" data-dlg="close">닫기</button></div>');
      MATCH = null;
      return;
    }
    var x = ROWS[MATCH.ids[MATCH.k]];
    if (!x) { MATCH.k++; renderMatch(); return; }
    var rel = [x.c, x.d, x.g].filter(Boolean).join(' · ') || '공동체 미지정';
    var jd = JD_MAP[x._jd] ? JD_MAP[x._jd].name : '';
    openDlg('<h3>사진 매칭</h3>' +
      '<p class="pm-prog">' + nf(MATCH.k + 1) + ' / ' + nf(MATCH.ids.length) + ' · 사진이 없는 교인</p>' +
      '<div class="pm-box"><div class="pm-av">' + esc(x.n.slice(0, 1)) + '</div>' +
        '<div class="pm-nm">' + esc(x.n) + (x.rs ? '<span class="role-b">' + esc(x.rs) + '</span>' : '') + '</div>' +
        '<div class="pm-sub">' + esc(birthPlain(x)) + (x._age !== '' ? ' · 만 ' + x._age + '세' : '') + '</div>' +
        '<div class="pm-sub">' + esc(rel) + (jd ? ' · ' + esc(jd) : '') + '</div>' +
      '</div>' +
      '<div class="dlg-actions"><button class="primary" data-dlg="pmpick">' + icon('camera') + '사진 올리기</button>' +
      '<button data-dlg="pmskip">건너뛰기</button><button class="ghost" data-dlg="close">닫기</button></div>');
  }

  /* ---------- 📥 제출된 사진 반영 (성도 사진 제출 · Supabase RPC) ----------
     성도는 /directory/photo-submit/ 에서 로그인 없이 이름·전화번호 뒷 4자리·사진을 올립니다.
     대기 목록은 관리자 번호(community_settings.admin_pin)로만 RPC 를 통해 읽습니다.
     관리자 번호는 이 기기의 저장소에 남기지 않고 메모리에만 둡니다. */
  var SUB_SB_URL = 'https://ucjatlhehtxsynvjvrwb.supabase.co';
  var SUB_SB_KEY = 'sb_publishable_Mbq-EqecF3uvYA3XBj8JHw_SpRd4gpD';
  var SUB_RPC = SUB_SB_URL + '/rest/v1/rpc/directory_photo_admin';
  var SUB_PIN = '';       // 관리자 번호 (메모리에만)
  var SUBS = null;        // { list, search, manual, focusSearch }

  async function subAdmin(action, payload) {
    var res = await fetch(SUB_RPC, {
      method: 'POST',
      headers: { 'apikey': SUB_SB_KEY, 'Authorization': 'Bearer ' + SUB_SB_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_pin: SUB_PIN, p_action: action, p_payload: payload || {} })
    });
    var text = '';
    try { text = await res.text(); } catch (e) {}
    var data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e2) {}
    if (!res.ok) {
      var m = (data && (data.message || data.error)) || ('HTTP ' + res.status);
      var err = new Error(String(m));
      err.status = res.status;
      throw err;
    }
    return data || {};
  }
  function subEsc(s) { return esc(s); }
  function subNormName(s) { return String(s || '').replace(/\s+/g, '').toLowerCase(); }
  function subBaseName(s) { return subNormName(s).replace(/[0-9]+[a-z]?$/, ''); }
  function subTimeText(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var diff = (new Date() - d) / 1000;
    if (diff < 60) return '방금';
    if (diff < 3600) return Math.floor(diff / 60) + '분 전';
    if (diff < 86400) return Math.floor(diff / 3600) + '시간 전';
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  /* 성함(띄어쓰기 무시, 명부의 뒤 번호 접미사 무시) + 전화번호 뒷 4자리로 교인을 찾습니다. */
  function subMatch(sub) {
    var qn = subNormName(sub.member_name), qb = subBaseName(qn);
    var byName = LIVE.filter(function (x) {
      var xn = subNormName(x.n), xb = subBaseName(x.n);
      return xn === qn || (qb && (xn === qb || xb === qb));
    });
    if (!byName.length) return { state: 'none', candidates: [] };
    var l4 = digits(sub.phone_last4 || '');
    if (l4.length === 4) {
      var byPhone = byName.filter(function (x) {
        return (x._phones || []).some(function (p) { return p.slice(-4) === l4; });
      });
      if (byPhone.length === 1) return { state: 'auto', row: byPhone[0], candidates: byPhone };
      if (byPhone.length > 1) return { state: 'multi', candidates: byPhone, note: 'same' };
      if (byName.length === 1) return { state: 'mismatch', row: byName[0], candidates: byName };
      return { state: 'multi', candidates: byName, note: 'mismatch' };
    }
    if (byName.length === 1) return { state: 'auto', row: byName[0], candidates: byName };
    return { state: 'multi', candidates: byName, note: 'same' };
  }
  function subCandLine(x) {
    var rel = [x.c, x.d, x.g].filter(Boolean).join(' · ') || '공동체 미지정';
    var jd = (x._jd && x._jd !== 'nb' && JD_MAP[x._jd]) ? JD_MAP[x._jd].name : '';
    var tel = x.p1 || x.p2 || '';
    var birth = birthPlain(x) + (x._age !== '' ? ' · 만 ' + x._age + '세' : '');
    return '<div class="sub-cand-main">' + subEsc(x.n) + (x.rs ? ' <span class="role-b">' + subEsc(x.rs) + '</span>' : '') + '</div>' +
      '<div class="sub-cand-sub">' + subEsc(birth) + '</div>' +
      '<div class="sub-cand-sub">' + subEsc(rel) + (jd ? ' · ' + subEsc(jd) : '') + (tel ? ' · ' + subEsc(tel) : '') + '</div>';
  }
  function subSearchResultsHTML(q, subId) {
    var t = nospace(q), d = digits(q);
    if (!t) return '<div class="sub-note">이름이나 전화번호를 입력해 주세요.</div>';
    var out = [];
    for (var i = 0; i < LIVE.length && out.length < 20; i++) {
      var x = LIVE[i];
      if (x._hay.indexOf(t) > -1 || x._cho.indexOf(t) > -1 || (d.length >= 2 && x._num.indexOf(d) > -1)) out.push(x);
    }
    if (!out.length) return '<div class="sub-note">찾는 교인이 없습니다. 이름의 일부나 전화번호로 다시 찾아 보세요.</div>';
    return out.map(function (x) {
      return '<button class="sub-cand" data-dlg="subChoose" data-sub="' + subEsc(subId) + '" data-row="' + x.i + '">' + subCandLine(x) + '</button>';
    }).join('');
  }
  function showSubPinDlg(err) {
    SUBS = null;
    openDlg('<h3>📥 제출된 사진 반영</h3>' +
      '<p>성도님이 보내 주신 사진을 불러오려면 <b>관리자 번호</b>를 입력해 주세요.<br><span style="font-size:12.5px">교적부를 열 때 쓴 비밀번호와 다를 수 있습니다.</span></p>' +
      '<input id="subPinInput" type="password" inputmode="numeric" maxlength="12" autocomplete="off" placeholder="관리자 번호" aria-label="관리자 번호" style="width:100%;height:52px;border:1.5px solid var(--line);border-radius:11px;padding:0 14px;font-size:19px;font-weight:800;text-align:center;letter-spacing:.16em;outline:none;background:#FAFCFA">' +
      '<p id="subPinMsg" role="alert" style="min-height:20px;margin:8px 0 0;text-align:center;font-size:13.5px;font-weight:700;color:var(--rose)">' + subEsc(err || '') + '</p>' +
      '<div class="dlg-actions"><button class="primary" data-dlg="subPinOk">확인</button><button class="ghost" data-dlg="close">닫기</button></div>');
    var inp = $('subPinInput');
    if (inp) {
      setTimeout(function () { try { inp.focus(); } catch (e) {} }, 60);
      inp.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') { ev.preventDefault(); var b = dlgCard.querySelector('[data-dlg="subPinOk"]'); if (b) b.click(); }
      });
    }
  }
  function renderSubsDlg() {
    if (!SUBS) return;
    var list = SUBS.list || [];
    var h = '<div class="sub-head"><h3>📥 제출된 사진 반영</h3>';
    if (!list.length) {
      h += '<div class="sub-empty">지금은 대기 중인 제출 사진이 없습니다.<br><span>새 사진이 올라오면 [새로고침]을 눌러 주세요.</span></div>' +
        '<div class="dlg-actions"><button class="primary" data-dlg="subReload">새로고침</button><button data-dlg="subLink">제출 링크 복사</button><button class="ghost" data-dlg="close">닫기</button></div></div>';
      openDlg(h, true);
      return;
    }
    h += '<p>성도님이 보내 주신 사진 <b>' + nf(list.length) + '장</b>이 기다리고 있습니다.<br>성함과 전화번호 뒷 4자리로 교적부 교인을 찾아 매칭했습니다.</p></div>';
    var autoN = 0;
    list.forEach(function (sub) {
      if (SUBS.manual && typeof SUBS.manual[sub.id] === 'number') return;
      if (subMatch(sub).state === 'auto') autoN++;
    });
    h += '<div class="sub-topbar"><span>' + (autoN ? '자동으로 찾은 사진 <b>' + nf(autoN) + '장</b>' : '자동으로 찾은 사진이 없습니다 — 직접 선택해 주세요.') + '</span>' +
      '<button class="plink" data-dlg="subReload">새로고침</button>' +
      (autoN ? '<button class="plink" data-dlg="subBulk">자동 매칭 ' + nf(autoN) + '장 일괄 반영</button>' : '') + '</div>';
    h += '<div class="sub-list">';
    list.forEach(function (sub) {
      var m = subMatch(sub);
      var manualIdx = SUBS.manual ? SUBS.manual[sub.id] : null;
      var chosen = null, badge = '';
      if (typeof manualIdx === 'number' && ROWS[manualIdx] && !DEL[manualIdx]) {
        chosen = ROWS[manualIdx]; badge = '<span class="sub-badge manual">직접 선택</span>';
      } else if (m.state === 'auto') {
        chosen = m.row; badge = '<span class="sub-badge ok">자동 매칭</span>';
      } else if (m.state === 'multi') {
        badge = '<span class="sub-badge warn">' + (m.note === 'same' ? '동명이인 ' + nf(m.candidates.length) + '명' : (m.note === 'mismatch' ? '같은 이름 ' + nf(m.candidates.length) + '명 · 번호 불일치' : '같은 이름·번호 ' + nf(m.candidates.length) + '명')) + '</span>';
      } else if (m.state === 'mismatch') {
        badge = '<span class="sub-badge warn">번호 불일치</span>';
      } else {
        badge = '<span class="sub-badge none">명단에서 못 찾음</span>';
      }
      var safePhoto = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(sub.photo_data_url || '') ? sub.photo_data_url : '';
      h += '<div class="sub-item" data-sub-id="' + subEsc(sub.id) + '">' +
        '<div class="sub-photo">' + (safePhoto ? '<img src="' + safePhoto + '" alt="' + subEsc(sub.member_name) + ' 제출 사진">' : '<span>사진</span>') + '</div>' +
        '<div class="sub-info">' +
          '<div class="sub-name">' + subEsc(sub.member_name) + ' <span class="sub-phone">· ' + (sub.phone_last4 ? '끝 ' + subEsc(sub.phone_last4) : '번호 없음') + '</span></div>' +
          '<div class="sub-meta">' + subEsc(subTimeText(sub.created_at)) + ' 제출 · ' + badge + '</div>';
      if (chosen) {
        h += '<div class="sub-match">' + subCandLine(chosen) + (PHOTO[chosen.i] ? '<div class="sub-note warn">이미 사진이 있습니다 — 반영하면 새 사진으로 바뀝니다.</div>' : '') + '</div>' +
          '<div class="sub-btns">' +
            '<button class="plink sub-apply" data-dlg="subApply" data-sub="' + subEsc(sub.id) + '" data-row="' + chosen.i + '">' + icon('check') + '반영하기</button>' +
            '<button class="plink ghost" data-dlg="subPick" data-sub="' + subEsc(sub.id) + '">다른 교인</button>' +
            '<button class="plink del" data-dlg="subDismiss" data-sub="' + subEsc(sub.id) + '">제외</button>' +
          '</div>';
      } else if (m.state === 'multi') {
        h += '<div class="sub-pick-list">';
        m.candidates.slice(0, 8).forEach(function (x) {
          h += '<button class="sub-cand" data-dlg="subChoose" data-sub="' + subEsc(sub.id) + '" data-row="' + x.i + '">' + subCandLine(x) + '</button>';
        });
        if (m.candidates.length > 8) h += '<div class="sub-note">' + nf(m.candidates.length - 8) + '명 더 있습니다. [다른 교인]에서 검색해 주세요.</div>';
        h += '</div><div class="sub-btns">' +
          '<button class="plink ghost" data-dlg="subPick" data-sub="' + subEsc(sub.id) + '">' + icon('search') + '다른 교인 검색</button>' +
          '<button class="plink del" data-dlg="subDismiss" data-sub="' + subEsc(sub.id) + '">제외</button></div>';
      } else if (m.state === 'mismatch') {
        var cand = m.candidates[0];
        h += '<div class="sub-match"><div class="sub-note warn">전화번호 뒷 4자리가 교적부 번호와 다릅니다. 같은 분인지 확인해 주세요.</div>' + subCandLine(cand) + '</div>' +
          '<div class="sub-btns">' +
            '<button class="plink sub-apply" data-dlg="subApply" data-sub="' + subEsc(sub.id) + '" data-row="' + cand.i + '">' + icon('check') + '이 교인에게 반영</button>' +
            '<button class="plink ghost" data-dlg="subPick" data-sub="' + subEsc(sub.id) + '">다른 교인 검색</button>' +
            '<button class="plink del" data-dlg="subDismiss" data-sub="' + subEsc(sub.id) + '">제외</button>' +
          '</div>';
      } else {
        h += '<div class="sub-btns">' +
          '<button class="plink" data-dlg="subPick" data-sub="' + subEsc(sub.id) + '">' + icon('search') + '교인 검색해서 반영</button>' +
          '<button class="plink del" data-dlg="subDismiss" data-sub="' + subEsc(sub.id) + '">제외</button></div>';
      }
      if (SUBS.search && SUBS.search[sub.id] && SUBS.search[sub.id].open) {
        var qv = SUBS.search[sub.id].q || '';
        h += '<div class="sub-search">' +
          '<input type="search" id="subSearchInput" data-sub="' + subEsc(sub.id) + '" placeholder="이름 · 초성 · 전화번호로 교인 찾기" value="' + subEsc(qv) + '" autocomplete="off" autocorrect="off" spellcheck="false">' +
          '<div class="sub-search-res" id="subSearchRes">' + subSearchResultsHTML(qv, sub.id) + '</div>' +
          '</div>';
      }
      h += '</div></div>';
    });
    h += '</div><div class="dlg-actions sub-foot"><button data-dlg="subLink">제출 링크 복사</button><button class="ghost" data-dlg="close">닫기</button></div>';
    openDlg(h, true);
    if (SUBS.focusSearch) {
      SUBS.focusSearch = false;
      var si = $('subSearchInput');
      if (si) setTimeout(function () { try { si.focus(); } catch (e) {} }, 50);
    }
  }
  async function tryOpenSubsWithPin(pin, auto) {
    SUB_PIN = pin || '';
    openDlg('<h3>📥 제출된 사진 반영</h3><p>제출된 사진을 불러오고 있습니다…</p>', true);
    try {
      var r = await subAdmin('list_pending', {});
      SUBS = { list: r.submissions || [], search: {}, manual: {} };
      renderSubsDlg();
    } catch (e) {
      SUB_PIN = '';
      if (e && e.status === 403) showSubPinDlg(auto ? '' : '관리자 번호가 맞지 않습니다.');
      else openDlg('<h3>📥 제출된 사진 반영</h3><p>불러오지 못했습니다 — ' + esc((e && e.message) || '인터넷 연결을 확인해 주세요') + '</p><div class="dlg-actions"><button class="primary" data-dlg="subRetry">다시 시도</button><button class="ghost" data-dlg="close">닫기</button></div>', true);
    }
  }
  function openPhotoSubs() {
    if (SUB_PIN) { tryOpenSubsWithPin(SUB_PIN, false); return; }
    var dirPass = '';
    try { dirPass = String(window.__DIRECTORY_PASS__ || ''); } catch (e) {}
    if (dirPass) { tryOpenSubsWithPin(dirPass, true); return; }
    showSubPinDlg('');
  }
  function refreshSubs() {
    if (!SUB_PIN) { showSubPinDlg(''); return; }
    tryOpenSubsWithPin(SUB_PIN, false);
  }
  function toggleSubSearch(subId) {
    if (!SUBS) return;
    SUBS.search = SUBS.search || {};
    if (SUBS.search[subId]) delete SUBS.search[subId];
    else { SUBS.search[subId] = { open: true, q: '' }; SUBS.focusSearch = true; }
    renderSubsDlg();
  }
  function chooseSubRow(subId, rowIdx) {
    if (!SUBS || !ROWS[rowIdx] || DEL[rowIdx]) return;
    SUBS.manual = SUBS.manual || {};
    SUBS.manual[subId] = rowIdx;
    if (SUBS.search) delete SUBS.search[subId];
    renderSubsDlg();
    toast(ROWS[rowIdx].n + ' 님을 선택했습니다 — [반영하기]를 눌러 주세요');
  }
  function applySubmission(subId, rowIdx, cb) {
    if (!SUBS) { if (cb) cb(false); return; }
    var sub = null;
    (SUBS.list || []).forEach(function (s) { if (s.id === subId) sub = s; });
    var x = ROWS[rowIdx];
    if (!sub || !x || DEL[rowIdx]) { toast('교인을 찾지 못했습니다'); if (cb) cb(false); return; }
    if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(sub.photo_data_url || '')) { toast('사진 형식이 올바르지 않습니다'); if (cb) cb(false); return; }
    photoPut(rowIdx, sub.photo_data_url, function (ok) {
      if (!ok) { toast('이 기기 사진 저장소에 저장하지 못했습니다 — 사진 백업을 확인해 주세요'); if (cb) cb(false); return; }
      refreshPhotoUI(rowIdx);
      subAdmin('mark_applied', { id: sub.id, matched_hid: personKeyOf(x) }).then(function (r) {
        if (r && r.ok) {
          if (SUBS) {
            SUBS.list = (SUBS.list || []).filter(function (s) { return s.id !== sub.id; });
            if (SUBS.manual) delete SUBS.manual[sub.id];
            if (SUBS.search) delete SUBS.search[sub.id];
            renderSubsDlg();
          }
          toast(x.n + ' 님 사진을 반영했습니다');
          if (cb) cb(true);
        } else {
          toast('사진은 저장했지만 제출 상태를 바꾸지 못했습니다 — 새로고침 후 확인해 주세요');
          if (cb) cb(false);
        }
      }).catch(function () {
        toast('사진은 저장했지만 서버 상태 갱신에 실패했습니다 — 잠시 뒤 다시 시도해 주세요');
        if (cb) cb(false);
      });
    });
  }
  function applyAutoSubs() {
    if (!SUBS) return;
    var items = [];
    (SUBS.list || []).forEach(function (sub) {
      if (SUBS.manual && typeof SUBS.manual[sub.id] === 'number') return;
      var m = subMatch(sub);
      if (m.state === 'auto') items.push({ sub: sub, row: m.row });
    });
    if (!items.length) { toast('자동으로 매칭된 사진이 없습니다'); return; }
    if (!window.confirm('자동으로 찾은 ' + items.length + '장의 사진을 교적부에 반영할까요?\n이미 사진이 있는 교인은 새 사진으로 바뀝니다.')) return;
    var i = 0;
    function next() {
      if (i >= items.length) { toast(items.length + '장의 사진을 반영했습니다'); if (SUBS) renderSubsDlg(); return; }
      var it = items[i++];
      applySubmission(it.sub.id, it.row.i, function () { setTimeout(next, 80); });
    }
    next();
  }
  function dismissSub(subId) {
    if (!SUBS) return;
    var sub = null;
    (SUBS.list || []).forEach(function (s) { if (s.id === subId) sub = s; });
    if (!sub) return;
    if (!window.confirm('[' + sub.member_name + '] 님의 제출 사진을 제외할까요?\n교적부에는 반영되지 않습니다.')) return;
    subAdmin('mark_dismissed', { id: subId }).then(function (r) {
      if (r && r.ok) {
        if (SUBS) {
          SUBS.list = (SUBS.list || []).filter(function (s) { return s.id !== subId; });
          if (SUBS.manual) delete SUBS.manual[subId];
          if (SUBS.search) delete SUBS.search[subId];
          renderSubsDlg();
        }
        toast('제출 사진을 제외했습니다');
      } else { toast('이미 처리된 사진입니다 — 새로고침해 주세요'); refreshSubs(); }
    }).catch(function () { toast('제외하지 못했습니다 — 다시 시도해 주세요'); });
  }
  function copySubmitLink() {
    var base = location.pathname.replace(/index\.html$/, '');
    copyText(location.origin + base + 'photo-submit/');
  }

  /* ---------- groups ---------- */
  function buildTree() {
    if (TREE) return TREE;
    TREE = new Map();
    LIVE.forEach(function (x) {
      var c = x.c || '미지정', d = x.d || '미지정', g = x.g || '미지정';
      if (!TREE.has(c)) TREE.set(c, { n: c, total: 0, d: new Map() });
      var C = TREE.get(c); C.total++;
      if (!C.d.has(d)) C.d.set(d, { n: d, total: 0, g: new Map() });
      var D = C.d.get(d); D.total++;
      if (!D.g.has(g)) D.g.set(g, { n: g, list: [] });
      D.g.get(g).list.push(x.i);
    });
    return TREE;
  }
  function commOrder(list) {
    var known = COMM_ORDER.filter(function (c) { return list.indexOf(c) > -1; });
    var rest = list.filter(function (c) { return known.indexOf(c) < 0 && c !== '미지정'; }).sort();
    if (list.indexOf('미지정') > -1) rest.push('미지정');
    return known.concat(rest);
  }
  function renderGroups() {
    /* 📷 사진으로 보기 — 주일 출석 명단 사진 지면은 photolist.js 가 그립니다 */
    if (PHOTO_VIEW) {
      var gHost = $('v-groups');
      gHost.innerHTML = pvTabsHTML() + '<div id="pvRoot"></div>';
      var gRoot = document.getElementById('pvRoot');
      if (window.HarvesterPhotoList && gRoot) window.HarvesterPhotoList.render(gRoot);
      else if (gRoot) gRoot.innerHTML = '<p class="vc-empty">사진 목록 도구를 불러오지 못했습니다 — 화면을 새로 고쳐 주세요.</p>';
      return;
    }
    var tree = buildTree();
    var names = commOrder(Array.from(tree.keys()));
    var h = '<div class="sec-head"><h2>공동체 · 교구 · 순</h2><p>' + names.length + '개 공동체 · ' + nf(TOTAL) + '명</p></div><div class="stack">';
    names.forEach(function (cn) {
      var C = tree.get(cn);
      var open = !!S.openC[cn];
      var dnames = Array.from(C.d.keys()).sort(function (a, b) { return (+a.replace(/[^0-9]/g, '') || 99) - (+b.replace(/[^0-9]/g, '') || 99); });
      h += '<div class="gcard' + (open ? ' open' : '') + '">' +
        '<button class="ghead" data-gc="' + esc(cn) + '">' +
          '<span class="gname">' + esc(cn) + '</span>' +
          '<span class="gmeta">' + nf(C.total) + '명 · ' + dnames.length + '개 교구</span>' +
          '<span class="chev">' + icon('chev') + '</span>' +
        '</button>';
      if (open) {
        h += '<div class="gbody">';
        h += '<div class="gacts"><button class="grp-more" data-go="' + esc(cn) + '||">' + esc(cn) + ' 표로 보기 →</button></div>';
        dnames.forEach(function (dn) {
          var D = C.d.get(dn);
          var dOpen = !!S.openD[cn + '|' + dn];
          h += '<div class="dcard' + (dOpen ? ' open' : '') + '">' +
            '<button class="dhead" data-gd="' + esc(cn) + '|' + esc(dn) + '">' +
              '<span class="dname">' + esc(dn) + '</span>' +
              '<span class="dmeta">' + nf(D.total) + '명 · ' + D.g.size + '순</span>' +
              '<span class="chev">' + icon('chev') + '</span>' +
            '</button>';
          if (dOpen) {
            h += '<div class="dbody">';
            h += '<div class="dacts"><button class="grp-more" data-go="' + esc(cn) + '|' + esc(dn) + '|">' + esc(dn) + ' 표로 보기 →</button></div>';
            Array.from(D.g.keys()).sort(function (a, b) { return (+a.replace(/[^0-9]/g, '') || 99) - (+b.replace(/[^0-9]/g, '') || 99); }).forEach(function (gn) {
              var G = D.g.get(gn);
              var leader = '';
              G.list.forEach(function (id) { if (ROWS[id].ld) leader = ROWS[id].ld; });
              h += '<div class="grp"><div class="grp-top">' +
                '<span class="grp-name">' + esc(gn) + '</span>' +
                '<span class="grp-lead">순장 ' + (leader ? esc(leader) : '미지정') + '</span>' +
                '<span class="grp-n">' + nf(G.list.length) + '명</span></div>' +
                '<div class="members">' + G.list.slice().sort(function (a, b) { return ROWS[a].n.localeCompare(ROWS[b].n, 'ko'); }).map(function (id) {
                  var x = ROWS[id];
                  return '<button class="mbtn" data-m="' + id + '">' + esc(x.n) + '</button>';
                }).join('') + '</div>' +
                '<button class="grp-more" data-go="' + esc(cn) + '|' + esc(dn) + '|' + esc(gn) + '">이 순 명단 표로 보기 →</button>' +
              '</div>';
            });
            h += '</div>';
          }
          h += '</div>';
        });
        h += '</div>';
      }
      h += '</div>';
    });
    h += '</div>';
    $('v-groups').innerHTML = pvTabsHTML() + h;
  }
  /* 공동체 화면의 두 가지 — 목록(공동체·교구·순) / 📷 사진으로 보기(주일 출석 명단 사진) */
  function pvTabsHTML() {
    return '<div class="vcsub" role="tablist" aria-label="공동체 화면 고르기">' +
      '<button type="button" role="tab" aria-selected="' + (!PHOTO_VIEW) + '" class="vcs' + (PHOTO_VIEW ? '' : ' on') + '" data-act="pvTab" data-k="list">공동체·교구·순</button>' +
      '<button type="button" role="tab" aria-selected="' + (PHOTO_VIEW) + '" class="vcs' + (PHOTO_VIEW ? ' on' : '') + '" data-act="pvTab" data-k="photo">📷 사진으로 보기</button>' +
      '</div>';
  }

  /* ---------- 전도회 · 청년부 ---------- */
  function jdLists() {
    var out = {};
    JD_LIST.forEach(function (d) { out[d.k] = []; });
    LIVE.forEach(function (x) { if (out[x._jd]) out[x._jd].push(x.i); else out.nb.push(x.i); });
    return out;
  }
  /* 연도 이동 막대 — ◀ 이전 연도 / 연도 선택 / 다음 연도 ▶ */
  function jdYearBarHTML() {
    var opts = '';
    for (var y = JD_YEAR_MIN; y <= JD_YEAR_MAX; y++) {
      var lab = y + '년';
      if (y === 2026) lab += ' (지난해)';
      else if (y === 2027) lab += ' (현재)';
      opts += '<option value="' + y + '"' + (y === JD_YEAR ? ' selected' : '') + '>' + lab + '</option>';
    }
    var h = '<div class="jdyear" role="group" aria-label="전도회 기준 연도">' +
      '<button type="button" class="jybtn" data-jdyear="-1"' + (JD_YEAR <= JD_YEAR_MIN ? ' disabled' : '') + ' aria-label="이전 연도">◀ 이전 연도</button>' +
      '<label class="jysel"><span>기준 연도</span><select id="jdYear" aria-label="전도회 기준 연도 선택">' + opts + '</select></label>' +
      '<button type="button" class="jybtn" data-jdyear="1"' + (JD_YEAR >= JD_YEAR_MAX ? ' disabled' : '') + ' aria-label="다음 연도">다음 연도 ▶</button>' +
    '</div>';
    if (!JD_PASTORS[JD_YEAR] || !JD_OFFICERS[JD_YEAR]) {
      var py = jdNearestYear(JD_PASTORS, JD_YEAR), oy = jdNearestYear(JD_OFFICERS, JD_YEAR);
      var src = py && oy && py !== oy ? (py + '·' + oy + '년') : ((py || oy) + '년');
      h += '<p class="jdnote">' + JD_YEAR + '년 담당교역자·회장단 자료가 아직 없어 <b>' + src + ' 명단</b>을 그대로 보여 줍니다.</p>';
    } else if (!Object.keys(JD_OFFICERS[JD_YEAR]).length) {
      h += '<p class="jdnote">' + JD_YEAR + '년 회장·부회장 이름이 아직 등록되지 않아 표시하지 않았습니다.</p>';
    }
    return h;
  }
  function renderJd() {
    var lists = jdLists();
    var h = '<div class="sec-head"><h2>전도회 · 청년부</h2><p>' + JD_YEAR + '년 전도회 연령 기준 · 총 ' + nf(TOTAL) + '명</p></div>';
    h += jdYearBarHTML();
    h += '<div class="jdgrid">';
    JD_LIST.forEach(function (d) {
      var ids = lists[d.k] || [];
      var open = !!S.openJ[d.k];
      h += '<div class="jdcard' + (open ? ' open' : '') + '">' +
        '<button class="jdhead" data-jd="' + esc(d.k) + '" aria-expanded="' + open + '">' +
          '<span class="jdrow1"><span class="jdname">' + esc(d.name) + '</span>' +
            '<span class="jdn">' + nf(ids.length) + '명</span></span>' +
          '<span class="jdmeta">' + esc(d.band) + (d.years ? ' · ' + esc(d.years) : '') + '</span>' +
          (d.chair ? '<span class="jdmeta lead">회장 ' + esc(d.chair) + (d.vice ? ' · 부회장 ' + esc(d.vice) : '') + '</span>' : '') +
          (d.pastor ? '<span class="jdmeta lead">담당 ' + esc(d.pastor) + '</span>' : '') +
          (d.sponsor ? '<span class="jdmeta sponsor">후원 ' + esc(d.sponsor) + '</span>' : '') +
          (d.memo ? '<span class="jdmeta memo">' + esc(d.memo) + '</span>' : '') +
          '<span class="chev">' + icon('chev') + '</span>' +
        '</button>';
      if (open) {
        var sorted = ids.slice().sort(function (a, b) { return ROWS[a].n.localeCompare(ROWS[b].n, 'ko'); });
        h += '<div class="jdbody">' +
          (sorted.length
            ? '<div class="members">' + sorted.map(function (id) {
                var x = ROWS[id];
                return '<button class="mbtn" data-m="' + id + '">' + esc(x.n) +
                  (x.b || x.by ? '<small>' + (x.b ? x.b.slice(0, 4) : x.by) + '</small>' : '') + '</button>';
              }).join('') + '</div>'
            : '<p class="jdempty">해당하는 교인이 없습니다.</p>') +
          '<div class="jdacts"><button class="grp-more" data-jdgo="' + esc(d.k) + '">검색에서 보기 →</button>' +
          '<button class="grp-more" data-jdprint="' + esc(d.k) + '">이 명단 인쇄 →</button></div>' +
        '</div>';
      }
      h += '</div>';
    });
    h += '</div>';
    $('v-jd').innerHTML = h;
  }
  /* 기준 연도 바꾸기 — 분류·검색 필터·모달·인쇄가 모두 이 연도를 따릅니다. */
  function setJdYear(y) {
    y = Math.max(JD_YEAR_MIN, Math.min(JD_YEAR_MAX, Math.round(Number(y) || JD_BASE_YEAR)));
    JD_YEAR = y;
    buildJdList(y);
    ROWS.forEach(function (x) { x._jd = jdOf(x, y); });
    if (S.f.jd && !JD_MAP[S.f.jd]) S.f.jd = '';
    buildFilterOptions();
    applyFilters();
    if (S.view === 'jd') renderJd();
    STATS = null;
  }
  window.HarvesterDirectory.setJdYear = setJdYear;

  /* ---------- birthdays ---------- */
  function renderBirth() {
    var by = {}; var counts = new Array(13).fill(0);
    LIVE.forEach(function (x) {
      if (!x.b) return;
      var m = +x.b.slice(5, 7);
      counts[m]++;
      (by[m] = by[m] || []).push(x);
    });
    Object.keys(by).forEach(function (m) {
      by[m].sort(function (a, b) {
        var ad = +a.b.slice(8, 10), bd = +b.b.slice(8, 10);
        if (ad !== bd) return ad - bd;
        return a.n.localeCompare(b.n, 'ko');
      });
    });
    var h = '<div class="sec-head"><h2>생일</h2><p>생년월일이 등록된 교인 기준 · 월별</p></div>';
    h += '<div class="months">';
    for (var m = 1; m <= 12; m++) {
      h += '<button class="mbtn-m" data-month="' + m + '" aria-pressed="' + (S.month === m) + '">' +
        m + '월<small>' + nf(counts[m] || 0) + '명</small></button>';
    }
    h += '</div>';
    h += icsPanelHTML();
    var list = by[S.month] || [];
    var todayList = list.filter(function (x) { return +x.b.slice(8, 10) === TODAY.getDate(); });
    var isCur = S.month === TODAY.getMonth() + 1;
    h += '<div class="sec-head" style="margin-top:4px"><h2 style="font-size:18px">' + S.month + '월 생일</h2><p>' + nf(list.length) + '명' +
      (isCur && todayList.length ? ' · 오늘 ' + nf(todayList.length) + '명' : '') + '</p></div>';
    if (!list.length) {
      h += emptyHTML(S.month + '월 생일자가 없습니다', '다른 달을 눌러 확인해 보세요.');
    } else {
      h += '<div class="stack">'
        + list.map(function (x) { return bdayHTML(x, false); }).join('')
        + '</div>';
    }
    $('v-birth').innerHTML = h;
    icsCountText();
  }
  /* ---------- 생일 캘린더 (.ics) 내보내기 ----------
     복호화된 교인 데이터의 생일만큼 매년 반복되는 종일 일정을 만든다.
     알림은 하루 전 오전 8시(종일 일정 시작 16시간 전).
     음력 생일은 양력 변환 없이 날짜를 그대로 넣으면 해마다 틀리므로
     기본은 빼고, 사용자가 직접 골랐을 때만 넣는다. */
  var ICS_MONTH = 'all';
  var ICS_LUNAR = false;

  function icsPad(n) { return (n < 10 ? '0' : '') + n; }
  function icsEsc(s) {
    return String(s == null ? '' : s)
      .replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,')
      .replace(/\r\n|\r|\n/g, '\\n');
  }
  function icsFold(line) {
    var out = [], cur = '', len = 0, limit = 73;
    for (var i = 0; i < line.length; i++) {
      var ch = line.charAt(i);
      var b = 1;
      var c = ch.charCodeAt(0);
      if (c >= 128) b = (c >= 0xD800 && c <= 0xDBFF) ? 4 : 3;
      if (len + b > limit) { out.push(cur); cur = ' ' + ch; len = 1 + b; }
      else { cur += ch; len += b; }
    }
    out.push(cur);
    return out.join('\r\n');
  }
  function icsUtcNow() {
    var d = new Date();
    return d.getUTCFullYear() + icsPad(d.getUTCMonth() + 1) + icsPad(d.getUTCDate()) + 'T' +
      icsPad(d.getUTCHours()) + icsPad(d.getUTCMinutes()) + icsPad(d.getUTCSeconds()) + 'Z';
  }
  function icsBirthList(month, includeLunar) {
    return LIVE.filter(function (x) {
      if (!x.b || !/^\d{4}-\d{2}-\d{2}$/.test(x.b)) return false;
      var m = +x.b.slice(5, 7), d = +x.b.slice(8, 10);
      if (!m || !d) return false;
      if (month !== 'all' && m !== +month) return false;
      if (!includeLunar && x.l === '음') return false;
      return true;
    }).sort(function (a, b) {
      return a.b.slice(5).localeCompare(b.b.slice(5)) || a.n.localeCompare(b.n, 'ko');
    });
  }
  function buildBirthIcs(month, includeLunar) {
    var list = icsBirthList(month, includeLunar);
    var stamp = icsUtcNow();
    var calName = '세리토스장로교회 생일' + (month === 'all' ? '' : ' · ' + month + '월');
    var L = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Harvester Directory//CPC Birthday//KO',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'X-WR-CALNAME:' + icsEsc(calName),
      'X-WR-TIMEZONE:America/Los_Angeles'
    ];
    list.forEach(function (x) {
      var y = +x.b.slice(0, 4), m = +x.b.slice(5, 7), d = +x.b.slice(8, 10);
      var start = String(y) + icsPad(m) + icsPad(d);
      var nx = new Date(Date.UTC(y, m - 1, d + 1));
      var end = nx.getUTCFullYear() + icsPad(nx.getUTCMonth() + 1) + icsPad(nx.getUTCDate());
      var desc = [];
      var jd = JD_MAP[x._jd];
      if (jd && x._jd !== 'nb') desc.push('전도회: ' + jd.name);
      if (x.c) desc.push('공동체: ' + x.c + (x.d ? ' · ' + x.d : '') + (x.g ? ' · ' + x.g : ''));
      if (x.l === '음') desc.push('음력 생일입니다 — 날짜를 그대로 넣었으니 해마다 양력 날짜를 확인해 주세요.');
      desc.push('세리토스장로교회 교적부에서 만든 생일 일정입니다.');
      L.push('BEGIN:VEVENT');
      L.push('UID:birth-' + x.i + '-' + x.b.replace(/-/g, '') + '@harvester-cpc');
      L.push('DTSTAMP:' + stamp);
      L.push('DTSTART;VALUE=DATE:' + start);
      L.push('DTEND;VALUE=DATE:' + end);
      L.push('RRULE:FREQ=YEARLY');
      L.push('SUMMARY:' + icsEsc('🎂 ' + x.n + ' 생일'));
      L.push('DESCRIPTION:' + icsEsc(desc.join(' / ')));
      L.push('TRANSP:TRANSPARENT');
      L.push('BEGIN:VALARM');
      L.push('ACTION:DISPLAY');
      L.push('DESCRIPTION:' + icsEsc('내일은 ' + x.n + ' 생일입니다'));
      L.push('TRIGGER:-PT16H');
      L.push('END:VALARM');
      L.push('END:VEVENT');
    });
    L.push('END:VCALENDAR');
    return { text: L.map(icsFold).join('\r\n') + '\r\n', count: list.length };
  }
  function icsPanelHTML() {
    var opts = '<option value="all"' + (ICS_MONTH === 'all' ? ' selected' : '') + '>전체 (모든 달)</option>';
    for (var m = 1; m <= 12; m++) {
      opts += '<option value="' + m + '"' + (String(ICS_MONTH) === String(m) ? ' selected' : '') + '>' + m + '월만</option>';
    }
    return '<div class="ics-panel">' +
      '<div class="ics-h"><b>생일 캘린더로 내보내기 (.ics)</b><span id="icsCount"></span></div>' +
      '<p class="ics-note">교적부의 생년월일로 <b>매년 반복되는 종일 일정</b>을 만들어 아이폰·구글 캘린더에 한 번에 넣습니다. 알림은 <b>하루 전 오전 8시</b>입니다. 파일에는 이름·전도회·공동체만 담고 연락처는 담지 않습니다.</p>' +
      '<div class="ics-ctrls">' +
        '<label class="sel" style="max-width:170px"><span>기간</span><select id="icsMonth">' + opts + '</select></label>' +
        '<label class="ics-check"><input type="checkbox" id="icsLunar"' + (ICS_LUNAR ? ' checked' : '') + '> 음력 생일도 포함</label>' +
        '<button class="plink" data-act="ics">' + icon('cake') + '.ics 파일 내려받기</button>' +
      '</div></div>';
  }
  function icsCountText() {
    var el = document.getElementById('icsCount');
    if (!el) return;
    var inc = icsBirthList(ICS_MONTH, ICS_LUNAR).length;
    var lunarAll = LIVE.filter(function (x) { return x.b && x.l === '음'; }).length;
    el.innerHTML = '대상 <b>' + nf(inc) + '</b>명' + (!ICS_LUNAR && lunarAll ? ' · 음력 ' + nf(lunarAll) + '명은 빠집니다' : '');
  }
  function exportBirthIcs() {
    var r = buildBirthIcs(ICS_MONTH, ICS_LUNAR);
    if (!r.count) { toast('내보낼 생일이 없습니다'); return; }
    var label = ICS_MONTH === 'all' ? '전체' : ICS_MONTH + '월';
    var name = '교회생일_' + label + '_' + ymd(new Date()) + '.ics';
    if (downloadFile(name, r.text, 'text/calendar;charset=utf-8')) {
      toast('생일 ' + nf(r.count) + '명을 .ics로 저장했습니다 — 캘린더 앱에서 열어 가져오세요');
      openDlg('<h3>생일 캘린더 파일을 만들었습니다</h3>' +
        '<p><b>' + nf(r.count) + '명</b>의 생일을 매년 반복되는 종일 일정으로 담았습니다 (하루 전 오전 8시 알림).<br>' +
        '<b>' + esc(name) + '</b> 파일이 내려받아졌습니다.</p>' +
        '<p class="ics-help"><b>아이폰</b> · 파일 앱에서 이 파일을 눌러 ‘캘린더에 추가’를 고릅니다.<br>' +
        '<b>구글 캘린더</b> · 설정 → 가져오기/내보내기 → 파일 선택 → ‘캘린더’를 새로 하나 만든 뒤 가져오면 다른 일정과 섞이지 않습니다.</p>' +
        '<div class="dlg-actions"><button class="ghost" data-dlg="close">닫기</button></div>');
    } else {
      toast('저장할 수 없습니다 · 브라우저 다운로드를 확인해 주세요');
    }
  }

  function bdayHTML(x, isToday) {
    var day = +x.b.slice(8, 10);
    var isT = isToday || (S.month === TODAY.getMonth() + 1 && day === TODAY.getDate());
    var rel = [];
    if (x.c) rel.push(x.c); if (x.d) rel.push(x.d); if (x.g) rel.push(x.g);
    return '<div class="bday-row' + (isT ? ' today' : '') + '" data-m="' + x.i + '">' +
      '<div class="bday-date"><b>' + day + '</b><span>일</span></div>' +
      '<div class="bday-main">' +
        '<div class="bn">' + esc(x.n) +
          (x.rs ? '<span class="role-b">' + esc(x.rs) + '</span>' : '') +
          (isT ? '<span class="today-tag">오늘</span>' : '') +
        '</div>' +
        '<div class="bm">' +
          '<span>' + x.b.replace(/-/g, '.') + '</span>' +
          '<span class="sex-b">' + esc(x.l || '양') + '력</span>' +
          (x._age !== '' ? '<span>만 ' + x._age + '세</span>' : '') +
          (rel.length ? '<span class="brel">' + esc(rel.join(' · ')) + '</span>' : '') +
        '</div>' +
      '</div>' +
    '</div>';
  }

  /* ---------- memos / favorites ---------- */
  function renderMemos() {
    var favIds = Object.keys(FAV).filter(function (k) { return FAV[k]; }).map(Number)
      .filter(function (k) { return ROWS[k] && !DEL[k]; })
      .sort(function (a, b) { return ROWS[a].n.localeCompare(ROWS[b].n, 'ko'); });
    var memIds = Object.keys(MEMO).filter(function (k) { return (MEMO[k] || '').trim(); }).map(Number)
      .filter(function (k) { return ROWS[k] && !DEL[k]; })
      .sort(function (a, b) { return ROWS[a].n.localeCompare(ROWS[b].n, 'ko'); });
    var h = '<div class="sec-head"><h2>즐겨찾기 · 메모</h2><p>이 기기에만 저장됩니다</p></div>';
    h += '<div class="stack">';
    var phc = photoCount(), noPh = TOTAL - phc;
    var pct = TOTAL ? Math.round(phc / TOTAL * 1000) / 10 : 0;
    h += '<div class="card-panel"><div class="sec-head" style="margin:0 0 8px"><h2 style="font-size:17px">사진 매칭 현황</h2><p>등록 ' + nf(phc) + '명 · 미등록 ' + nf(noPh) + '명</p></div>' +
      '<div class="pm-meter"><span style="width:' + pct + '%"></span></div>' +
      '<div class="pm-meta">전체 ' + nf(TOTAL) + '명 중 ' + pct + '% 등록 · 사진은 이 기기 브라우저에만 저장됩니다</div>' +
      '<div class="pm-btns">' +
        '<button class="plink" data-act="photoSubs">📥 제출된 사진 반영</button>' +
        '<button class="plink" data-act="photoMatch">' + icon('camera') + '한 분씩 사진 매칭</button>' +
        '<button class="plink ghost" data-photofilter="n">사진 없는 교인 보기</button>' +
        (phc ? '<button class="plink ghost" data-photofilter="y">사진 등록된 교인 보기</button>' : '') +
      '</div></div>';
    h += '<div class="card-panel"><div class="sec-head" style="margin:0 0 10px"><h2 style="font-size:17px">즐겨찾기</h2><p>' + nf(favIds.length) + '명</p></div>';
    if (!favIds.length) {
      h += '<p style="font-size:14px;color:#8A968F;font-weight:600;line-height:1.6">교인 카드 오른쪽의 별표(★)를 누르면 여기에 모입니다.</p>';
    } else {
      h += '<div class="stack">' + favIds.map(function (id) { return miniRow(ROWS[id], ''); }).join('') + '</div>';
    }
    h += '</div>';
    h += '<div class="card-panel"><div class="sec-head" style="margin:0 0 10px"><h2 style="font-size:17px">메모</h2><p>' + nf(memIds.length) + '건</p></div>';
    if (!memIds.length) {
      h += '<p style="font-size:14px;color:#8A968F;font-weight:600;line-height:1.6">교인 상세 화면에서 메모를 남기면 여기에 모입니다.</p>';
    } else {
      h += '<div class="stack">' + memIds.map(function (id) { return miniRow(ROWS[id], MEMO[id]); }).join('') + '</div>';
    }
    h += '</div></div>';
    $('v-memo').innerHTML = h;
  }
  function miniRow(x, memo) {
    var tel = x.p1 || x.p2 || '';
    return '<div class="memo-card" data-m="' + x.i + '">' +
      '<div class="mc-top">' + (PHOTO[x.i] ? '<span class="mc-av"><img src="' + PHOTO[x.i] + '" alt="' + esc(x.n) + ' 사진" loading="lazy"></span>' : '') +
        '<span class="nm" style="font-size:16.5px">' + esc(x.n) + '</span>' +
        (x.rs ? '<span class="role-b">' + esc(x.rs) + '</span>' : '') +
        (x._age !== '' ? '<span class="age-t">만 ' + x._age + '세</span>' : '') +
        (FAV[x.i] ? '<span class="chip memo" style="background:#FBF0D8;color:#8A5A15">★ 즐겨찾기</span>' : '') +
      '</div>' +
      (memo ? '<div class="mc-body">' + esc(memo) + '</div>' : '') +
      '<div class="mc-meta">' + (x.c ? esc(x.c) : '공동체 미지정') +
        (x.d ? ' · ' + esc(x.d) : '') + (x.g ? ' · ' + esc(x.g) : '') +
        (tel ? ' · ' + esc(tel) : '') + '</div>' +
    '</div>';
  }

  /* ---------- stats ---------- */
  function computeStats() {
    if (STATS) return STATS;
    var s = {
      total: TOTAL, male: 0, female: 0, unknownSex: 0,
      phone: 0, email: 0, addr: 0, noBirth: 0,
      famGroups: 0, famPeople: 0, assigned: 0,
      comm: {}, dist: {}, role: {}, age: {}, month: new Array(13).fill(0), lunar: 0
    };
    var famCount = {};
    LIVE.forEach(function (x) {
      if (x.s === '남') s.male++; else if (x.s === '여') s.female++; else s.unknownSex++;
      if (x.p1 || x.p2) s.phone++;
      if (x.em) s.email++;
      if (x.ad) s.addr++;
      if (!x.b) s.noBirth++;
      if (x.c) s.assigned++;
      if (x.l === '음') s.lunar++;
      s.comm[x.c || '미지정'] = (s.comm[x.c || '미지정'] || 0) + 1;
      s.dist[x.d || '미지정'] = (s.dist[x.d || '미지정'] || 0) + 1;
      var rk = x.rc || '직분 없음';
      s.role[rk] = (s.role[rk] || 0) + 1;
      var band = x._age === '' ? '미상' : (Math.floor(x._age / 10) * 10) + '대';
      s.age[band] = (s.age[band] || 0) + 1;
      if (x.b) s.month[+x.b.slice(5, 7)]++;
      if (x.mn) famCount[x.mn] = (famCount[x.mn] || 0) + 1;
    });
    Object.keys(famCount).forEach(function (k) { if (famCount[k] > 1) { s.famGroups++; s.famPeople += famCount[k]; } });
    STATS = s;
    return s;
  }
  function bars(obj, order, total, alt) {
    var keys = order || Object.keys(obj).sort(function (a, b) { return obj[b] - obj[a]; });
    var max = 1;
    keys.forEach(function (k) { if ((obj[k] || 0) > max) max = obj[k]; });
    return '<div class="bars">' + keys.map(function (k) {
      var v = obj[k] || 0;
      var pct = Math.round(v / max * 100);
      var share = total ? Math.round(v / total * 1000) / 10 : 0;
      return '<div class="bar-row"><span class="bl">' + esc(k) + '</span>' +
        '<span class="bar-track"><span class="bar-fill' + (alt ? ' alt' : '') + '" style="width:' + pct + '%"></span></span>' +
        '<span class="bv">' + nf(v) + '<small>' + share + '%</small></span></div>';
    }).join('') + '</div>';
  }
  function renderStats() {
    var s = computeStats();
    var h = '<div class="sec-head"><h2>통계</h2><p>교인명부 ' + nf(s.total) + '명 기준</p></div>';
    h += '<div class="stat-grid">' +
      stat('총 교인', nf(s.total) + '<span class="u">명</span>', '남 ' + nf(s.male) + ' · 여 ' + nf(s.female)) +
      stat('연락처 보유', nf(s.phone) + '<span class="u">명</span>', Math.round(s.phone / s.total * 100) + '%') +
      stat('이메일 보유', nf(s.email) + '<span class="u">명</span>', (s.email / s.total * 100).toFixed(1) + '%') +
      stat('공동체 배정', nf(s.assigned) + '<span class="u">명</span>', Math.round(s.assigned / s.total * 100) + '%') +
      stat('가족 그룹', nf(s.famGroups) + '<span class="u">가정</span>', nf(s.famPeople) + '명') +
      stat('생년월일 미상', nf(s.noBirth) + '<span class="u">명</span>', Math.round(s.noBirth / s.total * 100) + '%') +
      stat('사진 등록', nf(photoCount()) + '<span class="u">명</span>', Math.round(photoCount() / s.total * 100) + '%') +
      '</div>';
    h += '<div class="card-panel" style="margin-top:12px"><div class="sec-head" style="margin:0 0 12px"><h2 style="font-size:17px">공동체별</h2><p>' + nf(s.total) + '명</p></div>' +
      bars(s.comm, commOrder(Object.keys(s.comm)), s.total) + '</div>';
    h += '<div class="card-panel" style="margin-top:12px"><div class="sec-head" style="margin:0 0 12px"><h2 style="font-size:17px">교구별</h2></div>' +
      bars(s.dist, ['1교구', '2교구', '3교구', '대기', '미지정'].filter(function (k) { return s.dist[k]; }), s.total, true) + '</div>';
    var ageOrder = ['0대', '10대', '20대', '30대', '40대', '50대', '60대', '70대', '80대', '90대', '100대', '미상'].filter(function (k) { return s.age[k]; });
    h += '<div class="card-panel" style="margin-top:12px"><div class="sec-head" style="margin:0 0 12px"><h2 style="font-size:17px">연령대별</h2><p>만 나이 기준</p></div>' +
      bars(s.age, ageOrder, s.total, true) + '</div>';
    h += '<div class="card-panel" style="margin-top:12px"><div class="sec-head" style="margin:0 0 12px"><h2 style="font-size:17px">월별 생일</h2><p>음력 ' + s.lunar + '명 포함</p></div>' +
      bars(s.month.reduce(function (o, v, i) { if (i) o[i + '월'] = v; return o; }, {}),
        Array.from({ length: 12 }, function (_, i) { return (i + 1) + '월'; }), s.total) + '</div>';
    var roleOrder = ['장로', '안수집사', '집사', '권사', '목사', '전도사', '사모', '선교사', '직분 없음'].filter(function (k) { return s.role[k]; });
    h += '<div class="card-panel" style="margin-top:12px"><div class="sec-head" style="margin:0 0 12px"><h2 style="font-size:17px">직분별</h2><p>서리·협동·은퇴 포함</p></div>' +
      bars(s.role, roleOrder, s.total, true) + '</div>';
    var genderTotal = s.male + s.female + s.unknownSex;
    h += '<div class="card-panel" style="margin-top:12px"><div class="sec-head" style="margin:0 0 12px"><h2 style="font-size:17px">성별</h2></div>' +
      '<div class="stat-grid">' + stat('남', nf(s.male), Math.round(s.male / genderTotal * 100) + '%') +
      stat('여', nf(s.female), Math.round(s.female / genderTotal * 100) + '%') +
      (s.unknownSex ? stat('미상', nf(s.unknownSex), '명') : '') + '</div></div>';
    h += '<div class="footnote">교인명부(2026-11-28)를 이 파일에 그대로 담았습니다. 즐겨찾기·메모는 이 기기의 브라우저에만 저장되며, 다른 기기로 옮기려면 상단 [메모 백업]으로 JSON을 저장한 뒤 [복원]하세요.</div>';
    $('v-stats').innerHTML = h;
  }
  function stat(label, value, sub) {
    return '<div class="stat"><div class="sv">' + value + '</div><div class="sl">' + esc(label) + '</div>' + (sub ? '<div class="ss">' + sub + '</div>' : '') + '</div>';
  }

  /* ---------- tabs ---------- */
  var TABS = [
    { id: 'search', label: '교인 검색', short: '검색', icon: 'search' },
    { id: 'jd', label: '전도회/청년부', short: '전도회', icon: 'layers' },
    { id: 'jdform', label: '전도회 양식', short: '양식', icon: 'doc' },
    { id: 'groups', label: '공동체/순', short: '공동체', icon: 'users' },
    { id: 'birth', label: '이번 달 생일', short: '생일', icon: 'cake' },
    { id: 'visit', label: '심방 관리', short: '심방', icon: 'map' },
    { id: 'memo', label: '즐겨찾기/메모', short: '메모', icon: 'bookmark' },
    { id: 'stats', label: '통계', short: '통계', icon: 'chart' }
  ];
  function setView(v) {
    S.view = v;
    document.querySelectorAll('.tab').forEach(function (b) {
      b.setAttribute('aria-selected', String(b.dataset.tab === v));
    });
    document.querySelectorAll('.view').forEach(function (s) { s.classList.toggle('on', s.id === 'v-' + v); });
    if (v === 'groups') renderGroups();
    else if (v === 'jd') renderJd();
    else if (v === 'jdform') { if (window.HarvesterJdDocs) window.HarvesterJdDocs.render($('v-jdform')); }
    else if (v === 'birth') renderBirth();
    else if (v === 'visit') renderVisit();
    else if (v === 'memo') renderMemos();
    else if (v === 'stats') renderStats();
    else renderList(true);
    try { window.scrollTo({ top: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); }
  }
  function updateTabBadges() {
    var favN = Object.keys(FAV).filter(function (k) { return FAV[k]; }).length;
    var tb = document.querySelector('.tab[data-tab="memo"] .tbadge');
    if (tb) tb.textContent = favN || '';
    var bn = document.querySelector('.tab[data-tab="birth"] .tbadge');
    if (bn) {
      var cur = LIVE.filter(function (x) { return x.b && +x.b.slice(5, 7) === TODAY.getMonth() + 1; }).length;
      bn.textContent = cur;
    }
  }

  /* ---------- backup / restore ---------- */
  function payload() {
    var favN = 0, memN = 0;
    Object.keys(FAV).forEach(function (k) { if (FAV[k]) favN++; });
    Object.keys(MEMO).forEach(function (k) { if ((MEMO[k] || '').trim()) memN++; });
    var photos = {}, phN = 0;
    for (var k in PHOTO) { if (PHOTO[k] && ROWS[k]) { photos[k] = PHOTO[k]; phN++; } }
    var visits = {}, vsN = 0;
    for (var vk in VISIT) { if (VISIT[vk] && VISIT[vk].length && ROWS[vk]) { visits[vk] = VISIT[vk]; vsN += VISIT[vk].length; } }
    var vmeta = {}, vmN = 0;
    for (var mk in VMETA) {
      var mv = VMETA[mk];
      if (!mv || typeof mv !== 'object') continue;
      if ((mv.reasons && mv.reasons.length) || (mv.prayer || '').trim() || (mv.note || '').trim()) { vmeta[mk] = mv; vmN++; }
    }
    return { app: '세리토스장로교회 교적부', version: 6, exportedAt: new Date().toISOString(),
      counts: { favorites: favN, memos: memN, photos: phN, visits: vsN, visitMeta: vmN, added: ADDED.length, deleted: Object.keys(DELKEY).length,
        vcards: window.HarvesterVcard ? window.HarvesterVcard.count() : 0 },
      favorites: FAV, memos: MEMO, photos: photos, visits: visits, visitMeta: vmeta,
      people: { added: ADDED.map(plainPerson), deleted: DELKEY },
      vcards: window.HarvesterVcard ? window.HarvesterVcard.exportData() : null,
      photolist: window.HarvesterPhotoList ? window.HarvesterPhotoList.exportData() : null,
      jdDocs: window.HarvesterJdDocs ? window.HarvesterJdDocs.exportData() : null };
  }
  function openBackup() {
    var p = payload();
    var json = JSON.stringify(p, null, 2);
    var big = json.length > 1200000;
    openDlg('<h3>메모 · 사진 백업</h3><p>즐겨찾기 <b>' + nf(p.counts.favorites) + '명</b> · 메모 <b>' + nf(p.counts.memos) + '건</b> · 사진 <b>' + nf(p.counts.photos) + '명</b>을 JSON 하나로 저장합니다.<br>' +
      (p.counts.added ? '직접 추가한 교인 <b>' + nf(p.counts.added) + '명</b>과 삭제 표시 <b>' + nf(p.counts.deleted) + '명</b>도 함께 담깁니다.<br>' : '') +
      (p.counts.vcards ? '심방관리에 보관한 <b>심방 교적부 ' + nf(p.counts.vcards) + '가정</b>도 함께 담깁니다.<br>' : '') +
      (big ? '사진이 많아 내용이 커서 화면에는 싣지 않았습니다. 아래 <b>[JSON 파일로 저장]</b>을 눌러 주세요.' : '아이폰에서 파일 저장이 안 되면 아래 내용을 복사해 두세요.') + '</p>' +
      (big ? '' : '<textarea readonly id="backupText">' + esc(json) + '</textarea>') +
      '<div class="dlg-actions"><button class="primary" data-dlg="download">JSON 파일로 저장</button>' +
      (big ? '' : '<button data-dlg="copy">클립보드에 복사</button>') + '<button class="ghost" data-dlg="close">닫기</button></div>');
  }
  function openRestore() {
    openDlg('<h3>메모 · 사진 복원</h3><p>백업한 JSON 파일을 선택하거나, 복사해 둔 내용을 붙여넣으세요.<br>이 기기의 즐겨찾기·메모·사진을 <b>백업 내용으로 바꾸는 것이 아니라 더합니다.</b></p>' +
      '<label class="filebtn">JSON 파일 선택<input type="file" accept=".json,application/json,text/plain" id="restoreFile" hidden></label>' +
      '<textarea id="restoreText" placeholder=\'{"favorites":{...},"memos":{...},"photos":{...}}\' style="margin-top:10px"></textarea>' +
      '<div class="dlg-actions"><button class="primary" data-dlg="restore">복원 실행</button><button class="ghost" data-dlg="close">닫기</button></div>');
  }
  /* 아이폰에서 복사·붙여넣기하면 구조 따옴표가 둥근 따옴표(“ ”)로 바뀌는 일이 있습니다.
     그럴 때만 구조 경계의 둥근 따옴표를 곧은 따옴표로 바꿔 다시 읽습니다(본문 안 글자는 건드리지 않음). */
  function parseJsonLoose(txt) {
    try { return JSON.parse(txt); } catch (e) {}
    var t = String(txt || '');
    if (!/[“”]/.test(t)) return null;
    try { return JSON.parse(t.replace(/[“”]/g, '"')); } catch (e2) { return null; }
  }
  function applyRestore(txt) {
    var o = parseJsonLoose(txt);
    if (!o) { toast('JSON 형식이 아닙니다'); return; }
    var fav = o.favorites || o.fav || {};
    var mem = o.memos || o.memo || {};
    var pho = o.photos || {};
    var vis = o.visits || o.visit || {};
    var vmetaIn = o.visitMeta || o.visitmeta || {};
    if (typeof fav !== 'object' || typeof mem !== 'object') { toast('백업 파일 형식이 아닙니다'); return; }
    var nf2 = 0, nm = 0, nph = 0, nvs = 0, nvm = 0, pend = 0;
    Object.keys(fav).forEach(function (k) { if (fav[k] && ROWS[+k]) { FAV[+k] = 1; nf2++; } });
    Object.keys(mem).forEach(function (k) { if (typeof mem[k] === 'string' && mem[k].trim() && ROWS[+k]) { MEMO[+k] = mem[k]; nm++; } });
    if (vis && typeof vis === 'object') {
      Object.keys(vis).forEach(function (k) {
        var id = +k;
        if (!ROWS[id] || !vis[k] || !vis[k].length) return;
        var cur = VISIT[id] || (VISIT[id] = []);
        var seen = {};
        cur.forEach(function (r) { seen[[r.d, r.b, r.h, r.w, r.t].join('\u0001')] = 1; });
        vis[k].forEach(function (r) {
          if (!r || typeof r !== 'object') return;
          var rec = { d: String(r.d || ''), b: String(r.b || ''), h: String(r.h || ''), w: String(r.w || ''), t: String(r.t || '') };
          if (!rec.d && !rec.b && !rec.h && !rec.w && !rec.t) return;
          if (seen[[rec.d, rec.b, rec.h, rec.w, rec.t].join('\u0001')]) return;
          seen[[rec.d, rec.b, rec.h, rec.w, rec.t].join('\u0001')] = 1;
          cur.push(rec); nvs++;
        });
        cur.sort(function (a, c) { return String(a.d).localeCompare(String(c.d)); });
      });
    }
    /* 가정별 심방 메모·기도제목·특수 사유도 함께 복원한다 */
    if (vmetaIn && typeof vmetaIn === 'object') {
      Object.keys(vmetaIn).forEach(function (k) {
        var src = vmetaIn[k];
        if (!src || typeof src !== 'object') return;
        if (k.indexOf('h:') !== 0 && k.indexOf('m:') !== 0) return;
        var reasons = Array.isArray(src.reasons) ? src.reasons.filter(function (r) { return typeof r === 'string' && r.trim(); }) : [];
        var prayer = typeof src.prayer === 'string' ? src.prayer : '';
        var note = typeof src.note === 'string' ? src.note : '';
        if (!reasons.length && !prayer.trim() && !note.trim()) return;
        VMETA[k] = { reasons: reasons, prayer: prayer, note: note };
        nvm++;
      });
    }
    if (o.jdDocs && window.HarvesterJdDocs) window.HarvesterJdDocs.importData(o.jdDocs);
    /* 심방관리에 보관한 교적부(가정별)도 함께 복원한다 */
    var nvc = 0;
    if (o.vcards && window.HarvesterVcard) { try { nvc = window.HarvesterVcard.importData(o.vcards) || 0; } catch (e) { nvc = 0; } }
    if (o.photolist && window.HarvesterPhotoList) { try { window.HarvesterPhotoList.importData(o.photolist); } catch (e) { } }
    /* 명단에 추가·삭제한 교인도 함께 복원한다 */
    var peopleChanged = false;
    if (o.people && typeof o.people === 'object') {
      var seenP = {};
      ADDED.forEach(function (p) { seenP[personKeyOf(p)] = 1; });
      if (Array.isArray(o.people.added)) {
        o.people.added.forEach(function (p) {
          if (!p || typeof p !== 'object' || !p.n) return;
          var row = plainPerson(p);
          if (!row._aid) return;
          var pk = personKeyOf(row);
          if (seenP[pk]) return;
          seenP[pk] = 1;
          ROWS.push(row); ADDED.push(row); peopleChanged = true;
        });
      }
      if (o.people.deleted && typeof o.people.deleted === 'object') {
        Object.keys(o.people.deleted).forEach(function (k) {
          var nm = o.people.deleted[k];
          if (!DELKEY[k] && typeof nm === 'string') { DELKEY[k] = nm; peopleChanged = true; }
        });
      }
      if (peopleChanged) persistPeople();
    }
    persist();
    if (pho && typeof pho === 'object') {
      var keys = Object.keys(pho).filter(function (k) { return ROWS[+k] && typeof pho[k] === 'string' && pho[k].indexOf('data:image/') === 0; });
      keys.forEach(function (k) {
        var id = +k;
        if (PHOTO[id] === pho[k]) return;
        nph++; pend++;
        photoPut(id, pho[k], function () { pend--; if (!pend) finishRestore(); });
      });
    }
    var done = false;
    function finishRestore() {
      if (done) return;
      done = true;
      PHOTO_LOADED = true;
      if (peopleChanged) refreshPeople(); else refreshAfterEdit();
      toast('복원 완료 · 즐겨찾기 ' + nf(nf2) + '명, 메모 ' + nf(nm) + '건, 심방 ' + nf(nvs) + '건, 심방 메모 ' + nf(nvm) + '건, 사진 ' + nf(nph) + '명' + (nvc ? ', 교적부 ' + nf(nvc) + '가정' : ''));
    }
    if (!pend) finishRestore();
    closeDlg();
  }
  function openDlg(html, wide) {
    dlgCard.className = 'dlg-card' + (wide ? ' wide' : '');
    dlgCard.innerHTML = html;
    dlg.classList.add('on');
    try { dlgCard.scrollTop = 0; } catch (e) {}
  }
  function closeDlg() { dlg.classList.remove('on'); dlgCard.innerHTML = ''; dlgCard.className = 'dlg-card'; }
  function downloadFile(name, text, type) {
    try {
      var blob = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click();
      setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 800);
      return true;
    } catch (e) { return false; }
  }
  function copyText(txt) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { toast('복사했습니다'); }, function () { toast('복사 실패 · 직접 선택해 복사하세요'); });
    } else {
      var t = document.getElementById('backupText');
      if (t) { t.focus(); t.select(); try { document.execCommand('copy'); toast('복사했습니다'); } catch (e) { toast('직접 선택해 복사하세요'); } }
    }
  }

  /* ---------- print / csv ---------- */
  function activeRows() {
    if (S.view === 'search') return S.list;
    if (S.view === 'birth') {
      return LIVE.filter(function (x) { return x.b && +x.b.slice(5, 7) === S.month; })
        .sort(function (a, b) { return (+a.b.slice(8, 10)) - (+b.b.slice(8, 10)) || a.n.localeCompare(b.n, 'ko'); });
    }
    if (S.view === 'memo') {
      var ids = Object.keys(FAV).filter(function (k) { return FAV[k]; }).map(Number)
        .concat(Object.keys(MEMO).filter(function (k) { return (MEMO[k] || '').trim(); }).map(Number));
      var uniq = ids.filter(function (v, i, a) { return a.indexOf(v) === i; }).filter(function (k) { return ROWS[k] && !DEL[k]; });
      return uniq.map(function (k) { return ROWS[k]; }).sort(function (a, b) { return a.n.localeCompare(b.n, 'ko'); });
    }
    if (S.view === 'groups') {
      return LIVE.slice().sort(function (a, b) {
        var ak = (a.c || 'zzz') + (a.d || '') + (a.g || '');
        var bk = (b.c || 'zzz') + (b.d || '') + (b.g || '');
        return ak.localeCompare(bk, 'ko') || a.n.localeCompare(b.n, 'ko');
      });
    }
    if (S.view === 'jd') {
      var order = {};
      JD_LIST.forEach(function (d, i) { order[d.k] = i; });
      return LIVE.slice().sort(function (a, b) {
        return (order[a._jd] - order[b._jd]) || a.n.localeCompare(b.n, 'ko');
      });
    }
    return ROWS.slice().sort(function (a, b) { return a.n.localeCompare(b.n, 'ko'); });
  }
  function viewLabel() {
    return { search: '교인검색', jd: '전도회', groups: '공동체순', birth: S.month + '월생일', visit: '심방관리', memo: '즐겨찾기메모', stats: '통계' }[S.view] || '목록';
  }
  function filterSummary() {
    var p = [];
    if (S.view === 'search') {
      if (S.q.trim()) p.push('검색: ' + S.q.trim());
      if (S.f.c) p.push(S.f.c === '__none__' ? '공동체 미지정' : S.f.c);
      if (S.f.d) p.push(S.f.d === '__none__' ? '교구 미지정' : S.f.d);
      if (S.f.g) p.push(S.f.g === '__none__' ? '순 미지정' : S.f.g);
      if (S.f.r) p.push(S.f.r);
      if (S.f.jd) {
        p.push(S.f.jd === '__none__' ? '생년월일 미상' : (JD_MAP[S.f.jd] ? JD_MAP[S.f.jd].name : S.f.jd));
        if (S.f.jd !== '__none__') p.push(JD_YEAR + '년 기준');
      }
      if (S.f.photo === 'y') p.push('사진 등록됨');
      if (S.f.photo === 'n') p.push('사진 없음');
      if (S.f.ct === 'y') p.push('연락처 있음');
      if (S.f.ct === 'n') p.push('연락처 없음');
      if (S.onlyFav) p.push('즐겨찾기만');
    } else if (S.view === 'birth') p.push(S.month + '월 생일');
    else if (S.view === 'jd') p.push(JD_YEAR + '년 기준');
    else if (S.view === 'memo') p.push('즐겨찾기·메모');
    return p.join(' · ');
  }
  function doPrint() {
    visitPageRule(false);
    var rows = activeRows();
    var hasMemo = rows.some(function (x) { return (MEMO[x.i] || '').trim(); });
    var input = '<div class="p-title">세리토스장로교회 교적부</div>' +
      '<div class="p-meta">' + (filterSummary() || '전체 명단') + ' · ' + nf(rows.length) + '명 · 출력 ' + ymd(new Date()) + ' · 교인명부 2026-11-28 기준</div>';
    var withJd = (S.view === 'jd');
    var head = '<thead><tr><th style="width:5%">#</th><th style="width:9%">이름</th><th style="width:9%">직분</th>' +
      (withJd ? '<th style="width:10%">전도회(' + JD_YEAR + ')</th>' : '') +
      '<th style="width:' + (withJd ? 13 : 16) + '%">공동체 · 교구 · 순</th><th style="width:11%">생년월일</th><th style="width:13%">연락처</th>' +
      '<th>주소</th>' + (hasMemo ? '<th style="width:12%">메모</th>' : '') + '</tr></thead>';
    var body = '<tbody>' + rows.map(function (x, i) {
      var rel = [x.c, x.d, x.g].filter(Boolean).join(' · ') || '미지정';
      var jdc = (x._jd && x._jd !== 'nb' && JD_MAP[x._jd]) ? JD_MAP[x._jd].short : '미정';
      return '<tr><td class="num">' + (i + 1) + '</td><td><b>' + esc(x.n) + '</b></td><td>' + esc(x.rs || '') + '</td>' +
        (withJd ? '<td>' + esc(jdc) + '</td>' : '') +
        '<td>' + esc(rel) + '</td><td>' + esc(x.b ? x.b + ' (' + (x.l || '양') + ')' : (x.by ? x.by + ' (연도만)' : '-')) + '</td>' +
        '<td>' + esc(x.p1 || x.p2 || '-') + '</td><td>' + esc(x.ad || '') + '</td>' +
        (hasMemo ? '<td>' + esc((MEMO[x.i] || '').replace(/\n/g, ' ')) + '</td>' : '') + '</tr>';
    }).join('') + '</tbody>';
    $('print-area').innerHTML = input + '<table class="p-table">' + head + body + '</table>';
    setTimeout(function () { window.print(); }, 60);
  }
  /* 심방 관리 탭에서 [인쇄] — 이번 주 추천 5가정과 기록 있는 가정을 한 장으로 */
  function visitPlanPrint() {
    visitPageRule(false);
    var recs = recommendVisits(5);
    var recsBody = recs.length ? recs.map(function (r, i) {
      return '<tr><td class="num">' + (i + 1) + '</td><td><b>' + esc(r.h.title) + '</b></td>' +
        '<td>' + esc([r.h.c, r.h.d, r.h.g].filter(Boolean).join(' · ') || '미지정') + '</td>' +
        '<td>' + esc(r.last || '기록 없음') + '</td>' +
        '<td>' + esc(r.why.map(function (w) { return w.t; }).join(' · ')) + '</td></tr>';
    }).join('') : '<tr><td colspan="5">추천할 가정이 없습니다.</td></tr>';
    var rows = households().filter(function (h) {
      var m = VMETA[h.key];
      return hhVisitCount(h) > 0 || (m && ((m.reasons || []).length || String(m.prayer || '').trim()));
    }).sort(function (a, b) { return String(hhLastVisit(b)).localeCompare(String(hhLastVisit(a))); }).slice(0, 150);
    var recBody = rows.length ? rows.map(function (h, i) {
      var meta = VMETA[h.key] || {}, last = hhLastVisit(h);
      return '<tr><td class="num">' + (i + 1) + '</td><td><b>' + esc(h.title) + '</b></td>' +
        '<td>' + esc([h.c, h.d, h.g].filter(Boolean).join(' · ') || '미지정') + '</td>' +
        '<td>' + esc(last || '-') + '</td>' +
        '<td>' + esc(hhVisitCount(h)) + '회</td>' +
        '<td>' + esc((meta.reasons || []).join(' · ')) + '</td>' +
        '<td>' + esc((meta.prayer || '').replace(/\n/g, ' ')) + '</td></tr>';
    }).join('') : '<tr><td colspan="7">아직 저장된 심방 기록이 없습니다.</td></tr>';
    $('print-area').innerHTML =
      '<div class="p-title">심방 관리 · 세리토스장로교회</div>' +
      '<div class="p-meta">이번 주 추천 ' + recs.length + '가정 · 출력 ' + ymd(new Date()) + ' · 이 기기에만 있는 심방 메모 포함(외부 공유 금지)</div>' +
      '<div class="p-sub">이번 주 심방 추천</div>' +
      '<table class="p-table"><thead><tr><th style="width:6%">#</th><th style="width:18%">가정</th>' +
      '<th style="width:20%">공동체 · 교구 · 순</th><th style="width:16%">최근 심방</th><th>사유</th></tr></thead><tbody>' + recsBody + '</tbody></table>' +
      '<div class="p-sub">가정별 심방 기록</div>' +
      '<table class="p-table"><thead><tr><th style="width:5%">#</th><th style="width:16%">가정</th>' +
      '<th style="width:18%">공동체 · 교구 · 순</th><th style="width:12%">최근 심방</th><th style="width:8%">횟수</th>' +
      '<th style="width:12%">특수 사유</th><th>중보기도 제목</th></tr></thead><tbody>' + recBody + '</tbody></table>';
    setTimeout(function () { window.print(); }, 60);
  }
  function doCSV() {
    var rows = activeRows();
    var head = ['이름', '성별', '직분', '교인번호', '생년월일', '음양력', '나이', '전도회(' + JD_YEAR + '년)', '공동체', '교구', '순', '순장', '배우자', '신앙세대주관계', '연락처1', '연락처2', '이메일', '주소', '등록일', '등록구분', '최종수정일', '최종심방일', '즐겨찾기', '메모'];
    function cell(v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }
    var lines = [head.map(cell).join(',')];
    rows.forEach(function (x) {
      lines.push([x.n, x.s, x.r, x.mn, x.b || (x.by ? x.by + ' (연도만)' : ''), x.l, x._age, (JD_MAP[x._jd] || {}).name || '', x.c, x.d, x.g, x.ld, x.sp, x.hr, x.p1, x.p2, x.em, x.ad, x.rd, x.rt, x.md, x.vd, FAV[x.i] ? 'O' : '', (MEMO[x.i] || '').replace(/\n/g, ' ')].map(cell).join(','));
    });
    var name = '하베스터교적부_' + viewLabel() + '_' + ymd(new Date()) + '.csv';
    if (downloadFile(name, '\ufeff' + lines.join('\r\n'), 'text/csv;charset=utf-8')) toast(nf(rows.length) + '명 CSV 저장');
    else toast('저장할 수 없습니다');
  }

  /* ============================================================
     심방교적부 (종이 양식) — 1쪽 앞면 「교 적 부」 · 2쪽 뒷면 「심 방 기 록」
     US Letter 가로(27.94×21.59cm) 2-up · 반 자르면 14×21.5cm 속지
     앞면은 왼쪽 반(타공 좌 14mm · 절취선 8mm), 뒷면은 「짧은 쪽 넘김」으로
     앞면과 맞물리는 오른쪽 반(절취선 8mm · 타공 우 14mm) — 거울 대칭
     ============================================================ */
  function relOf(x) {
    var s = String(x.hr || '').replace(/\s+/g, ' ').trim();
    var m = s.split(/\s*의\s*/);
    var r = (m.length > 1 ? m[m.length - 1] : s).trim();
    if (!r || r === '본인') return '';
    return r.replace(/\s*\d+$/, '');   /* 아들1 · 딸1 → 아들 · 딸 (종이 양식 표기) */
  }
  function mmddyyyy(iso) {
    if (!iso) return '';
    var p = iso.split('-');
    if (p.length < 3) return p[0] || '';
    return pad(+p[1]) + '/' + pad(+p[2]) + '/' + p[0];
  }
  function korYMD(iso) {
    if (!iso) return '';
    var p = iso.split('-');
    if (p.length < 3) return p[0] + '년';
    return (+p[1]) + '월 ' + (+p[2]) + '일 ' + p[0] + '년';
  }

  /* 주소 → 1줄(도로명) · 2줄(도시 주) · ZIP */
  var VT_SUF = /^(ST|STREET|AVE|AV|AVENUE|DR|DRIVE|RD|ROAD|BLVD|BOULEVARD|LN|LANE|WAY|CT|COURT|PL|PLACE|TRL|TRAIL|CIR|CIRCLE|HWY|PKWY|PARKWAY|TER|TERRACE|LOOP|PATH|WY|SQ|PT|EXPY|PLZ|MALL|RUN|XING)$/;
  var VT_UNIT = /^(#.*|APT|APARTMENT|UNIT|STE|SUITE|BLDG|FL|RM|SPACE|SPC)$/;
  function splitAddr(raw) {
    var out = { l1: '', l2: '', zip: '' };
    var ad = String(raw || '').replace(/\s+/g, ' ').trim();
    if (!ad || ad === '미정' || ad === '없음' || ad === '-') return out;
    var mz = ad.match(/(?:^|\s)(\d{5})(-\d{4})?$/);
    if (mz) { out.zip = mz[1] + (mz[2] || ''); ad = ad.slice(0, mz.index).trim(); }
    var tok = ad.replace(/,/g, ' ').replace(/\s+/g, ' ').trim().split(' ');
    var st = '';
    if (tok.length > 1 && /^[A-Za-z]{2}$/.test(tok[tok.length - 1])) st = tok.pop().toUpperCase();
    var si = -1;
    for (var i = 0; i < tok.length; i++) {
      if (VT_SUF.test(tok[i].replace(/\./g, '').toUpperCase())) si = i;
    }
    if (si < 0) {
      /* 도로 접미사(AVENIDA·CAMINO 등)를 못 찾으면 마지막 낱말을 도시로 본다 */
      if (tok.length >= 3 && !/^[0-9#]/.test(tok[tok.length - 1])) {
        out.l2 = (tok.pop() + (st ? ' ' + st : '')).trim();
      }
      out.l1 = tok.join(' ');
      if (!out.l2 && st) out.l2 = st;
      return out;
    }
    var end = si;
    while (end + 1 < tok.length && VT_UNIT.test(tok[end + 1].toUpperCase())) {
      var w = tok[end + 1].toUpperCase();
      end++;
      if (!/^#/.test(w) && /^[0-9A-Za-z-]{1,6}$/.test(tok[end + 1] || '')) end++;
    }
    out.l1 = tok.slice(0, end + 1).join(' ');
    var city = tok.slice(end + 1).join(' ');
    out.l2 = (city + (st ? ' ' + st : '')).trim() || st;
    return out;
  }

  function vtField(label, val, cls) {
    return '<div class="vt-f"><span class="vt-l">' + label + '</span>' +
      '<span class="vt-v' + (cls ? ' ' + cls : '') + '">' + (val == null ? '' : val) + '</span></div>';
  }
  function vtAddrBlock(ad, noLabel) {
    return '<div class="vt-addr">' +
      '<div class="vt-f"><span class="vt-l"' + (noLabel ? ' style="visibility:hidden"' : '') + '>주소:</span>' +
      '<span class="vt-v">' + esc(ad.l1) + '</span></div>' +
      '<div class="vt-f vt-zip"><span class="vt-v">' + esc(ad.l2) + '</span>' +
      '<span class="vt-zl">ZIP</span><span class="vt-zvv">' + esc(ad.zip) + '</span></div></div>';
  }
  function vtFamilyTable(x) {
    var ids = x.mn ? (FAM[x.mn] || []).filter(function (f) { return f !== x.i; }) : [];
    var n = Math.max(6, ids.length), rows = [];
    for (var k = 0; k < n; k++) {
      var f = ids[k] != null ? ROWS[ids[k]] : null;
      if (!f) { rows.push('<tr><td></td><td></td><td></td><td></td><td></td><td></td></tr>'); continue; }
      var bday = f.b ? mmddyyyy(f.b) : (f.by || '');
      rows.push('<tr><td class="c">' + esc(relOf(f)) + '</td><td>' + esc(f.n) + '</td>' +
        '<td class="c">' + esc(bday) + '</td><td class="c"></td>' +
        '<td class="c">' + esc(f.rs || '') + '</td><td>' + esc(f.p1 || '') + '</td></tr>');
    }
    return '<table class="vt-t' + (n > 6 ? ' t-many' : '') + '"><colgroup><col style="width:8%"><col style="width:16%"><col style="width:16%">' +
      '<col style="width:8%"><col style="width:15%"><col></colgroup>' +
      '<thead><tr><th>관계</th><th>성 명</th><th>생년월일</th><th>세례</th><th>직분</th><th>비&nbsp;&nbsp;&nbsp;&nbsp;고</th></tr></thead>' +
      '<tbody>' + rows.join('') + '</tbody></table>';
  }
  function vtFront(x) {
    var ad = splitAddr(x.ad);
    var b = x.b ? x.b.split('-') : null;
    var y = b ? b[0] : (x.by || '');
    var mo = b ? String(+b[1]) : '';
    var dd = b ? String(+b[2]) : '';
    var lunar = x.l === '음' ? '음' : '양';
    var birth = '<span class="vt-bd"><b class="y">' + y + '</b><em>년</em>' +
      '<b class="m">' + mo + '</b><em>월</em><b class="d">' + dd + '</b><em>일</em>' +
      '<span class="vt-lun">(<i class="' + (lunar === '음' ? 'on' : '') + '">음</i>' +
      '<i class="' + (lunar === '양' ? 'on' : '') + '">양</i>)</span></span>';
    var now = new Date();
    var jdName = (x._jd && x._jd !== 'nb' && JD_MAP[x._jd]) ? JD_MAP[x._jd].name : '미정';
    var cell = function (r, c, inner, span) {
      return '<div style="grid-row:' + r + (span ? ' / span ' + span : '') + ';grid-column:' + c + '">' + inner + '</div>';
    };
    var birthField = '<div class="vt-f"><span class="vt-l">생년월일:</span>' + birth + '</div>';
    return '<h1 class="vt-title">교 적 부</h1>' +
      '<div class="vt-no"><span class="vt-l">교인번호:</span><span class="vt-v num">' + esc(x.mn || '') + '</span></div>' +
      '<div class="vt-grid">' +
        cell(1, 1, vtField('성명(한글):', esc(x.n))) +
        cell(1, 2, vtField('집전화:', esc(x.p2 || ''))) +
        cell(2, 1, vtField('(영어):', '&nbsp;')) +
        cell(2, 2, vtField('휴대폰:', esc(x.p1 || ''))) +
        cell(3, 1, '<div class="vt-gap"></div>') +
        cell(3, 2, '<div class="vt-gap"></div>') +
        cell(4, 1, birthField) +
        cell(4, 2, vtField('직분:', esc(x.r || ''))) +
        cell(5, 1, vtAddrBlock(ad), 2) +
        cell(5, 2, vtField('인도자:', esc(x.inv || ''))) +
        cell(6, 2, vtField('Tel:', '&nbsp;')) +
        cell(7, 1, vtField('직업 및 사업체:', '&nbsp;')) +
        cell(7, 2, vtAddrBlock({ l1: '', l2: '', zip: '' }, true), 2) +
      '</div>' +
      '<div class="vt-sec-t">가 족 관 계</div>' + vtFamilyTable(x) +
      '<div class="vt-bottom"><div class="vt-bl">' +
        '<div class="vt-f"><span class="vt-l">도미:</span><span class="vt-v" style="max-width:86px"></span>' +
          '<span class="vt-l">년</span><span class="vt-v" style="max-width:64px"></span><span class="vt-l">월</span></div>' +
        vtField('이전한국교회:', '&nbsp;') +
        vtField('이전미국교회:', '&nbsp;') +
        vtField('세례:', '&nbsp;') +
        '<div class="vt-f"><span class="vt-l">비고:</span><span class="vt-v"></span></div>' +
        '<div class="vt-lines"><i></i><i></i></div>' +
      '</div>' +
      '<div class="vt-box">' +
        '<div>• 교회 등록일: ' + esc(korYMD(x.rd)) + '</div>' +
        '<div>• 전도회: ' + esc(jdName) + '</div>' +
        '<div>• 교구 · 순: ' + esc([x.d, x.g].filter(Boolean).join(' ') || '미지정') + '</div>' +
        (x.vd ? '<div>• 최근 심방일: ' + esc(korYMD(x.vd)) + '</div>' : '') +
      '</div></div>' +
      '<div class="vt-foot"><div class="vt-logo">' +
        '<svg class="vt-mark" viewBox="0 0 108 128" fill="none" stroke="#3a3a3a" stroke-width="9" aria-hidden="true">' +
        '<circle cx="54" cy="58" r="42"/><path d="M54 8V120"/><path d="M27 58H96"/></svg>' +
        '<span class="vt-lt"><span class="en">CERRITOS PRESBYTERIAN CHURCH</span>' +
        '<span class="kr">세리토스장로교회</span></span></div>' +
      '<div class="vt-date"><b>' + now.getFullYear() + '</b> 년 <b>' + (now.getMonth() + 1) + '</b> 월 <b>' + now.getDate() + '</b> 일</div></div>';
  }
  function vtBack(x) {
    var all = (VISIT[x.i] || []).slice(0).sort(function (a, c) { return String(a.d).localeCompare(String(c.d)); });
    var recs = all.slice(0, 24), rows = [];
    for (var k = 0; k < 24; k++) {
      var r = recs[k];
      if (!r) { rows.push('<tr><td class="c"></td><td class="dt"></td><td class="c"></td><td class="c"></td><td></td><td class="note"></td></tr>'); continue; }
      var p = String(r.d || '').split('-');
      var d1 = p.length >= 3 ? (+p[1]) + '/' + (+p[2]) : '';
      var d2 = p.length >= 3 ? p[0] : '';
      rows.push('<tr><td class="c">' + (k + 1) + '</td><td class="dt"><b>' + esc(d1) + '</b><i>' + esc(d2) + '</i></td>' +
        '<td class="c">' + esc(r.h || '') + '</td><td class="c">' + esc(r.b || '') + '</td>' +
        '<td class="who"><div class="cl2">' + esc(r.w || '') + '</div></td>' +
        '<td class="note"><div class="cl2">' + esc(r.t || '') + '</div></td></tr>');    }
    return '<div class="vt-sec-t">심 방 기 록</div>' +
      '<table class="vt-t"><colgroup><col style="width:7%"><col style="width:12%"><col style="width:9%">' +
      '<col style="width:14%"><col style="width:17%"><col></colgroup>' +
      '<thead><tr><th>횟수</th><th>일자</th><th>찬송</th><th>성경</th><th>심방인</th><th>기도제목 및 기타</th></tr></thead>' +
      '<tbody>' + rows.join('') + '</tbody></table>';
  }
  /* Letter 가로 한 장 = 같은 심방교적부 2부(왼쪽 반 + 오른쪽 반).
     가운데 점선으로 반 자르면 14×21.5cm 속지 2장이 나온다.
     1쪽(앞면)은 양쪽 반 모두 「교 적 부」, 2쪽(뒷면)은 양쪽 반 모두 「심 방 기 록」.
     반쪽마다 좌 14mm·우 8mm(뒷면은 좌 8mm·우 14mm) 타공 여백이 같아
     양면 인쇄(짧은 쪽 넘김) 후 앞뒤 타공이 그대로 포개진다. */
  function visitSheetHTML(x) {
    var cut = '<div class="vt-cut" aria-hidden="true"><i class="t">✂</i><i class="b">✂</i></div>';
    var front = vtFront(x), back = vtBack(x);
    return '<div class="vt-page vt-sheet-front">' +
        '<div class="vt-slot vt-left vt-front">' + front + '</div>' +
        '<div class="vt-slot vt-right vt-front">' + front + '</div>' + cut + '</div>' +
      '<div class="vt-page vt-sheet-back">' +
        '<div class="vt-slot vt-left vt-back">' + back + '</div>' +
        '<div class="vt-slot vt-right vt-back">' + back + '</div>' + cut + '</div>';
  }
  function visitPageRule(on) {
    var el = $('vtPageRule');
    if (on) {
      if (!el) { el = document.createElement('style'); el.id = 'vtPageRule'; document.head.appendChild(el); }
      el.textContent = '@page{size:letter landscape;margin:0}';
    } else if (el && el.parentNode) { el.parentNode.removeChild(el); }
  }
  function visitHintHTML() {
    return '<p class="vhint">인쇄 — 용지 <b>Letter</b> · 방향 <b>가로</b> · 배율 <b>100%(실제 크기)</b> · ' +
      '양면 <b>짧은 쪽 넘김</b> · 여백 없음' +
      '<span class="hs">왼쪽 반·오른쪽 반에 <b>같은 심방교적부 2부</b>가 나옵니다 — 가운데 점선으로 반을 자르면 ' +
      '14 × 21.5cm 속지 2장이 되고, 두 장 모두 앞뒤 3공 타공 여백이 정확히 맞습니다.</span></p>';
  }
  function visitPrint(id) {
    var x = ROWS[id];
    if (!x) { toast('교인 정보를 찾지 못했습니다'); return; }
    var host = $('visit-area');
    if (host) host.innerHTML = visitSheetHTML(x);
    if (isStandaloneApp()) { visitPdf(x); return; }
    document.body.classList.add('vt-printing');
    visitPageRule(true);
    var done = false;
    var cleanup = function () {
      if (done) return;
      done = true;
      window.removeEventListener('afterprint', cleanup);
      document.removeEventListener('afterprint', cleanup);
      /* 인쇄 창이 닫힌 뒤에도 종이 양식은 남겨 둔다 — 다음 출력에서 다시 채워지고,
         목록 인쇄(doPrint)는 @page 규칙을 스스로 되돌린다. */
      setTimeout(function () { document.body.classList.remove('vt-printing'); }, 400);
    };
    window.addEventListener('afterprint', cleanup);
    document.addEventListener('afterprint', cleanup);
    setTimeout(cleanup, 120000);
    try { window.print(); } catch (e) { cleanup(); visitPdf(x); }
  }

  /* ---- PDF (홈 화면 웹앱 PWA · iPad) ---- */
  var PDF_LIBS = {}, VT_PDF = null, vtPdfBusy = false;
  function isStandaloneApp() {
    try {
      if (window.navigator && window.navigator.standalone === true) return true;
      if (!window.matchMedia) return false;
      var qs = ['(display-mode: standalone)', '(display-mode: fullscreen)', '(display-mode: minimal-ui)'];
      for (var i = 0; i < qs.length; i++) {
        try { if (window.matchMedia(qs[i]).matches) return true; } catch (e) { }
      }
    } catch (e) { }
    return false;
  }
  function pdfLoadScript(key, urls) {
    if (PDF_LIBS[key]) return PDF_LIBS[key];
    var list = [].concat(urls);
    PDF_LIBS[key] = new Promise(function (resolve, reject) {
      var i = 0;
      var next = function () {
        if (i >= list.length) { delete PDF_LIBS[key]; reject(new Error('PDF 도구를 불러오지 못했습니다')); return; }
        var s = document.createElement('script');
        s.src = list[i++];
        s.async = true;
        s.onload = function () { resolve(true); };
        s.onerror = function () { if (s.parentNode) s.parentNode.removeChild(s); next(); };
        document.head.appendChild(s);
      };
      next();
    });
    return PDF_LIBS[key];
  }
  /* 저장소에 함께 놓인 사본(teaching/vendor)을 먼저 쓰고, 없으면 CDN */
  function ensurePdfLibs() {
    var jobs = [];
    if (!window.html2canvas) jobs.push(pdfLoadScript('h2c', ['../teaching/vendor/html2canvas.min.js',
      'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js']));
    if (!(window.jspdf && window.jspdf.jsPDF)) jobs.push(pdfLoadScript('jspdf', ['../teaching/vendor/jspdf.umd.min.js',
      'https://cdn.jsdelivr.net/npm/jspdf@2.5.2/dist/jspdf.umd.min.js']));
    return Promise.all(jobs).then(function () {
      if (!window.html2canvas) throw new Error('PDF 도구를 불러오지 못했습니다');
      if (!(window.jspdf && window.jspdf.jsPDF)) throw new Error('PDF 도구를 불러오지 못했습니다');
    });
  }
  function pdfDownload(blob, name) {
    try {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = name; a.rel = 'noopener';
      document.body.appendChild(a); a.click();
      setTimeout(function () {
        if (a.parentNode) a.parentNode.removeChild(a);
        URL.revokeObjectURL(url);
      }, 4000);
      toast('PDF를 저장했습니다 · ' + name);
    } catch (e) { toast('PDF를 저장하지 못했습니다 — 공유 버튼을 이용해 주세요'); }
  }
  function pdfSave(blob, name) {
    var file = null;
    try { file = new File([blob], name, { type: 'application/pdf' }); } catch (e) { file = null; }
    var can = false;
    if (file && navigator.share && navigator.canShare) {
      try { can = navigator.canShare({ files: [file] }); } catch (e) { can = false; }
    }
    if (can) {
      navigator.share({ files: [file], title: name }).then(function () {
        toast('PDF를 내보냈습니다 · ' + name);
      }, function (err) {
        if (err && err.name === 'AbortError') return;
        pdfDownload(blob, name);
      });
      return;
    }
    pdfDownload(blob, name);
  }
  function visitPdf(x) {
    if (vtPdfBusy) { toast('PDF를 만드는 중입니다 — 잠시만 기다려 주세요'); return; }
    vtPdfBusy = true;
    var name = '심방교적부_' + String(x.n).replace(/[\\/:*?"<>|]/g, '') + '_' + ymd(new Date()) + '.pdf';
    openDlg('<h3>심방교적부 PDF</h3><p id="vtPdfMsg">Letter 가로 2쪽 PDF를 만드는 중입니다…</p>' +
      '<div class="dlg-actions"><button class="ghost" data-dlg="close">닫기</button></div>');
    var stage = document.createElement('div');
    stage.className = 'vt-stage';
    stage.innerHTML = visitSheetHTML(x);
    document.body.appendChild(stage);
    var canvases = [];
    ensurePdfLibs().then(function () {
      var pages = stage.querySelectorAll('.vt-page');
      var chain = Promise.resolve();
      for (var i = 0; i < pages.length; i++) {
        (function (el, idx) {
          chain = chain.then(function () {
            var msg = document.getElementById('vtPdfMsg');
            if (msg) msg.textContent = 'Letter 가로 2쪽 PDF를 만드는 중입니다… (' + (idx + 1) + '/2쪽)';
            return window.html2canvas(el, {
              scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false,
              width: 1056, height: 816, windowWidth: 1280, windowHeight: 1000, scrollX: 0, scrollY: 0
            }).then(function (c) { canvases.push(c); });
          });
        })(pages[i], i);
      }
      return chain;
    }).then(function () {
      var JsPDF = window.jspdf.jsPDF;
      var pdf = new JsPDF({ unit: 'mm', format: 'letter', orientation: 'landscape', compress: true });
      for (var i = 0; i < canvases.length; i++) {
        if (i) pdf.addPage('letter', 'landscape');
        pdf.addImage(canvases[i].toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, 279.4, 215.9, 'p' + i, 'FAST');
      }
      var blob = pdf.output('blob');
      if (stage.parentNode) stage.parentNode.removeChild(stage);
      VT_PDF = { blob: blob, name: name };
      vtPdfBusy = false;
      var kb = Math.round(blob.size / 1024);
      var size = kb >= 1024 ? (kb / 1024).toFixed(1) + 'MB' : kb + 'KB';
      openDlg('<h3>심방교적부 PDF</h3><p>2쪽(앞면 · 뒷면) <b>Letter 가로</b> PDF <b>' + size + '</b>를 만들었습니다 — 왼쪽 반·오른쪽 반에 같은 심방교적부 2부.<br>' +
        '「PDF 저장 / 공유」를 누르면 파일로 저장하거나 바로 인쇄할 수 있습니다.</p>' +
        visitHintHTML() +
        '<div class="dlg-actions"><button class="primary" data-dlg="vtpdf">PDF 저장 / 공유</button>' +
        '<button class="ghost" data-dlg="close">닫기</button></div>');
      if (!isStandaloneApp()) pdfDownload(blob, name);
    })['catch'](function (err) {
      if (stage.parentNode) stage.parentNode.removeChild(stage);
      vtPdfBusy = false;
      openDlg('<h3>심방교적부 PDF</h3><p>PDF를 만들지 못했습니다 — 인터넷 연결을 확인한 뒤 다시 시도해 주세요.' +
        (err && err.message ? '<br><span style="font-size:12px">(' + esc(err.message) + ')</span>' : '') + '</p>' +
        '<div class="dlg-actions"><button class="ghost" data-dlg="close">닫기</button></div>');
    });
  }

  /* ---- 심방 기록 입력 · 저장 ---- */
  /* 디모데 교적부에서 함께 불러온 심방 기록(읽기 전용) · 기도제목 */
  /* 디모데 기록(dv) 한 건을 이 기기 심방 기록(VISIT)과 같은 모양으로 바꾼다
     dv: d 일자 · m 성경 · p 심방인 · c 동행 · s 장소 · w 메모 → VISIT: d · b 성경 · h 찬송 · w 심방인 · t 기도제목 및 기타 */
  function dvToVisitRec(r) {
    r = r || {};
    var p = String(r.p || '').trim(), c = String(r.c || '').trim();
    var who = p ? (c ? p + ', ' + c : p) : c;
    var note = String(r.w || '').trim();
    if (r.s) note = (note ? note + ' ' : '') + '[장소: ' + r.s + ']';
    return { d: String(r.d || '').trim(), b: String(r.m || '').trim(), h: '', w: who, t: note };
  }
  function visitHasContent(r) {
    return !!(String((r && r.b) || '').trim() || String((r && r.h) || '').trim() ||
      String((r && r.w) || '').trim() || String((r && r.t) || '').trim());
  }
  function sameVisitRec(a, b) {
    return String((a && a.d) || '').slice(0, 10) === String((b && b.d) || '').slice(0, 10) &&
      String((a && a.b) || '').trim() === String((b && b.b) || '').trim() &&
      String((a && a.t) || '').trim() === String((b && b.t) || '').trim();
  }
  function dvMoved(x, r) {
    var rec = dvToVisitRec(r);
    var arr = VISIT[x.i] || [];
    for (var i = 0; i < arr.length; i++) { if (sameVisitRec(arr[i], rec)) return true; }
    return false;
  }
  /* 디모데 기록 하나를 VISIT[x.i]에 넣는다. 이미 있으면 중복으로 넣지 않고,
     같은 날짜의 빈 기록(날짜만 있던 줄)이 있으면 그 칸을 알맞게 채운다. */
  function dvMoveOne(x, r) {
    var rec = dvToVisitRec(r);
    if (!visitHasContent(rec)) return 'empty';
    var arr = VISIT[x.i] || (VISIT[x.i] = []);
    var i;
    for (i = 0; i < arr.length; i++) { if (sameVisitRec(arr[i], rec)) return 'dup'; }
    for (i = 0; i < arr.length; i++) {
      if (String(arr[i].d || '').slice(0, 10) === rec.d && !visitHasContent(arr[i])) {
        arr[i] = rec;
        arr.sort(function (a, c) { return String(a.d).localeCompare(String(c.d)); });
        return 'filled';
      }
    }
    arr.push(rec);
    arr.sort(function (a, c) { return String(a.d).localeCompare(String(c.d)); });
    return 'added';
  }
  function dimodeVisitHTML(x) {
    var src = (x.dv || []).map(function (r, i) { return { r: r, i: i }; });
    if (!src.length) return '';
    src.sort(function (a, c) { return String(c.r.d).localeCompare(String(a.r.d)); });
    var movedN = 0;
    var rows = src.map(function (o, k) {
      var r = o.r;
      var moved = dvMoved(x, r);
      if (moved) movedN++;
      var p = String(r.d || '').split('-');
      var dtx = p.length >= 3 ? (p[0] + '년 ' + (+p[1]) + '월 ' + (+p[2]) + '일') : (r.d || '날짜 없음');
      var who = r.p ? ('심방인 ' + esc(r.p) + (r.c ? ' · 동행 ' + esc(r.c) : '')) : (r.c ? ('동행 ' + esc(r.c)) : '');
      return '<div class="vrow dvrow' + (moved ? ' moved' : '') + '"><span class="vno dv">' + (k + 1) + '</span><span class="vmain">' +
        '<span class="vtop">' + esc(dtx) +
          (r.t ? '<span class="tag">' + esc(r.t) + '</span>' : '') +
          (r.m ? '<span class="tag song">' + esc(r.m) + '</span>' : '') + '</span>' +
        (who ? '<span class="vwho">' + who + '</span>' : '') +
        (r.s ? '<span class="vwho">장소 ' + esc(r.s) + '</span>' : '') +
        (r.w ? '<span class="vnote">' + esc(r.w) + '</span>' : '') +
        '<span class="dvbtnrow"><button type="button" class="dvbtn' + (moved ? ' on' : '') + '" data-act="dvToVisit" data-k="' + o.i + '">' +
          (moved ? '✓ 심방기록에 있음' : '심방기록으로 옮기기') + '</button></span>' +
        '</span></div>';
    }).join('');
    var allMoved = movedN === src.length;
    return '<div class="dvhead"><span class="dvbadge">디모데 이력</span><span class="dvsub">' + src.length + '건 · 디모데 교적부에서 불러옴</span>' +
      '<button type="button" class="dvall' + (allMoved ? ' on' : '') + '" data-act="dvToVisitAll">' + (allMoved ? '✓ 모두 옮겼습니다' : '전체 옮기기') + '</button></div>' +
      '<div class="vlist dvlist">' + rows + '</div>';
  }
  function praySecHTML(x) {
    var recs = (x.dp || []).slice(0).sort(function (a, c) { return String(c.d).localeCompare(String(a.d)); });
    return '<div class="dplist">' + recs.map(function (r) {
      return '<div class="dprow"><div class="dptop">' + esc(r.d || '') +
        (r.p ? '<span class="vwho">' + esc(r.p) + '</span>' : '') + '</div>' +
        '<div class="dpnote">' + esc(r.w || '') + '</div></div>';
    }).join('') + '</div>';
  }
  function visitSecHTML(x) {
    var recs = (VISIT[x.i] || []).slice(0).sort(function (a, c) { return String(a.d).localeCompare(String(c.d)); });
    var dv = dimodeVisitHTML(x);
    var h = dv;
    if (recs.length) {
      if (dv) h += '<div class="dvsep">이 기기에 저장한 기록</div>';
      h += '<div class="vlist">' + recs.map(function (r, k) {
        var p = String(r.d || '').split('-');
        var dtx = p.length >= 3 ? (p[0] + '년 ' + (+p[1]) + '월 ' + (+p[2]) + '일') : (r.d || '날짜 없음');
        return '<div class="vrow"><span class="vno">' + (k + 1) + '</span><span class="vmain">' +
          '<span class="vtop">' + esc(dtx) +
            (r.b ? '<span class="tag">' + esc(r.b) + '</span>' : '') +
            (r.h ? '<span class="tag">찬송 ' + esc(r.h) + '</span>' : '') + '</span>' +
          (r.w ? '<span class="vwho">심방인 ' + esc(r.w) + '</span>' : '') +
          (r.t ? '<span class="vnote">' + esc(r.t) + '</span>' : '') + '</span>' +
          '<span class="vbtns"><button data-act="visitEdit" data-k="' + k + '">수정</button>' +
          '<button class="del" data-act="visitDel" data-k="' + k + '">삭제</button></span></div>';
      }).join('') + '</div>';
    } else if (!dv) {
      h += '<p class="vempty">아직 저장된 심방 기록이 없습니다. 기록을 넣으면 뒷면 「심 방 기 록」 표에 인쇄되고, 나머지 칸은 손으로 쓰도록 빈 줄로 나갑니다.</p>';
    }
    h += '<div class="vacts">' +
      '<button class="plink" data-act="visitAdd">＋ 심방 기록 추가</button>' +
      '<button class="plink print" data-act="vcOpen" data-mid="' + x.i + '">' + icon('print') + '심방교적부 작성·출력</button></div>' +
      visitHintHTML();
    return h;
  }
  function refreshVisitSec() {
    var el = $('visitSec');
    if (el && S.modal != null && ROWS[S.modal]) el.innerHTML = visitSecHTML(ROWS[S.modal]);
  }
  /* 「심방기록으로 옮기기」 · 「전체 옮기기」 — 디모데 이력을 이 기기 심방 기록(VISIT)으로 옮긴다 */
  function dvToVisit(k, all) {
    var x = ROWS[S.modal];
    if (!x || !x.dv || !x.dv.length) return;
    var idxs = all ? x.dv.map(function (_, i) { return i; }) : [k];
    var added = 0, filled = 0, dup = 0, empty = 0;
    idxs.forEach(function (i) {
      var r = x.dv[i];
      if (!r) return;
      var st = dvMoveOne(x, r);
      if (st === 'added') added++; else if (st === 'filled') filled++; else if (st === 'dup') dup++; else empty++;
    });
    var moved = added + filled;
    if (moved) {
      persist();
      refreshVisitSec();
      if (all) toast('디모데 이력 ' + moved + '건을 심방 기록으로 옮겼습니다');
      else toast('심방 기록으로 옮겼습니다');
    } else if (dup) {
      toast('이미 심방 기록에 옮겨져 있습니다');
    } else if (empty) {
      toast('옮길 심방 내용이 없습니다');
    }
  }
  function visitForm(k) {
    var x = ROWS[S.modal];
    if (!x) return;
    var recs = (VISIT[x.i] || []).slice(0).sort(function (a, c) { return String(a.d).localeCompare(String(c.d)); });
    var r = (k != null && recs[k]) ? recs[k] : {};
    var kk = (k != null && recs[k]) ? String(k) : '';
    openDlg('<h3>심방 기록 ' + (kk ? '수정' : '추가') + '</h3>' +
      '<p style="margin-bottom:10px">' + esc(x.n) + ' · 저장한 기록은 이 기기 브라우저에 보관되고, 뒷면 「심 방 기 록」에 인쇄됩니다.</p>' +
      '<div class="vform">' +
        '<label>일자<input type="date" id="vDate" value="' + esc(r.d || ymd(new Date())) + '"></label>' +
        '<div class="vrow2"><label>성경<input id="vBible" placeholder="예: 시 23:1-6" value="' + esc(r.b || '') + '"></label>' +
        '<label>찬송<input id="vHymn" placeholder="예: 545장" value="' + esc(r.h || '') + '"></label></div>' +
        '<label>심방인<input id="vWho" placeholder="예: 유효석, 최용진" value="' + esc(r.w || '') + '"></label>' +
        '<label>기도제목 및 기타<textarea id="vNote" placeholder="예: 검사 결과가 좋게 나오고 장로님의 빠른 회복을 위해">' + esc(r.t || '') + '</textarea></label>' +
      '</div>' +
      '<div class="dlg-actions"><button class="primary" data-dlg="visitSave" data-k="' + kk + '">저장</button>' +
      '<button class="ghost" data-dlg="close">취소</button></div>');
    var dEl = $('vDate');
    if (dEl) { try { dEl.focus({ preventScroll: true }); } catch (e) { } }
  }
  function visitSave(k) {
    var x = ROWS[S.modal];
    if (!x) return;
    var g = function (id) { var el = $(id); return el ? String(el.value || '').trim() : ''; };
    var rec = { d: g('vDate'), b: g('vBible'), h: g('vHymn'), w: g('vWho'), t: g('vNote') };
    if (!rec.d && !rec.b && !rec.h && !rec.w && !rec.t) { toast('내용을 넣어 주세요'); return; }
    if ((k == null || isNaN(k) || !(VISIT[x.i] || [])[k]) && !rec.b && !rec.h && !rec.w && !rec.t) {
      toast('날짜만으로는 저장되지 않습니다 — 성경·심방인·기도제목 중 하나를 넣어 주세요'); return;
    }
    var arr = VISIT[x.i] || (VISIT[x.i] = []);
    if (k != null && !isNaN(k) && arr[k]) arr[k] = rec; else arr.push(rec);
    arr.sort(function (a, c) { return String(a.d).localeCompare(String(c.d)); });
    persist();
    closeDlg();
    refreshVisitSec();
    if (HH_MODE) { HH_MODE = false; S.modal = null; if (S.view === 'visit') renderVisit(); }
    toast('심방 기록을 저장했습니다');
  }
  function visitAskDelete(k) {
    var x = ROWS[S.modal];
    if (!x) return;
    var recs = (VISIT[x.i] || []).slice(0).sort(function (a, c) { return String(a.d).localeCompare(String(c.d)); });
    var r = recs[k];
    if (!r) return;
    openDlg('<h3>심방 기록 삭제</h3><p>' + esc(r.d || '날짜 없음') + (r.b ? ' · ' + esc(r.b) : '') +
      (r.t ? '<br>' + esc(r.t) : '') + '<br><br>이 기록을 지울까요?</p>' +
      '<div class="dlg-actions"><button class="primary" data-dlg="visitDelOk" data-k="' + k + '">삭제</button>' +
      '<button class="ghost" data-dlg="close">취소</button></div>');
  }
  function visitDoDelete(k) {
    var x = ROWS[S.modal];
    if (!x) return;
    var arr = (VISIT[x.i] || []).slice(0).sort(function (a, c) { return String(a.d).localeCompare(String(c.d)); });
    if (!arr[k]) { closeDlg(); return; }
    arr.splice(k, 1);
    if (arr.length) VISIT[x.i] = arr; else delete VISIT[x.i];
    persist();
    closeDlg();
    refreshVisitSec();
    toast('심방 기록을 지웠습니다');
  }

  /* ============================================================
     심방 관리 — 가정 묶음 · 이번 주 추천 5가정 · 가정별 기록
     · 심방 기록(VISIT)은 사람 단위, 기도제목·특수 사유(VMETA)는 가정 단위
     · 모든 자료는 이 기기 브라우저에만 저장되고 외부 공개 링크를 만들지 않는다
     ============================================================ */
  var VISIT_REASONS = ['입원', '수술', '실직', '새가족', '출산', '이사', '상(奠)', '기타'];
  var REASON_W = { '입원': 55, '수술': 50, '상(奠)': 50, '실직': 40, '새가족': 30, '출산': 25, '이사': 15, '기타': 15 };
  var HH_CACHE = null;
  var VSQ = '';
  var HH_MODE = false;
  var VC_TAB = 'status';   /* 심방관리 안의 두 화면 — 'status'(현황) · 'card'(📄 심방 교적부) */
  var PHOTO_VIEW = false;  /* 공동체 화면 — false(목록) · true(📷 사진으로 보기) */

  function cutText(t, n) {
    var x = String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
    if (x.length <= n) return x;
    return x.slice(0, n - 1).replace(/[\s,·:;\-]+$/, '') + '…';
  }
  function shortAddr(ad) {
    var s = String(ad || '');
    var m = s.match(/,\s*([^,]+?)\s*,\s*(CA|California)/i);
    if (m) return m[1];
    return cutText(s, 28);
  }
  function households() {
    if (HH_CACHE) return HH_CACHE;
    var map = {}, out = [];
    LIVE.forEach(function (x) {
      var key = x.mn ? ('h:' + x.mn) : ('m:' + x.i);
      var h = map[key];
      if (!h) { h = map[key] = { key: key, mn: x.mn || '', ids: [], members: [] }; out.push(h); }
      h.ids.push(x.i); h.members.push(x);
    });
    out.forEach(function (h) {
      h.members.sort(function (a, b) {
        var aa = a._age === '' ? -1 : +a._age, bb = b._age === '' ? -1 : +b._age;
        if (aa !== bb) return bb - aa;
        return a.i - b.i;
      });
      h.head = h.members[0];
      h.others = h.members.slice(1);
      h.title = h.others.length ? (h.head.n + ' 가정') : h.head.n;
      h.d = h.head.d || ''; h.g = h.head.g || ''; h.c = h.head.c || ''; h.ad = h.head.ad || '';
      h.minor = h.head._age !== '' && +h.head._age < 19;
      h._search = h.members.map(function (m) { return [m.n, m.ad, m.p1, m.p2, m.d, m.g, m.c].join(' '); }).join(' ');
    });
    HH_CACHE = out;
    return out;
  }
  function hhByKey(key) {
    var all = households();
    for (var i = 0; i < all.length; i++) if (all[i].key === key) return all[i];
    return null;
  }
  function hhLastVisit(h) {
    var best = '';
    h.ids.forEach(function (id) {
      var arr = VISIT[id] || [];
      for (var i = 0; i < arr.length; i++) {
        var d = String(arr[i] && arr[i].d || '');
        if (/^\d{4}-\d{2}-\d{2}$/.test(d) && d > best) best = d;
      }
      var vd = String((ROWS[id] && ROWS[id].vd) || '');
      if (/^\d{4}-\d{2}-\d{2}$/.test(vd) && vd > best) best = vd;
    });
    return best;
  }
  function hhVisitCount(h) {
    var n = 0;
    h.ids.forEach(function (id) { n += (VISIT[id] || []).length; });
    return n;
  }
  function daysSince(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return null;
    var p = iso.split('-');
    var a = Date.UTC(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate());
    var b = Date.UTC(+p[0], +p[1] - 1, +p[2]);
    return Math.round((a - b) / 86400000);
  }
  function hhMeta(key) {
    var m = VMETA[key];
    if (!m || typeof m !== 'object') m = VMETA[key] = {};
    if (!Array.isArray(m.reasons)) m.reasons = [];
    if (typeof m.prayer !== 'string') m.prayer = '';
    if (typeof m.note !== 'string') m.note = '';
    return m;
  }
  function visitStats() {
    var all = households(), over = 0, none = 0, bdayHh = 0, reasonHh = 0;
    var cm = TODAY.getMonth() + 1;
    all.forEach(function (h) {
      var last = hhLastVisit(h);
      if (!last) none++;
      else if (daysSince(last) >= 90) over++;
      if (h.members.some(function (m) { return m.b && +m.b.slice(5, 7) === cm; })) bdayHh++;
      var meta = VMETA[h.key];
      if (meta && ((meta.reasons || []).length)) reasonHh++;
    });
    return { hh: all.length, over90: over + none, none: none, bdayHh: bdayHh, reasonHh: reasonHh };
  }
  function recommendVisits(limit) {
    var out = [], cm = TODAY.getMonth() + 1;
    households().forEach(function (h) {
      if (h.minor) return;
      var last = hhLastVisit(h);
      var days = last ? daysSince(last) : null;
      if (days !== null && days <= 7) return;   /* 이번 주에 이미 다녀온 가정 */
      var meta = VMETA[h.key] || {};
      var reasons = (meta.reasons || []).slice();
      var score = 0, why = [];
      if (!last) { score += 90; why.push({ k: 'none', t: '미심방' }); }
      else if (days >= 90) { score += 60 + Math.min(days, 720) / 12; why.push({ k: 'over', t: days + '일 경과' }); }
      else if (days >= 60) { score += 18 + (days - 60) / 3; }
      var bd = h.members.filter(function (m) { return m.b && +m.b.slice(5, 7) === cm; });
      if (bd.length) {
        score += 40;
        var onDay = bd.some(function (m) { return +m.b.slice(8, 10) === TODAY.getDate(); });
        if (onDay) score += 12;
        why.push({ k: 'bday', t: onDay ? '오늘 생일' : ((+bd[0].b.slice(5, 7)) + '/' + (+bd[0].b.slice(8, 10)) + ' 생일') });
      }
      reasons.forEach(function (r) {
        score += (REASON_W[r] || 15);
        why.push({ k: 'risk', t: r });
      });
      if (!why.length) return;
      out.push({ h: h, score: score, why: why, days: days, last: last });
    });
    out.sort(function (a, b) { return (b.score - a.score) || String(a.last).localeCompare(String(b.last)); });
    return out.slice(0, limit);
  }
  function hhCardHTML(r) {
    var h = r.h;
    var meta = VMETA[h.key] || {};
    return '<div class="vs-card">' +
      '<div class="vs-top"><span class="vs-rank">' + r.rank + '</span><b>' + esc(h.title) + '</b>' +
        (h.others.length ? '<span class="vs-sub">' + esc(h.others.map(function (m) { return m.n; }).join(' · ')) + '</span>' : '') + '</div>' +
      '<div class="vs-meta">' + esc([h.c, h.d, h.g].filter(Boolean).join(' · ') || '공동체 미지정') + ' · ' +
        (r.last ? '최근 심방 ' + r.last + ' (' + r.days + '일 전)' : '심방 기록 없음') +
        (h.ad ? ' · ' + esc(shortAddr(h.ad)) : '') + '</div>' +
      '<div class="vs-why">' + r.why.map(function (w) { return '<span class="vs-b ' + w.k + '">' + esc(w.t) + '</span>'; }).join('') + '</div>' +
      ((meta.prayer || '').trim() ? '<div class="vs-memo">기도제목 · ' + esc(cutText(meta.prayer, 80)) + '</div>' : '') +
      '<div class="vs-acts"><button class="plink" data-act="hhAdd" data-k="' + h.key + '">심방 기록</button>' +
        '<button class="plink ghost" data-act="vcOpen" data-mid="' + h.head.i + '">교적부</button>' +
        '<button class="plink ghost" data-act="hhEdit" data-k="' + h.key + '">메모 · 사유</button>' +
        '<button class="plink ghost" data-act="hhOpen" data-m="' + h.head.i + '">상세</button></div></div>';
  }
  function renderVsResults() {
    var host = $('vsResults');
    if (!host) return;
    var q = nospace(VSQ || '');
    var list;
    if (q) {
      list = households().filter(function (h) { return nospace(h._search).indexOf(q) > -1; });
    } else {
      list = households().filter(function (h) {
        if (hhVisitCount(h) > 0) return true;
        var m = VMETA[h.key];
        return !!(m && ((m.reasons || []).length || String(m.prayer || '').trim() || String(m.note || '').trim()));
      });
      list.sort(function (a, b) { return String(hhLastVisit(b)).localeCompare(String(hhLastVisit(a))); });
    }
    if (!list.length) {
      host.innerHTML = '<p class="vs-empty">' + (q ? '찾는 가정이 없습니다.' : '아직 저장된 심방 기록이 없습니다. 위 추천에서 「심방 기록」을 눌러 시작하세요.') + '</p>';
      return;
    }
    var shown = list.slice(0, 60);
    host.innerHTML = '<div class="vs-rows">' + shown.map(function (h) {
      var last = hhLastVisit(h), days = last ? daysSince(last) : null, meta = VMETA[h.key] || {};
      var cnt = hhVisitCount(h);
      var tags = (meta.reasons || []).map(function (r) { return '<span class="vs-b risk">' + esc(r) + '</span>'; }).join('');
      return '<div class="vs-row"><div class="vs-rmain"><b>' + esc(h.title) + '</b>' +
        (h.others.length ? '<span class="vs-ssub">' + esc(h.others.map(function (m) { return m.n; }).join(' · ')) + '</span>' : '') +
        '<span class="vs-rmeta">' + esc([h.c, h.d, h.g].filter(Boolean).join(' · ') || '공동체 미지정') +
          ' · ' + (last ? '최근 심방 ' + last + ' (' + (days === 0 ? '오늘' : days + '일 전') + ')' : '심방 기록 없음') +
          (cnt ? ' · ' + cnt + '회' : '') + '</span>' +
        (String(meta.prayer || '').trim() ? '<span class="vs-rprayer">기도제목 · ' + esc(cutText(meta.prayer, 90)) + '</span>' : '') +
        '</div><div class="vs-rside">' + tags + '</div>' +
        '<div class="vs-racts"><button class="plink" data-act="hhAdd" data-k="' + h.key + '">심방 기록</button>' +
          '<button class="plink ghost" data-act="vcOpen" data-mid="' + h.head.i + '">교적부</button>' +
          '<button class="plink ghost" data-act="hhEdit" data-k="' + h.key + '">메모</button>' +
          '<button class="plink ghost" data-act="hhOpen" data-m="' + h.head.i + '">상세</button></div></div>';
    }).join('') + '</div>' +
      (list.length > shown.length ? '<p class="vs-more">' + nf(list.length - shown.length) + '가정 더 있습니다 — 이름·주소로 찾아보세요.</p>' : '');
  }
  function renderVisit() {
    var hostEl = $('v-visit');
    /* 📄 심방 교적부 — 작성·출력·보관함은 vcard.js 가 그립니다 */
    if (VC_TAB === 'card') {
      hostEl.innerHTML = vcTabsHTML() + '<div id="vcRoot"></div>';
      var root = document.getElementById('vcRoot');
      if (window.HarvesterVcard && root) window.HarvesterVcard.render(root);
      else if (root) root.innerHTML = '<p class="vc-empty">교적부 도구를 불러오지 못했습니다 — 화면을 새로 고쳐 주세요.</p>';
      return;
    }
    var recs = recommendVisits(5);
    var st = visitStats();
    var h = '<div class="sec-head"><h2>심방 관리</h2><p>가정별 기록 · 이번 주 추천</p></div>';
    h += '<div class="stat-grid">' +
      stat('전체 가정', nf(st.hh) + '<span class="u">가정</span>', '교인 ' + nf(TOTAL) + '명') +
      stat('90일 넘은 가정', nf(st.over90) + '<span class="u">가정</span>', '미심방 ' + nf(st.none) + ' 포함') +
      stat('이번 주 추천', recs.length + '<span class="u">가정</span>', '아래 목록') +
      stat('이번 달 생일 가정', nf(st.bdayHh) + '<span class="u">가정</span>', (TODAY.getMonth() + 1) + '월') +
      stat('특수 사유', nf(st.reasonHh) + '<span class="u">가정</span>', '입원·수술·실직 등') +
      '</div>';

    h += '<div class="card-panel" style="margin-top:14px"><div class="sec-head" style="margin:0 0 10px"><h2 style="font-size:17px">이번 주 심방 추천 ' + recs.length + '가정</h2><p>90일 경과 · 미심방 · 이번 달 생일 · 특수 사유</p></div>';
    if (!recs.length) {
      h += '<p class="vs-empty">추천할 가정이 없습니다. 모두 90일 안에 심방하셨고 특수 사유도 없습니다.</p>';
    } else {
      var groups = [], gmap = {};
      recs.forEach(function (r, i) {
        r.rank = i + 1;
        var gk = r.h.d || r.h.c || '구역 미지정';
        if (!gmap[gk]) { gmap[gk] = { k: gk, items: [] }; groups.push(gmap[gk]); }
        gmap[gk].items.push(r);
      });
      h += groups.map(function (g) {
        return '<div class="vs-group"><div class="vs-gh"><b>' + esc(g.k) + '</b><span>' + g.items.length + '가정</span></div>' +
          g.items.map(hhCardHTML).join('') + '</div>';
      }).join('');
    }
    h += '<p class="vs-note">추천은 이 기기의 심방 기록·생일·특수 사유로만 계산합니다. 다녀오신 뒤 「심방 기록」을 넣으면 다음 추천에서 빠집니다.</p></div>';

    h += '<div class="card-panel" style="margin-top:14px"><div class="sec-head" style="margin:0 0 10px"><h2 style="font-size:17px">가정별 심방 기록</h2><p>이 기기에만 저장</p></div>' +
      '<div class="vs-search"><input id="vsq" type="search" inputmode="search" placeholder="가정 이름 · 주소 · 전화로 찾기" aria-label="가정 찾기" value="' + esc(VSQ) + '">' +
      '<button class="plink ghost" data-act="vsAll">전체 가정</button></div>' +
      '<div id="vsResults"></div></div>';
    h += '<div class="footnote" style="margin-top:12px">심방 기록·기도제목·특수 사유는 이 기기 브라우저에만 저장되며, 상단 <b>[백업]</b> JSON에 함께 담깁니다. 교인 주소·병명·기도제목은 외부로 내보내지 않습니다(공개 링크를 만들지 않습니다).</div>';
    hostEl.innerHTML = vcTabsHTML() + h;
    renderVsResults();
  }
  /* 심방관리 안의 두 화면(현황 / 교적부) 고르는 줄 */
  function vcTabsHTML() {
    return '<div class="vcsub" role="tablist" aria-label="심방관리 화면 고르기">' +
      '<button type="button" role="tab" aria-selected="' + (VC_TAB !== 'card') + '" class="vcs' + (VC_TAB !== 'card' ? ' on' : '') + '" data-act="vcTab" data-k="status">심방 현황</button>' +
      '<button type="button" role="tab" aria-selected="' + (VC_TAB === 'card') + '" class="vcs' + (VC_TAB === 'card' ? ' on' : '') + '" data-act="vcTab" data-k="card">📄 심방 교적부</button>' +
      '</div>';
  }
  /* 교인 상세·심방 목록에서 곧바로 그 교인의 교적부로 채워 열기 */
  function openVcard(id) {
    if (modal.classList.contains('on')) closeMember();
    VC_TAB = 'card';
    if (S.view !== 'visit') setView('visit'); else renderVisit();
    if (window.HarvesterVcard) window.HarvesterVcard.open(id);
  }
  function hhAddVisit(key) {
    var h = hhByKey(key);
    if (!h) return;
    S.modal = h.head.i;
    HH_MODE = true;
    visitForm(null);
  }
  function hhForm(key) {
    var h = hhByKey(key);
    if (!h) return;
    var meta = hhMeta(key);
    openDlg('<h3>가정 메모 · 특수 사유</h3><p>' + esc(h.title) + (h.others.length ? ' (' + esc(h.others.map(function (m) { return m.n; }).join(', ')) + ')' : '') +
      ' · 저장한 내용은 이 기기 브라우저에만 보관됩니다.</p>' +
      '<div class="vs-reasons">' + VISIT_REASONS.map(function (r) {
        return '<label class="vs-rc"><input type="checkbox" value="' + esc(r) + '"' + (meta.reasons.indexOf(r) > -1 ? ' checked' : '') + '> ' + esc(r) + '</label>';
      }).join('') + '</div>' +
      '<div class="vform"><label>중보기도 제목<textarea id="hhPrayer" placeholder="예: 치료가 잘되어지고 가족이 함께 기도할 수 있도록">' + esc(meta.prayer || '') + '</textarea></label>' +
      '<label>심방 메모 (조심할 이야기 등)<textarea id="hhNote" placeholder="예: 병명은 직접 언급하지 않기, 둘째 자녀 진학 상담">' + esc(meta.note || '') + '</textarea></label></div>' +
      '<div class="dlg-actions"><button class="primary" data-dlg="hhSave" data-k="' + key + '">저장</button>' +
      '<button class="ghost" data-dlg="close">취소</button></div>');
  }
  function hhSave(key) {
    var meta = hhMeta(key);
    var boxes = dlgCard.querySelectorAll('.vs-reasons input[type="checkbox"]');
    var reasons = [];
    for (var i = 0; i < boxes.length; i++) if (boxes[i].checked) reasons.push(boxes[i].value);
    var p = document.getElementById('hhPrayer'), n = document.getElementById('hhNote');
    meta.reasons = reasons;
    meta.prayer = p ? String(p.value || '').trim() : '';
    meta.note = n ? String(n.value || '').trim() : '';
    if (!reasons.length && !meta.prayer && !meta.note) delete VMETA[key];
    persist();
    closeDlg();
    if (S.view === 'visit') renderVisit();
    toast('가정 메모를 저장했습니다');
  }

  /* ---------- events ---------- */
  function bind() {
    document.querySelectorAll('.tab').forEach(function (b) {
      b.addEventListener('click', function () { setView(b.dataset.tab); });
    });
    // search
    var tmr = null;
    qEl.addEventListener('input', function () {
      qClear.classList.toggle('on', !!qEl.value);
      clearTimeout(tmr);
      tmr = setTimeout(function () { S.q = qEl.value; applyFilters(); }, 130);
    });
    qClear.addEventListener('click', function () { qEl.value = ''; qClear.classList.remove('on'); S.q = ''; applyFilters(); qEl.focus(); });
    $('f-comm').addEventListener('change', function (e) { S.f.c = e.target.value; S.f.d = ''; S.f.g = ''; setMode('table', true); applyFilters(); });
    $('f-jd').addEventListener('change', function (e) { S.f.jd = e.target.value; applyFilters(); });
    $('f-photo').addEventListener('change', function (e) { S.f.photo = e.target.value; applyFilters(); });
    $('f-dist').addEventListener('change', function (e) { S.f.d = e.target.value; S.f.g = ''; applyFilters(); });
    $('f-grp').addEventListener('change', function (e) { S.f.g = e.target.value; setMode('table', true); applyFilters(); });
    $('f-role').addEventListener('change', function (e) { S.f.r = e.target.value; applyFilters(); });
    $('f-ct').addEventListener('change', function (e) { S.f.ct = e.target.value; applyFilters(); });
    $('f-sort').addEventListener('change', function (e) { S.sort = e.target.value; sortList(S.list); renderList(true); });
    $('onlyFav').addEventListener('click', function () {
      S.onlyFav = !S.onlyFav;
      this.setAttribute('aria-pressed', String(S.onlyFav));
      applyFilters();
    });
    $('resetF').addEventListener('click', function () {
      S.q = ''; qEl.value = ''; qClear.classList.remove('on');
      S.f = { c: '', jd: '', d: '', g: '', r: '', ct: '', photo: '' }; S.onlyFav = false; S.sort = 'name';
      $('f-sort').value = 'name'; $('onlyFav').setAttribute('aria-pressed', 'false');
      applyFilters();
    });
    // list interactions
    document.addEventListener('click', function (e) {
      var t = e.target;
      var fav = t.closest('[data-fav]');
      if (fav) { e.preventDefault(); e.stopPropagation(); toggleFav(fav.dataset.fav); return; }
      var delb = t.closest('[data-del]');
      if (delb) { e.preventDefault(); e.stopPropagation(); askDeleteMember(+delb.dataset.del); return; }
      var opnb = t.closest('[data-open]');
      if (opnb) { e.preventDefault(); openMember(+opnb.dataset.open); return; }
      var rstb = t.closest('[data-restore]');
      if (rstb) { e.preventDefault(); restorePerson(rstb.dataset.restore); return; }
      var dvchip = t.closest('[data-dvchip]');
      if (dvchip) { e.preventDefault(); var dvcard = dvchip.closest('.card'); if (dvcard && dvcard.dataset.id !== undefined) openMember(+dvcard.dataset.id, true); return; }
      var trow = t.closest('tr[data-id]');
      if (trow && !t.closest('button')) { openMember(+trow.dataset.id); return; }
      var card = t.closest('.card, .memo-card, .bday-row');
      if (card && card.dataset.id !== undefined) { openMember(+card.dataset.id); return; }
      if (card && card.dataset.m !== undefined) { openMember(+card.dataset.m); return; }
      var mbtn = t.closest('[data-m]');
      if (mbtn) { openMember(+mbtn.dataset.m); return; }
      var lmore = t.closest('#loadMore');
      if (lmore) { moreItems(); return; }
      var gc = t.closest('[data-gc]');
      if (gc) {
        var c = gc.dataset.gc;
        S.openC[c] = !S.openC[c]; renderGroups(); return;
      }
      var gd = t.closest('[data-gd]');
      if (gd) {
        var k = gd.dataset.gd;
        S.openD[k] = !S.openD[k]; renderGroups(); return;
      }
      var go = t.closest('[data-go]');
      if (go) {
        var p = go.dataset.go.split('|');
        S.f = { c: p[0] === '미지정' ? '__none__' : (p[0] || ''), jd: '', d: p[1] === '미지정' ? '__none__' : (p[1] || ''), g: p[2] === '미지정' ? '__none__' : (p[2] || ''), r: '', ct: '', photo: '' };
        S.q = ''; qEl.value = ''; qClear.classList.remove('on'); S.onlyFav = false;
        $('onlyFav').setAttribute('aria-pressed', 'false');
        S.mode = 'table'; setMode('table', true);
        setView('search'); applyFilters(); return;
      }
      var jdy = t.closest('[data-jdyear]');
      if (jdy) {
        setJdYear(JD_YEAR + (+jdy.dataset.jdyear || 0)); return;
      }
      var jd = t.closest('[data-jd]');
      if (jd) {
        var jk = jd.dataset.jd;
        S.openJ[jk] = !S.openJ[jk]; renderJd(); return;
      }
      var jdgo = t.closest('[data-jdgo]');
      if (jdgo) {
        S.f = { c: '', jd: jdgo.dataset.jdgo, d: '', g: '', r: '', ct: '', photo: '' };
        S.q = ''; qEl.value = ''; qClear.classList.remove('on'); S.onlyFav = false;
        $('onlyFav').setAttribute('aria-pressed', 'false');
        setView('search'); applyFilters(); return;
      }
      var jdp = t.closest('[data-jdprint]');
      if (jdp) {
        S.f = { c: '', jd: jdp.dataset.jdprint, d: '', g: '', r: '', ct: '', photo: '' };
        S.q = ''; qEl.value = ''; qClear.classList.remove('on'); S.onlyFav = false;
        $('onlyFav').setAttribute('aria-pressed', 'false');
        setView('search'); applyFilters();
        setTimeout(doPrint, 150); return;
      }
      var pf = t.closest('[data-photofilter]');
      if (pf) {
        S.f.photo = pf.dataset.photofilter;
        setView('search'); applyFilters(); return;
      }
      var mon = t.closest('[data-month]');
      if (mon) { S.month = +mon.dataset.month; renderBirth(); return; }
      // sheet / dialog actions
      var act = t.closest('[data-act]');
      if (act) {
        var a = act.dataset.act;
        if (a === 'addMember') { openMemberForm(null); return; }
        if (a === 'editMember') { openMemberForm(S.modal); return; }
        if (a === 'delMember') { askDeleteMember(S.modal); return; }
        if (a === 'restoreDel') { openDeletedList(); return; }
        if (a === 'modeCard') { setMode('card'); return; }
        if (a === 'modeTable') { setMode('table'); return; }
        if (a === 'closeSheet') { closeMember(); return; }
        if (a === 'visitAdd') { visitForm(null); return; }
        if (a === 'visitEdit') { visitForm(+act.dataset.k); return; }
        if (a === 'visitDel') { visitAskDelete(+act.dataset.k); return; }
        if (a === 'dvToVisit') { dvToVisit(+act.dataset.k, false); return; }
        if (a === 'dvToVisitAll') { dvToVisit(null, true); return; }
        if (a === 'scrollVisit') { scrollToVisitSec(); return; }
        if (a === 'visitPrint') { visitPrint(S.modal); return; }
        if (a === 'vcOpen') { openVcard(+act.dataset.mid); return; }
        if (a === 'vcTab') { VC_TAB = act.dataset.k === 'card' ? 'card' : 'status'; renderVisit(); return; }
        if (a === 'pvTab') { PHOTO_VIEW = act.dataset.k === 'photo'; renderGroups(); return; }
        if (a === 'toggleFav') { toggleFav(S.modal); return; }
        if (a === 'pickPhoto') { pickPhoto(S.modal); return; }
        if (a === 'delPhoto') { askDeletePhoto(S.modal); return; }
        if (a === 'photoMatch') { openPhotoMatch(); return; }
        if (a === 'photoSubs') { openPhotoSubs(); return; }
        if (a === 'backup') { openBackup(); return; }
        if (a === 'restore') { openRestore(); return; }
        if (a === 'print') {
          if (S.view === 'visit') {
            if (VC_TAB === 'card' && window.HarvesterVcard) window.HarvesterVcard.print();
            else visitPlanPrint();
          } else if (S.view === 'groups' && PHOTO_VIEW && window.HarvesterPhotoList) {
            window.HarvesterPhotoList.print();
          } else doPrint();
          return;
        }
        if (a === 'csv') { doCSV(); return; }
        if (a === 'ics') { exportBirthIcs(); return; }
        if (a === 'hhAdd') { hhAddVisit(act.dataset.k); return; }
        if (a === 'hhEdit') { hhForm(act.dataset.k); return; }
        if (a === 'hhOpen') { openMember(+act.dataset.m); return; }
        if (a === 'vsAll') { VSQ = ''; var qi = $('vsq'); if (qi) qi.value = ''; renderVsResults(); return; }
      }
      var d = t.closest('[data-dlg]');
      if (d) {
        var dk = d.dataset.dlg;
        if (dk === 'close') { HH_MODE = false; closeDlg(); return; }
        if (dk === 'pmpick') { if (MATCH) pickPhoto(MATCH.ids[MATCH.k]); return; }
        if (dk === 'pmskip') { if (MATCH) { MATCH.k++; renderMatch(); } return; }
        if (dk === 'photodel') {
          var did = S.modal;
          photoRemove(did, function () {
            closeDlg();
            refreshPhotoUI(did);
            toast('사진을 삭제했습니다');
          });
          return;
        }
        if (dk === 'download') {
          var txt = JSON.stringify(payload(), null, 2);
          var nm = '하베스터교적부_메모백업_' + ymd(new Date()) + '.json';
          if (downloadFile(nm, txt, 'application/json')) toast('백업 파일을 저장했습니다');
          else toast('저장할 수 없습니다 · 내용을 복사하세요');
          return;
        }
        if (dk === 'copy') { copyText(JSON.stringify(payload(), null, 2)); return; }
        if (dk === 'restore') { applyRestore(document.getElementById('restoreText').value); return; }
        if (dk === 'saveMember') { saveMemberForm(d.dataset.k === '' ? null : +d.dataset.k); return; }
        if (dk === 'delMemberOk') { doDeleteMember(+d.dataset.k); return; }
        if (dk === 'visitSave') { visitSave(d.dataset.k === '' ? null : +d.dataset.k); return; }
        if (dk === 'visitDelOk') { visitDoDelete(+d.dataset.k); return; }
        if (dk === 'hhSave') { hhSave(d.dataset.k); return; }
        if (dk === 'vtpdf') { if (VT_PDF) pdfSave(VT_PDF.blob, VT_PDF.name); return; }
        if (dk === 'subPinOk') {
          var pinEl = document.getElementById('subPinInput');
          var pin = pinEl ? String(pinEl.value || '').replace(/\s+/g, '') : '';
          if (!pin) { var pm = document.getElementById('subPinMsg'); if (pm) pm.textContent = '관리자 번호를 입력해 주세요.'; return; }
          tryOpenSubsWithPin(pin, false);
          return;
        }
        if (dk === 'subRetry') { openPhotoSubs(); return; }
        if (dk === 'subReload') { refreshSubs(); return; }
        if (dk === 'subBulk') { applyAutoSubs(); return; }
        if (dk === 'subApply') { applySubmission(d.dataset.sub, +d.dataset.row); return; }
        if (dk === 'subPick') { toggleSubSearch(d.dataset.sub); return; }
        if (dk === 'subChoose') { chooseSubRow(d.dataset.sub, +d.dataset.row); return; }
        if (dk === 'subDismiss') { dismissSub(d.dataset.sub); return; }
        if (dk === 'subLink') { copySubmitLink(); return; }
      }
    });
    document.addEventListener('input', function (e) {
      if (e.target.id === 'vsq') { VSQ = e.target.value; renderVsResults(); return; }
      if (e.target.id === 'subSearchInput') {
        var sid = e.target.dataset.sub;
        if (SUBS && SUBS.search && SUBS.search[sid]) SUBS.search[sid].q = e.target.value;
        var resEl = document.getElementById('subSearchRes');
        if (resEl) resEl.innerHTML = subSearchResultsHTML(e.target.value, sid);
        return;
      }
    });
    document.addEventListener('change', function (e) {
      if (e.target.id === 'jdYear') { setJdYear(e.target.value); return; }
      if (e.target.id === 'icsMonth') { ICS_MONTH = e.target.value === 'all' ? 'all' : +e.target.value; icsCountText(); return; }
      if (e.target.id === 'icsLunar') { ICS_LUNAR = !!e.target.checked; icsCountText(); return; }
      if (e.target.id === 'photoFile') {
        var pf = e.target.files && e.target.files[0];
        if (pf) savePhotoFile(pf);
        return;
      }
      if (e.target.id === 'restoreFile') {
        var f = e.target.files && e.target.files[0];
        if (!f) return;
        var rd = new FileReader();
        rd.onload = function () { document.getElementById('restoreText').value = String(rd.result || ''); toast('파일을 읽었습니다 · [복원 실행]을 누르세요'); };
        rd.readAsText(f, 'utf-8');
      }
    });
    // modal close
    modal.addEventListener('click', function (e) {
      if (e.target.closest('.modal-bg')) closeMember();
    });
    dlg.addEventListener('click', function (e) {
      if (e.target.closest('.dlg-bg')) closeDlg();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (dlg.classList.contains('on')) closeDlg();
        else if (modal.classList.contains('on')) closeMember();
      }
      if (e.key === 'Enter' && document.activeElement && document.activeElement.classList.contains('card')) {
        openMember(+document.activeElement.dataset.id);
      }
    });
    window.addEventListener('popstate', function () {
      if (modal.classList.contains('on')) closeMember(true);
    });
    // infinite scroll
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (ents) {
        ents.forEach(function (en) { if (en.isIntersecting && S.view === 'search' && S.shown < S.list.length) moreItems(); });
      }, { rootMargin: '600px' });
      var sentinel = document.createElement('div');
      sentinel.id = 'sentinel';
      sentinel.style.height = '1px';
      listEl.parentNode.appendChild(sentinel);
      io.observe(sentinel);
    }
  }

  /* ---------- init ---------- */
  var inited = false;
  function init() {
    if (inited) return;
    inited = true;
    applyOfficers();
    document.querySelector('.brand-text p b').textContent = nf(TOTAL);
    var totEls = document.querySelectorAll('[data-total]');
    for (var ti = 0; ti < totEls.length; ti++) totEls[ti].textContent = nf(TOTAL);
    updateDelBtn();
    var tb = document.querySelector('.tabbar');
    tb.innerHTML = TABS.map(function (t) {
      return '<button class="tab" role="tab" data-tab="' + t.id + '" aria-selected="' + (t.id === 'search') + '">' +
        icon(t.icon) + '<span class="lbl-full">' + t.label + '</span><span class="lbl-short">' + t.short + '</span>' +
        (t.id === 'memo' || t.id === 'birth' ? '<span class="tbadge"></span>' : '') + '</button>';
    }).join('');
    // role options
    buildFilterOptions();
    bind();
    if (window.HarvesterJdDocs) {
      window.HarvesterJdDocs.init({ toast: toast, openDlg: openDlg, ensurePdfLibs: ensurePdfLibs, isStandaloneApp: isStandaloneApp });
    }
    if (window.HarvesterVcard) {
      window.HarvesterVcard.init({
        esc: esc, toast: toast, openDlg: openDlg, closeDlg: closeDlg, icon: icon,
        ensurePdfLibs: ensurePdfLibs, isStandaloneApp: isStandaloneApp,
        pdfSave: pdfSave, pdfDownload: pdfDownload,
        rows: function () { return ROWS; },
        live: function () { return LIVE; },
        fam: function () { return FAM; },
        visit: function () { return VISIT; },
        jdName: function (m) { return (m && m._jd && m._jd !== 'nb' && JD_MAP[m._jd]) ? JD_MAP[m._jd].name : ''; }
      });
    }
    if (window.HarvesterPhotoList) {
      window.HarvesterPhotoList.init({
        esc: esc, toast: toast, openDlg: openDlg, closeDlg: closeDlg, icon: icon,
        ensurePdfLibs: ensurePdfLibs, isStandaloneApp: isStandaloneApp, pdfSave: pdfSave, pdfDownload: pdfDownload,
        households: function () { return households(); },
        photo: function (id) { return PHOTO[id] || ''; },
        rows: function () { return ROWS; }
      });
    }
    if (!storeOK) showStoreBanner();
    setMode(S.mode, true);
    updateTabBadges();
    applyFilters();
    var ba = $('builtAt');
    if (ba) ba.textContent = (window.__META__ && window.__META__.built) || ymd(new Date());
    // 사진(IndexedDB) 불러오기 — 다 읽으면 화면을 한 번 다시 그립니다
    photosLoad(function (ok) {
      PHOTO_LOADED = true;
      if (!ok && Object.keys(PHOTO).length === 0) {
        var st = $('storeBanner');
        if (st) { st.innerHTML = '이 브라우저에서는 사진 저장소(IndexedDB)를 열 수 없어 사진이 이번 화면에만 보입니다. 사진을 남기려면 상단 [사진 백업]으로 보관해 주세요.'; st.classList.add('on'); }
      }
      refreshAfterEdit();
      if (S.view === 'jd') renderJd();
      else if (S.view === 'stats') { STATS = null; renderStats(); }
    });
  }
  document.addEventListener('DOMContentLoaded', init);
  if (document.readyState !== 'loading') init();
})();
