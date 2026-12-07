/* ============================================================
   성경공부 · 교재 스튜디오 — 원드라이브 서재 (색인·검색·교재 담기)
   ============================================================ */
(function () {
  'use strict';
  var BS = window.BS, S = BS.S;
  var lib = BS.library = {};
  var GROUP_ORDER = ['스캔 북 모음', '설교주석용파일 폴더', '주석전체', '일반서적 낱권들'];
  var GROUP_CLASS = { '스캔 북 모음': 'g0', '설교주석용파일 폴더': 'g1', '주석전체': 'g2', '일반서적 낱권들': 'g3' };
  /* 성경 권 칩 — 66권 전체. ‘본문’은 지금 편집 중인 과의 본문 권만 보여 준다 */
  var BOOK_CHIPS = ['전체', '본문', '구약', '신약'].concat(BS.CANON || []);
  var PAGE = 60;

  function el(id) { return document.getElementById(id); }

  lib.render = function () {
    var box = el('tab-library');
    if (!box) return;
    if (!BS.CAT) { box.innerHTML = '<div class="empty"><b>도서 목록을 불러오는 중입니다…</b>13,000여 권의 색인을 준비하고 있습니다.</div>'; return; }

    var counts = BS.groupCounts();
    var total = (BS.CAT.books || []).length;
    var html = '';
    html += '<div class="statrow">' +
      '<div class="stat is-total"><b>' + BS.num(total) + '</b><span>전체 도서</span></div>' +
      GROUP_ORDER.map(function (g, i) {
        return '<div class="stat" data-g="' + BS.esc(g) + '" role="button" tabindex="0"><b>' + BS.num(counts[g] || 0) + '</b><span>' + BS.esc(g) + '</span></div>';
      }).join('') +
      '</div>';

    html += '<div class="card">' +
      '<div class="searchbar">' +
        '<div class="searchwrap grow"><input type="search" id="lib-q" placeholder="책 제목 · 저자 · 성경 권 · 폴더로 찾기 (예: 이사야 40장)" value="' + BS.esc(S.ui.q) + '" autocomplete="off" enterkeyhint="search"></div>' +
        '<div id="lib-target"></div>' +
      '</div>' +
      '<div class="chips scroll" id="lib-groups">' +
        ['전체'].concat(GROUP_ORDER).map(function (g) {
          var n = g === '전체' ? total : (counts[g] || 0);
          return '<button type="button" class="chipbtn' + (S.ui.group === g ? ' is-on' : '') + '" data-group="' + BS.esc(g) + '">' + BS.esc(g) + ' <span style="opacity:.6">' + BS.num(n) + '</span></button>';
        }).join('') +
      '</div>' +
      '<div class="filters">' +
        '<div><label class="fl" for="lib-sub">폴더 분류</label><select id="lib-sub"></select></div>' +
        '<div><label class="fl" for="lib-sort">정렬</label><select id="lib-sort">' +
          '<option value="path">폴더 순서</option><option value="name">제목 가나다</option><option value="size">용량 큰 순</option>' +
        '</select></div>' +
      '</div>' +
      '<div class="chips scroll" id="lib-books">' +
        BOOK_CHIPS.map(function (b) {
          return '<button type="button" class="chipbtn' + (S.ui.book === b ? ' is-on' : '') + '" data-book="' + BS.esc(b) + '">' + BS.esc(b) + '</button>';
        }).join('') +
      '</div>' +
    '</div>';

    html += '<div class="listmeta"><span id="lib-count"></span><span class="sp"></span><span id="lib-hint" class="muted"></span></div>';
    html += '<ul class="booklist" id="lib-list"></ul>';
    html += '<div class="morebar" id="lib-more"></div>';

    box.innerHTML = html;

    var q = el('lib-q');
    var t;
    q.addEventListener('input', function () {
      clearTimeout(t);
      t = setTimeout(function () { S.ui.q = q.value; S.ui.page = 1; lib.renderList(); }, 140);
    });

    el('lib-groups').addEventListener('click', function (e) {
      var b = e.target.closest('[data-group]');
      if (!b) return;
      S.ui.group = b.getAttribute('data-group');
      S.ui.sub = '';
      S.ui.page = 1;
      lib.render();
    });

    document.querySelectorAll('.stat[data-g]').forEach(function (st) {
      var pick = function () {
        S.ui.group = st.getAttribute('data-g');
        S.ui.sub = '';
        S.ui.page = 1;
        lib.render();
      };
      st.addEventListener('click', pick);
      st.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); pick(); }
      });
    });

    el('lib-books').addEventListener('click', function (e) {
      var b = e.target.closest('[data-book]');
      if (!b) return;
      S.ui.book = b.getAttribute('data-book');
      S.ui.page = 1;
      el('lib-books').querySelectorAll('.chipbtn').forEach(function (x) { x.classList.toggle('is-on', x === b); });
      lib.renderList();
    });

    var sub = el('lib-sub');
    sub.addEventListener('change', function () { S.ui.sub = sub.value; S.ui.page = 1; lib.renderList(); });

    var sort = el('lib-sort');
    sort.value = S.ui.sort || 'path';
    sort.addEventListener('change', function () { S.ui.sort = sort.value; S.ui.page = 1; lib.renderList(); });

    lib.buildSubs();
    lib.renderTarget();
    lib.renderList();
  };

  lib.buildSubs = function () {
    var sel = el('lib-sub');
    if (!sel || !BS.CAT) return;
    var counts = {};
    (BS.CAT.books || []).forEach(function (b) {
      if (S.ui.group !== '전체' && b.g !== S.ui.group) return;
      var key = (S.ui.group === '전체' ? b.g + ' · ' : '') + (b.s || '기타');
      counts[key] = (counts[key] || 0) + 1;
    });
    var keys = Object.keys(counts).sort(function (a, b) {
      return a.localeCompare(b, 'ko', { numeric: true });
    });
    var html = '<option value="">모든 분류 (' + BS.num(keys.length) + ')</option>';
    keys.forEach(function (k) {
      html += '<option value="' + BS.esc(k) + '"' + (S.ui.sub === k ? ' selected' : '') + '>' + BS.esc(k) + ' (' + BS.num(counts[k]) + ')</option>';
    });
    sel.innerHTML = html;
    sel.value = S.ui.sub || '';
    if (sel.value !== S.ui.sub) S.ui.sub = sel.value;
  };

  /* 어느 과에 담을지 — 서재에서 바로 고를 수 있게 */
  lib.renderTarget = function () {
    var box = el('lib-target');
    if (!bot(box)) return;
    var c = BS.activeCourse();
    if (!c) { box.innerHTML = ''; return; }
    var no = S.refTarget || S.activeLesson;
    box.innerHTML = '<label class="fl" for="lib-lesson" style="margin:0 0 2px">담을 과</label>' +
      '<select id="lib-lesson" style="min-width:132px">' +
      c.lessons.map(function (l) {
        return '<option value="' + l.no + '"' + (Number(l.no) === Number(no) ? ' selected' : '') + '>' + l.no + '과' + (l.title ? ' · ' + BS.esc(l.title.slice(0, 12)) : '') + '</option>';
      }).join('') + '</select>';
    var s = el('lib-lesson');
    s.addEventListener('change', function () { S.refTarget = Number(s.value); lib.renderList(); });
  };
  function bot(x) { return !!x; }

  lib.filtered = function () {
    var books = BS.CAT.books || [], idx = BS.IDX || [], out = [];
    var q = (S.ui.q || '').trim().toLowerCase();
    var toks = q ? q.split(/\s+/) : [];
    var group = S.ui.group, sub = S.ui.sub, book = S.ui.book;
    var subKey = null;
    if (sub) {
      subKey = sub;
    }
    var want = [];
    if (book === '본문') {
      var c = BS.activeCourse(), l = BS.activeLessonObj();
      want = BS.lessonBooks(c, l);
    }
    for (var i = 0; i < books.length; i++) {
      var e = books[i];
      if (group !== '전체' && e.g !== group) continue;
      if (subKey) {
        var key = (group === '전체' ? e.g + ' · ' : '') + (e.s || '기타');
        if (key !== subKey) continue;
      }
      if (book === '본문') {
        if (!want.length) continue;
        var eb0 = (BS.BKDET && BS.BKDET[i]) || BS.entryBooks(e);
        var okw = false;
        for (var w = 0; w < want.length; w++) if (eb0.indexOf(want[w]) !== -1) okw = true;
        if (!okw) continue;
      } else if (book === '구약' || book === '신약') {
        var eb1 = (BS.BKDET && BS.BKDET[i]) || BS.entryBooks(e);
        var okT = false;
        for (var v = 0; v < eb1.length; v++) {
          if ((book === '구약') === BS.isOldTestament(eb1[v])) okT = true;
        }
        if (!okT) continue;
      } else if (book !== '전체') {
        var eb2 = (BS.BKDET && BS.BKDET[i]) || BS.entryBooks(e);
        if (eb2.indexOf(book) === -1) continue;
      }
      if (toks.length) {
        var hay = idx[i], ok = true;
        for (var t = 0; t < toks.length; t++) { if (hay.indexOf(toks[t]) === -1) { ok = false; break; } }
        if (!ok) continue;
      }
      out.push(i);
    }
    var sort = S.ui.sort || 'path';
    if (sort === 'name') {
      out.sort(function (a, b) { return books[a].t.localeCompare(books[b].t, 'ko', { numeric: true }); });
    } else if (sort === 'size') {
      out.sort(function (a, b) { return (books[b].z || 0) - (books[a].z || 0); });
    }
    return out;
  };

  lib.renderList = function () {
    var list = el('lib-list');
    if (!list || !BS.CAT) return;
    var hits = lib.filtered();
    var pages = Math.max(1, Math.ceil(hits.length / PAGE));
    if (S.ui.page > pages) S.ui.page = pages;
    var show = hits.slice(0, S.ui.page * PAGE);

    var cnt = el('lib-count');
    if (cnt) cnt.innerHTML = '<b>' + BS.num(hits.length) + '</b>권' + (hits.length ? ' · ' + ((S.ui.page - 1) * PAGE + 1) + '–' + BS.num(show.length) + ' 표시' : '');

    var hint = el('lib-hint');
    var c = BS.activeCourse();
    if (hint) {
      hint.textContent = c ? '＋ 를 누르면 ' + (S.refTarget || S.activeLesson) + '과 참고도서로 담깁니다' : '';
    }

    if (!hits.length) {
      list.innerHTML = '';
      var more = el('lib-more');
      if (more) more.innerHTML = '<div class="empty" style="width:100%"><b>찾은 책이 없습니다</b>검색어를 줄이거나 폴더·성경 필터를 “전체”로 바꿔 보세요.</div>';
      return;
    }

    var frag = [];
    for (var i = 0; i < show.length; i++) {
      var e = BS.CAT.books[show[i]];
      var badges = '<span class="tag ' + (GROUP_CLASS[e.g] || '') + '">' + BS.esc(shortGroup(e.g)) + '</span>';
      if (e.s && e.s !== '기타') badges += '<span class="tag">' + BS.esc(e.s.length > 26 ? e.s.slice(0, 26) + '…' : e.s) + '</span>';
      var pb = BS.primaryBook(e);
      if (pb) badges += '<span class="tag b">' + BS.esc(pb) + '</span>';
      if (e.a) badges += '<span class="tag">' + BS.esc(e.a.length > 14 ? e.a.slice(0, 14) + '…' : e.a) + '</span>';
      if (e.x && e.x !== 'pdf') badges += '<span class="tag">' + BS.esc(e.x.toUpperCase()) + '</span>';
      if (e.z) badges += '<span class="tag sz">' + BS.fmtSize(e.z) + '</span>';

      frag.push('<li class="bk">' +
        '<div class="bk-main"><span class="bk-t">' + BS.esc(e.t) + '</span><div class="bk-meta">' + badges + '</div></div>' +
        '<div class="bk-act">' +
          '<a class="btn xs" href="' + BS.esc(BS.bookUrl(e)) + '" target="_blank" rel="noopener noreferrer">원드라이브 ↗</a>' +
          '<button type="button" class="btn xs btn-primary" data-add="' + show[i] + '">＋ 교재</button>' +
        '</div></li>');
    }
    list.innerHTML = frag.join('');

    var moreBox = el('lib-more');
    if (moreBox) {
      if (show.length < hits.length) {
        moreBox.innerHTML = '<button type="button" class="btn" id="lib-morebtn">더 보기 (' + BS.num(hits.length - show.length) + '권 남음)</button>';
        el('lib-morebtn').addEventListener('click', function () { S.ui.page++; lib.renderList(); });
      } else {
        moreBox.innerHTML = '<span class="hint">' + BS.num(hits.length) + '권 끝까지 보았습니다.</span>';
      }
    }
  };

  function shortGroup(g) {
    return g === '설교주석용파일 폴더' ? '설교주석' : g;
  }

  lib.renderError = function () {
    var box = el('tab-library');
    if (box) box.innerHTML = '<div class="empty"><b>도서 목록을 불러오지 못했습니다</b>인터넷 연결을 확인한 뒤 새로고침해 주세요. (books-catalog.json)</div>';
  };

  /* 목록 클릭 (＋ 교재) */
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-add]');
    if (!b) return;
    var i = Number(b.getAttribute('data-add'));
    var book = BS.CAT && BS.CAT.books[i];
    if (!book) return;
    BS.addRef(book);
  });
})();
