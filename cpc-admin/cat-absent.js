/* cat-absent.js — 📋 결석자 관리 (6구역) */
(function () {
  const { esc, get, set, clone } = window.CPC;
  const UI = window.UI;

  function md(iso) {
    if (!iso) return '';
    const [, m, d] = String(iso).split('-');
    return `${Number(m)}/${Number(d)}`;
  }
  function editor() {
    const A = get('absent');
    return `
    ${UI.section('주일', `
      ${UI.grid(2, UI.f('결석자 보고 주일', 'absent.date', { type: 'date' }) + UI.f('머리 문구', 'absent.heading', { ph: md(A.date) + ' 결석자 보고서' }))}
      <div class="hint">머리 문구를 비우면 ‘12/6 결석자 보고서’로 자동 표기됩니다.</div>
    `, { note: '구역 이름은 교회 사정에 맞게 고칠 수 있습니다.' })}
    ${A.zones.map((z, i) => UI.section(z.name || ('구역 ' + (i + 1)), `
      ${UI.f('구역 이름', `absent.zones.${i}.name`)}
      ${UI.rep(`absent.zones.${i}.rows`, z.rows, (r, j) => `
        ${UI.grid(2, UI.f('이름·직분', `absent.zones.${i}.rows.${j}.name`) + UI.f('사유', `absent.zones.${i}.rows.${j}.reason`))}
      `, { fresh: { name: '', reason: '' }, addLabel: '결석자 추가', label: (r) => r.name })}
    `, { aside: (z.rows || []).filter(r => r.name).length + '명' })).join('')}
    ${UI.section('지난주 기록', `
      ${(A.history || []).length ? A.history.slice().reverse().map((h, k) => `
        <div class="row" style="border-bottom:1px solid var(--line);padding:6px 0">
          <span class="chip">${esc(h.date)}</span>
          <span class="hint">${h.zones.reduce((n, z) => n + (z.rows || []).filter(r => r.name).length, 0)}명</span>
          <span class="grow"></span>
          <button class="btn sm" data-act="loadHistory" data-index="${h.date}">불러오기</button>
        </div>`).join('') : '<div class="hint">저장된 지난 기록이 없습니다.</div>'}
    `)}`;
  }

  function summary() {
    const A = get('absent');
    return A.zones.map(z => ({ name: z.name, rows: (z.rows || []).filter(r => r.name) }));
  }
  function heading() {
    const A = get('absent');
    return A.heading || (md(A.date) + ' 결석자 보고서');
  }
  function preview() {
    const zs = summary();
    const left = zs.slice(0, 3), right = zs.slice(3);
    const zoneHtml = (z) => `<div class="abs-zone">
      <div class="abs-zone-h">${esc(z.name)}</div>
      <div class="abs-zone-b">${z.rows.length ? z.rows.map(r => `<div class="p"><span>${esc(r.name)}</span><span class="r">${esc(r.reason)}</span></div>`).join('') : '&nbsp;'}</div>
    </div>`;
    return [{
      cls: 'pg-portrait',
      html: `<div style="padding:2mm 3mm">
        <div class="abs-h">${esc(heading())}</div>
        <div class="abs-cols">
          <div class="abs-col">${left.map(zoneHtml).join('')}</div>
          <div class="abs-col">${right.map(zoneHtml).join('')}</div>
        </div>
        <div style="margin-top:6mm;display:flex;justify-content:space-between;align-items:flex-end">
          <div style="font-size:8.5pt;color:#444">세리토스장로교회 · ${esc(get('absent.date') || '')}</div>
          <img src="${window.CPC_ASSETS.logo}" style="width:28mm">
        </div>
      </div>`
    }];
  }

  function docx() {
    DX.reset();
    const zs = summary();
    const P = [];
    P.push(DX.p(heading(), { align: 'center', sz: 16, b: true, after: 240 }));
    const zoneTable = (z) => DX.table(
      [{ cells: [{ t: z.name, sz: 9.5, b: true, align: 'center', shd: 'E8E8E8' }] }]
        .concat((z.rows.length ? z.rows : [{ name: '', reason: '' }]).map(r => ({
          cells: [{ paras: [DX.p([DX.runs(r.name, { sz: 8.6 }), DX.runs('      ' + (r.reason || ''), { sz: 8.6 })], { line: 240 })] }]
        }))),
      { widths: [9], border: 'single', sz: 8.6, pad: 40 });
    zs.slice(0, 3).forEach(z => { P.push(zoneTable(z)); P.push(DX.empty({ line: 200 })); });
    P.push(DX.colBreak());
    zs.slice(3).forEach(z => { P.push(zoneTable(z)); P.push(DX.empty({ line: 200 })); });
    P.push(DX.p('세리토스장로교회', { sz: 8.5, before: 240 }));
    P.push(DX.p([DX.img(window.CPC_ASSETS.logo, 2.8, 2.8 / 3.0598)], { align: 'right' }));
    return DX.build({ body: P.join(''), title: heading(), defaultSz: 9, sect: { w: 8.5, h: 11, margins: [0.5, 0.5, 0.5, 0.5], cols: 2, space: 0.3 } });
  }

  window.CPC.register({
    id: 'absent', icon: '📋', name: '결석자', pageCls: 'pg-portrait',
    hint: '구역별로 적고 지난주 내용을 그대로 불러올 수 있습니다.',
    editor, preview,
    previewTitle: () => heading(),
    pdfName: () => (get('absent.date') || '').replace(/-/g, '') + ' 결석자',
    docxName() { return this.pdfName(); },
    docx,
    toolbar() {
      return `<button class="btn accent sm" data-act="saveWeek">📥 이번 주 저장</button>
        <button class="btn sm" data-act="loadPrev">↩ 지난주 불러오기</button>
        <button class="btn sm" data-act="png">🖼 PNG 저장</button>`;
    },
    action(act, btn) {
      const A = get('absent');
      if (act === 'saveWeek') {
        const snap = { date: A.date || new Date().toISOString().slice(0, 10), zones: clone(A.zones) };
        const hist = (A.history || []).filter(h => h.date !== snap.date);
        hist.push(snap);
        set('absent.history', hist.slice(-12));
        window.CPC.toast('이번 주 결석자를 저장했습니다 (지난주 불러오기용)', 'ok');
        return true;
      }
      if (act === 'loadPrev' || act === 'loadHistory') {
        const hist = A.history || [];
        if (!hist.length) { window.CPC.toast('저장된 지난 기록이 없습니다', 'err'); return true; }
        let snap;
        if (act === 'loadHistory' && btn && btn.dataset.index) {
          snap = hist.find(h => h.date === btn.dataset.index) || hist[hist.length - 1];
        } else {
          snap = hist[hist.length - 1];
        }
        const cur = A.zones.reduce((n, z) => n + (z.rows || []).filter(r => r.name).length, 0);
        if (cur && !window.confirm('지금 입력한 ' + cur + '명이 지난 기록(' + snap.date + ')으로 바뀝니다. 계속할까요?')) return true;
        set('absent.zones', clone(snap.zones));
        window.CPC.toast(snap.date + ' 기록을 불러왔습니다', 'ok');
        return true;
      }
      return false;
    }
  });
})();
