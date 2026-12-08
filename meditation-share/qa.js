/* =========================================================
   하베스터 말씀 묵상 · 성도 배포용 · qa.js
   성경 궁금증 Q&A — 선택한 성경 본문(장/절)을 기준으로,
   (선택) 무료 Gemini API 키로 성경 전체 문맥과 건전한 해석을 바탕으로 한
   AI 성경 해설 답변을 만들어 줍니다.
   서버·유료 API 없음. 개인용 서재 열람 기능은 넣지 않았습니다.
   ========================================================= */
(function () {
  'use strict';
  var HM = window.HM;
  if (!HM) return;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = HM.esc;
  var LS_AI = 'hm_med_share_gemini';

  var last = { q: '', ref: null, ai: '', aiErr: '', aiAt: 0, busy: false, searched: false };

  /* ── 유틸 ─────────────────────────────────────────────── */
  function toast(m) { HM.toast(m); }
  function setStatus(html) { var el = $('#qaStatus'); if (el) el.innerHTML = html; }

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

  /* ── 화면 그리기 ──────────────────────────────────────── */
  function resultsHtml() {
    var ref = last.ref;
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
      html += '<div class="rescard ai" id="aiCard"><h3>🤖 AI 종합 답변 <span class="sub">성경 본문·AI 성경 해설 · 무료 Gemini</span></h3>' + aiInner() + '</div>';
    }
    return html;
  }

  function actionsHtml(withCopy) {
    return '<div class="src-acts" style="margin-top:10px">' +
      '<button type="button" id="aiAgain">답변 다시 만들기</button>' +
      (withCopy ? '<button type="button" id="qaCopy2">📋 복사</button>' : '') +
      (last.ref ? '<button type="button" id="qaSaveMemo">📝 묵상 메모로 저장</button>' : '') +
      '</div>';
  }

  function aiInner() {
    if (last.busy) return '<p class="aibody"><span class="spinner"></span>성경 본문을 바탕으로 AI 해설을 쓰는 중입니다…</p>';
    if (last.ai) return '<div class="aibody">' + mdLite(last.ai) + '</div>' +
      actionsHtml(true) +
      '<span class="tiny">Gemini · 내 키로 호출 · 이 브라우저에만 저장</span>';
    if (last.aiErr) return '<p class="aibody">' + esc(last.aiErr) + '</p>' + actionsHtml(true);
    if (!hasKey()) {
      return '<p class="aibody">무료 Gemini API 키를 넣으면, 선택한 성경 본문을 바탕으로 <b>성경 해설 답변</b>을 만들어 드립니다.</p>' +
        '<div class="src-acts"><button type="button" id="aiOpenKey">키 넣기</button><span class="tiny">0원 · aistudio.google.com/apikey</span></div>';
    }
    return '<p class="aibody">아래 <b>말씀에서 찾기</b>를 누르면 성경 본문을 바탕으로 AI 해설을 만듭니다.</p>';
  }

  function welcomeHtml() {
    return '<div class="rescard">' +
      '<h3>🔎 성경 궁금증 Q&amp;A</h3>' +
      '<p class="lead">읽다가 궁금한 구절을 고르고 질문을 적어 보세요. 선택한 성경 본문을 기준으로, Gemini가 성경 전체 문맥과 건전한 해석을 바탕으로 쉽게 설명해 드립니다.</p>' +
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
    last.q = q; last.ref = ref; last.ai = ''; last.aiErr = ''; last.searched = true;
    render();
    if (hasKey()) {
      setStatus('<span class="spinner"></span>성경 본문을 바탕으로 AI 해설을 쓰는 중…');
      askAI();
    } else {
      setStatus('기준 본문을 불러왔어요. 무료 Gemini 키를 넣으면 <b>AI 성경 해설</b>도 볼 수 있습니다.');
    }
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
    }
    return lines.join('\n');
  }

  function prompt(q) {
    return [
      '너는 세리토스장로교회 성도들의 성경 묵상을 돕는 신학 조수다. 아래 성경 본문은 개역한글 본문이다.',
      '',
      '질문: ' + (q || '이 본문의 뜻을 쉽게 풀어 주세요.'),
      '',
      contextText(),
      '',
      '답변 지침:',
      '1) 선택한 성경 본문(장/절)을 중심으로, 네가 성경 전체 문맥과 건전한 성경 해석을 바탕으로 직접 찾아 쉽고 정확하게 설명하고 적용해 준다. 본문을 말할 때는 절 번호(예: 3절)를 밝힌다.',
      '2) 성경 다른 곳을 인용할 때는 책·장·절을 정확히 적는다. 본문에 없는 해석은 "일반적인 해석으로는"처럼 구분해 말한다.',
      '3) 확실하지 않은 인물·연대·인용문은 지어내지 않고 "확인 필요"라고 쓴다.',
      '4) 3~5단락, 900자 안팎. 핵심 정리 → 본문 풀이 → 오늘 삶에 어떻게 적용할지 순서.',
      '5) 한국어로 쉽고 담백하게, 성도가 혼자 읽어도 이해되도록 쓴다. 인사말과 자기소개는 넣지 않는다.'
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
      setStatus('AI 해설을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.');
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
          setStatus('성경 본문을 바탕으로 AI 해설을 만들었습니다.');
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
    if (last.ai) { lines.push(''); lines.push('[AI 성경 해설 — Gemini]'); lines.push(last.ai); }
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
    if (t.closest('#aiAgain')) { askAI(); return; }
    if (t.closest('#aiOpenKey')) {
      var d = $('#keyBox'); d.open = true; d.scrollIntoView({ block: 'center', behavior: 'smooth' });
      $('#geminiKey').focus(); return;
    }
    if (t.closest('#qaUseCurrent2')) {
      syncRefFromCurrent(); $('#qQuestion').focus(); toast('지금 읽는 본문으로 맞췄어요.'); return;
    }
  });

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
    }
  }

  window.HMQ = { setReference: setReference, open: open, ask: ask };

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
