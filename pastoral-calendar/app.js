/* ==========================================================================
   하베스터 목회 달력 · app.js
   UI/상호작용은 새로 작성. 데이터(음력·절기·교단 교회력·208개국 공휴일)는
   data/almanac.js · data/world.js (원본 목회 달력 자료에서 추출).
   ========================================================================== */
(function () {
  'use strict';

  var ALMANAC = window.HPC_ALMANAC || { years: {} };
  var WORLD = window.HPC_WORLD || { countries: {}, labels: [], regions: {} };
  var ALPHA = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_';

  var YEARS = Object.keys(ALMANAC.years).map(Number).filter(function (y) { return y >= 2026 && y <= 2100; }).sort(function (a, b) { return a - b; });
  var MIN_YEAR = 2026, MAX_YEAR = 2100;

  var DENOMS = {
    presbyterian: ['장로교', '예장 통합 참고 — 세례 표기, 9월 첫째 총회주일, 11월 셋째 추수감사주일'],
    baptist: ['침례교', '침례 표기와 캐나다 추수감사주일을 사용합니다'],
    methodist: ['감리교', '세례 표기, 5월 24일 웨슬리 회심 기념일, 6월 첫째 평신도주일'],
    common: ['개신교 공통', '주현절·사순절·부활절·성령강림절·대림절 등 서방 교회력'],
    own: ['직접 구성', '빈 목록에서 교회 절기를 직접 추가합니다']
  };

  var GROUPS = {
    kr: '한국 공휴일',
    term: '24절기',
    fest: '전통 명절·삼복',
    mem: '주요 기념일',
    more: '추가 기념일',
    ca: '캐나다 기념일',
    nb: 'NB주 휴일'
  };

  var PALETTE = [
    ['#193A61', '#245983', '#DCEAF8', '#F2F7FC', '겨울 남색'],
    ['#642D4B', '#903D68', '#F6DFED', '#FDF5F9', '들장미'],
    ['#134749', '#127166', '#D2EFE7', '#F1FBF7', '비취'],
    ['#335526', '#47772D', '#E3EFD3', '#F6FBEF', '올리브'],
    ['#782F36', '#AF4648', '#FBE0DF', '#FFF5F4', '말린 장미'],
    ['#004F60', '#03798B', '#D6F0F5', '#F0FBFC', '호숫빛'],
    ['#25386C', '#355BC2', '#DFE6FF', '#F4F6FF', '수레국화'],
    ['#68430B', '#996114', '#FAE8BB', '#FFFAEB', '밀밭'],
    ['#503766', '#77509C', '#EAE0F7', '#FAF7FF', '라벤더'],
    ['#743618', '#AD4A12', '#FAE1CD', '#FFF6ED', '단풍'],
    ['#553B32', '#805440', '#EDE1DA', '#FBF7F3', '호두나무'],
    ['#143D30', '#11603D', '#D7ECDD', '#F2F8F5', '소나무']
  ];

  var WEEK_KO = ['일', '월', '화', '수', '목', '금', '토'];
  var MONTH_EN = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];

  /* ── 저장 키 (기능별로 분리) ───────────────────────────────────────────── */
  var K = {
    settings: 'hpc:settings',
    countries: 'hpc:countries',
    note: function (ym) { return 'hpc:note:' + ym; },
    event: function (id) { return 'hpc:event:' + id; },
    church: function (y) { return 'hpc:church:' + y; },
    last: 'hpc:last-view'
  };

  var LS = {
    get: function (k, d) {
      try {
        var v = localStorage.getItem(k);
        return v == null ? d : JSON.parse(v);
      } catch (e) { return d; }
    },
    set: function (k, v) {
      try { localStorage.setItem(k, JSON.stringify(v)); return true; }
      catch (e) { return false; }
    },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} },
    keys: function () {
      var out = [];
      try {
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i);
          if (k) out.push(k);
        }
      } catch (e) {}
      return out;
    }
  };

  /* ── 기본 설정 ─────────────────────────────────────────────────────────── */
  var DEFAULT_SETTINGS = {
    churchKo: '세리토스 장로교회',
    churchEn: 'Cerritos Presbyterian Church',
    pastorKo: '유효석 목사',
    pastorEn: 'Rev. Hyoseok Ryu',
    mottoKo: '',
    mottoEn: '',
    ref1Ko: '', ref1En: '', text1Ko: '', text1En: '',
    ref2Ko: '', ref2En: '', text2Ko: '', text2En: '',
    versionKo: '개역개정',
    versionEn: 'ESV',
    denom: 'presbyterian',
    groups: { kr: true, term: true, fest: true, mem: false, more: false, ca: false, nb: false },
    themeMap: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    paper: 'letter',
    printNotes: true,
    printEvents: true
  };

  var settings = loadSettings();
  (function migratePastorEn() {
    var stored = LS.get(K.settings, null);
    if (stored && stored.pastorEn === 'Rev. Hyoseok Yoo') {
      stored.pastorEn = 'Rev. Hyoseok Ryu';
      LS.set(K.settings, stored);
    }
  })();
  var countryCodes = loadCountries();
  var events = loadEvents();
  var view = loadView();
  var selected = null;
  var eventsCache = null;

  function loadSettings() {
    var s = LS.get(K.settings, null);
    var out = JSON.parse(JSON.stringify(DEFAULT_SETTINGS));
    if (s && typeof s === 'object') {
      Object.keys(DEFAULT_SETTINGS).forEach(function (k) {
        if (k === 'groups') {
          if (s.groups && typeof s.groups === 'object') {
            Object.keys(out.groups).forEach(function (g) {
              if (typeof s.groups[g] === 'boolean') out.groups[g] = s.groups[g];
            });
          }
        } else if (k === 'themeMap') {
          if (Array.isArray(s.themeMap) && s.themeMap.length === 12) {
            out.themeMap = s.themeMap.map(function (v) {
              return Number.isInteger(v) && PALETTE[v] ? v : 0;
            });
          }
        } else if (typeof s[k] === typeof out[k]) {
          out[k] = s[k];
        }
      });
    }
    // 이전 기본값(Rev. Hyoseok Yoo)이 이 기기에 저장돼 있으면 새 표기로 바로잡는다.
    if (out.pastorEn === 'Rev. Hyoseok Yoo') out.pastorEn = 'Rev. Hyoseok Ryu';
    return out;
  }

  function saveSettings() { LS.set(K.settings, settings); }

  function loadCountries() {
    var c = LS.get(K.countries, null);
    if (!Array.isArray(c)) return ['US'];
    return c.filter(function (code) { return !!WORLD.countries[code]; });
  }

  function saveCountries() { LS.set(K.countries, countryCodes); }

  function loadView() {
    var v = LS.get(K.last, null);
    var now = new Date();
    var y = Number(now.getFullYear()), m = Number(now.getMonth()) + 1;
    if (v && MIN_YEAR <= v.y && v.y <= MAX_YEAR && v.m >= 1 && v.m <= 12) { y = v.y; m = v.m; }
    if (y < MIN_YEAR) { y = MIN_YEAR; m = 1; }
    if (y > MAX_YEAR) { y = MAX_YEAR; m = 12; }
    return { y: y, m: m };
  }

  function saveView() { LS.set(K.last, view); }

  function loadEvents() {
    var map = new Map();
    LS.keys().forEach(function (k) {
      if (k.indexOf('hpc:event:') !== 0) return;
      var ev = LS.get(k, null);
      if (ev && ev.id && ev.date && ev.title) map.set(ev.id, ev);
    });
    return map;
  }

  /* ── 날짜 유틸 ─────────────────────────────────────────────────────────── */
  function pad(n) { return String(n).padStart(2, '0'); }
  function iso(y, m, d) { return y + '-' + pad(m) + '-' + pad(d); }
  function parseISO(s) {
    var p = String(s).split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  }
  function addDays(d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }
  function daysInMonth(y, m) { return new Date(y, m, 0).getDate(); }
  function todayISO() {
    var d = new Date();
    return iso(d.getFullYear(), d.getMonth() + 1, d.getDate());
  }
  function weekdayOf(isoStr) { return parseISO(isoStr).getDay(); }
  function ym(y, m) { return y + '-' + pad(m); }

  /* ── 음력 ──────────────────────────────────────────────────────────────── */
  var lunarCache = {};
  function lunarTable(y) {
    if (lunarCache[y]) return lunarCache[y];
    var table = {};
    var year = ALMANAC.years[y];
    if (!year) { lunarCache[y] = table; return table; }
    var starts = year.l;
    var i = 0;
    var start = new Date(y, 0, 1);
    var end = new Date(y, 11, 31);
    for (var d = new Date(start.getTime()); d.getTime() <= end.getTime(); d = addDays(d, 1)) {
      var t = d.getTime();
      while (starts[i + 1] && parseISO(starts[i + 1][0]).getTime() <= t) i++;
      var s = starts[i];
      var dayNo = Math.round((t - parseISO(s[0]).getTime()) / 86400000) + 1;
      var month = Math.abs(s[1]);
      table[iso(d.getFullYear(), d.getMonth() + 1, d.getDate())] = {
        m: month, d: dayNo, leap: s[1] < 0,
        short: (s[1] < 0 ? '윤' : '') + month + '.' + dayNo,
        long: (s[1] < 0 ? '윤 ' : '') + month + '.' + dayNo
      };
    }
    lunarCache[y] = table;
    return table;
  }
  function lunarOf(isoStr) {
    var y = Number(isoStr.slice(0, 4));
    var t = lunarTable(y);
    return t[isoStr] || null;
  }

  /* ── 세계 공휴일 (208개국 압축 데이터 해독) ────────────────────────────── */
  var worldCache = new Map();
  function worldDays(code, y) {
    var c = WORLD.countries[code];
    if (!c) return [];
    var raw = c.y[y - 2026];
    if (!raw) return [];
    var key = code + ':' + y;
    if (worldCache.has(key)) return worldCache.get(key);
    var out = [];
    for (var i = 0; i + 3 < raw.length; i += 4) {
      var off = ALPHA.indexOf(raw[i]) * 64 + ALPHA.indexOf(raw[i + 1]);
      var li = ALPHA.indexOf(raw[i + 2]) * 64 + ALPHA.indexOf(raw[i + 3]);
      var lab = WORLD.labels[li] || ['', ''];
      var d = new Date(y, 0, 1 + off);
      var date = iso(d.getFullYear(), d.getMonth() + 1, d.getDate());
      out.push({
        id: 'w-' + code + '-' + date + '-' + i,
        group: 'world', code: code, country: c.ko,
        name: lab[0], alt: lab[1] || '', date: date,
        public: lab[2] !== false
      });
    }
    worldCache.set(key, out);
    return out;
  }

  function countryCount(code, y) { return worldDays(code, y).length; }

  /* ── 절기·공휴일 모으기 ───────────────────────────────────────────────── */
  function observances(y) {
    var year = ALMANAC.years[y];
    if (!year) return [];
    return year.o.map(function (r) {
      return { id: r[0], group: r[1], date: r[2], name: r[3] };
    });
  }

  function churchBase(y) {
    if (settings.denom === 'own') return [];
    var year = ALMANAC.years[y];
    var list = (year && year.church && year.church[settings.denom]) || [];
    var seen = {};
    return list.map(function (r) {
      var date = r[0], name = r[1];
      var key = date.replace(/-/g, '');
      seen[key] = (seen[key] || 0) + 1;
      return { id: 'ch-' + date + '-' + (seen[key] - 1), group: 'church', date: date, name: name };
    });
  }

  function churchFor(y) {
    var ov = LS.get(K.church(y), null) || {};
    var removed = Array.isArray(ov.removed) ? ov.removed : [];
    var edited = ov.edited && typeof ov.edited === 'object' ? ov.edited : {};
    var added = Array.isArray(ov.added) ? ov.added : [];
    var out = [];
    churchBase(y).forEach(function (it) {
      if (removed.indexOf(it.id) >= 0) return;
      var e = edited[it.id];
      out.push(e ? { id: it.id, group: 'church', date: e.date || it.date, name: e.name || it.name, edited: true } : it);
    });
    added.forEach(function (it) {
      if (!it || !it.id || !it.date || !it.name) return;
      out.push({ id: it.id, group: 'church', date: it.date, name: it.name, custom: true });
    });
    return out.sort(byDate);
  }

  function saveChurchOverride(y, ov) {
    if (!ov || ((!ov.removed || !ov.removed.length) && (!ov.added || !ov.added.length) && (!ov.edited || !Object.keys(ov.edited).length))) {
      LS.del(K.church(y));
    } else {
      LS.set(K.church(y), ov);
    }
  }

  function byDate(a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }

  function groupEnabled(g) {
    if (g === 'church') return true;
    if (g === 'world') return true;
    return !!settings.groups[g];
  }

  function isPublic(item) {
    if (item.group === 'kr') return true;
    if (item.group === 'world') return item.public !== false;
    return false;
  }

  /* 한 해의 모든 표시 항목 (그룹 필터 적용) */
  function yearItems(y) {
    var out = [];
    churchFor(y).forEach(function (c) { out.push(c); });
    observances(y).forEach(function (o) {
      if (o.group === 'nb' || o.group === 'ca') { /* 그룹 토글로만 */ }
      if (groupEnabled(o.group)) out.push(o);
    });
    countryCodes.forEach(function (code) {
      worldDays(code, y).forEach(function (w) { out.push(w); });
    });
    return out.sort(byDate);
  }

  var monthItemsCache = {};
  function monthItems(y, m) {
    var key = y + '-' + m + ':' + countryCodes.join(',') + ':' + settings.denom + ':' + JSON.stringify(settings.groups);
    if (monthItemsCache[key]) return monthItemsCache[key];
    var prefix = ym(y, m);
    var map = new Map();
    yearItems(y).forEach(function (it) {
      if (it.date.slice(0, 7) !== prefix) return;
      if (!map.has(it.date)) map.set(it.date, []);
      map.get(it.date).push(it);
    });
    monthItemsCache[key] = map;
    return map;
  }
  function clearCaches() { monthItemsCache = {}; eventsCache = null; }

  /* ── 목회 일정 ─────────────────────────────────────────────────────────── */
  function newId() {
    return 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function saveEvent(ev) {
    ev.updated = Date.now();
    LS.set(K.event(ev.id), ev);
    events.set(ev.id, ev);
    eventsCache = null;
  }

  function deleteEvent(id) {
    LS.del(K.event(id));
    events.delete(id);
    eventsCache = null;
  }

  function occurrences(ev, y, m) {
    var first = iso(y, m, 1), last = iso(y, m, daysInMonth(y, m));
    var rep = ev.rep || { kind: 'none' };
    var skip = Array.isArray(ev.skip) ? ev.skip : [];
    var dates = [];
    if (rep.kind === 'none' || !rep.kind) {
      if (ev.date >= first && ev.date <= last) dates.push(ev.date);
    } else if (rep.kind === 'weekly') {
      var days = Array.isArray(rep.days) && rep.days.length ? rep.days : [weekdayOf(ev.date)];
      var until = rep.until || (ev.date.slice(0, 4) + '-12-31');
      for (var d = parseISO(ev.date); ; d = addDays(d, 1)) {
        var s = iso(d.getFullYear(), d.getMonth() + 1, d.getDate());
        if (s > until) break;
        if (s >= first && s <= last && days.indexOf(d.getDay()) >= 0) dates.push(s);
        if (s > last) break;
      }
    } else if (rep.kind === 'monthly') {
      var untilM = rep.until || (ev.date.slice(0, 4) + '-12-31');
      var start = parseISO(ev.date);
      for (var k = 0; k < 240; k++) {
        var dd;
        if (rep.mode === 'nth') {
          var nth = Math.ceil(start.getDate() / 7);
          var firstDow = new Date(y, m - 1, 1).getDay();
          var day = 1 + ((start.getDay() - firstDow + 7) % 7) + (nth - 1) * 7;
          if (day > daysInMonth(y, m)) day -= 7;
          dd = iso(y, m, day);
        } else {
          var targetMonth = start.getMonth() + k;
          var ty = start.getFullYear() + Math.floor(targetMonth / 12);
          var tm = ((targetMonth % 12) + 12) % 12 + 1;
          var td = Math.min(start.getDate(), daysInMonth(ty, tm));
          dd = iso(ty, tm, td);
        }
        var ds = parseISO(dd);
        if (dd > untilM) break;
        if (dd >= first && dd <= last) dates.push(dd);
        if (ds.getFullYear() > y || (ds.getFullYear() === y && ds.getMonth() + 1 >= m)) break;
      }
    }
    return dates.filter(function (d) { return skip.indexOf(d) < 0; }).map(function (d) {
      return { id: ev.id + '@' + d, eventId: ev.id, date: d, time: ev.time || '', title: ev.title, note: ev.note || '', repeat: !!rep.kind && rep.kind !== 'none' };
    });
  }

  function eventsInMonth(y, m) {
    if (eventsCache && eventsCache.key === y + '-' + m && eventsCache.version === eventsVersion) return eventsCache.list;
    var list = [];
    events.forEach(function (ev) { list = list.concat(occurrences(ev, y, m)); });
    list.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      return (a.time || '99:99') < (b.time || '99:99') ? -1 : 1;
    });
    eventsCache = { key: y + '-' + m, version: eventsVersion, list: list };
    return list;
  }
  var eventsVersion = 0;

  function eventsOn(dateStr) {
    var y = Number(dateStr.slice(0, 4)), m = Number(dateStr.slice(5, 7));
    return eventsInMonth(y, m).filter(function (o) { return o.date === dateStr; });
  }

  /* ── 메모 ──────────────────────────────────────────────────────────────── */
  function getNote(y, m) {
    var n = LS.get(K.note(ym(y, m)), null);
    return { prayer: (n && n.prayer) || '', memo: (n && n.memo) || '' };
  }
  function saveNote(y, m, data) {
    var key = K.note(ym(y, m));
    if (!data.prayer && !data.memo) LS.del(key);
    else LS.set(key, data);
  }

  /* ── DOM 헬퍼 ─────────────────────────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var toastTimer = null;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }

  /* ── 렌더: 상단 ───────────────────────────────────────────────────────── */
  function renderHeader() {
    $('churchName').textContent = settings.churchKo || '교회 이름';
    $('churchEn').textContent = settings.churchEn || '';
    $('pastorName').childNodes[0].nodeValue = settings.pastorKo || '';
    $('pastorEn').textContent = settings.pastorEn || '';
    $('denomChip').textContent = DENOMS[settings.denom] ? DENOMS[settings.denom][0] : '교회력';
    $('countryChip').textContent = '🌍 ' + countryLabel();
    var t = $('themeBtn');
    var dark = document.documentElement.getAttribute('data-theme') === 'dark' ||
      (!document.documentElement.getAttribute('data-theme') && window.matchMedia('(prefers-color-scheme: dark)').matches);
    t.textContent = dark ? '☀' : '☾';
    t.setAttribute('aria-label', dark ? '밝은 화면으로' : '어두운 화면으로');
  }

  function countryLabel() {
    if (!countryCodes.length) return '나라 선택';
    if (countryCodes.length === 1) return WORLD.countries[countryCodes[0]] ? WORLD.countries[countryCodes[0]].ko : countryCodes[0];
    var first = WORLD.countries[countryCodes[0]];
    return (first ? first.ko : countryCodes[0]) + ' 외 ' + (countryCodes.length - 1);
  }

  function renderMonthBar() {
    $('monthTitleKo').textContent = view.y + '년 ' + view.m + '월';
    $('monthTitleEn').textContent = MONTH_EN[view.m - 1] + ' ' + view.y;
    var mi = monthItems(view.y, view.m);
    var counts = { church: 0, holiday: 0, term: 0 };
    mi.forEach(function (arr) {
      arr.forEach(function (it) {
        if (it.group === 'church') counts.church++;
        else if (isPublic(it)) counts.holiday++;
        else if (it.group === 'term') counts.term++;
      });
    });
    var evCount = eventsInMonth(view.y, view.m).length;
    var summary = '교회력 ' + counts.church + ' · 공휴일 ' + counts.holiday + ' · 절기 ' + counts.term + ' · 일정 ' + evCount;
    $('monthSeason').textContent = summary;
    $('monthTail').textContent = summary;
    var sel = $('yearSelect');
    if (!sel.options.length) {
      for (var y = MIN_YEAR; y <= MAX_YEAR; y++) {
        var o = document.createElement('option');
        o.value = String(y);
        o.textContent = y + '년';
        sel.appendChild(o);
      }
    }
    sel.value = String(view.y);
  }

  /* ── 렌더: 그리드 ─────────────────────────────────────────────────────── */
  function renderGrid() {
    var grid = $('grid');
    var y = view.y, m = view.m;
    var firstDow = new Date(y, m - 1, 1).getDay();
    var lastDay = daysInMonth(y, m);
    var rows = Math.ceil((firstDow + lastDay) / 7);
    var total = rows * 7;
    var prevLast = daysInMonth(y, m === 1 ? 12 : m - 1);
    var prevY = m === 1 ? y - 1 : y, prevM = m === 1 ? 12 : m - 1;
    var nextY = m === 12 ? y + 1 : y, nextM = m === 12 ? 1 : m + 1;
    var lunar = lunarTable(y);
    var items = monthItems(y, m);
    var evs = eventsInMonth(y, m);
    var evMap = new Map();
    evs.forEach(function (o) {
      if (!evMap.has(o.date)) evMap.set(o.date, []);
      evMap.get(o.date).push(o);
    });
    var today = todayISO();
    var html = [];
    for (var i = 0; i < total; i++) {
      var dayNum, cellDate, pad = false;
      if (i < firstDow) { dayNum = prevLast - firstDow + 1 + i; cellDate = iso(prevY, prevM, dayNum); pad = true; }
      else if (i >= firstDow + lastDay) { dayNum = i - firstDow - lastDay + 1; cellDate = iso(nextY, nextM, dayNum); pad = true; }
      else { dayNum = i - firstDow + 1; cellDate = iso(y, m, dayNum); }
      var dow = i % 7;
      var cls = ['cell'];
      if (pad) cls.push('pad');
      if (dow === 0) cls.push('sun');
      if (dow === 6) cls.push('sat');
      var list = items.get(cellDate) || [];
      var evlist = evMap.get(cellDate) || [];
      if (list.some(isPublic)) cls.push('holi');
      if (cellDate === today) cls.push('today');
      if (selected === cellDate) cls.push('sel');
      var lun = lunar[cellDate];
      // 표시 우선순위: 교회력 → 공휴일 → 24절기 → 전통/기념일 → 일정
      var church = list.filter(function (o) { return o.group === 'church'; });
      var holi = list.filter(function (o) { return isPublic(o); });
      var term = list.filter(function (o) { return o.group === 'term'; });
      var other = list.filter(function (o) { return o.group !== 'church' && !isPublic(o) && o.group !== 'term'; });
      var labels = [];
      var seenName = {};
      function addLabel(c, name) {
        var key = String(name).trim();
        if (seenName[key]) return false;
        seenName[key] = 1;
        labels.push({ c: c, t: name, s: shortName(name) });
        return true;
      }
      church.slice(0, 1).forEach(function (o) { addLabel('church', o.name); });
      holi.slice(0, 2).forEach(function (o) { addLabel('holi', o.name); });
      if (!holi.length) term.slice(0, 1).forEach(function (o) { addLabel('term', o.name); });
      evlist.slice(0, 1).forEach(function (o) { addLabel('event', (o.time ? o.time + ' ' : '') + o.title); });
      var allCount = church.length + holi.length + term.length + other.length + evlist.length;
      var moreCount = Math.max(0, allCount - labels.length);
      var aria = cellDate + ' ' + WEEK_KO[dow] + '요일' + (lun ? ' 음력 ' + lun.long : '') +
        (list.length ? ' · ' + list.map(function (o) { return o.name; }).join(', ') : '') +
        (evlist.length ? ' · 일정 ' + evlist.map(function (o) { return o.title; }).join(', ') : '');
      html.push(
        '<button type="button" class="' + cls.join(' ') + '" data-date="' + cellDate + '" role="gridcell" aria-label="' + esc(aria) + '">' +
          '<span class="top"><span class="dnum">' + dayNum + '</span>' +
          '<span class="lun' + (lun && lun.d === 1 ? ' first' : '') + '">' + (lun ? lun.short : '') + '</span></span>' +
          (labels.length ? '<span class="ls-wrap" style="display:flex;flex-direction:column;gap:1px;min-width:0">' +
            labels.map(function (l) {
              return '<span class="clabel ' + l.c + '"><span class="lg">' + esc(l.t) + '</span><span class="sm">' + esc(l.s) + '</span></span>';
            }).join('') +
            (moreCount > 0 ? '<span class="clabel more">+' + moreCount + '</span>' : '') +
          '</span>' : '') +
        '</button>');
    }
    grid.innerHTML = html.join('');
  }

  function shortName(name) {
    var t = String(name).replace(/\s+/g, ' ').trim();
    var first = t.split(' ')[0];
    if (first.length >= 3) return first.length > 5 ? first.slice(0, 5) : first;
    return t.length > 5 ? t.slice(0, 5) : t;
  }

  /* ── 렌더: 이달의 절기 목록 ────────────────────────────────────────────── */
  function itemTag(it) {
    if (it.group === 'church') return '<span class="tag church">교회력</span>';
    if (it.group === 'world') return '<span class="tag world">' + esc(it.country) + '</span>';
    if (it.group === 'kr') return '<span class="tag holi">한국</span>';
    if (it.group === 'term') return '<span class="tag term">24절기</span>';
    if (it.group === 'fest') return '<span class="tag holi">명절</span>';
    return '<span class="tag">기념일</span>';
  }

  function renderList() {
    var y = view.y, m = view.m;
    var prefix = ym(y, m);
    var all = yearItems(y).filter(function (it) { return it.date.slice(0, 7) === prefix; });
    all = all.map(function (it) {
      var pri = it.group === 'church' ? 0 : isPublic(it) ? 1 : it.group === 'term' ? 2 : 3;
      return { it: it, pri: pri };
    }).sort(function (a, b) {
      if (a.it.date !== b.it.date) return a.it.date < b.it.date ? -1 : 1;
      return a.pri - b.pri;
    }).map(function (x) { return x.it; });
    $('listCount').textContent = all.length + '건';
    if (!all.length) {
      $('monthList').innerHTML = '<p class="empty">이 달에 표시할 절기가 없습니다.<br>설정에서 절기와 나라를 켜 보세요.</p>';
      return;
    }
    var lunar = lunarTable(y);
    var html = all.map(function (it) {
      var d = Number(it.date.slice(8, 10));
      var wd = weekdayOf(it.date);
      var lun = lunar[it.date];
      var cls = it.group === 'church' ? 'church' : isPublic(it) ? 'holi' : it.group === 'term' ? 'term' : '';
      return '<button type="button" class="row" data-date="' + it.date + '">' +
        '<span class="when"><b>' + d + '</b><span class="wd ' + (wd === 0 ? 'sun' : wd === 6 ? 'sat' : '') + '">' + WEEK_KO[wd] + (lun ? ' · ' + lun.short : '') + '</span></span>' +
        '<span class="what"><p class="' + cls + '">' + esc(it.name) + '</p>' +
          '<span class="meta">' + itemTag(it) + (it.alt ? '<span>' + esc(it.alt) + '</span>' : '') + '</span>' +
        '</span></button>';
    }).join('');
    $('monthList').innerHTML = html;
  }

  /* ── 렌더: 이달의 일정 ────────────────────────────────────────────────── */
  function renderMonthEvents() {
    var list = eventsInMonth(view.y, view.m);
    var lunar = lunarTable(view.y);
    if (!list.length) {
      $('monthEvents').innerHTML = '<p class="empty">아직 적어 둔 일정이 없습니다.<br>날짜를 누르거나 <b>＋ 일정</b>으로 더해 보세요.</p>';
      return;
    }
    $('monthEvents').innerHTML = list.map(function (o) {
      var d = Number(o.date.slice(8, 10));
      var wd = weekdayOf(o.date);
      var lun = lunar[o.date];
      return '<button type="button" class="row" data-act="open-event" data-id="' + o.eventId + '" data-date="' + o.date + '">' +
        '<span class="when"><b>' + d + '</b><span class="wd ' + (wd === 0 ? 'sun' : wd === 6 ? 'sat' : '') + '">' + WEEK_KO[wd] + (lun ? ' · ' + lun.short : '') + '</span></span>' +
        '<span class="what"><p>' + esc(o.title) + (o.repeat ? ' <span class="tag">반복</span>' : '') + '</p>' +
          (o.note ? '<span class="meta">' + esc(o.note.split('\n')[0]) + '</span>' : '') +
        '</span>' +
        (o.time ? '<span class="time">' + esc(o.time) + '</span>' : '') +
      '</button>';
    }).join('');
  }

  /* ── 렌더: 메모 미리보기 ──────────────────────────────────────────────── */
  function renderNotesPreview() {
    var n = getNote(view.y, view.m);
    var p = $('prayerPreview'), mm = $('memoPreview');
    p.textContent = n.prayer || '눌러서 이달의 기도 제목을 적어 두세요.';
    p.style.color = n.prayer ? 'var(--ink-2)' : 'var(--muted)';
    mm.textContent = n.memo || '눌러서 이달의 목회 메모를 적어 두세요.';
    mm.style.color = n.memo ? 'var(--ink-2)' : 'var(--muted)';
  }

  /* ── 렌더: 표어·성구 ──────────────────────────────────────────────────── */
  function verseHTML() {
    var s = settings;
    var hasMotto = s.mottoKo || s.mottoEn;
    var hasV1 = s.text1Ko || s.text1En || s.ref1Ko || s.ref1En;
    var hasV2 = s.text2Ko || s.text2En || s.ref2Ko || s.ref2En;
    var out = ['<button class="edit" type="button" data-act="settings">편집</button>'];
    if (!hasMotto && !hasV1) {
      out.push('<p class="hint">표어와 주제 성구를 넣어 두면 달력 위에 늘 함께 있습니다.<br><b style="color:var(--gold)">편집</b>을 눌러 교회 표어와 성구를 적어 주세요.</p>');
      return out.join('');
    }
    if (hasMotto) {
      out.push('<p class="motto">' + esc(s.mottoKo) + '</p>');
      if (s.mottoEn) out.push('<p class="motto-en">' + esc(s.mottoEn) + '</p>');
    }
    function verse(refKo, refEn, ko, en) {
      if (!ko && !en && !refKo && !refEn) return '';
      var body = ko ? '<p>' + esc(ko) + '</p>' : '';
      var bodyEn = en ? '<p class="en">' + esc(en) + '</p>' : '';
      var cite = [refKo, refEn].filter(Boolean).join(' · ');
      return '<div class="scr">' + body + bodyEn + (cite ? '<cite>' + esc(cite) + '</cite>' : '') + '</div>';
    }
    out.push(verse(s.ref1Ko, s.ref1En, s.text1Ko, s.text1En));
    out.push(verse(s.ref2Ko, s.ref2En, s.text2Ko, s.text2En));
    return out.join('');
  }

  function renderVerse() { $('verseCard').innerHTML = verseHTML(); }

  /* ── 전체 렌더 ────────────────────────────────────────────────────────── */
  function render() {
    renderHeader();
    renderMonthBar();
    renderGrid();
    renderList();
    renderMonthEvents();
    renderNotesPreview();
    renderVerse();
    saveView();
  }

  /* ── 시트 ──────────────────────────────────────────────────────────────── */
  var sheetStack = [];

  function openSheet(title, renderFn) {
    sheetStack = [{ title: title, render: renderFn }];
    drawSheet();
    $('backdrop').hidden = false;
    $('sheet').hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function pushSheet(title, renderFn) {
    var wasEmpty = sheetStack.length === 0;
    sheetStack.push({ title: title, render: renderFn });
    if (wasEmpty) {
      $('backdrop').hidden = false;
      $('sheet').hidden = false;
      document.body.style.overflow = 'hidden';
    }
    drawSheet();
  }
  function popSheet() {
    sheetStack.pop();
    if (!sheetStack.length) closeSheet();
    else drawSheet();
  }
  function closeSheet() {
    sheetStack = [];
    $('sheet').hidden = true;
    $('backdrop').hidden = true;
    document.body.style.overflow = '';
  }
  function drawSheet() {
    var top = sheetStack[sheetStack.length - 1];
    if (!top) return;
    $('sheetTitle').textContent = top.title;
    var head = $('sheet').querySelector('.sheet-head');
    var oldBack = head.querySelector('.back');
    if (oldBack) oldBack.remove();
    if (sheetStack.length > 1) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'x back';
      b.style.marginRight = 'auto';
      b.textContent = '‹ 뒤로';
      b.addEventListener('click', popSheet);
      head.insertBefore(b, head.firstChild);
    }
    var body = $('sheetBody');
    body.innerHTML = '';
    try { top.render(body); } catch (e) {
      body.innerHTML = '<p class="empty">화면을 그리지 못했습니다. 닫고 다시 열어 주세요.</p>';
    }
    body.scrollTop = 0;
    requestAnimationFrame(function () { body.scrollTop = 0; });
  }

  /* ── 날짜 상세 시트 ───────────────────────────────────────────────────── */
  function openDay(dateStr) {
    selected = dateStr;
    renderGrid();
    openSheet('', function (body) { body.appendChild(dayPanel(dateStr)); });
  }

  function dayTitle(dateStr) {
    var d = parseISO(dateStr);
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + WEEK_KO[d.getDay()] + '요일';
  }

  function dayPanel(dateStr) {
    var wrap = document.createElement('div');
    var d = parseISO(dateStr);
    var lun = lunarOf(dateStr);
    var y = d.getFullYear(), m = d.getMonth() + 1;
    var list = (monthItems(y, m).get(dateStr) || []);
    var evs = eventsOn(dateStr);
    var church = list.filter(function (o) { return o.group === 'church'; });
    var ord = list.slice().sort(function (a, b) {
      var pa = a.group === 'church' ? 0 : isPublic(a) ? 1 : a.group === 'term' ? 2 : 3;
      var pb = b.group === 'church' ? 0 : isPublic(b) ? 1 : b.group === 'term' ? 2 : 3;
      return pa - pb;
    });
    var head = document.createElement('div');
    head.className = 'dayhead';
    head.innerHTML =
      '<div><b>' + dayTitle(dateStr) + '</b>' +
      '<span class="sub">' + dateStr.replace(/-/g, '.') + (lun ? ' · 음력 ' + esc(lun.long) : '') + '</span></div>' +
      (church.length ? '<span class="seal2">' + esc(church[0].name) + '</span>' : '');
    wrap.appendChild(head);

    if (ord.length) {
      var groups = [], gidx = {};
      ord.forEach(function (it) {
        var key = String(it.name).trim();
        if (gidx[key] == null) { gidx[key] = groups.length; groups.push({ name: it.name, items: [it] }); }
        else groups[gidx[key]].items.push(it);
      });
      var items = document.createElement('div');
      items.className = 'items';
      items.innerHTML = groups.map(function (g) {
        var meta = [];
        var churchItem = null;
        var pub = false;
        g.items.forEach(function (it) {
          if (it.group === 'church') { churchItem = it; meta.push('교회력' + (it.custom ? ' · 직접 추가' : it.edited ? ' · 수정함' : '')); }
          if (it.group === 'world') { meta.push(it.country + (it.public === false ? ' · 근무일' : '')); if (it.public !== false) pub = true; }
          if (it.group === 'kr') { meta.push('한국 공휴일'); pub = true; }
          if (it.group === 'term') meta.push('24절기');
          if (it.group === 'fest') meta.push('전통 명절');
          if (it.group === 'mem' || it.group === 'more') meta.push('기념일');
          if (it.group === 'ca') meta.push('캐나다 기념일');
          if (it.group === 'nb') meta.push('NB주 휴일');
          if (it.alt) meta.push(it.alt);
        });
        meta = meta.filter(function (x, i, a) { return a.indexOf(x) === i; });
        var acts = churchItem
          ? '<span class="acts"><button type="button" data-act="edit-church" data-id="' + churchItem.id + '" data-date="' + churchItem.date + '">수정</button>' +
            '<button type="button" class="del" data-act="del-church" data-id="' + churchItem.id + '" data-date="' + churchItem.date + '">삭제</button></span>'
          : '';
        return '<div class="item ' + (churchItem ? 'church' : '') + '">' +
          '<span class="body"><p class="t" style="color:' + (churchItem ? 'var(--gold-deep)' : pub ? 'var(--red)' : 'var(--ink)') + '">' +
            esc(g.name) + '</p>' +
            '<span class="meta" style="display:flex;gap:6px;flex-wrap:wrap;font-size:11px;color:var(--muted);margin-top:2px">' +
              meta.map(function (x) { return '<span>' + esc(x) + '</span>'; }).join('') +
            '</span></span>' + acts + '</div>';
      }).join('');
      wrap.appendChild(items);
    } else {
      var none = document.createElement('p');
      none.className = 'empty';
      none.style.padding = '4px 0 12px';
      none.textContent = '이 날은 표시되는 절기가 없습니다.';
      wrap.appendChild(none);
    }

    var secTitle = document.createElement('div');
    secTitle.className = 'sect-title';
    secTitle.textContent = '목회 일정';
    wrap.appendChild(secTitle);

    if (evs.length) {
      var box = document.createElement('div');
      box.className = 'items';
      box.innerHTML = evs.map(function (o) {
        return '<div class="item event">' +
          '<span class="body"><p class="t">' + (o.time ? '<span class="time" style="margin-right:6px">' + esc(o.time) + '</span>' : '') + esc(o.title) +
            (o.repeat ? ' <span class="tag">반복</span>' : '') + '</p>' +
            (o.note ? '<p class="note">' + esc(o.note) + '</p>' : '') + '</span>' +
          '<span class="acts"><button type="button" data-act="edit-event" data-id="' + o.eventId + '" data-date="' + dateStr + '">수정</button>' +
          '<button type="button" class="del" data-act="del-event" data-id="' + o.eventId + '" data-date="' + dateStr + '">삭제</button></span></div>';
      }).join('');
      wrap.appendChild(box);
    } else {
      var p = document.createElement('p');
      p.className = 'help';
      p.style.marginBottom = '10px';
      p.textContent = '이 날에 적어 둔 일정이 없습니다.';
      wrap.appendChild(p);
    }

    var add = document.createElement('button');
    add.type = 'button';
    add.className = 'btn gold';
    add.style.width = '100%';
    add.textContent = '＋ 이 날 일정 추가';
    add.addEventListener('click', function () { openEventForm(null, dateStr); });
    wrap.appendChild(add);

    var noteRow = document.createElement('div');
    noteRow.className = 'btnrow';
    noteRow.innerHTML = '<button type="button" class="btn ghost" data-act="note" data-kind="prayer">이달의 기도 제목</button>' +
      '<button type="button" class="btn ghost" data-act="note" data-kind="memo">목회 메모</button>';
    wrap.appendChild(noteRow);

    return wrap;
  }

  /* ── 일정 폼 ──────────────────────────────────────────────────────────── */
  function openEventForm(eventId, dateStr) {
    var ev = eventId ? events.get(eventId) : null;
    var isNew = !ev;
    var base = {
      id: ev ? ev.id : newId(),
      date: ev ? ev.date : (dateStr || selected || todayISO()),
      time: ev ? ev.time || '' : '',
      title: ev ? ev.title : '',
      note: ev ? ev.note || '' : '',
      rep: ev && ev.rep ? Object.assign({ kind: 'none', days: [], mode: 'date', until: '' }, ev.rep) : { kind: 'none', days: [], mode: 'date', until: '' },
      skip: ev && Array.isArray(ev.skip) ? ev.skip.slice() : []
    };

    pushSheet(isNew ? '일정 추가' : '일정 수정', function (body) {
      var form = document.createElement('form');
      form.setAttribute('novalidate', 'novalidate');
      form.innerHTML =
        '<div class="field"><span>제목</span><input type="text" id="evTitle" maxlength="80" value="' + esc(base.title) + '" placeholder="예: 새벽예배 인도 · 심방 · 당회"></div>' +
        '<div class="grid2">' +
          '<div class="field"><span>날짜</span><input type="date" id="evDate" value="' + base.date + '" min="2026-01-01" max="2100-12-31"></div>' +
          '<div class="field"><span>시간 <em>선택</em></span><input type="time" id="evTime" value="' + esc(base.time) + '"></div>' +
        '</div>' +
        '<div class="field"><span>상세 내용 <em>선택</em></span><textarea id="evNote" placeholder="장소, 순서, 함께하는 사람 등">' + esc(base.note) + '</textarea></div>' +
        '<div class="field"><span>반복</span><div class="seg" id="evRep">' +
          ['none:반복 없음', 'weekly:매주', 'monthly:매월'].map(function (x) {
            var v = x.split(':')[0];
            return '<button type="button" data-rep="' + v + '" class="' + (base.rep.kind === v ? 'on' : '') + '">' + x.split(':')[1] + '</button>';
          }).join('') + '</div></div>' +
        '<div id="repBox"></div>' +
        '<p class="help" id="evHint"></p>' +
        '<div class="btnrow"><button type="button" class="btn ghost" data-act="close">취소</button>' +
        '<button type="submit" class="btn gold">저장</button></div>' +
        (isNew ? '' : '<div class="btnrow" style="margin-top:10px"><button type="button" class="btn danger" id="evDelete">이 일정 삭제</button></div>');

      body.appendChild(form);

      var repKind = base.rep.kind;
      var repDays = base.rep.days && base.rep.days.length ? base.rep.days.slice() : [weekdayOf(base.date)];
      var repMode = base.rep.mode || 'date';

      function drawRep() {
        var box = form.querySelector('#repBox');
        if (repKind === 'none') { box.innerHTML = ''; form.querySelector('#evHint').textContent = ''; return; }
        var html = '';
        if (repKind === 'weekly') {
          html += '<div class="field"><span>반복할 요일</span><div class="seg" id="repDays">' +
            WEEK_KO.map(function (w, i) {
              return '<button type="button" data-day="' + i + '" class="' + (repDays.indexOf(i) >= 0 ? 'on' : '') + '">' + w + '</button>';
            }).join('') + '</div></div>';
        } else {
          html += '<div class="field"><span>매월 언제</span><div class="seg" id="repMode">' +
            '<button type="button" data-mode="date" class="' + (repMode === 'date' ? 'on' : '') + '">같은 날짜</button>' +
            '<button type="button" data-mode="nth" class="' + (repMode === 'nth' ? 'on' : '') + '">몇째 ' + WEEK_KO[weekdayOf(form.querySelector('#evDate').value)] + '요일</button>' +
            '</div></div>';
        }
        html += '<div class="field"><span>반복 끝 <em>비우면 그해 12월 31일</em></span><input type="date" id="repUntil" value="' + esc(base.rep.until || '') + '" min="2026-01-01" max="2100-12-31"></div>';
        box.innerHTML = html;
        form.querySelector('#evHint').textContent = '반복 일정은 정한 끝 날짜까지 매달 달력에 나타납니다.';
      }
      drawRep();

      form.querySelector('#evRep').addEventListener('click', function (e) {
        var b = e.target.closest('[data-rep]');
        if (!b) return;
        repKind = b.dataset.rep;
        Array.prototype.forEach.call(form.querySelectorAll('#evRep button'), function (x) { x.classList.toggle('on', x === b); });
        drawRep();
      });

      form.querySelector('#repBox').addEventListener('click', function (e) {
        var b = e.target.closest('[data-day]');
        if (b) {
          var i = Number(b.dataset.day);
          var at = repDays.indexOf(i);
          if (at >= 0) repDays.splice(at, 1); else repDays.push(i);
          if (!repDays.length) repDays.push(i);
          b.classList.toggle('on');
          return;
        }
        var mb = e.target.closest('[data-mode]');
        if (mb) {
          repMode = mb.dataset.mode;
          Array.prototype.forEach.call(form.querySelectorAll('#repMode button'), function (x) { x.classList.toggle('on', x === mb); });
        }
      });

      form.querySelector('#evDate').addEventListener('change', function () { if (repKind === 'monthly') drawRep(); });

      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var title = form.querySelector('#evTitle').value.trim();
        var date = form.querySelector('#evDate').value;
        if (!title) { toast('제목을 적어 주세요'); form.querySelector('#evTitle').focus(); return; }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { toast('날짜를 골라 주세요'); return; }
        var until = form.querySelector('#repUntil') ? form.querySelector('#repUntil').value : '';
        var out = {
          id: base.id,
          date: date,
          time: form.querySelector('#evTime').value || '',
          title: title,
          note: form.querySelector('#evNote').value.trim(),
          rep: repKind === 'none' ? { kind: 'none', days: [], mode: 'date', until: '' } :
            { kind: repKind, days: repKind === 'weekly' ? repDays.slice() : [], mode: repMode, until: until || '' },
          skip: base.skip,
          created: ev ? ev.created : Date.now()
        };
        saveEvent(out);
        eventsVersion++;
        clearCaches();
        toast(isNew ? '일정을 더했습니다' : '일정을 고쳤습니다');
        popSheet();
        render();
      });

      if (!isNew) {
        form.querySelector('#evDelete').addEventListener('click', function () {
          confirmSheet('이 일정을 지울까요?', '“' + base.title + '”', '지우면 되돌릴 수 없습니다.', '지우기', function () {
            deleteEvent(base.id);
            eventsVersion++;
            clearCaches();
            toast('일정을 지웠습니다');
            closeSheet();
            render();
          });
        });
      }
    });
  }

  /* ── 확인 시트 ────────────────────────────────────────────────────────── */
  function confirmSheet(title, subject, note, okLabel, onOk) {
    pushSheet(title, function (body) {
      var d = document.createElement('div');
      d.innerHTML = '<p style="font-size:15px;line-height:1.6;margin-bottom:6px">' + esc(subject) + '</p>' +
        (note ? '<p class="help" style="margin-bottom:14px">' + esc(note) + '</p>' : '') +
        '<div class="btnrow"><button type="button" class="btn ghost" id="cNo">취소</button>' +
        '<button type="button" class="btn danger" id="cYes">' + esc(okLabel) + '</button></div>';
      body.appendChild(d);
      d.querySelector('#cNo').addEventListener('click', popSheet);
      d.querySelector('#cYes').addEventListener('click', function () {
        popSheet();
        onOk();
      });
    });
  }

  /* ── 기도 제목·메모 시트 ──────────────────────────────────────────────── */
  function openNote(kind) {
    var y = view.y, m = view.m;
    var data = getNote(y, m);
    var title = kind === 'prayer' ? '이달의 기도 제목' : '목회 메모';
    pushSheet(title + ' · ' + y + '년 ' + m + '월', function (body) {
      var d = document.createElement('div');
      d.innerHTML = '<div class="field"><span>' + (kind === 'prayer' ? '이달의 기도 제목' : '목회 메모') +
        ' <em>긴 글도 좋습니다</em></span><textarea id="noteText" style="min-height:240px" placeholder="' +
        (kind === 'prayer' ? '이달에 함께 기도할 제목을 적어 주세요.' : '심방·당회·행정 등 기억할 일을 적어 주세요.') + '">' +
        esc(kind === 'prayer' ? data.prayer : data.memo) + '</textarea></div>' +
        '<p class="help" id="noteState">적는 대로 이 기기에 저장됩니다.</p>' +
        '<div class="btnrow"><button type="button" class="btn ghost" data-act="close">닫기</button>' +
        '<button type="button" class="btn primary" id="noteDone">저장하고 닫기</button></div>';
      body.appendChild(d);
      var ta = d.querySelector('#noteText');
      var timer = null;
      ta.addEventListener('input', function () {
        clearTimeout(timer);
        d.querySelector('#noteState').textContent = '저장 중…';
        timer = setTimeout(function () {
          var cur = getNote(y, m);
          if (kind === 'prayer') cur.prayer = ta.value; else cur.memo = ta.value;
          saveNote(y, m, cur);
          d.querySelector('#noteState').textContent = '저장했습니다.';
          renderNotesPreview();
        }, 500);
      });
      d.querySelector('#noteDone').addEventListener('click', function () {
        var cur = getNote(y, m);
        if (kind === 'prayer') cur.prayer = ta.value; else cur.memo = ta.value;
        saveNote(y, m, cur);
        renderNotesPreview();
        toast('저장했습니다');
        popSheet();
      });
      setTimeout(function () { ta.focus(); }, 120);
    });
  }

  /* ── 월 선택 시트 ─────────────────────────────────────────────────────── */
  function openMonthPicker() {
    openSheet('연도와 달 고르기', function (body) {
      var d = document.createElement('div');
      d.innerHTML =
        '<div class="btnrow" style="margin-bottom:12px">' +
          '<button type="button" class="btn ghost" id="py">‹ ' + (view.y - 1) + '년</button>' +
          '<button type="button" class="btn primary" id="cy" style="flex:1.4">' + view.y + '년</button>' +
          '<button type="button" class="btn ghost" id="ny">' + (view.y + 1) + '년 ›</button>' +
        '</div>' +
        '<div class="grid3" id="mp" style="gap:8px"></div>' +
        '<p class="help">2026년부터 2100년까지 옮겨 다닐 수 있습니다. 달을 누르면 바로 그 달로 갑니다.</p>';
      body.appendChild(d);
      function drawMonths(y) {
        d.querySelector('#cy').textContent = y + '년';
        d.querySelector('#py').textContent = '‹ ' + (y - 1) + '년';
        d.querySelector('#ny').textContent = (y + 1) + '년 ›';
        d.querySelector('#mp').innerHTML = MONTH_EN.map(function (en, i) {
          var on = (y === view.y && i + 1 === view.m) ? ' on' : '';
          return '<button type="button" class="btn' + (on ? ' primary' : '') + '" data-ym="' + y + '-' + (i + 1) + '" style="flex-direction:column;gap:1px;padding:10px 6px">' +
            '<b style="font-family:var(--font-title);font-size:16px">' + (i + 1) + '월</b>' +
            '<span style="font-size:9px;letter-spacing:.12em;opacity:.7;font-family:var(--font-mono)">' + en.slice(0, 3) + '</span></button>';
        }).join('');
      }
      var y = view.y;
      drawMonths(y);
      d.querySelector('#py').addEventListener('click', function () { if (y > MIN_YEAR) { y--; drawMonths(y); } });
      d.querySelector('#ny').addEventListener('click', function () { if (y < MAX_YEAR) { y++; drawMonths(y); } });
      d.querySelector('#mp').addEventListener('click', function (e) {
        var b = e.target.closest('[data-ym]');
        if (!b) return;
        var p = b.dataset.ym.split('-').map(Number);
        view = { y: p[0], m: p[1] };
        closeSheet();
        render();
      });
    });
  }

  /* ── 교단(교회력) 시트 ────────────────────────────────────────────────── */
  function openDenom() {
    openSheet('교단 교회력', function (body) {
      var d = document.createElement('div');
      d.innerHTML = Object.keys(DENOMS).map(function (k) {
        var v = DENOMS[k];
        return '<button type="button" class="item" data-denom="' + k + '" style="width:100%;text-align:left;margin-bottom:7px' +
          (settings.denom === k ? ';border-color:var(--gold-deep);background:rgba(212,175,55,.1)' : '') + '">' +
          '<span class="body"><p class="t">' + esc(v[0]) + (settings.denom === k ? ' ✓' : '') + '</p>' +
          '<span class="note">' + esc(v[1]) + '</span></span></button>';
      }).join('') +
        '<p class="help">교단을 바꾸면 이 해의 교회력이 그 교단 기준으로 다시 표시됩니다. 직접 고친 항목은 ‘교회력 목록’에서 관리합니다.</p>' +
        '<div class="btnrow"><button type="button" class="btn ghost" data-act="church-list">교회력 목록 관리</button></div>';
      body.appendChild(d);
      d.addEventListener('click', function (e) {
        var b = e.target.closest('[data-denom]');
        if (!b) return;
        settings.denom = b.dataset.denom;
        saveSettings();
        clearCaches();
        closeSheet();
        render();
        toast(DENOMS[settings.denom][0] + ' 교회력으로 바꿨습니다');
      });
    });
  }

  /* ── 교회력 목록 관리 ─────────────────────────────────────────────────── */
  function openChurchList() {
    pushSheet('교회력 목록 · ' + view.y + '년', function (body) {
      var d = document.createElement('div');
      var list = churchFor(view.y);
      var rows = list.map(function (it) {
        var dt = it.date.slice(5).replace('-', '.');
        var wd = WEEK_KO[weekdayOf(it.date)];
        return '<div class="item" style="margin-bottom:6px">' +
          '<span class="body"><p class="t">' + esc(it.name) + (it.custom ? ' <span class="tag church">직접</span>' : it.edited ? ' <span class="tag church">수정</span>' : '') + '</p>' +
          '<span class="note">' + dt + ' ' + wd + '요일</span></span>' +
          '<span class="acts"><button type="button" data-cedit="' + it.id + '">수정</button>' +
          '<button type="button" class="del" data-cdel="' + it.id + '">삭제</button></span></div>';
      }).join('');
      d.innerHTML = '<p class="help" style="margin-bottom:10px">' + list.length + '건 · 교단 기본값에 없던 절기를 더하거나 고칠 수 있습니다.</p>' +
        '<div id="clist" style="max-height:46vh;overflow:auto;margin-bottom:12px">' + (rows || '<p class="empty">비어 있습니다. 아래에서 절기를 더해 보세요.</p>') + '</div>' +
        '<div class="btnrow"><button type="button" class="btn gold" id="cadd">＋ 절기 추가</button>' +
        '<button type="button" class="btn ghost" id="creset">교단 기본값으로</button></div>';
      body.appendChild(d);

      function ov() {
        var o = LS.get(K.church(view.y), null) || {};
        return { removed: o.removed || [], added: o.added || [], edited: o.edited || {} };
      }
      d.querySelector('#cadd').addEventListener('click', function () { churchEdit(null); });
      d.querySelector('#creset').addEventListener('click', function () {
        confirmSheet('교회력을 되돌릴까요?', view.y + '년에 직접 고친 교회력', '교단 기본값으로 돌아갑니다.', '되돌리기', function () {
          LS.del(K.church(view.y));
          clearCaches();
          render();
          toast('교단 기본값으로 되돌렸습니다');
          closeSheet();
          openChurchList();
        });
      });
      d.addEventListener('click', function (e) {
        var eb = e.target.closest('[data-cedit]');
        if (eb) {
          var id = eb.dataset.cedit;
          var found = churchFor(view.y).filter(function (x) { return x.id === id; })[0];
          if (found) churchEdit(found);
          return;
        }
        var db = e.target.closest('[data-cdel]');
        if (db) {
          var o = ov();
          var item = churchFor(view.y).filter(function (x) { return x.id === db.dataset.cdel; })[0];
          if (!item) return;
          if (item.custom) o.added = o.added.filter(function (x) { return x.id !== item.id; });
          else o.removed.push(item.id);
          delete o.edited[item.id];
          saveChurchOverride(view.y, o);
          clearCaches();
          render();
          openChurchList();
          return;
        }
      });
    });
  }

  function churchEdit(item) {
    var isNew = !item;
    var base = item ? { id: item.id, date: item.date, name: item.name, custom: !!item.custom } : { id: 'cc-' + Date.now().toString(36), date: selected || iso(view.y, view.m, 1), name: '', custom: true };
    pushSheet(isNew ? '교회력 절기 추가' : '교회력 절기 수정', function (body) {
      var d = document.createElement('div');
      d.innerHTML = '<div class="field"><span>절기 이름</span><input type="text" id="cn" value="' + esc(base.name) + '" placeholder="예: 총회주일 · 추수감사주일"></div>' +
        '<div class="field"><span>날짜</span><input type="date" id="cd" value="' + base.date + '" min="2026-01-01" max="2100-12-31"></div>' +
        '<p class="help">이 해(' + view.y + '년)에만 적용됩니다. 해마다 따로 보관합니다.</p>' +
        '<div class="btnrow"><button type="button" class="btn ghost" data-act="close">취소</button>' +
        '<button type="button" class="btn gold" id="csave">저장</button></div>';
      body.appendChild(d);
      d.querySelector('#csave').addEventListener('click', function () {
        var name = d.querySelector('#cn').value.trim();
        var date = d.querySelector('#cd').value;
        if (!name) { toast('이름을 적어 주세요'); return; }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { toast('날짜를 골라 주세요'); return; }
        var o = LS.get(K.church(view.y), null) || { removed: [], added: [], edited: {} };
        o.removed = o.removed || []; o.added = o.added || []; o.edited = o.edited || {};
        if (base.custom) {
          var existing = o.added.filter(function (x) { return x.id === base.id; })[0];
          if (existing) { existing.name = name; existing.date = date; }
          else o.added.push({ id: base.id, date: date, name: name });
        } else {
          o.edited[base.id] = { date: date, name: name };
        }
        saveChurchOverride(view.y, o);
        clearCaches();
        render();
        toast(isNew ? '절기를 더했습니다' : '절기를 고쳤습니다');
        popSheet();
      });
    });
  }

  function deleteChurchItem(id, dateStr) {
    var item = churchFor(Number(dateStr.slice(0, 4))).filter(function (x) { return x.id === id; })[0];
    if (!item) return;
    confirmSheet('이 절기를 지울까요?', item.date.slice(5).replace('-', '.') + ' ' + item.name, '교회력 목록에서 지웁니다. 언제든 기본값으로 되돌릴 수 있습니다.', '지우기', function () {
      var o = LS.get(K.church(view.y), null) || { removed: [], added: [], edited: {} };
      o.removed = o.removed || []; o.added = o.added || []; o.edited = o.edited || {};
      if (item.custom) o.added = o.added.filter(function (x) { return x.id !== id; });
      else o.removed.push(id);
      delete o.edited[id];
      saveChurchOverride(view.y, o);
      clearCaches();
      render();
      closeSheet();
      toast('절기를 지웠습니다');
    });
  }

  /* ── 설정 시트 ────────────────────────────────────────────────────────── */
  function openSettings() {
    openSheet('설정', function (body) {
      var s = settings;
      var d = document.createElement('div');
      d.innerHTML =
        '<div class="sect-title">교회 정보</div>' +
        '<div class="grid2">' +
          '<label class="field"><span>교회 이름</span><input type="text" data-s="churchKo" value="' + esc(s.churchKo) + '"></label>' +
          '<label class="field"><span>Church (English)</span><input type="text" data-s="churchEn" value="' + esc(s.churchEn) + '"></label>' +
          '<label class="field"><span>목사 이름</span><input type="text" data-s="pastorKo" value="' + esc(s.pastorKo) + '"></label>' +
          '<label class="field"><span>Pastor (English)</span><input type="text" data-s="pastorEn" value="' + esc(s.pastorEn) + '"></label>' +
        '</div>' +
        '<div class="sect-title">표어와 주제 성구</div>' +
        '<label class="field"><span>표어</span><input type="text" data-s="mottoKo" value="' + esc(s.mottoKo) + '" placeholder="예: 다시 일어나 걸어가자"></label>' +
        '<label class="field"><span>표어 (English)</span><input type="text" data-s="mottoEn" value="' + esc(s.mottoEn) + '" placeholder="Rise and Walk"></label>' +
        '<div class="grid2">' +
          '<label class="field"><span>성구 1 · 역본</span><input type="text" data-s="ref1Ko" value="' + esc(s.ref1Ko) + '" placeholder="이사야 60:1"></label>' +
          '<label class="field"><span>성구 1 · English</span><input type="text" data-s="ref1En" value="' + esc(s.ref1En) + '" placeholder="Isaiah 60:1"></label>' +
        '</div>' +
        '<label class="field"><span>성구 1 본문 <em>' + esc(s.versionKo) + '</em></span><textarea data-s="text1Ko" style="min-height:72px">' + esc(s.text1Ko) + '</textarea></label>' +
        '<label class="field"><span>성구 1 본문 <em>' + esc(s.versionEn) + '</em></span><textarea data-s="text1En" style="min-height:72px">' + esc(s.text1En) + '</textarea></label>' +
        '<div class="grid2">' +
          '<label class="field"><span>성구 2 · 역본</span><input type="text" data-s="ref2Ko" value="' + esc(s.ref2Ko) + '"></label>' +
          '<label class="field"><span>성구 2 · English</span><input type="text" data-s="ref2En" value="' + esc(s.ref2En) + '"></label>' +
        '</div>' +
        '<label class="field"><span>성구 2 본문</span><textarea data-s="text2Ko" style="min-height:60px">' + esc(s.text2Ko) + '</textarea></label>' +
        '<label class="field"><span>성구 2 본문 English</span><textarea data-s="text2En" style="min-height:60px">' + esc(s.text2En) + '</textarea></label>' +

        '<div class="sect-title">교단 교회력</div>' +
        '<div class="seg" id="denomSeg">' + Object.keys(DENOMS).map(function (k) {
          return '<button type="button" data-denom="' + k + '" class="' + (s.denom === k ? 'on' : '') + '">' + esc(DENOMS[k][0]) + '</button>';
        }).join('') + '</div>' +
        '<p class="help" id="denomNote">' + esc(DENOMS[s.denom] ? DENOMS[s.denom][1] : '') + '</p>' +
        '<div class="btnrow"><button type="button" class="btn ghost" data-act="church-list">교회력 목록 관리</button></div>' +

        '<div class="sect-title">표시할 절기</div>' +
        '<div class="seg" id="groupSeg">' + Object.keys(GROUPS).map(function (g) {
          return '<button type="button" data-group="' + g + '" class="' + (s.groups[g] ? 'on' : '') + '">' + esc(GROUPS[g]) + '</button>';
        }).join('') + '</div>' +
        '<p class="help">한국 공휴일과 24절기가 기본입니다. 기념일까지 켜면 달력이 촘촘해집니다.</p>' +
        '<div class="btnrow"><button type="button" class="btn ghost" data-act="countries">나라·지역 절기 고르기 (' + countryCodes.length + '곳)</button></div>' +

        '<div class="sect-title">테마 색상 <em style="font-size:11px;color:var(--muted);font-weight:400">12가지</em></div>' +
        '<div class="palette" id="palette"></div>' +
        '<div class="btnrow" style="margin-top:10px">' +
          '<button type="button" class="btn ghost" id="applyMonth">이 달에 적용</button>' +
          '<button type="button" class="btn ghost" id="applyAll">12개월 전체 적용</button>' +
        '</div>' +

        '<div class="sect-title">인쇄 용지</div>' +
        '<div class="seg" id="paperSeg">' +
          '<button type="button" data-paper="letter" class="' + (s.paper === 'letter' ? 'on' : '') + '">Letter 가로 (11×8.5in)</button>' +
          '<button type="button" data-paper="tabloid" class="' + (s.paper === 'tabloid' ? 'on' : '') + '">타블로이드 (11×17in)</button>' +
        '</div>' +

        '<div class="sect-title">사본 저장과 불러오기</div>' +
        '<p class="help">한 사본에 설정·나라·모든 해의 일정과 기도 제목이 들어갑니다. 중요한 작업 뒤에 사본을 받아 두세요.</p>' +
        '<div class="btnrow">' +
          '<button type="button" class="btn primary" id="exportBtn">사본 저장 (.json)</button>' +
          '<button type="button" class="btn ghost" id="importBtn">사본 불러오기</button>' +
        '</div>' +
        '<p class="help" id="saveState"></p>';

      body.appendChild(d);

      var pending = {};
      var saveTimer = null;
      d.addEventListener('input', function (e) {
        var f = e.target.closest('[data-s]');
        if (!f) return;
        var key = f.dataset.s;
        pending[key] = f.value;
        if (key === 'churchKo' || key === 'churchEn' || key === 'pastorKo' || key === 'pastorEn') {
          settings[key] = f.value;
          renderHeader();
        }
        clearTimeout(saveTimer);
        saveTimer = setTimeout(function () {
          Object.keys(pending).forEach(function (k) { settings[k] = pending[k]; });
          pending = {};
          saveSettings();
          render(); // 캐시 갱신 없이 화면 값만 다시
        }, 600);
      });
      d.addEventListener('change', function (e) {
        var f = e.target.closest('[data-s]');
        if (!f) return;
        settings[f.dataset.s] = f.value;
        saveSettings();
        render();
      });

      d.querySelector('#denomSeg').addEventListener('click', function (e) {
        var b = e.target.closest('[data-denom]');
        if (!b) return;
        settings.denom = b.dataset.denom;
        saveSettings();
        clearCaches();
        Array.prototype.forEach.call(d.querySelectorAll('#denomSeg button'), function (x) { x.classList.toggle('on', x === b); });
        d.querySelector('#denomNote').textContent = DENOMS[settings.denom][1];
        render();
        toast(DENOMS[settings.denom][0] + ' 교회력으로 바꿨습니다');
      });

      d.querySelector('#groupSeg').addEventListener('click', function (e) {
        var b = e.target.closest('[data-group]');
        if (!b) return;
        var g = b.dataset.group;
        settings.groups[g] = !settings.groups[g];
        b.classList.toggle('on');
        saveSettings();
        clearCaches();
        render();
      });

      // 팔레트
      var pal = d.querySelector('#palette');
      pal.innerHTML = PALETTE.map(function (p, i) {
        var on = s.themeMap[view.m - 1] === i;
        return '<button type="button" class="sw' + (on ? ' on' : '') + '" data-pal="' + i + '" title="' + esc(p[4]) + '">' +
          '<i style="background:linear-gradient(135deg,' + p[0] + ',' + p[1] + ')"></i><span>' + esc(p[4]) + '</span></button>';
      }).join('');
      pal.addEventListener('click', function (e) {
        var b = e.target.closest('[data-pal]');
        if (!b) return;
        var i = Number(b.dataset.pal);
        Array.prototype.forEach.call(pal.querySelectorAll('.sw'), function (x) { x.classList.toggle('on', x === b); });
        pal.dataset.pick = String(i);
      });
      d.querySelector('#applyMonth').addEventListener('click', function () {
        var i = Number(pal.dataset.pick != null ? pal.dataset.pick : s.themeMap[view.m - 1]);
        settings.themeMap[view.m - 1] = i;
        saveSettings();
        applyAccent();
        toast(view.m + '월 테마를 ' + PALETTE[i][4] + '(으)로 바꿨습니다');
      });
      d.querySelector('#applyAll').addEventListener('click', function () {
        var i = Number(pal.dataset.pick != null ? pal.dataset.pick : s.themeMap[view.m - 1]);
        settings.themeMap = new Array(12).fill(i);
        saveSettings();
        applyAccent();
        toast('12개월 모두 ' + PALETTE[i][4] + '(으)로 바꿨습니다');
      });

      d.querySelector('#paperSeg').addEventListener('click', function (e) {
        var b = e.target.closest('[data-paper]');
        if (!b) return;
        settings.paper = b.dataset.paper;
        saveSettings();
        Array.prototype.forEach.call(d.querySelectorAll('#paperSeg button'), function (x) { x.classList.toggle('on', x === b); });
      });

      d.querySelector('#exportBtn').addEventListener('click', exportJSON);
      d.querySelector('#importBtn').addEventListener('click', function () { $('importFile').click(); });
    });
  }

  /* ── 나라·지역 시트 ───────────────────────────────────────────────────── */
  var PINNED = 'US CA GB AU NZ JP PH TH KH VN ID MY SG IN MN CN TW KE'.split(' ');
  var ALIASES = {
    US: 'USA 미합중국 미주 아메리카', GB: 'UK 잉글랜드 웨일스 England Wales', AU: '오스트레일리아 Australia',
    NZ: '뉴질랜드', JP: '日本', CN: '중화인민공화국 中国', TW: '타이완 Taiwan', PH: '필리핀 Philippines',
    TH: '타이 ประเทศไทย', VN: '베트남 Vietnam', MM: '버마 Burma', KH: '캄보디아 Cambodia',
    KZ: '카자흐스탄', KG: '키르기즈스탄 키르기즈', LA: '라오 Laos', TR: '터키 Turkiye Turkey',
    AE: 'UAE 두바이 아부다비', SA: '사우디', KP: '북한 조선', TL: '동티모르 East Timor',
    IN: '인도 India', LK: '실론', RU: '러시아', ZA: '남아공', HK: '홍콩', MO: '마카오',
    BN: '브루나이', ID: '인도네시아', DE: '독일', MN: '몽골', NP: '네팔', CA: '캐나다 Canada'
  };

  function searchKey(t) {
    return String(t || '').trim().toLowerCase().replace(/[\s·._-]/g, '');
  }
  var nationTerms = null;
  function buildNationTerms() {
    if (nationTerms) return nationTerms;
    nationTerms = {};
    Object.keys(WORLD.countries).forEach(function (code) {
      var c = WORLD.countries[code];
      var regions = Object.keys(WORLD.regions).filter(function (r) {
        return String(WORLD.regions[r]).split(' ').indexOf(code) >= 0;
      });
      nationTerms[code] = searchKey([code, c.ko, c.en, ALIASES[code] || ''].concat(regions).join(' '));
    });
    return nationTerms;
  }

  function openCountries() {
    openSheet('나라·지역 절기', function (body) {
      var d = document.createElement('div');
      d.innerHTML =
        '<div class="nation-search">' +
          '<input type="text" id="nationQ" placeholder="나라 이름 · 영어 · 코드로 찾기" autocomplete="off">' +
          '<select id="nationRegion"><option value="">전체 지역</option></select>' +
        '</div>' +
        '<p class="help" style="margin-bottom:10px">선교지 나라를 켜면 그 나라 공휴일과 기념일이 달력과 인쇄물에 함께 표시됩니다. (208개국·지역)</p>' +
        '<div id="nationList"></div>' +
        '<div class="picked-bar"><span id="pickedCount"></span>' +
          '<span style="display:flex;gap:8px"><button type="button" class="btn ghost" id="nationReset" style="padding:7px 11px;font-size:13px">초기화</button>' +
          '<button type="button" class="btn primary" id="nationDone" style="padding:7px 14px;font-size:13px">완료</button></span></div>';
      body.appendChild(d);

      var regionSel = d.querySelector('#nationRegion');
      Object.keys(WORLD.regions).forEach(function (r) {
        var o = document.createElement('option');
        o.value = r;
        o.textContent = r;
        regionSel.appendChild(o);
      });

      var q = '';
      var region = '';
      function matches(code) {
        if (!q) return true;
        return buildNationTerms()[code].indexOf(q) >= 0;
      }
      function draw() {
        var list = d.querySelector('#nationList');
        var groups = [];
        if (region) {
          groups.push([region, String(WORLD.regions[region] || '').split(' ')]);
        } else if (!q) {
          groups.push(['자주 쓰는 나라', PINNED.filter(function (c) { return WORLD.countries[c]; })]);
          groups.push(['선택한 나라', countryCodes.slice()]);
          Object.keys(WORLD.regions).forEach(function (r) { groups.push([r, String(WORLD.regions[r]).split(' ')]); });
        } else {
          var all = Object.keys(WORLD.countries).filter(matches);
          groups.push(['찾은 나라', all]);
        }
        var html = '';
        groups.forEach(function (g) {
          var codes = g[1].filter(function (c) { return WORLD.countries[c] && matches(c); });
          if (!codes.length) return;
          html += '<div class="nation-group"><h3>' + esc(g[0]) + ' <span style="font-weight:400">' + codes.length + '</span></h3><div class="nation-grid">';
          codes.forEach(function (code) {
            var c = WORLD.countries[code];
            var on = countryCodes.indexOf(code) >= 0;
            var cnt = countryCount(code, view.y);
            html += '<button type="button" class="nation' + (on ? ' on' : '') + '" data-code="' + code + '">' +
              '<span class="cb">' + (on ? '✓' : '') + '</span>' +
              '<span class="nm">' + esc(c.ko) + '</span><span class="ct">' + cnt + '</span></button>';
          });
          html += '</div></div>';
        });
        list.innerHTML = html || '<p class="empty">해당하는 나라가 없습니다.</p>';
        d.querySelector('#pickedCount').textContent = '선택 ' + countryCodes.length + '곳' +
          (countryCodes.length ? ' · ' + countryCodes.map(function (c) { return WORLD.countries[c].ko; }).slice(0, 3).join(', ') + (countryCodes.length > 3 ? ' …' : '') : '');
      }
      draw();

      d.querySelector('#nationQ').addEventListener('input', function (e) {
        q = searchKey(e.target.value);
        draw();
      });
      regionSel.addEventListener('change', function (e) { region = e.target.value; draw(); });
      d.querySelector('#nationList').addEventListener('click', function (e) {
        var b = e.target.closest('[data-code]');
        if (!b) return;
        var code = b.dataset.code;
        var at = countryCodes.indexOf(code);
        if (at >= 0) countryCodes.splice(at, 1);
        else {
          if (code === 'GB' || code === 'AU') {
            var fam = code.split('-')[0];
            countryCodes = countryCodes.filter(function (k) { return k.split('-')[0] !== fam; });
          }
          countryCodes.push(code);
        }
        saveCountries();
        clearCaches();
        render();
        draw();
        updatePicked();
      });
      d.querySelector('#nationReset').addEventListener('click', function () {
        countryCodes = ['US'];
        saveCountries();
        clearCaches();
        render();
        draw();
        updatePicked();
        toast('미국만 표시합니다');
      });
      d.querySelector('#nationDone').addEventListener('click', function () {
        closeSheet();
        render();
        toast('선택한 나라를 달력에 넣었습니다');
      });
      function updatePicked() { render(); }
    });
  }

  /* ── 인쇄 시트 ────────────────────────────────────────────────────────── */
  function openPrint() {
    openSheet('인쇄 · PDF', function (body) {
      var d = document.createElement('div');
      d.innerHTML =
        '<div class="sect-title">인쇄할 범위</div>' +
        '<div class="seg" id="prRange">' +
          '<button type="button" data-range="one" class="on">이 달</button>' +
          '<button type="button" data-range="quarter">3개월</button>' +
          '<button type="button" data-range="year">12개월</button>' +
          '<button type="button" data-range="next">다음 해 12개월</button>' +
        '</div>' +
        '<div class="sect-title">용지</div>' +
        '<div class="seg" id="prPaper">' +
          '<button type="button" data-paper="letter" class="' + (settings.paper === 'letter' ? 'on' : '') + '">Letter 가로 11×8.5in</button>' +
          '<button type="button" data-paper="tabloid" class="' + (settings.paper === 'tabloid' ? 'on' : '') + '">타블로이드 11×17in</button>' +
        '</div>' +
        '<div class="sect-title">함께 넣기</div>' +
        '<div class="seg" id="prParts">' +
          '<button type="button" data-part="notes" class="' + (settings.printNotes ? 'on' : '') + '">기도 제목·메모</button>' +
          '<button type="button" data-part="events" class="' + (settings.printEvents ? 'on' : '') + '">목회 일정</button>' +
        '</div>' +
        '<p class="help">기도 제목과 메모가 들어가니 교인들과 나누기 전에 내용을 확인하세요.<br>' +
          '브라우저 인쇄 창에서 <b>머리글·바닥글 끄기</b>, <b>배경 그래픽 켜기</b>, 같은 용지와 <b>가로</b> 방향을 확인하세요. PDF로 저장해도 됩니다.</p>' +
        '<div id="prPreviewBox"></div>' +
        '<div class="btnrow" style="margin-top:12px">' +
          '<button type="button" class="btn ghost" id="prPreview">미리보기</button>' +
          '<button type="button" class="btn gold" id="prGo">인쇄하기</button>' +
        '</div>';
      body.appendChild(d);

      var range = 'one';
      var paper = settings.paper;
      d.querySelector('#prRange').addEventListener('click', function (e) {
        var b = e.target.closest('[data-range]');
        if (!b) return;
        range = b.dataset.range;
        Array.prototype.forEach.call(d.querySelectorAll('#prRange button'), function (x) { x.classList.toggle('on', x === b); });
        d.querySelector('#prPreviewBox').innerHTML = '';
      });
      d.querySelector('#prPaper').addEventListener('click', function (e) {
        var b = e.target.closest('[data-paper]');
        if (!b) return;
        paper = b.dataset.paper;
        settings.paper = paper;
        saveSettings();
        Array.prototype.forEach.call(d.querySelectorAll('#prPaper button'), function (x) { x.classList.toggle('on', x === b); });
        d.querySelector('#prPreviewBox').innerHTML = '';
      });
      d.querySelector('#prParts').addEventListener('click', function (e) {
        var b = e.target.closest('[data-part]');
        if (!b) return;
        if (b.dataset.part === 'notes') settings.printNotes = !settings.printNotes;
        else settings.printEvents = !settings.printEvents;
        saveSettings();
        b.classList.toggle('on');
        d.querySelector('#prPreviewBox').innerHTML = '';
      });

      d.querySelector('#prPreview').addEventListener('click', function () {
        var months = rangeMonths(range);
        var box = d.querySelector('#prPreviewBox');
        box.innerHTML = '<div class="pr-preview" id="prPrev"></div>';
        var host = box.querySelector('#prPrev');
        var pages = makePages(months, paper);
        pages.slice(0, 2).forEach(function (p) {
          var stage = document.createElement('div');
          stage.className = 'pr-stage';
          var clone = p.cloneNode(true);
          stage.appendChild(clone);
          host.appendChild(stage);
          var pw = (paper === 'tabloid' ? 17 : 11) * 96;
          var avail = host.clientWidth - 20;
          var scale = Math.min(1, avail / pw);
          clone.style.transform = 'scale(' + scale + ')';
          stage.style.height = (clone.offsetHeight * scale) + 'px';
        });
        if (pages.length > 2) {
          var more = document.createElement('p');
          more.className = 'help';
          more.style.margin = '0 0 4px';
          more.textContent = '모두 ' + pages.length + '장입니다. 인쇄하면 전체가 나옵니다.';
          host.insertBefore(more, host.firstChild);
        }
      });

      d.querySelector('#prGo').addEventListener('click', function () {
        var months = rangeMonths(range);
        doPrint(months, paper);
      });
    });
  }

  function rangeMonths(range) {
    var out = [];
    if (range === 'one') out.push({ y: view.y, m: view.m });
    else if (range === 'quarter') {
      for (var i = 0; i < 3; i++) {
        var m = view.m + i;
        out.push({ y: view.y + Math.floor((m - 1) / 12), m: ((m - 1) % 12) + 1 });
      }
    } else if (range === 'year') {
      for (var k = 1; k <= 12; k++) out.push({ y: view.y, m: k });
    } else {
      for (var n = 1; n <= 12; n++) out.push({ y: view.y + 1, m: n });
    }
    return out;
  }

  /* ── 인쇄 페이지 만들기 ───────────────────────────────────────────────── */
  function makePages(months, paper) {
    return months.map(function (mo) { return printPage(mo.y, mo.m, paper); });
  }

  function buildPrint(months, paper, cb) {
    var root = $('printRoot');
    root.innerHTML = '';
    var pages = makePages(months, paper);
    pages.forEach(function (p) { root.appendChild(p); });
    if (cb) cb(pages);
    return pages;
  }

  function printPage(y, m, paper) {
    var page = document.createElement('div');
    page.className = 'pr-page' + (paper === 'tabloid' ? ' tabloid' : '');
    var pal = PALETTE[settings.themeMap[m - 1] || 0];
    page.style.setProperty('--pr-accent', pal[0]);
    page.style.setProperty('--pr-gold', pal[1] === '#245983' ? '#9A6B18' : pal[1]);
    var firstDow = new Date(y, m - 1, 1).getDay();
    var lastDay = daysInMonth(y, m);
    var rows = Math.ceil((firstDow + lastDay) / 7);
    var total = rows * 7;
    var lunar = lunarTable(y);
    var items = monthItems(y, m);
    var evs = settings.printEvents ? eventsInMonth(y, m) : [];
    var evMap = new Map();
    evs.forEach(function (o) {
      if (!evMap.has(o.date)) evMap.set(o.date, []);
      evMap.get(o.date).push(o);
    });
    var note = getNote(y, m);
    var cells = [];
    for (var i = 0; i < total; i++) {
      var day, cls = 'pr-cell', pad = false;
      if (i < firstDow) { pad = true; day = daysInMonth(m === 1 ? y - 1 : y, m === 1 ? 12 : m - 1) - firstDow + 1 + i; }
      else if (i >= firstDow + lastDay) { pad = true; day = i - firstDow - lastDay + 1; }
      else day = i - firstDow + 1;
      var date = pad ? '' : iso(y, m, day);
      var dow = i % 7;
      if (dow === 0) cls += ' sun';
      if (dow === 6) cls += ' sat';
      var list = date ? (items.get(date) || []) : [];
      var elist = date ? (evMap.get(date) || []) : [];
      if (list.some(isPublic)) cls += ' holi';
      var lun = date ? lunar[date] : null;
      var lines = [];
      var seenName = {};
      function addLine(cls, name) {
        var key = String(name).trim();
        if (seenName[key]) return;
        seenName[key] = 1;
        lines.push('<p class="' + cls + '">' + esc(name) + '</p>');
      }
      list.filter(function (o) { return o.group === 'church'; }).slice(0, 2).forEach(function (o) {
        addLine('church', o.name);
      });
      list.filter(isPublic).slice(0, 2).forEach(function (o) {
        addLine('holi', o.group === 'world' && countryCodes.length > 1 ? o.country + ' ' + o.name : o.name);
      });
      list.filter(function (o) { return o.group === 'term'; }).slice(0, 1).forEach(function (o) {
        addLine('term', o.name);
      });
      list.filter(function (o) {
        return o.group !== 'church' && !isPublic(o) && o.group !== 'term';
      }).slice(0, 1).forEach(function (o) {
        addLine('mem', o.name);
      });
      elist.slice(0, 3).forEach(function (o) {
        addLine('ev', (o.time ? o.time + ' ' : '') + o.title);
      });
      var hiddenCount = list.length + elist.length - lines.length;
      if (hiddenCount > 0 && date) lines.push('<p class="mem">외 ' + hiddenCount + '건</p>');
      cells.push('<div class="' + cls + '">' +
        '<div class="n">' + day + '<i>' + (!pad && lun ? esc(lun.short) : '') + '</i></div>' +
        '<div class="ls">' + lines.join('') + '</div></div>');
    }
    var verseText = settings.text1Ko || settings.text1En || '';
    var verseRef = [settings.ref1Ko, settings.ref1En].filter(Boolean).join(' · ');
    page.innerHTML =
      '<div class="pr-head">' +
        '<div class="l"><h1>' + esc(settings.churchKo) + '</h1><p>' + esc(settings.churchEn) + '</p></div>' +
        '<div class="c">' + (settings.mottoKo ? '<div class="motto">' + esc(settings.mottoKo) + '</div>' : '') + '</div>' +
        '<div class="r"><b>' + y + '년 ' + m + '월</b><span>' + MONTH_EN[m - 1] + ' ' + y + ' · 목회 달력</span></div>' +
      '</div>' +
      '<div class="pr-week"><span>주일</span><span>월</span><span>화</span><span>수</span><span>목</span><span>금</span><span>토</span></div>' +
      '<div class="pr-grid">' + cells.join('') + '</div>' +
      (settings.printNotes ?
        '<div class="pr-foot">' +
          '<div class="box"><h4>이달의 기도 제목 · Prayer</h4><p' + (note.prayer ? '' : ' class="ph"') + '>' + esc(note.prayer || '이달의 기도 제목을 적어 두세요.') + '</p></div>' +
          '<div class="box"><h4>목회 메모 · Notes</h4><p' + (note.memo ? '' : ' class="ph"') + '>' + esc(note.memo || '목회 메모를 적어 두세요.') + '</p></div>' +
        '</div>' : '') +
      (verseText || verseRef ?
        '<div class="pr-verse"><p>' + esc(verseText) + '</p><cite>' + esc(verseRef) + '</cite></div>' : '') +
      (settings.pastorKo ? '<div style="margin-top:4pt;text-align:right;font-size:7pt;color:#6A7180">' + esc(settings.pastorKo) + ' · ' + esc(settings.churchKo) + '</div>' : '');
    return page;
  }

  function doPrint(months, paper) {
    var st = document.getElementById('pageSizeStyle');
    if (!st) { st = document.createElement('style'); st.id = 'pageSizeStyle'; document.head.appendChild(st); }
    st.textContent = paper === 'tabloid' ? '@page{size:17in 11in;margin:0}' : '@page{size:11in 8.5in;margin:0}';
    buildPrint(months, paper);
    closeSheet();
    toast('인쇄 창이 열립니다. 용지와 가로 방향을 확인하세요');
    setTimeout(function () { window.print(); }, 320);
  }

  /* ── 사본 저장·불러오기 ───────────────────────────────────────────────── */
  function collectAll() {
    var notes = {};
    LS.keys().forEach(function (k) {
      if (k.indexOf('hpc:note:') === 0) notes[k.slice(9)] = LS.get(k, null);
    });
    var ev = {};
    events.forEach(function (v, k) { ev[k] = v; });
    var church = {};
    LS.keys().forEach(function (k) {
      if (k.indexOf('hpc:church:') === 0) church[k.slice(11)] = LS.get(k, null);
    });
    return {
      app: '하베스터 목회 달력',
      version: 1,
      savedAt: new Date().toISOString(),
      settings: settings,
      countries: countryCodes,
      notes: notes,
      events: ev,
      church: church
    };
  }

  function exportJSON() {
    try {
      var pack = collectAll();
      var blob = new Blob([JSON.stringify(pack, null, 1)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      var d = new Date();
      a.href = url;
      a.download = '하베스터-목회달력-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '.json';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
      toast('사본을 저장했습니다');
    } catch (e) {
      toast('사본을 만들지 못했습니다');
    }
  }

  function importJSON(text) {
    var pack;
    try { pack = JSON.parse(text); } catch (e) { toast('사본 파일을 읽지 못했습니다'); return; }
    if (!pack || !pack.settings) { toast('목회 달력 사본이 아닙니다'); return; }
    var evCount = pack.events ? Object.keys(pack.events).length : 0;
    confirmSheet('사본을 불러올까요?', '일정 ' + evCount + '건 · 기도 제목 ' + (pack.notes ? Object.keys(pack.notes).length : 0) + '달치',
      '지금 기기에 있는 내용이 사본의 내용으로 바뀝니다.', '불러오기', function () {
        LS.set(K.settings, pack.settings);
        if (Array.isArray(pack.countries)) LS.set(K.countries, pack.countries);
        if (pack.notes) {
          LS.keys().forEach(function (k) { if (k.indexOf('hpc:note:') === 0) LS.del(k); });
          Object.keys(pack.notes).forEach(function (ym) { LS.set('hpc:note:' + ym, pack.notes[ym]); });
        }
        if (pack.events) {
          LS.keys().forEach(function (k) { if (k.indexOf('hpc:event:') === 0) LS.del(k); });
          Object.keys(pack.events).forEach(function (id) { LS.set('hpc:event:' + id, pack.events[id]); });
        }
        if (pack.church) {
          LS.keys().forEach(function (k) { if (k.indexOf('hpc:church:') === 0) LS.del(k); });
          Object.keys(pack.church).forEach(function (y) { LS.set('hpc:church:' + y, pack.church[y]); });
        }
        settings = loadSettings();
        countryCodes = loadCountries();
        events = loadEvents();
        clearCaches();
        closeSheet();
        render();
        applyAccent();
        toast('사본을 불러왔습니다');
      });
  }

  /* ── 테마 강조색 ──────────────────────────────────────────────────────── */
  function isDark() {
    var t = document.documentElement.getAttribute('data-theme');
    if (t === 'dark') return true;
    if (t === 'light') return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  }
  function lighten(hex, amt) {
    var n = parseInt(String(hex).replace('#', ''), 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    r = Math.round(r + (255 - r) * amt);
    g = Math.round(g + (255 - g) * amt);
    b = Math.round(b + (255 - b) * amt);
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }
  function applyAccent() {
    var pal = PALETTE[settings.themeMap[view.m - 1] || 0];
    var root = document.documentElement.style;
    var dark = isDark();
    root.setProperty('--accent', dark ? lighten(pal[0], 0.28) : pal[0]);
    root.setProperty('--accent-2', dark ? lighten(pal[1], 0.34) : pal[1]);
    root.setProperty('--accent-pale', pal[2]);
  }

  /* ── 이벤트 위임 ──────────────────────────────────────────────────────── */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act]');
    if (t) {
      var act = t.getAttribute('data-act');
      if (act === 'prev') {
        view = view.m === 1 ? { y: Math.max(MIN_YEAR, view.y - 1), m: 12 } : { y: view.y, m: view.m - 1 };
        if (view.m === 12 && view.y === MIN_YEAR) view.m = 12;
        render(); applyAccent(); return;
      }
      if (act === 'next') {
        view = view.m === 12 ? { y: Math.min(MAX_YEAR, view.y + 1), m: 1 } : { y: view.y, m: view.m + 1 };
        render(); applyAccent(); return;
      }
      if (act === 'today') {
        var now = new Date();
        var y = now.getFullYear(), m = now.getMonth() + 1;
        if (y < MIN_YEAR) { y = MIN_YEAR; m = 1; }
        if (y > MAX_YEAR) { y = MAX_YEAR; m = 12; }
        view = { y: y, m: m };
        selected = todayISO();
        render(); applyAccent(); openDay(selected); return;
      }
      if (act === 'y2027') { view = { y: 2027, m: 1 }; render(); applyAccent(); toast('2027년으로 옮겼습니다'); return; }
      if (act === 'pick-month') { openMonthPicker(); return; }
      if (act === 'denom') { openDenom(); return; }
      if (act === 'countries') { openCountries(); return; }
      if (act === 'settings') { openSettings(); return; }
      if (act === 'note') { openNote(t.getAttribute('data-kind')); return; }
      if (act === 'add-event') { openEventForm(null, selected || todayISO()); return; }
      if (act === 'edit-event') { openEventForm(t.getAttribute('data-id'), t.getAttribute('data-date')); return; }
      if (act === 'open-event') { openEventForm(t.getAttribute('data-id'), t.getAttribute('data-date')); return; }
      if (act === 'del-event') { delEventAt(t.getAttribute('data-id'), t.getAttribute('data-date')); return; }
      if (act === 'edit-church') {
        var cid = t.getAttribute('data-id');
        var cit = churchFor(view.y).filter(function (x) { return x.id === cid; })[0];
        if (cit) churchEdit(cit);
        return;
      }
      if (act === 'del-church') { deleteChurchItem(t.getAttribute('data-id'), t.getAttribute('data-date')); return; }
      if (act === 'church-list') { openChurchList(); return; }
      if (act === 'close') { closeSheet(); return; }
      if (act === 'tab') {
        var tab = t.getAttribute('data-tab');
        if (tab === 'cal') { closeSheet(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
        else if (tab === 'add') { openEventForm(null, selected || todayISO()); }
        else if (tab === 'countries') openCountries();
        else if (tab === 'print') openPrint();
        else if (tab === 'settings') openSettings();
        return;
      }
      if (act === 'theme') {
        var cur = document.documentElement.getAttribute('data-theme');
        var isDark = cur === 'dark' || (!cur && window.matchMedia('(prefers-color-scheme: dark)').matches);
        document.documentElement.setAttribute('data-theme', isDark ? 'light' : 'dark');
        renderHeader();
        applyAccent();
        return;
      }
    }

    var cell = e.target.closest('[data-date]');
    if (cell && !e.target.closest('[data-act]')) {
      var ds = cell.getAttribute('data-date');
      var thisMonth = ds.slice(0, 7) === ym(view.y, view.m);
      if (!thisMonth) {
        view = { y: Number(ds.slice(0, 4)), m: Number(ds.slice(5, 7)) };
        render(); applyAccent();
      }
      openDay(ds);
      return;
    }
  });

  document.addEventListener('change', function (e) {
    if (e.target.id === 'yearSelect') {
      view = { y: Number(e.target.value), m: view.m };
      selected = null;
      render(); applyAccent();
    }
    if (e.target.id === 'importFile') {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      var r = new FileReader();
      r.onload = function () { importJSON(String(r.result || '')); };
      r.readAsText(f, 'utf-8');
      e.target.value = '';
    }
  });

  $('backdrop').addEventListener('click', closeSheet);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !$('sheet').hidden) closeSheet();
  });

  function delEventAt(id, dateStr) {
    var ev = events.get(id);
    if (!ev) return;
    var isRep = ev.rep && ev.rep.kind && ev.rep.kind !== 'none';
    if (!isRep) {
      confirmSheet('이 일정을 지울까요?', ev.title, '지우면 되돌릴 수 없습니다.', '지우기', function () {
        deleteEvent(id); eventsVersion++; clearCaches(); closeSheet(); render(); toast('일정을 지웠습니다');
      });
      return;
    }
    pushSheet('반복 일정 지우기', function (body) {
      var d = document.createElement('div');
      d.innerHTML = '<p style="font-size:15px;line-height:1.6;margin-bottom:4px">“' + esc(ev.title) + '”</p>' +
        '<p class="help" style="margin-bottom:14px">반복 일정입니다. 이 회차만 지울지, 반복 전체를 지울지 골라 주세요.</p>' +
        '<div class="btnrow" style="flex-direction:column">' +
          '<button type="button" class="btn ghost" id="oneOnly">이 회차만 지우기 (' + dateStr + ')</button>' +
          '<button type="button" class="btn danger" id="allRep">반복 전체 지우기</button>' +
        '</div>';
      body.appendChild(d);
      d.querySelector('#oneOnly').addEventListener('click', function () {
        ev.skip = Array.isArray(ev.skip) ? ev.skip : [];
        if (ev.skip.indexOf(dateStr) < 0) ev.skip.push(dateStr);
        saveEvent(ev); eventsVersion++; clearCaches(); closeSheet(); render(); toast('이 회차만 지웠습니다');
      });
      d.querySelector('#allRep').addEventListener('click', function () {
        deleteEvent(id); eventsVersion++; clearCaches(); closeSheet(); render(); toast('반복 일정을 지웠습니다');
      });
    });
  }

  /* ── 시작 ──────────────────────────────────────────────────────────────── */
  function init() {
    applyAccent();
    render();
    if (selected && selected.slice(0, 7) === ym(view.y, view.m)) renderGrid();
  }

  init();
})();
