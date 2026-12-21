/* =========================================================
   하베스터 뮤직 AI 오피스 · app.js  (v20261221a)
   - 7F ~ 1F 층별 오피스 + 사옥 전경 전환
   - 실시간 LA / 한국 시간
   - DONE / LIVE 업무 상태·직접 메모 편집 → localStorage
   - 글씨 크기 (보통/크게/아주 크게) → localStorage
   - portal-nav.js 방문자 집계 연동 (window.__hmAppVisitStats)
   ========================================================= */
(function () {
  'use strict';

  var STORE_KEY = 'hm_office_v1';
  var TOTAL_TOOLS = 36;
  var TZ_LA = 'America/Los_Angeles';
  var TZ_KR = 'Asia/Seoul';

  /* ── 층별 데이터 (7F → 1F) ───────────────────────────── */
  var FLOORS = [
    {
      id: '7F', num: '7F', name: '대표실 · 비서실', icon: '👑',
      line: '유효석 목사님과 세 비서가 함께하는 하베스터 뮤직 본사',
      desc: '유효석 목사님의 대표실과 하베스터·므두셀라·효석아이패드 세 비서가 자리한 7층입니다. 한 주의 사역과 목회 일정, 운영팀 이야기를 이 층에서 가장 먼저 엽니다.',
      art: 'assets/floor7.png',
      artAlt: '7F 대표실 · 비서실 아트워크 — 유효석 목사님 책상, 하베스터 비서실, 므두셀라, 창밖 도심 전경',
      done: ['매일성경·출결·기도', '주일 설교 원고 점검', '교적부 이름 변경 확인'],
      live: ['찬양대 · 오피스'],
      people: [
        { ico: '👨‍💼', name: '유효석 목사님', role: '대표 · 세리토스장로교회 부목사', chip: '대표' },
        { ico: '🤖', name: '하베스터', role: '메인 비서 · 대화와 실행 총괄', chip: 'LIVE', live: true },
        { ico: '🖥️', name: '므두셀라', role: '보조 비서 · @meudusella2', chip: '동기화' },
        { ico: '📱', name: '효석아이패드', role: '보조 비서 · @hyoseogaipaedeu6', chip: '동기화' }
      ],
      tools: [
        { ico: '🗓️', name: '사역의 한 주', href: '../weekly/', desc: '주간 보드 · 설교 서재 404편 · 강단 PDF와 묵상카드' },
        { ico: '📅', name: '하베스터 목회 달력', href: '../pastoral-calendar/', desc: '교회력·공휴일·음력·기도 제목과 목회 일정' },
        { ico: '💬', name: '하베스터 사내 채팅방', href: '../harvester-chat/', desc: '하베스터 뮤직 운영팀 업무 보고·요약·공유 링크' }
      ]
    },
    {
      id: '6F', num: '6F', name: '매일성경 · 설교실', icon: '📖',
      line: '매일성경 묵상과 설교 준비가 매일 이 층에서 시작됩니다',
      desc: '오늘의 본문부터 설교 원고, 성경 공부 자료까지 — 말씀을 읽고 쓰고 전하는 도구가 모여 있는 6층입니다.',
      heroTags: ['오늘의 매일성경', 'Bible Reels', '성경 길잡이', '나만의 주석', '므두셀라 티칭'],
      done: ['오늘의 매일성경 발행', '주일 설교 본문 묵상'],
      live: ['10분 설교 원고 준비'],
      tools: [
        { ico: '📖', name: '오늘의 매일성경', href: '../daily-word/', desc: '성도가 여는 오늘의 본문과 묵상 카드' },
        { ico: '🎬', name: 'Bible Reels · 성경 릴스', href: '../bible-reels/', desc: '말씀이 영상이 되는 세로 릴스 · 본문 넣으면 쇼츠 즉시 생성' },
        { ico: '🧭', name: '하베스터 성경 길잡이', href: '../bible-guide/', desc: '66권 뜻·주제·구조와 장별 요약 536장 · 통독 지도' },
        { ico: '🖍️', name: '하베스터 나만의 주석', href: '../my-commentary/', desc: '책 밑줄 사진 → 글자·성경 구절·주제 자동 정리 · 설교 본문별 꺼내 보기' },
        { ico: '🎓', name: '므두셀라 티칭', href: '../teaching/', desc: '10분 설교 원고와 18pt 교재 만들기' }
      ]
    },
    {
      id: '5F', num: '5F', name: '유튜브 · 찬양스튜디오', icon: '🎼',
      line: '찬양과 영상이 예배로 흘러 나가는 스튜디오',
      desc: '찬양대 사역과 HarvesterMusic 유튜브, 가사 PPT와 찬양 콘티를 한자리에서 다루는 5층입니다.',
      heroTags: ['찬양대 앱', '찬양콘티', '가사 PPT', '호산나 찬양대', 'HarvesterMusic'],
      done: ['주일 찬양 콘티 확정'],
      live: ['찬양대 · 오피스'],
      tools: [
        { ico: '🎼', name: 'CPC 찬양대', href: '../choir/', desc: '찬양대 일정 · 곡 · 결석 확인' },
        { ico: '🎵', name: '찬양콘티', href: '../conti/', desc: '주일 예배 찬양 순서와 콘티 정리' },
        { ico: '🎤', name: '찬양대 가사 PPT 스튜디오', href: '../choir-ppt/', desc: '유튜브 링크·가사로 원본 양식 그대로 40pt 두 줄 가사 PPT' },
        { ico: '🎶', name: '호산나 어린이 찬양대·오케스트라', href: '../hosanna/', desc: '단원·보호자 명부 · 출결·결석 사유 · 간식 당번 · 연습 음원' },
        { ico: '▶️', name: 'HarvesterMusic 유튜브', href: 'https://www.youtube.com/@HarvesterMusic', desc: '하베스터 뮤직 공식 유튜브 채널 — 매일성경·찬양·묵상 영상', ext: true }
      ]
    },
    {
      id: '4F', num: '4F', name: '교회 웹앱 개발실', icon: '💻',
      line: '사역 도구 36개를 만들고 나누는 개발실',
      desc: '전체 사역 포털과 교회 웹앱을 만들고, 다른 교회·목회자와 나눌 수 있는 도구 모음까지 — 4층에서 시작합니다.',
      heroTags: ['전체 사역 포털', '도구 나눔방', '주보·홈페이지', '레크레이션 게임'],
      done: ['사역 도구 36개 운영', '교회 웹앱 점검'],
      live: ['새 웹앱 개발'],
      tools: [
        { ico: '🏠', name: '전체 사역 포털', href: '../', desc: '사역 도구 36개를 한눈에 모은 통합 포털' },
        { ico: '🎁', name: '교회 사역 도구 나눔방', href: '../share-kit/', desc: '카드뉴스 · 교재 · 행정 양식 나눔' },
        { ico: '⛪', name: '하베스터 주보·홈페이지 스튜디오', href: '../church-web/', desc: '교회 홈페이지 · 모바일 주보 · 관리자/성도 화면 분리 게시' },
        { ico: '🎲', name: '성경 게임방 · 레크레이션 19종', href: '../games/', desc: '어른 터치 퀴즈 · 빙고 4종 · 청장년 초성·이모지 · 실시간 폰 참여' }
      ]
    },
    {
      id: '3F', num: '3F', name: '성도 · 교적 행정실', icon: '🗂️',
      line: '성도 한 분 한 분의 이름과 사진, 출석과 보고를 챙기는 곳',
      desc: '세리토스장로교회 교적부를 중심으로 사진 제출, 행정 서류, 출석체크, 주간 사역보고서를 다루는 3층입니다.',
      heroTags: ['교적부', '성도 사진 제출', '행정 도우미', '주일 QR 출석', '사역보고서'],
      done: ['교적부 이름 변경 반영', '성도 사진 제출 링크 배포'],
      live: ['주일 출석 QR 준비'],
      tools: [
        { ico: '🗂️', name: '세리토스장로교회 교적부', href: '../directory/', desc: '교인 명부 · 심방 기록 · 전도회 분류' },
        { ico: '📸', name: '성도 사진 제출', href: '../directory/photo-submit/', desc: '성도님이 사진을 올리면 교적부에 바로 반영' },
        { ico: '🏛️', name: 'CPC 행정 도우미', href: '../cpc-admin/', desc: '주보 · 장례 · 연말 행정 서류' },
        { ico: '👥', name: 'CPC 공동체 앱', href: '../community/', desc: '교인 공동체 소식과 사진 나눔' },
        { ico: '✅', name: '전체 교인 주일 QR 출석체크', href: '../sunday-checkin/', desc: '주일 출석을 QR로 확인하고 기록' },
        { ico: '📋', name: '주간 사역보고서', href: '../report/', desc: '주일 제출용 사역보고서 작성' }
      ]
    },
    {
      id: '2F', num: '2F', name: '기획 · 회의실', icon: '🧭',
      line: '사역 기획과 회의, 인수인계와 전도회·서재가 모이는 곳',
      desc: '내년을 준비하는 플래너와 인수인계 문서, 자료 서재, 전도회 소통방까지 — 사역을 기획하고 나누는 회의실입니다.',
      heroTags: ['2027 플래너', '사역 인수인계', '원드라이브 서재', '4·9전도회'],
      done: ['2027 올인원 플래너 정리'],
      live: ['사역 기획 회의 준비'],
      tools: [
        { ico: '🗓️', name: '2027 올인원 플래너', href: '../planner-2027/', desc: '2027년 사역 계획과 일정' },
        { ico: '🔁', name: '담당사역 인수인계 · 2027', href: '../handover/', desc: '맡은 사역의 인수인계 문서 정리' },
        { ico: '📚', name: '내 원드라이브 서재', href: '../bookshelf/', desc: '8,817권 PDF 서재 · 원드라이브 바로 열기' },
        { ico: '💬', name: 'CPC 4전도회 소통방', href: '../fellowship-4/', desc: '4전도회 소식과 나눔' },
        { ico: '💬', name: 'CPC 9전도회 소통방', href: '../fellowship-9/', desc: '9전도회 소식과 나눔' }
      ]
    },
    {
      id: '1F', num: '1F', name: '로비 · 카페휴게실', icon: '☕',
      line: '성도님과 이웃이 웃으며 드나드는 로비와 카페',
      desc: '모임 주문과 교회 카페 주문·픽업, 어르신들을 위한 늘푸른대학이 있는 — 사람 냄새 나는 1층입니다.',
      heroTags: ['모임 주문 노트', '교회 카페', '늘푸른대학'],
      done: ['모임 주문 노트 운영'],
      live: ['주일 카페 준비'],
      tools: [
        { ico: '☕', name: '하베스터 모임 주문 노트', href: '../order-note/', desc: '여럿이 카페·식당 주문 받아적기 · 메뉴별 합계·사람별 전달 체크' },
        { ico: '🥤', name: '교회 카페 주문·픽업', href: '../cafe/', desc: '메뉴 사진으로 바로 등록 · 번호 발급과 TV 픽업 모니터' },
        { ico: '🌿', name: '늘푸른대학', href: '../evergreen/', desc: '시니어 사역 수업과 자료' }
      ]
    }
  ];

  function floorById(id) {
    for (var i = 0; i < FLOORS.length; i++) if (FLOORS[i].id === id) return FLOORS[i];
    return null;
  }

  /* ── 상태 ─────────────────────────────────────────────── */
  var state = { fs: 'md', tz: 'LA', last: '7F', done: {}, live: {}, memos: {} };

  function loadState() {
    var saved = {};
    try { saved = JSON.parse(window.localStorage.getItem(STORE_KEY) || '{}') || {}; } catch (e) { saved = {}; }
    state.fs = (saved.fs === 'lg' || saved.fs === 'xl') ? saved.fs : 'md';
    state.tz = saved.tz === 'KR' ? 'KR' : 'LA';
    state.last = saved.last || '7F';
    var sd = saved.done || {}, sl = saved.live || {}, sm = saved.memos || {};
    FLOORS.forEach(function (f) {
      state.done[f.id] = Array.isArray(sd[f.id]) ? sd[f.id].map(String) : f.done.slice();
      state.live[f.id] = Array.isArray(sl[f.id]) ? sl[f.id].map(String) : f.live.slice();
      state.memos[f.id] = (typeof sm[f.id] === 'string') ? sm[f.id] : '';
    });
  }
  function saveState() {
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* 저장소 없음 */ }
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(id) { return document.getElementById(id); }

  /* ── 글씨 크기 ────────────────────────────────────────── */
  function applyFs(fs) {
    state.fs = fs;
    document.documentElement.setAttribute('data-fs', fs);
    var btns = document.querySelectorAll('.fs-ctl button[data-fs]');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-fs') === fs;
      btns[i].classList.toggle('on', on);
      btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    saveState();
  }

  /* ── 실시간 시계 (LA ↔ 한국) ─────────────────────────── */
  function fmtClock(tz) {
    try {
      return new Intl.DateTimeFormat('ko-KR', {
        timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true
      }).format(new Date());
    } catch (e) {
      var d = tz === TZ_KR ? new Date(Date.now() + 9 * 3600 * 1000) : new Date();
      var h = d.getHours(), m = ('0' + d.getMinutes()).slice(-2);
      var ap = h >= 12 ? '오후' : '오전';
      h = h % 12 || 12;
      return ap + ' ' + h + ':' + m;
    }
  }
  function fmtDate(tz) {
    try {
      return new Intl.DateTimeFormat('ko-KR', {
        timeZone: tz, year: 'numeric', month: 'long', day: 'numeric', weekday: 'short'
      }).format(new Date());
    } catch (e) { return ''; }
  }
  function tickClock() {
    var mainEl = $('clkMain'), subEl = $('clkSub'), btn = $('clockBtn');
    if (!mainEl || !subEl) return;
    var la = fmtClock(TZ_LA), kr = fmtClock(TZ_KR);
    if (state.tz === 'KR') {
      mainEl.textContent = kr;
      subEl.textContent = 'LA ' + la;
      btn.setAttribute('title', '한국 시간 · 누르면 LA 시간으로 (' + fmtDate(TZ_KR) + ')');
    } else {
      mainEl.textContent = la;
      subEl.textContent = '서울 ' + kr;
      btn.setAttribute('title', 'LA 시간 · 누르면 한국 시간으로 (' + fmtDate(TZ_LA) + ')');
    }
  }

  /* ── 방문자 수 ────────────────────────────────────────── */
  var visits = { today: null, total: null };
  function fmtNum(n) {
    try { return Number(n || 0).toLocaleString('ko-KR'); } catch (e) { return String(Number(n || 0)); }
  }
  function applyVisits(d) {
    if (!d || typeof d !== 'object') return;
    if (d.today_visits == null && d.total_visits == null) return;
    visits.today = d.today_visits == null ? null : Number(d.today_visits);
    visits.total = d.total_visits == null ? null : Number(d.total_visits);
    var vt = $('vToday'), vn = $('vTotal');
    if (vt) vt.textContent = visits.today == null ? '–' : fmtNum(visits.today);
    if (vn) vn.textContent = visits.total == null ? '–' : fmtNum(visits.total);
    paintBuildingStats();
  }
  function paintBuildingStats() {
    var box = $('buildingStats');
    if (!box) return;
    box.innerHTML =
      '<span class="stat-chip">🏢 <b>7</b>개 층</span>' +
      '<span class="stat-chip">🧰 사역 도구 <b>' + TOTAL_TOOLS + '</b>개</span>' +
      '<span class="stat-chip">👥 오늘 <b>' + (visits.today == null ? '–' : fmtNum(visits.today)) + '</b>명</span>' +
      '<span class="stat-chip">📈 누적 <b>' + (visits.total == null ? '–' : fmtNum(visits.total)) + '</b>명</span>';
  }

  /* ── 사이드바 ─────────────────────────────────────────── */
  var activeRoute = '7F';
  function renderSidebar() {
    var nav = $('floorNav');
    var html = '<button type="button" class="floor-btn is-building" data-route="building">' +
      '<span class="f-num" aria-hidden="true">🏢</span>' +
      '<span><span class="f-name">사옥 전경</span><span class="f-sub">건물 외관 보기</span></span>' +
      '</button>';
    FLOORS.forEach(function (f) {
      html += '<button type="button" class="floor-btn" data-route="' + f.id + '">' +
        '<span class="f-num">' + f.num + '</span>' +
        '<span><span class="f-name">' + esc(f.name) + '</span>' +
        '<span class="f-sub">도구 ' + f.tools.length + '개</span></span>' +
        '</button>';
    });
    nav.innerHTML = html;
  }
  function paintSidebarActive(route) {
    var btns = document.querySelectorAll('#floorNav .floor-btn');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-route') === route;
      btns[i].classList.toggle('is-active', on);
      btns[i].setAttribute('aria-current', on ? 'page' : 'false');
    }
    var bb = $('buildingBtn');
    if (bb) {
      bb.classList.toggle('on', route === 'building');
      bb.setAttribute('aria-pressed', route === 'building' ? 'true' : 'false');
    }
  }

  /* ── 사옥 전경 ────────────────────────────────────────── */
  function renderBuilding() {
    paintBuildingStats();
    var box = $('buildingFloors');
    if (!box) return;
    var html = '';
    FLOORS.forEach(function (f) {
      html += '<button type="button" class="b-floor" data-route="' + f.id + '">' +
        '<span class="bf-num">' + f.num + '</span>' +
        '<span class="bf-body"><span class="bf-name">' + esc(f.icon + ' ' + f.name) + '</span>' +
        '<span class="bf-meta">' + esc(f.line) + ' · 도구 ' + f.tools.length + '개</span></span>' +
        '<span class="bf-go">입장 →</span>' +
        '</button>';
    });
    box.innerHTML = html;
  }

  /* ── 층별 오피스 ──────────────────────────────────────── */
  var currentFloor = null;

  function renderArt(f) {
    var art = $('floorArt');
    if (f.art) {
      art.innerHTML = '<img src="' + esc(f.art) + '?v=20261221b" alt="' + esc(f.artAlt || f.name) + '" width="1250" height="838">' +
        '<span class="art-cap">' + esc(f.num + ' ' + f.name) + '</span>';
    } else {
      var tags = (f.heroTags || []).map(function (t) {
        return '<span class="hero-tag">' + esc(t) + '</span>';
      }).join('');
      art.innerHTML =
        '<div class="floor-hero">' +
          '<span class="hero-code" aria-hidden="true">' + f.num + '</span>' +
          '<span class="hero-ico" aria-hidden="true">' + f.icon + '</span>' +
          '<p class="hero-name">' + esc(f.num + ' ' + f.name) + '</p>' +
          '<p class="hero-line">' + esc(f.line) + '</p>' +
          (tags ? '<div class="hero-tags">' + tags + '</div>' : '') +
        '</div>';
    }
  }

  function renderPeople(f) {
    var sec = $('peopleSec'), grid = $('peopleGrid');
    if (!f.people || !f.people.length) { sec.hidden = true; return; }
    sec.hidden = false;
    grid.innerHTML = f.people.map(function (p) {
      return '<div class="person">' +
        '<span class="p-ava" aria-hidden="true">' + p.ico + '</span>' +
        '<span class="p-body">' +
          '<span class="p-name">' + esc(p.name) +
            '<span class="p-chip' + (p.live ? ' live' : '') + '">' + esc(p.chip) + '</span></span>' +
          '<span class="p-role">' + esc(p.role) + '</span>' +
        '</span>' +
        '</div>';
    }).join('');
  }

  function renderTools(f) {
    var grid = $('toolsGrid');
    $('toolsCount').textContent = f.tools.length + '개 도구';
    grid.innerHTML = f.tools.map(function (t) {
      var ext = t.ext
        ? ' target="_blank" rel="noopener noreferrer"'
        : '';
      return '<a class="tool-card" href="' + esc(t.href) + '"' + ext + '>' +
        '<span class="tool-top"><span class="tool-ico" aria-hidden="true">' + t.ico + '</span>' +
        '<span class="tool-name">' + esc(t.name) + '</span></span>' +
        '<span class="tool-desc">' + esc(t.desc) + '</span>' +
        '<span class="tool-go"><span>바로 열기 →</span>' +
        (t.ext ? '<span class="ext">유튜브 ↗</span>' : '<span class="ext">새 탭 아님 · 같은 창</span>') +
        '</span></a>';
    }).join('');
  }

  function renderList(kind) {
    var f = currentFloor;
    if (!f) return;
    var listEl = $(kind === 'done' ? 'doneList' : 'liveList');
    var countEl = $(kind === 'done' ? 'doneCount' : 'liveCount');
    var arr = state[kind][f.id] || [];
    countEl.textContent = String(arr.length);

    if (!arr.length) {
      listEl.innerHTML = '<li class="status-empty">아직 항목이 없습니다. 아래 버튼으로 추가해 보세요.</li>';
      return;
    }
    var bullet = kind === 'done' ? '✓' : '●';
    var html = '';
    for (var i = 0; i < arr.length; i++) {
      html += '<li data-idx="' + i + '">' +
        '<span class="st-bullet" aria-hidden="true">' + bullet + '</span>' +
        '<span class="st-text" contenteditable="true" role="textbox" aria-label="' +
          (kind === 'done' ? '완료 항목' : '진행 항목') + ' ' + (i + 1) + '" spellcheck="false">' +
          esc(arr[i]) + '</span>' +
        '<button type="button" class="st-del" aria-label="항목 삭제" title="삭제">×</button>' +
        '</li>';
    }
    listEl.innerHTML = html;
  }

  function renderMemo(f) {
    var ta = $('memoInput');
    ta.value = state.memos[f.id] || '';
    ta.placeholder = f.num + ' ' + f.name + '에 남길 메모, 확인할 일, 기도제목을 적어 두세요. 입력하면 이 기기에 바로 저장됩니다.';
    $('memoHint').textContent = '이 기기에 자동 저장';
    $('memoHint').classList.remove('saving');
  }

  function renderFloor(f) {
    currentFloor = f;
    $('floorEyebrow').textContent = 'FLOOR ' + f.num.replace(/F$/, '');
    $('floorTitle').textContent = f.num + ' ' + f.name;
    $('floorPill').textContent = '사역 ' + TOTAL_TOOLS + '개';
    $('floorDesc').textContent = f.desc;
    document.title = f.num + ' ' + f.name + ' · 하베스터 뮤직 AI 오피스';

    renderArt(f);
    renderPeople(f);
    renderTools(f);
    renderList('done');
    renderList('live');
    renderMemo(f);
  }

  /* ── 라우팅 ───────────────────────────────────────────── */
  function routeFromHash() {
    var h = String(window.location.hash || '').replace(/^#\/?/, '').toLowerCase();
    if (h === 'building' || h === 'buildingview') return 'building';
    if (/^[1-7]f$/.test(h)) return h.toUpperCase();
    return '';
  }

  function show(route) {
    if (route !== 'building' && !floorById(route)) route = '7F';
    var prevRoute = activeRoute;
    activeRoute = route;
    var bView = $('buildingView'), fView = $('floorView');
    if (route === 'building') {
      renderBuilding();
      fView.hidden = true;
      bView.hidden = false;
      document.title = '하베스터 뮤직 AI 오피스 · 사옥 전경';
      currentFloor = null;
    } else {
      var f = floorById(route);
      renderFloor(f);
      bView.hidden = true;
      fView.hidden = false;
    }
    paintSidebarActive(route);
    state.last = route;
    saveState();
    if (prevRoute !== route) { try { window.scrollTo(0, 0); } catch (e) { /* 스크롤 불가 환경 */ } }
  }

  function navigate(route, opts) {
    opts = opts || {};
    var h = route === 'building' ? '#building' : '#' + route.toLowerCase();
    if (window.location.hash !== h) {
      if (opts.replace && window.history && window.history.replaceState) {
        window.history.replaceState(null, '', h);
        show(route);
      } else {
        window.location.hash = h; /* hashchange 이벤트 → show */
      }
    } else {
      show(route);
    }
  }

  /* ── 이벤트 바인딩 ────────────────────────────────────── */
  function bindEvents() {
    /* 층 이동 (사이드바·사옥 전경 층 카드) */
    document.addEventListener('click', function (e) {
      var el = e.target.closest && e.target.closest('[data-route]');
      if (!el) return;
      navigate(el.getAttribute('data-route'));
    });

    /* 상단 로고·사옥 전경 버튼 */
    $('brandBtn').addEventListener('click', function () { navigate('building'); });
    $('buildingBtn').addEventListener('click', function () { navigate('building'); });

    /* 시계 시간대 전환 */
    $('clockBtn').addEventListener('click', function () {
      state.tz = state.tz === 'KR' ? 'LA' : 'KR';
      saveState();
      tickClock();
    });

    /* 글씨 크기 */
    var fsWrap = document.querySelector('.fs-ctl');
    fsWrap.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-fs]');
      if (!b) return;
      applyFs(b.getAttribute('data-fs'));
    });

    /* DONE / LIVE 목록 편집 */
    ['done', 'live'].forEach(function (kind) {
      var listEl = $(kind === 'done' ? 'doneList' : 'liveList');
      var addBtn = document.querySelector('.status-add[data-add="' + kind + '"]');

      listEl.addEventListener('input', function (e) {
        var t = e.target.closest ? e.target.closest('.st-text') : null;
        if (!t || !currentFloor) return;
        var li = t.closest('li');
        var idx = Number(li.getAttribute('data-idx'));
        state[kind][currentFloor.id][idx] = t.textContent.replace(/\s+/g, ' ').trim();
        saveState();
      });

      listEl.addEventListener('keydown', function (e) {
        var t = e.target.closest ? e.target.closest('.st-text') : null;
        if (!t) return;
        if (e.key === 'Enter') { e.preventDefault(); t.blur(); }
      });

      listEl.addEventListener('click', function (e) {
        var del = e.target.closest ? e.target.closest('.st-del') : null;
        if (!del || !currentFloor) return;
        var li = del.closest('li');
        var idx = Number(li.getAttribute('data-idx'));
        state[kind][currentFloor.id].splice(idx, 1);
        saveState();
        renderList(kind);
      });

      addBtn.addEventListener('click', function () {
        if (!currentFloor) return;
        state[kind][currentFloor.id].push('');
        saveState();
        renderList(kind);
        var items = listEl.querySelectorAll('.st-text');
        if (items.length) items[items.length - 1].focus();
      });
    });

    /* 메모 */
    var ta = $('memoInput');
    var hintTimer = 0;
    ta.addEventListener('input', function () {
      if (!currentFloor) return;
      state.memos[currentFloor.id] = ta.value;
      saveState();
      var hint = $('memoHint');
      var now = new Date();
      var hh = ('0' + now.getHours()).slice(-2), mm = ('0' + now.getMinutes()).slice(-2);
      hint.textContent = '저장됨 ✓ ' + hh + ':' + mm;
      hint.classList.add('saving');
      if (hintTimer) window.clearTimeout(hintTimer);
      hintTimer = window.setTimeout(function () {
        hint.textContent = '이 기기에 자동 저장';
        hint.classList.remove('saving');
      }, 1600);
    });

    /* 이 층 기본값으로 */
    $('resetFloorBtn').addEventListener('click', function () {
      if (!currentFloor) return;
      var f = currentFloor;
      var ok = window.confirm(f.num + ' ' + f.name + '의 DONE·LIVE 항목과 메모를 처음 기본값으로 되돌릴까요?');
      if (!ok) return;
      state.done[f.id] = f.done.slice();
      state.live[f.id] = f.live.slice();
      state.memos[f.id] = '';
      saveState();
      renderList('done');
      renderList('live');
      renderMemo(f);
    });

    /* 해시 변경 */
    window.addEventListener('hashchange', function () {
      var r = routeFromHash();
      if (r) show(r);
    });
    window.addEventListener('popstate', function () {
      var r = routeFromHash();
      if (r) show(r);
    });

    /* 방문자 수 (portal-nav.js) */
    window.addEventListener('hm:visit-stats', function (e) { applyVisits(e.detail); });
    document.addEventListener('hm:visit-stats', function (e) { applyVisits(e.detail); });
  }

  /* ── 시작 ─────────────────────────────────────────────── */
  function init() {
    loadState();
    applyFs(state.fs);
    renderSidebar();
    bindEvents();
    tickClock();
    window.setInterval(tickClock, 1000);

    var initial = routeFromHash();
    if (initial) {
      show(initial);
      var h = initial === 'building' ? '#building' : '#' + initial.toLowerCase();
      if (window.history && window.history.replaceState) window.history.replaceState(null, '', h);
    } else {
      var last = state.last === 'building' || floorById(state.last) ? state.last : '7F';
      navigate(last, { replace: true });
    }

    /* 이미 도착한 방문자 통계 반영 + 잠시 폴링 */
    applyVisits(window.__hmAppVisitStats);
    var tries = 0;
    var poll = window.setInterval(function () {
      tries++;
      applyVisits(window.__hmAppVisitStats);
      if (visits.total !== null || tries >= 10) window.clearInterval(poll);
    }, 1000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
