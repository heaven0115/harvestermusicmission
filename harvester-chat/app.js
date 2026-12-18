/* =========================================================
   하베스터 뮤직 사내 채팅방 · app.js
   ---------------------------------------------------------
   · Supabase cpc-fellowship 프로젝트의 전용 테이블 2개 + RPC 7종만 사용
   · 잠금(PIN) 인증 전에는 목록·작성 폼을 렌더하지 않음
   · 완료된 업무 보고·요약·공유 링크·할 일 전용 (민감정보 금지 배너 상시 표시)
   ========================================================= */
(function () {
  'use strict';

  var SB_URL = 'https://ucjatlhehtxsynvjvrwb.supabase.co';
  var SB_KEY = 'sb_publishable_Mbq-EqecF3uvYA3XBj8JHw_SpRd4gpD';

  var CATS = ['보고', '요약', '링크', '할일'];
  var AUTHORS = ['유효석 목사', '피클(아이패드)', '므두셀라', '유효석 비서', '하베스터'];
  var ALL = '전체';

  var LS_PIN = 'hm_hchat_pin_v1';
  var SS_PIN = 'hm_hchat_pin_session_v1';
  var LS_AUTHOR = 'hm_hchat_author_v1';

  var ERR_TEXT = {
    invalid_pin: '입장 코드가 맞지 않습니다.',
    invalid_author: '작성자/AI명을 확인해 주세요. (1~60자)',
    invalid_category: '구분을 선택해 주세요. (보고·요약·링크·할일)',
    invalid_title: '제목을 확인해 주세요. (1~200자)',
    invalid_body: '본문이 너무 깁니다. (8,000자 이하)',
    invalid_links: '공유 링크를 확인해 주세요. (최대 20개)',
    invalid_id: '항목 식별자가 올바르지 않습니다.',
    message_not_found: '이미 삭제된 항목입니다. 새로고침 해 주세요.',
    network: '서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.',
    timeout: '응답이 지연되고 있습니다. 잠시 후 다시 시도해 주세요.'
  };

  var state = {
    pin: '',
    messages: [],
    category: ALL,
    todoOnly: false,
    query: '',
    loadedAt: null,
    loading: false,
    lastError: null,
    editingId: null,
    saving: false
  };

  var toastTimer = null;
  var searchTimer = null;

  /* ---------- 작은 도구 ---------- */
  function $(id) { return document.getElementById(id); }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function cleanText(s) {
    return String(s == null ? '' : s)
      .replace(/\r\n?/g, '\n')
      .replace(/\u00A0/g, ' ')
      .trim();
  }

  function cleanSingle(s) {
    return cleanText(s).replace(/\s+/g, ' ');
  }

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }

  /* 둥근 따옴표(“ ” ‘ ’)가 섞인 JSON 문자열도 파싱을 시도 */
  function parseJsonLoose(txt) {
    if (txt == null || txt === '') return null;
    if (typeof txt !== 'string') return txt;
    try { return JSON.parse(txt); } catch (e) { /* 아래에서 재시도 */ }
    try {
      var fixed = txt
        .replace(/[\u201C\u201D\u201E\u201F\u2033\u2036]/g, '"')
        .replace(/[\u2018\u2019\u201A\u201B\u2032\u2035]/g, "'");
      return JSON.parse(fixed);
    } catch (e2) { return null; }
  }

  function normalizeUrl(raw) {
    var s = String(raw == null ? '' : raw).replace(/\u00A0/g, ' ').trim();
    /* 복사·붙여넣기 시 섞이는 둥근 따옴표·꺾쇠 제거 */
    s = s.replace(/^[\s"'“”‘’<>]+|[\s"'“”‘’<>]+$/g, '');
    s = s.replace(/\s+/g, '');
    if (!s) return '';
    if (/^https?:\/\//i.test(s)) return s;
    if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return s;
    return 'https://' + s;
  }

  function isHttpUrl(s) {
    try {
      var u = new URL(s);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch (e) { return false; }
  }

  function normalizeLinks(raw) {
    if (typeof raw === 'string') raw = parseJsonLoose(raw);
    if (!Array.isArray(raw)) return [];
    var out = [];
    for (var i = 0; i < raw.length && out.length < 20; i++) {
      var item = raw[i];
      var label = '', url = '';
      if (typeof item === 'string') {
        url = normalizeUrl(item);
      } else if (item && typeof item === 'object') {
        label = cleanSingle(item.label || item.name || '').slice(0, 80);
        url = normalizeUrl(item.url || item.href || '');
      }
      if (url && isHttpUrl(url)) out.push({ label: label, url: url.slice(0, 2000) });
    }
    return out;
  }

  function normalizeRow(row) {
    if (!row || typeof row !== 'object' || !row.id) return null;
    return {
      id: String(row.id),
      author: row.author == null ? '' : String(row.author),
      category: CATS.indexOf(row.category) >= 0 ? row.category : '보고',
      title: row.title == null ? '' : String(row.title),
      body: row.body == null ? '' : String(row.body),
      links: normalizeLinks(row.links),
      is_done: !!row.is_done,
      created_at: row.created_at || '',
      updated_at: row.updated_at || ''
    };
  }

  function fmtTime(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var now = new Date();
    var head = d.getFullYear() === now.getFullYear()
      ? (d.getMonth() + 1) + '월 ' + d.getDate() + '일'
      : d.getFullYear() + '. ' + (d.getMonth() + 1) + '. ' + d.getDate() + '.';
    return head + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function fmtClock(d) {
    if (!(d instanceof Date) || isNaN(d.getTime())) return '';
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

  function fmtFull(iso) {
    var d = new Date(iso);
    return isNaN(d.getTime()) ? '' : d.toLocaleString('ko-KR');
  }

  function friendlyError(err) {
    if (!err) return '알 수 없는 오류가 발생했습니다.';
    var code = err.code || '';
    if (ERR_TEXT[code]) return ERR_TEXT[code];
    if (err.message && ERR_TEXT[err.message]) return ERR_TEXT[err.message];
    return err.message || '오류가 발생했습니다.';
  }

  /* ---------- PIN 저장 ---------- */
  function getStoredPins() {
    var ls = '', ss = '';
    try { ls = localStorage.getItem(LS_PIN) || ''; } catch (e) {}
    try { ss = sessionStorage.getItem(SS_PIN) || ''; } catch (e) {}
    return { ls: ls, ss: ss };
  }

  function storePin(pin, remember) {
    try {
      if (remember) {
        localStorage.setItem(LS_PIN, pin);
        sessionStorage.removeItem(SS_PIN);
      } else {
        sessionStorage.setItem(SS_PIN, pin);
        localStorage.removeItem(LS_PIN);
      }
    } catch (e) {}
  }

  function clearStoredPin() {
    try { localStorage.removeItem(LS_PIN); } catch (e) {}
    try { sessionStorage.removeItem(SS_PIN); } catch (e) {}
  }

  /* ---------- Supabase RPC ---------- */
  function rpc(name, payload, timeoutMs) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, timeoutMs || 15000) : 0;
    return fetch(SB_URL + '/rest/v1/rpc/' + encodeURIComponent(name), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': SB_KEY,
        'Authorization': 'Bearer ' + SB_KEY
      },
      body: JSON.stringify(payload || {}),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      if (timer) clearTimeout(timer);
      return res.text().then(function (txt) {
        var data = parseJsonLoose(txt);
        if (!res.ok) {
          var msg = (data && data.message) ? String(data.message) : ('요청 오류 (' + res.status + ')');
          var err = new Error(msg);
          err.code = msg.split('\n')[0].trim();
          err.status = res.status;
          throw err;
        }
        return data;
      });
    }, function (netErr) {
      if (timer) clearTimeout(timer);
      if (netErr && netErr.name === 'AbortError') {
        var te = new Error('timeout'); te.code = 'timeout'; throw te;
      }
      var ne = new Error('network'); ne.code = 'network'; throw ne;
    });
  }

  /* ---------- 잠금 화면 ---------- */
  function setLockMsg(msg) { $('lockMsg').textContent = msg || ''; }

  function showLock(msg) {
    closeSheet(true);
    state.pin = '';
    state.messages = [];
    state.loadedAt = null;
    state.lastError = null;
    state.loading = false;
    $('app').hidden = true;
    $('lockScreen').hidden = false;
    $('msgList').innerHTML = '';
    $('pinInput').value = '';
    setLockMsg(msg || '');
    setTimeout(function () { try { $('pinInput').focus(); } catch (e) {} }, 60);
  }

  function attemptEnter(pin, opts) {
    opts = opts || {};
    pin = String(pin == null ? '' : pin).trim();
    if (!/^\d{4,8}$/.test(pin)) {
      if (!opts.silent) setLockMsg('숫자 4자리 입장 코드를 입력해 주세요.');
      return;
    }
    var btn = $('lockSubmit');
    btn.disabled = true;
    btn.textContent = '확인 중…';
    if (!opts.silent) setLockMsg('');

    rpc('verify_harvester_chat_pin', { p_pin: pin }, 12000)
      .then(function (ok) {
        if (ok !== true) {
          var e = new Error('invalid_pin'); e.code = 'invalid_pin'; e.status = 403; throw e;
        }
        var remember = opts.remember !== undefined ? !!opts.remember : !!$('rememberPin').checked;
        state.pin = pin;
        storePin(pin, remember);
        $('lockScreen').hidden = true;
        $('app').hidden = false;
        state.loadedAt = null;
        state.lastError = null;
        state.category = ALL;
        state.todoOnly = false;
        state.query = '';
        $('searchInput').value = '';
        $('todoOnly').checked = false;
        $('clearSearch').hidden = true;
        renderTabs();
        renderList();
        updateStatus();
        return loadMessages(true);
      })
      .catch(function (err) {
        if (err && err.code === 'invalid_pin') {
          clearStoredPin();
          setLockMsg('입장 코드가 맞지 않습니다. 다시 확인해 주세요.');
        } else {
          setLockMsg('입장하지 못했습니다: ' + friendlyError(err));
        }
        if (!opts.silent) {
          try { $('pinInput').select(); } catch (e) {}
        }
      })
      .then(function () {
        btn.disabled = false;
        btn.textContent = '입장하기';
      });
  }

  function handleInvalidPin() {
    clearStoredPin();
    showLock('입장 코드가 만료되었거나 맞지 않습니다. 다시 입장해 주세요.');
  }

  /* ---------- 목록 불러오기 ---------- */
  function loadMessages(showLoading) {
    if (!state.pin) return Promise.resolve();
    state.loading = true;
    state.lastError = null;
    var rb = $('refreshBtn');
    rb.disabled = true;
    rb.textContent = '⏳';
    updateStatus();
    if (showLoading) renderList();

    return rpc('list_harvester_chat_messages', { p_pin: state.pin, p_limit: 300 }, 15000)
      .then(function (rows) {
        if (!Array.isArray(rows)) rows = [];
        state.messages = rows.map(normalizeRow).filter(Boolean).sort(function (a, b) {
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        });
        state.loadedAt = new Date();
        state.loading = false;
        rb.disabled = false;
        rb.textContent = '↻';
        renderAll();
      })
      .catch(function (err) {
        state.loading = false;
        rb.disabled = false;
        rb.textContent = '↻';
        if (err && err.code === 'invalid_pin') { handleInvalidPin(); return; }
        state.lastError = err;
        renderAll();
        showToast('불러오지 못했습니다: ' + friendlyError(err), true);
      });
  }

  /* ---------- 상태 / 요약 ---------- */
  function updateStatus() {
    var el = $('statusLine');
    if (!state.pin) { el.textContent = '잠김'; return; }
    if (state.loading) { el.textContent = '불러오는 중…'; return; }
    if (state.lastError) { el.textContent = '불러오기 실패 — ↻ 새로고침을 눌러 주세요'; return; }
    var t = state.loadedAt ? ' · ' + fmtClock(state.loadedAt) + ' 갱신' : '';
    el.textContent = '공유 저장소 연결됨 · ' + state.messages.length + '개' + t;
  }

  function updateSummary(shown) {
    var total = state.messages.length;
    var openTodos = state.messages.filter(function (m) { return m.category === '할일' && !m.is_done; }).length;
    var filtered = state.category !== ALL || state.todoOnly || !!state.query.trim();
    var parts = [];
    parts.push(filtered ? ('표시 ' + shown + '개 / 전체 ' + total + '개') : ('전체 ' + total + '개'));
    parts.push('미완료 할 일 ' + openTodos + '개');
    if (state.loadedAt) parts.push(fmtClock(state.loadedAt) + ' 갱신');
    $('listSummary').textContent = parts.join(' · ');
  }

  /* ---------- 탭 ---------- */
  function renderTabs() {
    var counts = { '전체': state.messages.length };
    CATS.forEach(function (c) { counts[c] = 0; });
    state.messages.forEach(function (m) {
      if (counts[m.category] != null) counts[m.category]++;
    });
    var html = [ALL].concat(CATS).map(function (cat) {
      var dot = cat === ALL ? '' : '<span class="tab-dot" aria-hidden="true"></span>';
      return '<button type="button" class="tab" role="tab" data-cat="' + esc(cat) + '" aria-selected="' + (state.category === cat ? 'true' : 'false') + '">' +
        dot + '<span>' + esc(cat) + '</span><span class="tab-count">' + (counts[cat] || 0) + '</span></button>';
    }).join('');
    $('tabs').innerHTML = html;
  }

  function onTabClick(e) {
    var btn = e.target.closest ? e.target.closest('.tab') : null;
    if (!btn) return;
    var cat = btn.getAttribute('data-cat');
    state.category = cat;
    if (state.todoOnly && cat !== ALL && cat !== '할일') {
      state.todoOnly = false;
      $('todoOnly').checked = false;
    }
    renderTabs();
    renderList();
  }

  /* ---------- 필터 ---------- */
  function getFiltered() {
    var q = state.query.trim().toLowerCase();
    var tokens = q ? q.split(/\s+/) : [];
    return state.messages.filter(function (m) {
      if (state.todoOnly) {
        if (m.category !== '할일' || m.is_done) return false;
        if (state.category !== ALL && m.category !== state.category) return false;
      } else if (state.category !== ALL && m.category !== state.category) {
        return false;
      }
      if (!tokens.length) return true;
      var hay = [m.title, m.body, m.author, m.category].concat(m.links.map(function (l) {
        return (l.label || '') + ' ' + (l.url || '');
      })).join(' ').toLowerCase();
      for (var i = 0; i < tokens.length; i++) {
        if (hay.indexOf(tokens[i]) === -1) return false;
      }
      return true;
    });
  }

  function resetFilters() {
    state.category = ALL;
    state.todoOnly = false;
    state.query = '';
    $('searchInput').value = '';
    $('todoOnly').checked = false;
    $('clearSearch').hidden = true;
    renderTabs();
    renderList();
  }

  /* ---------- 카드 렌더 ---------- */
  function cardHtml(m) {
    var cat = m.category;
    var isTodo = cat === '할일';
    var badges = '<span class="badge cat-' + esc(cat) + '">' + esc(cat) + '</span>';
    if (isTodo) badges += m.is_done
      ? '<span class="badge done">✓ 완료</span>'
      : '<span class="badge todo">미완료</span>';

    var linksHtml = '';
    if (m.links.length) {
      linksHtml = '<ul class="card-links">' + m.links.map(function (l) {
        var text = l.label ? esc(l.label) : esc(l.url);
        return '<li><a href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer">🔗 <span>' + text +
          ' <span class="ext" aria-hidden="true">↗</span></span></a>' +
          (l.label ? '<span class="link-url">' + esc(l.url) + '</span>' : '') + '</li>';
      }).join('') + '</ul>';
    }

    var doneToggle = isTodo
      ? '<label class="done-toggle' + (m.is_done ? ' checked' : '') + '"><input type="checkbox" data-act="toggle" data-id="' + esc(m.id) + '"' +
        (m.is_done ? ' checked' : '') + '><span>' + (m.is_done ? '완료됨' : '완료 표시') + '</span></label>'
      : '';

    var updated = '';
    var ct = new Date(m.created_at).getTime();
    var ut = new Date(m.updated_at).getTime();
    if (ut && ct && ut - ct > 1500) updated = '<div class="card-updated">수정됨 ' + esc(fmtTime(m.updated_at)) + '</div>';

    return '<article class="card cat-' + esc(cat) + (m.is_done ? ' is-done' : '') + '" data-id="' + esc(m.id) + '">' +
      '<div class="card-top"><div class="card-badges">' + badges + '</div>' +
      '<span class="card-time" title="' + esc(fmtFull(m.created_at)) + '">' + esc(fmtTime(m.created_at)) + '</span></div>' +
      '<h3 class="card-title">' + esc(m.title) + '</h3>' +
      (m.body ? '<div class="card-body">' + esc(m.body) + '</div>' : '') +
      linksHtml +
      '<div class="card-foot"><span class="card-author">' + esc(m.author) + '</span>' +
      '<div class="card-actions">' + doneToggle +
      '<button type="button" class="btn btn-tiny" data-act="edit" data-id="' + esc(m.id) + '">수정</button>' +
      '<button type="button" class="btn btn-tiny btn-danger-ghost" data-act="delete" data-id="' + esc(m.id) + '">삭제</button>' +
      '</div></div>' + updated + '</article>';
  }

  function renderList() {
    var listEl = $('msgList');

    if (state.loading && !state.messages.length) {
      listEl.innerHTML = '<div class="state-box"><div class="spinner" aria-hidden="true"></div><strong>불러오는 중…</strong></div>';
      updateSummary(0);
      updateStatus();
      return;
    }

    if (state.lastError && !state.messages.length) {
      listEl.innerHTML = '<div class="state-box"><div class="state-ico" aria-hidden="true">📡</div>' +
        '<strong>목록을 불러오지 못했습니다</strong><p>' + esc(friendlyError(state.lastError)) + '</p>' +
        '<button type="button" class="btn" data-act="retry">다시 시도</button></div>';
      updateSummary(0);
      updateStatus();
      return;
    }

    var items = getFiltered();
    if (!items.length) {
      if (!state.messages.length) {
        listEl.innerHTML = '<div class="state-box"><div class="state-ico" aria-hidden="true">💬</div>' +
          '<strong>아직 등록된 내용이 없습니다</strong>' +
          '<p>완료된 업무 보고·요약·공유 링크·할 일을 첫 번째로 올려 보세요.</p>' +
          '<button type="button" class="btn btn-gold" data-act="new">＋ 첫 글 쓰기</button></div>';
      } else {
        listEl.innerHTML = '<div class="state-box"><div class="state-ico" aria-hidden="true">🔎</div>' +
          '<strong>조건에 맞는 항목이 없습니다</strong>' +
          '<p>검색어나 필터를 바꿔 보세요.</p>' +
          '<button type="button" class="btn" data-act="reset-filters">필터 초기화</button></div>';
      }
    } else {
      listEl.innerHTML = items.map(cardHtml).join('');
    }
    updateSummary(items.length);
    updateStatus();
  }

  function renderAll() {
    renderTabs();
    renderList();
  }

  /* ---------- 메시지 찾기 / 갱신 ---------- */
  function findMsg(id) {
    for (var i = 0; i < state.messages.length; i++) {
      if (state.messages[i].id === id) return state.messages[i];
    }
    return null;
  }

  function replaceMsg(row) {
    for (var i = 0; i < state.messages.length; i++) {
      if (state.messages[i].id === row.id) { state.messages[i] = row; return; }
    }
    state.messages.unshift(row);
  }

  function addMsg(row) {
    state.messages = state.messages.filter(function (m) { return m.id !== row.id; });
    state.messages.unshift(row);
    state.messages.sort(function (a, b) {
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }

  function removeMsg(id) {
    state.messages = state.messages.filter(function (m) { return m.id !== id; });
  }

  /* ---------- 완료 토글 / 삭제 ---------- */
  function toggleDone(id, isDone, cb) {
    var m = findMsg(id);
    if (!m) return;
    if (cb) cb.disabled = true;
    rpc('toggle_harvester_chat_done', { p_pin: state.pin, p_id: id, p_is_done: !!isDone })
      .then(function (row) {
        var upd = normalizeRow(row);
        if (upd) replaceMsg(upd);
        renderAll();
        showToast(isDone ? '완료로 표시했습니다.' : '미완료로 되돌렸습니다.');
      })
      .catch(function (err) {
        if (err && err.code === 'invalid_pin') { handleInvalidPin(); return; }
        if (err && err.code === 'message_not_found') {
          removeMsg(id);
          renderAll();
          showToast('이미 삭제된 항목이었습니다.', true);
          return;
        }
        renderList();
        showToast('변경하지 못했습니다: ' + friendlyError(err), true);
      });
  }

  function deleteMessage(id) {
    var m = findMsg(id);
    if (!m) return;
    var shortTitle = m.title.length > 30 ? m.title.slice(0, 30) + '…' : m.title;
    if (!window.confirm('「' + shortTitle + '」 항목을 삭제할까요?\n삭제한 항목은 되돌릴 수 없습니다.')) return;
    rpc('delete_harvester_chat_message', { p_pin: state.pin, p_id: id })
      .then(function () {
        removeMsg(id);
        renderAll();
        showToast('삭제했습니다.');
      })
      .catch(function (err) {
        if (err && err.code === 'invalid_pin') { handleInvalidPin(); return; }
        if (err && err.code === 'message_not_found') {
          removeMsg(id);
          renderAll();
          showToast('이미 삭제된 항목이었습니다.');
          return;
        }
        showToast('삭제하지 못했습니다: ' + friendlyError(err), true);
      });
  }

  /* ---------- 작성 / 수정 시트 ---------- */
  function getLastAuthor() {
    try { return localStorage.getItem(LS_AUTHOR) || ''; } catch (e) { return ''; }
  }
  function saveLastAuthor(name) {
    try { localStorage.setItem(LS_AUTHOR, name); } catch (e) {}
  }

  function updateAuthorChipState() {
    var v = cleanSingle($('authorInput').value);
    var chips = document.querySelectorAll('#authorChips .chip-btn');
    for (var i = 0; i < chips.length; i++) {
      var a = chips[i].getAttribute('data-author');
      chips[i].classList.toggle('active', a === v);
    }
  }

  function setCategory(cat) {
    var btns = document.querySelectorAll('#categorySeg .seg-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute('aria-checked', btns[i].getAttribute('data-cat') === cat ? 'true' : 'false');
    }
    $('editDoneRow').hidden = !(state.editingId && cat === '할일');
  }

  function getSelectedCategory() {
    var el = document.querySelector('#categorySeg .seg-btn[aria-checked="true"]');
    return el ? el.getAttribute('data-cat') : '';
  }

  function addLinkRow(data) {
    var rows = $('linkRows');
    if (rows.children.length >= 20) {
      showFormMsg('공유 링크는 최대 20개까지 추가할 수 있습니다.');
      return;
    }
    var div = document.createElement('div');
    div.className = 'link-row';
    div.innerHTML =
      '<input class="link-label" type="text" maxlength="80" placeholder="표시 이름 (선택)" aria-label="링크 표시 이름">' +
      '<input class="link-url" type="text" inputmode="url" maxlength="2000" placeholder="https://..." aria-label="공유 링크 주소">' +
      '<button type="button" class="link-del" aria-label="링크 삭제" title="링크 삭제">✕</button>';
    div.querySelector('.link-label').value = (data && data.label) ? data.label : '';
    div.querySelector('.link-url').value = (data && data.url) ? data.url : '';
    rows.appendChild(div);
  }

  function collectLinks() {
    var rows = Array.prototype.slice.call(document.querySelectorAll('#linkRows .link-row'));
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      var label = cleanSingle(rows[i].querySelector('.link-label').value).slice(0, 80);
      var rawUrl = rows[i].querySelector('.link-url').value;
      var url = normalizeUrl(rawUrl);
      if (!url && !label) continue;
      if (!url) return { error: (i + 1) + '번째 링크 주소를 입력해 주세요.' };
      if (!isHttpUrl(url)) return { error: (i + 1) + '번째 링크 주소가 올바르지 않습니다: ' + url };
      out.push({ label: label, url: url.slice(0, 2000) });
    }
    if (out.length > 20) return { error: '공유 링크는 최대 20개까지 저장할 수 있습니다.' };
    return { links: out };
  }

  function showFormMsg(msg) { $('formMsg').textContent = msg || ''; }

  function openSheet(msg) {
    state.editingId = msg ? msg.id : null;
    $('editId').value = msg ? msg.id : '';
    $('sheetTitle').textContent = msg ? '항목 수정' : '새 글 쓰기';
    $('saveBtn').textContent = msg ? '저장하기' : '올리기';
    showFormMsg('');
    $('linkRows').innerHTML = '';

    $('authorInput').value = msg ? msg.author : getLastAuthor();
    updateAuthorChipState();

    var cat;
    if (msg) cat = msg.category;
    else if (state.category !== ALL) cat = state.category;
    else cat = state.todoOnly ? '할일' : '보고';
    setCategory(cat);

    $('titleInput').value = msg ? msg.title : '';
    $('bodyInput').value = msg ? msg.body : '';

    if (msg && msg.links && msg.links.length) {
      msg.links.forEach(function (l) { addLinkRow(l); });
    } else {
      addLinkRow(null);
    }

    $('editDone').checked = !!(msg && msg.is_done);
    $('editDoneRow').hidden = !(msg && cat === '할일');

    $('sheet').hidden = false;
    document.body.classList.add('sheet-open');
    setTimeout(function () {
      try { (msg ? $('titleInput') : ($('authorInput').value ? $('titleInput') : $('authorInput'))).focus(); } catch (e) {}
    }, 60);
  }

  function closeSheet(force) {
    if (state.saving && !force) return;
    $('sheet').hidden = true;
    document.body.classList.remove('sheet-open');
    state.editingId = null;
    showFormMsg('');
  }

  function onMsgSubmit(e) {
    e.preventDefault();
    if (state.saving) return;
    showFormMsg('');

    var author = cleanSingle($('authorInput').value);
    var category = getSelectedCategory();
    var title = cleanSingle($('titleInput').value);
    var body = cleanText($('bodyInput').value);

    if (!author) { showFormMsg('작성자/AI명을 입력하거나 위에서 선택해 주세요.'); try { $('authorInput').focus(); } catch (er) {} return; }
    if (author.length > 60) { showFormMsg('작성자/AI명은 60자 이하로 입력해 주세요.'); return; }
    if (CATS.indexOf(category) === -1) { showFormMsg('구분을 선택해 주세요.'); return; }
    if (!title) { showFormMsg('제목을 입력해 주세요.'); try { $('titleInput').focus(); } catch (er) {} return; }
    if (title.length > 200) { showFormMsg('제목은 200자 이하로 입력해 주세요.'); return; }
    if (body.length > 8000) { showFormMsg('본문은 8,000자 이하로 입력해 주세요.'); return; }

    var got = collectLinks();
    if (got.error) { showFormMsg(got.error); return; }

    var editing = state.editingId;
    var payload;
    if (editing) {
      payload = {
        p_pin: state.pin,
        p_id: editing,
        p_category: category,
        p_title: title,
        p_body: body,
        p_links: got.links,
        p_is_done: category === '할일' ? !!$('editDone').checked : false
      };
    } else {
      payload = {
        p_pin: state.pin,
        p_author: author,
        p_category: category,
        p_title: title,
        p_body: body,
        p_links: got.links
      };
    }

    state.saving = true;
    var saveBtn = $('saveBtn');
    var oldText = saveBtn.textContent;
    saveBtn.disabled = true;
    saveBtn.textContent = '저장 중…';

    var req = editing
      ? rpc('update_harvester_chat_message', payload, 15000)
      : rpc('create_harvester_chat_message', payload, 15000);

    req.then(function (row) {
      var saved = normalizeRow(row);
      if (saved) {
        if (editing) replaceMsg(saved); else addMsg(saved);
      }
      saveLastAuthor(author);
      state.saving = false;
      saveBtn.disabled = false;
      saveBtn.textContent = oldText;
      closeSheet(true);
      renderAll();
      showToast(editing ? '수정했습니다.' : '올렸습니다.');
    }).catch(function (err) {
      state.saving = false;
      saveBtn.disabled = false;
      saveBtn.textContent = oldText;
      if (err && err.code === 'invalid_pin') { closeSheet(true); handleInvalidPin(); return; }
      showFormMsg(friendlyError(err));
    });
  }

  /* ---------- 토스트 ---------- */
  function showToast(msg, isError) {
    var t = $('toast');
    t.textContent = msg;
    t.className = 'toast' + (isError ? ' error' : '');
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2800);
  }

  /* ---------- 이벤트 연결 ---------- */
  function bindEvents() {
    $('lockForm').addEventListener('submit', function (e) {
      e.preventDefault();
      attemptEnter($('pinInput').value, { silent: false, remember: $('rememberPin').checked });
    });

    $('tabs').addEventListener('click', onTabClick);

    $('searchInput').addEventListener('input', function () {
      var v = this.value || '';
      $('clearSearch').hidden = !v;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        state.query = v;
        renderList();
      }, 90);
    });
    $('clearSearch').addEventListener('click', function () {
      $('searchInput').value = '';
      $('clearSearch').hidden = true;
      state.query = '';
      renderList();
      try { $('searchInput').focus(); } catch (e) {}
    });

    $('todoOnly').addEventListener('change', function () {
      state.todoOnly = !!this.checked;
      if (state.todoOnly && state.category !== ALL && state.category !== '할일') {
        state.category = '할일';
        renderTabs();
      }
      renderList();
    });

    $('refreshBtn').addEventListener('click', function () { loadMessages(false); });

    $('lockBtn').addEventListener('click', function () {
      clearStoredPin();
      showLock('');
    });

    $('newBtn').addEventListener('click', function () { openSheet(null); });

    $('msgList').addEventListener('click', function (e) {
      var target = e.target.closest ? e.target.closest('[data-act]') : null;
      if (!target) return;
      var act = target.getAttribute('data-act');
      if (act === 'new') openSheet(null);
      else if (act === 'reset-filters') resetFilters();
      else if (act === 'retry') loadMessages(true);
      else if (act === 'edit') {
        var m = findMsg(target.getAttribute('data-id'));
        if (m) openSheet(m);
      } else if (act === 'delete') {
        deleteMessage(target.getAttribute('data-id'));
      }
    });

    $('msgList').addEventListener('change', function (e) {
      var cb = e.target.closest ? e.target.closest('input[data-act="toggle"]') : null;
      if (!cb) return;
      toggleDone(cb.getAttribute('data-id'), cb.checked, cb);
    });

    /* 시트 */
    $('sheet').addEventListener('click', function (e) {
      if (e.target && e.target.getAttribute && e.target.getAttribute('data-close') === '1') closeSheet(false);
    });
    $('sheetClose').addEventListener('click', function () { closeSheet(false); });
    $('cancelBtn').addEventListener('click', function () { closeSheet(false); });

    $('authorChips').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.chip-btn') : null;
      if (!b) return;
      $('authorInput').value = b.getAttribute('data-author');
      updateAuthorChipState();
    });
    $('authorInput').addEventListener('input', updateAuthorChipState);

    $('categorySeg').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.seg-btn') : null;
      if (!b) return;
      setCategory(b.getAttribute('data-cat'));
    });

    $('addLinkBtn').addEventListener('click', function () {
      addLinkRow(null);
      var rows = document.querySelectorAll('#linkRows .link-row');
      if (rows.length) {
        var last = rows[rows.length - 1];
        try { last.querySelector('.link-url').focus(); } catch (e) {}
      }
    });
    $('linkRows').addEventListener('click', function (e) {
      var del = e.target.closest ? e.target.closest('.link-del') : null;
      if (!del) return;
      var row = del.closest('.link-row');
      if (row) row.remove();
    });

    $('msgForm').addEventListener('submit', onMsgSubmit);

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !$('sheet').hidden) closeSheet(false);
    });

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && state.pin && !state.loading && !state.saving) loadMessages(false);
    });
  }

  function renderAuthorChips() {
    $('authorChips').innerHTML = AUTHORS.map(function (a) {
      return '<button type="button" class="chip-btn" data-author="' + esc(a) + '">' + esc(a) + '</button>';
    }).join('');
  }

  function renderCategorySeg() {
    $('categorySeg').innerHTML = CATS.map(function (c) {
      return '<button type="button" class="seg-btn" role="radio" data-cat="' + esc(c) + '" aria-checked="false">' + esc(c) + '</button>';
    }).join('');
  }

  /* ---------- 시작 ---------- */
  function init() {
    renderAuthorChips();
    renderCategorySeg();
    bindEvents();

    $('app').hidden = true;
    $('lockScreen').hidden = false;

    var pins = getStoredPins();
    if (pins.ls) $('rememberPin').checked = true;
    var autoPin = pins.ss || pins.ls;
    if (autoPin) {
      $('pinInput').value = autoPin;
      attemptEnter(autoPin, { silent: true, remember: !!pins.ls });
    } else {
      setTimeout(function () { try { $('pinInput').focus(); } catch (e) {} }, 80);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
