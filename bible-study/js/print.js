/* ============================================================
   성경공부 · 교재 스튜디오 — 교재 출력 (미리보기 · PDF · Word · 인쇄)
   모두 US Letter (8.5 × 11 in = 816 × 1056 px @96dpi)
   ============================================================ */
(function () {
  'use strict';
  var BS = window.BS, S = BS.S;
  var P = BS.print = {};
  var LETTER_W = 816, LETTER_H = 1056;

  function el(id) { return document.getElementById(id); }

  /* ---------------- 교재 내용 만들기 ---------------- */
  function para(text) {
    var t = (text || '').trim();
    if (!t) return '';
    return '<p>' + BS.esc(t) + '</p>';
  }
  function lines(n) {
    var s = '<div class="lines">';
    for (var i = 0; i < n; i++) s += '<i></i>';
    return s + '</div>';
  }
  function countQ(text) {
    if (!text) return 0;
    var m = String(text).split('\n').filter(function (l) { return /^\s*\d+[.)]/.test(l); });
    return m.length || 1;
  }

  P.sheetHtml = function (course, lesson, mode, idx, total) {
    var teacher = mode === 'teacher';
    var goals = (lesson.goals || []).filter(Boolean);
    var refs = (lesson.refs || []);
    var h = '';
    h += '<div class="sheet" data-sheet="' + idx + '">';
    h += '<div class="s-head">' +
      '<div class="s-eyebrow">' + BS.esc(course.name) + ' · ' + (total > 1 ? (lesson.no + '/' + total + '과') : (lesson.no + '과')) + '</div>' +
      '<h1>' + BS.esc(lesson.title || (lesson.no + '과')) + '</h1>' +
      '<div class="s-sub">' + BS.esc(lesson.passage || '') + (teacher ? ' · 인도자용' : ' · 학생용') + '</div>' +
      '<div class="s-ministry">세리토스 장로교회 · ' + BS.esc(course.target || '성경공부') + ' · US Letter</div>' +
      '</div>';

    if (goals.length) {
      h += '<h2>학습 목표</h2><p>' + goals.map(function (g, i) { return (i + 1) + '. ' + BS.esc(g); }).join('<br>') + '</p>';
    }
    if (lesson.memory) {
      h += '<h2>핵심 암송 구절</h2><div class="verse">' + BS.esc(lesson.memory) + '</div>';
    }
    if (lesson.intro) {
      h += '<h2>마음 열기</h2>' + para(lesson.intro);
    }
    h += '<h2>본문 연구 <span class="muted">(' + BS.esc(lesson.passage || '본문') + ')</span></h2>';
    if (lesson.study) h += para(lesson.study);
    if (!teacher) h += lines(Math.min(14, Math.max(4, countQ(lesson.study) * 3)));

    if (teacher && lesson.leader) {
      h += '<h2>인도자 해설 <span class="muted">— 인도자 전용</span></h2>' + para(lesson.leader);
    }
    if (lesson.share) {
      h += '<h2>소그룹 나눔 & 삶 적용</h2>' + para(lesson.share);
      if (!teacher) h += lines(Math.min(12, Math.max(3, countQ(lesson.share) * 4)));
    }
    if (lesson.prayer) {
      h += '<h2>마무리 기도</h2>' + para(lesson.prayer);
    }
    if (teacher && refs.length) {
      h += '<h2>참고도서 <span class="muted">— 원드라이브 서재</span></h2><ul class="reflist">' +
        refs.map(function (r) {
          return '<li>' + BS.esc(r.t) + ' <span class="muted">(' + BS.esc([r.g, r.s].filter(Boolean).join(' · ')) + ')</span></li>';
        }).join('') + '</ul>';
    }
    h += '<div class="s-foot"><span>' + BS.esc(course.name) + ' · ' + BS.esc(lesson.no + '과') + '</span><span>' +
      new Date().toISOString().slice(0, 10).replace(/-/g, '.') + (teacher ? ' · 인도자용' : ' · 학생용') + '</span></div>';
    h += '</div>';
    return h;
  };

  P.sheets = function () {
    var c = BS.activeCourse();
    if (!c) return [];
    var mode = S.ui.printMode;
    if (S.ui.printScope === 'lesson') {
      var l = BS.activeLessonObj();
      return l ? [P.sheetHtml(c, l, mode, 0, c.lessons.length)] : [];
    }
    return c.lessons.map(function (l, i) {
      var s = P.sheetHtml(c, l, mode, i, c.lessons.length);
      return i ? s.replace('<div class="sheet"', '<div class="sheet s-break"') : s;
    });
  };

  /* ---------------- 화면 ---------------- */
  P.render = function () {
    var box = el('tab-print');
    if (!box) return;
    var c = BS.activeCourse();
    if (!c) {
      box.innerHTML = '<div class="empty"><b>출력할 과정이 없습니다</b>교재 스튜디오에서 과정을 먼저 만들어 주세요.</div>';
      return;
    }
    var l = BS.activeLessonObj();
    var html = '';
    html += '<div class="card no-print">' +
      '<div class="card-h"><h2>📄 교재 출력</h2><span class="tag">US Letter 8.5 × 11 in</span><div class="sp"></div>' +
      '<span class="hint">' + BS.esc(c.name) + ' · ' + (S.ui.printScope === 'lesson' ? (l ? l.no + '과' : '') : '합본') + '</span></div>' +
      '<div class="printbar">' +
        '<div><label class="fl">종류</label><div class="seg" id="mode-seg">' +
          '<button type="button" data-mode="student" class="' + (S.ui.printMode === 'student' ? 'is-on' : '') + '">학생용</button>' +
          '<button type="button" data-mode="teacher" class="' + (S.ui.printMode === 'teacher' ? 'is-on' : '') + '">인도자용</button>' +
        '</div><p class="hint">학생용은 인도자 해설을 빼고 필기 줄을 넣습니다.</p></div>' +
        '<div><label class="fl">범위</label><div class="seg" id="scope-seg">' +
          '<button type="button" data-scope="lesson" class="' + (S.ui.printScope === 'lesson' ? 'is-on' : '') + '">현재 과(' + (l ? l.no : 1) + '과)</button>' +
          '<button type="button" data-scope="course" class="' + (S.ui.printScope === 'course' ? 'is-on' : '') + '">전체 합본(' + c.lessons.length + '과)</button>' +
        '</div><p class="hint">합본은 과마다 새 쪽에서 시작합니다.</p></div>' +
      '</div>' +
      '<div class="expbtns">' +
        '<button type="button" class="btn btn-gold" data-act="pdf">📥 PDF 저장 (US Letter)</button>' +
        '<button type="button" class="btn btn-primary" data-act="docx">📝 Word(.docx) 저장</button>' +
        '<button type="button" class="btn" data-act="printnow">🖨️ 인쇄</button>' +
        '<button type="button" class="btn" data-act="go-studio">← 편집으로</button>' +
      '</div>' +
      '<p class="hint" id="exp-status" style="margin-top:8px"></p>' +
    '</div>';

    html += '<div class="paperbox"><div id="paper-host"></div></div>';
    box.innerHTML = html;

    el('mode-seg').addEventListener('click', function (e) {
      var b = e.target.closest('[data-mode]');
      if (!b) return;
      S.ui.printMode = b.getAttribute('data-mode');
      P.render();
    });
    el('scope-seg').addEventListener('click', function (e) {
      var b = e.target.closest('[data-scope]');
      if (!b) return;
      S.ui.printScope = b.getAttribute('data-scope');
      P.render();
    });

    P.drawPreview();
  };

  P.drawPreview = function () {
    var host = el('paper-host');
    if (!host) return;
    var sheets = P.sheets();
    host.innerHTML = sheets.map(function (s) {
      return '<div class="paperscale"><div class="sheetwrap">' + s + '</div></div>';
    }).join('');
    P.scaleAll();
    if (!P._bound) {
      P._bound = true;
      var t;
      window.addEventListener('resize', function () {
        clearTimeout(t); t = setTimeout(P.scaleAll, 120);
      }, { passive: true });
    }
  };

  P.scaleAll = function () {
    var boxes = document.querySelectorAll('#paper-host .paperscale');
    for (var i = 0; i < boxes.length; i++) {
      var box = boxes[i];
      var wrap = box.querySelector('.sheetwrap');
      var sheet = wrap && wrap.querySelector('.sheet');
      if (!sheet) continue;
      var avail = box.clientWidth;
      var k = Math.min(1, avail / LETTER_W);
      wrap.style.transform = 'scale(' + k + ')';
      wrap.style.left = Math.max(0, Math.round((avail - LETTER_W * k) / 2)) + 'px';
      box.style.height = Math.ceil(sheet.offsetHeight * k) + 'px';
    }
  };

  /* ---------------- 화면에 숨은 캡처용 시트 ---------------- */
  function buildCapture(sheets) {
    var root = el('capture-root');
    root.innerHTML = '<div id="cap-wrap">' + sheets.join('') + '</div>';
    var cap = root.querySelector('#cap-wrap');
    cap.style.width = LETTER_W + 'px';
    cap.style.background = '#fff';
    return cap;
  }

  /* ---------------- PDF (US Letter) ---------------- */
  P.toPDF = function () {
    var c = BS.activeCourse();
    if (!c) return;
    var jsPDF = window.jspdf && window.jspdf.jsPDF;
    if (!jsPDF || !window.html2canvas) { BS.toast('PDF 도구를 불러오지 못했습니다.', 'err'); return; }

    var sheets = P.sheets();
    if (!sheets.length) { BS.toast('출력할 내용이 없습니다.', 'err'); return; }

    BS.busy(true);
    status('PDF를 만드는 중입니다… (첫 장은 몇 초 걸립니다)');

    var cap = buildCapture(sheets);
    var items = Array.prototype.slice.call(cap.querySelectorAll('.sheet'));
    var pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'letter', compress: true });
    var first = true;

    var chain = Promise.resolve();
    items.forEach(function (node, i) {
      chain = chain.then(function () {
        status('PDF ' + (i + 1) + '/' + items.length + '장 렌더링…');
        var base = node.getBoundingClientRect().top;
        var marks = Array.prototype.map.call(
          node.querySelectorAll('.s-head, h2, p, .verse, .lines, .reflist, .s-foot'),
          function (e) {
            var r = e.getBoundingClientRect();
            return {
              top: Math.round((r.top - base) * 2),
              bottom: Math.round((r.bottom - base) * 2),
              h2: e.tagName === 'H2',
              foot: e.className === 's-foot'
            };
          });
        return window.html2canvas(node, {
          scale: 2, backgroundColor: '#ffffff', useCORS: true,
          width: LETTER_W, windowWidth: LETTER_W, scrollX: 0, scrollY: 0
        }).then(function (canvas) {
          addCanvas(pdf, canvas, marks, function () { return first; }, function () { first = false; });
        });
      });
    });

    chain.then(function () {
      var name = safeName(c.name + '_' + (S.ui.printScope === 'lesson' ? ((BS.activeLessonObj() || {}).no || 1) + '과' : '합본') + '_' + (S.ui.printMode === 'teacher' ? '인도자용' : '학생용'));
      pdf.save(name + '.pdf');
      BS.busy(false);
      status('PDF를 저장했습니다 · US Letter (' + name + '.pdf)');
      BS.toast('PDF 저장 완료 — US Letter', 'ok');
      el('capture-root').innerHTML = '';
    }).catch(function (e) {
      BS.busy(false);
      status('PDF 생성 실패: ' + (e.message || e));
      BS.toast('PDF를 만들지 못했습니다 — 인쇄로 대신해 보세요.', 'err');
      el('capture-root').innerHTML = '';
    });

    function status(t) { var s = el('exp-status'); if (s) s.textContent = t; }
  };

  /* 캔버스를 Letter 페이지로 잘라 넣기
     — 모든 쪽에 상단 48pt · 하단 54pt 여백을 두고, 글줄·제목·바닥글이 잘리지 않도록 요소 경계에서 자른다.
     시트(sheet)의 위 패딩(64px = 48pt)은 잘라 내고 모든 쪽을 같은 48pt에서 시작하므로,
     첫 쪽과 이어지는 쪽의 위 여백이 같고 마지막 쪽 아래 여백도 시트 아래 패딩(54pt)으로 유지된다. */
  var TOP_PT = 48;                  // 모든 쪽 위 여백
  var BOT_PT = 54;                  // 모든 쪽 아래 여백
  var BODY_PT = 792 - TOP_PT - BOT_PT;   // 690pt — 한 쪽에 들어가는 본문 높이
  var KEEP_BELOW_H2 = 120;          // 제목 아래 이만큼은 제목과 함께 넘긴다(제목만 남는 것 방지)
  var KEEP_ABOVE_FOOT = 90;         // 바닥글 위 이만큼은 바닥글과 함께 넘긴다(바닥글만 남는 쪽 방지)

  function addCanvas(pdf, canvas, marks, isFirst, setNotFirst) {
    var pxPerPt = canvas.width / 612;                    // 612pt = 8.5in
    var bodyPx = BODY_PT * pxPerPt;                      // 한 쪽 본문 높이
    var topPx = TOP_PT * pxPerPt;                        // 시트 위 패딩 = 잘라 낼 높이
    var H = canvas.height;
    var inkBottom = 0;                                   // 마지막으로 인쇄된 내용의 아래 끝
    for (var k = 0; k < (marks || []).length; k++) {
      if (marks[k].bottom > inkBottom) inkBottom = marks[k].bottom;
    }
    if (!inkBottom) inkBottom = H;

    var y = topPx;                                       // 시트 위 패딩부터 시작
    var guard = 0;
    while (y < H && guard++ < 80) {
      if (inkBottom - y <= 4) break;                     // 남은 것이 시트 아래 패딩뿐
      var cap = Math.round(bodyPx);
      var remaining = H - y;
      var take, last = false;
      if (inkBottom - y <= cap) {
        take = Math.min(cap, remaining);                 // 남은 내용이 한 쪽에 다 들어감
        last = true;
      } else {
        take = pickBreak(marks || [], y, cap);
        if (!take) take = findBreak(canvas, y, cap, marks || []);
        take = Math.min(Math.max(1, take), cap);
      }
      if (take < 2) break;
      var slice = document.createElement('canvas');
      slice.width = canvas.width;
      slice.height = take;
      var ctx = slice.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, slice.width, slice.height);
      ctx.drawImage(canvas, 0, y, canvas.width, take, 0, 0, canvas.width, take);

      if (!isFirst()) pdf.addPage('letter', 'portrait');
      setNotFirst();
      var hPt = take / pxPerPt;
      pdf.addImage(slice.toDataURL('image/jpeg', 0.94), 'JPEG', 0, TOP_PT, 612, hPt, undefined, 'FAST');
      y += take;
      if (last) break;
    }
  }

  /* 요소(문단·제목·목록 등) 경계에서 자를 자리를 고른다. 제목은 새 쪽 첫머리로 넘긴다. */
  function pickBreak(marks, fromY, cap) {
    var best = 0;
    var headingRel = -1e9;
    var footTop = -1;
    for (var i = 0; i < marks.length; i++) {
      if (marks[i].foot && footTop < 0) footTop = marks[i].top;
    }
    for (var j = 0; j < marks.length; j++) {
      var m = marks[j];
      if (m.foot) continue;              // 바닥글 자체에서는 자르지 않는다
      var rel = m.top - fromY;
      if (rel > cap) break;              // marks are in document order
      if (rel <= 0) continue;
      if (m.h2) headingRel = rel;
      if (rel < cap * 0.55) continue;    // 쪽을 지나치게 비우지 않음
      if (rel > cap - 8) continue;       // 다음 쪽에 놓아도 의미 없는 자리
      if (!m.h2 && rel - headingRel < KEEP_BELOW_H2) continue;  // 제목 바로 뒤 문단은 함께 넘김
      if (footTop > 0 && rel + fromY > footTop - KEEP_ABOVE_FOOT) continue;  // 바닥글만 남는 자리
      best = rel;
    }
    return best;
  }

  /* 경계를 못 찾았을 때: 흰 줄에서 자르되 제목·바닥글을 가로지르지 않는다 */
  function findBreak(canvas, fromY, cap, marks) {
    var ctx = canvas.getContext('2d');
    var maxY = Math.min(canvas.height, fromY + cap);
    var minY = fromY + Math.round(cap * 0.72);
    var best = maxY;
    try {
      for (var y = maxY; y > minY; y -= 6) {
        if (nearHeading(marks, y)) continue;   // y is an absolute canvas row
        var row = ctx.getImageData(0, y, canvas.width, 1).data;
        var white = true;
        for (var x = 0; x < row.length; x += 16) {
          if (row[x] < 245 || row[x + 1] < 245 || row[x + 2] < 245) { white = false; break; }
        }
        if (white) { best = y; break; }
      }
    } catch (e) { /* getImageData 실패 시 그냥 자름 */ }
    return Math.max(1, best - fromY);
  }

  function nearHeading(marks, absY) {
    for (var i = 0; i < marks.length; i++) {
      var m = marks[i];
      if (m.foot) {
        if (m.top <= absY + 8 && absY - m.top < KEEP_ABOVE_FOOT) return true;
        continue;
      }
      if (!m.h2) continue;
      var r = m.top;
      if (r <= absY + 6 && absY - r < KEEP_BELOW_H2 + 10) return true;
    }
    return false;
  }

  /* ---------------- Word (.docx, US Letter) ---------------- */
  P.toDocx = function () {
    var c = BS.activeCourse();
    if (!c) return;
    if (!window.DocxLite || !window.DocxLite.makeDocx) { BS.toast('Word 도구를 불러오지 못했습니다.', 'err'); return; }
    var teacher = S.ui.printMode === 'teacher';
    var lessons = S.ui.printScope === 'lesson' ? [BS.activeLessonObj()] : c.lessons;
    lessons = lessons.filter(Boolean);

    var blocks = [];
    blocks.push({ text: c.name, size: 40, bold: true, align: 'center', after: 60 });
    blocks.push({ text: [c.target, c.weeks + '주 과정', teacher ? '인도자용' : '학생용'].filter(Boolean).join('  ·  '), size: 22, color: '6B7280', align: 'center', after: 200 });
    if (c.desc && lessons.length > 1) blocks.push({ text: c.desc, size: 22, after: 240 });

    lessons.forEach(function (l, i) {
      if (i) blocks.push({ text: '', size: 20, after: 60, borderTop: true });
      blocks.push({ text: l.no + '과  ' + (l.title || ''), size: 30, bold: true, after: 60 });
      blocks.push({ text: (l.passage || '') + (teacher ? '  ·  인도자용' : '  ·  학생용'), size: 22, color: '8A6A24', after: 160 });

      if ((l.goals || []).length) {
        blocks.push({ text: '학습 목표', size: 26, bold: true, after: 40 });
        (l.goals || []).forEach(function (g, k) {
          blocks.push({ text: (k + 1) + '. ' + g, size: 22, after: 30 });
        });
        blocks.push({ text: '', size: 18, after: 80 });
      }
      if (l.memory) {
        blocks.push({ text: '핵심 암송 구절', size: 26, bold: true, after: 40 });
        blocks.push({ text: l.memory, size: 22, after: 160 });
      }
      if (l.intro) {
        blocks.push({ text: '마음 열기', size: 26, bold: true, after: 40 });
        pushBody(blocks, l.intro);
      }
      blocks.push({ text: '본문 연구  (' + (l.passage || '본문') + ')', size: 26, bold: true, after: 40 });
      pushBody(blocks, l.study);
      if (!teacher) pushLines(blocks, Math.min(14, Math.max(4, countQ(l.study) * 3)));

      if (teacher && l.leader) {
        blocks.push({ text: '인도자 해설  — 인도자 전용', size: 26, bold: true, after: 40 });
        pushBody(blocks, l.leader);
      }
      if (l.share) {
        blocks.push({ text: '소그룹 나눔 & 삶 적용', size: 26, bold: true, after: 40 });
        pushBody(blocks, l.share);
        if (!teacher) pushLines(blocks, Math.min(12, Math.max(3, countQ(l.share) * 4)));
      }
      if (l.prayer) {
        blocks.push({ text: '마무리 기도', size: 26, bold: true, after: 40 });
        pushBody(blocks, l.prayer);
      }
      if (teacher && (l.refs || []).length) {
        blocks.push({ text: '참고도서 — 원드라이브 서재', size: 26, bold: true, after: 40 });
        l.refs.forEach(function (r) {
          blocks.push({ text: '· ' + r.t + '  (' + [r.g, r.s].filter(Boolean).join(' · ') + ')', size: 20, color: '4B5563', after: 24 });
        });
      }
    });

    blocks.push({ text: '', size: 18, after: 60, borderTop: true });
    blocks.push({ text: '세리토스 장로교회 · ' + new Date().toISOString().slice(0, 10), size: 18, color: '8A94A1', align: 'right' });

    try {
      var bytes = window.DocxLite.makeDocx({ title: c.name, subject: '성경공부 교재', creator: '성경공부 · 교재 스튜디오', blocks: blocks });
      var blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
      var name = safeName(c.name + '_' + (S.ui.printScope === 'lesson' ? ((lessons[0] || {}).no || 1) + '과' : '합본') + '_' + (teacher ? '인도자용' : '학생용'));
      download(blob, name + '.docx');
      BS.toast('Word 파일 저장 완료 — US Letter', 'ok');
      var st = el('exp-status'); if (st) st.textContent = 'Word(.docx) 저장 · US Letter 12240×15840 twips';
    } catch (e) {
      BS.toast('Word 파일을 만들지 못했습니다 — ' + (e.message || e), 'err');
    }
  };

  function pushBody(blocks, text) {
    var t = BS.fixText(text || '').trim();
    if (!t) return;
    t.split('\n').forEach(function (line) {
      blocks.push({ text: line, size: 22, after: line.trim() ? 60 : 30 });
    });
    blocks.push({ text: '', size: 18, after: 60 });
  }
  function pushLines(blocks, n) {
    for (var i = 0; i < n; i++) blocks.push({ text: ' ', size: 22, after: 40, borderBottom: true });
    blocks.push({ text: '', size: 18, after: 80 });
  }

  /* ---------------- 공용 ---------------- */
  function safeName(s) { return String(s || '교재').replace(/[\\/:*?"<>|\n]+/g, '_').slice(0, 90); }
  function download(blob, filename) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  P.download = download;

  P.doPrint = function () {
    P.drawPreview();
    setTimeout(function () { window.print(); }, 120);
  };

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act]');
    if (!t) return;
    var act = t.getAttribute('data-act');
    if (act === 'pdf') P.toPDF();
    if (act === 'docx') P.toDocx();
    if (act === 'printnow') P.doPrint();
    if (act === 'go-studio') BS.setTab('studio');
  });
})();
