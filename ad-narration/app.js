/* =========================================================
   CPC 영상광고 나레이션 샘플 · app.js
   · 로그인 없이 샘플 청취 · 버전 1/2 비교 재생
   · 재생 속도: 프리셋(0.8~1.2×) + 미세 조절(±0.05×) + 슬라이더(0.7~1.5×)
   · 구간별 대본 · 번호 빼고 전체 복사 · US Letter 인쇄
   · 대본 수정(구간 제목·번호·본문·순서·추가·삭제) → localStorage 저장
   · 새 대본 입력(붙여넣기 → 자동 구간 분할 → localStorage 저장)
   · 수정본 공유 링크(#edit=… 압축 토큰)
   · 지난 파일(archive.json): 역대 CPC 주일 영상광고 대본 검색·연도/행사 필터·
     전체/구간 복사·새 대본으로 불러오기
   ========================================================= */
(function () {
  'use strict';

  var ARCHIVE_URL = 'archive.json?v=20261230a';
  var SPEED_KEY = 'adn_speed_v1';
  var EDIT_KEY = 'adn_script_overrides_v1';
  var CUSTOM_KEY = 'adn_custom_samples_v1';
  var SHARE_MAX_LEN = 2500;
  var SPEED_MIN = 0.7;
  var SPEED_MAX = 1.5;
  var SPEED_STEP = 0.05;
  var SPEED_PRESETS = [0.8, 0.9, 1.0, 1.1, 1.2];
  var DIGIT_BADGES = ['➊', '➋', '➌', '➍', '➎', '➏', '➐', '➑', '➒', '➓'];
  var CIRCLED = '①②③④⑤⑥⑦⑧⑨⑩';
  var MARKER_CHARS = '➊➋➌➍➎➏➐➑➒➓①②③④⑤⑥⑦⑧⑨⑩';
  var PLAYER_DESC_DEFAULT = '재생 속도를 조금씩 느리게·빠르게 맞춰 실제 템포를 확인해 보세요. 속도는 두 버전에 함께 적용됩니다.';

  var state = {
    data: null,
    customSamples: [],
    sampleIndex: 0,
    speed: 1.0,
    players: [],
    overrides: {},
    editing: false,
    draft: null,
    dirty: false,
    sharedIndex: null,
    sharedCreated: false,
    /* 지난 파일(아카이브) */
    view: 'sample',
    archive: null,
    archLoading: false,
    archMeta: {},
    archQuery: '',
    archYear: 'all',
    archTag: '',
    archOpen: {}
  };

  var $ = function (id) { return document.getElementById(id); };

  /* ── 유틸 ─────────────────────────────────────────────── */
  function roundSpeed(v) {
    var n = Math.round(Number(v) / SPEED_STEP) * SPEED_STEP;
    n = Math.round(n * 100) / 100;
    if (isNaN(n)) n = 1.0;
    return Math.min(SPEED_MAX, Math.max(SPEED_MIN, n));
  }
  function fmtSpeed(v) { return roundSpeed(v).toFixed(2) + '×'; }
  function fmtTime(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var s = Math.floor(sec + 0.0001);
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m + ':' + (r < 10 ? '0' : '') + r;
  }
  function fmtSize(bytes) {
    if (!bytes) return '';
    return (bytes / 1024 / 1024).toFixed(1) + 'MB';
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function loadSpeed() {
    try {
      var v = window.localStorage.getItem(SPEED_KEY);
      if (v !== null && v !== '') {
        var n = parseFloat(v);
        if (isFinite(n)) return roundSpeed(n);
      }
    } catch (e) { /* 저장이 막힌 브라우저 */ }
    return 1.0;
  }
  function saveSpeed(v) {
    try { window.localStorage.setItem(SPEED_KEY, String(roundSpeed(v))); } catch (e) {}
  }

  var toastTimer = null;
  function toast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 3200);
  }

  /* ── 포탈 복귀 링크 (목사님 기기에서만) ───────────────── */
  function setupPortalBack() {
    var link = $('portalBack');
    if (!link) return;
    var owner = false;
    try { owner = window.localStorage.getItem('hm_portal_owner') === '1'; } catch (e) {}
    if (!owner && document.referrer) {
      try {
        var ref = new URL(document.referrer);
        var root = new URL('../', window.location.href);
        if (ref.origin === root.origin && ref.pathname.replace(/index\.html?$/i, '').replace(/\/?$/, '/') === root.pathname) owner = true;
      } catch (e) {}
    }
    if (owner) {
      link.hidden = false;
      document.body.classList.add('has-portal-back');
    }
  }

  /* ── 대본 저장소(localStorage) ────────────────────────── */
  function cloneSections(secs) {
    return (secs || []).map(function (s, i) {
      return {
        key: (s && s.key) || ('sec' + i),
        badge: s && s.badge ? String(s.badge) : '',
        heading: s && s.heading ? String(s.heading) : '',
        paragraphs: (s && Array.isArray(s.paragraphs) ? s.paragraphs : []).map(function (p) { return String(p); })
      };
    });
  }
  function normalizeOverride(raw) {
    if (!raw || typeof raw !== 'object') return null;
    return {
      opening: typeof raw.opening === 'string' ? raw.opening : '',
      sections: cloneSections(Array.isArray(raw.sections) ? raw.sections : [])
    };
  }
  function loadOverrides() {
    state.overrides = {};
    try {
      var raw = window.localStorage.getItem(EDIT_KEY);
      if (!raw) return;
      var obj = JSON.parse(raw);
      if (!obj || typeof obj !== 'object') return;
      Object.keys(obj).forEach(function (id) {
        var n = normalizeOverride(obj[id]);
        if (n) state.overrides[id] = n;
      });
    } catch (e) { state.overrides = {}; }
  }
  function saveOverrides() {
    try { window.localStorage.setItem(EDIT_KEY, JSON.stringify(state.overrides)); } catch (e) {}
  }

  function normalizeCustomSample(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var id = (typeof raw.id === 'string' && raw.id) ? raw.id : '';
    if (!id) return null;
    var title = (typeof raw.title === 'string' && raw.title.trim()) ? raw.title.trim() : '내 대본';
    return {
      id: id,
      custom: true,
      title: title,
      short: title,
      date: typeof raw.date === 'string' ? raw.date : '',
      opening: typeof raw.opening === 'string' ? raw.opening : '',
      versions: [],
      sections: cloneSections(Array.isArray(raw.sections) ? raw.sections : []),
      createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : ''
    };
  }
  function loadCustomSamples() {
    state.customSamples = [];
    try {
      var raw = window.localStorage.getItem(CUSTOM_KEY);
      if (!raw) return;
      var arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return;
      arr.forEach(function (r) {
        var n = normalizeCustomSample(r);
        if (n) state.customSamples.push(n);
      });
    } catch (e) { state.customSamples = []; }
  }
  function saveCustomSamples() {
    try {
      window.localStorage.setItem(CUSTOM_KEY, JSON.stringify(state.customSamples));
      return true;
    } catch (e) {
      toast('저장 공간이 부족해 새 대본을 저장하지 못했습니다.');
      return false;
    }
  }

  function allSamples() {
    var base = (state.data && Array.isArray(state.data.samples)) ? state.data.samples : [];
    return base.concat(state.customSamples);
  }
  function findSampleIndexById(id) {
    var list = allSamples();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return i;
    return -1;
  }
  function currentSample() {
    var list = allSamples();
    return list[state.sampleIndex] || null;
  }
  function originalOf(sample) {
    return {
      opening: sample && sample.opening ? String(sample.opening) : '',
      sections: cloneSections(sample && sample.sections)
    };
  }
  function effectiveOf(sample) {
    if (!sample) return { opening: '', sections: [] };
    var ov = state.overrides[sample.id];
    if (ov) return { opening: typeof ov.opening === 'string' ? ov.opening : '', sections: cloneSections(ov.sections) };
    return originalOf(sample);
  }
  function hasOverride(sample) {
    return !!(sample && state.overrides[sample.id]);
  }
  function splitLines(text) {
    return String(text || '').split(/\r?\n/).map(function (l) { return l.trim(); }).filter(function (l) { return l.length > 0; });
  }
  function scriptEqual(a, b) {
    if (!a || !b) return false;
    if ((a.opening || '') !== (b.opening || '')) return false;
    var as = a.sections || [], bs = b.sections || [];
    if (as.length !== bs.length) return false;
    for (var i = 0; i < as.length; i++) {
      if ((as[i].badge || '') !== (bs[i].badge || '')) return false;
      if ((as[i].heading || '') !== (bs[i].heading || '')) return false;
      var ap = as[i].paragraphs || [], bp = bs[i].paragraphs || [];
      if (ap.length !== bp.length) return false;
      for (var j = 0; j < ap.length; j++) if (ap[j] !== bp[j]) return false;
    }
    return true;
  }

  /* ── 데이터 불러오기 ──────────────────────────────────── */
  function loadData() {
    var stateEl = $('loadState');
    fetch('data.json?v=20261230b', { cache: 'no-store' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (d) {
        if (!d || !Array.isArray(d.samples) || !d.samples.length) throw new Error('샘플 없음');
        state.data = d;
        if (stateEl) stateEl.hidden = true;
        if (d.guide && $('guideText')) $('guideText').textContent = d.guide;
        if (d.voice && d.voice.label && $('voiceInfo')) $('voiceInfo').textContent = d.voice.label;
        return consumeShareHash().then(function (applied) {
          renderTabs();
          var idx = (applied && typeof state.sharedIndex === 'number' && state.sharedIndex >= 0) ? state.sharedIndex : 0;
          selectSample(idx);
          if (applied) {
            toast(state.sharedCreated ? '공유받은 대본을 새 대본으로 저장했습니다' : '공유받은 수정본을 이 기기에 저장했습니다');
          }
          /* 공유 링크 처리 후 해시 제거 */
          state.sharedIndex = null;
          state.sharedCreated = false;
        });
      })
      .catch(function (err) {
        if (stateEl) {
          stateEl.hidden = false;
          stateEl.classList.add('is-error');
          stateEl.textContent = '샘플 목록을 불러오지 못했습니다. (' + (err && err.message ? err.message : '오류') + ') 새로고침해 주세요.';
        }
      });
  }

  /* ── 샘플 탭 ──────────────────────────────────────────── */
  function setupTabs() {
    var box = $('sampleTabs');
    if (!box) return;
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-idx]');
      if (!b) return;
      var idx = Number(b.getAttribute('data-idx'));
      if (idx === state.sampleIndex) return;
      if (state.editing && state.dirty) {
        if (!window.confirm('저장하지 않은 수정 내용이 있습니다.\n다른 샘플로 넘어가면 수정 내용이 취소됩니다. 넘어갈까요?')) return;
      }
      selectSample(idx);
    });
  }

  function renderTabs() {
    var box = $('sampleTabs');
    if (!box) return;
    var samples = allSamples();
    box.innerHTML = samples.map(function (s, i) {
      var custom = !!s.custom;
      return '<button type="button" class="sample-tab' + (custom ? ' is-custom' : '') + '" role="tab" aria-selected="false" data-idx="' + i + '">' +
        '<span>' + esc(s.title || s.short || s.id) + '</span>' +
        (custom ? '<span class="m">내 대본</span>' : '') +
        (s.date ? '<span class="n">' + esc(s.date.replace(/-/g, '.')) + '</span>' : '') +
        '</button>';
    }).join('');
    paintTabs();
  }

  function paintTabs() {
    Array.prototype.forEach.call(document.querySelectorAll('.sample-tab'), function (b) {
      var on = Number(b.getAttribute('data-idx')) === state.sampleIndex;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }

  function selectSample(idx) {
    var samples = allSamples();
    if (!samples.length) return;
    idx = Math.max(0, Math.min(samples.length - 1, idx));
    if (state.editing) { state.editing = false; state.draft = null; state.dirty = false; }
    state.sampleIndex = idx;
    paintTabs();
    var sample = samples[idx];
    destroyPlayers();
    renderPlayers(sample);
    renderScript(sample);
    applySpeed(state.speed, true);
  }

  function destroyPlayers() {
    state.players.forEach(function (p) {
      try { p.audio.pause(); p.audio.removeAttribute('src'); p.audio.load(); } catch (e) {}
    });
    state.players = [];
  }

  /* ── 버전 카드 렌더 ───────────────────────────────────── */
  function noAudioHtml() {
    return '<div class="no-audio" role="note">' +
      '<div class="no-audio-ico" aria-hidden="true">🎧</div>' +
      '<p class="no-audio-title">아직 녹음된 오디오 샘플이 없는 대본입니다.</p>' +
      '<p class="no-audio-desc">완성된 대본을 복사해 녹음하거나, 목사님께 전달해 ElevenLabs 샘플 생성을 요청하실 수 있습니다.</p>' +
      '<button type="button" class="btn btn-gold no-audio-copy" id="noAudioCopyBtn">번호 빼고 전체 복사</button>' +
    '</div>';
  }

  function renderPlayers(sample) {
    var grid = $('playerGrid');
    if (!grid) return;
    var versions = sample.versions || [];
    var desc = $('playerDesc');
    if (!versions.length) {
      state.players = [];
      grid.innerHTML = noAudioHtml();
      if (desc) desc.textContent = '직접 입력한 대본이라 아직 비교할 오디오 샘플이 없습니다. 아래 구간별 대본을 복사해 녹음에 바로 쓰실 수 있습니다.';
      return;
    }
    if (desc) desc.textContent = PLAYER_DESC_DEFAULT;
    grid.innerHTML = versions.map(function (v) {
      var pid = 'player-' + esc(v.id);
      var dlName = String(v.file || '').split('/').pop();
      var presets = SPEED_PRESETS.map(function (sp) {
        return '<button type="button" class="sp-btn" data-sp="' + sp.toFixed(1) + '">' + sp.toFixed(1) + '×</button>';
      }).join('');
      return '<article class="player" id="' + pid + '" data-vid="' + esc(v.id) + '">' +
        '<div class="player-head">' +
          '<div class="player-title"><strong>' + esc(v.label) + '</strong>' +
            '<small>' + esc(v.note || '') + (v.duration ? ' · ' + fmtTime(v.duration) : '') + '</small></div>' +
          '<span class="player-state" data-role="state">대기</span>' +
        '</div>' +
        '<audio preload="metadata" src="' + esc(v.file) + '" playsinline></audio>' +
        '<div class="transport">' +
          '<button type="button" class="jump-btn" data-act="back" aria-label="5초 뒤로">-5초</button>' +
          '<button type="button" class="play-btn" data-act="play" aria-label="' + esc(v.label) + ' 재생"><span class="ico" aria-hidden="true">▶</span><span data-role="playlabel">재생</span></button>' +
          '<button type="button" class="jump-btn" data-act="fwd" aria-label="5초 앞으로">+5초</button>' +
        '</div>' +
        '<div class="seek-row">' +
          '<input type="range" class="seek" min="0" max="1000" step="1" value="0" aria-label="' + esc(v.label) + ' 재생 위치">' +
          '<div class="time-row"><span class="now" data-role="cur">0:00</span><span data-role="dur">' + fmtTime(v.duration || 0) + '</span></div>' +
        '</div>' +
        '<div class="speed-box">' +
          '<div class="speed-head"><span class="speed-label">재생 속도</span><span class="speed-value" data-role="speedval">1.00×</span></div>' +
          '<div class="speed-presets" role="group" aria-label="재생 속도 프리셋">' + presets + '</div>' +
          '<div class="speed-fine">' +
            '<button type="button" class="fine-btn" data-act="slower" aria-label="0.05배 느리게">−</button>' +
            '<div class="speed-slider-wrap">' +
              '<input type="range" class="speed-range" min="' + SPEED_MIN + '" max="' + SPEED_MAX + '" step="' + SPEED_STEP + '" value="1" aria-label="재생 속도 미세 조절">' +
              '<div class="speed-ends"><span>' + SPEED_MIN.toFixed(1) + '×</span><span>1.0×</span><span>' + SPEED_MAX.toFixed(1) + '×</span></div>' +
            '</div>' +
            '<button type="button" class="fine-btn" data-act="faster" aria-label="0.05배 빠르게">+</button>' +
          '</div>' +
          '<button type="button" class="speed-reset" data-act="reset">속도 초기화 (1.0×)</button>' +
        '</div>' +
        '<a class="download-btn" href="' + esc(v.file) + '" download="' + esc(dlName) + '">' +
          '<span aria-hidden="true">⬇</span> MP3 다운로드 <span class="sub">' + (v.size ? fmtSize(v.size) : '') + '</span></a>' +
        '<p class="audio-msg" data-role="msg" hidden></p>' +
      '</article>';
    }).join('');

    state.players = versions.map(function (v) {
      var root = grid.querySelector('[data-vid="' + v.id + '"]');
      var audio = root.querySelector('audio');
      /* 목소리 톤(음정) 유지 — 속도를 바꿔도 목소리가 일그러지지 않게 */
      try { audio.preservesPitch = true; } catch (e) {}
      try { audio.webkitPreservesPitch = true; } catch (e) {}
      try { audio.mozPreservesPitch = true; } catch (e) {}
      try { audio.defaultPlaybackRate = state.speed; audio.playbackRate = state.speed; } catch (e) {}

      var p = {
        version: v,
        root: root,
        audio: audio,
        els: {
          state: root.querySelector('[data-role="state"]'),
          play: root.querySelector('[data-act="play"]'),
          playLabel: root.querySelector('[data-role="playlabel"]'),
          playIco: root.querySelector('[data-act="play"] .ico'),
          cur: root.querySelector('[data-role="cur"]'),
          dur: root.querySelector('[data-role="dur"]'),
          seek: root.querySelector('.seek'),
          speedVal: root.querySelector('[data-role="speedval"]'),
          speedRange: root.querySelector('.speed-range'),
          msg: root.querySelector('[data-role="msg"]'),
          presets: Array.prototype.slice.call(root.querySelectorAll('.sp-btn')),
          slower: root.querySelector('[data-act="slower"]'),
          faster: root.querySelector('[data-act="faster"]')
        }
      };

      /* ── 오디오 이벤트 ── */
      audio.addEventListener('loadedmetadata', function () {
        var d = isFinite(audio.duration) && audio.duration > 0 ? audio.duration : (v.duration || 0);
        p.els.dur.textContent = fmtTime(d);
        if (p.els.msg) p.els.msg.hidden = true;
        syncTime(p);
        applySpeed(state.speed, false);
      });
      audio.addEventListener('durationchange', function () {
        if (isFinite(audio.duration) && audio.duration > 0) p.els.dur.textContent = fmtTime(audio.duration);
      });
      audio.addEventListener('timeupdate', function () { syncTime(p); });
      audio.addEventListener('play', function () {
        p.root.classList.add('is-playing');
        p.els.state.textContent = '재생 중';
        p.els.playLabel.textContent = '일시정지';
        p.els.playIco.textContent = '❚❚';
        p.els.play.setAttribute('aria-label', v.label + ' 일시정지');
      });
      audio.addEventListener('pause', function () {
        p.root.classList.remove('is-playing');
        p.els.state.textContent = audio.ended ? '다시 듣기' : '멈춤';
        p.els.playLabel.textContent = audio.ended ? '다시 듣기' : '재생';
        p.els.playIco.textContent = '▶';
        p.els.play.setAttribute('aria-label', v.label + ' 재생');
      });
      audio.addEventListener('ended', function () {
        p.root.classList.remove('is-playing');
        p.els.state.textContent = '다시 듣기';
        p.els.playLabel.textContent = '다시 듣기';
        p.els.playIco.textContent = '▶';
        p.els.seek.style.setProperty('--pct', '100%');
        p.els.seek.value = 1000;
      });
      audio.addEventListener('error', function () {
        if (p.els.msg) {
          p.els.msg.hidden = false;
          p.els.msg.textContent = '음원을 불러오지 못했습니다. 인터넷 연결을 확인한 뒤 새로고침해 주세요.';
        }
      });

      /* ── 버튼 · 슬라이더 ── */
      root.addEventListener('click', function (e) {
        var b = e.target.closest('[data-act]');
        if (b) {
          var act = b.getAttribute('data-act');
          if (act === 'play') togglePlay(p);
          else if (act === 'back') jump(p, -5);
          else if (act === 'fwd') jump(p, 5);
          else if (act === 'slower') setSpeedFrom(p, state.speed - SPEED_STEP);
          else if (act === 'faster') setSpeedFrom(p, state.speed + SPEED_STEP);
          else if (act === 'reset') setSpeedFrom(p, 1.0);
          return;
        }
        var sp = e.target.closest('[data-sp]');
        if (sp) {
          setSpeedFrom(p, parseFloat(sp.getAttribute('data-sp')));
        }
      });

      p.els.seek.addEventListener('input', function () {
        var d = isFinite(audio.duration) && audio.duration > 0 ? audio.duration : (v.duration || 0);
        if (!d) return;
        var t = (Number(p.els.seek.value) / 1000) * d;
        try { audio.currentTime = Math.min(d - 0.05, Math.max(0, t)); } catch (e) {}
        p.els.cur.textContent = fmtTime(t);
        p.els.seek.style.setProperty('--pct', (Number(p.els.seek.value) / 10) + '%');
      });

      p.els.speedRange.addEventListener('input', function () {
        setSpeedFrom(p, parseFloat(p.els.speedRange.value));
      });

      return p;
    });
  }

  function syncTime(p) {
    var a = p.audio;
    var d = isFinite(a.duration) && a.duration > 0 ? a.duration : (p.version.duration || 0);
    var t = isFinite(a.currentTime) ? a.currentTime : 0;
    p.els.cur.textContent = fmtTime(t);
    if (d) {
      var pct = Math.max(0, Math.min(1, t / d));
      p.els.seek.value = Math.round(pct * 1000);
      p.els.seek.style.setProperty('--pct', (pct * 100).toFixed(1) + '%');
    }
  }

  function togglePlay(p) {
    var a = p.audio;
    if (a.paused || a.ended) {
      /* 한 번에 한 버전만 재생 */
      state.players.forEach(function (o) {
        if (o !== p && !o.audio.paused) { try { o.audio.pause(); } catch (e) {} }
      });
      if (a.ended) { try { a.currentTime = 0; } catch (e) {} }
      applySpeed(state.speed, false);
      var pr = a.play();
      if (pr && typeof pr.catch === 'function') {
        pr.catch(function () {
          if (p.els.msg) {
            p.els.msg.hidden = false;
            p.els.msg.textContent = '재생을 시작하지 못했습니다. 다시 눌러 주세요.';
          }
        });
      }
    } else {
      try { a.pause(); } catch (e) {}
    }
  }

  function jump(p, delta) {
    var a = p.audio;
    var d = isFinite(a.duration) && a.duration > 0 ? a.duration : (p.version.duration || 0);
    var t = Math.max(0, Math.min(Math.max(0, d - 0.05), (a.currentTime || 0) + delta));
    try { a.currentTime = t; } catch (e) {}
    syncTime(p);
  }

  /* ── 재생 속도 (두 버전 공통) ─────────────────────────── */
  function applySpeed(v, silent) {
    var sp = roundSpeed(v);
    state.speed = sp;
    if (!silent) saveSpeed(sp);
    state.players.forEach(function (p) {
      try {
        p.audio.preservesPitch = true;
        p.audio.webkitPreservesPitch = true;
        p.audio.mozPreservesPitch = true;
        p.audio.playbackRate = sp;
      } catch (e) {}
      paintSpeed(p, sp);
    });
  }

  function paintSpeed(p, sp) {
    var e = p.els;
    if (!e) return;
    e.speedVal.textContent = fmtSpeed(sp);
    e.speedRange.value = String(sp);
    var pct = ((sp - SPEED_MIN) / (SPEED_MAX - SPEED_MIN)) * 100;
    e.speedRange.style.setProperty('--pct', pct.toFixed(1) + '%');
    e.presets.forEach(function (b) {
      var on = Math.abs(parseFloat(b.getAttribute('data-sp')) - sp) < 0.001;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    e.slower.disabled = sp <= SPEED_MIN + 0.0001;
    e.faster.disabled = sp >= SPEED_MAX - 0.0001;
    p.root.setAttribute('data-speed', sp.toFixed(2));
  }

  function setSpeedFrom(p, v) {
    var sp = roundSpeed(v);
    applySpeed(sp, false);
    if (p && p.els && p.els.speedVal && state.players.length) {
      /* 살짝 눈에 띄게 */
      p.els.speedVal.animate && p.els.speedVal.animate(
        [{ transform: 'scale(1.12)' }, { transform: 'scale(1)' }],
        { duration: 180, easing: 'ease-out' }
      );
    }
  }

  /* ── 구간별 대본 (보기 · 편집) ────────────────────────── */
  function sectionInnerHtml(sec) {
    var badge = sec && sec.badge ? String(sec.badge) : '';
    var numbered = !!badge.trim();
    var heading = sec && sec.heading ? String(sec.heading) : '';
    return '<div class="sc-head">' +
        (numbered ? '<span class="badge"><span aria-hidden="true">' + esc(badge) + '</span><span class="no-read">읽지 않음</span></span>' : '') +
        (heading ? '<h3>' + esc(heading) + '</h3>' : '') +
      '</div>' +
      '<div class="sc-body">' + ((sec && sec.paragraphs) || []).map(function (t) {
        return '<p>' + esc(t) + '</p>';
      }).join('') + '</div>';
  }
  function sectionCardHtml(sec) {
    var numbered = !!(sec && sec.badge && String(sec.badge).trim());
    return '<article class="script-card' + (numbered ? ' is-numbered' : '') + '">' + sectionInnerHtml(sec) + '</article>';
  }

  function renderScript(sample) {
    var list = $('scriptList');
    if (!list) return;
    if (!sample) { list.innerHTML = ''; return; }
    var eff = (state.editing && state.draft) ? state.draft : effectiveOf(sample);
    if (state.editing) {
      renderEditList(list, eff);
    } else {
      var html = '';
      if (eff.opening) html += '<p class="script-opening"><span>여는 말</span>' + esc(eff.opening) + '</p>';
      html += (eff.sections || []).map(sectionCardHtml).join('');
      list.innerHTML = html;
    }
    updateEditUI();
  }

  function editCardHtml(sec, i, total) {
    var badge = sec.badge || '';
    var body = (sec.paragraphs || []).join('\n');
    return '<article class="script-card is-editing" data-idx="' + i + '">' +
      '<div class="sc-edit-head">' +
        '<input type="text" class="in-badge" data-f="badge" maxlength="6" value="' + esc(badge) + '" placeholder="번호" aria-label="번호 배지 (비워 두면 번호 없음)" autocomplete="off">' +
        '<span class="no-read-chip" data-role="noread"' + (badge.trim() ? '' : ' hidden') + '>읽지 않음</span>' +
        '<input type="text" class="in-heading" data-f="heading" value="' + esc(sec.heading || '') + '" placeholder="구간 제목" aria-label="구간 제목" autocomplete="off">' +
      '</div>' +
      '<div class="field-label">본문 <span class="field-hint">· 줄바꿈마다 문단으로 나뉩니다</span></div>' +
      '<textarea class="in-body" data-f="body" rows="3" aria-label="구간 본문" placeholder="본문을 입력하세요">' + esc(body) + '</textarea>' +
      '<div class="sc-edit-foot">' +
        '<div class="move-group">' +
          '<button type="button" class="mini-btn" data-eact="up"' + (i === 0 ? ' disabled' : '') + '>↑ 위로</button>' +
          '<button type="button" class="mini-btn" data-eact="down"' + (i === total - 1 ? ' disabled' : '') + '>↓ 아래로</button>' +
        '</div>' +
        '<button type="button" class="mini-btn danger" data-eact="del">구간 삭제</button>' +
      '</div>' +
    '</article>' +
    '<article class="script-card print-only' + (badge.trim() ? ' is-numbered' : '') + '" data-print="' + i + '" aria-hidden="true">' + sectionInnerHtml(sec) + '</article>';
  }

  function renderEditList(list, draft) {
    var sections = draft.sections || [];
    var html = '<div class="script-card is-editing opening-edit">' +
      '<label class="field-label" for="inOpening">여는 말 <span class="field-hint">· 비워 두어도 됩니다</span></label>' +
      '<input type="text" id="inOpening" class="in-heading in-opening" data-opening="1" value="' + esc(draft.opening || '') + '" placeholder="여는 말 (예: 1월 10일 주일 CPC 소식.)" autocomplete="off">' +
      '</div>' +
      '<p class="script-opening print-only" data-print="opening" aria-hidden="true"><span>여는 말</span>' + esc(draft.opening || '') + '</p>';
    html += sections.map(function (sec, i) { return editCardHtml(sec, i, sections.length); }).join('');
    list.innerHTML = html;
    autoGrowAll();
  }

  function autoGrow(ta) {
    if (!ta) return;
    ta.style.height = 'auto';
    var h = ta.scrollHeight + 4;
    ta.style.height = Math.max(h, 96) + 'px';
  }
  function autoGrowAll() {
    var list = $('scriptList');
    if (!list) return;
    Array.prototype.forEach.call(list.querySelectorAll('textarea.in-body'), autoGrow);
  }

  function syncPrintCard(list, i) {
    var sec = state.draft && state.draft.sections[i];
    var pv = list.querySelector('.print-only[data-print="' + i + '"]');
    if (!pv || !sec) return;
    pv.innerHTML = sectionInnerHtml(sec);
    pv.classList.toggle('is-numbered', !!(sec.badge && String(sec.badge).trim()));
  }

  function setupScriptListEvents() {
    var list = $('scriptList');
    if (!list) return;
    list.addEventListener('input', function (e) {
      if (!state.editing || !state.draft) return;
      var t = e.target;
      if (!t || !t.matches) return;
      if (t.matches('[data-opening]')) {
        state.draft.opening = t.value;
        state.dirty = true;
        var op = list.querySelector('.print-only[data-print="opening"]');
        if (op) op.innerHTML = '<span>여는 말</span>' + esc(t.value);
        updateEditUI();
        return;
      }
      if (!t.matches('[data-f]')) return;
      var card = t.closest('.script-card[data-idx]');
      if (!card) return;
      var i = Number(card.getAttribute('data-idx'));
      var sec = state.draft.sections[i];
      if (!sec) return;
      var f = t.getAttribute('data-f');
      if (f === 'badge') {
        sec.badge = t.value;
        var chip = card.querySelector('[data-role="noread"]');
        if (chip) chip.hidden = !t.value.trim();
      } else if (f === 'heading') {
        sec.heading = t.value;
      } else if (f === 'body') {
        sec.paragraphs = splitLines(t.value);
        autoGrow(t);
      }
      state.dirty = true;
      syncPrintCard(list, i);
      updateEditUI();
    });
    list.addEventListener('click', function (e) {
      var b = e.target.closest('[data-eact]');
      if (!b || !state.editing || !state.draft) return;
      var card = b.closest('.script-card[data-idx]');
      if (!card) return;
      var i = Number(card.getAttribute('data-idx'));
      var act = b.getAttribute('data-eact');
      if (act === 'up' && i > 0) { swapSections(i, i - 1); }
      else if (act === 'down' && i < state.draft.sections.length - 1) { swapSections(i, i + 1); }
      else if (act === 'del') { deleteSection(i); }
    });
  }

  function swapSections(a, b) {
    var arr = state.draft.sections;
    var tmp = arr[a]; arr[a] = arr[b]; arr[b] = tmp;
    state.dirty = true;
    renderScript(currentSample());
  }

  function deleteSection(i) {
    if (!state.draft) return;
    var arr = state.draft.sections;
    if (i < 0 || i >= arr.length) return;
    arr.splice(i, 1);
    state.dirty = true;
    renderScript(currentSample());
    toast('구간을 삭제했습니다 · 저장을 눌러야 반영됩니다');
  }

  function addSection() {
    if (!state.editing || !state.draft) return;
    state.draft.sections.push({ key: 'custom-' + Date.now(), badge: '', heading: '새 구간', paragraphs: [] });
    state.dirty = true;
    renderScript(currentSample());
    var list = $('scriptList');
    if (!list) return;
    var cards = list.querySelectorAll('.script-card[data-idx]');
    var last = cards[cards.length - 1];
    if (last) {
      var h = last.querySelector('.in-heading');
      try { last.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
      if (h) { try { h.focus({ preventScroll: true }); } catch (e) {} }
    }
    toast('새 구간을 추가했습니다 · 제목과 본문을 입력하세요');
  }

  /* ── 편집 모드 진입 · 저장 · 취소 · 원본 복원 ─────────── */
  function startEdit() {
    var sample = currentSample();
    if (!sample) return;
    state.draft = effectiveOf(sample);
    state.editing = true;
    state.dirty = false;
    renderScript(sample);
    var list = $('scriptList');
    if (list) { try { list.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) {} }
  }

  function cancelEdit() {
    state.editing = false;
    state.draft = null;
    state.dirty = false;
    renderScript(currentSample());
  }

  function saveEdit() {
    var sample = currentSample();
    if (!sample || !state.draft) return;
    var list = $('scriptList');
    var sections = [];
    if (list) {
      Array.prototype.forEach.call(list.querySelectorAll('.script-card[data-idx]'), function (card) {
        var i = Number(card.getAttribute('data-idx'));
        var b = card.querySelector('[data-f="badge"]');
        var h = card.querySelector('[data-f="heading"]');
        var t = card.querySelector('[data-f="body"]');
        var sec = {
          key: (state.draft.sections[i] && state.draft.sections[i].key) || ('sec' + sections.length),
          badge: b ? b.value.trim() : '',
          heading: h ? h.value.trim() : '',
          paragraphs: splitLines(t ? t.value : '')
        };
        if (sec.badge || sec.heading || sec.paragraphs.length) sections.push(sec);
      });
    }
    var openingEl = list ? list.querySelector('[data-opening]') : null;
    var clean = {
      opening: openingEl ? openingEl.value.trim() : String(state.draft.opening || '').trim(),
      sections: sections
    };
    var orig = originalOf(sample);
    var msg;
    if (scriptEqual(clean, orig)) {
      delete state.overrides[sample.id];
      saveOverrides();
      msg = '원본과 같은 내용이라 수정본을 저장하지 않았습니다';
    } else {
      state.overrides[sample.id] = clean;
      saveOverrides();
      msg = '대본을 저장했습니다 · 이 기기에 저장됩니다';
    }
    state.editing = false;
    state.draft = null;
    state.dirty = false;
    renderScript(sample);
    toast(msg);
  }

  function restoreOriginal() {
    var sample = currentSample();
    if (!sample) return;
    var ov = hasOverride(sample);
    if (!ov && !state.dirty) { toast('되돌릴 수정본이 없습니다'); return; }
    var msg = ov
      ? '이 샘플의 대본을 처음 원본(data.json)으로 되돌릴까요?\n이 기기에 저장된 수정 내용이 삭제됩니다.'
      : '수정하던 내용을 버리고 처음 원본으로 되돌릴까요?';
    if (!window.confirm(msg)) return;
    delete state.overrides[sample.id];
    saveOverrides();
    state.editing = false;
    state.draft = null;
    state.dirty = false;
    renderScript(sample);
    toast('원본 대본으로 되돌렸습니다');
  }

  function updateEditUI() {
    var editing = !!state.editing;
    var sample = currentSample();
    var ov = hasOverride(sample);
    function show(id, on) { var el = $(id); if (el) el.hidden = !on; }
    show('copyAllBtn', !editing);
    show('printBtn', !editing);
    show('editToggleBtn', !editing);
    show('deleteSampleBtn', !editing && !!(sample && sample.custom));
    show('saveEditBtn', editing);
    show('cancelEditBtn', editing);
    show('restoreBtn', editing);
    show('editFoot', editing);
    show('editTip', editing);
    show('editNote', !editing && ov);
    var rb = $('restoreBtn');
    if (rb) rb.disabled = !ov && !state.dirty;
  }

  /* ── 새 대본 입력 패널 ────────────────────────────────── */
  function titleFromDate(dateStr) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr || '');
    if (!m) return '';
    return m[1] + '년 ' + parseInt(m[2], 10) + '월 ' + parseInt(m[3], 10) + '일 CPC 소식';
  }

  function badgeFromNumber(n) {
    return (n >= 1 && n <= 10) ? DIGIT_BADGES[n - 1] : (String(n) + '.');
  }

  function parseMarkerLine(line) {
    var s = String(line || '').trim();
    if (!s) return null;
    /* ▸ 표시는 번호 없는 구간(인사말·마무리 등) — 지난 파일에서 불러올 때 사용 */
    if (s.charAt(0) === '▸') {
      return { badge: '', rest: s.slice(1).replace(/^[\s.)、:]+/, '').trim() };
    }
    if (MARKER_CHARS.indexOf(s.charAt(0)) >= 0) {
      var badge = s.charAt(0);
      var ci = CIRCLED.indexOf(badge);
      if (ci >= 0) badge = DIGIT_BADGES[ci];
      var rest = s.slice(1).replace(/^[\s.)、:]+/, '').trim();
      return { badge: badge, rest: rest };
    }
    var m = /^(\d{1,2})\s*[.)]\s+(.+)$/.exec(s);
    if (m) {
      var n = parseInt(m[1], 10);
      if (n >= 1 && n <= 20) return { badge: badgeFromNumber(n), rest: m[2].trim() };
    }
    return null;
  }

  function isHeadingLike(line) {
    var s = String(line || '').trim();
    if (!s) return false;
    if (s.length > 30) return false;
    if (/[.!?。！？]$/.test(s)) return false;
    return true;
  }
  function endsSentence(line) {
    return /[.!?。！？]$/.test(String(line || '').trim());
  }

  /* 붙여넣은 대본을 구간으로 나눈다.
     1) ➊~➓ / ①~⑩ / 1.~9. 번호 줄이 있으면 그 줄을 구간 시작으로
     2) 없으면 빈 줄 기준 블록으로, 블록 첫 줄이 짧은 제목이면 제목으로 */
  function splitScriptText(text) {
    var lines = String(text || '').replace(/\r\n?/g, '\n').split('\n').map(function (l) {
      return l.replace(/^\s+|\s+$/g, '');
    });
    var hasMarker = lines.some(function (l) { return !!parseMarkerLine(l); });
    var opening = '';
    var sections = [];

    if (hasMarker) {
      var pre = [];
      var cur = null;
      for (var i = 0; i < lines.length; i++) {
        var l = lines[i];
        if (!l) continue;
        var mk = parseMarkerLine(l);
        if (mk) {
          cur = { badge: mk.badge, heading: mk.rest, paragraphs: [] };
          if (!cur.heading) {
            var j = i + 1;
            while (j < lines.length && !lines[j]) j++;
            if (j < lines.length && !parseMarkerLine(lines[j]) && isHeadingLike(lines[j])) {
              /* 바로 다음에 이어지는 본문이 더 있을 때만 제목으로 본다 */
              var j2 = j + 1;
              while (j2 < lines.length && !lines[j2]) j2++;
              if (j2 < lines.length && !parseMarkerLine(lines[j2])) {
                cur.heading = lines[j];
                i = j;
              }
            }
          }
          sections.push(cur);
        } else if (cur) {
          cur.paragraphs.push(l);
        } else {
          pre.push(l);
        }
      }
      if (pre.length) {
        if (pre.length === 1 || (pre[0].length <= 60 && !endsSentence(pre[0]) && pre[0].length <= 40)) {
          opening = pre[0];
          if (pre.length > 1) sections.unshift({ badge: '', heading: '', paragraphs: pre.slice(1) });
        } else if (pre[0].length <= 60) {
          opening = pre[0];
          sections.unshift({ badge: '', heading: '', paragraphs: pre.slice(1) });
        } else {
          sections.unshift({ badge: '', heading: '여는 말', paragraphs: pre.slice() });
        }
      }
    } else {
      var blocks = [];
      var block = [];
      for (var k = 0; k < lines.length; k++) {
        if (lines[k]) block.push(lines[k]);
        else if (block.length) { blocks.push(block); block = []; }
      }
      if (block.length) blocks.push(block);

      if (blocks.length === 1) {
        sections.push({ badge: '', heading: '', paragraphs: blocks[0].slice() });
      } else if (blocks.length > 1) {
        var b0 = blocks[0];
        if (b0.length === 1 && b0[0].length <= 60) {
          opening = b0[0];
          blocks = blocks.slice(1);
        } else if (b0.length <= 2 && b0.join(' ').length <= 60 && !endsSentence(b0[b0.length - 1])) {
          opening = b0.join(' ');
          blocks = blocks.slice(1);
        }
        blocks.forEach(function (blk, idx) {
          var badge = badgeFromNumber(idx + 1);
          if (blk.length >= 2 && isHeadingLike(blk[0])) {
            sections.push({ badge: badge, heading: blk[0], paragraphs: blk.slice(1) });
          } else {
            sections.push({ badge: badge, heading: '', paragraphs: blk.slice() });
          }
        });
      }
    }

    sections = sections.filter(function (s) {
      return s.heading || s.paragraphs.length;
    }).map(function (s, idx) {
      return { key: 'c' + idx, badge: s.badge || '', heading: s.heading || '', paragraphs: s.paragraphs || [] };
    });
    return { opening: opening, sections: sections };
  }

  function openNewScriptPanel() {
    var panel = $('newScriptPanel');
    if (!panel) return;
    panel.hidden = false;
    var btn = $('newScriptBtn');
    if (btn) btn.setAttribute('aria-expanded', 'true');
    try { panel.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) {}
    var t = $('nsTitle');
    if (t) setTimeout(function () { try { t.focus({ preventScroll: true }); } catch (e) {} }, 80);
  }

  function closeNewScriptPanel(reset) {
    var panel = $('newScriptPanel');
    if (!panel) return;
    panel.hidden = true;
    var btn = $('newScriptBtn');
    if (btn) btn.setAttribute('aria-expanded', 'false');
    var err = $('nsError');
    if (err) err.hidden = true;
    if (reset) {
      if ($('nsTitle')) $('nsTitle').value = '';
      if ($('nsDate')) $('nsDate').value = '';
      if ($('nsBody')) $('nsBody').value = '';
    }
  }

  function showNewScriptError(msg) {
    var err = $('nsError');
    if (!err) return;
    err.textContent = msg;
    err.hidden = false;
  }

  function saveNewScript() {
    var titleEl = $('nsTitle');
    var dateEl = $('nsDate');
    var bodyEl = $('nsBody');
    var body = bodyEl ? bodyEl.value : '';
    if (!body.trim()) {
      showNewScriptError('대본 본문을 붙여넣어 주세요.');
      if (bodyEl) { try { bodyEl.focus(); } catch (e) {} }
      return;
    }
    var date = dateEl ? dateEl.value : '';
    var title = titleEl ? titleEl.value.trim() : '';
    var parsed = splitScriptText(body);
    if (!parsed.sections.length) {
      showNewScriptError('구간을 나누지 못했습니다. 대본 내용을 확인해 주세요.');
      return;
    }
    if (!title) {
      title = titleFromDate(date) || (parsed.opening ? parsed.opening.slice(0, 30) : '') || (parsed.sections[0].paragraphs[0] || '').slice(0, 30) || '내 대본';
    }
    var sample = {
      id: 'custom-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 46656).toString(36),
      custom: true,
      title: title,
      short: title,
      date: date,
      opening: parsed.opening || '',
      versions: [],
      sections: parsed.sections,
      createdAt: new Date().toISOString()
    };
    state.customSamples.push(sample);
    if (!saveCustomSamples()) { state.customSamples.pop(); return; }
    state.editing = false;
    state.draft = null;
    state.dirty = false;
    renderTabs();
    var idx = findSampleIndexById(sample.id);
    selectSample(idx >= 0 ? idx : allSamples().length - 1);
    closeNewScriptPanel(true);
    toast('새 대본을 저장했습니다 · ' + parsed.sections.length + '개 구간으로 나누었습니다');
    var sec = $('playerSec') || $('scriptSec');
    if (sec) { try { sec.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) {} }
  }

  function deleteCustomSample() {
    var sample = currentSample();
    if (!sample || !sample.custom) return;
    if (!window.confirm('이 대본을 삭제할까요?\n\n"' + sample.title + '"\n\n삭제한 대본은 되돌릴 수 없습니다.')) return;
    var idx = -1;
    for (var i = 0; i < state.customSamples.length; i++) {
      if (state.customSamples[i].id === sample.id) { idx = i; break; }
    }
    if (idx >= 0) state.customSamples.splice(idx, 1);
    if (state.overrides[sample.id]) { delete state.overrides[sample.id]; saveOverrides(); }
    saveCustomSamples();
    state.editing = false;
    state.draft = null;
    state.dirty = false;
    renderTabs();
    selectSample(Math.min(state.sampleIndex, allSamples().length - 1));
    toast('대본을 삭제했습니다');
  }

  /* ── 전체 복사 · 인쇄 ─────────────────────────────────── */
  function scriptPlainText(eff) {
    if (!eff) return '';
    var blocks = [];
    if (eff.opening) blocks.push(eff.opening);
    (eff.sections || []).forEach(function (sec) {
      blocks.push((sec.paragraphs || []).join('\n'));
    });
    return blocks.filter(function (b) { return b && b.trim(); }).join('\n\n');
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext !== false) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, text.length);
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
    if (!ok) throw new Error('copy failed');
  }

  function copyAllScript() {
    var sample = currentSample();
    if (!sample) return;
    var text = scriptPlainText(effectiveOf(sample));
    if (!text) { toast('복사할 대본이 없습니다.'); return; }
    copyText(text).then(function () {
      toast('번호를 뺀 대본을 복사했습니다 (' + text.length.toLocaleString() + '자)');
    }).catch(function () {
      toast('복사가 되지 않았습니다. 대본을 길게 눌러 복사해 주세요.');
    });
  }

  /* ── 수정본 공유 링크 (#edit=압축토큰) ─────────────────── */
  function b64urlEncode(bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64urlDecode(str) {
    str = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
    while (str.length % 4) str += '=';
    var bin = atob(str);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function streamBytes(bytes, kind) {
    return new Promise(function (resolve, reject) {
      var CS = kind === 'deflate' ? window.CompressionStream : window.DecompressionStream;
      if (typeof CS === 'undefined') { reject(new Error('compression-unsupported')); return; }
      var stream;
      try {
        stream = new Blob([bytes]).stream().pipeThrough(new CS('deflate-raw'));
      } catch (e) { reject(e); return; }
      new Response(stream).arrayBuffer().then(function (ab) { resolve(new Uint8Array(ab)); }, reject);
    });
  }
  function encodeSharePayload(sample, ov) {
    var payload = {
      v: 1,
      id: sample.id,
      c: sample.custom ? 1 : 0,
      t: sample.title || '',
      d: sample.date || '',
      o: ov.opening || '',
      s: (ov.sections || []).map(function (sec) { return [sec.badge || '', sec.heading || '', sec.paragraphs || []]; })
    };
    var bytes = new TextEncoder().encode(JSON.stringify(payload));
    return streamBytes(bytes, 'deflate').then(function (comp) {
      return 'z.' + b64urlEncode(comp);
    }).catch(function () {
      return 'p.' + b64urlEncode(bytes);
    });
  }
  function decodeSharePayload(token) {
    var m = /^(z|p)\.([A-Za-z0-9_-]+)$/.exec(String(token || ''));
    if (!m) return Promise.reject(new Error('bad-token'));
    var mode = m[1], bytes;
    try { bytes = b64urlDecode(m[2]); } catch (e) { return Promise.reject(e); }
    var p = mode === 'z' ? streamBytes(bytes, 'inflate') : Promise.resolve(bytes);
    return p.then(function (raw) {
      if (raw.length > 200000) throw new Error('too-large');
      var obj = JSON.parse(new TextDecoder().decode(raw));
      if (!obj || obj.v !== 1 || typeof obj.id !== 'string' || !Array.isArray(obj.s)) throw new Error('bad-payload');
      var sections = obj.s.filter(Array.isArray).map(function (row, i) {
        return {
          key: 'shared' + i,
          badge: typeof row[0] === 'string' ? row[0] : '',
          heading: typeof row[1] === 'string' ? row[1] : '',
          paragraphs: Array.isArray(row[2]) ? row[2].filter(function (x) { return typeof x === 'string'; }) : []
        };
      });
      return {
        id: obj.id,
        custom: !!obj.c,
        title: typeof obj.t === 'string' ? obj.t : '',
        date: typeof obj.d === 'string' ? obj.d : '',
        opening: typeof obj.o === 'string' ? obj.o : '',
        sections: sections
      };
    });
  }
  function clearShareHash() {
    try { window.history.replaceState(null, '', window.location.pathname + window.location.search); } catch (e) {}
  }
  function consumeShareHash() {
    var h = window.location.hash || '';
    var m = /^#edit=([A-Za-z0-9_.-]+)$/.exec(h);
    if (!m) return Promise.resolve(false);
    return decodeSharePayload(m[1]).then(function (payload) {
      var idx = findSampleIndexById(payload.id);
      if (idx >= 0) {
        state.overrides[payload.id] = { opening: payload.opening, sections: payload.sections };
        saveOverrides();
        state.sharedIndex = idx;
        state.sharedCreated = false;
      } else {
        var cs = {
          id: 'shared-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 46656).toString(36),
          custom: true,
          title: payload.title || '공유받은 대본',
          short: payload.title || '공유받은 대본',
          date: payload.date || '',
          opening: payload.opening,
          versions: [],
          sections: cloneSections(payload.sections),
          createdAt: new Date().toISOString()
        };
        state.customSamples.push(cs);
        saveCustomSamples();
        state.sharedIndex = findSampleIndexById(cs.id);
        state.sharedCreated = true;
      }
      clearShareHash();
      return true;
    }).catch(function () {
      clearShareHash();
      toast('공유 링크를 읽지 못했습니다. 링크가 잘리지 않았는지 확인해 주세요.');
      return false;
    });
  }

  function shareEditedScript() {
    var sample = currentSample();
    if (!sample) return;
    var ov = hasOverride(sample) ? state.overrides[sample.id] : effectiveOf(sample);
    if (!ov) return;
    var base = window.location.href.split('#')[0];
    encodeSharePayload(sample, ov).then(function (token) {
      var link = base + '#edit=' + token;
      if (link.length > SHARE_MAX_LEN) {
        toast('공유 링크가 너무 깁니다(' + link.length.toLocaleString() + '자). 대신 ‘번호 빼고 전체 복사’로 대본을 복사해 보내 주세요.');
        return;
      }
      copyText(link).then(function () {
        toast('수정본 공유 링크를 복사했습니다 (' + link.length.toLocaleString() + '자) · 카톡에 붙여넣어 보내 보세요');
      }).catch(function () {
        toast('링크 복사가 되지 않았습니다. 다시 눌러 주세요.');
      });
    }).catch(function () {
      toast('공유 링크를 만들지 못했습니다.');
    });
  }

  /* ── 버튼 연결 ────────────────────────────────────────── */
  function bind(id, fn) {
    var el = $(id);
    if (el) el.addEventListener('click', fn);
  }

  function setupScriptActions() {
    bind('copyAllBtn', copyAllScript);
    bind('printBtn', function () { window.print(); });
    bind('editToggleBtn', startEdit);
    bind('saveEditBtn', saveEdit);
    bind('cancelEditBtn', cancelEdit);
    bind('restoreBtn', restoreOriginal);
    bind('addSectionBtn', addSection);
    bind('deleteSampleBtn', deleteCustomSample);
    bind('shareLinkBtn', shareEditedScript);
    bind('newScriptBtn', openNewScriptPanel);
    bind('newScriptClose', function () { closeNewScriptPanel(true); });
    bind('nsCancelBtn', function () { closeNewScriptPanel(true); });
    bind('nsSaveBtn', saveNewScript);
    var grid = $('playerGrid');
    if (grid) {
      grid.addEventListener('click', function (e) {
        if (e.target.closest('#noAudioCopyBtn')) copyAllScript();
      });
    }
  }

  /* ── 지난 파일 (아카이브) ─────────────────────────────── */
  function fmtDateDot(iso) {
    return String(iso || '').replace(/-/g, '.');
  }
  function escapeRegExp(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  function hl(text, terms) {
    var s = String(text == null ? '' : text);
    if (!terms || !terms.length) return esc(s);
    var re = new RegExp('(' + terms.map(escapeRegExp).join('|') + ')', 'gi');
    var out = '', last = 0, m;
    while ((m = re.exec(s)) !== null) {
      if (m.index === re.lastIndex) re.lastIndex++;
      out += esc(s.slice(last, m.index)) + '<mark>' + esc(m[0]) + '</mark>';
      last = m.index + m[0].length;
    }
    out += esc(s.slice(last));
    return out;
  }

  function switchView(name) {
    var archive = name === 'archive';
    state.view = archive ? 'archive' : 'sample';
    var vs = $('viewSample'), va = $('viewArchive');
    if (vs) vs.hidden = archive;
    if (va) va.hidden = !archive;
    ['tabSample', 'tabArchive'].forEach(function (id) {
      var b = $(id);
      if (!b) return;
      var on = (id === 'tabArchive') === archive;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.setAttribute('tabindex', on ? '0' : '-1');
    });
    if (archive) {
      ensureArchive();
      try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
    }
  }

  function setupMainTabs() {
    var tabs = $('mainTabs');
    if (!tabs) return;
    tabs.addEventListener('click', function (e) {
      var b = e.target.closest('[data-view]');
      if (!b) return;
      var v = b.getAttribute('data-view');
      if ((v === 'archive') === (state.view === 'archive')) return;
      switchView(v);
    });
    tabs.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      var btns = tabs.querySelectorAll('[data-view]');
      if (btns.length < 2) return;
      e.preventDefault();
      var cur = state.view === 'archive' ? 1 : 0;
      var nxt = (cur + (e.key === 'ArrowRight' ? 1 : btns.length - 1)) % btns.length;
      btns[nxt].focus();
      switchView(btns[nxt].getAttribute('data-view'));
    });
  }

  function archiveEntryText(e) {
    var parts = [e.title || '', e.opening || '', e.subject || '', e.note || '', (e.tags || []).join(' ')];
    (e.sections || []).forEach(function (s) {
      parts.push(s.heading || '');
      (s.paragraphs || []).forEach(function (p) { parts.push(p); });
    });
    return parts.join('\n');
  }

  function ensureArchive() {
    if (state.archive || state.archLoading) return;
    state.archLoading = true;
    var st = $('archLoading');
    if (st) { st.hidden = false; st.classList.remove('is-error'); st.textContent = '지난 파일을 불러오는 중…'; }
    fetch(ARCHIVE_URL, { cache: 'no-store' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (d) {
        if (!d || !Array.isArray(d.entries) || !d.entries.length) throw new Error('지난 파일 없음');
        state.archive = d;
        state.archLoading = false;
        state.archMeta = {};
        d.entries.forEach(function (e) {
          state.archMeta[e.id] = {
            blob: archiveEntryText(e).toLowerCase(),
            year: String(e.date || e.emailDate || '').slice(0, 4)
          };
        });
        if (st) st.hidden = true;
        renderArchiveIntro();
        renderArchiveFilters();
        renderArchiveList();
      })
      .catch(function (err) {
        state.archLoading = false;
        if (st) {
          st.hidden = false;
          st.classList.add('is-error');
          st.textContent = '지난 파일을 불러오지 못했습니다. (' + (err && err.message ? err.message : '오류') + ') 새로고침해 주세요.';
        }
      });
  }

  function renderArchiveIntro() {
    var d = state.archive;
    if (!d) return;
    var total = d.count || d.entries.length;
    if ($('archTotal')) $('archTotal').textContent = total.toLocaleString();
    if ($('archiveTabCount')) $('archiveTabCount').textContent = total.toLocaleString();
    var r = d.range || {};
    var desc = '교회 이메일함에 받은 CPC 영상광고 메일 ' + (d.emailCount || '') + '통(' +
      fmtRange(r.emailFrom, r.emailTo) + ')에서 정리한 지난 대본 ' + total.toLocaleString() + '편입니다.';
    if (r.serviceFrom && r.serviceTo) desc += ' 주일 기준 ' + fmtRange(r.serviceFrom, r.serviceTo) + ' · 길게 눌러 펼친 뒤 ‘번호 빼고 전체 복사’ 또는 ‘새 대본으로 불러오기’를 쓰세요.';
    if ($('archIntroDesc')) $('archIntroDesc').textContent = desc;
    var p = $('archPrivacy');
    if (p) {
      if (d.maskedContacts > 0) {
        p.hidden = false;
        p.textContent = '⚠ 개인 연락처 ' + d.maskedContacts + '건(아카데미 광고의 전화번호)은 공개 저장소 보호를 위해 [연락처 비공개]로 가렸습니다.';
      } else {
        p.hidden = true;
      }
    }
  }
  function fmtRange(a, b) {
    function f(x) {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(x || ''));
      return m ? m[1] + '. ' + parseInt(m[2], 10) + '. ' + parseInt(m[3], 10) + '.' : String(x || '');
    }
    return f(a) + ' ~ ' + f(b);
  }

  function renderArchiveFilters() {
    var d = state.archive;
    if (!d) return;
    var ybox = $('archYears'), tbox = $('archTags');
    if (ybox) {
      var yc = {};
      d.entries.forEach(function (e) {
        var y = state.archMeta[e.id].year;
        yc[y] = (yc[y] || 0) + 1;
      });
      var ys = Object.keys(yc).sort().reverse();
      var yh = '<button type="button" class="arch-chip' + (state.archYear === 'all' ? ' is-on' : '') + '" data-year="all" aria-pressed="' + (state.archYear === 'all') + '">전체 <em>' + d.entries.length + '</em></button>';
      ys.forEach(function (y) {
        var on = state.archYear === y;
        yh += '<button type="button" class="arch-chip' + (on ? ' is-on' : '') + '" data-year="' + esc(y) + '" aria-pressed="' + on + '">' + esc(y) + ' <em>' + yc[y] + '</em></button>';
      });
      ybox.innerHTML = yh;
    }
    if (tbox) {
      var tc = {};
      d.entries.forEach(function (e) { (e.tags || []).forEach(function (t) { tc[t] = (tc[t] || 0) + 1; }); });
      tbox.innerHTML = (d.tagChips || []).map(function (t) {
        var on = state.archTag === t;
        return '<button type="button" class="arch-chip arch-chip-tag' + (on ? ' is-on' : '') + '" data-tag="' + esc(t) + '" aria-pressed="' + on + '">' + esc(t) + ' <em>' + (tc[t] || 0) + '</em></button>';
      }).join('');
    }
  }

  function archiveTerms() {
    return state.archQuery.trim().toLowerCase().split(/\s+/).filter(function (x) { return x.length > 0; });
  }
  function archiveFiltered() {
    var d = state.archive;
    var terms = archiveTerms();
    return d.entries.filter(function (e) {
      var m = state.archMeta[e.id];
      if (!m) return false;
      if (state.archYear !== 'all' && m.year !== state.archYear) return false;
      if (state.archTag && (e.tags || []).indexOf(state.archTag) < 0) return false;
      for (var i = 0; i < terms.length; i++) {
        if (m.blob.indexOf(terms[i]) < 0) return false;
      }
      return true;
    });
  }

  function archiveEntryById(id) {
    if (!state.archive) return null;
    var list = state.archive.entries;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function archiveSummary(e) {
    var heads = [];
    (e.sections || []).forEach(function (s) {
      if (s.key === 'greeting' || s.key === 'closing') return;
      if (s.heading) heads.push(s.heading);
    });
    if (!heads.length) {
      (e.sections || []).forEach(function (s) {
        if (s.key === 'greeting' || s.key === 'closing') return;
        var p = (s.paragraphs && s.paragraphs[0]) || '';
        if (p) heads.push(p.length > 34 ? p.slice(0, 34) + '…' : p);
      });
    }
    return heads.slice(0, 3).join(' · ');
  }

  function archBodyHtml(e, terms) {
    var h = '<div class="arch-opening"><span>여는 말</span>' + hl(e.opening || e.title || '', terms) + '</div>';
    if (e.note) h += '<p class="arch-note"><b>참고</b> ' + hl(e.note, terms) + '</p>';
    h += '<div class="arch-sections">';
    (e.sections || []).forEach(function (s, si) {
      var numbered = !!(s.badge && String(s.badge).trim());
      h += '<article class="arch-sec' + (numbered ? ' is-numbered' : '') + '">' +
        '<div class="arch-sec-head">' +
          (numbered ? '<span class="arch-badge" aria-hidden="true">' + esc(s.badge) + '</span>' : '') +
          (s.heading ? '<h4>' + hl(s.heading, terms) + '</h4>' : '') +
          '<button type="button" class="arch-sec-copy" data-arch-copy="' + esc(e.id) + '" data-sec="' + si + '" aria-label="이 구간 복사">구간 복사</button>' +
        '</div>' +
        '<div class="arch-sec-body">' + (s.paragraphs || []).map(function (p) { return '<p>' + hl(p, terms) + '</p>'; }).join('') + '</div>' +
      '</article>';
    });
    h += '</div>';
    h += '<div class="arch-actions">' +
      '<button type="button" class="btn btn-gold btn-sm arch-act-copy" data-arch-copyall="' + esc(e.id) + '">번호 빼고 전체 복사</button>' +
      '<button type="button" class="btn btn-navy btn-sm arch-act-load" data-arch-load="' + esc(e.id) + '">새 대본으로 불러오기</button>' +
    '</div>';
    return h;
  }

  function archCardHtml(e, terms) {
    var open = !!state.archOpen[e.id];
    var special = e.kind === 'special';
    var nSec = 0;
    (e.sections || []).forEach(function (s) { if (s.key !== 'greeting' && s.key !== 'closing') nSec++; });
    var tagsHtml = (e.tags || []).slice(0, 5).map(function (t) { return '<span class="arch-tag">' + hl(t, terms) + '</span>'; }).join('');
    var dateHtml = special
      ? '<span class="arch-day">특별 광고</span><span class="arch-y">' + esc(fmtDateDot(e.date)) + '</span>'
      : '<span class="arch-day">' + esc(fmtDateDot(e.date)) + '</span><span class="arch-y">주일</span>';
    return '<article class="arch-card' + (open ? ' is-open' : '') + (special ? ' is-special' : '') + '" data-id="' + esc(e.id) + '">' +
      '<button type="button" class="arch-card-head" data-arch-toggle="' + esc(e.id) + '" aria-expanded="' + (open ? 'true' : 'false') + '" aria-controls="arch-body-' + esc(e.id) + '">' +
        '<span class="arch-date">' + dateHtml + '</span>' +
        '<span class="arch-main">' +
          '<span class="arch-title">' + hl(e.title, terms) + '</span>' +
          '<span class="arch-sub">' + hl(archiveSummary(e), terms) + '</span>' +
          '<span class="arch-meta">' + tagsHtml + '<span class="arch-n">' + nSec + '개 구간</span></span>' +
        '</span>' +
        '<span class="arch-chev" aria-hidden="true">▾</span>' +
      '</button>' +
      (open ? '<div class="arch-body" id="arch-body-' + esc(e.id) + '">' + archBodyHtml(e, terms) + '</div>' : '') +
    '</article>';
  }

  function renderArchiveList() {
    var d = state.archive;
    if (!d) return;
    var terms = archiveTerms();
    var list = archiveFiltered();
    var box = $('archList');
    if (box) box.innerHTML = list.map(function (e) { return archCardHtml(e, terms); }).join('');
    var empty = $('archEmpty');
    if (empty) empty.hidden = list.length > 0;
    var res = $('archResult');
    if (res) {
      var bits = [];
      if (state.archYear !== 'all') bits.push(state.archYear + '년');
      if (state.archTag) bits.push('#' + state.archTag);
      if (state.archQuery.trim()) bits.push('“' + state.archQuery.trim() + '”');
      var head = bits.length ? bits.join(' · ') + ' → ' : '';
      res.textContent = head + list.length.toLocaleString() + '건 / 전체 ' + d.entries.length.toLocaleString() + '건';
      res.classList.toggle('is-active', bits.length > 0);
      var r2 = $('archReset2');
      if (r2) r2.hidden = bits.length === 0;
    }
  }

  function archiveEntryPlainText(e) {
    var blocks = [];
    if (e.opening) blocks.push(e.opening);
    (e.sections || []).forEach(function (s) {
      blocks.push((s.paragraphs || []).join('\n'));
    });
    return blocks.filter(function (b) { return b && b.trim(); }).join('\n\n');
  }

  function archiveBodyForNewScript(e) {
    var lines = [e.opening || e.title || ''].filter(function (x) { return !!x; });
    (e.sections || []).forEach(function (s) {
      var numbered = !!(s.badge && String(s.badge).trim());
      lines.push('');
      if (numbered) {
        lines.push(String(s.badge) + (s.heading ? ' ' + s.heading : ''));
      } else {
        lines.push('▸ ' + (s.heading || '구간'));
      }
      (s.paragraphs || []).forEach(function (p) { lines.push(p); });
    });
    return lines.join('\n');
  }

  function toggleArchiveCard(id) {
    state.archOpen[id] = !state.archOpen[id];
    renderArchiveList();
    var head = document.querySelector('.arch-card[data-id="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"] .arch-card-head');
    if (head) { try { head.focus({ preventScroll: true }); } catch (e) {} }
  }

  function copyArchiveAll(id) {
    var e = archiveEntryById(id);
    if (!e) return;
    var text = archiveEntryPlainText(e);
    if (!text) { toast('복사할 대본이 없습니다.'); return; }
    copyText(text).then(function () {
      toast('번호를 뺀 지난 대본을 복사했습니다 (' + text.length.toLocaleString() + '자)');
    }).catch(function () {
      toast('복사가 되지 않았습니다. 대본을 길게 눌러 복사해 주세요.');
    });
  }

  function copyArchiveSection(id, idx) {
    var e = archiveEntryById(id);
    if (!e || !e.sections || !e.sections[idx]) return;
    var text = (e.sections[idx].paragraphs || []).join('\n');
    if (!text) { toast('복사할 문구가 없습니다.'); return; }
    copyText(text).then(function () {
      toast('이 구간을 복사했습니다 (' + text.length.toLocaleString() + '자)');
    }).catch(function () {
      toast('복사가 되지 않았습니다. 문구를 길게 눌러 복사해 주세요.');
    });
  }

  function loadArchiveToNewScript(id) {
    var e = archiveEntryById(id);
    if (!e) return;
    var panel = $('newScriptPanel');
    if (!panel) return;
    closeNewScriptPanel(true);
    switchView('sample');
    panel.hidden = false;
    var btn = $('newScriptBtn');
    if (btn) btn.setAttribute('aria-expanded', 'true');
    var t = $('nsTitle'), dEl = $('nsDate'), bEl = $('nsBody');
    if (t) t.value = e.title || '';
    if (dEl) dEl.value = '';
    if (bEl) bEl.value = archiveBodyForNewScript(e);
    var err = $('nsError');
    if (err) err.hidden = true;
    try { panel.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e1) {}
    setTimeout(function () {
      if (t) { try { t.focus({ preventScroll: true }); t.select(); } catch (e2) {} }
    }, 120);
    toast('지난 대본을 새 대본 입력으로 불러왔습니다 · 제목·날짜를 새 주일에 맞게 고친 뒤 저장하세요');
  }

  function resetArchiveFilters() {
    state.archQuery = '';
    state.archYear = 'all';
    state.archTag = '';
    var s = $('archSearch');
    if (s) s.value = '';
    var c = $('archClear');
    if (c) c.hidden = true;
    renderArchiveFilters();
    renderArchiveList();
  }

  function setupArchiveEvents() {
    var list = $('archList');
    if (list) {
      list.addEventListener('click', function (e) {
        var t = e.target.closest('[data-arch-toggle]');
        if (t) { toggleArchiveCard(t.getAttribute('data-arch-toggle')); return; }
        var cp = e.target.closest('[data-arch-copy]');
        if (cp) { copyArchiveSection(cp.getAttribute('data-arch-copy'), Number(cp.getAttribute('data-sec'))); return; }
        var ca = e.target.closest('[data-arch-copyall]');
        if (ca) { copyArchiveAll(ca.getAttribute('data-arch-copyall')); return; }
        var ld = e.target.closest('[data-arch-load]');
        if (ld) { loadArchiveToNewScript(ld.getAttribute('data-arch-load')); return; }
      });
    }
    var search = $('archSearch');
    var timer = null;
    if (search) {
      search.addEventListener('input', function () {
        state.archQuery = search.value || '';
        var c = $('archClear');
        if (c) c.hidden = !state.archQuery.length;
        if (timer) clearTimeout(timer);
        timer = setTimeout(renderArchiveList, 110);
      });
      search.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); if (timer) clearTimeout(timer); renderArchiveList(); }
        if (e.key === 'Escape' && search.value) { search.value = ''; state.archQuery = ''; var c = $('archClear'); if (c) c.hidden = true; renderArchiveList(); }
      });
    }
    bind('archClear', function () {
      state.archQuery = '';
      if (search) { search.value = ''; try { search.focus(); } catch (e) {} }
      var c = $('archClear'); if (c) c.hidden = true;
      renderArchiveList();
    });
    bind('archReset', resetArchiveFilters);
    bind('archReset2', resetArchiveFilters);
    var years = $('archYears');
    if (years) {
      years.addEventListener('click', function (e) {
        var b = e.target.closest('[data-year]');
        if (!b) return;
        state.archYear = b.getAttribute('data-year') || 'all';
        renderArchiveFilters();
        renderArchiveList();
      });
    }
    var tags = $('archTags');
    if (tags) {
      tags.addEventListener('click', function (e) {
        var b = e.target.closest('[data-tag]');
        if (!b) return;
        var t = b.getAttribute('data-tag') || '';
        state.archTag = (state.archTag === t) ? '' : t;
        renderArchiveFilters();
        renderArchiveList();
      });
    }
  }

  /* ── 시작 ─────────────────────────────────────────────── */
  function init() {
    state.speed = loadSpeed();
    setupPortalBack();
    loadOverrides();
    loadCustomSamples();
    setupMainTabs();
    setupTabs();
    setupScriptActions();
    setupScriptListEvents();
    setupArchiveEvents();
    loadData();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
