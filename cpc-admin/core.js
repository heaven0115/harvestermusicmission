/* core.js — 상태·저장·렌더·내보내기(PDF/PNG/인쇄/DOCX)·백업 */
window.CPC = (function () {
  const LS_KEY = 'cpc-admin-v1';
  const cats = [];
  const catById = {};
  const S = {
    data: null,
    path: 'bulletin',
    sub: {},
    view: 'editor',
    dirty: false
  };
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  /* ── 유틸 ─────────────────────────────────── */
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function uid(p) { return (p || 'id') + Math.random().toString(36).slice(2, 8); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function nl2br(s) { return esc(s).replace(/\n/g, '<br>'); }
  function lines(s) { return String(s == null ? '' : s).split('\n').map(t => t.trim()).filter(Boolean); }
  function get(path) {
    let cur = S.data;
    for (const k of String(path).split('.')) {
      if (cur == null) return undefined;
      cur = cur[k];
    }
    return cur;
  }
  function set(path, val) {
    const parts = String(path).split('.');
    let cur = S.data;
    for (let i = 0; i < parts.length - 1; i++) {
      if (cur[parts[i]] == null) cur[parts[i]] = {};
      cur = cur[parts[i]];
    }
    cur[parts[parts.length - 1]] = val;
  }
  function deepMerge(base, extra) {
    if (Array.isArray(base)) return Array.isArray(extra) ? extra : base;
    if (base && typeof base === 'object') {
      const out = Object.assign({}, base);
      if (extra && typeof extra === 'object') {
        for (const k of Object.keys(extra)) {
          out[k] = k in base ? deepMerge(base[k], extra[k]) : extra[k];
        }
      }
      return out;
    }
    return extra === undefined ? base : extra;
  }
  /* 점선 리더 — 남는 폭에 맞춰 ‘…’ 개수를 계산 */
  function dotLeader(value, totalMm, pt) {
    const em = (pt || 9) * 0.3528;
    const wch = ch => /[가-힣]/.test(ch) ? 1.0 : /[A-Za-z0-9]/.test(ch) ? 0.55 : ch === ' ' ? 0.3 : 0.7;
    const vw = value ? Array.from(String(value)).reduce((n, ch) => n + wch(ch), 0) * em : 0;
    const each = Math.max(0, (totalMm - vw - 3) / 2);
    const n = Math.floor(each / (em * 0.64));
    return '…'.repeat(Math.max(0, n));
  }

  function normalizeQuotes(s) {
    return String(s)
      .replace(/[\u201C\u201D\u201E\u2033\u00AB\u00BB]/g, '"')
      .replace(/[\u2018\u2019\u201A\u2032]/g, "'")
      .replace(/\uFF02/g, '"').replace(/\uFF07/g, "'")
      .replace(/^\uFEFF/, '')
      .replace(/\u00A0/g, ' ');
  }

  /* ── 저장 ─────────────────────────────────── */
  let saveTimer = null;
  function save(now) {
    clearTimeout(saveTimer);
    const go = () => {
      try {
        const payload = clone(S.data);
        payload.ui = { path: S.path, sub: S.sub, view: S.view };
        localStorage.setItem(LS_KEY, JSON.stringify(payload));
        setChip('저장됨', true);
      } catch (e) {
        setChip('저장 실패', false);
        console.warn('[CPC] 저장 실패:', e);
      }
    };
    if (now) go(); else saveTimer = setTimeout(go, 350);
  }
  function setChip(text, saved) {
    const el = $('#saveChip');
    if (!el) return;
    el.textContent = text;
    el.classList.toggle('saved', !!saved);
  }
  function load() {
    let stored = null;
    try { stored = JSON.parse(localStorage.getItem(LS_KEY) || 'null'); } catch (e) { stored = null; }
    S.data = deepMerge(clone(window.CPC_SEED), stored && stored.ui ? stripUi(stored) : (stored || {}));
    if (stored && stored.ui) {
      S.path = stored.ui.path || 'bulletin';
      S.sub = stored.ui.sub || {};
      S.view = stored.ui.view || 'editor';
    }
    if (!catById[S.path]) S.path = 'bulletin';
  }
  function stripUi(o) { const c = clone(o); delete c.ui; return c; }

  /* ── 토스트 ───────────────────────────────── */
  function toast(msg, kind, ms) {
    const wrap = $('#toastWrap');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = 'toast' + (kind ? ' ' + kind : '');
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; }, ms || 2300);
    setTimeout(() => el.remove(), (ms || 2300) + 400);
  }

  /* ── 카테고리 등록 ────────────────────────── */
  function register(cat) {
    cats.push(cat);
    catById[cat.id] = cat;
  }
  function cat() { return catById[S.path]; }
  function subId() { return S.sub[S.path] || (cat().tabs ? cat().tabs[0].id : null); }
  function subData() { return { id: subId() }; }

  /* ── 렌더 ─────────────────────────────────── */
  function renderNav() {
    const nav = $('#nav');
    nav.innerHTML = cats.map(c =>
      `<button class="tab ${c.id === S.path ? 'on' : ''}" data-cat="${c.id}">${c.icon} ${esc(c.name)}</button>`
    ).join('');
  }
  function renderSubtabs() {
    const c = cat();
    const box = $('#subtabs');
    if (!c.tabs) { box.innerHTML = ''; return; }
    const cur = subId();
    box.innerHTML = c.tabs.map(t =>
      `<button class="subtab ${t.id === cur ? 'on' : ''}" data-sub="${t.id}">${esc(t.label)}</button>`
    ).join('');
  }
  function renderToolbar() {
    const c = cat();
    const box = $('#toolbar');
    const extra = c.toolbar ? c.toolbar(subData()) : '';
    box.innerHTML = extra || `<span class="hint">${esc(c.hint || '')}</span>`;
  }
  function renderEditor() {
    const c = cat();
    const box = $('#editor');
    const scroll = $('#editorPanel').getBoundingClientRect();
    const y = window.scrollY;
    box.innerHTML = c.editor(subData());
    if (typeof c.afterEditor === 'function') c.afterEditor(subData(), box);
  }
  function renderEditorKeepScroll() {
    const box = $('#editor');
    const top = box.scrollTop;
    renderEditor();
    box.scrollTop = top;
  }
  function pages() {
    const c = cat();
    const list = c.preview(subData()) || [];
    return list.map(p => ({ cls: p.cls || c.pageCls || 'pg-portrait', w: p.w, h: p.h, html: p.html || '' }));
  }
  function renderPreview() {
    const stage = $('#previewStage');
    const list = pages();
    const ov = edGet();
    /* 지난 인쇄 때 printRoot에 남은 지면은 지운다 */
    const pr = $('#printRoot');
    if (pr) pr.innerHTML = '';
    stage.innerHTML = ov || list.map(p => `<div class="doc-page ${p.cls}" data-pw="${p.w || ''}" data-ph="${p.h || ''}">${p.html}</div>`).join('') ||
      '<div class="empty" style="background:#fff">미리보기가 없습니다.</div>';
    makeEditable(stage);
    /* DOCX 를 만들지 않는 양식(기도제목 카드)에서는 DOCX 저장 단추를 숨긴다 */
    const dxb = $('#btnDocx');
    if (dxb) dxb.style.display = (typeof cat().docx === 'function') ? '' : 'none';
    const t = $('#previewTitle');
    if (t) t.textContent = (cat().previewTitle ? cat().previewTitle(subData()) : '미리보기') + ' · ' + $$('.doc-page', stage).length + '쪽';
    updateEdChip();
    fitPreview();
  }

  /* ── 미리보기 직접 편집 ─────────────────────
     지면(.doc-page) 안의 글자를 그 자리에서 고치고, 굵게·크게 하고,
     그 결과를 인쇄·PDF에 그대로 쓰기 위한 부분. 편집본은 카테고리+서브탭
     (path + ':' + subId)마다 이 기기(localStorage)에 0.4초 디바운스로 저장된다. */
  const ED_KEY = 'cpc-admin-edits-v1';
  let ED = null, savedRange = null, edTimer = null;

  function edAll() {
    if (ED) return ED;
    try { ED = JSON.parse(localStorage.getItem(ED_KEY) || '{}') || {}; } catch (e) { ED = {}; }
    return ED;
  }
  function edKey() { return S.path + ':' + (subId() || ''); }
  function edHas() { const a = edAll(); return !!(a[edKey()] && a[edKey()].html); }
  function edGet() { const a = edAll(); return a[edKey()] ? richHtml(a[edKey()].html) : ''; }

  /* 저장할 때 base64 그림은 자리표시자로 바꿔 localStorage를 아낀다 */
  function slimHtml(html) {
    let out = String(html || '');
    const A = window.CPC_ASSETS || {};
    Object.keys(A).forEach(k => { if (A[k]) out = out.split(A[k]).join('[[asset:' + k + ']]'); });
    return out;
  }
  function richHtml(html) {
    return String(html || '').replace(/\[\[asset:([A-Za-z0-9_]+)\]\]/g, (m, k) => (window.CPC_ASSETS && window.CPC_ASSETS[k]) || '');
  }
  function edSave(html) {
    const a = edAll();
    a[edKey()] = { html: slimHtml(html), ts: Date.now() };
    try {
      localStorage.setItem(ED_KEY, JSON.stringify(a));
      setChip('편집 저장됨', true);
    } catch (e) {
      setChip('저장 실패', false);
      toast('편집본 저장 공간이 부족합니다', 'err');
    }
    updateEdChip();
  }
  function edDrop() {
    const a = edAll(); const k = edKey();
    if (!a[k]) return false;
    delete a[k];
    try { localStorage.setItem(ED_KEY, JSON.stringify(a)); } catch (e) { }
    updateEdChip();
    return true;
  }
  function edClearAll() {
    ED = {};
    try { localStorage.removeItem(ED_KEY); } catch (e) { }
    updateEdChip();
  }
  function updateEdChip() {
    const el = $('#editChip');
    if (el) el.hidden = !edHas();
  }
  function edCommitSoon() {
    clearTimeout(edTimer);
    edTimer = setTimeout(() => { const st = $('#previewStage'); if (st) edSave(st.innerHTML); }, 400);
  }

  /* 글자 하나하나를 칸 폭에 고르게 펴 둔 곳(data-jb)은 편집할 때는
     한 덩어리 글자로 펴서 커서·타이핑이 자연스럽게 하고, 지면을 벗어나면 다시 편다. */
  function charsHtml(t) {
    return Array.from(String(t || '')).map(c => '<span>' + esc(c) + '</span>').join('');
  }
  function expandJB(el) {
    if (!el) return;
    const mode = el.dataset.jb || 'chars';
    const txt = String(el.textContent || '').replace(/\s+/g, ' ').trim();
    delete el.dataset.flat;
    if (!txt) { el.innerHTML = ''; return; }
    if (mode === 'words') {
      el.innerHTML = txt.split(' ').map(w => {
        const n = Array.from(w).length;
        return '<span class="jbw" data-jb="chars" style="flex:' + Math.max(1, n) + ' 1 0">' + charsHtml(w) + '</span>';
      }).join('');
    } else {
      el.innerHTML = charsHtml(txt.replace(/ /g, ''));
    }
  }
  function flattenJB(el) {
    if (!el || el.dataset.flat === '1') return;
    el.textContent = String(el.textContent || '').replace(/\s+/g, ' ').trim();
    el.dataset.flat = '1';
  }
  function expandAllFlat(root) {
    const box = root || $('#previewStage');
    if (!box) return false;
    const list = $$('[data-jb][data-flat]', box);
    list.forEach(el => expandJB(el));
    return list.length > 0;
  }
  /* 인쇄·PDF 직전: 펴 두었던 글자를 원래 배치로 되돌리고 편집본을 저장 */
  function flushEdits() {
    const st = $('#previewStage');
    if (!st) return;
    if (expandAllFlat(st)) { savedRange = null; edSave(st.innerHTML); }
  }

  function makeEditable(stage) {
    $$('.doc-page', stage).forEach(p => {
      p.setAttribute('contenteditable', 'true');
      p.setAttribute('spellcheck', 'false');
      p.setAttribute('autocapitalize', 'off');
      p.setAttribute('autocorrect', 'off');
    });
    expandAllFlat(stage);
    savedRange = null;
  }

  function pageOf(node) {
    const el = node && (node.nodeType === 1 ? node : node.parentElement);
    return el && el.closest ? el.closest('.doc-page') : null;
  }
  function anchorJB() {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return null;
    const n = sel.anchorNode;
    if (!n) return null;
    const el = n.nodeType === 1 ? n : n.parentElement;
    return el && el.closest ? el.closest('[data-jb]') : null;
  }
  function trackSelection() {
    const stage = $('#previewStage');
    const sel = window.getSelection();
    if (!stage || !sel || !sel.rangeCount) return;
    const r = sel.getRangeAt(0);
    if (!r.startContainer || !r.startContainer.isConnected) return;
    if (!stage.contains(r.startContainer) || !stage.contains(r.endContainer)) return;
    savedRange = r.cloneRange();
  }
  function restoreSel() {
    const stage = $('#previewStage');
    const sel = window.getSelection();
    if (!stage || !sel) return false;
    let r = savedRange;
    if (r && (!r.startContainer || !r.startContainer.isConnected)) r = null;
    if (!r) return false;
    savedRange = r;
    const page = pageOf(r.startContainer);
    if (page) { try { page.focus({ preventScroll: true }); } catch (e) { try { page.focus(); } catch (e2) { } } }
    sel.removeAllRanges();
    sel.addRange(r);
    return true;
  }
  function clampPx(v) { return Math.max(6, Math.min(120, Math.round(v * 10) / 10)); }
  function blockTarget(node) {
    const host = $('#previewStage');
    let el = node.nodeType === 1 ? node : node.parentElement;
    while (el && el !== host) {
      const d = getComputedStyle(el).display;
      if (/^(block|table-cell|list-item|flex|grid|table)$/.test(d)) return el;
      el = el.parentElement;
    }
    return null;
  }
  /* 선택한 글자(또는 커서가 놓인 한 덩어리)의 글씨 크기를 단계적으로 키우거나 줄인다 */
  function sizeStep(r, factor) {
    const anchor = r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement;
    const base = parseFloat(getComputedStyle(anchor).fontSize) || 12;
    if (r.collapsed) {
      const blk = blockTarget(r.startContainer);
      if (!blk) { toast('지면에서 글자를 눌러 커서를 둔 뒤 눌러 주세요', '', 2400); return; }
      const cur = parseFloat(getComputedStyle(blk).fontSize) || base;
      blk.style.fontSize = clampPx(cur * factor) + 'px';
      return;
    }
    /* 선택 영역은 <font>로 감싼 뒤 span[style]로 바꾼다 — iOS 사파리에서도 확실하다 */
    document.execCommand('styleWithCSS', false, false);
    document.execCommand('fontSize', false, '7');
    const stage = $('#previewStage');
    const px = clampPx(base * factor);
    $$('font[size="7"]', stage).forEach(f => {
      const sp = document.createElement('span');
      sp.style.fontSize = px + 'px';
      while (f.firstChild) sp.appendChild(f.firstChild);
      if (f.parentNode) f.parentNode.replaceChild(sp, f);
    });
  }
  function applyFmt(kind) {
    const stage = $('#previewStage');
    if (!stage || !stage.querySelector('.doc-page')) { toast('미리보기가 없습니다', 'err'); return; }
    if (kind === 'reset') { resetPreview(); return; }
    if (!restoreSel()) { toast('먼저 지면에서 글자를 눌러 커서를 두세요', '', 2600); return; }
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) { toast('먼저 지면에서 글자를 눌러 커서를 두세요', '', 2600); return; }
    const r = sel.getRangeAt(0);
    if (kind === 'bold') {
      document.execCommand('styleWithCSS', false, false);
      document.execCommand('bold');
    } else {
      sizeStep(r, kind === 'up' ? 1.18 : 0.85);
    }
    clearTimeout(edTimer);
    edSave(stage.innerHTML);
    try { savedRange = sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null; } catch (e) { savedRange = null; }
  }
  function resetPreview() {
    const had = edDrop();
    renderPreview();
    toast(had ? '직접 편집한 내용을 지우고 원본으로 되돌렸습니다' : '되돌릴 직접 편집본이 없습니다', had ? 'ok' : '');
  }
  function fitPreview() {
    const holder = $('#previewHolder');
    const stage = $('#previewStage');
    const scroller = $('#previewScroll');
    if (!holder || !stage || !scroller) return;
    const first = stage.querySelector('.doc-page');
    if (!first) { holder.style.height = 'auto'; stage.style.transform = ''; return; }
    const avail = Math.max(200, scroller.clientWidth - 28);
    const w = first.offsetWidth || 1;
    const scale = Math.min(1, avail / w);
    stage.style.width = w + 'px';
    stage.style.transform = 'scale(' + scale + ')';
    let total = 0;
    $$('.doc-page', stage).forEach(p => { total += p.offsetHeight + 14; });
    holder.style.height = Math.ceil(total * scale) + 'px';
  }
  let previewTimer = null;
  let typingTimer = null;
  function refreshPreview(delay) {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(renderPreview, delay || 60);
  }
  function rerenderAll() {
    renderNav(); renderSubtabs(); renderToolbar(); renderEditor(); renderPreview();
  }
  function setPath(p) {
    if (!catById[p]) return;
    S.path = p;
    if (!S.sub[p] && catById[p].tabs) S.sub[p] = catById[p].tabs[0].id;
    renderNav(); renderSubtabs(); renderToolbar(); renderEditor(); renderPreview(); save();
  }
  function setSub(id) {
    S.sub[S.path] = id;
    renderSubtabs(); renderToolbar(); renderEditor(); renderPreview(); save();
  }
  function setView(v) {
    S.view = v;
    document.body.classList.toggle('view-preview', v === 'preview');
    document.body.classList.toggle('view-editor', v !== 'preview');
    $$('#viewToggle button').forEach(b => b.classList.toggle('on', b.dataset.view === v));
    fitPreview();
    save();
  }

  /* ── PDF (직접 생성) ──────────────────────── */
  const SIZE_BY_CLASS = {
    'pg-bulletin': [279.4, 215.9],
    'pg-funeral': [279.4, 215.9],
    'pg-landscape': [279.4, 215.9],
    'pg-appoint': [279.4, 215.9],
    'pg-family': [215.9, 279.4],
    'pg-portrait': [215.9, 279.4]
  };
  function mmToPt(mm) { return mm * 72 / 25.4; }

  function b64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function buildPDF(pageImages) {
    // pageImages: [{wmm, hmm, jpeg: dataURL}]
    const chunks = [];
    let len = 0;
    const push = (u8) => {
      if (typeof u8 === 'string') u8 = new TextEncoder().encode(u8);
      chunks.push(u8); len += u8.length;
    };
    const offsets = [];
    const startObj = (n) => { offsets[n] = len; push(n + ' 0 obj\n'); };
    const endObj = () => push('endobj\n');

    push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    const n = pageImages.length;
    const pageObjNums = [], contObjNums = [], imgObjNums = [];
    let next = 3;
    for (let i = 0; i < n; i++) { pageObjNums.push(next++); contObjNums.push(next++); imgObjNums.push(next++); }

    startObj(1);
    push('<< /Type /Catalog /Pages 2 0 R >>\n'); endObj();
    startObj(2);
    push('<< /Type /Pages /Kids [' + pageObjNums.map(x => x + ' 0 R').join(' ') + '] /Count ' + n + ' >>\n'); endObj();

    pageImages.forEach((pg, i) => {
      const wpt = mmToPt(pg.wmm), hpt = mmToPt(pg.hmm);
      startObj(pageObjNums[i]);
      push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + wpt.toFixed(2) + ' ' + hpt.toFixed(2) +
        '] /Resources << /XObject << /Im0 ' + imgObjNums[i] + ' 0 R >> /ProcSet [/PDF /ImageC] >> /Contents ' +
        contObjNums[i] + ' 0 R >>\n');
      endObj();
      const content = 'q\n' + wpt.toFixed(2) + ' 0 0 ' + hpt.toFixed(2) + ' 0 0 cm\n/Im0 Do\nQ\n';
      const cbytes = new TextEncoder().encode(content);
      startObj(contObjNums[i]);
      push('<< /Length ' + cbytes.length + ' >>\nstream\n');
      push(cbytes); push('\nendstream\n'); endObj();

      const jpeg = b64ToBytes(pg.jpeg.split(',')[1]);
      startObj(imgObjNums[i]);
      push('<< /Type /XObject /Subtype /Image /Width ' + pg.pxW + ' /Height ' + pg.pxH +
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.length + ' >>\nstream\n');
      push(jpeg); push('\nendstream\n'); endObj();
    });

    const lastObj = 2 + n * 3;
    const size = lastObj + 1;
    const xrefPos = len;
    let xref = 'xref\n0 ' + size + '\n0000000000 65535 f \n';
    for (let i = 1; i <= lastObj; i++) {
      xref += String(offsets[i] || 0).padStart(10, '0') + ' 00000 n \n';
    }
    push(xref);
    push('trailer\n<< /Size ' + size + ' /Root 1 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF\n');

    const total = len;
    const out = new Uint8Array(total);
    let off = 0;
    chunks.forEach(c => { out.set(c, off); off += c.length; });
    return new Blob([out], { type: 'application/pdf' });
  }

  function pageDims(el) {
    const cls = Array.from(el.classList).find(c => SIZE_BY_CLASS[c]);
    const w = el.dataset.pw ? parseFloat(el.dataset.pw) : (cls ? SIZE_BY_CLASS[cls][0] : 215.9);
    const h = el.dataset.ph ? parseFloat(el.dataset.ph) : (cls ? SIZE_BY_CLASS[cls][1] : 279.4);
    return { wmm: w, hmm: h };
  }

  /* 웹 글꼴(Noto Serif KR 등)이 아직 내려받는 중이면 PDF에 대체 글꼴이 찍히므로 기다린다 */
  async function fontsReady() {
    try {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
    } catch (e) { }
  }

  async function capturePages(scale) {
    const stage = $('#previewStage');
    const pages = $$('.doc-page', stage);
    if (!pages.length) throw new Error('미리보기가 없습니다.');
    const root = $('#captureRoot');
    root.innerHTML = pages.map(p => p.outerHTML).join('');
    const clones = $$('.doc-page', root);
    const out = [];
    for (const el of clones) {
      const canvas = await html2canvas(el, {
        scale: scale || 2,
        backgroundColor: '#ffffff',
        logging: false,
        useCORS: true,
        allowTaint: true,
        windowWidth: el.scrollWidth,
        windowHeight: el.scrollHeight
      });
      out.push({ el, canvas });
    }
    return out;
  }

  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 4000);
  }

  function isStandalone() {
    return !!(window.navigator.standalone ||
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      (window.matchMedia && window.matchMedia('(display-mode: fullscreen)').matches));
  }

  async function exportPDF() {
    const btn = $('#btnPdf');
    const c = cat();
    const name = (c.pdfName ? c.pdfName(subData()) : 'CPC문서') + '.pdf';
    btn.disabled = true;
    const old = btn.textContent;
    btn.textContent = '만드는 중…';
    try {
      flushEdits();
      await fontsReady();
      const caps = await capturePages(2);
      const imgs = caps.map(({ el, canvas }) => {
        const d = pageDims(el);
        return { wmm: d.wmm, hmm: d.hmm, jpeg: canvas.toDataURL('image/jpeg', 0.92), pxW: canvas.width, pxH: canvas.height };
      });
      const blob = buildPDF(imgs);
      download(blob, name);
      toast('PDF를 저장했습니다 · ' + name, 'ok');
    } catch (e) {
      console.error(e);
      toast('PDF 생성에 실패했습니다: ' + e.message, 'err', 4000);
    } finally {
      btn.disabled = false; btn.textContent = old;
      $('#captureRoot').innerHTML = '';
    }
  }

  async function exportPNG() {
    const c = cat();
    const name = (c.pdfName ? c.pdfName(subData()) : 'CPC문서');
    try {
      flushEdits();
      await fontsReady();
      const caps = await capturePages(2);
      caps.forEach(({ canvas }, i) => {
        canvas.toBlob(b => download(b, (caps.length > 1 ? name + '-' + (i + 1) : name) + '.png'), 'image/png');
      });
      toast('PNG 이미지로 저장했습니다', 'ok');
    } catch (e) {
      console.error(e);
      toast('이미지 저장 실패: ' + e.message, 'err');
    } finally {
      $('#captureRoot').innerHTML = '';
    }
  }

  function printDoc() {
    if (isStandalone()) {
      toast('홈 화면 앱에서는 인쇄 창이 막혀 PDF 저장으로 진행합니다', '', 3200);
      exportPDF();
      return;
    }
    const stage = $('#previewStage');
    if (!stage || !$$('.doc-page', stage).length) { toast('미리보기가 없습니다', 'err'); return; }
    flushEdits();
    const nodes = $$('.doc-page', stage);
    const root = $('#printRoot');
    root.innerHTML = nodes.map(p => p.outerHTML).join('');
    const dim = pageDims(nodes[0]);
    let style = $('#printPageStyle');
    if (!style) { style = document.createElement('style'); style.id = 'printPageStyle'; document.head.appendChild(style); }
    style.textContent = '@page{size:' + dim.wmm + 'mm ' + dim.hmm + 'mm;margin:0}';
    setTimeout(() => { window.print(); }, 120);
    setTimeout(() => { const r = $('#printRoot'); if (r) r.innerHTML = ''; }, 2500);
  }

  async function exportDOCX() {
    const c = cat();
    const btn = $('#btnDocx');
    const old = btn.textContent;
    btn.disabled = true; btn.textContent = '만드는 중…';
    try {
      const blob = await c.docx(subData());
      download(blob, (c.docxName ? c.docxName(subData()) : 'CPC문서') + '.docx');
      toast('DOCX를 저장했습니다 (워드에서 여세요)', 'ok');
    } catch (e) {
      console.error(e);
      toast('DOCX 생성 실패: ' + e.message, 'err', 4000);
    } finally {
      btn.disabled = false; btn.textContent = old;
    }
  }

  /* ── XLSX 쓰기 ────────────────────────────── */
  function colName(i) {
    let s = ''; i += 1;
    while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); }
    return s;
  }
  async function xlsx(sheets, filename) {
    const zip = new JSZip();
    const sheetXml = (rows) => {
      const body = rows.map((r, ri) => `<row r="${ri + 1}">` + r.map((c, ci) => {
        const ref = colName(ci) + (ri + 1);
        const v = c == null ? '' : String(c);
        return `<c r="${ref}" t="inlineStr" s="1"><is><t xml:space="preserve">${esc(v).replace(/&#39;/g, "'")}</t></is></c>`;
      }).join('') + '</row>').join('');
      return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${body}</sheetData></worksheet>`;
    };
    const names = sheets.map((s, i) => s.name || ('Sheet' + (i + 1)));
    zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${names.map((n, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`);
    zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
    zip.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names.map((n, i) => `<sheet name="${esc(n)}" sheetId="${i + 1}" r:id="rIdS${i + 1}"/>`).join('')}</sheets></workbook>`);
    zip.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${names.map((n, i) => `<Relationship Id="rIdS${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
    zip.file('xl/styles.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="10"/><name val="맑은 고딕"/></font><font><b/><sz val="10"/><name val="맑은 고딕"/></font></fonts><fills count="1"><fill><patternFill patternType="none"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf fontId="0"/></cellStyleXfs><cellXfs count="2"><xf fontId="0" xfId="0"/><xf fontId="1" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
    sheets.forEach((s, i) => zip.file('xl/worksheets/sheet' + (i + 1) + '.xml', sheetXml(s.rows)));
    const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    download(blob, filename);
    toast('XLSX를 저장했습니다', 'ok');
  }

  /* ── 백업 · 복원 ──────────────────────────── */
  function backupJSON() {
    const payload = stripUi(clone(S.data));
    const content = JSON.stringify(payload, null, 1);
    download(new Blob([content], { type: 'application/json' }), 'CPC행정도우미-백업-' + new Date().toISOString().slice(0, 10) + '.json');
    toast('백업 파일을 내려받았습니다', 'ok');
  }
  function restoreText(text, label) {
    let obj;
    try {
      obj = JSON.parse(normalizeQuotes(text));
    } catch (e) {
      try {
        obj = JSON.parse(normalizeQuotes(text).replace(/,\s*([}\]])/g, '$1'));
      } catch (e2) {
        return { ok: false, msg: 'JSON 형식이 아닙니다 (' + e2.message + ')' };
      }
    }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, msg: '백업 파일 형식이 아닙니다' };
    if (!('bulletin' in obj) && !('funeral' in obj) && !('admin' in obj)) return { ok: false, msg: 'CPC 백업 파일이 아닙니다' };
    Object.assign(S.data, deepMerge(clone(window.CPC_SEED), stripUi(obj)));
    edClearAll();
    save(true);
    rerenderAll();
    return { ok: true, msg: (label || '백업') + '을 불러왔습니다' };
  }

  /* ── 이벤트 위임 ──────────────────────────── */
  function bindGlobal() {
    const rb = $('#btnReload');
    if (rb) rb.addEventListener('click', () => {
      rb.classList.add('spin');
      setChip('새로 고치는 중…', false);
      const url = location.pathname + '?v=' + Date.now();
      setTimeout(() => { location.replace(url); }, 60);
    });
    $('#nav').addEventListener('click', e => {
      const b = e.target.closest('[data-cat]');
      if (b) setPath(b.dataset.cat);
    });
    $('#subtabs').addEventListener('click', e => {
      const b = e.target.closest('[data-sub]');
      if (b) setSub(b.dataset.sub);
    });
    $('#viewToggle').addEventListener('click', e => {
      const b = e.target.closest('[data-view]');
      if (b) setView(b.dataset.view);
    });
    /* ── 미리보기 직접 편집 ── */
    const stage = $('#previewStage');
    if (stage) {
      document.addEventListener('selectionchange', trackSelection);
      /* 글자를 고르게 편 칸([data-jb])에서 Enter를 치면 칸이 쪼개지므로 막는다 */
      stage.addEventListener('keydown', e => {
        if (e.key === 'Enter' && anchorJB()) e.preventDefault();
      });
      stage.addEventListener('input', edCommitSoon);
    }
    const fmt = (id, fn) => { const b = $('#' + id); if (b) b.addEventListener('click', ev => { ev.preventDefault(); fn(); }); };
    fmt('fmtBold', () => applyFmt('bold'));
    fmt('fmtUp', () => applyFmt('up'));
    fmt('fmtDown', () => applyFmt('down'));
    fmt('fmtReset', () => applyFmt('reset'));
    $('#btnPdf').addEventListener('click', exportPDF);
    $('#btnDocx').addEventListener('click', exportDOCX);
    $('#btnPrint').addEventListener('click', printDoc);
    $('#btnBackup').addEventListener('click', () => { $('#modalBackup').hidden = false; });
    $('#btnHelp').addEventListener('click', () => { $('#modalHelp').hidden = false; });
    $$('[data-close]').forEach(b => b.addEventListener('click', () => { $('#' + b.dataset.close).hidden = true; }));
    $$('.modal').forEach(m => m.addEventListener('click', e => { if (e.target === m) m.hidden = true; }));
    document.addEventListener('click', e => {
      const el = e.target.closest('[data-set]');
      if (!el || e.target.closest('input,button,select,textarea')) return;
      set(el.dataset.set, el.dataset.value || '');
      save(); renderEditor(); renderPreview();
    });
    $('#btnDownloadBackup').addEventListener('click', backupJSON);
    $('#btnUploadBackup').addEventListener('click', () => $('#fileBackup').click());
    $('#fileBackup').addEventListener('change', e => {
      const f = e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        const res = restoreText(String(r.result), '백업 파일');
        $('#restoreMsg').textContent = res.msg;
        toast(res.msg, res.ok ? 'ok' : 'err', 3200);
      };
      r.readAsText(f);
      e.target.value = '';
    });
    $('#btnPasteRestore').addEventListener('click', () => {
      const text = $('#pasteBackup').value.trim();
      if (!text) { toast('붙여넣은 내용이 없습니다', 'err'); return; }
      const res = restoreText(text, '붙여넣은 내용');
      $('#restoreMsg').textContent = res.msg;
      toast(res.msg, res.ok ? 'ok' : 'err', 3200);
    });

    // 입력 (data-path) — 편집기 재렌더 없이 상태·미리보기만 갱신
    document.addEventListener('input', e => {
      const el = e.target.closest('[data-path]');
      if (!el) return;
      const path = el.dataset.path;
      let v;
      if (el.type === 'checkbox') v = el.checked;
      else if (el.dataset.array === '1') v = el.value.split('\n');
      else v = el.value;
      set(path, v);
      if (el.dataset.live === 'off') { save(); return; }
      if (edHas()) { edDrop(); toast('왼쪽 입력값으로 다시 그렸습니다 (직접 편집본 해제)', '', 2200); }
      refreshPreview(200);
      save();
      if (el.dataset.rerenderTyping === '1') {
        clearTimeout(typingTimer);
        typingTimer = setTimeout(() => {
          renderEditor();
          const again = document.querySelector('[data-path="' + path + '"]');
          if (again) { again.focus(); const len = again.value.length; try { again.setSelectionRange(len, len); } catch (e) { } }
        }, 600);
      }
    });
    document.addEventListener('change', e => {
      const el = e.target.closest('[data-path][data-rerender]');
      if (el) { save(); edDrop(); renderEditor(); renderPreview(); }
    });

    // 구조 변경 동작 (추가·삭제·이동·복사)
    document.addEventListener('click', e => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const act = btn.dataset.act;
      if (act === 'pdf') { exportPDF(); return; }
      if (act === 'png') { exportPNG(); return; }
      if (act === 'docx') { exportDOCX(); return; }
      if (act === 'print') { printDoc(); return; }
      if (btn.dataset.cat) { setPath(btn.dataset.cat); return; }
      const c = cat();
      if (c && typeof c.action === 'function' && c.action(act, btn)) {
        edDrop();
        save(); renderToolbar(); renderEditor(); renderPreview(); return;
      }
      const listPath = btn.dataset.list;
      if (!listPath) return;
      const arr = get(listPath);
      if (!Array.isArray(arr)) return;
      const idx = btn.dataset.index != null ? parseInt(btn.dataset.index, 10) : -1;
      const item = btn.dataset.item || '{}';
      if (act === 'add') {
        let fresh;
        try { fresh = JSON.parse(item); } catch (err) { fresh = {}; }
        if (idx >= 0) arr.splice(idx + 1, 0, fresh); else arr.push(fresh);
      } else if (act === 'del' && idx >= 0) {
        arr.splice(idx, 1);
        if (!arr.length) arr.push({});
      } else if (act === 'up' && idx > 0) {
        const [x] = arr.splice(idx, 1); arr.splice(idx - 1, 0, x);
      } else if (act === 'down' && idx >= 0 && idx < arr.length - 1) {
        const [x] = arr.splice(idx, 1); arr.splice(idx + 1, 0, x);
      } else if (act === 'copy' && idx >= 0) {
        arr.splice(idx + 1, 0, clone(arr[idx]));
      }
      save(); edDrop(); renderEditor(); renderPreview();
    });

    window.addEventListener('resize', () => { clearTimeout(window.__cpcFit); window.__cpcFit = setTimeout(fitPreview, 120); });
    /* 새로고침·탭 닫기 직전에 아직 저장 안 된 직접 편집본을 마저 저장 */
    window.addEventListener('beforeunload', () => {
      if (!edTimer) return;
      clearTimeout(edTimer); edTimer = null;
      const st = $('#previewStage');
      if (st) edSave(st.innerHTML);
    });
    window.addEventListener('beforeunload', () => save(true));
  }

  function boot() {
    load();
    bindGlobal();
    document.body.classList.toggle('view-preview', S.view === 'preview');
    document.body.classList.toggle('view-editor', S.view !== 'preview');
    $$('#viewToggle button').forEach(b => b.classList.toggle('on', b.dataset.view === S.view));
    rerenderAll();
    setChip('자동 저장', true);
    setTimeout(fitPreview, 150);
  }

  return {
    S, cats, register, cat, subId, subData,
    $, $$, esc, nl2br, lines, clone, uid, get, set, save, toast, normalizeQuotes, dotLeader,
    setPath, setSub, setView, renderNav, renderSubtabs, renderToolbar, renderEditor,
    renderEditorKeepScroll, renderPreview, refreshPreview, rerenderAll, fitPreview, pages,
    exportPDF, exportPNG, exportDOCX, printDoc, download, isStandalone, buildPDF, xlsx,
    backupJSON, restoreText, boot, pageDims,
    flushEdits, resetPreview, edHas, edDrop, expandJB, flattenJB
  };
})();
