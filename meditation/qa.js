/* =========================================================
   하베스터 말씀 묵상 · qa.js
   성경 궁금증 Q&A — 내 PDF 서재(13,764권) + 지난 설교(404편) 근거
   + (선택) 무료 Gemini API 키로 출처 달린 종합 답변. 서버·유료 API 없음.
   ========================================================= */
(function () {
  'use strict';
  var HM = window.HM;
  if (!HM) return;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = HM.esc;
  var LS_AI = 'hm_med_gemini';

  var catalog = null;      // {books:[...]}  4.1MB
  var arch = null;         // {items:[...]}   60KB
  var indexPromise = null;
  var yearCache = {};
  var last = { q: '', ref: null, books: [], sermons: [], ai: '', aiErr: '', aiAt: 0, busy: false };
  var BOOKS = [];

  var STOP = ('무엇 어떻게 왜 어떤 그 이 저 것 수 있 없 하는 하면 하나 대한 관해 관련 대해 성경 말씀 구절 장 절 편 질문 알려 줘 주세요 무슨 어디 때 위해 그리고 또 더 좀 제 내 나 너 우리 인가 입니까 까요 나요 에서 으로 에게 은 는 가 을 를 의 와 과 도 만 해 한다 한 된 되는 있는 있다 대답 설명 이해 도움 좋을 좋은 찾아 찾아줘 볼 보면 싶어 궁금 그것 이것 저것 또한 통해 대한지').split(/\s+/);
  var STOP_MAP = {}; STOP.forEach(function (w) { STOP_MAP[w] = 1; });

  var SYN = {
    '부활': ['부활', '생명', '무덤', '빈 무덤'],
    '은혜': ['은혜', '용서', '자비'],
    '믿음': ['믿음', '신앙', '신뢰'],
    '고난': ['고난', '환난', '시험', '고통', '핍박'],
    '죄': ['죄', '회개', '용서', '속죄'],
    '기도': ['기도', '간구', '중보'],
    '성령': ['성령', '성신', '보혜사'],
    '구원': ['구원', '속죄', '칭의', '복음'],
    '사랑': ['사랑', '계명', '사랑하심'],
    '소망': ['소망', '기다림', '약속'],
    '지혜': ['지혜', '잠언', '분별'],
    '심판': ['심판', '재림', '진노'],
    '종말': ['종말', '재림', '계시록', '묵시'],
    '언약': ['언약', '계약', '약속'],
    '율법': ['율법', '계명', '모세'],
    '복음': ['복음', '전도', '선교'],
    '성찬': ['성찬', '만찬', '떡과 잔'],
    '교회': ['교회', '공동체', '성도'],
    '가정': ['가정', '부부', '자녀', '부모'],
    '전도': ['전도', '선교', '증인']
  };

  /* ── 유틸 ─────────────────────────────────────────────── */
  function toast(m) { HM.toast(m); }
  function normTitle(t) { return String(t || '').toLowerCase().replace(/\s+/g, '').replace(/\.(pdf|epub|mobi|djvu)$/i, ''); }
  function fmtDate(d) {
    if (!d) return '';
    var p = String(d).split('-');
    if (p.length < 3) return d;
    return p[0] + '. ' + (+p[1]) + '. ' + (+p[2]) + '.';
  }
  function setStatus(html) { $('#qaStatus').innerHTML = html; }

  function currentRef() {
    if (!HM.bible) return null;
    var b = +$('#qBook').value, c = +$('#qChapter').value, v = +$('#qVerse').value;
    if (isNaN(b) || isNaN(c)) return null;
    return { b: b, c: c, v: v || 0 };
  }

  function refText(ref) {
    return ref ? HM.refLabel(ref.b, ref.c, ref.v || null) : '';
  }

  /* ── 기준 본문 고르기 ─────────────────────────────────── */
  function fillRefBooks() {
    var sel = $('#qBook');
    var html = '<optgroup label="구약">';
    HM.bible.books.forEach(function (bk, i) { if (bk.t === 'ot') html += '<option value="' + i + '">' + esc(bk.n) + '</option>'; });
    html += '</optgroup><optgroup label="신약">';
    HM.bible.books.forEach(function (bk, i) { if (bk.t === 'nt') html += '<option value="' + i + '">' + esc(bk.n) + '</option>'; });
    html += '</optgroup>';
    sel.innerHTML = html;
    BOOKS = HM.bible.books.map(function (b) { return b.n; }).sort(function (a, b) { return b.length - a.length; });
    syncRefFromCurrent();
  }

  function fillRefChapters(b, c) {
    var html = '';
    for (var i = 1; i <= HM.chapterCount(b); i++) html += '<option value="' + i + '">' + i + (b === 18 ? '편' : '장') + '</option>';
    $('#qChapter').innerHTML = html;
    $('#qChapter').value = String(c || 1);
    fillRefVerses(b, +$('#qChapter').value, 0);
  }

  function fillRefVerses(b, c, v) {
    var html = '<option value="0">장 전체</option>';
    for (var i = 1; i <= HM.verseCount(b, c); i++) html += '<option value="' + i + '">' + i + '절</option>';
    $('#qVerse').innerHTML = html;
    $('#qVerse').value = String(v || 0);
  }

  function syncRefFromCurrent() {
    if (!HM.bible) return;
    var s = HM.state.sel;
    $('#qBook').value = String(s.b);
    fillRefChapters(s.b, s.c);
    $('#qVerse').value = String(s.v || 0);
  }

  $('#qBook').addEventListener('change', function () {
    fillRefChapters(+this.value, 1);
    prefetchIdle();
  });
  $('#qChapter').addEventListener('change', function () {
    fillRefVerses(+$('#qBook').value, +this.value, 0);
  });
  $('#qUseCurrent').addEventListener('click', function () {
    syncRefFromCurrent();
    toast('지금 필사 중인 본문으로 맞췄어요.');
    $('#qQuestion').focus();
  });

  /* ── 자료 불러오기 ────────────────────────────────────── */
  function ensureIndex() {
    if (catalog && arch) return Promise.resolve();
    if (indexPromise) return indexPromise;
    setStatus('<span class="spinner"></span>내 원드라이브 서재 색인(13,764권)과 설교 아카이브(404편)를 불러오는 중…');
    var opts = { cache: 'force-cache' };
    indexPromise = Promise.all([
      fetch('../bible-study/books-catalog.json', opts).then(function (r) { if (!r.ok) throw new Error('catalog ' + r.status); return r.json(); }),
      fetch('../archive/index.json', opts).then(function (r) { if (!r.ok) throw new Error('archive ' + r.status); return r.json(); })
    ]).then(function (res) {
      catalog = res[0]; arch = res[1];
      var n = (catalog.books || []).length, m = (arch.items || []).length;
      setStatus('서재 <b>' + n.toLocaleString() + '권</b> · 설교 <b>' + m + '편</b> 색인을 불러왔습니다. 질문을 적고 <b>서재에서 찾기</b>를 누르세요.');
      return true;
    }).catch(function (e) {
      catalog = catalog || { books: [] };
      arch = arch || { items: [] };
      setStatus('서재 색인을 불러오지 못했어요. 네트워크를 확인해 주세요. (' + esc(e.message) + ')');
      return false;
    }).then(function (ok) { indexPromise = null; return ok; });
    return indexPromise;
  }

  /* ── 낱말 뽑기 ────────────────────────────────────────── */
  function tokenize(q) {
    var raw = String(q || '').toLowerCase();
    var s = raw.replace(/[^\uac00-\ud7a3a-z0-9\s]/g, ' ');
    var seen = {};
    s.split(/\s+/).forEach(function (t) {
      if (t.length < 2 || STOP_MAP[t]) return;
      seen[t] = 1;
      if (t.length >= 4 && !STOP_MAP[t.slice(0, 2)]) seen[t.slice(0, 2)] = 1;
    });
    Object.keys(SYN).forEach(function (k) {
      if (raw.indexOf(k) >= 0) SYN[k].forEach(function (x) { if (x.length > 1) seen[x] = 1; });
    });
    return Object.keys(seen);
  }

  var DEVOTIONAL = /묵상과설교|생명의삶|그말씀|매일성경|만나|큐티|QT|통독|365일|매일묵상/i;
  function chapterHit(title, name, c) {
    if (!name || !c) return 0;
    var compact = String(title).replace(/\s+/g, '');
    if (compact.indexOf(name + c) >= 0) return 8;
    try {
      var re = new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*[^)]{0,6}?' + c + '\\s*(편|장)');
      if (re.test(title)) return 8;
      if (name === '시편' && new RegExp('(^|[^0-9])' + c + '\\s*편').test(title)) return 6;
    } catch (e) { }
    return 0;
  }

  /* ── 서재 책 고르기 ───────────────────────────────────── */
  function rankBooks(q, ref) {
    var books = (catalog && catalog.books) || [];
    if (!books.length) return [];
    var name = ref && HM.bible ? HM.bookName(ref.b) : '';
    var tokens = tokenize(q);
    var scored = [];
    for (var i = 0; i < books.length; i++) {
      var bk = books[i], t = (bk.t || '').toLowerCase(), s = 0;
      if (name) {
        if (bk.b === name) s += 9;
        if (t.indexOf(name.toLowerCase()) >= 0) s += 6;
        if (ref) s += chapterHit(bk.t || '', name, ref.c);
      }
      for (var j = 0; j < tokens.length; j++) {
        var tk = tokens[j];
        if (t.indexOf(tk) >= 0) s += (tk.length >= 3 ? 2.4 : 1.4);
        if (bk.a && String(bk.a).toLowerCase().indexOf(tk) >= 0) s += 1.8;
        if (bk.s && String(bk.s).indexOf(tk) >= 0) s += 0.8;
      }
      if (bk.x && bk.x !== 'pdf') s -= 5;
      if (DEVOTIONAL.test(bk.t || '') && !(ref && chapterHit(bk.t || '', name, ref.c))) s -= 5;
      if (bk.g === '주석전체' || bk.g === '설교주석용파일 폴더') s += 1.2;
      if (s > 2) scored.push({ bk: bk, s: s });
    }
    scored.sort(function (a, b) { return b.s - a.s || (a.bk.z || 0) - (b.bk.z || 0); });

    var out = [], used = {};
    for (var k = 0; k < scored.length && out.length < 10; k++) {
      var key = normTitle(scored[k].bk.t);
      if (used[key]) continue;
      used[key] = 1;
      out.push(scored[k]);
    }
    if (!out.length && name) {
      // 질문 낱말이 없어도 기준 본문으로 그 책의 주석을 보여 준다
      var tagged = books.filter(function (b) { return b.b === name; })
        .sort(function (a, b) { return (a.x === 'pdf' ? -1 : 0) - (b.x === 'pdf' ? -1 : 0) || (b.z || 0) - (a.z || 0); });
      var seen2 = {};
      for (var m = 0; m < tagged.length && out.length < 10; m++) {
        var k2 = normTitle(tagged[m].t);
        if (seen2[k2]) continue;
        seen2[k2] = 1;
        out.push({ bk: tagged[m], s: 3 });
      }
    }
    return out;
  }

  /* ── 설교 고르기 ──────────────────────────────────────── */
  function parseScripture(s) {
    s = String(s || '').replace(/\s+/g, ' ').trim();
    if (!s) return null;
    var best = null;
    for (var i = 0; i < BOOKS.length; i++) {
      if (s.indexOf(BOOKS[i]) === 0) { best = BOOKS[i]; break; }
    }
    if (!best) return null;
    var rest = s.slice(best.length);
    var cm = /(\d+)\s*(?:장|편)/.exec(rest);
    if (!cm) return null;
    var after = rest.slice(cm.index + cm[0].length);
    var vm = /(\d+)(?:\s*[-–~]\s*(\d+))?\s*절/.exec(after);
    var v1 = vm ? +vm[1] : 0, v2 = vm ? (vm[2] ? +vm[2] : v1) : 0;
    return { book: best, c: +cm[1], v1: v1, v2: v2 };
  }

  function rankSermons(q, ref) {
    var items = (arch && arch.items) || [];
    if (!items.length) return [];
    var tokens = tokenize(q);
    var refName = ref && HM.bible ? HM.bookName(ref.b) : '';
    var scored = [];
    for (var i = 0; i < items.length; i++) {
      var it = items[i], ps = parseScripture(it.scripture), s = 0;
      if (ps) {
        if (refName && ps.book === refName) s += 10;
        else if (refName && ((refName === '시편' && ps.book === '시편'))) s += 6;
        if (ref && ps.book === refName && ps.c === ref.c) s += 9;
        if (ref && ref.v && ps.book === refName && ps.c === ref.c && ps.v1 && ref.v >= ps.v1 && ref.v <= ps.v2) s += 5;
        for (var j = 0; j < tokens.length; j++) {
          if (ps.book.indexOf(tokens[j]) >= 0 || tokens[j].indexOf(ps.book) >= 0) s += 2;
        }
      }
      var title = (it.title || '').toLowerCase();
      if (title) {
        for (var k = 0; k < tokens.length; k++) if (title.indexOf(tokens[k]) >= 0) s += 2.2;
      }
      if (s > 0) {
        if (it.year === 2026) s += 0.6;
        scored.push({ it: it, ps: ps, s: s });
      }
    }
    scored.sort(function (a, b) { return b.s - a.s || String(b.it.date).localeCompare(String(a.it.date)); });
    var out = [], seen = {};
    for (var n = 0; n < scored.length && out.length < 5; n++) {
      var sig = (scored[n].it.title || '') + '|' + scored[n].it.scripture;
      if (seen[sig]) continue;
      seen[sig] = 1;
      out.push(scored[n]);
    }
    return out;
  }

  function yearFile(y) {
    var f = (y && +y > 0) ? (y + '.json') : 'unknown.json';
    if (!yearCache[f]) {
      yearCache[f] = fetch('../archive/' + f, { cache: 'force-cache' })
        .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
    }
    return yearCache[f];
  }

  function excerpt(body, tokens, ps, ref) {
    if (!body) return '';
    var low = body.toLowerCase(), at = -1;
    for (var i = 0; i < tokens.length && at < 0; i++) at = low.indexOf(tokens[i]);
    if (at < 0 && ps) {
      var probe = (ps.v1 ? ps.v1 + '. ' : '');
      if (probe) at = body.indexOf(probe);
    }
    if (at < 0) at = Math.min(0, body.length - 1);
    var start = Math.max(0, at - 130), end = Math.min(body.length, at + 320);
    var t = body.slice(start, end).replace(/\s+/g, ' ').trim();
    return (start > 0 ? '… ' : '') + t + (end < body.length ? ' …' : '');
  }

  function highlight(text, tokens) {
    var out = esc(text);
    tokens.slice(0, 8).forEach(function (t) {
      if (t.length < 2) return;
      try {
        var re = new RegExp(esc(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
        out = out.replace(re, function (m) { return '<mark>' + m + '</mark>'; });
      } catch (e) { }
    });
    return out;
  }

  /* ── 화면 그리기 ──────────────────────────────────────── */
  function resultsHtml() {
    var ref = last.ref, q = last.q;
    var html = '';

    if (ref && HM.bible) {
      var verses = [];
      if (ref.v) verses.push(ref.v);
      else for (var i = 1; i <= Math.min(6, HM.verseCount(ref.b, ref.c)); i++) verses.push(i);
      var vh = '';
      verses.forEach(function (v) { vh += '<div class="mv"><b>' + v + '</b><p>' + esc(HM.verseText(ref.b, ref.c, v)) + '</p></div>'; });
      html += '<div class="rescard"><h3>📖 기준 본문 <span class="sub">' + esc(refText(ref)) + '</span></h3>' +
        '<div class="verse-preview">' + vh + '</div></div>';
    }

    if (q || last.books.length || last.sermons.length) {
      html += '<div class="rescard ai" id="aiCard"><h3>🤖 AI 종합 답변 <span class="sub">서재 출처 달린 답변 · 무료 Gemini</span></h3>' + aiInner() + '</div>';
    }

    if (last.books.length) {
      html += '<div class="rescard"><h3>📚 내 서재 주석·서적 <span class="sub">' + last.books.length + '권 · 원드라이브 PDF</span></h3>' +
        '<p class="lead">질문과 기준 본문에 가장 가까운 책입니다. 책을 눌러 원드라이브에서 바로 여세요.</p><div class="src-list">';
      last.books.forEach(function (x, i) {
        var bk = x.bk;
        var fmt = bk.x && bk.x !== 'pdf' ? '<span class="chip">' + esc(bk.x.toUpperCase()) + '</span>' : '<span class="chip">PDF</span>';
        html += '<div class="src">' +
          '<div class="src-top"><span class="src-title">' + esc(bk.t) + '</span><span class="src-rank">' + (i + 1) + '</span></div>' +
          '<div class="src-meta">' + fmt +
          (bk.g ? '<span class="chip">' + esc(bk.g) + '</span>' : '') +
          (bk.b ? '<span class="chip">' + esc(bk.b) + '</span>' : '') +
          (bk.z ? '<span>' + (bk.z / 1048576).toFixed(1) + 'MB</span>' : '') +
          '</div>' +
          '<div class="src-path">' + esc(bk.p || bk.s || '') + '</div>' +
          '<div class="src-acts"><a href="' + esc(bk.u || '#') + '" target="_blank" rel="noopener">원드라이브에서 열기</a>' +
          '<button type="button" data-copy="' + esc(bk.p || bk.t) + '">경로 복사</button></div>' +
          '</div>';
      });
      html += '</div></div>';
    } else if (q) {
      html += '<div class="rescard"><h3>📚 내 서재 주석·서적</h3><p class="qanote">질문에 맞는 서재 책을 찾지 못했어요. 질문을 조금 더 구체적으로(책 이름·주제어) 적어 보세요.</p></div>';
    }

    if (last.sermons.length) {
      html += '<div class="rescard"><h3>🎙️ 지난 설교 아카이브 <span class="sub">' + last.sermons.length + '편</span></h3>' +
        '<p class="lead">같은 본문·주제로 설교한 원고입니다. 지난 설교의 해석을 이어 쓸 수 있습니다.</p><div class="src-list">';
      last.sermons.forEach(function (x, i) {
        var it = x.it;
        html += '<div class="src" data-sermon="' + esc(it.id) + '">' +
          '<div class="src-top"><span class="src-title">' + esc(it.title || '(제목 없음)') + '</span><span class="src-rank">' + (i + 1) + '</span></div>' +
          '<div class="src-meta"><span class="chip">' + esc(it.service || '설교') + '</span><span>' + fmtDate(it.date) + '</span><span class="chip">' + esc(it.scripture) + '</span></div>' +
          '<blockquote class="excerpt">' + highlight(x.ex || '', tokenize(q)) + '</blockquote>' +
          '<div class="src-acts"><button type="button" data-sermon-open="' + esc(it.id) + '" data-year="' + esc(it.year) + '">원고 보기</button>' +
          '<button type="button" data-sermon-ref="' + esc(it.scripture) + '">이 본문으로 기준 바꾸기</button></div>' +
          '</div>';
      });
      html += '</div></div>';
    } else if (q) {
      html += '<div class="rescard"><h3>🎙️ 지난 설교 아카이브</h3><p class="qanote">관련 설교 원고를 찾지 못했어요. 기준 본문을 정하면 같은 본문 설교를 더 잘 찾습니다.</p></div>';
    }

    if (q) {
      html += '<div class="rescard"><h3>다음에 할 일</h3><div class="src-acts">' +
        '<button type="button" id="qaSaveMemo">📝 성경 묵상 메모로 저장</button>' +
        '<button type="button" id="qaCopy2">📋 질문 + 서재 근거 복사 (피클에게 묻기)</button>' +
        '<button type="button" id="qaAgain">🔎 다시 찾기</button></div>' +
        '<p class="tiny" style="margin-top:8px">복사한 내용을 피클 채팅에 붙여넣으면, 이 서재 근거를 바탕으로 더 깊이 물을 수 있습니다.</p></div>';
    }
    return html;
  }

  function groupLink(g) {
    var gs = (catalog && catalog.groups) || [];
    for (var i = 0; i < gs.length; i++) {
      if (gs[i].g === g) return '<a href="' + esc(gs[i].u) + '" target="_blank" rel="noopener">' + esc(g) + ' 폴더</a>';
    }
    return '';
  }

  function aiInner() {
    if (last.busy) return '<p class="aibody"><span class="spinner"></span>서재 근거로 답변을 쓰는 중입니다…</p>';
    if (last.ai) return '<div class="aibody">' + mdLite(last.ai) + '</div>' +
      '<div class="src-acts" style="margin-top:10px"><button type="button" id="aiAgain">답변 다시 만들기</button>' +
      '<span class="tiny">Gemini · 내 키로 호출 · 이 브라우저에만 저장</span></div>';
    if (last.aiErr) return '<p class="aibody">' + esc(last.aiErr) + '</p><div class="src-acts"><button type="button" id="aiAgain">다시 시도</button></div>';
    if (!hasKey()) {
      return '<p class="aibody">무료 Gemini API 키를 넣으면, 위 서재 목록과 지난 설교 요지를 근거로 <b>출처가 달린 종합 답변</b>을 만들어 드립니다.</p>' +
        '<div class="src-acts"><button type="button" id="aiOpenKey">키 넣기</button><span class="tiny">0원 · aistudio.google.com/apikey</span></div>';
    }
    return '<p class="aibody">아래 <b>서재에서 찾기</b>를 누르면 서재 근거로 답변을 만듭니다.</p>';
  }

  function mdLite(t) {
    var out = esc(t);
    out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    out = out.replace(/(^|\n)([①-⑩]|\d\.)\s/g, '$1$2 ');
    return out;
  }

  function render() {
    $('#qaResults').innerHTML = resultsHtml();
    var ai = $('#aiCard');
    if (ai && last.aiErr && !last.ai) ai.classList.add('warn');
  }

  /* ── 검색 ─────────────────────────────────────────────── */
  function ask(forceAi) {
    var q = $('#qQuestion').value.trim();
    var ref = currentRef();
    if (!q && !ref) { toast('질문을 적거나 기준 본문을 골라 주세요.'); $('#qQuestion').focus(); return; }
    if (!q) q = '';
    last.q = q; last.ref = ref; last.ai = ''; last.aiErr = '';
    setStatus('<span class="spinner"></span>서재에서 찾는 중…');
    ensureIndex().then(function () {
      last.books = rankBooks(q, ref);
      last.sermons = rankSermons(q, ref);
      render();
      // 설교 본문 일부를 불러와 발췌를 채운다
      var jobs = last.sermons.map(function (x) {
        return yearFile(x.it.year).then(function (d) {
          if (!d || !d.bodies) return;
          x.ex = excerpt(d.bodies[x.it.id] || '', tokenize(q), x.ps, ref);
        });
      });
      return Promise.all(jobs).then(function () {
        render();
        if (hasKey() && (q || ref)) { askAI(); }
        else if (!q) { /* 본문만 검색 */ }
        setStatus('서재 <b>' + (last.books.length) + '권</b> · 설교 <b>' + (last.sermons.length) + '편</b>을 찾았습니다.' +
          (hasKey() ? '' : ' AI 답변은 무료 Gemini 키를 넣으면 됩니다.'));
      });
    });
  }

  $('#qaAsk').addEventListener('click', function () { ask(); });
  $('#qaCopy').addEventListener('click', copyEvidence);
  $('#qQuestion').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(); }
  });

  /* ── AI 답변 ──────────────────────────────────────────── */
  function hasKey() { try { return !!localStorage.getItem(LS_AI); } catch (e) { return false; } }
  function getKey() { try { return localStorage.getItem(LS_AI) || ''; } catch (e) { return ''; } }

  function contextText() {
    var lines = [];
    if (last.ref && HM.bible) {
      var r = last.ref;
      lines.push('기준 본문: ' + HM.refLabel(r.b, r.c, r.v || null));
      var vs = [];
      if (r.v) {
        for (var v = Math.max(1, r.v - 2); v <= Math.min(HM.verseCount(r.b, r.c), r.v + 2); v++) vs.push(v);
      } else {
        for (var w = 1; w <= Math.min(15, HM.verseCount(r.b, r.c)); w++) vs.push(w);
      }
      vs.forEach(function (v) { lines.push(v + '절: ' + HM.verseText(r.b, r.c, v)); });
      lines.push('');
    }
    if (last.books.length) {
      lines.push('[내 서재 근거 — 원드라이브 PDF]');
      last.books.forEach(function (x, i) {
        var bk = x.bk;
        lines.push('서재 ' + (i + 1) + '. ' + bk.t + (bk.a ? ' / ' + bk.a : '') + ' / 분류: ' + (bk.g || '') + (bk.b ? ' / 본문: ' + bk.b : '') + ' / 경로: ' + (bk.p || bk.s || ''));
      });
      lines.push('');
    }
    if (last.sermons.length) {
      lines.push('[지난 설교 아카이브 — 목사님 본인 설교]');
      last.sermons.forEach(function (x, i) {
        var it = x.it;
        lines.push('설교 ' + (i + 1) + '. ' + it.date + ' ' + (it.service || '') + ' / ' + it.scripture + (it.title ? ' / ' + it.title : ''));
        if (x.ex) lines.push('   발췌: ' + x.ex.slice(0, 420));
      });
      lines.push('');
    }
    return lines.join('\n');
  }

  function prompt(q) {
    return [
      '너는 세리토스장로교회 유료석 목사의 말씀 연구를 돕는 신학 조수다. 아래 자료는 목사님이 직접 모은 원드라이브 서재와 지난 설교다.',
      '',
      '질문: ' + (q || '이 본문을 이해하고 설교하려면 어떤 자료를 먼저 보아야 할까요?'),
      '',
      contextText(),
      '',
      '답변 지침:',
      '1) 위 서재 책과 지난 설교를 먼저 활용하고, 근거를 말할 때는 [서재 3], [설교 2]처럼 표시한다.',
      '2) 서재에 없는 내용은 "서재에서는 확인되지 않음"이라고 밝히고, 일반 신학 배경은 그렇다고 구분해 덧붙인다.',
      '3) 책 제목·쪽수·인용문을 지어내지 않는다. 확실하지 않으면 "확인 필요"라고 쓴다.',
      '4) 3~5단락, 900자 안팎. 핵심 정리 → 본문 풀이 → 목회적 적용(설교·성경공부에 바로 쓸 수 있게) 순서.',
      '5) 한국어로, 담백하고 목회적인 문체로 쓴다. 인사말과 자기소개는 넣지 않는다.'
    ].join('\n');
  }

  /* ── Gemini 모델 자동 탐색 (ListModels) ───────────────── */
  // Gemini는 모델을 자주 은퇴시킨다. 고정 이름만 쓰면 어느 날 전부 404가 난다.
  // 그래서 이 키로 실제 쓸 수 있는 모델 목록을 먼저 받아(ListModels) 그중에서 고른다.
  // 목록을 받지 못할 때만 아래 최신 후보로 넘어간다.
  var AI_BASE = 'https://generativelanguage.googleapis.com/v1beta';
  var FALLBACK_MODELS = ['gemini-flash-latest', 'gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-3-flash-preview', 'gemini-2.0-flash'];
  var NOT_TEXT_RE = /(-image|-tts|-audio|-live|embedding|imagen|veo|aqa|robotic|computer-use)/i;
  var KEY_ERR = 'API 키가 올바르지 않거나 사용할 수 없어요. aistudio.google.com/apikey 에서 키를 다시 확인해 주세요.';
  var modelCache = { key: '', list: [] };

  // 쓸 만한 텍스트 생성 모델인지 보고, 우선순위를 매긴다.
  // 0: 안정판 flash(최신 버전 먼저) → 1: preview/exp flash → 2: 안정판 pro 등 → 3: preview/exp 그 외
  function modelRank(id) {
    var n = String(id).toLowerCase();
    if (n.indexOf('gemini-') !== 0) return null;      // gemini 계열만
    if (NOT_TEXT_RE.test(n)) return null;             // 이미지·음성·TTS·임베딩·비디오·로보틱스 전용 제외
    var flash = n.indexOf('flash') >= 0;
    var unstable = /(preview|experimental|-exp|rc\d)/.test(n);
    var lite = n.indexOf('lite') >= 0 ? 1 : 0;
    var alias = /-latest$/.test(n);                   // gemini-flash-latest 같은 '최신' 별칭
    var vm = /gemini-(\d+(?:\.\d+)?)/.exec(n);
    var ver = alias ? 99 : (vm ? parseFloat(vm[1]) : 0);
    var group = flash ? (unstable ? 1 : 0) : (unstable ? 3 : 2);
    return { group: group, lite: lite, ver: ver, id: n };
  }

  function sortModels(ids) {
    var rows = [];
    ids.forEach(function (id) { var r = modelRank(id); if (r) rows.push(r); });
    rows.sort(function (a, b) {
      return a.group - b.group || a.lite - b.lite || b.ver - a.ver || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
    });
    return rows.map(function (r) { return r.id; });
  }

  // 이 키로 generateContent가 되는 모델 이름 목록(models/ 접두어 뺀 형태)을 받아온다.
  function listModels(key) {
    if (modelCache.key === key && modelCache.list.length) return Promise.resolve(modelCache.list);
    var base = AI_BASE + '/models?pageSize=1000&key=' + encodeURIComponent(key);
    var out = [];
    function page(tok, n) {
      var url = base + (tok ? '&pageToken=' + encodeURIComponent(tok) : '');
      return fetch(url, { method: 'GET', cache: 'no-store' }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok) {
            var msg = (j && j.error && j.error.message) || ('HTTP ' + r.status);
            if (r.status === 400 || r.status === 403) throw { fatal: KEY_ERR + ' (' + msg + ')' };
            throw { soft: msg };
          }
          ((j && j.models) || []).forEach(function (m) {
            var name = String(m.name || '');
            if (name.indexOf('models/') !== 0) return;
            var meth = m.supportedGenerationMethods || [];
            if (meth.indexOf('generateContent') < 0) return;
            out.push(name.slice(7));
          });
          var next = j && j.nextPageToken;
          if (next && n < 3) return page(next, n + 1);
          var sorted = sortModels(out);
          if (sorted.length) modelCache = { key: key, list: sorted };
          return sorted;
        });
      });
    }
    return page('', 0);
  }

  // 일시 오류로 보고 다음 후보 모델을 시도할 HTTP 상태와 메시지.
  // 404(모델 은퇴·없음), 429(무료 한도), 500/502/503/504(서버 오류·high demand)는
  // 그 모델만 잠깐 막힌 것일 수 있으므로 바로 포기하지 않는다.
  var RETRY_CODES = { 404: 1, 408: 1, 429: 1, 500: 1, 502: 1, 503: 1, 504: 1 };
  var DEMAND_RE = /high demand|overloaded|over capacity|spikes in demand/i;

  function askAI() {
    var key = getKey();
    if (!key) { render(); return; }
    last.busy = true; last.aiErr = ''; last.ai = '';
    render();
    var q = last.q;
    var done = false;
    var saw429 = false, sawDemand = false;

    function finishErr(msg) {
      if (done) return;
      done = true; last.busy = false; last.aiErr = msg;
      render();
    }

    function run(models) {
      var list = (models && models.length) ? models : FALLBACK_MODELS;
      try { console.info('[Gemini] 시도할 모델:', list.join(', ')); } catch (e) { }
      attempt(0, list);
    }

    function attempt(i, list) {
      if (done) return;
      if (i >= list.length) {
        if (sawDemand) {
          finishErr('Gemini 서버가 지금 일시적으로 붐비고 있어요(503 high demand). 모든 후보 모델이 붐볐습니다. 잠시 뒤 다시 시도해 주세요.');
        } else if (saw429) {
          finishErr('무료 사용 한도를 넘었어요. 모든 후보 모델이 한도에 걸렸습니다. 잠시 뒤 다시 시도해 주세요.');
        } else {
          finishErr('지금 이 키로 답변할 수 있는 Gemini 모델을 찾지 못했어요.' +
            (last.aiErr ? ' (' + last.aiErr + ')' : '') + ' ' + KEY_ERR);
        }
        return;
      }
      var url = AI_BASE + '/models/' + list[i] + ':generateContent?key=' + encodeURIComponent(key);
      fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt(q) }] }],
          generationConfig: { temperature: 0.45, topP: 0.95, maxOutputTokens: 4096 }
        })
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (done) return;
          if (!r.ok) {
            var msg = (j && j.error && j.error.message) || ('HTTP ' + r.status);
            if (r.status === 400 || r.status === 403) {
              if (/api[ _-]?key|API_KEY|unregistered|permission|denied/i.test(msg)) { finishErr(KEY_ERR + ' (' + msg + ')'); return; }
              last.aiErr = msg; attempt(i + 1, list); return;
            }
            if (RETRY_CODES[r.status] || DEMAND_RE.test(msg)) {
              if (r.status === 429) saw429 = true;
              if (r.status === 503 || DEMAND_RE.test(msg)) sawDemand = true;
              last.aiErr = 'HTTP ' + r.status + ' ' + msg + ' (' + list[i] + ')';
              try { console.warn('[Gemini] ' + list[i] + ' 실패 → 다음 모델 시도:', last.aiErr); } catch (e) { }
              attempt(i + 1, list);
              return;
            }
            finishErr('AI 답변을 받지 못했어요. (' + msg + ')');
            return;
          }
          var cand = j && j.candidates && j.candidates[0];
          var text = cand && cand.content && cand.content.parts ? cand.content.parts.map(function (p) { return p.text || ''; }).join('') : '';
          if (!text) {
            if (cand && cand.finishReason === 'SAFETY') { finishErr('이 질문에는 답변을 만들 수 없다고 응답했어요. 표현을 바꿔 다시 시도해 주세요.'); return; }
            last.aiErr = '빈 응답을 받았어요. (' + list[i] + ')';
            attempt(i + 1, list); return;
          }
          done = true;
          last.busy = false;
          last.ai = text.trim();
          last.aiAt = Date.now();
          render();
          setStatus('서재 <b>' + last.books.length + '권</b> · 설교 <b>' + last.sermons.length + '편</b> 근거로 답변을 만들었습니다.');
        });
      }).catch(function (e) {
        if (done) return;
        if (e && e.fatal) { finishErr(e.fatal); return; }
        finishErr('AI 답변을 받지 못했어요. (네트워크 또는 키 확인)');
      });
    }

    listModels(key).then(function (models) { run(models); }).catch(function (e) {
      if (e && e.fatal) { finishErr(e.fatal); return; }
      // 목록을 못 받았으면(네트워크 등) 최신 후보로 그대로 시도한다.
      run(null);
    });
  }

  /* ── 복사 · 메모 저장 ─────────────────────────────────── */
  function evidenceText() {
    var lines = ['[성경 궁금증] ' + (last.q || '(본문 자료 찾기)')];
    if (last.ref) {
      lines.push('기준 본문: ' + refText(last.ref));
      if (last.ref.v) lines.push('본문: ' + HM.verseText(last.ref.b, last.ref.c, last.ref.v));
    }
    lines.push('');
    lines.push('[내 PDF 서재 근거]');
    if (!last.books.length) lines.push('(없음)');
    last.books.forEach(function (x, i) {
      var bk = x.bk;
      lines.push((i + 1) + '. ' + bk.t + (bk.a ? ' — ' + bk.a : '') + ' · ' + (bk.g || '') + ' · ' + (bk.p || bk.s || ''));
    });
    lines.push('');
    lines.push('[지난 설교 아카이브]');
    if (!last.sermons.length) lines.push('(없음)');
    last.sermons.forEach(function (x, i) {
      var it = x.it;
      lines.push((i + 1) + '. ' + it.date + ' ' + (it.service || '') + ' · ' + it.scripture + (it.title ? ' · ' + it.title : ''));
      if (x.ex) lines.push('   ' + x.ex.slice(0, 200));
    });
    if (last.ai) { lines.push(''); lines.push('[AI 종합 답변 — Gemini]'); lines.push(last.ai); }
    lines.push('');
    lines.push('위 서재 근거를 바탕으로 더 깊이 설명해 주세요.');
    return lines.join('\n');
  }

  function copyEvidence() {
    if (!last.q && !last.books.length && !last.sermons.length) { toast('먼저 서재에서 찾아 주세요.'); return; }
    HM.copyText(evidenceText());
  }

  function saveToMemo() {
    var ref = last.ref;
    if (!ref) { toast('기준 본문을 먼저 골라 주세요.'); return; }
    HM.openMemo(ref.b, ref.c, ref.v ? [ref.v] : []);
    var body = last.ai || (evidenceText().split('[내 PDF 서재 근거]')[1] || '').trim();
    HM.prefillMemo(last.q || (refText(ref) + ' 서재 자료'), body);
    toast('묵상 메모로 옮겼어요. 저장을 눌러 주세요.');
  }

  /* ── 결과 카드 이벤트 ─────────────────────────────────── */
  $('#qaResults').addEventListener('click', function (e) {
    var t = e.target;
    var cp = t.closest('[data-copy]');
    if (cp) { HM.copyText(cp.dataset.copy); return; }
    if (t.closest('#qaCopy2')) { copyEvidence(); return; }
    if (t.closest('#qaSaveMemo')) { saveToMemo(); return; }
    if (t.closest('#qaAgain')) { ask(); return; }
    if (t.closest('#aiAgain')) { askAI(); return; }
    if (t.closest('#aiOpenKey')) {
      var d = $('#keyBox'); d.open = true; d.scrollIntoView({ block: 'center', behavior: 'smooth' });
      $('#geminiKey').focus(); return;
    }
    var sr = t.closest('[data-sermon-open]');
    if (sr) { openSermon(sr.dataset.sermonOpen, +sr.dataset.year); return; }
    var br = t.closest('[data-sermon-ref]');
    if (br) {
      var ps = parseScripture(br.dataset.sermonRef);
      var idx = BOOKS.indexOf(ps && ps.book);
      if (ps && idx >= 0) {
        $('#qBook').value = String(idx);
        fillRefChapters(idx, ps.c);
        $('#qVerse').value = String(ps.v1 || 0);
        prefetchIdle();
        toast('기준 본문을 ' + br.dataset.sermonRef + '(으)로 바꿨어요.');
      }
      return;
    }
  });

  function openSermon(id, year) {
    HM.openModal('설교 원고', '<p class="qanote"><span class="spinner"></span>원고를 불러오는 중…</p>');
    yearFile(year).then(function (d) {
      var body = d && d.bodies ? d.bodies[id] : '';
      if (!body) { HM.openModal('설교 원고', '<p class="qanote">원고를 불러오지 못했어요.</p>'); return; }
      var meta = (arch.items || []).filter(function (x) { return x.id === id; })[0] || {};
      HM.openModal(meta.date + ' ' + (meta.service || '') + ' · ' + meta.scripture,
        '<pre>' + esc(body) + '</pre>',
        '<button class="ghost small" id="sermonCopy">원고 복사</button><button class="ghost small" data-close="1">닫기</button>');
      var b = $('#sermonCopy');
      if (b) b.addEventListener('click', function () { HM.copyText(body); });
    });
  }

  /* ── 키 설정 ──────────────────────────────────────────── */
  try { if (getKey()) $('#geminiKey').value = getKey(); } catch (e) { }
  $('#keySave').addEventListener('click', function () {
    var k = $('#geminiKey').value.trim();
    if (!k) { toast('키를 붙여넣어 주세요.'); return; }
    if (k.length < 20) { toast('키가 너무 짧아요. AIza… 로 시작하는 키를 넣어 주세요.'); return; }
    try { localStorage.setItem(LS_AI, k); toast('키를 이 브라우저에만 저장했어요.'); } catch (e) { toast('저장하지 못했어요.'); }
    if (last.q || last.ref) askAI(); else render();
  });
  $('#keyClear').addEventListener('click', function () {
    try { localStorage.removeItem(LS_AI); } catch (e) { }
    $('#geminiKey').value = '';
    toast('키를 지웠어요.');
    render();
  });

  /* ── 바깥에서 여는 문 ─────────────────────────────────── */
  function prefetchIdle() {
    if (catalog || indexPromise) return;
    ensureIndex();
  }

  function setReference(b, c, v, focusQuestion) {
    if (!HM.bible) return;
    $('#qBook').value = String(b);
    fillRefChapters(b, c);
    $('#qVerse').value = String(v || 0);
    var q = HM.refLabel(b, c, v || null) + ' — 이 구절을 어떻게 이해하고 설교하면 좋을까요?';
    $('#qQuestion').value = q;
    prefetchIdle();
    if (focusQuestion) setTimeout(function () { $('#qQuestion').focus({ preventScroll: true }); }, 120);
  }

  function open() {
    if (!HM.bible) return;
    if (!$('#qBook').options.length) fillRefBooks();
    var busy = last.books.length || last.sermons.length || $('#qQuestion').value.trim();
    if (!busy) syncRefFromCurrent();
    prefetchIdle();
  }

  window.HMQ = { setReference: setReference, open: open, ask: ask, prefetch: prefetchIdle };

  /* ── 오늘의 매일성경 기준 본문 ────────────────────────── */
  var dailyBtn = $('#qUseDaily');
  function markDailyBtn() {
    if (dailyBtn && HM.daily) dailyBtn.hidden = false;
  }
  if (dailyBtn) {
    dailyBtn.addEventListener('click', function () {
      var d = HM.daily;
      if (!d) { toast('오늘의 매일성경을 아직 불러오지 못했어요.'); return; }
      var p = d.p;
      $('#qBook').value = String(p.b);
      fillRefChapters(p.b, p.c1);
      $('#qVerse').value = String(p.v1 || 0);
      toast('오늘의 매일성경 ' + d.passage + '(으)로 기준을 맞췄어요.');
      $('#qQuestion').focus();
    });
  }
  if (HM.onDaily) HM.onDaily(markDailyBtn);
  markDailyBtn();

  if (HM.bible) { fillRefBooks(); }
  else HM.onBible(function () { fillRefBooks(); });
})();
