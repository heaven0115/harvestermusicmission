/* =========================================================
   하베스터 뮤직 사내 채팅방 · app.js (v2)
   ---------------------------------------------------------
   · Supabase cpc-fellowship 프로젝트의 harvester_chat_* 테이블·RPC만 사용
   · 개인별 아이디·비밀번호 로그인(세션 토큰 30일) + 1회성 초대코드 첫 등록
   · 관리자(admin): 👥 멤버·초대 관리 (초대·권한 회수/복구·삭제)
   · 로그인 전에는 목록·작성 폼을 렌더하지 않음
   · 완료된 업무 보고·요약·공유 링크·할 일 전용 (민감정보 금지 배너 상시 표시)
   ========================================================= */
(function () {
  'use strict';

  var SB_URL = 'https://ucjatlhehtxsynvjvrwb.supabase.co';
  var SB_KEY = 'sb_publishable_Mbq-EqecF3uvYA3XBj8JHw_SpRd4gpD';
  var APP_URL = 'https://heaven0115.github.io/harvestermusicmission/harvester-chat/';

  var CATS = ['보고', '요약', '링크', '할일'];
  var BASE_AUTHORS = ['유효석 목사', '피클(아이패드)', '므두셀라', '유효석 비서', '하베스터'];
  var ALL = '전체';

  var LS_TOKEN = 'hm_hchat_token_v2';
  var SS_TOKEN = 'hm_hchat_token_ss_v2';
  var LS_LAST_USER = 'hm_hchat_last_user_v1';
  var LS_AUTHOR = 'hm_hchat_author_v1';

  var ERR_TEXT = {
    invalid_credentials: '아이디 또는 비밀번호가 맞지 않습니다.',
    account_disabled: '이용 권한이 회수된 계정입니다. 관리자에게 문의해 주세요.',
    invalid_invite: '초대코드가 맞지 않거나 이미 사용된 코드입니다.',
    invalid_password: '비밀번호는 4~64자로 입력해 주세요.',
    invalid_username: '아이디는 소문자·숫자·_.-@ 2~40자로 입력해 주세요.',
    invalid_display_name: '표시 이름은 1~60자로 입력해 주세요.',
    invalid_role: '역할이 올바르지 않습니다.',
    username_exists: '이미 사용 중인 아이디입니다.',
    unauthorized: '로그인 세션이 만료되었거나 이용 권한이 회수되었습니다. 다시 로그인해 주세요.',
    forbidden: '이 작업은 관리자만 할 수 있습니다.',
    cannot_deactivate_self: '내 계정은 비활성화(권한 회수)할 수 없습니다.',
    cannot_delete_self: '내 계정은 삭제할 수 없습니다.',
    last_admin: '마지막 관리자는 회수하거나 삭제할 수 없습니다.',
    member_not_found: '이미 삭제된 멤버입니다.',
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
    token: '',
    member: null,
    messages: [],
    members: [],
    category: ALL,
    todoOnly: false,
    query: '',
    loadedAt: null,
    loading: false,
    lastError: null,
    editingId: null,
    saving: false,
    invRole: 'member',
    invMode: 'password',
    lastInviteText: ''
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
      member_id: row.member_id || null,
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

  /* ---------- 세션 토큰 저장 ---------- */
  function getStoredToken() {
    var ls = '', ss = '';
    try { ls = localStorage.getItem(LS_TOKEN) || ''; } catch (e) {}
    try { ss = sessionStorage.getItem(SS_TOKEN) || ''; } catch (e) {}
    if (ls) return { token: ls, remember: true };
    if (ss) return { token: ss, remember: false };
    return { token: '', remember: true };
  }

  function storeToken(token, remember) {
    try {
      if (remember) {
        localStorage.setItem(LS_TOKEN, token);
        sessionStorage.removeItem(SS_TOKEN);
      } else {
        sessionStorage.setItem(SS_TOKEN, token);
        localStorage.removeItem(LS_TOKEN);
      }
    } catch (e) {}
  }

  function clearStoredToken() {
    try { localStorage.removeItem(LS_TOKEN); } catch (e) {}
    try { sessionStorage.removeItem(SS_TOKEN); } catch (e) {}
  }

  function getLastUser() {
    try { return localStorage.getItem(LS_LAST_USER) || ''; } catch (e) { return ''; }
  }
  function saveLastUser(u) {
    try { localStorage.setItem(LS_LAST_USER, u); } catch (e) {}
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

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallbackCopy(text); });
    }
    return Promise.resolve(fallbackCopy(text));
  }

  function fallbackCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, ta.value.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) { return false; }
  }

  /* ---------- 잠금 화면 ---------- */
  function setLockMsg(msg) { $('lockMsg').textContent = msg || ''; }
  function setClaimMsg(msg) { $('claimMsg').textContent = msg || ''; }

  function switchAuthTab(which) {
    var isClaim = which === 'claim';
    $('tabLogin').setAttribute('aria-selected', isClaim ? 'false' : 'true');
    $('tabClaim').setAttribute('aria-selected', isClaim ? 'true' : 'false');
    $('loginForm').hidden = isClaim;
    $('claimForm').hidden = !isClaim;
    setLockMsg('');
    setClaimMsg('');
    setTimeout(function () {
      try { (isClaim ? $('claimUser') : $('loginUser')).focus(); } catch (e) {}
    }, 60);
  }

  function showLock(msg) {
    closeSheet(true);
    closePwSheet();
    closeMemberSheet();
    state.token = '';
    state.member = null;
    state.messages = [];
    state.members = [];
    state.loadedAt = null;
    state.lastError = null;
    state.loading = false;
    state.saving = false;
    $('app').hidden = true;
    $('lockScreen').hidden = false;
    $('msgList').innerHTML = '';
    $('memberList').innerHTML = '';
    $('inviteResult').hidden = true;
    $('loginPass').value = '';
    $('claimCode').value = '';
    $('claimPass').value = '';
    $('claimPass2').value = '';
    switchAuthTab('login');
    var lu = $('loginUser');
    if (!lu.value) lu.value = getLastUser();
    setLockMsg(msg || '');
    setTimeout(function () { try { (lu.value ? $('loginPass') : lu).focus(); } catch (e) {} }, 60);
  }

  function handleUnauthorized() {
    clearStoredToken();
    showLock('로그인 세션이 만료되었거나 이용 권한이 회수되었습니다. 다시 로그인해 주세요.');
  }

  function renderUserBar() {
    var m = state.member;
    if (!m) return;
    $('userName').textContent = m.display_name || m.username || '';
    var isAdmin = m.role === 'admin';
    var rb = $('userRole');
    rb.textContent = isAdmin ? '관리자' : '멤버';
    rb.className = 'role-badge ' + (isAdmin ? 'role-admin' : 'role-member');
    $('membersBtn').hidden = !isAdmin;
  }

  function activateSession(member, token, remember) {
    state.token = token;
    state.member = member;
    storeToken(token, remember);
    if (member && member.username) saveLastUser(member.username);

    $('lockScreen').hidden = true;
    $('app').hidden = false;
    $('loginPass').value = '';
    $('claimCode').value = '';
    $('claimPass').value = '';
    $('claimPass2').value = '';
    setLockMsg('');
    setClaimMsg('');

    renderUserBar();
    renderAuthorChips();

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
  }

  function doLogin() {
    var username = cleanSingle($('loginUser').value).toLowerCase();
    var password = $('loginPass').value || '';
    if (!username) { setLockMsg('아이디를 입력해 주세요.'); try { $('loginUser').focus(); } catch (e) {} return; }
    if (!password) { setLockMsg('비밀번호를 입력해 주세요.'); try { $('loginPass').focus(); } catch (e) {} return; }

    var btn = $('loginSubmit');
    btn.disabled = true;
    var oldText = btn.textContent;
    btn.textContent = '로그인 중…';
    setLockMsg('');

    rpc('login_harvester_chat', { p_username: username, p_password: password }, 12000)
      .then(function (res) {
        if (!res || !res.session_token || !res.member) {
          var e = new Error('invalid_credentials'); e.code = 'invalid_credentials'; throw e;
        }
        saveLastUser(username);
        return activateSession(res.member, res.session_token, !!$('rememberLogin').checked);
      })
      .catch(function (err) {
        if (err && err.code === 'invalid_credentials') {
          setLockMsg('아이디 또는 비밀번호가 맞지 않습니다.');
          try { $('loginPass').select(); } catch (e) {}
        } else if (err && err.code === 'account_disabled') {
          setLockMsg(ERR_TEXT.account_disabled);
        } else {
          setLockMsg('로그인하지 못했습니다: ' + friendlyError(err));
        }
      })
      .then(function () {
        btn.disabled = false;
        btn.textContent = oldText;
      });
  }

  function doClaim() {
    var username = cleanSingle($('claimUser').value).toLowerCase();
    var code = cleanSingle($('claimCode').value);
    var pw = $('claimPass').value || '';
    var pw2 = $('claimPass2').value || '';
    if (!username) { setClaimMsg('아이디를 입력해 주세요.'); try { $('claimUser').focus(); } catch (e) {} return; }
    if (!code) { setClaimMsg('1회성 초대코드를 입력해 주세요.'); try { $('claimCode').focus(); } catch (e) {} return; }
    if (pw.length < 4) { setClaimMsg('새 비밀번호는 4자 이상으로 정해 주세요.'); try { $('claimPass').focus(); } catch (e) {} return; }
    if (pw.length > 64) { setClaimMsg('새 비밀번호는 64자 이하로 정해 주세요.'); return; }
    if (pw !== pw2) { setClaimMsg('새 비밀번호가 서로 다릅니다. 다시 확인해 주세요.'); try { $('claimPass2').focus(); } catch (e) {} return; }

    var btn = $('claimSubmit');
    btn.disabled = true;
    var oldText = btn.textContent;
    btn.textContent = '등록 중…';
    setClaimMsg('');

    rpc('claim_harvester_chat_invite', { p_username: username, p_invite_code: code, p_new_password: pw }, 12000)
      .then(function (res) {
        if (!res || !res.session_token || !res.member) {
          var e = new Error('invalid_invite'); e.code = 'invalid_invite'; throw e;
        }
        saveLastUser(username);
        try { $('claimUser').value = ''; } catch (e) {}
        return activateSession(res.member, res.session_token, true);
      })
      .catch(function (err) {
        if (err && err.code === 'invalid_invite') {
          setClaimMsg('초대코드가 맞지 않거나 이미 사용된 코드입니다.');
        } else if (err && err.code === 'account_disabled') {
          setClaimMsg(ERR_TEXT.account_disabled);
        } else if (err && err.code === 'invalid_password') {
          setClaimMsg(ERR_TEXT.invalid_password);
        } else {
          setClaimMsg('등록하지 못했습니다: ' + friendlyError(err));
        }
      })
      .then(function () {
        btn.disabled = false;
        btn.textContent = oldText;
      });
  }

  function doLogout() {
    var tok = state.token;
    clearStoredToken();
    showLock('');
    showToast('로그아웃했습니다.');
    if (tok) {
      rpc('logout_harvester_chat', { p_session_token: tok }, 8000).catch(function () { /* 무시 */ });
    }
  }

  /* ---------- 목록 불러오기 ---------- */
  function loadMessages(showLoading) {
    if (!state.token) return Promise.resolve();
    state.loading = true;
    state.lastError = null;
    var rb = $('refreshBtn');
    rb.disabled = true;
    rb.textContent = '⏳';
    updateStatus();
    if (showLoading) renderList();

    return rpc('list_harvester_chat_messages', { p_session_token: state.token, p_limit: 300 }, 15000)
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
        if (err && err.code === 'unauthorized') { handleUnauthorized(); return; }
        state.lastError = err;
        renderAll();
        showToast('불러오지 못했습니다: ' + friendlyError(err), true);
      });
  }

  /* ---------- 상태 / 요약 ---------- */
  function updateStatus() {
    var el = $('statusLine');
    if (!state.token) { el.textContent = '잠김'; return; }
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
  function toggleDone(id, cb) {
    var m = findMsg(id);
    if (!m) return;
    if (cb) cb.disabled = true;
    rpc('toggle_harvester_chat_done', { p_session_token: state.token, p_id: id })
      .then(function (row) {
        var upd = normalizeRow(row);
        if (upd) replaceMsg(upd);
        renderAll();
        showToast(upd && upd.is_done ? '완료로 표시했습니다.' : '미완료로 되돌렸습니다.');
      })
      .catch(function (err) {
        if (err && err.code === 'unauthorized') { handleUnauthorized(); return; }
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
    rpc('delete_harvester_chat_message', { p_session_token: state.token, p_id: id })
      .then(function () {
        removeMsg(id);
        renderAll();
        showToast('삭제했습니다.');
      })
      .catch(function (err) {
        if (err && err.code === 'unauthorized') { handleUnauthorized(); return; }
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

    $('authorInput').value = msg ? msg.author : (getLastAuthor() || (state.member ? state.member.display_name : ''));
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
    if ($('pwSheet').hidden && $('memberSheet').hidden) document.body.classList.remove('sheet-open');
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
        p_session_token: state.token,
        p_id: editing,
        p_category: category,
        p_title: title,
        p_body: body,
        p_links: got.links
      };
    } else {
      payload = {
        p_session_token: state.token,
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

    var wantDone = !!(editing && category === '할일' && $('editDone').checked);

    var req = editing
      ? rpc('update_harvester_chat_message', payload, 15000)
      : rpc('create_harvester_chat_message', payload, 15000);

    req.then(function (row) {
      var saved = normalizeRow(row);
      if (editing && saved && category === '할일' && wantDone !== saved.is_done) {
        return rpc('toggle_harvester_chat_done', { p_session_token: state.token, p_id: saved.id }, 15000)
          .then(function (r2) { var s2 = normalizeRow(r2); return s2 || saved; })
          .catch(function () { return saved; });
      }
      return saved;
    }).then(function (saved) {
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
      if (err && err.code === 'unauthorized') { closeSheet(true); handleUnauthorized(); return; }
      showFormMsg(friendlyError(err));
    });
  }

  /* ---------- 비밀번호 변경 시트 ---------- */
  function openPwSheet() {
    $('pwCur').value = '';
    $('pwNew').value = '';
    $('pwNew2').value = '';
    $('pwMsg').textContent = '';
    $('pwSheet').hidden = false;
    document.body.classList.add('sheet-open');
    setTimeout(function () { try { $('pwCur').focus(); } catch (e) {} }, 60);
  }

  function closePwSheet() {
    $('pwSheet').hidden = true;
    if ($('sheet').hidden && $('memberSheet').hidden) document.body.classList.remove('sheet-open');
  }

  function onPwSubmit(e) {
    e.preventDefault();
    var cur = $('pwCur').value || '';
    var np = $('pwNew').value || '';
    var np2 = $('pwNew2').value || '';
    var msgEl = $('pwMsg');
    msgEl.textContent = '';

    if (!cur) { msgEl.textContent = '현재 비밀번호를 입력해 주세요.'; try { $('pwCur').focus(); } catch (er) {} return; }
    if (np.length < 4) { msgEl.textContent = '새 비밀번호는 4자 이상으로 정해 주세요.'; try { $('pwNew').focus(); } catch (er) {} return; }
    if (np.length > 64) { msgEl.textContent = '새 비밀번호는 64자 이하로 정해 주세요.'; return; }
    if (np !== np2) { msgEl.textContent = '새 비밀번호가 서로 다릅니다. 다시 확인해 주세요.'; try { $('pwNew2').focus(); } catch (er) {} return; }

    var btn = $('pwSave');
    btn.disabled = true;
    var old = btn.textContent;
    btn.textContent = '변경 중…';

    rpc('change_harvester_chat_password', { p_session_token: state.token, p_current_password: cur, p_new_password: np }, 15000)
      .then(function () {
        closePwSheet();
        showToast('비밀번호를 변경했습니다.');
      })
      .catch(function (err) {
        if (err && err.code === 'unauthorized') { closePwSheet(); handleUnauthorized(); return; }
        if (err && err.code === 'invalid_credentials') {
          msgEl.textContent = '현재 비밀번호가 맞지 않습니다.';
        } else {
          msgEl.textContent = friendlyError(err);
        }
      })
      .then(function () {
        btn.disabled = false;
        btn.textContent = old;
      });
  }

  /* ---------- 멤버·초대 관리 시트 (관리자) ---------- */
  function openMemberSheet() {
    if (!state.member || state.member.role !== 'admin') return;
    $('inviteMsg').textContent = '';
    $('memberListMsg').textContent = '';
    $('inviteResult').hidden = true;
    state.lastInviteText = '';
    $('memberSheet').hidden = false;
    document.body.classList.add('sheet-open');
    loadMembers();
  }

  function closeMemberSheet() {
    $('memberSheet').hidden = true;
    if ($('sheet').hidden && $('pwSheet').hidden) document.body.classList.remove('sheet-open');
  }

  function loadMembers() {
    $('memberListMsg').textContent = '';
    $('memberList').innerHTML = '<div class="member-empty">불러오는 중…</div>';
    return rpc('list_harvester_chat_members', { p_session_token: state.token }, 15000)
      .then(function (list) {
        state.members = Array.isArray(list) ? list : [];
        renderMembers();
      })
      .catch(function (err) {
        if (err && err.code === 'unauthorized') { handleUnauthorized(); return; }
        state.members = [];
        $('memberList').innerHTML = '';
        $('memberListMsg').textContent = '멤버 목록을 불러오지 못했습니다: ' + friendlyError(err);
      });
  }

  function renderMembers() {
    var list = state.members;
    if (!list.length) {
      $('memberList').innerHTML = '<div class="member-empty">표시할 멤버가 없습니다.</div>';
      return;
    }
    var me = state.member || {};
    $('memberList').innerHTML = list.map(function (m) {
      var self = m.id === me.id;
      var isAdmin = m.role === 'admin';
      var statusHtml;
      if (!m.is_active) statusHtml = '<span class="status-badge st-inactive">회수됨</span>';
      else if (m.has_invite) statusHtml = '<span class="status-badge st-pending">초대 대기</span>';
      else statusHtml = '<span class="status-badge st-active">활성</span>';

      var meta = [];
      meta.push('마지막 로그인 ' + (m.last_login_at ? fmtTime(m.last_login_at) : '없음'));
      if (m.created_by) meta.push('초대 ' + m.created_by);

      var acts = [];
      if (!self) {
        if (m.is_active) {
          acts.push('<button type="button" class="btn btn-tiny btn-danger-ghost" data-act="revoke" data-id="' + esc(m.id) + '">권한 회수</button>');
        } else {
          acts.push('<button type="button" class="btn btn-tiny" data-act="restore" data-id="' + esc(m.id) + '">권한 복구</button>');
        }
        acts.push('<button type="button" class="btn btn-tiny btn-danger-ghost" data-act="delete" data-id="' + esc(m.id) + '">삭제</button>');
      } else {
        acts.push('<span class="self-tag">나</span>');
      }

      return '<div class="member-row' + (m.is_active ? '' : ' is-off') + '" data-id="' + esc(m.id) + '">' +
        '<div class="member-main">' +
          '<div class="member-title">' +
            '<strong>' + esc(m.display_name) + '</strong>' +
            '<span class="member-username">@' + esc(m.username) + '</span>' +
            '<span class="role-badge ' + (isAdmin ? 'role-admin' : 'role-member') + '">' + (isAdmin ? '관리자' : '멤버') + '</span>' +
            statusHtml +
          '</div>' +
          '<div class="member-meta">' + esc(meta.join(' · ')) + '</div>' +
        '</div>' +
        '<div class="member-actions">' + acts.join('') + '</div>' +
      '</div>';
    }).join('');
  }

  function findMember(id) {
    for (var i = 0; i < state.members.length; i++) {
      if (state.members[i].id === id) return state.members[i];
    }
    return null;
  }

  function onMemberListClick(e) {
    var btn = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!btn) return;
    var act = btn.getAttribute('data-act');
    var m = findMember(btn.getAttribute('data-id'));
    if (!m) return;
    var label = '「' + (m.display_name || m.username) + '」(@' + m.username + ')';
    $('memberListMsg').textContent = '';

    if (act === 'revoke') {
      if (!window.confirm(label + ' 님의 권한을 회수할까요?\n즉시 로그아웃되고 더 이상 접속할 수 없습니다.')) return;
      btn.disabled = true;
      rpc('set_harvester_chat_member_active', { p_session_token: state.token, p_member_id: m.id, p_is_active: false }, 15000)
        .then(function (res) {
          var n = res && res.sessions_revoked != null ? res.sessions_revoked : 0;
          showToast('권한을 회수했습니다. (활성 세션 ' + n + '개 즉시 만료)');
          return loadMembers();
        })
        .catch(function (err) {
          if (err && err.code === 'unauthorized') { handleUnauthorized(); return; }
          $('memberListMsg').textContent = '권한을 회수하지 못했습니다: ' + friendlyError(err);
          btn.disabled = false;
        });
    } else if (act === 'restore') {
      btn.disabled = true;
      rpc('set_harvester_chat_member_active', { p_session_token: state.token, p_member_id: m.id, p_is_active: true }, 15000)
        .then(function () {
          showToast('권한을 복구했습니다.');
          return loadMembers();
        })
        .catch(function (err) {
          if (err && err.code === 'unauthorized') { handleUnauthorized(); return; }
          $('memberListMsg').textContent = '권한을 복구하지 못했습니다: ' + friendlyError(err);
          btn.disabled = false;
        });
    } else if (act === 'delete') {
      if (!window.confirm(label + ' 님을 완전히 삭제할까요?\n삭제하면 되돌릴 수 없으며, 이 사람이 쓴 글은 작성자 이름만 남고 그대로 보존됩니다.')) return;
      btn.disabled = true;
      rpc('delete_harvester_chat_member', { p_session_token: state.token, p_member_id: m.id }, 15000)
        .then(function () {
          showToast('멤버를 삭제했습니다.');
          return loadMembers();
        })
        .catch(function (err) {
          if (err && err.code === 'unauthorized') { handleUnauthorized(); return; }
          $('memberListMsg').textContent = '멤버를 삭제하지 못했습니다: ' + friendlyError(err);
          btn.disabled = false;
        });
    }
  }

  function setInvRole(role) {
    state.invRole = role === 'admin' ? 'admin' : 'member';
    var btns = document.querySelectorAll('#invRoleSeg .seg-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute('aria-checked', btns[i].getAttribute('data-role') === state.invRole ? 'true' : 'false');
    }
  }

  function setInvMode(mode) {
    state.invMode = mode === 'invite' ? 'invite' : 'password';
    var btns = document.querySelectorAll('#invModeSeg .seg-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute('aria-checked', btns[i].getAttribute('data-mode') === state.invMode ? 'true' : 'false');
    }
    if (state.invMode === 'invite') {
      $('invSecretLabel').innerHTML = '1회성 초대코드 <span class="field-note">(비우면 자동 발급 · 직접 정할 수도 있음)</span>';
      $('invSecret').placeholder = '비워 두면 자동으로 만들어 드립니다';
    } else {
      $('invSecretLabel').innerHTML = '초기 비밀번호 <span class="field-note">(비우면 자동 생성)</span>';
      $('invSecret').placeholder = '비워 두면 자동으로 만들어 드립니다';
    }
  }

  function buildInviteText(res) {
    var m = (res && res.member) || {};
    var lines = [];
    lines.push('[하베스터 뮤직 사내 채팅방 접속 안내]');
    lines.push('');
    lines.push('주소: ' + APP_URL);
    lines.push('아이디: ' + (m.username || ''));
    lines.push('표시 이름: ' + (m.display_name || ''));
    lines.push('역할: ' + (m.role === 'admin' ? '관리자' : '멤버'));
    lines.push('');
    if (res && res.as_invite_code) {
      lines.push('1회성 초대코드: ' + (res.initial_secret || ''));
      lines.push('');
      lines.push('접속 방법');
      lines.push('1) 위 주소를 엽니다.');
      lines.push('2) ‘초대코드로 첫 등록’ 탭을 선택합니다.');
      lines.push('3) 아이디·초대코드·새 비밀번호를 입력하고 [등록하고 시작하기]를 누릅니다.');
      lines.push('※ 이 초대코드는 한 번만 사용할 수 있습니다.');
    } else {
      lines.push('초기 비밀번호: ' + (res && res.initial_secret ? res.initial_secret : ''));
      lines.push('');
      lines.push('접속 방법');
      lines.push('1) 위 주소를 엽니다.');
      lines.push('2) 아이디와 초기 비밀번호로 로그인합니다.');
      lines.push('3) 로그인 후 상단 [🔑 비밀번호 변경]에서 새 비밀번호로 바꿔 주세요.');
    }
    return lines.join('\n');
  }

  function onInviteSubmit(e) {
    e.preventDefault();
    var msgEl = $('inviteMsg');
    msgEl.textContent = '';
    var username = cleanSingle($('invUser').value).toLowerCase();
    var displayName = cleanSingle($('invName').value);
    var secret = cleanSingle($('invSecret').value);

    if (!/^[a-z0-9_.@-]{2,40}$/.test(username)) {
      msgEl.textContent = '아이디는 소문자·숫자·_.-@ 2~40자로 입력해 주세요. (예: pikmin, ai-harvester)';
      try { $('invUser').focus(); } catch (er) {}
      return;
    }
    if (!displayName || displayName.length > 60) {
      msgEl.textContent = '표시 이름을 1~60자로 입력해 주세요.';
      try { $('invName').focus(); } catch (er) {}
      return;
    }
    if (secret && (secret.length < 4 || secret.length > 64)) {
      msgEl.textContent = '초기 비밀번호(또는 초대코드)는 4~64자로 입력해 주세요.';
      try { $('invSecret').focus(); } catch (er) {}
      return;
    }

    var btn = $('inviteSubmit');
    btn.disabled = true;
    var old = btn.textContent;
    btn.textContent = '만드는 중…';

    rpc('invite_harvester_chat_member', {
      p_session_token: state.token,
      p_username: username,
      p_display_name: displayName,
      p_role: state.invRole,
      p_temp_password: secret,
      p_as_invite_code: state.invMode === 'invite'
    }, 15000)
      .then(function (res) {
        var text = buildInviteText(res);
        state.lastInviteText = text;
        $('inviteResultTitle').textContent = res && res.as_invite_code
          ? '1회성 초대코드가 발급되었습니다'
          : '초기 비밀번호가 설정되었습니다';
        $('inviteResultText').textContent = text;
        $('inviteResult').hidden = false;
        $('invUser').value = '';
        $('invName').value = '';
        $('invSecret').value = '';
        showToast('초대를 만들었습니다. 접속 안내를 복사해 전달해 주세요.');
        return loadMembers();
      })
      .catch(function (err) {
        if (err && err.code === 'unauthorized') { handleUnauthorized(); return; }
        msgEl.textContent = friendlyError(err);
      })
      .then(function () {
        btn.disabled = false;
        btn.textContent = old;
      });
  }

  function onCopyInvite() {
    if (!state.lastInviteText) return;
    copyText(state.lastInviteText).then(function (ok) {
      showToast(ok ? '접속 안내를 복사했습니다.' : '복사하지 못했습니다. 안내 문구를 길게 눌러 복사해 주세요.', !ok);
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
    /* 잠금 화면 */
    $('tabLogin').addEventListener('click', function () { switchAuthTab('login'); });
    $('tabClaim').addEventListener('click', function () { switchAuthTab('claim'); });
    $('loginForm').addEventListener('submit', function (e) { e.preventDefault(); doLogin(); });
    $('claimForm').addEventListener('submit', function (e) { e.preventDefault(); doClaim(); });

    /* 앱 상단바 */
    $('membersBtn').addEventListener('click', openMemberSheet);
    $('pwBtn').addEventListener('click', openPwSheet);
    $('logoutBtn').addEventListener('click', doLogout);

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
      toggleDone(cb.getAttribute('data-id'), cb);
    });

    /* 작성/수정 시트 */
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

    /* 비밀번호 변경 시트 */
    $('pwSheet').addEventListener('click', function (e) {
      if (e.target && e.target.getAttribute && e.target.getAttribute('data-close-pw') === '1') closePwSheet();
    });
    $('pwClose').addEventListener('click', closePwSheet);
    $('pwCancel').addEventListener('click', closePwSheet);
    $('pwForm').addEventListener('submit', onPwSubmit);

    /* 멤버·초대 관리 시트 */
    $('memberSheet').addEventListener('click', function (e) {
      if (e.target && e.target.getAttribute && e.target.getAttribute('data-close-member') === '1') closeMemberSheet();
    });
    $('memberClose').addEventListener('click', closeMemberSheet);
    $('memberRefresh').addEventListener('click', loadMembers);
    $('memberList').addEventListener('click', onMemberListClick);
    $('invRoleSeg').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.seg-btn') : null;
      if (b) setInvRole(b.getAttribute('data-role'));
    });
    $('invModeSeg').addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.seg-btn') : null;
      if (b) setInvMode(b.getAttribute('data-mode'));
    });
    $('inviteForm').addEventListener('submit', onInviteSubmit);
    $('copyInviteBtn').addEventListener('click', onCopyInvite);

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (!$('sheet').hidden) closeSheet(false);
      else if (!$('pwSheet').hidden) closePwSheet();
      else if (!$('memberSheet').hidden) closeMemberSheet();
    });

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && state.token && !state.loading && !state.saving && $('sheet').hidden) loadMessages(false);
    });
  }

  function renderAuthorChips() {
    var list = [];
    if (state.member && state.member.display_name && BASE_AUTHORS.indexOf(state.member.display_name) === -1) {
      list.push(state.member.display_name);
    }
    BASE_AUTHORS.forEach(function (a) { if (list.indexOf(a) === -1) list.push(a); });
    $('authorChips').innerHTML = list.map(function (a) {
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
    /* 구버전(v1) 공용 PIN 저장값 정리 */
    try { localStorage.removeItem('hm_hchat_pin_v1'); } catch (e) {}
    try { sessionStorage.removeItem('hm_hchat_pin_session_v1'); } catch (e) {}

    renderCategorySeg();
    bindEvents();

    $('app').hidden = true;
    $('lockScreen').hidden = false;
    $('loginUser').value = getLastUser();

    var stored = getStoredToken();
    if (stored.token) {
      rpc('whoami_harvester_chat', { p_session_token: stored.token }, 12000)
        .then(function (res) {
          var m = res && res.member;
          if (!m || !m.id || !m.role) {
            var e = new Error('unauthorized'); e.code = 'unauthorized'; throw e;
          }
          return activateSession(m, stored.token, stored.remember);
        })
        .catch(function (err) {
          clearStoredToken();
          showLock('');
          if (err && err.code === 'network') setLockMsg('서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.');
        });
    } else {
      setTimeout(function () { try { ($('loginUser').value ? $('loginPass') : $('loginUser')).focus(); } catch (e) {} }, 80);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
