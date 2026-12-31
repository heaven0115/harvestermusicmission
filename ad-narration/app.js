/* =========================================================
   CPC 영상광고 나레이션 샘플 · app.js
   · 로그인 없이 샘플 청취 · 버전 1/2 비교 재생
   · 재생 속도: 프리셋(0.8~1.2×) + 미세 조절(±0.05×) + 슬라이더(0.7~1.5×)
   · 구간별 대본 · 번호 빼고 전체 복사 · US Letter 인쇄
   ========================================================= */
(function () {
  'use strict';

  var SPEED_KEY = 'adn_speed_v1';
  var SPEED_MIN = 0.7;
  var SPEED_MAX = 1.5;
  var SPEED_STEP = 0.05;
  var SPEED_PRESETS = [0.8, 0.9, 1.0, 1.1, 1.2];

  var state = {
    data: null,
    sampleIndex: 0,
    speed: 1.0,
    players: []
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
    toastTimer = setTimeout(function () { el.hidden = true; }, 2400);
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

  /* ── 데이터 불러오기 ──────────────────────────────────── */
  function loadData() {
    var stateEl = $('loadState');
    fetch('data.json?v=20261230a', { cache: 'no-store' })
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
        renderTabs();
        selectSample(0);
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
  function renderTabs() {
    var box = $('sampleTabs');
    if (!box) return;
    box.innerHTML = state.data.samples.map(function (s, i) {
      return '<button type="button" class="sample-tab' + (i === 0 ? ' is-on' : '') + '" role="tab" aria-selected="' + (i === 0) + '" data-idx="' + i + '">' +
        '<span>' + esc(s.title || s.short || s.id) + '</span>' +
        (s.date ? '<span class="n">' + esc(s.date.replace(/-/g, '.')) + '</span>' : '') +
        '</button>';
    }).join('');
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-idx]');
      if (!b) return;
      selectSample(Number(b.getAttribute('data-idx')));
    });
  }

  function selectSample(idx) {
    var samples = state.data.samples;
    idx = Math.max(0, Math.min(samples.length - 1, idx));
    state.sampleIndex = idx;
    Array.prototype.forEach.call(document.querySelectorAll('.sample-tab'), function (b) {
      var on = Number(b.getAttribute('data-idx')) === idx;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    destroyPlayers();
    renderPlayers(samples[idx]);
    renderScript(samples[idx]);
    applySpeed(state.speed, true);
  }

  function destroyPlayers() {
    state.players.forEach(function (p) {
      try { p.audio.pause(); p.audio.removeAttribute('src'); p.audio.load(); } catch (e) {}
    });
    state.players = [];
  }

  /* ── 버전 카드 렌더 ───────────────────────────────────── */
  function renderPlayers(sample) {
    var grid = $('playerGrid');
    if (!grid) return;
    var versions = sample.versions || [];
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

  /* ── 구간별 대본 ──────────────────────────────────────── */
  function renderScript(sample) {
    var list = $('scriptList');
    if (!list) return;
    var html = '';
    if (sample.opening) {
      html += '<p class="script-opening"><span>여는 말</span>' + esc(sample.opening) + '</p>';
    }
    html += (sample.sections || []).map(function (sec) {
      var numbered = !!sec.badge;
      return '<article class="script-card' + (numbered ? ' is-numbered' : '') + '">' +
        '<div class="sc-head">' +
          (numbered ? '<span class="badge"><span aria-hidden="true">' + esc(sec.badge) + '</span><span class="no-read">읽지 않음</span></span>' : '') +
          '<h3>' + esc(sec.heading) + '</h3>' +
        '</div>' +
        '<div class="sc-body">' + (sec.paragraphs || []).map(function (t) {
          return '<p>' + esc(t) + '</p>';
        }).join('') + '</div>' +
      '</article>';
    }).join('');
    list.innerHTML = html;
  }

  function scriptPlainText(sample) {
    if (!sample) return '';
    var blocks = [];
    if (sample.opening) blocks.push(sample.opening);
    (sample.sections || []).forEach(function (sec) {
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

  function setupScriptActions() {
    var copyBtn = $('copyAllBtn');
    if (copyBtn) {
      copyBtn.addEventListener('click', function () {
        var sample = state.data && state.data.samples[state.sampleIndex];
        var text = scriptPlainText(sample);
        if (!text) return;
        copyText(text).then(function () {
          toast('번호를 뺀 대본을 복사했습니다 (' + text.length.toLocaleString() + '자)');
        }).catch(function () {
          toast('복사가 되지 않았습니다. 대본을 길게 눌러 복사해 주세요.');
        });
      });
    }
    var printBtn = $('printBtn');
    if (printBtn) {
      printBtn.addEventListener('click', function () { window.print(); });
    }
  }

  /* ── 시작 ─────────────────────────────────────────────── */
  function init() {
    state.speed = loadSpeed();
    setupPortalBack();
    setupScriptActions();
    loadData();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
