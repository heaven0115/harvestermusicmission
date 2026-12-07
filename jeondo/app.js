(function () {
  'use strict';

  /* ============================================================
     CPC 전도회 — 2027 세리토스장로교회 전도회 사역 관리 앱
     - 교적부 AES-256-GCM 암호화 데이터(../directory/data.enc.json) 연동
     - 2027년도 연령 기준(1~9전도회·청년부) 자동 분류
     - 회장단(회장, 남/여 부회장), 신년특새/감사찬양제 반주자, 감사찬양제 연습공지
     - PDF(PWA standalone 대응) · Word(.docx) · 인쇄 · JSON 백업
     ============================================================ */

  var LS_KEY = 'cpc_jeondo_2027_v1';
  var CHO = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
  var TARGET_YEAR = 2027;

  var JD_DEFS = [
    { k: '1', name: '제1전도회', short: '1전도회', band: '~44세', years: '~1982년생', defaultPastor: '구자경 목사 (KOO)', memo: '청년부 연령대 기혼자 포함' },
    { k: '2', name: '제2전도회', short: '2전도회', band: '45~49세', years: '1981~1977년생', defaultPastor: '박석영 목사 (PARK)' },
    { k: '3', name: '제3전도회', short: '3전도회', band: '50~54세', years: '1976~1972년생', defaultPastor: '유효석 목사 (RYU)' },
    { k: '4', name: '제4전도회', short: '4전도회', band: '55~59세', years: '1971~1967년생', defaultPastor: '최용진 목사 (CHOI)' },
    { k: '5', name: '제5전도회', short: '5전도회', band: '60~64세', years: '1966~1962년생', defaultPastor: '' },
    { k: '6', name: '제6전도회', short: '6전도회', band: '65~69세', years: '1961~1957년생', defaultPastor: '유효석 목사 (RYU)' },
    { k: '7', name: '제7전도회', short: '7전도회', band: '70~74세', years: '1956~1952년생', defaultPastor: '최용진 목사 (CHOI)' },
    { k: '8', name: '제8전도회', short: '8전도회', band: '75~79세', years: '1951~1947년생', defaultPastor: '박석영 목사 (PARK)' },
    { k: '9', name: '제9전도회', short: '9전도회', band: '80세 이상', years: '1946년생~', defaultPastor: '유연일 목사 (YOO)' },
    { k: 'youth', name: '청년부', short: '청년부', band: '만 19~34세', years: '1993~2008년생', defaultPastor: '', memo: '기혼 표기 시 제1전도회' }
  ];

  var JD_ALL_GROUPS = JD_DEFS.concat([
    { k: 'cs', name: '교회학교·다음세대', short: '교회학교', band: '18세 이하', years: '2009년생 이후' },
    { k: 'nb', name: '생년월일 미상', short: '미상', band: '생일 미기재', years: '' }
  ]);

  var JD_MAP = {};
  JD_ALL_GROUPS.forEach(function (d) { JD_MAP[d.k] = d; });

  // 2027년도 전도회 회장단 기본 명단 — 회장·부회장 이름은 공개 저장소에 두지 않습니다.
  // 잠금을 풀 때 같은 비밀번호로 푼 ../directory/officers.enc.json(jd2027)에서 채워집니다.
  // (전화번호는 잠금 해제 후 교적부에서 자동 매칭)
  var DEFAULT_2027_OFFICERS = {
    '1': { chair: '', viceM: '', viceF: '', pastor: '구자경 목사 (KOO)' },
    '2': { chair: '', viceM: '', viceF: '', pastor: '박석영 목사 (PARK)' },
    '3': { chair: '', viceM: '', viceF: '', pastor: '유효석 목사 (RYU)' },
    '4': { chair: '', viceM: '', viceF: '', pastor: '최용진 목사 (CHOI)' },
    '5': { chair: '', viceM: '', viceF: '', pastor: '' },
    '6': { chair: '', viceM: '', viceF: '', pastor: '유효석 목사 (RYU)' },
    '7': { chair: '', viceM: '', viceF: '', pastor: '최용진 목사 (CHOI)' },
    '8': { chair: '', viceM: '', viceF: '', pastor: '박석영 목사 (PARK)' },
    '9': { chair: '', viceM: '', viceF: '', pastor: '유연일 목사 (YOO)' }
  };

  var PRACTICE_ROOMS = ['본당', 'FC 201호', 'FC 204호', 'FC 채플', '교육관 2층', '교육관 3층', '유치부실', '유아부실', '샬롬카페', '청년부실'];

  var ROWS = [];
  var GROUPS = {};
  var STATE = createDefaultState();
  var activeTab = 'officers';
  var memberGroup = '1';
  var memberStatus = 'active';
  var memberSearch = '';
  var memberGender = 'all';
  var memberSort = 'name';
  var exportOpts = { officers: true, praise: true, members: false, membersGroup: '1', excludeFlagged: true };
  var blobCache = null;
  var officersBlob = null;
  var OFFICERS_2027 = null;
  var unlocked = false;

  /* ---------- 유틸리티 ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function digits(s) { return String(s || '').replace(/[^0-9]/g, ''); }
  function nospace(s) { return String(s || '').toLowerCase().replace(/\s+/g, ''); }
  function chosung(s) {
    var o = '';
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      o += (c >= 0xAC00 && c <= 0xD7A3) ? CHO[Math.floor((c - 0xAC00) / 588)] : s.charAt(i);
    }
    return o;
  }
  function b64(s) {
    var bin = atob(s), a = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return a;
  }
  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.classList.remove('show'); }, 2400);
  }
  function isStandalonePWA() {
    return Boolean(window.navigator.standalone || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches));
  }
  function normalizeSmartQuotesJSON(txt) {
    // iOS/iPadOS 복사·붙여넣기 과정에서 JSON 구조 따옴표가 둥근 따옴표로 바뀐 경우 구조 경계만 정규화
    var s = String(txt || '').trim();
    s = s.replace(/^\uFEFF/, '');
    s = s.replace(/([{\[,:\s])[“”]/g, '$1"').replace(/[“”]([\s,\]}:])/g, '"$1');
    s = s.replace(/^[“”]/, '"').replace(/[“”]$/, '"');
    return s;
  }

  /* ---------- 2027년 기준 전도회 분류 ---------- */
  function birthYearOf(r) {
    if (r.b && r.b.length >= 4) {
      var y = parseInt(r.b.slice(0, 4), 10);
      if (y > 1900 && y <= 2030) return y;
    }
    if (r.by) {
      var y2 = parseInt(r.by, 10);
      if (y2 > 1900 && y2 <= 2030) return y2;
    }
    return 0;
  }

  function age2027Of(r) {
    var y = birthYearOf(r);
    if (!y) return null;
    return TARGET_YEAR - y;
  }

  function jd2027Of(r) {
    var y = birthYearOf(r);
    if (!y) return 'nb';
    if (y >= 2009) return 'cs';
    if (y >= 1993) return (r.mg === '기혼' || r.mg === '사별') ? '1' : 'youth';
    if (y >= 1982) return '1';
    if (y >= 1977) return '2';
    if (y >= 1972) return '3';
    if (y >= 1967) return '4';
    if (y >= 1962) return '5';
    if (y >= 1957) return '6';
    if (y >= 1952) return '7';
    if (y >= 1947) return '8';
    return '9';
  }

  function displayNameWithTitle(r) {
    var title = r.rs || r.r || '';
    if (!title || title === '성도' || title === '무직') return r.n || '';
    return (r.n || '') + ' ' + title;
  }

  function phoneOf(r) {
    return r.p1 || r.p2 || '';
  }

  /* ---------- 상태 관리 (localStorage) ---------- */
  function emptyPerson() { return { name: '', phone: '' }; }
  function emptyAccomp() { return { name: '', phone: '', note: '' }; }
  function emptyMissionary() { return { name: '', field: '', note: '' }; }

  function createDefaultState() {
    var groups = {};
    JD_DEFS.forEach(function (d) {
      var defOff = DEFAULT_2027_OFFICERS[d.k] || {};
      groups[d.k] = {
        pastor: defOff.pastor != null ? defOff.pastor : (d.defaultPastor || ''),
        chair: { name: defOff.chair || '', phone: '' },
        viceM: { name: defOff.viceM || '', phone: '' },
        viceF: { name: defOff.viceF || '', phone: '' },
        newYearAccomp: emptyAccomp(),
        thanksAccomp: emptyAccomp(),
        missionary: emptyMissionary(),
        practice: { room: '', time: '', style: '', note: '' }
      };
    });
    return {
      v: 1,
      year: 2027,
      praiseNotice: {
        title: '2027년 감사찬양제 연습 안내',
        eventDate: '',
        rehearsalInfo: '',
        body: ''
      },
      memberFlags: {},
      groups: groups
    };
  }

  function loadState() {
    var def = createDefaultState();
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (!raw) return def;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return def;
      if (parsed.praiseNotice) {
        def.praiseNotice = Object.assign(def.praiseNotice, parsed.praiseNotice);
      }
      if (parsed.memberFlags && typeof parsed.memberFlags === 'object') {
        def.memberFlags = Object.assign({}, parsed.memberFlags);
      }
      if (parsed.groups) {
        JD_DEFS.forEach(function (d) {
          var g = parsed.groups[d.k];
          if (!g) return;
          def.groups[d.k].pastor = g.pastor != null ? g.pastor : def.groups[d.k].pastor;
          def.groups[d.k].chair = Object.assign(emptyPerson(), g.chair || {});
          def.groups[d.k].viceM = Object.assign(emptyPerson(), g.viceM || {});
          def.groups[d.k].viceF = Object.assign(emptyPerson(), g.viceF || {});
          def.groups[d.k].newYearAccomp = Object.assign(emptyAccomp(), g.newYearAccomp || {});
          def.groups[d.k].thanksAccomp = Object.assign(emptyAccomp(), g.thanksAccomp || {});
          def.groups[d.k].missionary = Object.assign(emptyMissionary(), g.missionary || {});
          def.groups[d.k].practice = Object.assign({ room: '', time: '', style: '', note: '' }, g.practice || {});
        });
      }
    } catch (e) {}
    return def;
  }

  function saveState() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(STATE));
      var badge = document.getElementById('saveState');
      if (badge) {
        badge.textContent = '저장 완료';
        clearTimeout(saveState._t);
        saveState._t = setTimeout(function () { badge.textContent = '자동 저장됨'; }, 1400);
      }
    } catch (e) {}
  }

  /* ---------- 교적부 인덱싱 & 검색 ---------- */
  function indexRows(rows) {
    ROWS = rows.slice();
    GROUPS = {};
    JD_ALL_GROUPS.forEach(function (d) { GROUPS[d.k] = []; });
    ROWS.forEach(function (r, idx) {
      r._idx = idx;
      r._n = nospace(r.n || '');
      r._cho = chosung(r.n || '');
      r._by = birthYearOf(r);
      r._age27 = age2027Of(r);
      r._jd = jd2027Of(r);
      r._phone = phoneOf(r);
      r._digits = digits((r.p1 || '') + (r.p2 || ''));
      if (!GROUPS[r._jd]) GROUPS[r._jd] = [];
      GROUPS[r._jd].push(r);
    });
  }

  var FLAG_LABELS = { moved: '교회옮김', inactive: '미참석', removed: '삭제됨' };
  function memberKey(r) {
    if (!r) return '';
    return r.id ? String(r.id) : ((r.n || '') + '|' + (r.b || r._by || '') + '|' + (r._phone || r._idx));
  }
  function memberFlagOf(r) {
    if (!STATE.memberFlags) return '';
    return STATE.memberFlags[memberKey(r)] || '';
  }
  function setMemberFlag(r, flag) {
    if (!STATE.memberFlags) STATE.memberFlags = {};
    var k = memberKey(r);
    var cur = STATE.memberFlags[k] || '';
    if (cur === flag || !flag) {
      delete STATE.memberFlags[k];
      toast((r.n || '') + '님을 활동회원으로 복원했습니다.');
    } else {
      STATE.memberFlags[k] = flag;
      toast((r.n || '') + '님을 「' + (FLAG_LABELS[flag] || flag) + '」으로 분류했습니다.');
    }
    saveState();
  }

  function findMemberByNameText(label) {
    if (!label) return null;
    var cleanName = String(label).trim().split(/\s+/)[0];
    if (!cleanName) return null;
    var matches = ROWS.filter(function (r) { return r.n === cleanName; });
    if (!matches.length) return null;
    var withPhone = matches.find(function (r) { return Boolean(r._phone); });
    return withPhone || matches[0];
  }

  function syncPhonesFromDirectory(showToast) {
    var updated = 0;
    JD_DEFS.forEach(function (d) {
      var g = STATE.groups[d.k];
      if (!g) return;
      ['chair', 'viceM', 'viceF', 'newYearAccomp', 'thanksAccomp'].forEach(function (roleKey) {
        var slot = g[roleKey];
        if (!slot || !slot.name || !slot.name.trim()) return;
        if (slot.phone && slot.phone.trim()) return;
        var m = findMemberByNameText(slot.name);
        if (m) {
          if (slot.name.trim() === m.n && (m.rs || m.r)) {
            slot.name = displayNameWithTitle(m);
          }
          if (m._phone) {
            slot.phone = m._phone;
            updated++;
          }
        }
      });
    });
    if (updated > 0) saveState();
    if (showToast) {
      render();
      toast(updated > 0 ? ('교적부에서 연락처 ' + updated + '건을 채웠습니다.') : '비어 있는 연락처가 없거나 교적부에서 일치하는 분을 찾지 못했습니다.');
    }
  }

  /* ---------- 회장단 기본값(officers.enc.json) ---------- */
  // 잠금을 풀 때 같은 비밀번호로 함께 푸는 2027년 회장단 명단. 실패해도 앱은 그대로 열립니다.
  async function loadOfficers(pass) {
    try {
      if (!officersBlob) {
        var res = await fetch('../directory/officers.enc.json', { cache: 'no-store', credentials: 'omit' });
        if (!res.ok) return;
        officersBlob = await res.json();
      }
      var ob = officersBlob;
      if (!ob || !ob.ct) return;
      var enc = new TextEncoder();
      var km = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
      var key = await crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt: b64(ob.salt), iterations: ob.iter, hash: 'SHA-256' },
        km, { name: 'AES-GCM', length: 256 }, false, ['decrypt']
      );
      var plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(ob.iv), tagLength: 128 }, key, b64(ob.ct));
      var obj = JSON.parse(new TextDecoder().decode(plain));
      if (!obj || !obj.jd2027) return;
      OFFICERS_2027 = obj.jd2027;
      JD_DEFS.forEach(function (d) {
        var o = OFFICERS_2027[d.k];
        if (!o) return;
        var cur = DEFAULT_2027_OFFICERS[d.k] || (DEFAULT_2027_OFFICERS[d.k] = { chair: '', viceM: '', viceF: '', pastor: '' });
        ['chair', 'viceM', 'viceF', 'pastor'].forEach(function (f) {
          if (!cur[f] && o[f]) cur[f] = String(o[f]);
        });
      });
    } catch (e) {
      try { if (window.console) console.info('전도회 회장단 정보를 불러오지 못했습니다:', e && e.message); } catch (e2) {}
    }
  }

  // 비어 있는 회장·부회장 칸만 암호화 명단으로 채웁니다(직접 고쳐 둔 값은 그대로 둡니다).
  function fillOfficerDefaults() {
    if (!OFFICERS_2027) return;
    JD_DEFS.forEach(function (d) {
      var o = OFFICERS_2027[d.k];
      var g = STATE.groups[d.k];
      if (!o || !g) return;
      ['chair', 'viceM', 'viceF'].forEach(function (f) {
        if (g[f] && !String(g[f].name || '').trim() && o[f]) g[f].name = String(o[f]);
      });
    });
  }

  /* ---------- 잠금 해제 ---------- */
  var lockScreen = document.getElementById('lockScreen');
  var appRoot = document.getElementById('appRoot');
  var lockForm = document.getElementById('lockForm');
  var pwInput = document.getElementById('pwInput');
  var unlockBtn = document.getElementById('unlockBtn');
  var lockMsg = document.getElementById('lockMsg');

  async function unlock(pass) {
    unlockBtn.disabled = true;
    unlockBtn.textContent = '여는 중…';
    lockForm.classList.remove('lock-err');
    lockMsg.textContent = '';
    try {
      if (!(window.crypto && window.crypto.subtle && window.crypto.subtle.importKey)) {
        throw new Error('nocrypto');
      }
      if (!blobCache) {
        var res = await fetch('../directory/data.enc.json', { cache: 'no-store', credentials: 'omit' });
        if (!res.ok) throw new Error('http:' + res.status);
        blobCache = await res.json();
      }
      var enc = new TextEncoder();
      var km = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
      var key = await crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt: b64(blobCache.salt), iterations: blobCache.iter, hash: 'SHA-256' },
        km, { name: 'AES-GCM', length: 256 }, false, ['decrypt']
      );
      var plain;
      try {
        plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(blobCache.iv), tagLength: 128 }, key, b64(blobCache.ct));
      } catch (e) {
        throw new Error('badpw');
      }
      var rows = JSON.parse(new TextDecoder().decode(plain));
      if (!Array.isArray(rows) || !rows.length) throw new Error('format');
      await loadOfficers(pass);
      unlocked = true;
      indexRows(rows);
      STATE = loadState();
      fillOfficerDefaults();
      syncPhonesFromDirectory(false);
      lockScreen.hidden = true;
      appRoot.hidden = false;
      render();
    } catch (e) {
      var m = String((e && e.message) || e);
      lockForm.classList.add('lock-err');
      if (m === 'badpw') lockMsg.textContent = '교적부 비밀번호가 맞지 않습니다.';
      else if (m === 'nocrypto') lockMsg.textContent = 'HTTPS 주소에서 열어 주세요.';
      else lockMsg.textContent = '교적부 파일을 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.';
    } finally {
      unlockBtn.disabled = false;
      unlockBtn.textContent = '열기';
    }
  }

  lockForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = pwInput.value;
    if (!v) { lockMsg.textContent = '비밀번호를 입력해 주세요.'; return; }
    unlock(v);
  });

  document.getElementById('btnLock').addEventListener('click', function () {
    unlocked = false;
    ROWS = [];
    GROUPS = {};
    blobCache = null;
    officersBlob = null;
    OFFICERS_2027 = null;
    pwInput.value = '';
    location.reload();
  });

  /* ---------- 탭 전환 ---------- */
  document.getElementById('navTabs').addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('.tab') : null;
    if (!btn) return;
    activeTab = btn.getAttribute('data-tab');
    document.querySelectorAll('#navTabs .tab').forEach(function (t) {
      t.classList.toggle('active', t === btn);
    });
    render();
  });

  /* ---------- 교적부 검색 선택 모달 ---------- */
  function openMemberPicker(opts) {
    // opts: { groupKey, roleKey, title, genderFilter }
    var modalRoot = document.getElementById('modalRoot');
    var q = '';
    var gFilter = opts.genderFilter || 'all';
    var jFilter = opts.groupKey || 'all';

    function renderList() {
      var nq = nospace(q);
      var dq = digits(q);
      var list = ROWS.filter(function (r) {
        if (jFilter !== 'all' && r._jd !== jFilter) return false;
        if (gFilter !== 'all' && r.s !== gFilter) return false;
        if (!nq) return true;
        return r._n.indexOf(nq) >= 0 || r._cho.indexOf(nq) >= 0 || (dq && r._digits.indexOf(dq) >= 0);
      }).slice(0, 60);

      var html = list.map(function (r) {
        var jdName = (JD_MAP[r._jd] && JD_MAP[r._jd].short) || '미상';
        var ageStr = r._age27 != null ? (r._age27 + '세') : '';
        return '<button type="button" class="pick-item" data-idx="' + r._idx + '">' +
          '<div><strong>' + esc(displayNameWithTitle(r)) + '</strong> ' +
          '<span class="m-jd">' + esc(jdName) + '</span> ' +
          (ageStr ? '<span class="m-role">' + esc(ageStr) + '</span>' : '') +
          '<div class="member-meta">' + esc(r._phone || '연락처 없음') + (r.c ? ' · ' + esc(r.c) : '') + '</div></div>' +
          '<span class="btn sm primary">선택</span></button>';
      }).join('');
      if (!html) html = '<p style="color:var(--muted);text-align:center;padding:24px 0;">일치하는 교인이 없습니다. 전도회 필터를 “전체”로 바꿔 보세요.</p>';
      var box = document.getElementById('pickList');
      if (box) box.innerHTML = html;
    }

    modalRoot.innerHTML =
      '<div class="modal-backdrop" id="pickBackdrop">' +
      '<div class="modal-box" role="dialog" aria-modal="true">' +
      '<div class="modal-head"><h3>' + esc(opts.title) + '</h3>' +
      '<button type="button" class="btn sm" id="closePickModal">닫기</button></div>' +
      '<div class="modal-body">' +
      '<div class="filter-bar">' +
      '<input type="search" class="search-inp" id="pickSearch" placeholder="이름·초성·전화번호 검색" autofocus>' +
      '<select id="pickJd">' +
      '<option value="all"' + (jFilter === 'all' ? ' selected' : '') + '>전체 교인</option>' +
      JD_DEFS.map(function (d) {
        return '<option value="' + d.k + '"' + (jFilter === d.k ? ' selected' : '') + '>' + esc(d.name) + '</option>';
      }).join('') +
      '</select>' +
      '<select id="pickGender">' +
      '<option value="all"' + (gFilter === 'all' ? ' selected' : '') + '>성별 전체</option>' +
      '<option value="남"' + (gFilter === '남' ? ' selected' : '') + '>남자</option>' +
      '<option value="여"' + (gFilter === '여' ? ' selected' : '') + '>여자</option>' +
      '</select>' +
      '</div>' +
      '<div id="pickList"></div>' +
      '</div></div></div>';

    renderList();

    document.getElementById('pickSearch').addEventListener('input', function (e) { q = e.target.value; renderList(); });
    document.getElementById('pickJd').addEventListener('change', function (e) { jFilter = e.target.value; renderList(); });
    document.getElementById('pickGender').addEventListener('change', function (e) { gFilter = e.target.value; renderList(); });
    document.getElementById('closePickModal').addEventListener('click', function () { modalRoot.innerHTML = ''; });
    document.getElementById('pickBackdrop').addEventListener('click', function (e) {
      if (e.target.id === 'pickBackdrop') modalRoot.innerHTML = '';
    });
    document.getElementById('pickList').addEventListener('click', function (e) {
      var item = e.target.closest ? e.target.closest('.pick-item') : null;
      if (!item) return;
      var r = ROWS[+item.getAttribute('data-idx')];
      if (!r) return;
      var g = STATE.groups[opts.groupKey];
      if (g && opts.roleKey === 'pastor') {
        g.pastor = displayNameWithTitle(r);
        saveState();
        render();
        toast(displayNameWithTitle(r) + ' 님이 담당교역자로 지정되었습니다.');
      } else if (g && g[opts.roleKey]) {
        g[opts.roleKey].name = displayNameWithTitle(r);
        g[opts.roleKey].phone = r._phone || '';
        saveState();
        render();
        toast(displayNameWithTitle(r) + ' 님이 지정되었습니다.');
      }
      modalRoot.innerHTML = '';
    });
  }

  /* ---------- 화면 렌더링 ---------- */
  function render() {
    var main = document.getElementById('mainView');
    if (activeTab === 'officers') renderOfficers(main);
    else if (activeTab === 'praise') renderPraise(main);
    else if (activeTab === 'members') renderMembers(main);
    else if (activeTab === 'export') renderExport(main);
  }

  function roleEditorHTML(k, roleKey, label, badgeCls, badgeText, data, hasNote) {
    var html = '<div class="role-block">' +
      '<div class="role-head">' +
      '<span class="role-lbl">' + esc(label) + ' <span class="gender-dot ' + badgeCls + '">' + esc(badgeText) + '</span></span>' +
      '<button type="button" class="btn sm" data-pick="' + k + ':' + roleKey + '">교적부 찾기</button>' +
      '</div>' +
      '<div class="field-row' + (hasNote ? ' three' : '') + '">' +
      '<input type="text" class="inp" data-bind="' + k + '.' + roleKey + '.name" value="' + esc(data.name) + '" placeholder="이름 (직분)">' +
      '<input type="text" inputmode="text" class="inp" data-bind="' + k + '.' + roleKey + '.phone" value="' + esc(data.phone) + '" placeholder="전화번호">' +
      (hasNote ? '<input type="text" class="inp" data-bind="' + k + '.' + roleKey + '.note" value="' + esc(data.note || '') + '" placeholder="메모 (시간/특이사항)">' : '') +
      '</div></div>';
    return html;
  }

  function renderOfficers(main) {
    var chairDone = 0, nyDone = 0, thDone = 0, totalMembers = 0;
    JD_DEFS.forEach(function (d) {
      var g = STATE.groups[d.k];
      if (g.chair.name.trim()) chairDone++;
      if (g.newYearAccomp.name.trim()) nyDone++;
      if (g.thanksAccomp.name.trim()) thDone++;
      totalMembers += (GROUPS[d.k] || []).length;
    });

    var html =
      '<div class="toolbar">' +
      '<div class="toolbar-left"><div><h2 class="section-title">2027년도 전도회 회장단 · 반주자 관리</h2>' +
      '<p class="section-sub">모든 칸을 직접 수정하거나 “교적부 찾기”로 이름·전화번호를 바로 불러올 수 있습니다.</p></div></div>' +
      '<div class="toolbar-left">' +
      '<button type="button" class="btn accent" id="btnSyncPhones">교적부 연락처 자동 채우기</button>' +
      '<button type="button" class="btn danger" id="btnResetAll">기본값 복원</button>' +
      '</div></div>' +

      '<div class="stats-row">' +
      '<div class="stat-card"><div class="lbl">전도회(1~9·청년부)</div><div class="val">' + totalMembers.toLocaleString('ko-KR') + '명</div><div class="sub">2027년 연령 기준 자동 분류</div></div>' +
      '<div class="stat-card"><div class="lbl">회장 입력 완료</div><div class="val">' + chairDone + ' / ' + JD_DEFS.length + '</div><div class="sub">남·여 부회장 별도 입력</div></div>' +
      '<div class="stat-card"><div class="lbl">신년특새 반주자</div><div class="val">' + nyDone + ' / ' + JD_DEFS.length + '</div><div class="sub">전도회별 지정</div></div>' +
      '<div class="stat-card"><div class="lbl">감사찬양제 반주자</div><div class="val">' + thDone + ' / ' + JD_DEFS.length + '</div><div class="sub">전도회별 지정</div></div>' +
      '</div>' +

      '<div class="jd-grid">';

    JD_DEFS.forEach(function (d) {
      var g = STATE.groups[d.k];
      var cnt = (GROUPS[d.k] || []).length;
      html += '<article class="jd-card">' +
        '<div class="jd-head">' +
        '<div class="jd-title-wrap">' +
        '<h3>' + esc(d.name) + ' <span class="age-tag">' + esc(d.band) + ' · ' + esc(d.years) + '</span> <span class="count-tag">' + cnt + '명</span></h3>' +
        '</div>' +
        '<button type="button" class="btn sm" data-goto-members="' + d.k + '">회원명단 →</button>' +
        '</div>' +
        '<div class="role-block">' +
        '<div class="role-head">' +
        '<span class="role-lbl">담당교역자 <span class="gender-dot p">교역자</span></span>' +
        '<button type="button" class="btn sm" data-pick="' + d.k + ':pastor">교적부 찾기</button>' +
        '</div>' +
        '<input type="text" class="inp" data-bind="' + d.k + '.pastor" value="' + esc(g.pastor) + '" placeholder="담당교역자 입력 (예: 구자경 목사 (KOO))">' +
        '</div>' +
        roleEditorHTML(d.k, 'chair', '회장', 'p', '대표', g.chair, false) +
        roleEditorHTML(d.k, 'viceM', '남 부회장', 'm', '남', g.viceM, false) +
        roleEditorHTML(d.k, 'viceF', '여 부회장', 'f', '여', g.viceF, false) +
        '<div class="divider-lbl">반주자 지정</div>' +
        roleEditorHTML(d.k, 'newYearAccomp', '신년특새 반주자', 'p', '신년특새', g.newYearAccomp, true) +
        roleEditorHTML(d.k, 'thanksAccomp', '감사찬양제 반주자', 'p', '감사찬양제', g.thanksAccomp, true) +
        '<div class="divider-lbl">후원 선교사</div>' +
        '<div class="role-block">' +
        '<div class="role-head"><span class="role-lbl">후원 선교사 <span class="gender-dot p">선교</span></span></div>' +
        '<div class="field-row three">' +
        '<input type="text" class="inp" data-bind="' + d.k + '.missionary.name" value="' + esc(g.missionary.name) + '" placeholder="선교사 성함">' +
        '<input type="text" class="inp" data-bind="' + d.k + '.missionary.field" value="' + esc(g.missionary.field) + '" placeholder="선교지 / 기관">' +
        '<input type="text" class="inp" data-bind="' + d.k + '.missionary.note" value="' + esc(g.missionary.note) + '" placeholder="기도제목 / 메모">' +
        '</div></div>' +
        '</article>';
    });

    html += '</div>';
    main.innerHTML = html;

    main.querySelectorAll('[data-bind]').forEach(function (inp) {
      inp.addEventListener('input', handleBindInput);
    });
    main.querySelectorAll('[data-pick]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var parts = btn.getAttribute('data-pick').split(':');
        var k = parts[0], roleKey = parts[1];
        var d = JD_MAP[k];
        var roleNames = { chair: '회장', viceM: '남 부회장', viceF: '여 부회장', newYearAccomp: '신년특새 반주자', thanksAccomp: '감사찬양제 반주자' };
        openMemberPicker({
          groupKey: k,
          roleKey: roleKey,
          title: (d ? d.name : '') + ' · ' + (roleNames[roleKey] || '') + ' 선택',
          genderFilter: roleKey === 'viceM' ? '남' : (roleKey === 'viceF' ? '여' : 'all')
        });
      });
    });
    main.querySelectorAll('[data-goto-members]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        memberGroup = btn.getAttribute('data-goto-members');
        activeTab = 'members';
        document.querySelectorAll('#navTabs .tab').forEach(function (t) {
          t.classList.toggle('active', t.getAttribute('data-tab') === 'members');
        });
        render();
      });
    });

    document.getElementById('btnSyncPhones').addEventListener('click', function () {
      syncPhonesFromDirectory(true);
    });
    document.getElementById('btnResetAll').addEventListener('click', function () {
      if (!confirm('2027년 회장단 기본 명단으로 되돌릴까요? (직접 수정한 반주자·연습공지는 비워집니다)')) return;
      STATE = createDefaultState();
      syncPhonesFromDirectory(false);
      saveState();
      render();
      toast('2027년 회장단 기본 명단으로 복원했습니다.');
    });
  }

  function renderPraise(main) {
    var pn = STATE.praiseNotice;
    var html =
      '<div class="toolbar">' +
      '<div class="toolbar-left"><div><h2 class="section-title">감사찬양제 연습장소 공지방</h2>' +
      '<p class="section-sub">전체 일정 안내와 전도회별 연습장소·시간·공지사항을 직접 수정하고 바로 출력할 수 있습니다.</p></div></div>' +
      '</div>' +

      '<section class="notice-banner">' +
      '<h3>📢 전체 공지사항</h3>' +
      '<div class="notice-grid">' +
      '<div><label style="font-size:12px;font-weight:700;color:var(--muted);">공지 제목</label>' +
      '<input type="text" class="inp" data-praise-notice="title" value="' + esc(pn.title) + '" placeholder="예: 2027년 감사찬양제 연습 안내"></div>' +
      '<div><label style="font-size:12px;font-weight:700;color:var(--muted);">찬양제 일시 / 장소</label>' +
      '<input type="text" class="inp" data-praise-notice="eventDate" value="' + esc(pn.eventDate) + '" placeholder="예: 2027년 11월 셋째 주일 오후 4시 · 본당"></div>' +
      '</div>' +
      '<div style="margin-bottom:10px;"><label style="font-size:12px;font-weight:700;color:var(--muted);">리허설 안내</label>' +
      '<input type="text" class="inp" data-praise-notice="rehearsalInfo" value="' + esc(pn.rehearsalInfo) + '" placeholder="예: 토요일 오후 본당 순차 리허설 (각 팀 30분)"></div>' +
      '<div><label style="font-size:12px;font-weight:700;color:var(--muted);">전체 공지 내용</label>' +
      '<textarea class="inp" data-praise-notice="body" placeholder="전도회 회장단 및 반주자 전달 사항을 적어 주세요.">' + esc(pn.body) + '</textarea></div>' +
      '</section>' +

      '<div class="jd-grid">';

    JD_DEFS.forEach(function (d) {
      var g = STATE.groups[d.k];
      var p = g.practice;
      html += '<article class="jd-card">' +
        '<div class="jd-head">' +
        '<div class="jd-title-wrap"><h3>' + esc(d.name) + '</h3>' +
        '<div class="pastor-row" style="margin-top:4px;">반주자: <strong>' + esc(g.thanksAccomp.name || '미지정') + '</strong>' +
        (g.thanksAccomp.phone ? ' (' + esc(g.thanksAccomp.phone) + ')' : '') + '</div>' +
        '</div></div>' +
        '<div style="margin-bottom:9px;">' +
        '<label style="font-size:12px;font-weight:700;color:var(--muted);">연습 장소</label>' +
        '<input type="text" class="inp" data-bind="' + d.k + '.practice.room" value="' + esc(p.room) + '" placeholder="장소 입력 또는 아래에서 선택">' +
        '<div class="room-chips">' +
        PRACTICE_ROOMS.map(function (rm) {
          return '<button type="button" class="room-chip' + (p.room === rm ? ' on' : '') + '" data-set-room="' + d.k + ':' + esc(rm) + '">' + esc(rm) + '</button>';
        }).join('') +
        '</div></div>' +
        '<div class="field-row" style="margin-bottom:9px;">' +
        '<div><label style="font-size:12px;font-weight:700;color:var(--muted);">연습 시간</label>' +
        '<input type="text" class="inp" data-bind="' + d.k + '.practice.time" value="' + esc(p.time) + '" placeholder="예: 주일 1:30–2:30 PM"></div>' +
        '<div><label style="font-size:12px;font-weight:700;color:var(--muted);">곡명 · 형태</label>' +
        '<input type="text" class="inp" data-bind="' + d.k + '.practice.style" value="' + esc(p.style) + '" placeholder="예: 합창 & 율동"></div>' +
        '</div>' +
        '<div><label style="font-size:12px;font-weight:700;color:var(--muted);">공지 메모</label>' +
        '<textarea class="inp" data-bind="' + d.k + '.practice.note" placeholder="예: 의상·준비물·추가 연습 일정 안내">' + esc(p.note) + '</textarea></div>' +
        '</article>';
    });

    html += '</div>';
    main.innerHTML = html;

    main.querySelectorAll('[data-bind]').forEach(function (inp) {
      inp.addEventListener('input', handleBindInput);
    });
    main.querySelectorAll('[data-praise-notice]').forEach(function (inp) {
      inp.addEventListener('input', function () {
        STATE.praiseNotice[inp.getAttribute('data-praise-notice')] = inp.value;
        saveState();
      });
    });
    main.querySelectorAll('[data-set-room]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = btn.getAttribute('data-set-room').indexOf(':');
        var k = btn.getAttribute('data-set-room').slice(0, idx);
        var rm = btn.getAttribute('data-set-room').slice(idx + 1);
        STATE.groups[k].practice.room = rm;
        saveState();
        render();
      });
    });
  }

  function renderMembers(main) {
    var chipsHTML = JD_ALL_GROUPS.map(function (d) {
      var grp = GROUPS[d.k] || [];
      var cnt = grp.filter(function (r) { return !memberFlagOf(r); }).length;
      return '<button type="button" class="jd-chip' + (memberGroup === d.k ? ' active' : '') + '" data-mg="' + d.k + '">' +
        esc(d.short) + ' <span>' + cnt + '</span></button>';
    }).join('') +
    '<button type="button" class="jd-chip' + (memberGroup === 'all' ? ' active' : '') + '" data-mg="all">전체 <span>' +
    ROWS.filter(function (r) { return !memberFlagOf(r); }).length + '</span></button>';

    var curDef = JD_MAP[memberGroup];
    var baseList = memberGroup === 'all' ? ROWS : (GROUPS[memberGroup] || []);
    var stCounts = { active: 0, moved: 0, inactive: 0, removed: 0, all: baseList.length };
    baseList.forEach(function (r) {
      var fl = memberFlagOf(r);
      if (!fl) stCounts.active++;
      else if (stCounts[fl] != null) stCounts[fl]++;
    });

    var statusHTML =
      '<div class="status-bar">' +
      '<button type="button" class="st-chip' + (memberStatus === 'active' ? ' active' : '') + '" data-mst="active">활동회원 ' + stCounts.active + '</button>' +
      '<button type="button" class="st-chip moved' + (memberStatus === 'moved' ? ' active' : '') + '" data-mst="moved">교회옮김 ' + stCounts.moved + '</button>' +
      '<button type="button" class="st-chip inactive' + (memberStatus === 'inactive' ? ' active' : '') + '" data-mst="inactive">미참석 ' + stCounts.inactive + '</button>' +
      '<button type="button" class="st-chip removed' + (memberStatus === 'removed' ? ' active' : '') + '" data-mst="removed">삭제됨 ' + stCounts.removed + '</button>' +
      '<button type="button" class="st-chip' + (memberStatus === 'all' ? ' active' : '') + '" data-mst="all">전체 ' + stCounts.all + '</button>' +
      '</div>';

    var list = baseList.filter(function (r) {
      var fl = memberFlagOf(r);
      if (memberStatus === 'active' && fl) return false;
      if (memberStatus === 'moved' && fl !== 'moved') return false;
      if (memberStatus === 'inactive' && fl !== 'inactive') return false;
      if (memberStatus === 'removed' && fl !== 'removed') return false;
      if (memberGender !== 'all' && r.s !== memberGender) return false;
      if (!memberSearch) return true;
      var nq = nospace(memberSearch);
      var dq = digits(memberSearch);
      return r._n.indexOf(nq) >= 0 || r._cho.indexOf(nq) >= 0 || (dq && r._digits.indexOf(dq) >= 0) ||
        nospace(r.c || '').indexOf(nq) >= 0 || nospace(r.d || '').indexOf(nq) >= 0;
    }).slice();

    if (memberSort === 'name') {
      list.sort(function (a, b) { return (a.n || '').localeCompare(b.n || '', 'ko'); });
    } else if (memberSort === 'ageDesc') {
      list.sort(function (a, b) { return (b._age27 || -1) - (a._age27 || -1); });
    } else if (memberSort === 'ageAsc') {
      list.sort(function (a, b) { return (a._age27 || 999) - (b._age27 || 999); });
    }

    var cardsHTML = list.slice(0, 300).map(function (r) {
      var ageText = r._age27 != null ? ('2027년 ' + r._age27 + '세 (' + r._by + '년생)') : '생년월일 미상';
      var jdName = (JD_MAP[r._jd] && JD_MAP[r._jd].name) || '미상';
      var fl = memberFlagOf(r);
      var flagBadge = fl ? '<span class="m-flag ' + fl + '">' + esc(FLAG_LABELS[fl] || fl) + '</span>' : '';
      var telBtn = r._phone ? '<a class="tel-link" href="tel:' + esc(digits(r._phone)) + '">' + esc(r._phone) + '</a>' : '';
      var assignBtn = (JD_DEFS.some(function (d) { return d.k === r._jd; }))
        ? '<button type="button" class="btn sm" data-assign-idx="' + r._idx + '">임원 지정</button>' : '';
      var flagBtns =
        '<span class="flag-group">' +
        '<button type="button" class="flag-btn moved' + (fl === 'moved' ? ' on' : '') + '" data-flag-idx="' + r._idx + '" data-flag="moved">교회옮김</button>' +
        '<button type="button" class="flag-btn inactive' + (fl === 'inactive' ? ' on' : '') + '" data-flag-idx="' + r._idx + '" data-flag="inactive">미참석</button>' +
        '<button type="button" class="flag-btn removed' + (fl === 'removed' ? ' on' : '') + '" data-flag-idx="' + r._idx + '" data-flag="removed">삭제</button>' +
        '</span>';
      return '<div class="member-card">' +
        '<div class="member-info">' +
        '<div class="member-name">' + esc(r.n) +
        (r.rs ? '<span class="m-role">' + esc(r.rs) + '</span>' : '') +
        (r.s ? '<span class="m-role">' + esc(r.s) + '</span>' : '') +
        '<span class="m-jd">' + esc(jdName) + '</span>' + flagBadge + '</div>' +
        '<div class="member-meta">' + esc(ageText) + (r.b ? ' · ' + esc(r.b) : '') + (r.c ? ' · ' + esc(r.c) : '') + (r.g ? ' ' + esc(r.g) : '') + '</div>' +
        '</div>' +
        '<div class="member-actions">' + telBtn + assignBtn + flagBtns + '</div></div>';
    }).join('');

    if (!list.length) {
      cardsHTML = '<p style="grid-column:1/-1;text-align:center;color:var(--muted);padding:32px 0;">조건에 맞는 교인이 없습니다.</p>';
    } else if (list.length > 300) {
      cardsHTML += '<p style="grid-column:1/-1;text-align:center;color:var(--muted);font-size:13px;">상위 300명만 표시했습니다. 검색어로 좁혀 주세요 (총 ' + list.length + '명).</p>';
    }

    main.innerHTML =
      '<div class="toolbar"><div class="toolbar-left"><div>' +
      '<h2 class="section-title">교적부 전도회별 회원 분류 (2027년 기준)</h2>' +
      '<p class="section-sub">' + (curDef ? esc(curDef.name + ' (' + curDef.band + ' · ' + curDef.years + ')') : '전체 교인') + ' — 표시 ' + list.length + '명 (활동 ' + stCounts.active + '명)</p>' +
      '</div></div></div>' +
      '<div class="chip-bar">' + chipsHTML + '</div>' +
      statusHTML +
      '<div class="filter-bar">' +
      '<input type="search" class="search-inp" id="mSearchInp" value="' + esc(memberSearch) + '" placeholder="이름·초성(ㄱㅌㅎ)·전화번호·공동체 검색">' +
      '<select id="mGenderSel"><option value="all"' + (memberGender === 'all' ? ' selected' : '') + '>성별 전체</option><option value="남"' + (memberGender === '남' ? ' selected' : '') + '>남자</option><option value="여"' + (memberGender === '여' ? ' selected' : '') + '>여자</option></select>' +
      '<select id="mSortSel"><option value="name"' + (memberSort === 'name' ? ' selected' : '') + '>이름순</option><option value="ageDesc"' + (memberSort === 'ageDesc' ? ' selected' : '') + '>나이 많은 순</option><option value="ageAsc"' + (memberSort === 'ageAsc' ? ' selected' : '') + '>나이 적은 순</option></select>' +
      '</div>' +
      '<div class="member-list">' + cardsHTML + '</div>';

    main.querySelectorAll('[data-mg]').forEach(function (btn) {
      btn.addEventListener('click', function () { memberGroup = btn.getAttribute('data-mg'); render(); });
    });
    main.querySelectorAll('[data-mst]').forEach(function (btn) {
      btn.addEventListener('click', function () { memberStatus = btn.getAttribute('data-mst'); render(); });
    });
    document.getElementById('mSearchInp').addEventListener('input', function (e) { memberSearch = e.target.value; render(); });
    document.getElementById('mGenderSel').addEventListener('change', function (e) { memberGender = e.target.value; render(); });
    document.getElementById('mSortSel').addEventListener('change', function (e) { memberSort = e.target.value; render(); });
    main.querySelectorAll('[data-assign-idx]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openAssignModal(ROWS[+btn.getAttribute('data-assign-idx')]);
      });
    });
    main.querySelectorAll('[data-flag-idx]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var idx = +btn.getAttribute('data-flag-idx');
        var fl = btn.getAttribute('data-flag');
        setMemberFlag(ROWS[idx], fl);
        render();
      });
    });
  }

  function openAssignModal(r) {
    if (!r) return;
    var modalRoot = document.getElementById('modalRoot');
    var targetJd = JD_DEFS.some(function (d) { return d.k === r._jd; }) ? r._jd : '1';
    modalRoot.innerHTML =
      '<div class="modal-backdrop" id="assignBackdrop"><div class="modal-box">' +
      '<div class="modal-head"><h3>' + esc(displayNameWithTitle(r)) + ' · 임원/반주자 지정</h3>' +
      '<button type="button" class="btn sm" id="closeAssign">닫기</button></div>' +
      '<div class="modal-body">' +
      '<p style="margin:0 0 10px;font-size:13.5px;color:var(--muted);">연락처: ' + esc(r._phone || '없음') + ' · 2027년 ' + (r._age27 != null ? r._age27 + '세' : '나이 미상') + '</p>' +
      '<div style="margin-bottom:12px;"><label style="font-size:12.5px;font-weight:700;">대상 전도회</label>' +
      '<select id="assignJdSel" class="inp" style="margin-top:4px;">' +
      JD_DEFS.map(function (d) {
        return '<option value="' + d.k + '"' + (d.k === targetJd ? ' selected' : '') + '>' + esc(d.name) + '</option>';
      }).join('') +
      '</select></div>' +
      '<div class="btn-row">' +
      '<button type="button" class="btn primary" data-as-role="chair">회장으로 지정</button>' +
      '<button type="button" class="btn" data-as-role="viceM">남 부회장으로 지정</button>' +
      '<button type="button" class="btn" data-as-role="viceF">여 부회장으로 지정</button>' +
      '<button type="button" class="btn accent" data-as-role="newYearAccomp">신년특새 반주자</button>' +
      '<button type="button" class="btn accent" data-as-role="thanksAccomp">감사찬양제 반주자</button>' +
      '</div></div></div></div>';

    document.getElementById('closeAssign').addEventListener('click', function () { modalRoot.innerHTML = ''; });
    document.getElementById('assignBackdrop').addEventListener('click', function (e) {
      if (e.target.id === 'assignBackdrop') modalRoot.innerHTML = '';
    });
    modalRoot.querySelectorAll('[data-as-role]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var jdKey = document.getElementById('assignJdSel').value;
        var roleKey = btn.getAttribute('data-as-role');
        if (STATE.groups[jdKey] && STATE.groups[jdKey][roleKey]) {
          STATE.groups[jdKey][roleKey].name = displayNameWithTitle(r);
          STATE.groups[jdKey][roleKey].phone = r._phone || '';
          saveState();
          toast(JD_MAP[jdKey].name + '에 지정되었습니다.');
        }
        modalRoot.innerHTML = '';
      });
    });
  }

  function renderExport(main) {
    main.innerHTML =
      '<div class="toolbar"><div class="toolbar-left"><div>' +
      '<h2 class="section-title">PDF · Word(.docx) · 인쇄 및 백업</h2>' +
      '<p class="section-sub">원하는 항목을 골라 바로 프린트하거나 PDF·Word 파일로 저장하세요.</p>' +
      '</div></div></div>' +
      '<div class="export-grid">' +
      '<section class="export-card">' +
      '<h3>📄 문서 출력 · PDF · Word</h3>' +
      '<p>아이패드 홈 화면 앱(PWA)에서도 PDF 저장·공유가 바로 동작합니다.</p>' +
      '<div class="check-list">' +
      '<label class="check-item"><input type="checkbox" id="exOfficers"' + (exportOpts.officers ? ' checked' : '') + '> 2027 전도회 회장단 및 반주자 총괄표</label>' +
      '<label class="check-item"><input type="checkbox" id="exPraise"' + (exportOpts.praise ? ' checked' : '') + '> 감사찬양제 연습장소 및 공지표</label>' +
      '<label class="check-item"><input type="checkbox" id="exMembers"' + (exportOpts.members ? ' checked' : '') + '> 전도회 회원 명단 포함</label>' +
      '<label class="check-item" style="padding-left:22px;font-size:13px;color:var(--muted);"><input type="checkbox" id="exExcludeFlagged"' + (exportOpts.excludeFlagged ? ' checked' : '') + '> 교회옮김 · 미참석 · 삭제 제외</label>' +
      '<div><select id="exMembersJd" class="inp" style="max-width:240px;">' +
      JD_DEFS.map(function (d) {
        return '<option value="' + d.k + '"' + (exportOpts.membersGroup === d.k ? ' selected' : '') + '>' + esc(d.name) + ' (' + (GROUPS[d.k] || []).length + '명)</option>';
      }).join('') +
      '</select></div></div>' +
      '<div class="btn-row">' +
      '<button type="button" class="btn primary" id="btnDoPrint">🖨️ 인쇄 / PDF 저장</button>' +
      '<button type="button" class="btn accent" id="btnDoDocx">📘 Word(.docx) 다운로드</button>' +
      '</div></section>' +

      '<section class="export-card">' +
      '<h3>💾 JSON 데이터 백업 · 불러오기</h3>' +
      '<p>다른 기기(아이패드·아이폰·PC)로 2027년 회장단과 공지 데이터를 옮길 때 사용하세요.</p>' +
      '<div class="btn-row">' +
      '<button type="button" class="btn" id="btnJsonOut">JSON 백업 내려받기</button>' +
      '<button type="button" class="btn" id="btnJsonIn">JSON 파일 불러오기</button>' +
      '<input type="file" id="jsonFileInp" accept=".json,application/json" hidden>' +
      '</div></section>' +
      '</div>';

    document.getElementById('exOfficers').addEventListener('change', function (e) { exportOpts.officers = e.target.checked; });
    document.getElementById('exPraise').addEventListener('change', function (e) { exportOpts.praise = e.target.checked; });
    document.getElementById('exMembers').addEventListener('change', function (e) { exportOpts.members = e.target.checked; });
    document.getElementById('exExcludeFlagged').addEventListener('change', function (e) { exportOpts.excludeFlagged = e.target.checked; });
    document.getElementById('exMembersJd').addEventListener('change', function (e) { exportOpts.membersGroup = e.target.value; });

    document.getElementById('btnDoPrint').addEventListener('click', runPrintOrPDF);
    document.getElementById('btnDoDocx').addEventListener('click', runDocxExport);
    document.getElementById('btnJsonOut').addEventListener('click', function () {
      downloadBlob(new Blob([JSON.stringify(STATE, null, 2)], { type: 'application/json;charset=utf-8' }), 'CPC_전도회_2027_백업.json');
      toast('JSON 백업 파일을 저장했습니다.');
    });
    document.getElementById('btnJsonIn').addEventListener('click', function () {
      document.getElementById('jsonFileInp').click();
    });
    document.getElementById('jsonFileInp').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var normalized = normalizeSmartQuotesJSON(reader.result);
          var obj = JSON.parse(normalized);
          if (!obj || !obj.groups) throw new Error('invalid');
          localStorage.setItem(LS_KEY, JSON.stringify(obj));
          STATE = loadState();
          render();
          toast('백업 데이터를 불러왔습니다.');
        } catch (err) {
          toast('JSON 파일 형식을 확인해 주세요.');
        }
      };
      reader.readAsText(f, 'utf-8');
    });
  }

  /* ---------- 입력 바인딩 ---------- */
  function handleBindInput(e) {
    var inp = e.target;
    var path = inp.getAttribute('data-bind').split('.');
    var obj = STATE.groups[path[0]];
    for (var i = 1; i < path.length - 1; i++) {
      if (!obj) return;
      obj = obj[path[i]];
    }
    if (obj) {
      obj[path[path.length - 1]] = inp.value;
      saveState();
    }
  }

  /* ---------- 인쇄 / PDF / Word 생성 ---------- */
  function personLine(p) {
    if (!p || !p.name) return '-';
    return p.phone ? (p.name + '\n' + p.phone) : p.name;
  }

  function personHTML(p) {
    if (!p || !p.name) return '-';
    return esc(p.name) + (p.phone ? '<br><span class="p-nowrap">' + esc(p.phone) + '</span>' : '');
  }

  function buildPrintHTML() {
    var html = '<div class="p-doc">' +
      '<h1 class="p-title">세리토스장로교회 2027년 전도회 편성표</h1>' +
      '<p class="p-sub">Cerritos Presbyterian Church · 출력일 ' + new Date().toLocaleDateString('ko-KR') + '</p>';

    if (exportOpts.officers) {
      html += '<h2 class="p-h2">1. 2027년 전도회 회장단 · 반주자 · 후원 선교사</h2>' +
        '<table class="p-table p-officers"><thead><tr>' +
        '<th>전도회(연령)</th><th>담당교역자</th><th>회장</th><th>남 부회장</th><th>여 부회장</th><th>신년특새<br>반주</th><th>감사찬양제<br>반주</th><th>후원<br>선교사</th>' +
        '</tr></thead><tbody>' +
        JD_DEFS.map(function (d) {
          var g = STATE.groups[d.k];
          var mis = g.missionary || {};
          var misStr = mis.name ? (mis.name + (mis.field ? '\n(' + mis.field + ')' : '') + (mis.note ? '\n' + mis.note : '')) : '-';
          return '<tr><td><strong>' + esc(d.name) + '</strong><br>' + esc(d.band) + '<br><span class="p-nowrap">' + esc(d.years) + '</span></td>' +
            '<td>' + esc(g.pastor || '-') + '</td>' +
            '<td>' + personHTML(g.chair) + '</td>' +
            '<td>' + personHTML(g.viceM) + '</td>' +
            '<td>' + personHTML(g.viceF) + '</td>' +
            '<td>' + personHTML(g.newYearAccomp) + (g.newYearAccomp.note ? '<br>' + esc(g.newYearAccomp.note) : '') + '</td>' +
            '<td>' + personHTML(g.thanksAccomp) + (g.thanksAccomp.note ? '<br>' + esc(g.thanksAccomp.note) : '') + '</td>' +
            '<td>' + esc(misStr).replace(/\n/g, '<br>') + '</td></tr>';
        }).join('') +
        '</tbody></table>';
    }

    if (exportOpts.praise) {
      var pn = STATE.praiseNotice;
      if (exportOpts.officers) html += '<div class="p-break"></div>';
      html += '<h2 class="p-h2">2. ' + esc(pn.title || '감사찬양제 연습장소 공지') + '</h2>';
      if (pn.eventDate || pn.rehearsalInfo || pn.body) {
        html += '<p style="font-size:9.5pt;margin:0 0 8pt;line-height:1.5;">' +
          (pn.eventDate ? '<strong>일시/장소:</strong> ' + esc(pn.eventDate) + '<br>' : '') +
          (pn.rehearsalInfo ? '<strong>리허설:</strong> ' + esc(pn.rehearsalInfo) + '<br>' : '') +
          (pn.body ? esc(pn.body).replace(/\n/g, '<br>') : '') + '</p>';
      }
      html += '<table class="p-table"><thead><tr>' +
        '<th>전도회</th><th>반주자</th><th>연습장소</th><th>연습시간</th><th>형태/곡명</th><th>공지 메모</th>' +
        '</tr></thead><tbody>' +
        JD_DEFS.map(function (d) {
          var g = STATE.groups[d.k];
          var p = g.practice;
          return '<tr><td><strong>' + esc(d.name) + '</strong></td>' +
            '<td>' + esc(g.thanksAccomp.name || '-') + '</td>' +
            '<td>' + esc(p.room || '-') + '</td>' +
            '<td>' + esc(p.time || '-') + '</td>' +
            '<td>' + esc(p.style || '-') + '</td>' +
            '<td>' + esc(p.note || '-') + '</td></tr>';
        }).join('') +
        '</tbody></table>';
    }

    if (exportOpts.members) {
      var jd = JD_MAP[exportOpts.membersGroup] || JD_DEFS[0];
      var mems = (GROUPS[jd.k] || []).filter(function (r) { return !exportOpts.excludeFlagged || !memberFlagOf(r); })
        .slice().sort(function (a, b) { return (a.n || '').localeCompare(b.n || '', 'ko'); });
      if (exportOpts.officers || exportOpts.praise) html += '<div class="p-break"></div>';
      html += '<h2 class="p-h2">3. ' + esc(jd.name) + ' 회원 명단 (' + mems.length + '명 · ' + esc(jd.years) + ')</h2>' +
        '<table class="p-table"><thead><tr><th>번호</th><th>이름</th><th>직분</th><th>성별</th><th>2027 나이</th><th>생년월일</th><th>연락처</th><th>소속</th></tr></thead><tbody>' +
        mems.map(function (r, idx) {
          return '<tr><td style="text-align:center;">' + (idx + 1) + '</td><td>' + esc(r.n) + '</td><td>' + esc(r.rs || '-') + '</td><td style="text-align:center;">' + esc(r.s || '-') + '</td>' +
            '<td style="text-align:center;">' + (r._age27 != null ? r._age27 + '세' : '-') + '</td><td class="p-nowrap">' + esc(r.b || (r._by ? r._by + '년' : '-')) + '</td>' +
            '<td class="p-nowrap">' + esc(r._phone || '-') + '</td><td>' + esc((r.c || '') + (r.g ? ' ' + r.g : '')) + '</td></tr>';
        }).join('') +
        '</tbody></table>';
    }

    html += '</div>';
    return html;
  }

  async function runPrintOrPDF() {
    var printArea = document.getElementById('printArea');
    printArea.innerHTML = buildPrintHTML();

    if (!isStandalonePWA()) {
      window.print();
      return;
    }

    // iPadOS / iOS 홈 화면 PWA standalone 모드: 행이 잘리지 않도록 페이지 단위로 나누어 PDF 생성
    if (!(window.html2canvas && window.jspdf && window.jspdf.jsPDF)) {
      toast('PDF 라이브러리를 불러오는 중입니다. 잠시 후 다시 눌러 주세요.');
      return;
    }
    toast('페이지가 잘리지 않게 PDF를 만들고 있습니다…');
    var stage = document.createElement('div');
    stage.style.cssText = 'position:fixed;left:-9999px;top:0;width:794px;background:#fff;padding:24px 28px;color:#111;box-sizing:border-box;';
    stage.innerHTML = printArea.innerHTML;
    document.body.appendChild(stage);
    try {
      var MAX_PAGE_H = 1040;
      var doc = stage.querySelector('.p-doc');
      var pages = [];
      var curPage = document.createElement('div');
      curPage.className = 'p-doc';
      var curH = 0;

      function pushPage() {
        if (curPage.childNodes.length) pages.push(curPage);
        curPage = document.createElement('div');
        curPage.className = 'p-doc';
        curH = 0;
      }

      Array.from(doc.children).forEach(function (el) {
        if (el.classList.contains('p-break')) {
          pushPage();
          return;
        }
        if (el.tagName === 'TABLE' && el.tBodies && el.tBodies[0]) {
          var thead = el.tHead ? el.tHead.cloneNode(true) : null;
          var rows = Array.from(el.tBodies[0].rows);
          var tblClass = el.className;
          var curTbl = document.createElement('table');
          curTbl.className = tblClass;
          if (thead) curTbl.appendChild(thead.cloneNode(true));
          var curTb = document.createElement('tbody');
          curTbl.appendChild(curTb);
          var headH = el.tHead ? el.tHead.getBoundingClientRect().height : 28;
          if (curH + headH + 40 > MAX_PAGE_H && curPage.childNodes.length) {
            pushPage();
          }
          curPage.appendChild(curTbl);
          curH += headH + 12;

          rows.forEach(function (row) {
            var rh = row.getBoundingClientRect().height || 26;
            if (curH + rh > MAX_PAGE_H && curTb.rows.length > 0) {
              pushPage();
              curTbl = document.createElement('table');
              curTbl.className = tblClass;
              if (thead) curTbl.appendChild(thead.cloneNode(true));
              curTb = document.createElement('tbody');
              curTbl.appendChild(curTb);
              curPage.appendChild(curTbl);
              curH = headH + 12;
            }
            curTb.appendChild(row.cloneNode(true));
            curH += rh;
          });
          return;
        }
        var eh = el.getBoundingClientRect().height + 10;
        if (curH + eh > MAX_PAGE_H && curPage.childNodes.length) {
          pushPage();
        }
        curPage.appendChild(el.cloneNode(true));
        curH += eh;
      });
      pushPage();

      var renderHost = document.createElement('div');
      renderHost.style.cssText = 'position:fixed;left:-9999px;top:0;width:794px;background:#fff;padding:24px 28px;color:#111;box-sizing:border-box;';
      document.body.appendChild(renderHost);
      try {
        var pdf = new window.jspdf.jsPDF({ orientation: 'p', unit: 'mm', format: 'letter' });
        var pageW = 215.9, pageH = 279.4, margin = 8;
        var imgW = pageW - margin * 2;
        for (var pi = 0; pi < pages.length; pi++) {
          renderHost.innerHTML = '';
          renderHost.appendChild(pages[pi]);
          var canvas = await window.html2canvas(renderHost, { scale: 2, backgroundColor: '#ffffff', useCORS: true });
          var imgH = Math.min(pageH - margin * 2, (canvas.height * imgW) / canvas.width);
          if (pi > 0) pdf.addPage();
          pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', margin, margin, imgW, imgH);
        }
      } finally {
        document.body.removeChild(renderHost);
      }

      var pdfBlob = pdf.output('blob');
      var fname = 'CPC_전도회_2027.pdf';
      if (navigator.share && navigator.canShare) {
        var file = new File([pdfBlob], fname, { type: 'application/pdf' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title: 'CPC 전도회 2027' });
          return;
        }
      }
      downloadBlob(pdfBlob, fname);
    } finally {
      document.body.removeChild(stage);
    }
  }

  function runDocxExport() {
    if (!window.DocxLite || !window.DocxLite.makeDocx) {
      toast('Word 생성기가 아직 로드되지 않았습니다.');
      return;
    }
    var blocks = [
      { text: '세리토스장로교회 2027년 전도회 편성표', size: 36, bold: true, color: '1F5B3F', align: 'center', after: 80 },
      { text: 'Cerritos Presbyterian Church · 출력일 ' + new Date().toLocaleDateString('ko-KR'), size: 20, color: '5F6B64', align: 'center', after: 240 }
    ];
    if (exportOpts.officers) {
      blocks.push({ text: '1. 2027년 전도회 회장단 · 반주자 · 후원 선교사', size: 26, bold: true, color: '1F5B3F', before: 160, after: 100, keepNext: true });
      var rows1 = [['전도회(연령)', '담당교역자', '회장', '남 부회장', '여 부회장', '신년특새 반주', '감사찬양제 반주', '후원 선교사']];
      JD_DEFS.forEach(function (d) {
        var g = STATE.groups[d.k];
        var mis = g.missionary || {};
        var misStr = mis.name ? (mis.name + (mis.field ? '\n(' + mis.field + ')' : '') + (mis.note ? '\n' + mis.note : '')) : '-';
        rows1.push([
          d.name + '\n(' + d.band + ' · ' + d.years + ')',
          g.pastor || '-',
          personLine(g.chair),
          personLine(g.viceM),
          personLine(g.viceF),
          personLine(g.newYearAccomp),
          personLine(g.thanksAccomp),
          misStr
        ]);
      });
      blocks.push({ table: { header: true, size: 16, widths: [1300, 1020, 1150, 1150, 1150, 1100, 1100, 1100], rows: rows1 } });
    }
    if (exportOpts.praise) {
      var pn = STATE.praiseNotice;
      blocks.push({ text: '2. ' + (pn.title || '감사찬양제 연습장소 공지'), size: 26, bold: true, color: '1F5B3F', before: 200, after: 100, keepNext: true });
      if (pn.eventDate) blocks.push({ text: '일시/장소: ' + pn.eventDate, size: 20, after: 60 });
      if (pn.rehearsalInfo) blocks.push({ text: '리허설 안내: ' + pn.rehearsalInfo, size: 20, after: 60 });
      if (pn.body) blocks.push({ text: pn.body, size: 20, after: 120 });
      var rows2 = [['전도회', '반주자', '연습장소', '연습시간', '형태/곡명', '공지 메모']];
      JD_DEFS.forEach(function (d) {
        var g = STATE.groups[d.k], p = g.practice;
        rows2.push([d.name, g.thanksAccomp.name || '-', p.room || '-', p.time || '-', p.style || '-', p.note || '-']);
      });
      blocks.push({ table: { header: true, size: 18, widths: [1200, 1350, 1400, 1500, 1300, 2320], rows: rows2 } });
    }
    if (exportOpts.members) {
      var jd = JD_MAP[exportOpts.membersGroup] || JD_DEFS[0];
      var mems = (GROUPS[jd.k] || []).filter(function (r) { return !exportOpts.excludeFlagged || !memberFlagOf(r); })
        .slice().sort(function (a, b) { return (a.n || '').localeCompare(b.n || '', 'ko'); });
      blocks.push({ text: '3. ' + jd.name + ' 회원 명단 (' + mems.length + '명 · ' + jd.years + ')', size: 26, bold: true, color: '1F5B3F', pageBreakBefore: true, after: 100, keepNext: true });
      var rows3 = [['번호', '이름', '직분', '성별', '2027 나이', '생년월일', '연락처']];
      mems.forEach(function (r, idx) {
        rows3.push([
          String(idx + 1),
          r.n || '',
          r.rs || '-',
          r.s || '-',
          r._age27 != null ? (r._age27 + '세') : '-',
          r.b || (r._by ? r._by + '년' : '-'),
          r._phone || '-'
        ]);
      });
      blocks.push({ table: { header: true, size: 18, widths: [700, 1500, 1100, 700, 1200, 1600, 2270], rows: rows3 } });
    }

    var bytes = window.DocxLite.makeDocx({
      title: '세리토스장로교회 2027년 전도회 편성표',
      creator: 'CPC 전도회',
      blocks: blocks
    });
    downloadBlob(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), 'CPC_전도회_2027.docx');
    toast('Word(.docx) 파일을 저장했습니다.');
  }

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 500);
  }

  /* ---------- 상단 빠른 버튼 ---------- */
  document.getElementById('btnQuickPrint').addEventListener('click', runPrintOrPDF);
  document.getElementById('btnQuickDocx').addEventListener('click', runDocxExport);

  pwInput.focus();
})();
