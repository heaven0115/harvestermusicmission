/* photolist.js — 📷 공동체 · 교구·순 「사진으로 보기」 (주일 출석 명단 사진)
   ─────────────────────────────────────────────────────────────────────
   · 공동체(믿음·소망·사랑·생명…) 별로, 그 안을 「1교구 1순」 같은 교구·순으로 나누고
     가정마다 카드를 2열로 놓습니다. 왼쪽에 교구장 ☐ · 순장 ☐ · 세대주 · 연락처 · 배우자,
     오른쪽에 그 가정 사진(교적부 사진)이 들어갑니다. 사진이 없으면 기본 자리표시.
   · Letter 세로 한 장 = 2열 5줄 남짓. 인쇄와 PDF 저장을 같은 지면으로 만듭니다.
   · 교구장·순장 표시는 이 기기(localStorage)에 남고, 상단 [백업] JSON 에도 담깁니다.
   · 이 파일에는 교인 정보가 없습니다 — 명부·사진은 잠금을 푼 화면 메모리에서만 읽습니다. */
window.HarvesterPhotoList = (function () {
  'use strict';

  var H = null, MOUNT = null, BOUND = false;
  var LS = 'hb_kyobo_photolist_v1';
  var PAGE_W = 816, PAGE_H = 1056;
  var PAD_X = 38, PAD_TOP = 34, PAD_BOTTOM = 30, COL_GAP = 18;
  var COL_W = Math.round((PAGE_W - PAD_X * 2 - COL_GAP) / 2);
  var CARD_H = 176, SEC_H = 34, FOOT_H = 20, BAND_H = 42;
  var CO_ORDER = ['믿음공동체', '소망공동체', '사랑공동체', '생명공동체', '미분류 공동체', '미배정', '공동체 미지정'];

  var MARKS = {};     /* 가정 key → { g:1, s:1 } — 교구장·순장 표시 */
  var OPT = { photosOnly: false, date: '' };
  var PDFBUSY = false, PDFLAST = null;

  function esc(s) { return H && H.esc ? H.esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m) { if (H && H.toast) H.toast(m); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function clone(o) { try { return o == null ? null : JSON.parse(JSON.stringify(o)); } catch (e) { return null; } }

  function lsRead() {
    try {
      var raw = localStorage.getItem(LS);
      if (!raw) return;
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return;
      if (o.marks && typeof o.marks === 'object') MARKS = o.marks;
      if (o.date) OPT.date = String(o.date);
      if (typeof o.photosOnly === 'boolean') OPT.photosOnly = o.photosOnly;
    } catch (e) { MARKS = {}; }
  }
  function lsWrite() {
    try { localStorage.setItem(LS, JSON.stringify({ v: 1, marks: MARKS, date: OPT.date, photosOnly: OPT.photosOnly })); } catch (e) { }
  }

  /* ---------- 날짜 ---------- */
  function nextSunday(from) {
    var d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
    var add = (7 - d.getDay()) % 7;
    d.setDate(d.getDate() + add);
    return d;
  }
  function dateISO() {
    if (!OPT.date) OPT.date = ymd(nextSunday(new Date()));
    return OPT.date;
  }
  function dateText() {
    var p = String(dateISO()).split('-');
    if (p.length < 3) return '';
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    var wd = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
    return (+p[0]) + '년 ' + (+p[1]) + '월 ' + (+p[2]) + '일 ' + wd + '요일';
  }

  /* ---------- 가정 묶음 ---------- */
  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function numOf(s) { var m = String(s || '').match(/\d+/); return m ? +m[0] : 99; }
  function coOf(h) { return h.c || '공동체 미지정'; }
  function distOf(h) { return h.d || '교구 미지정'; }
  function grpOf(h) { return h.g || '순 미지정'; }
  function spouseOfHead(h) {
    var sp = norm(h.head && h.head.sp);
    if (!sp) return '';
    return sp.split(' ')[0];
  }
  function phoneOf(h) {
    var x = h.head || {};
    return norm(x.p1 || x.p2 || (h.members[0] && h.members[0].p1) || '');
  }
  function photoOf(h) {
    var ids = h.ids || [], i, p;
    if (h.head && H.photo) {
      p = H.photo(h.head.i);
      if (p) return p;
    }
    for (i = 0; i < ids.length; i++) {
      p = H.photo ? H.photo(ids[i]) : '';
      if (p) return p;
    }
    return '';
  }
  function listHouseholds() {
    var all = H && H.households ? H.households() : [];
    return all.filter(function (h) {
      if (!(h.d || h.g)) return false;            /* 교구·순이 붙은 가정만 (종이 출석 명단과 같게) */
      if (OPT.photosOnly && !photoOf(h)) return false;
      return true;
    });
  }
  function sections() {
    var list = listHouseholds();
    var map = {}, out = [];
    list.forEach(function (h) {
      var ck = coOf(h);
      if (!map[ck]) { map[ck] = { co: ck, secs: {}, order: [] }; out.push(map[ck]); }
      var dk = distOf(h) + '|' + grpOf(h);
      if (!map[ck].secs[dk]) { map[ck].secs[dk] = { d: distOf(h), g: grpOf(h), items: [] }; map[ck].order.push(dk); }
      map[ck].secs[dk].items.push(h);
    });
    out.sort(function (a, b) {
      var ia = CO_ORDER.indexOf(a.co), ib = CO_ORDER.indexOf(b.co);
      if (ia < 0) ia = 90; if (ib < 0) ib = 90;
      return (ia - ib) || a.co.localeCompare(b.co, 'ko');
    });
    out.forEach(function (co) {
      co.order.sort(function (ka, kb) {
        var A = co.secs[ka], B = co.secs[kb];
        return (numOf(A.d) - numOf(B.d)) || (numOf(A.g) - numOf(B.g)) || A.d.localeCompare(B.d, 'ko');
      });
      co.order.forEach(function (k) {
        co.secs[k].items.sort(function (a, b) {
          return String((a.head && a.head.n) || '').localeCompare(String((b.head && b.head.n) || ''), 'ko');
        });
      });
    });
    return out;
  }

  /* ---------- 지면 나누기 (고정 크기 카드 → 열·쪽 계산) ---------- */
  function packPages() {
    var cos = sections();
    var pages = [], page = null, col = 0, firstOfCo = true, curCo = '';
    function contentH() { return PAGE_H - PAD_TOP - PAD_BOTTOM - FOOT_H - (page.firstOfCo ? BAND_H : 0); }
    function used(c) { var s = 0; page.cols[c].forEach(function (it) { s += it.h; }); return s; }
    function startPage() {
      page = { co: curCo, firstOfCo: firstOfCo, cols: [[], []] };
      pages.push(page);
      col = 0; firstOfCo = false;
    }
    function roomLeft() { return contentH() - used(col); }
    /* 소제목·카드가 열 끝에 홀로 남지 않도록, 자리가 없으면 다음 열·다음 쪽으로 넘긴다 */
    function ensureRoom(h) {
      if (!page) return;
      var guard = 0;
      while (page.cols[col].length && roomLeft() < h && guard++ < 4) {
        if (col === 0) col = 1; else startPage();
      }
    }
    function put(it) {
      if (!page) startPage();
      if (page.cols[col].length && roomLeft() < it.h) {
        if (col === 0) col = 1; else startPage();
      }
      page.cols[col].push(it);
    }
    cos.forEach(function (co) {
      curCo = co.co;
      firstOfCo = true;
      page = null; col = 0;
      co.order.forEach(function (sk) {
        var sec = co.secs[sk];
        var head = { t: 'h', h: SEC_H, text: (sec.d + ' ' + sec.g).replace(/\s+/g, ' ').trim(), co: co.co };
        ensureRoom(SEC_H + CARD_H);
        put(head);
        sec.items.forEach(function (h) { put({ t: 'c', h: CARD_H, hh: h, co: co.co }); });
      });
    });
    return pages.filter(function (p) { return p.cols[0].length || p.cols[1].length; });
  }

  /* ---------- 카드 · 쪽 HTML ---------- */
  function cardHTML(h) {
    var key = h.key || '';
    var m = MARKS[key] || {};
    var photo = photoOf(h);
    var name = (h.head && h.head.n) || '';
    var tel = phoneOf(h);
    var sp = spouseOfHead(h);
    var img = photo
      ? '<img src="' + photo + '" alt="' + esc(name) + ' 가정 사진">'
      : '<span class="pv-none"><b>' + esc(name.slice(0, 1) || '?') + '</b><i>사진 없음</i></span>';
    return '<div class="pv-card">' +
      '<div class="pv-info">' +
        '<div class="pv-lead">' +
          '<label><input type="checkbox" data-pvb="mark" data-pvk="' + esc(key) + '" data-pvf="g"' + (m.g ? ' checked' : '') + ' aria-label="교구장 확인"> 교구장</label>' +
          '<label><input type="checkbox" data-pvb="mark" data-pvk="' + esc(key) + '" data-pvf="s"' + (m.s ? ' checked' : '') + ' aria-label="순장 확인"> 순장</label>' +
        '</div>' +
        '<div class="pv-name">' + esc(name) + '</div>' +
        '<div class="pv-tel">' + esc(tel) + '</div>' +
        '<div class="pv-sp">' + esc(sp) + '</div>' +
      '</div>' +
      '<div class="pv-photo">' + img + '</div>' +
      '</div>';
  }
  function itemHTML(it, idx) {
    if (it.t === 'h') return '<div class="pv-sec"><span class="pv-sn">' + (++idx.n) + '</span>' + esc(it.text) + '</div>';
    return cardHTML(it.hh);
  }
  function pageHTML(pg, pageNo, pageTotal) {
    var n = { n: 0 };
    var cols = [0, 1].map(function (c) {
      return '<div class="pv-col">' + pg.cols[c].map(function (it) { return itemHTML(it, n); }).join('') + '</div>';
    }).join('');
    return '<div class="pv-page">' +
      (pg.firstOfCo ? '<div class="pv-band">' + esc(pg.co) + '</div>' : '') +
      '<div class="pv-body">' + cols + '</div>' +
      '<div class="pv-foot">' + esc(pg.co) + ' · ' + esc(dateText()) + ' · ' + pageNo + ' / ' + pageTotal + '</div>' +
      '</div>';
  }
  function pagesHTML() {
    var pages = packPages();
    var total = pages.length;
    return pages.map(function (p, i) { return pageHTML(p, i + 1, total); }).join('');
  }

  /* ---------- 화면 ---------- */
  function toolbarHTML(total, photos) {
    var list = total;
    return '<div class="pv-bar">' +
      '<button type="button" class="pv-bt' + (OPT.photosOnly ? '' : ' on') + '" data-pvb="all">교구·순 전체 가정</button>' +
      '<button type="button" class="pv-bt' + (OPT.photosOnly ? ' on' : '') + '" data-pvb="photos">사진 있는 가정만</button>' +
      '</div>' +
      '<div class="pv-bar">' +
      '<label class="pv-date"><span>주일</span><input type="date" data-pvb="date" value="' + esc(dateISO()) + '" aria-label="출석 명단 기준일"></label>' +
      '<button type="button" class="pv-bt go" data-pvb="print">🖨 인쇄</button>' +
      '<button type="button" class="pv-bt" data-pvb="pdf">📄 PDF 저장</button>' +
      '<button type="button" class="pv-bt ghost" data-pvb="clear">교구장·순장 표시 지우기</button>' +
      '</div>' +
      '<p class="vc-stat">' + list.toLocaleString('ko-KR') + '가정 · ' + photos.toLocaleString('ko-KR') + '가정 사진 — 왼쪽에 교구장·순장 표시와 세대주·연락처·배우자, 오른쪽에 가정 사진. 인쇄·PDF 는 <b>Letter 세로</b>로 나옵니다.</p>';
  }
  function render(host) {
    if (host) { MOUNT = host; BOUND = false; }
    if (!MOUNT || !H) return;
    var list = listHouseholds();
    var photos = list.filter(function (h) { return !!photoOf(h); }).length;
    var pages = packPages();
    var total = pages.length;
    var body = pages.map(function (p, i) { return pageHTML(p, i + 1, total); }).join('');
    MOUNT.innerHTML = toolbarHTML(list.length, photos) +
      '<div class="pv-sheetinfo">Letter 세로 ' + total + '쪽</div>' +
      '<div class="pv-prev" id="pvPrev">' + body + '</div>' +
      '<p class="vc-stat" style="margin-top:10px">인쇄는 <b>Letter</b> · <b>세로</b> · 여백 없음으로 뽑으면 종이와 같은 크기로 나옵니다. 사진은 이 교적부의 교인 사진을 그대로 씁니다.</p>';
    wrapPreview();
    bind();
  }
  function wrapPreview() {
    var host = MOUNT && MOUNT.querySelector('#pvPrev');
    if (!host) return;
    var sheets = host.querySelectorAll('.pv-page');
    for (var i = 0; i < sheets.length; i++) {
      var s = sheets[i];
      var box = document.createElement('div');
      box.className = 'pv-prev-page';
      s.parentNode.insertBefore(box, s);
      box.appendChild(s);
    }
    scalePreview();
  }
  function scalePreview() {
    var host = MOUNT && MOUNT.querySelector('#pvPrev');
    if (!host) return;
    var w = host.clientWidth || 640;
    var sc = Math.min(1, w / PAGE_W);
    var boxes = host.querySelectorAll('.pv-prev-page');
    for (var i = 0; i < boxes.length; i++) {
      boxes[i].style.height = Math.round(PAGE_H * sc) + 'px';
      var s = boxes[i].querySelector('.pv-page');
      if (s) s.style.transform = 'scale(' + sc + ')';
    }
  }

  /* ---------- 인쇄 · PDF ---------- */
  function pageRule(on) {
    var el = document.getElementById('pvPageRule');
    if (on) {
      if (!el) { el = document.createElement('style'); el.id = 'pvPageRule'; document.head.appendChild(el); }
      el.textContent = '@page{size:letter portrait;margin:0}';
    } else if (el && el.parentNode) { el.parentNode.removeChild(el); }
  }
  function printSheet() {
    var area = document.getElementById('photo-area');
    if (!area) { toast('인쇄 영역을 찾지 못했습니다'); return; }
    area.innerHTML = pagesHTML();
    if (H.isStandaloneApp && H.isStandaloneApp()) { makePdf(); return; }
    document.body.classList.add('pv-printing');
    pageRule(true);
    var done = false;
    function cleanup() {
      if (done) return;
      done = true;
      window.removeEventListener('afterprint', cleanup);
      document.removeEventListener('afterprint', cleanup);
      setTimeout(function () { document.body.classList.remove('pv-printing'); pageRule(false); }, 600);
    }
    window.addEventListener('afterprint', cleanup);
    document.addEventListener('afterprint', cleanup);
    setTimeout(cleanup, 120000);
    try { window.print(); } catch (e) { cleanup(); makePdf(); }
  }
  function fileName(ext) {
    var p = dateISO().split('-');
    return '주일출석사진_' + p[0] + pad(+p[1]) + pad(+p[2]) + '.' + ext;
  }
  function makePdf() {
    if (PDFBUSY) { toast('PDF를 만드는 중입니다 — 잠시만 기다려 주세요'); return; }
    if (!H || !H.ensurePdfLibs || !H.openDlg) { toast('PDF 도구를 찾지 못했습니다'); return; }
    PDFBUSY = true;
    var name = fileName('pdf');
    H.openDlg('<h3>사진으로 보기 PDF</h3><p id="pvPdfMsg">Letter 세로 지면을 만드는 중입니다…</p>' +
      '<div class="dlg-actions"><button class="ghost" data-dlg="close">닫기</button></div>');
    var stage = document.createElement('div');
    stage.className = 'pv-stage';
    stage.innerHTML = pagesHTML();
    document.body.appendChild(stage);
    var sheets = stage.querySelectorAll('.pv-page');
    var canvases = [];
    H.ensurePdfLibs().then(function () {
      var chain = Promise.resolve();
      for (var i = 0; i < sheets.length; i++) {
        (function (el, idx, total) {
          chain = chain.then(function () {
            var msg = document.getElementById('pvPdfMsg');
            if (msg) msg.textContent = 'Letter 세로 PDF를 만드는 중입니다… (' + (idx + 1) + '/' + total + '쪽)';
            return window.html2canvas(el, {
              scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false,
              width: PAGE_W, height: PAGE_H, windowWidth: 1280, windowHeight: 1400, scrollX: 0, scrollY: 0
            }).then(function (c) { canvases.push(c); });
          });
        })(sheets[i], i, sheets.length);
      }
      return chain;
    }).then(function () {
      var JsPDF = window.jspdf.jsPDF;
      var pdf = new JsPDF({ unit: 'mm', format: 'letter', orientation: 'portrait', compress: true });
      for (var i = 0; i < canvases.length; i++) {
        if (i) pdf.addPage('letter', 'portrait');
        pdf.addImage(canvases[i].toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 215.9, 279.4, 'p' + i, 'FAST');
      }
      var blob = pdf.output('blob');
      if (stage.parentNode) stage.parentNode.removeChild(stage);
      PDFLAST = { blob: blob, name: name };
      PDFBUSY = false;
      var kb = Math.round(blob.size / 1024);
      var size = kb >= 1024 ? (kb / 1024).toFixed(1) + 'MB' : kb + 'KB';
      H.openDlg('<h3>사진으로 보기 PDF</h3><p>' + canvases.length + '쪽 <b>Letter 세로</b> PDF <b>' + size + '</b>를 만들었습니다.</p>' +
        '<p class="vhint">인쇄 — 용지 <b>Letter</b> · 방향 <b>세로</b> · 배율 <b>100%(실제 크기)</b> · 여백 없음</p>' +
        '<div class="dlg-actions"><button class="primary" data-dlg="pvPdfSave">PDF 저장 / 공유</button>' +
        '<button class="ghost" data-dlg="close">닫기</button></div>');
      if (!(H.isStandaloneApp && H.isStandaloneApp()) && H.pdfSave) {
        try { H.pdfSave(blob, name); } catch (e) { }
      }
    })['catch'](function (err) {
      if (stage.parentNode) stage.parentNode.removeChild(stage);
      PDFBUSY = false;
      H.openDlg('<h3>사진으로 보기 PDF</h3><p>PDF를 만들지 못했습니다 — 인터넷 연결을 확인한 뒤 다시 시도해 주세요.' +
        (err && err.message ? '<br><span style="font-size:12px">(' + esc(err.message) + ')</span>' : '') + '</p>' +
        '<div class="dlg-actions"><button class="ghost" data-dlg="close">닫기</button></div>');
    });
  }

  /* ---------- 이벤트 ---------- */
  function onClick(e) {
    if (!MOUNT || !MOUNT.contains(e.target)) return;
    var b = e.target.closest('[data-pvb]');
    if (!b) return;
    var a = b.getAttribute('data-pvb');
    if (a === 'mark') return;              /* 체크박스는 change 에서 */
    if (a === 'all' || a === 'photos') {
      OPT.photosOnly = (a === 'photos');
      lsWrite(); render(MOUNT);
      return;
    }
    if (a === 'clear') {
      MARKS = {}; lsWrite(); render(MOUNT);
      toast('교구장·순장 표시를 모두 지웠습니다');
      return;
    }
    if (a === 'print') { printSheet(); return; }
    if (a === 'pdf') { makePdf(); return; }
    if (a === 'date') return;
  }
  function onChange(e) {
    var el = e.target;
    if (!el || !el.getAttribute) return;
    var a = el.getAttribute('data-pvb');
    if (a === 'date') {
      OPT.date = el.value || dateISO();
      lsWrite(); render(MOUNT);
      return;
    }
    if (a === 'mark') {
      var k = el.getAttribute('data-pvk'), f = el.getAttribute('data-pvf');
      var m = MARKS[k] || (MARKS[k] = {});
      if (el.checked) m[f] = 1; else delete m[f];
      if (!m.g && !m.s) delete MARKS[k];
      lsWrite();
      return;
    }
  }
  function onDocClick(e) {
    var b = e.target.closest ? e.target.closest('[data-dlg="pvPdfSave"]') : null;
    if (!b) return;
    if (PDFLAST && H && H.pdfSave) { H.pdfSave(PDFLAST.blob, PDFLAST.name); if (H.closeDlg) H.closeDlg(); }
    else toast('먼저 PDF를 만들어 주세요');
  }
  function bind() {
    if (!MOUNT) return;
    if (!BOUND) {
      BOUND = true;
      MOUNT.addEventListener('click', onClick);
      MOUNT.addEventListener('change', onChange);
      document.addEventListener('click', onDocClick, true);
      window.addEventListener('resize', function () { scalePreview(); });
    }
  }

  function initFor(host) {
    H = host || {};
    lsRead();
    dateISO();
  }
  function exportData() { return { v: 1, marks: clone(MARKS) || {}, date: OPT.date, photosOnly: OPT.photosOnly }; }
  function importData(o) {
    if (!o || typeof o !== 'object') return 0;
    var src = o.marks || {};
    var n = 0;
    Object.keys(src).forEach(function (k) {
      if (!src[k] || typeof src[k] !== 'object') return;
      if (MARKS[k]) return;
      MARKS[k] = src[k]; n++;
    });
    if (n) lsWrite();
    return n;
  }
  return {
    init: initFor, render: render, print: printSheet, pdf: makePdf,
    exportData: exportData, importData: importData,
    count: function () { return Object.keys(MARKS).length; }
  };
})();
