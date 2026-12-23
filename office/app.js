/* =========================================================
   하베스터 뮤직 AI 오피스 · app.js  (v20261221d)
   - 7F ~ 1F 층별 오피스 + 사옥 전경 전환
   - 모드 분리: 🌐 외부 공유용 보기(비로그인) ↔ 🔐 내부 업무 모드(로그인)
       · harvester-chat 과 같은 Supabase 인증·같은 origin 세션 저장 키 공유
       · 비로그인 시 내부 도구·DONE/LIVE 현황·업무 메모는 🔒 잠금
   - 실시간 LA / 한국 시간
   - DONE / LIVE 업무 상태·직접 메모 편집 → localStorage (내부 업무 모드)
   - 글씨 크기 (보통/크게/아주 크게) → localStorage
   - portal-nav.js 방문자 집계 연동 (window.__hmAppVisitStats)
   ========================================================= */
(function () {
  'use strict';

  var STORE_KEY = 'hm_office_v1';
  var TOTAL_TOOLS = 31;
  var TZ_LA = 'America/Los_Angeles';
  var TZ_KR = 'Asia/Seoul';

  /* ── harvester-chat 과 공유하는 Supabase 인증 ──────────── */
  var SB_URL = 'https://ucjatlhehtxsynvjvrwb.supabase.co';
  var SB_KEY = 'sb_publishable_Mbq-EqecF3uvYA3XBj8JHw_SpRd4gpD';
  var LS_TOKEN = 'hm_hchat_token_v2';
  var SS_TOKEN = 'hm_hchat_token_ss_v2';
  var LS_LAST_USER = 'hm_hchat_last_user_v1';

  var AUTH_ERR = {
    invalid_credentials: '아이디 또는 비밀번호가 맞지 않습니다.',
    account_disabled: '이용 권한이 회수된 계정입니다. 관리자에게 문의해 주세요.',
    unauthorized: '로그인 세션이 만료되었습니다. 다시 로그인해 주세요.',
    network: '서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.',
    timeout: '응답이 지연되고 있습니다. 잠시 후 다시 시도해 주세요.'
  };

  /* ── 공유용 화면에서도 바로 열 수 있는 도구 ──────────────
     key = 도구의 href. 여기에 없으면 내부 업무 도구(🔒).
     pubHref  = 공유용 화면에서 성도님께 열어 줄 주소
     pubLabel = 공유용 카드에 붙는 작은 안내 문구         */
  var PUBLIC_TOOLS = {
    '../daily-word/': {},
    '../bible-reels/': {},
    '../bible-guide/': {},
    '../choir/': { pubLabel: '입장 코드 필요' },
    '../conti/': {},
    '../hosanna/': { pubLabel: '입장 번호 필요' },
    'https://www.youtube.com/@HarvesterMusic': {},
    '../': {},
    '../share-kit/': {},
    '../games/': { pubHref: '../games/?mode=play', pubLabel: '성도님 폰 참여 화면' },
    '../directory/photo-submit/': {},
    '../order-note/': { pubHref: '../order-note/?store=gaius-coffee&view=member', pubLabel: '성도님 주문 전용 화면' },
    '../cafe/': {},
    '../evergreen/': {}
  };

  function pubInfo(t) {
    return Object.prototype.hasOwnProperty.call(PUBLIC_TOOLS, t.href) ? PUBLIC_TOOLS[t.href] : null;
  }
  function isToolPublic(t) { return !!pubInfo(t); }
  function publicHref(t) { var p = pubInfo(t); return (p && p.pubHref) ? p.pubHref : t.href; }

  /* ── 층별 데이터 (7F → 1F) ───────────────────────────── */
  var FLOORS = [
    {
      id: '7F', num: '7F', name: '대표실 · 비서실', icon: '👑',
      line: '유효석 목사님과 세 비서가 함께하는 하베스터 뮤직 본사',
      desc: '유효석 목사님의 대표실과 하베스터·므두셀라·효석아이패드 세 비서가 자리한 7층입니다. 한 주의 사역과 목회 일정, 운영팀 이야기를 이 층에서 가장 먼저 엽니다.',
      art: 'assets/floor7.png',
      artAlt: '7F 대표실 · 비서실 아트워크 — 유효석 목사님 대표 책상, 라운지 소파, 두 AI 비서 데스크, 창밖 LA 전경',
      done: ['매일성경·출결·기도', '주일 설교 원고 점검', '교적부 이름 변경 확인'],
      live: ['찬양대 · 오피스'],
      people: [
        { ico: '👨‍💼', name: '유효석 목사님', role: '대표 · 세리토스장로교회 부목사', chip: '대표', pubRole: '대표 · 세리토스장로교회 부목사', pubChip: '대표' },
        { ico: '🤖', name: '하베스터', role: '메인 비서 · 대화와 실행 총괄', chip: 'LIVE', live: true, pubRole: '메인 비서 · 대화와 실행 총괄', pubChip: '메인 비서' },
        { ico: '🖥️', name: '므두셀라', role: '보조 비서 · @meudusella2', chip: '동기화', pubRole: '보조 비서 · 운영 지원', pubChip: '보조 비서' },
        { ico: '📱', name: '효석아이패드', role: '보조 비서 · @hyoseogaipaedeu6', chip: '동기화', pubRole: '보조 비서 · 운영 지원', pubChip: '보조 비서' }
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
      art: 'assets/floor6.png',
      artAlt: '6F 매일성경 · 설교실 아트워크 — 펼친 성경과 스탠드 조명이 놓인 설교 준비 책상, 책장, 설교 단상, 마이크',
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
      art: 'assets/floor5.png',
      artAlt: '5F 유튜브 · 찬양스튜디오 아트워크 — 방음 부스와 그랜드피아노, 촬영 카메라와 편집 데스크, 소파 라운지',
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
      line: '사역 도구 31개를 만들고 나누는 개발실',
      desc: '전체 사역 포털과 교회 웹앱을 만들고, 다른 교회·목회자와 나눌 수 있는 도구 모음까지 — 4층에서 시작합니다.',
      art: 'assets/floor4.png',
      artAlt: '4F 교회 웹앱 개발실 아트워크 — 듀얼 모니터 개발 책상 4개, 화이트보드, 서버 랙, 책장',
      heroTags: ['전체 사역 포털', '도구 나눔방', '주보·홈페이지', '레크레이션 게임'],
      done: ['사역 도구 31개 운영', '교회 웹앱 점검'],
      live: ['새 웹앱 개발'],
      tools: [
        { ico: '🏠', name: '전체 사역 포털', href: '../', desc: '통합 포털 전체 도구 36개를 한눈에 모은 사역 포털' },
        { ico: '🎁', name: '교회 사역 도구 나눔방', href: '../share-kit/', desc: '카드뉴스 · 교재 · 행정 양식 나눔' },
        { ico: '⛪', name: '하베스터 주보·홈페이지 스튜디오', href: '../church-web/', desc: '교회 홈페이지 · 모바일 주보 · 관리자/성도 화면 분리 게시' },
        { ico: '🎲', name: '성경 게임방 · 레크레이션 26종', href: '../games/', desc: '어른 터치 퀴즈 · 빙고 4종 · 청장년 초성·이모지 · 찬양 이모지·명대사·연상·넌센스·상식·지령 카드·기억력 · 실시간 폰 참여' }
      ]
    },
    {
      id: '3F', num: '3F', name: '성도 · 교적 행정실', icon: '🗂️',
      line: '성도 한 분 한 분의 이름과 사진, 출석과 보고를 챙기는 곳',
      desc: '세리토스장로교회 교적부를 중심으로 사진 제출, 행정 서류, 출석체크, 주간 사역보고서를 다루는 3층입니다.',
      pubDesc: '성도 한 분 한 분의 이름과 사진, 출석과 소식을 정성껏 챙기는 3층입니다. 성도 사진 제출 화면은 누구나 바로 열 수 있고, 내부 업무 도구는 로그인 후에 열립니다.',
      art: 'assets/floor3.png',
      artAlt: '3F 성도 · 교적 행정실 아트워크 — 서류 캐비닛과 안내 데스크, 복사기, 체크인 태블릿 스탠드',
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
      pubDesc: '사역의 계획과 회의, 자료 정리가 이뤄지는 기획 회의실입니다. 내부 업무 도구는 로그인 후에 열립니다.',
      art: 'assets/floor2.png',
      artAlt: '2F 기획 · 회의실 아트워크 — 긴 우드 회의 테이블과 화이트보드, 벽면 화면, 서재 책장',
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
      art: 'assets/floor1.png',
      artAlt: '1F 로비 · 카페휴게실 아트워크 — 에스프레소 카페 바와 라운지 소파, 카페 테이블, 유리 출입구',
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
  function countTools(f) {
    var pub = 0;
    f.tools.forEach(function (t) { if (isToolPublic(t)) pub++; });
    return { all: f.tools.length, pub: pub, inner: f.tools.length - pub };
  }
  (function () {
    var n = 0;
    FLOORS.forEach(function (f) { n += f.tools.length; });
    TOTAL_TOOLS = n;
  })();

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

  /* ════════════════════════════════════════════════════
     로그인·모드 (🌐 공유용 보기 ↔ 🔐 내부 업무 모드)
     · 토큰은 state(hm_office_v1)와 분리해 harvester-chat 과
       같은 키(hm_hchat_token_v2)에 저장 → 같은 origin 세션 공유
     ════════════════════════════════════════════════════ */
  var auth = { token: '', member: null };
  var preview = false; /* 로그인 상태에서 공유용 화면 미리보기 */
  var activeRoute = '7F';

  function isLoggedIn() { return !!(auth.token && auth.member); }
  function isPublicView() { return !isLoggedIn() || preview; }
  function memberName() { return (auth.member && (auth.member.display_name || auth.member.username)) || ''; }

  function getStoredToken() {
    var ls = '', ss = '';
    try { ls = window.localStorage.getItem(LS_TOKEN) || ''; } catch (e) {}
    try { ss = window.sessionStorage.getItem(SS_TOKEN) || ''; } catch (e) {}
    if (ls) return { token: ls, remember: true };
    if (ss) return { token: ss, remember: false };
    return { token: '', remember: true };
  }
  function storeToken(token, remember) {
    try {
      if (remember) {
        window.localStorage.setItem(LS_TOKEN, token);
        window.sessionStorage.removeItem(SS_TOKEN);
      } else {
        window.sessionStorage.setItem(SS_TOKEN, token);
        window.localStorage.removeItem(LS_TOKEN);
      }
    } catch (e) {}
  }
  function clearStoredToken() {
    try { window.localStorage.removeItem(LS_TOKEN); } catch (e) {}
    try { window.sessionStorage.removeItem(SS_TOKEN); } catch (e) {}
  }
  function getLastUser() {
    try { return window.localStorage.getItem(LS_LAST_USER) || ''; } catch (e) { return ''; }
  }
  function saveLastUser(u) {
    try { window.localStorage.setItem(LS_LAST_USER, u); } catch (e) {}
  }

  function parseJsonLoose(txt) {
    if (!txt) return null;
    try { return JSON.parse(txt); } catch (e) {
      try {
        var m = /\{[\s\S]*\}/.exec(txt);
        if (m) return JSON.parse(m[0]);
      } catch (e2) {}
      return null;
    }
  }

  /* ── harvester-chat 과 같은 Supabase RPC 호출 ───────────── */
  function rpc(name, payload, timeoutMs) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? window.setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, timeoutMs || 15000) : 0;
    return fetch(SB_URL + '/rest/v1/rpc/' + encodeURIComponent(name), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': SB_KEY,
        'Authorization': 'Bearer ' + SB_KEY
      },
      body: JSON.stringify(payload || {}),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      if (timer) window.clearTimeout(timer);
      return res.text().then(function (txt) {
        var data = parseJsonLoose(txt);
        if (!res.ok) {
          var msg = (data && data.message) ? String(data.message) : ('요청 오류 (' + res.status + ')');
          var err = new Error(msg);
          err.code = msg.split('\n')[0].trim();
          err.status = res.status;
          throw err;
        }
        return data;
      });
    }, function (netErr) {
      if (timer) window.clearTimeout(timer);
      if (netErr && netErr.name === 'AbortError') {
        var te = new Error('timeout'); te.code = 'timeout'; throw te;
      }
      var ne = new Error('network'); ne.code = 'network'; throw ne;
    });
  }

  function authErrorText(err) {
    if (!err) return '알 수 없는 오류가 발생했습니다.';
    if (err.code && AUTH_ERR[err.code]) return AUTH_ERR[err.code];
    if (err.message && AUTH_ERR[err.message]) return AUTH_ERR[err.message];
    return err.message || '오류가 발생했습니다.';
  }

  /* ── 로그인 모달 ──────────────────────────────────────── */
  function setLoginMsg(msg) { var el = $('loginMsg'); if (el) el.textContent = msg || ''; }

  function openLogin(toolName) {
    var forEl = $('loginFor');
    if (forEl) {
      if (toolName) {
        forEl.hidden = false;
        forEl.innerHTML = '🔒 <b>' + esc(toolName) + '</b> 도구는 내부 업무 전용입니다. 로그인 후 이용할 수 있습니다.';
      } else {
        forEl.hidden = true;
        forEl.textContent = '';
      }
    }
    setLoginMsg('');
    var u = $('loginUser');
    if (u && !u.value) u.value = getLastUser();
    var p = $('loginPass'); if (p) p.value = '';
    var modal = $('loginModal');
    if (modal) modal.hidden = false;
    document.body.classList.add('modal-open');
    window.setTimeout(function () {
      try { (u && u.value ? $('loginPass') : u).focus(); } catch (e) {}
    }, 60);
  }

  function closeLogin() {
    var modal = $('loginModal');
    if (modal) modal.hidden = true;
    document.body.classList.remove('modal-open');
    setLoginMsg('');
  }

  function doLogin() {
    var username = String($('loginUser').value || '').replace(/\s+/g, ' ').trim().toLowerCase();
    var password = $('loginPass').value || '';
    if (!username) { setLoginMsg('아이디(또는 이메일)를 입력해 주세요.'); try { $('loginUser').focus(); } catch (e) {} return; }
    if (!password) { setLoginMsg('비밀번호를 입력해 주세요.'); try { $('loginPass').focus(); } catch (e) {} return; }

    var btn = $('loginSubmit');
    btn.disabled = true;
    var oldText = btn.textContent;
    btn.textContent = '로그인 중…';
    setLoginMsg('');

    rpc('login_harvester_chat', { p_username: username, p_password: password }, 12000)
      .then(function (res) {
        if (!res || !res.session_token || !res.member) {
          var e = new Error('invalid_credentials'); e.code = 'invalid_credentials'; throw e;
        }
        saveLastUser(username);
        auth.token = res.session_token;
        auth.member = res.member;
        preview = false;
        storeToken(res.session_token, !!$('rememberLogin').checked);
        $('loginPass').value = '';
        closeLogin();
        applyMode();
      })
      .catch(function (err) {
        var code = err && err.code;
        if (code === 'invalid_credentials' || code === 'account_disabled') setLoginMsg(authErrorText(err));
        else setLoginMsg('로그인하지 못했습니다: ' + authErrorText(err));
        if (code === 'invalid_credentials') { try { $('loginPass').select(); } catch (e) {} }
      })
      .then(function () {
        btn.disabled = false;
        btn.textContent = oldText;
      });
  }

  function doLogout() {
    var tok = auth.token;
    clearStoredToken();
    auth.token = '';
    auth.member = null;
    preview = false;
    applyMode();
    if (activeRoute !== 'building') navigate('building');
    if (tok) rpc('logout_harvester_chat', { p_session_token: tok }, 8000).catch(function () { /* 무시 */ });
  }

  function setPreview(on) {
    if (!isLoggedIn()) return;
    preview = !!on;
    applyMode();
  }

  /* ── 저장된 세션(harvester-chat 로그인 포함) 자동 인식 ── */
  function verifyStoredSession() {
    var stored = getStoredToken();
    if (!stored.token) return Promise.resolve(false);
    auth.token = stored.token;
    return rpc('whoami_harvester_chat', { p_session_token: stored.token }, 12000)
      .then(function (res) {
        var m = res && res.member;
        if (!m || !m.id) {
          var e = new Error('unauthorized'); e.code = 'unauthorized'; throw e;
        }
        auth.member = m;
        applyMode();
        return true;
      })
      .catch(function (err) {
        auth.token = '';
        auth.member = null;
        if (err && (err.code === 'unauthorized' || err.status === 401 || err.status === 403)) {
          clearStoredToken();
        }
        applyMode();
        return false;
      });
  }

  /* ── 잠긴 도구 클릭 ──────────────────────────────────── */
  function handleLockedClick(name, href) {
    if (isLoggedIn()) {
      /* 공유용 화면 미리보기 중 → 내부 업무 모드로 돌아가며 연다 */
      preview = false;
      applyMode();
      if (href) window.location.href = href;
      return;
    }
    openLogin(name || '');
  }

  /* ── 헤더 모드 컨트롤 ─────────────────────────────────── */
  function renderModeCtl() {
    var box = $('modeCtl');
    if (!box) return;
    var html = '';
    if (!isLoggedIn()) {
      html += '<span class="mode-pill is-public" title="외부 공유용 화면">🌐 외부 공유용 보기</span>' +
        '<button type="button" class="mode-btn is-login" id="loginBtn">🔐 로그인</button>';
    } else if (preview) {
      html += '<span class="mode-pill is-preview" title="로그인 상태에서 공유용 화면 미리보기">🌐 공유용 화면 미리보기 · ' + esc(memberName()) + '</span>' +
        '<button type="button" class="mode-btn is-internal" id="previewBtn" aria-pressed="true">🔐 내부 업무로 돌아가기</button>' +
        '<button type="button" class="mode-btn" id="logoutBtn">로그아웃</button>';
    } else {
      html += '<span class="mode-pill is-internal" title="로그인됨">🔐 내부 업무 모드 · ' + esc(memberName()) + '</span>' +
        '<button type="button" class="mode-btn" id="previewBtn" aria-pressed="false">🌐 공유용 화면 미리보기</button>' +
        '<button type="button" class="mode-btn" id="logoutBtn">로그아웃</button>';
    }
    box.innerHTML = html;
  }

  function renderBanner() {
    var el = $('modeBanner');
    if (!el) return;
    if (!isLoggedIn()) {
      el.hidden = false;
      el.className = 'mode-banner is-public';
      el.innerHTML = '<span class="mb-ico" aria-hidden="true">🌐</span>' +
        '<span class="mb-text"><b>외부 공유용 화면</b> — 성도·방문자께 공개해도 안전한 도구만 바로 열립니다. 🔒 표시된 내부 업무 도구·현황·메모는 로그인 후에 보입니다.</span>' +
        '<button type="button" class="mb-btn" data-open-login="1">🔐 내부 업무 로그인</button>';
    } else if (preview) {
      el.hidden = false;
      el.className = 'mode-banner is-preview';
      el.innerHTML = '<span class="mb-ico" aria-hidden="true">🌐</span>' +
        '<span class="mb-text"><b>공유용 화면 미리보기 중</b> — 외부 방문자에게 보이는 화면 그대로입니다. (' + esc(memberName()) + ' 님 로그인됨)</span>' +
        '<button type="button" class="mb-btn" id="previewBackBtn">🔐 내부 업무로 돌아가기</button>';
    } else {
      el.hidden = true;
      el.className = 'mode-banner';
      el.innerHTML = '';
    }
  }

  function paintStatusLock(pub) {
    var lock = $('statusLock');
    if (lock) lock.hidden = !pub;
    var cards = document.querySelectorAll('#statusCol .status-card');
    for (var i = 0; i < cards.length; i++) cards[i].hidden = !!pub;
    var memo = $('memoInput'); if (memo) memo.hidden = !!pub;
    var foot = $('memoFoot'); if (foot) foot.hidden = !!pub;
    var hint = $('memoHint'); if (hint) hint.hidden = !!pub;
    var ml = $('memoLock'); if (ml) ml.hidden = !pub;
  }

  /* 
     상단 바가 두 줄로 줄바꿈될 때도 사이드바 sticky 위치가 어긋나지 않게
     실제 topbar 높이를 --top-h 에 반영한다.
  */
  function syncTopbarHeight() {
    var tb = $('topbar');
    if (!tb) return;
    var h = tb.offsetHeight || 64;
    document.documentElement.style.setProperty('--top-h', h + 'px');
  }

  function applyMode() {
    var pub = isPublicView();
    document.body.setAttribute('data-mode', pub ? 'public' : 'internal');
    renderModeCtl();
    renderBanner();
    paintStatusLock(pub);
    renderSidebar();
    if (activeRoute === 'building') {
      renderBuilding();
    } else if (currentFloor) {
      renderFloor(currentFloor);
    }
    paintSidebarActive(activeRoute);
    syncTopbarHeight();
  }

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
    var pubView = isPublicView();
    var pubTools = 0;
    FLOORS.forEach(function (f) { pubTools += countTools(f).pub; });
    box.innerHTML =
      '<span class="stat-chip">🏢 <b>7</b>개 층</span>' +
      '<span class="stat-chip">🧰 사역 도구 <b>' + TOTAL_TOOLS + '</b>개</span>' +
      (pubView ? '<span class="stat-chip">🌐 공개 도구 <b>' + pubTools + '</b>개</span>' : '') +
      '<span class="stat-chip">👥 오늘 <b>' + (visits.today == null ? '–' : fmtNum(visits.today)) + '</b>명</span>' +
      '<span class="stat-chip">📈 누적 <b>' + (visits.total == null ? '–' : fmtNum(visits.total)) + '</b>명</span>' +
      (pubView
        ? '<span class="stat-chip is-mode">🌐 공유용 보기</span>'
        : '<span class="stat-chip is-mode">🔐 내부 업무 모드</span>');
  }

  /* ── 사이드바 ─────────────────────────────────────────── */
  function renderSidebar() {
    var nav = $('floorNav');
    var pubView = isPublicView();
    var html = '<button type="button" class="floor-btn is-building" data-route="building">' +
      '<span class="f-num" aria-hidden="true">🏢</span>' +
      '<span><span class="f-name">사옥 전경</span><span class="f-sub">건물 외관 보기</span></span>' +
      '</button>';
    FLOORS.forEach(function (f) {
      var c = countTools(f);
      var sub = pubView
        ? ('공개 도구 ' + c.pub + '개' + (c.pub ? '' : ' · 🔒 로그인'))
        : ('도구 ' + c.all + '개');
      html += '<button type="button" class="floor-btn' + (pubView ? ' is-public-floor' : '') + '" data-route="' + f.id + '">' +
        '<span class="f-num">' + f.num + '</span>' +
        '<span><span class="f-name">' + esc(f.name) + '</span>' +
        '<span class="f-sub">' + sub + '</span></span>' +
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
    var pubView = isPublicView();
    var html = '';
    FLOORS.forEach(function (f) {
      var c = countTools(f);
      var meta = pubView
        ? (f.line + ' · 공개 도구 ' + c.pub + '개' + (c.inner ? ' · 🔒 내부 ' + c.inner + '개' : ''))
        : (f.line + ' · 도구 ' + c.all + '개');
      html += '<button type="button" class="b-floor' + (pubView ? ' is-public-floor' : '') + '" data-route="' + f.id + '">' +
        '<span class="bf-num">' + f.num + '</span>' +
        '<span class="bf-body"><span class="bf-name">' + esc(f.icon + ' ' + f.name) + '</span>' +
        '<span class="bf-meta">' + esc(meta) + '</span></span>' +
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
      art.innerHTML = '<img src="' + esc(f.art) + '?v=20261221d" alt="' + esc(f.artAlt || f.name) + '" width="1344" height="756">' +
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
    var pubView = isPublicView();
    grid.innerHTML = f.people.map(function (p) {
      /* 공유용 화면: LIVE 칩·비서 핸들(@...)은 숨기고 일반 직함·역할만 */
      var role = (pubView && p.pubRole) ? p.pubRole : p.role;
      var chip = pubView ? (p.pubChip || '') : p.chip;
      var live = !pubView && p.live;
      return '<div class="person">' +
        '<span class="p-ava" aria-hidden="true">' + p.ico + '</span>' +
        '<span class="p-body">' +
          '<span class="p-name">' + esc(p.name) +
            (chip ? '<span class="p-chip' + (live ? ' live' : '') + '">' + esc(chip) + '</span>' : '') +
          '</span>' +
          '<span class="p-role">' + esc(role) + '</span>' +
        '</span>' +
        '</div>';
    }).join('');
  }

  function renderTools(f) {
    var grid = $('toolsGrid');
    var pubView = isPublicView();
    var c = countTools(f);
    $('toolsCount').textContent = pubView
      ? ('공개 ' + c.pub + '개' + (c.inner ? ' · 🔒 내부 ' + c.inner + '개' : ''))
      : (c.all + '개 도구');
    var cards = f.tools.map(function (t) {
      var isPub = isToolPublic(t);

      /* 공유용 화면에서는 내부 업무 도구의 이름·설명을 노출하지 않는다 (아래 요약 카드 1장으로) */
      if (pubView && !isPub) return '';

      var ext = t.ext
        ? ' target="_blank" rel="noopener noreferrer"'
        : '';
      var href = pubView ? publicHref(t) : t.href;
      var note;
      if (t.ext) note = '유튜브 ↗';
      else if (pubView) {
        var p = pubInfo(t);
        note = (p && p.pubLabel) ? p.pubLabel : '새 탭 아님 · 같은 창';
      } else note = '새 탭 아님 · 같은 창';

      return '<a class="tool-card' + (pubView && isPub ? ' is-public-tool' : '') + '" href="' + esc(href) + '"' + ext + '>' +
        '<span class="tool-top"><span class="tool-ico" aria-hidden="true">' + t.ico + '</span>' +
        '<span class="tool-name">' + esc(t.name) + '</span></span>' +
        '<span class="tool-desc">' + esc(t.desc) + '</span>' +
        '<span class="tool-go"><span>바로 열기 →</span>' +
        '<span class="ext">' + esc(note) + '</span></span></a>';
    }).filter(function (h) { return !!h; });

    /* 공유용 화면: 내부 업무 도구는 구체적 이름 없이 잠금 요약 카드 1장으로 */
    if (pubView && c.inner) {
      cards.push('<button type="button" class="tool-card is-locked is-summary" data-locked-name="" data-locked-href="" aria-label="🔒 내부 업무 도구 ' + c.inner + '개 — 로그인 후 열림">' +
        '<span class="tool-top"><span class="tool-ico is-lock-ico" aria-hidden="true">🔒</span>' +
        '<span class="tool-name">내부 업무 도구 <span class="tool-count">' + c.inner + '개</span></span></span>' +
        '<span class="tool-desc">로그인 후 열리는 내부 업무 도구입니다.</span>' +
        '<span class="tool-go"><span class="tool-lock">🔒 로그인 후 열림</span>' +
        '<span class="ext">내부 업무</span></span>' +
        '</button>');
    }
    grid.innerHTML = cards.join('');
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
    $('floorDesc').textContent = (isPublicView() && f.pubDesc) ? f.pubDesc : f.desc;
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
    paintStatusLock(isPublicView());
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

    /* 잠긴 내부 도구 카드 · 로그인 열기 버튼 */
    document.addEventListener('click', function (e) {
      var lk = e.target.closest ? e.target.closest('.tool-card.is-locked') : null;
      if (lk) {
        e.preventDefault();
        handleLockedClick(lk.getAttribute('data-locked-name') || '', lk.getAttribute('data-locked-href') || '');
        return;
      }
      var ob = e.target.closest ? e.target.closest('[data-open-login]') : null;
      if (ob) {
        e.preventDefault();
        openLogin('');
        return;
      }
      var pb = e.target.closest ? e.target.closest('#previewBackBtn') : null;
      if (pb) {
        e.preventDefault();
        setPreview(false);
      }
    });

    /* 헤더 모드 컨트롤 (로그인 · 미리보기 토글 · 로그아웃) */
    $('modeCtl').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      if (b.id === 'loginBtn') openLogin('');
      else if (b.id === 'logoutBtn') doLogout();
      else if (b.id === 'previewBtn') setPreview(!preview);
    });

    /* 로그인 모달 */
    $('loginForm').addEventListener('submit', function (e) {
      e.preventDefault();
      doLogin();
    });
    $('loginClose').addEventListener('click', function () { closeLogin(); });
    $('loginModal').addEventListener('mousedown', function (e) {
      if (e.target === $('loginModal')) closeLogin();
    });
    document.addEventListener('keydown', function (e) {
      var modal = $('loginModal');
      if (e.key === 'Escape' && modal && !modal.hidden) {
        e.preventDefault();
        closeLogin();
      }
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
    bindEvents();
    tickClock();
    window.setInterval(tickClock, 1000);

    /* 상단 바 높이 추적 (두 줄로 바뀌어도 사이드바가 겹치지 않게) */
    syncTopbarHeight();
    if (typeof ResizeObserver !== 'undefined' && $('topbar')) {
      (new ResizeObserver(syncTopbarHeight)).observe($('topbar'));
    } else {
      window.addEventListener('resize', syncTopbarHeight);
    }

    /* 저장된 harvester-chat 세션이 있으면 내부 업무 모드로 시작 */
    var pending = !!getStoredToken().token;
    if (pending) {
      auth.token = getStoredToken().token;
    }
    applyMode();

    var initial = routeFromHash();
    if (initial) {
      show(initial);
      var h = initial === 'building' ? '#building' : '#' + initial.toLowerCase();
      if (window.history && window.history.replaceState) window.history.replaceState(null, '', h);
    } else if (pending) {
      var lastP = state.last === 'building' || floorById(state.last) ? state.last : '7F';
      navigate(lastP, { replace: true });
    } else {
      /* 비로그인 기본 화면 = 🌐 외부 공유용 사옥 전경 */
      navigate('building', { replace: true });
    }

    if (pending) {
      verifyStoredSession().then(function (ok) {
        if (!ok && !initial && activeRoute !== 'building') navigate('building', { replace: true });
      });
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
