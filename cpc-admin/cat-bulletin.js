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
    const B = get('bulletin');
    const orderRows = (list) => UI.rep(list, get(list), (r, i) => `
      ${UI.grid(2, UI.f('순서 항목', `${list}.${i}.k`) + UI.f('담당', `${list}.${i}.w`))}
      ${UI.f('내용(찬송 장수·곡명·성경 본문)', `${list}.${i}.d`)}
      ${UI.grid(2, UI.f('내용 2 (2부/3부일 때)', `${list}.${i}.d2`) + UI.f('담당 2', `${list}.${i}.w2`))}
      ${UI.chk('일어서서 (*표시)', `${list}.${i}.s`)}
    `, { fresh: { k: '', d: '', w: '' }, addLabel: '순서 추가' });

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
    ${UI.section('2·3부 예배순서', orderRows('bulletin.order23'), { aside: '‘*’는 일어서서' })}
    ${UI.section('1부 예배순서', orderRows('bulletin.order1'))}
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
    ${UI.section('강단 꽃 · 만나 대접 · 환영 문구', `
      ${UI.f('오늘 강단 꽃', 'bulletin.flower')}
      ${UI.f('오늘 만나 대접', 'bulletin.manna')}
      ${UI.ta('새가족 환영 문구', 'bulletin.welcome', { rows: 3 })}
    `)}`;
  }

  /* ── 미리보기 ───────────────────────────── */
  function midHtml(vals) {
    const W = 71.3, PT = 9;
    const list = vals.filter(v => v && String(v).trim());
    const use = list.length ? list : [''];
    return use.map(v => `<div style="white-space:nowrap;overflow:hidden;line-height:1.25">${window.CPC.dotLeader(v, W, PT)}<span style="padding:0 1.4mm">${esc(v)}</span>${window.CPC.dotLeader(v, W, PT)}</div>`).join('');
  }
  function orderTable(rows) {
    return `<table class="doc-table ord" style="width:100%">
      ${rows.map(r => `<tr>
        <td style="width:21mm" class="k">${r.s ? '*' : ''}${esc(r.k)}</td>
        <td style="text-align:center">${midHtml([r.d, r.d2])}</td>
        <td style="width:23mm;text-align:center" class="w">${esc(r.w || '')}${r.w2 ? '<br>' + esc(r.w2) : ''}</td>
      </tr>`).join('')}
      <tr><td colspan="3" style="font-size:7pt;padding-top:1.2mm">* 표는 일어서서</td></tr>
    </table>`;
  }
  function meetingsTable(rows) {
    return `<table class="doc-table bul-table nowrap" style="font-size:6.9pt">
      ${rows.map((r, i) => `<tr>${r.map((c, j) => `<td class="${j === 3 ? 'l' : ''}" ${i === 0 ? 'style="font-weight:700;background:#ededed"' : ''}>${esc(c)}</td>`).join('')}</tr>`).join('')}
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
  function workersTable(B) {
    return `<table class="doc-table" style="width:100%">
      ${B.workers.map(w => `<tr>
        <td style="width:32mm;font-size:7.8pt;vertical-align:top;padding-right:2mm">${esc(w.k)}</td>
        <td style="font-size:8pt;border-bottom:.4pt dotted #777;padding:.7mm 0">${nl2br(w.v || '')}</td>
      </tr>`).join('')}
    </table>`;
  }

  function preview() {
    const B = get('bulletin');
    const cols = splitAds(B);
    const pages = [];
    const noFlower = B.ads.length + 1;
    const noManna = B.ads.length + 2;

    // 1쪽 — 왼단: 2·3부 예배 + 예배 및 모임 안내 / 오른단: 1부 예배 + 예배위원
    pages.push({
      cls: 'pg-bulletin',
      html: `<div class="bul-cols">
        <div class="bul-col">
          ${head(B)}
          <div class="bul-title doc-title">${esc(B.title23)}</div>
          <table class="doc-table" style="font-size:8.4pt;margin-bottom:1.4mm">
            <tr><td style="width:56%">${esc(B.s2)}</td><td style="text-align:right">${esc(B.s23social)}</td></tr>
            <tr><td>${esc(B.s3)}</td><td></td></tr>
          </table>
          ${orderTable(B.order23)}
          <div class="bul-sub doc-title" style="margin-top:4mm">예 배 및 모 임 안 내</div>
          ${meetingsTable(B.meetings)}
        </div>
        <div class="bul-col">
          ${head(B)}
          <div class="bul-title doc-title" style="font-size:14pt">${esc(B.title1)}</div>
          <table class="doc-table" style="font-size:8.4pt;margin-bottom:1.4mm">
            <tr><td style="width:56%">${esc(B.s1)}</td><td style="text-align:right">${esc(B.s1social)}</td></tr>
          </table>
          ${orderTable(B.order1)}
          <div class="bul-sub doc-title" style="margin-top:5mm">예 배 위 원 및 봉 사 위 원</div>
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
              ${B.newFamily && B.newFamily.length ? `<table class="doc-table bul-table" style="margin-top:1.6mm">
                <tr><td style="width:33%">교인번호</td><td>이름</td><td style="width:26%">전도회</td></tr>
                ${B.newFamily.map(r => `<tr><td>${esc(r.no)}</td><td>${esc(r.name)}</td><td>${esc(r.group)}</td></tr>`).join('')}
              </table>` : ''}
              <div style="margin-top:2.4mm" class="sosik">
                <p class="ad-t">${noFlower}. 오늘 강단 꽃 &nbsp;&nbsp;&nbsp; ${esc(B.flower)}</p>
                <p class="ad-t">${noManna}. 오늘 만나 대접 &nbsp;&nbsp; ${esc(B.manna)}</p>
              </div>
              <div class="event-box" style="margin-top:3mm">
                <div style="text-align:center;font-weight:700;font-family:var(--font-title);font-size:8.8pt;margin-bottom:1mm">교 회 행 사 일 정</div>
                ${B.events.map(e => `<div class="eb-row"><span>${esc(e.date)}</span><span>${esc(e.label)}</span></div>`).join('')}
              </div>` : adsHtml(B, right)}
          </div>
        </div>`
      });
    }
    return pages;
  }

  /* ── DOCX ───────────────────────────────── */
  function midText(vals) {
    const W = 71.3, PT = 9;
    const list = vals.filter(v => v && String(v).trim());
    const use = list.length ? list : [''];
    return use.map(v => window.CPC.dotLeader(v, W, PT) + (v ? ' ' + v + ' ' : '') + window.CPC.dotLeader(v, W, PT)).join('\n');
  }
  function orderRowsDocx(rows) {
    return rows.map(r => ({
      cells: [
        { t: (r.s ? '*' : '') + (r.k || ''), sz: 9, align: 'left' },
        { t: midText([r.d, r.d2]), sz: 9, align: 'center' },
        { t: (r.w || '') + (r.w2 ? '\n' + r.w2 : ''), sz: 8, align: 'center', spacing: 1 }
      ]
    }));
  }
  function docx() {
    DX.reset();
    const B = get('bulletin');
    const P = [];
    const D = (t, o) => DX.p(t, Object.assign({ sz: 9 }, o || {}));
    const headLine = () => DX.p([
      DX.runs(B.issueYear + ' ' + B.issueWeek, { sz: 8 }), DX.runs('\t\t', { sz: 8 }), DX.runs(krDate(B.date), { sz: 8 })
    ], { line: 240 });
    const orderTableDocx = (rows, widths) => DX.table(orderRowsDocx(rows), { widths, border: 'single', borderSz: 4, sz: 9, pad: 20 });

    // ── 1쪽 왼단
    P.push(headLine());
    P.push(D(B.title23, { align: 'center', sz: 15, b: true, spacing: 5, before: 100, after: 60 }));
    P.push(DX.p([DX.runs(B.s2 || '', { sz: 9 }), DX.runs('\t' + (B.s23social || ''), { sz: 9 })], { line: 240 }));
    P.push(D(B.s3 || '', { align: 'left', sz: 9, line: 240 }));
    P.push(orderTableDocx(B.order23, [2.06, 7.13, 2.22]));
    P.push(DX.p([DX.runs('* 표는 일어서서', { sz: 7 })], { line: 240, after: 120 }));
    P.push(D('예 배 및 모 임 안 내', { align: 'center', sz: 10, b: true, spacing: 3, before: 160, after: 60 }));
    P.push(DX.table(B.meetings.map((r, i) => ({
      cells: r.map((c, j) => ({ t: c, sz: 7.5, align: j === 3 ? 'left' : 'center', b: i === 0, shd: i === 0 ? 'EDEDED' : null }))
    })), { widths: [2.18, 1.85, 1.45, 1.85, 2.53, 1.55], border: 'single', borderSz: 4, sz: 7.2, pad: 15 }));
    P.push(DX.colBreak());

    // ── 1쪽 오른단
    P.push(headLine());
    P.push(D(B.title1, { align: 'center', sz: 14, b: true, spacing: 4, before: 100, after: 60 }));
    P.push(D(B.s1 || '', { align: 'left', sz: 9, line: 240 }));
    P.push(DX.p([DX.runs('\t' + (B.s1social || ''), { sz: 9 })], { align: 'right' }));
    P.push(orderTableDocx(B.order1, [2.06, 7.13, 2.22]));
    P.push(DX.p([DX.runs('* 표는 일어서서', { sz: 7 })], { line: 240, after: 120 }));
    P.push(D('예 배 위 원 및 봉 사 위 원', { align: 'center', sz: 10, b: true, spacing: 3, before: 200, after: 60 }));
    P.push(DX.table(B.workers.map(w => ({
      cells: [{ t: w.k, sz: 7.8, align: 'left' }, { t: w.v, sz: 8, align: 'left' }]
    })), { widths: [3.33, 7.14], border: 'none', sz: 8, pad: 20 }));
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
        if (B.newFamily && B.newFamily.length) {
          P.push(DX.table([{ cells: [{ t: '교인번호', sz: 8, align: 'center', b: true }, { t: '이름', sz: 8, align: 'center', b: true }, { t: '전도회', sz: 8, align: 'center', b: true }] }]
            .concat(B.newFamily.map(r => ({ cells: [{ t: r.no, sz: 8, align: 'center' }, { t: r.name, sz: 8, align: 'center' }, { t: r.group, sz: 8, align: 'center' }] }))),
            { widths: [3, 5.5, 2.91], border: 'single', borderSz: 4, sz: 8, pad: 20 }));
        }
        P.push(D((B.ads.length + 1) + '. 오늘 강단 꽃        ' + (B.flower || ''), { sz: 9, before: 160 }));
        P.push(D((B.ads.length + 2) + '. 오늘 만나 대접     ' + (B.manna || ''), { sz: 9 }));
        P.push(D('교 회 행 사 일 정', { align: 'center', sz: 9.5, b: true, before: 240, after: 60 }));
        P.push(DX.table(B.events.map(e => ({
          cells: [{ t: e.date, sz: 8, align: 'left' }, { t: e.label, sz: 8, align: 'right' }]
        })), { widths: [5.5, 5.91], border: 'single', borderSz: 8, sz: 8, pad: 30 }));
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
