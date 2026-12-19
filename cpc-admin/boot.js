/* boot.js — 잠금 화면과 시작
   data.enc.json(암호문)을 비밀번호로 풀어야 앱 데이터(_seed_data · templates)가
   메모리에 올라오고, 그 뒤에 앱 스크립트가 차례로 실행됩니다.
   이 파일에는 비밀번호도, 교인 개인정보도 들어 있지 않습니다. */
(function () {
  'use strict';

  /* 잠금 해제 뒤에 차례로 불러올 앱 스크립트 (templates.js 는 암호문 안에서 먼저 실행) */
  var APP = [
    'assets.js', 'core.js', 'ui.js', 'docx.js',
    'cat-bulletin.js', 'cat-funeral.js', 'cat-family.js', 'cat-visit.js', 'cat-vcard.js',
    'cat-group.js', 'cat-absent.js', 'cat-baptism.js', 'cat-admin.js', 'cat-duty.js',
    'cat-prayer.js',
    'app.js'
  ];
  var V = '?v=20261218b';
  var BUILT = '2026-12-18';

  var $ = function (id) { return document.getElementById(id); };
  var lockEl = $('lockScreen'), form = $('lockForm'), pwEl = $('pw'), msgEl = $('lockMsg'),
      submitBtn = $('lockSubmit'), toggle = $('pwToggle');
  var blob = null, busy = false, unlocked = false;

  var EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3.2"/></svg>';
  var EYE_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5c1 0 1.9.2 2.8.5"/><path d="M6.6 7.1A17 17 0 0 0 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.2-1.1"/><path d="M9.6 9.7a3.2 3.2 0 0 0 4.5 4.5"/><path d="M14.8 5.9A10 10 0 0 1 21.5 12a17.5 17.5 0 0 1-2.6 3.4"/><path d="M3.5 3.5l17 17"/></svg>';

  function setMsg(t, kind) {
    msgEl.textContent = t || '';
    msgEl.className = 'lock-msg' + (kind ? ' ' + kind : '');
  }
  function b64(s) {
    var bin = atob(s), n = bin.length, out = new Uint8Array(n);
    for (var i = 0; i < n; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  toggle.addEventListener('click', function () {
    var show = pwEl.type === 'password';
    pwEl.type = show ? 'text' : 'password';
    toggle.innerHTML = show ? EYE_OFF : EYE;
    toggle.setAttribute('aria-pressed', show ? 'true' : 'false');
    toggle.setAttribute('aria-label', show ? '비밀번호 숨기기' : '비밀번호 보기');
    pwEl.focus();
  });
  pwEl.addEventListener('input', function () {
    if (form.classList.contains('lock-err')) { form.classList.remove('lock-err'); setMsg(''); }
  });

  function fail(text) {
    setMsg(text);
    form.classList.add('lock-err');
    var card = lockEl.querySelector('.lock-card');
    card.classList.remove('shake');
    void lockEl.offsetWidth;
    card.classList.add('shake');
    try { pwEl.select(); } catch (e) {}
  }

  /* templates.js 소스(암호문 안에 있음)를 일반 스크립트처럼 실행 */
  function runTemplates(src, cb) {
    var url = null, done = false;
    function finish(err) {
      if (done) return;
      done = true;
      if (url) { try { URL.revokeObjectURL(url); } catch (e) {} }
      cb(err);
    }
    try {
      url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
    } catch (e) { url = null; }
    if (url) {
      var s = document.createElement('script');
      s.src = url;
      s.onload = function () { finish(null); };
      s.onerror = function () { finish(new Error('tpl')); };
      document.body.appendChild(s);
      return;
    }
    try { (new Function(src))(); finish(null); } catch (e2) { finish(e2 || new Error('tpl')); }
  }

  /* 한 번만 하는 명단 채우기 — 이전(명단을 뺀) 배포본을 쓰던 기기의 저장분에는
     장례 1주기·위원회·교사·세례 명단이 빈 배열로 남아 있다. 비어 있는 칸만
     암호문에서 푼 초기값으로 채우고, 사용자가 고친 내용은 건드리지 않는다. */
  var MIGRATE_KEY = 'cpc-admin-seedfill-20261201';
  var MIGRATE_KEY2 = 'cpc-admin-seedfill-20261210c';
  var MIGRATE_KEY3 = 'cpc-admin-deacon65-20261210';
  function fillRosters() {
    try {
      if (localStorage.getItem(MIGRATE_KEY) === '1') return [];
      var S = window.CPC && window.CPC.S, seed = window.CPC_SEED;
      if (!S || !S.data || !seed) return [];
      var changed = [];
      var a = S.data.admin || (S.data.admin = {});
      var sa = seed.admin || seed;   /* _seed_data 는 admin 없이 평평한 구조 */
      var pairs = [
        [S.data, 'funeralList', seed.funeralList],
        [a, 'committees', sa.committees],
        [a, 'teachers', sa.teachers],
        [a, 'events', sa.events]
      ];
      pairs.forEach(function (t) {
        var obj = t[0], key = t[1], src = t[2];
        if (!obj || !Array.isArray(src) || !src.length) return;
        if (!Array.isArray(obj[key]) || obj[key].length === 0) {
          obj[key] = JSON.parse(JSON.stringify(src));
          changed.push(key);
        }
      });
      var b = S.data.baptism, bSeed = seed.baptism && seed.baptism.roster;
      if (b && Array.isArray(bSeed) && bSeed.length &&
          (!Array.isArray(b.roster) || !b.roster.length)) {
        b.roster = JSON.parse(JSON.stringify(bSeed));
        changed.push('baptism.roster');
      }
      if (changed.length) {
        try { window.CPC.save(true); window.CPC.rerenderAll(); } catch (e) {}
      }
      localStorage.setItem(MIGRATE_KEY, '1');
      return changed;
    } catch (e) { return []; }
  }

  /* 한 번 더 하는 명단 채우기 (2026-12-10) — 위원회·교사·제직·찬양대의
     ‘비어 있는 칸’만 암호문 안의 2026 원본 문서 값으로 채운다.
     이미 채워 둔 칸(사용자가 고친 내용)은 건드리지 않는다. */
  function fillYearly() {
    try {
      if (localStorage.getItem(MIGRATE_KEY2) === '1') return [];
      var S = window.CPC && window.CPC.S, seed = window.CPC_SEED_DATA;
      /* templates.js 의 SEED 는 위원회·교사만 담으므로, 제직·찬양대 초기값은
         암호문에서 푼 원본(_seed_data) 에서 직접 읽는다. */
      if (!S || !S.data || !seed) return [];
      var cp = function (o) { return JSON.parse(JSON.stringify(o)); };
      var a = S.data.admin || (S.data.admin = {});
      var sa = seed.admin || seed;   /* _seed_data 는 admin 없이 평평한 구조 */
      var changed = [];
      var emptyArr = function (x) { return !Array.isArray(x) || !x.length; };

      if (Array.isArray(sa.committees) && sa.committees.length && emptyArr(a.committees)) {
        a.committees = cp(sa.committees); changed.push('committees');
        try { delete a.ctree; } catch (e) {}
      }
      if (Array.isArray(sa.teachers) && sa.teachers.length && emptyArr(a.teachers)) {
        a.teachers = cp(sa.teachers); changed.push('teachers');
        try { delete a.ttree; } catch (e) {}
      }

      var o = a.officers;
      if (sa.officers && (!o || typeof o !== 'object' || !Array.isArray(o.people) || !o.people.length)) {
        var keep = (o && typeof o === 'object') ? o : {};
        var fresh = cp(sa.officers);
        fresh.year = keep.year || fresh.year;
        fresh.office = keep.office || fresh.office;
        fresh.status = keep.status || 'all';
        fresh.q = keep.q || '';
        a.officers = fresh; changed.push('officers');
      } else if (o && typeof o === 'object' && !o.clerk && sa.officers && sa.officers.clerk) {
        o.clerk = sa.officers.clerk; changed.push('officers.clerk');
      }

      var c = a.choir, sc = sa.choir;
      if (sc && Array.isArray(sc.teams) && sc.teams.length) {
        var blank = !c || !Array.isArray(c.teams) || !c.teams.length || c.teams.every(function (t) {
          var lead = (t && t.leaders ? t.leaders : []).filter(function (x) { return x && String(x.n || '').trim(); });
          var mems = (t && t.parts ? t.parts : []).reduce(function (n, p) {
            return n + ((p && p.members) ? p.members.filter(function (m) { return String(m || '').trim(); }).length : 0);
          }, 0);
          return !lead.length && !mems;
        });
        if (blank) {
          var ch = cp(sc);
          ch.year = (c && c.year) || ch.year;
          a.choir = ch; changed.push('choir');
        }
      }

      if (changed.length) {
        try { window.CPC.save(true); window.CPC.rerenderAll(); } catch (e) {}
      }
      localStorage.setItem(MIGRATE_KEY2, '1');
      return changed;
    } catch (e) { return []; }
  }

  /* 한 번 더 (2026-12-10) — 이미 기기에 제직 명단을 저장해 둔 경우에도
     암호문에 담아 둔 생년월일(birth)을 이름으로 맞춰 보강하고, 그 해 기준
     만 65세 이상 안수집사를 은퇴안수집사로 옮긴다. */
  function fillDeacon65() {
    try {
      if (localStorage.getItem(MIGRATE_KEY3) === '1') return [];
      var S = window.CPC && window.CPC.S, seed = window.CPC_SEED_DATA;
      if (!S || !S.data || !seed) return [];
      var o = (S.data.admin || {}).officers;
      if (!o || !Array.isArray(o.people)) { localStorage.setItem(MIGRATE_KEY3, '1'); return []; }
      var sp = (seed.officers && seed.officers.people) || [];
      var byName = {};
      sp.forEach(function (p) {
        var n = p && String(p.name || '').replace(/\s+/g, '');
        if (n && p.birth && !byName[n]) byName[n] = p.birth;
      });
      var filled = 0;
      o.people.forEach(function (p) {
        if (!p || typeof p !== 'object') return;
        if (p.birth) return;
        var b = byName[String(p.name || '').replace(/\s+/g, '')];
        if (b) { p.birth = b; filled++; }
      });
      var moved = [];
      var c = (window.CPC.cats || []).filter(function (x) { return x && x.id === 'admin'; })[0];
      if (c && typeof c.promoteOver65 === 'function') moved = c.promoteOver65(o, false) || [];
      if (filled || moved.length) {
        try { window.CPC.save(true); window.CPC.rerenderAll(); } catch (e) {}
      }
      localStorage.setItem(MIGRATE_KEY3, '1');
      var out = [];
      if (filled) out.push('officers.birth');
      if (moved.length) out.push('officers.promote');
      return out;
    } catch (e) { return []; }
  }

  function loadApp(i, cb) {
    if (i >= APP.length) { cb(null); return; }
    var s = document.createElement('script');
    s.src = APP[i] + V;
    s.onload = function () { loadApp(i + 1, cb); };
    s.onerror = function () { cb(new Error('script:' + APP[i])); };
    document.body.appendChild(s);
  }

  function start(payload) {
    unlocked = true;
    window.CPC_SEED_DATA = payload.seed || {};
    runTemplates(payload.tpl || '', function (err) {
      if (err || !window.CPC_SEED) {
        unlocked = false;
        fail('앱 자료를 읽지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
        return;
      }
      window.CPC_BUILT = payload.built || BUILT;
      loadApp(0, function (err2) {
        if (err2 || !window.CPC || !window.CPC.boot) {
          unlocked = false;
          fail('앱 파일을 불러오지 못했습니다. 잠시 뒤 새로고침해 주세요.');
          return;
        }
        try { window.__cpcFilled = fillRosters().concat(fillYearly()).concat(fillDeacon65()); } catch (e) {}
        document.body.classList.remove('locked');
        document.documentElement.classList.remove('locked');
        lockEl.classList.add('gone');
        setTimeout(function () { lockEl.style.display = 'none'; }, 360);
      });
    });
  }

  async function unlock(pass) {
    if (busy) return;
    busy = true;
    submitBtn.disabled = true;
    submitBtn.textContent = '여는 중…';
    form.classList.remove('lock-err');
    setMsg('');
    try {
      if (!(window.crypto && window.crypto.subtle && window.crypto.subtle.importKey)) {
        throw new Error('nocrypto');
      }
      if (!blob) {
        var res = await fetch('data.enc.json', { cache: 'no-store', credentials: 'omit' });
        if (!res.ok) throw new Error('http:' + res.status);
        blob = await res.json();
      }
      var enc = new TextEncoder();
      var km = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
      var key = await crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt: b64(blob.salt), iterations: blob.iter, hash: 'SHA-256' },
        km, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      var plain;
      try {
        plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(blob.iv), tagLength: 128 }, key, b64(blob.ct));
      } catch (e) {
        throw new Error('badpw');
      }
      var payload;
      try { payload = JSON.parse(new TextDecoder().decode(plain)); } catch (e) { throw new Error('format'); }
      if (!payload || !payload.seed || !payload.tpl) throw new Error('format');
      /* 비밀번호는 메모리에만 둔다 — 심방 교적부 탭이 교적부(/directory/)의
         같은 암호문을 이 화면에서 풀어 교인 명부를 쓰기 위해 필요하다.
         저장소(localStorage)에는 남기지 않는다. */
      try { window.CPC_PASS = pass; } catch (e) {}
      submitBtn.textContent = '열었습니다';
      start(payload);
      return;
    } catch (e) {
      var m = String((e && e.message) || e);
      if (m === 'badpw') fail('비밀번호가 맞지 않습니다');
      else if (m === 'nocrypto') fail('이 브라우저에서는 열 수 없습니다. HTTPS 주소로 다시 열어 주세요.');
      else if (m.indexOf('http:') === 0) fail('자료 파일을 불러오지 못했습니다 (' + m.slice(5) + '). 잠시 뒤 다시 시도해 주세요.');
      else fail('열지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
      busy = false;
      submitBtn.disabled = false;
      submitBtn.textContent = '열기';
    }
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = pwEl.value;
    if (!v) { fail('비밀번호를 입력해 주세요'); pwEl.focus(); return; }
    unlock(v);
  });

  /* 뒤로가기 캐시로 잠금이 풀린 화면이 되살아나지 않도록 */
  window.addEventListener('pageshow', function (e) {
    if (e.persisted && !unlocked) location.reload();
  });

  try { pwEl.focus(); } catch (e) {}
})();
