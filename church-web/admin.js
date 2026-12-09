/* =========================================================
   하베스터 주보·홈페이지 스튜디오 · admin.js
   관리자 운영 허브: 대시보드 · 기본정보 · 주보 · 소식 · 일정 · 설교영상(썸네일) · 꾸미기·공개상태
   ========================================================= */
(function () {
  'use strict';

  if (window.__HM_STANDALONE) return;
  var S = window.HM_STUDIO;
  if (!S) return;

  var currentTab = 'dash';
  var editingBulId = '';
  var calYear = new Date().getFullYear();
  var calMonth = new Date().getMonth();

  /* 설교 썸네일 제작기 상태 */
  var thumbState = {
    ratio: '16:9',      /* '16:9' | '9:16' */
    template: 'navy',   /* 'navy' | 'chip' | 'band' | 'split' | 'banner' */
    flip: false,
    service: '주일예배',
    date: '',
    title: '',
    ref: '',
    preacher: '',
    photo: ''
  };

  function $(id) { return document.getElementById(id); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function D() { return S.data(); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function storeInfo() {
    return window.HM_STORE ? window.HM_STORE.status() : { mode: 'local_only', reason: '이 기기에만 저장', isPublished: false };
  }

  function isShared() { return storeInfo().mode === 'shared'; }

  function memberUrl() {
    var c = D().church || {};
    var base = location.origin + location.pathname.replace(/index\.html?$/i, '');
    if (c.slug) return base + '?church=' + encodeURIComponent(c.slug);
    return base + '?view=member';
  }

  function syncTopStatus() {
    var c = D().church || {};
    var st = storeInfo();
    var titleEl = $('adminChurchTitle');
    if (titleEl) titleEl.textContent = (c.name || '우리 교회') + ' · 관리자';

    var sb = $('storeBadge');
    if (sb) {
      if (st.mode === 'shared') {
        sb.className = 'store-badge is-shared';
        sb.textContent = '☁ 공유 저장소 연결됨 · ' + st.slug;
      } else {
        sb.className = 'store-badge is-local';
        sb.textContent = '💾 이 기기에만 저장 (로컬 전용)';
      }
    }

    var pub = st.mode === 'shared' ? st.isPublished : !!(D().publishState && D().publishState.isPublished);
    var pb = $('pubBadge');
    if (pb) {
      pb.className = 'pub-badge ' + (pub ? 'is-live' : 'is-draft');
      pb.textContent = pub ? '공개 중' : '비공개 · 초안';
    }

    var dc = $('connDisconnectBtn');
    if (dc) dc.hidden = st.mode !== 'shared';
    var slugIn = $('connSlug');
    if (slugIn && !slugIn.value && c.slug) slugIn.value = c.slug;
  }

  function pushDraftToStore(publishNow) {
    S.save();
    S.refresh(true);
    syncTopStatus();
    if (!isShared()) return Promise.resolve({ ok: false, mode: 'local_only' });
    return window.HM_STORE.saveDraft(S.fullData(false), !!publishNow).then(function (r) {
      syncTopStatus();
      return r;
    });
  }

  function setTab(tab) {
    currentTab = tab || 'dash';
    qsa('#adminTabs button').forEach(function (b) {
      var on = b.getAttribute('data-atab') === currentTab;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    render();
  }

  /* ── 1. 대시보드 ──────────────────────────────────────── */
  function renderDash(box) {
    var d = D();
    var c = d.church || {};
    var st = storeInfo();
    var buls = S.ensureBulletins();
    var pubBuls = buls.filter(function (x) { return x.status !== 'draft'; });
    var newsCount = (d.newsItems || []).filter(function (x) { return x.status !== 'draft'; }).length;
    var schedCount = (d.schedule || []).filter(function (x) { return x.status !== 'draft'; }).length;
    var sermCount = (d.sermons || []).filter(function (x) { return x.status !== 'draft'; }).length;
    var pub = st.mode === 'shared' ? st.isPublished : !!(d.publishState && d.publishState.isPublished);

    var checks = [
      { label: '교회명 · 주소 · 전화', ok: !!(c.name && c.address && c.phone), tab: 'info' },
      { label: '담임목사 · 인사말', ok: !!(c.pastors || c.pastorName), tab: 'info' },
      { label: '예배시간 등록', ok: !!(c.services && c.services.length), tab: 'info' },
      { label: '공개 주보 1건 이상', ok: pubBuls.length > 0, tab: 'bulletins' },
      { label: '홈페이지 공개 상태', ok: pub && isShared(), tab: 'design' }
    ];

    box.innerHTML =
      '<div class="adm-hero card">' +
        '<div>' +
          '<p class="kicker">이번 주 운영 요약</p>' +
          '<h2>' + (pubBuls.length ? '이번 주 주보가 준비되어 있습니다' : '지난 주보를 복제해 이번 주 주보를 시작해 보세요') + '</h2>' +
          '<p class="sub">' + (isShared()
            ? '공유 저장소에 연결되어 있습니다. 여기서 공개하면 성도 주소(' + esc(memberUrl()) + ')에 즉시 반영됩니다.'
            : '현재는 공유 저장소 미연결 상태라 <b>이 기기에만 저장</b>됩니다. 다른 브라우저나 휴대폰 성도 화면에 반영하려면 위에서 교회 주소와 PIN으로 공유 저장소를 연결해 주세요.') + '</p>' +
        '</div>' +
        '<div class="adm-hero-acts">' +
          '<button type="button" class="btn btn-primary" id="dashCloneBul">📄 지난 주보 복제해 이번 주 만들기</button>' +
          '<button type="button" class="btn btn-ghost" id="dashBuilder">✨ 새 교회 설정 (대화형 빌더)</button>' +
          '<button type="button" class="btn btn-ghost" id="dashPreview">👁 성도 화면 미리보기</button>' +
        '</div>' +
      '</div>' +

      '<div class="adm-stats">' +
        '<div class="stat-card"><span>공개 주보</span><b>' + pubBuls.length + '건</b><small>전체 ' + buls.length + '건 중</small></div>' +
        '<div class="stat-card"><span>교회 소식</span><b>' + newsCount + '건</b><small>독립 소식</small></div>' +
        '<div class="stat-card"><span>다가오는 일정</span><b>' + schedCount + '건</b><small>일정 캘린더</small></div>' +
        '<div class="stat-card"><span>설교 영상</span><b>' + sermCount + '건</b><small>유튜브 · 최근 말씀</small></div>' +
      '</div>' +

      '<div class="adm-two">' +
        '<div class="card">' +
          '<h3 style="margin-bottom:10px">홈페이지 완성도 체크</h3>' +
          '<ul class="chk-list">' +
            checks.map(function (ck) {
              return '<li><button type="button" class="chk-btn" data-go-atab="' + ck.tab + '">' +
                '<span>' + (ck.ok ? '✅' : '⬜') + ' ' + esc(ck.label) + '</span>' +
                '<small>' + (ck.ok ? '완료' : '채우러 가기 →') + '</small></button></li>';
            }).join('') +
          '</ul>' +
        '</div>' +
        '<div class="card">' +
          '<h3 style="margin-bottom:10px">성도 접속 주소</h3>' +
          '<p class="sub" style="margin-bottom:10px">로그인 없이 성도들이 바로 들어오는 주소입니다.</p>' +
          '<div class="share-url"><input type="text" readonly id="dashMemberUrl" value="' + esc(memberUrl()) + '">' +
            '<button type="button" class="btn btn-primary btn-sm" id="dashCopyUrl">복사</button></div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">' +
            '<a class="btn btn-ghost btn-sm" href="' + esc(memberUrl()) + '" target="_blank" rel="noopener">새 창으로 성도 화면 열기 ↗</a>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-go-atab="design">공개 상태 · 꾸미기 →</button>' +
          '</div>' +
        '</div>' +
      '</div>';

    $('dashCloneBul').addEventListener('click', function () {
      cloneLatestBulletin();
      setTab('bulletins');
    });
    $('dashBuilder').addEventListener('click', function () { S.setView('builder'); });
    $('dashPreview').addEventListener('click', function () { S.setView('site'); });
    $('dashCopyUrl').addEventListener('click', function () {
      navigator.clipboard && navigator.clipboard.writeText(memberUrl()).then(function () {
        S.toast('성도 접속 주소를 복사했습니다.');
      });
    });
    qsa('[data-go-atab]', box).forEach(function (b) {
      b.addEventListener('click', function () { setTab(b.getAttribute('data-go-atab')); });
    });
  }

  /* ── 2. 교회 기본정보 ─────────────────────────────────── */
  function renderInfo(box) {
    var c = D().church;
    box.innerHTML =
      '<div class="card adm-form-card">' +
        '<div class="adm-card-head"><div><h3>교회 기본정보</h3><p class="sub">한 번 입력해 두면 홈페이지 전체와 주보에 자동으로 쓰입니다.</p></div>' +
          '<button type="button" class="btn btn-ghost btn-sm" id="infoFullFields">세부 편집 전체 열기 →</button></div>' +
        '<div class="adm-grid-2">' +
          '<label>교회 이름<input type="text" id="infName" value="' + esc(c.name || '') + '"></label>' +
          '<label>영문명<input type="text" id="infNameEn" value="' + esc(c.nameEn || '') + '"></label>' +
          '<label>홈페이지 주소 (slug)<input type="text" id="infSlug" value="' + esc(c.slug || '') + '" placeholder="예: cpc"></label>' +
          '<label>교단<input type="text" id="infDenom" value="' + esc(c.denomination || '') + '" placeholder="예: KAPC (미주한인예수교장로회)"></label>' +
          '<label>담임목사 · 교역자<input type="text" id="infPastors" value="' + esc(c.pastors || '') + '"></label>' +
          '<label>대표 전화<input type="text" id="infPhone" value="' + esc(c.phone || '') + '"></label>' +
          '<label style="grid-column:1/-1">주소<input type="text" id="infAddr" value="' + esc(c.address || '') + '"></label>' +
          '<label style="grid-column:1/-1">표어 · 한 줄 소개<textarea id="infTag" rows="2">' + esc(c.tagline || '') + '</textarea></label>' +
          '<label style="grid-column:1/-1">교역자 인사말<textarea id="infGreet" rows="4">' + esc(c.greeting || '') + '</textarea></label>' +
        '</div>' +
        '<div class="adm-actions">' +
          '<button type="button" class="btn btn-ghost" id="infSaveDraft">초안 저장</button>' +
          '<button type="button" class="btn btn-primary" id="infSavePub">' + (isShared() ? '저장 및 성도 화면 공개 반영' : '이 기기에 저장') + '</button>' +
        '</div>' +
      '</div>';

    function collect() {
      c.name = $('infName').value;
      c.nameEn = $('infNameEn').value;
      c.slug = $('infSlug').value.toLowerCase().replace(/[^a-z0-9-]/g, '');
      c.denomination = $('infDenom').value;
      c.pastors = $('infPastors').value;
      c.phone = $('infPhone').value;
      c.address = $('infAddr').value;
      c.tagline = $('infTag').value;
      c.greeting = $('infGreet').value;
    }

    $('infoFullFields').addEventListener('click', function () { collect(); S.save(); S.setView('fields'); });
    $('infSaveDraft').addEventListener('click', function () {
      collect();
      pushDraftToStore(false).then(function () { S.toast('초안으로 저장했습니다.'); });
    });
    $('infSavePub').addEventListener('click', function () {
      collect();
      pushDraftToStore(true).then(function (r) {
        S.toast(r.mode === 'shared' ? '저장하고 성도 화면에 반영했습니다.' : '이 기기에만 저장되었습니다 (공유 저장소 미연결).');
      });
    });
  }

  /* ── 3. 주보 관리 (목록 + 복제 + 1부/2부 + 대표지정 + 공개) ── */
  function sortBulletins(list) {
    return list.slice().sort(function (a, b) {
      var da = String(a.date || ''), db = String(b.date || '');
      if (da !== db) return db.localeCompare(da);
      return (b.isPrimary ? 1 : 0) - (a.isPrimary ? 1 : 0);
    });
  }

  function cloneLatestBulletin() {
    var list = sortBulletins(S.ensureBulletins());
    var src = list[0] ? S.clone(list[0]) : S.clone(D().bulletin);
    src.id = 'bul-' + Date.now();
    src.date = S.todayISO();
    src.status = 'draft';
    src.isPrimary = true;
    D().bulletins.unshift(src);
    editingBulId = src.id;
    S.save();
    S.toast('지난 주보를 복제해 새 초안을 만들었습니다.');
  }

  function renderBulletins(box) {
    var list = sortBulletins(S.ensureBulletins());
    if (!editingBulId && list[0]) editingBulId = list[0].id;
    var cur = list.filter(function (x) { return x.id === editingBulId; })[0] || list[0];

    var rowsHtml = list.map(function (b) {
      var isCur = cur && b.id === cur.id;
      return '<tr class="' + (isCur ? 'is-sel' : '') + '">' +
        '<td><b>' + esc(b.date || '') + '</b></td>' +
        '<td>' + esc(b.serviceLabel || '주일 예배') + '</td>' +
        '<td><input type="radio" name="primaryBul_' + esc(b.date) + '" ' + (b.isPrimary ? 'checked' : '') + ' data-bul-primary="' + esc(b.id) + '" aria-label="대표 주보 지정"></td>' +
        '<td>' + esc(b.title || '(제목 없음)') + '<br><small style="color:var(--muted)">' + esc(b.ref || '') + '</small></td>' +
        '<td><span class="badge-st ' + (b.status === 'draft' ? 'is-draft' : 'is-pub') + '">' + (b.status === 'draft' ? '초안' : '공개') + '</span></td>' +
        '<td class="t-acts">' +
          '<button type="button" class="btn btn-ghost btn-xs" data-bul-edit="' + esc(b.id) + '">편집</button>' +
          '<button type="button" class="btn btn-ghost btn-xs" data-bul-dup="' + esc(b.id) + '">복제</button>' +
          '<button type="button" class="btn btn-ghost btn-xs" data-bul-del="' + esc(b.id) + '">삭제</button>' +
        '</td>' +
      '</tr>';
    }).join('');

    var editorHtml = cur ? (
      '<div class="card adm-form-card" style="margin-top:16px">' +
        '<div class="adm-card-head">' +
          '<div><h3>주보 편집 · ' + esc(cur.date || '') + ' (' + esc(cur.serviceLabel || '주일 예배') + ')</h3>' +
            '<p class="sub">' + (isShared() ? '공개하기를 누르면 성도 화면 주보 탭과 날짜별 아카이브에 즉시 게시됩니다.' : '현재 공유 저장소 미연결 상태 — 저장 시 이 기기에만 보관됩니다.') + '</p></div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
            '<button type="button" class="btn btn-ghost btn-sm" id="admBulPrint">🖨 인쇄용 보기</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="admBulPreview">성도 화면 미리보기</button>' +
          '</div>' +
        '</div>' +
        '<div class="adm-grid-3">' +
          '<label>예배 날짜<input type="date" id="abDate" value="' + esc(cur.date || '') + '"></label>' +
          '<label>예배 구분<input type="text" id="abLabel" value="' + esc(cur.serviceLabel || '주일 예배') + '" placeholder="예: 1부 예배, 2부 예배, 주일 예배"></label>' +
          '<label style="display:flex;align-items:center;gap:8px;padding-top:22px"><input type="checkbox" id="abPrimary" ' + (cur.isPrimary ? 'checked' : '') + ' style="width:auto"> 이 날짜 대표 주보로 지정</label>' +
          '<label>설교 제목<input type="text" id="abTitle" value="' + esc(cur.title || '') + '"></label>' +
          '<label>성경 본문<input type="text" id="abRef" value="' + esc(cur.ref || '') + '"></label>' +
          '<label>설교자<input type="text" id="abPreacher" value="' + esc(cur.preacher || '') + '"></label>' +
          '<label style="grid-column:1/-1">찬송<input type="text" id="abHymns" value="' + esc(cur.hymns || '') + '"></label>' +
          '<label style="grid-column:1/-1">예배 순서 (한 줄에 하나 · 순서: 내용)<textarea id="abOrder" rows="5">' +
            esc((cur.order || []).map(function (o) { return (o.part || '') + ': ' + (o.body || ''); }).join('\n')) + '</textarea></label>' +
          '<label style="grid-column:1/-1">주보 광고/소식 (한 줄에 하나)<textarea id="abNews" rows="4">' +
            esc((cur.news || []).join('\n')) + '</textarea></label>' +
        '</div>' +
        '<div class="adm-actions">' +
          '<button type="button" class="btn btn-ghost" id="abSaveDraft">초안으로 저장</button>' +
          '<button type="button" class="btn btn-primary" id="abPublish">' + (isShared() ? '성도 화면에 주보 공개하기' : '이 기기에만 저장 (미연결)') + '</button>' +
        '</div>' +
      '</div>'
    ) : '';

    box.innerHTML =
      '<div class="card">' +
        '<div class="adm-card-head">' +
          '<div><h3>주보 목록 (날짜별 아카이브 · 1부/2부)</h3><p class="sub">같은 날짜에 여러 부 주보가 있으면 「대표」를 체크한 주보가 먼저 보입니다.</p></div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
            '<button type="button" class="btn btn-primary btn-sm" id="abCloneLast">지난 주보 복제</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="abNewEmpty">+ 빈 주보 만들기</button>' +
          '</div>' +
        '</div>' +
        '<div class="adm-table-wrap"><table class="adm-table">' +
          '<thead><tr><th>날짜</th><th>예배</th><th>대표</th><th>설교 · 본문</th><th>상태</th><th>관리</th></tr></thead>' +
          '<tbody>' + (rowsHtml || '<tr><td colspan="6" style="text-align:center;color:var(--muted)">아직 주보가 없습니다.</td></tr>') + '</tbody>' +
        '</table></div>' +
      '</div>' + editorHtml;

    $('abCloneLast').addEventListener('click', function () { cloneLatestBulletin(); render(); });
    $('abNewEmpty').addEventListener('click', function () {
      var nb = S.clone(S.blank().bulletin);
      nb.id = 'bul-' + Date.now();
      nb.date = S.todayISO();
      nb.serviceLabel = '주일 예배';
      nb.isPrimary = true;
      nb.status = 'draft';
      D().bulletins.unshift(nb);
      editingBulId = nb.id;
      S.save();
      render();
    });

    qsa('[data-bul-edit]', box).forEach(function (b) {
      b.addEventListener('click', function () { editingBulId = b.getAttribute('data-bul-edit'); render(); });
    });
    qsa('[data-bul-dup]', box).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-bul-dup');
        var src = D().bulletins.filter(function (x) { return x.id === id; })[0];
        if (!src) return;
        var copy = S.clone(src);
        copy.id = 'bul-' + Date.now();
        copy.date = S.todayISO();
        copy.status = 'draft';
        D().bulletins.unshift(copy);
        editingBulId = copy.id;
        S.save();
        render();
        S.toast('선택한 주보를 복제했습니다.');
      });
    });
    qsa('[data-bul-del]', box).forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-bul-del');
        if (!window.confirm('이 주보를 삭제할까요?')) return;
        D().bulletins = D().bulletins.filter(function (x) { return x.id !== id; });
        if (editingBulId === id) editingBulId = '';
        S.save();
        S.refresh(true);
        if (isShared()) window.HM_STORE.deleteBulletin(id).catch(function () {});
        render();
        S.toast('주보를 삭제했습니다.');
      });
    });
    qsa('[data-bul-primary]', box).forEach(function (r) {
      r.addEventListener('change', function () {
        var id = r.getAttribute('data-bul-primary');
        var target = D().bulletins.filter(function (x) { return x.id === id; })[0];
        if (!target) return;
        D().bulletins.forEach(function (x) {
          if (x.date === target.date) x.isPrimary = (x.id === id);
        });
        S.save();
        S.refresh(true);
        if (isShared()) window.HM_STORE.saveBulletin(target).catch(function () {});
        render();
        S.toast(target.date + ' 대표 주보를 변경했습니다.');
      });
    });

    if (cur) {
      function applyForm(nextStatus) {
        cur.date = $('abDate').value || S.todayISO();
        cur.serviceLabel = $('abLabel').value || '주일 예배';
        cur.isPrimary = $('abPrimary').checked;
        cur.title = $('abTitle').value;
        cur.ref = $('abRef').value;
        cur.preacher = $('abPreacher').value;
        cur.hymns = $('abHymns').value;
        cur.order = $('abOrder').value.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean).map(function (l) {
          var i = l.indexOf(':');
          return i > -1 ? { part: l.slice(0, i).trim(), body: l.slice(i + 1).trim(), by: '' } : { part: l, body: '', by: '' };
        });
        cur.news = $('abNews').value.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
        if (nextStatus) cur.status = nextStatus;
        if (cur.isPrimary) {
          D().bulletins.forEach(function (x) { if (x.date === cur.date && x.id !== cur.id) x.isPrimary = false; });
        }
        /* 레거시 bulletin 필드도 대표 공개 주보로 동기화 */
        var pubSorted = sortBulletins(D().bulletins.filter(function (x) { return x.status !== 'draft'; }));
        if (pubSorted[0]) {
          D().bulletin = S.clone(pubSorted[0]);
          D().archive = pubSorted.slice(1).map(function (x) { return S.clone(x); });
        }
      }

      $('abSaveDraft').addEventListener('click', function () {
        applyForm('draft');
        S.save();
        S.refresh(true);
        if (isShared()) {
          window.HM_STORE.saveBulletin(cur).then(function () {
            editingBulId = cur.id;
            S.save();
            render();
            S.toast('초안으로 저장했습니다 (성도 화면에는 노출되지 않습니다).');
          }).catch(function (err) {
            render();
            S.toast('공유 저장소 오류: ' + (err && err.message ? err.message : '다시 시도해 주세요.'));
          });
        } else {
          render();
          S.toast('초안으로 저장했습니다 (이 기기에만 저장).');
        }
      });
      $('abPublish').addEventListener('click', function () {
        applyForm('published');
        S.save();
        S.refresh(true);
        if (isShared()) {
          window.HM_STORE.saveBulletin(cur).then(function () {
            editingBulId = cur.id;
            S.save();
            return window.HM_STORE.saveDraft(S.fullData(false), true);
          }).then(function () {
            syncTopStatus();
            render();
            S.toast('성도 화면에 주보를 실제 공개했습니다!');
          }).catch(function (err) {
            S.toast('공유 저장소 오류: ' + (err && err.message ? err.message : '다시 시도해 주세요.'));
          });
        } else {
          render();
          S.toast('이 기기에만 저장되었습니다 (공유 저장소 미연결).');
        }
      });
      $('admBulPreview').addEventListener('click', function () { S.setView('site'); });
      $('admBulPrint').addEventListener('click', function () {
        var w = window.open('', '_blank');
        if (!w) { S.toast('팝업 차단을 해제해 주세요.'); return; }
        w.document.open();
        w.document.write(window.HM_SITE.doc(S.fullData(true)));
        w.document.close();
        setTimeout(function () { try { w.print(); } catch (e) {} }, 400);
      });
    }
  }

  /* ── 4. 소식 관리 ─────────────────────────────────────── */
  function renderNews(box) {
    var d = D();
    if (!Array.isArray(d.newsItems)) d.newsItems = [];
    box.innerHTML =
      '<div class="card">' +
        '<div class="adm-card-head"><div><h3>교회 소식 관리</h3><p class="sub">주보에 묶이지 않고 독립적으로 올리고 내릴 수 있는 소식입니다.</p></div>' +
          '<button type="button" class="btn btn-primary btn-sm" id="newsAddBtn">+ 새 소식 추가</button></div>' +
        '<div id="newsRows" class="adm-list"></div>' +
        '<div class="adm-actions">' +
          '<button type="button" class="btn btn-primary" id="newsSaveBtn">' + (isShared() ? '소식 저장 및 공개 반영' : '이 기기에만 저장') + '</button>' +
        '</div>' +
      '</div>';

    function drawRows() {
      var listBox = $('newsRows');
      if (!d.newsItems.length) {
        listBox.innerHTML = '<p class="sub">아직 등록된 소식이 없습니다. 「+ 새 소식 추가」를 눌러 보세요.</p>';
        return;
      }
      listBox.innerHTML = d.newsItems.map(function (n, idx) {
        return '<div class="adm-item-card">' +
          '<div class="adm-grid-3">' +
            '<label>날짜<input type="date" data-ni="date" data-idx="' + idx + '" value="' + esc(n.date || S.todayISO()) + '"></label>' +
            '<label>분류<input type="text" data-ni="category" data-idx="' + idx + '" value="' + esc(n.category || '공지') + '"></label>' +
            '<label>상태<select data-ni="status" data-idx="' + idx + '">' +
              '<option value="published"' + (n.status !== 'draft' ? ' selected' : '') + '>공개</option>' +
              '<option value="draft"' + (n.status === 'draft' ? ' selected' : '') + '>초안 (숨김)</option>' +
            '</select></label>' +
            '<label style="grid-column:1/-1">제목<input type="text" data-ni="title" data-idx="' + idx + '" value="' + esc(n.title || '') + '"></label>' +
            '<label style="grid-column:1/-1">내용<textarea data-ni="body" data-idx="' + idx + '" rows="3">' + esc(n.body || '') + '</textarea></label>' +
          '</div>' +
          '<div class="adm-item-foot">' +
            '<label style="display:inline-flex;align-items:center;gap:6px"><input type="checkbox" data-ni="pinned" data-idx="' + idx + '" ' + (n.pinned ? 'checked' : '') + ' style="width:auto"> 상단 고정 공지</label>' +
            '<button type="button" class="btn btn-ghost btn-xs" data-ni-del="' + idx + '">삭제</button>' +
          '</div>' +
        '</div>';
      }).join('');

      qsa('[data-ni]', listBox).forEach(function (el) {
        var handler = function () {
          var idx = +el.getAttribute('data-idx');
          var key = el.getAttribute('data-ni');
          d.newsItems[idx][key] = el.type === 'checkbox' ? el.checked : el.value;
          S.save();
          S.refresh(false);
        };
        el.addEventListener('input', handler);
        el.addEventListener('change', handler);
      });
      qsa('[data-ni-del]', listBox).forEach(function (b) {
        b.addEventListener('click', function () {
          d.newsItems.splice(+b.getAttribute('data-ni-del'), 1);
          S.save(); S.refresh(true); drawRows();
        });
      });
    }

    drawRows();
    $('newsAddBtn').addEventListener('click', function () {
      d.newsItems.unshift({ id: 'news-' + Date.now(), date: S.todayISO(), category: '공지', title: '', body: '', pinned: false, status: 'draft' });
      drawRows();
    });
    $('newsSaveBtn').addEventListener('click', function () {
      pushDraftToStore(true).then(function (r) {
        S.toast(r.mode === 'shared' ? '교회 소식을 저장하고 공개했습니다.' : '이 기기에만 저장되었습니다.');
      });
    });
  }

  /* ── 5. 일정 관리 (월간 달력 + 목록) ──────────────────── */
  function renderSchedule(box) {
    var d = D();
    if (!Array.isArray(d.schedule)) d.schedule = [];

    var firstDay = new Date(calYear, calMonth, 1).getDay();
    var daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    var ym = calYear + '-' + String(calMonth + 1).padStart(2, '0');
    var cells = '';
    for (var i = 0; i < firstDay; i++) cells += '<div class="cal-cell is-empty"></div>';
    for (var day = 1; day <= daysInMonth; day++) {
      var iso = ym + '-' + String(day).padStart(2, '0');
      var evs = d.schedule.filter(function (s) { return s.date === iso; });
      cells += '<button type="button" class="cal-cell' + (evs.length ? ' has-ev' : '') + '" data-cal-day="' + iso + '">' +
        '<b>' + day + '</b>' +
        evs.slice(0, 2).map(function (ev) { return '<span class="cal-ev">' + esc(ev.title || '일정') + '</span>'; }).join('') +
      '</button>';
    }

    box.innerHTML =
      '<div class="card">' +
        '<div class="adm-card-head">' +
          '<div><h3>일정 캘린더 · ' + calYear + '년 ' + (calMonth + 1) + '월</h3><p class="sub">날짜를 누르면 그 날짜로 새 일정이 바로 추가됩니다.</p></div>' +
          '<div style="display:flex;gap:6px">' +
            '<button type="button" class="btn btn-ghost btn-sm" id="calPrev">◀</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="calNext">▶</button>' +
            '<button type="button" class="btn btn-primary btn-sm" id="schedAddBtn">+ 일정 추가</button>' +
          '</div>' +
        '</div>' +
        '<div class="cal-head"><span>일</span><span>월</span><span>화</span><span>수</span><span>목</span><span>금</span><span>토</span></div>' +
        '<div class="cal-grid">' + cells + '</div>' +
      '</div>' +
      '<div class="card" style="margin-top:16px">' +
        '<h3 style="margin-bottom:10px">일정 목록</h3>' +
        '<div id="schedRows" class="adm-list"></div>' +
        '<div class="adm-actions"><button type="button" class="btn btn-primary" id="schedSaveBtn">' + (isShared() ? '일정 저장 및 공개 반영' : '이 기기에만 저장') + '</button></div>' +
      '</div>';

    function drawSched() {
      var listBox = $('schedRows');
      if (!d.schedule.length) {
        listBox.innerHTML = '<p class="sub">등록된 일정이 없습니다.</p>';
        return;
      }
      listBox.innerHTML = d.schedule.map(function (s, idx) {
        return '<div class="adm-item-card">' +
          '<div class="adm-grid-3">' +
            '<label>날짜<input type="date" data-sc="date" data-idx="' + idx + '" value="' + esc(s.date || '') + '"></label>' +
            '<label>제목<input type="text" data-sc="title" data-idx="' + idx + '" value="' + esc(s.title || '') + '"></label>' +
            '<label>상태<select data-sc="status" data-idx="' + idx + '">' +
              '<option value="published"' + (s.status !== 'draft' ? ' selected' : '') + '>공개</option>' +
              '<option value="draft"' + (s.status === 'draft' ? ' selected' : '') + '>초안 (숨김)</option>' +
            '</select></label>' +
            '<label>시간<input type="text" data-sc="time" data-idx="' + idx + '" value="' + esc(s.time || '') + '" placeholder="예: 오후 4시"></label>' +
            '<label>장소<input type="text" data-sc="place" data-idx="' + idx + '" value="' + esc(s.place || '') + '" placeholder="예: 본당"></label>' +
            '<div style="display:flex;align-items:flex-end"><button type="button" class="btn btn-ghost btn-xs" data-sc-del="' + idx + '">삭제</button></div>' +
          '</div>' +
        '</div>';
      }).join('');

      qsa('[data-sc]', listBox).forEach(function (el) {
        var fn = function () {
          var idx = +el.getAttribute('data-idx');
          d.schedule[idx][el.getAttribute('data-sc')] = el.value;
          S.save(); S.refresh(false);
        };
        el.addEventListener('input', fn);
        el.addEventListener('change', fn);
      });
      qsa('[data-sc-del]', listBox).forEach(function (b) {
        b.addEventListener('click', function () {
          d.schedule.splice(+b.getAttribute('data-sc-del'), 1);
          S.save(); S.refresh(true); render();
        });
      });
    }
    drawSched();

    $('calPrev').addEventListener('click', function () { calMonth--; if (calMonth < 0) { calMonth = 11; calYear--; } render(); });
    $('calNext').addEventListener('click', function () { calMonth++; if (calMonth > 11) { calMonth = 0; calYear++; } render(); });
    qsa('[data-cal-day]', box).forEach(function (b) {
      b.addEventListener('click', function () {
        d.schedule.unshift({ date: b.getAttribute('data-cal-day'), title: '새 일정', time: '', place: '본당', status: 'published' });
        S.save(); render();
      });
    });
    $('schedAddBtn').addEventListener('click', function () {
      d.schedule.unshift({ date: S.todayISO(), title: '', time: '', place: '본당', status: 'published' });
      drawSched();
    });
    $('schedSaveBtn').addEventListener('click', function () {
      pushDraftToStore(true).then(function (r) {
        S.toast(r.mode === 'shared' ? '일정을 저장하고 공개했습니다.' : '이 기기에만 저장되었습니다.');
      });
    });
  }

  /* ── 6. 설교 영상 + 설교자 썸네일 템플릿 제작기 ─────────── */
  function drawThumbCanvas() {
    var canvas = $('thumbCanvas');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var c = D().church || {};
    var is169 = thumbState.ratio === '16:9';
    var W = is169 ? 1280 : 1080;
    var H = is169 ? 720 : 1920;
    canvas.width = W;
    canvas.height = H;

    var tpl = thumbState.template;
    var bg1 = '#1C354D', bg2 = '#3A5E7A', fg = '#FFFFFF', sub = '#D8E3EE', acc = '#E08A54';
    if (tpl === 'chip') { bg1 = '#FAF8F4'; bg2 = '#F1EAE0'; fg = '#1B2536'; sub = '#5E6877'; acc = '#D97706'; }
    if (tpl === 'band') { bg1 = '#9E1B1B'; bg2 = '#781212'; fg = '#FFFFFF'; sub = '#FDE2E2'; acc = '#FFFFFF'; }
    if (tpl === 'split') { bg1 = '#172536'; bg2 = '#EFECE6'; fg = '#FFFFFF'; sub = '#4A5568'; acc = '#C85A17'; }
    if (tpl === 'banner') { bg1 = '#EAE4D8'; bg2 = '#DFD6C5'; fg = '#1E293B'; sub = '#5E6877'; acc = '#C85A17'; }

    if (tpl === 'split') {
      ctx.fillStyle = bg2;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = bg1;
      if (is169) ctx.fillRect(thumbState.flip ? W * 0.62 : 0, 0, W * 0.38, H);
      else ctx.fillRect(0, 0, W, H * 0.44);
    } else {
      var grd = ctx.createLinearGradient(0, 0, W, H);
      grd.addColorStop(0, bg1);
      grd.addColorStop(1, bg2);
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, W, H);
    }

    if (tpl === 'band') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, H * 0.78, W, H * 0.22);
    }

    /* 테두리 라인 */
    ctx.strokeStyle = tpl === 'chip' || tpl === 'banner' ? 'rgba(30,41,59,0.16)' : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 3;
    ctx.strokeRect(28, 28, W - 56, H - 56);

    function drawTextPart(x, y, maxW, align) {
      ctx.textAlign = align || 'left';
      /* 교회명 */
      ctx.fillStyle = tpl === 'split' && is169 ? '#1B2536' : sub;
      ctx.font = '600 ' + (is169 ? 28 : 34) + 'px Pretendard, sans-serif';
      ctx.fillText(c.name || '우리 교회', align === 'right' ? W - 64 : x, is169 ? 82 : 110);

      /* 예배 꼬리표 */
      var svc = thumbState.service || '주일예배';
      ctx.fillStyle = acc;
      ctx.font = '700 ' + (is169 ? 30 : 38) + 'px Pretendard, sans-serif';
      ctx.fillText(svc, x, y);

      /* 설교 제목 */
      ctx.fillStyle = tpl === 'split' && is169 && !thumbState.flip ? '#1B2536' : fg;
      ctx.font = '700 ' + (is169 ? 62 : 78) + 'px "Noto Serif KR", serif';
      var words = (thumbState.title || '설교 제목을 입력하세요').split('');
      var line = '', ly = y + (is169 ? 84 : 104);
      words.forEach(function (ch) {
        var test = line + ch;
        if (ctx.measureText(test).width > maxW) {
          ctx.fillText(line, x, ly);
          line = ch;
          ly += (is169 ? 78 : 96);
        } else line = test;
      });
      if (line) ctx.fillText(line, x, ly);

      /* 본문 · 설교자 · 날짜 */
      ctx.fillStyle = tpl === 'band' ? '#1B2536' : (tpl === 'split' && is169 ? '#4A5568' : sub);
      ctx.font = '600 ' + (is169 ? 30 : 36) + 'px Pretendard, sans-serif';
      var metaY = tpl === 'band' ? H * 0.89 : ly + (is169 ? 74 : 92);
      var meta = [thumbState.ref, thumbState.preacher, thumbState.date].filter(Boolean).join('  ·  ');
      ctx.fillText(meta, tpl === 'band' ? 72 : x, metaY);
    }

    function drawPhotoAndText() {
      var hasImg = !!thumbState.photo;
      if (hasImg) {
        var img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = function () {
          var pw = is169 ? W * 0.34 : W * 0.62;
          var ph = is169 ? H * 0.74 : H * 0.36;
          var px = is169 ? (thumbState.flip ? 64 : W - pw - 64) : (W - pw) / 2;
          var py = is169 ? (H - ph) / 2 : H * 0.48;
          ctx.save();
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(px, py, pw, ph, 26);
          else ctx.rect(px, py, pw, ph);
          ctx.clip();
          var scale = Math.max(pw / img.width, ph / img.height);
          var dw = img.width * scale, dh = img.height * scale;
          ctx.drawImage(img, px + (pw - dw) / 2, py + (ph - dh) / 2, dw, dh);
          ctx.restore();
          var tx = is169 ? (thumbState.flip ? W * 0.44 : 78) : 78;
          var tw = is169 ? W * 0.50 : W - 156;
          drawTextPart(tx, is169 ? 210 : 210, tw, 'left');
        };
        img.onerror = function () {
          drawTextPart(78, 210, W - 156, 'left');
        };
        img.src = thumbState.photo;
      } else {
        var tx = (tpl === 'split' && is169 && !thumbState.flip) ? W * 0.44 : 78;
        drawTextPart(tx, is169 ? 220 : 480, is169 ? W * 0.52 : W - 156, 'left');
      }
    }
    drawPhotoAndText();
  }

  function renderSermons(box) {
    var d = D();
    var c = d.church || {};
    var b0 = S.ensureBulletins()[0] || d.bulletin || {};
    if (!thumbState.date) thumbState.date = b0.date || S.todayISO();
    if (!thumbState.title) thumbState.title = b0.title || '';
    if (!thumbState.ref) thumbState.ref = b0.ref || '';
    if (!thumbState.preacher) thumbState.preacher = b0.preacher || S.pastorShort();
    if (!thumbState.photo && c.pastorPhoto) thumbState.photo = c.pastorPhoto;

    box.innerHTML =
      '<div class="card">' +
        '<div class="adm-card-head">' +
          '<div><h3>🎨 설교자 썸네일 템플릿 제작기</h3><p class="sub">유튜브 16:9 · 쇼츠 9:16 썸네일을 바로 만들어 이미지로 내려받을 수 있습니다.</p></div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
            '<button type="button" class="btn ' + (thumbState.ratio === '16:9' ? 'btn-primary' : 'btn-ghost') + ' btn-sm" data-tratio="16:9">유튜브 16:9</button>' +
            '<button type="button" class="btn ' + (thumbState.ratio === '9:16' ? 'btn-primary' : 'btn-ghost') + ' btn-sm" data-tratio="9:16">쇼츠 9:16</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" id="thumbFlip">⇄ 좌우 바꾸기</button>' +
          '</div>' +
        '</div>' +
        '<div class="thumb-grid">' +
          '<div class="thumb-stage">' +
            '<canvas id="thumbCanvas"></canvas>' +
            '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">' +
              '<button type="button" class="btn btn-primary" id="thumbDownload">⬇ 썸네일 이미지 받기 (PNG)</button>' +
              '<label class="btn btn-ghost">🖼 설교자 사진 올리기<input type="file" id="thumbPhotoUp" accept="image/*" hidden></label>' +
              (c.pastorPhoto ? '<button type="button" class="btn btn-ghost btn-sm" id="thumbUsePastor">담임목사 사진 쓰기</button>' : '') +
              '<button type="button" class="btn btn-ghost btn-sm" id="thumbClearPhoto">사진 빼기</button>' +
            '</div>' +
          '</div>' +
          '<div class="thumb-controls">' +
            '<div class="tpl-pills">' +
              [['navy', '모던 네이비'], ['chip', '꼬리표 칩'], ['band', '아래 정보 띠'], ['split', '반반 서류'], ['banner', '집회 표어']].map(function (t) {
                return '<button type="button" class="btn btn-sm ' + (thumbState.template === t[0] ? 'btn-dark' : 'btn-ghost') + '" data-ttpl="' + t[0] + '">' + t[1] + '</button>';
              }).join('') +
            '</div>' +
            '<div class="adm-grid-2" style="margin-top:12px">' +
              '<label>예배 구분<input type="text" id="thSvc" value="' + esc(thumbState.service) + '"></label>' +
              '<label>날짜<input type="text" id="thDate" value="' + esc(thumbState.date) + '"></label>' +
              '<label style="grid-column:1/-1">설교 제목<input type="text" id="thTitle" value="' + esc(thumbState.title) + '"></label>' +
              '<label>성경 본문<input type="text" id="thRef" value="' + esc(thumbState.ref) + '"></label>' +
              '<label>설교자<input type="text" id="thPreacher" value="' + esc(thumbState.preacher) + '"></label>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="card" style="margin-top:16px">' +
        '<div class="adm-card-head"><div><h3>설교 영상 연결</h3><p class="sub">대표 유튜브 링크와 최근 설교 목록을 관리합니다.</p></div>' +
          '<button type="button" class="btn btn-ghost btn-sm" id="sermAddBtn">+ 설교 추가</button></div>' +
        '<label style="display:block;margin-bottom:14px">대표 유튜브 영상 또는 채널 주소<input type="url" id="sermYt" value="' + esc(c.youtube || '') + '" placeholder="https://youtu.be/... 또는 https://www.youtube.com/@..."></label>' +
        '<div id="sermRows" class="adm-list"></div>' +
        '<div class="adm-actions"><button type="button" class="btn btn-primary" id="sermSaveBtn">' + (isShared() ? '설교 영상 저장 및 공개' : '이 기기에만 저장') + '</button></div>' +
      '</div>';

    drawThumbCanvas();

    qsa('[data-tratio]', box).forEach(function (b) {
      b.addEventListener('click', function () { thumbState.ratio = b.getAttribute('data-tratio'); render(); });
    });
    qsa('[data-ttpl]', box).forEach(function (b) {
      b.addEventListener('click', function () { thumbState.template = b.getAttribute('data-ttpl'); render(); });
    });
    $('thumbFlip').addEventListener('click', function () { thumbState.flip = !thumbState.flip; drawThumbCanvas(); });
    ['thSvc', 'thDate', 'thTitle', 'thRef', 'thPreacher'].forEach(function (id) {
      var map = { thSvc: 'service', thDate: 'date', thTitle: 'title', thRef: 'ref', thPreacher: 'preacher' };
      $(id).addEventListener('input', function () { thumbState[map[id]] = $(id).value; drawThumbCanvas(); });
    });
    $('thumbPhotoUp').addEventListener('change', function () {
      var f = this.files && this.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () { thumbState.photo = rd.result; drawThumbCanvas(); };
      rd.readAsDataURL(f);
    });
    if ($('thumbUsePastor')) $('thumbUsePastor').addEventListener('click', function () { thumbState.photo = c.pastorPhoto || ''; drawThumbCanvas(); });
    $('thumbClearPhoto').addEventListener('click', function () { thumbState.photo = ''; drawThumbCanvas(); });
    $('thumbDownload').addEventListener('click', function () {
      var cv = $('thumbCanvas');
      if (!cv) return;
      var a = document.createElement('a');
      a.href = cv.toDataURL('image/png');
      a.download = '설교썸네일-' + (thumbState.date || 'sermon') + '.png';
      a.click();
      S.toast('설교 썸네일 PNG를 내려받았습니다.');
    });

    function drawSermRows() {
      var listBox = $('sermRows');
      listBox.innerHTML = (d.sermons || []).map(function (s, idx) {
        return '<div class="adm-item-card"><div class="adm-grid-3">' +
          '<label>날짜<input type="date" data-sr="date" data-idx="' + idx + '" value="' + esc(s.date || '') + '"></label>' +
          '<label>설교 제목<input type="text" data-sr="title" data-idx="' + idx + '" value="' + esc(s.title || '') + '"></label>' +
          '<label>본문<input type="text" data-sr="ref" data-idx="' + idx + '" value="' + esc(s.ref || '') + '"></label>' +
          '<label>설교자<input type="text" data-sr="preacher" data-idx="' + idx + '" value="' + esc(s.preacher || '') + '"></label>' +
          '<label>유튜브 링크<input type="url" data-sr="youtubeUrl" data-idx="' + idx + '" value="' + esc(s.youtubeUrl || '') + '"></label>' +
          '<div style="display:flex;align-items:flex-end"><button type="button" class="btn btn-ghost btn-xs" data-sr-del="' + idx + '">삭제</button></div>' +
        '</div></div>';
      }).join('');
      qsa('[data-sr]', listBox).forEach(function (el) {
        el.addEventListener('input', function () {
          d.sermons[+el.getAttribute('data-idx')][el.getAttribute('data-sr')] = el.value;
          S.save(); S.refresh(false);
        });
      });
      qsa('[data-sr-del]', listBox).forEach(function (b) {
        b.addEventListener('click', function () { d.sermons.splice(+b.getAttribute('data-sr-del'), 1); drawSermRows(); });
      });
    }
    drawSermRows();
    $('sermYt').addEventListener('input', function () { c.youtube = $('sermYt').value; S.save(); S.refresh(false); });
    $('sermAddBtn').addEventListener('click', function () {
      d.sermons.unshift({ date: S.todayISO(), title: '', ref: '', preacher: S.pastorShort(), youtubeUrl: '' });
      drawSermRows();
    });
    $('sermSaveBtn').addEventListener('click', function () {
      pushDraftToStore(true).then(function (r) {
        S.toast(r.mode === 'shared' ? '설교 영상을 저장하고 공개했습니다.' : '이 기기에만 저장되었습니다.');
      });
    });
  }

  /* ── 7. 꾸미기 · 공개 상태 ─────────────────────────────── */
  function renderDesign(box) {
    var d = D();
    var c = d.church || {};
    var st = storeInfo();
    var pub = st.mode === 'shared' ? st.isPublished : !!(d.publishState && d.publishState.isPublished);
    var navMap = { home: '홈', intro: '교회소개', worship: '예배안내', bulletin: '주보', news: '교회소식', schedule: '일정', sermon: '설교·영상', visit: '오시는 길' };
    var defOrder = ['home', 'intro', 'worship', 'bulletin', 'news', 'schedule', 'sermon', 'visit'];
    if (!Array.isArray(c.navOrder) || !c.navOrder.length) c.navOrder = defOrder.slice();
    defOrder.forEach(function (k) { if (c.navOrder.indexOf(k) === -1) c.navOrder.push(k); });
    if (!c.nav) c.nav = {};

    box.innerHTML =
      '<div class="card" style="margin-bottom:16px">' +
        '<div class="adm-card-head">' +
          '<div><h3>🔤 글꼴 · 글씨 크기 · 두께</h3><p class="sub">홈페이지의 모든 글씨(제목·본문·메뉴·버튼·주보·푸터)에 한 번에 적용됩니다 · 어르신을 위한 큰 글씨도 여기서.</p></div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
            '<button type="button" class="btn btn-ghost btn-sm" id="desFontPreview">성도 화면 미리보기</button>' +
            '<button type="button" class="btn btn-primary btn-sm" id="desFontSave">' + (isShared() ? '저장하고 성도 화면에 반영' : '이 기기에 저장') + '</button>' +
          '</div>' +
        '</div>' +
        window.HM_SITE.fontPickerHTML(c) +
        '<div class="fp-live">' +
          '<div class="fp-live-head"><span>실시간 미리보기 — 홈페이지 전체에 바로 적용됩니다</span>' +
            '<div class="seg" role="group" aria-label="미리보기 폭">' +
              '<button type="button" data-fdev="desktop" class="is-on" aria-pressed="true">데스크톱</button>' +
              '<button type="button" data-fdev="mobile" aria-pressed="false">모바일</button>' +
            '</div>' +
          '</div>' +
          '<div class="fp-live-stage" id="desFontStage"><iframe id="desFontFrame" title="글꼴 실시간 미리보기" data-autosize="1"></iframe></div>' +
        '</div>' +
      '</div>' +

      '<div class="card">' +
        '<div class="adm-card-head">' +
          '<div><h3>홈페이지 공개 상태</h3><p class="sub">' + (isShared() ? '공개 중으로 켜면 성도들이 로그인 없이 같은 주소에서 최신 내용을 봅니다.' : '공유 저장소가 연결되지 않아 현재 기기 미리보기만 가능합니다.') + '</p></div>' +
          '<span class="pub-badge ' + (pub ? 'is-live' : 'is-draft') + '">' + (pub ? '공개 중' : '비공개 · 초안') + '</span>' +
        '</div>' +
        '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
          '<button type="button" class="btn btn-primary" id="desPublishBtn">' + (pub ? '공개 상태 유지 · 최신 내용 다시 반영' : '홈페이지 공개하기') + '</button>' +
          '<button type="button" class="btn btn-ghost" id="desStopBtn"' + (pub ? '' : ' disabled') + '>공개 중지</button>' +
          '<button type="button" class="btn btn-ghost" data-share id="desShareBtn">🔗 링크 · HTML / JSON 내보내기</button>' +
        '</div>' +
      '</div>' +

      '<div class="adm-two" style="margin-top:16px">' +
        '<div class="card">' +
          '<h3>템플릿 · 홈 배너 · 로고</h3>' +
          '<div class="adm-grid-2" style="margin-top:12px">' +
            '<label>템플릿<select id="desTheme">' +
              '<option value="ivory"' + (c.theme === 'ivory' ? ' selected' : '') + '>따뜻한 아이보리</option>' +
              '<option value="navy"' + (c.theme === 'navy' ? ' selected' : '') + '>모던 네이비</option>' +
              '<option value="classic"' + (c.theme === 'classic' ? ' selected' : '') + '>클래식 세리토스</option>' +
            '</select></label>' +
            '<label>홈 상단 배너 프리셋<select id="desBannerPreset">' +
              '<option value="warm"' + (c.bannerPreset === 'warm' ? ' selected' : '') + '>따뜻한 빛</option>' +
              '<option value="sanctuary"' + (c.bannerPreset === 'sanctuary' ? ' selected' : '') + '>차분한 예배당</option>' +
              '<option value="none"' + (c.bannerPreset === 'none' ? ' selected' : '') + '>배경 없음</option>' +
            '</select></label>' +
            '<label>대표 컬러<input type="color" id="desAccent" value="' + esc(c.accent || '#C85A17') + '" style="height:40px;padding:4px"></label>' +
            '<label>로고 글자 (2~3자)<input type="text" id="desInitial" maxlength="4" value="' + esc(c.initial || '') + '" placeholder="예: CPC"></label>' +
            '<label style="grid-column:1/-1">배너 사진 주소 (선택)<input type="url" id="desBannerImg" value="' + esc(c.bannerImage || '') + '" placeholder="https://..."></label>' +
            '<div style="grid-column:1/-1;display:flex;gap:8px;flex-wrap:wrap">' +
              '<label class="btn btn-ghost btn-sm">🖼 로고 이미지 올리기<input type="file" id="desLogoUp" accept="image/*" hidden></label>' +
              (c.logoImage ? '<button type="button" class="btn btn-ghost btn-sm" id="desLogoRm">로고 이미지 빼기</button>' : '') +
              '<label class="btn btn-ghost btn-sm">🖼 배너 이미지 올리기<input type="file" id="desBanUp" accept="image/*" hidden></label>' +
              (c.bannerImage ? '<button type="button" class="btn btn-ghost btn-sm" id="desBanRm">배너 이미지 빼기</button>' : '') +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="card">' +
          '<h3>성도 화면 메뉴 순서 · 숨기기</h3>' +
          '<p class="sub" style="margin-bottom:10px">위/아래로 순서를 바꾸고, 쓰지 않는 메뉴는 숨길 수 있습니다.</p>' +
          '<ul class="menu-order-list" id="menuOrderList">' +
            c.navOrder.map(function (k, idx) {
              var on = c.nav[k] !== false;
              return '<li>' +
                '<span><b>' + esc(navMap[k] || k) + '</b></span>' +
                '<div class="mo-acts">' +
                  '<button type="button" class="btn btn-ghost btn-xs" data-mo-up="' + idx + '"' + (idx === 0 ? ' disabled' : '') + '>▲</button>' +
                  '<button type="button" class="btn btn-ghost btn-xs" data-mo-dn="' + idx + '"' + (idx === c.navOrder.length - 1 ? ' disabled' : '') + '>▼</button>' +
                  '<button type="button" class="btn btn-xs ' + (on ? 'btn-primary' : 'btn-ghost') + '" data-mo-tog="' + k + '">' + (on ? '보임' : '숨김') + '</button>' +
                '</div>' +
              '</li>';
            }).join('') +
          '</ul>' +
        '</div>' +
      '</div>';

    $('desTheme').addEventListener('change', function () { c.theme = this.value; S.refresh(true); });
    $('desBannerPreset').addEventListener('change', function () { c.bannerPreset = this.value; S.refresh(true); });
    $('desAccent').addEventListener('input', function () { c.accent = this.value; S.refresh(false); });
    $('desInitial').addEventListener('input', function () { c.initial = this.value; S.refresh(false); });
    $('desBannerImg').addEventListener('input', function () { c.bannerImage = this.value; S.refresh(false); });
    $('desLogoUp').addEventListener('change', function () {
      var f = this.files && this.files[0]; if (!f) return;
      var rd = new FileReader(); rd.onload = function () { c.logoImage = rd.result; S.refresh(true); render(); }; rd.readAsDataURL(f);
    });
    if ($('desLogoRm')) $('desLogoRm').addEventListener('click', function () { c.logoImage = ''; S.refresh(true); render(); });
    $('desBanUp').addEventListener('change', function () {
      var f = this.files && this.files[0]; if (!f) return;
      var rd = new FileReader(); rd.onload = function () { c.bannerImage = rd.result; S.refresh(true); render(); }; rd.readAsDataURL(f);
    });
    if ($('desBanRm')) $('desBanRm').addEventListener('click', function () { c.bannerImage = ''; S.refresh(true); render(); });

    /* 글꼴 · 글씨 크기 · 두께 — 바꾸면 위 미리보기와 빌더·세부 편집 미리보기에 즉시 적용 */
    var fp = box.querySelector('[data-fontpick]');
    var fontFrame = $('desFontFrame');
    var fontTimer = 0;
    function paintFontPreview() {
      if (!fontFrame) return;
      try { fontFrame.srcdoc = window.HM_SITE.doc(S.fullData(true)); } catch (e) {}
    }
    if (fp) {
      window.HM_SITE.bindFontPicker(fp, c, function () {
        S.refresh(true);
        syncTopStatus();
        clearTimeout(fontTimer);
        fontTimer = setTimeout(paintFontPreview, 220);
      });
    }
    paintFontPreview();
    qsa('[data-fdev]', box).forEach(function (b) {
      b.addEventListener('click', function () {
        qsa('[data-fdev]', box).forEach(function (x) {
          var on = x === b;
          x.classList.toggle('is-on', on);
          x.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        var stage = $('desFontStage');
        if (stage) stage.classList.toggle('is-mobile', b.getAttribute('data-fdev') === 'mobile');
      });
    });
    if ($('desFontPreview')) $('desFontPreview').addEventListener('click', function () { S.setView('site'); });
    if ($('desFontSave')) $('desFontSave').addEventListener('click', function () {
      window.HM_SITE.ensureFonts(c);
      pushDraftToStore(true).then(function (r) {
        S.toast(r.mode === 'shared' ? '글꼴 설정을 저장하고 성도 화면에 반영했습니다.' : '글꼴 설정을 이 기기에 저장했습니다 (공유 저장소 미연결).');
      });
    });

    qsa('[data-mo-up]', box).forEach(function (b) {
      b.addEventListener('click', function () {
        var i = +b.getAttribute('data-mo-up');
        if (i <= 0) return;
        var tmp = c.navOrder[i - 1]; c.navOrder[i - 1] = c.navOrder[i]; c.navOrder[i] = tmp;
        S.refresh(true); render();
      });
    });
    qsa('[data-mo-dn]', box).forEach(function (b) {
      b.addEventListener('click', function () {
        var i = +b.getAttribute('data-mo-dn');
        if (i >= c.navOrder.length - 1) return;
        var tmp = c.navOrder[i + 1]; c.navOrder[i + 1] = c.navOrder[i]; c.navOrder[i] = tmp;
        S.refresh(true); render();
      });
    });
    qsa('[data-mo-tog]', box).forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-mo-tog');
        if (k === 'home') { S.toast('홈 메뉴는 항상 표시됩니다.'); return; }
        c.nav[k] = c.nav[k] === false ? true : false;
        S.refresh(true); render();
      });
    });

    $('desShareBtn').addEventListener('click', function () { S.openShare(); });
    $('desPublishBtn').addEventListener('click', function () {
      if (!d.publishState) d.publishState = {};
      d.publishState.isPublished = true;
      pushDraftToStore(true).then(function (r) {
        render();
        S.toast(r.mode === 'shared' ? '홈페이지를 성도 화면에 공개했습니다!' : '이 기기에만 저장되었습니다 (공유 저장소 미연결).');
      });
    });
    $('desStopBtn').addEventListener('click', function () {
      if (!d.publishState) d.publishState = {};
      d.publishState.isPublished = false;
      S.save();
      if (isShared()) {
        window.HM_STORE.setPublish(false).then(function () {
          syncTopStatus(); render(); S.toast('홈페이지 공개를 중지했습니다.');
        });
      } else {
        syncTopStatus(); render(); S.toast('공개 상태를 비공개로 바꿨습니다.');
      }
    });
  }

  function render() {
    syncTopStatus();
    var box = $('adminBody');
    if (!box) return;
    if (currentTab === 'dash') renderDash(box);
    else if (currentTab === 'info') renderInfo(box);
    else if (currentTab === 'bulletins') renderBulletins(box);
    else if (currentTab === 'news') renderNews(box);
    else if (currentTab === 'schedule') renderSchedule(box);
    else if (currentTab === 'sermons') renderSermons(box);
    else if (currentTab === 'design') renderDesign(box);
  }

  /* ── 이벤트 연결 ──────────────────────────────────────── */
  qsa('#adminTabs button').forEach(function (b) {
    b.addEventListener('click', function () { setTab(b.getAttribute('data-atab')); });
  });
  if ($('adminPreviewBtn')) $('adminPreviewBtn').addEventListener('click', function () { S.setView('site'); });
  try { localStorage.setItem('hm_portal_owner', '1'); } catch (e) {}
  if ($('adminOpenMemberBtn')) $('adminOpenMemberBtn').addEventListener('click', function () {
    try { localStorage.setItem('hm_portal_owner', '1'); } catch (e) {}
    window.open(memberUrl(), '_blank', 'noopener');
  });

  if ($('connForm')) $('connForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var sl = ($('connSlug').value || '').toLowerCase().trim();
    var pin = ($('connPin').value || '').trim();
    if (!window.HM_STORE) return;
    window.HM_STORE.connectAdmin(sl, pin, S.fullData(false)).then(function (res) {
      var remoteDraft = res && (res.draft || res.draft_json);
      if (remoteDraft && remoteDraft.church && !res.created) {
        var cur = D();
        Object.keys(remoteDraft).forEach(function (k) { cur[k] = remoteDraft[k]; });
        if (Array.isArray(res.bulletins) && res.bulletins.length) cur.bulletins = res.bulletins;
        cur.church.slug = sl;
        S.save();
        S.refresh(true);
      } else {
        D().church.slug = sl;
        S.save();
      }
      render();
      S.toast(res && res.created
        ? '새 교회 공유 저장소(' + sl + ')를 생성·연결했습니다.'
        : '공유 저장소(' + sl + ')에 연결되었습니다.');
    }).catch(function (err) {
      syncTopStatus();
      S.toast((err && err.message) ? err.message : '공유 저장소에 연결할 수 없습니다 — 이 기기에만 저장됩니다.');
    });
  });

  if ($('connDisconnectBtn')) $('connDisconnectBtn').addEventListener('click', function () {
    if (window.HM_STORE) window.HM_STORE.clearSession();
    render();
    S.toast('공유 저장소 연결을 해제했습니다 (이 기기 전용).');
  });

  /* 세션 자동 복원 */
  if (window.HM_STORE) {
    var sess = window.HM_STORE.loadSession();
    if (sess && sess.slug && sess.pin) {
      window.HM_STORE.connectAdmin(sess.slug, sess.pin).then(function () {
        syncTopStatus();
      }).catch(function () { syncTopStatus(); });
    }
  }

  window.HM_ADMIN = {
    render: render,
    setTab: setTab
  };

  if (document.querySelector('.view[data-view="admin"]:not([hidden])')) {
    render();
  }
})();
