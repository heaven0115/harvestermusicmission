/* 오늘의 매일성경 — 하베스터뮤직
   데이터: data.json (최근 매일성경 본편·쇼츠)  ·  날짜 기준: America/Los_Angeles */
(function () {
  'use strict';

  var TZ = 'America/Los_Angeles';
  var FALLBACK_PAGE = 'https://heaven0115.github.io/harvestermusicmission/daily-word/';

  var el = {
    dateBadge: document.getElementById('dateBadge'),
    passage: document.getElementById('passage'),
    meditation: document.getElementById('meditation'),
    player: document.getElementById('player'),
    watchBtn: document.getElementById('watchBtn'),
    copyBtn: document.getElementById('copyBtn'),
    shortsBtn: document.getElementById('shortsBtn'),
    dayList: document.getElementById('dayList'),
    listCount: document.getElementById('listCount'),
    toast: document.getElementById('toast'),
    refreshBtn: document.getElementById('refreshBtn'),
    updatedLine: document.getElementById('updatedLine')
  };

  var state = { data: null, selected: null, today: null };

  /* ── 날짜 도우미 ─────────────────────────────────────── */
  function todayInLA() {
    var parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(new Date());
    var p = {};
    parts.forEach(function (x) { p[x.type] = x.value; });
    return p.year + '-' + p.month + '-' + p.day;
  }

  function hashDate() {
    var m = /^#(\d{4}-\d{2}-\d{2})$/.exec(location.hash || '');
    return m ? m[1] : null;
  }

  /* ── 토스트 ──────────────────────────────────────────── */
  var toastTimer = null;
  function toast(message) {
    el.toast.textContent = message;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.classList.remove('show'); }, 2600);
  }

  /* ── 화면 그리기 ─────────────────────────────────────── */
  function dayByDate(date) {
    if (!state.data) return null;
    for (var i = 0; i < state.data.days.length; i++) {
      if (state.data.days[i].date === date) return state.data.days[i];
    }
    return null;
  }

  function pickInitialDate() {
    var fromHash = hashDate();
    if (fromHash && dayByDate(fromHash)) return fromHash;
    var days = state.data.days; // 최신순 정렬
    if (!days.length) return null;
    if (dayByDate(state.today)) return state.today;
    for (var i = 0; i < days.length; i++) {
      if (days[i].date <= state.today) return days[i].date;
    }
    return days[0].date;
  }

  function renderMain(day) {
    var isToday = day.date === state.today;
    el.dateBadge.textContent = day.label + (isToday ? ' · 오늘의 말씀' : ' · 지난 말씀');
    el.dateBadge.classList.toggle('is-today', isToday);
    el.passage.textContent = day.passage;
    el.meditation.textContent = day.meditation;

    // 유튜브 임베드 (16:9)
    var iframe = document.createElement('iframe');
    iframe.src = 'https://www.youtube.com/embed/' + encodeURIComponent(day.videoId) +
      '?rel=0&modestbranding=1&playsinline=1';
    iframe.title = day.label + ' 매일성경 · ' + day.passage;
    iframe.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');
    iframe.setAttribute('allowfullscreen', '');
    iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    el.player.innerHTML = '';
    el.player.appendChild(iframe);

    el.watchBtn.href = 'https://youtu.be/' + encodeURIComponent(day.videoId);
    el.watchBtn.setAttribute('aria-label', day.label + ' ' + day.passage + ' 영상을 유튜브에서 보기');

    if (day.shortsId) {
      el.shortsBtn.href = 'https://www.youtube.com/shorts/' + encodeURIComponent(day.shortsId);
      el.shortsBtn.hidden = false;
      el.shortsBtn.title = day.shortsTitle || '';
    } else {
      el.shortsBtn.hidden = true;
      el.shortsBtn.removeAttribute('href');
    }

    document.title = day.label + ' ' + day.passage + ' · 오늘의 매일성경';
  }

  function renderList() {
    el.dayList.innerHTML = '';
    state.data.days.forEach(function (day) {
      var li = document.createElement('li');
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'day-item';
      btn.dataset.date = day.date;
      if (day.date === state.today) btn.classList.add('is-today');
      btn.setAttribute('aria-current', day.date === state.selected ? 'true' : 'false');

      var left = document.createElement('span');
      left.className = 'd-left';
      var d = document.createElement('span');
      d.className = 'd-date';
      d.textContent = day.label;
      if (day.date === state.today) {
        var chip = document.createElement('span');
        chip.className = 'chip-today';
        chip.textContent = '오늘';
        d.appendChild(chip);
      }
      var p = document.createElement('span');
      p.className = 'd-passage';
      p.textContent = day.passage;
      left.appendChild(d);
      left.appendChild(p);

      btn.appendChild(left);
      btn.addEventListener('click', function () { selectDay(day.date, true); });
      li.appendChild(btn);
      el.dayList.appendChild(li);
    });
    el.listCount.textContent = state.data.days.length + '일';
  }

  function selectDay(date, scrollTop) {
    var day = dayByDate(date);
    if (!day) return;
    state.selected = date;
    renderMain(day);
    var buttons = el.dayList.querySelectorAll('.day-item');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute('aria-current', buttons[i].dataset.date === date ? 'true' : 'false');
    }
    try {
      history.replaceState(null, '', '#' + date);
    } catch (e) { /* file:// 등에서 무시 */ }
    if (scrollTop && window.innerWidth < 861) {
      document.getElementById('main-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  /* ── 카톡 문구 ───────────────────────────────────────── */
  function buildKakaoText(day) {
    var pageUrl = (state.data && state.data.pageUrl) || FALLBACK_PAGE;
    var isToday = day.date === state.today;
    var lines = [
      '📖 ' + day.label + (isToday ? ' · 오늘의 매일성경' : ' · 매일성경'),
      day.passage,
      '',
      day.meditation,
      '',
      '▶ 영상 보기: https://youtu.be/' + day.videoId
    ];
    if (day.shortsId) {
      lines.push('📱 새벽 쇼츠: https://www.youtube.com/shorts/' + day.shortsId);
    }
    lines.push('🔗 매일 말씀 모아보기: ' + pageUrl);
    return lines.join('\n');
  }

  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-1000px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) {
      return false;
    }
  }

  function copyKakao() {
    var day = dayByDate(state.selected);
    if (!day) return;
    var text = buildKakaoText(day);
    var done = function (ok) {
      if (ok) {
        el.copyBtn.classList.add('copied');
        el.copyBtn.innerHTML = '<span aria-hidden="true">✓</span> 복사했어요';
        setTimeout(function () {
          el.copyBtn.classList.remove('copied');
          el.copyBtn.innerHTML = '<span aria-hidden="true">📋</span> 카톡 문구 복사';
        }, 2400);
        toast('카톡 문구를 복사했습니다. 단톡방에 붙여 넣으세요.');
      } else {
        toast('복사가 막혔습니다. 잠시 뒤 다시 눌러 주세요.');
      }
    };
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(legacyCopy(text)); });
    } else {
      done(legacyCopy(text));
    }
  }

  /* ── 새로고침 (캐시 우회) ────────────────────────────── */
  function loadData(cacheBust) {
    var url = 'data.json' + (cacheBust ? '?t=' + Date.now() : '');
    return fetch(url, { cache: 'no-store' }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    });
  }

  function showUpdated() {
    if (!state.data || !state.data.updated) { el.updatedLine.textContent = ''; return; }
    var d = new Date(state.data.updated);
    if (isNaN(d.getTime())) { el.updatedLine.textContent = ''; return; }
    var fmt = new Intl.DateTimeFormat('ko-KR', {
      timeZone: TZ, month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true
    }).format(d);
    el.updatedLine.textContent = '목록 업데이트: ' + fmt + ' (세리토스 시간)';
  }

  function applyChannelLinks(data) {
    var pl = document.getElementById('playlistLink');
    if (pl && data.channel && data.channel.playlistUrl) pl.href = data.channel.playlistUrl;
  }

  function start() {
    state.today = todayInLA();
    loadData(false).then(function (data) {
      state.data = data;
      state.selected = pickInitialDate();
      if (!state.selected) throw new Error('empty');
      applyChannelLinks(data);
      renderList();
      renderMain(dayByDate(state.selected));
      showUpdated();
    }).catch(function () {
      el.dateBadge.textContent = '말씀 목록을 불러오지 못했습니다';
      el.passage.textContent = '잠시 뒤 ↻ 새로고침을 눌러 주세요';
      el.meditation.textContent = '유튜브 채널 @heaven0115 에서는 오늘의 말씀을 바로 보실 수 있습니다.';
      el.player.innerHTML = '';
      el.watchBtn.href = 'https://www.youtube.com/@heaven0115/videos';
    });
  }

  el.copyBtn.addEventListener('click', copyKakao);

  el.refreshBtn.addEventListener('click', function () {
    el.refreshBtn.disabled = true;
    el.refreshBtn.innerHTML = '<span aria-hidden="true">↻</span> 확인 중…';
    loadData(true).then(function (data) {
      state.data = data;
      state.today = todayInLA();
      if (!dayByDate(state.selected)) state.selected = pickInitialDate();
      renderList();
      if (state.selected) renderMain(dayByDate(state.selected));
      showUpdated();
      toast('최신 목록으로 새로고침했습니다.');
    }).catch(function () {
      toast('새로고침에 실패했습니다. 잠시 뒤 다시 눌러 주세요.');
    }).then(function () {
      el.refreshBtn.disabled = false;
      el.refreshBtn.innerHTML = '<span aria-hidden="true">↻</span> 새로고침';
    });
  });

  window.addEventListener('hashchange', function () {
    var date = hashDate();
    if (date && dayByDate(date)) selectDay(date, false);
  });

  start();
})();
