/* cat-group.js — 👥 교구·순 자료 (순모임 보고서 · 순모임 가이드) */
(function () {
  const { esc, lines, get, set } = window.CPC;
  const UI = window.UI;

  function editorReport() {
    const R = get('group.report');
    return `
    ${UI.section('모임 정보', `
      ${UI.grid(2, UI.f('교구 / 순', 'group.report.campus', { ph: '2교구 3순' }) + UI.f('순장', 'group.report.leader'))}
      ${UI.grid(2, UI.f('모임날짜', 'group.report.date', { type: 'date' }) + UI.f('모임장소', 'group.report.place'))}
      ${UI.f('참석인원', 'group.report.count')}
    `)}
    ${UI.section('순원 명단 (12명)', UI.rep('group.report.members', R.members, (m, i) => `
      ${UI.grid(2, UI.f('번호', `group.report.members.${i}.no`) + UI.f('이름(부부)', `group.report.members.${i}.name`))}
      ${UI.grid(2, UI.f('참석', `group.report.members.${i}.attend`) + UI.f('결석이유', `group.report.members.${i}.reason`))}
      ${UI.f('기도제목', `group.report.members.${i}.prayer`)}
    `, { fresh: { no: '', name: '', attend: '', reason: '', prayer: '' }, addLabel: '순원 추가', label: (m) => m.name }))}
    ${UI.section('보고사항', `
      ${UI.ta('순원소식', 'group.report.news', { rows: 3 })}
      ${UI.ta('건의사항', 'group.report.suggest', { rows: 2 })}
    `)}`;
  }
  function previewReport() {
    const R = get('group.report');
    return [{
      cls: 'pg-portrait',
      html: `<div style="padding:2mm 4mm">
        <div class="sg-h">순모임 보고서</div>
        <div class="sg-meta">
          <div style="display:flex;justify-content:space-between"><span>교구/순: <span style="border-bottom:.7pt solid #000;display:inline-block;min-width:52mm">${esc(R.campus || '')}</span></span>
          <span>순장: <span style="border-bottom:.7pt solid #000;display:inline-block;min-width:42mm">${esc(R.leader || '')}</span></span></div>
          <div>모임날짜: <span style="border-bottom:.7pt solid #000;display:inline-block;min-width:34mm">${esc(R.date || '')}</span>
            &nbsp; 모임장소: <span style="border-bottom:.7pt solid #000;display:inline-block;min-width:30mm">${esc(R.place || '')}</span>
            &nbsp; 참석인원: <span style="border-bottom:.7pt solid #000;display:inline-block;min-width:16mm">${esc(R.count || '')}</span></div>
        </div>
        <table class="sg-table">
          <tr><th style="width:8%">#</th><th style="width:24%">순원이름(부부)</th><th style="width:11%">참석</th><th style="width:22%">결석이유</th><th>기도제목</th></tr>
          ${R.members.map(m => `<tr>
            <td>${esc(m.no)}</td><td>${esc(m.name)}</td><td>${esc(m.attend)}</td>
            <td style="font-size:9pt">${esc(m.reason)}</td><td class="l" style="font-size:9pt">${esc(m.prayer)}</td></tr>`).join('')}
        </table>
        <div class="sg-h" style="font-size:13pt;margin:6mm 0 2mm">보고사항</div>
        <table class="sg-table">
          <tr><td style="width:18%;background:#efefef;font-weight:700;text-align:center;vertical-align:top;padding-top:3mm">순원소식</td>
            <td class="l" style="height:40mm;vertical-align:top;font-size:9.5pt;white-space:pre-wrap">${esc(R.news || '')}</td></tr>
          <tr><td style="background:#efefef;font-weight:700;text-align:center;vertical-align:top;padding-top:3mm">건의사항</td>
            <td class="l" style="height:28mm;vertical-align:top;font-size:9.5pt;white-space:pre-wrap">${esc(R.suggest || '')}</td></tr>
        </table>
      </div>`
    }];
  }
  function docxReport() {
    DX.reset();
    const R = get('group.report');
    const P = [];
    P.push(DX.p('순모임 보고서', { align: 'center', sz: 22, b: true, after: 240 }));
    P.push(DX.p('교구/순: ' + (R.campus || '______________') + '            순장: ' + (R.leader || '______________'), { sz: 11.5, after: 80 }));
    P.push(DX.p('모임날짜: ' + (R.date || '') + '     모임장소: ' + (R.place || '') + '     참석인원: ' + (R.count || ''), { sz: 11.5, after: 160 }));
    P.push(DX.table(
      [{ header: true, cells: ['#', '순원이름(부부)', '참석', '결석이유', '기도제목'].map(t => ({ t, sz: 10, b: true, align: 'center', shd: 'EFEFEF' })) }]
        .concat(R.members.map(m => ({ cells: [
          { t: m.no, sz: 10, align: 'center' }, { t: m.name, sz: 10, align: 'center' },
          { t: m.attend, sz: 10, align: 'center' }, { t: m.reason, sz: 9 }, { t: m.prayer, sz: 9 }
        ] }))),
      { widths: [1.2, 4.4, 2.0, 4.2, 5.6], border: 'single', sz: 10, pad: 50 }));
    P.push(DX.p('보고사항', { align: 'center', sz: 13, b: true, before: 240, after: 80 }));
    P.push(DX.table([
      { h: 2400, cells: [{ t: '순원소식', sz: 10.5, b: true, align: 'center', shd: 'EFEFEF', valign: 'top' }, { t: R.news || '', sz: 9.5, valign: 'top' }] },
      { h: 1600, cells: [{ t: '건의사항', sz: 10.5, b: true, align: 'center', shd: 'EFEFEF', valign: 'top' }, { t: R.suggest || '', sz: 9.5, valign: 'top' }] }
    ], { widths: [3.2, 14.6], border: 'single', sz: 10, pad: 60 }));
    return DX.build({ body: P.join(''), title: '순모임 보고서', defaultSz: 11, sect: { w: 8.5, h: 11, margins: [0.9, 1.0, 0.9, 1.0] } });
  }

  function editorGuide() {
    const G = get('group.guide');
    return `
    ${UI.section('이번 주 순모임 가이드', `
      ${UI.f('주일 표기', 'group.guide.monthLabel', { ph: '2026년 12월 첫째주일' })}
      ${UI.f('제목', 'group.guide.title')}
      ${UI.grid(2, UI.f('본문 구절', 'group.guide.verse') + UI.f('찬양', 'group.guide.hymn'))}
    `)}
    ${UI.section('나눔 질문 ①~④', `
      ${G.qs.map((q, i) => `<label class="field"><span class="field-label">${['①', '②', '③', '④'][i] || ''} 질문 ${i + 1}</span>
        <textarea data-path="group.guide.qs.${i}" rows="2">${esc(q)}</textarea></label>`).join('')}
      <div class="row"><button class="btn sm" data-act="addQ">＋ 질문 추가</button></div>
    `)}`;
  }
  function previewGuide() {
    const G = get('group.guide');
    return [{
      cls: 'pg-portrait',
      html: `<div style="padding:2mm 4mm">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:6mm">
          <div style="background:#b8231f;color:#fff;padding:2mm 3.5mm;">
            <div style="font-size:11pt;font-weight:700">순모임 가이드</div>
            <div style="font-size:7pt;letter-spacing:.12em">SMALL GROUP GUIDE</div>
          </div>
          <div style="text-align:right;font-size:10.5pt">${esc(G.monthLabel)}</div>
        </div>
        <div class="guide-h">${esc(G.title)}</div>
        <div class="guide-v">${esc(G.verse)}</div>
        <div style="text-align:center;font-size:10pt;margin-bottom:6mm">찬양 : ${esc(G.hymn)}</div>
        <ol class="guide-q" style="padding-left:7mm">
          ${(G.qs || []).map(q => `<li>${esc(q)}</li>`).join('')}
        </ol>
        <div style="margin-top:14mm;position:relative">
          <img src="${window.CPC_ASSETS.logo}" style="width:34mm;opacity:.9">
        </div>
      </div>`
    }];
  }
  function docxGuide() {
    DX.reset();
    const G = get('group.guide');
    const P = [];
    P.push(DX.table([{ cells: [{ t: '순모임 가이드  SMALL GROUP GUIDE', sz: 11, b: true }, { t: G.monthLabel, sz: 10.5, align: 'right' }] }],
      { widths: [9.5, 8.3], border: 'none', sz: 10 }));
    P.push(DX.p(G.title, { align: 'center', sz: 17, b: true, before: 240, after: 60 }));
    P.push(DX.p(G.verse, { align: 'center', sz: 11, after: 60 }));
    P.push(DX.p('찬양 : ' + G.hymn, { align: 'center', sz: 10, after: 240 }));
    (G.qs || []).forEach((q, i) => P.push(DX.p((i + 1) + '. ' + q, { sz: 10.5, indent: 200, line: 300 })));
    P.push(DX.p([DX.img(window.CPC_ASSETS.logo, 3.4, 3.4 / 3.0598)], { align: 'left', before: 480 }));
    return DX.build({ body: P.join(''), title: '순모임 가이드', defaultSz: 10.5, sect: { w: 8.5, h: 11, margins: [1.0, 1.0, 1.0, 1.0] } });
  }

  window.CPC.register({
    id: 'group', icon: '👥', name: '교구·순', pageCls: 'pg-portrait',
    tabs: [{ id: 'report', label: '순모임 보고서' }, { id: 'guide', label: '순모임 가이드' }],
    hint: '순원 12명까지 표로 정리되고 그대로 인쇄됩니다.',
    previewTitle(sub) { return sub.id === 'guide' ? '순모임 가이드' : '순모임 보고서'; },
    editor(sub) { return sub.id === 'guide' ? editorGuide() : editorReport(); },
    preview(sub) { return sub.id === 'guide' ? previewGuide() : previewReport(); },
    pdfName(sub) {
      if (sub.id === 'guide') return '순모임가이드_' + (get('group.guide.monthLabel') || '').replace(/ /g, '');
      const R = get('group.report');
      return '순모임보고서_' + (R.campus || '').replace(/ /g, '') + '_' + (R.date || '');
    },
    docxName(sub) { return this.pdfName(sub); },
    docx(sub) { return sub.id === 'guide' ? docxGuide() : docxReport(); },
    action(act) {
      if (act === 'addQ') { get('group.guide.qs').push(''); return true; }
      return false;
    }
  });
})();
