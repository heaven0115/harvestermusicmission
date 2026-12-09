/* =========================================================
   하베스터 주보·홈페이지 스튜디오
   site.js · 교회 홈페이지 문서 생성기 (v20261209k · 글꼴·크기·두께)
   ---------------------------------------------------------
   빌더 미리보기 · 라이브 뷰 · 단독 index.html 내보내기가
   모두 이 한 함수(HM_SITE.doc)로 같은 홈페이지를 그립니다.
   ========================================================= */
(function () {
  'use strict';

  var DAY = ['일', '월', '화', '수', '목', '금', '토'];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function pad(n) { return n < 10 ? '0' + n : String(n); }

  function fmtDate(iso, style) {
    if (!iso) return '';
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(iso));
    if (!m) return String(iso);
    var y = +m[1], mo = +m[2], d = +m[3];
    var wd = DAY[new Date(y, mo - 1, d).getDay()] || '';
    if (style === 'full') return y + '. ' + pad(mo) + '. ' + pad(d) + ' (' + wd + ')';
    if (style === 'short') return pad(mo) + '월 ' + pad(d) + '일 (' + wd + ')';
    return y + '-' + pad(mo) + '-' + pad(d);
  }

  function ytId(url) {
    if (!url) return '';
    var m = /(?:[?&]v=|\/shorts\/|\/embed\/|\/live\/|youtu\.be\/)([A-Za-z0-9_-]{11})/.exec(url);
    return m ? m[1] : '';
  }

  function isChannel(url) {
    return /youtube\.com\/(@|channel\/|c\/|user\/)/.test(url || '');
  }

  /* 색상 밝게/어둡게 */
  function mix(hex, to, amt) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return hex || '#C85A17';
    var n = parseInt(m[1], 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    var t = parseInt(String(to).replace('#', ''), 16);
    var tr = (t >> 16) & 255, tg = (t >> 8) & 255, tb = t & 255;
    function j(a, c) { return Math.round(a + (c - a) * amt); }
    return '#' + [j(r, tr), j(g, tg), j(b, tb)].map(function (v) {
      return pad(v.toString(16));
    }).join('');
  }

  /* 교회명에서 로고 글자를 자동으로 (한글 3자 / 영문 머리글자) */
  function autoInitial(name) {
    var n = String(name || '').trim();
    if (!n) return '†';
    var ko = n.replace(/[^가-힣]/g, '');
    if (ko) {
      var short = ko.replace(/(교회|성결교회|감리교회|침례교회|장로교회)$/, function (m) {
        return m === '교회' ? '' : '';
      });
      return (short || ko).slice(0, 3);
    }
    var en = n.replace(/[^A-Za-z\s]/g, '').split(/\s+/).filter(Boolean);
    if (en.length > 1) return en.map(function (w) { return w.charAt(0); }).join('').slice(0, 4).toUpperCase();
    return (en[0] || n).slice(0, 3).toUpperCase();
  }

  /* '박규성 담임목사 · 유효석 부목사' → '박규성 목사' */
  function pastorShort(pastors) {
    var first = String(pastors || '').split(/[·,\/]/)[0].trim();
    if (!first) return '';
    var m = /^([가-힣]{2,4})/.exec(first);
    if (m) return m[1] + ' 목사';
    return first.replace(/\s*(담임|부|원로|협동|교육)?\s*목사$/, ' 목사');
  }

  /* 일정 항목의 '시간 · 장소' (구버전 note 값도 읽음) */
  function schedMeta(s) {
    if (!s) return '';
    var parts = [s.time, s.place].filter(Boolean);
    if (parts.length) return parts.join(' · ');
    return String(s.note || '').trim();
  }

  function paras(text) {
    return String(text || '').split(/\n{2,}/).filter(Boolean).map(function (p) {
      return '<p>' + esc(p).replace(/\n/g, '<br>') + '</p>';
    }).join('');
  }

  /* ── 글꼴 목록 · 실제 로드가 확인된 웹폰트만 (2026-12-09 검증) ──── */
  var FB_GOTHIC = "-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Noto Sans KR','Malgun Gothic',system-ui,sans-serif";
  var FB_SERIF = "'Noto Serif KR','Apple SD Gothic Neo','Nanum Myeongjo',serif";

  var FONTS = [
    {
      id: 'daum', name: '다음체', cat: '고딕', note: '부드러운 곡선 · 친근한 제목과 본문',
      ff: 'Daum',
      family: "'Daum'," + FB_GOTHIC,
      faces: [
        { weight: '400', urls: ['https://cdn.jsdelivr.net/korean-webfonts/1/corps/daum/Daum/Daum-Regular.woff2', 'https://cdn.jsdelivr.net/korean-webfonts/1/corps/daum/Daum/Daum-Regular.woff'] },
        { weight: '600 900', urls: ['https://cdn.jsdelivr.net/korean-webfonts/1/corps/daum/Daum/Daum-SemiBold.woff2', 'https://cdn.jsdelivr.net/korean-webfonts/1/corps/daum/Daum/Daum-SemiBold.woff'] }
      ]
    },
    {
      id: 'pretendard', name: '프리텐다드', cat: '고딕', note: '가장 깔끔한 현대 고딕 · 본문 추천',
      family: "'Pretendard Variable',Pretendard," + FB_GOTHIC,
      href: 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css'
    },
    {
      id: 'suit', name: 'SUIT', cat: '고딕', note: '세련되고 단정한 현대 고딕',
      family: "'SUIT Variable',SUIT," + FB_GOTHIC,
      href: 'https://cdn.jsdelivr.net/gh/sunn-us/SUIT/fonts/variable/woff2/SUIT-Variable.css'
    },
    {
      id: 'wanted', name: '원티드 산스', cat: '고딕', note: '힘 있는 제목 · 현대적 감각',
      family: "'Wanted Sans Variable','Wanted Sans'," + FB_GOTHIC,
      href: 'https://cdn.jsdelivr.net/gh/wanteddev/wanted-sans@v1.0.1/packages/wanted-sans/fonts/webfonts/variable/split/WantedSansVariable.min.css'
    },
    {
      id: 'spoqa', name: '스포카 한 산스 네오', cat: '고딕', note: '균형 잡힌 UI 고딕 · 낮은 곳까지 또렷',
      family: "'Spoqa Han Sans Neo'," + FB_GOTHIC,
      href: 'https://cdn.jsdelivr.net/gh/spoqa/spoqa-han-sans@latest/css/SpoqaHanSansNeo.css'
    },
    {
      id: 'ibm', name: 'IBM Plex Sans KR', cat: '고딕', note: '지적이고 단정한 현대 고딕',
      family: "'IBM Plex Sans KR'," + FB_GOTHIC,
      href: 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+KR:wght@300;400;500;600;700&display=swap'
    },
    {
      id: 'gmarket', name: 'G마켓 산스', cat: '고딕', note: '굵고 힘 있는 제목용',
      ff: 'Gmarket Sans',
      family: "'Gmarket Sans'," + FB_GOTHIC,
      faces: [
        { weight: '300', urls: ['https://cdn.jsdelivr.net/gh/projectnoonnu/noonfonts_2001@1.1/GmarketSansLight.woff'] },
        { weight: '500', urls: ['https://cdn.jsdelivr.net/gh/projectnoonnu/noonfonts_2001@1.1/GmarketSansMedium.woff'] },
        { weight: '700 900', urls: ['https://cdn.jsdelivr.net/gh/projectnoonnu/noonfonts_2001@1.1/GmarketSansBold.woff'] }
      ]
    },
    {
      id: 'notosans', name: '본고딕 (Noto Sans KR)', cat: '고딕', note: '어디서나 익숙한 기본 고딕',
      family: "'Noto Sans KR'," + FB_GOTHIC,
      href: 'https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@300;400;500;600;700&display=swap'
    },
    {
      id: 'notoserif', name: '본명조 (Noto Serif KR)', cat: '명조', note: '격식 있는 명조 · 제목 추천',
      family: "'Noto Serif KR',Pretendard," + FB_SERIF,
      href: 'https://fonts.googleapis.com/css2?family=Noto+Serif+KR:wght@300;400;500;600;700&display=swap'
    },
    {
      id: 'maruburi', name: '마루부리', cat: '명조', note: '단아한 네이버 명조 · 인사말에 잘 어울림',
      ff: 'MaruBuri Web',
      family: "'MaruBuri Web',MaruBuri," + FB_SERIF,
      faces: [
        { weight: '300', urls: ['https://hangeul.pstatic.net/hangeul_static/webfont/MaruBuri/MaruBuri-Light.woff2'] },
        { weight: '400', urls: ['https://hangeul.pstatic.net/hangeul_static/webfont/MaruBuri/MaruBuri-Regular.woff2'] },
        { weight: '600', urls: ['https://hangeul.pstatic.net/hangeul_static/webfont/MaruBuri/MaruBuri-SemiBold.woff2'] },
        { weight: '700 900', urls: ['https://hangeul.pstatic.net/hangeul_static/webfont/MaruBuri/MaruBuri-Bold.woff2'] }
      ]
    },
    {
      id: 'gowun', name: '고운바탕', cat: '명조', note: '포근한 바탕체 · 본문에 정갈함',
      family: "'Gowun Batang'," + FB_SERIF,
      href: 'https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&display=swap'
    }
  ];

  var DEFAULT_FONTS = { fontHeading: 'notoserif', fontBody: 'pretendard', fontSize: 'md', fontWeight: 'normal' };

  var FONT_SIZES = [
    { id: 'sm', name: '작게', scale: 0.93 },
    { id: 'md', name: '보통', scale: 1 },
    { id: 'lg', name: '크게', scale: 1.12, note: '어르신 배려' },
    { id: 'xl', name: '아주 크게', scale: 1.25, note: '큰 글씨' }
  ];

  var FONT_WEIGHTS = [
    { id: 'light', name: '가늘게', body: 300, mid: 500, strong: 600, head: 500 },
    { id: 'normal', name: '보통', body: 400, mid: 600, strong: 700, head: 700 },
    { id: 'bold', name: '굵게', body: 500, mid: 700, strong: 800, head: 800 }
  ];

  var FONT_PRESETS = [
    { id: 'daum-modern', name: '다음체 모던', note: '다음체 제목 · 프리텐다드 본문', heading: 'daum', body: 'pretendard', size: 'md', weight: 'normal' },
    { id: 'clean', name: '프리텐다드 깔끔', note: '한 글꼴로 통일한 깔끔한 화면', heading: 'pretendard', body: 'pretendard', size: 'md', weight: 'normal' },
    { id: 'suit-refined', name: 'SUIT 세련', note: '단정한 현대 고딕 · 제목도 SUIT', heading: 'suit', body: 'suit', size: 'md', weight: 'normal' },
    { id: 'wanted-impact', name: '원티드 임팩트', note: '굵은 제목 · 힘 있는 첫 화면', heading: 'wanted', body: 'pretendard', size: 'lg', weight: 'bold' },
    { id: 'maruburi-calm', name: '마루부리 단아', note: '명조 제목 · 차분한 인상', heading: 'maruburi', body: 'pretendard', size: 'md', weight: 'normal' },
    { id: 'classic', name: '본명조 격식', note: '명조 제목 + 고딕 본문 (기본)', heading: 'notoserif', body: 'notosans', size: 'md', weight: 'normal' }
  ];

  function fontById(id) {
    var v = String(id || '');
    for (var i = 0; i < FONTS.length; i++) if (FONTS[i].id === v) return FONTS[i];
    return null;
  }

  /* 구버전 데이터(폰트 설정 없음)도 기본값으로 깔끔하게 */
  function ensureFonts(c) {
    if (!c || typeof c !== 'object') return c;
    if (!fontById(c.fontHeading)) c.fontHeading = DEFAULT_FONTS.fontHeading;
    if (!fontById(c.fontBody)) c.fontBody = DEFAULT_FONTS.fontBody;
    var okSize = false, okWeight = false, i;
    for (i = 0; i < FONT_SIZES.length; i++) if (FONT_SIZES[i].id === c.fontSize) okSize = true;
    for (i = 0; i < FONT_WEIGHTS.length; i++) if (FONT_WEIGHTS[i].id === c.fontWeight) okWeight = true;
    if (!okSize) c.fontSize = DEFAULT_FONTS.fontSize;
    if (!okWeight) c.fontWeight = DEFAULT_FONTS.fontWeight;
    return c;
  }

  function sizeOf(id) {
    for (var i = 0; i < FONT_SIZES.length; i++) if (FONT_SIZES[i].id === id) return FONT_SIZES[i];
    return FONT_SIZES[1];
  }
  function weightOf(id) {
    for (var i = 0; i < FONT_WEIGHTS.length; i++) if (FONT_WEIGHTS[i].id === id) return FONT_WEIGHTS[i];
    return FONT_WEIGHTS[1];
  }

  function faceCSS(f) {
    if (!f || !f.faces) return '';
    return f.faces.map(function (face) {
      var src = face.urls.map(function (u) {
        var fmt = /\.woff2(\?|$)/i.test(u) ? 'woff2' : (/\.woff(\?|$)/i.test(u) ? 'woff' : 'truetype');
        return "url('" + u + "') format('" + fmt + "')";
      }).join(',');
      return "@font-face{font-family:'" + (f.ff || f.name) + "';font-style:normal;font-weight:" + face.weight +
        ";font-display:swap;src:" + src + '}';
    }).join('\n');
  }

  /* 선택한 두 글꼴의 @font-face (다음체·G마켓·마루부리처럼 CSS를 제공하지 않는 경우) */
  function fontFacesCSS(c) {
    ensureFonts(c);
    var out = [];
    [c.fontHeading, c.fontBody].forEach(function (id) {
      var f = fontById(id);
      if (f && f.faces) out.push(faceCSS(f));
    });
    return out.filter(Boolean).join('\n');
  }

  function fontLinks(c) {
    ensureFonts(c);
    var seen = {}, out = [];
    [c.fontHeading, c.fontBody].forEach(function (id) {
      var f = fontById(id);
      if (f && f.href && !seen[f.href]) { seen[f.href] = 1; out.push(f.href); }
    });
    return out;
  }

  /* :root 변수 — 미리보기·성도 화면·내보내기가 같은 값을 쓴다 */
  function fontVarsCSS(c) {
    ensureFonts(c);
    var head = fontById(c.fontHeading) || FONTS[0];
    var body = fontById(c.fontBody) || FONTS[1];
    var sz = sizeOf(c.fontSize);
    var wt = weightOf(c.fontWeight);
    return ':root{--font-heading:' + head.family + ';--font-body:' + body.family +
      ';--font-scale:' + sz.scale + ';--w-body:' + wt.body + ';--w-mid:' + wt.mid +
      ';--w-strong:' + wt.strong + ';--heading-weight:' + wt.head + '}';
  }

  /* 문서 <head>에 넣을 글꼴 링크·@font-face */
  function fontHeadHTML(c) {
    ensureFonts(c);
    var html = fontLinks(c).map(function (h) {
      return '<link rel="stylesheet" href="' + esc(h) + '">';
    }).join('\n');
    var faces = fontFacesCSS(c);
    return html + (faces ? '\n<style>\n' + faces + '\n</style>' : '');
  }

  /* 스튜디오 화면(관리자·세부 편집)에 글꼴을 즉시 불러와 미리보기 */
  function loadFonts(c, docObj) {
    var doc = docObj || (typeof document !== 'undefined' ? document : null);
    if (!doc || !doc.head) return;
    ensureFonts(c);
    fontLinks(c).forEach(function (h) {
      if (!h) return;
      var hit = null;
      Array.prototype.slice.call(doc.head.querySelectorAll('link[data-hmfont]')).forEach(function (n) {
        if (n.getAttribute('href') === h) hit = n;
      });
      if (hit) return;
      var l = doc.createElement('link');
      l.rel = 'stylesheet';
      l.href = h;
      l.setAttribute('data-hmfont', '1');
      doc.head.appendChild(l);
    });
    var face = doc.getElementById('hmFontFaces');
    var css = fontFacesCSS(c);
    if (!css) { if (face && face.parentNode) face.parentNode.removeChild(face); return; }
    if (!face) {
      face = doc.createElement('style');
      face.id = 'hmFontFaces';
      doc.head.appendChild(face);
    }
    if (face.textContent !== css) face.textContent = css;
  }

  /* ── 글꼴 선택 UI (관리자 · 빌더 · 세부 편집 공용) ────────── */
  function fontOptionsHTML(selected) {
    var cats = ['고딕', '명조'], html = '';
    cats.forEach(function (cat) {
      html += '<optgroup label="' + cat + ' · 현대적 감각">';
      FONTS.forEach(function (f) {
        if (f.cat !== cat) return;
        html += '<option value="' + f.id + '"' + (f.id === selected ? ' selected' : '') + '>' +
          esc(f.name) + ' — ' + esc(f.note) + '</option>';
      });
      html += '</optgroup>';
    });
    return html;
  }

  function fontPickerHTML(c) {
    ensureFonts(c);
    var sz = sizeOf(c.fontSize), wt = weightOf(c.fontWeight);
    var head = fontById(c.fontHeading) || FONTS[0];
    var body = fontById(c.fontBody) || FONTS[1];
    return '<div class="fp" data-fontpick>' +
      '<div class="fp-head"><b>추천 글꼴 조합</b><small>한 번에 분위기를 바꿉니다</small></div>' +
      '<div class="fp-chips">' + FONT_PRESETS.map(function (p) {
        var on = p.heading === c.fontHeading && p.body === c.fontBody && p.size === c.fontSize && p.weight === c.fontWeight;
        return '<button type="button" class="fp-chip' + (on ? ' is-on' : '') + '" data-fpreset="' + p.id + '" aria-pressed="' + on + '">' +
          '<b>' + esc(p.name) + '</b><small>' + esc(p.note) + '</small></button>';
      }).join('') + '</div>' +
      '<div class="fp-grid">' +
        '<label class="fp-field"><span>제목 글꼴</span><select data-fpick="heading">' + fontOptionsHTML(c.fontHeading) + '</select></label>' +
        '<label class="fp-field"><span>본문 글꼴</span><select data-fpick="body">' + fontOptionsHTML(c.fontBody) + '</select></label>' +
      '</div>' +
      '<div class="fp-grid">' +
        '<div class="fp-field"><span>글씨 크기</span><div class="fp-seg" role="group" aria-label="글씨 크기">' +
          FONT_SIZES.map(function (s) {
            return '<button type="button" data-fsize="' + s.id + '"' + (s.id === c.fontSize ? ' class="is-on"' : '') + ' aria-pressed="' + (s.id === c.fontSize) + '">' + esc(s.name) + '</button>';
          }).join('') + '</div></div>' +
        '<div class="fp-field"><span>글씨 두께</span><div class="fp-seg" role="group" aria-label="글씨 두께">' +
          FONT_WEIGHTS.map(function (w) {
            return '<button type="button" data-fweight="' + w.id + '"' + (w.id === c.fontWeight ? ' class="is-on"' : '') + ' aria-pressed="' + (w.id === c.fontWeight) + '">' + esc(w.name) + '</button>';
          }).join('') + '</div></div>' +
      '</div>' +
      '<div class="fp-sample" data-fsample style="font-family:' + body.family + ';font-weight:' + wt.body + ';font-size:calc(15px * ' + sz.scale + ')">' +
        '<p class="fp-s-kicker" style="font-family:' + body.family + '">Worship · 예배</p>' +
        '<p class="fp-s-title" style="font-family:' + head.family + ';font-weight:' + wt.head + ';font-size:calc(25px * ' + sz.scale + ')">말씀 위에 세워진 교회</p>' +
        '<p class="fp-s-body">주일 1부 7:30 · 2부 9:15 · 3부 11:00 — 예배와 말씀, 다음 세대와 이웃이 함께 자라는 공동체입니다.</p>' +
        '<p class="fp-s-meta">' + esc(head.name) + ' 제목 · ' + esc(body.name) + ' 본문 · ' + esc(sz.name) + ' · ' + esc(wt.name) + '</p>' +
      '</div>' +
    '</div>';
  }

  function bindFontPicker(root, c, onChange, docObj) {
    if (!root || !c) return;
    ensureFonts(c);
    loadFonts(c, docObj);
    var doc = root.ownerDocument || docObj || document;

    function paint() {
      var hv = c.fontHeading, bv = c.fontBody, sz = sizeOf(c.fontSize), wt = weightOf(c.fontWeight);
      var sh = root.querySelector('[data-fpick="heading"]');
      if (sh && sh.value !== hv) sh.value = hv;
      var sb = root.querySelector('[data-fpick="body"]');
      if (sb && sb.value !== bv) sb.value = bv;
      Array.prototype.slice.call(root.querySelectorAll('[data-fsize]')).forEach(function (b) {
        var on = b.getAttribute('data-fsize') === c.fontSize;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      Array.prototype.slice.call(root.querySelectorAll('[data-fweight]')).forEach(function (b) {
        var on = b.getAttribute('data-fweight') === c.fontWeight;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      Array.prototype.slice.call(root.querySelectorAll('[data-fpreset]')).forEach(function (b) {
        var p = null;
        FONT_PRESETS.forEach(function (x) { if (x.id === b.getAttribute('data-fpreset')) p = x; });
        var pon = !!p && p.heading === hv && p.body === bv && p.size === c.fontSize && p.weight === c.fontWeight;
        b.classList.toggle('is-on', pon);
        b.setAttribute('aria-pressed', pon ? 'true' : 'false');
      });
      var sample = root.querySelector('[data-fsample]');
      var head = fontById(hv) || FONTS[0], body = fontById(bv) || FONTS[1];
      if (sample) {
        sample.style.fontFamily = body.family;
        sample.style.fontWeight = String(wt.body);
        sample.style.fontSize = 'calc(15px * ' + sz.scale + ')';
        var t = sample.querySelector('.fp-s-title');
        if (t) {
          t.style.fontFamily = head.family;
          t.style.fontWeight = String(wt.head);
          t.style.fontSize = 'calc(25px * ' + sz.scale + ')';
        }
        var k = sample.querySelector('.fp-s-kicker');
        if (k) k.style.fontFamily = body.family;
        var meta = sample.querySelector('.fp-s-meta');
        if (meta) meta.textContent = head.name + ' 제목 · ' + body.name + ' 본문 · ' + sz.name + ' · ' + wt.name;
      }
    }

    function changed(why) {
      ensureFonts(c);
      loadFonts(c, doc);
      paint();
      if (onChange) onChange(why);
    }

    var sh = root.querySelector('[data-fpick="heading"]');
    if (sh) sh.addEventListener('change', function () { c.fontHeading = sh.value; changed('heading'); });
    var sb = root.querySelector('[data-fpick="body"]');
    if (sb) sb.addEventListener('change', function () { c.fontBody = sb.value; changed('body'); });
    Array.prototype.slice.call(root.querySelectorAll('[data-fsize]')).forEach(function (b) {
      b.addEventListener('click', function () { c.fontSize = b.getAttribute('data-fsize'); changed('size'); });
    });
    Array.prototype.slice.call(root.querySelectorAll('[data-fweight]')).forEach(function (b) {
      b.addEventListener('click', function () { c.fontWeight = b.getAttribute('data-fweight'); changed('weight'); });
    });
    Array.prototype.slice.call(root.querySelectorAll('[data-fpreset]')).forEach(function (b) {
      b.addEventListener('click', function () {
        var p = null;
        FONT_PRESETS.forEach(function (x) { if (x.id === b.getAttribute('data-fpreset')) p = x; });
        if (!p) return;
        c.fontHeading = p.heading; c.fontBody = p.body; c.fontSize = p.size; c.fontWeight = p.weight;
        changed('preset');
      });
    });

    paint();
  }

  /* ── CSS ─────────────────────────────────────────────── */
  var CSS = [
    ':root{',
    '--font-body:"Pretendard Variable",Pretendard,-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",system-ui,sans-serif;',
    '--font-heading:"Noto Serif KR",Pretendard,serif;',
    '--font-scale:1;--w-body:400;--w-mid:600;--w-strong:700;--heading-weight:700;',
    '--bg:#FAF8F4;--paper:#FFFFFF;--ink:#1B2536;--body:#3F4A5A;--muted:#6B7688;',
    '--line:#E7DFD2;--soft:#F4EEE4;--soft2:#FBF7F1;--deep:#1E293B;',
    '--accent:#C85A17;--accent-2:#E08A54;--accent-soft:#FBEDE2;--gold:#C2A25A;',
    '--radius:22px;--shadow:0 30px 70px -46px rgba(30,41,59,.55);',
    '}',
    '*{box-sizing:border-box}',
    'html{scroll-behavior:smooth}',
    'body{margin:0;background:var(--bg);color:var(--body);font-family:var(--font-body);font-weight:var(--w-body);font-size:calc(16px*var(--font-scale));line-height:1.7;-webkit-font-smoothing:antialiased;-webkit-text-size-adjust:100%}',
    'h1,h2,h3,h4{font-family:var(--font-heading);font-weight:var(--heading-weight);color:var(--ink);margin:0;line-height:1.34;letter-spacing:-.015em}',
    'p{margin:0 0 .9em}',
    'a{color:inherit}',
    'button{font-family:inherit}',
    'img{max-width:100%;display:block}',
    '.site-head{position:sticky;top:0;z-index:30;background:rgba(250,248,244,.9);border-bottom:1px solid var(--line);-webkit-backdrop-filter:saturate(180%) blur(16px);backdrop-filter:saturate(180%) blur(16px)}',
    '.head-in{max-width:1180px;margin:0 auto;padding:0 30px;display:flex;align-items:center;justify-content:space-between;gap:26px;min-height:78px}',
    '.brand{display:flex;align-items:center;gap:13px;text-decoration:none;flex:0 1 auto;min-width:0;padding:10px 0}',
    '.brand-txt{display:block;min-width:0}',
    '.mark{width:46px;height:46px;flex:0 0 auto;border-radius:14px;display:grid;place-items:center;color:#fff;font-family:var(--font-heading);font-weight:var(--w-strong);font-size:calc(15px*var(--font-scale));letter-spacing:.02em;overflow:hidden;background:linear-gradient(150deg,var(--accent),var(--accent-2));box-shadow:0 10px 22px -14px rgba(200,90,23,.85)}',
    '.mark img{width:100%;height:100%;object-fit:cover;border-radius:inherit}',
    '.mark.is-photo{background:var(--paper);box-shadow:0 0 0 1px var(--line)}',
    '.brand b{display:block;font-family:var(--font-heading);font-size:calc(18px*var(--font-scale));line-height:1.25;color:var(--ink);letter-spacing:-.012em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.brand small{display:block;font-size:calc(10px*var(--font-scale));letter-spacing:.15em;text-transform:uppercase;color:var(--muted);margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.site-nav{display:flex;align-items:center;gap:2px;flex:0 0 auto;max-width:100%;padding:5px;border:1px solid var(--line);border-radius:999px;background:rgba(255,255,255,.72);box-shadow:0 16px 30px -30px rgba(15,23,42,.85)}',
    '.site-nav button{border:0;background:transparent;padding:9px 15px;border-radius:999px;font-size:calc(13px*var(--font-scale));font-weight:var(--w-strong);color:#57637A;cursor:pointer;white-space:nowrap;letter-spacing:-.005em;transition:background .16s,color .16s,box-shadow .16s}',
    '.site-nav button:hover{background:var(--soft);color:var(--ink)}',
    '.site-nav button[aria-selected="true"]{background:var(--deep);color:#fff;box-shadow:0 10px 20px -16px rgba(15,23,42,.95)}',
    '.nav-item{position:relative;display:inline-flex;min-width:0}',
    '.site-nav .nav-caret{display:inline-block;margin-left:5px;font-size:calc(9px*var(--font-scale));font-style:normal;opacity:.55;transform:translateY(-1px)}',
    '.site-nav button[aria-selected="true"] .nav-caret{opacity:.8}',
    '.nav-drop{position:absolute;top:calc(100% + 11px);left:0;min-width:214px;max-width:min(300px,calc(100vw - 32px));background:var(--paper);border:1px solid var(--line);border-radius:16px;box-shadow:0 26px 54px -32px rgba(15,23,42,.6);padding:7px;display:none;z-index:45;text-align:left}',
    '.nav-item:hover>.nav-drop,.nav-item:focus-within>.nav-drop,.nav-item.is-open>.nav-drop{display:block}',
    '.nav-drop:before{content:"";position:absolute;left:22px;top:-6px;width:10px;height:10px;background:var(--paper);border-left:1px solid var(--line);border-top:1px solid var(--line);transform:rotate(45deg)}',
    '.site-nav .nav-cat{display:block;width:100%;text-align:left;border:0;background:none;padding:9px 11px;border-radius:10px;cursor:pointer;font-size:calc(13px*var(--font-scale));font-weight:var(--w-strong);color:var(--ink);white-space:normal;line-height:1.35;letter-spacing:-.005em}',
    '.site-nav .nav-cat:hover{background:var(--soft);color:var(--ink)}',
    '.nav-cat small{display:block;font-weight:var(--w-mid);font-size:calc(11.5px*var(--font-scale));color:var(--muted);margin-top:2px;line-height:1.45}',
    '.site-nav .nav-item:nth-last-child(-n+2)>.nav-drop{left:auto;right:0}',
    '.site-nav .nav-item:nth-last-child(-n+2)>.nav-drop:before{left:auto;right:22px}',
    'main{display:block}',
    '.panel{animation:fade .35s ease both}',
    '.panel[hidden]{display:none}',
    '@keyframes fade{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}',
    '.wrap{max-width:1140px;margin:0 auto;padding:0 26px}',
    '.kicker{margin:0 0 10px;font-size:calc(11.5px*var(--font-scale));font-weight:var(--w-strong);letter-spacing:.18em;text-transform:uppercase;color:var(--accent)}',
    '.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:12px 20px;border-radius:999px;border:1px solid transparent;background:none;font-size:calc(14.5px*var(--font-scale));font-weight:var(--w-strong);cursor:pointer;text-decoration:none;transition:transform .14s,box-shadow .16s,background .16s;white-space:nowrap}',
    '.btn:active{transform:scale(.97)}',
    '.btn-primary{background:var(--accent);color:#fff;box-shadow:0 16px 30px -18px rgba(200,90,23,.95)}',
    '.btn-primary:hover{background:var(--accent-2)}',
    '.btn-dark{background:var(--deep);color:#fff}',
    '.btn-ghost{border-color:var(--line);color:var(--ink);background:var(--paper)}',
    '.btn-ghost:hover{border-color:var(--accent);color:var(--accent)}',
    '.btn-sm{padding:9px 15px;font-size:calc(13px*var(--font-scale))}',

    /* hero */
    '.hero{position:relative;overflow:hidden;border-bottom:1px solid var(--line);background:linear-gradient(180deg,var(--soft2),var(--bg))}',
    '.hero:before{content:"";position:absolute;width:540px;height:540px;right:-160px;top:-220px;border-radius:50%;background:radial-gradient(circle at 40% 40%,var(--accent-soft),rgba(255,255,255,0) 68%);opacity:.85;pointer-events:none}',
    '.hero-in{position:relative;max-width:1140px;margin:0 auto;padding:70px 26px 62px;display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,.85fr);gap:52px;align-items:center}',
    '.hero h1{font-size:clamp(calc(30px*var(--font-scale)),4.1vw,calc(45px*var(--font-scale)));line-height:1.28;white-space:pre-line}',
    '.hero-sub{margin:18px 0 26px;max-width:34em;color:var(--body);font-size:calc(16.5px*var(--font-scale))}',
    '.hero-cta{display:flex;gap:10px;flex-wrap:wrap}',
    '.times{list-style:none;display:flex;flex-wrap:wrap;gap:8px;padding:0;margin:26px 0 0}',
    '.times li{display:flex;align-items:center;gap:8px;padding:7px 13px;border-radius:999px;background:var(--paper);border:1px solid var(--line);font-size:calc(12.5px*var(--font-scale));font-weight:var(--w-mid);color:var(--body)}',
    '.times li b{color:var(--ink);font-weight:var(--w-strong)}',
    '.times li span{color:var(--accent);font-weight:var(--w-strong)}',
    '.hero-card{background:var(--paper);border:1px solid var(--line);border-radius:var(--radius);padding:30px 30px 26px;box-shadow:var(--shadow);position:relative;overflow:hidden}',
    '.hero-card:after{content:"";position:absolute;inset:0 auto auto 0;height:4px;width:100%;background:linear-gradient(90deg,var(--accent),var(--gold))}',
    '.hero-card .hc-top{display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:12px}',
    '.hero-card .hc-top span{font-size:calc(11px*var(--font-scale));letter-spacing:.14em;text-transform:uppercase;color:var(--muted);font-weight:var(--w-strong)}',
    '.hero-card .hc-top em{font-style:normal;font-size:calc(12px*var(--font-scale));color:var(--accent);font-weight:var(--w-strong)}',
    '.hero-card h3{font-size:calc(24px*var(--font-scale));line-height:1.4}',
    '.hero-card .ref{margin:8px 0 4px;font-size:calc(13.5px*var(--font-scale));font-weight:var(--w-strong);color:var(--accent)}',
    '.hero-card .preacher{font-size:calc(13px*var(--font-scale));color:var(--muted);margin:0}',
    '.hero-card .hc-foot{margin-top:18px;padding-top:16px;border-top:1px dashed var(--line);display:flex;justify-content:space-between;align-items:center;font-size:calc(13px*var(--font-scale))}',
    '.hero-card .hc-foot button{border:0;background:none;color:var(--ink);font-weight:var(--w-strong);cursor:pointer;font-size:calc(13px*var(--font-scale));padding:0}',
    '.hero-card .hc-foot button:hover{color:var(--accent)}',

    /* quick cards */
    '.quick{max-width:1140px;margin:0 auto;padding:44px 26px 8px;display:grid;grid-template-columns:repeat(4,1fr);gap:14px}',
    '.qa{display:block;width:100%;text-align:left;background:var(--paper);border:1px solid var(--line);border-radius:18px;padding:22px 20px;cursor:pointer;transition:transform .16s,box-shadow .18s,border-color .18s}',
    '.qa:hover{transform:translateY(-3px);box-shadow:0 22px 40px -34px rgba(30,41,59,.6);border-color:#D9CDBA}',
    '.qa .q-ico{display:grid;place-items:center;width:38px;height:38px;border-radius:11px;background:var(--accent-soft);font-size:calc(18px*var(--font-scale));margin-bottom:14px}',
    '.qa b{display:block;font-family:var(--font-heading);font-size:calc(16.5px*var(--font-scale));color:var(--ink);margin-bottom:5px}',
    '.qa small{display:block;font-size:calc(12.5px*var(--font-scale));color:var(--muted);line-height:1.55}',
    '.home-strip{max-width:1140px;margin:0 auto;padding:34px 26px 66px}',
    '.strip-head{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-bottom:14px}',
    '.strip-head h2{font-size:calc(21px*var(--font-scale))}',
    '.strip-head button{border:0;background:none;color:var(--accent);font-weight:var(--w-strong);font-size:calc(13px*var(--font-scale));cursor:pointer}',
    '.next-list{list-style:none;margin:0;padding:0;display:grid;gap:8px}',
    '.next-list li{display:flex;align-items:center;gap:14px;background:var(--paper);border:1px solid var(--line);border-radius:14px;padding:14px 18px;font-size:calc(14px*var(--font-scale))}',
    '.next-list time{flex:0 0 auto;font-size:calc(12px*var(--font-scale));font-weight:var(--w-strong);color:var(--accent);background:var(--accent-soft);padding:5px 10px;border-radius:8px;letter-spacing:.02em}',

    /* page head */
    '.page-head{padding:54px 0 30px;max-width:760px}',
    '.page-head h2{font-size:clamp(calc(26px*var(--font-scale)),3vw,calc(34px*var(--font-scale)))}',
    '.page-head .lede{margin-top:12px;color:var(--muted);font-size:calc(15px*var(--font-scale))}',
    '.page{padding-bottom:70px}',
    '.card{background:var(--paper);border:1px solid var(--line);border-radius:var(--radius);padding:28px;box-shadow:0 18px 44px -42px rgba(30,41,59,.6)}',

    /* intro */
    '.intro-grid{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,.75fr);gap:18px;align-items:start}',
    '.greet h3{font-size:calc(19px*var(--font-scale));margin-bottom:14px}',
    '.greet p{font-size:calc(15px*var(--font-scale));color:var(--body)}',
    '.greet .sign{margin:18px 0 0;text-align:right;font-family:var(--font-heading);color:var(--ink);font-weight:var(--w-mid)}',
    '.contact-list{list-style:none;margin:0;padding:0;display:grid;gap:14px}',
    '.contact-list li{border-bottom:1px dashed var(--line);padding-bottom:12px}',
    '.contact-list li:last-child{border:0;padding-bottom:0}',
    '.contact-list span{display:block;font-size:calc(11px*var(--font-scale));letter-spacing:.12em;text-transform:uppercase;color:var(--muted);font-weight:var(--w-strong);margin-bottom:2px}',
    '.contact-list b{font-size:calc(14px*var(--font-scale));color:var(--ink);font-weight:var(--w-mid);word-break:break-word}',
    '.contact-list.is-row{grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px 22px}',
    '.contact-list.is-row li{border-bottom:0;padding-bottom:0}',

    /* 교역자 인사 */
    '.hm-anchor{scroll-margin-top:104px}',
    '.greet-hero{display:grid;grid-template-columns:minmax(0,.58fr) minmax(0,1fr);gap:30px;align-items:start}',
    '.greet-hero.is-solo{grid-template-columns:1fr}',
    '.greet-photo{margin:0;border-radius:18px;overflow:hidden;border:1px solid var(--line);background:var(--soft);box-shadow:0 26px 48px -40px rgba(30,41,59,.75)}',
    '.greet-photo img{display:block;width:100%;height:auto;aspect-ratio:4/4.3;object-fit:cover}',
    '.greet-body h3{font-size:calc(21px*var(--font-scale));margin-bottom:4px}',
    '.greet-body .g-role{margin:0 0 16px;font-size:calc(12.5px*var(--font-scale));font-weight:var(--w-strong);letter-spacing:.02em;color:var(--muted)}',
    '.greet-body p{font-size:calc(15px*var(--font-scale));line-height:1.85}',
    '.greet-body .sign{margin:18px 0 0;text-align:right;font-family:var(--font-heading);color:var(--ink);font-weight:var(--w-mid)}',

    /* 섬기는 분들 */
    '.staff-sec{margin-top:38px}',
    '.staff-sec .staff-head{padding-bottom:14px}',
    '.staff-sec .staff-head h3{font-size:calc(22px*var(--font-scale))}',
    '.staff-sec .staff-head p{margin:8px 0 0;font-size:calc(14px*var(--font-scale));color:var(--muted)}',
    '.staff-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}',
    '.staff-card{display:grid;grid-template-columns:112px minmax(0,1fr);gap:18px;padding:18px;background:var(--paper);border:1px solid var(--line);border-radius:18px;align-items:start}',
    '.staff-photo{width:112px;height:112px;border-radius:14px;overflow:hidden;background:linear-gradient(150deg,var(--accent-soft),var(--soft));display:grid;place-items:center;font-family:var(--font-heading);font-size:calc(34px*var(--font-scale));font-weight:var(--w-strong);color:var(--accent);border:1px solid var(--line)}',
    '.staff-photo img{width:100%;height:100%;object-fit:cover;display:block}',
    '.staff-body{min-width:0}',
    '.staff-body .s-name{display:block;font-family:var(--font-heading);font-size:calc(16.5px*var(--font-scale));color:var(--ink);line-height:1.35}',
    '.staff-body .s-en{display:block;font-size:calc(10.5px*var(--font-scale));letter-spacing:.05em;color:var(--muted);margin-top:2px}',
    '.staff-body .s-role{margin:9px 0 0;font-size:calc(12.5px*var(--font-scale));font-weight:var(--w-strong);color:var(--accent);line-height:1.5}',
    '.staff-body .s-contact{list-style:none;margin:6px 0 0;padding:0;display:grid;gap:2px;font-size:calc(12.5px*var(--font-scale));color:var(--body);line-height:1.55}',
    '.staff-body .s-contact a{color:inherit;text-decoration:none;word-break:break-all}',
    '.staff-body .s-contact a:hover{color:var(--accent)}',
    '.staff-body .s-note{margin:9px 0 0;padding-top:9px;border-top:1px dashed var(--line);font-size:calc(12.5px*var(--font-scale));color:var(--muted);line-height:1.65}',

    /* 사용자가 추가한 카테고리 페이지 */
    '.cat-body{font-size:calc(15px*var(--font-scale));line-height:1.9;color:var(--body)}',
    '.cat-body p{margin:0 0 1em}',
    '.cat-body p:last-child{margin-bottom:0}',
    '.vision-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:18px}',
    '.vision{padding:26px 24px;background:var(--paper);border:1px solid var(--line);border-radius:18px}',
    '.vision .v-n{font-family:var(--font-heading);font-size:calc(13px*var(--font-scale));color:var(--gold);font-weight:var(--w-strong);letter-spacing:.1em}',
    '.vision h4{font-size:calc(18px*var(--font-scale));margin:8px 0 8px}',
    '.vision p{font-size:calc(13.5px*var(--font-scale));color:var(--muted);margin:0}',

    /* worship */
    '.worship-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:14px}',
    '.svc{padding:24px;border:1px solid var(--line);border-radius:18px;background:var(--paper);position:relative}',
    '.svc.is-main{border-color:var(--accent);background:linear-gradient(180deg,var(--accent-soft),var(--paper) 62%)}',
    '.svc h4{font-size:calc(17px*var(--font-scale));margin-bottom:4px}',
    '.svc .svc-time{font-size:calc(21px*var(--font-scale));font-weight:var(--w-strong);color:var(--accent);font-family:var(--font-heading);margin:4px 0 6px}',
    '.svc .svc-place{font-size:calc(12.5px*var(--font-scale));color:var(--muted)}',
    '.svc .svc-note{margin:10px 0 0;font-size:calc(13px*var(--font-scale));color:var(--body)}',
    '.edu{margin-top:26px}',
    '.edu h3{font-size:calc(20px*var(--font-scale));margin-bottom:12px}',
    'table{width:100%;border-collapse:collapse;font-size:calc(14px*var(--font-scale))}',
    'thead th{font-size:calc(11.5px*var(--font-scale));letter-spacing:.1em;text-transform:uppercase;color:var(--muted);text-align:left;padding:0 12px 10px;border-bottom:1px solid var(--line);font-weight:var(--w-strong)}',
    'tbody td{padding:13px 12px;border-bottom:1px solid var(--line);color:var(--body)}',
    'tbody tr:last-child td{border-bottom:0}',
    'tbody td:first-child{color:var(--ink);font-weight:var(--w-mid)}',

    /* bulletin */
    '.bul-head{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;padding-bottom:22px}',
    '.bul-head .page-head{padding-bottom:0}',
    '.bul-grid{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,.55fr);gap:18px;align-items:start}',
    '.bulletin{background:var(--paper);border:1px solid var(--line);border-radius:var(--radius);overflow:hidden;box-shadow:var(--shadow)}',
    '.bulletin[hidden]{display:none}',
    '.bul-head-in{padding:30px 32px 24px;background:linear-gradient(180deg,var(--soft2),var(--paper));border-bottom:1px solid var(--line)}',
    '.bul-head-in .b-date{font-size:calc(12px*var(--font-scale));letter-spacing:.14em;text-transform:uppercase;color:var(--accent);font-weight:var(--w-strong);margin:0 0 10px}',
    '.bul-head-in h3{font-size:calc(27px*var(--font-scale));line-height:1.36}',
    '.bul-head-in .b-ref{margin:8px 0 0;font-size:calc(13.5px*var(--font-scale));color:var(--muted);font-weight:var(--w-mid)}',
    '.bul-body{padding:26px 32px 30px}',
    '.bul-body h4{font-size:calc(13px*var(--font-scale));letter-spacing:.12em;text-transform:uppercase;color:var(--muted);margin:0 0 12px}',
    '.bul-body section+section{margin-top:24px;padding-top:22px;border-top:1px dashed var(--line)}',
    '.order{list-style:none;margin:0;padding:0;display:grid;gap:2px}',
    '.order li{display:grid;grid-template-columns:118px 1fr auto;gap:12px;align-items:baseline;padding:9px 0;border-bottom:1px dotted #EAE3D7;font-size:calc(14px*var(--font-scale))}',
    '.order li:last-child{border-bottom:0}',
    '.order .o-part{color:var(--muted);font-size:calc(12.5px*var(--font-scale));font-weight:var(--w-strong);letter-spacing:.02em}',
    '.order .o-body{color:var(--ink);font-weight:var(--w-mid)}',
    '.order .o-by{color:var(--muted);font-size:calc(12px*var(--font-scale))}',
    '.order li.is-sermon{background:var(--accent-soft);margin:6px -12px;padding:11px 12px;border-radius:10px;border-bottom:0}',
    '.news{margin:0;padding-left:20px;display:grid;gap:9px;font-size:calc(14px*var(--font-scale))}',
    '.news li::marker{color:var(--accent);font-weight:var(--w-strong)}',
    '.hymn-line{font-size:calc(14px*var(--font-scale));color:var(--body)}',
    '.hymn-line b{color:var(--ink)}',
    '.bul-photo{margin:22px -32px 0;border-top:1px solid var(--line)}',
    '.bul-photo img{width:100%}',
    '.archive h4{font-family:var(--font-heading);font-size:calc(16px*var(--font-scale));color:var(--ink);margin-bottom:10px}',
    '.arc-list{list-style:none;margin:0;padding:0;display:grid;gap:6px}',
    '.arc-btn{width:100%;text-align:left;border:1px solid var(--line);background:var(--paper);border-radius:12px;padding:11px 13px;cursor:pointer;font-size:calc(13px*var(--font-scale));color:var(--body);display:flex;flex-direction:column;align-items:flex-start;gap:4px;transition:.15s}',
    '.arc-btn:hover{border-color:var(--accent)}',
    '.arc-btn[aria-pressed="true"]{border-color:var(--deep);background:var(--deep);color:#fff}',
    '.arc-btn small{opacity:.8;font-size:calc(12px*var(--font-scale));line-height:1.45;word-break:keep-all}',
    '.arc-btn span{display:flex;flex-wrap:wrap;align-items:center;gap:4px}',
    '.archive .hint{font-size:calc(11.5px*var(--font-scale));color:var(--muted);margin:12px 0 0;line-height:1.6}',
    '.archive .card+.card{margin-top:12px}',

    /* sermon */
    '.video-wrap{border-radius:var(--radius);overflow:hidden;border:1px solid var(--line);background:var(--deep);position:relative;aspect-ratio:16/9}',
    '.video-wrap iframe{width:100%;height:100%;border:0;display:block}',
    '.video-empty{position:absolute;inset:0;display:grid;place-items:center;text-align:center;color:#E2E8F0;padding:24px;background:radial-gradient(circle at 50% 30%,#2B3A50,#16202F 70%)}',
    '.video-empty .play{width:58px;height:58px;border-radius:50%;display:grid;place-items:center;margin:0 auto 14px;background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.28);font-size:calc(20px*var(--font-scale))}',
    '.video-empty b{display:block;font-family:var(--font-heading);font-size:calc(19px*var(--font-scale));color:#fff;margin-bottom:6px}',
    '.video-empty small{font-size:calc(12.5px*var(--font-scale));color:#A8B6C9}',
    '.connect{display:flex;gap:8px;margin-top:12px;flex-wrap:wrap}',
    '.connect input{flex:1 1 260px;min-width:0;border:1px solid var(--line);background:var(--paper);border-radius:12px;padding:11px 14px;font:inherit;font-size:calc(13.5px*var(--font-scale));color:var(--ink)}',
    '.connect input:focus{outline:2px solid var(--accent-soft);border-color:var(--accent)}',
    '.sermon-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;margin-top:22px}',
    '.sermon-grid h3{font-size:calc(18px*var(--font-scale));margin-bottom:8px}',
    '.sermon-grid p{font-size:calc(13.5px*var(--font-scale));color:var(--muted)}',
    '.shorts-out{margin-top:14px;display:grid;gap:8px}',
    '.shorts-box{border:1px solid var(--line);background:var(--soft2);border-radius:12px;padding:12px 14px;font-size:calc(13px*var(--font-scale));color:var(--ink);white-space:pre-wrap;line-height:1.6}',
    '.shorts-actions{display:flex;gap:8px;flex-wrap:wrap}',
    '.recent-list{list-style:none;margin:0;padding:0;display:grid;gap:10px}',
    '.recent-list li{padding-bottom:10px;border-bottom:1px dashed var(--line)}',
    '.recent-list li:last-child{border:0;padding:0}',
    '.recent-list b{display:block;font-size:calc(14px*var(--font-scale));color:var(--ink);font-weight:var(--w-mid)}',
    '.recent-list small{color:var(--muted);font-size:calc(12px*var(--font-scale))}',

    /* schedule + request */
    '.two-col{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;align-items:start}',
    '.sched{list-style:none;margin:0;padding:0;display:grid;gap:10px}',
    '.sched li{display:flex;gap:14px;align-items:flex-start;padding-bottom:10px;border-bottom:1px dashed var(--line)}',
    '.sched li:last-child{border:0;padding:0}',
    '.sched time{flex:0 0 62px;text-align:center;border-radius:12px;background:var(--soft);padding:8px 6px;font-size:calc(12px*var(--font-scale));font-weight:var(--w-strong);color:var(--ink);line-height:1.3}',
    '.sched time b{display:block;font-family:var(--font-heading);font-size:calc(17px*var(--font-scale));color:var(--accent)}',
    '.sched b.t{display:block;font-size:calc(14.5px*var(--font-scale));color:var(--ink);margin-bottom:2px}',
    '.sched small{color:var(--muted);font-size:calc(12.5px*var(--font-scale))}',
    '.form-grid{display:grid;gap:10px}',
    '.form-grid label{display:grid;gap:5px;font-size:calc(12px*var(--font-scale));font-weight:var(--w-strong);color:var(--muted);letter-spacing:.02em}',
    '.form-grid input,.form-grid select,.form-grid textarea{border:1px solid var(--line);border-radius:11px;padding:11px 13px;font:inherit;font-size:calc(14px*var(--font-scale));color:var(--ink);background:var(--paper);width:100%}',
    '.form-grid textarea{resize:vertical;min-height:84px}',
    '.form-grid input:focus,.form-grid select:focus,.form-grid textarea:focus{outline:2px solid var(--accent-soft);border-color:var(--accent)}',
    '.form-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}',
    '.req-list{list-style:none;margin:14px 0 0;padding:0;display:grid;gap:8px}',
    '.req-list li{border:1px solid var(--line);border-radius:12px;padding:10px 13px;font-size:calc(13px*var(--font-scale));background:var(--soft2)}',
    '.req-list b{color:var(--ink);font-size:calc(13px*var(--font-scale))}',
    '.req-list .req-meta{display:flex;justify-content:space-between;gap:8px;font-size:calc(11.5px*var(--font-scale));color:var(--muted);margin-bottom:3px}',
    '.req-list p{margin:0;color:var(--body)}',
    '.req-empty{font-size:calc(12.5px*var(--font-scale));color:var(--muted);margin:12px 0 0}',
    '.req-closed{margin-top:10px;padding:16px;border-radius:14px;background:var(--soft2);border:1px dashed var(--line);font-size:calc(13.5px*var(--font-scale));color:var(--muted);line-height:1.65}',
    '.hero.has-banner{background-size:cover;background-position:center;position:relative}',
    '.hero.has-banner:after{content:"";position:absolute;inset:0;background:linear-gradient(120deg,rgba(250,248,244,.92),rgba(250,248,244,.78));z-index:0}',
    '[data-theme="navy"] .hero.has-banner:after{background:linear-gradient(120deg,rgba(22,32,47,.90),rgba(30,46,68,.78))}',
    '.hero.has-banner .hero-in{position:relative;z-index:1}',
    '.bul-badge{display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:999px;font-size:calc(11px*var(--font-scale));font-weight:var(--w-strong);background:var(--accent-soft);color:var(--accent);margin-left:8px;vertical-align:middle}',
    '.arc-badge{display:inline-block;margin-left:6px;padding:1px 6px;border-radius:999px;font-size:calc(10px*var(--font-scale));font-weight:var(--w-strong);background:var(--accent-soft);color:var(--accent)}',
    '.news-board{display:grid;gap:14px}',
    '.news-card{background:var(--paper);border:1px solid var(--line);border-radius:18px;padding:22px 24px}',
    '.news-card.is-pin{border-color:var(--accent);background:linear-gradient(180deg,var(--accent-soft),var(--paper) 60%)}',
    '.news-meta{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:calc(12px*var(--font-scale));color:var(--muted);margin-bottom:8px}',
    '.news-pin{display:inline-block;padding:2px 8px;border-radius:999px;background:var(--accent);color:#fff;font-size:calc(11px*var(--font-scale));font-weight:var(--w-strong)}',
    '.news-cat{display:inline-block;padding:2px 8px;border-radius:999px;background:var(--soft);color:var(--ink);font-size:calc(11px*var(--font-scale));font-weight:var(--w-mid)}',
    '.news-card h3{font-size:calc(18px*var(--font-scale));margin-bottom:8px}',
    '.news-card p{font-size:calc(14.5px*var(--font-scale));color:var(--body);margin:0;white-space:pre-line}',

    /* visit */
    '.visit-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:18px;align-items:start}',
    '.addr{font-family:var(--font-heading);font-size:calc(22px*var(--font-scale));color:var(--ink);line-height:1.5;margin:6px 0 16px}',
    '.visit-actions{display:flex;gap:8px;flex-wrap:wrap}',
    '.info-list{list-style:none;margin:0;padding:0;display:grid;gap:12px}',
    '.info-list li{display:flex;justify-content:space-between;gap:14px;font-size:calc(13.5px*var(--font-scale));border-bottom:1px dashed var(--line);padding-bottom:10px}',
    '.info-list li:last-child{border:0;padding:0}',
    '.info-list span{color:var(--muted)}',
    '.info-list b{color:var(--ink);text-align:right;font-weight:var(--w-mid)}',
    '.map-card{position:relative;overflow:hidden;border-radius:var(--radius);border:1px solid var(--line);background:linear-gradient(150deg,#EAF0E6,#F6F2E7);min-height:230px;display:grid;place-items:center;text-align:center;padding:24px}',
    '.map-card:before{content:"";position:absolute;inset:0;background-image:linear-gradient(rgba(30,41,59,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(30,41,59,.06) 1px,transparent 1px);background-size:34px 34px}',
    '.map-card .pin{position:relative;font-size:calc(26px*var(--font-scale));margin-bottom:6px}',
    '.map-card b{position:relative;display:block;font-family:var(--font-heading);color:var(--ink);font-size:calc(15px*var(--font-scale))}',
    '.map-card small{position:relative;color:var(--muted);font-size:calc(12px*var(--font-scale))}',

    /* footer */
    '.site-foot{border-top:1px solid var(--line);background:var(--soft2);padding:34px 0 40px}',
    '.foot-in{max-width:1140px;margin:0 auto;padding:0 26px;display:flex;justify-content:space-between;gap:20px;flex-wrap:wrap;align-items:flex-start}',
    '.foot-in b{font-family:var(--font-heading);color:var(--ink);font-size:calc(15px*var(--font-scale))}',
    '.foot-in p{margin:4px 0 0;font-size:calc(12px*var(--font-scale));color:var(--muted);line-height:1.7}',
    '.foot-in .made{font-size:calc(11px*var(--font-scale));color:#9AA4B4;text-align:right}',
    '.site-toast{position:fixed;left:50%;bottom:26px;transform:translateX(-50%) translateY(14px);background:var(--deep);color:#fff;padding:11px 18px;border-radius:999px;font-size:calc(13px*var(--font-scale));font-weight:var(--w-mid);opacity:0;pointer-events:none;transition:.24s;z-index:60;box-shadow:0 16px 34px -18px rgba(15,23,42,.8)}',
    '.site-toast.is-on{opacity:1;transform:translateX(-50%)}',

    /* theme: navy */
    '[data-theme="navy"]{--bg:#F5F7FA;--soft:#EAF0F7;--soft2:#F9FBFD;--line:#DEE4EC;--body:#40506A;--muted:#6D7C93}',
    '[data-theme="navy"] .hero{background:linear-gradient(150deg,#16202F,#1E2E44 62%,#243449);border-bottom:0}',
    '[data-theme="navy"] .hero:before{background:radial-gradient(circle at 40% 40%,rgba(200,90,23,.5),rgba(0,0,0,0) 66%)}',
    '[data-theme="navy"] .hero h1,[data-theme="navy"] .hero .hero-sub{color:#F8FAFC}',
    '[data-theme="navy"] .hero .hero-sub{color:#C7D2E0}',
    '[data-theme="navy"] .hero .kicker{color:#F0B48C}',
    '[data-theme="navy"] .times li{background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.16);color:#DCE5F0}',
    '[data-theme="navy"] .times li b{color:#fff}',
    '[data-theme="navy"] .times li span{color:#F0B48C}',
    '[data-theme="navy"] .site-head{background:rgba(245,247,250,.9)}',

    /* theme: classic */
    '[data-theme="classic"]{--bg:#FBF9F3;--soft:#F2EDE0;--soft2:#FCFAF5;--line:#E1D8C4;--gold:#B08D4A;--radius:8px}',
    '[data-theme="classic"] .hero-in{grid-template-columns:1fr;text-align:center;padding:76px 26px 58px;max-width:860px}',
    '[data-theme="classic"] .hero h1{font-size:clamp(calc(30px*var(--font-scale)),3.6vw,calc(42px*var(--font-scale)))}',
    '[data-theme="classic"] .hero-sub{margin-left:auto;margin-right:auto}',
    '[data-theme="classic"] .hero-cta,[data-theme="classic"] .times{justify-content:center}',
    '[data-theme="classic"] .hero-card{max-width:520px;margin:8px auto 0;text-align:left}',
    '[data-theme="classic"] .hero:before{opacity:.5}',
    '[data-theme="classic"] .mark{border-radius:50%}',
    '[data-theme="classic"] .quick{grid-template-columns:repeat(2,1fr)}',
    '[data-theme="classic"] .bul-head-in{text-align:center;border-top:3px double var(--line)}',

    /* responsive */
    '@media (max-width:1120px){',
    '.head-in{padding:0 22px;min-height:72px;gap:18px}',
    '.brand small{display:none}',
    '.brand b{font-size:calc(16.5px*var(--font-scale))}',
    '.site-nav button{padding:8px 12px;font-size:calc(12.5px*var(--font-scale))}',
    '}',
    '@media (max-width:980px){',
    '.hero-in{grid-template-columns:1fr;gap:30px;padding:52px 22px 46px}',
    '.quick{grid-template-columns:repeat(2,1fr);padding:34px 22px 6px}',
    '.quick,.home-strip{max-width:none}',
    '.intro-grid,.bul-grid,.sermon-grid,.two-col,.visit-grid{grid-template-columns:1fr}',
    '.vision-grid{grid-template-columns:1fr}',
    '.worship-grid{grid-template-columns:1fr}',
    '.wrap,.foot-in{max-width:none;padding-left:20px;padding-right:20px}',
    '.head-in{flex-wrap:wrap;justify-content:flex-start;gap:8px 14px;padding:10px 20px 0;min-height:0}',
    '.brand{padding:6px 0 2px;flex:1 1 auto}',
    '.site-nav{order:3;flex:1 1 100%;flex-wrap:wrap;justify-content:flex-start;margin:2px 0 11px;padding:5px}',
    '.bul-body{padding:22px}',
    '.bul-head-in{padding:24px 22px 20px}',
    '.bul-photo{margin-left:-22px;margin-right:-22px}',
    '.order li{grid-template-columns:96px 1fr;row-gap:2px}',
    '.order .o-by{grid-column:2;font-size:calc(11.5px*var(--font-scale))}',
    '.card{padding:22px}',
    '.page{padding-bottom:52px}',
    '.foot-in .made{text-align:left}',
    '}',
    '@media (max-width:980px){',
    '.nav-drop{top:calc(100% + 7px);min-width:200px}',
    '.site-nav .nav-item:nth-last-child(-n+2)>.nav-drop{left:auto;right:0}',
    '}',
    '@media (max-width:820px){',
    '.greet-hero{grid-template-columns:1fr;gap:20px}',
    '.greet-photo{max-width:290px}',
    '.staff-grid{grid-template-columns:1fr}',
    '.staff-card{grid-template-columns:88px minmax(0,1fr);gap:14px;padding:16px}',
    '.staff-photo{width:88px;height:88px;font-size:calc(26px*var(--font-scale));border-radius:12px}',
    '}',
    '@media (max-width:560px){',
    '.quick{grid-template-columns:1fr;gap:10px}',
    '.hero h1{font-size:calc(27px*var(--font-scale))}',
    '.hero-card{padding:24px}',
    '.brand small{display:none}',
    '.head-in{padding:8px 16px 0}',
    '.mark{width:40px;height:40px;border-radius:12px;font-size:calc(13.5px*var(--font-scale))}',
    '.brand b{font-size:calc(15.5px*var(--font-scale))}',
    '.site-nav{margin-bottom:9px}',
    '.site-nav button{padding:7px 11px;font-size:calc(12px*var(--font-scale))}',
    '.test{display:none}',
    '.form-row{grid-template-columns:1fr}',
    '.hero-sub{font-size:calc(15px*var(--font-scale))}',
    '.times li{font-size:calc(11.5px*var(--font-scale));padding:6px 11px}',
    '}',

    /* print */
    '@media print{',
    'body{background:#fff}',
    '.site-head,.site-foot,.site-nav,.mobile-nav,.hero,.page-head,.bul-head .btn,.archive,.site-toast,.no-print{display:none !important}',
    '.panel{display:none !important}',
    '.panel[data-panel="bulletin"]{display:block !important}',
    '.site,.wrap{max-width:none;padding:0}',
    '.bul-grid{display:block}',
    '.bulletin{border:0;box-shadow:none;border-radius:0}',
    '.bul-body{padding:20px 0}',
    '.bul-head-in{padding:18px 0;background:none}',
    '.page{padding:0}',
    '}'
  ].join('\n');

  /* ── 본문 ─────────────────────────────────────────────── */
  function site(d) {
    var c = d.church || {};
    var rawBulletins = Array.isArray(d.bulletins) && d.bulletins.length
      ? d.bulletins.filter(function (x) { return x && x.status !== 'draft'; })
      : [d.bulletin || {}].concat(d.archive || []).filter(function (x) { return x && (x.title || x.date || (x.order && x.order.length)); });
    rawBulletins.sort(function (a, b2) {
      var da = String(a.date || ''), db = String(b2.date || '');
      if (da !== db) return db.localeCompare(da);
      return (b2.isPrimary ? 1 : 0) - (a.isPrimary ? 1 : 0);
    });
    var allBulletins = rawBulletins.length ? rawBulletins : [d.bulletin || {}];
    var b = allBulletins[0] || {};
    var archive = allBulletins.slice(1);
    var schedule = (d.schedule || []).filter(function (s) { return s && s.status !== 'draft'; });
    var sermons = (d.sermons || []).filter(function (s) { return s && s.status !== 'draft'; });
    var newsItems = (d.newsItems || []).filter(function (n) { return n && n.status !== 'draft' && (n.title || n.body); }).slice();
    newsItems.sort(function (a, b2) {
      if ((b2.pinned ? 1 : 0) !== (a.pinned ? 1 : 0)) return (b2.pinned ? 1 : 0) - (a.pinned ? 1 : 0);
      return String(b2.date || '').localeCompare(String(a.date || ''));
    });
    var publicMode = !!d.__publicMode;
    var inquiriesEnabled = !!c.inquiriesEnabled;

    var name = esc(c.name || '우리 교회');
    var nameEn = esc(c.nameEn || '');
    var initial = esc(c.initial || autoInitial(c.name));
    var tagline = esc(c.tagline || '말씀 위에 세워진 교회');
    var pastors = esc(c.pastors || '');
    var pastor = pastorShort(c.pastors);
    var siteUrl = c.website ? (/^https?:\/\//i.test(c.website) ? c.website : 'https://' + String(c.website).replace(/^\/+/, '')) : '';
    var services = (c.services || []).filter(function (s) { return s.name || s.time; });
    var edu = (c.edu || []).filter(function (s) { return s.name || s.time; });

    var navMap = {
      home: '홈', intro: '교회소개', worship: '예배안내', bulletin: '주보',
      news: '교회소식', schedule: '일정', sermon: '설교·영상', visit: '오시는 길'
    };
    var defaultOrder = ['home', 'intro', 'worship', 'bulletin', 'news', 'schedule', 'sermon', 'visit'];
    var orderList = Array.isArray(c.navOrder) && c.navOrder.length ? c.navOrder.slice() : defaultOrder.slice();
    defaultOrder.forEach(function (k) { if (orderList.indexOf(k) === -1) orderList.push(k); });
    var navAll = orderList.filter(function (k) { return navMap[k]; }).map(function (k) { return [k, navMap[k]]; });
    var navCfg = c.nav || {};
    var navItems = navAll.filter(function (n) { return navCfg[n[0]] !== false; });
    if (!navItems.length) navItems = [navAll[0]];

    /* 상단 메뉴마다의 하위 카테고리 (사용자가 직접 추가·삭제) */
    var navCats = c.navCats || {};
    function catsOf(key) {
      return (navCats[key] || []).filter(function (k) {
        return k && (String(k.title || '').trim() || String(k.body || '').trim());
      });
    }
    function cleanId(v) { return String(v || '').replace(/[^A-Za-z0-9_-]/g, ''); }

    function nav(extraClass) {
      return '<nav class="' + extraClass + '" role="tablist" aria-label="교회 홈페이지 메뉴">' +
        navItems.map(function (n) {
          var ks = catsOf(n[0]);
          var btn = '<button type="button" role="tab" data-go="' + n[0] + '" aria-selected="' +
            (n[0] === 'home' ? 'true' : 'false') + '"' + (ks.length ? ' aria-haspopup="true"' : '') + '>' + n[1] +
            (ks.length ? '<i class="nav-caret" aria-hidden="true">▾</i>' : '') + '</button>';
          if (!ks.length) return '<span class="nav-item">' + btn + '</span>';
          return '<span class="nav-item">' + btn + '<span class="nav-drop" role="menu">' +
            ks.map(function (k) {
              var label = esc(k.title || '카테고리');
              var sub = k.desc ? '<small>' + esc(k.desc) + '</small>' : '';
              if (k.builtin) {
                return '<button type="button" class="nav-cat" role="menuitem" data-anchor="' + n[0] +
                  '" data-anchor-to="' + esc(cleanId(k.builtin)) + '">' + label + sub + '</button>';
              }
              return '<button type="button" class="nav-cat" role="menuitem" data-cat="' + n[0] +
                '" data-cat-id="' + esc(cleanId(k.id)) + '">' + label + sub + '</button>';
            }).join('') + '</span></span>';
        }).join('') + '</nav>';
    }

    /* 홈 */
    var nextList = schedule.filter(function (s) { return s.title || s.date; }).slice(0, 3).map(function (s) {
      var meta = schedMeta(s);
      return '<li><time>' + esc(fmtDate(s.date, 'short')) + '</time><span>' + esc(s.title) +
        (meta ? ' <small style="color:var(--muted)">· ' + esc(meta) + '</small>' : '') + '</span></li>';
    }).join('');

    var bannerBg = '';
    if (c.bannerImage) {
      bannerBg = ' style="background-image:url(\'' + esc(c.bannerImage) + '\')"';
    } else if (c.bannerPreset === 'warm') {
      bannerBg = ' style="background-image:radial-gradient(circle at 20% 20%,rgba(200,90,23,.18),transparent 55%),radial-gradient(circle at 80% 70%,rgba(194,162,90,.20),transparent 50%)"';
    } else if (c.bannerPreset === 'sanctuary') {
      bannerBg = ' style="background-image:linear-gradient(135deg,rgba(30,41,59,.10),rgba(200,90,23,.12))"';
    }

    var home =
      '<section class="panel" data-panel="home">' +
        '<div class="hero' + (c.bannerImage ? ' has-banner' : '') + '"' + bannerBg + '><div class="hero-in">' +
          '<div class="hero-l">' +
            '<p class="kicker">Welcome · ' + (nameEn || name) + '</p>' +
            '<h1>' + tagline + '</h1>' +
            '<p class="hero-sub">' + (c.name ? esc(c.name) + '에' : '우리 교회에') + ' 오신 것을 환영합니다. ' +
              esc(c.welcome || '예배와 말씀, 다음 세대와 이웃이 함께 자라는 공동체입니다.') + '</p>' +
            '<div class="hero-cta">' +
              '<button type="button" class="btn btn-primary" data-go="bulletin">이번 주 주보 보기</button>' +
              '<button type="button" class="btn btn-ghost" data-go="visit">오시는 길</button>' +
            '</div>' +
            '<ul class="times">' + services.slice(0, 4).map(function (s) {
              return '<li><b>' + esc(s.name) + '</b><span>' + esc(s.time) + '</span></li>';
            }).join('') + '</ul>' +
          '</div>' +
          '<aside class="hero-card">' +
            '<div class="hc-top"><span>이번 주 말씀</span><em>' + esc(fmtDate(b.date, 'short')) + '</em></div>' +
            '<h3>' + esc(b.title || '이번 주 말씀') + '</h3>' +
            '<p class="ref">' + esc(b.ref || '') + '</p>' +
            '<p class="preacher">' + esc(b.preacher || pastors) + '</p>' +
            '<div class="hc-foot"><button type="button" data-go="sermon">설교 영상 →</button>' +
              '<button type="button" data-go="bulletin">주보 전체 →</button></div>' +
          '</aside>' +
        '</div></div>' +
        '<div class="quick">' +
          '<button type="button" class="qa" data-go="worship"><span class="q-ico">🕊</span><b>예배안내</b><small>주일 1·2·3부와 수요예배, 새벽기도회 시간</small></button>' +
          '<button type="button" class="qa" data-go="bulletin"><span class="q-ico">📄</span><b>모바일 주보</b><small>이번 주 예배 순서와 교회 소식, 지난 주보</small></button>' +
          '<button type="button" class="qa" data-go="news"><span class="q-ico">📢</span><b>교회소식</b><small>교회 공지와 이번 주 광고를 확인하세요</small></button>' +
          (inquiriesEnabled
            ? '<button type="button" class="qa" data-go="schedule"><span class="q-ico">✍</span><b>새가족 · 기도제목</b><small>문의와 기도제목을 교회에 남겨 주세요</small></button>'
            : '<button type="button" class="qa" data-go="sermon"><span class="q-ico">▶</span><b>설교 · 영상</b><small>주일 설교 말씀을 영상으로 다시 봅니다</small></button>') +
        '</div>' +
        '<div class="home-strip">' +
          '<div class="strip-head"><h2>다음 일정</h2><button type="button" data-go="schedule">전체 일정 →</button></div>' +
          '<ul class="next-list">' + (nextList || '<li>일정을 준비하고 있습니다.</li>') + '</ul>' +
        '</div>' +
      '</section>';

    /* 교회소개 */
    var vision = (c.vision || []).filter(function (v) { return v && (v.title || v.desc); }).map(function (v, i) {
      return '<div class="vision"><span class="v-n">0' + (i + 1) + '</span><h4>' + esc(v.title) + '</h4><p>' + esc(v.desc) + '</p></div>';
    }).join('');

    /* 교역자 인사 — 담임목사 사진 + 이름·직분 + 인사말 */
    var pName = String(c.pastorName || '').trim();
    var pRole = String(c.pastorRole || '').trim();
    var pastorLine = pName ? (pName + (pRole ? ' ' + pRole : '')) : '';
    if (!pastorLine) pastorLine = String(c.pastors || '').trim();
    var pastorSign = pastorLine;
    var greetPhoto = c.pastorPhoto
      ? '<figure class="greet-photo"><img src="' + esc(c.pastorPhoto) + '" alt="' + esc(pastorLine || '담임목사') + ' 사진"></figure>'
      : '';

    /* 섬기는 분들 — 사역자 사진·직분·연락처·소개글 */
    var staff = (c.staff || []).filter(function (s) { return s && (String(s.name || '').trim() || String(s.role || '').trim()); });
    function initialsOf(n) {
      var s = String(n || '').trim();
      if (!s) return '·';
      var ko = s.replace(/[^가-힣]/g, '');
      if (ko) return ko.slice(0, 1);
      return s.slice(0, 1).toUpperCase();
    }
    function staffCard(s) {
      var tel = String(s.phone || '').trim();
      var mail = String(s.email || '').trim();
      return '<article class="staff-card">' +
        '<div class="staff-photo">' +
          (s.photo ? '<img src="' + esc(s.photo) + '" alt="' + esc(s.name || '') + ' 사진">' : esc(initialsOf(s.name))) +
        '</div>' +
        '<div class="staff-body">' +
          '<span class="s-name">' + esc([s.name, s.role].filter(Boolean).join(' ')) + '</span>' +
          (s.nameEn ? '<span class="s-en">' + esc(s.nameEn) + '</span>' : '') +
          (s.duty ? '<p class="s-role">' + esc(s.duty) + '</p>' : '') +
          ((tel || mail) ? '<ul class="s-contact">' +
            (tel ? '<li><a href="tel:' + esc(tel.replace(/[^0-9+#]/g, '')) + '">☎ ' + esc(tel) + '</a></li>' : '') +
            (mail ? '<li><a href="mailto:' + esc(mail) + '">✉ ' + esc(mail) + '</a></li>' : '') +
          '</ul>' : '') +
          (s.note ? '<p class="s-note">' + esc(s.note).replace(/\n/g, '<br>') + '</p>' : '') +
        '</div></article>';
    }
    var staffSec = staff.length
      ? '<section class="staff-sec hm-anchor" id="hm-staff">' +
          '<div class="staff-head"><p class="kicker">섬기는 분들 · Our Staff</p><h3>' +
            esc(c.staffTitle || '함께 섬기는 사람들') + '</h3>' +
            (c.staffLede ? '<p>' + esc(c.staffLede) + '</p>' : '') + '</div>' +
          '<div class="staff-grid">' + staff.map(staffCard).join('') + '</div>' +
        '</section>'
      : '';

    var intro =
      '<section class="panel" data-panel="intro" hidden><div class="wrap page">' +
        '<div class="page-head"><p class="kicker">교회소개 · About</p><h2>' + tagline.replace(/\n/g, ' ') + '</h2>' +
          '<p class="lede">예배와 말씀, 다음 세대를 이 자리에서 세워 왔습니다.</p></div>' +
        '<article class="card greet-hero hm-anchor' + (greetPhoto ? '' : ' is-solo') + '" id="hm-greet">' +
          greetPhoto +
          '<div class="greet-body"><p class="kicker">교역자 인사</p>' +
            (pastorLine ? '<h3>' + esc(pastorLine) + '</h3>' : '') +
            (c.pastorRole && c.pastorName ? '<p class="g-role">' + esc(name) + ' ' + esc(c.pastorRole) + '</p>' : '') +
            paras(c.greeting || '') +
            (pastorSign ? '<p class="sign">' + esc(pastorSign) + ' 드림</p>' : '') +
          '</div></article>' +
        staffSec +
        '<article class="card" style="margin-top:22px"><p class="kicker">연락처</p>' +
          '<h3 style="font-size:calc(17px*var(--font-scale));margin-bottom:14px">' + name + '</h3>' +
          '<ul class="contact-list is-row">' +
            '<li><span>Address</span><b>' + esc(c.address || '') + '</b></li>' +
            '<li><span>Tel</span><b>' + esc(c.phone || '') + (c.phone2 ? ' · ' + esc(c.phone2) : '') + '</b></li>' +
            (c.denomination ? '<li><span>Denomination</span><b>' + esc(c.denomination) + '</b></li>' : '') +
            '<li><span>Worship</span><b>' + (services[1] ? esc(services[1].name + ' ' + services[1].time) : '') + '</b></li>' +
            (siteUrl ? '<li><span>Web</span><b><a href="' + esc(siteUrl) + '" target="_blank" rel="noopener" style="color:var(--accent)">' + esc(siteUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')) + '</a></b></li>' : '') +
          '</ul></article>' +
        (vision ? '<div class="vision-grid">' + vision + '</div>' : '') +
      '</div></section>';

    /* 예배안내 */
    var worship =
      '<section class="panel" data-panel="worship" hidden><div class="wrap page">' +
        '<div class="page-head"><p class="kicker">예배안내 · Worship</p><h2>예배로 초대합니다</h2>' +
          '<p class="lede">' + name + '의 예배 시간과 장소입니다. 처음 오시는 분도 편하게 오실 수 있습니다.</p></div>' +
        '<div class="worship-grid">' + services.map(function (s, i) {
          return '<div class="svc' + (i === 1 ? ' is-main' : '') + '"><h4>' + esc(s.name) + '</h4>' +
            '<p class="svc-time">' + esc(s.time) + '</p>' +
            '<p class="svc-place">' + esc(s.place || '') + '</p>' +
            (s.note ? '<p class="svc-note">' + esc(s.note) + '</p>' : '') + '</div>';
        }).join('') + '</div>' +
        (edu.length ? '<div class="edu"><h3>교육부서</h3><table><thead><tr><th>부서</th><th>시간</th><th>장소</th><th>비고</th></tr></thead><tbody>' +
          edu.map(function (e) {
            return '<tr><td>' + esc(e.name) + '</td><td>' + esc(e.time) + '</td><td>' + esc(e.place || '') + '</td><td>' + esc(e.note || '') + '</td></tr>';
          }).join('') + '</tbody></table></div>' : '') +
      '</div></section>';

    /* 주보 */
    function bulletinCard(item, idx) {
      var order = (item.order || []).filter(function (o) { return o && (o.part || o.body); }).map(function (o) {
        var part = o.part || '';
        var body = o.body || '';
        if (!body && /축도|축복/.test(part)) body = pastor;
        if (!body && /설교/.test(part)) body = item.title || '';
        if (!body && /찬송/.test(part) && item.hymns) body = item.hymns;
        var isSermon = /설교/.test(part);
        return '<li' + (isSermon ? ' class="is-sermon"' : '') + '>' +
          '<span class="o-part">' + esc(part) + '</span>' +
          '<span class="o-body">' + esc(body) + '</span>' +
          '<span class="o-by">' + esc(o.by || '') + '</span></li>';
      }).join('');
      var news = (item.news || []).map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('');
      return '<article class="bulletin" data-bul="' + idx + '"' + (idx === 0 ? '' : ' hidden') + '>' +
        (item.photo ? '<figure class="bul-photo"><img src="' + esc(item.photo) + '" alt="' + esc(item.date + ' 주보 사진') + '"></figure>' : '') +
        '<div class="bul-head-in"><p class="b-date">' + esc(fmtDate(item.date, 'full')) + ' 주보' +
          (item.serviceLabel ? '<span class="bul-badge">' + esc(item.serviceLabel) + '</span>' : '') +
          (item.isPrimary ? '<span class="bul-badge">대표</span>' : '') + '</p>' +
          '<h3>' + esc(item.title || '이번 주 말씀') + '</h3>' +
          '<p class="b-ref"><span class="b-reftext">' + esc(item.ref || '') + '</span>' + (item.preacher ? ' · ' + esc(item.preacher) : '') + '</p></div>' +
        '<div class="bul-body">' +
          (order ? '<section><h4>예배 순서</h4><ul class="order">' + order + '</ul></section>' : '') +
          (news ? '<section><h4>교회 소식</h4><ol class="news">' + news + '</ol></section>' : '') +
          (item.hymns ? '<section><h4>찬송</h4><p class="hymn-line"><b>' + esc(item.hymns) + '</b></p></section>' : '') +
        '</div></article>';
    }

    var arcButtons = allBulletins.map(function (item, i) {
      return '<li><button type="button" class="arc-btn" data-bul="' + i + '" aria-pressed="' + (i === 0) + '">' +
        '<span>' + esc(fmtDate(item.date, 'short')) +
          (item.serviceLabel ? '<em class="arc-badge">' + esc(item.serviceLabel) + '</em>' : '') +
          (item.isPrimary ? '<em class="arc-badge">대표</em>' : '') +
        '</span><small>' + esc(item.title || '') + '</small></button></li>';
    }).join('');

    var bulletin =
      '<section class="panel" data-panel="bulletin" hidden><div class="wrap page">' +
        '<div class="bul-head"><div class="page-head" style="padding-bottom:0"><p class="kicker">주보 · Bulletin</p><h2>이번 주 주보</h2>' +
          '<p class="lede">예배 순서와 교회 소식을 한 화면에 담았습니다. 인쇄해서 나누어도 좋습니다.</p></div>' +
          '<button type="button" class="btn btn-dark no-print" id="printBulletin">🖨 인쇄하기</button></div>' +
        '<div class="bul-grid"' + (allBulletins.length > 1 ? '' : ' style="grid-template-columns:1fr"') + '>' +
          '<div class="bul-stack">' + allBulletins.map(bulletinCard).join('') + '</div>' +
          (allBulletins.length > 1
            ? '<aside class="archive"><div class="card"><h4>지난 주보</h4><ul class="arc-list">' + arcButtons + '</ul>' +
              '<p class="hint">날짜를 누르면 이 자리에서 그 주 주보로 바뀝니다.</p></div></aside>'
            : '') +
        '</div>' +
      '</div></section>';

    /* 교회소식 */
    var newsCards = newsItems.map(function (n) {
      return '<article class="news-card' + (n.pinned ? ' is-pin' : '') + '">' +
        '<div class="news-meta">' +
          (n.pinned ? '<span class="news-pin">공지</span>' : '') +
          (n.category ? '<span class="news-cat">' + esc(n.category) + '</span>' : '') +
          (n.date ? '<time>' + esc(fmtDate(n.date, 'full')) + '</time>' : '') +
        '</div>' +
        '<h3>' + esc(n.title || '교회 소식') + '</h3>' +
        (n.body ? '<p>' + esc(n.body) + '</p>' : '') +
      '</article>';
    }).join('');
    var bNews = (b.news || []).filter(Boolean);
    var newsPanel =
      '<section class="panel" data-panel="news" hidden><div class="wrap page">' +
        '<div class="page-head"><p class="kicker">교회소식 · News</p><h2>함께 나누는 소식</h2>' +
          '<p class="lede">' + name + '의 주요 공지와 이번 주 주보 소식을 모아 봅니다.</p></div>' +
        '<div class="news-board">' +
          (newsCards || (bNews.length ? '' : '<article class="news-card"><p>등록된 교회 소식이 아직 없습니다.</p></article>')) +
          (bNews.length ? '<article class="news-card"><div class="news-meta"><span class="news-cat">이번 주 주보 광고</span>' +
            (b.date ? '<time>' + esc(fmtDate(b.date, 'full')) + '</time>' : '') +
            '</div><h3>주보 소식</h3><ol class="news" style="margin:8px 0 0;padding-left:20px">' +
            bNews.map(function (x) { return '<li style="margin-bottom:6px">' + esc(x) + '</li>'; }).join('') +
            '</ol></article>' : '') +
        '</div>' +
      '</div></section>';

    /* 설교 */
    var vid = ytId(c.youtube || '');
    var channel = !vid && isChannel(c.youtube || '');
    var videoBlock = vid
      ? '<div class="video-wrap"><iframe src="https://www.youtube.com/embed/' + vid +
        '" title="주일 설교 영상" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>'
      : '<div class="video-wrap"><div class="video-empty"><div><div class="play">▶</div><b>설교 영상을 연결해 주세요</b>' +
        '<small>' + (channel ? '유튜브 채널이 연결되어 있습니다.' : '유튜브 주소를 붙여넣으면 이 자리에 바로 재생됩니다.') + '</small></div></div></div>';

    var recent = sermons.map(function (s) {
      return '<li><b>' + esc(s.title) + '</b><small>' + esc(fmtDate(s.date, 'short')) + ' · ' + esc(s.ref) + ' · ' + esc(s.preacher || '') + '</small></li>';
    }).join('');

    var sermon =
      '<section class="panel" data-panel="sermon" hidden><div class="wrap page">' +
        '<div class="page-head"><p class="kicker">설교 · 영상</p><h2>말씀 영상</h2>' +
          '<p class="lede">주일 설교를 영상으로 다시 봅니다.</p></div>' +
        videoBlock +
        (publicMode
          ? (channel ? '<div style="margin-bottom:18px"><a class="btn btn-ghost btn-sm" href="' + esc(c.youtube) + '" target="_blank" rel="noopener">유튜브 채널 열기 →</a></div>' : '')
          : '<form class="connect no-print" id="ytForm"><input type="url" id="ytInput" placeholder="유튜브 링크를 붙여넣고 Enter (예: https://youtu.be/...)" value="' + esc(c.youtube || '') + '" aria-label="유튜브 링크">' +
              '<button type="submit" class="btn btn-ghost btn-sm">연결</button>' +
              (channel ? '<a class="btn btn-ghost btn-sm" href="' + esc(c.youtube) + '" target="_blank" rel="noopener">채널 열기</a>' : '') + '</form>') +
        '<div class="sermon-grid"' + (publicMode ? ' style="grid-template-columns:1fr"' : '') + '>' +
          (publicMode ? '' : '<div class="card"><h3>1분 쇼츠 만들기</h3><p>이번 주 말씀으로 쇼츠 제목과 SNS 문구를 만듭니다.</p>' +
            '<button type="button" class="btn btn-primary btn-sm" id="shortsBtn">문구 만들기</button>' +
            '<div class="shorts-out" id="shortsOut"></div></div>') +
          '<div class="card"><h3>최근 말씀</h3><ul class="recent-list">' + (recent || '<li><small>설교 기록을 준비하고 있습니다.</small></li>') + '</ul></div>' +
        '</div>' +
      '</div></section>';

    /* 일정·요청 */
    var sched = schedule.filter(function (s) { return s.title || s.date; }).map(function (s) {
      var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(s.date || ''));
      var md = m ? '<b>' + pad(+m[3]) + '</b>' + (+m[2]) + '월' : '<b>·</b>';
      var meta = schedMeta(s);
      return '<li><time>' + md + '</time><span><b class="t">' + esc(s.title) + '</b>' +
        '<small>' + esc([fmtDate(s.date, 'short'), meta].filter(Boolean).join(' · ')) + '</small></span></li>';
    }).join('');

    var schedulePanel =
      '<section class="panel" data-panel="schedule" hidden><div class="wrap page">' +
        '<div class="page-head"><p class="kicker">일정 · Schedule</p><h2>교회 일정</h2>' +
          '<p class="lede">예배와 모임, 사역 일정을 확인하실 수 있습니다.</p></div>' +
        '<div class="two-col"' + (inquiriesEnabled ? '' : ' style="grid-template-columns:1fr"') + '>' +
          '<div class="card"><h3 style="font-size:calc(18px*var(--font-scale));margin-bottom:14px">다가오는 일정</h3><ul class="sched">' + (sched || '<li><small>일정을 준비하고 있습니다.</small></li>') + '</ul></div>' +
          (inquiriesEnabled
            ? '<div class="card"><h3 style="font-size:calc(18px*var(--font-scale));margin-bottom:6px">새가족 · 기도제목</h3>' +
                '<p style="font-size:calc(13px*var(--font-scale));color:var(--muted)">남겨 주신 내용은 관리자 비공개 접수함으로 전달됩니다.</p>' +
                '<form class="form-grid" id="reqForm">' +
                  '<div class="form-row"><label>이름<input type="text" name="name" required placeholder="홍길동"></label>' +
                    '<label>연락처 (선택)<input type="tel" name="contact" placeholder="010-0000-0000"></label></div>' +
                  '<label>종류<select name="type"><option>새가족 등록</option><option>기도제목</option><option>예배·모임 문의</option><option>심방 요청</option></select></label>' +
                  '<label>남길 내용<textarea name="msg" required placeholder="하고 싶은 말씀을 적어 주세요."></textarea></label>' +
                  '<button type="submit" class="btn btn-primary">남기기</button>' +
                '</form>' +
                '<div id="reqList"></div>' +
              '</div>'
            : '') +
        '</div>' +
      '</div></section>';

    /* 오시는 길 */
    var visit =
      '<section class="panel" data-panel="visit" hidden><div class="wrap page">' +
        '<div class="page-head"><p class="kicker">오시는 길 · Visit</p><h2>이곳에서 만나요</h2></div>' +
        '<div class="visit-grid">' +
          '<div class="card"><p class="kicker">주소</p><p class="addr">' + esc(c.address || '주소를 입력해 주세요') + '</p>' +
            '<div class="visit-actions no-print">' +
              '<a class="btn btn-primary btn-sm" href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(c.address || c.name || '') + '" target="_blank" rel="noopener">🗺 구글 지도로 열기</a>' +
              '<button type="button" class="btn btn-ghost btn-sm" id="copyAddr">주소 복사</button>' +
            '</div>' +
            '<ul class="info-list" style="margin-top:22px">' +
              (c.phone ? '<li><span>대표 전화</span><b>' + esc(c.phone) + '</b></li>' : '') +
              (c.phone2 ? '<li><span>사무실</span><b>' + esc(c.phone2) + '</b></li>' : '') +
              (c.parking ? '<li><span>주차</span><b>' + esc(c.parking) + '</b></li>' : '') +
              (services[1] ? '<li><span>주일예배</span><b>' + esc(services[1].time + (services[1].place ? ' · ' + services[1].place : '')) + '</b></li>' : '') +
            '</ul></div>' +
          '<div><div class="map-card"><div><div class="pin">📍</div><b>' + name + '</b><small>' + esc(c.address || '') + '</small></div></div>' +
            '<p style="font-size:calc(12.5px*var(--font-scale));color:var(--muted);margin-top:12px">지도를 누르면 구글 지도에서 길찾기가 열립니다.</p></div>' +
        '</div>' +
      '</div></section>';

    /* 사용자가 추가한 카테고리 페이지 */
    function urlOf(v) {
      var s = String(v || '').trim();
      if (!s) return '';
      if (/^(https?:|mailto:|tel:)/i.test(s)) return s;
      return 'https://' + s.replace(/^\/+/, '');
    }
    var catPanels = '';
    navAll.forEach(function (n) {
      catsOf(n[0]).forEach(function (k, i) {
        if (k.builtin) return;
        var id = cleanId(k.id) || ('x' + i);
        var link = urlOf(k.link);
        catPanels +=
          '<section class="panel" data-panel="cat-' + id + '" data-parent="' + n[0] + '" hidden><div class="wrap page">' +
            '<div class="page-head"><p class="kicker">' + n[1] + '</p><h2>' + esc(k.title || '') + '</h2>' +
              (k.desc ? '<p class="lede">' + esc(k.desc) + '</p>' : '') + '</div>' +
            '<div class="card"><div class="cat-body">' + (paras(k.body || '') || '<p></p>') + '</div>' +
              (link ? '<p style="margin:18px 0 0"><a class="btn btn-primary btn-sm" href="' + esc(link) + '" target="_blank" rel="noopener">' + esc(k.linkLabel || '자세히 보기') + ' →</a></p>' : '') +
            '</div></div></section>';
      });
    });

    var footLines = [esc(c.address || ''), esc(c.phone || '')].filter(Boolean).join('<br>');
    var footWeb = siteUrl ? esc(siteUrl.replace(/^https?:\/\//, '').replace(/\/$/, '')) : '';

    return '<div class="site">' +
      '<header class="site-head"><div class="head-in">' +
        '<a class="brand" href="#" data-go="home">' +
          (c.logoImage
            ? '<span class="mark is-photo"><img src="' + esc(c.logoImage) + '" alt="' + name + ' 로고"></span>'
            : '<span class="mark">' + initial + '</span>') +
          '<span class="brand-txt"><b>' + name + '</b>' +
            (nameEn ? '<small>' + nameEn + '</small>' : '') + '</span></a>' +
        nav('site-nav') +
      '</div></header>' +
      '<main>' + home + intro + worship + bulletin + newsPanel + sermon + schedulePanel + visit + catPanels + '</main>' +
      '<footer class="site-foot"><div class="foot-in">' +
        '<div><b>' + name + '</b><p>' + footLines +
          (footWeb ? (footLines ? '<br>' : '') + '<a href="' + esc(siteUrl) + '" target="_blank" rel="noopener" style="color:var(--accent);text-decoration:none">' + footWeb + '</a>' : '') +
          (c.footerNote ? (footLines || footWeb ? '<br>' : '') + esc(c.footerNote) : '') +
        '</p></div>' +
        (c.hideCredit ? '' : '<p class="made">© ' + new Date().getFullYear() + ' ' + name + '<br>하베스터 주보·홈페이지 스튜디오로 제작</p>') +
      '</div></footer>' +
      '<div class="site-toast" id="siteToast" role="status" aria-live="polite"></div>' +
    '</div>';
  }

  /* ── 문서 내 스크립트 (실제 함수 — 문자열 조립 없이 소스 그대로 삽입) ── */
  function runtime() {
    var KEY_REQ = 'hm_church_requests_v1';
    var KEY_YT = 'hm_church_video_v1';

    function qa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

    function toast(t) {
      var el = document.getElementById('siteToast');
      if (!el) return;
      el.textContent = t;
      el.classList.add('is-on');
      clearTimeout(el.__t);
      el.__t = setTimeout(function () { el.classList.remove('is-on'); }, 2200);
    }

    function post() {
      try {
        if (window.parent && window.parent !== window) {
          window.parent.postMessage({ type: 'hm-site-height', h: Math.ceil(document.body.getBoundingClientRect().height) + 2 }, '*');
        }
      } catch (e) {}
    }

    var raf = 0;
    function postSoon() {
      if (raf) return;
      raf = requestAnimationFrame(function () { raf = 0; post(); });
    }

    function show(name, keepScroll) {
      var panel = document.querySelector('.panel[data-panel="' + name + '"]');
      qa('.panel').forEach(function (p) { p.hidden = p !== panel; });
      var parent = panel ? panel.getAttribute('data-parent') : '';
      qa('[role="tab"]').forEach(function (b) {
        var go = b.getAttribute('data-go');
        b.setAttribute('aria-selected', (go === name || (parent && go === parent)) ? 'true' : 'false');
      });
      qa('.nav-item.is-open').forEach(function (x) { x.classList.remove('is-open'); });
      if (!keepScroll) window.scrollTo({ top: 0, behavior: 'smooth' });
      if (name === 'schedule') renderReq();
      setTimeout(post, 60);
      setTimeout(post, 320);
    }

    function cleanId(v) { return String(v || '').replace(/[^A-Za-z0-9_-]/g, ''); }

    document.addEventListener('click', function (e) {
      /* 하단 메뉴: 다른 드롭다운은 닫기 */
      var item = e.target.closest('.nav-item');
      qa('.nav-item.is-open').forEach(function (x) { if (x !== item) x.classList.remove('is-open'); });

      /* 카테고리 → 그 카테고리 페이지 */
      var cat = e.target.closest('[data-cat]');
      if (cat) {
        e.preventDefault();
        show('cat-' + cleanId(cat.getAttribute('data-cat-id')));
        return;
      }

      /* 기본 카테고리 → 해당 구역으로 이동 */
      var an = e.target.closest('[data-anchor]');
      if (an) {
        e.preventDefault();
        var to = an.getAttribute('data-anchor-to');
        show(an.getAttribute('data-anchor'), true);
        var target = to ? document.getElementById(to) : null;
        if (target) {
          setTimeout(function () { target.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50);
        } else { window.scrollTo({ top: 0, behavior: 'smooth' }); }
        return;
      }

      /* 상단 메뉴: 터치 기기에서는 누르면 하위 목록이 열린다 */
      var g = e.target.closest('[data-go]');
      if (g) {
        e.preventDefault();
        if (item && item.querySelector('.nav-drop') && window.matchMedia && window.matchMedia('(hover: none)').matches) {
          item.classList.add('is-open');
        }
        show(g.getAttribute('data-go'));
        return;
      }

      var a = e.target.closest('.arc-btn');
      if (a) {
        var idx = a.getAttribute('data-bul');
        qa('.arc-btn').forEach(function (b) { b.setAttribute('aria-pressed', b === a ? 'true' : 'false'); });
        qa('.bulletin').forEach(function (card) { card.hidden = card.getAttribute('data-bul') !== idx; });
        setTimeout(post, 80);
        return;
      }

      var pr = e.target.closest('#printBulletin');
      if (pr) { show('bulletin'); setTimeout(function () { window.print(); }, 160); return; }

      var cp = e.target.closest('#copyAddr');
      if (cp) {
        var t = cp.getAttribute('data-addr') || '';
        if (navigator.clipboard) {
          navigator.clipboard.writeText(t).then(function () { toast('주소를 복사했습니다'); }, function () { toast(t); });
        } else { toast(t); }
        return;
      }
    });

    /* 지도 카드 클릭 → 구글 지도 */
    var map = document.querySelector('.map-card');
    if (map) {
      map.style.cursor = 'pointer';
      map.addEventListener('click', function () {
        var addr = (document.querySelector('.addr') || {}).textContent || '';
        window.open('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(addr), '_blank', 'noopener');
      });
    }

    /* 주소 복사 버튼에 주소 심기 */
    var ca = document.getElementById('copyAddr');
    if (ca) ca.setAttribute('data-addr', (document.querySelector('.addr') || {}).textContent || '');

    /* 유튜브 연결 */
    function embed(v) {
      var m = /(?:[?&]v=|\/shorts\/|\/embed\/|\/live\/|youtu\.be\/)([A-Za-z0-9_-]{11})/.exec(v || '');
      if (!m) return false;
      var wrap = document.querySelector('.video-wrap');
      if (!wrap) return false;
      wrap.innerHTML = '<iframe src="https://www.youtube.com/embed/' + m[1] +
        '" title="주일 설교 영상" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen style="width:100%;height:100%;border:0"></iframe>';
      postSoon();
      return true;
    }

    var yf = document.getElementById('ytForm');
    if (yf) {
      yf.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = (document.getElementById('ytInput') || {}).value || '';
        try { localStorage.setItem(KEY_YT, v.trim()); } catch (err) {}
        if (embed(v)) toast('설교 영상을 연결했습니다');
        else toast('유튜브 주소를 확인해 주세요');
      });
    }

    /* 1분 쇼츠 문구 */
    function copy(t, msg) {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(t).then(function () { toast(msg); }, function () { toast(t); });
      } else { toast(t); }
    }

    var sb = document.getElementById('shortsBtn');
    if (sb) {
      sb.addEventListener('click', function () {
        var h = document.querySelector('.hero-card h3');
        var r = document.querySelector('.bul-head-in .b-reftext');
        var n = document.querySelector('.brand b');
        var title = (h ? h.textContent : '이번 주 말씀') || '이번 주 말씀';
        var ref = (r ? r.textContent : '') || '';
        var church = (n ? n.textContent : '') || '';
        var out = document.getElementById('shortsOut');
        if (!out) return;
        var one = title + ' — ' + ref;
        var sns = one + '\n' + church + ' 주일예배\n이번 주 말씀 함께 나눠요.\n#주일예배 #말씀 #' + church.replace(/\s/g, '');
        out.innerHTML = '<div class="shorts-box">' + one.replace(/</g, '&lt;') + '</div>' +
          '<div class="shorts-actions"><button type="button" class="btn btn-ghost btn-sm" id="copyShorts">제목 복사</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" id="copySns">SNS 문구 복사</button></div>';
        var cs = document.getElementById('copyShorts');
        var cn = document.getElementById('copySns');
        if (cs) cs.addEventListener('click', function () { copy(one, '쇼츠 제목을 복사했습니다'); });
        if (cn) cn.addEventListener('click', function () { copy(sns, 'SNS 문구를 복사했습니다'); });
      });
    }

    /* 새가족·기도제목 요청 저장 */
    function esc(s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    }

    function read() {
      try { return JSON.parse(localStorage.getItem(KEY_REQ) || '[]') || []; }
      catch (e) { return []; }
    }

    function renderReq() {
      var box = document.getElementById('reqList');
      if (!box) return;
      var list = read();
      if (!list.length) {
        box.innerHTML = '<p class="req-empty">아직 남겨 주신 내용이 없습니다. 이 기기에만 저장됩니다.</p>';
        return;
      }
      box.innerHTML = '<p class="req-empty" style="margin-top:16px">목사님 확인용 · 이 기기에 저장된 요청</p><ul class="req-list">' +
        list.map(function (r) {
          return '<li><div class="req-meta"><b>' + esc(r.name) + ' · ' + esc(r.type) + '</b><span>' + esc(r.date) + '</span></div>' +
            '<p>' + esc(r.msg) + '</p>' +
            (r.contact ? '<div class="req-meta" style="margin:4px 0 0"><span>' + esc(r.contact) + '</span></div>' : '') +
            '</li>';
        }).join('') + '</ul>';
    }

    var rf = document.getElementById('reqForm');
    if (rf) {
      rf.addEventListener('submit', function (e) {
        e.preventDefault();
        var fd = new FormData(rf);
        var list = read();
        list.unshift({
          name: fd.get('name') || '',
          contact: fd.get('contact') || '',
          type: fd.get('type') || '',
          msg: fd.get('msg') || '',
          date: new Date().toLocaleDateString('ko-KR')
        });
        try { localStorage.setItem(KEY_REQ, JSON.stringify(list.slice(0, 30))); } catch (err) {}
        rf.reset();
        renderReq();
        toast('남겨 주셔서 감사합니다. 목사님이 확인합니다.');
        postSoon();
      });
    }

    /* 저장된 영상 복원 */
    try {
      var sv = localStorage.getItem(KEY_YT);
      var yt = document.getElementById('ytInput');
      if (sv && yt) {
        if (!yt.value) yt.value = sv;
        embed(sv);
      }
    } catch (e) {}

    renderReq();

    window.addEventListener('load', function () { post(); setTimeout(post, 300); });
    window.addEventListener('resize', postSoon);
    if (window.MutationObserver) {
      new MutationObserver(postSoon).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'src'] });
    }
    post();
  }

  /* ── 문서 조립 ────────────────────────────────────────── */
  function doc(d) {
    var c = d.church || {};
    ensureFonts(c);
    var accent = c.accent || '#C85A17';
    var theme = c.theme || 'ivory';
    var title = (c.name || '우리 교회') + ' · ' + (c.tagline || '').split('\n')[0].replace(/[,.\s]+$/, '');
    var desc = (c.tagline || '').replace(/\n/g, ' ') + ' — ' + (c.name || '') + ' ' + (c.address || '');
    var icon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="' +
      accent + '"/><text x="16" y="21.5" font-family="Georgia,serif" font-size="11" font-weight="700" fill="#fff" text-anchor="middle">' +
      esc(c.initial || autoInitial(c.name)) + '</text></svg>';

    return '<!DOCTYPE html>\n<html lang="ko" data-theme="' + esc(theme) + '" style="--accent:' + esc(accent) +
      ';--accent-2:' + esc(mix(accent, '#FFFFFF', 0.28)) + ';--accent-soft:' + esc(mix(accent, '#FFFFFF', 0.88)) + '">\n' +
      '<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>' + esc(title) + '</title>\n' +
      '<meta name="description" content="' + esc(desc.slice(0, 180)) + '">\n' +
      '<meta property="og:title" content="' + esc(c.name || '') + '">\n' +
      '<meta property="og:description" content="' + esc((c.tagline || '').replace(/\n/g, ' ')) + '">\n' +
      '<link rel="icon" href="data:image/svg+xml,' + encodeURIComponent(icon) + '">\n' +
      '<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>\n' +
      '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n' +
      '<link rel="preconnect" href="https://hangeul.pstatic.net" crossorigin>\n' +
      fontHeadHTML(c) + '\n' +
      '<style>\n' + CSS + '\n' + fontVarsCSS(c) + '\n</style>\n</head>\n<body>\n' +
      site(d) + '\n<script>\n(' + runtime.toString() + ')();\n<\/script>\n</body>\n</html>';
  }

  window.HM_SITE = {
    doc: doc,
    esc: esc,
    fmtDate: fmtDate,
    ytId: ytId,
    isChannel: isChannel,
    mix: mix,
    css: CSS,
    siteHTML: site,
    runtime: runtime,
    autoInitial: autoInitial,
    pastorShort: pastorShort,
    schedMeta: schedMeta,
    /* 글꼴 */
    fonts: FONTS,
    sizes: FONT_SIZES,
    weights: FONT_WEIGHTS,
    presets: FONT_PRESETS,
    ensureFonts: ensureFonts,
    fontById: fontById,
    fontVarsCSS: fontVarsCSS,
    fontFacesCSS: fontFacesCSS,
    fontLinks: fontLinks,
    fontHeadHTML: fontHeadHTML,
    loadFonts: loadFonts,
    fontPickerHTML: fontPickerHTML,
    bindFontPicker: bindFontPicker
  };
})();
