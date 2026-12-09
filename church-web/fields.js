/* =========================================================
   하베스터 주보·홈페이지 스튜디오 · fields.js
   「세부 항목 전체 편집」 — 홈페이지에 그려지는 모든 칸을
   직접 고치고, 추가하고, 지운다. (v20261209d)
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
    { key: 'type', label: '글꼴 · 글씨', icon: '🔤' },
    { key: 'staff', label: '교역자 · 섬기는 분들', icon: '🙋' },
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
    b3.__body.appendChild(field('교역자 (담임목사 등)', c.pastors, function (v) {
      var before = window.HM_SITE.pastorShort(c.pastors);
      c.pastors = v;
      S.syncPastorIn(c, D().bulletin, before);
    }, { placeholder: '예) 홍길동 담임목사 · 김집사 전도사', hint: '설교자·축도 칸이 비어 있으면 이 이름이 자동으로 들어갑니다' }));
    b3.__body.appendChild(h('p', 'ff-h', '담임목사 사진·인사말과 사역자 소개는 「교역자 · 섬기는 분들」 탭에서 고칩니다.'));
    frag.appendChild(b3);

    var b4 = box('비전 항목', '교회소개 아래 카드로 나옵니다 · 3개를 권합니다 (더 많아도 됩니다).');
    b4.__body.appendChild(listEditor(c.vision, [
      { key: 'title', label: '제목', ph: '예배', w: '.9fr' },
      { key: 'desc', label: '설명', ph: '영과 진리로 드리는 예배', w: '2fr' }
    ], { addLabel: '비전 추가', create: function () { return { title: '새 비전', desc: '' }; } }));
    frag.appendChild(b4);

    return frag;
  }

  /* ── 1-C. 글꼴 · 글씨 크기 · 두께 ─────────────────────── */
  function groupType() {
    var c = D().church;
    var frag = document.createDocumentFragment();

    var b1 = box('글꼴 · 글씨 크기 · 두께',
      '홈페이지의 모든 글씨에 적용됩니다 · 추천 조합을 누르면 한 번에 바뀝니다 · 「어르신 배려」는 크게를 고르세요.');
    window.HM_SITE.ensureFonts(c);
    var holder = h('div', 'ftype');
    holder.innerHTML = window.HM_SITE.fontPickerHTML(c);
    b1.__body.appendChild(holder);
    window.HM_SITE.bindFontPicker(holder.querySelector('[data-fontpick]'), c, function () {
      S.refresh(true);
    });
    frag.appendChild(b1);

    var b2 = box('글꼴 미리보기 팁',
      '제목은 명조(본명조·마루부리·고운바탕)로, 본문은 고딕(프리텐다드·SUIT·본고딕)으로 두면 읽기 편합니다.');
    b2.__body.appendChild(h('p', 'ff-h',
      '· 다음체는 부드러운 곡선의 친근한 고딕입니다. · G마켓 산스·원티드 산스는 굵은 제목에 잘 어울립니다. · 글씨 크기를 「크게」로 두면 어르신도 편하게 읽습니다.'));
    frag.appendChild(b2);

    return frag;
  }

  /* ── 1-B. 교역자 · 섬기는 분들 ───────────────────────── */
  function photoPicker(getUrl, setUrl, hint) {
    var wrap = h('div', 'fphoto');
    var head = h('div', 'fstaff-top');
    var thumb = h('span', 'fstaff-photo');
    thumb.title = '사진 올리기';
    thumb.style.cursor = 'pointer';
    function paint() {
      var u = getUrl();
      thumb.innerHTML = u ? '<img src="' + esc(u) + '" alt="">' : '＋';
    }
    paint();
    var file = document.createElement('input');
    file.type = 'file';
    file.accept = 'image/*';
    file.hidden = true;
    thumb.addEventListener('click', function () { file.click(); });
    file.addEventListener('change', function () {
      var f = file.files && file.files[0];
      if (!f) return;
      if (!/^image\//.test(f.type)) { S.toast('이미지 파일만 올릴 수 있습니다.'); return; }
      shrink(f, 560, function (url) {
        if (!url) { S.toast('사진을 읽을 수 없습니다.'); return; }
        setUrl(url);
        S.refresh(true);
        paint();
        S.toast('사진을 넣었습니다.');
      });
      file.value = '';
    });
    head.appendChild(thumb);
    head.appendChild(file);

    var acts = h('div', 'fstaff-acts');
    var up = h('button', 'btn btn-ghost btn-sm', '🖼 사진 올리기');
    up.type = 'button';
    up.addEventListener('click', function () { file.click(); });
    acts.appendChild(up);
    if (getUrl()) {
      var clr = h('button', 'btn btn-ghost btn-sm', '사진 지우기');
      clr.type = 'button';
      clr.addEventListener('click', function () { setUrl(''); S.refresh(true); paint(); render(); S.toast('사진을 지웠습니다.'); });
      acts.appendChild(clr);
    }
    head.appendChild(acts);
    wrap.appendChild(head);

    var urlIn = document.createElement('input');
    urlIn.type = 'url';
    urlIn.placeholder = '사진 주소(URL)를 직접 넣어도 됩니다 (선택)';
    urlIn.value = /^data:/i.test(getUrl() || '') ? '' : (getUrl() || '');
    urlIn.style.cssText = 'width:100%;font-size:12.5px;padding:9px 11px;border-radius:10px';
    urlIn.addEventListener('change', function () {
      setUrl(urlIn.value.trim());
      S.refresh(true);
      paint();
    });
    wrap.appendChild(urlIn);
    if (hint) wrap.appendChild(h('small', 'ff-h', esc(hint)));
    return wrap;
  }

  function staffEditor(list) {
    var wrap = h('div', 'fstaff');

    function draw() {
      wrap.innerHTML = '';
      (list || []).forEach(function (s, i) {
        var row = h('div', 'fstaff-row');
        var top = h('div', 'fstaff-top');

        var thumb = h('span', 'fstaff-photo');
        thumb.title = '사진 올리기 / 바꾸기';
        thumb.style.cursor = 'pointer';
        function paintThumb() {
          thumb.innerHTML = s.photo
            ? '<img src="' + esc(s.photo) + '" alt="">'
            : esc(String(s.name || '·').trim().slice(0, 1) || '·');
        }
        paintThumb();
        var file = document.createElement('input');
        file.type = 'file';
        file.accept = 'image/*';
        file.hidden = true;
        thumb.addEventListener('click', function () { file.click(); });
        file.addEventListener('change', function () {
          var f = file.files && file.files[0];
          if (!f) return;
          if (!/^image\//.test(f.type)) { S.toast('이미지 파일만 올릴 수 있습니다.'); return; }
          shrink(f, 520, function (url) {
            if (!url) { S.toast('사진을 읽을 수 없습니다.'); return; }
            s.photo = url;
            S.refresh(true);
            paintThumb();
            draw();
            S.toast('사진을 넣었습니다.');
          });
          file.value = '';
        });
        top.appendChild(thumb);
        top.appendChild(file);

        var names = h('div', 'fgrid');
        names.style.gridTemplateColumns = '1fr 1fr';
        names.style.flex = '1 1 240px';
        names.appendChild(field('이름', s.name, function (v) { s.name = v; paintThumb(); }, { placeholder: '예) 유연일' }));
        names.appendChild(field('직분', s.role, function (v) { s.role = v; }, { placeholder: '목사 · 전도사 · 장로' }));
        top.appendChild(names);

        var del = h('button', 'btn btn-ghost btn-sm is-danger', '삭제');
        del.type = 'button';
        del.addEventListener('click', function () {
          if ((s.name || s.note) && !window.confirm('「' + (s.name || '이 사역자') + '」를 목록에서 지울까요? 되돌릴 수 없습니다.')) return;
          list.splice(i, 1);
          S.refresh(true);
          draw();
        });
        top.appendChild(del);
        row.appendChild(top);

        var g1 = grid(['1fr 1fr']);
        g1.appendChild(field('영문명 (선택)', s.nameEn, function (v) { s.nameEn = v; }, { placeholder: 'Rev. Yunill Yoo' }));
        g1.appendChild(field('담당 (선택)', s.duty, function (v) { s.duty = v; }, { placeholder: '행정 · 공동체' }));
        row.appendChild(g1);

        var g2 = grid(['1fr 1fr']);
        g2.appendChild(field('전화 (선택)', s.phone, function (v) { s.phone = v; }, { type: 'tel', placeholder: '562-000-0000' }));
        g2.appendChild(field('이메일 (선택)', s.email, function (v) { s.email = v; }, { type: 'email', placeholder: 'name@church.org' }));
        row.appendChild(g2);

        row.appendChild(field('소개글 (선택)', s.note, function (v) { s.note = v; }, {
          area: true, rows: 2, placeholder: '예) 행정과 공동체 사역을 맡아 섬깁니다.'
        }));

        var ph = h('div', 'fup fup-photo');
        var acts = h('div', 'fstaff-acts');
        var up = h('button', 'btn btn-ghost btn-sm is-photo', s.photo ? '🖼 사진 바꾸기' : '🖼 사진 올리기');
        up.type = 'button';
        up.title = s.photo ? '이 사역자의 사진을 바꿉니다.' : '이 사역자의 사진을 올립니다.';
        up.addEventListener('click', function () { file.click(); });
        acts.appendChild(up);
        if (s.photo) {
          var clr = h('button', 'btn btn-ghost btn-sm', '사진 지우기');
          clr.type = 'button';
          clr.addEventListener('click', function () { s.photo = ''; S.refresh(true); draw(); S.toast('사진을 지웠습니다.'); });
          acts.appendChild(clr);
        }
        ph.appendChild(acts);

        var urlIn = document.createElement('input');
        urlIn.type = 'url';
        urlIn.placeholder = '사진 주소(URL) 직접 입력 (선택)';
        urlIn.title = '사진 파일을 올리지 않고 주소만 넣을 때 씁니다.';
        urlIn.value = /^data:/i.test(s.photo || '') ? '' : (s.photo || '');
        urlIn.style.cssText = 'flex:1 1 180px;min-width:0;font-size:12.5px;padding:9px 11px;border-radius:10px';
        urlIn.addEventListener('change', function () {
          var had = !!s.photo;
          s.photo = urlIn.value.trim();
          S.refresh(true);
          paintThumb();
          if (had !== !!s.photo) draw();
        });
        ph.appendChild(urlIn);
        row.appendChild(ph);

        wrap.appendChild(row);
      });
      if (!(list || []).length) {
        wrap.appendChild(h('p', 'fempty', '아직 사역자가 없습니다 — 「＋ 사역자 추가」로 사진·직분·연락처를 넣으세요.'));
      }
      var add = h('button', 'fadd', '+ 사역자 추가');
      add.type = 'button';
      add.addEventListener('click', function () {
        list.push({ name: '', role: '', nameEn: '', duty: '', phone: '', email: '', note: '', photo: '' });
        S.refresh(true);
        draw();
      });
      wrap.appendChild(add);
    }

    draw();
    return wrap;
  }

  function groupStaff() {
    var c = D().church;
    if (!Array.isArray(c.staff)) c.staff = [];
    var frag = document.createDocumentFragment();

    var b1 = box('교역자 인사 — 담임목사', '교회소개 첫 화면에 담임목사 사진과 인사말이 나란히 들어갑니다. 사진을 비우면 글만 깔끔하게 나옵니다.');
    var g = grid(['1fr 1fr']);
    g.appendChild(field('담임목사 이름', c.pastorName, function (v) { c.pastorName = v; }, { placeholder: '예) 홍길동' }));
    g.appendChild(field('직분', c.pastorRole, function (v) { c.pastorRole = v; }, { placeholder: '담임목사' }));
    b1.__body.appendChild(g);
    b1.__body.appendChild(photoPicker(
      function () { return c.pastorPhoto || ''; },
      function (v) { c.pastorPhoto = v; },
      '정면 상반신 사진을 권합니다 · 올린 사진은 브라우저에만 저장되고 저절로 줄어듭니다'
    ));
    b1.__body.appendChild(field('인사말', c.greeting, function (v) { c.greeting = v; }, {
      area: true, rows: 10, hint: '빈 줄로 문단을 나눕니다 · 마지막에 「이름 직분 드림」 서명이 자동으로 붙습니다'
    }));
    frag.appendChild(b1);

    var b2 = box('섬기는 분들 — 사역자 소개', '교회소개 아래 「섬기는 분들」에 사진·직분·연락처·소개글이 카드로 나옵니다. 사진이 없으면 이름 첫 글자 아바타로 나오고, 모두 지우면 그 구역이 사라집니다.',
      clearBtn('사역자 전체 지우기', function () { c.staff = []; }, '섬기는 분들 목록을 지웠습니다.'));
    b2.__body.appendChild(field('섹션 제목', c.staffTitle, function (v) { c.staffTitle = v; }, { placeholder: '함께 섬기는 사람들' }));
    b2.__body.appendChild(field('섹션 소개 한 줄 (선택)', c.staffLede, function (v) { c.staffLede = v; }, {
      placeholder: '예) 말씀과 기도로 성도들을 섬기는 교역자와 사역자입니다.'
    }));
    b2.__body.appendChild(staffEditor(c.staff));
    frag.appendChild(b2);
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

    /* 상단 메뉴별 카테고리 */
    var b4 = box('상단 메뉴별 카테고리', '메뉴에 마우스를 올리면(휴대폰에서는 눌렀다면) 열리는 하위 목록입니다. 「교역자 인사」·「섬기는 분들」은 해당 구역으로 이동하는 기본 항목이고, 새로 추가한 카테고리는 제목·설명·내용·링크로 한 페이지가 됩니다.');
    NAV_ALL.forEach(function (n) {
      var list = S.navCats(n[0]);
      var wrapM = h('div', 'fnavcat');
      var head = h('div', 'fnavcat-head');
      head.appendChild(h('b', null, esc(n[1])));
      var cnt = h('span', 'fcount', list.length + '개');
      head.appendChild(cnt);
      var addBtn = h('button', 'btn btn-ghost btn-sm', '＋ 카테고리');
      addBtn.type = 'button';
      addBtn.addEventListener('click', function () {
        S.navCatAdd(n[0]);
        rebuild();
      });
      head.appendChild(addBtn);
      wrapM.appendChild(head);

      var listBox = h('div', 'fnavcat-list');
      function drawCats() {
        listBox.innerHTML = '';
        cnt.textContent = list.length + '개';
        if (!list.length) listBox.appendChild(h('p', 'fempty', '카테고리가 없습니다 — 「＋ 카테고리」로 추가하세요.'));
        list.forEach(function (k, idx) {
          var row = h('div', 'fcat');
          var top = h('div', 'fcat-top');
          var ti = document.createElement('input');
          ti.value = k.title || '';
          ti.placeholder = '카테고리 이름';
          ti.setAttribute('aria-label', '카테고리 이름');
          ti.addEventListener('input', function () { k.title = ti.value; S.navCatChanged(); });
          top.appendChild(ti);
          if (k.builtin) top.appendChild(h('span', 'fcat-badge', '기본 · 구역 이동'));
          var del = h('button', 'fdel', '✕');
          del.type = 'button';
          del.title = '이 카테고리 삭제';
          del.setAttribute('aria-label', '이 카테고리 삭제');
          del.addEventListener('click', function () {
            var filled = String(k.title || '').trim() || String(k.body || '').trim();
            if (filled && !window.confirm('「' + (k.title || '이 카테고리') + '」를 지울까요? 되돌릴 수 없습니다.')) return;
            list.splice(idx, 1);
            S.navCatChanged();
            drawCats();
          });
          top.appendChild(del);
          row.appendChild(top);

          var de = document.createElement('input');
          de.type = 'text';
          de.value = k.desc || '';
          de.placeholder = '한 줄 설명 (선택 — 메뉴 목록에 작게 표시)';
          de.setAttribute('aria-label', '한 줄 설명');
          de.addEventListener('input', function () { k.desc = de.value; S.navCatChanged(); });
          row.appendChild(de);

          if (k.builtin) {
            row.appendChild(h('p', 'fcat-note', k.builtin === 'hm-greet'
              ? '「교역자 인사」 구역으로 이동합니다. 내용은 「교역자 · 섬기는 분들」에서 고칩니다.'
              : k.builtin === 'hm-staff'
                ? '「섬기는 분들」 구역으로 이동합니다. 명단은 「교역자 · 섬기는 분들」에서 고칩니다.'
                : '해당 구역으로 이동합니다.'));
          } else {
            var body = document.createElement('textarea');
            body.rows = 4;
            body.value = k.body || '';
            body.placeholder = '내용 — 빈 줄로 문단을 나눕니다';
            body.setAttribute('aria-label', '카테고리 내용');
            body.addEventListener('input', function () { k.body = body.value; S.navCatChanged(); });
            row.appendChild(body);
            var link = document.createElement('input');
            link.type = 'url';
            link.value = k.link || '';
            link.placeholder = '링크 (선택)  https://...';
            link.setAttribute('aria-label', '링크');
            link.addEventListener('input', function () { k.link = link.value; S.navCatChanged(); });
            row.appendChild(link);
          }
          listBox.appendChild(row);
        });
      }
      drawCats();
      wrapM.appendChild(listBox);
      b4.__body.appendChild(wrapM);
    });
    frag.appendChild(b4);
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
    var map = { basic: groupBasic, type: groupType, staff: groupStaff, worship: groupWorship, bulletin: groupBulletin, sermon: groupSermon, visit: groupVisit, nav: groupNav };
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

  /* 다른 화면(홈페이지의 카테고리 버튼)에서 탭을 바꿀 때 */
  window.HM_FIELDS = {
    group: function (key) {
      if (!key) return;
      current = key;
      render();
    }
  };

  render();
})();
