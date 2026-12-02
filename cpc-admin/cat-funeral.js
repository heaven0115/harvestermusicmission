/* cat-funeral.js — 🕊️ 장례·추모 순서지 & 1주기 현황표 */
(function () {
  const { esc, nl2br, lines, get, set, uid } = window.CPC;
  const UI = window.UI;
  const LIB = window.CPC_HYMNS || [];

  const COVER = {
    '천국환송': { ko: '천국 환송 예배', en: 'Heavenly Homecoming Service' },
    '하관': { ko: '하관 예배', en: 'Burial Service' },
    '추모': { ko: '1주기 추모 예배', en: 'First Anniversary Memorial Service' }
  };

  const EXTRA_HYMNS = {
    '384': {
      no: '384', title: '나의 갈 길 다 가도록', titleEn: 'All the Way My Savior Leads Me',
      verses: [
        { v: '1절:', t: '나의 갈 길 다 가도록 예수 인도하시니\n내 주 안에 있는 긍휼 어찌 의심하리요\n믿음으로 사는 자는 하늘 위로 받겠네\n무슨 일을 만나든지 만사 형통하리라\n무슨 일을 만나든지 만사 형통하리라' },
        { v: '2절:', t: '나의 갈 길 다 가도록 예수 인도하시니\n어려운 일 당한 때도 족한 은혜 주시네\n나는 심히 고단하고 영혼 매우 갈하나\n나의 앞에 반석에서 샘물 나게 하시네\n나의 앞에 반석에서 샘물 나게 하시네' },
        { v: '3절:', t: '나의 갈 길 다 가도록 예수 인도하시니\n그의 사랑 어찌 큰지 말로 할 수 없도다\n성령 감화 받은 영혼 하늘나라 갈 때에\n영영 부를 나의 찬송 예수 인도하셨네\n영영 부를 나의 찬송 예수 인도하셨네 아멘' }
      ]
    },
    '338': {
      no: '338', title: '내 주를 가까이 하게 함은', titleEn: 'Nearer, My God, to Thee',
      verses: [
        { v: '1절:', t: '내 주를 가까이 하게 함은 십자가 짐 같은 고생이나\n내 일생 소원은 늘 찬송하면서 주께 더 나가기 원합니다' },
        { v: '2절:', t: '내 고생하는 것 옛 야곱이 돌베개 베고 잠 같습니다\n꿈에도 소원이 늘 찬송하면서 주께 더 나가기 원합니다' },
        { v: '3절:', t: '천성에 가는 길 험하여도 생명길 되나니 은혜로다\n천사 날 부르니 늘 찬송하면서 주께 더 나가기 원합니다' },
        { v: '4절:', t: '야곱이 잠깨어 일어난 후 돌단을 쌓은 것 본 받아서\n숨질 때 되도록 늘 찬송하면서 주께 더 나가기 원합니다' }
      ]
    }
  };

  const REAL_SAMPLE = {
    type: '천국환송',
    bilingual: false,
    when: '2026년 11월 12일(목) 오후 6시',
    name: '故 김창수 집사',
    birth: '',
    death: '',
    place: 'Sunnyside Mortuary',
    address: '7651 Commonwealth Ave. Buena Park, CA 90621',
    officiant: '박규성 목사',
    social: '유효석 목사',
    order: [
      { k: '묵도', en: '', d: '', dEn: '', w: '다 같 이', wEn: '' },
      { k: '신앙고백', en: '', d: '사도신경', dEn: '', w: '다 같 이', wEn: '' },
      { k: '찬송', en: '', d: '384장', dEn: '', w: '다 같 이', wEn: '' },
      { k: '기도', en: '', d: '', dEn: '', w: '최용진 목사', wEn: '' },
      { k: '성경말씀', en: '', d: '요한계시록 21:1-7', dEn: '', w: '사 회 자', wEn: '' },
      { k: '설교', en: '', d: '“새 하늘과 새 땅”', dEn: '', w: '박규성 목사', wEn: '' },
      { k: '조가', en: '', d: '', dEn: '', w: 'Stephen Liu', wEn: '' },
      { k: '조사', en: '', d: '', dEn: '', w: '(장녀) 김은주', wEn: '' },
      { k: '인사및광고', en: '', d: '', dEn: '', w: '사 회 자', wEn: '' },
      { k: '찬송', en: '', d: '338장', dEn: '', w: '다 같 이', wEn: '' },
      { k: '축도', en: '', d: '', dEn: '', w: '박규성 목사', wEn: '' },
      { k: '조례', en: '', d: '', dEn: '', w: '다 같 이', wEn: '' }
    ],
    hymns: ['384', '338'],
    verseRef: '',
    verse: '1. 또 내가 새 하늘과 새 땅을 보니 처음 하늘과 처음 땅이 없어졌고 바다도 다시 있지 않더라 2. 또 내가 보매 거룩한 성 새 예루살렘이 하나님께로부터 하늘에서 내려오니 그 준비한 것이 신부가 남편을 위하여 단장한 것 같더라 3. 내가 들으니 보좌에서 큰 음성이 나서 이르되 보라 하나님의 장막이 사람들과 함께 있으매 하나님이 그들과 함께 계시리니 그들은 하나님의 백성이 되고 하나님은 친히 그들과 함께 계셔서 4. 모든 눈물을 그 눈에서 닦아 주시니 다시는 사망이 없고 애통하는 것이나 곡하는 것이나 아픈 것이 다시 있지 아니하리니 처음 것들이 다 지나갔음이러라 5. 보좌에 앉으신 이가 이르시되 보라 내가 만물을 새롭게 하노라 하시고 또 이르시되 이 말은 신실하고 참되니 기록하라 하시고 6. 또 내게 말씀하시되 이루었도다 나는 알파와 오메가요 처음과 마지막이라 내가 생명수 샘물을 목마른 자에게 값없이 주리니 7. 이기는 자는 이것들을 상속으로 받으리라 나는 그의 하나님이 되고 그는 내 아들이 되리라 (계 21:1-7)',
    bio: '',
    family: '부인: 김귀숙 권사\n장녀: 김은주\n차녀: 김은영',
    greeting: '사랑하는 남편이자 아버지이신 故 김창수 집사님의 천국환송예배를 은혜 가운데 마칠 수 있게 해주신 하나님 아버지께 감사드립니다.\n담임목사님과 예배를 인도해 주신 목사님들께 깊은 감사의 말씀을 드립니다.\n바쁘신 중에도 귀한 시간을 내주셔서 함께 예배 드리고 위로해 주신 모든 분들께도 진심으로 감사드립니다.',
    meal: '예배 후 나가실 때, 북창동 순두부 식사권을 받아가 주시기 바랍니다.\n감사합니다.',
    useLogo: true
  };

  function hymnById(no) {
    const k = String(no);
    const h = EXTRA_HYMNS[k] || LIB.find(x => String(x.no) === k);
    return h ? JSON.parse(JSON.stringify(h)) : null;
  }
  function ensureHymns() {
    const arr = get('funeral.hymns');
    if (!Array.isArray(arr)) return;
    arr.forEach((h, i) => {
      if (typeof h === 'string' || typeof h === 'number') {
        arr[i] = hymnById(h) || { no: String(h), title: '', titleEn: '', verses: [] };
      }
      if (!Array.isArray(arr[i].verses)) arr[i].verses = [];
    });
  }
  function setHymn(i, no) {
    const lib = hymnById(no);
    const arr = get('funeral.hymns');
    if (lib) arr[i] = lib;
    else arr[i] = { no: String(no), title: '', titleEn: '', verses: [] };
  }

  /* ── 탭 A 편집기 ────────────────────────── */
  function editorA() {
    ensureHymns();
    const F = get('funeral');
    const bi = !!F.bilingual;
    return `
    ${UI.section('예배 종류', `
      ${UI.grid(2,
        UI.sel('종류', 'funeral.type', ['천국환송', '하관', '추모'], { rerender: true }) +
        UI.f('일시', 'funeral.when', { ph: '2026년 12월 3일(목) 오후 7시' }))}
      ${UI.chk('한영 병기 (하관예배 등)', 'funeral.bilingual', { rerender: true })}
      ${bi ? UI.f('일시 (영문)', 'funeral.whenEn', { ph: 'December 3, 2026, Thursday, at 7:00pm' }) : ''}
    `)}
    ${UI.section('고인', `
      ${UI.grid(2, UI.f('고인 성함·직분', 'funeral.name', { ph: '故 ○○○ 성도' }) + UI.f('성함 (영문)', 'funeral.nameEn', { ph: 'Late Chung Ja Lee' }))}
      ${UI.grid(2, UI.f('생년월일', 'funeral.birth', { ph: '1946년 3월 12일' }) + UI.f('별세일', 'funeral.death', { ph: '2026년 11월 29일' }))}
    `)}
    ${UI.section('일시 · 장소 · 담당', `
      ${UI.grid(2, UI.f('장소', 'funeral.place', { ph: 'Sunnyside Mortuary' }) + UI.f('장소 (영문)', 'funeral.placeEn'))}
      ${UI.f('주소', 'funeral.address')}
      ${UI.grid(2, UI.f('집례', 'funeral.officiant') + UI.f('집례 (영문)', 'funeral.officiantEn'))}
      ${bi ? UI.grid(2, UI.f('사회', 'funeral.social') + UI.f('사회 (영문)', 'funeral.socialEn')) : UI.f('사회', 'funeral.social')}
    `)}
    ${UI.section('순서', UI.rep('funeral.order', F.order, (r, i) => `
      ${UI.grid(2, UI.f('순서 (한글)', `funeral.order.${i}.k`) + UI.f('순서 (영문)', `funeral.order.${i}.en`))}
      ${UI.f('표시 내용 (찬송 장수·본문·설교제목)', `funeral.order.${i}.d`)}
      ${bi ? UI.f('표시 내용 (영문)', `funeral.order.${i}.dEn`) : ''}
      ${UI.grid(2, UI.f('담당 (한글)', `funeral.order.${i}.w`) + UI.f('담당 (영문)', `funeral.order.${i}.wEn`))}
    `, { fresh: { k: '', en: '', d: '', dEn: '', w: '', wEn: '' }, addLabel: '순서 줄 추가', label: (r) => r.k }))}
    ${UI.section('찬송가 가사', F.hymns.map((h, i) => `
      <div class="item" style="margin-bottom:8px">
        <div class="item-head"><span class="item-no">${i + 1}</span>
          <span class="grow">${esc(h.no)}장 ${esc(h.title || '')}</span>
          <span class="item-actions">
            <button type="button" data-act="pickHymn" data-index="${i}" title="찬송가에서 가사 불러오기">↻</button>
          </span>
        </div>
        ${UI.grid(3, UI.f('장', `funeral.hymns.${i}.no`) + UI.f('제목', `funeral.hymns.${i}.title`) + UI.f('영문 제목', `funeral.hymns.${i}.titleEn`))}
        ${UI.rep(`funeral.hymns.${i}.verses`, h.verses, (v, j) => `
          ${UI.f('구분 (1절 / 후렴)', `funeral.hymns.${i}.verses.${j}.v`)}
          ${UI.ta('가사', `funeral.hymns.${i}.verses.${j}.t`, { rows: 3 })}
        `, { fresh: { v: '', t: '' }, addLabel: '절 추가' })}
      </div>`).join(''),
      { aside: '↻ 는 내장 찬송가 가사로 채우기', note: '찬송가 199·305·338·384·428·435장 가사가 내장되어 있습니다.' })}
    ${UI.section('성경말씀 · 약력 · 유가족 · 인사말', `
      ${UI.grid(2, UI.f('본문 (한글)', 'funeral.verseRef') + UI.f('본문 (영문)', 'funeral.verseRefEn'))}
      ${UI.ta('성경말씀 본문', 'funeral.verse', { rows: 3 })}
      ${bi ? UI.ta('성경말씀 본문 (영문)', 'funeral.verseEn', { rows: 3 }) : ''}
      ${UI.ta('고인 약력 (비워두면 뒷표지에 출력되지 않음)', 'funeral.bio', { rows: 4 })}
      ${UI.ta('유가족 (한 줄에 하나씩)', 'funeral.family', { rows: 4 })}
      ${UI.ta('인사말', 'funeral.greeting', { rows: 5 })}
      ${UI.ta('식사 안내', 'funeral.meal', { rows: 3 })}
      ${UI.chk('표지에 교회 로고 넣기', 'funeral.useLogo')}
    `)}`;
  }

  /* ── 미리보기 A ─────────────────────────── */
  function midText(F, r) {
    const W = 65.6, PT = 11, D = window.CPC.dotLeader;
    const list = [r.d, F.bilingual ? r.dEn : ''].filter(v => v && String(v).trim());
    const use = list.length ? list : [''];
    return use.map(v => (D(v, W, PT) + (v ? ' ' + v + ' ' : '') + D(v, W, PT))).join('\n');
  }
  function splitJustify(s) {
    const t = String(s || '').replace(/\s+/g, '');
    if (!t) return '';
    return Array.from(t).map(c => `<span>${esc(c)}</span>`).join('');
  }
  function formatWho(wRaw) {
    const w = String(wRaw || '').trim();
    if (!w) return '';
    const stripped = w.replace(/\s+/g, '');
    if (/^[가-힣]{2,4}$/.test(stripped)) {
      return `<div class="fam-jb">${splitJustify(stripped)}</div>`;
    }
    const words = w.split(/\s+/).filter(Boolean);
    if (words.length >= 2 && words.length <= 3 && stripped.length <= 8) {
      return `<div class="fam-jb">${words.map(x => `<span>${esc(x)}</span>`).join('')}</div>`;
    }
    return `<div class="fun-w-txt">${esc(w)}</div>`;
  }
  function orderTable(F) {
    return `<table class="fun-ord${F.bilingual ? ' bi' : ''}">
      ${F.order.map(r => {
        const dList = [r.d, F.bilingual ? r.dEn : ''].filter(v => v && String(v).trim());
        const midHtml = dList.length
          ? dList.map(v => `<div class="mid-line"><span class="mid-txt">${esc(v)}</span></div>`).join('')
          : `<div class="mid-line no-txt"><span class="mid-txt" aria-hidden="true">&nbsp;</span></div>`;
        return `<tr>
          <td class="k"><div class="fam-jb">${splitJustify(r.k || '')}</div>${F.bilingual && r.en ? '<div class="fun-en-sub">' + esc(r.en) + '</div>' : ''}</td>
          <td class="mid">${midHtml}</td>
          <td class="w">${formatWho(r.w)}${F.bilingual && r.wEn ? '<div class="fun-en-w">' + esc(r.wEn) + '</div>' : ''}</td>
        </tr>`;
      }).join('')}
    </table>`;
  }
  function hymnBlock(h) {
    return `<div class="hymn-blk">
      <div class="hymn-no">${esc(h.no)}장 &nbsp;${esc(h.title || '')}</div>
      <div class="hymn-verses">
      ${(h.verses || []).map(v => {
        const lbl = String(v.v || '').trim();
        const showLbl = lbl ? (lbl.endsWith(':') ? lbl : lbl + ':') : '';
        return `<div class="hymn-v"><div class="v">${esc(showLbl)}</div><div class="t">${nl2br(v.t)}</div></div>`;
      }).join('')}
      </div>
    </div>`;
  }
  function previewA() {
    ensureHymns();
    const F = get('funeral');
    const cov = COVER[F.type] || COVER['천국환송'];
    const life = (F.birth || F.death) ? `(${esc(F.birth || '')} – ${esc(F.death || '')})` : '';
    const hasBio = !!(F.bio && String(F.bio).trim());
    return [
      {
        cls: 'pg-funeral',
        html: `<div class="fun-cols">
          <div class="fun-col">
            <div class="fun-title doc-title">${esc(F.name)} ${F.type === '천국환송' ? '천국환송예배' : F.type === '하관' ? '하관예배' : '1주기 추모예배'}</div>
            ${F.bilingual && F.nameEn ? `<div class="fun-en">${esc(F.type === '하관' ? 'Burial Service of Late ' + F.nameEn : F.nameEn)}</div>` : ''}
            <div class="fun-subline">
              <span>${esc(F.when)}${F.bilingual && F.whenEn ? '<br><span style="font-size:8.5pt">' + esc(F.whenEn) + '</span>' : ''}</span>
              <span>사회: ${esc(F.social || F.officiant)}</span>
            </div>
            ${orderTable(F)}
            <div style="margin-top:4.5mm">
              <div class="fun-sec-head"><span class="t">성경말씀</span><span class="line"></span></div>
              <div class="fun-verse-body">${esc(F.verse || '')}${F.verseRef && !(F.verse || '').includes(F.verseRef) ? ' (' + esc(F.verseRef) + ')' : ''}</div>
              ${F.bilingual && F.verseEn ? `<div class="fun-verse-body" style="margin-top:1.5mm;font-size:8pt">${esc(F.verseEn)}</div>` : ''}
            </div>
          </div>
          <div class="fun-col">
            <div class="hymns-stack">${F.hymns.map(hymnBlock).join('')}</div>
          </div>
        </div>`
      },
      {
        cls: 'pg-funeral',
        html: `<div class="fun-cols">
          <div class="fun-col">
            <div class="fun-back${hasBio ? ' has-bio' : ''}">
              ${hasBio ? `<div class="fun-sec-box"><div class="fun-sec-head"><span class="t">고인의 약력</span><span class="line"></span></div><div class="b">${esc(F.bio)}</div></div>` : ''}
              <div class="fun-sec-box"><div class="fun-sec-head"><span class="t">유가족</span><span class="line"></span></div><div class="b">${esc(F.family || '')}</div></div>
              <div class="fun-sec-box"><div class="fun-sec-head"><span class="t">인사말</span><span class="line"></span></div><div class="b">${esc(F.greeting || '')}</div>
                ${F.meal ? '<div class="b" style="margin-top:2.5mm">' + esc(F.meal) + '</div>' : ''}
              </div>
            </div>
          </div>
          <div class="fun-col">
            <div class="fun-cover">
              <div class="fun-cover-top">
                <div class="nm">${esc(F.name)}</div>
                ${life ? `<div class="life">${life}</div>` : ''}
                <div class="big">${esc(cov.ko)}</div>
                ${F.bilingual ? `<div style="font-size:11pt;letter-spacing:.08em">${esc(cov.en)}</div>` : ''}
              </div>
              <div class="fun-cover-bot">
                <div class="fun-cover-info">
                  <div class="row"><span class="lbl">일 시 :</span><span>${esc(F.when)}${F.bilingual && F.whenEn ? '<br>' + esc(F.whenEn) : ''}</span></div>
                  <div class="row"><span class="lbl">장 소 :</span><span>${esc(F.place || '')}${F.bilingual && F.placeEn ? '<br>' + esc(F.placeEn) : ''}${F.address ? '<br>' + esc(F.address) : ''}</span></div>
                </div>
                ${F.useLogo ? '<img src="' + window.CPC_ASSETS.logo + '" style="width:54mm;margin:1mm 0">' : '<div style="height:6mm"></div>'}
                <div class="pastor">담임목사 박규성 &nbsp; Rev. Kyusong Pak</div>
              </div>
            </div>
          </div>
        </div>`
      }
    ];
  }

  /* ── DOCX A ─────────────────────────────── */
  function docxA() {
    DX.reset();
    ensureHymns();
    const F = get('funeral');
    const cov = COVER[F.type] || COVER['천국환송'];
    const bi = !!F.bilingual;
    const P = [];
    const W = 11.5;
    const D = (t, o) => DX.p(t, Object.assign({ sz: 11 }, o || {}));

    // 1쪽 왼단
    P.push(D(F.name + (F.type === '천국환송' ? ' 천국환송예배' : F.type === '하관' ? ' 하관예배' : ' 1주기 추모예배'),
      { align: 'center', sz: 18, b: true, after: 60 }));
    if (bi && F.nameEn) P.push(D(bi && F.type === '하관' ? 'Burial Service of Late ' + F.nameEn : F.nameEn, { align: 'center', sz: 11, after: 120 }));
    P.push(DX.p([
      DX.runs(F.when + (bi && F.whenEn ? '        ' : ''), { sz: 11 }),
      DX.runs(bi && F.whenEn ? F.whenEn : '', { sz: 11 })
    ], { align: 'center', line: 260, after: 40 }));
    P.push(D('사회: ' + (F.social || F.officiant || ''), { align: 'right', sz: 11, after: 120 }));

    P.push(DX.table(F.order.map(r => ({
      cells: [
        { t: (r.k || '') + (bi && r.en ? '\n' + r.en : ''), sz: bi ? 9.5 : 11, align: 'left' },
        { t: midText(F, r), sz: bi ? 9.5 : 11, align: 'center' },
        { t: (r.w || '') + (bi && r.wEn ? '\n' + r.wEn : ''), sz: bi ? 8.5 : 10, align: 'center' }
      ]
    })), { widths: [2.7, 6.2, 2.6], border: 'none', sz: 11, pad: 30 }));

    P.push(D('성경말씀 ' + (F.verseRef || ''), { before: 200, sz: 9.5, b: true }));
    if (F.verse) P.push(D(F.verse, { sz: 9, line: 260 }));
    if (bi && F.verseEn) P.push(D(F.verseEn, { sz: 8, line: 240 }));
    P.push(DX.colBreak());

    // 1쪽 오른단 — 찬송가
    F.hymns.forEach(h => {
      P.push(D((h.no || '') + '장 ' + (h.title || ''), { align: 'center', sz: 18, b: true, after: 60 }));
      if (h.titleEn) P.push(D(h.titleEn, { align: 'center', sz: 9, after: 120 }));
      (h.verses || []).forEach(v => {
        P.push(DX.table([{ cells: [
          { t: v.v, sz: 10, align: 'left', valign: 'top' },
          { t: v.t, sz: 11, align: 'left', valign: 'top' }
        ] }], { widths: [1.6, 9.9], border: 'none', sz: 11, pad: 20 }));
      });
      P.push(DX.empty({ line: 200 }));
    });
    P.push(DX.pageBreak());

    // 2쪽 왼단 — 약력(있을 때만)·유가족·인사말 (박스 테두리 없이 밑줄 구분)
    if (F.bio && String(F.bio).trim()) {
      P.push(D('고인의 약력 ________________________________________', { sz: 11, b: true, after: 60 }));
      P.push(D(F.bio, { sz: 10, line: 280, after: 180 }));
    } else {
      P.push(DX.empty({ line: 1200 }));
    }
    P.push(D('유가족 __________________________________________', { sz: 11, b: true, after: 60 }));
    P.push(D(F.family || '', { sz: 10, line: 280, after: 200 }));
    P.push(D('인사말 __________________________________________', { sz: 11, b: true, after: 60 }));
    P.push(D((F.greeting || '') + (F.meal ? '\n' + F.meal : ''), { sz: 10, line: 280 }));
    P.push(DX.colBreak());

    // 2쪽 오른단 — 표지
    P.push(DX.empty({ line: 240 }));
    P.push(DX.empty({ line: 240 }));
    P.push(D(F.name, { align: 'center', sz: 18, b: true, after: 40 }));
    if (F.birth || F.death) P.push(D('(' + (F.birth || '            ') + ' – ' + (F.death || '            ') + ')', { align: 'center', sz: 9, after: 200 }));
    P.push(D(cov.ko, { align: 'center', sz: 32, b: true, spacing: 6, before: 160, after: 120 }));
    if (bi) P.push(D(cov.en, { align: 'center', sz: 11, after: 120 }));
    P.push(DX.empty({ line: 1400 }));
    P.push(D('일 시 : ' + F.when, { align: 'left', sz: 11, after: 40 }));
    if (bi && F.whenEn) P.push(D('        ' + F.whenEn, { align: 'left', sz: 10, after: 40 }));
    P.push(D('장 소 : ' + (F.place || '') + (F.address ? '\n        ' + F.address : ''), { align: 'left', sz: 11, after: 120 }));
    if (F.useLogo) {
      P.push(DX.p([DX.img(window.CPC_ASSETS.logo, 5.2, 5.2 / 3.0598)], { align: 'center', before: 120, after: 80 }));
    }
    P.push(D('담임목사 박규성   Rev. Kyusong Pak', { align: 'center', sz: 11 }));

    return DX.build({
      body: P.join(''),
      title: F.name + ' 장례예배 순서지',
      defaultSz: 11,
      sect: { w: 11, h: 8.5, landscape: true, margins: [0.6, 0.6, 0.6, 0.6], cols: 2, space: 0.625 }
    });
  }

  /* ── 편집기 B (1주기 현황표) ──────────────── */
  function parseAnniv(text) {
    if (!text) return null;
    const m = String(text).match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  function statusOf(it) {
    const d = parseAnniv(it.anniv);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (it.done) return { key: 'done', text: '1주기 완료', cls: 'done' };
    if (!d) return { key: 'none', text: '1주기 미기록', cls: 'warn' };
    const diff = Math.round((d - today) / 86400000);
    if (diff >= 0 && diff <= 60) return { key: 'soon', text: '다가오는 1주기 D-' + diff, cls: 'today' };
    if (diff < 0) return { key: 'past', text: '지난 1주기', cls: '' };
    return { key: 'future', text: '예정', cls: '' };
  }
  function filtered() {
    const F = get('funeralList') || [];
    const f = get('funeralFilter') || {};
    return F.filter(it => {
      if (f.year && f.year !== 'all' && String(it.year) !== String(f.year)) return false;
      if (f.only && f.only !== 'all') {
        const s = statusOf(it).key;
        if (f.only === 'soon' && s !== 'soon') return false;
        if (f.only === 'undone' && (it.done || s === 'past')) return false;
      }
      if (f.q) {
        const q = f.q.trim();
        if (q && !(String(it.name) + String(it.family) + String(it.note)).includes(q)) return false;
      }
      return true;
    });
  }
  function editorB() {
    const all = get('funeralList') || [];
    const f = get('funeralFilter') || (set('funeralFilter', { year: 'all', only: 'all', q: '' }), get('funeralFilter'));
    const rows = filtered();
    const years = Array.from(new Set(all.map(x => x.year).filter(Boolean))).sort();
    const sel = get('funeral.selected');
    const selItem = all.find(x => x.id === sel);
    const idx = all.findIndex(x => x.id === sel);
    const doneCount = all.filter(x => x.done).length;
    return `
    ${UI.section('현황 요약', `
      <div class="row" style="gap:6px">
        <span class="chip">전체 ${all.length}명</span>
        <span class="chip done">1주기 완료 ${doneCount}</span>
        <span class="chip warn">미완료 ${all.length - doneCount}</span>
        <span class="chip today">60일 내 ${all.filter(x => statusOf(x).key === 'soon').length}</span>
      </div>
      <div class="filter-row" style="margin-top:10px">
        <select data-path="funeralFilter.year" data-rerender="1">${['all'].concat(years).map(y => `<option value="${y}" ${String(f.year) === String(y) ? 'selected' : ''}>${y === 'all' ? '연도 전체' : y + '년'}</option>`).join('')}</select>
        <select data-path="funeralFilter.only" data-rerender="1">
          <option value="all" ${f.only === 'all' ? 'selected' : ''}>전체 보기</option>
          <option value="soon" ${f.only === 'soon' ? 'selected' : ''}>다가오는 1주기</option>
          <option value="undone" ${f.only === 'undone' ? 'selected' : ''}>미완료만</option>
        </select>
        <input type="text" data-path="funeralFilter.q" data-rerender-typing="1" value="${esc(f.q || '')}" placeholder="고인·가족 검색">
      </div>
      <div class="hint">필터는 입력 즉시 적용됩니다. 행을 누르면 아래에서 수정할 수 있습니다.</div>
    `, { aside: rows.length + '건 표시' })}
    ${selItem ? UI.section('선택한 항목 수정 · ' + (idx + 1) + '번', `
      ${UI.grid(2, UI.f('소천 연도', `funeralList.${idx}.year`) + UI.f('소천일', `funeralList.${idx}.death`))}
      ${UI.f('고인', `funeralList.${idx}.name`)}
      ${UI.ta('가족', `funeralList.${idx}.family`, { rows: 2 })}
      ${UI.grid(2, UI.f('1주기', `funeralList.${idx}.anniv`) + UI.f('비고', `funeralList.${idx}.note`))}
      ${UI.chk('1주기 완료', `funeralList.${idx}.done`)}
      <button class="btn sm" data-act="closeSel">닫기</button>
    `) : ''}
    ${UI.section('명단', `
      <div style="overflow:auto;max-height:none">
      <table class="list-table">
        <thead><tr><th style="width:30px"></th><th>소천일</th><th>고인</th><th class="col-family">가족</th><th>1주기</th><th>상태</th></tr></thead>
        <tbody>
        ${rows.map(it => {
          const s = statusOf(it);
          const i = all.findIndex(x => x.id === it.id);
          return `<tr data-set="funeral.selected" data-value="${it.id}" class="${it.id === sel ? 'on' : ''}" style="cursor:pointer">
            <td><input type="checkbox" data-path="funeralList.${i}.done" ${it.done ? 'checked' : ''} style="width:18px;height:18px"></td>
            <td>${esc(it.year)} ${esc(it.death)}</td>
            <td><b>${esc(it.name)}</b>${it.note ? '<br><span class="hint">' + esc(it.note) + '</span>' : ''}<span class="hint only-mobile">${esc(it.family)}</span></td>
            <td class="col-family" style="font-size:12px">${esc(it.family)}</td>
            <td style="font-size:12px">${esc(it.anniv)}</td>
            <td>${UI.chip(s.text, s.cls)}</td>
          </tr>`;
        }).join('') || '<tr><td colspan="6" class="empty">해당 항목이 없습니다</td></tr>'}
        </tbody>
      </table></div>
      <div style="margin-top:8px">${UI.addBtn('funeralList', { id: '', year: String(new Date().getFullYear()), death: '', name: '고. ', family: '', anniv: '', note: '', done: false }, '명단에 추가')}</div>
    `)}
    ${UI.section('내보내기', `
      <div class="row">
        <button class="btn" data-act="csv">CSV 내려받기</button>
        <button class="btn" data-act="xlsx">XLSX 내려받기</button>
        <button class="btn" data-act="pdfList">PDF (표)</button>
      </div>
      <div class="hint" style="margin-top:6px">엑셀·구글시트에서 바로 열리는 형식입니다.</div>
    `)}`;
  }

  function previewB() {
    const rows = filtered();
    const all = get('funeralList') || [];
    const f = get('funeralFilter') || {};
    const label = (f.year && f.year !== 'all' ? f.year + '년 ' : '') + (f.only === 'soon' ? '다가오는 1주기 ' : f.only === 'undone' ? '미완료 ' : '') + '장례 1주기 현황';
    const chunk = 22;
    const pages = [];
    for (let i = 0; i < Math.max(1, Math.ceil(rows.length / chunk)); i++) {
      const part = rows.slice(i * chunk, (i + 1) * chunk);
      pages.push({
        cls: 'pg-portrait',
        html: `<div class="sg-h" style="font-size:18pt">${esc(label)}</div>
          <div class="hint" style="text-align:center;margin-bottom:4mm">세리토스장로교회 · ${rows.length}명 · 출력일 ${new Date().toLocaleDateString('ko-KR')}</div>
          <table class="sg-table" style="font-size:9pt">
            <thead><tr><th style="width:8%">연도</th><th style="width:16%">소천일</th><th style="width:24%">고인</th><th style="width:26%">가족</th><th style="width:18%">1주기</th><th style="width:8%">완료</th></tr></thead>
            <tbody>
            ${part.map(it => `<tr>
              <td>${esc(it.year)}</td><td>${esc(it.death)}</td><td class="l">${esc(it.name)}</td>
              <td class="l" style="font-size:8.5pt">${esc(it.family)}</td>
              <td style="font-size:8.5pt">${esc(it.anniv)}</td>
              <td>${it.done ? '✔' : ''}</td></tr>`).join('')}
            </tbody>
          </table>`
      });
    }
    return pages;
  }

  function docxB() {
    DX.reset();
    const rows = filtered();
    const body = [
      DX.p('장례 1주기 현황', { align: 'center', sz: 18, b: true, after: 200 }),
      DX.table([{ header: true, cells: ['연도', '소천일', '고인', '가족', '1주기', '완료'].map(t => ({ t, sz: 9, b: true, align: 'center', shd: 'EFEFEF' })) }]
        .concat(rows.map(it => ({ cells: [
          { t: it.year, sz: 9, align: 'center' }, { t: it.death, sz: 9, align: 'center' },
          { t: it.name, sz: 9 }, { t: it.family, sz: 8.5 }, { t: it.anniv, sz: 8.5, align: 'center' }, { t: it.done ? '✔' : '', sz: 9, align: 'center' }
        ] }))), { widths: [1.6, 3.2, 4.6, 5.4, 3.8, 1.2], border: 'single', sz: 9, pad: 30 })
    ].join('');
    return DX.build({ body, title: '장례 1주기 현황', defaultSz: 9, sect: { w: 8.5, h: 11, margins: [0.6, 0.6, 0.6, 0.6] } });
  }

  function exportCSV() {
    const rows = filtered();
    const head = ['연도', '소천일', '고인', '가족', '1주기', '비고', '완료'];
    const esc2 = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const csv = '\uFEFF' + [head].concat(rows.map(r => [r.year, r.death, r.name, r.family, r.anniv, r.note, r.done ? 'O' : '']))
      .map(r => r.map(esc2).join(',')).join('\r\n');
    window.CPC.download(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'CPC_장례1주기현황.csv');
    window.CPC.toast('CSV를 저장했습니다', 'ok');
  }

  window.CPC.register({
    id: 'funeral', icon: '🕊️', name: '장례·추모', pageCls: 'pg-funeral',
    tabs: [{ id: 'a', label: '순서지 작성' }, { id: 'b', label: '1주기 현황표' }],
    hint: '고인 정보와 순서만 고치면 2쪽 가로 2단 순서지가 완성됩니다.',
    previewTitle(sub) { return sub.id === 'b' ? '1주기 현황표' : '장례 순서지'; },
    editor(sub) { return sub.id === 'b' ? editorB() : editorA(); },
    preview(sub) { return sub.id === 'b' ? previewB() : previewA(); },
    pdfName(sub) {
      if (sub.id === 'b') return 'CPC_장례1주기현황';
      const F = get('funeral');
      return (F.name || '장례').replace(/ /g, '') + '_' + (F.type === '천국환송' ? '천국환송예배' : F.type === '하관' ? '하관예배' : '1주기추모예배');
    },
    docxName(sub) { return this.pdfName(sub); },
    docx(sub) { return sub.id === 'b' ? docxB() : docxA(); },
    toolbar(sub) {
      if (sub.id !== 'b') return `<button class="btn accent sm" data-act="applyRealSample">실제 순서지 채우기</button>
        <span class="hint">찬송가 ‘↻’로 199·305·338·384·428·435장 가사를 채울 수 있습니다.</span>`;
      return `<button class="btn accent sm" data-act="csv">CSV</button>
        <button class="btn accent sm" data-act="xlsx">XLSX</button>
        <span class="hint">현재 필터 기준으로 내보냅니다.</span>`;
    },
    action(act, btn) {
      if (act === 'applyRealSample') {
        if (window.confirm('현재 입력된 순서지를 실제 천국환송예배 순서지 양식(故 김창수 집사 예시)으로 채울까요?')) {
          set('funeral', JSON.parse(JSON.stringify(REAL_SAMPLE)));
          ensureHymns();
          window.CPC.toast('실제 순서지 양식으로 채웠습니다', 'ok');
          return true;
        }
        return false;
      }
      if (act === 'pickHymn') {
        const i = parseInt(btn.dataset.index, 10);
        const no = window.prompt('찬송가 장수를 입력하세요 (199 / 305 / 338 / 384 / 428 / 435)', get(`funeral.hymns.${i}.no`) || '');
        if (no) { setHymn(i, String(no).replace(/[^0-9]/g, '')); window.CPC.toast('가사를 채웠습니다', 'ok'); }
        return true;
      }
      if (act === 'closeSel') { set('funeral.selected', ''); return true; }
      if (act === 'csv') { exportCSV(); return true; }
      if (act === 'xlsx') {
        const rows = filtered();
        const head = ['연도', '소천일', '고인', '가족', '1주기', '비고', '완료'];
        const data = [head].concat(rows.map(r => [r.year, r.death, r.name, r.family, r.anniv, r.note, r.done ? 'O' : '']));
        window.CPC.xlsx([{ name: '장례1주기', rows: data }], 'CPC_장례1주기현황.xlsx');
        return true;
      }
      if (act === 'pdfList') { window.CPC.toast('PDF는 오른쪽 미리보기에서 저장하세요'); return true; }
      return false;
    }
  });
})();
