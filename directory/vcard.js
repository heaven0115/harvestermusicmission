/* vcard.js — 📄 심방 교적부 (세리토스장로교회 교적부 「심방관리」 안에서 작성·출력·보관)
   ─────────────────────────────────────────────────────────────────────
   · Letter 가로(279.4 × 215.9mm) 한 장 = 같은 양식 2부(왼쪽·오른쪽, 가운데 점선).
     1쪽 앞면 「교 적 부」 / 2쪽 뒷면 「심 방 기 록」 24줄 — 앞·뒤 양면(2쪽) 또는 앞면만(1쪽).
   · 교인 이름(또는 초성)을 치면 이 화면의 교인 명부에서 찾아 성명·교인번호·생년월일·직분·
     주소·전화·가족관계를 자동으로 채웁니다. 부부면 가족관계 표에 배우자·자녀가 함께 들어가고,
     「부부 각각」을 고르면 오른쪽 반이 배우자 카드가 됩니다. 혼자만 등록된 교인은 혼자만 기입.
   · 글씨 크기(기본 12, A−/A＋)와 글꼴(명조·고딕·맑은 고딕)이 지면·PDF·인쇄·Word 에 그대로 반영됩니다.
   · 작성한 교적부는 가정(교인번호)별로 이 기기(localStorage)에 자동 보관되고, 목록에서 눌러
     언제든 이어서 고치고 다시 출력할 수 있습니다. 상단 [백업] JSON에도 함께 담깁니다.
   · 이 파일에는 교인 개인정보가 들어 있지 않습니다 — 명부는 잠금을 푼 화면 메모리에서만 읽습니다. */
window.HarvesterVcard = (function () {
  'use strict';

  var H = null;          /* app.js 가 넘겨 주는 도우미 */
  var MOUNT = null;      /* 지금 그려진 자리(#vcRoot) */
  var PENDING = null;    /* 화면이 그려지기 전에 들어온 '이 교인으로 열기' 요청 */
  var LS = 'hb_kyobo_vcard_v1';
  var LOG_ROWS = 24, FS_MIN = 10, FS_MAX = 20, FS_DEF = 12, DOCX_MAX_FS = 16;
  var FONTS = {
    myeongjo: { label: '명조 (바탕)', css: "'Apple Myungjo','AppleMyungjo','Nanum Myeongjo','Noto Serif KR',Batang,'바탕',serif", docx: '바탕' },
    gothic: { label: '고딕 (산돌다솔)', css: "'Apple SD Gothic Neo','Noto Sans KR','Malgun Gothic',sans-serif", docx: '산돌다솔 L' },
    malgun: { label: '맑은 고딕', css: "'Malgun Gothic','Apple SD Gothic Neo','Noto Sans KR',sans-serif", docx: '맑은 고딕' }
  };

  var LAST = null;       /* 작업 중인 교적부 */
  var ARCH = {};         /* key → { key, name, mn, sub, pid, savedAt, data } */
  var DELARM = '';       /* 삭제 확인 중인 보관함 열쇠 */
  var saveTimer = null, prevTimer = null, fitTimer = null;
  var PDFBUSY = false, PDFLAST = null, DOCXBUSY = false;
  var BOUND = false, DOCBOUND = false, ARCHSIG = '';

  /* ---------- 작은 도우미 ---------- */
  function esc(s) { return H && H.esc ? H.esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function escA(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m) { if (H && H.toast) H.toast(m); }
  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, '').toLowerCase(); }
  function clone(o) { try { return o == null ? null : JSON.parse(JSON.stringify(o)); } catch (e) { return null; } }
  function pad2(v) { return (v < 10 ? '0' : '') + v; }
  function ymd(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function todayMD() { var d = new Date(); return (d.getMonth() + 1) + '/' + d.getDate(); }
  function dtText(ms) {
    if (!ms) return '';
    var d = new Date(ms);
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function mmddyyyy(iso) {
    if (!iso) return '';
    var p = String(iso).split('-');
    if (p.length < 3) return p[0] || '';
    return pad2(+p[1]) + '/' + pad2(+p[2]) + '/' + p[0];
  }
  function korYMD(iso) {
    if (!iso) return '';
    var p = String(iso).split('-');
    if (p.length < 3) return p[0] + '년';
    return (+p[1]) + '월 ' + (+p[2]) + '일 ' + p[0] + '년';
  }
  function relOf(x) {
    var s = String((x && (x.hr || x.rel)) || '').replace(/\s+/g, ' ').trim();
    var parts = s.split(/\s*의\s*/);
    var r = (parts.length > 1 ? parts[parts.length - 1] : '').trim();
    if (!r || r === '본인') return '';
    return r.replace(/\s*\d+$/, '');
  }

  /* ---------- 미국 주소 → 1줄(도로명) · 2줄(도시 주) · ZIP ---------- */
  var SUF = /^(ST|STREET|AVE|AV|AVENUE|DR|DRIVE|RD|ROAD|BLVD|BOULEVARD|LN|LANE|WAY|CT|COURT|PL|PLACE|TRL|TRAIL|CIR|CIRCLE|HWY|PKWY|PARKWAY|TER|TERRACE|LOOP|PATH|WY|SQ|PT|EXPY|PLZ|MALL|RUN|XING)$/;
  var UNIT = /^(#.*|APT|APARTMENT|UNIT|STE|SUITE|BLDG|FL|RM|SPACE|SPC)$/;
  function splitAddr(raw) {
    var out = { l1: '', l2: '', zip: '' };
    var ad = String(raw || '').replace(/\s+/g, ' ').trim();
    if (!ad || ad === '미정' || ad === '없음' || ad === '-') return out;
    var mz = ad.match(/(?:^|\s)(\d{5})(-\d{4})?$/);
    if (mz) { out.zip = mz[1] + (mz[2] || ''); ad = ad.slice(0, mz.index).trim(); }
    var tok = ad.replace(/,/g, ' ').replace(/\s+/g, ' ').trim().split(' ');
    var st = '';
    if (tok.length > 1 && /^[A-Za-z]{2}$/.test(tok[tok.length - 1])) st = tok.pop().toUpperCase();
    var si = -1;
    for (var i = 0; i < tok.length; i++) {
      if (SUF.test(tok[i].replace(/\./g, '').toUpperCase())) si = i;
    }
    if (si < 0) {
      if (tok.length >= 3 && !/^[0-9#]/.test(tok[tok.length - 1])) out.l2 = (tok.pop() + (st ? ' ' + st : '')).trim();
      out.l1 = tok.join(' ');
      if (!out.l2 && st) out.l2 = st;
      return out;
    }
    var end = si;
    while (end + 1 < tok.length && UNIT.test(tok[end + 1].toUpperCase())) {
      var w = tok[end + 1].toUpperCase();
      end++;
      if (!/^#/.test(w) && /^[0-9A-Za-z-]{1,6}$/.test(tok[end + 1] || '')) end++;
    }
    out.l1 = tok.slice(0, end + 1).join(' ');
    out.l2 = (tok.slice(end + 1).join(' ') + (st ? ' ' + st : '')).trim() || st;
    return out;
  }

  /* ---------- 상태 ---------- */
  function emptyRow() { return { rel: '', name: '', bday: '', bapt: '', role: '', note: '' }; }
  function emptyFam() { var a = []; for (var i = 0; i < 6; i++) a.push(emptyRow()); return a; }
  function blankRec() { return { d: '', h: '', b: '', w: '', t: '' }; }
  function blankCard() {
    return {
      name: '', nameEn: '', mn: '', home: '', mobile: '',
      by: '', bm: '', bd: '', lunar: '양', role: '',
      addr1: '', addr2: '', zip: '', inv: '', tel: '',
      job: '', jaddr1: '', jaddr2: '', jzip: '',
      tomiY: '', tomiM: '', prevKr: '', prevUs: '', bapt: '',
      n1: '', n2: '', n3: '', info: [], photoBox: false
    };
  }
  function blankState() {
    return {
      q: '', pick: -1, key: '', archName: '', mn: '', pid: -1, spName: '',
      mode: 'same', slot: 'l', pages: 'both', fs: FS_DEF, font: 'myeongjo',
      L: blankCard(), R: null, famL: emptyFam(), famR: emptyFam(), recs: []
    };
  }
  function lsRead() {
    try {
      var raw = localStorage.getItem(LS);
      if (!raw) return;
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return;
      if (o.arch && typeof o.arch === 'object') ARCH = o.arch;
      if (o.last && typeof o.last === 'object') LAST = o.last;
    } catch (e) { ARCH = {}; LAST = null; }
  }
  function lsWrite() {
    try { localStorage.setItem(LS, JSON.stringify({ v: 1, last: LAST, arch: ARCH })); } catch (e) { }
  }
  function V() {
    if (!LAST || typeof LAST !== 'object' || Array.isArray(LAST)) { LAST = blankState(); }
    var v = LAST;
    if (!v.L || typeof v.L !== 'object') v.L = blankCard();
    if (v.R && typeof v.R !== 'object') v.R = null;
    if (!Array.isArray(v.famL) || !v.famL.length) v.famL = emptyFam();
    if (!Array.isArray(v.famR) || !v.famR.length) v.famR = emptyFam();
    if (!Array.isArray(v.recs)) v.recs = [];
    if (!Array.isArray(v.L.info)) v.L.info = [];
    if (v.R && !Array.isArray(v.R.info)) v.R.info = [];
    if (!v.pages) v.pages = 'both';
    if (!v.mode) v.mode = 'same';
    if (!v.slot) v.slot = 'l';
    if (!v.font || !FONTS[v.font]) v.font = 'myeongjo';
    if (v.mode === 'couple' && !v.R) v.mode = 'same';
    if (v.slot === 'r' && !v.R) v.slot = 'l';
    if (!v.key) v.key = '';
    if (typeof v.archName !== 'string') v.archName = '';
    return v;
  }
  function fsNum(v) {
    var n = Math.round(Number((v && v.fs) || FS_DEF));
    return Math.min(FS_MAX, Math.max(FS_MIN, isFinite(n) ? n : FS_DEF));
  }
  function fontOf(v) { return FONTS[(v && v.font) || 'myeongjo'] || FONTS.myeongjo; }
  function rightCard(v) { return (v.mode === 'couple' && v.R) ? v.R : v.L; }
  function rightFam(v) { return (v.mode === 'couple' && v.R) ? v.famR : v.famL; }

  function getPath(p) {
    var parts = String(p).split('.'), o = V(), i;
    for (i = 0; i < parts.length; i++) { if (o == null) return ''; o = o[parts[i]]; }
    return o == null ? '' : o;
  }
  function setPath(p, val) {
    var parts = String(p).split('.'), o = V(), i;
    for (i = 0; i < parts.length - 1; i++) {
      var k = parts[i];
      if (o[k] == null || typeof o[k] !== 'object') o[k] = /^\d+$/.test(parts[i + 1]) ? [] : {};
      o = o[k];
    }
    o[parts[parts.length - 1]] = val;
  }

  /* ---------- 명부 접근 (app.js 가 넘겨 준 함수) ---------- */
  function rows() { return (H && H.rows && H.rows()) || []; }
  function live() { return (H && H.live && H.live()) || []; }
  function famOf(mn) {
    if (!mn) return [];
    var ids = (H && H.fam && H.fam()) || {};
    return (ids[mn] || []).map(function (i) { return rows()[i]; }).filter(Boolean);
  }
  function visitOf(id) { return ((H && H.visit && H.visit()) || {})[id] || []; }
  function jdNameOf(m) { try { return (H && H.jdName) ? (H.jdName(m) || '') : ''; } catch (e) { return ''; } }

  function keyOf(m) {
    if (!m) return '';
    if (m.mn) return 'h:' + m.mn;
    return 'p:' + norm(m.n) + '|' + (m.b || m.by || '');
  }
  function household(m) {
    if (!m) return [];
    var hh = famOf(m.mn);
    if (hh.length) return hh;
    return [m];
  }
  function spouseOf(m) {
    if (!m) return null;
    var hh = household(m).filter(function (x) { return x.i !== m.i; });
    var byRel = null;
    for (var i = 0; i < hh.length; i++) {
      var r = relOf(hh[i]);
      if (r === '처' || r === '남편' || r === '아내' || r === '부' || r === '배우자') { byRel = hh[i]; break; }
    }
    if (byRel) return byRel;
    var sp = String(m.sp || '').split(/\s+/)[0];
    if (!sp) return null;
    for (var j = 0; j < hh.length; j++) { if (norm(hh[j].n) === norm(sp)) return hh[j]; }
    return { n: sp, i: -1, _only: true };
  }
  function search(q) {
    var n = norm(q);
    if (!n) return [];
    var list = live(), out = [], seen = {};
    function push(m) { if (seen[m.i]) return; seen[m.i] = 1; out.push(m); }
    list.forEach(function (m) { if (norm(m.n) === n) push(m); });
    list.forEach(function (m) { var x = norm(m.n); if (x !== n && x.indexOf(n) === 0) push(m); });
    list.forEach(function (m) { var x = norm(m.n); if (x !== n && x.indexOf(n) > 0) push(m); });
    if (out.length < 8) {
      list.forEach(function (m) { if (String(m._cho || '').indexOf(n) === 0) push(m); });
      list.forEach(function (m) { if (String(m._cho || '').indexOf(n) > 0) push(m); });
    }
    return out.slice(0, 20);
  }

  /* ---------- 명부 → 교적부 ---------- */
  function buildCard(m) {
    var c = blankCard();
    if (!m) return c;
    var ad = splitAddr(m.ad);
    var b = String(m.b || '').split('-');
    c.name = m.n || '';
    c.mn = m.mn || '';
    c.home = m.p2 || '';
    c.mobile = m.p1 || '';
    c.by = b[0] || m.by || '';
    c.bm = b[1] ? String(+b[1]) : '';
    c.bd = b[2] ? String(+b[2]) : '';
    c.lunar = m.l === '음' ? '음' : '양';
    c.role = m.rs || m.r || '';
    c.addr1 = ad.l1; c.addr2 = ad.l2; c.zip = ad.zip;
    c.inv = m.inv || '';
    var info = [];
    if (m.rd) info.push('교회 등록일: ' + korYMD(m.rd));
    var jd = jdNameOf(m);
    if (jd) info.push('전도회: ' + jd);
    var rel = [m.c, m.d, m.g].filter(Boolean).join(' ');
    if (rel) info.push('공동체·교구·순: ' + rel);
    if (m.ld) info.push('순장: ' + m.ld);
    if (m.vd) info.push('최근 심방일: ' + korYMD(m.vd));
    c.info = info;
    return c;
  }
  function buildFam(m) {
    var out = [];
    if (m) {
      var sp = spouseOf(m);
      if (sp) {
        out.push({
          rel: relOf(sp) || (sp.s === '여' ? '처' : '남편'), name: sp.n || '',
          bday: sp.b ? mmddyyyy(sp.b) : (sp.by || ''), bapt: '', role: sp.rs || sp.r || '', note: sp.p1 || ''
        });
      }
      var rest = household(m).filter(function (x) { return x.i !== m.i && (!sp || x.i !== sp.i); })
        .sort(function (a, b) { return String(a.b || a.by || '').localeCompare(String(b.b || b.by || '')); });
      rest.forEach(function (x) {
        out.push({
          rel: relOf(x) || '가족', name: x.n || '', bday: x.b ? mmddyyyy(x.b) : (x.by || ''),
          bapt: '', role: x.rs || x.r || '', note: x.p1 || ''
        });
      });
    }
    while (out.length < 6) out.push(emptyRow());
    return out.slice(0, 10);
  }
  /* 심방 기록은 두 곳을 합쳐 만든다 — 이 기기에 저장한 기록(VISIT) + 디모데 교적부에서 불러온 심방 이력(m.dv)
     dv: d 일자 · m 성경 · p 심방인 · c 동행 · s 장소 · w 메모 → 표: d 일자 · h 찬송 · b 성경 · w 심방인 · t 기도제목 및 기타 */
  function visitHasContent(r) {
    return !!(String((r && r.b) || '').trim() || String((r && r.h) || '').trim() ||
      String((r && r.w) || '').trim() || String((r && r.t) || '').trim());
  }
  function dvToRaw(r) {
    r = r || {};
    var p = String(r.p || '').trim(), c = String(r.c || '').trim();
    var who = p ? (c ? p + ', ' + c : p) : c;
    var note = String(r.w || '').trim();
    if (r.s) note = (note ? note + ' ' : '') + '[장소: ' + r.s + ']';
    return { d: String(r.d || '').trim(), b: String(r.m || '').trim(), h: '', w: who, t: note };
  }
  function mergedRecs(m) {
    if (!m) return [];
    var list = [];
    var vis = (m.i != null && m.i >= 0) ? visitOf(m.i) : [];
    (vis || []).forEach(function (r) {
      if (!r) return;
      var x = { d: String(r.d || '').trim(), b: String(r.b || '').trim(), h: String(r.h || '').trim(), w: String(r.w || '').trim(), t: String(r.t || '').trim() };
      if (!visitHasContent(x)) return;   /* 날짜만 있는 빈 줄은 인쇄표에 넣지 않는다 */
      list.push(x);
    });
    (m.dv || []).forEach(function (r) {
      if (!r) return;
      var x = dvToRaw(r);
      if (!visitHasContent(x)) return;
      list.push(x);
    });
    var seen = {}, out = [];
    list.forEach(function (x) {
      var k = x.d.slice(0, 10) + '\u0001' + norm(x.b) + '\u0001' + norm(x.t);
      if (seen[k]) return;
      seen[k] = 1;
      out.push(x);
    });
    out.sort(function (a, b) { return String(a.d).localeCompare(String(b.d)); });
    return out.slice(0, LOG_ROWS);
  }
  function recsFromVisit(m) {
    return mergedRecs(m).map(function (x) {
      var p = String(x.d || '').split('-');
      return {
        d: p.length >= 3 ? ((+p[1]) + '/' + (+p[2])) : String(x.d || ''),
        h: x.h, b: x.b, w: x.w, t: x.t
      };
    });
  }
  /* 모든 줄이 날짜만 있고 내용이 비어 있는지 (예전에 생긴 빈 자리표시 줄 등) */
  function recsAllBlank(recs) {
    if (!Array.isArray(recs) || !recs.length) return true;
    for (var i = 0; i < recs.length; i++) {
      if (recs[i] && visitHasContent(recs[i])) return false;
    }
    return true;
  }
  function famCount(fam) {
    var n = 0;
    (fam || []).forEach(function (r) { if (r && (r.rel || r.name || r.bday || r.role || r.note)) n++; });
    return n;
  }

  /* ---------- 지면(미리보기·인쇄·PDF) ---------- */
  function field(label, val) {
    return '<div class="vc-f"><span class="vc-l">' + label + '</span><span class="vc-v">' + esc(val) + '</span></div>';
  }
  function addrBlock(c, key) {
    return '<div class="vc-addr">' +
      '<div class="vc-f"><span class="vc-l">주소:</span><span class="vc-v">' + esc(c[key + '1']) + '</span></div>' +
      '<div class="vc-f vc-zip"><span class="vc-v">' + esc(c[key + '2']) + '</span>' +
      '<span class="vc-zl">ZIP</span><span class="vc-zvv">' + esc(c[key === 'jaddr' ? 'jzip' : 'zip']) + '</span></div></div>';
  }
  function famTable(fam) {
    var body = fam || [];
    var n = Math.max(6, famCount(body)), rowsH = '';
    for (var k = 0; k < n; k++) {
      var r = body[k] || emptyRow();
      rowsH += '<tr><td class="c">' + esc(r.rel) + '</td><td>' + esc(r.name) + '</td>' +
        '<td class="c">' + esc(r.bday) + '</td><td class="c">' + esc(r.bapt) + '</td>' +
        '<td class="c">' + esc(r.role) + '</td><td>' + esc(r.note) + '</td></tr>';
    }
    return '<table class="vc-t' + (n > 6 ? ' t-many' : '') + '"><colgroup>' +
      '<col style="width:8%"><col style="width:16%"><col style="width:16%"><col style="width:7%"><col style="width:17%"><col>' +
      '</colgroup><thead><tr><th>관계</th><th>성 명</th><th>생년월일</th><th>세례</th><th>직분</th>' +
      '<th>비&nbsp;&nbsp;&nbsp;&nbsp;고</th></tr></thead><tbody>' + rowsH + '</tbody></table>';
  }
  function cardHtml(c, fam) {
    c = c || blankCard();
    var lunar = c.lunar === '음' ? '음' : '양';
    var birth = '<span class="vc-bd"><b class="y">' + esc(c.by) + '</b><em>년</em>' +
      '<b class="m">' + esc(c.bm) + '</b><em>월</em><b class="d">' + esc(c.bd) + '</b><em>일</em>' +
      '<span class="vc-lun"><i class="' + (lunar === '음' ? 'on' : '') + '">음</i>' +
      '<i class="' + (lunar === '양' ? 'on' : '') + '">양</i></span></span>';
    function cell(r, col, inner, span) {
      return '<div style="grid-row:' + r + (span ? ' / span ' + span : '') + ';grid-column:' + col + '">' + inner + '</div>';
    }
    var now = new Date();
    var info = (c.info || []).filter(Boolean);
    var box = c.photoBox ? '' : info.map(function (t) { return '<div>' + esc(t) + '</div>'; }).join('');
    var mark = '<svg class="vc-mark" viewBox="0 0 108 128" fill="none" stroke="#3a3a3a" stroke-width="9" aria-hidden="true">' +
      '<circle cx="54" cy="58" r="42"/><path d="M54 8V120"/><path d="M27 58H96"/></svg>';
    return '<h1 class="vc-title">교 적 부</h1>' +
      '<div class="vc-no"><span class="vc-l">교인번호:</span><span class="vc-v">' + esc(c.mn) + '</span></div>' +
      '<div class="vc-grid">' +
      cell(1, 1, field('성명(한글):', c.name)) +
      cell(1, 2, field('집전화:', c.home)) +
      cell(2, 1, field('(영어):', c.nameEn)) +
      cell(2, 2, field('휴대폰:', c.mobile)) +
      cell(3, 1, '<div class="vc-gap"></div>') +
      cell(3, 2, '<div class="vc-gap"></div>') +
      cell(4, 1, '<div class="vc-f"><span class="vc-l">생년월일:</span>' + birth + '</div>') +
      cell(4, 2, field('직분:', c.role)) +
      cell(5, 1, addrBlock(c, 'addr'), 2) +
      cell(5, 2, field('인도자:', c.inv)) +
      cell(6, 2, field('Tel:', c.tel)) +
      cell(7, 1, field('직업 및 사업체:', c.job)) +
      cell(7, 2, addrBlock(c, 'jaddr'), 2) +
      '</div>' +
      '<div class="vc-sec-t">가 족 관 계</div>' + famTable(fam) +
      '<div class="vc-bottom"><div class="vc-bl">' +
      '<div class="vc-f"><span class="vc-l">도미:</span><span class="vc-v" style="max-width:5.4em">' + esc(c.tomiY) + '</span>' +
      '<span class="vc-l">년</span><span class="vc-v" style="max-width:4em">' + esc(c.tomiM) + '</span>' +
      '<span class="vc-l">월</span></div>' +
      field('이전한국교회:', c.prevKr) +
      field('이전미국교회:', c.prevUs) +
      field('세례:', c.bapt) +
      field('비고:', c.n1) +
      '<div class="vc-lines"><i>' + esc(c.n2) + '</i><i>' + esc(c.n3) + '</i></div>' +
      '</div>' +
      '<div class="vc-box">' + box + '</div></div>' +
      '<div class="vc-foot"><div class="vc-logo">' + mark +
      '<span class="vc-lt"><span class="en">CERRITOS PRESBYTERIAN CHURCH</span><span class="kr">세리토스장로교회</span></span>' +
      '</div><div class="vc-date"><b>' + now.getFullYear() + '</b> 년 <b>' + (now.getMonth() + 1) + '</b> 월 <b>' + now.getDate() + '</b> 일</div></div>';
  }
  function logHtml(recs) {
    var body = '';
    for (var i = 0; i < LOG_ROWS; i++) {
      var r = (recs && recs[i]) || blankRec();
      body += '<tr><td class="c">' + (i + 1) + '</td><td class="c">' + esc(r.d) + '</td>' +
        '<td class="c">' + esc(r.h) + '</td><td class="c">' + esc(r.b) + '</td>' +
        '<td class="c">' + esc(r.w) + '</td><td class="vc-note"><div>' + esc(r.t) + '</div></td></tr>';
    }
    return '<div class="vc-log-t">심 방 기 록</div>' +
      '<table class="vc-t vc-log"><colgroup><col style="width:7%"><col style="width:11%"><col style="width:9%">' +
      '<col style="width:12%"><col style="width:15%"><col></colgroup>' +
      '<thead><tr><th>횟수</th><th>일자</th><th>찬송</th><th>성경</th><th>심방인</th>' +
      '<th>기도제목 및 기타</th></tr></thead><tbody>' + body + '</tbody></table>';
  }
  function sheetHtml(left, right, back, v) {
    var cut = '<div class="vc-cut" aria-hidden="true"><i class="t">✂</i><i class="b">✂</i></div>';
    var f = fontOf(v);
    return '<div class="vc-sheet' + (back ? ' vc-sheet-b' : '') + '" style="--fs:' + fsNum(v) + 'px;font-family:' + f.css + '">' +
      '<div class="vc-half vc-l' + (back ? ' vc-b' : '') + '"><div class="vc-fit">' + left + '</div></div>' +
      '<div class="vc-half vc-r' + (back ? ' vc-b' : '') + '"><div class="vc-fit">' + right + '</div></div>' +
      cut + '</div>';
  }
  function pagesHTML() {
    var v = V();
    var front = sheetHtml(cardHtml(v.L, v.famL), cardHtml(rightCard(v), rightFam(v)), false, v);
    if (v.pages !== 'both') return front;
    var back = sheetHtml(logHtml(v.recs), logHtml(v.mode === 'couple' ? [] : v.recs), true, v);
    return front + back;
  }

  /* 글씨가 커서 속지 한 장을 넘칠 때만 살짝 줄여 넣는다 */
  function fitSheets(scope) {
    if (!scope) return;
    var halves = scope.querySelectorAll('.vc-half');
    for (var i = 0; i < halves.length; i++) {
      var half = halves[i];
      var box = half.querySelector('.vc-fit');
      if (!box) continue;
      box.style.transform = ''; box.style.width = '';
      var cs = window.getComputedStyle(half);
      var avail = half.clientHeight - parseFloat(cs.paddingTop || 0) - parseFloat(cs.paddingBottom || 0) - 1;
      var need = box.offsetHeight, sc = 1;
      for (var k = 0; k < 3 && need > avail + 2 && sc > 0.72; k++) {
        sc = Math.max(0.72, sc * (avail / need) * 0.995);
        box.style.transform = 'scale(' + sc + ')';
        box.style.width = (100 / sc) + '%';
        need = box.offsetHeight;
      }
      if (sc < 1) box.style.transformOrigin = 'top left';
    }
  }
  function fitPreviewScale() {
    if (!MOUNT) return;
    var host = MOUNT.querySelector('#vcPrev');
    var pages = MOUNT.querySelectorAll('.vc-prev-page');
    var cw = (host && host.clientWidth) || (MOUNT.clientWidth ? MOUNT.clientWidth - 34 : 0) || 620;
    for (var i = 0; i < pages.length; i++) {
      var w = cw;
      var sc = w / 1056;
      pages[i].style.height = Math.round(816 * sc) + 'px';
      var sheet = pages[i].querySelector('.vc-sheet');
      if (sheet) sheet.style.transform = 'scale(' + sc + ')';
    }
  }
  function scheduleFit() {
    clearTimeout(fitTimer);
    fitTimer = setTimeout(function () {
      fitPreviewScale();
      if (MOUNT) fitSheets(MOUNT);
      var area = document.getElementById('vcard-area');
      if (area && area.childNodes.length) fitSheets(area);
    }, 60);
    try { if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (MOUNT) { fitPreviewScale(); fitSheets(MOUNT); } }); } catch (e) { }
  }
  function paintPreview() {
    if (!MOUNT) return;
    var host = MOUNT.querySelector('#vcPrev');
    if (!host) return;
    var v = V();
    var pages = pagesHTML();
    host.innerHTML = pages;
    var wraps = host.querySelectorAll('.vc-sheet');
    for (var i = 0; i < wraps.length; i++) {
      var sheet = wraps[i];
      var page = document.createElement('div');
      page.className = 'vc-prev-page';
      var lab = document.createElement('div');
      lab.className = 'vc-plabel';
      lab.innerHTML = (i === 0 ? '1쪽 · 앞면 「교 적 부」' : '2쪽 · 뒷면 「심 방 기 록」') +
        '<span>' + (i === 0 ? '왼쪽·오른쪽 같은 양식 2부' : '24줄 · 좌우 여백 반전') + '</span>';
      sheet.parentNode.insertBefore(page, sheet);
      page.appendChild(sheet);
      page.parentNode.insertBefore(lab, page);
    }
    if (v.pages !== 'both') {
      var extra = host.querySelectorAll('.vc-plabel')[0];
      if (extra) extra.innerHTML = '1쪽 · 앞면 「교 적 부」<span>앞면만 인쇄 · 왼쪽·오른쪽 같은 양식 2부</span>';
    }
    fitPreviewScale();
    scheduleFit();
  }
  function refreshPreview(delay) {
    clearTimeout(prevTimer);
    prevTimer = setTimeout(paintPreview, typeof delay === 'number' ? delay : 160);
  }

  /* ---------- 보관함(가정별 저장) ---------- */
  function snapshot(v) {
    return {
      L: clone(v.L) || blankCard(), R: v.R ? clone(v.R) : null,
      famL: clone(v.famL) || emptyFam(), famR: clone(v.famR) || emptyFam(),
      recs: clone(v.recs) || [], mode: v.mode, pages: v.pages, fs: v.fs, font: v.font,
      slot: v.slot, spName: v.spName || ''
    };
  }
  function subOf(v) {
    var parts = [];
    (v.famL || []).forEach(function (r) { if (r && r.name) parts.push((r.rel ? r.rel + ' ' : '') + r.name); });
    return parts.slice(0, 4).join(' · ');
  }
  function archCount() { return Object.keys(ARCH).filter(function (k) { return ARCH[k] && ARCH[k].data; }).length; }
  function archSave(announce) {
    var v = V();
    if (!v.key) { if (announce) toast('먼저 교인을 찾아 채워 주세요'); return false; }
    ARCH[v.key] = {
      key: v.key, name: v.archName || v.L.name || '(이름 없음)', mn: v.mn || v.L.mn || '',
      sub: subOf(v), pid: v.pid != null ? v.pid : -1, savedAt: Date.now(), data: snapshot(v)
    };
    lsWrite();
    if (announce) { toast('보관함에 저장했습니다 — ' + (ARCH[v.key].name)); paintArchive(); }
    return true;
  }
  function archOpen(k) {
    var e = ARCH[k];
    if (!e || !e.data) return;
    var v = V();
    if (v.key && v.key !== k) archSave(false);
    var d = e.data;
    v.key = k;
    v.archName = e.name || '';
    v.mn = e.mn || '';
    v.pid = e.pid != null ? e.pid : -1;
    v.q = (e.data.L && e.data.L.name) || e.name || '';
    v.L = clone(d.L) || blankCard();
    v.R = d.R ? clone(d.R) : null;
    v.famL = clone(d.famL) || emptyFam();
    v.famR = clone(d.famR) || emptyFam();
    v.recs = clone(d.recs) || [];
    v.mode = (d.mode === 'couple' && v.R) ? 'couple' : 'same';
    v.pages = d.pages === 'front' ? 'front' : 'both';
    v.fs = d.fs || FS_DEF;
    v.font = FONTS[d.font] ? d.font : 'myeongjo';
    v.slot = (d.slot === 'r' && v.R) ? 'r' : 'l';
    v.spName = d.spName || '';
    if (!Array.isArray(v.famL) || !v.famL.length) v.famL = emptyFam();
    if (!Array.isArray(v.famR) || !v.famR.length) v.famR = emptyFam();
    if (!Array.isArray(v.recs)) v.recs = [];
    /* 저장해 둔 심방 기록 칸이 비어 있거나 날짜만 있는 빈 줄뿐이면 최신 기록(이 기기 + 디모데)으로 채운다 */
    var pm0 = findPerson(v.pid, v.archName, v.mn);
    if (pm0 && recsAllBlank(v.recs)) {
      var fill0 = recsFromVisit(pm0);
      if (fill0.length) { v.recs = fill0; archSave(false); }
    }
    DELARM = '';
    lsWrite();
    paintEditor(); paintPreview(); paintArchive();
    toast((e.name || '교적부') + ' — 보관한 교적부를 열었습니다');
  }
  function archDelete(k) {
    if (!ARCH[k]) return;
    var nm = ARCH[k].name || '교적부';
    delete ARCH[k];
    if (V().key === k) { V().key = ''; }
    DELARM = '';
    lsWrite(); paintArchive(); paintEditor();
    toast(nm + ' — 보관함에서 지웠습니다');
  }
  function archHTML() {
    var keys = Object.keys(ARCH).filter(function (k) { return ARCH[k] && ARCH[k].data; })
      .sort(function (a, b) { return (ARCH[b].savedAt || 0) - (ARCH[a].savedAt || 0); });
    var cur = V().key;
    var h = '<div class="vc-sh"><i>💾</i>저장된 교적부' + (keys.length ? ' (' + keys.length + '가정)' : '') +
      '<small>이 기기에만 · 교인을 바꾸면 자동 보관</small></div>';
    if (!keys.length) {
      return h + '<p class="vc-empty">아직 보관한 교적부가 없습니다. 교인을 찾아 채운 뒤 <b>[💾 보관함에 저장]</b>을 누르면 가정별로 쌓이고, 목록에서 눌러 언제든 이어서 고치고 다시 출력할 수 있습니다.</p>';
    }
    h += keys.map(function (k) {
      var e = ARCH[k];
      var ops = (DELARM === k)
        ? '<button class="ok" data-vcb="archdelok" data-vcv="' + escA(k) + '">정말 삭제</button>' +
        '<button data-vcb="archcancel">취소</button>'
        : '<button data-vcb="archopen" data-vcv="' + escA(k) + '">열기</button>' +
        '<button class="xx" data-vcb="archdel" data-vcv="' + escA(k) + '" aria-label="보관함에서 삭제">✕</button>';
      var sub = [e.sub, e.mn ? '교인번호 ' + e.mn : ''].filter(Boolean).join(' · ') || '저장한 교적부';
      return '<div class="vc-arch-row' + (k === cur ? ' on' : '') + '">' +
        '<span class="nm"><b>' + esc(e.name) + '</b><span>' + esc(sub) + '</span></span>' +
        '<span class="dt">' + dtText(e.savedAt) + '</span>' +
        '<span class="op">' + ops + '</span></div>';
    }).join('');
    return h;
  }
  function paintArchive() {
    if (!MOUNT) return;
    ARCHSIG = Object.keys(ARCH).sort().join('|');
    var el = MOUNT.querySelector('#vcArch');
    if (el) el.innerHTML = archHTML();
  }
  /* 글자를 칠 때마다 목록을 다시 그리면 누르려던 버튼이 사라지므로, 목록이 바뀔 때만 그린다 */
  function paintArchiveIfChanged() {
    if (!MOUNT) return;
    var sig = Object.keys(ARCH).sort().join('|');
    if (sig !== ARCHSIG) paintArchive();
  }

  /* ---------- 편집 화면 ---------- */
  function fld(label, path, ph) {
    return '<label class="vc-gf"><span>' + esc(label) + '</span>' +
      '<input class="vc-in" type="text" data-vcf="' + path + '" value="' + esc(getPath(path)) + '"' +
      (ph ? ' placeholder="' + esc(ph) + '"' : '') + ' autocomplete="off" autocapitalize="off" spellcheck="false"></label>';
  }
  function hitHTML(m, pick) {
    var sup = [m.rs || m.r, m.mn ? '교인번호 ' + m.mn : '', m.b ? m.b.slice(0, 4) + '년' : '',
      [m.c, m.d, m.g].filter(Boolean).join(' · '), relOf(m)].filter(Boolean).join(' · ');
    return '<button type="button" class="vc-hit' + (m.i === pick ? ' on' : '') + '" data-vcb="pick" data-vcv="' + m.i + '">' +
      '<span class="hi-main"><b>' + esc(m.n) + '</b><small>' + esc(sup) + '</small></span>' +
      '<span class="hi-go">채우기</span></button>';
  }
  function famRowsHTML(path, fam) {
    return (fam || []).map(function (r, i) {
      var p = path + '.' + i + '.';
      return '<div class="vc-fam-row">' +
        '<input type="text" data-vcf="' + p + 'rel" value="' + esc(r.rel) + '" placeholder="관계" aria-label="관계">' +
        '<input type="text" data-vcf="' + p + 'name" value="' + esc(r.name) + '" placeholder="성명" aria-label="성명">' +
        '<input type="text" data-vcf="' + p + 'bday" value="' + esc(r.bday) + '" placeholder="생년월일" aria-label="생년월일">' +
        '<input type="text" data-vcf="' + p + 'bapt" value="' + esc(r.bapt) + '" placeholder="세례" aria-label="세례">' +
        '<input type="text" data-vcf="' + p + 'role" value="' + esc(r.role) + '" placeholder="직분" aria-label="직분">' +
        '<input type="text" data-vcf="' + p + 'note" value="' + esc(r.note) + '" placeholder="비고" aria-label="비고">' +
        '<button type="button" class="vc-x" data-vcb="famdel" data-vcv="' + i + '" aria-label="이 줄 지우기">✕</button>' +
        '</div>';
    }).join('');
  }
  function recRowsHTML(recs) {
    if (!recs.length) return '<p class="vc-empty">아직 줄이 없습니다. 「＋ 줄 추가」로 손으로 적을 줄을 만들거나, 「명부 심방기록 불러오기」로 이 기기 기록과 디모데 심방 이력을 채우세요.</p>';
    return recs.map(function (r, i) {
      var p = 'recs.' + i + '.';
      return '<div class="vc-rec-row">' +
        '<input type="text" data-vcf="' + p + 'd" value="' + esc(r.d) + '" placeholder="예: 12/10" aria-label="일자">' +
        '<input type="text" data-vcf="' + p + 'h" value="' + esc(r.h) + '" placeholder="찬송" aria-label="찬송">' +
        '<input type="text" data-vcf="' + p + 'b" value="' + esc(r.b) + '" placeholder="성경" aria-label="성경">' +
        '<input type="text" data-vcf="' + p + 'w" value="' + esc(r.w) + '" placeholder="심방인" aria-label="심방인">' +
        '<input type="text" data-vcf="' + p + 't" value="' + esc(r.t) + '" placeholder="기도제목 및 기타" aria-label="기도제목 및 기타">' +
        '<button type="button" class="vc-x" data-vcb="recdel" data-vcv="' + i + '" aria-label="이 줄 지우기">✕</button>' +
        '</div>';
    }).join('');
  }
  function editorHTML() {
    var v = V();
    var fs = fsNum(v);
    var slot = (v.slot === 'r' && v.R) ? 'r' : 'l';
    var P = slot === 'r' ? 'R' : 'L';
    var FP = slot === 'r' ? 'famR' : 'famL';
    var fam = (slot === 'r' ? v.famR : v.famL) || emptyFam();
    var hits = v.q ? search(v.q) : [];
    var total = live().length;

    var fontOpts = Object.keys(FONTS).map(function (k) {
      return '<option value="' + k + '"' + (v.font === k ? ' selected' : '') + '>' + esc(FONTS[k].label) + '</option>';
    }).join('');

    var slotBtns = (v.mode === 'couple' && v.R)
      ? '<div class="vc-bts" style="margin-bottom:9px">' +
      '<button type="button" class="vc-bt' + (slot === 'l' ? ' on' : '') + '" data-vcb="slot" data-vcv="l">왼쪽 반 — ' + esc(v.L.name || '본인') + '</button>' +
      '<button type="button" class="vc-bt' + (slot === 'r' ? ' on' : '') + '" data-vcb="slot" data-vcv="r">오른쪽 반 — ' + esc(v.R.name || '배우자') + '</button>' +
      '</div>' : '';

    var hitList = hits.length
      ? '<div class="vc-hits">' + hits.map(function (m) { return hitHTML(m, v.pick); }).join('') + '</div>'
      : (v.q ? '<p class="vc-stat">찾는 이름이 없습니다. 명부에 없는 교인은 아래 칸에 직접 적으시면 됩니다.</p>' : '');

    var cur = v.key
      ? '<p class="vc-stat">작성 중 — <b>' + esc(v.archName || v.L.name || '교적부') + '</b>' +
      (v.spName ? ' · 배우자 <b>' + esc(v.spName) + '</b>' : '') +
      (v.L.mn ? ' · 교인번호 ' + esc(v.L.mn) : '') + ' <span style="color:var(--faint)">(수정하면 자동으로 보관함에 담깁니다)</span></p>'
      : '';

    return '<div class="vc-wrap">' +

      /* ① 교인 찾기 */
      '<div class="card-panel">' +
      '<div class="vc-sh"><i>1</i>교인 찾기 — 이름을 치면 교적부로 채웁니다</div>' +
      '<div class="vc-find">' +
      '<input id="vcq" type="text" value="' + esc(v.q) + '" placeholder="이름 또는 초성 (예: 유효석, ㅇㅎㅅ)" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="교인 이름 검색">' +
      '<button type="button" class="vc-bt go" data-vcb="search">찾기</button>' +
      '</div>' +
      '<p class="vc-stat">교적부 명부 ' + total.toLocaleString('ko-KR') + '명 연결됨 — 이 화면에서 이름·초성으로 찾습니다. 부부는 한 가정으로 묶여 함께 들어갑니다.</p>' +
      cur + hitList +
      '</div>' +

      /* ② 보관함 */
      '<div class="card-panel"><div id="vcArch">' + archHTML() + '</div></div>' +

      /* ③ 인쇄 방식 */
      '<div class="card-panel">' +
      '<div class="vc-sh"><i>2</i>인쇄 방식</div>' +
      '<div class="vc-bts">' +
      '<button type="button" class="vc-bt' + (v.mode === 'same' ? ' on' : '') + '" data-vcb="mode" data-vcv="same">두 장 똑같이 (2부)</button>' +
      (v.spName ? '<button type="button" class="vc-bt' + (v.mode === 'couple' ? ' on' : '') + '" data-vcb="mode" data-vcv="couple">부부 각각 (왼쪽 본인 · 오른쪽 배우자)</button>' : '') +
      '</div>' +
      '<div class="vc-bts mt">' +
      '<button type="button" class="vc-bt' + (v.pages !== 'front' ? ' on' : '') + '" data-vcb="pages" data-vcv="both">앞·뒤 양면 (2쪽)</button>' +
      '<button type="button" class="vc-bt' + (v.pages === 'front' ? ' on' : '') + '" data-vcb="pages" data-vcv="front">앞면만 (1쪽)</button>' +
      '</div>' +
      '<p class="vhint">Letter <b>가로</b> 한 장에 <b>같은 양식 2부</b>가 왼쪽·오른쪽으로 나옵니다. 가운데 점선으로 자르면 14 × 21.5cm 속지 두 장. 1쪽은 교적부, 2쪽은 뒷면 심방 기록이며, 양면 인쇄(짧은 쪽 넘김)로 뽑으면 앞뒤 타공 자리가 맞습니다.</p>' +
      '</div>' +

      /* ④ 교적부 내용 */
      '<div class="card-panel">' +
      '<div class="vc-sh"><i>3</i>교적부 내용' + (v.mode === 'couple' && v.R ? ' — 고칠 반을 고르세요' : '') + '</div>' +
      slotBtns +
      '<div class="vc-g">' + fld('성명(한글)', P + '.name') + fld('성명(영어)', P + '.nameEn') + '</div>' +
      '<div class="vc-g">' + fld('교인번호', P + '.mn') + fld('직분', P + '.role') + '</div>' +
      '<div class="vc-g">' + fld('집전화', P + '.home') + fld('휴대폰', P + '.mobile') + '</div>' +
      '<div class="vc-g g4">' + fld('생년 — 년', P + '.by') + fld('월', P + '.bm') + fld('일', P + '.bd') +
      '<label class="vc-gf"><span>음·양</span><select class="vc-sel" data-vcf="' + P + '.lunar" data-vcrerender="1" aria-label="음력·양력">' +
      '<option value="양"' + (v[P].lunar !== '음' ? ' selected' : '') + '>양</option>' +
      '<option value="음"' + (v[P].lunar === '음' ? ' selected' : '') + '>음</option></select></label>' +
      '</div>' +
      '<div class="vc-g">' + fld('주소 (도로명)', P + '.addr1') + fld('도시·주', P + '.addr2') + '</div>' +
      '<div class="vc-g g3">' + fld('ZIP', P + '.zip') + fld('인도자', P + '.inv') + fld('Tel (인도자)', P + '.tel') + '</div>' +
      '<div class="vc-g">' + fld('직업 및 사업체', P + '.job') + fld('사업체 주소 (도로명)', P + '.jaddr1') + '</div>' +
      '<div class="vc-g g3">' + fld('사업체 도시·주', P + '.jaddr2') + fld('사업체 ZIP', P + '.jzip') + '<span></span>' + '</div>' +
      '</div>' +

      /* ⑤ 하단 기록 */
      '<div class="card-panel">' +
      '<div class="vc-sh"><i>4</i>하단 기록 (도미 · 이전 교회 · 세례 · 비고)</div>' +
      '<div class="vc-g">' + fld('도미 — 년', P + '.tomiY') + fld('도미 — 월', P + '.tomiM') + '</div>' +
      fld('이전한국교회', P + '.prevKr') +
      fld('이전미국교회', P + '.prevUs') +
      fld('세례', P + '.bapt') +
      '<div class="vc-g">' + fld('비고 (첫 줄)', P + '.n1') + fld('비고 (둘째 줄)', P + '.n2') + '</div>' +
      fld('비고 (셋째 줄)', P + '.n3') +
      '</div>' +

      /* ⑥ 가족관계 */
      '<div class="card-panel">' +
      '<div class="vc-sh"><i>5</i>가족관계 표<small>교인번호가 같으면 한 가정</small></div>' +
      famRowsHTML(FP, fam) +
      '<div class="vc-bts mt">' +
      '<button type="button" class="vc-bt" data-vcb="famadd">＋ 줄 추가</button>' +
      '<button type="button" class="vc-bt ghost" data-vcb="famreset">명부대로 다시 채우기</button>' +
      '</div>' +
      '</div>' +

      /* ⑦ 오른쪽 칸 */
      '<div class="card-panel">' +
      '<div class="vc-sh"><i>6</i>오른쪽 칸 (사진 자리 / 참고)</div>' +
      '<label class="vc-ck"><input type="checkbox" data-vcf="' + P + '.photoBox" data-vcrerender="1"' + (v[P].photoBox ? ' checked' : '') + '> 빈 칸으로 두기 (사진 붙이는 자리)</label>' +
      '<label class="vc-gf" style="margin-top:8px"><span>참고 줄 (한 줄에 하나씩)</span>' +
      '<textarea class="vc-ta" rows="4" data-vcf="' + P + '.info" data-vca="1" placeholder="예: 교회 등록일: 2011년 3월 6일">' + esc((v[P].info || []).join('\n')) + '</textarea></label>' +
      '<p class="vc-stat">기본값은 교회 등록일·전도회·공동체·교구·순·순장·최근 심방일입니다. 사진을 붙이시려면 ‘빈 칸으로 두기’를 켜세요.</p>' +
      '</div>' +

      /* ⑧ 심방 기록 */
      (v.pages === 'both' ? '<div class="card-panel">' +
        '<div class="vc-sh"><i>7</i>심방 기록 (뒷면 2쪽 · 24줄)</div>' +
        recRowsHTML(v.recs) +
        '<div class="vc-bts mt">' +
        '<button type="button" class="vc-bt" data-vcb="recadd">＋ 줄 추가</button>' +
        '<button type="button" class="vc-bt ghost" data-vcb="recload">명부 심방기록 불러오기</button>' +
        '</div>' +
        '<p class="vc-stat">횟수는 인쇄할 때 자동으로 매겨집니다. 비워 두면 손으로 적는 빈 양식이 됩니다.</p>' +
        '</div>' : '') +

      /* ⑨ 글씨·출력 */
      '<div class="card-panel">' +
      '<div class="vc-sh"><i>8</i>글씨 — 크게 보고 크게 찍기</div>' +
      '<div class="vc-bts">' +
      '<span class="vc-fs"><button type="button" data-vcb="fs" data-vcv="-1" aria-label="글씨 작게">A−</button>' +
      '<span class="vc-fs-v">' + fs + '</span>' +
      '<button type="button" data-vcb="fs" data-vcv="1" aria-label="글씨 크게">A＋</button></span>' +
      '<select class="vc-sel" data-vcf="font" data-vcrerender="1" aria-label="글꼴">' + fontOpts + '</select>' +
      '</div>' +
      '<p class="vc-stat">글씨 크기 ' + fs + ' (기본 12, ' + FS_MIN + '~' + FS_MAX + ') · 글꼴 ' + esc(fontOf(v).label) + ' — 종이·PDF·인쇄·Word 에 그대로 들어갑니다. Word 는 Letter 한 장에 담기게 ' + DOCX_MAX_FS + '까지만 키웁니다.</p>' +
      '<div class="vc-bts mt">' +
      '<button type="button" class="vc-bt go" data-vcb="print">🖨 인쇄</button>' +
      '<button type="button" class="vc-bt" data-vcb="pdf">📄 PDF 저장</button>' +
      '<button type="button" class="vc-bt" data-vcb="docx">📝 Word 저장</button>' +
      '<button type="button" class="vc-bt" data-vcb="save">💾 보관함에 저장</button>' +
      '<button type="button" class="vc-bt ghost" data-vcb="blank">빈 양식</button>' +
      '</div>' +
      '</div>' +

      /* 미리보기 */
      '<div class="card-panel">' +
      '<div class="vc-sh"><i>9</i>미리보기<small>Letter 가로 · 실물과 같은 비율</small></div>' +
      '<div class="vc-prev" id="vcPrev"></div>' +
      '</div>' +

      '</div>';
  }
  function paintEditor() {
    if (!MOUNT) return;
    MOUNT.innerHTML = editorHTML();
    /* 편집 화면을 다시 그리면 미리보기 자리도 비므로, 비어 있으면 곧바로 다시 채운다 */
    var host = MOUNT.querySelector('#vcPrev');
    if (host && !host.childNodes.length) paintPreview();
  }

  /* ---------- 동작 ---------- */
  function touch() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      if (V().key) archSave(false);
      lsWrite();
      paintArchiveIfChanged();
    }, 600);
  }
  function doSearch(q) {
    var v = V();
    v.q = String(q == null ? '' : q).trim();
    lsWrite();
    paintEditor();
    paintPreview();
    var el = MOUNT && MOUNT.querySelector('#vcq');
    if (el) { try { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } catch (e) { } }
  }
  function pickPerson(m) {
    if (!m) return;
    var v = V();
    var nk = keyOf(m);
    /* 이미 그 교인의 교적부를 쓰고 있으면 고친 내용을 덮어쓰지 않는다 */
    if (v.key === nk && v.pid === m.i && v.L && (v.L.name || v.L.mn)) {
      if (recsAllBlank(v.recs)) {
        var fillCur = recsFromVisit(m);
        if (fillCur.length) { v.recs = fillCur; lsWrite(); archSave(false); }
      }
      paintEditor(); paintPreview();
      toast((m.n || '교적부') + ' — 작성 중인 교적부를 그대로 엽니다');
      return;
    }
    if (v.key && v.key !== nk) archSave(false);
    v.pid = m.i;
    v.pick = m.i;
    v.key = nk;
    v.archName = m.n || '';
    v.mn = m.mn || '';
    v.q = m.n || '';
    v.slot = 'l';
    v.mode = 'same';
    v.L = buildCard(m);
    v.famL = buildFam(m);
    var sp = spouseOf(m);
    v.spName = sp ? sp.n : '';
    if (sp) {
      v.R = buildCard(sp._only ? null : sp);
      if (sp._only) v.R.name = sp.n;
      v.famR = sp._only ? emptyFam() : buildFam(sp);
    } else {
      v.R = null;
      v.famR = emptyFam();
    }
    v.recs = recsFromVisit(m);
    /* 보관함에 저장해 둔 교적부에 손으로 고친 심방 기록이 있으면 덮어쓰지 않는다 */
    var savedE = (ARCH[nk] && ARCH[nk].data) ? ARCH[nk].data : null;
    if (savedE && Array.isArray(savedE.recs) && !recsAllBlank(savedE.recs)) v.recs = clone(savedE.recs);
    archSave(false);
    paintEditor();
    paintPreview();
    toast((m.n || '교적부') + ' 님의 교적부를 채웠습니다' + (sp ? ' (배우자 ' + sp.n + ')' : ''));
  }
  function newBlank() {
    var v = V();
    if (v.key) archSave(false);
    v.pid = -1; v.key = ''; v.archName = ''; v.mn = ''; v.q = ''; v.slot = 'l'; v.mode = 'same'; v.spName = '';
    v.L = blankCard(); v.R = null; v.famL = emptyFam(); v.famR = emptyFam(); v.recs = [];
    lsWrite(); paintEditor(); paintPreview(); paintArchive();
    toast('빈 교적부로 바꿨습니다');
  }

  /* ---------- 인쇄 ---------- */
  function pageRule(on) {
    var el = document.getElementById('vcPageRule');
    if (on) {
      if (!el) { el = document.createElement('style'); el.id = 'vcPageRule'; document.head.appendChild(el); }
      el.textContent = '@page{size:letter landscape;margin:0}';
    } else if (el && el.parentNode) { el.parentNode.removeChild(el); }
  }
  function printSheet() {
    var area = document.getElementById('vcard-area');
    if (!area) { toast('인쇄 영역을 찾지 못했습니다'); return; }
    area.innerHTML = pagesHTML();
    fitSheets(area);
    if (H && H.isStandaloneApp && H.isStandaloneApp()) { makePdf(); return; }
    document.body.classList.remove('vt-printing');
    document.body.classList.add('vc-printing');
    pageRule(true);
    var done = false;
    function cleanup() {
      if (done) return;
      done = true;
      window.removeEventListener('afterprint', cleanup);
      document.removeEventListener('afterprint', cleanup);
      setTimeout(function () { document.body.classList.remove('vc-printing'); pageRule(false); }, 600);
    }
    window.addEventListener('afterprint', cleanup);
    document.addEventListener('afterprint', cleanup);
    setTimeout(cleanup, 120000);
    try { window.print(); } catch (e) { cleanup(); makePdf(); }
  }

  /* ---------- PDF ---------- */
  function fileName(ext) {
    var v = V();
    var nm = String((v.L && v.L.name) || '빈양식').replace(/[\\/:*?"<>|]/g, '');
    var sp = (v.mode === 'couple' && v.R && v.R.name) ? '_' + String(v.R.name).replace(/[\\/:*?"<>|]/g, '') : '';
    return '심방교적부_' + nm + sp + '_' + ymd(new Date()) + '.' + ext;
  }
  function makePdf() {
    if (PDFBUSY) { toast('PDF를 만드는 중입니다 — 잠시만 기다려 주세요'); return; }
    if (!H || !H.ensurePdfLibs || !H.openDlg) { toast('PDF 도구를 찾지 못했습니다'); return; }
    PDFBUSY = true;
    var name = fileName('pdf');
    H.openDlg('<h3>심방 교적부 PDF</h3><p id="vcPdfMsg">Letter 가로 ' + (V().pages === 'both' ? '2쪽' : '1쪽') + ' PDF를 만드는 중입니다…</p>' +
      '<div class="dlg-actions"><button class="ghost" data-dlg="close">닫기</button></div>');
    var stage = document.createElement('div');
    stage.className = 'vc-stage';
    stage.innerHTML = pagesHTML();
    document.body.appendChild(stage);
    fitSheets(stage);
    var canvases = [];
    H.ensurePdfLibs().then(function () {
      var pages = stage.querySelectorAll('.vc-sheet');
      var chain = Promise.resolve();
      for (var i = 0; i < pages.length; i++) {
        (function (el, idx) {
          chain = chain.then(function () {
            var msg = document.getElementById('vcPdfMsg');
            if (msg) msg.textContent = 'PDF를 만드는 중입니다… (' + (idx + 1) + '/' + pages.length + '쪽)';
            return window.html2canvas(el, {
              scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false,
              width: 1056, height: 816, windowWidth: 1280, windowHeight: 1000, scrollX: 0, scrollY: 0
            }).then(function (c) { canvases.push(c); });
          });
        })(pages[i], i);
      }
      return chain;
    }).then(function () {
      var JsPDF = window.jspdf.jsPDF;
      var pdf = new JsPDF({ unit: 'mm', format: 'letter', orientation: 'landscape', compress: true });
      for (var i = 0; i < canvases.length; i++) {
        if (i) pdf.addPage('letter', 'landscape');
        pdf.addImage(canvases[i].toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, 279.4, 215.9, 'p' + i, 'FAST');
      }
      var blob = pdf.output('blob');
      if (stage.parentNode) stage.parentNode.removeChild(stage);
      PDFLAST = { blob: blob, name: name };
      PDFBUSY = false;
      var kb = Math.round(blob.size / 1024);
      var size = kb >= 1024 ? (kb / 1024).toFixed(1) + 'MB' : kb + 'KB';
      H.openDlg('<h3>심방 교적부 PDF</h3><p>' + canvases.length + '쪽 <b>Letter 가로</b> PDF <b>' + size + '</b>를 만들었습니다 — 왼쪽·오른쪽 반에 같은 교적부 2부.</p>' +
        '<p class="vhint">인쇄 — 용지 <b>Letter</b> · 방향 <b>가로</b> · 배율 <b>100%(실제 크기)</b> · 양면 <b>짧은 쪽 넘김</b> · 여백 없음</p>' +
        '<div class="dlg-actions"><button class="primary" data-dlg="vcPdfSave">PDF 저장 / 공유</button>' +
        '<button class="ghost" data-dlg="close">닫기</button></div>');
      if (!(H.isStandaloneApp && H.isStandaloneApp()) && H.pdfSave) {
        try { H.pdfSave(blob, name); } catch (e) { }
      }
    })['catch'](function (err) {
      if (stage.parentNode) stage.parentNode.removeChild(stage);
      PDFBUSY = false;
      H.openDlg('<h3>심방 교적부 PDF</h3><p>PDF를 만들지 못했습니다 — 인터넷 연결을 확인한 뒤 다시 시도해 주세요.' +
        (err && err.message ? '<br><span style="font-size:12px">(' + esc(err.message) + ')</span>' : '') + '</p>' +
        '<div class="dlg-actions"><button class="ghost" data-dlg="close">닫기</button></div>');
    });
  }

  /* ============================================================
     Word(.docx) — Letter 가로 · 2열 표로 왼쪽·오른쪽 2부
     (외부 라이브러리 없이 OOXML + 최소 ZIP 으로 묶습니다)
     ============================================================ */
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
  function concatU8(arrays) {
    var total = 0, i;
    for (i = 0; i < arrays.length; i++) total += arrays[i].length;
    var out = new Uint8Array(total), off = 0;
    for (i = 0; i < arrays.length; i++) { out.set(arrays[i], off); off += arrays[i].length; }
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

  var DX = (function () {
    var CM = 567, FONT = '바탕';
    function xesc(s) {
      return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/\u0000/g, '');
    }
    function cm(v) { return Math.round(v * CM); }
    function runs(text, o) {
      o = o || {};
      var rPr = ['<w:rFonts w:ascii="' + (o.font || FONT) + '" w:hAnsi="' + (o.font || FONT) + '" w:eastAsia="' + (o.font || FONT) + '" w:cs="' + (o.font || FONT) + '"/>'];
      if (o.b) rPr.push('<w:b/><w:bCs/>');
      if (o.spacing) rPr.push('<w:spacing w:val="' + Math.round(o.spacing * 20) + '"/>');
      if (o.sz) rPr.push('<w:sz w:val="' + Math.round(o.sz * 2) + '"/><w:szCs w:val="' + Math.round(o.sz * 2) + '"/>');
      if (o.u) rPr.push('<w:u w:val="single"/>');
      var pieces = String(text == null ? '' : text).split('\n'), inner = '';
      pieces.forEach(function (t, i) {
        if (i) inner += '<w:br/>';
        if (t !== '') inner += '<w:t xml:space="preserve">' + xesc(t) + '</w:t>';
      });
      if (!inner) inner = '<w:t xml:space="preserve"></w:t>';
      return '<w:r><w:rPr>' + rPr.join('') + '</w:rPr>' + inner + '</w:r>';
    }
    function p(content, o) {
      o = o || {};
      var pPr = [];
      if (o.keepNext) pPr.push('<w:keepNext/>');
      if (o.border) pPr.push('<w:pBdr><w:bottom w:val="' + (o.border.val || 'single') + '" w:sz="' + (o.border.sz || 6) + '" w:space="1" w:color="000000"/></w:pBdr>');
      var sp = [];
      if (o.before != null) sp.push('w:before="' + o.before + '"');
      if (o.after != null) sp.push('w:after="' + o.after + '"');
      if (o.line) sp.push('w:line="' + o.line + '" w:lineRule="' + (o.lineRule || 'auto') + '"');
      if (sp.length) pPr.push('<w:spacing ' + sp.join(' ') + '/>');
      if (o.align) pPr.push('<w:jc w:val="' + o.align + '"/>');
      var body;
      if (Array.isArray(content)) body = content.join('');
      else if (o.runs) body = content;
      else body = runs(content, o);
      return '<w:p>' + (pPr.length ? '<w:pPr>' + pPr.join('') + '</w:pPr>' : '') + body + '</w:p>';
    }
    function cell(c, ctx) {
      if (typeof c === 'string' || typeof c === 'number') c = { t: c };
      var tcPr = [];
      var w = c.w != null ? c.w : (ctx.widths ? ctx.widths[ctx.colIndex] : null);
      if (w != null) tcPr.push('<w:tcW w:w="' + cm(w) + '" w:type="dxa"/>');
      if (c.span) tcPr.push('<w:gridSpan w:val="' + c.span + '"/>');
      if (c.edges) {
        var eg = Object.keys(c.edges).map(function (k) {
          var v = c.edges[k];
          return '<w:' + k + ' w:val="' + (v ? (v[0] || 'single') : 'nil') + '" w:sz="' + (v ? (v[1] || 4) : 0) + '" w:space="0" w:color="000000"/>';
        }).join('');
        tcPr.push('<w:tcBorders>' + eg + '</w:tcBorders>');
      }
      var pad = ctx.pad != null ? ctx.pad : 40;
      tcPr.push('<w:tcMar><w:top w:w="' + pad + '" w:type="dxa"/><w:bottom w:w="' + pad + '" w:type="dxa"/><w:left w:w="' + pad + '" w:type="dxa"/><w:right w:w="' + pad + '" w:type="dxa"/></w:tcMar>');
      tcPr.push('<w:vAlign w:val="' + (c.valign || ctx.valign || 'center') + '"/>');
      var paras;
      if (c.paras) paras = c.paras;
      else {
        var sz = c.sz || ctx.sz || 9;
        var al = c.align || ctx.align || 'left';
        var txt = c.t == null ? '' : String(c.t);
        paras = txt.split('\n').map(function (t) {
          return p(t, { align: al, sz: sz, b: c.b, line: c.line || ctx.line, after: 0, before: 0 });
        });
      }
      return '<w:tc>' + (tcPr.length ? '<w:tcPr>' + tcPr.join('') + '</w:tcPr>' : '') + (paras.join('') || p('')) + '</w:tc>';
    }
    function table(rows, o) {
      o = o || {};
      var widths = o.widths || null;
      var ctx = { widths: widths, sz: o.sz || 9, align: o.align, pad: o.pad, valign: o.valign, line: o.line };
      var grid = widths ? '<w:tblGrid>' + widths.map(function (w) { return '<w:gridCol w:w="' + cm(w) + '"/>'; }).join('') + '</w:tblGrid>' : '';
      var borders;
      if (o.border === 'none') {
        borders = '<w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders>';
      } else {
        var sz = o.borderSz || 4, bs = 'single';
        borders = '<w:tblBorders>' + ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(function (k) {
          return '<w:' + k + ' w:val="' + bs + '" w:sz="' + sz + '" w:space="0" w:color="000000"/>';
        }).join('') + '</w:tblBorders>';
      }
      var tblPr = '<w:tblPr><w:tblW w:w="' + (widths ? cm(widths.reduce(function (a, b) { return a + b; }, 0)) : 0) + '" w:type="' + (widths ? 'dxa' : 'auto') + '"/>' +
        borders + '<w:tblLayout w:type="fixed"/>' +
        '<w:tblCellMar><w:top w:w="' + (o.pad != null ? o.pad : 40) + '" w:type="dxa"/><w:left w:w="' + (o.pad != null ? o.pad : 40) + '" w:type="dxa"/><w:bottom w:w="' + (o.pad != null ? o.pad : 40) + '" w:type="dxa"/><w:right w:w="' + (o.pad != null ? o.pad : 40) + '" w:type="dxa"/></w:tblCellMar>' +
        '</w:tblPr>';
      var body = rows.map(function (row) {
        var trPr = [];
        if (row.h) trPr.push('<w:trHeight w:val="' + row.h + '" w:hRule="' + (row.hRule || 'atLeast') + '"/>');
        if (row.header) trPr.push('<w:tblHeader/>');
        if (row.noSplit) trPr.push('<w:cantSplit/>');
        var cells = row.cells || row;
        var col = 0;
        var tcs = cells.map(function (c) {
          var out = cell(c, { widths: ctx.widths, sz: ctx.sz, align: ctx.align, pad: ctx.pad, valign: ctx.valign, line: ctx.line, colIndex: col });
          var span = (typeof c === 'object' && c.span) ? c.span : 1;
          col += span;
          return out;
        }).join('');
        return '<w:tr>' + (trPr.length ? '<w:trPr>' + trPr.join('') + '</w:trPr>' : '') + tcs + '</w:tr>';
      }).join('');
      return '<w:tbl>' + tblPr + grid + body + '</w:tbl>';
    }
    function pageBreak() { return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>'; }
    function sectXml(s) {
      var w = Math.round(s.w * 1440), h = Math.round(s.h * 1440);
      var m = s.margins || [1, 1, 1, 1];
      return '<w:sectPr><w:pgSz w:w="' + w + '" w:h="' + h + '"' + (s.landscape ? ' w:orient="landscape"' : '') + '/>' +
        '<w:pgMar w:top="' + Math.round(m[0] * 1440) + '" w:right="' + Math.round(m[1] * 1440) + '" w:bottom="' + Math.round(m[2] * 1440) + '" w:left="' + Math.round(m[3] * 1440) + '" w:header="720" w:footer="720" w:gutter="0"/>' +
        '<w:cols w:space="425"/><w:docGrid w:linePitch="240"/></w:sectPr>';
    }
    function build(opt) {
      opt = opt || {};
      var s = opt.sect || { w: 11, h: 8.5, landscape: true, margins: [0.2, 0, 0.14, 0] };
      var doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
        '<w:body>' + opt.body + sectXml(s) + '</w:body></w:document>';
      var sz = Math.round((opt.defaultSz || 9) * 2);
      var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
        '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="' + FONT + '" w:hAnsi="' + FONT + '" w:eastAsia="' + FONT + '" w:cs="' + FONT + '"/>' +
        '<w:sz w:val="' + sz + '"/><w:szCs w:val="' + sz + '"/><w:lang w:val="ko-KR" w:eastAsia="ko-KR"/></w:rPr></w:rPrDefault>' +
        '<w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:widowControl w:val="0"/></w:pPr></w:pPrDefault></w:docDefaults>' +
        '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
        '<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:tblPr><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="40" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="40" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>' +
        '</w:styles>';
      var contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
        '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
        '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
        '<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>' +
        '</Types>';
      var rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
        '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
        '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>' +
        '</Relationships>';
      var docRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
        '</Relationships>';
      var now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
      var core = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
        '<dc:title>' + xesc(opt.title || '심방 교적부') + '</dc:title><dc:creator>세리토스장로교회 교적부</dc:creator>' +
        '<cp:lastModifiedBy>세리토스장로교회 교적부</cp:lastModifiedBy><dcterms:created xsi:type="dcterms:W3CDTF">' + now + '</dcterms:created>' +
        '<dcterms:modified xsi:type="dcterms:W3CDTF">' + now + '</dcterms:modified></cp:coreProperties>';
      var app = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>세리토스장로교회 교적부</Application><Company>Cerritos Presbyterian Church</Company></Properties>';
      var bytes = buildZip([
        { name: '[Content_Types].xml', data: contentTypes },
        { name: '_rels/.rels', data: rootRels },
        { name: 'word/document.xml', data: doc },
        { name: 'word/styles.xml', data: styles },
        { name: 'word/_rels/document.xml.rels', data: docRels },
        { name: 'docProps/core.xml', data: core },
        { name: 'docProps/app.xml', data: app }
      ]);
      return new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    }
    return { setFont: function (f) { if (f) FONT = f; }, p: p, runs: runs, table: table, pageBreak: pageBreak, build: build };
  })();

  var E0 = { top: false, bottom: false, left: false, right: false };
  var EU = { top: false, left: false, right: false, bottom: ['single', 6] };
  var EW = { top: ['single', 6], bottom: ['single', 6], left: ['single', 6], right: ['single', 6] };

  function dims(v) {
    var fs = Math.min(fsNum(v), DOCX_MAX_FS);
    var k = fs / FS_DEF, pt = fs * 0.78;
    return {
      k: k, pt: pt,
      title: pt * 1.35, v: pt, l: pt * 0.86, t: pt * 0.8, th: pt * 0.76, bx: pt * 0.62, dt: pt * 0.66,
      rowF: 300, rowH: 420, rowLog: 360, boxH: 2400, sp: 160
    };
  }
  function Lb(t, K) { return { t: t, sz: K.l, align: 'right', edges: E0 }; }
  function Vv(t, K) { return { t: t == null ? '' : String(t), sz: K.v, edges: EU }; }

  function dxCard(c, fam, K) {
    var P = [], i;
    var birth = [c.by, '년 ', c.bm, '월 ', c.bd, '일 (', c.lunar === '음' ? '음' : '양', ')'].join('');
    P.push(DX.p('교 적 부', { align: 'center', sz: K.title, b: true, spacing: 5, after: 60 }));
    P.push(DX.p([DX.runs('교인번호: ', { sz: K.l }), DX.runs(' ' + (c.mn || '') + ' ', { sz: K.l, u: true })], { runs: true, align: 'right', after: 90 }));
    P.push(DX.table([
      { h: K.rowF, cells: [Lb('성명(한글):', K), Vv(c.name, K), Lb('집전화:', K), Vv(c.home, K)] },
      { h: K.rowF, cells: [Lb('(영어):', K), Vv(c.nameEn, K), Lb('휴대폰:', K), Vv(c.mobile, K)] },
      { h: Math.round(120 * K.k), cells: [{ t: '', edges: E0 }, { t: '', edges: E0 }, { t: '', edges: E0 }, { t: '', edges: E0 }] },
      { h: K.rowF, cells: [Lb('생년월일:', K), Vv(birth, K), Lb('직분:', K), Vv(c.role, K)] },
      { h: K.rowF, cells: [Lb('주소:', K), Vv(c.addr1, K), Lb('인도자:', K), Vv(c.inv, K)] },
      { h: K.rowF, cells: [Lb('', K), Vv(c.addr2, K), Lb('Tel:', K), Vv(c.tel, K)] },
      { h: K.rowF, cells: [Lb('ZIP:', K), Vv(c.zip, K), Lb('', K), { t: '', edges: E0 }] },
      { h: K.rowF, cells: [Lb('직업 및 사업체:', K), Vv(c.job, K), Lb('주소:', K), Vv(c.jaddr1, K)] },
      { h: K.rowF, cells: [Lb('', K), { t: '', edges: E0 }, Lb('', K), Vv(c.jaddr2, K)] },
      { h: K.rowF, cells: [Lb('', K), { t: '', edges: E0 }, Lb('ZIP:', K), Vv(c.jzip, K)] }
    ], { widths: [2.7, 3.3, 1.6, 4.17], border: 'none', pad: 30, sz: K.v }));

    P.push(DX.p('가 족 관 계', { align: 'center', sz: K.t, b: true, spacing: 4, before: 120, after: 50 }));
    var n = Math.max(6, famCount(fam));
    var frows = [{ h: Math.round(240 * K.k), header: true, cells: ['관계', '성 명', '생년월일', '세례', '직분', '비     고'].map(function (t) { return { t: t, sz: K.th, b: true, align: 'center' }; }) }];
    for (i = 0; i < n; i++) {
      var r = (fam && fam[i]) || emptyRow();
      frows.push({
        h: K.rowH, cells: [
          { t: r.rel || '', sz: K.t, align: 'center' }, { t: r.name || '', sz: K.v },
          { t: r.bday || '', sz: K.t, align: 'center' }, { t: r.bapt || '', sz: K.t, align: 'center' },
          { t: r.role || '', sz: K.t, align: 'center' }, { t: r.note || '', sz: K.t }
        ]
      });
    }
    P.push(DX.table(frows, { widths: [0.9, 1.9, 1.9, 0.9, 2.0, 4.17], border: 'single', borderSz: 6, pad: 20, sz: K.t }));

    var lp = [];
    function line(parts) {
      return DX.p(parts.map(function (pp) { return DX.runs(pp[0], { sz: K.v, u: !!pp[1] }); }).join(''), { runs: true, after: 40, line: 240 });
    }
    lp.push(line([['도미: ', 0], [' ' + (c.tomiY || '') + ' ', 1], [' 년 ', 0], [' ' + (c.tomiM || '') + ' ', 1], [' 월', 0]]));
    lp.push(line([['이전한국교회: ', 0], [' ' + (c.prevKr || '') + ' ', 1]]));
    lp.push(line([['이전미국교회: ', 0], [' ' + (c.prevUs || '') + ' ', 1]]));
    lp.push(line([['세례: ', 0], [' ' + (c.bapt || '') + ' ', 1]]));
    lp.push(line([['비고: ', 0], [' ' + (c.n1 || '') + ' ', 1]]));
    lp.push(line([['', 0], [' ' + (c.n2 || '') + ' ', 1]]));
    lp.push(line([['', 0], [' ' + (c.n3 || '') + ' ', 1]]));
    var info = c.photoBox ? [] : (c.info || []).filter(Boolean);
    var boxParas = info.length
      ? info.map(function (t) { return DX.p(t, { sz: K.bx, after: 30 }); })
      : [DX.p('', { sz: K.bx })];
    P.push(DX.table([{
      h: K.boxH, cells: [
        { paras: lp, valign: 'top', edges: E0 },
        { paras: boxParas, valign: 'top', edges: EW }
      ]
    }], { widths: [7.5, 4.27], border: 'none', pad: 40, sz: K.v }));

    var now = new Date();
    P.push(DX.p('', { sz: 8, before: K.sp, after: 0 }));
    P.push(DX.table([{
      cells: [
        { t: '', edges: E0 },
        {
          paras: [
            DX.p([DX.runs('CERRITOS PRESBYTERIAN CHURCH', { sz: K.dt * 0.7 })], { runs: true, align: 'center', after: 0 }),
            DX.p([DX.runs('세리토스장로교회', { sz: K.dt * 1.05, b: true })], { runs: true, align: 'center', after: 0 })
          ], edges: E0, valign: 'center'
        },
        {
          paras: [DX.p([DX.runs(now.getFullYear() + ' 년 ', { sz: K.dt }), DX.runs((now.getMonth() + 1) + ' 월 ', { sz: K.dt }), DX.runs(now.getDate() + ' 일', { sz: K.dt })], { runs: true, align: 'right' })],
          edges: E0, valign: 'bottom'
        }
      ]
    }], { widths: [2.6, 6.0, 3.17], border: 'none', pad: 0, sz: K.dt }));
    return P;
  }
  function dxLog(recs, K) {
    var P = [];
    P.push(DX.p('심 방 기 록', { align: 'center', sz: K.title * 0.92, b: true, spacing: 5, after: 90 }));
    var rows = [{ h: Math.round(260 * K.k), header: true, cells: ['횟수', '일자', '찬송', '성경', '심방인', '기도제목 및 기타'].map(function (t) { return { t: t, sz: K.th, b: true, align: 'center' }; }) }];
    for (var i = 0; i < LOG_ROWS; i++) {
      var r = (recs && recs[i]) || blankRec();
      rows.push({
        h: K.rowLog, cells: [
          { t: String(i + 1), sz: K.t, align: 'center' },
          { t: r.d || '', sz: K.t, align: 'center' },
          { t: r.h || '', sz: K.t, align: 'center' },
          { t: r.b || '', sz: K.t, align: 'center' },
          { t: r.w || '', sz: K.v, align: 'center' },
          { t: r.t || '', sz: K.t }
        ]
      });
    }
    P.push(DX.table(rows, { widths: [0.9, 1.5, 1.2, 1.6, 2.0, 4.57], border: 'single', borderSz: 6, pad: 20, sz: K.t }));
    return P;
  }
  function dxHalf(blocks, mirror) {
    return DX.table([{
      cells: [
        { paras: [DX.p('', { sz: 2 })] },
        { paras: blocks.concat([DX.p('', { sz: 2 })]) },
        { paras: [DX.p('', { sz: 2 })] }
      ]
    }], { widths: mirror ? [0.8, 11.77, 1.4] : [1.4, 11.77, 0.8], border: 'none', pad: 0, valign: 'top' });
  }
  function dxSheet(left, right, mirror) {
    return DX.table([{
      noSplit: true,
      cells: [
        { paras: [dxHalf(left, mirror), DX.p('', { sz: 2 })], valign: 'top', edges: { top: false, bottom: false, left: false, right: ['dashed', 6] } },
        { paras: [dxHalf(right, mirror), DX.p('', { sz: 2 })], valign: 'top', edges: E0 }
      ]
    }], { widths: [13.97, 13.97], border: 'none', pad: 0, valign: 'top' });
  }
  function docxBlob() {
    var v = V();
    DX.setFont(fontOf(v).docx);
    var K = dims(v);
    var body = dxSheet(dxCard(v.L, v.famL, K), dxCard(rightCard(v), rightFam(v), K), false);
    if (v.pages === 'both') {
      body += DX.p('', { sz: 1 }) + DX.pageBreak() +
        dxSheet(dxLog(v.recs, K), dxLog(v.mode === 'couple' ? [] : v.recs, K), true);
    }
    return DX.build({
      body: body, title: '심방 교적부', defaultSz: K.v,
      sect: { w: 11, h: 8.5, landscape: true, margins: [0.2, 0, 0.14, 0] }
    });
  }
  function saveBlob(blob, name, mime) {
    var file = null;
    try { file = new File([blob], name, { type: mime }); } catch (e) { file = null; }
    var can = false;
    if (file && navigator.share && navigator.canShare) {
      try { can = navigator.canShare({ files: [file] }); } catch (e) { can = false; }
    }
    if (can) {
      navigator.share({ files: [file], title: name }).then(function () {
        toast('Word 파일을 내보냈습니다 · ' + name);
      }, function (err) {
        if (err && err.name === 'AbortError') return;
        dl(blob, name);
      });
      return;
    }
    dl(blob, name);
  }
  function dl(blob, name) {
    try {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = name; a.rel = 'noopener';
      document.body.appendChild(a); a.click();
      setTimeout(function () {
        if (a.parentNode) a.parentNode.removeChild(a);
        URL.revokeObjectURL(url);
      }, 4000);
      toast('저장했습니다 · ' + name);
    } catch (e) { toast('저장하지 못했습니다 — 공유 버튼을 이용해 주세요'); }
  }
  function makeDocx() {
    if (DOCXBUSY) { toast('Word 파일을 만드는 중입니다'); return; }
    DOCXBUSY = true;
    try {
      var blob = docxBlob();
      var name = fileName('docx');
      DOCXBUSY = false;
      saveBlob(blob, name, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    } catch (e) {
      DOCXBUSY = false;
      toast('Word 파일을 만들지 못했습니다: ' + ((e && e.message) || '알 수 없음'));
    }
  }

  /* ---------- 이벤트 ---------- */
  function findPerson(pid, name, mn) {
    var all = rows(), i;
    if (pid != null && pid >= 0 && all[pid] && all[pid].n === name) return all[pid];
    for (i = 0; i < all.length; i++) if (mn && all[i].mn === mn && all[i].n === name) return all[i];
    for (i = 0; i < all.length; i++) if (all[i].n === name && (!mn || all[i].mn === mn)) return all[i];
    return null;
  }
  function onClick(e) {
    if (!MOUNT || !MOUNT.contains(e.target)) return;
    var btn = e.target.closest('[data-vcb]');
    if (!btn) return;
    var a = btn.getAttribute('data-vcb'), val = btn.getAttribute('data-vcv') || '';
    var v = V();
    if (a === 'search') {
      var q = MOUNT.querySelector('#vcq');
      doSearch(q ? q.value : v.q);
      return;
    }
    if (a === 'pick') {
      var m = rows()[parseInt(val, 10)];
      if (m) pickPerson(m);
      return;
    }
    if (a === 'archopen') { archOpen(val); return; }
    if (a === 'archdel') { DELARM = val; paintArchive(); return; }
    if (a === 'archcancel') { DELARM = ''; paintArchive(); return; }
    if (a === 'archdelok') { archDelete(val); return; }
    if (a === 'fs') {
      v.fs = Math.min(FS_MAX, Math.max(FS_MIN, fsNum(v) + (parseInt(val, 10) || 0)));
      lsWrite(); paintEditor(); paintPreview(); touch();
      return;
    }
    if (a === 'mode') {
      if (val === 'couple' && !v.R) { toast('배우자가 등록되어 있지 않습니다 — 혼자만 기입합니다'); return; }
      v.mode = val === 'couple' ? 'couple' : 'same';
      if (v.mode === 'same') v.slot = 'l';
      lsWrite(); paintEditor(); paintPreview(); touch();
      return;
    }
    if (a === 'pages') {
      v.pages = val === 'front' ? 'front' : 'both';
      lsWrite(); paintEditor(); paintPreview(); touch();
      return;
    }
    if (a === 'slot') {
      v.slot = (val === 'r' && v.R) ? 'r' : 'l';
      lsWrite(); paintEditor();
      return;
    }
    if (a === 'famadd') {
      var famArr = v.slot === 'r' && v.R ? v.famR : v.famL;
      if (famArr.length < 10) famArr.push(emptyRow()); else toast('가족관계 표는 10줄까지입니다');
      lsWrite(); paintEditor(); paintPreview(); touch();
      return;
    }
    if (a === 'famdel') {
      var arr2 = v.slot === 'r' && v.R ? v.famR : v.famL;
      var idx = parseInt(val, 10);
      if (arr2.length > 6) arr2.splice(idx, 1); else arr2.splice(idx, 1, emptyRow());
      lsWrite(); paintEditor(); paintPreview(); touch();
      return;
    }
    if (a === 'famreset') {
      var pm = findPerson(v.pid, v.archName, v.mn);
      if (!pm) { toast('명부에서 교인을 먼저 찾아 주세요'); return; }
      if (v.slot === 'r' && v.R) {
        var sp = spouseOf(pm);
        v.famR = (sp && !sp._only) ? buildFam(sp) : emptyFam();
        if (sp && !sp._only) v.R = buildCard(sp);
      } else {
        v.L = buildCard(pm);
        v.famL = buildFam(pm);
        v.spName = spouseOf(pm) ? spouseOf(pm).n : '';
      }
      lsWrite(); paintEditor(); paintPreview(); touch();
      toast('명부대로 다시 채웠습니다');
      return;
    }
    if (a === 'recadd') {
      if (v.recs.length < LOG_ROWS) v.recs.push(blankRec()); else toast('심방 기록은 ' + LOG_ROWS + '줄까지입니다');
      lsWrite(); paintEditor(); paintPreview(); touch();
      return;
    }
    if (a === 'recdel') {
      v.recs.splice(parseInt(val, 10), 1);
      lsWrite(); paintEditor(); paintPreview(); touch();
      return;
    }
    if (a === 'recload') {
      var pm2 = findPerson(v.pid, v.archName, v.mn);
      if (!pm2) { toast('명부에서 교인을 먼저 찾아 주세요'); return; }
      var recs = recsFromVisit(pm2);
      if (!recs.length) { toast(pm2.n + ' 님은 불러올 심방 기록(이 기기 기록 · 디모데 이력)이 없습니다'); return; }
      v.recs = recs;
      lsWrite(); paintEditor(); paintPreview(); touch();
      toast('심방 기록 ' + recs.length + '건을 불러왔습니다 (이 기기 기록 + 디모데 이력)');
      return;
    }
    if (a === 'save') { archSave(true); return; }
    if (a === 'blank') { newBlank(); return; }
    if (a === 'print') { printSheet(); return; }
    if (a === 'pdf') { makePdf(); return; }
    if (a === 'docx') { makeDocx(); return; }
  }
  function onInput(e) {
    var el = e.target;
    if (!el || !el.getAttribute || !el.getAttribute('data-vcf')) return;
    var path = el.getAttribute('data-vcf'), val;
    if (el.type === 'checkbox') val = el.checked;
    else if (el.getAttribute('data-vca') === '1') val = String(el.value).split('\n');
    else val = el.value;
    setPath(path, val);
    if (el.getAttribute('data-vcrerender') === '1') {
      lsWrite(); paintEditor(); paintPreview(); touch();
      return;
    }
    refreshPreview(180);
    touch();
  }
  function onKey(e) {
    if (!MOUNT || !MOUNT.contains(e.target)) return;
    if (e.key !== 'Enter') return;
    if (e.target && e.target.id === 'vcq') { e.preventDefault(); doSearch(e.target.value); }
  }
  function onDocClick(e) {
    var b = e.target.closest ? e.target.closest('[data-dlg="vcPdfSave"]') : null;
    if (!b) return;
    if (PDFLAST && H && H.pdfSave) { H.pdfSave(PDFLAST.blob, PDFLAST.name); if (H.closeDlg) H.closeDlg(); }
    else toast('먼저 PDF를 만들어 주세요');
  }
  function bindMount() {
    if (!MOUNT) return;
    if (!BOUND) {
      BOUND = true;
      MOUNT.addEventListener('click', onClick);
      MOUNT.addEventListener('input', onInput);
      MOUNT.addEventListener('change', onInput);
      MOUNT.addEventListener('keydown', onKey);
    }
    if (!DOCBOUND) {
      DOCBOUND = true;
      document.addEventListener('click', onDocClick, true);
      window.addEventListener('resize', function () { fitPreviewScale(); });
    }
  }

  /* ---------- 바깥에 내놓는 것 ---------- */
  function render(host) {
    if (host) { MOUNT = host; BOUND = false; }
    if (!MOUNT) return;
    bindMount();
    if (PENDING != null) {
      var m = rows()[PENDING];
      PENDING = null;
      if (m) { pickPerson(m); return; }
    }
    V();
    paintEditor();
    paintPreview();
  }
  function open(id) {
    var m = rows()[id];
    if (!m) return;
    if (MOUNT) pickPerson(m); else PENDING = id;
  }
  function initFor(host) {
    H = host || {};
    lsRead();
    V();
    bindMount();
  }
  function exportData() {
    return { v: 1, count: archCount(), items: clone(ARCH) || {} };
  }
  function importData(o) {
    if (!o || typeof o !== 'object') return 0;
    var src = o.items || o.arch || o;
    if (!src || typeof src !== 'object') return 0;
    var n = 0;
    Object.keys(src).forEach(function (k) {
      var e = src[k];
      if (!e || typeof e !== 'object' || !e.data) return;
      var cur = ARCH[k];
      if (cur && (cur.savedAt || 0) >= (e.savedAt || 0)) return;
      ARCH[k] = e; n++;
    });
    if (n) lsWrite();
    if (MOUNT) paintArchive();
    return n;
  }
  return {
    init: initFor, render: render, open: open,
    print: printSheet, pdf: makePdf, docx: makeDocx,
    exportData: exportData, importData: importData,
    count: archCount
  };
})();
