/* =========================================================
   교회 카페 주문 · 픽업  (app.js)
   ---------------------------------------------------------
   · 주문 받기 / 픽업 모니터 / 메뉴 관리 3화면
   · 저장: 이 기기 localStorage
   · 기기 간 실시간: BroadcastChannel(같은 브라우저) +
     Supabase Realtime 공개 채널(폰 ↔ 태블릿·TV)
   ========================================================= */
(function () {
  'use strict';

  /* ── 작은 도구들 ─────────────────────────────────────── */
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var pad = function (n) { return String(n).padStart(2, '0'); };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtTime(ms) {
    var d = new Date(ms);
    var h = d.getHours(), m = d.getMinutes();
    var ap = h < 12 ? '오전' : '오후';
    var hh = h % 12 || 12;
    return ap + ' ' + hh + ':' + pad(m);
  }
  function ago(ms) {
    var s = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (s < 60) return s + '초 전';
    var m = Math.floor(s / 60);
    if (m < 60) return m + '분 전';
    var h = Math.floor(m / 60);
    return h + '시간 전';
  }
  function todayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  /* ── 기본값 ──────────────────────────────────────────── */
  var EMO = { '커피': '☕', '음료': '🥤', '디저트': '🍪', '차': '🍵' };
  var DEFAULT_MENU = [
    { nm: '아메리카노', cat: '커피', opts: ['HOT', 'ICE'], emo: '☕' },
    { nm: '카페라떼', cat: '커피', opts: ['HOT', 'ICE'], emo: '🥛' },
    { nm: '바닐라라떼', cat: '커피', opts: ['HOT', 'ICE'], emo: '🍦' },
    { nm: '카푸치노', cat: '커피', opts: ['HOT'], emo: '☕' },
    { nm: '아이스티', cat: '음료', opts: ['ICE'], emo: '🧋' },
    { nm: '오렌지주스', cat: '음료', opts: [], emo: '🧃' },
    { nm: '생수', cat: '음료', opts: [], emo: '💧' },
    { nm: '쿠키', cat: '디저트', opts: [], emo: '🍪' },
    { nm: '식빵', cat: '디저트', opts: [], emo: '🍞' }
  ];

  var LS = 'cafe_state_v1';
  var state = null;
  var cart = [];
  var ui = { view: 'order', cat: '전체', editing: null, addImg: null, showDone: false };

  function blank() {
    return {
      v: 1,
      cafe: '은혜 카페',
      sub: '세리토스 장로교회',
      cats: ['커피', '음료', '디저트'],
      menu: [],
      menuAt: 0,
      cafeAt: 0,
      orders: [],
      nextNo: 1,
      dayKey: todayKey(),
      settings: { sound: true, room: (window.CAFE_CLOUD && window.CAFE_CLOUD.room) || 'cpc-cafe' }
    };
  }

  function normalize(s) {
    var b = blank();
    if (!s || typeof s !== 'object') return b;
    var out = {
      v: 1,
      cafe: typeof s.cafe === 'string' && s.cafe ? s.cafe : b.cafe,
      sub: typeof s.sub === 'string' ? s.sub : b.sub,
      cats: Array.isArray(s.cats) && s.cats.length ? s.cats.filter(function (c) { return typeof c === 'string' && c; }) : b.cats,
      menu: [],
      menuAt: Number(s.menuAt) || 0,
      cafeAt: Number(s.cafeAt) || 0,
      orders: [],
      nextNo: Number(s.nextNo) > 0 ? Math.floor(Number(s.nextNo)) : 1,
      dayKey: typeof s.dayKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.dayKey) ? s.dayKey : b.dayKey,
      settings: {
        sound: !(s.settings && s.settings.sound === false),
        room: (s.settings && typeof s.settings.room === 'string' && s.settings.room) ? s.settings.room : b.settings.room
      }
    };
    (Array.isArray(s.menu) ? s.menu : []).forEach(function (m) {
      if (!m || typeof m !== 'object' || !m.nm) return;
      out.menu.push({
        id: m.id || uid(),
        nm: String(m.nm).slice(0, 24),
        cat: String(m.cat || out.cats[0] || '커피'),
        opts: Array.isArray(m.opts) ? m.opts.filter(function (o) { return o === 'HOT' || o === 'ICE'; }) : [],
        emo: String(m.emo || EMO[m.cat] || '☕'),
        img: typeof m.img === 'string' && m.img.indexOf('data:image') === 0 ? m.img : '',
        imgId: typeof m.imgId === 'string' ? m.imgId : (m.img ? uid() : ''),
        sold: !!m.sold
      });
    });
    (Array.isArray(s.orders) ? s.orders : []).forEach(function (o) {
      if (!o || typeof o !== 'object' || !Array.isArray(o.items)) return;
      out.orders.push({
        id: o.id || uid(),
        no: Number(o.no) || 1,
        dayKey: o.dayKey || out.dayKey,
        items: o.items.map(function (it) {
          return { nm: String(it.nm || '메뉴'), opt: String(it.opt || ''), q: Math.max(1, Number(it.q) || 1) };
        }),
        who: String(o.who || '').slice(0, 20),
        memo: String(o.memo || '').slice(0, 120),
        st: (o.st === 'called' || o.st === 'done' || o.st === 'cancel') ? o.st : 'waiting',
        c: Number(o.c) || Date.now(),
        u: Number(o.u) || Number(o.c) || Date.now(),
        ca: Number(o.ca) || 0,
        da: Number(o.da) || 0
      });
    });
    if (!out.menu.length && !out.menuAt) { /* 첫 실행: 기본 메뉴로 시작 */ out.menu = defaultMenu(); out.menuAt = Date.now(); }
    return out;
  }

  function defaultMenu() {
    return DEFAULT_MENU.map(function (m) {
      return { id: uid(), nm: m.nm, cat: m.cat, opts: m.opts.slice(), emo: m.emo, img: '', imgId: '', sold: false };
    });
  }

  function load() {
    var raw = null;
    try { raw = localStorage.getItem(LS); } catch (e) {}
    var parsed = null;
    if (raw) { try { parsed = JSON.parse(raw); } catch (e) {} }
    state = normalize(parsed);
    /* 저장된 것이 없으면(또는 아직 한 번도 메뉴를 만지지 않았으면) 기본 메뉴로 시작 */
    if (!state.menu.length && !state.menuAt) { state.menu = defaultMenu(); state.menuAt = Date.now(); }
    /* 날에 걸친 정리 — 어제 완료된 주문은 비우고 번호도 01부터 */
    var t = todayKey();
    if (state.dayKey !== t) {
      var live = state.orders.filter(function (o) { return o.st === 'waiting' || o.st === 'called'; });
      if (!live.length) { state.orders = []; state.nextNo = 1; }
      state.dayKey = t;
    }
    pruneOrders();
  }

  function pruneOrders() {
    var cut = Date.now() - 6 * 3600 * 1000;
    state.orders = state.orders.filter(function (o) {
      if (o.st === 'done' || o.st === 'cancel') return (o.u || o.c) > cut;
      return true;
    });
  }

  function save() {
    try { localStorage.setItem(LS, JSON.stringify(state)); } catch (e) {
      toast('저장 공간이 부족합니다. 사진을 줄이거나 오래된 주문을 지워 주세요.', 'warn');
    }
  }

  /* ── 토스트 ──────────────────────────────────────────── */
  function toast(msg, kind) {
    var wrap = $('#toasts');
    var t = el('div', 'toast' + (kind ? ' ' + kind : ''), esc(msg));
    wrap.appendChild(t);
    setTimeout(function () {
      t.style.transition = 'opacity .25s'; t.style.opacity = '0';
      setTimeout(function () { t.remove(); }, 260);
    }, 2400);
  }

  /* ── 알림음 (Web Audio) ──────────────────────────────── */
  var actx = null;
  function ding() {
    if (!state.settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      var t0 = actx.currentTime;
      [[880, 0], [1318.5, 0.16], [1760, 0.32]].forEach(function (p) {
        var o = actx.createOscillator(), g = actx.createGain();
        o.type = 'sine';
        o.frequency.value = p[0];
        g.gain.setValueAtTime(0, t0 + p[1]);
        g.gain.linearRampToValueAtTime(0.22, t0 + p[1] + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0016, t0 + p[1] + 1.25);
        o.connect(g); g.connect(actx.destination);
        o.start(t0 + p[1]); o.stop(t0 + p[1] + 1.3);
      });
    } catch (e) { /* 소리 없이 진행 */ }
  }

  /* ─────────────────────────────────────────────────────
     기기 간 동기화
     ───────────────────────────────────────────────────── */
  var sync = {
    bc: null,
    ws: null,
    joined: false,
    ref: 0,
    topic: '',
    hb: 0,
    retry: 0,
    channel: 'local',
    last: 0
  };

  function roomName() {
    var r = (state.settings.room || 'cpc-cafe').toLowerCase().replace(/[^a-z0-9_-]/g, '-').slice(0, 30);
    return r || 'cpc-cafe';
  }

  function setSyncUI() {
    var tag = $('#syncTag'), text = $('#syncText'), dot = $('#dispDot'), dtext = $('#dispSync');
    var label = '', live = false;
    if (sync.joined) { label = '실시간 연결됨'; live = true; }
    else if (sync.bc) { label = '같은 기기 안에서 연결'; live = false; }
    else { label = '오프라인'; live = false; }
    if (text) text.textContent = label;
    if (tag) { tag.classList.toggle('live', live); tag.classList.toggle('off', !live && !sync.bc); }
    if (dtext) dtext.textContent = label;
    if (dot) dot.classList.toggle('off', !live);
  }

  function bcSend(obj) {
    if (!sync.bc) return;
    try { sync.bc.postMessage(obj); } catch (e) {}
  }

  function wsSend(type, payload) {
    if (!sync.ws || !sync.joined) return;
    try {
      sync.ws.send(JSON.stringify({
        topic: sync.topic, event: 'broadcast',
        payload: { type: type, payload: payload || {} },
        ref: String(++sync.ref)
      }));
    } catch (e) {}
  }

  /* 내 기기에서 바뀐 내용을 다른 기기로 */
  function publish(type, payload) {
    var msg = { from: DEVICE, type: type, payload: payload || {}, at: Date.now() };
    bcSend({ __cafe: true, msg: msg });
    if (window.CAFE_CLOUD) wsSend(type, msg.payload);
  }

  var DEVICE = uid();

  /* 슬라이스 전송 */
  function sendCafe() {
    publish('cafe', { cafe: state.cafe, sub: state.sub, cats: state.cats, cafeAt: state.cafeAt });
  }
  function sendMenu() {
    publish('menu', {
      menuAt: state.menuAt,
      menu: state.menu.map(function (m) {
        return { id: m.id, nm: m.nm, cat: m.cat, opts: m.opts, emo: m.emo, sold: m.sold, imgId: m.imgId };
      }),
      cats: state.cats
    });
  }
  function sendOrders() {
    publish('orders', { orders: state.orders, nextNo: state.nextNo, dayKey: state.dayKey });
  }
  function sendAll() { sendCafe(); sendMenu(); sendOrders(); }

  /* 내가 가진 사진 중 상대가 없는 것 보내기 */
  function sendImages(ids) {
    (ids || []).forEach(function (imgId) {
      var m = state.menu.filter(function (x) { return x.imgId === imgId && x.img; })[0];
      if (!m) return;
      publish('img', { imgId: imgId, img: m.img });
    });
  }

  function handleRemote(msg) {
    if (!msg || msg.from === DEVICE) return;
    var p = msg.payload || {};
    switch (msg.type) {
      case 'hello':
        sendAll();
        break;

      case 'cafe':
        if (Number(p.cafeAt) > state.cafeAt) {
          state.cafe = String(p.cafe || state.cafe);
          state.sub = String(p.sub || '');
          if (Array.isArray(p.cats) && p.cats.length) state.cats = p.cats.slice();
          state.cafeAt = Number(p.cafeAt);
          save(); renderAll();
        }
        break;

      case 'menu':
        if (Number(p.menuAt) > state.menuAt && Array.isArray(p.menu)) {
          var old = {};
          state.menu.forEach(function (m) { if (m.imgId) old[m.imgId] = m.img; });
          state.menu = p.menu.map(function (m) {
            return {
              id: m.id || uid(), nm: String(m.nm || ''), cat: String(m.cat || ''),
              opts: Array.isArray(m.opts) ? m.opts : [], emo: m.emo || '☕',
              sold: !!m.sold, imgId: m.imgId || '',
              img: (m.imgId && old[m.imgId]) || ''
            };
          }).filter(function (m) { return m.nm; });
          if (Array.isArray(p.cats) && p.cats.length) state.cats = p.cats.slice();
          state.menuAt = Number(p.menuAt);
          save(); renderAll();
        }
        /* 사진이 없는 메뉴는 상대에게 요청 */
        var need = state.menu.filter(function (m) { return m.imgId && !m.img; }).map(function (m) { return m.imgId; });
        if (need.length) publish('need-img', { ids: need });
        break;

      case 'need-img':
        sendImages((p.ids || []).filter(function (x) { return typeof x === 'string'; }));
        break;

      case 'img':
        if (!p.imgId || typeof p.img !== 'string' || p.img.indexOf('data:image') !== 0) return;
        var hit = 0;
        state.menu.forEach(function (m) { if (m.imgId === p.imgId) { m.img = p.img; hit++; } });
        if (hit) { save(); renderAll(); }
        break;

      case 'orders':
        mergeOrders(p);
        break;
    }
  }

  function mergeOrders(p) {
    if (!Array.isArray(p.orders)) return;
    var mine = {};
    state.orders.forEach(function (o) { mine[o.id] = o; });
    var changed = false;
    p.orders.forEach(function (o) {
      if (!o || !o.id) return;
      var cur = mine[o.id];
      if (!cur || (Number(o.u) || 0) > (Number(cur.u) || 0)) {
        var clean = normalizeOrder(o);
        if (!cur) state.orders.push(clean);
        else state.orders[state.orders.indexOf(cur)] = clean;
        changed = true;
      }
    });
    if (Number(p.nextNo) > state.nextNo) { state.nextNo = Number(p.nextNo); changed = true; }
    if (!changed) return;
    pruneOrders();
    var fixed = dedupeNumbers();
    save(); renderAll();
    if (fixed) sendOrders();
  }

  function normalizeOrder(o) {
    return {
      id: String(o.id), no: Number(o.no) || 1, dayKey: o.dayKey || todayKey(),
      items: (o.items || []).map(function (it) { return { nm: String(it.nm || ''), opt: String(it.opt || ''), q: Math.max(1, Number(it.q) || 1) }; }),
      who: String(o.who || '').slice(0, 20), memo: String(o.memo || '').slice(0, 120),
      st: ['waiting', 'called', 'done', 'cancel'].indexOf(o.st) >= 0 ? o.st : 'waiting',
      c: Number(o.c) || Date.now(), u: Number(o.u) || Date.now(),
      ca: Number(o.ca) || 0, da: Number(o.da) || 0
    };
  }

  /* 두 기기에서 같은 번호가 나왔을 때 뒤에 온 주문을 다음 번호로 */
  function dedupeNumbers() {
    var live = state.orders.filter(function (o) { return o.st === 'waiting' || o.st === 'called'; })
      .sort(function (a, b) { return a.c - b.c; });
    var seen = {}, fixed = false, maxNo = 0;
    state.orders.forEach(function (o) { if (o.no > maxNo) maxNo = o.no; });
    live.forEach(function (o) {
      if (seen[o.no]) {
        maxNo = Math.max(maxNo, state.nextNo - 1) + 1;
        o.no = maxNo; o.u = Date.now(); state.nextNo = maxNo + 1; fixed = true;
      }
      seen[o.no] = 1;
    });
    return fixed;
  }

  /* ── Supabase Realtime (다른 기기) ───────────────────── */
  function cloudConnect() {
    if (!window.CAFE_CLOUD) { setSyncUI(); return; }
    var C = window.CAFE_CLOUD;
    var now = Date.now();
    if (sync.tryAt && now - sync.tryAt < 4000) return;   /* 잦은 재연결 방지 */
    sync.tryAt = now;
    try { if (sync.ws) { sync.ws.onclose = null; sync.ws.close(); } } catch (e) {}
    sync.joined = false;
    sync.topic = 'realtime:cafe-' + roomName();
    var url = C.url.replace(/^https/, 'wss') + '/realtime/v1/websocket?apikey=' + encodeURIComponent(C.key) + '&vsn=1.0.0';
    var ws;
    try { ws = new WebSocket(url); } catch (e) { setSyncUI(); return; }
    sync.ws = ws;

    ws.onopen = function () {
      sync.retry = 0;
      ws.send(JSON.stringify({
        topic: sync.topic, event: 'phx_join',
        payload: { config: { broadcast: { ack: false, self: false }, presence: { key: '' }, private: false } },
        ref: String(++sync.ref)
      }));
      clearInterval(sync.hb);
      sync.hb = setInterval(function () {
        if (ws.readyState === 1) ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++sync.ref) }));
      }, 20000);
    };

    ws.onmessage = function (ev) {
      var m;
      try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.event === 'phx_reply' && m.payload && m.payload.status === 'ok' && !sync.joined) {
        sync.joined = true;
        setSyncUI();
        wsSend('hello', { from: DEVICE });
        return;
      }
      if (m.event === 'broadcast' && m.payload && m.payload.type) {
        sync.last = Date.now();
        handleRemote({ from: m.payload.payload && m.payload.payload.from, type: m.payload.type, payload: m.payload.payload });
      }
    };

    ws.onclose = function () {
      sync.joined = false;
      clearInterval(sync.hb);
      setSyncUI();
      sync.retry = Math.min(sync.retry + 1, 6);
      setTimeout(cloudConnect, Math.min(1500 * sync.retry, 12000));
    };
    ws.onerror = function () { /* onclose 가 다시 연결합니다 */ };
  }

  /* 연결 감시 — 화면이 보이는 동안 끊긴 채로 남지 않게 */
  function revive() {
    if (!window.CAFE_CLOUD || sync.joined) return;
    if (document.visibilityState && document.visibilityState !== 'visible') return;
    try { if (sync.ws) { sync.ws.onclose = null; sync.ws.close(); } } catch (e) {}
    cloudConnect();
  }
  setInterval(revive, 30000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) revive(); });

  function localChannel() {
    if (!('BroadcastChannel' in window)) { setSyncUI(); return; }
    try {
      sync.bc = new BroadcastChannel('cafe-' + roomName());
      sync.bc.onmessage = function (ev) {
        var d = ev.data;
        if (d && d.__cafe && d.msg) handleRemote(d.msg);
      };
    } catch (e) { sync.bc = null; }
  }

  /* ─────────────────────────────────────────────────────
     화면
     ───────────────────────────────────────────────────── */
  function emojiFor(m) { return m.emo || EMO[m.cat] || '☕'; }

  function renderTop() {
    $('#cafeName').textContent = state.cafe;
    $('#cafeSub').textContent = state.sub || '';
    $('#dispName').textContent = state.cafe;
    $('#dispSub').textContent = (state.sub ? state.sub + ' · ' : '') + 'ORDER & PICKUP';
    var live = state.orders.filter(function (o) { return o.st === 'waiting' || o.st === 'called'; }).length;
    $('#statOrders').textContent = live;
    $('#statNext').textContent = pad(state.nextNo);
    var n = $('#tabOrderN');
    if (live > 0) { n.hidden = false; n.textContent = live; } else { n.hidden = true; }
    document.title = state.cafe + ' · 주문 & 픽업';
  }

  function renderChips() {
    var box = $('#catChips');
    var cats = ['전체'].concat(state.cats || []);
    box.innerHTML = cats.map(function (c) {
      return '<button class="chip' + (ui.cat === c ? ' on' : '') + '" type="button" data-cat="' + esc(c) + '">' + esc(c) + '</button>';
    }).join('');
  }

  function qtyOf(menuId) {
    return cart.filter(function (c) { return c.mid === menuId; }).reduce(function (s, c) { return s + c.q; }, 0);
  }

  function renderMenu() {
    var grid = $('#menuGrid');
    var list = state.menu.filter(function (m) { return ui.cat === '전체' || m.cat === ui.cat; });
    $('#menuCount').textContent = state.menu.length ? '(' + state.menu.length + ')' : '';
    $('#menuEmpty').hidden = list.length !== 0;
    grid.innerHTML = list.map(function (m) {
      var q = qtyOf(m.id);
      var img = m.img
        ? '<img src="' + m.img + '" alt="' + esc(m.nm) + '" loading="lazy">'
        : '<span class="emo" aria-hidden="true">' + esc(emojiFor(m)) + '</span>';
      var opts = m.opts.length
        ? '<span class="opts">' + m.opts.map(function (o) {
            return '<button class="opt-btn" type="button" data-add="' + m.id + '" data-opt="' + o + '">' + o + '<span class="plus">+</span></button>';
          }).join('') + '</span>'
        : '<button class="opt-btn" type="button" data-add="' + m.id + '" data-opt="" style="margin-top:7px">담기 <span class="plus">+</span></button>';
      return '' +
        '<div class="mcard' + (m.sold ? ' sold' : '') + (m.opts.length ? '' : ' plain') + '" data-card="' + m.id + '">' +
          '<div class="ph">' + img +
            (m.sold ? '<span class="badge-sold">SOLD OUT</span>' : '') +
            (q ? '<span class="qty-pill">' + q + '</span>' : '') +
          '</div>' +
          '<div class="body">' +
            '<div class="nm">' + esc(m.nm) + '</div>' +
            '<div class="ct">' + esc(m.cat) + (m.sold ? ' · 품절' : '') + '</div>' +
            opts +
          '</div>' +
        '</div>';
    }).join('');
  }

  function itemsText(o) {
    return o.items.map(function (it) {
      return (it.opt ? it.opt + ' ' : '') + it.nm + (it.q > 1 ? ' ×' + it.q : '');
    }).join(' · ');
  }

  function orderCard(o, mode) {
    var acts = mode === 'waiting'
      ? '<button class="btn gold" type="button" data-call="' + o.id + '">📣 픽업 호출</button>' +
        '<button class="btn danger" type="button" data-cancel="' + o.id + '">취소</button>'
      : '<button class="btn green" type="button" data-done="' + o.id + '">✅ 픽업 완료</button>' +
        '<button class="btn" type="button" data-undo="' + o.id + '">↩️ 준비 중</button>';
    return '' +
      '<div class="ocard ' + mode + '">' +
        '<div class="top">' +
          '<div class="ono">' + pad(o.no) + '</div>' +
          '<div class="who">' +
            '<div class="nm">' + (o.who ? esc(o.who) : '이름 없음') + '</div>' +
            '<div class="tm">' + (mode === 'called' ? '호출 ' + ago(o.ca || o.u) : ago(o.c)) + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="items">' + esc(itemsText(o)) + '</div>' +
        (o.memo ? '<div class="memo">📝 ' + esc(o.memo) + '</div>' : '') +
        '<div class="acts">' + acts + '</div>' +
      '</div>';
  }

  function renderBoard() {
    var waiting = state.orders.filter(function (o) { return o.st === 'waiting'; }).sort(function (a, b) { return a.c - b.c; });
    var called = state.orders.filter(function (o) { return o.st === 'called'; }).sort(function (a, b) { return (a.ca || a.u) - (b.ca || b.u); });
    var done = state.orders.filter(function (o) { return o.st === 'done'; }).sort(function (a, b) { return (b.da || b.u) - (a.da || a.u); });

    $('#waitN').textContent = waiting.length;
    $('#callN').textContent = called.length;
    $('#doneN').textContent = done.length;

    $('#waitList').innerHTML = waiting.length
      ? waiting.map(function (o) { return orderCard(o, 'waiting'); }).join('')
      : '<p class="empty">준비할 주문이 없습니다.</p>';
    $('#callList').innerHTML = called.length
      ? called.map(function (o) { return orderCard(o, 'called'); }).join('')
      : '<p class="empty">아직 호출한 주문이 없습니다.</p>';

    $('#doneBox').hidden = !ui.showDone;
    $('#doneList').innerHTML = done.length
      ? done.slice(0, 12).map(function (o) {
          return '<div class="donerow">' +
            '<span class="no">' + pad(o.no) + '</span>' +
            '<span class="it">' + esc(itemsText(o)) + '</span>' +
            '<span>' + (o.da ? fmtTime(o.da) : '') + '</span>' +
            '<button class="btn xs" type="button" data-undo="' + o.id + '" title="준비 중으로 되돌리기">↩️</button>' +
          '</div>';
        }).join('')
      : '<p class="empty">완료된 주문이 없습니다.</p>';
  }

  var lastCalled = 0;
  function renderDisplay() {
    var called = state.orders.filter(function (o) { return o.st === 'called'; }).sort(function (a, b) { return (a.ca || a.u) - (b.ca || b.u); });
    var waiting = state.orders.filter(function (o) { return o.st === 'waiting'; }).sort(function (a, b) { return a.c - b.c; });
    $('#dispCallN').textContent = called.length;
    $('#dispWaitN').textContent = waiting.length;

    var area = $('#callArea');
    if (!called.length) {
      area.className = 'call-area';
      area.innerHTML = '<div class="call-none"><span class="big" aria-hidden="true">☕</span>' +
        '<span class="t">주문하신 음료를 정성껏 준비하고 있습니다</span></div>';
    } else {
      var show = called.slice(-4);
      area.className = 'call-area n' + show.length;
      area.innerHTML = show.map(function (o) {
        var fresh = (o.ca || 0) > lastCalled;
        return '<div class="call-card' + (fresh ? ' blink' : '') + '">' +
          '<div class="no">' + pad(o.no) + '</div>' +
          '<div class="items">' + esc(itemsText(o)) + '</div>' +
          (o.who ? '<div class="who">' + esc(o.who) + ' 님</div>' : '') +
        '</div>';
      }).join('');
      if (called.length > show.length) {
        area.insertAdjacentHTML('beforeend', '<div class="call-card"><div class="items">이전 호출 ' + (called.length - show.length) + '건</div></div>');
      }
    }

    var q = $('#queueList');
    q.innerHTML = waiting.length
      ? waiting.map(function (o) {
          return '<div class="qrow"><span class="no">' + pad(o.no) + '</span><span class="it">' + esc(itemsText(o)) + '</span></div>';
        }).join('')
      : '<div class="queue-empty">준비 중인 주문이 없습니다</div>';

    /* 새로 불린 번호가 있으면 알림음 */
    var maxCa = called.reduce(function (mx, o) { return Math.max(mx, o.ca || 0); }, 0);
    if (maxCa > lastCalled) {
      if (document.body.classList.contains('display')) ding();
      lastCalled = maxCa;
    }
  }

  function renderAdmin() {
    var box = $('#adminList');
    $('#adminCount').textContent = state.menu.length ? '(' + state.menu.length + ')' : '';
    $('#adminEmpty').hidden = state.menu.length !== 0;
    box.innerHTML = state.menu.map(function (m, i) {
      var thumb = m.img ? '<img src="' + m.img + '" alt="" loading="lazy">' : esc(emojiFor(m));
      return '<div class="mrow">' +
        '<div class="thumb">' + thumb + '</div>' +
        '<div class="meta">' +
          '<div class="nm">' + esc(m.nm) + (m.sold ? '<span class="sold-tag">품절</span>' : '') + '</div>' +
          '<div class="dt">' + esc(m.cat) + (m.opts.length ? ' · ' + m.opts.join('/') : ' · 옵션 없음') + '</div>' +
        '</div>' +
        '<div class="acts">' +
          '<button class="icon-btn" type="button" data-mv="' + m.id + '" data-dir="-1" title="위로" ' + (i === 0 ? 'disabled' : '') + '>↑</button>' +
          '<button class="icon-btn" type="button" data-mv="' + m.id + '" data-dir="1" title="아래로" ' + (i === state.menu.length - 1 ? 'disabled' : '') + '>↓</button>' +
          '<div class="switch' + (m.sold ? ' on' : '') + '" role="switch" tabindex="0" aria-checked="' + (m.sold ? 'true' : 'false') + '" ' +
            'data-sold="' + m.id + '" title="품절 처리/해제"></div>' +
          '<button class="icon-btn" type="button" data-edit="' + m.id + '" title="수정">✏️</button>' +
          '<button class="icon-btn" type="button" data-del="' + m.id + '" title="삭제">🗑️</button>' +
        '</div>' +
      '</div>';
    }).join('');

    var sel = $('#selCat');
    var opts = state.cats.map(function (c) {
      return '<option value="' + esc(c) + '">' + esc(c) + '</option>';
    }).join('');
    if (sel.innerHTML !== opts) sel.innerHTML = opts;

    if (document.activeElement !== $('#inpCafe')) $('#inpCafe').value = state.cafe;
    if (document.activeElement !== $('#inpSub')) $('#inpSub').value = state.sub || '';
    if (document.activeElement !== $('#inpRoom')) $('#inpRoom').value = state.settings.room || 'cpc-cafe';
    var s1 = $('#btnSound2');
    s1.textContent = state.settings.sound ? '🔔 소리 켜짐' : '🔕 소리 꺼짐';
    var s2 = $('#btnSound');
    s2.innerHTML = state.settings.sound ? '🔔 <span>소리 켜짐</span>' : '🔕 <span>소리 꺼짐</span>';
    s2.setAttribute('aria-pressed', state.settings.sound ? 'true' : 'false');
  }

  function renderCart() {
    var n = cart.reduce(function (s, c) { return s + c.q; }, 0);
    var bar = $('#cartbar');
    bar.hidden = n === 0 || ui.view !== 'order' || document.body.classList.contains('display');
    $('#cartN').textContent = n;
    var names = cart.map(function (c) { return c.nm; });
    var uniq = names.filter(function (v, i) { return names.indexOf(v) === i; });
    $('#cartTxt').innerHTML = n ? esc(uniq.slice(0, 2).join(', ') + (uniq.length > 2 ? ' 외 ' + (uniq.length - 2) + '개' : '')) +
      '<small>' + n + '잔 담김</small>' : '장바구니<small>메뉴를 눌러 담아 주세요</small>';
  }

  function renderAll() {
    renderTop(); renderChips(); renderMenu(); renderBoard(); renderAdmin(); renderCart(); renderDisplay();
  }

  /* ─────────────────────────────────────────────────────
     장바구니 · 주문
     ───────────────────────────────────────────────────── */
  function addToCart(mid, opt) {
    var m = state.menu.filter(function (x) { return x.id === mid; })[0];
    if (!m) return;
    if (m.sold) { toast('지금은 품절된 메뉴입니다.'); return; }
    var key = mid + '|' + opt;
    var line = cart.filter(function (c) { return c.key === key; })[0];
    if (line) line.q++;
    else cart.push({ key: key, mid: mid, nm: m.nm, opt: opt || '', q: 1 });
    renderMenu(); renderCart();
    ding2();
  }

  function ding2() {
    if (!state.settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      var t0 = actx.currentTime;
      var o = actx.createOscillator(), g = actx.createGain();
      o.type = 'sine'; o.frequency.value = 660;
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(0.07, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.16);
      o.connect(g); g.connect(actx.destination); o.start(t0); o.stop(t0 + 0.2);
    } catch (e) {}
  }

  function openSheet(html) {
    var host = $('#sheetHost');
    host.innerHTML = '<div class="scrim"><div class="sheet" role="dialog" aria-modal="true">' + html + '</div></div>';
    var scrim = host.firstChild;
    scrim.addEventListener('click', function (e) { if (e.target === scrim) closeSheet(); });
    return scrim;
  }
  function closeSheet() { $('#sheetHost').innerHTML = ''; }

  function cartHTML() {
    if (!cart.length) return '<p class="empty">장바구니가 비었습니다.</p>';
    return '<div class="lines">' + cart.map(function (c, i) {
      return '<div class="line">' +
        '<div class="nm">' + esc(c.nm) + (c.opt ? ' <small>' + esc(c.opt) + '</small>' : '') + '</div>' +
        '<div class="stepper">' +
          '<button type="button" data-q="' + i + '" data-d="-1" aria-label="줄이기">−</button>' +
          '<span class="q">' + c.q + '</span>' +
          '<button type="button" data-q="' + i + '" data-d="1" aria-label="늘리기">+</button>' +
        '</div>' +
      '</div>';
    }).join('') + '</div>';
  }

  function openCart() {
    openSheet('<h3>🧺 장바구니</h3><p class="lead">수량을 고친 뒤 주문 넣기를 눌러 주세요.</p>' +
      '<div id="cartBody">' + cartHTML() + '</div>' +
      '<div class="btn-row"><button class="btn primary" type="button" id="sheetOrder">주문 넣기</button>' +
      '<button class="btn ghost" type="button" id="sheetClose">닫기</button></div>');
    bindCartSheet();
    $('#sheetOrder').addEventListener('click', function () { closeSheet(); openOrder(); });
    $('#sheetClose').addEventListener('click', closeSheet);
  }

  function openOrder() {
    if (!cart.length) { toast('먼저 메뉴를 담아 주세요.'); return; }
    openSheet('<h3>📝 주문 확인</h3><p class="lead">주문 넣기를 누르면 대기 번호가 발급되고 픽업 모니터에 바로 뜹니다.</p>' +
      '<div id="cartBody">' + cartHTML() + '</div>' +
      '<label class="field"><span>이름 (선택)</span><input class="inp" type="text" inputmode="text" id="inpWho" placeholder="예: 김 집사" maxlength="20" autocomplete="off"></label>' +
      '<label class="field"><span>요청사항 (선택)</span><input class="inp" type="text" inputmode="text" id="inpMemo" placeholder="예: 얼음 적게, 시럽 빼고" maxlength="120" autocomplete="off"></label>' +
      '<div class="btn-row"><button class="btn primary" type="button" id="sheetSubmit">주문 넣기 (번호 발급)</button>' +
      '<button class="btn ghost" type="button" id="sheetClose">닫기</button></div>');
    bindCartSheet();
    $('#sheetSubmit').addEventListener('click', submitOrder);
    $('#sheetClose').addEventListener('click', closeSheet);
    setTimeout(function () { var w = $('#inpWho'); if (w) w.focus(); }, 60);
  }

  function bindCartSheet() {
    $('#sheetHost').querySelectorAll('[data-q]').forEach(function (b) {
      b.addEventListener('click', function () {
        var i = Number(b.getAttribute('data-q')), d = Number(b.getAttribute('data-d'));
        cart[i].q += d;
        if (cart[i].q <= 0) cart.splice(i, 1);
        renderMenu(); renderCart();
        if (!cart.length) { closeSheet(); return; }
        var body = $('#cartBody');
        if (body) { body.innerHTML = cartHTML(); bindCartSheet(); }
      });
    });
  }

  function submitOrder() {
    if (!cart.length) return;
    var who = ($('#inpWho') && $('#inpWho').value || '').trim();
    var memo = ($('#inpMemo') && $('#inpMemo').value || '').trim();
    var no = state.nextNo || 1;
    var order = {
      id: uid(), no: no, dayKey: todayKey(),
      items: cart.map(function (c) { return { nm: c.nm, opt: c.opt, q: c.q }; }),
      who: who, memo: memo, st: 'waiting',
      c: Date.now(), u: Date.now(), ca: 0, da: 0
    };
    state.nextNo = no + 1;
    state.orders.push(order);
    cart = [];
    save();
    closeSheet();
    renderAll();
    sendOrders();
    toast(pad(no) + '번 주문이 접수되었습니다', 'ok');
  }

  function findOrder(id) { return state.orders.filter(function (o) { return o.id === id; })[0]; }

  function callPickup(id) {
    var o = findOrder(id); if (!o) return;
    o.st = 'called'; o.ca = Date.now(); o.u = Date.now();
    save(); renderAll(); sendOrders();
    toast(pad(o.no) + '번 픽업 호출');
  }
  function markDone(id) {
    var o = findOrder(id); if (!o) return;
    o.st = 'done'; o.da = Date.now(); o.u = Date.now();
    save(); renderAll(); sendOrders();
  }
  function backToWaiting(id) {
    var o = findOrder(id); if (!o) return;
    o.st = 'waiting'; o.ca = 0; o.da = 0; o.u = Date.now();
    save(); renderAll(); sendOrders();
  }
  function cancelOrder(id) {
    var o = findOrder(id); if (!o) return;
    o.st = 'cancel'; o.u = Date.now();
    save(); renderAll(); sendOrders();
    toast(pad(o.no) + '번 주문을 취소했습니다');
  }

  function resetDay() {
    if (!confirm('일일 번호를 초기화할까요?\n완료·취소된 주문이 지워지고 다음 번호가 01로 돌아갑니다. (준비 중·호출된 주문은 남습니다)')) return;
    state.orders = state.orders.filter(function (o) { return o.st === 'waiting' || o.st === 'called'; });
    state.nextNo = 1;
    state.orders.forEach(function (o) { if (o.no >= state.nextNo) state.nextNo = o.no + 1; });
    state.dayKey = todayKey();
    save(); renderAll(); sendOrders();
    toast('번호를 ' + pad(state.nextNo) + '번부터 다시 시작합니다', 'ok');
  }

  function clearOrders() {
    if (!confirm('주문을 모두 지울까요? 되돌릴 수 없습니다.')) return;
    state.orders = [];
    state.nextNo = 1;
    save(); renderAll(); sendOrders();
    toast('주문을 모두 지웠습니다', 'ok');
  }

  /* ─────────────────────────────────────────────────────
     메뉴 관리
     ───────────────────────────────────────────────────── */
  function menuTouch() { state.menuAt = Date.now(); }

  function addMenu() {
    var nm = ($('#inpName').value || '').trim();
    if (!nm) { toast('메뉴 이름을 적어 주세요.', 'warn'); $('#inpName').focus(); return; }
    var newCat = ($('#inpNewCat').value || '').trim();
    if (newCat && state.cats.indexOf(newCat) < 0) { state.cats.push(newCat); }
    var cat = newCat || $('#selCat').value || state.cats[0] || '커피';
    var opts = ($('#selOpt').value || '').split(',').filter(Boolean);
    var m = {
      id: uid(), nm: nm, cat: cat, opts: opts, emo: EMO[cat] || '☕',
      img: ui.addImg || '', imgId: ui.addImg ? uid() : '', sold: false
    };
    state.menu.push(m);
    menuTouch();
    ui.addImg = null;
    $('#inpName').value = ''; $('#inpNewCat').value = '';
    paintAddPreview();
    save(); renderAll(); sendMenu();
    if (m.imgId) sendImages([m.imgId]);
    toast('"' + nm + '" 메뉴를 등록했습니다', 'ok');
  }

  function paintAddPreview() {
    var p = $('#addPreview');
    if (ui.addImg) p.innerHTML = '<img src="' + ui.addImg + '" alt="메뉴 사진 미리보기">';
    else p.innerHTML = '<span class="big" aria-hidden="true">📷</span><span>사진 찍기 / 올리기</span>';
  }

  function toggleSold(id) {
    var m = state.menu.filter(function (x) { return x.id === id; })[0];
    if (!m) return;
    m.sold = !m.sold;
    menuTouch(); save(); renderAll(); sendMenu();
    toast(m.nm + (m.sold ? ' — 품절로 바꿨습니다' : ' — 다시 판매합니다'));
  }

  function moveMenu(id, dir) {
    var i = state.menu.findIndex(function (x) { return x.id === id; });
    var j = i + dir;
    if (i < 0 || j < 0 || j >= state.menu.length) return;
    var tmp = state.menu[i]; state.menu[i] = state.menu[j]; state.menu[j] = tmp;
    menuTouch(); save(); renderAdmin(); renderMenu(); sendMenu();
  }

  function editMenu(id) {
    var m = state.menu.filter(function (x) { return x.id === id; })[0];
    if (!m) return;
    openSheet('<h3>✏️ 메뉴 수정</h3><p class="lead">사진·이름·카테고리·옵션을 고칠 수 있습니다.</p>' +
      '<div class="preview" id="edPreview" role="button" tabindex="0">' +
        (m.img ? '<img src="' + m.img + '" alt="">' : '<span class="big">' + esc(emojiFor(m)) + '</span><span>사진 바꾸기</span>') +
      '</div>' +
      '<label class="field" style="margin-top:10px"><span>메뉴 이름</span><input class="inp" type="text" inputmode="text" id="edName" value="' + esc(m.nm) + '" maxlength="24"></label>' +
      '<div class="row2">' +
        '<label class="field"><span>카테고리</span><select class="inp" id="edCat">' +
          state.cats.map(function (c) { return '<option' + (c === m.cat ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') +
        '</select></label>' +
        '<label class="field"><span>옵션</span><select class="inp" id="edOpt">' +
          ['HOT,ICE|HOT · ICE', 'ICE|ICE 만', 'HOT|HOT 만', '|옵션 없음'].map(function (o) {
            var v = o.split('|');
            return '<option value="' + v[0] + '"' + (m.opts.join(',') === v[0] ? ' selected' : '') + '>' + v[1] + '</option>';
          }).join('') +
        '</select></label>' +
      '</div>' +
      '<div class="btn-row"><button class="btn primary" type="button" id="edSave">저장</button>' +
      '<button class="btn ghost" type="button" id="edClose">닫기</button></div>' +
      '<input type="file" id="edFile" accept="image/*" hidden>');

    var newImg = m.img;
    var prev = $('#edPreview');
    var file = $('#edFile');
    function pick() { file.click(); }
    prev.addEventListener('click', pick);
    prev.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    file.addEventListener('change', function () {
      if (!file.files || !file.files[0]) return;
      compress(file.files[0]).then(function (data) {
        newImg = data;
        prev.innerHTML = '<img src="' + data + '" alt="">';
      }).catch(function () { toast('사진을 읽지 못했습니다.', 'warn'); });
    });
    $('#edClose').addEventListener('click', closeSheet);
    $('#edSave').addEventListener('click', function () {
      var nm = ($('#edName').value || '').trim();
      if (!nm) { toast('메뉴 이름을 적어 주세요.', 'warn'); return; }
      m.nm = nm;
      m.cat = $('#edCat').value || m.cat;
      m.opts = ($('#edOpt').value || '').split(',').filter(Boolean);
      if (newImg !== m.img) { m.img = newImg; m.imgId = newImg ? uid() : ''; }
      menuTouch(); save(); closeSheet(); renderAll(); sendMenu();
      if (m.imgId) sendImages([m.imgId]);
      toast('수정했습니다', 'ok');
    });
  }

  function deleteMenu(id) {
    var m = state.menu.filter(function (x) { return x.id === id; })[0];
    if (!m) return;
    if (!confirm('"' + m.nm + '" 메뉴를 삭제할까요?')) return;
    state.menu = state.menu.filter(function (x) { return x.id !== id; });
    menuTouch(); save(); renderAll(); sendMenu();
    toast('삭제했습니다');
  }

  function compress(file) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onload = function () {
        var im = new Image();
        im.onload = function () {
          var max = 420;
          var w = im.width, h = im.height;
          var s = Math.min(1, max / Math.max(w, h));
          w = Math.max(1, Math.round(w * s)); h = Math.max(1, Math.round(h * s));
          var c = document.createElement('canvas');
          c.width = w; c.height = h;
          var ctx = c.getContext('2d');
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
          ctx.drawImage(im, 0, 0, w, h);
          try { res(c.toDataURL('image/jpeg', 0.72)); } catch (e) { rej(e); }
        };
        im.onerror = rej;
        im.src = fr.result;
      };
      fr.onerror = rej;
      fr.readAsDataURL(file);
    });
  }

  function exportJson() {
    var data = {
      앱: '교회 카페 주문·픽업', 내보낸때: new Date().toISOString(),
      cafe: state.cafe, sub: state.sub, cats: state.cats, menu: state.menu,
      settings: { sound: state.settings.sound, room: state.settings.room }
    };
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '카페_메뉴_백업_' + todayKey().replace(/-/g, '') + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    toast('메뉴 백업 파일을 내려받았습니다', 'ok');
  }

  function importJson(file) {
    var fr = new FileReader();
    fr.onload = function () {
      try {
        var d = JSON.parse(fr.result);
        if (!d || !Array.isArray(d.menu)) throw new Error('menu');
        state.menu = d.menu.map(function (m) {
          return {
            id: uid(), nm: String(m.nm || m.name || '메뉴').slice(0, 24),
            cat: String(m.cat || (d.cats && d.cats[0]) || '커피'),
            opts: Array.isArray(m.opts) ? m.opts : [],
            emo: m.emo || '☕',
            img: typeof m.img === 'string' && m.img.indexOf('data:image') === 0 ? m.img : '',
            imgId: m.img ? uid() : '', sold: !!m.sold
          };
        });
        if (Array.isArray(d.cats) && d.cats.length) state.cats = d.cats;
        if (d.cafe) state.cafe = String(d.cafe);
        if (typeof d.sub === 'string') state.sub = d.sub;
        menuTouch(); save(); renderAll(); sendMenu(); sendCafe();
        toast('메뉴 ' + state.menu.length + '개를 가져왔습니다', 'ok');
      } catch (e) { toast('파일을 읽지 못했습니다. 이 앱에서 내보낸 JSON인지 확인해 주세요.', 'warn'); }
    };
    fr.readAsText(file);
  }

  /* ─────────────────────────────────────────────────────
     화면 전환
     ───────────────────────────────────────────────────── */
  function setView(v) {
    ui.view = v;
    document.body.classList.toggle('display', v === 'display');
    $('#view-order').hidden = v !== 'order';
    $('#view-menu').hidden = v !== 'menu';
    $('#cartbar').hidden = v !== 'order' || !cart.length;
    document.querySelectorAll('.tab').forEach(function (t) {
      var on = t.getAttribute('data-view') === v;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    try {
      var u = new URL(location.href);
      if (v === 'display') u.searchParams.set('mode', 'display');
      else u.searchParams.delete('mode');
      history.replaceState(null, '', u.pathname + (u.search ? u.search : '') + u.hash);
    } catch (e) {}
    if (v === 'display') {
      lastCalled = Math.max.apply(null, [0].concat(state.orders.filter(function (o) { return o.st === 'called'; }).map(function (o) { return o.ca || 0; })));
      renderDisplay();
    }
    if (v === 'menu') renderAdmin();
    window.scrollTo(0, 0);
  }

  function toggleFull() {
    var d = document;
    if (!d.fullscreenElement && !d.webkitFullscreenElement) {
      var r = d.documentElement;
      (r.requestFullscreen || r.webkitRequestFullscreen || function () {}).call(r);
    } else {
      (d.exitFullscreen || d.webkitExitFullscreen || function () {}).call(d);
    }
  }

  function tickClock() {
    var d = new Date();
    var h = d.getHours(), m = pad(d.getMinutes());
    var hh = h > 12 ? h - 12 : (h === 0 ? 12 : h);
    $('#dispClock').textContent = (h < 12 ? '오전 ' : '오후 ') + hh + ':' + m;
  }

  /* ─────────────────────────────────────────────────────
     이벤트 연결
     ───────────────────────────────────────────────────── */
  function bind() {
    document.querySelectorAll('.tab').forEach(function (t) {
      t.addEventListener('click', function () { setView(t.getAttribute('data-view')); });
    });

    $('#catChips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-cat]');
      if (!b) return;
      ui.cat = b.getAttribute('data-cat');
      renderChips(); renderMenu();
    });

    $('#menuGrid').addEventListener('click', function (e) {
      var b = e.target.closest('[data-add]');
      if (b) { addToCart(b.getAttribute('data-add'), b.getAttribute('data-opt') || ''); return; }
      var card = e.target.closest('[data-card]');
      if (card) {
        var m = state.menu.filter(function (x) { return x.id === card.getAttribute('data-card'); })[0];
        if (m && !m.opts.length) addToCart(m.id, '');
      }
    });

    $('#btnCartOpen').addEventListener('click', openCart);
    $('#btnOrder').addEventListener('click', openOrder);
    $('#btnShowDone').addEventListener('click', function () { ui.showDone = !ui.showDone; renderBoard(); });
    $('#btnResetDay').addEventListener('click', resetDay);

    document.addEventListener('click', function (e) {
      var t = e.target.closest('[data-call],[data-done],[data-undo],[data-cancel]');
      if (!t) return;
      if (t.hasAttribute('data-call')) callPickup(t.getAttribute('data-call'));
      else if (t.hasAttribute('data-done')) markDone(t.getAttribute('data-done'));
      else if (t.hasAttribute('data-undo')) backToWaiting(t.getAttribute('data-undo'));
      else if (t.hasAttribute('data-cancel')) {
        var id = t.getAttribute('data-cancel');
        if (confirm('이 주문을 취소할까요?')) cancelOrder(id);
      }
    });

    /* 메뉴 관리 */
    $('#btnAddMenu').addEventListener('click', addMenu);
    $('#btnPickImg').addEventListener('click', function () { $('#fileImg').click(); });
    $('#addPreview').addEventListener('click', function () { $('#fileImg').click(); });
    $('#btnClearImg').addEventListener('click', function () { ui.addImg = null; paintAddPreview(); });
    $('#fileImg').addEventListener('change', function () {
      var f = this.files && this.files[0];
      if (!f) return;
      compress(f).then(function (d) { ui.addImg = d; paintAddPreview(); })
        .catch(function () { toast('사진을 읽지 못했습니다.', 'warn'); });
      this.value = '';
    });

    $('#adminList').addEventListener('click', function (e) {
      var s = e.target.closest('[data-sold]');
      if (s) { toggleSold(s.getAttribute('data-sold')); return; }
      var ed = e.target.closest('[data-edit]');
      if (ed) { editMenu(ed.getAttribute('data-edit')); return; }
      var dl = e.target.closest('[data-del]');
      if (dl) { deleteMenu(dl.getAttribute('data-del')); return; }
      var mv = e.target.closest('[data-mv]');
      if (mv) { moveMenu(mv.getAttribute('data-mv'), Number(mv.getAttribute('data-dir'))); }
    });
    $('#adminList').addEventListener('keydown', function (e) {
      var s = e.target.closest('[data-sold]');
      if (s && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggleSold(s.getAttribute('data-sold')); }
    });

    $('#btnSaveCafe').addEventListener('click', function () {
      var cafe = ($('#inpCafe').value || '').trim() || '은혜 카페';
      var sub = ($('#inpSub').value || '').trim();
      var room = ($('#inpRoom').value || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-').slice(0, 30) || 'cpc-cafe';
      var roomChanged = room !== state.settings.room;
      state.cafe = cafe; state.sub = sub; state.settings.room = room;
      state.cafeAt = Date.now();
      save(); renderAll(); sendCafe();
      if (roomChanged) { localChannel(); cloudConnect(); }
      toast('저장했습니다' + (roomChanged ? ' · 기기 연결을 다시 맺었습니다' : ''), 'ok');
    });
    $('#btnOpenDisp').addEventListener('click', function () { setView('display'); });
    $('#btnNewWin').addEventListener('click', function () {
      var u = new URL(location.href);
      u.searchParams.set('mode', 'display');
      var w = window.open(u.toString(), 'cafe_display', 'width=1280,height=760');
      if (!w) toast('팝업이 막혔습니다. 주소 뒤에 ?mode=display 를 붙여 새 탭으로 열어 주세요.', 'warn');
    });
    $('#btnSound2').addEventListener('click', function () {
      state.settings.sound = !state.settings.sound;
      save(); renderAdmin(); renderCart();
      toast(state.settings.sound ? '알림음을 켰습니다' : '알림음을 껐습니다');
    });
    $('#btnSound').addEventListener('click', function () {
      state.settings.sound = !state.settings.sound;
      save(); renderAdmin();
      if (state.settings.sound) ding();
      toast(state.settings.sound ? '알림음을 켰습니다' : '알림음을 껐습니다');
    });

    $('#btnExport').addEventListener('click', exportJson);
    $('#btnImport').addEventListener('click', function () { $('#fileJson').click(); });
    $('#fileJson').addEventListener('change', function () {
      var f = this.files && this.files[0];
      if (f) importJson(f);
      this.value = '';
    });
    $('#btnDefaultMenu').addEventListener('click', function () {
      if (!confirm('기본 메뉴 9개로 채울까요? 지금 메뉴는 사라집니다.')) return;
      state.menu = defaultMenu(); menuTouch(); save(); renderAll(); sendMenu();
      toast('기본 메뉴로 채웠습니다', 'ok');
    });
    $('#btnClearOrders').addEventListener('click', clearOrders);

    /* 픽업 모니터 */
    $('#btnFull').addEventListener('click', toggleFull);
    $('#btnStaff').addEventListener('click', function () { setView('order'); });

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) { tickClock(); renderBoard(); }
    });
  }

  /* ─────────────────────────────────────────────────────
     시작
     ───────────────────────────────────────────────────── */
  function boot() {
    load();
    bind();
    paintAddPreview();
    renderAll();

    localChannel();
    setSyncUI();
    if (window.CAFE_CLOUD) cloudConnect();

    /* 방문자 배지 (portal-nav.js) */
    function paintVisits(d) {
      if (!d || (d.today_visits == null && d.total_visits == null)) return;
      var b = $('#visitBadge'); if (!b) return;
      b.hidden = false;
      $('#visitToday').textContent = d.today_visits == null ? '–' : Number(d.today_visits).toLocaleString('ko-KR');
      $('#visitTotal').textContent = d.total_visits == null ? '–' : Number(d.total_visits).toLocaleString('ko-KR');
    }
    window.addEventListener('hm:visit-stats', function (e) { paintVisits(e && e.detail); });
    if (window.__hmAppVisitStats) paintVisits(window.__hmAppVisitStats);

    /* URL: ?mode=display  ?room=이름 */
    try {
      var sp = new URLSearchParams(location.search);
      if (sp.get('room')) {
        var r = sp.get('room').toLowerCase().replace(/[^a-z0-9_-]/g, '-').slice(0, 30);
        if (r && r !== state.settings.room) {
          state.settings.room = r; save();
          localChannel(); cloudConnect();
        }
      }
      if (sp.get('mode') === 'display') setView('display');
      else setView('order');
    } catch (e) { setView('order'); }

    tickClock();
    setInterval(tickClock, 15000);
    setInterval(function () { if (ui.view === 'order') renderBoard(); }, 20000);

    /* 같은 브라우저의 다른 창/탭에서 바뀐 내용 (픽업 모니터 창 등) */
    window.addEventListener('storage', function (e) {
      if (e.key !== LS || !e.newValue) return;
      try {
        state = normalize(JSON.parse(e.newValue));
        pruneOrders();
        renderAll();
      } catch (err) {}
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
