/* =========================================================
   하베스터 워십플로우 · app.js
   100% 무료 · 무제한 한국어 예배 올인원 웹앱
   - 예배 순서표(주보 파싱·역할 필터·시각 자동 계산·인쇄)
   - 찬양·송폼 라이브러리 · PPTX 내보내기
   - 설교·성경 빠른 슬라이드
   - 현장 송출 창(?mode=live) · 무대 프롬프터(?mode=stage) 실시간 동기화
   - 움직이는 예배 배경 스튜디오(PNG·WebM)
   - 달력 일정 · JSON 백업 · 방문자 집계
   ========================================================= */
(function () {
  'use strict';

  /* ─────────────────────────────────────────────────────────
     0. 공통 유틸 · 상수
     ───────────────────────────────────────────────────────── */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function uid(p) { return (p || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function clamp(v, a, b) { v = Number(v); if (!isFinite(v)) v = a; return Math.max(a, Math.min(b, v)); }
  function ymd(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function todayStr() { return ymd(new Date()); }
  function parseHM(str) {
    var m = /^(\d{1,2}):(\d{2})/.exec(String(str || ''));
    if (!m) return 11 * 60;
    return clamp(parseInt(m[1], 10), 0, 23) * 60 + clamp(parseInt(m[2], 10), 0, 59);
  }
  function fmtHM(mins) {
    mins = Math.round(mins);
    mins = ((mins % 1440) + 1440) % 1440;
    return pad2(Math.floor(mins / 60)) + ':' + pad2(mins % 60);
  }
  function fmtDateKR(dstr) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dstr || '');
    if (!m) return dstr || '';
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return m[1] + '년 ' + (+m[2]) + '월 ' + (+m[3]) + '일 ' + ['일', '월', '화', '수', '목', '금', '토'][d.getDay()] + '요일';
  }
  function nowStamp() {
    var d = new Date();
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds());
  }
  function fmtNum(n) { return Number(n || 0).toLocaleString('ko-KR'); }
  function remSec(t) {
    if (!t) return 0;
    if (t.running && t.endsAt) return Math.round((t.endsAt - Date.now()) / 1000);
    return Math.round(Number(t.remaining) || 0);
  }
  function fmtTimer(sec) {
    var neg = sec < 0; var s = Math.abs(Math.round(sec));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
    var out = (h > 0 ? h + ':' : '') + pad2(m) + ':' + pad2(ss);
    return (neg ? '-' : '') + out;
  }

  var KEYS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  var FONTS = {
    sans: "'Pretendard','Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif",
    serif: "'Nanum Myeongjo','AppleMyungjo','Batang',Georgia,serif",
    round: "'Apple SD Gothic Neo','Pretendard','Malgun Gothic',sans-serif"
  };
  var TYPES = {
    praise: { label: '찬양', ico: '🎵', role: '찬양팀', min: 10 },
    response: { label: '응답 찬양', ico: '🙌', role: '찬양팀', min: 5 },
    hymn: { label: '찬송', ico: '🎶', role: '방송팀', min: 3 },
    prayer: { label: '대표기도', ico: '🙏', role: '설교자', min: 3 },
    bible: { label: '성경봉독', ico: '📖', role: '설교자', min: 2 },
    sermon: { label: '설교', ico: '🎤', role: '설교자', min: 25 },
    offering: { label: '봉헌', ico: '🎁', role: '방송팀', min: 5 },
    benediction: { label: '축도', ico: '✝️', role: '설교자', min: 1 },
    other: { label: '기타', ico: '📌', role: '', min: 3 }
  };
  var KIND_LABELS = { verse: '절', chorus: '후렴', bridge: '브릿지', interlude: '간주' };
  var ROLES = ['전체', '찬양팀', '설교자', '방송팀'];

  var STORAGE_KEY = 'harvester_worshipflow_v1';
  var SNAP_KEY = 'harvester_wf_snapshot_v1';
  var BUS_KEY = 'wf_bus';
  var CH_NAME = 'harvester-worshipflow';
  var TAB_ID = Math.random().toString(36).slice(2, 10);
  var MODE = (new URLSearchParams(location.search).get('mode') || 'app');
  if (MODE !== 'live' && MODE !== 'stage') MODE = 'app';

  /* ─────────────────────────────────────────────────────────
     1. 샘플 데이터 시드
     ───────────────────────────────────────────────────────── */
  function mkSong(title, artist, key, blockSpecs, formSpecs) {
    var blocks = blockSpecs.map(function (b) { return { id: uid('b'), kind: b[0], label: b[1], text: b[2] }; });
    var byLabel = {};
    blocks.forEach(function (b) { byLabel[b.label] = b.id; });
    var forms = formSpecs.map(function (f) {
      return { id: uid('f'), name: f[0], seq: f[1].map(function (l) { return byLabel[l]; }).filter(Boolean) };
    });
    return { id: uid('sg'), title: title, artist: artist, key: key, blocks: blocks, forms: forms };
  }

  function makeSlide(kind, title, label, lines, extra) {
    var s = { id: uid('sl'), kind: kind, title: title || '', label: label || '', lines: lines || [] };
    if (extra) Object.keys(extra).forEach(function (k) { s[k] = extra[k]; });
    return s;
  }

  function chunkLines(lines, size) {
    var out = [];
    for (var i = 0; i < lines.length; i += size) out.push(lines.slice(i, i + size));
    return out;
  }

  function seedData() {
    var song1 = mkSong('만복의 근원 하나님', '찬송가 1장', 'G', [
      ['verse', '1절', '만복의 근원 하나님\n찬송 받으옵소서\n온 백성 귀한 주 이름\n찬송합니다'],
      ['verse', '2절', '찬양 성부 성자 성령\n삼위의 하나님\n모든 영광 모든 존귀\n영원히 받으소서']
    ], [
      ['1절 → 2절', ['1절', '2절']]
    ]);
    var song2 = mkSong('내 주를 가까이 하게 함은', '찬송가 384장', 'G', [
      ['verse', '1절', '내 주를 가까이 하게 함은\n십자가 짐 같은 고생이나\n내 일생 소원은 늘 찬송하면서\n주께 더 나아가기 원하네'],
      ['chorus', '후렴', '내 주를 가까이 하려 함은\n더욱 주님께로 나아감이라\n세상의 헛된 맛 버리고\n주님께로 나아가려네'],
      ['verse', '2절', '내 주를 가까이 하게 함은\n큰 환난 당해도 두렵지 않네\n세상이 나를 버려도 주님은\n나를 떠나지 않으시리라']
    ], [
      ['1절 → 후렴 → 2절 → 후렴', ['1절', '후렴', '2절', '후렴']],
      ['1절 → 후렴', ['1절', '후렴']]
    ]);
    var song3 = mkSong('주와 같이 길 가는 것', '찬송가 432장', 'E', [
      ['verse', '1절', '주와 같이 길 가는 것\n즐거운 일 아닌가\n우리 주님 걸어가신\n발자취를 밟겠네'],
      ['chorus', '후렴', '한 걸음씩 걸어갈 때\n봄이 골짜기 지나듯\n우리 주님 영접하리\n반가운 걸음으로'],
      ['verse', '2절', '이 세상 살아가는 동안\n주님 함께 계시니\n세상 근심 걱정들이\n나를 주저앉히지 못하네']
    ], [
      ['1절 → 후렴 → 2절 → 후렴', ['1절', '후렴', '2절', '후렴']]
    ]);
    var song4 = mkSong('예수 사랑하심은', '찬송가 369장', 'F', [
      ['verse', '1절', '예수 사랑하심은\n거룩하신 말일세\n여러 성도 증언하되\n우리도 증언하네'],
      ['verse', '2절', '우리를 사랑하사\n우리 주가 죽으시고\n흘리신 발자취를\n밟아가게 하시네']
    ], [
      ['1절 → 2절', ['1절', '2절']],
      ['1절 → 2절 → 1절', ['1절', '2절', '1절']]
    ]);
    var songs = [song1, song2, song3, song4];

    var ps23 = [
      '여호와는 나의 목자시니 내게 부족함이 없으리로다',
      '그가 나를 푸른 풀밭에 누이시며 쉴 만한 물 가로 인도하시는도다',
      '내 영혼을 소생시키시고 자기 이름을 위하여 의의 길로 인도하시는도다',
      '내가 사망의 음침한 골짜기로 다닐지라도 해를 두려워하지 않을 것은 주께서 나와 함께 하심이라'
    ];
    var mk43 = [
      '그 날 저물 때에 제자들에게 이르시되 우리가 저편으로 건너가자 하시니',
      '그들이 무리를 떠나 예수는 배에 계신 그대로 모시고 가매 다른 배들도 함께 하더니',
      '큰 광풍이 일어나며 물결이 배에 부딪쳐 들어와 배에 가득하게 되었더니',
      '예수께서는 고물에서 베개를 베고 주무시더니 제자들이 깨우며 이르되 선생님이여 우리가 죽게 된 것을 돌보지 아니하시나이까 하니',
      '예수께서 깨어 바람을 꾸짖으시며 바다더러 이르시되 잠잠하라 고요하라 하시니 바람이 그치고 아주 잔잔하여지더라',
      '이에 크게 두려워하여 서로 말하되 이가 누구이기에 바람과 바다도 순종하는가 하였더니'
    ];

    /* ── 주일 2부 예배 ── */
    var it1a = { id: uid('it'), type: 'praise', title: '찬양', owner: '찬양팀', minutes: 10, role: '찬양팀', note: '', songId: song1.id, formId: song1.forms[0].id, key: song1.key, done: false };
    var it1b = { id: uid('it'), type: 'prayer', title: '대표기도', owner: '대표기도자', minutes: 3, role: '설교자', note: '' };
    var it1c = { id: uid('it'), type: 'bible', title: '성경봉독', owner: '설교자', minutes: 2, role: '설교자', note: '시편 23편 1–4절' };
    var it1d = { id: uid('it'), type: 'sermon', title: '설교', owner: '유효석 목사', minutes: 25, role: '설교자', note: '골짜기에서도 함께' };
    var it1e = { id: uid('it'), type: 'response', title: '응답 찬양', owner: '찬양팀', minutes: 5, role: '찬양팀', note: '', songId: song3.id, formId: song3.forms[0].id, key: song3.key };
    var it1f = { id: uid('it'), type: 'offering', title: '봉헌', owner: '예배 인도자', minutes: 5, role: '방송팀', note: '' };
    var it1g = { id: uid('it'), type: 'benediction', title: '축도', owner: '유효석 목사', minutes: 1, role: '설교자', note: '' };

    var slides1 = [];
    slides1 = slides1.concat(genSongSlides(song1, it1a.formId, it1a.key, it1a.id));
    chunkLines(ps23, 2).forEach(function (c) {
      slides1.push(makeSlide('bible', '시편 23편 1–4절', '', c, { itemId: it1c.id }));
    });
    [
      ['골짜기에서도 함께', '시편 23편 1–4절'],
      ['내가 사망의 음침한 골짜기로 다닐지라도', '해를 두려워하지 않을 것은 주께서 나와 함께 하심이라'],
      ['1. 목자가 양을 쉬게 하는 곳', '푸른 풀밭과 쉴 만한 물가로 이끄시는 은혜'],
      ['2. 길이 어두워도 두렵지 않은 이유', '함께 걸어가시는 목자 · 임마누엘의 약속'],
      ['3. 이번 주에 내가 곁을 지켜 줄 한 사람', '골짜기를 지나는 이에게 손 내밀어 주는 공동체']
    ].forEach(function (ls) {
      slides1.push(makeSlide('sermon', '골짜기에서도 함께', '', ls, { itemId: it1d.id }));
    });
    slides1 = slides1.concat(genSongSlides(song3, it1e.formId, it1e.key, it1e.id));

    var svc1 = {
      id: uid('sv'), name: '주일 2부 예배', date: '2027-01-03', startTime: '11:00', repeatWeekly: true,
      items: [it1a, it1b, it1c, it1d, it1e, it1f, it1g], slides: slides1
    };

    /* ── 청년/수요예배 ── */
    var it2a = { id: uid('it'), type: 'praise', title: '찬양', owner: '찬양팀', minutes: 15, role: '찬양팀', note: '', songId: song2.id, formId: song2.forms[0].id, key: song2.key };
    var it2b = { id: uid('it'), type: 'prayer', title: '대표기도', owner: '청년부 리더', minutes: 3, role: '설교자', note: '' };
    var it2c = { id: uid('it'), type: 'bible', title: '성경 봉독', owner: '설교자', minutes: 2, role: '설교자', note: '마가복음 4:35–41' };
    var it2d = { id: uid('it'), type: 'sermon', title: '설교', owner: '청년부 담당 목사', minutes: 20, role: '설교자', note: '광풍 한가운데 계신 주님' };
    var it2e = { id: uid('it'), type: 'response', title: '응답 찬양', owner: '찬양팀', minutes: 5, role: '찬양팀', note: '', songId: song4.id, formId: song4.forms[0].id, key: song4.key };
    var it2f = { id: uid('it'), type: 'offering', title: '광고·봉헌', owner: '예배 인도자', minutes: 5, role: '방송팀', note: '' };
    var it2g = { id: uid('it'), type: 'benediction', title: '축도', owner: '청년부 담당 목사', minutes: 1, role: '설교자', note: '' };

    var slides2 = [];
    slides2 = slides2.concat(genSongSlides(song2, it2a.formId, it2a.key, it2a.id));
    chunkLines(mk43, 2).forEach(function (c) {
      slides2.push(makeSlide('bible', '마가복음 4:35–41', '', c, { itemId: it2c.id }));
    });
    [
      ['광풍 한가운데 계신 주님', '마가복음 4:35–41'],
      ['큰 광풍이 일어나 배에 물이 가득하게 되었더니', '예수께서는 고물에서 베개를 베고 주무시더니'],
      ['제자들이 깨우며 외쳤습니다', '“선생님이여 우리가 죽게 된 것을 돌보지 아니하시나이까”'],
      ['예수께서 깨어 바람과 바다를 꾸짖으시니', '바람이 그치고 아주 잔잔하여지더라'],
      ['이가 누구이기에 바람과 바다도 순종하는가', '광풍 한가운데서도 함께 계시는 주님을 신뢰합시다']
    ].forEach(function (ls) {
      slides2.push(makeSlide('sermon', '광풍 한가운데 계신 주님', '', ls, { itemId: it2d.id }));
    });
    slides2 = slides2.concat(genSongSlides(song4, it2e.formId, it2e.key, it2e.id));

    var svc2 = {
      id: uid('sv'), name: '청년/수요예배', date: '2027-01-06', startTime: '19:30', repeatWeekly: true,
      items: [it2a, it2b, it2c, it2d, it2e, it2f, it2g], slides: slides2
    };

    var bg = { preset: 'mist', photo: null, light: 1, hue: 0, speed: 1, dim: 0.38 };
    return {
      v: 1,
      churchName: '세리토스 장로교회',
      theme: 'dark',
      currentServiceId: svc1.id,
      services: [svc1, svc2],
      songs: songs,
      bg: clone(bg),
      studio: clone(bg),
      text: { font: 'sans', size: 1, pos: 'center', align: 'center' },
      timer: { total: 1800, remaining: 1800, running: false, endsAt: null },
      bgApplied: false
    };
  }

  function genSongSlides(song, formId, key, itemId) {
    if (!song) return [];
    var form = (song.forms || []).filter(function (f) { return f.id === formId; })[0] || (song.forms || [])[0];
    var seq = form && form.seq && form.seq.length ? form.seq : song.blocks.map(function (b) { return b.id; });
    var k = key || song.key || '';
    var out = [];
    seq.forEach(function (bid) {
      var b = song.blocks.filter(function (x) { return x.id === bid; })[0];
      if (!b) return;
      var ls = String(b.text || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
      if (!ls.length) {
        out.push(makeSlide('song', song.title, b.label || KIND_LABELS[b.kind] || '', ['🎵 ' + (b.label || '간주')], { key: k, songId: song.id, formId: form ? form.id : '', formName: form ? form.name : '', itemId: itemId || '' }));
        return;
      }
      chunkLines(ls, 2).forEach(function (c) {
        out.push(makeSlide('song', song.title, b.label || KIND_LABELS[b.kind] || '', c, { key: k, songId: song.id, formId: form ? form.id : '', formName: form ? form.name : '', itemId: itemId || '' }));
      });
    });
    return out;
  }

  /* ─────────────────────────────────────────────────────────
     2. 상태 로드 · 저장
     ───────────────────────────────────────────────────────── */
  function normalize(st) {
    if (!st || typeof st !== 'object') return null;
    var d = seedData();
    st.churchName = st.churchName || d.churchName;
    st.theme = st.theme === 'light' ? 'light' : 'dark';
    st.services = Array.isArray(st.services) ? st.services : [];
    st.services.forEach(function (sv) {
      sv.id = sv.id || uid('sv');
      sv.name = sv.name || '예배';
      sv.date = sv.date || todayStr();
      sv.startTime = sv.startTime || '11:00';
      sv.items = Array.isArray(sv.items) ? sv.items : [];
      sv.slides = Array.isArray(sv.slides) ? sv.slides : [];
      sv.items.forEach(function (it) { it.id = it.id || uid('it'); it.minutes = Number(it.minutes) || 0; });
      sv.slides.forEach(function (s) { s.id = s.id || uid('sl'); s.lines = Array.isArray(s.lines) ? s.lines : []; });
    });
    if (!st.services.length) st.services = d.services;
    if (!st.currentServiceId || !st.services.some(function (s) { return s.id === st.currentServiceId; })) st.currentServiceId = st.services[0].id;
    st.songs = Array.isArray(st.songs) ? st.songs : d.songs;
    st.songs.forEach(function (sg) {
      sg.id = sg.id || uid('sg');
      sg.blocks = Array.isArray(sg.blocks) ? sg.blocks : [];
      sg.forms = Array.isArray(sg.forms) ? sg.forms : [];
      sg.blocks.forEach(function (b) { b.id = b.id || uid('b'); });
      sg.forms.forEach(function (f) { f.id = f.id || uid('f'); f.seq = Array.isArray(f.seq) ? f.seq : []; });
    });
    st.bg = Object.assign({ preset: 'mist', photo: null, light: 1, hue: 0, speed: 1, dim: 0.38 }, st.bg || {});
    st.studio = Object.assign({}, st.bg, st.studio || {});
    st.text = Object.assign({ font: 'sans', size: 1, pos: 'center', align: 'center' }, st.text || {});
    st.timer = Object.assign({ total: 1800, remaining: 1800, running: false, endsAt: null }, st.timer || {});
    if (st.timer.running && !st.timer.endsAt) { st.timer.running = false; st.timer.remaining = 1800; }
    st.bgApplied = !!st.bgApplied;
    return st;
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return normalize(JSON.parse(raw));
    } catch (e) { return null; }
  }
  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(S));
      var el = $('#saveStatus');
      if (el) el.textContent = '자동 저장됨 · ' + nowStamp();
    } catch (e) {
      toast('저장 공간이 부족합니다. 사진 배경을 줄이거나 JSON 백업 후 정리해 주세요.');
    }
  }

  var S = loadState() || seedData();
  var selSongId = S.songs.length ? S.songs[0].id : null;
  var selChat = null;
  var parsedItems = null;
  var sermonChunks = [];
  var calY, calM, calSelected;
  (function initCalVars() {
    var t = new Date();
    calY = t.getFullYear(); calM = t.getMonth(); calSelected = todayStr();
  })();
  var liveState = { index: 0, blackout: false, logo: false, blank: false, msg: { text: '', at: 0 } };
  var snapRev = 0;
  var exportUnits = [];

  function curSvc() {
    var sv = S.services.filter(function (s) { return s.id === S.currentServiceId; })[0];
    if (!sv) { sv = S.services[0]; S.currentServiceId = sv.id; }
    return sv;
  }

  /* ─────────────────────────────────────────────────────────
     3. 토스트
     ───────────────────────────────────────────────────────── */
  var toastTimer = 0;
  function toast(msg) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('on'); }, 2600);
  }

  /* ─────────────────────────────────────────────────────────
     4. 브라우저 탭 간 동기화 버스
     ───────────────────────────────────────────────────────── */
  var bus = {
    bc: null, listeners: [], _seq: 0, _seen: {},
    init: function () {
      try {
        if (typeof BroadcastChannel !== 'undefined') {
          this.bc = new BroadcastChannel(CH_NAME);
          var self = this;
          this.bc.onmessage = function (e) { self.emit(e.data); };
        }
      } catch (e) { this.bc = null; }
      var self2 = this;
      window.addEventListener('storage', function (e) {
        if (e.key === BUS_KEY && e.newValue) {
          try { var m = JSON.parse(e.newValue); if (m && m._from !== TAB_ID) self2.emit(m); } catch (err) {}
        }
      });
    },
    send: function (msg) {
      this._seq += 1;
      msg._from = TAB_ID;
      msg._mid = TAB_ID + ':' + this._seq;
      /* BroadcastChannel + localStorage 이중 전송 — 다른 탭에서 둘 다 도착해도 _mid로 한 번만 처리한다 */
      try { if (this.bc) this.bc.postMessage(msg); } catch (e) { this.bc = null; }
      try { localStorage.setItem(BUS_KEY, JSON.stringify(Object.assign({}, msg, { _n: Date.now() + Math.random() }))); } catch (e) {}
    },
    emit: function (msg) {
      if (!msg || msg._from === TAB_ID) return;
      var mid = msg._mid || ('m:' + (msg.type || '') + ':' + (msg.at || '') + ':' + (msg.snapshot && msg.snapshot.rev) + ':' + (msg.action || '') + ':' + (msg.what || '') + ':' + (msg.text || ''));
      if (this._seen[mid]) return;
      this._seen[mid] = Date.now();
      var keys = Object.keys(this._seen);
      if (keys.length > 200) {
        var now = Date.now();
        keys.forEach(function (k) { if (now - bus._seen[k] > 15000) delete bus._seen[k]; });
      }
      this.listeners.forEach(function (fn) { try { fn(msg); } catch (e) { console.error(e); } });
    },
    on: function (fn) { this.listeners.push(fn); }
  };

  /* ─────────────────────────────────────────────────────────
     5. 스냅샷(송출 상태) 만들기 · 배포
     ───────────────────────────────────────────────────────── */
  function bgToSnap(b) {
    return { preset: b.preset || 'mist', photo: b.photo || null, light: b.light == null ? 1 : b.light, hue: b.hue || 0, speed: b.speed == null ? 1 : b.speed, dim: b.dim == null ? 0.38 : b.dim };
  }

  function publishSnapshot() {
    var svc = curSvc();
    var slides = (svc.slides || []).map(function (s) {
      return { id: s.id, kind: s.kind, title: s.title || '', label: s.label || '', lines: s.lines || [], key: s.key || '', formName: s.formName || '' };
    });
    if (liveState.index >= slides.length) liveState.index = slides.length ? slides.length - 1 : 0;
    if (liveState.index < 0) liveState.index = 0;
    snapRev += 1;
    var snap = {
      rev: snapRev,
      at: Date.now(),
      churchName: S.churchName,
      serviceName: svc.name,
      serviceDate: svc.date,
      serviceTime: svc.startTime,
      slides: slides,
      index: liveState.index,
      blackout: !!liveState.blackout,
      logo: !!liveState.logo,
      blank: !!liveState.blank,
      bg: bgToSnap(S.bg),
      text: { font: S.text.font, size: S.text.size, pos: S.text.pos, align: S.text.align },
      timer: clone(S.timer),
      msg: { text: liveState.msg.text || '', at: liveState.msg.at || 0 }
    };
    try { localStorage.setItem(SNAP_KEY, JSON.stringify(snap)); } catch (e) {}
    bus.send({ type: 'state', snapshot: snap });
    if (MODE === 'app') {
      renderPreview();
      renderLiveDynamic();
    }
    return snap;
  }

  /* ─────────────────────────────────────────────────────────
     6. 메인 앱: 테마 · 탭 · 공통 동작
     ───────────────────────────────────────────────────────── */
  function applyTheme(t) {
    S.theme = t === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', S.theme);
    var b = $('#btnTheme');
    if (b) b.textContent = S.theme === 'dark' ? '🌙' : '☀️';
    $$('#setTheme [data-theme-set]').forEach(function (x) { x.classList.toggle('is-on', x.getAttribute('data-theme-set') === S.theme); });
  }

  function setTab(name) {
    $$('#tabs .tab').forEach(function (t) {
      var on = t.getAttribute('data-tab') === name;
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('.tab-panel').forEach(function (p) {
      p.classList.toggle('is-on', p.id === 'tab-' + name);
    });
    if (name === 'studio') { renderStudio(); if (studioEngine) studioEngine.resize(); }
    if (name === 'calendar') renderCalendar();
    if (name === 'live') { renderLiveTab(); }
    if (name === 'service') renderServiceTab();
    if (name === 'songs') { renderSongList(); renderSongEditor(); }
    if (name === 'slides') renderSlidesTab();
    syncEnginesWithTab(name);
  }

  /* 보이는 탭의 캔버스 배경만 애니메이션한다 (배터리 · 성능 절약) */
  function syncEnginesWithTab(name) {
    if (MODE !== 'app') return;
    if (previewEngine) { if (name === 'live') previewEngine.start(); else previewEngine.stop(); }
    if (studioEngine) { if (name === 'studio') studioEngine.start(); else studioEngine.stop(); }
  }

  function renderHeader() {
    $('#hdrChurch').textContent = S.churchName;
    $('#previewLogoChurch').textContent = S.churchName;
  }

  function renderAll() {
    applyTheme(S.theme);
    renderHeader();
    renderSvcChips();
    renderServiceTab();
    renderSongList();
    renderSongEditor();
    renderSlidesTab();
    renderLiveTab();
    renderStudio();
    renderSettings();
    renderCalendar();
    renderVisitStats();
    publishSnapshot();
  }

  /* ─────────────────────────────────────────────────────────
     7. 예배 순서표 탭
     ───────────────────────────────────────────────────────── */
  function parseRoleFilter() { return document.body.getAttribute('data-role-filter') || '전체'; }

  function schedule(svc) {
    var t = parseHM(svc.startTime);
    return svc.items.map(function (it) {
      var mins = Math.max(0, Number(it.minutes) || 0);
      var row = { item: it, start: t, end: t + mins };
      t += mins;
      return row;
    });
  }

  function svcIsOnDate(sv, dstr) {
    if (sv.date === dstr) return true;
    if (!sv.repeatWeekly) return false;
    if (dstr < sv.date) return false;
    var a = new Date(sv.date + 'T00:00:00');
    var b = new Date(dstr + 'T00:00:00');
    return a.getDay() === b.getDay();
  }

  function renderSvcChips() {
    var host = $('#svcChips');
    if (!host) return;
    var html = S.services.map(function (sv) {
      var total = sv.items.reduce(function (a, b) { return a + (Number(b.minutes) || 0); }, 0);
      return '<button type="button" class="svc-chip' + (sv.id === S.currentServiceId ? ' is-on' : '') + '" data-action="svc-select" data-id="' + esc(sv.id) + '">' +
        '<b>' + esc(sv.name) + '</b><small>' + esc(fmtDateKR(sv.date).replace(/^\d{4}년 /, '')) + ' · ' + esc(sv.startTime) + ' · ' + total + '분' + (sv.repeatWeekly ? ' · 매주' : '') + '</small></button>';
    }).join('');
    html += '<button type="button" class="svc-chip" data-action="svc-new" style="justify-content:center"><b>＋ 새 예배</b><small>빈 순서표로 시작</small></button>';
    host.innerHTML = html;
  }

  function renderRoleFilter() {
    var host = $('#roleFilter');
    if (!host) return;
    var svc = curSvc();
    var counts = { '전체': svc.items.length };
    ['찬양팀', '설교자', '방송팀'].forEach(function (r) { counts[r] = svc.items.filter(function (it) { return it.role === r; }).length; });
    var cur = parseRoleFilter();
    host.innerHTML = ROLES.map(function (r) {
      return '<button type="button" class="chip' + (cur === r ? ' is-on' : '') + '" data-action="role-filter" data-role="' + esc(r) + '" aria-pressed="' + (cur === r) + '">' +
        esc(r) + '<span class="n">' + (counts[r] || 0) + '</span></button>';
    }).join('');
  }

  function roleBadge(role) {
    if (!role) return '';
    var ico = role === '찬양팀' ? '🎵' : role === '설교자' ? '🎤' : '🎛️';
    return '<span class="pill' + (role === '찬양팀' ? ' gold' : '') + '">' + ico + ' ' + esc(role) + '</span>';
  }

  function itemMeta(it) {
    var parts = [];
    if (it.owner) parts.push('담당 ' + it.owner);
    if (it.songId) {
      var song = S.songs.filter(function (s) { return s.id === it.songId; })[0];
      if (song) {
        var form = (song.forms || []).filter(function (f) { return f.id === it.formId; })[0];
        parts.push('🎵 ' + song.title + (form ? ' · ' + form.name : '') + (it.key ? ' · ' + it.key + '키' : ''));
      }
    }
    if (it.note) parts.push(it.note);
    return parts.join('  ·  ') || '—';
  }

  function renderServiceTab() {
    if (MODE !== 'app') return;
    var svc = curSvc();
    var nameEl = $('#svcName'), dateEl = $('#svcDate'), timeEl = $('#svcTime'), repEl = $('#svcRepeat');
    if (document.activeElement !== nameEl) nameEl.value = svc.name;
    if (document.activeElement !== dateEl) dateEl.value = svc.date;
    if (document.activeElement !== timeEl) timeEl.value = svc.startTime;
    repEl.checked = !!svc.repeatWeekly;

    var sch = schedule(svc);
    var total = sch.reduce(function (a, r) { return a + (r.end - r.start); }, 0);
    var endMin = parseHM(svc.startTime) + total;
    var today = todayStr();
    var isToday = svcIsOnDate(svc, today);
    var nowMin = isToday ? (new Date().getHours() * 60 + new Date().getMinutes()) : -1;
    $('#svcStats').innerHTML =
      '<span class="pill gold">🗓️ ' + esc(fmtDateKR(svc.date)) + ' ' + esc(svc.startTime) + '</span>' +
      '<span class="pill">📋 순서 ' + svc.items.length + '개</span>' +
      '<span class="pill">⏱️ 총 ' + total + '분</span>' +
      '<span class="pill">🏁 종료 예정 ' + fmtHM(endMin) + '</span>' +
      '<span class="pill">📺 송출 큐 ' + (svc.slides || []).length + '장</span>' +
      (svc.repeatWeekly ? '<span class="pill ok">🔁 매주 반복</span>' : '');

    renderRoleFilter();

    var listEl = $('#itemList');
    listEl.innerHTML = sch.map(function (row, idx) {
      var it = row.item;
      var t = TYPES[it.type] || TYPES.other;
      var isNow = nowMin >= row.start && nowMin < row.end && row.end > row.start;
      return '<li class="svc-row' + (isNow ? ' is-now' : '') + (it.done ? ' is-done' : '') + '" draggable="true" data-id="' + esc(it.id) + '" data-idx="' + idx + '" data-role="' + esc(it.role || '') + '">' +
        '<span class="handle" title="끌어서 순서 이동">⋮⋮</span>' +
        '<div class="times">' + fmtHM(row.start) + '<small>~ ' + fmtHM(row.end) + '</small></div>' +
        '<div class="main">' +
          '<div class="ttl">' + t.ico + ' ' + esc(it.title || t.label) + (isNow ? ' <span class="now-badge">▶ 진행 중</span>' : '') + ' ' + roleBadge(it.role) + '</div>' +
          '<div class="meta">' + esc(itemMeta(it)) + '</div>' +
        '</div>' +
        '<div class="mins">' + (Number(it.minutes) || 0) + '<small>분</small></div>' +
        '<div class="acts">' +
          '<button type="button" class="btn icon ghost" data-action="item-done" data-id="' + esc(it.id) + '" title="완료 표시">' + (it.done ? '↩️' : '✅') + '</button>' +
          '<button type="button" class="btn icon ghost" data-action="item-up" data-id="' + esc(it.id) + '" title="위로" aria-label="위로">↑</button>' +
          '<button type="button" class="btn icon ghost" data-action="item-down" data-id="' + esc(it.id) + '" title="아래로" aria-label="아래로">↓</button>' +
          '<button type="button" class="btn icon" data-action="item-edit" data-id="' + esc(it.id) + '" title="편집" aria-label="편집">✏️</button>' +
        '</div>' +
      '</li>';
    }).join('');
    $('#itemEmpty').hidden = svc.items.length !== 0;

    attachDragDrop();
    renderDeckList();
    renderLiveDeckList();
  }

  function attachDragDrop() {
    var list = $('#itemList');
    if (!list) return;
    var dragId = null;
    $$('.svc-row', list).forEach(function (li) {
      li.addEventListener('dragstart', function (e) {
        dragId = li.getAttribute('data-id');
        li.classList.add('dragging');
        try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); } catch (err) {}
      });
      li.addEventListener('dragend', function () { li.classList.remove('dragging'); $$('.svc-row', list).forEach(function (x) { x.classList.remove('drag-over'); }); });
      li.addEventListener('dragover', function (e) { e.preventDefault(); li.classList.add('drag-over'); });
      li.addEventListener('dragleave', function () { li.classList.remove('drag-over'); });
      li.addEventListener('drop', function (e) {
        e.preventDefault();
        li.classList.remove('drag-over');
        var src = dragId || (e.dataTransfer && e.dataTransfer.getData('text/plain'));
        var dst = li.getAttribute('data-id');
        if (!src || !dst || src === dst) return;
        var svc = curSvc();
        var from = svc.items.findIndex(function (x) { return x.id === src; });
        var to = svc.items.findIndex(function (x) { return x.id === dst; });
        if (from < 0 || to < 0) return;
        var moved = svc.items.splice(from, 1)[0];
        svc.items.splice(to, 0, moved);
        saveState(); renderSvcChips(); renderServiceTab(); publishSnapshot();
      });
    });
  }

  /* ── 순서 편집 다이얼로그 ── */
  var dlgItemId = null;
  function fillSelect(sel, options, value) {
    sel.innerHTML = options.map(function (o) { return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + '</option>'; }).join('');
    if (value != null) sel.value = value;
  }
  function syncItemSongFields() {
    var type = $('#itType').value;
    var songish = type === 'praise' || type === 'response' || type === 'hymn';
    $('#itSongWrap').hidden = !songish;
    var songId = $('#itSong').value;
    var song = S.songs.filter(function (s) { return s.id === songId; })[0];
    $('#itFormWrap').hidden = !(songish && song);
    if (song) {
      fillSelect($('#itForm'), (song.forms || []).map(function (f) { return [f.id, f.name]; }), $('#itForm').value);
    }
  }
  function openItemDialog(id) {
    var svc = curSvc();
    var it = id ? svc.items.filter(function (x) { return x.id === id; })[0] : null;
    dlgItemId = id || null;
    $('#itemDlgTitle').textContent = it ? '순서 편집' : '순서 추가';
    $('#itType').innerHTML = Object.keys(TYPES).map(function (k) { return '<option value="' + k + '">' + TYPES[k].ico + ' ' + TYPES[k].label + '</option>'; }).join('');
    var cur = it || { type: 'praise', title: TYPES.praise.label, owner: '', minutes: 5, role: '찬양팀', note: '', songId: S.songs.length ? S.songs[0].id : '', formId: '', key: 'G' };
    $('#itType').value = cur.type;
    $('#itTitle').value = cur.title || (TYPES[cur.type] || TYPES.other).label;
    $('#itOwner').value = cur.owner || '';
    $('#itMinutes').value = Number(cur.minutes) || 0;
    $('#itRole').value = cur.role || '';
    $('#itNote').value = cur.note || '';
    $('#itSong').innerHTML = S.songs.map(function (s) { return '<option value="' + esc(s.id) + '">' + esc(s.title) + ' (' + esc(s.key || '') + '키)</option>'; }).join('');
    if (cur.songId) $('#itSong').value = cur.songId;
    fillSelect($('#itKey'), KEYS.map(function (k) { return [k, k + '키']; }), cur.key || 'G');
    syncItemSongFields();
    var song = S.songs.filter(function (s) { return s.id === $('#itSong').value; })[0];
    if (song) {
      var fid = cur.formId || (song.forms[0] && song.forms[0].id) || '';
      fillSelect($('#itForm'), (song.forms || []).map(function (f) { return [f.id, f.name]; }), fid);
    }
    $('#itDelete').hidden = !it;
    var dlg = $('#itemDlg');
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }

  function saveItemDialog() {
    var svc = curSvc();
    var type = $('#itType').value;
    var data = {
      type: type,
      title: $('#itTitle').value.trim() || (TYPES[type] || TYPES.other).label,
      owner: $('#itOwner').value.trim(),
      minutes: clamp(parseInt($('#itMinutes').value, 10) || 0, 0, 240),
      role: $('#itRole').value,
      note: $('#itNote').value.trim(),
      songId: (type === 'praise' || type === 'response' || type === 'hymn') ? $('#itSong').value : '',
      formId: '',
      key: ''
    };
    if (data.songId) {
      data.formId = $('#itForm').value;
      data.key = $('#itKey').value;
    }
    if (dlgItemId) {
      var it = svc.items.filter(function (x) { return x.id === dlgItemId; })[0];
      if (it) Object.assign(it, data);
    } else {
      data.id = uid('it'); data.done = false;
      svc.items.push(data);
    }
    $('#itemDlg').close();
    saveState(); renderSvcChips(); renderServiceTab(); publishSnapshot();
    if (data.songId) rebuildSongSlidesForService(svc, true);
    toast('순서를 저장했습니다');
  }

  function rebuildServiceSlides(svc) {
    var old = svc.slides || [];
    var pool = old.filter(function (s) { return s.kind !== 'song'; });
    var used = {};
    var out = [];
    svc.items.forEach(function (it) {
      if (it.songId) {
        var song = S.songs.filter(function (s) { return s.id === it.songId; })[0];
        if (song) out = out.concat(genSongSlides(song, it.formId, it.key, it.id));
        return;
      }
      if (it.type === 'bible' || it.type === 'sermon') {
        var mine = pool.filter(function (s) { return s.kind === it.type && s.itemId === it.id && !used[s.id]; });
        if (!mine.length) mine = pool.filter(function (s) { return s.kind === it.type && !used[s.id] && (!s.itemId || s.itemId === ''); });
        mine.forEach(function (s) { used[s.id] = 1; s.itemId = it.id; out.push(s); });
      }
    });
    pool.forEach(function (s) { if (!used[s.id]) out.push(s); });
    return out;
  }

  function rebuildSongSlidesForService(svc, silent) {
    var old = svc.slides || [];
    var rest = old.filter(function (s) { return s.kind !== 'song'; });
    var songs = [];
    svc.items.forEach(function (it) {
      if (!it.songId) return;
      var song = S.songs.filter(function (s) { return s.id === it.songId; })[0];
      if (song) songs = songs.concat(genSongSlides(song, it.formId, it.key, it.id));
    });
    svc.slides = songs.concat(rest);
    saveState(); renderSlidesTab(); renderServiceTab(); publishSnapshot();
    if (!silent) toast('찬양 송폼 ' + songs.length + '장을 큐에 반영했습니다');
  }

  /* ── 주보 파싱 ── */
  var PARSE_RULES = [
    { type: 'response', re: /(응답\s*찬양|응답\s*찬송|마침\s*찬양|결단\s*찬양)/ },
    { type: 'other', re: /(광고|환영|인사|교제|소개|영상|예배\s*시작|묵도|찬양\s*인도|성도의\s*교제|파송)/ },
    { type: 'praise', re: /(경배\s*찬양|찬양|경배|프레이즈|워십|찬양대|특송|중창|독창)/ },
    { type: 'hymn', re: /(다\s*같이|찬송|기도송)/ },
    { type: 'prayer', re: /(대표\s*기도|대표기도|기도)/ },
    { type: 'bible', re: /(성경\s*봉독|성경\s*읽기|봉독|교독문|교독|본문\s*봉독)/ },
    { type: 'sermon', re: /(설교|말씀\s*선포|말씀\s*증거|메시지)/ },
    { type: 'offering', re: /(봉헌|헌금|헌신)/ },
    { type: 'benediction', re: /(축도|축복\s*기도|사명|파송)/ }
  ];
  var DEFAULT_MIN = { praise: 10, response: 5, hymn: 3, prayer: 3, bible: 2, sermon: 25, offering: 5, benediction: 1, other: 3 };
  var DEFAULT_OWNER = { praise: '찬양팀', response: '찬양팀', hymn: '', prayer: '대표기도자', bible: '설교자', sermon: '설교자', offering: '예배 인도자', benediction: '설교자', other: '' };

  function parseBulletin(text) {
    var lines = String(text || '').split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    var items = [];
    lines.forEach(function (raw) {
      var line = raw.replace(/^[\s\-•·*①②③④⑤⑥⑦⑧⑨⑩]+/, '').replace(/^\d+[.)]\s*/, '');
      var startMin = null;
      var tm = /(^|\s)(\d{1,2}):(\d{2})(?=\s|$)/.exec(line);
      if (tm) {
        startMin = clamp(parseInt(tm[2], 10), 0, 23) * 60 + clamp(parseInt(tm[3], 10), 0, 59);
        line = line.replace(tm[0], ' ').trim();
      }
      var explicitMin = null;
      var mm = /(\d{1,3})\s*(분|min)/i.exec(line);
      if (mm) { explicitMin = clamp(parseInt(mm[1], 10), 0, 240); line = line.replace(mm[0], ' ').trim(); }
      line = line.replace(/\s+/g, ' ').trim();
      if (!line) return;
      var hit = null, type = null;
      for (var i = 0; i < PARSE_RULES.length; i++) {
        var m = PARSE_RULES[i].re.exec(line);
        if (m) { hit = m; type = PARSE_RULES[i].type; break; }
      }
      if (!type) return;   /* 키워드 없는 줄은 무시 */
      var title = (hit[0] || TYPES[type].label).replace(/\s+/g, ' ').trim();
      var rest = line.slice(hit.index + hit[0].length).replace(/^[\s:：\-–—]+/, '').trim();
      var note = '', owner = '';
      /* 대시 구분: 공백 있는 대시만 (1-4절 같은 절 범위 보호) */
      var dashSplit = rest.split(/\s+[—–-]\s+|\s*—\s*|\s*–\s*/);
      if (dashSplit.length > 1) {
        var left = dashSplit[0].trim(), right = dashSplit.slice(1).join(' ').trim();
        if (right && right.length <= 24) { note = left; owner = right; }
        else { note = rest; }
      } else {
        /* "설교 제목 (홍길동)" 형태 */
        var pm = /^(.*?)\s*\(([^()]{1,20})\)\s*$/.exec(rest);
        if (pm && pm[1].trim() && pm[2].trim()) { note = pm[1].trim(); owner = pm[2].trim(); }
        else note = rest;
      }
      /* 찬양 줄의 "N곡" 등은 note로 유지 */
      if (!owner) owner = DEFAULT_OWNER[type] || '';
      items.push({
        id: uid('it'), type: type, title: title, owner: owner, note: note,
        minutes: explicitMin != null ? explicitMin : DEFAULT_MIN[type] || 3,
        role: (TYPES[type] || {}).role || '', startMin: startMin, explicitMin: explicitMin != null
      });
    });
    /* 시간이 적힌 줄은 다음 줄과의 차이로 소요시간 보정 */
    for (var j = 0; j < items.length; j++) {
      var cur = items[j];
      if (!cur.explicitMin && cur.startMin != null) {
        var nxt = null;
        for (var k = j + 1; k < items.length; k++) { if (items[k].startMin != null) { nxt = items[k]; break; } }
        if (nxt && nxt.startMin > cur.startMin && nxt.startMin - cur.startMin <= 120) cur.minutes = nxt.startMin - cur.startMin;
      }
    }
    var firstTime = null;
    for (var q = 0; q < items.length; q++) { if (items[q].startMin != null) { firstTime = items[q].startMin; break; } }
    return { items: items, firstTime: firstTime };
  }

  function cleanParsedItems(items) {
    return items.map(function (it) {
      var o = { id: uid('it'), type: it.type, title: it.title, owner: it.owner, note: it.note, minutes: it.minutes, role: it.role };
      return o;
    });
  }

  function showParsePreview(res) {
    parsedItems = res;
    $('#parseWrap').hidden = false;
    var list = res.items;
    var total = list.reduce(function (a, b) { return a + (Number(b.minutes) || 0); }, 0);
    $('#parsePreview').innerHTML = list.length
      ? '<ol>' + list.map(function (it) {
          var t = TYPES[it.type] || TYPES.other;
          return '<li>' + t.ico + ' <b>' + esc(it.title) + '</b> <span class="pill">' + it.minutes + '분</span> ' +
            (it.note ? '<span>' + esc(it.note) + '</span> ' : '') +
            (it.owner ? '<small>담당 ' + esc(it.owner) + '</small>' : '') + '</li>';
        }).join('') + '</ol>'
      : '<p class="sub">인식된 순서가 없습니다. 줄마다 찬양·기도·성경봉독·설교·봉헌·축도 등을 넣어 주세요.</p>';
    $('#parseInfo').textContent = list.length
      ? list.length + '개 순서 · 총 ' + total + '분' + (res.firstTime != null ? ' · 시작 ' + fmtHM(res.firstTime) : '') + '. 「현재 예배에 적용」을 누르면 순서가 교체됩니다.'
      : '키워드를 찾지 못했습니다.';
  }

  /* ─────────────────────────────────────────────────────────
     8. 찬양 라이브러리
     ───────────────────────────────────────────────────────── */
  function renderSongList() {
    var host = $('#songList');
    if (!host) return;
    var q = ($('#songSearch') && $('#songSearch').value || '').trim().toLowerCase();
    var songs = S.songs.filter(function (s) { return !q || (s.title + ' ' + (s.artist || '')).toLowerCase().indexOf(q) !== -1; });
    host.innerHTML = songs.length ? songs.map(function (sg) {
      return '<button type="button" class="song-card' + (sg.id === selSongId ? ' is-on' : '') + '" data-action="song-select" data-id="' + esc(sg.id) + '">' +
        '<b>' + esc(sg.title) + '</b>' +
        '<span class="sc-meta"><span class="pill">' + esc(sg.key || '—') + '키</span><span>' + esc(sg.artist || '출처 없음') + '</span>' +
        '<span class="pill">' + (sg.blocks || []).length + '블록</span><span class="pill">' + (sg.forms || []).length + '송폼</span></span></button>';
    }).join('') : '<p class="sub">검색 결과가 없습니다.</p>';
  }

  function songLabelOptions(blocks) {
    return blocks.map(function (b) { return '<option value="' + esc(b.id) + '">' + esc(b.label || KIND_LABELS[b.kind] || '블록') + '</option>'; }).join('');
  }

  function renderSongEditor() {
    var host = $('#songEditor');
    if (!host) return;
    var song = S.songs.filter(function (s) { return s.id === selSongId; })[0];
    if (!song) {
      host.innerHTML = '<p class="sub">곡을 선택하거나 「＋ 새 찬양」으로 등록하세요.</p>';
      return;
    }
    var blocksHtml = (song.blocks || []).map(function (b) {
      var kinds = Object.keys(KIND_LABELS).map(function (k) {
        return '<option value="' + k + '"' + (b.kind === k ? ' selected' : '') + '>' + KIND_LABELS[k] + '</option>';
      }).join('');
      return '<div class="block-row" data-bid="' + esc(b.id) + '">' +
        '<div class="block-top">' +
          '<select class="kind" data-bfield="kind" aria-label="블록 종류">' + kinds + '</select>' +
          '<input class="lbl" type="text" data-bfield="label" value="' + esc(b.label || '') + '" placeholder="표시 이름" aria-label="블록 이름">' +
          '<span class="sub">' + String(b.text || '').split(/\n/).filter(Boolean).length + '줄</span>' +
          '<button type="button" class="btn ghost sm" data-action="song-del-block" data-bid="' + esc(b.id) + '">블록 삭제</button>' +
        '</div>' +
        '<textarea rows="3" data-bfield="text" placeholder="가사를 줄바꿈으로 입력하세요">' + esc(b.text || '') + '</textarea>' +
      '</div>';
    }).join('') || '<p class="sub">가사 블록이 없습니다. 아래에서 절·후렴을 추가하세요.</p>';

    var formsHtml = (song.forms || []).map(function (f) {
      var seqHtml = (f.seq || []).map(function (bid, i) {
        var b = song.blocks.filter(function (x) { return x.id === bid; })[0];
        if (!b) return '';
        return (i ? '<span class="seq-arrow">→</span>' : '') +
          '<span class="seq-chip">' + esc(b.label || KIND_LABELS[b.kind]) +
          '<button type="button" data-action="form-seq-del" data-fid="' + esc(f.id) + '" data-bid="' + esc(bid) + '" title="송폼에서 빼기">✕</button></span>';
      }).join('');
      var preview = (f.seq || []).map(function (bid) {
        var b = song.blocks.filter(function (x) { return x.id === bid; })[0];
        return b ? '[' + (b.label || '') + '] ' + String(b.text || '').replace(/\n/g, ' / ') : '';
      }).filter(Boolean).join('\n');
      return '<div class="form-row" data-fid="' + esc(f.id) + '">' +
        '<div class="row">' +
          '<input class="grow" type="text" data-ffield="name" value="' + esc(f.name || '') + '" placeholder="송폼 이름" aria-label="송폼 이름">' +
          '<button type="button" class="btn ghost sm" data-action="form-del" data-fid="' + esc(f.id) + '">송폼 삭제</button>' +
        '</div>' +
        '<div class="seq-chips">' + (seqHtml || '<span class="sub">블록을 아래에서 골라 추가하세요.</span>') +
          '<select data-seq-add data-fid="' + esc(f.id) + '" aria-label="송폼에 블록 추가" style="width:auto;min-width:120px">' + songLabelOptions(song.blocks) + '</select>' +
          '<button type="button" class="btn sm" data-action="form-seq-add" data-fid="' + esc(f.id) + '">＋ 추가</button>' +
        '</div>' +
        (preview ? '<details><summary class="sub" style="cursor:pointer;margin-top:6px">가사 미리보기</summary><div class="form-preview">' + esc(preview) + '</div></details>' : '') +
      '</div>';
    }).join('') || '<p class="sub">송폼이 없습니다. 「＋ 새 송폼」으로 만드세요.</p>';

    host.innerHTML =
      '<div class="card-h"><h2>✏️ 곡 편집</h2><span class="sub">입력하면 자동 저장됩니다</span>' +
        '<button type="button" class="btn danger sm sp" data-action="song-del" data-id="' + esc(song.id) + '">곡 삭제</button></div>' +
      '<div class="form-2">' +
        '<div class="field"><label class="fld">곡명</label><input id="seTitle" type="text" value="' + esc(song.title) + '" autocomplete="off"></div>' +
        '<div class="field"><label class="fld">작사 · 출처</label><input id="seArtist" type="text" value="' + esc(song.artist || '') + '" autocomplete="off" placeholder="예) 찬송가 1장 · 자작곡"></div>' +
        '<div class="field"><label class="fld">기본 키</label><select id="seKey">' + KEYS.map(function (k) { return '<option value="' + k + '"' + (song.key === k ? ' selected' : '') + '>' + k + '키</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label class="fld">이번 예배에</label><button type="button" class="btn sm gold" data-action="song-to-service" data-id="' + esc(song.id) + '">＋ 현재 예배 순서에 찬양으로 추가</button></div>' +
      '</div>' +
      '<div class="card-h mt12"><h3>가사 블록</h3><span class="sub">절 · 후렴 · 브릿지 · 간주</span></div>' +
      blocksHtml +
      '<div class="row mt8">' +
        '<button type="button" class="btn sm" data-action="song-add-block" data-kind="verse">＋ 절</button>' +
        '<button type="button" class="btn sm" data-action="song-add-block" data-kind="chorus">＋ 후렴</button>' +
        '<button type="button" class="btn sm" data-action="song-add-block" data-kind="bridge">＋ 브릿지</button>' +
        '<button type="button" class="btn sm" data-action="song-add-block" data-kind="interlude">＋ 간주</button>' +
      '</div>' +
      '<div class="card-h mt16"><h3>송폼 (부르는 순서)</h3><span class="sub">같은 곡도 여러 송폼 저장</span>' +
        '<button type="button" class="btn sm sp" data-action="form-new" data-id="' + esc(song.id) + '">＋ 새 송폼</button></div>' +
      formsHtml;
  }

  function nextBlockLabel(song, kind) {
    if (kind === 'chorus') return '후렴';
    if (kind === 'bridge') return '브릿지';
    if (kind === 'interlude') return '간주';
    var n = (song.blocks || []).filter(function (b) { return b.kind === 'verse'; }).length + 1;
    return n + '절';
  }

  /* ─────────────────────────────────────────────────────────
     9. 슬라이드(설교·성경) · 송출 큐
     ───────────────────────────────────────────────────────── */
  function wrapTextLine(str, max) {
    max = max || 28;
    str = String(str || '').trim();
    if (str.length <= max) return [str];
    var out = [], cur = '';
    var words = str.split(' ');
    words.forEach(function (w) {
      if (!cur) { cur = w; return; }
      if ((cur + ' ' + w).length <= max) cur += ' ' + w;
      else { out.push(cur); cur = w; }
    });
    if (cur) out.push(cur);
    /* 공백 없는 긴 문자열 */
    var out2 = [];
    out.forEach(function (l) {
      while (l.length > max * 1.5) { out2.push(l.slice(0, max)); l = l.slice(max); }
      if (l) out2.push(l);
    });
    return out2;
  }

  function splitSermonText(text, mode) {
    text = String(text || '').replace(/\r/g, '').trim();
    if (!text) return [];
    var parts;
    if (mode === 'sent') {
      parts = text.split(/(?<=[.!?。？！])\s+|\n+/);
    } else {
      parts = text.split(/\n\s*\n+/);
      if (parts.length === 1) {
        /* 빈 줄이 없으면 줄 단위로 묶어 나눈다 */
        var ls = text.split(/\n/).map(function (s) { return s.trim(); }).filter(Boolean);
        if (ls.length > 3) parts = ls;
      }
    }
    return parts.map(function (p) { return p.replace(/\s+/g, ' ').trim(); }).filter(Boolean).map(function (p) {
      var lines = wrapTextLine(p, 28);
      return { id: uid('ch'), text: p, lines: lines };
    });
  }

  function renderSlidesTab() {
    if (MODE !== 'app') return;
    renderChunkList();
    renderDeckList();
    updateSermonInfo();
  }

  function updateSermonInfo() {
    var el = $('#sermonInfo');
    if (!el) return;
    el.textContent = sermonChunks.length ? sermonChunks.length + '개 조각 · 원하는 조각만 추가하거나 전체 추가하세요' : '';
  }

  function renderChunkList() {
    var host = $('#chunkList');
    if (!host) return;
    host.innerHTML = sermonChunks.length ? sermonChunks.map(function (c, i) {
      return '<div class="chunk"><span class="d-num" style="font-size:12px;color:var(--mut);width:20px">' + (i + 1) + '</span>' +
        '<p>' + esc(c.text) + '</p>' +
        '<button type="button" class="btn gold sm" data-action="add-chunk" data-idx="' + i + '">＋ 추가</button></div>';
    }).join('') : '';
  }

  function kindIco(kind) { return kind === 'song' ? '🎵' : kind === 'bible' ? '📖' : kind === 'sermon' ? '🎤' : '🖼️'; }

  function renderDeckList() {
    var svc = curSvc();
    var list = $('#deckList');
    if (!list) return;
    var slides = svc.slides || [];
    $('#deckCount').textContent = slides.length + '장 · 현재 ' + (slides.length ? (liveState.index + 1) : 0) + '번';
    list.innerHTML = slides.length ? slides.map(function (s, i) {
      return '<li class="deck-item' + (i === liveState.index ? ' is-now' : '') + '" data-deck-idx="' + i + '">' +
        '<span class="d-num">' + (i + 1) + '</span>' +
        '<div class="d-body"><div class="d-ttl">' + kindIco(s.kind) + ' ' + esc(s.title || '슬라이드') +
          (s.label ? ' <span class="pill">' + esc(s.label) + '</span>' : '') +
          (s.kind === 'song' && s.key ? ' <span class="pill">' + esc(s.key) + '키</span>' : '') + '</div>' +
          '<div class="d-lines">' + esc((s.lines || []).join(' / ')) + '</div></div>' +
        '<button type="button" class="btn icon ghost" data-action="deck-up" data-idx="' + i + '" title="위로">↑</button>' +
        '<button type="button" class="btn icon ghost" data-action="deck-down" data-idx="' + i + '" title="아래로">↓</button>' +
        '<button type="button" class="btn icon ghost" data-action="deck-del" data-idx="' + i + '" title="삭제">✕</button>' +
      '</li>';
    }).join('') : '';
    $('#deckEmpty').hidden = slides.length !== 0;
    $$('#deckList .deck-item').forEach(function (li) {
      li.addEventListener('click', function (e) {
        if (e.target.closest('button')) return;
        var i = parseInt(li.getAttribute('data-deck-idx'), 10);
        setLiveIndex(i);
      });
    });
  }

  function renderLiveDeckList() {
    var host = $('#liveDeckList');
    if (!host) return;
    var svc = curSvc();
    var slides = svc.slides || [];
    $('#liveDeckCount').textContent = slides.length + '장';
    host.innerHTML = slides.length ? slides.map(function (s, i) {
      return '<li class="deck-item' + (i === liveState.index ? ' is-now' : '') + '" data-deck-idx="' + i + '">' +
        '<span class="d-num">' + (i + 1) + '</span>' +
        '<div class="d-body"><div class="d-ttl">' + kindIco(s.kind) + ' ' + esc(s.title || '슬라이드') +
          (s.label ? ' <span class="pill">' + esc(s.label) + '</span>' : '') + '</div>' +
          '<div class="d-lines">' + esc((s.lines || []).join(' / ')) + '</div></div></li>';
    }).join('') : '<li class="sub">슬라이드가 없습니다.</li>';
    $$('#liveDeckList .deck-item').forEach(function (li) {
      li.addEventListener('click', function () { setLiveIndex(parseInt(li.getAttribute('data-deck-idx'), 10)); });
    });
  }

  /* ─────────────────────────────────────────────────────────
     10. 송출 컨트롤 · 미리보기
     ───────────────────────────────────────────────────────── */
  var previewEngine = null, previewPhotoImg = null;

  function bgStateMain() {
    return { preset: S.bg.preset, photoImg: previewPhotoImg, light: S.bg.light, hue: S.bg.hue, speed: S.bg.speed, dim: S.bg.dim };
  }

  function ensureMainPhoto() {
    var url = S.bg.photo;
    if (!url) { previewPhotoImg = null; return; }
    if (previewPhotoImg && previewPhotoImg.dataset && previewPhotoImg.dataset.src === url) return;
    WFBackground.loadImage(url).then(function (img) {
      if (img) { try { img.dataset.src = url; } catch (e) {} previewPhotoImg = img; renderPreview(); }
    });
  }

  function updateTextSeg() {
    $$('#segFont button').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-font') === S.text.font); });
    $$('#segAlign button').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-align') === S.text.align); });
    $$('#segPos button').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-pos') === S.text.pos); });
    var r = $('#txtSize');
    if (r) { r.value = Math.round((S.text.size || 1) * 100); $('#txtSizeVal').textContent = Math.round((S.text.size || 1) * 100) + '%'; }
  }

  function renderPreview() {
    if (MODE !== 'app') return;
    var svc = curSvc();
    var slides = svc.slides || [];
    var slide = slides[liveState.index];
    var box = $('#previewBox');
    if (!box) return;
    $('#previewEmpty').hidden = !!(slide && !liveState.logo) || !!liveState.logo;
    $('#previewEmpty').textContent = liveState.logo ? '' : (slides.length ? '송출할 슬라이드가 없습니다' : '송출할 슬라이드가 없습니다');
    $('#previewBlack').hidden = !liveState.blackout;
    $('#previewLogo').hidden = !(liveState.logo && !liveState.blackout);
    var overlay = $('#previewOverlay');
    var tag = $('#previewTag');
    var linesEl = $('#previewLines');
    var showSlide = !!slide && !liveState.logo && !liveState.blank;
    overlay.style.visibility = showSlide ? 'visible' : 'hidden';
    if (showSlide) {
      overlay.className = 'pv-overlay pos-' + (S.text.pos || 'center') + ' al-' + (S.text.align || 'center');
      linesEl.style.fontFamily = FONTS[S.text.font || 'sans'];
      linesEl.innerHTML = (slide.lines || []).map(function (l) { return '<span class="ln">' + esc(l) + '</span>'; }).join('<br>');
      tag.hidden = !slide.label;
      tag.textContent = slide.label + (slide.kind === 'song' && slide.key ? ' · ' + slide.key + '키' : '');
      fitPreviewText();
    } else {
      tag.hidden = true;
    }
    $('#liveIndex').textContent = slides.length ? (liveState.index + 1) + ' / ' + slides.length : '0 / 0';
    $('#btnBlackout').classList.toggle('is-on', !!liveState.blackout);
    $('#btnLogo').classList.toggle('is-on', !!liveState.logo);
    updateTextSeg();
  }

  function fitPreviewText() {
    var box = $('#previewBox'), linesEl = $('#previewLines');
    if (!box || !linesEl || !linesEl.textContent) return;
    var w = box.clientWidth || 640, h = box.clientHeight || 360;
    var fs = w * 0.062 * (S.text.size || 1);
    linesEl.style.fontSize = fs.toFixed(1) + 'px';
    var guard = 0;
    while (linesEl.scrollHeight > h * 0.8 && fs > 9 && guard++ < 40) { fs *= 0.93; linesEl.style.fontSize = fs.toFixed(1) + 'px'; }
  }

  function renderLiveTab() {
    if (MODE !== 'app') return;
    renderPreview();
    renderLiveDeckList();
    updateTimerDisplay();
    $('#txtSize').value = Math.round((S.text.size || 1) * 100);
    $('#txtSizeVal').textContent = Math.round((S.text.size || 1) * 100) + '%';
  }

  function renderLiveDynamic() {
    if (MODE !== 'app') return;
    $('#liveIndex').textContent = ((curSvc().slides || []).length ? (liveState.index + 1) : 0) + ' / ' + (curSvc().slides || []).length;
    $$('#liveDeckList .deck-item').forEach(function (li) { li.classList.toggle('is-now', parseInt(li.getAttribute('data-deck-idx'), 10) === liveState.index); });
    $('#btnBlackout').classList.toggle('is-on', !!liveState.blackout);
    $('#btnLogo').classList.toggle('is-on', !!liveState.logo);
  }

  function setLiveIndex(i) {
    var slides = curSvc().slides || [];
    if (!slides.length) { liveState.index = 0; }
    else liveState.index = clamp(i, 0, slides.length - 1);
    publishSnapshot();
    renderDeckList();
    renderLiveDeckList();
    renderPreview();
  }

  function stepSlide(delta) {
    var slides = curSvc().slides || [];
    if (!slides.length) return;
    if (liveState.blank) liveState.blank = false;
    setLiveIndex(liveState.index + delta);
  }

  /* ── 타이머 ── */
  function timerStart() {
    var t = S.timer;
    var cur = remSec(t);
    if (cur <= 0) cur = t.total;
    t.remaining = cur;
    t.endsAt = Date.now() + cur * 1000;
    t.running = true;
    saveState(); publishSnapshot(); updateTimerDisplay();
  }
  function timerPause() {
    var t = S.timer;
    t.remaining = remSec(t);
    t.running = false; t.endsAt = null;
    saveState(); publishSnapshot(); updateTimerDisplay();
  }
  function timerReset() {
    var t = S.timer;
    t.remaining = t.total; t.running = false; t.endsAt = null;
    saveState(); publishSnapshot(); updateTimerDisplay();
  }
  function timerAdd(sec) {
    var t = S.timer;
    t.total = Math.max(60, (Number(t.total) || 0) + sec);
    if (t.running) { t.endsAt = (t.endsAt || Date.now()) + sec * 1000; }
    else t.remaining = Math.max(0, remSec(t) + sec);
    if (t.remaining > t.total) t.remaining = t.total;
    saveState(); publishSnapshot(); updateTimerDisplay();
  }
  function timerSet(min) {
    var t = S.timer;
    t.total = clamp(min, 1, 240) * 60;
    t.remaining = t.total; t.running = false; t.endsAt = null;
    saveState(); publishSnapshot(); updateTimerDisplay();
  }
  function updateTimerDisplay() {
    var el = $('#mainTimer');
    if (!el) return;
    var sec = remSec(S.timer);
    el.textContent = fmtTimer(sec);
    el.classList.toggle('warn', sec <= 300 && sec > 0);
    el.classList.toggle('over', sec <= 0);
  }

  /* ── 글자 모양 ── */
  function setTextStyle(patch) {
    Object.assign(S.text, patch);
    saveState(); updateTextSeg(); renderPreview(); publishSnapshot();
  }

  /* ─────────────────────────────────────────────────────────
     11. 배경 스튜디오
     ───────────────────────────────────────────────────────── */
  var studioEngine = null, studioPhotoImg = null;

  function studioState() {
    return { preset: S.studio.preset, photoImg: studioPhotoImg, light: S.studio.light, hue: S.studio.hue, speed: S.studio.speed, dim: S.studio.dim };
  }

  function ensureStudioPhoto() {
    var url = S.studio.photo;
    if (!url) { studioPhotoImg = null; return; }
    if (studioPhotoImg && studioPhotoImg.dataset && studioPhotoImg.dataset.src === url) return;
    WFBackground.loadImage(url).then(function (img) {
      if (img) { try { img.dataset.src = url; } catch (e) {} studioPhotoImg = img; }
    });
  }

  function renderStudio() {
    if (MODE !== 'app') return;
    var pg = $('#presetGrid');
    if (pg) {
      pg.innerHTML = WFBackground.PRESETS.map(function (p) {
        return '<button type="button" class="preset-btn' + (S.studio.preset === p.id && !S.studio.photo ? ' is-on' : '') + '" data-action="preset-select" data-preset="' + p.id + '"><span class="em">' + p.emoji + '</span>' + esc(p.name) + '</button>';
      }).join('');
    }
    var st = S.studio;
    $('#bgLight').value = Math.round((st.light == null ? 1 : st.light) * 100);
    $('#bgHue').value = st.hue || 0;
    $('#bgSpeed').value = Math.round((st.speed == null ? 1 : st.speed) * 100);
    $('#bgDim').value = Math.round((st.dim == null ? 0.38 : st.dim) * 100);
    updateBgOutputs();
    var preset = WFBackground.PRESETS.filter(function (p) { return p.id === st.preset; })[0] || WFBackground.PRESETS[0];
    $('#studioBadge').textContent = st.photo ? '📷 내 사진 + ' + preset.emoji + ' ' + preset.name : preset.emoji + ' ' + preset.name;
    $('#bgPhotoInfo').textContent = st.photo ? '사진 적용됨' : '사진 없음';
    ensureStudioPhoto();
    $('#bgAppliedBadge').hidden = !S.bgApplied;
  }

  function updateBgOutputs() {
    $('#bgLightOut').textContent = Math.round(S.studio.light * 100) + '%';
    $('#bgHueOut').textContent = Math.round(S.studio.hue) + '°';
    $('#bgSpeedOut').textContent = (Math.round(S.studio.speed * 10) / 10).toFixed(1) + '×';
    $('#bgDimOut').textContent = Math.round(S.studio.dim * 100) + '%';
  }

  function syncStudioFromState() {
    var st = S.studio;
    $('#bgLight').value = Math.round((st.light == null ? 1 : st.light) * 100);
    $('#bgHue').value = st.hue || 0;
    $('#bgSpeed').value = Math.round((st.speed == null ? 1 : st.speed) * 100);
    $('#bgDim').value = Math.round((st.dim == null ? 0.38 : st.dim) * 100);
    updateBgOutputs();
  }

  function studioApply() {
    S.bg = bgToSnap(S.studio);
    S.bgApplied = true;
    saveState(); ensureMainPhoto(); renderPreview(); publishSnapshot(); renderStudio();
    toast('송출 배경으로 적용했습니다.');
  }

  function savePng() {
    var canvas = $('#studioCanvas');
    if (!canvas || !canvas.toBlob) { toast('PNG 저장을 지원하지 않습니다'); return; }
    canvas.toBlob(function (blob) {
      if (!blob) { toast('PNG를 만들지 못했습니다'); return; }
      var name = '워십플로우_배경_' + (S.studio.preset || 'bg') + '_' + todayStr().replace(/-/g, '') + '.png';
      downloadBlob(blob, name);
      toast('PNG 저장: ' + name + ' (' + Math.round(blob.size / 1024) + 'KB)');
    }, 'image/png');
  }

  var recording = false;
  function saveWebm() {
    var canvas = $('#studioCanvas');
    if (!canvas || !canvas.captureStream || typeof MediaRecorder === 'undefined') {
      toast('이 브라우저는 WebM 영상 저장을 지원하지 않습니다'); return;
    }
    if (recording) return;
    var secs = parseInt($('#recSecSel') && $('#recSecSel').value, 10) || 5;
    var mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].filter(function (m) {
      try { return MediaRecorder.isTypeSupported(m); } catch (e) { return false; }
    })[0] || '';
    var stream, rec;
    try {
      stream = canvas.captureStream(30);
      rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 6000000 } : undefined);
    } catch (e) { toast('녹화를 시작하지 못했습니다: ' + (e && e.message || e)); return; }
    var chunks = [];
    rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onerror = function () { recording = false; setRecBadge(false); toast('녹화 중 오류가 발생했습니다'); };
    rec.onstop = function () {
      recording = false; setRecBadge(false);
      var blob = new Blob(chunks, { type: mime || 'video/webm' });
      if (!blob.size) { toast('녹화된 영상이 비어 있습니다'); return; }
      var name = '워십플로우_움직이는배경_' + (S.studio.preset || 'bg') + '_' + secs + '초.webm';
      downloadBlob(blob, name);
      toast('WebM 저장: ' + name + ' (' + Math.round(blob.size / 1024) + 'KB)');
    };
    recording = true;
    setRecBadge(true, secs);
    try { rec.start(); } catch (e) { recording = false; setRecBadge(false); toast('녹화를 시작하지 못했습니다'); return; }
    setTimeout(function () { try { if (rec.state !== 'inactive') rec.stop(); } catch (e) {} }, secs * 1000);
  }
  var recTicker = 0;
  function setRecBadge(on, secs) {
    var badge = $('#recBadge');
    if (!badge) return;
    clearInterval(recTicker);
    if (!on) { badge.style.display = 'none'; return; }
    badge.style.display = 'inline-flex';
    var left = secs;
    $('#recSec').textContent = left;
    recTicker = setInterval(function () { left -= 1; if (left >= 0) $('#recSec').textContent = left; }, 1000);
  }

  function handlePhotoFile(file, target) {
    if (!file) return;
    if (!/^image\//.test(file.type)) { toast('이미지 파일을 올려 주세요'); return; }
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        var maxW = 1600;
        var scale = Math.min(1, maxW / (img.naturalWidth || img.width || maxW));
        var c = WFBackground.makeCanvas((img.naturalWidth || img.width) * scale, (img.naturalHeight || img.height) * scale);
        var ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, c.width, c.height);
        var dataUrl = c.toDataURL('image/jpeg', 0.82);
        if (target === 'studio') {
          S.studio.photo = dataUrl; S.bgApplied = false;
          studioPhotoImg = null;
          ensureStudioPhoto();
          saveState(); renderStudio();
          toast('사진을 배경에 합성했습니다. 「송출 배경으로 바로 적용」을 눌러 주세요.');
        }
      };
      img.onerror = function () { toast('사진을 읽지 못했습니다'); };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  function downloadBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name; a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { try { a.remove(); URL.revokeObjectURL(url); } catch (e) {} }, 5000);
  }

  /* ─────────────────────────────────────────────────────────
     12. 달력 · 설정 · 방문자
     ───────────────────────────────────────────────────────── */
  function servicesOnDate(dstr) {
    return S.services.filter(function (sv) { return svcIsOnDate(sv, dstr); });
  }

  function renderCalendar() {
    if (MODE !== 'app') return;
    var title = $('#calTitle');
    if (!title) return;
    title.textContent = calY + '년 ' + (calM + 1) + '월';
    var first = new Date(calY, calM, 1);
    var startDow = first.getDay();
    var start = new Date(calY, calM, 1 - startDow);
    var html = ['일', '월', '화', '수', '목', '금', '토'].map(function (d, i) {
      return '<div class="cal-dow' + (i === 0 ? ' sun' : '') + '">' + d + '</div>';
    }).join('');
    var today = todayStr();
    for (var i = 0; i < 42; i++) {
      var d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
      var ds = ymd(d);
      var out = d.getMonth() !== calM;
      var evs = servicesOnDate(ds);
      var evHtml = evs.slice(0, 2).map(function (sv) {
        return '<span class="cal-ev' + (sv.repeatWeekly ? ' rec' : '') + '">' + esc(sv.startTime) + ' ' + esc(sv.name) + '</span>';
      }).join('') + (evs.length > 2 ? '<span class="cal-ev">+' + (evs.length - 2) + '</span>' : '');
      html += '<button type="button" class="cal-day' + (out ? ' out' : '') + (ds === today ? ' is-today' : '') + (ds === calSelected ? ' is-sel' : '') + '" data-action="cal-day" data-date="' + ds + '">' +
        '<span class="dnum">' + d.getDate() + '</span>' + evHtml + '</button>';
    }
    $('#calGrid').innerHTML = html;
    $('#calSelLabel').textContent = fmtDateKR(calSelected);
    var list = servicesOnDate(calSelected);
    var host = $('#selDayList');
    host.innerHTML = list.length ? list.map(function (sv) {
      var total = sv.items.reduce(function (a, b) { return a + (Number(b.minutes) || 0); }, 0);
      var end = parseHM(sv.startTime) + total;
      return '<div class="deck-item">' +
        '<div class="d-body"><div class="d-ttl">' + esc(sv.name) + ' <span class="pill gold">' + esc(sv.startTime) + '–' + fmtHM(end) + '</span>' +
          (sv.repeatWeekly ? '<span class="pill ok">매주 반복</span>' : '') + '</div>' +
          '<div class="d-lines">총 ' + total + '분 · 순서 ' + sv.items.length + '개 · 송출 ' + (sv.slides || []).length + '장</div></div>' +
        '<input type="time" value="' + esc(sv.startTime) + '" data-cal-time="' + esc(sv.id) + '" aria-label="시작 시각" style="width:112px;min-height:38px">' +
        '<label class="row" style="gap:4px;font-size:13px"><input type="checkbox" data-cal-repeat="' + esc(sv.id) + '"' + (sv.repeatWeekly ? ' checked' : '') + '> 매주</label>' +
        '<button type="button" class="btn sm" data-action="cal-svc-open" data-id="' + esc(sv.id) + '">열기</button>' +
        '<button type="button" class="btn ghost sm" data-action="cal-svc-del" data-id="' + esc(sv.id) + '">🗑️</button>' +
      '</div>';
    }).join('') : '<p class="sub">이 날짜에 예배 일정이 없습니다. 「＋ 선택한 날짜에 예배 추가」로 등록하세요.</p>';
    $$('#selDayList [data-cal-time]').forEach(function (inp) {
      inp.addEventListener('change', function () {
        var sv = S.services.filter(function (x) { return x.id === inp.getAttribute('data-cal-time'); })[0];
        if (!sv) return;
        sv.startTime = inp.value || '11:00';
        saveState(); renderCalendar(); renderSvcChips(); renderServiceTab(); publishSnapshot();
        toast('시작 시각을 변경했습니다 — 순서별 시각을 다시 계산했습니다');
      });
    });
    $$('#selDayList [data-cal-repeat]').forEach(function (cb) {
      cb.addEventListener('change', function () {
        var sv = S.services.filter(function (x) { return x.id === cb.getAttribute('data-cal-repeat'); })[0];
        if (!sv) return;
        sv.repeatWeekly = cb.checked;
        saveState(); renderCalendar(); renderSvcChips(); renderServiceTab();
        toast('매주 반복 설정을 변경했습니다');
      });
    });
  }

  function renderSettings() {
    if (MODE !== 'app') return;
    $('#setChurch').value = S.churchName;
    $('#setFont').value = S.text.font || 'sans';
    $('#setSize').value = Math.round((S.text.size || 1) * 100);
    $('#setSizeOut').textContent = Math.round((S.text.size || 1) * 100) + '%';
    $$('#setTheme [data-theme-set]').forEach(function (x) { x.classList.toggle('is-on', x.getAttribute('data-theme-set') === S.theme); });
    var slides = S.services.reduce(function (a, sv) { return a + (sv.slides || []).length; }, 0);
    $('#statCounts').textContent = S.services.length + ' · ' + S.songs.length + ' · ' + slides;
    $('#statCounts').title = '예배 ' + S.services.length + '개 · 찬양 ' + S.songs.length + '곡 · 슬라이드 ' + slides + '장';
  }

  function renderVisitStats() {
    var st = window.__hmAppVisitStats;
    if (st) applyVisitStats(st);
  }
  function applyVisitStats(d) {
    if (!d) return;
    var a = $('#visitToday'), b = $('#visitTotal');
    if (a) a.textContent = d.today_visits == null ? '–' : fmtNum(d.today_visits);
    if (b) b.textContent = d.total_visits == null ? '–' : fmtNum(d.total_visits);
  }

  /* ─────────────────────────────────────────────────────────
     13. PPTX 내보내기
     ───────────────────────────────────────────────────────── */
  function buildExportUnits() {
    var svc = curSvc();
    var units = [], used = {};
    svc.items.forEach(function (it) {
      if (it.songId) {
        var song = S.songs.filter(function (s) { return s.id === it.songId; })[0];
        if (!song) return;
        var sl = (svc.slides || []).filter(function (s) { return s.kind === 'song' && s.itemId === it.id; });
        if (!sl.length) sl = genSongSlides(song, it.formId, it.key, it.id);
        if (!sl.length) return;
        sl.forEach(function (s) { used[s.id] = 1; });
        var form = (song.forms || []).filter(function (f) { return f.id === it.formId; })[0];
        units.push({ key: 'it_' + it.id, ico: '🎵', label: song.title + ' — ' + (form ? form.name : '송폼') + ' · ' + (it.key || song.key || '') + '키 (' + sl.length + '장)', slides: sl });
      } else if (it.type === 'bible' || it.type === 'sermon') {
        var sls = (svc.slides || []).filter(function (s) { return (s.kind === 'bible' || s.kind === 'sermon') && s.itemId === it.id && !used[s.id]; });
        if (sls.length) {
          sls.forEach(function (s) { used[s.id] = 1; });
          units.push({ key: 'it_' + it.id, ico: it.type === 'bible' ? '📖' : '🎤', label: (it.title || TYPES[it.type].label) + (it.note ? ' — ' + it.note : '') + ' (' + sls.length + '장)', slides: sls });
        }
      }
    });
    (svc.slides || []).forEach(function (s) {
      if (used[s.id]) return;
      used[s.id] = 1;
      units.push({ key: 'sl_' + s.id, ico: kindIco(s.kind), label: (s.title || '슬라이드') + (s.label ? ' · ' + s.label : '') + ' — ' + String((s.lines || [])[0] || '').slice(0, 26), slides: [s] });
    });
    return units;
  }

  function openExportDialog() {
    exportUnits = buildExportUnits();
    var host = $('#exportRows');
    if (!exportUnits.length) {
      host.innerHTML = '<p class="sub">내보낼 슬라이드가 없습니다. 먼저 찬양 송폼이나 설교·성경 슬라이드를 추가하세요.</p>';
    } else {
      host.innerHTML = exportUnits.map(function (u, i) {
        return '<label class="export-row"><input type="checkbox" data-unit="' + i + '" checked>' +
          '<span>' + u.ico + ' ' + esc(u.label) + '</span>' +
          '<span class="pill" style="margin-left:auto">' + u.slides.length + '장</span></label>';
      }).join('');
    }
    updateExportInfo();
    $$('#exportRows input[type=checkbox]').forEach(function (cb) { cb.addEventListener('change', updateExportInfo); });
    var dlg = $('#exportDlg');
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }
  function selectedExportSlides() {
    var out = [];
    $$('#exportRows input[type=checkbox]').forEach(function (cb) {
      if (!cb.checked) return;
      var u = exportUnits[parseInt(cb.getAttribute('data-unit'), 10)];
      if (u) out = out.concat(u.slides);
    });
    return out;
  }
  function updateExportInfo() {
    var slides = selectedExportSlides();
    var el = $('#exportInfo');
    if (el) el.textContent = '선택한 슬라이드 ' + slides.length + '장 → 16:9 와이드 .pptx 파일로 저장합니다.';
  }

  function pptxFileName() {
    var svc = curSvc();
    return '워십플로우_' + String(svc.name || '예배').replace(/[\\/:*?"<>|\s]+/g, '_') + '_' + (svc.date || todayStr()).replace(/-/g, '') + '.pptx';
  }

  function generatePptx(slides, fileName) {
    if (!window.PptxGenJS) return Promise.reject(new Error('PptxGenJS 라이브러리를 불러오지 못했습니다'));
    if (!slides || !slides.length) return Promise.reject(new Error('내보낼 슬라이드가 없습니다'));
    var pptx = new PptxGenJS();
    pptx.layout = 'LAYOUT_WIDE';
    pptx.author = S.churchName;
    pptx.company = S.churchName;
    pptx.title = curSvc().name + ' — ' + S.churchName;
    pptx.subject = '하베스터 워십플로우 예배 슬라이드';
    var F = 'Malgun Gothic';
    slides.forEach(function (s, i) {
      var sl = pptx.addSlide();
      sl.background = { color: '0A1224' };
      sl.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: 13.333, h: 0.1, fill: { color: 'F5B942' }, line: { color: 'F5B942', width: 0.5 } });
      if (s.label) sl.addText(String(s.label), { x: 0.65, y: 0.3, w: 4.6, h: 0.5, fontSize: 16, bold: true, color: 'FFD27A', fontFace: F });
      if (s.title) sl.addText(String(s.title) + (s.kind === 'song' && s.key ? ' · ' + s.key + '키' : ''), { x: 5.0, y: 0.32, w: 7.7, h: 0.48, fontSize: 13, color: '9FB3D1', align: 'right', fontFace: F });
      var n = Math.max(1, (s.lines || []).length);
      var fs = n <= 2 ? 42 : n === 3 ? 34 : n === 4 ? 28 : 24;
      sl.addText((s.lines || []).join('\n'), { x: 0.7, y: 1.05, w: 11.93, h: 5.65, fontSize: fs, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle', fontFace: F, lineSpacingMultiple: 1.15, margin: 0 });
      sl.addText(S.churchName + ' · ' + curSvc().name, { x: 0.65, y: 6.95, w: 7.5, h: 0.32, fontSize: 10, color: '7F95B8', fontFace: F });
      sl.addText((i + 1) + ' / ' + slides.length, { x: 10.65, y: 6.95, w: 2.0, h: 0.32, fontSize: 10, color: '7F95B8', align: 'right', fontFace: F });
    });
    /* writeFile 대신 blob으로 받아 직접 저장 — 팝업/RPC 환경에서도 확실하게 다운로드된다 */
    return pptx.write({ outputType: 'blob' }).then(function (blob) {
      if (!blob || !blob.size) throw new Error('빈 PPTX 파일이 만들어졌습니다');
      downloadBlob(blob, fileName);
      return blob;
    });
  }

  /* ─────────────────────────────────────────────────────────
     14. 인쇄용 순서표
     ───────────────────────────────────────────────────────── */
  function printOrder() {
    var svc = curSvc();
    var sch = schedule(svc);
    var total = sch.reduce(function (a, r) { return a + (r.end - r.start); }, 0);
    var endMin = parseHM(svc.startTime) + total;
    var rows = sch.map(function (row, i) {
      var it = row.item;
      var t = TYPES[it.type] || TYPES.other;
      var detail = [];
      if (it.songId) {
        var song = S.songs.filter(function (s) { return s.id === it.songId; })[0];
        if (song) {
          var form = (song.forms || []).filter(function (f) { return f.id === it.formId; })[0];
          detail.push(song.title + (form ? ' (' + form.name + ')' : '') + (it.key ? ' · ' + it.key + '키' : ''));
        }
      }
      if (it.note) detail.push(it.note);
      return '<tr>' +
        '<td class="c">' + (i + 1) + '</td>' +
        '<td class="c ps-time">' + fmtHM(row.start) + ' – ' + fmtHM(row.end) + '</td>' +
        '<td><b>' + esc(t.ico + ' ' + (it.title || t.label)) + '</b>' + (it.role ? ' <span style="color:#666">[' + esc(it.role) + ']</span>' : '') + '</td>' +
        '<td>' + esc(detail.join(' · ') || '—') + '</td>' +
        '<td class="c">' + esc(it.owner || '—') + '</td>' +
        '<td class="c ps-time">' + (Number(it.minutes) || 0) + '분</td>' +
      '</tr>';
    }).join('');
    $('#printSheet').innerHTML =
      '<div class="ps-head">' +
        '<div class="ps-church">' + esc(S.churchName) + '</div>' +
        '<div class="ps-title">' + esc(svc.name) + ' 예배 순서</div>' +
        '<div class="ps-sub">' + esc(fmtDateKR(svc.date)) + ' · ' + esc(svc.startTime) + ' 시작 · ' + esc(svc.startTime) + '–' + fmtHM(endMin) + ' (총 ' + total + '분)</div>' +
      '</div>' +
      '<table><thead><tr><th style="width:7%">순번</th><th style="width:19%">시간</th><th style="width:16%">순서</th><th>내용</th><th style="width:15%">담당</th><th style="width:9%">소요</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table>' +
      '<div class="ps-note"><span>총 ' + svc.items.length + '개 순서 · 총 ' + total + '분</span><span>종료 예정 ' + fmtHM(endMin) + '</span></div>' +
      '<div class="ps-foot">하베스터 워십플로우 · ' + esc(S.churchName) + '</div>';
    try { window.print(); } catch (e) { toast('인쇄 창을 열지 못했습니다'); }
  }

  /* ─────────────────────────────────────────────────────────
     15. 메인 액션 맵
     ───────────────────────────────────────────────────────── */
  var ACTIONS = {
    'open-live': function () { openPopup('live'); },
    'open-stage': function () { openPopup('stage'); },
    'export-pptx': function () { openExportDialog(); },
    'print-order': function () { printOrder(); },
    'add-item': function () { openItemDialog(null); },
    'del-service': function () {
      var svc = curSvc();
      if (S.services.length <= 1) { toast('예배가 하나뿐이라 삭제할 수 없습니다'); return; }
      if (!window.confirm('「' + svc.name + '」 예배와 순서·송출 큐를 삭제할까요?')) return;
      S.services = S.services.filter(function (x) { return x.id !== svc.id; });
      S.currentServiceId = S.services[0].id;
      liveState.index = 0;
      saveState(); renderSvcChips(); renderServiceTab(); renderSlidesTab(); renderCalendar(); publishSnapshot();
      toast('예배를 삭제했습니다');
    },
    'svc-select': function (el) {
      S.currentServiceId = el.getAttribute('data-id');
      liveState.index = 0; liveState.blank = false;
      saveState(); renderSvcChips(); renderServiceTab(); renderSlidesTab(); renderLiveTab(); publishSnapshot();
    },
    'svc-new': function () {
      var svc = { id: uid('sv'), name: '새 예배', date: calSelected || todayStr(), startTime: '11:00', repeatWeekly: false, items: [], slides: [] };
      S.services.push(svc); S.currentServiceId = svc.id; liveState.index = 0;
      saveState(); renderSvcChips(); renderServiceTab(); renderSlidesTab(); renderCalendar(); publishSnapshot();
      setTab('service');
      toast('새 예배를 만들었습니다. 이름과 시각을 입력하세요');
    },
    'role-filter': function (el) {
      var role = el.getAttribute('data-role');
      document.body.setAttribute('data-role-filter', role);
      renderRoleFilter();
      $('#roleHint').textContent = role === '전체' ? '역할을 고르면 담당 순서가 강조됩니다. ⋮⋮ 를 끌어 순서를 바꿀 수 있어요.' : '「' + role + '」 담당 순서를 강조하고 있습니다.';
    },
    'item-edit': function (el) { openItemDialog(el.getAttribute('data-id')); },
    'item-up': function (el) { moveItem(el.getAttribute('data-id'), -1); },
    'item-down': function (el) { moveItem(el.getAttribute('data-id'), 1); },
    'item-done': function (el) {
      var it = curSvc().items.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0];
      if (!it) return;
      it.done = !it.done;
      saveState(); renderServiceTab();
    },
    'parse-bulletin': function () {
      var text = $('#bulletinText').value;
      if (!text.trim()) { toast('주보 내용을 먼저 붙여넣어 주세요'); return; }
      var res = parseBulletin(text);
      showParsePreview(res);
      if (!res.items.length) toast('순서를 인식하지 못했습니다. 키워드를 확인해 주세요');
    },
    'bulletin-sample': function () {
      $('#bulletinText').value = '11:00 찬양 — 찬양팀 10분\n11:10 대표기도 — 김은혜 집사 3분\n11:13 성경봉독 시편 23편 1-4절 2분\n11:15 설교 골짜기에서도 함께 — 유효석 목사 25분\n11:40 응답 찬양 — 찬양팀 5분\n11:45 봉헌 — 예배 인도자 5분\n11:50 축도 — 유효석 목사 1분';
    },
    'bulletin-clear': function () { $('#bulletinText').value = ''; $('#parseWrap').hidden = true; parsedItems = null; },
    'apply-parse': function () {
      if (!parsedItems || !parsedItems.items.length) { toast('먼저 주보를 파싱해 주세요'); return; }
      var svc = curSvc();
      svc.items = cleanParsedItems(parsedItems.items);
      if (parsedItems.firstTime != null) svc.startTime = fmtHM(parsedItems.firstTime);
      $('#parseWrap').hidden = true;
      saveState(); renderSvcChips(); renderServiceTab(); renderSlidesTab(); renderCalendar(); publishSnapshot();
      toast(svc.items.length + '개 순서를 현재 예배에 적용했습니다');
    },
    'apply-parse-new': function () {
      if (!parsedItems || !parsedItems.items.length) { toast('먼저 주보를 파싱해 주세요'); return; }
      var svc = { id: uid('sv'), name: '주보 예배', date: calSelected || todayStr(), startTime: parsedItems.firstTime != null ? fmtHM(parsedItems.firstTime) : '11:00', repeatWeekly: false, items: cleanParsedItems(parsedItems.items), slides: [] };
      S.services.push(svc); S.currentServiceId = svc.id; liveState.index = 0;
      $('#parseWrap').hidden = true;
      saveState(); renderSvcChips(); renderServiceTab(); renderSlidesTab(); renderCalendar(); publishSnapshot();
      toast('파싱한 순서로 새 예배를 저장했습니다');
    },
    'cancel-parse': function () { $('#parseWrap').hidden = true; parsedItems = null; },

    /* 찬양 */
    'new-song': function () {
      var b = { id: uid('b'), kind: 'verse', label: '1절', text: '' };
      var sg = { id: uid('sg'), title: '새 찬양', artist: '', key: 'G', blocks: [b], forms: [{ id: uid('f'), name: '기본', seq: [b.id] }] };
      S.songs.push(sg); selSongId = sg.id;
      saveState(); renderSongList(); renderSongEditor();
      var t = $('#seTitle'); if (t) { t.focus(); t.select(); }
    },
    'song-select': function (el) { selSongId = el.getAttribute('data-id'); renderSongList(); renderSongEditor(); },
    'song-del': function (el) {
      var id = el.getAttribute('data-id');
      var song = S.songs.filter(function (s) { return s.id === id; })[0];
      if (!song) return;
      if (!window.confirm('「' + song.title + '」 찬양을 삭제할까요? 찬양 라이브러리에서 지워집니다.')) return;
      S.songs = S.songs.filter(function (s) { return s.id !== id; });
      selSongId = S.songs.length ? S.songs[0].id : null;
      saveState(); renderSongList(); renderSongEditor(); renderServiceTab();
      toast('찬양을 삭제했습니다');
    },
    'song-add-block': function (el) {
      var song = S.songs.filter(function (s) { return s.id === selSongId; })[0];
      if (!song) return;
      var kind = el.getAttribute('data-kind') || 'verse';
      var b = { id: uid('b'), kind: kind, label: nextBlockLabel(song, kind), text: '' };
      song.blocks.push(b);
      saveState(); renderSongEditor();
    },
    'song-del-block': function (el) {
      var song = S.songs.filter(function (s) { return s.id === selSongId; })[0];
      if (!song) return;
      var bid = el.getAttribute('data-bid');
      song.blocks = song.blocks.filter(function (b) { return b.id !== bid; });
      song.forms.forEach(function (f) { f.seq = f.seq.filter(function (x) { return x !== bid; }); });
      saveState(); renderSongEditor();
    },
    'form-new': function () {
      var song = S.songs.filter(function (s) { return s.id === selSongId; })[0];
      if (!song) return;
      song.forms.push({ id: uid('f'), name: '새 송폼 ' + (song.forms.length + 1), seq: song.blocks.map(function (b) { return b.id; }) });
      saveState(); renderSongEditor();
    },
    'form-del': function (el) {
      var song = S.songs.filter(function (s) { return s.id === selSongId; })[0];
      if (!song) return;
      var fid = el.getAttribute('data-fid');
      song.forms = song.forms.filter(function (f) { return f.id !== fid; });
      saveState(); renderSongEditor();
    },
    'form-seq-add': function (el) {
      var song = S.songs.filter(function (s) { return s.id === selSongId; })[0];
      if (!song) return;
      var fid = el.getAttribute('data-fid');
      var form = song.forms.filter(function (f) { return f.id === fid; })[0];
      var sel = $('[data-seq-add][data-fid="' + fid + '"]');
      if (!form || !sel || !sel.value) return;
      form.seq.push(sel.value);
      saveState(); renderSongEditor();
    },
    'form-seq-del': function (el) {
      var song = S.songs.filter(function (s) { return s.id === selSongId; })[0];
      if (!song) return;
      var fid = el.getAttribute('data-fid'), bid = el.getAttribute('data-bid');
      var form = song.forms.filter(function (f) { return f.id === fid; })[0];
      if (!form) return;
      var idx = form.seq.indexOf(bid);
      if (idx >= 0) form.seq.splice(idx, 1);
      saveState(); renderSongEditor();
    },
    'song-to-service': function (el) {
      var song = S.songs.filter(function (s) { return s.id === el.getAttribute('data-id'); })[0];
      if (!song) return;
      var svc = curSvc();
      svc.items.push({ id: uid('it'), type: 'praise', title: '찬양', owner: '찬양팀', minutes: 5, role: '찬양팀', note: '', songId: song.id, formId: song.forms[0] ? song.forms[0].id : '', key: song.key || 'G' });
      rebuildSongSlidesForService(svc, true);
      saveState(); renderSvcChips(); renderServiceTab();
      toast('「' + song.title + '」을(를) 현재 예배 순서와 송출 큐에 추가했습니다');
    },

    /* 슬라이드 */
    'split-sermon': function () {
      var text = $('#sermonText').value;
      sermonChunks = splitSermonText(text, $('#sermonSplit').value);
      renderChunkList(); updateSermonInfo();
      toast(sermonChunks.length ? sermonChunks.length + '개 조각으로 나눴습니다' : '원고를 먼저 붙여넣어 주세요');
    },
    'clear-sermon': function () { $('#sermonText').value = ''; sermonChunks = []; renderChunkList(); updateSermonInfo(); },
    'add-chunk': function (el) {
      var c = sermonChunks[parseInt(el.getAttribute('data-idx'), 10)];
      if (!c) return;
      var svc = curSvc();
      svc.slides.push(makeSlide('sermon', '설교', '', c.lines.slice()));
      saveState(); renderDeckList(); renderLiveDeckList(); renderServiceTab(); publishSnapshot();
      toast('슬라이드를 추가했습니다 (' + (svc.slides.length) + '장)');
    },
    'add-all-chunks': function () {
      if (!sermonChunks.length) { toast('먼저 원고를 나눠 주세요'); return; }
      var svc = curSvc();
      sermonChunks.forEach(function (c) { svc.slides.push(makeSlide('sermon', '설교', '', c.lines.slice())); });
      saveState(); renderDeckList(); renderLiveDeckList(); renderServiceTab(); publishSnapshot();
      toast(sermonChunks.length + '장 슬라이드를 추가했습니다');
    },
    'bible-sample': function () {
      $('#bibleTitle').value = '시편 23편 1–4절';
      $('#bibleText').value = '여호와는 나의 목자시니 내게 부족함이 없으리로다\n그가 나를 푸른 풀밭에 누이시며 쉴 만한 물 가로 인도하시는도다\n내 영혼을 소생시키시고 자기 이름을 위하여 의의 길로 인도하시는도다\n내가 사망의 음침한 골짜기로 다닐지라도 해를 두려워하지 않을 것은 주께서 나와 함께 하심이라';
    },
    'add-bible': function () {
      var title = $('#bibleTitle').value.trim() || '성경 본문';
      var lines = $('#bibleText').value.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
      if (!lines.length) { toast('본문을 입력해 주세요'); return; }
      var per = clamp(parseInt($('#bibleLinesPer').value, 10) || 3, 1, 6);
      var chunks = chunkLines(lines, per);
      var svc = curSvc();
      chunks.forEach(function (c) { svc.slides.push(makeSlide('bible', title, '', c)); });
      saveState(); renderDeckList(); renderLiveDeckList(); renderServiceTab(); publishSnapshot();
      toast(title + ' — ' + chunks.length + '장 슬라이드를 추가했습니다');
    },
    'deck-up': function (el) { moveDeck(parseInt(el.getAttribute('data-idx'), 10), -1); },
    'deck-down': function (el) { moveDeck(parseInt(el.getAttribute('data-idx'), 10), 1); },
    'deck-del': function (el) {
      var idx = parseInt(el.getAttribute('data-idx'), 10);
      var svc = curSvc();
      if (!svc.slides[idx]) return;
      svc.slides.splice(idx, 1);
      if (liveState.index >= svc.slides.length) liveState.index = Math.max(0, svc.slides.length - 1);
      saveState(); renderDeckList(); renderLiveDeckList(); renderServiceTab(); publishSnapshot();
    },
    'clear-deck': function () {
      var svc = curSvc();
      if (!svc.slides.length) return;
      if (!window.confirm('현재 예배의 송출 큐 ' + svc.slides.length + '장을 모두 비울까요?')) return;
      svc.slides = []; liveState.index = 0;
      saveState(); renderDeckList(); renderLiveDeckList(); renderServiceTab(); publishSnapshot();
    },
    'build-song-slides': function () {
      var svc = curSvc();
      if (!svc.items.some(function (it) { return it.songId; })) { toast('예배 순서에 찬양곡이 연결되어 있지 않습니다'); return; }
      rebuildSongSlidesForService(svc);
    },
    'build-service-slides': function () {
      var svc = curSvc();
      svc.slides = rebuildServiceSlides(svc);
      liveState.index = 0;
      saveState(); renderDeckList(); renderLiveDeckList(); renderSlidesTab(); renderServiceTab(); publishSnapshot();
      toast('순서표 순서대로 송출 큐 ' + svc.slides.length + '장을 채웠습니다');
    },

    /* 송출 */
    'slide-prev': function () { stepSlide(-1); },
    'slide-next': function () { stepSlide(1); },
    'slide-clear': function () { liveState.blank = !liveState.blank; publishSnapshot(); renderPreview(); toast(liveState.blank ? '가사를 숨겼습니다 (배경만 송출)' : '가사를 다시 표시합니다'); },
    'toggle-blackout': function () { liveState.blackout = !liveState.blackout; publishSnapshot(); renderPreview(); },
    'toggle-logo': function () { liveState.logo = !liveState.logo; publishSnapshot(); renderPreview(); },
    'timer-start': function () { timerStart(); },
    'timer-pause': function () { timerPause(); },
    'timer-reset': function () { timerReset(); },
    'timer-plus': function () { timerAdd(60); },
    'timer-set-custom': function () {
      var m = parseInt($('#timerCustom').value, 10);
      if (!m || m < 1) { toast('분을 입력해 주세요'); return; }
      timerSet(m); toast(m + '분으로 설정했습니다');
    },
    'send-stage-msg': function () { sendStageMessage($('#stageMsgInput').value); },
    'quick-msg': function (el) { sendStageMessage(el.getAttribute('data-msg')); },

    /* 배경 */
    'preset-select': function (el) {
      S.studio.preset = el.getAttribute('data-preset');
      S.bgApplied = false;
      saveState(); renderStudio();
    },
    'bg-photo-clear': function () {
      S.studio.photo = null; studioPhotoImg = null; S.bgApplied = false;
      saveState(); renderStudio();
      toast('사진을 제거했습니다');
    },
    'bg-reset': function () {
      S.studio = { preset: 'mist', photo: null, light: 1, hue: 0, speed: 1, dim: 0.38 };
      studioPhotoImg = null; S.bgApplied = false;
      saveState(); renderStudio();
    },
    'bg-apply': function () { studioApply(); },
    'bg-png': function () { savePng(); },
    'bg-webm': function () { saveWebm(); },

    /* 달력 */
    'cal-prev': function () { calM -= 1; if (calM < 0) { calM = 11; calY -= 1; } renderCalendar(); },
    'cal-next': function () { calM += 1; if (calM > 11) { calM = 0; calY += 1; } renderCalendar(); },
    'cal-today': function () {
      var t = new Date(); calY = t.getFullYear(); calM = t.getMonth(); calSelected = todayStr(); renderCalendar();
    },
    'cal-day': function (el) { calSelected = el.getAttribute('data-date'); renderCalendar(); },
    'cal-add-service': function () {
      var svc = { id: uid('sv'), name: '새 예배', date: calSelected, startTime: '11:00', repeatWeekly: false, items: [], slides: [] };
      S.services.push(svc); S.currentServiceId = svc.id; liveState.index = 0;
      saveState(); renderCalendar(); renderSvcChips(); renderServiceTab(); renderSlidesTab(); publishSnapshot();
      setTab('service');
      toast(fmtDateKR(calSelected) + '에 새 예배를 추가했습니다');
    },
    'cal-svc-open': function (el) {
      S.currentServiceId = el.getAttribute('data-id'); liveState.index = 0;
      saveState(); renderSvcChips(); setTab('service'); renderServiceTab(); renderSlidesTab(); publishSnapshot();
    },
    'cal-svc-del': function (el) {
      var id = el.getAttribute('data-id');
      var svc = S.services.filter(function (x) { return x.id === id; })[0];
      if (!svc) return;
      if (S.services.length <= 1) { toast('예배가 하나뿐이라 삭제할 수 없습니다'); return; }
      if (!window.confirm('「' + svc.name + '」 예배를 삭제할까요?')) return;
      S.services = S.services.filter(function (x) { return x.id !== id; });
      if (S.currentServiceId === id) S.currentServiceId = S.services[0].id;
      liveState.index = 0;
      saveState(); renderCalendar(); renderSvcChips(); renderServiceTab(); renderSlidesTab(); publishSnapshot();
      toast('예배를 삭제했습니다');
    },

    /* 설정 */
    'export-json': function () {
      var data = JSON.stringify(S, null, 2);
      var blob = new Blob([data], { type: 'application/json' });
      var name = '워십플로우_백업_' + todayStr().replace(/-/g, '') + '.json';
      downloadBlob(blob, name);
      toast('JSON 백업을 저장했습니다 (' + Math.round(blob.size / 1024) + 'KB)');
    },
    'reset-sample': function () {
      if (!window.confirm('모든 데이터를 샘플 데이터로 되돌릴까요? 지금 내용은 사라집니다. (먼저 JSON 백업을 권합니다)')) return;
      var keepTheme = S.theme;
      S = seedData(); S.theme = keepTheme;
      selSongId = S.songs[0].id; liveState = { index: 0, blackout: false, logo: false, blank: false, msg: { text: '', at: 0 } };
      saveState(); applyTheme(S.theme); renderAll();
      toast('샘플 데이터로 초기화했습니다');
    }
  };

  function moveItem(id, dir) {
    var svc = curSvc();
    var i = svc.items.findIndex(function (x) { return x.id === id; });
    var j = i + dir;
    if (i < 0 || j < 0 || j >= svc.items.length) return;
    var tmp = svc.items[i]; svc.items[i] = svc.items[j]; svc.items[j] = tmp;
    saveState(); renderServiceTab(); publishSnapshot();
  }
  function moveDeck(idx, dir) {
    var svc = curSvc();
    var j = idx + dir;
    if (idx < 0 || j < 0 || j >= svc.slides.length) return;
    var tmp = svc.slides[idx]; svc.slides[idx] = svc.slides[j]; svc.slides[j] = tmp;
    saveState(); renderDeckList(); renderLiveDeckList(); renderServiceTab(); publishSnapshot();
  }

  /* ─────────────────────────────────────────────────────────
     16. 팝업(송출 창 · 무대 프롬프터) · 메시지
     ───────────────────────────────────────────────────────── */
  function openPopup(which) {
    publishSnapshot();
    var url = location.href.split('#')[0].split('?')[0] + '?mode=' + (which === 'live' ? 'live' : 'stage');
    var name = which === 'live' ? 'wf_live' : 'wf_stage';
    var feat = which === 'live' ? 'width=1280,height=720,menubar=no,toolbar=no' : 'width=1024,height=760,menubar=no,toolbar=no';
    var w = window.open(url, name, feat);
    if (!w) toast('팝업이 차단되었습니다. 주소창 오른쪽에서 팝업을 허용해 주세요.');
    else { try { w.focus(); } catch (e) {} }
    if (which === 'live') setTab('live');
  }

  function sendStageMessage(text) {
    text = String(text || '').trim();
    if (!text) { toast('보낼 메시지를 입력해 주세요'); return; }
    liveState.msg = { text: text, at: Date.now() };
    if ($('#stageMsgInput')) $('#stageMsgInput').value = '';
    publishSnapshot();
    bus.send({ type: 'msg', text: text, at: liveState.msg.at });
    toast('무대 프롬프터로 보냈습니다: ' + text);
  }

  /* 메인에서 오는 동기화 메시지 */
  var lastHello = { live: 0, stage: 0 };
  function renderConnBadge() {
    var el = $('#liveConnBadge');
    if (!el) return;
    var l = Date.now() - lastHello.live < 7000;
    var s = Date.now() - lastHello.stage < 7000;
    var parts = [];
    if (l) parts.push('송출 창 연결됨');
    if (s) parts.push('프롬프터 연결됨');
    el.textContent = parts.length ? '🟢 ' + parts.join(' · ') : '송출 창 대기';
    el.classList.toggle('ok', parts.length > 0);
  }

  function initMainBus() {
    bus.on(function (msg) {
      if (MODE === 'app') {
        if (msg.type === 'hello' || msg.type === 'ping') {
          lastHello[msg.role] = Date.now();
          if (msg.type === 'hello') publishSnapshot();
          renderConnBadge();
        } else if (msg.type === 'nav') {
          if (msg.action === 'next') stepSlide(1);
          else if (msg.action === 'prev') stepSlide(-1);
          else if (msg.action === 'index' && msg.index != null) setLiveIndex(msg.index);
        } else if (msg.type === 'toggle') {
          if (msg.what === 'blackout') liveState.blackout = !liveState.blackout;
          if (msg.what === 'logo') liveState.logo = !liveState.logo;
          publishSnapshot(); renderPreview();
        } else if (msg.type === 'timer' && msg.timer) {
          S.timer = Object.assign({ total: 1800, remaining: 1800, running: false, endsAt: null }, msg.timer);
          saveState(); updateTimerDisplay(); publishSnapshot();
        }
      }
    });
  }

  /* ─────────────────────────────────────────────────────────
     17. 메인 이벤트 바인딩
     ───────────────────────────────────────────────────────── */
  function bindMainEvents() {
    document.addEventListener('click', function (e) {
      var closer = e.target.closest('[data-dlg-close]');
      if (closer) {
        var d = document.getElementById(closer.getAttribute('data-dlg-close'));
        if (d && d.open) d.close();
        return;
      }
      var tabBtn = e.target.closest('[data-tab]');
      if (tabBtn) { setTab(tabBtn.getAttribute('data-tab')); return; }
      var actEl = e.target.closest('[data-action]');
      if (actEl) {
        var fn = ACTIONS[actEl.getAttribute('data-action')];
        if (fn) { e.preventDefault(); try { fn(actEl, e); } catch (err) { console.error(err); toast('처리 중 문제가 생겼습니다'); } }
      }
    });

    /* 테마 토글 */
    $('#btnTheme').addEventListener('click', function () { applyTheme(S.theme === 'dark' ? 'light' : 'dark'); saveState(); });
    $('#setTheme').addEventListener('click', function (e) {
      var b = e.target.closest('[data-theme-set]');
      if (!b) return;
      applyTheme(b.getAttribute('data-theme-set')); saveState();
    });

    /* 예배 헤더 입력 */
    $('#svcName').addEventListener('input', function () { curSvc().name = this.value; saveState(); publishSnapshot(); });
    $('#svcName').addEventListener('change', function () { renderSvcChips(); });
    $('#svcDate').addEventListener('change', function () { curSvc().date = this.value || todayStr(); saveState(); renderSvcChips(); renderServiceTab(); renderCalendar(); });
    $('#svcTime').addEventListener('change', function () { curSvc().startTime = this.value || '11:00'; saveState(); renderSvcChips(); renderServiceTab(); publishSnapshot(); toast('시작 시각을 바꿔 순서별 시각을 다시 계산했습니다'); });
    $('#svcRepeat').addEventListener('change', function () { curSvc().repeatWeekly = this.checked; saveState(); renderSvcChips(); renderServiceTab(); renderCalendar(); });

    /* 순서 다이얼로그 */
    $('#itType').addEventListener('change', function () {
      var t = TYPES[this.value] || TYPES.other;
      var titleEl = $('#itTitle');
      var prevLabel = Object.keys(TYPES).map(function (k) { return TYPES[k].label; });
      if (!titleEl.value.trim() || prevLabel.indexOf(titleEl.value.trim()) !== -1) titleEl.value = t.label;
      var roleEl = $('#itRole');
      if (!roleEl.value || ['찬양팀', '설교자', '방송팀'].indexOf(roleEl.value) !== -1) roleEl.value = t.role || '';
      syncItemSongFields();
    });
    $('#itSong').addEventListener('change', function () {
      var song = S.songs.filter(function (s) { return s.id === $('#itSong').value; })[0];
      if (!song) return;
      fillSelect($('#itForm'), (song.forms || []).map(function (f) { return [f.id, f.name]; }), song.forms[0] ? song.forms[0].id : '');
      if (song.key) $('#itKey').value = song.key;
      syncItemSongFields();
    });
    $('#itSave').addEventListener('click', saveItemDialog);
    $('#itDelete').addEventListener('click', function () {
      if (!dlgItemId) return;
      var svc = curSvc();
      if (!window.confirm('이 순서를 삭제할까요?')) return;
      svc.items = svc.items.filter(function (x) { return x.id !== dlgItemId; });
      $('#itemDlg').close();
      dlgItemId = null;
      saveState(); renderSvcChips(); renderServiceTab(); publishSnapshot();
      toast('순서를 삭제했습니다');
    });
    $('#itemDlg').addEventListener('click', function (e) { if (e.target === this) this.close(); });

    /* 찬양 목록·편집 */
    $('#songSearch').addEventListener('input', renderSongList);
    var songEditor = $('#songEditor');
    songEditor.addEventListener('input', function (e) {
      var song = S.songs.filter(function (s) { return s.id === selSongId; })[0];
      if (!song) return;
      var t = e.target;
      if (t.id === 'seTitle') { song.title = t.value; saveState(); renderSongList(); return; }
      if (t.id === 'seArtist') { song.artist = t.value; saveState(); return; }
      if (t.getAttribute('data-bfield')) {
        var row = t.closest('[data-bid]');
        var b = row && song.blocks.filter(function (x) { return x.id === row.getAttribute('data-bid'); })[0];
        if (!b) return;
        var f = t.getAttribute('data-bfield');
        b[f] = t.value;
        saveState(); renderSongList();
      } else if (t.getAttribute('data-ffield')) {
        var frow = t.closest('[data-fid]');
        var form = frow && song.forms.filter(function (x) { return x.id === frow.getAttribute('data-fid'); })[0];
        if (!form) return;
        form[t.getAttribute('data-ffield')] = t.value;
        saveState();
      } else if (t.id === 'seKey') {
        song.key = t.value; saveState();
      }
    });
    songEditor.addEventListener('change', function (e) {
      var song = S.songs.filter(function (s) { return s.id === selSongId; })[0];
      if (!song) return;
      var t = e.target;
      if (t.id === 'seKey') { song.key = t.value; saveState(); renderSongList(); return; }
      if (t.getAttribute && (t.getAttribute('data-bfield') === 'kind' || t.getAttribute('data-bfield') === 'label')) {
        /* 종류가 바뀌면 기본 이름을 맞춰 준다 */
        var row = t.closest('[data-bid]');
        var b = row && song.blocks.filter(function (x) { return x.id === row.getAttribute('data-bid'); })[0];
        if (b && t.getAttribute('data-bfield') === 'kind') {
          var prev = Object.keys(KIND_LABELS).map(function (k) { return KIND_LABELS[k]; });
          if (!b.label || prev.indexOf(b.label) !== -1) b.label = t.value === 'verse' ? nextBlockLabel(song, 'verse') : KIND_LABELS[t.value];
          saveState();
        } else if (b) { b.label = t.value; saveState(); }
      } else if (t.getAttribute && t.getAttribute('data-ffield') === 'name') {
        saveState();
      }
      renderSongEditor();
    });
    songEditor.addEventListener('focusout', function (e) {
      if (e.target && e.target.id === 'seTitle') renderSongEditor();
    });

    /* 설교 파일 업로드 */
    $('#sermonFile').addEventListener('change', function () {
      var f = this.files && this.files[0];
      if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        $('#sermonText').value = String(r.result || '');
        sermonChunks = splitSermonText($('#sermonText').value, $('#sermonSplit').value);
        renderChunkList(); updateSermonInfo();
        toast('「' + f.name + '」 원고를 불러와 ' + sermonChunks.length + '개 조각으로 나눴습니다');
      };
      r.readAsText(f, 'utf-8');
      this.value = '';
    });
    $('#sermonSplit').addEventListener('change', function () {
      if ($('#sermonText').value.trim()) {
        sermonChunks = splitSermonText($('#sermonText').value, this.value);
        renderChunkList(); updateSermonInfo();
      }
    });

    /* 송출 글자 모양 */
    $('#segFont').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) setTextStyle({ font: b.getAttribute('data-font') }); });
    $('#segAlign').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) setTextStyle({ align: b.getAttribute('data-align') }); });
    $('#segPos').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) setTextStyle({ pos: b.getAttribute('data-pos') }); });
    $('#txtSize').addEventListener('input', function () {
      S.text.size = clamp(parseInt(this.value, 10), 40, 200) / 100;
      $('#txtSizeVal').textContent = this.value + '%';
      saveState(); renderPreview(); publishSnapshot(); renderSettings();
    });
    $('#timerPresets').addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      timerSet(parseInt(b.getAttribute('data-tmin'), 10));
      toast(b.getAttribute('data-tmin') + '분 타이머로 설정했습니다');
    });

    /* 배경 스튜디오 입력 */
    $('#bgPhotoInput').addEventListener('change', function () { handlePhotoFile(this.files && this.files[0], 'studio'); this.value = ''; });
    function onStudioSlider(key, scale, fmt) {
      return function () {
        var v = Number(this.value);
        S.studio[key] = v * scale;
        S.bgApplied = false;
        updateBgOutputs(); saveState();
        $('#bgAppliedBadge').hidden = true;
      };
    }
    $('#bgLight').addEventListener('input', onStudioSlider('light', 0.01));
    $('#bgHue').addEventListener('input', onStudioSlider('hue', 1));
    $('#bgSpeed').addEventListener('input', onStudioSlider('speed', 0.01));
    $('#bgDim').addEventListener('input', onStudioSlider('dim', 0.01));

    /* 달력 월 이동 시 선택 날짜 유지 */

    /* 설정 */
    $('#setChurch').addEventListener('input', function () {
      S.churchName = this.value;
      $('#hdrChurch').textContent = S.churchName;
      $('#previewLogoChurch').textContent = S.churchName;
      saveState(); publishSnapshot();
    });
    $('#setFont').addEventListener('change', function () {
      S.text.font = this.value; saveState(); updateTextSeg(); renderPreview(); publishSnapshot();
    });
    $('#setSize').addEventListener('input', function () {
      S.text.size = clamp(parseInt(this.value, 10), 40, 200) / 100;
      $('#setSizeOut').textContent = this.value + '%';
      saveState(); updateTextSeg(); renderPreview(); publishSnapshot();
    });
    $('#importJson').addEventListener('change', function () {
      var f = this.files && this.files[0];
      if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        try {
          var obj = JSON.parse(String(r.result || ''));
          if (!obj || !Array.isArray(obj.services) || !Array.isArray(obj.songs)) throw new Error('형식이 다릅니다');
          S = normalize(obj);
          selSongId = S.songs.length ? S.songs[0].id : null;
          liveState = { index: 0, blackout: false, logo: false, blank: false, msg: { text: '', at: 0 } };
          saveState(); renderAll();
          toast('JSON 백업을 불러왔습니다');
        } catch (err) { toast('불러오지 못했습니다: ' + (err && err.message || err)); }
      };
      r.readAsText(f, 'utf-8');
      this.value = '';
    });

    /* 내보내기 다이얼로그 */
    $('#exportGo').addEventListener('click', function () {
      var slides = selectedExportSlides();
      if (!slides.length) { toast('내보낼 슬라이드를 선택해 주세요'); return; }
      var name = pptxFileName();
      this.disabled = true;
      var btn = this;
      var oldTxt = btn.textContent;
      btn.textContent = '⏳ 생성 중…';
      generatePptx(slides, name).then(function (blob) {
        btn.disabled = false; btn.textContent = oldTxt;
        $('#exportDlg').close();
        toast('PPTX 저장: ' + name + ' (' + slides.length + '장 · ' + Math.round((blob && blob.size || 0) / 1024) + 'KB)');
      }).catch(function (err) {
        btn.disabled = false; btn.textContent = oldTxt;
        toast('PPTX 생성 실패: ' + (err && err.message || err));
      });
    });
    $('#exportDlg').addEventListener('click', function (e) { if (e.target === this) this.close(); });

    /* 키보드 단축키 */
    document.addEventListener('keydown', function (e) {
      if (MODE !== 'app') return;
      var t = e.target;
      var tag = (t && t.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || (t && t.isContentEditable)) return;
      if ($('#itemDlg').open || $('#exportDlg').open) return;
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') { e.preventDefault(); stepSlide(1); }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); stepSlide(-1); }
      else if (e.key === 'b' || e.key === 'B') { liveState.blackout = !liveState.blackout; publishSnapshot(); renderPreview(); }
      else if (e.key === 'l' || e.key === 'L') { liveState.logo = !liveState.logo; publishSnapshot(); renderPreview(); }
    });

    window.addEventListener('resize', function () { fitPreviewText(); });
    window.addEventListener('hm:visit-stats', function (e) { applyVisitStats(e.detail); });
  }

  /* ─────────────────────────────────────────────────────────
     18. 송출 창 (?mode=live)
     ───────────────────────────────────────────────────────── */
  var LIVE = null;
  var liveEngine = null, livePhotoImg = null, livePhotoUrl = null;

  function buildLiveDom() {
    var root = $('#liveRoot');
    root.hidden = false;
    root.innerHTML =
      '<canvas id="liveCanvas" aria-hidden="true"></canvas>' +
      '<div id="liveEmpty" hidden>컨트롤 화면에서 송출을 시작하세요</div>' +
      '<div id="liveSlide" class="pos-center al-center"><div id="liveLines"></div></div>' +
      '<div id="liveTag" hidden></div>' +
      '<div id="liveLogo"><span class="lg-ico">🎚️</span><span class="lg-name"></span><span class="lg-sub">예배 중</span></div>' +
      '<div id="liveBlack"></div>' +
      '<div id="liveHint">←/→ 이동 · B 블랙아웃 · L 로고</div>';
  }

  function liveBgState() {
    var b = (LIVE && LIVE.bg) || { preset: 'mist', photo: null, light: 1, hue: 0, speed: 1, dim: 0.38 };
    return { preset: b.preset, photoImg: livePhotoImg, light: b.light, hue: b.hue, speed: b.speed, dim: b.dim };
  }

  function ensureLivePhoto(url) {
    if (!url) { livePhotoImg = null; livePhotoUrl = null; return; }
    if (url === livePhotoUrl && livePhotoImg) return;
    livePhotoUrl = url;
    WFBackground.loadImage(url).then(function (img) { livePhotoImg = img; });
  }

  function fitLiveText() {
    var el = $('#liveLines');
    if (!el || !el.textContent) return;
    var size = (LIVE && LIVE.text && LIVE.text.size) || 1;
    var w = window.innerWidth, h = window.innerHeight;
    var fs = Math.min(w * 0.062, h * 0.118) * size;
    el.style.fontSize = fs.toFixed(1) + 'px';
    var guard = 0;
    while (el.scrollHeight > h * 0.8 && fs > 12 && guard++ < 50) { fs *= 0.93; el.style.fontSize = fs.toFixed(1) + 'px'; }
  }

  function renderLiveWindow() {
    if (!LIVE) return;
    var slides = LIVE.slides || [];
    var slide = slides[LIVE.index];
    var root = $('#liveRoot');
    var black = $('#liveBlack');
    var logo = $('#liveLogo');
    var slideEl = $('#liveSlide');
    var tag = $('#liveTag');
    var empty = $('#liveEmpty');
    black.classList.toggle('on', !!LIVE.blackout);
    var showLogo = !!LIVE.logo;
    logo.classList.toggle('on', showLogo);
    if (showLogo) {
      var ln = logo.querySelector('.lg-name'); if (ln) ln.textContent = LIVE.churchName || '';
      var ls = logo.querySelector('.lg-sub'); if (ls) ls.textContent = LIVE.serviceName || '예배 중';
    }
    var has = !!slide;
    var showText = has && !showLogo && !LIVE.blank;
    slideEl.hidden = !showText;
    tag.hidden = !(showText && slide.label);
    empty.hidden = has || showLogo;
    if (showText) {
      slideEl.className = 'pos-' + ((LIVE.text && LIVE.text.pos) || 'center') + ' al-' + ((LIVE.text && LIVE.text.align) || 'center');
      var linesEl = $('#liveLines');
      linesEl.style.fontFamily = FONTS[(LIVE.text && LIVE.text.font) || 'sans'];
      linesEl.innerHTML = (slide.lines || []).map(function (l) { return '<span class="ln">' + esc(l) + '</span>'; }).join('');
      tag.textContent = slide.label + (slide.kind === 'song' && slide.key ? ' · ' + slide.key + '키' : '');
      fitLiveText();
    }
    root.classList.toggle('no-logo', false);
  }

  function applyLiveSnapshot(snap) {
    if (!snap || typeof snap !== 'object') return;
    if (LIVE && snap.rev && LIVE.rev && snap.rev < LIVE.rev) return;
    var prevIndex = LIVE && LIVE.index;
    LIVE = snap;
    ensureLivePhoto(snap.bg && snap.bg.photo);
    renderLiveWindow();
  }

  function initLiveMode() {
    document.body.setAttribute('data-mode', 'live');
    var app = $('#app'); if (app) app.style.display = 'none';
    buildLiveDom();
    try {
      var saved = localStorage.getItem(SNAP_KEY);
      if (saved) applyLiveSnapshot(JSON.parse(saved));
    } catch (e) {}
    var canvas = $('#liveCanvas');
    liveEngine = WFBackground.create(canvas, liveBgState);
    liveEngine.start();

    bus.init();
    bus.on(function (msg) {
      if (msg.type === 'state' && msg.snapshot) applyLiveSnapshot(msg.snapshot);
    });
    bus.send({ type: 'hello', role: 'live' });
    setInterval(function () { bus.send({ type: 'ping', role: 'live' }); }, 2500);
    setInterval(function () {
      try {
        var raw = localStorage.getItem(SNAP_KEY);
        if (!raw) return;
        var s = JSON.parse(raw);
        if (!LIVE || !LIVE.rev || s.rev > LIVE.rev) applyLiveSnapshot(s);
      } catch (e) {}
    }, 800);

    document.addEventListener('keydown', function (e) {
      var action = null;
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') action = 'next';
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') action = 'prev';
      if (action) {
        e.preventDefault();
        optimisticNav(action);
        bus.send({ type: 'nav', action: action });
      } else if (e.key === 'b' || e.key === 'B') {
        liveState.blackout = !(LIVE && LIVE.blackout);
        if (LIVE) { LIVE.blackout = !LIVE.blackout; renderLiveWindow(); }
        bus.send({ type: 'toggle', what: 'blackout' });
      } else if (e.key === 'l' || e.key === 'L') {
        if (LIVE) { LIVE.logo = !LIVE.logo; renderLiveWindow(); }
        bus.send({ type: 'toggle', what: 'logo' });
      }
    });
    window.addEventListener('resize', fitLiveText);

    var hint = $('#liveHint');
    setTimeout(function () { if (hint) hint.classList.add('hide'); }, 5000);
  }

  function optimisticNav(action) {
    if (!LIVE) return;
    var n = (LIVE.slides || []).length;
    if (!n) return;
    var i = LIVE.index || 0;
    LIVE.index = clamp(i + (action === 'next' ? 1 : -1), 0, n - 1);
    if (LIVE.blank) LIVE.blank = false;
    renderLiveWindow();
  }

  /* ─────────────────────────────────────────────────────────
     19. 무대 프롬프터 (?mode=stage)
     ───────────────────────────────────────────────────────── */
  var stageTimer = { total: 1800, remaining: 1800, running: false, endsAt: null };
  var stageShownMsgAt = 0;

  function buildStageDom() {
    var root = $('#stageRoot');
    root.hidden = false;
    root.innerHTML =
      '<div class="st-top">' +
        '<span class="st-svc" id="stSvc">하베스터 워십플로우</span>' +
        '<span class="pill">🎭 무대 프롬프터</span>' +
        '<span class="st-conn"><i class="st-dot" id="stDot"></i><span id="stConnText">컨트롤 연결 대기</span></span>' +
      '</div>' +
      '<div class="st-bar">' +
        '<div class="st-clock" id="stClock">00:00:00<small>현지 시각</small></div>' +
        '<div class="st-timer-wrap">' +
          '<span class="st-timer-label">남은 시간</span>' +
          '<span class="st-timer" id="stTimer">30:00</span>' +
          '<div class="st-timer-btns">' +
            '<button type="button" data-st-timer="minus">−1분</button>' +
            '<button type="button" data-st-timer="plus">＋1분</button>' +
            '<button type="button" data-st-timer="start">▶ 시작</button>' +
            '<button type="button" data-st-timer="pause">⏸</button>' +
            '<button type="button" data-st-timer="reset">↺</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="st-main">' +
        '<div class="st-cur">' +
          '<div class="st-label" id="stLabel"></div>' +
          '<div class="st-lines" id="stLines">컨트롤 화면에서 송출을 시작하세요</div>' +
        '</div>' +
        '<div class="st-next">' +
          '<h5>다음</h5>' +
          '<div class="st-next-title" id="stNextTitle"></div>' +
          '<div class="st-next-lines" id="stNextLines"></div>' +
        '</div>' +
      '</div>' +
      '<div class="st-bottom">' +
        '<button type="button" data-st-nav="prev">◀ 이전</button>' +
        '<button type="button" data-st-nav="next">다음 ▶</button>' +
        '<span class="st-progress" id="stProgress">0 / 0</span>' +
      '</div>';
  }

  function fitStageText() {
    var el = $('#stLines');
    if (!el) return;
    var box = el.parentElement;
    var maxH = box.clientHeight - 46;
    var fs = Math.min(window.innerWidth * 0.055, 78);
    el.style.fontSize = fs + 'px';
    var guard = 0;
    while (el.scrollHeight > maxH && fs > 16 && guard++ < 40) { fs *= 0.92; el.style.fontSize = fs + 'px'; }
  }

  function kindLabelForStage(slide) {
    if (!slide) return '';
    if (slide.kind === 'song') return '🎵 ' + (slide.title || '찬양') + (slide.label ? ' · ' + slide.label : '') + (slide.key ? ' · ' + slide.key + '키' : '');
    if (slide.kind === 'bible') return '📖 ' + (slide.title || '성경');
    if (slide.kind === 'sermon') return '🎤 ' + (slide.title || '설교');
    return slide.title || '슬라이드';
  }

  function renderStage() {
    if (!LIVE) {
      var el0 = $('#stLines'); if (el0) el0.textContent = '컨트롤 화면에서 송출을 시작하세요';
      return;
    }
    var slides = LIVE.slides || [];
    var idx = LIVE.index || 0;
    var slide = slides[idx];
    var next = slides[idx + 1];
    $('#stSvc').textContent = (LIVE.churchName || '') + (LIVE.serviceName ? ' · ' + LIVE.serviceName : '');
    var label = $('#stLabel');
    var lines = $('#stLines');
    if (LIVE.logo) {
      label.textContent = '🏷️ 로고 화면';
      lines.textContent = LIVE.churchName || '';
    } else if (!slide || LIVE.blank) {
      label.textContent = LIVE.blackout ? '⬛ 블랙아웃' : (slide ? '가사 숨김' : '대기');
      lines.textContent = slide && LIVE.blank ? '— (가사 숨김)' : '다음 슬라이드를 준비하세요';
    } else {
      label.textContent = (LIVE.blackout ? '⬛ ' : '') + kindLabelForStage(slide);
      lines.textContent = (slide.lines || []).join('\n');
    }
    $('#stNextTitle').textContent = next ? kindLabelForStage(next) : '';
    $('#stNextLines').textContent = next ? (next.lines || []).join('\n') : '다음 슬라이드가 없습니다';
    $('#stProgress').textContent = slides.length ? (idx + 1) + ' / ' + slides.length : '0 / 0';
    fitStageText();
  }

  function renderStageTimer() {
    var el = $('#stTimer');
    if (!el) return;
    var sec = remSec(stageTimer);
    el.textContent = fmtTimer(sec);
    el.classList.toggle('warn', sec <= 300 && sec > 0);
    el.classList.toggle('over', sec <= 0);
  }

  function stageTimerAction(action) {
    var t = Object.assign({}, stageTimer);
    var cur = remSec(t);
    if (action === 'start') {
      if (cur <= 0) cur = t.total || 1800;
      t.remaining = cur; t.endsAt = Date.now() + cur * 1000; t.running = true;
    } else if (action === 'pause') {
      t.remaining = cur; t.running = false; t.endsAt = null;
    } else if (action === 'reset') {
      t.remaining = t.total || 1800; t.running = false; t.endsAt = null;
    } else if (action === 'plus') {
      t.total = (Number(t.total) || 0) + 60;
      if (t.running) t.endsAt = (t.endsAt || Date.now()) + 60000; else t.remaining = cur + 60;
    } else if (action === 'minus') {
      if (t.running) t.endsAt = (t.endsAt || Date.now()) - 60000; else t.remaining = cur - 60;
    }
    stageTimer = t;
    renderStageTimer();
    bus.send({ type: 'timer', timer: t });
  }

  function showStageMsg(text) {
    var el = $('#stageMsg');
    if (!el) return;
    el.innerHTML = '<small>방송팀 메시지</small>' + esc(text);
    el.classList.add('on');
    clearTimeout(showStageMsg._t);
    showStageMsg._t = setTimeout(function () { el.classList.remove('on'); }, 8000);
  }

  function applyStageSnapshot(snap) {
    if (!snap || typeof snap !== 'object') return;
    if (LIVE && snap.rev && LIVE.rev && snap.rev < LIVE.rev) return;
    LIVE = snap;
    if (snap.timer) stageTimer = Object.assign({ total: 1800, remaining: 1800, running: false, endsAt: null }, snap.timer);
    renderStage();
    renderStageTimer();
    if (snap.msg && snap.msg.text && snap.msg.at && snap.msg.at !== stageShownMsgAt) {
      if (Date.now() - snap.msg.at < 12000) { stageShownMsgAt = snap.msg.at; showStageMsg(snap.msg.text); }
    }
  }

  function initStageMode() {
    document.body.setAttribute('data-mode', 'stage');
    var app = $('#app'); if (app) app.style.display = 'none';
    buildStageDom();
    try {
      var saved = localStorage.getItem(SNAP_KEY);
      if (saved) applyStageSnapshot(JSON.parse(saved));
    } catch (e) {}
    bus.init();
    bus.on(function (msg) {
      if (msg.type === 'state' && msg.snapshot) applyStageSnapshot(msg.snapshot);
      else if (msg.type === 'msg' && msg.text) {
        if (msg.at && msg.at === stageShownMsgAt) return;
        stageShownMsgAt = msg.at || Date.now();
        showStageMsg(msg.text);
      }
    });
    bus.send({ type: 'hello', role: 'stage' });
    setInterval(function () { bus.send({ type: 'ping', role: 'stage' }); }, 2500);
    setInterval(function () {
      try {
        var raw = localStorage.getItem(SNAP_KEY);
        if (!raw) return;
        var s = JSON.parse(raw);
        if (!LIVE || !LIVE.rev || s.rev > LIVE.rev) applyStageSnapshot(s);
      } catch (e) {}
    }, 800);

    /* 시계·타이머 */
    function tick() {
      var d = new Date();
      var clock = $('#stClock');
      if (clock) clock.innerHTML = pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + ':' + pad2(d.getSeconds()) + '<small>현지 시각</small>';
      renderStageTimer();
      var dot = $('#stDot'), ct = $('#stConnText');
      var connected = LIVE && (Date.now() - (LIVE.at || 0) < 15000);
      if (dot) dot.classList.toggle('on', !!connected);
      if (ct) ct.textContent = connected ? '컨트롤 연결됨' : '컨트롤 연결 대기';
    }
    tick();
    setInterval(tick, 250);

    /* 버튼 */
    $('#stageRoot').addEventListener('click', function (e) {
      var tb = e.target.closest('[data-st-timer]');
      if (tb) { stageTimerAction(tb.getAttribute('data-st-timer')); return; }
      var nb = e.target.closest('[data-st-nav]');
      if (nb) {
        var action = nb.getAttribute('data-st-nav');
        if (LIVE) {
          var n = (LIVE.slides || []).length;
          if (n) { LIVE.index = clamp((LIVE.index || 0) + (action === 'next' ? 1 : -1), 0, n - 1); renderStage(); }
        }
        bus.send({ type: 'nav', action: action });
      }
    });

    document.addEventListener('keydown', function (e) {
      var tag = (e.target && e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
        e.preventDefault();
        if (LIVE) { var n = (LIVE.slides || []).length; if (n) { LIVE.index = clamp((LIVE.index || 0) + 1, 0, n - 1); renderStage(); } }
        bus.send({ type: 'nav', action: 'next' });
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        if (LIVE) { var n2 = (LIVE.slides || []).length; if (n2) { LIVE.index = clamp((LIVE.index || 0) - 1, 0, n2 - 1); renderStage(); } }
        bus.send({ type: 'nav', action: 'prev' });
      }
    });
    window.addEventListener('resize', fitStageText);
  }

  /* ─────────────────────────────────────────────────────────
     20. 부트
     ───────────────────────────────────────────────────────── */
  function loadPortalNav() {
    if (window.__hmPortalNavLoaded) return;
    var s = document.createElement('script');
    s.src = '../portal-nav.js?v=20261212a';
    s.defer = true;
    document.body.appendChild(s);
    setTimeout(function () { renderVisitStats(); }, 1800);
  }

  function bootMain() {
    document.body.setAttribute('data-mode', 'app');
    if (!S.songs.length) S.songs = seedData().songs;
    if (!selSongId) selSongId = S.songs[0].id;

    bus.init();
    initMainBus();

    bindMainEvents();

    /* 배경 캔버스 엔진 (미리보기 · 스튜디오) */
    previewEngine = WFBackground.create($('#previewCanvas'), bgStateMain);
    studioEngine = WFBackground.create($('#studioCanvas'), studioState);

    ensureMainPhoto();
    ensureStudioPhoto();
    applyTheme(S.theme);
    renderAll();
    syncEnginesWithTab('service');

    loadPortalNav();
    setInterval(function () { updateTimerDisplay(); renderConnBadge(); }, 500);
    setInterval(function () {
      /* 다른 탭이 바꾼 스냅샷 확인은 메인에선 불필요하지만 타이머 종료 반영 */
      if (S.timer.running && remSec(S.timer) <= 0 && !S.timer._notified) { S.timer._notified = true; }
    }, 2000);

    /* 예배 시각 "진행 중" 표시 주기 갱신 */
    setInterval(function () {
      if (document.querySelector('#tab-service.is-on')) {
        var svc = curSvc();
        if (svcIsOnDate(svc, todayStr())) {
          var now = new Date().getHours() * 60 + new Date().getMinutes();
          $$('#itemList .svc-row').forEach(function (li) {
            var times = li.querySelector('.times');
            if (!times) return;
            var txt = times.textContent;
            var m = /(\d{2}):(\d{2})/.exec(txt);
            if (!m) return;
            var start = +m[1] * 60 + +m[2];
            var mins = parseInt((li.querySelector('.mins') || {}).textContent, 10) || 0;
            var on = now >= start && now < start + mins;
            if (li.classList.contains('is-now') !== on) renderServiceTab();
          });
        }
      }
    }, 30000);

    saveState();
  }

  function boot() {
    if (MODE === 'live') initLiveMode();
    else if (MODE === 'stage') initStageMode();
    else bootMain();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

})();
