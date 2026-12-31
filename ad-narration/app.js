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
    archOpen: {},
    /* 수정본 다시 듣기 · 재녹음 */
    takes: {},          /* sampleId → { blob, mime, size, duration, updatedAt, url } */
    takeLoaded: {},     /* sampleId → true (IndexedDB 조회 완료) */
    memTakes: {},       /* IndexedDB를 쓸 수 없을 때의 메모리 대체 저장소 */
    awOpenForNoAudio: false,
    reqPayload: null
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
    ttsStop(true);
    cancelRecording(true);
    state.awOpenForNoAudio = false;
    homeAudioWork();
    if (state.editing) { state.editing = false; state.draft = null; state.dirty = false; }
    state.sampleIndex = idx;
    paintTabs();
    var sample = samples[idx];
    destroyPlayers();
    renderPlayers(sample);
    renderScript(sample);
    applySpeed(state.speed, true);
    resetAudioWorkUI();
    paintTake(sample.id);
    ensureTakeLoaded(sample.id);
    elEnsureLoaded(sample.id);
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
      '<div class="no-audio-actions">' +
        '<button type="button" class="btn btn-navy no-audio-work-btn" id="noAudioWorkBtn">🎧 수정본 듣기 · 재녹음</button>' +
        '<button type="button" class="btn btn-gold no-audio-copy" id="noAudioCopyBtn">번호 빼고 전체 복사</button>' +
      '</div>' +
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
      ttsStop(true);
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
    paintTtsRate();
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
  function sectionCardHtml(sec, i) {
    var numbered = !!(sec && sec.badge && String(sec.badge).trim());
    return '<article class="script-card' + (numbered ? ' is-numbered' : '') + '"' + (typeof i === 'number' ? ' data-sec="' + i + '"' : '') + '>' + sectionInnerHtml(sec) + '</article>';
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
      html += (eff.sections || []).map(function (s, i) { return sectionCardHtml(s, i); }).join('');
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
    ttsStop(true);
    cancelRecording(true);
    try { var ea0 = $('elAudio'); if (ea0 && !ea0.paused) ea0.pause(); } catch (e) {}
    clearTtsHighlight();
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
    ttsStop(true);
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
    var noVersions = !(sample && sample.versions && sample.versions.length);
    var customNoAudio = !!(sample && sample.custom) && noVersions;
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
    /* 수정본 다시 듣기 · 재녹음 패널: 수정본이 있으면 배너 안, 새 대본(오디오 없음)은 no-audio 박스에서 열기 */
    var workVisible = !editing && (ov || (customNoAudio && state.awOpenForNoAudio));
    if (!editing && ov) { state.awOpenForNoAudio = false; homeAudioWork(); }
    show('audioWork', workVisible);
    paintEditWarn(sample);
    var nb = $('noAudioWorkBtn');
    if (nb) nb.textContent = state.awOpenForNoAudio ? '🎧 패널 닫기' : '🎧 수정본 듣기 · 재녹음';
    var rb = $('restoreBtn');
    if (rb) rb.disabled = !ov && !state.dirty;
    if (workVisible) paintElForSample();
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
    var tk = state.takes[sample.id];
    if (tk) {
      if (tk.url) { try { URL.revokeObjectURL(tk.url); } catch (e) {} }
      delete state.takes[sample.id];
      delete state.takeLoaded[sample.id];
      idbDeleteTake(sample.id);
    }
    var eck = elc.clips[sample.id];
    if (eck) {
      if (eck.url) { try { URL.revokeObjectURL(eck.url); } catch (e) {} }
      delete elc.clips[sample.id];
      delete elc.loaded[sample.id];
      idbDeleteClip(sample.id);
    }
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

  /* ── 수정본 다시 듣기 · 재녹음 ──────────────────────────── */
  var TTS_DEFAULT_MSG = '버튼을 누르면 지금 저장된 수정본 대본을 읽어 드립니다.';
  var TTS_UNSUPPORTED_MSG = '이 브라우저는 음성 읽어 주기(speechSynthesis)를 지원하지 않습니다. 아래 ‘내 목소리로 재녹음’을 사용해 주세요.';
  var REQ_MAIN_LABEL = '📨 수정본 대본+링크 복사하고 요청 준비';
  var MAIL_TO = 'heaven0115@ilovecpc.com';
  var MAILTO_MAX = 8000;

  var tts = {
    supported: (typeof window.speechSynthesis !== 'undefined') && (typeof window.SpeechSynthesisUtterance !== 'undefined'),
    active: false,
    paused: false,
    gen: 0,
    items: [],
    idx: 0,
    curSec: null
  };

  var rec = {
    active: false, pending: false, stopping: false, cancelled: false, cancelSilent: false,
    recorder: null, stream: null, chunks: [], timer: null,
    startedAt: 0, sampleId: '', mime: '', reqId: 0
  };

  /* ── 내 녹음 저장 (IndexedDB · 실패 시 메모리 대체) ─────── */
  var TAKES_DB = 'adn_takes_v1';
  var TAKES_STORE = 'takes';
  var takesDbPromise = null;

  function openTakesDb() {
    if (takesDbPromise) return takesDbPromise;
    takesDbPromise = new Promise(function (resolve, reject) {
      try {
        if (!window.indexedDB) { reject(new Error('no-idb')); return; }
        var req = window.indexedDB.open(TAKES_DB, 1);
        req.onupgradeneeded = function () {
          var db = req.result;
          if (!db.objectStoreNames.contains(TAKES_STORE)) db.createObjectStore(TAKES_STORE, { keyPath: 'id' });
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error || new Error('idb-open')); };
        req.onblocked = function () { reject(new Error('idb-blocked')); };
      } catch (e) { reject(e); }
    }).catch(function () { return null; });
    return takesDbPromise;
  }
  function idbGetTake(id) {
    return openTakesDb().then(function (db) {
      if (!db) return state.memTakes[id] || null;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(TAKES_STORE, 'readonly');
          var req = tx.objectStore(TAKES_STORE).get(id);
          req.onsuccess = function () { resolve(req.result || state.memTakes[id] || null); };
          req.onerror = function () { resolve(state.memTakes[id] || null); };
        } catch (e) { resolve(state.memTakes[id] || null); }
      });
    });
  }
  function idbPutTake(record) {
    return openTakesDb().then(function (db) {
      if (!db) { state.memTakes[record.id] = record; return false; }
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(TAKES_STORE, 'readwrite');
          tx.objectStore(TAKES_STORE).put(record);
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = function () { state.memTakes[record.id] = record; resolve(false); };
          tx.onabort = function () { state.memTakes[record.id] = record; resolve(false); };
        } catch (e) { state.memTakes[record.id] = record; resolve(false); }
      });
    }).catch(function () { state.memTakes[record.id] = record; return false; });
  }
  function idbDeleteTake(id) {
    delete state.memTakes[id];
    return openTakesDb().then(function (db) {
      if (!db) return false;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(TAKES_STORE, 'readwrite');
          tx.objectStore(TAKES_STORE).delete(id);
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = function () { resolve(false); };
        } catch (e) { resolve(false); }
      });
    }).catch(function () { return false; });
  }

  function ensureTakeLoaded(id) {
    if (!id || state.takeLoaded[id]) return;
    state.takeLoaded[id] = true;
    idbGetTake(id).then(function (r) {
      if (!r || !r.blob) return;
      if (state.takes[id]) return;
      var url = URL.createObjectURL(r.blob);
      state.takes[id] = {
        blob: r.blob,
        mime: r.mime || r.blob.type || '',
        size: r.size || r.blob.size || 0,
        duration: r.duration || 0,
        updatedAt: r.updatedAt || 0,
        url: url
      };
      if (currentSample() && currentSample().id === id) { paintTake(id); updateEditUI(); }
    }).catch(function () {});
  }

  function storeTake(sampleId, take) {
    var old = state.takes[sampleId];
    if (old && old.url) { try { URL.revokeObjectURL(old.url); } catch (e) {} }
    var url = URL.createObjectURL(take.blob);
    state.takes[sampleId] = {
      blob: take.blob, mime: take.mime, size: take.size,
      duration: take.duration, updatedAt: take.updatedAt, url: url
    };
    state.takeLoaded[sampleId] = true;
    idbPutTake({ id: sampleId, blob: take.blob, mime: take.mime, size: take.size, duration: take.duration, updatedAt: take.updatedAt });
  }

  function paintTake(sampleId) {
    var sample = currentSample();
    if (!sample || sample.id !== sampleId) return;
    var take = state.takes[sampleId];
    var box = $('recTake'), audio = $('recAudio'), meta = $('recTakeMeta');
    if (!box) return;
    if (!take) {
      box.hidden = true;
      if (audio) {
        try { audio.pause(); } catch (e) {}
        audio.removeAttribute('src');
        try { audio.load(); } catch (e) {}
      }
      return;
    }
    box.hidden = false;
    if (audio && audio.getAttribute('src') !== take.url) {
      audio.src = take.url;
      try { audio.load(); } catch (e) {}
    }
    if (meta) {
      meta.textContent = (take.duration ? fmtTime(take.duration) + ' · ' : '') +
        (take.size ? fmtSize(take.size) + ' · ' : '') + '이 기기에 저장됨';
    }
  }

  function paintEditWarn(sample) {
    var warn = $('editWarn');
    if (!warn) return;
    var hasTake = !!(sample && state.takes[sample.id]);
    var hasElClip = !!(sample && elc.clips[sample.id]);
    warn.textContent = hasTake
      ? '※ 수정본 대본 · 내 재녹음 오디오가 저장되어 있습니다.'
      : (hasElClip
        ? '※ 수정본 대본 · ElevenLabs로 새로 만든 오디오가 저장되어 있습니다.'
        : '※ 대본이 수정되었습니다. 오디오 샘플은 기존 녹음본입니다. 아래에서 수정본을 바로 듣거나 재녹음할 수 있어요.');
  }

  function homeAudioWork() {
    var work = $('audioWork'), note = $('editNote');
    if (!work || !note) return;
    if (work.parentNode !== note) note.appendChild(work);
  }
  function mountAudioWorkInNoAudio() {
    var work = $('audioWork');
    var host = document.querySelector('#playerGrid .no-audio');
    if (!work || !host) return false;
    host.appendChild(work);
    return true;
  }
  function onNoAudioWorkBtn() {
    var sample = currentSample();
    if (!sample) return;
    if (hasOverride(sample)) {
      var work = $('audioWork');
      if (work) { try { work.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {} }
      return;
    }
    state.awOpenForNoAudio = !state.awOpenForNoAudio;
    if (state.awOpenForNoAudio) {
      if (!mountAudioWorkInNoAudio()) { state.awOpenForNoAudio = false; return; }
    } else {
      ttsStop(true);
      cancelRecording(true);
      homeAudioWork();
    }
    updateEditUI();
    if (state.awOpenForNoAudio) {
      var w = $('audioWork');
      if (w) setTimeout(function () { try { w.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) {} }, 60);
    }
  }

  /* ── 0. ElevenLabs (Jiyoung) 바로 생성 · 듣기 ──────────────
     수정본 대본을 Supabase Edge Function(ad-narration-tts)에 보내
     ElevenLabs ‘Jiyoung - Warm and Clear’ MP3를 받아 이 기기에 저장한다.
     ElevenLabs 키는 서버(Edge Function Secret)에만 있고 여기에는 없다. */
  var EL_URL = 'https://ucjatlhehtxsynvjvrwb.supabase.co/functions/v1/ad-narration-tts';
  var EL_KEY = 'sb_publishable_Mbq-EqecF3uvYA3XBj8JHw_SpRd4gpD';
  var EL_PASS_KEY = 'adn_tts_pass_v1';
  var EL_GEN_LABEL = '✨ ElevenLabs로 생성해서 듣기';
  var EL_REGEN_LABEL = '🔄 다시 생성';
  var EL_TIMEOUT_MS = 180000;
  var EL_MAX_CHARS = 4000;
  var EL_DB = 'adn_el_v1';
  var EL_STORE = 'clips';
  var elDbPromise = null;
  var elc = { busy: false, gen: 0, timer: null, startedAt: 0, clips: {}, mem: {}, loaded: {} };

  function openElDb() {
    if (elDbPromise) return elDbPromise;
    elDbPromise = new Promise(function (resolve, reject) {
      try {
        if (!window.indexedDB) { reject(new Error('no-idb')); return; }
        var req = window.indexedDB.open(EL_DB, 1);
        req.onupgradeneeded = function () {
          var db = req.result;
          if (!db.objectStoreNames.contains(EL_STORE)) db.createObjectStore(EL_STORE, { keyPath: 'id' });
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error || new Error('idb-open')); };
        req.onblocked = function () { reject(new Error('idb-blocked')); };
      } catch (e) { reject(e); }
    }).catch(function () { return null; });
    return elDbPromise;
  }
  function idbGetClip(id) {
    return openElDb().then(function (db) {
      if (!db) return elc.mem[id] || null;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(EL_STORE, 'readonly');
          var req = tx.objectStore(EL_STORE).get(id);
          req.onsuccess = function () { resolve(req.result || elc.mem[id] || null); };
          req.onerror = function () { resolve(elc.mem[id] || null); };
        } catch (e) { resolve(elc.mem[id] || null); }
      });
    });
  }
  function idbPutClip(record) {
    return openElDb().then(function (db) {
      if (!db) { elc.mem[record.id] = record; return false; }
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(EL_STORE, 'readwrite');
          tx.objectStore(EL_STORE).put(record);
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = function () { elc.mem[record.id] = record; resolve(false); };
          tx.onabort = function () { elc.mem[record.id] = record; resolve(false); };
        } catch (e) { elc.mem[record.id] = record; resolve(false); }
      });
    }).catch(function () { elc.mem[record.id] = record; return false; });
  }
  function idbDeleteClip(id) {
    delete elc.mem[id];
    return openElDb().then(function (db) {
      if (!db) return false;
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction(EL_STORE, 'readwrite');
          tx.objectStore(EL_STORE).delete(id);
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = function () { resolve(false); };
        } catch (e) { resolve(false); }
      });
    }).catch(function () { return false; });
  }

  function elTextFingerprint(t) {
    var s = String(t || ''), h = 5381, i;
    for (i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return s.length + '-' + h.toString(36);
  }
  function elCleanText(sample) {
    var eff = effectiveOf(sample);
    var text = scriptPlainText(eff);
    return String(text || '')
      .replace(/[➊➋➌➍➎➏➐➑➒➓①②③④⑤⑥⑦⑧⑨⑩▸▹•]/g, ' ')
      .replace(/[ \t\u00a0]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }
  function elGetPass() {
    try { return String(window.localStorage.getItem(EL_PASS_KEY) || '').replace(/\D/g, '').slice(0, 4); }
    catch (e) { return ''; }
  }
  function elSavePass(p) {
    try { window.localStorage.setItem(EL_PASS_KEY, String(p)); } catch (e) {}
  }
  function elClearPass() {
    try { window.localStorage.removeItem(EL_PASS_KEY); } catch (e) {}
  }
  function setElStatus(text, kind) {
    var node = $('elStatus');
    if (!node) return;
    node.textContent = text || '';
    node.classList.toggle('is-warn', kind === 'warn');
    node.classList.toggle('is-live', kind === 'live');
  }
  function elStopTimer() {
    if (elc.timer) { clearInterval(elc.timer); elc.timer = null; }
  }
  function elTwo(n) { return (n < 10 ? '0' : '') + n; }
  function elStamp(ms) {
    try {
      var d = new Date(ms);
      return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + elTwo(d.getHours()) + ':' + elTwo(d.getMinutes());
    } catch (e) { return ''; }
  }

  function elEnsureLoaded(id) {
    if (!id || elc.loaded[id]) return;
    elc.loaded[id] = true;
    idbGetClip(id).then(function (r) {
      if (!r || !r.blob) return;
      if (elc.clips[id]) return;
      var url = null;
      try { url = URL.createObjectURL(r.blob); } catch (e) { return; }
      elc.clips[id] = {
        blob: r.blob, mime: r.mime || 'audio/mpeg', size: r.size || r.blob.size || 0,
        duration: r.duration || 0, updatedAt: r.updatedAt || 0, textKey: r.textKey || '', url: url
      };
      if (currentSample() && currentSample().id === id) { paintElForSample(); updateEditUI(); }
    }).catch(function () {});
  }

  function elStoreClip(sampleId, clip) {
    var old = elc.clips[sampleId];
    if (old && old.url) { try { URL.revokeObjectURL(old.url); } catch (e) {} }
    var url = URL.createObjectURL(clip.blob);
    elc.clips[sampleId] = {
      blob: clip.blob, mime: clip.mime, size: clip.size,
      duration: clip.duration, updatedAt: clip.updatedAt, textKey: clip.textKey, url: url
    };
    elc.loaded[sampleId] = true;
    idbPutClip({ id: sampleId, blob: clip.blob, mime: clip.mime, size: clip.size, duration: clip.duration, updatedAt: clip.updatedAt, textKey: clip.textKey });
  }

  function paintElPass() {
    var input = $('elPasscode'), saved = $('elPassSaved'), change = $('elPassChange'), hint = $('elPassHint');
    var p = elGetPass();
    if (input) input.hidden = !!p;
    if (saved) saved.hidden = !p;
    if (change) change.hidden = !p;
    if (hint) hint.textContent = p ? '이 기기에 번호가 저장되어 있어 다시 넣지 않아도 됩니다.' : '처음 한 번만 4자리 번호를 넣으면 이 기기에 기억합니다.';
  }

  function paintElMeta(clip) {
    var meta = $('elMeta');
    if (!meta) return;
    if (!clip) { meta.textContent = ''; return; }
    var parts = [];
    if (clip.duration) parts.push(fmtTime(clip.duration));
    if (clip.size) parts.push(clip.size >= 1048576 ? (clip.size / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(clip.size / 1024)) + 'KB');
    if (clip.updatedAt) parts.push(elStamp(clip.updatedAt) + ' 생성');
    parts.push('이 기기에 저장됨');
    meta.textContent = parts.join(' · ');
  }

  function paintElForSample() {
    var sample = currentSample();
    var clip = sample ? elc.clips[sample.id] : null;
    var busy = !!elc.busy;
    var btn = $('elGenBtn'), res = $('elResult'), audio = $('elAudio'), stale = $('elStale');
    if (btn) {
      btn.disabled = busy;
      btn.textContent = busy
        ? ('⏳ 생성 중… ' + Math.max(0, Math.round((Date.now() - elc.startedAt) / 1000)) + '초')
        : (clip ? EL_REGEN_LABEL : EL_GEN_LABEL);
    }
    if (res) res.hidden = !clip;
    if (clip) {
      if (audio) {
        if (audio.getAttribute('src') !== clip.url) {
          audio.src = clip.url;
          try { audio.load(); } catch (e) {}
        }
      }
      paintElMeta(clip);
      if (stale) {
        var nowKey = sample ? elTextFingerprint(elCleanText(sample)) : '';
        stale.hidden = !clip.textKey || clip.textKey === nowKey;
      }
    } else {
      if (audio) {
        try { audio.pause(); } catch (e) {}
        audio.removeAttribute('src');
        try { audio.load(); } catch (e) {}
      }
      if (stale) stale.hidden = true;
      paintElMeta(null);
    }
    paintElPass();
  }

  function elStopOthers() {
    ttsStop(true);
    pausePlayersAudio();
    try { var ra = $('recAudio'); if (ra && !ra.paused) ra.pause(); } catch (e) {}
    try { var ea = $('elAudio'); if (ea && !ea.paused) ea.pause(); } catch (e) {}
  }

  function elGenerate() {
    if (elc.busy) return;
    var sample = currentSample();
    if (!sample) return;
    var text = elCleanText(sample);
    if (!text) { setElStatus('생성할 대본이 없습니다.', 'warn'); return; }
    if (text.length > EL_MAX_CHARS) {
      setElStatus('대본이 너무 깁니다 (' + text.length.toLocaleString() + '자). 한 번에 4,000자까지 만들 수 있어요.', 'warn');
      return;
    }
    var pass = elGetPass();
    var input = $('elPasscode');
    if (!pass && input) pass = String(input.value || '').replace(/\D/g, '').slice(0, 4);
    if (!/^\d{4}$/.test(pass)) {
      setElStatus('관리 번호 4자리를 먼저 입력해 주세요.', 'warn');
      if (input) { try { input.focus(); } catch (e) {} }
      return;
    }
    elStopOthers();
    elc.busy = true;
    elc.gen++;
    var gen = elc.gen;
    elc.startedAt = Date.now();
    var sampleId = sample.id;
    setElStatus('생성 중… 0초 · 일레븐랩스가 목소리를 만들고 있어요 (보통 20~60초)', 'live');
    paintElForSample();
    elStopTimer();
    elc.timer = setInterval(function () {
      if (gen !== elc.gen || !elc.busy) return;
      var s = Math.max(0, Math.round((Date.now() - elc.startedAt) / 1000));
      var b = $('elGenBtn');
      if (b) b.textContent = '⏳ 생성 중… ' + s + '초';
      setElStatus('생성 중… ' + s + '초 · 일레븐랩스가 목소리를 만들고 있어요 (보통 20~60초)', 'live');
    }, 500);

    var ac = (typeof window.AbortController === 'function') ? new window.AbortController() : null;
    var to = setTimeout(function () { if (ac) { try { ac.abort(); } catch (e) {} } }, EL_TIMEOUT_MS);
    var opts = {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'apikey': EL_KEY, 'Authorization': 'Bearer ' + EL_KEY },
      body: JSON.stringify({ text: text, passcode: pass })
    };
    if (ac) opts.signal = ac.signal;
    fetch(EL_URL, opts).then(function (res) {
      if (res.ok) {
        return res.blob().then(function (blob) { return { ok: true, status: res.status, blob: blob }; });
      }
      return res.text().then(function (t) {
        var code = '';
        try { code = (JSON.parse(t) || {}).error || ''; } catch (e) {}
        return { ok: false, status: res.status, error: code };
      });
    }).then(function (r) {
      if (gen !== elc.gen) return;
      clearTimeout(to);
      elStopTimer();
      elc.busy = false;
      if (!r.ok) {
        var msg;
        if (r.status === 401 || r.error === 'invalid_passcode') {
          msg = '관리 번호가 맞지 않습니다. 다시 입력해 주세요.';
          if (elGetPass() === pass) elClearPass();
        } else if (r.error === 'text_too_long' || r.status === 413) {
          msg = '대본이 너무 길어 한 번에 만들 수 없습니다 (4,000자 이하). 대본을 나눠 주세요.';
        } else if (r.error === 'empty_text' || r.status === 400) {
          msg = '생성할 대본이 비어 있습니다.';
        } else if (r.error === 'elevenlabs_rate_limit' || r.status === 429) {
          msg = '일레븐랩스가 잠시 붐비고 있습니다. 1~2분 뒤 다시 시도해 주세요.';
        } else if (r.error === 'elevenlabs_auth') {
          msg = '일레븐랩스 연결에 문제가 있습니다(키 확인 필요). 목사님께 알려 주세요.';
        } else if (r.status === 404) {
          msg = 'ElevenLabs 생성 기능이 아직 연결되지 않았습니다. (함수 없음)';
        } else {
          msg = '생성하지 못했습니다. (' + (r.error || ('HTTP ' + r.status)) + ') 잠시 뒤 다시 시도해 주세요.';
        }
        setElStatus(msg, 'warn');
        paintElForSample();
        return;
      }
      if (!r.blob || r.blob.size < 500) {
        setElStatus('만들어진 소리가 비어 있습니다. 다시 시도해 주세요.', 'warn');
        paintElForSample();
        return;
      }
      elSavePass(pass);
      var clip = { blob: r.blob, mime: 'audio/mpeg', size: r.blob.size, duration: 0, updatedAt: Date.now(), textKey: elTextFingerprint(text) };
      if (currentSample() && currentSample().id === sampleId) {
        elStoreClip(sampleId, clip);
        paintElForSample();
        var ea = $('elAudio');
        if (ea) {
          try {
            ea.currentTime = 0;
            var pr = ea.play();
            if (pr && typeof pr.catch === 'function') pr.catch(function () {});
          } catch (e) {}
        }
        setElStatus('✅ 생성 완료! 아래 오디오에서 바로 들어 보세요. MP3로 저장할 수도 있어요.', 'live');
        updateEditUI();
      } else {
        /* 보고 있는 샘플이 바뀐 뒤라도 이 기기에는 저장해 둔다 */
        elStoreClip(sampleId, clip);
      }
      toast('ElevenLabs 오디오를 생성했습니다');
    }).catch(function (err) {
      if (gen !== elc.gen) return;
      clearTimeout(to);
      elStopTimer();
      elc.busy = false;
      var aborted = !!(err && err.name === 'AbortError');
      setElStatus(aborted ? '시간이 오래 걸려 생성을 멈췄습니다. 다시 시도해 주세요.' : '생성하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.', 'warn');
      paintElForSample();
    });
  }

  function elSaveFile() {
    var sample = currentSample();
    var clip = sample && elc.clips[sample.id];
    if (!clip || !clip.url) { toast('저장할 오디오가 없습니다'); return; }
    var base = String((sample.title || 'CPC_나레이션')).replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, '_').slice(0, 60) || 'CPC_나레이션';
    var a = document.createElement('a');
    a.href = clip.url;
    a.download = base + '_ElevenLabs_Jiyoung.mp3';
    a.rel = 'noopener';
    document.body.appendChild(a);
    try { a.click(); } catch (e) {}
    document.body.removeChild(a);
    toast('MP3 파일을 저장했습니다 (' + a.download + ')');
  }

  function elDeleteClip() {
    var sample = currentSample();
    if (!sample) return;
    var clip = elc.clips[sample.id];
    if (!clip) return;
    if (!window.confirm('이 기기에 저장된 ElevenLabs 오디오를 삭제할까요?')) return;
    try { var ea = $('elAudio'); if (ea) ea.pause(); } catch (e) {}
    if (clip.url) { try { URL.revokeObjectURL(clip.url); } catch (e) {} }
    delete elc.clips[sample.id];
    idbDeleteClip(sample.id);
    setElStatus('오디오를 삭제했습니다.');
    paintElForSample();
    updateEditUI();
    toast('ElevenLabs 오디오를 삭제했습니다');
  }

  function elChangePass() {
    elClearPass();
    setElStatus('');
    paintElPass();
    var input = $('elPasscode');
    if (input) { input.value = ''; try { input.focus(); } catch (e) {} }
  }

  /* ── 1. 브라우저 AI 음성으로 수정본 바로 듣기 ──────────── */
  function ttsRate() {
    var r = Number(state.speed);
    if (!isFinite(r) || r <= 0) r = 1;
    return Math.min(2, Math.max(0.5, r));
  }
  function paintTtsRate() {
    var el = $('ttsRate');
    if (!el) return;
    el.textContent = '읽기 속도 ' + fmtSpeed(state.speed) + ' · 위 ‘재생 속도’에 맞춰 읽습니다';
  }
  function setTtsStatus(text, kind) {
    var el = $('ttsStatus');
    if (!el) return;
    el.textContent = text || '';
    el.classList.toggle('is-warn', kind === 'warn');
    el.classList.toggle('is-live', kind === 'live');
  }
  function paintTtsUI() {
    var play = $('ttsPlayBtn'), pause = $('ttsPauseBtn'), resume = $('ttsResumeBtn'), stop = $('ttsStopBtn');
    if (!play) return;
    var sup = tts.supported;
    play.disabled = !sup || tts.active;
    pause.disabled = !sup || !tts.active || tts.paused;
    resume.disabled = !sup || !tts.active || !tts.paused;
    stop.disabled = !sup || !tts.active;
  }
  function pickKoreanVoice() {
    try {
      var vs = window.speechSynthesis.getVoices() || [];
      var ko = [];
      for (var i = 0; i < vs.length; i++) {
        if (/^ko([-_]|$)/i.test(vs[i].lang || '')) ko.push(vs[i]);
      }
      if (!ko.length) return null;
      function score(v) {
        var s = 0;
        if (/^ko[-_]KR$/i.test(v.lang || '')) s += 4;
        if (v.localService) s += 1;
        if (v.default) s += 1;
        if (/yuna|sora|yujin|jiyoung|google|premium|enhanced|natural/i.test(v.name || '')) s += 2;
        return s;
      }
      ko.sort(function (a, b) { return score(b) - score(a); });
      return ko[0];
    } catch (e) { return null; }
  }
  function chunkSpeechText(text, max) {
    var t = String(text || '').replace(/\s+/g, ' ').trim();
    if (!t) return [];
    var rawParts = t.match(/[^.!?。！？…]+[.!?。！？…]*\s*/g) || [t];
    var chunks = [];
    var buf = '';
    function flush() { if (buf.trim()) chunks.push(buf.trim()); buf = ''; }
    rawParts.forEach(function (raw) {
      var p = raw.trim();
      if (!p) return;
      if (buf && (buf.length + p.length + 1) > max) flush();
      while (p.length > max) {
        var cut = -1;
        for (var k = max; k > Math.floor(max * 0.5); k--) {
          var ch = p.charAt(k);
          if (ch === ',' || ch === '，' || ch === ' ' || ch === '·' || ch === ':') { cut = k; break; }
        }
        if (cut < 0) cut = max;
        var head = p.slice(0, cut + 1).trim();
        if (head) chunks.push(head);
        p = p.slice(cut + 1).trim();
      }
      if (!p) return;
      if (buf && (buf.length + p.length + 1) > max) flush();
      buf = buf ? (buf + ' ' + p) : p;
    });
    flush();
    return chunks;
  }
  function ttsBuildItems(sample) {
    var eff = effectiveOf(sample);
    var items = [];
    function push(sec, text) {
      chunkSpeechText(text, 100).forEach(function (c) { items.push({ sec: sec, text: c }); });
    }
    if (eff.opening) push(-1, eff.opening);
    (eff.sections || []).forEach(function (sec, i) {
      (sec.paragraphs || []).forEach(function (p) { push(i, p); });
    });
    return items;
  }
  function clearTtsHighlight() {
    var list = $('scriptList');
    if (list) {
      Array.prototype.forEach.call(list.querySelectorAll('.is-reading'), function (el) { el.classList.remove('is-reading'); });
    }
    tts.curSec = null;
  }
  function gentleScrollTo(el) {
    if (!el) return;
    try {
      var r = el.getBoundingClientRect();
      var vh = window.innerHeight || document.documentElement.clientHeight || 0;
      if (r.top < 64 || r.bottom > vh - 16) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    } catch (e) {}
  }
  function ttsHighlightSec(sec) {
    var list = $('scriptList');
    if (!list) return;
    if (tts.curSec === sec && list.querySelector('.is-reading')) return;
    Array.prototype.forEach.call(list.querySelectorAll('.is-reading'), function (el) { el.classList.remove('is-reading'); });
    tts.curSec = sec;
    var target = null;
    if (sec < 0) target = list.querySelector('.script-opening');
    else target = list.querySelector('.script-card[data-sec="' + sec + '"]') || list.querySelectorAll('.script-card')[sec] || null;
    if (target) { target.classList.add('is-reading'); gentleScrollTo(target); }
  }
  function ttsSectionLabel(sec) {
    if (sec < 0) return '여는 말';
    var sample = currentSample();
    var eff = sample ? effectiveOf(sample) : null;
    var s = eff && eff.sections ? eff.sections[sec] : null;
    if (!s) return '';
    var badge = s.badge ? String(s.badge).trim() : '';
    return (badge ? badge + ' ' : '') + (s.heading || ('구간 ' + (sec + 1)));
  }
  function ttsFail(msg) {
    tts.gen++;
    tts.active = false;
    tts.paused = false;
    clearTtsHighlight();
    try { window.speechSynthesis.cancel(); } catch (e) {}
    setTtsStatus(msg, 'warn');
    paintTtsUI();
  }
  function ttsFinish(gen) {
    if (gen !== tts.gen) return;
    tts.gen++;
    tts.active = false;
    tts.paused = false;
    clearTtsHighlight();
    setTtsStatus('완료 · 수정본 대본을 끝까지 읽었습니다.', 'live');
    paintTtsUI();
  }
  function ttsSpeakCurrent(gen) {
    if (gen !== tts.gen || !tts.active) return;
    var item = tts.items[tts.idx];
    if (!item) { ttsFinish(gen); return; }
    ttsHighlightSec(item.sec);
    setTtsStatus('재생 중 · ' + ttsSectionLabel(item.sec) + ' (안 들리면 아이폰 무음 모드 해제 · Safari 권장)', 'live');
    var u;
    try { u = new window.SpeechSynthesisUtterance(item.text); }
    catch (e) { ttsFail('음성 읽어 주기를 시작하지 못했습니다.'); return; }
    u.lang = 'ko-KR';
    var voice = pickKoreanVoice();
    if (voice) u.voice = voice;
    u.rate = ttsRate();
    u.pitch = 1;
    u.volume = 1;
    tts.curUtterance = u;
    u.onend = function () {
      if (gen !== tts.gen) return;
      tts.idx++;
      ttsSpeakCurrent(gen);
    };
    u.onerror = function (ev) {
      if (gen !== tts.gen) return;
      var code = ev && ev.error ? String(ev.error) : '';
      if (code === 'interrupted' || code === 'canceled') return;
      if (code === 'not-allowed') { ttsFail('브라우저가 소리 재생을 막았습니다. 다시 ‘재생’을 눌러 주세요.'); return; }
      tts.idx++;
      ttsSpeakCurrent(gen);
    };
    try { window.speechSynthesis.speak(u); }
    catch (e) { ttsFail('음성 읽어 주기를 시작하지 못했습니다.'); }
  }
  function pausePlayersAudio() {
    state.players.forEach(function (p) { try { if (!p.audio.paused) p.audio.pause(); } catch (e) {} });
  }
  function ttsPlay() {
    if (!tts.supported) { setTtsStatus(TTS_UNSUPPORTED_MSG, 'warn'); return; }
    var sample = currentSample();
    if (!sample) return;
    if (tts.active) { if (tts.paused) ttsResume(); return; }
    var items = ttsBuildItems(sample);
    if (!items.length) { setTtsStatus('읽을 대본이 없습니다.', 'warn'); return; }
    pausePlayersAudio();
    var ra = $('recAudio');
    if (ra && !ra.paused) { try { ra.pause(); } catch (e) {} }
    tts.items = items;
    tts.idx = 0;
    tts.active = true;
    tts.paused = false;
    tts.curSec = null;
    tts.gen++;
    var gen = tts.gen;
    /* 아이폰 사파리는 클릭과 같은 사용자 동작 안에서 speak()를 처음 불러야 소리를 허용한다.
       이미 읽고 있던 소리가 있을 때만 cancel 뒤 잠시 뒤에 시작한다. */
    var hadSpeech = false;
    try { hadSpeech = !!(window.speechSynthesis.speaking || window.speechSynthesis.pending); } catch (e) {}
    if (hadSpeech) {
      try { window.speechSynthesis.cancel(); } catch (e) {}
      setTimeout(function () { if (gen === tts.gen) ttsSpeakCurrent(gen); }, 40);
    } else {
      ttsSpeakCurrent(gen);
    }
    paintTtsUI();
  }
  function ttsPause() {
    if (!tts.supported || !tts.active || tts.paused) return;
    try { window.speechSynthesis.pause(); } catch (e) {}
    tts.paused = true;
    setTtsStatus('일시정지 — ‘계속’을 누르면 이어서 읽습니다.', 'live');
    paintTtsUI();
  }
  function ttsResume() {
    if (!tts.supported || !tts.active || !tts.paused) return;
    try { window.speechSynthesis.resume(); } catch (e) {}
    tts.paused = false;
    var item = tts.items[tts.idx];
    setTtsStatus('재생 중 · ' + (item ? ttsSectionLabel(item.sec) : ''), 'live');
    paintTtsUI();
  }
  function ttsStop(silent) {
    if (!tts.supported) return;
    var was = tts.active;
    tts.gen++;
    tts.active = false;
    tts.paused = false;
    try { window.speechSynthesis.cancel(); } catch (e) {}
    clearTtsHighlight();
    if (!silent && was) setTtsStatus('정지됨 — ‘재생’을 누르면 처음부터 다시 읽습니다.');
    paintTtsUI();
  }

  /* ── 2. 내 목소리로 재녹음 · 듣기 (MediaRecorder) ──────── */
  function setRecStatus(text, kind) {
    var el = $('recStatus');
    if (!el) return;
    el.textContent = text || '';
    el.classList.toggle('is-warn', kind === 'warn');
    el.classList.toggle('is-live', kind === 'live');
  }
  function paintRecUI() {
    var start = $('recStartBtn'), live = $('recLive');
    if (!start || !live) return;
    var sup = !!(window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    start.hidden = !!rec.active;
    live.hidden = !rec.active;
    start.disabled = !sup || !!rec.pending;
  }
  function paintRecTimer() {
    var el = $('recTimer');
    if (!el) return;
    var s = Math.max(0, Math.floor((Date.now() - rec.startedAt) / 1000));
    var m = Math.floor(s / 60);
    var r = s % 60;
    el.textContent = (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r;
  }
  function stopRecTracks() {
    if (rec.stream) {
      try { rec.stream.getTracks().forEach(function (t) { try { t.stop(); } catch (e) {} }); } catch (e) {}
    }
    rec.stream = null;
  }
  function pickRecMime() {
    if (!window.MediaRecorder || typeof window.MediaRecorder.isTypeSupported !== 'function') return '';
    var cands = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/mp4;codecs=mp4a.40.2', 'audio/ogg;codecs=opus'];
    for (var i = 0; i < cands.length; i++) {
      try { if (window.MediaRecorder.isTypeSupported(cands[i])) return cands[i]; } catch (e) {}
    }
    return '';
  }
  function recExt(mime) {
    var m = String(mime || '').toLowerCase();
    if (m.indexOf('mp4') >= 0 || m.indexOf('m4a') >= 0 || m.indexOf('aac') >= 0) return 'm4a';
    if (m.indexOf('ogg') >= 0) return 'ogg';
    if (m.indexOf('wav') >= 0) return 'wav';
    if (m.indexOf('mpeg') >= 0) return 'mp3';
    return 'webm';
  }
  function takeFileName(sample, mime) {
    var base = String((sample && sample.title) || 'CPC_나레이션').replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, '_').slice(0, 60) || 'CPC_나레이션';
    return base + '_내녹음.' + recExt(mime);
  }
  function startRecording() {
    if (rec.active || rec.pending) return;
    var sample = currentSample();
    if (!sample) return;
    if (!window.MediaRecorder || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setRecStatus('이 브라우저는 마이크 녹음(MediaRecorder)을 지원하지 않습니다. 아이폰 사파리·크롬 최신 버전에서 사용해 주세요.', 'warn');
      return;
    }
    ttsStop(true);
    pausePlayersAudio();
    rec.pending = true;
    rec.reqId++;
    var reqId = rec.reqId;
    var sampleId = sample.id;
    setRecStatus('마이크 사용을 허용해 주세요…', 'live');
    paintRecUI();
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      if (reqId !== rec.reqId) {
        try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
        return;
      }
      var cur = currentSample();
      if (!cur || cur.id !== sampleId || state.editing) {
        try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
        rec.pending = false; paintRecUI(); setRecStatus('');
        return;
      }
      rec.pending = false;
      var mime = pickRecMime();
      var mr = null;
      try { mr = mime ? new window.MediaRecorder(stream, { mimeType: mime }) : new window.MediaRecorder(stream); }
      catch (e1) { try { mr = new window.MediaRecorder(stream); } catch (e2) { mr = null; } }
      if (!mr) {
        try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
        paintRecUI();
        setRecStatus('이 브라우저에서는 녹음을 시작할 수 없습니다. 다른 브라우저로 시도해 주세요.', 'warn');
        return;
      }
      rec.recorder = mr;
      rec.stream = stream;
      rec.chunks = [];
      rec.mime = mime || mr.mimeType || 'audio/webm';
      rec.sampleId = sampleId;
      rec.cancelled = false;
      rec.stopping = false;
      rec.active = true;
      rec.startedAt = Date.now();
      mr.ondataavailable = function (ev) { if (ev.data && ev.data.size) rec.chunks.push(ev.data); };
      mr.onerror = function () {
        rec.active = false; rec.stopping = false; rec.pending = false;
        stopRecTracks();
        if (rec.timer) { clearInterval(rec.timer); rec.timer = null; }
        paintRecUI();
        setRecStatus('녹음 중 오류가 발생했습니다. 다시 시도해 주세요.', 'warn');
      };
      mr.onstop = function () { finishRecording(); };
      try { mr.start(); } catch (e3) {
        rec.active = false; stopRecTracks(); paintRecUI();
        setRecStatus('녹음을 시작하지 못했습니다. 다시 시도해 주세요.', 'warn');
        return;
      }
      if (rec.timer) clearInterval(rec.timer);
      rec.timer = setInterval(paintRecTimer, 250);
      paintRecTimer();
      paintRecUI();
      setRecStatus('녹음 중… — 아래 ‘녹음 정지’를 누르면 저장됩니다.', 'live');
      try { var ra = $('recAudio'); if (ra && !ra.paused) ra.pause(); } catch (e) {}
    }).catch(function (err) {
      rec.pending = false;
      paintRecUI();
      var name = (err && err.name) ? String(err.name) : '';
      if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') {
        setRecStatus('마이크 권한이 거부되었습니다. 주소창의 자물쇠(또는 aA) → 마이크를 ‘허용’으로 바꾼 뒤 다시 눌러 주세요.', 'warn');
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setRecStatus('이 기기에서 마이크를 찾지 못했습니다. 마이크가 연결되어 있는지 확인해 주세요.', 'warn');
      } else if (name === 'NotReadableError') {
        setRecStatus('마이크가 다른 앱에서 사용 중입니다. 다른 앱을 닫고 다시 시도해 주세요.', 'warn');
      } else {
        setRecStatus('마이크를 시작하지 못했습니다. (' + (err && err.message ? err.message : '오류') + ')', 'warn');
      }
    });
  }
  function stopRecording() {
    if (!rec.active || !rec.recorder || rec.stopping) return;
    rec.stopping = true;
    setRecStatus('녹음을 마무리하는 중…', 'live');
    try {
      if (rec.recorder.state !== 'inactive') rec.recorder.stop();
      else finishRecording();
    } catch (e) {
      finishRecording();
    }
  }
  function cancelRecording(silent) {
    if (rec.pending) {
      rec.reqId++;
      rec.pending = false;
      paintRecUI();
      if (!silent) setRecStatus('');
    }
    if (!rec.active) return;
    if (rec.stopping) return;
    rec.cancelled = true;
    rec.cancelSilent = !!silent;
    try {
      if (rec.recorder && rec.recorder.state !== 'inactive') rec.recorder.stop();
      else finishRecording();
    } catch (e) {
      finishRecording();
    }
  }
  function finishRecording() {
    if (rec.timer) { clearInterval(rec.timer); rec.timer = null; }
    var wasCancelled = rec.cancelled;
    var cancelSilent = rec.cancelSilent;
    var sampleId = rec.sampleId;
    var chunks = rec.chunks.slice();
    var mime = rec.mime || 'audio/webm';
    var dur = Math.max(0, (Date.now() - rec.startedAt) / 1000);
    stopRecTracks();
    rec.active = false; rec.pending = false; rec.stopping = false;
    rec.cancelled = false; rec.cancelSilent = false;
    rec.recorder = null; rec.chunks = [];
    paintRecUI();
    if (wasCancelled) {
      setRecStatus(cancelSilent ? '' : '녹음을 취소했습니다.');
      return;
    }
    if (!chunks.length) {
      setRecStatus('녹음된 소리가 없습니다. 마이크에 가까이 대고 다시 시도해 주세요.', 'warn');
      return;
    }
    var blob = new Blob(chunks, { type: (mime.split(';')[0] || 'audio/webm') });
    var take = { blob: blob, mime: blob.type || mime, size: blob.size, duration: dur, updatedAt: Date.now() };
    storeTake(sampleId, take);
    setRecStatus('녹음을 저장했습니다 · 아래에서 바로 들어 보세요.', 'live');
    paintTake(sampleId);
    if (currentSample() && currentSample().id === sampleId) updateEditUI();
    toast('내 녹음을 이 기기에 저장했습니다');
  }
  function saveRecordingFile() {
    var sample = currentSample();
    var take = sample && state.takes[sample.id];
    if (!take || !take.url) { toast('저장할 녹음이 없습니다'); return; }
    var a = document.createElement('a');
    a.href = take.url;
    a.download = takeFileName(sample, take.mime);
    a.rel = 'noopener';
    document.body.appendChild(a);
    try { a.click(); } catch (e) {}
    document.body.removeChild(a);
    toast('녹음 파일을 저장했습니다 (' + a.download + ')');
  }
  function deleteRecording() {
    var sample = currentSample();
    if (!sample) return;
    var take = state.takes[sample.id];
    if (!take) return;
    if (!window.confirm('이 기기에 저장된 내 녹음 파일을 삭제할까요?')) return;
    try { var ra = $('recAudio'); if (ra) ra.pause(); } catch (e) {}
    if (take.url) { try { URL.revokeObjectURL(take.url); } catch (e) {} }
    delete state.takes[sample.id];
    idbDeleteTake(sample.id);
    paintTake(sample.id);
    updateEditUI();
    setRecStatus('녹음을 삭제했습니다.');
    toast('내 녹음 파일을 삭제했습니다');
  }

  /* ── 3. ElevenLabs 재녹음 요청 ────────────────────────── */
  function setReqStatus(text, kind) {
    var el = $('reqStatus');
    if (!el) return;
    el.textContent = text || '';
    el.classList.toggle('is-warn', kind === 'warn');
    el.classList.toggle('is-live', kind === 'live');
  }
  function composeRequestPayload(sample) {
    return new Promise(function (resolve) {
      var eff = effectiveOf(sample);
      var ov = hasOverride(sample);
      var base = window.location.href.split('#')[0];
      var linkP = ov ? encodeSharePayload(sample, eff).then(function (token) {
        var link = base + '#edit=' + token;
        return link.length <= SHARE_MAX_LEN ? link : base;
      }).catch(function () { return base; }) : Promise.resolve(base);
      linkP.then(function (url) {
        var script = scriptPlainText(eff);
        var head = ['CPC 영상광고 나레이션 재녹음 요청 (ElevenLabs)', '제목: ' + (sample.title || 'CPC 나레이션')];
        if (sample.date) head.push('날짜: ' + sample.date);
        /* 1) 공유 링크를 포함한 전문 (클립보드 복사용) */
        var lines = head.slice();
        lines.push('', '[수정본 공유 링크]', url);
        if (!ov) lines.push('(이 대본은 이 기기에만 저장된 새 대본입니다. 아래 [수정본 대본]을 그대로 사용해 주세요.)');
        lines.push('', '[수정본 대본]', script);
        var text = lines.join('\n');
        /* 2) 메일 본문용 짧은 버전 — 긴 공유 링크 대신 앱 주소만 (URL 길이 제한 대비) */
        var sLines = head.slice();
        sLines.push('', '[수정본 대본]', script, '', '[앱 주소]', base);
        sLines.push('(수정본 대본은 위 본문을 그대로 사용해 주세요.)');
        var textShort = sLines.join('\n');
        resolve({
          sampleId: sample.id,
          title: sample.title || 'CPC 나레이션',
          text: text,
          textShort: textShort,
          url: url,
          base: base,
          mailTruncated: false,
          mailShort: false
        });
      });
    });
  }
  function buildMailto(to, subject, bodies, maxUrl) {
    function mk(b) {
      return 'mailto:' + to + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(b.replace(/\n/g, '\r\n'));
    }
    for (var i = 0; i < bodies.length; i++) {
      var u = mk(bodies[i]);
      if (u.length <= maxUrl) return { href: u, truncated: false, index: i };
    }
    var body = bodies[bodies.length - 1];
    var note = '\n\n…(메일 본문 길이 제한으로 여기서 줄였습니다. 전체 대본은 앱에서 복사한 내용을 붙여넣어 주세요.)';
    var lo = 0, hi = body.length;
    while (lo < hi) {
      var mid = Math.ceil((lo + hi) / 2);
      if (mk(body.slice(0, mid) + note).length <= maxUrl) lo = mid; else hi = mid - 1;
    }
    return { href: mk(body.slice(0, lo) + note), truncated: true, index: bodies.length - 1 };
  }
  function prepareRequest() {
    var sample = currentSample();
    if (!sample) return;
    var btn = $('reqMainBtn');
    var sampleId = sample.id;
    if (btn) { btn.disabled = true; btn.textContent = '준비 중…'; }
    composeRequestPayload(sample).then(function (payload) {
      if (!currentSample() || currentSample().id !== sampleId) {
        if (btn) { btn.disabled = false; btn.textContent = REQ_MAIN_LABEL; }
        return;
      }
      state.reqPayload = payload;
      var mail = buildMailto(MAIL_TO, 'CPC 나레이션 재녹음 요청 · ' + payload.title, [payload.text, payload.textShort], MAILTO_MAX);
      payload.mailTruncated = mail.truncated;
      payload.mailShort = (mail.index === 1);
      var mailBtn = $('reqMailBtn');
      if (mailBtn) mailBtn.setAttribute('href', mail.href);
      return copyText(payload.text).then(function () { return true; }).catch(function () { return false; }).then(function (copied) {
        if (btn) { btn.disabled = false; btn.textContent = '✅ 복사됨 · 대본+링크 다시 복사'; }
        var row = $('reqActions');
        if (row) row.hidden = false;
        var cp = $('reqCopyBtn');
        if (cp) cp.textContent = '복사됨 · 다시 복사';
        setReqStatus(copied
          ? '수정본 대본과 링크를 복사했습니다 (' + payload.text.length.toLocaleString() + '자). 아래 버튼으로 메일·기기 공유로 전달하세요.'
          : '자동 복사가 되지 않았습니다. ‘다시 복사’를 누르거나 메일 버튼으로 보내 보세요.', copied ? 'live' : 'warn');
        if (copied) toast('수정본 대본+링크를 복사했습니다');
      });
    }).catch(function () {
      if (btn) { btn.disabled = false; btn.textContent = REQ_MAIN_LABEL; }
      setReqStatus('요청 내용을 만들지 못했습니다. 다시 시도해 주세요.', 'warn');
    });
  }
  function recopyRequest() {
    if (!state.reqPayload) { prepareRequest(); return; }
    copyText(state.reqPayload.text).then(function () {
      var cp = $('reqCopyBtn');
      if (cp) cp.textContent = '복사됨 · 다시 복사';
      setReqStatus('수정본 대본과 링크를 다시 복사했습니다 (' + state.reqPayload.text.length.toLocaleString() + '자).', 'live');
      toast('다시 복사했습니다');
    }).catch(function () {
      setReqStatus('복사가 되지 않았습니다. 대본을 길게 눌러 직접 복사해 주세요.', 'warn');
    });
  }
  function shareRequest() {
    if (!state.reqPayload) return;
    if (typeof navigator.share !== 'function') {
      toast('이 브라우저는 기기 공유를 지원하지 않습니다. 복사한 내용을 붙여넣어 보내 주세요.');
      return;
    }
    var data = { title: 'CPC 나레이션 재녹음 요청 · ' + state.reqPayload.title, text: state.reqPayload.text };
    try {
      var pr = navigator.share(data);
      if (pr && typeof pr.catch === 'function') {
        pr.catch(function (err) {
          if (err && err.name === 'AbortError') return;
          toast('공유를 열지 못했습니다. 복사한 내용을 붙여넣어 보내 주세요.');
        });
      }
    } catch (e) {
      toast('공유를 열지 못했습니다.');
    }
  }

  function resetAudioWorkUI() {
    elc.gen++;
    elc.busy = false;
    elStopTimer();
    setElStatus('');
    state.reqPayload = null;
    var row = $('reqActions'); if (row) row.hidden = true;
    var mb = $('reqMainBtn'); if (mb) { mb.disabled = false; mb.textContent = REQ_MAIN_LABEL; }
    setReqStatus('');
    var cp = $('reqCopyBtn'); if (cp) cp.textContent = '복사됨 · 다시 복사';
    var mail = $('reqMailBtn'); if (mail) mail.setAttribute('href', 'mailto:' + MAIL_TO);
    setRecStatus('');
    setTtsStatus(tts.supported ? TTS_DEFAULT_MSG : TTS_UNSUPPORTED_MSG, tts.supported ? '' : 'warn');
    paintTtsUI();
    paintRecUI();
    paintElForSample();
  }

  function setupAudioWorkEvents() {
    bind('elGenBtn', elGenerate);
    bind('elSaveBtn', elSaveFile);
    bind('elDelBtn', elDeleteClip);
    bind('elPassChange', elChangePass);
    var elPin = $('elPasscode');
    if (elPin) elPin.addEventListener('input', function () {
      var v = String(elPin.value || '').replace(/\D/g, '').slice(0, 4);
      if (v !== elPin.value) elPin.value = v;
    });
    var elAudio = $('elAudio');
    if (elAudio) elAudio.addEventListener('loadedmetadata', function () {
      var sample = currentSample();
      if (!sample) return;
      var clip = elc.clips[sample.id];
      if (!clip || elAudio.getAttribute('src') !== clip.url) return;
      if (isFinite(elAudio.duration) && elAudio.duration > 0 && Math.abs((clip.duration || 0) - elAudio.duration) > 0.05) {
        clip.duration = elAudio.duration;
        paintElMeta(clip);
        idbPutClip({ id: sample.id, blob: clip.blob, mime: clip.mime, size: clip.size, duration: clip.duration, updatedAt: clip.updatedAt, textKey: clip.textKey });
      }
    });
    bind('ttsPlayBtn', ttsPlay);
    bind('ttsPauseBtn', ttsPause);
    bind('ttsResumeBtn', ttsResume);
    bind('ttsStopBtn', function () { ttsStop(false); });
    bind('recStartBtn', startRecording);
    bind('recStopBtn', stopRecording);
    bind('recAgainBtn', function () {
      var a = $('recAudio'); if (a) { try { a.pause(); } catch (e) {} }
      rec.stopping = false;
      startRecording();
    });
    bind('recSaveBtn', saveRecordingFile);
    bind('recDelBtn', deleteRecording);
    bind('reqMainBtn', prepareRequest);
    bind('reqCopyBtn', recopyRequest);
    bind('reqShareBtn', shareRequest);
    var mail = $('reqMailBtn');
    if (mail) {
      mail.addEventListener('click', function () {
        if (!state.reqPayload) return;
        if (state.reqPayload.mailTruncated) toast('본문이 길어 일부만 담았습니다 · 전체 대본은 복사된 내용을 붙여넣어 주세요');
        else if (state.reqPayload.mailShort) toast('공유 링크가 길어 메일에는 대본 전문과 앱 주소를 담았습니다');
      });
    }
    var share = $('reqShareBtn');
    if (share) share.hidden = (typeof navigator.share !== 'function');
    if (tts.supported) {
      try { window.speechSynthesis.getVoices(); } catch (e) {}
    }
    paintTtsUI();
    paintRecUI();
    if (!tts.supported) setTtsStatus(TTS_UNSUPPORTED_MSG, 'warn');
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
        if (e.target.closest('#noAudioCopyBtn')) { copyAllScript(); return; }
        if (e.target.closest('#noAudioWorkBtn')) { onNoAudioWorkBtn(); return; }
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
      ttsStop(true);
      cancelRecording(true);
      try { var ea1 = $('elAudio'); if (ea1 && !ea1.paused) ea1.pause(); } catch (e) {}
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
    setupAudioWorkEvents();
    paintTtsRate();
    loadData();
    window.addEventListener('beforeunload', function () { ttsStop(true); cancelRecording(true); });
    window.addEventListener('pagehide', function () { ttsStop(true); cancelRecording(true); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
