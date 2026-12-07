/* ============================================================
   성경공부 · 교재 스튜디오 — core (상태·저장·공용 도구·서재 데이터)
   ============================================================ */
(function () {
  'use strict';

  var BS = window.BS = window.BS || {};
  BS.CATALOG_URL = 'books-catalog.json?v=20261207d';
  BS.LS_KEY = 'cpc.bibleStudio.v1';
  BS.BUILTIN_OV_KEY = 'cpc.bibleStudio.builtin.v1';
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

  /* ============================================================
     성경 66권 인식 — 제목 문자열 부분일치(예: ‘살아가는’ → ‘아가’)로
     엉뚱한 권의 책이 붙던 문제를 없애기 위한 토큰 단위 인식기
     ============================================================ */
  var CANON_SRC = [
    ['창세기', '창세기|창세|genesis|gen'],
    ['출애굽기', '출애굽기|출애굽|탈출기|exodus|exod|exo'],
    ['레위기', '레위기|레위|leviticus|lev'],
    ['민수기', '민수기|민수|numbers|num'],
    ['신명기', '신명기|신명|deuteronomy|deut|deu'],
    ['여호수아', '여호수아|수|joshua|josh|jos'],
    ['사사기', '사사기|삿|judges|judg|jdg'],
    ['룻기', '룻기|룻|ruth|rut'],
    ['사무엘상', '사무엘상|삼상|1사무엘|1samuel|1sam|1sa'],
    ['사무엘하', '사무엘하|삼하|2사무엘|2samuel|2sam|2sa'],
    ['열왕기상', '열왕기상|왕상|1열왕|1kings|1kgs|1kg'],
    ['열왕기하', '열왕기하|왕하|2열왕|2kings|2kgs|2kg'],
    ['역대상', '역대상|대상|1역대|1chronicles|1chron|1chr'],
    ['역대하', '역대하|대하|2역대|2chronicles|2chron|2chr'],
    ['에스라', '에스라|스|ezra|ezr'],
    ['느헤미야', '느헤미야|느|nehemiah|neh'],
    ['에스더', '에스더|에|esther|esth|est'],
    ['욥기', '욥기|욥|job'],
    ['시편', '시편|시|psalms|psalm|psa|ps'],
    ['잠언', '잠언|잠|proverbs|prov|pro'],
    ['전도서', '전도서|전도|전|ecclesiastes|eccl|ecc'],
    ['아가', '아가서|아가|songofsongs|songofsolomon|canticles|song'],
    ['이사야', '이사야|사|isaiah|isa'],
    ['예레미야', '예레미야|렘|jeremiah|jer'],
    ['예레미야애가', '예레미야애가|애가|애|lamentations|lam'],
    ['에스겔', '에스겔|겔|ezekiel|ezek|eze'],
    ['다니엘', '다니엘|단|daniel|dan'],
    ['호세아', '호세아|호|hosea|hos'],
    ['요엘', '요엘|욜|joel|joe'],
    ['아모스', '아모스|암|amos|amo'],
    ['오바댜', '오바댜|옵|obadiah|obad|oba'],
    ['요나', '요나|욘|jonah|jon'],
    ['미가', '미가|미|micah|mic'],
    ['나훔', '나훔|나|nahum|nah'],
    ['하박국', '하박국|합|habakkuk|hab'],
    ['스바냐', '스바냐|습|zephaniah|zeph|zep'],
    ['학개', '학개|학|haggai|hag'],
    ['스가랴', '스가랴|슥|zechariah|zech|zec'],
    ['말라기', '말라기|말|malachi|mal'],
    ['마태복음', '마태복음|마태|마|matthew|matt|mat|mt'],
    ['마가복음', '마가복음|마가|막|mark|mk'],
    ['누가복음', '누가복음|누가|눅|luke|luk|lk'],
    ['요한복음', '요한복음|요한|요|john|jhn|jn'],
    ['사도행전', '사도행전|행|acts|act'],
    ['로마서', '로마서|롬|romans|rom'],
    ['고린도전서', '고린도전서|고전|1고린도|1corinthians|1cor'],
    ['고린도후서', '고린도후서|고후|2고린도|2corinthians|2cor'],
    ['갈라디아서', '갈라디아서|갈라디아|갈|galatians|gal'],
    ['에베소서', '에베소서|에베소|엡|ephesians|eph'],
    ['빌립보서', '빌립보서|빌립보|빌|philippians|phil|php'],
    ['골로새서', '골로새서|골로새|골|colossians|col'],
    ['데살로니가전서', '데살로니가전서|살전|1데살로니가|1thessalonians|1thess|1th'],
    ['데살로니가후서', '데살로니가후서|살후|2데살로니가|2thessalonians|2thess|2th'],
    ['디모데전서', '디모데전서|딤전|1디모데|1timothy|1tim|1ti'],
    ['디모데후서', '디모데후서|딤후|2디모데|2timothy|2tim|2ti'],
    ['디도서', '디도서|딛|titus|tit'],
    ['빌레몬서', '빌레몬서|빌레몬|몬|philemon|phlm|phm'],
    ['히브리서', '히브리서|히브리|히|hebrews|heb'],
    ['야고보서', '야고보서|야고보|약|james|jas'],
    ['베드로전서', '베드로전서|벧전|1베드로|1peter|1pet|1pe'],
    ['베드로후서', '베드로후서|벧후|2베드로|2peter|2pet|2pe'],
    ['요한일서', '요한일서|요일|1요한|1john|1jn'],
    ['요한이서', '요한이서|요이|2요한|2john|2jn'],
    ['요한삼서', '요한삼서|요삼|3요한|3john|3jn'],
    ['유다서', '유다서|유다|유|jude|jud'],
    ['요한계시록', '요한계시록|계시록|계|revelation|rev']
  ];

  var CANON = [], ALIAS = {}, ALIAS_KEYS = [], ORDER = {};
  CANON_SRC.forEach(function (row, i) {
    CANON.push(row[0]);
    ORDER[row[0]] = i;
    row[1].split('|').forEach(function (a) {
      a = a.toLowerCase();
      if (!ALIAS[a]) ALIAS[a] = row[0];
      ALIAS_KEYS.push(a);
    });
  });
  ALIAS_KEYS.sort(function (a, b) { return b.length - a.length; });

  BS.CANON = CANON;
  BS.bookIndex = function (name) { return ORDER[name] == null ? 99 : ORDER[name]; };
  BS.isOldTestament = function (name) { return ORDER[name] < 39; };

  /* 한 제목 안에서 두 권을 함께 가리키는 표기들 */
  var COMBOS = [
    [/베드로\s*전\s*[·,.~\-–]?\s*후서?/g, ['베드로전서', '베드로후서']],
    [/벧전\s*[·,.~\-–]?\s*후/g, ['베드로전서', '베드로후서']],
    [/고린도\s*전\s*[·,.~\-–]?\s*후서?/g, ['고린도전서', '고린도후서']],
    [/고전\s*[·,.~\-–]?\s*후/g, ['고린도전서', '고린도후서']],
    [/데살로니가\s*전\s*[·,.~\-–]?\s*후서?/g, ['데살로니가전서', '데살로니가후서']],
    [/살전\s*[·,.~\-–]?\s*후/g, ['데살로니가전서', '데살로니가후서']],
    [/디모데\s*전\s*[·,.~\-–]?\s*후서?/g, ['디모데전서', '디모데후서']],
    [/딤전\s*[·,.~\-–]?\s*후/g, ['디모데전서', '디모데후서']],
    [/요한\s*일\s*[·,.]?\s*이\s*[·,.]?\s*삼서?/g, ['요한일서', '요한이서', '요한삼서']],
    [/사무엘\s*상\s*[·,.~\-–]?\s*하/g, ['사무엘상', '사무엘하']],
    [/열왕기\s*상\s*[·,.~\-–]?\s*하/g, ['열왕기상', '열왕기하']],
    [/역대\s*상\s*[·,.~\-–]?\s*하/g, ['역대상', '역대하']],
    [/1\s*[\-–~,·]\s*2\s*peter/g, ['베드로전서', '베드로후서']],
    [/1\s*[\-–~,·]\s*2\s*(thess|timothy|corinthians|john|kings|samuel)/g, ['__numbered__']]
  ];

  var TOKEN_EXTRA = /^[0-9]*(장|편)?(서|복음)?(상|하)?$/;

  function bookOfToken(tok) {
    if (!tok) return null;
    if (ALIAS[tok]) return ALIAS[tok];
    for (var i = 0; i < ALIAS_KEYS.length; i++) {
      var a = ALIAS_KEYS[i];
      if (a.length < 2) continue;
      if (tok.indexOf(a) !== 0) continue;
      var rest = tok.slice(a.length);
      if (rest && TOKEN_EXTRA.test(rest) && rest.length <= 4) return ALIAS[a];
    }
    return null;
  }

  /* 성경 권 이름을 정확히 찾아낸다. 예) ‘베드로전후서’ → [베드로전서, 베드로후서],
     ‘[옥한흠] 산상수훈(마태복음)’ → [마태복음] (‘살아가는’의 ‘아가’ 같은 오인 없음) */
  BS.detectBooks = function (text) {
    if (!text) return [];
    var s = String(text).toLowerCase();
    var out = [];
    function push(n) { if (n && out.indexOf(n) < 0) out.push(n); }
    COMBOS.forEach(function (c) {
      s = s.replace(c[0], function () { c[1].forEach(push); return ' '; });
    });
    var toks = s.split(/[^0-9a-z가-힣]+/);
    for (var i = 0; i < toks.length; i++) {
      var b = bookOfToken(toks[i]);
      if (b) push(b);
    }
    return out;
  };

  /* 서재 한 권의 ‘실제’ 성경 권 — 제목에서 찾고, 없으면 색인 태그를 쓴다 */
  BS.entryBooks = function (e) {
    var det = BS.detectBooks(e.t);
    if (!det.length) det = BS.detectBooks(e.p || '');
    if (!det.length && e.b && ORDER[e.b] != null) det = [e.b];
    return det;
  };

  BS.primaryBook = function (e) {
    var d = BS.entryBooks(e);
    return d.length ? d[0] : (e.b || '');
  };

  /* 참고도서 후보 점수 — 주석·강해·성경공부 교재를 앞세우고 사전·문법은 뒤로 */
  BS.bookScore = function (t) {
    var s = 0;
    if (/성경공부|성경 공부|교재|워크북|workbook|study guide/i.test(t)) s += 7;
    if (/주석|강해|해설|exposition|commentary/i.test(t)) s += 4;
    if (/설교/.test(t)) s += 2;
    if (/신학|theology/i.test(t)) s += 2;
    if (/ESV|NICNT|NIVAC|BST|BECNT|TNTC|WBC|PNTC|Pillar|카리스|호크마|100주년|옥스퍼드|Interpretation|NTT/i.test(t)) s += 3;
    if (/사전|문법|어휘|원어|히브리어|헬라어|아람어|개론|언어학/.test(t)) s -= 5;
    if (/찬양|악보|묵상|365|달력|일기|만화|동화/.test(t)) s -= 4;
    return s;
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
        var user = [], bi = {};
        S.courses.forEach(function (c) {
          if (BS.isBuiltin(c)) bi[c.id] = c; else user.push(c);
        });
        localStorage.setItem(BS.LS_KEY, JSON.stringify({
          v: 1, courses: user, activeCourseId: S.activeCourseId, activeLesson: S.activeLesson
        }));
        if (Object.keys(bi).length) localStorage.setItem(BS.BUILTIN_OV_KEY, JSON.stringify(bi));
      } catch (e) { BS.toast('저장 공간이 부족합니다 — 백업을 받아 두세요.', 'err'); }
    };
    if (now) run(); else saveTimer = setTimeout(run, 250);
  };

  /* ---------------- 내장 완성본 과정 ---------------- */
  BS.isBuiltin = function (c) { return !!c && String(c.id).indexOf('bi-') === 0; };

  BS.courseFilled = function (c) {
    if (!c) return 0;
    return (c.lessons || []).filter(function (l) {
      return (l.title || '').trim() || (l.intro || '').trim() || (l.study || '').trim();
    }).length;
  };

  BS.injectBuiltins = function () {
    var defs = window.BS_BUILTIN_COURSES || [];
    if (!defs.length) return;
    var ov = {};
    try { ov = JSON.parse(localStorage.getItem(BS.BUILTIN_OV_KEY) || '{}') || {}; } catch (e) { ov = {}; }
    var mine = {};
    S.courses.forEach(function (c) { if (BS.isBuiltin(c)) mine[c.id] = c; });
    S.courses = S.courses.filter(function (c) { return !BS.isBuiltin(c); });
    var built = defs.map(function (d) {
      if (mine[d.id]) return mine[d.id];
      if (ov[d.id]) return ov[d.id];
      return JSON.parse(JSON.stringify(d));
    });
    S.courses = built.concat(S.courses);
  };

  BS.resetBuiltin = function (c) {
    var defs = window.BS_BUILTIN_COURSES || [];
    for (var i = 0; i < defs.length; i++) {
      if (defs[i].id !== c.id) continue;
      var fresh = JSON.parse(JSON.stringify(defs[i]));
      try {
        var ov = JSON.parse(localStorage.getItem(BS.BUILTIN_OV_KEY) || '{}') || {};
        delete ov[c.id];
        localStorage.setItem(BS.BUILTIN_OV_KEY, JSON.stringify(ov));
      } catch (e) { /* 무시 */ }
      for (var j = 0; j < S.courses.length; j++) if (S.courses[j].id === c.id) S.courses[j] = fresh;
      S.activeCourseId = fresh.id;
      S.activeLesson = 1;
      BS.save(true);
      return fresh;
    }
    return null;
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
  BS.BKDET = null;

  BS.loadCatalog = function () {
    BS.busy(true);
    return fetch(BS.CATALOG_URL, { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) {
        BS.CAT = d;
        var books = d.books || [];
        var idx = new Array(books.length);
        var bkd = new Array(books.length);
        for (var i = 0; i < books.length; i++) {
          var e = books[i];
          idx[i] = ((e.t || '') + ' ' + (e.s || '') + ' ' + (e.a || '') + ' ' + (e.b || '') + ' ' + (e.g || '') + ' ' + (e.p || '')).toLowerCase();
          bkd[i] = BS.entryBooks(e);
        }
        BS.IDX = idx;
        BS.BKDET = bkd;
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

  /* ---------------- 본문에 맞는 참고도서 자동 연결 --------------
     과정명·과별 본문에서 성경 권을 정확히 읽어, 그 권의 책만 후보로 삼는다.
     (예전에는 제목 부분일치라 ‘베드로 전후서’ 과에 마태복음 책이 붙었다) */
  BS.courseBooks = function (c) {
    if (!c) return [];
    var b = BS.detectBooks(c.name || '');
    if (!b.length) b = BS.detectBooks(c.desc || '');
    return b;
  };

  BS.lessonBooks = function (c, l) {
    var b = BS.detectBooks((l && l.passage) || '');
    if (!b.length) b = BS.detectBooks((l && l.title) || '');
    if (!b.length) b = BS.courseBooks(c);
    return b;
  };

  BS.planAutoRefs = function (c, perLesson) {
    if (!c || !BS.CAT) return [];
    perLesson = perLesson || 4;
    var books = (BS.CAT.books || []);
    var det = BS.BKDET || null;
    var usage = {};
    var prev = {};
    var plan = [];
    c.lessons.forEach(function (l) {
      var inLesson = {};
      function norm(t) { return String(t).replace(/\s+\(?\d+\)?$/, ''); }
      var targets = BS.lessonBooks(c, l);
      var cands = [];
      if (targets.length) {
        for (var i = 0; i < books.length; i++) {
          var e = books[i];
          var eb = det ? det[i] : BS.entryBooks(e);
          if (!eb.length) continue;
          var hit = 0;
          for (var t = 0; t < targets.length; t++) if (eb.indexOf(targets[t]) !== -1) hit = 1;
          if (!hit) continue;               /* 다른 권의 책은 절대 넣지 않는다 */
          var wide = eb.length > 3 ? -3 : (eb.length === 1 ? 2 : 0);
          cands.push({ i: i, sc: BS.bookScore(e.t) + wide });
        }
      }
      cands.sort(function (x, y) {
        var bx = books[x.i], by = books[y.i];
        var px = prev[norm(bx.t)] ? 1 : 0, py = prev[norm(by.t)] ? 1 : 0;
        if (px !== py) return px - py;                 /* 바로 앞 과와 다른 책을 먼저 */
        var ux = usage[norm(bx.t)] || 0, uy = usage[norm(by.t)] || 0;
        if (ux !== uy) return ux - uy;                 /* 덜 쓴 책을 먼저 */
        if (y.sc !== x.sc) return y.sc - x.sc;
        if ((bx.z || 0) !== (by.z || 0)) return (by.z || 0) - (bx.z || 0);
        return bx.t.localeCompare(by.t, 'ko');
      });
      var picks = [];
      function tryTake(strict) {
        for (var k = 0; k < cands.length && picks.length < perLesson; k++) {
          var b = books[cands[k].i];
          /* ‘49 베드로전서’와 ‘49 베드로전서 1’, 다른 폴더의 같은 책은 한 번만 */
          var key = norm(b.t);
          if (inLesson[key]) continue;
          if (strict && (usage[key] || 0) >= 2) continue;
          inLesson[key] = 1;
          usage[key] = (usage[key] || 0) + 1;
          picks.push(b);
        }
      }
      tryTake(true);
      if (picks.length < 2) tryTake(false);   /* 후보가 적은 과는 같은 책을 다시 연결 */
      prev = inLesson;
      plan.push({ no: l.no, books: targets, picks: picks });
    });
    return plan;
  };

  BS.refFromBook = function (b) {
    return { t: b.t, g: b.g, s: b.s || '', p: b.p || '', u: BS.bookUrl(b), x: b.x || '', z: b.z || 0 };
  };

  BS.applyAutoRefs = function (c, plan) {
    if (!c || !plan) return 0;
    var n = 0;
    plan.forEach(function (row) {
      var l = null;
      for (var i = 0; i < c.lessons.length; i++) if (Number(c.lessons[i].no) === Number(row.no)) l = c.lessons[i];
      if (!l) return;
      l.refs = row.picks.map(BS.refFromBook);
      n += l.refs.length;
    });
    BS.save(true);
    return n;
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
    if (S.courses.some(function (c) { return !BS.isBuiltin(c); })) return;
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
    /* 제목 부분일치 대신 ‘이사야’ 권으로 정확히 인식된 책만 고른다 */
    var picks = [];
    var books = (BS.CAT && BS.CAT.books) || [];
    var cand = [];
    for (var i = 0; i < books.length; i++) {
      var b = books[i];
      var det = BS.entryBooks(b);
      if (det.length !== 1 || det[0] !== '이사야') continue;
      if (b.t.length > 70) continue;
      cand.push({ b: b, sc: BS.bookScore(b.t) });
    }
    cand.sort(function (x, y) { return y.sc - x.sc; });
    for (var k = 0; k < cand.length && picks.length < 4; k++) picks.push(cand[k].b);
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
    S.courses = S.courses.filter(BS.isBuiltin).concat(courses, S.courses.filter(function (c) { return !BS.isBuiltin(c); }));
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
    if (!S.courses.some(function (c) { return !BS.isBuiltin(c); })) BS.seedCourses();
    BS.injectBuiltins();
    if (!S.activeCourseId) S.activeCourseId = S.courses.length ? S.courses[0].id : null;
    /* 사용자가 만들어 둔 과정이 비어 있으면 내장 완성본을 바로 보여 준다 */
    var act = null;
    for (var ai = 0; ai < S.courses.length; ai++) if (S.courses[ai].id === S.activeCourseId) act = S.courses[ai];
    if (act && !BS.isBuiltin(act) && BS.courseFilled(act) === 0) {
      var built0 = S.courses.filter(BS.isBuiltin)[0];
      if (built0) { S.activeCourseId = built0.id; S.activeLesson = 1; }
    }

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
