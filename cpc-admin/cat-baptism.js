/* cat-baptism.js — 💧 세례문답·증서·명찰 */
(function () {
  const { esc, lines, get, set, uid } = window.CPC;
  const UI = window.UI;

  const TYPE_EN = {
    '유아세례': 'Infant Baptism',
    '세례': 'Baptism',
    '입교': 'Confirmation'
  };
  const TITLES = {
    '세례': { ko: '세 례 증 서', en: 'Certificate of Baptism' },
    '입교': { ko: '입 교 증 서', en: 'Certificate of Confirmation' },
    '유아세례': { ko: '유 아 세 례 증 서', en: 'Certificate of Infant Baptism' }
  };

  const ADULT_Q_EN = [
    'Do you truly believe in Jesus Christ as your personal Savior?',
    'Do you believe that there is no salvation in any other name besides Jesus Christ?',
    'Do you believe that Jesus is the Son of God and will come again in the future?',
    'Do you believe that God is omniscient, omnipotent, and the Creator of all things?',
    'Do you believe in the holy work of the Comforter, the Holy Spirit?',
    'Do you believe in the doctrine of the Trinity—God the Father, the Son, and the Holy Spirit?',
    'Do you believe that all 66 books of the Bible are the Word of God?',
    'Do you accept the Apostles’ Creed as your confession of faith?',
    'Do you believe literally in the biblical teaching that heaven and hell exist?',
    'Do you believe that the Church was established by the Lord and that the Lord is the Head of the Church?',
    'Will you faithfully attend Sunday worship without fail?',
    'Will you willingly submit to the constitutional governance of the Presbyterian Church?',
    'Do you believe that the tithe is the standard of Christian giving?',
    'Do you vow to abstain from all idolatry from now on?',
    '(For singles) Will you marry a believer and establish a Christian home?',
    '(For married) Do you promise to send your children to Sunday School?',
    'Will you strive for the peace and harmony of the church from now on?',
    'After receiving baptism, do you promise to believe only according to the Bible and stay away from heresies?',
    'Do you promise to stay away from alcohol, tobacco, hallucinogens, and other things unprofitable to your life of faith?',
    'After receiving baptism, do you resolve to live your life of faith even more diligently?'
  ];
  const INFANT_Q_EN = [
    'Have both of you, as parents, been baptized?',
    'Do you believe that this child needs to receive salvation?',
    'Do you believe that Jesus alone is the Savior of this child?',
    'Have you ever prayed for this child?',
    'Will you continue to pray for this child from now on?',
    'When this child grows up, will you send them to Sunday School?',
    'When this child grows up and marries, do you desire that they marry a believer?',
    'Do you desire that God bless this child?',
    'Do you desire that this child’s whole life be a life as a child of God?',
    'As parents, will you strive to be a spiritual example for this child?'
  ];

  function isEn() { return get('baptism.qLang') === 'en'; }
  function qList() {
    if (isEn()) return get('baptism.qType') === 'infant' ? INFANT_Q_EN : ADULT_Q_EN;
    return get('baptism.qType') === 'infant' ? window.CPC_INFANT_Q : window.CPC_BAPTISM_Q;
  }
  function qFieldKey() {
    const inf = get('baptism.qType') === 'infant';
    return isEn() ? (inf ? 'infantQEn' : 'adultQEn') : (inf ? 'infantQ' : 'adultQ');
  }
  function qEdited() {
    return get('baptism.' + qFieldKey());
  }
  function questions() {
    const e = qEdited();
    return (Array.isArray(e) && e.length) ? e : qList();
  }

  /* ── 탭 1: 문답 ─────────────────────────── */
  function editorQ() {
    const B = get('baptism');
    const en = isEn();
    const fk = qFieldKey();
    return `
    ${UI.section('문답지', `
      ${UI.grid(2,
        UI.sel('종류', 'baptism.qType', [['adult', '세례(입교) 문답 · 20문'], ['infant', '유아세례 문답 · 10문']], { rerender: true }) +
        UI.sel('언어', 'baptism.qLang', [['ko', '한글 (Korean)'], ['en', '영문 (English)']], { rerender: true }))}
      ${UI.grid(2, UI.f(en ? '문답자 (영문/한글)' : '문답자 (한글)', 'baptism.candidate') + UI.f('문답일', 'baptism.qDate', { type: 'date' }))}
      <div class="hint">문답 문항은 교회 양식 그대로이며, 아래에서 고칠 수 있습니다.</div>
    `)}
    ${UI.section('문항 편집', `
      ${questions().map((q, i) => `<label class="field"><span class="field-label">${i + 1}번</span>
        <textarea data-path="baptism.${fk}.${i}" rows="2">${esc(q)}</textarea></label>`).join('')}
      <button class="btn sm" data-act="resetQ">원문으로 되돌리기</button>
    `, { aside: questions().length + '문' })}`;
  }
  function previewQ() {
    const B = get('baptism');
    const qs = questions();
    const infant = B.qType === 'infant';
    const en = isEn();
    if (en) {
      return [{
        cls: 'pg-portrait',
        html: `<div style="padding:3mm 4mm 0">
          <div class="bq-h" style="font-size:15pt;letter-spacing:.06em">${infant ? 'INFANT BAPTISM EXAMINATION' : 'BAPTISM (CONFIRMATION) EXAMINATION'}</div>
          ${infant ? '<div class="bq-note">*This examination is the confession of faith of you, the parents of this infant.</div>' : ''}
          <div class="bq-note">*Please answer either ( Yes ) or ( No ).</div>
          <table class="doc-table" style="width:100%;margin-bottom:3mm">
            ${qs.map((q, i) => `<tr>
              <td style="width:82%;font-size:9.3pt;line-height:1.28;padding:.95mm 0;vertical-align:top">${i + 1}. ${esc(q)}</td>
              <td style="font-size:8.6pt;white-space:nowrap;text-align:right;vertical-align:top;padding-top:1mm">( Yes )　( No )</td>
            </tr>`).join('')}
          </table>
          <div class="bq-line" style="font-size:9.5pt">${infant ? 'Child’s Name: (Korean) _________________ (English) _________________' : 'Candidate: (Korean) _________________ (English) _________________'}</div>
          ${infant ? `<div class="bq-line" style="font-size:9.5pt">Parents: Father (Korean) ______________ (English) ______________</div>
            <div class="bq-line" style="font-size:9.5pt">　　　　 Mother (Korean) ______________ (English) ______________</div>` : ''}
          <div class="bq-line" style="font-size:9.5pt">Exam Date: ${esc(B.qDate || '______________')}　　　Baptism Date: ${esc(B.serviceDate || '______________')}</div>
          <div class="bq-foot" style="font-size:10.5pt;letter-spacing:.08em">CERRITOS PRESBYTERIAN CHURCH</div>
          <div style="text-align:center;margin-top:2.5mm"><img src="${window.CPC_ASSETS.logo}" style="width:32mm"></div>
        </div>`
      }];
    }
    return [{
      cls: 'pg-portrait',
      html: `<div style="padding:4mm 4mm 0">
        <div class="bq-h">${infant ? '유 아 세 례 문 답' : '세 례 ( 입 교 ) 문 답'}</div>
        ${infant ? '<div class="bq-note">*이 문답은 유아의 부모된 여러분의 신앙고백서입니다.</div>' : ''}
        <div class="bq-note">*답은 (예) 또는 (아니오) 중에 하나로 하시기 바랍니다.</div>
        <table class="doc-table" style="width:100%;margin-bottom:4mm">
          ${qs.map((q, i) => `<tr>
            <td style="width:86%;font-size:10.4pt;padding:1.15mm 0;vertical-align:top">${i + 1}. ${esc(q)}</td>
            <td style="font-size:8.8pt;white-space:nowrap;text-align:right;vertical-align:top;padding-top:1.3mm">( 예 )　( 아니오 )</td>
          </tr>`).join('')}
        </table>
        <div class="bq-line">${infant ? '유아명: (한글) ____________________ (영어) ____________________' : '문답자:  (한글) ____________________ (영어) ____________________'}</div>
        ${infant ? `<div class="bq-line">부모명:  부 (한글) ______________ (영어) ______________</div>
          <div class="bq-line">　　　　 모 (한글) ______________ (영어) ______________</div>` : ''}
        <div class="bq-line">문답일: ${esc(B.qDate || '')}　　　세례일: ${esc(B.serviceDate || '')}</div>
        <div class="bq-foot">세 리 토 스 장 로 교 회</div>
        <div style="text-align:center;margin-top:3mm"><img src="${window.CPC_ASSETS.logo}" style="width:34mm"></div>
      </div>`
    }];
  }
  function docxQ() {
    DX.reset();
    const B = get('baptism');
    const qs = questions();
    const infant = B.qType === 'infant';
    const en = isEn();
    const P = [];
    if (en) {
      P.push(DX.p(infant ? 'INFANT BAPTISM EXAMINATION' : 'BAPTISM (CONFIRMATION) EXAMINATION', { align: 'center', sz: 16, b: true, spacing: 2, after: 140 }));
      if (infant) P.push(DX.p('*This examination is the confession of faith of you, the parents of this infant.', { sz: 9.5 }));
      P.push(DX.p('*Please answer either ( Yes ) or ( No ).', { sz: 9.5, after: 140 }));
      P.push(DX.table(qs.map((q, i) => ({
        cells: [{ t: (i + 1) + '. ' + q, sz: 9.5, align: 'left' }, { t: '( Yes )   ( No )', sz: 9, align: 'right' }]
      })), { widths: [14.2, 3.6], border: 'none', sz: 9.5, pad: 16 }));
      P.push(DX.empty({ line: 200 }));
      P.push(DX.p((infant ? 'Child’s Name:' : 'Candidate:') + '  (Korean) _________________  (English) _________________', { sz: 10, before: 100 }));
      if (infant) {
        P.push(DX.p('Parents: Father (Korean) ______________  (English) ______________', { sz: 10 }));
        P.push(DX.p('         Mother (Korean) ______________  (English) ______________', { sz: 10 }));
      }
      P.push(DX.p('Exam Date: ' + (B.qDate || '') + '        Baptism Date: ' + (B.serviceDate || ''), { sz: 10, before: 100 }));
      P.push(DX.p('CERRITOS PRESBYTERIAN CHURCH', { align: 'center', sz: 11, b: true, spacing: 2, before: 300 }));
      P.push(DX.p([DX.img(window.CPC_ASSETS.logo, 3.2, 3.2 / 3.0598)], { align: 'center' }));
      return DX.build({ body: P.join(''), title: infant ? 'Infant Baptism Examination' : 'Baptism Examination', defaultSz: 10, sect: { w: 8.5, h: 11, margins: [0.85, 0.9, 0.85, 0.9] } });
    }
    P.push(DX.p(infant ? '유 아 세 례 문 답' : '세 례 ( 입 교 ) 문 답', { align: 'center', sz: 19, b: true, spacing: 4, after: 160 }));
    if (infant) P.push(DX.p('*이 문답은 유아의 부모된 여러분의 신앙고백서입니다.', { sz: 10 }));
    P.push(DX.p('*답은 (예) 또는 ( 아니오) 중에 하나로 하시기 바랍니다.', { sz: 10, after: 160 }));
    P.push(DX.table(qs.map((q, i) => ({
      cells: [{ t: (i + 1) + '. ' + q, sz: 10.5, align: 'left' }, { t: '( 예 )   ( 아니오 )', sz: 9, align: 'right' }]
    })), { widths: [13.6, 4.2], border: 'none', sz: 10.5, pad: 20 }));
    P.push(DX.empty({ line: 240 }));
    P.push(DX.p((infant ? '유아명:' : '문답자:') + '  (한글) ____________________  (영어) ____________________', { sz: 11, before: 120 }));
    if (infant) {
      P.push(DX.p('부모명:  부 (한글) ________________  (영어) ________________', { sz: 11 }));
      P.push(DX.p('              모 (한글) ________________  (영어) ________________', { sz: 11 }));
    }
    P.push(DX.p('문답일: ' + (B.qDate || '') + '        세례일: ' + (B.serviceDate || ''), { sz: 11, before: 120 }));
    P.push(DX.p('세 리 토 스 장 로 교 회', { align: 'center', sz: 12, spacing: 4, before: 360 }));
    P.push(DX.p([DX.img(window.CPC_ASSETS.logo, 3.4, 3.4 / 3.0598)], { align: 'center' }));
    return DX.build({ body: P.join(''), title: infant ? '유아세례문답' : '세례문답', defaultSz: 11, sect: { w: 8.5, h: 11, margins: [1.0, 1.0, 1.0, 1.0] } });
  }

  /* ── 탭 2: 명단·명찰 ─────────────────────── */
  function editorList() {
    const B = get('baptism');
    return `
    ${UI.section('대상자 명단', UI.rep('baptism.roster', B.roster, (r, i) => `
      ${UI.grid(2, UI.sel('구분', `baptism.roster.${i}.type`, ['유아세례', '세례', '입교']) + UI.f('이름', `baptism.roster.${i}.name`))}
      ${UI.grid(2, UI.f('생년월일', `baptism.roster.${i}.birth`) + UI.f('부모', `baptism.roster.${i}.parent`))}
      ${UI.f('연락처', `baptism.roster.${i}.phone`)}
    `, { fresh: { id: '', type: '세례', name: '', birth: '', parent: '', phone: '' }, addLabel: '대상자 추가', label: (r) => r.type + ' · ' + r.name }), { aside: B.roster.length + '명' })}
    ${UI.section('명찰 라벨', `
      <div class="hint">3열 × 15행 라벨지(45칸)에 명단 순서대로 인쇄됩니다. 남는 칸은 비워 둡니다.</div>
    `)}`;
  }
  function previewTags() {
    const B = get('baptism');
    const cells = [];
    for (let i = 0; i < 45; i++) {
      const r = B.roster[i];
      cells.push(`<div class="tag">${r ? `<div class="t-type">${esc(r.type)}(${esc(TYPE_EN[r.type] || '')})</div><div class="t-name">${esc(r.name)}</div>` : ''}</div>`);
    }
    return [{ cls: 'pg-portrait', html: `<div style="padding:0 4mm"><div class="tag-page">${cells.join('')}</div></div>` }];
  }
  function docxTags() {
    DX.reset();
    const B = get('baptism');
    const rows = [];
    for (let r = 0; r < 15; r++) {
      const cells = [];
      for (let c = 0; c < 3; c++) {
        const p = B.roster[r * 3 + c];
        cells.push({ paras: p ? [
          DX.p(p.type + '(' + (TYPE_EN[p.type] || '') + ')', { align: 'center', sz: 9, b: true }),
          DX.p(p.name, { align: 'center', sz: 20, b: true })
        ] : [DX.p('', {})], h: 700 });
      }
      rows.push({ h: 700, cells });
    }
    return DX.build({
      body: DX.table(rows, { widths: [6.0, 6.0, 6.0], border: 'dashed', sz: 11, pad: 60 }),
      title: '세례 명찰 라벨', defaultSz: 11,
      sect: { w: 8.5, h: 11, margins: [0.5, 0.16, 0, 0.16] }
    });
  }

  /* ── 탭 3: 증서 ─────────────────────────── */
  function certList() {
    const B = get('baptism');
    const c = B.cert || {};
    const roster = (B.roster || []).filter(r => r.type === c.type);
    if (roster.length) return roster.map(r => ({ type: c.type, name: r.name, birth: r.birth, date: c.date, no: c.no }));
    return [{ type: c.type, name: c.name || '', birth: c.birth || '', date: c.date, no: c.no }];
  }
  function editorCert() {
    const B = get('baptism');
    return `
    ${UI.section('증서', `
      ${UI.sel('종류', 'baptism.cert.type', ['세례', '입교', '유아세례'], { rerender: true })}
      ${UI.f('증서 번호', 'baptism.cert.no')}
      ${UI.f('성명 (명단이 비어 있을 때)', 'baptism.cert.name')}
      ${UI.f('생년월일', 'baptism.cert.birth')}
      ${UI.grid(2, UI.f('세례일', 'baptism.cert.date', { type: 'date' }) + UI.f('담임목사', 'baptism.cert.pastor'))}
    `, { note: '명단(2번 탭)에 같은 구분의 대상자가 있으면 그분들 증서가 한 장씩 만들어집니다.' })}
    ${UI.section('미리보기 매수', `<div class="hint">${certList().length}장이 만들어집니다.</div>`)}`;
  }
  function previewCert() {
    const B = get('baptism');
    const c = B.cert;
    const t = TITLES[c.type] || TITLES['세례'];
    return certList().map(p => ({
      cls: 'pg-landscape',
      html: `<div class="cert-frame">
        <img src="${window.CPC_ASSETS.logo}" class="cert-logo">
        <div class="cert-title">${esc(t.ko)}</div>
        <div class="cert-en">${esc(t.en)}</div>
        <div class="cert-body">
          <div style="margin-bottom:6mm">성명 <span class="cert-name">${esc(p.name || '　　　　　　')}</span></div>
          ${p.birth ? `<div style="font-size:12pt">생년월일 ${esc(p.birth)}</div>` : ''}
          <div style="margin-top:6mm;font-size:14pt;line-height:2">
            위 사람은 예수 그리스도를 구주로 고백하고<br>
            ${c.type === '유아세례' ? '유아세례의 예식을' : c.type === '입교' ? '입교의 예식을' : '세례의 예식을'} 정히 받았으므로<br>
            이 증서를 드립니다.
          </div>
        </div>
        <div class="cert-date">${esc(p.date || '')}</div>
        <div class="cert-sign">
          <div>${p.no ? '제 ' + esc(p.no) + ' 호' : ''}</div>
          <div style="text-align:right">
            <div class="cert-church">세 리 토 스 장 로 교 회</div>
            <div style="margin-top:2mm">담임목사 ${esc(c.pastor || '박규성')} &nbsp;·&nbsp; Rev. Kyusong Pak</div>
          </div>
        </div>
      </div>`
    }));
  }
  function docxCert() {
    DX.reset();
    const B = get('baptism');
    const c = B.cert;
    const t = TITLES[c.type] || TITLES['세례'];
    const P = [];
    const list = certList();
    list.forEach((p, i) => {
      if (i) P.push(DX.pageBreak());
      P.push(DX.p([DX.img(window.CPC_ASSETS.logo, 5.2, 5.2 / 3.0598)], { align: 'center', before: 480, after: 240 }));
      P.push(DX.p(t.ko, { align: 'center', sz: 34, b: true, spacing: 10, after: 120 }));
      P.push(DX.p(t.en, { align: 'center', sz: 11, color: '33475E', spacing: 2, after: 360 }));
      P.push(DX.p('성명     ' + (p.name || ''), { align: 'center', sz: 18, after: 120 }));
      if (p.birth) P.push(DX.p('생년월일     ' + p.birth, { align: 'center', sz: 12, after: 240 }));
      P.push(DX.p('위 사람은 예수 그리스도를 구주로 고백하고', { align: 'center', sz: 15, before: 240 }));
      P.push(DX.p((c.type === '유아세례' ? '유아세례의 예식을' : c.type === '입교' ? '입교의 예식을' : '세례의 예식을') + ' 정히 받았으므로', { align: 'center', sz: 15 }));
      P.push(DX.p('이 증서를 드립니다.', { align: 'center', sz: 15, after: 360 }));
      P.push(DX.p(p.date || '', { align: 'center', sz: 14, before: 240, after: 240 }));
      P.push(DX.p('세 리 토 스 장 로 교 회', { align: 'right', sz: 15, b: true, before: 360 }));
      P.push(DX.p('담임목사 ' + (c.pastor || '박규성') + '   Rev. Kyusong Pak', { align: 'right', sz: 12 }));
    });
    return DX.build({ body: P.join(''), title: t.ko, defaultSz: 12, sect: { w: 11, h: 8.5, landscape: true, margins: [1.2, 1.5, 1.2, 1.5] } });
  }

  window.CPC.register({
    id: 'baptism', icon: '💧', name: '세례', pageCls: 'pg-portrait',
    tabs: [{ id: 'q', label: '세례문답' }, { id: 'list', label: '명단·명찰' }, { id: 'cert', label: '증서' }],
    hint: '문답지·명찰·증서를 한 곳에서 만듭니다.',
    previewTitle(sub) { return { q: '세례문답', list: '명찰 라벨', cert: '증서' }[sub.id] || '세례'; },
    editor(sub) { return sub.id === 'list' ? editorList() : sub.id === 'cert' ? editorCert() : editorQ(); },
    preview(sub) { return sub.id === 'list' ? previewTags() : sub.id === 'cert' ? previewCert() : previewQ(); },
    pdfName(sub) {
      if (sub.id === 'list') return '세례명찰라벨';
      if (sub.id === 'cert') return '세례증서_' + (get('baptism.cert.type') || '');
      const base = get('baptism.qType') === 'infant' ? '유아세례문답' : '세례문답';
      return isEn() ? base + '_EN' : base;
    },
    docxName(sub) { return this.pdfName(sub); },
    docx(sub) { return sub.id === 'list' ? docxTags() : sub.id === 'cert' ? docxCert() : docxQ(); },
    toolbar(sub) {
      if (sub.id === 'list') return `<button class="btn accent sm" data-act="png">🖼 명찰 PNG 저장</button><span class="hint">라벨지에 바로 인쇄하거나 PNG로 저장합니다.</span>`;
      if (sub.id === 'q') {
        const en = isEn();
        return `<button class="btn sm ${en ? '' : 'primary'}" data-act="langKo">한글</button>
          <button class="btn sm ${en ? 'primary' : ''}" data-act="langEn">English</button>
          <span class="hint">클릭하면 한글 · 영문 문답지로 전환됩니다.</span>`;
      }
      return '';
    },
    action(act) {
      if (act === 'langKo') { set('baptism.qLang', 'ko'); return true; }
      if (act === 'langEn') { set('baptism.qLang', 'en'); return true; }
      if (act === 'resetQ') {
        set('baptism.' + qFieldKey(), []);
        window.CPC.toast('교회 원문으로 되돌렸습니다', 'ok');
        return true;
      }
      return false;
    }
  });
})();
