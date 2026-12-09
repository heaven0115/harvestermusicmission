/* =========================================================
   하베스터 주보·홈페이지 스튜디오 · fields.js
   「세부 항목 전체 편집」 — 홈페이지에 그려지는 모든 칸을
   직접 고치고, 추가하고, 지운다. (v20261208g)
   ---------------------------------------------------------
   · 왼쪽: 항목 편집 / 오른쪽: 실제 홈페이지 미리보기
   · 고치는 즉시 저장되고 미리보기·홈페이지·내려받기에 반영
   ========================================================= */
(function () {
  'use strict';

  if (window.__HM_STANDALONE) return;
  var S = window.HM_STUDIO;
  if (!S) return;

  var GROUPS = [
    { key: 'basic', label: '기본 · 소개', icon: '🏛' },
    { key: 'worship', label: '예배 · 교육부서', icon: '🕊' },
    { key: 'bulletin', label: '주보 · 지난주보', icon: '📄' },
    { key: 'sermon', label: '설교 · 쇼츠', icon: '▶' },
    { key: 'visit', label: '일정 · 오시는 길', icon: '📍' },
    { key: 'nav', label: '메뉴 · 푸터', icon: '⚙' }
  ];

  var current = 'basic';
  var body = document.getElementById('fieldsBody');
  var tabsEl = document.getElementById('fieldTabs');
  if (!body) return;

  /* ── 작은 도구들 ─────────────────────────────────────── */
  function D() { return S.data(); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function h(tag, cls, html) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (html != null) el.innerHTML = html;
    return el;
  }
  function touch() { S.refresh(); }
  function rebuild() { S.refresh(true); render(); }

  function box(title, hint, extra) {
    var el = h('section', 'fbox card');
    var head = h('div', 'fbox-head');
    head.appendChild(h('h3', null, esc(title)));
    if (extra) head.appendChild(extra);
    el.appendChild(head);
    if (hint) el.appendChild(h('p', 'fbox-hint', esc(hint)));
    el.__body = h('div', 'fbox-body');
    el.appendChild(el.__body);
    return el;
  }

  function grid(cols) {
    var g = h('div', 'fgrid');
    g.style.gridTemplateColumns = cols.join(' ');
    return g;
  }

  function field(label, value, onInput, opts) {
    opts = opts || {};
    var wrap = h('label', 'ff' + (opts.wide ? ' is-wide' : ''));
    wrap.appendChild(h('span', 'ff-l', esc(label)));
    var inp = document.createElement(opts.area ? 'textarea' : 'input');
    if (!opts.area) inp.type = opts.type || 'text';
    else inp.rows = opts.rows || 3;
    inp.value = value == null ? '' : String(value);
    if (opts.placeholder) inp.placeholder = opts.placeholder;
    if (opts.maxLength) inp.maxLength = opts.maxLength;
    var commit = function () { onInput(inp.value); touch(); };
    inp.addEventListener('input', commit);
    inp.addEventListener('change', commit);
    wrap.appendChild(inp);
    if (opts.hint) wrap.appendChild(h('small', 'ff-h', esc(opts.hint)));
    return wrap;
  }

  function listEditor(list, cols, opts) {
    opts = opts || {};
    var wrap = h('div', 'flist');
    function draw() {
      wrap.innerHTML = '';
      (list || []).forEach(function (item, i) {
        var row = h('div', 'frow');
        row.style.gridTemplateColumns = cols.map(function (c) { return c.w || '1fr'; }).join(' ') + ' 30px';
        cols.forEach(function (col) {
          var inp = document.createElement(col.area ? 'textarea' : 'input');
          if (!col.area) inp.type = col.type || 'text';
          else inp.rows = col.rows || 2;
          inp.value = item[col.key] == null ? '' : String(item[col.key]);
          inp.placeholder = col.ph || '';
          inp.title = col.label || col.ph || '';
          inp.setAttribute('aria-label', col.label || col.ph || col.key);
          var commitCell = function () { item[col.key] = inp.value; touch(); };
          inp.addEventListener('input', commitCell);
          inp.addEventListener('change', commitCell);
          row.appendChild(inp);
        });
        var del = h('button', 'fdel', '✕');
        del.type = 'button';
        del.title = '이 줄 삭제';
        del.setAttribute('aria-label', '이 줄 삭제');
        del.addEventListener('click', function () {
          var filled = cols.some(function (c) { return String(item[c.key] == null ? '' : item[c.key]).trim(); });
          if (filled && !window.confirm('이 줄을 지울까요? (되돌릴 수 없습니다)')) return;
          list.splice(i, 1);
          S.refresh(true);
          draw();
          summary();
        });
        row.appendChild(del);
        wrap.appendChild(row);
      });
      if (!(list || []).length) wrap.appendChild(h('p', 'fempty', esc(opts.empty || '아직 항목이 없습니다 — 아래 버튼으로 추가하세요.')));
      var add = h('button', 'fadd', '+ ' + (opts.addLabel || '항목 추가'));
      add.type = 'button';
      add.addEventListener('click', function () {
        list.push(opts.create());
        S.refresh(true);
        draw();
        summary();
      });
      wrap.appendChild(add);
      el.__count && (el.__count.textContent = (list || []).length + '개');
    }
    var el = wrap;
    var holder = h('div', 'flist-wrap');
    holder.appendChild(wrap);
    function summary() {
      if (!opts.counter) return;
      if (!holder.__count) {
        holder.__count = h('span', 'fcount', '');
        opts.counter.appendChild(holder.__count);
      }
      holder.__count.textContent = (list || []).length + '개';
    }
    draw();
    summary();
    return holder;
  }

  function stringList(list, onChange, placeholder) {
    var wrap = h('div', 'flist');
    function draw() {
      wrap.innerHTML = '';
      list.forEach(function (v, i) {
        var row = h('div', 'frow');
        row.style.gridTemplateColumns = '1fr 30px';
        var inp = document.createElement('input');
        inp.type = 'text';
        inp.value = v;
        inp.placeholder = placeholder || '';
        var commitRow = function () { list[i] = inp.value; onChange(); };
        inp.addEventListener('input', commitRow);
        inp.addEventListener('change', commitRow);
        var del = h('button', 'fdel', '✕');
        del.type = 'button';
        del.title = '이 줄 삭제';
        del.addEventListener('click', function () {
          if (String(list[i] || '').trim() && !window.confirm('이 소식을 지울까요? (되돌릴 수 없습니다)')) return;
          list.splice(i, 1);
          S.refresh(true);
          draw();
        });
        row.appendChild(inp);
        row.appendChild(del);
        wrap.appendChild(row);
      });
      if (!list.length) wrap.appendChild(h('p', 'fempty', '아직 소식이 없습니다 — 아래 버튼으로 추가하세요.'));
      var add = h('button', 'fadd', '+ 소식 추가');
      add.type = 'button';
      add.addEventListener('click', function () {
        list.push('');
        S.refresh(true);
        draw();
        var inputs = wrap.querySelectorAll('input');
        if (inputs.length) inputs[inputs.length - 1].focus();
      });
      wrap.appendChild(add);
    }
    draw();
    return wrap;
  }

  function clearBtn(label, fn, hint) {
    var b = h('button', 'btn btn-ghost btn-sm fclear', esc(label));
    b.type = 'button';
    b.addEventListener('click', function () {
      if (!window.confirm(label + ' 할까요? 이 기기에서 되돌릴 수 없습니다.')) return;
      fn();
      rebuild();
      if (hint) S.toast(hint);
    });
    return b;
  }

  /* ── 1. 기본 · 소개 ─────────────────────────────────── */
  function groupBasic() {
    var c = D().church;
    var frag = document.createDocumentFragment();

    var b1 = box('교회 기본 정보', '홈페이지 맨 위 이름과 브라우저 제목에 들어갑니다.');
    var g1 = grid(['1fr 1fr']);
    g1.appendChild(field('교회명', c.name, function (v) { c.name = v; }, { placeholder: '예) 아밋대교회' }));
    g1.appendChild(field('영문명 (선택)', c.nameEn, function (v) { c.nameEn = v; }, { placeholder: '예) Amit Presbyterian Church' }));
    b1.__body.appendChild(g1);
    b1.__body.appendChild(field('웹사이트 주소 (web)', c.website, function (v) { c.website = v.trim(); }, {
      type: 'url', placeholder: 'https://www.example.com',
      hint: '푸터와 교회소개에 표시됩니다 · 비워 두면 아무것도 표시하지 않습니다'
    }));
    frag.appendChild(b1);

    var b2 = box('로고 · 대표 색', '로고 글자를 비워 두면 교회명에서 자동으로 만듭니다.');
    var logoRow = h('div', 'flogo');
    var preview = h('span', 'flogo-mark');
    function paintLogo() {
      preview.innerHTML = c.logoImage
        ? '<img src="' + esc(c.logoImage) + '" alt="">'
        : esc(c.initial || window.HM_SITE.autoInitial(c.name));
      preview.style.background = c.logoImage ? '#fff' : (c.accent || '#C85A17');
    }
    paintLogo();
    logoRow.appendChild(preview);
    var logoIn = h('div', 'flogo-in');
    logoIn.appendChild(field('로고 글자 (2~3자)', c.initial, function (v) { c.initial = v.slice(0, 4); paintLogo(); }, { maxLength: 4, placeholder: '비우면 교회명에서 자동' }));
    var colorWrap = h('label', 'ff');
    colorWrap.appendChild(h('span', 'ff-l', '대표 색'));
    var colorIn = document.createElement('input');
    colorIn.type = 'color';
    colorIn.value = /^#[0-9a-f]{6}$/i.test(c.accent || '') ? c.accent : '#C85A17';
    colorIn.className = 'fcolor';
    colorIn.addEventListener('input', function () { c.accent = colorIn.value; paintLogo(); touch(); });
    colorWrap.appendChild(colorIn);
    logoIn.appendChild(colorWrap);
    logoRow.appendChild(logoIn);
    b2.__body.appendChild(logoRow);

    var upRow = h('div', 'fup');
    var file = document.createElement('input');
    file.type = 'file';
    file.accept = 'image/*';
    file.hidden = true;
    var upBtn = h('button', 'btn btn-ghost btn-sm', '🖼 로고 이미지 올리기');
    upBtn.type = 'button';
    upBtn.addEventListener('click', function () { file.click(); });
    file.addEventListener('change', function () {
      var f = file.files && file.files[0];
      if (!f) return;
      if (!/^image\//.test(f.type)) { S.toast('이미지 파일만 올릴 수 있습니다.'); return; }
      shrink(f, 260, function (url) {
        if (!url) { S.toast('사진을 읽을 수 없습니다.'); return; }
        c.logoImage = url;
        S.refresh(true); paintLogo(); render();
        S.toast('로고를 올렸습니다.');
      });
      file.value = '';
    });
    upRow.appendChild(upBtn);
    upRow.appendChild(file);
    if (c.logoImage) {
      var rm = h('button', 'btn btn-ghost btn-sm', '이미지 지우기');
      rm.type = 'button';
      rm.addEventListener('click', function () { c.logoImage = ''; S.refresh(true); paintLogo(); render(); });
      upRow.appendChild(rm);
    }
    upRow.appendChild(h('small', 'ff-h', '정사각형 이미지를 권합니다 · 저절로 줄여 저장합니다'));
    b2.__body.appendChild(upRow);
    frag.appendChild(b2);

    var b3 = box('표어 · 인사말');
    b3.__body.appendChild(field('표어 (히어로 큰 문장)', c.tagline, function (v) { c.tagline = v; }, {
      area: true, rows: 2, hint: '줄을 바꾸면 그대로 두 줄로 나옵니다'
    }));
    b3.__body.appendChild(field('환영 문구 (표어 아래)', c.welcome, function (v) { c.welcome = v; }, { area: true, rows: 2 }));
    b3.__body.appendChild(field('교역자 인사말', c.greeting, function (v) { c.greeting = v; }, {
      area: true, rows: 6, hint: '빈 줄로 문단을 나눕니다 · 교회소개 첫 카드에 들어갑니다'
    }));
    b3.__body.appendChild(field('교역자 (담임목사 등)', c.pastors, function (v) {
      var before = window.HM_SITE.pastorShort(c.pastors);
      c.pastors = v;
      S.syncPastorIn(c, D().bulletin, before);
    }, { placeholder: '예) 홍길동 담임목사 · 김집사 전도사', hint: '설교자·축도 칸이 비어 있으면 이 이름이 자동으로 들어갑니다' }));
    frag.appendChild(b3);

    var b4 = box('비전 항목', '교회소개 아래 카드로 나옵니다 · 3개를 권합니다 (더 많아도 됩니다).');
    b4.__body.appendChild(listEditor(c.vision, [
      { key: 'title', label: '제목', ph: '예배', w: '.9fr' },
      { key: 'desc', label: '설명', ph: '영과 진리로 드리는 예배', w: '2fr' }
    ], { addLabel: '비전 추가', create: function () { return { title: '새 비전', desc: '' }; } }));
    frag.appendChild(b4);

    return frag;
  }

  /* ── 2. 예배 · 교육부서 ─────────────────────────────── */
  function groupWorship() {
    var c = D().church;
    var frag = document.createDocumentFragment();

    var b1 = box('예배 시간', '홈 첫 화면 배지와 예배안내에 나옵니다 · 두 번째 항목이 대표 예배로 강조됩니다.');
    b1.__body.appendChild(listEditor(c.services, [
      { key: 'name', label: '예배 이름', ph: '주일 1부', w: '1.1fr' },
      { key: 'time', label: '시간', ph: '주일 7:30 AM', w: '1.2fr' },
      { key: 'place', label: '장소', ph: '본당', w: '.8fr' },
      { key: 'note', label: '한 줄 설명', ph: '아침의 신선함과 함께 드리는 예배', w: '1.6fr' }
    ], {
      addLabel: '예배 추가',
      create: function () { return { name: '새 예배', time: '', place: '본당', note: '' }; },
      counter: b1.querySelector('.fbox-head')
    }));
    frag.appendChild(b1);

    var b2 = box('교육부서 표', '예배안내 아래 표에 그대로 그려집니다 · 모두 지우면 표 자체가 사라집니다.', clearBtn('교육부서 전체 지우기', function () { c.edu = []; }, '교육부서 표를 지웠습니다.'));
    b2.__body.appendChild(listEditor(c.edu, [
      { key: 'name', label: '부서', ph: '아동부', w: '1.1fr' },
      { key: 'time', label: '시간', ph: '주일 11:00 AM', w: '1.2fr' },
      { key: 'place', label: '장소', ph: '교육관 2층', w: '1fr' },
      { key: 'note', label: '비고', ph: '초등부', w: '1fr' }
    ], {
      addLabel: '부서 추가',
      create: function () { return { name: '', time: '', place: '', note: '' }; },
      empty: '교육부서가 없습니다 — 추가하면 표가 나타나고, 비워 두면 표가 사라집니다.'
    }));
    frag.appendChild(b2);
    return frag;
  }

  /* ── 3. 주보 · 지난 주보 ────────────────────────────── */
  function groupBulletin() {
    var d = D();
    var b = d.bulletin;
    var frag = document.createDocumentFragment();

    var b1 = box('이번 주 주보', '홈 첫 화면의 「이번 주 말씀」과 주보 탭에 들어갑니다.');
    var g = grid(['1fr 1fr 1fr']);
    g.appendChild(field('주보 날짜', b.date, function (v) { b.date = v; }, { type: 'date' }));
    g.appendChild(field('설교 제목', b.title, function (v) { b.title = v; }, { placeholder: '이번 주 말씀' }));
    g.appendChild(field('본문', b.ref, function (v) { b.ref = v; }, { placeholder: '예) 마태복음 11:2–11' }));
    b1.__body.appendChild(g);
    var g2 = grid(['1fr 1fr']);
    g2.appendChild(field('설교자', b.preacher, function (v) { b.preacher = v; }, {
      placeholder: S.pastorShort() || '담임목사 이름이 자동으로 들어갑니다'
    }));
    g2.appendChild(field('찬송', b.hymns, function (v) { b.hymns = v; }, { placeholder: '찬 102장 · 찬 94장' }));
    b1.__body.appendChild(g2);
    frag.appendChild(b1);

    var b2 = box('예배 순서', '「순서 : 내용」 그대로 그려집니다 · 축도·설교·찬송의 내용을 비우면 담임목사 이름과 설교 제목이 자동으로 채워집니다.');
    b2.__body.appendChild(listEditor(b.order, [
      { key: 'part', label: '순서', ph: '찬송', w: '1fr' },
      { key: 'body', label: '내용', ph: '찬 102장 · 다함께', w: '1.8fr' },
      { key: 'by', label: '인도(선택)', ph: '인도자', w: '.8fr' }
    ], {
      addLabel: '순서 추가',
      create: function () { return { part: '', body: '', by: '' }; }
    }));
    frag.appendChild(b2);

    var b3 = box('교회 소식', '이번 주 주보의 소식 목록입니다.');
    b3.__body.appendChild(stringList(b.news, touch, '예) 오늘 오후 4시 성탄절 칸타타 연습이 본당에서 있습니다.'));
    frag.appendChild(b3);

    var archHead = h('div', 'fbox-head');
    archHead.appendChild(h('h3', null, '지난 주보'));
    archHead.appendChild(clearBtn('지난 주보 전체 비우기', function () { d.archive = []; }, '지난 주보를 모두 지웠습니다.'));
    var b4 = box('', '주보 탭 오른쪽 목록에 나옵니다 · 날짜를 누르면 그 주 주보로 바뀝니다.', null);
    b4.querySelector('.fbox-head').remove();
    b4.__body.appendChild(archHead);
    if (!(d.archive || []).length) b4.__body.appendChild(h('p', 'fempty', '지난 주보가 없습니다 — 「이번 주 주보」에서 지난 주보로 넘기면 여기에 쌓입니다.'));
    (d.archive || []).forEach(function (item, i) {
      var row = h('div', 'farch');
      var top = h('div', 'farch-top');
      top.appendChild(h('b', null, esc(window.HM_SITE.fmtDate(item.date, 'full') || '(날짜 없음)')));
      var actions = h('div', 'farch-act');
      var asCur = h('button', 'btn btn-ghost btn-sm', '이 주보를 이번 주로');
      asCur.type = 'button';
      asCur.addEventListener('click', function () {
        if (!window.confirm('이 지난 주보를 「이번 주 주보」로 옮길까요?')) return;
        var prev = d.bulletin;
        d.bulletin = JSON.parse(JSON.stringify(item));
        d.archive.splice(i, 1);
        if (prev && prev.date) d.archive.unshift(prev);
        S.refresh(true);
        render();
        S.toast('이번 주 주보로 옮겼습니다.');
      });
      var del = h('button', 'btn btn-ghost btn-sm is-danger', '삭제');
      del.type = 'button';
      del.addEventListener('click', function () {
        if (!window.confirm('이 지난 주보를 지울까요?')) return;
        d.archive.splice(i, 1);
        S.refresh(true);
        render();
      });
      actions.appendChild(asCur);
      actions.appendChild(del);
      top.appendChild(actions);
      row.appendChild(top);
      var g3 = grid(['1fr 1.4fr 1fr 1fr']);
      g3.appendChild(field('날짜', item.date, function (v) { item.date = v; }, { type: 'date' }));
      g3.appendChild(field('설교 제목', item.title, function (v) { item.title = v; }));
      g3.appendChild(field('본문', item.ref, function (v) { item.ref = v; }));
      g3.appendChild(field('설교자', item.preacher, function (v) { item.preacher = v; }));
      row.appendChild(g3);
      b4.__body.appendChild(row);
    });
    frag.appendChild(b4);
    return frag;
  }

  /* ── 4. 설교 · 쇼츠 ─────────────────────────────────── */
  function groupSermon() {
    var d = D();
    var c = d.church;
    var frag = document.createDocumentFragment();
    var b1 = box('설교 영상 (유튜브)', '설교·쇼츠 탭의 영상 자리에 그대로 재생됩니다 · 채널 주소만 넣어도 됩니다.');
    b1.__body.appendChild(field('유튜브 주소', c.youtube, function (v) { c.youtube = v.trim(); }, {
      type: 'url', placeholder: 'https://youtu.be/... 또는 https://www.youtube.com/@채널'
    }));
    frag.appendChild(b1);

    var b2 = box('최근 말씀 목록', '설교·쇼츠 탭 오른쪽 「최근 말씀」에 나옵니다.');
    b2.__body.appendChild(listEditor(d.sermons, [
      { key: 'date', label: '날짜', type: 'date', w: '1fr' },
      { key: 'title', label: '제목', ph: '설교 제목', w: '1.6fr' },
      { key: 'ref', label: '본문', ph: '마태복음 11:2–11', w: '1.2fr' },
      { key: 'preacher', label: '설교자', ph: '홍길동 목사', w: '.9fr' }
    ], {
      addLabel: '설교 추가',
      create: function () { return { date: '', title: '', ref: '', preacher: S.pastorShort() }; }
    }));
    frag.appendChild(b2);
    return frag;
  }

  /* ── 5. 일정 · 오시는 길 ────────────────────────────── */
  function groupVisit() {
    var d = D();
    var c = d.church;
    var frag = document.createDocumentFragment();

    var b1 = box('교회 일정', '홈의 「다음 일정」과 일정·요청 탭에 나옵니다 · 비워 두면 「일정을 준비하고 있습니다」로 표시됩니다.',
      clearBtn('일정 전체 비우기', function () { d.schedule = []; }, '일정을 모두 지웠습니다.'));
    b1.__body.appendChild(listEditor(d.schedule, [
      { key: 'date', label: '날짜(월/일)', type: 'date', w: '1.1fr' },
      { key: 'title', label: '제목', ph: '성탄절 칸타타', w: '1.6fr' },
      { key: 'time', label: '시간', ph: '오후 4시', w: '.9fr' },
      { key: 'place', label: '장소', ph: '본당', w: '.9fr' }
    ], {
      addLabel: '일정 추가',
      create: function () { return { date: '', title: '', time: '', place: '' }; },
      empty: '일정이 없습니다 — 추가하면 홈페이지에 바로 나타납니다.'
    }));
    frag.appendChild(b1);

    var b2 = box('오시는 길', '주소는 구글 지도 버튼에도 쓰입니다 · 전화·주차는 비워 두면 그 줄이 사라집니다.');
    b2.__body.appendChild(field('주소', c.address, function (v) { c.address = v; }, { placeholder: '예) 1234 Main St. Artesia, CA 90701' }));
    var g = grid(['1fr 1fr']);
    g.appendChild(field('대표 전화', c.phone, function (v) { c.phone = v; }, { type: 'tel', placeholder: '(562) 000-0000' }));
    g.appendChild(field('사무실 전화', c.phone2, function (v) { c.phone2 = v; }, { type: 'tel', placeholder: '비워 두면 표시하지 않습니다' }));
    b2.__body.appendChild(g);
    b2.__body.appendChild(field('주차 안내', c.parking, function (v) { c.parking = v; }, {
      placeholder: '예) 본당 뒤편 주차장', hint: '비워 두면 「주차」 줄이 표시되지 않습니다'
    }));
    frag.appendChild(b2);
    return frag;
  }

  /* ── 6. 메뉴 · 푸터 ─────────────────────────────────── */
  var NAV_ALL = [
    ['home', '홈'], ['intro', '교회소개'], ['worship', '예배안내'],
    ['bulletin', '주보'], ['sermon', '설교·쇼츠'], ['schedule', '일정·요청'], ['visit', '오시는 길']
  ];

  function groupNav() {
    var c = D().church;
    if (!c.nav) c.nav = {};
    var frag = document.createDocumentFragment();

    var b1 = box('상단 메뉴 표시', '끄면 홈페이지 위쪽 메뉴에서 사라집니다 (홈은 항상 켜 둡니다).');
    var wrap = h('div', 'fchecks');
    NAV_ALL.forEach(function (n) {
      var lab = h('label', 'fcheck');
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = c.nav[n[0]] !== false;
      cb.disabled = n[0] === 'home';
      cb.addEventListener('change', function () {
        c.nav[n[0]] = cb.checked;
        S.refresh(true);
      });
      lab.appendChild(cb);
      lab.appendChild(h('span', null, esc(n[1])));
      wrap.appendChild(lab);
    });
    b1.__body.appendChild(wrap);
    b1.__body.appendChild(h('p', 'ff-h', '메뉴가 2개 이하면 홈만 남습니다 — 최소 한 개는 켜 두세요.'));
    frag.appendChild(b1);

    var b2 = box('푸터 · 배포 정보', '홈페이지 아래쪽에 표시되는 내용입니다.');
    b2.__body.appendChild(field('푸터 한 줄 (선택)', c.footerNote, function (v) { c.footerNote = v; }, {
      placeholder: '예) 예배 시간 문의는 사무실로 연락해 주세요', area: true, rows: 2
    }));
    b2.__body.appendChild(field('웹사이트 주소 (web)', c.website, function (v) { c.website = v.trim(); }, {
      type: 'url', placeholder: 'https://www.example.com', hint: '주소·전화 아래에 링크로 표시됩니다 · 비우면 숨김'
    }));
    b2.__body.appendChild(field('주소', c.address, function (v) { c.address = v; }, {}));
    var g = grid(['1fr 1fr']);
    g.appendChild(field('대표 전화', c.phone, function (v) { c.phone = v; }, { type: 'tel' }));
    g.appendChild(field('사무실 전화', c.phone2, function (v) { c.phone2 = v; }, { type: 'tel' }));
    b2.__body.appendChild(g);
    var credit = h('label', 'fcheck');
    var ccb = document.createElement('input');
    ccb.type = 'checkbox';
    ccb.checked = c.hideCredit !== true;
    ccb.addEventListener('change', function () { c.hideCredit = !ccb.checked; S.refresh(true); });
    credit.appendChild(ccb);
    credit.appendChild(h('span', null, '푸터에 「하베스터 스튜디오로 제작」 표기'));
    b2.__body.appendChild(credit);
    frag.appendChild(b2);

    var b3 = box('다른 교회에 배포', '링크로 바로 건네거나, index.html 파일로 어디에나 올릴 수 있습니다.');
    var acts = h('div', 'fnav-acts');
    var sh = h('button', 'btn btn-primary btn-sm', '🔗 공유 링크 · 배포');
    sh.type = 'button';
    sh.addEventListener('click', function () { S.openShare(); });
    var dl = h('button', 'btn btn-ghost btn-sm', 'index.html 내려받기');
    dl.type = 'button';
    dl.addEventListener('click', function () { S.downloadHtml(); S.toast('index.html 을 내려받았습니다.'); });
    var sm = h('button', 'btn btn-ghost btn-sm', '세리토스 예시 불러오기');
    sm.type = 'button';
    sm.addEventListener('click', function () {
      if (!window.confirm('세리토스 장로교회 예시로 바꿀까요? 지금 입력한 내용은 사라집니다.')) return;
      S.loadSample(); render();
    });
    var rs = h('button', 'btn btn-ghost btn-sm is-danger', '처음부터 (모두 비우기)');
    rs.type = 'button';
    rs.addEventListener('click', function () {
      if (!window.confirm('모든 항목을 비우고 새 교회로 시작할까요?')) return;
      S.resetAll(); render();
    });
    acts.appendChild(sh); acts.appendChild(dl); acts.appendChild(sm); acts.appendChild(rs);
    b3.__body.appendChild(acts);
    frag.appendChild(b3);
    return frag;
  }

  /* ── 탭 · 그리기 ─────────────────────────────────────── */
  function renderTabs() {
    if (!tabsEl) return;
    tabsEl.innerHTML = '';
    GROUPS.forEach(function (g) {
      var b = h('button', 'ftab' + (g.key === current ? ' is-on' : ''), '<i aria-hidden="true">' + g.icon + '</i><span>' + esc(g.label) + '</span>');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', g.key === current ? 'true' : 'false');
      b.addEventListener('click', function () { current = g.key; render(); document.getElementById('fieldsBody').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
      tabsEl.appendChild(b);
    });
  }

  function render() {
    renderTabs();
    body.innerHTML = '';
    var c = D().church || {};
    if (!c.name) {
      var warn = h('div', 'fbanner');
      warn.innerHTML = '교회명이 비어 있습니다. <b>기본 · 소개</b>에서 교회명을 넣으면 홈페이지가 바로 완성됩니다.';
      body.appendChild(warn);
    }
    var map = { basic: groupBasic, worship: groupWorship, bulletin: groupBulletin, sermon: groupSermon, visit: groupVisit, nav: groupNav };
    body.appendChild((map[current] || groupBasic)());
  }

  /* ── 이미지 줄이기 ──────────────────────────────────── */
  function shrink(file, max, cb) {
    var img = new Image();
    var url = URL.createObjectURL(file);
    img.onload = function () {
      var s = Math.min(1, max / Math.max(img.width, img.height));
      var cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(img.width * s));
      cv.height = Math.max(1, Math.round(img.height * s));
      var ctx = cv.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      try { cb(cv.toDataURL('image/jpeg', 0.85)); } catch (e) { cb(null); }
    };
    img.onerror = function () { URL.revokeObjectURL(url); cb(null); };
    img.src = url;
  }

  /* 매뉴얼 갱신: 다른 화면에서 데이터가 바뀌면(샘플·초기화) 다시 그린다 */
  document.addEventListener('hm-fields-render', render);

  render();
})();
