/* =========================================================
   하베스터 주보·홈페이지 스튜디오 · store.js
   공유 저장소(Supabase) 어댑터 + 로컬 폴백
   ---------------------------------------------------------
   · 확정 RPC 6종:
     get_church_public / get_church_admin / save_church_draft /
     set_church_publish / save_church_bulletin / delete_church_bulletin
   · 연결할 수 없거나 인증 전이면 '이 기기에만 저장(local_only)'을 명확히 반환
   ========================================================= */
(function () {
  'use strict';

  var SB_URL = 'https://ucjatlhehtxsynvjvrwb.supabase.co';
  var SB_KEY = 'sb_publishable_Mbq-EqecF3uvYA3XBj8JHw_SpRd4gpD';
  var KEY_SESSION = 'hm_church_admin_session_v1';
  var UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  var status = {
    mode: 'local_only',     /* 'shared' | 'local_only' */
    reason: '공유 저장소 미연결',
    slug: '',
    pin: '',
    isPublished: false,
    lastSyncedAt: ''
  };

  function isUuid(v) {
    return typeof v === 'string' && UUID_RE.test(v.trim());
  }

  function fromServerBulletin(row) {
    if (!row || typeof row !== 'object') return null;
    var dj = (row.data_json && typeof row.data_json === 'object') ? row.data_json : {};
    return {
      id: row.id || dj.id || '',
      date: row.service_date || dj.date || '',
      serviceLabel: row.service_label || dj.serviceLabel || '주일 예배',
      isPrimary: !!row.is_primary,
      status: row.status === 'published' ? 'published' : 'draft',
      title: dj.title || row.title || '',
      ref: dj.ref || row.ref || '',
      preacher: dj.preacher || row.preacher || '',
      hymns: dj.hymns || row.hymns || '',
      order: Array.isArray(dj.order) ? dj.order : [],
      news: Array.isArray(dj.news) ? dj.news : [],
      photo: dj.photo || null,
      updatedAt: row.updated_at || '',
      publishedAt: row.published_at || ''
    };
  }

  function toServerBulletin(b) {
    var payload = {
      service_date: String((b && b.date) || '').slice(0, 10),
      service_label: String((b && b.serviceLabel) || '주일 예배'),
      is_primary: !!(b && b.isPrimary),
      status: (b && b.status === 'published') ? 'published' : 'draft',
      data_json: {
        title: (b && b.title) || '',
        ref: (b && b.ref) || '',
        preacher: (b && b.preacher) || '',
        hymns: (b && b.hymns) || '',
        order: Array.isArray(b && b.order) ? b.order : [],
        news: Array.isArray(b && b.news) ? b.news : [],
        photo: (b && b.photo) || null
      }
    };
    if (b && isUuid(b.id)) payload.id = b.id.trim();
    return payload;
  }

  function normalizeList(list) {
    if (!Array.isArray(list)) return [];
    return list.map(fromServerBulletin).filter(Boolean);
  }

  function parseErrorMessage(txt, httpStatus) {
    var parsed = null;
    try { parsed = JSON.parse(txt); } catch (e) {}
    var msg = (parsed && parsed.message) ? String(parsed.message) : String(txt || '');
    if (msg.indexOf('invalid_pin') !== -1 || httpStatus === 403) {
      return { code: 'invalid_pin', message: '관리자 PIN이 맞지 않습니다.' };
    }
    if (msg.indexOf('invalid_slug') !== -1) {
      return { code: 'invalid_slug', message: '교회 주소(slug)는 영문 소문자·숫자·하이픈만 2~40자로 입력해 주세요.' };
    }
    if (msg.indexOf('invalid_service_date') !== -1) {
      return { code: 'invalid_service_date', message: '예배 날짜 형식(YYYY-MM-DD)을 확인해 주세요.' };
    }
    if (msg.indexOf('bulletin_not_found') !== -1) {
      return { code: 'bulletin_not_found', message: '해당 주보를 공유 저장소에서 찾을 수 없습니다.' };
    }
    if (msg.indexOf('not_found') !== -1) {
      return { code: 'not_found', message: '등록된 교회를 찾을 수 없습니다.' };
    }
    if (httpStatus === 404) {
      return { code: 'rpc_missing', message: '공유 저장소(RPC)가 아직 준비되지 않았습니다 — 이 기기에만 저장됩니다' };
    }
    return { code: 'rpc_error', message: msg || ('공유 저장소 오류 (' + httpStatus + ')') };
  }

  function headers() {
    return {
      'Content-Type': 'application/json',
      'apikey': SB_KEY,
      'Authorization': 'Bearer ' + SB_KEY
    };
  }

  function rpc(name, body, timeoutMs) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, timeoutMs || 8000) : 0;
    return fetch(SB_URL + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify(body || {}),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      if (timer) clearTimeout(timer);
      if (!res.ok) {
        return res.text().then(function (txt) {
          var info = parseErrorMessage(txt, res.status);
          var err = new Error(info.message);
          err.code = info.code;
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
    /* 관리자 PIN으로 연결에 성공한 '본인 기기' 표시 (기기 단위, 탭을 넘어 유지).
       성도 화면(?church=… / ?view=member)에서 「← 관리자 화면」 복귀 버튼을
       이 기기에만 띄우는 판단 근거로 쓰인다 (app.js hmIsOwnerDevice). */
    if (String(pin || '').trim()) {
      try { localStorage.setItem('hm_portal_owner', '1'); } catch (e) {}
    }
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
    status.isPublished = false;
    status.reason = '공유 저장소 미연결';
    try { sessionStorage.removeItem(KEY_SESSION); } catch (e) {}
  }

  /* 성도 공개 화면 조회 (로그인 없이 호출) */
  function fetchPublic(slug) {
    if (!slug) return Promise.reject(new Error('missing_slug'));
    return rpc('get_church_public', { p_slug: String(slug).toLowerCase().trim() }, 8000).then(function (res) {
      if (res && Array.isArray(res.bulletins)) {
        res = Object.assign({}, res, { bulletins: normalizeList(res.bulletins) });
      }
      return res;
    });
  }

  /* 관리자 인증 및 공유 저장소 불러오기 (없으면 initialDraft로 최초 생성) */
  function connectAdmin(slug, pin, initialDraft) {
    var cleanSlug = String(slug || '').toLowerCase().trim();
    var cleanPin = String(pin || '').trim();
    if (!cleanSlug || !cleanPin) {
      return Promise.reject(new Error('교회 주소(slug)와 관리자 PIN을 모두 입력해 주세요.'));
    }
    return rpc('get_church_admin', { p_slug: cleanSlug, p_pin: cleanPin }, 8000).then(function (res) {
      status.mode = 'shared';
      status.slug = cleanSlug;
      status.pin = cleanPin;
      status.isPublished = !!(res && res.is_published);
      status.reason = '공유 저장소 연결됨';
      status.lastSyncedAt = new Date().toISOString();
      saveSession(cleanSlug, cleanPin);
      if (res && Array.isArray(res.bulletins)) {
        res = Object.assign({}, res, { bulletins: normalizeList(res.bulletins) });
      }
      return res;
    }).catch(function (err) {
      if (err && err.code === 'not_found' && initialDraft) {
        return rpc('save_church_draft', {
          p_slug: cleanSlug,
          p_pin: cleanPin,
          p_draft: initialDraft,
          p_publish: false
        }, 8000).then(function (createdRes) {
          status.mode = 'shared';
          status.slug = cleanSlug;
          status.pin = cleanPin;
          status.isPublished = !!(createdRes && createdRes.is_published);
          status.reason = '새 교회 공유 저장소 생성됨';
          status.lastSyncedAt = new Date().toISOString();
          saveSession(cleanSlug, cleanPin);
          return Object.assign({}, createdRes, { created: true, bulletins: [] });
        });
      }
      status.mode = 'local_only';
      status.reason = (err && err.message) ? err.message : '공유 저장소에 연결할 수 없습니다';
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
    }, 8000).then(function (res) {
      status.isPublished = !!isPublished;
      status.lastSyncedAt = new Date().toISOString();
      return { ok: true, mode: 'shared', data: res };
    });
  }

  /* 주보 저장/공개 (서버 UUID 반영 포함) */
  function saveBulletin(bulletinObj) {
    if (status.mode !== 'shared' || !status.slug || !status.pin) {
      return Promise.resolve({ ok: false, mode: 'local_only' });
    }
    return rpc('save_church_bulletin', {
      p_slug: status.slug,
      p_pin: status.pin,
      p_bulletin: toServerBulletin(bulletinObj)
    }, 8000).then(function (res) {
      status.lastSyncedAt = new Date().toISOString();
      var saved = res && res.bulletin ? fromServerBulletin(res.bulletin) : null;
      if (saved && saved.id && bulletinObj) bulletinObj.id = saved.id;
      return { ok: true, mode: 'shared', data: res, bulletin: saved };
    });
  }

  /* 주보 삭제 */
  function deleteBulletin(id) {
    if (status.mode !== 'shared' || !status.slug || !status.pin) {
      return Promise.resolve({ ok: false, mode: 'local_only' });
    }
    if (!isUuid(id)) {
      return Promise.resolve({ ok: true, mode: 'local_skipped' });
    }
    return rpc('delete_church_bulletin', {
      p_slug: status.slug,
      p_pin: status.pin,
      p_id: id.trim()
    }, 8000).then(function (res) {
      status.lastSyncedAt = new Date().toISOString();
      return { ok: true, mode: 'shared', data: res };
    });
  }

  window.HM_STORE = {
    status: function () { return Object.assign({}, status); },
    isUuid: isUuid,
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
