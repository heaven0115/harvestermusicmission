/* CPC 전도회 소통방 — 4·9전도회 공통 앱 */
(function () {
  'use strict';

  var ROOM = window.CPC_ROOM || 'cpc4';
  var ROOM_NAME = window.CPC_ROOM_NAME || '4전도회';
  var ROOM_TITLE = window.CPC_ROOM_TITLE || ('CPC ' + ROOM_NAME);
  var SB_URL = 'https://ucjatlhehtxsynvjvrwb.supabase.co';
  var SB_KEY = 'sb_publishable_Mbq-EqecF3uvYA3XBj8JHw_SpRd4gpD';
  var BUCKET = 'fellowship-photos';
  var LS = 'cpc_fellowship_' + ROOM;
  var AUTHOR_KEY = 'cpc_fellowship_author';
  var LISTEN_NAME_KEY = 'cpc_fellowship_listen_name';
  var GAMES_MODE_KEY = 'cpc_fellowship_games_mode';
  // 🎮 레크레이션 게임 — 소통방 안 iframe으로 바로 엽니다. (게임 자산을 고치면 버전을 함께 올립니다)
  var GAMES_URL = '../games/';
  var GAMES_VER = '20261223a';

  // 📷 월례회 QR 출석 — QR로 들어온 성도가 이름을 적으면 이 방의 회원 명부에 자동 등록합니다.
  // 명부는 공지 한 줄(태그)에 이름을 덧붙이는 방식이라, 여러 사람이 동시에 찍어도 서로 덮어쓰지 않습니다.
  var MEMBER_NOTICE_TAG = '[CPC_MEMBERS_V1]';
  var QR_NAME_KEY = 'cpc_fellowship_qr_name_' + ROOM;
  // 👤 회원 프로필 사진 — 공지 한 줄(태그)에 {name, path, by, at}을 덧붙이는 방식(같은 이름은 최신 사진이 보입니다).
  // 사진 파일은 기존 사진 버킷(fellowship-photos)의 ROOM/profile-… 파일로 올립니다. 새 테이블·RPC 없음.
  var PROFILE_NOTICE_TAG = '[CPC_PROFILE_PHOTOS_V1]';
  var CONTACT_NOTICE_TAG = '[CPC_MEMBER_CONTACTS_V1]';
  var PROFILE_NAME_KEY = 'cpc_fellowship_my_name_' + ROOM;
  var PROFILE_MAX_SIDE = 480;
  // 🔐 관리자 모드 — PIN 확인 후 세션(탭) 동안만 유지
  var ADMIN_SESS_KEY = 'cpc_fellowship_admin_' + ROOM;

  // 매일성경 청취 체크 — 이 방에 대응하는 Supabase room 값
  var BIBLE_ROOM = (ROOM === 'cpc9') ? 'fellowship-9' : 'fellowship-4';
  var WORD_PATH = '../daily-word/';
  var BIBLE_FILTERS = [
    { id: 'month', label: '이번 달' },
    { id: 'half', label: '최근 6개월' },
    { id: 'year', label: '최근 1년' },
    { id: 'all', label: '전체 누적' }
  ];

  // 전도회 정기모임 보고서 — 「목사님께」와 같은 secret_messages 통로를 쓰되,
  // 본문 앞에 이 표지를 붙여 일반 비밀 메시지와 구분합니다. (목사님만 열람)
  var REPORT_PREFIX = '[MEETING_REPORT_V1]';
  var ORG_SHORT = String(ROOM_NAME).replace(/\s*전도회\s*$/, '') || ROOM_NAME;
  var REPORT_DRAFT_KEY = 'cpc_fellowship_report_draft_' + ROOM;
  var REPORT_MAX = 2800;
  var REPORT_FIELDS = [
    { k: 'social', label: '사회', max: 40 },
    { k: 'prayer', label: '기도', max: 40 },
    { k: 'preacher', label: '말씀/설교자', max: 60 },
    { k: 'place', label: '모임장소', max: 80 },
    { k: 'attendees', label: '참석인원', max: 40 },
    { k: 'nextMeeting', label: '다음모임', max: 60 }
  ];
  var REPORT_BLOCKS = [
    { k: 'memberNews', label: '회원동정', max: 400 },
    { k: 'plan', label: '사업계획', max: 500 },
    { k: 'finance', label: '회계보고', max: 500 },
    { k: 'etc', label: '기타사항', max: 400 }
  ];
  // 📷 손글씨 보고서 사진 자동 기입 — 단독 「전도회 모임 보고서」(fellowship-report)의
  // Apps Script 백엔드를 그대로 씁니다. Gemini API 키는 서버(스크립트 속성)에만 있고 여기엔 없습니다.
  var REPORT_API_URL = 'https://script.google.com/macros/s/AKfycbxE6pjLMwhUt3i8DMXDoBd2DzbKqIhMJMblu3Axg_Yis7NrLdMOfD7wTp28YFh6xCQP/exec';
  var OCR_MAX_SIDE = 1600;
  var OCR_JPEG_QUALITY = 0.82;
  var OCR_TIMEOUT_MS = 90000;
  var OCR_FORM_KEYS = ['month', 'day', 'year', 'chair', 'secretary', 'social', 'prayer', 'preacher',
    'place', 'attendees', 'nextMeeting', 'memberNews', 'plan', 'finance', 'etc'];
  var OCR_DATE_KEYS = { month: 1, day: 1, year: 1 };

  var ORG_NOTICE_TAG = '[CPC_ORG_DATA_V1]';
  var DEFAULT_CPC9_ORG = {
    officers: [
      { role: '회장', name: '홍광성 집사' },
      { role: '부회장 (남)', name: '김동규 장로' },
      { role: '부회장 (여)', name: '유계환 권사' },
      { role: '총무', name: '박금승 장로' },
      { role: '회계', name: '고헬렌 권사' },
      { role: '부회계', name: '이종순 권사' },
      { role: '서기', name: '김동규 장로 (남부회장 겸직)' },
      { role: '회계감사', name: '이남재 집사' },
      { role: '선교전도부장', name: '김본옥 집사' },
      { role: '영성부장', name: '임재영 장로' },
      { role: '영성부차장', name: '유계환 권사 (여부회장 겸직)' },
      { role: '친교봉사부장', name: '박대니엘 장로' },
      { role: '친교봉사부차장', name: '최주억 집사 (겸직)' },
      { role: '심방부장 (남)', name: '홍원표 장로' },
      { role: '심방부장 (여)', name: '김장강 권사' },
      { role: '체육부장', name: '최주억 집사 (겸직)' }
    ],
    groups: [
      { id: 1, name: '1반', leader: '유계환 권사 (겸직)', members: [] },
      { id: 2, name: '2반', leader: '유계환 권사 (겸직)', members: [] },
      { id: 3, name: '3반', leader: '최주자 권사', members: [] },
      { id: 4, name: '4반', leader: '최주자 권사', members: [] },
      { id: 5, name: '5반', leader: '고헬렌 권사 (겸직)', members: [] },
      { id: 6, name: '6반', leader: '고헬렌 권사 (겸직)', members: [] },
      { id: 7, name: '7반', leader: '정에스더 권사', members: [] },
      { id: 8, name: '8반', leader: '정에스더 권사', members: [] },
      { id: 9, name: '9반', leader: '전경자 권사', members: [] },
      { id: 10, name: '10반', leader: '전경자 권사', members: [] }
    ]
  };

  var TABS = [
    { id: 'notice', label: '공지' }
  ];
  if (ROOM === 'cpc9') {
    TABS.push({ id: 'org', label: '임원·반별' });
  }
  TABS = TABS.concat([
    { id: 'bible', label: '매일성경', icon: '📖' },
    { id: 'prayer', label: '기도' },
    { id: 'event', label: '일정' },
    { id: 'attend', label: '회원 명부 및 출석' },
    { id: 'photo', label: '사진' },
    { id: 'report', label: '모임보고서' },
    { id: 'minutes', label: '회의록', icon: '🎙️' },
    { id: 'secret', label: '목사님께' },
    { id: 'games', label: '🎮 게임' }
  ]);
  var WD = ['일', '월', '화', '수', '목', '금', '토'];

  var state = {
    code: '',
    tab: 'notice',
    data: null,
    loading: false,
    secretPass: '',
    secrets: null,
    pdfUrl: '',
    author: '',
    fetchedAt: 0,
    orgFilter: 'all',
    gamesMode: 'play',
    admin: false,
    rosterBible: null,
    bible: { since: 'month', board: null, names: null, word: null, loading: false },
    reportOcrRunning: false,
    reportOcrPending: null
  };

  var el = {};
  var $ = function (s, r) { return (r || document).querySelector(s); };

  /* ---------- 유틸 ---------- */
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }

  function storeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function storeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function storeDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function sessGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function sessSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  function sessDel(k) { try { sessionStorage.removeItem(k); } catch (e) {} }

  /* ---------- 관리자 모드 (PIN 확인 후 수정·삭제 기능 열기) ---------- */
  // 기본 진입은 일반 회원 모드입니다. 상단 「🔐 관리자」 → 인앱 PIN 모달로 PIN을 확인하면
  // 관리자 모드가 되어 삭제·수정 버튼이 나타나고, 「나가기」를 누르면 곧바로 회원 모드로 돌아갑니다.
  // PIN은 코드에 적지 않고 서버(RPC)가 확인해 줍니다.
  function isAdmin() { return state.admin === true; }

  var modalResolve = null;
  function hideAdminModal() {
    if (el.adminModal) el.adminModal.hidden = true;
    if (el.adminModalCard) el.adminModalCard.innerHTML = '';
    document.body.style.overflow = ((el.sheet && !el.sheet.hidden) || (el.lightbox && !el.lightbox.hidden)) ? 'hidden' : '';
  }
  function showAdminModal(html) {
    if (!el.adminModal || !el.adminModalCard) return;
    el.adminModalCard.innerHTML = html;
    el.adminModal.hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function modalAnswer(ok) {
    var fn = modalResolve;
    modalResolve = null;
    hideAdminModal();
    if (fn) fn(!!ok);
  }
  function uiConfirm(opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      modalResolve = resolve;
      showAdminModal(
        '<div class="am-ico" aria-hidden="true">' + esc(opts.icon || '❓') + '</div>' +
        '<h2 class="am-title">' + esc(opts.title || '확인') + '</h2>' +
        '<p class="am-desc">' + esc(opts.desc || '').replace(/\n/g, '<br>') + '</p>' +
        '<div class="am-actions">' +
        '<button type="button" class="btn btn-ghost" data-am="cancel">' + esc(opts.cancelText || '취소') + '</button>' +
        '<button type="button" class="btn ' + (opts.danger ? 'btn-danger-solid' : 'btn-primary') + '" data-am="ok">' + esc(opts.okText || '확인') + '</button>' +
        '</div>');
    });
  }
  function openAdminLogin(msg) {
    showAdminModal(
      '<div class="am-ico" aria-hidden="true">🔐</div>' +
      '<h2 class="am-title">관리자 로그인</h2>' +
      '<p class="am-desc">관리자 PIN을 입력하시면 관리자 모드로 전환되어 수정·삭제 기능이 열립니다.</p>' +
      '<form id="admin-pin-form" autocomplete="off">' +
      '<input id="admin-pin-input" class="am-input" name="pin" type="tel" inputmode="numeric" pattern="[0-9]*" maxlength="8" placeholder="관리자 PIN" autocomplete="off" enterkeyhint="go">' +
      '<p class="am-msg" id="admin-pin-msg" role="alert">' + esc(msg || '') + '</p>' +
      '<div class="am-actions">' +
      '<button type="button" class="btn btn-ghost" data-am="cancel">취소</button>' +
      '<button type="submit" class="btn btn-primary" id="admin-pin-ok">확인</button>' +
      '</div></form>');
    setTimeout(function () {
      var inp = document.getElementById('admin-pin-input');
      if (inp && window.innerWidth > 640) { try { inp.focus(); } catch (e) {} }
    }, 60);
  }
  function submitAdminPin(form) {
    var input = form.querySelector('input[name=pin]');
    var msg = document.getElementById('admin-pin-msg');
    var btn = document.getElementById('admin-pin-ok');
    var pin = String((input && input.value) || '').trim();
    if (!/^\d{3,8}$/.test(pin)) {
      if (msg) msg.textContent = '숫자 PIN을 입력해 주세요.';
      if (input) { try { input.focus(); } catch (e) {} }
      return;
    }
    if (msg) msg.textContent = '';
    if (btn) { btn.disabled = true; btn.textContent = '확인 중…'; }
    if (input) input.disabled = true;
    rpc('get_secret_messages', { p_room: ROOM, p_pass: pin }).then(function (list) {
      enterAdmin(pin, list);
    }, function (e) {
      if (btn) { btn.disabled = false; btn.textContent = '확인'; }
      if (input) { input.disabled = false; try { input.focus(); input.select(); } catch (err) {} }
      if (msg) msg.textContent = (e && e.code === '28000') ? 'PIN이 맞지 않습니다. 다시 입력해 주세요.' : ((e && e.message) || '확인하지 못했습니다. 네트워크를 확인해 주세요.');
    });
  }
  function enterAdmin(pin, list) {
    state.admin = true;
    state.secretPass = pin;
    state.secrets = Array.isArray(list) ? list : [];
    sessSet(ADMIN_SESS_KEY, pin);
    modalResolve = null;
    hideAdminModal();
    renderAdminBar();
    render();
    toast('🔓 관리자 모드로 들어왔습니다.');
  }
  function exitAdmin(silent) {
    state.admin = false;
    state.secretPass = '';
    state.secrets = null;
    sessDel(ADMIN_SESS_KEY);
    renderAdminBar();
    render();
    if (!silent) toast('일반 회원 모드로 돌아왔습니다.');
  }
  function renderAdminBar() {
    if (!el.adminBar) return;
    if (state.admin) {
      el.adminBar.className = 'admin-bar is-admin';
      el.adminBar.innerHTML = '<span class="admin-badge">🔓 관리자 모드</span>' +
        '<button type="button" class="admin-exit-btn" data-admin="exit">나가기</button>';
    } else {
      el.adminBar.className = 'admin-bar is-member';
      el.adminBar.innerHTML = '<button type="button" class="admin-login-btn" data-admin="login">🔐 관리자</button>';
    }
    el.adminBar.hidden = false;
  }
  // 탭을 새로 연 경우(관리자 모드 유지) — 서버에 PIN을 다시 확인해 유효할 때만 유지합니다.
  function restoreAdminSession() {
    var pass = sessGet(ADMIN_SESS_KEY);
    if (!pass) return;
    state.admin = true;
    state.secretPass = pass;
    renderAdminBar();
    rpc('get_secret_messages', { p_room: ROOM, p_pass: pass }).then(function (list) {
      state.secrets = Array.isArray(list) ? list : [];
      if (state.tab === 'secret' || state.tab === 'report') render();
    }, function (e) {
      if (e && e.code === '28000') {
        state.admin = false; state.secretPass = ''; state.secrets = null; sessDel(ADMIN_SESS_KEY);
        renderAdminBar(); render();
        toast('관리자 모드가 풀렸습니다. 다시 로그인해 주세요.', true);
      }
    });
  }

  function fmtDate(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WD[d.getDay()] + ')';
  }
  function fmtTime(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    var h = d.getHours(), m = d.getMinutes();
    var ap = h < 12 ? '오전' : '오후';
    var hh = h % 12; if (hh === 0) hh = 12;
    return ap + ' ' + hh + ':' + pad(m);
  }
  function fmtFull(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '.' + pad(d.getMonth() + 1) + '.' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function fmtDateOnly(s) {
    var p = String(s || '').split('-');
    if (p.length !== 3) return esc(s || '');
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return (+p[1]) + '월 ' + (+p[2]) + '일 (' + WD[d.getDay()] + ')';
  }
  function photoUrl(path) {
    return SB_URL + '/storage/v1/object/public/' + BUCKET + '/' +
      String(path || '').split('/').map(encodeURIComponent).join('/');
  }

  /* ---------- 👤 회원 프로필 사진 ---------- */
  // [CPC_PROFILE_PHOTOS_V1] 공지 한 줄에 {name, path, by, at}이 들어 있습니다. 같은 이름이 여러 줄이면
  // 가장 최근 사진이 보이고, 관리자가 삭제하면 그 이름의 줄을 모두 지워 예전 사진이 되살아나지 않게 합니다.
  function profileMap() {
    var map = {};
    var latestT = {};
    ((state.data && state.data.notices) || []).forEach(function (n) {
      if (!n || n.title !== PROFILE_NOTICE_TAG || !n.body) return;
      var o = null;
      try { o = JSON.parse(n.body); } catch (e) { return; }
      if (!o) return;
      var nm = normName(o.name);
      if (!nm) return;
      var k = nameKey(nm);
      var t = new Date(o.at || n.created_at || 0).getTime();
      if (isNaN(t)) t = 0;
      if (latestT[k] == null || t >= latestT[k]) {
        latestT[k] = t;
        if (o.removed || !o.path) {
          delete map[k];
        } else {
          map[k] = {
            name: nm, path: String(o.path), by: normName(o.by || ''),
            at: o.at || n.created_at || '', noticeId: n.id, t: t
          };
        }
      }
    });
    return map;
  }
  function profileHistory(name) {
    var key = nameKey(name);
    if (!key) return [];
    var items = [];
    ((state.data && state.data.notices) || []).forEach(function (n) {
      if (!n || n.title !== PROFILE_NOTICE_TAG || !n.body) return;
      var o = null;
      try { o = JSON.parse(n.body); } catch (e) { return; }
      if (!o) return;
      var nm = normName(o.name);
      if (!nm || nameKey(nm) !== key) return;
      var t = new Date(o.at || n.created_at || 0).getTime();
      if (isNaN(t)) t = 0;
      items.push({
        name: nm,
        path: o.removed ? '' : String(o.path || ''),
        removed: !!o.removed || !o.path,
        by: normName(o.by || ''),
        at: o.at || n.created_at || '',
        noticeId: n.id,
        t: t
      });
    });
    items.sort(function (a, b) { return a.t - b.t; });
    return items;
  }
  function prevProfilePhoto(name) {
    var cur = profileOf(name);
    if (!cur) return null;
    var hist = profileHistory(name);
    for (var i = hist.length - 1; i >= 0; i--) {
      var h = hist[i];
      if (!h.removed && h.path && h.path !== cur.path) {
        return h;
      }
    }
    return null;
  }
  function profileOf(name) {
    if (!normName(name)) return null;
    return profileMap()[nameKey(name)] || null;
  }
  function avatarInitial(name) {
    var s = String(name == null ? '' : name).replace(/\s+/g, '');
    return s ? s.charAt(0) : '?';
  }
  function avatarHtml(name, cls) {
    var p = profileOf(name);
    var c = 'avatar' + (cls ? ' ' + cls : '');
    var initial = esc(avatarInitial(name));
    if (p) {
      return '<span class="' + c + '" data-initial="' + initial + '">' +
        '<img src="' + esc(photoUrl(p.path)) + '" alt="' + esc(name) + ' 사진" loading="lazy" decoding="async" onerror="this.remove()"></span>';
    }
    return '<span class="' + c + ' is-empty" data-initial="' + initial + '" aria-hidden="true"></span>';
  }
  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function localInputNow() {
    var d = new Date();
    d.setMinutes(0, 0, 0); d.setHours(d.getHours() + 1);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  var toastTimer = null;
  function toast(msg, isError) {
    if (!el.toast) return;
    el.toast.textContent = msg;
    el.toast.className = 'toast' + (isError ? ' is-error' : '');
    el.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.hidden = true; }, 2600);
  }

  /* ---------- Supabase ---------- */
  function rpc(name, params) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 15000) : null;
    var opts = {
      method: 'POST',
      headers: {
        'apikey': SB_KEY,
        'Authorization': 'Bearer ' + SB_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(params || {})
    };
    if (ctrl) opts.signal = ctrl.signal;

    return fetch(SB_URL + '/rest/v1/rpc/' + name, opts).then(function (res) {
      if (timer) clearTimeout(timer);
      return res.text().then(function (txt) {
        var data = null;
        if (txt) { try { data = JSON.parse(txt); } catch (e) { data = txt; } }
        if (!res.ok) {
          var code = data && data.code ? String(data.code) : '';
          var msg = data && data.message ? String(data.message) : ('요청을 처리하지 못했습니다. (' + res.status + ')');
          var err = new Error(msg);
          err.status = res.status;
          err.code = code;
          throw err;
        }
        return data;
      });
    }, function (e) {
      if (timer) clearTimeout(timer);
      var err = new Error(e && e.name === 'AbortError' ? '시간이 오래 걸립니다. 네트워크를 확인해 주세요.' : '네트워크에 연결하지 못했습니다.');
      err.code = 'network';
      throw err;
    });
  }

  function handleError(e, fallback) {
    if (e && (e.code === '28000')) {
      toast('입장 코드가 맞지 않아 다시 잠급니다.', true);
      setTimeout(lockApp, 900);
      return;
    }
    toast((e && e.message) ? e.message : (fallback || '문제가 생겼습니다.'), true);
  }

  /* ---------- 삭제 (관리자 PIN 필요) ---------- */
  function isBadPassword(e) {
    return !!e && (e.code === '42501' || /invalid_password/.test(String(e.message || '')));
  }

  // 공지·기도·일정·출석·사진·목사님께(비밀 메시지) 여섯 곳의 삭제는 모두 관리자 PIN이 있어야 합니다.
  // 관리자 모드로 들어가 있으면 그 PIN을 그대로 씁니다.
  function deleteWithPass(name, params, okMsg, opts) {
    opts = opts || {};
    var passKey = opts.passKey || 'p_pass';

    function run(pass, onFail) {
      var args = {};
      Object.keys(params).forEach(function (k) { args[k] = params[k]; });
      args[passKey] = pass;
      rpc(name, args).then(function () {
        closeSheet();
        if (!opts.keepLightbox) closeLightbox();
        toast(okMsg || '삭제했습니다.');
        if (opts.after) opts.after(); else loadData(false);
      }, function (e) {
        if (onFail) { onFail(isBadPassword(e) ? '비밀번호가 맞지 않습니다.' : ((e && e.message) || '삭제하지 못했습니다.')); return; }
        if (isBadPassword(e)) { toast('비밀번호가 맞지 않습니다.', true); return; }
        handleError(e, '삭제하지 못했습니다.');
      });
    }

    if (state.secretPass) { run(state.secretPass); return; }

    openSheet('목사님 비밀번호 확인',
      '<form id="del-pass-form">' +
      '<p class="hint" style="margin:0 0 12px">삭제는 목사님만 할 수 있습니다. 비밀번호를 입력해 주세요.</p>' +
      '<div class="field"><input name="pass" type="tel" inputmode="numeric" maxlength="8" placeholder="비밀번호" autocomplete="off" required></div>' +
      '<p class="hint" id="del-pass-msg" role="alert" style="margin:0 0 8px;min-height:18px;color:#c0342b"></p>' +
      '<div class="sheet-actions"><button type="button" class="btn btn-ghost" data-close>취소</button>' +
      '<button type="submit" class="btn btn-primary">삭제</button></div></form>', opts.above);

    var form = $('#del-pass-form');
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var pass = (form.pass.value || '').trim();
      var msg = $('#del-pass-msg');
      if (!pass) { form.pass.focus(); return; }
      var btn = form.querySelector('button[type=submit]');
      btn.disabled = true; btn.textContent = '확인 중…';
      run(pass, function (errMsg) {
        btn.disabled = false; btn.textContent = '삭제';
        if (msg) msg.textContent = errMsg;
      });
    });
  }

  /* ---------- 데이터 ---------- */
  function loadData(showSpinner) {
    if (state.loading) return Promise.resolve();
    state.loading = true;
    if (showSpinner) el.view.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    return rpc('get_room_data', { p_room: ROOM, p_code: state.code }).then(function (data) {
      state.data = data || {};
      state.fetchedAt = Date.now();
      state.loading = false;
      render();
    }, function (e) {
      state.loading = false;
      handleError(e, '자료를 불러오지 못했습니다.');
      if (!state.data) {
        el.view.innerHTML = '<div class="empty"><strong>자료를 불러오지 못했습니다</strong>네트워크를 확인한 뒤 위의 ↻ 버튼을 눌러 주세요.</div>';
      }
    });
  }

  /* ---------- 화면 ---------- */
  function render() {
    // 화면을 다시 그리면 손글씨 선택 바도 사라지므로 대기 중이던 선택은 비웁니다.
    state.reportOcrPending = null;
    if (state.tab !== 'report') state.reportOcrRunning = false;
    var meta = TABS.filter(function (t) { return t.id === state.tab; })[0] || TABS[0];
    var head = '<div class="section-head"><h1>' + esc(meta.label) + '</h1><span class="hint">' + esc(ROOM_NAME) + '</span></div>';
    var body = '';
    switch (state.tab) {
      case 'notice': body = renderNotices(); break;
      case 'org': body = renderOrg(); break;
      case 'bible': body = renderBible(); break;
      case 'prayer': body = renderPrayers(); break;
      case 'event': body = renderEvents(); break;
      case 'attend': body = renderAttendance(); break;
      case 'photo': body = renderPhotos(); break;
      case 'report': body = renderReport(); break;
      case 'minutes': body = renderMinutes(); break;
      case 'secret': body = renderSecret(); break;
      case 'games': body = renderGames(); break;
    }
    el.view.innerHTML = head + body;
    if (state.tab === 'report' && state.reportOcrRunning) setReportOcrBusy(true, '손글씨를 읽는 중이에요...');
    el.fab.hidden = (state.tab === 'secret' || state.tab === 'bible' || state.tab === 'report' || state.tab === 'minutes' || state.tab === 'org' || state.tab === 'games' || (state.tab === 'attend' && !isAdmin()));
    markTabs();
    if (state.tab === 'bible') {
      loadBibleWord();
      loadBibleBoard(false);
      loadBibleNames();
    }
    if (state.tab === 'attend') loadRosterBible();
  }

  function markTabs() {
    Array.prototype.forEach.call(el.tabs.querySelectorAll('.tab'), function (b) {
      b.classList.toggle('is-active', b.getAttribute('data-tab') === state.tab);
    });
  }

  function emptyBox(title, sub) {
    return '<div class="empty"><strong>' + esc(title) + '</strong>' + esc(sub || '') + '</div>';
  }

  /* 게임 */
  function gameUserName() {
    return String(state.author || storeGet(LISTEN_NAME_KEY) || storeGet(QR_NAME_KEY) || '').trim();
  }
  function gamesSrc(mode) {
    var src = GAMES_URL + '?v=' + GAMES_VER;
    if (mode === 'host') return src;
    src += '&mode=play';
    var nm = gameUserName();
    if (nm) src += '&name=' + encodeURIComponent(nm);
    return src;
  }
  function renderGames() {
    var mode = state.gamesMode === 'host' ? 'host' : 'play';
    var nm = gameUserName();
    var src = gamesSrc(mode);
    var hint = mode === 'host'
      ? '🎤 사회자 화면 — 소그룹·월례회에서 방장이 문제를 띄우고 진행할 때 쓰세요. 성도님들은 <b>📱 참여자 화면</b>으로 답을 보냅니다.'
      : (nm
        ? '🙋 <b>' + esc(nm) + '</b> 이름으로 바로 참여합니다. 게임 화면에서 이름을 바꿀 수 있어요.'
        : '🙋 게임 화면 위쪽 “내 이름”에 이름을 적어 주세요. 한 번 적어 두면 다음부터 자동으로 채워집니다.');
    return '<div class="games-bar">' +
        '<div class="games-switch" role="group" aria-label="게임 화면 전환">' +
          '<button type="button" class="games-mode-btn' + (mode === 'play' ? ' is-on' : '') + '" data-act="games-mode" data-mode="play" aria-pressed="' + (mode === 'play') + '">📱 참여자 화면</button>' +
          '<button type="button" class="games-mode-btn' + (mode === 'host' ? ' is-on' : '') + '" data-act="games-mode" data-mode="host" aria-pressed="' + (mode === 'host') + '">🎤 사회자 화면</button>' +
        '</div>' +
        '<a class="games-open" href="' + esc(src) + '" target="_blank" rel="noopener">↗ 새 창</a>' +
      '</div>' +
      '<p class="games-hint">' + hint + '</p>' +
      '<iframe id="games-frame" class="games-frame" src="' + esc(src) + '" title="교회 레크레이션 게임" allow="fullscreen; clipboard-write" allowfullscreen></iframe>';
  }

  /* 공지 */
  function renderNotices() {
    var list = ((state.data && state.data.notices) || []).filter(function (n) {
      return !isSystemNotice(n);
    });
    if (!list.length) return emptyBox('아직 공지가 없습니다', '오른쪽 아래 + 버튼으로 첫 공지를 남겨 보세요.');
    return list.map(function (n) {
      return '<article class="card">' +
        (n.pinned ? '<span class="badge">📌 고정</span>' : '') +
        '<h2 class="card-title">' + esc(n.title) + '</h2>' +
        (n.body ? '<p class="card-body">' + esc(n.body) + '</p>' : '') +
        '<div class="card-meta"><span>' + esc(n.author || '이름 없음') + '</span><span class="dot"></span>' +
        '<span>' + fmtFull(n.created_at) + '</span>' +
        (isAdmin() ? '<button class="link-btn" data-act="del-notice" data-id="' + esc(n.id) + '">삭제</button>' : '') + '</div>' +
        '</article>';
    }).join('');
  }

  /* 임원·반별 조직표 (9전도회) */
  function cloneDefaultOrg() {
    return JSON.parse(JSON.stringify(DEFAULT_CPC9_ORG));
  }

  function getOrgData() {
    var notices = (state.data && state.data.notices) || [];
    var matched = notices.filter(function (n) { return n.title === ORG_NOTICE_TAG && n.body; });
    matched.sort(function (a, b) {
      return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
    });
    if (matched.length) {
      try {
        var parsed = JSON.parse(matched[0].body);
        if (parsed && Array.isArray(parsed.officers) && Array.isArray(parsed.groups)) {
          return parsed;
        }
      } catch (e) {}
    }
    return cloneDefaultOrg();
  }

  function saveOrgData(org, okMsg) {
    return rpc('add_notice', {
      p_room: ROOM,
      p_code: state.code,
      p_title: ORG_NOTICE_TAG,
      p_body: JSON.stringify(org),
      p_author: state.author || ROOM_NAME,
      p_pinned: false
    }).then(function () {
      if (!state.data) state.data = {};
      if (!Array.isArray(state.data.notices)) state.data.notices = [];
      state.data.notices.unshift({
        id: 'local-' + Date.now(),
        title: ORG_NOTICE_TAG,
        body: JSON.stringify(org),
        author: state.author || ROOM_NAME,
        created_at: new Date().toISOString()
      });
      render();
      toast(okMsg || '저장했습니다.');
    }, function (e) {
      handleError(e, '저장하지 못했습니다.');
    });
  }

  function orgPlainText(org) {
    var lines = ['[' + ROOM_NAME + ' 임·부·차·반장 및 반별 명단]', ''];
    lines.push('■ 임원 · 부장 · 차장');
    (org.officers || []).forEach(function (o) {
      lines.push('- ' + o.role + ': ' + (o.name || '미정'));
    });
    lines.push('');
    lines.push('■ 반별 명단');
    (org.groups || []).forEach(function (g) {
      var leaderTxt = g.leader ? ('반장: ' + g.leader) : '반장: 미정';
      var memTxt = (g.members && g.members.length) ? g.members.join(', ') : '(명단 없음)';
      lines.push('[' + g.name + ' · ' + leaderTxt + '] ' + memTxt);
    });
    return lines.join('\n');
  }

  function renderOrg() {
    var org = getOrgData();
    var officers = org.officers || [];
    var groups = org.groups || [];
    var totalMembers = groups.reduce(function (acc, g) { return acc + (g.members ? g.members.length : 0); }, 0);
    var leaderCount = groups.filter(function (g) { return !!(g.leader && g.leader.trim()); }).length;

    var out = '<div class="org-summary">' +
      '<span class="muted">반장 <b>' + leaderCount + '/' + groups.length + '</b>반 · 등록 반원 <b>' + totalMembers + '</b>명</span>' +
      '<div class="org-summary-btns">' +
      '<button type="button" class="org-mini-btn org-photo-top-btn" data-act="my-photo">📷 내 사진 올리기</button>' +
      '<button type="button" class="org-mini-btn" data-act="org-copy">명단 복사</button>' +
      '</div></div>';

    out += '<div class="org-self-guide">아래 반 카드에 <b>본인 이름을 직접 추가</b>하고, <b>이름이나 📷 내 사진 올리기</b>를 눌러 얼굴 사진을 올려 주세요! (이름과 얼굴이 자동으로 함께 표시됩니다)</div>';

    out += '<section class="card">' +
      '<div class="org-card-head"><h2>임원 · 부장 · 차장</h2>' +
      '<button type="button" class="org-mini-btn" data-act="org-edit-officers">수정 · 추가</button></div>' +
      '<div class="org-grid">' + officers.map(function (o) {
        return '<div class="org-item"><span class="org-role">' + esc(o.role) + '</span>' +
          '<span class="org-name">' + (o.name ? avatarHtml(o.name, 'avatar-xs') : '') + esc(o.name || '미정') + '</span></div>';
      }).join('') + '</div></section>';

    out += '<div class="group-label">반별 명단 (1반~10반)</div>';
    out += '<div class="org-pills">' +
      '<button type="button" class="org-pill' + (state.orgFilter === 'all' ? ' is-on' : '') + '" data-act="org-filter" data-gid="all">전체 (' + totalMembers + ')</button>' +
      groups.map(function (g) {
        var cnt = (g.members && g.members.length) || 0;
        var active = String(state.orgFilter) === String(g.id);
        return '<button type="button" class="org-pill' + (active ? ' is-on' : '') + '" data-act="org-filter" data-gid="' + esc(g.id) + '">' +
          esc(g.name) + (cnt ? ' (' + cnt + ')' : '') + '</button>';
      }).join('') + '</div>';

    var visible = state.orgFilter === 'all' ? groups : groups.filter(function (g) { return String(g.id) === String(state.orgFilter); });
    out += visible.map(function (g) {
      var members = g.members || [];
      var hasLeader = !!(g.leader && g.leader.trim());
      return '<article class="card" data-org-group="' + esc(g.id) + '">' +
        '<div class="org-group-head">' +
          '<div class="org-group-title">' +
            '<span class="org-group-badge">' + esc(g.name) + '</span>' +
            '<span class="org-leader' + (hasLeader ? '' : ' is-empty') + '">반장: ' + esc(hasLeader ? g.leader : '미정') + '</span>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:6px">' +
            '<span class="count">' + members.length + '명</span>' +
            (isAdmin() ? '<button type="button" class="org-mini-btn" data-act="org-edit-leader" data-gid="' + esc(g.id) + '">반장 ' + (hasLeader ? '수정' : '지정') + '</button>' : '') +
          '</div>' +
        '</div>' +
        '<div class="chips">' + (members.length ? members.map(function (m, idx) {
          return isAdmin()
            ? '<button type="button" class="chip with-face" data-act="org-rm-member" data-gid="' + esc(g.id) + '" data-idx="' + idx + '" title="눌러서 삭제">' + avatarHtml(m, 'avatar-xs') + esc(m) + ' ✕</button>'
            : '<button type="button" class="chip with-face is-photo-btn" data-act="profile-photo" data-name="' + esc(m) + '" title="눌러서 내 얼굴 사진 올리기 · 보기">' + avatarHtml(m, 'avatar-xs') + esc(m) + '</button>';
        }).join('') : '<span class="muted" style="font-size:13.5px">아직 등록된 반원이 없습니다. 아래에서 이름을 추가해 주세요.</span>') + '</div>' +
        '<form class="att-form att-self org-self-add" data-org-add="' + esc(g.id) + '">' +
          '<input name="name" placeholder="' + esc(g.name) + ' 내 이름 입력 (예: 홍길동 집사)" maxlength="30" autocomplete="off" enterkeyhint="done">' +
          '<button type="submit">+ 이름 추가</button>' +
        '</form>' +
        '</article>';
    }).join('');

    return out;
  }

  function openOrgOfficersForm() {
    var org = getOrgData();
    var rowsHtml = (org.officers || []).map(function (o) {
      return '<div class="org-edit-row">' +
        '<input name="role" value="' + esc(o.role) + '" placeholder="직책" maxlength="30" required>' +
        '<input name="name" value="' + esc(o.name) + '" placeholder="이름·직분" maxlength="40">' +
        '<button type="button" data-org-del-row>삭제</button></div>';
    }).join('');
    openSheet('임원 · 부장 · 차장 수정',
      '<form id="org-officers-form">' +
      '<div id="org-officers-rows">' + rowsHtml + '</div>' +
      '<button type="button" class="btn btn-ghost btn-block" id="org-add-officer-row" style="margin-bottom:10px">+ 직책 추가</button>' +
      '<div class="sheet-actions"><button type="button" class="btn btn-ghost" data-close>취소</button>' +
      '<button type="submit" class="btn btn-primary">저장</button></div></form>');

    var rowsWrap = $('#org-officers-rows');
    rowsWrap.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-org-del-row]');
      if (b) b.closest('.org-edit-row').remove();
    });
    $('#org-add-officer-row').addEventListener('click', function () {
      var div = document.createElement('div');
      div.className = 'org-edit-row';
      div.innerHTML = '<input name="role" placeholder="직책" maxlength="30" required><input name="name" placeholder="이름·직분" maxlength="40"><button type="button" data-org-del-row>삭제</button>';
      rowsWrap.appendChild(div);
    });
    $('#org-officers-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var nextOfficers = [];
      Array.prototype.forEach.call(rowsWrap.querySelectorAll('.org-edit-row'), function (row) {
        var r = (row.querySelector('input[name=role]').value || '').trim();
        var n = (row.querySelector('input[name=name]').value || '').trim();
        if (r) nextOfficers.push({ role: r, name: n });
      });
      var nextOrg = getOrgData();
      nextOrg.officers = nextOfficers;
      closeSheet();
      saveOrgData(nextOrg, '임원 명단을 저장했습니다.');
    });
  }

  function openGroupLeaderForm(gid) {
    var org = getOrgData();
    var grp = (org.groups || []).filter(function (g) { return String(g.id) === String(gid); })[0];
    if (!grp) return;
    openSheet(grp.name + ' 반장 설정',
      '<form id="org-leader-form">' +
      '<div class="field"><label class="field-label">반장 성함·직분</label>' +
      '<input name="leader" value="' + esc(grp.leader || '') + '" placeholder="예: 홍길동 권사 (비우면 미정)" maxlength="40"></div>' +
      '<div class="sheet-actions"><button type="button" class="btn btn-ghost" data-close>취소</button>' +
      '<button type="submit" class="btn btn-primary">저장</button></div></form>');
    $('#org-leader-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var leader = (ev.target.leader.value || '').trim();
      var nextOrg = getOrgData();
      (nextOrg.groups || []).forEach(function (g) {
        if (String(g.id) === String(gid)) g.leader = leader;
      });
      closeSheet();
      saveOrgData(nextOrg, grp.name + ' 반장을 저장했습니다.');
    });
  }

  /* 기도 */
  function renderPrayers() {
    var list = (state.data && state.data.prayers) || [];
    if (!list.length) return emptyBox('아직 기도제목이 없습니다', '서로의 기도제목을 나누고 함께 기도해 주세요.');
    return list.map(function (p) {
      return '<article class="card" data-prayer="' + esc(p.id) + '">' +
        '<p class="prayer-body">' + esc(p.body) + '</p>' +
        '<div class="card-meta"><span>' + esc(p.author || '이름 없음') + '</span><span class="dot"></span><span>' + fmtDate(p.created_at) + '</span>' +
        (isAdmin() ? '<button class="link-btn" data-act="del-prayer" data-id="' + esc(p.id) + '">삭제</button>' : '') + '</div>' +
        '<div class="prayer-actions">' +
        '<button class="pill" data-act="amen" data-id="' + esc(p.id) + '">🙏 아멘 <b data-amen>' + (p.amen_count || 0) + '</b></button>' +
        '<button class="pill" data-act="praying" data-id="' + esc(p.id) + '">🤝 함께 기도 <b data-praying>' + (p.praying_count || 0) + '</b></button>' +
        '</div></article>';
    }).join('');
  }

  /* 일정 */
  function renderEvents() {
    var list = (state.data && state.data.events) || [];
    if (!list.length) return emptyBox('등록된 일정이 없습니다', '+ 버튼으로 모임·행사 일정을 등록해 보세요.');
    var start = new Date(); start.setHours(0, 0, 0, 0);
    var upcoming = [], past = [];
    list.forEach(function (e) {
      var d = new Date(e.event_at);
      if (isNaN(d.getTime())) return;
      (d >= start ? upcoming : past).push(e);
    });
    past = past.reverse();

    function card(e, isPast) {
      var d = new Date(e.event_at);
      return '<article class="card event' + (isPast ? ' past' : '') + '">' +
        '<div class="event-date"><span class="m">' + (d.getMonth() + 1) + '월</span><span class="d">' + d.getDate() + '</span><span class="m">' + WD[d.getDay()] + '</span></div>' +
        '<div class="event-main"><h2>' + esc(e.title) + '</h2>' +
        '<div class="event-line">🕘 ' + fmtTime(e.event_at) + '</div>' +
        (e.place ? '<div class="event-line">📍 ' + esc(e.place) + '</div>' : '') +
        (e.memo ? '<p class="event-memo">' + esc(e.memo) + '</p>' : '') +
        '<div class="card-meta"><span>' + esc(e.author || '이름 없음') + '</span>' +
        (isAdmin() ? '<button class="link-btn" data-act="del-event" data-id="' + esc(e.id) + '">삭제</button>' : '') + '</div>' +
        '</div></article>';
    }

    var out = '';
    if (upcoming.length) out += '<div class="group-label">다가오는 일정</div>' + upcoming.map(function (e) { return card(e, false); }).join('');
    if (past.length) out += '<div class="group-label">지난 일정</div>' + past.slice(0, 12).map(function (e) { return card(e, true); }).join('');
    return out;
  }

  /* 출석 */
  // QR로 등록된 회원 기록 — [CPC_MEMBERS_V1] 공지에 이름이 덧붙여진 것입니다.
  // 관리자 모드에서만 보이고, 이름 옆 「삭제」로 DB에서 지웁니다.
  // 원본 기록(공지에 담긴 이름 한 줄씩).
  function qrRegistrationRows() {
    var out = [];
    ((state.data && state.data.notices) || []).forEach(function (n) {
      if (!n || n.title !== MEMBER_NOTICE_TAG || !n.body) return;
      var o = parseNoticeBody(n);
      var names = (o && Array.isArray(o.add)) ? o.add : [];
      names.forEach(function (nm) {
        var v = normName(nm);
        if (!v) return;
        out.push({ noticeId: n.id, name: v, at: n.created_at || (o && o.at) || '' });
      });
    });
    return out;
  }

  // 화면 표시용 — 같은 이름(공백·영문 대소문자만 다른 경우 포함)은 가장 먼저 등록된 한 사람으로 묶습니다.
  // 그래서 「QR로 등록된 사람 (N명)」의 숫자도 실제 사람 수가 됩니다. 최근 등록한 사람이 위로 옵니다.
  function qrRegistrations() {
    var rows = qrRegistrationRows();
    rows.sort(function (a, b) { return new Date(a.at || 0).getTime() - new Date(b.at || 0).getTime(); });
    var seen = {}, out = [];
    rows.forEach(function (r) {
      var k = nameKey(r.name);
      if (!k || seen[k]) return;
      seen[k] = true;
      out.push(r);
    });
    out.sort(function (a, b) { return new Date(b.at || 0).getTime() - new Date(a.at || 0).getTime(); });
    return out;
  }

  // 이미 QR 등록 명부에 있는 이름인지 빠르게 확인하기 위한 표.
  function qrRegisteredKeys() {
    var map = {};
    qrRegistrationRows().forEach(function (r) { map[nameKey(r.name)] = true; });
    return map;
  }

  function attChipsHtml(sid, names) {
    if (!names || !names.length) return '<span class="muted" style="font-size:13.5px">아직 출석한 이름이 없습니다</span>';
    return names.map(function (n) {
      return isAdmin()
        ? '<button class="chip" data-act="rm-att" data-sid="' + esc(sid) + '" data-name="' + esc(n) + '" title="눌러서 출석 취소">' + esc(n) + ' ✕</button>'
        : '<span class="chip is-static">' + esc(n) + '</span>';
    }).join('');
  }

  function rosterCardHtml() {
    var roster = rosterFromData();
    var pmap = profileMap();
    var cmap = contactMap();
    var photoCount = roster.filter(function (n) { return !!pmap[nameKey(n)]; }).length;
    var contactCount = roster.filter(function (n) {
      var c = cmap[nameKey(n)];
      return !!(c && (c.phone || c.address));
    }).length;
    var regs = isAdmin() ? qrRegistrations() : [];
    var regBox = '';
    if (isAdmin()) {
      regBox = '<div class="qr-reg-box">' +
        '<p class="qr-reg-title">📷 QR로 등록된 사람 (' + regs.length + '명)</p>' +
        (regs.length
          ? '<div class="qr-reg-list">' + regs.map(function (r) {
            return '<div class="qr-reg-row">' +
              '<span class="qr-reg-name">' + esc(r.name) + '</span>' +
              (r.at ? '<span class="qr-reg-at">' + fmtFull(r.at) + '</span>' : '') +
              '<button type="button" class="qr-reg-del" data-act="del-qr-member" data-id="' + esc(r.noticeId) + '" data-name="' + esc(r.name) + '">삭제</button>' +
            '</div>';
          }).join('') + '</div>'
          : '<p class="qr-reg-empty">QR로 등록된 이름이 없습니다.</p>') +
        '</div>';
    }
    var rosterHtml = roster.length
      ? '<div class="member-grid">' + roster.map(function (n) {
        var k = nameKey(n);
        var has = !!pmap[k];
        var c = cmap[k] || {};
        var phoneHtml = c.phone
          ? '<a class="member-phone" href="tel:' + esc(String(c.phone).replace(/[^0-9+]/g, '')) + '">📞 ' + esc(c.phone) + '</a>'
          : '';
        var addrHtml = c.address
          ? '<span class="member-addr">🏠 ' + esc(c.address) + '</span>'
          : '';
        return '<div class="member-card' + (has ? ' has-photo' : '') + '">' +
          '<button type="button" class="member-avatar-btn" data-act="profile-photo" data-name="' + esc(n) + '" title="사진 올리기 · 보기">' +
            avatarHtml(n, 'avatar-md') +
          '</button>' +
          '<div class="member-info">' +
            '<div class="member-top">' +
              '<button type="button" class="member-name-btn" data-act="profile-photo" data-name="' + esc(n) + '">' + esc(n) + '</button>' +
              '<button type="button" class="member-contact-btn' + (isAdmin() ? ' is-admin-edit' : '') + '" data-act="member-contact" data-name="' + esc(n) + '" title="' + (isAdmin() ? '관리자: 회원 정보 수정·삭제' : '전화번호·주소 입력·수정') + '" aria-label="' + esc(n) + (isAdmin() ? ' 회원 정보 수정·삭제' : ' 전화번호·주소 입력·수정') + '">✏️</button>' +
            '</div>' +
            (phoneHtml || addrHtml
              ? '<div class="member-contacts">' + phoneHtml + addrHtml + '</div>'
              : '<button type="button" class="member-contact-empty" data-act="member-contact" data-name="' + esc(n) + '">+ 전화·주소 입력</button>') +
          '</div>' +
          '</div>';
      }).join('') + '</div>'
      : '<p class="muted" style="font-size:13.5px;margin:0">아직 등록된 이름이 없습니다. 아래 출석 올리기나 QR로 첫 이름이 등록됩니다.</p>';
    return '<section class="card roster-card">' +
      '<div class="roster-head"><h2>👥 회원 명부 <b>' + roster.length + '명</b></h2>' +
      '<button type="button" class="link-btn" data-act="roster-reload">새로고침</button></div>' +
      '<p class="hint">QR·출석 올리기로 등록된 분과 연락처가 모입니다. 사진 <b>' + photoCount + '명</b> · 연락처 <b>' + contactCount + '명</b></p>' +
      '<div class="roster-tools">' +
      '<button type="button" class="roster-photo-btn is-admin-add" data-act="admin-add-members">➕ 회원 추가</button>' +
      '<button type="button" class="roster-photo-btn is-contact" data-act="my-contact">✏️ 내 연락처 입력</button>' +
      '<button type="button" class="roster-photo-btn" data-act="my-photo">📷 내 사진 올리기</button>' +
      '</div>' +
      regBox + rosterHtml +
      '</section>';
  }

  function renderAttendance() {
    var list = (state.data && state.data.sessions) || [];
    var head = rosterCardHtml();

    if (!list.length) {
      return head + emptyBox('월례회 출석 명단이 없습니다', isAdmin()
        ? '+ 버튼으로 「' + (new Date().getMonth() + 1) + '월 전도회 월례회」 명단을 만들고 📷 QR코드를 띄워 보세요.'
        : '관리자가 월례회 출석 명단을 만들면 여기에 나타납니다.');
    }

    return head +
      '<p class="hint qr-hint">📷 카드의 QR코드를 현장에 띄우면, 성도들이 폰 카메라로 찍어 이름만 적으면 출석됩니다.</p>' +
      list.map(function (s) {
        var names = s.names || [];
        return '<article class="card session" data-session="' + esc(s.id) + '">' +
          '<div class="session-head"><div><strong>' + esc(s.meeting_name) + '</strong><div class="date">' + fmtDateOnly(s.meeting_date) + '</div></div>' +
          '<span class="count" data-count>' + names.length + '명</span>' +
          '<button type="button" class="qr-btn" data-act="qr" data-id="' + esc(s.id) + '" title="현장 QR코드 보기">📷 QR코드</button></div>' +
          '<div class="chips" data-chips>' + attChipsHtml(s.id, names) + '</div>' +
          '<div class="att-self-wrap">' +
          '<p class="att-self-guide">✋ QR이 어려우시면 아래에 입력하고 <b>출석 올리기</b>를 눌러 주세요<br><span class="att-self-sub">전화번호·주소는 선택입니다 (적으시면 회원 명부에도 함께 저장됩니다)</span></p>' +
          '<form class="att-form att-self att-self-stack" data-att="' + esc(s.id) + '">' +
          '<input name="name" type="text" inputmode="text" placeholder="내 이름 입력 (필수, 예: 홍길동)" maxlength="20" autocomplete="off" enterkeyhint="next">' +
          '<input name="phone" type="tel" inputmode="tel" placeholder="전화번호 (선택, 예: 714-123-4567)" maxlength="30" autocomplete="tel" enterkeyhint="next">' +
          '<input name="address" type="text" inputmode="text" placeholder="주소 (선택, 예: 12345 Main St, Cerritos)" maxlength="120" autocomplete="street-address" enterkeyhint="done">' +
          '<button type="submit">출석 올리기</button></form>' +
          '</div>' +
          (isAdmin() ? '<div class="card-meta" style="margin-top:10px"><span></span><button class="link-btn" data-act="del-session" data-id="' + esc(s.id) + '">삭제</button></div>' : '') +
          '</article>';
      }).join('');
  }

  /* ---------- 📷 월례회 QR 출석 ---------- */
  function isSystemNotice(n) {
    return !!n && (n.title === ORG_NOTICE_TAG || n.title === MEMBER_NOTICE_TAG || n.title === PROFILE_NOTICE_TAG || n.title === CONTACT_NOTICE_TAG);
  }

  function contactMap() {
    var map = {};
    var notices = ((state.data && state.data.notices) || []).filter(function (n) {
      return n.title === CONTACT_NOTICE_TAG && n.body;
    });
    notices.sort(function (a, b) {
      return new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime();
    });
    notices.forEach(function (n) {
      var o = null;
      try { o = JSON.parse(n.body); } catch (e) { o = null; }
      if (!o || !o.name) return;
      var k = nameKey(o.name);
      if (!k) return;
      map[k] = {
        name: normName(o.name),
        phone: String(o.phone || '').trim(),
        address: String(o.address || '').trim(),
        at: o.at || n.created_at || ''
      };
    });
    return map;
  }

  function saveMemberContact(name, phone, address, code) {
    var nm = normName(name);
    var rec = {
      name: nm,
      phone: String(phone || '').trim(),
      address: String(address || '').trim(),
      at: new Date().toISOString()
    };
    return rpc('add_notice', {
      p_room: ROOM,
      p_code: code || state.code,
      p_title: CONTACT_NOTICE_TAG,
      p_body: JSON.stringify(rec),
      p_author: nm || ROOM_NAME,
      p_pinned: false
    }).then(function () {
      if (!state.data) state.data = {};
      if (!Array.isArray(state.data.notices)) state.data.notices = [];
      state.data.notices.unshift({
        id: 'local-c-' + Date.now(),
        title: CONTACT_NOTICE_TAG,
        body: JSON.stringify(rec),
        author: nm || ROOM_NAME,
        created_at: rec.at,
        pinned: false
      });
      return rec;
    });
  }

  function openContactForm(name) {
    var roster = rosterFromData();
    var cmap = contactMap();
    var fixed = !!normName(name);
    // 관리자 모드에서 회원 카드의 ✏️를 누르면 이름·전화·주소 수정과 삭제가 열립니다. (일반 회원은 이름을 바꿀 수 없음)
    var adminEdit = fixed && isAdmin();
    var saved = storeGet(PROFILE_NAME_KEY) || state.author || '';
    var curName = fixed ? normName(name) : normName(saved);
    var cur = curName ? (cmap[nameKey(curName)] || {}) : {};
    var namesList = roster.map(function (n) { return '<option value="' + esc(n) + '"></option>'; }).join('');

    openSheet(fixed ? (curName + (adminEdit ? ' 회원 수정 (관리자)' : ' 연락처')) : '내 연락처 입력',
      '<form id="member-contact-form" autocomplete="off">' +
      '<label class="field-label" for="mc-name">이름 (필수)</label>' +
      '<input id="mc-name" name="name" type="text" list="mc-roster-list" value="' + esc(curName) + '" placeholder="예: 홍길동 집사" maxlength="30" required' + (fixed && !adminEdit ? ' readonly' : '') + '>' +
      '<datalist id="mc-roster-list">' + namesList + '</datalist>' +
      (adminEdit
        ? '<p class="hint" style="margin:6px 0 0">✏️ 관리자 모드 — 이름을 바꾸면 출석 기록·연락처·프로필 사진도 새 이름으로 함께 옮겨집니다.</p>'
        : '') +
      '<label class="field-label" for="mc-phone" style="margin-top:12px">전화번호</label>' +
      '<input id="mc-phone" name="phone" type="tel" inputmode="tel" value="' + esc(cur.phone || '') + '" placeholder="예: 714-123-4567" maxlength="30">' +
      '<label class="field-label" for="mc-addr" style="margin-top:12px">주소</label>' +
      '<input id="mc-addr" name="address" type="text" inputmode="text" value="' + esc(cur.address || '') + '" placeholder="예: 12345 Main St, Cerritos" maxlength="120">' +
      '<p class="hint" style="margin:10px 0 0">' + (adminEdit ? '이름을 그대로 두고 저장하면 전화번호·주소만 바뀝니다.' : '같은 이름으로 다시 저장하시면 최신 정보로 업데이트됩니다.') + '</p>' +
      '<div class="sheet-actions" style="margin-top:16px">' +
      '<button type="button" class="btn btn-ghost" data-close>취소</button>' +
      '<button type="submit" class="btn btn-primary" id="mc-save-btn">저장</button>' +
      '</div></form>' +
      (adminEdit
        ? '<button type="button" class="member-del-btn" id="mc-delete-btn">🗑️ 이 회원 삭제</button>' +
          '<p class="member-del-hint">명부·연락처·프로필 사진·출석 기록에서 모두 삭제합니다. 되돌릴 수 없습니다.</p>'
        : ''));

    var form = document.getElementById('member-contact-form');
    if (!form) return;
    if (adminEdit) {
      var delBtn = document.getElementById('mc-delete-btn');
      if (delBtn) delBtn.addEventListener('click', function () {
        closeSheet();
        askDeleteMember(curName);
      });
    }
    if (!fixed) {
      var nmInp = document.getElementById('mc-name');
      if (nmInp) {
        nmInp.addEventListener('change', function () {
          var hit = cmap[nameKey(nmInp.value)];
          if (hit) {
            var ph = document.getElementById('mc-phone');
            var ad = document.getElementById('mc-addr');
            if (ph && !ph.value) ph.value = hit.phone || '';
            if (ad && !ad.value) ad.value = hit.address || '';
          }
        });
      }
    }
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var nm = normName((form.name.value || '').trim());
      var ph = String(form.phone.value || '').trim();
      var ad = String(form.address.value || '').trim();
      if (!nm) { form.name.focus(); return; }
      if (adminEdit && nameKey(nm) !== nameKey(curName)) {
        renameOrUpdateMember(curName, nm, ph, ad);
        return;
      }
      var dupName = findPhoneDuplicate(ph, nm);
      if (dupName && !confirm(phoneDupMessage(nm, dupName))) return;
      var btn = document.getElementById('mc-save-btn');
      if (btn) { btn.disabled = true; btn.textContent = '저장 중…'; }
      var already = rosterFromData().some(function (n) { return nameKey(n) === nameKey(nm); });
      var regP = already ? Promise.resolve() : registerMember(nm, state.code).then(function () {}, function () {});
      regP.then(function () {
        return saveMemberContact(nm, ph, ad, state.code);
      }).then(function () {
        try { storeSet(PROFILE_NAME_KEY, nm); } catch (e) {}
        closeSheet();
        render();
        toast(nm + '님 연락처를 저장했습니다.');
      }, function (e) {
        if (btn) { btn.disabled = false; btn.textContent = '저장'; }
        handleError(e, '연락처를 저장하지 못했습니다.');
      });
    });
  }

  function nameKey(v) { return normName(v).replace(/\s+/g, ''); }

  // 전화번호 비교용 — 숫자만 남기고, 미국 국가번호(1)로 시작하는 11자리는 1을 떼고, 7자리 미만은 빈 값(비교 안 함).
  function phoneKey(p) {
    var d = String(p == null ? '' : p).replace(/\D+/g, '');
    if (d.length === 11 && d.charAt(0) === '1') d = d.slice(1);
    return d.length >= 7 ? d : '';
  }

  // 같은 전화번호로 다른 이름이 이미 등록되어 있으면 그 이름을 돌려줍니다(같은 이름·빈 번호는 제외).
  function findPhoneDuplicate(phone, currentName) {
    var key = phoneKey(phone);
    if (!key) return '';
    var cmap = contactMap();
    var curKey = nameKey(currentName);
    var dup = '';
    Object.keys(cmap).forEach(function (k) {
      if (dup) return;
      var c = cmap[k];
      if (!c || !c.phone) return;
      if (phoneKey(c.phone) !== key) return;
      var existingName = normName(c.name || k);
      if (!existingName || nameKey(existingName) === curKey) return;
      dup = existingName;
    });
    return dup;
  }

  function phoneDupMessage(name, dupName) {
    return '입력하신 전화번호는 이미 \'' + dupName + '\'님으로 등록되어 있습니다.\n\n오타나 영문/한글 이름 차이로 두 번 등록되지 않도록 확인해 주세요.\n\n그래도 \'' + name + '\'님으로 따로 등록하시겠습니까?';
  }

  /* ---------- 👤 관리자: 회원 이름 수정 · 완전 삭제 ---------- */
  // 새 테이블·RPC 없이 기존 공지 방식 명부([CPC_MEMBERS_V1]·연락처·프로필 사진)와
  // 월례회 출석(sessions[].names)을 같은 RPC(delete_notice·add_notice·remove_attendance·add_attendance)로 정리합니다.
  function parseNoticeBody(n) {
    if (!n || !n.body) return null;
    try { return JSON.parse(n.body); } catch (e) { return null; }
  }
  function memberNoticesWithName(key) {
    return ((state.data && state.data.notices) || []).filter(function (n) {
      if (!n || n.title !== MEMBER_NOTICE_TAG || !n.body) return false;
      if (String(n.id || '').indexOf('local-') === 0) return false;
      var o = parseNoticeBody(n);
      return !!(o && Array.isArray(o.add) && o.add.some(function (x) { return nameKey(x) === key; }));
    });
  }
  function taggedNameNotices(tag, key) {
    return ((state.data && state.data.notices) || []).filter(function (n) {
      if (!n || n.title !== tag || !n.body) return false;
      var o = parseNoticeBody(n);
      return !!(o && o.name && nameKey(o.name) === key);
    });
  }
  function sessionsWithName(key) {
    return ((state.data && state.data.sessions) || []).filter(function (s) {
      return (s.names || []).some(function (n) { return nameKey(n) === key; });
    });
  }

  function askDeleteMember(name) {
    if (!isAdmin()) return;
    var target = normName(name);
    if (!target) return;
    uiConfirm({
      icon: '🗑️', title: '회원 삭제',
      desc: "'" + target + "'님을 명부·연락처·프로필 사진·출석 기록에서 모두 삭제할까요?\n(삭제 후 되돌릴 수 없습니다)",
      okText: '삭제', cancelText: '취소', danger: true
    }).then(function (ok) { if (ok) deleteMemberCompletely(target); });
  }

  function deleteMemberCompletely(name) {
    if (!isAdmin()) return;
    var pass = state.secretPass;
    if (!pass) { toast('관리자 PIN을 다시 확인해 주세요.', true); return; }
    var target = normName(name);
    var key = nameKey(target);
    if (!key) return;

    var memberNotices = memberNoticesWithName(key);
    var contactNotices = taggedNameNotices(CONTACT_NOTICE_TAG, key);
    var photoNotices = taggedNameNotices(PROFILE_NOTICE_TAG, key);
    var sessions = sessionsWithName(key);
    var orgChanged = null;
    if (ROOM === 'cpc9') {
      var org = getOrgData();
      var changed = false;
      (org.groups || []).forEach(function (g) {
        if (!Array.isArray(g.members)) return;
        var rest = g.members.filter(function (m) { return nameKey(m) !== key; });
        if (rest.length !== g.members.length) { g.members = rest; changed = true; }
      });
      if (changed) orgChanged = org;
    }

    toast(target + ' 님을 삭제하는 중…');
    var fails = 0;
    var chain = Promise.resolve();

    // ① 명부([CPC_MEMBERS_V1]) 공지 — 다른 이름이 남아 있으면 남은 이름으로 다시 기록
    memberNotices.forEach(function (n) {
      chain = chain.then(function () {
        var o = parseNoticeBody(n) || {};
        var all = Array.isArray(o.add) ? o.add : [target];
        var rest = all.filter(function (x) { return nameKey(x) !== key; });
        return rpc('delete_notice', { p_room: ROOM, p_code: state.code, p_id: n.id, p_pass: pass }).then(function () {
          if (!rest.length) return null;
          return rpc('add_notice', {
            p_room: ROOM, p_code: state.code, p_title: MEMBER_NOTICE_TAG,
            p_body: JSON.stringify({ add: rest, src: o.src || 'qr', at: new Date().toISOString() }),
            p_author: ROOM_NAME, p_pinned: false
          });
        });
      });
    });
    // ② 연락처 \n ③ 프로필 사진 공지
    contactNotices.concat(photoNotices).forEach(function (n) {
      chain = chain.then(function () {
        return rpc('delete_notice', { p_room: ROOM, p_code: state.code, p_id: n.id, p_pass: pass });
      });
    });
    // ④ 월례회 출석 명단
    sessions.forEach(function (s) {
      var stored = (s.names || []).filter(function (n) { return nameKey(n) === key; })[0] || target;
      chain = chain.then(function () {
        return rpc('remove_attendance', { p_room: ROOM, p_code: state.code, p_session_id: s.id, p_name: stored })
          .catch(function () { fails++; });
      });
    });
    // ⑤ 매일성경 청취 명단 (같은 이름이 있으면 그 기록도 삭제)
    var bibleList = state.rosterBible;
    if (bibleList === null) {
      chain = chain.then(function () {
        return rpc('get_fellowship_bible_board', { p_room: BIBLE_ROOM, p_since_date: null }).then(function (rows) {
          var hit = (rows || []).filter(function (r) { return nameKey(r.member_name) === key; })[0];
          if (!hit) return null;
          return rpc('delete_fellowship_bible_member_admin', {
            p_room: BIBLE_ROOM, p_member_name: hit.member_name, p_listen_date: null, p_admin_pin: pass
          }).catch(function () { fails++; });
        }, function () {});
      });
    } else {
      var bibleName = (bibleList || []).filter(function (n) { return nameKey(n) === key; })[0];
      if (bibleName) {
        chain = chain.then(function () {
          return rpc('delete_fellowship_bible_member_admin', {
            p_room: BIBLE_ROOM, p_member_name: bibleName, p_listen_date: null, p_admin_pin: pass
          }).catch(function () { fails++; });
        });
      }
    }
    // ⑥ 9전도회 반별 명단에 있으면 함께 뺍니다.
    if (orgChanged) {
      chain = chain.then(function () {
        return rpc('add_notice', {
          p_room: ROOM, p_code: state.code, p_title: ORG_NOTICE_TAG,
          p_body: JSON.stringify(orgChanged), p_author: '관리자', p_pinned: false
        });
      });
    }

    chain.then(function () {
      state.rosterBible = null;
      closeSheet();
      loadData(false).then(function () {
        if (state.tab === 'attend') loadRosterBible();
      });
      if (fails) toast("'" + target + "'님을 삭제했습니다. (일부 기록 " + fails + "건은 지우지 못했습니다)", true);
      else toast("'" + target + "'님을 삭제했습니다.");
    }, function (e) {
      if (isBadPassword(e)) toast('관리자 PIN이 맞지 않습니다.', true);
      else handleError(e, '회원을 삭제하지 못했습니다.');
    });
  }

  function renameOrUpdateMember(oldName, newName, phone, address) {
    if (!isAdmin()) return;
    var oldN = normName(oldName);
    var newN = normName(newName);
    if (!oldN || !newN) return;
    var oldKey = nameKey(oldN);
    var newKey = nameKey(newN);
    var ph = String(phone || '').trim();
    var ad = String(address || '').trim();

    // 이름이 그대로면 전화번호·주소만 저장합니다.
    if (oldKey === newKey) {
      var dupSame = findPhoneDuplicate(ph, newN);
      if (dupSame && !confirm(phoneDupMessage(newN, dupSame))) return;
      saveMemberContact(oldN, ph, ad, state.code).then(function () {
        closeSheet();
        render();
        toast(newN + '님 연락처를 저장했습니다.');
      }, function (e) { handleError(e, '연락처를 저장하지 못했습니다.'); });
      return;
    }

    var pass = state.secretPass;
    if (!pass) { toast('관리자 PIN을 다시 확인해 주세요.', true); return; }

    uiConfirm({
      icon: '✏️', title: '회원 이름 수정',
      desc: "'" + oldN + "'님을 '" + newN + "'님으로 변경할까요?\n(출석 기록·연락처·프로필 사진도 함께 옮겨집니다)",
      okText: '변경', cancelText: '취소'
    }).then(function (ok) {
      if (!ok) return;
      var exists = rosterFromData().some(function (n) { return nameKey(n) === newKey; });
      if (!exists) { runRename(); return; }
      uiConfirm({
        icon: '🔀', title: '이미 명부에 있는 이름',
        desc: "'" + newN + "'님이 이미 명부에 있습니다. 기록을 하나로 합칠까요?",
        okText: '합치기', cancelText: '취소', danger: true
      }).then(function (okMerge) { if (okMerge) runRename(); });
    });

    function runRename() {
      var btn = document.getElementById('mc-save-btn');
      if (btn) { btn.disabled = true; btn.textContent = '수정 중…'; }
      var memberNotices = memberNoticesWithName(oldKey);
      var contactNotices = taggedNameNotices(CONTACT_NOTICE_TAG, oldKey);
      var photoNotices = taggedNameNotices(PROFILE_NOTICE_TAG, oldKey);
      var sessions = sessionsWithName(oldKey);
      var wasQrMember = memberNotices.length > 0;
      var newInMembers = memberNoticesWithName(newKey).length > 0;
      var oldContact = contactMap()[oldKey] || null;
      var oldPhoto = profileOf(oldN);
      var newPhoto = profileOf(newN);
      var shouldSaveContact = !!(ph || ad || (oldContact && (oldContact.phone || oldContact.address)));
      var orgChanged = null;
      if (ROOM === 'cpc9') {
        var org = getOrgData();
        var changed = false;
        (org.groups || []).forEach(function (g) {
          if (!Array.isArray(g.members)) return;
          var hasOld = g.members.some(function (m) { return nameKey(m) === oldKey; });
          if (!hasOld) return;
          var alreadyNew = g.members.some(function (m) { return nameKey(m) === newKey; });
          var next = [];
          g.members.forEach(function (m) {
            if (nameKey(m) !== oldKey) { next.push(m); return; }
            if (!alreadyNew) { next.push(newN); alreadyNew = true; }
          });
          g.members = next;
          changed = true;
        });
        if (changed) orgChanged = org;
      }

      toast(newN + '님으로 수정하는 중…');
      var fails = 0;
      var chain = Promise.resolve();

      // ① 새 이름을 회원 명부([CPC_MEMBERS_V1])에 추가 (원래 QR·관리자 등록 회원이었고 새 이름이 아직 없을 때)
      if (wasQrMember && !newInMembers) {
        chain = chain.then(function () {
          return rpc('add_notice', {
            p_room: ROOM, p_code: state.code, p_title: MEMBER_NOTICE_TAG,
            p_body: JSON.stringify({ add: [newN], src: 'admin', at: new Date().toISOString() }),
            p_author: '관리자', p_pinned: false
          });
        });
      }
      // ② 새 이름으로 연락처 저장
      if (shouldSaveContact) {
        chain = chain.then(function () { return saveMemberContact(newN, ph, ad, state.code); });
      }
      // ③ 프로필 사진 — 옮길 사람에게 사진이 있고 새 이름에는 아직 사진이 없을 때만 복사
      if (oldPhoto && !newPhoto) {
        chain = chain.then(function () {
          return rpc('add_notice', {
            p_room: ROOM, p_code: state.code, p_title: PROFILE_NOTICE_TAG,
            p_body: JSON.stringify({ name: newN, path: oldPhoto.path, by: '관리자', at: new Date().toISOString() }),
            p_author: '관리자', p_pinned: false
          });
        });
      }
      // ④ 월례회 출석 명단 — 옛 이름을 빼고 새 이름을 넣습니다(이미 새 이름이 있으면 빼기만)
      sessions.forEach(function (s) {
        var storedOld = (s.names || []).filter(function (n) { return nameKey(n) === oldKey; })[0] || oldN;
        var hasNew = (s.names || []).some(function (n) { return nameKey(n) === newKey; });
        chain = chain.then(function () {
          return rpc('remove_attendance', { p_room: ROOM, p_code: state.code, p_session_id: s.id, p_name: storedOld })
            .catch(function () { fails++; });
        });
        if (!hasNew) {
          chain = chain.then(function () {
            return rpc('add_attendance', { p_room: ROOM, p_code: state.code, p_session_id: s.id, p_name: newN })
              .catch(function () { fails++; });
          });
        }
      });
      // ⑤ 옛 이름의 공지(명부·연락처·프로필 사진) 삭제 — 명부 공지에 다른 이름이 남으면 남은 이름으로 다시 기록
      memberNotices.forEach(function (n) {
        chain = chain.then(function () {
          var o = parseNoticeBody(n) || {};
          var all = Array.isArray(o.add) ? o.add : [oldN];
          var rest = all.filter(function (x) { return nameKey(x) !== oldKey; });
          return rpc('delete_notice', { p_room: ROOM, p_code: state.code, p_id: n.id, p_pass: pass }).then(function () {
            if (!rest.length) return null;
            return rpc('add_notice', {
              p_room: ROOM, p_code: state.code, p_title: MEMBER_NOTICE_TAG,
              p_body: JSON.stringify({ add: rest, src: o.src || 'qr', at: new Date().toISOString() }),
              p_author: ROOM_NAME, p_pinned: false
            });
          });
        });
      });
      contactNotices.concat(photoNotices).forEach(function (n) {
        chain = chain.then(function () {
          return rpc('delete_notice', { p_room: ROOM, p_code: state.code, p_id: n.id, p_pass: pass });
        });
      });
      // ⑥ 매일성경 청취 명단에 옛 이름이 있으면 그 기록 삭제 (이름 변경 RPC가 없어 새 이름으로 옮기지 못합니다)
      var bibleName = (state.rosterBible || []).filter(function (n) { return nameKey(n) === oldKey; })[0];
      if (bibleName) {
        chain = chain.then(function () {
          return rpc('delete_fellowship_bible_member_admin', {
            p_room: BIBLE_ROOM, p_member_name: bibleName, p_listen_date: null, p_admin_pin: pass
          }).catch(function () { fails++; });
        });
      }
      // ⑦ 9전도회 반별 명단
      if (orgChanged) {
        chain = chain.then(function () {
          return rpc('add_notice', {
            p_room: ROOM, p_code: state.code, p_title: ORG_NOTICE_TAG,
            p_body: JSON.stringify(orgChanged), p_author: '관리자', p_pinned: false
          });
        });
      }

      chain.then(function () {
        state.rosterBible = null;
        closeSheet();
        loadData(false).then(function () {
          if (state.tab === 'attend') loadRosterBible();
        });
        if (fails) toast("'" + oldN + "'님을 '" + newN + "'님으로 수정했습니다. (일부 기록 " + fails + "건은 옮기지 못했습니다)", true);
        else toast("'" + oldN + "'님을 '" + newN + "'님으로 수정했습니다.");
      }, function (e) {
        if (btn) { btn.disabled = false; btn.textContent = '저장'; }
        if (isBadPassword(e)) toast('관리자 PIN이 맞지 않습니다.', true);
        else handleError(e, '회원 정보를 수정하지 못했습니다.');
      });
    }
  }

  function attendSession(sid) {
    return ((state.data && state.data.sessions) || []).filter(function (s) {
      return String(s.id) === String(sid);
    })[0] || null;
  }

  // 회원 명부 = QR로 등록된 이름 + (9전도회) 반별 명단 + 매일성경에 이름을 올린 분
  function rosterFromData() {
    var out = [], seen = {};
    function add(n) {
      var v = normName(n);
      if (!v) return;
      var k = nameKey(v);
      if (seen[k]) return;
      seen[k] = 1; out.push(v);
    }
    ((state.data && state.data.notices) || []).forEach(function (n) {
      if (n.title !== MEMBER_NOTICE_TAG || !n.body) return;
      try {
        var o = JSON.parse(n.body);
        (o && o.add ? o.add : []).forEach(add);
      } catch (e) {}
    });
    if (ROOM === 'cpc9') {
      var org = getOrgData();
      (org.groups || []).forEach(function (g) { (g.members || []).forEach(add); });
    }
    ((state.data && state.data.sessions) || []).forEach(function (s) { (s.names || []).forEach(add); });
    (state.rosterBible || []).forEach(add);
    return out.sort(function (a, b) { return a.localeCompare(b, 'ko'); });
  }

  function loadRosterBible() {
    if (state.rosterBible !== null) return;
    state.rosterBible = [];
    rpc('get_fellowship_bible_board', { p_room: BIBLE_ROOM, p_since_date: null }).then(function (rows) {
      state.rosterBible = (rows || []).map(function (r) { return r.member_name; });
      if (state.tab !== 'attend' || !state.data) return;
      // 이름을 적던 중일 수 있으니 명부 카드만 다시 그립니다.
      var card = el.view.querySelector('.roster-card');
      if (card) card.outerHTML = rosterCardHtml();
    }, function () {});
  }

  // 새 이름을 이 방의 회원 명부에 한 줄 덧붙입니다(이미 있는 이름은 부르는 쪽에서 걸러 냅니다).
  function openAdminAddMembersForm() {
    if (!isAdmin()) {
      openAdminLogin('회원을 직접 추가·업로드하려면 관리자 PIN을 입력해 주세요.');
      return;
    }
    openSheet('➕ 회원 추가 · 일괄 업로드',
      '<form id="admin-members-form">' +
      '<p class="hint" style="margin:0 0 10px">한 명씩 입력하거나, 여러 명을 한 줄에 한 분씩 붙여 넣어 한꺼번에 등록할 수 있습니다.<br>전화번호·주소는 쉼표(<code>,</code>)로 구분해 선택 입력할 수 있어요.</p>' +
      '<div class="field"><label class="field-label" for="admin-members-text">회원 명단 입력</label>' +
      '<textarea id="admin-members-text" name="bulk" rows="6" placeholder="예시)&#10;홍길동 집사&#10;김영희 권사, 714-123-4567&#10;이철수 장로, 714-987-6543, 12345 Main St, Cerritos" style="width:100%;box-sizing:border-box;border:1px solid #d5dbe7;border-radius:12px;padding:12px;font-size:15px;line-height:1.5;font-family:inherit;resize:vertical"></textarea></div>' +
      '<div class="sheet-actions"><button type="button" class="btn btn-ghost" data-close>취소</button>' +
      '<button type="submit" class="btn btn-primary">명부에 추가</button></div>' +
      '</form>', true);

    var form = $('#admin-members-form');
    if (!form) return;
    setTimeout(function () { var ta = $('#admin-members-text'); if (ta) ta.focus(); }, 60);
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var raw = String((form.bulk && form.bulk.value) || '');
      var lines = raw.split(/\r?\n/);
      var existing = {};
      rosterFromData().forEach(function (n) { existing[nameKey(n)] = true; });
      var newNames = [];
      var seenInBatch = {};
      var contacts = [];

      lines.forEach(function (line) {
        var trimmed = line.trim();
        if (!trimmed) return;
        var parts = trimmed.split(/[\t,]+/).map(function (s) { return s.trim(); });
        var nm = normName(parts[0] || '');
        if (!nm) return;
        var k = nameKey(nm);
        if (!existing[k] && !seenInBatch[k]) {
          seenInBatch[k] = true;
          newNames.push(nm);
        }
        var ph = normName(parts[1] || '');
        var addr = normName(parts.slice(2).join(', ') || '');
        if (ph || addr) {
          contacts.push({ name: nm, phone: ph, address: addr });
        }
      });

      if (!newNames.length && !contacts.length) {
        toast('추가할 새 이름을 입력해 주세요. (이미 등록된 이름은 자동 제외됩니다)', true);
        return;
      }

      for (var ci = 0; ci < contacts.length; ci++) {
        var dupName = findPhoneDuplicate(contacts[ci].phone, contacts[ci].name);
        if (dupName && !confirm(phoneDupMessage(contacts[ci].name, dupName))) return;
      }

      var btn = form.querySelector('button[type=submit]');
      if (btn) { btn.disabled = true; btn.textContent = '저장 중…'; }

      var chain = Promise.resolve();
      if (newNames.length) {
        chain = chain.then(function () {
          var payload = { add: newNames, src: 'admin', at: new Date().toISOString() };
          return rpc('add_notice', {
            p_room: ROOM, p_code: state.code, p_title: MEMBER_NOTICE_TAG,
            p_body: JSON.stringify(payload), p_author: '관리자', p_pinned: false
          }).then(function () {
            if (!state.data) state.data = {};
            if (!Array.isArray(state.data.notices)) state.data.notices = [];
            state.data.notices.unshift({
              id: 'local-' + Date.now(), title: MEMBER_NOTICE_TAG,
              body: JSON.stringify(payload), author: '관리자',
              created_at: payload.at, pinned: false
            });
          });
        });
      }
      contacts.forEach(function (c) {
        chain = chain.then(function () {
          return saveMemberContact(c.name, c.phone, c.address, '관리자');
        });
      });

      chain.then(function () {
        closeSheet();
        var msg = [];
        if (newNames.length) msg.push('회원 ' + newNames.length + '명 추가');
        if (contacts.length) msg.push('연락처 ' + contacts.length + '건 저장');
        toast(msg.join(' · ') + '했습니다.');
        render();
        loadData(false);
      }, function (e) {
        if (btn) { btn.disabled = false; btn.textContent = '명부에 추가'; }
        handleError(e, '회원을 추가하지 못했습니다.');
      });
    });
  }

  // 새 이름을 이 방의 회원 명부에 한 번만 덧붙입니다.
  // ① 이미 등록된 이름(공백·영문 대소문자 차이 포함)이면 다시 넣지 않고 false를 돌려줍니다.
  // ② 같은 이름으로 요청이 겹쳐도(두 번 누르기·연달아 저장) 한 번만 보냅니다.
  // ③ 성공하면 이 화면의 자료(state.data.notices)에도 바로 넣어, 이어서 연락처를 다시 저장하거나
  //    출석을 또 올려도 같은 이름이 중복 등록되지 않게 합니다.
  var regPending = {};
  function registerMember(name, code) {
    var nm = normName(name);
    var key = nameKey(nm);
    if (!key) return Promise.resolve(false);
    if (regPending[key]) return regPending[key];
    if (qrRegisteredKeys()[key]) return Promise.resolve(false);
    var rec = { add: [nm], src: 'qr', at: new Date().toISOString() };
    var body = JSON.stringify(rec);
    var p = rpc('add_notice', {
      p_room: ROOM,
      p_code: code || state.code,
      p_title: MEMBER_NOTICE_TAG,
      p_body: body,
      p_author: ROOM_NAME,
      p_pinned: false
    }).then(function (res) {
      delete regPending[key];
      if (!state.data) state.data = {};
      if (!Array.isArray(state.data.notices)) state.data.notices = [];
      var rid = '';
      if (res && typeof res === 'object') {
        if (res.id) rid = String(res.id);
        else if (Array.isArray(res) && res[0] && res[0].id) rid = String(res[0].id);
      }
      state.data.notices.unshift({
        id: rid || ('local-' + Date.now()),
        title: MEMBER_NOTICE_TAG, body: body, author: ROOM_NAME,
        created_at: rec.at, pinned: false
      });
      return true;
    }, function (e) {
      delete regPending[key];
      throw e;
    });
    regPending[key] = p;
    return p;
  }

  /* ---------- 🗑 QR로 등록된 회원 삭제 (관리자 모드) ---------- */
  // ① QR 등록 기록([CPC_MEMBERS_V1] 공지)을 DB에서 지우고 ② 월례회 출석 명단에 남은 같은 이름을 빼고
  // ③ 매일성경 명단에 같은 이름이 있으면 그 기록도 지웁니다. (모두 서버에 바로 반영)
  function askDeleteQrMember(noticeId, name) {
    if (!isAdmin()) return;
    uiConfirm({
      icon: '🗑️', title: 'QR 등록 회원 삭제',
      desc: '「' + name + '」 님을 QR 등록 명단과 출석 기록에서 삭제할까요?\n되돌릴 수 없습니다.',
      okText: '삭제', cancelText: '취소', danger: true
    }).then(function (ok) { if (ok) deleteQrMember(noticeId, name); });
  }

  function deleteQrMember(noticeId, name) {
    if (!isAdmin()) return;
    var pass = state.secretPass;
    if (!pass) { toast('관리자 PIN을 다시 확인해 주세요.', true); return; }
    var target = normName(name);
    var key = nameKey(target);
    var notices = ((state.data && state.data.notices) || []).filter(function (n) {
      return n.title === MEMBER_NOTICE_TAG && n.body;
    });
    var targets = notices.filter(function (n) {
      if (String(n.id || '').indexOf('local-') === 0) return false;
      if (String(n.id) === String(noticeId)) return true;
      try { return (JSON.parse(n.body).add || []).some(function (x) { return nameKey(x) === key; }); } catch (e) { return false; }
    });
    if (!targets.length) { toast('QR 등록 기록을 찾지 못했습니다. 새로고침 후 다시 시도해 주세요.', true); return; }

    toast(target + ' 님을 삭제하는 중…');

    // ① QR 등록 공지 삭제 — 같은 이름이 담긴 공지가 여러 건이면 함께 정리하고,
    //    한 공지에 다른 이름이 남아 있으면 남은 이름으로 다시 기록합니다.
    var step = Promise.resolve();
    targets.forEach(function (n) {
      step = step.then(function () {
        var parsed = null;
        try { parsed = JSON.parse(n.body); } catch (e) { parsed = null; }
        var all = (parsed && Array.isArray(parsed.add)) ? parsed.add : [target];
        var rest = all.filter(function (x) { return nameKey(x) !== key; });
        return rpc('delete_notice', { p_room: ROOM, p_code: state.code, p_id: n.id, p_pass: pass }).then(function () {
          if (!rest.length) return null;
          return rpc('add_notice', {
            p_room: ROOM, p_code: state.code, p_title: MEMBER_NOTICE_TAG,
            p_body: JSON.stringify({ add: rest, src: 'qr', at: new Date().toISOString() }),
            p_author: ROOM_NAME, p_pinned: false
          });
        });
      });
    });

    return step.then(function () {
      // ② 월례회 출석 명단에서 같은 이름 빼기
      var sessions = ((state.data && state.data.sessions) || []).filter(function (s) {
        return (s.names || []).some(function (n) { return nameKey(n) === key; });
      });
      var fails = 0;
      var chain = Promise.resolve();
      sessions.forEach(function (s) {
        var stored = (s.names || []).filter(function (n) { return nameKey(n) === key; })[0] || target;
        chain = chain.then(function () {
          return rpc('remove_attendance', { p_room: ROOM, p_code: state.code, p_session_id: s.id, p_name: stored })
            .catch(function () { fails++; });
        });
      });
      // ③ 매일성경 청취 명단에 같은 이름이 있으면 그 기록도 지웁니다.
      var bibleName = null;
      (state.rosterBible || []).forEach(function (n) { if (!bibleName && nameKey(n) === key) bibleName = n; });
      if (bibleName) {
        chain = chain.then(function () {
          return rpc('delete_fellowship_bible_member_admin', {
            p_room: BIBLE_ROOM, p_member_name: bibleName, p_listen_date: null, p_admin_pin: pass
          }).catch(function () { fails++; });
        });
      }
      return chain.then(function () {
        state.rosterBible = null;
        loadData(false).then(function () {
          if (state.tab === 'attend') loadRosterBible();
        });
        if (fails) toast(target + ' 님을 QR 등록에서 지웠습니다. (출석·청취 기록 ' + fails + '건은 지우지 못했습니다)', true);
        else toast('「' + target + '」 님을 삭제했습니다.');
      });
    }, function (e) {
      if (isBadPassword(e)) toast('관리자 PIN이 맞지 않습니다.', true);
      else handleError(e, '삭제하지 못했습니다.');
    });
  }

  /* QR 링크에 담는 출석 표지 — 현장 QR을 찍은 성도가 입장 코드를 다시 적지 않아도 되도록,
     이 방의 코드를 회의 id와 묶어 알아보기 어렵게 담습니다(코드가 화면에 그대로 보이지 않게). */
  function b64url(s) {
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unb64url(s) {
    var v = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
    while (v.length % 4) v += '=';
    return atob(v);
  }
  function qrSig(s) {
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h * 33) + s.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  }
  function qrToken(code, sid) {
    var raw = ROOM + '|' + code + '|' + sid;
    return b64url(raw + '|' + qrSig(raw));
  }
  function qrDecodeToken(t) {
    var raw = unb64url(t);
    var p = raw.split('|');
    if (p.length !== 4) return null;
    if (qrSig(p[0] + '|' + p[1] + '|' + p[2]) !== p[3]) return null;
    return { room: p[0], code: p[1], sid: p[2] };
  }
  function qrUrl(sid) {
    return location.origin + location.pathname + '?qr=1&m=' + encodeURIComponent(sid) +
      '&t=' + qrToken(state.code || '', sid);
  }
  function qrFileBase(sid) {
    var s = attendSession(sid);
    var t = (ROOM_NAME + '_' + ((s && s.meeting_name) || '월례회') + '_' + ((s && s.meeting_date) || '') + '_QR')
      .replace(/[\\/:*?"<>|\s]+/g, '');
    return t || ('QR_' + ROOM);
  }

  function makeQrCanvas(text, size) {
    if (typeof window.qrcode !== 'function') return null;
    try {
      var qr = window.qrcode(0, 'M');
      qr.addData(text);
      qr.make();
      var n = qr.getModuleCount(), margin = 4, total = n + margin * 2;
      var scale = Math.max(2, Math.floor(size / total)), px = total * scale;
      var cv = document.createElement('canvas');
      cv.width = px; cv.height = px;
      var ctx = cv.getContext('2d');
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, px, px);
      ctx.fillStyle = '#1c3a6e';
      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          if (qr.isDark(r, c)) ctx.fillRect((c + margin) * scale, (r + margin) * scale, scale, scale);
        }
      }
      return cv;
    } catch (e) { return null; }
  }

  var QR_FONT = '"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR","Nanum Gothic",sans-serif';

  function qrWrapText(g, text, maxW) {
    var words = String(text || '').split(' '), lines = [], cur = '';
    words.forEach(function (w) {
      var next = cur ? (cur + ' ' + w) : w;
      if (g.measureText(next).width > maxW && cur) { lines.push(cur); cur = w; }
      else cur = next;
    });
    if (cur) lines.push(cur);
    return lines;
  }

  // 저장·인쇄용 QR 안내판 한 장(흰 종이에 제목·날짜·QR·안내문).
  function qrPosterCanvas(sid) {
    var s = attendSession(sid);
    if (!s) return null;
    var qr = makeQrCanvas(qrUrl(sid), 620);
    if (!qr) return null;
    var W = 760;
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = 100;
    var g = cv.getContext('2d');
    g.font = '800 42px ' + QR_FONT;
    var lines = qrWrapText(g, s.meeting_name, W - 100).slice(0, 2);
    var dateY = 128 + lines.length * 50 + 4;
    var qSize = 500, qx = (W - qSize) / 2, qy = dateY + 30;
    var H = qy + qSize + 196;
    cv.height = H;
    g = cv.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    g.strokeStyle = '#dbe2f1'; g.lineWidth = 6; g.strokeRect(3, 3, W - 6, H - 6);
    g.textAlign = 'center';
    g.fillStyle = '#1c3a6e';
    g.font = '700 25px ' + QR_FONT;
    g.fillText('세리토스장로교회 · ' + ROOM_NAME, W / 2, 66);
    g.fillStyle = '#16203a';
    g.font = '800 42px ' + QR_FONT;
    var y = 128;
    lines.forEach(function (ln) { g.fillText(ln, W / 2, y); y += 50; });
    g.fillStyle = '#6b7488';
    g.font = '600 26px ' + QR_FONT;
    g.fillText(fmtDateOnly(s.meeting_date), W / 2, dateY);
    g.drawImage(qr, qx, qy, qSize, qSize);
    g.fillStyle = '#16203a';
    g.font = '800 31px ' + QR_FONT;
    g.fillText('폰 카메라로 QR을 찍어 주세요', W / 2, qy + qSize + 62);
    g.fillStyle = '#6b7488';
    g.font = '500 23px ' + QR_FONT;
    g.fillText('이름을 한 번만 적으면 다음부터는 찍기만 해도 출석됩니다', W / 2, qy + qSize + 102);
    return cv;
  }

  function openQrSheet(sid) {
    var s = attendSession(sid);
    if (!s) { toast('출석 명단을 찾지 못했습니다.', true); return; }
    openSheet('📷 월례회 출석 QR',
      '<div class="qr-poster">' +
      '<p class="qr-kicker">' + esc(ROOM_NAME) + '</p>' +
      '<p class="qr-name">' + esc(s.meeting_name) + '</p>' +
      '<p class="qr-date">' + fmtDateOnly(s.meeting_date) + '</p>' +
      '<div class="qr-box" id="qr-box"></div>' +
      '<p class="qr-how">폰 카메라로 QR을 찍으면 출석 화면이 열립니다.</p>' +
      '<p class="qr-sub">처음 한 번만 이름을 적으면, 다음부터는 찍기만 해도 출석됩니다.</p>' +
      '<div class="qr-actions">' +
      '<button type="button" class="btn btn-ghost" data-act="qr-save" data-id="' + esc(sid) + '">🖼 이미지 저장</button>' +
      '<button type="button" class="btn btn-ghost" data-act="qr-print" data-id="' + esc(sid) + '">🖨 인쇄</button>' +
      '</div>' +
      '<button type="button" class="btn btn-primary btn-block" data-act="qr-copy" data-id="' + esc(sid) + '" style="margin-top:8px">🔗 출석 링크 복사</button>' +
      '</div>');

    var box = $('#qr-box');
    if (!box) return;
    var cv = makeQrCanvas(qrUrl(sid), 560);
    if (!cv) {
      box.innerHTML = '<p class="muted" style="font-size:13.5px">QR을 만들지 못했습니다. 새로고침한 뒤 다시 열어 주세요.</p>';
      return;
    }
    cv.className = 'qr-img';
    box.appendChild(cv);
  }

  function saveQrImage(sid) {
    var cv = qrPosterCanvas(sid);
    if (!cv) { toast('QR 이미지를 만들지 못했습니다.', true); return; }
    var name = qrFileBase(sid) + '.png';
    try {
      cv.toBlob(function (blob) {
        if (!blob) { window.open(cv.toDataURL('image/png'), '_blank'); return; }
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url; a.download = name;
        document.body.appendChild(a); a.click();
        setTimeout(function () { URL.revokeObjectURL(url); if (a.parentNode) a.parentNode.removeChild(a); }, 4000);
        toast('QR 이미지를 저장했습니다.');
      }, 'image/png');
    } catch (e) {
      window.open(cv.toDataURL('image/png'), '_blank');
    }
  }

  function printQrPoster(sid) {
    var cv = qrPosterCanvas(sid);
    if (!cv) { toast('QR 이미지를 만들지 못했습니다.', true); return; }
    var old = document.getElementById('print-root');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var host = document.createElement('div');
    host.id = 'print-root';
    host.innerHTML = '<div class="qr-paper"><img src="' + cv.toDataURL('image/png') + '" alt="월례회 출석 QR"></div>';
    document.body.appendChild(host);
    var done = false;
    function cleanup() {
      if (done) return;
      done = true;
      document.removeEventListener('afterprint', cleanup);
      window.removeEventListener('afterprint', cleanup);
      setTimeout(function () {
        if (host.parentNode) host.parentNode.removeChild(host);
        document.body.classList.remove('is-qr-printing');
      }, 300);
    }
    document.addEventListener('afterprint', cleanup);
    window.addEventListener('afterprint', cleanup);
    document.body.classList.add('is-qr-printing');
    try { window.print(); } catch (e) {
      cleanup();
      toast('인쇄 창을 열지 못했습니다. [이미지 저장]으로 사진을 보관해 주세요.', true);
      return;
    }
    setTimeout(cleanup, 60000);
  }

  /* ---------- QR로 들어온 성도의 출석 화면 ---------- */
  function qrParams() {
    var q = String(location.search || '').replace(/^\?/, '');
    if (!q) return null;
    var map = {};
    q.split('&').forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf('=');
      var k = i < 0 ? kv : kv.slice(0, i);
      var v = i < 0 ? '' : kv.slice(i + 1).replace(/\+/g, ' ');
      try { map[decodeURIComponent(k)] = decodeURIComponent(v); } catch (e) { map[k] = v; }
    });
    if (!map.qr) return null;
    return { sid: map.m || '', token: map.t || '' };
  }

  function qrScreen(html) {
    var host = document.getElementById('qr-checkin');
    if (!host) {
      host = document.createElement('div');
      host.id = 'qr-checkin';
      host.className = 'qrcheck';
      document.body.appendChild(host);
    }
    host.hidden = false;
    host.innerHTML = '<div class="qrcheck-card">' + html + '</div>';
    return host;
  }

  function qrLoading(msg) {
    return qrScreen('<div class="qrcheck-loading"><div class="spinner"></div><p>' + esc(msg) + '</p></div>');
  }

  function startQrCheckin(p) {
    var ctx = { sid: String(p.sid || ''), code: '', meeting: '', date: '', names: [], roster: [], name: '', busy: false };
    document.body.classList.add('is-qr-checkin');
    if (el.screenLock) el.screenLock.hidden = true;
    if (el.screenApp) el.screenApp.hidden = true;
    if (el.fab) el.fab.hidden = true;
    document.title = ROOM_NAME + ' 출석 체크';

    var tok = null;
    if (p.token) { try { tok = qrDecodeToken(p.token); } catch (e) { tok = null; } }
    if (tok && tok.room === ROOM) {
      if (!ctx.sid) ctx.sid = tok.sid;
      if (String(tok.sid) === ctx.sid) ctx.code = tok.code;
    }

    if (!ctx.sid) {
      qrScreen('<div class="qrcheck-mark">😥</div><h1 class="qrcheck-title">링크가 올바르지 않습니다</h1>' +
        '<p class="qrcheck-sub">현장에 붙은 월례회 QR을 다시 찍어 주세요.</p>');
      return;
    }

    qrLoading('출석 화면을 준비하고 있습니다…');
    if (!ctx.code) { askQrCode(ctx); return; }
    loadQrMeeting(ctx);
  }

  function askQrCode(ctx, msg) {
    qrScreen(
      '<div class="qrcheck-brand">CPC</div>' +
      '<p class="qrcheck-room">' + esc(ROOM_NAME) + '</p>' +
      '<h1 class="qrcheck-title">출석 확인</h1>' +
      '<p class="qrcheck-sub">전도회 입장 코드 숫자 4자리를 적어 주세요.</p>' +
      '<form id="qr-code-form" class="qrcheck-form" autocomplete="off">' +
      '<input id="qr-code" name="code" type="tel" inputmode="numeric" pattern="[0-9]*" maxlength="8" placeholder="숫자 4자리" autocomplete="one-time-code" enterkeyhint="go">' +
      '<p class="qrcheck-msg" id="qr-msg">' + esc(msg || '') + '</p>' +
      '<button type="submit" class="btn btn-primary btn-block">확인</button></form>');

    var form = $('#qr-code-form');
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var v = (form.code.value || '').trim();
      if (!/^\d{3,8}$/.test(v)) { $('#qr-msg').textContent = '숫자 4자리 코드를 적어 주세요.'; form.code.focus(); return; }
      var btn = form.querySelector('button[type=submit]');
      btn.disabled = true; btn.textContent = '확인 중…';
      ctx.code = v;
      loadQrMeeting(ctx, function () { btn.disabled = false; btn.textContent = '확인'; });
    });
  }

  function loadQrMeeting(ctx, onFail) {
    qrLoading('출석 화면을 준비하고 있습니다…');
    rpc('get_room_data', { p_room: ROOM, p_code: ctx.code }).then(function (data) {
      var s = ((data && data.sessions) || []).filter(function (x) { return String(x.id) === ctx.sid; })[0];
      if (!s) {
        qrScreen('<div class="qrcheck-mark">🔍</div><h1 class="qrcheck-title">출석 명단을 찾을 수 없습니다</h1>' +
          '<p class="qrcheck-sub">지난 월례회이거나 삭제된 명단입니다.<br>전도회 임원에게 문의해 주세요.</p>');
        return;
      }
      state.data = data;
      ctx.meeting = s.meeting_name || '전도회 월례회';
      ctx.date = s.meeting_date || '';
      ctx.names = (s.names || []).slice();
      ctx.roster = rosterFromData();
      document.title = ctx.meeting + ' 출석';
      var saved = storeGet(QR_NAME_KEY) || '';
      if (saved) { doQrCheckin(ctx, saved); return; }
      showQrNameForm(ctx);
    }, function (e) {
      if (onFail) onFail();
      if (e && e.code === '28000') { ctx.code = ''; askQrCode(ctx, '입장 코드가 맞지 않습니다.'); return; }
      qrScreen('<div class="qrcheck-mark">📡</div><h1 class="qrcheck-title">연결하지 못했습니다</h1>' +
        '<p class="qrcheck-sub">네트워크를 확인한 뒤 다시 시도해 주세요.</p>' +
        '<button type="button" class="btn btn-primary btn-block" id="qr-retry">다시 시도</button>');
      var b = $('#qr-retry');
      if (b) b.addEventListener('click', function () { loadQrMeeting(ctx); });
    });
  }

  function showQrNameForm(ctx, msg) {
    qrScreen(
      '<div class="qrcheck-brand">CPC</div>' +
      '<p class="qrcheck-room">' + esc(ROOM_NAME) + '</p>' +
      '<h1 class="qrcheck-title">' + esc(ctx.meeting) + '</h1>' +
      '<p class="qrcheck-date">' + fmtDateOnly(ctx.date) + '</p>' +
      '<form id="qr-name-form" class="qrcheck-form" autocomplete="off">' +
      '<label class="field-label" for="qr-name">이름</label>' +
      '<input id="qr-name" name="name" type="text" inputmode="text" autocomplete="name" enterkeyhint="done" maxlength="20" placeholder="예: 홍길동" value="' + esc(ctx.name || '') + '">' +
      '<p class="qrcheck-msg" id="qr-msg">' + esc(msg || '') + '</p>' +
      '<button type="submit" class="btn btn-primary btn-block">출석 완료</button>' +
      '</form>' +
      '<p class="qrcheck-foot">처음 한 번만 이름을 적으면 이 기기에 기억됩니다.<br>다음부터는 QR만 찍으면 바로 출석됩니다.</p>');

    var form = $('#qr-name-form');
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var v = normName(form.name.value);
      if (!v) { $('#qr-msg').textContent = '이름을 먼저 적어 주세요.'; form.name.focus(); return; }
      doQrCheckin(ctx, v);
    });
  }

  function doQrCheckin(ctx, name) {
    if (ctx.busy) return;
    ctx.busy = true;
    ctx.name = name;

    if ((ctx.names || []).map(nameKey).indexOf(nameKey(name)) >= 0) {
      ctx.busy = false;
      storeSet(QR_NAME_KEY, name);
      showQrDone(ctx, name, ctx.names || [], true, false);
      return;
    }

    qrLoading(name + '님 출석을 기록하고 있습니다…');
    rpc('add_attendance', { p_room: ROOM, p_code: ctx.code, p_session_id: ctx.sid, p_name: name }).then(function (r) {
      var names = (r && r.names) || (ctx.names || []).concat([name]);
      ctx.names = names;
      storeSet(QR_NAME_KEY, name);
      var isNew = (ctx.roster || []).map(nameKey).indexOf(nameKey(name)) < 0;
      var finish = function (registered) {
        ctx.busy = false;
        showQrDone(ctx, name, names, false, registered);
      };
      if (!isNew) { finish(false); return; }
      registerMember(name, ctx.code).then(function (registered) {
        if (registered) { ctx.roster.push(name); finish(true); }
        else finish(false);
      }, function () { finish(false); });
    }, function (e) {
      ctx.busy = false;
      if (e && e.code === '28000') { ctx.code = ''; askQrCode(ctx, '입장 코드가 맞지 않습니다.'); return; }
      showQrNameForm(ctx, (e && e.message) || '출석을 기록하지 못했습니다.');
    });
  }

  function showQrDone(ctx, name, names, dup, registered) {
    var n = (names || []).length;
    qrScreen(
      '<div class="qrcheck-face">' + avatarHtml(name, 'avatar-lg') + '</div>' +
      '<div class="qrcheck-mark">✅</div>' +
      '<h1 class="qrcheck-title">' + esc(name) + '님,<br>' + esc(ctx.meeting) + '<br>출석 완료!</h1>' +
      '<p class="qrcheck-date">' + fmtDateOnly(ctx.date) + '</p>' +
      '<p class="qrcheck-msg is-ok">' +
      (dup ? '이미 출석되어 있습니다.' : (registered ? '회원 명부에 새로 등록했습니다.' : '출석을 기록했습니다.')) +
      '</p>' +
      '<p class="qrcheck-count">지금까지 <b>' + n + '</b>명 참석</p>' +
      '<button type="button" class="btn btn-primary btn-block" id="qr-finish">확인</button>' +
      '<button type="button" class="btn btn-ghost btn-block" id="qr-other" style="margin-top:8px">다른 이름 / 이름 변경</button>');

    var fin = $('#qr-finish');
    if (fin) fin.addEventListener('click', function () { location.replace(location.pathname); });
    var other = $('#qr-other');
    if (other) other.addEventListener('click', function () { showQrNameForm(ctx); });
  }

  /* 사진 */
  function renderPhotos() {
    var list = (state.data && state.data.photos) || [];
    var roster = rosterFromData();
    var pmap = profileMap();
    var faces = roster.filter(function (n) { return !!pmap[nameKey(n)]; });

    // 👤 회원 사진 (프로필 사진 + 이름)
    var out = '<section class="card member-photo-card">' +
      '<div class="roster-head"><h2>👤 회원 사진 <b>' + faces.length + '명</b></h2>' +
      '<button type="button" class="link-btn" data-act="my-photo">📷 내 사진 올리기</button></div>' +
      '<p class="hint">회원 명부의 이름과 사진입니다. 사진을 누르면 크게 보고, <b>📷 내 사진 올리기</b>로 본인 사진을 올릴 수 있습니다.</p>';
    if (faces.length) {
      out += '<div class="face-grid">' + faces.map(function (n) {
        var p = pmap[nameKey(n)];
        return '<figure class="face" data-act="open-profile" data-name="' + esc(n) + '">' +
          '<img src="' + photoUrl(p.path) + '" alt="' + esc(n) + ' 사진" loading="lazy" decoding="async">' +
          '<figcaption>' + esc(n) + '</figcaption></figure>';
      }).join('') + '</div>';
    } else {
      out += '<p class="muted" style="font-size:13.5px;margin:0">아직 올린 회원 사진이 없습니다. <b>📷 내 사진 올리기</b>를 눌러 첫 사진을 올려 보세요.</p>';
    }
    out += '</section>';

    // 📷 모임 사진 (올린 사람 이름 표시)
    out += '<div class="group-label">📷 모임 사진 (' + list.length + ')</div>';
    if (!list.length) return out + emptyBox('아직 모임 사진이 없습니다', '+ 버튼으로 모임 사진을 올려 함께 나눠 보세요.');
    return out + '<div class="photo-grid">' + list.map(function (p) {
      return '<figure class="photo" data-act="open-photo" data-id="' + esc(p.id) + '">' +
        '<img src="' + photoUrl(p.storage_path) + '" alt="' + esc(p.caption || '전도회 사진') + '" loading="lazy" decoding="async">' +
        ((p.caption || p.author) ? '<figcaption>' + (p.caption ? '<strong>' + esc(p.caption) + '</strong>' : '') +
          '<span class="photo-by">📷 ' + esc(p.author || '이름 없음') + (p.created_at ? ' · ' + fmtDate(p.created_at) : '') + '</span></figcaption>' : '') +
        '</figure>';
    }).join('') + '</div>';
  }

  /* 목사님께 */
  function renderSecret() {
    var html = '<section class="card compose">' +
      '<h2>목사님께 보내기</h2>' +
      '<p class="hint">이름을 밝히지 않아도 됩니다. 보낸 글은 목사님만 열람할 수 있습니다.</p>' +
      '<form id="secret-form">' +
      '<div class="field"><input name="name" placeholder="이름 (익명이면 비워 두세요)" maxlength="30" autocomplete="name" value="' + esc(state.author) + '"></div>' +
      '<label class="check" style="margin-top:0"><input type="checkbox" name="anonymous"> 익명으로 보내기</label>' +
      '<div class="field"><textarea name="body" placeholder="전하고 싶은 내용을 적어 주세요." maxlength="3000" required></textarea></div>' +
      '<button type="submit" class="btn btn-primary btn-block">보내기</button>' +
      '</form></section>';

    // 일반 회원 모드에서는 보내기만 — 목사님 전용 열람은 관리자 모드에서만 보입니다.
    if (!isAdmin()) return html;

    html += '<section class="card panel">' +
      '<h2>목사님 전용 열람</h2>' +
      '<p class="hint">관리자 모드에서만 보이는 목사님 전용 공간입니다.</p>';

    if (!state.secretPass) {
      html += '<form id="secret-unlock" class="secret-lock">' +
        '<input name="pass" type="tel" inputmode="numeric" maxlength="8" placeholder="비밀번호" autocomplete="off">' +
        '<button type="submit" class="btn btn-primary">열람</button></form>' +
        '<p class="hint" id="secret-msg" style="margin:10px 0 0;min-height:18px"></p>';
    } else {
      var reportCount = reportItems().length;
      html += '<div style="display:flex;justify-content:flex-end;margin-bottom:4px">' +
        '<button class="btn btn-ghost" data-act="secret-lock" style="padding:7px 12px;font-size:13px">🔓 관리자 나가기</button></div>' +
        (reportCount ? '<p class="hint" style="margin:0 0 10px">📝 정기모임 보고서 ' + reportCount + '건은 「모임보고서」 탭에서 볼 수 있습니다.</p>' : '');
      var list = visibleSecrets();
      if (!list.length) {
        html += emptyBox('도착한 비밀 메시지가 없습니다', '성도님이 보낸 글은 여기에만 표시됩니다.');
      } else {
        html += list.map(function (m) {
          return '<div class="secret-item' + (m.is_read ? '' : ' is-unread') + '" data-secret="' + esc(m.id) + '">' +
            '<div class="meta"><strong>' + esc(m.anonymous || !m.sender_name ? '익명' : m.sender_name) + '</strong>' +
            '<span>' + fmtFull(m.created_at) + '</span>' +
            (m.is_read ? '<span class="badge ok" style="margin:0">읽음</span>' : '<span class="badge new" style="margin:0">새 글</span>') + '</div>' +
            '<p class="body">' + esc(m.body) + '</p>' +
            (m.reply ? '<div class="reply"><strong>목사님 답변</strong><p>' + esc(m.reply) + '</p></div>' : '') +
            '<div class="secret-actions">' +
            '<textarea data-reply-input placeholder="답변 메모 (성도님께는 보이지 않습니다)">' + esc(m.reply || '') + '</textarea>' +
            '<button class="btn btn-primary" data-act="save-reply" data-id="' + esc(m.id) + '">답변 저장</button>' +
            (m.is_read ? '' : '<button class="btn btn-ghost" data-act="mark-read" data-id="' + esc(m.id) + '">읽음 처리</button>') +
            '<button class="btn btn-ghost" data-act="del-secret" data-id="' + esc(m.id) + '">삭제</button>' +
            '</div></div>';
        }).join('');
      }
    }
    return html + '</section>';
  }

  /* ---------- 📝 전도회 정기모임 보고서 ---------- */
  function isReportBody(body) {
    return String(body || '').slice(0, REPORT_PREFIX.length) === REPORT_PREFIX;
  }

  function parseReport(body) {
    var raw = String(body || '');
    if (isReportBody(raw)) raw = raw.slice(REPORT_PREFIX.length);
    try {
      var o = JSON.parse(raw);
      if (o && typeof o === 'object' && !Array.isArray(o)) return o;
    } catch (e) {}
    return null;
  }

  // 「목사님께」 탭에는 일반 비밀 메시지만 보이게 한다.
  function visibleSecrets() {
    return (state.secrets || []).filter(function (m) { return !isReportBody(m && m.body); });
  }

  function reportTime(item) {
    var d = item.data || {};
    var t = d.submittedAt ? new Date(d.submittedAt).getTime() : NaN;
    if (!isNaN(t)) return t;
    t = new Date(item.msg && item.msg.created_at).getTime();
    return isNaN(t) ? 0 : t;
  }

  function reportItems() {
    var out = [];
    (state.secrets || []).forEach(function (m) {
      if (!isReportBody(m && m.body)) return;
      out.push({ msg: m, data: parseReport(m.body) });
    });
    out.sort(function (a, b) { return reportTime(b) - reportTime(a); });
    return out;
  }

  function findReport(id) {
    var list = reportItems();
    for (var i = 0; i < list.length; i++) {
      if (list[i].msg.id === id) return list[i];
    }
    return null;
  }

  function reportDraft() {
    var raw = storeGet(REPORT_DRAFT_KEY);
    if (!raw) return {};
    try {
      var d = JSON.parse(raw);
      return (d && typeof d === 'object' && !Array.isArray(d)) ? d : {};
    } catch (e) { return {}; }
  }

  function reportDraftHasContent(d) {
    if (!d) return false;
    var keys = ['social', 'prayer', 'preacher', 'place', 'attendees', 'nextMeeting',
      'memberNews', 'plan', 'finance', 'etc', 'chair', 'secretary', 'author'];
    for (var i = 0; i < keys.length; i++) {
      if (String(d[keys[i]] || '').trim()) return true;
    }
    return false;
  }

  function reportOcrBoxHtml() {
    return '<div class="ocr-box" id="report-ocr-box">' +
      '<input type="file" id="report-ocr-file" class="ocr-file" accept="image/*" tabindex="-1" aria-hidden="true">' +
      '<button type="button" class="btn btn-ocr btn-block" id="report-ocr-btn" data-act="report-ocr">📷 손글씨 사진으로 자동 기입</button>' +
      '<div class="ocr-progress" id="report-ocr-progress" role="status" aria-live="polite" hidden>' +
        '<span class="spinner" aria-hidden="true"></span>' +
        '<span id="report-ocr-progress-text">손글씨를 읽는 중이에요...</span>' +
      '</div>' +
      '<p class="ocr-hint">보고서에 손으로 적은 종이를 사진으로 찍어 올리면 읽어서 아래 칸에 채워 드려요.<br>' +
        '읽히지 않는 칸은 비워 두니 <b>제출 전에 꼭 확인</b>해 주세요.</p>' +
      '<div class="ocr-choice" id="report-ocr-choice" hidden>' +
        '<p id="report-ocr-choice-text"></p>' +
        '<div class="ocr-choice-btns">' +
          '<button type="button" class="btn btn-ghost" id="report-ocr-fill-empty" data-act="report-ocr-empty">빈 칸만 채우기</button>' +
          '<button type="button" class="btn btn-primary" id="report-ocr-overwrite" data-act="report-ocr-all">모두 덮어쓰기</button>' +
          '<button type="button" class="link-btn" id="report-ocr-cancel" data-act="report-ocr-cancel">취소</button>' +
        '</div>' +
      '</div>' +
      '<p class="rp-msg" id="report-ocr-msg" role="status"></p>' +
    '</div>';
  }

  function reportFormHtml() {
    var d = reportDraft();
    var now = new Date();
    var month = d.month || (now.getMonth() + 1);
    var day = d.day || now.getDate();
    var year = d.year || now.getFullYear();

    var pairs = REPORT_FIELDS.map(function (f) {
      return '<label class="rp-cell"><span>' + esc(f.label) + '</span>' +
        '<input name="' + f.k + '" maxlength="' + f.max + '" value="' + esc(d[f.k] || '') + '" autocomplete="off"></label>';
    }).join('');

    var blocks = REPORT_BLOCKS.map(function (b) {
      return '<label class="rp-block"><span>' + esc(b.label) + '</span>' +
        '<textarea name="' + b.k + '" maxlength="' + b.max + '" rows="3">' + esc(d[b.k] || '') + '</textarea></label>';
    }).join('');

    return '<form id="report-form" class="report-form" autocomplete="off">' +
      reportOcrBoxHtml() +
      '<div class="rp-title">' +
        '<div class="rp-title-row">' +
          '<input name="fellowship" maxlength="20" value="' + esc(d.fellowship || ORG_SHORT) + '" aria-label="전도회">' +
          '<span>전도회</span>' +
        '</div>' +
        '<div class="rp-title-row rp-date-row">' +
          '<input name="month" type="tel" inputmode="numeric" maxlength="2" value="' + esc(month) + '" aria-label="월"><span>월</span>' +
          '<input name="day" type="tel" inputmode="numeric" maxlength="2" value="' + esc(day) + '" aria-label="일"><span>일</span>' +
          '<input name="year" type="tel" inputmode="numeric" maxlength="4" value="' + esc(year) + '" aria-label="년"><span>년</span>' +
        '</div>' +
      '</div>' +
      '<p class="rp-church">세리토스장로교회</p>' +
      '<div class="rp-pairs">' + pairs + '</div>' +
      blocks +
      '<div class="rp-sign">' +
        '<label class="rp-cell"><span>회장</span><input name="chair" maxlength="30" value="' + esc(d.chair || '') + '" autocomplete="off"></label>' +
        '<label class="rp-cell"><span>서기</span><input name="secretary" maxlength="30" value="' + esc(d.secretary || '') + '" autocomplete="off"></label>' +
      '</div>' +
      '<div class="field"><input name="author" placeholder="작성자 이름 (선택)" maxlength="20" value="' + esc(d.author || state.author) + '" autocomplete="name"></div>' +
      '<div class="rp-submit">' +
      '<button type="submit" class="btn btn-primary btn-block">목사님께 제출</button>' +
      '<button type="button" class="btn btn-ghost btn-block" data-act="report-print-form">🖨️ 인쇄 · PDF (지금 적은 내용)</button>' +
      '</div>' +
      '<p class="rp-foot">작성하신 보고서는 목사님께만 전달되며, 다른 회원에게는 보이지 않습니다.</p>' +
      '<p class="rp-msg" id="report-msg" role="status"></p>' +
      '</form>';
  }

  /* 🎙️ 회의록 — 단독 「사역자 회의록」(../minutes/) 앱을 같은 origin iframe 으로 끼워 넣습니다.
     같은 origin 이라 localStorage(저장한 회의록)를 단독 앱과 100% 공유하고,
     소통방 안에서 바로 녹음·정리·복사할 수 있습니다. (아이프레임 높이는 앱이 postMessage 로 알려 줌) */
  function renderMinutes() {
    var room = ROOM === 'cpc9' ? 'cpc9' : 'cpc4';
    var v = '20261222b';
    var embedUrl = '../minutes/?embed=1&room=' + room + '&v=' + v;
    var openUrl = '../minutes/?room=' + room + '&v=' + v;
    return '<section class="card panel minutes-card">' +
      '<div class="minutes-head">' +
        '<div class="minutes-head-text">' +
          '<h2>🎙️ 회의록</h2>' +
          '<p class="hint">이 화면에서 바로 녹음·일시정지·종료하고, 받아쓰기 원문을 <b>안건별 논의·결정사항·담당자와 마감일·기도제목</b>으로 정리해 보관할 수 있습니다. 저장한 회의록은 「사역자 회의록」 단독 앱과 같습니다.</p>' +
        '</div>' +
        '<a class="btn btn-primary minutes-open" href="' + openUrl + '" target="_blank" rel="noopener">↗ 「사역자 회의록」 단독 앱 열기</a>' +
      '</div>' +
      '<div class="minutes-frame-wrap">' +
        '<iframe class="minutes-frame" id="minutes-frame" src="' + embedUrl + '" title="사역자 회의록" allow="microphone; clipboard-write; clipboard-read" allowfullscreen></iframe>' +
      '</div>' +
    '</section>';
  }

  function renderReport() {
    var draft = reportDraft();
    var compose = '<section class="card compose report-compose">' +
      '<h2>전도회 정기모임 보고서</h2>' +
      '<p class="hint">모임을 마친 뒤 여기에 바로 적어 제출하실 수 있습니다. 제출한 보고서는 <b>목사님만</b> 열람하며 회원에게는 보이지 않습니다.</p>' +
      (reportDraftHasContent(draft)
        ? '<p class="hint" style="margin:-6px 0 12px">✍️ 작성 중이던 내용을 불러왔습니다. <button type="button" class="link-btn" data-act="report-clear">처음부터 쓰기</button></p>'
        : '') +
      reportFormHtml() +
      '</section>';

    // 일반 회원 모드에서는 작성·제출만 — 목사님 전용 열람은 관리자 모드에서만 보입니다.
    if (!isAdmin()) return compose;

    var html = compose +
      '<section class="card panel">' +
      '<h2>목사님 전용 열람</h2>' +
      '<p class="hint">관리자 모드에서만 보이는 목사님 전용 공간입니다. 「목사님께」 탭과 같은 목록입니다.</p>';

    if (!state.secretPass) {
      html += '<form id="report-unlock" class="secret-lock">' +
        '<input name="pass" type="tel" inputmode="numeric" maxlength="8" placeholder="비밀번호" autocomplete="off">' +
        '<button type="submit" class="btn btn-primary">열람</button></form>' +
        '<p class="hint" id="report-unlock-msg" role="alert" style="margin:10px 0 0;min-height:18px"></p>';
    } else {
      var list = reportItems();
      html += '<div style="display:flex;justify-content:flex-end;margin-bottom:6px">' +
        '<button class="btn btn-ghost" data-act="secret-lock" style="padding:7px 12px;font-size:13px">🔓 관리자 나가기</button></div>';
      if (!list.length) {
        html += emptyBox('도착한 정기모임 보고서가 없습니다', '전도회에서 제출한 보고서가 이곳에 차례로 쌓입니다.');
      } else {
        html += list.map(reportCard).join('');
      }
    }
    return html + '</section>';
  }

  function rpValue(v) {
    var s = String(v == null ? '' : v);
    return s ? esc(s).replace(/\n/g, '<br>') : '<span class="rp-empty">—</span>';
  }

  // 보고서 본문(제목·표·본문 세 칸·서명) — 화면 카드와 인쇄/PDF가 같은 모양을 씁니다.
  function reportDocHtml(d) {
    d = d || {};
    var row = function (a, b) {
      return '<div class="rp-tr">' +
        '<div class="rp-k">' + esc(a[1]) + '</div><div class="rp-v">' + rpValue(d[a[0]]) + '</div>' +
        '<div class="rp-k">' + esc(b[1]) + '</div><div class="rp-v">' + rpValue(d[b[0]]) + '</div>' +
        '</div>';
    };
    var tbl = '<div class="rp-tbl">' +
      row(['social', '사회'], ['prayer', '기도']) +
      row(['preacher', '말씀/설교자'], ['place', '모임장소']) +
      row(['attendees', '참석인원'], ['nextMeeting', '다음모임']) +
      '<div class="rp-tr rp-tr-wide"><div class="rp-k">회원동정</div><div class="rp-v">' + rpValue(d.memberNews) + '</div></div>' +
      '</div>';

    var blocks = REPORT_BLOCKS.filter(function (b) { return b.k !== 'memberNews'; }).map(function (b) {
      return '<div class="rp-b"><h4>' + esc(b.label) + '</h4><p>' + rpValue(d[b.k]) + '</p></div>';
    }).join('');

    var month = d.month ? esc(d.month) + '월 ' : '';
    var when = (d.year || d.month || d.day)
      ? [d.month ? d.month + '월' : '', d.day ? d.day + '일' : '', d.year ? d.year + '년' : ''].filter(Boolean).join(' ')
      : '';

    return '<div class="rp-doc">' +
      '<h3 class="rp-doc-title"><b>' + esc(d.fellowship || ROOM_NAME) + '</b> ' + month + '정기모임 보고서</h3>' +
      '<p class="rp-doc-sub"><span>' + esc(when) + '</span><span>세리토스장로교회</span></p>' +
      tbl +
      '<div class="rp-blocks">' + blocks + '</div>' +
      '<div class="rp-signs">' +
        '<span>회장: ' + (d.chair ? esc(d.chair) : '<i class="rp-line"></i>') + '</span>' +
        '<span>서기: ' + (d.secretary ? esc(d.secretary) : '<i class="rp-line"></i>') + '</span>' +
      '</div></div>';
  }

  function reportCard(item) {
    var m = item.msg;
    var d = item.data;
    var who = m.anonymous || !m.sender_name ? '이름 없음' : m.sender_name;
    var head = '<div class="rp-meta">' +
      '<strong>' + esc(who) + '</strong>' +
      '<span>' + fmtFull(m.created_at) + '</span>' +
      (m.is_read ? '<span class="badge ok" style="margin:0">읽음</span>' : '<span class="badge new" style="margin:0">새 보고서</span>') +
      '</div>';

    var body;
    if (!d) {
      body = '<div class="rp-doc"><p class="hint" style="margin:0 0 8px">형식을 읽지 못한 보고서입니다. 원문을 그대로 보여 줍니다.</p>' +
        '<pre class="rp-raw">' + esc(String(m.body || '').replace(REPORT_PREFIX, '')) + '</pre></div>';
    } else {
      body = reportDocHtml(d);
    }

    return '<article class="report-item' + (m.is_read ? '' : ' is-unread') + '" data-report="' + esc(m.id) + '">' +
      head + body +
      '<div class="report-actions">' +
      '<button class="btn btn-ghost" data-act="report-copy" data-id="' + esc(m.id) + '">복사</button>' +
      '<button class="btn btn-ghost" data-act="report-print" data-id="' + esc(m.id) + '">인쇄 / PDF</button>' +
      (m.is_read ? '' : '<button class="btn btn-ghost" data-act="mark-read" data-id="' + esc(m.id) + '">읽음 처리</button>') +
      '<button class="btn btn-ghost" data-act="del-report" data-id="' + esc(m.id) + '">삭제</button>' +
      '</div></article>';
  }

  var reportDraftTimer = null;
  function saveReportDraft(form) {
    if (!form || form.id !== 'report-form') return;
    var o = {};
    var keys = ['fellowship', 'month', 'day', 'year', 'chair', 'secretary', 'author'];
    REPORT_FIELDS.concat(REPORT_BLOCKS).forEach(function (f) { keys.push(f.k); });
    keys.forEach(function (k) {
      var f = form.elements[k];
      o[k] = f && typeof f.value === 'string' ? f.value : '';
    });
    if (!reportDraftHasContent(o)) { storeDel(REPORT_DRAFT_KEY); return; }
    storeSet(REPORT_DRAFT_KEY, JSON.stringify(o));
  }

  function resetReportForm(form) {
    clearTimeout(reportDraftTimer);
    reportDraftTimer = null;
    state.reportOcrPending = null;
    storeDel(REPORT_DRAFT_KEY);
    if (!form || !form.parentNode) return;
    form.outerHTML = reportFormHtml();
  }

  function submitReport(form) {
    var get = function (n) {
      var f = form.elements[n];
      return f && typeof f.value === 'string' ? f.value.trim() : '';
    };
    var month = parseInt(get('month'), 10);
    var day = parseInt(get('day'), 10);
    var year = parseInt(get('year'), 10);
    if (!(month >= 1 && month <= 12)) { toast('월을 1~12 사이 숫자로 적어 주세요.', true); if (form.elements.month) form.elements.month.focus(); return; }
    if (!(day >= 1 && day <= 31)) { toast('일을 1~31 사이 숫자로 적어 주세요.', true); if (form.elements.day) form.elements.day.focus(); return; }
    if (!(year >= 1900 && year <= 2100)) { toast('연도를 네 자리로 적어 주세요.', true); if (form.elements.year) form.elements.year.focus(); return; }

    var blanks = REPORT_FIELDS.concat(REPORT_BLOCKS).filter(function (f) { return !get(f.k); });
    if (blanks.length === REPORT_FIELDS.length + REPORT_BLOCKS.length) {
      toast('보고서 내용을 한 칸 이상 적어 주세요.', true);
      if (form.elements.social) form.elements.social.focus();
      return;
    }

    var rawOrg = get('fellowship');
    var orgName = rawOrg ? (/전도회$/.test(rawOrg) ? rawOrg : rawOrg + '전도회') : ROOM_NAME;
    var payload = { v: 1, fellowship: orgName, month: month, day: day, year: year };
    REPORT_FIELDS.forEach(function (f) { payload[f.k] = get(f.k); });
    REPORT_BLOCKS.forEach(function (b) { payload[b.k] = get(b.k); });
    payload.chair = get('chair');
    payload.secretary = get('secretary');
    payload.submittedAt = new Date().toISOString();

    var body = REPORT_PREFIX + JSON.stringify(payload);
    if (body.length > REPORT_MAX) {
      toast('내용이 너무 깁니다. 조금 줄여 주세요. (' + body.length + '/' + REPORT_MAX + '자)', true);
      return;
    }

    var author = get('author');
    if (author) rememberAuthor(author);

    var btn = form.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = '보내는 중…';
    rpc('send_secret_message', {
      p_room: ROOM, p_code: state.code,
      p_sender_name: author, p_anonymous: false, p_body: body
    }).then(function () {
      resetReportForm(form);
      var msg = $('#report-msg');
      if (msg) { msg.textContent = '보고서를 목사님께 전했습니다. 감사합니다.'; msg.className = 'rp-msg ok'; }
      toast('보고서를 목사님께 전했습니다.');
      if (state.secretPass) loadSecrets();
    }, function (e) {
      btn.disabled = false; btn.textContent = '목사님께 제출';
      handleError(e, '보고서를 보내지 못했습니다.');
    });
  }

  /* ---------- 📷 손글씨 사진 자동 기입 (ocrReport) ---------- */
  // 단독 fellowship-report 앱과 같은 백엔드·같은 규칙(긴 변 1600px · JPEG 0.82 · 90초 타임아웃).
  function reportOcrLabel(k) {
    var fixed = { month: '월', day: '일', year: '년', chair: '회장', secretary: '서기' };
    if (fixed[k]) return fixed[k];
    var i;
    for (i = 0; i < REPORT_FIELDS.length; i++) if (REPORT_FIELDS[i].k === k) return REPORT_FIELDS[i].label;
    for (i = 0; i < REPORT_BLOCKS.length; i++) if (REPORT_BLOCKS[i].k === k) return REPORT_BLOCKS[i].label;
    return k;
  }

  function reportOcrLimit(k) {
    if (k === 'month' || k === 'day') return 2;
    if (k === 'year') return 4;
    if (k === 'chair' || k === 'secretary') return 30;
    var i;
    for (i = 0; i < REPORT_FIELDS.length; i++) if (REPORT_FIELDS[i].k === k) return REPORT_FIELDS[i].max;
    for (i = 0; i < REPORT_BLOCKS.length; i++) if (REPORT_BLOCKS[i].k === k) return REPORT_BLOCKS[i].max;
    return 0;
  }

  function reportOcrTodayVal(k) {
    var d = new Date();
    if (k === 'month') return String(d.getMonth() + 1);
    if (k === 'day') return String(d.getDate());
    if (k === 'year') return String(d.getFullYear());
    return '';
  }

  function reportOcrMsg(text, ok) {
    var m = $('#report-ocr-msg');
    if (!m) return;
    m.className = 'rp-msg' + (ok ? ' ok' : '');
    m.textContent = text || '';
  }

  function setReportOcrBusy(on, text) {
    state.reportOcrRunning = !!on;
    var btn = $('#report-ocr-btn'), prog = $('#report-ocr-progress'), ptxt = $('#report-ocr-progress-text');
    if (btn) {
      btn.disabled = !!on;
      btn.textContent = on ? '📷 사진을 읽는 중…' : '📷 손글씨 사진으로 자동 기입';
    }
    if (prog) prog.hidden = !on;
    if (on && ptxt && text) ptxt.textContent = text;
  }

  function reportOcrErrorText(e) {
    var code = (e && e.payload && e.payload.code) || '';
    if (code === 'no_api_key') return '아직 서버에 Gemini API 키가 설정되지 않았어요. Apps Script 업데이트·API 키 설정 후 바로 작동합니다.';
    if (code === 'unknown_action') return '아직 서버에 손글씨 읽기 기능이 반영되지 않았어요. Apps Script 업데이트·API 키 설정 후 바로 작동합니다.';
    if (code === 'bad_api_key') return '서버에 설정된 Gemini API 키가 올바르지 않아요. 담당자에게 알려 주세요.';
    if (code === 'rate_limit') return '지금 사용량이 잠시 몰렸어요. 1~2분 뒤에 다시 시도해 주세요.';
    if (code === 'too_large') return '사진이 너무 커요. 다시 찍거나 크기를 줄여서 올려 주세요.';
    if (code === 'no_image' || code === 'bad_image') return '사진을 읽지 못했어요. 다른 사진으로 다시 시도해 주세요.';
    if (code === 'ocr_failed') return '손글씨를 읽지 못했어요. 밝고 또렷하게 다시 찍어 올려 주세요.';
    if (e && e.name === 'AbortError') return '시간이 오래 걸려 그만두었어요. 잠시 후 다시 시도해 주세요.';
    var msg = (e && e.message) ? String(e.message) : '';
    if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return '서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.';
    return msg || '손글씨를 읽지 못했어요. 잠시 후 다시 시도해 주세요.';
  }

  function reportFileToDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(String(fr.result || '')); };
      fr.onerror = function () { reject(new Error('사진을 불러오지 못했어요.')); };
      fr.readAsDataURL(file);
    });
  }

  function reportLoadImageEl(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('이 사진은 열 수 없어요. JPEG 사진으로 다시 올려 주세요.')); };
      img.src = src;
    });
  }

  /* 브라우저 캔버스에서 긴 변 최대 1600px · JPEG 0.82 로 줄여 전송합니다(흰 배경 합성). */
  function resizeReportImageForOcr(file) {
    return reportFileToDataUrl(file).then(function (url) {
      return reportLoadImageEl(url).then(function (img) {
        var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
        if (!w || !h) throw new Error('사진 크기를 읽지 못했어요.');
        var sc = Math.min(1, OCR_MAX_SIDE / Math.max(w, h));
        var tw = Math.max(1, Math.round(w * sc)), th = Math.max(1, Math.round(h * sc));
        var c = document.createElement('canvas');
        c.width = tw; c.height = th;
        var ctx = c.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, tw, th);
        ctx.imageSmoothingEnabled = true;
        if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, tw, th);
        var out = c.toDataURL('image/jpeg', OCR_JPEG_QUALITY);
        var b64 = out.slice(out.indexOf(',') + 1);
        if (!b64) throw new Error('사진을 변환하지 못했어요.');
        return { imageBase64: b64, mimeType: 'image/jpeg' };
      });
    });
  }

  function collectReportOcrFields(raw) {
    var out = {};
    for (var i = 0; i < OCR_FORM_KEYS.length; i++) {
      var k = OCR_FORM_KEYS[i];
      var v = (raw && raw[k] != null) ? String(raw[k]).replace(/\r\n/g, '\n').trim() : '';
      if (OCR_DATE_KEYS[k]) v = v.replace(/[^0-9]/g, '');
      var lim = reportOcrLimit(k);
      if (lim > 0 && v.length > lim) v = v.slice(0, lim);
      if (v) out[k] = v;
    }
    return out;
  }

  function reportOcrDone(n) {
    toast('자동 기입 완료 — 제출 전에 내용을 꼭 확인해 주세요!');
    reportOcrMsg(n + '칸을 채웠어요. 제출 전에 내용을 꼭 확인해 주세요!', true);
  }

  function fillReportOcr(fields, mode) {
    var form = $('#report-form');
    if (!form) return 0;
    var n = 0;
    Object.keys(fields).forEach(function (k) {
      var elx = form.elements[k];
      if (!elx || typeof elx.value !== 'string') return;
      var cur = String(elx.value || '').trim();
      if (mode === 'empty' && cur) {
        if (!OCR_DATE_KEYS[k]) return;
        if (cur !== reportOcrTodayVal(k)) return; // 손수 고친 날짜는 그대로 둡니다
      }
      if (elx.value === fields[k]) return;
      elx.value = fields[k];
      n++;
      elx.classList.remove('ocr-filled');
      void elx.offsetWidth;
      elx.classList.add('ocr-filled');
    });
    if (n > 0) {
      saveReportDraft(form);
    }
    return n;
  }

  function applyReportOcrFields(raw) {
    var fields = collectReportOcrFields(raw);
    var keys = Object.keys(fields);
    if (!keys.length) {
      reportOcrMsg('사진에서 읽을 수 있는 내용을 찾지 못했어요. 밝고 또렷하게 다시 찍어 주세요.');
      return;
    }
    var form = $('#report-form');
    if (!form) return;
    var conflicts = [];
    keys.forEach(function (k) {
      var elx = form.elements[k];
      if (!elx || typeof elx.value !== 'string') return;
      var cur = String(elx.value || '').trim();
      if (!cur || cur === fields[k]) return;
      if (OCR_DATE_KEYS[k] && cur === reportOcrTodayVal(k)) return; // 아직 손대지 않은 오늘 날짜 기본값
      conflicts.push(k);
    });
    if (conflicts.length) {
      state.reportOcrPending = { fields: fields };
      var box = $('#report-ocr-choice'), txt = $('#report-ocr-choice-text');
      if (txt) {
        var names = conflicts.slice(0, 4).map(reportOcrLabel).join(', ') + (conflicts.length > 4 ? ' 등' : '');
        txt.textContent = '이미 적혀 있는 ' + conflicts.length + '칸(' + names + ')이 있어요. 빈 칸만 채울까요, 모두 새 내용으로 바꿀까요?';
      }
      if (box) box.hidden = false;
      reportOcrMsg('');
      return;
    }
    var n = fillReportOcr(fields, 'all');
    if (n > 0) reportOcrDone(n);
    else reportOcrMsg('이미 같은 내용이 들어 있어요.', true);
  }

  function resolveReportOcrChoice(mode) {
    var pend = state.reportOcrPending;
    state.reportOcrPending = null;
    var box = $('#report-ocr-choice');
    if (box) box.hidden = true;
    if (!pend) return;
    if (mode === 'cancel') { reportOcrMsg('자동 기입을 취소했어요.'); return; }
    if (state.tab !== 'report' || !$('#report-form')) return;
    var n = fillReportOcr(pend.fields, mode);
    if (n > 0) reportOcrDone(n);
    else reportOcrMsg(mode === 'empty' ? '채울 빈 칸이 없어요.' : '바꿀 내용이 없어요.', true);
  }

  function startReportOcr(file) {
    if (state.reportOcrRunning) return;
    if (!file || !/^image\//i.test(file.type || '')) {
      reportOcrMsg('사진 파일만 올릴 수 있어요.');
      return;
    }
    reportOcrMsg('');
    state.reportOcrPending = null;
    var box = $('#report-ocr-choice');
    if (box) box.hidden = true;
    setReportOcrBusy(true, '사진을 준비하는 중이에요...');
    var stillHere = function () { return state.tab === 'report' && !!$('#report-form'); };
    resizeReportImageForOcr(file).then(function (img) {
      if (!stillHere()) { state.reportOcrRunning = false; return null; }
      setReportOcrBusy(true, '손글씨를 읽는 중이에요...');
      return reportApi({ action: 'ocrReport', imageBase64: img.imageBase64, mimeType: img.mimeType }, OCR_TIMEOUT_MS);
    }).then(function (o) {
      var same = stillHere();
      if (same) setReportOcrBusy(false); else state.reportOcrRunning = false;
      if (!same || !o) return;
      applyReportOcrFields((o && o.fields) || {});
    }).catch(function (e) {
      var same = stillHere();
      if (same) setReportOcrBusy(false); else state.reportOcrRunning = false;
      if (!same) return;
      reportOcrMsg(reportOcrErrorText(e));
    });
  }

  /* fellowship-report Apps Script 백엔드 호출 (Supabase rpc 와 별개) */
  function reportApi(payload, timeoutMs) {
    if (!REPORT_API_URL) {
      return Promise.reject(new Error('서버 주소가 아직 연결되지 않았습니다.'));
    }
    var ctrl = ('AbortController' in window) ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, timeoutMs || 30000);
    var opts = {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow'
    };
    if (ctrl) opts.signal = ctrl.signal;
    return fetch(REPORT_API_URL, opts).then(function (r) {
      return r.text();
    }).then(function (txt) {
      clearTimeout(timer);
      var o;
      try { o = JSON.parse(txt); } catch (e) { throw new Error('서버 응답을 읽지 못했습니다.'); }
      if (o && o.ok === false) {
        var err = new Error(o.message || '요청을 처리하지 못했습니다.');
        err.payload = o;
        throw err;
      }
      return o;
    }, function (e) {
      clearTimeout(timer);
      throw e;
    });
  }

  /* ---------- 오리지날 「전도회 정기모임 보고서」 양식 (인쇄 · PDF) ---------- */
  // 원본 PDF(attachments/전도회 정기모임 보고서)와 같은 US Letter 한 장 양식입니다.
  // 제목·부제의 밑줄 칸은 값이 있으면 진하게 채우고, 비어 있으면 빈 밑줄로 남깁니다.
  function rpBlank(val, w) {
    var v = String(val == null ? '' : val).trim();
    if (v) return '<span class="rp-vfill" style="min-width:' + w + 'px">' + esc(v) + '</span>';
    return '<span class="rp-blank" style="min-width:' + w + 'px"></span>';
  }

  function rpOrgShort(v) {
    var s = String(v == null ? '' : v).trim();
    if (!s) return ORG_SHORT;
    return s.replace(/\s*전도회\s*$/, '') || ORG_SHORT;
  }

  function buildReportPrintHtml(d) {
    d = d || {};
    var cell = function (v) {
      var s = String(v == null ? '' : v);
      return s ? esc(s).replace(/\r?\n/g, '<br>') : '';
    };
    var rows =
      '<tr><th>사 회</th><td>' + cell(d.social) + '</td><th>기 도</th><td>' + cell(d.prayer) + '</td></tr>' +
      '<tr><th>말씀/설교자</th><td>' + cell(d.preacher) + '</td><th>모임장소</th><td>' + cell(d.place) + '</td></tr>' +
      '<tr><th>참석인원</th><td>' + cell(d.attendees) + '</td><th>다음모임</th><td>' + cell(d.nextMeeting) + '</td></tr>' +
      '<tr><th>회원동정</th><td colspan="3" class="tall">' + cell(d.memberNews) + '</td></tr>';

    return '<div class="rp-head"><h1>' + rpBlank(rpOrgShort(d.fellowship), 84) + ' 전도회 ' +
        rpBlank(d.month, 84) + ' 월 정기모임 보고서</h1></div>' +
      '<div class="rp-sub">' +
        '<div>' + rpBlank(d.month, 46) + '월 ' + rpBlank(d.day, 46) + '일 ' + rpBlank(d.year, 74) + '년</div>' +
        '<div class="rp-church">세리토스장로교회</div>' +
      '</div>' +
      '<table class="rp-table"><tbody>' + rows + '</tbody></table>' +
      '<div class="rp-box">' +
        '<div class="rp-sec"><b>사업계획:</b><div>' + cell(d.plan) + '</div></div>' +
        '<div class="rp-sec"><b>회계보고:</b><div>' + cell(d.finance) + '</div></div>' +
        '<div class="rp-sec"><b>기타사항:</b><div>' + cell(d.etc) + '</div></div>' +
      '</div>' +
      '<div class="rp-sign">' +
        '<div>회장: <span class="rp-signline">' + esc(d.chair || '') + '</span></div>' +
        '<div>서기: <span class="rp-signline">' + esc(d.secretary || '') + '</span></div>' +
      '</div>';
  }

  // 본문 세 칸이 한 장을 넘치면 13px에서 9.5px까지 글자를 줄여 맞춥니다.
  function fitReportPaper(host) {
    var paper = host.querySelector('.rp-paper');
    var box = paper && paper.querySelector('.rp-box');
    if (!box) return 13;
    var size = 13, guard = 0;
    // overflow:hidden 영역 안의 글이 잘렸는지는 Range 줄 상자로 재야 정확합니다.
    function secOverflow(sec) {
      var body = sec.querySelector('div');
      if (!body || !body.textContent.replace(/\s+/g, '')) return false;
      var range = document.createRange();
      range.selectNodeContents(body);
      var rects = range.getClientRects();
      if (!rects.length) return false;
      var limit = sec.getBoundingClientRect().bottom;
      return rects[rects.length - 1].bottom > limit + 0.5;
    }
    function over() {
      var secs = box.querySelectorAll('.rp-sec');
      for (var i = 0; i < secs.length; i++) { if (secOverflow(secs[i])) return true; }
      return false;
    }
    box.style.fontSize = size + 'px';
    while (over() && size > 9.5 && guard < 40) {
      size -= 0.5;
      box.style.fontSize = size + 'px';
      guard++;
    }
    paper.setAttribute('data-fit-size', String(size));
    return size;
  }

  function buildReportPrintHost(data) {
    var old = document.getElementById('print-root');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var host = document.createElement('div');
    host.id = 'print-root';
    host.className = 'is-stage';
    host.innerHTML = '<div class="rp-paper">' + buildReportPrintHtml(data) + '</div>';
    document.body.appendChild(host);
    fitReportPaper(host);
    return host;
  }

  function removeReportPrintHost(host) {
    if (host && host.parentNode) host.parentNode.removeChild(host);
  }

  function printReportData(data) {
    var host = buildReportPrintHost(data);
    var done = false;
    function cleanup() {
      if (done) return;
      done = true;
      document.removeEventListener('afterprint', cleanup);
      window.removeEventListener('afterprint', cleanup);
      setTimeout(function () {
        removeReportPrintHost(host);
        document.body.classList.remove('is-report-printing');
      }, 300);
    }
    document.addEventListener('afterprint', cleanup);
    window.addEventListener('afterprint', cleanup);
    document.body.classList.add('is-report-printing');
    try {
      window.print();
    } catch (e) {
      cleanup();
      toast('인쇄 창을 열지 못했습니다. [복사]로 내용을 옮겨 주세요.', true);
      return;
    }
    setTimeout(cleanup, 60000);
  }

  function readReportForm(form) {
    var out = {};
    var keys = ['fellowship', 'month', 'day', 'year', 'chair', 'secretary', 'author'];
    REPORT_FIELDS.concat(REPORT_BLOCKS).forEach(function (f) { keys.push(f.k); });
    keys.forEach(function (k) {
      var f = form.elements[k];
      out[k] = f && typeof f.value === 'string' ? f.value.trim() : '';
    });
    return out;
  }

  /* 보고서 복사 · 인쇄 · PDF */
  function reportPlainText(item) {
    var d = item.data || {};
    var lines = [];
    var month = d.month ? d.month + '월 ' : '';
    lines.push((d.fellowship || ROOM_NAME) + ' ' + month + '정기모임 보고서');
    lines.push([d.month ? d.month + '월' : '', d.day ? d.day + '일' : '', d.year ? d.year + '년' : ''].filter(Boolean).join(' ') + '    세리토스장로교회');
    lines.push('');
    REPORT_FIELDS.forEach(function (f) {
      lines.push(f.label + ': ' + (d[f.k] || ''));
    });
    REPORT_BLOCKS.forEach(function (b) {
      lines.push('');
      lines.push(b.label + ': ' + (d[b.k] || ''));
    });
    lines.push('');
    lines.push('회장: ' + (d.chair || ''));
    lines.push('서기: ' + (d.secretary || ''));
    return lines.join('\n');
  }

  function copyText(text, okMsg) {
    var done = function () { toast(okMsg || '복사했습니다.'); };
    var fail = function () { toast('복사하지 못했습니다. 내용을 길게 눌러 선택해 주세요.', true); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { legacyCopy(text) ? done() : fail(); });
      return;
    }
    legacyCopy(text) ? done() : fail();
  }

  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function isStandaloneApp() {
    try {
      if (window.navigator && window.navigator.standalone === true) return true;
      if (window.matchMedia) {
        var qs = ['(display-mode: standalone)', '(display-mode: fullscreen)', '(display-mode: minimal-ui)'];
        for (var i = 0; i < qs.length; i++) {
          try { if (window.matchMedia(qs[i]).matches) return true; } catch (e) {}
        }
      }
      var ua = navigator.userAgent || '';
      if (/KAKAOTALK|NAVER|FBAN|FBAV|Instagram|Line\//i.test(ua)) return true;
    } catch (e) {}
    return false;
  }

  var PDF_LIBS = {};
  function pdfLoadScript(key, url) {
    if (PDF_LIBS[key]) return PDF_LIBS[key];
    PDF_LIBS[key] = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = url; s.async = true;
      s.onload = function () { resolve(true); };
      s.onerror = function () { delete PDF_LIBS[key]; reject(new Error('PDF 도구를 불러오지 못했습니다.')); };
      document.head.appendChild(s);
    });
    return PDF_LIBS[key];
  }

  function ensurePdfLibs() {
    var jobs = [];
    if (!window.html2canvas) jobs.push(pdfLoadScript('h2c', '../teaching/vendor/html2canvas.min.js?v=1.4.1'));
    if (!(window.jspdf && window.jspdf.jsPDF)) jobs.push(pdfLoadScript('jspdf', '../teaching/vendor/jspdf.umd.min.js?v=2.5.2'));
    return Promise.all(jobs).then(function () {
      if (!window.html2canvas || !(window.jspdf && window.jspdf.jsPDF)) throw new Error('PDF 도구를 불러오지 못했습니다.');
    });
  }

  function openPdfReady(blob, name) {
    if (state.pdfUrl) { try { URL.revokeObjectURL(state.pdfUrl); } catch (e) {} }
    state.pdfUrl = URL.createObjectURL(blob);
    openSheet('PDF가 준비되었습니다',
      '<p class="hint" style="margin:0 0 12px">아래 버튼을 누르면 PDF를 열어 저장하거나 공유할 수 있습니다.</p>' +
      '<div class="sheet-actions" style="flex-wrap:wrap">' +
      '<a class="btn btn-primary" href="' + state.pdfUrl + '" download="' + esc(name) + '" target="_blank" rel="noopener" style="text-align:center;text-decoration:none;flex:1 1 100%">PDF 열기 / 저장</a>' +
      '<button type="button" class="btn btn-ghost" data-close>닫기</button></div>', true);
  }

  // 홈 화면 앱(PWA)·인앱 브라우저에서는 window.print()가 막히므로 US Letter PDF를 직접 만든다.
  function reportPdfName(d) {
    var mm = String((d && d.month) || '').trim();
    mm = mm ? ('0' + mm).slice(-2) : '';
    return rpOrgShort(d && d.fellowship) + '전도회_' + String((d && d.year) || '') + mm + '_정기모임_보고서.pdf';
  }

  function exportReportPdfData(data) {
    var host = buildReportPrintHost(data);
    toast('PDF를 만드는 중…');
    ensurePdfLibs().then(function () {
      var paper = host.querySelector('.rp-paper');
      return window.html2canvas(paper, {
        scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false,
        width: 816, height: 1056, windowWidth: 1024, windowHeight: 1300,
        scrollX: 0, scrollY: 0
      });
    }).then(function (canvas) {
      var JsPDF = window.jspdf.jsPDF;
      var pdf = new JsPDF({ unit: 'mm', format: 'letter', orientation: 'portrait', compress: true });
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, 215.9, 279.4, 'rep', 'FAST');
      openPdfReady(pdf.output('blob'), reportPdfName(data));
    }).catch(function (e) {
      toast((e && e.message) || 'PDF를 만들지 못했습니다.', true);
    }).then(function () {
      removeReportPrintHost(host);
    });
  }

  /* ---------- 📖 매일성경 ---------- */
  function kstToday() {
    try {
      var parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit'
      }).formatToParts(new Date());
      var p = {};
      parts.forEach(function (x) { p[x.type] = x.value; });
      if (p.year && p.month && p.day) return p.year + '-' + p.month + '-' + p.day;
    } catch (e) {}
    return todayISO();
  }

  function normName(v) {
    return String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  }

  function shiftISO(iso, months) {
    var p = String(iso || '').split('-');
    if (p.length !== 3) return iso;
    var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    d.setUTCMonth(d.getUTCMonth() + months);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }

  function bibleSince() {
    var t = kstToday();
    if (state.bible.since === 'month') return t.slice(0, 8) + '01';
    if (state.bible.since === 'half') return shiftISO(t, -6);
    if (state.bible.since === 'year') return shiftISO(t, -12);
    return null;
  }

  function bibleFilterLabel() {
    var f = BIBLE_FILTERS.filter(function (x) { return x.id === state.bible.since; })[0];
    return f ? f.label : '이번 달';
  }

  function loadBibleWord() {
    if (state.bible.word !== null) return;
    state.bible.word = false;
    fetch(WORD_PATH + 'data.json', { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('no data');
      return r.json();
    }).then(function (d) {
      var days = (d && d.days) || [];
      var today = kstToday();
      var pick = null;
      days.forEach(function (x) {
        if (!x || !x.date) return;
        if (x.date === today) pick = x;
      });
      if (!pick) {
        days.forEach(function (x) {
          if (!x || !x.date) return;
          if (x.date <= today && (!pick || x.date > pick.date)) pick = x;
        });
      }
      state.bible.word = pick || false;
      renderBibleWord();
    }, function () {
      state.bible.word = false;
      renderBibleWord();
    });
  }

  function bibleWordHtml() {
    var today = kstToday();
    var w = state.bible.word || null;
    var label = w && w.label ? w.label : fmtDateOnly(today);
    var passage = w && w.passage ? w.passage : '';
    var target = w && w.date ? w.date : today;
    return '<span class="badge">오늘의 매일성경</span>' +
      '<h2 class="word-title">' + esc(label) + '</h2>' +
      (passage ? '<p class="word-passage">' + esc(passage) + '</p>' : '') +
      '<p class="word-hint">본문 낭독과 묵상 팟캐스트를 바로 열 수 있습니다.</p>' +
      '<a class="btn btn-block word-btn" href="' + WORD_PATH + '#' + esc(target) + '" target="_blank" rel="noopener">📖 오늘의 매일성경 열기</a>';
  }

  function renderBibleWord() {
    var box = $('#bible-word');
    if (!box) return;
    box.innerHTML = bibleWordHtml();
  }

  function loadBibleBoard(spin) {
    var body = $('#bible-board-body');
    if (body && spin) body.innerHTML = '<div class="loading"><div class="spinner"></div></div>';
    return rpc('get_fellowship_bible_board', { p_room: BIBLE_ROOM, p_since_date: bibleSince() })
      .then(function (rows) {
        state.bible.board = rows || [];
        renderBibleBoard();
        updateBibleStatus();
      }, function (e) {
        state.bible.board = null;
        var b = $('#bible-board-body');
        if (b) b.innerHTML = '<p class="hint">순위를 불러오지 못했습니다. 잠시 뒤 새로고침해 주세요.</p>';
        handleError(e, '순위를 불러오지 못했습니다.');
      });
  }

  function loadBibleNames() {
    if (state.bible.names !== null) return;
    state.bible.names = [];
    rpc('get_fellowship_bible_board', { p_room: BIBLE_ROOM, p_since_date: null }).then(function (rows) {
      state.bible.names = (rows || []).map(function (r) { return r.member_name; });
      var dl = $('#bible-names');
      if (dl) dl.innerHTML = state.bible.names.map(function (n) { return '<option value="' + esc(n) + '">'; }).join('');
    }, function () {});
  }

  function myBibleRow() {
    var me = normName(state.author);
    if (!me) return null;
    var rows = state.bible.board || [];
    for (var i = 0; i < rows.length; i++) {
      if (normName(rows[i].member_name) === me) return rows[i];
    }
    return null;
  }

  function bibleCheckedToday(row) {
    return !!row && String(row.last_date || '') >= kstToday();
  }

  function renderBibleBoard() {
    var body = $('#bible-board-body');
    if (!body) return;
    var rows = state.bible.board;
    if (!rows) return;
    if (!rows.length) {
      body.innerHTML = '<div class="empty"><strong>아직 기록이 없습니다</strong>오늘 말씀을 들은 뒤 첫 번째로 체크해 보세요.</div>';
      return;
    }

    var today = kstToday();
    var todayCount = 0;
    var rank = 0, prev = -1;
    var html = '<table class="rank"><thead><tr><th class="rk">순위</th><th class="nm">이름</th>' +
      '<th class="ct">횟수</th><th class="dt">최근</th>' +
      (isAdmin() ? '<th class="dl"></th>' : '') + '</tr></thead><tbody>';

    rows.forEach(function (r, i) {
      var n = Number(r.listen_count || 0);
      if (n !== prev) { rank = i + 1; prev = n; }
      if (String(r.last_date || '') >= today) todayCount++;
      var medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : '';
      var mine = normName(r.member_name) === normName(state.author) && normName(state.author);
      html += '<tr' + (mine ? ' class="is-me"' : '') + '>' +
        '<td class="rk">' + (medal || rank) + '</td>' +
        '<td class="nm">' + esc(r.member_name) + '</td>' +
        '<td class="ct"><b>' + n + '</b>회</td>' +
        '<td class="dt">' + fmtDateOnly(r.last_date) + '</td>' +
        (isAdmin() ? '<td class="dl"><button type="button" class="rank-del" data-act="del-bible" data-name="' + esc(r.member_name) + '" title="관리자 기록 삭제">✕</button></td>' : '') +
        '</tr>';
    });
    html += '</tbody></table>';

    var top = rows[0];
    var summary = (state.bible.since === 'all' ? '전체 누적' : bibleFilterLabel()) +
      ' 1위 <b>' + esc(top.member_name) + '</b> · ' + Number(top.listen_count || 0) + '회';
    body.innerHTML = '<p class="prize">🏆 ' + summary + '</p>' + html +
      '<p class="today-line">오늘 <b>' + todayCount + '</b>명이 함께 말씀을 들었습니다.</p>';
  }

  function updateBibleStatus() {
    var box = $('#bible-status');
    if (!box) return;
    var me = normName(state.author);
    if (!me) {
      box.innerHTML = '<span class="hint">이름을 적으면 오늘 체크 여부가 표시됩니다.</span>';
      return;
    }
    var row = myBibleRow();
    if (bibleCheckedToday(row)) {
      box.innerHTML = '<span class="ok-line">✅ 오늘 완료! <b>' + esc(me) + '</b>님 · ' +
        bibleFilterLabel() + ' <b>' + Number(row.listen_count || 0) + '</b>회</span>';
    } else {
      box.innerHTML = '<span class="hint">' + esc(me) + '님은 아직 오늘 기록이 없습니다. 아래 버튼을 눌러 주세요.</span>';
    }
  }

  function renderBible() {
    var nameVal = state.author || storeGet(LISTEN_NAME_KEY) || '';
    var filters = BIBLE_FILTERS.map(function (f) {
      return '<button type="button" class="filter' + (f.id === state.bible.since ? ' is-on' : '') +
        '" data-act="bible-since" data-since="' + f.id + '">' + f.label + '</button>';
    }).join('');

    return '<section class="card word-card" id="bible-word">' + bibleWordHtml() + '</section>' +

      '<section class="card checkin">' +
      '<h2>오늘 말씀 들었어요</h2>' +
      '<p class="hint">매일성경 팟캐스트를 들은 뒤 눌러 주세요. 하루에 한 번 기록됩니다.</p>' +
      '<form id="bible-form">' +
      '<input class="bible-name" name="name" list="bible-names" placeholder="이름" maxlength="20" autocomplete="name" value="' + esc(nameVal) + '">' +
      '<datalist id="bible-names">' + ((state.bible.names || []).map(function (n) { return '<option value="' + esc(n) + '">'; }).join('')) + '</datalist>' +
      '<button type="submit" class="btn btn-primary btn-block">오늘 말씀 들었어요 ✅</button>' +
      '</form>' +
      '<p class="status-line" id="bible-status"></p>' +
      '<p class="hint kst-note">체크 날짜는 한국 시간(서울) 기준입니다.</p>' +
      '</section>' +

      '<section class="card board">' +
      '<div class="board-head"><h2>누적 청취 순위</h2><span class="hint">서로 격려하는 공개 순위</span></div>' +
      '<p class="hint">기간을 골라 순위를 볼 수 있습니다. 1·2·3등에게는 메달이 붙습니다.</p>' +
      '<div class="filters">' + filters + '</div>' +
      '<div id="bible-board-body"><div class="loading"><div class="spinner"></div></div></div>' +
      (isAdmin()
        ? '<div class="admin-line"><span class="badge ok">🔓 관리자 모드 — 기록 정리 가능</span><button type="button" class="link-btn" data-act="bible-lock">관리자 나가기</button></div>'
        : '') +
      '</section>';
  }

  function submitBibleCheck(form) {
    var name = normName(form.name.value);
    if (!name) { form.name.focus(); toast('이름을 먼저 적어 주세요.', true); return; }
    var btn = form.querySelector('button[type=submit]');
    var label = btn.textContent;
    btn.disabled = true; btn.textContent = '기록하는 중…';
    rpc('checkin_fellowship_bible', {
      p_room: BIBLE_ROOM, p_member_name: name, p_listen_date: kstToday()
    }).then(function (r) {
      btn.disabled = false; btn.textContent = label;
      form.name.value = (r && r.member_name) || name;
      if (r && r.already) toast('오늘은 이미 체크되어 있습니다. 내일 또 들려 주세요!');
      else toast('오늘 말씀 들은 것 기록했습니다. 감사합니다!');
      state.author = (r && r.member_name) || name;
      storeSet(AUTHOR_KEY, state.author);
      storeSet(LISTEN_NAME_KEY, state.author);
      loadBibleBoard(false);
      state.bible.names = null;
      loadBibleNames();
    }, function (e) {
      btn.disabled = false; btn.textContent = label;
      handleError(e, '기록하지 못했습니다.');
    });
  }

  /* ---------- 시트 ---------- */
  function openSheet(title, inner, above) {
    el.sheet.classList.toggle('is-top', !!above);
    el.sheetCard.innerHTML = '<div class="sheet-head"><h2>' + esc(title) + '</h2>' +
      '<button type="button" class="sheet-close" aria-label="닫기" data-close>✕</button></div>' + inner;
    el.sheet.hidden = false;
    document.body.style.overflow = 'hidden';
    var first = el.sheetCard.querySelector('input,textarea');
    if (first && window.innerWidth > 640) setTimeout(function () { first.focus(); }, 60);
  }
  function closeSheet() {
    el.sheet.hidden = true;
    el.sheet.classList.remove('is-top');
    el.sheetCard.innerHTML = '';
    document.body.style.overflow = (el.lightbox && !el.lightbox.hidden) ? 'hidden' : '';
  }

  function authorField() {
    return '<div class="field"><input name="author" placeholder="작성자 이름" maxlength="30" value="' + esc(state.author) + '"></div>';
  }
  function rememberAuthor(v) {
    state.author = (v || '').trim();
    if (state.author) storeSet(AUTHOR_KEY, state.author);
  }

  function openNoticeForm() {
    openSheet('공지 쓰기',
      '<form id="notice-form">' +
      '<div class="field"><input name="title" placeholder="제목" maxlength="120" required></div>' +
      '<div class="field"><textarea name="body" placeholder="내용을 적어 주세요." maxlength="6000"></textarea></div>' +
      authorField() +
      '<label class="check"><input type="checkbox" name="pinned"> 위에 고정하기</label>' +
      '<div class="sheet-actions"><button type="button" class="btn btn-ghost" data-close>취소</button>' +
      '<button type="submit" class="btn btn-primary">올리기</button></div></form>');

    $('#notice-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var f = ev.target;
      var btn = f.querySelector('button[type=submit]');
      btn.disabled = true; btn.textContent = '올리는 중…';
      rememberAuthor(f.author.value);
      rpc('add_notice', {
        p_room: ROOM, p_code: state.code,
        p_title: f.title.value.trim(), p_body: f.body.value,
        p_author: f.author.value.trim(), p_pinned: f.pinned.checked
      }).then(function () {
        closeSheet(); toast('공지를 올렸습니다.'); loadData(false);
      }, function (e) {
        btn.disabled = false; btn.textContent = '올리기';
        handleError(e, '공지를 올리지 못했습니다.');
      });
    });
  }

  function openPrayerForm() {
    openSheet('기도제목 나누기',
      '<form id="prayer-form">' +
      '<div class="field"><textarea name="body" placeholder="기도제목을 적어 주세요." maxlength="2000" required></textarea></div>' +
      authorField() +
      '<div class="sheet-actions"><button type="button" class="btn btn-ghost" data-close>취소</button>' +
      '<button type="submit" class="btn btn-primary">올리기</button></div></form>');

    $('#prayer-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var f = ev.target;
      var btn = f.querySelector('button[type=submit]');
      btn.disabled = true; btn.textContent = '올리는 중…';
      rememberAuthor(f.author.value);
      rpc('add_prayer', { p_room: ROOM, p_code: state.code, p_author: f.author.value.trim(), p_body: f.body.value.trim() })
        .then(function () { closeSheet(); toast('기도제목을 나눴습니다.'); loadData(false); },
          function (e) { btn.disabled = false; btn.textContent = '올리기'; handleError(e, '기도제목을 올리지 못했습니다.'); });
    });
  }

  function openEventForm() {
    openSheet('일정 등록',
      '<form id="event-form">' +
      '<div class="field"><input name="title" placeholder="일정 이름 (예: 12월 전도회 모임)" maxlength="120" required></div>' +
      '<div class="field"><input name="when" type="datetime-local" value="' + localInputNow() + '" required></div>' +
      '<div class="field"><input name="place" placeholder="장소" maxlength="120"></div>' +
      '<div class="field"><textarea name="memo" placeholder="메모 (준비물·안내 등)" maxlength="1500" style="min-height:70px"></textarea></div>' +
      authorField() +
      '<div class="sheet-actions"><button type="button" class="btn btn-ghost" data-close>취소</button>' +
      '<button type="submit" class="btn btn-primary">등록</button></div></form>');

    $('#event-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var f = ev.target;
      var btn = f.querySelector('button[type=submit]');
      if (!f.when.value) { toast('날짜와 시간을 골라 주세요.', true); return; }
      btn.disabled = true; btn.textContent = '등록 중…';
      rememberAuthor(f.author.value);
      var iso = new Date(f.when.value).toISOString();
      rpc('add_event', {
        p_room: ROOM, p_code: state.code, p_title: f.title.value.trim(), p_event_at: iso,
        p_place: f.place.value.trim(), p_memo: f.memo.value, p_author: f.author.value.trim()
      }).then(function () { closeSheet(); toast('일정을 등록했습니다.'); loadData(false); },
        function (e) { btn.disabled = false; btn.textContent = '등록'; handleError(e, '일정을 등록하지 못했습니다.'); });
    });
  }

  function openSessionForm() {
    var defName = (new Date().getMonth() + 1) + '월 전도회 월례회';
    openSheet('출석 명단 만들기',
      '<form id="session-form">' +
      '<div class="field"><input name="name" type="text" inputmode="text" placeholder="모임 이름 (예: ' + esc(defName) + ')" maxlength="60" value="' + esc(defName) + '" required></div>' +
      '<div class="field"><input name="date" type="date" value="' + todayISO() + '" required></div>' +
      '<p class="hint" style="font-size:13px;color:#6b7488;margin:0 0 12px">만든 뒤 이름을 눌러 한 분씩 출석 체크하거나, 카드의 📷 QR코드를 현장에 띄워 주세요.</p>' +
      '<div class="sheet-actions"><button type="button" class="btn btn-ghost" data-close>취소</button>' +
      '<button type="submit" class="btn btn-primary">만들기</button></div></form>');

    $('#session-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var f = ev.target;
      var btn = f.querySelector('button[type=submit]');
      btn.disabled = true; btn.textContent = '만드는 중…';
      rpc('create_attendance_session', {
        p_room: ROOM, p_code: state.code, p_meeting_name: f.name.value.trim(), p_meeting_date: f.date.value
      }).then(function () { closeSheet(); toast('출석 명단을 만들었습니다.'); loadData(false); },
        function (e) { btn.disabled = false; btn.textContent = '만들기'; handleError(e, '명단을 만들지 못했습니다.'); });
    });
  }

  function openPhotoForm() {
    openSheet('사진 올리기',
      '<form id="photo-form">' +
      '<button type="button" class="file-pick" id="file-pick"><strong id="pick-title">사진 선택</strong>아이폰·아이패드는 사진 앨범에서 고르실 수 있습니다.</button>' +
      '<input type="file" accept="image/*" multiple hidden id="photo-input">' +
      '<div class="field"><input name="caption" placeholder="사진 설명 (선택)" maxlength="200"></div>' +
      authorField() +
      '<div class="sheet-actions"><button type="button" class="btn btn-ghost" data-close>취소</button>' +
      '<button type="submit" class="btn btn-primary">올리기</button></div></form>');

    var pick = $('#file-pick');
    var input = $('#photo-input');
    pick.addEventListener('click', function () { input.click(); });
    input.addEventListener('change', function () {
      var n = input.files ? input.files.length : 0;
      pick.classList.toggle('has-file', n > 0);
      $('#pick-title').textContent = n ? (n + '장 선택됨') : '사진 선택';
    });

    $('#photo-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var f = ev.target;
      var files = input.files ? Array.prototype.slice.call(input.files) : [];
      if (!files.length) { toast('올릴 사진을 먼저 선택해 주세요.', true); return; }
      var btn = f.querySelector('button[type=submit]');
      btn.disabled = true;
      rememberAuthor(f.author.value);
      var caption = f.caption.value.trim();
      var author = f.author.value.trim();
      var idx = 0;
      var failed = 0;
      var lastErr = '';

      function next() {
        if (idx >= files.length) {
          closeSheet();
          if (failed) toast(failed + '장은 올리지 못했습니다.' + (lastErr ? ' ' + lastErr : ''), true);
          else toast(files.length + '장의 사진을 올렸습니다.');
          loadData(false);
          return;
        }
        var i = idx++;
        btn.textContent = '올리는 중… (' + (i + 1) + '/' + files.length + ')';
        uploadPhoto(files[i], caption, author).then(next, function (e) {
          failed++;
          lastErr = (e && e.message) ? e.message : '';
          next();
        });
      }
      next();
    });
  }

  /* ---------- 사진 변환 공통: 브라우저가 못 읽는 HEIC/HEIF는 heic2any로 JPEG 변환 ---------- */
  // 아이폰 원본 .heic는 Chrome·Edge·Firefox가 <img>로 읽지 못합니다. 예전처럼 원본 .heic를 그대로 올리면
  // 다른 사람 화면에서 사진이 사라지므로, 브라우저가 바로 못 읽으면 heic2any(CDN, 필요할 때만 로드)로
  // JPEG 변환을 시도하고, 그것도 안 되면 원본을 올리지 않고 업로드를 멈추며 안내합니다.
  var HEIC2ANY_URLS = [
    'https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js',
    'https://unpkg.com/heic2any@0.0.4/dist/heic2any.min.js'
  ];
  var HEIC2ANY_TIMEOUT_MS = 20000;
  var heic2anyLoader = null;
  var UNSUPPORTED_PHOTO_MSG = '이 사진은 열 수 없어요. JPG/PNG 사진으로 올려 주세요.';
  var HEIC_FAIL_MSG = 'HEIC 사진은 이 브라우저에서 자동으로 바꾸지 못했어요. JPG/PNG로 바꾼 뒤 올려 주세요.';

  function isHeicLike(file) {
    if (!file) return false;
    var n = String(file.name || '').toLowerCase();
    var t = String(file.type || '').toLowerCase();
    return /\.(heic|heif)$/.test(n) || t === 'image/heic' || t === 'image/heif' ||
      t === 'image/heic-sequence' || t === 'image/heif-sequence';
  }

  function loadHeic2Any() {
    if (window.heic2any) return Promise.resolve(window.heic2any);
    if (heic2anyLoader) return heic2anyLoader;
    heic2anyLoader = new Promise(function (resolve, reject) {
      var idx = 0;
      function tryNext() {
        if (window.heic2any) { resolve(window.heic2any); return; }
        if (idx >= HEIC2ANY_URLS.length) { heic2anyLoader = null; reject(new Error('heic2any_load_failed')); return; }
        var s = document.createElement('script');
        s.src = HEIC2ANY_URLS[idx++];
        s.async = true;
        s.onload = function () {
          if (window.heic2any) resolve(window.heic2any); else tryNext();
        };
        s.onerror = function () { if (s.parentNode) s.parentNode.removeChild(s); tryNext(); };
        document.head.appendChild(s);
      }
      tryNext();
    });
    return heic2anyLoader;
  }

  function convertHeicToJpeg(file) {
    return loadHeic2Any().then(function (heic2any) {
      return new Promise(function (resolve, reject) {
        var timer = setTimeout(function () { reject(new Error('heic_convert_timeout')); }, HEIC2ANY_TIMEOUT_MS);
        Promise.resolve().then(function () {
          return heic2any({ blob: file, toType: 'image/jpeg', quality: 0.9 });
        }).then(function (out) {
          clearTimeout(timer);
          var blob = Array.isArray(out) ? out[0] : out;
          if (!blob || !blob.size) { reject(new Error('heic_convert_failed')); return; }
          resolve(blob);
        }, function (e) { clearTimeout(timer); reject(e); });
      });
    });
  }

  // file을 <img>로 엽니다. 브라우저가 바로 못 읽으면 heic2any로 JPEG로 바꿔 다시 엽니다.
  // 끝내 못 읽으면 원본(.heic)을 그대로 올리지 않도록 오류로 끝냅니다.
  function loadPhotoImage(file) {
    return new Promise(function (resolve, reject) {
      function attempt(blob, converted) {
        var url;
        try { url = URL.createObjectURL(blob); } catch (e) { reject(new Error(UNSUPPORTED_PHOTO_MSG)); return; }
        var img = new Image();
        img.onload = function () { resolve({ img: img, blob: blob, url: url, converted: converted }); };
        img.onerror = function () {
          URL.revokeObjectURL(url);
          if (converted) { reject(new Error(HEIC_FAIL_MSG)); return; }
          convertHeicToJpeg(file).then(function (jpg) {
            attempt(jpg, true);
          }, function () {
            reject(new Error(isHeicLike(file) || String(file.type || '').toLowerCase().indexOf('hei') >= 0 ? HEIC_FAIL_MSG : UNSUPPORTED_PHOTO_MSG));
          });
        };
        img.src = url;
      }
      attempt(file, false);
    });
  }

  function compressImage(file, maxSide, quality) {
    return loadPhotoImage(file).then(function (loaded) {
      var img = loaded.img, url = loaded.url;
      return new Promise(function (resolve, reject) {
        try {
          var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
          if (!w || !h) { URL.revokeObjectURL(url); reject(new Error(UNSUPPORTED_PHOTO_MSG)); return; }
          var scale = Math.min(1, maxSide / Math.max(w, h));
          var cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
          var cv = document.createElement('canvas');
          cv.width = cw; cv.height = ch;
          var ctx = cv.getContext('2d');
          ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, cw, ch);
          ctx.drawImage(img, 0, 0, cw, ch);
          cv.toBlob(function (blob) {
            URL.revokeObjectURL(url);
            if (!blob) { reject(new Error('사진을 JPG로 바꾸지 못했어요. 다른 사진으로 다시 시도해 주세요.')); return; }
            if (!loaded.converted && blob.size >= file.size && file.type && /^image\//.test(file.type)) {
              // 브라우저가 원본을 그대로 읽은 보통 사진(JPG·PNG 등)이고 JPEG로 바꾼 것이 더 크면 원본 그대로
              var ext = (String(file.name || '').split('.').pop() || 'jpg').toLowerCase();
              if (ext === 'jpeg') ext = 'jpg';
              if (!ext || ext.length > 5) ext = 'jpg';
              resolve({ blob: file, type: file.type, ext: ext });
              return;
            }
            resolve({ blob: blob, type: 'image/jpeg', ext: 'jpg' });
          }, 'image/jpeg', quality);
        } catch (e) {
          URL.revokeObjectURL(url);
          reject(new Error('사진을 JPG로 바꾸지 못했어요. 다른 사진으로 다시 시도해 주세요.'));
        }
      });
    });
  }

  function uploadPhoto(file, caption, author) {
    return compressImage(file, 1600, 0.82).then(function (out) {
      var path = ROOM + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + out.ext;
      return fetch(SB_URL + '/storage/v1/object/' + BUCKET + '/' + path, {
        method: 'POST',
        headers: {
          'apikey': SB_KEY,
          'Authorization': 'Bearer ' + SB_KEY,
          'Content-Type': out.type,
          'cache-control': '3600',
          'x-upsert': 'false'
        },
        body: out.blob
      }).then(function (res) {
        if (!res.ok) throw new Error('사진을 올리지 못했습니다. (' + res.status + ')');
        return rpc('add_photo', { p_room: ROOM, p_code: state.code, p_path: path, p_caption: caption, p_author: author });
      });
    });
  }

  /* ---------- 👤 회원 프로필 사진 올리기 · 바꾸기 · 삭제 ---------- */
  // 얼굴 사진은 가운데를 정사각형으로 잘라 480px JPEG로 줄여서 올립니다.
  // 아이폰 HEIC는 브라우저가 못 읽으면 heic2any로 JPEG로 바꾼 뒤 줄이고, 바꾸지 못하면 원본 .heic를 올리지 않고 멈춥니다.
  function compressAvatar(file) {
    return loadPhotoImage(file).then(function (loaded) {
      var img = loaded.img, url = loaded.url;
      return new Promise(function (resolve, reject) {
        try {
          var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
          if (!w || !h) { URL.revokeObjectURL(url); reject(new Error(UNSUPPORTED_PHOTO_MSG)); return; }
          var side = Math.min(w, h);
          var size = Math.min(PROFILE_MAX_SIDE, side);
          var cv = document.createElement('canvas');
          cv.width = size; cv.height = size;
          var ctx = cv.getContext('2d');
          ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, size, size);
          ctx.imageSmoothingEnabled = true;
          if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, size, size);
          cv.toBlob(function (blob) {
            URL.revokeObjectURL(url);
            if (!blob) { reject(new Error('사진을 JPG로 바꾸지 못했어요. 다른 사진으로 다시 시도해 주세요.')); return; }
            resolve({ blob: blob, type: 'image/jpeg', ext: 'jpg' });
          }, 'image/jpeg', 0.86);
        } catch (e) {
          URL.revokeObjectURL(url);
          reject(new Error('사진을 JPG로 바꾸지 못했어요. 다른 사진으로 다시 시도해 주세요.'));
        }
      });
    });
  }

  function uploadProfilePhoto(file, name, byName) {
    var person = normName(name);
    return compressAvatar(file).then(function (out) {
      // 기존 모임 사진과 같은 깊이(ROOM/파일)에 두어 저장소 정책을 그대로 따릅니다.
      var path = ROOM + '/profile-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + out.ext;
      return fetch(SB_URL + '/storage/v1/object/' + BUCKET + '/' + path, {
        method: 'POST',
        headers: {
          'apikey': SB_KEY,
          'Authorization': 'Bearer ' + SB_KEY,
          'Content-Type': out.type,
          'cache-control': '3600',
          'x-upsert': 'false'
        },
        body: out.blob
      }).then(function (res) {
        if (!res.ok) throw new Error('사진을 올리지 못했습니다. (' + res.status + ')');
        var rec = { name: person, path: path, by: normName(byName || ''), at: new Date().toISOString() };
        return rpc('add_notice', {
          p_room: ROOM, p_code: state.code, p_title: PROFILE_NOTICE_TAG,
          p_body: JSON.stringify(rec), p_author: rec.by || ROOM_NAME, p_pinned: false
        }).then(function () {
          if (!state.data) state.data = {};
          if (!Array.isArray(state.data.notices)) state.data.notices = [];
          state.data.notices.unshift({
            id: 'local-' + Date.now(), title: PROFILE_NOTICE_TAG, body: JSON.stringify(rec),
            author: rec.by || ROOM_NAME, created_at: rec.at, pinned: false
          });
          return rec;
        });
      });
    });
  }

  function openProfileForm(name) {
    var roster = rosterFromData();
    var fixed = !!normName(name);
    var saved = storeGet(PROFILE_NAME_KEY) || state.author || '';
    if (!fixed && saved) {
      var hit = roster.filter(function (n) { return nameKey(n) === nameKey(saved); })[0];
      saved = hit || '';
    }
    var curName = fixed ? normName(name) : saved;
    var cur = curName ? profileOf(curName) : null;
    var prev = cur ? prevProfilePhoto(curName) : null;
    var namesList = roster.map(function (n) { return '<option value="' + esc(n) + '"></option>'; }).join('');

    var whoHtml = fixed
      ? '<div class="profile-who">' +
        '<div><strong>' + esc(normName(name)) + '</strong><span>' + (cur ? '지금 사진이 있어요. 새 사진으로 바꾸거나 되돌릴 수 있습니다.' : '아직 사진이 없습니다. 사진을 올려 주세요.') + '</span></div></div>'
      : '<div class="field"><label class="field-label" for="profile-person">내 이름</label>' +
        '<input id="profile-person" name="person" list="profile-names" value="' + esc(saved) + '" placeholder="회원 명부에 있는 내 이름 (예: 홍길동 권사)" maxlength="30" autocomplete="name" required>' +
        '<datalist id="profile-names">' + namesList + '</datalist>' +
        '<p class="hint" style="margin:6px 0 0">회원 명부에 보이는 이름을 그대로 적어 주세요. 예: 홍길동 권사</p></div>';

    var undoBtns = '';
    if (cur && curName) {
      if (prev) {
        undoBtns += '<button type="button" class="profile-undo" id="profile-revert-prev">↩️ 이전 사진으로 되돌리기</button>';
      }
      undoBtns += '<button type="button" class="profile-undo is-remove" id="profile-revert-remove">↩️ 올린 사진 빼기 (되돌리기)</button>';
    }

    openSheet(fixed ? normName(name) + ' 사진' : '📷 내 사진 올리기',
      '<form id="profile-form">' + whoHtml +
      '<div class="profile-preview" id="profile-preview">' + avatarHtml(curName || '', 'avatar-lg') + '</div>' +
      '<button type="button" class="file-pick" id="profile-pick"><strong id="profile-pick-title">사진 선택</strong>아이폰·아이패드는 사진 앨범이나 카메라로 고르실 수 있습니다.</button>' +
      '<input type="file" accept="image/*" hidden id="profile-input">' +
      '<p class="hint" style="margin:0 0 10px">얼굴이 잘 나온 사진을 골라 주세요. 올리면 보기 좋게 동그랗게 자동으로 줄여 저장합니다.</p>' +
      '<div class="sheet-actions"><button type="button" class="btn btn-ghost" data-close>취소</button>' +
      '<button type="submit" class="btn btn-primary">' + (cur ? '사진 바꾸기' : '사진 올리기') + '</button></div>' +
      undoBtns +
      (fixed && cur && isAdmin() ? '<button type="button" class="profile-del" id="profile-del">🗑️ 이 회원의 사진 완전 삭제 (관리자)</button>' : '') +
      '</form>', true);

    var pick = $('#profile-pick');
    var input = $('#profile-input');
    var preview = $('#profile-preview');
    var chosen = null;
    var previewUrl = '';
    if (pick && input) {
      pick.addEventListener('click', function () { input.click(); });
      input.addEventListener('change', function () {
        var f = (input.files && input.files[0]) || null;
        chosen = f;
        if (previewUrl) { try { URL.revokeObjectURL(previewUrl); } catch (e) {} previewUrl = ''; }
        pick.classList.toggle('has-file', !!chosen);
        var t = $('#profile-pick-title');
        if (t) t.textContent = chosen ? (isHeicLike(chosen) ? '사진 선택됨 ✓ (HEIC → JPG로 바꿔 올립니다)' : '사진 선택됨 ✓ (다른 사진 고르기)') : '사진 선택';
        if (chosen && preview) {
          previewUrl = URL.createObjectURL(chosen);
          preview.innerHTML = '<span class="avatar avatar-lg"><img src="' + esc(previewUrl) + '" alt="선택한 사진 미리보기" onerror="this.remove()"></span>';
        }
      });
    }
    var delBtn = $('#profile-del');
    if (delBtn) {
      delBtn.addEventListener('click', function () {
        var target = normName(name);
        closeSheet();
        askDeleteProfilePhoto(target);
      });
    }
    var revertPrevBtn = $('#profile-revert-prev');
    if (revertPrevBtn && prev) {
      revertPrevBtn.addEventListener('click', function () {
        var target = normName(curName);
        closeSheet();
        askRevertProfilePhoto(target, prev);
      });
    }
    var revertRemBtn = $('#profile-revert-remove');
    if (revertRemBtn) {
      revertRemBtn.addEventListener('click', function () {
        var target = normName(curName);
        closeSheet();
        askRevertProfilePhoto(target, null);
      });
    }

    var form = $('#profile-form');
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var person = fixed ? normName(name) : normName(form.person ? form.person.value : '');
      if (!person) { if (form.person) form.person.focus(); return; }
      if (!chosen) { toast('올릴 사진을 먼저 선택해 주세요.', true); return; }

      function run() {
        var btn = form.querySelector('button[type=submit]');
        btn.disabled = true; btn.textContent = '올리는 중…';
        var by = (fixed && isAdmin()) ? '관리자' : person;
        uploadProfilePhoto(chosen, person, by).then(function () {
          storeSet(PROFILE_NAME_KEY, person);
          if (!fixed) rememberAuthor(person);
          closeSheet();
          toast('「' + person + '」 사진을 올렸습니다.');
          render();
          loadData(false);
        }, function (e) {
          btn.disabled = false; btn.textContent = cur ? '사진 바꾸기' : '사진 올리기';
          toast((e && e.message) ? e.message : '사진을 올리지 못했습니다.', true);
        });
      }

      var inRoster = roster.some(function (n) { return nameKey(n) === nameKey(person); });
      if (!fixed && !inRoster) {
        uiConfirm({
          icon: '👤', title: '명부에 없는 이름',
          desc: '「' + person + '」 이름이 회원 명부에 없습니다.\n이 이름으로 사진을 올릴까요?',
          okText: '이 이름으로 올리기'
        }).then(function (ok) { if (ok) run(); });
      } else {
        run();
      }
    });
  }

  function saveProfileRecord(rec) {
    return rpc('add_notice', {
      p_room: ROOM, p_code: state.code, p_title: PROFILE_NOTICE_TAG,
      p_body: JSON.stringify(rec), p_author: rec.by || ROOM_NAME, p_pinned: false
    }).then(function () {
      if (!state.data) state.data = {};
      if (!Array.isArray(state.data.notices)) state.data.notices = [];
      state.data.notices.unshift({
        id: 'local-' + Date.now(), title: PROFILE_NOTICE_TAG, body: JSON.stringify(rec),
        author: rec.by || ROOM_NAME, created_at: rec.at, pinned: false
      });
      return rec;
    });
  }

  function askRevertProfilePhoto(name, prevRec) {
    var title = prevRec ? '이전 사진으로 되돌리기' : '올린 사진 빼기 (되돌리기)';
    var desc = prevRec
      ? '「' + name + '」 님의 사진을 바로 이전 사진으로 되돌릴까요?'
      : '「' + name + '」 님의 올린 사진을 내려서 사진 없음 상태로 되돌릴까요?\n언제든 다시 사진을 올리실 수 있습니다.';
    uiConfirm({
      icon: '↩️', title: title, desc: desc,
      okText: prevRec ? '되돌리기' : '사진 빼기', cancelText: '취소'
    }).then(function (ok) {
      if (!ok) return;
      var by = isAdmin() ? '관리자' : normName(name);
      var rec = prevRec
        ? { name: normName(name), path: prevRec.path, by: by, at: new Date().toISOString() }
        : { name: normName(name), path: '', removed: true, by: by, at: new Date().toISOString() };
      saveProfileRecord(rec).then(function () {
        closeSheet(); closeLightbox();
        toast(prevRec ? '「' + name + '」 이전 사진으로 되돌렸습니다.' : '「' + name + '」 올린 사진을 되돌렸습니다.');
        render();
        loadData(false);
      }, function (e) {
        handleError(e, '사진을 되돌리지 못했습니다.');
      });
    });
  }

  function askDeleteProfilePhoto(name) {
    if (!isAdmin()) return;
    uiConfirm({
      icon: '🗑️', title: '회원 사진 삭제',
      desc: '「' + name + '」 님의 사진을 삭제할까요?\n되돌릴 수 없습니다.',
      okText: '삭제', cancelText: '취소', danger: true
    }).then(function (ok) { if (ok) deleteProfilePhoto(name); });
  }

  function deleteProfilePhoto(name) {
    if (!isAdmin()) return;
    var pass = state.secretPass;
    if (!pass) { toast('관리자 PIN을 다시 확인해 주세요.', true); return; }
    var key = nameKey(name);
    var targets = ((state.data && state.data.notices) || []).filter(function (n) {
      if (!n || n.title !== PROFILE_NOTICE_TAG || !n.body) return false;
      try { return nameKey(JSON.parse(n.body).name) === key; } catch (e) { return false; }
    });
    if (!targets.length) { toast('삭제할 사진 기록을 찾지 못했습니다.', true); return; }
    var chain = Promise.resolve();
    targets.forEach(function (n) {
      chain = chain.then(function () {
        return rpc('delete_notice', { p_room: ROOM, p_code: state.code, p_id: n.id, p_pass: pass });
      });
    });
    chain.then(function () {
      state.data.notices = (state.data.notices || []).filter(function (n) {
        return !targets.some(function (t) { return String(t.id) === String(n.id); });
      });
      closeSheet(); closeLightbox();
      toast('「' + name + '」 님의 사진을 삭제했습니다.');
      render();
      loadData(false);
    }, function (e) {
      if (isBadPassword(e)) toast('관리자 PIN이 맞지 않습니다.', true);
      else handleError(e, '사진을 삭제하지 못했습니다.');
    });
  }

  function openProfilePhoto(name) {
    var p = profileOf(name);
    if (!p) return;
    el.lightbox.innerHTML =
      '<div class="lightbox-bar"><div class="cap">' + esc(p.name) +
      '<small>' + (p.by ? esc(p.by) + ' · ' : '') + (p.at ? fmtFull(p.at) : '') + '</small></div>' +
      '<button data-close>닫기</button>' +
      '<button data-revert-profile="' + esc(p.name) + '">되돌리기</button>' +
      (isAdmin() ? '<button data-del-profile="' + esc(p.name) + '">사진 삭제</button>' : '') + '</div>' +
      '<img src="' + photoUrl(p.path) + '" alt="' + esc(p.name) + ' 사진">';
    el.lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  /* ---------- 라이트박스 ---------- */
  function openPhoto(id) {
    var p = ((state.data && state.data.photos) || []).filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    el.lightbox.innerHTML =
      '<div class="lightbox-bar"><div class="cap">' + esc(p.caption || '사진') +
      '<small>' + esc(p.author || '') + (p.author ? ' · ' : '') + fmtFull(p.created_at) + '</small></div>' +
      '<button data-close>닫기</button>' +
      (isAdmin() ? '<button data-del-photo="' + esc(p.id) + '">삭제</button>' : '') + '</div>' +
      '<img src="' + photoUrl(p.storage_path) + '" alt="' + esc(p.caption || '사진') + '">';
    el.lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closeLightbox() {
    el.lightbox.hidden = true;
    el.lightbox.innerHTML = '';
    document.body.style.overflow = '';
  }

  /* ---------- 이벤트 처리 ---------- */
  function bindView() {
    el.view.addEventListener('click', function (ev) {
      var t = ev.target.closest('[data-act]');
      if (!t) return;
      var act = t.getAttribute('data-act');
      var id = t.getAttribute('data-id');

      if (act === 'amen' || act === 'praying') {
        t.disabled = true;
        rpc('bump_prayer', { p_room: ROOM, p_code: state.code, p_id: id, p_kind: act }).then(function (r) {
          var card = t.closest('[data-prayer]');
          if (card) {
            card.querySelector('[data-amen]').textContent = r.amen_count;
            card.querySelector('[data-praying]').textContent = r.praying_count;
          }
          var p = (state.data.prayers || []).filter(function (x) { return x.id === id; })[0];
          if (p) { p.amen_count = r.amen_count; p.praying_count = r.praying_count; }
          t.disabled = false;
        }, function (e) { t.disabled = false; handleError(e); });
        return;
      }

      if (act === 'del-notice') {
        if (!isAdmin()) return;
        uiConfirm({ icon: '🗑️', title: '공지 삭제', desc: '이 공지를 삭제할까요?\n되돌릴 수 없습니다.', okText: '삭제', danger: true }).then(function (ok) {
          if (!ok) return;
          deleteWithPass('delete_notice', { p_room: ROOM, p_code: state.code, p_id: id }, '공지를 삭제했습니다.');
        });
        return;
      }
      if (act === 'del-prayer') {
        if (!isAdmin()) return;
        uiConfirm({ icon: '🗑️', title: '기도제목 삭제', desc: '이 기도제목을 삭제할까요?\n되돌릴 수 없습니다.', okText: '삭제', danger: true }).then(function (ok) {
          if (!ok) return;
          deleteWithPass('delete_prayer', { p_room: ROOM, p_code: state.code, p_id: id }, '기도제목을 삭제했습니다.');
        });
        return;
      }
      if (act === 'games-mode') {
        var gm = t.getAttribute('data-mode') === 'host' ? 'host' : 'play';
        if (state.gamesMode === gm) return;
        state.gamesMode = gm;
        storeSet(GAMES_MODE_KEY, gm);
        render();
        return;
      }
      if (act === 'qr') { openQrSheet(id); return; }
      if (act === 'roster-reload') {
        state.rosterBible = null;
        loadRosterBible();
        render();
        toast('회원 명부를 새로 불러옵니다.');
        return;
      }
      if (act === 'del-session') {
        if (!isAdmin()) return;
        uiConfirm({ icon: '🗑️', title: '출석 명단 삭제', desc: '이 출석 명단을 삭제할까요?\n되돌릴 수 없습니다.', okText: '삭제', danger: true }).then(function (ok) {
          if (!ok) return;
          deleteWithPass('delete_attendance_session', { p_room: ROOM, p_code: state.code, p_session_id: id }, '출석 명단을 삭제했습니다.');
        });
        return;
      }
      if (act === 'del-event') {
        if (!isAdmin()) return;
        uiConfirm({ icon: '🗑️', title: '일정 삭제', desc: '이 일정을 삭제할까요?', okText: '삭제', danger: true }).then(function (ok) {
          if (!ok) return;
          deleteWithPass('delete_event', { p_room: ROOM, p_code: state.code, p_id: id }, '일정을 삭제했습니다.');
        });
        return;
      }
      if (act === 'del-secret') {
        if (!isAdmin()) return;
        uiConfirm({ icon: '🗑️', title: '메시지 삭제', desc: '이 메시지를 삭제할까요?\n되돌릴 수 없습니다.', okText: '삭제', danger: true }).then(function (ok) {
          if (!ok) return;
          deleteWithPass('delete_secret_message', { p_room: ROOM, p_id: id }, '메시지를 삭제했습니다.', { after: loadSecrets });
        });
        return;
      }
      if (act === 'del-qr-member') {
        askDeleteQrMember(id, t.getAttribute('data-name') || '');
        return;
      }
      if (act === 'rm-att') {
        if (!isAdmin()) return;
        var sid = t.getAttribute('data-sid');
        var name = t.getAttribute('data-name');
        rpc('remove_attendance', { p_room: ROOM, p_code: state.code, p_session_id: sid, p_name: name })
          .then(function (r) { updateSession(sid, r.names); }, function (e) { handleError(e); });
        return;
      }
      if (act === 'open-photo') { openPhoto(id); return; }
      if (act === 'admin-add-members') { openAdminAddMembersForm(); return; }
      if (act === 'my-contact') { openContactForm(''); return; }
      if (act === 'member-contact') { openContactForm(t.getAttribute('data-name') || ''); return; }
      if (act === 'my-photo') { openProfileForm(''); return; }
      if (act === 'profile-photo') { openProfileForm(t.getAttribute('data-name') || ''); return; }
      if (act === 'open-profile') { openProfilePhoto(t.getAttribute('data-name') || ''); return; }
      if (act === 'org-filter') {
        state.orgFilter = t.getAttribute('data-gid') || 'all';
        render();
        return;
      }
      if (act === 'org-copy') {
        copyText(orgPlainText(getOrgData()), '임원·반별 명단을 복사했습니다.');
        return;
      }
      if (act === 'org-edit-officers') {
        if (!isAdmin()) {
          openAdminLogin('임원 명단을 수정·추가하려면 관리자 PIN을 입력해 주세요.');
          return;
        }
        openOrgOfficersForm();
        return;
      }
      if (act === 'org-edit-leader') {
        if (!isAdmin()) return;
        openGroupLeaderForm(t.getAttribute('data-gid'));
        return;
      }
      if (act === 'org-rm-member') {
        if (!isAdmin()) return;
        var rGid = t.getAttribute('data-gid');
        var rIdx = parseInt(t.getAttribute('data-idx'), 10);
        var orgNow = getOrgData();
        var targetGrp = (orgNow.groups || []).filter(function (g) { return String(g.id) === String(rGid); })[0];
        if (!targetGrp || !Array.isArray(targetGrp.members) || isNaN(rIdx) || rIdx < 0 || rIdx >= targetGrp.members.length) return;
        var removedName = targetGrp.members[rIdx];
        uiConfirm({ icon: '🗑️', title: '반원 삭제', desc: targetGrp.name + '에서 "' + removedName + '" 님을 삭제할까요?', okText: '삭제', danger: true }).then(function (ok) {
          if (!ok) return;
          targetGrp.members.splice(rIdx, 1);
          saveOrgData(orgNow, targetGrp.name + ' 명단에서 삭제했습니다.');
        });
        return;
      }
      if (act === 'bible-since') {
        var since = t.getAttribute('data-since');
        if (since === state.bible.since) return;
        state.bible.since = since;
        Array.prototype.forEach.call(el.view.querySelectorAll('[data-act="bible-since"]'), function (b) {
          b.classList.toggle('is-on', b.getAttribute('data-since') === since);
        });
        state.bible.board = null;
        loadBibleBoard(true);
        return;
      }
      if (act === 'bible-lock') { exitAdmin(); return; }
      if (act === 'del-bible') {
        if (!isAdmin()) return;
        var who = t.getAttribute('data-name');
        uiConfirm({ icon: '🗑️', title: '기록 삭제', desc: who + ' 님의 매일성경 청취 기록을 모두 지울까요?\n되돌릴 수 없습니다.', okText: '삭제', danger: true }).then(function (ok) {
          if (!ok) return;
          deleteWithPass('delete_fellowship_bible_member_admin', {
            p_room: BIBLE_ROOM, p_member_name: who, p_listen_date: null
          }, '기록을 삭제했습니다.', {
            passKey: 'p_admin_pin',
            after: function () { state.bible.names = null; loadBibleBoard(false); loadBibleNames(); }
          });
        });
        return;
      }
      if (act === 'secret-lock') { exitAdmin(); return; }
      if (act === 'report-ocr') {
        if (state.reportOcrRunning) return;
        var ocrIn = $('#report-ocr-file');
        if (ocrIn) ocrIn.click();
        return;
      }
      if (act === 'report-ocr-empty') { resolveReportOcrChoice('empty'); return; }
      if (act === 'report-ocr-all') { resolveReportOcrChoice('all'); return; }
      if (act === 'report-ocr-cancel') { resolveReportOcrChoice('cancel'); return; }
      if (act === 'report-copy') {
        var rc = findReport(id);
        if (!rc) return;
        copyText(reportPlainText(rc), '보고서 내용을 복사했습니다.');
        return;
      }
      if (act === 'report-print') {
        var rp = findReport(id);
        if (!rp) return;
        if (isStandaloneApp()) exportReportPdfData(rp.data);
        else printReportData(rp.data);
        return;
      }
      if (act === 'report-print-form') {
        var rf = $('#report-form');
        if (!rf) return;
        var fd = readReportForm(rf);
        if (isStandaloneApp()) exportReportPdfData(fd);
        else printReportData(fd);
        return;
      }
      if (act === 'report-clear') {
        uiConfirm({ icon: '📝', title: '처음부터 쓰기', desc: '작성 중이던 내용을 지우고 처음부터 쓰시겠습니까?', okText: '지우기' }).then(function (ok) {
          if (!ok) return;
          storeDel(REPORT_DRAFT_KEY);
          render();
          toast('새 보고서로 시작합니다.');
        });
        return;
      }
      if (act === 'del-report') {
        if (!isAdmin()) return;
        uiConfirm({ icon: '🗑️', title: '보고서 삭제', desc: '이 정기모임 보고서를 삭제할까요?\n되돌릴 수 없습니다.', okText: '삭제', danger: true }).then(function (ok) {
          if (!ok) return;
          deleteWithPass('delete_secret_message', { p_room: ROOM, p_id: id }, '보고서를 삭제했습니다.', { after: loadSecrets });
        });
        return;
      }
      if (act === 'mark-read') {
        rpc('mark_secret_read', { p_room: ROOM, p_pass: state.secretPass, p_id: id }).then(function () {
          var m = (state.secrets || []).filter(function (x) { return x.id === id; })[0];
          if (m) m.is_read = true;
          render();
        }, function (e) { handleError(e); });
        return;
      }
      if (act === 'save-reply') {
        var wrap = t.closest('[data-secret]');
        var ta = wrap ? wrap.querySelector('[data-reply-input]') : null;
        var reply = ta ? ta.value : '';
        t.disabled = true;
        rpc('reply_secret_message', { p_room: ROOM, p_pass: state.secretPass, p_id: id, p_reply: reply })
          .then(function () {
            t.disabled = false; toast('답변을 저장했습니다.');
            var m = (state.secrets || []).filter(function (x) { return x.id === id; })[0];
            if (m) { m.reply = reply; m.is_read = true; }
            render();
          }, function (e) { t.disabled = false; handleError(e); });
        return;
      }
    });

    // 손글씨 사진 선택 → 자동 기입
    el.view.addEventListener('change', function (ev) {
      var t = ev.target;
      if (!t || t.id !== 'report-ocr-file') return;
      var f = t.files && t.files[0];
      try { t.value = ''; } catch (e) {}
      if (f) startReportOcr(f);
    });

    // 모임보고서는 쓰는 중에 잃어버리지 않게 이 기기에 임시저장한다.
    el.view.addEventListener('input', function (ev) {
      var form = ev.target && ev.target.form;
      if (!form || form.id !== 'report-form') return;
      clearTimeout(reportDraftTimer);
      reportDraftTimer = setTimeout(function () { saveReportDraft(form); }, 500);
    });

    el.view.addEventListener('submit', function (ev) {
      var form = ev.target;
      if (form.id === 'secret-form') { ev.preventDefault(); sendSecret(form); return; }
      if (form.id === 'secret-unlock' || form.id === 'report-unlock') { ev.preventDefault(); unlockSecret(form); return; }
      if (form.id === 'report-form') { ev.preventDefault(); submitReport(form); return; }
      if (form.id === 'bible-form') { ev.preventDefault(); submitBibleCheck(form); return; }
      var ogid = form.getAttribute('data-org-add');
      if (ogid) {
        ev.preventDefault();
        var oInput = form.querySelector('input[name=name]');
        var mName = normName((oInput.value || '').trim());
        if (!mName) { oInput.focus(); return; }
        var oBtn = form.querySelector('button[type=submit]');
        oBtn.disabled = true;
        var nextOrg = getOrgData();
        var grp = (nextOrg.groups || []).filter(function (g) { return String(g.id) === String(ogid); })[0];
        if (!grp) { oBtn.disabled = false; return; }
        if (!Array.isArray(grp.members)) grp.members = [];
        if (grp.members.some(function (n) { return nameKey(n) === nameKey(mName); })) {
          oBtn.disabled = false;
          toast(mName + ' 님은 이미 ' + grp.name + '에 등록돼 있습니다. 이름을 눌러 사진을 올려 주세요.');
          return;
        }
        grp.members.push(mName);
        saveOrgData(nextOrg, grp.name + '에 추가했습니다. 이름을 눌러 얼굴 사진을 올려 주세요!').then(function () {
          oBtn.disabled = false;
        }, function () {
          oBtn.disabled = false;
        });
        return;
      }
      var sid = form.getAttribute('data-att');
      if (sid) {
        ev.preventDefault();
        var input = form.querySelector('input[name=name]');
        var phoneInput = form.querySelector('input[name=phone]');
        var addrInput = form.querySelector('input[name=address]');
        var name = normName((input.value || '').trim());
        var phone = phoneInput ? String(phoneInput.value || '').trim() : '';
        var address = addrInput ? String(addrInput.value || '').trim() : '';
        if (!name) { input.focus(); return; }
        var dupName = findPhoneDuplicate(phone, name);
        if (dupName && !confirm(phoneDupMessage(name, dupName))) return;
        var btn = form.querySelector('button');
        btn.disabled = true;
        var alreadyInRoster = rosterFromData().some(function (n) { return nameKey(n) === nameKey(name); });
        rpc('add_attendance', { p_room: ROOM, p_code: state.code, p_session_id: sid, p_name: name }).then(function (r) {
          input.value = '';
          if (phoneInput) phoneInput.value = '';
          if (addrInput) addrInput.value = '';
          btn.disabled = false;
          updateSession(sid, r.names);
          var regP = alreadyInRoster ? Promise.resolve() : registerMember(name, state.code).then(function () {}, function () {});
          var cntP = (phone || address) ? saveMemberContact(name, phone, address, state.code).then(function () { render(); }, function () {}) : Promise.resolve();
          if (phone || address) {
            toast(name + '님 출석과 연락처가 등록되었습니다!');
          } else {
            toast(name + '님 출석이 등록되었습니다!');
          }
          Promise.all([regP, cntP]);
        }, function (e) { btn.disabled = false; handleError(e); });
      }
    });
  }

  function updateSession(sid, names) {
    var card = el.view.querySelector('[data-session="' + sid + '"]');
    var s = (state.data.sessions || []).filter(function (x) { return x.id === sid; })[0];
    if (s) s.names = names || [];
    if (!card) return;
    card.querySelector('[data-count]').textContent = (names || []).length + '명';
    var chips = card.querySelector('[data-chips]');
    chips.innerHTML = attChipsHtml(sid, names);
  }

  function sendSecret(form) {
    var btn = form.querySelector('button[type=submit]');
    var anon = form.anonymous.checked;
    var name = (form.name.value || '').trim();
    var body = (form.body.value || '').trim();
    if (!body) { form.body.focus(); return; }
    if (!anon) rememberAuthor(name);
    btn.disabled = true; btn.textContent = '보내는 중…';
    rpc('send_secret_message', {
      p_room: ROOM, p_code: state.code,
      p_sender_name: anon ? '' : name, p_anonymous: anon, p_body: body
    }).then(function () {
      form.body.value = '';
      btn.disabled = false; btn.textContent = '보내기';
      toast('목사님께 전했습니다.');
      if (state.secretPass) loadSecrets();
    }, function (e) {
      btn.disabled = false; btn.textContent = '보내기';
      handleError(e, '보내지 못했습니다.');
    });
  }

  function unlockSecret(form) {
    var pass = (form.pass.value || '').trim();
    var msg = $('#secret-msg') || $('#report-unlock-msg');
    if (!pass) { form.pass.focus(); return; }
    var btn = form.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = '확인 중…';
    rpc('get_secret_messages', { p_room: ROOM, p_pass: pass }).then(function (list) {
      state.secretPass = pass;
      state.secrets = Array.isArray(list) ? list : [];
      render();
    }, function (e) {
      btn.disabled = false; btn.textContent = '열람';
      if (msg) msg.textContent = (e.code === '28000') ? '비밀번호가 맞지 않습니다.' : (e.message || '열람하지 못했습니다.');
    });
  }

  function loadSecrets() {
    if (!state.secretPass) return;
    rpc('get_secret_messages', { p_room: ROOM, p_pass: state.secretPass }).then(function (list) {
      state.secrets = Array.isArray(list) ? list : [];
      if (state.tab === 'secret' || state.tab === 'report') render();
    }, function () {});
  }

  /* ---------- 잠금/입장 ---------- */
  function showLock(msg) {
    el.screenApp.hidden = true;
    el.screenLock.hidden = false;
    el.lockMsg.textContent = msg || '';
    setTimeout(function () {
      if (window.innerWidth > 640) el.codeInput.focus();
    }, 200);
  }

  function lockApp() {
    sessDel(LS + '_code');
    storeDel(LS + '_code');
    sessDel(ADMIN_SESS_KEY);
    state.code = ''; state.data = null; state.secretPass = ''; state.secrets = null; state.admin = false;
    showLock('');
    el.codeInput.value = '';
    document.title = ROOM_TITLE;
  }

  function enterApp() {
    el.screenLock.hidden = true;
    el.screenApp.hidden = false;
    renderAdminBar();
    restoreAdminSession();
    loadData(true);
  }

  function tryCode(code, remember, onFail) {
    return rpc('verify_room_code', { p_room: ROOM, p_code: code }).then(function (ok) {
      if (!ok) { onFail('입장 코드가 맞지 않습니다.'); return false; }
      state.code = code;
      if (remember) { storeSet(LS + '_code', code); sessDel(LS + '_code'); }
      else { sessSet(LS + '_code', code); storeDel(LS + '_code'); }
      return true;
    }, function (e) {
      onFail(e && e.message ? e.message : '확인하지 못했습니다. 네트워크를 확인해 주세요.');
      return false;
    });
  }

  /* ---------- 초기화 ---------- */
  function init() {
    el.screenLock = $('#screen-lock');
    el.screenApp = $('#screen-app');
    el.codeInput = $('#code-input');
    el.lockMsg = $('#lock-msg');
    el.lockForm = $('#lock-form');
    el.view = $('#view');
    el.tabs = $('#tabs');
    el.fab = $('#fab');
    el.sheet = $('#sheet');
    el.sheetCard = $('#sheet-card');
    el.lightbox = $('#lightbox');
    el.toast = $('#toast');
    el.adminBar = $('#admin-bar');
    el.adminModal = $('#admin-modal');
    el.adminModalCard = $('#admin-modal-card');

    // 🔐 관리자 모드 버튼 · 인앱 모달(로그인 / 확인)
    if (el.adminBar) {
      el.adminBar.addEventListener('click', function (ev) {
        var b = ev.target.closest('[data-admin]');
        if (!b) return;
        var a = b.getAttribute('data-admin');
        if (a === 'login') { openAdminLogin(''); return; }
        if (a === 'exit') { exitAdmin(); return; }
      });
      renderAdminBar();
    }
    if (el.adminModal) {
      el.adminModal.addEventListener('click', function (ev) {
        if (ev.target.closest('[data-am-close]')) { modalAnswer(false); return; }
        var b = ev.target.closest('[data-am]');
        if (!b) return;
        if (b.getAttribute('data-am') === 'ok') modalAnswer(true);
        else modalAnswer(false);
      });
      el.adminModal.addEventListener('submit', function (ev) {
        if (ev.target && ev.target.id === 'admin-pin-form') {
          ev.preventDefault();
          submitAdminPin(ev.target);
        }
      });
    }

    state.author = storeGet(AUTHOR_KEY) || '';
    state.gamesMode = storeGet(GAMES_MODE_KEY) === 'host' ? 'host' : 'play';
    document.title = ROOM_TITLE;
    var t = $('#topbar-title');
    if (t) t.textContent = ROOM_NAME;

    // 📷 현장 QR로 들어온 경우 — 입장 코드 잠금 화면을 건너뛰고 출석 화면만 보여 줍니다.
    var qp = qrParams();
    if (qp) { startQrCheckin(qp); return; }

    // 탭 구성
    el.tabs.innerHTML = TABS.map(function (tab) {
      return '<button type="button" class="tab' + (tab.id === state.tab ? ' is-active' : '') + '" data-tab="' + tab.id + '">' +
        (tab.icon ? '<span class="tab-ico" aria-hidden="true">' + tab.icon + '</span>' : '') + esc(tab.label) + '</button>';
    }).join('');
    el.tabs.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-tab]');
      if (!b) return;
      state.tab = b.getAttribute('data-tab');
      if ((state.tab === 'secret' || state.tab === 'report') && state.secretPass) loadSecrets();
      render();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    el.lockForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var code = (el.codeInput.value || '').trim();
      if (!/^\d{3,8}$/.test(code)) { el.lockMsg.textContent = '숫자 4자리 코드를 입력해 주세요.'; el.codeInput.focus(); return; }
      var btn = $('#lock-submit');
      btn.disabled = true; btn.textContent = '확인 중…';
      el.lockMsg.textContent = '';
      tryCode(code, $('#remember-input').checked, function (msg) {
        el.lockMsg.textContent = msg;
        btn.disabled = false; btn.textContent = '입장하기';
        el.codeInput.select();
      }).then(function (ok) {
        btn.disabled = false; btn.textContent = '입장하기';
        if (ok) { el.codeInput.value = ''; enterApp(); }
      });
    });

    $('#refresh-btn').addEventListener('click', function () { loadData(true); toast('새로 불러오는 중…'); });
    var shareBtn = $('#share-btn');
    if (shareBtn) shareBtn.addEventListener('click', function () {
      var url = location.href.split('#')[0].split('?')[0];
      var data = { title: ROOM_TITLE + ' 소통방', text: ROOM_TITLE + ' 소통방', url: url };
      if (navigator.share) { navigator.share(data).catch(function () {}); return; }
      var done = function () { toast('링크를 복사했습니다.'); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done, function () { if (legacyCopy(url)) done(); else toast('링크를 복사하지 못했습니다.', true); });
      } else if (legacyCopy(url)) done();
      else toast('링크를 복사하지 못했습니다.', true);
    });
    $('#lock-btn').addEventListener('click', function () {
      uiConfirm({ icon: '🔒', title: '잠그고 나가기', desc: '잠그고 나갈까요?\n다시 들어오르려면 입장 코드가 필요합니다.', okText: '잠그기' }).then(function (ok) {
        if (ok) lockApp();
      });
    });

    el.fab.addEventListener('click', function () {
      switch (state.tab) {
        case 'notice': openNoticeForm(); break;
        case 'prayer': openPrayerForm(); break;
        case 'event': openEventForm(); break;
        case 'attend': openSessionForm(); break;
        case 'photo': openPhotoForm(); break;
      }
    });

    el.sheet.addEventListener('click', function (ev) {
      if (ev.target.closest('[data-close]')) closeSheet();
    });
    // 시트 안의 QR 도구 버튼(시트 내용은 매번 새로 그려지므로 위임으로 받는다)
    el.sheetCard.addEventListener('click', function (ev) {
      var b = ev.target.closest('[data-act]');
      if (!b) return;
      var a = b.getAttribute('data-act');
      var sid = b.getAttribute('data-id');
      if (a === 'qr-save') { saveQrImage(sid); return; }
      if (a === 'qr-print') { printQrPoster(sid); return; }
      if (a === 'qr-copy') { copyText(qrUrl(sid), '출석 링크를 복사했습니다. 단톡방에 붙여 넣어 공유해 보세요.'); return; }
    });
    el.lightbox.addEventListener('click', function (ev) {
      if (ev.target === el.lightbox || ev.target.closest('[data-close]')) { closeLightbox(); return; }
      var revp = ev.target.closest('[data-revert-profile]');
      if (revp) {
        var rname = revp.getAttribute('data-revert-profile') || '';
        closeLightbox();
        openProfileForm(rname);
        return;
      }
      var delp = ev.target.closest('[data-del-profile]');
      if (delp) { askDeleteProfilePhoto(delp.getAttribute('data-del-profile') || ''); return; }
      var del = ev.target.closest('[data-del-photo]');
      if (del) {
        if (!isAdmin()) return;
        uiConfirm({ icon: '🗑️', title: '사진 삭제', desc: '이 사진을 삭제할까요?', okText: '삭제', danger: true }).then(function (ok) {
          if (!ok) return;
          deleteWithPass('delete_photo', { p_room: ROOM, p_code: state.code, p_id: del.getAttribute('data-del-photo') }, '사진을 삭제했습니다.', { above: true });
        });
      }
    });
    // 🎙️ 회의록 iframe 높이 맞춤 — minutes 앱이 내용 높이를 알려 오면 iframe 높이를 늘립니다.
    window.addEventListener('message', function (ev) {
      if (!ev || !ev.data || ev.data.type !== 'hm-minutes-height') return;
      var f = document.getElementById('minutes-frame');
      if (!f) return;
      var h = Number(ev.data.height) || 0;
      if (h > 0) f.style.height = Math.max(640, Math.min(3200, h)) + 'px';
    });
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        if (el.adminModal && !el.adminModal.hidden) { modalAnswer(false); return; }
        if (!el.sheet.hidden) closeSheet();
        if (!el.lightbox.hidden) closeLightbox();
      }
    });

    bindView();

    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible' && state.code && Date.now() - state.fetchedAt > 120000) {
        loadData(false);
      }
    });

    // 저장된 코드로 자동 입장
    var saved = storeGet(LS + '_code') || sessGet(LS + '_code');
    if (saved) {
      tryCode(saved, !!storeGet(LS + '_code'), function () {
        showLock('');
        storeDel(LS + '_code'); sessDel(LS + '_code');
      }).then(function (ok) { if (ok) { el.screenLock.hidden = true; enterApp(); } else { showLock(''); } });
    } else {
      showLock('');
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
