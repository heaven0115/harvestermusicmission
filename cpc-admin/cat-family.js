/* cat-family.js — 🏠 가정예배 순서지 */
(function () {
  const { esc, nl2br, lines, get, set } = window.CPC;
  const UI = window.UI;

  const REAL_FAMILY_SAMPLE = {
    week: 'Nov 22 – 28, 2026',
    title: '가정예배순서지',
    verse: '하나님은 영이시니 예배하는 자가 영과 진리로 예배할지니라(요 4:24)',
    intro: '온 가족이 함께 모여 거룩하게 예배를 드립니다. 단정한 복장으로 예배를 드립니다.\n성경, 찬송을 지참하여 예배 5분전 예배 준비를 완료하고, 기도합니다.\n올바른 자세로 모든 순서에 정성을 다해 참여합니다.',
    order: [
      { k: '찬송', w: '다 같이' },
      { k: '기도', w: '가족 중 대표' },
      { k: '말씀나눔', w: '매일성경 본문' },
      { k: '통성기도', w: '다 같이' },
      { k: '주기도문', w: '다 같이' }
    ],
    days: [
      { d: '22일(주일)', b: '시 22:22-31', h: '507장' },
      { d: '23일(월)', b: '시 23:1-6', h: '570장' },
      { d: '24일(화)', b: '시 24:1-10', h: '102장' },
      { d: '25일(수)', b: '시 25:1-22', h: '375장' },
      { d: '26일(목)', b: '사 40:1-11', h: '484장' },
      { d: '27일(금)', b: '사 40:12-31', h: '354장' },
      { d: '28일(토)', b: '사 41:1-20', h: '68장' }
    ],
    howto: '예배시작은 정해진 찬송이나 가족이 원하시는 찬송을 부르시면서 시작하시면 됩니다.\n기도는 가족이 돌아가면서 대표기도합니다.\n말씀나눔은 매일성경 본문을 읽고 주신 은혜를 나눕니다.\n나눔이 끝나면 공동기도 제목과 가족기도 제목을 나누고 통성기도 후 가족 중 한 사람이 마무리 기도합니다.\n주기도문으로 예배를 마치시면 됩니다.',
    prayers: 'CPC 와 모든 성도들의 건강과 안전 그리고 영적으로 충전될 수 있도록\n담임목사님의 영육간의 강건함과 성령충만을 위해서\n현장 예배와 온라인 예배를 위하여\n교회가 후원하고 있는 선교지와 선교사님, 멕시코 신학교를 위하여'
  };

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

  function splitJustify(s) {
    const t = String(s || '').replace(/\s+/g, '');
    if (!t) return '';
    return Array.from(t).map(c => `<span>${esc(c)}</span>`).join('');
  }

  /* 담당 칸(오른쪽) 글자 배치
     · 한 단어(“가족 중 대표” → 가 족 중 대 표, “다 같이”)는 글자 전체를 칸 폭에 고르게 편다.
     · 두 단어 이상(예: “매일성경 본문”)은 단어마다 글자를 고르게 펴고, 단어 사이는
       글자 수에 비례한 폭(4글자 : 2글자 = 2 : 1)과 좁은 틈(.9em)으로 나눠
       오리지날 순서지처럼 ‘매 일 성 경’이 ‘가 족 중’ 아래, ‘본 문’이 ‘대 표’ 아래에 놓인다. */
  function orderValue(wRaw) {
    const words = String(wRaw || '').trim().split(/\s+/).filter(Boolean);
    const chars = words.join('').length;
    if (words.length > 1 && chars > 5) {
      return `<div class="fam-jb-words" data-jb="words">${words.map(w => {
        const n = Array.from(w).length;
        return `<span class="jbw" data-jb="chars" style="flex:${Math.max(1, n)} 1 0">${splitJustify(w)}</span>`;
      }).join('')}</div>`;
    }
    return `<div class="fam-jb" data-jb="chars">${splitJustify(wRaw)}</div>`;
  }

  function preview() {
    const F = get('family');
    const days = F.days || [];
    return [{
      cls: 'pg-family',
      html: `<div class="fam-sheet">
        <div class="fam-head">
          <img src="${window.CPC_ASSETS.family}" alt="">
          <div class="fam-wk">${esc(F.week)}</div>
          <div class="fam-title">${esc(F.title)}</div>
          <div class="fam-verse">${esc(F.verse)}</div>
        </div>
        <div class="fam-intro-wrap">
          ${lines(F.intro).map(t => `<div class="fam-intro">${esc(t)}</div>`).join('')}
        </div>
        <div class="fam-ord-wrap">
          <table class="fam-ord-clean">
            ${(F.order || []).map(r => {
              return `<tr>
                <td class="k"><div class="fam-jb" data-jb="chars">${splitJustify(r.k)}</div></td>
                <td class="dots"><div class="dots-line"></div></td>
                <td class="w">${orderValue(r.w)}</td>
              </tr>`;
            }).join('')}
          </table>
        </div>
        <div class="fam-sec-h">❖ &nbsp;매일성경 본문</div>
        <table class="fam-bible-tbl">
          <thead>
            <tr>
              <th class="lbl"><div class="fam-jb" data-jb="chars">${splitJustify('요일')}</div></th>
              ${days.map(d => `<th>${esc(d.d)}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="lbl"><div class="fam-jb" data-jb="chars">${splitJustify('성경')}</div></td>
              ${days.map(d => `<td>${esc(d.b)}</td>`).join('')}
            </tr>
            <tr>
              <td class="lbl"><div class="fam-jb" data-jb="chars">${splitJustify('찬송')}</div></td>
              ${days.map(d => `<td>${esc(d.h)}</td>`).join('')}
            </tr>
          </tbody>
        </table>
        <div class="fam-howto-sec">
          <div class="fam-sec-h">❖ &nbsp;예배 진행 방법</div>
          <ul class="fam-bul-sq">
            ${lines(F.howto).map(t => `<li>${esc(t)}</li>`).join('')}
          </ul>
        </div>
        <div class="fam-divider"></div>
        <div class="fam-prayer-sec">
          <div class="fam-sec-h">❖ &nbsp;공동기도 제목</div>
          <ul class="fam-bul-sq">
            ${lines(F.prayers).map(t => `<li>${esc(t)}</li>`).join('')}
          </ul>
        </div>
        <div class="fam-logo-row">
          <img src="${window.CPC_ASSETS.logo}" alt="세리토스장로교회">
        </div>
      </div>`
    }];
  }

  function docx() {
    DX.reset();
    const F = get('family');
    const days = F.days || [];
    const P = [];
    P.push(DX.p(F.week, { align: 'center', sz: 11.5, after: 40 }));
    P.push(DX.p(F.title, { align: 'center', sz: 22, b: true, spacing: 6, after: 60 }));
    P.push(DX.p(F.verse, { align: 'center', sz: 10, b: true, after: 180 }));
    lines(F.intro).forEach(t => P.push(DX.p(t, { align: 'left', sz: 9, indent: 400, line: 260 })));
    P.push(DX.empty({ line: 200 }));
    P.push(DX.table(F.order.map(r => ({
      cells: [{ t: r.k, sz: 10.5, align: 'left' }, { t: '…'.repeat(28), sz: 8, align: 'center', color: '444444' }, { t: r.w, sz: 10.5, align: 'right' }]
    })), { widths: [3.6, 8.2, 4.0], border: 'none', sz: 10.5, pad: 40 }));
    P.push(DX.p('❖ 매일성경 본문', { align: 'left', sz: 10, b: true, before: 200, after: 60 }));
    P.push(DX.table([
      { header: true, cells: ['요일'].concat(days.map(d => d.d)).map((t) => ({ t, sz: 9, b: true, align: 'center', shd: 'E5E5E5' })) },
      { cells: ['성경'].concat(days.map(d => d.b)).map((t, i) => ({ t, sz: 9, b: i === 0, align: 'center' })) },
      { cells: ['찬송'].concat(days.map(d => d.h)).map((t, i) => ({ t, sz: 9, b: i === 0, align: 'center' })) }
    ], { widths: [1.8].concat(days.map(() => 2.46)), border: 'single', borderSz: 4, sz: 9, pad: 60 }));
    P.push(DX.p('❖ 예배 진행 방법', { align: 'left', sz: 10, b: true, before: 200, after: 60 }));
    lines(F.howto).forEach(t => P.push(DX.p('▪ ' + t, { sz: 9, indent: 200, line: 260 })));
    P.push(DX.p('❖ 공동기도 제목', { align: 'left', sz: 10, b: true, before: 220, after: 60 }));
    lines(F.prayers).forEach(t => P.push(DX.p('▪ ' + t, { sz: 9, indent: 200, line: 260 })));
    P.push(DX.p([DX.img(window.CPC_ASSETS.logo, 3.4, 3.4 / 3.0598)], { align: 'right', before: 240 }));
    return DX.build({
      body: P.join(''), title: '가정예배순서지', defaultSz: 9.5,
      sect: { w: 8.5, h: 11, landscape: false, margins: [0.5, 0.5, 0.35, 0.5] }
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
    toolbar() {
      return `<button class="btn accent sm" data-act="applyRealFamily">오리지날 양식 채우기</button>
        <span class="hint">7일 본문과 찬송만 바꾸면 한 장이 완성됩니다.</span>`;
    },
    action(act) {
      if (act === 'applyRealFamily') {
        if (window.confirm('현재 가정예배 순서지를 오리지날 순서지 양식(Nov 22–28 예시)으로 채울까요?')) {
          set('family', JSON.parse(JSON.stringify(REAL_FAMILY_SAMPLE)));
          window.CPC.toast('오리지날 순서지 양식으로 채웠습니다', 'ok');
          return true;
        }
        return false;
      }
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
