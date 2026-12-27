/* =====================================================================
   CPC 공동체 — harvestermusicmission/community/app.js
   명단은 data.enc.json (AES-256-GCM + PBKDF2 310,000 / SHA-256) 으로만 보관합니다.
   저장소: Supabase RPC(공동체용) ↔ 이 기기(localStorage) 폴백을 Api 하나로 감쌉니다.
   ===================================================================== */
(function () {
  'use strict';

  var SB_URL = 'https://ucjatlhehtxsynvjvrwb.supabase.co';
  var SB_KEY = 'sb_publishable_Mbq-EqecF3uvYA3XBj8JHw_SpRd4gpD';
  var DATA_URL = 'data.enc.json';
  var DIR_PHOTOS_URL = 'dirphotos.enc.json';      // 교적부 사진을 공동체 교인 id 로 다시 담아 암호화한 파일
  var SB_STORAGE = SB_URL + '/storage/v1/object/community-photos';
  var SB_PUBLIC = SB_URL + '/storage/v1/object/public/community-photos';
  var SS_SESSION = 'cpc_community_session_v1';
  var SS_SUNDAY = 'cpc_community_sunday_v1';
  var LS_LOCAL = 'cpc_community_local_v1';
  var LS_SMS = 'cpc_community_sms_v2_';
  var ADMIN_SCOPE = '__admin__';

  /* 방(공동체) — data.enc.json 의 community.key 와 같은 값 */
  var ROOMS = ['믿음', '소망', '사랑', '생명', '미배정'];
  var REASONS = ['연락 필요', '개인 사정', '건강/병원', '여행/출타', '직장/학업', '가족 돌봄', '환우·양로', '장결·타교회', '기타'];
  var ROLES = ['', '순장', '부순장', '교구장', '교구장·순장'];
  var TITLES = ['명예권사', '은퇴장로', '협동안수집사', '안수집사', '전도사', '목사', '장로', '권사', '집사', '사모', '성도'];

  function defaultSmsFor(key) {
    var pastor = (key === '믿음' || key === '소망') ? '최용진' : '유효석';
    return '안녕하세요 ' + pastor + ' 목사입니다!\n주일날 못뵌거 같아 메시지 드립니다!\n메시지 확인하시면 연락부탁드려요';
  }
  var DEFAULT_SMS = defaultSmsFor('생명');

  var state = {
    pass: '',
    data: null,
    role: 'member',          // 'member' | 'admin'
    scope: '',               // member: 고른 방 key / admin: 전체
    admin: '',               // 관리자 번호 (메모리에만)
    community: '믿음',
    tab: 'attend',           // attend | absent | notice | praise
    district: 'all',
    sun: 'all',
    q: '',
    sunday: '',
    mode: 'local',           // 'cloud' | 'local'
    probed: false,
    pinError: false,         // 서버 입장 코드가 아직 9191로 맞춰지지 않은 상태
    att: {},                 // member_id -> {status, service, reason, note}
    custom: [],
    edits: {},
    hidden: {},
    notices: [],
    praise: [],
    photos: {},              // member key -> 사진 URL | '__deleted__' (서버·이 기기)
    dirPhotos: {},           // member key -> 교적부 사진 dataURL
    dirPhotoState: 'idle'   // idle | loading | ready | fail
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

  /* ---------------- 교인 사진 ----------------
     교적부(../directory/)의 photos.enc.json 은 사진을 명부 행 번호로 담고 있어 공동체 교인 id
     (m-001…)와 바로 맞지 않고, 교적부 자체 비밀번호로 잠겨 있습니다. 그래서 입장 코드로 열리는
     dirphotos.enc.json 하나만 받습니다. 사진 본문은 한 번만 암호화하고 열쇠만 코드별로 감싸 둔
     봉투 형식(v3)이고, 예전 슬롯 형식(v1·v2)도 그대로 읽을 수 있게 둡니다. */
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
      var res = await fetch(DIR_PHOTOS_URL + '?v=20261207a', { credentials: 'omit' });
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
    render();
  }
  function photoKey(m) { return String(m && m.custom ? m.rawId : (m && m.id)); }
  function photoURLOf(m) {
    var key = photoKey(m), p = state.photos[key];
    if (p === '__deleted__') return '';
    if (p) return p;
    return state.dirPhotos[key] || '';
  }
  function photoSourceOf(m) {
    var key = photoKey(m), p = state.photos[key];
    if (p === '__deleted__') return 'deleted';
    if (p) return 'server';
    if (state.dirPhotos[key]) return 'dir';
    return 'none';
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
  function lastSunday() {
    var d = new Date(); d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - d.getDay());
    return isoOf(d);
  }
  var DOW = ['주일', '월', '화', '수', '목', '금', '토'];
  function fmtSunday(iso) {
    var d = parseISO(iso);
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + DOW[d.getDay()] + ')';
  }
  function fmtDateShort(iso) {
    var d = parseISO(iso);
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
  }
  function fmtWhen(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d)) return '';
    var ampm = d.getHours() < 12 ? '오전' : '오후';
    var h = d.getHours() % 12; if (h === 0) h = 12;
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + ampm + ' ' + h + ':' + ('0' + d.getMinutes()).slice(-2);
  }
  function fmtDay(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d)) return '';
    return (d.getMonth() + 1) + '/' + d.getDate();
  }
  function digits(phone) {
    var d = String(phone || '').replace(/\D/g, '');
    if (d.length === 11 && d.charAt(0) === '1') d = d.slice(1);
    return d.length === 10 ? d : '';
  }
  function telHref(phone) {
    var d = digits(phone);
    return d ? 'tel:+1' + d : '';
  }
  function smsHref(phone, body) {
    var d = digits(phone);
    if (!d) return '';
    return 'sms:+1' + d + '&body=' + encodeURIComponent(body);
  }
  function ytId(url) {
    var u = String(url || '').trim();
    var m = u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?[^#]*v=|embed\/|shorts\/|live\/))([A-Za-z0-9_-]{6,})/);
    if (m) return m[1];
    if (/^[A-Za-z0-9_-]{11}$/.test(u)) return u;
    return '';
  }
  function ytWatch(url) {
    var id = ytId(url);
    return id ? 'https://www.youtube.com/watch?v=' + id : String(url || '');
  }
  function jikbunOf(name) {
    var found = [];
    String(name || '').split('/').forEach(function (part) {
      var p = part.replace(/\([^)]*\)/g, ' ').replace(/\*+/g, ' ').trim();
      for (var i = 0; i < TITLES.length; i++) {
        var t = TITLES[i];
        if (p.length >= t.length && p.slice(-t.length) === t) {
          if (found.indexOf(t) < 0) found.push(t);
          break;
        }
      }
    });
    return found.join('·');
  }
  function commName(key) {
    return key === '미배정' ? '미배정' : key + ' 공동체';
  }
  function normCommunity(v) {
    var s = String(v == null ? '' : v).trim();
    s = s.replace(/\s*공동체$/, '');
    if (s === '순미정자' || s === '미정') s = '미배정';
    return s;
  }

  var toastTimer = null;
  function toast(msg, bad) {
    var el = $('toast');
    el.textContent = msg;
    el.className = 'toast on' + (bad ? ' bad' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.className = 'toast'; }, 2600);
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
    return /invalid_pin|invalid_entry_pin|invalid_admin_pin|28000|401|403/i.test(m);
  }
  /* 읽기·출석 쓰기에 쓰는 입장 코드 — 관리자 모드에서는 관리자 번호도 서버가 받아 줍니다. */
  function rpcPin() { return state.role === 'admin' ? (state.admin || state.pass) : state.pass; }
  function errText(e) {
    var m = String((e && e.message) || e);
    if (m === 'invalid_entry_pin') return '입장 코드가 맞지 않습니다.';
    if (m === 'invalid_admin_pin') return '관리자 번호가 맞지 않습니다.';
    if (m === 'missing_field') return '필수 항목을 채워 주세요.';
    if (m === 'not_found') return '가정 정보를 찾지 못했습니다. 새로 고침한 뒤 다시 시도해 주세요.';
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return '서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.';
    return m;
  }

  /* ---------------- 이 기기 저장 (localStorage 폴백) ---------------- */
  function localDB() {
    try { return JSON.parse(localStorage.getItem(LS_LOCAL) || '{}') || {}; } catch (e) { return {}; }
  }
  function localSave(db) {
    try { localStorage.setItem(LS_LOCAL, JSON.stringify(db)); } catch (e) {}
  }
  function localFeed(sunday) {
    var db = localDB();
    var st = (db.status && db.status[sunday]) || {};
    return {
      status: Object.keys(st).map(function (k) {
        var r = st[k] || {};
        return { member_id: k, sunday_date: sunday, status: r.status, service_no: r.service, reason: r.reason, note: r.note, created_at: r.at };
      }),
      custom: db.custom || [],
      edits: Object.keys(db.edits || {}).map(function (k) { return db.edits[k]; }),
      hidden: Object.keys(db.hidden || {}).map(function (k) { return { member_id: k }; }),
      notices: db.notices || [],
      praise: db.praise || [],
      photos: db.photos || {}
    };
  }

  /* ---------------- 저장소 어댑터 (cloud / local) ---------------- */
  var Api = {
    async feed(pin, sunday) {
      var j = await rpc('get_community_feed', { p_pin: rpcPin(), p_sunday: sunday });
      return j || {};
    },
    async setAttendance(m, rec) {
      if (state.mode === 'cloud') {
        await rpc('set_community_attendance', {
          p_pin: rpcPin(),
          p_sunday: state.sunday,
          p_community: state.community,
          p_member_id: String(m.custom ? m.rawId : m.id),
          p_status: rec.status,
          p_service_no: rec.service || '',
          p_reason: rec.reason || '',
          p_note: rec.note || ''
        });
        return;
      }
      var db = localDB();
      db.status = db.status || {};
      db.status[state.sunday] = db.status[state.sunday] || {};
      db.status[state.sunday][m.id] = {
        status: rec.status, service: rec.service || '', reason: rec.reason || '', note: rec.note || '',
        at: new Date().toISOString()
      };
      localSave(db);
    },
    async addMember(o) {
      if (state.mode === 'cloud') {
        await rpc('add_community_member', {
          p_admin_pin: state.admin, p_community: o.community, p_district: o.district,
          p_sun: o.sun, p_name: o.name, p_phone: o.phone, p_role: o.role
        });
        return;
      }
      var db = localDB();
      db.custom = db.custom || [];
      db.seq = (db.seq || 0) + 1;
      db.custom.push({ id: db.seq, community: o.community, district: o.district, sun: o.sun, name: o.name, phone: o.phone, role: o.role });
      localSave(db);
    },
    async updateMember(m, o) {
      if (state.mode === 'cloud') {
        await rpc('update_community_member', {
          p_admin_pin: state.admin,
          p_member_id: String(m.custom ? m.rawId : m.id),
          p_community: o.community, p_district: o.district, p_sun: o.sun,
          p_name: o.name, p_phone: o.phone, p_role: o.role
        });
        return;
      }
      var db = localDB();
      if (m.custom) {
        (db.custom || []).forEach(function (c) {
          if (String(c.id) === String(m.rawId)) {
            c.community = o.community; c.district = o.district; c.sun = o.sun;
            c.name = o.name; c.phone = o.phone; c.role = o.role;
          }
        });
      } else {
        db.edits = db.edits || {};
        db.edits[m.id] = { member_id: m.id, community: o.community, district: o.district, sun: o.sun, name: o.name, phone: o.phone, role: o.role };
      }
      localSave(db);
    },
    async deleteMember(m) {
      if (state.mode === 'cloud') {
        await rpc('delete_community_member', { p_admin_pin: state.admin, p_member_id: String(m.custom ? m.rawId : m.id) });
        return;
      }
      var db = localDB();
      if (m.custom) {
        db.custom = (db.custom || []).filter(function (c) { return String(c.id) !== String(m.rawId); });
      } else {
        db.hidden = db.hidden || {};
        db.hidden[m.id] = true;
      }
      localSave(db);
    },
    async restoreMember(id) {
      if (state.mode === 'cloud') {
        await rpc('restore_community_member', { p_admin_pin: state.admin, p_member_id: String(id) });
        return;
      }
      var db = localDB();
      if (db.hidden) delete db.hidden[id];
      localSave(db);
    },
    async addNotice(o) {
      if (state.mode === 'cloud') {
        await rpc('add_community_notice', {
          p_admin_pin: state.admin, p_community: o.community,
          p_title: o.title, p_body: o.body, p_author: o.author
        });
        return;
      }
      var db = localDB();
      db.notices = db.notices || [];
      db.seq = (db.seq || 0) + 1;
      db.notices.unshift({
        id: db.seq, community: o.community, title: o.title, body: o.body,
        author: o.author || '관리자', created_at: new Date().toISOString()
      });
      localSave(db);
    },
    async deleteNotice(id) {
      if (state.mode === 'cloud') {
        await rpc('delete_community_notice', { p_admin_pin: state.admin, p_id: id });
        return;
      }
      var db = localDB();
      db.notices = (db.notices || []).filter(function (n) { return String(n.id) !== String(id); });
      localSave(db);
    },
    async addPraise(o) {
      if (state.mode === 'cloud') {
        await rpc('add_community_praise_link', {
          p_admin_pin: state.admin, p_community: o.community,
          p_title: o.title, p_url: o.url, p_note: o.note, p_author: o.author
        });
        return;
      }
      var db = localDB();
      db.praise = db.praise || [];
      db.seq = (db.seq || 0) + 1;
      db.praise.unshift({
        id: db.seq, community: o.community, title: o.title, url: o.url, note: o.note,
        author: o.author || '관리자', created_at: new Date().toISOString()
      });
      localSave(db);
    },
    async deletePraise(id) {
      if (state.mode === 'cloud') {
        await rpc('delete_community_praise_link', { p_admin_pin: state.admin, p_id: id });
        return;
      }
      var db = localDB();
      db.praise = (db.praise || []).filter(function (p) { return String(p.id) !== String(id); });
      localSave(db);
    },
    async setMemberPhoto(key, url) {
      if (state.mode === 'cloud') {
        await rpc('set_community_member_photo', { p_pin: rpcPin(), p_member_id: String(key), p_photo_url: url });
        return;
      }
      var db = localDB();
      db.photos = db.photos || {};
      db.photos[key] = url;
      localSave(db);
    },
    async deleteMemberPhoto(key) {
      if (state.mode === 'cloud') {
        await rpc('delete_community_member_photo', { p_pin: rpcPin(), p_member_id: String(key) });
        return;
      }
      var db = localDB();
      if (db.photos) delete db.photos[key];
      localSave(db);
    }
  };

  /* ---------------- 사진 저장소(Supabase Storage) ---------------- */
  function storagePathOf(url) {
    var base = SB_PUBLIC + '/', u = String(url || '');
    if (u.indexOf(base) !== 0) return '';
    var path = u.slice(base.length).split('?')[0].split('#')[0];
    try { return decodeURIComponent(path); } catch (e) { return path; }
  }
  function storageDelete(url) {
    var path = storagePathOf(url);
    if (!path) return Promise.resolve(false);
    var url2 = SB_STORAGE + '/' + path.split('/').map(encodeURIComponent).join('/');
    return fetch(url2, {
      method: 'DELETE',
      headers: { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + SB_KEY },
      cache: 'no-store'
    }).then(function (res) { return res.ok; }).catch(function () { return false; });
  }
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
  /* 긴 변 max px · JPEG quality 로 줄입니다. (아이폰 HEIC도 Safari가 JPEG로 넘겨 줍니다) */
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
            cv.toBlob(function (b) {
              if (b) resolve(b); else reject(new Error('사진을 변환하지 못했습니다.'));
            }, 'image/jpeg', quality);
          } else {
            reject(new Error('이 브라우저에서는 사진을 줄일 수 없습니다.'));
          }
        } catch (e) { URL.revokeObjectURL(url); reject(e); }
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('이 사진은 열 수 없습니다. JPG로 다시 시도해 주세요.'));
      };
      img.src = url;
    });
  }
  function blobToDataURL(blob) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(String(r.result || '')); };
      r.onerror = function () { reject(new Error('사진을 저장하지 못했습니다.')); };
      r.readAsDataURL(blob);
    });
  }
  function dataURLtoBlob(dataUrl) {
    var parts = String(dataUrl || '').split(','), mime = (parts[0].match(/:(.*?);/) || [])[1] || 'image/jpeg';
    var bin = atob(parts[1] || ''), n = bin.length, u8 = new Uint8Array(n);
    for (var i = 0; i < n; i++) u8[i] = bin.charCodeAt(i);
    return new Blob([u8], { type: mime });
  }

  /* ---------------- 피드 정규화 ---------------- */
  function idOf(r) { return r ? (r.member_id != null ? r.member_id : (r.memberId != null ? r.memberId : r.mid)) : ''; }
  function svcStr(r) {
    var v = r.service_no;
    if (v == null) v = r.serviceNo;
    if (v == null) v = r.service;
    return v == null ? '' : String(v);
  }
  function normRec(r) {
    var st = String(r.status == null ? '' : r.status).trim().toLowerCase();
    var status = '';
    if (st === 'attend' || st === '출석' || st === '1' || st === 'o' || st === 'true' || st === '참석') status = 'attend';
    else if (st === 'absent' || st === '결석' || st === '0' || st === 'x' || st === 'false') status = 'absent';
    else if (st) status = 'absent';
    return {
      status: status,
      service: svcStr(r),
      reason: String(r.reason == null ? (r.reason_category || r.reasonCategory || '') : r.reason),
      note: String(r.note == null ? (r.reason_detail || r.reasonDetail || '') : r.note),
      at: r.created_at || r.updated_at || ''
    };
  }
  function normCustom(r) {
    if (!r) return null;
    var raw = r.id != null ? r.id : r.custom_id;
    var sid = String(raw);
    return {
      id: /^c[-_]/.test(sid) ? sid : 'c' + sid, rawId: raw,
      community: normCommunity(r.community || r.community_key),
      district: r.district || '', sun: r.sun || r.su || '',
      name: r.name || '', phone: r.phone || '', role: r.role || ''
    };
  }
  function normEdit(r) {
    return {
      member_id: String(idOf(r) || ''),
      community: normCommunity(r.community || r.community_key),
      district: r.district == null ? '' : r.district,
      sun: (r.sun == null ? '' : r.sun) || (r.su == null ? '' : r.su),
      name: r.name || '', phone: r.phone || '', role: r.role || ''
    };
  }
  function normNotice(r) {
    if (!r) return null;
    return {
      id: r.id, community: normCommunity(r.community || r.community_key),
      title: r.title || '', body: r.body || '', author: r.author || '관리자',
      created_at: r.created_at || r.createdAt || '', pinned: !!r.pinned
    };
  }
  function normPraise(r) {
    if (!r) return null;
    return {
      id: r.id, community: normCommunity(r.community || r.community_key),
      title: r.title || '', url: r.url || r.youtube_url || r.youtubeUrl || r.link || '',
      note: r.note || '', author: r.author || '관리자',
      created_at: r.created_at || r.createdAt || ''
    };
  }
  function applyFeed(j, sunday) {
    var seeds = (state.data && state.data.seeds && state.data.seeds[sunday]) || {};
    var att = {};
    Object.keys(seeds).forEach(function (k) { att[k] = normRec(seeds[k]); });
    (j.status || []).forEach(function (r) {
      var mid = idOf(r);
      if (!mid) return;
      var day = r.sunday_date || r.sunday || r.date || '';
      if (day && String(day).slice(0, 10) !== String(sunday)) return;
      att[String(mid)] = normRec(r);
    });
    state.att = att;
    state.custom = (j.custom || []).map(normCustom).filter(Boolean);
    state.edits = {};
    (j.edits || []).forEach(function (r) {
      var id = idOf(r);
      if (id == null || id === '') return;
      state.edits[String(id)] = normEdit(r);
    });
    state.hidden = {};
    (j.hidden || []).forEach(function (r) {
      var id = (typeof r === 'string') ? r : idOf(r);
      if (id == null || id === '') return;
      var s = String(id);
      state.hidden[s] = true;
      if (/^\d+$/.test(s)) state.hidden['c' + s] = true;
    });
    state.notices = (j.notices || []).map(normNotice).filter(Boolean);
    state.praise = (j.praise || []).map(normPraise).filter(Boolean);
    state.photos = {};
    var ph = j.photos || {};
    Object.keys(ph).forEach(function (k) {
      var v = ph[k];
      if (typeof v === 'string' && v) state.photos[String(k)] = v;
    });
  }

  async function loadFeed(opts) {
    opts = opts || {};
    if (!state.pass) return;
    if (state.mode === 'local' && state.probed && !opts.probe) {
      applyFeed(localFeed(state.sunday), state.sunday);
      render();
      if (opts.toast) toast('이 기기에 저장된 내용을 불러왔습니다.');
      return;
    }
    try {
      var j = await Api.feed(state.pass, state.sunday);
      state.mode = 'cloud';
      state.probed = true;
      state.pinError = false;
      applyFeed(j, state.sunday);
      render();
      if (opts.toast) toast('최신 명단으로 새로 고쳤습니다.');
    } catch (e) {
      if (isPinError(e)) {
        state.mode = 'local';
        state.probed = true;
        state.pinError = state.role !== 'admin';
        applyFeed(localFeed(state.sunday), state.sunday);
        render();
        toast(state.pinError ? '서버 입장 코드가 아직 맞지 않아 이 기기에 저장합니다.' : errText(e), true);
        return;
      }
      if (state.mode === 'cloud' && !isMissing(e)) {
        render();
        toast(errText(e), true);
        return;
      }
      state.mode = 'local';
      state.probed = true;
      applyFeed(localFeed(state.sunday), state.sunday);
      render();
      if (opts.toast) toast('이 기기에 저장된 내용을 불러왔습니다.');
    }
  }
  async function reloadAfterWrite() {
    await loadFeed({ quiet: true });
  }

  /* ---------------- 데이터 다루기 ---------------- */
  function communities() { return (state.data && state.data.communities) || []; }
  function communityByKey(key) {
    var hit = null;
    communities().forEach(function (c) { if (!hit && c.key === key) hit = c; });
    return hit;
  }
  function membersOf(key) {
    var c = communityByKey(key), out = [];
    if (!c) return out;
    (c.members || []).forEach(function (m) {
      if (state.hidden[m.id]) return;
      var e = state.edits[m.id] || null;
      var nm = e ? e.name : m.name;
      out.push({
        id: m.id, rawId: m.id, custom: false,
        name: nm,
        phone: (e ? e.phone : m.phone) || '',
        district: e ? (e.district == null ? m.district : e.district) : m.district,
        sun: e ? (e.sun == null ? m.sun : e.sun) : m.sun,
        role: e ? (e.role || '') : (m.role || ''),
        jikbun: jikbunOf(nm) || m.jikbun || ''
      });
    });
    (state.custom || []).forEach(function (c2) {
      if (c2.community !== key) return;
      if (state.hidden[c2.id]) return;
      out.push({
        id: c2.id, rawId: c2.rawId, custom: true,
        name: c2.name, phone: c2.phone || '',
        district: c2.district || '', sun: c2.sun || '',
        role: c2.role || '', jikbun: jikbunOf(c2.name)
      });
    });
    return out;
  }
  function memberById(key, mid) {
    var hit = null;
    membersOf(key).forEach(function (m) { if (!hit && String(m.id) === String(mid)) hit = m; });
    return hit;
  }
  function rawMemberById(id) {
    var hit = null;
    communities().forEach(function (c) {
      (c.members || []).forEach(function (m) {
        if (!hit && String(m.id) === String(id)) hit = { member: m, community: c.key };
      });
    });
    return hit;
  }
  function statsOf(key) {
    var list = membersOf(key), a = 0, b = 0;
    list.forEach(function (m) {
      var r = state.att[m.id];
      if (!r) return;
      if (r.status === 'attend') a++;
      else if (r.status === 'absent') b++;
    });
    return { total: list.length, attend: a, absent: b, unset: Math.max(0, list.length - a - b) };
  }
  function leaderCount(key) {
    var n = 0;
    membersOf(key).forEach(function (m) { if ((m.role || '').indexOf('순장') >= 0) n++; });
    return n;
  }
  function filtered(key) {
    var list = membersOf(key);
    if (state.district !== 'all') list = list.filter(function (m) { return m.district === state.district; });
    if (state.sun !== 'all') list = list.filter(function (m) { return m.sun === state.sun; });
    var q = state.q.trim();
    if (q) list = list.filter(function (m) {
      return m.name.indexOf(q) >= 0 || (m.phone || '').indexOf(q) >= 0 ||
        (m.jikbun || '').indexOf(q) >= 0 || (m.role || '').indexOf(q) >= 0;
    });
    return list;
  }
  function groupsOf(list, key) {
    var c = communityByKey(key), out = [], map = {};
    if (!c || !(c.districts || []).length) {
      var arr = list.slice().sort(function (a, b) { return a.name.localeCompare(b.name, 'ko'); });
      if (arr.length) out.push({ title: '가나다순', sub: '', list: arr });
      return out;
    }
    var districts = (c.districts || []).slice(), suns = (c.suns || []).slice();
    list.forEach(function (m) {
      var d = m.district || '교구 미지정', s = m.sun || '순 미지정';
      var k = d + '|' + s;
      if (!map[k]) { map[k] = { title: d + ' ' + s, district: d, sun: s, list: [] }; out.push(map[k]); }
      map[k].list.push(m);
    });
    out.sort(function (a, b) {
      var ia = districts.indexOf(a.district), ib = districts.indexOf(b.district);
      if (ia < 0) ia = 90; if (ib < 0) ib = 90;
      if (ia !== ib) return ia - ib;
      var ja = suns.indexOf(a.sun), jb = suns.indexOf(b.sun);
      if (ja < 0) ja = 90; if (jb < 0) jb = 90;
      return ja - jb;
    });
    out.forEach(function (g) {
      var lead = null;
      g.list.forEach(function (m) { if (!lead && (m.role || '').indexOf('순장') >= 0) lead = m; });
      g.sub = lead ? '순장 ' + lead.name : '';
    });
    return out;
  }
  function isAdmin() { return state.role === 'admin' && !!state.admin; }
  function scopeLabel() {
    if (state.role === 'admin') return '관리자 (목사님) · 5개 공동체';
    return commName(state.community) + ' · 공동체장';
  }
  function storeBadge() {
    if (state.mode === 'cloud') return '<span class="store-badge cloud">☁️ 클라우드에 저장</span>';
    if (state.pinError) return '<span class="store-badge local" title="서버 공동체 저장소의 입장 코드가 아직 9191로 맞춰지지 않았습니다. 지금은 이 기기에만 저장됩니다.">서버 코드 확인 필요 · 이 기기에 저장</span>';
    return '<span class="store-badge local" title="서버에 연결되지 않아 이 기기에 저장합니다.">이 기기에만 저장</span>';
  }

  /* ---------------- 잠금 / 입장 ---------------- */
  var lockPick = '';

  function buildLockPick() {
    var box = $('deptPick');
    if (!box) return;
    var html = '';
    ROOMS.slice(0, 4).forEach(function (k) {
      html += '<button type="button" class="dept" data-scope="' + esc(k) + '" role="radio" aria-checked="false">' + esc(commName(k)) + '</button>';
    });
    html += '<button type="button" class="dept wide" data-scope="미배정" role="radio" aria-checked="false">미배정<span class="dsub">순미정자 · 아직 순이 없는 가정</span></button>';
    html += '<button type="button" class="dept admin wide" data-scope="' + ADMIN_SCOPE + '" role="radio" aria-checked="false">🔐 관리자 (목사님)<span class="dsub">전체 5개 방 · 공지·명단 관리</span></button>';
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
    if (!res.ok) throw new Error('명단 자료를 불러오지 못했습니다. (' + res.status + ')');
    var payload = await res.json();
    var out;
    try { out = await decryptAny(payload, pass); } catch (e) { throw new Error('bad_pass'); }
    var data = out.data;
    if (!data || !data.communities) throw new Error('명단 자료 형식이 올바르지 않습니다.');
    if (opts.scope === ADMIN_SCOPE && out.role !== 'admin') throw new Error('admin_required');

    state.data = data;
    state.pass = data.entry_pin || pass;
    state.role = out.role === 'admin' ? 'admin' : 'member';
    state.admin = state.role === 'admin' ? pass : '';
    state.scope = opts.scope || '';
    if (state.role === 'admin') {
      state.community = ROOMS[0];
    } else {
      var ok = communities().some(function (c) { return c.key === state.scope; });
      state.community = ok ? state.scope : (communities()[0] ? communities()[0].key : ROOMS[0]);
    }
    try {
      sessionStorage.setItem(SS_SESSION, JSON.stringify({ pass: pass, scope: opts.scope || '' }));
    } catch (e) {}
    enterApp();
    if (state.role === 'admin' && opts.scope && opts.scope !== ADMIN_SCOPE) {
      toast('관리자 번호로 열었습니다. 5개 방을 모두 볼 수 있습니다.');
    }
    loadDirPhotos(pass);
  }

  function enterApp() {
    document.body.classList.remove('locked');
    $('lockScreen').hidden = true;
    $('app').hidden = false;
    var saved = '';
    try { saved = sessionStorage.getItem(SS_SUNDAY) || ''; } catch (e) {}
    buildSundayOptions();
    var opts = Array.prototype.map.call($('sundaySelect').options, function (o) { return o.value; });
    state.sunday = opts.indexOf(saved) >= 0 ? saved : lastSunday();
    $('sundaySelect').value = state.sunday;
    render();
    loadFeed({ toast: false });
  }

  function lockApp() {
    try { sessionStorage.removeItem(SS_SESSION); } catch (e) {}
    state.pass = ''; state.data = null; state.admin = ''; state.role = 'member'; state.scope = '';
    state.att = {}; state.custom = []; state.edits = {}; state.hidden = {}; state.notices = []; state.praise = [];
    state.mode = 'local'; state.probed = false;
    state.photos = {}; state.dirPhotos = {}; state.dirPhotoState = 'idle';
    location.reload();
  }

  /* ---------------- 렌더 ---------------- */
  function buildSundayOptions() {
    var base = parseISO(lastSunday()), sel = $('sundaySelect'), i, d, html = '';
    var last = lastSunday();
    var next = (function () { var x = parseISO(last); x.setDate(x.getDate() + 7); return isoOf(x); })();
    for (i = -8; i <= 2; i++) {
      d = new Date(base.getTime()); d.setDate(d.getDate() + i * 7);
      var iso = isoOf(d);
      var mark = '';
      if (iso === last) mark = todayISO() === last ? ' · 오늘' : ' · 지난 주일';
      else if (iso === next) mark = ' · 다음 주일';
      html += '<option value="' + iso + '">' + esc(fmtSunday(iso) + mark) + '</option>';
    }
    sel.innerHTML = html;
  }

  function buildRoomTabs() {
    var nav = $('roomTabs'), html = '';
    var list = state.role === 'admin' ? ROOMS.slice() : ROOMS.filter(function (k) { return k === state.community; });
    list.forEach(function (k) {
      var st = statsOf(k);
      html += '<button class="tab' + (k === state.community ? ' on' : '') + '" role="tab" data-room="' + esc(k) + '">' +
        esc(commName(k)) + '<span class="cnt">' + st.total + '</span>' +
        (st.absent ? '<span class="tab-abs" title="이 주일 결석 ' + st.absent + '가정">' + st.absent + '</span>' : '') +
        '</button>';
    });
    nav.innerHTML = html;
    nav.hidden = list.length <= 1;
  }

  function buildFnTabs() {
    var nav = $('fnTabs'), key = state.community;
    var st = statsOf(key);
    var nc = state.notices.filter(function (n) { return n.community === key; }).length;
    var pc = state.praise.filter(function (p) { return p.community === key; }).length;
    var tabs = [
      { k: 'attend', b: '✅', n: '출석·결석', c: 0 },
      { k: 'absent', b: '💬', n: '결석자·문자', c: st.absent },
      { k: 'notice', b: '📢', n: '공지사항', c: nc },
      { k: 'praise', b: '🎵', n: '찬양음원', c: pc }
    ];
    var html = '';
    tabs.forEach(function (t) {
      html += '<button class="ftab' + (t.k === state.tab ? ' on' : '') + '" role="tab" data-ftab="' + t.k + '" aria-selected="' + (t.k === state.tab) + '">' +
        '<b>' + t.b + '</b>' + t.n + (t.c ? '<span class="fn">' + t.c + '</span>' : '') + '</button>';
    });
    nav.innerHTML = html;
  }

  function render() {
    buildRoomTabs();
    buildFnTabs();
    var bar = $('adminBar');
    if (bar) bar.hidden = !isAdmin();
    var psb = $('adminPhotoSyncBtn');
    if (psb) {
      var pend = 0;
      if (isAdmin()) Object.keys(state.dirPhotos).forEach(function (k) { if (!state.photos[k]) pend++; });
      psb.hidden = !(isAdmin() && state.dirPhotoState === 'ready');
      psb.textContent = '📷 교적부 사진 동기화' + (pend ? ' (' + pend + ')' : '');
      psb.title = state.dirPhotoState === 'ready'
        ? '교적부 사진을 공동체 서버에 올려 모든 기기에서 보이게 합니다.'
        : '교적부 사진을 불러오는 중입니다.';
    }
    var st = $('scopeText');
    if (st) st.textContent = scopeLabel() + ' · 명단 · 출석 체크';
    var ss = $('storeState');
    if (ss) ss.innerHTML = storeBadge();
    var sb = $('searchBar');
    if (sb) {
      sb.hidden = !(state.tab === 'attend' || state.tab === 'absent');
      if ($('searchInput').value !== state.q) $('searchInput').value = state.q;
      $('searchClear').hidden = !state.q;
      $('searchInput').placeholder = state.tab === 'absent' ? '결석자 이름 · 전화번호 검색' : '이름 · 전화번호 · 직분 검색';
    }
    renderPanel();
  }

  function renderPanel() {
    var p = $('panel');
    if (!p) return;
    if (!state.data) { p.innerHTML = '<div class="empty">명단을 불러오는 중입니다…</div>'; return; }
    if (state.tab === 'absent') renderAbsent();
    else if (state.tab === 'notice') renderNotice();
    else if (state.tab === 'praise') renderPraise();
    else renderAttend();
  }

  function summaryHTML(st) {
    return '<div class="att-sum">' +
      '<b>' + esc(fmtSunday(state.sunday)) + '</b>' +
      '<span class="sep">|</span>' +
      '<span class="ok">출석 <b>' + st.attend + '</b></span>' +
      '<span class="no">결석 <b>' + st.absent + '</b></span>' +
      '<span class="un">미체크 <b>' + st.unset + '</b></span>' +
      '</div>';
  }

  function chipsHTML(key) {
    var c = communityByKey(key);
    if (!c || !(c.districts || []).length) return '';
    var all = membersOf(key);
    var dcount = {}, scount = {};
    all.forEach(function (m) {
      dcount[m.district] = (dcount[m.district] || 0) + 1;
      scount[m.sun] = (scount[m.sun] || 0) + 1;
    });
    var html = '<div class="frow"><div class="fchips"><span class="lbl">교구</span>' +
      '<button class="fchip' + (state.district === 'all' ? ' on' : '') + '" data-f="district" data-v="all">전체<span class="c">' + all.length + '</span></button>';
    (c.districts || []).forEach(function (d) {
      html += '<button class="fchip' + (state.district === d ? ' on' : '') + '" data-f="district" data-v="' + esc(d) + '">' + esc(d) +
        '<span class="c">' + (dcount[d] || 0) + '</span></button>';
    });
    html += '</div></div>';
    html += '<div class="frow"><div class="fchips"><span class="lbl">순</span>' +
      '<button class="fchip' + (state.sun === 'all' ? ' on' : '') + '" data-f="sun" data-v="all">전체<span class="c">' + all.length + '</span></button>';
    (c.suns || []).forEach(function (s) {
      html += '<button class="fchip' + (state.sun === s ? ' on' : '') + '" data-f="sun" data-v="' + esc(s) + '">' + esc(s) +
        '<span class="c">' + (scount[s] || 0) + '</span></button>';
    });
    html += '</div></div>';
    return html;
  }

  function recLine(rec) {
    if (!rec || !rec.status) return '미체크';
    if (rec.status === 'attend') {
      var svc = String(rec.service || '').split(',').filter(Boolean);
      return '<b>' + esc(svc.length ? svc.join('·') + '부 출석' : '출석') + '</b>';
    }
    var out = '<b class="bad">결석</b>' + (rec.reason ? ' · ' + esc(rec.reason) : '');
    if (isAdmin() && rec.note) out += '<span class="rnote"> · ' + esc(rec.note) + '</span>';
    return out;
  }

  function avatarHTML(m, extra) {
    var url = photoURLOf(m);
    var key = photoKey(m);
    var has = !!url;
    var kind = photoSourceOf(m);
    return '<button type="button" class="pav' + (has ? ' has' : '') + (extra ? ' ' + extra : '') + '" data-act="photo" data-mid="' + esc(m.id) + '"' +
      ' aria-label="' + esc(m.name) + ' 사진 보기·관리" title="' + (kind === 'dir' ? '교적부 사진' : kind === 'server' ? '공동체 사진' : kind === 'deleted' ? '사진 지움' : '사진 없음') + '">' +
      (has ? '<img src="' + esc(url) + '" alt="" loading="lazy" data-photo-key="' + esc(key) + '">'
           : '<span class="pini" aria-hidden="true">' + esc(initialOf(m.name)) + '</span>') +
      '<span class="pcam" aria-hidden="true">📷</span></button>';
  }

  function cardHTML(m) {
    var rec = state.att[m.id];
    var att = rec && rec.status === 'attend';
    var abs = rec && rec.status === 'absent';
    var svc = att ? String(rec.service || '') : '';
    var href = telHref(m.phone);
    var meta = [m.district, m.sun, m.jikbun].filter(Boolean).map(esc).join(' · ');
    var html = '<article class="mcard' + (att ? ' is-attend' : abs ? ' is-absent' : '') + '" data-mid="' + esc(m.id) + '">';
    html += '<div class="mhead">' + avatarHTML(m) + '<div class="mhbody">';
    html += '<div class="mname">' + esc(m.name) +
      (m.role ? '<span class="chip role">' + esc(m.role) + '</span>' : '') +
      (m.custom ? '<span class="chip new">추가</span>' : '') + '</div>';
    html += '<div class="meta">' + meta + '</div>';
    html += '</div></div>';
    html += href ? '<a class="mphone" href="' + href + '">' + esc(m.phone) + '</a>'
                 : '<span class="mphone none">연락처 없음</span>';
    html += '<div class="att-row">';
    ['1', '2', '3'].forEach(function (n) {
      var on = svc.split(',').indexOf(n) >= 0;
      html += '<button type="button" class="att' + (on ? ' on' : '') + '" data-act="attend" data-svc="' + n + '" data-mid="' + esc(m.id) +
        '" aria-pressed="' + (on ? 'true' : 'false') + '">' + n + '부</button>';
    });
    html += '<button type="button" class="att abs' + (abs ? ' on' : '') + '" data-act="absent" data-mid="' + esc(m.id) +
      '" aria-pressed="' + (abs ? 'true' : 'false') + '">결석</button>';
    html += '</div>';
    html += '<div class="rec">' + recLine(rec) + '</div>';
    if (isAdmin()) {
      html += '<div class="mactions">' +
        '<button class="btn-sm gold" data-act="edit-member" data-mid="' + esc(m.id) + '">✏️ 수정</button>' +
        '<button class="btn-sm danger" data-act="del-member" data-mid="' + esc(m.id) + '">✕ 삭제</button>' +
        '</div>';
    }
    html += '</article>';
    return html;
  }

  function renderAttend() {
    var key = state.community, st = statsOf(key);
    var groups = groupsOf(filtered(key), key);
    var html = '<div class="team-head"><div><div class="team-title">' + esc(commName(key)) + '</div>' +
      '<div class="team-sub">가정 ' + st.total + ' · 순장 ' + leaderCount(key) + '명</div></div>' +
      '<div class="th-tools">' + (isAdmin() ? '<button class="btn tiny gold" data-act="add-member">+ 교인 추가</button>' : '') + '</div></div>';
    html += summaryHTML(st);
    html += chipsHTML(key);
    if (!groups.length) {
      html += '<div class="empty">' + (state.q ? '“‘' + esc(state.q) + '”에 해당하는 가정이 없습니다.' : '등록된 가정이 없습니다.') + '</div>';
    } else {
      groups.forEach(function (g) {
        html += '<div class="ghead"><span class="gt">' + esc(g.title) + '</span>' +
          (g.sub ? '<span class="gs">' + esc(g.sub) + '</span>' : '') +
          '<span class="line"></span><span class="gc">' + g.list.length + '가정</span></div>';
        html += '<div class="mgrid">';
        g.list.forEach(function (m) { html += cardHTML(m); });
        html += '</div>';
      });
    }
    $('panel').innerHTML = html;
  }

  function acardHTML(m) {
    var rec = state.att[m.id] || {};
    var body = buildSms(m);
    var tel = telHref(m.phone);
    var sms = smsHref(m.phone, body);
    var html = '<article class="acard" data-mid="' + esc(m.id) + '">';
    html += '<div class="top">' + avatarHTML(m, 'sm') +
      '<span class="aname">' + esc(m.name) + '</span>' +
      '<span class="chip abs">' + esc(rec.reason || '연락 필요') + '</span>' +
      '<button class="xbtn" style="margin-left:auto" data-act="absent" data-mid="' + esc(m.id) + '" aria-label="결석 사유 변경">✏️</button></div>';
    html += '<div class="ameta">' + [m.district, m.sun, m.jikbun, m.role].filter(Boolean).map(esc).join(' · ') + '</div>';
    html += tel ? '<div class="aphone">' + esc(m.phone) + '</div>' : '<div class="aphone none">연락처 없음</div>';
    if (isAdmin() && rec.note) html += '<div class="anote">' + esc(rec.note) + '</div>';
    html += '<div class="abtns">' +
      (tel ? '<a class="tel" href="' + tel + '">📞 전화</a>' : '<a class="tel off">📞 전화</a>') +
      (sms ? '<a class="sms" href="' + sms + '">💬 문자</a>' : '<a class="sms off">💬 문자</a>') +
      '</div>';
    html += '</article>';
    return html;
  }

  function renderAbsent() {
    var key = state.community, st = statsOf(key);
    var list = filtered(key).filter(function (m) { var r = state.att[m.id]; return r && r.status === 'absent'; });
    var groups = groupsOf(list, key);
    var html = '<div class="team-head"><div><div class="team-title">결석자 · 문자</div>' +
      '<div class="team-sub">' + list.length + '가정 · 연락할 전화·문자</div></div>' +
      '<div class="th-tools"><button class="btn tiny" data-act="edit-sms">✎ 문자 문구</button></div></div>';
    html += summaryHTML(st);
    html += chipsHTML(key);
    if (!list.length) {
      html += '<div class="abs-empty">' + (state.q ? '검색에 맞는 결석자가 없습니다.' : '이 주일에는 결석으로 표시된 가정이 없습니다.<br>‘출석·결석’ 탭에서 결석 가정을 체크해 주세요.') + '</div>';
    } else {
      groups.forEach(function (g) {
        html += '<div class="ghead"><span class="gt">' + esc(g.title) + '</span>' +
          (g.sub ? '<span class="gs">' + esc(g.sub) + '</span>' : '') +
          '<span class="line"></span><span class="gc">' + g.list.length + '가정</span></div>';
        html += '<div class="agrid">';
        g.list.forEach(function (m) { html += acardHTML(m); });
        html += '</div>';
      });
    }
    $('panel').innerHTML = html;
  }

  function renderNotice() {
    var key = state.community;
    var list = state.notices.filter(function (n) { return n.community === key; });
    list.sort(function (a, b) { return String(b.created_at || '').localeCompare(String(a.created_at || '')); });
    var html = '<section class="room-card"><div class="room-head"><div><h3>📢 공지사항</h3>' +
      '<div class="room-sub">' + esc(commName(key)) + ' · ' + (list.length ? list.length + '개' : '아직 없음') + '</div></div>' +
      (isAdmin() ? '<button class="btn tiny gold" data-act="add-notice">+ 공지 쓰기</button>' : '') + '</div>';
    if (!list.length) {
      html += '<div class="room-empty">' + (isAdmin() ? '이 공동체에 올릴 첫 공지를 써 보세요.' : '아직 올라온 공지가 없습니다.') + '</div>';
    } else {
      list.forEach(function (n) {
        html += '<article class="nitem" data-nid="' + esc(n.id) + '">' +
          '<div class="ntop">' + (n.pinned ? '<span class="npin">📌</span>' : '') +
          '<b class="ntitle">' + esc(n.title) + '</b><span class="nwhen">' + esc(fmtDay(n.created_at)) + '</span></div>' +
          (n.body ? '<div class="nbody">' + esc(n.body) + '</div>' : '') +
          '<div class="nmeta"><span>' + esc(n.author || '관리자') + ' · ' + esc(fmtWhen(n.created_at)) + '</span>' +
          (isAdmin() ? '<button class="xbtn" data-act="del-notice" data-nid="' + esc(n.id) + '" aria-label="공지 삭제">✕</button>' : '') +
          '</div></article>';
      });
    }
    html += '</section>';
    $('panel').innerHTML = html;
  }

  function renderPraise() {
    var key = state.community;
    var list = state.praise.filter(function (p) { return p.community === key; });
    list.sort(function (a, b) { return String(b.created_at || '').localeCompare(String(a.created_at || '')); });
    var html = '<section class="room-card"><div class="room-head"><div><h3>🎵 찬양음원</h3>' +
      '<div class="room-sub">' + esc(commName(key)) + ' · ' + (list.length ? list.length + '개' : '아직 없음') + '</div></div>' +
      (isAdmin() ? '<button class="btn tiny gold" data-act="add-praise">+ 찬양 올리기</button>' : '') + '</div>';
    if (!list.length) {
      html += '<div class="praise-empty">' + (isAdmin() ? '유튜브 링크를 올리면 공동체가 앱에서 바로 들을 수 있습니다.' : '아직 올라온 찬양음원이 없습니다.') + '</div>';
    } else {
      html += '<div class="plist">';
      list.forEach(function (l) {
        var id = ytId(l.url);
        html += '<div class="pitem" data-pid="' + esc(l.id) + '">' +
          '<div class="prow">' +
          '<div class="pthumb play" data-act="play" data-pid="' + esc(l.id) + '">' +
          (id ? '<img src="https://i.ytimg.com/vi/' + esc(id) + '/mqdefault.jpg" alt="" loading="lazy">' : '▶') +
          '</div>' +
          '<div style="min-width:0;flex:1"><div class="ptitle">' + esc(l.title) + '</div>' +
          (l.note ? '<div class="pnote">' + esc(l.note) + '</div>' : '') +
          '<div class="pdate">' + esc(fmtWhen(l.created_at)) + ' 올림' + (l.author ? ' · ' + esc(l.author) : '') + '</div></div></div>' +
          '<div class="pactions">' +
          (id ? '<button class="btn-sm primary" data-act="play" data-pid="' + esc(l.id) + '">▶ 앱에서 듣기</button>' : '') +
          '<a class="btn-sm" href="' + esc(ytWatch(l.url)) + '" target="_blank" rel="noopener noreferrer">유튜브 열기</a>' +
          (isAdmin() ? '<button class="btn-sm danger" data-act="del-praise" data-pid="' + esc(l.id) + '">삭제</button>' : '') +
          '</div>' +
          (id ? '<div class="player" id="pl-' + esc(l.id) + '" hidden></div>' : '') +
          '</div>';
      });
      html += '</div>';
    }
    html += '</section>';
    $('panel').innerHTML = html;
  }

  /* ---------------- 문자 문구 ---------------- */
  function smsTemplate(key) {
    var k = key || state.community;
    try { return localStorage.getItem(LS_SMS + k) || defaultSmsFor(k); } catch (e) { return defaultSmsFor(k); }
  }
  function buildSms(m) {
    return smsTemplate(state.community)
      .replace(/\{이름\}/g, m.name)
      .replace(/\{공동체\}/g, commName(state.community))
      .replace(/\{날짜\}/g, fmtDateShort(state.sunday))
      .replace(/\{교구\}/g, m.district || '')
      .replace(/\{순\}/g, m.sun || '');
  }
  function openSmsTemplateModal() {
    var html = '<div class="modal-head"><h2>✎ 문자 문구</h2><button class="modal-close" data-close="1" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body">' +
      '<p class="hint" style="margin:0 0 10px">결석자에게 문자를 보낼 때 기본으로 채워집니다. 휴대폰 문자 앱에서 보내기 전에 고칠 수 있습니다.</p>' +
      '<div class="field"><label for="tplText">문구</label><textarea id="tplText" class="tpl">' + esc(smsTemplate()) + '</textarea></div>' +
      '<p class="hint">{이름} · {공동체} · {날짜} · {교구} · {순} 이 자동으로 바뀝니다.</p>' +
      '<div class="field" style="margin-top:12px"><label>미리보기</label><div class="msg-prev" id="tplPrev"></div></div>' +
      '</div>' +
      '<div class="modal-foot"><button class="btn ghost" data-act="reset-sms">기본 문구</button>' +
      '<button class="btn grow primary" id="tplSave">저장</button></div>';
    openModal(html);
    function preview() {
      var m = filtered(state.community).filter(function (x) { return state.att[x.id] && state.att[x.id].status === 'absent'; })[0]
        || membersOf(state.community)[0] || { name: '홍길동 집사', district: '1교구', sun: '1순' };
      var t = $('tplText').value;
      $('tplPrev').textContent = t
        .replace(/\{이름\}/g, m.name).replace(/\{공동체\}/g, commName(state.community))
        .replace(/\{날짜\}/g, fmtDateShort(state.sunday))
        .replace(/\{교구\}/g, m.district || '').replace(/\{순\}/g, m.sun || '');
    }
    preview();
    $('tplText').addEventListener('input', preview);
    $('tplSave').addEventListener('click', function () {
      try { localStorage.setItem(LS_SMS + state.community, $('tplText').value); } catch (e) {}
      closeModal();
      renderPanel();
      toast('문자 문구를 저장했습니다.');
    });
  }

  /* ---------------- 모달 ---------------- */
  function openModal(html) {
    $('modalRoot').innerHTML = '<div class="modal-bg" data-close="1"><div class="modal" role="dialog" aria-modal="true">' +
      '<div class="grab"></div>' + html + '</div></div>';
  }
  function closeModal() {
    if (syncJob.on) syncJob.stop = true;
    $('modalRoot').innerHTML = '';
    if (photoBack) {
      var back = photoBack;
      photoBack = null;
      setTimeout(function () { openMemberForm(back.member, back.draft); }, 0);
    }
  }

  /* ---------------- 출석 / 결석 ---------------- */
  async function mark(m, rec) {
    var prev = state.att[m.id] ? JSON.parse(JSON.stringify(state.att[m.id])) : null;
    state.att[m.id] = rec;
    renderPanel();
    try {
      await Api.setAttendance(m, rec);
    } catch (e) {
      if (prev) state.att[m.id] = prev; else delete state.att[m.id];
      renderPanel();
      toast(errText(e), true);
    }
  }

  async function setAttend(m, svc) {
    var cur = state.att[m.id];
    if (cur && cur.status === 'attend' && String(cur.service || '') === String(svc)) {
      toast(m.name + ' 가정은 이미 ' + svc + '부 출석입니다.');
      return;
    }
    await mark(m, { status: 'attend', service: String(svc), reason: '', note: '' });
  }

  function openAbsentModal(mid) {
    var m = memberById(state.community, mid);
    if (!m) return;
    var cur = state.att[mid] || {};
    var chosen = cur.status === 'absent' ? (cur.reason || '연락 필요') : '연락 필요';
    var html = '<div class="modal-head"><h2>결석 표시</h2><button class="modal-close" data-close="1" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body">' +
      '<div class="target-box"><div class="nm">' + esc(m.name) + '</div>' +
      '<div class="mt">' + esc(commName(state.community)) + (m.district ? ' · ' + esc(m.district) : '') + (m.sun ? ' · ' + esc(m.sun) : '') + '</div></div>' +
      '<div class="field"><label>결석 사유</label><div class="cat-grid" id="catGrid">' +
      REASONS.map(function (r) {
        return '<button type="button" class="cat' + (r === chosen ? ' on' : '') + '" data-cat="' + esc(r) + '">' + esc(r) + '</button>';
      }).join('') + '</div></div>' +
      '<div class="field"><label for="abNote">상세 메모 (선택 · 관리자만 열람)</label>' +
      '<textarea id="abNote" placeholder="예: 한국 체류 중, 12/20 귀국">' + esc(cur.note || '') + '</textarea></div>' +
      '<p class="hint">‘연락 필요’는 아직 출석 확인이 안 된 가정입니다. 목록에서 📞 전화 · 💬 문자로 바로 연락할 수 있습니다.</p>' +
      '<p class="err" id="abErr"></p></div>' +
      '<div class="modal-foot"><button class="btn ghost" id="abAttend">출석으로</button>' +
      '<button class="btn grow primary" id="abSave">결석 저장</button></div>';
    openModal(html);
    var picked = chosen;
    $('catGrid').addEventListener('click', function (e) {
      var b = e.target.closest('.cat'); if (!b) return;
      Array.prototype.forEach.call($('catGrid').children, function (x) { x.classList.remove('on'); });
      b.classList.add('on'); picked = b.dataset.cat;
    });
    $('abAttend').addEventListener('click', function () {
      closeModal();
      mark(m, { status: 'attend', service: '', reason: '', note: '' });
      toast(m.name + ' 가정을 출석으로 바꿨습니다.');
    });
    $('abSave').addEventListener('click', async function () {
      var btn = this;
      btn.disabled = true; btn.textContent = '저장 중…'; $('abErr').textContent = '';
      var rec = { status: 'absent', reason: picked, note: $('abNote').value.trim(), service: '' };
      closeModal();
      await mark(m, rec);
      toast(m.name + ' 가정을 결석으로 저장했습니다.');
      btn.disabled = false;
    });
  }

  /* ---------------- 교인 추가 / 수정 / 삭제 ---------------- */
  function datalistHTML() {
    var ds = {}, ss = {};
    communities().forEach(function (c) {
      (c.districts || []).forEach(function (d) { ds[d] = 1; });
      (c.suns || []).forEach(function (s) { ss[s] = 1; });
    });
    return '<datalist id="distList">' + Object.keys(ds).map(function (d) { return '<option value="' + esc(d) + '">'; }).join('') + '</datalist>' +
      '<datalist id="sunList">' + Object.keys(ss).map(function (s) { return '<option value="' + esc(s) + '">'; }).join('') + '</datalist>';
  }

  function avatarStatic(m, cls) {
    var url = photoURLOf(m);
    return '<span class="pav static' + (url ? ' has' : '') + (cls ? ' ' + cls : '') + '" aria-hidden="true">' +
      (url ? '<img src="' + esc(url) + '" alt="">' : '<span class="pini">' + esc(initialOf(m.name)) + '</span>') + '</span>';
  }

  function openMemberForm(member, draft) {
    if (!isAdmin()) return;
    var editing = !!member;
    var key = editing ? state.community : state.community;
    var d = draft || null;
    var html = '<div class="modal-head"><h2>' + (editing ? '✏️ 교인 정보 수정' : '교인 추가') + '</h2>' +
      '<button class="modal-close" data-close="1" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body">' +
      (editing ? '<div class="target-box"><div class="nm">' + esc(d ? d.name : member.name) + '</div><div class="mt">' +
        (member.custom ? '관리자가 추가한 가정입니다.' : '기본 명단 가정입니다. 고친 내용은 모든 기기에 함께 반영됩니다.') + '</div></div>' : '') +
      (editing ? '<div class="pform">' + avatarStatic(member) +
        '<div class="pfbody"><b>교인 사진</b><span>' + photoSrcText(photoSourceOf(member)) + '</span></div>' +
        '<button type="button" class="btn-sm" data-act="photo-form" data-mid="' + esc(member.id) + '">📷 사진</button></div>' : '') +
      '<div class="field"><label for="mfCommunity">공동체</label><select id="mfCommunity">' +
      ROOMS.map(function (k) { return '<option value="' + esc(k) + '"' + (k === (d ? d.community : key) ? ' selected' : '') + '>' + esc(commName(k)) + '</option>'; }).join('') +
      '</select></div>' +
      '<div class="field" id="mfGeo1"><label for="mfDistrict">교구</label><input id="mfDistrict" type="text" list="distList" placeholder="예: 1교구" autocomplete="off"></div>' +
      '<div class="field" id="mfGeo2"><label for="mfSun">순</label><input id="mfSun" type="text" list="sunList" placeholder="예: 3순" autocomplete="off"></div>' +
      '<div class="field"><label for="mfName">이름 (직분 포함)</label><input id="mfName" type="text" placeholder="예: 홍길동 집사 / 김영희 집사" autocomplete="off"></div>' +
      '<div class="field"><label for="mfPhone">연락처</label><input id="mfPhone" type="text" inputmode="text" placeholder="예: (714) 555-1234" autocomplete="off"></div>' +
      '<div class="field"><label for="mfRole">역할</label><select id="mfRole">' +
      ROLES.map(function (r) { return '<option value="' + esc(r) + '"' + (d && d.role === r ? ' selected' : '') + '>' + esc(r || '없음') + '</option>'; }).join('') +
      '</select></div>' + datalistHTML() +
      '<p class="hint">미배정으로 옮기면 교구·순은 비워 둡니다. 이름에 직분(집사·권사·장로)을 함께 쓰면 카드에 표시됩니다.</p>' +
      '<p class="err" id="mfErr"></p></div>' +
      '<div class="modal-foot"><button class="btn grow" data-close="1">취소</button>' +
      '<button class="btn primary grow" id="mfSave">' + (editing ? '저장' : '추가') + '</button></div>';
    openModal(html);

    if (editing) {
      var v = d || member;
      $('mfDistrict').value = v.district || '';
      $('mfSun').value = v.sun || '';
      $('mfName').value = v.name || '';
      $('mfPhone').value = v.phone || '';
      $('mfRole').value = v.role || '';
    }
    function refreshGeo() {
      var un = $('mfCommunity').value === '미배정';
      $('mfGeo1').hidden = un;
      $('mfGeo2').hidden = un;
    }
    $('mfCommunity').addEventListener('change', refreshGeo);
    refreshGeo();

    $('mfSave').addEventListener('click', async function () {
      var btn = this;
      var o = {
        community: $('mfCommunity').value,
        district: $('mfCommunity').value === '미배정' ? '' : $('mfDistrict').value.trim(),
        sun: $('mfCommunity').value === '미배정' ? '' : $('mfSun').value.trim(),
        name: $('mfName').value.trim(),
        phone: $('mfPhone').value.trim(),
        role: $('mfRole').value
      };
      if (!o.name) { $('mfErr').textContent = '이름을 입력해 주세요.'; return; }
      btn.disabled = true; btn.textContent = '저장 중…'; $('mfErr').textContent = '';
      try {
        if (editing) await Api.updateMember(member, o);
        else await Api.addMember(o);
        state.community = o.community;
        closeModal();
        await reloadAfterWrite();
        render();
        toast(editing ? o.name + ' 가정의 정보를 저장했습니다.' : o.name + ' 가정을 ' + commName(o.community) + '에 추가했습니다.');
      } catch (e) {
        $('mfErr').textContent = errText(e);
        btn.disabled = false; btn.textContent = editing ? '저장' : '추가';
      }
    });
  }

  async function deleteMember(mid) {
    if (!isAdmin()) return;
    var m = memberById(state.community, mid);
    if (!m) return;
    var msg = m.custom
      ? '추가한 가정 ‘' + m.name + '’을 명단에서 삭제할까요?'
      : '‘' + m.name + '’ 가정을 이 앱 명단에서 숨길까요?\n기본 명단은 지워지지 않고, 숨김은 관리자 화면에서 확인할 수 있습니다.';
    if (!confirm(msg)) return;
    try {
      await Api.deleteMember(m);
      state.hidden[m.id] = true;
      await reloadAfterWrite();
      render();
      toast('명단에서 ' + (m.custom ? '삭제' : '숨김') + '했습니다.');
    } catch (e) { toast(errText(e), true); }
  }

  function openHiddenList() {
    if (!isAdmin()) return;
    var ids = Object.keys(state.hidden);
    var html = '<div class="modal-head"><h2>숨긴 가정</h2><button class="modal-close" data-close="1" aria-label="닫기">✕</button></div><div class="modal-body">' +
      '<p class="hint" style="margin:0 0 10px">명단에서 숨긴 가정입니다. <b>복원</b>을 누르면 다시 명단에 나타납니다.</p>';
    if (!ids.length) {
      html += '<div class="empty">숨긴 가정이 없습니다.</div>';
    } else {
      ids.forEach(function (id) {
        var hit = rawMemberById(id);
        var nm = hit ? hit.member.name + ' · ' + commName(hit.community) +
          (hit.member.district ? ' ' + hit.member.district : '') + (hit.member.sun ? ' ' + hit.member.sun : '') : id;
        html += '<div class="hrow"><span>' + esc(nm) + '</span>' +
          '<button class="btn-sm ok" data-act="restore" data-mid="' + esc(id) + '">복원</button></div>';
      });
    }
    html += '</div><div class="modal-foot"><button class="btn grow primary" data-close="1">닫기</button></div>';
    openModal(html);
  }

  async function restoreMember(id) {
    if (!isAdmin()) return;
    try {
      await Api.restoreMember(id);
      delete state.hidden[id];
      if (/^\d+$/.test(String(id))) delete state.hidden['c' + id];
      await reloadAfterWrite();
      render();
      openHiddenList();
      toast('명단에 복원했습니다.');
    } catch (e) { toast(errText(e), true); }
  }

  /* ---------------- 교인 사진 보기 · 올리기 · 삭제 ---------------- */
  var photoBack = null;   // 교인 수정 창에서 사진 창을 열었을 때, 닫으면 되돌아갈 자리
  function photoSrcText(src) {
    if (src === 'server') return '공동체 서버에 올린 사진입니다.';
    if (src === 'dir') return '교적부에 있는 사진입니다.';
    if (src === 'deleted') return '사진을 지운 상태입니다. 교적부 사진도 보이지 않습니다.';
    return '아직 사진이 없습니다.';
  }
  function openPhotoModal(mid, back) {
    var m = memberById(state.community, mid);
    if (!m) return;
    photoBack = back || null;
    var url = photoURLOf(m), src = photoSourceOf(m);
    var place = [commName(state.community), m.district, m.sun].filter(Boolean).join(' · ');
    var html = '<div class="modal-head"><h2>📷 교인 사진</h2><button class="modal-close" data-close="1" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body">' +
      '<div class="ptarget"><b>' + esc(m.name) + '</b><span>' + esc(place) + '</span></div>' +
      '<div class="pframe' + (url ? ' has' : '') + '" id="pFrame">' +
        (url ? '<img src="' + esc(url) + '" alt="' + esc(m.name) + ' 사진">' : '<span class="pini big" aria-hidden="true">' + esc(initialOf(m.name)) + '</span>') +
      '</div>' +
      '<p class="psrc" id="pSrc">' + photoSrcText(src) + '</p>' +
      '<div class="pbar" id="pBar" hidden><span></span></div>' +
      '<p class="pstat" id="pStat" role="status" aria-live="polite"></p>' +
      '<p class="hint">사진을 바꾸면 이 공동체 모두에게 보입니다. 올릴 때 긴 변 1200px JPEG로 줄여 저장합니다.' +
        (state.mode === 'local' ? ' 지금은 서버에 연결되지 않아 이 기기에만 저장됩니다.' : '') + '</p>' +
      '<p class="err" id="pErr"></p></div>' +
      '<div class="modal-foot">' +
      '<button class="btn ghost" id="pDel"' + (url ? '' : ' disabled') + '>🗑 사진 삭제</button>' +
      '<button class="btn primary grow" id="pPick">📷 사진 올리기/바꾸기</button></div>' +
      '<input type="file" id="pFile" accept="image/*" hidden>';
    openModal(html);
    $('pPick').addEventListener('click', function () {
      var f = $('pFile');
      try { f.value = ''; } catch (e) {}
      f.click();
    });
    $('pFile').addEventListener('change', function () {
      var file = this.files && this.files[0];
      if (file) uploadMemberPhoto(m, file);
    });
    $('pDel').addEventListener('click', function () { if (photoURLOf(m)) deleteMemberPhoto(m); });
  }

  async function uploadMemberPhoto(m, file) {
    var key = photoKey(m), back = photoBack;
    var pick = $('pPick'), del = $('pDel'), bar = $('pBar'), stat = $('pStat'), err = $('pErr');
    var old = state.photos[key];
    function prog(p, msg) {
      if (bar) { bar.hidden = false; var sp = bar.firstElementChild; if (sp) sp.style.width = Math.max(2, Math.min(100, p)) + '%'; }
      if (stat) stat.textContent = msg || '';
    }
    if (err) err.textContent = '';
    if (pick) { pick.disabled = true; pick.textContent = '올리는 중…'; }
    if (del) del.disabled = true;
    try {
      prog(4, '사진을 준비하고 있습니다…');
      if (state.mode === 'cloud') {
        var blob = await resizeToBlob(file, 1200, 0.85);
        var path = key + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.jpg';
        prog(15, '사진을 올리는 중…');
        var url = await storageUpload(path, blob, function (p) {
          prog(15 + Math.round(p * 0.65), '사진을 올리는 중… ' + p + '%');
        });
        prog(85, '공동체에 알리는 중…');
        try {
          await Api.setMemberPhoto(key, url);
        } catch (e) {
          await storageDelete(url);
          throw e;
        }
        state.photos[key] = url;
        if (old && old !== '__deleted__' && old !== url) await storageDelete(old);
      } else {
        var small = await resizeToBlob(file, 360, 0.8);
        var dataUrl = await blobToDataURL(small);
        await Api.setMemberPhoto(key, dataUrl);
        state.photos[key] = dataUrl;
      }
      prog(100, '사진을 저장했습니다.');
      renderPanel();
      openPhotoModal(m.id, back);
      toast(m.name + ' 사진을 저장했습니다.');
    } catch (e) {
      if (err) err.textContent = errText(e);
      if (stat) stat.textContent = '';
      if (bar) bar.hidden = true;
      if (pick) { pick.disabled = false; pick.textContent = '📷 사진 올리기/바꾸기'; }
      if (del) del.disabled = !photoURLOf(m);
    }
  }

  async function deleteMemberPhoto(m) {
    var key = photoKey(m), back = photoBack;
    var url = state.photos[key];
    var hasDir = !!state.dirPhotos[key];
    var msg = '‘' + m.name + '’ 사진을 삭제할까요?' +
      (hasDir ? '\n교적부에 있는 기본 사진도 이 공동체에서는 보이지 않게 됩니다.' : '');
    if (!confirm(msg)) return;
    var pick = $('pPick'), del = $('pDel'), stat = $('pStat'), err = $('pErr');
    if (err) err.textContent = '';
    if (del) { del.disabled = true; del.textContent = '지우는 중…'; }
    if (pick) pick.disabled = true;
    try {
      if (state.mode === 'cloud' && url && url !== '__deleted__') await storageDelete(url);
      if (hasDir) await Api.setMemberPhoto(key, '__deleted__');
      else if (url && url !== '__deleted__') await Api.deleteMemberPhoto(key);
      else await Api.setMemberPhoto(key, '__deleted__');
      state.photos[key] = '__deleted__';
      renderPanel();
      openPhotoModal(m.id, back);
      toast(m.name + ' 사진을 삭제했습니다.');
    } catch (e) {
      if (err) err.textContent = errText(e);
      if (del) { del.disabled = false; del.textContent = '🗑 사진 삭제'; }
      if (pick) pick.disabled = false;
      if (stat) stat.textContent = '';
    }
  }

  /* 관리자 — 교적부 사진을 서버로 한 번에 올려 일반 입장 코드 기기에서도 보이게 합니다. */
  var syncJob = { on: false, stop: false };
  async function syncDirPhotos() {
    if (!isAdmin() || state.dirPhotoState !== 'ready') return;
    var keys = Object.keys(state.dirPhotos).filter(function (k) {
      var p = state.photos[k];
      return p !== '__deleted__' && !p;
    });
    if (!keys.length) { toast('교적부 사진이 이미 모두 서버에 올라가 있습니다.'); return; }
    if (!confirm('교적부 사진 ' + keys.length + '장을 서버에 올릴까요?\n한 장에 2초쯤 걸리고, 도중에 창을 닫으면 멈춥니다.')) return;
    syncJob = { on: true, stop: false };
    var html = '<div class="modal-head"><h2>📷 교적부 사진 서버 동기화</h2></div>' +
      '<div class="modal-body">' +
      '<p class="hint" style="margin:0 0 10px">교적부 사진을 공동체 서버에 올리고 있습니다. 창을 닫아도 이미 올린 사진은 남습니다.</p>' +
      '<div class="pbar" id="sBar"><span></span></div>' +
      '<p class="pstat" id="sStat">0 / ' + keys.length + '</p>' +
      '<p class="err" id="sErr"></p></div>' +
      '<div class="modal-foot"><button class="btn grow" id="sStop">그만두기</button></div>';
    openModal(html);
    $('sStop').addEventListener('click', function () { syncJob.stop = true; closeModal(); });
    var ok = 0, fail = 0;
    for (var i = 0; i < keys.length; i++) {
      if (syncJob.stop) break;
      var key = keys[i];
      try {
        var blob = dataURLtoBlob(state.dirPhotos[key]);
        var path = key + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.jpg';
        var url = await storageUpload(path, blob);
        try { await Api.setMemberPhoto(key, url); }
        catch (e) { await storageDelete(url); throw e; }
        state.photos[key] = url;
        ok++;
      } catch (e) { fail++; }
      if ($('sBar')) {
        $('sBar').firstElementChild.style.width = Math.round((i + 1) / keys.length * 100) + '%';
        $('sStat').textContent = (i + 1) + ' / ' + keys.length + ' · 올림 ' + ok + (fail ? ' · 실패 ' + fail : '');
      }
      if (i % 5 === 4) renderPanel();
    }
    syncJob.on = false;
    if ($('sStat')) $('sStat').textContent = '끝났습니다 · 올림 ' + ok + (fail ? ' · 실패 ' + fail : '');
    renderPanel();
    if ($('sStop')) $('sStop').textContent = '닫기';
    render();
    toast('교적부 사진 ' + ok + '장을 서버에 올렸습니다.' + (fail ? ' (' + fail + '장 실패)' : ''));
  }

  /* ---------------- 공지 ---------------- */
  function roomOptions(sel) {
    return ROOMS.map(function (k) {
      return '<option value="' + esc(k) + '"' + (k === sel ? ' selected' : '') + '>' + esc(commName(k)) + '</option>';
    }).join('');
  }
  function openNoticeModal() {
    if (!isAdmin()) return;
    var key = state.community;
    var html = '<div class="modal-head"><h2>📢 공지 쓰기</h2><button class="modal-close" data-close="1" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body">' +
      '<div class="field"><label for="noRoom">공동체</label><select id="noRoom">' + roomOptions(key) + '</select></div>' +
      '<div class="field"><label for="noTitle">제목</label><input id="noTitle" type="text" placeholder="예: 12월 14일 공동체 모임 안내" autocomplete="off"></div>' +
      '<div class="field"><label for="noBody">내용</label><textarea id="noBody" placeholder="공지 내용을 적어 주세요."></textarea></div>' +
      '<div class="field"><label for="noAuthor">올린 사람</label><input id="noAuthor" type="text" value="관리자" autocomplete="off"></div>' +
      '<p class="err" id="noErr"></p></div>' +
      '<div class="modal-foot"><button class="btn grow" data-close="1">취소</button>' +
      '<button class="btn primary grow" id="noSave">올리기</button></div>';
    openModal(html);
    setTimeout(function () { var p = $('noTitle'); if (p) p.focus(); }, 100);
    $('noSave').addEventListener('click', async function () {
      var btn = this;
      var o = {
        community: $('noRoom').value,
        title: $('noTitle').value.trim(),
        body: $('noBody').value.trim(),
        author: $('noAuthor').value.trim() || '관리자'
      };
      if (!o.title) { $('noErr').textContent = '제목을 입력해 주세요.'; return; }
      btn.disabled = true; btn.textContent = '올리는 중…'; $('noErr').textContent = '';
      try {
        await Api.addNotice(o);
        state.community = o.community;
        state.tab = 'notice';
        closeModal();
        await reloadAfterWrite();
        render();
        toast('공지를 올렸습니다.');
      } catch (e) {
        $('noErr').textContent = errText(e);
        btn.disabled = false; btn.textContent = '올리기';
      }
    });
  }

  async function deleteNotice(id) {
    if (!isAdmin()) return;
    if (!confirm('이 공지를 삭제할까요?')) return;
    try {
      await Api.deleteNotice(id);
      state.notices = state.notices.filter(function (n) { return String(n.id) !== String(id); });
      render();
      toast('공지를 삭제했습니다.');
    } catch (e) { toast(errText(e), true); }
  }

  /* ---------------- 찬양음원 ---------------- */
  function openPraiseModal() {
    if (!isAdmin()) return;
    var key = state.community;
    var html = '<div class="modal-head"><h2>🎵 찬양 올리기</h2><button class="modal-close" data-close="1" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body">' +
      '<div class="field"><label for="prRoom">공동체</label><select id="prRoom">' + roomOptions(key) + '</select></div>' +
      '<div class="field"><label for="prTitle">찬양 제목</label><input id="prTitle" type="text" placeholder="예: 주 하나님 지으신 모든 세계" autocomplete="off"></div>' +
      '<div class="field"><label for="prUrl">유튜브 링크</label><input id="prUrl" type="url" placeholder="https://www.youtube.com/watch?v=..." autocomplete="off"></div>' +
      '<div class="field"><label for="prNote">안내 메모 (선택)</label><input id="prNote" type="text" placeholder="예: 12/14 주일 2부 · 소프라노" autocomplete="off"></div>' +
      '<div class="field"><label for="prAuthor">올린 사람</label><input id="prAuthor" type="text" value="관리자" autocomplete="off"></div>' +
      '<p class="hint">유튜브 주소를 올리면 앱 안에서 썸네일을 눌러 바로 들을 수 있습니다.</p>' +
      '<p class="err" id="prErr"></p></div>' +
      '<div class="modal-foot"><button class="btn grow" data-close="1">취소</button>' +
      '<button class="btn primary grow" id="prSave">올리기</button></div>';
    openModal(html);
    $('prSave').addEventListener('click', async function () {
      var btn = this;
      var o = {
        community: $('prRoom').value,
        title: $('prTitle').value.trim(),
        url: $('prUrl').value.trim(),
        note: $('prNote').value.trim(),
        author: $('prAuthor').value.trim() || '관리자'
      };
      if (!o.title) { $('prErr').textContent = '찬양 제목을 입력해 주세요.'; return; }
      if (!ytId(o.url)) { $('prErr').textContent = '유튜브 주소를 확인해 주세요. (예: https://youtu.be/…)'; return; }
      btn.disabled = true; btn.textContent = '올리는 중…'; $('prErr').textContent = '';
      try {
        await Api.addPraise(o);
        state.community = o.community;
        state.tab = 'praise';
        closeModal();
        await reloadAfterWrite();
        render();
        toast('찬양음원을 올렸습니다.');
      } catch (e) {
        $('prErr').textContent = errText(e);
        btn.disabled = false; btn.textContent = '올리기';
      }
    });
  }

  async function deletePraise(id) {
    if (!isAdmin()) return;
    if (!confirm('이 찬양음원을 삭제할까요?')) return;
    try {
      await Api.deletePraise(id);
      state.praise = state.praise.filter(function (p) { return String(p.id) !== String(id); });
      render();
      toast('찬양음원을 삭제했습니다.');
    } catch (e) { toast(errText(e), true); }
  }

  function togglePlay(pid) {
    var box = $('pl-' + pid);
    if (!box) return;
    if (!box.hidden) { box.hidden = true; box.innerHTML = ''; return; }
    var l = state.praise.filter(function (x) { return String(x.id) === String(pid); })[0];
    if (!l) return;
    var id = ytId(l.url);
    if (!id) return;
    box.innerHTML = '<iframe src="https://www.youtube.com/embed/' + id + '?autoplay=1&rel=0&playsinline=1" ' +
      'title="' + esc(l.title) + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" ' +
      'allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>';
    box.hidden = false;
  }

  /* ---------------- 이벤트 ---------------- */
  function setFilter(f, v) {
    if (f === 'district') state.district = v;
    else if (f === 'sun') state.sun = v;
    renderPanel();
  }

  function bind() {
    $('deptPick').addEventListener('click', function (e) {
      var b = e.target.closest('.dept');
      if (!b) return;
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
        if (m === 'admin_required') {
          msg.textContent = '관리자(목사님) 모드는 관리자 번호로 들어갑니다. 공동체는 방을 고르고 입장 코드를 넣어 주세요.';
        } else if (m === 'bad_pass' || /OperationError|InvalidTag|복호화|decrypt/i.test(m)) {
          msg.textContent = lockPick === ADMIN_SCOPE ? '관리자 번호가 맞지 않습니다.' : '입장 코드가 맞지 않습니다.';
        } else {
          msg.textContent = m || '열지 못했습니다.';
        }
        btn.disabled = false; btn.textContent = '열기';
        $('pw').select();
      }
    });

    $('lockBtn').addEventListener('click', lockApp);
    $('switchBtn').addEventListener('click', lockApp);
    $('refreshBtn').addEventListener('click', function () {
      loadFeed({ toast: true, probe: true });
    });
    $('absBtn').addEventListener('click', function () {
      state.tab = 'absent'; render();
    });
    $('adminAddBtn').addEventListener('click', function () { openMemberForm(null); });
    $('adminHiddenBtn').addEventListener('click', openHiddenList);
    $('adminExitBtn').addEventListener('click', lockApp);
    var psb = $('adminPhotoSyncBtn');
    if (psb) psb.addEventListener('click', syncDirPhotos);

    $('sundaySelect').addEventListener('change', function () {
      state.sunday = this.value;
      state.q = '';
      try { sessionStorage.setItem(SS_SUNDAY, state.sunday); } catch (e) {}
      loadFeed({ toast: false });
    });

    $('roomTabs').addEventListener('click', function (e) {
      var b = e.target.closest('.tab'); if (!b) return;
      state.community = b.dataset.room;
      state.district = 'all'; state.sun = 'all'; state.q = '';
      render();
    });

    $('fnTabs').addEventListener('click', function (e) {
      var b = e.target.closest('.ftab'); if (!b) return;
      state.tab = b.dataset.ftab;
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

    $('panel').addEventListener('click', function (e) {
      var ch = e.target.closest('[data-f]');
      if (ch) { setFilter(ch.dataset.f, ch.dataset.v); return; }
      var el = e.target.closest('[data-act]');
      if (!el) return;
      var act = el.dataset.act, mid = el.dataset.mid;
      if (act === 'attend') { var m1 = memberById(state.community, mid); if (m1) setAttend(m1, el.dataset.svc); }
      else if (act === 'absent') openAbsentModal(mid);
      else if (act === 'add-member') openMemberForm(null);
      else if (act === 'edit-member') { var m2 = memberById(state.community, mid); if (m2) openMemberForm(m2); }
      else if (act === 'del-member') deleteMember(mid);
      else if (act === 'add-notice') openNoticeModal();
      else if (act === 'del-notice') deleteNotice(el.dataset.nid);
      else if (act === 'add-praise') openPraiseModal();
      else if (act === 'del-praise') deletePraise(el.dataset.pid);
      else if (act === 'play') togglePlay(el.dataset.pid);
      else if (act === 'photo') openPhotoModal(mid);
      else if (act === 'edit-sms') openSmsTemplateModal();
    });

    $('modalRoot').addEventListener('click', function (e) {
      if (e.target.closest('.modal-close') || (e.target.dataset && e.target.dataset.close)) { closeModal(); return; }
      if (e.target.classList && e.target.classList.contains('modal-bg')) { closeModal(); return; }
      var el = e.target.closest('[data-act]');
      if (!el) return;
      if (el.dataset.act === 'reset-sms') {
        $('tplText').value = defaultSmsFor(state.community);
        $('tplText').dispatchEvent(new Event('input'));
      } else if (el.dataset.act === 'restore') {
        restoreMember(el.dataset.mid);
      } else if (el.dataset.act === 'photo-form') {
        var pm = memberById(state.community, el.dataset.mid);
        if (pm) {
          openPhotoModal(pm.id, {
            member: pm,
            draft: {
              community: $('mfCommunity').value,
              district: $('mfCommunity').value === '미배정' ? '' : $('mfDistrict').value,
              sun: $('mfCommunity').value === '미배정' ? '' : $('mfSun').value,
              name: $('mfName').value,
              phone: $('mfPhone').value,
              role: $('mfRole').value
            }
          });
        }
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeModal();
    });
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
