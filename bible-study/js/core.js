/* ============================================================
   성경공부 · 교재 스튜디오 — core (상태·저장·공용 도구·서재 데이터)
   ============================================================ */
(function () {
  'use strict';

  var BS = window.BS = window.BS || {};
  BS.CATALOG_URL = 'books-catalog.json?v=20261206h';
  BS.LS_KEY = 'cpc.bibleStudio.v1';
  BS.SEED_MARK = 'cpc.bibleStudio.seeded';

  /* ---------------- 공용 도구 ---------------- */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  BS.esc = esc;

  BS.num = function (n) { return String(n || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };

  BS.fmtSize = function (z) {
    if (!z) return '';
    var u = ['B', 'KB', 'MB', 'GB'], i = 0, n = Number(z);
    while (n >= 1024 && i < u.length - 1) { n /= 1024; i++; }
    var s = n >= 100 ? String(Math.round(n)) : n.toFixed(n >= 10 ? 0 : 1);
    return s.replace(/\.0$/, '') + ' ' + u[i];
  };

  /* 아이패드에서 붙여넣을 때 둥근따옴표·리터럴 \n 이 섞여도 읽히도록 */
  BS.fixText = function (s) {
    if (s == null) return '';
    return String(s)
      .replace(/\r\n?/g, '\n')
      .replace(/[\u201C\u201D\u201E\u2033\uFF02]/g, '"')
      .replace(/[\u2018\u2019\u201A\u2032\uFF07]/g, "'")
      .replace(/\\r\\n/g, '\n').replace(/\\n/g, '\n').replace(/\\t/g, '\t')
      .replace(/\\"/g, '"');
  };

  /* JSON 문자열은 \n 이스케이프를 살려야 하므로 따옴표만 바로잡는다 */
  BS.jsonFix = function (s) {
    return String(s == null ? '' : s)
      .replace(/[\u201C\u201D\u201E\u2033\uFF02]/g, '"')
      .replace(/[\u2018\u2019\u201A\u2032\uFF07]/g, "'");
  };

  BS.parseJSONish = function (raw) {
    var s = BS.jsonFix(raw).trim();
    s = s.replace(/^```[a-zA-Z]*\s*/, '').replace(/```\s*$/, '').trim();
    var a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a > 0 || (a === 0 && b > 0)) s = s.slice(a, b + 1);
    if (!s) throw new Error('붙여넣은 내용이 비어 있습니다.');
    var tries = [s, s.replace(/,\s*([}\]])/g, '$1')];
    tries.push(tries[1].replace(/([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)\s*:/g, '$1"$2":'));
    for (var i = 0; i < tries.length; i++) {
      try { return JSON.parse(tries[i]); } catch (e) { /* next */ }
    }
    throw new Error('JSON 형식을 읽지 못했습니다. { … } 전체를 붙여넣었는지 확인해 주세요.');
  };

  BS.toast = function (msg, kind) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.className = 'toast' + (kind ? ' ' + kind : '');
    el.hidden = false;
    clearTimeout(BS._toastT);
    BS._toastT = setTimeout(function () { el.hidden = true; }, 2600);
  };

  BS.busy = function (on) {
    var l = document.getElementById('loadline');
    if (l) l.hidden = !on;
  };

  /* ---------------- 모달 ---------------- */
  BS.modal = function (html, opts) {
    var root = document.getElementById('modal-root');
    root.innerHTML = '<div class="modal-bg" data-modal-bg="1"><div class="modal" role="dialog" aria-modal="true">' + html + '</div></div>';
    document.body.classList.add('is-locked');
    var bg = root.querySelector('[data-modal-bg]');
    bg.addEventListener('click', function (e) {
      if (e.target === bg && !(opts && opts.sticky)) BS.closeModal();
    });
  };
  BS.closeModal = function () {
    var root = document.getElementById('modal-root');
    if (root) root.innerHTML = '';
    document.body.classList.remove('is-locked');
  };

  /* ---------------- 상태 ---------------- */
  var S = BS.S = {
    tab: 'library',
    courses: [],
    activeCourseId: null,
    activeLesson: 1,
    refTarget: null,          // 서재에서 '＋ 교재'를 눌렀을 때 넣을 과 번호
    ui: {
      q: '', group: '전체', sub: '', book: '전체', page: 1,
      printMode: 'teacher', printScope: 'lesson'
    }
  };

  BS.uid = function () { return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };

  BS.blankLesson = function (no) {
    return {
      no: no, title: '', passage: '', memory: '', goals: [],
      intro: '', study: '', leader: '', share: '', prayer: '', refs: []
    };
  };

  BS.activeCourse = function () {
    for (var i = 0; i < S.courses.length; i++) if (S.courses[i].id === S.activeCourseId) return S.courses[i];
    return S.courses[0] || null;
  };

  BS.activeLessonObj = function () {
    var c = BS.activeCourse();
    if (!c) return null;
    for (var i = 0; i < c.lessons.length; i++) if (Number(c.lessons[i].no) === Number(S.activeLesson)) return c.lessons[i];
    return c.lessons[0] || null;
  };

  var saveTimer = null;
  BS.save = function (now) {
    clearTimeout(saveTimer);
    var run = function () {
      try {
        localStorage.setItem(BS.LS_KEY, JSON.stringify({
          v: 1, courses: S.courses, activeCourseId: S.activeCourseId, activeLesson: S.activeLesson
        }));
      } catch (e) { BS.toast('저장 공간이 부족합니다 — 백업을 받아 두세요.', 'err'); }
    };
    if (now) run(); else saveTimer = setTimeout(run, 250);
  };

  BS.load = function () {
    try {
      var raw = localStorage.getItem(BS.LS_KEY);
      if (!raw) return false;
      var d = JSON.parse(raw);
      if (!d || !d.courses || !d.courses.length) return false;
      S.courses = d.courses.map(function (c) {
        c.weeks = Number(c.weeks || (c.lessons || []).length || 4);
        c.lessons = (c.lessons || []).map(function (l, i) {
          var b = BS.blankLesson(i + 1);
          for (var k in b) if (!(k in l)) l[k] = b[k];
          if (!Array.isArray(l.goals)) l.goals = String(l.goals || '').split('\n').filter(Boolean);
          if (!Array.isArray(l.refs)) l.refs = [];
          return l;
        });
        return c;
      });
      S.activeCourseId = d.activeCourseId || S.courses[0].id;
      S.activeLesson = d.activeLesson || 1;
      return true;
    } catch (e) { return false; }
  };

  /* ---------------- 서재(카탈로그) ---------------- */
  BS.CAT = null;
  BS.IDX = null;

  BS.loadCatalog = function () {
    BS.busy(true);
    return fetch(BS.CATALOG_URL, { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) {
        BS.CAT = d;
        var books = d.books || [];
        var idx = new Array(books.length);
        for (var i = 0; i < books.length; i++) {
          var e = books[i];
          idx[i] = ((e.t || '') + ' ' + (e.s || '') + ' ' + (e.a || '') + ' ' + (e.b || '') + ' ' + (e.g || '') + ' ' + (e.p || '')).toLowerCase();
        }
        BS.IDX = idx;
        BS.busy(false);
        var sub = document.getElementById('brand-sub');
        if (sub) sub.textContent = '원드라이브 서재 ' + BS.num(books.length) + '권 · 4개 폴더';
        var fc = document.getElementById('foot-count');
        if (fc) fc.textContent = '도서 색인 ' + BS.num(books.length) + '권';
        return d;
      })
      .catch(function (e) {
        BS.busy(false);
        BS.toast('도서 목록을 불러오지 못했습니다 — ' + e.message, 'err');
        throw e;
      });
  };

  BS.groupCounts = function () {
    var out = {}, g = (BS.CAT && BS.CAT.groups) || [];
    g.forEach(function (x) { out[x.g] = x.n; });
    return out;
  };

  BS.bookUrl = function (e) {
    var u = e.u;
    if (!u && BS.CAT) {
      for (var i = 0; i < BS.CAT.groups.length; i++) if (BS.CAT.groups[i].g === e.g) u = BS.CAT.groups[i].u;
    }
    return u || 'https://onedrive.live.com';
  };

  BS.bookPath = function (e) {
    if (e.p) return e.g + '/' + e.p;
    return e.g + '/' + (e.s ? e.s + '/' : '') + e.t + '.' + (e.x || 'pdf');
  };

  /* 서재에서 한 권을 현재 과에 참고도서로 추가 */
  BS.addRef = function (book) {
    var c = BS.activeCourse();
    if (!c) { BS.toast('먼저 과정을 만들어 주세요.', 'err'); return; }
    var no = S.refTarget || S.activeLesson;
    var lesson = null;
    for (var i = 0; i < c.lessons.length; i++) if (Number(c.lessons[i].no) === Number(no)) lesson = c.lessons[i];
    if (!lesson) lesson = c.lessons[0];
    lesson.refs = lesson.refs || [];
    for (var j = 0; j < lesson.refs.length; j++) {
      if (lesson.refs[j].t === book.t && lesson.refs[j].g === book.g) {
        BS.toast('이미 ' + no + '과에 들어 있습니다.');
        return;
      }
    }
    lesson.refs.push({ t: book.t, g: book.g, s: book.s || '', p: book.p || '', u: BS.bookUrl(book), x: book.x || '', z: book.z || 0 });
    S.refTarget = null;
    BS.save(true);
    BS.toast(no + '과 참고도서에 담았습니다 · ' + book.t.slice(0, 22) + (book.t.length > 22 ? '…' : ''), 'ok');
    if (BS.studio && BS.studio.render) BS.studio.render();
    var hint = document.getElementById('lib-hint');
    if (hint) hint.textContent = no + '과 참고도서 ' + lesson.refs.length + '권 · ＋ 를 누르면 계속 담깁니다';
  };

  /* ---------------- 과정 만들기 ---------------- */
  BS.newCourse = function (name, target, weeks, desc) {
    weeks = Math.max(1, Math.min(52, Number(weeks) || 4));
    var lessons = [];
    for (var i = 1; i <= weeks; i++) lessons.push(BS.blankLesson(i));
    var c = { id: BS.uid(), name: name || '새 성경공부 과정', target: target || '', weeks: weeks, desc: desc || '', lessons: lessons };
    S.courses.push(c);
    S.activeCourseId = c.id;
    S.activeLesson = 1;
    BS.save(true);
    return c;
  };

  /* ---------------- 첫 실행 표본 과정 ---------------- */
  BS.seedCourses = function () {
    if (S.courses.length) return;
    var c = {
      id: 'seed-' + BS.uid(),
      name: '이사야 핵심 4주 성경공부',
      target: '장년 · 늘푸른 대학',
      weeks: 4,
      desc: '이사야 40~53장을 따라가며 “위로하라, 내 백성아”로 시작해 고난의 종 노래에서 복음의 완성을 봅니다. 매주 한 과씩, 말씀 관찰 → 해석 → 삶의 적용으로 진행합니다.',
      lessons: []
    };
    var L1 = BS.blankLesson(1);
    L1.title = '위로하라, 내 백성아 (이사야 40:1–11)';
    L1.passage = '이사야 40:1–11';
    L1.memory = '외치는 자의 소리여 이르되 너희는 광야에서 여호와의 길을 예비하라 (이사야 40:3)';
    L1.goals = [
      '바벨론 포로기 백성에게 주신 위로의 말씀을 이해한다',
      '“여호와의 길을 예비하라”는 소리가 오늘 우리에게 무엇인지 나눈다',
      '광야 같은 삶에서 하나님의 임재를 신뢰하는 결단을 세운다'
    ];
    L1.intro = '오래 기다린 편지 한 통을 받았던 때가 있습니까? 마음이 다 닳아 없어질 것 같던 자리에서 “괜찮다”는 한마디가 얼마나 컸는지 떠올려 봅시다. 이사야 40장은 39장의 심판 경고 바로 뒤에 놓인, 전혀 다른 온도의 노래입니다.';
    L1.study = '1. 40:1–2에서 “위로하라”가 두 번 반복되는 이유는 무엇일까요? 백성의 죄와 그에 대한 하나님의 응답을 함께 살펴봅시다.\n2. 40:3–5의 “광야”, “사막”, “곧은 길”은 어떤 이미지입니까? 마태복음 3:3과 비교해 보세요.\n3. 40:6–8에서 사람의 “모든 육체”는 풀과 같습니다. 그렇다면 남는 것은 무엇입니까?\n4. 40:9–11에서 목자와 양의 이미지를 찾아보고, 그 목자가 누구를 가리키는지 생각해 봅시다.';
    L1.leader = '이사야 40장은 1장의 고발(“내가 기른 자식들이 나를 배반하였도다”)과 정확히 대칭을 이룹니다. 1–2절의 “위로”는 감정적 위로가 아니라 심판이 끝났다는 법적 선언입니다(“전쟁이 끝났다”, 이중의 형벌이 돌려받았다). 3–5절의 길 닦기는 고대 왕의 순행 준비 예식입니다. 즉 하나님께서 친히 포로의 땅으로 오십니다. 6–8절의 풀과 꽃은 인간의 무상함이 아니라, 하나님의 말씀만이 남는다는 대비입니다(벧전 1:24–25). 9절의 “시온아”는 좋은 소식을 전하는 여인을 상징합니다. 10절의 “팔”은 심판이 아니라 이제 구원의 팔입니다. 11절의 목자 이미지는 요한복음 10장의 선한 목자로 이어집니다.\n\n참고 포인트: ‘여호와의 영광’(5절)은 요한복음 1:14에서 육신이 되신 말씀으로 성취됩니다. 오늘 우리가 기다리는 것도 같은 영광입니다.';
    L1.share = '1. 지금 내 삶의 “광야”는 어디입니까? 그 자리에서 어떤 길을 예비하라고 하실까요?\n2. 이사야 40:8처럼 “영원히 서는” 하나님의 말씀에 기대기 위해서 이번 주에 무엇을 바꾸겠습니까?\n3. 이 위로를 꼭 전해야 할 사람 한 명을 떠올려 보고, 어떻게 전할지 나눠 봅시다.';
    L1.prayer = '위로의 하나님, 무너진 자리에서도 말씀으로 우리를 세우시니 감사합니다. 광야 같은 이 주간에도 주님이 길을 예비하심을 믿게 하시고, 이 위로를 사람들에게 넉넉히 전하는 한 주가 되게 하소서. 예수님의 이름으로 기도합니다. 아멘.';
    c.lessons.push(L1);

    var L2 = BS.blankLesson(2);
    L2.title = '독수리의 날개를 치는 새 힘 (이사야 40:27–31)';
    L2.passage = '이사야 40:27–31';
    L2.memory = '오직 여호와를 앙망하는 자는 새 힘을 얻으리니 독수리가 날개를 치는 듯이 올라가며 (이사야 40:31)';
    L2.goals = [
      '하나님을 “내 길이 여호와께 숨겨졌다”고 원망했던 이스라엘의 태도를 살핀다',
      '피곤의 자리에서 앙망으로 부르는 삶을 배운다',
      '한 주간의 지침을 함께 나눈다'
    ];
    L2.intro = '이사야 40장은 위로로 시작해 마지막에 지독하게 솔직한 원망을 담습니다(27절). 우리도 그 화법을 배우지 않아도 잘 합니다. 하나님은 그 말을 들어주시고, 27–31절로 답하십니다.';
    L2.study = '1. 27절에서 백성이 하나님께 어떤 의문을 제기합니까? 그 의문이 나올 수밖에 없던 상황이 무엇이었을까요?\n2. 28절은 그 의문에 어떻게 답합니까? “피곤하지 아니하며”, “총명이 길이 가늠할 수 없”다는 의미를 찾아보세요.\n3. 30절에 “청년도” 세 번 나옵니다. 왜 하나님은 강한 자들의 한계부터 말씀하실까요?\n4. 31절의 네 가지 동작 — 앙망, 새 힘, 올라감, 걸음 — 을 나누어 살펴봅시다.';
    L2.leader = '27절의 원망은 “나의 길이 여호와께 숨겨졌고, 나의 정당함이 치우쳐서 하나님의 눈을 벗어났다”쯤의 표현입니다. 곧 “하나님이 나를 보지 않으신다”는 탄식입니다.\n28절의 답은 위로만이 아니라 계시입니다. “영원하신 하나님의 창조주”가 피곤하지 않으십니다. 30–31절의 대비가 핵심입니다: 강한 청년도 지치지만, 앙망하는 자에게는 하나님이 힘을 주십니다.\n31절 “날개를 치는 듯이”의 이미지는 고대 근동의 독수리 문양(올라가는 존재, 자기 힘이 아닌 바람을 타는 존재)에서 왔습니다. 힘을 “내는” 것이 아니라 “얻는” 것입니다. 이는 신약의 “은혜”와 정확히 같은 문법입니다.\n\n참고 포인트: 31절은 설교에서 자주 오해됩니다. “독수리”가 되는 것이 목표가 아니라, 여호와를 앙망한 자가 결국 축복의 마지막에 이른다는 것입니다.';
    L2.share = '1. 내가 최근에 하나님께 “숨겨지셨나요?”라고 물었던 자리는 무엇이었습니까?\n2. 이번 주에 앙망의 시간(말씀·기도)을 어느 자리에 놓겠습니까?\n3. 우리 소그룹에서 서로의 피곤을 대신 들어줄 방법을 하나 정합시다.';
    L2.prayer = '창조주 하나님, 우리가 지칠 때에도 주님은 결코 지치지 않으십니다. 이번 주도 주를 앙망하게 하시고, 그리하여 우리 가정과 교회에 새 힘을 주소서. 아멘.';
    c.lessons.push(L2);

    var L3 = BS.blankLesson(3);
    L3.title = '고난의 종, 참된 정의 (이사야 42:1–9)';
    L3.passage = '이사야 42:1–9';
    L3.memory = '상한 갈대를 꺾지 아니하며 꺼져가는 등불을 끄지 아니하고 (이사야 42:3)';
    L3.goals = ['종의 노래 첫 번째를 읽는다', '하나님의 정의가 세상의 정의와 어떻게 다른지 살핀다'];
    c.lessons.push(L3);

    var L4 = BS.blankLesson(4);
    L4.title = '내 백성의 죄악을 위하여 찔린 자 (이사야 52:13–53:12)';
    L4.passage = '이사야 52:13–53:12';
    L4.memory = '그가 찔림은 우리의 허물을 인함이요 그가 상함은 우리의 죄악을 인함이라 (이사야 53:5)';
    L4.goals = ['고난의 종 노래 네 번째를 통해 대속을 깨닫는다', '십자가 예배로 이끌린다'];
    c.lessons.push(L4);

    S.courses = [c];
    S.activeCourseId = c.id;
    S.activeLesson = 1;
  };

  /* 카탈로그가 준비된 뒤 표본 과정의 참고도서를 실제 도서로 채운다 */
  BS.seedRefs = function () {
    var c = BS.activeCourse();
    if (!c || String(c.id).indexOf('seed') !== 0) return;
    var marker = localStorage.getItem(BS.SEED_MARK);
    if (marker) return;
    var picks = [];
    var want = ['이사야', '성경신학', '주석'];
    var books = (BS.CAT && BS.CAT.books) || [];
    for (var w = 0; w < want.length && picks.length < 4; w++) {
      for (var i = 0; i < books.length && picks.length < 4; i++) {
        var b = books[i];
        if (picks.indexOf(b) !== -1) continue;
        if (b.t.indexOf(want[w]) === -1) continue;
        if (b.t.length > 70) continue;
        if (picks.filter(function (x) { return x.g === b.g; }).length > 2) continue;
        picks.push(b);
      }
    }
    if (!picks.length) return;
    var lsn = c.lessons[0];
    lsn.refs = picks.map(function (b) {
      return { t: b.t, g: b.g, s: b.s || '', p: b.p || '', u: BS.bookUrl(b), x: b.x || '', z: b.z || 0 };
    });
    var l2 = c.lessons[1];
    if (l2 && picks[0]) l2.refs = [{ t: picks[0].t, g: picks[0].g, s: picks[0].s || '', p: picks[0].p || '', u: BS.bookUrl(picks[0]), x: picks[0].x || '', z: picks[0].z || 0 }];
    localStorage.setItem(BS.SEED_MARK, '1');
    BS.save(true);
  };

  /* ---------------- 탭 / 렌더 ---------------- */
  BS.setTab = function (name) {
    S.tab = name;
    var tabs = document.querySelectorAll('.tab');
    for (var i = 0; i < tabs.length; i++) {
      var on = tabs[i].getAttribute('data-tab') === name;
      tabs[i].classList.toggle('is-on', on);
      tabs[i].setAttribute('aria-selected', on ? 'true' : 'false');
    }
    ['library', 'studio', 'print'].forEach(function (t) {
      var el = document.getElementById('tab-' + t);
      if (el) el.hidden = (t !== name);
    });
    BS.render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  BS.render = function () {
    if (S.tab === 'library' && BS.library) BS.library.render();
    if (S.tab === 'studio' && BS.studio) BS.studio.render();
    if (S.tab === 'print' && BS.print) BS.print.render();
  };

  /* ---------------- 백업 / 복원 ---------------- */
  BS.backup = function () {
    var data = {
      app: '성경공부 · 교재 스튜디오', v: 1, savedAt: new Date().toISOString(),
      courses: S.courses
    };
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '성경공부_교재_백업_' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    BS.toast('백업 파일을 저장했습니다.', 'ok');
  };

  BS.restoreDialog = function () {
    BS.modal(
      '<h3>💾 과정 불러오기</h3>' +
      '<p class="hint" style="margin-bottom:10px">백업한 JSON 파일을 고르거나, ChatGPT 등에서 받은 JSON을 그대로 붙여넣으세요. 둥근따옴표(“ ”)와 \\n 표기는 자동으로 바로잡습니다.</p>' +
      '<div class="field"><label class="fl" for="rs-file">JSON 파일</label><input type="file" id="rs-file" accept=".json,application/json"></div>' +
      '<div class="field"><label class="fl" for="rs-text">또는 붙여넣기</label><textarea id="rs-text" class="pastebox" rows="7" placeholder=\'{"courses":[…]}\'></textarea></div>' +
      '<div class="row"><button type="button" class="btn" data-act="modal-close">취소</button>' +
      '<button type="button" class="btn btn-primary" data-act="restore-apply">불러오기</button></div>',
      { sticky: true }
    );
    var file = document.getElementById('rs-file');
    file.addEventListener('change', function () {
      var f = file.files && file.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () { document.getElementById('rs-text').value = String(rd.result || ''); };
      rd.readAsText(f, 'utf-8');
    });
  };

  BS.applyRestore = function () {
    var ta = document.getElementById('rs-text');
    if (!ta || !ta.value.trim()) { BS.toast('불러올 JSON이 없습니다.', 'err'); return; }
    var d;
    try { d = BS.parseJSONish(ta.value); }
    catch (e) { BS.toast(e.message, 'err'); return; }
    var courses = d.courses || (Array.isArray(d) ? d : (d.name ? [d] : null));
    if (!courses || !courses.length) { BS.toast('과정 목록을 찾지 못했습니다.', 'err'); return; }
    courses = courses.map(function (c) {
      var n = { id: c.id || BS.uid(), name: c.name || '불러온 과정', target: c.target || '', weeks: Number(c.weeks || (c.lessons || []).length || 4), desc: c.desc || '', lessons: [] };
      var lessons = c.lessons || [];
      for (var i = 0; i < n.weeks; i++) {
        var src = lessons[i] || {};
        var l = BS.blankLesson(i + 1);
        l.title = src.title || '';
        l.passage = src.passage || '';
        l.memory = src.memory || '';
        l.goals = Array.isArray(src.goals) ? src.goals : String(src.goals || '').split('\n').filter(Boolean);
        l.intro = src.intro || ''; l.study = src.study || ''; l.leader = src.leader || '';
        l.share = src.share || ''; l.prayer = src.prayer || '';
        l.refs = Array.isArray(src.refs) ? src.refs.filter(function (r) { return r && r.t; }) : [];
        n.lessons.push(l);
      }
      return n;
    });
    S.courses = courses.concat(S.courses);
    S.activeCourseId = courses[0].id;
    S.activeLesson = 1;
    BS.save(true);
    BS.closeModal();
    BS.setTab('studio');
    BS.toast(courses.length + '개 과정을 불러왔습니다.', 'ok');
  };

  /* ---------------- 부팅 ---------------- */
  function boot() {
    BS.load();
    if (!S.courses.length) BS.seedCourses();

    document.addEventListener('click', function (e) {
      var t = e.target.closest('[data-act]');
      if (!t) return;
      var act = t.getAttribute('data-act');
      if (act === 'modal-close') { BS.closeModal(); }
      if (act === 'restore-apply') { BS.applyRestore(); }
      if (act === 'tab') { BS.setTab(t.getAttribute('data-tab-target')); }
    });

    document.querySelectorAll('.tab').forEach(function (b) {
      b.addEventListener('click', function () { BS.setTab(b.getAttribute('data-tab')); });
    });

    var bb = document.getElementById('btn-backup');
    if (bb) bb.addEventListener('click', BS.backup);
    var br = document.getElementById('btn-restore');
    if (br) br.addEventListener('click', BS.restoreDialog);

    BS.setTab('library');

    BS.loadCatalog().then(function () {
      BS.seedRefs();
      if (S.tab === 'library') BS.library.render();
      if (S.tab === 'studio') BS.studio.render();
      if (S.tab === 'print') BS.print.render();
    }).catch(function () {
      if (BS.library) BS.library.renderError();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
