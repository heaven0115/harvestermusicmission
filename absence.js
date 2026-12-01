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
      var res = await fetch('absence-data.enc.json?v=20261201abs2', { cache: 'no-store' });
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
        '<button type="button" class="btn-primary small" id="absPrintBtn">🖨️ 인쇄 / PDF</button>' +
      '</div></div>';

    var contentHTML = '';
    if (state.community === '전체요약') {
      contentHTML = summaryViewHTML(wk);
    } else {
      contentHTML = communityViewHTML(wk, state.community);
    }

    return toolbar + '<div class="abs-tabs">' + tabsHTML + '</div>' + '<div id="absPrintArea">' + contentHTML + '</div>';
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

  function handlePrintPDF() {
    if (!isStandalone()) {
      window.print();
      return;
    }
    var area = document.getElementById('absPrintArea');
    if (!area || !window.html2canvas || !window.jspdf) {
      window.print();
      return;
    }
    var wk = currentWeek();
    window.html2canvas(area, { scale: 1.6, backgroundColor: '#ffffff' }).then(function (canvas) {
      var pdf = new window.jspdf.jsPDF({ orientation: 'p', unit: 'pt', format: 'letter' });
      var pw = pdf.internal.pageSize.getWidth(), ph = pdf.internal.pageSize.getHeight();
      var imgW = pw - 40, imgH = canvas.height * (imgW / canvas.width);
      var yPos = 20, rem = imgH;
      var pageCanvas = document.createElement('canvas');
      var ctx = pageCanvas.getContext('2d');
      var slicePx = Math.floor(canvas.width * ((ph - 40) / imgW));
      var offset = 0;
      while (offset < canvas.height) {
        var h = Math.min(slicePx, canvas.height - offset);
        pageCanvas.width = canvas.width;
        pageCanvas.height = h;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        ctx.drawImage(canvas, 0, offset, canvas.width, h, 0, 0, canvas.width, h);
        if (offset > 0) pdf.addPage();
        pdf.addImage(pageCanvas.toDataURL('image/jpeg', 0.92), 'JPEG', 20, 20, imgW, h * (imgW / canvas.width));
        offset += h;
      }
      pdf.save('결석자_' + (wk ? wk.date : 'report') + '_' + state.community + '.pdf');
    }).catch(function () { window.print(); });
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

    var printBtn = document.getElementById('absPrintBtn');
    if (printBtn) printBtn.addEventListener('click', handlePrintPDF);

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
