/* 담당사역 인수인계 · 2027 — 잠금 해제 후 암호화 자료를 그려 주는 앱 */
(function () {
  'use strict';

  var STORE_KEY = 'handover2027.v1';
  var DATA = null;
  var STORE = loadStore();
  var TAB = 'routine';
  var FILTER = { cat: 'all', star: false, q: '' };
  var CONTACT_Q = '';

  /* ── 저장 ───────────────────────────────── */
  function loadStore() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      var o = raw ? JSON.parse(raw.replace(/^\uFEFF/, '')) : null;
      if (o && typeof o === 'object') {
        o.done = o.done || {};
        o.accepted = o.accepted || {};
        o.contacts = o.contacts || {};
        o.cal = o.cal || {};
        o.tpl = o.tpl || {};
        return o;
      }
    } catch (e) { /* 무시하고 새로 시작 */ }
    return { done: {}, accepted: {}, contacts: {}, cal: {}, tpl: {} };
  }
  function saveStore() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(STORE)); } catch (e) {}
  }
  /* iOS에서 붙여넣은 자료의 둥근 따옴표를 곧은 따옴표로 정규화 */
  function normalizeQuotes(s) {
    return String(s)
      .replace(/[\u201C\u201D\u201E\u2033\u02BA]/g, '"')
      .replace(/[\u2018\u2019\u201A\u201B\u2032]/g, "'")
      .replace(/\u00A0/g, ' ');
  }

  /* ── 날짜 ───────────────────────────────── */
  var WD = ['주일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
  var WD_S = ['일', '월', '화', '수', '목', '금', '토'];

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function monthKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
  function weekKey(d) {
    var t = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var day = t.getDay();
    var diff = (day === 0 ? -6 : 1 - day); /* 월요일 시작 */
    t.setDate(t.getDate() + diff);
    return ymd(t);
  }
  function weekDates(base) {
    var t = new Date(base.getFullYear(), base.getMonth(), base.getDate());
    var day = t.getDay();
    t.setDate(t.getDate() + (day === 0 ? -6 : 1 - day));
    var out = [];
    for (var i = 0; i < 7; i++) {
      out.push(new Date(t.getFullYear(), t.getMonth(), t.getDate() + i));
    }
    return out;
  }
  function fmtDate(d) {
    return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WD_S[d.getDay()] + ')';
  }

  /* ── 루틴 계산 ──────────────────────────── */
  function cycleDays(c) {
    if (/매일/.test(c)) return [1, 2, 3, 4, 5];
    if (/화요일/.test(c)) return [2];
    if (/수요일/.test(c)) return [3];
    if (/목요일/.test(c)) return [4];
    if (/금요일/.test(c)) return [5];
    if (/토요일/.test(c)) return [6];
    if (/주일/.test(c)) return [0];
    return null;
  }
  function routineList() {
    var out = [];
    (DATA.routine || []).forEach(function (g, gi) {
      var days = cycleDays(g.cycle);
      (g.items || []).forEach(function (pair, ti) {
        out.push({
          id: 'r' + gi + '_' + ti,
          cycle: g.cycle,
          days: days,
          task: pair[0],
          owner: pair[1] || ''
        });
      });
    });
    return out;
  }
  function monthTasks(now) {
    var m = now.getMonth() + 1;
    var out = [];
    (DATA.routine || []).forEach(function (g, gi) {
      if (cycleDays(g.cycle)) return;
      if (/연 1~2회/.test(g.cycle) && !(m === 2 || m === 9)) return;
      if (/연간/.test(g.cycle) && !(m === 10 || m === 11)) return;
      (g.items || []).forEach(function (pair, ti) {
        out.push({ id: 'r' + gi + '_' + ti, cycle: g.cycle, task: pair[0], owner: pair[1] || '' });
      });
    });
    return out;
  }

  /* ── 상태 키 ────────────────────────────── */
  function keyWeek(id) { return 'w:' + weekKey(new Date()) + ':' + id; }
  function keyDay(id, d) { return 'd:' + ymd(d) + ':' + id; }
  function keyFor(r, d) { return (r.days && r.days.length > 1) ? keyDay(r.id, d) : keyWeek(r.id); }
  function keyMonth(id) { return 'm:' + monthKey(new Date()) + ':' + id; }

  /* ── DOM ───────────────────────────────── */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  /* 아직 화면에 붙기 전에도 찾을 수 있도록 칸을 data-f(키)로 찾습니다 */
  function fieldEl(wrap, key) {
    var list = wrap.querySelectorAll('[data-f]');
    for (var i = 0; i < list.length; i++) {
      if (list[i].getAttribute('data-f') === key) return list[i];
    }
    return null;
  }
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._tm);
    t._tm = setTimeout(function () { t.classList.remove('show'); }, 1900);
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('복사했습니다'); },
        function () { fallbackCopy(text); });
    } else {
      fallbackCopy(text);
    }
  }
  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, ta.value.length);
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    toast(ok ? '복사했습니다' : '복사가 막혔습니다. 길게 눌러 선택해 주세요');
  }

  /* ── 잠금 해제 ─────────────────────────── */
  var lockEl = $('#lockScreen');
  var form = $('#lockForm');
  var pwEl = $('#pwInput');
  var msgEl = $('#lockMsg');
  var btn = $('#unlockBtn');
  var blob = null;
  var busy = false;

  function b64(s) {
    var bin = atob(s);
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }
  function setMsg(m) { msgEl.textContent = m || ''; }

  async function unlock(pass) {
    if (busy) return;
    busy = true;
    btn.disabled = true;
    btn.textContent = '여는 중…';
    form.classList.remove('lock-err');
    setMsg('');
    try {
      if (!(window.crypto && window.crypto.subtle)) throw new Error('nocrypto');
      if (!blob) {
        var res = await fetch('data.enc.json?v=20261203a', { cache: 'no-store', credentials: 'omit' });
        if (!res.ok) throw new Error('http:' + res.status);
        blob = await res.json();
      }
      var enc = new TextEncoder();
      var km = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
      var key = await crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt: b64(blob.salt), iterations: blob.iter, hash: 'SHA-256' },
        km, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      var plain;
      try {
        plain = await crypto.subtle.decrypt(
          { name: 'AES-GCM', iv: b64(blob.iv), tagLength: 128 }, key, b64(blob.ct));
      } catch (e) { throw new Error('badpw'); }
      var payload;
      try { payload = JSON.parse(new TextDecoder().decode(plain)); } catch (e) { throw new Error('format'); }
      if (!payload || !payload.items) throw new Error('format');
      btn.textContent = '열었습니다';
      start(payload);
      return;
    } catch (e) {
      var m = String((e && e.message) || e);
      form.classList.add('lock-err');
      if (m === 'badpw') setMsg('비밀번호가 맞지 않습니다');
      else if (m === 'nocrypto') setMsg('이 브라우저에서는 열 수 없습니다. https 주소로 다시 열어 주세요.');
      else if (m.indexOf('http:') === 0) setMsg('자료를 불러오지 못했습니다 (' + m.slice(5) + '). 잠시 뒤 다시 시도해 주세요.');
      else setMsg('열지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
      busy = false;
      btn.disabled = false;
      btn.textContent = '열기';
    }
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = pwEl.value;
    if (!v) { form.classList.add('lock-err'); setMsg('비밀번호를 입력해 주세요'); pwEl.focus(); return; }
    unlock(v);
  });
  window.addEventListener('pageshow', function (e) {
    if (e.persisted && DATA === null) location.reload();
  });

  /* ── 시작 ──────────────────────────────── */
  function start(payload) {
    DATA = payload;
    lockEl.classList.add('gone');
    setTimeout(function () { lockEl.style.display = 'none'; }, 340);
    document.body.classList.remove('locked');
    $('#appRoot').hidden = false;
    buildTabs();
    render();
    var pd = $('#printDate');
    if (pd) pd.textContent = '출력일 ' + fmtDate(new Date());
  }

  var TABS = [
    { id: 'routine', label: '주간·월간 루틴' },
    { id: 'all', label: '전체 사역 & 인수' },
    { id: 'tpl', label: '자동화 템플릿' },
    { id: 'contacts', label: '업체·연락처' },
    { id: 'cal', label: '연간 캘린더' }
  ];

  function buildTabs() {
    var bar = $('#tabBar');
    bar.innerHTML = '';
    TABS.forEach(function (t, i) {
      var b = el('button', 'tab' + (t.id === TAB ? ' active' : ''));
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', t.id === TAB ? 'true' : 'false');
      b.innerHTML = '<span class="n">' + (i + 1) + '</span>' + esc(t.label);
      b.addEventListener('click', function () { setTab(t.id); });
      bar.appendChild(b);
    });
  }

  function setTab(id) {
    TAB = id;
    $$('.tab').forEach(function (b, i) {
      var on = TABS[i].id === id;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('.view').forEach(function (v) { v.hidden = v.id !== 'view-' + id; });
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function render() {
    if (!DATA) return;
    if (TAB === 'routine') renderRoutine();
    else if (TAB === 'all') renderAll();
    else if (TAB === 'tpl') renderTpl();
    else if (TAB === 'contacts') renderContacts();
    else if (TAB === 'cal') renderCal();
  }

  /* ── 1. 주간·월간 루틴 ─────────────────── */
  function renderRoutine() {
    var now = new Date();
    var wd = now.getDay();
    var list = routineList();
    var todayTasks = list.filter(function (r) { return r.days && r.days.indexOf(wd) !== -1; });
    var mtasks = monthTasks(now);

    var doneToday = todayTasks.filter(function (r) { return STORE.done[keyFor(r, now)]; }).length;
    var weekAll = [];
    var dates = weekDates(now);
    dates.forEach(function (d) {
      var dnum = d.getDay();
      list.filter(function (r) { return r.days && r.days.indexOf(dnum) !== -1; })
        .forEach(function (r) { weekAll.push({ d: d, r: r }); });
    });
    var doneWeek = weekAll.filter(function (x) { return STORE.done[keyFor(x.r, x.d)]; }).length;
    var doneMonth = mtasks.filter(function (r) { return STORE.done[keyMonth(r.id)]; }).length;

    var v = $('#view-routine');
    v.innerHTML = '';

    /* 요약 */
    var sum = el('div', 'summary section');
    sum.innerHTML =
      '<div class="s"><b>' + doneToday + '/' + todayTasks.length + '</b><span>오늘 할 일</span></div>' +
      '<div class="s"><b>' + doneWeek + '/' + weekAll.length + '</b><span>이번 주</span></div>' +
      '<div class="s"><b>' + doneMonth + '/' + mtasks.length + '</b><span>이번 달</span></div>';
    v.appendChild(sum);

    /* 오늘 */
    var sec1 = el('div', 'section');
    sec1.appendChild(sectionHead('오늘 · ' + fmtDate(now), todayTasks.length ? pct(doneToday, todayTasks.length) : ''));
    var card1 = el('div', 'card');
    if (!todayTasks.length) {
      card1.appendChild(el('div', 'pad muted small', '오늘은 주기 루틴이 없습니다. 이번 주 남은 일정을 확인해 보세요.'));
    } else {
      todayTasks.forEach(function (r) { card1.appendChild(taskRow(r, keyFor(r, now), '오늘')); });
    }
    sec1.appendChild(card1);
    v.appendChild(sec1);

    /* 이번 주 */
    var sec2 = el('div', 'section');
    var wkLabel = dates[0].getMonth() + 1 + '/' + dates[0].getDate() + ' ~ ' + (dates[6].getMonth() + 1) + '/' + dates[6].getDate();
    sec2.appendChild(sectionHead('이번 주 · ' + wkLabel, pct(doneWeek, weekAll.length)));
    var card2 = el('div', 'card');
    var order = [1, 2, 3, 4, 5, 6, 0];
    order.forEach(function (dnum) {
      var d = dates.filter(function (x) { return x.getDay() === dnum; })[0];
      var rows = list.filter(function (r) { return r.days && r.days.indexOf(dnum) !== -1; });
      if (!rows.length) return;
      var grp = el('div', 'daygroup' + (dnum === wd ? ' today' : ''));
      grp.appendChild(el('div', 'dh',
        '<span>' + WD[dnum] + '</span><span class="dh-d">' + (d.getMonth() + 1) + '/' + d.getDate() +
        (dnum === wd ? ' · 오늘' : '') + '</span>'));
      rows.forEach(function (r) { grp.appendChild(taskRow(r, keyFor(r, d), '')); });
      card2.appendChild(grp);
    });
    sec2.appendChild(card2);
    v.appendChild(sec2);

    /* 이번 달 */
    var sec3 = el('div', 'section');
    sec3.appendChild(sectionHead('이번 달 · ' + (now.getMonth() + 1) + '월', pct(doneMonth, mtasks.length)));
    var card3 = el('div', 'card');
    if (!mtasks.length) {
      card3.appendChild(el('div', 'pad muted small', '이번 달에 해당하는 정기 업무가 없습니다.'));
    } else {
      mtasks.forEach(function (r) { card3.appendChild(taskRow(r, keyMonth(r.id), r.cycle)); });
    }
    sec3.appendChild(card3);
    v.appendChild(sec3);

    /* 이번 달 캘린더 일정 */
    var mon = DATA.calendar.filter(function (m) { return m.m === now.getMonth() + 1; })[0];
    if (mon && mon.events.length) {
      var sec4 = el('div', 'section');
      sec4.appendChild(sectionHead(now.getMonth() + 1 + '월 행정 일정', '<button type="button" class="btn ghost" id="goCal" style="padding:5px 10px;font-size:11.5px">연간 캘린더</button>'));
      var card4 = el('div', 'card pad');
      mon.events.forEach(function (ev) {
        card4.appendChild(el('div', 'row', '<span class="etag ' + tagClass(ev[0]) + '">' + esc(ev[0]) + '</span>' +
          '<span class="small" style="min-width:0">' + esc(ev[1]) + '</span>'));
        card4.lastChild.style.marginTop = '6px';
      });
      sec4.appendChild(card4);
      v.appendChild(sec4);
      var go = $('#goCal');
      if (go) go.addEventListener('click', function () { setTab('cal'); });
    }

    var note = el('div', 'note');
    note.innerHTML = '<b>피클 비서에게 맡기기</b> — 「자동화 템플릿」 탭의 명령을 그대로 보내면 정한 요일·시각에 알려 줍니다.';
    v.appendChild(note);
  }

  function pct(done, total) {
    var p = total ? Math.round(done / total * 100) : 0;
    return '<span class="progress" style="width:150px"><span class="bar"><i style="width:' + p + '%"></i></span><span class="pct">' + p + '%</span></span>';
  }

  function sectionHead(title, right) {
    var h = el('div', 'section-head');
    h.appendChild(el('h2', null, esc(title)));
    if (right) h.appendChild(el('div', 'hint', right));
    return h;
  }

  function taskRow(r, key, tag) {
    var done = !!STORE.done[key];
    var row = el('div', 'task' + (done ? ' done' : ''));
    row.innerHTML =
      '<button type="button" class="box" aria-pressed="' + (done ? 'true' : 'false') + '" aria-label="완료 표시">' + (done ? 'V' : '') + '</button>' +
      '<div class="body"><div class="t">' + esc(r.task) + '</div>' +
      (r.owner ? '<div class="m">' + esc(r.owner) + '</div>' : '') + '</div>' +
      (tag ? '<span class="tag">' + esc(tag) + '</span>' : '');
    row.querySelector('.box').addEventListener('click', function () {
      if (STORE.done[key]) delete STORE.done[key]; else STORE.done[key] = true;
      saveStore();
      renderRoutine();
    });
    return row;
  }

  /* ── 2. 전체 사역 ──────────────────────── */
  function renderAll() {
    var v = $('#view-all');
    v.innerHTML = '';
    var items = DATA.items;
    var acc = items.filter(function (i) { return STORE.accepted[i.id]; }).length;

    var top = el('div', 'card pad section');
    top.innerHTML =
      '<div class="row" style="justify-content:space-between;margin-bottom:8px">' +
      '<strong style="font-size:14px;color:var(--green)">인수인계 진행</strong>' +
      '<span class="small muted">' + acc + ' / ' + items.length + ' 항목</span></div>' +
      '<div class="progress"><span class="bar"><i style="width:' + Math.round(acc / items.length * 100) + '%"></i></span>' +
      '<span class="pct">' + Math.round(acc / items.length * 100) + '%</span></div>' +
      '<div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap">' +
      '<span class="pill">전체 ' + items.length + '</span>' +
      '<span class="pill memo">★ 핵심 ' + items.filter(function (i) { return i.star; }).length + '</span>' +
      '<span class="pill cycle">인수 완료 ' + acc + '</span></div>';
    v.appendChild(top);

    /* 필터 */
    var chips = el('div', 'chips section');
    var cats = [['all', '전체'], ['예배', '예배'], ['공동체', '공동체'], ['행정', '행정']];
    cats.forEach(function (c) {
      var b = el('button', 'chip' + (FILTER.cat === c[0] && !FILTER.star ? ' on' : ''));
      b.type = 'button';
      b.innerHTML = esc(c[1]) + '<span class="c">' +
        (c[0] === 'all' ? items.length : items.filter(function (i) { return i.cat === c[0]; }).length) + '</span>';
      b.addEventListener('click', function () { FILTER.cat = c[0]; FILTER.star = false; renderAll(); });
      chips.appendChild(b);
    });
    var sb = el('button', 'chip' + (FILTER.star ? ' on' : ''));
    sb.type = 'button';
    sb.innerHTML = '★ 핵심만<span class="c">' + items.filter(function (i) { return i.star; }).length + '</span>';
    sb.addEventListener('click', function () { FILTER.star = !FILTER.star; renderAll(); });
    chips.appendChild(sb);
    v.appendChild(chips);

    var list = items.filter(function (i) {
      if (FILTER.star && !i.star) return false;
      if (FILTER.cat !== 'all' && i.cat !== FILTER.cat) return false;
      return true;
    });

    var card = el('div', 'card');
    var lastCat = '';
    list.forEach(function (it) {
      if (it.cat !== lastCat) {
        lastCat = it.cat;
        var dh = el('div', 'daygroup');
        dh.appendChild(el('div', 'dh', esc(catName(it.cat)) + ' · ' +
          items.filter(function (x) { return x.cat === it.cat; }).length + '개'));
        card.appendChild(dh);
      }
      card.appendChild(itemCard(it));
    });
    if (!list.length) card.appendChild(el('div', 'pad muted small', '조건에 맞는 항목이 없습니다.'));
    v.appendChild(card);
  }

  function catName(c) { return c === '예배' ? '예배 사역' : c === '공동체' ? '공동체 사역' : '행정 사역'; }

  function itemCard(it) {
    var accepted = !!STORE.accepted[it.id];
    var box = el('div', 'item' + (it.star ? ' star' : '') + (accepted ? ' accepted' : ''));
    var html =
      '<div class="item-top">' +
      '<span class="num">' + it.no + '</span>' +
      '<div class="title">' + esc(it.title) + (it.star ? '<span class="star-mark">★</span>' : '') + '</div>' +
      '</div>' +
      '<div class="detail">' + esc(it.detail) + '</div>';
    if (it.sub && it.sub.length) {
      html += '<ul class="sub">' + it.sub.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>';
    }
    html += '<div class="meta"><span class="pill cycle">' + esc(it.cycle) + ' · ' + esc(it.timing) + '</span>' +
      (it.memo ? '<span class="pill memo">손글씨 메모: ' + esc(it.memo) + '</span>' : '') + '</div>';
    html += '<div class="ho"><b>인수인계 확인</b> · ' + esc(it.handover) +
      (it.account ? '<br><span style="color:var(--grey)">계정·서류: ' + esc(it.account) + '</span>' : '') + '</div>';
    html += '<button type="button" class="accept"><span class="box">' + (accepted ? 'V' : '') + '</span>' +
      (accepted ? '인수 완료' : '인수 확인') + '</button>';
    box.innerHTML = html;
    box.querySelector('.accept').addEventListener('click', function () {
      if (STORE.accepted[it.id]) delete STORE.accepted[it.id]; else STORE.accepted[it.id] = true;
      saveStore();
      renderAll();
    });
    return box;
  }

  /* ── 3. 자동화 템플릿 ──────────────────── */
  function renderTpl() {
    var v = $('#view-tpl');
    v.innerHTML = '';
    v.appendChild(el('div', 'note section',
      '<b>문구 만들기</b> — 빈칸을 채우면 아래에 문구가 완성됩니다. [복사]를 눌러 문자·카톡·메일에 그대로 붙여넣으세요.'));

    var card = el('div', 'card');
    var W = window.HandoverWage || null;
    (DATA.templates || []).forEach(function (t) {
      var wrap = el('div', 'tpl');
      wrap.appendChild(el('h3', null, esc(t.name)));
      var f = el('div', 'fields');
      /* 「시간수당 청구」 템플릿이면 시급 칸을 끼워 넣고 청구 금액을 자동 계산합니다 */
      var spec = W ? W.findSpec(t) : null;
      if (spec) f.className = 'fields wage-5';
      var list = spec ? W.withRateField(t.fields, spec) : (t.fields || []);
      var hoursInput = null, amountInput = null, rateInput = null;

      function saveField(key, val) {
        STORE.tpl[t.id] = STORE.tpl[t.id] || {};
        STORE.tpl[t.id][key] = val;
        saveStore();
      }

      function recalc() {
        if (!spec || !hoursInput || !rateInput || !amountInput) return;
        var h = W.parseNum(hoursInput.value);
        var r = W.parseNum(rateInput.value);
        if (!isFinite(h) || !isFinite(r)) return;
        var total = W.money(h * r);
        amountInput.value = total;
        saveField(spec.amountKey, total);
        saveField('__auto', 1);
        updateOut(wrap, t);
      }

      list.forEach(function (fd) {
        var id = t.id + '_' + fd[0];
        var isRate = !!spec && fd[0] === spec.rateKey;
        var isAmount = !!spec && fd[0] === spec.amountKey;
        var cell = el('div', isAmount ? 'field field-amount' : 'field');
        var label = el('label', null, esc(fd[1]));
        if (isAmount) label.innerHTML = esc(fd[1]) + ' <span class="auto-badge">자동 계산</span>';
        cell.appendChild(label);
        var input;
        if (fd[2] === 'select') {
          input = el('select');
          fd[3].forEach(function (op) {
            var o = el('option', null, esc(op));
            o.value = op;
            input.appendChild(o);
          });
        } else {
          input = el('input');
          input.type = 'text';
          input.placeholder = fd[3] || '';
          if (isRate || isAmount) input.setAttribute('inputmode', 'decimal');
        }
        input.id = id;
        input.setAttribute('data-f', fd[0]);
        var saved = (STORE.tpl[t.id] || {})[fd[0]];
        if (saved != null && saved !== '') input.value = saved;
        else input.value = (fd[2] === 'select') ? fd[3][0] : (fd[3] || '');
        input.addEventListener('input', function () {
          saveField(fd[0], input.value);
          updateOut(wrap, t);
        });
        input.addEventListener('change', function () {
          saveField(fd[0], input.value);
          updateOut(wrap, t);
        });
        if (spec) {
          if (fd[0] === spec.hoursKey) {
            hoursInput = input;
            input.addEventListener('input', recalc);
            input.addEventListener('change', recalc);
          } else if (fd[0] === spec.rateKey) {
            rateInput = input;
            input.addEventListener('input', recalc);
            input.addEventListener('change', recalc);
          } else if (isAmount) {
            amountInput = input;
            /* 청구 금액을 직접 고치면 그 값을 그대로 둡니다(시급·시간을 바꾸면 다시 계산) */
            input.addEventListener('input', function () { saveField('__auto', 0); });
            input.addEventListener('change', function () {
              var n = W.parseNum(input.value);
              if (!isFinite(n)) return;
              input.value = W.money(n);
              saveField(spec.amountKey, input.value);
              saveField('__auto', 0);
              updateOut(wrap, t);
            });
          }
        }
        cell.appendChild(input);
        if (isRate) cell.appendChild(el('span', 'calc-note', '총 근무 시간 × 시급'));
        f.appendChild(cell);
      });
      wrap.appendChild(f);
      var out = el('div', 'out');
      out.dataset.tpl = t.id;
      wrap.appendChild(out);
      var row = el('div', 'btn-row');
      var cp = el('button', 'btn', '복사');
      cp.type = 'button';
      cp.addEventListener('click', function () { copyText(out.textContent); });
      row.appendChild(cp);
      wrap.appendChild(row);
      card.appendChild(wrap);
      updateOut(wrap, t);
      /* 저장된 값이 자동 계산값이면 처음 열 때도 다시 계산해 채웁니다 */
      if (spec && (!STORE.tpl[t.id] || STORE.tpl[t.id].__auto !== 0)) recalc();
    });
    v.appendChild(card);

    /* 피클 자동화 명령 */
    var sec = el('div', 'section');
    sec.appendChild(sectionHead('피클 비서 자동화 명령', '<span class="hint">붙여넣으면 정한 시각에 알려 줍니다</span>'));
    var card2 = el('div', 'card');
    (DATA.pickle || []).forEach(function (c) {
      var row = el('div', 'cmd');
      row.innerHTML = '<div class="txt"><b>' + esc(c.title) + '</b>“' + esc(c.cmd) + '”</div>';
      var b = el('button', 'btn ghost', '복사');
      b.type = 'button';
      b.addEventListener('click', function () { copyText(c.cmd); });
      row.appendChild(b);
      card2.appendChild(row);
    });
    var allRow = el('div', 'setline no-print');
    var allBtn = el('button', 'btn', '명령 10개 한 번에 복사');
    allBtn.type = 'button';
    allBtn.addEventListener('click', function () {
      var txt = (DATA.pickle || []).map(function (c, i) { return (i + 1) + '. ' + c.cmd; }).join('\n');
      copyText(txt);
    });
    allRow.appendChild(allBtn);
    allRow.appendChild(el('span', 'tiny', '피클 비서에게 그대로 보내면 됩니다.'));
    card2.appendChild(allRow);
    sec.appendChild(card2);
    v.appendChild(sec);

    var note = el('div', 'note');
    note.innerHTML = '<b>이렇게 쓰세요</b> — 카톡·문자 앱에서 붙여넣거나, 피클 비서에게 “이 명령 매주 반복해 줘”라고 보내면 됩니다. ' +
      '인수인계 후에는 담당자 이름만 바꿔 그대로 이어 쓰면 됩니다.';
    v.appendChild(note);
  }

  function updateOut(wrap, t) {
    var out = wrap.querySelector('.out');
    if (!out) return;
    var txt = t.body || '';
    (t.fields || []).forEach(function (fd) {
      var input = fieldEl(wrap, fd[0]);
      var val = input ? String(input.value || '') : '';
      txt = txt.split('{' + fd[0] + '}').join(val || '—');
    });
    if (window.HandoverWage) {
      var spec = window.HandoverWage.findSpec(t);
      if (spec) {
        var ri = fieldEl(wrap, spec.rateKey);
        txt = window.HandoverWage.insertRateLine(txt, ri ? ri.value : '');
      }
    }
    out.textContent = txt;
  }

  /* ── 4. 업체·연락처 ────────────────────── */
  function renderContacts() {
    var v = $('#view-contacts');
    v.innerHTML = '';

    var bar = el('div', 'card pad section');
    var inp = el('input');
    inp.type = 'search';
    inp.placeholder = '기관·담당자·업무 검색';
    inp.value = CONTACT_Q;
    inp.style.cssText = 'width:100%;border:1px solid var(--line);border-radius:10px;padding:10px 12px;font-size:14px;background:#FBFCFB';
    inp.addEventListener('input', function () { CONTACT_Q = inp.value; renderContacts(); inp.focus(); });
    bar.appendChild(inp);
    bar.appendChild(el('p', 'tiny muted', '전화번호·메모는 잠금 자료에만 들어 있습니다. 메모는 고쳐도 이 기기에만 저장됩니다.'));
    bar.lastChild.style.marginTop = '8px';
    v.appendChild(bar);

    var q = CONTACT_Q.trim().toLowerCase();
    var list = (DATA.contacts || []).filter(function (k) {
      if (!q) return true;
      var hay = [k.org, k.person, k.role, k.related, k.memo, k.account].join(' ').toLowerCase();
      return hay.indexOf(q) !== -1;
    });

    var card = el('div', 'card');
    list.forEach(function (k) {
      var st = STORE.contacts[k.id] || {};
      var memo = st.memo != null ? st.memo : (k.memo || '');
      var phone = st.phone != null ? st.phone : (k.phone || '');
      var row = el('div', 'pi');
      var called = phone ? phone.replace(/[^0-9+]/g, '') : '';
      row.innerHTML =
        '<div class="pi-top"><div class="who"><b>' + esc(k.org) + '</b>' +
        (k.person && k.org.indexOf(k.person) === -1 ? '<span class="person">' + esc(k.person) + '</span>' : '') + '</div>' +
        (phone
          ? '<a class="tel" href="tel:' + esc(called) + '" aria-label="' + esc(k.org) + ' 전화 걸기">☎ ' + esc(phone) + '</a>'
          : '<span class="tel none">번호 확인 필요</span>') +
        '</div>' +
        '<div class="rel">' + esc(k.role) + (k.related ? ' · ' + esc(k.related) : '') + '</div>' +
        (k.account ? '<div class="acc">확인할 계정·서류: ' + esc(k.account) + '</div>' : '');
      var ta = el('textarea');
      ta.value = memo;
      ta.placeholder = '메모 (이 기기에만 저장)';
      ta.setAttribute('aria-label', esc(k.org) + ' 메모');
      ta.addEventListener('input', function () {
        STORE.contacts[k.id] = STORE.contacts[k.id] || {};
        STORE.contacts[k.id].memo = ta.value;
        saveStore();
      });
      row.appendChild(ta);
      card.appendChild(row);
    });
    if (!list.length) card.appendChild(el('div', 'pad muted small', '검색 결과가 없습니다.'));
    v.appendChild(card);

    var note = el('div', 'note');
    note.innerHTML = '<b>인계 후</b> — 각 기관에 담당자 변경을 알리고, 전화번호를 인수자 휴대폰에 저장해 두세요. ' +
      '번호를 고쳐 저장하면 이 기기 메모에만 반영됩니다.';
    v.appendChild(note);
  }

  /* ── 5. 연간 캘린더 ────────────────────── */
  function tagClass(t) {
    return ({ '검사': 't1', '서류': 't2', '주문': 't3', '행사': 't4', '정산': 't5', '납부': 't6', '회의': 't7' })[t] || 't1';
  }

  function renderCal() {
    var v = $('#view-cal');
    v.innerHTML = '';
    var nowM = new Date().getMonth() + 1;

    v.appendChild(el('div', 'note section',
      '<b>제안 일정</b> — 실제 날짜는 기관·업체에 확인해 확정하세요. 끝난 일은 체크해 두면 진행이 보입니다.'));

    var grid = el('div', 'cal');
    (DATA.calendar || []).forEach(function (m) {
      var c = el('div', 'mcard' + (m.m === nowM ? ' now' : ''));
      c.appendChild(el('h3', null, m.m + '월' + (m.m === nowM ? '<span class="now-tag">이번 달</span>' : '')));
      m.events.forEach(function (ev, i) {
        var key = 'c' + m.m + '_' + i;
        var done = !!STORE.cal[key];
        var row = el('div', 'mev' + (done ? ' done' : ''));
        row.innerHTML = '<button type="button" class="box" aria-pressed="' + (done ? 'true' : 'false') + '" aria-label="' + esc(m.m + '월 ' + ev[1]) + ' 완료 표시">' + (done ? 'V' : '') + '</button>' +
          '<div class="et"><span class="etag ' + tagClass(ev[0]) + '">' + esc(ev[0]) + '</span>' + esc(ev[1]) + '</div>';
        row.querySelector('.box').addEventListener('click', function () {
          if (STORE.cal[key]) delete STORE.cal[key]; else STORE.cal[key] = true;
          saveStore();
          renderCal();
        });
        c.appendChild(row);
      });
      grid.appendChild(c);
    });
    v.appendChild(grid);
  }

  /* ── 백업 / 복원 / 인쇄 ───────────────── */
  $('#btnBackup').addEventListener('click', function () {
    var payload = {
      app: 'handover-2027',
      savedAt: new Date().toISOString(),
      state: STORE
    };
    var blob2 = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    var d = new Date();
    a.href = URL.createObjectURL(blob2);
    a.download = '인수인계_백업_' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '.json';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    toast('백업 파일을 내보냈습니다');
  });

  $('#btnRestore').addEventListener('click', function () { $('#importFile').click(); });

  $('#importFile').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var text = String(reader.result).replace(/^\uFEFF/, '');
        var obj;
        try {
          obj = JSON.parse(text);
        } catch (e1) {
          obj = JSON.parse(normalizeQuotes(text));
        }
        var st = obj && obj.state ? obj.state : obj;
        if (!st || typeof st !== 'object') throw new Error('bad');
        STORE = {
          done: st.done || {},
          accepted: st.accepted || {},
          contacts: st.contacts || {},
          cal: st.cal || {},
          tpl: st.tpl || {}
        };
        saveStore();
        render();
        toast('복원했습니다');
      } catch (err) {
        toast('파일을 읽지 못했습니다. 백업 파일인지 확인해 주세요');
      }
      e.target.value = '';
    };
    reader.readAsText(file, 'utf-8');
  });

  $('#btnPrint').addEventListener('click', function () {
    render();
    setTimeout(function () { window.print(); }, 60);
  });

  /* 시험용 페이지(wage-test.html)에서만 열리는 통로 — 실제 앱에서는 만들어지지 않습니다 */
  if (window.__HANDOVER_TEST__) {
    window.__handoverTest = {
      start: start,
      setTab: setTab,
      render: render,
      getStore: function () { return STORE; }
    };
  }
})();
