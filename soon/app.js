/* =====================================================================
   CPC 믿음·소망·사랑·생명 공동체 — harvestermusicmission/soon/app.js
   · 명단(data.enc.json)·교적부 사진(dirphotos.enc.json)은 PBKDF2-SHA256 310,000 +
     AES-256-GCM 슬롯 구조로만 보관합니다. (community 앱과 같은 형식)
   · 저장소: Supabase RPC(soon_*) ↔ 이 기기(localStorage) 폴백을 Api 하나로 감쌉니다.
   · 순원: 공동체·순장 카드·순원 명단·내 정보 수정 / 목사님께 / 심방 신청 / 말씀·주보 / 순장 보고서
   · 담당 목사님(관리자): 비공개 메시지함 · 심방 신청함 · 순모임 보고서함 · 순장·코드·승인 · 주보·말씀 관리
   ===================================================================== */
(function () {
  'use strict';

  var SB_URL = 'https://ucjatlhehtxsynvjvrwb.supabase.co';
  var SB_KEY = 'sb_publishable_Mbq-EqecF3uvYA3XBj8JHw_SpRd4gpD';
  var DATA_URL = 'data.enc.json';
  var DIR_PHOTOS_URL = 'dirphotos.enc.json';
  var ABSENCE_URL = 'absence-data.enc.json';
  var ATTEND_URL = 'attendance-data.enc.json';
  var SB_STORAGE = SB_URL + '/storage/v1/object/community-photos';
  var SB_PUBLIC = SB_URL + '/storage/v1/object/public/community-photos';
  var SS_SESSION = 'cpc_soon_session_v1';
  var LS_LOCAL = 'cpc_soon_local_v1';
  var LS_MINE = 'cpc_soon_mine_v1';
  var LS_PROBE = 'cpc_soon_probe_v1';
  var LS_ABS_CONTACT = 'cpc_soon_abs_contact_v1';
  var LS_ABS_STATUS = 'cpc_soon_abs_status_v1';
  var LS_ABS_PHONE = 'cpc_soon_phone_overrides_v1';
  var ADMIN_SCOPE = '__admin__';
  var ABS_COMMS = ['믿음', '소망', '사랑', '생명'];

  var ROOMS = ['믿음', '소망', '사랑', '생명', '미배정'];
  var VTYPES = ['가정심방', '환우심방', '이사심방', '감사심방', '기도·상담', '기타'];
  var VTIMES = ['오전 (9시~12시)', '오후 (12시~3시)', '저녁 (3시~7시)', '아무 때나 좋아요'];
  var LINK_SLOTS = [
    { k: 'bulletin', label: '교회 주보 게시판' },
    { k: 'homeworship', label: '가정예배 순서지' },
    { k: 'sermon', label: '주일예배 설교 게시판' },
    { k: 'channel', label: '유튜브 채널' },
    { k: 'guide', label: '순모임 교재 게시판' }
  ];
  var RES_KINDS = { bulletin: '주보', homeworship: '가정예배 순서지', sermon: '주일 설교', guide: '순모임 교재' };
  var MSG_ST = { new: '새 메시지', read: '읽음', done: '처리 완료' };
  var VIS_ST = { received: '접수', scheduled: '일정 확정', done: '완료' };
  var UPD_ST = { pending: '승인 대기', approved: '승인됨', rejected: '거절됨' };

  var state = {
    pass: '', admin: '', role: 'member', scope: '', community: '믿음',
    tab: 'community', district: 'all', sun: 'all', q: '',
    data: null, mode: 'local', probed: false, pinError: false,
    dirPhotos: {}, dirPhotoState: 'idle',
    absence: null, absenceState: 'idle', absDate: '', absComm: 'all', absStatus: 'all', absContact: {}, absStatusOv: {}, absPhoneOv: {},
    attend: null, attendState: 'idle', absCat: 'absent', absSvc: 'all', absView: 'cards', absScroll: false,
    leaders: {}, updates: [], messages: [], visitations: [], reports: [], resources: [],
    leaderConfig: {}, myUpdates: [], memberOverrides: {},
    leaderVerified: false, leaderScope: '', leaderCode: '',
    msgFilter: 'all', visFilter: 'all', visCommunity: 'all', repCommunity: 'all', repMonth: 'all',
    vtype: VTYPES[0], lrSlot: null, laSlot: null,
    pmMatched: null, vrMatched: null, editCtx: null, ldCtx: null
  };

  /* ---------------- utils ---------------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function b64bytes(s) {
    var bin = atob(s), n = bin.length, out = new Uint8Array(n), i;
    for (i = 0; i < n; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  async function decryptPayload(payload, pass) {
    if (!(window.crypto && window.crypto.subtle && window.crypto.subtle.importKey)) throw new Error('이 브라우저에서는 암호 해제를 쓸 수 없습니다.');
    if (!payload || !payload.ct) throw new Error('자료 형식이 올바르지 않습니다.');
    var enc = new TextEncoder();
    var km = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
    var key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: b64bytes(payload.salt), iterations: payload.iter || 310000, hash: 'SHA-256' },
      km, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    var plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64bytes(payload.iv), tagLength: 128 }, key, b64bytes(payload.ct));
    var txt = new TextDecoder().decode(plain);
    try { return JSON.parse(txt); } catch (e) { throw new Error('암호는 풀렸지만 자료 형식이 다릅니다.'); }
  }
  async function decryptAny(payload, pass) {
    if (payload && payload.slots) {
      var keys = ['member', 'admin'], i;
      for (i = 0; i < keys.length; i++) {
        var slot = payload.slots[keys[i]];
        if (!slot) continue;
        try { return { data: await decryptPayload(slot, pass), role: keys[i] }; } catch (e) {}
      }
      throw new Error('bad_pass');
    }
    return { data: await decryptPayload(payload, pass), role: 'member' };
  }

  /* 교적부 사진 봉투(v3): 사진 본문은 한 번만 암호화하고 열쇠만 코드별로 감싸 둔 형식 */
  async function photoDerive(pw, slot) {
    var enc = new TextEncoder();
    var km = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: b64bytes(slot.salt), iterations: slot.iter || 310000, hash: 'SHA-256' },
      km, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  }
  async function decryptPhotoStore(payload, pass) {
    if (!payload) return null;
    if (payload.kw) {
      var order = ['member', 'admin'], i;
      for (i = 0; i < order.length; i++) {
        var slot = payload.kw[order[i]];
        if (!slot) continue;
        try {
          var kek = await photoDerive(pass, slot);
          var raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64bytes(slot.iv), tagLength: 128 }, kek, b64bytes(slot.ct));
          var dk = await crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['decrypt']);
          var plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64bytes(payload.iv), tagLength: 128 }, dk, b64bytes(payload.ct));
          return JSON.parse(new TextDecoder().decode(plain));
        } catch (e) {}
      }
      return null;
    }
    var out = await decryptAny(payload, pass);
    return out.data;
  }
  async function loadDirPhotos(pass) {
    if (state.dirPhotoState === 'ready' || state.dirPhotoState === 'loading') return;
    state.dirPhotoState = 'loading';
    try {
      var res = await fetch(DIR_PHOTOS_URL + '?v=20261226c', { credentials: 'omit' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var obj = await decryptPhotoStore(await res.json(), pass);
      var src = (obj && obj.photos) || {};
      var photos = {};
      Object.keys(src).forEach(function (k) {
        if (typeof src[k] === 'string' && src[k]) photos[String(k)] = src[k];
      });
      state.dirPhotos = photos;
      state.dirPhotoState = 'ready';
    } catch (e) {
      state.dirPhotos = {};
      state.dirPhotoState = 'fail';
    }
    if (!$('app').hidden) renderPanel();
  }

  /* ---------------- 결석자 · 문자 (주일별 결석 자료 · absence-data.enc.json) ---------------- */
  async function loadAbsence(pass) {
    if (state.absenceState === 'ready' || state.absenceState === 'loading') return;
    state.absenceState = 'loading';
    try {
      var res = await fetch(ABSENCE_URL + '?v=20261231a', { credentials: 'omit' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var payload = await res.json();
      var out = await decryptAny(payload, pass);
      var obj = out.data;
      if (!obj || !obj.weeks || !obj.weeks.length) throw new Error('bad_absence_data');
      obj.weeks.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
      state.absence = obj;
      state.absenceState = 'ready';
      if (!state.absDate || !obj.weeks.some(function (w) { return w.date === state.absDate; })) state.absDate = obj.weeks[0].date;
      /* 2026-12-31: 출결 자료의 가정 id 를 명단(data.enc.json) id 로 맞추면서, 이 기기에 옛 id 로 저장된
         연락 완료·메모가 있으면 새 id 로 이어 줍니다. */
      try {
        var moved = false;
        (obj.weeks || []).forEach(function (w) {
          var day = state.absContact && state.absContact[w.date];
          if (!day) return;
          (w.items || []).forEach(function (it) {
            if (!it.legacy_id) return;
            if (day[it.legacy_id] != null) {
              if (day[it.id] == null) day[it.id] = day[it.legacy_id];
              delete day[it.legacy_id]; moved = true;
            }
          });
        });
        if (moved) saveAbsContact();
      } catch (e) {}
    } catch (e) {
      state.absence = null;
      state.absenceState = 'fail';
    }
    if (!$('app').hidden) {
      buildFnTabs();
      if (state.tab === 'absent') renderPanel();
    }
  }
  function absPass() { return state.role === 'admin' ? (state.admin || state.pass) : state.pass; }
  async function loadAttendance(pass) {
    if (state.attendState === 'ready' || state.attendState === 'loading') return;
    state.attendState = 'loading';
    try {
      var res = await fetch(ATTEND_URL + '?v=20261231a', { credentials: 'omit' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var out = await decryptAny(await res.json(), pass);
      var obj = out.data;
      if (!obj || !obj.weeks || !obj.weeks.length) throw new Error('bad_attendance_data');
      obj.weeks.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
      state.attend = obj;
      state.attendState = 'ready';
    } catch (e) {
      state.attend = null;
      state.attendState = 'fail';
    }
    if (!$('app').hidden && state.tab === 'absent') renderPanel();
  }
  function attWeeks() { return (state.attend && state.attend.weeks) || []; }
  function attWeek(date) {
    var ws = attWeeks(), want = date || state.absDate, i;
    for (i = 0; i < ws.length; i++) if (ws[i].date === want) return ws[i];
    return null;
  }
  function absWeeks() { return (state.absence && state.absence.weeks) || []; }
  function absWeek(date) {
    var ws = absWeeks(), want = date || state.absDate, i;
    for (i = 0; i < ws.length; i++) if (ws[i].date === want) return ws[i];
    return ws[0] || null;
  }
  function absBadge() {
    var ws = absWeeks(), s = ws[0] && ws[0].summary;
    return s ? (Number(s.absent) || 0) : 0;
  }
  function loadAbsContact() {
    try {
      var raw = JSON.parse(localStorage.getItem(LS_ABS_CONTACT) || '{}');
      state.absContact = (raw && typeof raw === 'object') ? raw : {};
    } catch (e) { state.absContact = {}; }
  }
  function saveAbsContact() {
    try { localStorage.setItem(LS_ABS_CONTACT, JSON.stringify(state.absContact)); } catch (e) {}
  }
  function absRec(date, id) {
    var d = state.absContact[date];
    return (d && d[id]) || null;
  }
  function setAbsDone(date, id, done) {
    var d = state.absContact[date] || (state.absContact[date] = {});
    var r = d[id] || (d[id] = {});
    r.done = !!done;
    if (!r.done && !r.memo) delete d[id];
    saveAbsContact();
  }
  function setAbsMemo(date, id, memo) {
    var d = state.absContact[date] || (state.absContact[date] = {});
    var r = d[id] || (d[id] = {});
    r.memo = memo || '';
    if (!r.done && !r.memo) delete d[id];
    saveAbsContact();
  }
  /* 상태·사유 직접 수정 (2026-12-31) — 이 기기에만 저장. 키는 {주일}::{가정 id} (명단의 정식 id).
     Supabase soon_* 테이블 미적용이라 기기 간 동기화는 하지 않습니다. */
  function loadAbsStatusOv() {
    try {
      var raw = JSON.parse(localStorage.getItem(LS_ABS_STATUS) || '{}');
      state.absStatusOv = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
    } catch (e) { state.absStatusOv = {}; }
  }
  function saveAbsStatusOv() {
    try { localStorage.setItem(LS_ABS_STATUS, JSON.stringify(state.absStatusOv)); } catch (e) {}
  }
  function absOvKey(date, id) { return String(date) + '::' + String(id); }
  function absOvGet(date, id) {
    var ov = state.absStatusOv && state.absStatusOv[absOvKey(date, id)];
    if (!ov || ['blank', 'reason', 'sick', 'sep'].indexOf(ov.st) < 0) return null;
    return { st: ov.st, reason: String(ov.reason || '') };
  }
  function absWithOv(date, it) {
    if (!it) return it;
    var ov = it.st === 'attend' ? null : absOvGet(date, it.id);
    var po = absPhoneOv(it.id);
    if (!ov && !po) return it;
    var c = {};
    Object.keys(it).forEach(function (k) { c[k] = it[k]; });
    if (ov) { c.st = ov.st; c.reason = ov.reason; c._ed = 1; }
    if (po) { c.phone = po.phone; c.phone2 = po.home; c._phEd = 1; }
    return c;
  }
  /* 연락처 직접 입력·수정 (2026-12-31) — 이 기기에만 저장. 키는 명단의 정식 가정 id(m-XXX) → { phone, home }.
     주일이 바뀌어도 같은 가정에 그대로 붙고, Supabase soon_* 테이블 미적용이라 기기 간 동기화는 하지 않습니다. */
  function loadAbsPhoneOv() {
    try {
      var raw = JSON.parse(localStorage.getItem(LS_ABS_PHONE) || '{}');
      state.absPhoneOv = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
    } catch (e) { state.absPhoneOv = {}; }
  }
  function saveAbsPhoneOv() {
    try {
      if (!state.absPhoneOv || !Object.keys(state.absPhoneOv).length) localStorage.removeItem(LS_ABS_PHONE);
      else localStorage.setItem(LS_ABS_PHONE, JSON.stringify(state.absPhoneOv));
    } catch (e) {}
  }
  function absPhoneOv(id) {
    var ov = state.absPhoneOv && state.absPhoneOv[String(id)];
    if (!ov || typeof ov !== 'object') return null;
    var phone = String(ov.phone || '').trim(), home = String(ov.home || '').trim();
    if (!phone) return null;
    return { phone: phone, home: home };
  }
  function absSmWithOv(date, baseSm, rawItems) {
    var has = false, i;
    for (i = 0; i < rawItems.length; i++) {
      if (rawItems[i].st !== 'attend' && absOvGet(date, rawItems[i].id)) { has = true; break; }
    }
    if (!has) return baseSm;
    var sm = {};
    Object.keys(baseSm || {}).forEach(function (k) { sm[k] = baseSm[k]; });
    if (baseSm && baseSm.comm) {
      sm.comm = {};
      Object.keys(baseSm.comm).forEach(function (k) {
        sm.comm[k] = {};
        Object.keys(baseSm.comm[k] || {}).forEach(function (f) { sm.comm[k][f] = baseSm.comm[k][f]; });
      });
    }
    function inAbs(st) { return st === 'blank' || st === 'reason' || st === 'sick'; }
    rawItems.forEach(function (it) {
      if (it.st === 'attend') return;
      var ov = absOvGet(date, it.id); if (!ov) return;
      var b = ['reason', 'sick', 'sep'].indexOf(it.st) >= 0 ? it.st : 'blank';
      var n = ov.st;
      if (b === n) return;
      var dAbs = (inAbs(n) ? 1 : 0) - (inAbs(b) ? 1 : 0);
      var targets = [sm];
      if (sm.comm && sm.comm[it.comm]) targets.push(sm.comm[it.comm]);
      targets.forEach(function (t) {
        t[b] = Math.max(0, (Number(t[b]) || 0) - 1);
        t[n] = (Number(t[n]) || 0) + 1;
        t.absent = Math.max(0, (Number(t.absent) || 0) + dAbs);
      });
    });
    return sm;
  }
  function absBadgeText(it) {
    if (it.st === 'reason') return it.reason ? ('사유 · ' + it.reason) : '사유';
    if (it.st === 'sick') return it.reason || '환우';
    if (it.st === 'sep') return '별도(장결)';
    return '미체크';
  }
  function absCardHTML(it, date) {
    var rec = absRec(date, it.id) || {};
    var tel = telHref(it.phone), sms = smsHref(it.phone, pastorSmsBody(it.comm));
    var cls = 'abscard st-' + it.st + (rec.done ? ' is-done' : '');
    var meta = [it.comm, it.dist, it.sun, it.role].filter(Boolean).join(' · ');
    var badgeCls = it.st === 'reason' ? ' reason' : it.st === 'sick' ? ' sick' : it.st === 'sep' ? ' sep' : '';
    var alt = it.phone2 ? '<span class="alt">☎ ' + esc(it.phone2) + '</span>' : '';
    var stBadge = '<button type="button" class="abs-badge abs-stbtn' + badgeCls + '" data-act="abs-stedit" data-id="' + esc(it.id) + '" aria-label="' + esc(it.name + ' 상태·사유 수정 — ' + absBadgeText(it)) + '">' +
      esc(absBadgeText(it)) + '<span class="abs-pen" aria-hidden="true">✏️</span></button>' +
      (it._ed ? '<span class="abs-edited">수정됨</span>' : '');
    return '<article class="' + cls + '" data-abs-id="' + esc(it.id) + '">' +
      '<div class="abs-card-top">' + absPhotoHTML(it.id, it.name, 'c') +
        '<div class="abs-ch"><div class="ab-name-row"><span class="ab-name">' + esc(it.name) + '</span>' +
          stBadge +
          (rec.done ? '<span class="abs-badge done">연락 완료</span>' : '') +
        '</div>' +
        '<div class="abs-meta">' + esc(meta) + '</div></div>' +
      '</div>' +
      (it.memo ? '<div class="abs-note">' + esc(it.memo) + '</div>' : '') +
      (it.phone ? '<div class="abs-phone">📞 ' + esc(it.phone) + (it._phEd ? ' <span class="abs-edited">수정됨</span>' : '') + alt + '</div>'
                : '<div class="abs-phone none">연락처가 없습니다</div>') +
      absPhoneBtnsHTML(it, tel, sms) +
      '<div class="abs-contact">' +
        '<label class="abs-done"><input type="checkbox" data-act="abs-done" data-id="' + esc(it.id) + '"' + (rec.done ? ' checked' : '') + '> 연락 완료</label>' +
        '<input class="abs-memo" type="text" data-act="abs-memo" data-id="' + esc(it.id) + '" maxlength="120" placeholder="메모 (예: 부재중 · 저녁 연락)" value="' + esc(rec.memo || '') + '">' +
      '</div>' +
    '</article>';
  }
  /* 카드 보기 — 전화·문자 버튼 줄. 연락처가 없으면 큰 `＋ 연락처 입력` 버튼, 있으면 `✏️ 수정` 버튼 */
  function absPhoneBtnsHTML(it, tel, sms) {
    if (!it.phone) {
      return '<button type="button" class="abs-phadd card" data-act="abs-phoneedit" data-id="' + esc(it.id) + '" aria-label="' + esc(it.name + ' 연락처 입력') + '">＋ 연락처 입력</button>' +
        '<div class="abs-btns">' +
          '<a class="tel off" aria-disabled="true">📞 전화</a>' +
          '<a class="sms off" aria-disabled="true">💬 문자</a>' +
        '</div>';
    }
    return '<div class="abs-btns">' +
      (tel ? '<a class="tel" href="' + esc(tel) + '" aria-label="' + esc(it.name) + ' 전화">📞 전화</a>'
           : '<a class="tel off" aria-disabled="true">📞 전화</a>') +
      (sms ? '<a class="sms" href="' + esc(sms) + '" aria-label="' + esc(it.name) + '에게 문자">💬 문자</a>'
           : '<a class="sms off" aria-disabled="true">💬 문자</a>') +
      '<button type="button" class="abs-phbtn" data-act="abs-phoneedit" data-id="' + esc(it.id) + '" aria-label="' + esc(it.name + ' 연락처 수정') + '">✏️ 수정</button>' +
    '</div>';
  }
  function updateAbsProgress() {
    var el = $('absProgress'); if (!el) return;
    var cards = document.querySelectorAll('#panel .abscard'), done = 0, i;
    for (i = 0; i < cards.length; i++) if (cards[i].classList.contains('is-done')) done++;
    el.textContent = '연락 완료 ' + done + ' / ' + cards.length + '곳 · 남은 곳 ' + (cards.length - done) + '곳';
  }
  function absInCat(it, cat) {
    if (cat === 'attend') return it.st === 'attend';
    if (cat === 'sep') return it.st === 'sep';
    if (cat === 'absent') return it.st !== 'attend';
    return true;
  }
  function svcLabel(sv) { return sv ? (sv + '부 출석') : '출석'; }
  function absBadgeTextFor(it) {
    if (it.st === 'attend') return svcLabel(it.svc);
    return absBadgeText(it);
  }
  function absBadgeCls(it) {
    if (it.st === 'attend') return ' att';
    if (it.st === 'reason') return ' reason';
    if (it.st === 'sick') return ' sick';
    if (it.st === 'sep') return ' sep';
    return '';
  }
  function absCatTitle(cat, sm) {
    if (cat === 'all') return (sm.total || 0) + ' 전체 가정';
    if (cat === 'attend') return (sm.attended || 0) + ' 출석';
    if (cat === 'sep') return (sm.sep || 0) + ' 별도(장결)';
    return (sm.absent || 0) + ' 결석 (연락 대상)';
  }
  var ABS_ST_DEFS = [['all', '결석 전체'], ['blank', '미체크'], ['reason', '사유'], ['sick', '환우·양로'], ['sep', '별도']];
  var ABS_SVC_DEFS = [['all', '출석 전체'], ['1', '1부'], ['2', '2부'], ['3', '3부']];
  function absModel() {
    var w = absWeek(); if (!w) return null;
    var aW = attWeek(w.date);
    var full = !!(state.attendState === 'ready' && aW && aW.items && aW.items.length);
    var rawItems = full ? aW.items : (w.items || []);
    var items = rawItems.map(function (it) { return absWithOv(w.date, it); });
    var sm = absSmWithOv(w.date, (full && aW.summary) || w.summary || {}, rawItems);
    var cat = state.absCat || 'absent';
    var base = items.filter(function (it) { return absInCat(it, cat); });
    var inComm = base.filter(function (it) { return state.absComm === 'all' || it.comm === state.absComm; });
    var list;
    if (cat === 'absent') {
      list = inComm.filter(function (it) { return state.absStatus === 'all' ? it.st !== 'sep' : it.st === state.absStatus; });
    } else if (cat === 'attend') {
      list = inComm.filter(function (it) { return state.absSvc === 'all' || it.svc === state.absSvc; });
    } else {
      list = inComm.slice();
    }
    return { w: w, aW: aW, full: full, items: items, rawItems: rawItems, sm: sm, cat: cat, base: base, inComm: inComm, list: list };
  }
  function attCardHTML(it) {
    var tel = telHref(it.phone), sms = smsHref(it.phone, pastorSmsBody(it.comm));
    var meta = [it.comm, it.dist, it.sun, it.role].filter(Boolean).join(' · ');
    var alt = it.phone2 ? '<span class="alt">☎ ' + esc(it.phone2) + '</span>' : '';
    return '<article class="abscard st-att" data-abs-id="' + esc(it.id) + '">' +
      '<div class="abs-card-top">' + absPhotoHTML(it.id, it.name, 'c') +
        '<div class="abs-ch"><div class="ab-name-row"><span class="ab-name">' + esc(it.name) + '</span>' +
          '<span class="abs-badge att">' + esc(svcLabel(it.svc)) + '</span></div>' +
        '<div class="abs-meta">' + esc(meta) + '</div></div>' +
      '</div>' +
      (it.phone ? '<div class="abs-phone">📞 ' + esc(it.phone) + (it._phEd ? ' <span class="abs-edited">수정됨</span>' : '') + alt + '</div>'
                : '<div class="abs-phone none">연락처가 없습니다</div>') +
      absPhoneBtnsHTML(it, tel, sms) +
    '</article>';
  }
  function absTableHTML(m) {
    var rows = '', date = m.w.date, cat = m.cat;
    m.list.forEach(function (it) {
      var rec = absRec(date, it.id) || {};
      var tel = telHref(it.phone);
      var extra = '';
      if (cat !== 'attend') {
        if (rec.done) extra += '<span class="abs-tsmall done">✓ 연락 완료</span>';
        if (rec.memo) extra += '<span class="abs-tsmall">' + esc(rec.memo) + '</span>';
      }
      var stCell = it.st === 'attend'
        ? '<span class="abs-badge att">' + esc(absBadgeTextFor(it)) + '</span>'
        : '<button type="button" class="abs-stbtn" data-act="abs-stedit" data-id="' + esc(it.id) + '" aria-label="' + esc(it.name + ' 상태·사유 수정 — ' + absBadgeTextFor(it)) + '">' +
            '<span class="abs-badge' + absBadgeCls(it) + '">' + esc(absBadgeTextFor(it)) + '</span><span class="abs-pen" aria-hidden="true">✏️</span></button>' +
            (it._ed ? '<span class="abs-edited">수정됨</span>' : '');
      var ph = it.phone
        ? (tel ? '<a class="abs-tel" href="' + esc(tel) + '">' + esc(it.phone) + '</a>' : '<span class="abs-tel">' + esc(it.phone) + '</span>')
        : '<span class="abs-tel muted">연락처 없음</span>';
      var sms = it.phone ? smsHref(it.phone, pastorSmsBody(it.comm)) : '';
      if (it.phone) {
        ph += '<div class="abs-phact">' +
          (sms ? '<a class="abs-tsms" href="' + esc(sms) + '" aria-label="' + esc(it.name + '에게 문자 (담당 ' + pastorNameOf(it.comm) + ' 목사)') + '">💬 문자</a>' : '') +
          '<button type="button" class="abs-phedit" data-act="abs-phoneedit" data-id="' + esc(it.id) + '" aria-label="' + esc(it.name + ' 연락처 수정' + (it._phEd ? ' (수정됨)' : '')) + '" title="연락처 수정">✏️</button>' +
        '</div>';
        if (it.phone2) ph += '<span class="abs-tsmall">☎ ' + esc(it.phone2) + '</span>';
        if (it._phEd) ph += '<span class="abs-edited">수정됨</span>';
      } else {
        ph += '<button type="button" class="abs-phadd" data-act="abs-phoneedit" data-id="' + esc(it.id) + '" aria-label="' + esc(it.name + ' 연락처 입력') + '">＋ 연락처 입력</button>';
      }
      rows += '<tr>' +
        '<td><span class="tcomm">' + esc(it.comm) + '</span><span class="tdist">' + esc(it.dist + ' ' + it.sun) + '</span></td>' +
        '<td class="c-name"><div class="abs-namecell">' + absPhotoHTML(it.id, it.name, 't') +
          '<div class="nmwrap"><b>' + esc(it.name) + '</b>' + (it.role ? '<span class="trole">' + esc(it.role) + '</span>' : '') + '</div></div></td>' +
        '<td class="c-st">' + stCell + extra + '</td>' +
        '<td class="c-ph">' + ph + '</td></tr>';
    });
    var adminNote = state.role === 'admin'
      ? '<p class="abs-adminhint">📷 사진을 누르면 그 가정의 사진을 올리거나 바꿀 수 있습니다. 사진이 없는 집은 <b class="plus">＋</b> 표시가 있습니다.</p>'
      : '';
    var editHint = '<p class="abs-edit-hint">✏️ <b>상태/사유</b> 배지·<b>연락처 ✏️</b>를 누르면 상태·사유·전화번호를 고칠 수 있어요 (이 기기에 저장) · 💬 <b>문자</b>는 공동체 담당 목사님(믿음·소망 최용진 / 사랑·생명 유효석) 이름으로 정해진 문구가 채워집니다.</p>';
    return '<button type="button" class="abs-printbtn" data-act="abs-print">🖨️ PDF 저장 · 출력</button>' +
      '<p class="abs-printhint">인쇄 화면에서 두 손가락으로 펼치면 PDF로 저장할 수 있어요. (지금 고른 공동체·상태 그대로 인쇄됩니다)</p>' +
      adminNote +
      editHint +
      '<div class="abs-tablebox">' +
      '<div class="abs-tabletop"><span class="tt">한눈에 표 · ' + m.list.length + '가정</span>' +
        '<button type="button" class="abs-copybtn" data-act="abs-copy">📋 표 복사</button></div>' +
      '<div class="abs-tscroll"><table class="abs-table">' +
        '<colgroup><col class="c1"><col class="c2"><col class="c3"><col class="c4"></colgroup>' +
        '<thead><tr><th>공동체·교구·순</th><th>이름</th><th>상태/사유</th><th>전화/연락</th></tr></thead>' +
        '<tbody>' + rows + '</tbody></table></div></div>';
  }
  function absTableText(m) {
    var lines = ['[' + absCatTitle(m.cat, m.sm) + '] ' + (m.w.label || fmtDate(m.w.date)) + ' · ' + m.list.length + '가정'];
    lines.push(['공동체', '교구·순', '이름', '상태/사유', '전화'].join('\t'));
    m.list.forEach(function (it) {
      var rec = absRec(m.w.date, it.id) || {};
      var st = absBadgeTextFor(it) + (rec.done ? ' / 연락 완료' : '') + (rec.memo ? ' (' + rec.memo + ')' : '');
      lines.push([it.comm, it.dist + ' ' + it.sun, it.name, st, it.phone || ''].join('\t'));
    });
    return lines.join('\n');
  }
  function buildAbsPrintHTML(m) {
    var w = m.w, cat = m.cat;
    var sm = (state.absComm !== 'all' && m.sm && m.sm.comm && m.sm.comm[state.absComm]) ? m.sm.comm[state.absComm] : (m.sm || {});
    var dateLabel = w.label || fmtDate(w.date);
    var catT = absCatTitle(cat, sm);
    var commT = state.absComm === 'all' ? '전체 공동체' : state.absComm + ' 공동체';
    var title = 'CPC 공동체 · ' + (cat === 'absent' ? '결석자 ' : '') + '한눈에 표';
    var html = '<h1>' + esc(title) + '</h1>' +
      '<p class="pr-sub">세리토스장로교회 · ' + esc(dateLabel) + ' · ' + esc(catT) + ' · ' + esc(commT) + ' · ' + m.list.length + '가정 · 출력 ' + esc(todayISO()) + '</p>';
    if (!m.list.length) { html += '<p class="pr-row">해당하는 가정이 없습니다.</p>'; return html; }
    html += '<table class="pr-abs"><colgroup><col class="pc0"><col class="pc1"><col class="pc2"><col class="pc3"><col class="pc4"></colgroup>' +
      '<thead><tr><th class="cph">사진</th><th>공동체·교구·순</th><th>이름</th><th>상태/사유</th><th>전화/연락</th></tr></thead><tbody>';
    m.list.forEach(function (it) {
      var rec = absRec(w.date, it.id) || {};
      var photo = photoOf(it.id);
      var ph = photo
        ? '<span class="pr-ph"><img src="' + esc(photo) + '" alt=""></span>'
        : '<span class="pr-ph"><span class="pr-ini">' + esc(initialOf(it.name)) + '</span></span>';
      var extra = '';
      if (cat !== 'attend') {
        if (rec.done) extra += '<span class="pr-extra done">✓ 연락 완료</span>';
        if (rec.memo) extra += '<span class="pr-extra">' + esc(rec.memo) + '</span>';
      }
      var tel = it.phone ? esc(it.phone) : '<span class="pr-muted">연락처 없음</span>';
      if (it.phone2) tel += '<span class="pr-extra">☎ ' + esc(it.phone2) + '</span>';
      html += '<tr>' +
        '<td class="cph">' + ph + '</td>' +
        '<td><b>' + esc(it.comm) + '</b> <span class="pr-muted">' + esc((it.dist + ' ' + it.sun).trim()) + '</span></td>' +
        '<td><b class="pr-name">' + esc(it.name) + '</b>' + (it.role ? '<span class="pr-role">' + esc(it.role) + '</span>' : '') + '</td>' +
        '<td>' + esc(absBadgeTextFor(it)) + extra + '</td>' +
        '<td>' + tel + '</td></tr>';
    });
    html += '</tbody></table>';
    return html;
  }
  function printAbsTable() {
    var m = absModel();
    if (!m || !m.list.length) { toast('인쇄할 명단이 없습니다.', true); return; }
    var pa = $('printArea'); if (!pa) { return; }
    pa.innerHTML = buildAbsPrintHTML(m);
    window.print();
  }
  async function copyText(txt) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) { await navigator.clipboard.writeText(txt); return true; }
    } catch (e) {}
    try {
      var ta = document.createElement('textarea');
      ta.value = txt; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, txt.length);
      var ok = document.execCommand('copy'); document.body.removeChild(ta); return !!ok;
    } catch (e2) { return false; }
  }
  function renderAbsent() {
    var p = $('panel');
    if (state.absenceState === 'idle' || state.absenceState === 'loading') {
      p.innerHTML = '<div class="empty">결석자 자료를 불러오는 중입니다…</div>';
      return;
    }
    if (state.absenceState === 'fail' || !state.absence) {
      p.innerHTML = '<div class="abs-head"><div class="abs-title">📋 결석자 · 문자</div>' +
        '<div class="abs-sub">주일 결석자에게 전화·문자로 연락하는 화면입니다.</div></div>' +
        '<div class="empty">결석자 자료를 불러오지 못했습니다.<br>인터넷 연결을 확인하고 다시 시도해 주세요.<br>' +
        '<button type="button" class="btn tiny" data-act="abs-retry" style="margin-top:10px">다시 불러오기</button></div>';
      return;
    }
    var m = absModel();
    if (!m) { p.innerHTML = '<div class="empty">등록된 결석 자료가 없습니다.</div>'; return; }
    var ws = absWeeks(), w = m.w, sm = m.sm, items = m.items, cat = m.cat;
    var vSm = (state.absComm !== 'all' && sm.comm && sm.comm[state.absComm]) ? sm.comm[state.absComm] : sm;
    var html = '<div class="abs-head"><div class="abs-title">📋 결석자 · 문자</div>' +
      '<div class="abs-sub">' + esc(w.label || fmtDate(w.date)) + ' · 결석자에게 전화·문자로 연락하고 연락 여부를 기록합니다.</div></div>';

    html += '<div class="abs-datebar"><label for="absDate">주일</label><select id="absDate" aria-label="주일 선택">';
    ws.forEach(function (x) {
      html += '<option value="' + esc(x.date) + '"' + (x.date === w.date ? ' selected' : '') + '>' + esc(fmtDate(x.date)) + '</option>';
    });
    html += '</select></div>';

    var cats = [
      { k: 'all', cls: '', num: sm.total || 0, sub: '전체 가정' },
      { k: 'attend', cls: 'att', num: sm.attended || 0, sub: '출석 (1부 ' + (sm.s1 || 0) + '·2부 ' + (sm.s2 || 0) + '·3부 ' + (sm.s3 || 0) + ')' },
      { k: 'absent', cls: 'ab', num: sm.absent || 0, sub: '결석 (연락 대상)' },
      { k: 'sep', cls: 'sep', num: sm.sep || 0, sub: '별도(장결)' }
    ];
    html += '<div class="abs-sum" role="group" aria-label="주일 숫자 카드 — 누르면 해당 명단 보기">';
    cats.forEach(function (c) {
      var on = cat === c.k;
      html += '<button type="button" class="abs-stat abs-kpi' + (c.cls ? ' ' + c.cls : '') + (on ? ' on' : '') + '" data-act="abs-cat" data-v="' + c.k + '" aria-pressed="' + on + '" aria-label="' + esc(c.num + ' ' + c.sub + (on ? ' — 지금 보는 중' : ' — 눌러서 명단 보기')) + '">' +
        '<b>' + c.num + '</b><span>' + esc(c.sub) + '</span>' +
        '<i class="' + (on ? 'abs-kpi-on' : 'abs-kpi-more') + '">' + (on ? '✓ 보는 중' : '눌러서 보기') + '</i></button>';
    });
    html += '</div>';
    html += '<div class="abs-subline">결석 내역: 미체크 ' + (sm.blank || 0) + ' · 사유 ' + (sm.reason || 0) + ' · 환우·양로 ' + (sm.sick || 0) + ' · 별도 ' + (sm.sep || 0) + '</div>';
    html += '<div class="abs-kpi-hint">👆 숫자 카드를 누르면 그 명단이 아래에 표시됩니다</div>';

    var vs;
    if (cat === 'all') vs = '출석 ' + (vSm.attended || 0) + ' · 결석 ' + (vSm.absent || 0) + ' · 별도 ' + (vSm.sep || 0);
    else if (cat === 'attend') vs = '1부 ' + (vSm.s1 || 0) + ' · 2부 ' + (vSm.s2 || 0) + ' · 3부 ' + (vSm.s3 || 0);
    else if (cat === 'sep') vs = '장결 · 타교회 등 (결석 집계 제외)';
    else vs = '미체크 ' + (vSm.blank || 0) + ' · 사유 ' + (vSm.reason || 0) + ' · 환우·양로 ' + (vSm.sick || 0);
    html += '<div class="abs-viewhead" id="absListHead">' +
      '<span class="vt">' + esc(absCatTitle(cat, vSm)) + (state.absComm !== 'all' ? ' · ' + esc(state.absComm) : '') + '</span>' +
      '<span class="vs">' + esc(vs) + '</span>' +
      '<span class="vc">' + m.list.length + '가정</span></div>';

    var tbl = state.absView === 'table';
    var tbLabel = tbl ? '🃏 카드 보기로'
      : (cat === 'absent' ? '📊 결석자 한눈에 표 · ' + m.list.length + '가정' : '📊 한눈에 표 보기 · ' + m.list.length + '가정');
    html += '<button type="button" class="abs-tablebtn' + (tbl ? ' on' : '') + '" data-act="abs-view" aria-pressed="' + tbl + '">' + esc(tbLabel) + '</button>';

    var commList = ABS_COMMS.filter(function (c) { return items.some(function (it) { return it.comm === c; }); });
    function cntComm(comm) {
      var pool = cat === 'absent' ? m.base.filter(function (it) { return it.st !== 'sep'; }) : m.base;
      return pool.filter(function (it) { return comm === 'all' || it.comm === comm; }).length;
    }
    html += '<div class="fchips" role="group" aria-label="공동체 선택"><span class="lbl">공동체</span>';
    html += '<button type="button" class="fchip' + (state.absComm === 'all' ? ' on' : '') + '" data-act="abs-comm" data-v="all">전체<span class="c">' + cntComm('all') + '</span></button>';
    commList.forEach(function (c) {
      html += '<button type="button" class="fchip' + (state.absComm === c ? ' on' : '') + '" data-act="abs-comm" data-v="' + esc(c) + '">' + esc(c) + '<span class="c">' + cntComm(c) + '</span></button>';
    });
    html += '</div>';

    if (cat === 'absent') {
      function cntSt(v) {
        if (v === 'all') return m.inComm.filter(function (it) { return it.st !== 'sep'; }).length;
        return m.inComm.filter(function (it) { return it.st === v; }).length;
      }
      html += '<div class="fchips" role="group" aria-label="결석 상태 선택"><span class="lbl">상태</span>';
      ABS_ST_DEFS.forEach(function (d) {
        html += '<button type="button" class="fchip' + (state.absStatus === d[0] ? ' on' : '') + '" data-act="abs-status" data-v="' + d[0] + '">' + d[1] + '<span class="c">' + cntSt(d[0]) + '</span></button>';
      });
      html += '</div>';
    } else if (cat === 'attend') {
      function cntSvc(v) {
        if (v === 'all') return m.inComm.length;
        return m.inComm.filter(function (it) { return it.svc === v; }).length;
      }
      html += '<div class="fchips" role="group" aria-label="예배 선택"><span class="lbl">예배</span>';
      ABS_SVC_DEFS.forEach(function (d) {
        html += '<button type="button" class="fchip' + (state.absSvc === d[0] ? ' on' : '') + '" data-act="abs-svc" data-v="' + d[0] + '">' + d[1] + '<span class="c">' + cntSvc(d[0]) + '</span></button>';
      });
      html += '</div>';
    }

    if (cat === 'attend' && !m.full) {
      html += state.attendState === 'loading'
        ? '<div class="abs-empty">출석 명단을 불러오는 중입니다…</div>'
        : '<div class="abs-empty">출석 명단 자료를 불러오지 못했습니다.<br>출석 요약 숫자(1부 ' + (sm.s1 || 0) + ' · 2부 ' + (sm.s2 || 0) + ' · 3부 ' + (sm.s3 || 0) + ')만 볼 수 있습니다.<br>' +
          '<button type="button" class="btn tiny" data-act="abs-retry" style="margin-top:10px">다시 불러오기</button></div>';
      p.innerHTML = html;
      return;
    }
    if (cat === 'all' && !m.full) {
      html += '<div class="abs-count">' + (state.attendState === 'loading' ? '출석 명단을 불러오는 중입니다… 올라오면 321가정 전체가 보입니다.' : '출석 명단을 불러오지 못해 결석·별도 ' + m.list.length + '가정만 보입니다.') + '</div>';
    }

    if (!m.list.length) {
      html += '<div class="abs-empty">' + (cat === 'attend' ? '조건에 맞는 출석 가정이 없습니다.' : cat === 'sep' ? '별도(장결) 가정이 없습니다.' : cat === 'all' ? '조건에 맞는 가정이 없습니다.' : '이 조건에 맞는 결석자가 없습니다.') + '</div>';
    } else if (state.absView === 'table') {
      html += absTableHTML(m);
    } else {
      if (cat === 'absent') {
        var done = m.list.filter(function (it) { var r = absRec(w.date, it.id); return r && r.done; }).length;
        html += '<div class="abs-progress" id="absProgress">연락 완료 ' + done + ' / ' + m.list.length + '곳 · 남은 곳 ' + (m.list.length - done) + '곳</div>';
      } else {
        html += '<div class="abs-count">표시 중: <b>' + m.list.length + '</b>가정</div>';
      }
      var groups = [], map = {};
      m.list.forEach(function (it) {
        var key = (state.absComm === 'all' ? it.comm + ' ' : '') + it.dist + ' ' + it.sun;
        if (!map[key]) { map[key] = { key: key, comm: it.comm, list: [] }; groups.push(map[key]); }
        map[key].list.push(it);
      });
      groups.forEach(function (g) {
        var sub = (state.absComm === 'all') ? g.comm + ' 공동체' : '';
        html += '<div class="ghead"><span class="gt">' + esc(g.key) + '</span>' + (sub ? '<span class="gs">' + esc(sub) + '</span>' : '') +
          '<span class="line"></span><span class="gc">' + g.list.length + '가정</span></div>';
        html += '<div class="abs-grid">';
        g.list.forEach(function (it) { html += it.st === 'attend' ? attCardHTML(it) : absCardHTML(it, w.date); });
        html += '</div>';
      });
    }
    var keepY = window.pageYOffset || document.documentElement.scrollTop || 0;
    var oldTs = p.querySelector('.abs-tscroll'), keepX = oldTs ? oldTs.scrollLeft : 0;
    p.innerHTML = html;
    if (keepX) { var newTs = p.querySelector('.abs-tscroll'); if (newTs) newTs.scrollLeft = keepX; }
    if (state.absScroll) {
      state.absScroll = false;
      var head = $('absListHead');
      if (head && head.scrollIntoView) {
        try { head.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { head.scrollIntoView(); }
      }
    } else if (keepY) {
      try { window.scrollTo(0, keepY); } catch (e) {}
    }
  }
  /* ---------------- 결석자·문자 — 이름 옆 사진 보기 · (관리자) 사진 올리기/바꾸기/되돌리기 ---------------- */
  function absPhotoHTML(mid, name, cls) {
    var photo = photoOf(mid);
    var admin = state.role === 'admin';
    var inner = photo
      ? '<img src="' + esc(photo) + '" alt="' + esc(name) + ' 사진" loading="lazy">'
      : '<span class="pini" aria-hidden="true">' + esc(initialOf(name)) + '</span>';
    if (admin) {
      inner += photo
        ? '<span class="pcam" aria-hidden="true">📷</span>'
        : '<span class="padd" aria-hidden="true">＋</span>';
    }
    var label = name + (admin ? (photo ? ' — 사진 크게 보기·바꾸기' : ' — 사진 없음 · 눌러서 사진 올리기') : ' 사진 크게 보기');
    return '<button type="button" class="abs-pbtn' + (cls ? ' ' + cls : '') + (admin ? (photo ? ' has-photo' : ' no-photo') : '') + '" data-act="abs-photo" data-id="' + esc(mid) + '" aria-label="' + esc(label) + '">' + inner + '</button>';
  }
  function absItemFor(id) {
    var w = absWeek(), aW = attWeek(w && w.date), pool = [];
    if (aW && aW.items) pool = pool.concat(aW.items);
    if (w && w.items) pool = pool.concat(w.items);
    var hit = null;
    pool.forEach(function (x) { if (!hit && String(x.id) === String(id)) hit = x; });
    if (hit) return hit;
    var m = memberById(id);
    return m ? { id: m.id, name: m.name, comm: communityOfMember(id), dist: m.district || '', sun: m.sun || '', role: m.role || '', phone: m.phone || '' } : null;
  }
  function absPhotoOverride(id) {
    var ov = state.memberOverrides && state.memberOverrides[String(id)];
    return (ov && ov.photo_url) ? ov.photo_url : '';
  }
  function photoSaveHint() {
    if (state.mode === 'cloud') return '☁️ Supabase 공유 저장소에 저장됩니다 — 모든 기기와 이 앱의 ‘명단’ 탭에 함께 보입니다.';
    return '📱 기기 임시 저장 모드(Supabase SQL 미적용) — 이 기기(브라우저)에만 저장되며, 이 기기의 ‘명단’ 탭과 결석자 화면에 함께 보입니다.';
  }
  function openAbsPhotoModal(id) {
    var it = absItemFor(id);
    if (!it) return;
    var admin = state.role === 'admin';
    var photo = photoOf(it.id);
    var custom = !!absPhotoOverride(it.id);
    var meta = [it.comm, it.dist, it.sun].filter(Boolean).join(' · ');
    var frame = photo
      ? '<img src="' + esc(photo) + '" alt="' + esc(it.name) + ' 사진">'
      : '<span class="pini big" aria-hidden="true">' + esc(initialOf(it.name)) + '</span>';
    var controls = '';
    if (admin) {
      controls += custom ? '<button type="button" class="btn-sm primary" id="apPick">📷 사진 바꾸기</button>'
                         : '<button type="button" class="btn-sm primary" id="apPick">📷 사진 올리기</button>';
      if (custom) controls += '<button type="button" class="btn-sm danger" id="apRevert">↩️ 원래 사진으로</button>';
    }
    var html = '<div class="modal-head"><h2>📷 ' + esc(it.name) + ' 사진</h2><button type="button" class="modal-close" data-close="1" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body">' +
      '<div class="target-box"><div class="tb"><div class="nm">' + esc(it.name) + '</div><div class="mt">' + esc(meta) + (it.role ? ' · ' + esc(it.role) : '') + '</div></div></div>' +
      '<div class="pframe" id="apFrame">' + frame + '</div>' +
      '<p class="psrc" id="apPhotoState">' + (photo ? (custom ? '올린 사진 · 원래 사진으로 되돌릴 수 있습니다' : '교적부 원본 사진') : '아직 사진이 없습니다 (이름 첫 글자로 표시)') + '</p>' +
      (admin
        ? '<div class="abs-photo-btns" id="apBtns">' + controls + '</div>' +
          '<input type="file" id="apFile" accept="image/*" hidden>' +
          '<p class="hint" id="apHint">' + esc(photoSaveHint()) + ' 올리는 사진은 자동으로 줄여(최대 512px · JPEG) 저장합니다.</p>'
        : '<p class="hint">사진 크게 보기입니다. 사진 올리기·바꾸기는 담당 목사님(관리자)만 할 수 있습니다.</p>') +
      '<p class="err" id="apErr"></p></div>' +
      '<div class="modal-foot"><button type="button" class="btn ghost grow" data-close="1">닫기</button></div>';
    openModal(html);
    state.absPhotoCtx = { id: String(it.id) };
    if (admin) {
      var pick = $('apPick');
      if (pick) pick.addEventListener('click', function () { var f = $('apFile'); try { f.value = ''; } catch (e) {} f.click(); });
      var fi = $('apFile');
      if (fi) fi.addEventListener('change', function () { var file = this.files && this.files[0]; if (file) onAbsPhotoPicked(file); });
      var rv = $('apRevert');
      if (rv) rv.addEventListener('click', function () { revertAbsPhoto(it.id); });
    }
  }
  async function resizeForPhoto(file) {
    var b = await resizeToBlob(file, 512, 0.82);
    if (b.size <= 300 * 1024) return b;
    return resizeToJpegUnder(file, 300 * 1024);
  }
  function setAbsPhotoBusy(busy, text) {
    ['apPick', 'apRevert'].forEach(function (k) { var el = $(k); if (el) el.disabled = !!busy; });
    var st = $('apPhotoState'); if (st && text) st.textContent = text;
  }
  function absMemberSaveObj(id, blob, revert) {
    var m = memberById(id) || {};
    return {
      id: String(id), community: communityOfMember(id) || '', district: m.district || '', sun: m.sun || '',
      name: m.name || '', phone: m.phone || '', address: m.address || '', role: m.role || '',
      jikbun: m.jikbun || '', note: m.note || '',
      photo_url: revert ? '' : (m.photo_url || ''), photo_clear: !!revert, photo_blob: blob || null
    };
  }
  async function onAbsPhotoPicked(file) {
    var ctx = state.absPhotoCtx; if (!ctx) return;
    var err = $('apErr'); if (err) err.textContent = '';
    setAbsPhotoBusy(true, '사진을 줄이는 중…');
    try {
      var blob = await resizeForPhoto(file);
      var url = URL.createObjectURL(blob);
      var fr = $('apFrame'); if (fr) fr.innerHTML = '<img src="' + url + '" alt="새 사진 미리보기">';
      setAbsPhotoBusy(true, '저장하는 중… (' + Math.max(1, Math.round(blob.size / 1024)) + 'KB)');
      await Api.adminSaveMember(absMemberSaveObj(ctx.id, blob, false));
      renderAbsent();
      openAbsPhotoModal(ctx.id);
      toast('사진을 저장했습니다. 명단 탭과 결석자 화면에 바로 보입니다.');
    } catch (e) {
      setAbsPhotoBusy(false, '');
      if (err) err.textContent = errText(e);
    }
  }
  async function revertAbsPhoto(id) {
    var err = $('apErr'); if (err) err.textContent = '';
    setAbsPhotoBusy(true, '원래 사진으로 되돌리는 중…');
    try {
      await Api.adminSaveMember(absMemberSaveObj(id, null, true));
      renderAbsent();
      openAbsPhotoModal(id);
      toast('원래 사진으로 되돌렸습니다.');
    } catch (e) {
      setAbsPhotoBusy(false, '');
      if (err) err.textContent = errText(e);
    }
  }
  /* ---------------- 결석자·문자 — 상태·사유 직접 수정 (이 기기에 저장) ---------------- */
  var ABS_ST_OPTS = [
    ['blank', '미체크', '아직 확인 전'],
    ['reason', '사유', '개인사정 · 여행 등'],
    ['sick', '환우·양로', '환우 또는 양로'],
    ['sep', '별도', '장결 · 타교회 등']
  ];
  var ABS_REASON_CHIPS = ['개인사정', '여행', '자녀집 방문', '출타', '병원·진료', '환우', '양로', '업무'];
  function absBaseItemFor(date, id) {
    var w = absWeek(date), aW = attWeek(w && w.date), pool = [];
    if (state.attendState === 'ready' && aW && aW.items) pool = pool.concat(aW.items);
    if (w && w.items) pool = pool.concat(w.items);
    var hit = null;
    pool.forEach(function (x) { if (!hit && String(x.id) === String(id)) hit = x; });
    if (hit) return hit;
    var mb = memberById(id);
    return mb ? { id: mb.id, name: mb.name, comm: communityOfMember(id), dist: mb.district || '', sun: mb.sun || '', role: mb.role || '', st: 'blank', reason: '' } : null;
  }
  function absBaseSt(st) { return ['reason', 'sick', 'sep'].indexOf(st) >= 0 ? st : 'blank'; }
  function absNormReason(st, reason) {
    var r = String(reason == null ? '' : reason).trim();
    if (st === 'blank' || st === 'sep') return '';
    if (st === 'sick' && !r) return '환우';
    return r;
  }
  function openAbsStatusModal(id) {
    var m = absModel(); if (!m) return;
    var date = m.w.date, it = null;
    m.items.forEach(function (x) { if (!it && String(x.id) === String(id)) it = x; });
    if (!it || it.st === 'attend') return;
    var base = absBaseItemFor(date, id) || it;
    var baseSt = absBaseSt(base.st);
    var ov = absOvGet(date, id);
    var curSt = ov ? ov.st : baseSt;
    var curReason = ov ? String(ov.reason || '') : String(base.reason || '');
    var meta = [it.comm, it.dist, it.sun].filter(Boolean).join(' · ');
    var optHtml = '';
    ABS_ST_OPTS.forEach(function (o) {
      var on = o[0] === curSt;
      optHtml += '<button type="button" class="st-opt' + (on ? ' on' : '') + '" data-st="' + o[0] + '" role="radio" aria-checked="' + (on ? 'true' : 'false') + '"><b>' + esc(o[1]) + '</b><span>' + esc(o[2]) + '</span></button>';
    });
    var chipHtml = '';
    ABS_REASON_CHIPS.forEach(function (c) {
      chipHtml += '<button type="button" class="st-chip" data-chip="' + esc(c) + '">' + esc(c) + '</button>';
    });
    var html = '<div class="modal-head"><h2>✏️ 상태 · 사유 수정</h2><button type="button" class="modal-close" data-close="1" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body">' +
      '<div class="target-box"><div class="tb"><div class="nm">' + esc(it.name) + '</div><div class="mt">' + esc(meta) + (it.role ? ' · ' + esc(it.role) : '') + ' · 원래: ' + esc(absBadgeText(base)) + '</div></div></div>' +
      '<div class="st-sec"><div class="st-lab">상태</div><div class="st-opts" id="asOpts" role="radiogroup" aria-label="상태 선택">' + optHtml + '</div></div>' +
      '<div class="st-sec"><label class="st-lab" for="asReason">사유 <span class="st-sub">(사유·환우·양로일 때 표시)</span></label>' +
      '<input type="text" id="asReason" class="st-input" maxlength="40" autocomplete="off" placeholder="예: 개인사정, 여행, 자녀집 방문, 환우..." value="' + esc(curReason) + '">' +
      '<div class="st-chips" id="asChips" role="group" aria-label="자주 쓰는 사유">' + chipHtml + '</div></div>' +
      '<p class="st-preview" id="asPreview"></p>' +
      (ov ? '<div class="abs-photo-btns"><button type="button" class="btn-sm danger" id="asRevert">↩️ 원래대로</button></div>' : '') +
      '<p class="hint">📱 이 기기에만 저장됩니다 — 다른 기기와는 공유되지 않아요. 저장하면 표·요약 숫자·표 복사·PDF에 바로 반영됩니다.</p>' +
      '<p class="err" id="asErr"></p></div>' +
      '<div class="modal-foot"><button type="button" class="btn ghost" data-close="1">취소</button><button type="button" class="btn primary grow" id="asSave">저장</button></div>';
    openModal(html);
    var sel = curSt;
    var optsEl = $('asOpts'), inp = $('asReason'), chipsEl = $('asChips'), prev = $('asPreview');
    function curVal() { return { st: sel, reason: absNormReason(sel, inp ? inp.value : '') }; }
    function sync() {
      Array.prototype.forEach.call(optsEl.querySelectorAll('.st-opt'), function (b) {
        var on = b.dataset.st === sel;
        b.classList.toggle('on', on); b.setAttribute('aria-checked', on ? 'true' : 'false');
      });
      var blank = sel === 'blank';
      inp.disabled = blank;
      inp.classList.toggle('off', blank);
      Array.prototype.forEach.call(chipsEl.querySelectorAll('.st-chip'), function (c) {
        c.classList.toggle('on', !blank && c.dataset.chip === String(inp.value || '').trim());
      });
      var v = curVal();
      prev.textContent = '표시될 내용: ' + absBadgeText({ st: v.st, reason: v.reason });
    }
    function pickSt(st) {
      var before = sel;
      sel = st;
      if (st === 'blank') inp.value = '';
      else if (st === 'sick') { if (!String(inp.value || '').trim()) inp.value = '환우'; }
      else if (st === 'reason' && before === 'sick') {
        var r = String(inp.value || '').trim();
        if (r === '환우' || r === '양로') inp.value = '';
      }
      var err = $('asErr'); if (err) err.textContent = '';
      sync();
    }
    optsEl.addEventListener('click', function (e) {
      var b = e.target.closest('.st-opt'); if (!b) return;
      pickSt(b.dataset.st);
    });
    inp.addEventListener('input', function () { var err = $('asErr'); if (err) err.textContent = ''; sync(); });
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); var sv = $('asSave'); if (sv) sv.click(); }
    });
    chipsEl.addEventListener('click', function (e) {
      var b = e.target.closest('.st-chip'); if (!b) return;
      var c = b.dataset.chip;
      if (sel === 'blank') sel = (c === '환우' || c === '양로') ? 'sick' : 'reason';
      inp.value = c;
      var err = $('asErr'); if (err) err.textContent = '';
      sync();
    });
    sync();
    var saveBtn = $('asSave');
    if (saveBtn) saveBtn.addEventListener('click', function () {
      var err = $('asErr'); if (err) err.textContent = '';
      var v = curVal();
      if (v.st === 'reason' && !v.reason) {
        if (err) err.textContent = '사유를 입력하거나 아래 칩을 눌러 주세요.';
        if (inp) inp.focus();
        return;
      }
      var baseReason = absNormReason(baseSt, base.reason);
      var same = v.st === baseSt && v.reason === baseReason;
      var key = absOvKey(date, it.id);
      if (same) delete state.absStatusOv[key];
      else state.absStatusOv[key] = { st: v.st, reason: v.reason };
      saveAbsStatusOv();
      closeModal();
      renderAbsent();
      toast(same ? '원래 상태·사유와 같아 수정 표시를 지웠습니다.' : '상태·사유를 저장했습니다. (이 기기에 저장)');
    });
    var rv = $('asRevert');
    if (rv) rv.addEventListener('click', function () {
      delete state.absStatusOv[absOvKey(date, it.id)];
      saveAbsStatusOv();
      closeModal();
      renderAbsent();
      toast('원래 상태·사유로 되돌렸습니다.');
    });
  }
  /* ---------------- 결석자·문자 — 연락처 직접 입력·수정 (이 기기에 저장) ---------------- */
  function absRawItemFor(id) {
    var w = absWeek(), aW = attWeek(w && w.date), pool = [];
    if (state.attendState === 'ready' && aW && aW.items) pool = pool.concat(aW.items);
    if (w && w.items) pool = pool.concat(w.items);
    var hit = null;
    pool.forEach(function (x) { if (!hit && String(x.id) === String(id)) hit = x; });
    if (hit) return hit;
    var mb = memberById(id);
    return mb ? { id: mb.id, name: mb.name, comm: communityOfMember(id), dist: mb.district || '', sun: mb.sun || '', role: mb.role || '', phone: mb.phone || '', phone2: '' } : null;
  }
  function openAbsPhoneModal(id) {
    var base = absRawItemFor(id);
    if (!base) return;
    var basePhone = String(base.phone || '').trim();
    var baseHome = String(base.phone2 || '').trim();
    var curPhone = phoneFmt(basePhone), curHome = phoneFmt(baseHome);
    var ov = absPhoneOv(id);
    if (ov) { curPhone = ov.phone; curHome = ov.home || ''; }
    var meta = [base.comm, base.dist, base.sun].filter(Boolean).join(' · ');
    var html = '<div class="modal-head"><h2>✏️ 연락처 ' + ((basePhone || ov) ? '수정' : '입력') + '</h2><button type="button" class="modal-close" data-close="1" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body">' +
      '<div class="target-box"><div class="tb"><div class="nm">' + esc(base.name) + '</div><div class="mt">' + esc(meta) + (base.role ? ' · ' + esc(base.role) : '') + ' · 원래: ' + esc(basePhone || '연락처 없음') + '</div></div></div>' +
      '<div class="st-sec"><label class="st-lab" for="phMain">전화번호 <span class="st-sub">(휴대폰)</span></label>' +
      '<input type="tel" id="phMain" class="st-input" inputmode="tel" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="30" placeholder="예: (714) 123-4567" value="' + esc(curPhone) + '"></div>' +
      '<div class="st-sec"><label class="st-lab" for="phHome">집전화 <span class="st-sub">(없으면 비워 두세요 · 선택)</span></label>' +
      '<input type="tel" id="phHome" class="st-input" inputmode="tel" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="30" placeholder="예: (714) 123-4567" value="' + esc(curHome) + '"></div>' +
      '<p class="st-preview" id="phPreview"></p>' +
      (ov ? '<div class="abs-photo-btns"><button type="button" class="btn-sm danger" id="phRevert">↩️ 원래대로</button></div>' : '') +
      '<p class="hint">📱 이 기기에만 저장됩니다 — 다른 기기와는 공유되지 않아요. 저장하면 표·카드·표 복사·PDF에 바로 반영돼요.</p>' +
      '<p class="err" id="phErr"></p></div>' +
      '<div class="modal-foot"><button type="button" class="btn ghost" data-close="1">취소</button><button type="button" class="btn primary grow" id="phSave">저장</button></div>';
    openModal(html);
    var inp = $('phMain'), homeInp = $('phHome'), prev = $('phPreview');
    function curVal() { return { phone: phoneFmt(inp ? inp.value : ''), home: phoneFmt(homeInp ? homeInp.value : '') }; }
    function sync() {
      var v = curVal();
      prev.textContent = '표시될 번호: ' + (v.phone || '연락처 없음') + (v.home ? ' · 집전화 ' + v.home : '');
    }
    [inp, homeInp].forEach(function (el) {
      if (!el) return;
      el.addEventListener('input', function () { var err = $('phErr'); if (err) err.textContent = ''; sync(); });
      el.addEventListener('blur', function () { var f = phoneFmt(el.value); if (f && el.value !== f) { el.value = f; sync(); } });
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); var sv = $('phSave'); if (sv) sv.click(); }
      });
    });
    sync();
    if (inp) { try { inp.focus(); } catch (e) {} }
    var saveBtn = $('phSave');
    if (saveBtn) saveBtn.addEventListener('click', function () {
      var err = $('phErr'); if (err) err.textContent = '';
      var v = curVal();
      if (!v.phone) {
        if (err) err.textContent = '전화번호를 입력해 주세요.';
        if (inp) inp.focus();
        return;
      }
      if (phoneRaw(v.phone).length < 7) {
        if (err) err.textContent = '전화번호를 다시 확인해 주세요. (예: (714) 123-4567)';
        if (inp) inp.focus();
        return;
      }
      if (v.home && phoneRaw(v.home).length < 7) {
        if (err) err.textContent = '집전화 번호를 다시 확인해 주세요. (없으면 비워 두세요)';
        if (homeInp) homeInp.focus();
        return;
      }
      var same = v.phone === phoneFmt(basePhone) && v.home === phoneFmt(baseHome);
      if (same) delete state.absPhoneOv[String(id)];
      else state.absPhoneOv[String(id)] = { phone: v.phone, home: v.home };
      saveAbsPhoneOv();
      closeModal();
      renderAbsent();
      toast(same ? '원래 연락처와 같아 수정 표시를 지웠습니다.' : '연락처를 저장했습니다. (이 기기에 저장)');
    });
    var rv = $('phRevert');
    if (rv) rv.addEventListener('click', function () {
      delete state.absPhoneOv[String(id)];
      saveAbsPhoneOv();
      closeModal();
      renderAbsent();
      toast('원래 연락처로 되돌렸습니다.');
    });
  }
  function initialOf(name) {
    var s = String(name || '').trim();
    if (!s) return '?';
    var ch = s.charAt(0);
    return /[a-z]/.test(ch) ? ch.toUpperCase() : ch;
  }
  function isoOf(d) {
    var y = d.getFullYear(), m = ('0' + (d.getMonth() + 1)).slice(-2), dd = ('0' + d.getDate()).slice(-2);
    return y + '-' + m + '-' + dd;
  }
  function parseISO(iso) { var p = String(iso).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function todayISO() { var d = new Date(); d.setHours(0, 0, 0, 0); return isoOf(d); }
  var DOW = ['일', '월', '화', '수', '목', '금', '토'];
  function fmtDate(iso) {
    if (!iso) return '';
    var d = parseISO(String(iso).slice(0, 10));
    if (isNaN(d)) return String(iso);
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + DOW[d.getDay()] + ')';
  }
  function fmtWhen(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d)) return '';
    var ampm = d.getHours() < 12 ? '오전' : '오후';
    var h = d.getHours() % 12; if (h === 0) h = 12;
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + ampm + ' ' + h + ':' + ('0' + d.getMinutes()).slice(-2);
  }
  function digits(phone) {
    var d = String(phone || '').replace(/\D/g, '');
    if (d.length === 11 && d.charAt(0) === '1') d = d.slice(1);
    return (d.length === 10 && d.charAt(0) !== '0') ? d : '';
  }
  /* 10자리 미국 번호는 (XXX) XXX-XXXX 로 정리해 보여줍니다. 한국 번호·기타 형식은 적은 그대로 둡니다. */
  function phoneFmt(v) {
    var s = String(v == null ? '' : v).trim().replace(/\s+/g, ' ');
    if (!s) return '';
    var d = s.replace(/\D/g, '');
    if (d.length === 11 && d.charAt(0) === '1') d = d.slice(1);
    if (d.length === 10 && d.charAt(0) !== '0') return '(' + d.slice(0, 3) + ') ' + d.slice(3, 6) + '-' + d.slice(6);
    return s;
  }
  function phoneRaw(v) { return String(v == null ? '' : v).replace(/\D/g, ''); }
  function telHref(phone) {
    var d = digits(phone);
    if (d) return 'tel:+1' + d;
    var raw = phoneRaw(phone);
    return raw.length >= 7 ? 'tel:' + raw : '';
  }
  function smsHref(phone, body) {
    var d = digits(phone);
    if (d) return 'sms:+1' + d + '&body=' + encodeURIComponent(body || '');
    var raw = phoneRaw(phone);
    return raw.length >= 7 ? 'sms:' + raw + '&body=' + encodeURIComponent(body || '') : '';
  }
  function ytId(url) {
    var u = String(url || '').trim();
    var m = u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?[^#]*v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{6,})/);
    if (m) return m[1];
    if (/^[A-Za-z0-9_-]{11}$/.test(u)) return u;
    return '';
  }
  function safeUrl(u) {
    var s = String(u || '').trim();
    if (!s) return '';
    if (/^https?:\/\//i.test(s)) return s;
    if (/^tel:|^sms:/i.test(s)) return s;
    return '';
  }

  var toastTimer = null;
  function toast(msg, bad) {
    var el = $('toast');
    el.textContent = msg;
    el.className = 'toast on' + (bad ? ' bad' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.className = 'toast'; }, 2800);
  }

  /* ---------------- Supabase RPC ---------------- */
  async function rpc(fn, body) {
    var res = await fetch(SB_URL + '/rest/v1/rpc/' + fn, {
      method: 'POST',
      headers: { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
      cache: 'no-store'
    });
    var txt = await res.text(), j = null;
    try { j = txt ? JSON.parse(txt) : null; } catch (e) { j = null; }
    if (!res.ok) {
      var err = new Error((j && j.message) || ('HTTP ' + res.status));
      err.code = (j && (j.code || j.hint)) || '';
      err.status = res.status;
      throw err;
    }
    return j;
  }
  function isMissing(e) {
    var m = String((e && e.message) || e) + ' ' + String((e && e.code) || '');
    return /could not find the function|PGRST202|does not exist|schema cache|404/i.test(m);
  }
  function isPinError(e) {
    var m = String((e && e.message) || e) + ' ' + String((e && e.code) || '');
    return /invalid_pin|invalid_entry_pin|invalid_admin_pin|invalid_leader_code|leader_code_not_set|leader_scope_mismatch|28000|401|403/i.test(m);
  }
  function rpcPin() { return state.role === 'admin' ? (state.admin || state.pass) : state.pass; }
  function errText(e) {
    var m = String((e && e.message) || e);
    if (m === 'invalid_entry_pin' || m === 'invalid_pin') return '입장 코드가 맞지 않습니다.';
    if (m === 'invalid_admin_pin') return '관리자 번호가 맞지 않습니다.';
    if (m === 'invalid_leader_code') return '순장 인증 코드가 맞지 않습니다.';
    if (m === 'leader_code_not_set') return '아직 순장 인증 코드가 설정되지 않았습니다. 담당 목사님께 코드를 받으세요.';
    if (m === 'leader_scope_mismatch') return '이 순장 인증 코드로는 그 공동체 보고서를 쓸 수 없습니다.';
    if (m === 'missing_field') return '필수 항목을 채워 주세요.';
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return '서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.';
    return m;
  }

  /* ---------------- 이 기기 저장 (localStorage 폴백) ---------------- */
  function localDB() {
    try { return JSON.parse(localStorage.getItem(LS_LOCAL) || '{}') || {}; } catch (e) { return {}; }
  }
  function localSave(db) { try { localStorage.setItem(LS_LOCAL, JSON.stringify(db)); } catch (e) {} }
  function mineDB() { try { return JSON.parse(localStorage.getItem(LS_MINE) || '{}') || {}; } catch (e) { return {}; } }
  function mineAdd(kind, obj) {
    var m = mineDB(); m[kind] = m[kind] || []; m[kind].unshift(obj); m[kind] = m[kind].slice(0, 12);
    try { localStorage.setItem(LS_MINE, JSON.stringify(m)); } catch (e) {}
  }

  function slotKeyOf(community, district, sun) { return String(community || '') + '|' + String(district || '') + '|' + String(sun || ''); }
  function mapLeadersBySlot(rows) {
    var map = {};
    (rows || []).forEach(function (r) {
      if (!r) return;
      var k = slotKeyOf(r.community, r.district, r.sun);
      map[k] = {
        community: r.community || '', district: r.district || '', sun: r.sun || '',
        member_id: r.member_id || r.memberId || '', name: r.name || '', phone: r.phone || '',
        photo_url: r.photo_url || r.photoUrl || '', note: r.note || ''
      };
    });
    return map;
  }
  function normUpdate(u) {
    if (!u) return null;
    return {
      id: u.id, member_id: String(u.member_id != null ? u.member_id : ''), community: u.community || '',
      member_name: u.member_name || u.name || '', phone: u.phone || '', address: u.address || '',
      photo_url: u.photo_url || '', status: u.status || 'pending', admin_note: u.admin_note || '',
      created_at: u.created_at || '', decided_at: u.decided_at || ''
    };
  }
  function normMessage(m) {
    return {
      id: m.id, member_id: String(m.member_id != null ? m.member_id : ''), member_name: m.member_name || '',
      community: m.community || '', phone: m.phone || '', anonymous: !!m.anonymous, body: m.body || '',
      status: m.status || 'new', reply_note: m.reply_note || '', created_at: m.created_at || '', updated_at: m.updated_at || ''
    };
  }
  function normVisitation(v) {
    return {
      id: v.id, member_id: String(v.member_id != null ? v.member_id : ''), member_name: v.member_name || '',
      community: v.community || '', vtype: v.vtype || '', preferred_date: v.preferred_date || '',
      preferred_time: v.preferred_time || '', address: v.address || '', phone: v.phone || '', note: v.note || '',
      status: v.status || 'received', pastor_memo: v.pastor_memo || '', created_at: v.created_at || '', updated_at: v.updated_at || ''
    };
  }
  function normReport(r) {
    var att = r.attendees;
    if (typeof att === 'string') { try { att = JSON.parse(att); } catch (e) { att = []; } }
    if (!Array.isArray(att)) att = [];
    att = att.map(function (a) { return typeof a === 'string' ? a : (a && (a.name || a.n)) || ''; }).filter(Boolean);
    return {
      id: r.id, community: r.community || '', district: r.district || '', sun: r.sun || '',
      leader_name: r.leader_name || '', leader_member_id: String(r.leader_member_id != null ? r.leader_member_id : ''),
      meeting_date: String(r.meeting_date || '').slice(0, 10), attendance_count: att.length || Number(r.attendance_count || 0),
      attendees: att, absentees: r.absentees || '', notes: r.notes || '', prayer: r.prayer || '',
      pastor_memo: r.pastor_memo || '', created_at: r.created_at || '', updated_at: r.updated_at || ''
    };
  }
  function normResource(r) {
    return {
      id: r.id, kind: r.kind || '', title: r.title || '', url: r.url || '', post_url: r.post_url || '',
      youtube_url: r.youtube_url || '', scripture: r.scripture || '', preached_on: String(r.preached_on || '').slice(0, 10),
      note: r.note || '', created_at: r.created_at || ''
    };
  }

  function applyMemberCloud(j) {
    j = j || {};
    state.leaders = mapLeadersBySlot(j.leaders);
    state.updates = (j.updates || []).map(normUpdate).filter(Boolean);
    state.resources = (j.resources || []).map(normResource);
    state.leaderConfig = j.leader_config || {};
    state.messages = []; state.visitations = []; state.reports = [];
    state.memberOverrides = {};
    applyMemberOverrides(j.member_overrides || []);
  }
  function applyAdminCloud(j) {
    j = j || {};
    state.leaders = mapLeadersBySlot(j.leaders);
    state.updates = (j.updates || []).map(normUpdate).filter(Boolean);
    state.messages = (j.messages || []).map(normMessage);
    state.visitations = (j.visitations || []).map(normVisitation);
    state.reports = (j.reports || []).map(normReport);
    state.resources = (j.resources || []).map(normResource);
    state.leaderConfig = j.leader_config || {};
    state.memberOverrides = {};
    applyMemberOverrides(j.member_overrides || []);
  }
  function applyLocalState() {
    var db = localDB();
    state.leaders = db.leaders || {};
    state.updates = (db.updates || []).map(normUpdate).filter(Boolean);
    state.messages = (db.messages || []).map(normMessage);
    state.visitations = (db.visitations || []).map(normVisitation);
    state.reports = (db.reports || []).map(normReport);
    state.resources = (db.resources || []).map(normResource);
    var lc = {};
    Object.keys(db.leaderCodes || {}).forEach(function (k) { if (db.leaderCodes[k]) lc[k] = true; });
    state.leaderConfig = lc;
    state.memberOverrides = db.memberOverrides || {};
    mergeMemberOverrides();
  }

  function switchToLocal(msg) {
    if (state.mode === 'local') return;
    state.mode = 'local';
    applyLocalState();
    if (msg) toast(msg);
    render();
  }

  function probeNeed() {
    try {
      var j = JSON.parse(localStorage.getItem(LS_PROBE) || 'null');
      if (!j) return true;
      if (j.cloud) return true;
      return (Date.now() - Number(j.at || 0)) > 30 * 60 * 1000;
    } catch (e) { return true; }
  }
  function setProbe(cloud) {
    try { localStorage.setItem(LS_PROBE, JSON.stringify({ cloud: !!cloud, at: Date.now() })); } catch (e) {}
  }

  async function loadState(probe) {
    var wantCloud = state.mode === 'cloud' || probe === true || probeNeed();
    if (wantCloud) {
      try {
        if (state.role === 'admin') {
          var ja = await rpc('soon_admin_get', { p_admin_pin: state.admin });
          state.mode = 'cloud'; state.probed = true; state.pinError = false;
          setProbe(true);
          applyAdminCloud(ja);
          return;
        }
        var jm = await rpc('soon_member_get', { p_pin: state.pass });
        state.mode = 'cloud'; state.probed = true; state.pinError = false;
        setProbe(true);
        applyMemberCloud(jm);
        return;
      } catch (e) {
        state.probed = true;
        state.mode = 'local';
        state.pinError = isPinError(e);
        setProbe(false);
      }
    }
    applyLocalState();
  }

  /* ---------------- 저장소 어댑터 (cloud ↔ local) ---------------- */
  function storageUpload(path, blob, onProgress) {
    return new Promise(function (resolve, reject) {
      var xhr = new XMLHttpRequest();
      xhr.open('POST', SB_STORAGE + '/' + path.split('/').map(encodeURIComponent).join('/'));
      xhr.setRequestHeader('apikey', SB_KEY);
      xhr.setRequestHeader('Authorization', 'Bearer ' + SB_KEY);
      xhr.setRequestHeader('Content-Type', 'image/jpeg');
      xhr.setRequestHeader('cache-control', 'public, max-age=31536000');
      if (xhr.upload && onProgress) {
        xhr.upload.onprogress = function (e) {
          if (e.lengthComputable) onProgress(Math.max(1, Math.round(e.loaded / e.total * 100)));
        };
      }
      xhr.onload = function () {
        if (xhr.status >= 200 && xhr.status < 300) resolve(SB_PUBLIC + '/' + path.split('/').map(encodeURIComponent).join('/'));
        else reject(new Error('사진을 올리지 못했습니다. (' + xhr.status + ')'));
      };
      xhr.onerror = function () { reject(new Error('사진을 올리지 못했습니다. 인터넷 연결을 확인해 주세요.')); };
      xhr.ontimeout = function () { reject(new Error('사진 올리기가 오래 걸려 멈췄습니다.')); };
      xhr.timeout = 60000;
      xhr.send(blob);
    });
  }
  function resizeToBlob(file, max, quality) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        try {
          var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
          var scale = Math.min(1, max / Math.max(w, h));
          var cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
          var cv = document.createElement('canvas');
          cv.width = cw; cv.height = ch;
          var ctx = cv.getContext('2d');
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cw, ch);
          ctx.drawImage(img, 0, 0, cw, ch);
          URL.revokeObjectURL(url);
          if (cv.toBlob) {
            cv.toBlob(function (b) { if (b) resolve(b); else reject(new Error('사진을 변환하지 못했습니다.')); }, 'image/jpeg', quality);
          } else reject(new Error('이 브라우저에서는 사진을 줄일 수 없습니다.'));
        } catch (e) { URL.revokeObjectURL(url); reject(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('이 사진은 열 수 없습니다. JPG로 다시 시도해 주세요.')); };
      img.src = url;
    });
  }
  /* 긴 변을 줄이고 화질을 낮춰 가며 JPEG 300KB 이하로 맞춥니다. */
  async function resizeToJpegUnder(file, maxBytes) {
    var tries = [[900, 0.82], [800, 0.76], [700, 0.70], [600, 0.64], [520, 0.60], [460, 0.55], [400, 0.50], [340, 0.45], [280, 0.42]];
    var last = null, i, b;
    for (i = 0; i < tries.length; i++) {
      b = await resizeToBlob(file, tries[i][0], tries[i][1]);
      last = b;
      if (b.size <= maxBytes) return b;
    }
    return last;
  }
  function blobToDataURL(blob) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(String(r.result || '')); };
      r.onerror = function () { reject(new Error('사진을 저장하지 못했습니다.')); };
      r.readAsDataURL(blob);
    });
  }
  function rnd6() { return Math.random().toString(36).slice(2, 8); }

  var Api = {
    async submitUpdate(o) {
      /* o: { member_id, community, name, phone, address, photo_blob|null } */
      var photoUrl = '';
      if (o.photo_blob) {
        if (state.mode === 'cloud') {
          photoUrl = await storageUpload('soon/' + o.member_id + '/' + Date.now() + '-' + rnd6() + '.jpg', o.photo_blob);
        } else {
          photoUrl = await blobToDataURL(o.photo_blob);
        }
      }
      var rec = {
        id: null, member_id: String(o.member_id), community: o.community || '', member_name: o.name || '',
        phone: o.phone || '', address: o.address || '', photo_url: photoUrl, status: 'pending',
        admin_note: '', created_at: new Date().toISOString(), decided_at: ''
      };
      if (state.mode === 'cloud') {
        try {
          var r = await rpc('soon_member_submit_update', {
            p_pin: rpcPin(), p_member_id: rec.member_id, p_community: rec.community, p_name: rec.member_name,
            p_phone: rec.phone, p_address: rec.address, p_photo_url: photoUrl || null
          });
          rec.id = (r && r.id) || ('my' + Date.now());
          state.myUpdates.push(rec);
          return rec;
        } catch (e) { if (!isMissing(e)) throw e; switchToLocal(); }
      }
      var db = localDB(); db.seq = (db.seq || 0) + 1; rec.id = db.seq;
      db.updates = db.updates || []; db.updates.push(rec); localSave(db);
      state.updates.push(rec);
      return rec;
    },
    async submitMessage(o) {
      var rec = {
        id: null, member_id: o.member_id || '', member_name: o.anonymous ? '' : (o.name || ''),
        community: o.community || '', phone: o.phone || '', anonymous: !!o.anonymous, body: o.body || '',
        status: 'new', reply_note: '', created_at: new Date().toISOString(), updated_at: ''
      };
      if (state.mode === 'cloud') {
        try {
          var r = await rpc('soon_member_submit_message', {
            p_pin: rpcPin(), p_member_id: rec.member_id, p_member_name: rec.member_name, p_community: rec.community,
            p_phone: rec.phone, p_anonymous: rec.anonymous, p_body: rec.body
          });
          rec.id = (r && r.id) || null;
          return rec;
        } catch (e) { if (!isMissing(e)) throw e; switchToLocal(); }
      }
      var db = localDB(); db.seq = (db.seq || 0) + 1; rec.id = db.seq;
      db.messages = db.messages || []; db.messages.push(rec); localSave(db);
      state.messages.push(rec);
      return rec;
    },
    async submitVisitation(o) {
      var rec = {
        id: null, member_id: o.member_id || '', member_name: o.name || '', community: o.community || '',
        vtype: o.vtype || '', preferred_date: o.preferred_date || '', preferred_time: o.preferred_time || '',
        address: o.address || '', phone: o.phone || '', note: o.note || '', status: 'received',
        pastor_memo: '', created_at: new Date().toISOString(), updated_at: ''
      };
      if (state.mode === 'cloud') {
        try {
          var r = await rpc('soon_member_submit_visitation', {
            p_pin: rpcPin(), p_member_id: rec.member_id, p_member_name: rec.member_name, p_community: rec.community,
            p_vtype: rec.vtype, p_preferred_date: rec.preferred_date || null, p_preferred_time: rec.preferred_time,
            p_address: rec.address, p_phone: rec.phone, p_note: rec.note
          });
          rec.id = (r && r.id) || null;
          return rec;
        } catch (e) { if (!isMissing(e)) throw e; switchToLocal(); }
      }
      var db = localDB(); db.seq = (db.seq || 0) + 1; rec.id = db.seq;
      db.visitations = db.visitations || []; db.visitations.push(rec); localSave(db);
      state.visitations.push(rec);
      return rec;
    },
    async leaderVerify(code) {
      if (state.mode === 'cloud') {
        var done = false, r = null;
        try { r = await rpc('soon_leader_verify', { p_code: code }); done = true; }
        catch (e) { if (!isMissing(e)) throw e; switchToLocal(); }
        if (done) {
          if (r && r.ok) return { scope: r.scope || '' };
          throw new Error('invalid_leader_code');
        }
      }
      var db = localDB(), codes = db.leaderCodes || {};
      var keys = Object.keys(codes).filter(function (k) { return codes[k]; }).sort(function (a, b) { return b.length - a.length; });
      if (!keys.length) throw new Error('leader_code_not_set');
      for (var i = 0; i < keys.length; i++) if (String(codes[keys[i]]) === String(code)) return { scope: keys[i] };
      throw new Error('invalid_leader_code');
    },
    async submitReport(o) {
      var rec = {
        id: null, community: o.community, district: o.district, sun: o.sun,
        leader_name: o.leader_name || '', leader_member_id: o.leader_member_id || '',
        meeting_date: o.meeting_date, attendance_count: (o.attendees || []).length, attendees: o.attendees || [],
        absentees: o.absentees || '', notes: o.notes || '', prayer: o.prayer || '', pastor_memo: o.pastor_memo || '',
        created_at: new Date().toISOString(), updated_at: ''
      };
      if (state.mode === 'cloud') {
        try {
          var r = await rpc('soon_leader_submit_report', {
            p_code: state.leaderCode, p_community: rec.community, p_district: rec.district, p_sun: rec.sun,
            p_leader_name: rec.leader_name, p_leader_member_id: rec.leader_member_id, p_meeting_date: rec.meeting_date,
            p_attendees: rec.attendees, p_absentees: rec.absentees, p_notes: rec.notes, p_prayer: rec.prayer,
            p_pastor_memo: rec.pastor_memo
          });
          rec.id = (r && r.id) || null;
          return rec;
        } catch (e) { if (!isMissing(e)) throw e; switchToLocal(); }
      }
      var db = localDB(); db.seq = (db.seq || 0) + 1; rec.id = db.seq;
      db.reports = db.reports || []; db.reports.push(rec); localSave(db);
      state.reports.push(rec);
      return rec;
    },
    async adminSetLeader(o) {
      var photoUrl = o.photo_url || '';
      if (o.photo_blob) {
        if (state.mode === 'cloud') photoUrl = await storageUpload('soon/leaders/' + o.community + '/' + Date.now() + '-' + rnd6() + '.jpg', o.photo_blob);
        else photoUrl = await blobToDataURL(o.photo_blob);
      }
      var row = {
        community: o.community, district: o.district || '', sun: o.sun || '', member_id: o.member_id || '',
        name: o.name || '', phone: o.phone || '', photo_url: photoUrl, note: o.note || ''
      };
      if (state.mode === 'cloud') {
        try {
          await rpc('soon_admin_set_leader', {
            p_admin_pin: state.admin, p_community: row.community, p_district: row.district, p_sun: row.sun,
            p_member_id: row.member_id, p_name: row.name, p_phone: row.phone, p_photo_url: row.photo_url, p_note: row.note
          });
          state.leaders[slotKeyOf(row.community, row.district, row.sun)] = row;
          return row;
        } catch (e) { if (!isMissing(e)) throw e; switchToLocal(); }
      }
      var db = localDB(); db.leaders = db.leaders || {};
      db.leaders[slotKeyOf(row.community, row.district, row.sun)] = row; localSave(db);
      state.leaders[slotKeyOf(row.community, row.district, row.sun)] = row;
      return row;
    },
    async adminDeleteLeader(community, district, sun) {
      if (state.mode === 'cloud') {
        try {
          await rpc('soon_admin_delete_leader', { p_admin_pin: state.admin, p_community: community, p_district: district || '', p_sun: sun || '' });
          delete state.leaders[slotKeyOf(community, district, sun)];
          return;
        } catch (e) { if (!isMissing(e)) throw e; switchToLocal(); }
      }
      var db = localDB(); if (db.leaders) delete db.leaders[slotKeyOf(community, district, sun)]; localSave(db);
      delete state.leaders[slotKeyOf(community, district, sun)];
    },
    async adminSetLeaderCode(scope, code) {
      if (state.mode === 'cloud') {
        try {
          await rpc('soon_admin_set_leader_code', { p_admin_pin: state.admin, p_scope: scope || '', p_code: code || '' });
          if (code) state.leaderConfig[scope || ''] = true; else delete state.leaderConfig[scope || ''];
          return;
        } catch (e) { if (!isMissing(e)) throw e; switchToLocal(); }
      }
      var db = localDB(); db.leaderCodes = db.leaderCodes || {};
      if (code) { db.leaderCodes[scope || ''] = code; state.leaderConfig[scope || ''] = true; }
      else { delete db.leaderCodes[scope || '']; delete state.leaderConfig[scope || '']; }
      localSave(db);
    },
    async adminDecideUpdate(id, status, note) {
      if (state.mode === 'cloud') {
        try {
          await rpc('soon_admin_decide_update', { p_admin_pin: state.admin, p_id: numId(id), p_status: status, p_note: note || '' });
          localUpdate(state.updates, id, { status: status, admin_note: note || '', decided_at: new Date().toISOString() });
          return;
        } catch (e) { if (!isMissing(e)) throw e; switchToLocal(); }
      }
      localPatch('updates', id, { status: status, admin_note: note || '', decided_at: new Date().toISOString() });
    },
    async adminMessage(id, status, replyNote) {
      if (state.mode === 'cloud') {
        try {
          await rpc('soon_admin_update_message', { p_admin_pin: state.admin, p_id: numId(id), p_status: status, p_reply_note: replyNote || '' });
          localUpdate(state.messages, id, { status: status, reply_note: replyNote || '', updated_at: new Date().toISOString() });
          return;
        } catch (e) { if (!isMissing(e)) throw e; switchToLocal(); }
      }
      localPatch('messages', id, { status: status, reply_note: replyNote || '', updated_at: new Date().toISOString() });
    },
    async adminVisitation(id, status, memo, pdate, ptime) {
      var patch = { status: status, pastor_memo: memo || '', updated_at: new Date().toISOString() };
      if (pdate) patch.preferred_date = pdate;
      if (ptime) patch.preferred_time = ptime;
      if (state.mode === 'cloud') {
        try {
          await rpc('soon_admin_update_visitation', {
            p_admin_pin: state.admin, p_id: numId(id), p_status: status, p_pastor_memo: memo || '',
            p_preferred_date: pdate || null, p_preferred_time: ptime || null
          });
          localUpdate(state.visitations, id, patch);
          return;
        } catch (e) { if (!isMissing(e)) throw e; switchToLocal(); }
      }
      localPatch('visitations', id, patch);
    },
    async adminReport(id, memo) {
      if (state.mode === 'cloud') {
        try {
          await rpc('soon_admin_update_report', { p_admin_pin: state.admin, p_id: numId(id), p_pastor_memo: memo || '' });
          localUpdate(state.reports, id, { pastor_memo: memo || '', updated_at: new Date().toISOString() });
          return;
        } catch (e) { if (!isMissing(e)) throw e; switchToLocal(); }
      }
      localPatch('reports', id, { pastor_memo: memo || '', updated_at: new Date().toISOString() });
    },
    async adminSaveResource(o) {
      var row = {
        id: o.id || null, kind: o.kind || '', title: o.title || '', url: o.url || '', post_url: o.post_url || '',
        youtube_url: o.youtube_url || '', scripture: o.scripture || '', preached_on: o.preached_on || '', note: o.note || '',
        created_at: new Date().toISOString()
      };
      if (state.mode === 'cloud') {
        try {
          var r = await rpc('soon_admin_save_resource', {
            p_admin_pin: state.admin, p_id: o.id ? Number(o.id) : null, p_kind: row.kind, p_title: row.title, p_url: row.url,
            p_post_url: row.post_url, p_youtube_url: row.youtube_url, p_scripture: row.scripture,
            p_preached_on: row.preached_on || null, p_note: row.note
          });
          if (r && r.id != null) row.id = r.id;
          if (o.id) localUpdate(state.resources, o.id, row);
          else state.resources.push(normResource(row));
          return row;
        } catch (e) { if (!isMissing(e)) throw e; switchToLocal(); }
      }
      var db = localDB(); db.resources = db.resources || [];
      if (o.id) {
        db.resources.forEach(function (r2) { if (String(r2.id) === String(o.id)) { Object.keys(row).forEach(function (k) { r2[k] = row[k]; }); } });
        localSave(db); localUpdate(state.resources, o.id, row);
      } else {
        db.seq = (db.seq || 0) + 1; row.id = db.seq; db.resources.push(row); localSave(db);
        state.resources.push(normResource(row));
      }
      return row;
    },
    async adminDeleteResource(id) {
      if (state.mode === 'cloud') {
        try {
          await rpc('soon_admin_delete_resource', { p_admin_pin: state.admin, p_id: numId(id) });
          state.resources = state.resources.filter(function (r) { return String(r.id) !== String(id); });
          return;
        } catch (e) { if (!isMissing(e)) throw e; switchToLocal(); }
      }
      var db = localDB(); db.resources = (db.resources || []).filter(function (r) { return String(r.id) !== String(id); }); localSave(db);
      state.resources = state.resources.filter(function (r) { return String(r.id) !== String(id); });
    },
    async adminSaveMember(o) {
      /* o: { id(없으면 새로), community, district, sun, name, phone, address, role, jikbun, note, photo_url, photo_blob|null } */
      var rec = {
        id: o.id || ('mc-' + Date.now().toString(36) + rnd6().slice(0, 2)),
        community: o.community || ROOMS[0], district: o.district || '', sun: o.sun || '',
        name: (o.name || '').trim(), phone: (o.phone || '').trim(), address: (o.address || '').trim(),
        role: o.role || '', jikbun: (o.jikbun || '').trim(), note: (o.note || '').trim(),
        photo_url: o.photo_url || '', deleted: false
      };
      if (o.photo_blob) {
        if (state.mode === 'cloud') rec.photo_url = await storageUpload('soon/members/' + rec.id + '/' + Date.now() + '-' + rnd6() + '.jpg', o.photo_blob);
        else rec.photo_url = await blobToDataURL(o.photo_blob);
      }
      if (state.mode === 'cloud') {
        try {
          await rpc('soon_admin_upsert_member', {
            p_admin_pin: state.admin, p_id: rec.id, p_community: rec.community, p_district: rec.district, p_sun: rec.sun,
            p_name: rec.name, p_phone: rec.phone, p_address: rec.address, p_role: rec.role, p_jikbun: rec.jikbun,
            p_note: rec.note, p_photo_url: o.photo_clear ? '' : (rec.photo_url || null)
          });
          state.memberOverrides[rec.id] = rec;
          mergeMemberOverrides();
          return rec;
        } catch (e) { if (!isMissing(e)) throw e; switchToLocal(); }
      }
      var db = localDB(); db.memberOverrides = db.memberOverrides || {};
      db.memberOverrides[rec.id] = rec; localSave(db);
      state.memberOverrides[rec.id] = rec;
      mergeMemberOverrides();
      return rec;
    },
    async adminDeleteMember(id) {
      id = String(id);
      /* 이 교인이 지정된 순장 덮어쓰기(state.leaders)도 함께 정리 */
      var slots = [];
      Object.keys(state.leaders || {}).forEach(function (sk) {
        var ld = state.leaders[sk];
        if (ld && String(ld.member_id) === id) {
          var p = sk.split('|');
          slots.push({ community: p[0] || '', district: p[1] || '', sun: p[2] || '' });
        }
      });
      for (var i = 0; i < slots.length; i++) {
        try { await Api.adminDeleteLeader(slots[i].community, slots[i].district, slots[i].sun); } catch (e) {}
      }
      if (state.mode === 'cloud') {
        try {
          await rpc('soon_admin_delete_member', { p_admin_pin: state.admin, p_id: id });
          state.memberOverrides[id] = Object.assign({}, state.memberOverrides[id] || {}, { id: id, deleted: true });
          mergeMemberOverrides();
          return;
        } catch (e) { if (!isMissing(e)) throw e; switchToLocal(); }
      }
      var db = localDB(); db.memberOverrides = db.memberOverrides || {};
      db.memberOverrides[id] = Object.assign({}, state.memberOverrides[id] || {}, { id: id, deleted: true });
      localSave(db);
      state.memberOverrides[id] = db.memberOverrides[id];
      mergeMemberOverrides();
    }
  };

  function localUpdate(list, id, patch) {
    (state[list] || []).forEach(function (r) {
      if (String(r.id) === String(id)) Object.keys(patch).forEach(function (k) { r[k] = patch[k]; });
    });
  }
  function numId(id) { return /^\d+$/.test(String(id)) ? Number(id) : id; }
  function localPatch(list, id, patch) {
    var db = localDB(), arr = db[list] || [];
    arr.forEach(function (r) { if (String(r.id) === String(id)) Object.keys(patch).forEach(function (k) { r[k] = patch[k]; }); });
    localSave(db);
    localUpdate(list, id, patch);
  }

  /* ---------------- 데이터 다루기 ---------------- */
  function communities() { return (state.data && state.data.communities) || []; }
  function communityByKey(key) {
    var hit = null;
    communities().forEach(function (c) { if (!hit && c.key === key) hit = c; });
    return hit;
  }
  function baseMembers(key) { var c = communityByKey(key); return c && c.members ? c.members : []; }
  function memberById(mid) {
    var hit = null;
    communities().forEach(function (c) {
      (c.members || []).forEach(function (m) { if (!hit && String(m.id) === String(mid)) hit = m; });
    });
    return hit;
  }
  function communityOfMember(mid) {
    var hit = '';
    communities().forEach(function (c) { (c.members || []).forEach(function (m) { if (!hit && String(m.id) === String(mid)) hit = c.key; }); });
    return hit;
  }
  function allMembers() {
    var out = [];
    communities().forEach(function (c) {
      (c.members || []).forEach(function (m) { out.push({ id: m.id, name: m.name, phone: m.phone || '', community: c.key, district: m.district || '', sun: m.sun || '', address: m.address || '', role: m.role || '', jikbun: m.jikbun || '' }); });
    });
    return out;
  }
  function updatesFor(mid) {
    var out = (state.updates || []).filter(function (u) { return String(u.member_id) === String(mid); });
    if (state.role !== 'admin') out = out.concat((state.myUpdates || []).filter(function (u) { return String(u.member_id) === String(mid); }));
    return out;
  }
  function latestOf(list) {
    var best = null;
    list.forEach(function (u) { if (!best || Number(u.id || 0) >= Number(best.id || 0)) best = u; });
    return best;
  }
  function approvedOf(mid) { return latestOf(updatesFor(mid).filter(function (u) { return u.status === 'approved'; })); }
  function pendingOf(mid) { return latestOf(updatesFor(mid).filter(function (u) { return u.status === 'pending'; })); }
  function effUpdateOf(mid) {
    if (state.role === 'admin') return approvedOf(mid);
    return pendingOf(mid) || approvedOf(mid);
  }
  function effMember(m) {
    var u = effUpdateOf(m.id);
    return {
      id: m.id, name: m.name, role: m.role || '', jikbun: m.jikbun || '', district: m.district || '', sun: m.sun || '',
      phone: u ? (u.phone || '') : (m.phone || ''),
      address: u ? (u.address || '') : (m.address || ''),
      _pending: !!(state.role !== 'admin' && pendingOf(m.id))
    };
  }
  function photoOf(mid) {
    var u = effUpdateOf(mid);
    if (u && u.photo_url) return u.photo_url;
    var mm = memberById(mid);
    if (mm && mm.photo_url) return mm.photo_url;
    return state.dirPhotos[String(mid)] || '';
  }

  /* ---------------- 관리자 명단 편집 덧씌우기 (추가·수정·이동·삭제) ---------------- */
  function dsNum(s) { var n = parseInt(String(s || '').replace(/\D/g, ''), 10); return isNaN(n) ? 99 : n; }
  function mergeMemberOverrides() {
    if (!state.data) return;
    var byId = {};
    communities().forEach(function (c) {
      (c.members || []).forEach(function (m) { byId[String(m.id)] = { c: c, m: m }; });
    });
    Object.keys(state.memberOverrides || {}).forEach(function (id) {
      var o = state.memberOverrides[id];
      if (!o) return;
      if (o.deleted) {
        if (byId[id]) {
          var arr = byId[id].c.members, ix = arr.indexOf(byId[id].m);
          if (ix >= 0) arr.splice(ix, 1);
        }
        return;
      }
      if (byId[id]) {
        var m = byId[id].m, c = byId[id].c;
        ['name', 'phone', 'address', 'role', 'jikbun', 'note', 'photo_url'].forEach(function (k) {
          if (o[k] != null) m[k] = o[k];
        });
        if (o.district != null) m.district = o.district;
        if (o.sun != null) m.sun = o.sun;
        var tc = communityByKey(o.community || c.key) || c;
        if (tc !== c) {
          var ix2 = c.members.indexOf(m);
          if (ix2 >= 0) c.members.splice(ix2, 1);
          tc.members.push(m);
        }
      } else {
        var nc = communityByKey(o.community) || communityByKey(ROOMS[0]);
        nc.members.push({
          id: id, name: o.name || '', phone: o.phone || '', district: o.district || '', sun: o.sun || '',
          role: o.role || '', jikbun: o.jikbun || '', address: o.address || '', note: o.note || '', photo_url: o.photo_url || ''
        });
      }
    });
    communities().forEach(function (c) {
      var ds = {}, ss = {};
      (c.members || []).forEach(function (m) { if (m.district) ds[m.district] = 1; if (m.sun) ss[m.sun] = 1; });
      c.districts = Object.keys(ds).sort(function (a, b) { return dsNum(a) - dsNum(b); });
      c.suns = Object.keys(ss).sort(function (a, b) { return dsNum(a) - dsNum(b); });
    });
  }
  function applyMemberOverrides(list) {
    var ov = {};
    (list || []).forEach(function (r) { if (r && r.id != null) ov[String(r.id)] = r; });
    state.memberOverrides = ov;
    mergeMemberOverrides();
  }
  function pendingUpdates() {
    return (state.updates || []).filter(function (u) { return u.status === 'pending'; }).sort(function (a, b) { return Number(b.id || 0) - Number(a.id || 0); });
  }

  /* 순장 */
  function cmpDS(a, b) {
    function num(s) { var n = parseInt(String(s).replace(/\D/g, ''), 10); return isNaN(n) ? 99 : n; }
    if (a.district !== b.district) return num(a.district) - num(b.district);
    return num(a.sun) - num(b.sun);
  }
  function slotsOfCommunity(key) {
    var pairs = [], seen = {};
    baseMembers(key).forEach(function (m) {
      if (!m.district && !m.sun) return;
      var k = (m.district || '') + '|' + (m.sun || '');
      if (!seen[k]) { seen[k] = 1; pairs.push({ district: m.district || '', sun: m.sun || '' }); }
    });
    Object.keys(state.leaders || {}).forEach(function (sk) {
      var p = sk.split('|');
      if (p[0] !== key) return;
      var k2 = (p[1] || '') + '|' + (p[2] || '');
      if (!seen[k2]) { seen[k2] = 1; pairs.push({ district: p[1] || '', sun: p[2] || '' }); }
    });
    pairs.sort(cmpDS);
    return pairs;
  }
  function districtsOf(key) {
    var out = [], seen = {};
    slotsOfCommunity(key).forEach(function (p) { if (p.district && !seen[p.district]) { seen[p.district] = 1; out.push(p.district); } });
    return out;
  }
  function sunsFor(key, district) {
    var out = [], seen = {};
    slotsOfCommunity(key).forEach(function (p) {
      if (district !== 'all' && p.district !== district) return;
      if (!seen[p.sun]) { seen[p.sun] = 1; out.push(p.sun); }
    });
    return out;
  }
  function membersInSlot(key, district, sun) {
    return baseMembers(key).filter(function (m) { return (m.district || '') === (district || '') && (m.sun || '') === (sun || ''); });
  }
  function baseLeaderFor(key, district, sun) {
    var hit = null;
    baseMembers(key).forEach(function (m) {
      if (!hit && /순장/.test(m.role || '') && (m.district || '') === (district || '') && (m.sun || '') === (sun || '')) hit = m;
    });
    return hit;
  }
  function leaderFor(key, district, sun) {
    var ov = (state.leaders || {})[slotKeyOf(key, district, sun)];
    var base = baseLeaderFor(key, district, sun);
    if (ov) {
      var bm = memberById(ov.member_id);
      var nm = ov.name || (bm ? bm.name : '');
      var ph = (ov.phone != null && ov.phone !== '') ? ov.phone : (bm ? (effMember(bm).phone || '') : '');
      return {
        memberId: String(ov.member_id || (bm ? bm.id : '')), name: nm, phone: ph,
        role: (bm && bm.role) || '순장', jikbun: bm ? (bm.jikbun || '') : '',
        photo: ov.photo_url || (bm ? photoOf(bm.id) : ''), photo_url: ov.photo_url || '', note: ov.note || '',
        override: true, community: key, district: district, sun: sun
      };
    }
    if (!base) return null;
    return {
      memberId: base.id, name: base.name, phone: effMember(base).phone || '', role: base.role || '순장',
      jikbun: base.jikbun || '', photo: photoOf(base.id), photo_url: '', note: '',
      override: false, community: key, district: district, sun: sun
    };
  }
  function leadersInView(key, district, sun) {
    var out = [];
    slotsOfCommunity(key).forEach(function (p) {
      if (district !== 'all' && p.district !== district) return;
      if (sun !== 'all' && p.sun !== sun) return;
      var ld = leaderFor(key, p.district, p.sun);
      if (ld) out.push(ld);
    });
    return out;
  }

  function storeBadge() {
    if (state.mode === 'cloud') return '<span class="store-badge cloud" title="Supabase에 저장되어 모든 기기에 보입니다.">☁️ 클라우드 연결됨</span>';
    if (state.pinError) return '<span class="store-badge local" title="서버 코드가 아직 앱의 코드와 맞지 않습니다. 지금은 이 기기에만 저장됩니다.">기기 임시 저장 모드 — 코드 확인 필요</span>';
    return '<span class="store-badge local" title="Supabase SQL(soon/supabase_setup.sql)이 아직 적용되지 않아 이 기기에만 저장됩니다.">기기 임시 저장 모드 — SQL 적용 필요</span>';
  }

  /* ---------------- 입장 ---------------- */
  var lockPick = '';

  function buildLockPick() {
    var box = $('deptPick');
    if (!box) return;
    var html = '';
    ROOMS.forEach(function (k) {
      html += '<button type="button" class="dept' + (k === '미배정' ? ' wide' : '') + '" data-scope="' + esc(k) + '" role="radio" aria-checked="false"' + (k === '미배정' ? ' aria-label="미배정 공동체"' : '') + '>' + esc(k) + (k === '미배정' ? ' 공동체<span class="dsub">교구·순이 아직 정해지지 않은 가정</span>' : ' 공동체') + '</button>';
    });
    html += '<button type="button" class="dept admin" data-scope="' + ADMIN_SCOPE + '" role="radio" aria-checked="false">🔐 담당목사(관리자)<span class="dsub">비공개 메시지 · 심방 신청 · 순모임 보고서 · 순장 지정</span></button>';
    box.innerHTML = html;
    setLockPick(lockPick);
  }
  function setLockPick(scope) {
    lockPick = scope || '';
    var box = $('deptPick');
    if (box) Array.prototype.forEach.call(box.children, function (b) {
      var on = b.dataset.scope === lockPick;
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    var pw = $('pw');
    if (pw) {
      var admin = lockPick === ADMIN_SCOPE;
      pw.placeholder = admin ? '관리자 번호' : '입장 코드';
      pw.setAttribute('aria-label', admin ? '관리자 번호' : '입장 코드');
    }
  }
  function showLock(msg) {
    document.body.classList.add('locked');
    $('lockScreen').hidden = false;
    $('app').hidden = true;
    if (msg != null) $('lockMsg').textContent = msg;
    setTimeout(function () { var p = $('pw'); if (p) p.focus(); }, 120);
  }

  async function unlock(pass, opts) {
    opts = opts || {};
    var res = await fetch(DATA_URL + '?t=' + Date.now(), { cache: 'no-store', credentials: 'omit' });
    if (!res.ok) throw new Error('자료를 불러오지 못했습니다. (' + res.status + ')');
    var payload = await res.json();
    var out;
    try { out = await decryptAny(payload, pass); } catch (e) { throw new Error('bad_pass'); }
    var data = out.data;
    if (!data || !data.communities) throw new Error('명단 자료 형식이 올바르지 않습니다.');
    if (opts.scope === ADMIN_SCOPE && out.role !== 'admin') throw new Error('admin_required');

    state.data = data;
    state.role = out.role === 'admin' ? 'admin' : 'member';
    state.pass = data.entry_pin || pass;
    state.admin = state.role === 'admin' ? pass : '';
    state.scope = opts.scope || '';
    state.community = (opts.scope && ROOMS.indexOf(opts.scope) >= 0) ? opts.scope : ROOMS[0];
    state.tab = state.role === 'admin' ? 'msg-inbox' : 'community';
    state.district = 'all'; state.sun = 'all'; state.q = '';
    state.leaderVerified = false; state.leaderScope = ''; state.leaderCode = '';
    state.myUpdates = []; state.dirPhotos = {}; state.dirPhotoState = 'idle';
    state.absence = null; state.absenceState = 'idle'; state.absDate = ''; state.absComm = 'all'; state.absStatus = 'all';
    state.attend = null; state.attendState = 'idle'; state.absCat = 'absent'; state.absSvc = 'all'; state.absView = 'cards'; state.absScroll = false;
    loadAbsContact();
    loadAbsStatusOv();
    loadAbsPhoneOv();
    state.lrSlot = null; state.laSlot = null;
    try { sessionStorage.setItem(SS_SESSION, JSON.stringify({ pass: pass, scope: opts.scope || '' })); } catch (e) {}
    await loadState(false);
    enterApp();
    loadDirPhotos(pass);
    loadAbsence(pass);
    loadAttendance(pass);
    if (state.role === 'admin' && opts.scope && opts.scope !== ADMIN_SCOPE) {
      toast('관리자 번호로 열었습니다. 담당목사(관리자) 화면입니다.');
    }
  }
  function enterApp() {
    document.body.classList.remove('locked');
    $('lockScreen').hidden = true;
    $('app').hidden = false;
    render();
  }
  function lockApp() {
    try { sessionStorage.removeItem(SS_SESSION); } catch (e) {}
    state.pass = ''; state.data = null; state.admin = ''; state.role = 'member'; state.scope = '';
    state.leaders = {}; state.updates = []; state.messages = []; state.visitations = []; state.reports = []; state.resources = [];
    state.mode = 'local'; state.probed = false; state.dirPhotos = {}; state.dirPhotoState = 'idle';
    state.absence = null; state.absenceState = 'idle'; state.absDate = ''; state.absComm = 'all'; state.absStatus = 'all';
    state.attend = null; state.attendState = 'idle'; state.absCat = 'absent'; state.absSvc = 'all'; state.absView = 'cards'; state.absScroll = false;
    location.reload();
  }
  async function reloadAll(probe) {
    if (!state.data) return;
    await loadState(!!probe);
    if (state.role === 'admin' && ['roster', 'absent', 'msg-inbox', 'visit-inbox', 'report-inbox', 'leader-admin', 'word-admin'].indexOf(state.tab) < 0) state.tab = 'msg-inbox';
    if (state.role !== 'admin' && ['community', 'absent', 'message', 'visit', 'word', 'leader'].indexOf(state.tab) < 0) state.tab = 'community';
    render();
    if (state.absenceState === 'fail' || state.absenceState === 'idle') loadAbsence(absPass());
    if (state.attendState === 'fail' || state.attendState === 'idle') loadAttendance(absPass());
  }

  /* ---------------- 렌더 ---------------- */
  function buildRoomTabs() {
    var nav = $('roomTabs'), html = '';
    ROOMS.forEach(function (k) {
      html += '<button class="tab' + (k === state.community ? ' on' : '') + '" role="tab" aria-selected="' + (k === state.community) + '" aria-label="' + esc(k + ' 공동체') + '" data-room="' + esc(k) + '">' +
        esc(k) + '<span class="cnt">' + baseMembers(k).length + '</span></button>';
    });
    nav.innerHTML = html;
  }
  function buildFnTabs() {
    var nav = $('fnTabs'), admin = state.role === 'admin', tabs, absN = absBadge();
    if (admin) {
      nav.className = 'ftabs cols3';
      var newMsg = state.messages.filter(function (m) { return m.status === 'new'; }).length;
      var openVis = state.visitations.filter(function (v) { return v.status !== 'done'; }).length;
      var pend = pendingUpdates().length;
      tabs = [
        { k: 'roster', b: '🏘️', n: '명단', c: 0 },
        { k: 'absent', b: '📋', n: '결석자·문자', c: absN },
        { k: 'msg-inbox', b: '💌', n: '비공개 메시지', c: newMsg },
        { k: 'visit-inbox', b: '🙏', n: '심방 신청', c: openVis },
        { k: 'report-inbox', b: '📝', n: '순모임 보고서', c: state.reports.length },
        { k: 'leader-admin', b: '👥', n: '순장·코드·승인', c: pend },
        { k: 'word-admin', b: '📖', n: '주보·말씀 관리', c: 0 }
      ];
    } else {
      nav.className = 'ftabs cols3';
      tabs = [
        { k: 'community', b: '🏘️', n: '공동체', c: 0 },
        { k: 'absent', b: '📋', n: '결석자·문자', c: absN },
        { k: 'message', b: '💌', n: '목사님께', c: 0 },
        { k: 'visit', b: '🙏', n: '심방 신청', c: 0 },
        { k: 'word', b: '📖', n: '말씀·주보', c: 0 },
        { k: 'leader', b: '📝', n: '순장 보고서', c: 0 }
      ];
    }
    var html = '';
    tabs.forEach(function (t) {
      html += '<button class="ftab' + (t.k === state.tab ? ' on' : '') + '" role="tab" aria-selected="' + (t.k === state.tab) + '" data-ftab="' + t.k + '">' +
        '<b>' + t.b + '</b>' + esc(t.n) + (t.c ? '<span class="fn">' + t.c + '</span>' : '') + '</button>';
    });
    nav.innerHTML = html;
  }
  function render() {
    if (!state.data) return;
    var admin = state.role === 'admin';
    buildRoomTabs();
    buildFnTabs();
    $('adminBar').hidden = !admin;
    if (admin) $('storeState').innerHTML = storeBadge();
    $('scopeText').textContent = admin
      ? '담당목사(관리자) · 믿음·소망·사랑·생명 공동체'
      : (state.community + ' 공동체 · 순장·순원 안내');
    var isRoster = (state.tab === 'community' || state.tab === 'roster');
    $('roomTabs').hidden = !isRoster;
    $('searchBar').hidden = !isRoster;
    if (isRoster) {
      if ($('searchInput').value !== state.q) $('searchInput').value = state.q;
      $('searchClear').hidden = !state.q;
    }
    renderPanel();
  }
  function renderPanel() {
    var p = $('panel');
    if (!p) return;
    if (!state.data) { p.innerHTML = '<div class="empty">명단을 불러오는 중입니다…</div>'; return; }
    switch (state.tab) {
      case 'community': case 'roster': renderCommunity(); break;
      case 'message': renderMessageTab(); break;
      case 'visit': renderVisitTab(); break;
      case 'word': renderWordTab(); break;
      case 'leader': renderLeaderTab(); break;
      case 'absent': renderAbsent(); break;
      case 'msg-inbox': renderMsgInbox(); break;
      case 'visit-inbox': renderVisitInbox(); break;
      case 'report-inbox': renderReportInbox(); break;
      case 'leader-admin': renderLeaderAdmin(); break;
      case 'word-admin': renderWordAdmin(); break;
      default: renderCommunity();
    }
  }

  /* ---------------- 공동체 (순장 카드 + 순원 명단) ---------------- */
  function avatarHTML(url, name, cls) {
    var c = 'pav' + (cls ? ' ' + cls : '');
    if (url) return '<span class="' + c + '"><img src="' + esc(url) + '" alt="" loading="lazy"></span>';
    return '<span class="' + c + '"><span class="pini" aria-hidden="true">' + esc(initialOf(name)) + '</span></span>';
  }
  function pastorNameOf(comm) {
    return (comm === '믿음' || comm === '소망') ? '최용진' : '유효석';
  }
  function pastorSmsBody(comm) {
    var pastor = pastorNameOf(comm);
    return '안녕하세요 ' + pastor + ' 목사입니다!\n주일날 못뵌거 같아 메시지 드립니다!\n메시지 확인하시면 연락부탁드려요';
  }
  function smsBodyForLeader(ld) {
    return pastorSmsBody(ld && ld.community);
  }
  function smsBodyForMember(m, key) {
    return pastorSmsBody(key || (m && m.community));
  }
  function leaderCardHTML(ld, big) {
    var tel = telHref(ld.phone), sms = smsHref(ld.phone, smsBodyForLeader(ld));
    var cls = big ? 'leader-hero' : 'lcard';
    var meta = [ld.community + ' 공동체', ld.district, ld.sun].filter(Boolean).join(' · ');
    return '<div class="' + cls + '" data-leader="' + esc(ld.memberId) + '">' +
      '<div class="lphoto">' +
        (ld.photo ? '<img src="' + esc(ld.photo) + '" alt="' + esc(ld.name) + ' 순장 사진" loading="lazy">' : '<span class="pini" aria-hidden="true">' + esc(initialOf(ld.name)) + '</span>') +
      '</div>' +
      '<div class="linfo">' +
        '<div class="lrole">' + (big ? '⭐ 순장 카드' + (ld.role && ld.role !== '순장' ? ' · ' + esc(ld.role) : '') : esc(ld.role || '순장')) + '</div>' +
        '<div class="lname">' + esc(ld.name) + '</div>' +
        '<div class="lmeta">' + esc(meta) + (ld.jikbun ? ' · ' + esc(ld.jikbun) : '') + '</div>' +
        (ld.phone ? '<div class="lphone">📞 ' + esc(ld.phone) + '</div>' : '<div class="lphone none">연락처가 아직 없습니다</div>') +
        (ld.note ? '<div class="lnote">' + esc(ld.note) + '</div>' : '') +
        '<div class="lbtns">' +
          (tel ? '<a class="btn-sm tel" href="' + esc(tel) + '" aria-label="' + esc(ld.name) + ' 순장님께 전화">📞 전화</a>' : '<span class="btn-sm tel" aria-disabled="true" style="opacity:.45">📞 전화</span>') +
          (sms ? '<a class="btn-sm sms" href="' + esc(sms) + '" aria-label="' + esc(ld.name) + ' 순장님께 문자">💬 문자</a>' : '') +
        '</div>' +
      '</div>' +
    '</div>';
  }
  function memberCardHTML(m, key) {
    var e = effMember(m);
    var photo = photoOf(m.id);
    var tel = telHref(e.phone), sms = smsHref(e.phone, smsBodyForMember(e, key));
    var admin = state.role === 'admin';
    var role = m.role || '';
    var isLeader = /순장/.test(role);
    var isCg = /교구장/.test(role);
    var roleChip = role ? '<span class="chip role' + (isCg ? ' cg' : '') + '">' + (isCg ? '👑 ' : '') + esc(role) + '</span>' : '';
    var headAct = admin ? 'adm-edit' : 'edit-me';
    var headLabel = admin ? ' 수정·이동' : ' 내 정보 수정';
    return '<article class="mcard' + (isLeader ? ' is-leader' : '') + (isCg ? ' is-cg' : '') + (e._pending ? ' is-pending' : '') + '" data-mid="' + esc(m.id) + '">' +
      '<button type="button" class="mhead" data-act="' + headAct + '" data-mid="' + esc(m.id) + '" aria-label="' + esc(m.name) + headLabel + '">' +
        avatarHTML(photo, m.name) +
        '<span class="mhbody">' +
          '<span class="mname">' + esc(m.name) + roleChip + (e._pending ? '<span class="chip pending">승인 대기</span>' : '') + '</span>' +
          '<span class="meta">' + (m.district || m.sun ? '<span class="chip dist">' + esc([m.district, m.sun].filter(Boolean).join(' ')) + '</span>' : '') + (m.jikbun ? '<span>' + esc(m.jikbun) + '</span>' : '') + '</span>' +
          (e.phone ? '<span class="mphone">📞 ' + esc(e.phone) + '</span>' : '<span class="mphone none">연락처가 없습니다</span>') +
          (e.address ? '<span class="maddr">🏠 ' + esc(e.address) + '</span>' : '') +
          (m.note ? '<span class="maddr">📝 ' + esc(m.note) + '</span>' : '') +
        '</span>' +
      '</button>' +
      '<div class="mactions">' +
        (tel ? '<a class="btn-sm tel" href="' + esc(tel) + '">📞 전화</a>' : '') +
        (sms ? '<a class="btn-sm sms" href="' + esc(sms) + '">💬 문자</a>' : '') +
        (admin
          ? '<button class="btn-sm" data-act="adm-edit" data-mid="' + esc(m.id) + '">✏️ 수정·이동</button>' +
            '<button class="btn-sm danger" data-act="adm-del" data-mid="' + esc(m.id) + '">🗑 삭제</button>'
          : '<button class="btn-sm" data-act="edit-me" data-mid="' + esc(m.id) + '">✏️ 내 정보 수정</button>') +
      '</div>' +
    '</article>';
  }

  function renderCommunity() {
    var p = $('panel'), key = state.community;
    var c = communityByKey(key);
    if (!c) { p.innerHTML = '<div class="empty">공동체 정보를 찾지 못했습니다.</div>'; return; }
    var members = baseMembers(key);

    /* 필터 정리 */
    if (state.district !== 'all' && districtsOf(key).indexOf(state.district) < 0) state.district = 'all';
    if (state.sun !== 'all' && sunsFor(key, state.district).indexOf(state.sun) < 0) state.sun = 'all';
    var district = state.district, sun = state.sun;
    var q = String(state.q || '').trim().toLowerCase();
    var admin = state.role === 'admin';

    /* 칩 */
    var html = '';
    if (admin) {
      html += '<div class="admin-roster-bar" role="group" aria-label="관리자 명단 편집">' +
        '<button type="button" class="btn-sm primary" data-act="adm-add">➕ 순원 추가</button>' +
        '<button type="button" class="btn-sm" data-act="adm-add-role" data-role="순장">⭐ 순장 추가·지정</button>' +
        '<button type="button" class="btn-sm gold" data-act="adm-add-role" data-role="교구장">👑 교구장 추가·지정</button>' +
        '<span class="arhint">관리자 모드 — 카드를 눌러 수정·이동·역할 변경, 🗑 삭제</span>' +
      '</div>';
    }
    html += '<div class="fchips" role="group" aria-label="교구 선택"><span class="lbl">교구</span>';
    html += '<button type="button" class="fchip' + (district === 'all' ? ' on' : '') + '" data-f="district" data-v="all">전체<span class="c">' + members.length + '</span></button>';
    districtsOf(key).forEach(function (d) {
      var n = members.filter(function (m) { return (m.district || '') === d; }).length;
      html += '<button type="button" class="fchip' + (district === d ? ' on' : '') + '" data-f="district" data-v="' + esc(d) + '">' + esc(d) + '<span class="c">' + n + '</span></button>';
    });
    html += '</div>';

    var suns = sunsFor(key, district);
    html += '<div class="fchips" role="group" aria-label="순 선택"><span class="lbl">순</span>';
    html += '<button type="button" class="fchip' + (sun === 'all' ? ' on' : '') + '" data-f="sun" data-v="all">전체</button>';
    suns.forEach(function (s) {
      var n = members.filter(function (m) { return (district === 'all' || (m.district || '') === district) && (m.sun || '') === s; }).length;
      html += '<button type="button" class="fchip' + (sun === s ? ' on' : '') + '" data-f="sun" data-v="' + esc(s) + '">' + esc(s) + '<span class="c">' + n + '</span></button>';
    });
    html += '</div>';

    /* 교구장 카드 */
    var cgs = members.filter(function (m) {
      if (!/교구장/.test(m.role || '')) return false;
      if (district !== 'all' && (m.district || '') !== district) return false;
      if (sun !== 'all' && (m.sun || '') !== sun) return false;
      return true;
    });
    if (cgs.length) {
      var cgt = district === 'all' ? key + ' 공동체 교구장' : (sun === 'all' ? district + ' 교구장' : '교구장');
      html += '<div class="leaders-head cghead"><span class="lt">👑 ' + esc(cgt) + ' 카드</span><span class="lc">' + cgs.length + '명 · 교구장</span></div>';
      html += '<div class="lgrid cggrid">' + cgs.map(function (m) {
        var em = effMember(m);
        return leaderCardHTML({
          memberId: m.id, name: m.name, phone: em.phone, role: m.role || '교구장', jikbun: m.jikbun || '',
          photo: photoOf(m.id), photo_url: '', note: m.note || '', community: key, district: m.district || '', sun: m.sun || ''
        }, false);
      }).join('') + '</div>';
    }

    /* 순장 카드 */
    var lds = leadersInView(key, district, sun);
    if (key === '미배정' && !lds.length) {
      var usj = members.filter(function (m) { return /순장/.test(m.role || ''); });
      if (usj.length) {
        html += '<div class="leaders-head"><span class="lt">⭐ 미배정 순장 카드</span><span class="lc">' + usj.length + '명 · 교구·순 미정</span></div>';
        html += '<div class="lgrid">' + usj.map(function (m) {
          var em = effMember(m);
          return leaderCardHTML({
            memberId: m.id, name: m.name, phone: em.phone, role: m.role || '순장', jikbun: m.jikbun || '',
            photo: photoOf(m.id), photo_url: '', note: m.note || '', community: key, district: '', sun: ''
          }, false);
        }).join('') + '</div>';
      }
    } else if (lds.length === 1) {
      html += leaderCardHTML(lds[0], true);
    } else if (lds.length > 1) {
      var lt = district === 'all' ? key + ' 공동체 순장' : (sun === 'all' ? district + ' 순장' : '순장');
      html += '<div class="leaders-head"><span class="lt">⭐ ' + esc(lt) + ' 카드</span><span class="lc">' + lds.length + '명 · 눌러서 전화·문자</span></div>';
      html += '<div class="lgrid">' + lds.map(function (ld) { return leaderCardHTML(ld, false); }).join('') + '</div>';
    } else if (district !== 'all' || sun !== 'all') {
      html += '<div class="banner warn small">이 순에는 아직 순장이 지정되지 않았습니다. 담당 목사님이 관리자 화면에서 지정할 수 있습니다.</div>';
    }

    /* 순원 명단 */
    var shown = members.filter(function (m) {
      if (district !== 'all' && (m.district || '') !== district) return false;
      if (sun !== 'all' && (m.sun || '') !== sun) return false;
      if (!q) return true;
      var e = effMember(m);
      var hay = [m.name, e.phone, m.jikbun, m.district, m.sun, m.role].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });

    if (!shown.length) {
      html += '<div class="empty">' + (q ? '‘' + esc(state.q) + '’ 검색 결과가 없습니다.' : '이 순에는 등록된 순원이 없습니다.') + '</div>';
    } else if (district !== 'all' && sun !== 'all') {
      html += '<div class="ghead"><span class="gt">' + esc(district + ' · ' + sun) + ' 순원</span><span class="gc">' + shown.length + '가정</span></div>';
      html += '<div class="mgrid">' + shown.map(function (m) { return memberCardHTML(m, key); }).join('') + '</div>';
    } else {
      /* 교구·순별 묶음 */
      var groups = {}, order = [];
      shown.forEach(function (m) {
        var gk = (m.district || '') + '|' + (m.sun || '');
        if (!groups[gk]) { groups[gk] = { district: m.district || '', sun: m.sun || '', list: [] }; order.push(gk); }
        groups[gk].list.push(m);
      });
      order.sort(function (a, b) { return cmpDS(groups[a], groups[b]); });
      order.forEach(function (gk) {
        var g = groups[gk];
        var title = [g.district, g.sun].filter(Boolean).join(' · ') || '순 구분 없음';
        html += '<div class="ghead"><span class="gt">' + esc(title) + '</span><span class="line"></span><span class="gc">' + g.list.length + '가정</span></div>';
        html += '<div class="mgrid">' + g.list.map(function (m) { return memberCardHTML(m, key); }).join('') + '</div>';
      });
    }
    p.innerHTML = html;
  }

  /* ---------------- 내 정보 수정 모달 ---------------- */
  function openInfoModal(mid) {
    var m = memberById(mid);
    if (!m) return;
    var key = communityOfMember(mid);
    var e = effMember(m);
    var photo = photoOf(mid);
    state.editCtx = { id: String(mid), community: key, blob: null, preview: '', basePhoto: photo, origPhone: e.phone || '', origAddr: e.address || '' };
    var html = '<div class="modal-head"><h2>✏️ 내 정보 수정</h2><button class="modal-close" data-close="1" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body">' +
      '<div class="target-box">' + avatarHTML(photo, m.name, 'sm') + '<div class="tb"><div class="nm">' + esc(m.name) + '</div><div class="mt">' + esc([key + ' 공동체', m.district, m.sun].filter(Boolean).join(' · ')) + '</div></div></div>' +
      '<div class="banner small">본인(가정) 정보가 맞는지 확인해 주세요. 수정하신 내용은 담당 목사님 확인 후 모두에게 반영됩니다.</div>' +
      '<div class="pframe" id="miFrame">' + (photo ? '<img src="' + esc(photo) + '" alt="' + esc(m.name) + ' 사진">' : '<span class="pini big" aria-hidden="true">' + esc(initialOf(m.name)) + '</span>') + '</div>' +
      '<p class="psrc" id="miPhotoState">' + (photo ? '지금 사진' : '아직 사진이 없습니다') + '</p>' +
      '<div style="display:flex;justify-content:center;margin-bottom:8px"><button type="button" class="btn-sm" id="miPick">📷 사진 올리기 / 바꾸기</button></div>' +
      '<input type="file" id="miFile" accept="image/*" hidden>' +
      '<div class="field" style="margin-top:6px"><label for="miPhone">연락처 (전화번호)</label>' +
        '<input id="miPhone" type="text" inputmode="text" autocomplete="off" value="' + esc(e.phone || '') + '" placeholder="전화번호를 적어 주세요"></div>' +
      '<div class="field"><label for="miAddr">주소</label>' +
        '<input id="miAddr" type="text" inputmode="text" autocomplete="off" value="' + esc(e.address || '') + '" placeholder="예: 12345 Example St. Cerritos CA"></div>' +
      '<p class="hint">사진은 자동으로 줄여 JPEG 300KB 이하로 저장합니다. 이름·교구·순 변경은 담당 목사님께 알려 주세요.</p>' +
      '<p class="err" id="miErr"></p></div>' +
      '<div class="modal-foot"><button type="button" class="btn ghost" data-close="1">취소</button>' +
      '<button type="button" class="btn primary grow" id="miSubmit">제출하기</button></div>';
    openModal(html);
    $('miPick').addEventListener('click', function () { var f = $('miFile'); try { f.value = ''; } catch (e) {} f.click(); });
    $('miFile').addEventListener('change', function () {
      var file = this.files && this.files[0];
      if (file) onInfoPhotoPicked(file);
    });
    $('miSubmit').addEventListener('click', submitInfoModal);
  }
  async function onInfoPhotoPicked(file) {
    var ctx = state.editCtx; if (!ctx) return;
    var err = $('miErr'), st = $('miPhotoState');
    if (err) err.textContent = '';
    if (st) st.textContent = '사진을 줄이는 중…';
    try {
      var blob = await resizeToJpegUnder(file, 300 * 1024);
      ctx.blob = blob;
      var url = URL.createObjectURL(blob);
      ctx.preview = url;
      var fr = $('miFrame');
      if (fr) fr.innerHTML = '<img src="' + url + '" alt="새 사진 미리보기">';
      if (st) st.textContent = '새 사진 선택됨 · ' + Math.max(1, Math.round(blob.size / 1024)) + 'KB (300KB 이하)';
    } catch (e) {
      if (st) st.textContent = '사진을 불러오지 못했습니다';
      if (err) err.textContent = errText(e);
    }
  }
  async function submitInfoModal() {
    var ctx = state.editCtx; if (!ctx) return;
    var err = $('miErr'), btn = $('miSubmit');
    var phone = ($('miPhone').value || '').trim();
    var addr = ($('miAddr').value || '').trim();
    if (err) err.textContent = '';
    var changed = !!ctx.blob || phone !== ctx.origPhone || addr !== ctx.origAddr;
    if (!changed) { if (err) err.textContent = '바꾸실 내용이 없습니다. 연락처·주소를 고치거나 사진을 올려 주세요.'; return; }
    btn.disabled = true; btn.textContent = '보내는 중…';
    try {
      await Api.submitUpdate({ member_id: ctx.id, community: ctx.community, name: (memberById(ctx.id) || {}).name || '', phone: phone, address: addr, photo_blob: ctx.blob });
      closeModal();
      render();
      toast('정보 수정을 제출했습니다. 담당 목사님 확인 후 반영됩니다.');
    } catch (e) {
      if (err) err.textContent = errText(e);
      btn.disabled = false; btn.textContent = '제출하기';
    }
  }

  /* ---------------- 관리자: 순원 추가 · 수정/이동 · 역할(교구장·순장) · 삭제 ---------------- */
  var ROLE_OPTIONS = ['', '순장', '교구장', '교구장·순장'];
  function allDatalist(kind) {
    var vals = [];
    if (kind === 'district') {
      ['1교구', '2교구', '3교구', '4교구'].forEach(function (d) { vals.push(d); });
      communities().forEach(function (c) { (c.districts || []).forEach(function (d) { if (vals.indexOf(d) < 0) vals.push(d); }); });
    } else {
      ['1순', '2순', '3순', '4순', '5순', '6순'].forEach(function (d) { vals.push(d); });
      communities().forEach(function (c) { (c.suns || []).forEach(function (d) { if (vals.indexOf(d) < 0) vals.push(d); }); });
    }
    return '<datalist id="am-' + kind + 'list">' + vals.map(function (v) { return '<option value="' + esc(v) + '"></option>'; }).join('') + '</datalist>';
  }
  function openAdminMemberModal(opts) {
    opts = opts || {};
    var existing = opts.id ? memberById(opts.id) : null;
    var commKey = existing ? communityOfMember(opts.id) : (opts.community || state.community || ROOMS[0]);
    if (ROOMS.indexOf(commKey) < 0) commKey = ROOMS[0];
    var dist = existing ? (existing.district || '') : (opts.district != null ? opts.district : (state.district !== 'all' ? state.district : ''));
    var sunv = existing ? (existing.sun || '') : (opts.sun != null ? opts.sun : (state.sun !== 'all' ? state.sun : ''));
    var role = existing ? (existing.role || '') : (opts.role || '');
    var photo = existing ? photoOf(existing.id) : '';
    var nm = existing ? existing.name : '';
    state.amCtx = { id: existing ? String(existing.id) : '', blob: null, origPhotoUrl: existing ? (existing.photo_url || '') : '' };
    var title = existing ? '✏️ 순원 수정 · 이동' : (opts.role ? '➕ ' + opts.role + ' 추가' : '➕ 순원 추가');
    var html = '<div class="modal-head"><h2>' + esc(title) + '</h2><button type="button" class="modal-close" data-close="1" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body">' +
      '<div class="banner small">' + (existing ? '이 순원의 정보·소속 공동체·교구·순·역할을 바꿉니다.' : '새 순원(가정)을 명단에 추가합니다. 역할에서 교구장·순장을 바로 지정할 수 있습니다.') + '</div>' +
      '<div class="pframe" id="amFrame">' + (photo ? '<img src="' + esc(photo) + '" alt="사진">' : '<span class="pini big" aria-hidden="true">' + esc(initialOf(nm)) + '</span>') + '</div>' +
      '<p class="psrc" id="amPhotoState">' + (photo ? '지금 사진' : '사진 없음 (이니셜로 표시됩니다)') + '</p>' +
      '<div style="display:flex;justify-content:center;margin-bottom:8px"><button type="button" class="btn-sm" id="amPick">📷 사진 올리기 / 바꾸기</button></div>' +
      '<input type="file" id="amFile" accept="image/*" hidden>' +
      '<div class="row2">' +
        '<div class="field"><label for="amComm">공동체</label><select id="amComm">' +
          ROOMS.map(function (k) { return '<option value="' + esc(k) + '"' + (k === commKey ? ' selected' : '') + '>' + esc(k === '미배정' ? '미배정' : k + ' 공동체') + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label for="amRole">역할</label><select id="amRole">' +
          ROLE_OPTIONS.map(function (r) { return '<option value="' + esc(r) + '"' + (r === role ? ' selected' : '') + '>' + esc(r || '일반 순원') + '</option>'; }).join('') + '</select></div>' +
      '</div>' +
      '<div class="row2">' +
        '<div class="field"><label for="amDist">교구</label><input id="amDist" type="text" list="am-districtlist" autocomplete="off" value="' + esc(dist) + '" placeholder="예: 1교구 (미배정은 비워 둠)"></div>' +
        '<div class="field"><label for="amSun">순</label><input id="amSun" type="text" list="am-sunlist" autocomplete="off" value="' + esc(sunv) + '" placeholder="예: 1순 (미배정은 비워 둠)"></div>' +
      '</div>' + allDatalist('district') + allDatalist('sun') +
      '<div class="field"><label for="amName">이름 (가정) <span class="req">필수</span></label><input id="amName" type="text" autocomplete="off" value="' + esc(nm) + '" placeholder="예: 홍길동 / 홍김순"></div>' +
      '<div class="row2">' +
        '<div class="field"><label for="amPhone">연락처</label><input id="amPhone" type="text" inputmode="text" autocomplete="off" value="' + esc(existing ? (existing.phone || '') : '') + '" placeholder="예: 지역번호-국번-번호"></div>' +
        '<div class="field"><label for="amJikbun">직분</label><input id="amJikbun" type="text" autocomplete="off" value="' + esc(existing ? (existing.jikbun || '') : '') + '" placeholder="예: 장로 · 권사 · 집사"></div>' +
      '</div>' +
      '<div class="field"><label for="amAddr">주소</label><input id="amAddr" type="text" autocomplete="off" value="' + esc(existing ? (existing.address || '') : '') + '" placeholder="주소 (선택)"></div>' +
      '<div class="field"><label for="amNote">메모 (선택)</label><input id="amNote" type="text" autocomplete="off" value="' + esc(existing ? (existing.note || '') : '') + '" placeholder="예: 둘째 연락처 · 환우 · 양로병원"></div>' +
      '<p class="hint">공동체를 ‘미배정’으로 고르면 교구·순은 자동으로 비워집니다. 미배정에서 믿음·소망·사랑·생명으로 옮길 때는 교구·순을 적어 주세요.</p>' +
      '<p class="err" id="amErr"></p></div>' +
      '<div class="modal-foot"><button type="button" class="btn ghost" data-close="1">취소</button>' +
      '<button type="button" class="btn primary grow" id="amSave">' + (existing ? '저장하기' : '추가하기') + '</button></div>';
    openModal(html);
    $('amPick').addEventListener('click', function () { var f = $('amFile'); try { f.value = ''; } catch (e) {} f.click(); });
    $('amFile').addEventListener('change', function () {
      var file = this.files && this.files[0]; if (!file) return;
      var ctx = state.amCtx;
      (async function () {
        var st = $('amPhotoState'), err = $('amErr');
        try {
          st.textContent = '사진을 줄이는 중…';
          var blob = await resizeToJpegUnder(file, 300 * 1024);
          ctx.blob = blob;
          var url = URL.createObjectURL(blob);
          $('amFrame').innerHTML = '<img src="' + url + '" alt="새 사진 미리보기">';
          st.textContent = '새 사진 선택됨 · ' + Math.max(1, Math.round(blob.size / 1024)) + 'KB';
        } catch (e) { st.textContent = ''; if (err) err.textContent = errText(e); }
      })();
    });
    $('amComm').addEventListener('change', function () {
      if (this.value === '미배정') { $('amDist').value = ''; $('amSun').value = ''; }
    });
    $('amSave').addEventListener('click', saveAdminMemberModal);
  }
  async function saveAdminMemberModal() {
    var ctx = state.amCtx; if (!ctx) return;
    var err = $('amErr'), btn = $('amSave');
    var name = ($('amName').value || '').trim();
    var comm = $('amComm').value;
    var role = $('amRole').value;
    var dist = ($('amDist').value || '').trim();
    var sunv = ($('amSun').value || '').trim();
    if (!name) { err.textContent = '이름(가정)을 적어 주세요.'; return; }
    if (comm === '미배정') { dist = ''; sunv = ''; }
    err.textContent = ''; btn.disabled = true; btn.textContent = '저장 중…';
    var o = {
      id: ctx.id || null, community: comm, district: dist, sun: sunv, name: name,
      phone: ($('amPhone').value || '').trim(), address: ($('amAddr').value || '').trim(),
      role: role, jikbun: ($('amJikbun').value || '').trim(), note: ($('amNote').value || '').trim(),
      photo_url: ctx.origPhotoUrl || '', photo_blob: ctx.blob
    };
    try {
      await Api.adminSaveMember(o);
      closeModal();
      if (ROOMS.indexOf(comm) >= 0 && comm !== '미배정') state.community = comm;
      render();
      toast(ctx.id ? '순원 정보를 저장했습니다.' : '순원을 추가했습니다.');
    } catch (e) {
      err.textContent = errText(e);
      btn.disabled = false; btn.textContent = ctx.id ? '저장하기' : '추가하기';
    }
  }
  function openConfirmModal(title, message, okLabel, onOk) {
    var html = '<div class="modal-head"><h2>' + esc(title) + '</h2><button type="button" class="modal-close" data-close="1" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body"><div class="banner warn">' + message + '</div></div>' +
      '<div class="modal-foot"><button type="button" class="btn ghost" data-close="1">취소</button>' +
      '<button type="button" class="btn danger grow" id="cfOk">' + esc(okLabel || '삭제') + '</button></div>';
    openModal(html);
    $('cfOk').addEventListener('click', async function () {
      var b = this; b.disabled = true; b.textContent = '처리 중…';
      try { await onOk(); } catch (e) { b.disabled = false; b.textContent = okLabel || '삭제'; toast(errText(e), true); }
    });
  }
  function openDeleteMemberModal(mid) {
    var m = memberById(mid); if (!m) return;
    var key = communityOfMember(mid);
    var nm = esc(m.name);
    var where = esc([key === '미배정' ? '미배정' : key + ' 공동체', m.district, m.sun].filter(Boolean).join(' · '));
    openConfirmModal('🗑 순원 삭제', '<b>' + nm + '</b> 님(' + where + ')을 명단에서 삭제할까요?<br><span class="tiny">삭제하면 이 공동체의 순원 목록과 순장·교구장 카드에서 바로 사라집니다. 실수로 지웠다면 SQL/기기 저장을 되돌려야 합니다.</span>', '삭제', async function () {
      await Api.adminDeleteMember(mid);
      closeModal();
      render();
      toast('순원을 삭제했습니다.');
    });
  }

  /* ---------------- 목사님께 (비공개 메시지) ---------------- */
  function datalistHTML() {
    return '<datalist id="memNames">' + allMembers().map(function (m) { return '<option value="' + esc(m.name) + '"></option>'; }).join('') + '</datalist>';
  }
  function matchByName(name) {
    var q = String(name || '').trim();
    if (!q) return null;
    var hit = null;
    allMembers().forEach(function (m) { if (!hit && m.name === q) hit = m; });
    return hit;
  }
  function renderMessageTab() {
    var p = $('panel');
    var mm = mineDB().messages || [];
    var html = '<section class="card">' +
      '<h2 class="sec-title">💌 담당 목사님께</h2>' +
      '<p class="sec-sub">기도제목, 상담, 전하고 싶은 말씀을 담당 목사님께만 비공개로 보냅니다.</p>' +
      '<div class="banner priv" style="margin-top:12px">🔒 보내신 메시지는 담당 목사님만 볼 수 있습니다. 다른 순원에게는 보이지 않습니다.</div>' +
      '<form id="pmForm" autocomplete="off">' +
        '<div class="field"><label for="pmName">이름 (선택)</label>' +
          '<input id="pmName" type="text" list="memNames" autocomplete="off" placeholder="명단에서 고르거나 직접 적어 주세요">' +
          datalistHTML() +
          '<p class="hint" id="pmMatch">이름을 고르면 공동체·연락처가 자동으로 채워집니다.</p></div>' +
        '<div class="field"><label for="pmCommunity">공동체 (선택)</label>' +
          '<select id="pmCommunity"><option value="">선택 안 함</option>' +
            ROOMS.map(function (k) { return '<option value="' + esc(k) + '">' + esc(k + ' 공동체') + '</option>'; }).join('') +
          '</select></div>' +
        '<div class="field"><label for="pmPhone">연락처 (선택)</label>' +
          '<input id="pmPhone" type="text" inputmode="text" autocomplete="off" placeholder="연락받으실 전화번호"></div>' +
        '<label class="chk-line"><input type="checkbox" id="pmAnon"> 익명으로 보내기 (이름을 밝히지 않습니다)</label>' +
        '<div class="field"><label for="pmBody">보내실 메시지</label>' +
          '<textarea id="pmBody" placeholder="담당 목사님께 드리고 싶은 말씀을 적어 주세요."></textarea></div>' +
        '<p class="err" id="pmErr"></p>' +
        '<button type="submit" class="btn primary wide" id="pmSubmit">💌 담당 목사님께 보내기</button>' +
      '</form></section>';
    if (mm.length) {
      html += '<section class="card"><h2 class="sec-title" style="font-size:16px">이 기기에서 보낸 메시지</h2>' +
        '<p class="sec-sub">보내신 내용은 담당 목사님만 봅니다. 아래는 이 기기에 남는 발송 기록입니다.</p><ul class="res-list">' +
        mm.map(function (r) {
          return '<li class="res-item"><div class="rt"><b>' + esc(r.name || '익명') + (r.anon ? ' (익명)' : '') + '</b><span>' + esc(r.community ? r.community + ' 공동체 · ' : '') + esc(fmtWhen(r.at)) + '</span></div></li>';
        }).join('') + '</ul></section>';
    }
    p.innerHTML = html;
    state.pmMatched = null;
    var nameEl = $('pmName');
    if (nameEl) nameEl.addEventListener('input', function () {
      var mm2 = matchByName(this.value);
      state.pmMatched = mm2;
      var note = $('pmMatch');
      if (!mm2) { if (note) note.textContent = '이름을 고르면 공동체·연락처가 자동으로 채워집니다.'; return; }
      if ($('pmCommunity').value === '') $('pmCommunity').value = mm2.community;
      if (!$('pmPhone').value.trim() && (mm2.phone || '')) $('pmPhone').value = mm2.phone;
      if (note) note.textContent = mm2.community + ' 공동체 · ' + [mm2.district, mm2.sun].filter(Boolean).join(' ') + ' (' + mm2.name + ')';
    });
  }
  async function submitMessageForm() {
    var err = $('pmErr'), btn = $('pmSubmit');
    var name = ($('pmName').value || '').trim();
    var anon = $('pmAnon').checked;
    var community = $('pmCommunity').value;
    var phone = ($('pmPhone').value || '').trim();
    var body = ($('pmBody').value || '').trim();
    if (!anon && !name) { err.textContent = '이름을 적어 주시거나 ‘익명으로 보내기’를 골라 주세요.'; return; }
    if (!body) { err.textContent = '보내실 메시지를 적어 주세요.'; return; }
    err.textContent = '';
    btn.disabled = true; btn.textContent = '보내는 중…';
    var match = state.pmMatched || matchByName(name);
    try {
      await Api.submitMessage({
        member_id: anon ? '' : (match ? match.id : ''), name: name, community: (match ? match.community : community) || '', phone: phone,
        anonymous: anon, body: body
      });
      mineAdd('messages', { at: new Date().toISOString(), name: anon ? '익명' : name, anon: anon, community: match ? match.community : community });
      renderMessageTab();
      toast('담당 목사님께 보냈습니다. 목사님만 볼 수 있습니다.');
    } catch (e) {
      err.textContent = errText(e);
      btn.disabled = false; btn.textContent = '💌 담당 목사님께 보내기';
    }
  }

  /* ---------------- 심방 신청 ---------------- */
  function renderVisitTab() {
    var p = $('panel');
    var mv = mineDB().visits || [];
    var html = '<section class="card">' +
      '<h2 class="sec-title">🙏 심방 신청</h2>' +
      '<p class="sec-sub">가정심방·환우심방 등을 신청하시면 담당 목사님이 확인 후 연락드립니다.</p>' +
      '<div class="banner" style="margin-top:12px">신청하신 내용은 담당 목사님만 볼 수 있습니다.</div>' +
      '<form id="vrForm" autocomplete="off">' +
        '<div class="field"><label for="vrName">신청자 이름</label>' +
          '<input id="vrName" type="text" list="memNames" autocomplete="off" placeholder="명단에서 고르거나 직접 적어 주세요">' + datalistHTML() +
          '<p class="hint" id="vrMatch">이름을 고르면 공동체·연락처·주소가 자동으로 채워집니다.</p></div>' +
        '<div class="field"><label for="vrCommunity">공동체</label>' +
          '<select id="vrCommunity"><option value="">선택 안 함</option>' +
            ROOMS.map(function (k) { return '<option value="' + esc(k) + '">' + esc(k + ' 공동체') + '</option>'; }).join('') +
          '</select></div>' +
        '<div class="field"><label>심방 종류</label><div class="pick-grid" id="vrTypes" role="group" aria-label="심방 종류">' +
          VTYPES.map(function (t, i) { return '<button type="button" class="pick' + (i === 0 ? ' on' : '') + '" data-vtype="' + esc(t) + '" aria-pressed="' + (i === 0) + '">' + esc(t) + '</button>'; }).join('') +
        '</div></div>' +
        '<div class="row2">' +
          '<div class="field"><label for="vrDate">희망 날짜</label><input id="vrDate" type="date" min="' + todayISO() + '"></div>' +
          '<div class="field"><label for="vrTime">희망 시간</label><select id="vrTime">' +
            VTIMES.map(function (t) { return '<option value="' + esc(t) + '">' + esc(t) + '</option>'; }).join('') +
          '</select></div>' +
        '</div>' +
        '<div class="field"><label for="vrAddr">심방 받으실 주소</label>' +
          '<input id="vrAddr" type="text" inputmode="text" autocomplete="off" placeholder="주소를 적어 주세요"></div>' +
        '<div class="field"><label for="vrPhone">연락처</label>' +
          '<input id="vrPhone" type="text" inputmode="text" autocomplete="off" placeholder="연락받으실 전화번호"></div>' +
        '<div class="field"><label for="vrNote">기도제목 · 전하실 말씀</label>' +
          '<textarea id="vrNote" placeholder="기도가 필요한 일이나 전하실 내용을 적어 주세요."></textarea></div>' +
        '<p class="err" id="vrErr"></p>' +
        '<button type="submit" class="btn primary wide" id="vrSubmit">🙏 심방 신청하기</button>' +
      '</form></section>';
    if (mv.length) {
      html += '<section class="card"><h2 class="sec-title" style="font-size:16px">이 기기에서 보낸 심방 신청</h2><ul class="res-list">' +
        mv.map(function (r) {
          return '<li class="res-item"><div class="rt"><b>' + esc(r.vtype || '심방') + (r.name ? ' · ' + esc(r.name) : '') + '</b><span>' + esc([r.date ? fmtDate(r.date) : '', r.time || ''].filter(Boolean).join(' ') || '') + ' · ' + esc(fmtWhen(r.at)) + '</span></div></li>';
        }).join('') + '</ul></section>';
    }
    p.innerHTML = html;
    state.vrMatched = null;
    state.vtype = VTYPES[0];
    var nameEl = $('vrName');
    if (nameEl) nameEl.addEventListener('input', function () {
      var mm = matchByName(this.value);
      state.vrMatched = mm;
      var note = $('vrMatch');
      if (!mm) { if (note) note.textContent = '이름을 고르면 공동체·연락처·주소가 자동으로 채워집니다.'; return; }
      if ($('vrCommunity').value === '') $('vrCommunity').value = mm.community;
      if (!$('vrPhone').value.trim() && mm.phone) $('vrPhone').value = mm.phone;
      if (!$('vrAddr').value.trim() && mm.address) $('vrAddr').value = mm.address;
      if (note) note.textContent = mm.community + ' 공동체 · ' + [mm.district, mm.sun].filter(Boolean).join(' ') + ' (' + mm.name + ')';
    });
    var tg = $('vrTypes');
    if (tg) tg.addEventListener('click', function (e) {
      var b = e.target.closest('.pick'); if (!b) return;
      state.vtype = b.dataset.vtype;
      Array.prototype.forEach.call(tg.children, function (x) {
        var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    });
  }
  async function submitVisitForm() {
    var err = $('vrErr'), btn = $('vrSubmit');
    var name = ($('vrName').value || '').trim();
    var community = $('vrCommunity').value;
    var date = ($('vrDate').value || '').trim();
    var time = $('vrTime').value;
    var addr = ($('vrAddr').value || '').trim();
    var phone = ($('vrPhone').value || '').trim();
    var note = ($('vrNote').value || '').trim();
    if (!name) { err.textContent = '신청자 이름을 적어 주세요.'; return; }
    if (!(addr || phone || note)) { err.textContent = '연락처·주소·기도제목 중 하나는 적어 주세요.'; return; }
    err.textContent = '';
    btn.disabled = true; btn.textContent = '보내는 중…';
    var match = state.vrMatched || matchByName(name);
    try {
      await Api.submitVisitation({
        member_id: match ? match.id : '', name: name, community: (match ? match.community : community) || '',
        vtype: state.vtype, preferred_date: date, preferred_time: time, address: addr, phone: phone, note: note
      });
      mineAdd('visits', { at: new Date().toISOString(), name: name, vtype: state.vtype, date: date, time: time });
      renderVisitTab();
      toast('심방 신청을 보냈습니다. 담당 목사님이 확인 후 연락드립니다.');
    } catch (e) {
      err.textContent = errText(e);
      btn.disabled = false; btn.textContent = '🙏 심방 신청하기';
    }
  }

  /* ---------------- 말씀 · 주보 ---------------- */
  function resDefaults() { return (state.data && state.data.resources) || {}; }
  function linkOf(slot) {
    var def = (resDefaults().links || {})[slot] || { label: LINK_SLOTS.filter(function (x) { return x.k === slot; })[0] ? LINK_SLOTS.filter(function (x) { return x.k === slot; })[0].label : '', url: '' };
    var ov = null;
    (state.resources || []).forEach(function (r) {
      if (r.kind === 'link' && r.note === slot && (!ov || Number(r.id) >= Number(ov.id || 0))) ov = r;
    });
    if (ov) return { label: ov.title || def.label, url: ov.url || def.url };
    return { label: def.label || '', url: def.url || '' };
  }
  function itemsOf(kind) {
    var defKey = kind === 'bulletin' ? 'bulletins' : kind === 'homeworship' ? 'homeworship' : kind === 'sermon' ? 'sermons' : 'guides';
    var defs = resDefaults()[defKey] || [];
    var out = defs.map(function (d) {
      return { title: d.title || '', date: d.date || '', url: d.url || '', post_url: d.post_url || '', youtube_url: d.youtube_url || '', scripture: d.scripture || '', note: d.note || '' };
    });
    (state.resources || []).forEach(function (r) {
      if (r.kind !== kind) return;
      out.push({ id: r.id, title: r.title || '', date: r.preached_on || '', url: r.url || '', post_url: r.post_url || '', youtube_url: r.youtube_url || '', scripture: r.scripture || '', note: r.note || '' });
    });
    out.sort(function (a, b) { return String(b.date || '').localeCompare(String(a.date || '')); });
    return out;
  }
  function resItemHTML(it, kind) {
    var acts = '';
    if (safeUrl(it.post_url)) acts += '<a class="btn-sm" href="' + esc(it.post_url) + '" target="_blank" rel="noopener">글 보기</a>';
    if (kind === 'sermon' && ytId(it.youtube_url)) acts += '<a class="btn-sm primary" href="https://www.youtube.com/watch?v=' + esc(ytId(it.youtube_url)) + '" target="_blank" rel="noopener">▶ 설교 보기</a>';
    if (safeUrl(it.url)) acts += '<a class="btn-sm primary" href="' + esc(it.url) + '" target="_blank" rel="noopener">PDF 보기</a>';
    var sub = [it.date ? fmtDate(it.date) : '', it.scripture || ''].filter(Boolean).join(' · ');
    return '<li class="res-item"><div class="rt"><b>' + esc(it.title || '(제목 없음)') + '</b>' + (sub ? '<span>' + esc(sub) + '</span>' : '') + '</div>' +
      '<div class="res-actions">' + acts + '</div></li>';
  }
  function renderWordTab() {
    var p = $('panel');
    var hear = (state.data && state.data.hearing) || '';
    var linkB = linkOf('bulletin'), linkH = linkOf('homeworship'), linkS = linkOf('sermon'), linkC = linkOf('channel'), linkG = linkOf('guide');
    var bulletins = itemsOf('bulletin'), hw = itemsOf('homeworship'), sermons = itemsOf('sermon'), guides = itemsOf('guide');
    var top = null;
    for (var i = 0; i < sermons.length; i++) { if (ytId(sermons[i].youtube_url)) { top = sermons[i]; break; } }
    var html = '';

    /* 1. 주보 */
    html += '<section class="res-card" id="sec-bulletin">' +
      '<div class="res-head"><span class="res-ic">📄</span><div><h2>교회 주보</h2><p class="res-sub">주일 주보를 PDF로 바로 보실 수 있습니다</p></div></div>' +
      (safeUrl(linkB.url) ? '<a class="res-link" href="' + esc(linkB.url) + '" target="_blank" rel="noopener"><span>📄 ' + esc(linkB.label || '주보 게시판') + '</span><span>→</span></a>' : '') +
      (bulletins.length ? '<ul class="res-list">' + bulletins.map(function (it) { return resItemHTML(it, 'bulletin'); }).join('') + '</ul>' : '<p class="res-hint">아직 올라온 주보가 없습니다.</p>') +
      '</section>';

    /* 2. 가정예배 순서지 */
    html += '<section class="res-card" id="sec-homeworship">' +
      '<div class="res-head"><span class="res-ic">🏠</span><div><h2>가정예배 순서지</h2><p class="res-sub">가정에서 드리는 예배 순서지</p></div></div>' +
      (safeUrl(linkH.url) ? '<a class="res-link" href="' + esc(linkH.url) + '" target="_blank" rel="noopener"><span>🏠 ' + esc(linkH.label || '가정예배 순서지') + ' 열기</span><span>→</span></a>' : '') +
      '<p class="res-hint">매주 가정예배 순서지가 교회 홈페이지 이 페이지에 올라옵니다. 담당 목사님이 이번 주 순서지 링크를 아래에 더하실 수 있습니다.</p>' +
      (hw.length ? '<ul class="res-list">' + hw.map(function (it) { return resItemHTML(it, 'homeworship'); }).join('') + '</ul>' : '') +
      '</section>';

    /* 3. 주일 담임목사님 설교 */
    html += '<section class="res-card" id="sec-sermon">' +
      '<div class="res-head"><span class="res-ic">🎬</span><div><h2>주일 담임목사님 설교</h2><p class="res-sub">세리토스장로교회 주일예배 설교</p></div></div>';
    if (top) {
      var vid = ytId(top.youtube_url);
      html += '<div class="player"><iframe src="https://www.youtube.com/embed/' + esc(vid) + '?rel=0" title="' + esc(top.title || '주일 설교') + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe></div>' +
        '<div class="yt-title">' + esc(top.title || '') + '</div>' +
        '<div class="yt-meta">' + esc([top.date ? fmtDate(top.date) : '', top.scripture || ''].filter(Boolean).join(' · ')) + '</div>';
    } else {
      html += '<p class="res-hint">아직 등록된 설교 영상이 없습니다. 담당 목사님이 관리자 화면에서 유튜브 주소를 등록하시면 여기에 바로 재생됩니다.</p>';
    }
    html += '<div class="res-links-row">' +
      (safeUrl(linkC.url) ? '<a href="' + esc(linkC.url) + '" target="_blank" rel="noopener">▶ 유튜브 채널</a>' : '') +
      (safeUrl(linkS.url) ? '<a href="' + esc(linkS.url) + '" target="_blank" rel="noopener">📖 설교 게시판</a>' : '') +
      '</div>';
    if (sermons.length) html += '<ul class="res-list">' + sermons.map(function (it) { return resItemHTML(it, 'sermon'); }).join('') + '</ul>';
    html += '</section>';

    /* 4. 순모임 교재 (순장·순원 도우미) */
    html += '<section class="res-card" id="sec-guide">' +
      '<div class="res-head"><span class="res-ic">🗣️</span><div><h2>순모임 교재</h2><p class="res-sub">이번 달 순모임 교재</p></div></div>' +
      (safeUrl(linkG.url) ? '<a class="res-link" href="' + esc(linkG.url) + '" target="_blank" rel="noopener"><span>🗣️ ' + esc(linkG.label || '순모임 교재 게시판') + ' 열기</span><span>→</span></a>' : '') +
      (guides.length ? '<ul class="res-list">' + guides.map(function (it) { return resItemHTML(it, 'guide'); }).join('') + '</ul>' : '') +
      '</section>';

    p.innerHTML = html;
  }

  /* ---------------- 순장 보고서 ---------------- */
  function defaultLeaderSlot(comms) {
    var c0 = comms[0] || ROOMS[0];
    var slots = slotsOfCommunity(c0);
    return { community: c0, district: slots[0] ? slots[0].district : '', sun: slots[0] ? slots[0].sun : '' };
  }
  function renderLeaderTab() {
    var p = $('panel');
    if (!state.leaderVerified) { renderLeaderGate(); return; }
    var scope = state.leaderScope || '';
    var comms = scope ? [scope] : ROOMS.slice();
    if (!state.lrSlot || comms.indexOf(state.lrSlot.community) < 0) state.lrSlot = defaultLeaderSlot(comms);
    var slot = state.lrSlot;
    var ds = districtsOf(slot.community);
    if (ds.indexOf(slot.district) < 0) slot.district = ds[0] || '';
    var suns = sunsFor(slot.community, slot.district);
    if (suns.indexOf(slot.sun) < 0) slot.sun = suns[0] || '';
    var ld = leaderFor(slot.community, slot.district, slot.sun);
    var mem = membersInSlot(slot.community, slot.district, slot.sun);

    var html = '<section class="card">' +
      '<div class="banner ok">✅ 순장 인증 완료' + (scope ? ' · ' + esc(scope) + ' 공동체 순장님' : '') +
        ' <button type="button" class="btn-sm" data-act="leader-logout" style="margin-left:6px">인증 해제</button></div>' +
      '<h2 class="sec-title">📝 온라인 순모임 보고서</h2>' +
      '<p class="sec-sub">이번 주 순모임을 마치고 아래에 기록해 제출해 주세요. 담당 목사님께 전달됩니다.</p>' +
      '<form id="lrForm" autocomplete="off" style="margin-top:12px">' +
        '<div class="row2">' +
          '<div class="field"><label for="lrComm">공동체</label><select id="lrComm"' + (scope ? ' disabled' : '') + '>' +
            comms.map(function (k) { return '<option value="' + esc(k) + '"' + (k === slot.community ? ' selected' : '') + '>' + esc(k + ' 공동체') + '</option>'; }).join('') +
          '</select></div>' +
          '<div class="field"><label for="lrDist">교구</label><select id="lrDist">' +
            ds.map(function (d) { return '<option value="' + esc(d) + '"' + (d === slot.district ? ' selected' : '') + '>' + esc(d) + '</option>'; }).join('') +
          '</select></div>' +
        '</div>' +
        '<div class="row2">' +
          '<div class="field"><label for="lrSun">순</label><select id="lrSun">' +
            suns.map(function (s) { return '<option value="' + esc(s) + '"' + (s === slot.sun ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') +
          '</select></div>' +
          '<div class="field"><label for="lrDate">모임 날짜</label><input id="lrDate" type="date" value="' + todayISO() + '"></div>' +
        '</div>' +
        '<div class="field"><label for="lrLeaderName">순장 이름</label>' +
          '<input id="lrLeaderName" type="text" autocomplete="off" value="' + esc(ld ? ld.name : '') + '" placeholder="순장 이름"></div>' +
        '<div class="field"><label>출석한 순원을 눌러 주세요</label>' +
          '<div class="att-tools"><button type="button" class="btn-sm" data-act="lr-all" data-v="all">전체 선택</button>' +
          '<button type="button" class="btn-sm" data-act="lr-all" data-v="none">전체 해제</button>' +
          '<span class="att-count" id="lrCount">참석 0명 / ' + mem.length + '가정</span></div>' +
          '<div class="chk-list" id="lrAtt">' +
            (mem.length ? mem.map(function (m) {
              return '<label class="chk-item" data-mid="' + esc(m.id) + '"><input type="checkbox" class="lr-chk" value="' + esc(m.id) + '" data-name="' + esc(m.name) + '">' +
                avatarHTML(photoOf(m.id), m.name, 'xs') + '<span class="cn">' + esc(m.name) + '</span></label>';
            }).join('') : '<div class="hint">이 순에 등록된 순원이 없습니다.</div>') +
          '</div></div>' +
        '<div class="field"><label for="lrAbsent">결석 · 환우 · 특이사항</label>' +
          '<textarea id="lrAbsent" placeholder="결석한 순원, 환우, 그 밖에 알려 주실 일을 적어 주세요."></textarea></div>' +
        '<div class="field"><label for="lrPrayer">순원 기도제목</label>' +
          '<textarea id="lrPrayer" placeholder="순원들의 기도제목을 적어 주세요."></textarea></div>' +
        '<div class="field"><label for="lrMemo">담당 목사님께 드리는 메모</label>' +
          '<textarea id="lrMemo" placeholder="담당 목사님께 드리고 싶은 말씀을 적어 주세요."></textarea></div>' +
        '<p class="err" id="lrErr"></p>' +
        '<button type="submit" class="btn primary wide" id="lrSubmit">📝 순모임 보고서 제출하기</button>' +
      '</form></section>';
    var mr = mineDB().reports || [];
    if (mr.length) {
      html += '<section class="card"><h2 class="sec-title" style="font-size:16px">이 기기에서 제출한 순모임 보고서</h2><ul class="res-list">' +
        mr.map(function (r) {
          return '<li class="res-item"><div class="rt"><b>' + esc([r.community + ' 공동체', r.district, r.sun].filter(Boolean).join(' · ')) + '</b><span>' + esc([r.date ? fmtDate(r.date) : '', '참석 ' + (r.count || 0) + '명'].join(' · ')) + ' · ' + esc(fmtWhen(r.at)) + '</span></div></li>';
        }).join('') + '</ul></section>';
    }
    p.innerHTML = html;
    var att = $('lrAtt');
    if (att) att.addEventListener('change', function (e) {
      var cb = e.target.closest('.lr-chk'); if (!cb) return;
      var lab = cb.closest('.chk-item'); if (lab) lab.classList.toggle('on', cb.checked);
      updateLrCount();
    });
    ['lrComm', 'lrDist', 'lrSun'].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.addEventListener('change', function () {
        var s = state.lrSlot || { community: ROOMS[0], district: '', sun: '' };
        if (id === 'lrComm') { s.community = el.value; s.district = ''; s.sun = ''; }
        if (id === 'lrDist') { s.district = el.value; s.sun = ''; }
        if (id === 'lrSun') { s.sun = el.value; }
        state.lrSlot = s;
        renderLeaderTab();
      });
    });
  }
  function updateLrCount() {
    var att = $('lrAtt'); if (!att) return;
    var n = att.querySelectorAll('.lr-chk:checked').length;
    var total = att.querySelectorAll('.lr-chk').length;
    var el = $('lrCount');
    if (el) el.textContent = '참석 ' + n + '명 / ' + total + '가정';
  }
  function renderLeaderGate() {
    var p = $('panel');
    var configured = Object.keys(state.leaderConfig || {}).some(function (k) { return state.leaderConfig[k]; });
    var html = '<section class="card gate">' +
      '<div class="gate-ic" aria-hidden="true">🔐</div>' +
      '<h2>순장님 전용 · 온라인 순모임 보고서</h2>' +
      '<p class="gate-sub">순장 인증 코드를 입력하시면 순모임 보고서를 쓸 수 있습니다.</p>' +
      (configured
        ? '<div class="banner small" style="margin-top:12px">순장 인증 코드는 담당 목사님께 받으시기 바랍니다.</div>'
        : '<div class="banner warn small" style="margin-top:12px">아직 순장 인증 코드가 설정되지 않았습니다.<br>담당 목사님이 <b>[관리자 → 순장·코드·승인]</b>에서 코드를 설정하면 바로 사용할 수 있습니다.</div>') +
      '<form id="lgForm" class="code-form" autocomplete="off">' +
        '<input id="lgCode" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="12" placeholder="순장 인증 코드" aria-label="순장 인증 코드" autocomplete="off">' +
        '<button type="submit" class="btn primary" id="lgSubmit">인증</button>' +
      '</form>' +
      '<p class="err" id="lgErr" role="status" aria-live="polite"></p>' +
      '</section>';
    p.innerHTML = html;
  }
  async function submitLeaderCode() {
    var err = $('lgErr'), btn = $('lgSubmit');
    var code = ($('lgCode').value || '').trim();
    if (!code) { err.textContent = '순장 인증 코드를 입력해 주세요.'; return; }
    err.textContent = ''; btn.disabled = true; btn.textContent = '확인 중…';
    try {
      var r = await Api.leaderVerify(code);
      state.leaderVerified = true; state.leaderScope = r.scope || ''; state.leaderCode = code;
      state.lrSlot = null;
      render();
      toast('순장 인증이 되었습니다. 순모임 보고서를 쓰실 수 있습니다.');
    } catch (e) {
      err.textContent = errText(e);
      btn.disabled = false; btn.textContent = '인증';
    }
  }
  async function submitReportForm() {
    var err = $('lrErr'), btn = $('lrSubmit');
    var slot = state.lrSlot; if (!slot) return;
    var date = ($('lrDate').value || '').trim();
    var leaderName = ($('lrLeaderName').value || '').trim();
    var attendees = [], list = [];
    document.querySelectorAll('#lrAtt .lr-chk:checked').forEach(function (cb) { attendees.push(cb.dataset.name); });
    if (!date) { err.textContent = '모임 날짜를 골라 주세요.'; return; }
    if (!leaderName) { err.textContent = '순장 이름을 적어 주세요.'; return; }
    err.textContent = ''; btn.disabled = true; btn.textContent = '보내는 중…';
    var ld = leaderFor(slot.community, slot.district, slot.sun);
    try {
      await Api.submitReport({
        community: slot.community, district: slot.district, sun: slot.sun, leader_name: leaderName,
        leader_member_id: ld ? ld.memberId : '', meeting_date: date, attendees: attendees,
        absentees: ($('lrAbsent').value || '').trim(), notes: ($('lrMemo').value || '').trim(), prayer: ($('lrPrayer').value || '').trim(),
        pastor_memo: ''
      });
      mineAdd('reports', { at: new Date().toISOString(), community: slot.community, district: slot.district, sun: slot.sun, date: date, count: attendees.length });
      renderLeaderTab();
      toast('순모임 보고서를 제출했습니다. 담당 목사님께 전달됩니다.');
    } catch (e) {
      err.textContent = errText(e);
      btn.disabled = false; btn.textContent = '📝 순모임 보고서 제출하기';
    }
  }

  /* ---------------- 담당 목사님(관리자) ---------------- */
  function renderMsgInbox() {
    var p = $('panel');
    var f = state.msgFilter;
    var list = (state.messages || []).slice().sort(function (a, b) {
      if ((a.status === 'new') !== (b.status === 'new')) return a.status === 'new' ? -1 : 1;
      return String(b.created_at || '').localeCompare(String(a.created_at || '')) || Number(b.id || 0) - Number(a.id || 0);
    });
    var counts = { all: list.length, new: 0, read: 0, done: 0 };
    list.forEach(function (m) { counts[m.status] = (counts[m.status] || 0) + 1; });
    var shown = list.filter(function (m) { return f === 'all' || m.status === f; });

    var html = '<div class="toolbar"><div class="fchips" role="group" aria-label="메시지 상태">' +
      '<button class="fchip' + (f === 'all' ? ' on' : '') + '" data-act="msg-filter" data-v="all">전체<span class="c">' + counts.all + '</span></button>' +
      '<button class="fchip' + (f === 'new' ? ' on' : '') + '" data-act="msg-filter" data-v="new">새 메시지<span class="c">' + (counts.new || 0) + '</span></button>' +
      '<button class="fchip' + (f === 'read' ? ' on' : '') + '" data-act="msg-filter" data-v="read">읽음<span class="c">' + (counts.read || 0) + '</span></button>' +
      '<button class="fchip' + (f === 'done' ? ' on' : '') + '" data-act="msg-filter" data-v="done">처리 완료<span class="c">' + (counts.done || 0) + '</span></button>' +
      '</div></div>' +
      '<div class="banner priv small">🔒 순원이 담당 목사님께만 보낸 비공개 메시지입니다. 다른 순원에게는 보이지 않습니다.</div>';

    if (!shown.length) {
      html += '<div class="empty">' + (counts.all ? '이 상태의 메시지가 없습니다.' : '아직 도착한 비공개 메시지가 없습니다.') + '</div>';
    } else {
      shown.forEach(function (m) {
        var nm = m.anonymous ? '익명' : (m.member_name || '이름 없음');
        var tel = m.phone ? telHref(m.phone) : '';
        html += '<article class="acard st-' + esc(m.status) + '" data-mid="' + esc(m.id) + '">' +
          '<div class="acard-top"><span class="aname">' + esc(nm) + '</span>' +
            (m.anonymous ? '<span class="chip read">익명</span>' : '') +
            '<span class="chip ' + esc(m.status) + '">' + esc(MSG_ST[m.status] || m.status) + '</span>' +
            (m.community ? '<span class="chip dist">' + esc(m.community + ' 공동체') + '</span>' : '') +
            '<span class="ameta">' + esc(fmtWhen(m.created_at)) + '</span>' +
          '</div>' +
          (m.phone ? '<div class="akv"><span class="lab">연락처</span><b>' + esc(m.phone) + '</b>' +
            (tel ? '<a class="btn-sm tel" href="' + esc(tel) + '">📞 전화</a>' : '') +
            (tel ? '<a class="btn-sm sms" href="' + esc(smsHref(m.phone, pastorSmsBody(m.community))) + '">💬 문자</a>' : '') + '</div>' : '') +
          '<div class="abody">' + esc(m.body) + '</div>' +
          '<div class="note-box"><label for="msgNote-' + esc(m.id) + '">답장·메모 (담당 목사님만 봄)</label>' +
            '<textarea id="msgNote-' + esc(m.id) + '" data-note-for="' + esc(m.id) + '">' + esc(m.reply_note || '') + '</textarea></div>' +
          '<div class="aactions">' +
            '<button class="btn-sm' + (m.status === 'read' ? ' on' : '') + '" data-act="msg-status" data-id="' + esc(m.id) + '" data-status="read">읽음</button>' +
            '<button class="btn-sm' + (m.status === 'done' ? ' on' : '') + '" data-act="msg-status" data-id="' + esc(m.id) + '" data-status="done">처리 완료</button>' +
            '<button class="btn-sm" data-act="msg-status" data-id="' + esc(m.id) + '" data-status="new">새 메시지로</button>' +
            '<button class="btn-sm gold" data-act="msg-note" data-id="' + esc(m.id) + '">메모 저장</button>' +
          '</div>' +
        '</article>';
      });
    }
    p.innerHTML = html;
  }

  function renderVisitInbox() {
    var p = $('panel');
    var f = state.visFilter, fc = state.visCommunity;
    var all = (state.visitations || []).slice().sort(function (a, b) {
      return String(b.created_at || '').localeCompare(String(a.created_at || '')) || Number(b.id || 0) - Number(a.id || 0);
    });
    var counts = { all: all.length, received: 0, scheduled: 0, done: 0 };
    all.forEach(function (v) { counts[v.status] = (counts[v.status] || 0) + 1; });
    var shown = all.filter(function (v) {
      if (f !== 'all' && v.status !== f) return false;
      if (fc !== 'all' && v.community !== fc) return false;
      return true;
    });
    var html = '<div class="toolbar">' +
      '<div class="fchips" role="group" aria-label="심방 신청 상태">' +
        '<button class="fchip' + (f === 'all' ? ' on' : '') + '" data-act="vis-filter" data-v="all">전체<span class="c">' + counts.all + '</span></button>' +
        '<button class="fchip' + (f === 'received' ? ' on' : '') + '" data-act="vis-filter" data-v="received">접수<span class="c">' + (counts.received || 0) + '</span></button>' +
        '<button class="fchip' + (f === 'scheduled' ? ' on' : '') + '" data-act="vis-filter" data-v="scheduled">일정 확정<span class="c">' + (counts.scheduled || 0) + '</span></button>' +
        '<button class="fchip' + (f === 'done' ? ' on' : '') + '" data-act="vis-filter" data-v="done">완료<span class="c">' + (counts.done || 0) + '</span></button>' +
      '</div>' +
      '<span class="sp"></span>' +
      '<select id="visCommFilter" aria-label="공동체별 보기"><option value="all">모든 공동체</option>' +
        ROOMS.map(function (k) { return '<option value="' + esc(k) + '"' + (fc === k ? ' selected' : '') + '>' + esc(k + ' 공동체') + '</option>'; }).join('') +
      '</select></div>';

    if (!shown.length) {
      html += '<div class="empty">' + (all.length ? '조건에 맞는 심방 신청이 없습니다.' : '아직 도착한 심방 신청이 없습니다.') + '</div>';
    } else {
      shown.forEach(function (v) {
        var tel = v.phone ? telHref(v.phone) : '';
        html += '<article class="acard st-' + esc(v.status) + '" data-vid="' + esc(v.id) + '">' +
          '<div class="acard-top"><span class="aname">' + esc(v.member_name || '이름 없음') + '</span>' +
            '<span class="chip ' + esc(v.status) + '">' + esc(VIS_ST[v.status] || v.status) + '</span>' +
            (v.vtype ? '<span class="chip vtype">' + esc(v.vtype) + '</span>' : '') +
            (v.community ? '<span class="chip dist">' + esc(v.community + ' 공동체') + '</span>' : '') +
            '<span class="ameta">' + esc(fmtWhen(v.created_at)) + '</span>' +
          '</div>' +
          '<div class="akv"><span class="lab">희망 일시</span><b>' + esc([v.preferred_date ? fmtDate(v.preferred_date) : '날짜 미정', v.preferred_time || ''].filter(Boolean).join(' · ')) + '</b></div>' +
          (v.phone ? '<div class="akv"><span class="lab">연락처</span><b>' + esc(v.phone) + '</b>' +
            (tel ? '<a class="btn-sm tel" href="' + esc(tel) + '">📞 전화</a>' : '') +
            (tel ? '<a class="btn-sm sms" href="' + esc(smsHref(v.phone, pastorSmsBody(v.community))) + '">💬 문자</a>' : '') + '</div>' : '') +
          (v.address ? '<div class="akv"><span class="lab">주소</span><b>' + esc(v.address) + '</b></div>' : '') +
          (v.note ? '<div class="abody">' + esc(v.note) + '</div>' : '') +
          '<div class="note-box"><label for="visMemo-' + esc(v.id) + '">목사님 메모 (일정·방문 결과)</label>' +
            '<textarea id="visMemo-' + esc(v.id) + '" data-vis-memo="' + esc(v.id) + '">' + esc(v.pastor_memo || '') + '</textarea></div>' +
          '<div class="aactions">' +
            '<button class="btn-sm' + (v.status === 'received' ? ' on' : '') + '" data-act="vis-status" data-id="' + esc(v.id) + '" data-status="received">접수</button>' +
            '<button class="btn-sm' + (v.status === 'scheduled' ? ' on' : '') + '" data-act="vis-status" data-id="' + esc(v.id) + '" data-status="scheduled">일정 확정</button>' +
            '<button class="btn-sm' + (v.status === 'done' ? ' on' : '') + '" data-act="vis-status" data-id="' + esc(v.id) + '" data-status="done">완료</button>' +
            '<button class="btn-sm gold" data-act="vis-note" data-id="' + esc(v.id) + '">메모 저장</button>' +
          '</div>' +
        '</article>';
      });
    }
    p.innerHTML = html;
    var cf = $('visCommFilter');
    if (cf) cf.addEventListener('change', function () { state.visCommunity = this.value; renderVisitInbox(); });
  }

  function sortedReports() {
    return (state.reports || []).slice().sort(function (a, b) {
      return String(b.meeting_date || '').localeCompare(String(a.meeting_date || '')) || Number(b.id || 0) - Number(a.id || 0);
    });
  }
  function filteredReports() {
    var fc = state.repCommunity, fm = state.repMonth;
    return sortedReports().filter(function (r) {
      if (fc !== 'all' && r.community !== fc) return false;
      if (fm !== 'all' && String(r.meeting_date || '').slice(0, 7) !== fm) return false;
      return true;
    });
  }
  function renderReportInbox() {
    var p = $('panel');
    var all = sortedReports();
    var months = [], seen = {};
    all.forEach(function (r) { var m = String(r.meeting_date || '').slice(0, 7); if (m && !seen[m]) { seen[m] = 1; months.push(m); } });
    var list = filteredReports();
    var html = '<div class="toolbar">' +
      '<select id="repCommFilter" aria-label="공동체별 보기"><option value="all">모든 공동체</option>' +
        ROOMS.map(function (k) { return '<option value="' + esc(k) + '"' + (state.repCommunity === k ? ' selected' : '') + '>' + esc(k + ' 공동체') + '</option>'; }).join('') +
      '</select>' +
      '<select id="repMonthFilter" aria-label="월별 보기"><option value="all">모든 날짜</option>' +
        months.map(function (m) { return '<option value="' + esc(m) + '"' + (state.repMonth === m ? ' selected' : '') + '>' + esc(m.slice(0, 4) + '년 ' + m.slice(5, 7) + '월') + '</option>'; }).join('') +
      '</select>' +
      '<span class="sp"></span>' +
      '<button class="btn-sm" data-act="rep-print">🖨 인쇄</button>' +
      '<button class="btn-sm primary" data-act="rep-csv">⬇ CSV 내보내기</button>' +
    '</div>' +
    '<div class="hint" style="margin:-2px 2px 10px">' + esc(list.length + '건' + (all.length !== list.length ? ' / 전체 ' + all.length + '건' : '')) + '</div>';

    if (!list.length) {
      html += '<div class="empty">' + (all.length ? '조건에 맞는 순모임 보고서가 없습니다.' : '아직 제출된 순모임 보고서가 없습니다.') + '</div>';
    } else {
      list.forEach(function (r) {
        html += '<article class="acard" data-rid="' + esc(r.id) + '">' +
          '<div class="acard-top"><span class="aname">' + esc([r.community + ' 공동체', r.district, r.sun].filter(Boolean).join(' · ')) + '</span>' +
            '<span class="chip dist">' + esc(fmtDate(r.meeting_date)) + '</span>' +
            '<span class="chip approved">참석 ' + r.attendance_count + '명</span>' +
            '<span class="ameta">' + esc(fmtWhen(r.created_at)) + '</span>' +
          '</div>' +
          '<div class="akv"><span class="lab">순장</span><b>' + esc(r.leader_name || '') + '</b></div>' +
          '<div class="akv"><span class="lab">출석</span><span class="att-chips">' +
            (r.attendees.length ? r.attendees.map(function (a) { return '<span>' + esc(a) + '</span>'; }).join('') : '<span style="background:#f3f4f6;color:#555;border-color:#e5e7eb">없음</span>') +
          '</span></div>' +
          (r.absentees ? '<div class="akv" style="display:block"><span class="lab">결석·환우·특이</span><div class="abody">' + esc(r.absentees) + '</div></div>' : '') +
          (r.prayer ? '<div class="akv" style="display:block"><span class="lab">기도제목</span><div class="abody">' + esc(r.prayer) + '</div></div>' : '') +
          (r.notes ? '<div class="akv" style="display:block"><span class="lab">목사님께 드리는 메모</span><div class="abody">' + esc(r.notes) + '</div></div>' : '') +
          (r.pastor_memo ? '<div class="akv" style="display:block"><span class="lab">목사님 메모</span><div class="abody">' + esc(r.pastor_memo) + '</div></div>' : '') +
          '<div class="note-box"><label for="repMemo-' + esc(r.id) + '">담당 목사님 메모</label>' +
            '<textarea id="repMemo-' + esc(r.id) + '" data-rep-memo="' + esc(r.id) + '">' + esc(r.pastor_memo || '') + '</textarea></div>' +
          '<div class="aactions">' +
            '<button class="btn-sm gold" data-act="rep-note" data-id="' + esc(r.id) + '">메모 저장</button>' +
          '</div>' +
        '</article>';
      });
    }
    p.innerHTML = html;
    var cf = $('repCommFilter'), mf = $('repMonthFilter');
    if (cf) cf.addEventListener('change', function () { state.repCommunity = this.value; renderReportInbox(); });
    if (mf) mf.addEventListener('change', function () { state.repMonth = this.value; renderReportInbox(); });
  }

  function buildPrintHTML(list) {
    var html = '<h1>순모임 보고서</h1>' +
      '<p class="pr-sub">세리토스장로교회 · 믿음·소망·사랑·생명 공동체 · ' + esc(filterDesc()) + ' · ' + list.length + '건 · 출력 ' + esc(fmtDate(todayISO())) + '</p>';
    if (!list.length) { html += '<p class="pr-row">해당하는 순모임 보고서가 없습니다.</p>'; return html; }
    list.forEach(function (r) {
      html += '<div class="pr-block">' +
        '<h2>' + esc([r.community + ' 공동체', r.district, r.sun].filter(Boolean).join(' · ')) + ' · ' + esc(fmtDate(r.meeting_date)) + '</h2>' +
        '<div class="pr-row"><b>순장:</b> ' + esc(r.leader_name || '') + ' (참석 ' + r.attendance_count + '명)</div>' +
        '<div class="pr-row"><b>출석:</b> ' + esc(r.attendees.join(', ') || '없음') + '</div>' +
        '<div class="pr-row"><b>결석·환우·특이사항:</b> ' + esc(r.absentees || '-') + '</div>' +
        '<div class="pr-row"><b>순원 기도제목:</b> ' + esc(r.prayer || '-') + '</div>' +
        '<div class="pr-row"><b>담당 목사님께 드리는 메모:</b> ' + esc(r.notes || '-') + '</div>' +
        (r.pastor_memo ? '<div class="pr-row"><b>목사님 메모:</b> ' + esc(r.pastor_memo) + '</div>' : '') +
        '</div>';
    });
    return html;
  }
  function filterDesc() {
    var a = state.repCommunity === 'all' ? '모든 공동체' : state.repCommunity + ' 공동체';
    var b = state.repMonth === 'all' ? '모든 날짜' : state.repMonth;
    return a + ' · ' + b;
  }
  function printReports() {
    var list = filteredReports();
    $('printArea').innerHTML = buildPrintHTML(list);
    window.print();
  }
  function csvCell(v) {
    var s = String(v == null ? '' : v).replace(/\r?\n/g, ' ');
    if (/[",]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  function exportReportsCSV() {
    var list = filteredReports();
    if (!list.length) { toast('내보낼 순모임 보고서가 없습니다.', true); return; }
    var rows = [['공동체', '교구', '순', '순장', '모임날짜', '참석인원', '출석명단', '결석·환우·특이사항', '순원 기도제목', '담당 목사님께 드리는 메모', '담당 목사님 메모', '제출일시']];
    list.forEach(function (r) {
      rows.push([r.community, r.district, r.sun, r.leader_name, r.meeting_date, r.attendance_count, r.attendees.join(', '), r.absentees, r.prayer, r.notes, r.pastor_memo, fmtWhen(r.created_at)]);
    });
    var csv = '\ufeff' + rows.map(function (row) { return row.map(csvCell).join(','); }).join('\r\n') + '\r\n';
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = '순모임_보고서_' + todayISO() + '.csv';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    toast(list.length + '건을 CSV로 내려받았습니다.');
  }

  /* ---------------- 순장·코드·승인 (관리자) ---------------- */
  function renderLeaderAdmin() {
    var p = $('panel');
    if (!state.laSlot) state.laSlot = defaultLeaderSlot(ROOMS);
    var slot = state.laSlot;
    if (ROOMS.indexOf(slot.community) < 0) slot.community = ROOMS[0];
    var ds = districtsOf(slot.community);
    if (ds.indexOf(slot.district) < 0) slot.district = ds[0] || '';
    var suns = sunsFor(slot.community, slot.district);
    if (suns.indexOf(slot.sun) < 0) slot.sun = suns[0] || '';
    var ld = leaderFor(slot.community, slot.district, slot.sun);
    var ov = (state.leaders || {})[slotKeyOf(slot.community, slot.district, slot.sun)];
    var mem = membersInSlot(slot.community, slot.district, slot.sun);

    var html = '';

    /* ① 순장 지정 */
    html += '<section class="subcard" id="sec-la-leader"><h3>⭐ 순장 지정 · 사진</h3>' +
      '<p class="sc-sub">공동체·교구·순을 고르고, 그 순의 순원 중에서 순장을 눌러 지정하세요. 순장 사진과 연락처는 순장 카드에 바로 보입니다.</p>' +
      '<div class="sc-body">' +
        '<div class="row2">' +
          '<div class="field"><label for="laComm">공동체</label><select id="laComm">' +
            ROOMS.map(function (k) { return '<option value="' + esc(k) + '"' + (k === slot.community ? ' selected' : '') + '>' + esc(k + ' 공동체') + '</option>'; }).join('') + '</select></div>' +
          '<div class="field"><label for="laDist">교구</label><select id="laDist">' +
            ds.map(function (d) { return '<option value="' + esc(d) + '"' + (d === slot.district ? ' selected' : '') + '>' + esc(d) + '</option>'; }).join('') + '</select></div>' +
        '</div>' +
        '<div class="field"><label for="laSun">순</label><select id="laSun">' +
            suns.map(function (s) { return '<option value="' + esc(s) + '"' + (s === slot.sun ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select></div>' +
        (ld ? '<div class="leaders-head"><span class="lt">지금 순장 카드' + (ld.override ? ' (관리자 지정)' : ' (기본 명단)') + '</span></div>' + leaderCardHTML(ld, false) : '<div class="banner warn small">이 순에는 순장이 없습니다. 아래에서 지정해 주세요.</div>') +
        (ov ? '<div style="display:flex;gap:6px;flex-wrap:wrap;margin:4px 0 10px"><button type="button" class="btn-sm" data-act="la-edit">✏️ 순장 정보·사진 수정</button>' +
              '<button type="button" class="btn-sm danger" data-act="la-reset">기본 명단으로 되돌리기</button></div>' : '') +
        '<div class="field" style="margin-top:8px"><label>이 순의 순원 (' + mem.length + '가정) — 누르면 순장으로 지정</label>' +
          (mem.length ? mem.map(function (m) {
            var e = effMember(m);
            var cur = ld && String(ld.memberId) === String(m.id);
            return '<div class="cand">' + avatarHTML(photoOf(m.id), m.name, 'sm') +
              '<div class="ci"><b>' + esc(m.name) + (cur ? ' <span class="chip role">현재 순장</span>' : '') + '</b><span>' + esc([e.phone || '연락처 없음', m.jikbun].filter(Boolean).join(' · ')) + '</span></div>' +
              (cur ? '<button type="button" class="btn-sm" data-act="la-edit">수정</button>'
                   : '<button type="button" class="btn-sm primary" data-act="la-pick" data-mid="' + esc(m.id) + '">순장으로 지정</button>') +
            '</div>';
          }).join('') : '<div class="hint">이 순에는 명단이 없습니다.</div>') +
        '</div>' +
      '</div></section>';

    /* ② 순장 인증 코드 */
    var scopes = [''].concat(ROOMS);
    html += '<section class="subcard" id="sec-la-code"><h3>🔐 순장 인증 코드</h3>' +
      '<p class="sc-sub">순장 보고서에 들어가는 인증 코드입니다. 공동체별로 따로 정하거나, 비워 두면 ‘전체 공통 코드’를 씁니다. 코드는 저장소에 남기지 마세요.</p>' +
      '<div class="sc-body">' +
      scopes.map(function (sc) {
        var on = !!state.leaderConfig[sc];
        var label = sc ? sc + ' 공동체' : '전체 공통 코드';
        return '<div class="code-row">' +
          '<span class="cl">' + esc(label) + ' <span class="chip ' + (on ? 'approved' : 'read') + '">' + (on ? '설정됨' : '미설정') + '</span></span>' +
          '<input type="password" inputmode="numeric" pattern="[0-9]*" maxlength="12" data-code-input="' + esc(sc) + '" placeholder="' + (on ? '새 코드로 바꾸려면 입력' : '숫자 4~12자리 코드') + '" aria-label="' + esc(label) + '">' +
          '<button type="button" class="btn-sm primary" data-act="code-save" data-scope="' + esc(sc) + '">저장</button>' +
          (on ? '<button type="button" class="btn-sm danger" data-act="code-clear" data-scope="' + esc(sc) + '">해제</button>' : '') +
        '</div>';
      }).join('') +
      '</div></section>';

    /* ③ 정보수정 승인 */
    var pend = pendingUpdates();
    var doneUpd = (state.updates || []).filter(function (u) { return u.status !== 'pending'; })
      .sort(function (a, b) { return Number(b.id || 0) - Number(a.id || 0); }).slice(0, 12);
    html += '<section class="subcard" id="sec-la-updates"><h3>✅ 순원 정보수정 승인</h3>' +
      '<p class="sc-sub">순원이 직접 올린 사진·연락처·주소 수정을 확인하고 승인하거나 거절합니다. 승인하면 모든 기기에 반영됩니다.</p>' +
      '<div class="sc-body">';
    if (!pend.length) html += '<div class="banner small">현재 승인을 기다리는 정보수정 요청이 없습니다.</div>';
    pend.forEach(function (u) {
      var m = memberById(u.member_id);
      var base = m ? effMember(m) : null;
      var ap = latestOf(updatesFor(u.member_id).filter(function (x) { return x.status === 'approved' && String(x.id) !== String(u.id); }));
      var oldPhone = ap ? (ap.phone || '') : (base ? (base.phone || '') : '');
      var oldAddr = ap ? (ap.address || '') : (base ? (base.address || '') : '');
      var oldPhoto = (ap && ap.photo_url) ? ap.photo_url : (state.dirPhotos[String(u.member_id)] || '');
      var rows = '';
      if (u.phone !== oldPhone) rows += '<div class="akv"><span class="lab">연락처</span><span class="cmp-arrow"><s>' + esc(oldPhone || '(없음)') + '</s><span>→</span><b>' + esc(u.phone || '(없음)') + '</b></span></div>';
      if (u.address !== oldAddr) rows += '<div class="akv"><span class="lab">주소</span><span class="cmp-arrow"><s>' + esc(oldAddr || '(없음)') + '</s><span>→</span><b>' + esc(u.address || '(없음)') + '</b></span></div>';
      if (u.photo_url) rows += '<div class="akv"><span class="lab">사진</span><span class="thumb-pair">' + avatarHTML(oldPhoto, u.member_name || (m ? m.name : ''), 'sm') + '<span class="arw">→</span>' + avatarHTML(u.photo_url, u.member_name || (m ? m.name : ''), 'sm') + '</span></div>';
      if (!rows) rows = '<div class="hint">바뀐 내용이 없습니다.</div>';
      html += '<article class="acard" data-uid="' + esc(u.id) + '">' +
        '<div class="acard-top"><span class="aname">' + esc(u.member_name || (m ? m.name : u.member_id)) + '</span>' +
          '<span class="chip pending">승인 대기</span>' +
          (u.community || m ? '<span class="chip dist">' + esc((u.community || communityOfMember(u.member_id)) + ' 공동체') + '</span>' : '') +
          '<span class="ameta">' + esc(fmtWhen(u.created_at)) + '</span></div>' +
        rows +
        '<div class="aactions">' +
          '<button type="button" class="btn-sm ok" data-act="upd-decide" data-id="' + esc(u.id) + '" data-status="approved">✅ 승인</button>' +
          '<button type="button" class="btn-sm danger" data-act="upd-decide" data-id="' + esc(u.id) + '" data-status="rejected">❌ 거절</button>' +
        '</div></article>';
    });
    if (doneUpd.length) {
      html += '<div class="hint" style="margin:10px 2px 4px">최근 처리한 요청</div>';
      doneUpd.forEach(function (u) {
        html += '<div class="cand"><div class="ci"><b>' + esc(u.member_name || u.member_id) + ' <span class="chip ' + esc(u.status) + '">' + esc(UPD_ST[u.status] || u.status) + '</span></b>' +
          '<span>' + esc([u.phone ? '연락처 ' + u.phone : '', u.address ? '주소 ' + u.address : '', u.photo_url ? '사진 변경' : ''].filter(Boolean).join(' · ') || (m ? '' : '')) + '</span></div>' +
          '<span class="ameta">' + esc(fmtWhen(u.decided_at || u.created_at)) + '</span></div>';
      });
    }
    html += '</div></section>';

    p.innerHTML = html;

    ['laComm', 'laDist', 'laSun'].forEach(function (id) {
      var el = $(id); if (!el) return;
      el.addEventListener('change', function () {
        var s = state.laSlot || { community: ROOMS[0], district: '', sun: '' };
        if (id === 'laComm') { s.community = el.value; s.district = ''; s.sun = ''; }
        if (id === 'laDist') { s.district = el.value; s.sun = ''; }
        if (id === 'laSun') { s.sun = el.value; }
        state.laSlot = s;
        renderLeaderAdmin();
      });
    });
  }

  /* 순장 정보·사진 모달 */
  function openLeaderModal(mid) {
    var slot = state.laSlot; if (!slot) return;
    var m = mid ? memberById(mid) : null;
    var ld = leaderFor(slot.community, slot.district, slot.sun);
    var cur = ld && (!m || String(ld.memberId) === String(m.id)) ? ld : null;
    var name = cur ? cur.name : (m ? m.name : (ld ? ld.name : ''));
    var phone = cur ? cur.phone : (m ? (effMember(m).phone || '') : '');
    var photo = cur ? cur.photo : (m ? photoOf(m.id) : '');
    var note = cur ? cur.note : '';
    var memberId = m ? m.id : (cur ? cur.memberId : '');
    state.ldCtx = { community: slot.community, district: slot.district, sun: slot.sun, memberId: memberId, blob: null, photo_url: cur && cur.override ? (cur.photo_url || '') : '' };
    var html = '<div class="modal-head"><h2>⭐ 순장 지정 · 사진</h2><button type="button" class="modal-close" data-close="1" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body">' +
      '<div class="banner small">' + esc([slot.community + ' 공동체', slot.district, slot.sun].join(' · ')) + ' 순장으로 지정합니다.</div>' +
      '<div class="pframe" id="ldFrame">' + (photo ? '<img src="' + esc(photo) + '" alt="순장 사진">' : '<span class="pini big" aria-hidden="true">' + esc(initialOf(name)) + '</span>') + '</div>' +
      '<p class="psrc" id="ldPhotoState">' + (photo ? '지금 순장 사진' : '순장 사진이 없습니다') + '</p>' +
      '<div style="display:flex;justify-content:center;margin-bottom:8px"><button type="button" class="btn-sm" id="ldPick">📷 순장 사진 올리기 / 바꾸기</button></div>' +
      '<input type="file" id="ldFile" accept="image/*" hidden>' +
      '<div class="field"><label for="ldName">순장 이름</label><input id="ldName" type="text" autocomplete="off" value="' + esc(name) + '"></div>' +
      '<div class="field"><label for="ldPhone">연락처</label><input id="ldPhone" type="text" inputmode="text" autocomplete="off" value="' + esc(phone) + '" placeholder="전화번호를 적어 주세요"></div>' +
      '<div class="field"><label for="ldNote">순장 카드에 보일 한 줄 안내 (선택)</label><input id="ldNote" type="text" autocomplete="off" value="' + esc(note) + '" placeholder="예: 이번 주 화요일 오전 10시 모임"></div>' +
      '<p class="err" id="ldErr"></p></div>' +
      '<div class="modal-foot"><button type="button" class="btn ghost" data-close="1">취소</button>' +
      '<button type="button" class="btn primary grow" id="ldSave">순장으로 저장</button></div>';
    openModal(html);
    $('ldPick').addEventListener('click', function () { var f = $('ldFile'); try { f.value = ''; } catch (e) {} f.click(); });
    $('ldFile').addEventListener('change', function () {
      var file = this.files && this.files[0]; if (!file) return;
      var ctx = state.ldCtx;
      (async function () {
        var st = $('ldPhotoState'), err = $('ldErr');
        try {
          st.textContent = '사진을 줄이는 중…';
          var blob = await resizeToJpegUnder(file, 300 * 1024);
          ctx.blob = blob;
          var url = URL.createObjectURL(blob);
          $('ldFrame').innerHTML = '<img src="' + url + '" alt="새 순장 사진 미리보기">';
          st.textContent = '새 사진 선택됨 · ' + Math.max(1, Math.round(blob.size / 1024)) + 'KB';
        } catch (e) { st.textContent = ''; if (err) err.textContent = errText(e); }
      })();
    });
    $('ldSave').addEventListener('click', saveLeaderModal);
  }
  async function saveLeaderModal() {
    var ctx = state.ldCtx; if (!ctx) return;
    var err = $('ldErr'), btn = $('ldSave');
    var name = ($('ldName').value || '').trim();
    var phone = ($('ldPhone').value || '').trim();
    var note = ($('ldNote').value || '').trim();
    if (!name) { err.textContent = '순장 이름을 적어 주세요.'; return; }
    err.textContent = ''; btn.disabled = true; btn.textContent = '저장 중…';
    try {
      await Api.adminSetLeader({
        community: ctx.community, district: ctx.district, sun: ctx.sun, member_id: ctx.memberId,
        name: name, phone: phone, note: note, photo_url: ctx.photo_url, photo_blob: ctx.blob
      });
      closeModal();
      render();
      toast('순장을 저장했습니다.');
    } catch (e) {
      err.textContent = errText(e);
      btn.disabled = false; btn.textContent = '순장으로 저장';
    }
  }

  async function adminDecideUpdate(id, status) {
    try {
      await Api.adminDecideUpdate(id, status, '');
      render();
      toast(status === 'approved' ? '수정 요청을 승인했습니다.' : '수정 요청을 거절했습니다.');
    } catch (e) { toast(errText(e), true); }
  }
  async function adminSetLeaderCode(scope, code) {
    var input = document.querySelector('[data-code-input="' + (scope || '') + '"]');
    var v = code != null ? code : (input ? input.value.trim() : '');
    if (v && !/^\d{4,12}$/.test(v)) { toast('순장 인증 코드는 숫자 4~12자리로 정해 주세요.', true); return; }
    try {
      await Api.adminSetLeaderCode(scope || '', v || '');
      render();
      toast(v ? (scope ? scope + ' 공동체 순장 코드를 저장했습니다.' : '전체 공통 순장 코드를 저장했습니다.') : '순장 인증 코드를 해제했습니다.');
    } catch (e) { toast(errText(e), true); }
  }

  /* ---------------- 주보 · 말씀 관리 (관리자) ---------------- */
  function renderWordAdmin() {
    var p = $('panel');
    var html = '';

    html += '<section class="subcard" id="sec-wa-links"><h3>🔗 기본 링크</h3>' +
      '<p class="sc-sub">말씀·주보 탭의 큰 열기 버튼에 연결되는 주소입니다. 비워 두면 기본 주소를 씁니다.</p><div class="sc-body">' +
      LINK_SLOTS.map(function (s) {
        var l = linkOf(s.k);
        return '<div class="field" style="margin-bottom:10px"><label for="wl-' + s.k + '">' + esc(s.label) + '</label>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
          '<input id="wl-' + s.k + '" type="text" inputmode="text" autocomplete="off" value="' + esc(l.url || '') + '" placeholder="https://..." style="flex:1 1 220px;min-width:0;padding:11px 12px;border:1px solid var(--line);border-radius:11px;background:#fbfcfe;outline:none;min-height:48px">' +
          '<button type="button" class="btn-sm primary" data-act="wl-save" data-slot="' + s.k + '" data-label="' + esc(s.label) + '">저장</button>' +
          '</div></div>';
      }).join('') +
      '</div></section>';

    html += '<section class="subcard" id="sec-wa-add"><h3>➕ 주보 · 순서지 · 설교 올리기</h3>' +
      '<p class="sc-sub">주보·가정예배 순서지·설교·순모임 교재를 추가하면 순원의 말씀·주보 탭에 바로 보입니다. 설교는 유튜브 주소를 넣으면 앱 안에서 재생됩니다.</p>' +
      '<form id="waForm" class="sc-body" autocomplete="off">' +
        '<div class="row2">' +
          '<div class="field"><label for="waKind">종류</label><select id="waKind">' +
            Object.keys(RES_KINDS).map(function (k) { return '<option value="' + k + '">' + esc(RES_KINDS[k]) + '</option>'; }).join('') +
          '</select></div>' +
          '<div class="field"><label for="waDate">날짜</label><input id="waDate" type="date" value="' + todayISO() + '"></div>' +
        '</div>' +
        '<div class="field"><label for="waTitle">제목</label><input id="waTitle" type="text" autocomplete="off" placeholder="예: 12월 27일 주보 / 송구영신예배 설교"></div>' +
        '<div class="field"><label for="waUrl">PDF·링크 주소 (주보·순서지·교재)</label><input id="waUrl" type="text" inputmode="text" autocomplete="off" placeholder="https://..."></div>' +
        '<div class="field"><label for="waPost">게시글 주소 (선택)</label><input id="waPost" type="text" inputmode="text" autocomplete="off" placeholder="https://..."></div>' +
        '<div class="field"><label for="waYt">유튜브 주소 (설교)</label><input id="waYt" type="text" inputmode="text" autocomplete="off" placeholder="https://www.youtube.com/watch?v=..."></div>' +
        '<div class="field"><label for="waScripture">성경 본문 (설교 · 선택)</label><input id="waScripture" type="text" autocomplete="off" placeholder="예: 시편 23편"></div>' +
        '<p class="err" id="waErr"></p>' +
        '<button type="submit" class="btn primary wide">➕ 추가하기</button>' +
      '</form></section>';

    var added = (state.resources || []).filter(function (r) { return r.kind !== 'link'; }).sort(function (a, b) { return Number(b.id || 0) - Number(a.id || 0); });
    html += '<section class="subcard" id="sec-wa-list"><h3>📋 관리자가 올린 항목</h3><div class="sc-body">';
    if (!added.length) html += '<div class="banner small">아직 관리자가 추가한 항목이 없습니다. 위에서 기본 주보·설교가 이미 보입니다.</div>';
    added.forEach(function (r) {
      html += '<div class="cand"><div class="ci"><b>' + esc(r.title || '(제목 없음)') + ' <span class="chip dist">' + esc(RES_KINDS[r.kind] || r.kind) + '</span></b>' +
        '<span>' + esc([r.preached_on ? fmtDate(r.preached_on) : '', ytId(r.youtube_url) ? '유튜브 ' + ytId(r.youtube_url) : '', r.url ? r.url.slice(0, 48) : ''].filter(Boolean).join(' · ')) + '</span></div>' +
        '<button type="button" class="btn-sm danger" data-act="res-del" data-id="' + esc(r.id) + '">삭제</button></div>';
    });
    html += '</div></section>';

    p.innerHTML = html;
  }
  async function saveWordLink(slot, label) {
    var input = $('wl-' + slot); if (!input) return;
    var url = input.value.trim();
    if (url && !safeUrl(url)) { toast('주소는 https:// 로 시작해야 합니다.', true); return; }
    var ex = null;
    (state.resources || []).forEach(function (r) { if (r.kind === 'link' && r.note === slot && (!ex || Number(r.id) >= Number(ex.id || 0))) ex = r; });
    try {
      await Api.adminSaveResource({ id: ex ? ex.id : null, kind: 'link', title: label, url: url, note: slot });
      render();
      toast('기본 링크를 저장했습니다.');
    } catch (e) { toast(errText(e), true); }
  }
  async function addResourceForm() {
    var err = $('waErr');
    var kind = $('waKind').value;
    var title = ($('waTitle').value || '').trim();
    var url = ($('waUrl').value || '').trim();
    var post = ($('waPost').value || '').trim();
    var yt = ($('waYt').value || '').trim();
    var scr = ($('waScripture').value || '').trim();
    var date = ($('waDate').value || '').trim();
    if (!title) { err.textContent = '제목을 적어 주세요.'; return; }
    if (kind === 'sermon' && !ytId(yt)) { err.textContent = '설교는 유튜브 주소를 넣어 주세요.'; return; }
    if (kind !== 'sermon' && !safeUrl(url) && !safeUrl(post)) { err.textContent = 'PDF·링크 주소나 게시글 주소를 넣어 주세요.'; return; }
    err.textContent = '';
    try {
      await Api.adminSaveResource({ id: null, kind: kind, title: title, url: url, post_url: post, youtube_url: yt, scripture: scr, preached_on: date, note: '' });
      render();
      toast(RES_KINDS[kind] + ' 항목을 추가했습니다.');
    } catch (e) { err.textContent = errText(e); }
  }

  /* ---------------- 모달 ---------------- */
  function openModal(html) {
    closeModal();
    $('modalRoot').innerHTML = '<div class="modal-bg"><div class="modal" role="dialog" aria-modal="true">' + html + '</div></div>';
  }
  function closeModal() { $('modalRoot').innerHTML = ''; }

  /* ---------------- 이벤트 ---------------- */
  function bind() {
    $('deptPick').addEventListener('click', function (e) {
      var b = e.target.closest('.dept'); if (!b) return;
      setLockPick(b.dataset.scope);
      $('lockMsg').textContent = '';
      var pw = $('pw'); if (pw) pw.focus();
    });
    $('lockForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      var pw = $('pw').value.trim();
      var msg = $('lockMsg'), btn = $('lockSubmit');
      if (!lockPick) { msg.textContent = '들어갈 공동체를 먼저 골라 주세요.'; return; }
      if (!pw) { msg.textContent = lockPick === ADMIN_SCOPE ? '관리자 번호를 입력해 주세요.' : '입장 코드를 입력해 주세요.'; return; }
      btn.disabled = true; btn.textContent = '여는 중…'; msg.textContent = '';
      try {
        await unlock(pw, { scope: lockPick });
      } catch (err) {
        var m = String((err && err.message) || err);
        if (m === 'admin_required') msg.textContent = '담당목사(관리자) 모드는 관리자 번호로 들어갑니다. 순원은 공동체를 고르고 입장 코드를 넣어 주세요.';
        else if (m === 'bad_pass' || /OperationError|InvalidTag|decrypt/i.test(m)) msg.textContent = lockPick === ADMIN_SCOPE ? '관리자 번호가 맞지 않습니다.' : '입장 코드가 맞지 않습니다.';
        else msg.textContent = m || '열지 못했습니다.';
        btn.disabled = false; btn.textContent = '열기';
        $('pw').select();
      }
    });

    $('lockBtn').addEventListener('click', lockApp);
    $('adminExitBtn').addEventListener('click', lockApp);
    $('refreshBtn').addEventListener('click', function () { reloadAll(true).then(function () { toast('새로 고쳤습니다.'); }); });

    $('roomTabs').addEventListener('click', function (e) {
      var b = e.target.closest('.tab'); if (!b) return;
      state.community = b.dataset.room;
      state.district = 'all'; state.sun = 'all'; state.q = '';
      render();
    });
    $('fnTabs').addEventListener('click', function (e) {
      var b = e.target.closest('.ftab'); if (!b) return;
      state.tab = b.dataset.ftab;
      state.q = '';
      if (state.tab === 'absent') {
        if (state.absenceState === 'idle') loadAbsence(absPass());
        if (state.attendState === 'idle') loadAttendance(absPass());
      }
      render();
    });

    var si = $('searchInput');
    si.addEventListener('input', function () {
      state.q = this.value;
      $('searchClear').hidden = !this.value;
      renderPanel();
    });
    $('searchClear').addEventListener('click', function () {
      state.q = ''; si.value = ''; this.hidden = true; renderPanel(); si.focus();
    });

    /* 패널 클릭 (위임) */
    $('panel').addEventListener('click', function (e) {
      var f = e.target.closest('[data-f]');
      if (f) {
        if (f.dataset.f === 'district') { state.district = f.dataset.v; state.sun = 'all'; }
        else if (f.dataset.f === 'sun') state.sun = f.dataset.v;
        renderCommunity();
        return;
      }
      var el = e.target.closest('[data-act]');
      if (!el) return;
      var act = el.dataset.act, id = el.dataset.id, mid = el.dataset.mid;
      if (act === 'edit-me') { openInfoModal(mid); return; }
      if (act === 'adm-add') { openAdminMemberModal({}); return; }
      if (act === 'adm-add-role') { openAdminMemberModal({ role: el.dataset.role, community: state.community, district: state.district !== 'all' ? state.district : '', sun: state.sun !== 'all' ? state.sun : '' }); return; }
      if (act === 'adm-edit') { openAdminMemberModal({ id: mid }); return; }
      if (act === 'adm-del') { openDeleteMemberModal(mid); return; }
      if (act === 'leader-logout') { state.leaderVerified = false; state.leaderScope = ''; state.leaderCode = ''; render(); return; }
      if (act === 'abs-comm') { state.absComm = el.dataset.v; renderAbsent(); return; }
      if (act === 'abs-status') { state.absStatus = el.dataset.v; renderAbsent(); return; }
      if (act === 'abs-svc') { state.absSvc = el.dataset.v; renderAbsent(); return; }
      if (act === 'abs-cat') {
        var cv = el.dataset.v;
        if (state.absCat !== cv) { state.absCat = cv; state.absStatus = 'all'; state.absSvc = 'all'; }
        state.absScroll = true;
        renderAbsent(); return;
      }
      if (act === 'abs-photo') { openAbsPhotoModal(el.dataset.id); return; }
      if (act === 'abs-stedit') { openAbsStatusModal(el.dataset.id); return; }
      if (act === 'abs-phoneedit') { openAbsPhoneModal(el.dataset.id); return; }
      if (act === 'abs-print') { printAbsTable(); return; }
      if (act === 'abs-view') { state.absView = state.absView === 'table' ? 'cards' : 'table'; renderAbsent(); return; }
      if (act === 'abs-copy') {
        var am = absModel(); if (!am) return;
        copyText(absTableText(am)).then(function (ok) {
          toast(ok ? '표를 복사했습니다. (' + am.list.length + '가정)' : '복사하지 못했습니다. 길게 눌러 직접 복사해 주세요.', !ok);
        });
        return;
      }
      if (act === 'abs-retry') { state.absenceState = 'idle'; state.attendState = 'idle'; loadAbsence(absPass()); loadAttendance(absPass()); renderAbsent(); return; }
      if (act === 'lr-all') {
        var on = el.dataset.v === 'all';
        document.querySelectorAll('#lrAtt .lr-chk').forEach(function (cb) { cb.checked = on; var l = cb.closest('.chk-item'); if (l) l.classList.toggle('on', on); });
        updateLrCount(); return;
      }
      if (act === 'msg-filter') { state.msgFilter = el.dataset.v; renderMsgInbox(); return; }
      if (act === 'msg-status') {
        var noteEl = document.querySelector('[data-note-for="' + id + '"]');
        var cur = (state.messages || []).filter(function (m) { return String(m.id) === String(id); })[0];
        Api.adminMessage(el.dataset.id, el.dataset.status, noteEl ? noteEl.value : (cur ? cur.reply_note : '')).then(function () { render(); toast('메시지 상태를 바꿨습니다.'); }).catch(function (err) { toast(errText(err), true); });
        return;
      }
      if (act === 'msg-note') {
        var n2 = document.querySelector('[data-note-for="' + id + '"]');
        var cur2 = (state.messages || []).filter(function (m) { return String(m.id) === String(el.dataset.id); })[0];
        Api.adminMessage(el.dataset.id, cur2 ? cur2.status : 'read', n2 ? n2.value : '').then(function () { render(); toast('메모를 저장했습니다.'); }).catch(function (err) { toast(errText(err), true); });
        return;
      }
      if (act === 'vis-filter') { state.visFilter = el.dataset.v; renderVisitInbox(); return; }
      if (act === 'vis-status') {
        var memoEl = document.querySelector('[data-vis-memo="' + id + '"]');
        Api.adminVisitation(el.dataset.id, el.dataset.status, memoEl ? memoEl.value : '').then(function () { render(); toast('심방 신청 상태를 바꿨습니다.'); }).catch(function (err) { toast(errText(err), true); });
        return;
      }
      if (act === 'vis-note') {
        var mEl = document.querySelector('[data-vis-memo="' + id + '"]');
        var curV = (state.visitations || []).filter(function (v) { return String(v.id) === String(el.dataset.id); })[0];
        Api.adminVisitation(el.dataset.id, curV ? curV.status : 'received', mEl ? mEl.value : '').then(function () { render(); toast('메모를 저장했습니다.'); }).catch(function (err) { toast(errText(err), true); });
        return;
      }
      if (act === 'rep-print') { printReports(); return; }
      if (act === 'rep-csv') { exportReportsCSV(); return; }
      if (act === 'rep-note') {
        var rEl = document.querySelector('[data-rep-memo="' + id + '"]');
        Api.adminReport(el.dataset.id, rEl ? rEl.value : '').then(function () { render(); toast('메모를 저장했습니다.'); }).catch(function (err) { toast(errText(err), true); });
        return;
      }
      if (act === 'upd-decide') { adminDecideUpdate(el.dataset.id, el.dataset.status); return; }
      if (act === 'la-pick') { openLeaderModal(mid); return; }
      if (act === 'la-edit') {
        var s = state.laSlot; var ld2 = s ? leaderFor(s.community, s.district, s.sun) : null;
        openLeaderModal(ld2 ? ld2.memberId : null); return;
      }
      if (act === 'la-reset') {
        var s2 = state.laSlot; if (!s2) return;
        if (!confirm('이 순의 순장 지정을 기본 명단으로 되돌릴까요?')) return;
        Api.adminDeleteLeader(s2.community, s2.district, s2.sun).then(function () { render(); toast('기본 명단으로 되돌렸습니다.'); }).catch(function (err) { toast(errText(err), true); });
        return;
      }
      if (act === 'code-save') { adminSetLeaderCode(el.dataset.scope, null); return; }
      if (act === 'code-clear') { adminSetLeaderCode(el.dataset.scope, ''); return; }
      if (act === 'wl-save') { saveWordLink(el.dataset.slot, el.dataset.label); return; }
      if (act === 'res-del') {
        if (!confirm('이 항목을 삭제할까요?')) return;
        Api.adminDeleteResource(el.dataset.id).then(function () { render(); toast('삭제했습니다.'); }).catch(function (err) { toast(errText(err), true); });
        return;
      }
    });

    /* 결석자·문자 — 날짜·연락 완료·메모 (위임) */
    $('panel').addEventListener('change', function (e) {
      var t = e.target;
      if (!t || !t.dataset) return;
      if (t.id === 'absDate') { state.absDate = t.value; renderAbsent(); return; }
      var w = absWeek();
      if (!w) return;
      if (t.dataset.act === 'abs-done') {
        setAbsDone(w.date, t.dataset.id, t.checked);
        var card = t.closest ? t.closest('.abscard') : null;
        if (card) {
          card.classList.toggle('is-done', t.checked);
          var badge = card.querySelector('.abs-badge.done');
          if (t.checked && !badge) {
            var top = card.querySelector('.ab-name-row') || card.querySelector('.abs-card-top');
            if (top) { badge = document.createElement('span'); badge.className = 'abs-badge done'; badge.textContent = '연락 완료'; top.appendChild(badge); }
          } else if (!t.checked && badge) badge.remove();
        }
        updateAbsProgress();
        return;
      }
      if (t.dataset.act === 'abs-memo') setAbsMemo(w.date, t.dataset.id, t.value);
    });
    $('panel').addEventListener('input', function (e) {
      var t = e.target;
      if (!t || !t.dataset || t.dataset.act !== 'abs-memo') return;
      var w = absWeek(); if (!w) return;
      setAbsMemo(w.date, t.dataset.id, t.value);
    });

    /* 패널 submit (위임) */
    $('panel').addEventListener('submit', function (e) {
      var id = e.target && e.target.id;
      if (id === 'pmForm') { e.preventDefault(); submitMessageForm(); }
      else if (id === 'vrForm') { e.preventDefault(); submitVisitForm(); }
      else if (id === 'lgForm') { e.preventDefault(); submitLeaderCode(); }
      else if (id === 'lrForm') { e.preventDefault(); submitReportForm(); }
      else if (id === 'waForm') { e.preventDefault(); addResourceForm(); }
    });

    /* 모달 */
    $('modalRoot').addEventListener('click', function (e) {
      if (e.target.closest('.modal-close') || (e.target.dataset && e.target.dataset.close)) { closeModal(); return; }
      if (e.target.classList && e.target.classList.contains('modal-bg')) { closeModal(); return; }
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });
    /* 인쇄 창을 닫으면 임시 인쇄 영역을 비웁니다 */
    window.addEventListener('afterprint', function () { var pa = $('printArea'); if (pa) pa.innerHTML = ''; });

    /* 방문자 수 (portal-nav.js) */
    window.addEventListener('hm:visit-stats', function (e) { paintVisits(e && e.detail); });
    document.addEventListener('hm:visit-stats', function (e) { paintVisits(e && e.detail); });
    if (window.__hmAppVisitStats) paintVisits(window.__hmAppVisitStats);
  }

  function paintVisits(d) {
    if (!d) return;
    var t = $('visitToday'), n = $('visitTotal');
    if (t) t.textContent = d.today_visits == null ? '–' : Number(d.today_visits).toLocaleString('ko-KR');
    if (n) n.textContent = d.total_visits == null ? '–' : Number(d.total_visits).toLocaleString('ko-KR');
  }

  /* ---------------- 시작 ---------------- */
  async function init() {
    bind();
    buildLockPick();
    var sess = null;
    try { sess = JSON.parse(sessionStorage.getItem(SS_SESSION) || 'null'); } catch (e) {}
    if (sess && sess.pass) {
      try { await unlock(sess.pass, { scope: sess.scope || '' }); return; }
      catch (e) { try { sessionStorage.removeItem(SS_SESSION); } catch (e2) {} }
    }
    showLock('');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
