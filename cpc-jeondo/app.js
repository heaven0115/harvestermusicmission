(function () {
  'use strict';

  /* ============================================================
     CPC 전체 전도회 — 세리토스장로교회
     전도회·청년부 명단(검색·수정·추가) + 전도회 양식 4종
     · 2026년(지난해) / 2027년(올해) 두 해의 연령 기준·담당교역자·회장단을
       각각 보관하고 ◀ ▶ 로 1년씩 옮겨 봅니다.
     · 교인 명단은 세리토스장로교회 교적부의 암호화 파일(../directory/*.enc.json)을
       여는 순간에만 이 브라우저에서 풀어 쓰고, 고친 내용만 이 기기에 저장합니다.
     ============================================================ */

  var BASE = (window.__ROWS__ || []).map(function (r) { return Object.assign({}, r); });
  var ROWS = [];
  var FAM = {};
  var TODAY = new Date();
  var THIS_YEAR = TODAY.getFullYear();
  var CHO = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
  var CHUNK = 80;
  var LS_OVR = 'cpc_jeondo_overrides_v1';
  var LS_UI = 'cpc_jeondo_ui_v1';
  var PHOTO = window.__PHOTOS__ || {};
  var YEARS = ['2026', '2027'];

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
  function ageOf(r, year) {
    if (!r.b) return '';
    var p = String(r.b).split('-'), y = +p[0], m = +p[1], d = +p[2];
    if (!y || !m || !d) return '';
    var Y = +(year || THIS_YEAR);
    var a;
    if (Y < THIS_YEAR) a = Y - y;
    else {
      a = TODAY.getFullYear() - y;
      var tm = TODAY.getMonth() + 1, td = TODAY.getDate();
      if (tm < m || (tm === m && td < d)) a--;
    }
    return a >= 0 && a < 130 ? a : '';
  }
  function birthText(r) {
    if (!r.b) return r.by ? r.by + '년생 <span class="em">(월·일 미상)</span>' : '<span class="em">미상</span>';
    var p = String(r.b).split('-');
    return p[0] + '년 ' + (+p[1]) + '월 ' + (+p[2]) + '일';
  }
  function birthPlain(r) {
    if (!r.b) return r.by ? r.by + '년생 · 월·일 미상' : '생년월일 미상';
    var p = String(r.b).split('-');
    return p[0] + '년 ' + (+p[1]) + '월 ' + (+p[2]) + '일';
  }
  function relClean(s) {
    return String(s || '').replace(/\s*의\s*/, ' · ').replace(/\s+/g, ' ').trim();
  }
  function icon(name) {
    var p = {
      star: '<path d="M12 3.6l2.6 5.5 6 .8-4.4 4.2 1.1 6-5.3-3-5.3 3 1.1-6L3.4 9.9l6-.8z"/>',
      chev: '<path d="M6 9l6 6 6-6"/>',
      left: '<path d="M15 6l-6 6 6 6"/>',
      right: '<path d="M9 6l6 6-6 6"/>',
      close: '<path d="M6 6l12 12M18 6L6 18"/>',
      check: '<path d="M4.5 12.5l4.5 4.5L19.5 6.5"/>',
      down: '<path d="M12 4v11"/><path d="M7.5 10.5L12 15l4.5-4.5"/><path d="M5 20h14"/>',
      up: '<path d="M12 20V9"/><path d="M7.5 13.5L12 9l4.5 4.5"/><path d="M5 4h14"/>',
      print: '<path d="M7 8V3h10v5"/><rect x="4" y="8" width="16" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
      csv: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6"/><path d="M9 17h6"/>',
      phone: '<path d="M6.5 3.5h3l1.6 4-2 1.4a12 12 0 0 0 5.9 5.9l1.4-2 4 1.6v3a2.5 2.5 0 0 1-2.7 2.5A16.5 16.5 0 0 1 4 6.2 2.5 2.5 0 0 1 6.5 3.5z"/>',
      sms: '<path d="M21 12a8 8 0 0 1-8 8H8l-4 2 1.2-4A8 8 0 1 1 21 12z"/>',
      mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M4 7l8 6 8-6"/>',
      map: '<path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/>',
      apple: '<path d="M15.5 3.5c0 1.4-.6 2.6-1.6 3.5-.9.8-2 1.3-3 1.2-.1-1.4.5-2.7 1.5-3.6 1-.9 2.4-1.4 3.1-1.1z"/><path d="M18.5 16.8c-.6 1.4-1.4 2.7-2.6 4-.9 1-1.7 1.4-2.6 1.3-.7 0-1.5-.2-2.3-.6-.8-.3-1.5-.5-2.1-.5-.7 0-1.4.2-2.2.5-.8.4-1.5.6-2 .6-.9 0-1.7-.5-2.6-1.5C-.1 17.6-.6 13.4 1 10.6c.8-1.4 2.1-2.5 3.6-2.6.8 0 1.7.3 2.8.7.9.3 1.4.5 1.8.5.3 0 .9-.2 1.9-.6 1.1-.4 2-.6 2.6-.5 1.8.2 3.2 1.1 4.1 2.6-1.6 1-2.4 2.4-2.3 4.2 0 1.4.6 2.6 1.6 3.4.3.2.5.4.8.5z"/>',
      users: '<path d="M16 19v-1.5a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4V19"/><circle cx="9" cy="7" r="3.4"/><path d="M22 19v-1.5a4 4 0 0 0-3-3.87"/><path d="M16.5 4.1a3.4 3.4 0 0 1 0 6.5"/>',
      doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M8 13h8"/><path d="M8 17h5"/>',
      empty: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'
    }[name] || '';
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  }

  /* ---------- 전도회 (연도별 연령 기준 · 담당교역자 · 후원선교사) ---------- */
  /* 2026 = 세리토스장로교회 교적부에 쓰던 지난해 기준, 2027 = 새 기준(올해) */
  var JD_DEFS = {
    '2026': [
      { k: 'youth', name: '청년부', short: '청년부', band: '만 19~34세', years: '1992~2007년생', memo: '기혼으로 표기된 분은 제1전도회' },
      { k: '1', name: '제1전도회', short: '1전도회', band: '~44세', years: '1981~1991년생', pastor: '구자경 목사', memo: '청년부 연령대 기혼자 포함' },
      { k: '2', name: '제2전도회', short: '2전도회', band: '45~49세', years: '1976~1980년생', pastor: '박석영 목사' },
      { k: '3', name: '제3전도회', short: '3전도회', band: '50~54세', years: '1971~1975년생', pastor: '유효석 목사' },
      { k: '4', name: '제4전도회', short: '4전도회', band: '55~59세', years: '1966~1970년생', pastor: '최용진 목사' },
      { k: '5', name: '제5전도회', short: '5전도회', band: '60~64세', years: '1961~1965년생', pastor: '유효석 목사' },
      { k: '6', name: '제6전도회', short: '6전도회', band: '65~69세', years: '1956~1960년생', pastor: '유효석 목사' },
      { k: '7', name: '제7전도회', short: '7전도회', band: '70~74세', years: '1951~1955년생', pastor: '최용진 목사' },
      { k: '8', name: '제8전도회', short: '8전도회', band: '75~79세', years: '1946~1950년생', pastor: '박석영 목사' },
      { k: '9', name: '제9전도회', short: '9전도회', band: '80세 이상', years: '1945년생 이전', pastor: '유연일 목사' },
      { k: 'cs', name: '교회학교·다음세대', short: '교회학교', band: '18세 이하', years: '2008년생 이후' },
      { k: 'nb', name: '생년월일 미상', short: '미상', band: '생일 미기재', years: '' }
    ],
    '2027': [
      { k: 'youth', name: '청년부', short: '청년부', band: '만 19~34세', years: '1993~2008년생', memo: '기혼으로 표기된 분은 제1전도회' },
      { k: '1', name: '제1전도회', short: '1전도회', band: '~44세', years: '~1982년생', pastor: '구자경 목사', sponsor: '이기제 선교사', memo: '청년부 연령대 기혼자 포함' },
      { k: '2', name: '제2전도회', short: '2전도회', band: '45~49세', years: '1977~1981년생', pastor: '강성진 전도사', sponsor: '안경숙 선교사' },
      { k: '3', name: '제3전도회', short: '3전도회', band: '50~54세', years: '1972~1976년생', pastor: '박석영 목사', sponsor: '안일권 목사' },
      { k: '4', name: '제4전도회', short: '4전도회', band: '55~59세', years: '1967~1971년생', pastor: '유효석 목사', sponsor: '장석창 선교사' },
      { k: '5', name: '제5전도회', short: '5전도회', band: '60~64세', years: '1962~1966년생', pastor: '박석영 목사', sponsor: '임바울 선교사' },
      { k: '6', name: '제6전도회', short: '6전도회', band: '65~69세', years: '1957~1961년생', pastor: '최용진 목사', sponsor: '이태후 선교사' },
      { k: '7', name: '제7전도회', short: '7전도회', band: '70~74세', years: '1952~1956년생', pastor: '임준성 목사', sponsor: '김용인 선교사' },
      { k: '8', name: '제8전도회', short: '8전도회', band: '75~79세', years: '1947~1951년생', pastor: '최용진 목사', sponsor: '김수환 선교사' },
      { k: '9', name: '제9전도회', short: '9전도회', band: '80세 이상', years: '~1946년생', pastor: '유효석 목사', sponsor: '김성민 선교사' },
      { k: 'cs', name: '교회학교·다음세대', short: '교회학교', band: '18세 이하', years: '2009년생~' },
      { k: 'nb', name: '생년월일 미상', short: '미상', band: '생일 미기재', years: '' }
    ]
  };
  /* 출생연도 경계 (그 해 1월 기준) */
  var JD_CUT = {
    '2026': { cs: 2008, youth: 1992, g1: 1981, g2: 1976, g3: 1971, g4: 1966, g5: 1961, g6: 1956, g7: 1951, g8: 1946 },
    '2027': { cs: 2009, youth: 1993, g1: 1982, g2: 1977, g3: 1972, g4: 1967, g5: 1962, g6: 1957, g7: 1952, g8: 1947 }
  };
  var JD_LIST = [];
  var JD_MAP = {};
  var OFF = {};

  function readOfficers() {
    var src = window.__OFFICERS__;
    if (!src) return;
    ['jd2026', 'jd2027'].forEach(function (key) {
      var node = src[key];
      if (!node) return;
      var rows = Array.isArray(node.rows) ? node.rows : (Array.isArray(node.groups) ? node.groups : []);
      var byKey = {};
      rows.forEach(function (r, i) {
        if (!r) return;
        var m = String(r.group || r.n || '').match(/(\d+)/);
        var k = m ? m[1] : String(i + 1);
        byKey[k] = {
          chair: String(r.chair || ''),
          vice: String(r.vice || '').replace(/\s*\r?\n\s*/g, ' · ').trim(),
          staff: String(r.staff || ''),
          clerk: String(r.clerk || ''),
          finance: String(r.finance || ''),
          pastor: String(r.pastor || ''),
          sponsor: String(r.sponsor || '')
        };
      });
      OFF[key.replace('jd', '')] = byKey;
    });
  }

  /* officers.enc.json 에 그 해 회장단이 아직 없으면, 이미 저장해 둔 전도회 양식(1. 임원명단)의
     그 해 이름을 그대로 이어받습니다. (암호문 우선 · 양식은 보조) */
  function readFormOfficers() {
    try {
      var raw = localStorage.getItem('cpc_jeondo_docs_v1') || localStorage.getItem('harvester_jd_docs_v1');
      if (!raw) return;
      var o = JSON.parse(raw);
      if (!o || !Array.isArray(o.groups)) return;
      var y = (String(o.title || '').match(/(20\d{2})/) || [])[1];
      if (!y || YEARS.indexOf(y) < 0) return;
      var box = OFF[y] || (OFF[y] = {});
      o.groups.forEach(function (g, i) {
        if (!g) return;
        var k = String(g.n || (i + 1));
        if (box[k]) return;
        var chair = String(g.chair || '').trim();
        var vice = String(g.vice || '').replace(/\s*\r?\n\s*/g, ' · ').trim();
        if (!chair && !vice) return;
        box[k] = { chair: chair, vice: vice, staff: '', clerk: '', finance: '', pastor: '', sponsor: '' };
      });
    } catch (e) {}
  }

  function gkey(year, k) { return year + '|' + k; }

  function buildGroups() {
    var year = S.year;
    var defs = JD_DEFS[year] || JD_DEFS['2027'];
    var list = defs.map(function (d) {
      return {
        k: d.k, name: d.name, short: d.short, band: d.band, years: d.years,
        pastor: d.pastor || '', sponsor: d.sponsor || '', memo: d.memo || '',
        chair: '', vice: '', staff: '', clerk: '', finance: ''
      };
    });
    Object.keys(OVR.groups || {}).forEach(function (gk) {
      var p = gk.split('|');
      if (p[0] !== year || !/^x/.test(p[1] || '')) return;
      var g = OVR.groups[gk] || {};
      list.push({
        k: p[1], name: g.name || '새 전도회', short: g.short || g.name || '새 전도회',
        band: g.band || '', years: g.years || '', pastor: g.pastor || '', sponsor: g.sponsor || '',
        memo: g.memo || '', chair: '', vice: '', staff: '', clerk: '', finance: ''
      });
    });
    var off = OFF[year] || {};
    list.forEach(function (d) {
      var o = off[d.k];
      if (o) {
        d.chair = o.chair; d.vice = o.vice; d.staff = o.staff; d.clerk = o.clerk; d.finance = o.finance;
        if (o.pastor && !d.pastor) d.pastor = o.pastor;
        if (o.sponsor && !d.sponsor) d.sponsor = o.sponsor;
      }
      var g = OVR.groups[gkey(year, d.k)];
      if (g && typeof g === 'object') {
        ['name', 'short', 'band', 'years', 'pastor', 'sponsor', 'memo', 'chair', 'vice', 'staff', 'clerk', 'finance'].forEach(function (f) {
          if (typeof g[f] === 'string') d[f] = g[f];
        });
      }
    });
    JD_LIST = list;
    JD_MAP = {};
    list.forEach(function (d) { JD_MAP[d.k] = d; });
  }

  function jdOf(r, year) {
    var c = JD_CUT[year] || JD_CUT['2027'];
    var y = r.b ? +String(r.b).slice(0, 4) : (r.by ? +r.by : 0);
    if (!y) return 'nb';
    if (y >= c.cs) return 'cs';
    if (y >= c.youth) return (r.mg === '기혼' || r.mg === '사별') ? '1' : 'youth';
    if (y >= c.g1) return '1';
    if (y >= c.g2) return '2';
    if (y >= c.g3) return '3';
    if (y >= c.g4) return '4';
    if (y >= c.g5) return '5';
    if (y >= c.g6) return '6';
    if (y >= c.g7) return '7';
    if (y >= c.g8) return '8';
    return '9';
  }

  /* ---------- 수정내역 (이 기기에만 저장) ---------- */
  var OVR = { v: 2, groups: {}, rows: {}, added: [], hidden: {} };
  function blankOvr() { return { v: 2, groups: {}, rows: {}, added: [], hidden: {} }; }
  function loadOvr() {
    try {
      var raw = localStorage.getItem(LS_OVR);
      if (!raw) return;
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return;
      OVR = {
        v: 2,
        groups: (o.groups && typeof o.groups === 'object' && !Array.isArray(o.groups)) ? o.groups : {},
        rows: (o.rows && typeof o.rows === 'object' && !Array.isArray(o.rows)) ? o.rows : {},
        added: Array.isArray(o.added) ? o.added.filter(function (a) { return a && typeof a === 'object'; }) : [],
        hidden: (o.hidden && typeof o.hidden === 'object') ? o.hidden : {}
      };
    } catch (e) { OVR = blankOvr(); }
  }
  var storeOK = true;
  function saveOvr() {
    try { localStorage.setItem(LS_OVR, JSON.stringify(OVR)); }
    catch (e) { storeOK = false; showStoreBanner(); }
  }
  function showStoreBanner() {
    var b = document.getElementById('storeBanner');
    if (b) b.classList.add('on');
  }

  /* ---------- 상태 ---------- */
  var S = { year: '2027', sub: 'cards', q: '', jd: '', sort: 'name', view: 'card', openJ: {}, shown: 0, list: [], modal: null };
  try {
    var ui = JSON.parse(localStorage.getItem(LS_UI) || 'null');
    if (ui && typeof ui === 'object') {
      if (ui.year && YEARS.indexOf(String(ui.year)) > -1) S.year = String(ui.year);
      if (ui.sub === 'cards' || ui.sub === 'list') S.sub = ui.sub;
      if (ui.view === 'card' || ui.view === 'table') S.view = ui.view;
      if (ui.sort) S.sort = ui.sort;
    }
  } catch (e) {}
  function saveUi() {
    try { localStorage.setItem(LS_UI, JSON.stringify({ year: S.year, sub: S.sub, view: S.view, sort: S.sort })); } catch (e) {}
  }

  /* ---------- 명단 재구성 ---------- */
  var FIELDS = ['n', 's', 'r', 'rs', 'rc', 'b', 'by', 'l', 'p1', 'p2', 'em', 'ad', 'c', 'd', 'g', 'ld', 'mn', 'sp', 'mg', 'hr', 'nt', 'inv', 'rt', 'rd', 'md', 'vd'];
  function mergeRow(r, o) {
    FIELDS.forEach(function (k) { if (o[k] !== undefined) r[k] = o[k]; });
    if (o._jd && typeof o._jd === 'object') r._jdOvr = o._jd;
  }
  function rebuild() {
    ROWS = BASE.map(function (r) { return Object.assign({}, r); });
    ROWS.forEach(function (r, i) {
      r.i = i;
      var o = OVR.rows[i];
      if (o) mergeRow(r, o);
      r._hidden = !!OVR.hidden[i];
    });
    (OVR.added || []).forEach(function (a) {
      var r = {};
      Object.keys(a).forEach(function (k) { if (k !== '_aid' && k !== 'i' && k !== '_jd') r[k] = a[k]; });
      r._aid = a._aid || ('a' + ROWS.length);
      r._added = true;
      r._jdOvr = (a._jd && typeof a._jd === 'object') ? a._jd : {};
      r.i = ROWS.length;
      ROWS.push(r);
    });
    indexAll();
  }
  function indexAll() {
    FAM = {};
    ROWS.forEach(function (r) {
      r._n = nospace(r.n);
      r._cho = chosung(String(r.n || ''));
      r._num = [r.p1, r.p2, r.mn, r.ad, r.b].map(digits).filter(Boolean).join('|');
      r._hay = [r.n, r.ad, r.sp, r.ld, r.c, r.d, r.g, r.rs, r.rc, r.em, r.mn, r.hr, r.inv, r.rt, r.nt]
        .map(nospace).filter(Boolean).join('\u0001');
      r._age = ageOf(r, S.year);
      var picked = r._jdOvr && r._jdOvr[S.year];
      r._jd = (picked && JD_MAP[picked]) ? picked : jdOf(r, S.year);
    });
    ROWS.forEach(function (x) {
      if (x.mn) { (FAM[x.mn] = FAM[x.mn] || []).push(x.i); }
    });
  }
  function liveRows() {
    return ROWS.filter(function (x) { return !x._hidden; });
  }
  function jdName(k) {
    if (!k || !JD_MAP[k]) return '전도회 미정';
    return JD_MAP[k].name;
  }
  function jdShort(k) {
    if (!k || !JD_MAP[k] || k === 'nb') return '';
    return JD_MAP[k].short;
  }

  var $ = function (id) { return document.getElementById(id); };
  var modal = $('memberModal'), mHead = modal.querySelector('.sheet-head'),
      mBody = modal.querySelector('.sheet-body'), mFoot = modal.querySelector('.sheet-foot');
  var dlg = $('dlg'), dlgCard = $('dlgCard');
  var qEl = $('q'), qClear = $('qclear'), listEl = $('list');

  function toast(msg) {
    var t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('on'); }, 2300);
  }
  function openDlg(html) { dlgCard.innerHTML = html; dlg.classList.add('on'); }
  function closeDlg() { dlg.classList.remove('on'); dlgCard.innerHTML = ''; }

  /* ============================================================
     연도 이동
     ============================================================ */
  function updateYearBar() {
    var y = +S.year;
    var prev = YEARS.indexOf(String(y - 1)) > -1;
    var next = YEARS.indexOf(String(y + 1)) > -1;
    var now = $('yearNow');
    if (now) now.textContent = S.year;
    var tag = $('yearTag');
    if (tag) tag.textContent = (y === 2027) ? '올해' : '지난해';
    var a1 = $('yearPrev'), a2 = $('yearNext');
    if (a1) { a1.disabled = !prev; a1.setAttribute('aria-disabled', String(!prev)); }
    if (a2) { a2.disabled = !next; a2.setAttribute('aria-disabled', String(!next)); }
    document.querySelectorAll('[data-year-set]').forEach(function (b) {
      var on = b.dataset.yearSet === S.year;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }
  function setYear(y) {
    y = String(y);
    if (YEARS.indexOf(y) < 0) return;
    if (y === S.year) return;
    S.year = y;
    saveUi();
    buildGroups();
    rebuild();
    buildJdFilter();
    renderJdCards();
    if (S.sub === 'list') applyFilters();
    updateYearBar();
    if (S.modal !== null) openMember(S.modal, 'view');
    toast(S.year + '년 기준으로 바꿨습니다');
  }

  /* ============================================================
     1. 전도회 카드
     ============================================================ */

  /* ---------- 1-1. 펼친 카드 안의 회원 정보 표 (수정 · 추가 · PDF/Word/인쇄) ---------- */
  var JDT = {};
  var TB_COLS = [
    { t: '번호', w: 480, a: 'center' },
    { t: '이름', w: 1500, a: 'left' },
    { t: '생년월일 · 나이', w: 1450, a: 'left' },
    { t: '연락처', w: 1950, a: 'left' },
    { t: '이메일', w: 1850, a: 'left' },
    { t: '공동체 · 교구 · 순', w: 1400, a: 'left' },
    { t: '주소', w: 2550, a: 'left' },
    { t: '배우자 · 메모', w: 2300, a: 'left' }
  ];
  var TB_COLS_JD = [
    { t: '번호', w: 480, a: 'center' },
    { t: '이름', w: 1450, a: 'left' },
    { t: '전도회', w: 1100, a: 'left' },
    { t: '생년월일 · 나이', w: 1400, a: 'left' },
    { t: '연락처', w: 1900, a: 'left' },
    { t: '이메일', w: 1750, a: 'left' },
    { t: '공동체 · 교구 · 순', w: 1350, a: 'left' },
    { t: '주소', w: 2350, a: 'left' },
    { t: '배우자 · 메모', w: 2200, a: 'left' }
  ];
  function tbColgroupHTML(cols) {
    var total = cols.reduce(function (a, c) { return a + (c.w || 0); }, 0) + 800 || 1;
    return '<colgroup>' + cols.map(function (c) {
      return '<col style="width:' + ((c.w || 0) / total * 100).toFixed(3) + '%">';
    }).join('') + '<col style="width:' + (800 / total * 100).toFixed(3) + '%"></colgroup>';
  }
  function jdtState(k) {
    if (!JDT[k]) JDT[k] = { q: '', sort: 'name' };
    return JDT[k];
  }
  function roleRank(x) {
    var r = String(x.rs || x.r || '');
    if (/목사/.test(r)) return 0;
    if (/강도사|전도사/.test(r)) return 1;
    if (/장로/.test(r)) return 2;
    if (/권사/.test(r)) return 3;
    if (/집사/.test(r)) return 4;
    if (/성도/.test(r)) return 5;
    return 9;
  }
  function sortJdRows(arr, mode) {
    var byName = function (a, b) { return String(a.n).localeCompare(String(b.n), 'ko'); };
    if (mode === 'age-desc') {
      arr.sort(function (a, b) { return (b._age === '' ? -1 : b._age) - (a._age === '' ? -1 : a._age) || byName(a, b); });
    } else if (mode === 'age-asc') {
      arr.sort(function (a, b) { return (a._age === '' ? 999 : a._age) - (b._age === '' ? 999 : b._age) || byName(a, b); });
    } else if (mode === 'role') {
      arr.sort(function (a, b) { return (roleRank(a) - roleRank(b)) || byName(a, b); });
    } else {
      arr.sort(byName);
    }
    return arr;
  }
  function jdTableMembers(k) {
    var st = jdtState(k);
    var toks = nospace(st.q).split(/\s+/).filter(Boolean);
    var arr = ROWS.filter(function (x) {
      return !x._hidden && x._jd === k && passes(x, toks);
    });
    return sortJdRows(arr, st.sort);
  }
  function tbBirthCell(x) {
    var txt = x.b ? String(x.b).replace(/-/g, '.') : (x.by ? x.by + '년생' : '');
    if (!txt) return '<span class="jdt-dash">-</span>';
    return '<span class="jdt-b">' + esc(txt) +
      (x.b && x.l === '음' ? '<i>음</i>' : '') +
      (x._age !== '' ? '<em>만 ' + x._age + '</em>' : '') + '</span>';
  }
  function tbRowHTML(x, i) {
    var tel = digits(x.p1 || x.p2 || '');
    var sex = [x.s, (x.rs || x.r)].filter(Boolean).join(' · ');
    var contact = '';
    if (x.p1 || x.p2) {
      contact = '<a href="tel:' + tel + '">' + esc(x.p1 || x.p2) + '</a>' +
        (tel ? '<a class="jdt-sms" href="sms:' + tel + '">문자</a>' : '') +
        (x.p1 && x.p2 ? '<span class="jdt-sub">' + esc(x.p2) + '</span>' : '');
    } else contact = '<span class="jdt-dash">-</span>';
    var com = [x.c, x.d, x.g].filter(Boolean);
    var extra = [];
    if (x.sp) extra.push('<span class="jdt-b">배우자 ' + esc(x.sp) + '</span>');
    if (x.nt) extra.push('<span class="jdt-note" title="' + esc(x.nt) + '">' + esc(x.nt) + '</span>');
    return '<tr data-r="' + x.i + '">' +
      '<td class="c-no">' + (i + 1) + '</td>' +
      '<td><button type="button" class="jdt-name" data-m="' + x.i + '">' + esc(x.n) + '</button>' +
        (sex ? '<span class="jdt-sub">' + esc(sex) + '</span>' : '') + '</td>' +
      '<td>' + tbBirthCell(x) + '</td>' +
      '<td>' + contact + '</td>' +
      '<td>' + (x.em ? '<a class="jdt-em" href="mailto:' + esc(x.em) + '" title="' + esc(x.em) + '">' + esc(x.em) + '</a>' : '<span class="jdt-dash">-</span>') + '</td>' +
      '<td>' + (com.length ? '<span class="jdt-b">' + esc(com.join(' · ')) + '</span>' : '<span class="jdt-dash">-</span>') + '</td>' +
      '<td>' + (x.ad ? '<span class="jdt-ad" title="' + esc(x.ad) + '">' + esc(x.ad) + '</span>' : '<span class="jdt-dash">-</span>') + '</td>' +
      '<td>' + (extra.length ? extra.join('') : '<span class="jdt-dash">-</span>') + '</td>' +
      '<td class="c-edit"><button type="button" class="jdt-edit" data-jtedit="' + x.i + '">수정</button></td>' +
    '</tr>';
  }
  function sortOptionsHTML(sel) {
    return [['name', '이름순'], ['age-desc', '나이 많은순'], ['age-asc', '나이 적은순'], ['role', '직분순']]
      .map(function (o) { return '<option value="' + o[0] + '"' + (sel === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('');
  }
  function tbEmptyHTML() {
    return '<tr><td colspan="9" class="jdt-empty">' + esc(S.year) + '년 기준 · 조건에 맞는 교인이 없습니다. 검색어를 지우거나 [＋ 회원 추가]로 넣어 주세요.</td></tr>';
  }
  function jdTableHTML(k) {
    var st = jdtState(k);
    var arr = jdTableMembers(k);
    var head = TB_COLS.map(function (c, i) { return '<th' + (i === 0 ? ' class="c-no"' : '') + '>' + esc(c.t) + '</th>'; }).join('') +
      '<th class="c-edit">수정</th>';
    var body = arr.length ? arr.map(function (x, i) { return tbRowHTML(x, i); }).join('') : tbEmptyHTML();
    return '<div class="jdtable-top">' +
        '<div class="jdtable-tools">' +
          '<div class="jdt-search">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>' +
            '<input type="search" data-jtq="' + esc(k) + '" value="' + esc(st.q) + '" placeholder="이름 · 전화 · 주소 빠른 검색" aria-label="' + esc(jdName(k)) + ' 회원 검색">' +
          '</div>' +
          '<label class="jdt-sort"><span>정렬</span><select data-jtsort="' + esc(k) + '">' + sortOptionsHTML(st.sort) + '</select></label>' +
          '<button type="button" class="jdt-add" data-jtadd="' + esc(k) + '">＋ 회원 추가</button>' +
        '</div>' +
        '<div class="jdtable-count" id="jdtc-' + esc(k) + '">' + nf(arr.length) + '명</div>' +
      '</div>' +
      '<div class="jdtable-io">' +
        '<span class="jdtable-iolbl">이 표 내보내기</span>' +
        '<button type="button" class="pdf" data-jtpdf="' + esc(k) + '">PDF 저장</button>' +
        '<button type="button" class="word" data-jtword="' + esc(k) + '">Word 저장</button>' +
        '<button type="button" data-jtprint="' + esc(k) + '">인쇄</button>' +
      '</div>' +
      '<div class="jdtable-wrap"><table class="jdtable">' + tbColgroupHTML(TB_COLS) + '<thead><tr>' + head + '</tr></thead>' +
        '<tbody id="jdtb-' + esc(k) + '">' + body + '</tbody></table></div>';
  }
  function renderJdTableBody(k) {
    var tb = document.getElementById('jdtb-' + k);
    if (!tb) return;
    var arr = jdTableMembers(k);
    tb.innerHTML = arr.length ? arr.map(function (x, i) { return tbRowHTML(x, i); }).join('') : tbEmptyHTML();
    var c = document.getElementById('jdtc-' + k);
    if (c) c.textContent = nf(arr.length) + '명';
  }

  /* ---------- 표 내보내기 (PDF · Word · 인쇄) ---------- */
  function tbCellPlain(x, i, withJd) {
    var sex = [x.s, (x.rs || x.r)].filter(Boolean).join('·');
    var birth = x.b ? String(x.b).replace(/-/g, '.') : (x.by ? x.by + '년생' : '');
    if (birth && x.b && x.l === '음') birth += ' (음)';
    var contact = [x.p1, x.p2].filter(Boolean).join('\n');
    var com = [x.c || '', [x.d, x.g].filter(Boolean).join(' · ')].filter(Boolean).join('\n');
    var extra = [x.sp ? '배우자 ' + x.sp : '', x.nt || ''].filter(Boolean).join('\n');
    var row = [
      String(i + 1),
      x.n + (sex ? '\n(' + sex + ')' : ''),
      birth + (birth && x._age !== '' ? '\n만 ' + x._age + '세' : ''),
      contact, x.em || '', com, x.ad || '', extra
    ];
    if (withJd) row.splice(2, 0, jdName(x._jd));
    return row;
  }
  function groupTableData(k) {
    var d = JD_MAP[k] || {};
    var arr = jdTableMembers(k);
    var q = jdtState(k).q.trim();
    var meta = [
      { label: '기준 연도', value: S.year + '년' },
      { label: '인원', value: nf(arr.length) + '명' }
    ];
    if (d.band) meta.push({ label: '연령 기준', value: d.band + (d.years ? ' (' + d.years + ')' : '') });
    if (d.pastor) meta.push({ label: '담당 교역자', value: d.pastor });
    if (d.sponsor) meta.push({ label: '후원선교사', value: d.sponsor });
    if (d.chair) meta.push({ label: '회장단', value: d.chair + (d.vice ? ' · 부회장 ' + d.vice : '') });
    if (q) meta.push({ label: '검색', value: q });
    return {
      title: (d.name || jdName(k)) + ' 명단',
      subtitle: '세리토스장로교회 · CPC 전체 전도회',
      meta: meta,
      columns: TB_COLS,
      rows: arr.map(function (x, i) { return tbCellPlain(x, i, false); }),
      filename: 'CPC_' + S.year + '_' + (d.short || d.name || jdName(k)) + '_명단'
    };
  }
  function listTableData() {
    var arr = S.list;
    var meta = [
      { label: '기준 연도', value: S.year + '년' },
      { label: '인원', value: nf(arr.length) + '명' }
    ];
    if (S.jd) meta.push({ label: '전도회', value: jdName(S.jd) });
    if (S.q.trim()) meta.push({ label: '검색', value: S.q.trim() });
    return {
      title: 'CPC 전체 전도회 명단',
      subtitle: '세리토스장로교회 · CPC 전체 전도회',
      meta: meta,
      columns: TB_COLS_JD,
      rows: arr.map(function (x, i) { return tbCellPlain(x, i, true); }),
      filename: 'CPC_' + S.year + '_' + (S.jd && JD_MAP[S.jd] ? JD_MAP[S.jd].short : '전체') + '_명단'
    };
  }
  function exportTable(kind, data) {
    if (!data || !data.rows.length) { toast('내보낼 교인이 없습니다'); return; }
    if (!window.HarvesterJdDocs || !window.HarvesterJdDocs.memberTable) { toast('출력 도구를 찾을 수 없습니다'); return; }
    window.HarvesterJdDocs.memberTable(kind, data);
  }

  function renderJdCards() {
    var counts = {};
    ROWS.forEach(function (x) { if (x._hidden) return; counts[x._jd] = (counts[x._jd] || 0) + 1; });
    var h = '';
    JD_LIST.forEach(function (d) {
      var n = counts[d.k] || 0;
      var open = !!S.openJ[d.k];
      h += '<div class="jdcard' + (open ? ' open' : '') + '">' +
        '<button type="button" class="jdhead" data-jd="' + esc(d.k) + '" aria-expanded="' + open + '">' +
          '<span class="jdrow1"><span class="jdname">' + esc(d.name) + '</span><span class="jdn">' + nf(n) + '명</span></span>' +
          '<span class="jdmeta">' + esc(d.band || '') + (d.years ? ' · ' + esc(d.years) : '') + '</span>' +
          (d.chair ? '<span class="jdmeta lead">회장 ' + esc(d.chair) + (d.vice ? ' · 부회장 ' + esc(d.vice) : '') + '</span>' : '') +
          (d.pastor ? '<span class="jdmeta lead">담당 ' + esc(d.pastor) + (d.sponsor ? ' · 후원 ' + esc(d.sponsor) : '') + '</span>' : '') +
          (d.memo ? '<span class="jdmeta memo">' + esc(d.memo) + '</span>' : '') +
          '<span class="chev">' + icon('chev') + '</span>' +
        '</button>';
      if (open) {
        h += '<div class="jdbody">' + jdTableHTML(d.k) +
          '<div class="jdactions">' +
            '<button type="button" class="pri" data-jdinfo="' + esc(d.k) + '">전도회 정보 수정</button>' +
            '<button type="button" data-jdlist="' + esc(d.k) + '">명단 보기</button>' +
            '<button type="button" data-jdprint="' + esc(d.k) + '">명단 인쇄</button>' +
            '<button type="button" data-jdcsv="' + esc(d.k) + '">CSV</button>' +
          '</div>' +
        '</div>';
      }
      h += '</div>';
    });
    $('jdGrid').innerHTML = h;
    $('jdCardsSub').textContent = S.year + '년 기준 · ' + JD_LIST.length + '개 전도회 · ' + nf(liveRows().length) +
      '명 · 연령 기준·담당교역자·회장단은 [전도회 정보 수정]에서 바꿉니다';
    var tot = document.querySelectorAll('[data-total]');
    for (var i = 0; i < tot.length; i++) tot[i].textContent = nf(liveRows().length);
  }

  /* ============================================================
     2. 명단 검색
     ============================================================ */
  function buildJdFilter() {
    var sel = $('f-jd');
    if (!sel) return;
    var counts = {};
    ROWS.forEach(function (x) { if (!x._hidden) counts[x._jd] = (counts[x._jd] || 0) + 1; });
    var h = '<option value="">전체 전도회 (' + nf(liveRows().length) + ')</option>';
    JD_LIST.forEach(function (d) {
      h += '<option value="' + esc(d.k) + '">' + esc(d.name) + ' (' + nf(counts[d.k] || 0) + ')</option>';
    });
    sel.innerHTML = h;
    if (S.jd && !JD_MAP[S.jd]) S.jd = '';
    sel.value = S.jd;
  }

  function sortRows(arr) {
    var order = {};
    JD_LIST.forEach(function (d, i) { order[d.k] = i; });
    if (S.sort === 'age-desc') {
      arr.sort(function (a, b) { return (b._age === '' ? -1 : b._age) - (a._age === '' ? -1 : a._age) || String(a.n).localeCompare(String(b.n), 'ko'); });
    } else if (S.sort === 'age-asc') {
      arr.sort(function (a, b) { return (a._age === '' ? 999 : a._age) - (b._age === '' ? 999 : b._age) || String(a.n).localeCompare(String(b.n), 'ko'); });
    } else if (S.sort === 'jd') {
      arr.sort(function (a, b) { return (order[a._jd] - order[b._jd]) || String(a.n).localeCompare(String(b.n), 'ko'); });
    } else {
      arr.sort(function (a, b) { return String(a.n).localeCompare(String(b.n), 'ko'); });
    }
    return arr;
  }

  function passes(x, toks) {
    for (var i = 0; i < toks.length; i++) {
      var t = toks[i];
      var ok = x._n.indexOf(t) > -1 || x._cho.indexOf(t) > -1;
      if (!ok && /^[0-9]+$/.test(t)) ok = x._num.indexOf(t) > -1;
      if (!ok) ok = (x._hay || '').indexOf(t) > -1;
      if (!ok) return false;
    }
    return true;
  }

  function filterNote() {
    var p = [S.year + '년 기준'];
    if (S.q.trim()) p.push('검색: ' + S.q.trim());
    if (S.jd) p.push(jdName(S.jd));
    return '(' + p.join(' · ') + ')';
  }

  function applyFilters() {
    var toks = nospace(S.q).split(/\s+/).filter(Boolean);
    var arr = ROWS.filter(function (x) {
      if (x._hidden) return false;
      if (S.jd && x._jd !== S.jd) return false;
      return passes(x, toks);
    });
    sortRows(arr);
    S.list = arr;
    S.shown = 0;
    $('resCount').textContent = nf(arr.length);
    $('resNote').textContent = filterNote();
    listEl.hidden = S.view !== 'card';
    $('rtablewrap').hidden = S.view !== 'table';
    renderList(true);
    renderTable();
  }

  function cardHTML(x) {
    var tel = x.p1 || x.p2 || '';
    var rel = [];
    if (x.c) rel.push(esc(x.c));
    if (x.d) rel.push(esc(x.d));
    if (x.g) rel.push(esc(x.g));
    var relTxt = rel.length ? rel.join('<span class="dot-sep">·</span>') : '<span class="unassigned">공동체 미지정</span>';
    var js = jdShort(x._jd);
    if (js) relTxt += '<span class="jd-sub">' + esc(js) + '</span>';
    var chips = '';
    if (x._added) chips += '<span class="chip fam">직접 추가</span>';
    if (x._jdOvr && x._jdOvr[S.year]) chips += '<span class="chip memo">전도회 지정</span>';
    if (x.nt) chips += '<span class="chip bday">메모</span>';
    return '<article class="card" data-id="' + x.i + '" role="button" tabindex="0" aria-label="' + esc(x.n) + ' 상세 보기">' +
      (PHOTO[x.i] ? '<span class="card-av"><img src="' + PHOTO[x.i] + '" alt="' + esc(x.n) + ' 사진" loading="lazy"></span>' : '') +
      '<div class="card-main">' +
        '<div class="card-top"><span class="nm">' + esc(x.n) + '</span>' +
          (x.rs ? '<span class="role-b">' + esc(x.rs) + '</span>' : '') +
          (x.s ? '<span class="sex-b">' + esc(x.s) + '</span>' : '') +
          (x._age !== '' ? '<span class="age-t">만 ' + x._age + ' 세</span>' : '') +
        '</div>' +
        '<div class="card-sub">' + relTxt + '</div>' +
        (tel ? '<div class="card-tel">' + esc(tel) + '</div>'
             : (x.ad ? '<div class="card-addr">' + esc(x.ad) + '</div>' : '')) +
        (chips ? '<div class="card-chips">' + chips + '</div>' : '') +
      '</div>' +
    '</article>';
  }
  function emptyHTML(title, msg) {
    return '<div class="empty">' + icon('empty') + '<strong>' + esc(title) + '</strong><p>' + msg + '</p></div>';
  }
  function renderList(reset) {
    if (S.view !== 'card') { listEl.innerHTML = ''; return; }
    if (reset) { listEl.innerHTML = ''; S.shown = 0; clearFooter(); }
    if (!S.list.length) {
      listEl.innerHTML = emptyHTML('검색 결과가 없습니다', '이름·초성(ㄱㅌㅎ)·전화번호·주소·메모로 다시 찾아보세요.<br>전도회를 <b>전체</b>로 바꾸면 모두 보입니다.');
      clearFooter();
      return;
    }
    var end = Math.min(S.shown + CHUNK, S.list.length);
    var html = '';
    for (var k = S.shown; k < end; k++) html += cardHTML(S.list[k]);
    listEl.insertAdjacentHTML('beforeend', html);
    S.shown = end;
    updateFooter();
  }
  function moreItems() { if (S.shown < S.list.length) renderList(false); }
  function clearFooter() {
    var a = $('loadMore'); if (a) a.remove();
    var b = $('listEnd'); if (b) b.remove();
  }
  function updateFooter() {
    clearFooter();
    if (!S.list.length) return;
    if (S.shown < S.list.length) {
      listEl.insertAdjacentHTML('afterend', '<button type="button" class="loadmore" id="loadMore">더 보기 · ' + nf(S.list.length - S.shown) + '명 남음</button>');
    } else if (S.list.length > CHUNK) {
      listEl.insertAdjacentHTML('afterend', '<div class="list-end" id="listEnd">' + nf(S.list.length) + '명 모두 표시했습니다</div>');
    }
  }
  function renderTable() {
    var t = $('rtable');
    if (!t) return;
    var rows = S.list.slice(0, 400);
    var h = '<thead><tr><th>이름</th><th>직분</th><th>생년월일</th><th>나이</th><th>전도회 (' + S.year + ')</th><th>연락처</th><th>주소</th><th>메모</th></tr></thead><tbody>';
    if (!rows.length) {
      h += '<tr><td colspan="8" style="text-align:center;color:#8A968F">표시할 교인이 없습니다.</td></tr>';
    } else {
      rows.forEach(function (x) {
        h += '<tr data-r="' + x.i + '">' +
          '<td><b>' + esc(x.n) + '</b></td>' +
          '<td>' + esc(x.rs || '') + '</td>' +
          '<td>' + esc(x.b ? x.b : (x.by ? x.by + '년생' : '')) + '</td>' +
          '<td>' + (x._age !== '' ? '만 ' + x._age : '') + '</td>' +
          '<td>' + esc(jdName(x._jd)) + '</td>' +
          '<td>' + esc(x.p1 || x.p2 || '') + '</td>' +
          '<td class="addr">' + esc(x.ad || '') + '</td>' +
          '<td>' + esc(x.nt || '') + '</td>' +
        '</tr>';
      });
    }
    h += '</tbody>';
    t.innerHTML = h;
  }

  /* ============================================================
     3. 교인 상세 · 수정 · 추가
     ============================================================ */
  function kvRow(label, val) {
    if (val === '' || val == null) return '';
    return '<dt>' + esc(label) + '</dt><dd>' + val + '</dd>';
  }

  function openMember(id, mode) {
    var x = ROWS[id];
    if (!x) return;
    S.modal = id;
    if (mode === 'edit') renderMemberEdit(x);
    else renderMemberView(x);
    modal.classList.add('on');
    document.body.style.overflow = 'hidden';
    var body = modal.querySelector('.sheet-body');
    if (body) body.scrollTop = 0;
  }
  function closeMember() {
    modal.classList.remove('on');
    document.body.style.overflow = '';
    S.modal = null;
  }

  function renderMemberView(x) {
    var tel = digits(x.p1 || x.p2 || '');
    var mapsQ = encodeURIComponent(x.ad || x.n);
    var famIds = (FAM[x.mn] || []).filter(function (f) { return f !== x.i && !ROWS[f]._hidden; });
    var d = JD_MAP[x._jd];
    var kv1 = kvRow('전도회 (' + S.year + '년)', '<b>' + esc(jdName(x._jd)) + '</b>' +
        (d ? ' <span class="jd-meta">(' + esc(d.band) + (d.years ? ' · ' + esc(d.years) : '') + ')</span>' : '')) +
      kvRow('공동체', x.c ? esc(x.c) : '<span class="em">미지정</span>') +
      kvRow('교구', x.d ? esc(x.d) : '<span class="em">미지정</span>') +
      kvRow('순', x.g ? esc(x.g) : '<span class="em">미지정</span>') +
      kvRow('순장', x.ld ? esc(x.ld) : '<span class="em">미지정</span>');
    var kv2 = kvRow('성별', esc(x.s || '미상')) +
      kvRow('직분', (x.rs || x.r) ? esc(x.rs || x.r) : '<span class="em">없음</span>') +
      kvRow('생년월일', birthText(x) + (x.b ? ' <span class="em">(' + esc(x.l || '양') + '력)</span>' : '')) +
      kvRow('나이 (' + S.year + '년)', x._age !== '' ? '만 ' + x._age + ' 세' : '<span class="em">미상</span>') +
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
      kvRow('기타사항', x.nt ? esc(x.nt) : '');
    var famHTML = famIds.length ? '<div class="fam">' + famIds.map(function (fid) {
      var f = ROWS[fid];
      return '<button type="button" class="fam-btn" data-m="' + fid + '">' +
        '<span class="fmain"><span class="fname">' + esc(f.n) +
          (f.rs ? '<span class="role-b">' + esc(f.rs) + '</span>' : '') +
          (f._age !== '' ? '<span class="age-t">만 ' + f._age + ' 세</span>' : '') +
        '</span><span class="frel">' + esc(relClean(f.hr) || (f.sp ? '배우자 ' + f.sp : '')) +
          (f.p1 ? ' · ' + esc(f.p1) : '') + '</span></span>' +
        '<span class="fgo">' + icon('chev') + '</span></button>';
    }).join('') + '</div>'
      : '<p style="font-size:14px;color:#8A968F;font-weight:600">같은 헌금번호로 묶인 가족이 없습니다.</p>';

    mHead.innerHTML =
      '<div class="pbox"><div class="pav' + (PHOTO[x.i] ? ' has-img' : '') + '">' +
        (PHOTO[x.i] ? '<img src="' + PHOTO[x.i] + '" alt="' + esc(x.n) + ' 사진">' : '<span class="pini">' + esc(String(x.n).slice(0, 1)) + '</span>') +
      '</div></div>' +
      '<div class="ht"><h2>' + esc(x.n) + (x.rs ? '<span class="role-b">' + esc(x.rs) + '</span>' : '') +
        '<span class="jd-b' + (x._jd === 'nb' ? ' none' : '') + '">' + esc(jdName(x._jd)) + '</span>' +
        '<span class="yr-b">' + esc(S.year) + '</span>' +
        (x._added ? '<span class="jd-b">직접 추가</span>' : '') + '</h2>' +
      '<div class="hsub">' + (x.s ? esc(x.s) + ' · ' : '') +
        (x._age !== '' ? '만 ' + x._age + ' 세 · ' : '') +
        (x.c ? esc(x.c) : '공동체 미지정') +
        (x.d ? ' · ' + esc(x.d) : '') + (x.g ? ' · ' + esc(x.g) : '') +
      '</div></div>' +
      '<button type="button" class="sheet-close" data-act="closeSheet" aria-label="닫기">' + icon('close') + '</button>';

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
      '<div class="kvsec"><h3>가족 ' + (famIds.length + 1) + '명</h3>' + famHTML + '</div>';

    mFoot.innerHTML =
      '<button type="button" class="fbtn primary" data-act="editMember">' + icon('doc') + '수정</button>' +
      (x._added
        ? '<button type="button" class="fbtn" data-act="delAdded" style="color:#B4453B">추가한 교인 삭제</button>'
        : '<button type="button" class="fbtn" data-act="hideMember" style="color:#B4453B">목록에서 숨기기</button>') +
      '<button type="button" class="fbtn" data-act="closeSheet">닫기</button>';
  }

  function field(label, id, val, opts) {
    opts = opts || {};
    var inner = opts.area
      ? '<textarea id="' + id + '" rows="' + (opts.rows || 2) + '">' + esc(val || '') + '</textarea>'
      : '<input id="' + id + '" type="text" value="' + esc(val || '') + '"' + (opts.ph ? ' placeholder="' + esc(opts.ph) + '"' : '') +
        (opts.inputmode ? ' inputmode="' + opts.inputmode + '"' : '') + '>';
    return '<label class="edf' + (opts.wide ? ' wide' : '') + '"><span>' + esc(label) + '</span>' + inner + '</label>';
  }
  function selectField(label, id, val, optsHtml) {
    return '<label class="edf"><span>' + esc(label) + '</span><select id="' + id + '">' + optsHtml + '</select></label>';
  }
  function jdOptions(sel) {
    var h = '<option value="">자동 (' + S.year + '년 생년월일 기준)</option>';
    JD_LIST.forEach(function (d) {
      h += '<option value="' + esc(d.k) + '"' + (sel === d.k ? ' selected' : '') + '>' + esc(d.name) + '</option>';
    });
    return h;
  }
  function sexOptions(sel) {
    return ['남', '여', '미상'].map(function (s) {
      return '<option value="' + s + '"' + (sel === s ? ' selected' : '') + '>' + s + '</option>';
    }).join('');
  }
  function lunarOptions(sel) {
    return ['양', '음'].map(function (s) {
      return '<option value="' + s + '"' + (sel === s ? ' selected' : '') + '>' + s + '력</option>';
    }).join('');
  }
  function mgOptions(sel) {
    return ['', '미혼', '기혼', '사별'].map(function (s) {
      return '<option value="' + s + '"' + (sel === s ? ' selected' : '') + '>' + (s || '—') + '</option>';
    }).join('');
  }

  function renderMemberEdit(x) {
    var jdSel = (x._jdOvr && x._jdOvr[S.year]) || '';
    mHead.innerHTML =
      '<div class="ht"><h2>' + esc(x.n) + ' <span class="jd-b">수정</span></h2>' +
      '<div class="hsub">' + esc(S.year) + '년 기준 · 고친 내용은 이 기기 브라우저에만 저장됩니다</div></div>' +
      '<button type="button" class="sheet-close" data-act="closeSheet" aria-label="닫기">' + icon('close') + '</button>';
    mBody.innerHTML =
      '<div class="edform">' +
        '<div class="edgrid">' +
          field('이름', 'e_n', x.n) +
          selectField('성별', 'e_s', x.s, sexOptions(x.s || '미상')) +
        '</div>' +
        '<div class="edgrid">' +
          field('직분', 'e_rs', x.rs || x.r || '', { ph: '예: 집사 · 권사 · 장로 · 목사' }) +
          selectField('소속 전도회 (' + S.year + '년)', 'e_jd', jdSel, jdOptions(jdSel)) +
        '</div>' +
        '<div class="edgrid">' +
          field('생년월일', 'e_b', x.b || '', { ph: '1990-05-04 · 연도만 1990', inputmode: 'text' }) +
          selectField('음양력', 'e_l', x.l || '양', lunarOptions(x.l || '양')) +
        '</div>' +
        '<div class="edgrid">' +
          field('연락처 1', 'e_p1', x.p1 || '', { inputmode: 'text' }) +
          field('연락처 2', 'e_p2', x.p2 || '', { inputmode: 'text' }) +
        '</div>' +
        field('이메일', 'e_em', x.em || '', { wide: true, inputmode: 'email' }) +
        field('주소', 'e_ad', x.ad || '', { area: true, rows: 2 }) +
        '<div class="edgrid">' +
          field('공동체', 'e_c', x.c || '', { ph: '믿음공동체' }) +
          field('교구', 'e_d', x.d || '', { ph: '1교구' }) +
        '</div>' +
        '<div class="edgrid">' +
          field('순', 'e_g', x.g || '', { ph: '1순' }) +
          field('순장', 'e_ld', x.ld || '') +
        '</div>' +
        '<div class="edgrid">' +
          field('헌금번호 (가족 묶음)', 'e_mn', x.mn || '', { inputmode: 'numeric' }) +
          field('배우자', 'e_sp', x.sp || '') +
        '</div>' +
        '<div class="edgrid">' +
          selectField('결혼', 'e_mg', x.mg || '', mgOptions(x.mg || '')) +
          field('신앙세대주 관계', 'e_hr', x.hr || '', { ph: '예: 아버지 · 본인' }) +
        '</div>' +
        field('메모', 'e_nt', x.nt || '', { area: true, rows: 3, wide: true, ph: '이 교인에 대한 메모 (명단·인쇄에 함께 나옵니다)' }) +
        '<p class="ednote">생년월일을 고치면 ' + esc(S.year) + '년 기준으로 전도회가 다시 정해집니다. [소속 전도회]를 직접 고르면 ' + esc(S.year) + '년에는 그 전도회로 고정됩니다(다른 해는 따로 정합니다).</p>' +
      '</div>';
    mFoot.innerHTML =
      '<button type="button" class="fbtn primary" data-act="saveMember">저장</button>' +
      '<button type="button" class="fbtn" data-act="cancelEdit">취소</button>';
  }

  function v(id) { var el = $(id); return el ? el.value : ''; }

  function saveMemberEdit() {
    var id = S.modal;
    var x = ROWS[id];
    if (!x) return;
    var name = v('e_n').trim();
    if (!name) { toast('이름을 입력해 주세요'); return; }
    var b = v('e_b').trim();
    var by = '';
    if (/^\d{4}$/.test(b)) { by = b; b = ''; }
    else if (b) {
      b = b.replace(/[./]/g, '-').replace(/[^0-9-]/g, '');
      var m = b.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
      if (m) b = m[1] + '-' + pad(+m[2]) + '-' + pad(+m[3]);
      else { toast('생년월일은 1990-05-04 또는 1990 형식으로 적어 주세요'); return; }
    }
    var jdPick = v('e_jd');
    var jdMap = Object.assign({}, (x._jdOvr || {}));
    if (jdPick) jdMap[S.year] = jdPick; else delete jdMap[S.year];

    var roleVal = v('e_rs').trim();
    var patch = {
      n: name,
      s: v('e_s'),
      rs: roleVal,
      b: b,
      by: by,
      l: v('e_l'),
      p1: v('e_p1').trim(),
      p2: v('e_p2').trim(),
      em: v('e_em').trim(),
      ad: v('e_ad').trim(),
      c: v('e_c').trim(),
      d: v('e_d').trim(),
      g: v('e_g').trim(),
      ld: v('e_ld').trim(),
      mn: v('e_mn').trim(),
      sp: v('e_sp').trim(),
      mg: v('e_mg'),
      hr: v('e_hr').trim(),
      nt: v('e_nt').trim()
    };
    if (x._added) {
      var rec = Object.assign({}, patch, { r: roleVal, _aid: x._aid, _jd: jdMap });
      var found = false;
      for (var i = 0; i < OVR.added.length; i++) {
        if (OVR.added[i]._aid === x._aid) { OVR.added[i] = rec; found = true; break; }
      }
      if (!found) OVR.added.push(rec);
    } else {
      var base = BASE[id] || {};
      var diff = {};
      Object.keys(patch).forEach(function (k) {
        var val = patch[k];
        var old = base[k] == null ? '' : String(base[k]);
        if (String(val) !== old) diff[k] = val;
      });
      if (diff.rs !== undefined) diff.r = roleVal;
      if (Object.keys(jdMap).length) diff._jd = jdMap;
      if (Object.keys(diff).length) OVR.rows[id] = diff;
      else delete OVR.rows[id];
    }
    saveOvr();
    rebuild();
    buildJdFilter();
    renderJdCards();
    if (S.sub === 'list') applyFilters();
    openMember(id, 'view');
    toast('저장했습니다');
  }

  function hideMember() {
    var id = S.modal;
    var x = ROWS[id];
    if (!x) return;
    if (!window.confirm('「' + x.n + '」 님을 이 목록에서 숨길까요?\n(명단·인쇄에서 빠집니다. [수정내역 보기]에서 되살릴 수 있습니다.)')) return;
    OVR.hidden[id] = 1;
    saveOvr();
    rebuild();
    buildJdFilter();
    renderJdCards();
    if (S.sub === 'list') applyFilters();
    closeMember();
    toast('목록에서 숨겼습니다 · 수정내역에서 되살릴 수 있습니다');
  }
  function delAdded() {
    var id = S.modal;
    var x = ROWS[id];
    if (!x || !x._added) return;
    if (!window.confirm('「' + x.n + '」 님은 이 앱에서 직접 추가한 교인입니다. 삭제할까요?')) return;
    OVR.added = OVR.added.filter(function (a) { return a._aid !== x._aid; });
    saveOvr();
    rebuild();
    buildJdFilter();
    renderJdCards();
    if (S.sub === 'list') applyFilters();
    closeMember();
    toast('삭제했습니다');
  }

  function addMemberForm(pick) {
    var jdSel = pick || S.jd || '';
    openDlg('<h3>' + (pick ? esc(jdName(pick)) + ' · 교인 추가' : '교인 추가') + '</h3>' +
      '<p class="dlg-note">교적부 원본은 건드리지 않고, 이 앱에만 더합니다. (전체 백업 JSON에 함께 담깁니다.)</p>' +
      '<div class="edform">' +
        '<div class="edgrid">' + field('이름', 'a_n', '') + selectField('성별', 'a_s', '남', sexOptions('남')) + '</div>' +
        '<div class="edgrid">' + field('직분', 'a_rs', '', { ph: '예: 집사' }) + selectField('소속 전도회 (' + S.year + '년)', 'a_jd', jdSel, jdOptions(jdSel)) + '</div>' +
        '<div class="edgrid">' + field('생년월일', 'a_b', '', { ph: '1990-05-04 · 연도만 1990', inputmode: 'text' }) + selectField('음양력', 'a_l', '양', lunarOptions('양')) + '</div>' +
        '<div class="edgrid">' + field('연락처 1', 'a_p1', '', { inputmode: 'text' }) + field('연락처 2', 'a_p2', '', { inputmode: 'text' }) + '</div>' +
        field('주소', 'a_ad', '', { area: true, rows: 2 }) +
        '<div class="edgrid">' + field('공동체', 'a_c', '', { ph: '믿음공동체' }) + field('교구', 'a_d', '', { ph: '1교구' }) + '</div>' +
        '<div class="edgrid">' + field('순', 'a_g', '', { ph: '1순' }) + field('헌금번호 (가족 묶음)', 'a_mn', '', { inputmode: 'numeric' }) + '</div>' +
        field('메모', 'a_nt', '', { area: true, rows: 2, wide: true }) +
      '</div>' +
      '<div class="dlg-actions"><button class="primary" data-dlg="addSave">추가하기</button>' +
      '<button class="ghost" data-dlg="close">닫기</button></div>');
  }

  function addMemberSave() {
    var name = v('a_n').trim();
    if (!name) { toast('이름을 입력해 주세요'); return; }
    var b = v('a_b').trim();
    var by = '';
    if (/^\d{4}$/.test(b)) { by = b; b = ''; }
    else if (b) {
      b = b.replace(/[./]/g, '-').replace(/[^0-9-]/g, '');
      var m = b.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
      if (!m) { toast('생년월일은 1990-05-04 또는 1990 형식으로 적어 주세요'); return; }
      b = m[1] + '-' + pad(+m[2]) + '-' + pad(+m[3]);
    }
    var jdPick = v('a_jd');
    var rec = {
      _aid: 'a' + Date.now().toString(36) + Math.floor(Math.random() * 1000),
      n: name, s: v('a_s'), rs: v('a_rs').trim(), r: v('a_rs').trim(),
      b: b, by: by, l: v('a_l'),
      p1: v('a_p1').trim(), p2: v('a_p2').trim(), ad: v('a_ad').trim(),
      c: v('a_c').trim(), d: v('a_d').trim(), g: v('a_g').trim(), mn: v('a_mn').trim(),
      nt: v('a_nt').trim(), rd: ymd(new Date()), rt: '직접 추가',
      _jd: jdPick ? (function () { var o = {}; o[S.year] = jdPick; return o; })() : {}
    };
    OVR.added.push(rec);
    saveOvr();
    if (jdPick) S.openJ[jdPick] = true;
    rebuild();
    buildJdFilter();
    renderJdCards();
    if (S.sub === 'list') applyFilters();
    closeDlg();
    var idx = -1;
    ROWS.forEach(function (x) { if (x._aid === rec._aid) idx = x.i; });
    if (idx > -1) openMember(idx, 'view');
    toast('「' + name + '」 님을 추가했습니다');
  }

  /* ============================================================
     4. 전도회 정보 수정
     ============================================================ */
  var GD_SEL = null;
  function groupDialog(key) {
    GD_SEL = key || (JD_LIST[0] && JD_LIST[0].k) || '1';
    openDlg('<h3>' + esc(S.year) + '년 전도회 정보 수정</h3>' +
      '<p class="dlg-note">' + esc(S.year) + '년 기준 명칭 · 연령 기준 · 출생연도 · 담당 교역자 · 후원선교사 · 회장단 · 안내 메모를 고칩니다. 고친 내용은 이 기기에 저장되고, 다른 해는 그대로 남습니다.<br>' +
        '회장단은 교적부의 회장단 파일(officers.enc.json)과 전도회 양식 1번(임원명단) 값을 먼저 채워 두었습니다. 여기서 고치면 이 기기 값이 우선합니다.</p>' +
      '<label class="edf"><span>전도회 선택</span><select id="g_sel">' +
        JD_LIST.map(function (d) { return '<option value="' + esc(d.k) + '"' + (d.k === GD_SEL ? ' selected' : '') + '>' + esc(d.name) + '</option>'; }).join('') +
      '</select></label>' +
      '<div id="g_fields">' + groupFields(GD_SEL) + '</div>' +
      '<div class="dlg-actions"><button class="primary" data-dlg="gsave">저장</button>' +
      '<button data-dlg="greset">이 전도회 원본값</button>' +
      '<button class="danger" data-dlg="gdel">전도회 삭제</button>' +
      '<button class="ghost" data-dlg="close">닫기</button></div>');
  }
  function groupFields(k) {
    var g = JD_MAP[k];
    if (!g) return '';
    var isCustom = k.charAt(0) === 'x';
    return '<div class="edform">' +
      '<div class="edgrid">' + field('명칭', 'g_name', g.name) + field('짧은 이름 (카드·표시용)', 'g_short', g.short) + '</div>' +
      '<div class="edgrid">' + field('연령 기준', 'g_band', g.band, { ph: '예: 45~49세' }) + field('출생연도 범위', 'g_years', g.years, { ph: '예: 1977~1981년생' }) + '</div>' +
      '<div class="edgrid">' + field('담당 교역자', 'g_pastor', g.pastor, { ph: '예: 박석영 목사' }) + field('후원선교사', 'g_sponsor', g.sponsor, { ph: '예: 안일권 목사' }) + '</div>' +
      '<div class="edgrid">' + field('회장', 'g_chair', g.chair) + field('부회장', 'g_vice', g.vice, { ph: '두 명이면 · 로 구분' }) + '</div>' +
      '<div class="edgrid">' + field('총무', 'g_staff', g.staff) + field('서기', 'g_clerk', g.clerk) + '</div>' +
      field('회계', 'g_finance', g.finance) +
      field('안내 메모', 'g_memo', g.memo, { area: true, rows: 2, wide: true, ph: '예: 청년부 연령대 기혼자 포함' }) +
      '<p class="ednote">' + esc(S.year) + '년 이 전도회에 지금 ' + nf(ROWS.filter(function (x) { return !x._hidden && x._jd === k; }).length) + '명이 들어 있습니다.' +
        (isCustom ? ' (직접 추가한 전도회는 [전도회 삭제]로 지울 수 있습니다.)' : ' 기본 12개 전도회는 [원본값]으로 되돌릴 수 있습니다.') + '</p>' +
    '</div>';
  }
  function currentGroupKey() {
    return $('g_sel') ? $('g_sel').value : GD_SEL;
  }
  function groupSave() {
    var k = currentGroupKey();
    var g = JD_MAP[k];
    if (!g) return;
    var name = v('g_name').trim() || g.name;
    OVR.groups[gkey(S.year, k)] = {
      name: name,
      short: v('g_short').trim() || name,
      band: v('g_band').trim(),
      years: v('g_years').trim(),
      pastor: v('g_pastor').trim(),
      sponsor: v('g_sponsor').trim(),
      memo: v('g_memo').trim(),
      chair: v('g_chair').trim(),
      vice: v('g_vice').trim(),
      staff: v('g_staff').trim(),
      clerk: v('g_clerk').trim(),
      finance: v('g_finance').trim()
    };
    saveOvr();
    buildGroups();
    rebuild();
    buildJdFilter();
    renderJdCards();
    if (S.sub === 'list') applyFilters();
    GD_SEL = k;
    closeDlg();
    toast(S.year + '년 「' + name + '」 정보를 저장했습니다');
  }
  function groupReset() {
    var k = currentGroupKey();
    if (!window.confirm(S.year + '년 이 전도회 정보를 원본(교적부 기준)으로 되돌릴까요?')) return;
    delete OVR.groups[gkey(S.year, k)];
    saveOvr();
    buildGroups();
    rebuild();
    buildJdFilter();
    renderJdCards();
    if (S.sub === 'list') applyFilters();
    groupDialog(k);
    toast('원본값으로 되돌렸습니다');
  }
  function groupDelete() {
    var k = currentGroupKey();
    if (k.charAt(0) !== 'x') { toast('기본 전도회는 삭제할 수 없습니다. 이름을 바꿔 쓰세요.'); return; }
    var g = JD_MAP[k];
    if (!window.confirm(S.year + '년 「' + (g ? g.name : k) + '」 전도회를 지울까요? 그 전도회로 지정했던 교인은 생년월일 기준으로 돌아갑니다.')) return;
    delete OVR.groups[gkey(S.year, k)];
    Object.keys(OVR.rows).forEach(function (i) {
      var o = OVR.rows[i];
      if (o && o._jd && o._jd[S.year] === k) {
        delete o._jd[S.year];
        if (!Object.keys(o._jd).length) delete o._jd;
      }
    });
    OVR.added.forEach(function (a) {
      if (a._jd && a._jd[S.year] === k) {
        delete a._jd[S.year];
        if (!Object.keys(a._jd).length) delete a._jd;
      }
    });
    saveOvr();
    buildGroups();
    rebuild();
    buildJdFilter();
    renderJdCards();
    if (S.sub === 'list') applyFilters();
    closeDlg();
    toast('전도회를 삭제했습니다');
  }
  function groupAddForm() {
    openDlg('<h3>' + esc(S.year) + '년 전도회 추가</h3>' +
      '<p class="dlg-note">기본 12개(청년부·1~9전도회·교회학교·미정) 외에 새 전도회를 더할 수 있습니다. ' + esc(S.year) + '년에만 생깁니다.</p>' +
      '<div class="edform"><div class="edgrid">' + field('명칭', 'ga_name', '', { ph: '예: 제10전도회' }) + field('짧은 이름', 'ga_short', '', { ph: '예: 10전도회' }) + '</div>' +
      '<div class="edgrid">' + field('연령 기준', 'ga_band', '', { ph: '예: 85세 이상' }) + field('출생연도 범위', 'ga_years', '', { ph: '예: 1941년생 이전' }) + '</div></div>' +
      '<div class="dlg-actions"><button class="primary" data-dlg="gaddSave">추가하기</button>' +
      '<button class="ghost" data-dlg="close">닫기</button></div>');
  }
  function groupAddSave() {
    var name = v('ga_name').trim();
    if (!name) { toast('명칭을 입력해 주세요'); return; }
    var k = 'x' + Date.now().toString(36);
    OVR.groups[gkey(S.year, k)] = {
      name: name, short: v('ga_short').trim() || name,
      band: v('ga_band').trim(), years: v('ga_years').trim(),
      pastor: '', sponsor: '', memo: '', chair: '', vice: '', staff: '', clerk: '', finance: ''
    };
    saveOvr();
    buildGroups();
    rebuild();
    buildJdFilter();
    renderJdCards();
    closeDlg();
    groupDialog(k);
    toast(S.year + '년 「' + name + '」 전도회를 추가했습니다');
  }

  /* ============================================================
     5. 수정내역 · 백업 · 복원 · 초기화
     ============================================================ */
  function ovrCounts() {
    var rowN = Object.keys(OVR.rows).length;
    var hidN = Object.keys(OVR.hidden).filter(function (k) { return OVR.hidden[k]; }).length;
    var grpN = Object.keys(OVR.groups).length;
    return { rowN: rowN, hidN: hidN, addN: OVR.added.length, grpN: grpN };
  }
  function ovrInfoDialog() {
    var c = ovrCounts();
    var hid = Object.keys(OVR.hidden).filter(function (k) { return OVR.hidden[k] && ROWS[+k]; });
    openDlg('<h3>수정내역</h3>' +
      '<p class="dlg-note">이 기기 브라우저에만 저장된 내용입니다. 교적부 원본 파일은 바뀌지 않습니다.</p>' +
      '<div class="ovrgrid">' +
        '<div class="ovrcell"><b>' + nf(c.rowN) + '</b><span>교인 정보 수정</span></div>' +
        '<div class="ovrcell"><b>' + nf(c.addN) + '</b><span>직접 추가</span></div>' +
        '<div class="ovrcell"><b>' + nf(c.hidN) + '</b><span>목록에서 숨김</span></div>' +
        '<div class="ovrcell"><b>' + nf(c.grpN) + '</b><span>전도회 정보 수정</span></div>' +
      '</div>' +
      (hid.length
        ? '<h4 class="dlg-sub">숨긴 교인</h4><div class="hidlist">' + hid.map(function (k) {
            var x = ROWS[+k];
            return '<div class="hidrow"><span>' + esc(x.n) + ' <small>' + esc(jdName(x._jd)) + '</small></span>' +
              '<button type="button" data-dlg="unhide" data-id="' + k + '">되살리기</button></div>';
          }).join('') + '</div>'
        : '') +
      '<div class="dlg-actions">' +
        '<button class="primary" data-dlg="backup">전체 백업 (JSON)</button>' +
        '<button data-dlg="restoreOpen">복원</button>' +
        '<button class="danger" data-dlg="ovreset">원본 초기화</button>' +
        '<button class="ghost" data-dlg="close">닫기</button>' +
      '</div>');
  }
  function unhide(id) {
    delete OVR.hidden[+id];
    saveOvr();
    rebuild();
    buildJdFilter();
    renderJdCards();
    if (S.sub === 'list') applyFilters();
    ovrInfoDialog();
    toast('되살렸습니다');
  }

  function fullPayload() {
    return {
      app: 'CPC 전체 전도회', version: 2, exportedAt: new Date().toISOString(), year: S.year,
      counts: (function () { var c = ovrCounts(); return { members: liveRows().length, edited: c.rowN, added: c.addN, hidden: c.hidN, groups: c.grpN }; })(),
      overrides: OVR,
      jdDocs: window.HarvesterJdDocs ? window.HarvesterJdDocs.exportData() : null
    };
  }
  function downloadFile(name, text, type) {
    try {
      var blob = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = name;
      document.body.appendChild(a); a.click();
      setTimeout(function () { if (a.parentNode) a.parentNode.removeChild(a); URL.revokeObjectURL(url); }, 900);
      return true;
    } catch (e) { return false; }
  }
  function backupDialog() {
    var p = fullPayload();
    var json = JSON.stringify(p, null, 1);
    var big = json.length > 900000;
    openDlg('<h3>전체 백업</h3>' +
      '<p class="dlg-note">교인 <b>' + nf(p.counts.members) + '명</b> · 수정 <b>' + nf(p.counts.edited) + '건</b> · 추가 <b>' + nf(p.counts.added) + '명</b> · 숨김 <b>' + nf(p.counts.hidden) + '명</b> · 전도회 정보 <b>' + nf(p.counts.groups) + '개</b><br>' +
      '2026·2027년 전도회 정보와 전도회 양식 4종 수정 내용까지 JSON 하나에 담습니다.</p>' +
      (big ? '' : '<textarea readonly class="bakta">' + esc(json) + '</textarea>') +
      '<div class="dlg-actions"><button class="primary" data-dlg="backupDl">JSON 파일로 저장</button>' +
      (big ? '' : '<button data-dlg="backupCopy">클립보드에 복사</button>') +
      '<button class="ghost" data-dlg="close">닫기</button></div>');
  }
  function restoreDialog() {
    openDlg('<h3>복원</h3>' +
      '<p class="dlg-note">[전체 백업] JSON, [4종 양식] JSON, 예전 <b>전도회2027_명단_불러오기.json</b>을 모두 읽습니다. 파일을 고르거나 아래에 붙여넣으세요.<br>' +
      '지금 기기의 수정내역을 지우지 않고 덮어씁니다.</p>' +
      '<label class="filebtn">JSON 파일 선택<input type="file" accept=".json,application/json,text/plain" id="restoreFile" hidden></label>' +
      '<textarea id="restoreText" class="bakta" placeholder=\'{"app":"CPC 전체 전도회","overrides":{...},"jdDocs":{...}}\'></textarea>' +
      '<div class="dlg-actions"><button class="primary" data-dlg="restoreRun">복원 실행</button>' +
      '<button class="ghost" data-dlg="close">닫기</button></div>');
  }
  /* 아이폰에서 복사·붙여넣기하면 구조 따옴표가 둥근 따옴표(“ ”)로 바뀌는 일이 있습니다.
     그때만 둥근 따옴표를 곧은 따옴표로 바꿔 다시 읽습니다(본문 안 글자는 건드리지 않음). */
  function parseJsonLoose(txt) {
    try { return JSON.parse(txt); } catch (e) {}
    var t = String(txt || '');
    if (!/[“”‘’]/.test(t)) return null;
    try { return JSON.parse(t.replace(/[“”]/g, '"').replace(/[‘’]/g, "'")); } catch (e2) { return null; }
  }
  function applyRestore(txt) {
    var o = parseJsonLoose(txt);
    if (!o || typeof o !== 'object') { toast('JSON 형식이 아닙니다'); return; }
    var done = [];
    if (o.overrides && typeof o.overrides === 'object') {
      var ov = o.overrides;
      OVR = {
        v: 2,
        groups: (ov.groups && typeof ov.groups === 'object' && !Array.isArray(ov.groups)) ? ov.groups : {},
        rows: (ov.rows && typeof ov.rows === 'object' && !Array.isArray(ov.rows)) ? ov.rows : {},
        added: Array.isArray(ov.added) ? ov.added : [],
        hidden: (ov.hidden && typeof ov.hidden === 'object') ? ov.hidden : {}
      };
      saveOvr();
      done.push('수정내역');
    }
    var jd = o.jdDocs || (Array.isArray(o.groups) || Array.isArray(o.rows) ? o : null);
    if (jd && window.HarvesterJdDocs) {
      window.HarvesterJdDocs.importData(jd);
      done.push('전도회 양식 4종');
    }
    if (!done.length) { toast('이 앱의 백업 파일이 아닙니다'); return; }
    buildGroups();
    rebuild();
    buildJdFilter();
    renderJdCards();
    if (S.sub === 'list') applyFilters();
    if ($('v-jdform').classList.contains('on')) window.HarvesterJdDocs.render($('jdformBody'));
    closeDlg();
    toast('복원 완료 · ' + done.join(' · '));
  }
  function ovrReset() {
    if (!window.confirm('이 기기에 저장한 수정내역(전도회 정보 · 교인 수정 · 추가 · 숨김)을 모두 지우고 교적부 원본으로 되돌릴까요?\n\n(전도회 양식 4종은 그대로 둡니다. 필요하면 먼저 [백업]해 두세요.)')) return;
    OVR = blankOvr();
    try { localStorage.removeItem(LS_OVR); } catch (e) {}
    buildGroups();
    rebuild();
    buildJdFilter();
    renderJdCards();
    if (S.sub === 'list') applyFilters();
    closeDlg();
    toast('원본으로 초기화했습니다');
  }

  /* ============================================================
     6. CSV · Excel · 인쇄
     ============================================================ */
  function csvRows() {
    var head = ['이름', '성별', '직분', '생년월일', '음양력', '나이(' + S.year + ')', '전도회(' + S.year + ')', '공동체', '교구', '순', '순장', '배우자', '신앙세대주관계', '연락처1', '연락처2', '이메일', '주소', '헌금번호', '등록일', '등록구분', '메모'];
    function cell(x) { return '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"'; }
    var lines = [head.map(cell).join(',')];
    S.list.forEach(function (x) {
      lines.push([x.n, x.s, x.rs || x.r, x.b || (x.by ? x.by + ' (연도만)' : ''), x.l, x._age, jdName(x._jd), x.c, x.d, x.g, x.ld, x.sp, x.hr, x.p1, x.p2, x.em, x.ad, x.mn, x.rd, x.rt, (x.nt || '').replace(/\n/g, ' ')].map(cell).join(','));
    });
    return lines;
  }
  function doCSV() {
    if (!S.list.length) { toast('내보낼 교인이 없습니다'); return; }
    var name = 'CPC전도회_' + S.year + '_' + (S.jd ? jdName(S.jd) : '전체') + '_' + ymd(new Date()) + '.csv';
    if (downloadFile(name, '\ufeff' + csvRows().join('\r\n'), 'text/csv;charset=utf-8')) toast(nf(S.list.length) + '명 CSV 저장');
    else toast('저장할 수 없습니다');
  }
  function doExcel() {
    if (!S.list.length) { toast('내보낼 교인이 없습니다'); return; }
    var h = '<thead><tr>' + ['이름', '직분', '생년월일', '나이', '전도회', '연락처1', '연락처2', '이메일', '주소', '공동체', '교구', '순', '메모']
      .map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>';
    S.list.forEach(function (x) {
      h += '<tr>' + [x.n, x.rs || x.r, x.b || (x.by ? x.by + '년생' : ''), x._age === '' ? '' : '만 ' + x._age, jdName(x._jd), x.p1, x.p2, x.em, x.ad, x.c, x.d, x.g, x.nt]
        .map(function (c) { return '<td>' + esc(c || '') + '</td>'; }).join('') + '</tr>';
    });
    h += '</tbody>';
    var html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">' +
      '<head><meta charset="utf-8"><!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet>' +
      '<x:Name>' + esc(S.year + ' ' + (S.jd ? jdName(S.jd) : '전체')) + '</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions>' +
      '</x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]--></head>' +
      '<body><table border="1" style="border-collapse:collapse;font-family:\'Malgun Gothic\',sans-serif;font-size:11pt">' + h + '</table></body></html>';
    var name = 'CPC전도회_' + S.year + '_' + (S.jd ? jdName(S.jd) : '전체') + '_' + ymd(new Date()) + '.xls';
    if (downloadFile(name, '\ufeff' + html, 'application/vnd.ms-excel;charset=utf-8')) toast(nf(S.list.length) + '명 Excel 저장');
    else toast('저장할 수 없습니다');
  }
  function doPrint() {
    if (!S.list.length) { toast('인쇄할 교인이 없습니다'); return; }
    var title = 'CPC 전체 전도회 · ' + S.year + '년' + (S.jd ? ' · ' + jdName(S.jd) : ' · 세리토스장로교회');
    var h = '<div class="p-title">' + esc(title) + '</div>' +
      '<div class="p-meta">' + (filterNote() || S.year + '년 기준') + ' · ' + nf(S.list.length) + '명 · 출력 ' + ymd(new Date()) + '</div>' +
      '<table class="p-table"><thead><tr><th style="width:5%">#</th><th style="width:10%">이름</th><th style="width:10%">직분</th>' +
      '<th style="width:9%">생년월일</th><th style="width:6%">나이</th><th style="width:12%">전도회</th>' +
      '<th style="width:14%">연락처</th><th>주소</th><th style="width:12%">메모</th></tr></thead><tbody>' +
      S.list.map(function (x, i) {
        return '<tr><td class="num">' + (i + 1) + '</td><td><b>' + esc(x.n) + '</b></td><td>' + esc(x.rs || '') + '</td>' +
          '<td>' + esc(x.b || (x.by ? x.by + '년생' : '-')) + '</td><td>' + (x._age === '' ? '' : '만 ' + x._age) + '</td>' +
          '<td>' + esc(jdName(x._jd)) + '</td><td>' + esc(x.p1 || x.p2 || '-') + '</td>' +
          '<td>' + esc(x.ad || '') + '</td><td>' + esc((x.nt || '').replace(/\n/g, ' ')) + '</td></tr>';
      }).join('') + '</tbody></table>';
    $('print-area').innerHTML = h;
    setTimeout(function () { window.print(); }, 60);
  }

  /* ============================================================
     7. PDF 도구 (아이패드 홈 화면 앱 포함)
     ============================================================ */
  var PDF_LIBS = {};
  function isStandaloneApp() {
    try {
      if (window.navigator && window.navigator.standalone === true) return true;
      if (!window.matchMedia) return false;
      var qs = ['(display-mode: standalone)', '(display-mode: fullscreen)', '(display-mode: minimal-ui)'];
      for (var i = 0; i < qs.length; i++) {
        try { if (window.matchMedia(qs[i]).matches) return true; } catch (e) {}
      }
    } catch (e) {}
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

  /* ============================================================
     8. 화면 전환 · 연결
     ============================================================ */
  var TABS = [
    { id: 'jd', label: '전도회 · 청년부', short: '전도회 명단', icon: 'users' },
    { id: 'jdform', label: '전도회 양식 (4종)', short: '전도회 양식', icon: 'doc' }
  ];
  function setView(v) {
    if (v !== 'jd' && v !== 'jdform') v = 'jd';
    document.querySelectorAll('.tab').forEach(function (b) {
      b.setAttribute('aria-selected', String(b.dataset.tab === v));
    });
    document.querySelectorAll('.view').forEach(function (s) { s.classList.toggle('on', s.id === 'v-' + v); });
    if (v === 'jd') {
      renderJdCards();
      if (S.sub === 'list') applyFilters();
    } else if (v === 'jdform') {
      if (window.HarvesterJdDocs) window.HarvesterJdDocs.render($('jdformBody'));
    }
    try { window.scrollTo({ top: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); }
  }
  function setSub(sub) {
    S.sub = sub === 'list' ? 'list' : 'cards';
    saveUi();
    document.querySelectorAll('.sw').forEach(function (b) {
      var on = b.dataset.sub === S.sub;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', String(on));
    });
    $('jdCards').hidden = S.sub !== 'cards';
    $('jdList').hidden = S.sub !== 'list';
    if (S.sub === 'list') applyFilters();
    else renderJdCards();
  }

  function bind() {
    var tb = document.querySelector('.tabbar');
    tb.innerHTML = TABS.map(function (t) {
      return '<button class="tab" role="tab" data-tab="' + t.id + '" aria-selected="false">' +
        icon(t.icon) + '<span class="lbl-full">' + t.label + '</span><span class="lbl-short">' + t.short + '</span></button>';
    }).join('');
    tb.addEventListener('click', function (e) {
      var b = e.target.closest('[data-tab]');
      if (b) setView(b.dataset.tab);
    });
    document.querySelector('.subswitch').addEventListener('click', function (e) {
      var b = e.target.closest('[data-sub]');
      if (b) setSub(b.dataset.sub);
    });

    var tmr = null;
    qEl.addEventListener('input', function () {
      qClear.classList.toggle('on', !!qEl.value);
      clearTimeout(tmr);
      tmr = setTimeout(function () { S.q = qEl.value; applyFilters(); }, 130);
    });
    qClear.addEventListener('click', function () { qEl.value = ''; qClear.classList.remove('on'); S.q = ''; applyFilters(); qEl.focus(); });
    $('f-jd').addEventListener('change', function (e) { S.jd = e.target.value; applyFilters(); });
    $('f-sort').addEventListener('change', function (e) { S.sort = e.target.value; saveUi(); applyFilters(); });
    $('f-view').addEventListener('change', function (e) { S.view = e.target.value; saveUi(); applyFilters(); });

    document.addEventListener('click', function (e) {
      var t = e.target;
      var yr = t.closest('[data-year]');
      if (yr) { setYear(+S.year + (+yr.dataset.year)); return; }
      var yq = t.closest('[data-year-set]');
      if (yq) { setYear(yq.dataset.yearSet); return; }

      var jte = t.closest('[data-jtedit]');
      if (jte) { openMember(+jte.dataset.jtedit, 'edit'); return; }
      var jta = t.closest('[data-jtadd]');
      if (jta) { addMemberForm(jta.dataset.jtadd); return; }
      var jtpdf = t.closest('[data-jtpdf]');
      if (jtpdf) { exportTable('pdf', groupTableData(jtpdf.dataset.jtpdf)); return; }
      var jtword = t.closest('[data-jtword]');
      if (jtword) { exportTable('docx', groupTableData(jtword.dataset.jtword)); return; }
      var jtprint = t.closest('[data-jtprint]');
      if (jtprint) { exportTable('print', groupTableData(jtprint.dataset.jtprint)); return; }

      var card = t.closest('.card[data-id]');
      if (card && card.dataset.id !== undefined) { openMember(+card.dataset.id); return; }
      if (t.closest('a[href]')) return;
      var tr = t.closest('tr[data-r]');
      if (tr) { openMember(+tr.dataset.r); return; }
      var mbtn = t.closest('[data-m]');
      if (mbtn) { openMember(+mbtn.dataset.m); return; }
      var more = t.closest('#loadMore');
      if (more) { moreItems(); return; }
      var jd = t.closest('[data-jd]');
      if (jd) { var k = jd.dataset.jd; S.openJ[k] = !S.openJ[k]; renderJdCards(); return; }
      var jinfo = t.closest('[data-jdinfo]');
      if (jinfo) { groupDialog(jinfo.dataset.jdinfo); return; }
      var jlist = t.closest('[data-jdlist]');
      if (jlist) { S.jd = jlist.dataset.jdlist; S.q = ''; qEl.value = ''; qClear.classList.remove('on'); $('f-jd').value = S.jd; setSub('list'); return; }
      var jprint = t.closest('[data-jdprint]');
      if (jprint) { S.jd = jprint.dataset.jdprint; S.q = ''; qEl.value = ''; $('f-jd').value = S.jd; setSub('list'); applyFilters(); setTimeout(doPrint, 120); return; }
      var jcsv = t.closest('[data-jdcsv]');
      if (jcsv) { S.jd = jcsv.dataset.jdcsv; S.q = ''; qEl.value = ''; $('f-jd').value = S.jd; setSub('list'); applyFilters(); setTimeout(doCSV, 80); return; }

      var act = t.closest('[data-act]');
      if (act) {
        var a = act.dataset.act;
        if (a === 'closeSheet') { closeMember(); return; }
        if (a === 'editMember') { if (S.modal !== null) openMember(S.modal, 'edit'); return; }
        if (a === 'cancelEdit') { if (S.modal !== null) openMember(S.modal, 'view'); return; }
        if (a === 'saveMember') { saveMemberEdit(); return; }
        if (a === 'hideMember') { hideMember(); return; }
        if (a === 'delAdded') { delAdded(); return; }
        if (a === 'memberAdd') { addMemberForm(); return; }
        if (a === 'listPdf') { exportTable('pdf', listTableData()); return; }
        if (a === 'listDocx') { exportTable('docx', listTableData()); return; }
        if (a === 'csv') { doCSV(); return; }
        if (a === 'excel') { doExcel(); return; }
        if (a === 'print') { doPrint(); return; }
        if (a === 'groupAdd') { groupAddForm(); return; }
        if (a === 'ovrInfo') { ovrInfoDialog(); return; }
        if (a === 'backup') { backupDialog(); return; }
        if (a === 'restore') { restoreDialog(); return; }
        if (a === 'jdBackup') { backupDialog(); return; }
        if (a === 'jdRestore') { restoreDialog(); return; }
        if (a === 'jdReset') {
          if (!window.confirm('전도회 양식 4종을 모두 기본값으로 되돌릴까요?\n(적어 둔 임원 이름·회칙·보고서 내용이 지워집니다. 필요하면 먼저 백업하세요.)')) return;
          if (window.HarvesterJdDocs) window.HarvesterJdDocs.reset();
          toast('전도회 양식을 초기화했습니다');
          return;
        }
      }

      var d = t.closest('[data-dlg]');
      if (d) {
        var dk = d.dataset.dlg;
        if (dk === 'close') { closeDlg(); return; }
        if (dk === 'backup') { backupDialog(); return; }
        if (dk === 'backupDl') {
          var txt = JSON.stringify(fullPayload(), null, 1);
          var nm = 'CPC전체전도회_백업_' + ymd(new Date()) + '.json';
          if (downloadFile(nm, txt, 'application/json')) toast('백업 파일을 저장했습니다');
          else toast('저장할 수 없습니다 · 내용을 복사하세요');
          return;
        }
        if (dk === 'backupCopy') {
          var t2 = JSON.stringify(fullPayload(), null, 1);
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(t2).then(function () { toast('복사했습니다'); }, function () { toast('복사 실패 · 직접 선택해 복사하세요'); });
          } else toast('직접 선택해 복사하세요');
          return;
        }
        if (dk === 'restoreOpen') { restoreDialog(); return; }
        if (dk === 'restoreRun') { applyRestore($('restoreText') ? $('restoreText').value : ''); return; }
        if (dk === 'ovreset') { ovrReset(); return; }
        if (dk === 'unhide') { unhide(d.dataset.id); return; }
        if (dk === 'addSave') { addMemberSave(); return; }
        if (dk === 'gsave') { groupSave(); return; }
        if (dk === 'greset') { groupReset(); return; }
        if (dk === 'gdel') { groupDelete(); return; }
        if (dk === 'gaddSave') { groupAddSave(); return; }
      }
    });

    document.addEventListener('input', function (e) {
      var q = e.target.closest ? e.target.closest('[data-jtq]') : null;
      if (!q) return;
      jdtState(q.dataset.jtq).q = q.value;
      renderJdTableBody(q.dataset.jtq);
    });

    document.addEventListener('change', function (e) {
      var t = e.target;
      if (t.id === 'g_sel') { var box = $('g_fields'); if (box) box.innerHTML = groupFields(t.value); return; }
      if (t.dataset && t.dataset.jtsort) {
        jdtState(t.dataset.jtsort).sort = t.value;
        renderJdTableBody(t.dataset.jtsort);
        return;
      }
      if (t.id === 'restoreFile') {
        var f = t.files && t.files[0];
        if (!f) return;
        var rd = new FileReader();
        rd.onload = function () { var ta = $('restoreText'); if (ta) ta.value = String(rd.result || ''); toast('파일을 읽었습니다 · [복원 실행]을 누르세요'); };
        rd.readAsText(f, 'utf-8');
        return;
      }
    });

    modal.addEventListener('click', function (e) { if (e.target.closest('.modal-bg')) closeMember(); });
    dlg.addEventListener('click', function (e) { if (e.target.closest('.dlg-bg')) closeDlg(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (dlg.classList.contains('on')) closeDlg();
        else if (modal.classList.contains('on')) closeMember();
      }
      if (e.key === 'Enter' && document.activeElement && document.activeElement.classList.contains('card')) {
        openMember(+document.activeElement.dataset.id);
      }
    });
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (ents) {
        ents.forEach(function (en) { if (en.isIntersecting && S.view === 'card' && S.shown < S.list.length) moreItems(); });
      }, { rootMargin: '600px' });
      var sentinel = document.createElement('div');
      sentinel.id = 'sentinel';
      sentinel.style.height = '1px';
      listEl.parentNode.appendChild(sentinel);
      io.observe(sentinel);
    }
  }

  var inited = false;
  function init() {
    if (inited) return;
    inited = true;
    readOfficers();
    readFormOfficers();
    loadOvr();
    buildGroups();
    rebuild();
    buildJdFilter();
    $('f-sort').value = S.sort;
    $('f-view').value = S.view;
    bind();
    if (window.HarvesterJdDocs) {
      window.HarvesterJdDocs.init({ toast: toast, openDlg: openDlg, ensurePdfLibs: ensurePdfLibs, isStandaloneApp: isStandaloneApp });
    }
    updateYearBar();
    setSub(S.sub);
    renderJdCards();
    setView('jd');
    if (!storeOK) showStoreBanner();
  }
  document.addEventListener('DOMContentLoaded', init);
  if (document.readyState !== 'loading') init();
})();
