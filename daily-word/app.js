/* 오늘의 매일성경 — 하베스터뮤직
   데이터: data.json (최근 매일성경 본편·쇼츠)  ·  날짜 기준: Asia/Seoul
   백엔드: Supabase 프로젝트 cpc-fellowship (방문자 수 · 나에게 연락하기) */
(function () {
  'use strict';

  var TZ = 'Asia/Seoul';
  var FALLBACK_PAGE = 'https://heaven0115.github.io/harvestermusicmission/daily-word/';

  var SB_URL = 'https://ucjatlhehtxsynvjvrwb.supabase.co';
  var SB_KEY = 'sb_publishable_Mbq-EqecF3uvYA3XBj8JHw_SpRd4gpD';
  var PASTOR_EMAIL = 'heaven0115@gmail.com';

  var el = {
    dateBadge: document.getElementById('dateBadge'),
    passage: document.getElementById('passage'),
    meditation: document.getElementById('meditation'),
    player: document.getElementById('player'),
    watchBtn: document.getElementById('watchBtn'),
    copyBtn: document.getElementById('copyBtn'),
    shortsBtn: document.getElementById('shortsBtn'),
    dayList: document.getElementById('dayList'),
    listCount: document.getElementById('listCount'),
    toast: document.getElementById('toast'),
    refreshBtn: document.getElementById('refreshBtn'),
    updatedLine: document.getElementById('updatedLine'),

    visitBadge: document.getElementById('visitBadge'),
    visitToday: document.getElementById('visitToday'),
    visitTotal: document.getElementById('visitTotal'),
    footToday: document.getElementById('footToday'),
    footTotal: document.getElementById('footTotal'),

    contactBtn: document.getElementById('contactBtn'),
    contactFootBtn: document.getElementById('contactFootBtn'),
    contactModal: document.getElementById('contactModal'),
    contactForm: document.getElementById('contactForm'),
    contactError: document.getElementById('contactError'),
    contactSubmit: document.getElementById('contactSubmit'),
    cName: document.getElementById('cName'),
    cContact: document.getElementById('cContact'),
    cMessage: document.getElementById('cMessage'),
    mailBtn: document.getElementById('mailBtn'),

    inboxBtn: document.getElementById('inboxBtn'),
    inboxModal: document.getElementById('inboxModal'),
    inboxLock: document.getElementById('inboxLock'),
    inboxView: document.getElementById('inboxView'),
    inboxForm: document.getElementById('inboxForm'),
    pinInput: document.getElementById('pinInput'),
    pinSubmit: document.getElementById('pinSubmit'),
    pinError: document.getElementById('pinError'),
    inboxCount: document.getElementById('inboxCount'),
    inboxReload: document.getElementById('inboxReload'),
    inboxError: document.getElementById('inboxError'),
    msgList: document.getElementById('msgList')
  };

  var state = { data: null, selected: null, today: null, inboxPin: '', messages: [] };

  /* ── 날짜 도우미 ─────────────────────────────────────── */
  function todayInLA() {
    var parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(new Date());
    var p = {};
    parts.forEach(function (x) { p[x.type] = x.value; });
    return p.year + '-' + p.month + '-' + p.day;
  }

  function hashDate() {
    var m = /^#(\d{4}-\d{2}-\d{2})$/.exec(location.hash || '');
    return m ? m[1] : null;
  }

  /* ── 토스트 ──────────────────────────────────────────── */
  var toastTimer = null;
  function toast(message) {
    el.toast.textContent = message;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.classList.remove('show'); }, 2600);
  }

  /* ── Supabase RPC ────────────────────────────────────── */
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
          var err = new Error((data && data.message) ? String(data.message) : ('요청을 처리하지 못했습니다. (' + res.status + ')'));
          err.status = res.status;
          err.code = data && data.code ? String(data.code) : '';
          throw err;
        }
        return data;
      });
    }, function (e) {
      if (timer) clearTimeout(timer);
      var err = new Error(e && e.name === 'AbortError' ? '시간이 오래 걸립니다.' : '네트워크에 연결하지 못했습니다.');
      err.code = 'network';
      throw err;
    });
  }

  /* ── 방문자 수 ───────────────────────────────────────── */
  function applyStats(d) {
    if (!d) return;
    var today = Number(d.today_visits || 0);
    var total = Number(d.total_visits || 0);
    el.visitToday.textContent = today.toLocaleString('ko-KR');
    el.visitTotal.textContent = total.toLocaleString('ko-KR');
    el.footToday.textContent = today.toLocaleString('ko-KR');
    el.footTotal.textContent = total.toLocaleString('ko-KR');
    el.visitBadge.hidden = false;
  }

  function trackVisit() {
    var date = state.today;
    if (!date) return;
    var key = 'dw_visited_' + date;
    var seen = false;
    try { seen = sessionStorage.getItem(key) === '1'; } catch (e) { seen = false; }

    var name = seen ? 'get_daily_word_stats' : 'record_daily_word_visit';
    rpc(name, { p_date: date }).then(function (d) {
      applyStats(d);
      if (!seen) { try { sessionStorage.setItem(key, '1'); } catch (e) {} }
    }).catch(function () {
      // 이 탭에서 이미 방문 처리했다면 통계만 다시 시도합니다.
      var retry = seen ? 'get_daily_word_stats' : 'record_daily_word_visit';
      rpc(retry, { p_date: date }).then(applyStats).catch(function () {
        el.visitBadge.hidden = true;
        el.footToday.textContent = '–';
        el.footTotal.textContent = '–';
      });
    });
  }

  /* ── 모달 도우미 ─────────────────────────────────────── */
  var lastFocus = null;

  function openModal(modal, focusTarget) {
    if (!modal) return;
    closeModals();
    lastFocus = document.activeElement;
    modal.hidden = false;
    document.body.classList.add('modal-open');
    if (focusTarget) setTimeout(function () { try { focusTarget.focus(); } catch (e) {} }, 140);
  }

  function closeModals() {
    [el.contactModal, el.inboxModal].forEach(function (m) {
      if (m && !m.hidden) {
        m.hidden = true;
        m.classList.remove('is-open');
      }
    });
    document.body.classList.remove('modal-open');
    if (lastFocus && typeof lastFocus.focus === 'function') {
      try { lastFocus.focus(); } catch (e) {}
      lastFocus = null;
    }
  }

  function anyModalOpen() {
    return (el.contactModal && !el.contactModal.hidden) || (el.inboxModal && !el.inboxModal.hidden);
  }

  /* ── 나에게 연락하기 ─────────────────────────────────── */
  function openContact() {
    el.contactError.textContent = '';
    openModal(el.contactModal, el.cName);
  }

  function setFormError(node, msg) {
    if (!node) return;
    node.textContent = msg || '';
    node.classList.toggle('show', !!msg);
  }

  function submitContact(ev) {
    ev.preventDefault();
    var name = (el.cName.value || '').trim();
    var contact = (el.cContact.value || '').trim();
    var message = (el.cMessage.value || '').trim();

    if (!name) { setFormError(el.contactError, '이름을 적어 주세요.'); el.cName.focus(); return; }
    if (!message) { setFormError(el.contactError, '남기실 메시지를 적어 주세요.'); el.cMessage.focus(); return; }

    setFormError(el.contactError, '');
    el.contactSubmit.disabled = true;
    var label = el.contactSubmit.textContent;
    el.contactSubmit.textContent = '보내는 중…';

    rpc('submit_daily_word_message', {
      p_name: name,
      p_contact: contact,
      p_message: message
    }).then(function () {
      el.cMessage.value = '';
      el.contactSubmit.disabled = false;
      el.contactSubmit.textContent = label;
      closeModals();
      toast('메시지를 남겼습니다. 유효석 목사님이 확인합니다.');
    }).catch(function (err) {
      el.contactSubmit.disabled = false;
      el.contactSubmit.textContent = label;
      var msg = '메시지를 보내지 못했습니다. 잠시 뒤 다시 시도해 주세요.';
      if (err && /name_required/.test(err.message)) msg = '이름을 적어 주세요.';
      else if (err && /message_required/.test(err.message)) msg = '남기실 메시지를 적어 주세요.';
      setFormError(el.contactError, msg);
    });
  }

  /* ── 목사님용 연락함 ─────────────────────────────────── */
  function openInbox() {
    setFormError(el.pinError, '');
    setFormError(el.inboxError, '');
    openModal(el.inboxModal, state.inboxPin ? el.inboxReload : el.pinInput);
    if (state.inboxPin) loadInbox(state.inboxPin, true);
  }

  function fmtKST(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat('ko-KR', {
      timeZone: TZ, month: 'long', day: 'numeric', weekday: 'short',
      hour: 'numeric', minute: '2-digit', hour12: true
    }).format(d);
  }

  function updateInboxCount() {
    var n = el.msgList.querySelectorAll('.msg-item').length;
    el.inboxCount.textContent = n ? ('총 ' + n + '건') : '';
  }

  function msgItem(m) {
    var li = document.createElement('li');
    li.className = 'msg-item';

    var top = document.createElement('div');
    top.className = 'msg-top';
    var who = document.createElement('strong');
    who.className = 'msg-name';
    who.textContent = m.sender_name || '(이름 없음)';
    var when = document.createElement('time');
    when.className = 'msg-when';
    when.textContent = fmtKST(m.created_at);
    top.appendChild(who);
    top.appendChild(when);

    var contact = document.createElement('p');
    contact.className = 'msg-contact';
    contact.textContent = (m.sender_contact && String(m.sender_contact).trim())
      ? String(m.sender_contact).trim()
      : '연락처 없음';

    var body = document.createElement('p');
    body.className = 'msg-body';
    body.textContent = m.message || '';

    var actions = document.createElement('div');
    actions.className = 'msg-actions';

    var del = document.createElement('button');
    del.type = 'button';
    del.className = 'msg-del';
    del.textContent = '삭제';

    var cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'msg-cancel';
    cancel.textContent = '취소';
    cancel.hidden = true;

    var armTimer = null;
    function resetArmed() {
      if (armTimer) { clearTimeout(armTimer); armTimer = null; }
      del.dataset.armed = '';
      del.classList.remove('is-armed');
      del.textContent = '삭제';
      del.disabled = false;
      cancel.hidden = true;
    }

    del.addEventListener('click', function () {
      if (del.dataset.armed !== '1') {
        del.dataset.armed = '1';
        del.classList.add('is-armed');
        del.textContent = '정말 삭제할까요?';
        cancel.hidden = false;
        armTimer = setTimeout(resetArmed, 12000);
        return;
      }
      if (armTimer) { clearTimeout(armTimer); armTimer = null; }
      del.disabled = true;
      cancel.hidden = true;
      del.textContent = '삭제 중…';
      rpc('delete_daily_word_message', { p_pin: state.inboxPin, p_id: m.id }).then(function () {
        if (li.parentNode) li.parentNode.removeChild(li);
        updateInboxCount();
        renderEmptyIfNeeded();
        toast('메시지를 삭제했습니다.');
      }).catch(function () {
        resetArmed();
        setFormError(el.inboxError, '삭제하지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
      });
    });

    cancel.addEventListener('click', resetArmed);

    actions.appendChild(del);
    actions.appendChild(cancel);

    li.appendChild(top);
    li.appendChild(contact);
    li.appendChild(body);
    li.appendChild(actions);
    return li;
  }

  function renderEmptyIfNeeded() {
    if (el.msgList.querySelector('.msg-item')) return;
    var li = document.createElement('li');
    li.className = 'msg-empty';
    li.textContent = '아직 받은 메시지가 없습니다.';
    el.msgList.appendChild(li);
  }

  function renderMessages(list) {
    el.msgList.innerHTML = '';
    if (!list || !list.length) {
      renderEmptyIfNeeded();
    } else {
      list.forEach(function (m) { el.msgList.appendChild(msgItem(m)); });
    }
    updateInboxCount();
  }

  function loadInbox(pin, quiet) {
    if (!pin) return;
    setFormError(el.inboxError, '');
    if (!quiet) {
      el.pinSubmit.disabled = true;
      el.pinSubmit.textContent = '확인 중…';
    }
    rpc('get_daily_word_messages', { p_pin: pin }).then(function (list) {
      el.pinSubmit.disabled = false;
      el.pinSubmit.textContent = '확인';
      state.inboxPin = pin;
      state.messages = Array.isArray(list) ? list : [];
      el.inboxLock.hidden = true;
      el.inboxView.hidden = false;
      renderMessages(state.messages);
      el.pinInput.value = '';
      setFormError(el.pinError, '');
    }).catch(function (err) {
      el.pinSubmit.disabled = false;
      el.pinSubmit.textContent = '확인';
      if (err && (err.code === '42501' || /invalid_password/.test(err.message || ''))) {
        setFormError(el.pinError, '비밀번호가 맞지 않습니다.');
        state.inboxPin = '';
        el.inboxLock.hidden = false;
        el.inboxView.hidden = true;
      } else {
        setFormError(el.pinError, '연락함을 열지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
      }
    });
  }

  /* ── 화면 그리기 ─────────────────────────────────────── */
  function dayByDate(date) {
    if (!state.data) return null;
    for (var i = 0; i < state.data.days.length; i++) {
      if (state.data.days[i].date === date) return state.data.days[i];
    }
    return null;
  }

  function pickInitialDate() {
    var fromHash = hashDate();
    if (fromHash && dayByDate(fromHash)) return fromHash;
    var days = state.data.days; // 최신순 정렬
    if (!days.length) return null;
    if (dayByDate(state.today)) return state.today;
    for (var i = 0; i < days.length; i++) {
      if (days[i].date <= state.today) return days[i].date;
    }
    return days[0].date;
  }

  function renderMain(day) {
    var isToday = day.date === state.today;
    el.dateBadge.textContent = day.label + (isToday ? ' · 오늘의 말씀' : ' · 지난 말씀');
    el.dateBadge.classList.toggle('is-today', isToday);
    el.passage.textContent = day.passage;
    el.meditation.textContent = day.meditation;

    // 유튜브 임베드 (16:9)
    var iframe = document.createElement('iframe');
    iframe.src = 'https://www.youtube.com/embed/' + encodeURIComponent(day.videoId) +
      '?rel=0&modestbranding=1&playsinline=1';
    iframe.title = day.label + ' 매일성경 · ' + day.passage;
    iframe.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');
    iframe.setAttribute('allowfullscreen', '');
    iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    el.player.innerHTML = '';
    el.player.appendChild(iframe);

    el.watchBtn.href = 'https://youtu.be/' + encodeURIComponent(day.videoId);
    el.watchBtn.setAttribute('aria-label', day.label + ' ' + day.passage + ' 영상을 유튜브에서 보기');

    if (day.shortsId) {
      el.shortsBtn.href = 'https://www.youtube.com/shorts/' + encodeURIComponent(day.shortsId);
      el.shortsBtn.hidden = false;
      el.shortsBtn.title = day.shortsTitle || '';
    } else {
      el.shortsBtn.hidden = true;
      el.shortsBtn.removeAttribute('href');
    }

    document.title = day.label + ' ' + day.passage + ' · 오늘의 매일성경';
  }

  function renderList() {
    el.dayList.innerHTML = '';
    state.data.days.forEach(function (day) {
      var li = document.createElement('li');
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'day-item';
      btn.dataset.date = day.date;
      if (day.date === state.today) btn.classList.add('is-today');
      btn.setAttribute('aria-current', day.date === state.selected ? 'true' : 'false');

      var left = document.createElement('span');
      left.className = 'd-left';
      var d = document.createElement('span');
      d.className = 'd-date';
      d.textContent = day.label;
      if (day.date === state.today) {
        var chip = document.createElement('span');
        chip.className = 'chip-today';
        chip.textContent = '오늘';
        d.appendChild(chip);
      }
      var p = document.createElement('span');
      p.className = 'd-passage';
      p.textContent = day.passage;
      left.appendChild(d);
      left.appendChild(p);

      btn.appendChild(left);
      btn.addEventListener('click', function () { selectDay(day.date, true); });
      li.appendChild(btn);
      el.dayList.appendChild(li);
    });
    el.listCount.textContent = state.data.days.length + '일';
  }

  function selectDay(date, scrollTop) {
    var day = dayByDate(date);
    if (!day) return;
    state.selected = date;
    renderMain(day);
    var buttons = el.dayList.querySelectorAll('.day-item');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute('aria-current', buttons[i].dataset.date === date ? 'true' : 'false');
    }
    try {
      history.replaceState(null, '', '#' + date);
    } catch (e) { /* file:// 등에서 무시 */ }
    if (scrollTop && window.innerWidth < 861) {
      document.getElementById('main-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  /* ── 카톡 문구 ───────────────────────────────────────── */
  function buildKakaoText(day) {
    var pageUrl = (state.data && state.data.pageUrl) || FALLBACK_PAGE;
    var isToday = day.date === state.today;
    var lines = [
      '📖 ' + day.label + (isToday ? ' · 오늘의 매일성경' : ' · 매일성경'),
      day.passage,
      '',
      day.meditation,
      '',
      '▶ 영상 보기: https://youtu.be/' + day.videoId
    ];
    if (day.shortsId) {
      lines.push('📱 새벽 쇼츠: https://www.youtube.com/shorts/' + day.shortsId);
    }
    lines.push('🔗 매일 말씀 모아보기: ' + pageUrl);
    return lines.join('\n');
  }

  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) {
      return false;
    }
  }

  function copyKakao() {
    var day = dayByDate(state.selected);
    if (!day) return;
    var text = buildKakaoText(day);
    var done = function (ok) {
      if (ok) {
        el.copyBtn.classList.add('copied');
        el.copyBtn.innerHTML = '<span aria-hidden="true">✓</span> 복사했어요';
        setTimeout(function () {
          el.copyBtn.classList.remove('copied');
          el.copyBtn.innerHTML = '<span aria-hidden="true">📋</span> 카톡 문구 복사';
        }, 2400);
        toast('카톡 문구를 복사했습니다. 단톡방에 붙여 넣으세요.');
      } else {
        toast('복사가 막혔습니다. 잠시 뒤 다시 눌러 주세요.');
      }
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(legacyCopy(text)); });
    } else {
      done(legacyCopy(text));
    }
  }

  /* ── 새로고침 (캐시 우회) ────────────────────────────── */
  function loadData(cacheBust) {
    var url = 'data.json' + (cacheBust ? '?t=' + Date.now() : '');
    return fetch(url, { cache: 'no-store' }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    });
  }

  function showUpdated() {
    if (!state.data || !state.data.updated) { el.updatedLine.textContent = ''; return; }
    var d = new Date(state.data.updated);
    if (isNaN(d.getTime())) { el.updatedLine.textContent = ''; return; }
    var fmt = new Intl.DateTimeFormat('ko-KR', {
      timeZone: TZ, month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true
    }).format(d);
    el.updatedLine.textContent = '목록 업데이트: ' + fmt + ' (한국 시간)';
  }

  function applyChannelLinks(data) {
    var pl = document.getElementById('playlistLink');
    if (pl && data.channel && data.channel.playlistUrl) pl.href = data.channel.playlistUrl;
  }

  function start() {
    state.today = todayInLA();
    trackVisit();
    loadData(false).then(function (data) {
      state.data = data;
      state.selected = pickInitialDate();
      if (!state.selected) throw new Error('empty');
      applyChannelLinks(data);
      renderList();
      renderMain(dayByDate(state.selected));
      showUpdated();
    }).catch(function () {
      el.dateBadge.textContent = '말씀 목록을 불러오지 못했습니다';
      el.passage.textContent = '잠시 뒤 ↻ 새로고침을 눌러 주세요';
      el.meditation.textContent = '유튜브 채널 @heaven0115 에서는 오늘의 말씀을 바로 보실 수 있습니다.';
      el.player.innerHTML = '';
      el.watchBtn.href = 'https://www.youtube.com/@heaven0115/videos';
    });
  }

  el.copyBtn.addEventListener('click', copyKakao);

  el.refreshBtn.addEventListener('click', function () {
    el.refreshBtn.disabled = true;
    el.refreshBtn.innerHTML = '<span aria-hidden="true">↻</span> 확인 중…';
    loadData(true).then(function (data) {
      state.data = data;
      state.today = todayInLA();
      if (!dayByDate(state.selected)) state.selected = pickInitialDate();
      renderList();
      if (state.selected) renderMain(dayByDate(state.selected));
      showUpdated();
      toast('최신 목록으로 새로고침했습니다.');
    }).catch(function () {
      toast('새로고침에 실패했습니다. 잠시 뒤 다시 눌러 주세요.');
    }).then(function () {
      el.refreshBtn.disabled = false;
      el.refreshBtn.innerHTML = '<span aria-hidden="true">↻</span> 새로고침';
    });
  });

  window.addEventListener('hashchange', function () {
    var date = hashDate();
    if (date && dayByDate(date)) selectDay(date, false);
  });

  /* ── 연락하기 · 연락함 연결 ──────────────────────────── */
  if (el.mailBtn) {
    el.mailBtn.href = 'mailto:' + PASTOR_EMAIL + '?subject=' + encodeURIComponent('[오늘의 매일성경] 문의');
  }
  if (el.contactBtn) el.contactBtn.addEventListener('click', openContact);
  if (el.contactFootBtn) el.contactFootBtn.addEventListener('click', openContact);
  if (el.contactForm) el.contactForm.addEventListener('submit', submitContact);
  if (el.inboxBtn) el.inboxBtn.addEventListener('click', openInbox);
  if (el.inboxForm) {
    el.inboxForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var pin = (el.pinInput.value || '').trim();
      if (!pin) { setFormError(el.pinError, '비밀번호를 입력해 주세요.'); return; }
      loadInbox(pin, false);
    });
  }
  if (el.inboxReload) {
    el.inboxReload.addEventListener('click', function () {
      if (state.inboxPin) loadInbox(state.inboxPin, true);
    });
  }

  Array.prototype.forEach.call(document.querySelectorAll('[data-close]'), function (b) {
    b.addEventListener('click', closeModals);
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && anyModalOpen()) closeModals();
  });

  start();
})();
