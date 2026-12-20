/* 세리토스 장로교회 사역 허브 — app.js
   · 교인 명부는 공개 저장소에 두지 않습니다. 잠금을 풀면 이 브라우저가
     ../absence-data.enc.json(결석자 체크), ../directory/data.enc.json(교적부),
     ../cpc-admin/data.enc.json(행정 도우미)을 AES-256-GCM 으로 풀어 메모리에만 올립니다.
   · 주일 출석 상태(출석·온라인·결석)는 실명 없이 익명 가구 번호(hid)만 Supabase(cpc-fellowship)에
     동기화되어, 아이패드·맥미니 어디서 열어도 같은 상태가 보입니다. 기도·심방·봉사·새가족 양육·통독
     기록은 이 기기 localStorage(cpc_ministry_hub_v2)에만 저장됩니다.
     (명단은 익명 번호(hid)로만 저장되어 백업 파일에도 실명이 담기지 않습니다.) */
(function () {
  'use strict';

  /* ---------- 진단용: 콘솔 오류 수집 (검증 확인용, 화면에는 영향 없음) ---------- */
  window.__hubErrors = window.__hubErrors || [];
  window.addEventListener('error', function (e) {
    var t = e.target;
    if (t && t !== window && (t.tagName === 'IMG' || t.tagName === 'SCRIPT' || t.tagName === 'LINK')) {
      window.__hubErrors.push('resource: ' + (t.src || t.href || t.tagName));
    } else {
      window.__hubErrors.push('error: ' + (e.message || e.type) + ' @ ' + (e.filename || '') + ':' + (e.lineno || 0));
    }
  }, true);
  window.addEventListener('unhandledrejection', function (e) {
    window.__hubErrors.push('rejection: ' + String(e.reason));
  });

  /* ---------- 상수 ---------- */
  var KEY = 'cpc_ministry_hub_v2';
  var PASS_KEY = 'cpc_hub_session_pass';
  /* 주일 출석 동기화 — cpc-fellowship 프로젝트의 익명 출석 테이블(RPC 전용) */
  var SB_URL = 'https://ucjatlhehtxsynvjvrwb.supabase.co';
  var SB_KEY = 'sb_publishable_Mbq-EqecF3uvYA3XBj8JHw_SpRd4gpD';
  var ATT_ST = ['출석', '온라인', '결석'];
  var SERVE_ST = ['확정', '대기', '대타요청'];
  var DEPTS = ['예배위원', '찬양팀', '방송실', '주차안내', '새가족환영', '헌금위원', '대표기도', '만나 당번', '영상광고'];
  var COMM_ORDER = ['생명', '믿음', '소망', '사랑', '순미정자'];
  var COMM_LABEL = { '생명': '생명공동체', '믿음': '믿음공동체', '소망': '소망공동체', '사랑': '사랑공동체', '순미정자': '순 미정' };
  var NC_FILTERS = ['전체', '양육 진행중', '정착 수료'];
  var NC_WEEKS = [
    '1주: 환영 및 교회 소개',
    '2주: 복음과 구원의 확신',
    '3주: 예배와 공동체 안내',
    '4주: 은사 발견 및 순 연결',
    '5주: 정착 수료식'
  ];
  var CORE = ['마태복음', '마가복음', '누가복음', '요한복음', '사도행전', '로마서', '고린도전서', '갈라디아서', '에베소서', '빌립보서', '시편', '잠언'];
  var SRC_DEF = [
    { id: 'roster', url: '../absence-data.enc.json', name: '결석자 체크 자료' },
    { id: 'directory', url: '../directory/data.enc.json', name: '세리토스장로교회 교적부' },
    { id: 'admin', url: '../cpc-admin/data.enc.json', name: 'CPC 행정 도우미' }
  ];

  function B(n, s, c, t) { return { n: n, s: s, c: c, t: t }; }
  var BOOKS = [
    B('창세기', '창', 50, '구약'), B('출애굽기', '출', 40, '구약'), B('레위기', '레', 27, '구약'), B('민수기', '민', 36, '구약'),
    B('신명기', '신', 34, '구약'), B('여호수아', '수', 24, '구약'), B('사사기', '삿', 21, '구약'), B('룻기', '룻', 4, '구약'),
    B('사무엘상', '삼상', 31, '구약'), B('사무엘하', '삼하', 24, '구약'), B('열왕기상', '왕상', 22, '구약'), B('열왕기하', '왕하', 25, '구약'),
    B('역대상', '대상', 29, '구약'), B('역대하', '대하', 36, '구약'), B('에스라', '스', 10, '구약'), B('느헤미야', '느', 13, '구약'),
    B('에스더', '에', 10, '구약'), B('욥기', '욥', 42, '구약'), B('시편', '시', 150, '구약'), B('잠언', '잠', 31, '구약'),
    B('전도서', '전', 12, '구약'), B('아가', '아', 8, '구약'), B('이사야', '사', 66, '구약'), B('예레미야', '렘', 52, '구약'),
    B('예레미야애가', '애', 5, '구약'), B('에스겔', '겔', 48, '구약'), B('다니엘', '단', 12, '구약'), B('호세아', '호', 14, '구약'),
    B('요엘', '욜', 3, '구약'), B('아모스', '암', 9, '구약'), B('오바댜', '옵', 1, '구약'), B('요나', '욘', 4, '구약'),
    B('미가', '미', 7, '구약'), B('나훔', '나', 3, '구약'), B('하박국', '합', 3, '구약'), B('스바냐', '습', 3, '구약'),
    B('학개', '학', 2, '구약'), B('스가랴', '슥', 14, '구약'), B('말라기', '말', 4, '구약'),
    B('마태복음', '마', 28, '신약'), B('마가복음', '막', 16, '신약'), B('누가복음', '눅', 24, '신약'), B('요한복음', '요', 21, '신약'),
    B('사도행전', '행', 28, '신약'), B('로마서', '롬', 16, '신약'), B('고린도전서', '고전', 16, '신약'), B('고린도후서', '고후', 13, '신약'),
    B('갈라디아서', '갈', 6, '신약'), B('에베소서', '엡', 6, '신약'), B('빌립보서', '빌', 4, '신약'), B('골로새서', '골', 4, '신약'),
    B('데살로니가전서', '살전', 5, '신약'), B('데살로니가후서', '살후', 3, '신약'), B('디모데전서', '딤전', 6, '신약'), B('디모데후서', '딤후', 4, '신약'),
    B('디도서', '딛', 3, '신약'), B('빌레몬서', '몬', 1, '신약'), B('히브리서', '히', 13, '신약'), B('야고보서', '약', 5, '신약'),
    B('베드로전서', '벧전', 5, '신약'), B('베드로후서', '벧후', 3, '신약'), B('요한일서', '요일', 5, '신약'), B('요한이서', '요이', 1, '신약'),
    B('요한삼서', '요삼', 1, '신약'), B('유다서', '유', 1, '신약'), B('요한계시록', '계', 22, '신약')
  ];
  var BOOK_MAP = {};
  BOOKS.forEach(function (b) { BOOK_MAP[b.n] = b; });

  /* ---------- helpers ---------- */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function $(id) { return document.getElementById(id); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function isoOf(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseISO(s) {
    var p = String(s || '').split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }
  function validISO(s) { return /^\d{4}-\d{2}-\d{2}$/.test(String(s || '')); }
  function todayISO() { return isoOf(new Date()); }
  function todayKorean() {
    var d = new Date();
    return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
  }
  function uid() { return 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function pct(a, b) { return b ? Math.round(a / b * 100) : 0; }
  function numOf(s) { var n = parseInt(String(s || '').replace(/[^0-9]/g, ''), 10); return isNaN(n) ? 0 : n; }
  /* 이름 대신 저장하는 익명 번호 — 같은 명단이면 언제나 같은 값이 나옵니다. */
  function hashOf(s) {
    var h = 5381, i, str = String(s || '');
    for (i = 0; i < str.length; i++) h = (((h * 33) >>> 0) + str.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }
  function weekNo(iso) { return Math.ceil(parseISO(iso).getDate() / 7); }
  function weekLabel(iso) {
    var d = parseISO(iso);
    return (d.getMonth() + 1) + '월 ' + weekNo(iso) + '주 (' + (d.getMonth() + 1) + '/' + d.getDate() + ')';
  }
  function weekShort(iso) {
    var d = parseISO(iso);
    return (d.getMonth() + 1) + '월 ' + weekNo(iso) + '주';
  }
  function currentWeekLabel() {
    var d = new Date();
    return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + Math.ceil(d.getDate() / 7) + '주차';
  }
  function upcomingSundays(n) {
    var d = new Date(); d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + ((7 - d.getDay()) % 7));
    var out = [];
    for (var i = 0; i < n; i++) { out.push(isoOf(d)); d.setDate(d.getDate() + 7); }
    return out;
  }
  function thisSunday() { return upcomingSundays(1)[0]; }
  function sundayOptions() {
    var base = parseISO(thisSunday()), out = [], i, d;
    for (i = -5; i <= 2; i++) { d = new Date(base.getTime()); d.setDate(d.getDate() + i * 7); out.push(isoOf(d)); }
    return out;
  }

  /* ---------- crypto ---------- */
  function b64bytes(s) {
    var bin = atob(s), n = bin.length, out = new Uint8Array(n), i;
    for (i = 0; i < n; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  async function decryptPayload(payload, pass) {
    if (!(window.crypto && window.crypto.subtle && window.crypto.subtle.importKey)) throw new Error('nocrypto');
    if (!payload || !payload.ct) throw new Error('format');
    var enc = new TextEncoder();
    var km = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
    var key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: b64bytes(payload.salt), iterations: payload.iter || 310000, hash: 'SHA-256' },
      km, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    var plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: b64bytes(payload.iv), tagLength: 128 }, key, b64bytes(payload.ct));
    return JSON.parse(new TextDecoder().decode(plain));
  }

  /* ---------- 데이터 원본 ---------- */
  var blobs = {};        // 받아 둔 암호문
  var srcData = {};      // 푼 자료
  var srcStatus = {};    // 'ok' | 'locked' | 'error'
  var srcErr = {};
  var passInUse = '';

  async function getBlob(id) {
    if (blobs[id]) return blobs[id];
    var def = SRC_DEF.filter(function (s) { return s.id === id; })[0];
    var res = await fetch(def.url, { cache: 'no-store', credentials: 'omit' });
    if (!res.ok) throw new Error('http:' + res.status);
    blobs[id] = await res.json();
    return blobs[id];
  }

  async function trySources(pass, ids) {
    var out = { ok: 0, locked: 0, error: 0 };
    await Promise.all(ids.map(async function (id) {
      try {
        var blob = await getBlob(id);
        try {
          srcData[id] = await decryptPayload(blob, pass);
          srcStatus[id] = 'ok'; out.ok++;
        } catch (e) {
          if (String(e && e.message) === 'nocrypto') { srcStatus[id] = 'error'; srcErr[id] = '이 브라우저에서는 AES 복호화를 쓸 수 없습니다.'; out.error++; }
          else { srcStatus[id] = 'locked'; out.locked++; }
        }
      } catch (e) {
        srcStatus[id] = 'error';
        srcErr[id] = String((e && e.message) || e);
        out.error++;
      }
    }));
    return out;
  }

  /* ---------- 명단 구성 ---------- */
  var BASE = { households: [], suns: [], comms: [], dists: [], newcomers: [], week: null, dirTotal: 0, personTotal: 0 };

  var ROLE_SUFFIX = ['안수집사', '협동안수집사', '은퇴안수집사', '명예권사', '협동장로', '시무장로', '은퇴장로', '전도사', '집사', '권사', '장로', '목사', '사모', '선교사', '성도'];
  function splitPersons(name) {
    return String(name || '').split('/').map(function (s) { return s.trim(); }).filter(Boolean);
  }
  function personBase(p) {
    var s = String(p || '').replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
    var role = '';
    for (var i = 0; i < ROLE_SUFFIX.length; i++) {
      var r = ROLE_SUFFIX[i];
      if (s.length > r.length && s.slice(-r.length) === r) {
        role = r; s = s.slice(0, -r.length).trim(); break;
      }
    }
    return { name: s, role: role };
  }
  function normComm(c) {
    var s = String(c || '').trim();
    if (!s) return '';
    if (s === '미배정' || s === '미분류' || s === '미분류 공동체') return '순미정자';
    if (s.length > 3 && s.slice(-3) === '공동체') return s.slice(0, -3).trim();
    return s;
  }
  function commRank(c) { var i = COMM_ORDER.indexOf(c); return i < 0 ? 90 : i; }
  function baseStatusOf(status) {
    var s = String(status || '');
    if (!s) return '';
    if (s.indexOf('출석') === 0) return '출석';
    return '결석';
  }

  function buildBase() {
    BASE = { households: [], suns: [], comms: [], dists: [], newcomers: [], week: null, dirTotal: 0, personTotal: 0 };
    var dirRows = Array.isArray(srcData.directory) ? srcData.directory : null;
    var byName = {};
    if (dirRows) {
      BASE.dirTotal = dirRows.length;
      dirRows.forEach(function (r) {
        if (!r || !r.n) return;
        (byName[r.n] = byName[r.n] || []).push(r);
      });
    }
    function matchDir(nm, comm, dist, sun) {
      var cand = byName[nm] || byName[nm.replace(/\d+$/, '')] || null;
      if (!cand || !cand.length) return null;
      if (cand.length === 1) return cand[0];
      var hit = cand.filter(function (r) {
        return normComm(r.c) === comm && (r.d || '') === dist && (r.g || '') === sun;
      });
      return hit.length === 1 ? hit[0] : null;
    }

    var items = null;
    if (srcData.roster && Array.isArray(srcData.roster.weeks) && srcData.roster.weeks.length) {
      var w = srcData.roster.weeks[srcData.roster.weeks.length - 1];
      if (w && Array.isArray(w.items) && w.items.length) {
        items = w.items;
        BASE.week = { date: w.date || '', label: w.label || '', source: w.source || '' };
      }
    }

    var houses = [];
    if (items) {
      items.forEach(function (it) {
        var comm = normComm(it.community) || '순미정자';
        var dist = String(it.district || '');
        var sun = String(it.sun || '');
        var name = String(it.name || '').trim();
        if (!name) return;
        var persons = splitPersons(name).map(function (p) {
          var pb = personBase(p);
          var hit = matchDir(pb.name, comm, dist, sun);
          return {
            raw: p,
            name: pb.name,
            role: pb.role,
            dirRole: hit ? String(hit.rs || hit.rc || '') : '',
            birth: hit && validISO(hit.b) ? hit.b : '',
            phone: hit && hit.p1 ? String(hit.p1) : ''
          };
        });
        var lead = persons.filter(function (p) { return p.dirRole; })[0];
        houses.push({
          hid: 'h' + hashOf(comm + '|' + dist + '|' + sun + '|' + name),
          sid: comm + '|' + dist + '|' + sun,
          comm: comm, dist: dist, sun: sun, name: name,
          role: String(it.role || ''),
          phone: String(it.phone || ''),
          base: baseStatusOf(it.status),
          note: String(it.note || ''),
          reason: String(it.reason || ''),
          persons: persons,
          dirRole: lead ? lead.dirRole : (persons[0] ? persons[0].dirRole : '')
        });
      });
    } else if (dirRows) {
      /* 결석자 체크 자료를 못 열었을 때: 교적부의 공동체·교구·순 배정만으로 구성 */
      dirRows.forEach(function (r) {
        if (!r || !r.n) return;
        var comm = normComm(r.c);
        var dist = String(r.d || '');
        var sun = String(r.g || '');
        if (!sun && !dist) return;
        var nm = String(r.n) + (r.rs ? ' ' + r.rs : '');
        houses.push({
          hid: 'h' + hashOf(comm + '|' + dist + '|' + sun + '|' + nm),
          sid: (comm || '순미정자') + '|' + dist + '|' + sun,
          comm: comm || '순미정자', dist: dist, sun: sun, name: nm,
          role: '', phone: String(r.p1 || ''), base: '', note: '', reason: '',
          persons: [{ raw: nm, name: String(r.n), role: String(r.rs || ''), dirRole: String(r.rs || r.rc || ''), birth: validISO(r.b) ? r.b : '', phone: String(r.p1 || '') }],
          dirRole: String(r.rs || r.rc || '')
        });
      });
    }

    houses.sort(function (a, b) {
      return (commRank(a.comm) - commRank(b.comm)) ||
        (numOf(a.dist) - numOf(b.dist)) ||
        String(a.dist).localeCompare(String(b.dist), 'ko') ||
        (numOf(a.sun) - numOf(b.sun)) ||
        String(a.sun).localeCompare(String(b.sun), 'ko') ||
        String(a.name).localeCompare(String(b.name), 'ko');
    });
    BASE.households = houses;
    BASE.personTotal = houses.reduce(function (s, h) { return s + Math.max(1, h.persons.length); }, 0);

    /* 순 조직 */
    var sunMap = {}, suns = [];
    houses.forEach(function (h) {
      var k = h.comm + '|' + h.dist + '|' + h.sun;
      var s = sunMap[k];
      if (!s) {
        s = sunMap[k] = { sid: k, comm: h.comm, dist: h.dist, sun: h.sun, leader: '', leaderRole: '', n: 0 };
        suns.push(s);
      }
      s.n++;
      if (h.role && h.comm !== '순미정자') { s.leader = h.name; s.leaderRole = h.role; }
    });
    suns.sort(function (a, b) {
      return (commRank(a.comm) - commRank(b.comm)) || (numOf(a.dist) - numOf(b.dist)) || (numOf(a.sun) - numOf(b.sun));
    });
    BASE.suns = suns;

    var cset = {}, dset = {};
    houses.forEach(function (h) { cset[h.comm] = true; if (h.dist) dset[h.dist] = true; });
    BASE.comms = COMM_ORDER.filter(function (c) { return cset[c]; });
    Object.keys(cset).forEach(function (c) { if (BASE.comms.indexOf(c) < 0) BASE.comms.push(c); });
    BASE.dists = Object.keys(dset).sort(function (a, b) {
      return ((/\d/.test(a) ? numOf(a) : 999) - (/\d/.test(b) ? numOf(b) : 999)) || String(a).localeCompare(String(b), 'ko');
    });

    /* 새가족 — 교적 등록일 기준 최근 6개월 */
    if (dirRows) {
      var today = new Date(); today.setHours(0, 0, 0, 0);
      var cut = new Date(today.getTime()); cut.setDate(cut.getDate() - 183);
      var cutISO = isoOf(cut), todayI = isoOf(today);
      BASE.newcomers = dirRows.filter(function (r) {
        return r && r.n && validISO(r.rd) && r.rd >= cutISO && r.rd <= todayI;
      }).map(function (r) {
        var nm = String(r.n) + (r.rs ? ' ' + r.rs : '');
        return {
          key: 'rd|' + r.n + '|' + r.rd,
          name: nm,
          date: r.rd,
          birth: validISO(r.b) ? r.b : '',
          phone: String(r.p1 || ''),
          rel: [normComm(r.c) ? (COMM_LABEL[normComm(r.c)] || r.c) : '', r.d || '', r.g || ''].filter(Boolean).join(' · ')
        };
      }).sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    }

    window.__hubInfo = {
      households: BASE.households.length,
      suns: BASE.suns.length,
      communities: BASE.comms.length,
      dirTotal: BASE.dirTotal,
      newcomers: BASE.newcomers.length,
      rosterWeek: BASE.week ? BASE.week.date : ''
    };
    _attCache = { week: null, map: null };
  }

  function findHouse(hid) {
    for (var i = 0; i < BASE.households.length; i++) if (BASE.households[i].hid === hid) return BASE.households[i];
    return null;
  }

  /* ---------- state ---------- */
  function blankState() {
    return {
      v: 2,
      att: {},
      prayers: [],
      visits: [],
      serving: [],
      nc: {},
      ncExtra: [],
      bible: { done: [] },
      qt: [],
      ui: {
        tab: 'dashboard', comm: '전체', dist: '전체', sun: '전체', chartMode: 'comm',
        attWeek: '', serveWeek: 'all', serveDept: 'all', ncFilter: '전체', bibleMode: 'core'
      }
    };
  }
  var state = blankState();

  function normalizeState(raw) {
    var s = blankState();
    if (!raw || typeof raw !== 'object') return s;
    if (raw.att && typeof raw.att === 'object' && !Array.isArray(raw.att)) {
      Object.keys(raw.att).forEach(function (wk) {
        if (!validISO(wk)) return;
        var m = raw.att[wk];
        if (!m || typeof m !== 'object') return;
        var out = {};
        Object.keys(m).forEach(function (k) { if (ATT_ST.indexOf(m[k]) >= 0) out[k] = m[k]; });
        if (Object.keys(out).length) s.att[wk] = out;
      });
    }
    if (Array.isArray(raw.prayers)) {
      s.prayers = raw.prayers.map(function (p) {
        if (!p || !p.text) return null;
        return { id: p.id || uid(), hid: String(p.hid || ''), name: String(p.name || ''), group: String(p.group || ''), text: String(p.text), done: !!p.done };
      }).filter(Boolean);
    }
    if (Array.isArray(raw.visits)) {
      s.visits = raw.visits.map(function (v) {
        if (!v || !v.note) return null;
        return { id: v.id || uid(), hid: String(v.hid || ''), name: String(v.name || ''), group: String(v.group || ''), date: validISO(v.date) ? v.date : todayISO(), note: String(v.note) };
      }).filter(Boolean);
    }
    if (Array.isArray(raw.serving)) {
      s.serving = raw.serving.map(function (x) {
        if (!x || !x.name) return null;
        return {
          id: x.id || uid(), date: validISO(x.date) ? x.date : upcomingSundays(1)[0],
          dept: String(x.dept || DEPTS[0]), role: String(x.role || ''),
          name: String(x.name), st: SERVE_ST.indexOf(x.st) >= 0 ? x.st : '대기'
        };
      }).filter(Boolean);
    }
    if (raw.nc && typeof raw.nc === 'object' && !Array.isArray(raw.nc)) {
      Object.keys(raw.nc).forEach(function (k) {
        var v = raw.nc[k]; if (!v || typeof v !== 'object') return;
        var w = Array.isArray(v.weeks) ? v.weeks : [], weeks = [];
        for (var i = 0; i < 5; i++) weeks.push(!!w[i]);
        s.nc[k] = { weeks: weeks, barnabas: String(v.barnabas || '') };
      });
    }
    if (Array.isArray(raw.ncExtra)) {
      s.ncExtra = raw.ncExtra.map(function (n) {
        if (!n || !n.name) return null;
        var w = Array.isArray(n.weeks) ? n.weeks : [], weeks = [];
        for (var i = 0; i < 5; i++) weeks.push(!!w[i]);
        return {
          id: n.id || uid(), key: String(n.key || n.id || uid()), name: String(n.name),
          date: validISO(n.date) ? n.date : todayISO(), barnabas: String(n.barnabas || ''),
          phone: String(n.phone || ''), rel: String(n.rel || ''), weeks: weeks
        };
      }).filter(Boolean);
    }
    if (raw.bible && Array.isArray(raw.bible.done)) {
      s.bible.done = raw.bible.done.filter(function (n) { return !!BOOK_MAP[n]; });
    }
    if (Array.isArray(raw.qt)) {
      s.qt = raw.qt.map(function (q) {
        if (!q || !q.text) return null;
        return {
          id: q.id || uid(), author: String(q.author || ''), date: validISO(q.date) ? q.date : todayISO(),
          passage: String(q.passage || ''), text: String(q.text), amen: Number(q.amen) || 0
        };
      }).filter(Boolean);
    }
    if (raw.ui && typeof raw.ui === 'object') {
      var u = raw.ui;
      if (['dashboard', 'groups', 'serving', 'newcomers', 'bible'].indexOf(u.tab) >= 0) s.ui.tab = u.tab;
      if (typeof u.comm === 'string') s.ui.comm = u.comm;
      if (typeof u.dist === 'string') s.ui.dist = u.dist;
      if (typeof u.sun === 'string') s.ui.sun = u.sun;
      if (['comm', 'dist', 'sun'].indexOf(u.chartMode) >= 0) s.ui.chartMode = u.chartMode;
      if (validISO(u.attWeek)) s.ui.attWeek = u.attWeek;
      if (u.serveWeek === 'all' || validISO(u.serveWeek)) s.ui.serveWeek = u.serveWeek;
      if (u.serveDept === 'all' || DEPTS.indexOf(u.serveDept) >= 0) s.ui.serveDept = u.serveDept;
      if (NC_FILTERS.indexOf(u.ncFilter) >= 0) s.ui.ncFilter = u.ncFilter;
      if (u.bibleMode === 'all' || u.bibleMode === 'core') s.ui.bibleMode = u.bibleMode;
    }
    return s;
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return;
      state = normalizeState(JSON.parse(raw));
    } catch (err) {
      window.__hubErrors.push('load: ' + String(err && err.message || err));
    }
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (err) {
      toast('저장 공간이 부족합니다. 백업 후 오래된 기록을 정리해 주세요.');
    }
  }

  /* ---------- toast ---------- */
  var toastTimer = null;
  function toast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2600);
  }

  /* ---------- 출석 (주일별) ---------- */
  function attWeek() {
    var list = sundayOptions();
    if (state.ui.attWeek && list.indexOf(state.ui.attWeek) >= 0) return state.ui.attWeek;
    return thisSunday();
  }
  function baseAttMap() {
    var m = {};
    BASE.households.forEach(function (h) { m[h.hid] = h.base || '출석'; });
    return m;
  }
  var _attCache = { week: null, map: null };
  function attMap(week) {
    if (state.att[week]) return state.att[week];
    if (_attCache.week === week && _attCache.map) return _attCache.map;
    _attCache = { week: week, map: baseAttMap() };
    return _attCache.map;
  }
  function attOf(h, week) {
    var m = attMap(week || attWeek());
    return m[h.hid] || h.base || '출석';
  }
  function setAtt(hid, st) {
    if (ATT_ST.indexOf(st) < 0) return;
    var wk = attWeek();
    if (!state.att[wk]) state.att[wk] = baseAttMap();
    state.att[wk][hid] = st;
    save();
    cloudPush(wk, hid, st);
  }

  /* ---------- 출석 클라우드 동기화 ----------
     저장되는 것은 week(주일)·hid(익명 가구 번호)·status 뿐입니다. 실명은 오르지 않습니다.
     버튼을 누르면 이 기기 화면은 바로 바뀌고, 클라우드 저장은 뒤에서 조용히 따라갑니다. */
  var _cloud = { seq: 0, week: '', pending: {}, timer: null, failAt: 0 };

  function cloudRpc(name, params) {
    return fetch(SB_URL + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: { 'apikey': SB_KEY, 'Authorization': 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(params || {})
    }).then(function (res) {
      if (!res.ok) throw new Error('http:' + res.status);
      return res.json();
    });
  }

  function attViews() {
    renderKPI(); renderGroupChart(); renderUrgent(); renderMembers();
  }

  function cloudLoad(week) {
    week = week || attWeek();
    if (!week) return Promise.resolve({ ok: false, changed: false });
    var seq = ++_cloud.seq;
    return cloudRpc('get_hub_attendance', { p_week: week }).then(function (rows) {
      if (seq !== _cloud.seq || attWeek() !== week) return { ok: true, changed: false };  /* 더 최근 요청이 있으면 버림 */
      if (!Array.isArray(rows)) return { ok: true, changed: false };
      var m = state.att[week], changed = false;
      if (!m) { if (!rows.length) return { ok: true, changed: false }; m = state.att[week] = {}; }
      rows.forEach(function (r) {
        if (!r || !r.hid || ATT_ST.indexOf(r.status) < 0) return;
        if (_cloud.pending[week + '|' + r.hid]) return;   /* 방금 누른 값이 저장 중이면 덮어쓰지 않음 */
        if (m[r.hid] !== r.status) { m[r.hid] = r.status; changed = true; }
      });
      if (changed) { save(); attViews(); }
      _cloud.week = week;
      return { ok: true, changed: changed };
    }).catch(function (err) {
      window.__hubErrors.push('cloud-load: ' + String(err && err.message || err));
      return { ok: false, changed: false };
    });
  }

  function cloudPush(wk, hid, st) {
    var k = wk + '|' + hid;
    _cloud.pending[k] = (_cloud.pending[k] || 0) + 1;
    function done() {
      var n = (_cloud.pending[k] || 1) - 1;
      if (n > 0) _cloud.pending[k] = n; else delete _cloud.pending[k];
    }
    cloudRpc('set_hub_attendance', { p_week: wk, p_hid: hid, p_status: st }).then(function (ok) {
      done();
      if (ok === false) window.__hubErrors.push('cloud-save: rejected');
    }).catch(function (err) {
      done();
      window.__hubErrors.push('cloud-save: ' + String(err && err.message || err));
      if (Date.now() - _cloud.failAt > 20000) {
        _cloud.failAt = Date.now();
        toast('출석 상태를 클라우드에 저장하지 못했습니다. 이 기기에는 저장되었습니다.');
      }
    });
  }

  /* 다른 기기에서 바꾼 출석도 곧 보이게 — 화면을 보고 있을 때만 주기적으로 확인합니다. */
  function cloudWatch() {
    if (_cloud.timer) return;
    _cloud.timer = setInterval(function () {
      if (!document.hidden && window.__hubReady) cloudLoad(attWeek());
    }, 30000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && window.__hubReady) cloudLoad(attWeek());
    });
    window.addEventListener('focus', function () {
      if (window.__hubReady) cloudLoad(attWeek());
    });
  }

  /* 잠금을 푼 뒤 콘솔에서 가구별 익명 번호를 확인할 때 (실명은 이미 이 화면 안에 있는 값) */
  window.__hubHidDump = function () {
    return BASE.households.map(function (h) {
      return { hid: h.hid, name: h.name, comm: h.comm, dist: h.dist, sun: h.sun, base: h.base || '' };
    });
  };

  /* ---------- metrics ---------- */
  function counts(list, week) {
    var o = { onsite: 0, online: 0, absent: 0, total: list.length };
    list.forEach(function (h) {
      var st = attOf(h, week);
      if (st === '출석') o.onsite++;
      else if (st === '온라인') o.online++;
      else o.absent++;
    });
    o.attend = o.onsite + o.online;
    o.rate = pct(o.attend, o.total);
    return o;
  }

  /* ---------- charter ---------- */
  function ncs() {
    var base = BASE.newcomers.map(function (n) {
      var loc = state.nc[n.key];
      return {
        key: n.key, name: n.name, date: n.date, birth: n.birth, phone: n.phone, rel: n.rel,
        barnabas: loc ? loc.barnabas : '',
        weeks: loc ? loc.weeks.slice() : [false, false, false, false, false],
        manual: false
      };
    });
    var extra = state.ncExtra.map(function (n) {
      var loc = state.nc[n.key];
      return {
        key: n.key, name: n.name, date: n.date, birth: n.birth, phone: n.phone, rel: n.rel,
        barnabas: loc ? loc.barnabas : n.barnabas,
        weeks: loc ? loc.weeks.slice() : (n.weeks || [false, false, false, false, false]),
        manual: true
      };
    });
    return base.concat(extra).sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
  }
  function doneWeeks(n) { return (n.weeks || []).filter(Boolean).length; }
  function ensureNc(key) {
    if (!state.nc[key]) state.nc[key] = { weeks: [false, false, false, false, false], barnabas: '' };
    return state.nc[key];
  }

  /* ---------- render: header ---------- */
  function renderWeekChip() {
    var t = $('weekText');
    if (t) t.textContent = currentWeekLabel();
    var s = $('weekTextShort');
    if (s) {
      var d = new Date();
      s.textContent = (d.getMonth() + 1) + '월 ' + Math.ceil(d.getDate() / 7) + '주차';
    }
  }

  /* ---------- render: 자료 배너 ---------- */
  function renderBanner() {
    var host = $('srcBanner');
    if (!host) return;
    var locked = SRC_DEF.filter(function (s) { return srcStatus[s.id] === 'locked'; });
    var errs = SRC_DEF.filter(function (s) { return srcStatus[s.id] === 'error'; });
    var lines = [], tone = '', canRetry = false;

    if (locked.length) {
      tone = 'warn';
      lines.push('<b>' + locked.map(function (s) { return esc(s.name); }).join(', ') + '</b>이(가) 다른 비밀번호로 잠겨 있습니다. 나머지 자료는 지금 열려 있습니다.');
      canRetry = true;
    }
    if (errs.length) {
      tone = tone || 'tone-err';
      lines.push(errs.map(function (s) {
        return esc(s.name) + '을(를) 불러오지 못했습니다' + (srcErr[s.id] ? ' (' + esc(srcErr[s.id]) + ')' : '');
      }).join(' · '));
      canRetry = true;
    }
    if (!srcData.roster && srcData.directory) lines.push('순 조직·순장 정보가 없어 교적부의 공동체·교구·순 배정으로 표시합니다.');
    if (!srcData.directory) lines.push('교적부를 열지 못해 직분·생일·새가족 등록일 정보가 비어 있습니다.');
    if (!BASE.households.length) {
      tone = 'tone-err';
      lines.push('표시할 명단이 없습니다. 잠금을 풀면 교적부·결석자 체크 자료에서 순원 명단을 읽어 옵니다.');
    }

    if (!lines.length) { host.hidden = true; host.innerHTML = ''; return; }
    host.className = 'src-banner ' + (tone === 'warn' ? '' : tone);
    host.innerHTML = '<span class="sb-text">' + lines.join('<br>') + '</span>' +
      (canRetry ? '<button class="sb-btn" type="button" data-act="retry-pw">🔑 다른 비밀번호로 열기</button>' : '');
    host.hidden = false;
  }

  /* ---------- render: KPI ---------- */
  function renderKPI() {
    var host = $('kpiGrid');
    if (!host) return;
    var wk = attWeek();
    var c = counts(BASE.households, wk);
    var sv = { '확정': 0, '대기': 0, '대타요청': 0 };
    state.serving.forEach(function (s) { if (sv[s.st] != null) sv[s.st]++; });
    var suns = BASE.suns.filter(function (s) { return s.comm !== '순미정자'; });
    var leaders = suns.filter(function (s) { return s.leader; }).length;
    var list = ncs();
    var prog = list.filter(function (n) { var c2 = doneWeeks(n); return c2 > 0 && c2 < 5; }).length;
    var done = list.filter(function (n) { return doneWeeks(n) >= 5; }).length;
    var biblePct = state.ui.bibleMode === 'core' ? pct(CORE.filter(function (n) { return state.bible.done.indexOf(n) >= 0; }).length, CORE.length)
      : pct(state.bible.done.length, 66);
    var bibleDone = state.ui.bibleMode === 'core' ? CORE.filter(function (n) { return state.bible.done.indexOf(n) >= 0; }).length : state.bible.done.length;

    host.innerHTML = [
      kpiHTML({
        label: '이번 주 공동체 출석률', ico: '👥', icoClass: '',
        value: c.rate + '%', small: ' ' + c.attend + '/' + c.total + '가구',
        sub: '현장 ' + c.onsite + ' · 온라인 ' + c.online + ' · 결석 ' + c.absent,
        link: '출석 체크하러 가기', tab: 'groups'
      }),
      kpiHTML({
        label: '순 조직', ico: '🧭', icoClass: 'green',
        value: suns.length + '개', small: ' 순',
        sub: '순장 <b>' + leaders + '명</b> · ' + BASE.households.length + '가구 · 교적 ' + (BASE.dirTotal || 0).toLocaleString('ko-KR') + '명',
        link: '공동체 · 교구 · 순 보기', tab: 'groups'
      }),
      kpiHTML({
        label: '주일 봉사 배정', ico: '📅', icoClass: 'blue',
        value: sv['확정'] + '건', small: ' 확정',
        sub: '대기·대타 <b>' + (sv['대기'] + sv['대타요청']) + '건</b>',
        link: '봉사 스케줄 관리', tab: 'serving'
      }),
      kpiHTML({
        label: '새가족 양육 진행', ico: '💗', icoClass: 'rose',
        value: prog + '명', small: ' 진행',
        sub: '정착 수료 <b>' + done + '명</b> · 등록 ' + list.length + '명',
        link: '새가족 트래커 보기', tab: 'newcomers'
      }),
      kpiHTML({
        label: '성경 통독 진행률', ico: '📖', icoClass: 'blue',
        value: biblePct + '%', small: '',
        sub: bibleDone + '/' + (state.ui.bibleMode === 'core' ? 12 : 66) + '권 완료',
        link: '통독표 & 묵상 기록', tab: 'bible'
      })
    ].join('');
  }

  function kpiHTML(o) {
    return '<div class="kpi">' +
      '<div class="kpi-top"><span class="kpi-label">' + esc(o.label) + '</span>' +
      '<span class="kpi-ico ' + (o.icoClass || '') + '" aria-hidden="true">' + o.ico + '</span></div>' +
      '<div class="kpi-value">' + o.value + (o.small ? '<small>' + o.small + '</small>' : '') + '</div>' +
      '<div class="kpi-sub">' + o.sub + '</div>' +
      '<button class="kpi-link" type="button" data-act="tab" data-tab="' + o.tab + '">' + esc(o.link) + ' →</button>' +
      '</div>';
  }

  /* ---------- render: charts ---------- */
  function chartGroups(mode) {
    var wk = attWeek(), rows = [];
    if (mode === 'comm') {
      BASE.comms.forEach(function (c) {
        var list = BASE.households.filter(function (h) { return h.comm === c; });
        var o = counts(list, wk);
        o.label = c === '순미정자' ? '순 미정' : c;
        o.sub = COMM_LABEL[c] || c;
        rows.push(o);
      });
    } else if (mode === 'dist') {
      var ds = BASE.dists.slice();
      if (BASE.households.some(function (h) { return !h.dist; })) ds.push('');
      ds.forEach(function (d) {
        var list = BASE.households.filter(function (h) { return (h.dist || '') === d; });
        if (!list.length) return;
        var o = counts(list, wk);
        o.label = (!d || d === '미배정') ? '교구 미정' : d;
        o.sub = '가구';
        rows.push(o);
      });
    } else {
      BASE.suns.forEach(function (s) {
        var list = BASE.households.filter(function (h) {
          return h.comm === s.comm && h.dist === s.dist && h.sun === s.sun;
        });
        var o = counts(list, wk);
        o.label = s.comm === '순미정자' ? '순 미정' : (s.dist ? s.dist + ' ' : '') + (s.sun && s.sun !== '-' ? s.sun : '순 미정');
        o.sub = s.comm === '순미정자' ? '순 미정' : s.comm;
        o.leader = s.leader;
        rows.push(o);
      });
    }
    return rows;
  }

  function renderGroupChart() {
    var host = $('chartGroups');
    if (!host) return;
    var mode = state.ui.chartMode;
    var rows = chartGroups(mode);
    var title = $('chartTitle'), sub = $('chartSub');
    if (title) title.textContent = mode === 'comm' ? '공동체별 출석 현황' : (mode === 'dist' ? '교구별 출석 현황' : '순별 출석 현황');
    if (sub) {
      sub.textContent = (BASE.week && BASE.week.date)
        ? '지난 주일(' + weekShort(BASE.week.date) + ') 결석자 체크를 기준으로 채웠습니다 · ' + weekLabel(attWeek()) + ' 주일'
        : '이번 주 출석을 바꾸면 바로 반영됩니다.';
    }

    var legend = $('chartLegend');
    if (legend) {
      legend.innerHTML = [['현장 출석', '#4f46e5'], ['온라인', '#06b6d4'], ['결석', '#d5dbe4']].map(function (p) {
        return '<span class="legend-item"><i class="legend-dot" style="background:' + p[1] + '"></i>' + p[0] + '</span>';
      }).join('');
    }

    if (!rows.length) {
      host.innerHTML = '<div class="empty">표시할 명단이 없습니다. 잠금을 풀면 순원 명단을 읽어 옵니다.</div>';
      return;
    }

    if (mode === 'sun') {
      host.innerHTML = '<div class="chart-rows">' + rows.map(function (r) {
        var w1 = r.total ? (r.onsite / r.total * 100) : 0;
        var w2 = r.total ? (r.online / r.total * 100) : 0;
        var w3 = r.total ? (r.absent / r.total * 100) : 0;
        return '<div class="crow" title="' + esc(r.sub + ' · 순장 ' + (r.leader || '미지정')) + '">' +
          '<span class="crow-label">' + esc(r.label) + '</span>' +
          '<span class="crow-bar">' +
          '<span style="width:' + w1.toFixed(1) + '%;background:#4f46e5"></span>' +
          '<span style="width:' + w2.toFixed(1) + '%;background:#06b6d4"></span>' +
          '<span style="width:' + w3.toFixed(1) + '%;background:#d5dbe4"></span>' +
          '</span>' +
          '<span class="crow-val">' + r.attend + '/' + r.total + ' · ' + r.rate + '%</span>' +
          '</div>';
      }).join('') + '</div>';
      return;
    }

    var w = Math.max(260, Math.floor(host.clientWidth || 320));
    var max = 1;
    rows.forEach(function (r) { if (r.total > max) max = r.total; });
    var padL = 26, padR = 8, padT = 10, padB = 38, h = 224;
    var plotW = Math.max(40, w - padL - padR);
    var base = h - padB;
    var plotH = base - padT;
    var slot = plotW / Math.max(1, rows.length);
    var bw = Math.min(46, Math.max(12, slot * 0.5));
    var yOf = function (v) { return base - (v / max) * plotH; };
    var steps = Math.min(max, 5);

    var svg = '<svg class="chart-svg" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc(mode === 'comm' ? '공동체별' : '교구별') + ' 출석 현황 막대 차트" xmlns="http://www.w3.org/2000/svg">';
    for (var i = 0; i <= steps; i++) {
      var val = Math.round(max * i / steps);
      var yy = yOf(val);
      svg += '<line x1="' + padL + '" y1="' + yy.toFixed(1) + '" x2="' + (w - padR) + '" y2="' + yy.toFixed(1) + '" stroke="#eef1f5" stroke-width="1"/>';
      svg += '<text x="' + (padL - 6) + '" y="' + (yy + 3.5).toFixed(1) + '" text-anchor="end" font-size="10.5" fill="#93a0ae">' + val + '</text>';
    }
    rows.forEach(function (r, idx) {
      var cx = padL + slot * (idx + 0.5);
      var x = cx - bw / 2;
      var acc = 0;
      [['#4f46e5', r.onsite], ['#06b6d4', r.online], ['#d5dbe4', r.absent]].forEach(function (pair) {
        var v = pair[1];
        if (!v) return;
        var y0 = yOf(acc + v), y1 = yOf(acc);
        svg += '<rect x="' + x.toFixed(1) + '" y="' + y0.toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(1, y1 - y0).toFixed(1) + '" fill="' + pair[0] + '"/>';
        acc += v;
      });
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (base + 17) + '" text-anchor="middle" font-size="11.5" font-weight="600" fill="#5b6675">' + esc(r.label) + '</text>';
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (base + 31) + '" text-anchor="middle" font-size="10.5" fill="#93a0ae">' + r.rate + '%</text>';
    });
    svg += '<line x1="' + padL + '" y1="' + (base + 0.5) + '" x2="' + (w - padR) + '" y2="' + (base + 0.5) + '" stroke="#dfe4ec" stroke-width="1"/>';
    svg += '</svg>';
    host.innerHTML = svg;
  }

  function renderServeChart(list) {
    var host = $('serveChart');
    if (!host) return;
    var colors = { '확정': '#059669', '대기': '#f59e0b', '대타요청': '#ef4444' };
    var c = { '확정': 0, '대기': 0, '대타요청': 0 };
    list.forEach(function (s) { if (c[s.st] != null) c[s.st]++; });
    var total = list.length;
    var html = '';
    if (total) {
      html += '<div class="serve-bar" role="img" aria-label="봉사 상태 분포">' +
        SERVE_ST.map(function (k) {
          return c[k] ? '<span style="width:' + (c[k] / total * 100).toFixed(2) + '%;background:' + colors[k] + '"></span>' : '';
        }).join('') + '</div>';
    } else {
      html += '<div class="empty">표시할 봉사 배정이 없습니다.</div>';
    }
    html += '<div class="serve-legend">' + SERVE_ST.map(function (k) {
      return '<span class="legend-item"><i class="legend-dot" style="background:' + colors[k] + '"></i>' + k + ' <b>' + c[k] + '</b>건</span>';
    }).join('') + '</div>';
    host.innerHTML = html;
  }

  function renderBibleChart() {
    var host = $('bibleChart');
    if (!host) return;
    var doneSet = {};
    state.bible.done.forEach(function (n) { doneSet[n] = true; });
    var rows = ['구약', '신약'].map(function (t) {
      var list = BOOKS.filter(function (b) { return b.t === t; });
      var d = list.filter(function (b) { return doneSet[b.n]; }).length;
      return { label: t, done: d, total: list.length };
    });
    var w = Math.max(240, Math.floor(host.clientWidth || 300));
    var rowH = 34, h = rows.length * rowH + 6;
    var labelW = 36, valueW = 96;
    var barW = Math.max(40, w - labelW - valueW);
    var svg = '<svg class="chart-svg" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="구약·신약 통독 진행" xmlns="http://www.w3.org/2000/svg">';
    rows.forEach(function (r, i) {
      var y = 4 + i * rowH;
      var p = pct(r.done, r.total);
      svg += '<text x="0" y="' + (y + 15) + '" font-size="11.5" font-weight="700" fill="#5b6675">' + r.label + '</text>';
      svg += '<rect x="' + labelW + '" y="' + (y + 5) + '" width="' + barW + '" height="12" rx="6" fill="#eef1f5"/>';
      svg += '<rect x="' + labelW + '" y="' + (y + 5) + '" width="' + Math.max(2, barW * p / 100).toFixed(1) + '" height="12" rx="6" fill="#4f46e5"/>';
      svg += '<text x="' + (w - 2) + '" y="' + (y + 15) + '" text-anchor="end" font-size="11" fill="#6b7684">' + r.done + '/' + r.total + '권 · ' + p + '%</text>';
    });
    svg += '</svg>';
    host.innerHTML = svg;
  }

  /* ---------- render: urgent ---------- */
  function renderUrgent() {
    var host = $('urgentList');
    if (!host) return;
    var items = [];
    var wk = attWeek();

    state.serving.filter(function (s) { return s.st === '대타요청'; }).forEach(function (s) {
      items.push({
        title: weekShort(s.date) + ' ' + s.dept + ' (' + s.role + ')',
        sub: s.name + ' — 대체 봉사자 배정 필요',
        badge: '대타요청', tone: 'red',
        attrs: 'data-tab="serving" data-week="' + esc(s.date) + '" data-dept="' + esc(s.dept) + '"'
      });
    });

    BASE.households.filter(function (h) { return attOf(h, wk) === '결석'; }).slice(0, 4).forEach(function (h) {
      var sun = BASE.suns.filter(function (s) { return s.comm === h.comm && s.dist === h.dist && s.sun === h.sun; })[0];
      items.push({
        title: h.name,
        sub: (h.comm === '순미정자' ? '순 미정' : h.comm + ' ' + h.dist + ' ' + h.sun) + (h.note ? ' · ' + h.reason : '') + ' — 안부 연락',
        badge: '결석', tone: 'amber',
        attrs: 'data-tab="groups" data-hid="' + esc(h.hid) + '"'
      });
    });
    var absentTotal = BASE.households.filter(function (h) { return attOf(h, wk) === '결석'; }).length;
    if (absentTotal > 4) {
      items.push({
        title: '결석 ' + absentTotal + '가구 중 4가구만 표시',
        sub: '공동체 탭에서 전체 결석 명단을 볼 수 있습니다.',
        badge: '결석', tone: 'amber', attrs: 'data-tab="groups"'
      });
    }

    ncs().filter(function (n) { var c = doneWeeks(n); return c > 0 && c < 5; }).forEach(function (n) {
      items.push({
        title: n.name + ' (' + doneWeeks(n) + '/5주 완료)',
        sub: '바나바: ' + (n.barnabas || '미정') + (n.date ? ' · 등록 ' + n.date : ''),
        badge: '새가족', tone: 'indigo',
        attrs: 'data-tab="newcomers"'
      });
    });

    if (!items.length) {
      host.innerHTML = '<div class="urgent-empty">지금 확인이 필요한 항목이 없습니다 🙌</div>';
      return;
    }
    host.innerHTML = items.slice(0, 9).map(function (it) {
      return '<button class="urgent tone-' + it.tone + '" type="button" data-act="urgent" ' + it.attrs + '>' +
        '<span class="urgent-main"><span class="urgent-title">' + esc(it.title) + '</span>' +
        '<span class="urgent-sub">' + esc(it.sub) + '</span></span>' +
        '<span class="badge badge-' + it.tone + '">' + it.badge + '</span>' +
        '</button>';
    }).join('');
  }

  /* ---------- render: 공동체·교구·순 ---------- */
  function matchesFilter(h) {
    return (state.ui.comm === '전체' || h.comm === state.ui.comm) &&
      (state.ui.dist === '전체' || (h.dist || '') === state.ui.dist) &&
      (state.ui.sun === '전체' || h.sid === state.ui.sun);
  }
  function filteredHouses() { return BASE.households.filter(matchesFilter); }

  function renderCommChips() {
    var host = $('commChips');
    if (!host) return;
    var cur = state.ui.comm;
    var list = ['전체'].concat(BASE.comms);
    if (state.ui.comm !== '전체' && BASE.comms.indexOf(state.ui.comm) < 0) state.ui.comm = '전체';
    host.innerHTML = list.map(function (c) {
      var label = c === '전체' ? '전체' : (c === '순미정자' ? '순 미정' : COMM_LABEL[c] || c);
      var n = c === '전체' ? BASE.households.length : BASE.households.filter(function (h) { return h.comm === c; }).length;
      return '<button class="chip' + (cur === c ? ' is-on' : '') + '" type="button" data-act="comm" data-comm="' + esc(c) + '">' + esc(label) + ' <span class="chip-n">' + n + '</span></button>';
    }).join('');
  }

  function renderDistSelect() {
    var sel = $('distSelect');
    if (!sel) return;
    var ds = {};
    BASE.households.forEach(function (h) {
      if (state.ui.comm !== '전체' && h.comm !== state.ui.comm) return;
      ds[h.dist || ''] = true;
    });
    var opts = Object.keys(ds).sort(function (a, b) {
      var an = /\d/.test(a) ? numOf(a) : 999, bn = /\d/.test(b) ? numOf(b) : 999;
      return (an - bn) || String(a).localeCompare(String(b), 'ko');
    });
    if (state.ui.dist !== '전체' && !ds[state.ui.dist]) state.ui.dist = '전체';
    sel.innerHTML = '<option value="전체">전체 교구</option>' + opts.map(function (d) {
      var n = BASE.households.filter(function (h) {
        return (h.dist || '') === d && (state.ui.comm === '전체' || h.comm === state.ui.comm);
      }).length;
      return '<option value="' + esc(d) + '"' + (state.ui.dist === d ? ' selected' : '') + '>' + esc((!d || d === '미배정') ? '교구 미정' : d) + ' (' + n + ')</option>';
    }).join('');
    sel.value = state.ui.dist;
  }

  function sunLabel(s) {
    if (s.comm === '순미정자') return '순 미정 · ' + s.n + '가구';
    return (COMM_LABEL[s.comm] || s.comm) + ' ' + s.dist + ' ' + (s.sun && s.sun !== '-' ? s.sun : '순 미정') +
      ' (' + s.n + '가구' + (s.leader ? ' · 순장 ' + s.leader : '') + ')';
  }

  function renderSunSelect() {
    var sel = $('sunSelect');
    if (!sel) return;
    var list = BASE.suns.filter(function (s) {
      if (state.ui.comm !== '전체' && s.comm !== state.ui.comm) return false;
      if (state.ui.dist !== '전체' && (s.dist || '') !== state.ui.dist) return false;
      return true;
    });
    if (state.ui.sun !== '전체' && !list.some(function (s) { return s.sid === state.ui.sun; })) state.ui.sun = '전체';
    sel.innerHTML = '<option value="전체">전체 순</option>' + list.map(function (s) {
      return '<option value="' + esc(s.sid) + '"' + (state.ui.sun === s.sid ? ' selected' : '') + '>' + esc(sunLabel(s)) + '</option>';
    }).join('');
    sel.value = state.ui.sun;
  }

  function renderWeekSelect() {
    var sel = $('attWeek');
    if (!sel) return;
    var opts = sundayOptions();
    var cur = attWeek();
    sel.innerHTML = opts.map(function (d) {
      return '<option value="' + d + '"' + (cur === d ? ' selected' : '') + '>' + weekLabel(d) + (d === thisSunday() ? ' · 이번 주일' : '') + '</option>';
    }).join('');
    sel.value = cur;
  }

  function updateGroupSummary() {
    var list = filteredHouses();
    var wk = attWeek();
    var c = counts(list, wk);
    var sum = $('groupSummary');
    if (!sum) return;
    var note = (BASE.week && BASE.week.date) ? '지난 주일(' + weekShort(BASE.week.date) + ') 결석자 체크 기준' : '출석 미입력분은 출석으로 표시';
    sum.textContent = list.length
      ? '총 ' + list.length + '가구 · 현장 ' + c.onsite + ' · 온라인 ' + c.online + ' · 결석 ' + c.absent + ' (출석률 ' + c.rate + '%) · ' + note
      : '조건에 맞는 순원이 없습니다.';
  }

  function renderMembers() {
    var list = filteredHouses();
    var wk = attWeek();
    updateGroupSummary();
    var host = $('memberList');
    if (!host) return;
    if (!list.length) {
      host.innerHTML = '<div class="empty">표시할 순원이 없습니다.<br>공동체·교구·순 필터를 바꾸거나 잠금을 풀어 명단을 불러와 주세요.</div>';
      return;
    }

    function rowHTML(h) {
      var st = attOf(h, wk);
      var sun = BASE.suns.filter(function (s) { return s.comm === h.comm && s.dist === h.dist && s.sun === h.sun; })[0];
      var isLeader = !!(sun && sun.leader && sun.leader === h.name);
      var meta = [];
      if (h.comm === '순미정자') meta.push('순 미정');
      else meta.push(h.dist + (h.sun && h.sun !== '-' ? ' · ' + h.sun : ''));
      if (h.note) meta.push(h.note);
      var ownRole = h.persons[0] && h.persons[0].role;
      var roleTxt = ownRole || h.dirRole;
      var roleTitle = ownRole ? '명단에 적힌 직분' : '교적부 직분';
      return '<div class="m-row">' +
        '<div class="m-main">' +
        '<div class="m-name"><button type="button" data-act="mdetail" data-hid="' + esc(h.hid) + '">' + esc(h.name) + '</button>' +
        (isLeader ? ' <span class="m-tag leader">순장</span>' : '') +
        (roleTxt ? ' <span class="role-badge" title="' + esc(roleTitle) + '">' + esc(roleTxt) + '</span>' : '') +
        '</div>' +
        '<div class="m-sub">' + meta.map(esc).join(' · ') + '</div>' +
        '</div>' +
        '<div class="status-group" role="group" aria-label="' + esc(h.name) + ' 출석 상태">' +
        ATT_ST.map(function (s) {
          var on = st === s;
          return '<button class="sbtn' + (on ? ' on' : '') + '" type="button" data-act="mstatus" data-hid="' + esc(h.hid) + '" data-st="' + s + '" aria-pressed="' + on + '">' + s + '</button>';
        }).join('') +
        '</div></div>';
    }

    if (state.ui.sun !== '전체') {
      var s0 = list[0];
      var sun0 = BASE.suns.filter(function (s) { return s.comm === s0.comm && s.dist === s0.dist && s.sun === s0.sun; })[0];
      host.innerHTML = (sun0 ? sunHeadHTML(sun0, list.length) : '') + list.map(rowHTML).join('');
      return;
    }

    var groups = {}, order = [];
    list.forEach(function (h) {
      var k = h.comm + '|' + h.dist + '|' + h.sun;
      if (!groups[k]) { groups[k] = []; order.push(k); }
      groups[k].push(h);
    });
    order.sort(function (a, b) {
      var pa = a.split('|'), pb = b.split('|');
      return (commRank(pa[0]) - commRank(pb[0])) || (numOf(pa[1]) - numOf(pb[1])) || (numOf(pa[2]) - numOf(pb[2]));
    });
    host.innerHTML = order.map(function (k) {
      var g = groups[k];
      var p = k.split('|');
      var sun = BASE.suns.filter(function (s) { return s.comm === p[0] && s.dist === p[1] && s.sun === p[2]; })[0];
      return (sun ? sunHeadHTML(sun, g.length) : '') + g.map(rowHTML).join('');
    }).join('');
  }

  function sunHeadHTML(sun, n) {
    var label = sun.comm === '순미정자'
      ? '순 미정'
      : (COMM_LABEL[sun.comm] || sun.comm) + ' · ' + sun.dist + ' ' + (sun.sun && sun.sun !== '-' ? sun.sun : '순 미정');
    return '<div class="sun-head">' +
      '<span class="sh-name">' + esc(label) + '</span>' +
      (sun.leader ? '<span class="sh-lead">순장 ' + esc(sun.leader) + '</span>' : '') +
      '<span class="sh-n">' + n + '가구</span>' +
      '</div>';
  }

  function renderPrayers() {
    var host = $('prayerList');
    var cnt = $('prayerCount');
    var list = state.prayers.filter(function (p) {
      return state.ui.comm === '전체' || p.group.indexOf(state.ui.comm) === 0;
    });
    if (cnt) cnt.textContent = list.filter(function (p) { return !p.done; }).length + '건 기도 중';
    if (!host) return;
    if (!list.length) {
      host.innerHTML = '<div class="empty">이번 주 기도제목이 없습니다.<br>“+ 기도제목”으로 기록해 주세요.</div>';
      return;
    }
    host.innerHTML = list.map(function (p) {
      return '<div class="prayer' + (p.done ? ' done' : '') + '">' +
        '<input class="prayer-check" type="checkbox" data-act="prayer-toggle" data-id="' + esc(p.id) + '"' + (p.done ? ' checked' : '') + ' aria-label="' + esc(p.text) + ' 완료">' +
        '<div class="prayer-body"><div class="prayer-meta">' + esc(p.name || '') + (p.group ? ' · ' + esc(p.group) : '') + '</div>' +
        '<div class="prayer-text">' + esc(p.text) + '</div></div>' +
        '<button class="icon-del" type="button" data-act="prayer-del" data-id="' + esc(p.id) + '" aria-label="삭제">🗑</button>' +
        '</div>';
    }).join('');
  }

  function renderVisits() {
    var host = $('visitList');
    if (!host) return;
    var list = state.visits.slice().sort(function (a, b) { return (b.date || '').localeCompare(a.date || ''); });
    if (!list.length) {
      host.innerHTML = '<div class="empty">최근 심방 기록이 없습니다.</div>';
      return;
    }
    host.innerHTML = list.slice(0, 6).map(function (v) {
      return '<div class="visit"><div class="visit-top">' +
        '<span class="visit-name">' + esc(v.name || '') + (v.group ? ' (' + esc(v.group) + ')' : '') + '</span>' +
        '<span class="visit-date">' + esc(v.date) + '</span></div>' +
        '<div class="visit-note">' + esc(v.note) + '</div></div>';
    }).join('');
  }

  /* ---------- render: serving ---------- */
  function serveWeeks() {
    var set = {};
    state.serving.forEach(function (s) { set[s.date] = true; });
    upcomingSundays(5).forEach(function (d) { set[d] = true; });
    return Object.keys(set).sort();
  }

  function renderServing() {
    var weeks = serveWeeks();
    if (state.ui.serveWeek !== 'all' && weeks.indexOf(state.ui.serveWeek) < 0) state.ui.serveWeek = 'all';
    var wSel = $('serveWeek');
    if (wSel) {
      wSel.innerHTML = '<option value="all">전체 주차</option>' + weeks.map(function (d) {
        return '<option value="' + d + '"' + (state.ui.serveWeek === d ? ' selected' : '') + '>' + weekLabel(d) + '</option>';
      }).join('');
    }
    var dSel = $('serveDept');
    if (dSel) {
      dSel.innerHTML = '<option value="all">전체 부서</option>' + DEPTS.map(function (d) {
        return '<option value="' + esc(d) + '"' + (state.ui.serveDept === d ? ' selected' : '') + '>' + esc(d) + '</option>';
      }).join('');
    }
    var list = state.serving.filter(function (s) {
      return (state.ui.serveWeek === 'all' || s.date === state.ui.serveWeek) &&
        (state.ui.serveDept === 'all' || s.dept === state.ui.serveDept);
    }).sort(function (a, b) {
      return a.date === b.date ? DEPTS.indexOf(a.dept) - DEPTS.indexOf(b.dept) : a.date.localeCompare(b.date);
    });

    renderServeChart(list);
    var sub = list.filter(function (s) { return s.st === '대타요청'; }).length;
    var badge = $('serveSubCount');
    if (badge) { badge.hidden = sub === 0; badge.textContent = '대타요청 ' + sub + '건'; }

    var body = $('serveBody');
    var cards = $('serveCards');
    if (!list.length) {
      var empty = '<div class="empty">조건에 맞는 봉사 배정이 없습니다.<br>“+ 새 봉사 배정”으로 추가해 주세요.</div>';
      if (body) body.innerHTML = '<tr><td colspan="6">' + empty + '</td></tr>';
      if (cards) cards.innerHTML = empty;
      return;
    }
    if (body) {
      body.innerHTML = list.map(function (s) {
        return '<tr>' +
          '<td class="serve-week">' + weekShort(s.date) + '</td>' +
          '<td><span class="dept-tag">' + esc(s.dept) + '</span></td>' +
          '<td>' + esc(s.role) + '</td>' +
          '<td>' + esc(s.name) + '</td>' +
          '<td>' + statusBtn(s) + '</td>' +
          '<td class="td-manage"><button class="icon-del" type="button" data-act="serve-del" data-id="' + esc(s.id) + '" aria-label="삭제">🗑</button></td>' +
          '</tr>';
      }).join('');
    }
    if (cards) {
      cards.innerHTML = list.map(function (s) {
        return '<div class="serve-card">' +
          '<div class="serve-card-top"><div><span class="dept-tag">' + esc(s.dept) + '</span>' +
          '<div class="serve-card-role">' + esc(s.role) + '</div>' +
          '<div class="serve-card-name">' + esc(s.name) + '</div></div>' +
          '<button class="icon-del" type="button" data-act="serve-del" data-id="' + esc(s.id) + '" aria-label="삭제">🗑</button></div>' +
          '<div class="serve-card-bottom"><span class="serve-card-week">' + weekLabel(s.date) + '</span>' + statusBtn(s) + '</div>' +
          '</div>';
      }).join('');
    }
  }

  function statusBtn(s) {
    return '<button class="status-badge" type="button" data-st="' + s.st + '" data-act="serve-status" data-id="' + esc(s.id) + '" title="클릭하여 상태 변경">' + s.st + '</button>';
  }

  /* ---------- render: newcomers ---------- */
  function renderNewcomers() {
    var list = ncs();
    var host = $('ncChips');
    if (host) {
      host.innerHTML = NC_FILTERS.map(function (f) {
        return '<button class="chip' + (state.ui.ncFilter === f ? ' is-on' : '') + '" type="button" data-act="ncfilter" data-filter="' + f + '">' + f + '</button>';
      }).join('');
    }
    var done = list.filter(function (n) { return doneWeeks(n) >= 5; }).length;
    var prog = list.filter(function (n) { var c = doneWeeks(n); return c > 0 && c < 5; }).length;
    var sum = $('ncSummary');
    if (sum) {
      sum.textContent = '교적 등록일 기준 최근 6개월 ' + list.length + '명 · 진행 ' + prog + ' · 수료 ' + done;
    }

    var shown = list.filter(function (n) {
      var c = doneWeeks(n);
      if (state.ui.ncFilter === '정착 수료') return c >= 5;
      if (state.ui.ncFilter === '양육 진행중') return c < 5;
      return true;
    });

    var box = $('ncList');
    if (!box) return;
    if (!shown.length) {
      box.innerHTML = '<div class="empty" style="grid-column:1/-1">조건에 맞는 새가족이 없습니다.<br>교적부 등록일에서 찾지 못하면 “+ 새가족 등록”으로 추가해 주세요.</div>';
      return;
    }
    box.innerHTML = shown.map(function (n) {
      var c = doneWeeks(n), p = pct(c, 5), complete = c >= 5;
      return '<article class="nc-card">' +
        '<div class="nc-top"><div style="min-width:0">' +
        '<div class="nc-name">' + esc(n.name) +
        (complete ? ' <span class="badge badge-green">정착 수료</span>' : ' <span class="badge badge-indigo">' + c + '/5주 진행</span>') +
        '</div><div class="nc-meta">등록일 ' + esc(n.date) + ' · 바나바: ' + esc(n.barnabas || '미정') + (n.rel ? ' · ' + esc(n.rel) : '') + '</div></div>' +
        '<span class="nc-phone">' + esc(n.phone || '') + '</span></div>' +
        '<div class="nc-rate-row"><span>양육 진도율</span><b>' + p + '%</b></div>' +
        '<div class="bar"><span style="width:' + p + '%"></span></div>' +
        '<div class="nc-weeks">' + NC_WEEKS.map(function (label, i) {
          var on = !!n.weeks[i];
          return '<label class="week-row' + (on ? ' on' : '') + '"><input type="checkbox" data-act="nc-week" data-key="' + esc(n.key) + '" data-i="' + i + '"' + (on ? ' checked' : '') + '><span>' + label + '</span></label>';
        }).join('') + '</div>' +
        '<div class="nc-foot">' +
        '<button class="btn-ghost sm" type="button" data-act="nc-barnabas" data-key="' + esc(n.key) + '"> 바나바 지정</button> ' +
        (n.manual ? '<button class="icon-del" type="button" data-act="nc-del" data-key="' + esc(n.key) + '" aria-label="삭제">🗑</button>' : '') +
        '</div>' +
        '</article>';
    }).join('');
  }
  function ncByKey(key) {
    return ncs().filter(function (n) { return n.key === key; })[0] || null;
  }

  /* ---------- render: bible ---------- */
  function renderBible() {
    var mode = state.ui.bibleMode;
    var doneSet = {};
    state.bible.done.forEach(function (n) { doneSet[n] = true; });
    var books = mode === 'core' ? CORE.map(function (n) { return BOOK_MAP[n]; }).filter(Boolean) : BOOKS;
    var doneCount = books.filter(function (b) { return doneSet[b.n]; }).length;
    var p = pct(doneCount, books.length);

    var pctEl = $('biblePct');
    if (pctEl) pctEl.textContent = p + '%';
    var cntEl = $('bibleCount');
    if (cntEl) cntEl.textContent = doneCount + '/' + books.length + '권 완료';
    var barEl = $('bibleBar');
    if (barEl) barEl.style.width = p + '%';

    var modeBox = $('bibleMode');
    if (modeBox) {
      Array.prototype.forEach.call(modeBox.querySelectorAll('.seg-btn'), function (b) {
        var on = b.getAttribute('data-mode') === mode;
        b.classList.toggle('is-on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }

    var grid = $('bibleGrid');
    if (grid) {
      var bookHTML = function (b) {
        var on = !!doneSet[b.n];
        return '<button class="book' + (on ? ' is-done' : '') + '" type="button" data-act="book" data-book="' + esc(b.n) + '" aria-pressed="' + on + '" title="' + esc(b.n) + ' ' + b.c + '장">' +
          '<span class="book-name">' + esc(b.n) + '</span><span class="book-ch">' + b.c + '장</span></button>';
      };
      if (mode === 'core') {
        grid.innerHTML = books.map(bookHTML).join('');
      } else {
        grid.innerHTML = ['구약', '신약'].map(function (t) {
          var list = BOOKS.filter(function (b) { return b.t === t; });
          var d = list.filter(function (b) { return doneSet[b.n]; }).length;
          return '<div class="book-group-label" style="grid-column:1/-1">' + t + ' ' + list.length + '권 · ' + d + '권 완료</div>' +
            list.map(bookHTML).join('');
        }).join('');
      }
    }
    var hint = $('bibleHint');
    if (hint) {
      hint.textContent = mode === 'core'
        ? '핵심 12권 중 ' + doneCount + '권 완료 · 오른쪽 “전체 66권”으로 구약·신약 전체를 볼 수 있습니다.'
        : '전체 66권 중 ' + doneCount + '권 완료 (' + state.bible.done.reduce(function (a, n) { return a + (BOOK_MAP[n] ? BOOK_MAP[n].c : 0); }, 0) + '/1,189장)';
    }
    renderBibleChart();
  }

  function renderQT() {
    var host = $('qtList');
    if (!host) return;
    var list = state.qt.slice().sort(function (a, b) {
      return (b.date || '').localeCompare(a.date || '') || String(b.id).localeCompare(String(a.id));
    });
    if (!list.length) {
      host.innerHTML = '<div class="empty">아직 묵상 기록이 없습니다.<br>“✏️ 묵상 쓰기”로 오늘의 말씀을 남겨 보세요.</div>';
      return;
    }
    host.innerHTML = list.map(function (q) {
      return '<div class="qt">' +
        '<div class="qt-top"><span class="qt-author">' + esc(q.author || '이름 없음') + '</span><span class="qt-date">' + esc(q.date) + '</span></div>' +
        (q.passage ? '<span class="qt-passage">' + esc(q.passage) + '</span>' : '') +
        '<div class="qt-text">' + esc(q.text).replace(/\n/g, '<br>') + '</div>' +
        '<div class="qt-foot">' +
        '<button class="amen" type="button" data-act="amen" data-id="' + esc(q.id) + '">🙏 아멘 ' + (q.amen || 0) + '</button>' +
        '<button class="icon-del" type="button" data-act="qt-del" data-id="' + esc(q.id) + '" aria-label="삭제">🗑</button>' +
        '</div></div>';
    }).join('');
  }

  /* ---------- render: 명단 datalist (봉사·묵상 작성자) ---------- */
  function renderDatalist() {
    var dl = $('rosterNames');
    if (!dl) return;
    var names = BASE.households.slice(0, 600).map(function (h) { return h.name; });
    dl.innerHTML = names.map(function (n) { return '<option value="' + esc(n) + '"></option>'; }).join('');
  }

  /* ---------- render all ---------- */
  function renderAll() {
    renderWeekChip();
    renderBanner();
    renderKPI();
    renderGroupChart();
    renderUrgent();
    renderCommChips();
    renderDistSelect();
    renderSunSelect();
    renderWeekSelect();
    renderMembers();
    renderPrayers();
    renderVisits();
    renderServing();
    renderNewcomers();
    renderBible();
    renderQT();
    renderDatalist();
  }

  /* ---------- tabs ---------- */
  function setTab(tab) {
    if (['dashboard', 'groups', 'serving', 'newcomers', 'bible'].indexOf(tab) < 0) tab = 'dashboard';
    state.ui.tab = tab;
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) {
      var on = b.getAttribute('data-tab') === tab;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    Array.prototype.forEach.call(document.querySelectorAll('.panel'), function (p) {
      var on = p.id === 'panel-' + tab;
      p.classList.toggle('is-active', on);
      p.hidden = !on;
    });
    save();
    renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ---------- modals ---------- */
  var formCtx = null;

  function closeModals() {
    ['formModal', 'backupModal', 'pwModal', 'printModal'].forEach(function (id) {
      var el = $(id);
      if (el) el.hidden = true;
    });
    var fb = $('formBody');
    if (fb) fb.innerHTML = '';
    formCtx = null;
  }

  function openPanel(html) {
    formCtx = null;
    $('formBody').innerHTML = html;
    $('formModal').hidden = false;
  }

  function fieldHTML(f) {
    var req = f.required ? ' required' : '';
    var label = '<span>' + esc(f.label) + '</span>';
    if (f.type === 'select') {
      var opts = (f.options || []).map(function (o) {
        var v = (o && typeof o === 'object') ? o.value : o;
        var l = (o && typeof o === 'object') ? o.label : o;
        return '<option value="' + esc(v) + '"' + (String(v) === String(f.value == null ? '' : f.value) ? ' selected' : '') + '>' + esc(l) + '</option>';
      }).join('');
      return '<label>' + label + '<select data-name="' + f.name + '"' + req + '>' + opts + '</select></label>';
    }
    if (f.type === 'textarea') {
      return '<label>' + label + '<textarea data-name="' + f.name + '" rows="' + (f.rows || 3) + '" placeholder="' + esc(f.placeholder || '') + '"' + req + '>' + esc(f.value || '') + '</textarea></label>';
    }
    return '<label>' + label + '<input type="' + (f.type || 'text') + '" data-name="' + f.name + '"' + (f.list ? ' list="' + esc(f.list) + '"' : '') +
      ' value="' + esc(f.value == null ? '' : f.value) + '" placeholder="' + esc(f.placeholder || '') + '"' + req + ' autocomplete="off"></label>';
  }

  function openForm(cfg) {
    formCtx = cfg;
    var body = $('formBody');
    body.innerHTML =
      '<header class="modal-head"><h3>' + esc(cfg.title) + '</h3>' +
      '<button class="icon-close" type="button" data-act="close-modal" aria-label="닫기">✕</button></header>' +
      (cfg.desc ? '<p class="modal-desc">' + cfg.desc + '</p>' : '') +
      '<form id="genForm" class="modal-form" autocomplete="off">' +
      cfg.fields.map(fieldHTML).join('') +
      '<div class="modal-actions"><button class="btn-primary" type="submit">' + esc(cfg.submit || '저장') + '</button>' +
      '<button class="btn-ghost" type="button" data-act="close-modal">취소</button></div>' +
      '</form>';
    $('formModal').hidden = false;
    var first = body.querySelector('input,select,textarea');
    if (first) setTimeout(function () { try { first.focus(); } catch (e) {} }, 60);
  }

  function submitForm(form) {
    if (!formCtx) return;
    var vals = {};
    Array.prototype.forEach.call(form.querySelectorAll('[data-name]'), function (el) {
      vals[el.getAttribute('data-name')] = el.value.trim();
    });
    for (var i = 0; i < formCtx.fields.length; i++) {
      var f = formCtx.fields[i];
      if (f.required && !vals[f.name]) {
        toast(f.label + '을(를) 입력해 주세요.');
        var el = form.querySelector('[data-name="' + f.name + '"]');
        if (el) el.focus();
        return;
      }
    }
    try {
      formCtx.onSubmit(vals);
      closeModals();
    } catch (err) {
      toast('저장 중 문제가 생겼습니다: ' + (err && err.message ? err.message : err));
    }
  }

  function houseOptions() {
    return BASE.households.map(function (h) {
      var g = h.comm === '순미정자' ? '순 미정' : h.comm + ' ' + h.dist + ' ' + (h.sun || '');
      return { value: h.hid, label: h.name + ' · ' + g.trim() };
    });
  }
  function houseLabel(h) {
    if (!h) return '';
    return h.comm === '순미정자' ? '순 미정' : h.comm + ' ' + h.dist + ' ' + (h.sun || '');
  }

  /* ---------- actions: 공동체 ---------- */
  function openMemberDetail(hid) {
    var h = findHouse(hid);
    if (!h) return;
    var wk = attWeek();
    var st = attOf(h, wk);
    var sun = BASE.suns.filter(function (s) { return s.comm === h.comm && s.dist === h.dist && s.sun === h.sun; })[0];
    var visits = state.visits.filter(function (v) { return v.hid === h.hid; }).slice(0, 5);
    var prayers = state.prayers.filter(function (p) { return p.hid === h.hid; });
    var persons = h.persons.map(function (p) {
      var bits = [];
      if (p.role) bits.push(p.role);
      if (p.dirRole && p.dirRole !== p.role) bits.push('교적 ' + p.dirRole);
      if (p.birth) bits.push(p.birth + (ageOf(p.birth) !== '' ? ' (만 ' + ageOf(p.birth) + '세)' : ''));
      if (p.phone) bits.push(p.phone);
      return '<div class="person"><span class="pn">' + esc(p.name) + '</span>' +
        (bits.length ? '<span class="hint">' + esc(bits.join(' · ')) + '</span>' : '') + '</div>';
    }).join('');

    var kv = '<dl class="kv">' +
      '<dt>소속</dt><dd>' + esc(houseLabel(h)) + (sun && sun.leader ? ' · 순장 ' + esc(sun.leader) : '') + '</dd>' +
      '<dt>역할</dt><dd>' + esc(h.role || (sun && sun.leader === h.name ? '순장' : '순원')) + '</dd>' +
      '<dt>연락처</dt><dd>' + (h.phone ? esc(h.phone) : '<span class="hint">없음</span>') + '</dd>' +
      '<dt>이번 주</dt><dd>' + esc(weekLabel(wk)) + ' · <b>' + esc(st) + '</b>' + (h.reason ? ' (' + esc(h.reason) + ')' : '') + '</dd>' +
      (h.note ? '<dt>비고</dt><dd>' + esc(h.note) + '</dd>' : '') +
      '</dl>';

    openPanel('<header class="modal-head"><h3>' + esc(h.name) + '</h3>' +
      '<button class="icon-close" type="button" data-act="close-modal" aria-label="닫기">✕</button></header>' +
      kv +
      '<div class="section-t">가구원 (' + h.persons.length + '명)</div><div class="person-list">' + persons + '</div>' +
      '<div class="modal-actions" style="margin-top:14px">' +
      '<button class="btn-ghost sm" type="button" data-act="detail-prayer" data-hid="' + esc(h.hid) + '">+ 기도제목</button>' +
      '<button class="btn-ghost sm" type="button" data-act="detail-visit" data-hid="' + esc(h.hid) + '">🙏 심방 기록</button>' +
      '</div>' +
      '<div class="section-t">이 사람의 기도제목</div>' +
      (prayers.length ? prayers.map(function (p) {
        return '<div class="prayer' + (p.done ? ' done' : '') + '"><div class="prayer-body"><div class="prayer-text">' + esc(p.text) + '</div></div></div>';
      }).join('') : '<p class="hint">없습니다.</p>') +
      '<div class="section-t">최근 심방 기록</div>' +
      (visits.length ? visits.map(function (v) {
        return '<div class="visit" style="margin-bottom:6px"><div class="visit-top"><span class="visit-date">' + esc(v.date) + '</span></div><div class="visit-note">' + esc(v.note) + '</div></div>';
      }).join('') : '<p class="hint">없습니다.</p>'));
  }

  function ageOf(birth) {
    if (!validISO(birth)) return '';
    var b = parseISO(birth), t = new Date();
    var a = t.getFullYear() - b.getFullYear();
    if (t.getMonth() < b.getMonth() || (t.getMonth() === b.getMonth() && t.getDate() < b.getDate())) a--;
    return a >= 0 ? a : '';
  }

  function setMemberStatus(hid, st) {
    if (ATT_ST.indexOf(st) < 0) return;
    setAtt(hid, st);
    var btns = document.querySelectorAll('.sbtn[data-hid="' + hid + '"]');
    Array.prototype.forEach.call(btns, function (b) {
      var on = b.getAttribute('data-st') === st;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    updateGroupSummary();
    renderKPI();
    renderGroupChart();
    renderUrgent();
  }

  function openPrayerForm(presetHid) {
    var opts = houseOptions();
    if (!opts.length) { toast('먼저 순원 명단을 불러와 주세요.'); return; }
    openForm({
      title: '기도제목 추가',
      fields: [
        { name: 'hid', label: '순원', type: 'select', options: opts, value: presetHid || opts[0].value, required: true },
        { name: 'text', label: '기도제목', type: 'textarea', rows: 3, required: true, placeholder: '예: 어머니 무릎 수술 후 빠른 회복을 위해' }
      ],
      submit: '기도제목 추가',
      onSubmit: function (v) {
        var h = findHouse(v.hid);
        if (!h) return;
        state.prayers.unshift({ id: uid(), hid: h.hid, name: h.name, group: houseLabel(h), text: v.text, done: false });
        save(); renderPrayers(); renderUrgent(); toast('기도제목을 추가했습니다.');
      }
    });
  }

  function openVisitForm(presetHid) {
    var opts = houseOptions();
    if (!opts.length) { toast('먼저 순원 명단을 불러와 주세요.'); return; }
    openForm({
      title: '심방 기록',
      fields: [
        { name: 'hid', label: '순원', type: 'select', options: opts, value: presetHid || opts[0].value, required: true },
        { name: 'date', label: '심방 날짜', type: 'date', value: todayISO(), required: true },
        { name: 'note', label: '심방 내용', type: 'textarea', rows: 3, required: true, placeholder: '예: 감기 몸살로 결석하여 전화 심방 및 기도' }
      ],
      submit: '기록 저장',
      onSubmit: function (v) {
        var h = findHouse(v.hid);
        if (!h) return;
        state.visits.unshift({ id: uid(), hid: h.hid, name: h.name, group: houseLabel(h), date: v.date, note: v.note });
        save(); renderVisits(); toast('심방 기록을 저장했습니다.');
      }
    });
  }

  /* ---------- actions: serving ---------- */
  function cycleServe(id) {
    var s = state.serving.filter(function (x) { return x.id === id; })[0];
    if (!s) return;
    var i = SERVE_ST.indexOf(s.st);
    s.st = SERVE_ST[(i + 1) % SERVE_ST.length];
    save(); renderServing(); renderKPI(); renderUrgent();
  }

  function openServeForm() {
    var sundays = serveWeeks().filter(function (d) { return d >= todayISO(); });
    if (!sundays.length) sundays = upcomingSundays(4);
    openForm({
      title: '새 봉사 배정',
      fields: [
        { name: 'date', label: '주일', type: 'select', options: sundays.map(function (d) { return { value: d, label: weekLabel(d) }; }), value: state.ui.serveWeek !== 'all' ? state.ui.serveWeek : sundays[0], required: true },
        { name: 'dept', label: '부서', type: 'select', options: DEPTS, value: state.ui.serveDept !== 'all' ? state.ui.serveDept : DEPTS[0], required: true },
        { name: 'role', label: '역할', type: 'text', required: true, placeholder: '예: 본당 안내 2팀' },
        { name: 'name', label: '담당자', type: 'text', list: 'rosterNames', required: true, placeholder: '순원 이름을 입력하거나 골라 주세요' },
        { name: 'st', label: '상태', type: 'select', options: SERVE_ST, value: '대기' }
      ],
      submit: '배정 추가',
      onSubmit: function (v) {
        state.serving.push({ id: uid(), date: v.date, dept: v.dept, role: v.role, name: v.name, st: v.st });
        save(); renderAll(); toast('봉사 배정을 추가했습니다.');
      }
    });
  }

  /* ---------- actions: newcomers ---------- */
  function toggleNcWeek(key, idx) {
    var n = ncByKey(key);
    if (!n) return;
    var loc = ensureNc(key);
    loc.weeks[idx] = !loc.weeks[idx];
    save();
    renderNewcomers(); renderKPI(); renderUrgent();
    var d = loc.weeks.filter(Boolean).length;
    if (d === 5) toast(n.name + ' 님이 5주 양육을 수료했습니다 🎉');
  }

  function openBarnabasForm(key) {
    var n = ncByKey(key);
    if (!n) return;
    openForm({
      title: '바나바 지정',
      desc: esc(n.name) + ' 님을 인도하는 바나바를 적어 주세요.',
      fields: [{ name: 'barnabas', label: '바나바 (인도자)', type: 'text', list: 'rosterNames', value: n.barnabas || '', placeholder: '예: 순장 이름' }],
      submit: '저장',
      onSubmit: function (v) {
        ensureNc(key).barnabas = v.barnabas;
        save(); renderNewcomers(); renderUrgent(); toast('바나바를 저장했습니다.');
      }
    });
  }

  function openNewcomerForm() {
    openForm({
      title: '새가족 등록',
      desc: '교적부 등록일에서 자동으로 찾지 못한 분만 직접 등록합니다.',
      fields: [
        { name: 'name', label: '이름 (직분 포함)', type: 'text', required: true, placeholder: '예: 김하늘 성도' },
        { name: 'date', label: '등록일', type: 'date', value: todayISO(), required: true },
        { name: 'barnabas', label: '바나바 (인도자)', type: 'text', list: 'rosterNames', placeholder: '예: 순장 이름' },
        { name: 'phone', label: '연락처', type: 'text', placeholder: '010-0000-0000' }
      ],
      submit: '새가족 등록',
      onSubmit: function (v) {
        var id = uid();
        state.ncExtra.unshift({ id: id, key: 'x|' + id, name: v.name, date: v.date, barnabas: v.barnabas, phone: v.phone, rel: '', weeks: [false, false, false, false, false] });
        state.nc['x|' + id] = { weeks: [false, false, false, false, false], barnabas: v.barnabas };
        save(); renderNewcomers(); renderKPI(); toast(v.name + ' 님을 등록했습니다.');
      }
    });
  }

  /* ---------- actions: bible / qt ---------- */
  function toggleBook(name) {
    if (!BOOK_MAP[name]) return;
    var i = state.bible.done.indexOf(name);
    if (i >= 0) state.bible.done.splice(i, 1);
    else state.bible.done.push(name);
    save(); renderBible(); renderKPI();
  }

  function openQTForm() {
    openForm({
      title: '묵상 쓰기',
      fields: [
        { name: 'author', label: '작성자', type: 'text', list: 'rosterNames', required: true, placeholder: '예: 홍길동 집사' },
        { name: 'date', label: '날짜', type: 'date', value: todayISO(), required: true },
        { name: 'passage', label: '성경 본문', type: 'text', required: true, placeholder: '예: 빌립보서 4:6-7' },
        { name: 'text', label: '묵상 나눔', type: 'textarea', rows: 4, required: true, placeholder: '오늘 말씀에서 붙드신 한 문장과 나눔을 적어 주세요.' }
      ],
      submit: '묵상 저장',
      onSubmit: function (v) {
        state.qt.unshift({ id: uid(), author: v.author, date: v.date, passage: v.passage, text: v.text, amen: 0 });
        save(); renderQT(); toast('묵상을 저장했습니다.');
      }
    });
  }

  /* ---------- backup ---------- */
  function openBackup() {
    $('importText').value = '';
    $('backupModal').hidden = false;
  }
  function normalizeJSON(text) {
    return String(text)
      .replace(/^\uFEFF/, '')
      .replace(/[\u2018\u2019\u201A\u201B\u2032]/g, "'")
      .replace(/[\u201C\u201D\u201E\u201F\u2033]/g, '"')
      .replace(/\u00A0/g, ' ')
      .replace(/\u200B/g, '');
  }
  function exportJSON() {
    var data = JSON.stringify(state, null, 2);
    try {
      var blob = new Blob([data], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'CPC_사역허브_기록백업_' + todayISO() + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      toast('백업 파일을 내려받았습니다.');
    } catch (err) {
      $('importText').value = data;
      toast('내려받기가 막혀 JSON을 아래 칸에 담았습니다. 복사해 보관해 주세요.');
    }
  }
  function copyJSON() {
    var data = JSON.stringify(state, null, 2);
    var ta = $('importText');
    ta.value = data;
    var done = function () { toast('백업 JSON을 복사했습니다.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(data).then(done).catch(function () { ta.select(); toast('아래 칸의 JSON을 길게 눌러 복사해 주세요.'); });
    } else {
      ta.select();
      toast('아래 칸의 JSON을 길게 눌러 복사해 주세요.');
    }
  }
  function importFromText() {
    var raw = $('importText').value;
    if (!raw || !raw.trim()) { toast('붙여넣은 JSON이 없습니다.'); return; }
    var obj;
    try { obj = JSON.parse(normalizeJSON(raw)); } catch (err) { toast('복원 실패: JSON 형식이 올바르지 않습니다.'); return; }
    if (!obj || typeof obj !== 'object' || !(obj.att || obj.prayers || obj.serving || obj.nc || obj.bible || obj.qt)) {
      toast('복원 실패: 사역 허브 백업 파일이 아닙니다.');
      return;
    }
    if (!confirm('지금 기기에 저장된 내용을 백업 파일 내용으로 바꿉니다. 계속할까요?')) return;
    state = normalizeState(obj);
    save();
    restoreTab();
    closeModals();
    toast('백업을 복원했습니다.');
  }

  function resetInputs() {
    if (!confirm('이 기기에 입력한 기도제목·심방·봉사·새가족 양육·통독 기록이 모두 지워집니다.\n주일 출석 상태는 클라우드에 함께 저장되어 이 초기화로는 지워지지 않습니다(각 주일에서 버튼으로 바꿔 주세요).\n교인 명단과 암호화 자료는 그대로입니다. 계속할까요?\n(필요하면 먼저 백업/복원에서 JSON을 내려받아 두세요.)')) return;
    var ui = state.ui, att = state.att;
    state = blankState();
    state.ui = ui;
    state.att = att;          /* 출석은 클라우드와 함께 쓰는 값이라 이 기기 초기화로 지우지 않습니다 */
    state.ui.attWeek = thisSunday();
    save();
    restoreTab();
    toast('입력한 기록을 지웠습니다. 명단과 출석 상태는 그대로입니다.');
  }

  function restoreTab() {
    var tab = state.ui.tab || 'dashboard';
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) {
      var on = b.getAttribute('data-tab') === tab;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    Array.prototype.forEach.call(document.querySelectorAll('.panel'), function (p) {
      var on = p.id === 'panel-' + tab;
      p.classList.toggle('is-active', on);
      p.hidden = !on;
    });
    renderAll();
  }

  /* ---------- 인쇄 · PDF 보고서 (표 형식) ----------
     화면의 카드·버튼 대신 Letter(215.9×279.4mm) 지면에 요약표 + 명단표만 담은 보고서를 만들어
     미리보기로 보여 주고, ① PDF 파일을 직접 생성해 저장(iPad 홈 화면 앱에서도 동작),
     ② @media print 로 그 지면만 종이에 인쇄합니다. */
  var PRINT_MODE = 'absent';   /* 'absent' 결석자 정리 | 'all' 전체 출석 현황 */
  var printOnline = true;      /* 결석자 정리에 온라인 참석자도 포함 */
  var PRINT_W = 215.9, PRINT_H = 279.4;   /* US Letter mm (8.5×11in) */

  function printDateLabel(wk) {
    var d = parseISO(wk);
    return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 주일';
  }
  function printCommLabel(c) { return c === '순미정자' ? '순 미정자' : (COMM_LABEL[c] || c); }
  function printRole(h) {
    var own = h.persons && h.persons[0] ? h.persons[0].role : '';
    return own || h.dirRole || '';
  }
  function printPhone(h) {
    if (h.phone) return h.phone;
    var ps = h.persons || [], i;
    for (i = 0; i < ps.length; i++) if (ps[i].phone) return ps[i].phone;
    return '';
  }
  function printNote(h) { return [h.note, h.reason].filter(Boolean).join(' · '); }
  function printDistSun(h) {
    var d = String(h.dist || '').trim(), s = String(h.sun || '').trim();
    if (!d && (!s || s === '-')) return '미배정';
    if (!s || s === '-') return d;
    return d + s;
  }
  function printStatusOf(h, wk) {
    var st = attOf(h, wk);
    return st === '출석' ? '출석' : (st === '온라인' ? '온라인' : '결석');
  }
  function printFilterText() {
    var bits = [];
    bits.push(state.ui.comm === '전체' ? '전체 공동체' : printCommLabel(state.ui.comm));
    bits.push(state.ui.dist === '전체' ? '전체 교구' : (state.ui.dist ? state.ui.dist : '교구 미정'));
    if (state.ui.sun !== '전체') {
      var s = BASE.suns.filter(function (x) { return x.sid === state.ui.sun; })[0];
      bits.push(s ? (s.dist + ' ' + (s.sun && s.sun !== '-' ? s.sun : '순 미정')) : '선택한 순');
    }
    return bits.join(' · ');
  }
  function printModel() {
    var list = filteredHouses();
    var wk = attWeek();
    var map = {}, order = [];
    list.forEach(function (h) {
      if (!map[h.comm]) { map[h.comm] = []; order.push(h.comm); }
      map[h.comm].push(h);
    });
    order.sort(function (a, b) { return commRank(a) - commRank(b); });
    return { week: wk, list: list, order: order, map: map, nums: counts(list, wk) };
  }

  /* 지면 흐름 — 넘치면 다음 쪽으로 넘기고, 표는 행 단위로 나누며 머리글을 다시 그립니다. */
  function rpNode(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function ReportFlow() {
    this.stage = $('reportStage');
    this.pages = [];
    this.page = null;
    this.body = null;
    if (this.stage) this.stage.innerHTML = '';
  }
  ReportFlow.prototype.newPage = function () {
    var pg = rpNode('div', 'report-page');
    var body = rpNode('div', 'rp-body');
    var foot = rpNode('div', 'rp-foot');
    pg.appendChild(body); pg.appendChild(foot);
    this.stage.appendChild(pg);
    this.pages.push(pg);
    this.page = pg; this.body = body;
    return body;
  };
  ReportFlow.prototype.over = function () {
    return this.body.scrollHeight > this.body.clientHeight + 1;
  };
  ReportFlow.prototype.add = function (node) {
    if (!this.body) this.newPage();
    this.body.appendChild(node);
    if (this.over() && this.body.children.length > 1) {
      this.body.removeChild(node);
      this.newPage();
      this.body.appendChild(node);
    }
    return node;
  };
  ReportFlow.prototype.head = function (node, contFactory) {
    if (!this.body) this.newPage();
    this.body.appendChild(node);
    if (this.over()) {
      this.body.removeChild(node);
      this.newPage();
      if (contFactory) this.body.appendChild(contFactory());
      this.body.appendChild(node);
    }
    return node;
  };
  ReportFlow.prototype.breakTable = function (t, titleEl, contFactory) {
    this.body.removeChild(t);
    var movedTitle = false;
    if (titleEl && titleEl.parentNode === this.body && this.body.lastElementChild === titleEl) {
      this.body.removeChild(titleEl);
      this.newPage();
      this.body.appendChild(titleEl);
      movedTitle = true;
    } else {
      this.newPage();
    }
    if (!movedTitle && contFactory) this.body.appendChild(contFactory());
    this.body.appendChild(t);
    return movedTitle;
  };
  ReportFlow.prototype.table = function (headHTML, colHTML, rows, contFactory, titleEl) {
    var self = this;
    function makeTable() {
      var el = rpNode('table', 'rp-table');
      el.innerHTML = colHTML + '<thead><tr>' + headHTML + '</tr></thead>';
      el.appendChild(rpNode('tbody'));
      return el;
    }
    function roomLeft(t) {
      var head = t.tHead ? t.tHead.offsetHeight : 0;
      return self.body.clientHeight - (t.offsetTop + head);
    }
    var t = makeTable();
    this.body.appendChild(t);
    /* 머리글만 남기고 쪽이 바뀌거나, 남은 자리가 두 줄도 안 되면 표째 다음 쪽으로 넘깁니다 */
    if (this.over() || (rows.length > 1 && roomLeft(t) < 60)) this.breakTable(t, titleEl, contFactory);
    var tb = t.querySelector('tbody');
    rows.forEach(function (row) {
      var tr = rpNode('tr', row.cls || '');
      tr.innerHTML = row.cells.join('');
      tb.appendChild(tr);
      if (!self.over()) return;
      tb.removeChild(tr);
      if (!tb.children.length) {
        self.breakTable(t, titleEl, contFactory);
        tb.appendChild(tr);
        return;
      }
      self.newPage();
      if (contFactory) self.body.appendChild(contFactory());
      t = makeTable();
      self.body.appendChild(t);
      tb = t.querySelector('tbody');
      tb.appendChild(tr);
    });
    return t;
  };

  function buildPrintReport() {
    var flow = new ReportFlow();
    if (!flow.stage) return 0;
    flow.newPage();

    var g = printModel();
    var wk = g.week;
    var withNote = g.list.some(function (h) { return !!printNote(h); });
    var modeWord = PRINT_MODE === 'absent' ? '공동체별 결석자 정리' : '전체 출석 현황';

    flow.add(rpNode('div', 'rp-head',
      '<h1 class="rp-title">' + esc(printDateLabel(wk) + ' · ' + modeWord) + '</h1>' +
      '<p class="rp-meta">출석 기준 ' + esc(weekLabel(wk)) + ' · ' + esc(printFilterText()) + ' · 총 ' + g.list.length + '가구' +
      (PRINT_MODE === 'absent' && printOnline ? ' · 온라인 참석자 포함' : '') + '</p>' +
      '<p class="rp-meta">세리토스 장로교회 사역 허브 · 출력 ' + esc(todayKorean()) + '</p>'));

    flow.add(rpNode('div', 'rp-sec-t', '공동체별 출석 요약'));
    var sumHead = '<th class="l">공동체</th><th>전체</th><th>현장출석</th><th>온라인</th><th>결석</th><th>출석률</th>';
    var sumCols = '<colgroup><col style="width:34%"><col style="width:11%"><col style="width:14%"><col style="width:12%"><col style="width:12%"><col style="width:17%"></colgroup>';
    var sumRows = g.order.map(function (c) {
      var n = counts(g.map[c], wk);
      return { cells: ['<td class="l">' + esc(printCommLabel(c)) + '</td>', '<td>' + n.total + '</td>', '<td>' + n.onsite + '</td>', '<td>' + n.online + '</td>', '<td class="' + (n.absent ? 'em' : '') + '">' + n.absent + '</td>', '<td>' + n.rate + '%</td>'] };
    });
    sumRows.push({ cls: 'sum', cells: ['<td class="l">합계</td>', '<td>' + g.nums.total + '</td>', '<td>' + g.nums.onsite + '</td>', '<td>' + g.nums.online + '</td>', '<td>' + g.nums.absent + '</td>', '<td>' + g.nums.rate + '%</td>'] });
    flow.table(sumHead, sumCols, sumRows, null);

    var headHTML = '<th class="l">교구/순</th><th class="l">성도명</th><th>직분</th><th>연락처</th><th>상태</th>' +
      (withNote ? '<th class="l">비고</th>' : '');
    var colHTML = withNote
      ? '<colgroup><col style="width:15%"><col style="width:29%"><col style="width:13%"><col style="width:19%"><col style="width:9%"><col style="width:15%"></colgroup>'
      : '<colgroup><col style="width:17%"><col style="width:33%"><col style="width:14%"><col style="width:22%"><col style="width:14%"></colgroup>';

    g.order.forEach(function (c) {
      var all = g.map[c];
      var n = counts(all, wk);
      var rows = all.filter(function (h) {
        if (PRINT_MODE !== 'absent') return true;
        var st = printStatusOf(h, wk);
        if (st === '출석') return false;
        if (st === '온라인' && !printOnline) return false;
        return true;
      });
      if (PRINT_MODE === 'absent') {
        rows.sort(function (a, b) {
          return (printStatusOf(a, wk) === '결석' ? 0 : 1) - (printStatusOf(b, wk) === '결석' ? 0 : 1);
        });
      }

      function secTitle(cont) {
        return rpNode('div', 'rp-sec' + (cont ? ' cont' : ''),
          '<div class="rp-sec-t">' + esc(printCommLabel(c)) + ' ' + (PRINT_MODE === 'absent' ? '결석자 명단' : '출석 현황') +
          (cont ? ' <span class="rp-cont-t">(계속)</span>' : ' <span class="rp-sec-n">' + rows.length + '가구</span>') + '</div>' +
          (cont ? '' : '<div class="rp-sec-sub">전체 ' + n.total + ' · 현장 ' + n.onsite + ' · 온라인 ' + n.online + ' · 결석 ' + n.absent + ' · 출석률 ' + n.rate + '%</div>'));
      }

      flow.head(secTitle(false), function () { return secTitle(true); });

      if (!rows.length) {
        flow.add(rpNode('p', 'rp-none', PRINT_MODE === 'absent' ? '결석자 없음 · 전원 출석' : '표시할 가구가 없습니다.'));
        return;
      }

      var secEl = flow.body.lastElementChild;

      var trows = rows.map(function (h) {
        var st = printStatusOf(h, wk);
        var cells = [
          '<td>' + esc(printDistSun(h)) + '</td>',
          '<td class="l">' + esc(h.name) + '</td>',
          '<td>' + esc(printRole(h)) + '</td>',
          '<td class="mono">' + esc(printPhone(h) || '-') + '</td>',
          '<td>' + esc(st) + '</td>'
        ];
        if (withNote) cells.push('<td class="l small">' + esc(printNote(h)) + '</td>');
        return { cls: st === '결석' ? 'st-absent' : (st === '온라인' ? 'st-online' : ''), cells: cells };
      });
      flow.table(headHTML, colHTML, trows, function () { return secTitle(true); }, secEl);
    });

    var total = flow.pages.length;
    var left = '세리토스 장로교회 사역 허브 · ' + printDateLabel(wk);
    flow.pages.forEach(function (pg, i) {
      var foot = pg.querySelector('.rp-foot');
      if (foot) foot.innerHTML = '<span>' + esc(left) + '</span><span>' + (i + 1) + ' / ' + total + '</span>';
    });
    return total;
  }

  function fitPrintPreview() {
    var host = $('printPages'), view = $('printPreview');
    if (!host || !view) return;
    var pw = PRINT_W * 96 / 25.4, ph = PRINT_H * 96 / 25.4;
    var avail = Math.max(180, (view.clientWidth || host.clientWidth || 360) - 6);
    var s = Math.min(1, avail / pw);
    Array.prototype.forEach.call(host.children, function (shell) {
      shell.style.width = (pw * s) + 'px';
      shell.style.height = (ph * s) + 'px';
      var pg = shell.firstChild;
      if (pg && pg.style) pg.style.transform = 'scale(' + s + ')';
    });
  }
  function renderPrintPreview() {
    var host = $('printPages'), stage = $('reportStage');
    if (!host || !stage) return;
    host.innerHTML = '';
    Array.prototype.forEach.call(stage.children, function (pg) {
      var shell = rpNode('div', 'pg-shell');
      var clone = pg.cloneNode(true);
      clone.removeAttribute('id');
      shell.appendChild(clone);
      host.appendChild(shell);
    });
    fitPrintPreview();
  }
  function syncPrintUi() {
    Array.prototype.forEach.call(document.querySelectorAll('#printMode .seg-btn'), function (b) {
      var on = b.getAttribute('data-mode') === PRINT_MODE;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var cb = $('printOnline');
    if (cb) cb.checked = printOnline;
    var btn = $('btnPrintPdf');
    if (btn && !btn.disabled) btn.textContent = '📄 PDF 저장';
  }
  function buildAndShowReport() {
    var n = buildPrintReport();
    renderPrintPreview();
    var meta = $('printMeta');
    if (meta) {
      var g = printModel();
      meta.textContent = printDateLabel(g.week) + ' · ' + printFilterText() + ' · ' + g.list.length + '가구 · ' + n + '쪽';
    }
  }
  function openPrintReport() {
    if (!BASE.households.length) {
      toast('명단을 불러온 뒤 표로 인쇄할 수 있습니다.');
      return;
    }
    var m = $('printModal');
    if (!m) { window.print(); return; }
    m.hidden = false;
    syncPrintUi();
    buildAndShowReport();
    setTimeout(fitPrintPreview, 60);
  }
  function closePrintReport() {
    var m = $('printModal');
    if (m) m.hidden = true;
  }
  function doPrint() { openPrintReport(); }

  /* PDF 직접 생성 (외부 라이브러리 없이 JPEG 지면 → PDF) */
  function mmToPt(mm) { return mm * 72 / 25.4; }
  function b64ToBytes(b64) {
    var bin = atob(b64), out = new Uint8Array(bin.length), i;
    for (i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function buildPDFBlob(pageImages) {
    var chunks = [], len = 0;
    function push(u8) {
      if (typeof u8 === 'string') u8 = new TextEncoder().encode(u8);
      chunks.push(u8); len += u8.length;
    }
    var offsets = [];
    function startObj(n) { offsets[n] = len; push(n + ' 0 obj\n'); }
    function endObj() { push('endobj\n'); }

    push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    var n = pageImages.length;
    var pageObj = [], contObj = [], imgObj = [], next = 3, i;
    for (i = 0; i < n; i++) { pageObj.push(next++); contObj.push(next++); imgObj.push(next++); }

    startObj(1); push('<< /Type /Catalog /Pages 2 0 R >>\n'); endObj();
    startObj(2);
    push('<< /Type /Pages /Kids [' + pageObj.map(function (x) { return x + ' 0 R'; }).join(' ') + '] /Count ' + n + ' >>\n');
    endObj();

    pageImages.forEach(function (pg, k) {
      var wpt = mmToPt(pg.wmm), hpt = mmToPt(pg.hmm);   /* Letter → 612 × 792 pt */
      startObj(pageObj[k]);
      push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + wpt.toFixed(2) + ' ' + hpt.toFixed(2) +
        '] /Resources << /XObject << /Im0 ' + imgObj[k] + ' 0 R >> /ProcSet [/PDF /ImageC] >> /Contents ' +
        contObj[k] + ' 0 R >>\n');
      endObj();
      var content = 'q\n' + wpt.toFixed(2) + ' 0 0 ' + hpt.toFixed(2) + ' 0 0 cm\n/Im0 Do\nQ\n';
      var cbytes = new TextEncoder().encode(content);
      startObj(contObj[k]);
      push('<< /Length ' + cbytes.length + ' >>\nstream\n');
      push(cbytes); push('\nendstream\n'); endObj();

      var jpeg = b64ToBytes(pg.jpeg.split(',')[1]);
      startObj(imgObj[k]);
      push('<< /Type /XObject /Subtype /Image /Width ' + pg.pxW + ' /Height ' + pg.pxH +
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.length + ' >>\nstream\n');
      push(jpeg); push('\nendstream\n'); endObj();
    });

    var lastObj = 2 + n * 3, size = lastObj + 1, xrefPos = len;
    var xref = 'xref\n0 ' + size + '\n0000000000 65535 f \n';
    for (i = 1; i <= lastObj; i++) xref += String(offsets[i] || 0).padStart(10, '0') + ' 00000 n \n';
    push(xref);
    push('trailer\n<< /Size ' + size + ' /Root 1 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF\n');

    var out = new Uint8Array(len), off = 0;
    chunks.forEach(function (c) { out.set(c, off); off += c.length; });
    return new Blob([out], { type: 'application/pdf' });
  }
  function downloadBlob(blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); if (a.parentNode) a.parentNode.removeChild(a); }, 15000);
  }
  function isStandaloneApp() {
    return !!(window.navigator.standalone ||
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
      (window.matchMedia && window.matchMedia('(display-mode: fullscreen)').matches));
  }
  async function fontsReady() {
    try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch (e) {}
  }
  function printFileName() {
    var g = printModel();
    return '세리토스장로교회_' + (PRINT_MODE === 'absent' ? '출석정리' : '출석현황') + '_' + g.week + '.pdf';
  }
  async function exportPrintPDF() {
    var stage = $('reportStage');
    if (!stage || !stage.children.length) buildAndShowReport();
    var pages = stage ? Array.prototype.slice.call(stage.children) : [];
    if (!pages.length) { toast('표를 먼저 만들어 주세요.'); return; }
    if (!window.html2canvas) {
      toast('PDF 기능을 불러오지 못했습니다. 인터넷 연결을 확인하고 새로고침해 주세요.');
      return;
    }
    var btn = $('btnPrintPdf'), old = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = '만드는 중… (1/' + pages.length + ')'; }
    try {
      await fontsReady();
      var imgs = [], i;
      for (i = 0; i < pages.length; i++) {
        if (btn) btn.textContent = '만드는 중… (' + (i + 1) + '/' + pages.length + ')';
        var canvas = await window.html2canvas(pages[i], {
          scale: 2, backgroundColor: '#ffffff', logging: false, useCORS: true,
          windowWidth: pages[i].scrollWidth || 816, windowHeight: pages[i].scrollHeight || 1056
        });
        imgs.push({ wmm: PRINT_W, hmm: PRINT_H, jpeg: canvas.toDataURL('image/jpeg', 0.92), pxW: canvas.width, pxH: canvas.height });
        canvas.width = 0; canvas.height = 0;
      }
      var name = printFileName();
      downloadBlob(buildPDFBlob(imgs), name);
      toast('PDF를 저장했습니다 · ' + name);
    } catch (err) {
      window.__hubErrors.push('pdf: ' + String((err && err.message) || err));
      toast('PDF를 만들지 못했습니다: ' + String((err && err.message) || err));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = old || '📄 PDF 저장'; }
    }
  }
  function printReportNow() {
    var stage = $('reportStage');
    if (!stage || !stage.children.length) buildAndShowReport();
    if (!stage || !stage.children.length) return;
    if (isStandaloneApp()) {
      toast('홈 화면 앱에서는 인쇄 창이 열리지 않아 PDF 저장으로 진행합니다.');
      exportPrintPDF();
      return;
    }
    var root = $('printRoot');
    if (!root) { window.print(); return; }
    root.innerHTML = '';
    Array.prototype.forEach.call(stage.children, function (pg) { root.appendChild(pg.cloneNode(true)); });
    setTimeout(function () { window.print(); }, 150);
    setTimeout(function () { root.innerHTML = ''; }, 15000);
  }

  function reloadApp() {
    location.replace(location.pathname + '?v=20261204v&r=' + Date.now());
  }

  /* ---------- 잠금 / 잠금 해제 ---------- */
  var busy = false;
  var EYE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3.2"/></svg>';
  var EYE_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12S6 5.5 12 5.5c1 0 1.9.2 2.8.5"/><path d="M6.6 7.1A17 17 0 0 0 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.2-1.1"/><path d="M9.6 9.7a3.2 3.2 0 0 0 4.5 4.5"/><path d="M14.8 5.9A10 10 0 0 1 21.5 12a17.5 17.5 0 0 1-2.6 3.4"/><path d="M3.5 3.5l17 17"/></svg>';

  function lockMsg(text, kind) {
    var m = $('lockMsg');
    if (!m) return;
    m.textContent = text || '';
    m.className = 'lock-msg' + (kind ? ' ' + kind : '');
  }
  function lockFail(text) {
    lockMsg(text);
    var form = $('lockForm'), card = document.querySelector('#lockScreen .lock-card');
    if (form) form.classList.add('lock-err');
    if (card) { card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); }
    var pw = $('pw');
    if (pw) { try { pw.select(); } catch (e) {} }
  }

  function showApp() {
    document.body.classList.remove('locked');
    document.documentElement.classList.remove('locked');
    var lock = $('lockScreen');
    if (lock) { lock.classList.add('gone'); setTimeout(function () { lock.style.display = 'none'; }, 340); }
    window.__hubReady = true;
  }

  function bootApp() {
    buildBase();
    if (!state.ui.attWeek || sundayOptions().indexOf(state.ui.attWeek) < 0) state.ui.attWeek = thisSunday();
    if (state.ui.comm !== '전체' && BASE.comms.indexOf(state.ui.comm) < 0) state.ui.comm = '전체';
    restoreTab();
    showApp();
    cloudWatch();
    cloudLoad(attWeek());
  }

  async function unlock(pass) {
    if (busy) return;
    busy = true;
    var btn = $('lockSubmit');
    if (btn) { btn.disabled = true; btn.textContent = '여는 중…'; }
    lockMsg('');
    var form = $('lockForm');
    if (form) form.classList.remove('lock-err');

    try {
      if (!(window.crypto && window.crypto.subtle && window.crypto.subtle.importKey)) throw new Error('nocrypto');
      var ids = SRC_DEF.map(function (s) { return s.id; }).filter(function (id) { return srcStatus[id] !== 'ok'; });
      var r = await trySources(pass, ids);
      var opened = SRC_DEF.filter(function (s) { return srcStatus[s.id] === 'ok'; }).length;

      if (!opened) {
        try { sessionStorage.removeItem(PASS_KEY); } catch (e2) {}
        if (r.error && !r.locked) {
          lockFail('자료 파일을 불러오지 못했습니다. 인터넷 연결을 확인하고 잠시 뒤 다시 시도해 주세요.');
        } else {
          lockFail('비밀번호가 맞지 않습니다');
        }
        busy = false;
        if (btn) { btn.disabled = false; btn.textContent = '열기'; }
        return;
      }

      passInUse = pass;
      var remember = $('lockRemember');
      try {
        if (remember && remember.checked) sessionStorage.setItem(PASS_KEY, pass);
        else sessionStorage.removeItem(PASS_KEY);
      } catch (e) {}

      if (btn) btn.textContent = '열었습니다';
      bootApp();
      if (srcStatus.roster === 'locked' || srcStatus.directory === 'locked' || srcStatus.admin === 'locked') {
        toast('일부 자료가 다른 비밀번호로 잠겨 있습니다. 위 안내를 확인해 주세요.');
      }
    } catch (e) {
      var m = String((e && e.message) || e);
      if (m === 'nocrypto') lockFail('이 브라우저에서는 열 수 없습니다. HTTPS 주소로 다시 열어 주세요.');
      else lockFail('열지 못했습니다. 잠시 뒤 다시 시도해 주세요.');
      busy = false;
      if (btn) { btn.disabled = false; btn.textContent = '열기'; }
      return;
    }
    busy = false;
    if (btn) { btn.disabled = false; btn.textContent = '열기'; }
  }

  function lockNow() {
    try { sessionStorage.removeItem(PASS_KEY); } catch (e) {}
    srcData = {}; blobs = {}; BASE = { households: [], suns: [], comms: [], dists: [], newcomers: [], week: null, dirTotal: 0, personTotal: 0 };
    passInUse = '';
    SRC_DEF.forEach(function (s) { srcStatus[s.id] = 'pending'; });
    var pw = $('pw');
    if (pw) pw.value = '';
    /* 주소에 판 번호를 붙여 다시 열어, 브라우저가 예전 잠금 없는 판을 캐시에서 꺼내지 않게 합니다. */
    location.replace(location.pathname + '?v=20261204v&r=' + Date.now());
  }

  function openPwModal() {
    var locked = SRC_DEF.filter(function (s) { return srcStatus[s.id] === 'locked'; });
    var desc = $('pwDesc');
    if (desc) {
      desc.innerHTML = locked.length
        ? '아직 열리지 않은 자료: <b>' + locked.map(function (s) { return esc(s.name); }).join(', ') + '</b><br>이 자료의 비밀번호를 입력하면 바로 반영됩니다. 이미 열린 자료는 그대로 둡니다.'
        : '새로 불러오지 못한 자료가 있습니다. 비밀번호를 다시 입력해 보세요.';
    }
    var m = $('pwMsg'); if (m) { m.textContent = ''; m.className = 'lock-msg'; }
    var p2 = $('pw2'); if (p2) p2.value = '';
    $('pwModal').hidden = false;
    if (p2) setTimeout(function () { try { p2.focus(); } catch (e) {} }, 60);
  }

  async function submitExtraPw(e) {
    if (e) e.preventDefault();
    var pass = ($('pw2') || {}).value || '';
    if (!pass) { var m0 = $('pwMsg'); if (m0) m0.textContent = '비밀번호를 입력해 주세요'; return; }
    var btn = $('pwSubmit');
    if (btn) { btn.disabled = true; btn.textContent = '여는 중…'; }
    var msg = $('pwMsg');
    if (msg) { msg.textContent = ''; msg.className = 'lock-msg'; }
    var ids = SRC_DEF.map(function (s) { return s.id; }).filter(function (id) { return srcStatus[id] !== 'ok'; });
    var r = await trySources(pass, ids);
    if (btn) { btn.disabled = false; btn.textContent = '열기'; }
    if (!r.ok) {
      if (msg) { msg.textContent = '이 비밀번호로는 열리지 않습니다'; msg.className = 'lock-msg'; }
      return;
    }
    buildBase();
    restoreTab();
    closeModals();
    toast('자료를 더 불러왔습니다.');
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!el) return;
    var act = el.getAttribute('data-act');

    switch (act) {
      case 'tab': setTab(el.getAttribute('data-tab')); break;
      case 'comm':
        state.ui.comm = el.getAttribute('data-comm');
        state.ui.dist = '전체'; state.ui.sun = '전체';
        save(); renderCommChips(); renderDistSelect(); renderSunSelect(); renderMembers(); renderPrayers();
        break;
      case 'mstatus': setMemberStatus(el.getAttribute('data-hid'), el.getAttribute('data-st')); break;
      case 'mdetail': openMemberDetail(el.getAttribute('data-hid')); break;
      case 'detail-prayer':
        closeModals(); openPrayerForm(el.getAttribute('data-hid'));
        break;
      case 'detail-visit':
        closeModals(); openVisitForm(el.getAttribute('data-hid'));
        break;
      case 'add-prayer': openPrayerForm(); break;
      case 'add-visit': openVisitForm(); break;
      case 'prayer-toggle':
        (function () {
          var p = state.prayers.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0];
          if (!p) return;
          p.done = !p.done;
          save(); renderPrayers();
        })();
        break;
      case 'prayer-del':
        if (confirm('이 기도제목을 삭제할까요?')) {
          var pid = el.getAttribute('data-id');
          state.prayers = state.prayers.filter(function (x) { return x.id !== pid; });
          save(); renderPrayers();
        }
        break;
      case 'serve-status': cycleServe(el.getAttribute('data-id')); break;
      case 'serve-del':
        if (confirm('이 봉사 배정을 삭제할까요?')) {
          var sid = el.getAttribute('data-id');
          state.serving = state.serving.filter(function (x) { return x.id !== sid; });
          save(); renderServing(); renderKPI(); renderUrgent();
        }
        break;
      case 'add-serve': openServeForm(); break;
      case 'ncfilter':
        state.ui.ncFilter = el.getAttribute('data-filter');
        save(); renderNewcomers();
        break;
      case 'nc-week': toggleNcWeek(el.getAttribute('data-key'), Number(el.getAttribute('data-i'))); break;
      case 'nc-barnabas': openBarnabasForm(el.getAttribute('data-key')); break;
      case 'nc-del':
        if (confirm('이 새가족 기록을 삭제할까요? (교적부 자료는 지워지지 않습니다)')) {
          var key = el.getAttribute('data-key');
          state.ncExtra = state.ncExtra.filter(function (x) { return x.key !== key && x.id !== key; });
          delete state.nc[key];
          save(); renderNewcomers(); renderKPI();
        }
        break;
      case 'add-nc': openNewcomerForm(); break;
      case 'cmode':
        state.ui.chartMode = el.getAttribute('data-mode');
        save();
        Array.prototype.forEach.call(document.querySelectorAll('#chartMode .seg-btn'), function (b) {
          var on = b.getAttribute('data-mode') === state.ui.chartMode;
          b.classList.toggle('is-on', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        renderGroupChart();
        break;
      case 'bmode':
        state.ui.bibleMode = el.getAttribute('data-mode');
        save(); renderBible(); renderKPI();
        break;
      case 'book': toggleBook(el.getAttribute('data-book')); break;
      case 'amen':
        (function () {
          var q = state.qt.filter(function (x) { return x.id === el.getAttribute('data-id'); })[0];
          if (!q) return;
          q.amen = (q.amen || 0) + 1;
          save(); renderQT();
        })();
        break;
      case 'qt-del':
        if (confirm('이 묵상 기록을 삭제할까요?')) {
          var qid = el.getAttribute('data-id');
          state.qt = state.qt.filter(function (x) { return x.id !== qid; });
          save(); renderQT();
        }
        break;
      case 'add-qt': openQTForm(); break;
      case 'urgent':
        if (el.getAttribute('data-week')) state.ui.serveWeek = el.getAttribute('data-week');
        if (el.getAttribute('data-dept')) state.ui.serveDept = el.getAttribute('data-dept');
        setTab(el.getAttribute('data-tab'));
        break;
      case 'close-modal': closeModals(); break;
      case 'open-backup': openBackup(); break;
      case 'retry-pw': openPwModal(); break;
      case 'att-sync':
        (function () {
          el.disabled = true;
          cloudLoad(attWeek()).then(function (r) {
            el.disabled = false;
            if (!r.ok) toast('클라우드에 연결하지 못했습니다. 이 기기 기록을 그대로 둡니다.');
            else toast(r.changed ? '클라우드에서 최신 출석 상태를 불러왔습니다.' : '이미 최신 출석 상태입니다.');
          });
        })();
        break;
      case 'reset': resetInputs(); break;
      case 'lock': lockNow(); break;
      case 'print': doPrint(); break;
      case 'pview':
        PRINT_MODE = el.getAttribute('data-mode') === 'all' ? 'all' : 'absent';
        syncPrintUi(); buildAndShowReport();
        break;
      case 'pdf': exportPrintPDF(); break;
      case 'print-now': printReportNow(); break;
      case 'close-print': closePrintReport(); break;
      case 'reload': reloadApp(); break;
    }
  });

  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el.id === 'distSelect') { state.ui.dist = el.value; state.ui.sun = '전체'; save(); renderSunSelect(); renderMembers(); renderPrayers(); }
    if (el.id === 'sunSelect') { state.ui.sun = el.value; save(); renderMembers(); }
    if (el.id === 'attWeek') { state.ui.attWeek = el.value; save(); renderKPI(); renderGroupChart(); renderUrgent(); renderMembers(); cloudLoad(el.value); }
    if (el.id === 'serveWeek') { state.ui.serveWeek = el.value; save(); renderServing(); }
    if (el.id === 'serveDept') { state.ui.serveDept = el.value; save(); renderServing(); }
    if (el.id === 'printOnline') { printOnline = !!el.checked; buildAndShowReport(); }
  });

  document.addEventListener('submit', function (e) {
    if (e.target && e.target.id === 'genForm') { e.preventDefault(); submitForm(e.target); }
    if (e.target && e.target.id === 'pwForm') { submitExtraPw(e); }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      var any = ['formModal', 'backupModal', 'pwModal', 'printModal'].some(function (id) { var m = $(id); return m && !m.hidden; });
      if (any) closeModals();
    }
  });

  ['formModal', 'backupModal', 'pwModal', 'printModal'].forEach(function (id) {
    var m = $(id);
    if (m) m.addEventListener('click', function (e) { if (e.target === this) closeModals(); });
  });

  var btnExport = $('btnExport'), btnCopy = $('btnCopy'), btnImport = $('btnImport'), importFile = $('importFile');
  if (btnExport) btnExport.addEventListener('click', exportJSON);
  if (btnCopy) btnCopy.addEventListener('click', copyJSON);
  if (btnImport) btnImport.addEventListener('click', importFromText);
  if (importFile) importFile.addEventListener('change', function () {
    var f = this.files && this.files[0];
    if (!f) return;
    var reader = new FileReader();
    reader.onload = function () {
      $('importText').value = String(reader.result || '');
      toast('파일을 읽었습니다. “복원하기”를 눌러 주세요.');
    };
    reader.onerror = function () { toast('파일을 읽지 못했습니다.'); };
    reader.readAsText(f, 'utf-8');
    this.value = '';
  });

  var resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { renderGroupChart(); renderBibleChart(); fitPrintPreview(); }, 160);
  });

  window.addEventListener('pageshow', function (e) {
    if (e.persisted && !window.__hubReady) location.reload();
  });

  /* ---------- init ---------- */
  function initLockUI() {
    var pw = $('pw'), form = $('lockForm'), toggle = $('pwToggle');
    if (toggle) {
      toggle.innerHTML = EYE;
      toggle.addEventListener('click', function () {
        var show = pw.type === 'password';
        pw.type = show ? 'text' : 'password';
        toggle.innerHTML = show ? EYE_OFF : EYE;
        toggle.setAttribute('aria-pressed', show ? 'true' : 'false');
        toggle.setAttribute('aria-label', show ? '비밀번호 숨기기' : '비밀번호 보기');
        pw.focus();
      });
    }
    if (pw) {
      pw.addEventListener('input', function () {
        var f = $('lockForm');
        if (f && f.classList.contains('lock-err')) { f.classList.remove('lock-err'); lockMsg(''); }
      });
    }
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        if (!pw.value) { lockFail('비밀번호를 입력해 주세요'); pw.focus(); return; }
        unlock(pw.value);
      });
    }
    try { if (pw) pw.focus(); } catch (e) {}
  }

  function init() {
    initLockUI();
    load();
    var q = null;
    try { q = new URLSearchParams(location.search).get('tab'); } catch (e) {}
    if (q && ['dashboard', 'groups', 'serving', 'newcomers', 'bible'].indexOf(q) >= 0) state.ui.tab = q;

    var saved = '';
    try { saved = sessionStorage.getItem(PASS_KEY) || ''; } catch (e) {}
    if (saved) {
      lockMsg('잠금을 푸는 중…', 'info');
      var btn = $('lockSubmit');
      if (btn) { btn.disabled = true; btn.textContent = '여는 중…'; }
      unlock(saved);
    }
  }

  /* 검증용 고리 — 화면 없이 보고서 생성·PDF 동작을 확인할 때 사용 */
  window.__hubReport = {
    open: function () { openPrintReport(); },
    build: function (mode, online) {
      PRINT_MODE = mode === 'all' ? 'all' : 'absent';
      printOnline = online !== false;
      syncPrintUi();
      var n = buildPrintReport();
      renderPrintPreview();
      return n;
    },
    pages: function () { var s = $('reportStage'); return s ? s.children.length : 0; },
    pdf: function () { return exportPrintPDF(); },
    mode: function () { return PRINT_MODE; },
    info: function () { var g = printModel(); return { week: g.week, houses: g.list.length, mode: PRINT_MODE, online: printOnline }; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

})();
