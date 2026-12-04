/* 세리토스 장로교회 사역 허브 — app.js
   데이터는 이 기기 localStorage(cpc_ministry_hub_v1)에만 저장됩니다. */
(function () {
  'use strict';

  /* ---------- 진단용: 콘솔 오류 수집 (검증 확인용, 화면에는 영향 없음) ---------- */
  window.__hubErrors = window.__hubErrors || [];
  window.addEventListener('error', function (e) {
    var t = e.target;
    if (t && t !== window && (t.tagName === 'IMG' || t.tagName === 'SCRIPT' || t.tagName === 'LINK')) {
      window.__hubErrors.push('resource: ' + (t.src || t.href || t.tagName));
    } else {
      window.__hubErrors.push('error: ' + (e.message || e.type) + ' @ ' + (e.filename || '') + ':' + (e.lineno || 0));
    }
  }, true);
  window.addEventListener('unhandledrejection', function (e) {
    window.__hubErrors.push('rejection: ' + String(e.reason));
  });

  /* ---------- 상수 ---------- */
  var KEY = 'cpc_ministry_hub_v1';
  var ATT_ST = ['출석', '온라인', '결석'];
  var SERVE_ST = ['확정', '대기', '대타요청'];
  var DEPTS = ['예배위원', '찬양팀', '방송실', '주차안내', '새가족환영'];
  var NC_FILTERS = ['전체', '양육 진행중', '정착 수료'];
  var WEEKS = [
    '1주: 환영 및 교회 소개',
    '2주: 복음과 구원의 확신',
    '3주: 예배와 소그룹 안내',
    '4주: 은사 발견 및 목장 연결',
    '5주: 정착 수료식'
  ];
  var CORE = ['마태복음', '마가복음', '누가복음', '요한복음', '사도행전', '로마서', '고린도전서', '갈라디아서', '에베소서', '빌립보서', '시편', '잠언'];

  function B(n, s, c, t) { return { n: n, s: s, c: c, t: t }; }
  var BOOKS = [
    B('창세기', '창', 50, '구약'), B('출애굽기', '출', 40, '구약'), B('레위기', '레', 27, '구약'), B('민수기', '민', 36, '구약'),
    B('신명기', '신', 34, '구약'), B('여호수아', '수', 24, '구약'), B('사사기', '삿', 21, '구약'), B('룻기', '룻', 4, '구약'),
    B('사무엘상', '삼상', 31, '구약'), B('사무엘하', '삼하', 24, '구약'), B('열왕기상', '왕상', 22, '구약'), B('열왕기하', '왕하', 25, '구약'),
    B('역대상', '대상', 29, '구약'), B('역대하', '대하', 36, '구약'), B('에스라', '스', 10, '구약'), B('느헤미야', '느', 13, '구약'),
    B('에스더', '에', 10, '구약'), B('욥기', '욥', 42, '구약'), B('시편', '시', 150, '구약'), B('잠언', '잠', 31, '구약'),
    B('전도서', '전', 12, '구약'), B('아가', '아', 8, '구약'), B('이사야', '사', 66, '구약'), B('예레미야', '렘', 52, '구약'),
    B('예레미야애가', '애', 5, '구약'), B('에스겔', '겔', 48, '구약'), B('다니엘', '단', 12, '구약'), B('호세아', '호', 14, '구약'),
    B('요엘', '욜', 3, '구약'), B('아모스', '암', 9, '구약'), B('오바댜', '옵', 1, '구약'), B('요나', '욘', 4, '구약'),
    B('미가', '미', 7, '구약'), B('나훔', '나', 3, '구약'), B('하박국', '합', 3, '구약'), B('스바냐', '습', 3, '구약'),
    B('학개', '학', 2, '구약'), B('스가랴', '슥', 14, '구약'), B('말라기', '말', 4, '구약'),
    B('마태복음', '마', 28, '신약'), B('마가복음', '막', 16, '신약'), B('누가복음', '눅', 24, '신약'), B('요한복음', '요', 21, '신약'),
    B('사도행전', '행', 28, '신약'), B('로마서', '롬', 16, '신약'), B('고린도전서', '고전', 16, '신약'), B('고린도후서', '고후', 13, '신약'),
    B('갈라디아서', '갈', 6, '신약'), B('에베소서', '엡', 6, '신약'), B('빌립보서', '빌', 4, '신약'), B('골로새서', '골', 4, '신약'),
    B('데살로니가전서', '살전', 5, '신약'), B('데살로니가후서', '살후', 3, '신약'), B('디모데전서', '딤전', 6, '신약'), B('디모데후서', '딤후', 4, '신약'),
    B('디도서', '딛', 3, '신약'), B('빌레몬서', '몬', 1, '신약'), B('히브리서', '히', 13, '신약'), B('야고보서', '약', 5, '신약'),
    B('베드로전서', '벧전', 5, '신약'), B('베드로후서', '벧후', 3, '신약'), B('요한일서', '요일', 5, '신약'), B('요한이서', '요이', 1, '신약'),
    B('요한삼서', '요삼', 1, '신약'), B('유다서', '유', 1, '신약'), B('요한계시록', '계', 22, '신약')
  ];
  var BOOK_MAP = {};
  BOOKS.forEach(function (b) { BOOK_MAP[b.n] = b; });

  /* ---------- helpers ---------- */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function isoOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseISO(s) {
    var p = String(s || '').split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }
  function todayISO() { return isoOf(new Date()); }
  function todayKorean() {
    var d = new Date();
    return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
  }
  function uid() { return 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function pct(a, b) { return b ? Math.round(a / b * 100) : 0; }

  function weekNo(iso) { return Math.ceil(parseISO(iso).getDate() / 7); }
  function weekLabel(iso) {
    var d = parseISO(iso);
    return (d.getMonth() + 1) + '월 ' + weekNo(iso) + '주 (' + (d.getMonth() + 1) + '/' + d.getDate() + ')';
  }
  function weekShort(iso) {
    var d = parseISO(iso);
    return (d.getMonth() + 1) + '월 ' + weekNo(iso) + '주';
  }
  function currentWeekLabel() {
    var d = new Date();
    return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + Math.ceil(d.getDate() / 7) + '주차';
  }
  function upcomingSundays(n) {
    var d = new Date(); d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
    var out = [];
    for (var i = 0; i < n; i++) { out.push(isoOf(d)); d.setDate(d.getDate() + 7); }
    return out;
  }

  /* ---------- sample data ---------- */
  function seedState() {
    return {
      v: 1,
      groups: ['사랑목장', '소망목장', '믿음목장', '청년1목장'],
      members: [
        { id: 'm1', name: '김민수 집사', g: '사랑목장', st: '출석', role: '목자' },
        { id: 'm2', name: '이수진 권사', g: '사랑목장', st: '출석', role: '' },
        { id: 'm3', name: '박준호 성도', g: '사랑목장', st: '온라인', role: '' },
        { id: 'm4', name: '최영희 집사', g: '사랑목장', st: '결석', role: '' },
        { id: 'm5', name: '정태양 집사', g: '소망목장', st: '출석', role: '목자' },
        { id: 'm6', name: '한지민 성도', g: '소망목장', st: '출석', role: '' },
        { id: 'm7', name: '강현우 성도', g: '소망목장', st: '출석', role: '' },
        { id: 'm8', name: '오세훈 집사', g: '믿음목장', st: '출석', role: '목자' },
        { id: 'm9', name: '윤서연 집사', g: '믿음목장', st: '온라인', role: '' },
        { id: 'm10', name: '임재범 성도', g: '믿음목장', st: '결석', role: '' },
        { id: 'm11', name: '송하은 청년', g: '청년1목장', st: '출석', role: '목자' },
        { id: 'm12', name: '배도현 청년', g: '청년1목장', st: '출석', role: '' },
        { id: 'm13', name: '서유진 청년', g: '청년1목장', st: '출석', role: '' }
      ],
      prayers: [
        { id: 'p1', member: '이수진 권사', group: '사랑목장', text: '어머니 무릎 수술 후 빠른 회복을 위해', done: false },
        { id: 'p2', member: '강현우 성도', group: '소망목장', text: '연말 직장 프로젝트와 가정의 평안을 위해', done: true },
        { id: 'p3', member: '송하은 청년', group: '청년1목장', text: '겨울 수련회 준비팀의 지혜와 하나됨을 위해', done: false }
      ],
      visits: [
        { id: 'v1', member: '최영희 집사', group: '사랑목장', date: '2026-12-01', note: '감기 몸살로 결석하여 전화 심방 및 죽 전달 완료' },
        { id: 'v2', member: '임재범 성도', group: '믿음목장', date: '2026-11-29', note: '이직 준비 중, 커피 티타임 및 기도' }
      ],
      serving: [
        { id: 's1', date: '2026-12-06', dept: '예배위원', role: '본당 안내 1팀', name: '김민수 집사', st: '확정' },
        { id: 's2', date: '2026-12-06', dept: '찬양팀', role: '인도 및 보컬', name: '송하은 청년', st: '확정' },
        { id: 's3', date: '2026-12-06', dept: '방송실', role: '자막/PPT 송출', name: '배도현 청년', st: '대기' },
        { id: 's4', date: '2026-12-06', dept: '주차안내', role: '정문 차량 유도', name: '오세훈 집사', st: '대타요청' },
        { id: 's5', date: '2026-12-13', dept: '예배위원', role: '헌금 위원', name: '정태양 집사', st: '확정' },
        { id: 's6', date: '2026-12-13', dept: '찬양팀', role: '건반 반주', name: '서유진 청년', st: '대기' },
        { id: 's7', date: '2026-12-13', dept: '새가족환영', role: '환영 데스크', name: '이수진 권사', st: '확정' }
      ],
      newcomers: [
        { id: 'n1', name: '김도윤 성도', date: '2026-11-15', barnabas: '이수진 권사', phone: '010-0000-1102', weeks: [true, true, true, false, false] },
        { id: 'n2', name: '박서아 성도', date: '2026-11-29', barnabas: '송하은 청년', phone: '010-0000-5582', weeks: [true, false, false, false, false] },
        { id: 'n3', name: '이하준 집사', date: '2026-10-25', barnabas: '김민수 집사', phone: '010-0000-8741', weeks: [true, true, true, true, true] }
      ],
      bible: { done: ['마태복음', '마가복음', '누가복음', '요한복음', '로마서', '갈라디아서', '시편'] },
      qt: [
        { id: 'q1', author: '김믿음 집사', date: '2026-12-03', passage: '빌립보서 4:6-7', text: '아무것도 염려하지 말고 감사함으로 아뢰라는 말씀을 붙잡고, 이번 주 목장 모임을 기도로 준비합니다.', amen: 5 },
        { id: 'q2', author: '이은혜 권사', date: '2026-12-02', passage: '시편 23:1', text: '부족함이 없다는 고백이 환경이 아니라 목자 되신 주님께 있음을 다시 깨닫습니다.', amen: 8 }
      ],
      ui: { tab: 'dashboard', group: '전체', serveWeek: 'all', serveDept: 'all', ncFilter: '전체', bibleMode: 'core' }
    };
  }

  /* ---------- state ---------- */
  var state = seedState();

  function normalizeState(raw) {
    var s = seedState();
    if (!raw || typeof raw !== 'object') return s;

    if (Array.isArray(raw.groups)) {
      var gs = raw.groups.filter(function (g) { return typeof g === 'string' && g; });
      if (gs.length) s.groups = gs;
    }
    if (Array.isArray(raw.members)) {
      s.members = raw.members.map(function (m) {
        if (!m || typeof m !== 'object' || !m.name) return null;
        return {
          id: m.id || uid(), name: String(m.name), g: s.groups.indexOf(m.g) >= 0 ? m.g : (m.g || s.groups[0]),
          st: ATT_ST.indexOf(m.st) >= 0 ? m.st : '출석', role: m.role === '목자' ? '목자' : ''
        };
      }).filter(Boolean);
    }
    if (Array.isArray(raw.prayers)) {
      s.prayers = raw.prayers.map(function (p) {
        if (!p || !p.text) return null;
        return { id: p.id || uid(), member: String(p.member || ''), group: String(p.group || ''), text: String(p.text), done: !!p.done };
      }).filter(Boolean);
    }
    if (Array.isArray(raw.visits)) {
      s.visits = raw.visits.map(function (v) {
        if (!v || !v.note) return null;
        return { id: v.id || uid(), member: String(v.member || ''), group: String(v.group || ''), date: String(v.date || todayISO()), note: String(v.note) };
      }).filter(Boolean);
    }
    if (Array.isArray(raw.serving)) {
      s.serving = raw.serving.map(function (x) {
        if (!x || !x.name) return null;
        return {
          id: x.id || uid(), date: String(x.date || upcomingSundays(1)[0]), dept: String(x.dept || DEPTS[0]),
          role: String(x.role || ''), name: String(x.name), st: SERVE_ST.indexOf(x.st) >= 0 ? x.st : '대기'
        };
      }).filter(Boolean);
    }
    if (Array.isArray(raw.newcomers)) {
      s.newcomers = raw.newcomers.map(function (n) {
        if (!n || !n.name) return null;
        var w = Array.isArray(n.weeks) ? n.weeks : [];
        var weeks = [];
        for (var i = 0; i < 5; i++) weeks.push(!!w[i]);
        return { id: n.id || uid(), name: String(n.name), date: String(n.date || todayISO()), barnabas: String(n.barnabas || ''), phone: String(n.phone || ''), weeks: weeks };
      }).filter(Boolean);
    }
    if (raw.bible && Array.isArray(raw.bible.done)) {
      s.bible.done = raw.bible.done.filter(function (n) { return !!BOOK_MAP[n]; });
    }
    if (Array.isArray(raw.qt)) {
      s.qt = raw.qt.map(function (q) {
        if (!q || !q.text) return null;
        return {
          id: q.id || uid(), author: String(q.author || ''), date: String(q.date || todayISO()),
          passage: String(q.passage || ''), text: String(q.text), amen: Number(q.amen) || 0
        };
      }).filter(Boolean);
    }
    if (raw.ui && typeof raw.ui === 'object') {
      var u = raw.ui;
      if (['dashboard', 'groups', 'serving', 'newcomers', 'bible'].indexOf(u.tab) >= 0) s.ui.tab = u.tab;
      if (typeof u.group === 'string' && (u.group === '전체' || s.groups.indexOf(u.group) >= 0)) s.ui.group = u.group;
      if (u.serveWeek === 'all' || /^\d{4}-\d{2}-\d{2}$/.test(u.serveWeek || '')) s.ui.serveWeek = u.serveWeek;
      if (u.serveDept === 'all' || DEPTS.indexOf(u.serveDept) >= 0) s.ui.serveDept = u.serveDept;
      if (NC_FILTERS.indexOf(u.ncFilter) >= 0) s.ui.ncFilter = u.ncFilter;
      if (u.bibleMode === 'all' || u.bibleMode === 'core') s.ui.bibleMode = u.bibleMode;
    }
    return s;
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return;
      state = normalizeState(JSON.parse(raw));
    } catch (err) {
      window.__hubErrors.push('load: ' + String(err && err.message || err));
    }
  }

  var saveTimer = null;
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (err) {
      toast('저장 공간이 부족합니다. 백업 후 오래된 데이터를 정리해 주세요.');
    }
  }

  /* ---------- toast ---------- */
  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2400);
  }

  /* ---------- metrics ---------- */
  function doneWeeks(n) { return n.weeks.filter(Boolean).length; }

  function metrics() {
    var ms = state.members;
    var onsite = ms.filter(function (m) { return m.st === '출석'; }).length;
    var online = ms.filter(function (m) { return m.st === '온라인'; }).length;
    var absent = ms.filter(function (m) { return m.st === '결석'; }).length;
    var total = ms.length;
    var attend = onsite + online;

    var sv = { '확정': 0, '대기': 0, '대타요청': 0 };
    state.serving.forEach(function (s) { if (sv[s.st] != null) sv[s.st]++; });

    var ncProg = state.newcomers.filter(function (n) { var c = doneWeeks(n); return c > 0 && c < 5; }).length;
    var ncDone = state.newcomers.filter(function (n) { return doneWeeks(n) >= 5; }).length;

    var doneSet = {};
    state.bible.done.forEach(function (n) { doneSet[n] = true; });
    var coreDone = CORE.filter(function (n) { return doneSet[n]; }).length;
    var allDone = BOOKS.filter(function (b) { return doneSet[b.n]; }).length;

    return {
      onsite: onsite, online: online, absent: absent, total: total, attend: attend,
      rate: pct(attend, total), sv: sv, serveTotal: state.serving.length,
      ncProg: ncProg, ncDone: ncDone, ncTotal: state.newcomers.length,
      coreDone: coreDone, allDone: allDone,
      corePct: pct(coreDone, CORE.length), allPct: pct(allDone, 66)
    };
  }

  /* ---------- render: header ---------- */
  function renderWeekChip() {
    var t = document.getElementById('weekText');
    if (t) t.textContent = currentWeekLabel();
    var s = document.getElementById('weekTextShort');
    if (s) {
      var d = new Date();
      s.textContent = (d.getMonth() + 1) + '월 ' + Math.ceil(d.getDate() / 7) + '주차';
    }
  }

  /* ---------- render: KPI ---------- */
  function renderKPI() {
    var host = document.getElementById('kpiGrid');
    if (!host) return;
    var m = metrics();
    var biblePct = state.ui.bibleMode === 'core' ? m.corePct : m.allPct;
    var bibleDone = state.ui.bibleMode === 'core' ? m.coreDone : m.allDone;
    var bibleTotal = state.ui.bibleMode === 'core' ? 12 : 66;

    host.innerHTML = [
      kpiHTML({
        label: '이번 주 목장 출석률', ico: '👥', icoClass: '',
        value: m.rate + '%', small: ' ' + m.attend + '/' + m.total + '명',
        sub: '현장 ' + m.onsite + ' · 온라인 ' + m.online + ' · 결석 ' + m.absent,
        link: '출석 체크하러 가기', tab: 'groups'
      }),
      kpiHTML({
        label: '주일 봉사 배정 현황', ico: '📅', icoClass: 'green',
        value: m.sv['확정'] + '건', small: ' 확정',
        sub: '대기·대타 <b>' + (m.sv['대기'] + m.sv['대타요청']) + '건</b>',
        link: '봉사 스케줄 관리', tab: 'serving'
      }),
      kpiHTML({
        label: '새가족 양육 진행', ico: '💗', icoClass: 'rose',
        value: m.ncProg + '명', small: ' 진행',
        sub: '정착 수료 <b>' + m.ncDone + '명</b>',
        link: '새가족 트래커 보기', tab: 'newcomers'
      }),
      kpiHTML({
        label: '성경 통독 진행률', ico: '📖', icoClass: 'blue',
        value: biblePct + '%', small: '',
        sub: bibleDone + '/' + bibleTotal + '권 완료',
        link: '통독표 & 묵상 기록', tab: 'bible'
      })
    ].join('');
  }

  function kpiHTML(o) {
    return '<div class="kpi">' +
      '<div class="kpi-top"><span class="kpi-label">' + esc(o.label) + '</span>' +
      '<span class="kpi-ico ' + (o.icoClass || '') + '" aria-hidden="true">' + o.ico + '</span></div>' +
      '<div class="kpi-value">' + o.value + (o.small ? '<small>' + o.small + '</small>' : '') + '</div>' +
      '<div class="kpi-sub">' + o.sub + '</div>' +
      '<button class="kpi-link" type="button" data-act="tab" data-tab="' + o.tab + '">' + esc(o.link) + ' →</button>' +
      '</div>';
  }

  /* ---------- render: charts ---------- */
  function renderGroupChart() {
    var host = document.getElementById('chartGroups');
    if (!host) return;
    var w = Math.max(260, Math.floor(host.clientWidth || 320));
    var rows = state.groups.map(function (g) {
      var ms = state.members.filter(function (m) { return m.g === g; });
      return {
        label: g,
        onsite: ms.filter(function (m) { return m.st === '출석'; }).length,
        online: ms.filter(function (m) { return m.st === '온라인'; }).length,
        absent: ms.filter(function (m) { return m.st === '결석'; }).length,
        total: ms.length
      };
    });
    var max = 1;
    rows.forEach(function (r) { if (r.total > max) max = r.total; });

    var padL = 26, padR = 8, padT = 10, padB = 38, h = 224;
    var plotW = Math.max(40, w - padL - padR);
    var base = h - padB;
    var plotH = base - padT;
    var slot = plotW / Math.max(1, rows.length);
    var bw = Math.min(46, Math.max(12, slot * 0.5));
    var yOf = function (v) { return base - (v / max) * plotH; };
    var steps = Math.min(max, 5);

    var svg = '<svg class="chart-svg" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="목장별 출석 현황 막대 차트" xmlns="http://www.w3.org/2000/svg">';
    for (var i = 0; i <= steps; i++) {
      var val = Math.round(max * i / steps);
      var yy = yOf(val);
      svg += '<line x1="' + padL + '" y1="' + yy.toFixed(1) + '" x2="' + (w - padR) + '" y2="' + yy.toFixed(1) + '" stroke="#eef1f5" stroke-width="1"/>';
      svg += '<text x="' + (padL - 6) + '" y="' + (yy + 3.5).toFixed(1) + '" text-anchor="end" font-size="10.5" fill="#93a0ae">' + val + '</text>';
    }
    rows.forEach(function (r, idx) {
      var cx = padL + slot * (idx + 0.5);
      var x = cx - bw / 2;
      var acc = 0;
      [['#4f46e5', r.onsite], ['#06b6d4', r.online], ['#d5dbe4', r.absent]].forEach(function (pair) {
        var v = pair[1];
        if (!v) return;
        var y0 = yOf(acc + v), y1 = yOf(acc);
        svg += '<rect x="' + x.toFixed(1) + '" y="' + y0.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1, y1 - y0).toFixed(1) + '" fill="' + pair[0] + '"/>';
        acc += v;
      });
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (base + 17) + '" text-anchor="middle" font-size="11.5" font-weight="600" fill="#5b6675">' + esc(r.label) + '</text>';
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (base + 31) + '" text-anchor="middle" font-size="10.5" fill="#93a0ae">' + pct(r.onsite + r.online, r.total) + '%</text>';
    });
    svg += '<line x1="' + padL + '" y1="' + (base + 0.5) + '" x2="' + (w - padR) + '" y2="' + (base + 0.5) + '" stroke="#dfe4ec" stroke-width="1"/>';
    svg += '</svg>';
    host.innerHTML = svg;

    var legend = document.getElementById('chartLegend');
    if (legend) {
      legend.innerHTML = [['현장 출석', '#4f46e5'], ['온라인', '#06b6d4'], ['결석', '#d5dbe4']].map(function (p) {
        return '<span class="legend-item"><i class="legend-dot" style="background:' + p[1] + '"></i>' + p[0] + '</span>';
      }).join('');
    }
  }

  function renderServeChart(list) {
    var host = document.getElementById('serveChart');
    if (!host) return;
    var colors = { '확정': '#059669', '대기': '#f59e0b', '대타요청': '#ef4444' };
    var counts = { '확정': 0, '대기': 0, '대타요청': 0 };
    list.forEach(function (s) { if (counts[s.st] != null) counts[s.st]++; });
    var total = list.length;
    var html = '';
    if (total) {
      html += '<div class="serve-bar" role="img" aria-label="봉사 상태 분포">' +
        SERVE_ST.map(function (k) {
          return counts[k] ? '<span style="width:' + (counts[k] / total * 100).toFixed(2) + '%;background:' + colors[k] + '"></span>' : '';
        }).join('') + '</div>';
    } else {
      html += '<div class="empty">표시할 봉사 배정이 없습니다.</div>';
    }
    html += '<div class="serve-legend">' + SERVE_ST.map(function (k) {
      return '<span class="legend-item"><i class="legend-dot" style="background:' + colors[k] + '"></i>' + k + ' <b>' + counts[k] + '</b>건</span>';
    }).join('') + '</div>';
    host.innerHTML = html;
  }

  function renderBibleChart() {
    var host = document.getElementById('bibleChart');
    if (!host) return;
    var doneSet = {};
    state.bible.done.forEach(function (n) { doneSet[n] = true; });
    var rows = ['구약', '신약'].map(function (t) {
      var list = BOOKS.filter(function (b) { return b.t === t; });
      var d = list.filter(function (b) { return doneSet[b.n]; }).length;
      return { label: t, done: d, total: list.length };
    });

    var w = Math.max(240, Math.floor(host.clientWidth || 300));
    var rowH = 34, h = rows.length * rowH + 6;
    var labelW = 36, valueW = 96;
    var barW = Math.max(40, w - labelW - valueW);
    var svg = '<svg class="chart-svg" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="구약·신약 통독 진행" xmlns="http://www.w3.org/2000/svg">';
    rows.forEach(function (r, i) {
      var y = 4 + i * rowH;
      var p = pct(r.done, r.total);
      svg += '<text x="0" y="' + (y + 15) + '" font-size="11.5" font-weight="700" fill="#5b6675">' + r.label + '</text>';
      svg += '<rect x="' + labelW + '" y="' + (y + 5) + '" width="' + barW + '" height="12" rx="6" fill="#eef1f5"/>';
      svg += '<rect x="' + labelW + '" y="' + (y + 5) + '" width="' + Math.max(2, barW * p / 100).toFixed(1) + '" height="12" rx="6" fill="#4f46e5"/>';
      svg += '<text x="' + (w - 2) + '" y="' + (y + 15) + '" text-anchor="end" font-size="11" fill="#6b7684">' + r.done + '/' + r.total + '권 · ' + p + '%</text>';
    });
    svg += '</svg>';
    host.innerHTML = svg;
  }

  /* ---------- render: urgent ---------- */
  function renderUrgent() {
    var host = document.getElementById('urgentList');
    if (!host) return;
    var items = [];

    state.serving.filter(function (s) { return s.st === '대타요청'; }).forEach(function (s) {
      items.push({
        title: weekShort(s.date) + ' ' + s.dept + ' (' + s.role + ')',
        sub: s.name + ' — 대체 봉사자 배정 필요',
        badge: '대타요청', tone: 'red',
        attrs: 'data-tab="serving" data-week="' + esc(s.date) + '" data-dept="' + esc(s.dept) + '"'
      });
    });
    state.members.filter(function (m) { return m.st === '결석'; }).forEach(function (m) {
      items.push({
        title: m.name + ' (' + m.g + ')',
        sub: '이번 주 모임 결석 — 안부 연락 권장',
        badge: '결석 심방', tone: 'amber',
        attrs: 'data-tab="groups" data-group="' + esc(m.g) + '"'
      });
    });
    state.newcomers.filter(function (n) { var c = doneWeeks(n); return c > 0 && c < 5; }).forEach(function (n) {
      items.push({
        title: n.name + ' (' + doneWeeks(n) + '/5주 완료)',
        sub: '바나바: ' + (n.barnabas || '미정'),
        badge: '새가족', tone: 'indigo',
        attrs: 'data-tab="newcomers"'
      });
    });

    if (!items.length) {
      host.innerHTML = '<div class="urgent-empty">지금 확인이 필요한 항목이 없습니다 🙌</div>';
      return;
    }
    host.innerHTML = items.slice(0, 9).map(function (it) {
      return '<button class="urgent tone-' + it.tone + '" type="button" data-act="urgent" ' + it.attrs + '>' +
        '<span class="urgent-main"><span class="urgent-title">' + esc(it.title) + '</span>' +
        '<span class="urgent-sub">' + esc(it.sub) + '</span></span>' +
        '<span class="badge badge-' + it.tone + '">' + it.badge + '</span>' +
        '</button>';
    }).join('');
  }

  /* ---------- render: groups ---------- */
  function renderGroupChips() {
    var host = document.getElementById('groupChips');
    if (!host) return;
    var cur = state.ui.group;
    var html = ['전체'].concat(state.groups).map(function (g) {
      return '<button class="chip' + (cur === g ? ' is-on' : '') + '" type="button" data-act="gfilter" data-group="' + esc(g) + '">' + esc(g) + '</button>';
    }).join('');
    html += '<button class="chip chip-add" type="button" data-act="add-group">+ 목장 추가</button>';
    host.innerHTML = html;
  }

  function renderMembers() {
    var cur = state.ui.group;
    var list = state.members.filter(function (m) { return cur === '전체' || m.g === cur; });
    var onsite = list.filter(function (m) { return m.st === '출석'; }).length;
    var online = list.filter(function (m) { return m.st === '온라인'; }).length;
    var absent = list.filter(function (m) { return m.st === '결석'; }).length;

    var sum = document.getElementById('groupSummary');
    if (sum) {
      sum.textContent = list.length
        ? '총 ' + list.length + '명 중 현장 ' + onsite + '명 · 온라인 ' + online + '명 출석 · 결석 ' + absent + '명'
        : '아직 등록된 목원이 없습니다.';
    }

    var host = document.getElementById('memberList');
    if (!host) return;
    if (!list.length) {
      host.innerHTML = '<div class="empty">이 목장에 등록된 목원이 없습니다.<br>“+ 목원 추가”로 목원을 등록해 주세요.</div>';
      return;
    }
    host.innerHTML = list.map(function (m) {
      return '<div class="m-row">' +
        '<div class="m-name">' + esc(m.name) +
        (m.role === '목자' ? ' <span class="m-tag leader">목자</span>' : '') +
        ' <span class="m-tag">' + esc(m.g) + '</span></div>' +
        '<div class="status-group" role="group" aria-label="' + esc(m.name) + ' 출석 상태">' +
        ATT_ST.map(function (st) {
          var on = m.st === st;
          return '<button class="sbtn' + (on ? ' on' : '') + '" type="button" data-act="mstatus" data-id="' + esc(m.id) + '" data-st="' + st + '" aria-pressed="' + on + '">' + st + '</button>';
        }).join('') +
        '</div></div>';
    }).join('');
  }

  function renderPrayers() {
    var cur = state.ui.group;
    var list = state.prayers.filter(function (p) { return cur === '전체' || p.group === cur; });
    var host = document.getElementById('prayerList');
    var cnt = document.getElementById('prayerCount');
    if (cnt) cnt.textContent = list.filter(function (p) { return !p.done; }).length + '건 기도 중';
    if (!host) return;
    if (!list.length) {
      host.innerHTML = '<div class="empty">이번 주 기도제목이 없습니다.<br>“+ 기도제목 추가”로 기록해 주세요.</div>';
      return;
    }
    host.innerHTML = list.map(function (p) {
      return '<div class="prayer' + (p.done ? ' done' : '') + '">' +
        '<input class="prayer-check" type="checkbox" data-act="prayer-toggle" data-id="' + esc(p.id) + '"' + (p.done ? ' checked' : '') + ' aria-label="' + esc(p.text) + ' 완료">' +
        '<div class="prayer-body"><div class="prayer-meta">' + esc(p.member) + ' · ' + esc(p.group) + '</div>' +
        '<div class="prayer-text">' + esc(p.text) + '</div></div>' +
        '<button class="icon-del" type="button" data-act="prayer-del" data-id="' + esc(p.id) + '" aria-label="삭제">🗑</button>' +
        '</div>';
    }).join('');
  }

  function renderVisits() {
    var cur = state.ui.group;
    var list = state.visits.filter(function (v) { return cur === '전체' || v.group === cur; })
      .slice().sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
    var host = document.getElementById('visitList');
    if (!host) return;
    if (!list.length) {
      host.innerHTML = '<div class="empty">최근 심방 기록이 없습니다.</div>';
      return;
    }
    host.innerHTML = list.slice(0, 6).map(function (v) {
      return '<div class="visit"><div class="visit-top">' +
        '<span class="visit-name">' + esc(v.member) + ' (' + esc(v.group) + ')</span>' +
        '<span class="visit-date">' + esc(v.date) + '</span></div>' +
        '<div class="visit-note">' + esc(v.note) + '</div></div>';
    }).join('');
  }

  /* ---------- render: serving ---------- */
  function serveWeeks() {
    var set = {};
    state.serving.forEach(function (s) { set[s.date] = true; });
    upcomingSundays(5).forEach(function (d) { set[d] = true; });
    return Object.keys(set).sort();
  }

  function renderServing() {
    var weeks = serveWeeks();
    if (weeks.indexOf(state.ui.serveWeek) < 0) state.ui.serveWeek = 'all';

    var wSel = document.getElementById('serveWeek');
    if (wSel) {
      wSel.innerHTML = '<option value="all">전체 주차</option>' + weeks.map(function (d) {
        return '<option value="' + d + '"' + (state.ui.serveWeek === d ? ' selected' : '') + '>' + weekLabel(d) + '</option>';
      }).join('');
    }
    var dSel = document.getElementById('serveDept');
    if (dSel) {
      dSel.innerHTML = '<option value="all">전체 부서</option>' + DEPTS.map(function (d) {
        return '<option value="' + esc(d) + '"' + (state.ui.serveDept === d ? ' selected' : '') + '>' + esc(d) + '</option>';
      }).join('');
    }

    var list = state.serving.filter(function (s) {
      return (state.ui.serveWeek === 'all' || s.date === state.ui.serveWeek) &&
        (state.ui.serveDept === 'all' || s.dept === state.ui.serveDept);
    }).sort(function (a, b) {
      return a.date === b.date ? DEPTS.indexOf(a.dept) - DEPTS.indexOf(b.dept) : a.date.localeCompare(b.date);
    });

    renderServeChart(list);

    var sub = list.filter(function (s) { return s.st === '대타요청'; }).length;
    var badge = document.getElementById('serveSubCount');
    if (badge) {
      badge.hidden = sub === 0;
      badge.textContent = '대타요청 ' + sub + '건';
    }

    var body = document.getElementById('serveBody');
    var cards = document.getElementById('serveCards');
    if (!list.length) {
      var empty = '<div class="empty">조건에 맞는 봉사 배정이 없습니다.<br>“+ 새 봉사 배정”으로 추가해 주세요.</div>';
      if (body) body.innerHTML = '<tr><td colspan="6">' + empty + '</td></tr>';
      if (cards) cards.innerHTML = empty;
      return;
    }
    if (body) {
      body.innerHTML = list.map(function (s) {
        return '<tr>' +
          '<td class="serve-week">' + weekShort(s.date) + '</td>' +
          '<td><span class="dept-tag">' + esc(s.dept) + '</span></td>' +
          '<td>' + esc(s.role) + '</td>' +
          '<td>' + esc(s.name) + '</td>' +
          '<td>' + statusBtn(s) + '</td>' +
          '<td class="td-manage"><button class="icon-del" type="button" data-act="serve-del" data-id="' + esc(s.id) + '" aria-label="삭제">🗑</button></td>' +
          '</tr>';
      }).join('');
    }
    if (cards) {
      cards.innerHTML = list.map(function (s) {
        return '<div class="serve-card">' +
          '<div class="serve-card-top"><div><span class="dept-tag">' + esc(s.dept) + '</span>' +
          '<div class="serve-card-role">' + esc(s.role) + '</div>' +
          '<div class="serve-card-name">' + esc(s.name) + '</div></div>' +
          '<button class="icon-del" type="button" data-act="serve-del" data-id="' + esc(s.id) + '" aria-label="삭제">🗑</button></div>' +
          '<div class="serve-card-bottom"><span class="serve-card-week">' + weekLabel(s.date) + '</span>' + statusBtn(s) + '</div>' +
          '</div>';
      }).join('');
    }
  }

  function statusBtn(s) {
    return '<button class="status-badge" type="button" data-st="' + s.st + '" data-act="serve-status" data-id="' + esc(s.id) + '" title="클릭하여 상태 변경">' + s.st + '</button>';
  }

  /* ---------- render: newcomers ---------- */
  function renderNewcomers() {
    var host = document.getElementById('ncChips');
    if (host) {
      host.innerHTML = NC_FILTERS.map(function (f) {
        return '<button class="chip' + (state.ui.ncFilter === f ? ' is-on' : '') + '" type="button" data-act="ncfilter" data-filter="' + f + '">' + f + '</button>';
      }).join('');
    }

    var list = state.newcomers.slice().sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
    list = list.filter(function (n) {
      if (state.ui.ncFilter === '정착 수료') return doneWeeks(n) >= 5;
      if (state.ui.ncFilter === '양육 진행중') return doneWeeks(n) < 5;
      return true;
    });

    var box = document.getElementById('ncList');
    if (!box) return;
    if (!list.length) {
      box.innerHTML = '<div class="empty" style="grid-column:1/-1">조건에 맞는 새가족이 없습니다.<br>“+ 새가족 등록”으로 등록해 주세요.</div>';
      return;
    }
    box.innerHTML = list.map(function (n) {
      var c = doneWeeks(n), p = pct(c, 5), complete = c >= 5;
      return '<article class="nc-card">' +
        '<div class="nc-top"><div style="min-width:0">' +
        '<div class="nc-name">' + esc(n.name) +
        (complete ? ' <span class="badge badge-green">정착 수료</span>' : ' <span class="badge badge-indigo">' + c + '/5주 진행</span>') +
        '</div><div class="nc-meta">등록일 ' + esc(n.date) + ' · 바나바: ' + esc(n.barnabas || '미정') + '</div></div>' +
        '<span class="nc-phone">' + esc(n.phone) + '</span></div>' +
        '<div class="nc-rate-row"><span>양육 진도율</span><b>' + p + '%</b></div>' +
        '<div class="bar"><span style="width:' + p + '%"></span></div>' +
        '<div class="nc-weeks">' + WEEKS.map(function (label, i) {
          var on = !!n.weeks[i];
          return '<label class="week-row' + (on ? ' on' : '') + '"><input type="checkbox" data-act="nc-week" data-id="' + esc(n.id) + '" data-i="' + i + '"' + (on ? ' checked' : '') + '><span>' + label + '</span></label>';
        }).join('') + '</div>' +
        '<div class="nc-foot"><button class="icon-del" type="button" data-act="nc-del" data-id="' + esc(n.id) + '" aria-label="삭제">🗑</button></div>' +
        '</article>';
    }).join('');
  }

  /* ---------- render: bible ---------- */
  function renderBible() {
    var mode = state.ui.bibleMode;
    var doneSet = {};
    state.bible.done.forEach(function (n) { doneSet[n] = true; });

    var books;
    if (mode === 'core') {
      books = CORE.map(function (n) { return BOOK_MAP[n]; }).filter(Boolean);
    } else {
      books = BOOKS;
    }
    var doneCount = books.filter(function (b) { return doneSet[b.n]; }).length;
    var p = pct(doneCount, books.length);

    var pctEl = document.getElementById('biblePct');
    if (pctEl) pctEl.textContent = p + '%';
    var cntEl = document.getElementById('bibleCount');
    if (cntEl) cntEl.textContent = doneCount + '/' + books.length + '권 완료';
    var barEl = document.getElementById('bibleBar');
    if (barEl) barEl.style.width = p + '%';

    var modeBox = document.getElementById('bibleMode');
    if (modeBox) {
      Array.prototype.forEach.call(modeBox.querySelectorAll('.seg-btn'), function (b) {
        var on = b.getAttribute('data-mode') === mode;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }

    var grid = document.getElementById('bibleGrid');
    if (grid) {
      var bookHTML = function (b) {
        var on = !!doneSet[b.n];
        return '<button class="book' + (on ? ' is-done' : '') + '" type="button" data-act="book" data-book="' + esc(b.n) + '" aria-pressed="' + on + '" title="' + esc(b.n) + ' ' + b.c + '장">' +
          '<span class="book-name">' + esc(b.n) + '</span><span class="book-ch">' + b.c + '장</span></button>';
      };
      if (mode === 'core') {
        grid.innerHTML = books.map(bookHTML).join('');
      } else {
        grid.innerHTML = ['구약', '신약'].map(function (t) {
          var list = BOOKS.filter(function (b) { return b.t === t; });
          var d = list.filter(function (b) { return doneSet[b.n]; }).length;
          return '<div class="book-group-label" style="grid-column:1/-1">' + t + ' ' + list.length + '권 · ' + d + '권 완료</div>' +
            list.map(bookHTML).join('');
        }).join('');
      }
    }
    var hint = document.getElementById('bibleHint');
    if (hint) {
      hint.textContent = mode === 'core'
        ? '핵심 12권 중 ' + doneCount + '권 완료 · 오른쪽 “전체 66권”으로 구약·신약 전체를 볼 수 있습니다.'
        : '전체 66권 중 ' + doneCount + '권 완료 (' + state.bible.done.reduce(function (a, n) { return a + (BOOK_MAP[n] ? BOOK_MAP[n].c : 0); }, 0) + '/1,189장)';
    }

    renderBibleChart();
  }

  function renderQT() {
    var host = document.getElementById('qtList');
    if (!host) return;
    var list = state.qt.slice().sort(function (a, b) {
      return (b.date || '').localeCompare(a.date || '') || String(b.id).localeCompare(String(a.id));
    });
    if (!list.length) {
      host.innerHTML = '<div class="empty">아직 묵상 기록이 없습니다.<br>“✏️ 묵상 쓰기”로 오늘의 말씀을 남겨 보세요.</div>';
      return;
    }
    host.innerHTML = list.map(function (q) {
      return '<div class="qt">' +
        '<div class="qt-top"><span class="qt-author">' + esc(q.author || '이름 없음') + '</span><span class="qt-date">' + esc(q.date) + '</span></div>' +
        (q.passage ? '<span class="qt-passage">' + esc(q.passage) + '</span>' : '') +
        '<div class="qt-text">' + esc(q.text).replace(/\n/g, '<br>') + '</div>' +
        '<div class="qt-foot">' +
        '<button class="amen" type="button" data-act="amen" data-id="' + esc(q.id) + '">🙏 아멘 ' + (q.amen || 0) + '</button>' +
        '<button class="icon-del" type="button" data-act="qt-del" data-id="' + esc(q.id) + '" aria-label="삭제">🗑</button>' +
        '</div></div>';
    }).join('');
  }

  /* ---------- render all ---------- */
  function renderAll() {
    renderWeekChip();
    renderKPI();
    renderGroupChart();
    renderUrgent();
    renderGroupChips();
    renderMembers();
    renderPrayers();
    renderVisits();
    renderServing();
    renderNewcomers();
    renderBible();
    renderQT();
  }

  /* ---------- tabs ---------- */
  function setTab(tab) {
    if (['dashboard', 'groups', 'serving', 'newcomers', 'bible'].indexOf(tab) < 0) tab = 'dashboard';
    state.ui.tab = tab;
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) {
      var on = b.getAttribute('data-tab') === tab;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    Array.prototype.forEach.call(document.querySelectorAll('.panel'), function (p) {
      var on = p.id === 'panel-' + tab;
      p.classList.toggle('is-active', on);
      p.hidden = !on;
    });
    save();
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ---------- modals ---------- */
  var formCtx = null;

  function closeModals() {
    document.getElementById('formModal').hidden = true;
    document.getElementById('backupModal').hidden = true;
    document.getElementById('formBody').innerHTML = '';
    formCtx = null;
  }

  function fieldHTML(f) {
    var req = f.required ? ' required' : '';
    var label = '<span>' + esc(f.label) + '</span>';
    if (f.type === 'select') {
      var opts = (f.options || []).map(function (o) {
        var v = (o && typeof o === 'object') ? o.value : o;
        var l = (o && typeof o === 'object') ? o.label : o;
        return '<option value="' + esc(v) + '"' + (String(v) === String(f.value == null ? '' : f.value) ? ' selected' : '') + '>' + esc(l) + '</option>';
      }).join('');
      return '<label>' + label + '<select data-name="' + f.name + '"' + req + '>' + opts + '</select></label>';
    }
    if (f.type === 'textarea') {
      return '<label>' + label + '<textarea data-name="' + f.name + '" rows="' + (f.rows || 3) + '" placeholder="' + esc(f.placeholder || '') + '"' + req + '>' + esc(f.value || '') + '</textarea></label>';
    }
    return '<label>' + label + '<input type="' + (f.type || 'text') + '" data-name="' + f.name + '" value="' + esc(f.value == null ? '' : f.value) + '" placeholder="' + esc(f.placeholder || '') + '"' + req + '></label>';
  }

  function openForm(cfg) {
    formCtx = cfg;
    var body = document.getElementById('formBody');
    body.innerHTML =
      '<header class="modal-head"><h3>' + esc(cfg.title) + '</h3>' +
      '<button class="icon-close" type="button" data-act="close-modal" aria-label="닫기">✕</button></header>' +
      (cfg.desc ? '<p class="modal-desc">' + esc(cfg.desc) + '</p>' : '') +
      '<form id="genForm" class="modal-form" autocomplete="off">' +
      cfg.fields.map(fieldHTML).join('') +
      '<div class="modal-actions"><button class="btn-primary" type="submit">' + esc(cfg.submit || '저장') + '</button>' +
      '<button class="btn-ghost" type="button" data-act="close-modal">취소</button></div>' +
      '</form>';
    document.getElementById('formModal').hidden = false;
    var first = body.querySelector('input,select,textarea');
    if (first) setTimeout(function () { try { first.focus(); } catch (e) {} }, 60);
  }

  function submitForm(form) {
    if (!formCtx) return;
    var vals = {};
    Array.prototype.forEach.call(form.querySelectorAll('[data-name]'), function (el) {
      vals[el.getAttribute('data-name')] = el.value.trim();
    });
    for (var i = 0; i < formCtx.fields.length; i++) {
      var f = formCtx.fields[i];
      if (f.required && !vals[f.name]) {
        toast(f.label + '을(를) 입력해 주세요.');
        var el = form.querySelector('[data-name="' + f.name + '"]');
        if (el) el.focus();
        return;
      }
    }
    try {
      formCtx.onSubmit(vals);
      closeModals();
    } catch (err) {
      toast('저장 중 문제가 생겼습니다: ' + (err && err.message ? err.message : err));
    }
  }

  function memberOptions() {
    if (!state.members.length) return null;
    return state.members.map(function (m) { return { value: m.id, label: m.name + ' · ' + m.g }; });
  }

  /* ---------- actions: groups ---------- */
  function setMemberStatus(id, st) {
    var m = state.members.filter(function (x) { return x.id === id; })[0];
    if (!m || ATT_ST.indexOf(st) < 0) return;
    m.st = st;
    save();
    renderAll();
  }

  function openPrayerForm() {
    var opts = memberOptions();
    if (!opts) { toast('먼저 목원을 등록해 주세요.'); return; }
    openForm({
      title: '기도제목 추가',
      fields: [
        { name: 'member', label: '목원', type: 'select', options: opts, value: opts[0].value, required: true },
        { name: 'text', label: '기도제목', type: 'textarea', rows: 3, required: true, placeholder: '예: 어머니 무릎 수술 후 빠른 회복을 위해' }
      ],
      submit: '기도제목 추가',
      onSubmit: function (v) {
        var m = state.members.filter(function (x) { return x.id === v.member; })[0];
        if (!m) return;
        state.prayers.unshift({ id: uid(), member: m.name, group: m.g, text: v.text, done: false });
        save(); renderAll(); toast('기도제목을 추가했습니다.');
      }
    });
  }

  function openVisitForm() {
    var opts = memberOptions();
    if (!opts) { toast('먼저 목원을 등록해 주세요.'); return; }
    openForm({
      title: '심방 기록',
      fields: [
        { name: 'member', label: '목원', type: 'select', options: opts, value: opts[0].value, required: true },
        { name: 'date', label: '심방 날짜', type: 'date', value: todayISO(), required: true },
        { name: 'note', label: '심방 내용', type: 'textarea', rows: 3, required: true, placeholder: '예: 감기 몸살로 결석하여 전화 심방 및 기도' }
      ],
      submit: '기록 저장',
      onSubmit: function (v) {
        var m = state.members.filter(function (x) { return x.id === v.member; })[0];
        if (!m) return;
        state.visits.unshift({ id: uid(), member: m.name, group: m.g, date: v.date, note: v.note });
        save(); renderAll(); toast('심방 기록을 저장했습니다.');
      }
    });
  }

  function openMemberForm() {
    openForm({
      title: '목원 추가',
      fields: [
        { name: 'g', label: '목장', type: 'select', options: state.groups, value: state.ui.group !== '전체' ? state.ui.group : state.groups[0], required: true },
        { name: 'name', label: '이름 (직분 포함)', type: 'text', required: true, placeholder: '예: 김믿음 집사' },
        { name: 'role', label: '역할', type: 'select', options: [{ value: '', label: '일반 목원' }, { value: '목자', label: '목자' }], value: '' },
        { name: 'st', label: '이번 주 출석', type: 'select', options: ATT_ST, value: '출석' }
      ],
      submit: '목원 추가',
      onSubmit: function (v) {
        state.members.push({ id: uid(), name: v.name, g: v.g, st: v.st, role: v.role });
        save(); renderAll(); toast(v.name + ' 님을 추가했습니다.');
      }
    });
  }

  function addGroup() {
    openForm({
      title: '목장 추가',
      fields: [{ name: 'name', label: '목장 이름', type: 'text', required: true, placeholder: '예: 청년2목장' }],
      submit: '목장 추가',
      onSubmit: function (v) {
        if (state.groups.indexOf(v.name) >= 0) { toast('이미 있는 목장입니다.'); return; }
        state.groups.push(v.name);
        state.ui.group = v.name;
        save(); renderAll(); toast(v.name + '을(를) 추가했습니다.');
      }
    });
  }

  /* ---------- actions: serving ---------- */
  function cycleServe(id) {
    var s = state.serving.filter(function (x) { return x.id === id; })[0];
    if (!s) return;
    var i = SERVE_ST.indexOf(s.st);
    s.st = SERVE_ST[(i + 1) % SERVE_ST.length];
    save(); renderAll();
  }

  function openServeForm() {
    var sundays = serveWeeks().filter(function (d) { return d >= todayISO(); });
    if (!sundays.length) sundays = upcomingSundays(4);
    openForm({
      title: '새 봉사 배정',
      fields: [
        { name: 'date', label: '주일', type: 'select', options: sundays.map(function (d) { return { value: d, label: weekLabel(d) }; }), value: state.ui.serveWeek !== 'all' ? state.ui.serveWeek : sundays[0], required: true },
        { name: 'dept', label: '부서', type: 'select', options: DEPTS, value: state.ui.serveDept !== 'all' ? state.ui.serveDept : DEPTS[0], required: true },
        { name: 'role', label: '역할', type: 'text', required: true, placeholder: '예: 본당 안내 2팀' },
        { name: 'name', label: '담당자', type: 'text', required: true, placeholder: '예: 한지민 성도' },
        { name: 'st', label: '상태', type: 'select', options: SERVE_ST, value: '대기' }
      ],
      submit: '배정 추가',
      onSubmit: function (v) {
        state.serving.push({ id: uid(), date: v.date, dept: v.dept, role: v.role, name: v.name, st: v.st });
        save(); renderAll(); toast('봉사 배정을 추가했습니다.');
      }
    });
  }

  /* ---------- actions: newcomers ---------- */
  function toggleNcWeek(id, idx) {
    var n = state.newcomers.filter(function (x) { return x.id === id; })[0];
    if (!n) return;
    n.weeks[idx] = !n.weeks[idx];
    save();
    renderAll();
    if (doneWeeks(n) === 5) toast(n.name + ' 님이 5주 양육을 수료했습니다 🎉');
  }

  function openNewcomerForm() {
    openForm({
      title: '새가족 등록',
      fields: [
        { name: 'name', label: '이름 (직분 포함)', type: 'text', required: true, placeholder: '예: 한지우 성도' },
        { name: 'date', label: '등록일', type: 'date', value: todayISO(), required: true },
        { name: 'barnabas', label: '바나바 (인도자)', type: 'text', placeholder: '예: 이수진 권사' },
        { name: 'phone', label: '연락처 (가상 번호 사용)', type: 'tel', placeholder: '010-0000-0000' }
      ],
      submit: '새가족 등록',
      onSubmit: function (v) {
        state.newcomers.push({ id: uid(), name: v.name, date: v.date, barnabas: v.barnabas, phone: v.phone, weeks: [false, false, false, false, false] });
        save(); renderAll(); toast(v.name + ' 님을 등록했습니다.');
      }
    });
  }

  /* ---------- actions: bible / qt ---------- */
  function toggleBook(name) {
    if (!BOOK_MAP[name]) return;
    var i = state.bible.done.indexOf(name);
    if (i >= 0) state.bible.done.splice(i, 1);
    else state.bible.done.push(name);
    save();
    renderAll();
  }

  function openQTForm() {
    openForm({
      title: '묵상 쓰기',
      fields: [
        { name: 'author', label: '작성자', type: 'text', required: true, placeholder: '예: 김믿음 집사' },
        { name: 'date', label: '날짜', type: 'date', value: todayISO(), required: true },
        { name: 'passage', label: '성경 본문', type: 'text', required: true, placeholder: '예: 빌립보서 4:6-7' },
        { name: 'text', label: '묵상 나눔', type: 'textarea', rows: 4, required: true, placeholder: '오늘 말씀에서 붙드신 한 문장과 나눔을 적어 주세요.' }
      ],
      submit: '묵상 저장',
      onSubmit: function (v) {
        state.qt.unshift({ id: uid(), author: v.author, date: v.date, passage: v.passage, text: v.text, amen: 0 });
        save(); renderAll(); toast('묵상을 저장했습니다.');
      }
    });
  }

  /* ---------- backup ---------- */
  function openBackup() {
    document.getElementById('importText').value = '';
    document.getElementById('backupModal').hidden = false;
  }

  function normalizeJSON(text) {
    return String(text)
      .replace(/^\uFEFF/, '')
      .replace(/[\u2018\u2019\u201A\u201B\u2032]/g, "'")
      .replace(/[\u201C\u201D\u201E\u201F\u2033]/g, '"')
      .replace(/\u00A0/g, ' ')
      .replace(/\u200B/g, '');
  }

  function exportJSON() {
    var data = JSON.stringify(state, null, 2);
    try {
      var blob = new Blob([data], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'CPC_사역허브_백업_' + todayISO() + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      toast('백업 파일을 내려받았습니다.');
    } catch (err) {
      document.getElementById('importText').value = data;
      toast('내려받기가 막혀 JSON을 아래 칸에 담았습니다. 복사해 보관해 주세요.');
    }
  }

  function copyJSON() {
    var data = JSON.stringify(state, null, 2);
    var ta = document.getElementById('importText');
    ta.value = data;
    var done = function () { toast('백업 JSON을 복사했습니다.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(data).then(done).catch(function () { ta.select(); toast('아래 칸의 JSON을 길게 눌러 복사해 주세요.'); });
    } else {
      ta.select();
      toast('아래 칸의 JSON을 길게 눌러 복사해 주세요.');
    }
  }

  function importFromText() {
    var raw = document.getElementById('importText').value;
    if (!raw || !raw.trim()) { toast('붙여넣은 JSON이 없습니다.'); return; }
    var obj;
    try {
      obj = JSON.parse(normalizeJSON(raw));
    } catch (err) {
      toast('복원 실패: JSON 형식이 올바르지 않습니다.');
      return;
    }
    if (!obj || typeof obj !== 'object' || !(obj.members || obj.serving || obj.newcomers || obj.bible || obj.qt)) {
      toast('복원 실패: 사역 허브 백업 파일이 아닙니다.');
      return;
    }
    if (!confirm('지금 기기에 저장된 내용을 백업 파일 내용으로 바꿉니다. 계속할까요?')) return;
    state = normalizeState(obj);
    save();
    restoreTab();
    closeModals();
    toast('백업을 복원했습니다.');
  }

  function resetSample() {
    if (!confirm('모든 입력이 지워지고 샘플 데이터로 돌아갑니다. 계속할까요?\n(필요하면 먼저 백업/복원에서 JSON을 내려받아 두세요.)')) return;
    state = seedState();
    save();
    restoreTab();
    toast('샘플 데이터로 초기화했습니다.');
  }

  function restoreTab() {
    var tab = state.ui.tab || 'dashboard';
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) {
      var on = b.getAttribute('data-tab') === tab;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    Array.prototype.forEach.call(document.querySelectorAll('.panel'), function (p) {
      var on = p.id === 'panel-' + tab;
      p.classList.toggle('is-active', on);
      p.hidden = !on;
    });
    renderAll();
  }

  function doPrint() {
    var sub = document.getElementById('printSub');
    if (sub) sub.textContent = currentWeekLabel() + ' · ' + todayKorean() + ' 기준';
    window.print();
  }

  function reloadApp() {
    location.replace(location.pathname + '?v=20261203g&r=' + Date.now());
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el) return;
    var act = el.getAttribute('data-act');

    switch (act) {
      case 'tab': setTab(el.getAttribute('data-tab')); break;
      case 'gfilter':
        state.ui.group = el.getAttribute('data-group');
        save(); renderGroupChips(); renderMembers(); renderPrayers(); renderVisits();
        break;
      case 'mstatus': setMemberStatus(el.getAttribute('data-id'), el.getAttribute('data-st')); break;
      case 'add-member': openMemberForm(); break;
      case 'add-group': addGroup(); break;
      case 'add-prayer': openPrayerForm(); break;
      case 'add-visit': openVisitForm(); break;
      case 'prayer-toggle':
        (function () {
          var p = state.prayers.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0];
          if (!p) return;
          p.done = !p.done;
          save(); renderPrayers();
        })();
        break;
      case 'prayer-del':
        if (confirm('이 기도제목을 삭제할까요?')) {
          var pid = el.getAttribute('data-id');
          state.prayers = state.prayers.filter(function (x) { return x.id !== pid; });
          save(); renderPrayers(); toast('기도제목을 삭제했습니다.');
        }
        break;
      case 'serve-status': cycleServe(el.getAttribute('data-id')); break;
      case 'serve-del':
        if (confirm('이 봉사 배정을 삭제할까요?')) {
          var sid = el.getAttribute('data-id');
          state.serving = state.serving.filter(function (x) { return x.id !== sid; });
          save(); renderServing(); toast('봉사 배정을 삭제했습니다.');
        }
        break;
      case 'add-serve': openServeForm(); break;
      case 'ncfilter':
        state.ui.ncFilter = el.getAttribute('data-filter');
        save(); renderNewcomers();
        break;
      case 'nc-week': toggleNcWeek(el.getAttribute('data-id'), Number(el.getAttribute('data-i'))); break;
      case 'nc-del':
        if (confirm('이 새가족 기록을 삭제할까요?')) {
          var nid = el.getAttribute('data-id');
          state.newcomers = state.newcomers.filter(function (x) { return x.id !== nid; });
          save(); renderNewcomers(); toast('새가족 기록을 삭제했습니다.');
        }
        break;
      case 'add-nc': openNewcomerForm(); break;
      case 'bmode':
        state.ui.bibleMode = el.getAttribute('data-mode');
        save(); renderBible(); renderKPI();
        break;
      case 'book': toggleBook(el.getAttribute('data-book')); break;
      case 'amen':
        (function () {
          var q = state.qt.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0];
          if (!q) return;
          q.amen = (q.amen || 0) + 1;
          save(); renderQT();
        })();
        break;
      case 'qt-del':
        if (confirm('이 묵상 기록을 삭제할까요?')) {
          var qid = el.getAttribute('data-id');
          state.qt = state.qt.filter(function (x) { return x.id !== qid; });
          save(); renderQT(); toast('묵상을 삭제했습니다.');
        }
        break;
      case 'add-qt': openQTForm(); break;
      case 'urgent':
        if (el.getAttribute('data-week')) state.ui.serveWeek = el.getAttribute('data-week');
        if (el.getAttribute('data-dept')) state.ui.serveDept = el.getAttribute('data-dept');
        if (el.getAttribute('data-group')) state.ui.group = el.getAttribute('data-group');
        setTab(el.getAttribute('data-tab'));
        break;
      case 'close-modal': closeModals(); break;
      case 'open-backup': openBackup(); break;
      case 'reset': resetSample(); break;
      case 'print': doPrint(); break;
      case 'reload': reloadApp(); break;
    }
  });

  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el.id === 'serveWeek') { state.ui.serveWeek = el.value; save(); renderServing(); }
    if (el.id === 'serveDept') { state.ui.serveDept = el.value; save(); renderServing(); }
  });

  document.addEventListener('submit', function (e) {
    if (e.target && e.target.id === 'genForm') {
      e.preventDefault();
      submitForm(e.target);
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      var fm = document.getElementById('formModal');
      var bm = document.getElementById('backupModal');
      if (fm && !fm.hidden) closeModals();
      else if (bm && !bm.hidden) closeModals();
    }
  });

  document.getElementById('formModal').addEventListener('click', function (e) {
    if (e.target === this) closeModals();
  });
  document.getElementById('backupModal').addEventListener('click', function (e) {
    if (e.target === this) closeModals();
  });

  document.getElementById('btnExport').addEventListener('click', exportJSON);
  document.getElementById('btnCopy').addEventListener('click', copyJSON);
  document.getElementById('btnImport').addEventListener('click', importFromText);
  document.getElementById('importFile').addEventListener('change', function () {
    var f = this.files && this.files[0];
    if (!f) return;
    var reader = new FileReader();
    reader.onload = function () {
      document.getElementById('importText').value = String(reader.result || '');
      toast('파일을 읽었습니다. “복원하기”를 눌러 주세요.');
    };
    reader.onerror = function () { toast('파일을 읽지 못했습니다.'); };
    reader.readAsText(f, 'utf-8');
    this.value = '';
  });

  var resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      renderGroupChart();
      renderBibleChart();
    }, 160);
  });

  /* ---------- init ---------- */
  load();
  try {
    var deep = new URLSearchParams(location.search).get('tab');
    if (deep && ['dashboard', 'groups', 'serving', 'newcomers', 'bible'].indexOf(deep) >= 0) state.ui.tab = deep;
  } catch (e) {}
  restoreTab();
  save();

})();
