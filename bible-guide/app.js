/* =========================================================
   하베스터 성경 길잡이 · 공통 앱 로직
   ========================================================= */
(function () {
  'use strict';

  var D = window.BG;
  var BOOK_MAP = {};
  D.books.forEach(function (b) { BOOK_MAP[b.code] = b; });
  var PLACE_MAP = {};
  D.map.places.forEach(function (p) { PLACE_MAP[p.id] = p; });

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  var LS = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { } },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) { } },
    keys: function () {
      var out = [];
      try {
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i);
          if (k && k.indexOf('bg_') === 0) out.push(k);
        }
      } catch (e) { }
      return out;
    }
  };

  var state = {
    view: 'home',
    booksView: 'order',
    bookFilter: 'all',
    plan: '8w',
    route: null,
    place: null,
    memoRef: ''
  };
  var sheetState = { type: null, code: null, ch: null };

  /* ── 글자 크기 ─────────────────────────── */
  function applyFont() {
    var fs = LS.get('bg_font_size') || 'normal';
    if (fs !== 'large' && fs !== 'xlarge') fs = 'normal';
    document.documentElement.setAttribute('data-fs', fs);
    return fs;
  }

  /* ── 진행률·통계 ───────────────────────── */
  function planPrefix(plan) { return plan === '8w' ? '8w-' : '1y-'; }
  function planTotal(plan) { return plan === '8w' ? D.eight.length : D.year.length; }
  function planDoneCount(plan) {
    var n = 0, pre = planPrefix(plan), total = planTotal(plan);
    for (var i = 1; i <= total; i++) { if (LS.get('bg_plan_done_' + pre + i) === '1') n++; }
    return n;
  }
  function planPct(plan) { return Math.round(planDoneCount(plan) / planTotal(plan) * 100); }
  function bookRead(code) { return LS.get('bg_book_read_' + code) === '1'; }
  function chRead(code, ch) { return LS.get('bg_ch_read_' + code + '_' + ch) === '1'; }
  function chapterReadCount() {
    var n = 0;
    Object.keys(D.chapters).forEach(function (c) {
      D.chapters[c].forEach(function (x) { if (chRead(c, x[0])) n++; });
    });
    return n;
  }
  function totalChapterGuides() {
    var n = 0;
    Object.keys(D.chapters).forEach(function (c) { n += D.chapters[c].length; });
    return n;
  }
  function booksReadCount() {
    var n = 0;
    D.books.forEach(function (b) { if (bookRead(b.code)) n++; });
    return n;
  }
  function guideCount() { return Object.keys(D.chapters).length; }

  function segLabel(seg) {
    var b = BOOK_MAP[seg[0]];
    if (!b) return seg[0];
    return b.ko + ' ' + (seg[1] === seg[2] ? seg[1] + '장' : seg[1] + '–' + seg[2] + '장');
  }
  function segsLabel(segs) { return segs.map(segLabel).join(' · '); }

  /* ── 묵상 메모 ─────────────────────────── */
  function getMemoIds() {
    try { var a = JSON.parse(LS.get('bg_memo_index') || '[]'); return Array.isArray(a) ? a : []; }
    catch (e) { return []; }
  }
  function getMemo(id) {
    try { return JSON.parse(LS.get('bg_memo_' + id) || 'null'); } catch (e) { return null; }
  }
  function listMemos() {
    return getMemoIds().map(getMemo).filter(Boolean).sort(function (a, b) {
      return String(b.created || '').localeCompare(String(a.created || ''));
    });
  }
  function saveMemo(ref, text) {
    var id = 'm' + Date.now();
    var now = new Date();
    var dateStr = now.getFullYear() + '.' + pad2(now.getMonth() + 1) + '.' + pad2(now.getDate());
    var memo = { id: id, ref: ref || '', text: text, date: dateStr, created: now.toISOString() };
    LS.set('bg_memo_' + id, JSON.stringify(memo));
    var ids = getMemoIds(); ids.push(id);
    LS.set('bg_memo_index', JSON.stringify(ids));
    return memo;
  }
  function deleteMemo(id) {
    LS.del('bg_memo_' + id);
    var ids = getMemoIds().filter(function (x) { return x !== id; });
    LS.set('bg_memo_index', JSON.stringify(ids));
  }

  /* ── 토스트 ────────────────────────────── */
  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2400);
  }

  /* ── 날짜·오늘의 말씀 ──────────────────── */
  var DAILY_VERSES = [
    { ref: '시편 23:1', text: '여호와는 나의 목자시니 내게 부족함이 없으리로다' },
    { ref: '이사야 40:31', text: '오직 여호와를 앙망하는 자는 새 힘을 얻으리니 독수리가 날개치며 올라감 같을 것이요 달음박질하여도 곤비하지 아니하겠고 걸어가도 피곤하지 아니하리로다' },
    { ref: '요한복음 3:16', text: '하나님이 세상을 이처럼 사랑하사 독생자를 주셨으니 이는 그를 믿는 자마다 멸망하지 않고 영생을 얻게 하려 하심이라' },
    { ref: '빌립보서 4:13', text: '내게 능력 주시는 자 안에서 내가 모든 것을 할 수 있느니라' },
    { ref: '예레미야 29:11', text: '여호와의 말씀이니라 너희를 향한 나의 생각을 내가 아나니 평안이요 재앙이 아니니라 너희에게 미래와 희망을 주는 것이니라' },
    { ref: '잠언 3:5-6', text: '너는 마음을 다하여 여호와를 신뢰하고 네 명철을 의지하지 말라 너는 범사에 그를 인정하라 그리하면 네 길을 지도하시리라' },
    { ref: '마태복음 11:28', text: '수고하고 무거운 짐 진 자들아 다 내게로 오라 내가 너희를 쉬게 하리라' },
    { ref: '로마서 8:28', text: '우리가 알거니와 하나님을 사랑하는 자 곧 그의 뜻대로 부르심을 입은 자들에게는 모든 것이 합력하여 선을 이루느니라' },
    { ref: '여호수아 1:9', text: '내가 네게 명령한 것이 아니냐 강하고 담대하라 두려워하지 말며 놀라지 말라 네가 어디로 가든지 네 하나님 여호와가 너와 함께 하느니라' },
    { ref: '시편 119:105', text: '주의 말씀은 내 발에 등이요 내 길에 빛이니이다' }
  ];
  function todayKST() {
    try {
      return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' }).format(new Date());
    } catch (e) { return ''; }
  }

  /* ── 아이콘 ────────────────────────────── */
  var ICONS = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 10.5 12 3.5l8.5 7"/><path d="M5.5 9.5v10h13v-10"/><path d="M9.7 19.5v-5.3h4.6v5.3"/></svg>',
    books: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.2c2.7-.9 5.3-.7 8 .9 2.7-1.6 5.3-1.8 8-.9v13c-2.7-.9-5.3-.7-8 .9-2.7-1.6-5.3-1.8-8-.9z"/><path d="M12 6.1v13"/></svg>',
    read: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 3.5h11a1.5 1.5 0 0 1 1.5 1.5v14.5H7.5A1.5 1.5 0 0 1 6 18V5a1.5 1.5 0 0 1 .5-1.5z"/><path d="M9.5 8.5h6M9.5 12h6"/><path d="M6 18a1.5 1.5 0 0 0 1.5 1.5H19"/></svg>',
    map: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 6.5 9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5L3.5 20z"/><path d="M9 4v13.5M15 6.5V20"/></svg>',
    me: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.3" r="3.7"/><path d="M4.8 20.2c.9-3.6 3.7-5.5 7.2-5.5s6.3 1.9 7.2 5.5"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.5 15.5 4.5 4.5"/></svg>'
  };

  /* =========================================================
     홈
     ========================================================= */
  function viewHome() {
    var d8 = planDoneCount('8w'), p8 = planPct('8w');
    var d1 = planDoneCount('1y'), p1 = planPct('1y');
    var now = new Date();
    var vi = (now.getDate() + now.getMonth()) % DAILY_VERSES.length;
    var v = DAILY_VERSES[vi];
    var keyBooks = ['GEN', 'EXO', 'LEV', 'NUM', 'DEU', 'PSA', 'ISA', 'MAT', 'MRK', 'LUK', 'JHN', 'ACT', 'ROM'];
    var html = '';
    html += '<section class="view">';
    html += '<div class="hero">' +
      '<div class="hero-kicker">성경 길잡이 · HARVESTER BIBLE GUIDE</div>' +
      '<h2>말씀의 길을,<br><em>함께 걸어갑니다</em></h2>' +
      '<p class="lead">66권의 책을 이름의 뜻부터 장별 요약, 지명과 여정까지 — 어르신도 편하게 읽으실 수 있도록 큰 글씨로 준비했습니다.</p>' +
      '<div class="hero-verse">' + esc(v.text) + '<span class="ref">' + esc(v.ref) + ' · 개역개정</span></div>' +
      '</div>';

    html += '<div class="sec"><div class="sec-head"><h3>읽기 플랜</h3><span class="en">Reading Plans</span><button class="more" data-act="go-plan" data-plan="8w">전체 보기</button></div>';
    html += '<div class="plan-grid">';
    html += '<button class="plan-card" data-act="go-plan" data-plan="8w">' +
      '<div class="plan-top"><span class="plan-badge">8주 첫걸음</span></div>' +
      '<div class="plan-title">처음 걷는 56일</div>' +
      '<div class="plan-desc">새신자·초심자를 위한 핵심 본문 56일</div>' +
      '<div class="bar"><i style="width:' + p8 + '%"></i></div>' +
      '<div class="plan-meta"><span>' + d8 + ' / ' + D.eight.length + '일 완료</span><b>' + p8 + '%</b></div>' +
      '</button>';
    html += '<button class="plan-card alt" data-act="go-plan" data-plan="1y">' +
      '<div class="plan-top"><span class="plan-badge">1년 통독</span></div>' +
      '<div class="plan-title">일 년에 한 번, 온 성경</div>' +
      '<div class="plan-desc">창세기부터 요한계시록까지 365일</div>' +
      '<div class="bar alt"><i style="width:' + p1 + '%"></i></div>' +
      '<div class="plan-meta"><span>' + d1 + ' / ' + D.year.length + '일 완료</span><b>' + p1 + '%</b></div>' +
      '</button>';
    html += '</div></div>';

    html += '<div class="sec"><div class="sec-head"><h3>성경 66권</h3><span class="en">66 Books</span></div>' +
      '<div class="tile-row">' +
      '<button class="tile gold" data-act="go-books" data-test="OT"><span class="ico">📜</span><span class="big">39</span><span class="lbl">구약 39권</span><span class="en">창세기 → 말라기</span></button>' +
      '<button class="tile navy" data-act="go-books" data-test="NT"><span class="ico">✝️</span><span class="big">27</span><span class="lbl">신약 27권</span><span class="en">마태복음 → 요한계시록</span></button>' +
      '</div></div>';

    html += '<div class="sec"><div class="sec-head"><h3>핵심 책별 가이드</h3><span class="en">Book Guides</span><button class="more" data-act="nav" data-view="books">66권 전체</button></div>' +
      '<div class="chips">' +
      keyBooks.map(function (c) {
        var b = BOOK_MAP[c];
        return '<button class="chip gold" data-act="open-book" data-code="' + c + '">' + esc(b.ko) + '<span class="n">' + b.ch + '장</span></button>';
      }).join('') +
      '</div></div>';

    html += '<div class="sec"><div class="sec-head"><h3>더 알아보기</h3><span class="en">More</span></div>' +
      '<div class="tile-row">' +
      '<button class="tile" data-act="go-plan" data-plan="guide"><span class="ico">🕯️</span><span class="lbl">성경 읽는 법</span><span class="en">따뜻한 안내 6걸음</span></button>' +
      '<button class="tile" data-act="nav" data-view="map"><span class="ico">🗺️</span><span class="lbl">성경 지도</span><span class="en">아브라함부터 바울까지</span></button>' +
      '</div></div>';

    if (D.meta.web) {
      html += '<div class="sec"><div class="sec-head"><h3>오늘의 말씀과 영상</h3><span class="en">Harvester Music</span></div>' +
        '<div class="link-grid">' +
        '<a class="link-card" href="../daily-word/"><span class="lc-ico">📖</span><span><b>오늘의 매일성경</b><span>오늘의 본문과 묵상 카드</span></span><span class="arr">→</span></a>' +
        '<a class="link-card" href="../bible-reels/"><span class="lc-ico">🎬</span><span><b>Bible Reels</b><span>말씀이 영상이 되는 세로 릴스</span></span><span class="arr">→</span></a>' +
        '</div></div>';
    }

    html += '<p class="foot">성경 인용은 <b>개역개정</b>(대한성서공회)을 따랐습니다.<br>하베스터 성경 길잡이 · 말씀의 길을 함께 걷습니다</p>';
    html += '</section>';
    return html;
  }

  /* =========================================================
     66권
     ========================================================= */
  function bookCard(b) {
    var read = bookRead(b.code);
    var hasGuide = !!D.chapters[b.code];
    return '<button class="book-card' + (read ? ' read' : '') + '" data-act="open-book" data-code="' + b.code + '">' +
      '<span class="bno">' + pad2(b.no) + ' · ' + esc(b.test === 'OT' ? '구약' : '신약') + '</span>' +
      '<span class="bko">' + esc(b.ko) + '</span>' +
      '<span class="ben">' + esc(b.en) + ' · ' + b.ch + '장</span>' +
      '<span class="bmeta">' +
      (hasGuide ? '<span class="tag guide">장별 가이드</span>' : '<span class="tag">' + esc(b.genre) + '</span>') +
      (read ? '<span class="tag read">읽음 ✓</span>' : '') +
      '</span></button>';
  }
  function bookChips(list) {
    return list.map(function (b) {
      return '<button class="bchip' + (bookRead(b.code) ? ' read' : '') + '" data-act="open-book" data-code="' + b.code + '">' + esc(b.ko) +
        '<small>' + b.ch + '장' + (D.chapters[b.code] ? ' · 장별 가이드' : '') + '</small></button>';
    }).join('');
  }
  function byNo(a, b) { return a.no - b.no; }
  function booksInRange(a, b) { return D.books.filter(function (x) { return x.no >= a && x.no <= b; }).sort(byNo); }

  function viewBooks() {
    var v = state.booksView;
    var html = '<section class="view">';
    html += '<div class="page-head"><div class="kicker">66 BOOKS</div><h2>성경 66권</h2><p>네 가지 길로 66권을 살펴보세요 — 순서대로, 구조로, 장르로, 그리스도 중심으로.</p></div>';
    html += '<div class="view-tabs" role="tablist" aria-label="66권 보기 방식">' +
      '<button class="vtab' + (v === 'order' ? ' on' : '') + '" data-act="set-bv" data-bv="order">성경 순서</button>' +
      '<button class="vtab' + (v === 'structure' ? ' on' : '') + '" data-act="set-bv" data-bv="structure">3부 구조</button>' +
      '<button class="vtab' + (v === 'genre' ? ' on' : '') + '" data-act="set-bv" data-bv="genre">장르별</button>' +
      '<button class="vtab' + (v === 'christ' ? ' on' : '') + '" data-act="set-bv" data-bv="christ">그리스도 중심</button>' +
      '</div>';

    if (v === 'order') {
      html += '<div class="chips" style="margin-bottom:.4rem">' +
        '<button class="chip' + (state.bookFilter === 'all' ? ' on' : '') + '" data-act="set-filter" data-test="all">전체 <span class="n">66</span></button>' +
        '<button class="chip' + (state.bookFilter === 'OT' ? ' on' : '') + '" data-act="set-filter" data-test="OT">구약 <span class="n">39</span></button>' +
        '<button class="chip' + (state.bookFilter === 'NT' ? ' on' : '') + '" data-act="set-filter" data-test="NT">신약 <span class="n">27</span></button>' +
        '</div>';
      if (state.bookFilter !== 'NT') {
        html += '<div class="group-title"><h3>구약 39권</h3><span>창세기부터 말라기까지 · 예수님이 오시기 전의 약속</span></div>';
        html += '<div class="book-grid">' + D.books.filter(function (b) { return b.test === 'OT'; }).map(bookCard).join('') + '</div>';
      }
      if (state.bookFilter !== 'OT') {
        html += '<div class="group-title"><h3>신약 27권</h3><span>마태복음부터 요한계시록까지 · 약속의 성취와 교회</span></div>';
        html += '<div class="book-grid">' + D.books.filter(function (b) { return b.test === 'NT'; }).map(bookCard).join('') + '</div>';
      }
    }

    if (v === 'structure') {
      html += '<div class="struct-block"><div class="struct-head"><b>구약 39권</b><span>모세오경 · 역사 · 시가 · 선지</span></div><div class="struct-body">' +
        '<div class="struct-sub"><h4>모세오경 <span>1–5권 · 기초</span></h4><div class="book-links">' + bookChips(booksInRange(1, 5)) + '</div></div>' +
        '<div class="struct-sub"><h4>역사서 <span>6–17권 · 설명</span></h4><div class="book-links">' + bookChips(booksInRange(6, 17)) + '</div></div>' +
        '<div class="struct-sub"><h4>시가서 <span>18–22권 · 대망</span></h4><div class="book-links">' + bookChips(booksInRange(18, 22)) + '</div></div>' +
        '<div class="struct-sub"><h4>대선지서 <span>23–27권</span></h4><div class="book-links">' + bookChips(booksInRange(23, 27)) + '</div></div>' +
        '<div class="struct-sub"><h4>소선지서 <span>28–39권</span></h4><div class="book-links">' + bookChips(booksInRange(28, 39)) + '</div></div>' +
        '</div></div>';
      html += '<div class="struct-block"><div class="struct-head"><b>신약 27권</b><span>복음 · 사도 · 서신 · 계시</span></div><div class="struct-body">' +
        '<div class="struct-sub"><h4>복음서 <span>40–43권 · 현현</span></h4><div class="book-links">' + bookChips(booksInRange(40, 43)) + '</div></div>' +
        '<div class="struct-sub"><h4>사도행전 <span>44권 · 형성</span></h4><div class="book-links">' + bookChips(booksInRange(44, 44)) + '</div></div>' +
        '<div class="struct-sub"><h4>서신서 <span>45–65권 · 권면</span></h4><div class="book-links">' + bookChips(booksInRange(45, 65)) + '</div></div>' +
        '<div class="struct-sub"><h4>요한계시록 <span>66권 · 완성</span></h4><div class="book-links">' + bookChips(booksInRange(66, 66)) + '</div></div>' +
        '</div></div>';
      html += '<p class="foot" style="margin-top:1rem">3부의 큰 흐름 — <b>약속(구약)</b> → <b>성취(복음·사도)</b> → <b>완성(서신·계시)</b>.</p>';
    }

    if (v === 'genre') {
      var groups = [
        { key: 'OT|율법서', title: '율법서', sub: '구약 5권 · 모세오경', desc: '창조·언약·출애굽·광야 — 모든 이야기의 기초.' },
        { key: 'OT|역사서', title: '역사서', sub: '구약 12권', desc: '약속의 땅에서 이스라엘이 하나님과 걸어간 실제 역사.' },
        { key: 'OT|시가서', title: '시가서', sub: '구약 5권', desc: '기도와 찬양, 지혜와 고난, 사랑의 노래.' },
        { key: 'OT|대선지서', title: '대선지서', sub: '구약 5권', desc: '심판을 알리며 그리스도를 크게 기다리게 하는 예언.' },
        { key: 'OT|소선지서', title: '소선지서', sub: '구약 12권', desc: '열두 선지자의 외침 — 정의와 회개와 소망.' },
        { key: 'NT|복음서', title: '복음서', sub: '신약 4권', desc: '예수 그리스도의 삶과 죽음과 부활.' },
        { key: 'NT|역사서', title: '역사서 · 사도행전', sub: '신약 1권', desc: '성령이 세우시는 교회의 시작과 확장.' },
        { key: 'NT|서신서', title: '서신서', sub: '신약 21권', desc: '교회와 성도를 향한 사도의 가르침과 권면.' },
        { key: 'NT|묵시서', title: '묵시서 · 계시록', sub: '신약 1권', desc: '어린양의 최종 승리와 새 하늘과 새 땅.' }
      ];
      groups.forEach(function (g) {
        var parts = g.key.split('|');
        var list = D.books.filter(function (b) { return b.test === parts[0] && b.genre === parts[1]; }).sort(byNo);
        if (!list.length) return;
        html += '<div class="struct-block"><div class="struct-head"><b>' + g.title + '</b><span>' + g.sub + '</span></div><div class="struct-body">' +
          '<p class="frame-note" style="margin-top:.6rem">' + g.desc + '</p>' +
          '<div class="book-links" style="display:flex;flex-wrap:wrap;gap:.4rem">' + bookChips(list) + '</div></div></div>';
      });
    }

    if (v === 'christ') {
      var frames = [
        { k: '기초', sub: '창세기–신명기 · 5권', d: '하나님이 세상을 지으시고 사람이 타락하자 아브라함을 불러 언약하시며, 출애굽과 율법으로 구원의 기초를 놓으신다.' },
        { k: '설명', sub: '여호수아–에스더 · 12권', d: '약속의 땅을 주시고 왕과 성전과 선지자를 세우시며, 실패하는 백성 가운데서도 하나님의 신실하심을 설명하신다.' },
        { k: '대망', sub: '욥기–말라기 · 22권', d: '고난과 지혜의 노래와 예언의 외침으로 — 오실 그리스도를 갈망하게 하신다.' },
        { k: '현현', sub: '마태복음–요한복음 · 4권', d: '약속하신 아들이 사람으로 오셔서 십자가와 부활로 자신을 나타내 보이신다.' },
        { k: '형성', sub: '사도행전 · 1권', d: '부활하신 주님이 성령을 보내시고 교회를 세워 땅 끝까지 증인 되게 하신다.' },
        { k: '권면', sub: '로마서–유다서 · 21권', d: '사도들이 교회에게 복음의 진리와 성도의 삶을 가르치고 권면한다.' },
        { k: '완성', sub: '요한계시록 · 1권', d: '어린양이 심판하시고 새 하늘과 새 땅에서 백성과 함께 영원히 거하시니 모든 것이 완성된다.' }
      ];
      frames.forEach(function (f) {
        var list = D.books.filter(function (b) { return b.frame === f.k; }).sort(byNo);
        html += '<div class="struct-block"><div class="struct-head"><b>' + f.k + '</b><span>' + f.sub + '</span></div><div class="struct-body">' +
          '<p class="frame-note" style="margin-top:.6rem">' + f.d + '</p>' +
          '<div class="book-links" style="display:flex;flex-wrap:wrap;gap:.4rem">' + bookChips(list) + '</div></div></div>';
      });
    }

    html += '</section>';
    return html;
  }

  /* =========================================================
     책·장 상세 시트
     ========================================================= */
  function bookSheetHTML(code) {
    var b = BOOK_MAP[code];
    var read = bookRead(code);
    var chs = D.chapters[code];
    var html = '<div class="sheet-top">' +
      '<button class="back" data-act="close-sheet">← 닫기</button>' +
      '<span class="st-title">' + esc(b.ko) + '</span></div>';
    html += '<div class="sheet-body">';
    html += '<div class="book-hero">' +
      '<div class="bh-no">' + pad2(b.no) + ' · ' + (b.test === 'OT' ? '구약' : '신약') + ' · ' + esc(b.genre) + '</div>' +
      '<h2>' + esc(b.ko) + '</h2>' +
      '<div class="bh-en">' + esc(b.en) + ' · ' + b.ch + '장</div>' +
      '<div class="bh-meta"><span class="bh-tag">' + esc(b.frame) + '</span><span class="bh-tag">' + (b.test === 'OT' ? '구약 39권' : '신약 27권') + '</span>' +
      (chs ? '<span class="bh-tag">장별 가이드 ' + chs.length + '장</span>' : '') + '</div>' +
      '<button class="mark-read' + (read ? ' on' : '') + '" data-act="toggle-book-read" data-code="' + b.code + '">' +
      '<span class="box">✓</span><span>' + (read ? '이 책을 다 읽었어요 ✓' : '이 책을 다 읽었어요 — 눌러서 체크') + '</span></button>' +
      '</div>';
    html += '<div class="detail-card"><div class="dc-label">책 이름의 뜻</div><p>' + esc(b.meaning) + '</p></div>';
    html += '<div class="detail-card"><div class="dc-label">핵심 주제</div><p>' + esc(b.theme) + '</p></div>';
    html += '<div class="detail-card"><div class="dc-label">구조</div><p>' + esc(b.structure) + '</p></div>';
    html += '<div class="detail-card"><div class="dc-label">대표 구절 · 개역개정</div><blockquote class="verse-quote">' + esc(b.verse.text) + '<cite>' + esc(b.verse.ref) + '</cite></blockquote></div>';
    html += '<div class="detail-card"><div class="dc-label">주요 지명 · 시대 배경</div><p>' + esc(b.place) + '</p></div>';
    if (chs) {
      html += '<div class="detail-card"><div class="dc-label">장별 핵심 요약 가이드 · ' + chs.length + '장</div>' +
        '<p class="sub" style="margin-bottom:.4rem">장을 누르면 그 장의 핵심 요약을 볼 수 있습니다.</p>' +
        '<div class="ch-list">' + chs.map(function (c) {
          var rr = chRead(code, c[0]);
          return '<button class="ch-item' + (rr ? ' read' : '') + '" data-act="open-chapter" data-code="' + code + '" data-ch="' + c[0] + '">' +
            '<span class="chn">' + c[0] + '</span><span class="cht">' + esc(c[1]) + '</span></button>';
        }).join('') + '</div></div>';
    } else {
      html += '<div class="detail-card"><div class="dc-label">장별 가이드</div><p class="sub">이 책의 장별 요약 가이드는 차례로 준비하고 있습니다. 지금은 책의 뜻·주제·구조·대표 구절을 먼저 살펴보세요.</p></div>';
    }
    html += '</div>';
    return html;
  }

  function chapterSheetHTML(code, ch) {
    var b = BOOK_MAP[code];
    var list = D.chapters[code] || [];
    var idx = -1;
    for (var i = 0; i < list.length; i++) { if (Number(list[i][0]) === Number(ch)) { idx = i; break; } }
    if (idx < 0) return bookSheetHTML(code);
    var item = list[idx];
    var read = chRead(code, item[0]);
    var prev = idx > 0 ? list[idx - 1][0] : null;
    var next = idx < list.length - 1 ? list[idx + 1][0] : null;
    var html = '<div class="sheet-top">' +
      '<button class="back" data-act="sheet-book-back" data-code="' + code + '">← ' + esc(b.ko) + '</button>' +
      '<span class="st-title">' + esc(b.ko) + ' ' + item[0] + '장</span>' +
      '<button class="back" style="margin-left:auto" data-act="close-sheet">닫기</button></div>';
    html += '<div class="sheet-body chapter-sheet">';
    html += '<div class="chapter-kicker">' + esc(b.ko) + ' ' + item[0] + '장 · 장별 핵심 요약 가이드</div>';
    html += '<h2 class="chapter-title">' + esc(item[1]) + '</h2>';
    html += '<div class="detail-card" style="margin-top:.9rem"><div class="dc-label">장별 핵심 요약</div>' +
      '<p style="font-family:var(--serif);font-size:1.02rem;line-height:1.9">' + esc(item[2]) + '</p></div>';
    html += '<button class="mark-read' + (read ? ' on' : '') + '" style="border-color:var(--line);background:' + (read ? 'var(--accent-soft)' : 'var(--card)') + ';color:var(--ink)" data-act="toggle-ch-read" data-code="' + code + '" data-ch="' + item[0] + '">' +
      '<span class="box" style="border-color:var(--accent);' + (read ? 'background:var(--accent);color:#fff' : '') + '">✓</span>' +
      '<span>' + (read ? '이 장을 읽었어요 ✓' : '이 장을 읽었어요 — 눌러서 체크') + '</span></button>';
    html += '<div class="chapter-nav">' +
      (prev !== null ? '<button class="btn ghost" data-act="open-chapter" data-code="' + code + '" data-ch="' + prev + '">← ' + prev + '장</button>' : '') +
      (next !== null ? '<button class="btn gold" data-act="open-chapter" data-code="' + code + '" data-ch="' + next + '">' + next + '장 →</button>' : '') +
      '</div>';
    html += '<div class="chapter-nav"><button class="btn ghost" data-act="memo-for-chapter" data-ref="' + esc(b.ko + ' ' + item[0] + '장') + '">✍️ 이 장으로 묵상 메모 쓰기</button></div>';
    html += '<p class="foot" style="margin-top:1rem">' + esc(b.ko) + ' · ' + esc(b.en) + ' — ' + esc(b.theme) + '</p>';
    html += '</div>';
    return html;
  }

  function renderSheet() {
    var el = $('#sheet');
    if (!sheetState.type) { el.hidden = true; return; }
    if (sheetState.type === 'book') el.innerHTML = bookSheetHTML(sheetState.code);
    else el.innerHTML = chapterSheetHTML(sheetState.code, sheetState.ch);
  }
  function showSheet() {
    var el = $('#sheet');
    el.hidden = false;
    el.scrollTop = 0;
    document.documentElement.style.overflow = 'hidden';
  }
  function closeSheet() {
    sheetState = { type: null, code: null, ch: null };
    var el = $('#sheet');
    el.hidden = true; el.innerHTML = '';
    document.documentElement.style.overflow = '';
  }
  function openBook(code) {
    sheetState = { type: 'book', code: code, ch: null };
    renderSheet(); showSheet();
  }
  function openChapter(code, ch) {
    sheetState = { type: 'chapter', code: code, ch: Number(ch) };
    renderSheet(); showSheet();
  }

  /* =========================================================
     읽기
     ========================================================= */
  function dayRow(plan, day, title, segs) {
    var key = 'bg_plan_done_' + planPrefix(plan) + day;
    var done = LS.get(key) === '1';
    var html = '<div class="day' + (done ? ' done' : '') + '" data-day-row="' + plan + '-' + day + '">' +
      '<button class="day-check" type="button" role="checkbox" aria-checked="' + (done ? 'true' : 'false') + '" aria-label="' + day + '일차 읽기 완료" data-act="toggle-day" data-plan="' + plan + '" data-day="' + day + '">✓</button>' +
      '<div class="day-body"><div class="day-top"><span class="day-n">' + day + '일차</span><span class="day-t">' + esc(title) + '</span></div>' +
      '<div class="day-ref">' + segs.map(function (s) {
        return '<button class="ref-btn" data-act="open-ref" data-code="' + s[0] + '" data-s="' + s[1] + '" data-e="' + s[2] + '">' + esc(segLabel(s)) + '</button>';
      }).join('') + '</div></div></div>';
    return html;
  }

  function viewRead() {
    var plan = state.plan;
    var html = '<section class="view">';
    html += '<div class="page-head"><div class="kicker">READING</div><h2>성경 읽기</h2><p>처음이라면 8주 첫걸음, 온 성경을 한 해에 읽고 싶다면 1년 통독을 고르세요.</p></div>';
    html += '<div class="view-tabs" role="tablist" aria-label="읽기 방식">' +
      '<button class="vtab' + (plan === '8w' ? ' on' : '') + '" data-act="set-plan" data-plan="8w">8주 첫걸음</button>' +
      '<button class="vtab' + (plan === '1y' ? ' on' : '') + '" data-act="set-plan" data-plan="1y">1년 통독</button>' +
      '<button class="vtab' + (plan === 'guide' ? ' on' : '') + '" data-act="set-plan" data-plan="guide">성경 읽는 법</button>' +
      '</div>';

    if (plan === 'guide') {
      html += '<div class="guide-list">' + D.guide.map(function (g) {
        return '<div class="guide-item"><div class="guide-num">' + esc(g[0]) + '</div><div><h4>' + esc(g[1]) + '</h4><p>' + esc(g[2]) + '</p></div></div>';
      }).join('') + '</div>';
      html += '<div class="detail-card"><div class="dc-label">함께 기억해요</div><p>성경은 하루에 많이 읽는 책이 아니라, 날마다 조금씩 오래 읽는 책입니다. 거르는 날이 있어도 괜찮습니다. 다시 앉으시면 됩니다. — 개역개정 본문을 기준으로 안내합니다.</p></div>';
      return html + '</section>';
    }

    if (plan === '8w') {
      var done = planDoneCount('8w'), pct = planPct('8w');
      html += '<div class="plan-summary"><div class="ps-top"><div><h3>8주 첫걸음 · 56일</h3><div class="cnt">새신자와 초심자를 위한 핵심 본문 56일</div></div><div class="pct" id="planPct">' + pct + '%</div></div>' +
        '<div class="bar"><i id="planBar" style="width:' + pct + '%"></i></div>' +
        '<div class="cnt" id="planCount">' + done + ' / ' + D.eight.length + '일 완료</div></div>';
      var curWeek = 0;
      D.eight.forEach(function (d) {
        var wk = Math.ceil(d.day / 7);
        if (wk !== curWeek) { curWeek = wk; html += '<div class="week-label">' + wk + '주차 · ' + ((wk - 1) * 7 + 1) + '–' + Math.min(wk * 7, 56) + '일</div>'; }
        html += dayRow('8w', d.day, d.title, d.segs);
      });
      return html + '</section>';
    }

    // 1년 통독
    var done1 = planDoneCount('1y'), pct1 = planPct('1y');
    html += '<div class="plan-summary"><div class="ps-top"><div><h3>1년 성경 통독 · 365일</h3><div class="cnt">창세기부터 요한계시록까지, 하루 3~4장</div></div><div class="pct" id="planPct">' + pct1 + '%</div></div>' +
      '<div class="bar alt"><i id="planBar" style="width:' + pct1 + '%"></i></div>' +
      '<div class="cnt" id="planCount">' + done1 + ' / ' + D.year.length + '일 완료</div></div>';
    var curBlock = 0;
    D.year.forEach(function (d) {
      var blk = Math.floor((d.day - 1) / 50);
      if (blk !== curBlock) { curBlock = blk; html += '<div class="week-label">' + (blk * 50 + 1) + '–' + Math.min((blk + 1) * 50, 365) + '일차</div>'; }
      html += dayRow('1y', d.day, '', d.segs);
    });
    return html + '</section>';
  }

  /* =========================================================
     지도
     ========================================================= */
  function proj(lon, lat) { return [20 + (lon - 21) * 28.6, 15 + (43 - lat) * 32.5]; }
  function f1(n) { return (Math.round(n * 10) / 10).toString(); }

  function buildMapSVG() {
    var route = null;
    if (state.route) {
      D.map.routes.forEach(function (r) { if (r.id === state.route) route = r; });
    }
    var routeSet = {};
    if (route) route.pts.forEach(function (id) { routeSet[id] = true; });
    var s = '<svg viewBox="0 0 820 680" role="img" aria-label="성경 지도 — 고대 근동과 지중해, 가나안" xmlns="http://www.w3.org/2000/svg">';
    s += '<defs><linearGradient id="seaGrad" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="var(--map-sea)" stop-opacity="1"/><stop offset="1" stop-color="var(--map-sea-2)" stop-opacity="1"/></linearGradient></defs>';
    s += '<rect x="0" y="0" width="820" height="680" fill="url(#seaGrad)"/>';
    // 옅은 위경도 격자
    var gx, gy;
    for (gx = 21; gx <= 48; gx += 3) {
      var px = proj(gx, 30)[0];
      s += '<line x1="' + f1(px) + '" y1="0" x2="' + f1(px) + '" y2="680" style="stroke:var(--map-grid)" stroke-width="1"/>';
    }
    for (gy = 23; gy <= 43; gy += 3) {
      var py = proj(30, gy)[1];
      s += '<line x1="0" y1="' + f1(py) + '" x2="820" y2="' + f1(py) + '" style="stroke:var(--map-grid)" stroke-width="1"/>';
    }
    // 육지
    Object.keys(D.map.land).forEach(function (name) {
      var pts = D.map.land[name].map(function (c) { var p = proj(c[0], c[1]); return f1(p[0]) + ',' + f1(p[1]); }).join(' ');
      s += '<polygon points="' + pts + '" style="fill:var(--map-land);stroke:var(--map-land-line)" stroke-width="2.2" stroke-linejoin="round"/>';
    });
    // 바다·강
    var gal = D.map.water.galilee;
    if (gal) {
      var gp = proj(gal[0], gal[1]);
      s += '<ellipse cx="' + f1(gp[0]) + '" cy="' + f1(gp[1]) + '" rx="' + f1(gal[2] * 28.6) + '" ry="' + f1(gal[3] * 32.5 / 2) + '" style="fill:var(--map-water)"/>';
    }
    if (D.map.water.deadsea) {
      var dp = D.map.water.deadsea.map(function (c) { var p = proj(c[0], c[1]); return f1(p[0]) + ',' + f1(p[1]); }).join(' ');
      s += '<polygon points="' + dp + '" style="fill:var(--map-water)"/>';
    }
    if (D.map.water.jordan) {
      var jd = D.map.water.jordan.map(function (c, i) { var p = proj(c[0], c[1]); return (i ? 'L' : 'M') + f1(p[0]) + ' ' + f1(p[1]); }).join(' ');
      s += '<path d="' + jd + '" fill="none" style="stroke:var(--map-water)" stroke-width="3" stroke-linecap="round"/>';
    }
    if (D.map.water.nile) {
      var nd = D.map.water.nile.map(function (c, i) { var p = proj(c[0], c[1]); return (i ? 'L' : 'M') + f1(p[0]) + ' ' + f1(p[1]); }).join(' ');
      s += '<path d="' + nd + '" fill="none" style="stroke:var(--map-water)" stroke-width="3.5" stroke-linecap="round" opacity=".85"/>';
    }
    // 큰 지역 이름
    var regions = [
      ['지중해', 24.50, 33.31, 30, 'middle'], ['소아시아', 42.68, 41.62, 24, 'middle'],
      ['메소포타미아', 45.47, 38.85, 23, 'middle'], ['애굽', 25.50, 28.08, 25, 'middle'],
      ['아라비아', 44.78, 25.00, 23, 'middle']
    ];
    regions.forEach(function (r) {
      var p = proj(r[1], r[2]);
      s += '<text x="' + f1(p[0]) + '" y="' + f1(p[1]) + '" text-anchor="' + r[4] + '" font-size="' + r[3] + '" font-style="italic" font-weight="700" letter-spacing="2" style="fill:var(--map-region);font-family:var(--serif);pointer-events:none">' + r[0] + '</text>';
    });

    // 경로선
    if (route) {
      var d = route.pts.map(function (id, i) {
        var p = PLACE_MAP[id]; var xy = proj(p.lon, p.lat);
        return (i ? 'L' : 'M') + f1(xy[0]) + ' ' + f1(xy[1]);
      }).join(' ');
      s += '<path d="' + d + '" fill="none" stroke="' + route.color + '" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" opacity=".92" stroke-dasharray="14 8"/>';
      // 경유지 점
      route.pts.forEach(function (id) {
        var p = PLACE_MAP[id]; if (!p) return;
        var xy = proj(p.lon, p.lat);
        s += '<circle cx="' + f1(xy[0]) + '" cy="' + f1(xy[1]) + '" r="5" fill="#FFFCF4" stroke="' + route.color + '" stroke-width="3"/>';
      });
    }

    // 지명 핀
    D.map.places.forEach(function (p) {
      if (D.map.minor.indexOf(p.id) >= 0) return;
      var tp = proj(p.lon, p.lat);
      var pos = D.map.pinPos[p.id];
      var x = pos ? pos[0] : tp[0], y = pos ? pos[1] : tp[1];
      var anchor = pos ? pos[2] : (tp[0] < 400 ? 'end' : 'start');
      var isArea = D.map.area.indexOf(p.id) >= 0;
      var onRoute = !!routeSet[p.id];
      var dim = route && !onRoute;
      var selected = state.place === p.id;
      var g = '<g data-act="select-place" data-place="' + p.id + '" style="cursor:pointer" opacity="' + (dim ? '.35' : '1') + '">' +
        '<title>' + esc(p.name) + ' · ' + esc(p.modern) + '</title>';

      var far = Math.abs(x - tp[0]) + Math.abs(y - tp[1]) > 22;
      if (!isArea && far && !dim) {
        g += '<line x1="' + f1(tp[0]) + '" y1="' + f1(tp[1]) + '" x2="' + f1(x) + '" y2="' + f1(y) + '" style="stroke:var(--map-leader)" stroke-width="1.4" stroke-dasharray="3 3"/>' +
          '<circle cx="' + f1(tp[0]) + '" cy="' + f1(tp[1]) + '" r="2.6" style="fill:var(--map-leader)"/>';
      }
      if (selected) {
        g += '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="20" fill="none" stroke="#C68B3C" stroke-width="3" opacity=".85"/>';
      }
      if (isArea) {
        // 강·바다는 핀 대신 이름표만
        g += '<circle cx="' + f1(tp[0]) + '" cy="' + f1(tp[1]) + '" r="7" fill="transparent"/>';
      } else {
        var col = onRoute ? route.color : '#C68B3C';
        var r = selected ? 12 : (onRoute ? 11 : 9);
        g += '<circle cx="' + f1(x) + '" cy="' + f1(y) + '" r="' + r + '" fill="' + col + '" stroke="#FFFCF4" stroke-width="2.4"/>';
      }
      var lx = anchor === 'end' ? x - 15 : x + 15;
      if (isArea) lx = anchor === 'end' ? x - 4 : x + 4;
      var fs = isArea ? 20 : (selected ? 25 : 22);
      var weight = isArea ? 600 : (onRoute || selected ? 800 : 700);
      if (isArea) {
        g += '<text x="' + f1(anchor === 'end' ? x : lx) + '" y="' + f1(y + 6) + '" text-anchor="' + anchor + '" font-size="' + fs + '" font-style="italic" font-weight="' + weight + '" class="map-label" data-halo="1">' + esc(p.name) + '</text>';
      } else {
        g += '<text x="' + f1(lx) + '" y="' + f1(y + 8) + '" text-anchor="' + anchor + '" font-size="' + fs + '" font-weight="' + weight + '" class="map-label" data-halo="1">' + esc(p.name) + '</text>';
      }
      g += '</g>';
      s += g;
    });
    s += '</svg>';
    return s;
  }

  function viewMap() {
    var route = null;
    if (state.route) D.map.routes.forEach(function (r) { if (r.id === state.route) route = r; });
    var html = '<section class="view">';
    html += '<div class="page-head"><div class="kicker">BIBLE MAP</div><h2>성경 지도</h2><p>아브라함의 발걸음부터 바울의 전도여행까지 — 여정을 고르면 지도에 길이 그려집니다.</p></div>';
    html += '<div class="chips" style="margin-bottom:.7rem">' +
      '<button class="chip' + (!state.route ? ' on' : '') + '" data-act="select-route" data-route="">전체 지명</button>' +
      D.map.routes.map(function (r) {
        return '<button class="chip' + (state.route === r.id ? ' on' : '') + '" data-act="select-route" data-route="' + r.id + '">' +
          '<span style="display:inline-block;width:.55rem;height:.55rem;border-radius:50%;background:' + r.color + ';margin-right:.32rem"></span>' + esc(r.name) + '</button>';
      }).join('') + '</div>';
    html += '<div class="map-wrap">' + buildMapSVG() +
      '<div class="map-legend"><span><span class="legend-dot" style="background:#C68B3C"></span>지명 핀</span>' +
      (route ? '<span><span class="legend-dot" style="background:' + route.color + '"></span>' + esc(route.name) + ' 경로</span>' : '') +
      '<span style="margin-left:auto">핀을 누르면 상세 카드가 열립니다</span></div></div>';

    if (route) {
      html += '<div class="route-info"><h4><span class="dot" style="background:' + route.color + '"></span>' + esc(route.name) + ' <span class="sub" style="font-family:var(--sans);font-weight:600;font-size:.74rem;color:var(--muted)">' + esc(route.ref) + '</span></h4>' +
        '<p>' + esc(route.desc) + '</p>' +
        '<div class="route-steps">' + route.pts.map(function (id, i) {
          var p = PLACE_MAP[id];
          return '<button class="place-item' + (state.place === id ? ' on' : '') + '" data-act="select-place" data-place="' + id + '" data-scroll="1"><i style="background:' + route.color + '"></i>' + (i + 1) + '. ' + esc(p.name) + '</button>';
        }).join('') + '</div></div>';
    }

    if (state.place && PLACE_MAP[state.place]) {
      var p = PLACE_MAP[state.place];
      html += '<div class="place-card" id="placeCard">' +
        '<button class="pc-close" data-act="close-place" aria-label="지명 카드 닫기">✕</button>' +
        '<div class="pc-kicker">성경 지명</div><h4>' + esc(p.name) + '</h4>' +
        '<div class="modern">현재 지명 · ' + esc(p.modern) + '</div>' +
        '<dl><dt>성경 구절</dt><dd>' + esc(p.refs) + '</dd><dt>의미 · 배경</dt><dd>' + esc(p.note) + '</dd></dl></div>';
    }

    if (!route) {
      html += '<div class="sec"><div class="sec-head"><h3>지명 목록</h3><span class="en">Places</span></div><div class="place-list">' +
        D.map.places.filter(function (p) { return D.map.minor.indexOf(p.id) < 0; }).map(function (p) {
          return '<button class="place-item' + (state.place === p.id ? ' on' : '') + '" data-act="select-place" data-place="' + p.id + '" data-scroll="1"><i></i>' + esc(p.name) + '</button>';
        }).join('') + '</div></div>';
    }
    html += '<p class="foot">지도는 성경 시대의 큰 흐름을 이해하기 쉽도록 단순하게 그린 약도입니다. 위치는 실제 지리와 대략 비슷하게 맞추었습니다.</p>';
    html += '</section>';
    return html;
  }

  /* =========================================================
     나 (내 기록 · 설정)
     ========================================================= */
  function viewMe() {
    var fs = applyFont();
    var d8 = planDoneCount('8w'), p8 = planPct('8w');
    var d1 = planDoneCount('1y'), p1 = planPct('1y');
    var memos = listMemos();
    var html = '<section class="view">';
    html += '<div class="page-head"><div class="kicker">MY WALK</div><h2>나의 기록</h2><p>읽은 만큼 쌓이는 말씀의 발자국 — 이 기기에 차곡차곡 저장됩니다.</p></div>';
    html += '<div class="stat-grid">' +
      '<div class="stat"><div class="v">' + p8 + '<small>%</small></div><div class="k">8주 첫걸음 (' + d8 + '/' + D.eight.length + ')</div></div>' +
      '<div class="stat"><div class="v">' + p1 + '<small>%</small></div><div class="k">1년 통독 (' + d1 + '/' + D.year.length + ')</div></div>' +
      '<div class="stat"><div class="v">' + booksReadCount() + '<small>/66권</small></div><div class="k">체크한 책</div></div>' +
      '<div class="stat"><div class="v">' + chapterReadCount() + '<small>/' + totalChapterGuides() + '장</small></div><div class="k">체크한 장 (장별 가이드)</div></div>' +
      '</div>';

    html += '<div class="sec"><div class="sec-head"><h3>글자 크기</h3><span class="en">Text Size</span></div>' +
      '<div class="card"><p>노안이 있으신 어르신도 편하게 읽으실 수 있도록 화면 전체의 글자를 조절합니다. 누르는 즉시 모든 화면에 반영됩니다.</p>' +
      '<div class="font-opts" role="group" aria-label="글자 크기">' +
      '<button class="font-opt' + (fs === 'normal' ? ' on' : '') + '" data-act="set-font" data-fs="normal">보통<small>기본 크기</small></button>' +
      '<button class="font-opt' + (fs === 'large' ? ' on' : '') + '" data-act="set-font" data-fs="large">크게<small>1.25배</small></button>' +
      '<button class="font-opt' + (fs === 'xlarge' ? ' on' : '') + '" data-act="set-font" data-fs="xlarge">아주 크게<small>1.45배</small></button>' +
      '</div></div></div>';

    html += '<div class="sec"><div class="sec-head"><h3>묵상 메모</h3><span class="en">Meditation Notes</span><span class="sub" style="margin-left:auto;font-size:.74rem;color:var(--muted)">' + memos.length + '개</span></div>' +
      '<div class="card memo-form">' +
      '<input type="text" id="memoRef" inputmode="text" autocomplete="off" placeholder="참조 (선택) 예: 시편 23편" value="' + esc(state.memoRef || '') + '" aria-label="말씀 참조">' +
      '<textarea id="memoText" placeholder="오늘 받은 말씀과 마음에 남은 것을 적어 두세요." aria-label="묵상 메모" style="margin-top:.5rem"></textarea>' +
      '<div class="row"><button class="btn gold" data-act="save-memo">메모 저장</button><span class="sub" style="font-size:.72rem;color:var(--muted)">저장한 메모는 이 기기에만 보관됩니다.</span></div>' +
      '</div>';
    if (memos.length) {
      html += '<div class="memo-list">' + memos.map(function (m) {
        return '<div class="memo"><div class="m-head">' + (m.ref ? '<span class="m-ref">' + esc(m.ref) + '</span>' : '') + '<span>' + esc(m.date || '') + '</span>' +
          '<button class="m-del" data-act="del-memo" data-id="' + esc(m.id) + '">삭제</button></div>' +
          '<div class="m-text">' + esc(m.text) + '</div></div>';
      }).join('') + '</div>';
    } else {
      html += '<p class="notice">아직 남긴 묵상 메모가 없습니다. 오늘 읽은 구절 한 줄로 시작해 보세요.</p>';
    }
    html += '</div>';

    html += '<div class="sec"><div class="sec-head"><h3>기록 백업</h3><span class="en">Backup</span></div>' +
      '<div class="card"><p>읽기 체크, 글자 크기, 묵상 메모를 JSON 파일 하나로 내보내고 다시 불러올 수 있습니다. 기기를 바꾸거나 기록을 보관하고 싶을 때 사용하세요.</p>' +
      '<div class="data-row" style="margin-top:.65rem">' +
      '<button class="btn" data-act="export-data">⬇ JSON 내보내기</button>' +
      '<label class="file-label">⬆ JSON 불러오기<input type="file" id="importFile" accept="application/json,.json" aria-label="기록 JSON 불러오기"></label>' +
      '</div><p class="notice">불러오기는 현재 기기의 기록을 파일 내용으로 덮어씁니다.</p></div></div>';

    html += '<p class="foot">하베스터 성경 길잡이 · 개역개정 본문 인용(대한성서공회)<br>모든 기록은 이 기기의 브라우저 저장소에만 보관됩니다.</p>';
    html += '</section>';
    return html;
  }

  /* =========================================================
     화면 렌더·내비게이션
     ========================================================= */
  function render() {
    var app = $('#app');
    var html = '';
    if (state.view === 'home') html = viewHome();
    else if (state.view === 'books') html = viewBooks();
    else if (state.view === 'read') html = viewRead();
    else if (state.view === 'map') html = viewMap();
    else if (state.view === 'me') html = viewMe();
    app.innerHTML = html;
    $$('.nav-btn').forEach(function (b) {
      var on = b.getAttribute('data-view') === state.view;
      b.classList.toggle('on', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    var dc = $('#dateChip');
    if (dc) dc.textContent = todayKST();
  }
  function setView(v) {
    state.view = v;
    window.scrollTo(0, 0);
    render();
  }

  /* ── 진행률 직접 갱신 ──────────────────── */
  function refreshPlanUI(plan) {
    var pct = planPct(plan), done = planDoneCount(plan), total = planTotal(plan);
    var pctEl = $('#planPct'), barEl = $('#planBar'), cntEl = $('#planCount');
    if (pctEl) pctEl.textContent = pct + '%';
    if (barEl) barEl.style.width = pct + '%';
    if (cntEl) cntEl.textContent = done + ' / ' + total + '일 완료';
  }

  /* ── 검색 ──────────────────────────────── */
  var searchOpen = false;
  function openSearch() {
    searchOpen = true;
    var ov = $('#searchOverlay');
    ov.hidden = false;
    var inp = $('#searchInput');
    inp.value = '';
    $('#searchResults').innerHTML = '<p class="sr-empty">책 이름, 장 제목, 지명을 찾아보세요.<br>예: 시편 · 창세기 1장 · 예루살렘 · 로마서</p>';
    setTimeout(function () { try { inp.focus(); } catch (e) { } }, 40);
  }
  function closeSearch() {
    searchOpen = false;
    $('#searchOverlay').hidden = true;
  }
  function doSearch(q) {
    q = String(q || '').trim().toLowerCase();
    var box = $('#searchResults');
    if (!q) { box.innerHTML = '<p class="sr-empty">책 이름, 장 제목, 지명을 찾아보세요.<br>예: 시편 · 창세기 1장 · 예루살렘 · 로마서</p>'; return; }
    var html = '', count = 0;

    var bRes = D.books.filter(function (b) {
      return b.ko.toLowerCase().indexOf(q) >= 0 || b.en.toLowerCase().indexOf(q) >= 0 ||
        b.meaning.toLowerCase().indexOf(q) >= 0 || b.theme.toLowerCase().indexOf(q) >= 0 || b.no === Number(q);
    }).slice(0, 12);
    if (bRes.length) {
      html += '<div class="sr-group">성경 66권</div>' + bRes.map(function (b) {
        return '<button class="sr-item" data-act="open-book" data-code="' + b.code + '"><span class="sr-badge">' + pad2(b.no) + '권</span><span><span class="sr-t">' + esc(b.ko) + ' · ' + esc(b.en) + '</span><span class="sr-d"> · ' + b.ch + '장 · ' + esc(b.genre) + '</span></span></button>';
      }).join('');
      count += bRes.length;
    }

    var cRes = [];
    Object.keys(D.chapters).forEach(function (code) {
      D.chapters[code].forEach(function (c) {
        if (cRes.length >= 12) return;
        var t = String(c[1]).toLowerCase(), sm = String(c[2]).toLowerCase();
        if (t.indexOf(q) >= 0 || sm.indexOf(q) >= 0) cRes.push({ code: code, ch: c[0], title: c[1], sum: c[2] });
      });
    });
    if (cRes.length) {
      html += '<div class="sr-group">장별 가이드</div>' + cRes.map(function (c) {
        var b = BOOK_MAP[c.code];
        return '<button class="sr-item" data-act="open-chapter" data-code="' + c.code + '" data-ch="' + c.ch + '"><span class="sr-badge">' + esc(b.ko) + ' ' + c.ch + '장</span><span><span class="sr-t">' + esc(c.title) + '</span><span class="sr-d"> ' + esc(String(c.sum).slice(0, 46)) + '…</span></span></button>';
      }).join('');
      count += cRes.length;
    }

    var pRes = D.map.places.filter(function (p) {
      return p.name.toLowerCase().indexOf(q) >= 0 || p.modern.toLowerCase().indexOf(q) >= 0 ||
        p.refs.toLowerCase().indexOf(q) >= 0 || p.note.toLowerCase().indexOf(q) >= 0;
    }).slice(0, 12);
    if (pRes.length) {
      html += '<div class="sr-group">성경 지명</div>' + pRes.map(function (p) {
        return '<button class="sr-item" data-act="goto-place" data-place="' + p.id + '"><span class="sr-badge">지명</span><span><span class="sr-t">' + esc(p.name) + '</span><span class="sr-d"> · ' + esc(p.modern) + ' · ' + esc(p.refs) + '</span></span></button>';
      }).join('');
      count += pRes.length;
    }

    if (!count) box.innerHTML = '<p class="sr-empty">“' + esc(q) + '”에 맞는 결과가 없습니다.<br>다른 말로 찾아보세요.</p>';
    else box.innerHTML = html;
  }

  /* ── 백업 ──────────────────────────────── */
  function exportData() {
    var data = {};
    LS.keys().forEach(function (k) { data[k] = LS.get(k); });
    var payload = { app: 'bible-guide', version: 1, exportedAt: new Date().toISOString(), data: data };
    try {
      var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'bible-guide-backup-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { } if (a.parentNode) a.parentNode.removeChild(a); }, 1500);
      toast('기록을 JSON 파일로 내보냈습니다.');
    } catch (e) { toast('내보내기를 실행하지 못했습니다.'); }
  }
  function importFile(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var obj = JSON.parse(String(reader.result));
        var data = (obj && obj.data && typeof obj.data === 'object') ? obj.data : obj;
        var n = 0;
        Object.keys(data).forEach(function (k) {
          if (k.indexOf('bg_') === 0 && typeof data[k] === 'string') { LS.set(k, data[k]); n++; }
        });
        if (!n) { toast('불러올 기록이 없습니다.'); return; }
        applyFont();
        render();
        toast(n + '개 기록을 불러왔습니다.');
      } catch (err) { toast('파일을 읽지 못했습니다. 형식을 확인해 주세요.'); }
    };
    reader.readAsText(file);
  }

  /* ── 클릭 이벤트 ───────────────────────── */
  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el) return;
    var act = el.getAttribute('data-act');

    if (act === 'nav') { closeSearch(); setView(el.getAttribute('data-view')); }
    else if (act === 'open-search') { openSearch(); }
    else if (act === 'close-search') { closeSearch(); }
    else if (act === 'go-plan') {
      state.plan = el.getAttribute('data-plan') || '8w';
      state.view = 'read'; window.scrollTo(0, 0); render();
    }
    else if (act === 'go-books') {
      state.bookFilter = el.getAttribute('data-test') || 'all';
      state.booksView = 'order';
      state.view = 'books'; window.scrollTo(0, 0); render();
    }
    else if (act === 'set-bv') { state.booksView = el.getAttribute('data-bv'); render(); }
    else if (act === 'set-filter') { state.bookFilter = el.getAttribute('data-test'); render(); }
    else if (act === 'set-plan') { state.plan = el.getAttribute('data-plan'); render(); }
    else if (act === 'open-book') { openBook(el.getAttribute('data-code')); }
    else if (act === 'open-ref') {
      var rc = el.getAttribute('data-code'), rs = Number(el.getAttribute('data-s')), re = Number(el.getAttribute('data-e'));
      if (rs === re && D.chapters[rc]) { openBook(rc); openChapter(rc, rs); }
      else openBook(rc);
    }
    else if (act === 'toggle-day') {
      var plan = el.getAttribute('data-plan'), day = el.getAttribute('data-day');
      var key = 'bg_plan_done_' + planPrefix(plan) + day;
      var row = el.closest('.day');
      if (LS.get(key) === '1') {
        LS.del(key);
        if (row) row.classList.remove('done');
        el.setAttribute('aria-checked', 'false');
      } else {
        LS.set(key, '1');
        if (row) row.classList.add('done');
        el.setAttribute('aria-checked', 'true');
      }
      refreshPlanUI(plan);
    }
    else if (act === 'select-route') {
      state.route = el.getAttribute('data-route') || null;
      state.place = null;
      render();
    }
    else if (act === 'select-place') {
      state.place = el.getAttribute('data-place');
      render();
      if (el.getAttribute('data-scroll') === '1') {
        var pc = $('#placeCard');
        if (pc && pc.scrollIntoView) pc.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
    else if (act === 'close-place') { state.place = null; render(); }
    else if (act === 'goto-place') {
      closeSearch();
      state.view = 'map'; state.route = null; state.place = el.getAttribute('data-place');
      window.scrollTo(0, 0); render();
      var pc2 = $('#placeCard');
      if (pc2 && pc2.scrollIntoView) pc2.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    else if (act === 'set-font') {
      LS.set('bg_font_size', el.getAttribute('data-fs'));
      applyFont();
      render();
      toast('글자 크기를 바꾸었습니다.');
    }
    else if (act === 'save-memo') {
      var refEl = $('#memoRef'), txtEl = $('#memoText');
      var txt = txtEl ? txtEl.value.trim() : '';
      if (!txt) { toast('메모 내용을 적어 주세요.'); if (txtEl) txtEl.focus(); return; }
      saveMemo(refEl ? refEl.value.trim() : '', txt);
      state.memoRef = '';
      render();
      toast('묵상 메모를 저장했습니다.');
    }
    else if (act === 'del-memo') {
      deleteMemo(el.getAttribute('data-id'));
      render();
      toast('메모를 삭제했습니다.');
    }
    else if (act === 'export-data') { exportData(); }
    else if (act === 'close-sheet') { closeSheet(); }
    else if (act === 'sheet-book-back') { openBook(el.getAttribute('data-code')); }
    else if (act === 'open-chapter') { openBook(el.getAttribute('data-code')); openChapter(el.getAttribute('data-code'), el.getAttribute('data-ch')); }
    else if (act === 'toggle-book-read') {
      var bc = el.getAttribute('data-code');
      var bk = 'bg_book_read_' + bc;
      if (LS.get(bk) === '1') LS.del(bk); else LS.set(bk, '1');
      renderSheet();
      if (state.view === 'books') render();
    }
    else if (act === 'toggle-ch-read') {
      var tc = el.getAttribute('data-code'), tch = el.getAttribute('data-ch');
      var ck = 'bg_ch_read_' + tc + '_' + tch;
      if (LS.get(ck) === '1') LS.del(ck); else LS.set(ck, '1');
      renderSheet();
    }
    else if (act === 'memo-for-chapter') {
      state.memoRef = el.getAttribute('data-ref') || '';
      closeSheet();
      state.view = 'me';
      window.scrollTo(0, 0);
      render();
      var mt = $('#memoText');
      if (mt) { try { mt.focus(); } catch (er) { } }
      toast('묵상 메모 칸을 준비했습니다.');
    }
  });

  document.addEventListener('input', function (e) {
    if (e.target && e.target.id === 'searchInput') doSearch(e.target.value);
  });
  document.addEventListener('change', function (e) {
    if (e.target && e.target.id === 'importFile') {
      var f = e.target.files && e.target.files[0];
      if (f) importFile(f);
      e.target.value = '';
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && searchOpen) closeSearch();
  });

  /* ── 시작 ──────────────────────────────── */
  applyFont();
  render();
})();
