/* 세리토스 장로교회 · 주일 QR 출석체크
   백엔드: Google Apps Script (gas/code.gs) + Google Sheet CPC_주일출석_DB
   성도 화면은 이름 검색과 출석만 하고, 전화번호·주소는 관리자 코드로만 열립니다. */
(function () {
  'use strict';

  var API_URL = 'https://script.google.com/macros/s/AKfycbz_sKL2k7_-Rgwa5DbAdFLKgEPkp0yWBvU9JS-IaURkn7hufv4vDUesJuwuJgfv-Q6P/exec';
  var LS = {
    member: 'cpc.sun.checkin.member',
    svc: 'cpc.sun.checkin.svc',
    admin: 'cpc.sun.checkin.admin',
    cfg: 'cpc.sun.checkin.cfg'
  };
  var DEFAULT_CFG = {
    church: '세리토스 장로교회',
    title: '주일 출석체크',
    services: [
      { k: '1', label: '1부 예배', time: '07:30' },
      { k: '2', label: '2부 예배', time: '09:30' },
      { k: '3', label: '3부 예배', time: '11:30' }
    ],
    greeting: '주일 예배에 오신 것을 환영합니다'
  };

  var S = {
    cfg: DEFAULT_CFG,
    date: '',
    counts: {},
    uniq: 0,
    total: 2584,
    svc: '2',
    member: null,
    token: '',
    admin: null,
    tab: 'dash',
    q: ''
  };

  /* ---------------- 기본 도구 ---------------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(v) {
    return String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseYmd(s) { return new Date(String(s || '').slice(0, 10) + 'T12:00:00'); }
  var WD = ['주일', '월', '화', '수', '목', '금', '토'];
  function fmtKo(s) {
    var d = parseYmd(s);
    if (isNaN(d.getTime())) return s || '';
    return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WD[d.getDay()] + ')';
  }
  function fmtKoShort(s) {
    var d = parseYmd(s);
    if (isNaN(d.getTime())) return s || '';
    return (d.getMonth() + 1) + '/' + d.getDate() + '(' + WD[d.getDay()] + ')';
  }
  function storeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function storeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function storeDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function jsonGet(k) { try { var v = storeGet(k); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
  function jsonSet(k, v) { try { storeSet(k, JSON.stringify(v)); } catch (e) {} }
  function qsObj(o) {
    var out = [];
    for (var k in o) if (o[k] !== undefined && o[k] !== null && o[k] !== '') out.push(encodeURIComponent(k) + '=' + encodeURIComponent(o[k]));
    return out.join('&');
  }
  function urlParam(k) {
    var m = new RegExp('[?&]' + k + '=([^&#]*)').exec(location.search);
    return m ? decodeURIComponent(m[1]) : '';
  }
  function apiGet(params) {
    return fetch(API_URL + '?' + qsObj(params), { method: 'GET', cache: 'no-store', redirect: 'follow' })
      .then(function (r) { return r.json(); });
  }
  function apiPost(body) {
    return fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
      redirect: 'follow'
    }).then(function (r) { return r.json(); });
  }
  var toastT = null;
  function toast(msg, kind) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.className = 'toast' + (kind === 'err' ? ' err' : '');
    el.hidden = false;
    clearTimeout(toastT);
    toastT = setTimeout(function () { el.hidden = true; }, 3200);
  }
  var busyN = 0;
  function busy(on) {
    busyN = Math.max(0, busyN + (on ? 1 : -1));
    var el = $('#busy');
    if (busyN && !el) {
      el = document.createElement('div');
      el.id = 'busy'; el.className = 'busy-cover';
      el.innerHTML = '<div class="spinner"></div>';
      document.body.appendChild(el);
    } else if (!busyN && el && el.parentNode) {
      el.parentNode.removeChild(el);
    }
  }
  function digits(s) { return String(s || '').replace(/[^0-9+]/g, ''); }
  function svcLabel(k) {
    var list = (S.cfg && S.cfg.services) || DEFAULT_CFG.services;
    for (var i = 0; i < list.length; i++) if (String(list[i].k) === String(k)) return list[i].label;
    return k + '부 예배';
  }
  function svcTime(k) {
    var list = (S.cfg && S.cfg.services) || DEFAULT_CFG.services;
    for (var i = 0; i < list.length; i++) if (String(list[i].k) === String(k)) return list[i].time || '';
    return '';
  }
  function guessSvc() {
    var h = new Date().getHours(), m = new Date().getMinutes();
    var t = h * 60 + m;
    if (t < 8 * 60 + 50) return '1';
    if (t < 10 * 60 + 50) return '2';
    return '3';
  }

  /* ---------------- 시작 ---------------- */
  function init() {
    S.member = jsonGet(LS.member);
    var savedCfg = jsonGet(LS.cfg);
    if (savedCfg && savedCfg.services) S.cfg = savedCfg;
    S.svc = String(urlParam('service') || storeGet(LS.svc) || guessSvc());
    var mode = urlParam('mode') || 'checkin';
    if (mode === 'admin') { renderAdminGate(); }
    else if (mode === 'screen') { renderBigScreen(urlParam('service') || S.svc); }
    else { renderCheckin(); }
    loadToday();
  }

  function loadToday() {
    apiGet({ action: 'today' }).then(function (r) {
      if (!r || !r.ok) return;
      S.cfg = Object.assign({}, DEFAULT_CFG, r.cfg || {});
      jsonSet(LS.cfg, S.cfg);
      S.date = r.date;
      S.counts = r.counts || {};
      S.uniq = r.uniq || 0;
      if (document.querySelector('.hero')) updateCheckinHead();
    }).catch(function () {
      if (document.querySelector('.hero') && !S.date) {
        S.date = ymd(new Date());
        updateCheckinHead();
      }
    });
  }

  /* ================= 성도 화면 ================= */
  function renderCheckin() {
    var app = $('#app');
    app.innerHTML =
      '<div class="topbar">' +
        '<div class="church">' + esc(S.cfg.church) + '</div>' +
        '<div class="right"><button class="mini" data-act="go-admin">관리자</button></div>' +
      '</div>' +
      '<div class="hero">' +
        '<div class="date" id="hero-date">' + esc(S.date ? fmtKo(S.date) : '') + '</div>' +
        '<h1>주일 출석체크</h1>' +
        '<div class="greet">' + esc(S.cfg.greeting || '') + '</div>' +
        '<div class="stat" id="hero-stat">' + statHtml() + '</div>' +
      '</div>' +
      '<div id="quick-slot"></div>' +
      '<div class="card">' +
        '<h2>예배를 골라 주세요</h2>' +
        '<div class="svc-row" id="svc-row">' + svcButtons() + '</div>' +
      '</div>' +
      '<div class="card">' +
        '<h2>이름으로 출석하기</h2>' +
        '<div class="searchbox">' +
          '<span class="ico">🔍</span>' +
          '<input id="q" type="search" inputmode="text" autocapitalize="none" autocorrect="off" spellcheck="false" autocomplete="off" placeholder="이름을 입력하세요" value="' + esc(S.q) + '">' +
        '</div>' +
        '<div class="hint" id="q-hint">이름 두 글자 이상 입력하면 찾을 수 있습니다.</div>' +
        '<div class="results" id="results"></div>' +
      '</div>' +
      '<div class="foot">' +
        '문의는 교회 사무실로 연락해 주세요 · <a href="?mode=admin">관리자</a>' +
      '</div>';
    updateQuick();
    bindCheckin();
    if (S.q) doSearch(S.q);
  }

  function statHtml() {
    if (!S.date) return '<span>오늘 출석을 불러오는 중입니다…</span>';
    var parts = [];
    var list = (S.cfg && S.cfg.services) || [];
    for (var i = 0; i < list.length; i++) {
      var k = String(list[i].k);
      parts.push(esc(list[i].label.replace(' 예배', '')) + ' <b>' + (S.counts[k] || 0) + '</b>');
    }
    return parts.join('<span style="opacity:.35"> | </span>');
  }

  function updateCheckinHead() {
    var d = $('#hero-date'); if (d) d.textContent = fmtKo(S.date);
    var st = $('#hero-stat'); if (st) st.innerHTML = statHtml();
  }

  function svcButtons() {
    var list = (S.cfg && S.cfg.services) || DEFAULT_CFG.services;
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var k = String(list[i].k);
      out.push('<button class="svc-btn' + (String(S.svc) === k ? ' on' : '') + '" data-act="pick-svc" data-k="' + esc(k) + '">' +
        '<span class="t">' + esc(list[i].label.replace(' 예배', '')) + '</span>' +
        '<span class="hm">' + esc(list[i].time || '') + '</span></button>');
    }
    return out.join('');
  }

  function updateQuick() {
    var slot = $('#quick-slot');
    if (!slot) return;
    if (!S.member) { slot.innerHTML = ''; return; }
    var m = S.member;
    slot.innerHTML =
      '<div class="card quick-card">' +
        '<div class="who">' + esc(m.name) + '님</div>' +
        '<div class="meta">' + esc(metaText(m)) + '</div>' +
        '<button class="btn btn-gold btn-lg btn-block" data-act="quick-checkin">' +
          esc(svcLabel(S.svc)) + ' 바로 출석 체크하기</button>' +
      '</div>';
  }

  function metaText(m) {
    var bits = [];
    if (m.comm && m.comm !== '미지정') bits.push(m.comm);
    if (m.dist && m.dist !== '미지정') bits.push(m.dist);
    if (m.soon && m.soon !== '미지정') bits.push(m.soon);
    if (m.role) bits.push(m.role);
    return bits.join(' · ') || '소속 미지정';
  }

  function bindCheckin() {
    var row = $('#svc-row');
    if (row) row.addEventListener('click', function (e) {
      var b = e.target.closest('[data-act="pick-svc"]');
      if (!b) return;
      S.svc = b.getAttribute('data-k');
      storeSet(LS.svc, S.svc);
      $$('#svc-row .svc-btn').forEach(function (x) { x.classList.toggle('on', x === b); });
      updateQuick();
    });
    var q = $('#q');
    if (q) {
      var t = null;
      q.addEventListener('input', function () {
        S.q = q.value;
        clearTimeout(t);
        t = setTimeout(function () { doSearch(S.q); }, 260);
      });
    }
    var app = $('#app');
    app.onclick = function (e) {
      var b = e.target.closest('[data-act]');
      if (!b) return;
      var act = b.getAttribute('data-act');
      if (act === 'go-admin') { location.href = '?mode=admin'; return; }
      if (act === 'quick-checkin') { openConfirm(S.member, true); return; }
      if (act === 'pick-result') {
        var id = b.getAttribute('data-id');
        var m = S.lastList && S.lastList.filter(function (x) { return x[0] === id; })[0];
        if (m) openConfirm({ id: m[0], name: m[1], comm: m[2], dist: m[3], soon: m[4], role: m[5] });
      }
    };
  }

  function doSearch(q) {
    q = String(q || '').replace(/^\s+|\s+$/g, '');
    var out = $('#results');
    var hint = $('#q-hint');
    if (!out) return;
    if (q.length < 2) {
      out.innerHTML = '';
      if (hint) hint.textContent = q.length === 1 ? '한 글자 더 입력해 주세요.' : '이름 두 글자 이상 입력하면 찾을 수 있습니다.';
      return;
    }
    if (hint) hint.textContent = '찾는 중…';
    apiGet({ action: 'search', q: q }).then(function (r) {
      if (!r || !r.ok) throw new Error(r && r.message ? r.message : '검색하지 못했습니다.');
      S.lastList = r.list || [];
      if (!S.lastList.length) {
        out.innerHTML = '<div class="empty">‘' + esc(q) + '’ 이름을 찾지 못했습니다.<br><span class="small">이름을 다시 확인해 주시고, 없으면 교회 사무실로 알려 주세요.</span></div>';
        if (hint) hint.textContent = '';
        return;
      }
      out.innerHTML = S.lastList.map(function (m) {
        return '<button class="result" data-act="pick-result" data-id="' + esc(m[0]) + '">' +
          '<div style="min-width:0">' +
            '<div class="nm">' + esc(m[1]) + '</div>' +
            '<div class="sub">' + esc(metaText({ comm: m[2], dist: m[3], soon: m[4], role: m[5] })) + '</div>' +
          '</div><span class="go">선택 ›</span></button>';
      }).join('');
      if (hint) hint.textContent = r.more ? '결과가 많습니다. 이름을 더 정확히 입력해 주세요.' : (r.total || S.lastList.length) + '명 찾았습니다.';
    }).catch(function (err) {
      out.innerHTML = '<div class="empty">검색하지 못했습니다 — ' + esc(err.message || err) + '</div>';
      if (hint) hint.textContent = '';
    });
  }

  function openConfirm(m, quick) {
    if (!m) return;
    var meta = metaText(m);
    modal(
      '<h3>' + esc(m.name) + '님</h3>' +
      '<div class="body">' + esc(svcLabel(S.svc)) + ' 출석 체크하시겠습니까?' +
        '<div class="small muted" style="margin-top:8px">' + esc(meta) + '</div></div>' +
      '<div class="row">' +
        '<button class="btn btn-ghost" data-act="modal-close">취소</button>' +
        '<button class="btn btn-primary" data-act="do-checkin" data-id="' + esc(m.id) + '" data-name="' + esc(m.name) + '">출석 체크</button>' +
      '</div>'
    );
  }

  function doCheckin(id) {
    busy(true);
    apiPost({ action: 'checkin', id: id, svc: S.svc }).then(function (r) {
      busy(false);
      if (!r || !r.ok) {
        toast((r && r.message) || '출석을 저장하지 못했습니다.', 'err');
        return;
      }
      S.counts = r.counts || S.counts;
      S.uniq = r.uniq || S.uniq;
      S.date = r.date || S.date;
      if (r.member) {
        var m = { id: r.member.id, name: r.member.name, comm: r.member.comm, dist: r.member.dist, soon: r.member.soon, role: r.member.role };
        jsonSet(LS.member, m);
        S.member = m;
      }
      closeModal();
      showDone(r);
    }).catch(function (err) {
      busy(false);
      toast('출석을 저장하지 못했습니다 — ' + (err.message || err), 'err');
    });
  }

  function showDone(r) {
    var app = $('#app');
    app.innerHTML =
      '<div class="done-wrap">' +
        '<div class="done-check">✓</div>' +
        '<h2>' + (r.already ? '이미 출석하셨습니다' : '출석 완료!') + '</h2>' +
        '<div class="who">' + esc(r.name) + '님</div>' +
        '<div class="what">' + esc(r.svcLabel || svcLabel(r.svc)) + ' · ' + esc(fmtKo(r.date || S.date)) + '</div>' +
        '<div class="done-count">' + esc(svcLabel(r.svc)) + ' 지금 <b>' + ((r.counts || {})[String(r.svc)] || 0) + '</b>명 출석' +
          ' · 오늘 모두 <b>' + (r.uniq || 0) + '</b>명</div>' +
        '<div style="margin-top:22px;display:flex;flex-direction:column;gap:10px">' +
          '<button class="btn btn-primary btn-lg btn-block" data-act="next-person">다른 분 출석하기</button>' +
          '<a class="btn btn-ghost btn-block" href="?mode=checkin">처음으로</a>' +
        '</div>' +
        '<p class="small muted" style="margin-top:18px">다음 주에는 이 기기에서 ' + esc(S.member ? S.member.name : '') + '님 이름으로 바로 출석할 수 있습니다.</p>' +
      '</div>';
    var b = app.querySelector('[data-act="next-person"]');
    if (b) b.addEventListener('click', function () {
      S.q = '';
      renderCheckin();
      var q = $('#q'); if (q) q.focus();
    });
  }

  /* ================= 모달 ================= */
  function modal(html) {
    var root = $('#modal-root');
    root.innerHTML = '<div class="back"><div class="sheet">' + html + '</div></div>';
    root.querySelector('.back').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-act]');
      if (btn) {
        var act = btn.getAttribute('data-act');
        if (act === 'modal-close') closeModal();
        else if (act === 'do-checkin') doCheckin(btn.getAttribute('data-id'));
        else if (act === 'note-save') saveNote();
        else if (act === 'manual-svc') manualCheckin(btn.getAttribute('data-id'), btn.getAttribute('data-k'));
        else if (act === 'confirm-del-att') deleteAtt(btn.getAttribute('data-id'));
        else if (act === 'confirm-clear-day') clearDay();
        return;
      }
      if (!e.target.closest('.sheet')) closeModal();
    });
  }
  function closeModal() { $('#modal-root').innerHTML = ''; }

  /* ================= 큰 화면 QR ================= */
  function renderBigScreen(svc) {
    var url = checkinUrl(svc);
    var root = $('#screen-root');
    root.innerHTML =
      '<div class="big">' +
        '<div class="ch">' + esc(S.cfg.church) + '</div>' +
        '<h2>' + esc(S.cfg.title || '주일 출석체크') + '</h2>' +
        '<div class="when" id="big-when">' + (svc ? esc(svcLabel(svc)) : '통합 QR') + '</div>' +
        '<div class="qr" id="big-qr"></div>' +
        '<div class="how">휴대폰 카메라로 QR을 찍고<br>이름을 눌러 주세요</div>' +
        '<button class="btn btn-ghost close" data-act="close-big">닫기</button>' +
      '</div>';
    makeQr($('#big-qr'), url, 520);
    root.querySelector('[data-act="close-big"]').addEventListener('click', function () {
      root.innerHTML = '';
      if (document.body.dataset.prev) { location.href = document.body.dataset.prev; }
    });
    apiGet({ action: 'today' }).then(function (r) {
      if (!r || !r.ok) return;
      S.cfg = Object.assign({}, DEFAULT_CFG, r.cfg || {});
      var w = $('#big-when');
      if (w) w.textContent = (svc ? svcLabel(svc) + ' · ' : '통합 안내 · ') + fmtKo(r.date);
    });
  }

  function checkinUrl(svc) {
    var base = location.origin + location.pathname;
    return base + '?mode=checkin' + (svc ? '&service=' + encodeURIComponent(svc) : '');
  }

  /* vendor/qrcode.min.js 는 전역 `qrcode`(Kazuhiko Arase)를 씁니다. 캔버스에 직접 그립니다. */
  function makeQr(el, text, size) {
    if (!el) return;
    el.innerHTML = '';
    if (typeof window.qrcode !== 'function') {
      el.innerHTML = '<div class="small muted">QR을 만들지 못했습니다.</div>';
      return;
    }
    try {
      var qr = window.qrcode(0, 'M');
      qr.addData(text);
      qr.make();
      var n = qr.getModuleCount();
      var margin = 3;
      var total = n + margin * 2;
      var scale = Math.max(2, Math.floor(size / total));
      var px = total * scale;
      var cv = document.createElement('canvas');
      cv.width = px; cv.height = px;
      var ctx = cv.getContext('2d');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, px, px);
      ctx.fillStyle = '#123a2b';
      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          if (qr.isDark(r, c)) ctx.fillRect((c + margin) * scale, (r + margin) * scale, scale, scale);
        }
      }
      cv.style.width = size + 'px';
      cv.style.height = size + 'px';
      cv.style.maxWidth = '100%';
      cv.style.height = 'auto';
      el.appendChild(cv);
    } catch (err) {
      el.innerHTML = '<div class="small muted">QR을 만들지 못했습니다.</div>';
    }
  }

  /* ================= 관리자 ================= */
  function renderAdminGate() {
    var app = $('#app');
    app.innerHTML =
      '<div class="topbar"><div class="church">' + esc(S.cfg.church) + '</div>' +
        '<div class="right"><a class="mini" href="?mode=checkin" style="text-decoration:none">성도 화면</a></div></div>' +
      '<div class="card" style="max-width:440px;margin:34px auto">' +
        '<h2>관리자 화면</h2>' +
        '<p class="muted small" style="margin:8px 0 14px">목사님·교역자 전용입니다.<br>관리자 코드를 입력해 주세요.</p>' +
        '<input id="pin" class="input" type="text" inputmode="text" autocapitalize="none" autocorrect="off" autocomplete="off" spellcheck="false" placeholder="관리자 코드">' +
        '<div id="pin-msg" class="small" style="color:#b3402f;margin-top:8px;min-height:20px"></div>' +
        '<button id="pin-go" class="btn btn-primary btn-lg btn-block" style="margin-top:6px">들어가기</button>' +
      '</div>';
    var pin = $('#pin');
    var saved = storeGet(LS.admin);
    if (saved) pin.value = saved;
    $('#pin-go').addEventListener('click', tryAdmin);
    pin.addEventListener('keydown', function (e) { if (e.key === 'Enter') tryAdmin(); });
    pin.focus();
    function tryAdmin() {
      var t = pin.value.trim();
      if (!t) { $('#pin-msg').textContent = '코드를 입력해 주세요.'; return; }
      busy(true);
      apiGet({ action: 'admin', token: t, d: todayServer() }).then(function (r) {
        busy(false);
        if (!r || !r.ok) {
          $('#pin-msg').textContent = (r && r.message) || '관리자 코드가 맞지 않습니다.';
          return;
        }
        S.token = t;
        storeSet(LS.admin, t);
        S.admin = r;
        S.byId = null;
        S.date = r.date;
        renderAdmin();
      }).catch(function (err) {
        busy(false);
        $('#pin-msg').textContent = '연결하지 못했습니다 — ' + (err.message || err);
      });
    }
  }

  function todayServer() { return S.date || ymd(new Date()); }

  function renderAdmin() {
    readAdminParams();
    var app = $('#app');
    var d = S.admin;
    app.innerHTML =
      '<div class="topbar"><div class="church">' + esc((d && d.cfg ? d.cfg.church : S.cfg.church)) + ' · 관리자</div>' +
        '<div class="right"><a class="mini" href="?mode=checkin" style="text-decoration:none">성도 화면</a>' +
        '<button class="mini" data-act="admin-out">나가기</button></div></div>' +
      '<div class="admin-wrap">' +
        '<div class="admin-head">' +
          '<div><b style="font-size:20px">주일 출석 현황</b></div>' +
          '<div class="spacer"></div>' +
        '</div>' +
        '<div class="toolbar">' +
          '<input type="date" id="ad-date" class="input" value="' + esc(S.date) + '">' +
          '<button class="btn btn-soft btn-sm" data-act="date-today">오늘</button>' +
          '<button class="btn btn-soft btn-sm" data-act="date-prev">지난 주일</button>' +
          '<button class="btn btn-ghost btn-sm" data-act="admin-reload">↻ 새로고침</button>' +
          '<span class="small muted" id="ad-updated"></span>' +
        '</div>' +
        '<div class="admin-tabs" id="ad-tabs">' +
          tabBtn('dash', '📊 출석 현황') +
          tabBtn('absent', '📋 결석자') +
          tabBtn('roster', '📑 출석부·내보내기') +
          tabBtn('qr', '🔳 QR 코드') +
          tabBtn('settings', '⚙️ 설정') +
        '</div>' +
        '<div id="ad-body"></div>' +
      '</div>';
    $('#ad-tabs').addEventListener('click', function (e) {
      var b = e.target.closest('[data-tab]');
      if (!b) return;
      S.tab = b.getAttribute('data-tab');
      renderAdmin();
    });
    app.onclick = onAdminClick;
    $('#ad-date').addEventListener('change', function (e) {
      loadAdminDate(e.target.value);
    });
    if (S.timer) { clearInterval(S.timer); S.timer = null; }
    S.timer = setInterval(function () {
      if (S.tab !== 'dash' || document.hidden || $('#modal-root').innerHTML) return;
      if (document.activeElement && document.activeElement.id === 'att-q') return;
      apiGet({ action: 'admin', token: S.token, d: S.date }).then(function (r) {
        if (!r || !r.ok) return;
        S.admin = r; S.byId = null;
        if (S.tab === 'dash' && !$('#modal-root').innerHTML) renderAdminBody();
      }).catch(function () {});
    }, 60000);
    renderAdminBody();
  }

  /* 주소로 바로 열기: ?mode=admin&tab=absent&comm=생명 처럼 지정할 수 있습니다. */
  function readAdminParams() {
    var t = urlParam('tab');
    if (t && ['dash', 'absent', 'roster', 'qr', 'settings'].indexOf(t) > -1) S.tab = t;
    var c = urlParam('comm'), d = urlParam('dist'), sn = urlParam('soon');
    if (c || d || sn) {
      S.rosterFilter = { comm: c || '', dist: d || '', soon: sn || '' };
      S.absFilter = { q: '', comm: c || '', dist: d || '', soon: sn || '' };
    }
  }

  function tabBtn(k, label) {    return '<button data-tab="' + k + '" class="' + (S.tab === k ? 'on' : '') + '">' + label + '</button>';
  }

  function renderAdminBody() {
    var box = $('#ad-body');
    if (!box) return;
    $$('#ad-tabs button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === S.tab); });
    var up = $('#ad-updated');
    if (up && S.admin && S.admin.ts) {
      var t = new Date(S.admin.ts);
      up.textContent = '마지막 확인 ' + pad(t.getHours()) + ':' + pad(t.getMinutes());
    }
    if (S.tab === 'dash') { box.innerHTML = dashHtml(); bindDash(); }
    else if (S.tab === 'absent') box.innerHTML = absentHtml();
    else if (S.tab === 'roster') box.innerHTML = rosterHtml();
    else if (S.tab === 'qr') { box.innerHTML = qrHtml(); drawQrs(); }
    else box.innerHTML = settingsHtml();
    if (S.tab === 'absent') bindAbsent();
  }

  function loadAdminDate(date) {
    busy(true);
    apiGet({ action: 'admin', token: S.token, d: date }).then(function (r) {
      busy(false);
      if (!r || !r.ok) { toast((r && r.message) || '불러오지 못했습니다.', 'err'); return; }
      S.admin = r;
      S.byId = null;
      S.date = r.date;
      S.absPage = 0; S.rosterPage = 0; S.attPage = 0;
      var di = $('#ad-date'); if (di) di.value = S.date;
      renderAdminBody();
    }).catch(function (e) { busy(false); toast('불러오지 못했습니다 — ' + (e.message || e), 'err'); });
  }

  function dashHtml() {
    var d = S.admin;
    if (!d) return '<div class="empty">불러오는 중…</div>';
    var total = d.total || 0;
    var uniq = d.uniq || 0;
    var rate = total ? Math.round(uniq / total * 1000) / 10 : 0;
    var list = (d.cfg && d.cfg.services) || [];
    var kpi = '<div class="kpis">' +
      '<div class="kpi"><div class="lab">오늘 전체 출석</div><div class="val">' + uniq + '<small> / ' + total + '명</small></div></div>' +
      '<div class="kpi gold"><div class="lab">출석률</div><div class="val">' + rate + '<small>%</small></div></div>';
    for (var i = 0; i < list.length; i++) {
      var k = String(list[i].k);
      kpi += '<div class="kpi blue"><div class="lab">' + esc(list[i].label) + '</div><div class="val">' + ((d.counts || {})[k] || 0) + '<small>명</small></div></div>';
    }
    kpi += '</div>';

    function tbl(title, rows, accent) {
      var body = rows.map(function (g) {
        var r = g.total ? Math.round(g.att / g.total * 100) : 0;
        return '<tr><td>' + esc(g.k) + '</td><td class="num">' + g.total + '</td><td class="num">' + g.att +
          '</td><td class="num" style="color:#b3402f">' + (g.total - g.att) + '</td>' +
          '<td><div style="display:flex;gap:8px;align-items:center"><div class="bar" style="flex:1"><i style="width:' + r + '%' + (accent ? ';background:' + accent : '') + '"></i></div><span class="rate" style="width:44px;text-align:right">' + r + '%</span></div></td></tr>';
      }).join('');
      return '<div class="panel"><h3>' + title + '</h3><div class="table-scroll"><table class="tbl">' +
        '<thead><tr><th>구분</th><th class="num">인원</th><th class="num">출석</th><th class="num">결석</th><th>출석률</th></tr></thead>' +
        '<tbody>' + body + '</tbody></table></div></div>';
    }
    var st = d.stats || {comm: [], dist: [], soon: []};
    return '<div class="notice">' + esc(fmtKo(d.date)) + ' 기준입니다. 성도가 QR로 출석하면 이 화면에 바로 반영됩니다.' +
      ' <button class="btn btn-soft btn-sm" data-act="admin-reload">↻ 새로고침</button></div>' +
      kpi +
      '<div id="att-panel">' + attPanelHtml() + '</div>' +
      tbl('공동체별', st.comm || [], '#1f5f9c') +
      tbl('교구별', st.dist || []) +
      tbl('순별', st.soon || []);
  }

  /* ---------- 출석자 명단 · 출석 삭제 ---------- */
  function attRecordCount() {
    var d = S.admin, n = 0;
    if (!d || !d.att) return 0;
    for (var svc in d.att) {
      var ids = d.att[svc] || {};
      for (var id in ids) if (ids[id]) n++;
    }
    return n;
  }
  function attMembers() {
    var d = S.admin, ids = {}, list = [];
    if (!d || !d.att) return list;
    for (var svc in d.att) {
      var map = d.att[svc] || {};
      for (var id in map) if (map[id]) ids[id] = 1;
    }
    for (var k in ids) {
      var m = memberById(k);
      if (m) list.push(m);
    }
    return sortMembers(list);
  }
  function attPanelHtml() {
    var d = S.admin;
    if (!d) return '';
    var all = attMembers();
    var q = String(S.attQ || '');
    var list = q ? all.filter(function (m) { return String(m[1]).indexOf(q) > -1; }) : all;
    var recs = attRecordCount();
    var pageSize = 50;
    var page = S.attPage || 0;
    var pages = Math.max(1, Math.ceil(list.length / pageSize));
    if (page > pages - 1) page = pages - 1;
    var shown = list.slice(page * pageSize, page * pageSize + pageSize);
    var rows = shown.map(function (m) {
      var at = attOf(m[0]);
      var chips = at.map(function (k) {
        return '<span class="chip on" style="cursor:default">' + esc(svcLabel(k).replace(' 예배', '')) + '</span>';
      }).join(' ');
      var sub = [m[3], m[4], m[5]].filter(function (v) { return v && v !== '미지정'; }).join(' · ');
      return '<div class="member-row" data-mid="' + esc(m[0]) + '">' +
        '<div class="who"><b>' + esc(m[1]) + '</b><div class="sub">' + esc(sub || '소속 미지정') + '</div></div>' +
        '<div class="acts">' + chips +
          '<button class="btn btn-danger btn-sm" data-act="del-att" data-id="' + esc(m[0]) + '">🗑 출석 삭제</button>' +
        '</div></div>';
    }).join('');
    return '<div class="panel">' +
      '<h3>출석자 명단 <span class="small muted">' + all.length + '명 · 기록 ' + recs + '건</span>' +
        '<span class="spacer"></span>' +
        '<button class="btn btn-danger btn-sm" data-act="clear-day"' + (recs ? '' : ' disabled') + '>이 주일 출석 명단 전체 삭제</button>' +
      '</h3>' +
      '<div class="toolbar">' +
        '<input class="input" id="att-q" type="search" autocapitalize="none" autocorrect="off" autocomplete="off" placeholder="출석자 이름 검색" value="' + esc(q) + '" style="max-width:200px">' +
        (q ? '<button class="btn btn-ghost btn-sm" data-act="att-reset">초기화</button>' : '') +
        '<span class="small muted">출석한 분만 보입니다. 삭제하면 결석자 명단으로 돌아갑니다.</span>' +
      '</div>' +
      (rows || '<div class="empty">' + (all.length ? '‘' + esc(q) + '’ 이름의 출석자가 없습니다.' : '아직 출석한 분이 없습니다.') + '</div>') +
      (list.length > pageSize ? '<div class="pager">' +
        '<button class="btn btn-soft btn-sm" data-act="att-prev"' + (page ? '' : ' disabled') + '>이전</button>' +
        '<span class="small muted">' + (page + 1) + ' / ' + pages + '</span>' +
        '<button class="btn btn-soft btn-sm" data-act="att-next"' + ((page + 1) * pageSize < list.length ? '' : ' disabled') + '>다음</button>' +
      '</div>' : '') +
      '</div>';
  }
  function refreshAttPanel() {
    var p = $('#att-panel');
    if (!p) return;
    p.innerHTML = attPanelHtml();
    var q = $('#att-q');
    if (q) {
      q.focus();
      try { q.setSelectionRange(q.value.length, q.value.length); } catch (e) {}
    }
  }
  function bindDash() {
    var box = $('#ad-body');
    if (!box || box._attBound) return;
    box._attBound = true;
    box.addEventListener('input', function (e) {
      if (!e.target || e.target.id !== 'att-q') return;
      S.attQ = e.target.value.trim();
      S.attPage = 0;
      refreshAttPanel();
    });
  }

  function openDeleteAtt(id) {
    var m = memberById(id);
    if (!m) return;
    var at = attOf(id);
    if (!at.length) { toast('이미 출석 기록이 없습니다.'); return; }
    var svcNames = at.map(function (k) { return svcLabel(k); }).join(', ');
    modal('<h3>' + esc(m[1]) + '님 출석 삭제</h3>' +
      '<div class="body">' + esc(fmtKo(S.date)) + ' ' + esc(svcNames) + ' 출석 기록을 삭제하시겠습니까?' +
        '<div class="small muted" style="margin-top:8px">삭제하면 결석자 명단에 다시 표시됩니다.</div></div>' +
      '<div class="row">' +
        '<button class="btn btn-ghost" data-act="modal-close">취소</button>' +
        '<button class="btn btn-danger" data-act="confirm-del-att" data-id="' + esc(id) + '">출석 삭제</button>' +
      '</div>');
  }
  function deleteAtt(id) {
    var m = memberById(id);
    var at = attOf(id);
    closeModal();
    if (!at.length) { toast('이미 출석 기록이 없습니다.'); return; }
    busy(true);
    var i = 0;
    function step() {
      if (i >= at.length) return Promise.resolve(true);
      var svc = at[i++];
      return apiPost({ action: 'toggle', token: S.token, d: S.date, id: id, svc: svc, on: '0' }).then(function (r) {
        if (!r || !r.ok) throw new Error((r && r.message) || '삭제하지 못했습니다.');
        return step();
      });
    }
    step().then(function () { return refreshAdminData(); }).then(function () {
      busy(false);
      toast((m ? m[1] + '님 ' : '') + '출석을 삭제했습니다.');
    }).catch(function (e) {
      busy(false);
      toast('삭제하지 못했습니다 — ' + (e.message || e), 'err');
    });
  }
  function openClearDay() {
    var list = attMembers();
    var recs = attRecordCount();
    if (!recs) { toast('삭제할 출석 기록이 없습니다.'); return; }
    modal('<h3>출석 명단 전체 삭제</h3>' +
      '<div class="body"><b>' + esc(fmtKo(S.date)) + '</b> 출석 명단 <b>' + list.length + '명</b>(기록 ' + recs + '건)을 모두 삭제하시겠습니까?' +
        '<div class="small muted" style="margin-top:8px">이 날짜의 연락·심방 메모도 함께 삭제되며, 되돌릴 수 없습니다.</div></div>' +
      '<div class="row">' +
        '<button class="btn btn-ghost" data-act="modal-close">취소</button>' +
        '<button class="btn btn-danger" data-act="confirm-clear-day">전체 삭제</button>' +
      '</div>');
  }
  function clearDay() {
    closeModal();
    busy(true);
    apiPost({ action: 'clearDay', token: S.token, d: S.date }).then(function (r) {
      if (!r || !r.ok) throw new Error((r && r.message) || '삭제하지 못했습니다.');
      return refreshAdminData().then(function () { return r; });
    }).then(function (r) {
      busy(false);
      S.attPage = 0;
      if (S.tab === 'dash') renderAdminBody();
      toast(fmtKoShort(S.date) + ' 출석 기록 ' + (r.deleted || 0) + '건을 모두 삭제했습니다.');
    }).catch(function (e) {
      busy(false);
      toast('삭제하지 못했습니다 — ' + (e.message || e), 'err');
    });
  }
  /* 서버에서 관리자 자료를 다시 받아 화면을 갱신합니다. */
  function refreshAdminData() {
    return apiGet({ action: 'admin', token: S.token, d: S.date }).then(function (r) {
      if (!r || !r.ok) throw new Error((r && r.message) || '새로 불러오지 못했습니다.');
      S.admin = r;
      S.byId = null;
      S.date = r.date;
      var di = $('#ad-date'); if (di) di.value = S.date;
      renderAdminBody();
      return r;
    });
  }

  /* ---------- 결석자 ---------- */
  function memberById(id) {
    var d = S.admin;
    if (!d || !d.members) return null;
    if (!S.byId) {
      S.byId = {};
      for (var i = 0; i < d.members.length; i++) S.byId[d.members[i][0]] = d.members[i];
    }
    return S.byId[id] || null;
  }
  function attOf(id) {
    var d = S.admin, out = [];
    if (!d || !d.att) return out;
    for (var k in d.att) if (d.att[k][id]) out.push(k);
    return out.sort();
  }

  function absentHtml() {
    var d = S.admin;
    if (!d) return '<div class="empty">불러오는 중…</div>';
    if (!S.absFilter) S.absFilter = { q: '', comm: '', dist: '', soon: '' };
    var f = S.absFilter;
    var list = sortMembers((d.absent || []).map(memberById).filter(Boolean));
    var comms = uniqVals(list, 3), dists = uniqVals(list, 4), soons = uniqVals(list, 5);
    var out = list.filter(function (m) {
      if (f.comm && m[3] !== f.comm) return false;
      if (f.dist && m[4] !== f.dist) return false;
      if (f.soon && m[5] !== f.soon) return false;
      if (f.q && String(m[1]).indexOf(f.q) === -1) return false;
      return true;
    });
    var pageSize = 60;
    var page = S.absPage || 0;
    var shown = out.slice(page * pageSize, page * pageSize + pageSize);
    var rows = shown.map(function (m) {
      var n = (d.notes || {})[m[0]] || { c: 'N', v: 'N', m: '' };
      var tel = digits(m[6] || m[7] || '');
      var sub = [m[3], m[4], m[5], m[2]].filter(function (v) { return v && v !== '미지정'; }).join(' · ');
      return '<div class="member-row" data-mid="' + esc(m[0]) + '">' +
        '<div class="who"><b>' + esc(m[1]) + '</b><div class="sub">' + esc(sub || '소속 미지정') + '</div></div>' +
        '<div class="acts">' +
          (tel ? '<a class="chip tel" href="tel:' + esc(tel) + '">📞 전화</a>' : '<span class="chip" style="opacity:.45">전화 없음</span>') +
          (tel ? '<a class="chip sms" href="sms:' + esc(tel) + '">💬 문자</a>' : '') +
          '<button class="chip ' + (n.c === 'Y' ? 'on' : '') + '" data-act="note-c" data-id="' + esc(m[0]) + '">연락 ' + (n.c === 'Y' ? '✓' : '') + '</button>' +
          '<button class="chip ' + (n.v === 'Y' ? 'on' : '') + '" data-act="note-v" data-id="' + esc(m[0]) + '">심방 ' + (n.v === 'Y' ? '✓' : '') + '</button>' +
          '<button class="chip note" data-act="note-m" data-id="' + esc(m[0]) + '">메모' + (n.m ? ' ✎' : '') + '</button>' +
          '<button class="chip" data-act="manual-in" data-id="' + esc(m[0]) + '">출석 처리</button>' +
        '</div>' +
        (n.m ? '<div class="small muted" style="flex-basis:100%;padding-left:4px">' + esc(n.m) + '</div>' : '') +
      '</div>';
    }).join('');
    return '<div class="panel">' +
      '<h3>결석자 <span style="color:#b3402f">' + out.length + '명</span>' + (f.q || f.comm || f.dist || f.soon ? ' <span class="small muted">(전체 ' + (d.absent || []).length + '명 중)</span>' : '') +
        '<span class="spacer"></span>' +
        '<button class="btn btn-soft btn-sm" data-act="exp-absent">PDF</button>' +
        '<button class="btn btn-soft btn-sm" data-act="exp-absent-big">PDF 18pt</button>' +
        '<button class="btn btn-soft btn-sm" data-act="exp-absent-word">Word</button>' +
        '<button class="btn btn-soft btn-sm" data-act="exp-absent-csv">CSV</button>' +
      '</h3>' +
      '<div class="toolbar">' +
        '<input class="input" id="abs-q" placeholder="이름 검색" value="' + esc(f.q) + '" style="max-width:180px">' +
        selHtml('abs-comm', '공동체', comms, f.comm) +
        selHtml('abs-dist', '교구', dists, f.dist) +
        selHtml('abs-soon', '순', soons, f.soon) +
        '<button class="btn btn-ghost btn-sm" data-act="abs-reset">초기화</button>' +
      '</div>' +
      (rows || '<div class="empty">조건에 맞는 결석자가 없습니다.</div>') +
      (out.length > pageSize ? '<div class="pager">' +
        '<button class="btn btn-soft btn-sm" data-act="abs-prev"' + (page ? '' : ' disabled') + '>이전</button>' +
        '<span class="small muted">' + (page + 1) + ' / ' + Math.ceil(out.length / pageSize) + '</span>' +
        '<button class="btn btn-soft btn-sm" data-act="abs-next"' + ((page + 1) * pageSize < out.length ? '' : ' disabled') + '>다음</button>' +
      '</div>' : '') +
      '</div>';
  }

  var COMM_ORDER = { '생명': 1, '믿음': 2, '소망': 3, '사랑': 4, '미분류': 5, '미배정': 6, '미지정': 9 };
  function sortMembers(list) {
    return list.slice().sort(function (a, b) {
      var ca = COMM_ORDER[a[3]] || 7, cb = COMM_ORDER[b[3]] || 7;
      if (ca !== cb) return ca - cb;
      if (a[4] !== b[4]) return String(a[4]).localeCompare(String(b[4]), 'ko');
      if (a[5] !== b[5]) return String(a[5]).localeCompare(String(b[5]), 'ko');
      return String(a[1]).localeCompare(String(b[1]), 'ko');
    });
  }
  function uniqVals(list, idx) {    var seen = {}, out = [];
    for (var i = 0; i < list.length; i++) {
      var v = list[i][idx] || '';
      if (!v || seen[v]) continue;
      seen[v] = 1; out.push(v);
    }
    out.sort(function (a, b) { return a.localeCompare(b, 'ko'); });
    return out;
  }
  function selHtml(id, label, vals, cur) {
    return '<select class="input" id="' + id + '" style="max-width:150px">' +
      '<option value="">' + label + ' 전체</option>' +
      vals.map(function (v) { return '<option value="' + esc(v) + '"' + (v === cur ? ' selected' : '') + '>' + esc(v) + '</option>'; }).join('') +
      '</select>';
  }

  function bindAbsent() {
    var q = $('#abs-q');
    if (q) {
      var t = null;
      q.addEventListener('input', function () {
        clearTimeout(t);
        t = setTimeout(function () { S.absFilter.q = q.value.trim(); S.absPage = 0; refreshAbsent(); }, 250);
      });
    }
    ['abs-comm', 'abs-dist', 'abs-soon'].forEach(function (id) {
      var el = $('#' + id);
      if (!el) return;
      el.addEventListener('change', function () {
        S.absFilter[id === 'abs-comm' ? 'comm' : (id === 'abs-dist' ? 'dist' : 'soon')] = el.value;
        S.absPage = 0;
        refreshAbsent();
      });
    });
  }
  function refreshAbsent() {
    var box = $('#ad-body');
    if (!box) return;
    box.innerHTML = absentHtml();
    bindAbsent();
    var q = $('#abs-q');
    if (q && document.activeElement !== q) q.value = S.absFilter.q;
  }

  /* ---------- 출석부 ---------- */
  function rosterHtml() {
    var d = S.admin;
    if (!d) return '<div class="empty">불러오는 중…</div>';
    if (!S.rosterFilter) S.rosterFilter = { comm: '', dist: '', soon: '' };
    var f = S.rosterFilter;
    var all = d.members || [];
    var list = memberFilter();
    var comms = uniqVals(all, 3), dists = uniqVals(all, 4), soons = uniqVals(all, 5);
    var pageSize = 120;
    var page = S.rosterPage || 0;
    var shown = list.slice(page * pageSize, page * pageSize + pageSize);
    var rows = shown.map(function (m) {
      var at = attOf(m[0]);
      var chips = ['1', '2', '3'].map(function (k) {
        var on = at.indexOf(k) > -1;
        return '<button class="chip ' + (on ? 'on' : '') + '" data-act="toggle" data-id="' + esc(m[0]) + '" data-svc="' + k + '">' + k + '부</button>';
      }).join(' ') + (at.length ? ' <button class="chip del" data-act="del-att" data-id="' + esc(m[0]) + '">🗑 삭제</button>' : '');
      return '<tr><td>' + esc(m[1]) + '</td><td>' + esc(m[3]) + '</td><td>' + esc(m[4]) + '</td><td>' + esc(m[5]) + '</td><td style="white-space:nowrap">' + chips + '</td></tr>';
    }).join('');
    var att = list.filter(function (m) { return attOf(m[0]).length; }).length;
    return '<div class="panel">' +
      '<h3>출석부 <span class="small muted">' + list.length + '명 중 ' + att + '명 출석</span></h3>' +
      '<div class="toolbar">' +
        selHtml('ros-comm', '공동체', comms, f.comm) +
        selHtml('ros-dist', '교구', dists, f.dist) +
        selHtml('ros-soon', '순', soons, f.soon) +
        '<button class="btn btn-ghost btn-sm" data-act="ros-reset">초기화</button>' +
        '<span class="spacer"></span>' +
        '<button class="btn btn-primary btn-sm" data-act="exp-roster">PDF</button>' +
        '<button class="btn btn-soft btn-sm" data-act="exp-roster-big">PDF 18pt</button>' +
        '<button class="btn btn-soft btn-sm" data-act="exp-roster-word">Word</button>' +
        '<button class="btn btn-soft btn-sm" data-act="exp-roster-csv">CSV</button>' +
      '</div>' +
      '<div class="table-scroll"><table class="tbl"><thead><tr><th>이름</th><th>공동체</th><th>교구</th><th>순</th><th>예배별 출석(눌러서 변경)</th></tr></thead><tbody>' +
      (rows || '<tr><td colspan="5" class="empty">해당하는 교인이 없습니다.</td></tr>') +
      '</tbody></table></div>' +
      (list.length > pageSize ? '<div class="pager">' +
        '<button class="btn btn-soft btn-sm" data-act="ros-prev"' + (page ? '' : ' disabled') + '>이전</button>' +
        '<span class="small muted">' + (page + 1) + ' / ' + Math.ceil(list.length / pageSize) + '</span>' +
        '<button class="btn btn-soft btn-sm" data-act="ros-next"' + ((page + 1) * pageSize < list.length ? '' : ' disabled') + '>다음</button>' +
      '</div>' : '') +
      '</div>';
  }

  /* ---------- QR ---------- */
  function qrHtml() {
    var items = [
      { k: '', cap: '통합 QR (입구 공용)' },
      { k: '1', cap: '1부 예배' },
      { k: '2', cap: '2부 예배' },
      { k: '3', cap: '3부 예배' }
    ];
    return '<div class="panel">' +
      '<h3>QR 코드 <span class="small muted">입구에 붙이거나 태블릿에 띄워 두세요</span></h3>' +
      '<div class="qr-grid">' + items.map(function (it) {
        return '<div class="qr-card">' +
          '<div class="cap">' + esc(it.cap) + '</div>' +
          '<div class="img" id="qr-' + (it.k || 'all') + '"></div>' +
          '<div class="url">' + esc(checkinUrl(it.k)) + '</div>' +
          '<div style="display:flex;gap:6px;margin-top:8px;justify-content:center;flex-wrap:wrap">' +
            '<a class="btn btn-soft btn-sm" target="_blank" rel="noopener" href="?mode=screen' + (it.k ? '&service=' + it.k : '') + '">큰 화면</a>' +
            '<button class="btn btn-soft btn-sm" data-act="print-qr" data-k="' + esc(it.k) + '">인쇄</button>' +
          '</div>' +
        '</div>';
      }).join('') + '</div>' +
      '<p class="small muted" style="margin-top:12px">QR은 날짜와 상관없이 그대로 쓰실 수 있습니다. 찍는 순간 서버 기준 오늘로 기록됩니다.</p>' +
      '</div>';
  }
  function drawQrs() {
    var items = ['all', '1', '2', '3'];
    items.forEach(function (k) {
      var el = $('#qr-' + k);
      makeQr(el, checkinUrl(k === 'all' ? '' : k), 220);
    });
  }

  /* ---------- 설정 ---------- */
  function settingsHtml() {
    var d = S.admin;
    var cfg = (d && d.cfg) || S.cfg;
    var svcs = cfg.services || DEFAULT_CFG.services;
    var rows = svcs.map(function (s, i) {
      return '<div style="display:flex;gap:8px;margin-bottom:8px;flex-wrap:wrap">' +
        '<input class="input" id="sv-label-' + i + '" value="' + esc(s.label) + '" style="max-width:200px" placeholder="이름">' +
        '<input class="input" id="sv-time-' + i + '" value="' + esc(s.time) + '" style="max-width:120px" placeholder="07:30">' +
      '</div>';
    }).join('');
    return '<div class="panel"><h3>설정</h3>' +
      '<div style="max-width:520px">' +
        '<label class="small muted">교회 이름</label>' +
        '<input class="input" id="cf-church" value="' + esc(cfg.church || '') + '" style="margin-bottom:12px">' +
        '<label class="small muted">인사 문구</label>' +
        '<input class="input" id="cf-greet" value="' + esc(cfg.greeting || '') + '" style="margin-bottom:12px">' +
        '<label class="small muted">예배 이름 · 시간</label>' + rows +
        '<label class="small muted">관리자 코드 (바꿀 때만 입력)</label>' +
        '<input class="input" id="cf-pin" type="text" inputmode="text" autocapitalize="none" autocorrect="off" autocomplete="off" spellcheck="false" placeholder="새 코드" style="margin-bottom:12px">' +
        '<button class="btn btn-primary" data-act="save-cfg">설정 저장</button>' +
      '</div></div>';
  }

  /* ---------- 관리자 클릭 처리 ---------- */
  function openManual(id) {
    var m = memberById(id);
    if (!m) return;
    modal('<h3>' + esc(m[1]) + '님 수동 출석</h3>' +
      '<div class="body">어느 예배에 출석하셨습니까?</div>' +
      '<div class="row">' +
        '<button class="btn btn-soft" data-act="manual-svc" data-k="1" data-id="' + esc(id) + '">1부</button>' +
        '<button class="btn btn-soft" data-act="manual-svc" data-k="2" data-id="' + esc(id) + '">2부</button>' +
        '<button class="btn btn-soft" data-act="manual-svc" data-k="3" data-id="' + esc(id) + '">3부</button>' +
      '</div>' +
      '<div style="margin-top:10px;text-align:right"><button class="btn btn-ghost btn-sm" data-act="modal-close">취소</button></div>');
  }
  function manualCheckin(id, k) {
    closeModal();
    toggleAtt(id, k, true);
  }

  function onAdminClick(e) {
    var b = e.target.closest('[data-act]');
    if (!b) return;
    var act = b.getAttribute('data-act');
    if (act === 'admin-out') { storeDel(LS.admin); skeletonToGate(); return; }
    if (act === 'admin-reload') { loadAdminDate(S.date); return; }
    if (act === 'date-today') { loadAdminDate(todayServer()); return; }
    if (act === 'date-prev') { loadAdminDate(prevSunday(S.date)); return; }
    if (act === 'del-att') { openDeleteAtt(b.getAttribute('data-id')); return; }
    if (act === 'clear-day') { openClearDay(); return; }
    if (act === 'att-reset') { S.attQ = ''; S.attPage = 0; refreshAttPanel(); return; }
    if (act === 'att-prev') { S.attPage = Math.max(0, (S.attPage || 0) - 1); refreshAttPanel(); return; }
    if (act === 'att-next') { S.attPage = (S.attPage || 0) + 1; refreshAttPanel(); return; }
    if (act === 'abs-reset') { S.absFilter = { q: '', comm: '', dist: '', soon: '' }; S.absPage = 0; refreshAbsent(); return; }
    if (act === 'abs-prev') { S.absPage = Math.max(0, (S.absPage || 0) - 1); refreshAbsent(); return; }
    if (act === 'abs-next') { S.absPage = (S.absPage || 0) + 1; refreshAbsent(); return; }
    if (act === 'ros-reset') { S.rosterFilter = { comm: '', dist: '', soon: '' }; S.rosterPage = 0; renderAdminBody(); return; }
    if (act === 'ros-prev') { S.rosterPage = Math.max(0, (S.rosterPage || 0) - 1); renderAdminBody(); return; }
    if (act === 'ros-next') { S.rosterPage = (S.rosterPage || 0) + 1; renderAdminBody(); return; }
    if (act === 'note-c' || act === 'note-v') { toggleNote(b.getAttribute('data-id'), act === 'note-c' ? 'c' : 'v'); return; }
    if (act === 'note-m') { openNote(b.getAttribute('data-id')); return; }
    if (act === 'manual-in') { openManual(b.getAttribute('data-id')); return; }
    if (act === 'toggle') { toggleAtt(b.getAttribute('data-id'), b.getAttribute('data-svc'), !b.classList.contains('on')); return; }
    if (act === 'print-qr') { printQr(b.getAttribute('data-k')); return; }
    if (act === 'save-cfg') { saveCfg(); return; }
    if (act === 'exp-roster') { exportRoster(false); return; }
    if (act === 'exp-roster-big') { exportRoster(true); return; }
    if (act === 'exp-roster-word') { exportRosterWord(); return; }
    if (act === 'exp-roster-csv') { exportRosterCsv(); return; }
    if (act === 'exp-absent') { exportAbsent(false); return; }
    if (act === 'exp-absent-big') { exportAbsent(true); return; }
    if (act === 'exp-absent-word') { exportAbsentWord(); return; }
    if (act === 'exp-absent-csv') { exportAbsentCsv(); return; }
  }

  function skeletonToGate() { S.token = ''; S.admin = null; renderAdminGate(); }

  /* '지난 주일' — 오늘이 일요일이면 7일 전, 아니면 가장 최근 일요일로 갑니다. */
  function prevSunday(dateStr) {
    var d = parseYmd(dateStr || ymd(new Date()));
    var wd = d.getDay();
    d.setDate(d.getDate() - (wd === 0 ? 7 : wd));
    return ymd(d);
  }

  function toggleAtt(id, svc, on) {
    busy(true);
    apiPost({ action: 'toggle', token: S.token, d: S.date, id: id, svc: svc, on: on ? '1' : '0' }).then(function (r) {
      busy(false);
      if (!r || !r.ok) { toast((r && r.message) || '변경하지 못했습니다.', 'err'); return; }
      if (!S.admin.att) S.admin.att = {};
      if (on) {
        if (!S.admin.att[svc]) S.admin.att[svc] = {};
        S.admin.att[svc][id] = 1;
        var ai = (S.admin.absent || []).indexOf(id);
        if (ai > -1) S.admin.absent.splice(ai, 1);
      } else {
        if (S.admin.att[svc]) delete S.admin.att[svc][id];
        var any = false;
        for (var k in S.admin.att) if (S.admin.att[k][id]) any = true;
        if (!any && (S.admin.absent || []).indexOf(id) === -1) S.admin.absent.push(id);
      }
      S.admin.counts = r.counts || S.admin.counts;
      S.admin.uniq = r.uniq || S.admin.uniq;
      renderAdminBody();
      toast(on ? '출석으로 표시했습니다.' : '출석을 해제했습니다.');
    }).catch(function (err) { busy(false); toast('변경하지 못했습니다 — ' + (err.message || err), 'err'); });
  }

  function toggleNote(id, field) {
    var cur = (S.admin.notes || {})[id] || { c: 'N', v: 'N', m: '' };
    var body = { action: 'note', token: S.token, d: S.date, id: id };
    body[field] = cur[field] === 'Y' ? 'N' : 'Y';
    busy(true);
    apiPost(body).then(function (r) {
      busy(false);
      if (!r || !r.ok) { toast('저장하지 못했습니다.', 'err'); return; }
      if (!S.admin.notes) S.admin.notes = {};
      S.admin.notes[id] = r.note;
      refreshAbsent();
    }).catch(function (e) { busy(false); toast('저장하지 못했습니다 — ' + (e.message || e), 'err'); });
  }

  var NOTE_TARGET = null;
  function openNote(id) {
    var m = memberById(id);
    if (!m) return;
    NOTE_TARGET = id;
    var cur = (S.admin.notes || {})[id] || { c: 'N', v: 'N', m: '' };
    modal('<h3>' + esc(m[1]) + '님 메모</h3>' +
      '<div class="body"><textarea class="input" id="note-text" rows="4" placeholder="심방·연락 내용을 적어 두세요">' + esc(cur.m || '') + '</textarea></div>' +
      '<div class="row"><button class="btn btn-ghost" data-act="modal-close">취소</button>' +
      '<button class="btn btn-primary" data-act="note-save">저장</button></div>');
  }
  function saveNote() {
    var el = $('#note-text');
    if (!el || !NOTE_TARGET) return;
    busy(true);
    apiPost({ action: 'note', token: S.token, d: S.date, id: NOTE_TARGET, m: el.value }).then(function (r) {
      busy(false);
      if (!r || !r.ok) { toast('저장하지 못했습니다.', 'err'); return; }
      if (!S.admin.notes) S.admin.notes = {};
      S.admin.notes[NOTE_TARGET] = r.note;
      closeModal();
      refreshAbsent();
      toast('메모를 저장했습니다.');
    }).catch(function (e) { busy(false); toast('저장하지 못했습니다 — ' + (e.message || e), 'err'); });
  }

  function saveCfg() {
    var svcs = (S.admin && S.admin.cfg ? S.admin.cfg.services : S.cfg.services) || [];
    var out = [];
    for (var i = 0; i < svcs.length; i++) {
      out.push({
        k: svcs[i].k,
        label: ($('#sv-label-' + i) || {}).value || svcs[i].label,
        time: ($('#sv-time-' + i) || {}).value || svcs[i].time
      });
    }
    var cfg = {
      church: ($('#cf-church') || {}).value || '',
      greeting: ($('#cf-greet') || {}).value || '',
      services: out
    };
    var pin = ($('#cf-pin') || {}).value || '';
    if (pin) cfg.adminCode = pin;
    busy(true);
    apiPost({ action: 'saveCfg', token: S.token, cfg: cfg }).then(function (r) {
      busy(false);
      if (!r || !r.ok) { toast('저장하지 못했습니다.', 'err'); return; }
      S.admin.cfg = r.cfg;
      S.cfg = r.cfg;
      jsonSet(LS.cfg, r.cfg);
      if (pin) { S.token = pin; storeSet(LS.admin, pin); }
      toast('설정을 저장했습니다.');
      renderAdminBody();
    }).catch(function (e) { busy(false); toast('저장하지 못했습니다 — ' + (e.message || e), 'err'); });
  }

  /* ================= 인쇄·내보내기 ================= */
  function openPrint(pagesHtml, opts) {
    opts = opts || {};
    var root = $('#print-root');
    var body = (Array.isArray(pagesHtml) ? pagesHtml : [pagesHtml]).map(function (h) { return h; }).join('');
    root.innerHTML =
      '<div class="print-preview">' +
        '<div class="pv-bar">' +
          '<button class="btn btn-primary btn-sm" data-act="pv-pdf">PDF 저장</button>' +
          '<button class="btn btn-ghost btn-sm" data-act="pv-word">Word 저장</button>' +
          '<button class="btn btn-ghost btn-sm" data-act="pv-print">인쇄</button>' +
          '<div class="spacer"></div>' +
          '<button class="btn btn-ghost btn-sm" data-act="pv-close">닫기</button>' +
        '</div>' +
        '<div class="pv-stage">' + body + '</div>' +
      '</div>';
    root.setAttribute('aria-hidden', 'false');
    root.style.cssText = 'display:block;position:fixed;inset:0;z-index:110;overflow:auto;background:#e9e6dd';
    PRINT = { title: opts.title || '주일출석', docx: opts.docx || null };
    root.querySelector('.pv-bar').addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]'); if (!b) return;
      var a = b.getAttribute('data-act');
      if (a === 'pv-close') closePrint();
      if (a === 'pv-print') { try { window.print(); } catch (er) {} }
      if (a === 'pv-pdf') pdfFromPreview();
      if (a === 'pv-word') { if (PRINT.docx) { docxSave(PRINT.docx(), PRINT.title); } else toast('Word 자료가 없습니다.', 'err'); }
    });
  }
  var PRINT = { title: '', docx: null };
  function closePrint() {
    var root = $('#print-root');
    root.innerHTML = ''; root.style.cssText = ''; root.setAttribute('aria-hidden', 'true');
    PRINT = { title: '', docx: null };
  }

  function memberFilter() {
    var f = S.rosterFilter || { comm: '', dist: '', soon: '' };
    return sortMembers((S.admin.members || []).filter(function (m) {
      if (f.comm && m[3] !== f.comm) return false;
      if (f.dist && m[4] !== f.dist) return false;
      if (f.soon && m[5] !== f.soon) return false;
      return true;
    }));
  }
  function absentFiltered() {
    var f = S.absFilter || { q: '', comm: '', dist: '', soon: '' };
    var list = sortMembers((S.admin.absent || []).map(memberById).filter(Boolean));
    return list.filter(function (m) {
      if (f.comm && m[3] !== f.comm) return false;
      if (f.dist && m[4] !== f.dist) return false;
      if (f.soon && m[5] !== f.soon) return false;
      if (f.q && String(m[1]).indexOf(f.q) === -1) return false;
      return true;
    });
  }

  /* 한 장(Letter 1쪽)에 들어가는 줄 수 — 글씨 크기에 따라 다릅니다. */
  function rowsPerPage(big) { return big ? 19 : 33; }

  function sheetHead(title, sub, meta, big) {
    return '<h1>' + esc(title) + '</h1>' +
      '<div class="ps-sub">' + esc(sub) + '</div>' +
      '<div class="ps-meta">' + esc(meta) + '</div>';
  }

  function rosterPages(big) {
    var d = S.admin;
    var list = memberFilter();
    var per = rowsPerPage(big);
    var total = Math.max(1, Math.ceil(list.length / per));
    var f = S.rosterFilter || {};
    var cond = [f.comm, f.dist, f.soon].filter(Boolean).join(' · ') || '전체';
    var att = list.filter(function (m) { return attOf(m[0]).length; }).length;
    var pages = [];
    for (var p = 0; p < total; p++) {
      var slice = list.slice(p * per, (p + 1) * per);
      var rows = slice.map(function (m, i) {
        var at = attOf(m[0]);
        return '<tr><td class="num">' + (p * per + i + 1) + '</td><td>' + esc(m[1]) + '</td><td>' + esc(m[3]) + '</td><td>' + esc(m[4]) + '</td><td>' + esc(m[5]) + '</td>' +
          ['1', '2', '3'].map(function (k) { return '<td class="num">' + (at.indexOf(k) > -1 ? '●' : '') + '</td>'; }).join('') +
          '<td>' + (at.length ? '출석' : '결석') + '</td></tr>';
      }).join('');
      pages.push('<div class="print-sheet' + (big ? ' big' : '') + '">' +
        sheetHead((d.cfg.church || S.cfg.church) + ' 주일 출석부', fmtKo(d.date) + ' · ' + cond,
          '전체 ' + list.length + '명 · 출석 ' + att + '명 · 결석 ' + (list.length - att) + '명  (' + (p + 1) + '/' + total + '쪽)', big) +
        '<table><thead><tr><th style="width:34px">#</th><th>이름</th><th>공동체</th><th>교구</th><th>순</th>' +
        '<th class="num" style="width:40px">1부</th><th class="num" style="width:40px">2부</th><th class="num" style="width:40px">3부</th>' +
        '<th style="width:56px">출석</th></tr></thead><tbody>' + rows + '</tbody></table>' +
        '</div>');
    }
    return pages;
  }

  function absentPages(big) {
    var d = S.admin;
    var list = absentFiltered();
    var per = rowsPerPage(big);
    var total = Math.max(1, Math.ceil(list.length / per));
    var f = S.absFilter || {};
    var cond = [f.comm, f.dist, f.soon, f.q ? '검색:' + f.q : ''].filter(Boolean).join(' · ') || '전체';
    var pages = [];
    for (var p = 0; p < total; p++) {
      var slice = list.slice(p * per, (p + 1) * per);
      var rows = slice.map(function (m, i) {
        var n = (d.notes || {})[m[0]] || { c: 'N', v: 'N' };
        return '<tr><td class="num">' + (p * per + i + 1) + '</td><td>' + esc(m[1]) + '</td><td>' + esc(m[3]) + '</td><td>' + esc(m[4]) + '</td><td>' + esc(m[5]) + '</td>' +
          '<td>' + esc(m[2] || '') + '</td><td>' + esc(m[6] || m[7] || '') + '</td>' +
          '<td class="num">' + (n.c === 'Y' ? '✓' : '') + '</td><td class="num">' + (n.v === 'Y' ? '✓' : '') + '</td></tr>';
      }).join('');
      pages.push('<div class="print-sheet' + (big ? ' big' : '') + '">' +
        sheetHead((d.cfg.church || S.cfg.church) + ' 주일 결석자 명단', fmtKo(d.date) + ' · ' + cond,
          '결석 ' + list.length + '명 (전체 ' + d.total + '명 중)  (' + (p + 1) + '/' + total + '쪽)', big) +
        '<table><thead><tr><th style="width:32px">#</th><th>이름</th><th>공동체</th><th>교구</th><th>순</th><th>직분</th><th>연락처</th>' +
        '<th class="num" style="width:40px">연락</th><th class="num" style="width:40px">심방</th></tr></thead><tbody>' + rows + '</tbody></table>' +
        '</div>');
    }
    return pages;
  }

  function exportRoster(big) {
    openPrint(rosterPages(big), {
      title: '주일출석부_' + S.date + (big ? '_18pt' : ''),
      docx: function () { return rosterDocx(); }
    });
  }
  function exportAbsent(big) {
    openPrint(absentPages(big), {
      title: '주일결석자_' + S.date + (big ? '_18pt' : ''),
      docx: function () { return absentDocx(); }
    });
  }
  function exportRosterWord() { docxSave(rosterDocx(), '주일출석부_' + S.date); }
  function exportAbsentWord() { docxSave(absentDocx(), '주일결석자_' + S.date); }

  function rosterDocx() {
    var d = S.admin;
    var list = memberFilter();
    var rows = [['#', '이름', '공동체', '교구', '순', '1부', '2부', '3부', '출석']];
    list.forEach(function (m, i) {
      var at = attOf(m[0]);
      rows.push([String(i + 1), m[1], m[3], m[4], m[5],
        at.indexOf('1') > -1 ? '●' : '', at.indexOf('2') > -1 ? '●' : '', at.indexOf('3') > -1 ? '●' : '',
        at.length ? '출석' : '결석']);
    });
    var f = S.rosterFilter || {};
    var cond = [f.comm, f.dist, f.soon].filter(Boolean).join(' · ') || '전체';
    return {
      title: '주일 출석부',
      blocks: [
        { text: (d.cfg.church || S.cfg.church) + ' 주일 출석부', size: 36, bold: true, align: 'center', after: 60 },
        { text: fmtKo(d.date) + ' · ' + cond, size: 22, align: 'center', after: 40 },
        { text: '전체 ' + list.length + '명', size: 18, align: 'center', after: 140 },
        { table: { rows: rows, header: true, size: 16 } }
      ]
    };
  }

  function absentDocx() {
    var d = S.admin;
    var list = absentFiltered();
    var rows = [['#', '이름', '공동체', '교구', '순', '직분', '연락처', '연락', '심방']];
    list.forEach(function (m, i) {
      var n = (d.notes || {})[m[0]] || { c: 'N', v: 'N' };
      rows.push([String(i + 1), m[1], m[3], m[4], m[5], m[2] || '', m[6] || m[7] || '', n.c === 'Y' ? '✓' : '', n.v === 'Y' ? '✓' : '']);
    });
    var f = S.absFilter || {};
    var cond = [f.comm, f.dist, f.soon].filter(Boolean).join(' · ') || '전체';
    return {
      title: '주일 결석자 명단',
      blocks: [
        { text: (d.cfg.church || S.cfg.church) + ' 주일 결석자 명단', size: 36, bold: true, align: 'center', after: 60 },
        { text: fmtKo(d.date) + ' · ' + cond, size: 22, align: 'center', after: 40 },
        { text: '결석 ' + list.length + '명', size: 18, align: 'center', after: 140 },
        { table: { rows: rows, header: true, size: 16 } }
      ]
    };
  }

  function exportRosterCsv() {
    var list = memberFilter();
    var rows = [['이름', '공동체', '교구', '순', '직분', '1부', '2부', '3부', '출석여부']];
    list.forEach(function (m) {
      var at = attOf(m[0]);
      rows.push([m[1], m[3], m[4], m[5], m[2] || '',
        at.indexOf('1') > -1 ? 'O' : '', at.indexOf('2') > -1 ? 'O' : '', at.indexOf('3') > -1 ? 'O' : '',
        at.length ? '출석' : '결석']);
    });
    csvSave(rows, '주일출석부_' + S.date);
  }
  function exportAbsentCsv() {
    var d = S.admin;
    var list = absentFiltered();
    var rows = [['이름', '공동체', '교구', '순', '직분', '연락처', '연락', '심방', '메모']];
    list.forEach(function (m) {
      var n = (d.notes || {})[m[0]] || { c: 'N', v: 'N', m: '' };
      rows.push([m[1], m[3], m[4], m[5], m[2] || '', m[6] || m[7] || '', n.c === 'Y' ? 'O' : '', n.v === 'Y' ? 'O' : '', n.m || '']);
    });
    csvSave(rows, '주일결석자_' + S.date);
  }
  function csvSave(rows, name) {
    var txt = rows.map(function (r) {
      return r.map(function (c) { return '"' + String(c === undefined ? '' : c).replace(/"/g, '""') + '"'; }).join(',');
    }).join('\r\n');
    var blob = new Blob(['\ufeff' + txt], { type: 'text/csv;charset=utf-8' });
    saveBlob(blob, safeFile(name) + '.csv');
  }

  function printQr(k) {
    var url = checkinUrl(k || '');
    var label = k ? svcLabel(k) : '주일 출석 안내';
    var holder = document.createElement('div');
    holder.style.width = '220px'; holder.style.height = '220px';
    makeQr(holder, url, 220);
    setTimeout(function () {
      var img = holder.querySelector('img');
      var canvas = holder.querySelector('canvas');
      var src = img ? img.src : (canvas ? canvas.toDataURL() : '');
      var html = '<div class="print-sheet" style="text-align:center">' +
        '<h1>' + esc(S.cfg.church) + '</h1>' +
        '<div class="ps-sub">' + esc(S.cfg.title || '주일 출석체크') + '</div>' +
        '<div class="ps-meta">' + esc(label) + '</div>' +
        '<div style="margin:18px auto"><img src="' + src + '" style="width:110mm;height:110mm"></div>' +
        '<p style="font-size:20px;font-weight:800;margin-top:10px">휴대폰 카메라로 QR을 찍고 이름을 눌러 주세요</p>' +
        '<p style="font-size:11px;color:#666">' + esc(url) + '</p>' +
        '</div>';
      openPrint(html, { title: '출석QR_' + (k || '통합') });
    }, 60);
  }

  /* ---------- PDF ---------- */
  var LIB = {};
  function loadScriptOnce(key, src) {
    if (LIB[key]) return LIB[key];
    LIB[key] = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src;
      s.onload = function () { res(true); };
      s.onerror = function () { rej(new Error('도구를 불러오지 못했습니다.')); };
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
      setTimeout(go, 2000);
    });
  }
  function safeFile(name) {
    return String(name || '주일출석').replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, '_').slice(0, 80);
  }
  function saveBlob(blob, name) {
    var file = null;
    try { file = new File([blob], name, { type: blob.type }); } catch (e) { file = null; }
    var canShare = false;
    if (file && navigator.canShare) { try { canShare = navigator.canShare({ files: [file] }); } catch (e) { canShare = false; } }
    if (canShare) {
      navigator.share({ files: [file], title: name }).then(function () { toast('내보냈습니다 · ' + name); }, function (err) {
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
      toast('저장했습니다 · ' + name);
    } catch (e) { toast('저장하지 못했습니다.', 'err'); }
  }
  function docxSave(doc, name) {
    if (!window.DocxLite || typeof window.DocxLite.makeDocx !== 'function') { toast('Word 도구를 불러오지 못했습니다.', 'err'); return; }
    var bytes = window.DocxLite.makeDocx(doc);
    var blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    saveBlob(blob, safeFile(name) + '.docx');
  }

  var PAGE_W = 816, PAGE_H = 1056;

  /* 한 장을 그림으로 떠서, 1쪽에 맞게 자릅니다. */
  function sheetToCanvas(sheetEl) {
    var holder = document.createElement('div');
    holder.style.cssText = 'position:fixed;left:-10000px;top:0;width:' + PAGE_W + 'px;background:#fff;';
    var clone = sheetEl.cloneNode(true);
    clone.style.width = PAGE_W + 'px';
    clone.style.maxWidth = 'none';
    clone.style.boxShadow = 'none';
    holder.appendChild(clone);
    document.body.appendChild(holder);
    return new Promise(function (r) { setTimeout(r, 60); })
      .then(function () {
        return window.html2canvas(clone, { scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false, width: PAGE_W, windowWidth: PAGE_W + 40 });
      })
      .then(function (canvas) {
        if (holder.parentNode) holder.parentNode.removeChild(holder);
        return canvas;
      }, function (err) {
        if (holder.parentNode) holder.parentNode.removeChild(holder);
        throw err;
      });
  }

  function canvasesToPdf(canvases) {
    var JsPDF = window.jspdf.jsPDF;
    var pdf = new JsPDF({ unit: 'mm', format: 'letter', orientation: 'portrait', compress: true });
    var pw = 215.9, ph = 279.4, margin = 10, cw = pw - margin * 2, maxH = ph - margin * 2;
    var first = true;
    canvases.forEach(function (pc) {
      if (!first) pdf.addPage();
      first = false;
      var ch = pc.height * (cw / pc.width);
      if (ch > maxH) {
        var ratio = maxH / ch, w2 = cw * ratio;
        pdf.addImage(pc.toDataURL('image/jpeg', 0.92), 'JPEG', margin + (cw - w2) / 2, margin, w2, maxH, undefined, 'FAST');
      } else {
        pdf.addImage(pc.toDataURL('image/jpeg', 0.92), 'JPEG', margin, margin, cw, ch, undefined, 'FAST');
      }
    });
    return pdf.output('blob');
  }

  function pdfFromPreview() {
    var sheets = $$('#print-root .print-sheet');
    if (!sheets.length) return;
    busy(true);
    var canvases = [];
    var i = 0;
    function next() {
      if (i >= sheets.length) return Promise.resolve();
      var sheet = sheets[i++];
      if (sheets.length > 1) toast((i) + ' / ' + sheets.length + '쪽 만드는 중…');
      return sheetToCanvas(sheet).then(function (c) { canvases.push(c); return next(); });
    }
    fontsReady().then(ensurePdfLibs).then(next).then(function () {
      var blob = canvasesToPdf(canvases);
      busy(false);
      saveBlob(blob, safeFile(PRINT.title) + '.pdf');
    }).catch(function (e) {
      busy(false);
      toast('PDF를 만들지 못했습니다 — ' + (e.message || e), 'err');
      try { window.print(); } catch (e2) {}
    });
  }

  /* ---------------- 시작 ---------------- */
  window.addEventListener('error', function (e) {
    try { toast('오류가 생겼습니다 — ' + (e.message || '알 수 없는 오류'), 'err'); } catch (er) {}
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
