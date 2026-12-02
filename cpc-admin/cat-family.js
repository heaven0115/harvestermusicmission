/* cat-family.js — 🏠 가정예배 순서지 */
(function () {
  const { esc, nl2br, lines, get, set } = window.CPC;
  const UI = window.UI;

  function editor() {
    const F = get('family');
    return `
    ${UI.section('주간 · 표제', `
      ${UI.f('주간 표기', 'family.week', { ph: 'Nov 29 – Dec 5, 2026' })}
      ${UI.f('표제', 'family.title')}
      ${UI.f('주제 구절', 'family.verse')}
    `, { note: '주간 표기는 영문 형식(Nov 29 – Dec 5, 2026) 그대로 인쇄됩니다.' })}
    ${UI.section('진행 안내', UI.ta('안내 문구 (한 줄에 하나씩)', 'family.intro', { rows: 3 }))}
    ${UI.section('예배 순서', UI.rep('family.order', F.order, (r, i) => `
      ${UI.grid(2, UI.f('순서', `family.order.${i}.k`) + UI.f('담당', `family.order.${i}.w`))}
    `, { fresh: { k: '', w: '' }, addLabel: '순서 추가', label: (r) => r.k }))}
    ${UI.section('매일성경 본문 (7일)', `
      ${F.days.map((d, i) => `
        <div class="item" style="margin-bottom:8px">
          <div class="item-head"><span class="item-no">${i + 1}</span><span class="grow">${esc(d.d || '')}</span></div>
          ${UI.grid(3, UI.f('날짜·요일', `family.days.${i}.d`) + UI.f('성경', `family.days.${i}.b`) + UI.f('찬송', `family.days.${i}.h`))}
        </div>`).join('')}
      <div class="row"><button class="btn sm" data-act="weekAuto">지난주 7일 자동 채우기 (+7일)</button></div>
    `, { note: '주일부터 토요일까지 7칸입니다. 날짜 표기는 ‘29일(주일)’처럼 적습니다.' })}
    ${UI.section('예배 진행 방법 · 공동기도 제목', `
      ${UI.ta('예배 진행 방법 (한 줄에 하나씩)', 'family.howto', { rows: 5 })}
      ${UI.ta('공동기도 제목 (한 줄에 하나씩)', 'family.prayers', { rows: 4 })}
    `)}`;
  }

  function preview() {
    const F = get('family');
    const days = F.days || [];
    return [{
      cls: 'pg-family',
      html: `<div style="border:.9pt solid #000;height:100%;display:flex;flex-direction:column;position:relative">
        <div style="padding:5mm 6mm 3mm;text-align:center;position:relative;border-bottom:.9pt solid #000">
          <div class="fam-wk">${esc(F.week)}</div>
          <div class="fam-title doc-title">${esc(F.title)}</div>
          <div class="fam-verse">${esc(F.verse)}</div>
          <img src="${window.CPC_ASSETS.family}" style="position:absolute;right:4mm;top:2mm;width:22mm">
        </div>
        <div style="padding:3mm 6mm;text-align:center;border-bottom:.9pt solid #000">
          ${lines(F.intro).map(t => `<div class="fam-intro">${esc(t)}</div>`).join('')}
        </div>
        <table class="doc-table" style="border-bottom:.9pt solid #000">
          ${(F.order || []).map(r => `<tr>
            <td style="width:26%;text-align:center;font-size:10.5pt;padding:1.6mm;border-right:.6pt solid #000">${esc(r.k)}</td>
            <td style="border-right:.6pt solid #000"><span class="leader"></span></td>
            <td style="width:34%;text-align:center;font-size:10pt;padding:1.6mm">${esc(r.w)}</td>
          </tr>`).join('')}
        </table>
        <div style="padding:2.6mm 6mm;text-align:center;font-weight:700;font-size:10pt;border-bottom:.9pt solid #000;background:#f2f2f2">매일성경 본문</div>
        <table class="doc-table" style="border-bottom:.9pt solid #000">
          <tr>
            <td style="width:12%;text-align:center;font-weight:700;font-size:10pt;padding:1.4mm;border-right:.6pt solid #000;background:#e8e8e8">요일</td>
            ${days.map(d => `<td style="text-align:center;font-size:9pt;padding:1.4mm;border-right:.4pt solid #000">${esc(d.d)}</td>`).join('')}
          </tr>
          <tr>
            <td style="text-align:center;font-weight:700;font-size:10pt;padding:1.4mm;border-right:.6pt solid #000;border-top:.4pt solid #000;background:#e8e8e8">성경</td>
            ${days.map(d => `<td style="text-align:center;font-size:9pt;padding:1.4mm;border-right:.4pt solid #000;border-top:.4pt solid #000">${esc(d.b)}</td>`).join('')}
          </tr>
          <tr>
            <td style="text-align:center;font-weight:700;font-size:10pt;padding:1.4mm;border-right:.6pt solid #000;border-top:.4pt solid #000;background:#e8e8e8">찬송</td>
            ${days.map(d => `<td style="text-align:center;font-size:9pt;padding:1.4mm;border-right:.4pt solid #000;border-top:.4pt solid #000">${esc(d.h)}</td>`).join('')}
          </tr>
        </table>
        <div style="padding:3mm 6mm;border-bottom:.9pt solid #000">
          <div style="text-align:center;font-weight:700;font-size:10pt;margin-bottom:1.6mm">예배 진행 방법</div>
          <ol class="fam-bul" style="margin:0;padding-left:5mm">
            ${lines(F.howto).map(t => `<li>${esc(t)}</li>`).join('')}
          </ol>
        </div>
        <div style="padding:3mm 6mm 4mm">
          <div style="text-align:center;font-weight:700;font-size:10pt;margin-bottom:1.6mm">공동기도 제목</div>
          <ul class="fam-bul" style="margin:0;padding-left:5mm">
            ${lines(F.prayers).map(t => `<li>${esc(t)}</li>`).join('')}
          </ul>
        </div>
        <div style="flex:1;min-height:6mm;position:relative">
          <img src="${window.CPC_ASSETS.logo}" style="position:absolute;right:6mm;bottom:3mm;width:30mm">
        </div>
      </div>`
    }];
  }

  function docx() {
    DX.reset();
    const F = get('family');
    const days = F.days || [];
    const P = [];
    P.push(DX.p(F.week, { align: 'center', sz: 11, after: 40 }));
    P.push(DX.p(F.title, { align: 'center', sz: 20, b: true, spacing: 6, after: 40 }));
    P.push(DX.p(F.verse, { align: 'center', sz: 9, after: 160 }));
    lines(F.intro).forEach(t => P.push(DX.p(t, { align: 'center', sz: 8.6 })));
    P.push(DX.empty({ line: 200 }));
    P.push(DX.table(F.order.map(r => ({
      cells: [{ t: r.k, sz: 10.5, align: 'center' }, { t: '…'.repeat(30), sz: 8, align: 'center', color: '555555' }, { t: r.w, sz: 10, align: 'center' }]
    })), { widths: [5, 9.4, 4.65], border: 'single', borderSz: 4, sz: 10, pad: 40 }));
    P.push(DX.p('매일성경 본문', { align: 'center', sz: 10, b: true, before: 120, after: 40, border: null }));
    P.push(DX.table([
      { header: true, cells: ['요일'].concat(days.map(d => d.d)).map((t, i) => ({ t, sz: 9, b: true, align: 'center', shd: 'E8E8E8' })) },
      { cells: ['성경'].concat(days.map(d => d.b)).map((t, i) => ({ t, sz: 9, b: i === 0, align: 'center' })) },
      { cells: ['찬송'].concat(days.map(d => d.h)).map((t, i) => ({ t, sz: 9, b: i === 0, align: 'center' })) }
    ], { widths: [2.3].concat(days.map(() => 2.39)), border: 'single', borderSz: 4, sz: 9, pad: 60 }));
    P.push(DX.p('예배 진행 방법', { align: 'center', sz: 10, b: true, before: 200, after: 60 }));
    lines(F.howto).forEach((t, i) => P.push(DX.p((i + 1) + '. ' + t, { sz: 9, indent: 200, line: 260 })));
    P.push(DX.p('공동기도 제목', { align: 'center', sz: 10, b: true, before: 200, after: 60 }));
    lines(F.prayers).forEach(t => P.push(DX.p('・' + t, { sz: 9, indent: 200, line: 260 })));
    P.push(DX.p([DX.img(window.CPC_ASSETS.logo, 3.0, 3.0 / 3.0598)], { align: 'right', before: 240 }));
    return DX.build({
      body: P.join(''), title: '가정예배순서지', defaultSz: 9.5,
      sect: { w: 8.5, h: 11, landscape: false, margins: [0.5, 0.5, 0.25, 0.5] }
    });
  }

  function label() {
    const w = get('family.week') || '';
    const m = w.match(/([A-Za-z]+)\s*(\d+)\s*[–\-~]\s*([A-Za-z]+)\s*(\d+),\s*(\d{4})/);
    if (m) return `가정예배순서(${m[5]}년 ${m[1]} ${m[2]}일-${m[3]} ${m[4]}일)`;
    return '가정예배순서';
  }

  window.CPC.register({
    id: 'family', icon: '🏠', name: '가정예배', pageCls: 'pg-family',
    hint: '7일 본문과 찬송만 바꾸면 한 장이 완성됩니다.',
    editor, preview,
    previewTitle: () => '가정예배 순서지',
    pdfName: label, docxName: label, docx,
    action(act) {
      if (act === 'weekAuto') {
        const days = get('family.days');
        const ko = ['주일', '월', '화', '수', '목', '금', '토'];
        days.forEach((d, i) => {
          const m = String(d.d).match(/(\d+)/);
          const n = m ? Number(m[1]) + 7 : '';
          if (n) set(`family.days.${i}.d`, (n > 31 ? (n - 31) : n) + '일(' + ko[i] + ')');
        });
        window.CPC.toast('7일 날짜를 다음 주로 옮겼습니다');
        return true;
      }
      return false;
    }
  });
})();
