/* =========================================================
   하베스터 주보·홈페이지 스튜디오 · store.js
   공유 저장소(Supabase) 어댑터 + 로컬 폴백
   ---------------------------------------------------------
   · 공유 저장소 연결이 확인되면 Supabase RPC로 초안/공개/주보를 동기화
   · 연결할 수 없거나 인증 전이면 '이 기기에만 저장(local_only)'을 명확히 반환
   ========================================================= */
(function () {
  'use strict';

  var SB_URL = 'https://ucjatlhehtxsynvjvrwb.supabase.co';
  var SB_KEY = 'sb_publishable_Mbq-EqecF3uvYA3XBj8JHw_SpRd4gpD';
  var KEY_SESSION = 'hm_church_admin_session_v1';

  var status = {
    mode: 'local_only',     /* 'shared' | 'local_only' */
    reason: '공유 저장소 미연결',
    slug: '',
    pin: '',
    isPublished: false,
    lastSyncedAt: ''
  };

  function headers() {
    return {
      'Content-Type': 'application/json',
      'apikey': SB_KEY,
      'Authorization': 'Bearer ' + SB_KEY
    };
  }

  function rpc(name, body, timeoutMs) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, timeoutMs || 7000) : 0;
    return fetch(SB_URL + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(body || {}),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      if (timer) clearTimeout(timer);
      if (!res.ok) {
        return res.text().then(function (txt) {
          var err = new Error('RPC ' + name + ' failed (' + res.status + '): ' + txt);
          err.status = res.status;
          err.body = txt;
          throw err;
        });
      }
      return res.json();
    }).catch(function (err) {
      if (timer) clearTimeout(timer);
      throw err;
    });
  }

  function saveSession(slug, pin) {
    try {
      sessionStorage.setItem(KEY_SESSION, JSON.stringify({ slug: slug || '', pin: pin || '' }));
    } catch (e) {}
  }

  function loadSession() {
    try {
      var raw = sessionStorage.getItem(KEY_SESSION);
      return raw ? JSON.parse(raw) : { slug: '', pin: '' };
    } catch (e) {
      return { slug: '', pin: '' };
    }
  }

  function clearSession() {
    status.mode = 'local_only';
    status.pin = '';
    status.reason = '관리자 인증 전';
    try { sessionStorage.removeItem(KEY_SESSION); } catch (e) {}
  }

  /* 성도 공개 화면 조회 (로그인 없이 호출) */
  function fetchPublic(slug) {
    if (!slug) return Promise.reject(new Error('missing_slug'));
    return rpc('get_church_public', { p_slug: String(slug).toLowerCase().trim() }, 7000);
  }

  /* 관리자 인증 및 공유 저장소 불러오기 */
  function connectAdmin(slug, pin) {
    var cleanSlug = String(slug || '').toLowerCase().trim();
    var cleanPin = String(pin || '').trim();
    if (!cleanSlug || !cleanPin) {
      return Promise.reject(new Error('교회 주소(slug)와 관리자 PIN을 모두 입력해 주세요.'));
    }
    return rpc('get_church_admin', { p_slug: cleanSlug, p_pin: cleanPin }, 7000).then(function (res) {
      status.mode = 'shared';
      status.slug = cleanSlug;
      status.pin = cleanPin;
      status.isPublished = !!(res && res.is_published);
      status.reason = '공유 저장소 연결됨';
      status.lastSyncedAt = new Date().toISOString();
      saveSession(cleanSlug, cleanPin);
      return res;
    }).catch(function (err) {
      status.mode = 'local_only';
      status.reason = (err && err.status === 404)
        ? '공유 저장소(RPC)가 아직 준비되지 않았습니다 — 이 기기에만 저장됩니다'
        : (err && err.message ? err.message : '공유 저장소에 연결할 수 없습니다');
      throw err;
    });
  }

  /* 초안 저장 또는 공개 반영 */
  function saveDraft(draftPayload, publishNow) {
    if (status.mode !== 'shared' || !status.slug || !status.pin) {
      return Promise.resolve({ ok: false, mode: 'local_only' });
    }
    return rpc('save_church_draft', {
      p_slug: status.slug,
      p_pin: status.pin,
      p_draft: draftPayload,
      p_publish: !!publishNow
    }, 8000).then(function (res) {
      if (publishNow) status.isPublished = true;
      status.lastSyncedAt = new Date().toISOString();
      return { ok: true, mode: 'shared', data: res };
    });
  }

  /* 공개 / 공개 중지 전환 */
  function setPublish(isPublished) {
    if (status.mode !== 'shared' || !status.slug || !status.pin) {
      return Promise.resolve({ ok: false, mode: 'local_only' });
    }
    return rpc('set_church_publish', {
      p_slug: status.slug,
      p_pin: status.pin,
      p_published: !!isPublished
    }, 7000).then(function (res) {
      status.isPublished = !!isPublished;
      status.lastSyncedAt = new Date().toISOString();
      return { ok: true, mode: 'shared', data: res };
    });
  }

  /* 주보 저장/공개 */
  function saveBulletin(bulletinObj) {
    if (status.mode !== 'shared' || !status.slug || !status.pin) {
      return Promise.resolve({ ok: false, mode: 'local_only' });
    }
    return rpc('save_church_bulletin', {
      p_slug: status.slug,
      p_pin: status.pin,
      p_bulletin: bulletinObj
    }, 8000).then(function (res) {
      status.lastSyncedAt = new Date().toISOString();
      return { ok: true, mode: 'shared', data: res };
    });
  }

  /* 주보 삭제 */
  function deleteBulletin(id) {
    if (status.mode !== 'shared' || !status.slug || !status.pin) {
      return Promise.resolve({ ok: false, mode: 'local_only' });
    }
    return rpc('delete_church_bulletin', {
      p_slug: status.slug,
      p_pin: status.pin,
      p_id: id
    }, 7000).then(function (res) {
      status.lastSyncedAt = new Date().toISOString();
      return { ok: true, mode: 'shared', data: res };
    });
  }

  window.HM_STORE = {
    status: function () { return Object.assign({}, status); },
    loadSession: loadSession,
    clearSession: clearSession,
    fetchPublic: fetchPublic,
    connectAdmin: connectAdmin,
    saveDraft: saveDraft,
    setPublish: setPublish,
    saveBulletin: saveBulletin,
    deleteBulletin: deleteBulletin
  };
})();
