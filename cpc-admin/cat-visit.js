/* cat-visit.js — 🙏 심방 보고서 */
(function () {
  const { esc, lines, get, set, uid } = window.CPC;
  const UI = window.UI;
  const KINDS = ['신규', '환우', '일반', '장례'];

  function curIdx() {
    const arr = get('visit.reports') || [];
    let i = arr.findIndex(r => r.id === get('visit.activeId'));
    if (i < 0) i = 0;
    return i;
  }
  function editor() {
    const arr = get('visit.reports') || [];
    if (!arr.length) {
      return `<div class="empty">아직 심방 기록이 없습니다.<br><br>
        <button class="btn primary" data-act="newVisit">＋ 새 심방 보고서</button></div>`;
    }
    const i = curIdx();
    const r = arr[i];
    return `
    ${UI.section('심방 기록 선택', `
      <div class="row" style="gap:6px;flex-wrap:wrap">
        ${arr.map((x, j) => `<button class="btn sm ${j === i ? 'primary' : ''}" data-set="visit.activeId" data-value="${x.id}">${esc(x.name || '이름 없음')} <span style="opacity:.6">${esc((x.date || '').slice(5))}</span></button>`).join('')}
      </div>
    `, { aside: arr.length + '건' })}
    ${UI.section('심방 대상', `
      ${UI.f('성명', `visit.reports.${i}.name`)}
      ${UI.grid(2, UI.f('심방일자', `visit.reports.${i}.date`, { type: 'date' }) +
        UI.sel('구분', `visit.reports.${i}.kind`, KINDS, { rerender: true }))}
      ${UI.grid(2, UI.f('장소', `visit.reports.${i}.place`) + UI.f('찬송', `visit.reports.${i}.hymn`))}
      ${UI.f('성경 본문', `visit.reports.${i}.bible`)}
    `)}
    ${UI.section('심방 내용', UI.ta('내용', `visit.reports.${i}.content`, { rows: 6 }))}
    ${UI.section('기도제목', UI.ta('한 줄에 하나씩', `visit.reports.${i}.prayers`, { rows: 5 }))}`;
  }

  function preview() {
    const arr = get('visit.reports') || [];
    const r = arr[curIdx()];
    if (!r) return [];
    const kindTag = r.kind ? `[${r.kind}]` : '';
    return [{
      cls: 'pg-portrait',
      html: `<div style="padding:6mm 6mm 0;position:relative;height:100%">
        <div class="vs-h">심 방 보 고 서</div>
        <div style="font-size:11pt;margin-bottom:5mm">심방 인 : <span style="border-bottom:.7pt solid #000;display:inline-block;min-width:70mm">${esc(r.name || '')}</span></div>
        <table class="doc-table" style="border:.9pt solid #000;margin-bottom:0">
          <tr>
            <td style="width:16%;border:.5pt solid #000;background:#f0f0f0;text-align:center;font-weight:700;padding:2.4mm;font-size:10.5pt">이 름</td>
            <td style="width:34%;border:.5pt solid #000;padding:2.4mm;font-size:11pt">${esc(r.name || '')}</td>
            <td style="width:16%;border:.5pt solid #000;background:#f0f0f0;text-align:center;font-weight:700;padding:2.4mm;font-size:10.5pt">날 짜</td>
            <td style="border:.5pt solid #000;padding:2.4mm;font-size:11pt">${esc(r.date || '')}</td>
          </tr>
          <tr>
            <td style="border:.5pt solid #000;background:#f0f0f0;text-align:center;font-weight:700;padding:2.4mm;font-size:10.5pt">성 경</td>
            <td style="border:.5pt solid #000;padding:2.4mm;font-size:11pt">${esc(r.bible || '')}</td>
            <td style="border:.5pt solid #000;background:#f0f0f0;text-align:center;font-weight:700;padding:2.4mm;font-size:10.5pt">찬 송</td>
            <td style="border:.5pt solid #000;padding:2.4mm;font-size:11pt">${esc(r.hymn || '')}</td>
          </tr>
        </table>
        <div style="border:.9pt solid #000;border-top:0;min-height:78mm;padding:3mm">
          <div style="font-weight:700;font-size:10.5pt;margin-bottom:2mm">심방구분 및 내용 ${esc(kindTag)}</div>
          <div style="font-size:11pt;line-height:1.65;white-space:pre-wrap">${esc(r.content || '')}</div>
        </div>
        <div style="border:.9pt solid #000;border-top:0;min-height:56mm;padding:3mm">
          <div style="font-weight:700;font-size:10.5pt;margin-bottom:2mm">기도제목</div>
          <ol style="margin:0;padding-left:5mm;font-size:11pt;line-height:1.7">
            ${lines(r.prayers).map(t => `<li>${esc(t)}</li>`).join('')}
          </ol>
        </div>
        <div style="margin-top:4mm;display:flex;justify-content:space-between;align-items:flex-end">
          <div style="font-size:9.5pt;color:#444">세리토스장로교회</div>
          <img src="${window.CPC_ASSETS.logo}" style="width:32mm">
        </div>
      </div>`
    }];
  }

  function docx() {
    DX.reset();
    const arr = get('visit.reports') || [];
    const r = arr[curIdx()] || {};
    const P = [];
    P.push(DX.p('심 방 보 고 서', { align: 'center', sz: 20, b: true, spacing: 4, after: 240 }));
    P.push(DX.p('심방 인 : ' + (r.name || '') + '        ', { sz: 11, after: 200, border: null }));
    P.push(DX.table([
      { cells: [{ t: '이 름', sz: 10.5, b: true, align: 'center', shd: 'F0F0F0' }, { t: r.name || '', sz: 11 }, { t: '날 짜', sz: 10.5, b: true, align: 'center', shd: 'F0F0F0' }, { t: r.date || '', sz: 11 }] },
      { cells: [{ t: '성 경', sz: 10.5, b: true, align: 'center', shd: 'F0F0F0' }, { t: r.bible || '', sz: 11 }, { t: '찬 송', sz: 10.5, b: true, align: 'center', shd: 'F0F0F0' }, { t: r.hymn || '', sz: 11 }] }
    ], { widths: [2.8, 6.6, 2.8, 5.6], border: 'single', borderSz: 6, sz: 11, pad: 60 }));
    P.push(DX.p('심방구분 및 내용 ' + (r.kind ? '[' + r.kind + ']' : ''), { sz: 10.5, b: true, before: 200, after: 60 }));
    P.push(DX.table([{ h: 2200, cells: [{ t: r.content || '', sz: 11, valign: 'top', align: 'left' }] }], { widths: [17.8], border: 'single', borderSz: 6, sz: 11, pad: 80 }));
    P.push(DX.p('기도제목', { sz: 10.5, b: true, before: 200, after: 60 }));
    P.push(DX.table([{ h: 1500, cells: [{ paras: lines(r.prayers).map((t, i) => DX.p((i + 1) + '. ' + t, { sz: 11, line: 280 })).concat([DX.p('', {})]), sz: 11, valign: 'top' }] }],
      { widths: [17.8], border: 'single', borderSz: 6, sz: 11, pad: 80 }));
    P.push(DX.p('세리토스장로교회', { sz: 9.5, before: 240 }));
    P.push(DX.p([DX.img(window.CPC_ASSETS.logo, 3.2, 3.2 / 3.0598)], { align: 'right' }));
    return DX.build({ body: P.join(''), title: '심방 보고서', defaultSz: 11, sect: { w: 8.5, h: 11, margins: [1.0, 1.0, 1.0, 1.0] } });
  }

  window.CPC.register({
    id: 'visit', icon: '🙏', name: '심방', pageCls: 'pg-portrait',
    hint: '심방 기록을 사람별로 쌓아 두고 바로 출력할 수 있습니다.',
    editor, preview,
    previewTitle: () => '심방 보고서',
    pdfName: () => '심방보고서_' + ((get('visit.reports')[curIdx()] || {}).name || ''),
    docxName() { return this.pdfName(); },
    docx,
    toolbar() {
      return `<button class="btn primary sm" data-act="newVisit">＋ 새 심방</button>
        <button class="btn sm" data-act="copyVisit">⧉ 복사</button>
        <button class="btn danger sm" data-act="delVisit">✕ 삭제</button>`;
    },
    action(act) {
      const arr = get('visit.reports');
      if (act === 'newVisit') {
        const id = uid('v');
        arr.push({ id, name: '', date: new Date().toISOString().slice(0, 10), kind: '일반', bible: '', hymn: '', place: '', content: '', prayers: '' });
        set('visit.activeId', id);
        window.CPC.toast('새 심방 기록을 만들었습니다');
        return true;
      }
      if (act === 'copyVisit') {
        const i = curIdx();
        const c = JSON.parse(JSON.stringify(arr[i]));
        c.id = uid('v'); c.date = new Date().toISOString().slice(0, 10);
        arr.splice(i + 1, 0, c);
        set('visit.activeId', c.id);
        return true;
      }
      if (act === 'delVisit') {
        if (!window.confirm('이 심방 기록을 삭제할까요?')) return true;
        arr.splice(curIdx(), 1);
        set('visit.activeId', (arr[0] || {}).id || '');
        return true;
      }
      return false;
    }
  });
})();
