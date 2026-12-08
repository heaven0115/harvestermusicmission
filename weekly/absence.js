(function () {
  'use strict';

  var LS_PASS = 'ministry-absence-pass-v1';
  var LS_EXTRA_WEEKS = 'ministry-absence-extra-v1';
  var LS_NOTES = 'ministry-absence-notes-v1';
  var LS_BIG = 'ministry-absence-big-v1';

  var state = {
    unlocked: false,
    loading: false,
    error: '',
    data: null,
    weekDate: '',
    community: '생명',
    filter: 'absent', // 'absent' | 'blank' | 'all'
    sheetFilter: 'all', // 'all' | 'done' | 'undone' (표로 보기 안에서만 쓰는 보기 조건)
    search: '',
    big: localStorage.getItem(LS_BIG) !== '0'
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function loadNotes() {
    try { return JSON.parse(localStorage.getItem(LS_NOTES) || '{}'); } catch (e) { return {}; }
  }
  function saveNotes(obj) {
    try { localStorage.setItem(LS_NOTES, JSON.stringify(obj)); } catch (e) {}
  }
  function loadExtraWeeks() {
    try { return JSON.parse(localStorage.getItem(LS_EXTRA_WEEKS) || '[]'); } catch (e) { return []; }
  }
  function saveExtraWeeks(arr) {
    try { localStorage.setItem(LS_EXTRA_WEEKS, JSON.stringify(arr)); } catch (e) {}
  }

  function b64ToBytes(b64) {
    var bin = atob(b64);
    var arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }

  async function decryptPayload(enc, password) {
    var encUtf8 = new TextEncoder();
    var keyMat = await crypto.subtle.importKey('raw', encUtf8.encode(password), 'PBKDF2', false, ['deriveKey']);
    var aesKey = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: b64ToBytes(enc.salt), iterations: enc.iter || 310000, hash: 'SHA-256' },
      keyMat,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt']
    );
    var plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: b64ToBytes(enc.iv) },
      aesKey,
      b64ToBytes(enc.ct)
    );
    return JSON.parse(new TextDecoder().decode(plainBuf));
  }

  function mergeWeeks(baseData) {
    var weeks = (baseData && baseData.weeks ? baseData.weeks.slice() : []);
    var extras = loadExtraWeeks();
    var map = {};
    weeks.forEach(function (w) { map[w.date] = w; });
    extras.forEach(function (w) { if (w && w.date) map[w.date] = w; });
    var merged = Object.keys(map).sort().reverse().map(function (k) { return map[k]; });
    return { weeks: merged };
  }

  async function tryUnlock(password, remember) {
    state.loading = true;
    state.error = '';
    rerender();
    try {
      var res = await fetch('absence-data.enc.json?v=20261207abs1', { cache: 'no-store' });
      if (!res.ok) throw new Error('데이터 파일을 불러오지 못했습니다.');
      var enc = await res.json();
      var decoded = await decryptPayload(enc, password);
      state.data = mergeWeeks(decoded);
      state.unlocked = true;
      if (state.data.weeks.length && !state.weekDate) {
        state.weekDate = state.data.weeks[0].date;
      }
      if (remember) {
        try { localStorage.setItem(LS_PASS, password); } catch (e) {}
      }
    } catch (e) {
      state.error = '비밀번호가 맞지 않거나 데이터를 열 수 없습니다.';
      try { localStorage.removeItem(LS_PASS); } catch (err) {}
    } finally {
      state.loading = false;
      rerender();
    }
  }

  function currentWeek() {
    if (!state.data || !state.data.weeks.length) return null;
    for (var i = 0; i < state.data.weeks.length; i++) {
      if (state.data.weeks[i].date === state.weekDate) return state.data.weeks[i];
    }
    return state.data.weeks[0];
  }

  function rerender() {
    var host = document.getElementById('absenceRoot');
    if (!host) return;
    host.innerHTML = innerBodyHTML();
    bindInner();
  }

  function heroHTML() {
    return '<section class="hero"><div class="hero-inner">' +
      '<div><p class="eyebrow">Pastoral Care · 교회 결석자 체크</p>' +
      '<h1>공동체 결석자 관리방</h1>' +
      '<p class="lead">공동체별·미배정 결석자를 정리하고, 담당인 생명공동체를 집중 심방합니다.</p></div>' +
      '</div></section>';
  }

  function bodyHTML() {
    return '<div id="absenceRoot" class="abs-root' + (state.big ? ' abs-big' : '') + '">' + innerBodyHTML() + '</div>';
  }

  function innerBodyHTML() {
    if (!state.unlocked) {
      var saved = '';
      try { saved = localStorage.getItem(LS_PASS) || ''; } catch (e) {}
      if (saved && !state.loading && !state.error) {
        setTimeout(function () { tryUnlock(saved, true); }, 10);
        return '<div class="abs-lock"><p>결석자 명단을 여는 중입니다…</p></div>';
      }
      return '<div class="abs-lock">' +
        '<h2>🔒 성도 개인정보 보호 잠금</h2>' +
        '<p class="abs-lock-desc">성도 이름과 연락처 보호를 위해 암호화되어 있습니다. 비밀번호를 입력해 주세요.</p>' +
        (state.error ? '<p class="abs-err">' + esc(state.error) + '</p>' : '') +
        '<form id="absUnlockForm" class="abs-lock-form">' +
        '<input type="password" id="absPassInput" placeholder="비밀번호 입력" autocomplete="current-password" required>' +
        '<label class="abs-rem"><input type="checkbox" id="absRemChk" checked> 이 기기에서 기억하기</label>' +
        '<button type="submit" class="btn-primary"' + (state.loading ? ' disabled' : '') + '>' + (state.loading ? '확인 중…' : '잠금 해제') + '</button>' +
        '</form></div>';
    }

    var wk = currentWeek();
    if (!wk) return '<div class="empty">등록된 주간 결석자 데이터가 없습니다.</div>';

    var weekOpts = state.data.weeks.map(function (w) {
      return '<option value="' + esc(w.date) + '"' + (w.date === wk.date ? ' selected' : '') + '>' + esc(w.label || w.date) + '</option>';
    }).join('');

    var tabs = [
      { id: '생명', label: '🌱 생명공동체 (담당)' },
      { id: '전체요약', label: '📊 전체 요약' },
      { id: '믿음', label: '믿음공동체' },
      { id: '소망', label: '소망공동체' },
      { id: '사랑', label: '사랑공동체' },
      { id: '순미정자', label: '순미정자 (미배정)' }
    ];
    var tabsHTML = tabs.map(function (t) {
      return '<button type="button" class="abs-tab' + (state.community === t.id ? ' on' : '') + '" data-comm="' + esc(t.id) + '">' + esc(t.label) + '</button>';
    }).join('');

    var toolbar = '<div class="abs-toolbar">' +
      '<div class="abs-tleft">' +
        '<select id="absWeekSel" class="status-select">' + weekOpts + '</select>' +
        '<button type="button" class="ghost small" id="absBigBtn">' + (state.big ? '가 보통글씨' : '가+ 큰글씨(18pt)') + '</button>' +
      '</div>' +
      '<div class="abs-tright">' +
        '<button type="button" class="ghost small" id="absUploadBtn">+ 주간 JSON 추가</button>' +
        '<input type="file" id="absUploadFile" accept="application/json,.json" hidden>' +
        '<button type="button" class="ghost small" id="absCsvBtn">📥 엑셀(CSV)</button>' +
      '</div></div>';

    var care = quickCare();
    var xbar = '<div class="abs-xbar">' +
      '<div class="abs-xbar-left">' +
        '<span class="abs-xbar-note">체크 현황 · 연락·심방 완료 <b>' + care.done + '</b> / 미완료 <b>' + care.undone + '</b></span>' +
        '<span class="abs-xbar-help">체크한 내용을 한눈에 보는 표로 정리해 저장·인쇄합니다</span>' +
      '</div>' +
      '<div class="abs-xbar-right">' +
        '<button type="button" class="btn-primary small" id="absSheetBtn">📊 표로 보기</button>' +
        '<button type="button" class="ghost small" id="absPdfBtn">📄 PDF 저장</button>' +
        '<button type="button" class="ghost small" id="absWordBtn">📝 Word 저장</button>' +
        '<button type="button" class="ghost small" id="absPrintBtn">🖨️ 인쇄</button>' +
      '</div></div>';

    var contentHTML = '';
    if (state.community === '전체요약') {
      contentHTML = summaryViewHTML(wk);
    } else {
      contentHTML = communityViewHTML(wk, state.community);
    }

    return toolbar + xbar + '<div class="abs-tabs">' + tabsHTML + '</div>' + '<div id="absPrintArea">' + contentHTML + '</div>';
  }

  function summaryViewHTML(wk) {
    var order = [
      { id: '생명', label: '🌱 생명공동체 (담당)' },
      { id: '믿음', label: '믿음공동체' },
      { id: '소망', label: '소망공동체' },
      { id: '사랑', label: '사랑공동체' },
      { id: '순미정자', label: '순미정자 (미배정)' }
    ];
    var tot = { total: 0, attended: 0, absent_all: 0, absent_blank: 0, absent_reason: 0, absent_sick: 0, long_term: 0 };
    var rows = order.map(function (o) {
      var s = wk.summary[o.id] || { total: 0, attended: 0, absent_all: 0, absent_blank: 0, absent_reason: 0, absent_sick: 0, long_term: 0 };
      Object.keys(tot).forEach(function (k) { tot[k] += (s[k] || 0); });
      return '<tr class="' + (o.id === '생명' ? 'abs-life-row' : '') + '">' +
        '<td><button type="button" class="abs-link-btn" data-jump="' + esc(o.id) + '">' + esc(o.label) + '</button></td>' +
        '<td>' + s.total + '</td><td>' + s.attended + '</td>' +
        '<td><strong>' + s.absent_all + '</strong></td>' +
        '<td class="c-red">' + s.absent_blank + '</td>' +
        '<td>' + s.absent_reason + '</td><td>' + s.absent_sick + '</td><td>' + s.long_term + '</td></tr>';
    }).join('');
    return '<div class="abs-card">' +
      '<h3>' + esc(wk.label || wk.date) + ' · 공동체별 출결 요약</h3>' +
      '<div class="abs-table-wrap"><table class="abs-table"><thead><tr>' +
      '<th>공동체</th><th>전체</th><th>출석</th><th>총 결석</th><th>미체크(연락)</th><th>사유</th><th>환우·양로</th><th>장결·타교회</th>' +
      '</tr></thead><tbody>' + rows +
      '<tr class="abs-tot-row"><td>합계</td><td>' + tot.total + '</td><td>' + tot.attended + '</td><td><strong>' + tot.absent_all + '</strong></td>' +
      '<td class="c-red">' + tot.absent_blank + '</td><td>' + tot.absent_reason + '</td><td>' + tot.absent_sick + '</td><td>' + tot.long_term + '</td></tr>' +
      '</tbody></table></div></div>';
  }

  function communityViewHTML(wk, comm) {
    var all = wk.items.filter(function (x) { return x.community === comm; });
    var s = wk.summary[comm] || {};
    var notes = loadNotes();
    var isLife = comm === '생명';

    // 교구/순별 미니 현황 (생명공동체 집중)
    var sunHtml = '';
    if (isLife) {
      var sunMap = {};
      all.forEach(function (x) {
        var k = x.district + ' ' + x.sun;
        if (!sunMap[k]) sunMap[k] = { total: 0, att: 0, blank: 0, names: [] };
        sunMap[k].total++;
        if (x.status === '출석') sunMap[k].att++;
        else {
          if (x.status === '결석(미체크)') sunMap[k].blank++;
          sunMap[k].names.push(x.name.split('/')[0].trim() + (x.reason ? '(' + x.reason + ')' : ''));
        }
      });
      sunHtml = '<div class="abs-sun-grid">' + Object.keys(sunMap).map(function (k) {
        var g = sunMap[k];
        return '<div class="abs-sun-box' + (g.blank > 0 ? ' has-abs' : '') + '">' +
          '<div class="abs-sun-top"><strong>' + esc(k) + '</strong><span>' + g.att + '/' + g.total + ' 출석</span></div>' +
          '<div class="abs-sun-sub">' + (g.names.length ? '결석: ' + esc(g.names.join(', ')) : '전원 출석') + '</div></div>';
      }).join('') + '</div>';
    }

    // 필터링
    var q = state.search.trim().toLowerCase();
    var filtered = all.filter(function (x) {
      if (state.filter === 'absent' && x.status === '출석') return false;
      if (state.filter === 'blank' && x.status !== '결석(미체크)') return false;
      if (q) {
        var hay = (x.name + ' ' + x.phone + ' ' + x.district + ' ' + x.sun + ' ' + x.note + ' ' + x.reason).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });

    var order = { '결석(미체크)': 0, '결석(사유)': 1, '결석(환우·양로)': 2, '장결·타교회': 3, '출석': 4 };
    filtered.sort(function (a, b) {
      var d = (order[a.status] || 9) - (order[b.status] || 9);
      if (d !== 0) return d;
      return (a.district + a.sun + a.name).localeCompare(b.district + b.sun + b.name, 'ko');
    });

    var listHtml = filtered.map(function (x) {
      var nKey = wk.date + '_' + x.id;
      var rec = notes[nKey] || { done: false, memo: '' };
      var badgeCls = x.status === '결석(미체크)' ? 'b-red' :
        (x.status === '결석(사유)' ? 'b-amber' :
        (x.status === '결석(환우·양로)' ? 'b-blue' :
        (x.status === '출석' ? 'b-green' : 'b-gray')));
      var loc = x.sun && x.sun !== '-' ? (x.district + ' ' + x.sun) : '미배정';
      var tel = x.phone ? x.phone.split('/')[0].replace(/[^0-9]/g, '') : '';
      var smsBody = encodeURIComponent('안녕하세요, 세리토스 장로교회 유효석 목사입니다. 주일 예배에 못 뵈어 안부 여쭙니다. 평안한 한 주 보내시길 기도합니다.');
      var phoneBtn = tel
        ? '<a class="abs-tel" href="tel:' + esc(tel) + '">📞 ' + esc(x.phone) + '</a>' +
          '<a class="abs-sms" href="sms:' + esc(tel) + '?&body=' + smsBody + '">💬 문자</a>'
        : '<span class="abs-nophone">연락처 없음</span>';
      var stLabel = x.status === '출석' ? ('출석 (' + x.service + '부)') : x.status;

      return '<div class="abs-item' + (rec.done ? ' is-done' : '') + '">' +
        '<div class="abs-item-head">' +
          '<span class="abs-loc">' + esc(loc) + '</span>' +
          '<span class="abs-badge ' + badgeCls + '">' + esc(stLabel) + '</span>' +
          (x.role ? '<span class="abs-role">' + esc(x.role) + '</span>' : '') +
        '</div>' +
        '<div class="abs-item-main">' +
          '<strong class="abs-name">' + esc(x.name) + '</strong>' +
          '<div class="abs-phone-row">' + phoneBtn + '</div>' +
          (x.note || x.reason ? '<p class="abs-reason">메모: ' + esc(x.note || x.reason) + '</p>' : '') +
        '</div>' +
        (x.status !== '출석' ? (
          '<div class="abs-care">' +
            '<label class="abs-done-lbl"><input type="checkbox" class="abs-done-chk" data-nkey="' + esc(nKey) + '"' + (rec.done ? ' checked' : '') + '> 연락·심방 완료</label>' +
            '<input type="text" class="abs-memo-inp" data-nkey="' + esc(nKey) + '" placeholder="심방/통화 메모 입력..." value="' + esc(rec.memo || '') + '">' +
          '</div>'
        ) : '') +
        '</div>';
    }).join('');

    if (!filtered.length) listHtml = '<div class="empty">조건에 해당하는 명단이 없습니다.</div>';

    var statsBar = '<div class="abs-stats">' +
      '<span>전체 <b>' + (s.total || 0) + '</b></span>' +
      '<span>출석 <b>' + (s.attended || 0) + '</b></span>' +
      '<span class="c-red">미체크(연락필요) <b>' + (s.absent_blank || 0) + '</b></span>' +
      '<span>사유 <b>' + (s.absent_reason || 0) + '</b></span>' +
      '<span>환우·양로 <b>' + (s.absent_sick || 0) + '</b></span>' +
      '</div>';

    var filterBar = '<div class="abs-fbar">' +
      '<div class="abs-pills">' +
        '<button type="button" class="pill' + (state.filter === 'absent' ? ' on' : '') + '" data-flt="absent">결석자 전체</button>' +
        '<button type="button" class="pill' + (state.filter === 'blank' ? ' on' : '') + '" data-flt="blank">연락필요(미체크)만</button>' +
        '<button type="button" class="pill' + (state.filter === 'all' ? ' on' : '') + '" data-flt="all">출석 포함 전체</button>' +
      '</div>' +
      '<label class="search"><input type="search" id="absSearch" placeholder="이름·전화·순 검색" value="' + esc(state.search) + '"></label>' +
      '</div>';

    return '<div class="abs-card">' +
      '<h3>' + esc(comm === '생명' ? '🌱 생명공동체 (담당 집중관리)' : (comm === '순미정자' ? '순미정자 (미배정)' : comm + '공동체')) + ' · ' + esc(wk.label || wk.date) + '</h3>' +
      statsBar + sunHtml + filterBar +
      '<div class="abs-list">' + listHtml + '</div>' +
      '</div>';
  }

  /* ================= 결석자 체크표 (표로 보기 · PDF · Word · 인쇄) =================
     목록에서 체크한 「연락·심방 완료」와 입력한 「심방/통화 메모」를 그대로 담아
     한눈에 보는 표로 만들고 PDF·Word로 저장하거나 표 그대로 인쇄합니다.
     표는 카드가 아니라 줄 단위로 나누어 쪽을 넘기므로 행이 페이지 경계에서 잘리지 않습니다. */

  var ABS_COMMS_ALL = ['생명', '믿음', '소망', '사랑', '순미정자'];
  var ABS_STATUS_ORDER = { '결석(미체크)': 0, '결석(사유)': 1, '결석(환우·양로)': 2, '장결·타교회': 3, '출석': 4 };
  var ABS_COLS = ['번호', '교구/순', '이름(직분)', '상태', '연락처', '사유/비고', '심방·연락', '심방 메모'];
  var ABS_COL_W = ['5%', '10%', '15%', '11%', '13%', '15%', '9%', '22%'];
  var ABS_PAGE_W = 1123, ABS_PAGE_H = 794, ABS_PAGE_PAD = 40;   /* A4 가로 · 96dpi (1123×794) */
  var absPdfBusy = false;

  function commFull(id) {
    if (id === '생명') return '생명공동체';
    if (id === '순미정자') return '순미정자';
    return id + '공동체';
  }
  function commShort(id) {
    return id === '순미정자' ? '미배정' : id;
  }
  function absStatusText(x) {
    if (x.status === '출석') return x.service ? ('출석(' + x.service + '부)') : '출석';
    if (x.status === '결석(미체크)') return '미체크(연락필요)';
    if (x.status === '결석(사유)') return '사유 결석';
    if (x.status === '결석(환우·양로)') return '환우·양로';
    return x.status || '';
  }
  function absFilterText() {
    var t = state.filter === 'blank' ? '연락필요(미체크)만'
      : (state.filter === 'all' ? '출석 포함 전체' : '결석자 전체');
    if (state.search) t += ' · 검색 "' + state.search + '"';
    if (state.sheetFilter === 'done') t += ' · 심방·연락 완료만';
    else if (state.sheetFilter === 'undone') t += ' · 심방·연락 미완료만';
    return t;
  }

  var absToastTimer = null;
  function toastMsg(msg) {
    var el = document.getElementById('absToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'absToast';
      el.className = 'toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(absToastTimer);
    absToastTimer = setTimeout(function () { el.classList.remove('show'); }, 2800);
  }

  /* 화면에 입력 중인(아직 blur 되지 않은) 체크·메모도 저장본에 합칩니다. */
  function syncNotesFromDOM() {
    var notes = loadNotes();
    var changed = false;
    Array.prototype.forEach.call(document.querySelectorAll('.abs-done-chk'), function (chk) {
      var k = chk.getAttribute('data-nkey');
      notes[k] = notes[k] || {};
      if (!!notes[k].done !== !!chk.checked) { notes[k].done = !!chk.checked; changed = true; }
    });
    Array.prototype.forEach.call(document.querySelectorAll('.abs-memo-inp'), function (inp) {
      var k = inp.getAttribute('data-nkey');
      notes[k] = notes[k] || {};
      if (String(notes[k].memo || '') !== String(inp.value || '')) { notes[k].memo = inp.value; changed = true; }
    });
    if (changed) saveNotes(notes);
    return notes;
  }

  function careCounts(comms, wk, notes) {
    var res = { done: 0, undone: 0, memo: 0 };
    (wk.items || []).forEach(function (x) {
      if (comms.indexOf(x.community) === -1) return;
      if (x.status === '출석') return;
      var rec = notes[wk.date + '_' + x.id] || {};
      if (rec.done) res.done++; else res.undone++;
      if (rec.memo) res.memo++;
    });
    return res;
  }
  function quickCare() {
    var wk = currentWeek();
    if (!wk) return { done: 0, undone: 0, memo: 0 };
    var comms = state.community === '전체요약' ? ABS_COMMS_ALL.slice() : [state.community];
    return careCounts(comms, wk, loadNotes());
  }

  function updateXNote() {
    var el = document.querySelector('#absenceRoot .abs-xbar-note');
    if (!el) return;
    var c = quickCare();
    el.innerHTML = '체크 현황 · 연락·심방 완료 <b>' + c.done + '</b> / 미완료 <b>' + c.undone + '</b>';
  }

  /* 지금 화면(주차·공동체·필터·검색)에 맞춘 표 한 벌을 만듭니다. */
  function sheetModel() {
    var wk = currentWeek();
    if (!wk) return null;
    var comms = state.community === '전체요약' ? ABS_COMMS_ALL.slice() : [state.community];
    var notes = syncNotesFromDOM();
    var all = [];
    comms.forEach(function (c) {
      (wk.items || []).forEach(function (x) { if (x.community === c) all.push(x); });
    });
    var q = String(state.search || '').trim().toLowerCase();
    var shown = all.filter(function (x) {
      if (state.filter === 'absent' && x.status === '출석') return false;
      if (state.filter === 'blank' && x.status !== '결석(미체크)') return false;
      if (q) {
        var hay = (x.name + ' ' + x.phone + ' ' + x.district + ' ' + x.sun + ' ' + x.note + ' ' + x.reason).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    var cIdx = {};
    comms.forEach(function (c, i) { cIdx[c] = i; });
    shown.sort(function (a, b) {
      var d = (cIdx[a.community] || 0) - (cIdx[b.community] || 0);
      if (d) return d;
      d = (ABS_STATUS_ORDER[a.status] == null ? 9 : ABS_STATUS_ORDER[a.status]) -
          (ABS_STATUS_ORDER[b.status] == null ? 9 : ABS_STATUS_ORDER[b.status]);
      if (d) return d;
      return (a.district + ' ' + a.sun + ' ' + a.name).localeCompare(b.district + ' ' + b.sun + ' ' + b.name, 'ko');
    });
    var stats = { total: 0, attended: 0, absent_all: 0, absent_blank: 0, absent_reason: 0, absent_sick: 0, long_term: 0 };
    comms.forEach(function (c) {
      var s = (wk.summary && wk.summary[c]) || {};
      Object.keys(stats).forEach(function (k) { stats[k] += (s[k] || 0); });
    });
    var rows = shown.map(function (x, i) {
      var rec = notes[wk.date + '_' + x.id] || {};
      return {
        no: i + 1,
        comm: x.community,
        commShort: commShort(x.community),
        loc: (x.sun && x.sun !== '-') ? (x.district + ' ' + x.sun) : '미배정',
        name: x.name || '',
        role: x.role || '',
        status: x.status,
        statusText: absStatusText(x),
        phone: x.phone || '',
        reason: x.note || x.reason || '',
        attended: x.status === '출석',
        done: !!rec.done,
        memo: rec.memo || ''
      };
    });
    return {
      wk: wk,
      commLabel: state.community === '전체요약' ? '전체 공동체' : commFull(state.community),
      commFile: state.community === '전체요약' ? '전체' : commFull(state.community),
      weekText: wk.label || wk.date,
      rows: rows,
      stats: stats,
      care: careCounts(comms, wk, notes),
      filterText: absFilterText(),
      withComm: state.community === '전체요약'
    };
  }

  function sheetColgroupHTML() {
    return '<colgroup>' + ABS_COL_W.map(function (w) { return '<col style="width:' + w + '">'; }).join('') + '</colgroup>';
  }
  function sheetTheadHTML() {
    return '<thead><tr>' + ABS_COLS.map(function (c) { return '<th>' + c + '</th>'; }).join('') + '</tr></thead>';
  }
  function sheetRowCells(r, withComm) {
    var who = esc(r.name) + (r.role ? ' (' + esc(r.role) + ')' : '');
    var loc = esc(withComm ? (r.commShort + ' ' + r.loc) : r.loc);
    var care = r.attended ? '—' : (r.done ? '✅ 완료' : '☐ 미완료');
    return '<td class="c">' + r.no + '</td>' +
      '<td class="c">' + loc + '</td>' +
      '<td>' + who + '</td>' +
      '<td class="c">' + esc(r.statusText) + '</td>' +
      '<td class="c">' + esc(r.phone) + '</td>' +
      '<td>' + esc(r.reason) + '</td>' +
      '<td class="c' + (r.done ? ' c-done' : '') + '">' + care + '</td>' +
      '<td>' + esc(r.memo) + '</td>';
  }
  function sheetRowHTML(r, withComm) {
    return '<tr class="' + (r.done ? 'abs-tr-done' : '') + (r.attended ? ' abs-tr-att' : '') + '">' +
      sheetRowCells(r, withComm) + '</tr>';
  }
  function sheetRowsFor(sheet) {
    if (state.sheetFilter === 'done') return sheet.rows.filter(function (r) { return r.done && !r.attended; });
    if (state.sheetFilter === 'undone') return sheet.rows.filter(function (r) { return !r.done && !r.attended; });
    return sheet.rows;
  }
  function sheetStatsText(sheet) {
    var s = sheet.stats;
    return '전체 ' + s.total + ' · 출석 ' + s.attended + ' · 미체크(연락필요) ' + s.absent_blank +
      ' · 사유 ' + s.absent_reason + ' · 환우·양로 ' + s.absent_sick + ' · 장결·타교회 ' + s.long_term;
  }
  function sheetCareText(sheet) {
    return '심방·연락 완료 ' + sheet.care.done + '건 / 미완료 ' + sheet.care.undone + '건' +
      (sheet.care.memo ? (' · 메모 ' + sheet.care.memo + '건') : '');
  }
  function sheetStatsHTML(sheet) {
    var s = sheet.stats;
    return '<div class="abs-sheet-stats">' +
      '<span>전체 <b>' + s.total + '</b></span>' +
      '<span>출석 <b>' + s.attended + '</b></span>' +
      '<span class="c-red">미체크(연락필요) <b>' + s.absent_blank + '</b></span>' +
      '<span>사유 <b>' + s.absent_reason + '</b></span>' +
      '<span>환우·양로 <b>' + s.absent_sick + '</b></span>' +
      '<span class="c-done">심방·연락 완료 <b>' + sheet.care.done + '</b></span>' +
      '<span>미완료 <b>' + sheet.care.undone + '</b></span>' +
      '</div>';
  }
  function sheetFileName(sheet, ext) {
    var name = '결석자_체크표_' + sheet.commFile + '_' + sheet.wk.date + '.' + ext;
    return name.replace(/[\\/:*?"<>|]/g, '_');
  }

  /* ---------- 표로 보기 (모달) ---------- */
  function sheetBodyHTML(sheet) {
    var rows = sheetRowsFor(sheet);
    var body = rows.map(function (r) { return sheetRowHTML(r, sheet.withComm); }).join('');
    if (!body) body = '<tr><td colspan="8" class="abs-sheet-empty">조건에 해당하는 명단이 없습니다.</td></tr>';
    var n = { all: sheet.rows.length, done: 0, undone: 0 };
    sheet.rows.forEach(function (r) { if (r.attended) return; if (r.done) n.done++; else n.undone++; });
    return '<div class="abs-sheet-head">' +
        '<h4>공동체 결석자 체크표</h4>' +
        '<p class="abs-sheet-sub">' + esc(sheet.commLabel) + ' · ' + esc(sheet.weekText) + '</p>' +
        sheetStatsHTML(sheet) +
        '<p class="abs-sheet-cond">표시 조건: ' + esc(sheet.filterText) + ' · 표 ' + n.all + '명</p>' +
      '</div>' +
      '<div class="abs-pills abs-sheet-pills">' +
        '<button type="button" class="pill' + (state.sheetFilter === 'all' ? ' on' : '') + '" data-sflt="all">전체 ' + n.all + '</button>' +
        '<button type="button" class="pill' + (state.sheetFilter === 'done' ? ' on' : '') + '" data-sflt="done">✅ 완료 ' + n.done + '</button>' +
        '<button type="button" class="pill' + (state.sheetFilter === 'undone' ? ' on' : '') + '" data-sflt="undone">☐ 미완료 ' + n.undone + '</button>' +
      '</div>' +
      '<div class="abs-sheet-wrap"><table class="abs-sheet-table">' + sheetColgroupHTML() + sheetTheadHTML() +
        '<tbody>' + body + '</tbody></table></div>' +
      '<p class="abs-sheet-hint">목록에서 체크한 「연락·심방 완료」와 입력한 메모가 그대로 반영됩니다. 위 PDF·Word 버튼으로 이 표를 저장하거나 그대로 인쇄할 수 있습니다.</p>';
  }
  function bindSheetFilters() {
    Array.prototype.forEach.call(document.querySelectorAll('#absSheetBack [data-sflt]'), function (b) {
      b.addEventListener('click', function () {
        state.sheetFilter = b.getAttribute('data-sflt') || 'all';
        refreshSheetBody();
      });
    });
  }
  function refreshSheetBody() {
    var body = document.getElementById('absSheetBody');
    if (!body) return;
    var sheet = sheetModel();
    if (!sheet) return;
    body.innerHTML = sheetBodyHTML(sheet);
    bindSheetFilters();
  }
  function closeSheetModal() {
    var back = document.getElementById('absSheetBack');
    if (back && back.parentNode) back.parentNode.removeChild(back);
    document.removeEventListener('keydown', absSheetKey);
    state.sheetFilter = 'all';   /* 표를 닫으면 보기 조건을 원래대로 돌려 둡니다 */
  }
  function absSheetKey(e) { if (e.key === 'Escape') closeSheetModal(); }
  function openSheetModal() {
    var sheet = sheetModel();
    if (!sheet) { toastMsg('결석자 데이터를 불러오지 못했습니다.'); return; }
    var root = document.getElementById('modalRoot') || document.body;
    closeSheetModal();
    var back = document.createElement('div');
    back.className = 'modal-back abs-sheet-back';
    back.id = 'absSheetBack';
    back.innerHTML = '<div class="modal abs-sheet-modal" role="dialog" aria-modal="true">' +
      '<div class="doc-bar">' +
        '<div class="doc-bar-t"><strong>📊 결석자 체크표</strong><span>' + esc(sheet.commLabel) + ' · ' + esc(sheet.weekText) + '</span></div>' +
        '<div class="doc-bar-b">' +
          '<button type="button" class="btn-solid" data-sx="pdf">📄 PDF 저장</button>' +
          '<button type="button" class="btn-line" data-sx="word">📝 Word 저장</button>' +
          '<button type="button" class="btn-line" data-sx="print">🖨️ 인쇄</button>' +
          '<button type="button" class="btn-line" data-sx="close">닫기</button>' +
        '</div>' +
      '</div>' +
      '<div class="abs-sheet-body" id="absSheetBody">' + sheetBodyHTML(sheet) + '</div>' +
      '</div>';
    root.appendChild(back);
    document.addEventListener('keydown', absSheetKey);
    back.addEventListener('click', function (e) { if (e.target === back) closeSheetModal(); });
    Array.prototype.forEach.call(back.querySelectorAll('[data-sx]'), function (b) {
      b.addEventListener('click', function () {
        var act = b.getAttribute('data-sx');
        if (act === 'close') { closeSheetModal(); return; }
        if (act === 'pdf') { exportSheetPdf(); return; }
        if (act === 'word') { exportSheetWord(); return; }
        if (act === 'print') { printSheet(); return; }
      });
    });
    bindSheetFilters();
  }

  /* ---------- 파일 저장 도우미 ---------- */
  function absDownload(blob, filename) {
    try {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        if (a.parentNode) a.parentNode.removeChild(a);
        URL.revokeObjectURL(url);
      }, 4000);
    } catch (e) {
      toastMsg('파일 저장에 실패했습니다.');
    }
  }
  function saveAbsBlob(blob, filename, mime) {
    var file = null;
    try { file = new File([blob], filename, { type: mime }); } catch (e) { file = null; }
    if (isStandalone() && file && navigator.share && navigator.canShare) {
      try {
        if (navigator.canShare({ files: [file] })) {
          return navigator.share({ files: [file], title: filename }).then(function () {
            toastMsg('파일을 내보냈습니다 · ' + filename);
          }, function (err) {
            if (err && err.name === 'AbortError') return;
            absDownload(blob, filename);
          });
        }
      } catch (e) {}
    }
    absDownload(blob, filename);
    return Promise.resolve();
  }

  var ABS_LIBS = {};
  function absLoadScript(key, url) {
    if (ABS_LIBS[key]) return ABS_LIBS[key];
    ABS_LIBS[key] = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = url;
      s.async = true;
      s.onload = function () { resolve(true); };
      s.onerror = function () { delete ABS_LIBS[key]; reject(new Error('도구 연결 실패')); };
      document.head.appendChild(s);
    });
    return ABS_LIBS[key];
  }
  function ensureAbsPdfLibs() {
    var jobs = [];
    if (!window.html2canvas) jobs.push(absLoadScript('h2c', 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js'));
    if (!(window.jspdf && window.jspdf.jsPDF)) jobs.push(absLoadScript('jspdf', 'https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js'));
    return Promise.all(jobs).then(function () {
      if (!window.html2canvas || !(window.jspdf && window.jspdf.jsPDF)) throw new Error('PDF 도구를 불러오지 못했습니다.');
    });
  }

  /* ---------- PDF (한 쪽씩 나누어 그려 행이 잘리지 않게) ---------- */
  function buildSheetPages(sheet) {
    var W = ABS_PAGE_W, H = ABS_PAGE_H, PAD = ABS_PAGE_PAD;
    var stage = document.createElement('div');
    stage.className = 'abs-stage';
    document.body.appendChild(stage);

    function makePage(pageNo) {
      var pg = document.createElement('div');
      pg.className = 'abs-pg';
      pg.style.width = W + 'px';
      pg.style.height = H + 'px';
      pg.style.padding = PAD + 'px';
      var head = document.createElement('div');
      head.className = 'abs-pg-head';
      head.innerHTML =
        '<div class="abs-pg-title">📊 결석자 체크표</div>' +
        '<div class="abs-pg-sub">' + esc(sheet.commLabel) + ' · ' + esc(sheet.weekText) +
          (pageNo > 1 ? ' · <span class="abs-pg-cont">계속</span>' : '') + '</div>' +
        '<div class="abs-pg-stats">' + esc(sheetStatsText(sheet)) + '</div>' +
        '<div class="abs-pg-stats abs-pg-care">' + esc(sheetCareText(sheet)) + '</div>' +
        (pageNo === 1 ? '<div class="abs-pg-cond">표시 조건: ' + esc(sheet.filterText) + '</div>' : '');
      var wrap = document.createElement('div');
      wrap.className = 'abs-pg-bodywrap';
      var tbl = document.createElement('table');
      tbl.className = 'abs-sheet-table abs-pg-table';
      tbl.innerHTML = sheetColgroupHTML() + sheetTheadHTML() + '<tbody></tbody>';
      wrap.appendChild(tbl);
      var foot = document.createElement('div');
      foot.className = 'abs-pg-foot';
      foot.innerHTML = '<span>세리토스장로교회 · 결석자 체크표</span><span class="abs-pg-num"></span>';
      pg.appendChild(head);
      pg.appendChild(wrap);
      pg.appendChild(foot);
      stage.appendChild(pg);
      return { pg: pg, wrap: wrap, tbody: tbl.querySelector('tbody') };
    }

    var rows = sheetRowsFor(sheet);
    var pages = [];
    var idx = 0;
    if (!rows.length) {
      var p0 = makePage(1);
      var tr0 = document.createElement('tr');
      tr0.innerHTML = '<td colspan="8" class="abs-sheet-empty">조건에 해당하는 명단이 없습니다.</td>';
      p0.tbody.appendChild(tr0);
      pages.push(p0.pg);
    } else {
      while (idx < rows.length && pages.length < 200) {
        var p = makePage(pages.length + 1);
        var added = 0;
        while (idx < rows.length) {
          var tr = document.createElement('tr');
          tr.className = (rows[idx].done ? 'abs-tr-done' : '') + (rows[idx].attended ? ' abs-tr-att' : '');
          tr.innerHTML = sheetRowCells(rows[idx], sheet.withComm);
          p.tbody.appendChild(tr);
          if (p.wrap.scrollHeight > p.wrap.clientHeight + 1) {
            if (added === 0) { idx++; added++; break; }   /* 한 줄이 한 쪽보다 길어도 잘라내지 않습니다 */
            p.tbody.removeChild(tr);
            break;
          }
          idx++;
          added++;
        }
        pages.push(p.pg);
        if (!added) break;
      }
    }
    pages.forEach(function (pg, i) {
      var num = pg.querySelector('.abs-pg-num');
      if (num) num.textContent = (i + 1) + ' / ' + pages.length + '쪽';
    });
    return { stage: stage, pages: pages };
  }

  function exportSheetPdf() {
    if (absPdfBusy) { toastMsg('PDF를 만드는 중입니다 — 잠시만 기다려 주세요.'); return; }
    var sheet = sheetModel();
    if (!sheet) { toastMsg('결석자 데이터를 불러오지 못했습니다.'); return; }
    absPdfBusy = true;
    toastMsg('PDF 만드는 중입니다…');
    var stage = null;
    ensureAbsPdfLibs()
      .then(function () {
        return (document.fonts && document.fonts.ready) ? document.fonts.ready : null;
      })
      .then(function () {
        var built = buildSheetPages(sheet);
        stage = built.stage;
        var canvases = [];
        var chain = Promise.resolve();
        built.pages.forEach(function (pg) {
          chain = chain.then(function () {
            return window.html2canvas(pg, {
              scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false,
              width: ABS_PAGE_W, height: ABS_PAGE_H, windowWidth: 1400, windowHeight: 1000,
              scrollX: 0, scrollY: 0
            });
          }).then(function (c) { canvases.push(c); });
        });
        return chain.then(function () {
          var JsPDF = window.jspdf.jsPDF;
          var pdf = new JsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
          canvases.forEach(function (c, i) {
            if (i) pdf.addPage('a4', 'landscape');
            pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 297, 210, 'p' + i, 'FAST');
          });
          var blob = pdf.output('blob');
          var name = sheetFileName(sheet, 'pdf');
          return saveAbsBlob(blob, name, 'application/pdf').then(function () {
            toastMsg('PDF를 저장했습니다 · ' + canvases.length + '쪽');
          });
        });
      })
      ['catch'](function (err) {
        toastMsg('PDF를 만들지 못했습니다 — ' + (err && err.message ? err.message : '알 수 없음'));
      })
      .then(function () {
        if (stage && stage.parentNode) stage.parentNode.removeChild(stage);
        absPdfBusy = false;
      });
  }

  /* ---------- Word (.doc · UTF-8 HTML) ---------- */
  function wordDocHTML(sheet, rows) {
    var trs = rows.map(function (r) {
      var who = esc(r.name) + (r.role ? ' (' + esc(r.role) + ')' : '');
      var loc = esc(sheet.withComm ? (r.commShort + ' ' + r.loc) : r.loc);
      var care = r.attended ? '—' : (r.done ? '✅ 완료' : '☐ 미완료');
      return '<tr' + (r.done ? ' class="done"' : '') + '>' +
        '<td class="c">' + r.no + '</td>' +
        '<td class="c">' + loc + '</td>' +
        '<td>' + who + '</td>' +
        '<td class="c">' + esc(r.statusText) + '</td>' +
        '<td class="c">' + esc(r.phone) + '</td>' +
        '<td>' + esc(r.reason) + '</td>' +
        '<td class="c">' + care + '</td>' +
        '<td>' + esc(r.memo) + '</td>' +
        '</tr>';
    }).join('');
    if (!trs) trs = '<tr><td colspan="8" class="c">조건에 해당하는 명단이 없습니다.</td></tr>';
    var cols = ABS_COL_W.map(function (w) { return '<col style="width:' + w + '">'; }).join('');
    var head = ABS_COLS.map(function (c) { return '<th>' + c + '</th>'; }).join('');
    return '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">' +
      '<head><meta http-equiv="Content-Type" content="text/html; charset=utf-8">' +
      '<title>결석자 체크표</title>' +
      '<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->' +
      '<style>' +
      '@page{size:29.7cm 21cm;mso-page-orientation:landscape;margin:1cm 1.1cm;}' +
      'body{font-family:"맑은 고딕","Malgun Gothic","Noto Sans KR",sans-serif;font-size:10pt;color:#111;}' +
      'h1{font-size:16pt;color:#1F5B3F;margin:0 0 3pt;}' +
      'p.sub{font-size:10.5pt;color:#374151;margin:0 0 5pt;}' +
      'p.stat{font-size:9.5pt;margin:0 0 2pt;}' +
      'p.cond{font-size:8.5pt;color:#555;margin:2pt 0 8pt;}' +
      'table{border-collapse:collapse;width:100%;}' +
      'th,td{border:0.75pt solid #777;padding:2.5pt 3.5pt;font-size:8.8pt;vertical-align:middle;}' +
      'th{background:#E8F3EC;color:#12251A;font-weight:bold;}' +
      'td.c{text-align:center;}' +
      'tr.done td{background:#F0FDF4;}' +
      'p.foot{font-size:7.5pt;color:#777;margin-top:6pt;}' +
      '</style></head><body>' +
      '<h1>결석자 체크표</h1>' +
      '<p class="sub">' + esc(sheet.commLabel) + ' · ' + esc(sheet.weekText) + '</p>' +
      '<p class="stat">' + esc(sheetStatsText(sheet)) + '</p>' +
      '<p class="stat"><b>' + esc(sheetCareText(sheet)) + '</b></p>' +
      '<p class="cond">표시 조건: ' + esc(sheet.filterText) + '</p>' +
      '<table><colgroup>' + cols + '</colgroup><thead><tr>' + head + '</tr></thead><tbody>' + trs + '</tbody></table>' +
      '<p class="foot">세리토스장로교회 · 결석자 체크표 · ' + esc(sheet.weekText) + '</p>' +
      '</body></html>';
  }

  function exportSheetWord() {
    var sheet = sheetModel();
    if (!sheet) { toastMsg('결석자 데이터를 불러오지 못했습니다.'); return; }
    try {
      var html = wordDocHTML(sheet, sheetRowsFor(sheet));
      var blob = new Blob(['\ufeff' + html], { type: 'application/msword;charset=utf-8' });
      var name = sheetFileName(sheet, 'doc');
      saveAbsBlob(blob, name, 'application/msword').then(function () {
        toastMsg('Word 파일을 저장했습니다 · ' + name);
      });
    } catch (e) {
      toastMsg('Word 파일을 만들지 못했습니다.');
    }
  }

  /* ---------- 인쇄 (표 그대로 · 행 잘림 없이) ---------- */
  function buildPrintDoc() {
    var sheet = sheetModel();
    if (!sheet) { toastMsg('결석자 데이터를 불러오지 못했습니다.'); return null; }
    var old = document.getElementById('absPrintDoc');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var rows = sheetRowsFor(sheet);
    var body = rows.map(function (r) { return sheetRowHTML(r, sheet.withComm); }).join('');
    if (!body) body = '<tr><td colspan="8" class="abs-sheet-empty">조건에 해당하는 명단이 없습니다.</td></tr>';
    var doc = document.createElement('div');
    doc.id = 'absPrintDoc';
    doc.className = 'abs-print-doc';
    doc.innerHTML =
      '<div class="abs-print-head">' +
        '<h1>결석자 체크표</h1>' +
        '<p class="abs-print-sub">' + esc(sheet.commLabel) + ' · ' + esc(sheet.weekText) + '</p>' +
        '<p class="abs-print-stats">' + esc(sheetStatsText(sheet)) + '</p>' +
        '<p class="abs-print-stats"><b>' + esc(sheetCareText(sheet)) + '</b></p>' +
        '<p class="abs-print-cond">표시 조건: ' + esc(sheet.filterText) + '</p>' +
      '</div>' +
      '<table class="abs-sheet-table abs-print-table">' + sheetColgroupHTML() +
        '<thead><tr class="abs-ttl"><th colspan="8">결석자 체크표 — ' + esc(sheet.commLabel) + ' · ' + esc(sheet.weekText) + '</th></tr>' +
        '<tr>' + ABS_COLS.map(function (c) { return '<th>' + c + '</th>'; }).join('') + '</tr></thead>' +
        '<tbody>' + body + '</tbody></table>' +
      '<p class="abs-print-foot">세리토스장로교회 · 결석자 체크표</p>';
    document.body.appendChild(doc);
    return doc;
  }

  function printSheet() {
    if (isStandalone()) { exportSheetPdf(); return; }
    if (!buildPrintDoc()) return;
    document.body.classList.add('abs-printing');
    var done = false;
    function cleanup() {
      if (done) return;
      done = true;
      window.removeEventListener('afterprint', cleanup);
      document.removeEventListener('afterprint', cleanup);
      document.body.classList.remove('abs-printing');
      setTimeout(function () {
        var d = document.getElementById('absPrintDoc');
        if (d && d.parentNode) d.parentNode.removeChild(d);
      }, 300);
    }
    window.addEventListener('afterprint', cleanup);
    document.addEventListener('afterprint', cleanup);
    setTimeout(cleanup, 60000);
    try { window.print(); } catch (e) { cleanup(); exportSheetPdf(); }
  }

  function exportCSV(wk) {
    var rows = [['공동체', '교구', '순', '이름', '전화번호', '직책', '상태', '참석예배', '사유·비고']];
    wk.items.forEach(function (x) {
      if (state.community !== '전체요약' && x.community !== state.community) return;
      if (state.filter === 'absent' && x.status === '출석') return;
      if (state.filter === 'blank' && x.status !== '결석(미체크)') return;
      rows.push([x.community, x.district, x.sun, x.name, x.phone, x.role, x.status, x.service, x.note || x.reason]);
    });
    var csv = '\uFEFF' + rows.map(function (r) {
      return r.map(function (v) { return '"' + String(v || '').replace(/"/g, '""') + '"'; }).join(',');
    }).join('\n');
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '결석자_' + wk.date + '_' + state.community + '.csv';
    a.click();
  }

  function isStandalone() {
    return window.navigator.standalone === true ||
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  }

  function bindInner() {
    var form = document.getElementById('absUnlockForm');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var pass = document.getElementById('absPassInput').value;
        var rem = document.getElementById('absRemChk').checked;
        if (pass) tryUnlock(pass, rem);
      });
      return;
    }

    var weekSel = document.getElementById('absWeekSel');
    if (weekSel) weekSel.addEventListener('change', function () { state.weekDate = weekSel.value; rerender(); });

    var bigBtn = document.getElementById('absBigBtn');
    if (bigBtn) bigBtn.addEventListener('click', function () {
      state.big = !state.big;
      try { localStorage.setItem(LS_BIG, state.big ? '1' : '0'); } catch (e) {}
      var root = document.getElementById('absenceRoot');
      if (root) root.classList.toggle('abs-big', state.big);
      rerender();
    });

    Array.prototype.forEach.call(document.querySelectorAll('[data-comm]'), function (b) {
      b.addEventListener('click', function () { state.community = b.getAttribute('data-comm'); rerender(); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-jump]'), function (b) {
      b.addEventListener('click', function () { state.community = b.getAttribute('data-jump'); rerender(); });
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-flt]'), function (b) {
      b.addEventListener('click', function () { state.filter = b.getAttribute('data-flt'); rerender(); });
    });

    var search = document.getElementById('absSearch');
    if (search) search.addEventListener('input', function () {
      state.search = search.value;
      var pos = search.selectionStart;
      rerender();
      var s2 = document.getElementById('absSearch');
      if (s2) { s2.focus(); try { s2.setSelectionRange(pos, pos); } catch (e) {} }
    });

    var csvBtn = document.getElementById('absCsvBtn');
    if (csvBtn) csvBtn.addEventListener('click', function () { var wk = currentWeek(); if (wk) exportCSV(wk); });

    var sheetBtn = document.getElementById('absSheetBtn');
    if (sheetBtn) sheetBtn.addEventListener('click', openSheetModal);
    var pdfBtn = document.getElementById('absPdfBtn');
    if (pdfBtn) pdfBtn.addEventListener('click', exportSheetPdf);
    var wordBtn = document.getElementById('absWordBtn');
    if (wordBtn) wordBtn.addEventListener('click', exportSheetWord);
    var printBtn = document.getElementById('absPrintBtn');
    if (printBtn) printBtn.addEventListener('click', printSheet);

    var upBtn = document.getElementById('absUploadBtn');
    var upFile = document.getElementById('absUploadFile');
    if (upBtn && upFile) {
      upBtn.addEventListener('click', function () { upFile.click(); });
      upFile.addEventListener('change', function () {
        var f = upFile.files && upFile.files[0];
        if (!f) return;
        var reader = new FileReader();
        reader.onload = function () {
          try {
            var json = JSON.parse(String(reader.result || '').replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'"));
            var incoming = json.weeks ? json.weeks : (json.date ? [json] : []);
            if (!incoming.length) throw new Error('주간 데이터 형식이 아닙니다.');
            var extras = loadExtraWeeks();
            incoming.forEach(function (w) { extras.push(w); });
            saveExtraWeeks(extras);
            state.data = mergeWeeks(state.data);
            state.weekDate = incoming[0].date;
            rerender();
          } catch (err) {
            alert('JSON 파일을 읽을 수 없습니다: ' + err.message);
          }
        };
        reader.readAsText(f);
      });
    }

    Array.prototype.forEach.call(document.querySelectorAll('.abs-done-chk'), function (chk) {
      chk.addEventListener('change', function () {
        var notes = loadNotes();
        var k = chk.getAttribute('data-nkey');
        notes[k] = notes[k] || {};
        notes[k].done = chk.checked;
        saveNotes(notes);
        chk.closest('.abs-item').classList.toggle('is-done', chk.checked);
        updateXNote();
      });
    });

    Array.prototype.forEach.call(document.querySelectorAll('.abs-memo-inp'), function (inp) {
      inp.addEventListener('change', function () {
        var notes = loadNotes();
        var k = inp.getAttribute('data-nkey');
        notes[k] = notes[k] || {};
        notes[k].memo = inp.value;
        saveNotes(notes);
      });
    });
  }

  window.AbsenceRoom = {
    heroHTML: heroHTML,
    bodyHTML: bodyHTML,
    bind: bindInner
  };
})();
