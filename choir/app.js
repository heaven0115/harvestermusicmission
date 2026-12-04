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

  var REASONS = ['개인 사정', '건강/병원', '여행/출타', '직장/학업', '가족 행사', '기타'];
  var ROLES = ['', '지휘', '반주', '대장', '총무'];

  var state = {
    pass: '',
    data: null,
    admin: '',          // 메모리에만 보관 (새로 고침 시 해제)
    sunday: '',
    status: {},         // member_id -> row
    practice: [],
    custom: [],
    edits: {},          // 기본 명단 수정 내역 (member_id -> row)
    hidden: {},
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
  function showLock() {
    document.body.classList.add('locked');
    $('lockScreen').hidden = false;
    $('app').hidden = true;
    setTimeout(function () { var p = $('pw'); if (p) p.focus(); }, 120);
  }

  async function unlock(pass, silent) {
    var res = await fetch(DATA_URL + '?t=' + Date.now(), { cache: 'no-store', credentials: 'omit' });
    if (!res.ok) throw new Error('명단 자료를 불러오지 못했습니다. (' + res.status + ')');
    var payload = await res.json();
    var data = await decryptPayload(payload, pass);
    if (!data || !data.teams) throw new Error('명단 자료 형식이 올바르지 않습니다.');
    state.pass = pass;
    state.data = data;
    try { sessionStorage.setItem(SS_PASS, pass); } catch (e) {}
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
    try { sessionStorage.removeItem(SS_PASS); } catch (e) {}
    state.pass = ''; state.data = null; state.admin = '';
    location.reload();
  }

  /* ---------------- 원격 자료 ---------------- */
  async function loadRemote(quiet) {
    if (!state.pass) return;
    try {
      var out = await Promise.all([
        rpc('get_choir_absence_status', { p_entry_pin: state.pass, p_sunday_date: state.sunday }),
        rpc('get_choir_practice_links', { p_entry_pin: state.pass }),
        rpc('get_choir_custom_members', { p_entry_pin: state.pass }),
        rpc('get_choir_hidden_members', { p_entry_pin: state.pass }),
        rpc('get_choir_member_edits', { p_entry_pin: state.pass })
      ]);
      applyStatus(out[0] || []);
      state.practice = out[1] || [];
      state.custom = out[2] || [];
      state.hidden = {};
      (out[3] || []).forEach(function (r) { state.hidden[r.member_id] = true; });
      state.edits = {};
      (out[4] || []).forEach(function (r) { state.edits[r.member_id] = r; });
      render();
      if (!quiet) toast('최신 명단으로 새로 고쳤습니다.');
    } catch (e) {
      if (!quiet) toast(errText(e), true);
      else render();
    }
  }
  function applyStatus(rows) {
    state.status = {};
    rows.forEach(function (r) { state.status[r.member_id] = r; });
  }

  /* ---------------- 데이터 가공 ---------------- */
  function teams() { return (state.data && state.data.teams) || []; }
  function teamById(id) {
    var t = teams().filter(function (x) { return x.id === id; });
    return t[0] || teams()[0];
  }
  function teamByName(name) {
    var t = teams().filter(function (x) { return x.name === name; });
    return t[0] || null;
  }
  function partLabel(team, partName) {
    var p = (team.parts || []).filter(function (x) { return x.name === partName; });
    return p.length ? p[0].label : partName;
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
        teamName: m.teamName, orig: m.orig
      });
    });
    state.custom.filter(function (c) { return c.team === team.name; }).forEach(function (c) {
      out.push({
        id: 'c' + c.id, name: c.name, part: c.part, partLabel: partLabel(team, c.part),
        jikbun: c.position || '', roles: c.role ? [c.role] : [], phone: c.phone || '',
        custom: true, teamName: team.name,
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
  function isAdmin() { return !!state.admin; }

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
    teams().forEach(function (t) {
      var n = teamMembers(t).length;
      html += '<button class="tab' + (t.id === state.team ? ' on' : '') + '" role="tab" data-team="' + esc(t.id) + '">' +
        esc(t.name) + '<span class="cnt">' + n + '</span></button>';
    });
    nav.innerHTML = html;
    if (!state.team || !teams().some(function (t) { return t.id === state.team; })) {
      state.team = teams()[0] ? teams()[0].id : '';
    }
  }

  function render() {
    buildTabs();
    renderTeam();
    $('adminBar').hidden = !isAdmin();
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
    html += '<div class="team-head"><div><div class="team-title">' + esc(team.name) + '</div>' +
      '<div class="team-sub">대원 ' + members.length + '명 · 연습 음원 ' + links.length + '개</div></div>' +
      (isAdmin() ? '<button class="btn tiny gold" data-act="add-member">+ 인원 추가</button>' : '') + '</div>';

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
      html += '<button class="btn-sm gold" data-act="edit-member" data-mid="' + esc(m.id) + '">✏️ 수정</button>' +
              '<button class="btn-sm danger" data-act="del-member" data-mid="' + esc(m.id) + '">삭제</button>';
    }
    html += '</div></article>';
    return html;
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

  /* --- 담당자 인증 --- */
  function openAdminModal() {
    if (isAdmin()) { openAdminList(); return; }
    var html = '<div class="modal-head"><h2>담당자 확인</h2><button class="modal-close" data-close="1" aria-label="닫기">✕</button></div>' +
      '<div class="modal-body">' +
      '<p class="hint" style="margin-bottom:12px">담당자 번호를 입력하면 이 주일의 결석 사유와 상세 내용을 볼 수 있습니다.</p>' +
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
        openAdminList(rows);
      } catch (e) {
        $('adErr').textContent = errText(e);
        b.disabled = false; b.textContent = '확인';
      }
    };
    $('adGo').addEventListener('click', go);
    $('adPin').addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
    setTimeout(function () { var p = $('adPin'); if (p) p.focus(); }, 100);
  }

  async function openAdminList(rows) {
    if (!rows) {
      try { rows = await rpc('get_choir_absences_admin', { p_admin_pin: state.admin, p_sunday_date: state.sunday }); }
      catch (e) { toast(errText(e), true); return; }
    }
    var byId = {};
    teams().forEach(function (t) { byId[t.name] = t; });
    var html = '<div class="modal-head"><h2>' + esc(fmtSunday(state.sunday)) + ' 결석 명단</h2>' +
      '<button class="modal-close" data-close="1" aria-label="닫기">✕</button></div><div class="modal-body">';
    if (!rows.length) {
      html += '<div class="empty">이 주일에는 접수된 결석 체크가 없습니다.</div>';
    } else {
      rows.forEach(function (r) {
        var ti = teams().map(function (t) { return t.name; }).indexOf(r.team) + 1;
        html += '<div class="arow team' + (ti || 1) + '"><div class="arow-top"><div>' +
          '<div class="nm">' + esc(r.member_name) + '</div>' +
          '<div class="mt">' + esc(r.team) + ' · ' + esc(r.part) + '</div></div>' +
          '<button class="btn-sm danger" data-act="del-absence" data-id="' + r.id + '">삭제</button></div>' +
          '<div class="rs">사유: ' + esc(r.reason_category) + '</div>' +
          (r.reason_detail ? '<div class="rd">' + esc(r.reason_detail) + '</div>' : '') +
          '<div class="tm">접수 ' + esc(fmtWhen(r.created_at)) + '</div></div>';
      });
    }
    var hiddenIds = Object.keys(state.hidden);
    if (hiddenIds.length) {
      html += '<div class="hiddenbox"><h4>숨긴 기본 인원 (' + hiddenIds.length + ')</h4>';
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
      html += '</div>';
    }
    html += '</div><div class="modal-foot"><button class="btn grow primary" data-close="1">닫기</button></div>';
    openModal(html);
  }

  /* --- 인원 추가 / 대원 정보 수정 --- */
  function openMemberForm(member) {
    if (!isAdmin()) { openAdminModal(); return; }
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
      '<div class="field"><label for="amPhone">연락처</label><input id="amPhone" type="tel" placeholder="예: (714) 555-1234" autocomplete="off"></div>' +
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

  /* --- 연습 음원 등록 --- */
  function openAddLinkModal() {
    if (!isAdmin()) { openAdminModal(); return; }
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
      openAdminList();
      toast('결석 체크를 삭제했습니다.');
    } catch (e) { toast(errText(e), true); }
  }

  async function unhideMember(mid) {
    try {
      await rpc('unhide_choir_member_admin', { p_admin_pin: state.admin, p_member_id: mid });
      delete state.hidden[mid];
      render();
      openAdminList();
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
    $('lockForm').addEventListener('submit', async function (e) {
      e.preventDefault();
      var pw = $('pw').value.trim();
      var msg = $('lockMsg'), btn = $('lockSubmit');
      if (!pw) { msg.textContent = '입장 코드를 입력해 주세요.'; return; }
      btn.disabled = true; btn.textContent = '여는 중…'; msg.textContent = '';
      try {
        await unlock(pw, false);
      } catch (err) {
        msg.textContent = /OperationError|InvalidTag|복호화|decrypt/i.test(String(err && err.name) + ' ' + String(err && err.message))
          ? '입장 코드가 맞지 않습니다.' : (err && err.message) || '열지 못했습니다.';
        btn.disabled = false; btn.textContent = '열기';
        $('pw').select();
      }
    });

    $('lockBtn').addEventListener('click', lockApp);
    $('refreshBtn').addEventListener('click', function () { loadRemote(false); });
    $('adminBtn').addEventListener('click', openAdminModal);
    $('adminAbsenceBtn').addEventListener('click', function () { openAdminList(); });
    $('adminExitBtn').addEventListener('click', function () {
      state.admin = ''; render(); toast('담당자 모드를 해제했습니다.');
    });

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
    });

    $('modalRoot').addEventListener('click', function (e) {
      if (e.target.closest('.modal-close') || (e.target.dataset && e.target.dataset.close)) { closeModal(); return; }
      if (e.target.classList && e.target.classList.contains('modal-bg')) { closeModal(); return; }
      var el = e.target.closest('[data-act]');
      if (!el) return;
      if (el.dataset.act === 'del-absence') deleteAbsence(el.dataset.id);
      else if (el.dataset.act === 'unhide') unhideMember(el.dataset.mid);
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
    var saved = '';
    try { saved = sessionStorage.getItem(SS_PASS) || ''; } catch (e) {}
    if (saved) {
      try { await unlock(saved, true); return; } catch (e) { try { sessionStorage.removeItem(SS_PASS); } catch (e2) {} }
    }
    showLock();
    buildSundayOptions();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
