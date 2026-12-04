/* cat-group.js — 👥 교구·순 자료 (순모임 보고서 · 순모임 가이드 · 순장·교구장 임명장) */
(function () {
  const { esc, lines, get, set, nl2br } = window.CPC;
  const UI = window.UI;

  /* ── 날짜 표기 (기본값) ─────────────────────────
     오늘 이후 가장 가까운 주일을 기준으로 ‘2026년 12월 첫째 주일’처럼 적는다. */
  const WEEK = ['첫째', '둘째', '셋째', '넷째', '다섯째'];
  function upcomingSunday() {
    const now = new Date();
    const t = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    t.setDate(t.getDate() + ((7 - t.getDay()) % 7));
    return t;
  }
  function sundayLabel() {
    const t = upcomingSunday();
    return t.getFullYear() + '년 ' + (t.getMonth() + 1) + '월 ' +
      (WEEK[Math.ceil(t.getDate() / 7) - 1] || '첫째') + ' 주일';
  }
  function sundayDateText() {
    const t = upcomingSunday();
    return t.getFullYear() + '년 ' + (t.getMonth() + 1) + '월 ' + t.getDate() + '일';
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /* ── 순모임 가이드 기본 양식 ───────────────── */
  function guideTpl() {
    return {
      monthLabel: sundayLabel(),
      title: '“참된 안식”',
      verse: '창세기 2:1-3',
      hymn: '즐겁게 안식할 날(43장), 내 주의 나라와(208장)',
      qs: [
        '오늘 본문을 함께 읽고, 본문에서 하나님이 말씀하시는 중심 내용을 나누어 봅시다.',
        '이 말씀이 오늘 우리의 삶과 어떻게 이어지는지 생각해 봅시다. 지금 나의 형편에서 이 말씀을 들을 때 어떤 마음이 듭니까?',
        '본문을 통해 깨닫게 하시는 하나님의 마음은 무엇이며, 우리가 붙들어야 할 약속은 무엇입니까?',
        '이 말씀 앞에서 내가 결단하거나 고쳐야 할 부분이 있다면 무엇입니까?',
        '서로를 위해 기도할 제목을 나누고, 함께 기도합시다.'
      ]
    };
  }
  /* 저장된 가이드가 없거나 빠진 칸만 채운다 — 사용자가 고친 내용은 건드리지 않는다 */
  function ensureGuide() {
    let g = get('group.guide');
    if (!g || typeof g !== 'object' || Array.isArray(g)) { set('group.guide', guideTpl()); return true; }
    let changed = false;
    const t = guideTpl();
    Object.keys(t).forEach(k => {
      if (g[k] === undefined) { g[k] = t[k]; changed = true; }
    });
    if (!Array.isArray(g.qs)) { g.qs = t.qs.slice(); changed = true; }
    if (changed) { try { window.CPC.save(); } catch (e) { } }
    return changed;
  }

  /* ── 순모임 보고서 (기존) ───────────────────── */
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

  /* ── 순모임 가이드 ─────────────────────────────
     원드라이브 원본(web순모임가이드20160911.pdf)의 모양을 따른다:
     좌상단 기울어진 빨간 배지 · 우상단 주일/제목/본문 · 찬양 줄 ·
     빨간 원형 번호(01 02 03 …)로 이어지는 나눔 질문 · 하단 CPC 로고. */
  function editorGuide() {
    ensureGuide();
    const G = get('group.guide');
    const qs = Array.isArray(G.qs) ? G.qs : [];
    const rows = qs.map((q, i) => {
      const txt = String(q == null ? '' : q);
      const head = txt.replace(/\s+/g, ' ').trim();
      return `<div class="item">
        <div class="item-head">
          <span class="item-no gd-num">${pad2(i + 1)}</span>
          <span class="grow">${esc(head.length > 30 ? head.slice(0, 30) + '…' : (head || '질문 ' + (i + 1)))}</span>
          <span class="item-actions">
            <button type="button" data-act="qUp" data-index="${i}" title="위로">↑</button>
            <button type="button" data-act="qDown" data-index="${i}" title="아래로">↓</button>
            <button type="button" class="del" data-act="qDel" data-index="${i}" title="삭제">✕</button>
          </span>
        </div>
        <label class="field"><span class="field-label">${pad2(i + 1)} 질문</span>
          <textarea data-path="group.guide.qs.${i}" rows="2">${esc(txt)}</textarea></label>
      </div>`;
    }).join('');
    return `
    ${UI.section('이번 주 순모임 가이드', `
      ${UI.f('주일 표기', 'group.guide.monthLabel', { ph: '2026년 12월 첫째 주일' })}
      ${UI.f('제목', 'group.guide.title', { ph: '“참된 안식”' })}
      ${UI.grid(2, UI.f('본문 구절', 'group.guide.verse', { ph: '창세기 2:1-3' }) + UI.f('찬양', 'group.guide.hymn'))}
    `)}
    ${UI.section('나눔 질문 (' + qs.length + '개)', `
      ${qs.length ? `<div class="items">${rows}</div>` : '<div class="note">질문이 없습니다. 아래 ‘＋ 질문 추가’로 한 줄씩 넣거나 ‘기본 양식 불러오기’를 눌러 주세요.</div>'}
      <div class="row" style="margin-top:8px">
        <button type="button" class="btn sm" data-act="qAdd">＋ 질문 추가</button>
        <button type="button" class="btn sm ghost" data-act="guideReset">기본 양식 불러오기</button>
      </div>
    `, { note: '질문은 01, 02, 03 … 번호가 붙어 인쇄되고, 미리보기·PDF·DOCX·인쇄 모두 한 장에 담깁니다.' })}`;
  }
  function previewGuide() {
    ensureGuide();
    const G = get('group.guide');
    const qs = (Array.isArray(G.qs) ? G.qs : []).filter(q => String(q == null ? '' : q).trim() !== '');
    return [{
      cls: 'pg-portrait',
      html: `<div class="gd">
        <div class="gd-badge">
          <div class="gd-badge-t">순모임<br>가이드</div>
          <div class="gd-badge-s">Small Group Guide</div>
        </div>
        <div class="gd-head">
          <div class="gd-date">${esc(G.monthLabel || '')}</div>
          <div class="gd-title">${esc(G.title || '')}</div>
          <div class="gd-verse">${esc(G.verse || '')}</div>
        </div>
        <div class="gd-hymn">찬양 : ${esc(G.hymn || '')}</div>
        <div class="gd-list">
          ${qs.map((q, i) => `<div class="gd-item">
            <div class="gd-no">${pad2(i + 1)}</div>
            <div class="gd-q">${nl2br(q)}</div>
          </div>`).join('')}
        </div>
        <div class="gd-foot"><img src="${window.CPC_ASSETS.logo}" alt=""></div>
      </div>`
    }];
  }
  function docxGuide() {
    ensureGuide();
    const G = get('group.guide');
    const qs = (Array.isArray(G.qs) ? G.qs : []).filter(q => String(q == null ? '' : q).trim() !== '');
    const P = [];
    P.push(DX.table([{
      cells: [
        {
          shd: 'B8231F', valign: 'center', paras: [
            DX.p('순모임 가이드', { align: 'center', sz: 13, b: true, color: 'FFFFFF' }),
            DX.p('Small Group Guide', { align: 'center', sz: 8.5, color: 'FFFFFF' })
          ]
        },
        { t: G.monthLabel || '', align: 'right', sz: 10.5, valign: 'center' }
      ]
    }], { widths: [5.6, 11.4], border: 'none', pad: 70 }));
    P.push(DX.p(G.title || '', { align: 'center', sz: 20, b: true, before: 300, after: 40 }));
    P.push(DX.p(G.verse || '', { align: 'center', sz: 11, after: 40 }));
    P.push(DX.p('찬양 : ' + (G.hymn || ''), { align: 'center', sz: 10.5, b: true, before: 200, after: 320 }));
    qs.forEach((q, i) => {
      P.push(DX.p(pad2(i + 1) + '.  ' + String(q), { sz: 10.5, line: 340, before: 200, indent: 380, hanging: 0.67 }));
    });
    P.push(DX.p([DX.img(window.CPC_ASSETS.logo, 3.2, 3.2 / 3.0598)], { align: 'center', before: 400 }));
    return DX.build({ body: P.join(''), title: '순모임 가이드', defaultSz: 10.5, sect: { w: 8.5, h: 11, margins: [0.9, 1.0, 0.8, 1.0] } });
  }

  /* ── 순장·교구장 임명장 ─────────────────────── */
  const ROLE = { soonjang: '순장', gyogujang: '교구장' };
  function apptTpl(kind) {
    const k = kind === 'gyogujang' ? 'gyogujang' : 'soonjang';
    const word = ROLE[k];
    return {
      kind: k,
      date: sundayDateText(),
      pastor: '담임목사 박규성',
      body: '위의 사람을 세리토스장로교회의 신임 ' + word + '으로 임명합니다.\n' +
        '예수님께서 보여주신 영혼 사랑과 섬김의 본을 따라\n' +
        word + '으로서의 사명을 잘 감당해 주시기를 바랍니다.',
      verse: '“착하고 충성된 종아 네가 적은 일에 충성하였으매 내가 많은 것을 네게 맡기리니 네 주인의 즐거움에 참여할지어다”\n(마태복음 25장 21절)',
      people: [{ campus: k === 'gyogujang' ? 'Cypress 2교구' : 'Cypress 2교구 3순장', name: '홍길동' }]
    };
  }
  /* 암호문(data.enc.json)에는 이 문서가 없으므로, 없거나 빠진 칸만 안전한 기본값으로 채운다 */
  function ensureAppointment() {
    let a = get('group.appointment');
    if (!a || typeof a !== 'object' || Array.isArray(a)) { set('group.appointment', apptTpl()); return true; }
    let changed = false;
    if (a.kind !== 'soonjang' && a.kind !== 'gyogujang') { a.kind = 'soonjang'; changed = true; }
    const t = apptTpl(a.kind);
    ['date', 'pastor', 'body', 'verse'].forEach(k => {
      if (a[k] === undefined) { a[k] = t[k]; changed = true; }
    });
    if (!Array.isArray(a.people)) { a.people = t.people; changed = true; }
    if (Array.isArray(a.people)) {
      if (!a.people.length) { a.people.push({ campus: t.people[0].campus, name: '' }); changed = true; }
      for (let i = 0; i < a.people.length; i++) {
        const p = a.people[i];
        if (!p || typeof p !== 'object' || Array.isArray(p)) { a.people[i] = { campus: '', name: '' }; changed = true; continue; }
        if (p.campus === undefined) { p.campus = ''; changed = true; }
        if (p.name === undefined) { p.name = ''; changed = true; }
        if (p.kind !== undefined && p.kind !== '' && p.kind !== 'soonjang' && p.kind !== 'gyogujang') { p.kind = ''; changed = true; }
      }
    }
    if (changed) { try { window.CPC.save(); } catch (e) { } }
    return changed;
  }
  function apptPeople() {
    const A = get('group.appointment') || {};
    return (Array.isArray(A.people) && A.people.length) ? A.people : [{ campus: '', name: '' }];
  }
  /* 직분 낱말만 바꾼다 (순장 ↔ 교구장) */
  function roleSwap(text, fromWord, toWord) {
    if (!fromWord || !toWord || fromWord === toWord) return String(text == null ? '' : text);
    return String(text == null ? '' : text)
      .split(fromWord).join('\u0000').split(toWord).join(fromWord).split('\u0000').join(toWord);
  }
  /* 사람마다 직분 — 직접 고른 값 → ‘교구/순’ 글자에서 짐작 → 임명장 종류 */
  function personRole(A, p) {
    let k = p && p.kind;
    if (k !== 'soonjang' && k !== 'gyogujang') {
      const c = String((p && p.campus) || '');
      if (c.indexOf('교구장') >= 0) k = 'gyogujang';
      else if (c.indexOf('순장') >= 0) k = 'soonjang';
      else k = null;
    }
    if (!k) k = (A && A.kind === 'gyogujang') ? 'gyogujang' : 'soonjang';
    return k;
  }

  /* 임명장 테두리 그림(SVG) — html2canvas·인쇄 모두에서 같은 모양이 나오도록 그림으로 그린다 */
  let APPT_ART = '';
  function apptArtUri() {
    if (APPT_ART) return APPT_ART;
    const W = 279.4, H = 215.9, B = 1.7, IN = 12.05, IN2 = 13.2, P = 14.3;
    const corner = (x, y, dx, dy) =>
      `<path d="M${x} ${y + dy * 12.8} L${x} ${y} L${x + dx * 12.8} ${y}" fill="none" stroke="#a5b1c2" stroke-width="0.42"/>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${H}mm" viewBox="0 0 ${W} ${H}">` +
      `<defs>` +
      `<pattern id="lat" width="7.4" height="7.4" patternUnits="userSpaceOnUse">` +
      `<path d="M0 0L7.4 7.4M7.4 0L0 7.4" fill="none" stroke="#6d80a0" stroke-opacity="0.45" stroke-width="0.3"/>` +
      `</pattern>` +
      `<pattern id="hatch" width="2.4" height="2.4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">` +
      `<line x1="0" y1="0" x2="0" y2="2.4" stroke="#eef1f5" stroke-width="0.22"/>` +
      `</pattern>` +
      `</defs>` +
      `<rect x="0" y="0" width="${W}" height="${H}" fill="#e5eaf1"/>` +
      `<rect x="0" y="0" width="${W}" height="${H}" fill="url(#lat)"/>` +
      `<rect x="${B / 2}" y="${B / 2}" width="${W - B}" height="${H - B}" fill="none" stroke="#26364e" stroke-width="${B}"/>` +
      `<rect x="${IN}" y="${IN}" width="${W - IN * 2}" height="${H - IN * 2}" fill="none" stroke="#8b9aae" stroke-width="0.9"/>` +
      `<rect x="${IN2}" y="${IN2}" width="${W - IN2 * 2}" height="${H - IN2 * 2}" fill="none" stroke="#8b9aae" stroke-width="0.28"/>` +
      `<rect x="${P}" y="${P}" width="${W - P * 2}" height="${H - P * 2}" fill="#ffffff"/>` +
      `<rect x="${P}" y="${P}" width="${W - P * 2}" height="${H - P * 2}" fill="url(#hatch)"/>` +
      corner(18.2, 18.2, 1, 1) + corner(W - 18.2, 18.2, -1, 1) +
      corner(18.2, H - 18.2, 1, -1) + corner(W - 18.2, H - 18.2, -1, -1) +
      `</svg>`;
    APPT_ART = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    return APPT_ART;
  }
  function parseRoster(text) {
    return String(text || '').split('\n').map(line => line.replace(/\t/g, '|')).map(line => {
      const parts = line.split('|').map(s => s.trim()).filter(s => s !== '');
      if (!parts.length) return null;
      if (parts.length === 1) return { campus: '', name: parts[0] };
      return { campus: parts[0], name: parts.slice(1).join(' ') };
    }).filter(Boolean);
  }

  function editorAppointment() {
    ensureAppointment();
    const A = get('group.appointment');
    const people = apptPeople();
    const extra = people.slice(1).map((p, k) => {
      const i = k + 1;
      return `<div class="item">
        ${UI.itemHead(i, 'group.appointment.people', p, { label: p.name || '이름 없음' })}
        ${UI.grid(2, UI.sel('구분', 'group.appointment.people.' + i + '.kind', [['', '기본(' + (A.kind === 'gyogujang' ? '교구장' : '순장') + ')'], ['soonjang', '순장'], ['gyogujang', '교구장']]) +
        UI.f('교구 / 순', 'group.appointment.people.' + i + '.campus', { ph: 'Cypress 2교구 3순장' }))}
        ${UI.f('성명', 'group.appointment.people.' + i + '.name', { ph: '홍길동' })}
      </div>`;
    }).join('');
    return `
    ${UI.section('임명장 종류', `
      <div class="seg">
        <button type="button" class="seg-btn ${A.kind === 'gyogujang' ? '' : 'on'}" data-act="setKind" data-v="soonjang">순장 임명장</button>
        <button type="button" class="seg-btn ${A.kind === 'gyogujang' ? 'on' : ''}" data-act="setKind" data-v="gyogujang">교구장 임명장</button>
      </div>
      <div class="note" style="margin-top:9px">종류를 바꾸면 본문의 ‘순장 / 교구장’ 표기가 함께 바뀝니다. 본문은 직접 고쳐도 그대로 인쇄됩니다.</div>
    `)}
    ${UI.section('첫 번째 임명장 — 이름만 바꿔 바로 인쇄', `
      ${UI.grid(2, UI.f('교구 / 순', 'group.appointment.people.0.campus', { ph: 'Cypress 2교구 3순장' }) +
      UI.f('성명', 'group.appointment.people.0.name', { ph: '홍길동' }))}
      ${UI.grid(2, UI.f('임명일', 'group.appointment.date', { ph: '2026년 12월 6일' }) +
      UI.f('담임목사', 'group.appointment.pastor', { ph: '담임목사 박규성' }))}
    `, { note: '기본 예시 이름(홍길동)을 실제 이름으로 바꾸면 끝입니다.' })}
    ${UI.section('본문 · 성경구절', `
      ${UI.ta('본문 (줄마다 한 줄씩)', 'group.appointment.body', { rows: 4 })}
      ${UI.ta('성경구절', 'group.appointment.verse', { rows: 3 })}
    `)}
    ${UI.section('추가 대상자 (' + Math.max(0, people.length - 1) + '명)', `
      ${extra ? `<div class="items">${extra}</div>` : '<div class="note">여러 명에게 한꺼번에 만들 때만 채우세요. 한 명이면 위 입력만으로 끝납니다.</div>'}
      <div style="margin-top:8px">${UI.addBtn('group.appointment.people', { campus: '', name: '' }, '대상자 추가')}</div>
      <label class="field" style="margin-top:16px"><span class="field-label">여러 명 명단 붙여넣기 · 한 줄에 ‘교구/순 | 성명’</span>
        <textarea id="apptBulk" rows="4" spellcheck="false" placeholder="Cypress 2교구 3순장 | 홍길동&#10;Cypress 2교구 4순장 | 김철수"></textarea></label>
      <div class="row">
        <button type="button" class="btn sm primary" data-act="apptFill">명단으로 채우기</button>
        <button type="button" class="btn sm ghost" data-act="apptAppend">＋ 명단 끝에 추가</button>
      </div>
    `, { note: '여러 명이면 미리보기·PDF·DOCX가 사람 수만큼 한 장씩 만들어집니다. ‘교구/순’에 ‘순장’·‘교구장’이 적혀 있으면 그 직분으로 인쇄됩니다.' })}`;
  }

  function previewAppointment() {
    ensureAppointment();
    const A = get('group.appointment');
    const gWord = ROLE[A.kind] || ROLE.soonjang;
    const art = apptArtUri();
    return apptPeople().map(p => {
      const word = ROLE[personRole(A, p)];
      const body = (lines(roleSwap(A.body, gWord, word)).length ? lines(roleSwap(A.body, gWord, word)) : [''])
        .map(t => `<div>${esc(t)}</div>`).join('');
      return {
        cls: 'pg-appoint',
        html: `<div class="ap-frame">
        <img class="ap-art" src="${art}" alt="">
        <div class="ap-wm">CPC</div>
        <div class="ap-inner">
          <div class="ap-church"><span class="ap-orn">◆</span>&nbsp;&nbsp;Cerritos Presbyterian Church&nbsp;&nbsp;<span class="ap-orn">◆</span></div>
          <div class="ap-title">${esc(word)} 임명장</div>
          <div class="ap-rule"></div>
          <div class="ap-people">
            ${p.campus ? `<div class="ap-campus">${esc(p.campus)}</div>` : ''}
            <div class="ap-name">성명 : ${esc(p.name || '')}</div>
          </div>
          <div class="ap-body">${body}</div>
          <div class="ap-verse">${nl2br(A.verse)}</div>
          <div class="ap-sign">
            <div class="ap-date">${esc(A.date || '')}</div>
            <div class="ap-pastor">${esc(A.pastor || '')}</div>
          </div>
        </div>
      </div>`
      };
    });
  }

  function docxAppointment() {
    ensureAppointment();
    const A = get('group.appointment');
    const gWord = ROLE[A.kind] || ROLE.soonjang;
    const blocks = apptPeople().map(p => {
      const word = ROLE[personRole(A, p)];
      const bodyText = roleSwap(A.body, gWord, word);
      const P = [];
      P.push(DX.p('◆   Cerritos Presbyterian Church   ◆', { align: 'center', sz: 12, i: true, color: '4B5D78', font: 'Georgia', spacing: 1.2, after: 220 }));
      P.push(DX.p(word + ' 임명장', { align: 'center', sz: 30, b: true, color: '3D4B64', spacing: 3, after: 260 }));
      P.push(DX.empty({ after: 120 }));
      P.push(DX.p(p.campus || ' ', { align: 'right', sz: 12.5, before: 160 }));
      P.push(DX.p('성명 : ' + (p.name || ''), { align: 'right', sz: 13, b: true, after: 220 }));
      lines(bodyText).forEach(t => P.push(DX.p(t, { align: 'center', sz: 12, line: 380, before: 40 })));
      String(A.verse || '').split('\n').forEach(t => P.push(DX.p(t, { align: 'center', sz: 9.5, color: '3A4553', before: 120 })));
      P.push(DX.p(A.date || '', { align: 'center', sz: 11.5, before: 320 }));
      P.push(DX.p(A.pastor || '', { align: 'center', sz: 14, b: true }));
      return DX.table([{ h: 5600, cells: [{ paras: P, valign: 'center' }] }], { widths: [16.4], border: 'double', borderSz: 12, pad: 440 });
    });
    return DX.build({
      body: blocks.join(DX.pageBreak()), title: '임명장', defaultSz: 11,
      sect: { w: 11, h: 8.5, landscape: true, margins: [1.9, 2.2, 1.9, 2.2] }
    });
  }

  window.CPC.register({
    id: 'group', icon: '👥', name: '교구·순', pageCls: 'pg-portrait',
    tabs: [
      { id: 'report', label: '순모임 보고서' },
      { id: 'guide', label: '순모임 가이드' },
      { id: 'appointment', label: '순장·교구장 임명장' }
    ],
    hint: '순원 명단·나눔 질문·임명장까지 그대로 인쇄됩니다.',
    previewTitle(sub) {
      if (sub.id === 'guide') return '순모임 가이드';
      if (sub.id === 'appointment') return (ROLE[get('group.appointment.kind')] || '순장') + ' 임명장';
      return '순모임 보고서';
    },
    editor(sub) {
      if (sub.id === 'guide') return editorGuide();
      if (sub.id === 'appointment') return editorAppointment();
      return editorReport();
    },
    preview(sub) {
      if (sub.id === 'guide') return previewGuide();
      if (sub.id === 'appointment') return previewAppointment();
      return previewReport();
    },
    pdfName(sub) {
      if (sub.id === 'guide') return '순모임가이드_' + (get('group.guide.monthLabel') || '').replace(/\s/g, '');
      if (sub.id === 'appointment') {
        const A = get('group.appointment') || {};
        const ps = apptPeople();
        const roles = ps.map(p => personRole(A, p));
        const same = roles.every(r => r === roles[0]);
        const word = same ? ROLE[roles[0]] : '';
        if (!same) return '임명장_' + ps.length + '명';
        if (ps.length === 1) return word + '임명장_' + String(ps[0].name || '').replace(/\s/g, '');
        return word + '임명장_' + ps.length + '명';
      }
      const R = get('group.report');
      return '순모임보고서_' + (R.campus || '').replace(/ /g, '') + '_' + (R.date || '');
    },
    docxName(sub) { return this.pdfName(sub); },
    docx(sub) {
      if (sub.id === 'guide') return docxGuide();
      if (sub.id === 'appointment') return docxAppointment();
      return docxReport();
    },
    action(act, btn) {
      const idx = (btn && btn.dataset && btn.dataset.index != null) ? parseInt(btn.dataset.index, 10) : -1;

      /* 순모임 가이드 질문 */
      if (act === 'qAdd') {
        let qs = get('group.guide.qs');
        if (!Array.isArray(qs)) { set('group.guide.qs', []); qs = get('group.guide.qs'); }
        qs.push('');
        return true;
      }
      if (act === 'qDel' && idx >= 0) {
        const qs = get('group.guide.qs');
        if (Array.isArray(qs) && idx < qs.length) { qs.splice(idx, 1); return true; }
        return false;
      }
      if (act === 'qUp' && idx > 0) {
        const qs = get('group.guide.qs');
        if (Array.isArray(qs) && idx < qs.length) { const [x] = qs.splice(idx, 1); qs.splice(idx - 1, 0, x); return true; }
        return false;
      }
      if (act === 'qDown' && idx >= 0) {
        const qs = get('group.guide.qs');
        if (Array.isArray(qs) && idx < qs.length - 1) { const [x] = qs.splice(idx, 1); qs.splice(idx + 1, 0, x); return true; }
        return false;
      }
      if (act === 'guideReset') {
        const G = get('group.guide') || {};
        const has = String(G.title || '').trim() || (Array.isArray(G.qs) && G.qs.some(q => String(q || '').trim()));
        if (has && !window.confirm('지금 적은 제목·질문을 기본 양식으로 바꿀까요?\n(직접 고친 내용은 사라집니다)')) return false;
        const t = guideTpl();
        t.monthLabel = G.monthLabel || t.monthLabel;
        set('group.guide', t);
        try { window.CPC.toast('기본 양식을 불러왔습니다', 'ok'); } catch (e) { }
        return true;
      }

      /* 임명장 */
      if (act === 'setKind') {
        const A = get('group.appointment');
        if (!A) return false;
        const v = (btn.dataset.v === 'gyogujang') ? 'gyogujang' : 'soonjang';
        if (A.kind === v) return false;
        const from = A.kind === 'gyogujang' ? '교구장' : '순장';
        const to = v === 'gyogujang' ? '교구장' : '순장';
        A.kind = v;
        A.body = roleSwap(A.body, from, to);
        (Array.isArray(A.people) ? A.people : []).forEach(p => {
          if (p && !p.kind && p.campus) p.campus = roleSwap(p.campus, from, to);
        });
        return true;
      }
      if (act === 'apptFill' || act === 'apptAppend') {
        const box = document.getElementById('apptBulk');
        const parsed = parseRoster(box ? box.value : '');
        if (!parsed.length) {
          try { window.CPC.toast('한 줄에 ‘교구/순 | 성명’으로 적어 주세요', 'err', 2800); } catch (e) { }
          return false;
        }
        const A = get('group.appointment');
        if (!A) return false;
        A.people = (act === 'apptFill') ? parsed : (A.people || []).concat(parsed);
        try { window.CPC.toast(parsed.length + '명을 ' + (act === 'apptFill' ? '명단으로 채웠습니다' : '추가했습니다'), 'ok'); } catch (e) { }
        return true;
      }
      return false;
    }
  });
})();
