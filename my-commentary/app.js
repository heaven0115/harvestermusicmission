/* ==========================================================================
   하베스터 나만의 주석 · My Commentary · app.js
   · 책 밑줄 사진 → 글자 읽기(OCR, Tesseract.js kor+eng) → 성경 구절·주제 자동 추출
   · 본문별(66권)·주제별·책별 꺼내 보기 · 설교문 인용 복사 · 편집/삭제
   · localStorage 저장 + JSON 백업 + 동기화 코드(LZString) + 클라우드 주석함(RPC, 준비되면 켜짐)
   · 글씨 크기(보통/크게/아주 크게) · 밝은/어두운 화면
   ========================================================================== */
(function () {
  'use strict';

  /* ── 저장소 키 ─────────────────────────────────────────── */
  var LS = {
    notes: 'hm_my_commentary_v1',
    fs: 'hm_my_commentary_fs',
    theme: 'hm_my_commentary_theme',
    cloudKey: 'hm_my_commentary_cloudkey'
  };

  /* ── 성경 66권 (개역개정 표준 약어 · 일부 통용 표기 포함) ── */
  var BOOK_RAW = [
    ['창세기', '창'], ['출애굽기', '출'], ['레위기', '레'], ['민수기', '민'], ['신명기', '신'],
    ['여호수아', '수'], ['사사기', '삿'], ['룻기', '룻'], ['사무엘상', '삼상'], ['사무엘하', '삼하'],
    ['열왕기상', '왕상'], ['열왕기하', '왕하'], ['역대상', '대상'], ['역대하', '대하'], ['에스라', '스'],
    ['느헤미야', '느'], ['에스더', '에'], ['욥기', '욥'], ['시편', '시'], ['잠언', '잠'],
    ['전도서', '전', '전도'], ['아가', '아', '아가서'], ['이사야', '사'], ['예레미야', '렘'], ['예레미야애가', '애', '예레미야 애가'],
    ['에스겔', '겔'], ['다니엘', '단'], ['호세아', '호'], ['요엘', '욜'], ['아모스', '암'],
    ['오바댜', '옵'], ['요나', '욘'], ['미가', '미'], ['나훔', '나'], ['하박국', '합'],
    ['스바냐', '습'], ['학개', '학'], ['스가랴', '슥'], ['말라기', '말'],
    ['마태복음', '마'], ['마가복음', '막'], ['누가복음', '눅'], ['요한복음', '요'], ['사도행전', '행', '행전'],
    ['로마서', '롬'], ['고린도전서', '고전'], ['고린도후서', '고후'], ['갈라디아서', '갈'], ['에베소서', '엡'],
    ['빌립보서', '빌'], ['골로새서', '골'], ['데살로니가전서', '살전'], ['데살로니가후서', '살후'], ['디모데전서', '딤전'],
    ['디모데후서', '딤후'], ['디도서', '딛'], ['빌레몬서', '몬'], ['히브리서', '히'], ['야고보서', '약'],
    ['베드로전서', '벧전'], ['베드로후서', '벧후'], ['요한일서', '요일'], ['요한이서', '요이'], ['요한삼서', '요삼'],
    ['유다서', '유'], ['요한계시록', '계', '계시록']
  ];
  var BOOKS = BOOK_RAW.map(function (r, i) { return { idx: i, ko: r[0], ab: r.slice(1), ot: i < 39 }; });
  var PSALM_IDX = 18;   /* 시편 (0부터) */

  var NAME_MAP = {};
  var NAME_LIST = [];
  BOOKS.forEach(function (b) {
    [b.ko].concat(b.ab).forEach(function (n) {
      if (!(n in NAME_MAP)) { NAME_MAP[n] = b.idx; NAME_LIST.push(n); }
      var compact = n.replace(/\s+/g, '');
      if (!(compact in NAME_MAP)) NAME_MAP[compact] = b.idx;
    });
  });
  NAME_LIST.sort(function (a, b) { return b.length - a.length; });
  var NAME_ALT = NAME_LIST.map(function (n) {
    return n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*');
  }).join('|');
  var REF_RE = new RegExp(
    '(^|[^가-힣A-Za-z0-9])(' + NAME_ALT + ')(\\s*)(\\d{1,3})' +
    '(?:\\s*:\\s*(\\d{1,3})(?:\\s*[-–—~]\\s*(\\d{1,3}))?|\\s*(장|편))?', 'g'
  );

  function idxOfName(name) {
    var n = String(name || '');
    if (n in NAME_MAP) return NAME_MAP[n];
    var c = n.replace(/\s+/g, '');
    return (c in NAME_MAP) ? NAME_MAP[c] : -1;
  }

  function fmtRef(idx, ch, v1, v2) {
    var ko = BOOKS[idx].ko;
    if (v1 != null) return ko + ' ' + ch + ':' + v1 + (v2 != null ? '-' + v2 : '');
    if (idx === PSALM_IDX) return ko + ' ' + ch + '편';
    return ko + ' ' + ch + '장';
  }

  /* 글 속에서 성경 구절 찾기 — [{idx, text}] (정규화된 표기, 중복 제거) */
  function parseRefs(text) {
    var out = [], seen = {};
    var s = String(text || '');
    if (!s) return out;
    REF_RE.lastIndex = 0;
    var m;
    while ((m = REF_RE.exec(s)) !== null) {
      if (m[0] === '') { REF_RE.lastIndex++; continue; }
      var idx = idxOfName(m[2]);
      if (idx < 0) continue;
      var ws = m[3] || '';
      var ch = parseInt(m[4], 10);
      var v1 = m[5] != null ? parseInt(m[5], 10) : null;
      var v2 = m[6] != null ? parseInt(m[6], 10) : null;
      var unit = m[7] || '';
      if (!(ch >= 1 && ch <= 150)) continue;
      if (v1 == null && !unit) {
        /* 장만 적은 경우: 띄어 쓴 두 글자 이상 이름(예: 이사야 40)만 인정 */
        if (!ws) continue;
        if (m[2].replace(/\s+/g, '').length < 2) continue;
        var after = s.charAt(REF_RE.lastIndex);
        if (after === ':' || /[0-9]/.test(after)) continue;
      }
      if (v1 != null && !(v1 >= 1 && v1 <= 200)) continue;
      if (v2 != null && !(v2 > v1 && v2 <= 200)) v2 = null;
      var ref = fmtRef(idx, ch, v1, v2);
      if (seen[ref]) continue;
      seen[ref] = 1;
      out.push({ idx: idx, text: ref });
    }
    return out;
  }

  /* 띄어쓰기가 지워진 OCR 글(예: "로 마 서 8:28")용 — 절·장·편이 있는 구절만 찾음 */
  var REF_LOOSE_RE = new RegExp(
    '(' + NAME_ALT + ')(\\d{1,3})(?:\\s*:\\s*(\\d{1,3})(?:\\s*[-–—~]\\s*(\\d{1,3}))?|\\s*(장|편))', 'g'
  );
  function parseRefsLoose(text) {
    var out = [], seen = {};
    var compact = String(text || '').replace(/\s+/g, '');
    if (!compact) return out;
    REF_LOOSE_RE.lastIndex = 0;
    var m;
    while ((m = REF_LOOSE_RE.exec(compact)) !== null) {
      if (m[0] === '') { REF_LOOSE_RE.lastIndex++; continue; }
      var idx = idxOfName(m[1]);
      if (idx < 0) continue;
      var nameLen = m[1].replace(/\s+/g, '').length;
      if (nameLen === 1) {
        /* 한 글자 약어는 앞 글자가 한글이면 건너뜀 (예: "…행사25" 오인 방지) */
        var prev = compact.charAt(m.index - 1);
        if (prev && /[가-힣]/.test(prev)) continue;
      }
      var ch = parseInt(m[2], 10);
      var v1 = m[3] != null ? parseInt(m[3], 10) : null;
      var v2 = m[4] != null ? parseInt(m[4], 10) : null;
      if (!(ch >= 1 && ch <= 150)) continue;
      if (v1 != null && !(v1 >= 1 && v1 <= 200)) continue;
      if (v2 != null && !(v2 > v1 && v2 <= 200)) v2 = null;
      var ref = fmtRef(idx, ch, v1, v2);
      if (seen[ref]) continue;
      seen[ref] = 1;
      out.push({ idx: idx, text: ref });
    }
    return out;
  }
  function extractRefs(text) {
    var out = [], seen = {};
    parseRefs(text).concat(parseRefsLoose(text)).forEach(function (r) {
      if (seen[r.text]) return;
      seen[r.text] = 1;
      out.push(r);
    });
    return out;
  }

  function bookOfRef(ref) {
    var r = parseRefs(ref);
    if (r.length) return r[0].idx;
    var i = idxOfName(String(ref || '').trim().split(/\s+/)[0]);
    return i >= 0 ? i : -1;
  }

  /* ── 주제 태그 사전 ────────────────────────────────────── */
  var TOPICS = [
    { t: '은혜', k: ['은혜', '은총'] },
    { t: '믿음', k: ['믿음', '신뢰', '신앙'] },
    { t: '기도', k: ['기도', '간구', '중보'] },
    { t: '십자가', k: ['십자가', '대속', '속죄'] },
    { t: '교회', k: ['교회', '공동체', '성도'] },
    { t: '사랑', k: ['사랑', '긍휼'] },
    { t: '고난', k: ['고난', '시련', '환난', '고통'] },
    { t: '회복', k: ['회복', '새롭게', '치유'] },
    { t: '사명', k: ['사명', '소명', '부르심'] },
    { t: '성령', k: ['성령'] },
    { t: '소망', k: ['소망', '희망'] },
    { t: '예배', k: ['예배', '찬양', '경배'] },
    { t: '회개', k: ['회개', '돌이킴'] },
    { t: '용서', k: ['용서', '사하'] },
    { t: '구원', k: ['구원', '구속'] },
    { t: '순종', k: ['순종', '따르'] },
    { t: '감사', k: ['감사'] },
    { t: '위로', k: ['위로'] },
    { t: '동행', k: ['동행', '임마누엘'] },
    { t: '임재', k: ['임재'] },
    { t: '언약', k: ['언약', '약속'] },
    { t: '복음', k: ['복음', '기쁜 소식'] },
    { t: '제자', k: ['제자'] },
    { t: '겸손', k: ['겸손', '낮아'] },
    { t: '인내', k: ['인내', '앙망'] },
    { t: '전도', k: ['전도', '증인', '선교'] },
    { t: '부활', k: ['부활', '다시 살'] },
    { t: '창조', k: ['창조', '지으'] },
    { t: '심판', k: ['심판'] },
    { t: '말씀', k: ['말씀', '성경'] },
    { t: '목회', k: ['목회', '목자'] },
    { t: '가정', k: ['가정', '부모', '자녀'] },
    { t: '평안', k: ['평안', '평화', '안식'] },
    { t: '지혜', k: ['지혜', '명철'] },
    { t: '책임', k: ['책임', '청지기'] },
    { t: '훈련', k: ['훈련', '연단'] }
  ];
  var TOPIC_NAMES = TOPICS.map(function (x) { return x.t; });

  function detectTopics(text) {
    var s = String(text || '');
    var compact = s.replace(/\s+/g, '');
    var out = [];
    if (!s) return out;
    TOPICS.forEach(function (x) {
      for (var i = 0; i < x.k.length; i++) {
        if (s.indexOf(x.k[i]) >= 0 || compact.indexOf(x.k[i]) >= 0) { out.push(x.t); return; }
      }
    });
    return out;
  }

  /* ── 샘플 주석 3건 ─────────────────────────────────────── */
  var SAMPLE_NOTES = [
    {
      id: 'sample-isaiah-40', title: '이사야 40장 묵상 (샘플)', author: '묵상 샘플', page: '41',
      quote: '오직 여호와를 앙망하는 자는 새 힘을 얻으리니 독수리가 날개를 치며 올라감 같을 것이요 달음박질하여도 곤비하지 아니하겠고 걸어가도 피곤하지 아니하리로다',
      memo: '지친 성도의 영적 피로는 더 강한 의지가 아니라 \'앙망\'(바라봄)의 방향 전환으로 풀린다. 설교 적용: 이번 주 피곤한 성도에게 \'새 힘\'의 출처를 묻는 질문 하나로 시작해 보자.',
      refs: ['이사야 40:31'], tags: ['소망', '은혜', '인내'], photo: '',
      createdAt: '2026-12-19T01:00:00.000Z', updatedAt: '2026-12-19T01:00:00.000Z', sample: true
    },
    {
      id: 'sample-romans-8', title: '로마서 8장 묵상 (샘플)', author: '묵상 샘플', page: '8',
      quote: '우리가 알거니와 하나님을 사랑하는 자 곧 그의 뜻대로 부르심을 입은 자들에게는 모든 것이 합력하여 선을 이루느니라',
      memo: '모든 것이 \'좋다\'가 아니라, 하나님이 함께 이끄신다는 고백이다. 고난의 현장에서도 사랑에서 끊어질 수 없다는 8장의 결론(35-39절)으로 이어 준다.',
      refs: ['로마서 8:28', '로마서 8:35-39'], tags: ['소망', '고난', '사명', '사랑'], photo: '',
      createdAt: '2026-12-19T01:05:00.000Z', updatedAt: '2026-12-19T01:05:00.000Z', sample: true
    },
    {
      id: 'sample-psalm-23', title: '시편 23편 묵상 (샘플)', author: '묵상 샘플', page: '23',
      quote: '여호와는 나의 목자시니 내게 부족함이 없으리로다 그가 나를 푸른 풀밭에 누이시며 쉴 만한 물 가로 인도하시는도다',
      memo: '\'부족함이 없다\'는 고백은 상황이 아니라 함께 계신 목자에서 나온다. 사망의 골짜기(4절)를 지날 때도 인도하심은 계속된다. 장례·심방 설교에 붙일 수 있는 한 줄.',
      refs: ['시편 23:1-4'], tags: ['동행', '위로', '믿음'], photo: '',
      createdAt: '2026-12-19T01:10:00.000Z', updatedAt: '2026-12-19T01:10:00.000Z', sample: true
    }
  ];

  /* ── 외부 라이브러리 (필요할 때만 불러옴) ───────────────── */
  var TESS = {
    js: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.0/dist/tesseract.min.js',
    worker: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.0/dist/worker.min.js',
    core: 'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1',
    lang: 'https://tessdata.projectnaptha.com/4.0.0'
  };
  var LZ_JS = 'https://cdn.jsdelivr.net/npm/lz-string@1.5.0/libs/lz-string.min.js';
  var QR_JS = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js';

  /* 클라우드 주석함 — 기존 harvestermusicmission 공개 Supabase 설정 (anon 키만 사용) */
  var SB = {
    url: 'https://ucjatlhehtxsynvjvrwb.supabase.co',
    key: 'sb_publishable_Mbq-EqecF3uvYA3XBj8JHw_SpRd4gpD'
  };

  /* ── 상태 ──────────────────────────────────────────────── */
  var state = {
    notes: [],
    q: '',
    mode: 'all',
    book: '',
    topic: '',
    bookTitle: '',
    editingId: null,
    photo: '',
    refs: [],
    tags: [],
    autoTags: {},
    ocrText: '',
    detailId: null,
    pendingImport: null,
    lastCode: '',
    fs: 'md',
    theme: 'light'
  };

  var ocr = { worker: null, running: false, runId: 0, libPromise: null, progressFn: null };
  var cloudState = 'idle';

  /* ── 작은 도우미 ───────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function uid() {
    return 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function str(v) { return v == null ? '' : String(v); }
  function arrStr(a) {
    if (!Array.isArray(a)) return [];
    var out = [];
    a.forEach(function (x) {
      var s = str(x).trim();
      if (s && out.indexOf(s) < 0) out.push(s);
    });
    return out;
  }
  function getNote(id) {
    for (var i = 0; i < state.notes.length; i++) if (state.notes[i].id === id) return state.notes[i];
    return null;
  }
  function fmtFull(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '. ' + (d.getMonth() + 1) + '. ' + d.getDate() + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  var toastTimer = 0;
  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 3200);
  }

  /* ── 저장 ──────────────────────────────────────────────── */
  function cleanNote(x) {
    if (!x || typeof x !== 'object') return null;
    var out = {
      id: str(x.id).slice(0, 80) || uid(),
      title: str(x.title),
      author: str(x.author),
      page: str(x.page).replace(/^p\.?\s*/i, ''),
      quote: str(x.quote),
      memo: str(x.memo),
      refs: arrStr(x.refs),
      tags: arrStr(x.tags),
      photo: (typeof x.photo === 'string' && x.photo.indexOf('data:image/') === 0) ? x.photo : '',
      createdAt: str(x.createdAt) || new Date().toISOString(),
      updatedAt: str(x.updatedAt) || str(x.createdAt) || new Date().toISOString(),
      sample: !!x.sample
    };
    var norm = [];
    out.refs.forEach(function (r) {
      var p = parseRefs(r);
      if (p.length) {
        p.forEach(function (q) { if (norm.indexOf(q.text) < 0) norm.push(q.text); });
      } else if (norm.indexOf(r) < 0) { norm.push(r); }
    });
    out.refs = norm;
    return out;
  }

  function loadStore() {
    var raw = null;
    try { raw = localStorage.getItem(LS.notes); } catch (e) { raw = null; }
    if (raw) {
      try {
        var d = JSON.parse(raw);
        var arr = d && Array.isArray(d.notes) ? d.notes : (Array.isArray(d) ? d : []);
        state.notes = arr.map(cleanNote).filter(Boolean);
        return;
      } catch (e) { /* 깨졌으면 샘플로 시작 */ }
    }
    state.notes = JSON.parse(JSON.stringify(SAMPLE_NOTES));
    persist();
  }

  /* 저장 실패(용량) 시: 그 주석의 사진만 빼고 다시 시도 */
  function persist(stripPhotoForId) {
    var payload = { v: 1, app: 'my-commentary', savedAt: new Date().toISOString(), notes: state.notes };
    try {
      localStorage.setItem(LS.notes, JSON.stringify(payload));
      return { ok: true };
    } catch (e) {
      if (stripPhotoForId) {
        var n = getNote(stripPhotoForId);
        if (n && n.photo) {
          var ph = n.photo;
          n.photo = '';
          try {
            localStorage.setItem(LS.notes, JSON.stringify(payload));
            toast('기기 저장 공간이 부족해 이 사진은 빼고 글만 저장했습니다');
            return { ok: true };
          } catch (e2) { n.photo = ph; }
        }
      }
      toast('⚠️ 기기 저장 공간이 부족합니다 — 사진을 줄이거나 JSON으로 백업한 뒤 정리해 주세요');
      return { ok: false };
    }
  }

  /* ── 글씨 크기 · 테마 ──────────────────────────────────── */
  function applyFs(fs) {
    if (['md', 'lg', 'xl'].indexOf(fs) < 0) fs = 'md';
    state.fs = fs;
    document.documentElement.setAttribute('data-fs', fs);
    try { localStorage.setItem(LS.fs, fs); } catch (e) {}
    var btns = document.querySelectorAll('[data-act="fs"]');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-fs') === fs;
      btns[i].classList.toggle('on', on);
      btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }
  function applyTheme(t) {
    if (t !== 'dark') t = 'light';
    state.theme = t;
    document.documentElement.setAttribute('data-theme', t);
    var b = $('themeBtn');
    if (b) {
      b.textContent = t === 'dark' ? '☀' : '☾';
      b.setAttribute('aria-label', t === 'dark' ? '밝은 화면으로 바꾸기' : '어두운 화면으로 바꾸기');
    }
    try { localStorage.setItem(LS.theme, t); } catch (e) {}
  }
  function loadSettings() {
    var fs = 'md', th = 'light';
    try { fs = localStorage.getItem(LS.fs) || 'md'; } catch (e) {}
    try { th = localStorage.getItem(LS.theme) || 'light'; } catch (e) {}
    applyFs(fs);
    applyTheme(th);
  }

  /* ── 목록 · 필터 ───────────────────────────────────────── */
  function filtered() {
    var q = state.q.trim().toLowerCase();
    var terms = q ? q.split(/\s+/) : [];
    var list = state.notes.filter(function (n) {
      if (state.mode === 'bible' && state.book !== '') {
        var bi = Number(state.book);
        var has = (n.refs || []).some(function (r) { return bookOfRef(r) === bi; });
        if (!has) return false;
      }
      if (state.mode === 'topic' && state.topic) {
        if ((n.tags || []).indexOf(state.topic) < 0) return false;
      }
      if (state.mode === 'book' && state.bookTitle) {
        if ((n.title || '') !== state.bookTitle) return false;
      }
      if (terms.length) {
        var refExtra = (n.refs || []).map(function (r) {
          var i = bookOfRef(r);
          return i >= 0 ? BOOKS[i].ko + ' ' + BOOKS[i].ab.join(' ') : '';
        }).join(' ');
        var hay = [n.title, n.author, n.page ? ('p.' + n.page) : '', n.quote, n.memo,
          (n.refs || []).join(' '), (n.tags || []).join(' '), refExtra].join('\n').toLowerCase();
        for (var i = 0; i < terms.length; i++) if (hay.indexOf(terms[i]) < 0) return false;
      }
      return true;
    });
    list.sort(function (a, b) { return String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')); });
    return list;
  }

  function bookCounts() {
    var per = {};
    state.notes.forEach(function (n) {
      var seen = {};
      (n.refs || []).forEach(function (r) {
        var i = bookOfRef(r);
        if (i >= 0 && !seen[i]) { seen[i] = 1; per[i] = (per[i] || 0) + 1; }
      });
    });
    return per;
  }
  function tagCounts() {
    var per = {};
    state.notes.forEach(function (n) {
      arrStr(n.tags).forEach(function (t) { per[t] = (per[t] || 0) + 1; });
    });
    return per;
  }
  function titleCounts() {
    var per = {};
    state.notes.forEach(function (n) {
      var t = n.title || '제목 없는 주석';
      per[t] = (per[t] || 0) + 1;
    });
    return per;
  }

  function renderSubfilter() {
    var sf = $('subfilter');
    if (state.mode === 'all') { sf.hidden = true; sf.innerHTML = ''; return; }
    sf.hidden = false;
    var html = '';
    if (state.mode === 'bible') {
      var per = bookCounts();
      var optsOt = '', optsNt = '';
      BOOKS.forEach(function (b) {
        var c = per[b.idx] || 0;
        var o = '<option value="' + b.idx + '"' + (String(state.book) === String(b.idx) ? ' selected' : '') + '>' +
          esc(b.ko) + ' (' + c + ')</option>';
        if (b.ot) optsOt += o; else optsNt += o;
      });
      html += '<div class="sf-row"><label class="booksel"><span>📖 성경 권</span>' +
        '<select id="bookSelect" aria-label="성경 권 고르기">' +
        '<option value="">— 구약·신약 66권 중에서 —</option>' +
        '<optgroup label="구약 39권">' + optsOt + '</optgroup>' +
        '<optgroup label="신약 27권">' + optsNt + '</optgroup>' +
        '</select></label></div>';
      var quick = BOOKS.filter(function (b) { return (per[b.idx] || 0) > 0; })
        .sort(function (a, b) { return (per[b.idx] || 0) - (per[a.idx] || 0) || a.idx - b.idx; });
      if (quick.length) {
        html += '<div class="chips sf-chips">' + quick.map(function (b) {
          var on = String(state.book) === String(b.idx);
          return '<button type="button" class="pick-chip' + (on ? ' on' : '') + '" data-act="pick-book" data-v="' + b.idx + '">' +
            esc(b.ko) + ' <span class="cnt">' + per[b.idx] + '</span></button>';
        }).join('') + '</div>';
      }
    } else if (state.mode === 'topic') {
      var tc = tagCounts();
      var tags = Object.keys(tc).sort(function (a, b) { return tc[b] - tc[a] || a.localeCompare(b, 'ko'); });
      if (tags.length) {
        html += '<div class="chips sf-chips">' + tags.map(function (t) {
          var on = state.topic === t;
          return '<button type="button" class="pick-chip' + (on ? ' on' : '') + '" data-act="pick-topic" data-v="' + esc(t) + '">#' +
            esc(t) + ' <span class="cnt">' + tc[t] + '</span></button>';
        }).join('') + '</div>';
      } else {
        html += '<p class="hint">아직 주제 태그가 없습니다 — 주석을 편집해 태그를 붙여 보세요.</p>';
      }
    } else if (state.mode === 'book') {
      var bc = titleCounts();
      var titles = Object.keys(bc).sort(function (a, b) { return bc[b] - bc[a] || a.localeCompare(b, 'ko'); });
      html += '<div class="chips sf-chips">' + titles.map(function (t) {
        var on = state.bookTitle === t;
        return '<button type="button" class="pick-chip' + (on ? ' on' : '') + '" data-act="pick-title" data-v="' + esc(t) + '">📚 ' +
          esc(t) + ' <span class="cnt">' + bc[t] + '</span></button>';
      }).join('') + '</div>';
    }
    sf.innerHTML = html;
  }

  function updateResultText(list) {
    var parts = [];
    if (state.q.trim()) parts.push('🔍 「' + state.q.trim() + '」');
    if (state.mode === 'bible' && state.book !== '') parts.push('📖 ' + BOOKS[Number(state.book)].ko);
    if (state.mode === 'topic' && state.topic) parts.push('🏷 #' + state.topic);
    if (state.mode === 'book' && state.bookTitle) parts.push('📚 ' + state.bookTitle);
    $('resultCount').textContent = (parts.length ? parts.join(' · ') + ' — ' : '') + list.length + '건';
    var hasFilter = !!(state.q.trim() || state.book || state.topic || state.bookTitle);
    $('btnClearFilter').hidden = !hasFilter;
  }

  /* ── 카드 ──────────────────────────────────────────────── */
  function cardHTML(n) {
    var by = [];
    if (n.author) by.push(esc(n.author));
    if (n.page) by.push('p.' + esc(n.page));
    var refs = (n.refs || []).map(function (r) {
      return '<button type="button" class="ref-chip" data-act="jump-ref" data-ref="' + esc(r) + '" title="이 본문 주석만 보기">📖 ' + esc(r) + '</button>';
    }).join('');
    var tags = (n.tags || []).map(function (t) {
      return '<button type="button" class="tag-chip" data-act="jump-tag" data-tag="' + esc(t) + '" title="이 주제 주석만 보기">#' + esc(t) + '</button>';
    }).join('');
    var meta = (refs || tags) ? '<div class="nc-meta">' + refs + tags + '</div>' : '';
    return '<article class="note-card" data-id="' + esc(n.id) + '" tabindex="0" aria-label="' + esc(n.title || '주석') + ' — 눌러서 크게 보기">' +
      '<div class="nc-head"><div class="nc-book">' +
        '<h3><button type="button" class="nc-title-btn" data-act="open-detail">' + esc(n.title || '제목 없는 주석') + '</button></h3>' +
        (by.length ? '<p class="nc-by">' + by.join(' · ') + '</p>' : '') +
      '</div>' +
      (n.sample ? '<span class="nc-badge">샘플</span>' : '') +
      (n.photo ? '<button type="button" class="nc-thumb" data-act="open-detail" aria-label="책 사진 크게 보기"><img src="' + esc(n.photo) + '" alt=""></button>' : '') +
      '</div>' +
      (n.quote ? '<blockquote class="nc-quote">' + esc(n.quote) + '</blockquote>' : '') +
      (n.memo ? '<p class="nc-memo"><b>묵상</b>' + esc(n.memo) + '</p>' : '') +
      meta +
      '<div class="nc-actions">' +
        '<button type="button" class="act-btn copy" data-act="copy-cite">📋 설교문 인용 복사</button>' +
        '<button type="button" class="act-btn" data-act="edit">✏️ 편집</button>' +
        '<button type="button" class="act-btn danger" data-act="delete">🗑 삭제</button>' +
      '</div>' +
    '</article>';
  }

  function renderAll() {
    var list = filtered();
    $('noteCount').textContent = '내 주석 ' + state.notes.length + '건';
    renderSubfilter();
    updateResultText(list);
    var listEl = $('list');
    if (list.length) {
      listEl.innerHTML = list.map(cardHTML).join('');
      $('empty').hidden = true;
    } else {
      listEl.innerHTML = '';
      $('empty').hidden = false;
      $('emptyText').textContent = state.notes.length ? '조건에 맞는 주석이 없습니다.' : '아직 주석이 없습니다 — 첫 밑줄을 추가해 보세요.';
    }
  }

  /* ── 모달 관리 ─────────────────────────────────────────── */
  var MODALS = ['detail', 'editor', 'syncModal', 'importModal'];
  function openModal(id) {
    MODALS.forEach(function (m) { if (m !== id) $(m).hidden = true; });
    $(id).hidden = false;
    $('backdrop').hidden = false;
    document.body.style.overflow = 'hidden';
    var b = $(id).querySelector('.modal-body');
    if (b) b.scrollTop = 0;
  }
  function closeModals() {
    MODALS.forEach(function (m) { $(m).hidden = true; });
    $('lightbox').hidden = true;
    $('backdrop').hidden = true;
    document.body.style.overflow = '';
  }

  /* ── 인용 복사 ─────────────────────────────────────────── */
  function citeOf(n) {
    var parts = [];
    if (n.title) parts.push(n.title);
    if (n.author) parts.push(n.author);
    if (n.page) parts.push('p.' + n.page);
    var head = parts.length ? '[' + parts.join(', ') + ']' : '';
    var q = n.quote ? '"' + String(n.quote).replace(/[ \t]*\n[ \t]*/g, ' ').trim() + '"' : '';
    var refs = (n.refs && n.refs.length) ? '(' + n.refs.join(', ') + ')' : '';
    var out = [head, q].filter(Boolean).join(' ');
    if (refs) out = out ? out + ' ' + refs : refs;
    return out;
  }
  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      var ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function copyCite(id) {
    var n = getNote(id); if (!n) return;
    var text = citeOf(n);
    copyText(text).then(function (ok) {
      if (ok) toast('📋 설교문 인용을 복사했습니다 — 설교 원고에 붙여넣으세요');
      else toast('복사하지 못했습니다 — 상세 보기의 인용 형식을 길게 눌러 복사해 주세요');
    });
  }

  /* ── 상세 보기 ─────────────────────────────────────────── */
  function openDetail(id) {
    var n = getNote(id); if (!n) return;
    state.detailId = id;
    $('detailTitle').textContent = n.title || '주석 보기';
    var by = [];
    if (n.author) by.push(esc(n.author));
    if (n.page) by.push('p.' + esc(n.page));
    var h = '';
    if (n.photo) {
      h += '<div class="d-photo"><img id="dPhoto" src="' + esc(n.photo) + '" alt="밑줄 친 책 사진"><span class="d-photo-cap">🔍 누르면 크게 보기</span></div>';
    }
    if (by.length) h += '<p class="d-by">' + by.join(' · ') + (n.sample ? ' · 샘플 주석' : '') + '</p>';
    if (n.quote) h += '<blockquote class="d-quote">' + esc(n.quote) + '</blockquote>';
    if (n.memo) h += '<div class="d-memo"><h3>내 묵상 · 설교 적용</h3><p>' + esc(n.memo) + '</p></div>';
    if (n.refs && n.refs.length) {
      h += '<p class="d-meta-h">📖 성경 본문</p><div class="chips">' + n.refs.map(function (r) {
        return '<span class="ref-chip">' + esc(r) + '</span>';
      }).join('') + '</div>';
    }
    if (n.tags && n.tags.length) {
      h += '<p class="d-meta-h">🏷 주제 태그</p><div class="chips">' + n.tags.map(function (t) {
        return '<span class="tag-chip">#' + esc(t) + '</span>';
      }).join('') + '</div>';
    }
    h += '<div class="d-memo"><h3>📋 설교문 인용 형식</h3><p>' + esc(citeOf(n)) + '</p></div>';
    h += '<p class="d-times">처음 ' + fmtFull(n.createdAt) + (n.updatedAt && n.updatedAt !== n.createdAt ? ' · 고침 ' + fmtFull(n.updatedAt) : '') + '</p>';
    $('detailBody').innerHTML = h;
    $('detailFoot').innerHTML =
      '<button class="btn primary" type="button" data-act="copy-cite-from-detail">📋 설교문 인용 복사</button>' +
      '<button class="btn" type="button" data-act="edit-from-detail">✏️ 편집</button>' +
      '<button class="btn danger ghost" type="button" data-act="delete-from-detail">🗑 삭제</button>' +
      '<span class="grow"></span>' +
      '<button class="btn" type="button" data-act="close-modal">닫기</button>';
    openModal('detail');
  }

  function openLightbox(photo, cap) {
    if (!photo) return;
    $('lbImg').src = photo;
    $('lbCap').textContent = cap || '';
    $('lightbox').hidden = false;
  }

  /* ── 삭제 ──────────────────────────────────────────────── */
  function deleteNote(id) {
    var n = getNote(id); if (!n) return;
    var label = n.title || '이 주석';
    if (!confirm('「' + label + '」 주석을 지울까요?\n지우면 되돌릴 수 없습니다.')) return;
    state.notes = state.notes.filter(function (x) { return x.id !== id; });
    persist();
    closeModals();
    renderAll();
    toast('🗑 「' + label + '」 주석을 지웠습니다');
  }

  /* ── 편집 (밑줄 추가) ──────────────────────────────────── */
  function resetOcrUi() {
    $('ocrStatus').hidden = true;
    $('ocrResult').hidden = true;
    $('ocrFill').style.width = '0%';
    $('ocrPct').textContent = '0%';
  }

  function openEditor(id) {
    var n = id ? getNote(id) : null;
    state.editingId = n ? n.id : null;
    state.photo = n ? (n.photo || '') : '';
    state.refs = n ? (n.refs || []).slice() : [];
    state.tags = n ? (n.tags || []).slice() : [];
    state.autoTags = {};
    state.ocrText = '';
    $('editorTitle').textContent = n ? '✏️ 주석 편집' : '＋ 밑줄 추가';
    $('fTitle').value = n ? (n.title || '') : '';
    $('fAuthor').value = n ? (n.author || '') : '';
    $('fPage').value = n ? (n.page || '') : '';
    $('fQuote').value = n ? (n.quote || '') : '';
    $('fMemo').value = n ? (n.memo || '') : '';
    $('fRefInput').value = '';
    $('fTagInput').value = '';
    $('ocrText').value = '';
    resetOcrUi();
    paintPhoto();
    renderRefChips();
    renderTopicPicker();
    $('btnDeleteEditing').hidden = !n;
    $('btnSaveNote').disabled = false;
    openModal('editor');
  }

  function paintPhoto() {
    if (state.photo) {
      $('photoImg').src = state.photo;
      $('photoPreview').hidden = false;
      $('photoEmpty').hidden = true;
    } else {
      $('photoImg').removeAttribute('src');
      $('photoPreview').hidden = true;
      $('photoEmpty').hidden = false;
    }
  }

  function closeEditor(silent) {
    if (ocr.running) cancelOcr(true);
    if (!silent) { closeModals(); }
  }

  /* 사진 → 해상도 줄이고 JPEG 압축 */
  function compressImage(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        try {
          var maxSide = 1400;
          var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
          if (!w || !h) { URL.revokeObjectURL(url); reject(new Error('empty')); return; }
          var k = Math.min(1, maxSide / Math.max(w, h));
          var cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
          var cv = document.createElement('canvas');
          cv.width = cw; cv.height = ch;
          var ctx = cv.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, cw, ch);
          ctx.drawImage(img, 0, 0, cw, ch);
          var out = cv.toDataURL('image/jpeg', 0.76);
          URL.revokeObjectURL(url);
          resolve(out);
        } catch (e) { URL.revokeObjectURL(url); reject(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('decode')); };
      img.src = url;
    });
  }

  function onPhotoFile(file) {
    if (!file) return;
    if (file.type && !/^image\//.test(file.type)) { toast('사진 파일만 올릴 수 있어요'); return; }
    $('photoEmpty').hidden = true;
    toast('📷 사진을 준비하는 중…');
    compressImage(file).then(function (dataUrl) {
      state.photo = dataUrl;
      paintPhoto();
      startOcr(dataUrl);
    }).catch(function () {
      paintPhoto();
      toast('이 사진은 브라우저에서 열 수 없어요 — JPEG 사진이나 스크린샷을 올려 주세요');
    });
  }

  /* ── OCR (Tesseract.js kor+eng) ────────────────────────── */
  function loadScriptOnce(url) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = url; s.async = true;
      s.onload = function () { resolve(); };
      s.onerror = function () { if (s.parentNode) s.parentNode.removeChild(s); reject(new Error('script load failed')); };
      document.head.appendChild(s);
    });
  }
  function ensureOcrLib() {
    if (window.Tesseract) return Promise.resolve(window.Tesseract);
    if (!ocr.libPromise) {
      ocr.libPromise = loadScriptOnce(TESS.js).then(function () {
        if (!window.Tesseract) throw new Error('Tesseract unavailable');
        return window.Tesseract;
      });
    }
    return ocr.libPromise;
  }

  function ocrLabelOf(status) {
    var s = String(status || '');
    if (s.indexOf('recognizing') >= 0) return '📖 사진 속 글자 읽는 중';
    if (s.indexOf('traineddata') >= 0) return '📚 한국어·영어 글자 사전 불러오는 중 (처음 한 번만)';
    if (s.indexOf('core') >= 0) return '⚙️ 글자 인식 엔진 준비 중';
    if (s.indexOf('initializ') >= 0) return '⚙️ 인식 준비 중';
    if (s.indexOf('loading') >= 0) return '⏳ 불러오는 중';
    return '⏳ 글자 읽는 중';
  }
  function setOcrProgress(label, pct) {
    $('ocrLabel').textContent = label;
    $('ocrPct').textContent = pct + '%';
    $('ocrFill').style.width = pct + '%';
    $('ocrBar').setAttribute('aria-valuenow', String(pct));
  }

  function cleanOcrText(raw) {
    var lines = String(raw || '').replace(/\r/g, '').split('\n').map(function (l) {
      return l.replace(/^\s+|\s+$/g, '');
    });
    var out = [];
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i];
      if (!l) {
        if (out.length && out[out.length - 1] !== '') out.push('');
        continue;
      }
      out.push(l);
    }
    while (out.length && out[0] === '') out.shift();
    while (out.length && out[out.length - 1] === '') out.pop();
    return out.join('\n');
  }

  function guessPage(text) {
    var lines = String(text || '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    var cand = [];
    for (var i = 0; i < lines.length; i++) {
      if (i < 2 || i >= lines.length - 3) {
        var m = /^[-–—(]?\s*(\d{1,4})\s*[-–—)]?$/.exec(lines[i]);
        if (m) cand.push(m[1]);
      }
    }
    return cand.length ? cand[cand.length - 1] : '';
  }

  function startOcr(dataUrl) {
    var runId = ++ocr.runId;
    ocr.running = true;
    $('ocrResult').hidden = true;
    $('ocrStatus').hidden = false;
    setOcrProgress('⏳ 글자 인식 준비 중', 0);
    ocr.progressFn = function (m) {
      if (runId !== ocr.runId || !m) return;
      var pct = Math.max(0, Math.min(100, Math.round((m.progress || 0) * 100)));
      if (m.status === 'recognizing text') setOcrProgress(ocrLabelOf(m.status), pct);
      else setOcrProgress(ocrLabelOf(m.status) + (pct > 0 ? ' ' + pct + '%' : ''), m.status === 'recognizing text' ? pct : 0);
    };
    ensureOcrLib().then(function (T) {
      if (runId !== ocr.runId) return null;
      if (!ocr.worker) {
        return T.createWorker('kor+eng', 1, {
          workerPath: TESS.worker,
          corePath: TESS.core,
          langPath: TESS.lang,
          logger: function (m) { if (ocr.progressFn) ocr.progressFn(m); }
        }).then(function (w) {
          if (runId !== ocr.runId) { try { w.terminate(); } catch (e) {} return null; }
          /* 단어 사이 띄어쓰기를 살려 "여 호 와" 처럼 글자마다 끊기지 않게 */
          return w.setParameters({ preserve_interword_spaces: '1' }).then(function () {
            ocr.worker = w;
            return w;
          }, function () { ocr.worker = w; return w; });
        });
      }
      return ocr.worker;
    }).then(function (w) {
      if (!w || runId !== ocr.runId) return null;
      return w.recognize(dataUrl).then(function (res) {
        if (runId !== ocr.runId) return;
        var text = cleanOcrText(res && res.data && res.data.text ? res.data.text : '');
        onOcrDone(text);
      });
    }).catch(function () {
      if (runId !== ocr.runId) return;
      $('ocrStatus').hidden = true;
      toast('글자를 읽지 못했습니다 — 인터넷 연결을 확인하거나 아래 입력칸에 직접 적어 주세요');
    }).then(function () {
      if (runId === ocr.runId) ocr.running = false;
    });
  }

  function cancelOcr(quiet) {
    ocr.runId++;
    ocr.running = false;
    ocr.progressFn = null;
    $('ocrStatus').hidden = true;
    if (ocr.worker) {
      try { ocr.worker.terminate(); } catch (e) {}
      ocr.worker = null;
    }
    if (!quiet) toast('글자 읽기를 그만두었습니다 — 직접 입력해 주세요');
  }

  function onOcrDone(text) {
    $('ocrStatus').hidden = true;
    state.ocrText = text;
    $('ocrText').value = text;
    $('ocrResult').hidden = false;
    if (!text) { toast('사진에서 글자를 찾지 못했어요 — 직접 입력해 주세요'); return; }
    var addedRefs = 0, addedTags = 0, gotPage = false;
    if (!$('fQuote').value.trim()) $('fQuote').value = text;
    extractRefs(text).forEach(function (r) {
      if (state.refs.indexOf(r.text) < 0) { state.refs.push(r.text); addedRefs++; }
    });
    detectTopics(text).forEach(function (t) {
      if (state.tags.indexOf(t) < 0) { state.tags.push(t); state.autoTags[t] = 1; addedTags++; }
    });
    if (!$('fPage').value.trim()) {
      var pg = guessPage(text);
      if (pg) { $('fPage').value = pg; gotPage = true; }
    }
    renderRefChips();
    renderTopicPicker();
    var bits = [];
    if (addedRefs) bits.push('성경 구절 ' + addedRefs + '개');
    if (addedTags) bits.push('주제 ' + addedTags + '개');
    if (gotPage) bits.push('쪽수 p.' + $('fPage').value);
    toast('📖 사진에서 글자를 읽었습니다' + (bits.length ? ' · ' + bits.join(' · ') + ' 자동 입력' : ' · 밑줄 문장을 다듬어 주세요'));
  }

  /* ── 편집 폼: 칩·태그 ──────────────────────────────────── */
  function renderRefChips() {
    $('refChips').innerHTML = state.refs.map(function (r) {
      return '<span class="edit-chip">📖 ' + esc(r) +
        '<button type="button" data-act="rm-ref" data-v="' + esc(r) + '" aria-label="' + esc(r) + ' 빼기">✕</button></span>';
    }).join('');
  }
  function renderTopicPicker() {
    var all = TOPIC_NAMES.slice();
    state.tags.forEach(function (t) { if (all.indexOf(t) < 0) all.push(t); });
    $('topicPicker').innerHTML = all.map(function (t) {
      var on = state.tags.indexOf(t) >= 0;
      var auto = on && state.autoTags[t];
      return '<button type="button" class="pick-chip' + (on ? ' on' : '') + (auto ? ' auto' : '') +
        '" data-act="toggle-tag" data-v="' + esc(t) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + esc(t) + '</button>';
    }).join('');
  }
  function addRefsFromText(text) {
    var found = parseRefs(text);
    var n = 0;
    found.forEach(function (r) {
      if (state.refs.indexOf(r.text) < 0) { state.refs.push(r.text); n++; }
    });
    if (n) renderRefChips();
    return { found: found.length, added: n };
  }
  function addRefFromInput() {
    var v = $('fRefInput').value.trim();
    if (!v) { $('fRefInput').focus(); return; }
    var res = addRefsFromText(v);
    if (res.found) {
      $('fRefInput').value = '';
      if (!res.added) toast('이미 들어 있는 본문입니다');
    } else {
      toast('성경 본문을 알아보지 못했어요 — 예: 사 40:31 · 롬 8:28 처럼 장:절을 적어 주세요');
    }
  }
  function addTagFromInput() {
    var v = $('fTagInput').value.trim().replace(/^#/, '').slice(0, 20);
    if (!v) { $('fTagInput').focus(); return; }
    if (state.tags.indexOf(v) < 0) { state.tags.push(v); renderTopicPicker(); }
    $('fTagInput').value = '';
  }

  function saveNote() {
    /* 입력칸에 남아 있는 본문도 반영 (알아보지 못한 글은 그대로 칩으로 남김) */
    if ($('fRefInput').value.trim()) {
      var rv = $('fRefInput').value.trim();
      addRefsFromText(rv);
      if (!parseRefs(rv).length && !parseRefsLoose(rv).length && state.refs.indexOf(rv) < 0) state.refs.push(rv.slice(0, 60));
      $('fRefInput').value = '';
    }
    var title = $('fTitle').value.trim();
    var author = $('fAuthor').value.trim();
    var page = $('fPage').value.trim().replace(/^p\.?\s*/i, '').slice(0, 12);
    var quote = $('fQuote').value.trim();
    var memo = $('fMemo').value.trim();
    if (!title && !quote && !memo) {
      toast('책 제목이나 밑줄 문장을 적어 주세요');
      $('fTitle').focus();
      return;
    }
    /* 밑줄·메모 글에서도 성경 구절과 주제를 자동으로 더 찾아 붙임 */
    var txt = quote + '\n' + memo;
    extractRefs(txt).forEach(function (r) { if (state.refs.indexOf(r.text) < 0) state.refs.push(r.text); });
    detectTopics(txt).forEach(function (t) { if (state.tags.indexOf(t) < 0) state.tags.push(t); });
    if (!title) title = state.refs.length ? (state.refs[0] + ' 묵상') : '제목 없는 주석';

    var wasEdit = !!state.editingId;
    var now = new Date().toISOString();
    if (wasEdit) {
      var n = getNote(state.editingId);
      if (!n) { toast('주석을 찾지 못했습니다'); closeEditor(true); closeModals(); renderAll(); return; }
      n.title = title; n.author = author; n.page = page; n.quote = quote; n.memo = memo;
      n.refs = state.refs.slice(); n.tags = state.tags.slice();
      n.photo = state.photo || ''; n.updatedAt = now; n.sample = false;
      if (!persist(n.id).ok) return;
    } else {
      var note = {
        id: uid(), title: title, author: author, page: page, quote: quote, memo: memo,
        refs: state.refs.slice(), tags: state.tags.slice(), photo: state.photo || '',
        createdAt: now, updatedAt: now, sample: false
      };
      state.notes.push(note);
      if (!persist(note.id).ok) { state.notes.pop(); return; }
    }
    closeEditor(true);
    closeModals();
    renderAll();
    toast(wasEdit ? '✏️ 주석을 고쳤습니다' : '💾 주석함에 저장했습니다 (' + state.notes.length + '건)');
  }

  /* ── 백업 · 동기화 ─────────────────────────────────────── */
  function buildPayload(withPhotos) {
    var notes = state.notes.map(function (n) {
      var c = {
        id: n.id, title: n.title, author: n.author, page: n.page, quote: n.quote, memo: n.memo,
        refs: (n.refs || []).slice(), tags: (n.tags || []).slice(),
        createdAt: n.createdAt, updatedAt: n.updatedAt, sample: !!n.sample
      };
      if (withPhotos) c.photo = n.photo || '';
      return c;
    });
    return { v: 1, app: 'my-commentary', exportedAt: new Date().toISOString(), notes: notes };
  }

  function exportJson() {
    var payload = buildPayload(true);
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var d = new Date();
    var name = 'my-commentary-backup-' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '.json';
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { try { URL.revokeObjectURL(a.href); } catch (e) {} a.remove(); }, 2000);
    toast('⬇ ' + name + ' 파일로 내보냈습니다 (' + state.notes.length + '건)');
  }

  function ensureLZ() {
    if (window.LZString) return Promise.resolve(window.LZString);
    return loadScriptOnce(LZ_JS).then(function () {
      if (!window.LZString) throw new Error('LZ unavailable');
      return window.LZString;
    });
  }
  function encodeCode(payload) {
    return ensureLZ().then(function (LZ) {
      return 'HMC1:' + LZ.compressToBase64(JSON.stringify(payload));
    });
  }
  function normalizeCodeInput(raw) {
    var s = String(raw || '').trim();
    var m = /[#&?]code=([^&\s]+)/.exec(s);
    if (m) { try { s = decodeURIComponent(m[1]); } catch (e) { s = m[1]; } }
    return s.replace(/\s+/g, '');
  }
  function decodeCode(raw) {
    var code = normalizeCodeInput(raw);
    if (code.indexOf('HMC1:') !== 0) return Promise.reject(new Error('format'));
    return ensureLZ().then(function (LZ) {
      var json = LZ.decompressFromBase64(code.slice(5));
      if (!json) throw new Error('broken');
      var data = JSON.parse(json);
      if (!data || !Array.isArray(data.notes)) throw new Error('broken');
      return data;
    });
  }
  function cleanIncoming(data) {
    return (data.notes || []).map(cleanNote).filter(Boolean);
  }

  function makeCode() {
    var withPhotos = $('syncWithPhotos').checked;
    var payload = buildPayload(withPhotos);
    var btn = null;
    encodeCode(payload).then(function (code) {
      state.lastCode = code;
      $('codeText').value = code;
      $('codeOut').hidden = false;
      $('qrWrap').hidden = true;
      $('qrWrap').innerHTML = '';
      $('btnQr').disabled = code.length > 1150;
      $('btnQr').title = code.length > 1150 ? '코드가 길어 QR에는 담기지 않습니다 — 「코드 복사」를 이용해 주세요' : '';
      var kb = Math.max(0.1, Math.round(code.length / 102.4) / 10);
      $('codeMeta').textContent = '주석 ' + payload.notes.length + '건 · 코드 ' + code.length.toLocaleString('ko-KR') + '자(약 ' + kb + 'KB) · ' +
        (withPhotos ? '사진 포함' : '사진 제외') +
        (code.length > 6000 ? ' — 메시지 앱에서 잘릴 수 있으니 「코드 복사」로 옮겨 주세요.' : '');
      toast('📋 동기화 코드를 만들었습니다 — 복사해서 다른 기기의 「코드 불러오기」에 붙여넣으세요');
    }).catch(function () {
      toast('동기화 코드를 만들지 못했습니다 — 인터넷 연결을 확인해 주세요');
    });
  }

  function loadCodeFromText(raw) {
    return decodeCode(raw).then(function (data) {
      var notes = cleanIncoming(data);
      showImportChoice(notes, '동기화 코드');
    }).catch(function () {
      toast('코드를 읽지 못했습니다 — 「HMC1:」으로 시작하는 코드를 그대로 붙여넣어 주세요');
    });
  }

  function showQr() {
    var code = state.lastCode;
    if (!code) return;
    if (code.length > 1150) { toast('코드가 길어 QR로는 담기지 않습니다 — 「코드 복사」를 이용해 주세요'); return; }
    var p = window.qrcode ? Promise.resolve() : loadScriptOnce(QR_JS);
    p.then(function () {
      if (!window.qrcode) throw new Error('qr');
      var qr = window.qrcode(0, 'M');
      qr.addData(code);
      qr.make();
      $('qrWrap').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 3, scalable: true });
      $('qrWrap').hidden = false;
    }).catch(function () { toast('QR을 만들지 못했습니다 — 「코드 복사」를 이용해 주세요'); });
  }

  function copyLink() {
    var code = state.lastCode;
    if (!code) return;
    var link = location.origin + location.pathname + '#code=' + encodeURIComponent(code);
    copyText(link).then(function (ok) {
      if (ok) toast(code.length > 3000 ? '🔗 링크를 복사했습니다 — 길이가 길어 일부 앱에서 잘릴 수 있으니 열리지 않으면 「코드 복사」를 쓰세요' : '🔗 링크를 복사했습니다 — 다른 기기에서 열면 이 주석을 불러올 수 있습니다');
      else toast('링크를 복사하지 못했습니다 — 「코드 복사」를 이용해 주세요');
    });
  }

  function showImportChoice(notes, sourceLabel) {
    if (!notes.length) { toast('불러올 주석이 없습니다'); return; }
    state.pendingImport = { notes: notes, source: sourceLabel };
    $('importDesc').textContent = sourceLabel + '에서 주석 ' + notes.length + '건을 찾았습니다. 이 기기에는 지금 ' + state.notes.length + '건이 있습니다.';
    $('btnImportMerge').textContent = '➕ 합치기 (기존 ' + state.notes.length + '건 유지)';
    $('btnImportReplace').textContent = '♻️ 새로 바꾸기 (' + notes.length + '건으로)';
    $('importHint').textContent = '합치기는 같은 주석(같은 ID 또는 같은 내용)이면 더 최근에 고친 쪽을 남기고 건너뜁니다. 「새로 바꾸기」는 이 기기의 주석 ' + state.notes.length + '건을 지우고 불러온 내용으로 바꿉니다.';
    openModal('importModal');
  }

  function mergeNotes(incoming) {
    var added = 0, updated = 0, skipped = 0;
    incoming.forEach(function (inc) {
      var ex = null;
      for (var i = 0; i < state.notes.length; i++) if (state.notes[i].id === inc.id) { ex = state.notes[i]; break; }
      if (!ex) {
        for (var j = 0; j < state.notes.length; j++) {
          var o = state.notes[j];
          if (o.title === inc.title && o.quote === inc.quote && (o.page || '') === (inc.page || '') && o.memo === inc.memo) { ex = o; break; }
        }
      }
      if (!ex) { state.notes.push(inc); added++; }
      else if (!ex.sample && String(inc.updatedAt) > String(ex.updatedAt)) {
        ex.title = inc.title; ex.author = inc.author; ex.page = inc.page; ex.quote = inc.quote; ex.memo = inc.memo;
        ex.refs = inc.refs; ex.tags = inc.tags; ex.photo = inc.photo || ex.photo || '';
        ex.updatedAt = inc.updatedAt; ex.sample = false;
        updated++;
      } else skipped++;
    });
    persist();
    return { added: added, updated: updated, skipped: skipped };
  }

  function doImport(mode) {
    var p = state.pendingImport;
    if (!p) return;
    var res;
    if (mode === 'replace') {
      state.notes = p.notes.slice();
      persist();
      res = '♻️ ' + p.notes.length + '건으로 바꿨습니다';
    } else {
      var m = mergeNotes(p.notes);
      res = '➕ ' + m.added + '건 추가' + (m.updated ? ' · ' + m.updated + '건 갱신' : '') + (m.skipped ? ' · ' + m.skipped + '건 그대로' : '');
    }
    state.pendingImport = null;
    closeModals();
    renderAll();
    toast(res);
  }

  /* ── 클라우드 주석함 (준비되면 켜짐) ───────────────────── */
  function sbRpc(name, body, ms) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, ms || 12000) : null;
    return fetch(SB.url + '/rest/v1/rpc/' + name, {
      method: 'POST', cache: 'no-store', mode: 'cors',
      headers: { 'apikey': SB.key, 'Authorization': 'Bearer ' + SB.key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      if (timer) clearTimeout(timer);
      return r.text().then(function (t) {
        var j = null;
        try { j = t ? JSON.parse(t) : null; } catch (e) { j = null; }
        if (!r.ok) {
          var err = new Error((j && (j.message || j.hint)) || ('HTTP ' + r.status));
          err.status = r.status;
          err.code = j && j.code;
          throw err;
        }
        return j;
      });
    }, function (e) {
      if (timer) clearTimeout(timer);
      throw e;
    });
  }

  function setCloudUi(mode) {
    cloudState = mode;
    $('cloudChecking').hidden = mode !== 'checking';
    $('cloudOff').hidden = mode !== 'off';
    $('cloudOn').hidden = mode !== 'on';
    if (mode === 'on') {
      try { var k = localStorage.getItem(LS.cloudKey); if (k && !$('cloudKey').value) $('cloudKey').value = k; } catch (e) {}
    }
  }

  function probeCloud() {
    setCloudUi('checking');
    return sbRpc('get_commentary_box', { p_key: 'probe-check' }, 9000).then(function (res) {
      if (res && res.ok) setCloudUi('on');
      else setCloudUi('off');
    }).catch(function () {
      setCloudUi('off');
    });
  }

  function saveCloudKey(key) {
    try { localStorage.setItem(LS.cloudKey, key); } catch (e) {}
  }
  function cloudErrText(e) {
    if (!e) return '연결하지 못했습니다';
    if (e.status === 404 || e.code === 'PGRST202') return '주석함이 아직 개설되지 않았습니다';
    if (e.name === 'AbortError') return '응답이 늦어 그만두었습니다';
    return '인터넷 연결을 확인해 주세요';
  }

  function cloudSave() {
    var key = $('cloudKey').value.trim();
    if (!/^[A-Za-z0-9_-]{6,64}$/.test(key)) {
      toast('주석함 코드는 영문·숫자·-·_ 6자 이상으로 정해 주세요');
      $('cloudKey').focus();
      return;
    }
    var payload = buildPayload(true);
    if (JSON.stringify(payload).length > 3900000) {
      toast('사진이 많아 클라우드 한도(약 4MB)를 넘습니다 — 사진 없이 저장하거나 JSON으로 백업해 주세요');
      return;
    }
    sbRpc('save_commentary_box', { p_key: key, p_payload: payload }, 25000).then(function (res) {
      saveCloudKey(key);
      $('cloudMeta').textContent = '마지막 클라우드 저장: ' + fmtFull(new Date().toISOString()) + ' · 주석 ' +
        (res && res.note_count != null ? res.note_count : payload.notes.length) + '건';
      toast('☁️ 주석함 「' + key + '」에 저장했습니다 — 다른 기기에서 같은 코드로 불러오세요');
    }).catch(function (e) {
      toast('☁️ 클라우드에 저장하지 못했습니다 · ' + cloudErrText(e));
    });
  }

  function cloudLoad() {
    var key = $('cloudKey').value.trim();
    if (!/^[A-Za-z0-9_-]{6,64}$/.test(key)) {
      toast('불러올 주석함 코드(영문·숫자 6자 이상)를 적어 주세요');
      $('cloudKey').focus();
      return;
    }
    sbRpc('get_commentary_box', { p_key: key }, 25000).then(function (res) {
      saveCloudKey(key);
      if (!res || !res.found || !res.payload) { toast('☁️ 주석함 「' + key + '」에 저장된 주석이 없습니다'); return; }
      var notes = cleanIncoming(res.payload);
      $('cloudMeta').textContent = '마지막 클라우드 저장: ' + fmtFull(res.updated_at || '') + ' · 주석 ' + notes.length + '건';
      showImportChoice(notes, '클라우드 주석함 「' + key + '」');
    }).catch(function (e) {
      toast('☁️ 클라우드에서 불러오지 못했습니다 · ' + cloudErrText(e));
    });
  }

  /* ── href 해시로 받은 동기화 코드 (#code=…) ────────────── */
  function handleHashImport() {
    var h = location.hash || '';
    if (h.indexOf('#code=') !== 0) return;
    var raw = h.slice(6);
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    setTimeout(function () {
      decodeCode(raw).then(function (data) {
        showImportChoice(cleanIncoming(data), '공유 링크');
      }).catch(function () { toast('링크의 동기화 코드를 읽지 못했습니다'); });
    }, 250);
  }

  /* ── 이벤트 ────────────────────────────────────────────── */
  function bindEvents() {
    /* 검색 */
    var qEl = $('q');
    qEl.addEventListener('input', function () {
      state.q = qEl.value;
      $('qClear').hidden = !qEl.value;
      renderAll();
    });
    qEl.addEventListener('search', function () {
      state.q = qEl.value;
      $('qClear').hidden = !qEl.value;
      renderAll();
    });
    $('qClear').addEventListener('click', function () {
      qEl.value = ''; state.q = '';
      $('qClear').hidden = true;
      renderAll();
      qEl.focus();
    });

    /* 성경 권 선택 */
    $('subfilter').addEventListener('change', function (e) {
      if (e.target && e.target.id === 'bookSelect') {
        state.book = e.target.value;
        renderAll();
      }
    });

    /* 카드 빈 곳 클릭 → 상세 */
    $('list').addEventListener('click', function (e) {
      if (e.target.closest('[data-act]')) return;
      var card = e.target.closest('.note-card');
      if (card) openDetail(card.getAttribute('data-id'));
    });
    $('list').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      if (e.target.closest('[data-act]')) return;
      var card = e.target.closest('.note-card');
      if (!card) return;
      e.preventDefault();
      openDetail(card.getAttribute('data-id'));
    });

    /* 상세 사진 클릭 → 크게 보기 */
    $('detailBody').addEventListener('click', function (e) {
      if (e.target && e.target.id === 'dPhoto') {
        var n = getNote(state.detailId);
        openLightbox(e.target.src, n ? citeOf(n) : '');
      }
    });
    $('lightbox').addEventListener('click', function (e) {
      if (e.target === $('lightbox') || e.target.closest('[data-act]')) $('lightbox').hidden = true;
    });

    /* 배경 클릭 (편집 중에는 닫지 않음) */
    $('backdrop').addEventListener('click', function () {
      if (!$('editor').hidden) return;
      closeModals();
    });

    /* 사진 파일 */
    $('fileCam').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      e.target.value = '';
      onPhotoFile(f);
    });
    $('fileGallery').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      e.target.value = '';
      onPhotoFile(f);
    });
    $('fileJson').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      var fr = new FileReader();
      fr.onload = function () {
        try {
          var data = JSON.parse(String(fr.result || ''));
          var arr = data && Array.isArray(data.notes) ? data.notes : (Array.isArray(data) ? data : null);
          if (!arr) throw new Error('bad');
          var notes = arr.map(cleanNote).filter(Boolean);
          showImportChoice(notes, 'JSON 파일 「' + f.name + '」');
        } catch (err) {
          toast('JSON 파일을 읽지 못했습니다 — 이 앱에서 내보낸 백업 파일인지 확인해 주세요');
        }
      };
      fr.onerror = function () { toast('파일을 읽지 못했습니다'); };
      fr.readAsText(f);
    });

    /* 바깥 영역 클릭 액션 (전체 위임) */
    document.addEventListener('click', function (e) {
      var el = e.target.closest('[data-act]');
      if (!el) return;
      var act = el.getAttribute('data-act');
      switch (act) {
        case 'theme':
          applyTheme(state.theme === 'dark' ? 'light' : 'dark');
          break;
        case 'fs':
          applyFs(el.getAttribute('data-fs'));
          break;
        case 'mode': {
          var m = el.getAttribute('data-mode');
          state.mode = m;
          if (m !== 'bible') state.book = '';
          if (m !== 'topic') state.topic = '';
          if (m !== 'book') state.bookTitle = '';
          var tabs = document.querySelectorAll('.modebar [data-act="mode"]');
          for (var i = 0; i < tabs.length; i++) {
            var on = tabs[i].getAttribute('data-mode') === m;
            tabs[i].classList.toggle('on', on);
            tabs[i].setAttribute('aria-selected', on ? 'true' : 'false');
          }
          renderAll();
          break;
        }
        case 'tab': {
          var tab = el.getAttribute('data-tab');
          if (tab === 'list') {
            closeModals();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else if (tab === 'add') {
            openEditor(null);
          } else if (tab === 'sync') {
            openSync();
          }
          break;
        }
        case 'clear-filter':
          state.q = ''; state.book = ''; state.topic = ''; state.bookTitle = '';
          $('q').value = ''; $('qClear').hidden = true;
          renderAll();
          break;
        case 'pick-book':
          state.book = String(state.book) === el.getAttribute('data-v') ? '' : el.getAttribute('data-v');
          renderAll();
          break;
        case 'pick-topic':
          state.topic = state.topic === el.getAttribute('data-v') ? '' : el.getAttribute('data-v');
          renderAll();
          break;
        case 'pick-title':
          state.bookTitle = state.bookTitle === el.getAttribute('data-v') ? '' : el.getAttribute('data-v');
          renderAll();
          break;
        case 'jump-ref': {
          var ri = bookOfRef(el.getAttribute('data-ref'));
          if (ri >= 0) {
            state.mode = 'bible'; state.book = String(ri); state.topic = ''; state.bookTitle = '';
            syncModeTabs();
            renderAll();
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else {
            state.q = el.getAttribute('data-ref'); $('q').value = state.q; $('qClear').hidden = false;
            renderAll();
          }
          break;
        }
        case 'jump-tag':
          state.mode = 'topic'; state.topic = el.getAttribute('data-tag'); state.book = ''; state.bookTitle = '';
          syncModeTabs();
          renderAll();
          window.scrollTo({ top: 0, behavior: 'smooth' });
          break;
        case 'open-detail': {
          var card = el.closest('.note-card');
          if (card) openDetail(card.getAttribute('data-id'));
          break;
        }
        case 'copy-cite': {
          var c1 = el.closest('.note-card');
          if (c1) copyCite(c1.getAttribute('data-id'));
          break;
        }
        case 'edit': {
          var c2 = el.closest('.note-card');
          if (c2) openEditor(c2.getAttribute('data-id'));
          break;
        }
        case 'delete': {
          var c3 = el.closest('.note-card');
          if (c3) deleteNote(c3.getAttribute('data-id'));
          break;
        }
        case 'copy-cite-from-detail':
          if (state.detailId) copyCite(state.detailId);
          break;
        case 'edit-from-detail': {
          var did = state.detailId;
          if (did) openEditor(did);
          break;
        }
        case 'delete-from-detail':
          if (state.detailId) deleteNote(state.detailId);
          break;
        case 'close-modal':
          closeModals();
          break;
        case 'close-editor':
          closeEditor(false);
          break;
        case 'close-lightbox':
          $('lightbox').hidden = true;
          break;
        case 'pick-camera':
          $('fileCam').click();
          break;
        case 'pick-gallery':
          $('fileGallery').click();
          break;
        case 'remove-photo':
          state.photo = '';
          paintPhoto();
          if (ocr.running) cancelOcr(true);
          toast('사진을 뺐습니다 — 글은 그대로 남아 있습니다');
          break;
        case 'ocr-cancel':
          cancelOcr(false);
          break;
        case 'ocr-to-quote':
          $('fQuote').value = $('ocrText').value.trim();
          toast('읽은 글자를 밑줄 문장 칸에 넣었습니다 — 밑줄 친 문장만 남기고 다듬어 주세요');
          $('fQuote').focus();
          break;
        case 'ocr-close':
          $('ocrResult').hidden = true;
          break;
        case 'add-ref':
          addRefFromInput();
          break;
        case 'rm-ref': {
          var v = el.getAttribute('data-v');
          state.refs = state.refs.filter(function (r) { return r !== v; });
          renderRefChips();
          break;
        }
        case 'add-tag':
          addTagFromInput();
          break;
        case 'toggle-tag': {
          var tg = el.getAttribute('data-v');
          var k = state.tags.indexOf(tg);
          if (k >= 0) state.tags.splice(k, 1);
          else state.tags.push(tg);
          renderTopicPicker();
          break;
        }
        case 'save-note':
          saveNote();
          break;
        case 'delete-editing':
          if (state.editingId) deleteNote(state.editingId);
          break;
        case 'export-json':
          exportJson();
          break;
        case 'import-json':
          $('fileJson').click();
          break;
        case 'make-code':
          makeCode();
          break;
        case 'copy-code': {
          var code = $('codeText').value;
          if (!code) break;
          copyText(code).then(function (ok) {
            toast(ok ? '📋 동기화 코드를 복사했습니다 — 카톡·메모에 붙여 다른 기기로 옮기세요' : '복사하지 못했습니다 — 코드 칸을 길게 눌러 전체 선택해 복사해 주세요');
          });
          break;
        }
        case 'qr-code':
          showQr();
          break;
        case 'copy-link':
          copyLink();
          break;
        case 'load-code':
          if (!$('codeIn').value.trim()) { toast('불러올 코드를 먼저 붙여넣어 주세요'); $('codeIn').focus(); break; }
          loadCodeFromText($('codeIn').value);
          break;
        case 'cloud-save':
          cloudSave();
          break;
        case 'cloud-load':
          cloudLoad();
          break;
        case 'import-merge':
          doImport('merge');
          break;
        case 'import-replace':
          doImport('replace');
          break;
        default:
          break;
      }
    });

    /* 편집 폼 입력칸: Enter 로 바로 추가 */
    $('fRefInput').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); addRefFromInput(); }
    });
    $('fTagInput').addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); addTagFromInput(); }
    });
    $('fRefInput').addEventListener('blur', function () {
      if ($('fRefInput').value.trim() && parseRefs($('fRefInput').value).length) addRefFromInput();
    });

    /* ESC: 편집 중이 아닐 때만 닫기 */
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (!$('lightbox').hidden) { $('lightbox').hidden = true; return; }
      if (!$('editor').hidden) return;
      if (!$('backdrop').hidden) closeModals();
    });
  }

  function syncModeTabs() {
    var tabs = document.querySelectorAll('.modebar [data-act="mode"]');
    for (var i = 0; i < tabs.length; i++) {
      var on = tabs[i].getAttribute('data-mode') === state.mode;
      tabs[i].classList.toggle('on', on);
      tabs[i].setAttribute('aria-selected', on ? 'true' : 'false');
    }
  }

  function openSync() {
    openModal('syncModal');
    $('codeOut').hidden = true;
    $('qrWrap').hidden = true;
    probeCloud();
  }

  function buildBookList() {
    var dl = $('bookList');
    dl.innerHTML = BOOKS.map(function (b) {
      return '<option value="' + esc(b.ko) + '">약어 ' + esc(b.ab[0]) + '</option>';
    }).join('');
  }

  /* ── 시작 ──────────────────────────────────────────────── */
  function init() {
    loadStore();
    loadSettings();
    buildBookList();
    bindEvents();
    renderAll();
    handleHashImport();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
