/* =========================================================
   하베스터 주보·홈페이지 스튜디오 · app.js
   v20261209k
   ========================================================= */
(function () {
  'use strict';

  var KEY_DATA = 'hm_church_studio_v1';
  var KEY_THEME = 'hm_studio_theme';
  var MIGRATE_KEY = 'hm_church_fresh_v3';
  var STEPS = 8;

  /* ── 공유 링크(#c=…) 또는 성도 주소(?church=… / ?view=member)로 열렸다면 ── */
  var sharedData = null;
  try { sharedData = hmReadShare(); } catch (e) { sharedData = null; }
  if (sharedData) { hmRenderStandalone(sharedData, { publicMode: true }); return; }

  var qParams = new URLSearchParams(location.search || '');
  var qChurch = (qParams.get('church') || '').trim().toLowerCase();
  var qView = (qParams.get('view') || '').trim().toLowerCase();
  if (qChurch) {
    hmRenderMemberRemote(qChurch);
    return;
  }
  if (qView === 'member') {
    var localPub = null;
    try { localPub = JSON.parse(localStorage.getItem(KEY_DATA) || 'null'); } catch (e) {}
    hmRenderStandalone(localPub || { church: { name: '우리 교회' }, bulletins: [], schedule: [], sermons: [], newsItems: [] }, { publicMode: true });
    hmKeepAdminReturn();
    return;
  }

  /* ── 샘플 (세리토스 장로교회) ─────────────────────────── */
  var SP = window.HM_SAMPLE_PHOTOS || {};
  var SAMPLE = {
    church: {
      name: '세리토스 장로교회',
      nameEn: 'Cerritos Presbyterian Church',
      tagline: '말씀 위에 세워진 교회,\n다음 세대를 품는 교회',
      pastors: '박규성 담임목사 · 유효석 부목사',
      pastorName: '박규성',
      pastorRole: '담임목사',
      pastorPhoto: SP.pastor || '',
      welcome: '예배와 말씀, 다음 세대와 이웃이 함께 자라는 공동체입니다.',
      greeting: '참 잘 오셨습니다! 세리토스장로교회에 오신 여러분을 진심으로 환영합니다.\n\n' +
        '예수 그리스도의 구속의 사랑이 우리를 하나님 자녀 삼아 주셨고, 교회로 우리를 부르셔서 하나님의 사랑을 전하는 공동체가 되게 하여 주셨습니다.\n\n' +
        '하나님의 사랑과 계획 속에 저희 교회는 지역사회와 열방을 향한 복음의 통로로서 말씀과 기도의 터전 위에 세워졌으며, 지금도 복음의 행진을 계속해 나가고 있습니다.\n\n' +
        '오직 말씀과 기도로 영혼의 갈증을 해결해 줄 수 있는 샘터로서, 주님의 택한 백성들이 거룩한 삶으로 나아가 하나님의 나라를 든든히 세워가는 중추적인 역할을 감당하도록 저희 교회가 함께 하겠습니다.\n\n' +
        '세리토스장로교회에서 예수님을 만나고 그 은혜에 힘입어 하나님을 예배하는 예배자가 되어, 하나님께 영광 돌리는 하나님의 자녀들이 되시길 주님의 이름으로 축복합니다.',
      phone: '(562) 677-7777',
      phone2: '(562) 860-5451',
      address: '11841 178th St. Artesia, CA 90701',
      website: 'https://www.ilovecpc.com',
      slug: 'cpc',
      denomination: 'KAPC (미주한인예수교장로회)',
      bannerPreset: 'warm',
      bannerImage: '',
      inquiriesEnabled: false,
      navOrder: ['home', 'intro', 'worship', 'bulletin', 'news', 'schedule', 'sermon', 'visit'],
      nav: { home: true, intro: true, worship: true, bulletin: true, news: true, schedule: true, sermon: true, visit: true },
      parking: '본당 주차장 · ABC 주차장',
      theme: 'ivory',
      accent: '#C85A17',
      initial: 'CPC',
      services: [
        { name: '주일 1부', time: '주일 7:30 AM', place: '본당', note: '아침의 신선함과 함께 드리는 전통적 예배' },
        { name: '주일 2부', time: '주일 9:15 AM', place: '본당', note: '기도와 찬양, 거룩과 은혜가 충만한 예배' },
        { name: '주일 3부', time: '주일 11:00 AM', place: '본당', note: '성령의 능력을 경험하는 현대적 감각의 예배' },
        { name: 'Power Worship', time: '주일 1:45 PM', place: 'F.C 채플', note: '차세대를 위한 열린 예배' },
        { name: '수요예배', time: '수요일 7:00 PM', place: '본당', note: '말씀의 은혜가 풍성한 수요예배' },
        { name: '토요 새벽연합예배', time: '토요일 6:00 AM', place: '본당', note: '매월 둘째 토요일 · 선교사와 선교지를 위한 기도' },
        { name: '주중 새벽기도회', time: '월–금 5:45 AM', place: '본당', note: '한 주를 말씀으로 여는 새벽' }
      ],
      edu: [
        { name: '유아부 · 유치부', time: '주일 11:00 AM', place: 'Faith Center', note: '3세 – 7세' },
        { name: '아동부', time: '주일 11:00 AM', place: 'Faith Center 208호', note: '초등부' },
        { name: 'Youth', time: '주일 11:00 AM', place: 'Faith Center 208호', note: '중·고등부' }
      ],
      vision: [
        { title: '예배', desc: '영과 진리로 드리는 예배, 한자리에 모여 하나님을 높입니다.' },
        { title: '말씀', desc: '매일 본문 묵상과 새벽기도로 삶의 자리에서 말씀을 살아냅니다.' },
        { title: '다음 세대', desc: '아이와 청소년, 청년이 믿음 안에서 자라도록 함께 세웁니다.' }
      ],
      staffTitle: '함께 섬기는 사람들',
      staffLede: '말씀과 기도로 성도들을 섬기는 교역자와 사역자입니다.',
      staff: [
        { name: '유연일', role: '목사', nameEn: 'Rev. Yunill Yoo', duty: '행정 · 공동체',
          phone: '562-677-7834 ext.3107', email: 'yunill@ilovecpc.com', photo: SP.staff1 || '',
          note: '교회 행정과 공동체 사역을 맡아 섬기고 있습니다.' },
        { name: '유호석', role: '목사', nameEn: 'Rev. Hyoseok Ryu', duty: '2부찬양대 · 공동체 · 늘푸른대학',
          phone: '562-677-7832 ext.3124', email: 'heaven0115@ilovecpc.com', photo: SP.staff2 || '',
          note: '매일성경 묵상과 늘푸른대학, 찬양 사역을 함께하고 있습니다.' },
        { name: '박석영', role: '목사', nameEn: 'Rev. Sukyoung Park', duty: '선교 · 경배와찬양',
          phone: '562-677-7777 ext.1111', email: 'psyspt08@ilovecpc.com', photo: SP.staff3 || '',
          note: '선교와 경배와찬양 사역을 섬깁니다.' },
        { name: '김성미', role: '전도사', nameEn: 'Sungmee Kim', duty: '영아부 · CPC Preschool',
          phone: '562-246-0360', email: 'hismkim@gmail.com', photo: '',
          note: '영아부와 프리스쿨에서 아이들을 섬깁니다.' }
      ],
      navCats: {
        intro: [
          { id: 'greeting', title: '교역자 인사', desc: '담임목사 인사말과 사진', builtin: 'hm-greet' },
          { id: 'staff', title: '섬기는 분들', desc: '교역자·사역자 소개와 연락처', builtin: 'hm-staff' },
          { id: 'newfamily', title: '새가족 안내', desc: '처음 오신 분을 위한 안내',
            body: '처음 오신 분을 주님의 이름으로 환영합니다.\n\n예배 후 새가족실에서 등록을 도와드리고, 한 주에 한 번 새가족을 위한 자리를 마련합니다. 편하게 사무실로 문의해 주세요.',
            link: 'https://www.ilovecpc.com', linkLabel: '새가족 안내 보기' }
        ]
      },
      youtube: ''
    },
    bulletin: {
      date: '2026-12-13',
      title: '기다림이 부르는 질문',
      ref: '마태복음 11:2–11',
      preacher: '박규성 목사',
      hymns: '찬 102장 · 찬 94장 · 찬 96장',
      order: [
        { part: '예배로의 부름', body: '인도자' },
        { part: '찬송', body: '찬 102장 · 다함께' },
        { part: '기도', body: '기도자' },
        { part: '성경봉독', body: '마태복음 11:2–11' },
        { part: '설교', body: '기다림이 부르는 질문' },
        { part: '봉헌', body: '다함께' },
        { part: '축도', body: '박규성 목사' }
      ],
      news: [
        '오늘 오후 4시, 성탄절 칸타타 연습이 본당에서 있습니다.',
        '12월 24일(목) 오후 7시 성탄 전야예배, 25일(금) 오전 11시 성탄절 예배로 모입니다.',
        '새가족 등록은 예배 후 새가족실에서 도와드립니다.',
        '2027년 교회 달력이 준비되었습니다. 예배 후 사무실에서 받아 가세요.'
      ],
      photo: null
    },
    archive: [
      {
        date: '2026-12-06',
        title: '광야에서 부르는 노래',
        ref: '이사야 40:1–11',
        preacher: '박규성 목사',
        hymns: '찬 105장 · 찬 502장',
        order: [
          { part: '예배로의 부름', body: '인도자' },
          { part: '찬송', body: '찬 105장 · 다함께' },
          { part: '기도', body: '기도자' },
          { part: '성경봉독', body: '이사야 40:1–11' },
          { part: '설교', body: '광야에서 부르는 노래' },
          { part: '축도', body: '박규성 목사' }
        ],
        news: ['대강절 둘째 주일입니다. 마음의 길을 곧게 하십시오.', '전도회 월례회가 예배 후 각 방에서 있습니다.']
      },
      {
        date: '2026-11-29',
        title: '첫째 주일, 다시 시작하는 기도',
        ref: '이사야 64:1–9',
        preacher: '박규성 목사',
        hymns: '찬 100장 · 찬 95장',
        order: [
          { part: '예배로의 부름', body: '인도자' },
          { part: '찬송', body: '찬 100장 · 다함께' },
          { part: '성경봉독', body: '이사야 64:1–9' },
          { part: '설교', body: '첫째 주일, 다시 시작하는 기도' },
          { part: '축도', body: '박규성 목사' }
        ],
        news: ['대강절 첫 주일, 성탄 장식 점등이 있습니다.']
      }
    ],
    schedule: [
      { date: '2026-12-13', title: '성탄절 칸타타', note: '오후 4시 · 본당' },
      { date: '2026-12-24', title: '성탄 전야예배', note: '오후 7시 · 본당' },
      { date: '2026-12-25', title: '성탄절 예배', note: '오전 11시 · 본당' },
      { date: '2026-12-31', title: '송구영신예배', note: '오후 7시 · 본당' },
      { date: '2027-01-04', title: '신년 첫 주일', note: '1부 · 2부 · 3부 예배' }
    ],
    sermons: [
      { date: '2026-12-13', title: '기다림이 부르는 질문', ref: '마태복음 11:2–11', preacher: '박규성 목사' },
      { date: '2026-12-06', title: '광야에서 부르는 노래', ref: '이사야 40:1–11', preacher: '박규성 목사' },
      { date: '2026-11-29', title: '첫째 주일, 다시 시작하는 기도', ref: '이사야 64:1–9', preacher: '박규성 목사' }
    ]
  };

  /* ── 새 교회(범용 기본값) — 세리토스 샘플 값이 하나도 들어가지 않는다 ── */
  function blank() {
    return {
      church: {
        name: '우리 교회', nameEn: '', tagline: '우리 교회에 오신 것을 환영합니다',
        slug: '', denomination: '', bannerPreset: 'warm', bannerImage: '', inquiriesEnabled: false,
        pastors: '', welcome: '예배와 말씀으로 함께 자라는 공동체입니다.',
        greeting: '우리 교회에 오신 것을 환영합니다.\n\n이 자리에서 함께 예배하고, 말씀으로 살아가며, 이웃을 사랑하는 공동체가 되기를 원합니다.',
        phone: '', phone2: '', address: '', website: '', parking: '', footerNote: '',
        logoImage: '',
        pastorName: '', pastorRole: '담임목사', pastorPhoto: '',
        staffTitle: '함께 섬기는 사람들', staffLede: '', staff: [], navCats: {},
        theme: 'ivory', accent: '#C85A17', initial: '',
        fontHeading: 'notoserif', fontBody: 'pretendard', fontSize: 'md', fontWeight: 'normal',
        services: [
          { name: '주일 1부', time: '주일 7:30 AM', place: '본당', note: '' },
          { name: '주일 2부', time: '주일 9:15 AM', place: '본당', note: '' },
          { name: '주일 3부', time: '주일 11:00 AM', place: '본당', note: '' },
          { name: '수요예배', time: '수요일 7:00 PM', place: '본당', note: '' },
          { name: '새벽기도회', time: '월–금 5:45 AM', place: '본당', note: '' }
        ],
        edu: [],
        vision: [
          { title: '예배', desc: '영과 진리로 드리는 예배' },
          { title: '말씀', desc: '날마다 말씀을 묵상하는 삶' },
          { title: '이웃', desc: '이웃을 사랑하며 섬기는 교회' }
        ],
        youtube: '',
        navOrder: ['home', 'intro', 'worship', 'bulletin', 'news', 'schedule', 'sermon', 'visit'],
        nav: { home: true, intro: true, worship: true, bulletin: true, news: true, schedule: true, sermon: true, visit: true }
      },
      bulletin: {
        date: todayISO(), title: '이번 주 말씀', ref: '', preacher: '',
        hymns: '',
        order: [
          { part: '예배로의 부름', body: '인도자', by: '' },
          { part: '찬송', body: '', by: '' },
          { part: '기도', body: '다함께', by: '' },
          { part: '성경봉독', body: '', by: '' },
          { part: '설교', body: '', by: '' },
          { part: '봉헌', body: '다함께', by: '' },
          { part: '축도', body: '', by: '' }
        ],
        news: [], photo: null
      },
      bulletins: [],
      newsItems: [],
      archive: [],
      schedule: [],
      sermons: [],
      publishState: { isPublished: false, slug: '', lastPublishedAt: '' }
    };
  }

  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function deepMerge(base, extra) {
    if (Array.isArray(base)) return Array.isArray(extra) ? extra : base;
    if (base && typeof base === 'object') {
      var out = {};
      Object.keys(base).forEach(function (k) {
        out[k] = k in (extra || {}) ? deepMerge(base[k], extra[k]) : base[k];
      });
      Object.keys(extra || {}).forEach(function (k) { if (!(k in out)) out[k] = extra[k]; });
      return out;
    }
    return extra === undefined || extra === null ? base : extra;
  }

  /* ── 상태 ─────────────────────────────────────────────── */
  var state = load();
  var draftDirty = false;   /* 빌더에서 고친 초안이 아직 홈페이지에 적용되지 않았는지 */
  var draft = clone(state.church);
  var draftBulletin = clone(state.bulletin);
  var answers = {};
  var stepIndex = 0;

  function load() {
    var base = blank();
    try {
      var raw = localStorage.getItem(KEY_DATA);
      if (!raw) return base;
      var saved = JSON.parse(raw);
      return migrate(deepMerge(base, saved && saved.data ? saved.data : saved));
    } catch (e) { return base; }
  }

  /* 다른 교회로 만든 홈페이지에 세리토스 샘플 값이 남아 있으면 한 번만 지운다
     (샘플과 완전히 같은 값일 때만 · 교회명이 세리토스일 때는 건드리지 않음) */
  function migrate(d) {
    try { if (localStorage.getItem(MIGRATE_KEY) === '1') return d; } catch (e) {}
    var c = d.church || {};
    var sample = SAMPLE.church;
    if ((c.name || '').trim() !== sample.name) {
      if (c.website === sample.website) c.website = '';
      if (c.phone2 === sample.phone2) c.phone2 = '';
      if (c.parking === sample.parking) c.parking = '';
      if (String(c.initial || '') === 'CPC') c.initial = '';
      if (Array.isArray(c.edu) && c.edu.length) {
        c.edu = c.edu.filter(function (e) {
          return !sample.edu.some(function (s) { return s.name === e.name && s.place === e.place; });
        });
      }
      var p = window.HM_SITE.pastorShort(c.pastors);
      var notSamplePastor = !/박규성/.test(c.pastors || '');
      var fixItem = function (item) {
        if (!item) return;
        if (notSamplePastor && item.preacher === '박규성 목사') item.preacher = p;
        (item.order || []).forEach(function (o) {
          if (notSamplePastor && o.body === '박규성 목사') o.body = p;
        });
        (item.news || []).forEach(function (n, i) {
          if (notSamplePastor && n === (SAMPLE.bulletin.news || [])[i]) item.news[i] = '';
        });
        if (item.news) item.news = item.news.filter(Boolean);
      };
      /* 샘플과 똑같은 주보·일정·지난주보는 그 교회의 것이 아니다 — 비운다 */
      var same = function (a, b) { return a && b && a.date === b.date && (a.title || '') === (b.title || ''); };
      if (same(d.bulletin, SAMPLE.bulletin)) d.bulletin = blank().bulletin;
      d.schedule = (d.schedule || []).filter(function (x) { return !(SAMPLE.schedule || []).some(function (y) { return same(x, y); }); });
      d.sermons = (d.sermons || []).filter(function (x) { return !(SAMPLE.sermons || []).some(function (y) { return same(x, y); }); });
      d.archive = (d.archive || []).filter(function (x) { return !(SAMPLE.archive || []).some(function (y) { return same(x, y); }); });
      fixItem(d.bulletin);
      (d.archive || []).forEach(fixItem);
      (d.schedule || []).forEach(function (s) {
        if (!s) return;
        if (!s.time && !s.place && s.note) {
          var parts = String(s.note).split('·');
          s.time = (parts[0] || '').trim();
          s.place = (parts.slice(1).join('·') || '').trim();
          s.note = '';
        }
        delete s.note;
      });
    }
    try { localStorage.setItem(MIGRATE_KEY, '1'); } catch (e) {}
    return d;
  }

  function save(silent) {
    try {
      localStorage.setItem(KEY_DATA, JSON.stringify({ app: 'hm-church-studio', v: 1, savedAt: new Date().toISOString(), data: state }));
      return true;
    } catch (e) {
      if (!silent) toast('저장 공간이 부족합니다. 사진을 지우고 다시 시도해 주세요.');
      return false;
    }
  }

  /* ── DOM · 유틸 ───────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  function qsa(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function nl2br(s) { return esc(s).replace(/\n/g, '<br>'); }

  var toastEl = $('toast');
  var toastTimer = 0;
  function toast(msg, html) {
    if (!toastEl) return;
    toastEl.innerHTML = html || esc(msg);
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-on'); }, 2600);
  }

  function fmtDate(iso, style) { return window.HM_SITE.fmtDate(iso, style); }

  function download(name, text, type) {
    var blob = new Blob([text], { type: type || 'text/html;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function slug(s) {
    return (String(s || 'church').replace(/[^\w가-힣-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '')) || 'church';
  }

  /* 적용된(저장된) 데이터 — 홈페이지 뷰 · 내려받기 · 공유 링크 */
  function ensureBulletins(d) {
    if (!Array.isArray(d.bulletins)) d.bulletins = [];
    if (!d.bulletins.length && (d.bulletin && (d.bulletin.title || d.bulletin.date))) {
      var first = clone(d.bulletin);
      first.id = first.id || ('bul-' + (first.date || todayISO()) + '-1');
      first.serviceLabel = first.serviceLabel || '주일 예배';
      first.isPrimary = first.isPrimary !== false;
      first.status = first.status || 'published';
      d.bulletins.push(first);
      (d.archive || []).forEach(function (a, i) {
        var x = clone(a);
        x.id = x.id || ('bul-' + (x.date || todayISO()) + '-' + (i + 2));
        x.serviceLabel = x.serviceLabel || '주일 예배';
        x.isPrimary = true;
        x.status = x.status || 'published';
        d.bulletins.push(x);
      });
    }
    return d.bulletins;
  }

  function fullData(publicMode) {
    ensureBulletins(state);
    return {
      __publicMode: !!publicMode,
      church: state.church,
      bulletin: state.bulletin,
      bulletins: state.bulletins || [],
      newsItems: state.newsItems || [],
      archive: state.archive || [],
      schedule: state.schedule || [],
      sermons: state.sermons || []
    };
  }

  /* 빌더에서 지금 고치는 중인 데이터 — 오른쪽 미리보기 */
  function draftData() {
    ensureBulletins(state);
    return {
      church: draft,
      bulletin: draftBulletin,
      bulletins: state.bulletins || [],
      newsItems: state.newsItems || [],
      archive: state.archive || [],
      schedule: state.schedule || [],
      sermons: state.sermons || []
    };
  }

  /* ── 테마 ─────────────────────────────────────────────── */
  function setTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    if (window.HM_SITE) { /* preview follows site, not app */ }
    var btn = $('themeBtn');
    if (btn) {
      btn.textContent = t === 'dark' ? '☀' : '☾';
      btn.setAttribute('aria-label', t === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환');
      btn.title = t === 'dark' ? '라이트 모드' : '다크 모드';
    }
    try { localStorage.setItem(KEY_THEME, t); } catch (e) {}
  }
  var savedTheme = null;
  try { savedTheme = localStorage.getItem(KEY_THEME); } catch (e) {}
  setTheme(savedTheme || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  $('themeBtn').addEventListener('click', function () {
    setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
  });

  /* ── 화면 전환 ────────────────────────────────────────── */
  var currentView = 'start';
  function setView(name, push) {
    if (!name) name = 'start';
    var prevView = currentView;
    currentView = name;
    qsa('.view').forEach(function (v) { v.hidden = v.getAttribute('data-view') !== name; });
    qsa('.views button').forEach(function (b) {
      var on = b.getAttribute('data-view') === name;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if (name === 'site') { commitDraft(); renderSite(); }
    if (name === 'admin') {
      commitDraft();
      refreshAll(true);
      try { if (window.HM_ADMIN) window.HM_ADMIN.render(); } catch (e) {}
    }
    if (name === 'fields') {
      commitDraft();
      refreshAll(true);
      try { document.dispatchEvent(new Event('hm-fields-render')); } catch (e) {}
    }
    if (name === 'builder') {
      /* 세부 편집에서 직접 고친 값이 있으면 빌더의 초안을 그것으로 맞춘다 */
      if (prevView === 'fields') {
        draft = clone(state.church);
        draftBulletin = clone(state.bulletin);
        draftDirty = false;
      }
      renderStep();
    }
    if (name === 'bulletin') renderMini();
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (push !== false) {
      var h = '#' + (name === 'start' ? 'start' : name);
      if (location.hash !== h) {
        try { history.replaceState(null, '', location.pathname + location.search + h); } catch (e) { location.hash = h; }
      }
    }
  }

  qsa('[data-view]').forEach(function (b) {
    if (b.tagName !== 'BUTTON') return;
    b.addEventListener('click', function () { setView(b.getAttribute('data-view')); });
  });
  qsa('[data-go]').forEach(function (b) {
    b.addEventListener('click', function (e) {
      e.preventDefault();
      setView(b.getAttribute('data-go'));
    });
  });
  qsa('[data-nav]').forEach(function (a) {
    a.addEventListener('click', function (e) { e.preventDefault(); setView(a.getAttribute('data-nav')); });
  });

  /* ── 랜딩 목업 ────────────────────────────────────────── */
  function renderMock() {
    var c = state.church;
    var b = state.bulletin;
    var set = function (id, v) { var el = $(id); if (el) el.textContent = v; };
    if (c.website) set('mockUrl', c.website.replace(/^https?:\/\//, '').replace(/\/$/, ''));
    var tag = $('mockTagline');
    if (tag && c.tagline) tag.textContent = c.tagline;
    if (c.name) set('mockName', [c.name, c.address].filter(Boolean).join(' · '));
    if (c.name) set('mockPhoneName', c.name);
    if (b.date) set('mockPhoneDate', fmtDate(b.date, 'full') + ' 주보');
    if (b.title) set('mockPhoneTitle', b.title);
    var pref = [b.ref, b.preacher].filter(Boolean).join(' · ');
    if (pref) set('mockPhoneRef', pref);
    var chips = $('mockChips');
    if (chips) {
      chips.innerHTML = (c.services || []).slice(0, 3).map(function (s) {
        return '<span>' + esc(s.name + ' ' + s.time) + '</span>';
      }).join('');
    }
  }

  /* ── 라이브 사이트 ────────────────────────────────────── */
  var siteFrame = $('siteFrame');
  var siteDocUrl = null;

  function siteDocHTML() { return window.HM_SITE.doc(fullData(true)); }

  function renderSite() {
    if (!siteFrame) return;
    siteFrame.srcdoc = siteDocHTML();
  }

  window.addEventListener('message', function (e) {
    var d = e.data || {};
    if (d.type !== 'hm-site-height' || !d.h) return;
    qsa('iframe[data-autosize="1"]').forEach(function (f) {
      if (f.contentWindow === e.source) {
        f.style.height = Math.max(620, Math.min(12000, Math.round(d.h))) + 'px';
      }
    });
  });

  $('editSiteBtn').addEventListener('click', function () { setView('builder'); });
  $('downloadSiteBtn').addEventListener('click', function () {
    download('index.html', siteDocHTML());
    toast('index.html 을 내려받았습니다. 그대로 서버에 올리면 됩니다.');
  });
  $('openSiteBtn').addEventListener('click', function () {
    var blob = new Blob([siteDocHTML()], { type: 'text/html;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var w = window.open(url, '_blank');
    if (!w) toast('새 창이 막혔습니다. 브라우저의 팝업 허용을 확인해 주세요.');
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  });

  /* ── 상단 메뉴 카테고리 — 홈페이지 화면에서 바로 추가·수정·삭제 ──
     (스튜디오 화면 전용 · #c= 공유 링크와 내려받은 index.html 에는 들어가지 않는다) */
  var MENU_ALL = [
    ['home', '홈'], ['intro', '교회소개'], ['worship', '예배안내'],
    ['bulletin', '주보'], ['news', '교회소식'], ['schedule', '일정'], ['sermon', '설교·영상'], ['visit', '오시는 길']
  ];

  function menuLabel(id) {
    for (var i = 0; i < MENU_ALL.length; i++) if (MENU_ALL[i][0] === id) return MENU_ALL[i][1];
    return id;
  }
  function navCatList(menu) {
    var c = state.church;
    if (!c.navCats || typeof c.navCats !== 'object') c.navCats = {};
    if (!Array.isArray(c.navCats[menu])) c.navCats[menu] = [];
    return c.navCats[menu];
  }
  function catAlive(k) { return k && (String(k.title || '').trim() || String(k.body || '').trim()); }
  function newCatId() {
    var used = {};
    Object.keys(state.church.navCats || {}).forEach(function (m) {
      (state.church.navCats[m] || []).forEach(function (k) { if (k && k.id) used[k.id] = 1; });
    });
    var id;
    do { id = 'c' + Date.now().toString(36).slice(-4) + Math.floor(Math.random() * 46656).toString(36); } while (used[id]);
    return id;
  }
  function navCatCount(menu) { return navCatList(menu).filter(catAlive).length; }

  function renderNavCatChips() {
    var box = $('navCatChips');
    if (!box) return;
    box.innerHTML = '';
    MENU_ALL.forEach(function (m) {
      var on = (state.church.nav || {})[m[0]] !== false;
      var n = navCatCount(m[0]);
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'nbc-chip' + (on ? '' : ' is-off');
      b.innerHTML = '<span>' + esc(m[1]) + '</span><b>' + (n || '＋') + '</b>';
      b.title = m[1] + ' 메뉴 카테고리 편집' + (on ? '' : ' (지금은 꺼진 메뉴)');
      b.addEventListener('click', function () { openCatModal(m[0]); });
      box.appendChild(b);
    });
  }

  var catMenu = 'intro';
  function openCatModal(menu) {
    catMenu = menu || 'intro';
    $('catTitle').textContent = menuLabel(catMenu) + ' 메뉴';
    renderCatRows();
    $('catModal').hidden = false;
    document.body.classList.add('modal-open');
  }
  function closeCatModal() {
    var m = $('catModal');
    if (m) m.hidden = true;
    document.body.classList.remove('modal-open');
  }
  function catChanged() {
    save(true);
    if (draft) draft.navCats = clone(state.church.navCats || {});
    refreshAll();
    renderNavCatChips();
  }
  function cel(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function renderCatRows() {
    var box = $('catRows');
    if (!box) return;
    box.innerHTML = '';
    var list = navCatList(catMenu);
    if (!list.length) {
      box.appendChild(cel('p', 'cat-empty', '아직 카테고리가 없습니다 — 아래 「＋ 카테고리 추가」를 누르면 상단 메뉴에 하위 항목이 생깁니다.'));
    }
    list.forEach(function (k, idx) {
      var row = cel('div', 'cat-row');
      var top = cel('div', 'cat-row-top');
      var ti = document.createElement('input');
      ti.type = 'text';
      ti.className = 'cat-in is-title';
      ti.value = k.title || '';
      ti.placeholder = '카테고리 이름 (예: 새가족 안내)';
      ti.setAttribute('aria-label', '카테고리 이름');
      ti.addEventListener('input', function () { k.title = ti.value; catChanged(); });
      top.appendChild(ti);
      if (k.builtin) top.appendChild(cel('span', 'cat-badge', '기본 · 구역 이동'));
      var del = cel('button', 'fdel', '✕');
      del.type = 'button';
      del.title = '이 카테고리 삭제';
      del.setAttribute('aria-label', '이 카테고리 삭제');
      del.addEventListener('click', function () {
        if (catAlive(k) && !window.confirm('「' + (k.title || '이 카테고리') + '」를 지울까요? 되돌릴 수 없습니다.')) return;
        list.splice(idx, 1);
        catChanged();
        renderCatRows();
      });
      top.appendChild(del);
      row.appendChild(top);

      var de = document.createElement('input');
      de.type = 'text';
      de.className = 'cat-in';
      de.value = k.desc || '';
      de.placeholder = '한 줄 설명 (선택 — 메뉴 목록에 작게 표시)';
      de.setAttribute('aria-label', '한 줄 설명');
      de.addEventListener('input', function () { k.desc = de.value; catChanged(); });
      row.appendChild(de);

      if (k.builtin) {
        row.appendChild(cel('p', 'cat-note', '이 항목은 ' +
          (k.builtin === 'hm-greet' ? '「교역자 인사」' : k.builtin === 'hm-staff' ? '「섬기는 분들」' : '해당') +
          ' 구역으로 이동합니다. 내용은 세부 편집에서 고칩니다.'));
      } else {
        var body = document.createElement('textarea');
        body.className = 'cat-in';
        body.rows = 4;
        body.value = k.body || '';
        body.placeholder = '내용 — 빈 줄로 문단을 나눕니다';
        body.setAttribute('aria-label', '카테고리 내용');
        body.addEventListener('input', function () { k.body = body.value; catChanged(); });
        row.appendChild(body);
        var link = document.createElement('input');
        link.type = 'url';
        link.className = 'cat-in';
        link.value = k.link || '';
        link.placeholder = '링크 (선택)  https://...';
        link.setAttribute('aria-label', '링크');
        link.addEventListener('input', function () { k.link = link.value; catChanged(); });
        row.appendChild(link);
      }
      box.appendChild(row);
    });
  }

  if ($('navCatBtn')) $('navCatBtn').addEventListener('click', function () {
    var strip = $('navCatStrip');
    if (!strip) return;
    strip.hidden = !strip.hidden;
    if (!strip.hidden) { renderNavCatChips(); strip.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
  });
  if ($('catAdd')) $('catAdd').addEventListener('click', function () {
    var list = navCatList(catMenu);
    list.push({ id: newCatId(), title: '새 카테고리', desc: '', body: '', link: '' });
    catChanged();
    renderCatRows();
    var all = $('catRows').querySelectorAll('.cat-in.is-title');
    var last = all[all.length - 1];
    if (last) { last.focus(); last.select(); }
  });
  qsa('#catModal [data-cat-close]').forEach(function (b) { b.addEventListener('click', closeCatModal); });
  if ($('catGotoFields')) $('catGotoFields').addEventListener('click', function () {
    closeCatModal();
    setView('fields');
    try { if (window.HM_FIELDS) window.HM_FIELDS.group('nav'); } catch (e) {}
  });

  /* ── 빌더: 단계 정의 (신규 교회 설정 8단계) ──────────────── */
  var STEP_DEFS = [
    { key: 'name', q: '교회 이름을 알려 주세요.', hint: '홈페이지 가장 위에 크게 들어갑니다 · 영문명은 선택' },
    { key: 'slug', q: '성도들이 접속할 홈페이지 주소를 정해 주세요.', hint: '영문 소문자·숫자·하이픈(-) 3자 이상 (예: cpc, grace-church)' },
    { key: 'contact', q: '교회 주소와 대표 전화번호를 알려 주세요.', hint: '오시는 길 · 구글 지도에 쓰입니다' },
    { key: 'services', q: '예배 시간을 확인해 주세요.', hint: '행을 추가하거나 삭제할 수 있습니다' },
    { key: 'pastors', q: '담임목사님과 교역자분들을 알려 주세요.', hint: '예) 박규성 담임목사 · 유효석 부목사' },
    { key: 'denomination', q: '소속 교단을 알려 주세요.', hint: '교회소개와 홈페이지 하단에 함께 안내됩니다 (선택)' },
    { key: 'tagline', q: '교회의 한 줄 표어나 비전을 알려 주세요.', hint: '히어로 문장이 됩니다 · Enter 로 다음' },
    { key: 'design', q: '마지막으로, 디자인(템플릿·대표색·로고 글자)을 골라 주세요.', hint: '오른쪽 미리보기에서 바로 확인됩니다' }
  ];

  var chatLog = $('chatLog');
  var chatFields = $('chatFields');
  var chatQ = $('chatQ');
  var stepNow = $('stepNow');
  var stepDots = $('stepDots');
  var nextBtn = $('nextBtn');
  var prevBtn = $('prevBtn');

  function buildDots() {
    stepDots.innerHTML = '';
    for (var i = 0; i < STEPS; i++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('aria-label', (i + 1) + '단계로 이동');
      b.dataset.i = i;
      b.addEventListener('click', function () {
        stepIndex = Number(this.dataset.i);
        renderStep();
      });
      stepDots.appendChild(b);
    }
  }

  function answerText(i) {
    var key = STEP_DEFS[i].key;
    var c = draft;
    if (key === 'name') return c.name || '(이름 없음)';
    if (key === 'slug') return c.slug ? ('?church=' + c.slug) : '(주소 미정)';
    if (key === 'contact') return [c.address, c.phone].filter(Boolean).join(' · ') || '(미입력)';
    if (key === 'services') {
      var list = (c.services || []).filter(function (s) { return s.name || s.time; });
      return list.slice(0, 3).map(function (s) { return s.name + ' ' + s.time; }).join(' · ') +
        (list.length > 3 ? ' 외 ' + (list.length - 3) + '개' : '');
    }
    if (key === 'pastors') return c.pastors || '(교역자 미입력)';
    if (key === 'denomination') return c.denomination || '(교단 미입력)';
    if (key === 'tagline') return (c.tagline || '').replace(/\n/g, ' ');
    if (key === 'design') return (({ ivory: '따뜻한 아이보리', navy: '모던 네이비', classic: '클래식 세리토스' })[c.theme] || c.theme) + ' · ' + (c.accent || '') + ' · ' + (c.initial || '') +
      ' · ' + ((window.HM_SITE.fontById(c.fontHeading) || {}).name || '기본') + ' 제목 · ' + ((window.HM_SITE.fontById(c.fontBody) || {}).name || '기본') + ' 본문';
    return '';
  }

  function renderChat() {
    var html = '';
    if (stepIndex === 0) {
      html += '<div class="msg msg-q"><span class="av" aria-hidden="true">✝</span><div class="bubble">안녕하세요. 8단계 질문에 한 줄씩 답하면 홈페이지가 완성됩니다. 오른쪽 미리보기가 바로 바뀌니 편하게 적어 주세요.</div></div>';
    }
    for (var i = 0; i < Math.min(stepIndex, STEPS); i++) {
      html += '<div class="msg msg-q"><span class="av" aria-hidden="true">✝</span><div class="bubble">' + esc(STEP_DEFS[i].q) + '</div></div>';
      html += '<div class="msg msg-a"><span class="av" aria-hidden="true">나</span><div class="bubble">' + nl2br(answerText(i)) + '</div></div>';
    }
    if (stepIndex < STEPS) {
      html += '<div class="msg msg-q"><span class="av" aria-hidden="true">✝</span><div class="bubble">' + esc(STEP_DEFS[stepIndex].q) + '</div></div>';
    } else {
      html += '<div class="msg msg-q"><span class="av" aria-hidden="true">✝</span><div class="bubble">홈페이지가 완성되었습니다. 오른쪽 미리보기를 확인하고 <b>적용하기</b>를 눌러 주세요.</div></div>';
    }
    chatLog.innerHTML = html;
    chatLog.scrollTop = chatLog.scrollHeight;
    stepNow.textContent = String(Math.min(stepIndex + 1, STEPS));
    qsa('button', stepDots).forEach(function (b, i) {
      b.className = i < stepIndex ? 'is-done' : (i === stepIndex ? 'is-now' : '');
    });
  }

  function chips(list, fn) {
    var box = document.createElement('div');
    box.className = 'chips';
    list.forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = t;
      b.addEventListener('click', function () { fn(t); });
      box.appendChild(b);
    });
    return box;
  }

  function previewRefresh() {
    draftDirty = true;
    clearTimeout(previewRefresh.__t);
    previewRefresh.__t = setTimeout(function () {
      var f = $('builderPreview');
      if (f) f.srcdoc = window.HM_SITE.doc(draftData());
      renderMock();
    }, 300);
  }

  function renderStep() {
    renderChat();
    chatFields.innerHTML = '';
    var def = STEP_DEFS[stepIndex];
    var c = draft;
    window.HM_SITE.ensureFonts(c);
    var f;

    if (stepIndex >= STEPS) {
      chatQ.textContent = '완성되었습니다';
      var done = document.createElement('div');
      done.className = 'done-banner';
      done.innerHTML = '<b>' + esc(c.name || '우리 교회') + '</b> 홈페이지가 준비되었습니다.<br>' +
        '적용하면 <b>우리 교회 홈페이지</b> 화면에 그대로 반영되고, <b>index.html</b>로 내려받아 배포할 수 있습니다.';
      chatFields.appendChild(done);
      nextBtn.textContent = '홈페이지 보기';
      nextBtn.disabled = false;
      prevBtn.disabled = false;
      $('chatHint').textContent = '언제든 점을 눌러 다시 고칠 수 있습니다';
      return;
    }

    chatQ.textContent = def.q;
    $('chatHint').textContent = def.hint || 'Enter 로 다음 단계';
    nextBtn.textContent = stepIndex === STEPS - 1 ? '완료' : '다음 →';
    nextBtn.disabled = false;
    prevBtn.disabled = stepIndex === 0;

    if (def.key === 'name') {
      var row = document.createElement('div');
      row.className = 'field-row';
      f = document.createElement('input');
      f.type = 'text'; f.id = 'fName'; f.placeholder = '교회 이름 (예: 세리토스 장로교회)'; f.value = c.name || '';
      f.addEventListener('input', function () { c.name = f.value; previewRefresh(); });
      var f2 = document.createElement('input');
      f2.type = 'text'; f2.id = 'fName2'; f2.placeholder = '영문명 (선택)'; f2.value = c.nameEn || '';
      f2.addEventListener('input', function () { c.nameEn = f2.value; previewRefresh(); });
      row.appendChild(f); row.appendChild(f2);
      chatFields.appendChild(row);
      chatFields.appendChild(chips(['세리토스 장로교회', '우리 교회'], function (t) {
        f.value = t; c.name = t;
        if (t === '세리토스 장로교회') { c.nameEn = 'Cerritos Presbyterian Church'; f2.value = c.nameEn; }
        previewRefresh();
      }));
      setTimeout(function () { f.focus(); }, 60);
    }

    if (def.key === 'tagline') {
      f = document.createElement('textarea');
      f.id = 'fTagline'; f.rows = 2; f.placeholder = '한 줄 소개 (Enter 대신 줄바꿈은 Shift+Enter)';
      f.value = c.tagline || '';
      f.addEventListener('input', function () { c.tagline = f.value; previewRefresh(); });
      f.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('chatForm').requestSubmit(); } });
      chatFields.appendChild(f);
      chatFields.appendChild(chips(['말씀 위에 세워진 교회,\n다음 세대를 품는 교회', '예배가 살아 있는 교회', '이웃과 함께 걷는 교회'], function (t) {
        f.value = t; c.tagline = t; previewRefresh();
      }));
      setTimeout(function () { f.focus(); }, 60);
    }

    if (def.key === 'pastors') {
      f = document.createElement('input');
      f.type = 'text'; f.id = 'fPastors'; f.placeholder = '예) 홍길동 담임목사 · 김집사 전도사';
      f.value = c.pastors || '';
      f.addEventListener('input', function () {
        var before = window.HM_SITE.pastorShort(c.pastors);
        c.pastors = f.value;
        syncPastor(before);
        previewRefresh();
      });
      chatFields.appendChild(f);
      setTimeout(function () { f.focus(); }, 60);
    }

    if (def.key === 'services') {
      var box = document.createElement('div');
      box.className = 'svc-edit';
      (c.services || []).forEach(function (s, i) {
        var rowEl = document.createElement('div');
        rowEl.className = 'row';
        var n = document.createElement('input'); n.type = 'text'; n.value = s.name || ''; n.placeholder = '주일 1부';
        var t = document.createElement('input'); t.type = 'text'; t.value = s.time || ''; t.placeholder = '주일 7:30 AM';
        var d = document.createElement('button'); d.type = 'button'; d.className = 'del'; d.textContent = '×'; d.title = '삭제';
        n.addEventListener('input', function () { s.name = n.value; previewRefresh(); });
        t.addEventListener('input', function () { s.time = t.value; previewRefresh(); });
        d.addEventListener('click', function () { c.services.splice(i, 1); renderStep(); previewRefresh(); });
        rowEl.appendChild(n); rowEl.appendChild(t); rowEl.appendChild(d);
        box.appendChild(rowEl);
      });
      var add = document.createElement('button');
      add.type = 'button'; add.className = 'add'; add.textContent = '+ 예배 추가';
      add.addEventListener('click', function () {
        c.services.push({ name: '새 예배', time: '시간', place: '본당', note: '' });
        renderStep(); previewRefresh();
      });
      box.appendChild(add);
      chatFields.appendChild(box);
      chatFields.appendChild(chips(['주일 1·2·3부 + 수요 + 새벽 기본값'], function () {
        c.services = clone(SAMPLE.church.services);
        renderStep(); previewRefresh();
      }));
    }

    if (def.key === 'contact') {
      var r1 = document.createElement('input');
      r1.type = 'text'; r1.placeholder = '주소 (예: 11841 178th St. Artesia, CA 90701)'; r1.value = c.address || '';
      r1.addEventListener('input', function () { c.address = r1.value; previewRefresh(); });
      var r2 = document.createElement('input');
      r2.type = 'tel'; r2.placeholder = '대표 전화 (예: (562) 677-7777)'; r2.value = c.phone || '';
      r2.addEventListener('input', function () { c.phone = r2.value; previewRefresh(); });
      chatFields.appendChild(r1); chatFields.appendChild(r2);
      setTimeout(function () { r1.focus(); }, 60);
    }

    if (def.key === 'slug') {
      f = document.createElement('input');
      f.type = 'text'; f.id = 'fSlug'; f.placeholder = '예: cpc 또는 grace-church (영문 소문자·숫자·하이픈)';
      f.value = c.slug || '';
      f.addEventListener('input', function () {
        c.slug = f.value.toLowerCase().replace(/[^a-z0-9-]/g, '');
        f.value = c.slug;
        previewRefresh();
      });
      chatFields.appendChild(f);
      chatFields.appendChild(chips(['cpc', 'grace-church', 'newlife'], function (t) {
        f.value = t; c.slug = t; previewRefresh();
      }));
      setTimeout(function () { f.focus(); }, 60);
    }

    if (def.key === 'denomination') {
      f = document.createElement('input');
      f.type = 'text'; f.id = 'fDenom'; f.placeholder = '예: KAPC (미주한인예수교장로회), 예장합동, 침례회';
      f.value = c.denomination || '';
      f.addEventListener('input', function () { c.denomination = f.value; previewRefresh(); });
      chatFields.appendChild(f);
      chatFields.appendChild(chips(['KAPC (미주한인예수교장로회)', '대한예수교장로회(합동)', '기독교대한감리회', '독립교회'], function (t) {
        f.value = t; c.denomination = t; previewRefresh();
      }));
      setTimeout(function () { f.focus(); }, 60);
    }

    if (def.key === 'design') {
      var tp = document.createElement('div');
      tp.className = 'theme-pick';
      [['ivory', '따뜻한 아이보리', 'warm · 기본'], ['navy', '모던 네이비', 'deep · 차분'], ['classic', '클래식 세리토스', 'serif · 격식']].forEach(function (t) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = c.theme === t[0] ? 'is-on' : '';
        b.innerHTML = '<span class="sw ' + t[0] + '"></span><b>' + t[1] + '</b><small>' + t[2] + '</small>';
        b.addEventListener('click', function () {
          c.theme = t[0];
          qsa('.theme-pick button', tp).forEach(function (x) { x.classList.remove('is-on'); });
          b.classList.add('is-on');
          previewRefresh();
        });
        tp.appendChild(b);
      });
      chatFields.appendChild(tp);

      var colors = ['#C85A17', '#1E293B', '#1F4E79', '#2F6B4F', '#8C2F39', '#C2A25A'];
      var cp = document.createElement('div');
      cp.className = 'color-pick';
      colors.forEach(function (col) {
        var b = document.createElement('button');
        b.type = 'button';
        b.style.background = col;
        b.title = col;
        b.className = (c.accent || '').toLowerCase() === col.toLowerCase() ? 'is-on' : '';
        b.addEventListener('click', function () {
          c.accent = col;
          qsa('button', cp).forEach(function (x) { x.classList.remove('is-on'); });
          b.classList.add('is-on');
          syncInitialPreview();
          previewRefresh();
        });
        cp.appendChild(b);
      });
      var custom = document.createElement('input');
      custom.type = 'color'; custom.value = c.accent || '#C85A17';
      custom.style.cssText = 'width:38px;height:38px;padding:2px;border-radius:10px;border:1px solid var(--line);background:var(--card)';
      custom.addEventListener('input', function () { c.accent = custom.value; syncInitialPreview(); previewRefresh(); });
      var rowB = document.createElement('div');
      rowB.className = 'brand-row';
      rowB.appendChild(cp); rowB.appendChild(custom);
      chatFields.appendChild(rowB);

      var iniWrap = document.createElement('div');
      iniWrap.className = 'brand-initial';
      var ini = document.createElement('input');
      ini.type = 'text'; ini.maxLength = 4; ini.placeholder = '로고 글자 (예: CPC)'; ini.value = c.initial || '';
      ini.addEventListener('input', function () { c.initial = ini.value; syncInitialPreview(); previewRefresh(); });
      var prev = document.createElement('span');
      prev.className = 'initial-preview'; prev.id = 'initialPreview';
      iniWrap.appendChild(ini); iniWrap.appendChild(prev);
      chatFields.appendChild(iniWrap);
      function syncInitialPreview() {
        var el = $('initialPreview');
        if (!el) return;
        el.textContent = c.initial || 'CPC';
        el.style.background = c.accent || '#C85A17';
      }
      syncInitialPreview();

      /* 글꼴 · 글씨 크기 · 두께 */
      var fontWrap = document.createElement('div');
      fontWrap.className = 'chat-font';
      fontWrap.innerHTML = window.HM_SITE.fontPickerHTML(c);
      chatFields.appendChild(fontWrap);
      window.HM_SITE.bindFontPicker(fontWrap.querySelector('[data-fontpick]'), c, function () {
        previewRefresh();
      });
    }
  }

  prevBtn.addEventListener('click', function () {
    if (stepIndex > 0) { stepIndex--; renderStep(); }
  });

  $('chatForm').addEventListener('submit', function (e) {
    e.preventDefault();
    if (stepIndex >= STEPS) { applyDraft(true); return; }
    if (STEP_DEFS[stepIndex].key === 'name' && !(draft.name || '').trim()) {
      toast('교회 이름을 먼저 적어 주세요.');
      var nf = $('fName');
      if (nf) nf.focus();
      return;
    }
    answers[STEP_DEFS[stepIndex].key] = answerText(stepIndex);
    stepIndex = Math.min(STEPS, stepIndex + 1);
    renderStep();
    previewRefresh();
  });

  document.addEventListener('keydown', function (e) {
    if (currentView !== 'builder') return;
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { $('chatForm').requestSubmit(); }
  });

  /* 샘플 채우기 / 처음부터 — 두 프리셋은 완전히 분리 */
  function loadSampleAll() {
    state = clone(SAMPLE);
    draft = clone(state.church);
    draftBulletin = clone(state.bulletin);
    bul = clone(state.bulletin);
    bulPhoto = state.bulletin.photo || null;
    stepIndex = STEPS;
    draftDirty = false;
    refreshAll(true);      /* draft 를 새 객체로 맞춘 뒤에 화면을 그린다 */
    renderMock();
    renderBulletinForm();
    renderStep();
    toast('세리토스 장로교회 예시를 불러왔습니다. 필요 없는 부분은 세부 편집에서 지우세요.');
  }

  function resetAll() {
    state = blank();
    draft = clone(state.church);
    draftBulletin = clone(state.bulletin);
    bul = clone(state.bulletin);
    bulPhoto = null;
    stepIndex = 0;
    draftDirty = false;
    refreshAll(true);      /* draft 를 새 객체로 맞춘 뒤에 화면을 그린다 */
    renderMock();
    renderBulletinForm();
    renderStep();
  }

  $('fillSampleBtn').addEventListener('click', loadSampleAll);
  $('clearBtn').addEventListener('click', function () {
    resetAll();
    toast('처음부터 시작합니다 — 세리토스 예시 값은 하나도 남지 않습니다.');
  });

  /* 빌더에서 고치던 내용을 홈페이지(저장본)로 옮긴다 */
  function commitDraft() {
    if (!draft || !draftBulletin) return;
    if (!draftDirty) return;          /* 세부 편집에서 고친 저장본을 덮어쓰지 않는다 */
    state.church = clone(draft);
    state.bulletin = clone(draftBulletin);
    draftDirty = false;
    save(true);
  }

  /* 담임목사 이름이 바뀌면 설교자·축도가 따라간다 */
  function syncPastorIn(church, item, before) {
    if (!church || !item) return;
    var p = window.HM_SITE.pastorShort(church.pastors);
    if (!p) return;
    var cur = item.preacher || '';
    if (!cur || cur === before) item.preacher = p;
    (item.order || []).forEach(function (o) {
      if (!o) return;
      if (/축도|축복/.test(o.part || '') && (!o.body || o.body === before)) o.body = p;
    });
  }
  function syncPastor(before) { syncPastorIn(draft, draftBulletin, before); }

  /* 세부 편집·샘플·초기화 뒤에 미리보기를 한 번에 맞춘다 */
  var refreshTimer = 0;
  function refreshAll(immediate) {
    clearTimeout(refreshTimer);
    var run = function () {
      save(true);
      /* 세부 편집·카테고리에서 저장된 값을 빌더 초안에도 맞춘다 (빌더에서 고치는 중이 아니면) */
      if (!draftDirty) {
        draft = clone(state.church);
        draftBulletin = clone(state.bulletin);
      }
      renderMock();
      var bp = $('builderPreview');
      if (bp) bp.srcdoc = window.HM_SITE.doc(draftData());
      var fp = $('fieldPreview');
      if (fp) fp.srcdoc = window.HM_SITE.doc(fullData());
      if (currentView === 'site') renderSite();
      renderNavCatChips();
    };
    if (immediate) run(); else refreshTimer = setTimeout(run, 450);
  }

  /* ── 공유 링크 · 다른 곳에 배포 ──────────────────────── */
  function shareBase() {
    return location.origin + location.pathname.replace(/index\.html?$/i, '');
  }

  function isInlinePhoto(v) { return /^data:/i.test(String(v || '')); }

  /* 링크 길이를 위해 큰 base64 사진은 공유 링크에서 뺀다 (텍스트·외부 URL은 유지) */
  function hasInlinePhotos() {
    var c = state.church || {};
    if (isInlinePhoto(c.logoImage) || isInlinePhoto(c.pastorPhoto)) return true;
    if ((c.staff || []).some(function (s) { return s && isInlinePhoto(s.photo); })) return true;
    if (state.bulletin && state.bulletin.photo) return true;
    return (state.archive || []).some(function (a) { return a && a.photo; });
  }

  function sharePayload() {
    var d = fullData();
    var p = clone({ church: d.church, bulletin: d.bulletin, archive: d.archive, schedule: d.schedule, sermons: d.sermons });
    if (p.bulletin) p.bulletin.photo = null;
    p.archive = (p.archive || []).map(function (a) { var x = clone(a); x.photo = null; return x; });
    var c = p.church || (p.church = {});
    if (isInlinePhoto(c.logoImage)) c.logoImage = '';
    if (isInlinePhoto(c.pastorPhoto)) c.pastorPhoto = '';
    c.staff = (c.staff || []).map(function (s) {
      var x = clone(s);
      if (isInlinePhoto(x.photo)) x.photo = '';
      return x;
    });
    return { v: 1, church: p.church, bulletin: p.bulletin, archive: p.archive, schedule: p.schedule, sermons: p.sermons };
  }

  function shareURL() {
    var json = JSON.stringify(sharePayload());
    var enc = '';
    try {
      enc = window.LZString ? window.LZString.compressToEncodedURIComponent(json) : '';
    } catch (e) { enc = ''; }
    if (!enc) {
      try { enc = btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
      catch (e2) { enc = ''; }
    }
    return shareBase() + '?view=site#c=' + enc;
  }

  function openShare() {
    var m = $('shareModal');
    if (!m) return;
    var url = shareURL();
    $('shareUrl').value = url;
    $('shareLen').textContent = url.length.toLocaleString('ko-KR') + '자 · 링크를 받은 사람은 스튜디오 화면 없이 교회 홈페이지만 봅니다';
    $('shareOpen').href = url;
    $('sharePhotoNote').hidden = !hasInlinePhotos();
    m.hidden = false;
    document.body.classList.add('modal-open');
    setTimeout(function () { try { $('shareUrl').select(); } catch (e) {} }, 60);
  }

  function closeShare() {
    var m = $('shareModal');
    if (m) m.hidden = true;
    document.body.classList.remove('modal-open');
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('공유 링크를 복사했습니다'); }, function () { toast(text); });
      return;
    }
    var i = $('shareUrl');
    if (i) { i.select(); try { document.execCommand('copy'); toast('공유 링크를 복사했습니다'); } catch (e) { toast(text); } }
  }

  /* 적용 · 저장 */
  function applyDraft(goSite) {
    state.church = clone(draft);
    state.bulletin = clone(draftBulletin);
    draftDirty = false;
    if (!state.sermons.length) state.sermons = [];
    if (state.sermons[0]) {
      state.sermons[0].title = draftBulletin.title;
      state.sermons[0].ref = draftBulletin.ref;
      state.sermons[0].date = draftBulletin.date;
    }
    save();
    renderMock();
    siteFrame.srcdoc = siteDocHTML();
    if (goSite) {
      setView('site');
      toast('홈페이지에 적용했습니다.');
    }
  }
  $('applyBtn').addEventListener('click', function () { applyDraft(true); });

  $('downloadBtn').addEventListener('click', function () {
    download('index.html', window.HM_SITE.doc(draftData()));
    toast('완성된 index.html 을 내려받았습니다.');
  });

  $('saveJsonBtn').addEventListener('click', function () {
    download(slug(draft.name) + '-설정.json',
      JSON.stringify({ app: 'hm-church-studio', v: 1, savedAt: new Date().toISOString(), data: draftData() }, null, 2),
      'application/json');
    toast('설정 JSON 을 저장했습니다.');
  });

  $('loadJson').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var obj = JSON.parse(String(reader.result));
        var data = obj.data || obj;
        var merged = deepMerge(blank(), data);
        state = merged;
        draft = clone(state.church);
        draftBulletin = clone(state.bulletin);
        stepIndex = STEPS;
        renderStep();
        renderMock();
        renderBulletinForm();
        renderSite();
        save(true);
        toast('설정을 불러왔습니다.');
      } catch (err) {
        toast('JSON 파일을 읽을 수 없습니다.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  /* ── 미리보기 기기 전환 ───────────────────────────────── */
  qsa('.seg button').forEach(function (b) {
    b.addEventListener('click', function () {
      var mobile = b.getAttribute('data-device') === 'mobile';
      qsa('.seg button').forEach(function (x) {
        var on = x === b;
        x.classList.toggle('is-on', on);
        x.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      $('previewStage').classList.toggle('is-mobile', mobile);
    });
  });

  /* ── 주보 제작기 ──────────────────────────────────────── */
  var bul = clone(state.bulletin);
  var bulPhoto = state.bulletin.photo || null;

  function renderBulletinForm() {
    bulge('bDate', 'value', bul.date || '');
    bulge('bTitle', 'value', bul.title || '');
    bulge('bRef', 'value', bul.ref || '');
    bulge('bPreacher', 'value', bul.preacher || '');
    bulge('bHymns', 'value', bul.hymns || '');
    bulge('bOrder', 'value', (bul.order || []).map(function (o) { return o.part + ': ' + o.body; }).join('\n'));
    bulge('bNews', 'value', (bul.news || []).join('\n'));
    renderPhoto();
    renderMini();
  }
  function bulge(id, prop, v) { var el = $(id); if (el) el[prop] = v; }

  qsa('#bDate,#bTitle,#bRef,#bPreacher,#bHymns,#bOrder,#bNews').forEach(function (el) {
    el.addEventListener('input', readBulletinForm);
    el.addEventListener('change', readBulletinForm);
  });

  function readBulletinForm() {
    bul.date = $('bDate').value;
    bul.title = $('bTitle').value;
    bul.ref = $('bRef').value;
    bul.preacher = $('bPreacher').value;
    bul.hymns = $('bHymns').value;
    bul.order = $('bOrder').value.split('\n').map(function (line) {
      line = line.trim();
      if (!line) return null;
      var m = /^([^:：]+)[:：]\s*(.*)$/.exec(line);
      if (m) return { part: m[1].trim(), body: m[2].trim(), by: '' };
      return { part: '', body: line, by: '' };
    }).filter(Boolean);
    bul.news = $('bNews').value.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    bul.photo = bulPhoto;
    renderMini();
  }

  function renderPhoto() {
    var thumb = $('photoThumb');
    var rm = $('photoRemove');
    if (!thumb) return;
    if (bulPhoto) {
      thumb.innerHTML = '<img src="' + bulPhoto + '" alt="첨부 사진">';
      rm.hidden = false;
    } else {
      thumb.innerHTML = '🖼';
      rm.hidden = true;
    }
  }

  $('photoDrop').addEventListener('click', function (e) {
    if (e.target.closest('#photoRemove')) return;
    $('photoInput').click();
  });
  $('photoDrop').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('photoInput').click(); }
  });
  $('photoRemove').addEventListener('click', function (e) {
    e.stopPropagation();
    bulPhoto = null;
    renderPhoto();
    readBulletinForm();
    toast('사진을 지웠습니다.');
  });
  $('photoInput').addEventListener('change', function (e) {
    var file = e.target.files && e.target.files[0];
    if (!file) return;
    if (!/^image\//.test(file.type)) { toast('이미지 파일만 첨부할 수 있습니다.'); return; }
    shrinkImage(file, 1100, function (dataUrl) {
      bulPhoto = dataUrl;
      renderPhoto();
      readBulletinForm();
      toast('사진을 첨부했습니다.');
    });
    e.target.value = '';
  });

  function shrinkImage(file, max, cb) {
    var img = new Image();
    var url = URL.createObjectURL(file);
    img.onload = function () {
      var w = img.width, h = img.height;
      var s = Math.min(1, max / Math.max(w, h));
      var canvas = document.createElement('canvas');
      canvas.width = Math.round(w * s);
      canvas.height = Math.round(h * s);
      var ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      try { cb(canvas.toDataURL('image/jpeg', 0.82)); } catch (e) { cb(null); }
    };
    img.onerror = function () { URL.revokeObjectURL(url); toast('사진을 읽을 수 없습니다.'); };
    img.src = url;
  }

  function miniHTML(item) {
    var order = (item.order || []).map(function (o) {
      var isSermon = /설교/.test(o.part || '');
      return '<li' + (isSermon ? ' class="is-sermon"' : '') + '><span>' + esc(o.part) + '</span><span>' + esc(o.body) + '</span></li>';
    }).join('');
    var news = (item.news || []).map(function (n) { return '<li>' + esc(n) + '</li>'; }).join('');
    if (!item.title && !order && !news) return '<p class="pb-empty">왼쪽에서 주보 내용을 입력하면<br>여기에 그대로 나타납니다.</p>';
    return '<div class="pb-head"><b>' + esc(state.church.name || '우리 교회') + '</b><small>모바일 주보</small></div>' +
      '<p class="pb-date">' + esc(fmtDate(item.date, 'full') || '날짜 미정') + '</p>' +
      '<p class="pb-title">' + esc(item.title || '이번 주 말씀') + '</p>' +
      '<p class="pb-ref">' + esc([item.ref, item.preacher].filter(Boolean).join(' · ')) + '</p>' +
      (order ? '<div class="pb-sec"><h5>예배 순서</h5><ul class="pb-order">' + order + '</ul></div>' : '') +
      (item.photo ? '<div class="pb-photo"><img src="' + esc(item.photo) + '" alt="주보 사진"></div>' : '') +
      (news ? '<div class="pb-sec"><h5>교회 소식</h5><ol class="pb-news">' + news + '</ol></div>' : '') +
      (item.hymns ? '<div class="pb-sec"><h5>찬송</h5><p class="pb-hymn">' + esc(item.hymns) + '</p></div>' : '');
  }

  function renderMini() {
    var el = $('miniPhone');
    if (el) el.innerHTML = miniHTML(bul);
  }

  /* ── 주보 파서 ────────────────────────────────────────── */
  var BOOKS = '(?:창세기|출애굽기|레위기|민수기|신명기|여호수아|사사기|룻기|사무엘상|사무엘하|열왕기상|열왕기하|역대상|역대하|에스라|느헤미야|에스더|욥기|시편|잠언|전도서|아가|이사야|예레미야|예레미야애가|에스겔|다니엘|호세아|요엘|아모스|오바댜|요나|미가|나훔|하박국|스바냐|학개|스가랴|말라기|마태복음|마가복음|누가복음|요한복음|사도행전|로마서|고린도전서|고린도후서|갈라디아서|에베소서|빌립보서|골로새서|데살로니가전서|데살로니가후서|디모데전서|디모데후서|디도서|빌레몬서|히브리서|야고보서|베드로전서|베드로후서|요한1서|요한2서|요한3서|유다서|요한계시록)';
  var PART_WORDS = /(예배로의\s*부름|개회|찬송|기도|교독|성경봉독|봉독|설교|봉헌|헌금|광고|사도신경|신앙고백|축도|축복|특송|찬양|성찬|주기도문|환영|인사|폐회)/;

  function parseBulletin(text) {
    var lines = text.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    var result = { count: 0, fields: {} };
    var order = [];
    var news = [];
    var inNews = false;

    lines.forEach(function (line) {
      var clean = line.replace(/^[\s\-•▪◦*·]+/, '').replace(/\s+/g, ' ');

      var dm = /(\d{4})\s*[.년\/-]\s*(\d{1,2})\s*[.월\/-]\s*(\d{1,2})/.exec(clean);
      if (dm && !result.fields.date) {
        result.fields.date = dm[1] + '-' + String(+dm[2]).padStart(2, '0') + '-' + String(+dm[3]).padStart(2, '0');
        result.count++;
      }

      var tm = /(?:설교\s*제목|제목)\s*[:：]?\s*(.+)$/.exec(clean);
      if (tm && !result.fields.title) { result.fields.title = tm[1].replace(/["'“”]/g, '').trim(); result.count++; }

      var rm = new RegExp('(?:본문|성경\\s*봉독)\\s*[:：]?\\s*((' + BOOKS + ')\\s*\\d+\\s*[:：]\\s*\\d+(?:\\s*[-–~]\\s*\\d+)?)').exec(clean);
      if (rm && !result.fields.ref) { result.fields.ref = rm[1].replace(/\s*[:：]\s*/, ':'); result.count++; }
      else if (!result.fields.ref) {
        var rm2 = new RegExp('(' + BOOKS + ')\\s*\\d+\\s*[:：]\\s*\\d+(?:\\s*[-–~]\\s*\\d+)?').exec(clean);
        if (rm2 && /봉독|본문|말씀/.test(clean)) { result.fields.ref = rm2[0].replace(/\s*[:：]\s*/, ':'); result.count++; }
      }

      var pm = /(?:설교자|설교|말씀\s*인도)\s*[:：]?\s*([가-힣]{2,4}\s*(?:목사|전도사|강도사))/.exec(clean);
      if (pm && !result.fields.preacher) { result.fields.preacher = pm[1]; result.count++; }

      var hm = /(?:찬송|찬\s*송가)\s*[:：]?\s*(.+)$/.exec(clean);
      if (hm && !result.fields.hymns) { result.fields.hymns = hm[1].trim(); result.count++; return; }

      if (/(교회\s*소식|광고|알림|공지)/.test(clean) && clean.length < 20) { inNews = true; return; }
      if (/^(예배\s*순서|순서)/.test(clean) && clean.length < 12) { inNews = false; return; }
      if (/설교\s*제목|^제목\s*[:：]|설교자/.test(clean)) return;

      var pw = PART_WORDS.exec(clean);
      if (pw && /[:：]/.test(clean) && !inNews) {
        var idx = clean.indexOf(pw[1]);
        var rest = clean.slice(idx + pw[1].length).replace(/^[\s:：]+/, '');
        if (rest) { order.push({ part: pw[1], body: rest, by: '' }); result.count++; return; }
      }

      if (inNews) {
        news.push(clean.replace(/^(\d+[).]|[-•])\s*/, ''));
        result.count++;
      }
    });

    result.fields.order = order;
    result.fields.news = news;
    return result;
  }

  $('parseBtn').addEventListener('click', function () {
    var text = $('pasteArea').value.trim();
    if (!text) { toast('먼저 주보 텍스트를 붙여넣어 주세요.'); return; }
    var r = parseBulletin(text);
    var f = r.fields;
    if (f.date) $('bDate').value = f.date;
    if (f.title) $('bTitle').value = f.title;
    if (f.ref) $('bRef').value = f.ref;
    if (f.preacher) $('bPreacher').value = f.preacher;
    else if (!$('bPreacher').value && state.church.pastors) $('bPreacher').value = state.church.pastors.split('·')[0].trim();
    if (f.hymns) $('bHymns').value = f.hymns;
    if (f.order.length) $('bOrder').value = f.order.map(function (o) { return o.part + ': ' + o.body; }).join('\n');
    if (f.news.length) $('bNews').value = f.news.join('\n');
    readBulletinForm();
    $('parseNote').textContent = r.count ? r.count + '개 항목을 인식했습니다' : '날짜·설교 항목을 찾지 못했습니다 — 직접 입력해 주세요';
    toast(r.count ? '주보를 정리했습니다. 미리보기를 확인하세요.' : '형식을 찾지 못했습니다.');
  });

  $('bulSampleBtn').addEventListener('click', function () {
    $('pasteArea').value = [
      '2026년 12월 13일 주일예배',
      '설교 제목: 기다림이 부르는 질문',
      '본문: 마태복음 11:2-11',
      '찬송: 찬 102장 · 찬 94장 · 찬 96장',
      '설교자: 박규성 목사',
      '예배 순서',
      '예배로의 부름: 인도자',
      '찬송: 찬 102장 (다함께)',
      '기도: 기도자',
      '성경봉독: 마태복음 11:2-11',
      '설교: 기다림이 부르는 질문',
      '봉헌: 다함께',
      '축도: 박규성 목사',
      '광고',
      '오늘 오후 4시 성탄절 칸타타 연습이 본당에서 있습니다.',
      '12월 24일 오후 7시 성탄 전야예배로 모입니다.',
      '새가족 등록은 예배 후 새가족실에서 도와드립니다.'
    ].join('\n');
    toast('예시 주보를 넣었습니다. 자동 정리를 눌러 보세요.');
  });

  /* 게시 */
  $('publishBtn').addEventListener('click', function () {
    readBulletinForm();
    if (!bul.date) { toast('주보 날짜를 먼저 정해 주세요.'); return; }
    if (!bul.title) { toast('설교 제목을 적어 주세요.'); return; }
    var prevId = state.bulletin.date;
    var same = state.archive.filter(function (a) { return a.date === bul.date; });
    if (same.length) {
      state.archive = state.archive.filter(function (a) { return a.date !== bul.date; });
    }
    if (prevId && prevId !== bul.date) {
      state.archive.unshift(clone(state.bulletin));
      state.archive = state.archive.slice(0, 10);
    }
    state.bulletin = clone(bul);
    state.bulletin.photo = bulPhoto;
    if (state.sermons[0]) {
      state.sermons[0].title = bul.title;
      state.sermons[0].ref = bul.ref;
      state.sermons[0].preacher = bul.preacher;
      state.sermons[0].date = bul.date;
    }
    draftBulletin = clone(state.bulletin);
    if (save()) {
      renderMock();
      renderSite();
      toast('이번 주 주보로 게시했습니다.', '이번 주 주보로 게시했습니다. <a href="#site" id="toastGo">홈페이지에서 보기</a>');
      var go = $('toastGo');
      if (go) go.addEventListener('click', function (e) { e.preventDefault(); setView('site'); });
    }
  });

  function goSiteBulletin(print) {
    setView('site');
    setTimeout(function () {
      try {
        var win = siteFrame.contentWindow;
        var doc = win.document;
        var tab = doc.querySelector('[data-go="bulletin"]');
        if (tab) tab.click();
        if (print) {
          setTimeout(function () {
            var p = doc.getElementById('printBulletin');
            if (p) p.click();
          }, 260);
        }
      } catch (e) { /* 미리보기 로딩 전이면 무시 */ }
    }, 420);
  }
  $('openBulletinBtn').addEventListener('click', function () { goSiteBulletin(false); });
  $('printBulletinBtn').addEventListener('click', function () { goSiteBulletin(true); });

  /* ── 세부 편집 화면 버튼 ─────────────────────────────── */
  if ($('fieldsDownloadBtn')) $('fieldsDownloadBtn').addEventListener('click', function () {
    download('index.html', window.HM_SITE.doc(fullData()));
    toast('index.html 을 내려받았습니다.');
  });
  if ($('fieldOpenBtn')) $('fieldOpenBtn').addEventListener('click', function () {
    var blob = new Blob([window.HM_SITE.doc(fullData())], { type: 'text/html;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var w = window.open(url, '_blank');
    if (!w) toast('새 창이 막혔습니다. 브라우저의 팝업 허용을 확인해 주세요.');
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  });
  qsa('[data-fdevice]').forEach(function (b) {
    b.addEventListener('click', function () {
      var mobile = b.getAttribute('data-fdevice') === 'mobile';
      qsa('[data-fdevice]').forEach(function (x) {
        var on = x === b;
        x.classList.toggle('is-on', on);
        x.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      var st = $('fieldStage');
      if (st) st.classList.toggle('is-mobile', mobile);
    });
  });

  /* ── 공유 · 배포 버튼 ─────────────────────────────────── */
  qsa('[data-share]').forEach(function (b) { b.addEventListener('click', openShare); });
  qsa('#shareModal [data-close]').forEach(function (b) { b.addEventListener('click', closeShare); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeShare(); closeCatModal(); } });
  if ($('shareCopy')) $('shareCopy').addEventListener('click', function () { copyText($('shareUrl').value); });
  if ($('shareDownload')) $('shareDownload').addEventListener('click', function () {
    download('index.html', window.HM_SITE.doc(fullData()));
    toast('index.html 을 내려받았습니다.');
  });
  if ($('shareJson')) $('shareJson').addEventListener('click', function () {
    download(slug(state.church.name) + '-설정.json',
      JSON.stringify({ app: 'hm-church-studio', v: 1, savedAt: new Date().toISOString(), data: fullData() }, null, 2),
      'application/json');
    toast('설정 JSON 을 저장했습니다.');
  });

  /* ── 초기화 ───────────────────────────────────────────── */
  ensureBulletins(state);
  buildDots();
  renderStep();
  renderMock();
  renderBulletinForm();
  var f0 = $('builderPreview');
  if (f0) f0.srcdoc = window.HM_SITE.doc(draftData());
  var fp0 = $('fieldPreview');
  if (fp0) fp0.srcdoc = window.HM_SITE.doc(fullData());

  var initial = 'start';
  try {
    var sp = new URLSearchParams(location.search);
    if (sp.get('view') && /^(start|admin|builder|site|bulletin|fields)$/.test(sp.get('view'))) initial = sp.get('view');
    else if (/^#(start|admin|builder|site|bulletin|fields)$/.test(location.hash)) initial = location.hash.slice(1);
  } catch (e) {}
  setView(initial);

  window.addEventListener('hashchange', function () {
    var h = location.hash.replace('#', '');
    if (/^(start|admin|builder|site|bulletin|fields)$/.test(h) && h !== currentView) setView(h, false);
  });

  /* 사이트 프레임이 늦게 로드돼도 탭 이동이 되도록 */
  window.addEventListener('load', function () {
    if (currentView === 'site') renderSite();
  });

  /* ── 세부 편집(항목 전체 편집)에서 쓰는 공개 API ────────── */
  window.HM_STUDIO = {
    data: function () { return state; },
    fullData: fullData,
    save: function () { save(true); },
    refresh: function (immediate) { refreshAll(immediate); },
    render: function () { renderMock(); },
    setView: setView,
    toast: toast,
    resetAll: resetAll,
    loadSample: loadSampleAll,
    blank: blank,
    sample: function () { return clone(SAMPLE); },
    clone: clone,
    todayISO: todayISO,
    ensureBulletins: function () { return ensureBulletins(state); },
    pastorShort: function () { return window.HM_SITE.pastorShort(state.church.pastors); },
    syncPastorIn: syncPastorIn,
    openShare: openShare,
    shareURL: shareURL,
    menuList: MENU_ALL,
    navCats: navCatList,
    navCatAdd: function (menu) {
      var l = navCatList(menu);
      var k = { id: newCatId(), title: '새 카테고리', desc: '', body: '', link: '' };
      l.push(k);
      catChanged();
      return k;
    },
    navCatRemove: function (menu, idx) { navCatList(menu).splice(idx, 1); catChanged(); },
    navCatChanged: catChanged,
    openCatModal: openCatModal,
    downloadHtml: function () { download('index.html', window.HM_SITE.doc(fullData(true))); }
  };
})();

/* =========================================================
   공유 링크(#c=…) — 스튜디오 없이 교회 홈페이지만 그린다
   ========================================================= */
function hmReadShare() {
  var h = '';
  try { h = location.hash || ''; } catch (e) { return null; }
  var m = /[#&]c=([^&]+)/.exec(h);
  if (!m) return null;
  var raw = '';
  try {
    if (window.LZString) raw = window.LZString.decompressFromEncodedURIComponent(m[1]) || '';
    if (!raw) {
      var b = m[1].replace(/-/g, '+').replace(/_/g, '/');
      while (b.length % 4) b += '=';
      raw = decodeURIComponent(escape(window.atob(b)));
    }
  } catch (e) { raw = ''; }
  if (!raw) return null;
  try {
    var obj = JSON.parse(raw);
    var d = obj && obj.data ? obj.data : obj;
    return d && d.church ? d : null;
  } catch (e) { return null; }
}

function hmRenderStandalone(data, opts) {
  opts = opts || {};
  window.__HM_STANDALONE = true;
  window.__hmPortalNavLoaded = true;
  var d = hmMerge(hmSharedBase(), data);
  d.__publicMode = opts.publicMode !== false;
  var c = d.church || {};
  var accent = c.accent || '#C85A17';
  var root = document.documentElement;
  root.setAttribute('data-theme', c.theme || 'ivory');
  root.style.setProperty('--accent', accent);
  root.style.setProperty('--accent-2', window.HM_SITE.mix(accent, '#FFFFFF', 0.28));
  root.style.setProperty('--accent-soft', window.HM_SITE.mix(accent, '#FFFFFF', 0.88));
  try {
    document.title = (c.name || '교회 홈페이지') +
      (c.tagline ? ' · ' + String(c.tagline).split('\n')[0].replace(/[,.\s]+$/, '') : '');
  } catch (e) {}
  Array.prototype.slice.call(document.head.querySelectorAll('link[rel="stylesheet"], style')).forEach(function (n) {
    if (n.tagName === 'STYLE') return;
    if (/pretendard|fonts\.googleapis/.test(n.href || '')) return;
    if (n.parentNode) n.parentNode.removeChild(n);
  });
  try {
    var ini = window.HM_SITE.esc(c.initial || window.HM_SITE.autoInitial(c.name));
    var icon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="9" fill="' + accent +
      '"/><text x="16" y="21.5" font-family="Georgia,serif" font-size="11" font-weight="700" fill="#fff" text-anchor="middle">' + ini + '</text></svg>';
    var lk = document.querySelector('link[rel="icon"]');
    if (lk) lk.setAttribute('href', 'data:image/svg+xml,' + encodeURIComponent(icon));
  } catch (e) {}
  var st = document.createElement('style');
  st.id = 'hm-standalone-css';
  st.textContent = window.HM_SITE.css;
  document.head.appendChild(st);
  /* 선택한 글꼴 — 링크 + @font-face + :root 변수 */
  try { window.HM_SITE.loadFonts(c); } catch (e) {}
  try {
    var fv = document.getElementById('hm-standalone-fontvars');
    if (!fv) { fv = document.createElement('style'); fv.id = 'hm-standalone-fontvars'; document.head.appendChild(fv); }
    fv.textContent = window.HM_SITE.fontVarsCSS(c);
  } catch (e) {}
  document.body.className = '';
  document.body.innerHTML = window.HM_SITE.siteHTML(d);
  window.HM_SITE.runtime();
}

/* =========================================================
   성도 화면 → 관리자 화면 복귀 버튼 (목사님 기기 전용)
   ---------------------------------------------------------
   · 성도 주소(?church=… / ?view=member)로 열린 화면에서 관리자 화면으로
     돌아갈 길이 없어 새 탭을 닫아야 했던 문제를 해결합니다.
   · 아래 둘 중 하나에 해당하는 '관리자 본인 기기'에서만 DOM에 버튼을 만듭니다.
       1) localStorage 'hm_portal_owner' === '1'
          (포털에서 넘어왔거나, 관리자 PIN으로 연결한 기기 — store.js가 기록)
       2) 관리자 세션(hm_church_admin_session_v1)이 저장되어 있는 경우
   · 일반 성도·시크릿 창에서는 두 조건이 모두 없으므로 요소 자체를 만들지 않습니다.
   ========================================================= */
var HM_ADMIN_SESSION_KEY = 'hm_church_admin_session_v1';

function hmIsOwnerDevice() {
  try { if (window.localStorage.getItem('hm_portal_owner') === '1') return true; } catch (e) {}
  try {
    var raw = null;
    try { raw = window.sessionStorage.getItem(HM_ADMIN_SESSION_KEY); } catch (e) {}
    if (!raw) { try { raw = window.localStorage.getItem(HM_ADMIN_SESSION_KEY); } catch (e) {} }
    if (raw) {
      var s = JSON.parse(raw);
      if (s && String(s.pin || '').trim()) return true;
    }
  } catch (e) {}
  return false;
}

/* 성도 주소의 쿼리(?church=…&view=member)를 떼고 스튜디오 관리자 화면(#admin)으로 */
function hmAdminReturnTarget() {
  var p = location.pathname || '/';
  p = p.replace(/index\.html?$/i, '');
  if (p.slice(-1) !== '/') p += '/';
  return p + 'index.html#admin';
}

function hmAdminReturnCSS() {
  if (document.getElementById('hm-admin-return-css')) return;
  var st = document.createElement('style');
  st.id = 'hm-admin-return-css';
  st.textContent = [
    '#hmAdminReturn{',
    '  position:fixed;',
    '  right:calc(12px + env(safe-area-inset-right,0px));',
    '  bottom:calc(12px + env(safe-area-inset-bottom,0px));',
    '  z-index:100001;',
    '  display:inline-flex;align-items:center;gap:6px;',
    '  padding:10px 15px;',
    '  border-radius:999px;',
    '  background:rgba(15,23,42,.88);',
    '  color:#fff;',
    '  font:700 13px/1 -apple-system,BlinkMacSystemFont,"Pretendard","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif;',
    '  letter-spacing:-.01em;',
    '  text-decoration:none;',
    '  box-shadow:0 10px 24px -14px rgba(15,23,42,.85),inset 0 1px 0 rgba(255,255,255,.16);',
    '  -webkit-tap-highlight-color:transparent;',
    '}',
    '#hmAdminReturn:active{background:rgba(15,23,42,.97);}',
    '@media print{#hmAdminReturn{display:none!important;}}'
  ].join('\n');
  document.head.appendChild(st);
}

/* 성도 화면의 body가 다시 그려져도 버튼이 사라지지 않게 유지 */
function hmKeepAdminReturn() {
  if (!hmIsOwnerDevice()) return;
  if (!document.body) return;
  hmAdminReturnCSS();
  function attach() {
    if (document.getElementById('hmAdminReturn')) return;
    if (!document.body) return;
    var a = document.createElement('a');
    a.id = 'hmAdminReturn';
    a.href = hmAdminReturnTarget();
    a.setAttribute('aria-label', '관리자 화면으로 돌아가기');
    a.textContent = '← 관리자 화면';
    document.body.appendChild(a);
  }
  attach();
  if (window.__hmAdminReturnWatch) return;
  window.__hmAdminReturnWatch = true;
  try {
    new MutationObserver(function () { attach(); })
      .observe(document.body, { childList: true });
  } catch (e) {}
}

function hmRenderMemberRemote(slug) {
  window.__HM_STANDALONE = true;
  window.__hmPortalNavLoaded = true;
  document.body.className = '';
  document.body.innerHTML = '<div style="min-height:100vh;display:grid;place-items:center;font-family:Pretendard,sans-serif;color:#3F4A5A;background:#FAF8F4;padding:24px;text-align:center"><div><p style="font-size:18px;font-weight:700;margin:0 0 8px">교회 홈페이지를 불러오는 중입니다...</p><p style="font-size:13px;color:#6B7688;margin:0">' + slug + '</p></div></div>';
  hmKeepAdminReturn();
  if (!window.HM_STORE) {
    document.body.innerHTML = '<div style="min-height:100vh;display:grid;place-items:center;padding:24px;text-align:center"><div><h2>공유 저장소를 불러올 수 없습니다</h2><p>이 기기에만 저장된 화면은 관리자 화면에서 확인해 주세요.</p></div></div>';
    return;
  }
  window.HM_STORE.fetchPublic(slug).then(function (res) {
    var remotePub = res && (res.published || res.published_json);
    if (!res || !res.is_published || !remotePub) {
      document.body.innerHTML = '<div style="min-height:100vh;display:grid;place-items:center;background:#FAF8F4;padding:24px;text-align:center"><div style="max-width:440px;background:#fff;border:1px solid #E7DFD2;border-radius:18px;padding:28px"><h2 style="margin:0 0 8px">아직 공개되지 않은 홈페이지입니다</h2><p style="color:#6B7688;font-size:14px;margin:0">관리자 화면에서 「홈페이지 공개하기」를 누르면 성도님들이 바로 보실 수 있습니다.</p></div></div>';
      return;
    }
    var pub = Object.assign({}, hmSharedBase(), remotePub);
    if (Array.isArray(res.bulletins)) {
      pub.bulletins = res.bulletins;
      if (res.bulletins[0]) {
        pub.bulletin = Object.assign({}, pub.bulletin || {}, res.bulletins[0]);
      }
    }
    hmRenderStandalone(pub, { publicMode: true });
    hmKeepAdminReturn();
  }).catch(function () {
    document.body.innerHTML = '<div style="min-height:100vh;display:grid;place-items:center;background:#FAF8F4;padding:24px;text-align:center"><div style="max-width:440px;background:#fff;border:1px solid #E7DFD2;border-radius:18px;padding:28px"><h2 style="margin:0 0 8px">공유 저장소에 연결할 수 없습니다</h2><p style="color:#6B7688;font-size:14px;margin:0">잠시 후 다시 시도하거나, 관리자에게 문의해 주세요.</p></div></div>';
  });
}

/* 공유 링크를 해석할 때 쓰는 최소 기본값 (로컬 저장소는 건드리지 않는다) */
function hmSharedBase() {
  return {
    church: {
      name: '', nameEn: '', tagline: '', slug: '', denomination: '',
      bannerPreset: 'warm', bannerImage: '', inquiriesEnabled: false,
      pastors: '', welcome: '', greeting: '',
      phone: '', phone2: '', address: '', website: '', parking: '', footerNote: '',
      logoImage: '', theme: 'ivory', accent: '#C85A17', initial: '',
      fontHeading: 'notoserif', fontBody: 'pretendard', fontSize: 'md', fontWeight: 'normal',
      pastorName: '', pastorRole: '', pastorPhoto: '',
      staffTitle: '', staffLede: '', staff: [], navCats: {},
      services: [], edu: [], vision: [], youtube: '',
      navOrder: ['home', 'intro', 'worship', 'bulletin', 'news', 'schedule', 'sermon', 'visit'],
      nav: { home: true, intro: true, worship: true, bulletin: true, news: true, schedule: true, sermon: true, visit: true }
    },
    bulletin: { date: '', title: '', ref: '', preacher: '', hymns: '', order: [], news: [], photo: null },
    bulletins: [], newsItems: [], archive: [], schedule: [], sermons: []
  };
}

function hmMerge(base, extra) {
  if (Array.isArray(base)) return Array.isArray(extra) ? extra : base;
  if (base && typeof base === 'object') {
    var out = {};
    Object.keys(base).forEach(function (k) {
      out[k] = k in (extra || {}) ? hmMerge(base[k], extra[k]) : base[k];
    });
    Object.keys(extra || {}).forEach(function (k) { if (!(k in out)) out[k] = extra[k]; });
    return out;
  }
  return extra === undefined || extra === null ? base : extra;
}
