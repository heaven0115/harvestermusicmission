/* =========================================================
   Harvester Ministry · 사역 통합 포털
   portal.js  ·  v20261230d
   결과물 체험(카드뉴스·주해·강단 요약·미디어·소그룹)과 「이번 주 본문 흐름」은
   portal-latest.json · daily-word/data.json 을 불러와 최신 날짜로 다시 그립니다.
   불러오지 못하면 아래 기본값(배포 시점의 최신)으로 그대로 그립니다.
   ========================================================= */
(function () {
  'use strict';

  /* ── 기본값: 2026-12-31 (목) 이사야 66:1–24 새벽예배 ───── */
  var DEFAULT_SHOWCASE = {
    date: '2026-12-31',
    service: '새벽예배',
    passage: '이사야 66:1–24',
    title: '하늘은 나의 보좌요 땅은 나의 발판이니',
    subtitle: '마음이 가난하고 말씀 앞에 떠는 자를 돌보시는 하나님',
    shortsId: '3-JH0qkyTdg',
    videoId: 'Cs_gdvhn8V4',
    blog: 'https://blog.naver.com/heaven0115/224537516447',
    blogCardnews: 'https://blog.naver.com/heaven0115/224537517501',
    exegesis: {
      label: '본문 주해',
      ref: '이사야 66:1–24 · 2026.12.31 새벽예배',
      title: '하늘은 나의 보좌요 땅은 나의 발판이니',
      thesis: '하늘의 보좌와 땅의 발판을 가지신 하나님은 사람이 지어 드리는 집에 계시지 않습니다. 그분이 돌보시는 자는 “마음이 가난하고 심령에 통회하며 내 말을 듣고 떠는 자”입니다. 하나님은 우리가 지어 드리는 집이 아니라 우리의 가난한 마음을 처소로 삼으십니다.',
      why: '이사야서는 “하늘이여 들으라 땅이여 귀를 기울이라”(1:2)로 시작해 “하늘은 나의 보좌요 땅은 나의 발판이니”(66:1)로 닫힙니다. 큰 하나님(하늘의 보좌, 땅의 발판)이시면서 가까운 하나님(어머니의 위로)이신 분이 바로 우리를 새 하늘과 새 땅으로 초대하십니다.',
      structure: [
        { key: 'A', title: '1–2절 · “너희가 나를 위하여 무슨 집을 지으랴”', text: '하늘은 보좌요 땅은 발판 — 하나님이 찾으시는 처소는 건물이 아니라 마음이 가난하고 통회하며 말씀 앞에 떠는 자입니다.' },
        { key: 'B', title: '3–6절 · 외식적 예배와 떠는 자들', text: '“여호와의 말씀으로 말미암아 떠는 자들아 그의 말씀을 들을지어다” — 마음이 빠진 제사는 살인함과 다름없습니다.' },
        { key: 'C', title: '7–14절 · 시온의 순산과 어머니의 위로', text: '“어머니가 자식을 위로함 같이 내가 너희를 위로할 것인즉” — 평강을 강 같이, 뭇 나라의 영광을 넘치는 시내 같이 주십니다.', center: true },
        { key: 'A′', title: '15–21절 · 불에 둘러싸인 강림과 열방의 예배', text: '열방 가운데 징조를 세우시고, “그들이 너희 모든 형제를 뭇 나라에서 나의 성산 예루살렘으로” 데려오게 하십니다.' },
        { key: 'B′', title: '22–24절 · 새 하늘과 새 땅, 꺼지지 않는 불', text: '“내가 지을 새 하늘과 새 땅이 내 앞에 항상 있는 것 같이 너희 자손과 너희 이름이 항상 있으리라.”' }
      ],
      words: [
        { heb: 'חָרֵד', name: '하레드', read: 'chared', gloss: '떠는 자 · 2·5절', note: '66장의 열쇠 단어. 하나님의 말씀 앞에서 떨 줄 아는 사람, 말씀을 가볍게 여기지 않는 사람을 가리킵니다.' },
        { heb: 'עָנִי', name: '아니', read: 'ani', gloss: '가난한 자 · 2절', note: '“마음이 가난하고” — 하나님께서 자기 처소로 삼으시는 마음, 사람의 능력이 꺾이고 주님께만 기대는 자리입니다.' },
        { heb: 'נַחַל', name: '나할', read: 'nachal', gloss: '시내, 골짜기 물줄기 · 12절', note: '“내가 그에게 평강을 강 같이, 그에게 뭇 나라의 영광을 넘치는 시내 같이 주리니” — 마르지 않는 평강의 풍성함입니다.' }
      ],
      context: '이사야서의 대단원입니다. 65장 17–25절의 “보라 내가 새 하늘과 새 땅을 창조하나니”에서 이어져, 66장 1절은 “하늘은 나의 보좌요 땅은 나의 발판이니”로 이사야서를 하나의 문장으로 닫습니다. 포로에서 돌아와 성전을 재건한 공동체에게 하나님은 “무슨 집을 지으랴” 하고 물으십니다.'
    },
    pulpit: {
      kicker: '강단 요약 · 18pt',
      title: '하늘은 나의 보좌요 땅은 나의 발판이니',
      ref: '이사야 66:1–24 · 2026. 12. 31 (목) 새벽예배',
      tag: 'A4 1장',
      verseLabel: '중심 구절 · 66:2',
      verse: '무릇 마음이 가난하고 심령에 통회하며 내 말을 듣고 떠는 자 그 사람은 내가 돌보려니와',
      points: [
        { t: '하늘은 나의 보좌요 땅은 나의 발판이니', r: '66:1–6', d: '“너희가 나를 위하여 무슨 집을 지으랴” 묻는 하나님. 그분이 돌보시는 자는 마음이 가난하고 심령에 통회하며 말씀 앞에 떠는 자입니다.' },
        { t: '어머니가 자식을 위로함 같이', r: '66:7–14', d: '시온은 진통하기 전에 해산합니다. “내가 아이를 갖도록 하였은즉 해산하게 하지 아니하겠느냐” — 평강을 강 같이 주시고 어머니의 품으로 안으시는 하나님입니다.' },
        { t: '보라 여호와께서 불에 둘러싸여 강림하시리니', r: '66:15–24', d: '열방 가운데 징조를 세우시고, 새 하늘과 새 땅을 지으시며, “모든 혈육이 내 앞에 나아와 예배하리라” 하십니다. 꺼지지 않는 불이 경계를 지킵니다.' }
      ],
      question: '나는 하나님을 위하여 “무슨 집을 짓고” 있습니까? 아니면 나의 가난한 마음을 하나님의 처소로 드리고 있습니까?',
      hymns: ['545장 이 눈에 아무 증거 아니 뵈어도', '549장 내 주여 뜻대로', '305장 나 같은 죄인 살리신']
    },
    group: {
      kicker: '소그룹 · 교재',
      title: '하늘은 나의 보좌요 땅은 나의 발판이니',
      ref: '이사야 66:1–24 · 5단계 · 약 50분',
      steps: [
        { n: '1', t: '마음 열기', d: '올 한 해 하나님을 위하여 “지어 드린 집”은 무엇이었습니까? 그 안에 내 마음은 담겨 있었습니까?' },
        { n: '2', t: '본문 읽기', d: '이사야 66:1–24를 함께 읽고, 하나님이 찾으시는 처소(1–2절)와 어머니의 위로(13절)를 표시해 봅시다.', q: '“너희가 나를 위하여 무슨 집을 지으랴” — 하나님은 왜 건물이 아니라 마음을 찾으실까요?' },
        { n: '3', t: '관찰', d: '‘떠는 자’(2·5절), ‘평강을 강 같이’(12절), ‘새 하늘과 새 땅’(22절), ‘모든 혈육’(23절)을 찾아봅시다.', q: '66장에서 하나님이 두 번이나 “떠는 자”를 말씀하시는 까닭은 무엇일까요?' },
        { n: '4', t: '해석과 적용', d: '“소를 잡아 드리는 것은 살인함과 다름이 없이”(3절) — 마음이 빠진 예배는 오늘 우리에게 어떤 모습으로 나타납니까? 내가 하나님 앞에 내려놓아야 할 “집”은 무엇입니까?', q: '오늘 나의 마음을 하나님의 처소로 드리려면 무엇을 내려놓아야 합니까?' },
        { n: '5', t: '마무리 기도', d: '“어머니가 자식을 위로함 같이” 우리를 위로하시는 하나님께 기도하고, 새찬송가 549장 「내 주여 뜻대로」로 마칩니다.' }
      ]
    }
  };

  var DEFAULT_HEADLINES = {
    '2026-12-28': '하늘을 가르고 강림하소서',
    '2026-12-29': '내가 여기 있노라',
    '2026-12-30': '보라 내가 새 하늘과 새 땅을 창조하나니',
    '2026-12-31': '하늘은 나의 보좌요 땅은 나의 발판이니'
  };

  var DEFAULT_CARDNEWS = {
    '2026-12-31': [
      'showcase/2026-12-31/card_01.jpg',
      'showcase/2026-12-31/card_02.jpg',
      'showcase/2026-12-31/card_03.jpg',
      'showcase/2026-12-31/card_04.jpg',
      'showcase/2026-12-31/card_05.jpg'
    ]
  };

  /* ── 카드뉴스 글이 담긴 카드(이미지가 없을 때만 쓰는 대체 슬라이드) ── */
  var CARDS = [
    {
      cover: true,
      theme: 'radial-gradient(circle at 76% 16%,rgba(255,251,238,.85),rgba(255,251,238,0) 30%),radial-gradient(120% 74% at 46% 118%,rgba(255,255,255,.34),rgba(255,255,255,0) 62%),linear-gradient(155deg,#7F92A8,#C9B79B 48%,#EFE4CF)',
      kicker: '세리토스장로교회 · 매일성경 묵상',
      ref: '이사야 66장 1절 – 24절',
      title: ['하늘은 나의 보좌요', '땅은 나의 발판이니'],
      sub: '마음이 가난하고 말씀 앞에 떠는 자를 돌보시는 하나님'
    },
    {
      theme: 'linear-gradient(150deg,#8FA693,#C9D6C6 55%,#EDE7D8)',
      num: '01',
      ref: '이사야 66:1–2',
      title: ['하늘은 나의 보좌요 땅은 나의 발판이니', '마음이 가난하고 심령에 통회하며 떠는 자'],
      text: '하나님은 “하늘은 나의 보좌요 땅은 나의 발판이니 너희가 나를 위하여 <span class="hl2">무슨 집을 지으랴</span>” 하고 물으시고, “마음이 가난하고 심령에 통회하며 내 말을 듣고 떠는 자 그 사람은 내가 돌보려니와” 하십니다. 하나님이 찾으시는 처소는 건물이 아니라 가난한 마음입니다.'
    },
    {
      theme: 'linear-gradient(150deg,#7E86A8,#B7B9D0 55%,#EADFD6)',
      num: '02',
      ref: '이사야 66:3–9',
      title: ['시온은 진통을 하기 전에 해산하며', '내가 아이를 갖도록 하였은즉 해산하게 하지 아니하겠느냐'],
      text: '하나님은 “소를 잡아 드리는 것은 살인함과 다름이 없이 하고”라며 형식뿐인 예배를 책망하시고, “여호와의 말씀으로 말미암아 떠는 자들아”라고 부르십니다. 그리고 “시온은 진통을 하기 전에 해산하며”라고 하십니다. <span class="hl2">하나님은 시작하신 일을 해산하게 하시는 분</span>입니다.'
    },
    {
      theme: 'linear-gradient(150deg,#9A7F7B,#CDB4AB 55%,#EFE3D5)',
      num: '03',
      ref: '이사야 66:10–14',
      title: ['어머니가 자식을 위로함 같이', '보라 내가 그에게 평강을 강 같이 주리니'],
      text: '“예루살렘을 사랑하는 자들이여 다 그 성읍과 함께 기뻐하라” 하십니다. 하나님은 “평강을 강 같이” 주시고, <span class="hl2">“어머니가 자식을 위로함 같이 내가 너희를 위로할 것인즉”</span> 하십니다. 그 위로는 어머니의 품 같아, 우리의 마른 뼈를 살리시고 마음을 기쁘게 하십니다.'
    },
    {
      theme: 'linear-gradient(150deg,#8E7A4E,#C6B489 55%,#F1E8CF)',
      num: '04',
      ref: '이사야 66:15–24',
      title: ['보라 여호와께서 불에 둘러싸여 강림하시리니', '모든 혈육이 내 앞에 나아와 예배하리라'],
      text: '하나님은 불에 둘러싸여 강림하시고, “내가 그들 가운데에서 징조를 세워서” 남은 자를 열방으로 보내십니다. <span class="hl2">“내가 지을 새 하늘과 새 땅이 내 앞에 항상 있는 것 같이 너희 자손과 너희 이름이 항상 있으리라.”</span> 마지막에 “그 벌레가 죽지 아니하며 그 불이 꺼지지 아니하여”라고 경고하십니다.'
    }
  ];

  /* ── 상태 ─────────────────────────────────────────────── */
  var store = {
    showcase: DEFAULT_SHOWCASE,
    headlines: DEFAULT_HEADLINES,
    cardnews: DEFAULT_CARDNEWS,
    days: null,          /* daily-word/data.json 의 days (최신순) */
    latest: null,        /* 오늘(한국 시간) 기준 최신 날짜의 말씀 */
    flow: null,          /* 이번 주 본문 흐름 계산 결과 */
    cardDate: '2026-12-31',
    cardPassage: '이사야 66:1–24',
    cardTitle: '하늘은 나의 보좌요 땅은 나의 발판이니'
  };

  /* ── 유틸 ─────────────────────────────────────────────── */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(id) { return document.getElementById(id); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function parseISO(iso) {
    var p = String(iso || '').split('-');
    return { y: +p[0], m: +p[1], d: +p[2] };
  }
  function isoFromUTC(t) {
    return t.getUTCFullYear() + '-' + pad2(t.getUTCMonth() + 1) + '-' + pad2(t.getUTCDate());
  }
  function isoAdd(iso, delta) {
    var p = parseISO(iso);
    return isoFromUTC(new Date(Date.UTC(p.y, p.m - 1, p.d + delta)));
  }
  function dowOf(iso) {
    var p = parseISO(iso);
    return new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay();
  }
  var WD_SHORT = ['일', '월', '화', '수', '목', '금', '토'];
  var WD_LONG = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
  function fmtDot(iso) { var p = parseISO(iso); return p.y + '. ' + p.m + '. ' + p.d; }
  function fmtMD(iso) { var p = parseISO(iso); return pad2(p.m) + '.' + pad2(p.d); }
  function fmtLong(iso) { var p = parseISO(iso); return p.y + '년 ' + p.m + '월 ' + p.d + '일 ' + WD_LONG[dowOf(iso)]; }

  function dayByDate(date) {
    if (!store.days) return null;
    for (var i = 0; i < store.days.length; i++) {
      if (store.days[i].date === date) return store.days[i];
    }
    return null;
  }
  function headlineOf(day) {
    if (!day) return '';
    if (store.headlines[day.date]) return store.headlines[day.date];
    var vt = String(day.videoTitle || '').split('|')[0].replace(/\s+$/, '').trim();
    return vt || day.passage || '';
  }

  /* ── 이번 주 본문 흐름 계산 (한국 시간 기준) ───────────── */
  function computeFlow(days) {
    if (!days || !days.length) return null;
    var sorted = days.slice().sort(function (a, b) { return a.date < b.date ? 1 : -1; });
    var today = todayInSeoul();
    var byDate = {};
    sorted.forEach(function (d) { byDate[d.date] = d; });
    var current = byDate[today] ? today : null;
    if (!current) {
      for (var i = 0; i < sorted.length; i++) {
        if (sorted[i].date <= today) { current = sorted[i].date; break; }
      }
    }
    if (!current) current = sorted[0].date;
    var monday = isoAdd(current, -((dowOf(current) + 6) % 7));
    var sunday = isoAdd(monday, 6);
    var week = sorted.filter(function (d) { return d.date >= monday && d.date <= sunday; })
      .sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    return { today: today, current: current, latest: byDate[current], monday: monday, sunday: sunday, week: week };
  }

  function renderFlow() {
    var rows = $('weekRows');
    var tag = $('weekFlowTag');
    var f = store.flow;
    if (!rows || !f || !f.week.length) return;
    rows.innerHTML = f.week.map(function (d) {
      var isToday = d.date === f.today;
      var isNow = d.date === f.current;
      var chip = isToday ? ' <span class="now-chip">오늘 · 이번 편</span>'
        : (isNow ? ' <span class="now-chip">이번 편</span>' : '');
      return '<article class="week-row' + (isNow ? ' is-now' : '') + '">' +
        '<span class="week-date">' + fmtMD(d.date) + '<small>' + WD_SHORT[dowOf(d.date)] + '</small></span>' +
        '<div class="week-body">' +
          '<p class="week-ref">' + esc(d.passage) + chip + '</p>' +
          '<h4>' + esc(headlineOf(d)) + '</h4>' +
          '<p class="week-line">' + esc(d.meditation || '') + '</p>' +
        '</div></article>';
    }).join('');
    if (tag) {
      var first = f.week[0].date;
      var last = f.week[f.week.length - 1].date;
      if (first === last) tag.textContent = fmtDot(first) + ' 새벽예배';
      else if (parseISO(first).y === parseISO(last).y) {
        var p = parseISO(last);
        tag.textContent = fmtDot(first) + ' – ' + p.m + '. ' + p.d + ' 새벽예배';
      } else tag.textContent = fmtDot(first) + ' – ' + fmtDot(last) + ' 새벽예배';
    }
  }

  /* ── 결과물 체험 머리말 ───────────────────────────────── */
  function renderShowcaseHead() {
    var el = $('showcaseDesc');
    var note = $('showcaseNewer');
    var d = store.latest || store.showcase;
    var same = d.date === store.showcase.date;
    if (el) {
      var title = same ? store.showcase.title : headlineOf(d);
      var service = same ? (store.showcase.service || '새벽예배') : '새벽예배';
      el.innerHTML = fmtLong(d.date) + ' ' + esc(service) + ', <strong>' + esc(d.passage) + ' 「' + esc(title) + '」</strong> 설교 한 편으로 만든 자료입니다. 탭을 눌러 그대로 확인해 보세요.';
    }
    if (note) {
      if (same) {
        note.hidden = true;
        note.innerHTML = '';
      } else {
        note.hidden = false;
        note.innerHTML = '주해 · 강단 18pt 요약 · 소그룹 교재는 ' + fmtLong(store.showcase.date) + ' ' +
          esc(store.showcase.passage) + ' 본문 기준입니다. 오늘의 말씀은 <a href="./daily-word/">오늘의 매일성경</a>에서도 보실 수 있습니다.';
      }
    }
  }

  /* ── 카드뉴스 ─────────────────────────────────────────── */
  var cnIndex = 0;
  var cnEl = $('cardNews');
  var cnIdxEl = $('cnIndex');
  var cnTotalEl = $('cnTotal');
  var cnDotsEl = $('cnDots');
  var cnCapEl = $('cnCaption');

  function cardImages() {
    var set = store.cardnews[store.cardDate];
    return (set && set.length) ? set : null;
  }
  function cardCount() {
    var imgs = cardImages();
    return imgs ? imgs.length : CARDS.length;
  }
  function paintDots() {
    if (!cnDotsEl) return;
    var n = cardCount();
    if (cnDotsEl.children.length !== n) {
      var out = '';
      for (var i = 0; i < n; i++) {
        out += '<button type="button" class="cn-dot" role="tab" aria-label="' + (i + 1) + '번째 카드" data-i="' + i + '"></button>';
      }
      cnDotsEl.innerHTML = out;
    }
    Array.prototype.forEach.call(cnDotsEl.children, function (d, i) {
      d.className = 'cn-dot' + (i === cnIndex ? ' is-on' : '');
      d.setAttribute('aria-current', i === cnIndex ? 'true' : 'false');
    });
  }

  function renderCardNews() {
    if (!cnEl) return;
    var imgs = cardImages();
    var n = imgs ? imgs.length : CARDS.length;
    if (cnIndex < 0 || cnIndex >= n) cnIndex = 0;
    var html;
    if (imgs) {
      var alt = fmtLong(store.cardDate) + ' ' + store.cardPassage + ' 카드뉴스 ' + (cnIndex + 1) + '/' + n +
        (store.cardTitle ? ' — ' + store.cardTitle : '');
      html = '<figure class="cn-img-wrap"><img class="cn-img" src="' + esc(imgs[cnIndex]) + '" alt="' + esc(alt) +
        '" width="1080" height="1350" decoding="async"></figure>';
    } else {
      var c = CARDS[cnIndex];
      if (!c) return;
      if (c.cover) {
        html =
          '<div class="cn-cover" style="--c1:#6E8CA8;background:' + c.theme + '">' +
            '<p class="cv-kicker">' + esc(c.kicker) + '</p>' +
            '<div class="cv-rule"></div>' +
            '<p class="cv-ref">' + esc(c.ref) + '</p>' +
            '<h3 class="cv-title">' + c.title.map(esc).join('<br>') + '</h3>' +
            '<p class="cv-sub">' + esc(c.sub) + '</p>' +
          '</div>';
      } else {
        html =
          '<div class="cn-slide" style="background:' + c.theme + '">' +
            '<div class="cn-water" style="background:' + c.theme + '"></div>' +
          '</div>' +
          '<div class="cn-body">' +
            '<div class="cn-top"><span class="cn-num">' + esc(c.num) + '</span>' +
            '<span class="cn-ref">' + esc(c.ref) + '</span></div>' +
            '<h3 class="cn-title">' + c.title.map(esc).join('<br>') + '</h3>' +
            '<p class="cn-text">' + c.text + '</p>' +
            '<div class="cn-foot"><span>세리토스장로교회 · 매일성경 묵상</span><span>' + (cnIndex + 1) + ' / ' + CARDS.length + '</span></div>' +
          '</div>';
      }
    }
    cnEl.innerHTML = html;
    if (cnIdxEl) cnIdxEl.textContent = String(cnIndex + 1);
    if (cnTotalEl) cnTotalEl.textContent = String(n);
    paintDots();
  }

  function stepCard(dir) {
    var n = cardCount();
    cnIndex = (cnIndex + dir + n) % n;
    renderCardNews();
  }

  function applyCardDate() {
    var map = store.cardnews || {};
    var keys = Object.keys(map).filter(function (k) { return Array.isArray(map[k]) && map[k].length; }).sort();
    var latestDate = (store.latest && store.latest.date) || store.showcase.date;
    var pick = null;
    for (var i = 0; i < keys.length; i++) { if (keys[i] <= latestDate) pick = keys[i]; }
    if (!pick && keys.length) pick = keys[keys.length - 1];
    store.cardDate = pick || store.showcase.date;
    var day = dayByDate(store.cardDate);
    var sameAsShowcase = store.cardDate === store.showcase.date;
    store.cardPassage = (day && day.passage) || (sameAsShowcase ? store.showcase.passage : '');
    store.cardTitle = store.headlines[store.cardDate] || (sameAsShowcase ? store.showcase.title : '') || '';
    if (cnCapEl) {
      cnCapEl.textContent = '카드뉴스 ' + cardCount() + '장 · ' + fmtLong(store.cardDate) + ' ' + store.cardPassage +
        (store.cardTitle ? ' 「' + store.cardTitle + '」' : '');
    }
  }

  if (cnEl) {
    applyCardDate();
    renderCardNews();
    if (cnDotsEl) {
      cnDotsEl.addEventListener('click', function (e) {
        var b = e.target.closest('[data-i]');
        if (!b) return;
        cnIndex = Number(b.getAttribute('data-i'));
        renderCardNews();
      });
    }
    var cnPrevBtn = $('cnPrev');
    var cnNextBtn = $('cnNext');
    if (cnPrevBtn) cnPrevBtn.addEventListener('click', function () { stepCard(-1); });
    if (cnNextBtn) cnNextBtn.addEventListener('click', function () { stepCard(1); });
    cnEl.setAttribute('tabindex', '0');
    cnEl.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepCard(-1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); stepCard(1); }
    });
    /* 모바일 좌우 스와이프 */
    var tx = null, ty = null;
    cnEl.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) { tx = null; return; }
      tx = e.touches[0].clientX; ty = e.touches[0].clientY;
    }, { passive: true });
    cnEl.addEventListener('touchend', function (e) {
      if (tx === null) return;
      var dx = e.changedTouches[0].clientX - tx;
      var dy = e.changedTouches[0].clientY - ty;
      tx = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) stepCard(dx < 0 ? 1 : -1);
    }, { passive: true });
  }

  /* ── 주해 렌더 ────────────────────────────────────────── */
  function renderExegesis() {
    var exBox = $('exegesisBox');
    var E = store.showcase.exegesis;
    if (!exBox || !E) return;
    exBox.innerHTML =
      '<p class="paper-label">' + esc(E.label) + '</p>' +
      '<p class="paper-ref">' + esc(E.ref) + '</p>' +
      '<h3 class="paper-title">' + esc(E.title) + '</h3>' +
      '<div class="paper-quote"><b>중심 명제</b>' + esc(E.thesis) + '</div>' +
      '<div class="paper-h">문학 구조 · A–B–C–A′–B′</div>' +
      '<ul class="struct">' + E.structure.map(function (s) {
        return '<li' + (s.center ? ' class="is-center"' : '') + '>' +
          '<span class="st-key">' + esc(s.key) + '</span>' +
          '<span class="st-txt"><b>' + esc(s.title) + '</b>' + esc(s.text) + '</span></li>';
      }).join('') + '</ul>' +
      '<div class="paper-h">핵심 히브리어</div>' +
      '<div class="words">' + E.words.map(function (w) {
        return '<div class="word">' +
          '<span class="word-heb" lang="he">' + w.heb + '</span>' +
          '<span class="word-meta"><strong>' + esc(w.name) + '</strong><em>' + esc(w.read) + ' · ' + esc(w.gloss) + '</em>' +
          '<p>' + esc(w.note) + '</p></span></div>';
      }).join('') + '</div>' +
      '<div class="paper-quote" style="margin-top:18px;background:#F8FAFC;border-color:var(--line-soft);color:var(--muted)"><b style="color:var(--muted)">전후 문맥</b>' + esc(E.context) + '</div>';
  }

  /* ── 강단 요약 렌더 ───────────────────────────────────── */
  function renderPulpit() {
    var ptBox = $('pulpitBox');
    var P = store.showcase.pulpit;
    if (!ptBox || !P) return;
    ptBox.innerHTML =
      '<div class="pulpit-head">' +
        '<div class="ph-l"><p>' + esc(P.kicker) + '</p>' +
        '<h3>' + esc(P.title) + '</h3>' +
        '<p class="ph-ref">' + esc(P.ref) + '</p></div>' +
        '<span class="pt-tag">' + esc(P.tag) + '</span>' +
      '</div>' +
      '<div class="pulpit-verse"><b>' + esc(P.verseLabel) + '</b>' + esc(P.verse) + '</div>' +
      '<div class="pt-points">' + P.points.map(function (p, i) {
        return '<div class="pt-point"><span class="pt-num">' + (i + 1) + '</span>' +
          '<div><h4>' + esc(p.t) + '</h4><p>' + esc(p.r) + ' · ' + esc(p.d) + '</p></div></div>';
      }).join('') + '</div>' +
      '<div class="pulpit-verse" style="border-left-color:var(--indigo);background:var(--indigo-soft);color:var(--indigo-deep)"><b style="color:#5B55C0">오늘의 질문</b>' + esc(P.question) + '</div>' +
      '<div class="pt-hymns"><b>추천 찬송 · 새찬송가</b><ul>' +
        P.hymns.map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('') +
      '</ul></div>';
  }

  /* ── 미디어 링크 (최신 말씀의 쇼츠·본편 + 블로그) ─────── */
  function renderMedia() {
    var mediaBox = $('mediaBox');
    if (!mediaBox) return;
    var d = store.latest || store.showcase;
    var same = d.date === store.showcase.date;
    var m = /^(\S+)\s*(\d+)\s*:/.exec(d.passage || '');
    var shortBook = m ? m[1] + ' ' + m[2] + '장' : (d.passage || '');
    var shortsId = d.shortsId || (same ? store.showcase.shortsId : '');
    var videoId = d.videoId || (same ? store.showcase.videoId : '');
    var items = [];
    if (shortsId) {
      items.push({ cls: 'yt', glyph: '▶', title: '묵상 쇼츠 · ' + shortBook, ref: 'YouTube Shorts · 한국 시간 아침 6시 공개', href: 'https://www.youtube.com/shorts/' + shortsId, go: '영상 열기' });
    }
    if (videoId) {
      items.push({ cls: 'pod', glyph: '◉', title: '매일성경 팟캐스트', ref: '본문 낭독 + 오디오 묵상 · 16:9', href: 'https://youtu.be/' + videoId, go: '듣기' });
    }
    if (same && store.showcase.blog) {
      items.push({ cls: 'blog', glyph: 'N', title: '네이버 블로그 묵상', ref: store.showcase.title, href: store.showcase.blog, go: '글 읽기' });
    } else {
      items.push({ cls: 'blog', glyph: 'N', title: '네이버 블로그 묵상', ref: '매일성경 묵상 글 모아보기', href: 'https://blog.naver.com/heaven0115', go: '블로그 열기' });
    }
    mediaBox.innerHTML = items.map(function (x) {
      return '<a class="media-card" href="' + x.href + '" target="_blank" rel="noopener">' +
        '<span class="media-ico ' + x.cls + '">' + x.glyph + '</span>' +
        '<span class="media-body"><strong>' + esc(x.title) + '</strong><small>' + esc(x.ref) + '</small></span>' +
        '<span class="media-go">' + esc(x.go) + ' →</span></a>';
    }).join('');
  }

  /* ── 소그룹 렌더 ──────────────────────────────────────── */
  function renderGroup() {
    var gBox = $('groupBox');
    var G = store.showcase.group;
    if (!gBox || !G) return;
    gBox.innerHTML =
      '<div class="gs-head"><p>' + esc(G.kicker) + '</p>' +
      '<h3>' + esc(G.title) + '</h3><small>' + esc(G.ref) + '</small></div>' +
      '<ol class="steps">' + G.steps.map(function (s) {
        return '<li class="step"><span class="step-n">' + s.n + '</span>' +
          '<div><h4>' + esc(s.t) + '</h4><p>' + esc(s.d) + '</p>' +
          (s.q ? '<p class="q">' + esc(s.q) + '</p>' : '') + '</div></li>';
      }).join('') + '</ol>';
  }

  function renderShowcaseAll() {
    renderShowcaseHead();
    if (cnEl) { applyCardDate(); renderCardNews(); }
    renderExegesis();
    renderPulpit();
    renderMedia();
    renderGroup();
    renderFlow();
  }

  /* ── 최신 데이터 불러오기 (실패해도 기본값 그대로) ─────── */
  function getJSON(url) {
    var sep = url.indexOf('?') === -1 ? '?' : '&';
    return fetch(url + sep + 't=' + Date.now(), { cache: 'no-store' }).then(function (res) {
      if (!res.ok) throw new Error(url + ' ' + res.status);
      return res.json();
    });
  }

  function applyManifest(m) {
    if (!m || typeof m !== 'object') return;
    if (m.headlines && typeof m.headlines === 'object') {
      Object.keys(m.headlines).forEach(function (k) { store.headlines[k] = m.headlines[k]; });
    }
    if (m.cardnews && typeof m.cardnews === 'object') {
      Object.keys(m.cardnews).forEach(function (k) {
        if (Array.isArray(m.cardnews[k]) && m.cardnews[k].length) store.cardnews[k] = m.cardnews[k];
      });
    }
    if (m.showcase && m.showcase.date && m.showcase.passage && m.showcase.title) {
      var s = m.showcase;
      var base = (s.date === DEFAULT_SHOWCASE.date) ? DEFAULT_SHOWCASE : {};
      store.showcase = {
        date: s.date,
        service: s.service || base.service || '새벽예배',
        passage: s.passage,
        title: s.title,
        subtitle: s.subtitle || base.subtitle || '',
        shortsId: s.shortsId || base.shortsId || '',
        videoId: s.videoId || base.videoId || '',
        blog: s.blog || base.blog || '',
        blogCardnews: s.blogCardnews || base.blogCardnews || '',
        exegesis: s.exegesis || base.exegesis || null,
        pulpit: s.pulpit || base.pulpit || null,
        group: s.group || base.group || null
      };
    }
  }

  function boot() {
    renderShowcaseAll();
    var pLatest = getJSON('portal-latest.json').catch(function () { return null; });
    var pDaily = getJSON('daily-word/data.json').catch(function () { return null; });
    Promise.all([pLatest, pDaily]).then(function (res) {
      var manifest = res[0];
      var daily = res[1];
      applyManifest(manifest);
      if (daily && Array.isArray(daily.days) && daily.days.length) {
        store.days = daily.days;
        store.flow = computeFlow(daily.days);
        store.latest = store.flow ? store.flow.latest : null;
      }
      renderShowcaseAll();
    });
  }

  boot();

  /* ── 사역 도구 41개 ───────────────────────────────────── */
  var CATS = [
    { key: 'all', label: '전체' },
    { key: 'sermon', label: '설교·말씀·미디어' },
    { key: 'admin', label: '교적·심방·행정' },
    { key: 'community', label: '찬양대·전도회·공동체' },
    { key: 'edu', label: '교육·게임·나눔' }
  ];

  var TOOLS = [
    { name: '하베스터 워십플로우', href: './worshipflow/', ico: '🎚️', cat: 'sermon', isNew: true, desc: '예배 준비부터 현장 송출까지 — 주보 자동 순서표 · 찬양 송폼 라이브러리 · 설교·성경 슬라이드 · 프로젝터 송출 창 · 무대 프롬프터 · 움직이는 예배 배경 · PPTX 저장 (100% 무료 · 무제한)' },
    { name: 'CPC 영상광고 나레이션', href: './ad-narration/', ico: '🎙️', cat: 'sermon', isNew: true, desc: '주일 CPC 소식 나레이션 샘플 듣기 · 버전 비교 · 속도 조절 · MP3 다운로드 · 구간별 대본 · 지난 파일 151편 검색' },
    { name: '사역의 한 주', href: './weekly/', ico: '🗓️', cat: 'sermon', desc: '주간 보드 · 설교 서재 404편 · 강단 PDF와 묵상카드' },
    { name: '성경공부 · 교재 스튜디오', href: './bible-study/', ico: '📐', cat: 'edu', desc: '본문에서 교재·핸드아웃·나눔지를 만드는 스튜디오' },
    { name: '오늘의 매일성경', href: './daily-word/', ico: '📖', cat: 'sermon', desc: '성도가 여는 오늘의 본문과 묵상 카드' },
    { name: 'Bible Reels · 성경 릴스', href: './bible-reels/?v=20261215d', ico: '🎬', cat: 'sermon', desc: '말씀이 영상이 되는 세로 릴스 · 창세기→계시록 여정 · 퀴즈 · 본문 넣으면 쇼츠 즉시 생성' },
    { name: '하베스터 말씀 묵상', href: './meditation/', ico: '✍️', cat: 'sermon', desc: '개역한글 66권 필사 · 묵상 메모 · 내 PDF 서재 Q&A' },
    { name: '므두셀라 티칭', href: './teaching/', ico: '🎓', cat: 'sermon', desc: '10분 설교 원고와 18pt 교재 만들기' },
    { name: '성경원어 분석자료 안내', href: './word-guide/', ico: '📚', cat: 'sermon', desc: 'LXX · MACULA · BDAG — 원어 자료 다섯 층과 사전 안내' },
    { name: '내 원드라이브 서재', href: './bookshelf/', ico: '📚', cat: 'sermon', desc: '8,817권 PDF 서재 · 원드라이브 바로 열기' },
    { name: '포토 변환 & 꾸미기 스튜디오', href: './photo-studio/?v=20261210b', ico: '🎨', cat: 'sermon', desc: '사진 한 장으로 잡지 표지·말씀 카드·엽서 · 브라우저에서 바로' },
    { name: '찬양콘티', href: './conti/', ico: '🎵', cat: 'community', desc: '주일 예배 찬양 순서와 콘티 정리' },
    { name: '찬양대 가사 PPT 스튜디오', href: './choir-ppt/', ico: '🎤', cat: 'community', desc: '유튜브 링크·가사로 원본 양식 그대로 40pt 두 줄 가사 PPT' },
    { name: '교회 카페 주문·픽업', href: './cafe/', ico: '☕', cat: 'community', desc: '메뉴 사진으로 바로 등록 · 품절 한 번에 · 번호 발급과 TV 픽업 모니터' },
    { name: '호산나 어린이 찬양대·오케스트라', href: './hosanna/', ico: '🎶', cat: 'community', desc: '부서를 골라 입장 · 단원·보호자 명부 · 출결·결석 사유 · 간식 당번 · 연습 음원 (한/영)' },
    { name: '세리토스 장로교회 사역 허브', href: './hub/', ico: '🧭', cat: 'admin', desc: '교회 사역 앱을 한눈에 열어 주는 안내판' },
    { name: '세리토스장로교회 교적부', href: './directory/', ico: '🗂️', cat: 'admin', desc: '교인 명부 · 심방 기록 · 전도회 분류', lock: true },
    { name: 'CPC 행정 도우미', href: './cpc-admin/', ico: '🏛️', cat: 'admin', desc: '주보 · 장례 · 연말 행정 서류' },
    { name: '하베스터 주보·홈페이지 스튜디오', href: './church-web/', ico: '⛪', cat: 'admin', desc: '교회 홈페이지 · 모바일 주보 · 관리자/성도 화면 분리 게시' },
    { name: '전체 교인 주일 QR 출석체크', href: './sunday-checkin/', ico: '✅', cat: 'admin', desc: '주일 출석을 QR로 확인하고 기록' },
    { name: '주간 사역보고서', href: './report/', ico: '📋', cat: 'admin', desc: '주일 제출용 사역보고서 작성' },
    { name: '담당사역 인수인계 · 2027', href: './handover/', ico: '🔁', cat: 'admin', desc: '맡은 사역의 인수인계 문서 정리' },
    { name: '2027 올인원 플래너', href: './planner-2027/', ico: '🗓️', cat: 'admin', desc: '2027년 사역 계획과 일정' },
    { name: 'CPC 공동체 앱', href: './community/', ico: '👥', cat: 'community', desc: '교인 공동체 소식과 사진 나눔' },
    { name: 'CPC 공동체 (순·결석자·문자)', href: './soon/', ico: '🏘️', cat: 'community', desc: '교구·순별 명부 · 결석자 한눈에 표 · 연락/문자 · 교적부 사진 매칭' },
    { name: '요셉의 창고', href: './joseph/', ico: '🌾', cat: 'admin', desc: '교회 재정·행정·물품 통합 관리 — 헌금·지출 장부 · 제직회 보고서 · 영문 기부금 영수증 · 수표 인쇄 · 은행 대조 · 세금 일정 · 교인·출석·심방 · 물품 대여·QR 라벨 (체험 모드)', lock: true },
    { name: 'CPC 찬양대', href: './choir/', ico: '🎼', cat: 'community', desc: '찬양대 일정 · 곡 · 결석 확인' },
    { name: 'CPC 전체 전도회', href: './cpc-jeondo/', ico: '🤝', cat: 'community', desc: '전체 전도회 현황과 명단' },
    { name: 'CPC 전도회', href: './jeondo/', ico: '📇', cat: 'community', desc: '전도회별 모임과 교인 관리' },
    { name: '전도회 모임 보고서', href: './fellowship-report/', ico: '📝', cat: 'community', desc: '모임 보고서 작성과 제출' },
    { name: '사역자 회의록', href: './minutes/?v=20261222a', ico: '🎙️', cat: 'community', desc: '녹음 → 받아쓰기 → 회의록 정리 · 안건·결정·담당·기도제목 · 지난 회의록 공유·US Letter 인쇄' },
    { name: 'CPC 4전도회 소통방', href: './fellowship-4/', ico: '💬', cat: 'community', desc: '4전도회 소식과 나눔' },
    { name: 'CPC 9전도회 소통방', href: './fellowship-9/', ico: '💬', cat: 'community', desc: '9전도회 소식과 나눔' },
    { name: '늘푸른대학', href: './evergreen/', ico: '🌿', cat: 'edu', desc: '시니어 사역 수업과 자료' },
    { name: '성경 게임방', href: './games/?v=20261223a', ico: '🎲', cat: 'edu', desc: '교회 레크레이션 26종 · 어른 터치 퀴즈 · 빙고 4종 · 청장년 초성·이모지 · 찬양 이모지·명대사·연상·넌센스·상식·지령 카드·기억력 · 실시간 폰 참여' },
    { name: '교회 사역 도구 나눔방', href: './share-kit/', ico: '🎁', cat: 'edu', desc: '카드뉴스 · 교재 · 행정 양식 나눔' },
    { name: '하베스터 성경 길잡이', href: './bible-guide/', ico: '📖', cat: 'sermon', desc: '66권 뜻·주제·구조와 장별 요약 536장 · 8주 첫걸음·1년 통독 · 성경 지도' },
    { name: '하베스터 목회 달력', href: './pastoral-calendar/', ico: '📅', cat: 'admin', desc: '교회력·한국/미국/선교지 공휴일·음력·24절기 · 기도 제목과 목회 일정 · Letter/타블로이드 인쇄' },
    { name: '하베스터 나만의 주석', href: './my-commentary/', ico: '🖍️', cat: 'sermon', desc: '책 밑줄 사진 → 글자·성경 구절·주제 자동 정리 · 설교 본문별 꺼내 보기 · 인용 복사' },
    { name: '모임 주문 노트', href: './order-note/', ico: '☕', cat: 'community', desc: '여럿이 카페·식당 주문 받아적기 · 메뉴별 합계·사람별 전달 체크 · 메뉴판 사진 스캔으로 메뉴 자동 업데이트' },
    { name: '하베스터 뮤직 AI 오피스', href: './office/?v=20261221a', ico: '🏢', cat: 'admin', desc: '7F 대표실·비서실부터 1F 로비·카페휴게실까지 — 층을 눌러 사역 도구 36개로 바로 입장' }
  ];


  /* ── 탭 ───────────────────────────────────────────────── */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.tab'));
  function activateTab(tab) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.classList.toggle('is-active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      var p = document.getElementById(t.getAttribute('aria-controls'));
      if (p) {
        p.classList.toggle('is-active', on);
        if (on) { p.removeAttribute('hidden'); } else { p.setAttribute('hidden', ''); }
      }
    });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { activateTab(t); });
    t.addEventListener('keydown', function (e) {
      var dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!dir) return;
      e.preventDefault();
      var next = tabs[(i + dir + tabs.length) % tabs.length];
      next.focus();
      activateTab(next);
    });
  });

  /* ── 도구 목록 ────────────────────────────────────────── */
  var grid = $('toolGrid');
  var filters = $('filters');
  var search = $('toolSearch');
  var statusEl = $('toolStatus');
  var emptyEl = $('toolEmpty');
  var state = { cat: 'all', q: '' };

  function counts() {
    var c = { all: TOOLS.length };
    TOOLS.forEach(function (t) { c[t.cat] = (c[t.cat] || 0) + 1; });
    return c;
  }

  function renderFilters() {
    var c = counts();
    filters.innerHTML = CATS.map(function (cat) {
      return '<button type="button" class="chip' + (state.cat === cat.key ? ' is-on' : '') + '" data-cat="' + cat.key + '" aria-pressed="' + (state.cat === cat.key) + '">' +
        esc(cat.label) + '<span class="n">' + (c[cat.key] || 0) + '</span></button>';
    }).join('');
  }

  function renderTools() {
    var q = state.q.trim().toLowerCase();
    var list = TOOLS.filter(function (t) {
      var catOk = state.cat === 'all' || t.cat === state.cat;
      var qOk = !q || (t.name + ' ' + t.desc).toLowerCase().indexOf(q) !== -1;
      return catOk && qOk;
    });

    grid.innerHTML = list.map(function (t) {
      var catLabel = (CATS.filter(function (c) { return c.key === t.cat; })[0] || {}).label || '';
      return '<a class="tool' + (t.isNew ? ' is-new' : '') + '" href="' + t.href + '">' +
        '<span class="tool-top"><span class="tool-ico" aria-hidden="true">' + t.ico + '</span>' +
        '<span class="tool-name">' + esc(t.name) + '</span>' +
        (t.isNew ? '<span class="tool-new">NEW</span>' : '') + '</span>' +
        '<span class="tool-desc">' + esc(t.desc) + '</span>' +
        '<span class="tool-visits" data-app="' + esc(slugOf(t.href)) + '" title="이 앱의 오늘 · 누적 방문자 수">' +
          '<span aria-hidden="true">👥</span> 오늘 <b>–</b> · 누적 <b>–</b>' +
        '</span>' +
        '<span class="tool-foot"><span class="tool-cat">' + esc(catLabel) + '</span>' +
        (t.lock ? '<span class="tool-lock">🔒 잠금</span>' : '<span class="tool-arrow">열기 →</span>') +
        '</span></a>';
    }).join('');

    if (statusEl) {
      statusEl.innerHTML = q || state.cat !== 'all'
        ? '<b>' + list.length + '</b>개 도구를 찾았습니다.'
        : '전체 <b>' + TOOLS.length + '</b>개 도구 · 분야를 고르거나 이름으로 찾아보세요.';
    }
    if (emptyEl) emptyEl.hidden = list.length !== 0;
  }

  if (grid && filters && search) {
    renderFilters();
    renderTools();

    filters.addEventListener('click', function (e) {
      var b = e.target.closest('[data-cat]');
      if (!b) return;
      state.cat = b.getAttribute('data-cat');
      renderFilters();
      renderTools();
      paintToolVisits();
    });

    search.addEventListener('input', function () {
      state.q = search.value;
      renderTools();
      paintToolVisits();
    });
    search.addEventListener('search', function () {
      state.q = search.value;
      renderTools();
      paintToolVisits();
    });
  }

  /* ── 앱별 오늘·누적 방문자 수 (Supabase) ─────────────────
     41개 도구 카드에 작은 배지를 붙이고, 「내 사역 도구」 머리에
     전체 합계를 한 줄로 보여 줍니다.
     RPC가 아직 없거나 실패하면 조용히 '–' 로 둔 상태로 둡니다. */
  var SB_URL = 'https://ucjatlhehtxsynvjvrwb.supabase.co';
  var SB_KEY = 'sb_publishable_Mbq-EqecF3uvYA3XBj8JHw_SpRd4gpD';
  var APP_STATS = null;          /* { slug: { today_visits, total_visits } } */
  var visitTotalEl = $('portalVisits');

  function slugOf(href) {
    var m = /^\.?\/?([A-Za-z0-9][A-Za-z0-9_-]*)\//.exec(String(href || ''));
    return m ? m[1] : '';
  }

  function todayInSeoul() {
    try {
      var parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit'
      }).formatToParts(new Date());
      var p = {};
      parts.forEach(function (x) { p[x.type] = x.value; });
      return p.year + '-' + p.month + '-' + p.day;
    } catch (e) {
      return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
    }
  }

  function fmtNum(n) {
    try { return Number(n || 0).toLocaleString('ko-KR'); } catch (e) { return String(Number(n || 0)); }
  }

  function paintToolVisits() {
    if (!grid) return;
    var nodes = grid.querySelectorAll('.tool-visits');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var slug = el.getAttribute('data-app') || '';
      var d = APP_STATS && slug ? APP_STATS[slug] : null;
      var b = el.querySelectorAll('b');
      if (!b.length) continue;
      if (!APP_STATS) {
        /* RPC 미생성·실패 — 조용히 '–' */
        b[0].textContent = '–';
        if (b[1]) b[1].textContent = '–';
        continue;
      }
      /* 기록이 아직 없는 앱은 오늘 0 · 누적 0 */
      b[0].textContent = fmtNum(d ? d.today_visits : 0);
      if (b[1]) b[1].textContent = fmtNum(d ? d.total_visits : 0);
    }
  }

  function paintToolTotal() {
    if (!visitTotalEl) return;
    if (!APP_STATS) { visitTotalEl.hidden = true; return; }
    var today = 0, total = 0;
    TOOLS.forEach(function (t) {
      var d = APP_STATS[slugOf(t.href)];
      if (!d) return;
      today += Number(d.today_visits || 0);
      total += Number(d.total_visits || 0);
    });
    visitTotalEl.innerHTML = '👥 전체 앱 합계 · 오늘 <b>' + fmtNum(today) + '</b>명 · 누적 <b>' + fmtNum(total) + '</b>명';
    visitTotalEl.hidden = false;
  }

  function loadToolVisits() {
    var date = todayInSeoul();
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 12000) : null;
    var opts = {
      method: 'POST',
      headers: {
        'apikey': SB_KEY,
        'Authorization': 'Bearer ' + SB_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ p_date: date })
    };
    if (ctrl) opts.signal = ctrl.signal;

    fetch(SB_URL + '/rest/v1/rpc/get_all_app_stats', opts)
      .then(function (res) {
        if (timer) clearTimeout(timer);
        if (!res.ok) throw new Error('rpc get_all_app_stats ' + res.status);
        return res.json();
      })
      .then(function (d) {
        if (Array.isArray(d)) {
          /* RPC가 행 배열을 돌려주는 경우에도 slug 키 맵으로 맞춰 둔다 */
          var map = {};
          d.forEach(function (r) {
            if (r && r.app_id) map[r.app_id] = { today_visits: r.today_visits, total_visits: r.total_visits };
          });
          d = map;
        } else if (Array.isArray(d && d.stats)) {
          var map2 = {};
          d.stats.forEach(function (r) {
            if (r && r.app_id) map2[r.app_id] = { today_visits: r.today_visits, total_visits: r.total_visits };
          });
          d = map2;
        }
        if (!d || typeof d !== 'object') return;
        APP_STATS = d;
        paintToolVisits();
        paintToolTotal();
      })
      .catch(function () {
        if (timer) clearTimeout(timer);
        /* RPC 미생성·실패 — 배지는 '–', 합계 줄은 숨김 */
        APP_STATS = null;
        paintToolVisits();
        paintToolTotal();
      });
  }

  loadToolVisits();

  /* ── 모바일 메뉴 ──────────────────────────────────────── */
  var toggle = $('navToggle');
  var menu = $('navMenu');
  if (toggle && menu) {
    toggle.addEventListener('click', function () {
      var open = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!open));
      toggle.setAttribute('aria-label', open ? '메뉴 열기' : '메뉴 닫기');
      menu.classList.toggle('is-open', !open);
    });
    menu.addEventListener('click', function (e) {
      if (e.target.closest('a')) {
        toggle.setAttribute('aria-expanded', 'false');
        menu.classList.remove('is-open');
      }
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 760) {
        menu.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.classList.contains('is-open')) {
        menu.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.focus();
      }
    });
  }

  /* ── 로고 = 메인 화면 복귀 · 앞/뒤 페이지 이동 ────────── */
  var brandEl = document.querySelector('.site-nav .brand');
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function closeMobileMenu() {
    if (toggle && menu) {
      menu.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', '메뉴 열기');
    }
  }

  function goHome(e) {
    if (e) e.preventDefault();
    closeMobileMenu();
    /* 검색·분야 필터·결과물 탭을 처음 상태로 */
    state.cat = 'all';
    state.q = '';
    if (search) search.value = '';
    if (filters) { renderFilters(); renderTools(); }
    if (tabs.length) activateTab(tabs[0]);
    if (location.hash) {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (err) {}
    }
    window.scrollTo({ top: 0, left: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  if (brandEl) brandEl.addEventListener('click', goHome);

  var backEl = $('histBack');
  var fwdEl = $('histForward');
  if (backEl) backEl.addEventListener('click', function () { window.history.back(); });
  if (fwdEl) fwdEl.addEventListener('click', function () { window.history.forward(); });

  /* ── 현재 섹션 표시 ───────────────────────────────────── */
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav-link'));
  var sections = ['top', 'showcase', 'flow', 'tools'].map(function (id) { return document.getElementById(id); }).filter(Boolean);
  if ('IntersectionObserver' in window && sections.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var id = '#' + en.target.id;
        navLinks.forEach(function (a) {
          if (a.getAttribute('href') === id) { a.setAttribute('aria-current', 'true'); }
          else { a.removeAttribute('aria-current'); }
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });
    sections.forEach(function (s) { io.observe(s); });
  }
})();
