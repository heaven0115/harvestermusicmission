/* cat-vcard.js — 🗂️ 심방 교적부 (종이 양식 · Letter 가로 1장 = 왼쪽·오른쪽 같은 교적부 2부)
   1쪽 앞면 「교 적 부」 · 2쪽 뒷면 「심 방 기 록」(24줄) — 둘 다 좌우 2부.
   · 교인 이름(또는 초성)을 치면 교적부(/directory/)의 암호화된 교인 명부에서 찾아
     성명·교인번호·생년월일·직분·주소·전화·가족관계를 자동으로 채웁니다.
   · 부부면 가족관계 표에 배우자와 자녀가 함께 들어가고, 「부부 각각」을 고르면
     오른쪽 반이 배우자 카드가 됩니다. 혼자만 등록된 교인은 혼자만 기입됩니다.
   · 글씨 크기(기본 16)와 글꼴(명조·고딕·맑은 고딕)을 고를 수 있고, 지면·PDF·인쇄·DOCX 에 그대로 반영됩니다.
   · 이 파일에는 교인 개인정보가 들어 있지 않습니다 — 명부는 화면에서 그때 풉니다. */
(function () {
  'use strict';
  const CPC = window.CPC, UI = window.UI;
  const esc = CPC.esc, get = CPC.get, set = CPC.set, toast = CPC.toast, clone = CPC.clone;

  const SRC = '../directory/data.enc.json';
  const LOGO = (window.CPC_ASSETS && window.CPC_ASSETS.logo) || '';
  const LOG_ROWS = 24;
  const FS_MIN = 10, FS_MAX = 20, FS_DEF = 12;
  const FONTS = {
    myeongjo: { label: '명조 (바탕)', css: "'Noto Serif KR','Nanum Myeongjo',Batang,'바탕',serif", docx: '바탕' },
    gothic: { label: '고딕 (산돌다솔)', css: "'Noto Sans KR','Apple SD Gothic Neo','Malgun Gothic',sans-serif", docx: '산돌다솔 L' },
    malgun: { label: '맑은 고딕', css: "'Malgun Gothic','Apple SD Gothic Neo','Noto Sans KR',sans-serif", docx: '맑은 고딕' }
  };
  let DIR = null, DIRBUSY = false, DIRERR = '', BYMN = null;

  /* ── 교인 명부(교적부) 풀기 ────────────────── */
  function b64(s) {
    const bin = atob(s), n = bin.length, out = new Uint8Array(n);
    for (let i = 0; i < n; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  async function decrypt(blob, pass) {
    const km = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: b64(blob.salt), iterations: blob.iter, hash: 'SHA-256' },
      km, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(blob.iv), tagLength: 128 }, key, b64(blob.ct));
    return new TextDecoder().decode(plain);
  }
  function index() {
    BYMN = {};
    DIR.forEach((m, i) => {
      m._i = i;
      const k = String(m.mn || '');
      if (!k) return;
      (BYMN[k] || (BYMN[k] = [])).push(m);
    });
  }
  async function loadDir() {
    if (DIR || DIRBUSY) return;
    DIRBUSY = true; DIRERR = '';
    try {
      const pass = window.CPC_PASS;
      if (!pass) throw new Error('nopw');
      if (!(window.crypto && crypto.subtle)) throw new Error('nocrypto');
      const res = await fetch(SRC, { cache: 'no-store', credentials: 'omit' });
      if (!res.ok) throw new Error('http:' + res.status);
      const arr = JSON.parse(await decrypt(await res.json(), pass));
      if (!Array.isArray(arr) || !arr.length) throw new Error('format');
      DIR = arr; index();
    } catch (e) {
      const m = String((e && e.message) || e);
      DIRERR = m === 'nopw' ? '앱 잠금을 먼저 풀어 주세요.'
        : m === 'format' ? '교인 명부 형식이 다릅니다.'
          : m.indexOf('http:') === 0 ? '교인 명부를 불러오지 못했습니다 (' + m.slice(5) + ').'
            : '교인 명부를 열지 못했습니다 — 교적부(/directory/)와 같은 비밀번호인지 확인해 주세요.';
    }
    DIRBUSY = false;
    try { CPC.renderEditor(); CPC.renderPreview(); } catch (e) { }
  }

  /* ── 글자 다루기 ───────────────────────────── */
  function norm(s) { return String(s == null ? '' : s).replace(/\s+/g, '').toLowerCase(); }
  const CS = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
  function chosung(s) {
    return Array.from(String(s || '')).map(ch => {
      const c = ch.charCodeAt(0);
      if (c >= 0xAC00 && c <= 0xD7A3) return CS[Math.floor((c - 0xAC00) / 588)];
      return ch;
    }).join('');
  }
  function search(q) {
    const n = norm(q);
    if (!n || !DIR) return [];
    const out = [], seen = {};
    const push = m => { if (seen[m._i]) return; seen[m._i] = 1; out.push(m); };
    DIR.forEach(m => { if (norm(m.n) === n) push(m); });
    DIR.forEach(m => { const x = norm(m.n); if (x !== n && x.indexOf(n) === 0) push(m); });
    DIR.forEach(m => { const x = norm(m.n); if (x !== n && x.indexOf(n) > 0) push(m); });
    if (out.length < 8) {
      DIR.forEach(m => { if (chosung(m.n).indexOf(n) === 0) push(m); });
      DIR.forEach(m => { if (chosung(m.n).indexOf(n) > 0) push(m); });
    }
    return out.slice(0, 20);
  }
  function relOf(x) {
    const s = String((x && x.hr) || '').replace(/\s+/g, ' ').trim();
    const parts = s.split(/\s*의\s*/);
    const r = (parts.length > 1 ? parts[parts.length - 1] : '').trim();
    if (!r || r === '본인') return '';
    return r.replace(/\s*\d+$/, '');
  }
  function pad2(v) { return (v < 10 ? '0' : '') + v; }
  function mmddyyyy(iso) {
    if (!iso) return '';
    const p = String(iso).split('-');
    if (p.length < 3) return p[0] || '';
    return pad2(+p[1]) + '/' + pad2(+p[2]) + '/' + p[0];
  }
  function korYMD(iso) {
    if (!iso) return '';
    const p = String(iso).split('-');
    if (p.length < 3) return p[0] + '년';
    return (+p[1]) + '월 ' + (+p[2]) + '일 ' + p[0] + '년';
  }
  /* 미국 주소 → 1줄(도로명) · 2줄(도시 주) · ZIP */
  const SUF = /^(ST|STREET|AVE|AV|AVENUE|DR|DRIVE|RD|ROAD|BLVD|BOULEVARD|LN|LANE|WAY|CT|COURT|PL|PLACE|TRL|TRAIL|CIR|CIRCLE|HWY|PKWY|PARKWAY|TER|TERRACE|LOOP|PATH|WY|SQ|PT|EXPY|PLZ|MALL|RUN|XING)$/;
  const UNIT = /^(#.*|APT|APARTMENT|UNIT|STE|SUITE|BLDG|FL|RM|SPACE|SPC)$/;
  function splitAddr(raw) {
    const out = { l1: '', l2: '', zip: '' };
    let ad = String(raw || '').replace(/\s+/g, ' ').trim();
    if (!ad || ad === '미정' || ad === '없음' || ad === '-') return out;
    const mz = ad.match(/(?:^|\s)(\d{5})(-\d{4})?$/);
    if (mz) { out.zip = mz[1] + (mz[2] || ''); ad = ad.slice(0, mz.index).trim(); }
    const tok = ad.replace(/,/g, ' ').replace(/\s+/g, ' ').trim().split(' ');
    let st = '';
    if (tok.length > 1 && /^[A-Za-z]{2}$/.test(tok[tok.length - 1])) st = tok.pop().toUpperCase();
    let si = -1;
    for (let i = 0; i < tok.length; i++) {
      if (SUF.test(tok[i].replace(/\./g, '').toUpperCase())) si = i;
    }
    if (si < 0) {
      if (tok.length >= 3 && !/^[0-9#]/.test(tok[tok.length - 1])) out.l2 = (tok.pop() + (st ? ' ' + st : '')).trim();
      out.l1 = tok.join(' ');
      if (!out.l2 && st) out.l2 = st;
      return out;
    }
    let end = si;
    while (end + 1 < tok.length && UNIT.test(tok[end + 1].toUpperCase())) {
      const w = tok[end + 1].toUpperCase();
      end++;
      if (!/^#/.test(w) && /^[0-9A-Za-z-]{1,6}$/.test(tok[end + 1] || '')) end++;
    }
    out.l1 = tok.slice(0, end + 1).join(' ');
    out.l2 = (tok.slice(end + 1).join(' ') + (st ? ' ' + st : '')).trim() || st;
    return out;
  }

  /* ── 카드 만들기 ───────────────────────────── */
  function emptyRow() { return { rel: '', name: '', bday: '', bapt: '', role: '', note: '' }; }
  function emptyFam() { const a = []; for (let i = 0; i < 6; i++) a.push(emptyRow()); return a; }
  function blankRec() { return { d: '', h: '', b: '', w: '', t: '' }; }
  function households(m) {
    if (!m || !m.mn || !BYMN) return [m].filter(Boolean);
    const list = BYMN[String(m.mn)] || [];
    return list.length ? list : [m];
  }
  function spouseOf(m) {
    if (!m) return null;
    const hh = households(m).filter(x => x !== m);
    const byRel = hh.find(x => {
      const r = relOf(x);
      return r === '처' || r === '남편' || r === '아내' || r === '부' || r === '배우자';
    });
    if (byRel) return byRel;
    const sp = String(m.sp || '').split(/\s+/)[0];
    if (!sp) return null;
    return hh.find(x => norm(x.n) === norm(sp)) || { n: sp, _only: true };
  }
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
  function buildCard(m) {
    const c = blankCard();
    if (!m) return c;
    const ad = splitAddr(m.ad);
    const b = String(m.b || '').split('-');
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
    const info = [];
    const rel = [m.c, m.d, m.g].filter(Boolean).join(' ');
    if (m.rd) info.push('교회 등록일: ' + korYMD(m.rd));
    if (rel) info.push('공동체·교구·순: ' + rel);
    if (m.ld) info.push('순장: ' + m.ld);
    if (m.vd) info.push('최근 심방일: ' + korYMD(m.vd));
    c.info = info;
    return c;
  }
  function buildFam(m) {
    const rows = [];
    if (m) {
      const sp = spouseOf(m);
      if (sp) {
        const spRel = relOf(sp) || (sp.s === '여' ? '처' : '남편');
        rows.push({
          rel: spRel, name: sp.n || '', bday: sp.b ? mmddyyyy(sp.b) : (sp.by || ''),
          bapt: '', role: sp.rs || sp.r || '', note: sp.p1 || ''
        });
      }
      const rest = households(m).filter(x => x !== m && x !== sp)
        .sort((a, b) => String(a.b || a.by || '').localeCompare(String(b.b || b.by || '')));
      rest.forEach(x => rows.push({
        rel: relOf(x) || '가족', name: x.n || '', bday: x.b ? mmddyyyy(x.b) : (x.by || ''),
        bapt: '', role: x.rs || x.r || '', note: x.p1 || ''
      }));
    }
    while (rows.length < 6) rows.push(emptyRow());
    return rows.slice(0, 10);
  }
  function famCount(fam) {
    return (fam || []).filter(r => r && (r.rel || r.name || r.bday || r.role || r.note)).length;
  }

  /* ── 보관함 (가정별 저장) ─────────────────────
     교인(교인번호)별로 작성한 교적부·심방기록을 이 기기(localStorage)에 쌓아 두고,
     목록에서 눌러 언제든 이어서 고치고 다시 출력한다. 상단 ⇅ 백업 JSON에도 함께 담긴다. */
  let ARCHTIMER = null, DELARM = '';
  function personKey(m) {
    if (!m) return '';
    if (m.mn) return 'h:' + m.mn;
    return 'p:' + norm(m.n) + '|' + String(m.b || m.by || '');
  }
  function archKeyNow(v) {
    if (v && v.archKey) return v.archKey;
    const mn = String((v.L && v.L.mn) || v.mn || '').trim();
    if (mn) return 'h:' + mn;
    const nm = String((v.L && v.L.name) || '').trim();
    if (!nm) return '';
    return 'p:' + norm(nm) + '|' + String(v.L.by || '');
  }
  function archSub(v) {
    const parts = [];
    (v.famL || []).forEach(r => { if (r && r.name) parts.push((r.rel ? r.rel + ' ' : '') + r.name); });
    return parts.slice(0, 4).join(' · ');
  }
  function snapshot(v) {
    return {
      L: clone(v.L) || blankCard(), R: v.R ? clone(v.R) : null,
      famL: clone(v.famL) || emptyFam(), famR: clone(v.famR) || emptyFam(),
      recs: clone(v.recs) || [], mode: v.mode, pages: v.pages, fs: v.fs, font: v.font,
      slot: v.slot, spName: v.spName || '', mn: v.mn || ''
    };
  }
  function archList() {
    const v = V(), a = v.arch;
    return Object.keys(a || {}).filter(k => a[k] && a[k].data)
      .sort((x, y) => (a[y].savedAt || 0) - (a[x].savedAt || 0));
  }
  function archSave(announce) {
    const v = V();
    const k = archKeyNow(v);
    if (!k) { if (announce) toast('먼저 교인을 찾아 채워 주세요', '', 2600); return false; }
    const L = v.L || {};
    if (!String(L.name || '').trim() && !String(L.mn || '').trim()) {
      if (announce) toast('성명이나 교인번호를 먼저 적어 주세요', '', 2600); return false;
    }
    v.archKey = k;
    if (!v.archName) v.archName = L.name || '';
    v.mn = L.mn || v.mn || '';
    v.arch[k] = {
      key: k, name: v.archName || L.name || '(이름 없음)', mn: v.mn,
      sub: archSub(v), savedAt: Date.now(), data: snapshot(v)
    };
    CPC.save(true);
    if (announce) toast('보관함에 저장했습니다 — ' + v.arch[k].name, 'ok', 2200);
    return true;
  }
  function archOpen(k) {
    const v = V(), e = (v.arch || {})[k];
    if (!e || !e.data) return;
    if (v.archKey && v.archKey !== k) archSave(false);
    const d = e.data;
    v.archKey = k;
    v.archName = e.name || '';
    v.mn = e.mn || '';
    v.q = (d.L && d.L.name) || e.name || '';
    v.L = Object.assign(blankCard(), clone(d.L) || {});
    v.R = d.R ? clone(d.R) : null;
    v.famL = (Array.isArray(d.famL) && d.famL.length) ? clone(d.famL) : emptyFam();
    v.famR = (Array.isArray(d.famR) && d.famR.length) ? clone(d.famR) : emptyFam();
    v.recs = clone(d.recs) || [];
    v.mode = (d.mode === 'couple' && v.R) ? 'couple' : 'same';
    v.pages = d.pages === 'front' ? 'front' : 'both';
    v.fs = fsNum({ fs: d.fs });
    v.font = FONTS[d.font] ? d.font : 'myeongjo';
    v.slot = (d.slot === 'r' && v.R) ? 'r' : 'l';
    v.spName = d.spName || '';
    DELARM = '';
    CPC.save(true);
  }
  function dtText(ms) {
    if (!ms) return '';
    const d = new Date(ms);
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function archHTML() {
    const v = V();
    const keys = archList();
    const cur = v.archKey || '';
    let h = `<div class="vc-stat">이 기기에만 저장되고, 교인을 바꾸면 지금 쓰던 교적부가 자동으로 담깁니다. 상단 ⇅ 백업에도 함께 들어갑니다.</div>
      <div class="row" style="margin-top:6px">
        <button type="button" class="btn sm primary" data-act="vArchSave">💾 보관함에 저장</button>
        <span class="vc-stat" style="margin:0">${keys.length ? keys.length + '가정 저장됨' : '아직 보관한 교적부가 없습니다'}</span>
      </div>`;
    if (!keys.length) return h + `<div class="note" style="margin-top:8px">교인을 찾아 채운 뒤 <b>[💾 보관함에 저장]</b>을 누르면 가정별로 쌓이고, 목록에서 눌러 언제든 이어서 고치고 다시 출력할 수 있습니다.</div>`;
    h += '<div class="vc-arch">' + keys.map(k => {
      const e = v.arch[k];
      const ops = (DELARM === k)
        ? `<button type="button" class="btn sm danger" data-act="vArchDelOk" data-v="${esc(k)}">정말 삭제</button><button type="button" class="btn sm" data-act="vArchCancel">취소</button>`
        : `<button type="button" class="btn sm" data-act="vArchOpen" data-v="${esc(k)}">열기</button><button type="button" class="btn sm ghost" data-act="vArchDel" data-v="${esc(k)}" aria-label="보관함에서 삭제">✕</button>`;
      const sub = [e.sub, e.mn ? '교인번호 ' + e.mn : ''].filter(Boolean).join(' · ') || '저장한 교적부';
      return `<div class="vc-arch-row${k === cur ? ' on' : ''}">
        <span class="vc-arch-nm"><b>${esc(e.name)}</b><small>${esc(sub)}</small></span>
        <span class="vc-arch-dt">${esc(dtText(e.savedAt))}</span>
        <span class="vc-arch-op">${ops}</span></div>`;
    }).join('') + '</div>';
    return h;
  }
  /* 글자를 칠 때마다 저장 — 0.7초 쉬면 그 가정의 교적부로 다시 담는다 */
  function archTouch() {
    let v;
    try { v = get('vcard'); } catch (e) { return; }
    if (!v || !v.archKey) return;
    clearTimeout(ARCHTIMER);
    ARCHTIMER = setTimeout(function () { try { archSave(false); } catch (e) { } }, 700);
  }
  document.addEventListener('input', function (e) {
    const el = e.target;
    if (!el || !el.dataset || !el.dataset.path) return;
    const p = el.dataset.path;
    if (p.indexOf('vcard.') !== 0) return;
    if (p.indexOf('vcard.arch') === 0 || p === 'vcard.q') return;
    archTouch();
  }, true);
  document.addEventListener('change', function (e) {
    const el = e.target;
    if (!el || !el.dataset || !el.dataset.path) return;
    if (el.dataset.path.indexOf('vcard.') !== 0) return;
    archTouch();
  }, true);

  /* ── 상태 ─────────────────────────────────── */
  function V() {
    let v = get('vcard');
    if (!v || typeof v !== 'object' || Array.isArray(v)) {
      v = {
        q: '', pick: -1, mode: 'same', slot: 'l', pages: 'both',
        fs: FS_DEF, font: 'myeongjo',
        L: blankCard(), R: null, famL: emptyFam(), famR: emptyFam(), recs: [], spName: '',
        archKey: '', archName: '', mn: '', arch: {}
      };
      set('vcard', v);
    }
    if (!v.L) v.L = blankCard();
    if (!Array.isArray(v.famL)) v.famL = emptyFam();
    if (!Array.isArray(v.famR)) v.famR = emptyFam();
    if (!Array.isArray(v.recs)) v.recs = [];
    if (!v.pages) v.pages = 'both';
    if (!v.mode) v.mode = 'same';
    if (!v.slot) v.slot = 'l';
    if (!v.font || !FONTS[v.font]) v.font = 'myeongjo';
    /* 보관함(가정별 저장) */
    if (typeof v.archKey !== 'string') v.archKey = '';
    if (typeof v.archName !== 'string') v.archName = '';
    if (typeof v.mn !== 'string') v.mn = '';
    if (!v.arch || typeof v.arch !== 'object' || Array.isArray(v.arch)) v.arch = {};
    /* 보관함이 생기기 전에 쓰던 교적부도 그 가정의 열쇠를 붙여 이어서 담는다 */
    if (!v.archKey && v.L) {
      const mn0 = String(v.L.mn || '').trim(), nm0 = String(v.L.name || '').trim();
      if (mn0 || nm0) {
        v.archKey = mn0 ? 'h:' + mn0 : 'p:' + norm(nm0) + '|' + String(v.L.by || '');
        if (!v.archName) v.archName = nm0;
      }
    }
    /* 2026-12-10: 기본 글씨를 원래 크기(12)로 되돌림 — 예전에 저장된 16은 한 번만 새 기본값으로 */
    if (v.fsVer !== 2) { v.fs = FS_DEF; v.fsVer = 2; }
    if (!v.fs) v.fs = FS_DEF;
    if (v.slot === 'r' && !v.R) v.slot = 'l';
    return v;
  }
  function fsNum(v) {
    const n = Math.round(Number((v && v.fs) || FS_DEF));
    return Math.min(FS_MAX, Math.max(FS_MIN, isFinite(n) ? n : FS_DEF));
  }
  function fontOf(v) { return FONTS[(v && v.font) || 'myeongjo'] || FONTS.myeongjo; }
  function rightCard(v) { return (v.mode === 'couple' && v.R) ? v.R : v.L; }
  function rightFam(v) { return (v.mode === 'couple' && v.R) ? v.famR : v.famL; }

  /* ── 지면(미리보기) ───────────────────────── */
  function field(label, val, cls) {
    return '<div class="vc-f"><span class="vc-l">' + label + '</span>' +
      '<span class="vc-v' + (cls ? ' ' + cls : '') + '">' + (val == null ? '' : val) + '</span></div>';
  }
  function addrBlock(c, key) {
    return '<div class="vc-addr">' +
      '<div class="vc-f"><span class="vc-l">주소:</span><span class="vc-v">' + esc(c[key + '1']) + '</span></div>' +
      '<div class="vc-f vc-zip"><span class="vc-v">' + esc(c[key + '2']) + '</span>' +
      '<span class="vc-zl">ZIP</span><span class="vc-zvv">' + esc(c[key === 'jaddr' ? 'jzip' : 'zip']) + '</span></div></div>';
  }
  function famTable(fam) {
    const body = (fam || []);
    const n = Math.max(6, famCount(body));
    let rows = '';
    for (let k = 0; k < n; k++) {
      const r = body[k] || emptyRow();
      rows += '<tr><td class="c">' + esc(r.rel) + '</td><td>' + esc(r.name) + '</td>' +
        '<td class="c">' + esc(r.bday) + '</td><td class="c">' + esc(r.bapt) + '</td>' +
        '<td class="c">' + esc(r.role) + '</td><td>' + esc(r.note) + '</td></tr>';
    }
    return '<table class="vc-t' + (n > 6 ? ' t-many' : '') + '"><colgroup>' +
      '<col style="width:8%"><col style="width:16%"><col style="width:16%"><col style="width:7%"><col style="width:17%"><col>' +
      '</colgroup><thead><tr><th>관계</th><th>성 명</th><th>생년월일</th><th>세례</th><th>직분</th>' +
      '<th>비&nbsp;&nbsp;&nbsp;&nbsp;고</th></tr></thead><tbody>' + rows + '</tbody></table>';
  }
  function cardHtml(c, fam) {
    c = c || blankCard();
    const lunar = c.lunar === '음' ? '음' : '양';
    const birth = '<span class="vc-bd"><b class="y">' + esc(c.by) + '</b><em>년</em>' +
      '<b class="m">' + esc(c.bm) + '</b><em>월</em><b class="d">' + esc(c.bd) + '</b><em>일</em>' +
      '<span class="vc-lun"><i class="' + (lunar === '음' ? 'on' : '') + '">음</i>' +
      '<i class="' + (lunar === '양' ? 'on' : '') + '">양</i></span></span>';
    const cell = (r, col, inner, span) =>
      '<div style="grid-row:' + r + (span ? ' / span ' + span : '') + ';grid-column:' + col + '">' + inner + '</div>';
    const now = new Date();
    const info = (c.info || []).filter(Boolean);
    const box = c.photoBox ? '' : info.map(t => '<div>' + esc(t) + '</div>').join('');
    return '<h1 class="vc-title">교 적 부</h1>' +
      '<div class="vc-no"><span class="vc-l">교인번호:</span><span class="vc-v num">' + esc(c.mn) + '</span></div>' +
      '<div class="vc-grid">' +
      cell(1, 1, field('성명(한글):', esc(c.name))) +
      cell(1, 2, field('집전화:', esc(c.home))) +
      cell(2, 1, field('(영어):', esc(c.nameEn))) +
      cell(2, 2, field('휴대폰:', esc(c.mobile))) +
      cell(3, 1, '<div class="vc-gap"></div>') +
      cell(3, 2, '<div class="vc-gap"></div>') +
      cell(4, 1, '<div class="vc-f"><span class="vc-l">생년월일:</span>' + birth + '</div>') +
      cell(4, 2, field('직분:', esc(c.role))) +
      cell(5, 1, addrBlock(c, 'addr'), 2) +
      cell(5, 2, field('인도자:', esc(c.inv))) +
      cell(6, 2, field('Tel:', esc(c.tel))) +
      cell(7, 1, field('직업 및 사업체:', esc(c.job))) +
      cell(7, 2, addrBlock(c, 'jaddr'), 2) +
      '</div>' +
      '<div class="vc-sec-t">가 족 관 계</div>' + famTable(fam) +
      '<div class="vc-bottom"><div class="vc-bl">' +
      '<div class="vc-f"><span class="vc-l">도미:</span><span class="vc-v" style="max-width:5.4em">' + esc(c.tomiY) + '</span>' +
      '<span class="vc-l">년</span><span class="vc-v" style="max-width:4em">' + esc(c.tomiM) + '</span>' +
      '<span class="vc-l">월</span></div>' +
      field('이전한국교회:', esc(c.prevKr)) +
      field('이전미국교회:', esc(c.prevUs)) +
      field('세례:', esc(c.bapt)) +
      field('비고:', esc(c.n1)) +
      '<div class="vc-lines"><i>' + esc(c.n2) + '</i><i>' + esc(c.n3) + '</i></div>' +
      '</div>' +
      '<div class="vc-box">' + box + '</div></div>' +
      '<div class="vc-foot"><div class="vc-logo">' +
      (LOGO ? '<img src="' + LOGO + '" alt="">' : '<span class="vc-lt"><span class="en">CERRITOS PRESBYTERIAN CHURCH</span><span class="kr">세리토스장로교회</span></span>') +
      '</div><div class="vc-date"><b>' + now.getFullYear() + '</b> 년 <b>' + (now.getMonth() + 1) + '</b> 월 <b>' + now.getDate() + '</b> 일</div></div>';
  }
  function logHtml(recs) {
    let rows = '';
    for (let i = 0; i < LOG_ROWS; i++) {
      const r = (recs && recs[i]) || blankRec();
      rows += '<tr><td class="c">' + (i + 1) + '</td><td class="c">' + esc(r.d) + '</td>' +
        '<td class="c">' + esc(r.h) + '</td><td class="c">' + esc(r.b) + '</td>' +
        '<td class="c">' + esc(r.w) + '</td><td class="vc-note"><div>' + esc(r.t) + '</div></td></tr>';
    }
    return '<div class="vc-log-t">심 방 기 록</div>' +
      '<table class="vc-t vc-log"><colgroup><col style="width:7%"><col style="width:11%"><col style="width:9%">' +
      '<col style="width:12%"><col style="width:15%"><col></colgroup>' +
      '<thead><tr><th>횟수</th><th>일자</th><th>찬송</th><th>성경</th><th>심방인</th>' +
      '<th>기도제목 및 기타</th></tr></thead><tbody>' + rows + '</tbody></table>';
  }
  function sheetHtml(left, right, cut, back) {
    return '<div class="vc-sheet' + (back ? ' vc-sheet-b' : '') + '">' +
      '<div class="vc-half ' + (back ? 'vc-b ' : '') + 'vc-l"><div class="vc-fit">' + left + '</div></div>' +
      '<div class="vc-half ' + (back ? 'vc-b ' : '') + 'vc-r"><div class="vc-fit">' + right + '</div></div>' +
      cut + '</div>';
  }
  function preview() {
    const v = V();
    const fs = fsNum(v), f = fontOf(v);
    const cut = '<div class="vc-cut" aria-hidden="true"><i class="t">✂</i><i class="b">✂</i></div>';
    const style = { cls: 'pg-vcard', w: 279.4, h: 215.9 };
    const pages = [Object.assign({}, style, {
      html: sheetHtml(cardHtml(v.L, v.famL), cardHtml(rightCard(v), rightFam(v)), cut, false)
        .replace('<div class="vc-sheet', '<div style="--fs:' + fs + 'px;font-family:' + f.css + '" class="vc-sheet')
    })];
    if (v.pages === 'both') {
      pages.push(Object.assign({}, style, {
        html: sheetHtml(logHtml(v.recs), logHtml(v.mode === 'couple' ? [] : v.recs), cut, true)
          .replace('<div class="vc-sheet', '<div style="--fs:' + fs + 'px;font-family:' + f.css + '" class="vc-sheet')
      }));
    }
    scheduleFit();
    return pages;
  }
  /* 글씨가 커서 속지 한 장을 넘칠 때만 살짝 줄여 넣는다(기본 16에서는 그대로) */
  let fitTimer = null;
  function scheduleFit() {
    clearTimeout(fitTimer);
    fitTimer = setTimeout(fitCards, 50);
    setTimeout(fitCards, 400);
    try { if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitCards); } catch (e) { }
  }
  function fitCards() {
    const st = document.getElementById('previewStage');
    if (!st) return;
    Array.from(st.querySelectorAll('.vc-half')).forEach(half => {
      const box = half.querySelector('.vc-fit');
      if (!box) return;
      box.style.transform = ''; box.style.width = '';
      const cs = getComputedStyle(half);
      const avail = half.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 1;
      let need = box.offsetHeight;
      let sc = 1;
      for (let i = 0; i < 3 && need > avail + 2 && sc > 0.72; i++) {
        sc = Math.max(0.72, sc * (avail / need) * 0.995);
        box.style.transform = 'scale(' + sc + ')';
        box.style.width = (100 / sc) + '%';
        need = box.offsetHeight;
      }
      if (sc < 1) box.style.transformOrigin = 'top left';
    });
  }

  /* ── DOCX (Letter 가로 · 2열 표로 좌우 2부) ── */
  const E0 = { top: false, bottom: false, left: false, right: false };
  const EU = { top: false, left: false, right: false, bottom: ['single', 6] };
  const EW = { top: ['single', 6], bottom: ['single', 6], left: ['single', 6], right: ['single', 6] };

  /* 워드(DOCX)도 종이 칸 간격은 그대로 두고 글씨만 키운다 — Letter 한 장에 담기게 16까지 */
  const DOCX_MAX_FS = 16;
  function dims(v) {
    const fs = Math.min(fsNum(v), DOCX_MAX_FS);
    const k = fs / FS_DEF, pt = fs * 0.78;
    return {
      k: k, pt: pt,
      title: pt * 1.35, v: pt, l: pt * 0.86, t: pt * 0.8, th: pt * 0.76, bx: pt * 0.62, dt: pt * 0.66,
      rowF: 300, rowH: 420, rowLog: 360, boxH: 2400, sp: 160
    };
  }
  function Lb(t, K) { return { t: t, sz: K.l, align: 'right', edges: E0 }; }
  function Vv(t, K) { return { t: t == null ? '' : String(t), sz: K.v, edges: EU }; }

  function dxCard(c, fam, K) {
    const P = [];
    const birth = [c.by, '년 ', c.bm, '월 ', c.bd, '일 (', c.lunar === '음' ? '음' : '양', ')'].join('');
    P.push(DX.p('교 적 부', { align: 'center', sz: K.title, b: true, spacing: 5, after: 60 }));
    P.push(DX.p([DX.runs('교인번호: ', { sz: K.l }), DX.runs(' ' + (c.mn || '') + ' ', { sz: K.l, u: true })],
      { runs: true, align: 'right', after: 90 }));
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
    const n = Math.max(6, famCount(fam));
    const frows = [{ h: Math.round(240 * K.k), header: true, cells: ['관계', '성 명', '생년월일', '세례', '직분', '비     고'].map(t => ({ t: t, sz: K.th, b: true, align: 'center' })) }];
    for (let i = 0; i < n; i++) {
      const r = (fam && fam[i]) || emptyRow();
      frows.push({
        h: K.rowH, cells: [
          { t: r.rel || '', sz: K.t, align: 'center' }, { t: r.name || '', sz: K.v },
          { t: r.bday || '', sz: K.t, align: 'center' }, { t: r.bapt || '', sz: K.t, align: 'center' },
          { t: r.role || '', sz: K.t, align: 'center' }, { t: r.note || '', sz: K.t }
        ]
      });
    }
    P.push(DX.table(frows, { widths: [0.9, 1.9, 1.9, 0.9, 2.0, 4.17], border: 'single', borderSz: 6, pad: 20, sz: K.t }));

    const lp = [];
    const line = (parts) => DX.p(parts.map(p => DX.runs(p[0], { sz: K.v, u: !!p[1] })).join(''), { runs: true, after: 40, line: 240 });
    lp.push(line([['도미: ', 0], [' ' + (c.tomiY || '') + ' ', 1], [' 년 ', 0], [' ' + (c.tomiM || '') + ' ', 1], [' 월', 0]]));
    lp.push(line([['이전한국교회: ', 0], [' ' + (c.prevKr || '') + ' ', 1]]));
    lp.push(line([['이전미국교회: ', 0], [' ' + (c.prevUs || '') + ' ', 1]]));
    lp.push(line([['세례: ', 0], [' ' + (c.bapt || '') + ' ', 1]]));
    lp.push(line([['비고: ', 0], [' ' + (c.n1 || '') + ' ', 1]]));
    lp.push(line([['', 0], [' ' + (c.n2 || '') + ' ', 1]]));
    lp.push(line([['', 0], [' ' + (c.n3 || '') + ' ', 1]]));
    const info = c.photoBox ? [] : (c.info || []).filter(Boolean);
    const boxParas = info.length
      ? info.map(t => DX.p(t, { sz: K.bx, after: 30 })).concat([DX.p('', { sz: K.bx })])
      : [DX.p('', { sz: K.bx })];
    P.push(DX.table([{
      h: K.boxH, cells: [
        { paras: lp, valign: 'top', edges: E0 },
        { paras: boxParas, valign: 'top', edges: EW }
      ]
    }], { widths: [7.5, 4.27], border: 'none', pad: 40, sz: K.v }));

    const now = new Date();
    P.push(DX.p('', { sz: 8, before: K.sp, after: 0 }));
    P.push(DX.table([{
      cells: [
        { t: '', edges: E0 },
        { paras: [DX.p([DX.img(LOGO, 2.6, 2.6 / 3.0598)], { align: 'center' })], edges: E0 },
        { paras: [DX.p([DX.runs(now.getFullYear() + ' 년 ', { sz: K.dt }), DX.runs(now.getMonth() + 1 + ' 월 ', { sz: K.dt }), DX.runs(now.getDate() + ' 일', { sz: K.dt })], { runs: true, align: 'right' })], edges: E0 }
      ]
    }], { widths: [2.6, 6.0, 3.17], border: 'none', pad: 0, sz: K.dt }));
    return P;
  }
  function dxLog(recs, K) {
    const P = [];
    P.push(DX.p('심 방 기 록', { align: 'center', sz: K.title * 0.92, b: true, spacing: 5, after: 90 }));
    const rows = [{ h: Math.round(260 * K.k), header: true, cells: ['횟수', '일자', '찬송', '성경', '심방인', '기도제목 및 기타'].map(t => ({ t: t, sz: K.th, b: true, align: 'center' })) }];
    for (let i = 0; i < LOG_ROWS; i++) {
      const r = (recs && recs[i]) || blankRec();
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
  function docx() {
    const v = V();
    DX.reset();
    DX.setFont(fontOf(v).docx);
    const K = dims(v);
    let body = dxSheet(dxCard(v.L, v.famL, K), dxCard(rightCard(v), rightFam(v), K), false);
    if (v.pages === 'both') {
      body += DX.p('', { sz: 1 }) + DX.pageBreak() +
        dxSheet(dxLog(v.recs, K), dxLog(v.mode === 'couple' ? [] : v.recs, K), true);
    }
    return DX.build({
      body: body, title: '심방 교적부', defaultSz: K.v,
      sect: { w: 11, h: 8.5, landscape: true, margins: [0.2, 0, 0.14, 0], cols: 1 }
    });
  }

  /* ── 편집 화면 ─────────────────────────────── */
  let ADOPTED = '';
  function editor() {
    const v = V();
    /* 지금 쓰고 있는 교적부가 아직 보관함에 없으면 목록에 보이도록 한 번 담아 둔다 */
    if (v.archKey && !(v.arch || {})[v.archKey] && ADOPTED !== v.archKey &&
      ((v.L && v.L.name) || (v.L && v.L.mn))) {
      ADOPTED = v.archKey;
      try { archSave(false); } catch (e) { }
    }
    const fs = fsNum(v);
    const slot = v.slot === 'r' && v.R ? 'r' : 'l';
    const P = slot === 'r' ? 'vcard.R' : 'vcard.L';
    const FP = slot === 'r' ? 'vcard.famR' : 'vcard.famL';
    const fam = (slot === 'r' ? v.famR : v.famL) || emptyFam();
    const hits = v.q ? search(v.q) : [];

    let load = '';
    if (DIRBUSY) load = '<div class="vc-stat">교인 명부를 불러오는 중…</div>';
    else if (DIRERR) load = '<div class="vc-stat" style="color:var(--danger)">' + esc(DIRERR) + '</div>';
    else if (DIR) load = '<div class="vc-stat">교적부 명부 ' + DIR.length.toLocaleString() + '명 연결됨 · 이름이나 초성(ㅇㅎㅅ)으로 찾습니다</div>';

    const hitList = hits.length ? '<div class="vc-hits">' + hits.map(m => {
      const rel = relOf(m);
      const sup = [m.r || m.rs, m.mn ? '교인번호 ' + m.mn : '', m.b ? m.b.slice(0, 4) + '년' : '', rel].filter(Boolean).join(' · ');
      return '<button type="button" class="vc-hit ' + (m._i === v.pick ? 'on' : '') + '" data-act="vPick" data-value="' + m._i + '">' +
        '<b>' + esc(m.n) + '</b><small>' + esc(sup) + '</small></button>';
    }).join('') + '</div>' : (v.q ? '<div class="vc-stat">찾는 이름이 없습니다. 명부에 없는 교인은 아래 칸에 직접 적으시면 됩니다.</div>' : '');

    const spouse = v.spName ? '<div class="vc-stat">배우자: <b>' + esc(v.spName) + '</b></div>' : '';

    const curHint = v.archKey
      ? '<div class="vc-stat">작성 중 — <b>' + esc(v.archName || (v.L && v.L.name) || '교적부') + '</b>' +
        ((v.L && v.L.mn) ? ' · 교인번호 ' + esc(v.L.mn) : '') +
        ' <span style="color:var(--muted)">(고치면 자동으로 보관함에 담깁니다)</span></div>'
      : '';

    const modeBtns = '<div class="row" style="gap:6px;flex-wrap:wrap">' +
      '<button type="button" class="btn sm ' + (v.mode === 'same' ? 'primary' : '') + '" data-act="vMode" data-value="same">두 장 똑같이 (2부)</button>' +
      (v.spName ? '<button type="button" class="btn sm ' + (v.mode === 'couple' ? 'primary' : '') + '" data-act="vMode" data-value="couple">부부 각각 (왼쪽 본인 · 오른쪽 배우자)</button>' : '') +
      '</div>';

    const pagesBtns = '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px">' +
      '<button type="button" class="btn sm ' + (v.pages !== 'front' ? 'primary' : '') + '" data-act="vPages" data-value="both">앞·뒤 양면 (2쪽: 교적부 + 심방기록)</button>' +
      '<button type="button" class="btn sm ' + (v.pages === 'front' ? 'primary' : '') + '" data-act="vPages" data-value="front">앞면만 (1쪽: 교적부)</button>' +
      '</div>';

    const slotBtns = (v.mode === 'couple' && v.R) ? '<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:8px">' +
      '<button type="button" class="btn sm ' + (slot === 'l' ? 'primary' : '') + '" data-act="vSlot" data-value="l">왼쪽 반 — ' + esc(v.L.name || '본인') + '</button>' +
      '<button type="button" class="btn sm ' + (slot === 'r' ? 'primary' : '') + '" data-act="vSlot" data-value="r">오른쪽 반 — ' + esc(v.R.name || '배우자') + '</button>' +
      '</div>' : '';

    const famRows = (fam || []).map((r, i) => '<div class="vc-fam-row">' +
      '<input data-path="' + FP + '.' + i + '.rel" value="' + esc(r.rel) + '" placeholder="관계" aria-label="관계">' +
      '<input data-path="' + FP + '.' + i + '.name" value="' + esc(r.name) + '" placeholder="성명" aria-label="성명">' +
      '<input data-path="' + FP + '.' + i + '.bday" value="' + esc(r.bday) + '" placeholder="생년월일" aria-label="생년월일">' +
      '<input data-path="' + FP + '.' + i + '.bapt" value="' + esc(r.bapt) + '" placeholder="세례" aria-label="세례">' +
      '<input data-path="' + FP + '.' + i + '.role" value="' + esc(r.role) + '" placeholder="직분" aria-label="직분">' +
      '<input data-path="' + FP + '.' + i + '.note" value="' + esc(r.note) + '" placeholder="비고" aria-label="비고">' +
      '<button type="button" class="btn sm" data-act="vFamDel" data-value="' + i + '" title="이 줄 지우기">✕</button>' +
      '</div>').join('');

    const recs = v.recs || [];
    const recRows = recs.map((r, i) => '<div class="vc-rec-row">' +
      '<input data-path="vcard.recs.' + i + '.d" value="' + esc(r.d) + '" placeholder="예: 12/10" aria-label="일자">' +
      '<input data-path="vcard.recs.' + i + '.h" value="' + esc(r.h) + '" placeholder="찬송" aria-label="찬송">' +
      '<input data-path="vcard.recs.' + i + '.b" value="' + esc(r.b) + '" placeholder="성경" aria-label="성경">' +
      '<input data-path="vcard.recs.' + i + '.w" value="' + esc(r.w) + '" placeholder="심방인" aria-label="심방인">' +
      '<input data-path="vcard.recs.' + i + '.t" value="' + esc(r.t) + '" placeholder="기도제목 및 기타" aria-label="기도제목 및 기타">' +
      '<button type="button" class="btn sm" data-act="vRecDel" data-value="' + i + '" title="이 줄 지우기">✕</button>' +
      '</div>').join('');

    const fontOpts = Object.keys(FONTS).map(k =>
      '<option value="' + k + '"' + (v.font === k ? ' selected' : '') + '>' + esc(FONTS[k].label) + '</option>').join('');

    return `
    ${UI.section('글씨 — 크게 보고 크게 찍기', `
      <div class="vc-fontbar">
        <div class="vc-fs">
          <button type="button" class="btn sm" data-act="vFs" data-value="-1" aria-label="글씨 작게">A−</button>
          <span class="vc-fs-v">${fs}</span>
          <button type="button" class="btn sm" data-act="vFs" data-value="1" aria-label="글씨 크게">A＋</button>
        </div>
        <select data-path="vcard.font" data-rerender="1" aria-label="글꼴">${fontOpts}</select>
      </div>
      <div class="vc-stat">글씨 크기 ${fs} (기본 12, ${FS_MIN}~${FS_MAX}) · 글꼴 ${esc(fontOf(v).label)} — 종이·PDF·인쇄·DOCX 에 그대로 들어갑니다.</div>
    `)}
    ${UI.section('① 교인 찾기 — 이름을 치면 자동으로 채웁니다', `
      <div class="vc-find">
        <input id="vcQ" type="text" value="${esc(v.q)}" placeholder="이름 또는 초성 (예: 유효석, ㅇㅎㅅ)" autocomplete="off" autocapitalize="off" spellcheck="false">
        <button type="button" class="btn primary" data-act="vSearch">찾기</button>
      </div>
      ${load}
      ${spouse}
      ${curHint}
      ${hitList}
    `, { aside: DIR ? DIR.length.toLocaleString() + '명' : '' })}
    ${UI.section('💾 저장된 교적부' + (archList().length ? ' (' + archList().length + '가정)' : ''), archHTML(),
      { id: 'vcArchSec', note: '가정별로 담아 둔 교적부를 목록에서 눌러 이어서 고치고 다시 출력합니다. 글씨 크기·글꼴·부부 각각/앞뒤 설정도 함께 되살아납니다.' })}
    ${UI.section('② 인쇄 방식', `
      ${modeBtns}
      ${pagesBtns}
      <div class="note" style="margin-top:8px">Letter <b>가로</b> 한 장에 <b>같은 양식 2부</b>가 왼쪽·오른쪽으로 나옵니다. 가운데 점선으로 자르면 14 × 21.5cm 속지 두 장이 됩니다. 1쪽은 교적부, 2쪽은 뒷면 심방 기록이며, 양면 인쇄(짧은 쪽 넘김)로 뽑으면 앞뒤 타공 자리가 맞습니다. 부부는 가족관계 표에 배우자·자녀가 함께 들어갑니다.</div>
    `)}
    ${UI.section('③ 교적부 내용' + (v.mode === 'couple' && v.R ? ' — 고칠 반을 고르세요' : ''), `
      ${slotBtns}
      ${UI.grid(2, UI.f('성명(한글)', P + '.name') + UI.f('성명(영어)', P + '.nameEn'))}
      ${UI.grid(2, UI.f('교인번호', P + '.mn') + UI.f('직분', P + '.role'))}
      ${UI.grid(2, UI.f('집전화', P + '.home') + UI.f('휴대폰', P + '.mobile'))}
      <div class="field-label" style="margin-top:6px">생년월일</div>
      ${UI.grid(4, UI.f('년', P + '.by') + UI.f('월', P + '.bm') + UI.f('일', P + '.bd') +
        UI.sel('음·양', P + '.lunar', ['양', '음']))}
      ${UI.f('주소 (도로명)', P + '.addr1')}
      ${UI.grid(3, UI.f('도시·주', P + '.addr2') + UI.f('ZIP', P + '.zip') + UI.f('인도자', P + '.inv'))}
      ${UI.grid(2, UI.f('Tel (인도자)', P + '.tel') + UI.f('직업 및 사업체', P + '.job'))}
      ${UI.f('사업체 주소 (도로명)', P + '.jaddr1')}
      ${UI.grid(2, UI.f('도시·주', P + '.jaddr2') + UI.f('ZIP', P + '.jzip'))}
    `)}
    ${UI.section('④ 하단 기록', `
      ${UI.grid(2, UI.f('도미 — 년', P + '.tomiY') + UI.f('도미 — 월', P + '.tomiM'))}
      ${UI.f('이전한국교회', P + '.prevKr')}
      ${UI.f('이전미국교회', P + '.prevUs')}
      ${UI.f('세례', P + '.bapt')}
      ${UI.f('비고 (첫 줄)', P + '.n1')}
      ${UI.grid(2, UI.f('비고 (둘째 줄)', P + '.n2') + UI.f('비고 (셋째 줄)', P + '.n3'))}
    `)}
    ${UI.section('⑤ 가족관계 표', famRows + `
      <div class="row" style="gap:6px;margin-top:6px">
        <button type="button" class="btn sm" data-act="vFamAdd">＋ 줄 추가</button>
        <button type="button" class="btn sm" data-act="vFamReset">명부대로 다시 채우기</button>
      </div>
    `, { note: '부부·자녀는 교인번호(헌금번호)가 같으면 한 가정으로 묶여 자동으로 들어갑니다. 칸은 그대로 고쳐 쓰셔도 됩니다.' })}
    ${UI.section('⑥ 오른쪽 칸 (사진 자리 / 참고)', `
      ${UI.chk('빈 칸으로 두기 (사진 붙이는 자리)', P + '.photoBox', { rerender: true })}
      ${UI.ta('참고 줄 (한 줄에 하나씩)', P + '.info', { rows: 4, array: true })}
    `, { note: '기본값은 교회 등록일·교구·순·최근 심방일입니다. 사진을 붙이시려면 ‘빈 칸으로 두기’를 켜세요.' })}
    ${v.pages === 'both' ? UI.section('⑦ 심방 기록 (뒷면 2쪽)', recRows + `
      <div class="row" style="gap:6px;margin-top:6px">
        <button type="button" class="btn sm" data-act="vRecAdd">＋ 줄 추가</button>
      </div>
    `, { note: '뒷면 「심 방 기 록」 표 24줄에 인쇄됩니다. 횟수는 자동으로 매겨집니다. 비워 두면 손으로 적는 빈 양식이 됩니다.' }) : ''}`;
  }

  /* ── 동작 ─────────────────────────────────── */
  function doSearch(q) {
    const v = V();
    v.q = String(q || '');
    CPC.save(true);
    CPC.renderEditor();
  }
  function pick(m) {
    const v = V();
    const nk = personKey(m);
    /* 같은 교인을 다시 골랐으면 고친 내용을 덮어쓰지 않는다 */
    if (nk && v.archKey === nk && ((v.L && v.L.name) || (v.L && v.L.mn))) {
      v.pick = m._i; v.q = m.n;
      CPC.save(true); CPC.renderEditor(); CPC.refreshPreview(30);
      toast((m.n || '교적부') + ' — 작성 중인 교적부를 그대로 엽니다', '', 2400);
      return;
    }
    if (v.archKey && v.archKey !== nk) archSave(false);
    v.pick = m._i;
    v.q = m.n;
    v.slot = 'l';
    v.L = buildCard(m);
    v.famL = buildFam(m);
    const sp = spouseOf(m);
    v.spName = sp ? sp.n : '';
    if (sp) {
      v.R = buildCard(sp._only ? null : sp);
      if (sp._only) v.R.name = sp.n;
      v.famR = sp._only ? emptyFam() : buildFam(sp);
    } else {
      v.R = null;
      v.famR = emptyFam();
      v.mode = 'same';
    }
    if (!v.recs.length) {
      const d = new Date();
      v.recs = [{ d: (d.getMonth() + 1) + '/' + d.getDate(), h: '', b: '', w: '', t: '' }];
    }
    v.archKey = nk || archKeyNow(v);
    v.archName = m.n || '';
    v.mn = m.mn || '';
    archSave(false);
    CPC.save(true);
    CPC.renderEditor();
    CPC.refreshPreview(30);
    toast(m.n + ' 님의 교적부를 채웠습니다' + (sp ? ' (배우자 ' + sp.n + ')' : '') + ' — 보관함에 담았습니다', 'ok');
  }

  window.CPC.register({
    id: 'vcard', icon: '🗂️', name: '심방 교적부', pageCls: 'pg-vcard',
    hint: '교인 이름을 치면 교적부 명단에서 찾아 채우고, Letter 가로 한 장에 2부를 만듭니다.',
    editor, preview, docx,
    afterEditor: function (_, box) {
      const q = box.querySelector('#vcQ');
      if (q) {
        q.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') { e.preventDefault(); doSearch(q.value); }
        });
      }
      loadDir();
    },
    previewTitle: function () { return '심방 교적부 · Letter 가로 2부'; },
    pdfName: function () { const v = V(); return '심방교적부_' + ((v.L && v.L.name) || '빈양식'); },
    docxName: function () { return this.pdfName(); },
    toolbar: function () {
      return '<button class="btn sm" data-act="vBlank">빈 양식</button>' +
        '<button class="btn sm" data-act="vArchive">보관함</button>' +
        '<button class="btn sm" data-act="vSearch">찾기</button>';
    },
    action: function (act, btn) {
      const v = V();
      const redraw = () => { CPC.save(true); CPC.renderEditor(); CPC.refreshPreview(30); };
      if (act === 'vSearch') {
        const el = document.getElementById('vcQ');
        doSearch(el ? el.value : v.q);
        return true;
      }
      if (act === 'vArchive') {
        setTimeout(function () {
          const el = document.getElementById('vcArchSec');
          if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 60);
        return false;
      }
      if (act === 'vArchSave') {
        if (archSave(true)) redraw();
        return true;
      }
      if (act === 'vArchOpen') {
        archOpen(btn.dataset.value);
        redraw();
        toast((v.archName || '교적부') + ' — 보관한 교적부를 열었습니다', 'ok', 2400);
        return true;
      }
      if (act === 'vArchDel') {
        DELARM = btn.dataset.value || '';
        CPC.renderEditor();
        return true;
      }
      if (act === 'vArchCancel') {
        DELARM = '';
        CPC.renderEditor();
        return true;
      }
      if (act === 'vArchDelOk') {
        const k = btn.dataset.value || '';
        const e = (V().arch || {})[k];
        if (e) {
          const nm = e.name || '교적부';
          delete V().arch[k];
          if (V().archKey === k) { V().archKey = ''; V().archName = ''; }
          DELARM = '';
          CPC.save(true);
          redraw();
          toast(nm + ' — 보관함에서 지웠습니다', 'ok', 2400);
        }
        return true;
      }
      if (act === 'vPick') {
        if (!DIR) { toast('교인 명부를 아직 불러오지 못했습니다', 'err'); return true; }
        const m = DIR[parseInt(btn.dataset.value, 10)];
        if (m) pick(m);
        return true;
      }
      if (act === 'vFs') {
        const step = parseInt(btn.dataset.value, 10) || 0;
        v.fs = Math.min(FS_MAX, Math.max(FS_MIN, fsNum(v) + step));
        redraw();
        return true;
      }
      if (act === 'vMode') {
        const mode = btn.dataset.value;
        if (mode === 'couple' && !v.R) { toast('배우자가 등록되어 있지 않습니다 — 혼자만 기입합니다', '', 2600); return true; }
        v.mode = mode;
        if (mode === 'same') v.slot = 'l';
        redraw();
        return true;
      }
      if (act === 'vPages') {
        v.pages = btn.dataset.value === 'front' ? 'front' : 'both';
        redraw();
        return true;
      }
      if (act === 'vSlot') {
        v.slot = btn.dataset.value === 'r' && v.R ? 'r' : 'l';
        CPC.save(); CPC.renderEditor();
        return true;
      }
      if (act === 'vFamAdd') {
        const arr = v.slot === 'r' && v.R ? v.famR : v.famL;
        if (arr.length < 10) arr.push(emptyRow());
        else toast('가족관계 표는 10줄까지입니다', '', 2400);
        redraw();
        return true;
      }
      if (act === 'vFamDel') {
        const arr = v.slot === 'r' && v.R ? v.famR : v.famL;
        const i = parseInt(btn.dataset.value, 10);
        if (arr.length > 6) arr.splice(i, 1);
        else arr.splice(i, 1, emptyRow());
        redraw();
        return true;
      }
      if (act === 'vFamReset') {
        const m = (DIR && v.pick >= 0) ? DIR[v.pick] : null;
        if (!m) { toast('명부에서 교인을 먼저 찾아 주세요', '', 2400); return true; }
        if (v.slot === 'r' && v.R) {
          const sp = spouseOf(m);
          v.famR = sp && !sp._only ? buildFam(sp) : emptyFam();
          if (sp && !sp._only) v.R = buildCard(sp);
        } else {
          v.famL = buildFam(m);
          v.L = buildCard(m);
          const sp = spouseOf(m);
          v.spName = sp ? sp.n : '';
        }
        redraw();
        toast('명부대로 다시 채웠습니다', 'ok');
        return true;
      }
      if (act === 'vRecAdd') {
        if (v.recs.length < LOG_ROWS) v.recs.push(blankRec());
        else toast('심방 기록은 ' + LOG_ROWS + '줄까지입니다', '', 2400);
        redraw();
        return true;
      }
      if (act === 'vRecDel') {
        const i = parseInt(btn.dataset.value, 10);
        v.recs.splice(i, 1);
        redraw();
        return true;
      }
      if (act === 'vBlank') {
        if (v.archKey) archSave(false);
        v.pick = -1; v.q = ''; v.slot = 'l'; v.mode = 'same'; v.spName = '';
        v.archKey = ''; v.archName = ''; v.mn = '';
        v.L = blankCard(); v.R = null; v.famL = emptyFam(); v.famR = emptyFam(); v.recs = [];
        redraw();
        toast('빈 교적부로 바꿨습니다', 'ok');
        return true;
      }
      return false;
    }
  });

  /* 앱을 열면 명부를 미리 풀어 둔다 (실패해도 손으로 적을 수 있다) */
  if (window.CPC_PASS) loadDir();
})();
