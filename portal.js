/* =========================================================
   Harvester Ministry · 사역 통합 포털
   portal.js  ·  v20261207b
   ========================================================= */
(function () {
  'use strict';

  /* ── 카드뉴스 (2026-12-08 이사야 47:1–15 실제 제작본) ──── */
  var CARDS = [
    {
      cover: true,
      theme: 'radial-gradient(circle at 76% 16%,rgba(255,251,238,.85),rgba(255,251,238,0) 30%),radial-gradient(120% 74% at 46% 118%,rgba(255,255,255,.34),rgba(255,255,255,0) 62%),linear-gradient(155deg,#6E8CA8,#A9BCC9 48%,#E4DCCB)',
      kicker: '세리토스장로교회 · 매일성경 묵상',
      ref: '이사야 47장 1절 – 15절',
      title: ['나뿐이라 하던', '도시의 마지막'],
      sub: '우리의 구원자는 만군의 여호와'
    },
    {
      theme: 'linear-gradient(150deg,#8FA693,#C9D6C6 55%,#EDE7D8)',
      num: '01',
      ref: '이사야 47:1–4',
      title: ['티끌에 앉으라'],
      text: '처녀 딸 바벨론은 아직 무너진 적이 없다고 자부했습니다. 그런데 하나님은 그를 티끌에 앉히십니다. 하나님이 무너뜨리시는 자리는 언제나 가장 확실하다 여겼던 그 자리였습니다. <span class="hl2">그 심판의 노래 한가운데 예배의 고백이 놓입니다</span>. 우리에게는 구원자가 계십니다.'
    },
    {
      theme: 'linear-gradient(150deg,#7E86A8,#B7B9D0 55%,#EADFD6)',
      num: '02',
      ref: '이사야 47:5–11',
      title: ['나뿐이라 하던 마음'],
      text: '바벨론은 두 번이나 “나뿐이라 나 외에 다른 이가 없도다”라고 말했습니다. 그 말은 원래 <span class="hl2">하나님만 하실 수 있던 말이었습니다</span>. 죄는 나쁜 일을 하는 것이 아니라 하나님의 자리에 앉으려는 것입니다. 긍휼을 잊은 권력은 늙은이에게 무거운 멍에를 지웠습니다.'
    },
    {
      theme: 'linear-gradient(150deg,#9A7F7B,#CDB4AB 55%,#EFE3D5)',
      num: '03',
      ref: '이사야 47:12–15',
      title: ['구원할 자가 없으리라'],
      text: '그 도시가 평생 의지한 주술과 별 읽기는 마지막 날 아무도 구원하지 못합니다. 그들은 초개 같아서 불에 타고 맙니다. <span class="hl2">그 불은 덥게 할 숯불도, 그 앞에 앉을 만한 불도 아니었습니다</span>. 우리가 잘못 의지한 것은 우리를 구하지도, 따뜻하게 하지도 못합니다. 운명을 읽으려는 노력은 사람을 지치게 할 뿐입니다.'
    },
    {
      theme: 'linear-gradient(150deg,#8E7A4E,#C6B489 55%,#F1E8CF)',
      num: '04',
      ref: '이사야 47:4',
      title: ['우리의 구원자는', '만군의 여호와'],
      text: '<span class="hl2">“우리의 구원자는 그의 이름이 만군의 여호와 이스라엘의 거룩한 이시니라.”</span> 구원자(고엘)는 가까운 친족이 되어 값을 치르고 잃은 것을 되찾아 주는 분입니다. 바벨론에는 구원할 자가 없었지만, 우리에게는 이 이름이 있습니다. 그 이름이 예수 그리스도 안에서 우리에게 오셨습니다.'
    }
  ];

  /* ── 본문 주해 ─────────────────────────────────────────── */
  var EXEGESIS = {
    label: '본문 주해',
    ref: '이사야 47:1–15 · 2026.12.08 새벽예배',
    title: '우리의 구원자는 만군의 여호와',
    thesis: '바벨론은 “나뿐이라 나 외에 다른 이가 없도다”라고 말했습니다. 그 말은 원래 하나님만 하실 수 있는 말이었습니다. 하나님은 그 모든 것이 하루에 무너지는 것을 보여 주시고, 바로 그 심판 한가운데 자기 백성의 고백을 세우십니다.',
    why: '우리를 지키는 것은 우리의 지혜와 안전장치가 아니라 하나님의 긍휼입니다. 충분하다 여기는 순간 긍휼을 잊고, 긍휼을 잊는 순간 약한 자를 짓누르게 됩니다.',
    structure: [
      { key: 'A', title: '1–3절 · 내려와 티끌에 앉으라', text: '세 번의 ‘앉으라’가 왕좌를 땅으로 옮깁니다.' },
      { key: 'B', title: '4절 · 심판 한가운데의 예배', text: '“우리의 구원자는 만군의 여호와 이스라엘의 거룩한 이시니라.”', center: true },
      { key: 'C', title: '5–7절 · 잠잠히 앉으라', text: '긍휼을 잊고 자기 종말을 생각하지 않은 자리.' },
      { key: 'A′', title: '8–11절 · ‘나뿐이라’의 몰락', text: '훔친 언어가 ‘한 날에’, ‘홀연히’ 무너집니다.' },
      { key: 'B′', title: '12–15절 · 구원할 자가 없으리라', text: '‘구원하다’가 세 번 부정되고, 4절의 긍정이 남습니다.' }
    ],
    words: [
      { heb: 'גֹּאֵל', name: '고엘', read: 'go’el', gloss: '구원자, 기업 무를 자 · 4절', note: '가까운 친족이 되어 값을 치르고 잃은 것을 되찾는 분(룻 4장). 히브리서 2:14–17에서 그리스도께 성취되었습니다.' },
      { heb: 'עָפָר', name: '아파르', read: 'afar', gloss: '티끌, 흙먼지 · 1절', note: '“티끌에 앉으라” — 왕좌의 정반대 자리. 하나님이 정하신 낮아짐의 자리입니다.' },
      { heb: 'אֶפֶס', name: '에페스', read: 'ephes', gloss: '나뿐이라, 끝 · 8·10절', note: '45:5과 46:9에서 하나님만 하신 말씀을 바벨론이 두 번 훔쳐 씁니다.' }
    ],
    context: '46장 1–13절의 약속 — “내가 품고 구하여 내리라” — 바로 뒤에 47장이 옵니다. 회복의 약속 다음에, 그 회복을 가로막던 제국의 심판이 옵니다.'
  };

  /* ── 강단 18pt 요약 ────────────────────────────────────── */
  var PULPIT = {
    kicker: '강단 요약 · 18pt',
    title: '우리의 구원자는 만군의 여호와',
    ref: '이사야 47:1–15 · 2026. 12. 8 (화) 새벽예배',
    tag: 'A4 1장',
    verseLabel: '중심 구절 · 47:4',
    verse: '우리의 구원자는 그의 이름이 만군의 여호와 이스라엘의 거룩한 이시니라',
    points: [
      { t: '티끌에 앉으라 — 높아진 자리의 끝', r: '47:1–4', d: '‘처녀 딸’의 자부심에 시녀의 자리를 명하십니다. 그 명령 끝에서 심판의 노래가 예배로 꺾입니다.' },
      { t: '나뿐이라 하는 마음 — 지혜가 너를 유혹하였다', r: '47:5–11', d: '하나님의 말을 훔친 교만, 긍휼을 잊은 권력. 무너짐은 ‘한 날에’, ‘홀연히’ 옵니다.' },
      { t: '구원할 자가 없으리라 — 주술과 별을 의지한 도시', r: '47:12–15', d: '평생 의지한 것이 초개 같아 불에 탑니다. 세 번의 부정 끝에 4절의 긍정이 남습니다.' }
    ],
    question: '나는 무엇을 나의 안전으로 삼고 있습니까? 그것이 무너질 때 내게 남아 있는 고백은 무엇입니까?',
    hymns: ['505장 온 세상이 캄캄하여서', '393장 오 신실하신 주', '549장 내 주여 뜻대로']
  };

  /* ── 미디어 링크 ──────────────────────────────────────── */
  var MEDIA = [
    {
      cls: 'yt', glyph: '▶',
      title: '묵상 쇼츠 · 이사야 47장',
      ref: 'YouTube Shorts · 다음 날 아침 6시(KST) 공개',
      href: 'https://youtube.com/shorts/Yms0XZSdO0o',
      go: '영상 열기'
    },
    {
      cls: 'pod', glyph: '◉',
      title: '매일성경 팟캐스트',
      ref: '본문 낭독 + 오디오 묵상 · 16:9',
      href: 'https://youtu.be/iBlwFRLi4Rs',
      go: '듣기'
    },
    {
      cls: 'blog', glyph: 'N',
      title: '네이버 블로그 묵상',
      ref: '나뿐이라 하던 도시의 마지막',
      href: 'https://blog.naver.com/heaven0115/224508013149',
      go: '글 읽기'
    }
  ];

  /* ── 소그룹 5단계 ─────────────────────────────────────── */
  var GROUP = {
    kicker: '소그룹 · 교재',
    title: '나뿐이라 하던 도시의 마지막',
    ref: '이사야 47:1–15 · 5단계 · 약 50분',
    steps: [
      { n: '1', t: '마음 열기', d: '이번 주에 “나 혼자 감당한다”고 여겼던 일은 무엇이었습니까? 그 일을 누구와 나누었습니까?' },
      { n: '2', t: '본문 읽기', d: '이사야 47:1–15를 함께 읽고, 목소리가 바뀌는 4절을 표시해 봅시다.', q: '심판의 노래 한가운데 왜 예배의 고백이 놓였을까요?' },
      { n: '3', t: '관찰', d: '세 번의 ‘앉으라’(1·5절)와 두 번의 ‘나뿐이라’(8·10절), 그리고 바벨론이 의지한 주술·주문·별(9·12–13절)을 찾아봅시다.', q: '바벨론이 가장 확실하다고 여긴 것은 무엇이었습니까?' },
      { n: '4', t: '해석과 적용', d: '“네 지혜와 네 지식이 너를 유혹하였음이라”(10절) — 우리의 재능이 하나님 자리에 놓였던 때가 있었습니까? 6절의 ‘늙은이의 멍에’처럼, 내가 누군가에게 지운 멍에는 무엇입니까?', q: '오늘 내가 내려놓아야 할 ‘나뿐이라’는 무엇입니까?' },
      { n: '5', t: '마무리 기도', d: '“우리의 구원자는 만군의 여호와”를 함께 고백하며 기도하고, 새찬송가 393장 「오 신실하신 주」로 마칩니다.' }
    ]
  };

  /* ── 사역 도구 40개 ───────────────────────────────────── */
  var CATS = [
    { key: 'all', label: '전체' },
    { key: 'sermon', label: '설교·말씀·미디어' },
    { key: 'admin', label: '교적·심방·행정' },
    { key: 'community', label: '찬양대·전도회·공동체' },
    { key: 'edu', label: '교육·게임·나눔' }
  ];

  var TOOLS = [
    { name: 'CPC 영상광고 나레이션', href: './ad-narration/', ico: '🎙️', cat: 'sermon', isNew: true, desc: '주일 CPC 소식 나레이션 샘플 듣기 · 버전 비교 · 속도 조절 · MP3 다운로드 · 구간별 대본' },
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

  /* ── 유틸 ─────────────────────────────────────────────── */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(id) { return document.getElementById(id); }

  /* ── 카드뉴스 렌더 ────────────────────────────────────── */
  var cnIndex = 0;
  var cnEl = $('cardNews');
  var cnIdxEl = $('cnIndex');
  var cnDotsEl = $('cnDots');

  function renderCardNews() {
    var c = CARDS[cnIndex];
    if (!c) return;
    var html;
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
    cnEl.innerHTML = html;
    if (cnIdxEl) cnIdxEl.textContent = String(cnIndex + 1);
    if (cnDotsEl) {
      Array.prototype.forEach.call(cnDotsEl.children, function (d, i) {
        d.className = 'cn-dot' + (i === cnIndex ? ' is-on' : '');
        d.setAttribute('aria-current', i === cnIndex ? 'true' : 'false');
      });
    }
  }

  function buildDots() {
    if (!cnDotsEl) return;
    cnDotsEl.innerHTML = CARDS.map(function (_, i) {
      return '<button type="button" class="cn-dot" role="tab" aria-label="' + (i + 1) + '번째 카드" data-i="' + i + '"></button>';
    }).join('');
    cnDotsEl.addEventListener('click', function (e) {
      var b = e.target.closest('[data-i]');
      if (!b) return;
      cnIndex = Number(b.getAttribute('data-i'));
      renderCardNews();
    });
  }

  function stepCard(dir) {
    cnIndex = (cnIndex + dir + CARDS.length) % CARDS.length;
    renderCardNews();
  }

  if (cnEl) {
    buildDots();
    renderCardNews();
    $('cnPrev').addEventListener('click', function () { stepCard(-1); });
    $('cnNext').addEventListener('click', function () { stepCard(1); });
    cnEl.setAttribute('tabindex', '0');
    cnEl.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepCard(-1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); stepCard(1); }
    });
  }

  /* ── 주해 렌더 ────────────────────────────────────────── */
  var exBox = $('exegesisBox');
  if (exBox) {
    exBox.innerHTML =
      '<p class="paper-label">' + esc(EXEGESIS.label) + '</p>' +
      '<p class="paper-ref">' + esc(EXEGESIS.ref) + '</p>' +
      '<h3 class="paper-title">' + esc(EXEGESIS.title) + '</h3>' +
      '<div class="paper-quote"><b>중심 명제</b>' + esc(EXEGESIS.thesis) + '</div>' +
      '<div class="paper-h">문학 구조 · A–B–C–A′–B′</div>' +
      '<ul class="struct">' + EXEGESIS.structure.map(function (s) {
        return '<li' + (s.center ? ' class="is-center"' : '') + '>' +
          '<span class="st-key">' + esc(s.key) + '</span>' +
          '<span class="st-txt"><b>' + esc(s.title) + '</b>' + esc(s.text) + '</span></li>';
      }).join('') + '</ul>' +
      '<div class="paper-h">핵심 히브리어</div>' +
      '<div class="words">' + EXEGESIS.words.map(function (w) {
        return '<div class="word">' +
          '<span class="word-heb" lang="he">' + w.heb + '</span>' +
          '<span class="word-meta"><strong>' + esc(w.name) + '</strong><em>' + esc(w.read) + ' · ' + esc(w.gloss) + '</em>' +
          '<p>' + esc(w.note) + '</p></span></div>';
      }).join('') + '</div>' +
      '<div class="paper-quote" style="margin-top:18px;background:#F8FAFC;border-color:var(--line-soft);color:var(--muted)"><b style="color:var(--muted)">전후 문맥</b>' + esc(EXEGESIS.context) + '</div>';
  }

  /* ── 강단 요약 렌더 ───────────────────────────────────── */
  var ptBox = $('pulpitBox');
  if (ptBox) {
    ptBox.innerHTML =
      '<div class="pulpit-head">' +
        '<div class="ph-l"><p>' + esc(PULPIT.kicker) + '</p>' +
        '<h3>' + esc(PULPIT.title) + '</h3>' +
        '<p class="ph-ref">' + esc(PULPIT.ref) + '</p></div>' +
        '<span class="pt-tag">' + esc(PULPIT.tag) + '</span>' +
      '</div>' +
      '<div class="pulpit-verse"><b>' + esc(PULPIT.verseLabel) + '</b>' + esc(PULPIT.verse) + '</div>' +
      '<div class="pt-points">' + PULPIT.points.map(function (p, i) {
        return '<div class="pt-point"><span class="pt-num">' + (i + 1) + '</span>' +
          '<div><h4>' + esc(p.t) + '</h4><p>' + esc(p.r) + ' · ' + esc(p.d) + '</p></div></div>';
      }).join('') + '</div>' +
      '<div class="pulpit-verse" style="border-left-color:var(--indigo);background:var(--indigo-soft);color:var(--indigo-deep)"><b style="color:#5B55C0">오늘의 질문</b>' + esc(PULPIT.question) + '</div>' +
      '<div class="pt-hymns"><b>추천 찬송 · 새찬송가</b><ul>' +
        PULPIT.hymns.map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('') +
      '</ul></div>';
  }

  /* ── 미디어 렌더 ──────────────────────────────────────── */
  var mediaBox = $('mediaBox');
  if (mediaBox) {
    mediaBox.innerHTML = MEDIA.map(function (m) {
      return '<a class="media-card" href="' + m.href + '" target="_blank" rel="noopener">' +
        '<span class="media-ico ' + m.cls + '">' + m.glyph + '</span>' +
        '<span class="media-body"><strong>' + esc(m.title) + '</strong><small>' + esc(m.ref) + '</small></span>' +
        '<span class="media-go">' + esc(m.go) + ' →</span></a>';
    }).join('');
  }

  /* ── 소그룹 렌더 ──────────────────────────────────────── */
  var gBox = $('groupBox');
  if (gBox) {
    gBox.innerHTML =
      '<div class="gs-head"><p>' + esc(GROUP.kicker) + '</p>' +
      '<h3>' + esc(GROUP.title) + '</h3><small>' + esc(GROUP.ref) + '</small></div>' +
      '<ol class="steps">' + GROUP.steps.map(function (s) {
        return '<li class="step"><span class="step-n">' + s.n + '</span>' +
          '<div><h4>' + esc(s.t) + '</h4><p>' + esc(s.d) + '</p>' +
          (s.q ? '<p class="q">' + esc(s.q) + '</p>' : '') + '</div></li>';
      }).join('') + '</ol>';
  }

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
     40개 도구 카드에 작은 배지를 붙이고, 「내 사역 도구」 머리에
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
