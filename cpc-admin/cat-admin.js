/* cat-admin.js — 📅 2026 행정 (행사계획표 · 위원회조직 · 교사임명) */
(function () {
  const { esc, get, set, uid } = window.CPC;
  const UI = window.UI;
  const MONTHS = ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'];

  function eventsFiltered() {
    const f = get('admin.filter') || {};
    let list = get('admin.events') || [];
    if (f.month && f.month !== 'all') list = list.filter(e => e.month === f.month);
    if (f.q && f.q.trim()) {
      const q = f.q.trim();
      list = list.filter(e => (String(e.event) + String(e.school) + String(e.date)).includes(q));
    }
    return list;
  }

  function editorEvent() {
    const f = get('admin.filter') || (set('admin.filter', { month: 'all', q: '' }), get('admin.filter'));
    const rows = eventsFiltered();
    const sel = get('admin.eventSel');
    const all = get('admin.events') || [];
    const idx = all.findIndex(e => e.id === sel);
    return `
    ${UI.section('행사계획표', `
      <div class="filter-row">
        <select data-path="admin.filter.month" data-rerender="1">
          <option value="all" ${f.month === 'all' ? 'selected' : ''}>전체 월</option>
          ${MONTHS.map(m => `<option value="${m}" ${f.month === m ? 'selected' : ''}>${m}</option>`).join('')}
        </select>
        <input type="text" data-path="admin.filter.q" data-rerender="1" value="${esc(f.q || '')}" placeholder="행사 검색">
      </div>
      <div class="hint">행을 누르면 아래에서 수정할 수 있습니다. 총 ${all.length}건.</div>
    `, { aside: rows.length + '건' })}
    ${idx >= 0 ? UI.section('선택한 행사 수정', `
      ${UI.grid(3, UI.f('월', `admin.events.${idx}.month`) + UI.f('날짜', `admin.events.${idx}.date`) + UI.f('교회학교', `admin.events.${idx}.school`))}
      ${UI.f('교회행사', `admin.events.${idx}.event`)}
      <div class="row"><button class="btn sm" data-set="admin.eventSel" data-value="">닫기</button></div>
    `) : ''}
    ${UI.section('목록', `
      <div style="overflow:auto">
      <table class="list-table">
        <thead><tr><th>월</th><th>날짜</th><th>교회행사</th><th>교회학교</th></tr></thead>
        <tbody>
        ${rows.map(e => {
          const i = all.findIndex(x => x.id === e.id);
          return `<tr data-set="admin.eventSel" data-value="${e.id}" class="${e.id === sel ? 'on' : ''}" style="cursor:pointer">
            <td>${esc(e.month)}</td><td style="white-space:nowrap">${esc(e.date)}</td>
            <td><b>${esc(e.event)}</b></td><td style="font-size:12px">${esc(e.school)}</td></tr>`;
        }).join('') || '<tr><td colspan="4" class="empty">해당 행사가 없습니다</td></tr>'}
        </tbody>
      </table></div>
      <div style="margin-top:8px">${UI.addBtn('admin.events', { id: '', month: '1월', date: '', event: '', school: '' }, '행사 추가')}</div>
    `)}
    ${UI.section('내보내기', `<div class="row">
      <button class="btn" data-act="csvEvents">CSV 내려받기</button>
      <button class="btn" data-act="xlsxEvents">XLSX 내려받기</button>
    </div>`)}`;
  }

  function editorCommittee() {
    const lines = get('admin.committees') || [];
    return UI.section('2026년 위원회 조직', `
      ${UI.ta('한 줄에 하나씩 (원본 문서 순서 그대로)', 'admin.committees', { rows: 18, mono: true, array: true })}
      <div class="hint">줄을 고치거나 추가하면 미리보기·DOCX에 그대로 반영됩니다. ${lines.length}줄.</div>
    `, { note: '제1~4위원회, 각 위원회·팀 구성이 들어 있습니다.' });
  }

  function editorTeacher() {
    return UI.section('2026년 교사 임명', `
      ${UI.ta('한 줄에 하나씩 ([부서] 표기로 구분)', 'admin.teachers', { rows: 18, mono: true, array: true })}
      <div class="hint">‘[영아부]’처럼 대괄호로 시작하는 줄이 새 부서 블록이 됩니다.</div>
    `);
  }

  function previewEvent() {
    const rows = eventsFiltered();
    const per = 26;
    const pages = [];
    for (let i = 0; i < Math.max(1, Math.ceil(rows.length / per)); i++) {
      const part = rows.slice(i * per, (i + 1) * per);
      pages.push({
        cls: 'pg-portrait',
        html: `<div style="padding:2mm">
          <div class="adm-h" style="font-size:18pt">${esc(get('admin.year') || '2026')} 교회 행사계획</div>
          <table class="adm-table">
            <thead><tr><th style="width:12%">월</th><th style="width:20%">날짜</th><th>교회행사</th><th style="width:26%">교회학교</th></tr></thead>
            <tbody>${part.map(e => `<tr><td class="c">${esc(e.month)}</td><td class="c">${esc(e.date)}</td><td>${esc(e.event)}</td><td>${esc(e.school)}</td></tr>`).join('')}</tbody>
          </table>
        </div>`
      });
    }
    return pages;
  }
  function stripTitle(lines, title) {
    const l = (lines || []).slice();
    if (l.length && String(l[0]).replace(/\s/g, '').includes(String(title).replace(/\s/g, '').slice(-6))) l.shift();
    return l;
  }
  function previewCommittee() {
    const lines = stripTitle(get('admin.committees'), '위원회 조직');
    const per = 84;
    const pages = [];
    for (let i = 0; i < Math.max(1, Math.ceil(lines.length / per)); i++) {
      const part = lines.slice(i * per, (i + 1) * per);
      pages.push({
        cls: 'pg-portrait',
        html: `<div style="padding:2mm 4mm">
          <div class="adm-h">2026년 CPC 위원회 조직${i ? ' (' + (i + 1) + ')' : ''}</div>
          <div class="adm-line" style="font-size:9.3pt;line-height:1.45;column-count:2;column-gap:8mm">
            ${part.map(t => `<div style="${t.startsWith('제') && t.includes('위원회:') ? 'font-weight:700;margin-top:2mm' : t.startsWith('[') ? 'font-weight:700;margin-top:1.5mm' : ''}">${esc(t)}</div>`).join('')}
          </div>
        </div>`
      });
    }
    return pages;
  }
  function previewTeacher() {
    const lines = stripTitle(get('admin.teachers'), '교사 임명');
    const blocks = [];
    let cur = null;
    lines.forEach((t, i) => {
      if (i === 0 && !t.startsWith('[')) { blocks.push({ title: t, lines: [] }); cur = null; return; }
      if (t.startsWith('[')) { cur = { title: t.replace(/[\[\]]/g, ''), lines: [] }; blocks.push(cur); }
      else if (cur) cur.lines.push(t);
      else if (!blocks.length) { blocks.push({ title: '', lines: [t] }); }
      else blocks[0].lines.push(t);
    });
    return [{
      cls: 'pg-portrait',
      html: `<div style="padding:2mm 4mm">
        <div class="adm-h">2026년 교사 임명</div>
        ${blocks.map(b => `<div style="margin-bottom:3.4mm">
          <div class="adm-t" style="margin:0 0 1mm">[${esc(b.title)}]</div>
          <div style="font-size:9.4pt;line-height:1.5">${b.lines.map(t => `<div>${esc(t)}</div>`).join('')}</div></div>`).join('')}
      </div>`
    }];
  }

  function docxByTab(sub) {
    DX.reset();
    if (sub.id === 'committee') {
      const lines = stripTitle(get('admin.committees'), '위원회 조직');
      const P = [DX.p('2026년 CPC 위원회 조직', { align: 'center', sz: 18, b: true, after: 300 })];
      lines.forEach(t => {
        const bold = t.startsWith('제') && t.includes('위원회:');
        P.push(DX.p(t, { sz: bold ? 12 : 10, b: bold, before: bold ? 160 : 0, line: 260 }));
      });
      return DX.build({ body: P.join(''), title: '2026 위원회조직', defaultSz: 10, sect: { w: 8.5, h: 11, margins: [0.6, 0.7, 0.6, 0.7] } });
    }
    if (sub.id === 'teacher') {
      const lines = stripTitle(get('admin.teachers'), '교사 임명');
      const P = [DX.p('2026년 교사 임명', { align: 'center', sz: 18, b: true, after: 300 })];
      lines.forEach(t => {
        const isHead = t.startsWith('[');
        P.push(DX.p(t, { sz: isHead ? 12 : 10, b: isHead, before: isHead ? 160 : 0, line: 260 }));
      });
      return DX.build({ body: P.join(''), title: '2026 교사 임명', defaultSz: 10, sect: { w: 8.5, h: 11, margins: [1.0, 0.7, 0.7, 0.7] } });
    }
    const rows = eventsFiltered();
    const P = [DX.p((get('admin.year') || '2026') + ' 교회 행사계획', { align: 'center', sz: 18, b: true, after: 240 })];
    P.push(DX.table([{ header: true, cells: ['월', '날짜', '교회행사', '교회학교'].map(t => ({ t, sz: 9, b: true, align: 'center', shd: 'ECECEC' })) }]
      .concat(rows.map(e => ({ cells: [
        { t: e.month, sz: 9, align: 'center' }, { t: e.date, sz: 9, align: 'center' }, { t: e.event, sz: 9 }, { t: e.school, sz: 9 }
      ] }))), { widths: [1.4, 3.0, 7.0, 6.4], border: 'single', sz: 9, pad: 30 }));
    return DX.build({ body: P.join(''), title: '2026 행사계획', defaultSz: 9, sect: { w: 8.5, h: 11, margins: [0.6, 0.6, 0.6, 0.6] } });
  }

  function exportCSV() {
    const rows = eventsFiltered();
    const head = ['월', '날짜', '교회행사', '교회학교'];
    const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const csv = '\uFEFF' + [head].concat(rows.map(r => [r.month, r.date, r.event, r.school])).map(r => r.map(q).join(',')).join('\r\n');
    window.CPC.download(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'CPC_2026행사계획.csv');
    window.CPC.toast('CSV를 저장했습니다', 'ok');
  }

  window.CPC.register({
    id: 'admin', icon: '📅', name: '2026 행정', pageCls: 'pg-portrait',
    tabs: [{ id: 'event', label: '행사계획표' }, { id: 'committee', label: '위원회조직' }, { id: 'teacher', label: '교사임명' }],
    hint: '행사·조직·임명을 조회하고 고칩니다.',
    previewTitle(sub) { return { event: '행사계획표', committee: '위원회 조직', teacher: '교사 임명' }[sub.id]; },
    editor(sub) { return sub.id === 'committee' ? editorCommittee() : sub.id === 'teacher' ? editorTeacher() : editorEvent(); },
    preview(sub) { return sub.id === 'committee' ? previewCommittee() : sub.id === 'teacher' ? previewTeacher() : previewEvent(); },
    pdfName(sub) { return 'CPC_' + ({ event: '행사계획표', committee: '위원회조직', teacher: '교사임명' }[sub.id] || '행정'); },
    docxName(sub) { return this.pdfName(sub); },
    docx(sub) { return docxByTab(sub); },
    action(act) {
      if (act === 'csvEvents') { exportCSV(); return true; }
      if (act === 'xlsxEvents') {
        const rows = eventsFiltered();
        window.CPC.xlsx([{ name: '행사계획', rows: [['월', '날짜', '교회행사', '교회학교']].concat(rows.map(r => [r.month, r.date, r.event, r.school])) }], 'CPC_2026행사계획.xlsx');
        return true;
      }
      return false;
    }
  });
})();
