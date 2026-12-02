/* cat-bulletin.js — 📰 주일 주보 */
(function () {
  const { esc, nl2br, lines, get, set, uid } = window.CPC;
  const UI = window.UI;

  function archiveCurrent() {
    const arr = get('bulletinArchive') || [];
    arr.push({
      id: 'b' + Date.now(),
      label: krDate(get('bulletin.date')),
      savedAt: new Date().toISOString(),
      data: JSON.parse(JSON.stringify(get('bulletin')))
    });
    set('bulletinArchive', arr.slice(-8));
  }

  function krDate(iso) {
    if (!iso) return '';
    const [y, m, d] = String(iso).split('-').map(Number);
    if (!y) return iso;
    return `${y}년 ${m}월 ${d}일`;
  }

  /* ── 편집기 ─────────────────────────────── */
  function editor() {
    ensureSermonLink();
    bindSermonLink();
    bindFormatBar();
    const B = get('bulletin');
    const orderRows = (list, opts) => UI.rep(list, get(list), (r, i) => {
      const sermon = isSermonKey(r.k);
      const contentLabel = sermon
        ? (opts && opts.linked ? '내용(설교 제목 · 주일예배와 함께 기입)' : '내용(설교 제목 · 1부와 함께 기입)')
        : '내용(찬송 장수·곡명·성경 본문)';
      return `
      ${UI.grid(2, UI.f('순서 항목', `${list}.${i}.k`) + UI.f('담당', `${list}.${i}.w`))}
      ${UI.f(contentLabel, `${list}.${i}.d`)}
      ${fmtBar(`${list}.${i}`, r)}
      ${UI.grid(2, UI.f('내용 2 (2부/3부일 때)', `${list}.${i}.d2`) + UI.f('담당 2', `${list}.${i}.w2`))}
      ${UI.chk('일어서서 (*표시)', `${list}.${i}.s`)}
    `;
    }, { fresh: { k: '', d: '', w: '' }, addLabel: '순서 추가' });

    const meetingRows = UI.rep('bulletin.meetings', B.meetings, (r, i) => `
      ${UI.grid(3, UI.f('예배', `bulletin.meetings.${i}.0`) + UI.f('시간', `bulletin.meetings.${i}.1`) + UI.f('장소', `bulletin.meetings.${i}.2`))}
      ${UI.grid(3, UI.f('부서', `bulletin.meetings.${i}.3`) + UI.f('시간', `bulletin.meetings.${i}.4`) + UI.f('장소', `bulletin.meetings.${i}.5`))}
    `, { fresh: ['', '', '', '', '', ''], addLabel: '안내 줄 추가', label: (r) => r[0] || r[3] || '' });

    const arch = get('bulletinArchive') || [];
    return `
    ${arch.length ? UI.section('보관한 주보', arch.map((a, i) => `
      <div class="row" style="border-bottom:1px solid var(--line);padding:6px 0">
        <span class="chip">${esc(a.label)}</span>
        <span class="grow"></span>
        <button class="btn sm" data-act="loadArchive" data-index="${i}">불러오기</button>
        <button class="btn sm danger" data-act="delArchive" data-index="${i}">삭제</button>
      </div>`).join('')) : ''}
    ${UI.section('기본 정보', `
      ${UI.grid(2, UI.f('주일 날짜', 'bulletin.date', { type: 'date' }) + UI.f('권호', 'bulletin.issueWeek', { ph: '제49주' }))}
      ${UI.grid(2, UI.f('연차', 'bulletin.issueYear', { ph: '제50년' }) + UI.f('2·3부 표제', 'bulletin.title23'))}
      ${UI.grid(2, UI.f('2부 시간', 'bulletin.s2') + UI.f('3부 시간', 'bulletin.s3'))}
      ${UI.f('2·3부 사회', 'bulletin.s23social')}
      ${UI.grid(2, UI.f('1부 시간', 'bulletin.s1') + UI.f('1부 표제', 'bulletin.title1'))}
      ${UI.f('1부 사회', 'bulletin.s1social')}
    `)}
    ${UI.section('2·3부 예배순서', orderRows('bulletin.order23'), { aside: '‘*’는 일어서서', note: '‘말 씀’ 설교 제목은 여기에 한 번만 넣으면 1부 예배에도 함께 들어갑니다.' })}
    ${UI.section('1부 예배순서', orderRows('bulletin.order1', { linked: true }), { note: '‘말 씀’ 설교 제목은 2·3부와 연동됩니다(어느 쪽에 넣어도 양쪽에 함께 기입).' })}
    ${UI.section('예배 및 모임 안내', meetingRows, { note: '왼쪽 세 칸은 예배, 오른쪽 세 칸은 교회학교입니다.' })}
    ${UI.section('예배위원 및 봉사위원', UI.rep('bulletin.workers', B.workers, (r, i) => `
      ${UI.f('항목', `bulletin.workers.${i}.k`)}
      ${UI.ta('내용', `bulletin.workers.${i}.v`, { rows: 2 })}
    `, { fresh: { k: '', v: '' }, addLabel: '위원 줄 추가', label: (r) => r.k }))}
    ${UI.section('CPC 소식 (이번 주 광고)', UI.rep('bulletin.ads', B.ads, (r, i) => `
      ${UI.f('광고 제목', `bulletin.ads.${i}.title`)}
      ${UI.ta('본문', `bulletin.ads.${i}.body`, { rows: 3, hint: '줄바꿈 그대로 인쇄' })}
      ${UI.ta('일시·장소·문의', `bulletin.ads.${i}.info`, { rows: 2 })}
    `, { fresh: { id: uid('ad'), title: '', body: '', info: '' }, addLabel: '광고 추가', label: (r) => r.title }),
      { note: '이번 주 광고만 넣으세요. 지난 주 파일에 남아 있던 묵은 광고는 들어가지 않습니다.' })}
    ${UI.section('새가족 등록자', UI.rep('bulletin.newFamily', B.newFamily, (r, i) => `
      ${UI.grid(3, UI.f('교인번호', `bulletin.newFamily.${i}.no`) + UI.f('이름', `bulletin.newFamily.${i}.name`) + UI.f('전도회', `bulletin.newFamily.${i}.group`))}
    `, { fresh: { no: '', name: '', group: '' }, addLabel: '등록자 추가', label: (r) => r.name }), { note: '등록자가 없는 주에는 비워 두면 표가 나오지 않습니다.' })}
    ${UI.section('교회 행사 일정', UI.rep('bulletin.events', B.events, (r, i) => `
      ${UI.grid(2, UI.f('날짜', `bulletin.events.${i}.date`) + UI.f('행사', `bulletin.events.${i}.label`))}
    `, { fresh: { date: '', label: '' }, addLabel: '일정 추가', label: (r) => r.label }))}
    ${UI.section('교우동정 · 강단 꽃 · 만나 대접 · 환영 문구', `
      ${UI.ta('교우동정', 'bulletin.gyoudong', { rows: 3, hint: '광고 다음 번호로 이어집니다. 비우면 인쇄되지 않습니다.' })}
      ${UI.f('오늘 강단 꽃', 'bulletin.flower')}
      ${UI.f('오늘 만나 대접', 'bulletin.manna')}
      ${UI.ta('새가족 환영 문구', 'bulletin.welcome', { rows: 3 })}
    `)}`;
  }

  /* ── 오와 열 보정 도우미 ─────────────────── */
  /* 글자를 칸 폭에 고르게 벌려 인쇄 주보처럼 양끝을 맞춘다 */
  function spread(txt, cls) {
    const chars = Array.from(String(txt == null ? '' : txt).replace(/\s+/g, ''));
    if (!chars.length) return '';
    const even = chars.length <= 5;
    return `<span class="${cls} ${even ? 'jb' : 'tl'}">${chars.map(c => `<span>${esc(c)}</span>`).join('')}</span>`;
  }

  /* ‘말 씀’처럼 설교 제목이 들어가는 행인지 (글자 사이 공백은 무시) */
  function isSermonKey(k) {
    return /^(말씀|설교)$/.test(String(k == null ? '' : k).replace(/\s+/g, ''));
  }

  /* ── 행별 내용 글씨 크기·굵기 ─────────────
     설교 제목(‘말 씀’)은 다른 행(9pt)보다 2pt 큰 11pt가 기본이다.
     행마다 r.fs(pt 오프셋)·r.bd(굵게)를 저장하고, 값이 없는 예전 저장분은
     기본값(설교 행 = 11pt·굵게, 나머지 = 9pt·보통)을 그대로 쓴다. */
  const FS_BASE = 9;                        /* 내용 기본 글씨 */
  const FS_SERMON = 11;                     /* 설교 제목 기본 글씨 (9pt + 2pt) */
  const FS_MIN = 6.5, FS_MAX = 18;          /* 조절 범위 */
  const PT_MM = 25.4 / 72;                  /* 1pt = 0.3528mm */
  const ORD_LH = 1.16;                      /* 내용 줄 높이(.ml line-height) */

  function baseFont(r) { return isSermonKey(r && r.k) ? FS_SERMON : FS_BASE; }
  function clampFont(pt) { return Math.max(FS_MIN, Math.min(FS_MAX, Math.round(pt * 2) / 2)); }
  function fsOffset(r) { const v = Number(r && r.fs); return isFinite(v) ? v : 0; }
  function rowFont(r) { return clampFont(baseFont(r) + fsOffset(r)); }
  function rowBold(r) {
    if (r && r.bd !== undefined && r.bd !== null) return !!r.bd;
    return isSermonKey(r && r.k);
  }
  function ptText(pt) { return (Math.round(pt * 10) / 10) + 'pt'; }

  /* 편집 화면 — ‘내용’ 칸 아래 작은 서식 단추 (− 11pt ＋ B) */
  function fmtBar(path, r) {
    const base = baseFont(r), fs = rowFont(r), bd = rowBold(r);
    const off = Math.round((fs - base) * 10) / 10;
    const tip = '기본 ' + ptText(base) +
      (off ? ' · 지금 ' + (off > 0 ? '+' : '−') + ptText(Math.abs(off)) : '') +
      ' · 눌러서 기본 크기로';
    return `<div class="or-fmt" data-orfmt="${path}">
      <span class="or-fmt-k">내용 글씨</span>
      <span class="or-fmt-ctl">
        <button type="button" class="fbtn" data-orfs="${path}" data-delta="-0.5" title="글씨 작게 (0.5pt)" aria-label="내용 글씨 작게">−</button>
        <button type="button" class="fbtn val" data-orfsr="${path}" title="${esc(tip)}">${ptText(fs)}</button>
        <button type="button" class="fbtn" data-orfs="${path}" data-delta="0.5" title="글씨 크게 (0.5pt)" aria-label="내용 글씨 크게">＋</button>
        <button type="button" class="fbtn bd${bd ? ' on' : ''}" data-orfsb="${path}" aria-pressed="${bd ? 'true' : 'false'}" title="굵게 켜기·끄기" aria-label="내용 굵게">B</button>
      </span>
    </div>`;
  }

  /* 정해진 행의 서식 값을 저장하고 화면·미리보기에 바로 반영 */
  function setRowFormat(path, patch) {
    Object.keys(patch).forEach(k => set(path + '.' + k, patch[k]));
    syncSermonFmt(path);
    paintFmt(path);
    window.CPC.save();
    window.CPC.refreshPreview(0);
  }
  /* 단추 글자(현재 크기·B 상태)만 그 자리에서 고쳐 쓴다 */
  function paintFmt(path) {
    const box = document.querySelector('[data-orfmt="' + path + '"]');
    if (!box) return;
    const r = get(path) || {};
    const base = baseFont(r), fs = rowFont(r), bd = rowBold(r);
    const off = Math.round((fs - base) * 10) / 10;
    const val = box.querySelector('[data-orfsr]');
    if (val) {
      val.textContent = ptText(fs);
      val.title = '기본 ' + ptText(base) +
        (off ? ' · 지금 ' + (off > 0 ? '+' : '−') + ptText(Math.abs(off)) : '') +
        ' · 눌러서 기본 크기로';
    }
    const b = box.querySelector('[data-orfsb]');
    if (b) {
      b.classList.toggle('on', bd);
      b.setAttribute('aria-pressed', bd ? 'true' : 'false');
    }
  }
  let fmtBound = false;
  function bindFormatBar() {
    if (fmtBound) return;
    fmtBound = true;
    document.addEventListener('click', e => {
      const step = e.target.closest('[data-orfs]');
      if (step) {
        const path = step.dataset.orfs;
        const r = get(path) || {};
        const next = clampFont(rowFont(r) + (parseFloat(step.dataset.delta) || 0));
        setRowFormat(path, { fs: Math.round((next - baseFont(r)) * 10) / 10 });
        return;
      }
      const reset = e.target.closest('[data-orfsr]');
      if (reset) { setRowFormat(reset.dataset.orfsr, { fs: 0 }); return; }
      const bold = e.target.closest('[data-orfsb]');
      if (bold) {
        const path = bold.dataset.orfsb;
        setRowFormat(path, { bd: !rowBold(get(path) || {}) });
      }
    });
  }

  /* ── 좌·우 단 수평 기준선 ─────────────────
     왼단(2·3부)은 13행, 오른단(1부)은 15행이라 표 높이가 달라진다.
     두 표의 총 높이를 같게 맞춰 첫 행(* 예배의 선언)과 마지막 행(* 축 도),
     그 아래 * 표는 일어서서가 좌·우 같은 수평선에 오도록 한다. */
  const ORD_ROW_MM = 7.37;   /* 한 줄짜리 행 높이(실측) */
  const ORD_LINE_MM = 3.31;  /* 내용이 두 줄인 행에서 더 늘어나는 높이 */
  function ordLines(r) {
    const ds = [r.d, r.d2].filter(v => v && String(v).trim());
    const ws = [r.w, r.w2].filter(v => v && String(v).trim());
    return Math.max(1, ds.length, ws.length);
  }
  /* 행마다 정한 글씨 크기만큼 행 높이도 따라 늘려, 두 단의 수평선이 어긋나지 않게 한다 */
  function rowMm(r) {
    const lines = ordLines(r);
    const extra = Math.max(0, (rowFont(r) - FS_BASE) * PT_MM * ORD_LH * lines);
    return +(ORD_ROW_MM + (lines - 1) * ORD_LINE_MM + extra).toFixed(3);
  }
  function ordNatural(rows) {
    return +rows.reduce((a, r) => a + rowMm(r), 0).toFixed(3);
  }
  function ordHeights(rows, total) {
    const n = rows.length;
    const nat = rows.map(rowMm);
    const gap = Math.max(0, total - nat.reduce((a, v) => a + v, 0));
    const hs = nat.slice();
    /* 첫 행(* 예배의 선언)과 마지막 행(* 축 도)은 양단 같은 높이로 그대로 두고,
       남는 높이는 가운데 행에만 나누어 준다. */
    if (n > 2) {
      const per = gap / (n - 2);
      for (let i = 1; i < n - 1; i++) hs[i] = +(hs[i] + per).toFixed(3);
      const idx = n - 2;
      const rest = hs.reduce((a, v) => a + v, 0) - hs[idx];
      hs[idx] = +(total - rest).toFixed(3);
    } else {
      const per = n ? gap / n : 0;
      for (let i = 0; i < n; i++) hs[i] = +(hs[i] + per).toFixed(3);
    }
    return hs;
  }

  /* ── 주일예배(2·3부)·1부 ‘말 씀’ 연동 ────────
     같은 주일 같은 설교이므로 제목은 한 번만 넣어도 양쪽에 함께 들어간다. */
  function rowsOf(gi) {
    const v = get('bulletin.order' + gi);
    return Array.isArray(v) ? v : [];
  }
  function sermonIndex(rows) {
    return rows.findIndex(r => isSermonKey(r && r.k));
  }
  const twinOf = gi => (String(gi) === '23' ? '1' : '23');

  /* 저장된 자료에 한쪽만 제목이 있으면 다른 쪽을 채운다(기존 저장분 보충) */
  function ensureSermonLink() {
    const a = rowsOf('23'), b = rowsOf('1');
    const ai = sermonIndex(a), bi = sermonIndex(b);
    if (ai < 0 || bi < 0) return;
    let changed = false;
    const at = String(a[ai].d || '').trim(), bt = String(b[bi].d || '').trim();
    if (!bt && at) { set('bulletin.order1.' + bi + '.d', a[ai].d); changed = true; }
    else if (!at && bt) { set('bulletin.order23.' + ai + '.d', b[bi].d); changed = true; }
    const aw = String(a[ai].w || '').trim(), bw = String(b[bi].w || '').trim();
    if (!bw && aw) { set('bulletin.order1.' + bi + '.w', a[ai].w); changed = true; }
    /* 글씨 크기·굵기도 같은 제목이므로 한쪽 값이 있으면 다른 쪽에 옮긴다 */
    const af = a[ai].fs, bf = b[bi].fs;
    if (af != null && bf == null) { set('bulletin.order1.' + bi + '.fs', af); changed = true; }
    else if (bf != null && af == null) { set('bulletin.order23.' + ai + '.fs', bf); changed = true; }
    const ab = a[ai].bd, bb = b[bi].bd;
    if (ab != null && bb == null) { set('bulletin.order1.' + bi + '.bd', ab); changed = true; }
    else if (bb != null && ab == null) { set('bulletin.order23.' + ai + '.bd', bb); changed = true; }
    if (changed) window.CPC.save();
  }

  /* ‘말 씀’ 행의 크기·굵기는 2·3부와 1부가 같은 제목이므로 함께 맞춘다 */
  function syncSermonFmt(path) {
    const m = String(path).match(/^bulletin\.order(23|1)\.(\d+)$/);
    if (!m) return;
    const gi = m[1], idx = parseInt(m[2], 10);
    if (sermonIndex(rowsOf(gi)) !== idx) return;
    const tgi = twinOf(gi), ti = sermonIndex(rowsOf(tgi));
    if (ti < 0) return;
    const src = get(path) || {}, tp = 'bulletin.order' + tgi + '.' + ti;
    if (src.fs != null) set(tp + '.fs', src.fs);
    if (src.bd != null) set(tp + '.bd', src.bd);
    paintFmt(tp);
  }

  /* 한쪽에 입력하면 다른 쪽 값도 함께 바꾸고, 화면 칸도 따라 바뀌게 한다 */
  function syncSermonFields(fromGi) {
    const from = rowsOf(fromGi), to = rowsOf(twinOf(fromGi));
    const fi = sermonIndex(from), ti = sermonIndex(to);
    if (fi < 0 || ti < 0) return;
    const src = from[fi];
    const base = 'bulletin.order' + twinOf(fromGi) + '.' + ti;
    set(base + '.d', src.d || '');
    const withW = String(fromGi) === '23' && String(src.w || '').trim();
    if (withW) set(base + '.w', src.w);
    document.querySelectorAll('[data-path="' + base + '.d"], [data-path="' + base + '.w"]').forEach(el => {
      if (el === document.activeElement) return;
      el.value = String(el.dataset.path).slice(-1) === 'd' ? (src.d || '') : (withW ? src.w : el.value);
    });
  }

  let sermonBound = false;
  function bindSermonLink() {
    if (sermonBound) return;
    sermonBound = true;
    document.addEventListener('input', e => {
      const el = e.target.closest('[data-path]');
      if (!el) return;
      const m = String(el.dataset.path || '').match(/^bulletin\.order(23|1)\.(\d+)\.(d|w)$/);
      if (!m) return;
      if (sermonIndex(rowsOf(m[1])) !== parseInt(m[2], 10)) return;
      syncSermonFields(m[1]);
      window.CPC.refreshPreview(140);
    });
  }

  /* ── 미리보기 ───────────────────────────── */
  /* 가운데 칸 — 한 줄은 좌우 점선 사이에, 두 줄(찬 양)은 한 덩어리로 세로 가운데 */
  function midCell(ds, bold) {
    const list = ds.length ? ds : [''];
    if (list.length > 1) {
      return `<div class="ml ml2"><span class="dg"></span>` +
        `<div class="mv2${bold ? ' b' : ''}">${list.map(v => `<div>${esc(v)}</div>`).join('')}</div>` +
        `<span class="dg"></span></div>`;
    }
    const v = list[0];
    const t = v && String(v).trim() ? `<span class="mv${bold ? ' b' : ''}">${esc(v)}</span>` : '';
    return `<div class="ml"><span class="dg"></span>${t ? t + '<span class="dg"></span>' : ''}</div>`;
  }
  function orderTable(rows, hs) {
    const H = hs || rows.map(rowMm);
    return `<table class="doc-table ord">
      <colgroup><col class="c-k"><col class="c-m"><col class="c-w"></colgroup>
      ${rows.map((r, i) => {
        const ds = [r.d, r.d2].filter(v => v && String(v).trim());
        const ws = [r.w, r.w2].filter(v => v && String(v).trim());
        const cls = [i === 0 ? 'fr' : '', i === rows.length - 1 ? 'lr' : ''].filter(Boolean).join(' ');
        const sermon = isSermonKey(r.k);
        const fs = rowFont(r);
        /* 기본값(설교 11pt·나머지 9pt)과 다를 때만 칸에 직접 크기를 적는다 */
        const dev = Math.abs(fs - baseFont(r)) > 0.01;
        return `<tr${cls ? ` class="${cls}"` : ''} style="height:${H[i]}mm">
        <td class="k"><div class="kw"><span class="star">${r.s ? '*' : ''}</span>${spread(r.k, 'ks')}</div></td>
        <td class="m${sermon ? ' sv' : ''}"${dev ? ` style="font-size:${fs}pt"` : ''}>${midCell(ds, rowBold(r))}</td>
        <td class="w">${ws.map(v => `<div class="wl">${spread(v, 'ws')}</div>`).join('')}</td>
      </tr>`;
      }).join('')}
      <tr><td colspan="3" class="ord-note">* 표는 일어서서</td></tr>
    </table>`;
  }
  function meetingsTable(rows) {
    const W = ['19.3%', '16.4%', '12.8%', '16.4%', '22.4%', '12.7%'];
    return `<table class="doc-table bul-table meet nowrap">
      <colgroup>${W.map(w => `<col style="width:${w}">`).join('')}</colgroup>
      ${rows.map((r, i) => `<tr>${r.map((c, j) => `<td class="${j === 3 ? 'l grp' : ''}">${esc(c)}</td>`).join('')}</tr>`).join('')}
    </table>`;
  }
  function head(B) {
    return `<div class="bul-head"><span>${esc(B.issueYear)} ${esc(B.issueWeek)}</span><span>${krDate(B.date)}</span></div>`;
  }
  function adsHtml(B, idxList) {
    return idxList.map(i => {
      const a = B.ads[i];
      return `<div class="sosik" style="margin-bottom:2mm">
        <p class="ad-t">${i + 1}. ${esc(a.title || '')}</p>
        ${lines(a.body).map(t => `<p style="padding-left:3.6mm">${esc(t)}</p>`).join('')}
        ${lines(a.info).map(t => `<p class="ad-i" style="padding-left:3.6mm">${esc(t)}</p>`).join('')}
      </div>`;
    }).join('');
  }
  function splitAds(B) {
    const budget = 44;
    const cols = []; let cur = [], acc = 0;
    for (let i = 0; i < (B.ads || []).length; i++) {
      const a = B.ads[i];
      const l = 2 + lines(a.body).length + lines(a.info).length;
      if (acc + l > budget && cur.length) { cols.push(cur); cur = []; acc = 0; }
      cur.push(i); acc += l;
    }
    if (cur.length) cols.push(cur);
    return cols;
  }
  function workerLines(v) {
    const raw = String(v == null ? '' : v);
    /* ‘이번주(…) … / 다음주(…)' 는 실제 주보처럼 두 줄로 나눈다 */
    const parts = raw.indexOf('\n') > -1 ? raw.split('\n')
      : (/다음주\s*\(/.test(raw) ? raw.split(/\s+\/\s+/) : [raw]);
    return parts.map(t => t.trim()).filter(Boolean);
  }
  function workersTable(B) {
    return `<table class="doc-table wk">
      ${B.workers.map(w => `<tr>
        <td class="wk-k">${esc(w.k)}</td>
        <td class="wk-v">${workerLines(w.v).map(t => `<div>${esc(t).replace(/ {2}/g, '&nbsp;&nbsp;')}</div>`).join('')}</td>
      </tr>`).join('')}
    </table>`;
  }
  function familyTable(B) {
    const rows = (B.newFamily || []).filter(r => r && (r.no || r.name || r.group));
    const body = rows.length
      ? rows.map(r => `<tr><td>${esc(r.no)}</td><td>${esc(r.name)}</td><td>${esc(r.group)}</td></tr>`).join('')
      : '<tr class="blank"><td colspan="3">&nbsp;</td></tr>';
    return `<table class="doc-table fam3">
      <colgroup><col style="width:32%"><col style="width:38%"><col style="width:30%"></colgroup>
      <tr class="hd"><td>교인번호</td><td>이 름</td><td>전도회</td></tr>
      ${body}
    </table>`;
  }
  function eventBox(B) {
    return `<div class="event-box">
      <div class="eb-title">교 회 행 사 일 정</div>
      <div class="eb-list">
        ${(B.events || []).map(e => `<div class="eb-row"><span class="eb-d">${esc(e.date)}</span><span class="eb-l">${esc(e.label)}</span></div>`).join('')}
      </div>
    </div>`;
  }

  function preview() {
    ensureSermonLink();
    const B = get('bulletin');
    const cols = splitAds(B);
    const pages = [];
    const gyouLines = lines(B.gyoudong);
    const noG = B.ads.length + 1;
    const noFlower = B.ads.length + (gyouLines.length ? 2 : 1);
    const noManna = noFlower + 1;
    /* 좌·우 예배순서 표의 총 높이를 같게 맞춘다 */
    const ordTarget = Math.max(ordNatural(B.order23), ordNatural(B.order1));
    const hsL = ordHeights(B.order23, ordTarget);
    const hsR = ordHeights(B.order1, ordTarget);

    // 1쪽 — 왼단: 2·3부 예배 + 예배 및 모임 안내 / 오른단: 1부 예배 + 예배위원
    pages.push({
      cls: 'pg-bulletin',
      html: `<div class="bul-cols">
        <div class="bul-col">
          ${head(B)}
          <div class="bul-title doc-title">${esc(B.title23)}</div>
          <table class="doc-table bul-hd-tbl">
            <colgroup><col style="width:56%"><col></colgroup>
            <tr class="hdrow"><td>${esc(B.s2)}</td><td></td></tr>
            <tr class="hdrow"><td>${esc(B.s3)}</td><td class="r">${esc(B.s23social)}</td></tr>
          </table>
          ${orderTable(B.order23, hsL)}
          <div class="bul-sub doc-title" style="margin-top:3.4mm">예 배 및 모 임 안 내</div>
          ${meetingsTable(B.meetings)}
        </div>
        <div class="bul-col">
          ${head(B)}
          <div class="bul-title doc-title" style="font-size:14pt">${esc(B.title1)}</div>
          <table class="doc-table bul-hd-tbl">
            <colgroup><col style="width:56%"><col></colgroup>
            <tr class="hdrow"><td>&nbsp;</td><td></td></tr>
            <tr class="hdrow"><td>${esc(B.s1)}</td><td class="r">${esc(B.s1social)}</td></tr>
          </table>
          ${orderTable(B.order1, hsR)}
          <div class="bul-sub doc-title" style="margin-top:3.4mm">예 배 위 원 및 봉 사 위 원</div>
          ${workersTable(B)}
        </div>
      </div>`
    });

    // 2쪽 이후 — CPC 소식 (단별)
    for (let i = 0; i < cols.length; i += 2) {
      const left = cols[i] || [];
      const right = cols[i + 1] || [];
      const last = i + 2 >= cols.length;
      pages.push({
        cls: 'pg-bulletin',
        html: `<div class="bul-cols">
          <div class="bul-col">
            ${i === 0 ? '<div class="bul-sub doc-title" style="margin-top:0">CPC 소 식</div>' : ''}
            ${adsHtml(B, left)}
          </div>
          <div class="bul-col">
            ${last ? `
              ${right.length ? adsHtml(B, right) : ''}
              <div class="bul-sub doc-title" style="margin-top:${right.length ? '3mm' : '0'}">새 가 족 을 환 영 합 니 다</div>
              ${lines(B.welcome).map(t => `<p style="margin:0 0 .9mm;padding-left:${t.startsWith('・') ? '0' : '3.6mm'}">${esc(t)}</p>`).join('')}
              ${familyTable(B)}
              <div class="fam-rule"></div>
              ${gyouLines.length ? `<div class="sosik" style="margin-bottom:1.6mm">
                <p class="ad-t">${noG}. 교우동정</p>
                ${gyouLines.map(t => `<p style="padding-left:3.6mm">${esc(t)}</p>`).join('')}
              </div>` : ''}
              <div class="sosik">
                <p class="ad-t">${noFlower}. 오늘 강단 꽃 &nbsp;&nbsp;&nbsp; ${esc(B.flower)}</p>
                <p class="ad-t">${noManna}. 오늘 만나 대접 &nbsp;&nbsp; ${esc(B.manna)}</p>
              </div>
              <div style="margin-top:3.4mm">${eventBox(B)}</div>` : adsHtml(B, right)}
          </div>
        </div>`
      });
    }
    return pages;
  }

  /* ── DOCX ───────────────────────────────── */
  /* 가운데 칸: 탭 리더(점선)로 글자 양쪽을 채운다 */
  function midParas(vals, cellW, bold, sz) {
    const list = vals.filter(v => v && String(v).trim());
    const use = list.length ? list : [''];
    return use.map(v => DX.p(v ? '\t' + v + '\t' : '\t', {
      sz: sz || FS_BASE, b: !!bold, align: 'left', line: 240, before: 0, after: 0,
      tabs: v
        ? [{ pos: cellW / 2, align: 'center', leader: 'dot' }, { pos: cellW - 0.12, align: 'right', leader: 'dot' }]
        : [{ pos: cellW - 0.12, align: 'left', leader: 'dot' }]
    }));
  }
  const ORD_W = [0.5, 1.95, 6.5, 2.35];
  /* 행 높이(twips) — 왼단 13행(찬양 2줄)·오른단 15행의 표 총 높이를 같게 맞춘다.
     첫 행(* 예배의 선언)과 마지막 행(* 축 도)은 양단 같은 높이로 두고 남는 높이는 가운데 행에 준다. */
  const ORD_DX_ROW = 340;   /* 한 줄 행 기본 높이 */
  const ORD_DX_DBL = 472;   /* 내용이 두 줄인 행 */
  /* 행마다 정한 글씨 크기만큼 Word 행 높이도 늘린다 (1pt = 20 twips) */
  function orderDocxH(r) {
    const lines = ordLines(r);
    const base = lines > 1 ? ORD_DX_DBL : ORD_DX_ROW;
    return base + Math.round(Math.max(0, (rowFont(r) - FS_BASE) * ORD_LH * 20 * lines));
  }
  function ordHeightsDocx(order23, order1) {
    const pick = rows => rows.map(orderDocxH);
    const dbls = rows => rows.map(r => ordLines(r) > 1);
    const sum = a => a.reduce((x, y) => x + y, 0);
    const aL = pick(order23), aR = pick(order1), dL = dbls(order23), dR = dbls(order1);
    const total = Math.max(sum(aL), sum(aR));
    const fit = (a, dbl) => {
      const n = a.length;
      if (n <= 2) return a.slice();
      const inner = a.slice(1, -1), innerD = dbl.slice(1, -1);
      const fixed = a[0] + a[n - 1];
      const doubles = sum(inner.filter((h, i) => innerD[i]));
      const singles = innerD.filter(d => !d).length;
      const per = singles ? Math.round((total - fixed - doubles) / singles) : ORD_DX_ROW;
      const out = inner.map((h, i) => (innerD[i] ? h : per));
      let diff = total - fixed - sum(out);
      for (let i = 0; i < out.length && diff !== 0; i++) {
        if (innerD[i]) continue;
        const adj = diff > 0 ? 1 : -1;
        out[i] += adj; diff -= adj;
      }
      return [a[0]].concat(out, [a[n - 1]]);
    };
    return { L: fit(aL, dL), R: fit(aR, dR) };
  }
  function orderRowsDocx(rows, hs) {
    return rows.map((r, i) => {
      const ds = [r.d, r.d2].filter(v => v && String(v).trim());
      const ws = [r.w, r.w2].filter(v => v && String(v).trim());
      return {
        h: (hs && hs[i]) || orderDocxH(r),
        cells: [
          { t: r.s ? '*' : '', sz: FS_BASE, align: 'left' },
          { t: String(r.k || '').replace(/\s+/g, ''), sz: FS_BASE, align: 'distribute', b: true },
          { paras: midParas(ds, ORD_W[2], rowBold(r), rowFont(r)) },
          { paras: (ws.length ? ws : ['']).map(v => DX.p(v, { sz: 8, align: 'distribute', line: 240, before: 0, after: 0 })) }
        ]
      };
    });
  }
  function docx() {
    DX.reset();
    ensureSermonLink();
    const B = get('bulletin');
    const P = [];
    const D = (t, o) => DX.p(t, Object.assign({ sz: 9 }, o || {}));
    const headLine = () => DX.p([
      DX.runs(B.issueYear + ' ' + B.issueWeek, { sz: 8 }), DX.runs('\t', { sz: 8 }), DX.runs(krDate(B.date), { sz: 8 })
    ], { line: 240, tabs: [{ pos: 11.3, align: 'right' }] });
    const ordH = ordHeightsDocx(B.order23, B.order1);
    const orderTableDocx = (rows, hs) => DX.table(orderRowsDocx(rows, hs), { widths: ORD_W, border: 'none', sz: 9, pad: 20 });

    // ── 1쪽 왼단
    P.push(headLine());
    P.push(D(B.title23, { align: 'center', sz: 15, b: true, spacing: 5, before: 100, after: 60, line: 400, lineRule: 'exact' }));
    P.push(D(B.s2 || '', { align: 'left', sz: 9, line: 240 }));
    /* 실제 주보처럼 사회자 이름은 둘째 줄(3부 시간과 같은 줄)에 두고 그 아래에 구분 실선 */
    P.push(DX.p([DX.runs(B.s3 || '', { sz: 9 }), DX.runs('\t' + (B.s23social || ''), { sz: 9 })],
      { line: 240, tabs: [{ pos: 11.3, align: 'right' }], border: { sz: 6, val: 'single' } }));
    P.push(orderTableDocx(B.order23, ordH.L));
    P.push(DX.p([DX.runs('* 표는 일어서서', { sz: 7 })], { line: 240, after: 120 }));
    P.push(D('예 배 및 모 임 안 내', { align: 'center', sz: 10, b: true, spacing: 3, before: 180, after: 60 }));
    P.push(DX.table(B.meetings.map((r, i) => ({
      cells: r.map((c, j) => ({
        t: c, sz: 7, align: j === 3 ? 'left' : 'center', b: i === 0, shd: i === 0 ? 'E6E6E6' : null,
        edges: j === 3 ? { left: ['single', 12], top: ['single', 4], bottom: ['single', 4], right: ['single', 4] } : undefined
      }))
    })), { widths: [2.25, 1.8, 1.38, 1.8, 2.6, 1.47], border: 'single', borderSz: 4, sz: 7, pad: 15 }));
    P.push(DX.colBreak());

    // ── 1쪽 오른단
    P.push(headLine());
    P.push(D(B.title1, { align: 'center', sz: 14, b: true, spacing: 4, before: 100, after: 60, line: 400, lineRule: 'exact' }));
    /* 2부·3부(2줄)와 1부(1줄)의 구분 실선이 같은 높이에 오도록 빈 줄을 먼저 둔다 */
    P.push(DX.empty({ sz: 9, line: 240 }));
    P.push(DX.p([DX.runs(B.s1 || '', { sz: 9 }), DX.runs('\t' + (B.s1social || ''), { sz: 9 })],
      { line: 240, tabs: [{ pos: 11.3, align: 'right' }], border: { sz: 6, val: 'single' } }));
    P.push(orderTableDocx(B.order1, ordH.R));
    P.push(DX.p([DX.runs('* 표는 일어서서', { sz: 7 })], { line: 240, after: 120 }));
    P.push(D('예 배 위 원 및 봉 사 위 원', { align: 'center', sz: 10, b: true, spacing: 3, before: 180, after: 60 }));
    const lastW = B.workers.length - 1;
    P.push(DX.table(B.workers.map((w, i) => {
      const ed = i < lastW ? { bottom: ['dotted', 4] } : undefined;
      return {
        cells: [
          { t: w.k, sz: 7.5, align: 'left', valign: 'center', edges: ed },
          { paras: workerLines(w.v).map(t => DX.p(t, { sz: 8, align: 'left', line: 260 })), edges: ed }
        ]
      };
    }), { widths: [3.2, 8.15], border: 'none', sz: 8, pad: 15 }));
    P.push(DX.pageBreak());

    // ── 2쪽 이후: CPC 소식
    const cols = splitAds(B);
    const adsBlock = (idxList) => {
      idxList.forEach(i => {
        const a = B.ads[i];
        P.push(D((i + 1) + '. ' + (a.title || ''), { sz: 9, after: 20 }));
        lines(a.body).forEach(t => P.push(D(t, { sz: 9, indent: 200, line: 240 })));
        lines(a.info).forEach(t => P.push(D(t, { sz: 8.5, indent: 200, line: 240 })));
        P.push(DX.empty({ line: 240 }));
      });
    };
    for (let i = 0; i < cols.length; i += 2) {
      const left = cols[i] || [];
      const right = cols[i + 1] || [];
      const last = i + 2 >= cols.length;
      P.push(D('CPC 소 식', { align: 'center', sz: 10, b: true, spacing: 3, after: 80 }));
      adsBlock(left);
      P.push(DX.colBreak());
      if (last) {
        if (right.length) { adsBlock(right); P.push(DX.empty({ line: 240 })); }
        P.push(D('새 가 족 을 환 영 합 니 다', { align: 'center', sz: 10, b: true, spacing: 3, before: right.length ? 200 : 0, after: 60 }));
        lines(B.welcome).forEach(t => P.push(D(t, { sz: 9, indent: t.startsWith('・') ? 0 : 200, line: 240 })));
        // 새가족 표 (등록자가 없으면 빈 한 줄)
        const fam = (B.newFamily || []).filter(r => r && (r.no || r.name || r.group));
        const famRows = fam.length ? fam : [{ no: '', name: '', group: '' }];
        P.push(DX.p('', { after: 40 }));
        P.push(DX.table(
          [{ cells: ['교인번호', '이 름', '전도회'].map(t => ({ t, sz: 7.5, align: 'center', b: true, shd: 'CBCBCB' })) }]
            .concat(famRows.map(r => ({
              h: 280,
              cells: [{ t: r.no, sz: 7.5, align: 'center' }, { t: r.name, sz: 7.5, align: 'center' }, { t: r.group, sz: 7.5, align: 'center' }]
            }))),
          { widths: [1.6, 1.9, 1.5], border: 'single', borderSz: 4, sz: 7.5, pad: 20 }));
        // 이중 구분선
        P.push(DX.p('', { border: { val: 'double', sz: 6 }, before: 120, after: 140 }));
        const gy = lines(B.gyoudong);
        const noG = B.ads.length + 1;
        const noFlower = B.ads.length + (gy.length ? 2 : 1);
        const noManna = noFlower + 1;
        if (gy.length) {
          P.push(D(noG + '. 교우동정', { sz: 9, after: 20 }));
          gy.forEach(t => P.push(D(t, { sz: 8.8, indent: 200, line: 240 })));
        }
        P.push(D(noFlower + '. 오늘 강단 꽃        ' + (B.flower || ''), { sz: 9, before: gy.length ? 120 : 160 }));
        P.push(D(noManna + '. 오늘 만나 대접     ' + (B.manna || ''), { sz: 9, after: 160 }));
        // 교회 행사 일정 (이중 테두리 상자)
        P.push(DX.table([
          { cells: [{ t: '교 회 행 사 일 정', span: 3, sz: 9, align: 'center', b: true, edges: { bottom: null } }] }
        ].concat((B.events || []).map(e => ({
          cells: [
            { t: '', sz: 8 },
            { t: e.date, sz: 8, align: 'left' },
            { t: e.label, sz: 8, align: 'left' }
          ]
        }))), { widths: [1.2, 4.4, 5.7], border: 'double', borderSz: 8, inside: false, sz: 8, pad: 40 }));
      } else {
        adsBlock(right);
        P.push(DX.pageBreak());
        P.push(D('CPC 소 식', { align: 'center', sz: 10, b: true, spacing: 3, after: 80 }));
        P.push(DX.colBreak());
      }
    }

    return DX.build({
      body: P.join(''),
      title: '주일예배 주보 ' + krDate(B.date),
      defaultSz: 9,
      sect: { w: 11, h: 8.5, landscape: true, margins: [0.3125, 0.5, 0.375, 0.5], cols: 2, space: 1 }
    });
  }

  window.CPC.register({
    id: 'bulletin', icon: '📰', name: '주일 주보', pageCls: 'pg-bulletin',
    hint: '내용을 고치면 미리보기에 바로 반영됩니다.',
    editor, preview,
    previewTitle: () => '주일 주보',
    action(act, btn) {
      if (act === 'newWeek') {
        archiveCurrent();
        const d = new Date(get('bulletin.date') || Date.now());
        d.setDate(d.getDate() + 7);
        set('bulletin.date', d.toISOString().slice(0, 10));
        const w = String(get('bulletin.issueWeek') || '').match(/(\d+)/);
        if (w) set('bulletin.issueWeek', get('bulletin.issueWeek').replace(/\d+/, String(Number(w[1]) + 1)));
        set('bulletin.ads', []);
        set('bulletin.flower', '');
        set('bulletin.manna', '');
        window.CPC.toast('새 주보를 시작했습니다. 지난 주보는 보관함에 있습니다.', 'ok', 3200);
        return true;
      }
      if (act === 'archiveNow') {
        archiveCurrent();
        window.CPC.toast('현재 주보를 보관했습니다', 'ok');
        return true;
      }
      if (act === 'loadArchive') {
        const a = (get('bulletinArchive') || [])[parseInt(btn.dataset.index, 10)];
        if (!a) return true;
        if (!window.confirm(a.label + ' 주보를 불러올까요? 지금 내용은 보관함에 저장됩니다.')) return true;
        archiveCurrent();
        set('bulletin', JSON.parse(JSON.stringify(a.data)));
        window.CPC.toast(a.label + ' 주보를 불러왔습니다', 'ok');
        return true;
      }
      if (act === 'delArchive') {
        const arr = get('bulletinArchive') || [];
        const i = parseInt(btn.dataset.index, 10);
        if (!window.confirm('보관한 주보 ‘' + arr[i].label + '’을 삭제할까요?')) return true;
        arr.splice(i, 1);
        return true;
      }
      if (act === 'clearOld') {
        if (!get('bulletin.ads').length) { window.CPC.toast('이미 비어 있습니다'); return true; }
        if (!window.confirm('이번 주 CPC 소식 광고 ' + get('bulletin.ads').length + '개를 모두 비웁니다. 계속할까요?')) return true;
        set('bulletin.ads', []);
        set('bulletin.lastClearedAt', new Date().toISOString());
        window.CPC.toast('CPC 소식을 비웠습니다', 'ok');
        return true;
      }
      return false;
    },
    toolbar() {
      return `<button class="btn accent sm" data-act="newWeek">＋ 다음 주 새 주보</button>
        <button class="btn sm" data-act="archiveNow">📥 현재 주보 보관</button>
        <button class="btn sm" data-act="clearOld">🧹 광고 전체 비우기</button>`;
    },
    pdfName: () => (get('bulletin.date') || '').replace(/-/g, '') + ' 주일예배',
    docxName: () => (get('bulletin.date') || '').replace(/-/g, '') + ' 주일예배',
    docx
  });
})();
