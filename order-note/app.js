/* ==========================================================================
   하베스터 모임 주문 노트 · Order Note  (order-note/app.js  ·  v20261221b)
   ---------------------------------------------------------------
   · 📝 주문 노트 : 사람 추가/선택 → 옵션(온도·사이즈·커스텀·메모) → 메뉴 탭
   · 📋 주문서    : 메뉴별 합계(카운터 제시용) / 사람별 보기(전달 체크) / 카톡·문자 복사
   · 📷 메뉴판 스캔: 가게별 메뉴판 사진 → Tesseract.js(kor+eng) OCR
                    (세로 칸 자동 분리 · 점선 리더 제거 · 한 줄 다중 메뉴 추출) → 편집 → 반영
   · 🛠 메뉴 관리 : 가게 추가/이름/통화/삭제 · 메뉴 추가·수정·품절·삭제 · JSON 백업/복원
   · ☕ Gaius Coffee 실시간: 성도님 폰(주문) ↔ 목사님 기기(실시간 확인)
                    BroadcastChannel + Supabase Realtime Broadcast (realtime:hm-order-gaius)
   · ?store=gaius-coffee&view=member = 성도님 주문 전용 모드
   · 저장은 이 브라우저 localStorage   · 글씨 크기 3단 · 글꼴 3종
   ========================================================================== */
(function () {
  'use strict';

  var LS_KEY = 'hm_order_note_v1';
  var FS_KEY = 'hm_order_note_fs';
  var FONT_KEY = 'hm_order_note_font';

  /* ── ☕ Gaius Coffee 실시간 동기화 설정 ───────────────────
     index.html의 window.HM_ORDER_CLOUD (공개 Supabase URL·publishable key).
     cafe 앱(CAFE_CLOUD)과 같은 방식: BroadcastChannel(같은 브라우저) +
     Supabase Realtime Broadcast WebSocket(다른 기기). 저장소에는 비밀 키 없음. */
  var CLOUD = window.HM_ORDER_CLOUD || null;
  var RT_TOPIC = (CLOUD && CLOUD.topic) || 'realtime:hm-order-gaius';
  var RT_CHANNEL = (CLOUD && CLOUD.channel) || 'hm_order_note_gaius';
  var MEMBER_LINK = 'https://heaven0115.github.io/harvestermusicmission/order-note/?store=gaius-coffee&view=member';

  var QS = (function () { try { return new URLSearchParams(window.location.search || ''); } catch (e) { return null; } })();
  var VIEW_MEMBER = !!(QS && QS.get('view') === 'member');   /* 성도님 주문 전용 모드 (?view=member) */
  var QS_STORE = QS ? String(QS.get('store') || '') : '';

  var TESS = {
    js: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.0/dist/tesseract.min.js',
    worker: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.0/dist/worker.min.js',
    core: 'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1',
    lang: 'https://tessdata.projectnaptha.com/4.0.0'
  };

  var CUSTOM_TAGS = ['디카페인', '샷 추가', '연하게', '얼음 적게', '오트밀크', '아몬드밀크', '두유', '시럽 적게', '덜 달게', '휘핑 빼기', 'To-Go', '매장'];

  /* ── 기본 프리셋 가게 ─────────────────────────────────── */
  var PRESET_DEFS = {
    /* 연말 교회 커피 대접용 — 가격 없이(0) 「☕ 무료 대접」으로 표시 */
    'gaius-coffee': {
      name: '☕ Gaius Coffee', currency: 'KRW',
      groups: [
        ['커피', [
          ['핫 아메리카노', 0], ['아이스 아메리카노', 0],
          ['핫 헤이즐럿 라떼', 0], ['아이스 헤이즐럿 라떼', 0],
          ['드립커피', 0]
        ]]
      ]
    },
    'cafe-bleu': {
      name: '☕ CAFE Bleu BAKERY', currency: 'USD',
      groups: [
        ['COFFEE', [
          ['House', 3.50], ['Americano', 4.50], ['Mix Coffee', 5.50], ['Cafe Latte', 5.50],
          ['French Vanilla Latte', 6.00], ['Hazelnut Latte', 6.00], ['Salted Caramel Latte', 6.00],
          ['Vietnamese Latte', 6.00], ['Tiramisu Latte', 6.00], ['Dutch Mocha', 6.50],
          ['Honey Oat Latte', 6.75], ['Banana Latte', 6.75]
        ]],
        ['Add-ons', [
          ['Oat Milk', 0.75], ['Double Shot', 1.00],
          ['Cold Flavored Foam (Matcha/Vanilla/Banana/Strawberry)', 1.00]
        ]],
        ['TEA', [
          ['English Breakfast', 5.50], ['Summer Peach', 5.50], ['Sencha', 5.50], ['Hibiscus', 5.50],
          ['Blood Orange', 5.50], ['Chamomile', 5.50],
          ['Honey Yuzu (꿀 유자)', 5.50], ['Honey Green Plum (꿀 매실)', 5.50],
          ['Honey Lemon Ginger (꿀 생강)', 5.50], ['Honey Jujube (꿀 대추)', 5.50]
        ]],
        ['MILK', [
          ['Matcha', 5.50], ['Dutch Chocolate', 5.50], ['Earl Grey', 5.50], ['Melon', 5.50],
          ['Banana', 5.50], ['Strawberry', 6.00], ['Strawberry Matcha', 6.50], ['Misutgaru Latte', 7.25]
        ]],
        ['COOLERS', [
          ['Mango Green Tea', 5.50], ['Summer Midnight (Lemon + Peach)', 5.50],
          ['Strawberry Mango W/ Green Tea', 5.50], ['Strawberry Lemonade', 5.50], ['Strawberry Black Tea', 5.50]
        ]]
      ]
    },
    'basic-cafe': {
      name: '☕ 기본 카페 메뉴', currency: 'USD',
      groups: [
        ['커피', [
          ['아메리카노', 5.00], ['카페라떼', 5.50], ['바닐라 라떼', 6.00], ['카라멜 마키아토', 6.00],
          ['카페 모카', 6.00], ['콜드브루', 5.50], ['카푸치노', 5.50], ['플랫화이트', 5.50],
          ['에스프레소', 4.00], ['드립커피', 4.50]
        ]],
        ['티·논커피', [
          ['말차 라떼', 6.00], ['핫초코', 5.50], ['아이스 초코', 5.50], ['차이 라떼', 6.00],
          ['유자차', 5.50], ['캐모마일', 5.00], ['얼그레이', 5.00], ['페퍼민트', 5.00],
          ['레모네이드', 5.50], ['딸기 스무디', 7.00], ['망고 스무디', 7.00]
        ]],
        ['베이커리·사이드', [
          ['크루아상', 4.50], ['아몬드 크루아상', 5.50], ['베이글+크림치즈', 5.50],
          ['블루베리 머핀', 4.50], ['스콘', 4.50], ['치즈케이크', 6.50], ['샌드위치', 9.50]
        ]]
      ]
    },
    'basic-restaurant': {
      name: '🍽️ 기본 식당 메뉴', currency: 'KRW',
      groups: [
        ['식사', [
          ['김치찌개', 12000], ['된장찌개', 12000], ['비빔밥', 13000], ['불고기덮밥', 15000],
          ['갈비탕', 18000], ['돈까스', 15000], ['제육볶음', 15000], ['물냉면', 13000], ['비빔냉면', 13000]
        ]],
        ['사이드·음료', [
          ['공기밥', 2000], ['음료', 2500]
        ]]
      ]
    }
  };
  var PRESET_ORDER = ['gaius-coffee', 'cafe-bleu', 'basic-cafe', 'basic-restaurant'];

  /* ── 상태 ─────────────────────────────────────────────── */
  var state = {
    stores: [], curStoreId: '', people: [], orders: [], recentPeople: [],
    tab: 'order', activePersonId: null,
    opts: { temp: '', size: '', tags: [], memo: '' },
    catFilter: '전체',
    sheetMode: 'group',
    outMode: false,          /* 📝 주문 노트에서 바로 품절(Sold Out) 지정하는 모드 */
    dismissedPresets: [],    /* 사용자가 지운 프리셋 가게 — 자동 병합으로 되살아나지 않게 */
    scan: { photos: [], results: [], raw: [], busy: false, applyMsg: '' },
    editId: null,
    quickAddOpen: false,     /* 📝 주문 노트의 ＋ 메뉴 추가 인라인 입력창 */
    gaiusResetAt: 0,         /* ☕ Gaius Coffee 주문 초기화 시각 — 다른 기기의 옛 주문을 걸러내는 기준 */
    importPending: null
  };

  /* ── 작은 도우미 ───────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var uidSeq = 0;
  function uid(p) {
    uidSeq++;
    return (p || 'x') + Date.now().toString(36) + uidSeq.toString(36) + Math.random().toString(36).slice(2, 4);
  }
  function fmtMoney(v, cur) {
    var n = Number(v || 0);
    if (cur === 'KRW') return '₩' + Math.round(n).toLocaleString('ko-KR');
    return '$' + (Math.round(n * 100) / 100).toFixed(2);
  }
  /* Gaius Coffee = 교회 커피 대접용 무료 프리셋 — 금액 대신 「☕ 무료 대접」으로 표시.
     다른 유료 가게의 $/₩ 표시는 건드리지 않는다. */
  var FREE_PRESET = 'gaius-coffee';
  var FREE_LABEL = '☕ 무료 대접';
  function isFreeStore(store) { return !!(store && store.preset === FREE_PRESET); }
  function itemPriceText(it, store) {
    return isFreeStore(store) ? FREE_LABEL : fmtMoney(it && it.price, store && store.currency);
  }
  function priceInputStr(price, cur) {
    if (cur === 'KRW') return String(Math.round(Number(price || 0)));
    return (Math.round(Number(price || 0) * 100) / 100).toFixed(2);
  }
  function parsePrice(v) {
    if (typeof v === 'number') return v;
    var s = String(v == null ? '' : v).replace(/[$₩,\s]/g, '').replace(/원/g, '');
    if (!s || !/^\d+(?:\.\d+)?$/.test(s)) return NaN;
    return parseFloat(s);
  }
  function hasLetter(s) { return /[A-Za-z가-힣]/.test(String(s || '')); }
  function cleanItemName(s) {
    return String(s || '')
      .replace(/\.{2,}|…+|·{2,}|•{2,}|_{2,}|~{2,}|={2,}/g, ' ')
      .replace(/(?:^|\s)\.(?:\s*\.)+(?=\s|$)/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/^[\s\-–—:;,.|•·*_~^"'`“”‘’\[\]{}<>。、ㆍ]+/, '')
      .replace(/[\s\-–—:;,|•·*_~.^"'`“”‘’\[\]{}<>。、ㆍ]+$/, '')
      .trim();
  }
  function normName(s) {
    return String(s || '').toLowerCase()
      .replace(/\s*\([^)]*\)\s*$/, '')
      .replace(/[\s\-–—_:;,.'"`~·•]/g, '')
      .trim();
  }

  /* ── 프리셋 → 스토어 ──────────────────────────────────── */
  function makePresetItems(key) {
    var def = PRESET_DEFS[key];
    var items = [];
    def.groups.forEach(function (g) {
      g[1].forEach(function (it) {
        items.push({ id: uid('i'), name: it[0], price: it[1], cat: g[0], out: false, hidden: false });
      });
    });
    return items;
  }
  function makePresetStore(key) {
    var def = PRESET_DEFS[key];
    return { id: key, name: def.name, currency: def.currency, preset: key, items: makePresetItems(key) };
  }
  function seedPresets() { return PRESET_ORDER.map(makePresetStore); }

  /* ── 저장·불러오기 ─────────────────────────────────────── */
  function sanitizeItem(it) {
    return {
      id: it && it.id ? String(it.id) : uid('i'),
      name: String((it && it.name) || '메뉴').trim().slice(0, 80),
      price: isFinite(Number(it && it.price)) ? Number(it.price) : 0,
      cat: String((it && it.cat) || '기타').trim().slice(0, 40) || '기타',
      out: !!(it && it.out),
      hidden: !!(it && it.hidden)   /* 🙈 메뉴 숨김 — 주문 노트·성도님 화면에서 안 보임 */
    };
  }
  function sanitizeStore(st) {
    return {
      id: st && st.id ? String(st.id) : uid('s'),
      name: String((st && st.name) || '이름 없는 가게').trim().slice(0, 60) || '이름 없는 가게',
      currency: st && st.currency === 'KRW' ? 'KRW' : 'USD',
      preset: st && st.preset && PRESET_DEFS[st.preset] ? st.preset : '',
      menuAt: Number(st && st.menuAt) || 0,   /* Gaius Coffee 메뉴 마지막 변경 시각 (실시간 동기화용) */
      items: Array.isArray(st && st.items) ? st.items.map(sanitizeItem) : []
    };
  }
  function sanitizeOrder(o) {
    return {
      id: o && o.id ? String(o.id) : uid('o'),
      storeId: String(o && o.storeId || ''),
      personId: String(o && o.personId || ''),
      personName: String(o && o.personName || ''),
      menuId: String(o && o.menuId || ''),
      menuName: String(o && o.menuName || ''),
      unitPrice: Number(o && o.unitPrice) || 0,
      temp: o && o.temp ? String(o.temp) : '',
      size: o && o.size ? String(o.size) : '',
      tags: Array.isArray(o && o.tags) ? o.tags.map(String) : [],
      memo: o && o.memo ? String(o.memo) : '',
      qty: Math.max(1, Math.round(Number(o && o.qty) || 1)),
      done: !!(o && o.done),
      at: Number(o && o.at) || Date.now(),
      u: Number(o && o.u) || Number(o && o.at) || Date.now()   /* 마지막 변경 시각 (실시간 병합용) */
    };
  }
  function loadState() {
    var d = null;
    try { d = JSON.parse(localStorage.getItem(LS_KEY) || 'null'); } catch (e) { d = null; }
    if (!d || !Array.isArray(d.stores) || !d.stores.length) {
      state.stores = seedPresets();
      state.curStoreId = state.stores[0].id;
      state.people = []; state.orders = []; state.recentPeople = [];
      state.dismissedPresets = [];
      state.gaiusResetAt = 0;
      save();
      return;
    }
    state.stores = d.stores.map(sanitizeStore).filter(function (s) { return s && s.id; });
    if (!state.stores.length) state.stores = seedPresets();
    state.dismissedPresets = Array.isArray(d.dismissedPresets) ? d.dismissedPresets.map(String) : [];
    /* 기존 사용자 병합: ☕ Gaius Coffee 프리셋이 없으면 다른 가게·주문을 그대로 둔 채 추가한다.
       (사용자가 일부러 지운 경우 dismissedPresets 에 기록되어 다시 생기지 않는다) */
    var mergedGaius = false;
    if (!state.stores.some(function (s) { return s.preset === FREE_PRESET || s.id === FREE_PRESET; }) &&
        state.dismissedPresets.indexOf(FREE_PRESET) < 0) {
      state.stores.push(makePresetStore(FREE_PRESET));
      mergedGaius = true;
    }
    state.curStoreId = state.stores.some(function (s) { return s.id === d.curStoreId; }) ? d.curStoreId : state.stores[0].id;
    state.people = Array.isArray(d.people) ? d.people.map(function (p) { return { id: String(p.id), name: String(p.name || '').slice(0, 16) }; }).filter(function (p) { return p.name; }) : [];
    state.orders = Array.isArray(d.orders) ? d.orders.map(sanitizeOrder).filter(function (o) { return o.menuName && o.storeId; }) : [];
    state.recentPeople = Array.isArray(d.recentPeople) ? d.recentPeople.map(String).slice(0, 12) : [];
    state.gaiusResetAt = Number(d.gaiusResetAt) || 0;
    if (mergedGaius) save();
  }
  function save() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify({
        v: 1, app: 'order-note', savedAt: new Date().toISOString(),
        stores: state.stores, curStoreId: state.curStoreId,
        people: state.people, orders: state.orders, recentPeople: state.recentPeople,
        dismissedPresets: state.dismissedPresets, gaiusResetAt: state.gaiusResetAt
      }));
    } catch (e) {
      toast('저장 공간이 부족해 저장하지 못했어요 — JSON 백업으로 옮겨 주세요');
    }
  }

  function curStore() {
    for (var i = 0; i < state.stores.length; i++) if (state.stores[i].id === state.curStoreId) return state.stores[i];
    return state.stores[0] || null;
  }
  function curOrders() { return state.orders.filter(function (o) { return o.storeId === state.curStoreId; }); }
  function catsOfStore(store) {
    var out = [];
    (store.items || []).forEach(function (it) {
      var c = it.cat || '기타';
      if (out.indexOf(c) < 0) out.push(c);
    });
    return out;
  }
  function isGaiusStore(s) { return !!s && (s.id === FREE_PRESET || s.preset === FREE_PRESET); }
  function gaiusStore() {
    for (var i = 0; i < state.stores.length; i++) if (isGaiusStore(state.stores[i])) return state.stores[i];
    return null;
  }

  /* ══════════════════════════════════════════════════════════
     ☕ Gaius Coffee 실시간 동기화
     · 주문: order-add / order-update / order-del / order-reset
     · 메뉴·품절: menu-sync
     · 입장 시: sync-request → sync-state
     · 전송: BroadcastChannel('hm_order_note_gaius') 즉시 +
             Supabase Realtime Broadcast('realtime:hm-order-gaius') 1초 안에
     ══════════════════════════════════════════════════════════ */
  var DEVICE = uid('dev');
  var rt = { ws: null, joined: false, bc: null, ref: 0, retry: 0, hb: 0, tryAt: 0, lastAt: 0 };

  function rtSendWs(type, payload) {
    if (!rt.ws || !rt.joined || rt.ws.readyState !== 1) return;
    try {
      rt.ws.send(JSON.stringify({
        topic: RT_TOPIC, event: 'broadcast',
        payload: { type: type, payload: payload || {} },
        ref: String(++rt.ref)
      }));
    } catch (e) {}
  }
  /* 내 기기에서 바뀐 내용을 다른 기기(성도님 폰 ↔ 목사님 기기)로 */
  function publish(type, payload) {
    var p = {};
    if (payload) for (var k in payload) if (Object.prototype.hasOwnProperty.call(payload, k)) p[k] = payload[k];
    p.from = DEVICE;
    p.at = Date.now();
    if (rt.bc) { try { rt.bc.postMessage({ __orderNote: true, type: type, payload: p }); } catch (e) {} }
    rtSendWs(type, p);
  }
  function setRtUI() {
    var el = $('rtStatus');
    if (!el) return;
    if (rt.joined) { el.textContent = '🟢 실시간 연결됨'; el.className = 'rt-status live'; }
    else { el.textContent = '🟡 연결 중…'; el.className = 'rt-status'; }
  }
  function rtConnect() {
    if (!CLOUD || !CLOUD.url || !CLOUD.key) { setRtUI(); return; }
    var now = Date.now();
    if (rt.tryAt && now - rt.tryAt < 4000) return;   /* 잦은 재연결 방지 */
    rt.tryAt = now;
    try { if (rt.ws) { rt.ws.onclose = null; rt.ws.close(); } } catch (e) {}
    rt.joined = false;
    var url = String(CLOUD.url).replace(/^https/, 'wss').replace(/\/+$/, '') +
      '/realtime/v1/websocket?apikey=' + encodeURIComponent(CLOUD.key) + '&vsn=1.0.0';
    var ws;
    try { ws = new WebSocket(url); } catch (e) { setRtUI(); return; }
    rt.ws = ws;

    ws.onopen = function () {
      rt.retry = 0;
      ws.send(JSON.stringify({
        topic: RT_TOPIC, event: 'phx_join',
        payload: { config: { broadcast: { ack: false, self: false }, presence: { key: '' }, private: false } },
        ref: String(++rt.ref)
      }));
      clearInterval(rt.hb);
      rt.hb = setInterval(function () {
        if (ws.readyState === 1) ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: String(++rt.ref) }));
      }, 20000);
    };
    ws.onmessage = function (ev) {
      var m;
      try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.event === 'phx_reply' && m.payload && m.payload.status === 'ok' && !rt.joined) {
        rt.joined = true;
        setRtUI();
        rtRequestSync();   /* 입장 → 열려 있는 기기에 현재 메뉴·주문 상태를 요청 */
        return;
      }
      if (m.event === 'broadcast' && m.payload && m.payload.type) {
        rt.lastAt = Date.now();
        handleRemote(m.payload.type, m.payload.payload || {});
      }
    };
    ws.onclose = function () {
      rt.joined = false;
      clearInterval(rt.hb);
      setRtUI();
      rt.retry = Math.min(rt.retry + 1, 6);
      setTimeout(rtConnect, Math.min(1500 * rt.retry, 12000));
    };
    ws.onerror = function () { /* onclose 가 다시 연결합니다 */ };
  }
  function rtRevive() {
    if (!CLOUD || rt.joined) return;
    if (document.visibilityState && document.visibilityState !== 'visible') return;
    try { if (rt.ws) { rt.ws.onclose = null; rt.ws.close(); } } catch (e) {}
    rtConnect();
  }
  setInterval(rtRevive, 30000);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) return;
    rtRevive();
    if (rt.joined) rtRequestSync();   /* 화면으로 돌아오면 놓친 주문·메뉴를 다시 맞춤 */
    if (gaiusStore()) gaiusDbLoad();  /* DB의 최신 메뉴·주문도 다시 읽기 (3초 안에 한 번만) */
  });

  function rtLocalChannel() {
    if (!('BroadcastChannel' in window)) return;
    try {
      rt.bc = new BroadcastChannel(RT_CHANNEL);
      rt.bc.onmessage = function (ev) {
        var d = ev.data;
        if (d && d.__orderNote && d.type) handleRemote(d.type, d.payload || {});
      };
    } catch (e) { rt.bc = null; }
  }

  function rtRequestSync() { publish('sync-request', {}); }

  /* 이미 열려 있는 기기가 현재 Gaius Coffee 메뉴·품절·주문을 응답 */
  function rtSendSyncState(to) {
    if (!to || to === DEVICE) return;
    var gs = gaiusStore();
    if (!gs) return;
    var orders = state.orders.filter(function (o) { return o.storeId === gs.id; });
    var mat = Number(gs.menuAt) || 0;
    var sendMenu = !VIEW_MEMBER || mat > 0;   /* 성도 기기는 받은 메뉴가 있을 때만 메뉴를 넘긴다 */
    if (!orders.length && !sendMenu) return;   /* 넘겨 줄 것이 없으면 조용히 */
    publish('sync-state', {
      to: to,
      storeId: gs.id,
      name: gs.name,
      currency: gs.currency,
      menuAt: mat || (sendMenu ? 1 : 0),
      items: sendMenu ? gs.items : null,
      orders: orders,
      people: state.people,
      resetAt: Number(state.gaiusResetAt) || 0
    });
  }
  /* 주문 초기화(resetAt)보다 확실히 오래된 주문 = 다른 기기에 남아 있는 옛 주문 */
  function rtOrderIsStale(o) {
    return (Number(o && o.u) || 0) < ((Number(state.gaiusResetAt) || 0) - 60000);
  }

  function mergeOrdersRemote(list) {
    var gs = gaiusStore();
    if (!gs || !Array.isArray(list)) return 0;
    var byId = {};
    state.orders.forEach(function (o) { byId[o.id] = o; });
    var added = 0;
    list.forEach(function (raw) {
      if (!raw || !raw.id) return;
      var o = sanitizeOrder(raw);
      if (o.storeId !== gs.id || !o.menuName) return;
      if (rtOrderIsStale(o)) return;
      if (isOrderDeleted(o.id)) return;   /* 방금 지운 주문은 다른 기기의 sync-state 로도 되살리지 않는다 */
      var cur = byId[o.id];
      if (!cur) {
        state.orders.push(o); byId[o.id] = o; added++;
      } else if ((o.u || 0) > (cur.u || 0)) {
        var ix = state.orders.indexOf(cur);
        if (ix >= 0) state.orders[ix] = o;
        byId[o.id] = o;
      }
    });
    return added;
  }
  function mergePeopleRemote(list) {
    if (!Array.isArray(list)) return 0;
    var added = 0;
    list.forEach(function (raw) {
      if (!raw || !raw.id || !raw.name) return;
      var id = String(raw.id);
      var name = String(raw.name).replace(/\s+/g, ' ').trim().slice(0, 16);
      if (!name || state.people.some(function (p) { return p.id === id; })) return;
      state.people.push({ id: id, name: name });
      added++;
    });
    return added;
  }

  /* 다른 기기에서 온 실시간 메시지 반영 */
  function handleRemote(type, p) {
    if (!p || typeof p !== 'object') return;
    if (p.from && p.from === DEVICE) return;
    var gs = gaiusStore();
    switch (type) {
      case 'sync-request':
        /* 여러 기기가 동시에 답하지 않게: 목사님 기기(일반 모드)는 빨리, 성도 기기는 조금 늦게 */
        setTimeout(function () { rtSendSyncState(p.from); }, VIEW_MEMBER ? 350 : 60);
        break;

      case 'sync-state': {
        if (p.to && String(p.to) !== DEVICE) return;
        if (!gs) return;
        var changed = false, menuChanged = false;
        /* 주문 초기화 시각이 더 최신이면 내 옛 주문·사람을 정리 (지난 주문이 되살아나지 않게) */
        var rat = Number(p.resetAt) || 0;
        if (rat > (Number(state.gaiusResetAt) || 0)) {
          state.gaiusResetAt = rat;
          state.orders = state.orders.filter(function (x) { return x.storeId !== gs.id || !rtOrderIsStale(x); });
          state.people = state.people.filter(function (x) { return state.activePersonId === x.id || state.orders.some(function (o) { return o.personId === x.id; }); });
          if (state.activePersonId && !state.people.some(function (x) { return x.id === state.activePersonId; })) state.activePersonId = null;
          changed = true;
        }
        var mat = Number(p.menuAt) || 0;
        if (Array.isArray(p.items) && mat > 0 && mat >= (Number(gs.menuAt) || 0)) {
          var items = p.items.map(sanitizeItem);
          if (JSON.stringify(items) !== JSON.stringify(gs.items) || mat !== (Number(gs.menuAt) || 0)) {
            gs.items = items;
            gs.menuAt = mat;
            if (p.name) gs.name = String(p.name).slice(0, 60);
            if (p.currency === 'KRW' || p.currency === 'USD') gs.currency = p.currency;
            changed = true; menuChanged = true;
          }
        }
        var ao = mergeOrdersRemote(p.orders || []);
        var ap = mergePeopleRemote(p.people || []);
        if (changed || ao || ap) {
          save(); render();
          if (menuChanged && VIEW_MEMBER) toast('📋 메뉴가 업데이트됐어요');
        }
        break;
      }

      case 'order-add': {
        if (!gs) return;
        var o = sanitizeOrder(p.order || {});
        if (o.storeId !== gs.id || !o.menuName) return;
        if (rtOrderIsStale(o)) return;
        if (isOrderDeleted(o.id)) return;
        var newPerson = p.person ? mergePeopleRemote([p.person]) : 0;
        var ex = state.orders.filter(function (x) { return x.id === o.id; })[0];
        if (!ex) {
          state.orders.push(o);
          save(); render();
          toast('☕ 새 주문: ' + o.personName + ' · ' + lineLabel(o));
        } else if ((o.u || 0) > (ex.u || 0)) {
          state.orders[state.orders.indexOf(ex)] = o;
          save(); render();
        } else if (newPerson) { save(); render(); }
        break;
      }

      case 'order-update': {
        if (!gs) return;
        var ou = sanitizeOrder(p.order || {});
        if (!ou.id || !ou.menuName) return;
        if (rtOrderIsStale(ou)) return;
        if (isOrderDeleted(ou.id)) return;
        var exu = state.orders.filter(function (x) { return x.id === ou.id; })[0];
        if (!exu) {
          if (ou.storeId === gs.id) { state.orders.push(ou); save(); render(); }
        } else if ((ou.u || 0) >= (exu.u || 0)) {
          state.orders[state.orders.indexOf(exu)] = ou;
          save(); render();
        }
        break;
      }

      case 'order-del': {
        var ids = [];
        if (p.id) ids.push(String(p.id));
        if (Array.isArray(p.ids)) ids = ids.concat(p.ids.map(String));
        var touched = false;
        if (ids.length) {
          var before = state.orders.length;
          state.orders = state.orders.filter(function (o) { return ids.indexOf(o.id) < 0; });
          touched = state.orders.length !== before;
        }
        if (p.personId) {
          var pid = String(p.personId);
          if (state.people.some(function (x) { return x.id === pid && !state.orders.some(function (o) { return o.personId === pid; }); })) {
            state.people = state.people.filter(function (x) { return x.id !== pid; });
            touched = true;
          }
          if (state.activePersonId === pid) state.activePersonId = null;
        }
        if (touched) { save(); render(); }
        break;
      }

      case 'order-reset': {
        if (!gs) return;
        var sid = p.storeId ? String(p.storeId) : gs.id;
        state.orders.forEach(function (o) { if (o.storeId === sid) markOrderDeleted(o.id); });
        state.gaiusResetAt = Math.max(Number(state.gaiusResetAt) || 0, Number(p.resetAt) || Date.now());
        state.orders = state.orders.filter(function (o) { return o.storeId !== sid; });
        state.people = state.people.filter(function (x) { return state.orders.some(function (o) { return o.personId === x.id; }); });
        if (state.activePersonId && !state.people.some(function (x) { return x.id === state.activePersonId; })) state.activePersonId = null;
        save(); render();
        break;
      }

      case 'menu-sync': {
        if (!gs) return;
        if (p.storeId && String(p.storeId) !== gs.id) return;
        var ms = Number(p.menuAt) || 0;
        if (Array.isArray(p.items) && ms >= (Number(gs.menuAt) || 0)) {
          gs.items = p.items.map(sanitizeItem);
          gs.menuAt = ms;
          if (p.name) gs.name = String(p.name).slice(0, 60);
          if (p.currency === 'KRW' || p.currency === 'USD') gs.currency = p.currency;
          save(); render();
          if (VIEW_MEMBER) toast('📋 메뉴가 업데이트됐어요');
        }
        break;
      }
    }
  }

  /* 이 기기에서 바뀐 Gaius Coffee 메뉴·품절 상태를 다른 기기로 */
  function publishMenu(store) {
    if (!isGaiusStore(store)) return;
    store.menuAt = Date.now();
    save();
    publish('menu-sync', { storeId: store.id, menuAt: store.menuAt, items: store.items, name: store.name, currency: store.currency });
  }
  /* 이 기기에서 바뀐 Gaius Coffee 주문을 다른 기기로 (order-update) */
  function syncOrderChange(o) {
    if (!o) return;
    var gs = gaiusStore();
    if (!gs || o.storeId !== gs.id) return;
    publish('order-update', { order: o });
  }

  /* ══════════════════════════════════════════════════════════
     ☕ Gaius Coffee 영구 저장 (Supabase REST/RPC · cpc-fellowship)
     · gaius_menu / gaius_orders : anon GET(읽기) · gaius_orders anon POST(새 주문)
     · 관리자 변경(메뉴·품절·전달·수량·삭제·초기화): rpc/gaius_admin (PIN 필요)
       PIN은 코드에 적지 않는다 — 처음 한 번 관리자에게 물어 verify_pin 후
       이 기기 localStorage('hm_order_note_gaius_pin')에 저장해 재사용.
       성도 모드(view=member)에서는 PIN을 묻지도, RPC를 부르지도 않는다.
     ══════════════════════════════════════════════════════════ */
  var GAIUS_REST = (CLOUD && CLOUD.url) ? String(CLOUD.url).replace(/\/+$/, '') + '/rest/v1' : '';
  var PIN_LS_KEY = 'hm_order_note_gaius_pin';
  var gaiusDb = {
    chain: Promise.resolve(), pin: '', pinPromise: null,
    menuCount: 0, menuIds: {}, menuLoaded: false, pendingOrders: [], lastLoad: 0
  };

  function sbHeaders(extra) {
    var h = { 'apikey': CLOUD ? CLOUD.key : '', 'Authorization': 'Bearer ' + (CLOUD ? CLOUD.key : '') };
    if (extra) for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) h[k] = extra[k];
    return h;
  }
  function sbGet(path) {
    if (!GAIUS_REST) return Promise.reject(new Error('no cloud'));
    return fetch(GAIUS_REST + path, { headers: sbHeaders() }).then(function (res) {
      if (!res.ok) throw new Error('get ' + res.status);
      return res.text().then(function (t) {
        try { return t ? JSON.parse(t) : null; } catch (e) { return null; }
      });
    });
  }
  function gaiusRpc(pin, action, payload) {
    if (!GAIUS_REST) return Promise.reject(new Error('no cloud'));
    return fetch(GAIUS_REST + '/rpc/gaius_admin', {
      method: 'POST', headers: sbHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ p_pin: String(pin == null ? '' : pin), p_action: action, p_payload: payload || {} })
    }).then(function (res) {
      return res.text().then(function (t) {
        var data = null;
        try { data = t ? JSON.parse(t) : null; } catch (e) { data = null; }
        if (!res.ok) {
          var err = new Error((data && data.message) || ('rpc ' + res.status));
          err.code = data && data.code; err.status = res.status;
          throw err;
        }
        return data;
      });
    });
  }

  function gaiusPinStored() { try { return localStorage.getItem(PIN_LS_KEY) || ''; } catch (e) { return ''; } }
  function gaiusPinSave(p) { try { localStorage.setItem(PIN_LS_KEY, p); } catch (e) {} updateDbAuthBadge(); }
  function gaiusPinClear() { try { localStorage.removeItem(PIN_LS_KEY); } catch (e) {} gaiusDb.pin = ''; updateDbAuthBadge(); }

  /* 🔐 DB 관리자 인증 배지 (일반 모드 전용 — ?view=member 에서는 숨김) */
  function updateDbAuthBadge() {
    var b = $('dbAuthBadge');
    if (!b) return;
    var show = !VIEW_MEMBER && !!GAIUS_REST;
    b.hidden = !show;
    if (!show) return;
    var authed = !!(gaiusDb.pin || gaiusPinStored());
    b.textContent = authed ? '🔐 DB 관리자 인증됨' : '🔒 관리자 인증 필요 (누르면 PIN 입력)';
    b.classList.toggle('authed', authed);
    b.title = authed ? '눌러서 관리자 PIN 다시 확인' : '눌러서 관리자 PIN 입력';
    b.setAttribute('aria-pressed', String(authed));
  }

  /* 관리자 PIN — 저장된 것이 있으면 그대로, 없으면 인앱 PIN 모달로 물어 verify_pin 으로 확인한다.
     · 취소하거나 확인이 실패하면 '' 을 돌려주고, 영구 차단 플래그(pinAsked)는 두지 않는다
       (필요할 때마다 모달을 다시 띄울 수 있어야 한다). */
  function ensureGaiusPin() {
    if (VIEW_MEMBER) return Promise.resolve('');
    if (gaiusDb.pin) return Promise.resolve(gaiusDb.pin);
    var saved = gaiusPinStored();
    if (saved) { gaiusDb.pin = saved; updateDbAuthBadge(); return Promise.resolve(saved); }
    if (gaiusDb.pinPromise) return gaiusDb.pinPromise;
    gaiusDb.pinPromise = openPinModal().then(function (pin) {
      gaiusDb.pinPromise = null;
      updateDbAuthBadge();
      return pin;   /* 확인 성공 시 openPinModal 안에서 이미 저장 완료, 취소 시 '' */
    });
    return gaiusDb.pinPromise;
  }
  function gaiusDbOnError(err) {
    var msg = String((err && err.message) || err || '');
    if ((err && err.code === 'pin_cancelled') || msg.indexOf('pin_cancelled') >= 0) return;   /* 취소 안내는 호출한 쪽에서 */
    if (msg.indexOf('invalid_pin') >= 0) {
      gaiusPinClear();
      toast('🔒 관리자 PIN이 맞지 않아요 — DB에 저장하지 못했어요');
    } else {
      toast('⚠️ DB 저장 실패 — 인터넷 연결을 확인해 주세요');
    }
  }
  /* DB 작업을 순서대로 실행하고 항상 { ok, value | error, cancelled } 로 결과를 돌려준다 */
  function gaiusQueue(task) {
    var run = gaiusDb.chain.then(function () { return task(); }).then(
      function (value) { return { ok: true, value: value }; },
      function (err) { gaiusDbOnError(err); return { ok: false, error: err, cancelled: !!(err && err.code === 'pin_cancelled') }; }
    );
    gaiusDb.chain = run;
    return run;
  }

  /* 🙈 숨김은 DB 스키마 변경 없이 gaius_menu.cat 앞에 'HIDDEN::' 접두사로 저장한다 */
  var HIDDEN_CAT_PREFIX = 'HIDDEN::';
  function menuCatForDb(it) {
    var c = String((it && it.cat) || '커피').trim() || '커피';
    if (c.indexOf(HIDDEN_CAT_PREFIX) === 0) c = c.slice(HIDDEN_CAT_PREFIX.length).trim() || '커피';
    return (it && it.hidden) ? HIDDEN_CAT_PREFIX + c : c;
  }
  function menuCatFromDb(raw) {
    var c = String(raw == null ? '' : raw).trim();
    var hidden = false;
    if (c.indexOf(HIDDEN_CAT_PREFIX) === 0) { hidden = true; c = c.slice(HIDDEN_CAT_PREFIX.length).trim(); }
    return { cat: c || '커피', hidden: hidden };
  }
  function dbMenuRows(store) {
    return (store.items || []).map(function (it, i) {
      return { id: it.id, name: it.name, cat: menuCatForDb(it), out: !!it.out, sort_order: i };
    });
  }
  function gaiusMenuRow(store, it) {
    var idx = store.items.indexOf(it);
    return { id: it.id, name: it.name, cat: menuCatForDb(it), out: !!it.out, sort_order: idx < 0 ? store.items.length : idx };
  }
  function dbOrderRow(o) {
    return {
      id: String(o.id), person_name: String(o.personName || '').slice(0, 16), menu_id: String(o.menuId || ''),
      menu_name: String(o.menuName || ''), temp: o.temp || '', size: o.size || '',
      tags: Array.isArray(o.tags) ? o.tags : [], memo: o.memo || '',
      qty: Math.max(1, Math.min(99, Number(o.qty) || 1)), done: !!o.done, created_at_ms: Number(o.at) || Date.now()
    };
  }

  /* ── 초기 로드: DB의 gaius_menu · gaius_orders 를 읽어 반영 ── */
  function gaiusApplyDbMenu(rows) {
    var gs = gaiusStore();
    if (!gs || !Array.isArray(rows)) return;
    gaiusDb.menuLoaded = true;
    gaiusDb.menuCount = rows.length;
    gaiusDb.menuIds = {};
    if (!rows.length) return;   /* DB 메뉴 0행 → 앱 기본 5종 유지 */
    var items = rows.map(function (r, i) {
      return { r: r, i: (r && r.sort_order != null && isFinite(Number(r.sort_order))) ? Number(r.sort_order) : i };
    }).sort(function (a, b) { return a.i - b.i; }).map(function (x) {
      var r = x.r || {};
      var mc = menuCatFromDb(r.cat);
      return {
        id: String(r.id), name: String(r.name == null ? '' : r.name).trim() || '메뉴', price: 0,
        cat: mc.cat, out: !!r.out, hidden: mc.hidden
      };
    });
    items.forEach(function (it) { gaiusDb.menuIds[it.id] = 1; });
    var changed = JSON.stringify(items) !== JSON.stringify(gs.items);
    gs.items = items;
    if (!VIEW_MEMBER) gs.menuAt = Date.now();   /* DB 메뉴가 기준 — 다른 기기 sync-state 가 되돌리지 않게 */
    save();
    if (changed) render();
  }
  function dbOrderToLocal(r) {
    r = r || {};
    var name = String(r.person_name == null ? '' : r.person_name).replace(/\s+/g, ' ').trim().slice(0, 16) || '익명';
    var tags = r.tags;
    if (typeof tags === 'string') { try { tags = JSON.parse(tags); } catch (e) { tags = []; } }
    if (!Array.isArray(tags)) tags = [];
    var pid = ensureDbPerson(name);
    var at = Number(r.created_at_ms) || Date.now();
    return sanitizeOrder({
      id: String(r.id), storeId: FREE_PRESET, personId: pid, personName: name,
      menuId: String(r.menu_id == null ? '' : r.menu_id), menuName: String(r.menu_name == null ? '' : r.menu_name) || '메뉴',
      unitPrice: 0, temp: r.temp || '', size: r.size || '', tags: tags.map(String), memo: r.memo || '',
      qty: Math.max(1, Math.min(99, Number(r.qty) || 1)), done: !!r.done, at: at, u: at
    });
  }
  function ensureDbPerson(name) {
    var ex = state.people.filter(function (p) { return p.name === name; })[0];
    if (ex) return ex.id;
    var id = 'db:' + name;
    if (!state.people.some(function (p) { return p.id === id; })) state.people.push({ id: id, name: name });
    return id;
  }
  function gaiusApplyDbOrders(rows) {
    var gs = gaiusStore();
    if (!gs || !Array.isArray(rows)) return;
    var dbIds = {}, dbOrders = [];
    rows.forEach(function (r) {
      if (!r || !r.id) return;
      if (isOrderDeleted(r.id)) return;   /* 방금 지운 주문(tombstone)은 DB 스냅샷이 늦게 와도 되살리지 않는다 */
      dbIds[String(r.id)] = 1;
      dbOrders.push(dbOrderToLocal(r));
    });
    var pend = {};
    gaiusDb.pendingOrders.forEach(function (p) { pend[p.id] = 1; });
    var recent = Date.now() - 20000;   /* 방금 만든 주문(방송·DB 기록 경합)은 남긴다 */
    var keep = state.orders.filter(function (o) {
      if (o.storeId !== gs.id) return false;
      if (isOrderDeleted(o.id)) return false;
      if (dbIds[o.id]) return false;
      if (pend[o.id]) return true;
      return (Number(o.u) || Number(o.at) || 0) >= recent;
    });
    state.orders = state.orders.filter(function (o) { return o.storeId !== gs.id; }).concat(dbOrders, keep);
    state.people = state.people.filter(function (p) {
      return p.id === state.activePersonId || state.orders.some(function (o) { return o.personId === p.id; });
    });
    if (state.activePersonId && !state.people.some(function (p) { return p.id === state.activePersonId; })) state.activePersonId = null;
    save(); render();
  }
  function gaiusDbLoad(force) {
    if (!GAIUS_REST || !gaiusStore()) return Promise.resolve();
    var now = Date.now();
    if (!force && now - gaiusDb.lastLoad < 3000) return Promise.resolve();
    gaiusDb.lastLoad = now;
    var pMenu = sbGet('/gaius_menu?order=sort_order.asc').then(gaiusApplyDbMenu).catch(function () {});
    var pOrd = sbGet('/gaius_orders?order=created_at_ms.asc').then(gaiusApplyDbOrders).catch(function () {});
    return Promise.all([pMenu, pOrd]);
  }

  /* ── 새 주문 → gaius_orders 에 POST (anon 허용, PIN 불필요) ── */
  function gaiusDbPostOrder(o) {
    if (!GAIUS_REST || !o) return;
    if (isOrderDeleted(o.id)) return;
    var row = dbOrderRow(o);
    fetch(GAIUS_REST + '/gaius_orders', {
      method: 'POST', headers: sbHeaders({ 'Content-Type': 'application/json', 'Prefer': 'return=minimal' }),
      body: JSON.stringify(row)
    }).then(function (res) {
      if (!res.ok && res.status !== 409) throw new Error('post ' + res.status);
    }).catch(function () {
      if (isOrderDeleted(row.id)) return;
      if (!gaiusDb.pendingOrders.some(function (p) { return p.id === row.id; })) gaiusDb.pendingOrders.push(row);
    });
  }
  function gaiusDbFlushPending() {
    if (!GAIUS_REST || !gaiusDb.pendingOrders.length) return;
    gaiusDb.pendingOrders = gaiusDb.pendingOrders.filter(function (p) { return !isOrderDeleted(p.id); });
    if (!gaiusDb.pendingOrders.length) return;
    var row = gaiusDb.pendingOrders[0];
    fetch(GAIUS_REST + '/gaius_orders', {
      method: 'POST', headers: sbHeaders({ 'Content-Type': 'application/json', 'Prefer': 'return=minimal' }),
      body: JSON.stringify(row)
    }).then(function (res) {
      if (!res.ok && res.status !== 409) throw new Error('post ' + res.status);
      gaiusDb.pendingOrders = gaiusDb.pendingOrders.filter(function (x) { return x.id !== row.id; });
      var o = state.orders.filter(function (x) { return x.id === row.id; })[0];
      var gs = gaiusStore();
      if (o && gs && o.storeId === gs.id) publish('order-add', { order: o, person: { id: o.personId, name: o.personName } });
    }).catch(function () { /* 다음 주기(20초)에 다시 */ });
  }
  setInterval(gaiusDbFlushPending, 20000);
  window.addEventListener('online', function () { gaiusDbFlushPending(); });

  function gaiusEnsureMenuLoaded() {
    if (gaiusDb.menuLoaded) return Promise.resolve();
    return sbGet('/gaius_menu?order=sort_order.asc').then(function (rows) { gaiusApplyDbMenu(rows); }).catch(function () {});
  }
  /* ── 관리자 RPC (메뉴·품절·전달·수량·삭제·초기화) ──
     · 반드시 ensureGaiusPin()으로 PIN을 확보하고 gaius_admin RPC 가 성공한 뒤에만
       호출한 쪽에서 로컬 상태를 바꿔 저장·렌더·Broadcast 한다.
     · 모든 함수는 { ok, value | error, cancelled } Promise 를 돌려준다. */
  function gaiusRpcResult(r) {
    if (r && r.ok === false) {
      var raw = String(r.message || r.error || r.code || 'rpc_failed');
      var e = new Error(/pin/i.test(raw) ? 'invalid_pin' : raw);
      e.code = r.code;
      throw e;
    }
    return r;
  }
  function gaiusAdminMenu(action, payload, store) {
    if (VIEW_MEMBER || !GAIUS_REST || !isGaiusStore(store)) return Promise.resolve({ ok: true, skipped: true });
    return gaiusQueue(function () {
      return gaiusEnsureMenuLoaded().then(ensureGaiusPin).then(function (pin) {
        if (!pin) { var e0 = new Error('pin_cancelled'); e0.code = 'pin_cancelled'; throw e0; }
        var pre = Promise.resolve();
        if (action !== 'seed_menus' && gaiusDb.menuCount === 0 && store) {
          var seed = dbMenuRows(store);
          pre = gaiusRpc(pin, 'seed_menus', { items: seed }).then(gaiusRpcResult).then(function () {
            gaiusDb.menuCount = seed.length;
            seed.forEach(function (r) { gaiusDb.menuIds[r.id] = 1; });
          });
        }
        return pre.then(function () { return gaiusRpc(pin, action, payload); }).then(gaiusRpcResult).then(function (r) {
          if (action === 'upsert_menu' && payload && payload.id) {
            var wasNew = !gaiusDb.menuIds[payload.id];
            gaiusDb.menuIds[payload.id] = 1;
            gaiusDb.menuCount = Math.max((gaiusDb.menuCount || 0) + (wasNew ? 1 : 0), 1);
          } else if (action === 'delete_menu' && payload && payload.id) {
            if (gaiusDb.menuIds[payload.id]) gaiusDb.menuCount = Math.max(0, (gaiusDb.menuCount || 0) - 1);
            delete gaiusDb.menuIds[payload.id];
          }
          return r;
        });
      });
    });
  }
  function gaiusAdminOrder(action, payload) {
    if (VIEW_MEMBER) return Promise.resolve({ ok: false, cancelled: true, skipped: true });
    if (!GAIUS_REST) return Promise.resolve({ ok: true, skipped: true });
    return gaiusQueue(function () {
      return ensureGaiusPin().then(function (pin) {
        if (!pin) { var e0 = new Error('pin_cancelled'); e0.code = 'pin_cancelled'; throw e0; }
        return gaiusRpc(pin, action, payload).then(gaiusRpcResult);
      });
    });
  }
  function gaiusDbOrderAdmin(o, action, payload) {
    if (!o) return Promise.resolve({ ok: false, skipped: true });
    var gs = gaiusStore();
    if (!gs || o.storeId !== gs.id) return Promise.resolve({ ok: true, skipped: true });
    return gaiusAdminOrder(action, payload);
  }
  /* OCR·기본값 되돌리기·백업 복원처럼 메뉴가 통째로 바뀔 때 — DB 메뉴를 현재 목록과 맞춘다 */
  function gaiusAdminFullMenu(store) {
    if (VIEW_MEMBER || !GAIUS_REST || !isGaiusStore(store)) return Promise.resolve({ ok: true, skipped: true });
    return gaiusQueue(function () {
      return gaiusEnsureMenuLoaded().then(ensureGaiusPin).then(function (pin) {
        if (!pin) { var e0 = new Error('pin_cancelled'); e0.code = 'pin_cancelled'; throw e0; }
        var ids = Object.keys(gaiusDb.menuIds || {});
        var cur = {};
        store.items.forEach(function (it) { cur[it.id] = 1; });
        var dels = ids.filter(function (id) { return !cur[id]; });
        var chain = Promise.resolve();
        if (gaiusDb.menuCount === 0) {
          var seed = dbMenuRows(store);
          return gaiusRpc(pin, 'seed_menus', { items: seed }).then(gaiusRpcResult).then(function () {
            gaiusDb.menuCount = seed.length; gaiusDb.menuIds = {};
            seed.forEach(function (r) { gaiusDb.menuIds[r.id] = 1; });
            return true;
          });
        }
        dels.forEach(function (id) {
          chain = chain.then(function () {
            return gaiusRpc(pin, 'delete_menu', { id: id }).then(gaiusRpcResult).then(function () { delete gaiusDb.menuIds[id]; gaiusDb.menuCount = Math.max(0, gaiusDb.menuCount - 1); });
          });
        });
        store.items.forEach(function (it) {
          chain = chain.then(function () {
            return gaiusRpc(pin, 'upsert_menu', gaiusMenuRow(store, it)).then(gaiusRpcResult).then(function () { gaiusDb.menuIds[it.id] = 1; });
          });
        });
        return chain.then(function () { gaiusDb.menuCount = Math.max(gaiusDb.menuCount, store.items.length); return true; });
      });
    });
  }

  /* ── 글씨 크기 · 글꼴 ─────────────────────────────────── */
  function applyFs(v, persist) {
    if (['md', 'lg', 'xl'].indexOf(v) < 0) v = 'md';
    document.documentElement.setAttribute('data-fs', v);
    document.querySelectorAll('[data-act="fs"]').forEach(function (b) {
      var on = b.getAttribute('data-fs') === v;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    if (persist !== false) { try { localStorage.setItem(FS_KEY, v); } catch (e) {} }
  }
  function applyFont(v, persist) {
    if (['sans', 'serif', 'round'].indexOf(v) < 0) v = 'sans';
    document.documentElement.setAttribute('data-font', v);
    document.querySelectorAll('[data-act="font"]').forEach(function (b) {
      var on = b.getAttribute('data-font') === v;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    if (persist !== false) { try { localStorage.setItem(FONT_KEY, v); } catch (e) {} }
  }

  /* ── 토스트 ───────────────────────────────────────────── */
  var toastT = 0;
  function toast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastT);
    toastT = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  /* ── 최근 삭제된 주문 ID (tombstone · 60초) ────────────────────────
     DB 재조회(gaiusApplyDbOrders)나 다른 기기의 sync-state 경합으로 방금 지운 주문이
     되살아나지 않게 막는 방어막. */
  var DELETED_ORDER_TTL = 60000;
  var deletedOrderIds = new Map();
  function markOrderDeleted(id) {
    if (!id) return;
    var now = Date.now();
    deletedOrderIds.set(String(id), now);
    deletedOrderIds.forEach(function (t, k) { if (now - t > DELETED_ORDER_TTL) deletedOrderIds.delete(k); });
  }
  function isOrderDeleted(id) {
    if (!id) return false;
    var key = String(id);
    var t = deletedOrderIds.get(key);
    if (t === undefined) return false;
    if (Date.now() - t > DELETED_ORDER_TTL) { deletedOrderIds.delete(key); return false; }
    return true;
  }

  /* ── 인앱 모달 (window.prompt / window.confirm 대체 — iOS 인앱 브라우저 대응) ── */
  var pinResolve = null, pinOpts = null;
  function showModalErr(id, msg) {
    var el = $(id);
    if (!el) return;
    el.textContent = msg || '';
    el.hidden = !msg;
  }
  function openPinModal(opts) {
    return new Promise(function (resolve) {
      var back = $('pinModal'), inp = $('pinModalInput'), ok = $('pinModalOk');
      if (!back || !inp) { resolve(''); return; }
      if (pinResolve) { var prev = pinResolve; pinResolve = null; prev(''); }
      pinOpts = opts || {};
      pinResolve = resolve;
      $('pinModalTitle').textContent = pinOpts.title || '☕ Gaius Coffee 관리자 PIN';
      $('pinModalDesc').textContent = pinOpts.desc || '주문·메뉴를 바꾸려면 관리자 PIN이 필요해요.\n한 번 확인하면 이 기기에 저장되어 다음부터는 묻지 않아요.';
      ok.textContent = pinOpts.okText || '확인';
      ok.disabled = false; inp.disabled = false; inp.value = '';
      showModalErr('pinModalErr', '');
      back.hidden = false;
      document.body.classList.add('modal-open');
      setTimeout(function () { try { inp.focus(); } catch (e) {} }, 40);
    });
  }
  function closePinModal(result) {
    var back = $('pinModal');
    if (back) back.hidden = true;
    document.body.classList.remove('modal-open');
    var inp = $('pinModalInput'); if (inp) { inp.value = ''; inp.disabled = false; }
    var ok = $('pinModalOk'); if (ok) { ok.disabled = false; ok.textContent = (pinOpts && pinOpts.okText) || '확인'; }
    showModalErr('pinModalErr', '');
    var r = pinResolve; pinResolve = null;
    if (r) r(result || '');
  }
  function submitPinModal(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (!pinResolve) return;
    var inp = $('pinModalInput'), ok = $('pinModalOk');
    var pin = String((inp && inp.value) || '').trim();
    if (!pin) { showModalErr('pinModalErr', 'PIN을 입력해 주세요'); if (inp) inp.focus(); return; }
    showModalErr('pinModalErr', '');
    if (inp) inp.disabled = true;
    if (ok) { ok.disabled = true; ok.textContent = '확인 중…'; }
    gaiusRpc(pin, 'verify_pin', {}).then(function (r) {
      if (r && r.ok === false) { var e1 = new Error('invalid_pin'); throw e1; }
      gaiusDb.pin = pin;
      gaiusPinSave(pin);
      updateDbAuthBadge();
      var opts = pinOpts || {};
      closePinModal(pin);
      toast(opts.okToast || '🔐 관리자 PIN 확인 — 이제 메뉴·주문 변경이 DB에 저장돼요');
    }).catch(function (err) {
      if (inp) inp.disabled = false;
      if (ok) { ok.disabled = false; ok.textContent = (pinOpts && pinOpts.okText) || '확인'; }
      var msg = String((err && err.message) || '');
      if (msg.indexOf('invalid_pin') >= 0) showModalErr('pinModalErr', '🔒 PIN이 맞지 않아요. 다시 입력해 주세요.');
      else showModalErr('pinModalErr', '⚠️ 확인하지 못했어요 — 인터넷 연결을 확인하고 다시 시도해 주세요.');
      if (inp) { try { inp.focus(); inp.select(); } catch (e) {} }
    });
  }

  var confirmResolve = null, confirmOpts = null;
  function confirmModal(opts) {
    return new Promise(function (resolve) {
      var back = $('confirmModal');
      if (!back) { resolve(false); return; }
      if (confirmResolve) { var prev = confirmResolve; confirmResolve = null; prev(false); }
      confirmOpts = opts || {};
      confirmResolve = resolve;
      if ($('confirmModalIcon')) $('confirmModalIcon').textContent = confirmOpts.icon || '❓';
      $('confirmModalTitle').textContent = confirmOpts.title || '확인';
      $('confirmModalDesc').textContent = confirmOpts.desc || '';
      $('confirmModalOk').textContent = confirmOpts.okText || '확인';
      $('confirmModalCancel').textContent = confirmOpts.cancelText || '취소';
      back.hidden = false;
      document.body.classList.add('modal-open');
      setTimeout(function () { try { $('confirmModalCancel').focus(); } catch (e) {} }, 40);
    });
  }
  function closeConfirmModal(result) {
    var back = $('confirmModal');
    if (back) back.hidden = true;
    document.body.classList.remove('modal-open');
    var r = confirmResolve; confirmResolve = null;
    if (r) r(!!result);
  }

  var textResolve = null, textOpts = null;
  function textModal(opts) {
    return new Promise(function (resolve) {
      var back = $('textModal'), inp = $('textModalInput');
      if (!back || !inp) { resolve(null); return; }
      if (textResolve) { var prev = textResolve; textResolve = null; prev(null); }
      textOpts = opts || {};
      textResolve = resolve;
      if ($('textModalIcon')) $('textModalIcon').textContent = textOpts.icon || '✏️';
      $('textModalTitle').textContent = textOpts.title || '입력';
      $('textModalDesc').textContent = textOpts.desc || '';
      $('textModalOk').textContent = textOpts.okText || '확인';
      inp.value = textOpts.value == null ? '' : String(textOpts.value);
      inp.placeholder = textOpts.placeholder || '';
      showModalErr('textModalErr', '');
      back.hidden = false;
      document.body.classList.add('modal-open');
      setTimeout(function () { try { inp.focus(); inp.select(); } catch (e) {} }, 40);
    });
  }
  function closeTextModal(result) {
    var back = $('textModal');
    if (back) back.hidden = true;
    document.body.classList.remove('modal-open');
    var r = textResolve; textResolve = null;
    if (r) r(result === undefined ? null : result);
  }
  function submitTextModal(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (!textResolve) return;
    var inp = $('textModalInput');
    var v = String((inp && inp.value) || '');
    closeTextModal(v);
  }

  /* ── 사람 ─────────────────────────────────────────────── */
  function activePerson() {
    for (var i = 0; i < state.people.length; i++) if (state.people[i].id === state.activePersonId) return state.people[i];
    return null;
  }
  function addRecent(name) {
    state.recentPeople = [name].concat(state.recentPeople.filter(function (x) { return x !== name; })).slice(0, 12);
  }
  function nextAnonName() {
    var n = 1;
    while (state.people.some(function (p) { return p.name === n + '번'; })) n++;
    return n + '번';
  }
  function addPerson(nameRaw, opts) {
    var name = String(nameRaw == null ? '' : nameRaw).replace(/\s+/g, ' ').trim().slice(0, 16);
    if (!name) { toast('이름을 먼저 적어 주세요'); var inp = $('personInput'); if (inp) inp.focus(); return null; }
    var ex = state.people.filter(function (p) { return p.name === name; })[0];
    if (ex) { state.activePersonId = ex.id; save(); render(); if (!opts || !opts.quiet) toast('👤 ' + name + ' 님 선택'); return ex; }
    var p = { id: uid('p'), name: name };
    state.people.push(p);
    state.activePersonId = p.id;
    addRecent(name);
    save(); render();
    if (!opts || !opts.quiet) toast('👤 ' + name + ' 추가 — 이제 메뉴를 탭하세요');
    return p;
  }
  function pickPerson(id) {
    if (state.people.some(function (p) { return p.id === id; })) {
      state.activePersonId = id;
      render();
    }
  }
  function renamePerson(id) {
    var p = state.people.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    textModal({ icon: '✏️', title: '이름 바꾸기', desc: '새 이름을 입력해 주세요.', value: p.name, okText: '저장' }).then(function (raw) {
      if (raw === null) return;
      var name = String(raw).replace(/\s+/g, ' ').trim().slice(0, 16);
      if (!name) return;
      if (state.people.some(function (x) { return x.id !== p.id && x.name === name; })) { toast('같은 이름이 이미 있어요'); return; }
      var old = p.name;
      p.name = name;
      state.orders.forEach(function (o) { if (o.personId === p.id) o.personName = name; });
      state.recentPeople = state.recentPeople.map(function (x) { return x === old ? name : x; });
      var gsR = gaiusStore();
      var changed = [];
      if (gsR) state.orders.forEach(function (o) {
        if (o.personId === p.id && o.storeId === gsR.id) { o.u = Date.now(); changed.push(o); }
      });
      save(); render();
      changed.forEach(syncOrderChange);
    });
  }
  function delPerson(id) {
    var p = state.people.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    var mine = state.orders.filter(function (o) { return o.personId === id; });
    var q = mine.reduce(function (a, o) { return a + o.qty; }, 0);
    var ask = q ? confirmModal({
      icon: '👤', title: '사람 빼기',
      desc: '「' + p.name + '」 님의 주문 ' + q + '잔(개)을 빼고 목록에서 지울까요?',
      okText: '빼기'
    }) : Promise.resolve(true);
    ask.then(function (ok) {
      if (!ok) return;
      var gsD = gaiusStore();
      var gOrders = gsD ? mine.filter(function (o) { return o.storeId === gsD.id; }) : [];
      var localOrders = mine.filter(function (o) { return gOrders.indexOf(o) < 0; });
      var stopped = false;
      var chain = Promise.resolve();
      gOrders.forEach(function (o) {
        chain = chain.then(function () {
          if (stopped) return null;
          return gaiusDbOrderAdmin(o, 'delete_order', { id: o.id }).then(function (r) {
            if (!r.ok) {
              stopped = true;
              if (r.cancelled) toast('🔒 PIN 입력을 취소했어요 — 주문은 그대로 두었어요');
              return;
            }
            markOrderDeleted(o.id);
            state.orders = state.orders.filter(function (x) { return x.id !== o.id; });
            publish('order-del', { id: o.id, storeId: o.storeId });
          });
        });
      });
      chain.then(function () {
        if (localOrders.length) {
          var lids = localOrders.map(function (o) { return o.id; });
          state.orders = state.orders.filter(function (o) { return lids.indexOf(o.id) < 0; });
          publish('order-del', { ids: lids, personId: id });
        }
        if (!state.orders.some(function (o) { return o.personId === id; })) {
          state.people = state.people.filter(function (x) { return x.id !== id; });
          if (state.activePersonId === id) state.activePersonId = state.people.length ? state.people[0].id : null;
        }
        save(); render();
      });
    });
  }

  /* ── 주문 추가 ────────────────────────────────────────── */
  function lineLabel(o) {
    var paren = [];
    if (o.size) paren.push(o.size);
    (o.tags || []).forEach(function (t) { paren.push(t); });
    return (o.temp ? o.temp + ' ' : '') + o.menuName + (paren.length ? ' (' + paren.join(', ') + ')' : '');
  }
  function optSummary() {
    var bits = [];
    if (state.opts.temp) bits.push(state.opts.temp);
    if (state.opts.size) bits.push(state.opts.size);
    state.opts.tags.forEach(function (t) { bits.push(t); });
    if (state.opts.memo.trim()) bits.push('메모: ' + state.opts.memo.trim());
    return bits.length ? ('지금 고른 옵션: ' + bits.join(' · ') + ' — 다음에 탭하는 메뉴에 붙어요') : '옵션 없음 — 그냥 메뉴를 탭하면 기본으로 담겨요';
  }
  /* 이름 칸에 적어 둔 이름 — 「＋ 이름 추가」를 누르지 않고 메뉴를 바로 탭해도 그 이름으로 주문된다 */
  function consumeTypedPerson() {
    var inp = $('personInput');
    if (!inp) return null;
    var raw = String(inp.value || '').replace(/\s+/g, ' ').trim();
    if (!raw) return null;
    inp.value = '';
    var name = raw.slice(0, 16);
    var ex = state.people.filter(function (p) { return p.name === name; })[0];
    if (ex) { state.activePersonId = ex.id; return ex; }
    var p = { id: uid('p'), name: name };
    state.people.push(p);
    state.activePersonId = p.id;
    addRecent(name);
    return p;
  }
  function addOrder(itemId) {
    var store = curStore();
    if (!store) return;
    var item = null;
    for (var i = 0; i < store.items.length; i++) if (store.items[i].id === itemId) item = store.items[i];
    if (!item || item.out) return;
    var typed = consumeTypedPerson();
    var person = typed || activePerson();
    if (!person) {
      if (!state.people.length) {
        var anon = { id: uid('p'), name: nextAnonName() };
        state.people.push(anon);
        state.activePersonId = anon.id;
        person = anon;
      } else {
        person = state.people[0];
        state.activePersonId = person.id;
      }
    }
    if (!person) return;
    var tags = state.opts.tags.slice().sort();
    var memo = state.opts.memo.trim();
    var gaius = isGaiusStore(store);
    /* ☕ Gaius Coffee 는 주문마다 한 줄(DB gaius_orders 행) — 수량 합치지 않고 새 주문으로 저장해야
       DB에 그대로 남고(성도 폰 anon POST), 목사님 기기가 꺼져 있어도 보존된다. */
    var ex = gaius ? null : state.orders.filter(function (o) {
      return o.storeId === store.id && o.personId === person.id && o.menuId === item.id &&
        (o.temp || '') === state.opts.temp && (o.size || '') === state.opts.size &&
        (o.tags || []).slice().sort().join(',') === tags.join(',') && (o.memo || '') === memo && !o.done;
    })[0];
    var created = false;
    if (ex) { ex.qty += 1; ex.u = Date.now(); }
    else {
      created = true;
      ex = {
        id: uid('o'), storeId: store.id, personId: person.id, personName: person.name,
        menuId: item.id, menuName: item.name, unitPrice: item.price,
        temp: state.opts.temp, size: state.opts.size, tags: tags, memo: memo,
        qty: 1, done: false, at: Date.now(), u: Date.now()
      };
      state.orders.push(ex);
    }
    addRecent(person.name);
    save(); render();
    toast('✔ ' + lineLabel({ menuName: item.name, temp: state.opts.temp, size: state.opts.size, tags: tags }) + ' → ' + person.name);
    /* ☕ Gaius Coffee — 다른 기기(목사님 기기 ↔ 성도님 폰)로 실시간 전송 + DB(gaius_orders)에 영구 저장 */
    if (gaius) {
      if (created) publish('order-add', { order: ex, person: { id: person.id, name: person.name } });
      else publish('order-update', { order: ex });
      if (created) gaiusDbPostOrder(ex);
    }
  }

  /* ── 주문서 그룹 ──────────────────────────────────────── */
  function groupOrders(orders) {
    var map = {}, list = [];
    orders.forEach(function (o) {
      var key = [o.menuId, o.temp || '', o.size || '', (o.tags || []).slice().sort().join(','), (o.memo || '').trim()].join('|');
      if (!map[key]) {
        map[key] = {
          key: key, label: lineLabel(o), menuName: o.menuName, temp: o.temp, size: o.size,
          tags: o.tags || [], memo: o.memo || '', unitPrice: o.unitPrice,
          qty: 0, total: 0, doneQty: 0, people: []
        };
        list.push(map[key]);
      }
      var g = map[key];
      g.qty += o.qty;
      g.total += o.qty * o.unitPrice;
      if (o.done) g.doneQty += o.qty;
      var pp = null;
      for (var i = 0; i < g.people.length; i++) if (g.people[i].name === o.personName) pp = g.people[i];
      if (pp) pp.qty += o.qty; else g.people.push({ name: o.personName, qty: o.qty });
    });
    return list;
  }
  function personGroups(orders) {
    var map = {}, list = [];
    orders.forEach(function (o) {
      var g = map[o.personId];
      if (!g) {
        g = map[o.personId] = { id: o.personId, name: o.personName, items: [], qty: 0, total: 0, doneQty: 0 };
        list.push(g);
      }
      g.items.push(o);
      g.qty += o.qty;
      g.total += o.qty * o.unitPrice;
      if (o.done) g.doneQty += o.qty;
    });
    return list;
  }
  function ordersTotals(orders) {
    var qty = 0, total = 0, done = 0;
    orders.forEach(function (o) { qty += o.qty; total += o.qty * o.unitPrice; if (o.done) done += o.qty; });
    return { qty: qty, total: total, done: done };
  }

  function sheetTime(o) {
    var d = new Date(o.at || Date.now());
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function ordersBySeq(orders) {
    return orders.slice().sort(function (a, b) { return (a.at || 0) - (b.at || 0); });
  }
  function sheetText() {
    var store = curStore();
    var orders = curOrders();
    if (!orders.length) return '';
    var free = isFreeStore(store);
    var t = ordersTotals(orders);
    var lines = [];
    lines.push(store.name + ' 주문서');
    var d = new Date(orders[0].at || Date.now());
    lines.push(d.getFullYear() + '.' + (d.getMonth() + 1) + '.' + d.getDate() + ' ' +
      String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'));
    lines.push('');
    if (state.sheetMode === 'seq') {
      lines.push('[주문 순서대로]');
      ordersBySeq(orders).forEach(function (o, i) {
        var note = o.memo ? ' / 메모: ' + o.memo : '';
        lines.push((i + 1) + '. ' + sheetTime(o) + ' ' + o.personName + ' — ' + lineLabel(o) + ' × ' + o.qty +
          (free ? '' : ' — ' + fmtMoney(o.unitPrice * o.qty, store.currency)) + note);
      });
      lines.push('');
      lines.push('총 ' + t.qty + '잔(개)' + (free ? ' · ' + FREE_LABEL : ' · ' + fmtMoney(t.total, store.currency)));
      return lines.join('\n');
    }
    lines.push('[사람별]');
    personGroups(orders).forEach(function (pg) {
      lines.push('▸ ' + pg.name);
      pg.items.forEach(function (o) {
        var note = o.memo ? ' / 메모: ' + o.memo : '';
        lines.push('   ' + lineLabel(o) + ' × ' + o.qty + (free ? '' : ' — ' + fmtMoney(o.unitPrice * o.qty, store.currency)) + note);
      });
    });
    lines.push('');
    lines.push('[메뉴별 합계]');
    groupOrders(orders).forEach(function (g, i) {
      lines.push((i + 1) + '. ' + g.label + ' × ' + g.qty + (free ? '' : ' — ' + fmtMoney(g.total, store.currency)) + (g.memo ? ' (메모: ' + g.memo + ')' : ''));
    });
    lines.push('');
    lines.push('총 ' + t.qty + '잔(개)' + (free ? ' · ' + FREE_LABEL : ' · ' + fmtMoney(t.total, store.currency)));
    return lines.join('\n');
  }

  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.top = '0'; ta.style.left = '0'; ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus(); ta.select(); ta.setSelectionRange(0, ta.value.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }
  function copySheet() {
    var text = sheetText();
    if (!text) { toast('복사할 주문이 없어요'); return; }
    function done(ok) {
      if (ok) toast('📋 주문서를 복사했어요 — 카톡·문자에 붙여넣기 하세요');
      else toast('복사가 막혔어요 — 주문서를 길게 눌러 직접 복사해 주세요');
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(legacyCopy(text)); });
    } else done(legacyCopy(text));
  }
  function resetOrder() {
    var store = curStore();
    var orders = curOrders();
    if (!orders.length) return;
    confirmModal({
      icon: '🧹', title: '새 주문 시작',
      desc: '「' + store.name + '」 주문 ' + orders.length + '줄을 모두 지우고 새 주문을 시작할까요?',
      okText: '모두 지우기'
    }).then(function (ok) {
      if (!ok) return;
      var isG = isGaiusStore(store);
      var run = isG ? gaiusAdminOrder('clear_orders', {}) : Promise.resolve({ ok: true });
      run.then(function (r) {
        if (!r.ok) {
          if (r.cancelled) toast('🔒 PIN 입력을 취소했어요 — 주문을 지우지 않았어요');
          return;
        }
        var nowOrders = state.orders.filter(function (o) { return o.storeId === store.id; });
        nowOrders.forEach(function (o) { markOrderDeleted(o.id); });
        state.orders = state.orders.filter(function (o) { return o.storeId !== store.id; });
        state.people = state.people.filter(function (p) { return state.orders.some(function (o) { return o.personId === p.id; }); });
        state.activePersonId = null;
        state.opts = { temp: '', size: '', tags: [], memo: '' };
        if (isG) state.gaiusResetAt = Date.now();
        save(); render();
        toast('🧹 새 주문을 시작합니다');
        if (isG) publish('order-reset', { storeId: store.id, resetAt: state.gaiusResetAt });
      });
    });
  }

  /* ── 주문 노트 화면 그리기 ────────────────────────────── */
  function storeChipsHtml(withAdd) {
    var h = state.stores.map(function (s) {
      var n = s.items.length;
      return '<button type="button" class="store-chip' + (s.id === state.curStoreId ? ' on' : '') + '" role="tab" aria-selected="' + (s.id === state.curStoreId) + '" data-act="pick-store" data-id="' + esc(s.id) + '">' +
        esc(s.name) + ' <span class="n">' + n + '</span></button>';
    }).join('');
    if (withAdd) h += '<button type="button" class="store-chip store-chip-add" data-act="new-store">＋ 새 가게 추가</button>';
    return h;
  }
  function renderPeople() {
    var orders = curOrders();
    var chips = state.people.map(function (p) {
      var n = orders.filter(function (o) { return o.personId === p.id && !o.done; }).reduce(function (a, o) { return a + o.qty; }, 0);
      var active = p.id === state.activePersonId;
      var h = '<div class="pchip' + (active ? ' active' : '') + '">' +
        '<button type="button" class="pchip-main" data-act="pick-person" data-id="' + p.id + '" aria-pressed="' + active + '">' + esc(p.name) +
        (n ? '<span class="pcount">' + n + '</span>' : '') + '</button>';
      if (active) {
        h += '<button type="button" class="pchip-mini" data-act="rename-person" data-id="' + p.id + '" title="이름 바꾸기" aria-label="' + esc(p.name) + ' 이름 바꾸기">✏️</button>' +
          '<button type="button" class="pchip-mini" data-act="del-person" data-id="' + p.id + '" title="이 사람 빼기" aria-label="' + esc(p.name) + ' 빼기">✕</button>';
      }
      return h + '</div>';
    }).join('');
    if (!state.people.length) chips = '<p class="person-empty">아직 아무도 없어요 — 아래에 이름을 적거나 「＋ 익명 (1번…)」을 누르세요. 메뉴를 바로 탭해도 1번이 자동으로 생겨요.</p>';
    $('peopleChips').innerHTML = chips;

    var namesIn = state.people.map(function (p) { return p.name; });
    var recent = state.recentPeople.filter(function (n) { return namesIn.indexOf(n) < 0; }).slice(0, 10);
    $('recentRow').hidden = !recent.length;
    $('recentChips').innerHTML = recent.map(function (n) {
      return '<button type="button" class="recent-chip" data-act="add-recent" data-name="' + esc(n) + '">＋ ' + esc(n) + '</button>';
    }).join('');

    var ap = activePerson();
    $('whoHint').textContent = ap ? ('선택: ' + ap.name) : (state.people.length ? '주문할 사람을 눌러 주세요' : '');
  }
  function renderOpts() {
    document.querySelectorAll('.opt-chip').forEach(function (b) {
      var act = b.getAttribute('data-act');
      var val = b.getAttribute('data-val');
      var on = false;
      if (act === 'opt-temp') on = state.opts.temp === val;
      else if (act === 'opt-size') on = state.opts.size === val;
      else if (act === 'opt-tag') on = state.opts.tags.indexOf(val) >= 0;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
    var memoInp = $('optMemo');
    if (memoInp && document.activeElement !== memoInp) memoInp.value = state.opts.memo || '';
    $('clearOptsBtn').hidden = !(state.opts.temp || state.opts.size || state.opts.tags.length || state.opts.memo.trim());
    $('optActive').textContent = optSummary();
  }
  function renderOrder() {
    var store = curStore();
    if (!store) return;
    var free = isFreeStore(store);
    /* ☕ Gaius Coffee(무료 대접) — 2️⃣ 옵션 패널을 숨기고 1️⃣ 사람 → 2️⃣ 메뉴 로 바로 이어지게 한다 */
    if (free) {
      state.opts = { temp: '', size: '', tags: [], memo: '' };
      var memoClear = $('optMemo');
      if (memoClear) memoClear.value = '';
    }
    var optPanel = $('optPanel');
    if (optPanel) optPanel.hidden = free;
    var menuStepNum = $('menuStepNum');
    if (menuStepNum) menuStepNum.textContent = free ? '2️⃣' : '3️⃣';
    var outMode = !!state.outMode;
    $('storeChipsOrder').innerHTML = storeChipsHtml(true);
    renderPeople();
    renderOpts();
    $('orderStoreName').textContent = store.name;

    /* ☕ Gaius Coffee — 성도님 주문 링크 · 빠른 메뉴 추가 · 성도 모드 안내 */
    var gs = isGaiusStore(store);
    var shareRow = $('gaiusShareRow');
    if (shareRow) shareRow.hidden = VIEW_MEMBER || !gs;
    var qab = $('quickAddBtn');
    if (qab) {
      qab.hidden = VIEW_MEMBER;
      qab.setAttribute('aria-expanded', String(!!state.quickAddOpen));
    }
    var qbox = $('quickAddBox');
    if (qbox) qbox.hidden = VIEW_MEMBER || !state.quickAddOpen;
    var mban = $('memberBanner');
    if (mban) mban.hidden = !VIEW_MEMBER;

    var omb = $('outModeBtn');
    if (omb) {
      omb.hidden = VIEW_MEMBER;
      omb.classList.toggle('on', outMode);
      omb.setAttribute('aria-pressed', String(outMode));
      omb.textContent = outMode ? '✅ 품절 설정 끝내기' : '🚫 품절(Sold Out) 설정';
    }
    var omh = $('outModeHint');
    if (omh) omh.hidden = !outMode || VIEW_MEMBER;

    /* 🙈 숨긴 메뉴는 주문 노트·성도님 화면에서 아예 빼고 그린다 */
    var visibleItems = store.items.filter(function (it) { return !it.hidden; });
    var cats = [];
    visibleItems.forEach(function (it) { var c = it.cat || '기타'; if (cats.indexOf(c) < 0) cats.push(c); });
    if (state.catFilter !== '전체' && cats.indexOf(state.catFilter) < 0) state.catFilter = '전체';
    var chipsHtml = '<button type="button" class="chip cat-chip' + (state.catFilter === '전체' ? ' on' : '') + '" data-act="cat-filter" data-val="전체">전체 <span class="n">' + visibleItems.length + '</span></button>';
    cats.forEach(function (c) {
      var n = visibleItems.filter(function (it) { return (it.cat || '기타') === c; }).length;
      chipsHtml += '<button type="button" class="chip cat-chip' + (state.catFilter === c ? ' on' : '') + '" data-act="cat-filter" data-val="' + esc(c) + '">' + esc(c) + ' <span class="n">' + n + '</span></button>';
    });
    $('catChips').innerHTML = chipsHtml;
    $('catChips').hidden = !cats.length;

    var showCats = state.catFilter === '전체' ? cats : [state.catFilter];
    var grid = '';
    showCats.forEach(function (c) {
      var items = visibleItems.filter(function (it) { return (it.cat || '기타') === c; });
      if (!items.length) return;
      grid += '<h3 class="cat-head">' + esc(c) + ' <span class="n">' + items.length + '</span></h3>';
      items.forEach(function (it) {
        /* 품절 설정 모드에서는 품절된 메뉴도 탭할 수 있게 disabled 를 붙이지 않는다 (탭 → 품절 해제) */
        var act = outMode ? 'toggle-out-item' : 'add-order';
        var cls = 'menu-btn' + (it.out ? ' out' : '') + (outMode ? ' pick-out' : '');
        grid += '<button type="button" class="' + cls + '" data-act="' + act + '" data-id="' + it.id + '"' +
          (!outMode && it.out ? ' disabled aria-disabled="true"' : '') + '>' +
          '<span class="mb-name">' + esc(it.name) + (it.out ? '<span class="mb-out">Sold Out</span>' : '') + '</span>' +
          '<span class="mb-price' + (free ? ' free' : '') + '">' + esc(itemPriceText(it, store)) + '</span>' +
          '</button>';
      });
    });
    var mg = $('menuGrid');
    mg.className = 'menu-grid' + (outMode ? ' picking-out' : '');
    var emptyMsg = store.items.length
      ? '표시할 메뉴가 없어요 · 메뉴 관리에서 보이게 켜 주세요'
      : '이 가게에는 메뉴가 없어요. 📷 메뉴판 스캔이나 🛠 메뉴 관리에서 추가해 주세요.';
    mg.innerHTML = grid || '<p class="menu-empty">' + emptyMsg + '</p>';

    var orders = curOrders();
    var t = ordersTotals(orders);
    $('orderFab').hidden = !(orders.length && state.tab === 'order');
    $('fabCount').textContent = String(t.qty);
    $('fabTotal').textContent = free ? FREE_LABEL : fmtMoney(t.total, store.currency);
    var badge = $('tabBadgeSheet');
    badge.hidden = !t.qty;
    badge.textContent = String(t.qty);
  }

  /* ── 주문서 화면 그리기 ───────────────────────────────── */
  function renderSheet() {
    var store = curStore();
    if (!store) return;
    var free = isFreeStore(store);
    var orders = curOrders();
    var t = ordersTotals(orders);
    $('sheetStore').textContent = store.name;
    $('sheetMeta').textContent = orders.length ? ('주문 ' + orders.length + '줄 · ' + new Date(orders[0].at || Date.now()).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })) : '';
    $('sheetQty').textContent = String(t.qty);
    $('sheetTotal').textContent = free ? FREE_LABEL : fmtMoney(t.total, store.currency);
    $('sheetTotal').classList.toggle('free-money', free);
    document.querySelectorAll('.mode-toggle button').forEach(function (b) {
      var on = b.getAttribute('data-mode') === state.sheetMode;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', String(on));
    });
    $('copySheetBtn').disabled = !orders.length;
    $('resetOrderBtn').disabled = !orders.length;
    $('resetOrderBtn').hidden = VIEW_MEMBER;   /* 성도 모드에서는 전체 초기화 금지 */
    var ro = VIEW_MEMBER;                      /* 성도 주문 전용 모드 — 주문서는 읽기 전용 */

    var body = $('sheetBody');
    if (!orders.length) {
      body.innerHTML = '<div class="empty-box"><span class="big-ico" aria-hidden="true">🧾</span>' +
        '<p>아직 담긴 주문이 없어요.<br>📝 주문 노트에서 사람과 메뉴를 골라 주세요.</p>' +
        '<button type="button" class="btn primary" data-act="tab" data-tab="order">📝 주문 노트로 가기</button></div>';
      return;
    }
    var html = '';
    if (state.sheetMode === 'group') {
      html += '<p class="sheet-progress">전달 완료 <b>' + t.done + '</b> / ' + t.qty + ' — 같은 메뉴·옵션끼리 묶은 카운터 제시용 주문서</p>';
      html += '<ol class="group-list">';
      groupOrders(orders).forEach(function (g) {
        var who = g.people.map(function (p) { return p.name + ' ×' + p.qty; }).join(' · ');
        html += '<li class="group-row">' +
          '<div class="g-main">' +
            '<span class="g-label">' + esc(g.label) + '</span>' +
            '<span class="g-qty">× ' + g.qty + '</span>' +
            (free ? '' : '<span class="g-price">' + esc(fmtMoney(g.total, store.currency)) + '</span>') +
          '</div>' +
          '<div class="g-sub">' + (free ? '' : '단가 ' + esc(fmtMoney(g.unitPrice, store.currency)) + ' · ') + esc(who) +
            (g.memo ? ' · 메모: ' + esc(g.memo) : '') +
            (g.doneQty ? ' · <span class="g-done">전달 ' + g.doneQty + '/' + g.qty + '</span>' : '') +
          '</div>' +
        '</li>';
      });
      html += '</ol>';
    } else if (state.sheetMode === 'seq') {
      html += '<p class="sheet-progress">주문한 순서대로 — 먼저 주문한 것부터 1번, 2번… · 전달 완료 <b>' + t.done + '</b> / ' + t.qty + '</p>';
      html += '<ol class="seq-list">';
      ordersBySeq(orders).forEach(function (o, i) {
        if (ro) {
          html += '<li class="seq-item o-item' + (o.done ? ' done' : '') + '">' +
            '<div class="seq-top">' +
              '<span class="seq-no">' + (i + 1) + '번</span>' +
              (o.done ? '<span class="seq-done">✓ 전달</span>' : '') +
              '<span class="seq-who">' + esc(o.personName) + '</span>' +
              '<span class="seq-time">' + sheetTime(o) + '</span>' +
            '</div>' +
            '<p class="o-label">' + esc(lineLabel(o)) + (o.qty > 1 ? ' × ' + o.qty : '') + '</p>' +
            (o.memo ? '<p class="o-note">메모: ' + esc(o.memo) + '</p>' : '') +
          '</li>';
          return;
        }
        html += '<li class="seq-item o-item' + (o.done ? ' done' : '') + '">' +
          '<div class="seq-top">' +
            '<span class="seq-no">' + (i + 1) + '번</span>' +
            '<label class="o-check"><input type="checkbox" data-chg="toggle-done" data-id="' + o.id + '"' + (o.done ? ' checked' : '') + ' aria-label="' + esc(lineLabel(o)) + ' 전달 완료"></label>' +
            '<span class="seq-who">' + esc(o.personName) + '</span>' +
            '<span class="seq-time">' + sheetTime(o) + '</span>' +
          '</div>' +
          '<p class="o-label">' + esc(lineLabel(o)) + '</p>' +
          (o.memo ? '<p class="o-note">메모: ' + esc(o.memo) + '</p>' : '') +
          '<div class="o-ctrl seq-ctrl">' +
            '<div class="stepper">' +
              '<button type="button" data-act="qty-minus" data-id="' + o.id + '" aria-label="수량 줄이기">−</button>' +
              '<b>' + o.qty + '</b>' +
              '<button type="button" data-act="qty-plus" data-id="' + o.id + '" aria-label="수량 늘리기">＋</button>' +
            '</div>' +
            (free ? '' : '<span class="o-line-total">' + esc(fmtMoney(o.qty * o.unitPrice, store.currency)) + '</span>') +
            '<button type="button" class="o-del" data-act="del-order" data-id="' + o.id + '">🗑 빼기</button>' +
          '</div>' +
        '</li>';
      });
      html += '</ol>';
    } else {
      html += '<p class="sheet-progress">사람별 주문 내역 — 받거나 전달한 것에 체크하세요</p>';
      personGroups(orders).forEach(function (pg) {
        var allDone = pg.items.every(function (o) { return o.done; });
        html += '<div class="person-card">' +
          '<div class="pc-head">' +
            '<h3>' + esc(pg.name) + ' <span class="pc-count">' + pg.qty + '잔' + (free ? '' : ' · ' + esc(fmtMoney(pg.total, store.currency))) + (pg.doneQty ? ' · 전달 ' + pg.doneQty + '/' + pg.qty : '') + '</span></h3>' +
            (ro ? '' : '<button type="button" class="btn sm" data-act="person-done-all" data-id="' + pg.id + '">' + (allDone ? '↺ 모두 해제' : '☑ 모두 전달') + '</button>') +
          '</div>' +
          '<ul class="pc-items">';
        pg.items.forEach(function (o) {
          if (ro) {
            html += '<li class="o-item' + (o.done ? ' done' : '') + '">' +
              '<div class="o-top">' +
                (o.done ? '<span class="seq-done">✓ 전달</span>' : '') +
                '<div class="o-body">' +
                  '<p class="o-label">' + esc(lineLabel(o)) + (o.qty > 1 ? ' × ' + o.qty : '') + '</p>' +
                  (o.memo ? '<p class="o-note">메모: ' + esc(o.memo) + '</p>' : '') +
                '</div>' +
              '</div>' +
            '</li>';
            return;
          }
          html += '<li class="o-item' + (o.done ? ' done' : '') + '">' +
            '<div class="o-top">' +
              '<label class="o-check"><input type="checkbox" data-chg="toggle-done" data-id="' + o.id + '"' + (o.done ? ' checked' : '') + ' aria-label="' + esc(lineLabel(o)) + ' 전달 완료"></label>' +
              '<div class="o-body">' +
                '<p class="o-label">' + esc(lineLabel(o)) + '</p>' +
                '<p class="o-note">' + (free ? '' : '단가 ' + esc(fmtMoney(o.unitPrice, store.currency)) + (o.memo ? ' · ' : '')) + (o.memo ? '메모: ' + esc(o.memo) : '') + '</p>' +
              '</div>' +
            '</div>' +
            '<div class="o-ctrl">' +
              '<div class="stepper">' +
                '<button type="button" data-act="qty-minus" data-id="' + o.id + '" aria-label="수량 줄이기">−</button>' +
                '<b>' + o.qty + '</b>' +
                '<button type="button" data-act="qty-plus" data-id="' + o.id + '" aria-label="수량 늘리기">＋</button>' +
              '</div>' +
              (free ? '' : '<span class="o-line-total">' + esc(fmtMoney(o.qty * o.unitPrice, store.currency)) + '</span>') +
              '<button type="button" class="o-del" data-act="del-order" data-id="' + o.id + '">🗑 빼기</button>' +
            '</div>' +
          '</li>';
        });
        html += '</ul></div>';
      });
    }
    body.innerHTML = html;
  }

  /* ── 메뉴판 스캔 화면 그리기 ─────────────────────────── */
  function ocrRowHtml(r) {
    var store = curStore();
    var pre = store.currency === 'KRW' ? '₩' : '$';
    return '<div class="ocr-row' + (r.checked ? '' : ' unchecked') + '" data-id="' + r.id + '">' +
      '<label class="ocr-check"><input type="checkbox" data-chg="ocr-check" data-id="' + r.id + '"' + (r.checked ? ' checked' : '') + ' aria-label="반영할 메뉴 선택"></label>' +
      '<div class="ocr-fields">' +
        '<input type="text" class="ocr-name" data-inp="ocr-field" data-f="name" data-id="' + r.id + '" value="' + esc(r.name) + '" placeholder="메뉴 이름" aria-label="메뉴 이름" autocomplete="off">' +
        '<div class="ocr-sub">' +
          '<input type="text" class="ocr-cat" data-inp="ocr-field" data-f="cat" data-id="' + r.id + '" list="catList" value="' + esc(r.cat) + '" placeholder="분류" aria-label="분류" autocomplete="off">' +
          '<span class="cur-prefix" aria-hidden="true">' + pre + '</span>' +
          '<input type="text" class="ocr-price" data-inp="ocr-field" data-f="priceStr" data-id="' + r.id + '" inputmode="decimal" value="' + esc(r.priceStr) + '" placeholder="가격" aria-label="가격" autocomplete="off">' +
          '<button type="button" class="ocr-del" data-act="ocr-del-row" data-id="' + r.id + '" aria-label="이 행 삭제">✕</button>' +
        '</div>' +
        rowTagsHtml(r) +
      '</div>' +
    '</div>';
  }
  function rowTagsHtml(r) {
    var store = curStore();
    if (!String(r.name || '').trim()) return '';
    var tags = '';
    var ex = findItemByName(store, r.name);
    var np = parsePrice(r.priceStr);
    if (ex) {
      if (isFinite(np) && Math.abs(np - ex.price) > 0.0001) {
        tags += '<span class="row-tag exist">기존 메뉴 ' + esc(fmtMoney(ex.price, store.currency)) + ' → ' + esc(fmtMoney(np, store.currency)) + '</span>';
      } else tags += '<span class="row-tag exist">기존 메뉴</span>';
    } else tags += '<span class="row-tag new">새 메뉴</span>';
    if (!isFinite(np)) tags += '<span class="row-tag warn">가격 확인 필요</span>';
    return '<div class="row-tags">' + tags + '</div>';
  }
  function renderScan() {
    var store = curStore();
    if (!store) return;
    $('storeChipsScan').innerHTML = storeChipsHtml(true);
    $('scanCurrencyBtn').textContent = '통화: ' + (store.currency === 'KRW' ? '₩ 원' : '$ 달러');

    $('scanThumbs').innerHTML = state.scan.photos.map(function (ph) {
      return '<div class="thumb"><img src="' + ph.url + '" alt="올린 메뉴판 사진"><button type="button" class="thumb-x" data-act="scan-rm-photo" data-id="' + ph.id + '" aria-label="사진 빼기">✕</button></div>';
    }).join('');

    var busy = state.scan.busy;
    $('startOcrBtn').hidden = !state.scan.photos.length;
    $('startOcrBtn').disabled = busy;
    $('ocrProgress').hidden = !busy;

    var res = state.scan.results;
    var hasRaw = state.scan.raw.length > 0;
    $('ocrResultPanel').hidden = !(res.length || hasRaw) && !busy;
    var checkedN = res.filter(function (r) { return r.checked; }).length;
    $('ocrCount').textContent = res.length ? (res.length + '개 · ' + checkedN + '개 선택') : '';
    $('ocrList').innerHTML = res.map(ocrRowHtml).join('');
    $('applyOcrBtn').disabled = !checkedN || busy;
    $('applyOcrBtn').textContent = '✅ 선택한 메뉴(' + checkedN + ')로 「' + store.name + '」 업데이트';
    $('ocrRaw').textContent = state.scan.raw.join('\n\n');
    var ar = $('applyResult');
    if (state.scan.applyMsg) { ar.hidden = false; ar.innerHTML = state.scan.applyMsg; } else { ar.hidden = true; ar.innerHTML = ''; }
    $('catList').innerHTML = catsOfStore(store).map(function (c) { return '<option value="' + esc(c) + '"></option>'; }).join('');
  }

  /* ── 메뉴 관리 화면 그리기 ────────────────────────────── */
  function renderManage() {
    var store = curStore();
    if (!store) return;
    $('storeChipsManage').innerHTML = storeChipsHtml(true);
    var nameInp = $('storeNameInput');
    if (document.activeElement !== nameInp) nameInp.value = store.name;
    $('curUsdBtn').classList.toggle('on', store.currency === 'USD');
    $('curKrwBtn').classList.toggle('on', store.currency === 'KRW');

    var missing = PRESET_ORDER.filter(function (k) {
      return !state.stores.some(function (s) { return s.preset === k; });
    });
    var ph = '';
    if (store.preset && PRESET_DEFS[store.preset]) {
      ph += '<button type="button" class="link-btn" data-act="restore-preset">↺ 이 가게를 기본 프리셋 메뉴로 되돌리기</button>';
    }
    if (missing.length) {
      ph += (ph ? ' &nbsp;·&nbsp; ' : '') + '<button type="button" class="link-btn" data-act="restore-missing-presets">기본 프리셋 가게 되살리기 (' + esc(missing.map(function (k) { return PRESET_DEFS[k].name; }).join(', ')) + ')</button>';
    }
    $('presetHint').innerHTML = ph;

    var hiddenCount = store.items.filter(function (it) { return it.hidden; }).length;
    $('manageCount').textContent = store.items.length + '개' + (hiddenCount ? ' · 🙈 숨김 ' + hiddenCount + '개' : '');
    var cats = catsOfStore(store);
    var out = '';
    cats.forEach(function (c) {
      var items = store.items.filter(function (it) { return (it.cat || '기타') === c; });
      out += '<div class="manage-cat"><h3 class="cat-head">' + esc(c) + ' <span class="n">' + items.length + '</span></h3>';
      items.forEach(function (it) {
        if (state.editId === it.id) {
          out += '<div class="mitem editing" data-id="' + it.id + '">' +
            '<div class="add-menu">' +
              '<input id="editName" type="text" value="' + esc(it.name) + '" aria-label="메뉴 이름 수정" autocomplete="off">' +
              '<input id="editCat" type="text" list="catList" value="' + esc(it.cat || '') + '" aria-label="분류 수정" autocomplete="off">' +
              '<input id="editPrice" type="text" inputmode="decimal" value="' + esc(priceInputStr(it.price, store.currency)) + '" aria-label="가격 수정" autocomplete="off">' +
            '</div>' +
            '<div class="btn-row">' +
              '<button type="button" class="btn sm primary" data-act="save-item" data-id="' + it.id + '">저장</button>' +
              '<button type="button" class="btn sm" data-act="cancel-edit">취소</button>' +
            '</div>' +
          '</div>';
        } else {
          out += '<div class="mitem' + (it.out ? ' out' : '') + (it.hidden ? ' is-hidden' : '') + '" data-id="' + it.id + '">' +
            '<div class="mitem-main"><span class="mitem-name">' + esc(it.name) + (it.hidden ? '<span class="mb-hidden">🙈 숨김</span>' : '') + '</span><span class="mitem-price' + (isFreeStore(store) ? ' free' : '') + '">' + esc(itemPriceText(it, store)) + '</span></div>' +
            '<div class="mitem-ctl">' +
              '<button type="button" class="btn sm' + (it.out ? ' on' : '') + '" data-act="toggle-out" data-id="' + it.id + '">' + (it.out ? '품절 해제' : '품절') + '</button>' +
              '<button type="button" class="btn sm' + (it.hidden ? ' on' : '') + '" data-act="toggle-hidden" data-id="' + it.id + '" aria-pressed="' + (!!it.hidden) + '">' + (it.hidden ? '👁 보이기' : '🙈 숨김') + '</button>' +
              '<button type="button" class="btn sm" data-act="edit-item" data-id="' + it.id + '">✏️ 편집</button>' +
              '<button type="button" class="btn sm danger-ghost" data-act="del-item" data-id="' + it.id + '">🗑</button>' +
            '</div>' +
          '</div>';
        }
      });
      out += '</div>';
    });
    $('manageList').innerHTML = out || '<p class="menu-empty">메뉴가 없어요 — 위에서 추가하거나 📷 메뉴판 스캔을 써 보세요.</p>';
  }

  /* ── 전체 그리기 ──────────────────────────────────────── */
  function render() {
    if (!state.stores.length) return;
    renderOrder();
    renderSheet();
    renderScan();
    renderManage();
  }
  function setTab(tab, initial) {
    if (VIEW_MEMBER && tab !== 'order' && tab !== 'sheet') tab = 'order';   /* 성도 모드: 주문 노트·주문서만 */
    state.tab = tab;
    document.querySelectorAll('.screen').forEach(function (s) {
      s.hidden = s.getAttribute('data-screen') !== tab;
    });
    document.querySelectorAll('.tabbar button').forEach(function (b) {
      var on = b.getAttribute('data-tab') === tab;
      b.classList.toggle('on', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    render();
    if (!initial) window.scrollTo(0, 0);
  }

  /* ══════════════════════════════════════════════════════════
     OCR — 메뉴판 사진 글자 읽기 (Tesseract.js kor+eng)
     ══════════════════════════════════════════════════════════ */
  var ocr = { libPromise: null, worker: null, workerPromise: null, base: 0, span: 1, label: '' };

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
      }, function (e) { ocr.libPromise = null; throw e; });
    }
    return ocr.libPromise;
  }
  function ocrLog(m) {
    if (!state.scan.busy || !m) return;
    var p = Math.max(0, Math.min(1, Number(m.progress) || 0));
    var pct = Math.round((ocr.base + p * ocr.span) * 100);
    var st = String(m.status || '');
    if (st.indexOf('recognizing text') >= 0) {
      setOcrProgress(ocr.label + ' ' + Math.round(p * 100) + '%', pct);
    } else {
      var lab = st.indexOf('traineddata') >= 0 ? '📚 글자 사전 불러오는 중 (처음 한 번만)…' : '⚙️ 글자 인식 엔진 준비 중…';
      setOcrProgress(lab, pct);
    }
  }
  function ensureWorker() {
    return ensureOcrLib().then(function (T) {
      if (ocr.worker) return ocr.worker;
      if (!ocr.workerPromise) {
        ocr.workerPromise = T.createWorker('kor+eng', 1, {
          workerPath: TESS.worker,
          corePath: TESS.core,
          langPath: TESS.lang,
          logger: ocrLog
        }).then(function (w) {
          ocr.worker = w;
          return w.setParameters({ preserve_interword_spaces: '1' }).catch(function () {}).then(function () { return w; });
        }, function (e) { ocr.workerPromise = null; throw e; });
      }
      return ocr.workerPromise;
    });
  }
  function setOcrProgress(label, pct) {
    var l = $('ocrLabel'), f = $('ocrFill'), b = $('ocrBar');
    if (l) l.textContent = label;
    if (f) f.style.width = Math.max(0, Math.min(100, pct)) + '%';
    if (b) b.setAttribute('aria-valuenow', String(Math.round(pct)));
  }

  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('image load failed')); };
      img.src = src;
    });
  }
  function readFileDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = function () { reject(new Error('file read failed')); };
      r.readAsDataURL(file);
    });
  }

  /* 흑백 + 대비 늘이기(2%~98% 구간) — 형광등 반사·그림자가 있어도 글자가 또렷해짐 */
  function buildOcrCanvas(img) {
    var w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height;
    var scale = w0 > 2600 ? 2600 / w0 : (w0 < 1000 ? Math.min(2, 1400 / w0) : 1);
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w0 * scale));
    c.height = Math.max(1, Math.round(h0 * scale));
    var ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, c.width, c.height);
    var id = ctx.getImageData(0, 0, c.width, c.height);
    var d = id.data, n = c.width * c.height;
    var lum = new Uint8ClampedArray(n), hist = new Uint32Array(256);
    for (var i = 0, p = 0; i < n; i++, p += 4) {
      var g = Math.round(0.299 * d[p] + 0.587 * d[p + 1] + 0.114 * d[p + 2]);
      lum[i] = g; hist[g]++;
    }
    var lo = 0, hi = 255, acc = 0, cut = Math.max(1, Math.floor(n * 0.02));
    for (var v = 0; v < 256; v++) { acc += hist[v]; if (acc >= cut) { lo = v; break; } }
    acc = 0;
    for (v = 255; v >= 0; v--) { acc += hist[v]; if (acc >= cut) { hi = v; break; } }
    if (hi - lo < 40) { lo = 0; hi = 255; }
    var k = 255 / (hi - lo);
    for (i = 0, p = 0; i < n; i++, p += 4) {
      var v2 = (lum[i] - lo) * k;
      v2 = v2 < 0 ? 0 : (v2 > 255 ? 255 : v2);
      d[p] = d[p + 1] = d[p + 2] = v2;
      d[p + 3] = 255;
    }
    ctx.putImageData(id, 0, 0);
    return c;
  }

  /* 세로로 나뉜 여러 칸(COFFEE | TEA | MILK | COOLERS)을 자동으로 찾는다.
     위쪽 가게 이름 머리글은 빼고, 아래쪽 띠에서 글자가 없는 세로 여백을 찾아 칸을 나눔. */
  function detectColumns(canvas) {
    var W = canvas.width, H = canvas.height;
    var ctx = canvas.getContext('2d', { willReadFrequently: true });
    var d = ctx.getImageData(0, 0, W, H).data;
    var DARK = 135;
    var row = new Uint32Array(H);
    var y, x;
    for (y = 0; y < H; y++) {
      var cnt = 0, off = y * W * 4;
      for (x = 0; x < W; x++) if (d[off + x * 4] < DARK) cnt++;
      row[y] = cnt;
    }
    var minRow = Math.max(3, Math.round(W * 0.004));
    var maxRow = Math.round(W * 0.25);   /* 화면 전체를 덮는 진한 띠(테두리·배경·구분선)는 글자 줄에서 뺀다 */
    var tol = Math.max(8, Math.round(H * 0.03));
    /* 글자 줄들을 이어 붙이고(줄 사이 여백 무시) 가장 큰 글자 덩어리의 위·아래를 메뉴 영역으로 */
    var clusters = [], curTop = -1, curBot = -1;
    for (y = 0; y < H; y++) {
      if (!(row[y] >= minRow && row[y] <= maxRow)) continue;
      if (curTop < 0) { curTop = y; curBot = y; }
      else if (y - curBot <= tol) curBot = y;
      else { clusters.push([curTop, curBot]); curTop = y; curBot = y; }
    }
    if (curTop >= 0) clusters.push([curTop, curBot]);
    if (!clusters.length) return { top: 0, bottom: H, cols: null };
    clusters.sort(function (a, b) { return (b[1] - b[0]) - (a[1] - a[0]); });
    var top = clusters[0][0], bottom = clusters[0][1];
    var ch = bottom - top + 1;
    var bandTop = top + Math.round(ch * 0.30);
    var bandBottom = bottom;
    var bandH = bandBottom - bandTop + 1;
    if (bandH < 20) return { top: top, bottom: bottom, cols: null };

    var band = new Uint32Array(W);
    for (x = 0; x < W; x++) {
      var c = 0;
      for (y = bandTop; y <= bandBottom; y++) if (d[(y * W + x) * 4] < DARK) c++;
      band[x] = c;
    }
    var gapThr = 1;   /* 그 세로줄에 어두운 점이 2개 이상 있으면 글자가 있는 칸으로 본다(점선 리더까지 이어 짐) */
    var segs = [], inSeg = false, s = 0;
    for (x = 0; x < W; x++) {
      var ink = band[x] > gapThr;
      if (ink && !inSeg) { s = x; inSeg = true; }
      else if (!ink && inSeg) { inSeg = false; segs.push({ x0: s, x1: x }); }
    }
    if (inSeg) segs.push({ x0: s, x1: W });
    var mergeGap = Math.round(W * 0.02);
    var merged = [];
    segs.forEach(function (sg) {
      if (merged.length && sg.x0 - merged[merged.length - 1].x1 < mergeGap) merged[merged.length - 1].x1 = sg.x1;
      else merged.push({ x0: sg.x0, x1: sg.x1 });
    });
    var minW = Math.round(W * 0.07);
    var cols = merged.filter(function (cc) { return (cc.x1 - cc.x0) >= minW; });
    var cover = cols.reduce(function (a, cc) { return a + (cc.x1 - cc.x0); }, 0) / W;
    if (cols.length < 2 || cols.length > 6 || cover < 0.5) return { top: top, bottom: bottom, cols: null };
    return { top: top, bottom: bottom, cols: cols };
  }

  function cutRegion(canvas, x0, x1, y0, y1, targetW) {
    var W = canvas.width, H = canvas.height;
    var padX = Math.round(W * 0.008), padY = Math.round(H * 0.006);
    x0 = Math.max(0, Math.floor(x0 - padX)); x1 = Math.min(W, Math.ceil(x1 + padX));
    y0 = Math.max(0, Math.floor(y0 - padY)); y1 = Math.min(H, Math.ceil(y1 + padY));
    var sw = Math.max(1, x1 - x0), sh = Math.max(1, y1 - y0);
    var scale = 1;
    if (targetW && targetW > sw) scale = Math.min(2.5, targetW / sw);
    var out = document.createElement('canvas');
    out.width = Math.max(1, Math.round(sw * scale));
    out.height = Math.max(1, Math.round(sh * scale));
    var ctx = out.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, out.width, out.height);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(canvas, x0, y0, sw, sh, 0, 0, out.width, out.height);
    return out;
  }

  /* 지역 평균(적분 이미지)보다 k 만큼 어두우면 검정, 아니면 흰색 — 형광등 반사·그림자까지 잡아 주는 적응 이진화 */
  function adaptiveBinarize(canvas, win, k) {
    var W = canvas.width, H = canvas.height;
    var ctx = canvas.getContext('2d', { willReadFrequently: true });
    var id = ctx.getImageData(0, 0, W, H);
    var d = id.data;
    var I = new Float64Array((W + 1) * (H + 1));
    var y, x, rs;
    for (y = 0; y < H; y++) {
      rs = 0;
      var rowOff = y * W * 4, iOff = y * (W + 1), iOff2 = (y + 1) * (W + 1);
      for (x = 0; x < W; x++) {
        rs += d[rowOff + x * 4];
        I[iOff2 + x + 1] = I[iOff + x + 1] + rs;
      }
    }
    var hw = Math.max(2, Math.floor(win / 2));
    for (y = 0; y < H; y++) {
      var y0 = y - hw < 0 ? 0 : y - hw, y1 = y + hw >= H ? H - 1 : y + hw;
      var r0 = y0 * (W + 1), r1 = (y1 + 1) * (W + 1);
      for (x = 0; x < W; x++) {
        var x0 = x - hw < 0 ? 0 : x - hw, x1 = x + hw >= W ? W - 1 : x + hw;
        var area = (x1 - x0 + 1) * (y1 - y0 + 1);
        var sum = I[r1 + x1 + 1] - I[r0 + x1 + 1] - I[r1 + x0] + I[r0 + x0];
        var p = (y * W + x) * 4;
        var v = d[p] < (sum / area - k) ? 0 : 255;
        d[p] = d[p + 1] = d[p + 2] = v; d[p + 3] = 255;
      }
    }
    ctx.putImageData(id, 0, 0);
    return canvas;
  }

  /* ── OCR 글자 → 메뉴 추출 ─────────────────────────────── */
  function normalizeLeader(line) {
    return String(line || '')
      .replace(/\u00a0/g, ' ')
      .replace(/[·•*_~=]{2,}/g, ' ... ')
      .replace(/\s+[-–—]{2,}\s+/g, ' ... ')
      .replace(/(?:^|\s)\.(?:\s*\.)+(?=\s|$)/g, ' ... ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  /* 한 토큰이 가격인지 살펴본다: $3.50 · 3.50 · 5.5 · 550 · 12,000 · 12,000원 · ₩12,000 */
  function priceOfToken(tok) {
    if (!tok) return null;
    var t = String(tok).replace(/[|"'`()]/g, '').trim();
    if (!t) return null;
    t = t.replace(/^§/, '$');
    if (/^0\d+$/.test(t)) return null;   /* 006 처럼 0으로 시작하는 정수는 가격이 아니라 점선 잡음 */
    var krw = false;
    if (/원$/.test(t) || /^[₩]/.test(t)) krw = true;
    t = t.replace(/^[$₩]/, '').replace(/원$/, '');
    if (!/^\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?$/.test(t) && !/^\d+(?:\.\d{1,3})?$/.test(t)) return null;
    var v = parseFloat(t.replace(/,/g, ''));
    if (!isFinite(v) || v <= 0) return null;
    if (t.indexOf(',') >= 0 || v >= 1000) krw = true;
    if (!krw && v > 999) return null;
    if (v > 100000) return null;
    return { value: v, krw: krw };
  }
  /* "3." + "50" → "3.50", "$" + "3.50" → "$3.50" 처럼 OCR이 끊어 놓은 가격을 다시 붙인다 */
  function prejoinTokens(toks) {
    var out = [];
    for (var i = 0; i < toks.length; i++) {
      var t = toks[i];
      if ((t === '$' || t === '₩') && i + 1 < toks.length) { toks[i + 1] = t + toks[i + 1]; continue; }
      if (/^[$₩]?\d{1,3}\.$/.test(t) && i + 1 < toks.length && /^\d{1,2}$/.test(toks[i + 1])) {
        toks[i + 1] = t + toks[i + 1]; continue;
      }
      out.push(t);
    }
    return out;
  }
  /* 이름 조각 토큰들 → 메뉴 이름. 점선 리더(...... 또는 점선을 잘못 읽은 글자)가 나오면 거기서 이름을 끝낸다 */
  function nameFromTokens(toks) {
    var parts = [];
    for (var i = 0; i < toks.length; i++) {
      var t = toks[i];
      if (/\.{2,}|…/.test(t)) {
        var head = t.replace(/(?:\.{2,}|…).*$/, '');
        if (/[A-Za-z가-힣]/.test(head)) parts.push(head);
        break;
      }
      if (/^[\-–—_:;,|•·*_~^"'`\/]+$/.test(t)) continue;
      if (/^\d{3,}$/.test(t)) continue;
      parts.push(t);
    }
    return cleanItemName(parts.join(' '));
  }
  function detectHeader(clean) {
    if (!clean || clean.length > 34) return '';
    var letters = clean.replace(/^[^A-Za-z]+/, '').replace(/[^A-Za-z]+$/, '');
    if (!letters) return '';
    if (/^add[\s\-]?ons?$/i.test(letters) || /^add[\s\-]?ons?$/i.test(clean)) return 'Add-ons';
    if (letters.length >= 3 && letters.length <= 30 && /^[A-Za-z][A-Za-z &/\-]*$/.test(letters) &&
      letters === letters.toUpperCase() && /[A-Z]{3,}/.test(letters)) return letters.replace(/\s+/g, ' ').trim();
    return '';
  }
  function isSubLabel(s) {
    if (!s || s.length < 2 || s.length > 28) return false;
    if (/\d/.test(s)) return false;
    if (!/^[가-힣A-Za-z][가-힣A-Za-z0-9 /&+\-().,;'’]*$/.test(s)) return false;
    if (!/^[A-Z가-힣]/.test(s)) return false;
    if ((s.match(/[A-Za-z가-힣]/g) || []).length < 2) return false;
    return true;
  }
  function parseMenuText(raw, defaultCat) {
    var lines = String(raw || '').replace(/\r/g, '').split('\n');
    var cat = defaultCat || '';
    var out = [];
    var last = null, lastPending = false, prevBlank = true;
    for (var li = 0; li < lines.length; li++) {
      var lead = normalizeLeader(lines[li]);
      if (!lead) { prevBlank = true; continue; }
      var toks = prejoinTokens(lead.split(' '));
      var found = [];
      var nameStart = 0;
      for (var i = 0; i < toks.length; i++) {
        var pr = priceOfToken(toks[i]);
        if (!pr) continue;
        var chunk = toks.slice(nameStart, i);
        var name = nameFromTokens(chunk);
        if (name && hasLetter(name) && name.length >= 2 && (name.match(/[A-Za-z가-힣]/g) || []).length >= 2) {
          found.push({ name: name, price: pr.value, krw: pr.krw });
        } else if (found.length) {
          /* 점선 리더 뒤의 숫자 → 앞 메뉴의 진짜 가격으로 바꿔 줌
             예: "French Vanilla 13106 ...... 6.00" → French Vanilla = 6.00 */
          found[found.length - 1].price = pr.value;
          found[found.length - 1].krw = pr.krw;
        }
        nameStart = i + 1;
      }
      if (found.length) {
        found.forEach(function (f) {
          out.push({ name: f.name, price: f.price, krw: f.krw, cat: cat });
          last = out[out.length - 1];
          lastPending = true;
        });
        prevBlank = false;
        continue;
      }
      // 가격 없는 줄 → 분류 제목 / 앞 메뉴의 둘째 줄 / 무시
      var clean = cleanItemName(lead);
      if (!clean) { prevBlank = false; continue; }
      var hdr = detectHeader(clean);
      if (hdr) { cat = hdr; last = null; lastPending = false; prevBlank = false; continue; }
      if (last && lastPending && !prevBlank && isSubLabel(clean)) {
        if (last.name.toLowerCase().indexOf(clean.toLowerCase()) < 0) last.name = last.name + ' (' + clean + ')';
        lastPending = false; prevBlank = false; continue;
      }
      if (/^[가-힣][가-힣\s]{1,8}$/.test(clean) && clean.trim().split(/\s+/).length <= 2) {
        cat = clean.trim(); last = null; lastPending = false; prevBlank = false; continue;
      }
      lastPending = false; prevBlank = false;
    }
    return out;
  }
  function finalizeOcrResults(items) {
    var store = curStore();
    var usd = store && store.currency === 'USD';
    var out = [], seen = {};
    (items || []).forEach(function (it) {
      var name = cleanItemName(it.name);
      if (!name || name.length < 2 || name.length > 70) return;
      if ((name.match(/[A-Za-z가-힣]/g) || []).length < 2) return;
      /* 메뉴 이름에 쓸 수 없는 기호가 섞여 있으면 OCR 잡음으로 보고 버린다 */
      if (!/^[A-Za-z가-힣\u00C0-\u00FF0-9 &\/+\-().,'’·:]+$/.test(name)) return;
      var key = normName(name);
      if (!key || seen[key]) return;
      seen[key] = 1;
      var krw = !!it.krw;
      var val = it.price;
      /* 달러 메뉴에서 소수점이 빠진 "550" 은 5.50 으로 본다 */
      if (usd && !krw && Number.isInteger(val) && val >= 100 && val <= 999) val = val / 100;
      out.push({
        id: uid('r'),
        checked: true,
        name: name,
        priceStr: krw ? String(Math.round(val)).replace(/\B(?=(\d{3})+(?!\d))/g, ',') : (Math.round(val * 100) / 100).toFixed(2),
        krw: krw,
        cat: String(it.cat || '').trim()
      });
    });
    return out;
  }

  function startOcr() {
    if (state.scan.busy || !state.scan.photos.length) return;
    state.scan.busy = true;
    state.scan.results = [];
    state.scan.raw = [];
    state.scan.applyMsg = '';
    renderScan();
    ocr.base = 0; ocr.span = 0.03; ocr.label = '⚙️ 준비 중';
    setOcrProgress('⏳ OCR 준비 중…', 1);
    var photos = state.scan.photos.slice();
    var all = [];
    ensureWorker().then(function (worker) {
      var chain = Promise.resolve();
      photos.forEach(function (ph, pi) {
        chain = chain.then(function () {
          ocr.label = '📖 사진 ' + (pi + 1) + '/' + photos.length + ' 글자 읽는 중';
          return loadImage(ph.url).then(function (img) {
            var canvas = buildOcrCanvas(img);
            var det = detectColumns(canvas);
            if (det.cols && det.cols.length >= 2) {
              var cols = det.cols;
              var cchain = Promise.resolve();
              cols.forEach(function (col, ci) {
                cchain = cchain.then(function () {
                  ocr.base = (pi + ci / cols.length) / photos.length;
                  ocr.span = (1 / cols.length) / photos.length;
                  ocr.label = '📖 사진 ' + (pi + 1) + ' · ' + (ci + 1) + '/' + cols.length + '칸 읽는 중';
                  setOcrProgress(ocr.label + '…', Math.round(ocr.base * 100));
                  var strip = cutRegion(canvas, col.x0, col.x1, det.top, det.bottom, 650);
                  adaptiveBinarize(strip, 35, 10);
                  return worker.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' }).then(function () {
                    return worker.recognize(strip);
                  }).then(function (res) {
                    var txt = (res && res.data && res.data.text) || '';
                    state.scan.raw.push('── 사진 ' + (pi + 1) + ' · 칸 ' + (ci + 1) + ' ──\n' + txt);
                    all = all.concat(parseMenuText(txt, ''));
                  });
                });
              });
              return cchain;
            }
            ocr.base = pi / photos.length;
            ocr.span = 1 / photos.length;
            ocr.label = '📖 사진 ' + (pi + 1) + '/' + photos.length + ' 글자 읽는 중';
            var whole = cutRegion(canvas, 0, canvas.width, det.top, det.bottom, 1500);
            adaptiveBinarize(whole, 51, 10);
            return worker.setParameters({ tessedit_pageseg_mode: '3', preserve_interword_spaces: '1' }).then(function () {
              return worker.recognize(whole);
            }).then(function (res) {
              var txt = (res && res.data && res.data.text) || '';
              state.scan.raw.push('── 사진 ' + (pi + 1) + ' ──\n' + txt);
              all = all.concat(parseMenuText(txt, ''));
            });
          });
        });
      });
      return chain;
    }).then(function () {
      state.scan.results = finalizeOcrResults(all);
      state.scan.busy = false;
      renderScan();
      if (!state.scan.results.length) {
        toast('메뉴를 찾지 못했어요 — 「읽은 글자 그대로 보기」를 보시거나 ＋ 행 추가로 직접 넣어 주세요');
      } else {
        toast('🔍 메뉴 ' + state.scan.results.length + '개를 읽었어요 — 확인 후 업데이트하세요');
      }
      var rp = $('ocrResultPanel');
      if (rp && !rp.hidden) rp.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }).catch(function () {
      state.scan.busy = false;
      renderScan();
      toast('글자를 읽지 못했어요 — 인터넷 연결을 확인하거나 🛠 메뉴 관리에서 직접 추가해 주세요');
    });
  }

  function findItemByName(store, name) {
    var k = normName(name);
    if (!k) return null;
    for (var i = 0; i < store.items.length; i++) if (normName(store.items[i].name) === k) return store.items[i];
    return null;
  }
  function resolveCat(store, rawCat) {
    var c = String(rawCat || '').trim();
    if (!c) return '';
    if (/^add[\s\-]?ons?$/i.test(c)) c = 'Add-ons';
    var lc = c.toLowerCase();
    var existing = catsOfStore(store).filter(function (x) { return x.toLowerCase() === lc; })[0];
    if (existing) return existing;
    return c;   /* 메뉴판에 적힌 분류 이름(COFFEE·TEA·MILK·COOLERS…)을 그대로 쓴다 */
  }
  function applyOcr() {
    var store = curStore();
    var sel = state.scan.results.filter(function (r) { return r.checked && String(r.name || '').trim(); });
    if (!sel.length) { toast('반영할 메뉴를 먼저 체크해 주세요'); return; }
    var overwrite = $('ocrOverwrite').checked;
    var added = 0, updated = 0, kept = 0, skipped = 0;
    var krwCount = sel.filter(function (r) { return r.krw; }).length;
    var newCurrency = store.currency;
    if (krwCount > sel.length / 2 && store.currency !== 'KRW') newCurrency = 'KRW';
    /* DB 반영이 성공한 뒤에만 실제 메뉴를 바꿈 — 초안(draft)에 먼저 계산해 둔다 */
    var draft = {
      id: store.id, name: store.name, currency: newCurrency, preset: store.preset,
      items: store.items.map(function (it) { return { id: it.id, name: it.name, price: it.price, cat: it.cat, out: !!it.out, hidden: !!it.hidden }; })
    };
    sel.forEach(function (r) {
      var name = cleanItemName(r.name);
      var price = parsePrice(r.priceStr);
      if (!name || !isFinite(price) || price < 0) { skipped++; return; }
      var cat = resolveCat(draft, r.cat);
      var ex = findItemByName(draft, name);
      if (ex) {
        if (overwrite) {
          var changed = Math.abs(ex.price - price) > 0.0001 || (cat && cat !== ex.cat);
          ex.price = price;
          if (cat) ex.cat = cat;
          if (changed) updated++; else kept++;
        } else kept++;
      } else {
        draft.items.push({ id: uid('i'), name: name, price: price, cat: cat || '기타', out: false, hidden: false });
        added++;
      }
    });
    gaiusAdminFullMenu(draft).then(function (res) {
      if (!res.ok) {
        if (res.cancelled) toast('🔒 PIN 입력을 취소했어요 — 메뉴를 바꾸지 않았어요');
        return;
      }
      store.items = draft.items;
      store.currency = newCurrency;
      save();
      render();
      publishMenu(store);
      state.scan.applyMsg = '✅ 「' + esc(store.name) + '」 메뉴 업데이트 완료 — 새 메뉴 <b>' + added + '</b>개 추가 · 가격·분류 갱신 <b>' + updated + '</b>개' +
        (kept ? ' · 그대로 ' + kept + '개' : '') + (skipped ? ' · 가격 없음 ' + skipped + '개 건너뜀' : '') +
        '<br><button type="button" class="btn sm primary go" data-act="tab" data-tab="order">📝 주문 노트에서 새 메뉴로 주문하기 →</button>';
      renderScan();
      toast('✅ 메뉴 업데이트: 새 메뉴 ' + added + '개 · 갱신 ' + updated + '개');
    });
  }

  /* ── 가게 관리 ────────────────────────────────────────── */
  function newStore() {
    textModal({ icon: '🏪', title: '새 가게 추가', desc: '새 가게 이름을 입력해 주세요. (예: ☕ 스타벅스 세리토스, 🍜 라멘집)', placeholder: '가게 이름', okText: '추가' }).then(function (raw) {
      if (raw === null) return;
      var name = String(raw).replace(/\s+/g, ' ').trim().slice(0, 40);
      if (!name) { toast('가게 이름을 입력해 주세요'); return; }
      var st = { id: uid('s'), name: name, currency: 'USD', preset: '', items: [] };
      state.stores.push(st);
      state.curStoreId = st.id;
      state.catFilter = '전체';
      save(); render();
      toast('🏪 「' + name + '」 가게를 추가했어요 — 📷 메뉴판 사진을 올려 보세요');
    });
  }
  function renameStore() {
    var st = curStore();
    textModal({ icon: '✏️', title: '가게 이름 바꾸기', desc: '새 가게 이름을 입력해 주세요.', value: st.name, okText: '저장' }).then(function (raw) {
      if (raw === null) return;
      var name = String(raw).replace(/\s+/g, ' ').trim().slice(0, 40);
      if (!name) return;
      st.name = name; save(); render();
      toast('이름을 바꿨어요: ' + name);
    });
  }
  function delStore() {
    var st = curStore();
    if (state.stores.length <= 1) { toast('가게가 하나뿐이라 지울 수 없어요 — 새 가게를 먼저 추가해 주세요'); return; }
    var n = state.orders.filter(function (o) { return o.storeId === st.id; }).length;
    confirmModal({
      icon: '🗑', title: '가게 삭제',
      desc: '「' + st.name + '」 가게를 메뉴' + (n ? '와 주문 ' + n + '줄' : '') + '까지 모두 지울까요?',
      okText: '지우기'
    }).then(function (ok) {
      if (!ok) return;
      var sid = st.id;
      state.stores = state.stores.filter(function (s) { return s.id !== sid; });
      state.orders = state.orders.filter(function (o) { return o.storeId !== sid; });
      state.people = state.people.filter(function (p) { return state.orders.some(function (o) { return o.personId === p.id; }); });
      if (st.preset && state.dismissedPresets.indexOf(st.preset) < 0) state.dismissedPresets.push(st.preset);
      state.curStoreId = state.stores[0].id;
      state.catFilter = '전체';
      state.outMode = false;
      save(); render();
      toast('🗑 「' + st.name + '」 가게를 지웠어요');
    });
  }
  function setCurrency(cur) {
    var st = curStore();
    if (st.currency === cur) return;
    st.currency = cur; save(); render();
    toast('통화를 ' + (cur === 'KRW' ? '원(₩)' : '달러($)') + '으로 바꿨어요');
  }
  function restorePreset() {
    var st = curStore();
    if (!st.preset || !PRESET_DEFS[st.preset]) return;
    var presetItems = makePresetItems(st.preset);
    confirmModal({
      icon: '↺', title: '기본 프리셋 메뉴로 되돌리기',
      desc: '「' + st.name + '」의 메뉴를 기본 프리셋 메뉴 ' + presetItems.length + '개로 되돌릴까요?\n지금 메뉴는 사라집니다.',
      okText: '되돌리기'
    }).then(function (ok) {
      if (!ok) return;
      var newCurrency = PRESET_DEFS[st.preset].currency;
      var draft = { id: st.id, name: st.name, currency: newCurrency, preset: st.preset, items: presetItems };
      gaiusAdminFullMenu(draft).then(function (r) {
        if (!r.ok) {
          if (r.cancelled) toast('🔒 PIN 입력을 취소했어요 — 메뉴를 되돌리지 않았어요');
          return;
        }
        st.items = presetItems;
        st.currency = newCurrency;
        save(); render();
        publishMenu(st);
        toast('↺ 기본 프리셋 메뉴로 되돌렸어요');
      });
    });
  }
  function restoreMissingPresets() {
    var missingKeys = PRESET_ORDER.filter(function (k) {
      return !state.stores.some(function (s) { return s.preset === k; });
    });
    if (!missingKeys.length) return;
    var newStores = missingKeys.map(makePresetStore);
    var gs = gaiusStore() || newStores.filter(function (s) { return s.preset === FREE_PRESET; })[0] || null;
    var run = gs ? gaiusAdminFullMenu(gs) : Promise.resolve({ ok: true });
    run.then(function (r) {
      if (!r.ok) {
        if (r.cancelled) toast('🔒 PIN 입력을 취소했어요 — 가게를 되살리지 않았어요');
        return;
      }
      newStores.forEach(function (s) { state.stores.push(s); });
      missingKeys.forEach(function (k) {
        state.dismissedPresets = state.dismissedPresets.filter(function (x) { return x !== k; });
      });
      save(); render();
      if (gaiusStore()) publishMenu(gaiusStore());
      toast('기본 프리셋 가게 ' + newStores.length + '곳을 되살렸어요');
    });
  }

  /* ── 메뉴 직접 편집 ──────────────────────────────────── */
  function addItemFromForm() {
    var store = curStore();
    var name = $('newItemName').value.replace(/\s+/g, ' ').trim();
    var cat = $('newItemCat').value.trim();
    var pstr = $('newItemPrice').value.trim();
    if (!name) { toast('메뉴 이름을 적어 주세요'); $('newItemName').focus(); return; }
    var price = parsePrice(pstr);
    if (!isFinite(price)) { toast('가격을 숫자로 적어 주세요 (예: 5.50 또는 12000)'); $('newItemPrice').focus(); return; }
    if (!cat) cat = catsOfStore(store)[0] || '기타';
    var ex = findItemByName(store, name);
    var target = ex || { id: uid('i'), name: name, price: price, cat: cat, out: false, hidden: false };
    var row = { id: target.id, name: name, cat: menuCatForDb({ cat: cat, hidden: !!target.hidden }), out: !!target.out, sort_order: ex ? store.items.indexOf(ex) : store.items.length };
    gaiusAdminMenu('upsert_menu', row, store).then(function (r) {
      if (!r.ok) {
        if (r.cancelled) toast('🔒 PIN 입력을 취소했어요 — 메뉴를 바꾸지 않았어요');
        return;
      }
      var ex2 = findItemByName(store, name);
      if (ex2) { ex2.price = price; ex2.cat = cat; toast('이미 있는 메뉴 — 가격·분류를 바꿨어요'); }
      else { store.items.push(target); toast('＋ ' + name + ' 추가'); }
      $('newItemName').value = ''; $('newItemPrice').value = '';
      save(); render();
      publishMenu(store);
      $('newItemName').focus();
    });
  }
  function saveItemEdit(id) {
    var store = curStore();
    var it = store.items.filter(function (x) { return x.id === id; })[0];
    if (!it) return;
    var name = $('editName').value.replace(/\s+/g, ' ').trim();
    var cat = $('editCat').value.trim();
    var price = parsePrice($('editPrice').value);
    if (!name) { toast('메뉴 이름을 적어 주세요'); return; }
    if (!isFinite(price)) { toast('가격을 숫자로 적어 주세요'); return; }
    var newCat = cat || it.cat || '기타';
    var row = { id: it.id, name: name, cat: menuCatForDb({ cat: newCat, hidden: !!it.hidden }), out: !!it.out, sort_order: store.items.indexOf(it) };
    gaiusAdminMenu('upsert_menu', row, store).then(function (r) {
      if (!r.ok) {
        if (r.cancelled) toast('🔒 PIN 입력을 취소했어요 — 메뉴를 바꾸지 않았어요');
        return;
      }
      var cur = store.items.filter(function (x) { return x.id === id; })[0];
      if (cur) { cur.name = name; cur.cat = newCat; cur.price = price; }
      state.editId = null;
      save(); render();
      publishMenu(store);
      toast('저장했어요');
    });
  }
  function delItem(id) {
    var store = curStore();
    var it = store.items.filter(function (x) { return x.id === id; })[0];
    if (!it) return;
    confirmModal({ icon: '🗑', title: '메뉴 삭제', desc: '「' + it.name + '」 메뉴를 지울까요?', okText: '지우기' }).then(function (ok) {
      if (!ok) return;
      gaiusAdminMenu('delete_menu', { id: id }, store).then(function (r) {
        if (!r.ok) {
          if (r.cancelled) toast('🔒 PIN 입력을 취소했어요 — 메뉴를 지우지 않았어요');
          return;
        }
        store.items = store.items.filter(function (x) { return x.id !== id; });
        save(); render();
        publishMenu(store);
        toast('🗑 「' + it.name + '」 메뉴를 지웠어요');
      });
    });
  }

  /* ── JSON 백업/복원 ─────────────────────────────────── */
  function exportJson() {
    var data = {
      v: 1, app: 'order-note', exportedAt: new Date().toISOString(),
      stores: state.stores, curStoreId: state.curStoreId,
      people: state.people, orders: state.orders, recentPeople: state.recentPeople
    };
    var d = new Date();
    var fname = 'order-note-backup-' + d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0') + '.json';
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = fname;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
    toast('⬇ ' + fname + ' 백업 파일을 내려받았어요');
  }
  function handleImportFile(file) {
    if (!file) return;
    var fr = new FileReader();
    fr.onload = function () {
      var data = null;
      try { data = JSON.parse(String(fr.result || '')); } catch (e) { data = null; }
      if (!data || !Array.isArray(data.stores)) { toast('이 파일은 주문 노트 백업 JSON이 아니에요'); return; }
      state.importPending = data;
      var items = 0;
      data.stores.forEach(function (s) { items += Array.isArray(s.items) ? s.items.length : 0; });
      $('importInfo').textContent = '불러온 백업: 가게 ' + data.stores.length + '곳 · 메뉴 ' + items + '개 · 주문 ' + ((data.orders || []).length) + '줄 — 어떻게 합칠까요?';
      $('importBox').hidden = false;
    };
    fr.readAsText(file);
  }
  function cloneStoresForDraft(list) {
    return list.map(function (s) {
      return {
        id: s.id, name: s.name, currency: s.currency, preset: s.preset || '', menuAt: Number(s.menuAt) || 0,
        items: (s.items || []).map(function (it) { return { id: it.id, name: it.name, price: it.price, cat: it.cat, out: !!it.out, hidden: !!it.hidden }; })
      };
    });
  }
  function importApply(mode) {
    var data = state.importPending;
    if (!data) return;
    var stores = data.stores.map(sanitizeStore).filter(function (s) { return s && s.id; });
    var ask = mode === 'replace' ? confirmModal({
      icon: '♻️', title: '백업으로 새로 바꾸기',
      desc: '지금 있는 가게 ' + state.stores.length + '곳과 주문을 모두 지우고 백업(' + stores.length + '곳)으로 바꿀까요?',
      okText: '새로 바꾸기'
    }) : Promise.resolve(true);
    ask.then(function (ok) {
      if (!ok) return;
      var ns, no, np, nr, nc, na;
      if (mode === 'replace') {
        ns = stores.length ? stores : cloneStoresForDraft(state.stores);
        no = Array.isArray(data.orders) ? data.orders.map(sanitizeOrder).filter(function (o) { return o.menuName && o.storeId; }) : [];
        np = Array.isArray(data.people) ? data.people.map(function (p) { return { id: String(p.id), name: String(p.name || '').slice(0, 16) }; }).filter(function (p) { return p.name; }) : [];
        nr = Array.isArray(data.recentPeople) ? data.recentPeople.map(String).slice(0, 12) : [];
        nc = ns.some(function (s) { return s.id === data.curStoreId; }) ? data.curStoreId : ns[0].id;
        na = null;
      } else {
        ns = cloneStoresForDraft(state.stores);
        stores.forEach(function (st) {
          var ex = ns.filter(function (s) { return s.id === st.id; })[0] || ns.filter(function (s) { return s.name === st.name; })[0];
          if (!ex) { ns.push(sanitizeStore(st)); return; }
          st.items.forEach(function (it) {
            var m = findItemByName(ex, it.name);
            if (m) { m.price = it.price; if (it.cat) m.cat = it.cat; }
            else ex.items.push(sanitizeItem(it));
          });
        });
        no = state.orders.slice();
        (Array.isArray(data.orders) ? data.orders : []).forEach(function (o) {
          var so = sanitizeOrder(o);
          if (so.menuName && so.storeId && !no.some(function (x) { return x.id === so.id; })) no.push(so);
        });
        np = state.people.slice();
        nr = Array.from(new Set((data.recentPeople || []).map(String).concat(state.recentPeople))).slice(0, 12);
        nc = state.curStoreId;
        na = state.activePersonId;
      }
      var draftGs = null;
      for (var i = 0; i < ns.length; i++) if (isGaiusStore(ns[i])) { draftGs = ns[i]; break; }
      var run = draftGs ? gaiusAdminFullMenu(draftGs) : Promise.resolve({ ok: true });
      run.then(function (r) {
        if (!r.ok) {
          if (r.cancelled) toast('🔒 PIN 입력을 취소했어요 — 백업을 반영하지 않았어요');
          return;
        }
        state.stores = ns; state.orders = no; state.people = np; state.recentPeople = nr;
        state.curStoreId = nc; state.activePersonId = na;
        state.importPending = null;
        $('importBox').hidden = true;
        toast(mode === 'replace' ? '♻️ 백업으로 새로 바꿨어요' : '➕ 백업을 합쳤어요');
        save(); render();
        if (gaiusStore()) publishMenu(gaiusStore());
      });
    });
  }

  /* ── 📝 주문 노트의 ＋ 메뉴 추가 (빠른 메뉴 추가) ─────── */
  function toggleQuickAdd(open) {
    if (VIEW_MEMBER) return;
    state.quickAddOpen = (open == null) ? !state.quickAddOpen : !!open;
    var box = $('quickAddBox'), btn = $('quickAddBtn');
    if (box) box.hidden = !state.quickAddOpen;
    if (btn) btn.setAttribute('aria-expanded', String(state.quickAddOpen));
    if (state.quickAddOpen) {
      var inp = $('quickItemName');
      if (inp) { try { inp.focus(); } catch (e) {} if (inp.scrollIntoView) inp.scrollIntoView({ block: 'nearest' }); }
    }
  }
  function quickAddCommit() {
    if (VIEW_MEMBER) return;
    var store = curStore();
    if (!store) return;
    var inp = $('quickItemName');
    var name = cleanItemName(inp ? inp.value : '');
    if (!name) { toast('메뉴 이름을 먼저 적어 주세요'); if (inp) inp.focus(); return; }
    if (name.length > 60) name = name.slice(0, 60);
    /* 기본 분류: 「커피」 (없으면 첫 분류), 가격 0 — 이름만 적고 바로 추가 */
    var cats = catsOfStore(store);
    var cat = cats.indexOf('커피') >= 0 ? '커피' : (cats[0] || '커피');
    var ex = findItemByName(store, name);
    if (ex) { toast('이미 있는 메뉴예요: 「' + ex.name + '」'); if (inp) inp.focus(); return; }
    var it = { id: uid('i'), name: name, price: 0, cat: cat, out: false, hidden: false };
    gaiusAdminMenu('upsert_menu', gaiusMenuRow(store, it), store).then(function (r) {
      if (!r.ok) {
        if (r.cancelled) toast('🔒 PIN 입력을 취소했어요 — 메뉴를 추가하지 않았어요');
        return;
      }
      store.items.push(it);
      state.quickAddOpen = false;
      if (inp) inp.value = '';
      save(); render();
      publishMenu(store);
      toast('＋ 「' + name + '」 메뉴를 추가했어요');
    });
  }

  /* ── ?view=member : 성도님 주문 전용 모드 ─────────────── */
  function applyViewMode() {
    if (!VIEW_MEMBER) return;
    document.body.classList.add('member-view');
    var mb = $('memberBanner'); if (mb) mb.hidden = false;
    document.querySelectorAll('#scr-order .store-row, #scr-manage .store-row').forEach(function (el) { el.hidden = true; });
    document.querySelectorAll('.tabbar button[data-tab="scan"], .tabbar button[data-tab="manage"]').forEach(function (el) { el.hidden = true; });
    var qa = $('quickAddBtn'); if (qa) qa.hidden = true;
    var qb = $('quickAddBox'); if (qb) qb.hidden = true;
    var om = $('outModeBtn'); if (om) om.hidden = true;
    var rb = $('resetOrderBtn'); if (rb) rb.hidden = true;
    var sr = $('gaiusShareRow'); if (sr) sr.hidden = true;
    state.outMode = false;
    state.quickAddOpen = false;
  }

  /* ── 🔗 성도님 주문 링크 복사 ─────────────────────────── */
  function copyMemberLink() {
    function done(ok) {
      if (ok) toast('🔗 성도님 주문 링크를 복사했어요 — 카톡·문자로 보내 주세요');
      else toast('복사가 막혔어요 — 링크: ' + MEMBER_LINK);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(MEMBER_LINK).then(function () { done(true); }, function () { done(legacyCopy(MEMBER_LINK)); });
    } else done(legacyCopy(MEMBER_LINK));
  }

  /* ── 이벤트 ───────────────────────────────────────────── */
  /* 성도님 주문 전용 모드(?view=member)에서 막는 관리자·주문 수정 동작 */
  var MEMBER_BLOCKED = ['new-store', 'rename-store', 'del-store', 'set-cur', 'save-store-name', 'restore-preset', 'restore-missing-presets',
    'toggle-out-mode', 'toggle-out-item', 'toggle-out', 'edit-item', 'save-item', 'cancel-edit', 'del-item', 'add-item', 'apply-ocr',
    'ocr-check-all', 'ocr-uncheck-all', 'ocr-add-row', 'ocr-del-row', 'ocr-clear', 'pick-camera', 'pick-photos', 'scan-rm-photo', 'start-ocr',
    'export-json', 'import-json', 'import-merge', 'import-replace', 'import-cancel', 'quick-add-toggle', 'quick-add-commit', 'quick-add-cancel',
    'reset-order', 'copy-member-link', 'del-person', 'rename-person', 'del-order', 'qty-minus', 'qty-plus', 'person-done-all', 'db-auth'];

  function onAct(act, el) {
    if (VIEW_MEMBER && MEMBER_BLOCKED.indexOf(act) >= 0) return;
    var id = el.getAttribute('data-id');
    switch (act) {
      case 'tab': setTab(el.getAttribute('data-tab')); break;
      case 'fs': applyFs(el.getAttribute('data-fs')); break;
      case 'font': applyFont(el.getAttribute('data-font')); break;
      case 'db-auth': {
        if (VIEW_MEMBER) break;
        var wasAuthed = !!(gaiusDb.pin || gaiusPinStored());
        openPinModal({
          title: wasAuthed ? '🔐 관리자 PIN 다시 확인' : '☕ Gaius Coffee 관리자 PIN',
          desc: wasAuthed ? '이미 인증되어 있어요. 다른 PIN으로 다시 인증하려면 입력해 주세요.' : '주문·메뉴를 바꾸려면 관리자 PIN이 필요해요.\n한 번 확인하면 이 기기에 저장되어 다음부터는 묻지 않아요.'
        }).then(function (pin) {
          updateDbAuthBadge();
          if (pin) toast('🔐 DB 관리자 인증됨 — 이제 주문·메뉴 변경이 DB에 저장돼요');
        });
        break;
      }

      case 'pick-store':
        if (state.stores.some(function (s) { return s.id === id; })) {
          state.curStoreId = id; state.catFilter = '전체'; state.editId = null; state.outMode = false;
          /* Gaius Coffee 는 주문 순서대로 보기가 기본 — 다른 가게로 오면 메뉴별 합계로 */
          var ns = curStore();
          if (ns && ns.preset === FREE_PRESET) state.sheetMode = 'seq';
          else if (state.sheetMode === 'seq') state.sheetMode = 'group';
          save(); render();
          if (isGaiusStore(ns)) gaiusDbLoad(true);   /* ☕ Gaius Coffee — DB의 최신 메뉴·주문을 다시 읽기 */
        }
        break;
      case 'new-store': newStore(); break;
      case 'rename-store': renameStore(); break;
      case 'del-store': delStore(); break;
      case 'cycle-currency': setCurrency(curStore().currency === 'KRW' ? 'USD' : 'KRW'); break;
      case 'set-cur': setCurrency(el.getAttribute('data-cur')); break;
      case 'save-store-name': {
        var nm = $('storeNameInput').value.replace(/\s+/g, ' ').trim().slice(0, 40);
        if (!nm) { toast('가게 이름을 적어 주세요'); break; }
        curStore().name = nm; save(); render(); toast('이름을 저장했어요: ' + nm);
        break;
      }
      case 'restore-preset': restorePreset(); break;
      case 'restore-missing-presets': restoreMissingPresets(); break;

      case 'add-person': {
        var inp = $('personInput');
        var p = addPerson(inp.value);
        if (p) inp.value = '';
        break;
      }
      case 'add-anon': addPerson(nextAnonName()); break;
      case 'add-recent': addPerson(el.getAttribute('data-name')); break;
      case 'pick-person': pickPerson(id); break;
      case 'rename-person': renamePerson(id); break;
      case 'del-person': delPerson(id); break;

      case 'opt-temp': {
        var tv = el.getAttribute('data-val');
        state.opts.temp = state.opts.temp === tv ? '' : tv; renderOpts();
        break;
      }
      case 'opt-size': {
        var sv = el.getAttribute('data-val');
        state.opts.size = state.opts.size === sv ? '' : sv; renderOpts();
        break;
      }
      case 'opt-tag': {
        var gv = el.getAttribute('data-val');
        var i = state.opts.tags.indexOf(gv);
        if (i >= 0) state.opts.tags.splice(i, 1); else state.opts.tags.push(gv);
        renderOpts();
        break;
      }
      case 'clear-opts':
        state.opts = { temp: '', size: '', tags: [], memo: '' };
        renderOpts();
        break;
      case 'cat-filter': state.catFilter = el.getAttribute('data-val') || '전체'; renderOrder(); break;
      case 'add-order': addOrder(id); break;

      case 'toggle-out-mode': {
        state.outMode = !state.outMode;
        renderOrder();
        toast(state.outMode ? '🚫 품절 설정 모드 — 메뉴를 탭하세요' : '📝 일반 주문 모드로 돌아왔어요');
        break;
      }
      case 'toggle-out-item': {
        var os = curStore();
        var oit = os.items.filter(function (x) { return x.id === id; })[0];
        if (oit) {
          var wantOutItem = !oit.out;
          gaiusAdminMenu('toggle_menu_out', { id: oit.id, out: wantOutItem }, os).then(function (r) {
            if (!r.ok) {
              if (r.cancelled) toast('🔒 PIN 입력을 취소했어요 — 품절 설정을 바꾸지 않았어요');
              return;
            }
            var curIt = os.items.filter(function (x) { return x.id === oit.id; })[0];
            if (!curIt) return;
            curIt.out = wantOutItem;
            save(); render();
            publishMenu(os);
            toast(curIt.out ? '🚫 「' + curIt.name + '」 Sold Out' : '✅ 「' + curIt.name + '」 품절 해제');
          });
        }
        break;
      }

      case 'quick-add-toggle': toggleQuickAdd(); break;
      case 'quick-add-commit': quickAddCommit(); break;
      case 'quick-add-cancel': {
        var qi = $('quickItemName'); if (qi) qi.value = '';
        toggleQuickAdd(false);
        break;
      }
      case 'copy-member-link': copyMemberLink(); break;

      case 'sheet-mode': state.sheetMode = el.getAttribute('data-mode') || 'group'; renderSheet(); break;
      case 'copy-sheet': copySheet(); break;
      case 'reset-order': resetOrder(); break;
      case 'qty-minus': {
        var om = state.orders.filter(function (o) { return o.id === id; })[0];
        if (!om) break;
        var newQty = om.qty - 1;
        gaiusDbOrderAdmin(om, 'update_order_qty', { id: om.id, qty: Math.max(0, newQty) }).then(function (r) {
          if (!r.ok) {
            if (r.cancelled) toast('🔒 PIN 입력을 취소했어요 — 주문을 바꾸지 않았어요');
            return;
          }
          var cur = state.orders.filter(function (o) { return o.id === om.id; })[0];
          if (!cur) return;
          if (newQty <= 0) {
            markOrderDeleted(cur.id);
            state.orders = state.orders.filter(function (o) { return o.id !== cur.id; });
            save(); render();
            publish('order-del', { id: cur.id, storeId: cur.storeId });
            toast('🗑 수량이 0이 되어 주문을 지웠어요');
          } else {
            cur.qty = newQty; cur.u = Date.now();
            save(); render();
            syncOrderChange(cur);
          }
        });
        break;
      }
      case 'qty-plus': {
        var op = state.orders.filter(function (o) { return o.id === id; })[0];
        if (!op) break;
        var plusQty = op.qty + 1;
        gaiusDbOrderAdmin(op, 'update_order_qty', { id: op.id, qty: plusQty }).then(function (r) {
          if (!r.ok) {
            if (r.cancelled) toast('🔒 PIN 입력을 취소했어요 — 주문을 바꾸지 않았어요');
            return;
          }
          var cur = state.orders.filter(function (o) { return o.id === op.id; })[0];
          if (!cur) return;
          cur.qty = plusQty; cur.u = Date.now();
          save(); render();
          syncOrderChange(cur);
        });
        break;
      }
      case 'del-order': {
        var od = state.orders.filter(function (o) { return o.id === id; })[0];
        if (!od) break;
        gaiusDbOrderAdmin(od, 'delete_order', { id: od.id }).then(function (r) {
          if (!r.ok) {
            if (r.cancelled) toast('🔒 PIN 입력을 취소했어요 — 주문을 지우지 않았어요');
            return;
          }
          markOrderDeleted(od.id);
          state.orders = state.orders.filter(function (o) { return o.id !== od.id; });
          save(); render();
          publish('order-del', { id: od.id, storeId: od.storeId });
          toast('🗑 주문을 지웠어요');
        });
        break;
      }
      case 'person-done-all': {
        var mine = curOrders().filter(function (o) { return o.personId === id; });
        if (!mine.length) break;
        var allDone = mine.every(function (o) { return o.done; });
        var targetDone = !allDone;
        var stopped = false, anyChanged = false;
        var chain = Promise.resolve();
        mine.forEach(function (o) {
          chain = chain.then(function () {
            if (stopped) return null;
            return gaiusDbOrderAdmin(o, 'toggle_order_done', { id: o.id, done: targetDone }).then(function (r) {
              if (!r.ok) {
                stopped = true;
                if (r.cancelled) toast('🔒 PIN 입력을 취소했어요 — 전달 체크를 바꾸지 않았어요');
                return;
              }
              var cur = state.orders.filter(function (x) { return x.id === o.id; })[0];
              if (cur) { cur.done = targetDone; cur.u = Date.now(); syncOrderChange(cur); anyChanged = true; }
            });
          });
        });
        chain.then(function () { if (anyChanged) { save(); render(); } });
        break;
      }

      case 'pick-camera': $('fileCamera').click(); break;
      case 'pick-photos': $('filePhotos').click(); break;
      case 'scan-rm-photo':
        state.scan.photos = state.scan.photos.filter(function (p) { return p.id !== id; });
        renderScan();
        break;
      case 'start-ocr': startOcr(); break;
      case 'ocr-check-all': state.scan.results.forEach(function (r) { r.checked = true; }); renderScan(); break;
      case 'ocr-uncheck-all': state.scan.results.forEach(function (r) { r.checked = false; }); renderScan(); break;
      case 'ocr-add-row': {
        state.scan.results.push({ id: uid('r'), checked: true, name: '', priceStr: '', krw: curStore().currency === 'KRW', cat: '' });
        renderScan();
        var ins = $('ocrList').querySelectorAll('.ocr-name');
        if (ins.length) { ins[ins.length - 1].focus(); ins[ins.length - 1].scrollIntoView({ block: 'center' }); }
        break;
      }
      case 'ocr-clear': state.scan.results = []; state.scan.raw = []; state.scan.applyMsg = ''; renderScan(); break;
      case 'ocr-del-row':
        state.scan.results = state.scan.results.filter(function (r) { return r.id !== id; });
        renderScan();
        break;
      case 'apply-ocr': applyOcr(); break;

      case 'add-item': addItemFromForm(); break;
      case 'toggle-out': {
        var st = curStore();
        var it = st.items.filter(function (x) { return x.id === id; })[0];
        if (it) {
          var wantOutManage = !it.out;
          gaiusAdminMenu('toggle_menu_out', { id: it.id, out: wantOutManage }, st).then(function (r) {
            if (!r.ok) {
              if (r.cancelled) toast('🔒 PIN 입력을 취소했어요 — 품절 설정을 바꾸지 않았어요');
              return;
            }
            var curIt = st.items.filter(function (x) { return x.id === id; })[0];
            if (!curIt) return;
            curIt.out = wantOutManage; save(); render(); publishMenu(st);
            toast(curIt.out ? '🚫 「' + curIt.name + '」 Sold Out (품절)' : '✅ 「' + curIt.name + '」 품절 해제');
          });
        }
        break;
      }
      case 'toggle-hidden': {
        var hst = curStore();
        var hit = hst.items.filter(function (x) { return x.id === id; })[0];
        if (hit) {
          var wantHidden = !hit.hidden;
          /* ☕ Gaius Coffee: PIN 확인·DB(upsert_menu) 성공 뒤에만 로컬에 반영. 일반 가게는 바로 토글 */
          var hrow = gaiusMenuRow(hst, hit);
          hrow.cat = menuCatForDb({ cat: hit.cat, hidden: wantHidden });
          gaiusAdminMenu('upsert_menu', hrow, hst).then(function (r) {
            if (!r.ok) {
              if (r.cancelled) toast('🔒 PIN 입력을 취소했어요 — 메뉴 숨김을 바꾸지 않았어요');
              return;
            }
            var curH = hst.items.filter(function (x) { return x.id === id; })[0];
            if (!curH) return;
            curH.hidden = wantHidden;
            save(); render(); publishMenu(hst);
            toast(wantHidden ? '🙈 「' + curH.name + '」 숨김 처리했어요' : '👁 「' + curH.name + '」 다시 보이게 했어요');
          });
        }
        break;
      }
      case 'edit-item': state.editId = id; renderManage(); {
        var en = $('editName');
        if (en) { en.focus(); en.scrollIntoView({ block: 'center' }); }
      } break;
      case 'save-item': saveItemEdit(id); break;
      case 'cancel-edit': state.editId = null; renderManage(); break;
      case 'del-item': delItem(id); break;

      case 'export-json': exportJson(); break;
      case 'import-json': $('fileJson').click(); break;
      case 'import-merge': importApply('merge'); break;
      case 'import-replace': importApply('replace'); break;
      case 'import-cancel': state.importPending = null; $('importBox').hidden = true; break;
    }
  }

  function bindEvents() {
    document.addEventListener('click', function (e) {
      var el = e.target.closest ? e.target.closest('[data-act]') : null;
      if (!el) return;
      if (el.disabled) return;
      onAct(el.getAttribute('data-act'), el);
    });
    document.addEventListener('change', function (e) {
      var el = e.target;
      if (!el || !el.getAttribute) return;
      var ch = el.getAttribute('data-chg');
      if (ch === 'toggle-done') {
        if (VIEW_MEMBER) { render(); return; }
        var o = state.orders.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0];
        if (!o) return;
        var wantDone = !!el.checked;
        el.disabled = true;
        gaiusDbOrderAdmin(o, 'toggle_order_done', { id: o.id, done: wantDone }).then(function (r) {
          el.disabled = false;
          if (!r.ok) {
            if (r.cancelled) toast('🔒 PIN 입력을 취소했어요 — 전달 체크를 바꾸지 않았어요');
            render();   /* 체크박스를 실제 상태로 되돌림 */
            return;
          }
          var cur = state.orders.filter(function (x) { return x.id === o.id; })[0];
          if (!cur) { render(); return; }
          cur.done = wantDone; cur.u = Date.now();
          save(); render(); syncOrderChange(cur);
        });
      } else if (ch === 'ocr-check') {
        var r = state.scan.results.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0];
        if (r) { r.checked = !!el.checked; renderScan(); }
      }
    });
    document.addEventListener('input', function (e) {
      var el = e.target;
      if (!el || !el.getAttribute) return;
      var inp = el.getAttribute('data-inp');
      if (inp === 'ocr-field') {
        var r = state.scan.results.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0];
        if (r) r[el.getAttribute('data-f')] = el.value;
      } else if (inp === 'opt-memo') {
        state.opts.memo = el.value;
        $('clearOptsBtn').hidden = !(state.opts.temp || state.opts.size || state.opts.tags.length || state.opts.memo.trim());
        $('optActive').textContent = optSummary();
      }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      var el = e.target;
      if (!el || !el.id) return;
      if (el.id === 'personInput') { e.preventDefault(); var p = addPerson(el.value); if (p) el.value = ''; }
      else if (el.id === 'quickItemName') { e.preventDefault(); quickAddCommit(); }
      else if (el.id === 'optMemo') { e.preventDefault(); el.blur(); }
      else if (el.id === 'newItemName' || el.id === 'newItemCat' || el.id === 'newItemPrice') { e.preventDefault(); addItemFromForm(); }
      else if (el.id === 'editName' || el.id === 'editCat' || el.id === 'editPrice') { e.preventDefault(); if (state.editId) saveItemEdit(state.editId); }
      else if (el.id === 'storeNameInput') { e.preventDefault(); var b = document.querySelector('[data-act="save-store-name"]'); if (b) b.click(); }
    });

    $('fileCamera').addEventListener('change', function () { addScanFiles(this.files); this.value = ''; });
    $('filePhotos').addEventListener('change', function () { addScanFiles(this.files); this.value = ''; });
    $('fileJson').addEventListener('change', function () { handleImportFile(this.files && this.files[0]); this.value = ''; });
    $('optMemo').setAttribute('data-inp', 'opt-memo');

    /* ── 인앱 모달 버튼·닫기 ────────────────────────────── */
    var pinForm = $('pinModalForm');
    if (pinForm) pinForm.addEventListener('submit', submitPinModal);
    if ($('pinModalCancel')) $('pinModalCancel').addEventListener('click', function () { closePinModal(''); });
    if ($('confirmModalOk')) $('confirmModalOk').addEventListener('click', function () { closeConfirmModal(true); });
    if ($('confirmModalCancel')) $('confirmModalCancel').addEventListener('click', function () { closeConfirmModal(false); });
    var textForm = $('textModalForm');
    if (textForm) textForm.addEventListener('submit', submitTextModal);
    if ($('textModalCancel')) $('textModalCancel').addEventListener('click', function () { closeTextModal(null); });
    ['pinModal', 'confirmModal', 'textModal'].forEach(function (mid) {
      var bd = $(mid);
      if (!bd) return;
      bd.addEventListener('click', function (e) {
        if (e.target !== bd) return;
        if (mid === 'pinModal') closePinModal('');
        else if (mid === 'confirmModal') closeConfirmModal(false);
        else closeTextModal(null);
      });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' && e.key !== 'Esc') return;
      if (pinResolve) { e.preventDefault(); closePinModal(''); }
      else if (confirmResolve) { e.preventDefault(); closeConfirmModal(false); }
      else if (textResolve) { e.preventDefault(); closeTextModal(null); }
    });
  }

  function addScanFiles(fileList) {
    var files = Array.prototype.slice.call(fileList || []).filter(function (f) { return /^image\//.test(f.type || ''); });
    if (!files.length) { toast('사진 파일(이미지)을 골라 주세요'); return; }
    Promise.all(files.map(readFileDataUrl)).then(function (urls) {
      urls.forEach(function (u) { state.scan.photos.push({ id: uid('ph'), url: u }); });
      state.scan.applyMsg = '';
      renderScan();
      toast('📷 사진 ' + urls.length + '장을 올렸어요 — 「🔍 메뉴판 글자 읽기」를 눌러 주세요');
    }).catch(function () { toast('사진을 읽지 못했어요 — 다른 사진으로 시도해 주세요'); });
  }

  /* ── 시작 ─────────────────────────────────────────────── */
  function init() {
    var fs = 'md', ft = 'sans';
    try { fs = localStorage.getItem(FS_KEY) || 'md'; ft = localStorage.getItem(FONT_KEY) || 'sans'; } catch (e) {}
    applyFs(fs, false);
    applyFont(ft, false);

    $('customTagChips').innerHTML = CUSTOM_TAGS.map(function (t) {
      return '<button type="button" class="chip opt-chip" data-act="opt-tag" data-val="' + esc(t) + '" aria-pressed="false">' + esc(t) + '</button>';
    }).join('');

    loadState();
    /* ?store=gaius-coffee — 그 가게를 바로 선택 */
    if (QS_STORE) {
      var picked = state.stores.filter(function (s) { return s.id === QS_STORE || s.preset === QS_STORE; })[0];
      if (picked) {
        state.curStoreId = picked.id;
        state.catFilter = '전체';
        save();
      }
    }
    bindEvents();
    applyViewMode();
    updateDbAuthBadge();
    var cs0 = curStore();
    if (cs0 && cs0.preset === FREE_PRESET) state.sheetMode = 'seq';
    if (VIEW_MEMBER) document.title = cs0 ? cs0.name + ' 주문' : 'Gaius Coffee 주문';
    setTab('order', true);
    /* ☕ Gaius Coffee 실시간 연결 시작 (BroadcastChannel + Supabase Realtime) */
    rtLocalChannel();
    rtConnect();
    setRtUI();
    /* ☕ Gaius Coffee 영구 저장(DB) — 최신 메뉴·품절·주문을 불러온다 (?store=gaius-coffee&view=member 포함) */
    if (gaiusStore()) gaiusDbLoad(true);

    /* 테스트·디버그용 (화면 동작에는 쓰이지 않음) */
    window.__ON = { state: state, parseMenuText: parseMenuText, normalizeLeader: normalizeLeader, priceOfToken: priceOfToken, normName: normName, curStore: curStore, buildOcrCanvas: buildOcrCanvas, detectColumns: detectColumns, cutRegion: cutRegion, loadImage: loadImage, adaptiveBinarize: adaptiveBinarize, finalizeOcrResults: finalizeOcrResults, isMember: VIEW_MEMBER, device: DEVICE, rt: rt, gaiusStore: gaiusStore, publish: publish, gaiusDb: gaiusDb, deletedOrderIds: deletedOrderIds };
    updateDbAuthBadge();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
