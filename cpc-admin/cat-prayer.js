/* cat-prayer.js — 🙏 기도제목 카드 (연도별 2×2 4분할 카드 · Letter 가로 1장)
   원본 양식: 「2027 기도제목.pdf」 — 둥근 검정 테두리 카드 4장,
   제목({연도} 기도제목) · ■ 이름(Name) · 번호 1·2·3 두 줄씩 · 연한 회색 CPC 십자가 워터마크 · 모서리 재단선.
   연도를 바꾸면 네 장의 제목이 함께 바뀌고 이 기기(localStorage)에 자동 저장됩니다. */
(function () {
  const { esc, get, set } = window.CPC;
  const UI = window.UI;

  const DEF_YEAR = '2027';
  const DEF_SUFFIX = '기도제목';

  /* 지면 배치 — Letter 가로 279.4 × 215.9mm, 원본 PDF 와 같은 위치(mm) */
  const CW = 126.51, CH = 79.17;          /* 카드 한 장 */
  const COLX = [7.30, 147.43];            /* 왼쪽 · 오른쪽 단 */
  const ROWY = [13.94, 112.30];           /* 위 · 아래 줄 */
  const CARDS = [
    { l: COLX[0], t: ROWY[0] }, { l: COLX[1], t: ROWY[0] },
    { l: COLX[0], t: ROWY[1] }, { l: COLX[1], t: ROWY[1] }
  ];
  const MM2PT = 72 / 25.4;

  /* 연한 회색 CPC 십자가 워터마크 — 원본 PDF 의 벡터 좌표(카드 기준 pt)를 그대로 옮김 */
  const WM_CROSS = 'M 192.4 75.5 C 207.2 80.3 218.2 93.0 220.9 108.3 L 192.4 108.3 L 192.4 75.5 Z ' +
    'M 187.6 63.8 C 185.7 63.6 183.8 63.4 181.8 63.3 L 181.8 71.3 L 181.8 73.6 L 181.8 108.3 ' +
    'L 161.7 108.3 L 161.7 118.8 L 181.8 118.8 L 181.8 187.7 L 192.4 187.7 L 192.4 118.8 ' +
    'L 221.4 118.8 L 226.5 118.8 L 231.7 118.8 C 231.8 117.7 231.9 116.6 231.9 115.4 ' +
    'C 231.9 89.9 212.8 67.7 187.6 63.8 Z';
  const WM_ARC = 'M 137.8 115.4 C 137.8 93.2 155.2 75.0 177.1 73.6 L 177.1 63.3 ' +
    'C 149.6 64.6 127.5 87.5 127.5 115.4 C 127.5 131.0 134.4 145.6 146.4 155.6 L 152.9 147.7 ' +
    'C 143.3 139.7 137.8 127.9 137.8 115.4 Z';
  const WM_SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="127.5 63.3 119.4 124.4" width="119.4pt" height="124.4pt">' +
      '<path fill="#efeff0" fill-rule="evenodd" d="' + WM_CROSS + '"/>' +
      '<path fill="#efeff0" d="' + WM_ARC + '"/>' +
      '<g fill="#efeff0" font-family="Arial, Helvetica, sans-serif">' +
        '<text x="196.5" y="142.8" font-size="21" font-weight="700" textLength="36.4" lengthAdjust="spacingAndGlyphs">CPC</text>' +
        '<text x="198.6" y="155.3" font-size="9.8" textLength="29.7" lengthAdjust="spacingAndGlyphs">Cerritos</text>' +
        '<text x="198.9" y="165.1" font-size="9.8" textLength="48" lengthAdjust="spacingAndGlyphs">Presbyterian</text>' +
        '<text x="198.6" y="175.1" font-size="9.8" textLength="26.2" lengthAdjust="spacingAndGlyphs">Church</text>' +
      '</g>' +
    '</svg>';
  /* 워터마크는 <img src="data:image/svg+xml,…"> 로 둔다 — html2canvas(인앱 PDF 저장)가
     인라인 <svg> 를 그리지 못하지만 SVG/data URL 그림은 그대로 그리기 때문이다. */
  const WM_IMG = '<img class="pc-wm" alt="" contenteditable="false" draggable="false" ' +
    'src="data:image/svg+xml;charset=utf-8,' + encodeURIComponent(WM_SVG) + '">';

  function pdata() {
    let p = get('prayer');
    if (!p || typeof p !== 'object' || Array.isArray(p)) { p = {}; set('prayer', p); }
    if (p.year == null || p.year === '') p.year = DEF_YEAR;
    if (p.suffix == null) p.suffix = DEF_SUFFIX;
    if (p.watermark == null) p.watermark = true;
    if (p.crop == null) p.crop = true;
    return p;
  }
  function title() {
    const p = pdata();
    return (String(p.year == null ? '' : p.year).trim() + ' ' + String(p.suffix == null ? '' : p.suffix).trim()).trim();
  }

  /* ── 모서리 재단선 (crop marks) ─────────────── */
  function cropMarks() {
    const len = 4.2, gap = 2.0, th = 0.45;   /* pt */
    let out = '';
    const put = (x, y, w, h) => {
      out += `<span class="pc-mark" contenteditable="false" style="left:${x.toFixed(2)}pt;top:${y.toFixed(2)}pt;width:${w.toFixed(2)}pt;height:${h.toFixed(2)}pt"></span>`;
    };
    CARDS.forEach(c => {
      const L = c.l * MM2PT, T = c.t * MM2PT;
      const R = (c.l + CW) * MM2PT, B = (c.t + CH) * MM2PT;
      [[L, T, -1, -1], [R, T, 1, -1], [L, B, -1, 1], [R, B, 1, 1]].forEach(cor => {
        const x = cor[0], y = cor[1], sx = cor[2], sy = cor[3];
        put(sx > 0 ? x + gap : x - gap - len, y - th / 2, len, th);   /* 가로 눈금 */
        put(x - th / 2, sy > 0 ? y + gap : y - gap - len, th, len);   /* 세로 눈금 */
      });
    });
    return out;
  }

  /* ── 카드 한 장 ─────────────────────────────── */
  function cardHtml(t, opt) {
    const wm = opt.watermark === false ? '' : WM_IMG;
    return `<div class="pc-card" style="left:${opt.l}mm;top:${opt.t}mm">${wm}` +
      `<div class="pc-title">${esc(t)}</div>` +
      `<div class="pc-name"><i class="pc-sq"></i><span class="pc-nm">이름(Name)</span><i class="pc-nl"></i></div>` +
      `<span class="pc-num" style="top:79.8pt">1</span>` +
      `<i class="pc-ln" style="top:90.0pt"></i>` +
      `<i class="pc-ln" style="top:112.8pt"></i>` +
      `<span class="pc-num" style="top:130.3pt">2</span>` +
      `<i class="pc-ln" style="top:139.9pt"></i>` +
      `<i class="pc-ln" style="top:162.7pt"></i>` +
      `<span class="pc-num" style="top:177.1pt">3</span>` +
      `<i class="pc-ln" style="top:187.2pt"></i>` +
      `<i class="pc-ln" style="top:210.0pt"></i>` +
      `</div>`;
  }

  function preview() {
    const p = pdata();
    const t = title();
    const marks = p.crop === false ? '' : cropMarks();
    const cards = CARDS.map(c => cardHtml(t, { l: c.l, t: c.t, watermark: p.watermark !== false })).join('');
    return [{
      cls: 'pg-prayer', w: 279.4, h: 215.9,
      html: `<div class="pc-sheet">${marks}${cards}</div>`
    }];
  }

  /* ── 편집 패널 ──────────────────────────────── */
  function editor() {
    const p = pdata();
    const t = title();
    return `
    ${UI.section('연도 · 제목', `
      <div class="pc-yr">
        <button type="button" class="btn sm pc-yr-btn" data-act="yearMinus" aria-label="1년 전" title="1년 전">−</button>
        <input class="pc-yr-in" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off"
          data-path="prayer.year" value="${esc(p.year)}" placeholder="2027" aria-label="연도">
        <button type="button" class="btn sm pc-yr-btn" data-act="yearPlus" aria-label="1년 후" title="1년 후">＋</button>
        <span class="pc-yr-unit">년</span>
      </div>
      <div style="height:10px"></div>
      ${UI.f('제목 접미사', 'prayer.suffix', { ph: '기도제목' })}
      <div class="row" style="margin:-2px 0 8px">
        <button type="button" class="btn sm" data-act="suffixSet" data-v="기도제목">기도제목</button>
        <button type="button" class="btn sm" data-act="suffixSet" data-v="새해 기도제목">새해 기도제목</button>
      </div>
      <div class="note">지면 제목: <b>${esc(t)}</b> — 네 장의 카드가 모두 이 제목으로 바뀝니다.</div>
      <div class="hint" style="margin-top:6px">연도는 숫자 칸에 직접 치거나 −/＋로 1년씩 옮깁니다. 바꾼 내용은 이 기기에 자동 저장되어 내년에도 그대로 이어 씁니다.</div>
    `, { aside: esc(p.year) + '년' })}
    ${UI.section('카드 모양', `
      ${UI.grid(2, UI.chk('CPC 십자가 워터마크', 'prayer.watermark') + UI.chk('모서리 재단선 표시', 'prayer.crop'))}
      <div class="hint" style="margin-top:8px">카드 한 장 = 제목 · <b>■ 이름(Name)</b> · 번호 1·2·3(두 줄씩) · 연한 회색 CPC 십자가. 미리보기 지면을 눌러 글자를 그 자리에서 고칠 수도 있습니다.</div>
    `)}
    <div class="note" style="margin-top:10px">인쇄는 <b>Letter(11 × 8.5in) 가로 · 배율 100% · 여백 없음</b>으로 하시면 됩니다. 위 <b>🖨 인쇄 / PDF 저장</b>을 누르면 편집 화면은 숨고 카드 한 장(4분할)만 나옵니다.</div>`;
  }

  function afterEditor(sub, box) {
    const y = box && box.querySelector ? box.querySelector('input[data-path="prayer.year"]') : null;
    if (!y) return;
    y.addEventListener('input', function () {
      const v = y.value.replace(/[^0-9]/g, '').slice(0, 4);
      if (v !== y.value) y.value = v;
    });
  }

  /* ── 등록 ───────────────────────────────────── */
  window.CPC.register({
    id: 'prayer', icon: '🙏', name: '기도제목 카드', pageCls: 'pg-prayer',
    hint: '연도를 바꾸면 네 장의 기도제목 카드가 바로 바뀝니다. Letter 가로 1장에 2×2 네 장.',
    previewTitle: () => title(),
    pdfName: () => title() || '기도제목 카드',
    editor, afterEditor, preview,
    toolbar() {
      return `<button class="btn accent sm" data-act="print">🖨 인쇄 / PDF 저장</button>
        <button class="btn sm" data-act="pdf">⬇ PDF 파일로 저장</button>
        <span class="hint">Letter 가로 1장 · 2×2 4분할 카드</span>`;
    },
    action(act, btn) {
      const p = pdata();
      const d = (btn && btn.dataset) || {};
      if (act === 'yearMinus' || act === 'yearPlus') {
        let y = parseInt(String(p.year == null ? '' : p.year).replace(/[^0-9]/g, ''), 10);
        if (!isFinite(y) || !y) y = parseInt(DEF_YEAR, 10);
        y += (act === 'yearPlus' ? 1 : -1);
        if (y < 1900) y = 1900;
        if (y > 2999) y = 2999;
        set('prayer.year', String(y));
        return true;
      }
      if (act === 'suffixSet') { set('prayer.suffix', d.v || DEF_SUFFIX); return true; }
      return false;
    }
  });
})();
