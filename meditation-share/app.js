/* =========================================================
   하베스터 말씀 묵상 · 성도 배포용 · app.js
   개역한글 66권 필사 · 묵상 메모 · 묵상 공유 · 백업/복원
   · 이 앱의 기록은 이 브라우저에만 저장됩니다 (hm_med_share_v1).
   ========================================================= */
(function () {
  'use strict';

  var LS = 'hm_med_share_v1';
  var LS_AI = 'hm_med_share_gemini';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var pad = function (n) { return String(n).padStart(2, '0'); };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function todayStr(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }

  /* ── 상태 ─────────────────────────────────────────────── */
  function fresh() {
    return {
      v: 1,
      sel: { b: 42, c: 3, v: 16 },
      test: 'nt',
      typings: {},
      drafts: {},
      memos: [],
      days: {},
      settings: { theme: 'light', sound: true, mini: false },
      lastChapter: {},
      lastVerse: {},
      lastDailyDate: ''
    };
  }
  var state = load();
  var BIBLE = null;
  var statsCache = {};

  function load() {
    var base = fresh();
    try {
      var raw = localStorage.getItem(LS);
      if (!raw) return base;
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return base;
      base.sel = Object.assign(base.sel, o.sel || {});
      base.test = o.test === 'ot' ? 'ot' : (o.test === 'nt' ? 'nt' : base.test);
      base.typings = o.typings && typeof o.typings === 'object' ? o.typings : {};
      base.drafts = o.drafts && typeof o.drafts === 'object' ? o.drafts : {};
      base.memos = Array.isArray(o.memos) ? o.memos : [];
      base.days = o.days && typeof o.days === 'object' ? o.days : {};
      base.lastChapter = o.lastChapter && typeof o.lastChapter === 'object' ? o.lastChapter : {};
      base.lastVerse = o.lastVerse && typeof o.lastVerse === 'object' ? o.lastVerse : {};
      base.lastDailyDate = typeof o.lastDailyDate === 'string' ? o.lastDailyDate : '';
      base.settings = Object.assign(base.settings, o.settings || {});
      return base;
    } catch (e) {
      return base;
    }
  }

  var saveTimer = null;
  function saveState(now) {
    if (saveTimer) clearTimeout(saveTimer);
    var write = function () {
      saveTimer = null;
      try { localStorage.setItem(LS, JSON.stringify(state)); }
      catch (e) { toast('저장 공간이 부족해요. 백업으로 기록을 남겨 주세요.'); }
    };
    if (now) write(); else saveTimer = setTimeout(write, 300);
  }

  function markDay() {
    var t = todayStr();
    state.days[t] = (state.days[t] || 0) + 1;
    renderStreak();
  }

  /* ── 효과음 ───────────────────────────────────────────── */
  var ac = null;
  function audio() {
    if (!ac) {
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ac = null; }
    }
    return ac;
  }
  function blip(freq, dur, type, gain, delay) {
    var c = audio(); if (!c) return;
    if (c.state === 'suspended') c.resume();
    var t0 = c.currentTime + (delay || 0);
    var o = c.createOscillator(), g = c.createGain();
    o.type = type || 'triangle';
    o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain || 0.05, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  var tickCount = 0;
  function sound(kind) {
    if (!state.settings.sound) return;
    if (kind === 'tick') { if ((tickCount++) % 2) return; blip(1250, 0.045, 'triangle', 0.028); }
    else if (kind === 'done') { blip(784, 0.13, 'sine', 0.07); blip(1175, 0.20, 'sine', 0.06, 0.10); }
    else if (kind === 'err') { blip(196, 0.12, 'sawtooth', 0.035); }
    else if (kind === 'tap') { blip(620, 0.05, 'sine', 0.03); }
  }
  document.addEventListener('pointerdown', function () { audio(); }, { once: true });
  document.addEventListener('keydown', function () { audio(); }, { once: true });

  /* ── 작은 도우미 ──────────────────────────────────────── */
  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.classList.add('on');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('on'); }, 2400);
  }

  function openModal(title, bodyHtml, footHtml) {
    $('#modalTitle').textContent = title;
    $('#modalBody').innerHTML = bodyHtml || '';
    $('#modalFoot').innerHTML = footHtml || '';
    $('#modal').hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(function () { var b = $('#modalClose'); if (b) b.focus(); }, 30);
  }
  function closeModal() {
    $('#modal').hidden = true;
    document.body.style.overflow = '';
  }
  $('#modalClose').addEventListener('click', closeModal);
  $('#modal').addEventListener('click', function (e) { if (e.target.dataset.close) closeModal(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); });

  function copyText(text) {
    var done = function () { toast('복사했어요. 카톡·블로그에 붙여넣으세요.'); };
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done).catch(function () { fallbackCopy(text, done); });
    } else fallbackCopy(text, done);
  }
  function fallbackCopy(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;top:0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { toast('복사가 막혀 있어요. 직접 선택해 주세요.'); }
    document.body.removeChild(ta);
  }

  /* ── 성경 데이터 ──────────────────────────────────────── */
  function book(n) { return BIBLE.books[n]; }
  function bookName(b) { return BIBLE ? BIBLE.books[b].n : ''; }
  function chapterCount(b) { return BIBLE.books[b].c.length; }
  function verseCount(b, c) { var ch = BIBLE.books[b].c[c - 1]; return ch ? ch.length : 0; }
  function verseText(b, c, v) { var ch = BIBLE.books[b].c[c - 1]; return ch ? (ch[v - 1] || '') : ''; }
  function key(b, c, v) { return b + ':' + c + ':' + v; }
  function verseKeyPrefix(b, c) { return b + ':' + c + ':'; }
  function bookPrefix(b) { return b + ':'; }

  function chapterDone(b, c) {
    var ch = BIBLE.books[b].c[c - 1] || [], n = 0;
    for (var i = 1; i <= ch.length; i++) if (state.typings[key(b, c, i)]) n++;
    return n;
  }
  function bookStats(b) {
    if (statsCache[b]) return statsCache[b];
    var books = BIBLE.books[b], total = 0, done = 0;
    for (var c = 1; c <= books.c.length; c++) {
      total += books.c[c - 1].length;
      for (var v = 1; v <= books.c[c - 1].length; v++) if (state.typings[key(b, c, v)]) done++;
    }
    statsCache[b] = { total: total, done: done, part: done > 0 && done < total, complete: done > 0 && done === total };
    return statsCache[b];
  }
  function clearStats() { statsCache = {}; }

  var bibleReady = [];
  function onBible(cb) { if (BIBLE) cb(BIBLE); else bibleReady.push(cb); }

  /* ── 머리글 설정 ──────────────────────────────────────── */
  function applyTheme() {
    var dark = state.settings.theme === 'dark';
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    var btn = $('#themeBtn');
    btn.innerHTML = (dark ? '🌙 <span class="pl">다크</span>' : '☀️ <span class="pl">주간</span>');
    btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', dark ? '#0a1220' : '#eef2f8');
  }
  function applySound() {
    var on = !!state.settings.sound;
    var btn = $('#soundBtn');
    btn.innerHTML = (on ? '🔊 <span class="pl">효과음</span>' : '🔇 <span class="pl">효과음</span>');
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  function applyMini() {
    document.body.classList.toggle('mini', !!state.settings.mini);
    $('#miniBtn').setAttribute('aria-pressed', state.settings.mini ? 'true' : 'false');
  }
  function renderStreak() {
    var n = streak();
    $('#streakNum').textContent = n;
    var btn = $('#streakBtn');
    btn.title = n ? n + '일 연속으로 말씀을 담았어요' : '오늘 한 절을 등록하면 연속 기록이 시작돼요';
  }
  function streak() {
    var n = 0, d = new Date();
    if (!state.days[todayStr(d)]) d.setDate(d.getDate() - 1);
    while (state.days[todayStr(d)]) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }

  /* ── 사이드바 ─────────────────────────────────────────── */
  function renderBookList() {
    var wrap = $('#bookList');
    var html = '';
    if (!BIBLE) { wrap.innerHTML = '<div class="empty">본문을 불러오는 중…</div>'; return; }
    BIBLE.books.forEach(function (bk, i) {
      if (bk.t !== state.test) return;
      var st = bookStats(i);
      var cls = 'bookitem' + (i === state.sel.b ? ' on' : '') + (st.complete ? ' done' : (st.part ? ' part' : ''));
      html += '<button class="' + cls + '" role="option" aria-selected="' + (i === state.sel.b) + '" data-b="' + i + '" title="' + esc(bk.n) + ' ' + st.done + '/' + st.total + '절">' +
        '<span class="mark' + (st.complete ? ' ck' : '') + '">' + (st.complete ? '✓' : (st.part ? '●' : '')) + '</span>' +
        '<span>' + esc(bk.n) + '</span></button>';
    });
    wrap.innerHTML = html;
  }

  function renderChapterGrid() {
    if (!BIBLE) return;
    var b = state.sel.b, n = chapterCount(b);
    var cl = document.querySelector('.chap-label');
    if (cl) cl.innerHTML = '<b>' + esc(bookName(b)) + '</b> <span>· ' + n + (b === 18 ? '편' : '장') + ' 중 선택</span>';
    var html = '';
    for (var c = 1; c <= n; c++) {
      var total = verseCount(b, c), done = chapterDone(b, c);
      var cls = 'chapbtn' + (c === state.sel.c ? ' on' : '') + (done && done === total ? ' done' : (done ? ' part' : ''));
      html += '<button class="' + cls + '" data-c="' + c + '" aria-label="' + c + (b === 18 ? '편' : '장') + (done ? ' ' + done + '절 필사' : '') + '">' + c + '</button>';
    }
    $('#chapGrid').innerHTML = html;
  }

  function updateBookMarks() {
    clearStats();
    if (!BIBLE) return;
    $$('#bookList .bookitem').forEach(function (el) {
      var i = +el.dataset.b, st = bookStats(i);
      el.classList.toggle('done', !!st.complete);
      el.classList.toggle('part', !!st.part);
      var m = el.querySelector('.mark');
      m.className = 'mark' + (st.complete ? ' ck' : '');
      m.textContent = st.complete ? '✓' : (st.part ? '●' : '');
      el.title = bookName(i) + ' ' + st.done + '/' + st.total + '절';
    });
    renderChapterGrid();
  }

  function chooseBook(b, opts) {
    opts = opts || {};
    state.sel.b = b;
    state.test = book(b).t;
    var last = state.lastChapter[b];
    state.sel.c = opts.c || (last && last <= chapterCount(b) ? last : 1);
    state.sel.v = opts.v || state.lastVerse[b + ':' + state.sel.c] || 1;
    state.lastChapter[b] = state.sel.c;
    $$('#bookList .bookitem').forEach(function (el) { el.classList.toggle('on', +el.dataset.b === b); });
    renderChapterGrid();
    syncWriting(true);
    renderVerses();
    selectVerse(state.sel.v, false);
    setView('write');
    saveState();
  }

  function chooseChapter(c) {
    state.sel.c = c;
    state.sel.v = state.lastVerse[state.sel.b + ':' + c] || 1;
    state.lastChapter[state.sel.b] = c;
    syncWriting(true);
    renderChapterGrid();
    renderVerses();
    selectVerse(state.sel.v, false);
    saveState();
  }

  /* ── 오늘의 매일성경 연동 ─────────────────────────────── */
  // ../daily-word/data.json (한국시간 기준 오늘 본문)을 읽어
  // 처음 연 날은 그 본문으로 열고, 언제든 배지로 되돌아올 수 있게 한다.
  var DAILY = null;          // { date, label, passage, meditation, p:{b,c1,v1,c2,v2} }
  var DAY_RAW = null;        // data.json 의 오늘(또는 최신) 항목 그대로
  var dailyPromise = null;
  var dailyReady = [];

  var BOOK_ALIAS = {
    '창세': '창세기', '출애굽': '출애굽기', '레위': '레위기', '민수': '민수기', '신명': '신명기',
    '수': '여호수아', '삿': '사사기', '룻': '룻기',
    '삼상': '사무엘상', '삼하': '사무엘하', '왕상': '열왕기상', '왕하': '열왕기하',
    '대상': '역대상', '대하': '역대하', '스': '에스라', '느': '느헤미야',
    '에': '에스더', '욥': '욥기', '시': '시편', '잠': '잠언', '전': '전도서',
    '아': '아가', '사': '이사야', '렘': '예레미야', '애가': '예레미야애가',
    '겔': '에스겔', '단': '다니엘', '호': '호세아', '욜': '요엘',
    '암': '아모스', '옵': '오바댜', '욘': '요나', '미': '미가', '나': '나훔',
    '합': '하박국', '습': '스바냐', '학': '학개', '슥': '스가랴', '말': '말라기',
    '마태': '마태복음', '마가': '마가복음', '누가': '누가복음', '요한': '요한복음', '요': '요한복음',
    '롬': '로마서', '고전': '고린도전서', '고후': '고린도후서',
    '갈': '갈라디아서', '엡': '에베소서', '빌': '빌립보서', '골': '골로새서',
    '살전': '데살로니가전서', '살후': '데살로니가후서', '딤전': '디모데전서', '딤후': '디모데후서',
    '딛': '디도서', '몬': '빌레몬서', '히': '히브리서', '약': '야고보서',
    '벧전': '베드로전서', '벧후': '베드로후서',
    '요일': '요한일서', '요한1서': '요한일서', '요이': '요한2서', '요한이서': '요한2서',
    '요삼': '요한3서', '요한삼서': '요한3서', '유다': '유다서',
    '계': '요한계시록', '계시록': '요한계시록'
  };
  var BOOK_INDEX = null;

  function koreaToday() {
    try {
      var f = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' });
      var s = f.format(new Date());
      if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
      var p = {};
      f.formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
      if (p.year && p.month && p.day) return p.year + '-' + p.month + '-' + p.day;
    } catch (e) { }
    return todayStr();
  }

  /* ── 방문자 수 (성도 배포용 방문 기록 · Supabase) ─────────
     · 한국시간 기준 하루 첫 방문이면 기록(record_meditation_visit),
       같은 날 다시 열면 조회(get_meditation_stats)만 합니다. */
  var SB_URL = 'https://ucjatlhehtxsynvjvrwb.supabase.co';
  var SB_KEY = 'sb_publishable_Mbq-EqecF3uvYA3XBj8JHw_SpRd4gpD';

  function sbRpc(name, params) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 12000) : null;
    var opts = {
      method: 'POST',
      headers: {
        'apikey': SB_KEY,
        'Authorization': 'Bearer ' + SB_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(params || {})
    };
    if (ctrl) opts.signal = ctrl.signal;
    return fetch(SB_URL + '/rest/v1/rpc/' + name, opts).then(function (res) {
      if (timer) clearTimeout(timer);
      return res.text().then(function (txt) {
        var data = null;
        if (txt) { try { data = JSON.parse(txt); } catch (e) { data = txt; } }
        if (!res.ok) {
          var err = new Error('rpc_failed');
          err.status = res.status;
          throw err;
        }
        return data;
      });
    }, function (e) {
      if (timer) clearTimeout(timer);
      throw e;
    });
  }

  function showVisitStats(d) {
    if (!d || typeof d !== 'object') return false;
    if (d.today_visits == null && d.total_visits == null) return false;
    var badge = $('#visitBadge');
    if (!badge) return false;
    $('#visitToday').textContent = Number(d.today_visits || 0).toLocaleString('ko-KR');
    $('#visitTotal').textContent = Number(d.total_visits || 0).toLocaleString('ko-KR');
    badge.hidden = false;
    return true;
  }

  function refreshVisitStats() {
    sbRpc('get_meditation_stats', { p_date: koreaToday() }).then(showVisitStats).catch(function () { });
  }

  function trackVisit() {
    var date = koreaToday();
    var key = 'hm_med_share_visited_' + date;
    var seen = false;
    try { seen = localStorage.getItem(key) === '1'; } catch (e) { seen = false; }

    sbRpc(seen ? 'get_meditation_stats' : 'record_meditation_visit', { p_date: date })
      .then(function (d) {
        if (showVisitStats(d) && !seen) {
          try { localStorage.setItem(key, '1'); } catch (e) { }
        }
      })
      .catch(function () {
        // 기록이 막히면(이미 오늘 기록된 경우 등) 조회만 다시 시도합니다.
        sbRpc('get_meditation_stats', { p_date: date }).then(showVisitStats).catch(function () {
          var badge = $('#visitBadge');
          if (badge) badge.hidden = true;
        });
      });
  }

  function buildBookIndex() {
    if (BOOK_INDEX || !BIBLE) return BOOK_INDEX;
    var list = [], seen = {};
    BIBLE.books.forEach(function (bk, i) {
      var k = String(bk.n).replace(/\s+/g, '');
      if (seen[k]) return;
      seen[k] = 1;
      list.push({ k: k, b: i });
    });
    Object.keys(BOOK_ALIAS).forEach(function (a) {
      var name = BOOK_ALIAS[a], idx = -1;
      for (var i = 0; i < BIBLE.books.length; i++) if (BIBLE.books[i].n === name) { idx = i; break; }
      if (idx < 0 || seen[a]) return;
      seen[a] = 1;
      list.push({ k: a, b: idx });
    });
    list.sort(function (x, y) { return y.k.length - x.k.length; });
    BOOK_INDEX = list;
    return list;
  }

  // "이사야 47:1–15" · "시편 23편" · "요한복음 3:16" · "빌레몬서 1:1–25"
  // · "창세기 12:1–13:4" · "이사야 47장 1-15절" 같은 표기를 모두 받아 준다.
  function parsePassage(passage) {
    if (!BIBLE || !passage) return null;
    var idx = buildBookIndex();
    if (!idx) return null;
    var compact = String(passage)
      .replace(/[\u00a0]/g, ' ')
      .replace(/[\u2010-\u2015\u2212\u301c\uff5e~]/g, '-')
      .replace(/\uff1a/g, ':')
      .replace(/\s+/g, '');
    var hit = null;
    for (var i = 0; i < idx.length; i++) {
      var k = idx[i].k;
      if (compact.indexOf(k) !== 0) continue;
      var rest = compact.slice(k.length);
      if (rest.charAt(0) === '서') rest = rest.slice(1);   // 이사야서 · 창세기서
      if (!/^\d/.test(rest)) continue;                     // '사' + '도행전' 처럼 다른 책 걸러내기
      hit = { b: idx[i].b, rest: rest };
      break;
    }
    if (!hit) return null;
    var b = hit.b, rest2 = hit.rest;
    var m = /^(\d+)\s*(?:장|편)?/.exec(rest2);
    if (!m) return null;
    var c1 = +m[1], tail = rest2.slice(m[0].length);
    var v1 = 1, v2 = 0, c2 = c1, hasV1 = false;
    var vs = /^:?\s*(\d+)/.exec(tail);
    if (vs) { v1 = +vs[1]; hasV1 = true; tail = tail.slice(vs[0].length).replace(/^\s*절/, ''); }
    var r = /^-\s*(\d+)\s*(?:장|편)?\s*(?::\s*(\d+))?/.exec(tail);
    if (r) {
      if (r[2] != null) { c2 = +r[1]; v2 = +r[2]; }
      else if (/(장|편)$/.test(r[0].replace(/\s+$/, ''))) {
        c2 = +r[1];
        var av = /^\s*(\d+)/.exec(tail.slice(r[0].length));
        v2 = av ? +av[1] : 0;
      }
      else { v2 = +r[1]; }
    } else if (hasV1) { v2 = v1; }

    if (c1 < 1 || c1 > chapterCount(b)) return null;
    if (c2 < c1) c2 = c1;
    var last1 = verseCount(b, c1);
    v1 = clamp(v1, 1, last1);
    if (c2 > chapterCount(b)) { c2 = chapterCount(b); v2 = 0; }
    if (c2 === c1) {
      if (!v2) v2 = last1;
      v2 = clamp(v2, v1, last1);
    } else {
      if (!v2) v2 = verseCount(b, c2);
      v2 = clamp(v2, 1, verseCount(b, c2));
    }
    return { b: b, c1: c1, v1: v1, c2: c2, v2: v2 };
  }

  function loadDaily() {
    if (dailyPromise) return dailyPromise;
    dailyPromise = fetch('../daily-word/data.json', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .catch(function () { return null; })
      .then(function (d) {
        var days = (d && d.days) || [];
        if (!days.length) { DAY_RAW = null; return null; }
        var t = koreaToday(), day = null;
        for (var i = 0; i < days.length; i++) if (String(days[i].date) === t) { day = days[i]; break; }
        if (!day) day = days[0];                    // 오늘 것이 아직 없으면 가장 최신
        DAY_RAW = day;
        if (BIBLE) { finalizeDaily(); renderDailyBar(); }
        return day;
      });
    return dailyPromise;
  }

  function finalizeDaily() {
    if (!DAY_RAW || !BIBLE) return DAILY;
    var p = parsePassage(DAY_RAW.passage);
    DAILY = p ? {
      date: String(DAY_RAW.date || ''),
      label: DAY_RAW.label || '',
      passage: DAY_RAW.passage || '',
      meditation: DAY_RAW.meditation || '',
      videoId: DAY_RAW.videoId || '',
      p: p
    } : null;
    dailyReady.splice(0).forEach(function (cb) { try { cb(DAILY); } catch (e) { console.error(e); } });
    return DAILY;
  }

  function onDaily(cb) { if (DAILY) cb(DAILY); else dailyReady.push(cb); }

  function withTimeout(p, ms) {
    return new Promise(function (resolve) {
      var done = false;
      var fin = function (v) { if (done) return; done = true; resolve(v); };
      setTimeout(function () { fin(null); }, ms);
      p.then(fin, function () { fin(null); });
    });
  }

  function applyDailyDefault() {
    if (!DAILY || !BIBLE) return false;
    if (state.lastDailyDate === DAILY.date) return false;   // 오늘 이미 한 번 열었음
    var p = DAILY.p;
    state.sel = { b: p.b, c: p.c1, v: p.v1 };
    state.test = book(p.b).t;
    state.lastChapter[p.b] = p.c1;
    state.lastDailyDate = DAILY.date;
    syncTestSeg();
    saveState();
    return true;
  }

  function syncTestSeg() {
    $$('.seg button').forEach(function (x) {
      var on = x.dataset.test === state.test;
      x.classList.toggle('on', on);
      x.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }

  function renderDailyBar() {
    var bar = $('#dailyBar');
    if (!bar) return;
    if (!DAILY) { bar.hidden = true; return; }
    bar.hidden = false;
    var lab = $('#dailyLabel'), pas = $('#dailyPassage'), med = $('#dailyMed');
    if (lab) lab.textContent = DAILY.label || DAILY.date;
    if (pas) pas.textContent = DAILY.passage;
    if (med) {
      if (DAILY.meditation) { med.textContent = DAILY.meditation; med.hidden = false; }
      else { med.textContent = ''; med.hidden = true; }
    }
    bar.classList.toggle('here', isOnDaily());
  }

  function isOnDaily() {
    return !!(DAILY && state.sel.b === DAILY.p.b && state.sel.c === DAILY.p.c1);
  }

  function jumpDaily() {
    if (!DAILY) { toast('오늘의 매일성경을 아직 불러오지 못했어요.'); return; }
    var p = DAILY.p;
    chooseBook(p.b, { c: p.c1, v: p.v1 });
    toast('오늘의 매일성경 ' + DAILY.passage + '을(를) 열었어요.');
    sound('tap');
  }

  function dailyRangeStart() {
    if (!DAILY) return -1;
    var p = DAILY.p, s = state.sel;
    if (s.b !== p.b) return -1;
    if (s.c === p.c1) return p.v1;
    if (s.c > p.c1 && s.c <= p.c2) return 1;
    return -1;
  }

  function dailyInRange(v) {
    if (!DAILY) return false;
    var p = DAILY.p, s = state.sel;
    if (s.b !== p.b || s.c < p.c1 || s.c > p.c2) return false;
    if (p.c2 === p.c1) return v >= p.v1 && v <= p.v2;
    if (s.c === p.c1) return v >= p.v1;
    if (s.c === p.c2) return v <= p.v2;
    return true;
  }

  function dailyMarkHtml() {
    if (!DAILY) return '';
    return '<div class="daymark" aria-hidden="true">📅 오늘 본문 · ' + esc(DAILY.passage) + '</div>';
  }

  var dailyBtn = $('#dailyJump');
  if (dailyBtn) dailyBtn.addEventListener('click', jumpDaily);

  /* ── 필사 화면 ────────────────────────────────────────── */
  function fillBookSelect(sel, value) {
    var html = '<optgroup label="구약">';
    BIBLE.books.forEach(function (bk, i) { if (bk.t === 'ot') html += '<option value="' + i + '">' + esc(bk.n) + '</option>'; });
    html += '</optgroup><optgroup label="신약">';
    BIBLE.books.forEach(function (bk, i) { if (bk.t === 'nt') html += '<option value="' + i + '">' + esc(bk.n) + '</option>'; });
    html += '</optgroup>';
    sel.innerHTML = html;
    sel.value = String(value);
  }
  function fillChapterSelect(sel, b, value) {
    var html = '';
    for (var c = 1; c <= chapterCount(b); c++) html += '<option value="' + c + '">' + c + (b === 18 ? '편' : '장') + '</option>';
    sel.innerHTML = html;
    sel.value = String(value);
  }
  function fillVerseSelect(sel, b, c, value) {
    var html = '';
    for (var v = 1; v <= verseCount(b, c); v++) html += '<option value="' + v + '">' + v + '절</option>';
    sel.innerHTML = html;
    sel.value = String(value);
  }

  function syncWriting(rebuild) {
    if (!BIBLE) return;
    var s = state.sel;
    if (rebuild || !$('#wBook').options.length) fillBookSelect($('#wBook'), s.b);
    if (rebuild || !$('#wChapter').options.length) fillChapterSelect($('#wChapter'), s.b, s.c);
    fillVerseSelect($('#wVerse'), s.b, s.c, s.v);
    $('#wBook').value = String(s.b);
    $('#wChapter').value = String(s.c);
  }

  function renderVerses() {
    if (!BIBLE) return;
    var s = state.sel, ch = BIBLE.books[s.b].c[s.c - 1] || [];
    var html = '';
    var dStart = dailyRangeStart();
    for (var v = 1; v <= ch.length; v++) {
      if (v === dStart) html += dailyMarkHtml();
      var done = !!state.typings[key(s.b, s.c, v)];
      html += '<div class="verse' + (dailyInRange(v) ? ' today' : '') + (v === s.v ? ' cur' : '') + (done ? ' done' : '') + '" data-v="' + v + '" role="button" tabindex="0" aria-label="' + v + '절' + (done ? ' 필사 완료' : '') + '">' +
        '<span class="vn">' + v + '</span>' +
        '<p class="vt" data-vt="' + v + '">' + esc(ch[v - 1]) + '</p>' +
        '<div class="vacts"><button type="button" data-act="memo" data-v="' + v + '">묵상 메모</button><button type="button" data-act="qa" data-v="' + v + '">궁금증 묻기</button></div>' +
        '</div>';
    }
    $('#verseList').innerHTML = html;
    var cur = $('#verseList .verse.cur');
    if (cur) cur.scrollIntoView({ block: 'nearest' });
    updateProgress();
  }

  function updateProgress() {
    if (!BIBLE) return;
    var s = state.sel, total = verseCount(s.b, s.c), done = chapterDone(s.b, s.c);
    var pct = total ? Math.round(done / total * 100) : 0;
    $('#wPct').textContent = pct + '%';
    $('#wBar').style.width = pct + '%';
    $('#wStat').textContent = done + ' / ' + total + '절';
    var bs = bookStats(s.b);
    $('#wAhead').textContent = '책 전체 ' + (bs.total ? Math.round(bs.done / bs.total * 100) : 0) + '% (' + bs.done + '/' + bs.total + '절)';
  }

  function selectVerse(v, focus) {
    if (!BIBLE) return;
    var s = state.sel;
    v = clamp(v, 1, verseCount(s.b, s.c));
    s.v = v;
    state.lastChapter[s.b] = s.c;
    state.lastVerse[s.b + ':' + s.c] = v;
    $$('#verseList .verse').forEach(function (el) { el.classList.toggle('cur', +el.dataset.v === v); });
    var cur = $('#verseList .verse.cur');
    if (cur) cur.scrollIntoView({ block: 'center' });
    resetPaint(v);
    $('#typeRef').textContent = refLabel(s.b, s.c, v);
    if ($('#wVerse').options.length && $('#wVerse').value !== String(v)) $('#wVerse').value = String(v);
    var k = key(s.b, s.c, v);
    $('#typeInput').value = state.drafts[k] != null ? state.drafts[k] : (state.typings[k] ? state.typings[k].t : '');
    paintCurrent();
    if (focus) $('#typeInput').focus({ preventScroll: true });
    saveState();
  }

  function refLabel(b, c, v) {
    var n = bookName(b);
    var cs = b === 18 ? c + '편' : c + '장';
    return n + ' ' + cs + (v ? ' ' + v + '절' : '');
  }

  function normalize(str) { return String(str).replace(/[\s\u00a0]/g, ''); }

  function resetPaint(except) {
    if (!BIBLE) return;
    var s = state.sel;
    $$('#verseList .vt').forEach(function (el) {
      var v = +el.dataset.vt;
      if (v === except) return;
      el.textContent = verseText(s.b, s.c, v);
    });
  }

  function paintCurrent() {
    if (!BIBLE) return;
    var s = state.sel, target = verseText(s.b, s.c, s.v);
    var el = $('#verseList .vt[data-vt="' + s.v + '"]');
    if (!el) return;
    var typed = $('#typeInput').value;
    if (!typed) {
      el.textContent = target;
      $('#typeAcc').textContent = '일치 0%';
      $('#typeDiff').innerHTML = '';
      return;
    }
    var tChars = [], map = [];
    for (var i = 0; i < target.length; i++) {
      if (/\s/.test(target[i])) continue;
      tChars.push(target[i]); map.push(i);
    }
    var sNorm = normalize(typed);
    var cls = new Array(target.length).fill('rest'), ok = 0;
    for (var j = 0; j < tChars.length; j++) {
      if (j < sNorm.length) {
        if (sNorm[j] === tChars[j]) { cls[map[j]] = 'ok'; ok++; }
        else cls[map[j]] = 'no';
      }
    }
    var html = '';
    for (var k = 0; k < target.length; k++) {
      var ch = target[k];
      if (ch === ' ') { html += ' '; continue; }
      html += cls[k] === 'rest' ? esc(ch) : '<span class="' + cls[k] + '">' + esc(ch) + '</span>';
    }
    el.innerHTML = html;
    var pct = tChars.length ? Math.round(ok / tChars.length * 100) : 0;
    $('#typeAcc').textContent = '일치 ' + pct + '%' + (sNorm.length > tChars.length ? ' · ' + (sNorm.length - tChars.length) + '자 초과' : '');
    var dh = '';
    for (var m = 0; m < sNorm.length; m++) {
      var good = m < tChars.length && sNorm[m] === tChars[m];
      dh += good ? esc(sNorm[m]) : '<span class="no">' + esc(sNorm[m]) + '</span>';
    }
    $('#typeDiff').innerHTML = dh;
  }

  function nextTodo(b, c, from) {
    var total = verseCount(b, c);
    for (var v = from + 1; v <= total; v++) if (!state.typings[key(b, c, v)]) return v;
    for (var w = 1; w <= total; w++) if (!state.typings[key(b, c, w)]) return w;
    return 0;
  }

  function register() {
    if (!BIBLE) return;
    var s = state.sel, val = $('#typeInput').value.trim();
    if (!val) { toast('먼저 선택한 절을 입력해 주세요.'); sound('err'); $('#typeInput').focus(); return; }
    var k = key(s.b, s.c, s.v);
    state.typings[k] = { t: val, at: Date.now() };
    delete state.drafts[k];
    markDay();
    saveState(true);
    sound('done');
    var bs = bookStats(s.b);
    toast(refLabel(s.b, s.c, s.v) + ' 등록 · ' + (s.c === 18 ? s.c + '편' : s.c + '장') + ' ' + Math.round(bs.total ? chapterDone(s.b, s.c) / verseCount(s.b, s.c) * 100 : 0) + '%');
    var nv = nextTodo(s.b, s.c, s.v);
    renderVerses();
    updateBookMarks();
    if (nv) selectVerse(nv, true);
    else { toast('이 장의 모든 절을 필사했어요 🎉'); $('#typeInput').value = ''; paintCurrent(); }
    updateProgress();
  }

  function onInput() {
    if (!BIBLE) return;
    var s = state.sel, k = key(s.b, s.c, s.v), val = $('#typeInput').value;
    paintCurrent();
    sound('tick');
    if (val) state.drafts[k] = val; else delete state.drafts[k];
    saveState();
  }

  /* ── 절 목록 이벤트 ──────────────────────────────────── */
  $('#verseList').addEventListener('click', function (e) {
    var act = e.target.closest('[data-act]');
    var row = e.target.closest('.verse');
    if (!row) return;
    var v = +row.dataset.v, s = state.sel;
    if (act) {
      e.stopPropagation();
      if (act.dataset.act === 'memo') openMemo(s.b, s.c, [v]);
      else if (act.dataset.act === 'qa') askLibrary(s.b, s.c, v);
      return;
    }
    selectVerse(v, true);
  });
  $('#verseList').addEventListener('dblclick', function (e) {
    var row = e.target.closest('.verse'); if (!row) return;
    selectVerse(+row.dataset.v, true);
  });
  $('#verseList').addEventListener('keydown', function (e) {
    var row = e.target.closest('.verse'); if (!row) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectVerse(+row.dataset.v, true); }
  });

  $('#typeInput').addEventListener('input', onInput);
  $('#typeInput').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); register(); }
  });
  $('#btnRegister').addEventListener('click', register);
  $('#btnNextTodo').addEventListener('click', function () {
    var s = state.sel, nv = nextTodo(s.b, s.c, s.v);
    if (!nv) { toast('이 장의 모든 절을 필사했어요 🎉'); return; }
    selectVerse(nv, true);
    toast(refLabel(s.b, s.c, nv) + '로 이동했어요');
  });
  $('#btnReset').addEventListener('click', function () {
    var s = state.sel, k = key(s.b, s.c, s.v);
    $('#typeInput').value = '';
    delete state.drafts[k];
    paintCurrent(); saveState(); $('#typeInput').focus();
    toast('입력창을 비웠어요. 등록한 기록은 그대로예요.');
  });

  $('#wBook').addEventListener('change', function () { chooseBook(+this.value); });
  $('#wChapter').addEventListener('change', function () { chooseChapter(+this.value); });
  $('#wVerse').addEventListener('change', function () { selectVerse(+this.value, true); });

  /* ── 성경 고르기 (사이드바) ──────────────────────────── */
  $('#bookList').addEventListener('click', function (e) {
    var b = e.target.closest('.bookitem'); if (!b) return;
    chooseBook(+b.dataset.b);
    if (window.innerWidth <= 900) closeSide();
    sound('tap');
  });
  $('#chapGrid').addEventListener('click', function (e) {
    var c = e.target.closest('.chapbtn'); if (!c) return;
    chooseChapter(+c.dataset.c);
    if (window.innerWidth <= 900) closeSide();
    sound('tap');
  });
  $$('.seg button').forEach(function (b) {
    b.addEventListener('click', function () {
      state.test = b.dataset.test;
      $$('.seg button').forEach(function (x) {
        x.classList.toggle('on', x === b);
        x.setAttribute('aria-selected', x === b ? 'true' : 'false');
      });
      if (BIBLE) renderBookList();
      saveState();
    });
  });

  function openSide() { document.body.classList.add('side-open'); $('#scrim').hidden = false; }
  function closeSide() {
    document.body.classList.remove('side-open');
    $('#scrim').hidden = true;
  }
  $('#sideToggle').addEventListener('click', function () {
    if (window.innerWidth <= 900) document.body.classList.contains('side-open') ? closeSide() : openSide();
    else { state.settings.mini = false; applyMini(); saveState(); }
  });
  $('#sideClose').addEventListener('click', closeSide);
  $('#scrim').addEventListener('click', closeSide);

  /* ── 화면 전환 ────────────────────────────────────────── */
  function setView(name) {
    document.body.dataset.view = name;
    $$('.pane').forEach(function (p) { p.classList.toggle('on', p.id === 'pane-' + name); });
    $$('#vnav button, #mtabs button, #minitabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.view === name); });
    if (name === 'memo') { renderMemos(); }
    if (name === 'share') { renderShare(); }
    if (name === 'qa' && window.HMQ) { window.HMQ.open(); }
    if (name === 'write') { updateProgress(); }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  $$('#vnav button, #mtabs button, #minitabs button').forEach(function (b) {
    b.addEventListener('click', function () { setView(b.dataset.view); if (window.innerWidth <= 900) closeSide(); });
  });

  /* ── 묵상 메모 ────────────────────────────────────────── */
  var editId = null;
  var memoSel = [];

  function memoTagList(str) {
    return String(str || '').split(/[,\s#]+/).map(function (t) { return t.trim(); }).filter(Boolean).slice(0, 8);
  }

  function renderMemoFormBooks() {
    fillBookSelect($('#mBook'), state.sel.b);
    fillChapterSelect($('#mChapter'), state.sel.b, state.sel.c);
    renderMemoVerses();
  }
  function renderMemoVerses() {
    var b = +$('#mBook').value, c = +$('#mChapter').value, total = verseCount(b, c);
    var wrap = $('#mVerses'), html = '';
    for (var v = 1; v <= total; v++) {
      var on = memoSel.indexOf(v) >= 0;
      html += '<label class="vcheck' + (on ? ' on' : '') + '"><input type="checkbox" value="' + v + '"' + (on ? ' checked' : '') + '><span>' + v + '</span></label>';
    }
    wrap.innerHTML = html;
    updateVerseHint();
  }
  function updateVerseHint() {
    var b = +$('#mBook').value, c = +$('#mChapter').value;
    var hint = $('#mVerseHint');
    if (memoSel.length) hint.textContent = refLabel(b, c).replace('장', '장') + ' ' + memoSel.join(', ') + '절 선택됨';
    else hint.textContent = '선택한 절이 없어요';
  }

  $('#mVerses').addEventListener('change', function (e) {
    var cb = e.target.closest('input[type=checkbox]'); if (!cb) return;
    var v = +cb.value;
    if (cb.checked) { if (memoSel.indexOf(v) < 0) memoSel.push(v); }
    else memoSel = memoSel.filter(function (x) { return x !== v; });
    memoSel.sort(function (a, b) { return a - b; });
    cb.closest('.vcheck').classList.toggle('on', cb.checked);
    updateVerseHint();
  });
  $('#mBook').addEventListener('change', function () {
    fillChapterSelect($('#mChapter'), +this.value, 1);
    memoSel = []; renderMemoVerses();
  });
  $('#mChapter').addEventListener('change', function () { memoSel = []; renderMemoVerses(); });
  $('#mTags').addEventListener('input', function () {
    var tags = memoTagList(this.value);
    $('#mTagChips').innerHTML = tags.map(function (t) { return '<span class="tag">#' + esc(t) + '</span>'; }).join('');
  });

  function clearMemoForm(keepRef) {
    editId = null;
    if (!keepRef) { memoSel = []; renderMemoFormBooks(); }
    $('#mTags').value = ''; $('#mTagChips').innerHTML = '';
    $('#mLine').value = ''; $('#mBody').value = '';
    $('#memoSave').textContent = '메모 저장';
  }

  function openMemo(b, c, verses, memo) {
    setView('memo');
    fillBookSelect($('#mBook'), b);
    fillChapterSelect($('#mChapter'), b, c);
    memoSel = (verses || []).slice().sort(function (x, y) { return x - y; });
    renderMemoVerses();
    if (memo) {
      editId = memo.id;
      $('#mTags').value = (memo.tags || []).join(', ');
      $('#mTagChips').innerHTML = (memo.tags || []).map(function (t) { return '<span class="tag">#' + esc(t) + '</span>'; }).join('');
      $('#mLine').value = memo.line || '';
      $('#mBody').value = memo.body || '';
      $('#memoSave').textContent = '메모 수정';
    } else {
      editId = null;
      $('#mTags').value = ''; $('#mTagChips').innerHTML = '';
      $('#mLine').value = ''; $('#mBody').value = '';
      $('#memoSave').textContent = '메모 저장';
    }
    setTimeout(function () {
      $('#mBody').focus({ preventScroll: true });
      document.getElementById('pane-memo').scrollIntoView({ block: 'start', behavior: 'smooth' });
    }, 60);
  }

  function saveMemo() {
    var b = +$('#mBook').value, c = +$('#mChapter').value;
    var tags = memoTagList($('#mTags').value);
    var line = $('#mLine').value.trim();
    var body = $('#mBody').value.trim();
    if (!line && !body) { toast('한 줄 정리나 묵상 내용을 적어 주세요.'); $('#mBody').focus(); sound('err'); return; }
    if (editId) {
      var m = state.memos.find(function (x) { return x.id === editId; });
      if (m) {
        m.b = b; m.c = c; m.vs = memoSel.slice(); m.tags = tags; m.line = line; m.body = body;
        m.up = Date.now();
        toast('묵상을 수정했어요.');
      }
    } else {
      state.memos.unshift({
        id: uid(), b: b, c: c, vs: memoSel.slice(), tags: tags, line: line, body: body,
        share: false, at: Date.now(), up: 0
      });
      toast('묵상을 저장했어요.');
    }
    markDay(); saveState(true);
    sound('done');
    editId = null;
    $('#mLine').value = ''; $('#mBody').value = ''; $('#mTags').value = ''; $('#mTagChips').innerHTML = '';
    $('#memoSave').textContent = '메모 저장';
    memoSel = [];
    renderMemoVerses();
    renderMemos(); renderShare(); updateMemoBadge();
  }

  function memoRef(m) {
    var n = bookName(m.b);
    var cs = m.b === 18 ? m.c + '편' : m.c + '장';
    var vs = (m.vs || []).length ? ' ' + m.vs.join(', ') + '절' : '';
    return n + ' ' + cs + vs;
  }
  function fmtDate(ts) {
    var d = new Date(ts);
    return d.getFullYear() + '. ' + (d.getMonth() + 1) + '. ' + d.getDate() + '.';
  }

  function memoCardHtml(m, mode) {
    var tags = (m.tags || []).map(function (t) { return '<span class="tag">#' + esc(t) + '</span>'; }).join('');
    return '<article class="memo" data-id="' + m.id + '">' +
      '<div class="memo-top"><span class="memo-ref">' + esc(memoRef(m)) + '</span><span class="memo-date">' + fmtDate(m.at) + '</span></div>' +
      (tags ? '<div class="memo-tags">' + tags + '</div>' : '') +
      (m.line ? '<p class="memo-line">' + esc(m.line) + '</p>' : '') +
      (m.body ? '<p class="memo-body">' + esc(m.body) + '</p>' : '') +
      '<div class="memo-acts">' +
        (mode === 'share'
          ? '<button type="button" class="primary small" data-mact="copy">📋 복사</button>'
          : '<button type="button" data-mact="copy">복사</button>') +
        '<button type="button" data-mact="verse">말씀 보기</button>' +
        (mode === 'share' ? '' : '<button type="button" data-mact="body">펼치기</button>') +
        '<button type="button" data-mact="share" class="' + (m.share ? 'on' : '') + '">' + (m.share ? '공유 중' : '공유') + '</button>' +
        (mode === 'share' ? '' : '<button type="button" data-mact="edit">수정</button><button type="button" data-mact="del">삭제</button>') +
      '</div></article>';
  }

  function renderMemos() {
    var q = ($('#memoSearch').value || '').trim().toLowerCase();
    var list = state.memos.slice().sort(function (a, b) { return (b.up || b.at) - (a.up || a.at); });
    if (q) {
      list = list.filter(function (m) {
        return (memoRef(m) + ' ' + (m.tags || []).join(' ') + ' ' + (m.line || '') + ' ' + (m.body || '')).toLowerCase().indexOf(q) >= 0;
      });
    }
    $('#memoCount').textContent = state.memos.length;
    updateMemoBadge();
    var wrap = $('#memoCards');
    if (!state.memos.length) {
      wrap.innerHTML = '<div class="empty"><b>아직 저장한 묵상이 없어요</b>필사하다 마음에 남는 절에서 <i>묵상 메모</i>를 눌러 보세요.<br>기도제목처럼 적어 두어도 좋습니다.</div>';
      return;
    }
    if (!list.length) { wrap.innerHTML = '<div class="empty"><b>찾는 묵상이 없어요</b>다른 낱말로 검색해 보세요.</div>'; return; }
    wrap.innerHTML = list.map(function (m) { return memoCardHtml(m, 'list'); }).join('');
  }

  function updateMemoBadge() {
    var n = state.memos.length;
    $('#memoBadge').textContent = n;
    $('#memoBadgeM').textContent = n;
    $('#memoBadgeM').style.display = n ? 'grid' : 'none';
  }

  function memoById(id) { return state.memos.find(function (m) { return m.id === id; }); }

  function shareText(m) {
    var parts = ['📖 ' + memoRef(m)];
    if ((m.tags || []).length) parts.push(m.tags.map(function (t) { return '#' + t; }).join(' '));
    if (m.line) parts.push('✏️ ' + m.line);
    if (m.body) parts.push(m.body);
    parts.push('— 하베스터 말씀 묵상');
    parts.push('https://heaven0115.github.io/harvestermusicmission/meditation-share/');
    return parts.join('\n\n');
  }

  function bindMemoActions(wrapId, mode) {
    $(wrapId).addEventListener('click', function (e) {
      var btn = e.target.closest('[data-mact]');
      var card = e.target.closest('.memo');
      if (!btn || !card) return;
      var m = memoById(card.dataset.id); if (!m) return;
      var act = btn.dataset.mact;
      if (act === 'copy') { copyText(shareText(m)); }
      else if (act === 'share') { m.share = !m.share; m.up = Date.now(); saveState(true); renderMemos(); renderShare(); toast(m.share ? '묵상 공유에 올렸어요.' : '공유에서 내렸어요.'); }
      else if (act === 'body') { card.classList.toggle('open'); btn.textContent = card.classList.contains('open') ? '접기' : '펼치기'; }
      else if (act === 'edit') { openMemo(m.b, m.c, m.vs, m); }
      else if (act === 'del') {
        if (!confirm('이 묵상을 지울까요?\n' + memoRef(m))) return;
        state.memos = state.memos.filter(function (x) { return x.id !== m.id; });
        saveState(true); renderMemos(); renderShare(); updateMemoBadge(); toast('묵상을 지웠어요.');
      }
      else if (act === 'verse') {
        var html = '';
        if (!(m.vs || []).length) {
          html = '<p class="qanote">' + esc(memoRef(m)) + ' 전체를 선택한 메모입니다.</p>';
        } else {
          m.vs.forEach(function (v) {
            html += '<div class="mv"><b>' + v + '</b><p>' + esc(verseText(m.b, m.c, v)) + '</p></div>';
          });
        }
        openModal(memoRef(m), html, '<button class="ghost small" data-close="1">닫기</button>');
      }
    });
  }

  $('#memoSearch').addEventListener('input', renderMemos);
  $('#memoSave').addEventListener('click', saveMemo);
  $('#memoClear').addEventListener('click', function () { clearMemoForm(true); $('#mLine').value = ''; $('#mBody').value = ''; $('#mTags').value = ''; $('#mTagChips').innerHTML = ''; });
  $('#memoReset').addEventListener('click', function () { memoSel = []; clearMemoForm(false); toast('새 메모를 쓸 준비를 했어요.'); });
  document.addEventListener('keydown', function (e) {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter' && document.body.dataset.view === 'memo') { e.preventDefault(); saveMemo(); }
  });

  /* ── 묵상 공유 ────────────────────────────────────────── */
  function renderShare() {
    var list = state.memos.filter(function (m) { return m.share; }).sort(function (a, b) { return (b.up || b.at) - (a.up || a.at); });
    var wrap = $('#shareCards');
    if (!list.length) {
      wrap.innerHTML = '<div class="empty"><b>아직 공유한 묵상이 없어요</b>묵상 카드에서 <i>공유</i>를 누르면 이곳에 모입니다.<br>카톡·블로그에 그대로 붙여넣을 수 있어요.</div>';
      return;
    }
    wrap.innerHTML = list.map(function (m) { return memoCardHtml(m, 'share'); }).join('');
  }
  bindMemoActions('#memoCards', 'list');
  bindMemoActions('#shareCards', 'share');
  $('#shareCopyAll').addEventListener('click', function () {
    var list = state.memos.filter(function (m) { return m.share; });
    if (!list.length) { toast('공유할 묵상이 없어요.'); return; }
    copyText(list.map(shareText).join('\n\n────────\n\n'));
  });

  /* ── Q&A로 넘기기 ─────────────────────────────────────── */
  function askLibrary(b, c, v) {
    if (window.HMQ) {
      window.HMQ.setReference(b, c, v, true);
      setView('qa');
    } else {
      toast('성경 궁금증 화면을 준비 중이에요.');
    }
  }

  /* ── 백업 / 복원 ──────────────────────────────────────── */
  function backupModal() {
    var typed = Object.keys(state.typings).length;
    var body = '<p>이 기기에 저장된 기록입니다.</p>' +
      '<ul style="margin:10px 0 0 18px;padding:0;font-size:13px;line-height:2">' +
      '<li>필사한 절 <b>' + typed.toLocaleString() + '</b>개</li>' +
      '<li>묵상 메모 <b>' + state.memos.length + '</b>개</li>' +
      '<li>기록한 날 <b>' + Object.keys(state.days).length + '</b>일</li></ul>' +
      '<p class="tiny" style="margin-top:10px">JSON 파일은 이 기기 밖으로 나가도 되고, 다른 기기에서 그대로 되살릴 수 있습니다.</p>';
    var foot = '<button class="ghost small" id="bkExport">JSON 내려받기</button>' +
      '<button class="ghost small" id="bkImport">파일에서 복원</button>' +
      '<button class="ghost small" data-close="1">닫기</button>';
    openModal('백업 / 복원', body, foot);
    $('#bkExport').addEventListener('click', exportJson);
    $('#bkImport').addEventListener('click', function () { $('#restoreFile').click(); });
  }
  function exportJson() {
    var data = { app: 'harvester-meditation', v: 1, at: new Date().toISOString(), data: state };
    var blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = '하베스터_말씀묵상_백업_' + todayStr() + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    toast('백업 파일을 내려받았어요.');
  }
  $('#restoreFile').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0]; if (!f) return;
    var rd = new FileReader();
    rd.onload = function () {
      try {
        var obj = JSON.parse(String(rd.result));
        var d = obj && obj.data ? obj.data : obj;
        if (!d || typeof d !== 'object' || (!d.typings && !d.memos)) throw new Error('format');
        if (!confirm('지금 기록을 백업 파일의 기록으로 바꿀까요?\n(현재 기록은 이 기기의 이전 백업 칸에 잠시 보관합니다)')) return;
        try { localStorage.setItem(LS + '_prev', localStorage.getItem(LS) || ''); } catch (err) { }
        var nxt = fresh();
        nxt.sel = Object.assign(nxt.sel, d.sel || {});
        nxt.test = d.test === 'ot' ? 'ot' : (d.test === 'nt' ? 'nt' : nxt.test);
        nxt.typings = d.typings || {};
        nxt.drafts = d.drafts || {};
        nxt.memos = Array.isArray(d.memos) ? d.memos : [];
        nxt.days = d.days || {};
        nxt.lastChapter = d.lastChapter || {};
        nxt.lastVerse = d.lastVerse || {};
        nxt.lastDailyDate = typeof d.lastDailyDate === 'string' ? d.lastDailyDate : '';
        nxt.settings = Object.assign(nxt.settings, d.settings || {});
        state = nxt;
        clearStats();
        normalizeSel();
        saveState(true);
        applyTheme(); applySound(); applyMini();
        renderBookList(); renderChapterGrid(); syncWriting(true); renderVerses();
        selectVerse(state.sel.v, false);
        renderMemos(); renderShare(); updateMemoBadge(); renderStreak();
        closeModal();
        toast('기록을 되살렸어요.');
      } catch (err) { toast('백업 파일을 읽을 수 없어요.'); }
      e.target.value = '';
    };
    rd.readAsText(f);
  });

  /* ── 머리글 이벤트 ────────────────────────────────────── */
  $('#themeBtn').addEventListener('click', function () {
    state.settings.theme = state.settings.theme === 'dark' ? 'light' : 'dark';
    applyTheme(); saveState(); sound('tap');
  });
  $('#soundBtn').addEventListener('click', function () {
    state.settings.sound = !state.settings.sound;
    applySound(); saveState(); sound('tap');
  });
  $('#miniBtn').addEventListener('click', function () {
    state.settings.mini = !state.settings.mini;
    applyMini(); saveState();
    toast(state.settings.mini ? '미니버전 — 필사에 집중합니다. (메뉴는 상단 로고로)' : '전체 화면으로 돌아왔어요.');
  });
  $('#backupBtn').addEventListener('click', backupModal);

  /* ── 시작 ─────────────────────────────────────────────── */
  function normalizeSel() {
    var s = state.sel;
    s.b = clamp(Number(s.b) || 0, 0, 65);
    s.c = clamp(Number(s.c) || 1, 1, chapterCount(s.b));
    s.v = clamp(Number(s.v) || 1, 1, verseCount(s.b, s.c));
    state.test = book(s.b).t;
  }

  function boot() {
    applyTheme(); applySound(); applyMini(); renderStreak(); updateMemoBadge();
    trackVisit();
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) refreshVisitStats();
    });
    $$('.seg button').forEach(function (x) {
      var on = x.dataset.test === state.test;
      x.classList.toggle('on', on);
      x.setAttribute('aria-selected', on ? 'true' : 'false');
    });

    var dailyP = loadDaily();
    fetch('../meditation/data/bible.json', { cache: 'force-cache' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (data) {
        BIBLE = data;
        normalizeSel();
        return withTimeout(dailyP, 3000);
      })
      .then(function () {
        finalizeDaily();
        applyDailyDefault();
        normalizeSel();
        renderBookList(); renderChapterGrid();
        fillBookSelect($('#wBook'), state.sel.b);
        fillChapterSelect($('#wChapter'), state.sel.b, state.sel.c);
        syncWriting(true);
        renderVerses(); selectVerse(state.sel.v, false);
        renderMemoFormBooks();
        renderDailyBar();
        $('#loading').classList.add('hide');
        bibleReady.splice(0).forEach(function (cb) { try { cb(BIBLE); } catch (e) { console.error(e); } });
      })
      .catch(function (err) {
        $('#loading').innerHTML = '<div class="lo-card"><div class="lo-ico">📕</div><p><b>성경 본문을 불러오지 못했어요</b></p><p class="tiny">' +
          (location.protocol === 'file:' ? '이 앱은 웹 주소(https://…)로 열어야 합니다.' : '네트워크를 확인한 뒤 새로 고쳐 주세요. (' + esc(err.message) + ')') +
          '</p></div>';
        console.error(err);
      });
  }

  /* ── 다른 모듈에서 쓰는 문 ─────────────────────────────── */
  window.HM = {
    get bible() { return BIBLE; },
    get state() { return state; },
    get editable() { return true; },
    esc: esc, uid: uid, todayStr: todayStr, toast: toast,
    copyText: copyText,
    openModal: openModal, closeModal: closeModal,
    setView: setView,
    openMemo: openMemo, askLibrary: askLibrary,
    markDay: markDay, saveState: saveState, sound: sound,
    bookName: bookName, chapterCount: chapterCount, verseCount: verseCount, verseText: verseText,
    refLabel: refLabel, onBible: onBible,
    get daily() { return DAILY; },
    onDaily: onDaily, jumpDaily: jumpDaily,
    prefillMemo: function (line, body) {
      $('#mLine').value = line || '';
      $('#mBody').value = body || '';
    },
    selectReference: function (b, c, v) {
      chooseBook(b, { c: c, v: v || 1 });
      if (v) selectVerse(v, false);
    }
  };

  boot();
})();
