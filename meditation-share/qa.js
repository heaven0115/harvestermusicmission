/* =========================================================
   하베스터 말씀 묵상 · 성도 배포용 · qa.js
   성경 궁금증 Q&A — 선택한 성경 본문 + 지난 설교 아카이브 근거
   + (선택) 무료 Gemini API 키로 출처 달린 종합 답변.
   서버·유료 API 없음. 책 색인 기능은 넣지 않았습니다.
   ========================================================= */
(function () {
  'use strict';
  var HM = window.HM;
  if (!HM) return;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = HM.esc;
  var LS_AI = 'hm_med_share_gemini';

  var arch = null;          // {items:[...]} 지난 설교 목록
  var archPromise = null;
  var yearCache = {};
  var last = { q: '', ref: null, sermons: [], ai: '', aiErr: '', aiAt: 0, busy: false, searched: false };
  var BOOKS = [];

  var STOP = ('무엇 어떻게 왜 어떤 그 이 저 것 수 있 없 하는 하면 하나 대한 관해 관련 대해 성경 말씀 구절 장 절 편 질문 알려 줘 주세요 무슨 어디 때 위해 그리고 또 더 좀 제 내 나 너 우리 인가 입니까 까요 나요 에서 으로 에게 은 는 가 을 를 의 와 과 도 만 해 한다 한 된 되는 있는 있다 대답 설명 이해 도움 좋을 좋은 찾아 찾아줘 볼 보면 싶어 궁금 그것 이것 저것 또한 통해 대한지').split(/\s+/);
  var STOP_MAP = {}; STOP.forEach(function (w) { STOP_MAP[w] = 1; });

  var SYN = {
    '부활': ['부활', '생명', '무덤'],
    '은혜': ['은혜', '용서', '자비'],
    '믿음': ['믿음', '신앙', '신뢰'],
    '고난': ['고난', '환난', '시험', '고통', '핍박'],
    '죄': ['죄', '회개', '용서', '속죄'],
    '기도': ['기도', '간구', '중보'],
    '성령': ['성령', '성신', '보혜사'],
    '구원': ['구원', '속죄', '복음'],
    '사랑': ['사랑', '계명'],
    '소망': ['소망', '기다림', '약속'],
    '지혜': ['지혜', '분별'],
    '심판': ['심판', '재림'],
    '종말': ['종말', '재림', '계시록'],
    '언약': ['언약', '계약', '약속'],
    '율법': ['율법', '계명', '모세'],
    '복음': ['복음', '전도', '선교'],
    '성찬': ['성찬', '만찬'],
    '교회': ['교회', '공동체', '성도'],
    '가정': ['가정', '부부', '자녀', '부모'],
    '전도': ['전도', '선교', '증인']
  };

  /* ── 유틸 ─────────────────────────────────────────────── */
  function toast(m) { HM.toast(m); }
  function fmtDate(d) {
    if (!d) return '';
    var p = String(d).split('-');
    if (p.length < 3) return d;
    return p[0] + '. ' + (+p[1]) + '. ' + (+p[2]) + '.';
  }
  function setStatus(html) { $('#qaStatus').innerHTML = html; }
  function volume() { return (arch && arch.items || []).length; }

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
    var html = '<optgroup label="구약">';
    HM.bible.books.forEach(function (bk, i) { if (bk.t === 'ot') html += '<option value="' + i + '">' + esc(bk.n) + '</option>'; });
    html += '</optgroup><optgroup label="신약">';
    HM.bible.books.forEach(function (bk, i) { if (bk.t === 'nt') html += '<option value="' + i + '">' + esc(bk.n) + '</option>'; });
    html += '</optgroup>';
    $('#qBook').innerHTML = html;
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

  $('#qBook').addEventListener('change', function () { fillRefChapters(+this.value, 1); });
  $('#qChapter').addEventListener('change', function () { fillRefVerses(+$('#qBook').value, +this.value, 0); });
  $('#qUseCurrent').addEventListener('click', function () {
    syncRefFromCurrent();
    toast('지금 필사 중인 본문으로 맞췄어요.');
    $('#qQuestion').focus();
  });

  /* ── 지난 설교 목록 ───────────────────────────────────── */
  function ensureArchive() {
    if (arch && arch.items) return Promise.resolve(true);
    if (archPromise) return archPromise;
    setStatus('<span class="spinner"></span>지난 설교 목록을 불러오는 중…');
    archPromise = fetch('../archive/index.json', { cache: 'force-cache' })
      .then(function (r) { if (!r.ok) throw new Error('archive ' + r.status); return r.json(); })
      .then(function (d) {
        arch = d;
        setStatus('지난 설교 <b>' + volume() + '편</b>을 불러왔어요. 질문을 적고 <b>말씀에서 찾기</b>를 누르세요.');
        return true;
      })
      .catch(function (e) {
        arch = arch || { items: [] };
        setStatus('지난 설교 목록을 불러오지 못했어요. 성경 본문만으로 찾아 드립니다. (' + esc(e.message) + ')');
        return false;
      })
      .then(function (ok) { archPromise = null; return ok; });
    return archPromise;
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

  function excerpt(body, tokens, ps) {
    if (!body) return '';
    var low = body.toLowerCase(), at = -1;
    for (var i = 0; i < tokens.length && at < 0; i++) at = low.indexOf(tokens[i]);
    if (at < 0 && ps && ps.v1) at = body.indexOf(ps.v1 + '. ');
    if (at < 0) at = 0;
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
        '<div class="verse-preview">' + vh + '</div>' +
        (ref.v ? '' : '<p class="tiny" style="margin-top:8px">장 전체 ' + HM.verseCount(ref.b, ref.c) + '절을 근거로 답합니다.</p>') +
        '</div>';
    }

    if (last.searched) {
      html += '<div class="rescard ai" id="aiCard"><h3>🤖 AI 종합 답변 <span class="sub">성경 본문·지난 설교 근거 · 무료 Gemini</span></h3>' + aiInner() + '</div>';
    }

    if (last.sermons.length) {
      html += '<div class="rescard"><h3>🎙️ 지난 설교 <span class="sub">' + last.sermons.length + '편</span></h3>' +
        '<p class="lead">같은 본문·주제로 전한 설교입니다. 이어서 읽어 보세요.</p><div class="src-list">';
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
      html += '<div class="rescard"><h3>🎙️ 지난 설교</h3><p class="qanote">이 본문·주제로 전한 설교는 아직 없어요. 성경 본문을 근거로 답해 드립니다.</p></div>';
    }

    if (q) {
      html += '<div class="rescard"><h3>다음에 할 일</h3><div class="src-acts">' +
        '<button type="button" id="qaSaveMemo">📝 성경 묵상 메모로 저장</button>' +
        '<button type="button" id="qaCopy2">📋 질문 + 본문·설교 근거 복사</button>' +
        '<button type="button" id="qaAgain">🔎 다시 찾기</button></div>' +
        '<p class="tiny" style="margin-top:8px">복사한 내용은 카카오톡 나에게 보내기나 메모에 붙여 두면 다시 읽기 좋습니다.</p></div>';
    }
    return html;
  }

  function aiInner() {
    if (last.busy) return '<p class="aibody"><span class="spinner"></span>성경 본문과 설교를 바탕으로 답변을 쓰는 중입니다…</p>';
    if (last.ai) return '<div class="aibody">' + mdLite(last.ai) + '</div>' +
      '<div class="src-acts" style="margin-top:10px"><button type="button" id="aiAgain">답변 다시 만들기</button>' +
      '<span class="tiny">Gemini · 내 키로 호출 · 이 브라우저에만 저장</span></div>';
    if (last.aiErr) return '<p class="aibody">' + esc(last.aiErr) + '</p><div class="src-acts"><button type="button" id="aiAgain">다시 시도</button></div>';
    if (!hasKey()) {
      return '<p class="aibody">무료 Gemini API 키를 넣으면, 위 성경 본문과 지난 설교를 근거로 <b>출처가 달린 종합 답변</b>을 만들어 드립니다.</p>' +
        '<div class="src-acts"><button type="button" id="aiOpenKey">키 넣기</button><span class="tiny">0원 · aistudio.google.com/apikey</span></div>';
    }
    return '<p class="aibody">아래 <b>말씀에서 찾기</b>를 누르면 성경 본문과 지난 설교를 근거로 답변을 만듭니다.</p>';
  }

  function welcomeHtml() {
    return '<div class="rescard">' +
      '<h3>🔎 성경 궁금증 Q&amp;A</h3>' +
      '<p class="lead">읽다가 궁금한 구절을 고르고 질문을 적어 보세요. 선택한 성경 본문과 지난 설교에서 근거를 찾아 드립니다.</p>' +
      '<div class="src-acts"><button type="button" id="aiOpenKey">키 넣기</button>' +
      '<button type="button" id="qaUseCurrent2">지금 읽는 본문으로 시작</button>' +
      '<span class="tiny">AI 답변은 무료 Gemini 키를 넣으면 됩니다 (0원)</span></div>' +
      '<p class="tiny" style="margin-top:8px">AI 답변은 참고용입니다. 더 깊은 질문은 담임 목사님께 나눠 주세요.</p>' +
      '</div>';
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

  /* ── 찾기 ─────────────────────────────────────────────── */
  function ask() {
    var q = $('#qQuestion').value.trim();
    var ref = currentRef();
    if (!q && !ref) { toast('질문을 적거나 기준 본문을 골라 주세요.'); $('#qQuestion').focus(); return; }
    if (!q) q = '';
    last.q = q; last.ref = ref; last.ai = ''; last.aiErr = ''; last.searched = true;
    setStatus('<span class="spinner"></span>성경 본문과 지난 설교에서 찾는 중…');
    ensureArchive().then(function () {
      last.sermons = rankSermons(q, ref);
      render();
      var jobs = last.sermons.map(function (x) {
        return yearFile(x.it.year).then(function (d) {
          if (!d || !d.bodies) return;
          x.ex = excerpt(d.bodies[x.it.id] || '', tokenize(q), x.ps);
        });
      });
      return Promise.all(jobs).then(function () {
        render();
        if (hasKey()) { askAI(); }
        setStatus('설교 <b>' + last.sermons.length + '편</b>을 찾았습니다.' +
          (hasKey() ? '' : ' AI 답변은 무료 Gemini 키를 넣으면 됩니다.'));
      });
    });
  }

  $('#qaAsk').addEventListener('click', ask);
  $('#qaCopy').addEventListener('click', copyEvidence);
  $('#qQuestion').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); ask(); }
  });

  /* ── AI 답변 ──────────────────────────────────────────── */
  function hasKey() { try { return !!localStorage.getItem(LS_AI); } catch (e) { return false; } }
  function getKey() { try { return localStorage.getItem(LS_AI) || ''; } catch (e) { return ''; } }

  function chapterLines(ref, maxChars) {
    var out = [], used = 0, total = HM.verseCount(ref.b, ref.c);
    for (var v = 1; v <= total; v++) {
      var line = v + '절 ' + HM.verseText(ref.b, ref.c, v);
      if (used + line.length > (maxChars || 12000)) { out.push('… (이하 생략)'); break; }
      out.push(line); used += line.length;
    }
    return out;
  }

  function contextText() {
    var lines = [];
    if (last.ref && HM.bible) {
      var r = last.ref, total = HM.verseCount(r.b, r.c);
      lines.push('[성경 본문 — 개역한글]');
      lines.push(HM.bookName(r.b) + ' ' + (r.b === 18 ? r.c + '편' : r.c + '장') + ' (전체 ' + total + '절)');
      chapterLines(r, 12000).forEach(function (l) { lines.push(l); });
      if (r.v) {
        lines.push('');
        lines.push('[기준 구절] ' + refText(r));
        for (var v = Math.max(1, r.v - 1); v <= Math.min(total, r.v + 1); v++) lines.push(v + '절 ' + HM.verseText(r.b, r.c, v));
      }
      lines.push('');
    }
    if (last.sermons.length) {
      lines.push('[지난 설교 — 이 교회에서 전한 설교]');
      last.sermons.forEach(function (x, i) {
        var it = x.it;
        lines.push('설교 ' + (i + 1) + '. ' + it.date + ' ' + (it.service || '') + ' / ' + it.scripture + (it.title ? ' / ' + it.title : ''));
        if (x.ex) lines.push('   발췌: ' + x.ex.slice(0, 420));
      });
    } else {
      lines.push('[지난 설교] 이 본문·주제로 전한 설교는 없습니다. 성경 본문만으로 답한다.');
    }
    return lines.join('\n');
  }

  function prompt(q) {
    return [
      '너는 세리토스장로교회 성도들의 성경 묵상을 돕는 신학 조수다. 아래 성경 본문은 개역한글 본문이고, 지난 설교는 이 교회에서 전한 설교다.',
      '',
      '질문: ' + (q || '이 본문의 뜻을 쉽게 풀어 주세요.'),
      '',
      contextText(),
      '',
      '답변 지침:',
      '1) 위 성경 본문을 첫 근거로 삼고, 말할 때는 절 번호(예: 3절)를 밝힌다.',
      '2) 지난 설교를 인용할 때는 [설교 2]처럼 표시한다. 설교에 없는 내용을 설교라고 말하지 않는다.',
      '3) 성경 다른 곳을 인용할 때는 책·장·절을 정확히 적는다. 본문에 없는 해석은 "일반적인 해석으로는"처럼 구분해 말한다.',
      '4) 확실하지 않은 인물·연대·인용문은 지어내지 않고 "확인 필요"라고 쓴다.',
      '5) 3~5단락, 900자 안팎. 핵심 정리 → 본문 풀이 → 오늘 삶에 어떻게 적용할지 순서.',
      '6) 한국어로 쉽고 담백하게, 성도가 혼자 읽어도 이해되도록 쓴다. 인사말과 자기소개는 넣지 않는다.'
    ].join('\n');
  }

  var MODELS = ['gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'];

  function askAI() {
    var key = getKey();
    if (!key) { render(); return; }
    last.busy = true; last.aiErr = ''; last.ai = '';
    render();
    var q = last.q;

    function attempt(i) {
      if (i >= MODELS.length) {
        last.busy = false;
        last.aiErr = last.aiErr || 'AI 답변을 받지 못했어요. 무료 한도나 네트워크를 확인해 주세요.';
        render(); return;
      }
      var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + MODELS[i] + ':generateContent?key=' + encodeURIComponent(key);
      fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt(q) }] }],
          generationConfig: { temperature: 0.45, topP: 0.95, maxOutputTokens: 2048 }
        })
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok) {
            var msg = (j && j.error && j.error.message) || ('HTTP ' + r.status);
            if (r.status === 400 || r.status === 403) throw { fatal: 'API 키가 올바르지 않거나 사용할 수 없어요. aistudio.google.com/apikey 에서 키를 다시 확인해 주세요.' };
            if (r.status === 429) throw { fatal: '무료 사용 한도를 넘었어요. 잠시 뒤 다시 시도해 주세요.' };
            if (r.status === 404) { last.aiErr = msg; return attempt(i + 1); }
            throw { fatal: 'AI 답변을 받지 못했어요. (' + msg + ')' };
          }
          var cand = j && j.candidates && j.candidates[0];
          var text = cand && cand.content && cand.content.parts ? cand.content.parts.map(function (p) { return p.text || ''; }).join('') : '';
          if (!text) {
            if (cand && cand.finishReason === 'SAFETY') throw { fatal: '이 질문에는 답변을 만들 수 없다고 응답했어요. 표현을 바꿔 다시 시도해 주세요.' };
            last.aiErr = '빈 응답을 받았어요.';
            return attempt(i + 1);
          }
          last.busy = false;
          last.ai = text.trim();
          last.aiAt = Date.now();
          render();
          setStatus('설교 <b>' + last.sermons.length + '편</b>과 성경 본문을 근거로 답변을 만들었습니다.');
        });
      }).catch(function (e) {
        if (e && e.fatal) { last.busy = false; last.aiErr = e.fatal; render(); return; }
        last.aiErr = 'AI 답변을 받지 못했어요. (네트워크 또는 키 확인)';
        last.busy = false; render();
      });
    }
    attempt(0);
  }

  /* ── 복사 · 메모 저장 ─────────────────────────────────── */
  function evidenceText() {
    var lines = ['[성경 궁금증] ' + (last.q || '(본문 자료 찾기)')];
    if (last.ref) {
      lines.push('기준 본문: ' + refText(last.ref));
      if (last.ref.v) lines.push('본문: ' + HM.verseText(last.ref.b, last.ref.c, last.ref.v));
    }
    lines.push('');
    lines.push('[성경 본문]');
    if (last.ref && HM.bible) {
      var total = HM.verseCount(last.ref.b, last.ref.c);
      if (last.ref.v) {
        lines.push(refText(last.ref) + ' — ' + HM.verseText(last.ref.b, last.ref.c, last.ref.v));
        lines.push('(' + HM.bookName(last.ref.b) + ' ' + (last.ref.b === 18 ? last.ref.c + '편' : last.ref.c + '장') + ' 전체 ' + total + '절)');
      } else {
        chapterLines(last.ref, 3000).forEach(function (l) { lines.push(l); });
      }
    }
    lines.push('');
    lines.push('[지난 설교]');
    if (!last.sermons.length) lines.push('(이 본문·주제로 전한 설교 없음)');
    last.sermons.forEach(function (x, i) {
      var it = x.it;
      lines.push((i + 1) + '. ' + it.date + ' ' + (it.service || '') + ' · ' + it.scripture + (it.title ? ' · ' + it.title : ''));
      if (x.ex) lines.push('   ' + x.ex.slice(0, 200));
    });
    if (last.ai) { lines.push(''); lines.push('[AI 종합 답변 — Gemini]'); lines.push(last.ai); }
    return lines.join('\n');
  }

  function copyEvidence() {
    if (!last.searched) { toast('먼저 말씀에서 찾아 주세요.'); return; }
    HM.copyText(evidenceText());
  }

  function saveToMemo() {
    var ref = last.ref;
    if (!ref) { toast('기준 본문을 먼저 골라 주세요.'); return; }
    HM.openMemo(ref.b, ref.c, ref.v ? [ref.v] : []);
    var body = last.ai || '';
    HM.prefillMemo(last.q || refText(ref) + ' 묵상', body);
    toast('묵상 메모로 옮겼어요. 저장을 눌러 주세요.');
  }

  /* ── 결과 카드 이벤트 ─────────────────────────────────── */
  $('#qaResults').addEventListener('click', function (e) {
    var t = e.target;
    if (t.closest('#qaCopy2')) { copyEvidence(); return; }
    if (t.closest('#qaSaveMemo')) { saveToMemo(); return; }
    if (t.closest('#qaAgain')) { ask(); return; }
    if (t.closest('#aiAgain')) { askAI(); return; }
    if (t.closest('#aiOpenKey')) {
      var d = $('#keyBox'); d.open = true; d.scrollIntoView({ block: 'center', behavior: 'smooth' });
      $('#geminiKey').focus(); return;
    }
    if (t.closest('#qaUseCurrent2')) {
      syncRefFromCurrent(); $('#qQuestion').focus(); toast('지금 읽는 본문으로 맞췄어요.'); return;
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
      var meta = (arch && arch.items || []).filter(function (x) { return x.id === id; })[0] || {};
      HM.openModal(fmtDate(meta.date) + ' ' + (meta.service || '') + ' · ' + meta.scripture,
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
    if (last.searched) askAI(); else $('#qaResults').innerHTML = welcomeHtml();
  });
  $('#keyClear').addEventListener('click', function () {
    try { localStorage.removeItem(LS_AI); } catch (e) { }
    $('#geminiKey').value = '';
    toast('키를 지웠어요.');
    if (last.searched) render(); else $('#qaResults').innerHTML = welcomeHtml();
  });

  /* ── 바깥에서 여는 문 ─────────────────────────────────── */
  function setReference(b, c, v, focusQuestion) {
    if (!HM.bible) return;
    $('#qBook').value = String(b);
    fillRefChapters(b, c);
    $('#qVerse').value = String(v || 0);
    var q = HM.refLabel(b, c, v || null) + ' — 이 구절의 뜻을 쉽게 설명해 주세요.';
    $('#qQuestion').value = q;
    if (focusQuestion) setTimeout(function () { $('#qQuestion').focus({ preventScroll: true }); }, 120);
  }

  function open() {
    if (!HM.bible) return;
    if (!$('#qBook').options.length) fillRefBooks();
    if (!last.searched) {
      var busy = $('#qQuestion').value.trim();
      if (!busy) syncRefFromCurrent();
      $('#qaResults').innerHTML = welcomeHtml();
      ensureArchive();
    }
  }

  window.HMQ = { setReference: setReference, open: open, ask: ask };

  if (HM.bible) { fillRefBooks(); }
  else HM.onBible(function () { fillRefBooks(); });
})();
