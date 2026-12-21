/* 세리토스장로교회 · 전도회 모임 보고서 (1~9전도회)
   — 작성·임시저장·오리지날 양식 인쇄/PDF·Word(.docx)·목사님께 제출
   — 저장된 보고서는 담당자 코드를 서버에서 검증한 경우에만 열람됩니다. */
(function () {
  'use strict';

  var API_URL = 'https://script.google.com/macros/s/AKfycbxE6pjLMwhUt3i8DMXDoBd2DzbKqIhMJMblu3Axg_Yis7NrLdMOfD7wTp28YFh6xCQP/exec';
  var APP_TITLE = '전도회 모임 보고서';
  var CHURCH = '세리토스장로교회';
  var LS_DRAFT = 'cpc_report_draft_g';
  var LS_AUTHOR = 'cpc_report_author';
  var SS_TOKEN = 'cpc_report_admin_token';

  /* 손글씨 사진 자동 기입 */
  var OCR_MAX_SIDE = 1600;
  var OCR_JPEG_QUALITY = 0.82;
  var OCR_TIMEOUT_MS = 90000;
  var OCR_FORM_KEYS = ['month', 'day', 'year', 'chair', 'secretary', 'social', 'prayer', 'preacher',
    'place', 'attendees', 'nextMeeting', 'memberNews', 'plan', 'finance', 'etc'];
  var OCR_DATE_KEYS = { month: 1, day: 1, year: 1 };

  var FIELDS = [
    { k: 'social', label: '사 회', max: 80, ph: '예) 김집사' },
    { k: 'prayer', label: '기 도', max: 80, ph: '예) 이권사' },
    { k: 'preacher', label: '말씀/설교자', max: 120, ph: '예) 요한복음 3:16 / 박목사' },
    { k: 'place', label: '모임장소', max: 160, ph: '예) 교회 소예배실' },
    { k: 'attendees', label: '참석인원', max: 80, ph: '예) 18명 (회원 21명)' },
    { k: 'nextMeeting', label: '다음모임', max: 120, ph: '예) 1월 11일 (주일) 오후 1시' }
  ];

  var BLOCKS = [
    { k: 'memberNews', label: '회원동정', max: 900, rows: 3, ph: '경조사·입원·이사·새가족 등' },
    { k: 'plan', label: '사업계획', max: 1200, rows: 3, ph: '다음 모임 준비, 전도·봉사·친교 계획' },
    { k: 'finance', label: '회계보고', max: 1200, rows: 3, ph: '전월 이월 / 수입 / 지출 / 잔액' },
    { k: 'etc', label: '기타사항', max: 900, rows: 3, ph: '건의·광고·기도제목 등' }
  ];

  var CONTENT_KEYS = FIELDS.map(function (f) { return f.k; })
    .concat(BLOCKS.map(function (b) { return b.k; }));

  var state = {
    view: 'home',
    g: 0,
    filter: 'all',
    items: null,
    total: 0,
    unread: 0,
    loading: false,
    lastFile: null,
    pdfUrl: '',
    previewSize: 0,
    ocrRunning: false,
    pendingOcr: null
  };

  var el = {};
  var $ = function (s, r) { return (r || document).querySelector(s); };

  /* ---------------- 유틸 ---------------- */
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function str(v) { return String(v == null ? '' : v); }
  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function storeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function storeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function storeDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function sessGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function sessSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  function sessDel(k) { try { sessionStorage.removeItem(k); } catch (e) {} }

  var toastTimer = null;
  function toast(msg) {
    var t = el.toast;
    if (!t) return;
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2600);
  }

  function fmtSubmitted(s) {
    var m = str(s).match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
    if (!m) return str(s);
    var d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
    var w = ['일', '월', '화', '수', '목', '금', '토'][d.getDay()];
    var h = d.getHours(), ap = h < 12 ? '오전' : '오후', hh = h % 12; if (hh === 0) hh = 12;
    return (+m[1]) + '.' + m[2] + '.' + m[3] + ' (' + w + ') ' + ap + ' ' + hh + ':' + m[5];
  }

  /* ---------------- 임시저장 ---------------- */
  function draftKey(g) { return LS_DRAFT + g; }
  function readDraft(g) {
    var raw = storeGet(draftKey(g));
    if (!raw) return {};
    try { var d = JSON.parse(raw); return (d && typeof d === 'object') ? d : {}; } catch (e) { return {}; }
  }
  function hasContent(d) {
    if (!d) return false;
    for (var i = 0; i < CONTENT_KEYS.length; i++) {
      if (str(d[CONTENT_KEYS[i]]).trim()) return true;
    }
    return !!(str(d.chair).trim() || str(d.secretary).trim());
  }
  function saveDraft(g, d) {
    if (!hasContent(d)) { storeDel(draftKey(g)); return; }
    storeSet(draftKey(g), JSON.stringify(d));
  }
  function draftGroups() {
    var out = [];
    for (var g = 1; g <= 9; g++) { if (hasContent(readDraft(g))) out.push(g); }
    return out;
  }

  /* ---------------- 라우팅 ---------------- */
  function parseRoute() {
    var q = location.search.replace(/^\?/, '');
    var o = {};
    q.split('&').forEach(function (p) {
      if (!p) return;
      var i = p.indexOf('=');
      var k = i < 0 ? p : p.slice(0, i);
      var v = i < 0 ? '' : decodeURIComponent(p.slice(i + 1));
      o[k] = v;
    });
    if (o.mode === 'admin') return { view: 'admin' };
    var g = parseInt(o.g, 10);
    if (g >= 1 && g <= 9) return { view: 'form', g: g };
    return { view: 'home' };
  }

  function hrefFor(view, g) {
    if (view === 'admin') return location.pathname + '?mode=admin';
    if (view === 'form' && g) return location.pathname + '?g=' + g;
    return location.pathname;
  }

  function navigate(view, g) {
    var url = hrefFor(view, g);
    try {
      history.pushState({ depth: (history.state && history.state.depth ? history.state.depth : 0) + 1 }, '', url);
    } catch (e) { location.href = url; return; }
    var r = parseRoute();
    state.view = r.view;
    state.g = r.g || 0;
    if (state.view === 'admin') state.filter = 'all';
    render();
  }

  function goBack() {
    var depth = (history.state && history.state.depth) || 0;
    if (depth > 0) { history.back(); return; }
    navigate('home');
  }

  function render() {
    if (state.view !== 'form') { state.ocrRunning = false; state.pendingOcr = null; }
    updateHeader();
    var v = el.view;
    if (state.view === 'form' && state.g) v.innerHTML = formHTML(state.g);
    else if (state.view === 'admin') v.innerHTML = adminHTML();
    else v.innerHTML = homeHTML();

    if (state.view === 'form') {
      bindForm(state.g);
      updatePreview();
    } else if (state.view === 'admin') {
      bindAdmin();
    }
    window.scrollTo(0, 0);
  }

  function updateHeader() {
    el.back.disabled = state.view === 'home';
    el.admin.classList.toggle('is-on', state.view === 'admin');
    el.crumb.textContent = state.view === 'form'
      ? (state.g + '전도회 보고서 작성')
      : (state.view === 'admin' ? '담당자 열람' : '');
  }

  /* ---------------- 홈 ---------------- */
  function homeHTML() {
    var drafts = draftGroups();
    var cells = '';
    for (var g = 1; g <= 9; g++) {
      cells += '<button type="button" class="gbtn" data-g="' + g + '">' +
        (drafts.indexOf(g) >= 0 ? '<i class="gdot" title="작성 중"></i>' : '') +
        '<b>' + g + '</b><span>전도회</span></button>';
    }
    return '<section class="card" style="background:transparent;box-shadow:none;padding:0">' +
        '<div class="home-head">' +
          '<h1>어느 전도회 보고서를 쓰시나요?</h1>' +
          '<p>서기님이 소속 전도회를 눌러 들어가 정기모임 보고서를 적으시면<br>목사님께만 전달됩니다.</p>' +
        '</div>' +
        '<div class="grid-nine">' + cells + '</div>' +
        '<p class="home-note">작성 중인 내용은 이 기기에 자동 저장됩니다.<br>' +
          '오리지날 양식 그대로 <b>인쇄 · PDF · Word</b>로 저장할 수 있습니다.</p>' +
      '</section>';
  }

  /* ---------------- 작성 화면 ---------------- */
  function formHTML(g) {
    var d = readDraft(g);
    var now = new Date();
    var month = d.month || (now.getMonth() + 1);
    var day = d.day || now.getDate();
    var year = d.year || now.getFullYear();
    var notice = state.formNotice;

    var pairs = FIELDS.map(function (f) {
      return '<label class="fld"><span>' + esc(f.label) + '</span>' +
        '<input type="text" data-k="' + f.k + '" maxlength="' + f.max + '" value="' + esc(d[f.k] || '') +
        '" placeholder="' + esc(f.ph) + '" autocomplete="off"></label>';
    }).join('');

    var blocks = BLOCKS.map(function (b) {
      return '<label class="fld wide"><span>' + esc(b.label) + '</span>' +
        '<textarea data-k="' + b.k + '" rows="' + b.rows + '" maxlength="' + b.max + '" placeholder="' +
        esc(b.ph) + '">' + esc(d[b.k] || '') + '</textarea></label>';
    }).join('');

    return '<section class="card">' +
        '<div class="form-head"><h2 id="form-title">' + g + '전도회 · ' + month + '월 정기모임 보고서</h2>' +
          '<span class="badge">' + CHURCH + '</span></div>' +
        ocrBoxHTML() +
        (hasContent(d) ? '<div class="draft-note"><span>✍️ 작성 중이던 내용을 불러왔습니다.</span>' +
          '<button type="button" class="link-btn" id="btn-clear">처음부터 쓰기</button></div>' : '') +
        (notice ? '<p class="submit-msg ' + (notice.ok ? 'ok' : '') + '">' + esc(notice.msg) + '</p>' : '') +
        '<div id="form-body">' +
          '<div class="date-row">' +
            '<label><input type="text" data-k="month" inputmode="numeric" maxlength="2" value="' + esc(month) + '" aria-label="월"><span>월</span></label>' +
            '<label><input type="text" data-k="day" inputmode="numeric" maxlength="2" value="' + esc(day) + '" aria-label="일"><span>일</span></label>' +
            '<label><input type="text" data-k="year" inputmode="numeric" maxlength="4" value="' + esc(year) + '" aria-label="년"><span>년</span></label>' +
          '</div>' +
          '<div class="pairs">' + pairs + '</div>' +
          '<div class="blocks">' + blocks + '</div>' +
          '<div class="sec-title">서명</div>' +
          '<div class="sign-row">' +
            '<label class="fld"><span>회장</span><input type="text" data-k="chair" maxlength="30" value="' + esc(d.chair || '') + '" autocomplete="off"></label>' +
            '<label class="fld"><span>서기 (작성자)</span><input type="text" data-k="secretary" maxlength="30" value="' + esc(d.secretary || storeGet(LS_AUTHOR) || '') + '" autocomplete="name"></label>' +
          '</div>' +
        '</div>' +
        '<div class="actions">' +
          '<button type="button" class="btn btn-primary btn-block" id="btn-submit">📨 담당자(목사님)께 제출</button>' +
          '<div class="actions-row three">' +
            '<button type="button" class="btn btn-ghost" id="btn-print">🖨️ 인쇄</button>' +
            '<button type="button" class="btn btn-ghost" id="btn-pdf">📄 PDF 저장</button>' +
            '<button type="button" class="btn btn-ghost" id="btn-docx">📄 Word</button>' +
          '</div>' +
        '</div>' +
        '<p class="rp-foot hint" style="text-align:center;margin:10px 0 0">제출한 보고서는 <b>목사님만</b> 열람하며 다른 회원에게는 보이지 않습니다.</p>' +
        '<p class="submit-msg" id="form-msg" role="status"></p>' +
      '</section>' +

      '<section class="card preview-card">' +
        '<div class="preview-head"><h2>오리지날 양식 미리보기</h2>' +
          '<button type="button" class="btn btn-ghost btn-sm" id="btn-print2">🖨️ 인쇄 · PDF</button></div>' +
        '<div class="paper-wrap" id="paper-wrap"></div>' +
        '<p class="paper-hint">Letter 한 장 · 위 내용을 고치면 바로 반영됩니다.</p>' +
      '</section>';
  }

  function ocrBoxHTML() {
    return '<div class="ocr-box" id="ocr-box">' +
        '<input type="file" id="ocr-file" class="ocr-file" accept="image/*" tabindex="-1" aria-hidden="true">' +
        '<button type="button" class="btn btn-ocr btn-block" id="btn-ocr">📷 손글씨 사진으로 자동 기입</button>' +
        '<div class="ocr-progress" id="ocr-progress" role="status" aria-live="polite" hidden>' +
          '<span class="spinner" aria-hidden="true"></span>' +
          '<span id="ocr-progress-text">손글씨를 읽는 중이에요...</span>' +
        '</div>' +
        '<p class="ocr-hint">보고서에 손으로 적은 종이를 사진으로 찍어 올리면 읽어서 아래 칸에 채워 드려요.<br>' +
          '읽히지 않는 칸은 비워 두니 <b>제출 전에 꼭 확인</b>해 주세요.</p>' +
        '<div class="ocr-choice" id="ocr-choice" hidden>' +
          '<p id="ocr-choice-text"></p>' +
          '<div class="ocr-choice-btns">' +
            '<button type="button" class="btn btn-ghost btn-sm" id="ocr-fill-empty">빈 칸만 채우기</button>' +
            '<button type="button" class="btn btn-primary btn-sm" id="ocr-overwrite">모두 덮어쓰기</button>' +
            '<button type="button" class="link-btn" id="ocr-cancel">취소</button>' +
          '</div>' +
        '</div>' +
        '<p class="submit-msg" id="ocr-msg" role="status"></p>' +
      '</div>';
  }

  function readForm(g) {
    var d = {};
    var form = $('#form-body');
    if (!form) return d;
    var nodes = form.querySelectorAll('[data-k]');
    for (var i = 0; i < nodes.length; i++) {
      d[nodes[i].getAttribute('data-k')] = nodes[i].value.trim();
    }
    d.fellowship = g + '전도회';
    return d;
  }

  var draftTimer = null, previewTimer = null;
  function bindForm(g) {
    var form = $('#form-body');
    if (!form) return;
    form.addEventListener('input', function () {
      clearTimeout(draftTimer);
      draftTimer = setTimeout(function () { saveDraft(g, readForm(g)); }, 400);
      clearTimeout(previewTimer);
      previewTimer = setTimeout(updatePreview, 220);
    });

    var clearBtn = $('#btn-clear');
    if (clearBtn) clearBtn.addEventListener('click', function () {
      if (!confirm('이 전도회의 작성 중인 내용을 모두 지우고 처음부터 쓰시겠습니까?')) return;
      storeDel(draftKey(g));
      state.formNotice = null;
      render();
      toast('처음부터 새로 씁니다.');
    });

    $('#btn-submit').addEventListener('click', function () { submitReport(g); });
    $('#btn-print').addEventListener('click', function () { printData(readForm(g)); });
    $('#btn-print2').addEventListener('click', function () { printData(readForm(g)); });
    var pdfBtn = $('#btn-pdf');
    if (pdfBtn) pdfBtn.addEventListener('click', function () { exportPdf(readForm(g)); });
    $('#btn-docx').addEventListener('click', function () { exportDocx(readForm(g)); });

    var ocrBtn = $('#btn-ocr');
    var ocrFile = $('#ocr-file');
    if (ocrBtn && ocrFile) {
      ocrBtn.addEventListener('click', function () { if (!state.ocrRunning) ocrFile.click(); });
      ocrFile.addEventListener('change', function () {
        var f = ocrFile.files && ocrFile.files[0];
        try { ocrFile.value = ''; } catch (e) {}
        if (f) startOcr(g, f);
      });
    }
    var oe = $('#ocr-fill-empty');
    if (oe) oe.addEventListener('click', function () { resolveOcrChoice('empty'); });
    var ow = $('#ocr-overwrite');
    if (ow) ow.addEventListener('click', function () { resolveOcrChoice('all'); });
    var oc = $('#ocr-cancel');
    if (oc) oc.addEventListener('click', function () { resolveOcrChoice('cancel'); });

    if (state.formNotice) state.formNotice = null;
  }

  /* ---------------- 손글씨 사진 자동 기입 (ocrReport) ---------------- */
  function ocrFieldLabel(k) {
    var fixed = { month: '월', day: '일', year: '년', chair: '회장', secretary: '서기', social: '사회', prayer: '기도' };
    if (fixed[k]) return fixed[k];
    var i;
    for (i = 0; i < FIELDS.length; i++) if (FIELDS[i].k === k) return FIELDS[i].label;
    for (i = 0; i < BLOCKS.length; i++) if (BLOCKS[i].k === k) return BLOCKS[i].label;
    return k;
  }

  function todayDateVal_(k) {
    var d = new Date();
    if (k === 'month') return String(d.getMonth() + 1);
    if (k === 'day') return String(d.getDate());
    if (k === 'year') return String(d.getFullYear());
    return '';
  }

  function ocrMsg(text, ok) {
    var m = $('#ocr-msg');
    if (!m) return;
    m.className = 'submit-msg' + (ok ? ' ok' : '');
    m.textContent = text || '';
  }

  function setOcrBusy(on, text) {
    state.ocrRunning = !!on;
    var btn = $('#btn-ocr'), prog = $('#ocr-progress'), ptxt = $('#ocr-progress-text');
    if (btn) {
      btn.disabled = !!on;
      btn.textContent = on ? '📷 사진을 읽는 중…' : '📷 손글씨 사진으로 자동 기입';
    }
    if (prog) prog.hidden = !on;
    if (on && ptxt && text) ptxt.textContent = text;
  }

  function ocrErrorText(e) {
    var code = (e && e.payload && e.payload.code) || '';
    if (code === 'no_api_key') return '아직 서버에 Gemini API 키가 설정되지 않았어요. 백엔드 업데이트·API 키 설정 후 바로 작동합니다.';
    if (code === 'unknown_action') return '아직 서버에 손글씨 읽기 기능이 반영되지 않았어요. 백엔드 업데이트·API 키 설정 후 바로 작동합니다.';
    if (code === 'bad_api_key') return '서버에 설정된 Gemini API 키가 올바르지 않아요. 담당자에게 알려 주세요.';
    if (code === 'rate_limit') return '지금 사용량이 잠시 몰렸어요. 1~2분 뒤에 다시 시도해 주세요.';
    if (code === 'too_large') return '사진이 너무 커요. 다시 찍거나 크기를 줄여서 올려 주세요.';
    if (code === 'no_image' || code === 'bad_image') return '사진을 읽지 못했어요. 다른 사진으로 다시 시도해 주세요.';
    if (code === 'ocr_failed') return '손글씨를 읽지 못했어요. 밝고 또렷하게 다시 찍어 올려 주세요.';
    if (e && e.name === 'AbortError') return '시간이 오래 걸려 그만두었어요. 잠시 후 다시 시도해 주세요.';
    var msg = (e && e.message) ? String(e.message) : '';
    if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) return '서버에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.';
    return msg || '손글씨를 읽지 못했어요. 잠시 후 다시 시도해 주세요.';
  }

  function fileToDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(String(fr.result || '')); };
      fr.onerror = function () { reject(new Error('사진을 불러오지 못했어요.')); };
      fr.readAsDataURL(file);
    });
  }

  function loadImageEl(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error('이 사진은 열 수 없어요. JPEG 사진으로 다시 올려 주세요.')); };
      img.src = src;
    });
  }

  /* 브라우저 캔버스에서 긴 변 최대 1600px · JPEG 0.82 로 줄여 전송합니다. */
  function resizeImageForOcr(file) {
    return fileToDataUrl(file).then(function (url) {
      return loadImageEl(url).then(function (img) {
        var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
        if (!w || !h) throw new Error('사진 크기를 읽지 못했어요.');
        var sc = Math.min(1, OCR_MAX_SIDE / Math.max(w, h));
        var tw = Math.max(1, Math.round(w * sc)), th = Math.max(1, Math.round(h * sc));
        var c = document.createElement('canvas');
        c.width = tw; c.height = th;
        var ctx = c.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, tw, th);
        ctx.imageSmoothingEnabled = true;
        if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, tw, th);
        var out = c.toDataURL('image/jpeg', OCR_JPEG_QUALITY);
        var b64 = out.slice(out.indexOf(',') + 1);
        if (!b64) throw new Error('사진을 변환하지 못했어요.');
        return { imageBase64: b64, mimeType: 'image/jpeg' };
      });
    });
  }

  function collectOcrFields(raw) {
    var out = {};
    for (var i = 0; i < OCR_FORM_KEYS.length; i++) {
      var k = OCR_FORM_KEYS[i];
      var v = (raw && raw[k] != null) ? String(raw[k]).replace(/\r\n/g, '\n').trim() : '';
      if (OCR_DATE_KEYS[k]) v = v.replace(/[^0-9]/g, '');
      if (v) out[k] = v;
    }
    return out;
  }

  function ocrDone(n) {
    toast('자동 기입 완료 — 제출 전에 내용을 꼭 확인해 주세요!');
    ocrMsg(n + '칸을 채웠어요. 제출 전에 내용을 꼭 확인해 주세요!', true);
  }

  function fillOcr(g, fields, mode) {
    var form = $('#form-body');
    if (!form) return 0;
    var n = 0;
    Object.keys(fields).forEach(function (k) {
      var elx = form.querySelector('[data-k="' + k + '"]');
      if (!elx) return;
      var cur = str(elx.value).trim();
      if (mode === 'empty' && cur) {
        if (!OCR_DATE_KEYS[k]) return;
        if (cur !== todayDateVal_(k)) return; // 손수 고친 날짜는 그대로 둡니다
      }
      if (elx.value === fields[k]) return;
      elx.value = fields[k];
      n++;
      elx.classList.remove('ocr-filled');
      void elx.offsetWidth;
      elx.classList.add('ocr-filled');
    });
    var ti = $('#form-title');
    if (ti && fields.month) ti.textContent = g + '전도회 · ' + fields.month + '월 정기모임 보고서';
    if (n > 0) {
      updatePreview();
      saveDraft(g, readForm(g));
    }
    return n;
  }

  function applyOcrFields(g, raw) {
    var fields = collectOcrFields(raw);
    var keys = Object.keys(fields);
    if (!keys.length) {
      ocrMsg('사진에서 읽을 수 있는 내용을 찾지 못했어요. 밝고 또렷하게 다시 찍어 주세요.');
      return;
    }
    var form = $('#form-body');
    if (!form) return;
    var conflicts = [];
    keys.forEach(function (k) {
      var elx = form.querySelector('[data-k="' + k + '"]');
      if (!elx) return;
      var cur = str(elx.value).trim();
      if (!cur || cur === fields[k]) return;
      if (OCR_DATE_KEYS[k] && cur === todayDateVal_(k)) return; // 아직 손대지 않은 오늘 날짜 기본값
      conflicts.push(k);
    });
    if (conflicts.length) {
      state.pendingOcr = { g: g, fields: fields };
      var box = $('#ocr-choice'), txt = $('#ocr-choice-text');
      if (txt) {
        var names = conflicts.slice(0, 4).map(ocrFieldLabel).join(', ') + (conflicts.length > 4 ? ' 등' : '');
        txt.textContent = '이미 적혀 있는 ' + conflicts.length + '칸(' + names + ')이 있어요. 빈 칸만 채울까요, 모두 새 내용으로 바꿀까요?';
      }
      if (box) box.hidden = false;
      ocrMsg('');
      return;
    }
    var n = fillOcr(g, fields, 'all');
    if (n > 0) ocrDone(n);
    else ocrMsg('이미 같은 내용이 들어 있어요.', true);
  }

  function resolveOcrChoice(mode) {
    var pend = state.pendingOcr;
    state.pendingOcr = null;
    var box = $('#ocr-choice');
    if (box) box.hidden = true;
    if (!pend) return;
    if (mode === 'cancel') { ocrMsg('자동 기입을 취소했어요.'); return; }
    if (state.view !== 'form' || state.g !== pend.g) return;
    var n = fillOcr(pend.g, pend.fields, mode);
    if (n > 0) ocrDone(n);
    else ocrMsg(mode === 'empty' ? '채울 빈 칸이 없어요.' : '바꿀 내용이 없어요.', true);
  }

  function startOcr(g, file) {
    if (state.ocrRunning) return;
    if (!file || !/^image\//i.test(file.type || '')) {
      ocrMsg('사진 파일만 올릴 수 있어요.');
      return;
    }
    ocrMsg('');
    state.pendingOcr = null;
    var box = $('#ocr-choice');
    if (box) box.hidden = true;
    setOcrBusy(true, '사진을 준비하는 중이에요...');
    resizeImageForOcr(file).then(function (img) {
      if (state.view !== 'form' || state.g !== g) { state.ocrRunning = false; return null; }
      setOcrBusy(true, '손글씨를 읽는 중이에요...');
      return api({ action: 'ocrReport', imageBase64: img.imageBase64, mimeType: img.mimeType }, OCR_TIMEOUT_MS);
    }).then(function (o) {
      var same = (state.view === 'form' && state.g === g);
      if (same) setOcrBusy(false); else state.ocrRunning = false;
      if (!same || !o) return;
      applyOcrFields(g, (o && o.fields) || {});
    }).catch(function (e) {
      var same = (state.view === 'form' && state.g === g);
      if (same) setOcrBusy(false); else state.ocrRunning = false;
      if (!same) return;
      ocrMsg(ocrErrorText(e));
    });
  }

  /* ---------------- 오리지날 양식 (화면·인쇄 공용) ---------------- */
  function orgShort(v) {
    var s = str(v).trim();
    if (!s) return state.g ? (state.g + '') : '';
    return s.replace(/\s*전도회\s*$/, '') || s;
  }
  function rpBlank(val, w) {
    var v = str(val).trim();
    if (v) return '<span class="rp-vfill" style="min-width:' + w + 'px">' + esc(v) + '</span>';
    return '<span class="rp-blank" style="min-width:' + w + 'px"></span>';
  }

  function buildReportHtml(d) {
    d = d || {};
    var cell = function (v) {
      var s = str(v);
      return s ? esc(s).replace(/\r?\n/g, '<br>') : '';
    };
    var rows =
      '<tr><th>사 회</th><td>' + cell(d.social) + '</td><th>기 도</th><td>' + cell(d.prayer) + '</td></tr>' +
      '<tr><th>말씀/설교자</th><td>' + cell(d.preacher) + '</td><th>모임장소</th><td>' + cell(d.place) + '</td></tr>' +
      '<tr><th>참석인원</th><td>' + cell(d.attendees) + '</td><th>다음모임</th><td>' + cell(d.nextMeeting) + '</td></tr>' +
      '<tr><th>회원동정</th><td colspan="3" class="tall">' + cell(d.memberNews) + '</td></tr>';

    return '<div class="rp-head"><h1>' + rpBlank(orgShort(d.fellowship), 84) + ' 전도회 ' +
        rpBlank(d.month, 84) + ' 월 정기모임 보고서</h1></div>' +
      '<div class="rp-sub">' +
        '<div>' + rpBlank(d.month, 46) + '월 ' + rpBlank(d.day, 46) + '일 ' + rpBlank(d.year, 74) + '년</div>' +
        '<div class="rp-church">' + CHURCH + '</div>' +
      '</div>' +
      '<table class="rp-table"><tbody>' + rows + '</tbody></table>' +
      '<div class="rp-box">' +
        '<div class="rp-sec"><b>사업계획:</b><div>' + cell(d.plan) + '</div></div>' +
        '<div class="rp-sec"><b>회계보고:</b><div>' + cell(d.finance) + '</div></div>' +
        '<div class="rp-sec"><b>기타사항:</b><div>' + cell(d.etc) + '</div></div>' +
      '</div>' +
      '<div class="rp-sign">' +
        '<div>회장: <span class="rp-signline">' + esc(d.chair || '') + '</span></div>' +
        '<div>서기: <span class="rp-signline">' + esc(d.secretary || '') + '</span></div>' +
      '</div>' +
      '<div class="rp-logo"><img src="cpc-logo.jpeg" alt="' + CHURCH + '"></div>';
  }

  function fitPaper(host) {
    var paper = host.querySelector('.rp-paper');
    var box = paper && paper.querySelector('.rp-box');
    if (!box) return;
    var size = 13, guard = 0;
    function secOverflow(sec) {
      var body = sec.querySelector('div');
      if (!body || !body.textContent.replace(/\s+/g, '')) return false;
      var range = document.createRange();
      range.selectNodeContents(body);
      var rects = range.getClientRects();
      if (!rects.length) return false;
      var limit = sec.getBoundingClientRect().bottom;
      return rects[rects.length - 1].bottom > limit + 0.5;
    }
    box.style.fontSize = size + 'px';
    while (guard < 40) {
      var over = false;
      var secs = box.querySelectorAll('.rp-sec');
      for (var i = 0; i < secs.length; i++) { if (secOverflow(secs[i])) { over = true; break; } }
      if (!over || size <= 9.5) break;
      size -= 0.5;
      box.style.fontSize = size + 'px';
      guard++;
    }
  }

  function updatePreview() {
    var wrap = $('#paper-wrap');
    if (!wrap) return;
    var d = readForm(state.g);
    wrap.innerHTML = '<div class="rp-paper">' + buildReportHtml(d) + '</div>';
    var paper = wrap.querySelector('.rp-paper');
    var w = wrap.clientWidth || 320;
    var scale = w / 816;
    paper.style.transform = 'scale(' + scale + ')';
    wrap.style.height = Math.round(1056 * scale) + 'px';
    fitPaper(wrap);
  }

  /* ---------------- 인쇄 · PDF ---------------- */
  function isStandaloneApp() {
    try {
      if (window.navigator && window.navigator.standalone === true) return true;
      if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) return true;
      var ua = navigator.userAgent || '';
      if (/KAKAOTALK|NAVER|FBAN|FBAV|Instagram|Line\//i.test(ua)) return true;
    } catch (e) {}
    return false;
  }

  function buildPrintHost(d) {
    var host = el.printRoot;
    host.innerHTML = '<div class="rp-paper">' + buildReportHtml(d) + '</div>';
    host.classList.add('is-stage');
    fitPaper(host);
    return host;
  }

  function printData(d) {
    var host = buildPrintHost(d);
    var done = false;
    function cleanup() {
      if (done) return;
      done = true;
      window.removeEventListener('afterprint', cleanup);
      setTimeout(function () {
        host.classList.remove('is-stage');
        host.innerHTML = '';
        document.body.classList.remove('is-report-printing');
      }, 300);
    }
    window.addEventListener('afterprint', cleanup);
    document.body.classList.add('is-report-printing');
    setTimeout(function () {
      try { window.print(); } catch (e) {
        cleanup();
        if (isStandaloneApp()) exportPdf(d);
        else toast('인쇄 창을 열지 못했습니다.');
        return;
      }
      // 홈 화면 앱처럼 인쇄 창이 뜨지 않는 경우를 대비한 안내
      setTimeout(function () {
        if (done) return;
        if (isStandaloneApp()) { cleanup(); exportPdf(d); }
      }, 1200);
    }, 60);
    setTimeout(cleanup, 60000);
  }

  var PDF_LIBS = {};
  function loadScript(key, url) {
    if (PDF_LIBS[key]) return PDF_LIBS[key];
    PDF_LIBS[key] = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = url; s.async = true;
      s.onload = function () { resolve(true); };
      s.onerror = function () { delete PDF_LIBS[key]; reject(new Error('PDF 도구를 불러오지 못했습니다.')); };
      document.head.appendChild(s);
    });
    return PDF_LIBS[key];
  }
  function ensurePdfLibs() {
    var jobs = [];
    if (!window.html2canvas) jobs.push(loadScript('h2c', '../teaching/vendor/html2canvas.min.js?v=1.4.1'));
    if (!(window.jspdf && window.jspdf.jsPDF)) jobs.push(loadScript('jspdf', '../teaching/vendor/jspdf.umd.min.js?v=2.5.2'));
    return Promise.all(jobs).then(function () {
      if (!window.html2canvas || !(window.jspdf && window.jspdf.jsPDF)) throw new Error('PDF 도구를 불러오지 못했습니다.');
    });
  }

  function pdfName(d) {
    var mm = str(d.month).trim();
    mm = mm ? ('0' + mm).slice(-2) : '';
    return orgShort(d.fellowship) + '전도회_' + str(d.year) + mm + '_정기모임_보고서.pdf';
  }

  function exportPdf(d) {
    var host = buildPrintHost(d);
    toast('PDF를 만드는 중…');
    ensurePdfLibs().then(function () {
      var paper = host.querySelector('.rp-paper');
      return window.html2canvas(paper, {
        scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false,
        width: 816, height: 1056, windowWidth: 1024, windowHeight: 1300,
        scrollX: 0, scrollY: 0
      });
    }).then(function (canvas) {
      var JsPDF = window.jspdf.jsPDF;
      var pdf = new JsPDF({ unit: 'mm', format: 'letter', orientation: 'portrait', compress: true });
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, 215.9, 279.4, 'rep', 'FAST');
      var blob = pdf.output('blob');
      saveBlob(blob, pdfName(d), 'application/pdf');
      toast('PDF가 준비되었습니다.');
    }).catch(function (e) {
      toast((e && e.message) || 'PDF를 만들지 못했습니다.');
    }).then(function () {
      host.classList.remove('is-stage');
      host.innerHTML = '';
    });
  }

  function saveBlob(blob, name, mime) {
    try {
      var file = new File([blob], name, { type: mime });
      if (navigator.canShare && navigator.canShare({ files: [file] }) && isStandaloneApp()) {
        navigator.share({ files: [file], title: name }).catch(function () { downloadBlob(blob, name); });
        return;
      }
    } catch (e) {}
    downloadBlob(blob, name);
  }

  function downloadBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 4000);
  }

  /* ---------------- Word(.docx) ---------------- */
  var CRC_TABLE = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function utf8(s) { return new TextEncoder().encode(s); }
  function concatU8(arrs) {
    var total = 0, i;
    for (i = 0; i < arrs.length; i++) total += arrs[i].length;
    var out = new Uint8Array(total), off = 0;
    for (i = 0; i < arrs.length; i++) { out.set(arrs[i], off); off += arrs[i].length; }
    return out;
  }

  function buildZip(files) {
    var d = new Date();
    var time = ((d.getHours() & 31) << 11) | ((d.getMinutes() & 63) << 5) | (Math.floor(d.getSeconds() / 2) & 31);
    var date = (((d.getFullYear() - 1980) & 127) << 9) | (((d.getMonth() + 1) & 15) << 5) | (d.getDate() & 31);
    var chunks = [], central = [], offset = 0;

    files.forEach(function (f) {
      var name = utf8(f.name);
      var data = f.data instanceof Uint8Array ? f.data : utf8(String(f.data));
      var crc = crc32(data);
      var local = new Uint8Array(30 + name.length);
      var lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, time, true);
      lv.setUint16(12, date, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, name.length, true);
      lv.setUint16(28, 0, true);
      local.set(name, 30);
      chunks.push(local, data);

      var cd = new Uint8Array(46 + name.length);
      var cv = new DataView(cd.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, time, true);
      cv.setUint16(14, date, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, name.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      cd.set(name, 46);
      central.push(cd);
      offset += local.length + data.length;
    });

    var cdBytes = concatU8(central);
    var end = new Uint8Array(22);
    var ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, cdBytes.length, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);
    return concatU8(chunks.concat([cdBytes, end]));
  }

  function xmlEsc(s) {
    return str(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c];
    });
  }

  function docxRun(text, opts) {
    opts = opts || {};
    var sz = Math.round((opts.pt || 13) * 2);
    var font = opts.font || '맑은 고딕';
    var color = opts.color ? '<w:color w:val="' + opts.color + '"/>' : '';
    var bold = opts.bold ? '<w:b/><w:bCs/>' : '';
    var u = opts.underline ? '<w:u w:val="single"/>' : '';
    var lines = str(text).split(/\r?\n/);
    var inner = lines.map(function (ln, idx) {
      return (idx ? '<w:br/>' : '') + '<w:t xml:space="preserve">' + xmlEsc(ln) + '</w:t>';
    }).join('');
    return '<w:r><w:rPr><w:rFonts w:ascii="' + font + '" w:eastAsia="' + font + '" w:hAnsi="' + font + '"/>' +
      bold + u + color + '<w:sz w:val="' + sz + '"/><w:szCs w:val="' + sz + '"/></w:rPr>' + inner + '</w:r>';
  }

  function dxP(text, o) {
    o = o || {};
    var sp = '<w:spacing w:before="' + (o.before || 0) + '" w:after="' + (o.after || 0) + '"' +
      (o.line ? ' w:line="' + o.line + '" w:lineRule="auto"' : '') + '/>';
    var jc = o.align ? '<w:jc w:val="' + o.align + '"/>' : '';
    return '<w:p><w:pPr>' + sp + jc + '</w:pPr>' + docxRun(text, o) + '</w:p>';
  }

  function dxTable(rows, opts) {
    opts = opts || {};
    var widths = opts.widths || [];
    var total = widths.reduce(function (a, b) { return a + b; }, 0) || 9660;
    var grid = widths.map(function (w) { return '<w:gridCol w:w="' + w + '"/>'; }).join('');
    var bs = '<w:tblBorders>' +
        '<w:top w:val="single" w:sz="14" w:space="0" w:color="111111"/>' +
        '<w:left w:val="single" w:sz="14" w:space="0" w:color="111111"/>' +
        '<w:bottom w:val="single" w:sz="14" w:space="0" w:color="111111"/>' +
        '<w:right w:val="single" w:sz="14" w:space="0" w:color="111111"/>' +
        '<w:insideH w:val="single" w:sz="6" w:space="0" w:color="333333"/>' +
        '<w:insideV w:val="single" w:sz="6" w:space="0" w:color="333333"/>' +
      '</w:tblBorders>';
    var trs = rows.map(function (row) {
      var ci = 0;
      var cells = row.map(function (c) {
        var cell = (typeof c === 'string' || typeof c === 'number') ? { t: str(c) } : (c || {});
        var span = cell.span || 1;
        var w = 0;
        for (var k = 0; k < span; k++) w += widths[ci + k] || Math.floor(total / row.length);
        ci += span;
        var spanXml = span > 1 ? '<w:gridSpan w:val="' + span + '"/>' : '';
        return '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' + spanXml +
          '<w:vAlign w:val="' + (cell.valign || 'center') + '"/>' +
          '<w:tcMar><w:top w:w="60" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/>' +
          '<w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tcMar></w:tcPr>' +
          dxP(cell.t || '', { pt: cell.pt || 10.5, bold: cell.bold, align: cell.align || 'center', line: 240 }) +
          '</w:tc>';
      }).join('');
      return '<w:tr><w:trPr><w:trHeight w:val="' + (opts.rowH || 400) + '" w:hRule="atLeast"/></w:trPr>' + cells + '</w:tr>';
    }).join('');
    return '<w:tbl><w:tblPr><w:tblW w:w="' + total + '" w:type="dxa"/><w:jc w:val="center"/>' + bs +
      '</w:tblPr><w:tblGrid>' + grid + '</w:tblGrid>' + trs + '</w:tbl>';
  }

  function docxImage(rId, cx, cy, name) {
    return '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">' +
      '<wp:extent cx="' + cx + '" cy="' + cy + '"/>' +
      '<wp:docPr id="1" name="' + xmlEsc(name) + '"/>' +
      '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">' +
        '<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
          '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
            '<pic:nvPicPr><pic:cNvPr id="0" name="' + xmlEsc(name) + '"/><pic:cNvPicPr/></pic:nvPicPr>' +
            '<pic:blipFill><a:blip r:embed="' + rId + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>' +
            '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm>' +
              '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>' +
          '</pic:pic>' +
        '</a:graphicData>' +
      '</a:graphic>' +
    '</wp:inline></w:drawing></w:r>';
  }

  function docxBody(d, withLogo) {
    var w4 = [1500, 3330, 1500, 3330];
    var inner = [
      [{ t: '사 회', bold: true }, { t: d.social }, { t: '기 도', bold: true }, { t: d.prayer }],
      [{ t: '말씀/설교자', bold: true }, { t: d.preacher }, { t: '모임장소', bold: true }, { t: d.place }],
      [{ t: '참석인원', bold: true }, { t: d.attendees }, { t: '다음모임', bold: true }, { t: d.nextMeeting }],
      [{ t: '회원동정', bold: true }, { t: d.memberNews, span: 3, align: 'left', valign: 'top' }]
    ];
    var box = '<w:tbl><w:tblPr><w:tblW w:w="9660" w:type="dxa"/>' +
      '<w:tblBorders><w:top w:val="single" w:sz="14" w:space="0" w:color="111111"/>' +
      '<w:left w:val="single" w:sz="14" w:space="0" w:color="111111"/>' +
      '<w:bottom w:val="single" w:sz="14" w:space="0" w:color="111111"/>' +
      '<w:right w:val="single" w:sz="14" w:space="0" w:color="111111"/></w:tblBorders></w:tblPr>' +
      '<w:tblGrid><w:gridCol w:w="9660"/></w:tblGrid><w:tr><w:trPr><w:trHeight w:val="6600" w:hRule="atLeast"/></w:trPr>' +
      '<w:tc><w:tcPr><w:tcW w:w="9660" w:type="dxa"/><w:vAlign w:val="top"/>' +
      '<w:tcMar><w:top w:w="140" w:type="dxa"/><w:left w:w="160" w:type="dxa"/><w:right w:w="160" w:type="dxa"/></w:tcMar></w:tcPr>' +
        dxP('사업계획:', { pt: 11, bold: true, after: 60, align: 'left' }) + dxP(d.plan, { pt: 10.5, after: 560, align: 'left' }) +
        dxP('회계보고:', { pt: 11, bold: true, after: 60, align: 'left' }) + dxP(d.finance, { pt: 10.5, after: 560, align: 'left' }) +
        dxP('기타사항:', { pt: 11, bold: true, after: 60, align: 'left' }) + dxP(d.etc, { pt: 10.5, after: 60, align: 'left' }) +
      '</w:tc></w:tr></w:tbl>';

    var logoP = withLogo
      ? '<w:p><w:pPr><w:jc w:val="right"/><w:spacing w:before="240" w:after="0"/></w:pPr>' +
        docxImage('rId1', 1180000, 380000, 'cpc-logo') + '</w:p>'
      : '';

    return '<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="120" w:after="120"/></w:pPr>' +
        docxRun('     ', { pt: 18 }) +
        docxRun(orgShort(d.fellowship), { pt: 18, bold: true, underline: true }) +
        docxRun(' 전도회 ', { pt: 18, bold: true }) +
        docxRun(str(d.month), { pt: 18, bold: true, underline: true }) +
        docxRun(' 월 정기모임 보고서', { pt: 18, bold: true }) +
      '</w:p>' +
      dxP(str(d.month) + '월     ' + str(d.day) + '일       ' + str(d.year) + '년', { pt: 10.5, align: 'left', after: 0 }) +
      dxP(CHURCH, { pt: 10.5, align: 'right', after: 60 }) +
      dxTable(inner, { widths: w4, rowH: 460 }) +
      box +
      dxP('', { pt: 10, after: 120 }) +
      dxP('회장: ' + str(d.chair) + '                    ', { pt: 11, align: 'right', after: 60 }) +
      dxP('서기: ' + str(d.secretary) + '                    ', { pt: 11, align: 'right', after: 60 }) +
      logoP +
      '<w:sectPr><w:pgSz w:w="12240" w:h="15840"/>' +
      '<w:pgMar w:top="1000" w:right="1100" w:bottom="900" w:left="1100"/></w:sectPr>';
  }

  function loadLogoBytes() {
    return fetch('cpc-logo.jpeg', { cache: 'force-cache' })
      .then(function (r) { if (!r.ok) throw new Error('logo'); return r.arrayBuffer(); })
      .then(function (b) { return new Uint8Array(b); })
      .catch(function () { return null; });
  }

  function docxName(d) {
    var mm = str(d.month).trim();
    mm = mm ? ('0' + mm).slice(-2) : '';
    return orgShort(d.fellowship) + '전도회_' + str(d.year) + mm + '_정기모임_보고서.docx';
  }

  function exportDocx(d) {
    if (!str(d.month) || !str(d.year)) {
      toast('월·일·년을 먼저 적어 주세요.');
      return;
    }
    loadLogoBytes().then(function (logo) {
      var withLogo = !!logo;
      var contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        (withLogo ? '<Default Extension="jpeg" ContentType="image/jpeg"/>' : '') +
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
        '</Types>';
      var rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
        '</Relationships>';
      var docRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        (withLogo ? '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo.jpeg"/>' : '') +
        '</Relationships>';
      var doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
        'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" ' +
        'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" ' +
        'xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
        '<w:body>' + docxBody(d, withLogo) + '</w:body></w:document>';

      var files = [
        { name: '[Content_Types].xml', data: contentTypes },
        { name: '_rels/.rels', data: rootRels },
        { name: 'word/_rels/document.xml.rels', data: docRels },
        { name: 'word/document.xml', data: doc }
      ];
      if (withLogo) files.push({ name: 'word/media/logo.jpeg', data: logo });

      var blob = new Blob([buildZip(files)], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
      saveBlob(blob, docxName(d), 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      toast('Word 파일이 준비되었습니다.');
    }).catch(function () {
      toast('Word 파일을 만들지 못했습니다.');
    });
  }

  /* ---------------- 제출 ---------------- */
  function api(payload, timeoutMs) {
    if (!API_URL || API_URL.indexOf('__API_URL__') === 0) {
      return Promise.reject(new Error('서버 주소가 아직 연결되지 않았습니다.'));
    }
    var ctrl = ('AbortController' in window) ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, timeoutMs || 30000);
    var opts = {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      redirect: 'follow'
    };
    if (ctrl) opts.signal = ctrl.signal;
    return fetch(API_URL, opts).then(function (r) {
      return r.text();
    }).then(function (txt) {
      clearTimeout(timer);
      var o;
      try { o = JSON.parse(txt); } catch (e) { throw new Error('서버 응답을 읽지 못했습니다.'); }
      if (o && o.ok === false) {
        var err = new Error(o.message || '요청을 처리하지 못했습니다.');
        err.payload = o;
        throw err;
      }
      return o;
    }, function (e) {
      clearTimeout(timer);
      throw e;
    });
  }

  function submitReport(g) {
    var d = readForm(g);
    var month = parseInt(d.month, 10), day = parseInt(d.day, 10), year = parseInt(d.year, 10);
    var msg = $('#form-msg');
    function fail(t) { if (msg) { msg.className = 'submit-msg'; msg.textContent = t; } toast(t); }
    if (!(month >= 1 && month <= 12)) return fail('월을 1~12 사이 숫자로 적어 주세요.');
    if (!(day >= 1 && day <= 31)) return fail('일을 1~31 사이 숫자로 적어 주세요.');
    if (!(year >= 1900 && year <= 2100)) return fail('연도를 네 자리로 적어 주세요.');
    var filled = CONTENT_KEYS.filter(function (k) { return str(d[k]).trim(); });
    if (!filled.length) return fail('보고서 내용을 한 칸 이상 적어 주세요.');

    var btn = $('#btn-submit');
    btn.disabled = true;
    var label = btn.textContent;
    btn.textContent = '보내는 중…';
    if (str(d.secretary).trim()) storeSet(LS_AUTHOR, str(d.secretary).trim());

    api({ action: 'submit', g: g, data: d }).then(function (o) {
      storeDel(draftKey(g));
      state.formNotice = { ok: true, msg: '✅ ' + g + '전도회 ' + month + '월 보고서를 목사님께 전했습니다.' };
      render();
      toast('보고서를 목사님께 전했습니다.');
      setTimeout(function () {
        var m = $('#form-msg');
        if (m) { m.className = 'submit-msg ok'; m.textContent = '제출되었습니다. 감사합니다.'; }
      }, 0);
    }).catch(function (e) {
      btn.disabled = false;
      btn.textContent = label;
      fail((e && e.message) ? ('제출하지 못했습니다 — ' + e.message) : '제출하지 못했습니다. 잠시 후 다시 시도해 주세요.');
    });
  }

  /* ---------------- 담당자 열람 ---------------- */
  function adminHTML() {
    var token = sessGet(SS_TOKEN);
    if (!token) {
      return '<section class="card lock-card">' +
          '<div class="lock-icon">🔒</div>' +
          '<h2>담당자 열람</h2>' +
          '<p class="hint">제출된 보고서는 담당자 코드를 아는 분만 볼 수 있습니다.<br>' +
            '코드는 앱에 저장되어 있지 않으며 서버에서 확인합니다.</p>' +
          '<form class="lock-form" id="lock-form" autocomplete="off">' +
            '<input class="pass-input" id="pass-input" type="password" name="cpc-report-code" ' +
              'inputmode="text" autocapitalize="none" autocorrect="off" spellcheck="false" ' +
              'autocomplete="off" maxlength="24" placeholder="담당자 코드" enterkeyhint="go">' +
            '<button type="submit" class="btn btn-primary btn-block" id="lock-btn">열기</button>' +
          '</form>' +
          '<p class="submit-msg" id="lock-msg" role="alert"></p>' +
        '</section>';
    }
    return adminListHTML();
  }

  function adminListHTML() {
    var items = state.items || [];
    var shown = state.filter === 'all' ? items : items.filter(function (x) { return String(x.g) === String(state.filter); });
    var chips = '<button type="button" class="filter' + (state.filter === 'all' ? ' is-on' : '') + '" data-filter="all">전체</button>';
    for (var g = 1; g <= 9; g++) {
      chips += '<button type="button" class="filter' + (String(state.filter) === String(g) ? ' is-on' : '') +
        '" data-filter="' + g + '">' + g + '전도회</button>';
    }

    var pending = state.loading || state.items === null;
    var body;
    if (pending) {
      body = '<div class="empty"><b>불러오는 중…</b></div>';
    } else if (!shown.length) {
      body = '<div class="empty"><b>제출된 보고서가 없습니다</b>' +
        (state.filter === 'all' ? '전도회에서 제출한 보고서가 이곳에 쌓입니다.' : state.filter + '전도회 보고서가 아직 없습니다.') + '</div>';
    } else {
      body = shown.map(reportCard).join('');
    }

    return '<section class="card" style="background:transparent;box-shadow:none;padding:0">' +
        '<div class="admin-bar">' +
          '<div class="grow"><h2 style="margin:0;font-size:17px">제출된 보고서</h2></div>' +
          '<button type="button" class="btn btn-ghost btn-sm" id="btn-refresh">🔄 새로고침</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" id="btn-lock">🔒 다시 잠그기</button>' +
        '</div>' +
        '<div class="summary">' +
          '<span class="sum-chip">전체 <b>' + (pending ? '–' : state.total) + '</b>건</span>' +
          '<span class="sum-chip">미열람 <b>' + (pending ? '–' : state.unread) + '</b>건</span>' +
        '</div>' +
        '<div class="filters">' + chips + '</div>' +
        '<div id="admin-body">' + body + '</div>' +
        '<p class="hint" style="text-align:center;margin-top:14px">이 화면은 담당자 코드로 열린 상태입니다. 다 보셨으면 <b>다시 잠그기</b>를 눌러 주세요.</p>' +
      '</section>';
  }

  function rpValue(v) {
    var s = str(v);
    return s ? esc(s).replace(/\n/g, '<br>') : '<span class="rp-empty">—</span>';
  }

  function docSummaryHTML(d) {
    var row = function (a, b) {
      return '<div class="rp-tr">' +
        '<div class="rp-k">' + esc(a[1]) + '</div><div class="rp-v">' + rpValue(d[a[0]]) + '</div>' +
        '<div class="rp-k">' + esc(b[1]) + '</div><div class="rp-v">' + rpValue(d[b[0]]) + '</div></div>';
    };
    var tbl = '<div class="rp-tbl">' +
      row(['social', '사회'], ['prayer', '기도']) +
      row(['preacher', '말씀/설교자'], ['place', '모임장소']) +
      row(['attendees', '참석인원'], ['nextMeeting', '다음모임']) +
      '<div class="rp-tr rp-tr-wide"><div class="rp-k">회원동정</div><div class="rp-v">' + rpValue(d.memberNews) + '</div></div>' +
      '</div>';
    var blocks = BLOCKS.filter(function (b) { return b.k !== 'memberNews'; }).map(function (b) {
      return '<div class="rp-b"><h4>' + esc(b.label) + '</h4><p>' + rpValue(d[b.k]) + '</p></div>';
    }).join('');
    var when = [d.month ? d.month + '월' : '', d.day ? d.day + '일' : '', d.year ? d.year + '년' : ''].filter(Boolean).join(' ');
    return '<h3 class="rp-doc-title"><b>' + esc(d.fellowship || '') + '</b> ' +
        (d.month ? esc(d.month) + '월 ' : '') + '정기모임 보고서</h3>' +
      '<p class="rp-doc-sub"><span>' + esc(when || '날짜 미기재') + '</span><span>' + CHURCH + '</span></p>' +
      tbl + '<div class="rp-blocks">' + blocks + '</div>' +
      '<div class="rp-signs"><span>회장: ' + esc(d.chair || '—') + '</span><span>서기: ' + esc(d.secretary || '—') + '</span></div>';
  }

  function reportCard(it) {
    var d = it.data || {};
    return '<article class="report-card' + (it.is_read ? '' : ' is-unread') + '" data-id="' + esc(it.id) + '">' +
        '<div class="rc-head">' +
          '<strong>' + esc(d.fellowship || (it.g + '전도회')) + '</strong>' +
          '<span>· ' + esc(fmtSubmitted(it.submittedAt)) + '</span>' +
          (str(d.secretary).trim() ? '<span>· 서기 ' + esc(str(d.secretary).trim()) + '</span>' : '') +
          (str(d.chair).trim() ? '<span>· 회장 ' + esc(str(d.chair).trim()) + '</span>' : '') +
          (it.is_read ? '<span class="badge ok">열람</span>' : '<span class="badge new">새 보고서</span>') +
        '</div>' +
        docSummaryHTML(d) +
        '<div class="rc-actions">' +
          '<button type="button" class="btn btn-ghost btn-sm" data-act="print" data-id="' + esc(it.id) + '">🖨️ 인쇄</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-act="pdf" data-id="' + esc(it.id) + '">📄 PDF</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-act="docx" data-id="' + esc(it.id) + '">📄 Word</button>' +
          (it.is_read ? '' : '<button type="button" class="btn btn-ghost btn-sm" data-act="read" data-id="' + esc(it.id) + '">열람 확인</button>') +
          '<button type="button" class="btn btn-danger btn-sm" data-act="del" data-id="' + esc(it.id) + '">삭제</button>' +
        '</div>' +
      '</article>';
  }

  function bindAdmin() {
    var form = $('#lock-form');
    if (form) {
      form.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var input = $('#pass-input');
        var code = input.value.trim();
        var msg = $('#lock-msg');
        if (!code) { msg.textContent = '담당자 코드를 입력해 주세요.'; return; }
        var btn = $('#lock-btn');
        btn.disabled = true; btn.textContent = '확인 중…';
        state.loading = true;
        api({ action: 'list', token: code }).then(function (o) {
          sessSet(SS_TOKEN, code);
          state.items = o.items || [];
          state.total = o.total || state.items.length;
          state.unread = o.unread || 0;
          state.loading = false;
          state.filter = 'all';
          render();
        }).catch(function (e) {
          btn.disabled = false; btn.textContent = '열기';
          state.loading = false;
          msg.textContent = (e && e.payload && e.payload.code === 'auth')
            ? '담당자 코드가 맞지 않습니다.'
            : ((e && e.message) || '목록을 불러오지 못했습니다.');
        });
      });
      return;
    }

    var refresh = $('#btn-refresh');
    if (refresh) refresh.addEventListener('click', function () { loadList(true); });
    var lock = $('#btn-lock');
    if (lock) lock.addEventListener('click', function () {
      sessDel(SS_TOKEN);
      state.items = null; state.total = 0; state.unread = 0; state.filter = 'all';
      render();
      toast('다시 잠갔습니다.');
    });

    var body = $('#admin-body');
    if (body) {
      body.addEventListener('click', function (ev) {
        var b = ev.target.closest('button[data-act]');
        if (!b) return;
        var id = b.getAttribute('data-id');
        var act = b.getAttribute('data-act');
        var it = (state.items || []).filter(function (x) { return x.id === id; })[0];
        if (!it) return;
        if (act === 'print') printData(it.data);
        else if (act === 'pdf') exportPdf(it.data);
        else if (act === 'docx') exportDocx(it.data);
        else if (act === 'read') markRead(id);
        else if (act === 'del') deleteReport(id, it);
      });
    }
  }

  function loadList(silent) {
    var token = sessGet(SS_TOKEN);
    if (!token) return;
    if (!silent) state.loading = true;
    if (!silent) paintAdminBody();
    api({ action: 'list', token: token }).then(function (o) {
      state.items = o.items || [];
      state.total = o.total || state.items.length;
      state.unread = o.unread || 0;
      state.loading = false;
      render();
      if (silent) toast('새로 불러왔습니다.');
    }).catch(function (e) {
      state.loading = false;
      if (e && e.payload && e.payload.code === 'auth') {
        sessDel(SS_TOKEN); render(); toast('담당자 코드가 만료되었습니다. 다시 열어 주세요.');
      } else {
        render();
        toast('목록을 불러오지 못했습니다.');
      }
    });
  }

  function paintAdminBody() {
    if (state.view !== 'admin') return;
    var holder = $('#admin-body');
    if (!holder) return;
    holder.innerHTML = '<div class="empty"><b>불러오는 중…</b></div>';
  }

  function markRead(id) {
    var token = sessGet(SS_TOKEN);
    api({ action: 'markRead', token: token, id: id }).then(function () {
      (state.items || []).forEach(function (x) { if (x.id === id) x.is_read = true; });
      state.unread = (state.items || []).filter(function (x) { return !x.is_read; }).length;
      render();
      toast('열람으로 표시했습니다.');
    }).catch(function () { toast('열람 표시를 하지 못했습니다.'); });
  }

  function deleteReport(id, it) {
    var name = (it && it.data && it.data.fellowship) ? it.data.fellowship : '이 보고서';
    if (!confirm(name + ' 보고서를 삭제하시겠습니까?\n삭제하면 되돌릴 수 없습니다.')) return;
    var token = sessGet(SS_TOKEN);
    api({ action: 'delete', token: token, id: id }).then(function () {
      state.items = (state.items || []).filter(function (x) { return x.id !== id; });
      state.total = state.items.length;
      state.unread = state.items.filter(function (x) { return !x.is_read; }).length;
      render();
      toast('삭제했습니다.');
    }).catch(function () { toast('삭제하지 못했습니다.'); });
  }

  /* ---------------- 시작 ---------------- */
  function init() {
    el.view = $('#view');
    el.toast = $('#toast');
    el.printRoot = $('#print-root');
    el.back = $('#btn-back');
    el.admin = $('#btn-admin');
    el.crumb = $('#crumb');

    $('#btn-home').addEventListener('click', function () {
      if (state.view === 'home') { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      navigate('home');
    });
    el.back.addEventListener('click', goBack);
    el.admin.addEventListener('click', function () {
      if (state.view === 'admin') { navigate('home'); return; }
      navigate('admin');
    });

    el.view.addEventListener('click', function (ev) {
      var gb = ev.target.closest('.gbtn');
      if (gb) { navigate('form', parseInt(gb.getAttribute('data-g'), 10)); return; }
      var f = ev.target.closest('.filter');
      if (f) {
        state.filter = f.getAttribute('data-filter');
        render();
      }
    });

    window.addEventListener('popstate', function () {
      var r = parseRoute();
      state.view = r.view;
      state.g = r.g || 0;
      render();
    });

    window.addEventListener('resize', function () {
      clearTimeout(state.previewSize);
      state.previewSize = setTimeout(function () { if (state.view === 'form') updatePreview(); }, 200);
    });

    try { history.replaceState({ depth: 0 }, '', location.href); } catch (e) {}

    var r = parseRoute();
    state.view = r.view;
    state.g = r.g || 0;
    render();

    if (state.view === 'admin' && sessGet(SS_TOKEN)) loadList(true);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
