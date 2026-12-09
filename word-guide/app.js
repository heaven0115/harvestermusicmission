/* ============================================================
   성경원어 분석자료 안내 · word-guide/app.js
   원작: 목사의 서재 (프레드릭턴한인교회 · 윤명중 목사)
   ============================================================ */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var GBADGE = {
    sec: '<span class="g g-sec">확실</span>',
    prob: '<span class="g g-prob">개연성 높음</span>',
    disp: '<span class="g g-disp">이견 있음</span>',
    est: '<span class="g g-est">추정</span>'
  };
  var toastTimer = 0;
  function toast(msg) {
    var t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('on'); }, 2200);
  }

  /* ── 탭 ──────────────────────────────────────────────── */
  var TABS = [].slice.call(document.querySelectorAll('.tab'));
  var PANELS = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'];

  function showPanel(id, opts) {
    if (PANELS.indexOf(id) === -1) id = 'p1';
    PANELS.forEach(function (p) {
      var el = $(p);
      if (el) el.classList.toggle('is-on', p === id);
    });
    TABS.forEach(function (t) {
      t.setAttribute('aria-selected', String(t.getAttribute('data-panel') === id));
      t.tabIndex = t.getAttribute('data-panel') === id ? 0 : -1;
    });
    try { if (!opts || opts.hash !== false) history.replaceState(null, '', '#' + id); } catch (e) {}
    if (opts && opts.scroll) {
      var top = document.querySelector('.top');
      var y = (top ? top.getBoundingClientRect().height : 0);
      window.scrollTo({ top: 0, behavior: 'auto' });
      void y;
    }
  }

  TABS.forEach(function (t) {
    t.addEventListener('click', function () { showPanel(t.getAttribute('data-panel'), { scroll: true }); });
    t.addEventListener('keydown', function (e) {
      var i = TABS.indexOf(t), n = -1;
      if (e.key === 'ArrowRight') n = (i + 1) % TABS.length;
      else if (e.key === 'ArrowLeft') n = (i - 1 + TABS.length) % TABS.length;
      else if (e.key === 'Home') n = 0;
      else if (e.key === 'End') n = TABS.length - 1;
      if (n > -1) { e.preventDefault(); TABS[n].focus(); showPanel(TABS[n].getAttribute('data-panel'), { scroll: true }); }
    });
  });

  document.addEventListener('click', function (e) {
    var g = e.target.closest('[data-goto]');
    if (g) { showPanel(g.getAttribute('data-goto'), { scroll: true }); }
  });

  /* ── 큰 글씨 ─────────────────────────────────────────── */
  var fontBtn = $('fontBtn');
  function setFont(large, save) {
    document.documentElement.setAttribute('data-font', large ? 'large' : 'normal');
    if (fontBtn) {
      fontBtn.setAttribute('aria-pressed', String(large));
      fontBtn.textContent = large ? '보통 글씨' : '큰 글씨';
    }
    if (save) { try { localStorage.setItem('wg_font', large ? '1' : '0'); } catch (e) {} }
  }
  try { setFont(localStorage.getItem('wg_font') === '1', false); } catch (e) { setFont(false, false); }
  if (fontBtn) fontBtn.addEventListener('click', function () {
    setFont(document.documentElement.getAttribute('data-font') !== 'large', true);
  });

  /* ── 1단원 · χαρά 차트 ───────────────────────────────── */
  var CHARA = [
    { l: '기쁨', v: 18 },
    { l: '기쁨이', v: 9 },
    { l: '기쁨을', v: 7 },
    { l: '즐거움', v: 3 },
    { l: '기쁘하고', v: 2 },
    { l: '기쁨으로', v: 2 },
    { l: '기쁘게', v: 2 }
  ];
  var CHARA_TOTAL = 59, CHARA_FORMS = 21;

  function renderChara() {
    var box = $('charaBars');
    if (!box) return;
    var max = 18;
    box.innerHTML = CHARA.map(function (d, i) {
      var w = Math.round(d.v / max * 100);
      return '<button type="button" class="bar-row" data-i="' + i + '" aria-label="' + esc(d.l) + ' ' + d.v + '회">' +
        '<span class="bar-label">' + esc(d.l) + '</span>' +
        '<span class="bar-track"><span class="bar-fill" style="width:' + w + '%"></span></span>' +
        '<span class="bar-val">' + d.v + '회</span>' +
        '</button>';
    }).join('');
    box.addEventListener('click', function (e) {
      var b = e.target.closest('.bar-row');
      if (!b) return;
      var d = CHARA[Number(b.getAttribute('data-i'))];
      [].forEach.call(box.children, function (c) { c.classList.toggle('on', c === b); });
      var pct = (d.v / CHARA_TOTAL * 100).toFixed(1);
      $('charaNote').innerHTML = '<b>' + esc(d.l) + '</b> — ' + d.v + '회 · 59회 가운데 ' + pct + '% · 21가지 표현 중 하나. ' +
        '같은 원어 χαρά인데 우리말은 이렇게 갈라집니다.';
    });
    $('charaChips').innerHTML =
      '<span class="chip">회락 · 롬 14:17 · 갈 5:22</span>' +
      '<span class="chip">기타 표현들</span>' +
      '<span class="chip">합계 59회 → ' + CHARA_FORMS + '가지</span>';
  }
  renderChara();

  /* ── 1단원 · 6단계 ───────────────────────────────────── */
  var FLOW = [
    { t: '원문', q: '무엇이 쓰였나', tools: ['Nestle 1904', 'SBLGNT', 'NA28', 'BHS · BHSA'],
      d: '사본을 대조해 세운 본문에서 시작합니다. “이 절이 원래 어떻게 쓰였나”를 먼저 확인합니다.' },
    { t: '문법', q: '어떻게 쓰였나', tools: ['MACULA', 'ETCBC'],
      d: '낱말마다 품사·격·시제, 문장 속 역할을 확인합니다. 구조가 먼저입니다.' },
    { t: '뜻', q: '무슨 뜻인가', tools: ['Louw–Nida', 'BDAG', 'HALOT', 'BDB', 'Abbott–Smith'],
      d: '쓰임으로 정리된 사전에서 뜻의 범위를 가립니다. 한 절에서는 보통 한 뜻입니다.' },
    { t: '배경', q: '어디서 왔나', tools: ['LXX', 'TDNT'],
      d: '그 낱말이 구약에서 어떻게 쓰였고 신약으로 어떻게 건너왔는지 봅니다.' },
    { t: '번역', q: '어떻게 옮겼나', tools: ['개역개정', 'ESV', 'NKJV'],
      d: '우리말·영어 번역이 그 뜻을 어떻게 담았는지 견줍니다. 역본마다 옮김이 다를 수 있습니다.' },
    { t: '강단', q: '오늘의 삶', tools: ['설교 · 기도'],
      d: '문맥 안에서 뜻을 정하고, 그리스도께 있고, 삶에 적용합니다. 마지막 걸음은 말씀 앞에 선 사람이 기도하며 합니다.' }
  ];
  var flowIdx = 0;
  function renderFlow(i) {
    var box = $('flow'), det = $('flowDetail');
    if (!box) return;
    flowIdx = i;
    box.innerHTML = FLOW.map(function (f, k) {
      return '<button type="button" class="step" data-i="' + k + '" aria-pressed="' + (k === i) + '">' +
        '<span class="st-t">' + esc(f.t) + '</span><span class="st-q">' + esc(f.q) + '</span></button>';
    }).join('');
    var f = FLOW[i];
    det.innerHTML = '<p class="fd-n">' + (i + 1) + ' / 6 · ' + esc(f.t) + ' — ' + esc(f.q) + '</p>' +
      '<p>' + esc(f.d) + '</p>' +
      '<div class="fd-tools">' + f.tools.map(function (t) { return '<span class="ltag">' + esc(t) + '</span>'; }).join('') + '</div>';
  }
  if ($('flow')) {
    $('flow').addEventListener('click', function (e) {
      var b = e.target.closest('.step');
      if (b) renderFlow(Number(b.getAttribute('data-i')));
    });
    renderFlow(0);
  }

  /* ── 1단원 · 다섯 층 + Strong 주소 ───────────────────── */
  var LAYERS = [
    { n: 'LAYER 1', t: '원문 본문', q: '무엇이 쓰였나?', tags: [['Nestle 1904', 'dark'], ['SBLGNT', ''], ['NA28', ''], ['BHS·BHSA', '']],
      note: '사본을 대조해 세운 헬라어·히브리어 본문' },
    { n: 'LAYER 2', t: '형태·문법 데이터', q: '어떻게 쓰였나?', tags: [['MACULA', 'dark'], ['ETCBC', '']],
      note: '모든 낱말의 품사·격·시제와 문장 속 역할' },
    { n: 'LAYER 3', t: '뜻 — 사전', q: '무슨 뜻인가?', tags: [['Louw–Nida', 'dark'], ['BDAG', ''], ['HALOT', ''], ['BDB', ''], ['Abbott–Smith', '']],
      note: '쓰임에서 뜻을 정리한 학술 사전' },
    { n: 'LAYER 4', t: '배경', q: '어디서 왔나?', tags: [['LXX', 'dark'], ['TDNT', '']],
      note: '구약 히브리어가 신약 헬라어로 건너온 길' },
    { n: 'LAYER 5', t: '번역', q: '어떻게 옮겼나?', tags: [['개역개정', 'teal'], ['ESV', ''], ['NKJV', '']],
      note: '같은 원어가 우리말·영어로 옮겨진 모습' }
  ];
  var TRAIL = {
    G5479: [
      '마 2:10의 χαρά — Nestle 1904 본문',
      'MACULA — 명사 · 대격 · 부사어',
      'Louw–Nida 25.123 · BDAG로 최종 확인',
      'LXX 19회 · 히브리어 심하(שִׂמְחָה) 32%',
      '개역개정 ‘기쁨’ — 21가지 표현 가운데 하나'
    ],
    H8199: [
      '히브리어 본문의 שָׁפַט · 사파트(H8199)',
      'BHSA·MACULA 히브리어 — 어간과 구문 분석',
      'HALOT·BDB에서 어간(칼·니팔·피엘)과 용례 확인',
      'LXX가 κρίνω로 옮긴 123회 가운데 사파트 88회',
      '‘판단하다’ 계열의 우리말 번역'
    ]
  };
  var trailKey = null;

  function renderLayers() {
    var box = $('layers');
    if (!box) return;
    box.innerHTML = LAYERS.map(function (l, i) {
      var trail = trailKey ? '<p class="lt"><b style="color:#7A5E12">' + trailKey + '</b> · ' + esc(TRAIL[trailKey][i]) + '</p>' : '';
      return '<div class="layer' + (trailKey ? ' star' : '') + '">' +
        '<span class="ln">' + esc(l.n) + '</span>' +
        '<h4>' + esc(l.t) + '</h4>' +
        '<p class="lq">' + esc(l.q) + '</p>' +
        '<div class="lc">' + l.tags.map(function (t) { return '<span class="ltag ' + t[1] + '">' + esc(t[0]) + '</span>'; }).join('') + '</div>' +
        (trail || '<p class="lt">' + esc(l.note) + '</p>') +
        '</div>';
    }).join('');
  }
  function setTrail(key) {
    trailKey = key;
    renderLayers();
    $('addrG').setAttribute('aria-pressed', String(key === 'G5479'));
    $('addrH').setAttribute('aria-pressed', String(key === 'H8199'));
    $('addrOff').setAttribute('aria-pressed', String(key === null));
    if (key) toast(key === 'G5479' ? 'G5479 χαρά — 다섯 층을 따라갑니다' : 'H8199 사파트 — 다섯 층을 따라갑니다');
  }
  if ($('layers')) {
    renderLayers();
    $('addrG').addEventListener('click', function () { setTrail(trailKey === 'G5479' ? null : 'G5479'); });
    $('addrH').addEventListener('click', function () { setTrail(trailKey === 'H8199' ? null : 'H8199'); });
    $('addrOff').addEventListener('click', function () { setTrail(null); });
  }

  /* ── 1단원 · 연대표 ──────────────────────────────────── */
  var TL = [
    { era: 'ancient', y: '주전 3세기', t: 'LXX 오경', d: '알렉산드리아에서 헬라어로', c: 'ancient' },
    { era: 'ancient', y: '1890', t: 'Strong', d: 'KJV 용어 색인·원어 번호' },
    { era: '20c', y: '1904', t: 'Nestle 1904', d: '영국성서공회 비평본' },
    { era: '20c', y: '1906', t: 'BDB', d: '어근별 히브리어 사전' },
    { era: '20c', y: '1922', t: 'Abbott–Smith', d: 'LXX 대응을 적은 사전' },
    { era: '20c', y: '1933–', t: 'TDNT', d: '키텔 신학사전 시작' },
    { era: '20c', y: '1961', t: 'J. 바의 비판', d: '낱말 연구의 오류 지적' },
    { era: '20c', y: '1977', t: 'BHS · ETCBC', d: '히브리어 본문 완간·연구소 출발' },
    { era: '20c', y: '1988', t: 'Louw–Nida', d: '93개 의미 영역 사전' },
    { era: '20c', y: '1994–2000', t: 'HALOT 영어판', d: '현대 표준 히브리어 사전' },
    { era: '20c', y: '1998', t: '개역개정', d: '대한성서공회' },
    { era: '21c', y: '2000', t: 'BDAG 3판', d: '신약 헬라어 표준 사전' },
    { era: '21c', y: '2001', t: 'ESV', d: '영어 본질적 직역' },
    { era: '21c', y: '2010', t: 'SBLGNT', d: '무료 공개 비평본' },
    { era: '21c', y: '2012', t: 'NA28', d: '학계 표준 비평본' },
    { era: '21c', y: '2021', t: 'BHSA 2021', d: 'ETCBC 데이터 판' },
    { era: '21c', y: '2020년대', t: 'MACULA', d: '신·구약 공개 언어 데이터' }
  ];
  var tlEra = 'all';
  function renderTL() {
    var box = $('timeline');
    if (!box) return;
    var list = TL.filter(function (x) { return tlEra === 'all' || x.era === tlEra; });
    box.innerHTML = list.map(function (x) {
      return '<div class="tl-item"><span class="tl-year ' + (x.c || '') + '">' + esc(x.y) + '</span>' +
        '<span class="tl-b"><b>' + esc(x.t) + '</b><span>' + esc(x.d) + '</span></span></div>';
    }).join('');
  }
  if ($('tlFilters')) {
    renderTL();
    $('tlFilters').addEventListener('click', function (e) {
      var b = e.target.closest('.f-btn');
      if (!b) return;
      tlEra = b.getAttribute('data-era');
      [].forEach.call($('tlFilters').children, function (c) { c.setAttribute('aria-pressed', String(c === b)); });
      renderTL();
    });
  }

  /* ── 2단원 · 구문 트리 ───────────────────────────────── */
  var TREE = {
    root: { g: 'ἐχάρησαν', k: '기뻐하였다 · 동사 · 부정과거 (서술의 중심)', n: '이 절의 서술 동사입니다. “그들이 기뻐하였다” — 무엇이 중심인지가 구조로 드러납니다.' },
    a: { g: 'ἰδόντες τὸν ἀστέρα', k: '별을 보고 · 분사구', n: '동사에 붙은 분사구로, 기뻐한 때와 이유를 함께 말합니다. 목적어 τὸν ἀστέρα(그 별)를 가집니다.' },
    b: { g: 'χαρὰν μεγάλην', k: '큰 기쁨으로 · 명사 대격 · 부사어', n: '동사와 같은 뿌리(χαρά)의 명사가 대격으로 와 부사어 역할을 합니다. ‘기쁨으로 기뻐하였다’는 동족 대격입니다. — 문서 표기: 명사 · 대격 · 부사어' },
    c: { g: 'σφόδρα', k: '매우 · 부사', n: '정도를 강조하는 부사입니다. 형용사 μεγάλην과 겹쳐 기쁨을 거듭 강조합니다.' }
  };
  var treeInit = false;
  function renderTree() {
    var box = $('tree');
    if (!box || treeInit) return;
    treeInit = true;
    box.innerHTML =
      '<button type="button" class="node root on" data-k="root"><span class="g">ἐχάρησαν</span><span class="k">기뻐하였다 · 동사 · 부정과거</span></button>' +
      '<ul>' +
      '<li><button type="button" class="node" data-k="a"><span class="g">ἰδόντες τὸν ἀστέρα</span><span class="k">별을 보고 · 분사구</span></button></li>' +
      '<li><button type="button" class="node" data-k="b"><span class="g">χαρὰν μεγάλην</span><span class="k">큰 기쁨으로 · 명사 대격 · 부사어</span></button></li>' +
      '<li><button type="button" class="node" data-k="c"><span class="g">σφόδρα</span><span class="k">매우 · 부사</span></button></li>' +
      '</ul>';
    box.addEventListener('click', function (e) {
      var b = e.target.closest('.node');
      if (!b) return;
      var k = b.getAttribute('data-k');
      [].forEach.call(box.querySelectorAll('.node'), function (n) { n.classList.toggle('on', n === b); });
      $('treeNote').innerHTML = '<b>' + esc(TREE[k].g) + '</b> — ' + esc(TREE[k].k) + '. ' + esc(TREE[k].n);
    });
  }
  renderTree();

  /* ── 3단원 · Louw–Nida 뜻의 방 ───────────────────────── */
  var ROOMS = [
    { n: '56', t: '법정 · 재판', d: 'κρίνω — 재판과 정죄', c: '48 + 40회',
      items: [{ w: 'κρίνω', m: '정죄', c: '56.30', n: '48회' }, { w: 'κρίνω', m: '재판', c: '56.20', n: '40회' }],
      note: '같은 낱말이 법정의 방에서 ‘정죄’와 ‘재판’ 두 항목으로 나뉩니다.' },
    { n: '30', t: '생각', d: 'κρίνω — 결점과 평가', c: '16 + 7회',
      items: [{ w: 'κρίνω', m: '결점', c: '30.75', n: '16회' }, { w: 'κρίνω', m: '평가', c: '30.108', n: '7회' }],
      note: '판단은 법정 밖에서도 일어납니다. 이 방에서는 ‘결점을 짚다·평가하다’입니다.' },
    { n: '37', t: '다스림', d: 'κρίνω — 다스리다', c: '4회',
      items: [{ w: 'κρίνω', m: '다스리다', c: '37.49', n: '4회' }],
      note: '사사 시대의 ‘다스리다’가 이 방에 들어갑니다. 재판과 다스림이 한 낱말에 겹칩니다.' },
    { n: '25', t: '태도와 감정', d: 'χαρά — 기쁨', c: '54 + 6회',
      items: [{ w: 'χαρά', m: '기쁨', c: '25.123', n: '54회' }, { w: 'χαρά', m: '기쁨의 이유', c: '25.124', n: '6회' }],
      note: '‘기쁨’과 ‘기쁨의 이유’가 다른 항목으로 나뉘어 있습니다. 문맥이 어느 쪽인지 가립니다.' },
    { n: '33', t: '의사소통', d: 'εὐαγγέλιον — 좋은 소식', c: '33.217',
      items: [{ w: 'εὐαγγέλιον', m: '좋은 소식', c: '33.217', n: '—' }],
      note: '‘좋은 소식’은 감정의 방이 아니라 의사소통의 방에 있습니다. 전하는 말이라는 뜻입니다.' }
  ];
  var roomIdx = -1;
  function renderRooms() {
    var box = $('rooms');
    if (!box) return;
    box.innerHTML = ROOMS.map(function (r, i) {
      return '<button type="button" class="room" data-i="' + i + '" aria-pressed="false">' +
        '<span class="rn">' + esc(r.n) + '</span><b>' + esc(r.t) + '</b>' +
        '<span>' + esc(r.d) + '</span><span class="rc">' + esc(r.c) + '</span></button>';
    }).join('');
    box.addEventListener('click', function (e) {
      var b = e.target.closest('.room');
      if (!b) return;
      var i = Number(b.getAttribute('data-i'));
      roomIdx = (roomIdx === i) ? -1 : i;
      [].forEach.call(box.children, function (c, k) { c.setAttribute('aria-pressed', String(k === roomIdx)); });
      if (roomIdx < 0) {
        $('roomDetail').innerHTML = '<p class="sub">방을 하나 고르면 그 방에 들어간 낱말과 뜻·회수가 나옵니다.</p>';
        return;
      }
      var r = ROOMS[i];
      $('roomDetail').innerHTML = '<h4>' + esc(r.n) + '번 방 · ' + esc(r.t) + '</h4>' +
        '<ul>' + r.items.map(function (it) {
          return '<li><b><span class="mono">' + esc(it.w) + '</span> — ' + esc(it.m) + '</b><span>' + esc(it.c) + ' · ' + esc(it.n) + '</span></li>';
        }).join('') + '</ul>' +
        '<p class="tiny" style="margin-top:8px">' + esc(r.note) + '</p>';
    });
  }
  renderRooms();

  /* ── 3단원 · LXX 통계 ────────────────────────────────── */
  function statsHTML(rows, total, gold) {
    return rows.map(function (r) {
      var w = Math.max(3, Math.round(r.v / total * 100));
      return '<div class="stat' + (gold ? ' gold' : '') + '">' +
        '<span class="sl">' + esc(r.l) + (r.he ? ' <small>' + esc(r.he) + '</small>' : '') + '</span>' +
        '<span class="st"><span class="sf" style="width:' + w + '%"></span></span>' +
        '<span class="sv">' + r.v + '회' + (r.pct ? ' · ' + r.pct : '') + '</span></div>';
    }).join('');
  }
  if ($('statsKrino')) {
    $('statsKrino').innerHTML = statsHTML([
      { l: '사파트', he: 'שָׁפַט', v: 88 },
      { l: '딘', he: 'דִּין', v: 16 },
      { l: '리브', he: 'רִיב', v: 8 }
    ], 123, false);
    $('statsChara').innerHTML = statsHTML([
      { l: '심하', he: 'שִׂמְחָה', v: 6, pct: '32%' },
      { l: '사손', he: 'שָׂשׂוֹן', v: 4 }
    ], 19, true);
  }

  /* ── 3단원 · 사전 다섯 + SDBH ────────────────────────── */
  var LEXCARDS = [
    { name: 'Strong', year: '1890', kind: 'KJV 용어 색인 + 짧은 원어 사전 · 번호 H1–8674 · G1–5624',
      rows: [['강점', '번호로 본문·사전·번역을 잇는 공통 주소'], ['조심할 점', '뜻풀이가 짧고 오래됨. ‘파생’ 설명은 어원 확인이 아님'], ['원어분석에서', 'G·H 번호, 번역어 짝짓기, 낱말 가족 <span class="g g-est">추정</span>']] },
    { name: 'Abbott–Smith', year: '1922', kind: '신약 헬라어 중사전 (공유 저작물)',
      rows: [['강점', '낱말마다 LXX가 옮긴 히브리어를 기록'], ['조심할 점', '1922년 판이라 이후 연구(BDAG 등)로 보완'], ['원어분석에서', '[in LXX for …] 표기']] },
    { name: 'BDAG', year: '3판 2000', kind: '바우어 계보, 댕커 편 — 신약·초기 기독교 문헌 사전',
      rows: [['강점', '신약 헬라어의 표준 학술 사전'], ['조심할 점', '값이 비싸고 전문적. 항목 안의 뜻 구분도 해석'], ['원어분석에서', '최종 뜻 확인 권장']] },
    { name: 'HALOT · BDB', year: '1994–2000 · 1906', kind: '쾰러–바움가르트너 계열 / 브라운–드라이버–브릭스',
      rows: [['강점', 'HALOT은 현대 표준, BDB는 어근별 정리의 고전'], ['조심할 점', 'BDB의 비교 언어학은 오래됨'], ['원어분석에서', '구약 낱말 뜻 확인 권장']] },
    { name: 'TDNT', year: '1933 시작', kind: '키텔 편 신약 낱말 신학사전(10권)',
      rows: [['강점', '낱말의 배경·용례를 방대하게 모음'], ['조심할 점', 'J. 바(1961)가 낱말과 개념을 섞는 방법을 비판 <span class="g g-prob">개연성 높음</span>'], ['원어분석에서', '배경 참고, 결론은 신중히']] },
    { name: 'SDBH', year: '2000년 시작', kind: '여섯째 — 구약의 Louw–Nida. 성경 히브리어 의미 사전(UBS)',
      rows: [['강점', '비슷한 뜻의 낱말을 뜻의 방으로 묶어 비교'], ['조심할 점', '아직 진행 중인 사전 — 약 90% 수록'], ['원어분석에서', 'MACULA 히브리어의 의미 영역 자료']] }
  ];
  if ($('lexcards')) {
    $('lexcards').innerHTML = LEXCARDS.map(function (c) {
      return '<article class="lexcard"><div class="lh"><b>' + esc(c.name) + '</b><span>' + esc(c.year) + '</span></div>' +
        '<div class="lb"><p class="sub">' + esc(c.kind) + '</p><dl>' +
        c.rows.map(function (r) { return '<dt>' + esc(r[0]) + '</dt><dd>' + r[1] + '</dd>'; }).join('') +
        '</dl></div></article>';
    }).join('') +
      '<p class="tiny" style="margin-top:6px">본문 8쪽은 사전 다섯을, 15쪽 자료 프로필은 SDBH를 더해 여섯을 다룹니다.</p>';
  }

  /* ── 3단원 · 상황별 사전 길잡이 ──────────────────────── */
  var GUIDES = [
    { k: '헬라어 뜻', s: '신약 낱말', h: 'Louw–Nida로 뜻의 방(범위)을 보고 → BDAG로 최종 확인',
      order: ['Louw–Nida에서 이 낱말이 들어간 방과 항목을 봅니다 — 뜻의 범위가 먼저입니다.', 'BDAG에서 그 뜻의 정의와 용례를 확인합니다 — 최종 확인은 학술 사전에서.'],
      care: 'BDAG 항목 안의 뜻 구분도 편집자의 해석입니다. 이 절 문맥에 맞는 하나를 고릅니다.' },
    { k: '히브리어 뜻', s: '구약 낱말', h: 'HALOT로 뜻을 보고 → BDB로 같은 뿌리의 낱말들을 살핌',
      order: ['HALOT에서 알파벳 순으로 항목을 찾아 뜻과 용례를 봅니다.', 'BDB에서 같은 뿌리(어근)의 낱말들을 함께 살펴 낱말 가족의 지형을 봅니다.'],
      care: 'BDB의 비교 언어학 부분은 오래되었습니다. 현대 표준은 HALOT입니다.' },
    { k: '구약 뿌리', s: 'LXX 대응', h: 'Abbott–Smith의 LXX 대응 → 칠십인역 본문에서 직접 확인',
      order: ['Abbott–Smith에서 [in LXX for …] 표기를 봅니다 — 이 헬라어가 어떤 히브리어를 옮겼는지.', '칠십인역 본문에서 그 절을 직접 확인합니다.'],
      care: '번역 습관이지 뜻의 증명이 아닙니다. LXX 통계는 분포와 습관입니다(이견 있음).' },
    { k: '신학 배경', s: '낱말의 자리', h: 'TDNT는 참고만 — 결론은 문맥·주석·신앙고백과 대조',
      order: ['TDNT에서 낱말의 배경과 용례를 참고합니다.', '결론은 문맥·주석·신앙고백과 대조해 정합니다.'],
      care: 'J. 바(1961)가 낱말과 개념을 섞는 방법을 비판했습니다(개연성 높음). 키텔이 1933년 나치당에 가입한 반유대주의자였다는 사실도 함께 기억합니다.' },
    { k: '번호 찾기', s: 'Strong · 25.123', h: 'Strong 번호로 본문·사전·역본을 연결',
      order: ['Strong 번호(G/H)로 본문·사전·역본을 잇습니다.', 'Louw–Nida 번호(예 25.123)로 의미 영역을 확인합니다.'],
      care: 'Strong 번호의 짧은 풀이로 설교하지 않고 학술 사전(BDAG·HALOT)으로 확인합니다.' }
  ];
  var guideIdx = -1;
  function renderGuides() {
    var box = $('guides');
    if (!box) return;
    box.innerHTML = GUIDES.map(function (g, i) {
      return '<button type="button" class="guide-btn" data-i="' + i + '" aria-pressed="false">' +
        '<span class="gi">' + esc(g.k) + '</span><span class="gs">' + esc(g.s) + '</span></button>';
    }).join('');
    box.addEventListener('click', function (e) {
      var b = e.target.closest('.guide-btn');
      if (!b) return;
      var i = Number(b.getAttribute('data-i'));
      guideIdx = (guideIdx === i) ? -1 : i;
      [].forEach.call(box.children, function (c, k) { c.setAttribute('aria-pressed', String(k === guideIdx)); });
      if (guideIdx < 0) { $('guideDetail').innerHTML = '<p class="sub">상황을 하나 누르면 먼저 볼 사전과 주의점이 나옵니다.</p>'; return; }
      var g = GUIDES[i];
      $('guideDetail').innerHTML = '<h4>' + esc(g.k) + ' — ' + esc(g.h) + '</h4>' +
        '<div class="gd-row"><span class="gd-lab">순서</span><div>' + g.order.map(function (o) { return '<p>· ' + esc(o) + '</p>'; }).join('') + '</div></div>' +
        '<div class="gd-row"><span class="gd-lab">주의</span><div><p>' + esc(g.care) + '</p></div></div>';
    });
  }
  renderGuides();

  /* ── 4단원 · 한 줄 해부기 ────────────────────────────── */
  var ANAT = [
    { top: 'χαρά · G5479', sub: 'Strong 번호', val: '낱말의 주소',
      src: '출처 — Strong(1890) 번호 체계. G = 헬라어(Greek), H = 히브리어(Hebrew).',
      read: '숫자는 알파벳 순서의 일련번호입니다. 본문·사전·역본을 잇는 공통 주소로 씁니다.',
      care: '번호는 주소일 뿐 뜻이 아닙니다. 번호의 짧은 풀이로 설교하지 않고 학술 사전으로 확인합니다.' },
    { top: '59회 · 19권 · 57절', sub: 'MACULA · Nestle 1904', val: '신약 전체 용례',
      src: '출처 — MACULA(Greek) 용례 수, 본문은 Nestle 1904.',
      read: '회·권·절 세는 단위를 구분해 읽습니다. 19권 = 신약 27권 가운데 이 낱말이 나오는 책 수.',
      care: '용례 수는 어느 본문(판본)을 셌는지에 따라 달라집니다.' },
    { top: '명사 · 대격 · 부사어', sub: 'MACULA 구문 트리', val: '이 절에서의 역할',
      src: '출처 — MACULA 구문 트리(마 2:10).',
      read: '형태(명사·대격)와 역할(부사어)을 나눠 읽습니다. 형태가 곧 역할은 아닙니다.',
      care: '구문 분석도 분석자의 판단입니다. 중요한 곳은 문법서·주석으로 대조합니다.' },
    { top: '25.123', sub: 'Louw–Nida', val: '‘태도와 감정’의 기쁨',
      src: '출처 — Louw–Nida(1988), 25번 의미 영역의 123번 항목.',
      read: '앞 숫자 = 의미 영역(25 태도와 감정), 뒤 숫자 = 그 방 안의 항목 번호.',
      care: '어느 방에 넣을지는 편집자의 해석입니다. 같은 낱말도 문맥에 따라 다른 방에 들어갑니다.' },
    { top: 'LXX 19회 · 심하 32%', sub: '칠십인역 통계', val: '구약 뿌리',
      src: '출처 — 칠십인역 통계(LXX). 심하 = שִׂמְחָה.',
      read: 'LXX가 어떤 히브리어를 옮겼는지 세는 숫자입니다. 19회 가운데 심하가 32%.',
      care: '번역자의 번역 습관을 셈 숫자입니다. 낱말의 뜻은 본문 문맥이 정합니다(이견 있음).' },
    { top: '21가지', sub: '개역개정 짝짓기', val: '우리말 번역어',
      src: '출처 — 개역개정 번역어 짝짓기(21가지).',
      read: '한 원어가 여러 우리말로 옮겨진 결과입니다. 역본마다 다릅니다.',
      care: '개역개정+ · KJV+ 같은 Strong 역본 표기를 확인하고, 번역어를 원어의 뜻으로 되돌려 읽지 않습니다.' }
  ];
  var anatIdx = 0;
  function renderAnat(i) {
    var box = $('anatomy'), det = $('anatDetail');
    if (!box) return;
    anatIdx = i;
    box.innerHTML = ANAT.map(function (a, k) {
      return '<button type="button" class="cell" data-i="' + k + '" aria-pressed="' + (k === i) + '">' +
        '<span class="cg">' + esc(a.top) + '</span><span class="cn2">' + esc(a.sub) + '</span>' +
        '<span class="cv">' + esc(a.val) + '</span></button>';
    }).join('');
    var a = ANAT[i];
    det.innerHTML = '<div class="ad-top"><h4>' + esc(a.top) + '</h4><span class="g g-sec" style="background:var(--ivory-2);color:var(--ink-2);border-color:var(--rule)">' + esc(a.sub) + '</span></div>' +
      '<p class="ad-src">' + esc(a.src) + '</p>' +
      '<div class="ad-row"><span class="ad-lab">읽는 법</span><span>' + esc(a.read) + '</span></div>' +
      '<div class="ad-row"><span class="ad-lab">주의</span><span>' + esc(a.care) + '</span></div>';
  }
  if ($('anatomy')) {
    $('anatomy').addEventListener('click', function (e) {
      var b = e.target.closest('.cell');
      if (b) renderAnat(Number(b.getAttribute('data-i')));
    });
    renderAnat(0);
  }

  /* ── 4단원 · 여섯 함정 ───────────────────────────────── */
  var TRAPS = [
    { t: '어근 오류', q: '뿌리의 뜻이 낱말의 뜻은 아닙니다',
      d: '뿌리의 뜻이 늘 그 낱말의 뜻은 아닙니다. 쓰임과 문맥이 뜻을 정합니다.',
      ck: '이 뜻을 어원에서 가져왔나, 용례에서 가져왔나?' },
    { t: '시대착오', q: '뒤 시대의 뜻을 읽어 넣지 않습니다',
      d: '뒤 시대의 뜻을 읽어 넣지 않습니다. δύναμις ≠ 다이너마이트.',
      ck: '이 뜻이 그 시대 문헌에 실제로 있나?' },
    { t: '모든 뜻 한꺼번에', q: '한 절에 사전의 뜻을 다 넣지 않습니다',
      d: '사전의 뜻을 한 절에 다 넣지 않습니다. 한 곳에선 보통 한 뜻입니다.',
      ck: '한 절에 뜻을 몇 개나 넣었나?' },
    { t: '통계 = 뜻?', q: '용례 수는 분포와 습관입니다',
      d: '용례 수와 LXX 대응은 분포와 습관입니다. 결론은 본문이 냅니다.',
      ck: '숫자에서 결론을 만들어 내지 않았나?' },
    { t: '낱말 = 개념?', q: '한 낱말에 신학 전체를 싣지 않습니다',
      d: '한 낱말에 신학 전체를 싣지 않습니다. 교리는 문장과 문맥에서 나옵니다.',
      ck: '낱말 하나에 교리를 얹지 않았나?' },
    { t: '번호 = 정의?', q: 'Strong 풀이로 설교하지 않습니다',
      d: 'Strong 번호의 짧은 풀이로 설교하지 않고 학술 사전으로 확인합니다.',
      ck: 'BDAG·HALOT까지 확인했나?' }
  ];
  var checked = {};
  function renderTraps() {
    var box = $('traps');
    if (!box) return;
    box.innerHTML = TRAPS.map(function (t, i) {
      return '<div class="trap" data-i="' + i + '">' +
        '<button type="button" class="trap-h" aria-expanded="false" aria-controls="tb' + i + '">' +
        '<span class="tn">' + (i + 1) + '</span>' +
        '<span><b>' + esc(t.t) + '</b><span class="tq">' + esc(t.q) + '</span></span>' +
        '<span class="caret" aria-hidden="true">▾</span></button>' +
        '<div class="trap-b" id="tb' + i + '">' +
        '<p>' + esc(t.d) + '</p>' +
        '<label class="check"><input type="checkbox" data-ck="' + i + '"><span>점검 질문 — ' + esc(t.ck) + '</span></label>' +
        '</div></div>';
    }).join('');
    box.addEventListener('click', function (e) {
      var h = e.target.closest('.trap-h');
      if (h) {
        var card = h.parentNode;
        var open = card.classList.toggle('open');
        h.setAttribute('aria-expanded', String(open));
        return;
      }
    });
    box.addEventListener('change', function (e) {
      var c = e.target.closest('input[data-ck]');
      if (!c) return;
      var k = c.getAttribute('data-ck');
      if (c.checked) checked[k] = 1; else delete checked[k];
      var n = Object.keys(checked).length;
      $('trapCount').innerHTML = '점검한 함정 <b>' + n + '</b> / 6';
      if (n === 6) toast('여섯 함정을 모두 점검했습니다');
    });
  }
  renderTraps();

  /* ── 5단원 · 자료 프로필 ─────────────────────────────── */
  var PROFILES = [
    { n: 'LXX', sub: '칠십인역', en: 'Septuagint — 라틴어 septuaginta ‘칠십’. LXX는 로마 숫자 70', type: 'doc', icon: 'LXX',
      rows: [
        ['만든 이', '알렉산드리아의 헬라어권 유대인 번역자들(72명 전설은 「아리스테아스의 편지」)'],
        ['언제', '오경 주전 3세기 중엽, 나머지 책 주전 2세기 이후', 'sec'],
        ['왜', '히브리어보다 헬라어가 익숙한 디아스포라 공동체가 성경을 읽게 하려고'],
        ['자리', '신약 저자들이 낱말과 인용에 활용. 히브리 본문 연구의 중요한 증인'],
        ['오늘의 판', '휴대판 Rahlfs–Hanhart, 비평판 괴팅겐 칠십인역']
      ],
      note: '개혁주의는 영감된 규범 본문을 히브리어 원문으로 보고(WCF 1.8), LXX는 귀한 번역 증인으로 씁니다.' },
    { n: 'CATSS', sub: '칠십인역 연구 전산 도구', en: 'Computer Assisted Tools for Septuagint Studies', type: 'dat', icon: 'CATSS',
      rows: [
        ['만든 이', '에마누엘 토브(히브리대) · 로버트 크래프트(펜실베이니아대) 공동 책임'],
        ['언제', '1980년대 시작, 성서학회(SBL)의 지지', 'sec'],
        ['왜', '칠십인역 사전을 만들기 위해 ① 히브리어–헬라어 행렬 정렬 ② 헬라어 형태 분석 ③ 이문 수집'],
        ['자리', '‘이 헬라어는 어떤 히브리어를 옮겼나’를 셀 때 쓰는 대표적 기초 자료'],
        ['원어분석', 'PDF의 ‘LXX 통계’가 어느 정렬 데이터를 썼는지는 PDF에 이름이 없어 확인이 필요합니다', 'est']
      ] },
    { n: 'Nestle 1904', sub: '네슬레 1904년판', en: 'Ἡ Καινὴ Διαθήκη — 영국성서공회(BFBS) 판, 네슬레 4판(1903) 본문', type: 'doc', icon: 'N1904',
      rows: [
        ['만든 이', '에버하르트 네슬레(독일 마울브론), 처음 판은 1898년 뷔르템베르크 성서공회'],
        ['방법', '티셴도르프(1869–72) · 웨스트코트–호트(1881) · 바이스(1894–1900) 세 판 가운데 두 판이 상이 따르는 읽기를 택함', 'sec'],
        ['왜', '19세기 비평본들의 합의 본문을 손쉽게 제공. 영국성서공회가 공인 본문(TR) 대신 채택'],
        ['자리', 'NA27과 약 700곳 차이로 알려짐(개연성 높음). 저작권이 끝나 디지털 연구의 바탕이 됨', 'prob'],
        ['원어분석', 'MACULA 헬라어의 기본 본문 — 용례 수의 바탕']
      ] },
    { n: 'NA28 · UBS5', sub: '네슬레–알란트 28판', en: 'Novum Testamentum Graece, 28판(2012) · The Greek New Testament 5판', type: 'doc', icon: 'NA28',
      rows: [
        ['만든 이', '뮌스터 신약본문연구소(INTF), 바바라 알란트 등 편집 · 독일성서공회(DBG) 발행'],
        ['왜', '현존 사본·역본·교부 인용을 모은 비평 장치로 원문을 제공. UBS5는 같은 본문에 번역자용 장치'],
        ['자리', '학계와 성경 번역이 함께 쓰는 표준 비평본', 'sec'],
        ['쓰는 때', '본문 차이(이문)를 확인하고 학술 인용할 때'],
        ['원어분석', '사용자 소장 PDF를 쪽 그림으로 보여 대조']
      ] },
    { n: 'SBLGNT', sub: '성서학회판 헬라어 신약', en: 'The Greek New Testament: SBL Edition (2010)', type: 'doc', icon: 'SBLGNT',
      rows: [
        ['만든 이', '마이클 W. 홈스 편집 · 성서학회(SBL)와 Logos 성경 소프트웨어'],
        ['왜', '누구나 무료로 쓰고 나눌 수 있는 믿을 만한 비평본이 없어서. 웨스트코트–호트·트레겔레스 등 네 판을 기준으로 대조'],
        ['자리', '학계에서 널리 인용되는 현대 비평본, CC BY 4.0'],
        ['원어분석', '네슬레 1904와 읽기가 다른 절을 함께 표시']
      ] },
    { n: '레닌그라드 사본 · BHS · WLC', sub: '사본과 히브리어 성경', en: 'Codex Leningradensis · Biblia Hebraica Stuttgartensia · Westminster Leningrad Codex', type: 'doc', icon: 'BHS',
      rows: [
        ['사본', '주후 1008년경, 완전하게 남은 가장 오래된 마소라 사본. 1937년부터 ‘비블리아 헤브라이카’의 기본 본문'],
        ['BHS', '슈투트가르트 히브리어 성경 — 엘리거·루돌프 편, 1977 완간, 5판 1997(독일성서공회)'],
        ['WLC', '웨스트민스터 신학교(WTS) J. 앨런 그로브스가 1987년 첫 판을 낸 전자 본문, 그로브스 센터 관리(4.20판, 2016)'],
        ['원어분석', 'BHSA는 BHS 위에, MACULA 히브리어는 WLC 위에 분석을 붙임']
      ] },
    { n: 'ETCBC · BHSA', sub: '암스테르담 히브리어 성경 데이터베이스', en: 'ETCBC = Eep Talstra Centre for Bible and Computer · BHSA = Biblia Hebraica Stuttgartensia Amstelodamensis · VU = Vrije Universiteit Amsterdam', type: 'dat', icon: 'ETCBC',
      rows: [
        ['만든 이', '1977년 암스테르담 자유대학교의 ‘정보학 연구회’(WIVU, Werkgroep Informatica Vrije Universiteit)를 에프 탈스트라가 이끌며 시작 → 2013년 그의 이름을 딴 ETCBC로 개명. 지금은 비도 판 퀴르슨 등이 이끌', 'sec'],
        ['왜', '히브리어 성경의 낱말·구·절·문장 관계를 층층이 기록해, 해석보다 먼저 ‘본문에 보이는 형태’를 정확히 분석하려고(형태에서 기능으로)'],
        ['자리', '40년 넘게 쌓인 계산 언어학적 구약 연구의 대표 데이터. 디르크 루르다의 Text-Fabric · SHEBANQ로 공개. 이용 조건 CC BY-NC 4.0(비영리)'],
        ['원어분석', '구약 낱말의 용례 수·권수·어간(피엘·니팔 등) 통계. 장절은 개역개정 번호로 환산']
      ] },
    { n: 'MACULA', sub: '신·구약 언어 데이터 묶음 (Clear Bible · Biblica)', en: 'MACULA Greek / Hebrew Linguistic Datasets', type: 'dat', icon: 'MACULA',
      rows: [
        ['만든 이', '미국의 Clear Bible, Inc.(옛 Global Bible Initiative 2014–2020, 그 전 Asia Bible Society)가 만들고 Biblica와 함께 발행. 팀 책임자는 조너선 로비(전 Paratext 프로그램 관리자)'],
        ['헬라어', 'Nestle 1904(전사 디에고 산토스, 형태 올리크 산보로그–페테르센) + SBLGNT + Clear 구문 트리 + 영어 낱말풀이(Berean Study Bible) + 의미 영역(UBS MARBLE, Louw–Nida) + 의미역 + 지시 대상'],
        ['히브리어', 'WLC(사본) + OSHB 형태 분석 + Clear · 그로브스 센터 구문 트리 + 의미(SDBH) + Cherith 낱말풀이'],
        ['왜', '번역 컨설턴트가 각 언어 번역을 원문과 대조하도록, 흩어진 여러 분석을 한 나무(트리)로 묶으려고. 형식: TEI · nodes · lowfat XML, TSV'],
        ['자리', '공개 데이터 가운데 가장 깊은 층으로 평가(개연성 높음). CC BY 4.0, 다만 UBS 의미 영역 자료는 별도 허가 조건', 'prob'],
        ['원어분석', '59회 · 19권 같은 용례 수, 격 · 문법 역할, Louw–Nida 번호']
      ],
      note: '이름 풀이 — ‘MACULA’를 약어로 푼 공식 설명은 찾지 못했습니다. 라틴어 macula는 ‘점·표시’라는 뜻에서, 낱말마다 표시를 붙인 데이터라는 이름으로 보입니다 (추정).' },
    { n: 'Louw–Nida', sub: '의미 영역 신약 헬라어–영어 사전', en: 'Greek-English Lexicon of the New Testament Based on Semantic Domains · L&N · LN', type: 'lex', icon: 'L–N',
      rows: [
        ['엮은 이', '요하네스 P. 로우(1932–2011, 남아공 프리토리아대학 헬라어 교수)와 유진 A. 나이다(1914–2011, 미국성서공회·세계성서공회연합회 번역 컨설턴트). 론달 스미스·캐런 먼슨 참여', ''],
        ['펴낸 곳', '세계성서공회연합회(UBS), 뉴욕 1988, 2권(1권 영역별 본문 · 2권 색인), 2판 1989', 'sec'],
        ['규모', 'UBS 헬라어 신약의 본문과 장치에 나오는 낱말 약 5,000개, 뜻 25,000여 개를 93개 의미 영역에 배치'],
        ['왜', '기존 사전은 ‘번역어 목록’에 그쳐 뜻의 경계를 보여 주지 못한다는 판단 → 번역자가 뜻 정의(설명)로 이해하고, 같은 방의 비슷한 낱말과 비교하도록'],
        ['신학계', '나이다의 ‘동적 등가’ 번역 이론은 ESV 문서 위원회 등 ‘본질적 직역’ 진영이 비판. 뜻을 가르는 도구로 쓰되 번역 철학까지 받아들이는 것은 아닙니다', 'prob'],
        ['오늘', '2019년 UBS가 개정해 SDGNT로 공개(CC BY-SA 4.0). MACULA가 신약 낱말마다 이 번호를 붙여 원어분석 PDF에 싣습니다']
      ] },
    { n: 'BDAG', sub: '바우어–댕커 헬라어 사전', en: 'A Greek-English Lexicon of the New Testament and Other Early Christian Literature, 3판 2000', type: 'lex', icon: 'BDAG',
      rows: [
        ['약어', 'B(바우어) · D(댕커) · A(아른트) · G(깅리치)'],
        ['계보', '발터 바우어의 독일어 사전 → BAG 1957 → BAGD 1979 → BDAG 2000(F. W. 댕커 단독 편집), 시카고대학교 출판부'],
        ['자리', '신약·초기 기독교 문헌 헬라어의 표준 학술 사전', 'sec'],
        ['쓰는 때', '설교·논문에서 낱말 뜻을 최종 확인할 때']
      ] },
    { n: 'HALOT', sub: '쾰러–바움가르트너 히브리어 사전', en: 'The Hebrew and Aramaic Lexicon of the Old Testament', type: 'lex', icon: 'HALOT',
      rows: [
        ['엮은 이', '루트비히 쾰러 · 발터 바움가르트너(이후 J. J. 슈템) — 독일어판 1953 초판'],
        ['영어판', '1994–2000, 5권(5권은 아람어) · 2001 2권 연구판'],
        ['특징', '어근순이 아닌 알파벳순, 사마리아 오경 · 사해 사본 · LXX 등 참조'],
        ['자리', '성경 히브리어의 현대 표준 사전, BDB를 부분적으로 대체', 'sec']
      ] },
    { n: 'BDB', sub: '브라운–드라이버–브릭스', en: 'A Hebrew and English Lexicon of the Old Testament (1906)', type: 'lex', icon: 'BDB',
      rows: [
        ['엮은 이', '프랜시스 브라운 · S. R. 드라이버 · 찰스 A. 브릭스 — 게제니우스 사전을 바탕으로'],
        ['특징', '낱말을 어근별로 묶음 — 같은 뿌리의 낱말을 한눈에'],
        ['자리', '100년 넘게 쓰인 고전. 비교 언어학 부분은 오래되어 HALOT로 보완']
      ] },
    { n: 'Strong', sub: '스트롱 용어 색인 · 스트롱 번호', en: 'The Exhaustive Concordance of the Bible (1890)', type: 'lex', icon: 'Strong',
      rows: [
        ['엮은 이', '제임스 스트롱(1822–1894, 드루 신학교 교수)과 동역자들, 35년 작업'],
        ['무엇', 'KJV의 모든 낱말이 나오는 곳을 찾는 색인 + 히브리어 · 헬라어 소사전. 원어 번호 H1–8674, G1–5624'],
        ['왜', '원어를 모르는 독자도 번호로 원어를 찾아가도록'],
        ['자리', '지금도 연결 번호의 사실상 표준 (확실). 뜻풀이는 짧아 학술 사전으로 확인'],
      ] },
    { n: 'Abbott–Smith', sub: '에벳–스미스 신약 헬라어 사전', en: 'A Manual Greek Lexicon of the New Testament (1922)', type: 'lex', icon: 'A–S',
      rows: [
        ['엮은 이', '조지 에벳–스미스 — 캐나다 몬트리올 성공회 신학교 · 맥길대학교 교수'],
        ['특징', '웨스트코트–호트 본문 기준, 파피루스 연구 반영, 낱말마다 LXX가 옮긴 히브리어 기록'],
        ['자리', '간결하고 정확한 중사전으로 오래 사랑받음. 공유 저작물이라 디지털(TEI)로 공개']
      ] },
    { n: 'TDNT', sub: '키텔 신약 신학사전', en: 'Theological Dictionary of the New Testament ↔ 독일어 ThWNT', type: 'lex', icon: 'TDNT',
      rows: [
        ['엮은 이', '게르하르트 키텔 → 게르하르트 프리드리히(독일 1933–1979) · 영어 번역 G. W. 브로밀리(1964–76, 10권) · 1985 한 권 축약판'],
        ['자리', '낱말의 배경을 방대하게 모은 영향력 큰 사전. J. 바(1961)가 낱말과 개념을 섞는 방법을 비판', 'prob'],
        ['쓰는 때', '배경 참고용, 결론은 문맥과 학술 사전으로']
      ],
      note: '키텔이 1933년 나치당에 가입한 반유대주의자였다는 사실도 함께 기억합니다.' },
    { n: 'SDBH', sub: '성경 히브리어 의미 사전', en: 'Semantic Dictionary of Biblical Hebrew', type: 'lex', icon: 'SDBH',
      rows: [
        ['엮은 이', '레이니어 더 블루야 편집(에이누 윌리 더 루야 등), 세계성서공회연합회(UBS) 주관, 2000년 시작'],
        ['무엇', 'Louw–Nida의 구약판 같은 의미 영역 사전, 약 90% 수록하고 계속 진행'],
        ['자리', '번역자를 위한 공개 사전(CC BY-SA 4.0). MACULA 히브리어의 의미 자료']
      ] }
  ];

  var pType = 'all', pQuery = '';
  function pTypeLabel(t) { return t === 'lex' ? '사전' : '본문·데이터'; }
  function renderProfiles() {
    var grid = $('pgrid');
    if (!grid) return;
    var q = pQuery.trim().toLowerCase();
    var list = PROFILES.filter(function (p) {
      if (pType !== 'all' && (pType === 'lex' ? p.type !== 'lex' : p.type === 'lex')) return false;
      if (!q) return true;
      var hay = (p.n + ' ' + p.sub + ' ' + p.en + ' ' + p.rows.map(function (r) { return r[0] + ' ' + r[1]; }).join(' ') + ' ' + (p.note || '')).toLowerCase();
      return hay.indexOf(q) !== -1;
    });
    grid.innerHTML = list.map(function (p) {
      var cls = p.type === 'lex' ? 'lex' : 'doc';
      var iconCls = p.type === 'lex' ? 'lex' : (p.icon === 'CATSS' || p.icon === 'ETCBC' || p.icon === 'MACULA' ? 'dat' : 'doc');
      return '<article class="pcard">' +
        '<div class="pico ' + iconCls + '">' + esc(p.icon) + '</div>' +
        '<div class="pb"><span class="ptype ' + cls + '">' + pTypeLabel(p.type) + '</span>' +
        '<h4>' + esc(p.n) + '</h4>' +
        '<p class="pen" style="font-size:.78rem;color:var(--ink-2);margin-top:2px">' + esc(p.sub) + '</p>' +
        '<p class="pen">' + esc(p.en) + '</p>' +
        '<dl>' + p.rows.map(function (r) {
          return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + (r[2] && GBADGE[r[2]] ? ' ' + GBADGE[r[2]] : '') + '</dd>';
        }).join('') + '</dl>' +
        (p.note ? '<p class="pnote">' + esc(p.note) + '</p>' : '') +
        '</div></article>';
    }).join('');
    $('pCount').innerHTML = '전체 <b>' + PROFILES.length + '</b>종 가운데 <b>' + list.length + '</b>종' +
      (pType === 'all' ? ' · 본문·데이터 8종 · 사전 8종' : ' · ' + pTypeLabel(pType));
    $('pEmpty').style.display = list.length ? 'none' : 'block';
  }
  if ($('pgrid')) {
    renderProfiles();
    $('pFilters').addEventListener('click', function (e) {
      var b = e.target.closest('.f-btn');
      if (!b) return;
      pType = b.getAttribute('data-type');
      [].forEach.call($('pFilters').children, function (c) { c.setAttribute('aria-pressed', String(c === b)); });
      renderProfiles();
    });
    $('pSearch').addEventListener('input', function (e) { pQuery = e.target.value; renderProfiles(); });
  }

  /* ── 6단원 · 라이선스 / 기호 ─────────────────────────── */
  var LIC = [
    { k: 'Public Domain', t: '공유 저작물', d: '저작권이 끝나 누구나 자유롭게.', ex: '예: Strong · BDB · Abbott–Smith · Nestle 1904' },
    { k: 'CC BY 4.0', t: 'Attribution', d: '출처만 밝히면 고쳐 쓰기 · 상업 이용 가능.', ex: '예: MACULA · SBLGNT' },
    { k: 'CC BY-SA 4.0', t: 'ShareAlike', d: '출처 + 같은 조건으로 공유.', ex: '예: UBS의 SDBH · SDGNT 공개판' },
    { k: 'CC BY-NC 4.0', t: 'NonCommercial', d: '출처 + 비영리만.', ex: '예: ETCBC BHSA' },
    { k: 'CC BY-NC-ND', t: 'NoDerivatives', d: '비영리 + 고치지 않고.', ex: '예: WLC 4.20의 한 배포판 표기 (판마다 다름)' }
  ];
  if ($('lic')) {
    $('lic').innerHTML = LIC.map(function (l) {
      return '<div class="lic-c"><span class="lk">' + esc(l.k) + '</span><b>' + esc(l.t) + '</b><p>' + esc(l.d) + '</p><p class="ex">' + esc(l.ex) + '</p></div>';
    }).join('');
  }

  var CODES = [
    { c: 'G5479 · H8199', k: 'STRONG', d: 'G = 헬라어(Greek), H = 히브리어(Hebrew) 스트롱 번호. 숫자는 알파벳 순서의 일련번호입니다.' },
    { c: '25.123', k: 'LOUW–NIDA', d: '앞 숫자 = 의미 영역(25 태도와 감정), 뒤 숫자 = 그 방 안의 항목 번호.' },
    { c: '4QSamᵃ', k: '사해 사본', d: '쿰란 제4동굴(4Q)에서 나온 사무엘서(Sam) 사본 가운데 a본. 삼하 13:39 본문 비교에 쓰입니다.' },
    { c: '개역개정+ · KJV+', k: 'STRONG 역본', d: '낱말마다 스트롱 번호를 붙인 역본. 원어와 우리말 번역어를 짝지을 때 씁니다.' }
  ];
  if ($('codes')) {
    $('codes').innerHTML = CODES.map(function (c) {
      return '<div class="code-c"><span class="cd">' + esc(c.c) + '</span><span class="ck">' + esc(c.k) + '</span><p>' + esc(c.d) + '</p></div>';
    }).join('');
  }

  /* ── 6단원 · 약어·용어 색인 ─────────────────────────── */
  var GLOSS = [
    { n: 'Abbott–Smith', f: 'A Manual Greek Lexicon of the New Testament', d: '에벳–스미스 신약 헬라어 사전(1922). 캐나다 학자, LXX 대응 기록', p: [6, 14] },
    { n: 'ABS', f: 'American Bible Society', d: '미국성서공회. 나이다가 일한 곳', p: [14] },
    { n: 'BAG · BAGD', f: 'Bauer–Arndt–Gingrich (–Danker)', d: 'BDAG의 앞선 판(1957 · 1979)', p: [14] },
    { n: 'BDAG', f: 'Bauer–Danker–Arndt–Gingrich, A Greek-English Lexicon of the NT and Other Early Christian Literature', k: '판단 뜻 사전', d: '신약 헬라어 표준 사전, 3판 2000', p: [6, 14] },
    { n: 'BDB', f: 'Brown–Driver–Briggs, A Hebrew and English Lexicon of the OT', k: '구약 어근 히브리어', d: '어근별 히브리어 사전(1906)', p: [6, 14] },
    { n: 'BFBS', f: 'British and Foreign Bible Society', d: '영국성서공회. Nestle 1904 발행', p: [11] },
    { n: 'BHS', f: 'Biblia Hebraica Stuttgartensia', d: '슈투트가르트 히브리어 성경, 레닌그라드 사본 본문(1977, 5판 1997)', p: [4, 11] },
    { n: 'BHSA', f: 'Biblia Hebraica Stuttgartensia Amstelodamensis', d: 'BHS 암스테르담판 — ETCBC의 히브리어 성경 데이터베이스', p: [4, 11, 17] },
    { n: 'BHQ', f: 'Biblia Hebraica Quinta', d: 'BHS를 잇는 새 비평판(5판), 출간 진행 중', p: [] },
    { n: 'CATSS', f: 'Computer Assisted Tools for Septuagint Studies', d: '칠십인역 연구 전산 도구. 히브리어–헬라어 정렬(토브·크래프트)', p: [11] },
    { n: 'CC BY · BY-SA · BY-NC · BY-NC-ND', f: 'Creative Commons Attribution / ShareAlike / NonCommercial / NoDerivatives', d: '크리에이티브 커먼즈 이용 조건: 출처 표시 / 같은 조건 공유 / 비영리 / 변경 금지', p: [17] },
    { n: 'DBG', f: 'Deutsche Bibelgesellschaft', d: '독일성서공회. NA28 · BHS 발행', p: [11] },
    { n: 'ESV', f: 'English Standard Version', k: '번역 영어', d: '영어 표준역(2001, Crossway). ‘본질적 직역’을 표방', p: [1] },
    { n: 'ETCBC', f: 'Eep Talstra Centre for Bible and Computer', d: '에프 탈스트라 성경·컴퓨터 연구소(암스테르담 자유대, 1977 WIVU → 2013 개명)', p: [4, 11, 17] },
    { n: 'G · H 번호', f: "Greek / Hebrew Strong's number", d: '스트롱 헬라어·히브리어 번호(예 G5479, H8199)', p: [1, 17] },
    { n: 'HALOT', f: 'The Hebrew and Aramaic Lexicon of the Old Testament', k: '구약 히브리어 사전', d: '쾰러–바움가르트너 히브리어·아람어 사전. 현대 표준(영어판 1994–2000)', p: [6, 14] },
    { n: 'HC', f: 'Heidelberg Catechism', d: '하이델베르크 요리문답(1563, 129문)', p: [17] },
    { n: 'INTF', f: 'Institut für Neutestamentliche Textforschung', d: '뮌스터 신약본문연구소. NA28 편집', p: [11] },
    { n: 'JETS', f: 'Journal of the Evangelical Theological Society', d: '복음주의신학회 학술지', p: [14] },
    { n: 'KJV', f: 'King James Version', d: '흠정역(1611). 스트롱 색인의 기준 역본', p: [14] },
    { n: 'L–N · LN · L&N', f: 'Louw–Nida, Greek-English Lexicon of the NT Based on Semantic Domains', k: '판단 뜻 의미 영역', d: '의미 영역 신약 사전(1988, UBS). 사전이며 단어가 아님', p: [1, 6, 14] },
    { n: 'LXX', f: 'Septuagint', k: '구약 뿌리 번역 칠십인역', d: '칠십인역. 구약의 가장 오래된 헬라어 번역', p: [1, 6, 11] },
    { n: 'MACULA', f: 'MACULA Greek / Hebrew Linguistic Datasets', k: '문법 구문 데이터', d: 'Clear Bible의 신·구약 언어 데이터. 약어 풀이는 공식 확인 안 됨(라틴어 ‘점·표시’) — 추정', p: [1, 4, 11, 17] },
    { n: 'MARBLE', f: 'Modular Aggregation of Resources on the Bible', d: 'UBS의 성경 자료 통합 사이트. SDBH · SDGNT 제공', p: [11, 17] },
    { n: 'MT', f: 'Masoretic Text', d: '마소라 본문. 유대 서기관(마소라 학자)이 모음·악센트를 붙여 전한 히브리어 구약', p: [6] },
    { n: 'N1904 · Nestle 1904', f: "Nestle's Greek New Testament, BFBS 1904", k: '본문 헬라어', d: '네슬레 1904년판 헬라어 신약. MACULA 기본 본문', p: [4, 11] },
    { n: 'NA28', f: 'Nestle–Aland, Novum Testamentum Graece, 28th ed.', d: '네슬레–알란트 28판(2012). 학계 표준 비평본', p: [4, 11] },
    { n: 'NKJV', f: 'New King James Version', d: '새 흠정역(1982). 공인 본문(TR) 계열', p: [] },
    { n: 'NT · OT', f: 'New Testament / Old Testament', d: '신약 · 구약', p: [] },
    { n: 'OSHB', f: 'Open Scriptures Hebrew Bible', d: 'WLC에 형태 분석을 붙인 공개 프로젝트', p: [11, 17] },
    { n: 'SBL', f: 'Society of Biblical Literature', d: '성서학회(미국). SBLGNT · SBL 글꼴 발행', p: [11] },
    { n: 'SBLGNT', f: 'The Greek New Testament: SBL Edition', k: '본문 비교 헬라어', d: '성서학회판 헬라어 신약(2010, 홈스 편), CC BY 4.0', p: [4, 11] },
    { n: 'SDBH', f: 'Semantic Dictionary of Biblical Hebrew', d: '성경 히브리어 의미 사전(UBS, 더 블루야 편)', p: [14] },
    { n: 'SDGNT', f: 'Semantic Dictionary of the Greek New Testament', d: 'Louw–Nida 개정 공개판(UBS 2019)', p: [14] },
    { n: 'SHEBANQ', f: 'System for HEbrew text: ANnotations for Queries and markup', d: 'ETCBC 데이터를 웹에서 검색하는 도구', p: [11] },
    { n: 'TDNT · ThWNT', f: 'Theological Dictionary of the NT / Theologisches Wörterbuch zum NT', d: '키텔 신약 신학사전(독 1933–79, 영 1964–76)', p: [6, 14] },
    { n: 'TEI · lowfat · nodes', f: 'Text Encoding Initiative 외', d: 'MACULA 데이터 파일 형식(XML)', p: [11] },
    { n: 'Text–Fabric', f: '텍스트–패브릭', d: 'ETCBC 데이터를 다루는 공개 도구(디르크 루르다)', p: [11] },
    { n: 'TR', f: 'Textus Receptus', d: '공인 본문. 16–17세기 인쇄 헬라어 신약, KJV · NKJV의 바탕', p: [11] },
    { n: 'UBS · UBS5', f: 'United Bible Societies / The Greek New Testament, 5th ed.', d: '세계성서공회연합회 / 번역자용 헬라어 신약 5판(NA28과 같은 본문)', p: [11, 14] },
    { n: 'VU', f: 'Vrije Universiteit Amsterdam', d: '암스테르담 자유대학교. ETCBC의 소속', p: [11] },
    { n: 'WCF', f: 'Westminster Confession of Faith', k: '신앙고백', d: '웨스트민스터 신앙고백서(1646, 33장). ‘WCF 1.8’ = 1장 8절', p: [1, 17] },
    { n: 'WH', f: 'Westcott–Hart, The New Testament in the Original Greek', d: '웨스트코트–호트 비평본(1881)', p: [11] },
    { n: 'WIVU', f: 'Werkgroep Informatica Vrije Universiteit', d: 'ETCBC의 옛 이름(1977–2013)', p: [11] },
    { n: 'WLC ① 신앙고백', f: 'Westminster Larger Catechism', d: '웨스트민스터 대요리문답(1647, 196문)', p: [17] },
    { n: 'WLC ② 사본', f: 'Westminster Leningrad Codex', d: '웨스트민스터 레닌그라드 사본 전자 본문(그로브스 센터, WTS)', p: [11, 17] },
    { n: 'WSC', f: 'Westminster Shorter Catechism', d: '웨스트민스터 소요리문답(1647, 107문)', p: [17] },
    { n: 'WTS', f: 'Westminster Theological Seminary', d: '웨스트민스터 신학교(필라델피아). WLC(사본) · 포이트레스', p: [11, 14] },
    { n: '구문 트리', f: 'syntax tree', d: '문장 속 낱말의 관계(주어·목적어·부사어)를 나무 모양으로 그린 분석', p: [4] },
    { n: '비평본 · 비평 장치', f: 'critical edition · apparatus', d: '사본을 대조해 세운 본문, 그리고 각 읽기의 근거를 적은 각주', p: [4, 11] },
    { n: '어간', f: 'stem (binyan)', d: '히브리어 동사의 꼴(칼 · 니팔 · 피엘 등)', p: [4] },
    { n: '용어 색인', f: 'concordance', d: '낱말이 나오는 모든 절을 모은 목록(예: Strong)', p: [14] },
    { n: '의미 영역', f: 'semantic domain', d: '비슷한 뜻의 낱말을 묶은 ‘뜻의 방’(Louw–Nida · SDBH)', p: [6, 14] },
    { n: '이문', f: 'variant reading', d: '사본마다 다른 읽기', p: [11] }
  ];

  var PAGE_TAB = { 1: 'p1', 4: 'p2', 6: 'p3', 11: 'p5', 14: 'p5', 17: 'p6' };
  var PAGE_TAB_LABEL = { p1: '1 · 큰 그림', p2: '2 · 본문·문법', p3: '3 · 뜻·배경', p5: '5 · 자료 프로필', p6: '6 · 약어·검색' };

  function letterOf(n) {
    var ch = n.charAt(0);
    if (/[A-Za-z]/.test(ch)) return ch.toUpperCase();
    return '한글';
  }
  var gLetter = 'all', gQuery = '';

  function hl(text, q) {
    if (!q) return esc(text);
    var i = text.toLowerCase().indexOf(q.toLowerCase());
    if (i < 0) return esc(text);
    return esc(text.slice(0, i)) + '<span class="ghit">' + esc(text.slice(i, i + q.length)) + '</span>' + esc(text.slice(i + q.length));
  }

  function renderAlpha() {
    var box = $('alpha');
    if (!box) return;
    var seen = {}, letters = [];
    GLOSS.forEach(function (g) {
      var L = letterOf(g.n);
      if (!seen[L]) { seen[L] = 1; letters.push(L); }
    });
    letters.sort(function (a, b) {
      if (a === '한글') return 1;
      if (b === '한글') return -1;
      return a < b ? -1 : 1;
    });
    box.innerHTML = '<button type="button" class="a-btn" data-l="all" aria-pressed="' + (gLetter === 'all') + '">전체</button>' +
      letters.map(function (L) {
        return '<button type="button" class="a-btn" data-l="' + esc(L) + '" aria-pressed="' + (gLetter === L) + '">' + esc(L) + '</button>';
      }).join('');
  }

  function renderGloss() {
    var box = $('glist');
    if (!box) return;
    var q = gQuery.trim();
    var list = GLOSS.filter(function (g) {
      if (gLetter !== 'all' && letterOf(g.n) !== gLetter) return false;
      if (!q) return true;
      var hay = (g.n + ' ' + g.f + ' ' + g.d + ' ' + (g.k || '') + ' ' + g.p.map(function (x) { return x + '쪽'; }).join(' ')).toLowerCase();
      return hay.indexOf(q.toLowerCase()) !== -1;
    });
    box.innerHTML = list.map(function (g) {
      var links = g.p.length
        ? g.p.map(function (pg) {
          var tab = PAGE_TAB[pg] || 'p1';
          return '<button type="button" class="g-link" data-goto="' + tab + '">' + pg + '쪽 · ' + PAGE_TAB_LABEL[tab] + '</button>';
        }).join('')
        : '<span class="tiny">쪽 표기 없음</span>';
      var isEst = g.d.indexOf('추정') !== -1;
      return '<article class="grow"><div class="gname">' + hl(g.n, q) + '</div>' +
        '<div class="gbody"><p class="gfull">' + hl(g.f, q) + '</p>' +
        '<p class="gdesc">' + hl(g.d, q) + (isEst ? ' <span class="g g-est">추정</span>' : '') + '</p>' +
        '<div class="glinks"><span class="pg">자세히</span>' + links + '</div></div></article>';
    }).join('');
    $('gCount').innerHTML = '색인 <b>' + GLOSS.length + '</b>항목 가운데 <b>' + list.length + '</b>항목' +
      (gLetter !== 'all' ? ' · ' + gLetter : '');
    $('gEmpty').style.display = list.length ? 'none' : 'block';
  }

  if ($('glist')) {
    renderAlpha();
    renderGloss();
    $('alpha').addEventListener('click', function (e) {
      var b = e.target.closest('.a-btn');
      if (!b) return;
      gLetter = b.getAttribute('data-l');
      renderAlpha();
      renderGloss();
    });
    $('gSearch').addEventListener('input', function (e) {
      gQuery = e.target.value;
      renderGloss();
    });
    $('glist').addEventListener('click', function (e) {
      var b = e.target.closest('.g-link');
      if (!b) return;
      showPanel(b.getAttribute('data-goto'), { scroll: true });
      toast('관련 단원으로 이동했습니다');
    });
  }

  /* ── 기타 ────────────────────────────────────────────── */
  if ($('topBtn')) {
    $('topBtn').addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* 첫 화면: 주소의 #p3 같은 해시 반영 */
  (function initHash() {
    var h = (location.hash || '').replace('#', '');
    /* 첫 화면에서는 해시를 쓰지 않는다 — 브라우저가 그 앵커로 스크롤해
       히어로 위쪽이 잘리는 것을 막기 위해서. */
    if (PANELS.indexOf(h) > -1) showPanel(h, { hash: false });
    else showPanel('p1', { hash: false });
  })();

  window.addEventListener('hashchange', function () {
    var h = (location.hash || '').replace('#', '');
    if (PANELS.indexOf(h) > -1) showPanel(h);
  });
})();
