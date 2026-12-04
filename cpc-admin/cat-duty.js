/* cat-duty.js — 🙏 예배·당번
   수요예배 대표기도 · 만나 당번표 · 헌금위원 · 주일 CPC소식(영상광고)
   원드라이브 cpcdropbox 양식의 칸 구성을 따르되, 실제 이름·연락처는 코드에 넣지 않습니다.
   앱에서 한 줄씩 넣거나 명단을 붙여넣어 채웁니다. */
(function () {
  const { esc, get, set, uid } = window.CPC;
  const UI = window.UI;
  const PRAYER_ST = ['예정', '기도함', '변경', '불참'];
  const SERVICES = ['1부', '2부', '3부'];

  function year0() { return String(get('admin.year') || '2026'); }
  function chunk(a, n) {
    const out = [];
    for (let i = 0; i < a.length; i += n) out.push(a.slice(i, i + n));
    return out.length ? out : [[]];
  }
  function ddata() {
    let d = get('duty');
    if (!d || typeof d !== 'object' || Array.isArray(d)) { d = {}; set('duty', d); }
    ['prayer', 'manna', 'offering'].forEach(k => {
      if (!d[k] || typeof d[k] !== 'object' || Array.isArray(d[k])) d[k] = { year: year0(), rows: [] };
      if (!Array.isArray(d[k].rows)) d[k].rows = [];
      if (!d[k].year) d[k].year = year0();
    });
    if (!d.videoAd || typeof d.videoAd !== 'object' || Array.isArray(d.videoAd)) d.videoAd = { rows: [] };
    if (!Array.isArray(d.videoAd.rows)) d.videoAd.rows = [];
    return d;
  }
  function field(v) { return v == null ? '' : String(v); }
  function addBtn(list, item, label) {
    return `<button type="button" class="btn sm" data-act="add" data-list="${list}" data-item="${esc(JSON.stringify(item))}">＋ ${esc(label)}</button>`;
  }
  function delBtn(list, index, title) {
    return `<button type="button" class="ct-x" data-act="del" data-list="${list}" data-index="${index}" title="${esc(title || '삭제')}" aria-label="${esc(title || '삭제')}">✕</button>`;
  }

  /* ── 1. 수요예배 대표기도 ───────────────────── */
  function prayerRows() {
    return (ddata().prayer.rows || []).map(r => ({
      name: field(r && r.name), date: field(r && r.date),
      status: PRAYER_ST.indexOf(r && r.status) >= 0 ? r.status : '예정',
      note: field(r && r.note)
    }));
  }
  function editorPrayer() {
    const rows = prayerRows();
    const P = ddata().prayer;
    return `
    ${UI.section('수요예배 대표기도', `
      <label class="field" style="max-width:180px"><span class="field-label">연도</span>
        <input type="text" data-path="duty.prayer.year" value="${esc(P.year)}" placeholder="2026"></label>
      <div class="hint">기도 날짜는 ‘12/9(수)’처럼 적어도 되고 비워 두어도 됩니다. 상태는 예정·기도함·변경·불참. 순번은 인쇄에서 자동으로 매깁니다.</div>
    `, { aside: rows.length + '명' })}
    ${UI.section('명단', `
      ${rows.length ? `<div class="tbl-scroll"><table class="edit-table">
        <thead><tr><th style="width:38px">#</th><th>이름</th><th style="width:104px">기도 날짜</th><th style="width:92px">상태</th><th>비고</th><th style="width:32px"></th></tr></thead>
        <tbody>${rows.map((r, i) => `<tr>
          <td class="c">${i + 1}</td>
          <td><input type="text" data-path="duty.prayer.rows.${i}.name" value="${esc(r.name)}" placeholder="이름"></td>
          <td><input type="text" data-path="duty.prayer.rows.${i}.date" value="${esc(r.date)}" placeholder="12/9(수)"></td>
          <td><select data-path="duty.prayer.rows.${i}.status">${PRAYER_ST.map(st => `<option value="${st}" ${r.status === st ? 'selected' : ''}>${st}</option>`).join('')}</select></td>
          <td><input type="text" data-path="duty.prayer.rows.${i}.note" value="${esc(r.note)}" placeholder="비고"></td>
          <td class="c">${delBtn('duty.prayer.rows', i, '이 줄 삭제')}</td>
        </tr>`).join('')}</tbody>
      </table></div>` : '<div class="note">아직 명단이 없습니다. 아래 ‘＋ 기도자 추가’로 한 줄씩 넣으세요.</div>'}
      <div class="row" style="margin-top:8px">${addBtn('duty.prayer.rows', { name: '', date: '', status: '예정', note: '' }, '기도자 추가')}</div>
    `)}`;
  }
  function previewPrayer() {
    const P = ddata().prayer;
    const rows = prayerRows();
    return chunk(rows, 30).map((part, pi) => ({
      cls: 'pg-portrait',
      html: `<div style="padding:2mm 4mm">
        <div class="adm-h" style="font-size:16pt">${esc(P.year)}년 수요예배 대표기도</div>
        <table class="adm-table">
          <thead><tr><th style="width:12%">순번</th><th style="width:26%">이름</th><th style="width:24%">기도 날짜</th><th style="width:14%">상태</th><th>비고</th></tr></thead>
          <tbody>${part.map((r, i) => `<tr>
            <td class="c">${pi * 30 + i + 1}</td>
            <td class="c">${esc(r.name)}</td>
            <td class="c">${esc(r.date)}</td>
            <td class="c">${esc(r.status)}</td>
            <td>${esc(r.note)}</td>
          </tr>`).join('') || '<tr><td colspan="5" style="text-align:center;color:#777">명단을 입력하세요</td></tr>'}</tbody>
        </table>
      </div>`
    }));
  }

  /* ── 2. 만나 당번표 ─────────────────────────── */
  function mannaRows() {
    return (ddata().manna.rows || []).map(r => ({
      date: field(r && r.date), community: field(r && r.community), district: field(r && r.district),
      leader: field(r && r.leader), phone: field(r && r.phone), members: field(r && r.members), note: field(r && r.note)
    }));
  }
  function editorManna() {
    const rows = mannaRows();
    const M = ddata().manna;
    return `
    ${UI.section('만나 당번표', `
      <label class="field"><span class="field-label">연도</span>
        <input type="text" data-path="duty.manna.year" value="${esc(M.year)}" placeholder="2026"></label>
      <div class="hint">봉사날짜 · 공동체 · 교구 · 교구장 · 연락처 · 순장(당번) · 메모. 주보에 그대로 인쇄됩니다.</div>
    `, { aside: rows.length + '줄' })}
    ${UI.section('순번', UI.rep('duty.manna.rows', rows.map(r => Object.assign({}, r)), (r, i) => `
      ${UI.grid(2, UI.f('봉사날짜', `duty.manna.rows.${i}.date`, { ph: '12월7-8일' }) + UI.f('공동체', `duty.manna.rows.${i}.community`, { ph: '사랑' }))}
      ${UI.grid(2, UI.f('교구', `duty.manna.rows.${i}.district`, { ph: 'Cerritos4' }) + UI.f('교구장', `duty.manna.rows.${i}.leader`, { ph: '○○○집사' }))}
      ${UI.grid(2, UI.f('연락처', `duty.manna.rows.${i}.phone`, { ph: '000-000-0000' }) + UI.f('메모', `duty.manna.rows.${i}.note`))}
      ${UI.ta('순장(당번)', `duty.manna.rows.${i}.members`, { rows: 2, ph: '이름 이름 이름' })}
    `, {
      fresh: { date: '', community: '', district: '', leader: '', phone: '', members: '', note: '' },
      addLabel: '당번 줄 추가', label: (x) => [x.date, x.district, x.leader].filter(Boolean).join(' · ')
    }), { note: '한 줄이 주보의 한 행이 됩니다. 위·아래 화살표로 순서를 바꿉니다.' })}`;
  }
  function previewManna() {
    const M = ddata().manna;
    const rows = mannaRows();
    return chunk(rows, 16).map((part, pi) => ({
      cls: 'pg-landscape',
      html: `<div style="padding:2mm 3mm">
        <div class="adm-h" style="font-size:15pt;margin-bottom:4mm">${esc(M.year)}년 교구별 만나당번표</div>
        <table class="adm-table" style="font-size:8.8pt">
          <thead><tr><th style="width:14%">봉사날짜</th><th style="width:8%">공동체</th><th style="width:12%">교구</th><th style="width:13%">교구장</th><th style="width:14%">연락처</th><th>순장(당번)</th><th style="width:10%">메모</th></tr></thead>
          <tbody>${part.map(r => `<tr>
            <td class="c">${esc(r.date)}</td><td class="c">${esc(r.community)}</td><td class="c">${esc(r.district)}</td>
            <td class="c">${esc(r.leader)}</td><td class="c">${esc(r.phone)}</td><td>${esc(r.members)}</td><td>${esc(r.note)}</td>
          </tr>`).join('') || '<tr><td colspan="7" style="text-align:center;color:#777">명단을 입력하세요</td></tr>'}</tbody>
        </table>
      </div>`
    }));
  }

  /* ── 3. 헌금위원 ────────────────────────────── */
  function offeringRows() {
    return (ddata().offering.rows || []).map(r => ({
      service: SERVICES.indexOf(r && r.service) >= 0 ? r.service : '1부',
      month: field(r && r.month), names: field(r && r.names), note: field(r && r.note)
    }));
  }
  function editorOffering() {
    const rows = offeringRows();
    const O = ddata().offering;
    return `
    ${UI.section('헌금위원', `
      <label class="field"><span class="field-label">연도</span>
        <input type="text" data-path="duty.offering.year" value="${esc(O.year)}" placeholder="2026"></label>
      <div class="hint">예배부(1·2·3부) · 월 · 위원 명단. 이름은 쉼표로 나눠 적으면 인쇄에서 위원별 칸으로 나뉩니다.</div>
    `, { aside: rows.length + '줄' })}
    ${UI.section('명단', `
      ${rows.length ? `<div class="tbl-scroll"><table class="edit-table">
        <thead><tr><th style="width:76px">예배부</th><th style="width:96px">월</th><th>위원 명단</th><th style="width:110px">비고</th><th style="width:32px"></th></tr></thead>
        <tbody>${rows.map((r, i) => `<tr>
          <td><select data-path="duty.offering.rows.${i}.service">${SERVICES.map(s => `<option value="${s}" ${r.service === s ? 'selected' : ''}>${s}예배</option>`).join('')}</select></td>
          <td><input type="text" data-path="duty.offering.rows.${i}.month" value="${esc(r.month)}" placeholder="1월"></td>
          <td><input type="text" data-path="duty.offering.rows.${i}.names" value="${esc(r.names)}" placeholder="이름, 이름, 이름, 이름"></td>
          <td><input type="text" data-path="duty.offering.rows.${i}.note" value="${esc(r.note)}"></td>
          <td class="c">${delBtn('duty.offering.rows', i, '이 줄 삭제')}</td>
        </tr>`).join('')}</tbody>
      </table></div>` : '<div class="note">아직 명단이 없습니다. 아래 ‘＋ 위원 줄 추가’로 넣으세요.</div>'}
      <div class="row" style="margin-top:8px">${addBtn('duty.offering.rows', { service: '1부', month: '', names: '', note: '' }, '위원 줄 추가')}</div>
    `)}`;
  }
  function previewOffering() {
    const O = ddata().offering;
    const rows = offeringRows();
    return chunk(rows, 22).map((part, pi) => ({
      cls: 'pg-portrait',
      html: `<div style="padding:2mm 3mm">
        <div class="adm-h" style="font-size:16pt">${esc(O.year)}년 헌금위원</div>
        <table class="adm-table">
          <thead><tr><th style="width:10%">예배부</th><th style="width:12%">월</th><th>위원 명단</th><th style="width:18%">비고</th></tr></thead>
          <tbody>${part.map(r => {
            const names = r.names.split(/[,、]/).map(s => s.trim()).filter(Boolean);
            return `<tr><td class="c">${esc(r.service)}</td><td class="c">${esc(r.month)}</td>
              <td>${names.length ? names.map(n => esc(n)).join('　·　') : esc(r.names)}</td>
              <td class="c">${esc(r.note)}</td></tr>`;
          }).join('') || '<tr><td colspan="4" style="text-align:center;color:#777">명단을 입력하세요</td></tr>'}</tbody>
        </table>
      </div>`
    }));
  }

  /* ── 4. 주일 CPC소식 · 영상광고 ──────────────── */
  function adRows() {
    return (ddata().videoAd.rows || []).map(r => ({
      date: field(r && r.date), item: field(r && r.item), script: field(r && r.script)
    }));
  }
  function adDates(rows) {
    const seen = [];
    rows.forEach(r => { const d = r.date.trim(); if (d && seen.indexOf(d) < 0) seen.push(d); });
    return seen;
  }
  function adText(rows, date) {
    const list = rows.filter(r => r.date === date);
    return (date ? date + ' 주일 CPC 소식\n\n' : '') +
      list.map(r => (r.item ? r.item + '\n' : '') + r.script).filter(t => t.trim()).join('\n\n');
  }
  function copyText(text, okMsg) {
    const done = () => { try { window.CPC.toast(okMsg || '복사했습니다', 'ok'); } catch (e) { } };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => fallback());
    } else fallback();
    function fallback() {
      try {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.left = '-2000px';
        document.body.appendChild(ta); ta.select();
        document.execCommand('copy');
        ta.remove(); done();
      } catch (e) { try { window.CPC.toast('복사하지 못했습니다', 'err'); } catch (e2) { } }
    }
  }
  function editorVideoAd() {
    const rows = adRows();
    const dates = adDates(rows);
    return `
    ${UI.section('주일 CPC소식 · 영상광고', `
      <div class="hint">‘날짜 · 광고 항목 · 멘트’를 한 줄에 하나씩 적습니다. 같은 날짜끼리 묶여 미리보기·인쇄에 나옵니다.</div>
      <div class="hint" style="margin-top:6px">같은 날짜의 광고는 미리보기에서 한 장으로 묶입니다. 각 광고의 ‘📋 이 날짜 전체 복사’를 누르면 그 주일 광고 전부를 방송실에 붙여넣을 글로 복사합니다.</div>
    `, { aside: rows.length + '개' })}
    ${UI.section('광고 목록', UI.rep('duty.videoAd.rows', rows, (r, i) => `
      ${UI.grid(2, UI.f('날짜', `duty.videoAd.rows.${i}.date`, { ph: '12월7일' }) + UI.f('광고 항목', `duty.videoAd.rows.${i}.item`, { ph: '새가족 환영회' }))}
      ${UI.ta('멘트', `duty.videoAd.rows.${i}.script`, { rows: 3, ph: '광고 멘트를 그대로 적으세요. 줄바꿈도 그대로 인쇄됩니다.' })}
      <div class="row">
        <button type="button" class="btn sm ghost" data-act="dCopyRow" data-index="${i}">📋 이 광고만 복사</button>
        <button type="button" class="btn sm ghost" data-act="dCopyDate" data-index="${i}">📋 이 날짜 전체 복사</button>
      </div>
    `, {
      fresh: { date: '', item: '', script: '' },
      addLabel: '광고 추가', label: (x) => [x.date, x.item].filter(Boolean).join(' · ')
    }), { note: '‘📋 … 전체 복사’를 누르면 그 주일 광고 전체를 방송실에 붙여넣을 수 있는 글로 복사합니다.' })}`;
  }
  function previewVideoAd() {
    const rows = adRows();
    const groups = adDates(rows);
    if (!groups.length) {
      return [{
        cls: 'pg-portrait',
        html: `<div style="padding:6mm 5mm"><div class="adm-h">주일 CPC소식 · 영상광고</div>
          <div style="font-size:10pt;color:#555">날짜와 광고 멘트를 입력하면 이 자리에 주보용 광고 문구가 만들어집니다.</div></div>`
      }];
    }
    return groups.map(d => {
      const list = rows.filter(r => r.date === d);
      const blocks = list.map(r => `<div style="margin-bottom:3.2mm">
        ${r.item ? `<div style="font-weight:700;font-size:10.5pt">${esc(r.item)}</div>` : ''}
        <div style="font-size:9.6pt;line-height:1.55;white-space:pre-wrap">${esc(r.script)}</div>
      </div>`).join('');
      return {
        cls: 'pg-portrait',
        html: `<div style="padding:3mm 5mm">
          <div class="adm-h" style="font-size:14pt;margin-bottom:5mm">${esc(d)} 주일 CPC 소식</div>
          ${blocks}
        </div>`
      };
    });
  }

  /* ── DOCX ───────────────────────────────────── */
  function docx(sub) {
    DX.reset();
    if (sub.id === 'prayer') {
      const P = ddata().prayer;
      const rows = prayerRows();
      const out = [DX.p(P.year + '년 수요예배 대표기도', { align: 'center', sz: 18, b: true, after: 240 })];
      out.push(DX.table([{ header: true, cells: ['순번', '이름', '기도 날짜', '상태', '비고'].map(t => ({ t, sz: 10, b: true, align: 'center', shd: 'ECECEC' })) }]
        .concat(rows.map((r, i) => ({ cells: [
          { t: String(i + 1), sz: 10, align: 'center' }, { t: r.name, sz: 10, align: 'center' },
          { t: r.date, sz: 10, align: 'center' }, { t: r.status, sz: 10, align: 'center' }, { t: r.note, sz: 9 }
        ] }))), { widths: [2.0, 4.6, 3.8, 2.6, 5.2], border: 'single', sz: 10, pad: 45 }));
      return DX.build({ body: out.join(''), title: P.year + ' 수요예배 대표기도', defaultSz: 10, sect: { w: 8.5, h: 11, margins: [0.8, 0.8, 0.8, 0.8] } });
    }
    if (sub.id === 'manna') {
      const M = ddata().manna;
      const rows = mannaRows();
      const out = [DX.p(M.year + '년 교구별 만나당번표', { align: 'center', sz: 16, b: true, after: 200 })];
      out.push(DX.table([{ header: true, cells: ['봉사날짜', '공동체', '교구', '교구장', '연락처', '순장(당번)', '메모'].map(t => ({ t, sz: 8.5, b: true, align: 'center', shd: 'ECECEC' })) }]
        .concat(rows.map(r => ({ cells: [
          { t: r.date, sz: 8.5, align: 'center' }, { t: r.community, sz: 8.5, align: 'center' },
          { t: r.district, sz: 8.5, align: 'center' }, { t: r.leader, sz: 8.5, align: 'center' },
          { t: r.phone, sz: 8.5, align: 'center' }, { t: r.members, sz: 8.5 }, { t: r.note, sz: 8.5 }
        ] }))), { widths: [3.4, 2.2, 3.0, 3.2, 3.4, 7.6, 3.0], border: 'single', sz: 8.5, pad: 35 }));
      return DX.build({ body: out.join(''), title: M.year + ' 만나당번표', defaultSz: 8.5, sect: { w: 11, h: 8.5, landscape: true, margins: [0.6, 0.6, 0.6, 0.6] } });
    }
    if (sub.id === 'offering') {
      const O = ddata().offering;
      const rows = offeringRows();
      const out = [DX.p(O.year + '년 헌금위원', { align: 'center', sz: 18, b: true, after: 240 })];
      out.push(DX.table([{ header: true, cells: ['예배부', '월', '위원 명단', '비고'].map(t => ({ t, sz: 10, b: true, align: 'center', shd: 'ECECEC' })) }]
        .concat(rows.map(r => ({ cells: [
          { t: r.service, sz: 10, align: 'center' }, { t: r.month, sz: 10, align: 'center' },
          { t: r.names, sz: 10 }, { t: r.note, sz: 9, align: 'center' }
        ] }))), { widths: [2.6, 3.0, 9.0, 3.6], border: 'single', sz: 10, pad: 45 }));
      return DX.build({ body: out.join(''), title: O.year + ' 헌금위원', defaultSz: 10, sect: { w: 8.5, h: 11, margins: [0.8, 0.8, 0.8, 0.8] } });
    }
    const rows = adRows();
    const groups = adDates(rows);
    const blocks = groups.map((d, gi) => {
      const P = [DX.p(d + ' 주일 CPC 소식', { align: 'center', sz: 17, b: true, after: 260 })];
      rows.filter(r => r.date === d).forEach(r => {
        if (r.item) P.push(DX.p(r.item, { sz: 11.5, b: true, before: 120 }));
        String(r.script).split('\n').forEach(t => P.push(DX.p(t, { sz: 10.5, line: 300 })));
      });
      return P.join('');
    });
    return DX.build({ body: blocks.join(DX.pageBreak()) || DX.p('광고 멘트를 입력하세요'), title: '주일 CPC소식', defaultSz: 10.5, sect: { w: 8.5, h: 11, margins: [0.9, 1.0, 0.9, 1.0] } });
  }

  /* ── 등록 ───────────────────────────────────── */
  window.CPC.register({
    id: 'duty', icon: '🙏', name: '예배·당번', pageCls: 'pg-portrait',
    tabs: [
      { id: 'prayer', label: '수요예배 대표기도' },
      { id: 'manna', label: '만나 당번표' },
      { id: 'offering', label: '헌금위원' },
      { id: 'videoAd', label: '주일 CPC소식' }
    ],
    hint: '매년·매주 되풀이되는 당번표를 고쳐 인쇄합니다.',
    previewTitle(sub) {
      return { prayer: '수요예배 대표기도', manna: '만나 당번표', offering: '헌금위원', videoAd: '주일 CPC소식' }[sub.id];
    },
    editor(sub) {
      ddata();
      if (sub.id === 'manna') return editorManna();
      if (sub.id === 'offering') return editorOffering();
      if (sub.id === 'videoAd') return editorVideoAd();
      return editorPrayer();
    },
    preview(sub) {
      ddata();
      if (sub.id === 'manna') return previewManna();
      if (sub.id === 'offering') return previewOffering();
      if (sub.id === 'videoAd') return previewVideoAd();
      return previewPrayer();
    },
    pdfName(sub) {
      const y = { prayer: ddata().prayer.year, manna: ddata().manna.year, offering: ddata().offering.year, videoAd: '' }[sub.id] || '';
      return 'CPC_' + (y ? y + '_' : '') + ({ prayer: '수요예배대표기도', manna: '만나당번표', offering: '헌금위원', videoAd: '주일CPC소식' }[sub.id] || '당번');
    },
    docxName(sub) { return this.pdfName(sub); },
    docx(sub) { return docx(sub); },
    action(act, btn) {
      const d = (btn && btn.dataset) || {};
      const i = d.index != null ? parseInt(d.index, 10) : -1;
      if (act === 'dRenumber') {
        const list = get(d.list) || [];
        let n = 0;
        list.forEach(r => { if (r && String(r.name || '').trim()) r.no = String(++n); });
        try { window.CPC.toast('순번을 다시 매겼습니다', 'ok'); } catch (e) { }
        return true;
      }
      if (act === 'dCopyRow' && i >= 0) {
        const r = adRows()[i];
        if (!r) return false;
        copyText((r.item ? r.item + '\n' : '') + r.script, '이 광고를 복사했습니다');
        return false; /* 다시 그리지 않는다 */
      }
      if (act === 'dCopyDate') {
        const rows = adRows();
        const date = (i >= 0 && rows[i]) ? rows[i].date : (d.v || '');
        const text = adText(rows, date);
        if (!text.trim()) { try { window.CPC.toast('복사할 광고가 없습니다', 'err'); } catch (e) { } return false; }
        copyText(text, date ? date + ' 광고 전체를 복사했습니다' : '광고 전체를 복사했습니다');
        return false;
      }
      return false;
    }
  });
})();
