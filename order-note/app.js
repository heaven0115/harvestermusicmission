/* ==========================================================================
   하베스터 모임 주문 노트 · Order Note  (order-note/app.js  ·  v20261219a)
   ---------------------------------------------------------------
   · 📝 주문 노트 : 사람 추가/선택 → 옵션(온도·사이즈·커스텀·메모) → 메뉴 탭
   · 📋 주문서    : 메뉴별 합계(카운터 제시용) / 사람별 보기(전달 체크) / 카톡·문자 복사
   · 📷 메뉴판 스캔: 가게별 메뉴판 사진 → Tesseract.js(kor+eng) OCR
                    (세로 칸 자동 분리 · 점선 리더 제거 · 한 줄 다중 메뉴 추출) → 편집 → 반영
   · 🛠 메뉴 관리 : 가게 추가/이름/통화/삭제 · 메뉴 추가·수정·품절·삭제 · JSON 백업/복원
   · 저장은 이 브라우저 localStorage   · 글씨 크기 3단 · 글꼴 3종
   ========================================================================== */
(function () {
  'use strict';

  var LS_KEY = 'hm_order_note_v1';
  var FS_KEY = 'hm_order_note_fs';
  var FONT_KEY = 'hm_order_note_font';

  var TESS = {
    js: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.0/dist/tesseract.min.js',
    worker: 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.0/dist/worker.min.js',
    core: 'https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1',
    lang: 'https://tessdata.projectnaptha.com/4.0.0'
  };

  var CUSTOM_TAGS = ['디카페인', '샷 추가', '연하게', '얼음 적게', '오트밀크', '아몬드밀크', '두유', '시럽 적게', '덜 달게', '휘핑 빼기', 'To-Go', '매장'];

  /* ── 기본 프리셋 가게 ─────────────────────────────────── */
  var PRESET_DEFS = {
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
  var PRESET_ORDER = ['cafe-bleu', 'basic-cafe', 'basic-restaurant'];

  /* ── 상태 ─────────────────────────────────────────────── */
  var state = {
    stores: [], curStoreId: '', people: [], orders: [], recentPeople: [],
    tab: 'order', activePersonId: null,
    opts: { temp: '', size: '', tags: [], memo: '' },
    catFilter: '전체',
    sheetMode: 'group',
    scan: { photos: [], results: [], raw: [], busy: false, applyMsg: '' },
    editId: null,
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
        items.push({ id: uid('i'), name: it[0], price: it[1], cat: g[0], out: false });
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
      out: !!(it && it.out)
    };
  }
  function sanitizeStore(st) {
    return {
      id: st && st.id ? String(st.id) : uid('s'),
      name: String((st && st.name) || '이름 없는 가게').trim().slice(0, 60) || '이름 없는 가게',
      currency: st && st.currency === 'KRW' ? 'KRW' : 'USD',
      preset: st && st.preset && PRESET_DEFS[st.preset] ? st.preset : '',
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
      at: Number(o && o.at) || Date.now()
    };
  }
  function loadState() {
    var d = null;
    try { d = JSON.parse(localStorage.getItem(LS_KEY) || 'null'); } catch (e) { d = null; }
    if (!d || !Array.isArray(d.stores) || !d.stores.length) {
      state.stores = seedPresets();
      state.curStoreId = state.stores[0].id;
      state.people = []; state.orders = []; state.recentPeople = [];
      save();
      return;
    }
    state.stores = d.stores.map(sanitizeStore).filter(function (s) { return s && s.id; });
    if (!state.stores.length) state.stores = seedPresets();
    state.curStoreId = state.stores.some(function (s) { return s.id === d.curStoreId; }) ? d.curStoreId : state.stores[0].id;
    state.people = Array.isArray(d.people) ? d.people.map(function (p) { return { id: String(p.id), name: String(p.name || '').slice(0, 16) }; }).filter(function (p) { return p.name; }) : [];
    state.orders = Array.isArray(d.orders) ? d.orders.map(sanitizeOrder).filter(function (o) { return o.menuName && o.storeId; }) : [];
    state.recentPeople = Array.isArray(d.recentPeople) ? d.recentPeople.map(String).slice(0, 12) : [];
  }
  function save() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify({
        v: 1, app: 'order-note', savedAt: new Date().toISOString(),
        stores: state.stores, curStoreId: state.curStoreId,
        people: state.people, orders: state.orders, recentPeople: state.recentPeople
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
    var name = window.prompt('이름 바꾸기', p.name);
    if (name === null) return;
    name = name.replace(/\s+/g, ' ').trim().slice(0, 16);
    if (!name) return;
    if (state.people.some(function (x) { return x.id !== p.id && x.name === name; })) { toast('같은 이름이 이미 있어요'); return; }
    var old = p.name;
    p.name = name;
    state.orders.forEach(function (o) { if (o.personId === p.id) o.personName = name; });
    state.recentPeople = state.recentPeople.map(function (x) { return x === old ? name : x; });
    save(); render();
  }
  function delPerson(id) {
    var p = state.people.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    var mine = state.orders.filter(function (o) { return o.personId === id; });
    var q = mine.reduce(function (a, o) { return a + o.qty; }, 0);
    if (q && !window.confirm('「' + p.name + '」 님의 주문 ' + q + '잔(개)을 빼고 목록에서 지울까요?')) return;
    state.orders = state.orders.filter(function (o) { return o.personId !== id; });
    state.people = state.people.filter(function (x) { return x.id !== id; });
    if (state.activePersonId === id) state.activePersonId = state.people.length ? state.people[0].id : null;
    save(); render();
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
  function addOrder(itemId) {
    var store = curStore();
    if (!store) return;
    var item = null;
    for (var i = 0; i < store.items.length; i++) if (store.items[i].id === itemId) item = store.items[i];
    if (!item || item.out) return;
    if (!state.people.length) addPerson(nextAnonName(), { quiet: true });
    var person = activePerson();
    if (!person) { person = state.people[0]; state.activePersonId = person.id; }
    if (!person) return;
    var tags = state.opts.tags.slice().sort();
    var memo = state.opts.memo.trim();
    var ex = state.orders.filter(function (o) {
      return o.storeId === store.id && o.personId === person.id && o.menuId === item.id &&
        (o.temp || '') === state.opts.temp && (o.size || '') === state.opts.size &&
        (o.tags || []).slice().sort().join(',') === tags.join(',') && (o.memo || '') === memo && !o.done;
    })[0];
    if (ex) ex.qty += 1;
    else {
      state.orders.push({
        id: uid('o'), storeId: store.id, personId: person.id, personName: person.name,
        menuId: item.id, menuName: item.name, unitPrice: item.price,
        temp: state.opts.temp, size: state.opts.size, tags: tags, memo: memo,
        qty: 1, done: false, at: Date.now()
      });
    }
    addRecent(person.name);
    save(); render();
    toast('✔ ' + lineLabel({ menuName: item.name, temp: state.opts.temp, size: state.opts.size, tags: tags }) + ' → ' + person.name);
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

  function sheetText() {
    var store = curStore();
    var orders = curOrders();
    if (!orders.length) return '';
    var t = ordersTotals(orders);
    var lines = [];
    lines.push(store.name + ' 주문서');
    var d = new Date(orders[0].at || Date.now());
    lines.push(d.getFullYear() + '.' + (d.getMonth() + 1) + '.' + d.getDate() + ' ' +
      String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'));
    lines.push('');
    lines.push('[사람별]');
    personGroups(orders).forEach(function (pg) {
      lines.push('▸ ' + pg.name);
      pg.items.forEach(function (o) {
        var note = o.memo ? ' / 메모: ' + o.memo : '';
        lines.push('   ' + lineLabel(o) + ' × ' + o.qty + ' — ' + fmtMoney(o.unitPrice * o.qty, store.currency) + note);
      });
    });
    lines.push('');
    lines.push('[메뉴별 합계]');
    groupOrders(orders).forEach(function (g, i) {
      lines.push((i + 1) + '. ' + g.label + ' × ' + g.qty + ' — ' + fmtMoney(g.total, store.currency) + (g.memo ? ' (메모: ' + g.memo + ')' : ''));
    });
    lines.push('');
    lines.push('총 ' + t.qty + '잔(개) · ' + fmtMoney(t.total, store.currency));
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
    if (!window.confirm('「' + store.name + '」 주문 ' + orders.length + '줄을 모두 지우고 새 주문을 시작할까요?')) return;
    state.orders = state.orders.filter(function (o) { return o.storeId !== store.id; });
    state.people = state.people.filter(function (p) { return state.orders.some(function (o) { return o.personId === p.id; }); });
    state.activePersonId = null;
    state.opts = { temp: '', size: '', tags: [], memo: '' };
    save(); render();
    toast('🧹 새 주문을 시작합니다');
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
    $('storeChipsOrder').innerHTML = storeChipsHtml(true);
    renderPeople();
    renderOpts();
    $('orderStoreName').textContent = store.name;

    var cats = catsOfStore(store);
    if (state.catFilter !== '전체' && cats.indexOf(state.catFilter) < 0) state.catFilter = '전체';
    var chipsHtml = '<button type="button" class="chip cat-chip' + (state.catFilter === '전체' ? ' on' : '') + '" data-act="cat-filter" data-val="전체">전체 <span class="n">' + store.items.length + '</span></button>';
    cats.forEach(function (c) {
      var n = store.items.filter(function (it) { return (it.cat || '기타') === c; }).length;
      chipsHtml += '<button type="button" class="chip cat-chip' + (state.catFilter === c ? ' on' : '') + '" data-act="cat-filter" data-val="' + esc(c) + '">' + esc(c) + ' <span class="n">' + n + '</span></button>';
    });
    $('catChips').innerHTML = chipsHtml;
    $('catChips').hidden = !cats.length;

    var showCats = state.catFilter === '전체' ? cats : [state.catFilter];
    var grid = '';
    showCats.forEach(function (c) {
      var items = store.items.filter(function (it) { return (it.cat || '기타') === c; });
      if (!items.length) return;
      grid += '<h3 class="cat-head">' + esc(c) + ' <span class="n">' + items.length + '</span></h3>';
      items.forEach(function (it) {
        grid += '<button type="button" class="menu-btn' + (it.out ? ' out' : '') + '" data-act="add-order" data-id="' + it.id + '"' +
          (it.out ? ' disabled aria-disabled="true"' : '') + '>' +
          '<span class="mb-name">' + esc(it.name) + (it.out ? '<span class="mb-out">품절</span>' : '') + '</span>' +
          '<span class="mb-price">' + esc(fmtMoney(it.price, store.currency)) + '</span>' +
          '</button>';
      });
    });
    $('menuGrid').innerHTML = grid || '<p class="menu-empty">이 가게에는 메뉴가 없어요. 📷 메뉴판 스캔이나 🛠 메뉴 관리에서 추가해 주세요.</p>';

    var orders = curOrders();
    var t = ordersTotals(orders);
    $('orderFab').hidden = !(orders.length && state.tab === 'order');
    $('fabCount').textContent = String(t.qty);
    $('fabTotal').textContent = fmtMoney(t.total, store.currency);
    var badge = $('tabBadgeSheet');
    badge.hidden = !t.qty;
    badge.textContent = String(t.qty);
  }

  /* ── 주문서 화면 그리기 ───────────────────────────────── */
  function renderSheet() {
    var store = curStore();
    if (!store) return;
    var orders = curOrders();
    var t = ordersTotals(orders);
    $('sheetStore').textContent = store.name;
    $('sheetMeta').textContent = orders.length ? ('주문 ' + orders.length + '줄 · ' + new Date(orders[0].at || Date.now()).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })) : '';
    $('sheetQty').textContent = String(t.qty);
    $('sheetTotal').textContent = fmtMoney(t.total, store.currency);
    document.querySelectorAll('.mode-toggle button').forEach(function (b) {
      var on = b.getAttribute('data-mode') === state.sheetMode;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', String(on));
    });
    $('copySheetBtn').disabled = !orders.length;
    $('resetOrderBtn').disabled = !orders.length;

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
            '<span class="g-price">' + esc(fmtMoney(g.total, store.currency)) + '</span>' +
          '</div>' +
          '<div class="g-sub">단가 ' + esc(fmtMoney(g.unitPrice, store.currency)) + ' · ' + esc(who) +
            (g.memo ? ' · 메모: ' + esc(g.memo) : '') +
            (g.doneQty ? ' · <span class="g-done">전달 ' + g.doneQty + '/' + g.qty + '</span>' : '') +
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
            '<h3>' + esc(pg.name) + ' <span class="pc-count">' + pg.qty + '잔 · ' + esc(fmtMoney(pg.total, store.currency)) + (pg.doneQty ? ' · 전달 ' + pg.doneQty + '/' + pg.qty : '') + '</span></h3>' +
            '<button type="button" class="btn sm" data-act="person-done-all" data-id="' + pg.id + '">' + (allDone ? '↺ 모두 해제' : '☑ 모두 전달') + '</button>' +
          '</div>' +
          '<ul class="pc-items">';
        pg.items.forEach(function (o) {
          html += '<li class="o-item' + (o.done ? ' done' : '') + '">' +
            '<div class="o-top">' +
              '<label class="o-check"><input type="checkbox" data-chg="toggle-done" data-id="' + o.id + '"' + (o.done ? ' checked' : '') + ' aria-label="' + esc(lineLabel(o)) + ' 전달 완료"></label>' +
              '<div class="o-body">' +
                '<p class="o-label">' + esc(lineLabel(o)) + '</p>' +
                '<p class="o-note">단가 ' + esc(fmtMoney(o.unitPrice, store.currency)) + (o.memo ? ' · 메모: ' + esc(o.memo) : '') + '</p>' +
              '</div>' +
            '</div>' +
            '<div class="o-ctrl">' +
              '<div class="stepper">' +
                '<button type="button" data-act="qty-minus" data-id="' + o.id + '" aria-label="수량 줄이기">−</button>' +
                '<b>' + o.qty + '</b>' +
                '<button type="button" data-act="qty-plus" data-id="' + o.id + '" aria-label="수량 늘리기">＋</button>' +
              '</div>' +
              '<span class="o-line-total">' + esc(fmtMoney(o.qty * o.unitPrice, store.currency)) + '</span>' +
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

    $('manageCount').textContent = store.items.length + '개';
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
          out += '<div class="mitem' + (it.out ? ' out' : '') + '" data-id="' + it.id + '">' +
            '<div class="mitem-main"><span class="mitem-name">' + esc(it.name) + '</span><span class="mitem-price">' + esc(fmtMoney(it.price, store.currency)) + '</span></div>' +
            '<div class="mitem-ctl">' +
              '<button type="button" class="btn sm' + (it.out ? ' on' : '') + '" data-act="toggle-out" data-id="' + it.id + '">' + (it.out ? '품절 해제' : '품절') + '</button>' +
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
    if (krwCount > sel.length / 2 && store.currency !== 'KRW') store.currency = 'KRW';
    sel.forEach(function (r) {
      var name = cleanItemName(r.name);
      var price = parsePrice(r.priceStr);
      if (!name || !isFinite(price) || price < 0) { skipped++; return; }
      var cat = resolveCat(store, r.cat);
      var ex = findItemByName(store, name);
      if (ex) {
        if (overwrite) {
          var changed = Math.abs(ex.price - price) > 0.0001 || (cat && cat !== ex.cat);
          ex.price = price;
          if (cat) ex.cat = cat;
          if (changed) updated++; else kept++;
        } else kept++;
      } else {
        store.items.push({ id: uid('i'), name: name, price: price, cat: cat || '기타', out: false });
        added++;
      }
    });
    save();
    render();
    state.scan.applyMsg = '✅ 「' + esc(store.name) + '」 메뉴 업데이트 완료 — 새 메뉴 <b>' + added + '</b>개 추가 · 가격·분류 갱신 <b>' + updated + '</b>개' +
      (kept ? ' · 그대로 ' + kept + '개' : '') + (skipped ? ' · 가격 없음 ' + skipped + '개 건너뜀' : '') +
      '<br><button type="button" class="btn sm primary go" data-act="tab" data-tab="order">📝 주문 노트에서 새 메뉴로 주문하기 →</button>';
    renderScan();
    toast('✅ 메뉴 업데이트: 새 메뉴 ' + added + '개 · 갱신 ' + updated + '개');
  }

  /* ── 가게 관리 ────────────────────────────────────────── */
  function newStore() {
    var name = window.prompt('새 가게 이름 (예: ☕ 스타벅스 세리토스, 🍜 라멘집)', '');
    if (name === null) return;
    name = String(name).replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!name) { toast('가게 이름을 입력해 주세요'); return; }
    var st = { id: uid('s'), name: name, currency: 'USD', preset: '', items: [] };
    state.stores.push(st);
    state.curStoreId = st.id;
    state.catFilter = '전체';
    save(); render();
    toast('🏪 「' + name + '」 가게를 추가했어요 — 📷 메뉴판 사진을 올려 보세요');
  }
  function renameStore() {
    var st = curStore();
    var name = window.prompt('가게 이름 바꾸기', st.name);
    if (name === null) return;
    name = String(name).replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!name) return;
    st.name = name; save(); render();
    toast('이름을 바꿨어요: ' + name);
  }
  function delStore() {
    var st = curStore();
    if (state.stores.length <= 1) { toast('가게가 하나뿐이라 지울 수 없어요 — 새 가게를 먼저 추가해 주세요'); return; }
    var n = state.orders.filter(function (o) { return o.storeId === st.id; }).length;
    if (!window.confirm('「' + st.name + '」 가게를 메뉴' + (n ? '와 주문 ' + n + '줄' : '') + '까지 모두 지울까요?')) return;
    state.stores = state.stores.filter(function (s) { return s.id !== st.id; });
    state.orders = state.orders.filter(function (o) { return o.storeId !== st.id; });
    state.people = state.people.filter(function (p) { return state.orders.some(function (o) { return o.personId === p.id; }); });
    state.curStoreId = state.stores[0].id;
    state.catFilter = '전체';
    save(); render();
    toast('🗑 「' + st.name + '」 가게를 지웠어요');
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
    if (!window.confirm('「' + st.name + '」의 메뉴를 기본 프리셋 메뉴 ' + makePresetItems(st.preset).length + '개로 되돌릴까요?\n지금 메뉴는 사라집니다.')) return;
    st.items = makePresetItems(st.preset);
    st.currency = PRESET_DEFS[st.preset].currency;
    save(); render();
    toast('↺ 기본 프리셋 메뉴로 되돌렸어요');
  }
  function restoreMissingPresets() {
    var added = 0;
    PRESET_ORDER.forEach(function (k) {
      if (!state.stores.some(function (s) { return s.preset === k; })) { state.stores.push(makePresetStore(k)); added++; }
    });
    save(); render();
    if (added) toast('기본 프리셋 가게 ' + added + '곳을 되살렸어요');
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
    if (ex) { ex.price = price; ex.cat = cat; toast('이미 있는 메뉴 — 가격·분류를 바꿨어요'); }
    else { store.items.push({ id: uid('i'), name: name, price: price, cat: cat, out: false }); toast('＋ ' + name + ' 추가'); }
    $('newItemName').value = ''; $('newItemPrice').value = '';
    save(); render();
    $('newItemName').focus();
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
    it.name = name;
    it.cat = cat || it.cat || '기타';
    it.price = price;
    state.editId = null;
    save(); render();
    toast('저장했어요');
  }
  function delItem(id) {
    var store = curStore();
    var it = store.items.filter(function (x) { return x.id === id; })[0];
    if (!it) return;
    if (!window.confirm('「' + it.name + '」 메뉴를 지울까요?')) return;
    store.items = store.items.filter(function (x) { return x.id !== id; });
    save(); render();
    toast('🗑 「' + it.name + '」 메뉴를 지웠어요');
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
  function importApply(mode) {
    var data = state.importPending;
    if (!data) return;
    var stores = data.stores.map(sanitizeStore).filter(function (s) { return s && s.id; });
    if (mode === 'replace') {
      if (!window.confirm('지금 있는 가게 ' + state.stores.length + '곳과 주문을 모두 지우고 백업(' + stores.length + '곳)으로 바꿀까요?')) return;
      state.stores = stores.length ? stores : state.stores;
      state.orders = Array.isArray(data.orders) ? data.orders.map(sanitizeOrder).filter(function (o) { return o.menuName && o.storeId; }) : [];
      state.people = Array.isArray(data.people) ? data.people.map(function (p) { return { id: String(p.id), name: String(p.name || '').slice(0, 16) }; }).filter(function (p) { return p.name; }) : [];
      state.recentPeople = Array.isArray(data.recentPeople) ? data.recentPeople.map(String).slice(0, 12) : [];
      state.curStoreId = state.stores.some(function (s) { return s.id === data.curStoreId; }) ? data.curStoreId : state.stores[0].id;
      state.activePersonId = null;
      toast('♻️ 백업으로 새로 바꿨어요');
    } else {
      stores.forEach(function (st) {
        var ex = state.stores.filter(function (s) { return s.id === st.id; })[0] || state.stores.filter(function (s) { return s.name === st.name; })[0];
        if (!ex) { state.stores.push(st); return; }
        st.items.forEach(function (it) {
          var m = findItemByName(ex, it.name);
          if (m) { m.price = it.price; if (it.cat) m.cat = it.cat; }
          else ex.items.push(sanitizeItem(it));
        });
      });
      (Array.isArray(data.orders) ? data.orders : []).forEach(function (o) {
        var so = sanitizeOrder(o);
        if (so.menuName && so.storeId && !state.orders.some(function (x) { return x.id === so.id; })) state.orders.push(so);
      });
      state.recentPeople = Array.from(new Set((data.recentPeople || []).map(String).concat(state.recentPeople))).slice(0, 12);
      toast('➕ 백업을 합쳤어요');
    }
    state.importPending = null;
    $('importBox').hidden = true;
    save(); render();
  }

  /* ── 이벤트 ───────────────────────────────────────────── */
  function onAct(act, el) {
    var id = el.getAttribute('data-id');
    switch (act) {
      case 'tab': setTab(el.getAttribute('data-tab')); break;
      case 'fs': applyFs(el.getAttribute('data-fs')); break;
      case 'font': applyFont(el.getAttribute('data-font')); break;

      case 'pick-store':
        if (state.stores.some(function (s) { return s.id === id; })) {
          state.curStoreId = id; state.catFilter = '전체'; state.editId = null;
          save(); render();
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

      case 'sheet-mode': state.sheetMode = el.getAttribute('data-mode') || 'group'; renderSheet(); break;
      case 'copy-sheet': copySheet(); break;
      case 'reset-order': resetOrder(); break;
      case 'qty-minus': {
        var om = state.orders.filter(function (o) { return o.id === id; })[0];
        if (om && om.qty > 1) { om.qty -= 1; save(); render(); }
        break;
      }
      case 'qty-plus': {
        var op = state.orders.filter(function (o) { return o.id === id; })[0];
        if (op) { op.qty += 1; save(); render(); }
        break;
      }
      case 'del-order':
        state.orders = state.orders.filter(function (o) { return o.id !== id; });
        save(); render();
        break;
      case 'person-done-all': {
        var mine = curOrders().filter(function (o) { return o.personId === id; });
        var allDone = mine.length && mine.every(function (o) { return o.done; });
        mine.forEach(function (o) { o.done = !allDone; });
        save(); render();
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
        if (it) { it.out = !it.out; save(); render(); }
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
        var o = state.orders.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0];
        if (o) { o.done = !!el.checked; save(); render(); }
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
      else if (el.id === 'optMemo') { e.preventDefault(); el.blur(); }
      else if (el.id === 'newItemName' || el.id === 'newItemCat' || el.id === 'newItemPrice') { e.preventDefault(); addItemFromForm(); }
      else if (el.id === 'editName' || el.id === 'editCat' || el.id === 'editPrice') { e.preventDefault(); if (state.editId) saveItemEdit(state.editId); }
      else if (el.id === 'storeNameInput') { e.preventDefault(); var b = document.querySelector('[data-act="save-store-name"]'); if (b) b.click(); }
    });

    $('fileCamera').addEventListener('change', function () { addScanFiles(this.files); this.value = ''; });
    $('filePhotos').addEventListener('change', function () { addScanFiles(this.files); this.value = ''; });
    $('fileJson').addEventListener('change', function () { handleImportFile(this.files && this.files[0]); this.value = ''; });
    $('optMemo').setAttribute('data-inp', 'opt-memo');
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
    bindEvents();
    setTab('order', true);

    /* 테스트·디버그용 (화면 동작에는 쓰이지 않음) */
    window.__ON = { state: state, parseMenuText: parseMenuText, normalizeLeader: normalizeLeader, priceOfToken: priceOfToken, normName: normName, curStore: curStore, buildOcrCanvas: buildOcrCanvas, detectColumns: detectColumns, cutRegion: cutRegion, loadImage: loadImage, adaptiveBinarize: adaptiveBinarize, finalizeOcrResults: finalizeOcrResults };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
