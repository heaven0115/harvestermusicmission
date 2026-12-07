/* =====================================================================
   CPC 찬양대 — harvestermusicmission/choir/app.js
   명단은 data.enc.json (AES-256-GCM + PBKDF2 310,000 / SHA-256) 으로만 보관합니다.
   ===================================================================== */
(function () {
  'use strict';

  var SB_URL = 'https://ucjatlhehtxsynvjvrwb.supabase.co';
  var SB_KEY = 'sb_publishable_Mbq-EqecF3uvYA3XBj8JHw_SpRd4gpD';
  var DATA_URL = 'data.enc.json';
  var SS_PASS = 'cpc_choir_pass';
  var SS_SESSION = 'cpc_choir_session';
  var PHOTO_BUCKET = 'choir-photos';
  var ADMIN_SCOPE = '__admin__';
  var DEPTS = ['1부 찬양대', '2부 찬양대', '3부 찬양대', '경배와 찬양팀'];

  var REASONS = ['개인 사정', '건강/병원', '여행/출타', '직장/학업', '가족 행사', '기타'];
  var ROLES = ['', '지휘', '반주', '대장', '총무'];

  var state = {
    pass: '',           // 서버 RPC용 입장 코드 (명단 안에 암호화되어 들어 있음)
    data: null,
    role: 'member',     // 'member' | 'admin'
    scope: '',          // member: 그 부서 이름 / admin: 'all'
    admin: '',          // 담당자 번호 (메모리에만 보관)
    sunday: '',
    status: {},         // member_id -> row
    practice: [],
    custom: [],
    edits: {},          // 기본 명단 수정 내역 (member_id -> row)
    hidden: {},
    notices: [],        // 부서별 공지
    photos: [],         // 부서별 사진
    team: '',
    q: ''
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

  function isoOf(d) {
    var y = d.getFullYear(), m = ('0' + (d.getMonth() + 1)).slice(-2), dd = ('0' + d.getDate()).slice(-2);
    return y + '-' + m + '-' + dd;
  }
  function parseISO(iso) { var p = String(iso).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function upcomingSunday() {
    var d = new Date(); d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
    return isoOf(d);
  }
  var DOW = ['주일', '월', '화', '수', '목', '금', '토'];
  function fmtSunday(iso) {
    var d = parseISO(iso);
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
  function telHref(phone) {
    var d = String(phone || '').replace(/\D/g, '');
    if (d.length === 11 && d.charAt(0) === '1') d = d.slice(1);
    if (d.length !== 10) return '';
    return 'tel:+1' + d;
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

  var toastTimer = null;
  function toast(msg, bad) {
    var el = $('toast');
    el.textContent = msg;
    el.className = 'toast on' + (bad ? ' bad' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.className = 'toast'; }, 2600);
  }

  /* ---------------- Supabase ---------------- */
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
      err.code = (j && j.code) || '';
      throw err;
    }
    return j;
  }
  function errText(e) {
    var m = String((e && e.message) || e);
    if (m === 'invalid_entry_pin') return '입장 코드가 맞지 않습니다.';
    if (m === 'invalid_admin_pin') return '담당자 번호가 맞지 않습니다.';
    if (m === 'missing_field') return '필수 항목을 채워 주세요.';
    if (m === 'not_found') return '대원 정보를 찾지 못했습니다. 새로 고침한 뒤 다시 시도해 주세요.';
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return '서버에 연결하지 못했습니다. 인터넷 연결을 확인해 주세요.';
    return m;
  }

  /* ---------------- 잠금 / 입장 ---------------- */
  var lockPick = '';   // 잠금 화면에서 고른 부서(또는 관리자)

  function buildLockPick() {
    var box = $('deptPick');
    if (!box) return;
    var html = DEPTS.map(function (name) {
      return '<button type="button" class="dept" data-scope="' + esc(name) + '" role="radio" aria-checked="false">' + esc(name) + '</button>';
    }).join('');
    html += '<button type="button" class="dept admin" data-scope="' + ADMIN_SCOPE + '" role="radio" aria-checked="false">🔐 관리자 (목사님)</button>';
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
      pw.placeholder = admin ? '담당자 번호' : '대원 입장 코드';
      pw.setAttribute('aria-label', admin ? '담당자 번호' : '대원 입장 코드');
    }
  }

  function showLock(msg) {
    document.body.classList.add('locked');
    $('lockScreen').hidden = false;
    $('app').hidden = true;
    if (msg != null) $('lockMsg').textContent = msg;
    setTimeout(function () { var p = $('pw'); if (p) p.focus(); }, 120);
  }

  /* 자료는 {slots:{member,admin}} 형식(v2). 어느 암호로 열렸는지 함께 돌려줍니다. */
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

  async function unlock(pass, opts) {
    opts = opts || {};
    var res = await fetch(DATA_URL + '?t=' + Date.now(), { cache: 'no-store', credentials: 'omit' });
    if (!res.ok) throw new Error('명단 자료를 불러오지 못했습니다. (' + res.status + ')');
    var payload = await res.json();
    var out;
    try { out = await decryptAny(payload, pass); } catch (e) { throw new Error('bad_pass'); }
    var data = out.data;
    if (!data || !data.teams) throw new Error('명단 자료 형식이 올바르지 않습니다.');
    if (opts.scope === ADMIN_SCOPE && out.role !== 'admin') throw new Error('admin_required');

    state.data = data;
    state.pass = data.entry_pin || pass;
    state.role = out.role === 'admin' ? 'admin' : 'member';
    state.admin = state.role === 'admin' ? pass : '';
    state.scope = state.role === 'admin' ? 'all' : (opts.scope || '');
    if (state.role !== 'admin' && !teams().some(function (t) { return t.name === state.scope; })) {
      state.scope = teams()[0] ? teams()[0].name : '';
    }
    state.team = state.role === 'admin' ? '' : teamIdByName(state.scope);
    try {
      sessionStorage.setItem(SS_SESSION, JSON.stringify({ pass: pass, scope: opts.scope || '' }));
      sessionStorage.removeItem(SS_PASS);
    } catch (e) {}
    enterApp();
  }

  function enterApp() {
    document.body.classList.remove('locked');
    $('lockScreen').hidden = true;
    $('app').hidden = false;
    state.sunday = state.sunday || upcomingSunday();
    buildSundayOptions();
    buildTabs();
    $('sundaySelect').value = state.sunday;
    render();
    loadRemote(true);
  }

  function lockApp() {
    try { sessionStorage.removeItem(SS_PASS); sessionStorage.removeItem(SS_SESSION); } catch (e) {}
    state.pass = ''; state.data = null; state.admin = ''; state.role = 'member'; state.scope = '';
    state.notices = []; state.photos = [];
    location.reload();
  }

  /* ---------------- 원격 자료 ---------------- */
  function feedTeamArg() {
    return state.role === 'admin' ? null : (state.scope || null);
  }
  async function loadRemote(quiet) {
    if (!state.pass) return;
    try {
      var out = await Promise.all([
        rpc('get_choir_absence_status', { p_entry_pin: state.pass, p_sunday_date: state.sunday }),
        rpc('get_choir_practice_links', { p_entry_pin: state.pass }),
        rpc('get_choir_custom_members', { p_entry_pin: state.pass }),
        rpc('get_choir_hidden_members', { p_entry_pin: state.pass }),
        rpc('get_choir_member_edits', { p_entry_pin: state.pass }),
        rpc('get_choir_feed', { p_entry_pin: state.pass, p_team: feedTeamArg() })
      ]);
      applyStatus(out[0] || []);
      state.practice = out[1] || [];
      state.custom = out[2] || [];
      state.hidden = {};
      (out[3] || []).forEach(function (r) { state.hidden[r.member_id] = true; });
      state.edits = {};
      (out[4] || []).forEach(function (r) { state.edits[r.member_id] = r; });
      applyFeed(out[5]);
      render();
      if (!quiet) toast('최신 명단으로 새로 고쳤습니다.');
    } catch (e) {
      if (!quiet) toast(errText(e), true);
      else render();
    }
  }
  function applyFeed(j) {
    state.notices = (j && j.notices) || [];
    state.photos = (j && j.photos) || [];
  }
  async function refreshFeed() {
    var j = await rpc('get_choir_feed', { p_entry_pin: state.pass, p_team: feedTeamArg() });
    applyFeed(j);
    renderTeam();
  }
  function applyStatus(rows) {
    state.status = {};
    rows.forEach(function (r) { state.status[r.member_id] = r; });
  }

  /* ---------------- 데이터 가공 ---------------- */
  function teams() { return (state.data && state.data.teams) || []; }
  function teamById(id) {
    var t = teams().filter(function (x) { return x.id === id; });
    return t[0] || visibleTeams()[0] || teams()[0];
  }
  function teamIdByName(name) {
    var t = teams().filter(function (x) { return x.name === name; });
    return t[0] ? t[0].id : '';
  }
  /* 대원은 자기 부서만 보고 고를 수 있습니다. */
  function visibleTeams() {
    if (state.role === 'admin') return teams();
    var list = teams().filter(function (t) { return t.name === state.scope; });
    return list.length ? list : (teams()[0] ? [teams()[0]] : []);
  }
  function teamByName(name) {
    var t = teams().filter(function (x) { return x.name === name; });
    return t[0] || null;
  }
  function partLabel(team, partName) {
    var p = (team.parts || []).filter(function (x) { return x.name === partName; });
    return p.length ? p[0].label : partName;
  }
  /* 대 이름 줄임 — “1대(소프라노)” → “1대” */
  function teamShort(t, idx) {
    var n = String((t && t.name) || '');
    var m = n.match(/(\d+)\s*(대|부)/);
    if (m) return m[1] + m[2];
    var m2 = n.match(/^\d+/);
    if (m2) return m2[0] + '대';
    if (n) return n;
    return ((idx || 0) + 1) + '대';
  }
  function teamIndex(t) {
    var i = teams().indexOf(t);
    return i < 0 ? 1 : i + 1;
  }
  /* 기본 명단(data.enc.json) 원본 — 수정 내역을 얹기 전 */
  function baseMembers() {
    var out = [];
    teams().forEach(function (t) {
      (t.parts || []).forEach(function (p) {
        (p.members || []).forEach(function (m) {
          out.push({
            id: m.id, name: m.name, part: p.name, jikbun: m.jikbun || '',
            roles: (m.roles || []).slice(), phone: m.phone || '',
            teamName: t.name, teamId: t.id,
            orig: { team: t.name, part: p.name, name: m.name, jikbun: m.jikbun || '', roles: (m.roles || []).slice(), phone: m.phone || '' }
          });
        });
      });
    });
    return out;
  }
  /* 원본에 담당자가 저장한 수정 내역을 덮어쓴 명단 */
  function effectiveBase() {
    return baseMembers().map(function (m) {
      var e = state.edits[m.id];
      if (!e) return m;
      return {
        id: m.id, name: e.name, part: e.part, jikbun: e.position || '',
        roles: e.role ? [e.role] : [], phone: e.phone || '',
        teamName: e.team, teamId: m.teamId, orig: m.orig
      };
    });
  }
  function teamMembers(team) {
    var out = [];
    effectiveBase().forEach(function (m) {
      if (m.teamName !== team.name || state.hidden[m.id]) return;
      out.push({
        id: m.id, name: m.name, part: m.part, partLabel: partLabel(team, m.part),
        jikbun: m.jikbun, roles: m.roles, phone: m.phone, custom: false,
        teamName: m.teamName, teamId: team.id, orig: m.orig
      });
    });
    state.custom.filter(function (c) { return c.team === team.name; }).forEach(function (c) {
      out.push({
        id: 'c' + c.id, name: c.name, part: c.part, partLabel: partLabel(team, c.part),
        jikbun: c.position || '', roles: c.role ? [c.role] : [], phone: c.phone || '',
        custom: true, teamName: team.name, teamId: team.id,
        orig: { team: team.name, part: c.part, name: c.name, jikbun: c.position || '', roles: c.role ? [c.role] : [], phone: c.phone || '' }
      });
    });
    return out;
  }
  /* 임원 카드도 같은 수정 내역을 반영 (원본 이름·팀으로 대원과 연결) */
  function teamOfficers(team) {
    var eff = effectiveBase();
    return (team.officers || []).map(function (o) {
      var hit = null;
      eff.forEach(function (m) {
        if (!hit && m.orig.name === o.name && m.orig.team === team.name) hit = m;
      });
      if (!hit || hit.teamName !== team.name) return o;
      return { role: o.role, name: hit.name, jikbun: hit.jikbun, phone: hit.phone };
    });
  }
  function allMemberList() {
    var out = [];
    teams().forEach(function (t) { out = out.concat(teamMembers(t)); });
    return out;
  }
  function memberById(mid) {
    var hit = null;
    allMemberList().forEach(function (m) { if (!hit && String(m.id) === String(mid)) hit = m; });
    return hit;
  }
  function absenceCount(teamName) {
    var n = 0;
    allMemberList().forEach(function (m) {
      if (state.status[m.id] && (!teamName || teamName === 'all' || m.teamName === teamName)) n++;
    });
    return n;
  }
  function isAdmin() { return state.role === 'admin' && !!state.admin; }
  function scopeLabel() {
    if (state.role === 'admin') return '관리자 (목사님) · 찬양대 전체';
    return (state.scope || '찬양대') + ' · 대원';
  }

  /* ---------------- 렌더 ---------------- */
  function buildSundayOptions() {
    var base = parseISO(upcomingSunday()), sel = $('sundaySelect'), i, d, html = '';
    for (i = -5; i <= 2; i++) {
      d = new Date(base.getTime()); d.setDate(d.getDate() + i * 7);
      var iso = isoOf(d);
      html += '<option value="' + iso + '">' + esc(fmtSunday(iso) + (i === 0 ? ' · 이번 주일' : '')) + '</option>';
    }
    sel.innerHTML = html;
  }

  function buildTabs() {
    var nav = $('tabs'), html = '';
    visibleTeams().forEach(function (t) {
      var n = teamMembers(t).length;
      var a = absenceCount(t.name);
      html += '<button class="tab' + (t.id === state.team ? ' on' : '') + '" role="tab" data-team="' + esc(t.id) + '">' +
        esc(t.name) + '<span class="cnt">' + n + '</span>' +
        (a ? '<span class="tab-abs" title="이 주일 결석 ' + a + '명">' + a + '</span>' : '') + '</button>';
    });
    nav.innerHTML = html;
    nav.hidden = visibleTeams().length <= 1;
    if (!state.team || !visibleTeams().some(function (t) { return t.id === state.team; })) {
      state.team = visibleTeams()[0] ? visibleTeams()[0].id : '';
    }
  }

  function render() {
    buildTabs();
    renderTeam();
    $('adminBar').hidden = !isAdmin();
    var st = $('scopeText');
    if (st) st.textContent = scopeLabel() + ' · 명단 · 결석 체크 · 연습 음원';
    var sw = $('switchBtn');
    if (sw) sw.title = state.role === 'admin' ? '관리자 모드 나가기' : '부서 변경 / 나가기';
  }

  function renderTeam() {
    var team = teamById(state.team);
    var panel = $('teamPanel');
    if (!team) { panel.innerHTML = '<div class="empty">명단을 불러오지 못했습니다.</div>'; return; }

    var members = teamMembers(team);
    var q = state.q.trim();
    var shown = q ? members.filter(function (m) {
      return m.name.indexOf(q) >= 0 || m.partLabel.indexOf(q) >= 0 || (m.jikbun || '').indexOf(q) >= 0 ||
        m.roles.join(' ').indexOf(q) >= 0;
    }) : members;

    var links = state.practice.filter(function (l) { return l.team === team.name; });

    var html = '';
    var absN = absenceCount(team.name);
    html += '<div class="team-head"><div><div class="team-title">' + esc(team.name) + '</div>' +
      '<div class="team-sub">대원 ' + members.length + '명 · 이 주일 결석 ' + absN + '명 · 연습 음원 ' + links.length + '개</div></div>' +
      '<div class="th-tools">' +
      '<button class="btn tiny" data-act="abs-team">📋 결석자' + (absN ? ' ' + absN : '') + '</button>' +
      (isAdmin() ? '<button class="btn tiny gold" data-act="names">✏️ 이름 수정</button>' : '') +
      (isAdmin() ? '<button class="btn tiny gold" data-act="add-member">+ 인원 추가</button>' : '') +
      '</div></div>';

    /* 이 방의 공지사항 · 사진첩 */
    html += renderRoom(team);

    /* 임원 */
    var offs = teamOfficers(team);
    if (offs.length) {
      html += '<div class="officers">';
      offs.forEach(function (o) {
        var href = telHref(o.phone);
        html += '<div class="off"><div class="off-role">' + esc(o.role) + '</div>' +
          '<div class="off-name">' + esc(o.name) + '</div>' +
          (o.jikbun ? '<div class="off-meta">' + esc(o.jikbun) + '</div>' : '') +
          (href ? '<a class="off-tel" href="' + href + '">' + esc(o.phone) + '</a>' : '<div class="off-tel" style="color:#8c96a3">연락처 없음</div>') +
          '</div>';
      });
      html += '</div>';
    }

    /* 연습 음원 */
    html += '<section class="practice"><div class="practice-head"><div><h3>🎵 연습 음원·영상</h3>' +
      '<div class="sub">' + esc(team.name) + ' 연습용 유튜브</div></div>' +
      (isAdmin() ? '<button class="btn tiny gold" data-act="add-link">+ 연습 유튜브 올리기</button>' : '') + '</div>' +
      '<div class="plist">';
    if (!links.length) {
      html += '<div class="pempty">아직 올라온 연습 음원이 없습니다.' + (isAdmin() ? '<br>담당자 모드에서 곡을 올려 주세요.' : '') + '</div>';
    } else {
      links.forEach(function (l) {
        var id = ytId(l.youtube_url);
        html += '<div class="pitem" data-pid="' + l.id + '">' +
          '<div class="prow"><div class="pthumb">▶</div><div style="min-width:0;flex:1">' +
          '<div class="ptitle">' + esc(l.title) + '</div>' +
          (l.note ? '<div class="pnote">' + esc(l.note) + '</div>' : '') +
          '<div class="pdate">' + esc(fmtWhen(l.created_at)) + ' 올림</div>' +
          '</div></div>' +
          '<div class="pactions">' +
          (id ? '<button class="btn-sm primary" data-act="play" data-pid="' + l.id + '">▶ 앱에서 재생</button>' : '') +
          '<a class="btn-sm" href="' + esc(ytWatch(l.youtube_url)) + '" target="_blank" rel="noopener noreferrer">유튜브 열기</a>' +
          (isAdmin() ? '<button class="btn-sm danger" data-act="del-link" data-pid="' + l.id + '">삭제</button>' : '') +
          '</div>' +
          (id ? '<div class="player" id="pl-' + l.id + '" hidden></div>' : '') +
          '</div>';
      });
    }
    html += '</div></section>';

    /* 파트별 명단 */
    if (!shown.length) {
      html += q ? '<div class="empty">“‘' + esc(q) + '”에 해당하는 대원이 없습니다.</div>'
                : '<div class="empty">등록된 대원이 없습니다.</div>';
    } else {
      var groups = [];
      (team.parts || []).forEach(function (p) { groups.push({ name: p.name, label: p.label, list: [] }); });
      shown.forEach(function (m) {
        var g = groups.filter(function (x) { return x.name === m.part; })[0];
        if (!g) { g = { name: m.part, label: m.partLabel, list: [] }; groups.push(g); }
        g.list.push(m);
      });
      groups.forEach(function (g) {
        if (!g.list.length) return;
        html += '<div class="part"><div class="part-head"><span class="part-name">' + esc(g.label) + '</span>' +
          '<span class="part-line"></span><span class="part-cnt">' + g.list.length + '명</span></div><div class="mgrid">';
        g.list.forEach(function (m) {
          html += memberCard(team, m);
        });
        html += '</div></div>';
      });
    }

    panel.innerHTML = html;
  }

  function memberCard(team, m) {
    var reported = !!state.status[m.id];
    var href = telHref(m.phone);
    var roles = (m.roles || []).map(function (r) { return '<span class="chip role">' + esc(r) + '</span>'; }).join('');
    var meta = [m.partLabel, m.jikbun].filter(Boolean).map(esc).join(' · ');
    var html = '<article class="mcard' + (reported ? ' is-reported' : '') + '" data-mid="' + esc(m.id) + '">';
    html += '<div class="mname">' + esc(m.name) + roles + (m.custom ? '<span class="chip new">추가</span>' : '') + '</div>';
    html += '<div class="meta">' + meta + '</div>';
    html += href ? '<a class="mphone" href="' + href + '">' + esc(m.phone) + '</a>'
                 : '<span class="mphone none">연락처 없음</span>';
    html += '<div class="mactions">';
    if (reported) {
      html += '<span class="chip reported">결석 체크됨</span>' +
              '<button class="btn-sm" data-act="absence" data-mid="' + esc(m.id) + '">체크 수정</button>';
    } else {
      html += '<button class="btn-sm primary" data-act="absence" data-mid="' + esc(m.id) + '">주일 결석 체크</button>';
    }
    if (isAdmin()) {
      html += '<button class="btn-sm gold" data-act="edit-member" data-mid="' + esc(m.id) + '">✏️ 수정</button>';
      html += '<button class="btn-sm danger" data-act="del-member" data-mid="' + esc(m.id) + '">삭제</button>';
    }
    html += '</div></article>';
    return html;
  }

  /* ---------------- 방 공지사항 · 사진첩 ---------------- */
  function fmtDay(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d)) return '';
    return (d.getMonth() + 1) + '/' + d.getDate();
  }
  function photoUrl(path) {
    return SB_URL + '/storage/v1/object/public/' + PHOTO_BUCKET + '/' +
      String(path || '').split('/').map(encodeURIComponent).join('/');
  }
  function teamOptions(sel) {
    return teams().map(function (t) {
      return '<option value="' + esc(t.name) + '"' + (t.name === sel ? ' selected' : '') + '>' + esc(t.name) + '</option>';
    }).join('');
  }
  function renderRoom(team) {
    var notices = state.notices.filter(function (n) { return n.team === team.name; });
    var photos = state.photos.filter(function (p) { return p.team === team.name; });
    var html = '<div class="room">';

    html += '<section class="room-card"><div class="room-head"><div><h3>📢 공지사항</h3>' +
      '<div class="room-sub">' + (notices.length ? notices.length + '개' : '아직 없음') + '</div></div>' +
      (isAdmin() ? '<button class="btn tiny gold" data-act="add-notice">+ 공지 쓰기</button>' : '') + '</div>';
    if (!notices.length) {
      html += '<div class="room-empty">' + (isAdmin() ? '이 부서에 올릴 첫 공지를 써 보세요.' : '아직 올라온 공지가 없습니다.') + '</div>';
    } else {
      notices.forEach(function (n) {
        html += '<article class="nitem" data-act="toggle-notice" data-nid="' + esc(n.id) + '">' +
          '<div class="ntop">' + (n.pinned ? '<span class="npin">📌</span>' : '') +
          '<b class="ntitle">' + esc(n.title) + '</b><span class="nwhen">' + esc(fmtDay(n.created_at)) + '</span></div>' +
          (n.body ? '<div class="nbody">' + esc(n.body) + '</div>' : '') +
          '<div class="nmeta"><span>' + esc(n.author || '담당자') + ' · ' + esc(fmtWhen(n.created_at)) + '</span>' +
          (isAdmin() ? '<button class="xbtn" data-act="del-notice" data-nid="' + esc(n.id) + '" aria-label="공지 삭제">✕</button>' : '') +
          '</div></article>';
      });
    }
    html += '</section>';

    html += '<section class="room-card"><div class="room-head"><div><h3>📷 사진첩</h3>' +
      '<div class="room-sub">' + (photos.length ? photos.length + '장' : '아직 없음') + '</div></div>' +
      (isAdmin() ? '<button class="btn tiny gold" data-act="add-photo">+ 사진 올리기</button>' : '') + '</div>';
    if (!photos.length) {
      html += '<div class="room-empty">' + (isAdmin() ? '사진을 올리면 대원들이 함께 볼 수 있습니다.' : '아직 올라온 사진이 없습니다.') + '</div>';
    } else {
      html += '<div class="pgrid">';
      photos.forEach(function (p) {
        html += '<button class="pcell" data-act="view-photo" data-pid="' + esc(p.id) + '" aria-label="' + esc(p.caption || '사진') + '">' +
          '<img src="' + esc(photoUrl(p.storage_path)) + '" alt="' + esc(p.caption || '사진') + '" loading="lazy" decoding="async">' +
          (p.caption ? '<span class="pcap">' + esc(p.caption) + '</span>' : '') + '</button>';
      });
      html += '</div>';
    }
    html += '</section></div>';
    return html;
  }

  function openNoticeModal() {
    if (!isAdmin()) return;
    var team = teamById(state.team);
    var html = '<div class="modal-head"><h2>📢 공지 쓰기</h2><button class="modal-close" data-close="1" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body">' +
      '<div class="target-box"><div class="nm">' + esc(team.name) + '</div><div class="mt">이 부서 대원에게만 보입니다.</div></div>' +
      '<div class="field"><label for="noTeam">부서</label><select id="noTeam">' + teamOptions(team.name) + '</select></div>' +
      '<div class="field"><label for="noTitle">제목</label><input id="noTitle" type="text" placeholder="예: 12월 7일 주일 찬양 순서" autocomplete="off"></div>' +
      '<div class="field"><label for="noBody">내용</label><textarea id="noBody" placeholder="공지 내용을 적어 주세요."></textarea></div>' +
      '<div class="field"><label for="noAuthor">올린 사람 (선택)</label><input id="noAuthor" type="text" placeholder="예: 담당자" autocomplete="off"></div>' +
      '<p class="err" id="noErr"></p></div>' +
      '<div class="modal-foot"><button class="btn grow" data-close="1">취소</button>' +
      '<button class="btn primary grow" id="noSave">올리기</button></div>';
    openModal(html);
    setTimeout(function () { var p = $('noTitle'); if (p) p.focus(); }, 100);

    $('noSave').addEventListener('click', async function () {
      var btn = this;
      var title = $('noTitle').value.trim(), body = $('noBody').value.trim();
      if (!title) { $('noErr').textContent = '제목을 입력해 주세요.'; return; }
      btn.disabled = true; btn.textContent = '올리는 중…'; $('noErr').textContent = '';
      try {
        await rpc('add_choir_notice', {
          p_admin_pin: state.admin, p_team: $('noTeam').value,
          p_title: title, p_body: body, p_author: $('noAuthor').value.trim()
        });
        closeModal();
        await refreshFeed();
        toast('공지를 올렸습니다.');
      } catch (e) {
        $('noErr').textContent = errText(e);
        btn.disabled = false; btn.textContent = '올리기';
      }
    });
  }

  async function deleteNotice(nid) {
    if (!isAdmin()) return;
    if (!confirm('이 공지를 삭제할까요?')) return;
    try {
      await rpc('delete_choir_notice', { p_admin_pin: state.admin, p_id: nid });
      await refreshFeed();
      toast('공지를 삭제했습니다.');
    } catch (e) { toast(errText(e), true); }
  }

  function compressImage(file, maxSide, quality) {
    return new Promise(function (resolve) {
      var fallback = function () {
        var ext = (String(file.name || '').split('.').pop() || 'jpg').toLowerCase();
        if (!/^[a-z0-9]{2,5}$/.test(ext)) ext = 'jpg';
        resolve({ blob: file, type: file.type || 'image/jpeg', ext: ext });
      };
      try {
        var url = URL.createObjectURL(file);
        var img = new Image();
        img.onload = function () {
          try {
            var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
            if (!w || !h) return fallback();
            var scale = Math.min(1, maxSide / Math.max(w, h));
            var cw = Math.max(1, Math.round(w * scale)), ch = Math.max(1, Math.round(h * scale));
            var cv = document.createElement('canvas');
            cv.width = cw; cv.height = ch;
            var ctx = cv.getContext('2d');
            ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, cw, ch);
            ctx.drawImage(img, 0, 0, cw, ch);
            cv.toBlob(function (blob) {
              URL.revokeObjectURL(url);
              if (!blob) return fallback();
              if (blob.size >= file.size && file.type && /^image\//.test(file.type)) return fallback();
              resolve({ blob: blob, type: 'image/jpeg', ext: 'jpg' });
            }, 'image/jpeg', quality);
          } catch (e) { URL.revokeObjectURL(url); fallback(); }
        };
        img.onerror = function () { URL.revokeObjectURL(url); fallback(); };
        img.src = url;
      } catch (e) { fallback(); }
    });
  }

  function uploadPhoto(file, caption, author, teamName) {
    var team = teamByName(teamName) || teamById(state.team);
    return compressImage(file, 1600, 0.82).then(function (out) {
      var path = (team.id || 'x') + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + out.ext;
      return fetch(SB_URL + '/storage/v1/object/' + PHOTO_BUCKET + '/' + path, {
        method: 'POST',
        headers: {
          'apikey': SB_KEY, 'Authorization': 'Bearer ' + SB_KEY,
          'Content-Type': out.type, 'cache-control': '3600', 'x-upsert': 'false'
        },
        body: out.blob
      }).then(function (res) {
        if (!res.ok) throw new Error('사진을 올리지 못했습니다. (' + res.status + ')');
        return rpc('add_choir_photo', {
          p_admin_pin: state.admin, p_team: team.name,
          p_path: path, p_caption: caption, p_author: author
        });
      });
    });
  }

  function openPhotoModal() {
    if (!isAdmin()) return;
    var team = teamById(state.team);
    var html = '<div class="modal-head"><h2>📷 사진 올리기</h2><button class="modal-close" data-close="1" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body">' +
      '<div class="target-box"><div class="nm">' + esc(team.name) + '</div><div class="mt">이 부서 대원에게만 보입니다.</div></div>' +
      '<div class="field"><label for="phTeam">부서</label><select id="phTeam">' + teamOptions(team.name) + '</select></div>' +
      '<div class="field"><label for="phFile">사진 고르기</label>' +
      '<input id="phFile" type="file" accept="image/*"></div>' +
      '<div class="field"><label for="phCap">설명 (선택)</label><input id="phCap" type="text" placeholder="예: 12월 6일 주일 찬양 후" autocomplete="off"></div>' +
      '<div class="field"><label for="phAuthor">올린 사람 (선택)</label><input id="phAuthor" type="text" placeholder="예: 담당자" autocomplete="off"></div>' +
      '<p class="hint">사진은 보기 좋게 줄여서 올라가며, 올린 뒤에는 담당자만 삭제할 수 있습니다.</p>' +
      '<p class="err" id="phErr"></p></div>' +
      '<div class="modal-foot"><button class="btn grow" data-close="1">취소</button>' +
      '<button class="btn primary grow" id="phSave">올리기</button></div>';
    openModal(html);

    $('phSave').addEventListener('click', async function () {
      var btn = this;
      var inp = $('phFile');
      var f = inp && inp.files && inp.files[0];
      if (!f) { $('phErr').textContent = '사진을 골라 주세요.'; return; }
      btn.disabled = true; btn.textContent = '올리는 중…'; $('phErr').textContent = '';
      try {
        await uploadPhoto(f, $('phCap').value.trim(), $('phAuthor').value.trim(), $('phTeam').value);
        closeModal();
        await refreshFeed();
        toast('사진을 올렸습니다.');
      } catch (e) {
        $('phErr').textContent = errText(e);
        btn.disabled = false; btn.textContent = '올리기';
      }
    });
  }

  function openPhotoView(pid) {
    var p = state.photos.filter(function (x) { return String(x.id) === String(pid); })[0];
    if (!p) return;
    var html = '<div class="modal-head"><h2>사진</h2><button class="modal-close" data-close="1" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body lb-body">' +
      '<img class="lb-img" src="' + esc(photoUrl(p.storage_path)) + '" alt="' + esc(p.caption || '사진') + '">' +
      (p.caption ? '<p class="lb-cap">' + esc(p.caption) + '</p>' : '') +
      '<p class="lb-meta">' + esc(p.author || '담당자') + ' · ' + esc(fmtWhen(p.created_at)) + '</p></div>' +
      '<div class="modal-foot">' +
      (isAdmin() ? '<button class="btn danger" data-act="del-photo" data-pid="' + esc(p.id) + '">삭제</button>' : '') +
      '<button class="btn grow primary" data-close="1">닫기</button></div>';
    openModal(html);
  }

  async function deletePhoto(pid) {
    if (!isAdmin()) return;
    if (!confirm('이 사진을 삭제할까요?')) return;
    try {
      var path = await rpc('delete_choir_photo', { p_admin_pin: state.admin, p_id: pid });
      if (path) {
        var u = SB_URL + '/storage/v1/object/' + PHOTO_BUCKET + '/' + String(path).split('/').map(encodeURIComponent).join('/');
        fetch(u, { method: 'DELETE', headers: { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + SB_KEY } }).catch(function () {});
      }
      closeModal();
      await refreshFeed();
      toast('사진을 삭제했습니다.');
    } catch (e) { toast(errText(e), true); }
  }

  /* ---------------- 모달 ---------------- */
  function openModal(html) {
    $('modalRoot').innerHTML = '<div class="modal-bg" data-close="1"><div class="modal" role="dialog" aria-modal="true">' +
      '<div class="grab"></div>' + html + '</div></div>';
  }
  function closeModal() { $('modalRoot').innerHTML = ''; }

  function findMember(mid) {
    var team = teamById(state.team);
    var all = teamMembers(team);
    var m = all.filter(function (x) { return x.id === mid; })[0];
    return m ? { member: m, team: team } : null;
  }

  /* --- 주일 결석 체크 --- */
  function openAbsenceModal(mid) {
    var found = findMember(mid);
    if (!found) return;
    var m = found.member, team = found.team;
    var cur = state.status[mid];
    var html = '<div class="modal-head"><h2>주일 결석 체크</h2><button class="modal-close" data-close="1" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body">' +
      '<div class="target-box"><div class="nm">' + esc(m.name) + '</div>' +
      '<div class="mt">' + esc(team.name) + ' · ' + esc(m.partLabel) + (m.jikbun ? ' · ' + esc(m.jikbun) : '') + '</div></div>' +
      '<div class="field"><label for="abSunday">주일 날짜</label><select id="abSunday"></select></div>' +
      '<div class="field"><label>결석 사유 구분</label><div class="cat-grid" id="catGrid">' +
      REASONS.map(function (r, i) { return '<button type="button" class="cat" data-cat="' + esc(r) + '">' + esc(r) + '</button>'; }).join('') +
      '</div></div>' +
      '<div class="field"><label for="abDetail">상세 내용 (선택)</label>' +
      '<textarea id="abDetail" placeholder="예: 12/6 병원 예약, 오전 예배 후 합류"></textarea></div>' +
      '<p class="hint">결석 사유와 상세 내용은 담당자만 볼 수 있습니다. 다른 대원 화면에는 ‘결석 체크됨’ 표시만 나타납니다.</p>' +
      '<p class="err" id="abErr"></p></div>' +
      '<div class="modal-foot"><button class="btn grow" data-close="1">취소</button>' +
      '<button class="btn primary grow" id="abSubmit">체크 저장</button></div>';
    openModal(html);

    var sel = $('abSunday');
    sel.innerHTML = $('sundaySelect').innerHTML;
    sel.value = cur ? cur.sunday_date : state.sunday;
    var chosen = '';
    $('catGrid').addEventListener('click', function (e) {
      var b = e.target.closest('.cat'); if (!b) return;
      Array.prototype.forEach.call($('catGrid').children, function (x) { x.classList.remove('on'); });
      b.classList.add('on'); chosen = b.dataset.cat;
    });

    $('abSubmit').addEventListener('click', async function () {
      var btn = this;
      var sunday = sel.value;
      var detail = $('abDetail').value.trim();
      if (!chosen) { $('abErr').textContent = '결석 사유 구분을 골라 주세요.'; return; }
      btn.disabled = true; btn.textContent = '보내는 중…'; $('abErr').textContent = '';
      try {
        await rpc('submit_choir_absence', {
          p_entry_pin: state.pass, p_sunday_date: sunday, p_team: team.name,
          p_member_id: m.id, p_member_name: m.name, p_part: m.partLabel,
          p_reason_category: chosen, p_reason_detail: detail
        });
        if (sunday === state.sunday) {
          await refreshStatus();
        }
        closeModal();
        toast(m.name + ' 대원의 결석 체크를 저장했습니다.');
      } catch (e) {
        $('abErr').textContent = errText(e);
        btn.disabled = false; btn.textContent = '체크 저장';
      }
    });
  }

  async function refreshStatus() {
    var rows = await rpc('get_choir_absence_status', { p_entry_pin: state.pass, p_sunday_date: state.sunday });
    applyStatus(rows || []);
    render();
  }

  /* --- 결석자 표 (대별 · 찬양대 전체) --- */
  var absState = { rows: [], filter: 'all', admin: false };

  /* 일반 모드: 결석 여부만 (사유·상세는 서버에서도 담당자에게만 옵니다) */
  function localAbsenceRows() {
    var out = [];
    Object.keys(state.status || {}).forEach(function (mid) {
      var r = state.status[mid];
      var m = memberById(mid);
      if (!m) return;
      var t = teamById(m.teamId);
      out.push({
        id: r.id, mid: mid, team: (t && t.name) || r.team || '', teamIdx: teamIndex(t),
        name: m.name, part: m.partLabel, jikbun: m.jikbun || '', at: r.created_at || '',
        reason: '', detail: ''
      });
    });
    return out;
  }
  function normalizeAdminRows(rows) {
    return (rows || []).map(function (r) {
      var m = r.member_id ? memberById(r.member_id) : null;
      if (!m) {
        allMemberList().forEach(function (x) {
          if (!m && x.teamName === r.team && x.name === r.member_name) m = x;
        });
      }
      var t = m ? teamById(m.teamId) : teamByName(r.team);
      return {
        id: r.id, mid: (m && m.id) || r.member_id || '',
        team: (m && m.teamName) || (t && t.name) || r.team || '', teamIdx: teamIndex(t),
        name: (m && m.name) || r.member_name || '', part: (m && m.partLabel) || r.part || '',
        jikbun: (m && m.jikbun) || '', at: r.created_at || '',
        reason: r.reason_category || '', detail: r.reason_detail || ''
      };
    });
  }
  function sortAbsRows(rows) {
    var order = teams().map(function (t) { return t.name; });
    rows.sort(function (a, b) {
      var ia = order.indexOf(a.team), ib = order.indexOf(b.team);
      if (ia < 0) ia = 99;
      if (ib < 0) ib = 99;
      if (ia !== ib) return ia - ib;
      if (a.part !== b.part) return a.part < b.part ? -1 : 1;
      return a.name < b.name ? -1 : (a.name > b.name ? 1 : 0);
    });
    return rows;
  }
  function memberTeamName() { return state.role === 'admin' ? '' : (state.scope || ''); }
  function openAbsenceTable(filter, adminRows) {
    var myTeam = memberTeamName();
    absState.filter = myTeam || filter || 'all';
    absState.admin = isAdmin();
    if (absState.admin) {
      if (adminRows) { absState.rows = sortAbsRows(normalizeAdminRows(adminRows)); renderAbsTable(); return; }
      var head = '<div class="modal-head"><h2>결석자 명단</h2><button class="modal-close" data-close="1" aria-label="닫기">✕</button></div>';
      openModal(head + '<div class="modal-body"><div class="empty">결석자 명단을 불러오는 중…</div></div>');
      rpc('get_choir_absences_admin', { p_admin_pin: state.admin, p_sunday_date: state.sunday })
        .then(function (rows) {
          absState.rows = sortAbsRows(normalizeAdminRows(rows));
          renderAbsTable();
        })
        .catch(function (e) {
          openModal(head + '<div class="modal-body"><div class="empty">' + esc(errText(e)) + '</div></div>' +
            '<div class="modal-foot"><button class="btn grow primary" data-close="1">닫기</button></div>');
        });
      return;
    }
    absState.rows = sortAbsRows(localAbsenceRows().filter(function (r) { return !myTeam || r.team === myTeam; }));
    renderAbsTable();
  }

  function renderAbsTable() {
    var rows = absState.rows, admin = absState.admin, f = absState.filter;
    var myTeam = memberTeamName();
    var counts = {};
    teams().forEach(function (t) { counts[t.name] = 0; });
    rows.forEach(function (r) { counts[r.team] = (counts[r.team] || 0) + 1; });

    var tabs = '';
    if (!myTeam) {
      tabs = '<div class="abs-tabs">' +
        '<button class="abs-tab' + (f === 'all' ? ' on' : '') + '" data-abs="all">찬양대 전체<span class="c">' + rows.length + '</span></button>';
      teams().forEach(function (t, i) {
        tabs += '<button class="abs-tab' + (f === t.name ? ' on' : '') + '" data-abs="' + esc(t.name) + '">' +
          esc(teamShort(t, i)) + '<span class="c">' + (counts[t.name] || 0) + '</span></button>';
      });
      Object.keys(counts).forEach(function (nm) {
        if (!nm || teams().some(function (t) { return t.name === nm; })) return;
        tabs += '<button class="abs-tab' + (f === nm ? ' on' : '') + '" data-abs="' + esc(nm) + '">' +
          esc(nm) + '<span class="c">' + counts[nm] + '</span></button>';
      });
      tabs += '</div>';
    }

    var shown = f === 'all' ? rows : rows.filter(function (r) { return r.team === f; });
    var showAt = rows.some(function (r) { return !!r.at; });
    var cols = 4 + (admin ? 1 : 0) + (showAt ? 1 : 0) + (admin ? 1 : 0);
    var body = '';
    if (!shown.length) {
      body = '<tr><td colspan="' + cols + '" class="abs-none">' +
        (f === 'all' ? '이 주일에는 접수된 결석자가 없습니다.' : esc(f) + '에는 접수된 결석자가 없습니다.') + '</td></tr>';
    } else {
      var cur = null;
      shown.forEach(function (r) {
        if (f === 'all' && r.team !== cur) {
          cur = r.team;
          body += '<tr class="grp-row"><td colspan="' + cols + '"><span>' + esc(cur || '소속 미확인') +
            '</span><span class="gc">' + (counts[cur] || 0) + '명</span></td></tr>';
        }
        body += '<tr data-team="' + esc(r.team) + '">' +
          '<td class="c-team"><span class="tchip t' + (r.teamIdx || 1) + '">' + esc(teamShort(teamByName(r.team), (r.teamIdx || 1) - 1)) + '</span></td>' +
          '<td class="c-name">' + esc(r.name) + '</td>' +
          '<td class="c-part">' + esc(r.part) + '</td>' +
          '<td class="c-jik">' + esc(r.jikbun) + '</td>' +
          (admin ? '<td class="c-reason"><div class="rz">' + esc(r.reason || '—') + '</div>' +
                     (r.detail ? '<div class="rd2">' + esc(r.detail) + '</div>' : '') + '</td>' : '') +
          (showAt ? '<td class="c-at">' + esc(fmtWhen(r.at)) + '</td>' : '') +
          (admin ? '<td class="c-del"><button class="xbtn" data-act="del-absence" data-id="' + esc(r.id) + '" aria-label="삭제">✕</button></td>' : '') +
          '</tr>';
      });
    }

    var sumParts = [];
    teams().forEach(function (t, i) { if (counts[t.name]) sumParts.push(teamShort(t, i) + ' ' + counts[t.name]); });

    var sumLine = myTeam
      ? '<div class="abs-sum"><b>' + esc(fmtSunday(state.sunday)) + '</b><span class="sep">·</span><b>' + esc(myTeam) + '</b> 결석 <b>' + rows.length + '명</b></div>'
      : '<div class="abs-sum"><b>' + esc(fmtSunday(state.sunday)) + '</b><span class="sep">·</span>전체 <b>' + rows.length + '명</b>' +
        (sumParts.length ? '<span class="sep">|</span><span class="sub">' + esc(sumParts.join(' · ')) + '</span>' : '') + '</div>';

    var html = '<div class="modal-head"><h2>결석자 명단</h2>' +
      '<button class="modal-close" data-close="1" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body abs-body">' +
      sumLine +
      tabs +
      '<div class="tbl-wrap"><table class="abs-tbl"><thead><tr>' +
      '<th class="c-team">대</th><th class="c-name">이름</th><th class="c-part">파트</th>' +
      '<th class="c-jik">직분</th>' +
      (admin ? '<th class="c-reason">결석 사유</th>' : '') +
      (showAt ? '<th class="c-at">접수</th>' : '') +
      (admin ? '<th class="c-del" aria-label="삭제"></th>' : '') +
      '</tr></thead><tbody>' + body + '</tbody></table></div>' +
      (admin ? '<p class="hint abs-note">사유·상세·접수 시각은 담당자만 볼 수 있습니다.</p>'
             : '<p class="hint abs-note">결석 사유와 상세 내용은 담당자 모드에서만 볼 수 있습니다.</p>') +
      '</div>' +
      '<div class="modal-foot">' +
      (admin ? '<button class="btn ghost" data-act="hidden-list">숨긴 인원</button>' : '') +
      '<button class="btn grow primary" data-close="1">닫기</button></div>';
    openModal(html);
  }

  /* --- 담당자 인증 (pending: 확인 뒤 바로 이어서 할 일) --- */
  function openAdminModal(pending, hint) {
    if (isAdmin()) {
      if (typeof pending === 'function') pending();
      else openAbsenceTable('all');
      return;
    }
    var html = '<div class="modal-head"><h2>담당자 확인</h2><button class="modal-close" data-close="1" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body">' +
      '<p class="hint" style="margin-bottom:12px">' + esc(hint || '담당자 번호를 입력하면 이 주일의 결석 사유와 상세 내용을 볼 수 있습니다.') + '</p>' +
      '<div class="field"><label for="adPin">담당자 번호</label>' +
      '<input id="adPin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="12" placeholder="담당자 번호" autocomplete="off"></div>' +
      '<p class="err" id="adErr"></p></div>' +
      '<div class="modal-foot"><button class="btn grow" data-close="1">취소</button>' +
      '<button class="btn primary grow" id="adGo">확인</button></div>';
    openModal(html);
    var go = async function () {
      var pin = $('adPin').value.trim();
      if (!pin) { $('adErr').textContent = '담당자 번호를 입력해 주세요.'; return; }
      var b = $('adGo'); b.disabled = true; b.textContent = '확인 중…';
      try {
        var rows = await rpc('get_choir_absences_admin', { p_admin_pin: pin, p_sunday_date: state.sunday });
        state.admin = pin;
        $('adminBar').hidden = false;
        render();
        closeModal();
        if (typeof pending === 'function') pending();
        else openAbsenceTable('all', rows);
      } catch (e) {
        $('adErr').textContent = errText(e);
        b.disabled = false; b.textContent = '확인';
      }
    };
    $('adGo').addEventListener('click', go);
    $('adPin').addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
    setTimeout(function () { var p = $('adPin'); if (p) p.focus(); }, 100);
  }

  async function openHiddenList() {
    if (!isAdmin()) { openAdminModal(openHiddenList, '담당자 번호를 입력하면 숨긴 인원을 관리할 수 있습니다.'); return; }
    var hiddenIds = Object.keys(state.hidden);
    var html = '<div class="modal-head"><h2>숨긴 인원</h2>' +
      '<button class="modal-close" data-close="1" aria-label="닫기">✕</button></div><div class="modal-body">' +
      '<p class="hint" style="margin-bottom:10px">명단에서 숨긴 기본 인원입니다. 복원하면 다시 명단에 나타납니다.</p>';
    if (!hiddenIds.length) {
      html += '<div class="empty">숨긴 인원이 없습니다.</div>';
    } else {
      hiddenIds.forEach(function (id) {
        var nm = '';
        teams().forEach(function (t) {
          (t.parts || []).forEach(function (p) {
            (p.members || []).forEach(function (m) { if (m.id === id) nm = m.name + ' · ' + t.name + ' ' + p.label; });
          });
        });
        html += '<div class="hrow"><span>' + esc(nm || id) + '</span>' +
          '<button class="btn-sm ok" data-act="unhide" data-mid="' + esc(id) + '">복원</button></div>';
      });
    }
    html += '</div><div class="modal-foot"><button class="btn grow primary" data-close="1">닫기</button></div>';
    openModal(html);
  }

  /* --- 인원 추가 / 대원 정보 수정 --- */
  function openMemberForm(member) {
    if (!isAdmin()) { openAdminModal(function () { openMemberForm(member); }, '담당자 번호를 입력하면 대원 정보(이름·파트·직분·연락처)를 수정할 수 있습니다.'); return; }
    var editing = !!member;
    var team = editing ? (teamByName(member.teamName) || teamById(state.team)) : teamById(state.team);
    var title = editing ? '✏️ 대원 정보 수정' : '인원 추가';
    var note = editing
      ? (member.custom ? '담당자가 추가한 인원의 팀·파트·이름·직분·임원 역할·연락처를 고칩니다.'
                       : '기본 명단 대원의 이름·파트·직분·임원 역할·연락처를 고칩니다. 고친 내용은 모든 기기에 함께 반영됩니다.')
      : '';
    var html = '<div class="modal-head"><h2>' + esc(title) + '</h2><button class="modal-close" data-close="1" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body">' +
      (note ? '<div class="target-box"><div class="nm">' + esc(member.name) + '</div><div class="mt">' + esc(note) + '</div></div>' : '') +
      '<div class="field"><label for="amTeam">팀</label><select id="amTeam">' +
      teams().map(function (t) { return '<option value="' + esc(t.name) + '">' + esc(t.name) + '</option>'; }).join('') +
      '</select></div>' +
      '<div class="field"><label for="amPart">파트</label><select id="amPart"></select></div>' +
      '<div class="field"><label for="amName">이름</label><input id="amName" type="text" placeholder="예: 홍길동" autocomplete="off"></div>' +
      '<div class="field"><label for="amPos">직분</label><input id="amPos" type="text" placeholder="예: 집사, 권사, 성도 (선택)" autocomplete="off"></div>' +
      '<div class="field"><label for="amRole">임원 역할</label><select id="amRole">' +
      ROLES.map(function (r) { return '<option value="' + esc(r) + '">' + esc(r || '없음') + '</option>'; }).join('') +
      '</select></div>' +
      '<div class="field"><label for="amPhone">연락처</label><input id="amPhone" type="text" inputmode="text" placeholder="예: (714) 555-1234" autocomplete="off"></div>' +
      '<p class="hint">' + (editing
        ? '저장하면 클라우드에 보관되어 모든 기기에 함께 나타납니다.'
        : '추가한 인원은 모든 기기에 함께 나타나며, 담당자만 삭제할 수 있습니다.') + '</p>' +
      '<p class="err" id="amErr"></p></div>' +
      '<div class="modal-foot"><button class="btn grow" data-close="1">취소</button>' +
      '<button class="btn primary grow" id="amSave">' + (editing ? '저장' : '추가') + '</button></div>';
    openModal(html);

    var teamSel = $('amTeam'), partSel = $('amPart');
    teamSel.value = team.name;
    function fillParts(keep) {
      var t = teamByName(teamSel.value) || team;
      var names = (t.parts || []).map(function (p) { return p.name; });
      if (keep && names.indexOf(keep) < 0) names.push(keep);
      partSel.innerHTML = names.map(function (n) {
        return '<option value="' + esc(n) + '">' + esc(partLabel(t, n)) + '</option>';
      }).join('');
      if (keep && names.indexOf(keep) >= 0) partSel.value = keep;
    }
    fillParts(editing ? member.part : '');
    teamSel.addEventListener('change', function () { fillParts(''); });

    if (editing) {
      $('amName').value = member.name || '';
      $('amPos').value = member.jikbun || '';
      $('amRole').value = (member.roles && member.roles[0]) || '';
      $('amPhone').value = member.phone || '';
    }

    $('amSave').addEventListener('click', async function () {
      var btn = this;
      var t = teamByName(teamSel.value) || team;
      var name = $('amName').value.trim();
      if (!name) { $('amErr').textContent = '이름을 입력해 주세요.'; return; }
      btn.disabled = true; btn.textContent = '저장 중…'; $('amErr').textContent = '';
      var body = {
        p_team: t.name, p_part: partSel.value, p_name: name,
        p_position: $('amPos').value.trim(), p_role: $('amRole').value, p_phone: $('amPhone').value.trim()
      };
      try {
        if (editing && member.custom) {
          body.p_admin_pin = state.admin;
          body.p_id = Number(String(member.id).slice(1));
          await rpc('update_choir_custom_member', body);
          var list = await rpc('get_choir_custom_members', { p_entry_pin: state.pass });
          state.custom = list || [];
          state.team = t.id;
          closeModal();
          render();
          toast(name + ' 님의 정보를 저장했습니다.');
        } else if (editing) {
          body.p_admin_pin = state.admin;
          body.p_member_id = member.id;
          await rpc('upsert_choir_member_edit', body);
          var rows = await rpc('get_choir_member_edits', { p_entry_pin: state.pass });
          state.edits = {};
          (rows || []).forEach(function (r) { state.edits[r.member_id] = r; });
          state.team = t.id;
          closeModal();
          render();
          toast(name + ' 님의 정보를 저장했습니다.');
        } else {
          body.p_admin_pin = state.admin;
          await rpc('add_choir_custom_member', body);
          var added = await rpc('get_choir_custom_members', { p_entry_pin: state.pass });
          state.custom = added || [];
          state.team = t.id;
          closeModal();
          render();
          toast(name + ' 님을 ' + t.name + '에 추가했습니다.');
        }
      } catch (e) {
        $('amErr').textContent = errText(e);
        btn.disabled = false; btn.textContent = editing ? '저장' : '추가';
      }
    });
  }

  function openAddMemberModal() { openMemberForm(null); }

  function openEditMemberModal(mid) {
    var found = findMember(mid);
    if (!found) return;
    openMemberForm(found.member);
  }

  /* --- 대원 이름 수정 (한 대 명단을 표처럼 한 번에) --- */
  function openNamesModal(teamName) {
    if (!isAdmin()) {
      openAdminModal(function () { openNamesModal(teamName); }, '담당자 번호를 입력하면 대원 이름을 수정할 수 있습니다.');
      return;
    }
    var team = teamByName(teamName) || teamById(state.team);
    if (!team) { toast('명단을 불러오지 못했습니다.', true); return; }
    var html = '<div class="modal-head"><h2>✏️ 대원 이름 수정</h2><button class="modal-close" data-close="1" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body">' +
      '<div class="field"><label for="nmTeam">대</label><select id="nmTeam">' +
      teams().map(function (t) { return '<option value="' + esc(t.name) + '">' + esc(t.name) + '</option>'; }).join('') +
      '</select></div>' +
      '<p class="hint" style="margin:-4px 0 10px">이름을 고치고 그 줄의 <b>저장</b>을 누르면 모든 기기에 함께 바뀝니다. 파트·직분·연락처는 카드의 <b>✏️ 수정</b>에서 고칠 수 있습니다.</p>' +
      '<div class="nlist" id="nmList"></div>' +
      '</div>' +
      '<div class="modal-foot"><button class="btn grow primary" data-close="1">닫기</button></div>';
    openModal(html);
    $('nmTeam').value = team.name;
    $('nmTeam').addEventListener('change', function () {
      drawNameRows(teamByName(this.value) || team);
    });
    drawNameRows(team);
  }

  function drawNameRows(team) {
    var box = $('nmList');
    if (!box) return;
    var members = teamMembers(team);
    var order = (team.parts || []).map(function (p) { return p.name; });
    members.sort(function (a, b) {
      var ia = order.indexOf(a.part), ib = order.indexOf(b.part);
      if (ia < 0) ia = 99;
      if (ib < 0) ib = 99;
      if (ia !== ib) return ia - ib;
      return a.name < b.name ? -1 : (a.name > b.name ? 1 : 0);
    });
    if (!members.length) { box.innerHTML = '<div class="empty">등록된 대원이 없습니다.</div>'; return; }
    var html = '';
    members.forEach(function (m) {
      html += '<div class="nrow" data-mid="' + esc(m.id) + '">' +
        '<div class="nmeta">' + esc(m.partLabel) + (m.jikbun ? ' · ' + esc(m.jikbun) : '') +
        (m.custom ? '<span class="chip new">추가</span>' : '') + '</div>' +
        '<div class="nline"><input class="ninput" type="text" value="' + esc(m.name) + '" aria-label="이름" autocomplete="off">' +
        '<button class="btn-sm primary" data-act="save-name">저장</button></div></div>';
    });
    box.innerHTML = html;
    Array.prototype.forEach.call(box.querySelectorAll('.ninput'), function (inp) {
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); saveMemberName(inp.closest('.nrow').querySelector('[data-act="save-name"]')); }
      });
    });
  }

  async function saveMemberName(btn) {
    var row = btn.closest('.nrow');
    if (!row) return;
    var input = row.querySelector('.ninput');
    var name = input.value.trim();
    var m = memberById(row.dataset.mid);
    if (!m) { toast('대원 정보를 찾지 못했습니다. 새로 고침한 뒤 다시 시도해 주세요.', true); return; }
    if (!name) { toast('이름을 입력해 주세요.', true); input.focus(); return; }
    if (name === m.name) { toast('바뀐 이름이 없습니다.'); return; }
    var old = m.name;
    btn.disabled = true; btn.textContent = '저장 중…';
    try {
      if (m.custom) {
        await rpc('update_choir_custom_member', {
          p_admin_pin: state.admin, p_id: Number(String(m.id).slice(1)), p_team: m.teamName, p_part: m.part,
          p_name: name, p_position: m.jikbun || '', p_role: (m.roles && m.roles[0]) || '', p_phone: m.phone || ''
        });
        var list = await rpc('get_choir_custom_members', { p_entry_pin: state.pass });
        state.custom = list || [];
      } else {
        await rpc('upsert_choir_member_edit', {
          p_admin_pin: state.admin, p_member_id: m.id, p_team: m.teamName, p_part: m.part,
          p_name: name, p_position: m.jikbun || '', p_role: (m.roles && m.roles[0]) || '', p_phone: m.phone || ''
        });
        var rows = await rpc('get_choir_member_edits', { p_entry_pin: state.pass });
        state.edits = {};
        (rows || []).forEach(function (r) { state.edits[r.member_id] = r; });
      }
      render();
      var t = teamByName(m.teamName) || teamById(state.team);
      if ($('nmList') && t) { $('nmTeam').value = t.name; drawNameRows(t); }
      toast('‘' + old + '’ → ‘' + name + '’ 으로 저장했습니다.');
    } catch (e) {
      btn.disabled = false; btn.textContent = '저장';
      toast(errText(e), true);
    }
  }

  /* --- 연습 음원 등록 --- */
  function openAddLinkModal() {
    if (!isAdmin()) { openAdminModal(openAddLinkModal, '담당자 번호를 입력하면 연습 음원을 올릴 수 있습니다.'); return; }
    var team = teamById(state.team);
    var html = '<div class="modal-head"><h2>연습 유튜브 올리기</h2><button class="modal-close" data-close="1" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body">' +
      '<div class="target-box"><div class="nm">' + esc(team.name) + '</div><div class="mt">대원들이 바로 듣고 연습할 수 있는 링크를 올립니다.</div></div>' +
      '<div class="field"><label for="plTeam">팀</label><select id="plTeam">' +
      teams().map(function (t) { return '<option value="' + esc(t.name) + '">' + esc(t.name) + '</option>'; }).join('') +
      '</select></div>' +
      '<div class="field"><label for="plTitle">곡 제목</label><input id="plTitle" type="text" placeholder="예: 주 하나님 지으신 모든 세계" autocomplete="off"></div>' +
      '<div class="field"><label for="plUrl">유튜브 링크</label><input id="plUrl" type="url" placeholder="https://www.youtube.com/watch?v=..." autocomplete="off"></div>' +
      '<div class="field"><label for="plNote">안내 메모 (선택)</label><input id="plNote" type="text" placeholder="예: 12/6 주일 2부 · 소프라노 파트 연습" autocomplete="off"></div>' +
      '<p class="err" id="plErr"></p></div>' +
      '<div class="modal-foot"><button class="btn grow" data-close="1">취소</button>' +
      '<button class="btn primary grow" id="plSave">올리기</button></div>';
    openModal(html);
    $('plTeam').value = team.name;

    $('plSave').addEventListener('click', async function () {
      var btn = this;
      var title = $('plTitle').value.trim(), url = $('plUrl').value.trim(), note = $('plNote').value.trim();
      if (!title) { $('plErr').textContent = '곡 제목을 입력해 주세요.'; return; }
      if (!ytId(url)) { $('plErr').textContent = '유튜브 주소를 확인해 주세요. (예: https://youtu.be/…)'; return; }
      btn.disabled = true; btn.textContent = '올리는 중…'; $('plErr').textContent = '';
      try {
        await rpc('add_choir_practice_link', {
          p_admin_pin: state.admin, p_team: $('plTeam').value, p_title: title, p_youtube_url: url, p_note: note
        });
        var list = await rpc('get_choir_practice_links', { p_entry_pin: state.pass });
        state.practice = list || [];
        var t = teamByName($('plTeam').value);
        if (t) state.team = t.id;
        closeModal();
        render();
        toast('연습 음원을 올렸습니다.');
      } catch (e) {
        $('plErr').textContent = errText(e);
        btn.disabled = false; btn.textContent = '올리기';
      }
    });
  }

  /* ---------------- 동작 ---------------- */
  async function deleteMember(mid) {
    var found = findMember(mid);
    if (!found) return;
    var m = found.member;
    var msg = m.custom
      ? '추가한 인원 ‘' + m.name + '’ 님을 명단에서 삭제할까요?'
      : '‘' + m.name + '’ 님을 이 앱의 명단에서 숨길까요?\n(기본 명단은 담당자 화면에서 복원할 수 있습니다.)';
    if (!confirm(msg)) return;
    try {
      if (m.custom) {
        await rpc('delete_choir_custom_member', { p_admin_pin: state.admin, p_id: Number(mid.slice(1)) });
        state.custom = state.custom.filter(function (c) { return 'c' + c.id !== mid; });
      } else {
        await rpc('hide_choir_member_admin', { p_admin_pin: state.admin, p_member_id: mid });
        state.hidden[mid] = true;
      }
      render();
      toast('명단에서 삭제했습니다.');
    } catch (e) { toast(errText(e), true); }
  }

  async function deleteLink(pid) {
    if (!confirm('이 연습 음원을 삭제할까요?')) return;
    try {
      await rpc('delete_choir_practice_link', { p_admin_pin: state.admin, p_id: Number(pid) });
      state.practice = state.practice.filter(function (l) { return String(l.id) !== String(pid); });
      render();
      toast('연습 음원을 삭제했습니다.');
    } catch (e) { toast(errText(e), true); }
  }

  async function deleteAbsence(id) {
    if (!confirm('이 결석 체크를 삭제할까요?')) return;
    try {
      await rpc('delete_choir_absence_admin', { p_admin_pin: state.admin, p_id: Number(id) });
      await refreshStatus();
      if ($('modalRoot').querySelector('.abs-tbl')) {
        absState.rows = absState.rows.filter(function (r) { return String(r.id) !== String(id); });
        renderAbsTable();
      }
      toast('결석 체크를 삭제했습니다.');
    } catch (e) { toast(errText(e), true); }
  }

  async function unhideMember(mid) {
    try {
      await rpc('unhide_choir_member_admin', { p_admin_pin: state.admin, p_member_id: mid });
      delete state.hidden[mid];
      render();
      openHiddenList();
      toast('명단에 복원했습니다.');
    } catch (e) { toast(errText(e), true); }
  }

  function togglePlay(pid) {
    var box = $('pl-' + pid);
    if (!box) return;
    if (!box.hidden) { box.hidden = true; box.innerHTML = ''; return; }
    var l = state.practice.filter(function (x) { return String(x.id) === String(pid); })[0];
    if (!l) return;
    var id = ytId(l.youtube_url);
    if (!id) return;
    box.innerHTML = '<iframe src="https://www.youtube.com/embed/' + id + '?autoplay=1&rel=0&playsinline=1" ' +
      'title="' + esc(l.title) + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" ' +
      'allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>';
    box.hidden = false;
  }

  /* ---------------- 이벤트 ---------------- */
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
      if (!lockPick) { msg.textContent = '들어갈 부서를 먼저 골라 주세요.'; return; }
      if (!pw) { msg.textContent = lockPick === ADMIN_SCOPE ? '담당자 번호를 입력해 주세요.' : '대원 입장 코드를 입력해 주세요.'; return; }
      btn.disabled = true; btn.textContent = '여는 중…'; msg.textContent = '';
      try {
        await unlock(pw, { scope: lockPick });
      } catch (err) {
        var m = String((err && err.message) || err);
        if (m === 'admin_required') {
          msg.textContent = '관리자(목사님) 모드는 담당자 번호로 들어갑니다. 대원은 부서를 고르고 대원 입장 코드를 넣어 주세요.';
        } else if (m === 'bad_pass' || /OperationError|InvalidTag|복호화|decrypt/i.test(m)) {
          msg.textContent = lockPick === ADMIN_SCOPE ? '담당자 번호가 맞지 않습니다.' : '입장 코드가 맞지 않습니다.';
        } else {
          msg.textContent = m || '열지 못했습니다.';
        }
        btn.disabled = false; btn.textContent = '열기';
        $('pw').select();
      }
    });

    $('lockBtn').addEventListener('click', lockApp);
    $('switchBtn').addEventListener('click', lockApp);
    $('refreshBtn').addEventListener('click', function () { loadRemote(false); });
    $('absBtn').addEventListener('click', function () { openAbsenceTable('all'); });
    $('adminAbsenceBtn').addEventListener('click', function () { openAbsenceTable('all'); });
    $('adminHiddenBtn').addEventListener('click', openHiddenList);
    $('adminExitBtn').addEventListener('click', lockApp);

    $('sundaySelect').addEventListener('change', function () {
      state.sunday = this.value;
      refreshStatus().catch(function (e) { toast(errText(e), true); });
    });

    $('tabs').addEventListener('click', function (e) {
      var b = e.target.closest('.tab'); if (!b) return;
      state.team = b.dataset.team;
      state.q = ''; $('searchInput').value = ''; $('searchClear').hidden = true;
      render();
    });

    var si = $('searchInput');
    si.addEventListener('input', function () {
      state.q = this.value;
      $('searchClear').hidden = !this.value;
      renderTeam();
    });
    $('searchClear').addEventListener('click', function () {
      state.q = ''; si.value = ''; this.hidden = true; renderTeam(); si.focus();
    });

    $('teamPanel').addEventListener('click', function (e) {
      var el = e.target.closest('[data-act]');
      if (!el) return;
      var act = el.dataset.act;
      if (act === 'absence') openAbsenceModal(el.dataset.mid);
      else if (act === 'del-member') deleteMember(el.dataset.mid);
      else if (act === 'add-member') openAddMemberModal();
      else if (act === 'edit-member') openEditMemberModal(el.dataset.mid);
      else if (act === 'add-link') openAddLinkModal();
      else if (act === 'del-link') deleteLink(el.dataset.pid);
      else if (act === 'play') togglePlay(el.dataset.pid);
      else if (act === 'abs-team') { var ct = teamById(state.team); openAbsenceTable(ct ? ct.name : 'all'); }
      else if (act === 'names') { var nt = teamById(state.team); openNamesModal(nt ? nt.name : ''); }
      else if (act === 'add-notice') openNoticeModal();
      else if (act === 'add-photo') openPhotoModal();
      else if (act === 'del-notice') deleteNotice(el.dataset.nid);
      else if (act === 'view-photo') openPhotoView(el.dataset.pid);
      else if (act === 'toggle-notice') el.classList.toggle('open');
    });

    $('modalRoot').addEventListener('click', function (e) {
      if (e.target.closest('.modal-close') || (e.target.dataset && e.target.dataset.close)) { closeModal(); return; }
      if (e.target.classList && e.target.classList.contains('modal-bg')) { closeModal(); return; }
      var ab = e.target.closest('.abs-tab');
      if (ab) { absState.filter = ab.dataset.abs || 'all'; renderAbsTable(); return; }
      var el = e.target.closest('[data-act]');
      if (!el) return;
      if (el.dataset.act === 'del-absence') deleteAbsence(el.dataset.id);
      else if (el.dataset.act === 'unhide') unhideMember(el.dataset.mid);
      else if (el.dataset.act === 'hidden-list') openHiddenList();
      else if (el.dataset.act === 'save-name') saveMemberName(el);
      else if (el.dataset.act === 'del-photo') deletePhoto(el.dataset.pid);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeModal();
    });
  }

  /* ---------------- 시작 ---------------- */
  async function init() {
    bind();
    state.sunday = upcomingSunday();
    buildSundayOptions();
    buildLockPick();
    var sess = null;
    try { sess = JSON.parse(sessionStorage.getItem(SS_SESSION) || 'null'); } catch (e) {}
    if (sess && sess.pass) {
      try { await unlock(sess.pass, { scope: sess.scope || '' }); return; }
      catch (e) { try { sessionStorage.removeItem(SS_SESSION); } catch (e2) {} }
    }
    showLock('');
    buildSundayOptions();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
