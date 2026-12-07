/* ============================================================
   성경공부 · 교재 스튜디오 — 과정 설계 · 과 편집 · AI 초안
   ============================================================ */
(function () {
  'use strict';
  var BS = window.BS, S = BS.S;
  var studio = BS.studio = {};

  function el(id) { return document.getElementById(id); }

  studio.render = function () {
    var box = el('tab-studio');
    if (!box) return;
    var c = BS.activeCourse();
    if (!c) {
      box.innerHTML = '<div class="empty"><b>진행 중인 과정이 없습니다</b>새 과정을 만들면 과별 교재 편집기가 열립니다.<div style="margin-top:12px"><button type="button" class="btn btn-primary" data-act="new-course">＋ 새 과정 만들기</button></div></div>';
      return;
    }
    var l = BS.activeLessonObj() || c.lessons[0];
    S.activeLesson = Number(l.no);

    var html = '';
    html += '<div class="card">' +
      '<div class="card-h"><h2>📖 ' + BS.esc(c.name) + '</h2><div class="sp"></div>' +
        '<button type="button" class="btn btn-sm btn-gold" data-act="auto-refs" title="각 과의 성경 본문을 읽고 그 권의 주석·강해만 골라 답습니다">🎯 참고도서 자동 연결</button>' +
        '<button type="button" class="btn btn-sm" data-act="course-info">과정 정보</button>' +
        '<button type="button" class="btn btn-sm" data-act="new-course">＋ 새 과정</button>' +
      '</div>' +
      '<div class="studio-top">' +
        '<div class="field" style="margin:0"><label class="fl" for="st-course">과정 선택</label><select id="st-course">' +
          S.courses.map(function (x) {
            return '<option value="' + x.id + '"' + (x.id === c.id ? ' selected' : '') + '>' + BS.esc(x.name) + ' · ' + x.weeks + '주</option>';
          }).join('') +
        '</select></div>' +
        '<div class="field" style="margin:0"><label class="fl">현재</label>' +
          '<div class="coursebar"><span class="tag g0">' + BS.esc(c.target || '대상 미정') + '</span>' +
          '<span class="tag">' + c.lessons.length + '과 중 ' + l.no + '과</span>' +
          '<span class="tag b">' + filledCount(c) + '과 작성됨</span></div>' +
        '</div>' +
      '</div>' +
      '<div class="lessonstrip" id="st-lessons">' +
        c.lessons.map(function (x) {
          return '<button type="button" class="lchip' + (Number(x.no) === Number(l.no) ? ' is-on' : '') + '" data-lesson="' + x.no + '">' +
            x.no + '과 <small>' + BS.esc((x.title || '제목 없음').slice(0, 14)) + '</small></button>';
        }).join('') +
        '<button type="button" class="lchip add" data-act="add-lesson">＋ 과 추가</button>' +
      '</div>' +
    '</div>';

    html += '<div id="st-editor">' + editorHtml(c, l) + '</div>';
    if (!BS.isBuiltin(c) && BS.courseFilled(c) === 0) {
      var bi = S.courses.filter(BS.isBuiltin)[0];
      if (bi) {
        html = '<div class="card" style="border-color:#d8c08a;background:#fffaf0">' +
          '<div class="card-h" style="border-bottom:none"><h2 style="font-size:15px">📚 완성된 교재가 준비되어 있습니다</h2><div class="sp"></div>' +
          '<button type="button" class="btn btn-sm btn-gold" data-act="open-builtin" data-id="' + bi.id + '">완성본 열기 →</button></div>' +
          '<p class="hint" style="margin:0;padding:0 2px 4px">“' + BS.esc(bi.name) + '” — ' + bi.weeks + '과 전체가 채워져 있고, 과마다 본문에 맞는 참고도서가 연결되어 있습니다. 지금 이 과정은 아직 비어 있습니다.</p></div>' + html;
      }
    }
    box.innerHTML = html;
    bind(c, l);
    studio.applyScales();
  };

  function filledCount(c) {
    return c.lessons.filter(function (l) {
      return (l.title || '').trim() || (l.intro || '').trim() || (l.study || '').trim();
    }).length;
  }

  function editorHtml(c, l) {
    var refs = (l.refs || []);
    var h = '';
    h += '<div class="card">' +
      '<div class="secgrid">' +
        '<div class="field"><label class="fl" for="f-title">' + l.no + '과 제목</label>' +
          '<input type="text" id="f-title" data-f="title" value="' + BS.esc(l.title) + '" placeholder="예: 위로하라, 내 백성아" autocomplete="off"></div>' +
        '<div class="field"><label class="fl" for="f-passage">성경 본문</label>' +
          '<input type="text" id="f-passage" data-f="passage" value="' + BS.esc(l.passage) + '" placeholder="예: 이사야 40:1–11" autocomplete="off"></div>' +
      '</div>' +
      '<div class="field"><label class="fl" for="f-memory">핵심 암송 구절</label>' +
        '<textarea id="f-memory" data-f="memory" rows="2" placeholder="예: 오직 여호와를 앙망하는 자는 새 힘을 얻으리니 (사 40:31)">' + BS.esc(l.memory) + '</textarea></div>' +
      '<div class="field"><label class="fl" for="f-goals">학습 목표 <span style="font-weight:600">— 한 줄에 하나씩</span></label>' +
        '<textarea id="f-goals" data-f="goals" rows="3" placeholder="1. …&#10;2. …">' + BS.esc((l.goals || []).join('\n')) + '</textarea></div>' +
    '</div>';

    /* 참고도서 */
    h += '<div class="card"><div class="card-h"><h2>🔗 참고도서</h2><span class="tag">' + refs.length + '권</span><div class="sp"></div>' +
      '<button type="button" class="btn btn-sm btn-primary" data-act="go-library">＋ 서재에서 추가</button></div>';
    if (!refs.length) {
      h += '<div class="hint" style="padding:6px 2px 2px">아직 연결된 책이 없습니다. 「원드라이브 서재」에서 책을 찾아 <b>＋ 교재</b>를 눌러 이 과에 담으세요. 담긴 책은 AI 초안 요청서와 인도자용 교재에 함께 들어갑니다.</div>';
    } else {
      h += '<div class="refs">' + refs.map(function (r, i) {
        var sub = [r.g, r.s].filter(Boolean).join(' · ');
        return '<div class="ref"><div class="rt"><b>' + BS.esc(r.t) + '</b><span>' + BS.esc(sub) + '</span></div>' +
          '<a class="btn xs" href="' + BS.esc(r.u || '#') + '" target="_blank" rel="noopener noreferrer">열기 ↗</a>' +
          '<button type="button" class="x" data-refdel="' + i + '" title="이 과에서 빼기" aria-label="참고도서 빼기">×</button></div>';
      }).join('') + '</div>';
    }
    h += '</div>';

    h += aiPanelHtml(c, l);

    /* 본문 섹션들 */
    h += '<div class="card">';
    h += section(1, '마음 열기 (도입 질문)', 'intro', l.intro, 'st-intro', 'class에서 나눌 첫 질문 · 2~4문장', false);
    h += section(2, '본문 연구 (관찰 · 질문)', 'study', l.study, 'st-study', '본문을 함께 읽고 관찰할 질문 4개 내외', false);
    h += section(3, '인도자 해설 (참고도서 요약 · 신학 포인트)', 'leader', l.leader, 'st-leader', '인도자만 읽습니다 · 학생용 교재에서는 빠집니다', true);
    h += section(4, '소그룹 나눔 & 삶 적용', 'share', l.share, 'st-share', '삶으로 이어지는 나눔 질문 3개 내외', false);
    h += section(5, '마무리 기도', 'prayer', l.prayer, 'st-prayer', '3~4문장의 기도', false);
    h += '</div>';

    h += '<div class="card" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
      '<button type="button" class="btn btn-primary" data-act="go-print">📄 이 과 교재 출력으로 →</button>' +
      '<button type="button" class="btn" data-act="dup-lesson">이 과 복제</button>' +
      '<div class="sp" style="flex:1"></div>' +
      '<button type="button" class="btn btn-danger" data-act="del-lesson">이 과 삭제</button>' +
      '</div>';

    return h;
  }

  function section(n, title, field, value, id, hint, leader) {
    return '<div class="sec' + (leader ? ' leader' : '') + '">' +
      '<h3><span class="n">' + n + '</span>' + BS.esc(title) + (leader ? '<span class="badge-only">인도자 전용</span>' : '') + '</h3>' +
      '<textarea id="' + id + '" data-f="' + field + '" rows="' + (leader ? 8 : 5) + '">' + BS.esc(value) + '</textarea>' +
      '<p class="hint">' + BS.esc(hint) + '</p>' +
      '</div>';
  }

  function aiPanelHtml(c, l) {
    return '<details class="ai-panel" id="ai-panel"' + (l.__aiOpen ? ' open' : '') + '>' +
      '<summary style="cursor:pointer;font-weight:800;color:#23496f;font-size:14.5px">🤖 AI 교재 초안 도우미 <span style="font-weight:600;color:#5a7593">— ChatGPT·Claude에 붙여넣고, 받은 JSON을 다시 붙여넣기</span></summary>' +
      '<div style="margin-top:10px" class="ai-grid">' +
        '<div><label class="fl" for="ai-prompt">① 요청서 (복사해서 AI에 붙여넣기)</label>' +
          '<textarea id="ai-prompt" class="promptbox" rows="8" readonly></textarea>' +
          '<div class="expbtns"><button type="button" class="btn btn-sm btn-gold" data-act="ai-build">요청서 만들기</button>' +
          '<button type="button" class="btn btn-sm" data-act="ai-copy">복사</button>' +
          '<button type="button" class="btn btn-sm" data-act="ai-open-gpt">ChatGPT 열기 ↗</button></div></div>' +
        '<div><label class="fl" for="ai-paste">② 받은 JSON 붙여넣기 (둥근따옴표·\\n 자동 보정)</label>' +
          '<textarea id="ai-paste" class="pastebox" rows="8" placeholder=\'{"title": "…", "intro": "…"}\'></textarea>' +
          '<div class="expbtns"><button type="button" class="btn btn-sm btn-primary" data-act="ai-apply">이 과에 적용</button>' +
          '<button type="button" class="btn btn-sm" data-act="ai-clear">지우기</button></div></div>' +
      '</div></details>';
  }

  /* ---------------- 이벤트 ---------------- */
  function bind(c, l) {
    var sel = el('st-course');
    if (sel) sel.addEventListener('change', function () {
      S.activeCourseId = sel.value;
      var cc = BS.activeCourse();
      S.activeLesson = cc.lessons[0].no;
      BS.save(true);
      studio.render();
    });

    var strip = el('st-lessons');
    if (strip) strip.addEventListener('click', function (e) {
      var b = e.target.closest('[data-lesson]');
      if (!b) return;
      S.activeLesson = Number(b.getAttribute('data-lesson'));
      BS.save(true);
      studio.render();
    });

    var ed = el('st-editor');
    if (!ed) return;

    ed.addEventListener('input', function (e) {
      var f = e.target.getAttribute && e.target.getAttribute('data-f');
      if (!f) return;
      if (f === 'goals') {
        l.goals = e.target.value.split('\n').map(function (s) { return s.replace(/^\s*\d+[.)]\s*/, '').trim(); }).filter(Boolean);
      } else {
        l[f] = e.target.value;
      }
      BS.save();
      if (e.target.tagName === 'TEXTAREA') autoGrow(e.target);
      var chip = el('st-lessons') && el('st-lessons').querySelector('[data-lesson="' + l.no + '"] small');
      if (chip && f === 'title') chip.textContent = (l.title || '제목 없음').slice(0, 14);
    });

    ed.addEventListener('click', function (e) {
      var del = e.target.closest('[data-refdel]');
      if (del) {
        l.refs.splice(Number(del.getAttribute('data-refdel')), 1);
        BS.save(true);
        studio.render();
        return;
      }
    });

    var panel = el('ai-panel');
    if (panel) panel.addEventListener('toggle', function () { l.__aiOpen = panel.open; });

    ed.querySelectorAll('textarea').forEach(autoGrow);
  }

  function autoGrow(t) {
    if (!t || t.classList.contains('promptbox') || t.classList.contains('pastebox')) return;
    t.style.height = 'auto';
    t.style.height = Math.max(t.scrollHeight + 2, 60) + 'px';
  }

  studio.applyScales = function () { /* placeholder: print 탭에서 스케일 처리 */ };

  /* ---------------- 동작들 ---------------- */
  studio.newCourseDialog = function () {
    BS.modal(
      '<h3>＋ 새 성경공부 과정</h3>' +
      '<div class="field"><label class="fl" for="nc-name">과정명</label><input type="text" id="nc-name" placeholder="예: 에스더 10주 성경공부" value=""></div>' +
      '<div class="secgrid">' +
        '<div class="field"><label class="fl" for="nc-target">대상 / 부서</label><input type="text" id="nc-target" placeholder="예: 청년부 · 수요 성경공부"></div>' +
        '<div class="field"><label class="fl" for="nc-weeks">주차 수</label><select id="nc-weeks">' +
          [4, 6, 8, 10, 12, 13, 16, 20].map(function (n) { return '<option value="' + n + '"' + (n === 8 ? ' selected' : '') + '>' + n + '주</option>'; }).join('') +
        '</select></div>' +
      '</div>' +
      '<div class="field"><label class="fl" for="nc-desc">과정 소개 (선택)</label><textarea id="nc-desc" rows="3" placeholder="이 과정으로 무엇을 이루려는지 한두 문장"></textarea></div>' +
      '<div class="row"><button type="button" class="btn" data-act="modal-close">취소</button>' +
      '<button type="button" class="btn btn-primary" data-act="nc-save">과정 만들기</button></div>',
      { sticky: true }
    );
  };

  studio.saveNewCourse = function () {
    var name = (el('nc-name').value || '').trim();
    if (!name) { BS.toast('과정명을 적어 주세요.', 'err'); return; }
    var c = BS.newCourse(name, (el('nc-target').value || '').trim(), el('nc-weeks').value, (el('nc-desc').value || '').trim());
    BS.closeModal();
    studio.render();
    BS.toast('“' + c.name + '” 과정을 만들었습니다 · ' + c.weeks + '과', 'ok');
  };

  /* ---------------- 본문에 맞는 참고도서 자동 연결 ---------------- */
  studio.autoRefsDialog = function () {
    var c = BS.activeCourse();
    if (!c) return;
    if (!BS.CAT) { BS.toast('원드라이브 서재를 아직 불러오지 못했습니다. 잠시 후 다시 눌러 주세요.', 'err'); return; }
    var plan = BS.planAutoRefs(c, 4);
    var cb = BS.courseBooks(c);
    var total = plan.reduce(function (n, r) { return n + r.picks.length; }, 0);
    if (!total) {
      BS.toast('본문에서 성경 권을 찾지 못했습니다 — 각 과의 “성경 본문”을 “베드로전서 1:1–12”처럼 적어 주세요.', 'err');
      return;
    }
    var rows = plan.map(function (r) {
      return '<div class="ref"><div class="rt"><b>' + r.no + '과 · ' + BS.esc(((BS.activeCourse().lessons.filter(function (x) { return Number(x.no) === Number(r.no); })[0] || {}).passage || '')) + '</b>' +
        '<span>' + (r.books.length ? '권: ' + BS.esc(r.books.join(' · ')) : '권 미확인') + '</span></div></div>' +
        '<ul class="reflist" style="margin:0 0 10px 2px">' + r.picks.map(function (b) {
          return '<li>' + BS.esc(b.t) + ' <span class="muted">(' + BS.esc([b.g, b.s].filter(Boolean).join(' · ')) + ')</span></li>';
        }).join('') + '</ul>';
    }).join('');
    BS.modal(
      '<h3>🎯 참고도서 자동 연결</h3>' +
      '<p class="hint" style="margin-bottom:10px">각 과의 성경 본문을 읽어 <b>그 성경 권의 책만</b> 골랐습니다. ' +
      (cb.length ? '과정 권: <b>' + BS.esc(cb.join(' · ')) + '</b> · ' : '') +
      '모두 <b>' + total + '권</b>. 아래 목록으로 이 과정의 참고도서를 바꿉니다.</p>' +
      '<div style="max-height:46vh;overflow:auto;padding-right:4px">' + rows + '</div>' +
      '<div class="row"><button type="button" class="btn" data-act="modal-close">취소</button>' +
      '<button type="button" class="btn btn-primary" data-act="auto-refs-apply">이 목록으로 연결</button></div>',
      { sticky: true }
    );
    studio._plan = plan;
  };

  studio.applyAutoRefs = function () {
    var c = BS.activeCourse();
    if (!c || !studio._plan) return;
    var n = BS.applyAutoRefs(c, studio._plan);
    studio._plan = null;
    BS.closeModal();
    studio.render();
    BS.toast(n + '권을 본문에 맞게 연결했습니다.', 'ok');
  };

  studio.courseInfoDialog = function () {
    var c = BS.activeCourse();
    if (!c) return;
    BS.modal(
      '<h3>과정 정보</h3>' +
      '<div class="field"><label class="fl" for="ci-name">과정명</label><input type="text" id="ci-name" value="' + BS.esc(c.name) + '"></div>' +
      '<div class="secgrid">' +
        '<div class="field"><label class="fl" for="ci-target">대상 / 부서</label><input type="text" id="ci-target" value="' + BS.esc(c.target) + '"></div>' +
        '<div class="field"><label class="fl" for="ci-weeks">주차 수 (늘리면 빈 과가 추가됩니다)</label><input type="number" id="ci-weeks" min="1" max="52" value="' + c.weeks + '"></div>' +
      '</div>' +
      '<div class="field"><label class="fl" for="ci-desc">과정 소개</label><textarea id="ci-desc" rows="4">' + BS.esc(c.desc) + '</textarea></div>' +
      '<div class="row">' +
      (BS.isBuiltin(c) ? '<button type="button" class="btn" data-act="ci-reset" style="margin-right:auto">완성본 원래대로</button>' : '<button type="button" class="btn btn-danger" data-act="ci-delete" style="margin-right:auto">이 과정 삭제</button>') +
      '<button type="button" class="btn" data-act="modal-close">취소</button>' +
      '<button type="button" class="btn btn-primary" data-act="ci-save">저장</button></div>',
      { sticky: true }
    );
  };

  studio.deleteCourse = function () {
    var c = BS.activeCourse();
    if (!c) return;
    if (!confirm('“' + c.name + '” 과정을 통째로 삭제할까요?\n(과별로 쓴 교재 내용이 모두 사라집니다. 필요하면 먼저 💾 백업을 받아 두세요.)')) return;
    S.courses = S.courses.filter(function (x) { return x.id !== c.id; });
    S.activeCourseId = S.courses.length ? S.courses[0].id : null;
    S.activeLesson = 1;
    BS.save(true);
    BS.closeModal();
    studio.render();
    BS.toast('과정을 삭제했습니다.');
  };

  studio.saveCourseInfo = function () {
    var c = BS.activeCourse();
    if (!c) return;
    c.name = (el('ci-name').value || '').trim() || c.name;
    c.target = (el('ci-target').value || '').trim();
    c.desc = el('ci-desc').value || '';
    var n = Math.max(1, Math.min(52, Number(el('ci-weeks').value) || c.lessons.length));
    if (n !== c.lessons.length) {
      if (n > c.lessons.length) {
        for (var i = c.lessons.length + 1; i <= n; i++) c.lessons.push(BS.blankLesson(i));
      } else {
        var extra = c.lessons.slice(n);
        var hasContent = extra.some(function (l) { return (l.title || '').trim() || (l.study || '').trim(); });
        if (hasContent && !confirm('뒤쪽 ' + extra.length + '개 과에 작성된 내용이 있습니다. 정말 줄일까요? (복구할 수 없습니다)')) return;
        c.lessons = c.lessons.slice(0, n);
      }
    }
    c.weeks = c.lessons.length;
    if (!c.lessons.some(function (l) { return Number(l.no) === Number(S.activeLesson); })) S.activeLesson = 1;
    BS.save(true);
    BS.closeModal();
    studio.render();
  };

  studio.addLesson = function () {
    var c = BS.activeCourse();
    if (!c) return;
    var no = c.lessons.length + 1;
    c.lessons.push(BS.blankLesson(no));
    c.weeks = c.lessons.length;
    S.activeLesson = no;
    BS.save(true);
    studio.render();
    BS.toast(no + '과를 추가했습니다.');
  };

  studio.dupLesson = function () {
    var c = BS.activeCourse(), l = BS.activeLessonObj();
    if (!c || !l) return;
    var copy = JSON.parse(JSON.stringify(l));
    copy.no = c.lessons.length + 1;
    copy.title = (copy.title || '제목 없음') + ' (복제)';
    c.lessons.push(copy);
    c.weeks = c.lessons.length;
    S.activeLesson = copy.no;
    BS.save(true);
    studio.render();
    BS.toast('이 과를 복제해 ' + copy.no + '과로 넣었습니다.');
  };

  studio.delLesson = function () {
    var c = BS.activeCourse(), l = BS.activeLessonObj();
    if (!c || !l) return;
    if (c.lessons.length <= 1) { BS.toast('마지막 한 과는 지울 수 없습니다.', 'err'); return; }
    if (!confirm(l.no + '과 “' + (l.title || '제목 없음') + '”를 삭제할까요?')) return;
    c.lessons = c.lessons.filter(function (x) { return x !== l; });
    c.lessons.forEach(function (x, i) { x.no = i + 1; });
    c.weeks = c.lessons.length;
    S.activeLesson = Math.max(1, Math.min(S.activeLesson, c.lessons.length));
    BS.save(true);
    studio.render();
    BS.toast('과를 삭제했습니다.');
  };

  /* ---------------- AI 초안 ---------------- */
  studio.buildPrompt = function () {
    var c = BS.activeCourse(), l = BS.activeLessonObj();
    if (!c || !l) return '';
    var refs = (l.refs || []);
    var p = [];
    p.push('당신은 한국 교회 성경공부 교재를 만드는 목회 편집자입니다.');
    p.push('아래 과정과 이번 과를 위해 「학생용 교재」와 「인도자 해설」을 함께 작성해 주세요.');
    p.push('');
    p.push('[과정]');
    p.push('- 과정명: ' + (c.name || ''));
    p.push('- 대상/부서: ' + (c.target || '장년'));
    p.push('- 전체: ' + (c.weeks || c.lessons.length) + '주 과정');
    if (c.desc) p.push('- 과정 소개: ' + c.desc);
    p.push('');
    p.push('[이번 과]');
    p.push('- ' + l.no + '과');
    p.push('- 제목(안): ' + (l.title || '(정해 주세요)'));
    p.push('- 성경 본문: ' + (l.passage || '(정해 주세요)'));
    if (l.memory) p.push('- 암송 구절: ' + l.memory);
    if ((l.goals || []).length) p.push('- 학습 목표: ' + l.goals.join(' / '));
    p.push('');
    if (refs.length) {
      p.push('[참고도서 — 목사님 원드라이브 서재에서 이 과에 연결된 책]');
      refs.forEach(function (r, i) {
        p.push((i + 1) + '. ' + r.t + '  (' + [r.g, r.s].filter(Boolean).join(' / ') + ')');
      });
      p.push('위 참고도서들의 관점을 요약해 인도자 해설에 반영하되, 인용은 일반적인 신학 포인트 수준으로만 해 주세요.');
      p.push('');
    }
    p.push('[작성 규칙]');
    p.push('- 본문을 먼저 관찰하고(무엇이 보이는가), 해석하고(무슨 뜻인가), 적용합니다(그래서 어떻게 사는가).');
    p.push('- 인도자 해설에는 신학적 포인트 2~3개와 참고도서의 관점 요약을 넣습니다.');
    p.push('- 모든 문장은 한국어 존댓말. 번역투 금지. 성경 인용은 개역개정을 따릅니다.');
    p.push('- 분량: intro 3~4문장 / study 질문 4개(각 2~3문장) / leader 500~700자 / share 질문 3개 / prayer 3~4문장.');
    p.push('');
    p.push('[출력 형식] 아래 JSON만 출력하세요. 설명이나 코드블록 표시 없이 JSON만.');
    p.push('{');
    p.push('  "title": "이 과 제목",');
    p.push('  "passage": "성경 본문",');
    p.push('  "memory": "암송 구절 (개역개정)",');
    p.push('  "goals": ["학습 목표 1", "학습 목표 2", "학습 목표 3"],');
    p.push('  "intro": "마음 열기 도입글",');
    p.push('  "study": "1. 질문…\\n2. 질문…\\n3. 질문…\\n4. 질문…",');
    p.push('  "leader": "인도자 해설",');
    p.push('  "share": "1. 나눔 질문…\\n2. …\\n3. …",');
    p.push('  "prayer": "마무리 기도"');
    p.push('}');
    return p.join('\n');
  };

  studio.copyPrompt = function () {
    var box = el('ai-prompt');
    if (!box || !box.value) { studio.fillPrompt(); box = el('ai-prompt'); }
    var txt = box.value;
    var done = function () { BS.toast('요청서를 복사했습니다 — AI 대화창에 붙여넣으세요.', 'ok'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done).catch(function () { fallbackCopy(box, done); });
    } else fallbackCopy(box, done);
  };

  function fallbackCopy(box, done) {
    box.removeAttribute('readonly');
    box.select();
    box.setSelectionRange(0, box.value.length);
    try { document.execCommand('copy'); done(); } catch (e) { BS.toast('복사가 막혔습니다 — 길게 눌러 직접 복사해 주세요.', 'err'); }
    box.setAttribute('readonly', 'readonly');
  }

  studio.fillPrompt = function () {
    var box = el('ai-prompt');
    if (!box) return;
    box.value = studio.buildPrompt();
    BS.toast('요청서를 만들었습니다.');
  };

  studio.applyAI = function () {
    var ta = el('ai-paste');
    var l = BS.activeLessonObj();
    if (!ta || !l) return;
    if (!ta.value.trim()) { BS.toast('AI가 준 JSON을 붙여넣어 주세요.', 'err'); return; }
    var d;
    try { d = BS.parseJSONish(ta.value); }
    catch (e) { BS.toast(e.message, 'err'); return; }

    var fields = ['title', 'passage', 'memory', 'intro', 'study', 'leader', 'share', 'prayer'];
    var n = 0;
    fields.forEach(function (k) {
      if (typeof d[k] === 'string') {
        var v = BS.fixText(d[k]);
        if (v.trim()) { l[k] = v; n++; }
      }
    });
    if (d.goals) {
      var g = Array.isArray(d.goals) ? d.goals : String(d.goals).split('\n');
      g = g.map(function (s) { return BS.fixText(String(s)).replace(/^\s*\d+[.)]\s*/, '').trim(); }).filter(Boolean);
      if (g.length) { l.goals = g; n++; }
    }
    if (!n) { BS.toast('적용할 항목을 찾지 못했습니다 (title·intro·study…).', 'err'); return; }
    BS.save(true);
    studio.render();
    BS.toast(n + '개 항목을 ' + l.no + '과에 채웠습니다.', 'ok');
  };

  /* ---------------- 전역 클릭 위임 ---------------- */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act]');
    if (!t) return;
    var act = t.getAttribute('data-act');
    switch (act) {
      case 'auto-refs': studio.autoRefsDialog(); break;
      case 'open-builtin':
        S.activeCourseId = t.getAttribute('data-id');
        S.activeLesson = 1;
        BS.save(true);
        studio.render();
        break;
      case 'auto-refs-apply': studio.applyAutoRefs(); break;
      case 'ci-reset':
        if (confirm('이 완성본 과정을 처음 상태로 되돌릴까요? (직접 고친 내용은 사라집니다)')) {
          var cc = BS.activeCourse();
          if (BS.resetBuiltin(cc)) { studio.render(); BS.toast('완성본을 원래대로 되돌렸습니다.', 'ok'); }
        }
        break;
      case 'new-course': studio.newCourseDialog(); break;
      case 'nc-save': studio.saveNewCourse(); break;
      case 'course-info': studio.courseInfoDialog(); break;
      case 'ci-save': studio.saveCourseInfo(); break;
      case 'ci-delete': studio.deleteCourse(); break;
      case 'add-lesson': studio.addLesson(); break;
      case 'dup-lesson': studio.dupLesson(); break;
      case 'del-lesson': studio.delLesson(); break;
      case 'go-library':
        S.refTarget = BS.activeLessonObj() ? BS.activeLessonObj().no : S.activeLesson;
        BS.setTab('library');
        break;
      case 'go-print': BS.setTab('print'); break;
      case 'ai-build': studio.fillPrompt(); break;
      case 'ai-copy': studio.copyPrompt(); break;
      case 'ai-open-gpt':
        studio.fillPrompt();
        studio.copyPrompt();
        window.open('https://chatgpt.com/', '_blank', 'noopener');
        break;
      case 'ai-apply': studio.applyAI(); break;
      case 'ai-clear': if (el('ai-paste')) el('ai-paste').value = ''; break;
    }
  });
})();
