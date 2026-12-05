/* =========================================================
   CPC 늘푸른 대학 — 통합 웹앱
   등록 신청서 · 입구 출석 QR · 반별 명단 · 매일성경 누적
   ========================================================= */
(function () {
  'use strict';

  /* ---------- 설정 ---------- */
  var API_URL = 'https://script.google.com/macros/s/AKfycbz5KuqQROrwZoOrge_dsWbDwjl1C3gXw618ronwwky4aqVDHg9REcXeaFsNwuIgklT-Eg/exec';
  var VERSION = '20261205a';
  var LS = {
    state: 'ev_state_v1',
    thumbs: 'ev_thumbs_v1',
    token: 'ev_token_v1',
    me: 'ev_me_v1',
    draft: 'ev_draft_v1'
  };

  var WD = ['일', '월', '화', '수', '목', '금', '토'];

  var S = {
    mode: '',
    loaded: false,
    loading: false,
    admin: false,
    token: '',
    cfg: null,
    students: [],
    thumbs: {},
    photoV: '',
    att: { date: '', ids: [] },
    attHistory: null,
    bible: { today: [], stats: {} },
    tab: 'students',
    q: '',
    klass: '',
    feeFilter: '',
    attendDate: '',
    bibleFilter: 'month',
    showAllDates: false,
    me: '',
    photoCache: {}
  };

  var DEFAULT_CFG = {
    school: 'CPC 늘푸른 대학',
    church: '세리토스 장로교회',
    term: '2027 봄학기',
    termStart: '',
    termEnd: '',
    meetDay: '매주 금요일',
    meetTime: '9:30 – 2:00',
    place: 'Faith Center 2층 예배실',
    qualify: '65세 이상',
    fee: 100,
    feeNote: '학기 회비는 신청서 제출 시 함께 납부해 주세요.',
    staff: [
      { role: '총무', name: '이병구 집사', phone: '562-455-5011' },
      { role: '학감', name: '유효석 목사', phone: '714-837-8811' }
    ],
    classes: [],
    bibleGoal: 20,
    giftNote: '매일성경 묵상을 꾸준히 하신 분께 선물을 드립니다.',
    dailyWord: 'https://heaven0115.github.io/harvestermusicmission/daily-word/',
    noticeReg: ''
  };

  /* ---------- 유틸 ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(v) {
    return String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function nz(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/[\u2018\u2019\u2032]/g, "'")
      .replace(/[\u201C\u201D\u2033]/g, '"')
      .replace(/\u00A0/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseYmd(s) { return new Date(String(s || '').slice(0, 10) + 'T12:00:00'); }
  function todayStr() { return S.att && S.att.date ? S.att.date : ymd(new Date()); }
  function fmtKoDate(s) {
    var d = parseYmd(s);
    if (isNaN(d.getTime())) return s || '';
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WD[d.getDay()] + ')';
  }
  function fmtNum(v) { return Number(v || 0).toLocaleString('ko-KR'); }
  function money(v) { return '$' + fmtNum(v); }
  function storeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function storeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function storeDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function jsonGet(k) { try { var v = storeGet(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function jsonSet(k, v) { try { storeSet(k, JSON.stringify(v)); } catch (e) {} }
  function digits(s) { return String(s || '').replace(/[^0-9]/g, ''); }

  function toast(msg, kind) {
    var el = $('#toast');
    el.textContent = msg;
    el.className = 'toast' + (kind === 'err' ? ' is-err' : kind === 'ok' ? ' is-ok' : '');
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.hidden = true; }, 3200);
  }

  function busy(on) {
    S.loading = !!on;
    var bar = $('#loading-bar');
    if (bar) bar.hidden = !on;
  }

  /* ---------- API ---------- */
  function qs(obj) {
    var out = [];
    for (var k in obj) if (obj[k] !== undefined && obj[k] !== null) out.push(encodeURIComponent(k) + '=' + encodeURIComponent(obj[k]));
    return out.join('&');
  }
  function apiGet(params) {
    if (!API_URL || API_URL.indexOf('__API') === 0) return Promise.reject(new Error('서버 주소가 설정되지 않았습니다.'));
    return fetch(API_URL + '?' + qs(params), { method: 'GET', cache: 'no-store' })
      .then(function (r) { return r.json(); });
  }
  function apiPost(body) {
    if (!API_URL || API_URL.indexOf('__API') === 0) return Promise.reject(new Error('서버 주소가 설정되지 않았습니다.'));
    return fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
      redirect: 'follow'
    }).then(function (r) { return r.json(); });
  }

  /* ---------- 상태 ---------- */
  function token() { return S.token || ''; }

  function applyState(st, fromCache) {
    if (!st || !st.ok) return;
    S.cfg = Object.assign({}, DEFAULT_CFG, st.cfg || {});
    if (!S.cfg.classes || !S.cfg.classes.length) S.cfg.classes = DEFAULT_CFG.classes || [];
    S.students = st.students || [];
    S.att = st.att || { date: ymd(new Date()), ids: [] };
    S.bible = st.bible || { today: [], stats: {} };
    S.attHistory = st.attHistory || S.attHistory;
    S.photoV = st.photoV || S.photoV;
    S.admin = !!st.admin;
    S.loaded = true;
    if (!S.attendDate) S.attendDate = S.att.date;
    if (fromCache) S.fromCache = true;
    renderChrome();
  }

  function loadState() {
    var cached = jsonGet(LS.state);
    if (cached) applyState(cached, true);
    if (!API_URL || API_URL.indexOf('__API') === 0) {
      S.cfg = S.cfg || Object.assign({}, DEFAULT_CFG, { classes: defaultClasses() });
      S.loaded = true;
      renderChrome(); render();
      return Promise.resolve();
    }
    busy(true);
    return apiGet({ action: 'state', token: token() })
      .then(function (st) {
        if (!st.ok) throw new Error(st.message || '자료를 불러오지 못했습니다.');
        applyState(st, false);
        jsonSet(LS.state, st);
        S.fromCache = false;
        loadThumbs();
        renderChrome(); render();
      })
      .catch(function (err) {
        if (!cached) toast('자료를 불러오지 못했습니다 — ' + (err.message || err), 'err');
      })
      .then(function () { busy(false); });
  }

  function reload() {
    return apiGet({ action: 'state', token: token() }).then(function (st) {
      if (st.ok) { applyState(st, false); jsonSet(LS.state, st); loadThumbs(); }
      return st;
    });
  }

  function loadThumbs() {
    var cached = jsonGet(LS.thumbs);
    if (cached && cached.v === S.photoV && cached.map) {
      S.thumbs = cached.map;
      render();
      return;
    }
    if (cached && cached.map && !Object.keys(S.thumbs).length) S.thumbs = cached.map;
    apiGet({ action: 'photos', since: '' }).then(function (r) {
      if (r && r.ok && r.thumbs) {
        S.thumbs = r.thumbs;
        jsonSet(LS.thumbs, { v: r.v, map: r.thumbs });
        render();
      }
    }).catch(function () {});
  }

  function defaultClasses() {
    return [
      { id: 'dance', name: '무용반' }, { id: 'guitar', name: '기타반' }, { id: 'praise', name: '찬양반' },
      { id: 'calligraphy', name: '서예반' }, { id: 'smart', name: '스마트폰반' },
      { id: 'linedance', name: '라인댄스반' }, { id: 'harp', name: '크로마 하프반' }
    ];
  }
  function classNames() {
    return (S.cfg && S.cfg.classes || []).map(function (c) { return c.name; }).filter(Boolean);
  }
  function studentsByKlass(name) {
    return S.students.filter(function (s) { return !name || !name || s.klass === name; });
  }
  function studentById(id) {
    for (var i = 0; i < S.students.length; i++) if (S.students[i].id === String(id)) return S.students[i];
    return null;
  }
  function initials(name) { return String(name || '?').slice(-2); }

  function avatarHtml(s, cls) {
    var id = typeof s === 'string' ? s : s.id;
    var name = typeof s === 'string' ? '' : s.name;
    var thumb = S.thumbs[id] || '';
    if (thumb && thumb.length < 300) thumb = '';
    var c = 'avatar' + (cls ? ' ' + cls : '');
    if (thumb) return '<img class="' + c + '" src="' + thumb + '" alt="' + esc(name) + '">';
    return '<span class="' + c + '" aria-hidden="true">' + esc(initials(name)) + '</span>';
  }

  /* ---------- 라우팅 ---------- */
  function readMode() {
    var q = new URLSearchParams(location.search);
    var m = q.get('mode') || '';
    if (m === 'register' || m === 'checkin' || m === 'bible' || m === 'admin' || m === 'roster') return m;
    return '';
  }

  var NAV_HIST = [];
  function go(mode, params, skipHist) {
    if (!skipHist && mode !== S.mode) NAV_HIST.push(S.mode || '');
    var url = new URL(location.href);
    url.search = '';
    if (mode) url.searchParams.set('mode', mode);
    if (params) for (var k in params) url.searchParams.set(k, params[k]);
    history.pushState({}, '', url.toString());
    S.mode = mode || '';
    S.regDone = null;
    renderChrome();
    render();
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  }

  window.addEventListener('popstate', function () {
    S.mode = readMode();
    renderChrome();
    render();
  });

  function renderChrome() {
    var cfg = S.cfg || DEFAULT_CFG;
    var sub = $('#brand-sub');
    if (sub) sub.textContent = (cfg.church || '세리토스 장로교회') + (cfg.term ? ' · ' + cfg.term : '');
    var lock = $('#btn-lock');
    if (lock) lock.hidden = !S.admin;
    var back = $('#btn-back');
    if (back) back.hidden = !S.mode;
    var home = $('#btn-home');
    if (home) home.hidden = !S.mode;
    var foot = $('#site-foot');
    if (foot) {
      var staff = (cfg.staff || []).map(function (p) {
        return '<b>' + esc(p.role) + '</b> ' + esc(p.name) + (p.phone ? ' <a href="tel:' + esc(digits(p.phone)) + '">' + esc(p.phone) + '</a>' : '');
      }).join(' &nbsp;·&nbsp; ');
      foot.innerHTML = esc(cfg.school || 'CPC 늘푸른 대학') + ' · ' + esc(cfg.church || '') +
        '<br>' + staff;
    }
    document.title = (cfg.school || '늘푸른 대학') + ' · ' + (cfg.church || '세리토스 장로교회');
  }

  function render() {
    var view = $('#view');
    if (!view) return;
    if (!S.loaded) {
      view.innerHTML = '<div class="card center muted" style="padding:40px">불러오는 중입니다…</div>';
      return;
    }
    if (S.mode === 'register') return renderRegister(view);
    if (S.mode === 'checkin') return renderCheckin(view);
    if (S.mode === 'bible') return renderBible(view);
    if (S.mode === 'admin' || S.mode === 'roster') return renderAdmin(view);
    return renderHome(view);
  }

  /* ---------- 홈 ---------- */
  function renderHome(view) {
    var cfg = S.cfg;
    var attN = (S.att.ids || []).length;
    var bibleN = (S.bible.today || []).length;
    var total = S.students.length;
    var html = '' +
      '<section class="hero">' +
        '<div class="hero-eyebrow">Cerritos Presbyterian Church</div>' +
        '<h1>' + esc(cfg.school || '늘푸른 대학') + '</h1>' +
        '<p>' + esc(cfg.term || '') + ' · ' + esc(cfg.meetDay || '') + ' ' + esc(cfg.meetTime || '') +
          (cfg.place ? ' · ' + esc(cfg.place) : '') + '</p>' +
        '<div class="hero-stats">' +
          '<div class="hero-stat"><b>' + fmtNum(total) + '</b><span>등록 인원</span></div>' +
          '<div class="hero-stat"><b>' + fmtNum(attN) + '</b><span>오늘 출석</span></div>' +
          '<div class="hero-stat"><b>' + fmtNum(bibleN) + '</b><span>오늘 매일성경</span></div>' +
        '</div>' +
      '</section>' +
      (cfg.noticeReg ? '<div class="notice"><span>📌</span><div>' + esc(cfg.noticeReg) + '</div></div>' : '') +
      '<div class="tiles">' +
        tile('register', '📝', '등록 신청서', '새 학기 등록을 신청합니다') +
        tile('checkin', '✅', '오늘 출석 체크', '이름을 눌러 출석을 남깁니다') +
        tile('bible', '📖', '오늘의 매일성경', '말씀 듣고 묵상 체크 · 누적 순위') +
        (S.admin
          ? '<a class="tile is-admin" href="#" data-act="admin-open"><span class="tile-ico">🔐</span><b>관리자 화면</b><span>신청서 · 명단 · 출석 · 설정</span></a>'
          : '<a class="tile is-admin" href="#" data-act="admin-login"><span class="tile-ico">🔐</span><b>목사님 · 관리자</b><span>코드를 입력하면 열립니다</span></a>') +
      '</div>' +
      '<div class="card" style="margin-top:16px">' +
        '<div class="card-head"><h3>이번 학기 안내</h3><span class="badge badge-gold">' + esc(cfg.term || '') + '</span></div>' +
        '<div class="detail-rows">' +
          row('신청 자격', esc(cfg.qualify || '65세 이상')) +
          row('학기 기간', esc(cfg.termStart ? fmtKoDate(cfg.termStart) : '') + (cfg.termEnd ? ' ~ ' + fmtKoDate(cfg.termEnd) : '')) +
          row('모임', esc((cfg.meetDay || '') + ' ' + (cfg.meetTime || ''))) +
          row('장소', esc(cfg.place || '')) +
          row('회비', '<b>' + money(cfg.fee) + '</b> <span class="muted small">' + esc(cfg.feeNote || '') + '</span>') +
          row('반', classNames().map(function (n) { return '<span class="badge">' + esc(n) + '</span>'; }).join(' ')) +
        '</div>' +
      '</div>';
    view.innerHTML = html;
  }
  function tile(mode, ico, title, sub) {
    return '<a class="tile" href="#" data-act="go" data-mode="' + mode + '">' +
      '<span class="tile-ico">' + ico + '</span><b>' + esc(title) + '</b><span>' + esc(sub) + '</span></a>';
  }
  function row(label, valHtml) {
    return '<div><dt>' + esc(label) + '</dt><dd>' + valHtml + '</dd></div>';
  }

  /* ---------- 등록 신청서 ---------- */
  function renderRegister(view) {
    if (S.regDone) { view.innerHTML = registerDoneHtml(S.regDone.st, S.regDone.updated); return; }
    var cfg = S.cfg;
    var draft = jsonGet(LS.draft) || {};
    var classes = S.cfg.classes && S.cfg.classes.length ? S.cfg.classes : defaultClasses();
    var html = '' +
      '<div class="card">' +
        '<div class="card-head"><h2>' + esc(cfg.term || '') + ' 등록 신청서</h2></div>' +
        '<div class="ps-info small" style="background:var(--green-l);border-radius:12px;padding:12px 14px">' +
          '<b>신청 자격</b> ' + esc(cfg.qualify || '65세 이상') + '<br>' +
          '<b>학기</b> ' + esc(cfg.termStart ? fmtKoDate(cfg.termStart) : '') + (cfg.termEnd ? ' ~ ' + fmtKoDate(cfg.termEnd) : '') +
            ' · ' + esc(cfg.meetDay || '') + ' ' + esc(cfg.meetTime || '') + '<br>' +
          '<b>장소</b> ' + esc(cfg.place || '') + '<br>' +
          '<b>회비</b> ' + money(cfg.fee) + ' <span class="muted">' + esc(cfg.feeNote || '') + '</span>' +
        '</div>' +
        '<form id="reg-form" autocomplete="on" novalidate style="margin-top:16px">' +
          '<div class="form-grid">' +
            field('이름', '<input class="input" name="name" id="rg-name" value="' + esc(draft.name || '') + '" placeholder="홍길동" autocomplete="name" required>', true) +
            field('생년월일', '<input class="input" name="birth" id="rg-birth" value="' + esc(draft.birth || '') + '" placeholder="1948-03-15" inputmode="numeric">') +
            field('출석 교회', '<input class="input" name="church" id="rg-church" value="' + esc(draft.church || '') + '" placeholder="세리토스 장로교회">', false, 'span-2') +
            field('주소 (Street)', '<input class="input" name="street" id="rg-street" value="' + esc(draft.street || '') + '" placeholder="17803 Martha Pl" autocomplete="address-line1">', false, 'span-2') +
            field('City', '<input class="input" name="city" id="rg-city" value="' + esc(draft.city || '') + '" placeholder="Cerritos" autocomplete="address-level2">') +
            field('State / Zip', '<div style="display:flex;gap:8px"><input class="input" name="state" id="rg-state" value="' + esc(draft.state || 'CA') + '" placeholder="CA" style="max-width:96px" autocomplete="address-level1"><input class="input" name="zip" id="rg-zip" value="' + esc(draft.zip || '') + '" placeholder="90703" inputmode="numeric" autocomplete="postal-code"></div>') +
            field('전화번호', '<input class="input" name="phone" id="rg-phone" value="' + esc(draft.phone || '') + '" placeholder="562-555-0100" inputmode="tel" autocomplete="tel" required>', true) +
            field('비상연락처', '<input class="input" name="emergency" id="rg-emergency" value="' + esc(draft.emergency || '') + '" placeholder="자녀 전화번호" inputmode="tel">') +
            '<div class="field span-2">' +
              '<div class="label">특별활동(반) 선택 <span class="req">*</span> <span class="muted small">하나만 선택해 주세요</span></div>' +
              '<div class="class-grid" id="rg-classes">' +
                classes.map(function (c) {
                  return '<label class="class-opt"><input type="radio" name="klass" value="' + esc(c.name) + '"' +
                    (draft.klass === c.name ? ' checked' : '') + '><span>' + esc(c.name) +
                    (c.teacher ? '<small>' + esc(c.teacher) + '</small>' : '') + '</span></label>';
                }).join('') +
              '</div>' +
            '</div>' +
            '<div class="field span-2">' +
              '<div class="label">서명</div>' +
              '<div class="sign-pad" id="sign-pad"><canvas id="sign-canvas"></canvas><span class="sign-hint">손가락으로 서명해 주세요 (선택)</span></div>' +
              '<div style="display:flex;gap:8px;margin-top:8px"><button type="button" class="btn btn-ghost btn-sm" data-act="sign-clear">다시 서명</button></div>' +
            '</div>' +
            '<div class="field span-2">' +
              '<label class="class-opt" style="border-style:solid"><input type="checkbox" id="rg-agree"><span>본인은 위 내용으로 CPC 늘푸른 대학에 입학을 신청합니다. <small>개인정보는 대학 운영 목적으로만 사용됩니다.</small></span></label>' +
            '</div>' +
          '</div>' +
          '<div style="display:flex;gap:8px;margin-top:18px;flex-wrap:wrap">' +
            '<button type="submit" class="btn btn-primary btn-lg" style="flex:1" id="rg-submit">등록 신청서 제출</button>' +
            '<button type="button" class="btn btn-ghost btn-lg" data-act="go" data-mode="">취소</button>' +
          '</div>' +
        '</form>' +
      '</div>';
    view.innerHTML = html;
    initSignature();
    var cbox = $('#rg-classes');
    if (cbox) {
      var syncClass = function () {
        $$('.class-opt', cbox).forEach(function (lab) {
          var inp = lab.querySelector('input');
          lab.classList.toggle('is-on', !!(inp && inp.checked));
        });
      };
      cbox.addEventListener('change', syncClass);
      syncClass();
    }
    var form = $('#reg-form');
    form.addEventListener('submit', onRegisterSubmit);
    form.addEventListener('input', saveDraft);
    form.addEventListener('change', saveDraft);
  }

  function field(label, inputHtml, req, cls) {
    return '<div class="field ' + (cls || '') + '"><label>' + esc(label) + (req ? ' <span class="req">*</span>' : '') + '</label>' + inputHtml + '</div>';
  }

  function saveDraft() {
    var f = $('#reg-form');
    if (!f) return;
    var d = {};
    ['name', 'birth', 'church', 'street', 'city', 'state', 'zip', 'phone', 'emergency'].forEach(function (k) {
      var el = f.elements[k];
      if (el) d[k] = nz(el.value);
    });
    var sel = f.querySelector('input[name="klass"]:checked');
    d.klass = sel ? sel.value : '';
    jsonSet(LS.draft, d);
  }

  var SIGN = { pad: null, canvas: null, ctx: null, drawn: false, last: null };

  function initSignature() {
    var pad = $('#sign-pad');
    var canvas = $('#sign-canvas');
    if (!pad || !canvas) return;
    SIGN.pad = pad; SIGN.canvas = canvas; SIGN.drawn = false;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    function size() {
      var r = pad.getBoundingClientRect();
      var img = SIGN.drawn ? canvas.toDataURL() : null;
      canvas.width = Math.max(300, Math.round(r.width * dpr));
      canvas.height = Math.max(150, Math.round(r.height * dpr));
      var ctx = canvas.getContext('2d');
      ctx.scale(1, 1);
      ctx.lineWidth = 2.6 * dpr;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#1c2b22';
      SIGN.ctx = ctx;
      if (img) {
        var im = new Image();
        im.onload = function () { try { ctx.drawImage(im, 0, 0, canvas.width, canvas.height); } catch (e) {} };
        im.src = img;
      }
    }
    size();
    window.addEventListener('resize', function () { size(); });
    function pos(e) {
      var r = canvas.getBoundingClientRect();
      var t = e.touches ? e.touches[0] : e;
      return { x: (t.clientX - r.left) * (canvas.width / r.width), y: (t.clientY - r.top) * (canvas.height / r.height) };
    }
    function start(e) {
      e.preventDefault();
      SIGN.last = pos(e);
      SIGN.drawn = true;
      pad.classList.add('has-ink');
      draw(e);
    }
    function draw(e) {
      if (!SIGN.last) return;
      e.preventDefault();
      var p = pos(e);
      var c = SIGN.ctx;
      c.beginPath();
      c.moveTo(SIGN.last.x, SIGN.last.y);
      c.lineTo(p.x, p.y);
      c.stroke();
      SIGN.last = p;
    }
    function end(e) { SIGN.last = null; }
    canvas.addEventListener('pointerdown', start);
    canvas.addEventListener('pointermove', function (e) { if (SIGN.last) draw(e); });
    window.addEventListener('pointerup', end);
    canvas.addEventListener('touchstart', start, { passive: false });
    canvas.addEventListener('touchmove', draw, { passive: false });
    canvas.addEventListener('touchend', end);
  }

  function signDataUrl() {
    if (!SIGN.canvas || !SIGN.drawn) return '';
    try {
      var c = SIGN.canvas;
      var ctx = c.getContext('2d');
      var d = ctx.getImageData(0, 0, c.width, c.height).data;
      var minX = c.width, minY = c.height, maxX = 0, maxY = 0, any = false;
      for (var y = 0; y < c.height; y += 2) {
        for (var x = 0; x < c.width; x += 2) {
          if (d[(y * c.width + x) * 4 + 3] > 40) {
            any = true;
            if (x < minX) minX = x; if (x > maxX) maxX = x;
            if (y < minY) minY = y; if (y > maxY) maxY = y;
          }
        }
      }
      if (!any) return '';
      var padX = 10, padY = 10;
      minX = Math.max(0, minX - padX); minY = Math.max(0, minY - padY);
      maxX = Math.min(c.width, maxX + padX); maxY = Math.min(c.height, maxY + padY);
      var out = document.createElement('canvas');
      out.width = maxX - minX; out.height = maxY - minY;
      out.getContext('2d').drawImage(c, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
      var scale = Math.min(1, 560 / out.width);
      if (scale < 1) {
        var o2 = document.createElement('canvas');
        o2.width = Math.round(out.width * scale); o2.height = Math.round(out.height * scale);
        o2.getContext('2d').drawImage(out, 0, 0, o2.width, o2.height);
        out = o2;
      }
      return out.toDataURL('image/png');
    } catch (e) { return ''; }
  }

  function onRegisterSubmit(e) {
    e.preventDefault();
    var f = e.target;
    var body = {
      name: nz(f.elements.name.value),
      birth: nz(f.elements.birth.value),
      church: nz(f.elements.church.value),
      street: nz(f.elements.street.value),
      city: nz(f.elements.city.value),
      state: nz(f.elements.state.value),
      zip: nz(f.elements.zip.value),
      phone: nz(f.elements.phone.value),
      emergency: nz(f.elements.emergency.value),
      klass: '',
      signature: signDataUrl()
    };
    var sel = f.querySelector('input[name="klass"]:checked');
    body.klass = sel ? sel.value : '';
    if (!body.name) { toast('이름을 입력해 주세요.', 'err'); f.elements.name.focus(); return; }
    if (!digits(body.phone)) { toast('전화번호를 입력해 주세요.', 'err'); f.elements.phone.focus(); return; }
    if (!body.klass) { toast('특별활동(반)을 하나 선택해 주세요.', 'err'); return; }
    if (!$('#rg-agree').checked) { toast('아래 동의란에 체크해 주세요.', 'err'); $('#rg-agree').focus(); return; }
    var btn = $('#rg-submit');
    btn.disabled = true; btn.textContent = '보내는 중…';
    storeDel(LS.draft);
    apiPost({ action: 'register', student: body }).then(function (r) {
      if (!r.ok) throw new Error(r.message || '등록하지 못했습니다.');
      var st = r.student || body;
      showRegisterDone(st, r.updated);
      reload();
    }).catch(function (err) {
      toast(err.message || '등록하지 못했습니다. 잠시 뒤 다시 시도해 주세요.', 'err');
      btn.disabled = false; btn.textContent = '등록 신청서 제출';
    });
  }

  function showRegisterDone(st, updated) {
    S.regDone = { st: st, updated: updated };
    render();
    window.scrollTo(0, 0);
  }

  function registerDoneHtml(st, updated) {
    var cfg = S.cfg;
    var notice = updated ? '이전에 낸 신청서를 새 내용으로 고쳤습니다.' : '등록 신청이 접수되었습니다.';
    return '' +
      '<div class="card center" style="padding:28px 20px">' +
        '<div style="font-size:52px;line-height:1">🌿</div>' +
        '<h2 style="margin-top:10px">' + esc(notice) + '</h2>' +
        '<p style="font-size:18px"><b>' + esc(st.name) + '</b> 님 · <b>' + esc(st.klass || '') + '</b></p>' +
        '<p class="muted">' + esc(cfg.term || '') + ' · ' + esc(cfg.meetDay || '') + ' ' + esc(cfg.meetTime || '') + '<br>' + esc(cfg.place || '') + '</p>' +
        '<div class="notice" style="text-align:left">회비 <b>' + money(cfg.fee) + '</b>은 현장에서 총무님께 납부해 주세요.<br>납부하시면 영수증을 드립니다.</div>' +
        '<div style="display:flex;gap:8px;margin-top:18px;flex-wrap:wrap">' +
          '<button class="btn btn-ghost" data-act="go" data-mode="register" style="flex:1">다른 분 신청서 작성</button>' +
          '<button class="btn btn-primary" data-act="go" data-mode="" style="flex:1">처음 화면으로</button>' +
        '</div>' +
      '</div>';
  }

  /* ---------- 출석 체크 ---------- */
  function renderCheckin(view) {
    var cfg = S.cfg;
    var date = todayStr();
    var ids = S.att.ids || [];
    var inSet = {};
    ids.forEach(function (i) { inSet[i] = 1; });
    var q = nz(S.q).toLowerCase();
    var list = S.students.filter(function (s) {
      if (S.klass && s.klass !== S.klass) return false;
      if (q && String(s.name).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var me = S.me ? studentById(S.me) : null;
    var meIn = me ? !!inSet[me.id] : false;
    var html = '' +
      '<div class="checkin-head">' +
        '<h2>오늘 출석 ' + fmtNum(ids.length) + '명</h2>' +
        '<p>' + fmtKoDate(date) + ' · ' + esc(cfg.term || '') + '</p>' +
        '<div class="checkin-count"><span>등록 <b>' + fmtNum(S.students.length) + '</b>명</span><span>출석 <b>' + fmtNum(ids.length) + '</b>명</span></div>' +
      '</div>' +
      (me ? '<div class="me-banner">' +
        avatarHtml(me) +
        '<div style="flex:1;min-width:140px"><div class="who">' + esc(me.name) + ' 님</div><div class="small muted">' + esc(me.klass || '') + '</div></div>' +
        (meIn
          ? '<span class="badge badge-ok" style="font-size:15px;padding:8px 14px">✓ 오늘 출석 완료</span>'
          : '<button class="btn btn-gold btn-lg" data-act="checkin-one" data-id="' + esc(me.id) + '">출석하기</button>') +
        '</div>' : '') +
      '<div class="toolbar">' +
        '<input class="search" id="ck-q" placeholder="이름으로 찾기" value="' + esc(S.q) + '" autocomplete="off">' +
      '</div>' +
      '<div class="chip-row" style="margin-bottom:12px">' +
        '<button class="chip ' + (!S.klass ? 'is-on' : '') + '" data-act="ck-class" data-klass="">전체</button>' +
        classNames().map(function (n) {
          return '<button class="chip ' + (S.klass === n ? 'is-on' : '') + '" data-act="ck-class" data-klass="' + esc(n) + '">' + esc(n) + '</button>';
        }).join('') +
      '</div>' +
      (list.length
        ? '<div class="grid-people" id="ck-grid">' + list.map(function (s) {
            return '<button class="person-card ' + (inSet[s.id] ? 'is-in' : '') + '" data-act="checkin-ask" data-id="' + esc(s.id) + '">' +
              avatarHtml(s) + '<span style="min-width:0"><b>' + esc(s.name) + '</b><small>' + esc(s.klass || '') + '</small></span></button>';
          }).join('') + '</div>'
        : '<div class="card center muted">' + (q ? '이름을 찾지 못했습니다. 교회에 등록된 이름인지 확인해 주세요.' : '등록된 명단이 아직 없습니다.') + '</div>') +
      (S.students.length ? '' : '<div style="margin-top:14px"><button class="btn btn-soft btn-block" data-act="go" data-mode="register">처음이시면 등록 신청서를 먼저 내주세요</button></div>');
    view.innerHTML = html;
    var inp = $('#ck-q');
    if (inp) {
      inp.addEventListener('input', function () {
        S.q = inp.value;
        var q2 = nz(inp.value).toLowerCase();
        $$('#ck-grid .person-card').forEach(function (el) {
          var name = el.querySelector('b').textContent.toLowerCase();
          el.style.display = (!q2 || name.indexOf(q2) > -1) ? '' : 'none';
          var kl = el.querySelector('small').textContent;
          if (S.klass && kl !== S.klass) el.style.display = 'none';
        });
      });
    }
  }

  function checkinAsk(id) {
    var s = studentById(id);
    if (!s) return;
    if ((S.att.ids || []).indexOf(s.id) > -1) {
      toast(s.name + ' 님은 오늘 이미 출석하셨습니다.', 'ok');
      return;
    }
    openModal('' +
      '<div class="modal-head"><div><h3>' + esc(s.name) + ' 님</h3><p>' + esc(s.klass || '') + ' · ' + fmtKoDate(todayStr()) + '</p></div>' +
      '<button class="modal-close" data-act="modal-close">✕</button></div>' +
      '<div class="center" style="padding:6px 0 4px">' + avatarHtml(s, 'avatar-lg') + '</div>' +
      '<p class="center" style="font-size:18px;margin-top:12px">이분이 맞으시면 아래 버튼을 눌러 주세요.</p>' +
      '<div class="modal-foot">' +
        '<button class="btn btn-ghost" data-act="modal-close">아니에요</button>' +
        '<button class="btn btn-primary btn-lg" data-act="checkin-one" data-id="' + esc(s.id) + '">출석 완료</button>' +
      '</div>');
  }

  function checkinOne(id) {
    var s = studentById(id);
    closeModal();
    if (!s) return;
    apiPost({ action: 'checkin', studentId: s.id, date: todayStr(), method: 'qr' }).then(function (r) {
      if (!r.ok) throw new Error(r.message || '출석을 남기지 못했습니다.');
      S.att.ids = r.ids || S.att.ids;
      S.me = s.id; storeSet(LS.me, s.id);
      var cached = jsonGet(LS.state);
      if (cached && cached.att) { cached.att.ids = S.att.ids; jsonSet(LS.state, cached); }
      toast(r.already ? (s.name + ' 님은 이미 출석했습니다.') : (s.name + ' 님, 출석 완료! 🎉'), 'ok');
      render();
    }).catch(function (err) {
      toast(err.message || '출석을 남기지 못했습니다.', 'err');
    });
  }

  /* ---------- 매일성경 ---------- */
  function renderBible(view) {
    var cfg = S.cfg;
    var today = todayStr();
    var todayIds = S.bible.today || [];
    var me = S.me ? studentById(S.me) : null;
    var meDone = me ? todayIds.indexOf(me.id) > -1 : false;
    var stats = S.bible.stats || {};
    var key = S.bibleFilter;
    var list = S.students.map(function (s) {
      var st = stats[s.id] || {};
      return { s: s, n: st[key] || 0, last: st.last || '', all: st.all || 0 };
    }).filter(function (x) { return x.all > 0; });
    list.sort(function (a, b) { return b.n - a.n || a.s.name.localeCompare(b.s.name); });
    var goal = Number(cfg.bibleGoal || 0);
    var gift = list.filter(function (x) { return x.all >= goal && goal > 0; });

    var filters = [['month', '이번 달'], ['half', '최근 6개월'], ['year', '최근 1년'], ['all', '전체 누적']];
    var html = '' +
      '<div class="word-card">' +
        '<h2>오늘의 매일성경</h2>' +
        '<p style="opacity:.9;margin:0">말씀을 듣고 오늘의 묵상을 마치면 아래에서 체크해 주세요.</p>' +
        '<a class="btn btn-gold btn-lg" href="' + esc(cfg.dailyWord || '#') + '" target="_blank" rel="noopener">📖 오늘의 말씀 듣기</a>' +
      '</div>' +
      '<div class="card">' +
        '<div class="card-head"><h3>' + (me ? esc(me.name) + ' 님의 오늘 묵상' : '내 이름으로 체크하기') + '</h3>' +
          (me ? '<span class="badge ' + (meDone ? 'badge-ok' : 'badge-gold') + '">' + (meDone ? '오늘 완료' : '아직 안 함') + '</span>' : '') +
        '</div>' +
        (me
          ? '<div class="person" style="gap:12px">' + avatarHtml(me, 'avatar-lg') +
              '<div><b style="font-size:18px">' + esc(me.name) + '</b><div class="muted small">' + esc(me.klass || '') + '</div>' +
              '<div class="small" style="margin-top:6px">누적 <b>' + fmtNum((stats[me.id] || {}).all || 0) + '회</b></div></div></div>' +
            '<div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap">' +
              '<button class="btn btn-primary btn-lg" style="flex:1" data-act="bible-check" data-id="' + esc(me.id) + '"' + (meDone ? ' disabled' : '') + '>' +
                (meDone ? '오늘 묵상 체크 완료 ✓' : '오늘 묵상 완료했어요') + '</button>' +
              '<button class="btn btn-ghost" data-act="bible-pick">다른 이름</button>' +
            '</div>'
          : '<p class="muted">내 이름을 찾아 한 번만 골라두면, 다음부터는 버튼 한 번으로 체크됩니다.</p>' +
            '<button class="btn btn-primary btn-lg btn-block" data-act="bible-pick">내 이름 찾기</button>') +
      '</div>' +
      '<div class="card">' +
        '<div class="card-head"><h3>묵상 누적 순위</h3><span class="small muted">오늘 ' + fmtNum(todayIds.length) + '명 참여</span></div>' +
        '<div class="chip-row" style="margin-bottom:10px">' +
          filters.map(function (f) {
            return '<button class="chip ' + (key === f[0] ? 'is-on' : '') + '" data-act="bible-filter" data-f="' + f[0] + '">' + f[1] + '</button>';
          }).join('') +
        '</div>' +
        (list.length
          ? '<ol class="rank-list">' + list.slice(0, 50).map(function (x) {
              return '<li><span class="rank-no">' + esc(x.s.name.slice(0, 1)) + '</span>' +
                '<span class="rank-name">' + esc(x.s.name) + (goal > 0 && x.all >= goal ? ' <span class="badge badge-gold">선물 대상</span>' : '') + '</span>' +
                '<span class="rank-count">' + fmtNum(x.n) + '<small>회</small></span></li>';
            }).join('') + '</ol>'
          : '<p class="muted center" style="padding:12px 0">아직 기록이 없습니다. 오늘부터 시작해 보세요.</p>') +
        (goal > 0 ? '<p class="small muted" style="margin-top:10px">' + esc(cfg.giftNote || '') + ' 기준: 전체 누적 ' + fmtNum(goal) + '회 이상 (' + fmtNum(gift.length) + '명)</p>' : '') +
      '</div>';
    view.innerHTML = html;
  }

  function biblePick() {
    var q = '';
    var listHtml = function (q2) {
      var arr = S.students.filter(function (s) { return !q2 || s.name.indexOf(q2) > -1; });
      return arr.slice(0, 200).map(function (s) {
        return '<button class="btn btn-ghost btn-block" style="justify-content:flex-start;margin-bottom:6px" data-act="bible-choose" data-id="' + esc(s.id) + '">' +
          '<b>' + esc(s.name) + '</b> <span class="muted small">' + esc(s.klass || '') + '</span></button>';
      }).join('') || '<p class="muted center">이름을 찾지 못했습니다.</p>';
    };
    openModal('' +
      '<div class="modal-head"><div><h3>내 이름 찾기</h3><p>이름을 눌러 주세요</p></div><button class="modal-close" data-act="modal-close">✕</button></div>' +
      '<input class="search" id="bp-q" placeholder="이름" style="width:100%;margin-bottom:10px">' +
      '<div id="bp-list" style="max-height:52vh;overflow:auto">' + listHtml('') + '</div>');
    var inp = $('#bp-q');
    inp.addEventListener('input', function () { $('#bp-list').innerHTML = listHtml(nz(inp.value)); });
    setTimeout(function () { try { inp.focus(); } catch (e) {} }, 120);
  }

  function bibleCheck(id) {
    var s = studentById(id);
    if (!s) return;
    apiPost({ action: 'bibleCheck', studentId: s.id, date: todayStr() }).then(function (r) {
      if (!r.ok) throw new Error(r.message || '체크하지 못했습니다.');
      S.bible = r.bible || S.bible;
      S.me = s.id; storeSet(LS.me, s.id);
      toast(r.already ? (s.name + ' 님은 오늘 이미 체크했습니다.') : (s.name + ' 님, 오늘 묵상 완료! 🌿'), 'ok');
      render();
    }).catch(function (err) { toast(err.message || '체크하지 못했습니다.', 'err'); });
  }

  /* ---------- 관리자 ---------- */
  function openAdmin() {
    if (S.admin) { go('admin'); return; }
    var saved = storeGet(LS.token) || '';
    openModal('' +
      '<div class="modal-head"><div><h3>관리자 코드</h3><p>목사님·관리자만 열 수 있습니다</p></div><button class="modal-close" data-act="modal-close">✕</button></div>' +
      '<div class="field"><label>관리자 코드</label><input class="input" id="ad-code" type="password" inputmode="text" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off" value="' + esc(saved) + '" placeholder="코드 입력 (예: cpc8811)"></div>' +
      '<div class="modal-foot"><button class="btn btn-ghost" data-act="modal-close">취소</button><button class="btn btn-primary" data-act="admin-verify">열기</button></div>');
    setTimeout(function () { var el = $('#ad-code'); if (el) el.focus(); }, 150);
  }

  function adminVerify() {
    var code = nz(($('#ad-code') || {}).value || '');
    if (!code) { toast('코드를 입력해 주세요.', 'err'); return; }
    busy(true);
    apiGet({ action: 'state', token: code }).then(function (st) {
      busy(false);
      if (!st.ok || !st.admin) { toast('코드가 맞지 않습니다.', 'err'); return; }
      S.token = code; storeSet(LS.token, code);
      applyState(st, false); jsonSet(LS.state, st);
      closeModal();
      go('admin');
    }).catch(function (e) { busy(false); toast('확인하지 못했습니다 — ' + (e.message || e), 'err'); });
  }

  function renderAdmin(view) {
    if (!S.admin) { openAdmin(); S.mode = ''; renderHome(view); return; }
    var tabs = [['students', '신청서'], ['roster', '반별 명단'], ['attend', '출석부'], ['bible', '매일성경'], ['qr', 'QR 코드'], ['settings', '설정']];
    var body = '';
    if (S.tab === 'students') body = adminStudents();
    else if (S.tab === 'roster') body = adminRoster();
    else if (S.tab === 'attend') body = adminAttendance();
    else if (S.tab === 'bible') body = adminBible();
    else if (S.tab === 'qr') body = adminQR();
    else body = adminSettings();
    view.innerHTML = '<div class="tabbar">' + tabs.map(function (t) {
      return '<button data-act="ad-tab" data-tab="' + t[0] + '" class="' + (S.tab === t[0] ? 'is-on' : '') + '">' + t[1] + '</button>';
    }).join('') + '</div>' + body;
    if (S.tab === 'students') bindStudentSearch();
    if (S.tab === 'settings') bindSettings();
    if (S.tab === 'qr') paintQrs();
  }

  /* --- 신청서 목록 --- */
  function adminStudents() {
    var cfg = S.cfg;
    var paid = S.students.filter(function (s) { return s.feePaid === 'Y'; }).length;
    var q = nz(S.q).toLowerCase();
    var list = S.students.filter(function (s) {
      if (S.klass && s.klass !== S.klass) return false;
      if (S.feeFilter && s.feePaid !== S.feeFilter) return false;
      if (q && (String(s.name).toLowerCase().indexOf(q) < 0 && digits(s.phone).indexOf(digits(q)) < 0)) return false;
      return true;
    });
    var html = '' +
      '<div class="card">' +
        '<div class="card-head"><h2>신청서 목록</h2>' +
          '<span class="badge">' + fmtNum(S.students.length) + '명</span>' +
          '<span class="badge badge-ok">완납 ' + fmtNum(paid) + '</span>' +
          '<span class="badge badge-no">미납 ' + fmtNum(S.students.length - paid) + '</span>' +
          '<div class="spacer"></div>' +
          '<button class="btn btn-ghost btn-sm" data-act="print-form" data-id="">빈 신청서</button>' +
          '<button class="btn btn-soft btn-sm" data-act="print-roster" data-klass="">명단 PDF</button>' +
        '</div>' +
        '<div class="toolbar">' +
          '<input class="search" id="ad-q" placeholder="이름 · 전화번호" value="' + esc(S.q) + '">' +
          '<select class="select" id="ad-klass" style="max-width:170px;min-height:46px">' +
            '<option value="">전체 반</option>' + classNames().map(function (n) {
              return '<option value="' + esc(n) + '"' + (S.klass === n ? ' selected' : '') + '>' + esc(n) + '</option>';
            }).join('') + '</select>' +
          '<select class="select" id="ad-fee" style="max-width:150px;min-height:46px">' +
            '<option value="">회비 전체</option><option value="Y"' + (S.feeFilter === 'Y' ? ' selected' : '') + '>완납</option>' +
            '<option value="N"' + (S.feeFilter === 'N' ? ' selected' : '') + '>미납</option></select>' +
        '</div>' +
        '<div class="table-wrap"><table class="tbl"><thead><tr><th style="width:52px"></th><th>이름</th><th>반</th><th class="nowrap">전화번호</th><th>회비</th><th class="nowrap">등록일</th></tr></thead><tbody>' +
        (list.length ? list.map(function (s) {
          return '<tr class="is-click" data-act="student-open" data-id="' + esc(s.id) + '">' +
            '<td>' + avatarHtml(s) + '</td>' +
            '<td><b>' + esc(s.name) + '</b>' + (s.birth ? ' <span class="muted small">' + esc(s.birth.slice(0, 4)) + '</span>' : '') + '</td>' +
            '<td>' + esc(s.klass || '') + '</td>' +
            '<td class="nowrap">' + esc(s.phone || '') + '</td>' +
            '<td>' + (s.feePaid === 'Y' ? '<span class="badge badge-ok">완납</span>' : '<span class="badge badge-no">미납</span>') + '</td>' +
            '<td class="nowrap small muted">' + esc((s.createdAt || '').slice(0, 10)) + '</td></tr>';
        }).join('') : '<tr><td colspan="6" class="center muted" style="padding:26px">해당하는 신청서가 없습니다.</td></tr>') +
        '</tbody></table></div>' +
      '</div>';
    return html;
  }

  function bindStudentSearch() {
    var inp = $('#ad-q');
    if (inp) inp.addEventListener('input', function () {
      S.q = inp.value;
      clearTimeout(bindStudentSearch._t);
      bindStudentSearch._t = setTimeout(function () {
        var scroll = window.scrollY;
        render();
        window.scrollTo(0, scroll);
        var el = $('#ad-q'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
      }, 320);
    });
    var k = $('#ad-klass');
    if (k) k.addEventListener('change', function () { S.klass = k.value; render(); });
    var f = $('#ad-fee');
    if (f) f.addEventListener('change', function () { S.feeFilter = f.value; render(); });
  }

  function openStudent(id) {
    var s = studentById(id);
    if (!s) return;
    var cfg = S.cfg;
    var html = '' +
      '<div class="modal-head">' +
        '<div><h3>' + esc(s.name) + '</h3><p>' + esc(s.klass || '') + ' · ' + esc(s.phone || '') + '</p></div>' +
        '<button class="modal-close" data-act="modal-close">✕</button></div>' +
      '<div class="person" style="margin-bottom:12px">' + avatarHtml(s, 'avatar-lg') +
        '<div><div>' + (s.feePaid === 'Y' ? '<span class="badge badge-ok">회비 완납</span>' : '<span class="badge badge-no">회비 미납</span>') + '</div>' +
        '<div class="small muted" style="margin-top:6px">' + (s.paidDate ? '납부일 ' + esc(s.paidDate) : '') + '</div></div></div>' +
      '<dl class="detail-rows">' +
        row('생년월일', esc(s.birth || '—')) +
        row('출석 교회', esc(s.church || '—')) +
        row('주소', esc([s.street, s.city, s.state, s.zip].filter(Boolean).join(', ') || '—')) +
        row('전화', esc(s.phone || '—')) +
        row('비상연락', esc(s.emergency || '—')) +
        row('회비', (s.feeAmount !== '' && s.feeAmount !== undefined ? money(s.feeAmount) : money(cfg.fee)) + (s.paidDate ? ' · ' + esc(s.paidDate) : '')) +
        row('등록', esc((s.createdAt || '').slice(0, 16))) +
      '</dl>' +
      '<div class="modal-foot">' +
        '<button class="btn btn-ghost" data-act="student-fee" data-id="' + esc(s.id) + '" data-paid="' + (s.feePaid === 'Y' ? 'N' : 'Y') + '">' +
          (s.feePaid === 'Y' ? '미납으로' : '완납으로') + '</button>' +
        '<button class="btn btn-ghost" data-act="student-photo" data-id="' + esc(s.id) + '">사진</button>' +
        '<button class="btn btn-ghost" data-act="student-edit" data-id="' + esc(s.id) + '">수정</button>' +
      '</div>' +
      '<div class="modal-foot">' +
        '<button class="btn btn-soft" data-act="print-form" data-id="' + esc(s.id) + '">신청서 · 영수증</button>' +
        '<button class="btn btn-danger" data-act="student-del" data-id="' + esc(s.id) + '">삭제</button>' +
      '</div>';
    openModal(html);
  }

  function openStudentEdit(id) {
    var s = studentById(id);
    if (!s) return;
    var classes = classNames();
    openModal('' +
      '<div class="modal-head"><div><h3>신청서 수정</h3><p>' + esc(s.name) + '</p></div><button class="modal-close" data-act="modal-close">✕</button></div>' +
      '<form id="edit-form" class="form-grid">' +
        '<input type="hidden" name="id" value="' + esc(s.id) + '">' +
        field('이름', '<input class="input" name="name" value="' + esc(s.name) + '">', true) +
        field('생년월일', '<input class="input" name="birth" value="' + esc(s.birth || '') + '">') +
        field('출석 교회', '<input class="input" name="church" value="' + esc(s.church || '') + '">', false, 'span-2') +
        field('주소', '<input class="input" name="street" value="' + esc(s.street || '') + '">', false, 'span-2') +
        field('City', '<input class="input" name="city" value="' + esc(s.city || '') + '">') +
        field('State / Zip', '<div style="display:flex;gap:6px"><input class="input" name="state" value="' + esc(s.state || '') + '"><input class="input" name="zip" value="' + esc(s.zip || '') + '"></div>') +
        field('전화번호', '<input class="input" name="phone" value="' + esc(s.phone || '') + '">') +
        field('비상연락처', '<input class="input" name="emergency" value="' + esc(s.emergency || '') + '">') +
        '<div class="field span-2"><label>반</label><select class="select" name="klass">' +
          classes.map(function (n) { return '<option' + (s.klass === n ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') +
          (classes.indexOf(s.klass) < 0 && s.klass ? '<option selected>' + esc(s.klass) + '</option>' : '') +
        '</select></div>' +
        field('회비 금액', '<input class="input" name="feeAmount" value="' + esc(s.feeAmount === '' ? S.cfg.fee : s.feeAmount) + '" inputmode="numeric">') +
        '<div class="field"><label>회비 상태</label><select class="select" name="feePaid"><option value="N"' + (s.feePaid !== 'Y' ? ' selected' : '') + '>미납</option><option value="Y"' + (s.feePaid === 'Y' ? ' selected' : '') + '>완납</option></select></div>' +
        field('메모', '<input class="input" name="memo" value="' + esc(s.memo || '') + '">', false, 'span-2') +
        '<div class="span-2"><button class="btn btn-primary btn-block" type="submit">저장</button></div>' +
      '</form>');
    var f = $('#edit-form');
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var d = { id: s.id };
      ['name', 'birth', 'church', 'street', 'city', 'state', 'zip', 'phone', 'emergency', 'klass', 'feeAmount', 'feePaid', 'memo'].forEach(function (k) {
        d[k] = nz(f.elements[k].value);
      });
      d.signature = s.signature || '';
      if (!d.name) { toast('이름을 입력해 주세요.', 'err'); return; }
      busy(true);
      apiPost({ action: 'saveStudent', token: token(), student: d }).then(function (r) {
        busy(false);
        if (!r.ok) throw new Error(r.message || '저장하지 못했습니다.');
        closeModal(); toast('저장했습니다.', 'ok');
        return reload().then(function () { render(); });
      }).catch(function (err) { busy(false); toast(err.message || '저장하지 못했습니다.', 'err'); });
    });
  }

  function toggleFee(id, paid) {
    apiPost({ action: 'setFee', token: token(), id: id, paid: paid }).then(function (r) {
      if (!r.ok) throw new Error(r.message || '바꾸지 못했습니다.');
      var s = studentById(id);
      if (s) { s.feePaid = r.feePaid; s.feeAmount = r.feeAmount; s.paidDate = r.paidDate; }
      toast((r.feePaid === 'Y' ? '완납으로 바꿨습니다.' : '미납으로 바꿨습니다.'), 'ok');
      closeModal(); render();
      reload();
    }).catch(function (e) { toast(e.message || '바꾸지 못했습니다.', 'err'); });
  }

  function deleteStudent(id) {
    var s = studentById(id);
    if (!s) return;
    if (!confirm(s.name + ' 님의 신청서를 삭제할까요?\n삭제하면 명단에서 사라지고, 되돌릴 수 없습니다.')) return;
    apiPost({ action: 'deleteStudent', token: token(), id: id }).then(function (r) {
      if (!r.ok) throw new Error(r.message || '삭제하지 못했습니다.');
      closeModal(); toast('삭제했습니다.', 'ok');
      S.students = S.students.filter(function (x) { return x.id !== id; });
      render(); reload();
    }).catch(function (e) { toast(e.message || '삭제하지 못했습니다.', 'err'); });
  }

  /* --- 사진 --- */
  function openPhoto(id) {
    var s = studentById(id);
    if (!s) return;
    var thumb = S.thumbs[id] || s.thumb || '';
    openModal('' +
      '<div class="modal-head"><div><h3>사진 · ' + esc(s.name) + '</h3><p>얼굴이 잘 보이는 사진을 올려 주세요</p></div><button class="modal-close" data-act="modal-close">✕</button></div>' +
      '<div class="center" style="margin-bottom:14px">' +
        (thumb ? '<img class="avatar avatar-lg" id="ph-prev" src="' + thumb + '">' : '<span class="avatar avatar-lg" id="ph-prev">' + esc(initials(s.name)) + '</span>') +
      '</div>' +
      '<input type="file" id="ph-file" accept="image/*" capture="environment" style="display:none">' +
      '<div class="modal-foot">' +
        '<button class="btn btn-primary" data-act="photo-choose">사진 찍기 / 고르기</button>' +
        (thumb ? '<button class="btn btn-danger" data-act="photo-del" data-id="' + esc(id) + '">사진 지우기</button>' : '') +
      '</div>' +
      '<p class="small muted" style="margin-top:12px">사진은 400px 크기로 줄여 저장하며, 명단과 출석 화면에 표시됩니다.</p>');
    var input = $('#ph-file');
    input.addEventListener('change', function () {
      var file = input.files && input.files[0];
      if (!file) return;
      toast('사진을 준비하는 중…');
      compressImage(file, 400, 0.72).then(function (full) {
        return compressImage(file, 140, 0.62).then(function (thumb2) {
          var prev = $('#ph-prev');
          if (prev && prev.tagName === 'IMG') prev.src = thumb2;
          busy(true);
          return apiPost({ action: 'savePhoto', token: token(), id: id, photo: full, thumb: thumb2 })
            .then(function (r) {
              busy(false);
              if (!r.ok) throw new Error(r.message || '사진을 저장하지 못했습니다.');
              S.thumbs[id] = thumb2;
              var cached = jsonGet(LS.thumbs) || { v: '', map: {} };
              cached.map = cached.map || {}; cached.map[id] = thumb2; cached.v = r.photoV || cached.v;
              jsonSet(LS.thumbs, cached);
              var st = studentById(id); if (st) st.thumb = thumb2;
              S.photoV = r.photoV || S.photoV;
              toast('사진을 저장했습니다.', 'ok');
              closeModal(); render();
            });
        });
      }).catch(function (e) {
        busy(false);
        toast(e.message || '사진을 올리지 못했습니다.', 'err');
      });
    });
  }

  function compressImage(file, maxSide, quality) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        try {
          var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
          var scale = Math.min(1, maxSide / Math.max(w, h));
          var cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
          var cv = document.createElement('canvas');
          cv.width = cw; cv.height = ch;
          var ctx = cv.getContext('2d');
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cw, ch);
          ctx.drawImage(img, 0, 0, cw, ch);
          URL.revokeObjectURL(url);
          resolve(cv.toDataURL('image/jpeg', quality));
        } catch (e) { URL.revokeObjectURL(url); reject(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('사진을 읽지 못했습니다.')); };
      img.src = url;
    });
  }

  /* --- 반별 명단 --- */
  function adminRoster() {
    var groups = classNames().map(function (n) {
      return { name: n, list: S.students.filter(function (s) { return s.klass === n; }) };
    });
    var noClass = S.students.filter(function (s) { return classNames().indexOf(s.klass) < 0; });
    if (noClass.length) groups.push({ name: '반 미지정', list: noClass });
    var total = S.students.length;
    return '' +
      '<div class="card">' +
        '<div class="card-head"><h2>반별 명단</h2><span class="badge">' + fmtNum(total) + '명</span>' +
          '<div class="spacer"></div>' +
          '<button class="btn btn-soft btn-sm" data-act="print-roster" data-klass="">전체 명단 인쇄</button>' +
        '</div>' +
        groups.map(function (g) {
          if (!g.list.length) return '';
          return '<div style="margin-top:18px">' +
            '<div class="card-head"><h3>' + esc(g.name) + '</h3><span class="badge badge-blue">' + g.list.length + '명</span>' +
              '<div class="spacer"></div>' +
              '<button class="btn btn-ghost btn-sm" data-act="print-roster" data-klass="' + esc(g.name) + '">인쇄 · PDF</button>' +
            '</div>' +
            '<div class="grid-people">' + g.list.map(function (s) {
              return '<button class="person-card" data-act="student-open" data-id="' + esc(s.id) + '">' +
                avatarHtml(s) + '<span><b>' + esc(s.name) + '</b><small>' + esc(s.phone || '') + '</small></span></button>';
            }).join('') + '</div></div>';
        }).join('') +
      '</div>';
  }

  /* --- 출석부 --- */
  function termDates() {
    var cfg = S.cfg;
    var out = [];
    var start = cfg.termStart ? parseYmd(cfg.termStart) : null;
    var end = cfg.termEnd ? parseYmd(cfg.termEnd) : null;
    if (start && end && !isNaN(start.getTime()) && !isNaN(end.getTime())) {
      var d = new Date(start.getTime()), guard = 0;
      while (d <= end && guard++ < 400) {
        out.push(ymd(d));
        d.setDate(d.getDate() + 7);
      }
    }
    ((S.attHistory || {}).dates || []).forEach(function (dt) {
      if (out.indexOf(dt) < 0) out.push(dt);
    });
    out.sort();
    return out;
  }

  function adminAttendance() {
    var dates = termDates();
    var date = S.attendDate || todayStr();
    var hist = (S.attHistory || { byDate: {} }).byDate || {};
    var ids = hist[date] || [];
    var inSet = {}; ids.forEach(function (i) { inSet[i] = 1; });
    var q = nz(S.q).toLowerCase();
    var list = S.students.filter(function (s) {
      if (S.klass && s.klass !== S.klass) return false;
      if (q && String(s.name).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var recent = dates.slice(-8).reverse();
    return '' +
      '<div class="card">' +
        '<div class="card-head"><h2>출석부</h2><span class="badge badge-ok">' + fmtNum(ids.length) + '명 출석</span>' +
          '<div class="spacer"></div>' +
          '<button class="btn btn-soft btn-sm" data-act="print-attend">출석부 인쇄 · PDF</button></div>' +
        '<div class="toolbar">' +
          '<select class="select" id="at-date" style="max-width:250px;min-height:46px">' +
            dates.map(function (d) {
              return '<option value="' + d + '"' + (d === date ? ' selected' : '') + '>' + fmtKoDate(d) + (d === S.att.date ? ' · 오늘' : '') + '</option>';
            }).join('') +
          '</select>' +
          '<input class="search" id="at-q" placeholder="이름" value="' + esc(S.q) + '">' +
          '<select class="select" id="at-klass" style="max-width:160px;min-height:46px">' +
            '<option value="">전체 반</option>' + classNames().map(function (n) {
              return '<option value="' + esc(n) + '"' + (S.klass === n ? ' selected' : '') + '>' + esc(n) + '</option>';
            }).join('') + '</select>' +
        '</div>' +
        '<div class="small muted" style="margin-bottom:10px">이름을 누르면 이 날짜의 출석이 켜지고 꺼집니다. (최근 8회: ' +
          recent.map(function (d) { return '<b>' + Number(d.slice(5, 7)) + '/' + Number(d.slice(8, 10)) + '</b> ' + ((hist[d] || []).length); }).join(' · ') + ')</div>' +
        '<div class="grid-people" id="at-grid">' +
          (list.length ? list.map(function (s) {
            return '<button class="person-card ' + (inSet[s.id] ? 'is-in' : '') + '" data-act="attend-toggle" data-id="' + esc(s.id) + '">' +
              avatarHtml(s) + '<span><b>' + esc(s.name) + '</b><small>' + esc(s.klass || '') + '</small></span></button>';
          }).join('') : '<p class="muted center" style="padding:20px">명단이 없습니다.</p>') +
        '</div>' +
      '</div>';
  }

  var ATT_QUEUE = null;
  function bindAttendance() {}

  function attendToggle(id) {
    var date = S.attendDate || todayStr();
    S.attHistory = S.attHistory || { dates: [], byDate: {} };
    S.attHistory.byDate = S.attHistory.byDate || {};
    var ids = (S.attHistory.byDate[date] || []).slice();
    var i = ids.indexOf(id);
    if (i > -1) ids.splice(i, 1); else ids.push(id);
    S.attHistory.byDate[date] = ids;
    if (S.attHistory.dates.indexOf(date) < 0) S.attHistory.dates.push(date);
    if (date === S.att.date) { S.att.ids = ids; }
    var el = document.querySelector('[data-act="attend-toggle"][data-id="' + id + '"]');
    if (el) el.classList.toggle('is-in', ids.indexOf(id) > -1);
    var badge = document.querySelector('.card-head .badge-ok');
    if (badge && date === S.attendDate) badge.textContent = ids.length + '명 출석';
    clearTimeout(ATT_QUEUE);
    ATT_QUEUE = setTimeout(function () {
      apiPost({ action: 'attendanceSet', token: token(), date: date, ids: ids })
        .then(function (r) { if (!r.ok) throw new Error(r.message || '저장하지 못했습니다.'); })
        .catch(function (e) { toast(e.message || '출석을 저장하지 못했습니다.', 'err'); });
    }, 700);
  }

  /* --- 매일성경(관리자) --- */
  function adminBible() {
    var stats = S.bible.stats || {};
    var goal = Number(S.cfg.bibleGoal || 0);
    var key = S.bibleFilter;
    var rows = S.students.map(function (s) {
      var st = stats[s.id] || {};
      return { s: s, month: st.month || 0, half: st.half || 0, year: st.year || 0, all: st.all || 0, last: st.last || '' };
    }).sort(function (a, b) { return b[key] - a[key] || a.s.name.localeCompare(b.s.name); });
    var gift = rows.filter(function (r) { return goal > 0 && r.all >= goal; });
    return '' +
      '<div class="card">' +
        '<div class="card-head"><h2>매일성경 누적</h2><span class="badge">오늘 ' + fmtNum((S.bible.today || []).length) + '명</span>' +
          '<span class="badge badge-gold">선물 대상 ' + fmtNum(gift.length) + '명</span>' +
          '<div class="spacer"></div><button class="btn btn-soft btn-sm" data-act="print-bible">누적표 인쇄 · PDF</button></div>' +
        '<div class="chip-row" style="margin-bottom:10px">' +
          [['month', '이번 달'], ['half', '6개월'], ['year', '1년'], ['all', '전체']].map(function (f) {
            return '<button class="chip ' + (key === f[0] ? 'is-on' : '') + '" data-act="bible-filter" data-f="' + f[0] + '">' + f[1] + '</button>';
          }).join('') +
        '</div>' +
        '<div class="table-wrap"><table class="tbl"><thead><tr><th>이름</th><th>반</th><th>이번 달</th><th>6개월</th><th>1년</th><th>전체</th><th>최근</th></tr></thead><tbody>' +
          rows.filter(function (r) { return r.all > 0; }).map(function (r) {
            return '<tr><td><b>' + esc(r.s.name) + '</b>' + (goal > 0 && r.all >= goal ? ' <span class="badge badge-gold">선물</span>' : '') + '</td>' +
              '<td>' + esc(r.s.klass || '') + '</td><td>' + r.month + '</td><td>' + r.half + '</td><td>' + r.year + '</td>' +
              '<td><b>' + r.all + '</b></td><td class="small muted">' + esc(r.last || '') + '</td></tr>';
          }).join('') || '<tr><td colspan="7" class="center muted" style="padding:24px">기록이 없습니다.</td></tr>' +
        '</tbody></table></div>' +
      '</div>';
  }

  /* --- QR --- */
  function adminQR() {
    var base = location.origin + location.pathname.replace(/index\.html$/, '');
    var regUrl = base + '?mode=register';
    var ckUrl = base + '?mode=checkin';
    var bbUrl = base + '?mode=bible';
    return '' +
      '<div class="card">' +
        '<div class="card-head"><h2>QR 코드</h2><span class="small muted">출력해서 붙여 두세요</span></div>' +
        '<div class="tiles" style="margin-top:0">' +
          qrCard('qr-reg', '신청서 작성', regUrl, '학기 등록 신청서', '안내 데스크 · 게시판') +
          qrCard('qr-checkin', '오늘 출석', ckUrl, '입구 출석 체크', '입구 · 예배실 문') +
          qrCard('qr-bible', '매일성경', bbUrl, '매일성경 묵상 체크', '주보 · 단톡방') +
        '</div>' +
        '<div class="toolbar" style="margin-top:14px">' +
          '<button class="btn btn-primary" data-act="big-qr" data-kind="checkin">출석 QR 크게 보기</button>' +
          '<button class="btn btn-ghost" data-act="print-qr" data-kind="checkin">출석 QR 인쇄</button>' +
          '<button class="btn btn-ghost" data-act="print-qr" data-kind="register">신청서 QR 인쇄</button>' +
        '</div>' +
      '</div>';
  }
  function qrCard(id, title, url, caption, sub) {
    return '<div class="qr-box"><canvas id="' + id + '" data-url="' + esc(url) + '"></canvas>' +
      '<div class="qr-caption">' + esc(caption) + '</div>' +
      '<div class="small muted center">' + esc(sub) + '</div>' +
      '<div class="qr-url">' + esc(url) + '</div></div>';
  }

  function paintQrs() {
    $$('canvas[data-url]').forEach(function (cv) {
      drawQR(cv, cv.getAttribute('data-url'), 420, 4);
    });
  }

  function drawQR(canvas, text, px, quiet) {
    quiet = quiet === undefined ? 4 : quiet;
    var qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    var n = qr.getModuleCount();
    var total = n + quiet * 2;
    var cell = Math.max(2, Math.floor(px / total));
    var size = cell * total;
    canvas.width = size; canvas.height = size;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#111';
    for (var r = 0; r < n; r++) {
      for (var c = 0; c < n; c++) {
        if (qr.isDark(r, c)) ctx.fillRect((c + quiet) * cell, (r + quiet) * cell, cell, cell);
      }
    }
  }

  function bigQr(kind) {
    var base = location.origin + location.pathname.replace(/index\.html$/, '');
    var url = base + '?mode=' + (kind === 'register' ? 'register' : 'checkin');
    var el = document.createElement('div');
    el.className = 'big-qr';
    el.innerHTML = '<button class="btn btn-ghost big-qr-exit" data-act="big-qr-close">✕ 닫기</button>' +
      '<h2>' + (kind === 'register' ? '늘푸른 대학 등록 신청' : '늘푸른 대학 출석 체크') + '</h2>' +
      '<div class="qr-plate"><canvas id="big-qr-cv"></canvas></div>' +
      '<div class="big-qr-foot">' + (kind === 'register' ? '휴대폰 카메라로 QR을 찍어 신청서를 작성해 주세요' : fmtKoDate(todayStr()) + ' · 휴대폰 카메라로 QR을 찍고 이름을 눌러 주세요') + '</div>';
    document.body.appendChild(el);
    drawQR($('#big-qr-cv'), url, Math.min(window.innerHeight, window.innerWidth) * 1.6, 3);
  }

  /* --- 설정 --- */
  function adminSettings() {
    var c = S.cfg;
    var staff = (c.staff || []).concat([{ role: '', name: '', phone: '' }, { role: '', name: '', phone: '' }]).slice(0, 4);
    var ym = String(c.term || '').match(/(20\d{2})/);
    var curYear = ym ? Number(ym[1]) : 2027;
    var curSeason = String(c.term || '').indexOf('가을') >= 0 ? '가을학기' : '봄학기';
    var years = [2026, 2027, 2028, 2029, 2030, 2031, 2032];
    var yearOpts = years.map(function (y) { return '<option value="' + y + '"' + (y === curYear ? ' selected' : '') + '>' + y + '년</option>'; }).join('');
    return '' +
      '<form class="card" id="set-form">' +
        '<div class="card-head"><h2>학기 · 대학 설정</h2><span class="small muted">여기서 고친 내용이 신청서와 화면에 바로 반영됩니다</span></div>' +
        '<div class="form-grid">' +
          field('대학 이름', '<input class="input" name="school" value="' + esc(c.school) + '">') +
          field('교회', '<input class="input" name="church" value="' + esc(c.church) + '">') +
          field('연도 · 학기 빠른 선택', '<div style="display:flex;gap:6px"><select class="input" id="set-year" style="max-width:110px">' + yearOpts + '</select><select class="input" id="set-season"><option value="봄학기"' + (curSeason === '봄학기' ? ' selected' : '') + '>봄학기</option><option value="가을학기"' + (curSeason === '가을학기' ? ' selected' : '') + '>가을학기</option></select></div>') +
          field('학기명 (직접 수정도 가능)', '<input class="input" name="term" id="set-term" value="' + esc(c.term) + '" placeholder="2027 봄학기">', true) +
          field('신청 자격', '<input class="input" name="qualify" value="' + esc(c.qualify) + '">', false, 'span-2') +
          field('학기 시작일', '<input class="input" name="termStart" id="set-start" type="date" value="' + esc(c.termStart) + '">') +
          field('학기 종료일', '<input class="input" name="termEnd" id="set-end" type="date" value="' + esc(c.termEnd) + '">') +
          field('모임 요일', '<input class="input" name="meetDay" value="' + esc(c.meetDay) + '">') +
          field('모임 시간', '<input class="input" name="meetTime" value="' + esc(c.meetTime) + '">') +
          field('장소', '<input class="input" name="place" value="' + esc(c.place) + '">', false, 'span-2') +
          field('회비 ($)', '<input class="input" name="fee" inputmode="numeric" value="' + esc(c.fee) + '">') +
          field('매일성경 선물 기준(회)', '<input class="input" name="bibleGoal" inputmode="numeric" value="' + esc(c.bibleGoal) + '">') +
          field('회비 안내 문구', '<input class="input" name="feeNote" value="' + esc(c.feeNote) + '">', false, 'span-2') +
          field('선물 안내 문구', '<input class="input" name="giftNote" value="' + esc(c.giftNote) + '">', false, 'span-2') +
          field('매일성경 링크', '<input class="input" name="dailyWord" value="' + esc(c.dailyWord) + '">', false, 'span-2') +
          field('홈 화면 공지', '<input class="input" name="noticeReg" value="' + esc(c.noticeReg) + '" placeholder="예: 3월 6일 개강, 9시 30분까지 오세요">', false, 'span-2') +
        '</div>' +
        '<h3 style="margin:20px 0 8px">담당자</h3>' +
        '<div class="form-grid">' +
          staff.map(function (p, i) {
            return '<div class="field"><label>역할 ' + (i + 1) + '</label><input class="input" name="srole' + i + '" value="' + esc(p.role || '') + '" placeholder="총무"></div>' +
              '<div class="field"><label>이름 / 전화</label><div style="display:flex;gap:6px">' +
              '<input class="input" name="sname' + i + '" value="' + esc(p.name || '') + '" placeholder="이병구 집사">' +
              '<input class="input" name="sphone' + i + '" value="' + esc(p.phone || '') + '" placeholder="562-455-5011" style="max-width:150px"></div></div>';
          }).join('') +
        '</div>' +
        '<h3 style="margin:20px 0 8px">반 목록 <span class="small muted">(추가 · 이름 변경 · 삭제)</span></h3>' +
        '<div id="class-edit" class="form-grid">' +
          (c.classes || []).map(function (k, i) {
            return '<div class="field"><label>반 ' + (i + 1) + '</label><div style="display:flex;gap:6px">' +
              '<input class="input" name="klass' + i + '" value="' + esc(k.name) + '">' +
              '<button type="button" class="btn btn-danger btn-sm" data-act="klass-del" data-i="' + i + '">삭제</button></div></div>';
          }).join('') +
          '<div class="field"><label>반 추가</label><div style="display:flex;gap:6px">' +
            '<input class="input" id="klass-new" placeholder="새 반 이름"><button type="button" class="btn btn-soft" data-act="klass-add">추가</button></div></div>' +
        '</div>' +
        '<div class="form-grid" style="margin-top:14px">' +
          field('관리자 코드', '<input class="input" name="adminCode" value="" placeholder="바꿀 때만 입력 (기본 cpc8811)" autocomplete="off">', false, 'span-2') +
        '</div>' +
        '<div style="display:flex;gap:8px;margin-top:18px;flex-wrap:wrap">' +
          '<button class="btn btn-primary btn-lg" type="submit" style="flex:1">설정 저장</button>' +
          '<button class="btn btn-ghost btn-lg" type="button" data-act="admin-logout">관리자 잠금</button>' +
        '</div>' +
      '</form>';
  }

  var PENDING_CLASSES = null;
  function firstFriday(y, m) {
    var d = new Date(y, m - 1, 1);
    while (d.getDay() !== 5) d.setDate(d.getDate() + 1);
    return y + '-' + (m < 10 ? '0' + m : m) + '-' + (d.getDate() < 10 ? '0' + d.getDate() : d.getDate());
  }
  function secondFriday(y, m) {
    var d = new Date(y, m - 1, 8);
    while (d.getDay() !== 5) d.setDate(d.getDate() + 1);
    return y + '-' + (m < 10 ? '0' + m : m) + '-' + (d.getDate() < 10 ? '0' + d.getDate() : d.getDate());
  }
  function bindSettings() {
    PENDING_CLASSES = (S.cfg.classes || []).map(function (c) { return { id: c.id, name: c.name, teacher: c.teacher || '' }; }).slice();
    var f = $('#set-form');
    if (!f) return;
    var yrEl = $('#set-year'), snEl = $('#set-season');
    function syncTermPick() {
      if (!yrEl || !snEl) return;
      var y = Number(yrEl.value) || 2027;
      var sn = snEl.value || '봄학기';
      if ($('#set-term')) $('#set-term').value = y + ' ' + sn;
      if ($('#set-start')) $('#set-start').value = sn === '봄학기' ? firstFriday(y, 3) : firstFriday(y, 9);
      if ($('#set-end')) $('#set-end').value = sn === '봄학기' ? secondFriday(y, 6) : secondFriday(y, 12);
    }
    if (yrEl) yrEl.addEventListener('change', syncTermPick);
    if (snEl) snEl.addEventListener('change', syncTermPick);
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var el = f.elements;
      var cfg = {
        school: nz(el.school.value), church: nz(el.church.value), term: nz(el.term.value),
        qualify: nz(el.qualify.value), termStart: nz(el.termStart.value), termEnd: nz(el.termEnd.value),
        meetDay: nz(el.meetDay.value), meetTime: nz(el.meetTime.value), place: nz(el.place.value),
        fee: Number(String(el.fee.value).replace(/[^0-9.]/g, '')) || 0,
        feeNote: nz(el.feeNote.value), giftNote: nz(el.giftNote.value),
        bibleGoal: Number(String(el.bibleGoal.value).replace(/[^0-9]/g, '')) || 0,
        dailyWord: nz(el.dailyWord.value), noticeReg: nz(el.noticeReg.value),
        classes: (PENDING_CLASSES || []).filter(function (c) { return c.name; })
      };
      var staffArr = [];
      for (var i = 0; i < 4; i++) {
        var role = nz((el['srole' + i] || {}).value || '');
        var nm = nz((el['sname' + i] || {}).value || '');
        var ph = nz((el['sphone' + i] || {}).value || '');
        if (role || nm) staffArr.push({ role: role, name: nm, phone: ph });
      }
      cfg.staff = staffArr;
      var code = nz(el.adminCode.value);
      if (code) cfg.adminCode = code;
      if (!cfg.term) { toast('학기명을 입력해 주세요.', 'err'); return; }
      busy(true);
      apiPost({ action: 'saveConfig', token: token(), cfg: cfg }).then(function (r) {
        busy(false);
        if (!r.ok) throw new Error(r.message || '저장하지 못했습니다.');
        toast('설정을 저장했습니다.', 'ok');
        if (code) { S.token = code; storeSet(LS.token, code); }
        return reload().then(function () { render(); });
      }).catch(function (e2) { busy(false); toast(e2.message || '저장하지 못했습니다.', 'err'); });
    });
  }

  function klassAdd() {
    var inp = $('#klass-new');
    var name = nz(inp.value);
    if (!name) return;
    PENDING_CLASSES = PENDING_CLASSES || [];
    PENDING_CLASSES.push({ id: 'k' + Date.now(), name: name, teacher: '' });
    var classes = PENDING_CLASSES;
    S.cfg.classes = classes;
    // 다시 그리지 않고 입력칸만 추가
    var box = $('#class-edit');
    var addField = box.querySelector('.field:last-child');
    var wrap = document.createElement('div');
    wrap.className = 'field';
    wrap.innerHTML = '<label>반 ' + classes.length + '</label><div style="display:flex;gap:6px">' +
      '<input class="input" value="' + esc(name) + '" disabled>' +
      '<button type="button" class="btn btn-danger btn-sm" data-act="klass-del" data-i="' + (classes.length - 1) + '">삭제</button></div>';
    box.insertBefore(wrap, addField);
    inp.value = '';
    toast('반을 추가했습니다. 저장을 눌러 반영하세요.');
  }

  function klassDel(i) {
    if (!PENDING_CLASSES) return;
    PENDING_CLASSES.splice(Number(i), 1);
    S.cfg.classes = PENDING_CLASSES;
    render();
  }

  /* ---------- 모달 ---------- */
  function openModal(html) {
    var root = $('#modal-root');
    root.innerHTML = '<div class="modal-back" data-act="modal-back"><div class="modal" role="dialog" aria-modal="true">' + html + '</div></div>';
    document.body.style.overflow = 'hidden';
  }
  function closeModal() {
    $('#modal-root').innerHTML = '';
    document.body.style.overflow = '';
  }

  /* ---------- 인쇄 미리보기 ---------- */
  function openPrint(html, opts) {
    opts = opts || {};
    var root = $('#print-root');
    root.innerHTML = '<div class="print-preview">' +
      '<div class="pv-bar">' +
        '<button class="btn btn-primary btn-sm" data-act="pv-pdf">PDF 저장</button>' +
        '<button class="btn btn-ghost btn-sm" data-act="pv-docx">Word 저장</button>' +
        '<button class="btn btn-ghost btn-sm" data-act="pv-print">인쇄</button>' +
        '<div class="spacer"></div>' +
        '<button class="btn btn-ghost btn-sm" data-act="pv-close">닫기</button>' +
      '</div>' +
      '<div class="pv-stage">' + html + '</div>' +
      '</div>';
    root.setAttribute('aria-hidden', 'false');
    root.style.cssText = 'display:block;position:fixed;inset:0;z-index:110;overflow:auto;background:#e9e6dd';
    PRINT = { title: opts.title || '늘푸른대학', docx: opts.docx || null };
  }
  var PRINT = { title: '', docx: null };

  function closePrint() {
    var root = $('#print-root');
    root.innerHTML = '';
    root.style.cssText = '';
    root.setAttribute('aria-hidden', 'true');
    PRINT = { title: '', docx: null };
  }

  function printSheetHtml(inner, opts) {
    opts = opts || {};
    return '<div class="print-sheet' + (opts.landscape ? ' landscape' : '') + '" id="print-sheet">' + inner + '</div>';
  }

  /* ---------- 신청서 인쇄 ---------- */
  function formSheetHtml(s, blank) {
    var c = S.cfg;
    var classes = c.classes || [];
    var paid = s && s.feePaid === 'Y';
    var sig = s && s.signature ? '<img src="' + s.signature + '" alt="서명">' : '';
    var photo = '';
    if (s && S.thumbs[s.id]) photo = '<img class="ps-photo" src="' + S.thumbs[s.id] + '" alt="">';
    var classLine = classes.map(function (k) {
      var on = s && s.klass === k.name;
      return '<span>' + esc(k.name) + ' ' + (on ? '☑' : '☐') + '</span>';
    }).join('');
    var fee = Number((s && s.feeAmount) || c.fee || 0);
    return '' +
      '<h1>' + esc(c.school || 'CPC 늘푸른 대학') + '</h1>' +
      '<div class="ps-sub">' + esc(c.term || '') + ' 등록신청서</div>' +
      '<div class="ps-meta">' + esc(c.church || '세리토스 장로교회') + '</div>' +
      '<hr class="ps-rule">' +
      '<div class="ps-info">' +
        '<b>신청자격 :</b> ' + esc(c.qualify || '65세 이상') + '<br>' +
        '<b>학기 :</b> ' + esc(c.termStart ? fmtKoDate(c.termStart) : '') + (c.termEnd ? ' – ' + fmtKoDate(c.termEnd) : '') +
          ' 이며 ' + esc(c.meetDay || '') + ' ' + esc(c.meetTime || '') + ' 입니다.<br>' +
        '<b>개강일·장소 :</b> ' + esc(c.termStart ? fmtKoDate(c.termStart) : '') + ' ' + esc((c.meetTime || '').split('–')[0].trim()) + ', ' + esc(c.place || '') + '<br>' +
        '<b>회비 :</b> ' + money(fee) + ' — ' + esc(c.feeNote || '신청서 제출 시 함께 납부해 주세요.') +
        ' &nbsp;<span class="ps-check">완납( ' + (s ? (paid ? '✔' : '&nbsp;&nbsp;') : '&nbsp;&nbsp;') + ' ) &nbsp; 미납( ' + (s ? (paid ? '&nbsp;&nbsp;' : '✔') : '&nbsp;&nbsp;') + ' )</span>' +
      '</div>' +
      '<table>' +
        '<tr><th class="ps-label">이름</th><td colspan="3" style="font-size:17px;font-weight:700">' + esc((s && s.name) || '') + '</td>' +
          '<td rowspan="3" style="width:30mm;text-align:center;padding:4px">' + (photo || '<span style="color:#bbb">사진</span>') + '</td></tr>' +
        '<tr><th class="ps-label">생년월일</th><td colspan="3">' + esc((s && s.birth) || '') + '</td></tr>' +
        '<tr><th class="ps-label">출석 교회</th><td colspan="3">' + esc((s && s.church) || '') + '</td></tr>' +
        '<tr><th class="ps-label">주소</th><td colspan="4">' + esc((s && s.street) || '') + '</td></tr>' +
        '<tr><th class="ps-label">도시/주/우편</th><td colspan="4">' +
          esc((s && s.city) || '') + ' &nbsp;&nbsp; ' + esc((s && s.state) || '') + ' &nbsp;&nbsp; ' + esc((s && s.zip) || '') + '</td></tr>' +
        '<tr><th class="ps-label">전화번호</th><td colspan="2">' + esc((s && s.phone) || '') + '</td>' +
          '<th class="ps-label">비상연락처</th><td>' + esc((s && s.emergency) || '') + '</td></tr>' +
        '<tr><th class="ps-label">특별활동<br>(택 1)</th><td colspan="4" class="ps-classes">' + classLine + '</td></tr>' +
      '</table>' +
      '<p style="margin-top:14px;font-size:14.5px">본인은 다음과 같이 ' + esc(c.school || 'CPC 늘푸른 대학') + '에 입학할 것을 신청합니다.</p>' +
      '<table style="width:100%"><tr>' +
        '<td style="width:60%;height:70px;vertical-align:bottom">' + ((s && s.createdAt) ? esc(s.createdAt.slice(0, 10)) : '&nbsp;') + '</td>' +
        '<td class="ps-sign" style="text-align:center">' + (sig || '<span style="color:#bbb">서명</span>') + '</td>' +
      '</tr><tr><th style="width:60%">날짜</th><th>서명</th></tr></table>' +
      '<div class="ps-receipt">' +
        '<b>영 수 증</b><br>' +
        '이름 : ' + esc((s && s.name) || '') + ' &nbsp;&nbsp;&nbsp; 날짜 : ' + esc((s && s.paidDate) || '') + ' &nbsp;&nbsp;&nbsp; 금액 : ' + money(fee) + '<br>' +
        '상기 금액을 영수하고 이에 본 영수증을 발행합니다. &nbsp;&nbsp; Sign : ______________' +
      '</div>' +
      '<div class="ps-foot">' +
        ((c.staff || []).map(function (p) { return esc(p.role) + ' : ' + esc(p.name) + (p.phone ? ' (' + esc(p.phone) + ')' : ''); }).join(' &nbsp;|&nbsp; ')) +
      '</div>';
  }

  function printForm(id) {
    var s = id ? studentById(id) : null;
    var title = (s ? s.name + '_' : '') + (S.cfg.term || '') + '_늘푸른대학_등록신청서';
    openPrint(printSheetHtml(formSheetHtml(s, !s)), {
      title: title,
      docx: function () { return buildFormDocx(s); }
    });
  }

  /* ---------- 명단 인쇄 ---------- */
  function rosterSheetHtml(klass) {
    var list = S.students.filter(function (s) { return !klass || s.klass === klass; });
    list.sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ko'); });
    var c = S.cfg;
    var rows = list.map(function (s, i) {
      var th = S.thumbs[s.id] || '';
      return '<div class="ps-grid-person">' +
        (th ? '<img src="' + th + '">' : '<span style="width:44px;height:44px;border-radius:50%;background:#eee;display:inline-block"></span>') +
        '<span style="width:26px;color:#888">' + (i + 1) + '</span>' +
        '<b style="width:92px">' + esc(s.name) + '</b>' +
        '<span style="width:96px">' + esc(s.klass || '') + '</span>' +
        '<span style="flex:1">' + esc(s.phone || '') + '</span>' +
        '<span style="width:72px;text-align:right">' + (s.feePaid === 'Y' ? '완납' : '미납') + '</span>' +
        '</div>';
    }).join('');
    return '' +
      '<h1>' + esc(c.school || 'CPC 늘푸른 대학') + '</h1>' +
      '<div class="ps-sub">' + esc(klass || '전체') + ' 명단 · ' + esc(c.term || '') + '</div>' +
      '<div class="ps-meta">' + esc(c.church || '') + ' · ' + fmtNum(list.length) + '명 · ' + todayStr() + ' 기준</div>' +
      '<hr class="ps-rule">' +
      '<div class="ps-people-head" style="display:flex;gap:8px;font-size:12.5px;color:#666;border-bottom:1px solid #999;padding-bottom:4px;margin-bottom:2px">' +
        '<span style="width:44px"></span><span style="width:26px">#</span><span style="width:92px">이름</span><span style="width:96px">반</span><span style="flex:1">전화번호</span><span style="width:72px;text-align:right">회비</span></div>' +
      rows +
      '<div class="ps-foot">' + esc(c.school || '') + ' · ' + esc(c.term || '') + '</div>';
  }

  function printRoster(klass) {
    openPrint(printSheetHtml(rosterSheetHtml(klass)), {
      title: (klass || '전체') + '_늘푸른대학_명단',
      docx: function () { return buildRosterDocx(klass); }
    });
  }

  /* ---------- 출석부 인쇄 ---------- */
  function attendanceSheetHtml() {
    var dates = termDates();
    var hist = (S.attHistory || { byDate: {} }).byDate || {};
    var cols = S.showAllDates ? dates : dates.slice(-12);
    var groups = classNames().map(function (n) {
      return { name: n, list: S.students.filter(function (s) { return s.klass === n; }) };
    });
    var rest = S.students.filter(function (s) { return classNames().indexOf(s.klass) < 0; });
    if (rest.length) groups.push({ name: '반 미지정', list: rest });
    var head = '<tr><th style="width:38px">#</th><th style="width:92px">이름</th>' +
      cols.map(function (d) { return '<th>' + Number(d.slice(5, 7)) + '/' + Number(d.slice(8, 10)) + '</th>'; }).join('') +
      '<th style="width:44px">출석</th></tr>';
    var body = '';
    var idx = 0;
    groups.forEach(function (g) {
      if (!g.list.length) return;
      body += '<tr><td colspan="' + (cols.length + 3) + '" style="background:#f1eee6;text-align:left;font-weight:700">' + esc(g.name) + ' (' + g.list.length + '명)</td></tr>';
      g.list.sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ko'); }).forEach(function (s) {
        idx++;
        var cells = cols.map(function (d) {
          var on = (hist[d] || []).indexOf(s.id) > -1;
          return '<td class="' + (on ? 'p' : '') + '">' + (on ? '●' : '') + '</td>';
        }).join('');
        var total = cols.filter(function (d) { return (hist[d] || []).indexOf(s.id) > -1; }).length;
        body += '<tr><td>' + idx + '</td><td style="text-align:left">' + esc(s.name) + '</td>' + cells + '<td>' + total + '</td></tr>';
      });
    });
    return '' +
      '<h1>' + esc(S.cfg.school || 'CPC 늘푸른 대학') + '</h1>' +
      '<div class="ps-sub">' + esc(S.cfg.term || '') + ' 출석부</div>' +
      '<div class="ps-meta">' + esc(S.cfg.church || '') + ' · ' + cols.length + '회 · ' + todayStr() + ' 출력</div>' +
      '<hr class="ps-rule">' +
      '<table class="att"><thead>' + head + '</thead><tbody>' + body + '</tbody></table>' +
      '<div class="ps-foot">● = 출석 &nbsp; · &nbsp; 빈칸 = 결석/미기록</div>';
  }

  function printAttendance() {
    openPrint(printSheetHtml(attendanceSheetHtml(), { landscape: true }), {
      title: (S.cfg.term || '') + '_늘푸른대학_출석부',
      docx: function () { return buildAttendanceDocx(); }
    });
  }

  /* ---------- 매일성경 인쇄 ---------- */
  function bibleSheetHtml() {
    var stats = S.bible.stats || {};
    var key = S.bibleFilter;
    var goal = Number(S.cfg.bibleGoal || 0);
    var rows = S.students.map(function (s) {
      var st = stats[s.id] || {};
      return { s: s, month: st.month || 0, half: st.half || 0, year: st.year || 0, all: st.all || 0, last: st.last || '' };
    }).filter(function (r) { return r.all > 0; }).sort(function (a, b) { return b[key] - a[key] || a.s.name.localeCompare(b.s.name); });
    var body = rows.map(function (r, i) {
      return '<tr><td>' + (i + 1) + '</td><td style="text-align:left"><b>' + esc(r.s.name) + '</b></td><td>' + esc(r.s.klass || '') + '</td>' +
        '<td>' + r.month + '</td><td>' + r.half + '</td><td>' + r.year + '</td><td><b>' + r.all + '</b></td>' +
        '<td style="text-align:left">' + esc(r.last || '') + '</td>' +
        '<td>' + (goal > 0 && r.all >= goal ? '○' : '') + '</td></tr>';
    }).join('');
    return '' +
      '<h1>' + esc(S.cfg.school || 'CPC 늘푸 큰 대학') + '</h1>' +
      '<div class="ps-sub">' + esc(S.cfg.term || '') + ' 매일성경 묵상 누적표</div>' +
      '<div class="ps-meta">' + esc(S.cfg.church || '') + ' · ' + fmtNum(rows.length) + '명 · ' + todayStr() + ' 출력</div>' +
      '<hr class="ps-rule">' +
      '<table><thead><tr><th>#</th><th>이름</th><th>반</th><th>이번 달</th><th>6개월</th><th>1년</th><th>전체</th><th>최근</th><th>선물</th></tr></thead>' +
      '<tbody>' + (body || '<tr><td colspan="9" style="text-align:center;color:#888">기록이 없습니다.</td></tr>') + '</tbody></table>' +
      '<div class="ps-foot">' + esc(S.cfg.giftNote || '') + ' (전체 누적 ' + fmtNum(goal) + '회 이상)</div>';
  }

  function printBible() {
    openPrint(printSheetHtml(bibleSheetHtml()), {
      title: (S.cfg.term || '') + '_늘푸른대학_매일성경_누적',
      docx: function () { return buildBibleDocx(); }
    });
  }

  /* ---------- QR 인쇄 ---------- */
  function printQr(kind) {
    var base = location.origin + location.pathname.replace(/index\.html$/, '');
    var url = base + '?mode=' + (kind === 'register' ? 'register' : 'checkin');
    var cv = document.createElement('canvas');
    drawQR(cv, url, 900, 3);
    var img = cv.toDataURL('image/png');
    var inner = '' +
      '<h1>' + esc(S.cfg.school || 'CPC 늘푸른 대학') + '</h1>' +
      '<div class="ps-sub">' + (kind === 'register' ? '등록 신청서 QR' : '오늘 출석 QR') + '</div>' +
      '<div class="ps-meta">' + esc(S.cfg.term || '') + (kind !== 'register' ? ' · ' + fmtKoDate(todayStr()) : '') + '</div>' +
      '<div style="text-align:center;margin-top:18px"><img src="' + img + '" style="width:120mm;height:120mm"></div>' +
      '<p style="text-align:center;font-size:20px;font-weight:700;margin-top:14px">' +
        (kind === 'register' ? '휴대폰 카메라로 QR을 찍어 신청서를 작성해 주세요' : '들어오시면서 QR을 찍고 이름을 눌러 주세요') + '</p>' +
      '<p style="text-align:center;color:#555;font-size:12px">' + esc(url) + '</p>';
    openPrint(printSheetHtml(inner), { title: (kind === 'register' ? '등록신청' : '출석') + '_QR', docx: null });
  }

  /* ---------- PDF ---------- */
  var LIB = {};
  function loadScriptOnce(key, src) {
    if (LIB[key]) return LIB[key];
    LIB[key] = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = function () { resolve(true); };
      s.onerror = function () { reject(new Error('도구를 불러오지 못했습니다.')); };
      document.head.appendChild(s);
    });
    return LIB[key];
  }
  function ensurePdfLibs() {
    var jobs = [];
    if (!window.html2canvas) jobs.push(loadScriptOnce('h2c', 'vendor/html2canvas.min.js'));
    if (!(window.jspdf && window.jspdf.jsPDF)) jobs.push(loadScriptOnce('jspdf', 'vendor/jspdf.umd.min.js'));
    return Promise.all(jobs);
  }
  function fontsReady() {
    return new Promise(function (res) {
      var done = false;
      function go() { if (!done) { done = true; res(); } }
      try { if (document.fonts && document.fonts.ready) document.fonts.ready.then(go, go); else go(); } catch (e) { go(); }
      setTimeout(go, 2500);
    });
  }

  function safeFile(name) {
    return String(name || '늘푸른대학').replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, '_').slice(0, 80);
  }

  function saveBlob(blob, name) {
    var type = blob.type || '';
    var file = null;
    try { file = new File([blob], name, { type: type }); } catch (e) { file = null; }
    var canShare = false;
    if (file && navigator.canShare) {
      try { canShare = navigator.canShare({ files: [file] }); } catch (e) { canShare = false; }
    }
    if (canShare) {
      navigator.share({ files: [file], title: name }).then(function () {
        toast('내보냈습니다 · ' + name, 'ok');
      }, function (err) {
        if (err && err.name === 'AbortError') return;
        downloadBlob(blob, name);
      });
      return;
    }
    downloadBlob(blob, name);
  }

  function downloadBlob(blob, name) {
    try {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = name; a.rel = 'noopener';
      document.body.appendChild(a); a.click();
      setTimeout(function () { if (a.parentNode) a.parentNode.removeChild(a); URL.revokeObjectURL(url); }, 4000);
      toast('저장했습니다 · ' + name, 'ok');
    } catch (e) { toast('저장하지 못했습니다.', 'err'); }
  }

  function pdfMake(sheetEl) {
    var landscape = sheetEl.classList.contains('landscape');
    var pageW = landscape ? 1056 : 816;
    var pageH = landscape ? 816 : 1056;
    return fontsReady().then(function () {
      return ensurePdfLibs();
    }).then(function () {
      var holder = document.createElement('div');
      holder.style.cssText = 'position:fixed;left:-10000px;top:0;width:' + pageW + 'px;background:#fff;';
      var clone = sheetEl.cloneNode(true);
      clone.style.width = pageW + 'px';
      clone.style.maxWidth = 'none';
      clone.style.boxShadow = 'none';
      holder.appendChild(clone);
      document.body.appendChild(holder);
      // 사진이 모두 로드될 때까지
      var imgs = $$('img', clone);
      return Promise.all(imgs.map(function (im) {
        return im.complete ? Promise.resolve() : new Promise(function (r) { im.onload = im.onerror = r; });
      })).then(function () {
        return new Promise(function (r) { setTimeout(r, 80); });
      }).then(function () {
        return window.html2canvas(clone, {
          scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false,
          width: pageW, windowWidth: pageW + 40, height: clone.scrollHeight
        });
      }).then(function (canvas) {
        if (holder.parentNode) holder.parentNode.removeChild(holder);
        return { canvas: canvas, pageW: pageW, pageH: pageH, landscape: landscape };
      }, function (err) {
        if (holder.parentNode) holder.parentNode.removeChild(holder);
        throw err;
      });
    }).then(function (res) {
      var canvas = res.canvas;
      var scale = canvas.width / res.pageW;
      var pagePx = res.pageH * scale;
      // 빈 줄 찾기용 잉크 표
      var ink = null;
      try {
        var ctx = canvas.getContext('2d');
        var data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        ink = new Uint8Array(canvas.height);
        var step = canvas.width > 1200 ? 2 : 1;
        for (var y = 0; y < canvas.height; y++) {
          var off = y * canvas.width * 4;
          for (var x = 0; x < canvas.width; x += step) {
            var p = off + x * 4;
            if (data[p] < 235 || data[p + 1] < 235 || data[p + 2] < 235) { ink[y] = 1; break; }
          }
        }
      } catch (e) { ink = null; }
      function findCut(start) {
        var ideal = start + pagePx;
        if (ideal >= canvas.height) return canvas.height;
        if (!ink) return ideal;
        var min = Math.max(start + pagePx * 0.45, ideal - 200);
        for (var yy = Math.floor(ideal); yy > min; yy--) {
          var blank = true;
          for (var k = 0; k < 6; k++) { if (ink[Math.min(canvas.height - 1, yy + k)]) { blank = false; break; } }
          if (blank) return yy;
        }
        return Math.floor(ideal);
      }
      var pages = [];
      var start = 0, guard = 0;
      while (start < canvas.height - 4 && guard++ < 40) {
        var cut = findCut(start);
        if (cut <= start) cut = Math.min(canvas.height, start + pagePx);
        var h = cut - start;
        var c2 = document.createElement('canvas');
        c2.width = canvas.width;
        c2.height = h;
        c2.getContext('2d').drawImage(canvas, 0, start, canvas.width, h, 0, 0, canvas.width, h);
        pages.push(c2);
        start = cut;
      }
      var JsPDF = window.jspdf.jsPDF;
      var pdf = new JsPDF({ unit: 'mm', format: 'letter', orientation: res.landscape ? 'landscape' : 'portrait', compress: true });
      var pw = res.landscape ? 279.4 : 215.9;
      var ph = res.landscape ? 215.9 : 279.4;
      var margin = 10;
      var cw = pw - margin * 2;
      pages.forEach(function (pc, i) {
        if (i) pdf.addPage();
        var ch = pc.height * (cw / pc.width);
        var maxH = ph - margin * 2;
        if (ch > maxH) {
          var ratio = maxH / ch;
          var w2 = cw * ratio;
          pdf.addImage(pc.toDataURL('image/jpeg', 0.92), 'JPEG', margin + (cw - w2) / 2, margin, w2, maxH, 'p' + i, 'FAST');
        } else {
          pdf.addImage(pc.toDataURL('image/jpeg', 0.92), 'JPEG', margin, margin, cw, ch, 'p' + i, 'FAST');
        }
      });
      return pdf.output('blob');
    });
  }

  function pdfFromPreview() {
    var sheet = $('#print-sheet');
    if (!sheet) return;
    busy(true);
    pdfMake(sheet).then(function (blob) {
      busy(false);
      saveBlob(blob, safeFile(PRINT.title) + '.pdf');
    }).catch(function (e) {
      busy(false);
      toast('PDF를 만들지 못했습니다 — ' + (e.message || e), 'err');
      try { window.print(); } catch (e2) {}
    });
  }

  /* ---------- DOCX ---------- */
  function dataUrlBytes(u) {
    var b = atob(u.split(',')[1]);
    var arr = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) arr[i] = b.charCodeAt(i);
    return arr;
  }
  function hasDocx() { return window.DocxLite && typeof window.DocxLite.makeDocx === 'function'; }

  function docxSave(doc, name) {
    if (!hasDocx()) { toast('Word 도구를 불러오지 못했습니다.', 'err'); return; }
    var bytes = window.DocxLite.makeDocx(doc);
    var blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    saveBlob(blob, safeFile(name) + '.docx');
  }

  function buildFormDocx(s) {
    var c = S.cfg;
    var images = [];
    var blocks = [];
    var fee = Number((s && s.feeAmount) || c.fee || 0);
    blocks.push({ text: c.school || 'CPC 늘푸른 대학', size: 44, bold: true, align: 'center', after: 60 });
    blocks.push({ text: (c.term || '') + ' 등록신청서', size: 32, bold: true, align: 'center', after: 200 });
    blocks.push({ text: '신청자격 : ' + (c.qualify || '65세 이상'), size: 24, after: 40 });
    blocks.push({ text: '학기 : ' + (c.termStart ? fmtKoDate(c.termStart) : '') + (c.termEnd ? ' – ' + fmtKoDate(c.termEnd) : '') + ' 이며 ' + (c.meetDay || '') + ' ' + (c.meetTime || '') + ' 입니다.', size: 24, after: 40 });
    blocks.push({ text: '개강일·장소 : ' + (c.termStart ? fmtKoDate(c.termStart) : '') + ' ' + String(c.meetTime || '').split('–')[0].trim() + ', ' + (c.place || ''), size: 24, after: 40 });
    blocks.push({ text: '회비 : $' + fmtNum(fee) + '   —   완납 ( ' + (s && s.feePaid === 'Y' ? '○' : '  ') + ' )     미납 ( ' + (s && s.feePaid === 'Y' ? '  ' : '○') + ' )', size: 24, after: 200 });
    blocks.push({
      table: {
        header: false,
        rows: [
          ['이름', (s && s.name) || ''],
          ['생년월일', (s && s.birth) || ''],
          ['출석 교회', (s && s.church) || ''],
          ['주소', [(s && s.street) || '', (s && s.city) || '', (s && s.state) || '', (s && s.zip) || ''].filter(Boolean).join(', ')],
          ['전화번호', (s && s.phone) || ''],
          ['비상연락처', (s && s.emergency) || ''],
          ['특별활동(반)', (s && s.klass) || (c.classes || []).map(function (k) { return k.name; }).join(' / ')]
        ],
        widths: [2200, 6870],
        size: 22
      }
    });
    blocks.push({ text: '', size: 20, after: 80 });
    blocks.push({ text: '본인은 다음과 같이 ' + (c.school || 'CPC 늘푸른 대학') + '에 입학할 것을 신청합니다.', size: 24, after: 160 });
    var runs = [{ text: '날짜 : ' + ((s && s.createdAt) ? s.createdAt.slice(0, 10) : '            ') + '          서명 : ', size: 24 }];
    if (s && s.signature && s.signature.indexOf('data:image/png') === 0) {
      images.push({ id: 'sig', data: dataUrlBytes(s.signature), ext: 'png', cx: 1371600, cy: 548640 });
      runs.push({ image: 'sig', cx: 1371600, cy: 548640 });
    }
    blocks.push({ text: '', size: 24, runs: runs, after: 240 });
    blocks.push({ text: '영 수 증', size: 26, bold: true, after: 60, borderTop: true });
    blocks.push({ text: '이름 : ' + ((s && s.name) || '') + '     날짜 : ' + ((s && s.paidDate) || '') + '     금액 : $' + fmtNum(fee), size: 22, after: 40 });
    blocks.push({ text: '상기 금액을 영수하고 이에 본 영수증을 발행합니다.      Sign : ______________', size: 22, after: 160 });
    blocks.push({ text: (c.staff || []).map(function (p) { return p.role + ' : ' + p.name + (p.phone ? ' (' + p.phone + ')' : ''); }).join('   |   '), size: 20, align: 'center', color: '555555' });
    return { title: '늘푸른대학 등록신청서', meta: c.term, blocks: blocks, images: images, creator: 'CPC 늘푸른 대학' };
  }

  function buildRosterDocx(klass) {
    var list = S.students.filter(function (s) { return !klass || s.klass === klass; })
      .sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ko'); });
    var c = S.cfg;
    var blocks = [];
    var images = [];
    blocks.push({ text: c.school || 'CPC 늘푸른 대학', size: 40, bold: true, align: 'center', after: 60 });
    blocks.push({ text: (klass || '전체') + ' 명단 · ' + (c.term || ''), size: 28, bold: true, align: 'center', after: 80 });
    blocks.push({ text: c.church + ' · ' + list.length + '명 · ' + todayStr(), size: 20, align: 'center', after: 200 });
    list.forEach(function (s, i) {
      var runs = [];
      var thumb = S.thumbs[s.id];
      if (thumb && thumb.indexOf('data:image/jpeg') === 0) {
        var id = 'p' + i;
        images.push({ id: id, data: dataUrlBytes(thumb), ext: 'jpeg', cx: 320040, cy: 320040 });
        runs.push({ image: id, cx: 320040, cy: 320040 });
        runs.push({ text: '  ' });
      }
      runs.push({ text: (i + 1) + '. ' + s.name + '   ', size: 24, bold: true });
      runs.push({ text: (s.klass || '') + '   ' + (s.phone || '') + '   ' + (s.birth || '') + '   ' + (s.feePaid === 'Y' ? '완납' : '미납'), size: 20, color: '444444' });
      blocks.push({ text: '', size: 24, runs: runs, after: 80 });
    });
    return { title: '늘푸른대학 명단', meta: klass || '전체', blocks: blocks, images: images, creator: 'CPC 늘푸른 대학' };
  }

  function buildAttendanceDocx() {
    var dates = termDates();
    var hist = (S.attHistory || { byDate: {} }).byDate || {};
    var cols = S.showAllDates ? dates : dates.slice(-12);
    var header = ['#', '이름'].concat(cols.map(function (d) { return Number(d.slice(5, 7)) + '/' + Number(d.slice(8, 10)); })).concat(['출석']);
    var rows = [header];
    var idx = 0;
    classNames().forEach(function (n) {
      var list = S.students.filter(function (s) { return s.klass === n; });
      if (!list.length) return;
      rows.push(['', n + ' (' + list.length + '명)'].concat(cols.map(function () { return ''; })).concat(['']));
      list.sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ko'); }).forEach(function (s) {
        idx++;
        var marks = cols.map(function (d) { return (hist[d] || []).indexOf(s.id) > -1 ? '●' : ''; });
        var total = marks.filter(Boolean).length;
        rows.push([String(idx), s.name].concat(marks).concat([String(total)]));
      });
    });
    return {
      title: '늘푸른대학 출석부', meta: S.cfg.term,
      blocks: [
        { text: S.cfg.school || 'CPC 늘푸른 대학', size: 38, bold: true, align: 'center', after: 60 },
        { text: (S.cfg.term || '') + ' 출석부', size: 28, bold: true, align: 'center', after: 80 },
        { text: S.cfg.church + ' · ' + todayStr(), size: 20, align: 'center', after: 160 },
        { table: { rows: rows, header: true, size: 16 } }
      ],
      creator: 'CPC 늘푸른 대학'
    };
  }

  function buildBibleDocx() {
    var stats = S.bible.stats || {};
    var goal = Number(S.cfg.bibleGoal || 0);
    var key = S.bibleFilter;
    var rows = [['#', '이름', '반', '이번 달', '6개월', '1년', '전체', '최근', '선물']];
    S.students.map(function (s) {
      var st = stats[s.id] || {};
      return { s: s, month: st.month || 0, half: st.half || 0, year: st.year || 0, all: st.all || 0, last: st.last || '' };
    }).filter(function (r) { return r.all > 0; })
      .sort(function (a, b) { return b[key] - a[key]; })
      .forEach(function (r, i) {
        rows.push([String(i + 1), r.s.name, r.s.klass || '', String(r.month), String(r.half), String(r.year), String(r.all), r.last || '', goal > 0 && r.all >= goal ? '○' : '']);
      });
    return {
      title: '늘푸른대학 매일성경 누적', meta: S.cfg.term,
      blocks: [
        { text: S.cfg.school || 'CPC 늘푸른 대학', size: 38, bold: true, align: 'center', after: 60 },
        { text: (S.cfg.term || '') + ' 매일성경 묵상 누적표', size: 28, bold: true, align: 'center', after: 80 },
        { text: S.cfg.church + ' · ' + todayStr(), size: 20, align: 'center', after: 160 },
        { table: { rows: rows, header: true, size: 18 } },
        { text: S.cfg.giftNote || '', size: 20, after: 40 }
      ],
      creator: 'CPC 늘푸른 대학'
    };
  }

  /* ---------- 전역 클릭 ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act]');
    if (!t) return;
    var act = t.getAttribute('data-act');
    var id = t.getAttribute('data-id');
    if (act === 'go') {
      e.preventDefault();
      go(t.getAttribute('data-mode') || '');
      return;
    }
    if (act === 'go-back') {
      e.preventDefault();
      var big = document.querySelector('.big-qr');
      if (big) { big.remove(); return; }
      if ($('#modal-root').innerHTML) { closeModal(); return; }
      if ($('#print-root').innerHTML) { closePrint(); return; }
      var prev = NAV_HIST.length ? NAV_HIST.pop() : '';
      go(prev, null, true);
      return;
    }
    if (act === 'admin-login' || act === 'admin-open') { e.preventDefault(); openAdmin(); return; }
    if (act === 'admin-verify') { e.preventDefault(); adminVerify(); return; }
    if (act === 'admin-logout') {
      e.preventDefault();
      storeDel(LS.token); S.token = ''; S.admin = false;
      toast('관리자 화면을 잠갔습니다.');
      go(''); loadState(); return;
    }
    if (act === 'modal-close' || act === 'modal-back') {
      if (act === 'modal-back' && e.target !== t) return;
      e.preventDefault(); closeModal(); return;
    }
    if (act === 'sign-clear') {
      e.preventDefault();
      if (SIGN.ctx) { SIGN.ctx.clearRect(0, 0, SIGN.canvas.width, SIGN.canvas.height); SIGN.drawn = false; $('#sign-pad').classList.remove('has-ink'); }
      return;
    }
    if (act === 'checkin-ask') { e.preventDefault(); checkinAsk(id); return; }
    if (act === 'checkin-one') { e.preventDefault(); checkinOne(id); return; }
    if (act === 'ck-class') { e.preventDefault(); S.klass = t.getAttribute('data-klass') || ''; render(); return; }
    if (act === 'bible-check') { e.preventDefault(); bibleCheck(id); return; }
    if (act === 'bible-pick') { e.preventDefault(); biblePick(); return; }
    if (act === 'bible-choose') {
      e.preventDefault(); S.me = id; storeSet(LS.me, id); closeModal(); render();
      toast('이름을 기억했습니다. 다음부터는 버튼 한 번으로 체크됩니다.');
      return;
    }
    if (act === 'bible-filter') { e.preventDefault(); S.bibleFilter = t.getAttribute('data-f'); render(); return; }
    if (act === 'ad-tab') { e.preventDefault(); S.tab = t.getAttribute('data-tab'); S.q = ''; render(); return; }
    if (act === 'student-open') { e.preventDefault(); openStudent(id); return; }
    if (act === 'student-edit') { e.preventDefault(); openStudentEdit(id); return; }
    if (act === 'student-fee') { e.preventDefault(); toggleFee(id, t.getAttribute('data-paid')); return; }
    if (act === 'student-del') { e.preventDefault(); deleteStudent(id); return; }
    if (act === 'student-photo') { e.preventDefault(); openPhoto(id); return; }
    if (act === 'photo-choose') { e.preventDefault(); var f = $('#ph-file'); if (f) f.click(); return; }
    if (act === 'photo-del') {
      e.preventDefault();
      if (!confirm('사진을 지울까요?')) return;
      apiPost({ action: 'deletePhoto', token: token(), id: id }).then(function () {
        delete S.thumbs[id];
        var c2 = jsonGet(LS.thumbs); if (c2 && c2.map) { delete c2.map[id]; jsonSet(LS.thumbs, c2); }
        toast('사진을 지웠습니다.', 'ok'); closeModal(); render();
      });
      return;
    }
    if (act === 'print-form') { e.preventDefault(); printForm(id || ''); return; }
    if (act === 'print-roster') { e.preventDefault(); printRoster(t.getAttribute('data-klass') || ''); return; }
    if (act === 'print-attend') { e.preventDefault(); printAttendance(); return; }
    if (act === 'print-bible') { e.preventDefault(); printBible(); return; }
    if (act === 'print-qr') { e.preventDefault(); printQr(t.getAttribute('data-kind')); return; }
    if (act === 'big-qr') { e.preventDefault(); bigQr(t.getAttribute('data-kind')); return; }
    if (act === 'big-qr-close') { e.preventDefault(); var el = t.closest('.big-qr'); if (el) el.remove(); return; }
    if (act === 'attend-toggle') { e.preventDefault(); attendToggle(id); return; }
    if (act === 'klass-add') { e.preventDefault(); klassAdd(); return; }
    if (act === 'klass-del') { e.preventDefault(); klassDel(t.getAttribute('data-i')); return; }
    if (act === 'pv-pdf') { e.preventDefault(); pdfFromPreview(); return; }
    if (act === 'pv-docx') {
      e.preventDefault();
      if (!PRINT.docx) { toast('이 문서는 Word 저장을 지원하지 않습니다.', 'err'); return; }
      try { var doc = PRINT.docx(); docxSave(doc, PRINT.title); } catch (err) { toast('Word를 만들지 못했습니다 — ' + (err.message || err), 'err'); }
      return;
    }
    if (act === 'pv-print') { e.preventDefault(); window.print(); return; }
    if (act === 'pv-close') { e.preventDefault(); closePrint(); return; }
  });

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.id === 'at-date') { S.attendDate = t.value; render(); }
    if (t.id === 'at-klass') { S.klass = t.value; render(); }
  });
  document.addEventListener('input', function (e) {
    if (e.target.id === 'at-q') {
      S.q = e.target.value;
      var q = nz(S.q).toLowerCase();
      $$('#at-grid .person-card').forEach(function (el) {
        el.style.display = (!q || el.querySelector('b').textContent.toLowerCase().indexOf(q) > -1) ? '' : 'none';
      });
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      var big = document.querySelector('.big-qr');
      if (big) { big.remove(); return; }
      if ($('#modal-root').innerHTML) { closeModal(); return; }
      if ($('#print-root').innerHTML) { closePrint(); }
    }
  });

  /* ---------- 시작 ---------- */
  function init() {
    S.mode = readMode();
    S.token = storeGet(LS.token) || '';
    S.me = storeGet(LS.me) || '';
    S.wantAdmin = (S.mode === 'admin');
    if (S.mode === 'admin' && !S.token) { S.mode = ''; }
    renderChrome();
    loadState().then(function () {
      if (S.wantAdmin && !S.admin) { openAdmin(); S.wantAdmin = false; }
      render();
    });
  }

  window.App = {
    state: S, reload: reload, go: go,
    _pdf: pdfMake
  };

  window.addEventListener('popstate', function () {
    S.mode = readMode();
    if (S.mode === 'admin' && !S.admin) { openAdmin(); return; }
    render();
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
