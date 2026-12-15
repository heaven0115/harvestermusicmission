/* =========================================================
   Bible Reels · 성경 릴스
   app.js  ·  v20261215e
   ---------------------------------------------------------
   1) 릴스   : 오늘의 시네마틱 MP4 + 내가 만든 릴스 + 매일성경 쇼츠
   2) 여정   : 오늘 본문 · 66권 여정(책·장·절 고르기 시트) · 매일성경 타임라인 · 완료 체크
   3) 퀴즈   : 본문별 2~3문항 · 오답 복습
   4) 스튜디오: 본문 입력 → canvas + MediaRecorder 로 9:16 영상 즉시 생성
   ========================================================= */
(function () {
  'use strict';

  var D = window.BR_DATA || {};
  var TODAY = D.today || {};

  /* ── 작은 도구들 ─────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function lsGet(k, dflt) {
    try {
      var v = localStorage.getItem(k);
      return v ? JSON.parse(v) : dflt;
    } catch (e) { return dflt; }
  }
  function lsSet(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {}
  }
  var toastTimer = 0;
  function toast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-on'); }, 2600);
  }

  /* ── 상태 ────────────────────────────────────────────── */
  var S = {
    days: (D.fallbackDays || []).slice(),
    sync: { ok: false, updated: null },
    liked: lsGet('br_likes', {}),
    done: lsGet('br_journey_done', {}),
    bookRead: lsGet('br_book_read', {}),
    myReels: lsGet('br_my_reels', []),
    quizAns: lsGet('br_quiz_ans', {}),
    quizSel: null,
    view: 'reels',
    feedItems: [],
    activeReel: null
  };

  function liveToday() {
    for (var i = 0; i < S.days.length; i++) {
      if (S.days[i].date === TODAY.date) return S.days[i];
    }
    return S.days[0] || null;
  }

  /* ── 매일성경 자동 연동 ──────────────────────────────── */
  function syncDailyWord(force) {
    var url = '../daily-word/data.json' + (force ? '?t=' + Date.now() : '');
    return fetch(url, { cache: 'no-store' }).then(function (res) {
      if (!res.ok) throw new Error('http ' + res.status);
      return res.json();
    }).then(function (data) {
      if (!data || !Array.isArray(data.days) || !data.days.length) throw new Error('empty');
      S.days = data.days;
      S.sync = { ok: true, updated: data.updated || null };
    }).catch(function () {
      S.sync = { ok: false, updated: null };
    }).then(function () {
      paintSync();
      renderJourney();
      buildFeed();
    });
  }

  function paintSync() {
    var pill = $('syncBtn'), label = $('syncLabel');
    if (!pill || !label) return;
    var t = liveToday();
    if (S.sync.ok) {
      pill.classList.remove('is-off');
      label.innerHTML = '매일성경 <b>' + esc(t ? t.label : '연동') + '</b>';
      pill.title = '오늘의 매일성경에서 자동으로 받아왔습니다 · ' + (S.sync.updated || '');
    } else {
      pill.classList.add('is-off');
      label.textContent = '예비 목록으로 표시 중';
      pill.title = '매일성경 data.json 을 불러오지 못해 저장된 예비 목록을 보여 줍니다. 눌러서 다시 시도하세요.';
    }
  }

  /* =========================================================
     캔버스 장면 렌더러 (스튜디오 · 내 릴스 공용)
     ========================================================= */
  function hashStr(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function makeParticles(seed, n) {
    var rnd = mulberry32(hashStr(seed));
    var out = [];
    for (var i = 0; i < n; i++) {
      out.push({
        x: rnd(), y: rnd(),
        r: 0.7 + rnd() * 2.3,
        sp: 0.12 + rnd() * 0.9,
        ph: rnd() * Math.PI * 2,
        a: 0.2 + rnd() * 0.65
      });
    }
    return out;
  }
  function rgba(hex, a) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }
  function wrapLines(ctx, text, maxW) {
    var out = [];
    String(text == null ? '' : text).split('\n').forEach(function (para) {
      var words = para.split(/\s+/).filter(Boolean);
      if (!words.length) { out.push(''); return; }
      /* 한 낱말이 폭을 넘으면 글자 단위로 끊습니다 */
      var parts = [];
      words.forEach(function (w) {
        if (ctx.measureText(w).width <= maxW) { parts.push(w); return; }
        var buf = '';
        for (var ci = 0; ci < w.length; ci++) {
          var cand = buf + w[ci];
          if (ctx.measureText(cand).width > maxW && buf) { parts.push(buf); buf = w[ci]; }
          else { buf = cand; }
        }
        if (buf) parts.push(buf);
      });
      var line = '';
      for (var i = 0; i < parts.length; i++) {
        var cand2 = line ? line + ' ' + parts[i] : parts[i];
        if (ctx.measureText(cand2).width <= maxW || !line) { line = cand2; }
        else { out.push(line); line = parts[i]; }
      }
      if (line) out.push(line);
    });
    return out;
  }
  function easeOut(t) { return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3); }

  function drawScene(ctx, W, H, t, cfg, dur) {
    var u = W / 1080;
    var th = D.themes[cfg.theme] || D.themes.dawn;
    var st = D.styles[cfg.style] || D.styles.serif;
    if (!cfg._parts) cfg._parts = makeParticles((cfg.ref || '') + (cfg.title || '') + cfg.theme, 150);

    ctx.clearRect(0, 0, W, H);
    ctx.save();

    /* 하늘 그라데이션 */
    var sky = ctx.createLinearGradient(0, 0, 0, H);
    for (var s = 0; s < th.sky.length; s++) sky.addColorStop(s / (th.sky.length - 1), th.sky[s]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    /* 빛무리 */
    var cx = W * 0.5 + Math.sin(t * 0.24) * W * 0.035;
    var cy = H * 0.40 + Math.cos(t * 0.19) * H * 0.02;
    var pulse = 0.82 + 0.18 * Math.sin(t * 0.85);
    var rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, W * 0.85);
    rg.addColorStop(0, rgba(th.glow, 0.5 * pulse));
    rg.addColorStop(0.32, rgba(th.glow, 0.16 * pulse));
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);

    /* 광선 */
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var r = 0; r < 7; r++) {
      var ang = -0.55 + r * 0.18 + Math.sin(t * 0.14 + r) * 0.02;
      var len = H * 1.25;
      ctx.beginPath();
      ctx.moveTo(cx, -H * 0.12);
      ctx.lineTo(cx + Math.sin(ang) * len, -H * 0.12 + Math.cos(ang) * len);
      ctx.lineWidth = (26 + (r % 3) * 14) * u;
      ctx.strokeStyle = rgba(th.glow, 0.035 + 0.02 * Math.sin(t * 0.6 + r));
      ctx.stroke();
    }
    ctx.restore();

    /* 지평선 */
    var hz = H * 0.66 + Math.sin(t * 0.16) * 3 * u;
    var hg = ctx.createLinearGradient(0, hz - 40 * u, 0, hz + 60 * u);
    hg.addColorStop(0, rgba(th.glow, 0));
    hg.addColorStop(0.5, rgba(th.glow, 0.20));
    hg.addColorStop(1, rgba(th.glow, 0));
    ctx.fillStyle = hg;
    ctx.fillRect(0, hz - 40 * u, W, 100 * u);

    /* 떠오르는 입자 */
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < cfg._parts.length; i++) {
      var p = cfg._parts[i];
      var yy = (p.y - t * p.sp * 0.055) % 1;
      if (yy < 0) yy += 1;
      var xx = p.x + Math.sin(t * 0.35 + p.ph) * 0.012;
      var px = xx * W, py = yy * H;
      var rad = p.r * 2.1 * u;
      var al = p.a * (0.45 + 0.55 * Math.abs(Math.sin(t * 0.8 + p.ph)));
      var pg = ctx.createRadialGradient(px, py, 0, px, py, rad * 4.5);
      pg.addColorStop(0, rgba(th.mote, al));
      pg.addColorStop(1, rgba(th.mote, 0));
      ctx.fillStyle = pg;
      ctx.beginPath();
      ctx.arc(px, py, rad * 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    /* 가장자리 어둡게 */
    var vg = ctx.createRadialGradient(W * 0.5, H * 0.46, W * 0.28, W * 0.5, H * 0.46, W * 0.92);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.72)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);

    /* 글자 가독성용 아래 그라데이션 */
    var sc = ctx.createLinearGradient(0, H * 0.40, 0, H);
    sc.addColorStop(0, 'rgba(3,3,6,0)');
    sc.addColorStop(0.55, 'rgba(3,3,6,0.45)');
    sc.addColorStop(1, 'rgba(3,3,6,0.88)');
    ctx.fillStyle = sc;
    ctx.fillRect(0, H * 0.40, W, H * 0.60);

    /* ── 글자 ── */
    var LEFT = 92 * u;
    var MAXW = W - LEFT * 2;
    ctx.textBaseline = 'alphabetic';

    /* 브랜드 */
    ctx.save();
    ctx.font = '800 ' + (26 * u) + 'px "Pretendard","Noto Sans KR",sans-serif';
    ctx.fillStyle = 'rgba(245,176,65,0.92)';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 10 * u;
    var brand = 'BIBLE  REELS';
    ctx.letterSpacing = (5 * u) + 'px';
    ctx.fillText(brand, LEFT, 96 * u);
    ctx.letterSpacing = '0px';
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(245,176,65,0.55)';
    ctx.fillRect(LEFT, 112 * u, 78 * u, 2.5 * u);
    ctx.restore();

    /* 장절 */
    var refA = easeOut(t / 0.55);
    ctx.save();
    ctx.globalAlpha = refA;
    ctx.font = '800 ' + (34 * u) + 'px "Pretendard","Noto Sans KR",sans-serif';
    ctx.fillStyle = th.accent;
    ctx.shadowColor = 'rgba(0,0,0,0.75)';
    ctx.shadowBlur = 14 * u;
    ctx.fillText(cfg.ref || '', LEFT, 176 * u);
    ctx.restore();

    /* 제목 */
    var titleA = easeOut((t - 0.25) / 0.7);
    if (cfg.title) {
      var tSize = 56 * u;
      ctx.font = (st.weight + ' ' + tSize + 'px ' + st.family);
      var tl = wrapLines(ctx, cfg.title, MAXW);
      while (tl.length > 3 && tSize > 34 * u) {
        tSize -= 4 * u;
        ctx.font = (st.weight + ' ' + tSize + 'px ' + st.family);
        tl = wrapLines(ctx, cfg.title, MAXW);
      }
      ctx.save();
      ctx.globalAlpha = titleA;
      ctx.fillStyle = '#FFF8EC';
      ctx.shadowColor = 'rgba(0,0,0,0.8)';
      ctx.shadowBlur = 22 * u;
      ctx.shadowOffsetY = 3 * u;
      var ty = 250 * u + (1 - titleA) * 14 * u;
      for (var li = 0; li < tl.length; li++) {
        ctx.fillText(tl[li], LEFT, ty + li * tSize * 1.34);
      }
      ctx.restore();
      var titleBottom = 250 * u + tl.length * tSize * 1.34;
    } else {
      var titleBottom = 250 * u;
    }

    /* 본문 말씀 — 한 줄씩 떠오르기 */
    var unit = (D.speeds[cfg.speed] || D.speeds.normal).unit;
    var body = cfg.lines && cfg.lines.length ? cfg.lines : String(cfg.body || '').split('\n');
    var vSize = 56 * u;
    ctx.font = (st.weight + ' ' + vSize + 'px ' + st.family);
    var vl = [];
    body.forEach(function (line) { vl = vl.concat(wrapLines(ctx, line, MAXW)); });
    while (vl.length > 8 && vSize > 34 * u) {
      vSize -= 4 * u;
      ctx.font = (st.weight + ' ' + vSize + 'px ' + st.family);
      vl = [];
      body.forEach(function (line) { vl = vl.concat(wrapLines(ctx, line, MAXW)); });
    }
    var vLH = vSize * 1.52;
    var vTop = Math.max(titleBottom + 60 * u, H * 0.545);
    if (vTop + vl.length * vLH > H - 210 * u) {
      vTop = Math.max(titleBottom + 40 * u, H - 210 * u - vl.length * vLH);
    }
    var base = (t - 0.9) / Math.max(0.6, unit * 0.55);
    for (var k = 0; k < vl.length; k++) {
      var a = easeOut(base - k * 0.45);
      if (a <= 0) continue;
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = cfg.style === 'gold' ? (k === 0 ? '#F7C56F' : '#FFF8EC') : '#FFF8EC';
      ctx.shadowColor = 'rgba(0,0,0,0.82)';
      ctx.shadowBlur = 24 * u;
      ctx.shadowOffsetY = 3 * u;
      ctx.fillText(vl[k], LEFT, vTop + k * vLH + (1 - a) * 16 * u);
      ctx.restore();
    }

    /* 골드 세로줄 */
    ctx.save();
    ctx.globalAlpha = easeOut((t - 0.75) / 0.6);
    ctx.fillStyle = rgba(th.accent, 0.9);
    ctx.fillRect(LEFT - 26 * u, vTop - vSize * 0.95, 4 * u, vl.length * vLH + 8 * u);
    ctx.restore();

    /* 아래 브랜드 · 진행 바 */
    ctx.save();
    ctx.font = '600 ' + (24 * u) + 'px "Pretendard","Noto Sans KR",sans-serif';
    ctx.fillStyle = 'rgba(235,226,210,0.66)';
    ctx.fillText('오늘의 매일성경 · 하베스터뮤직', LEFT, H - 210 * u);
    ctx.restore();

    if (dur) {
      var pr = Math.max(0, Math.min(1, t / dur));
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(0, H - 6 * u, W, 6 * u);
      var pg2 = ctx.createLinearGradient(0, 0, W, 0);
      pg2.addColorStop(0, '#D4AF37');
      pg2.addColorStop(1, '#F5B041');
      ctx.fillStyle = pg2;
      ctx.fillRect(0, H - 6 * u, W * pr, 6 * u);
    }

    ctx.restore();
  }

  /* =========================================================
     1. 릴스 피드
     ========================================================= */
  function buildFeed() {
    var feed = $('feed');
    if (!feed) return;
    stopCanvasReel();
    S.activeReel = null;
    var items = [];
    var t = liveToday();

    /* ① 오늘의 시네마틱 릴스 */
    if (TODAY.reel && TODAY.reel.src) {
      items.push({
        kind: 'video',
        id: 'today-' + TODAY.date,
        kicker: (t ? t.label : TODAY.label) + ' · 매일성경',
        title: TODAY.shortTitle || TODAY.title,
        ref: TODAY.passage,
        verse: TODAY.meditation,
        tag: '🎬 시네마틱 쇼츠 · ' + Math.round(TODAY.reel.duration) + '초',
        src: TODAY.reel.src,
        poster: TODAY.reel.poster || '',
        dur: TODAY.reel.duration,
        beats: TODAY.reel.beats || [],
        date: TODAY.date
      });
    }

    /* ② 내가 만든 릴스 */
    S.myReels.slice(0, 12).forEach(function (r) {
      items.push({
        kind: 'canvas',
        id: r.id,
        kicker: '내가 만든 릴스 · ' + (r.createdLabel || ''),
        title: r.title || r.ref,
        ref: r.ref,
        verse: (r.lines || []).join(' '),
        tag: '✨ ' + ((D.themes[r.theme] || {}).name || '테마') + ' · ' + (r.dur || 10) + '초',
        cfg: r,
        dur: r.dur || 10,
        date: r.date || ''
      });
    });

    /* ③ 매일성경 유튜브 쇼츠 */
    S.days.slice(0, 10).forEach(function (day) {
      if (!day.shortsId) return;
      items.push({
        kind: 'yt',
        id: 'yt-' + day.date,
        kicker: day.label + ' · 매일성경',
        title: day.shortsTitle ? day.shortsTitle.replace(/\s*#Shorts?\s*$/, '') : day.passage,
        ref: day.passage,
        verse: day.meditation,
        tag: '▶ 유튜브 쇼츠',
        yt: day.shortsId,
        videoId: day.videoId,
        date: day.date
      });
    });

    S.feedItems = items;
    feed.innerHTML = items.map(function (it, idx) { return reelHTML(it, idx); }).join('');
    wireFeed();
  }

  function reelHTML(it, idx) {
    var media = '';
    if (it.kind === 'video') {
      media = '<video class="reel-video" src="' + esc(it.src) + '"' +
        (it.poster ? ' poster="' + esc(it.poster) + '"' : '') +
        ' playsinline muted loop preload="metadata"' +
        (idx === 0 ? ' autoplay' : '') + '></video>';
    } else if (it.kind === 'canvas') {
      media = '<canvas class="reel-canvas" width="720" height="1280" data-reel="' + esc(it.id) + '"></canvas>';
    } else {
      media =
        '<button type="button" class="yt-cover" data-yt="' + esc(it.yt) + '" aria-label="유튜브 쇼츠 재생">' +
          '<img src="https://i.ytimg.com/vi/' + esc(it.yt) + '/hqdefault.jpg" alt="" loading="lazy">' +
          '<span class="yt-play" aria-hidden="true">▶</span>' +
          '<span class="yt-note">눌러서 유튜브 쇼츠 보기</span>' +
        '</button>';
    }

    var flat = (it.kind === 'video' || it.kind === 'canvas');
    var liked = !!S.liked[it.id];
    var acts =
      (it.kind === 'video' ? '<button type="button" class="act" data-act="sound" aria-label="소리 켜기"><span class="act-ico">🔇</span><span class="act-lbl">소리</span></button>' : '') +
      '<button type="button" class="act' + (liked ? ' is-on' : '') + '" data-act="like" aria-pressed="' + liked + '" aria-label="좋아요"><span class="act-ico">' + (liked ? '♥' : '♡') + '</span><span class="act-lbl">좋아요</span></button>' +
      '<button type="button" class="act" data-act="quiz" aria-label="이 본문 퀴즈 풀기"><span class="act-ico">❓</span><span class="act-lbl">퀴즈</span></button>' +
      '<button type="button" class="act" data-act="share" aria-label="공유하기"><span class="act-ico">↗</span><span class="act-lbl">공유</span></button>' +
      '<button type="button" class="act" data-act="next" aria-label="다음 릴스"><span class="act-ico">⌄</span><span class="act-lbl">다음</span></button>';

    var ticks = (it.beats || []).map(function (b) {
      return '<span style="left:' + (b / (it.dur || 1) * 100).toFixed(2) + '%"></span>';
    }).join('');

    var info = flat
      ? '<div class="reel-info">' +
          '<h2 class="reel-title sr-only">' + esc(it.title) + '</h2>' +
          '<p class="reel-kicker">' + esc(it.kicker) + '</p>' +
          '<span class="reel-tag">' + esc(it.tag) + '</span>' +
        '</div>'
      : '<div class="reel-info">' +
          '<p class="reel-kicker">' + esc(it.kicker) + '</p>' +
          '<h2 class="reel-title">' + esc(it.title) + '</h2>' +
          '<p class="reel-ref">' + esc(it.ref) + '</p>' +
          '<p class="reel-verse">' + esc(it.verse) + '</p>' +
          '<span class="reel-tag">' + esc(it.tag) + '</span>' +
        '</div>';

    return '' +
      '<article class="reel' + (flat ? ' is-flat' : '') + '" data-idx="' + idx + '" data-kind="' + it.kind + '" data-id="' + esc(it.id) + '" data-date="' + esc(it.date || '') + '">' +
        '<div class="reel-media">' + media + '</div>' +
        '<div class="reel-scrim"></div>' +
        info +
        '<div class="reel-actions">' + acts + '</div>' +
        (it.kind === 'video' ? '<div class="reel-progress"><i></i></div><div class="reel-ticks">' + ticks + '</div>' : '') +
      '</article>';
  }

  var reelObs = null;
  var canvasReel = { el: null, raf: 0, t0: 0 };

  function wireFeed() {
    var feed = $('feed');
    if (!feed) return;
    if (reelObs) reelObs.disconnect();
    reelObs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var el = en.target;
        if (en.isIntersecting && en.intersectionRatio > 0.6) {
          activateReel(el);
        } else if (!en.isIntersecting) {
          deactivateReel(el);
        }
      });
    }, { root: feed, threshold: [0, 0.6, 1] });
    Array.prototype.forEach.call(feed.querySelectorAll('.reel'), function (el) { reelObs.observe(el); });

    if (!$('feed').dataset.bound) {
      $('feed').dataset.bound = '1';
      $('feed').addEventListener('click', onFeedClick);
      $('feed').addEventListener('keydown', function (e) {
        if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); gotoReel(1); }
        if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); gotoReel(-1); }
      });
    }
  }

  function onFeedClick(e) {
    var cover = e.target.closest('[data-yt]');
    if (cover) {
      var id = cover.getAttribute('data-yt');
      var wrap = cover.parentElement;
      wrap.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) +
        '?autoplay=1&playsinline=1&rel=0&modestbranding=1" title="유튜브 쇼츠" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen loading="lazy"></iframe>';
      return;
    }
    var btn = e.target.closest('[data-act]');
    if (!btn) return;
    var reel = btn.closest('.reel');
    var act = btn.getAttribute('data-act');
    var item = S.feedItems[Number(reel.getAttribute('data-idx'))];
    if (!item) return;

    if (act === 'like') {
      var on = !S.liked[item.id];
      if (on) S.liked[item.id] = Date.now(); else delete S.liked[item.id];
      lsSet('br_likes', S.liked);
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', String(on));
      btn.querySelector('.act-ico').textContent = on ? '♥' : '♡';
      toast(on ? '좋아요에 담았습니다' : '좋아요를 취소했습니다');
    } else if (act === 'quiz') {
      var qd = item.date;
      if (qd && D.quiz && D.quiz[qd]) {
        S.quizSel = qd;
        setView('quiz');
        renderQuiz();
      } else {
        setView('quiz');
        toast('이 본문의 퀴즈는 아직 없습니다');
      }
    } else if (act === 'share') {
      var url = location.origin + location.pathname + (item.date ? '#' + item.date : '');
      var shareData = { title: 'Bible Reels · ' + item.ref, text: item.title + ' — ' + item.ref, url: url };
      if (navigator.share) {
        navigator.share(shareData).catch(function () {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(url).then(function () { toast('링크를 복사했습니다'); });
      } else {
        toast('주소를 복사해 공유해 주세요: ' + url);
      }
    } else if (act === 'next') {
      gotoReel(1);
    } else if (act === 'sound') {
      var v = reel.querySelector('video');
      if (!v) return;
      v.muted = !v.muted;
      if (!v.muted) v.play().catch(function () {});
      btn.querySelector('.act-ico').textContent = v.muted ? '🔇' : '🔊';
      btn.querySelector('.act-lbl').textContent = v.muted ? '소리' : '소리 끔';
    }
  }

  function gotoReel(dir) {
    var feed = $('feed');
    if (!feed) return;
    var reels = feed.querySelectorAll('.reel');
    var cur = S.activeReel ? Number(S.activeReel.getAttribute('data-idx')) : 0;
    var next = Math.max(0, Math.min(reels.length - 1, cur + dir));
    if (reels[next]) reels[next].scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function activateReel(el) {
    if (S.activeReel === el) return;
    if (S.activeReel) deactivateReel(S.activeReel);
    S.activeReel = el;
    var v = el.querySelector('video');
    if (v) { v.muted = true; v.play().catch(function () {}); }
    var c = el.querySelector('canvas.reel-canvas');
    if (c) startCanvasReel(el, c);
  }
  function deactivateReel(el) {
    var v = el.querySelector('video');
    if (v) { try { v.pause(); } catch (e) {} }
    if (canvasReel.el === el) stopCanvasReel();
  }

  function startCanvasReel(el, canvas) {
    stopCanvasReel();
    var item = S.feedItems[Number(el.getAttribute('data-idx'))];
    if (!item) return;
    var ctx = canvas.getContext('2d');
    canvasReel.el = el;
    canvasReel.t0 = performance.now();
    var dur = item.dur || 10;
    var cfg = item.cfg || {};
    function frame(now) {
      var t = (now - canvasReel.t0) / 1000;
      var tt = t % (dur + 1.2);
      if (tt > dur) tt = dur;
      drawScene(ctx, canvas.width, canvas.height, tt, cfg, dur);
      canvasReel.raf = requestAnimationFrame(frame);
    }
    canvasReel.raf = requestAnimationFrame(frame);
  }
  function stopCanvasReel() {
    cancelAnimationFrame(canvasReel.raf);
    canvasReel.raf = 0;
    canvasReel.el = null;
  }

  /* 진행 바(동영상) */
  function wireVideoProgress() {
    var feed = $('feed');
    if (!feed || feed.dataset.vprog) return;
    feed.dataset.vprog = '1';
    feed.addEventListener('timeupdate', function (e) {
      var v = e.target;
      if (!v || v.tagName !== 'VIDEO') return;
      var bar = v.closest('.reel') && v.closest('.reel').querySelector('.reel-progress i');
      if (!bar || !v.duration) return;
      bar.style.width = Math.min(100, (v.currentTime / v.duration) * 100).toFixed(2) + '%';
    }, true);
  }

  /* =========================================================
     2. 여정
     ========================================================= */
  var BOOKS = (window.BR_BOOKS || []).slice();
  var BOOK_BY = {};
  BOOKS.forEach(function (b, i) { BOOK_BY[b.a] = { i: i, b: b }; });

  function stageObj(key) {
    return (D.stages || []).filter(function (s) { return s.key === key; })[0] || null;
  }

  /* 단계에 속한 책 — 장 범위까지 펼쳐 놓습니다 */
  function stageParts(st) {
    var out = [];
    (st && st.ids ? st.ids : []).forEach(function (id) {
      var rec = BOOK_BY[id.a];
      if (!rec) return;
      out.push({ a: id.a, b: rec.b, from: id.from || 1, to: id.to || rec.b.ch });
    });
    return out;
  }

  function stageKeyOfBook(a) {
    var list = D.stages || [];
    for (var i = 0; i < list.length; i++) {
      var ids = list[i].ids || [];
      for (var j = 0; j < ids.length; j++) if (ids[j].a === a) return list[i].key;
    }
    return null;
  }

  /* 장절 문자열 → 책 · 첫 장 · 끝 장 */
  function parsePassage(pass) {
    var s = String(pass || '').replace(/\s+/g, ' ').trim();
    var best = null;
    BOOKS.forEach(function (b) {
      if (s.indexOf(b.n) === 0 && (!best || b.n.length > best.n.length)) best = b;
    });
    if (!best) return null;
    var rest = s.slice(best.n.length);
    var chs = [];
    var re = /(\d+)\s*:\s*(\d+)/g, m;
    while ((m = re.exec(rest))) chs.push(Number(m[1]));
    if (!chs.length) {
      var c = rest.match(/(\d+)/);
      if (c) chs.push(Number(c[1]));
    }
    return { a: best.a, book: best, c1: chs[0] || null, c2: chs[chs.length - 1] || chs[0] || null };
  }

  function stageOfToday() {
    var t = liveToday();
    var p = parsePassage(t && t.passage);
    if (p) {
      var k = stageKeyOfBook(p.a);
      if (k) return k;
    }
    return 'pro';
  }

  /* ── 읽기·묵상 체크 (이 기기에 저장) ─────────────────── */
  function readKey(a, c) { return a + ':' + c; }
  function isRead(a, c) { return !!S.bookRead[readKey(a, c)]; }
  function readCount(part) {
    var n = 0;
    for (var c = part.from; c <= part.to; c++) if (isRead(part.a, c)) n++;
    return n;
  }
  function cleanVerse(s) {
    return String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  }

  function renderJourney() {
    var t = liveToday();
    var hero = $('journeyHero');
    if (!hero) return;
    if (t) {
      var isDone = !!S.done[t.date];
      hero.innerHTML =
        '<div class="hero">' +
          '<div class="hero-top"><span>오늘의 본문</span><span class="badge">' + esc(t.label || '') + '</span></div>' +
          '<h2>' + esc(TODAY.shortTitle || (t.passage || '')) + '</h2>' +
          '<p class="ref">' + esc(t.passage || '') + '</p>' +
          '<p class="med">' + esc(t.meditation || '') + '</p>' +
          '<div class="hero-actions">' +
            '<button type="button" class="btn btn-gold btn-sm" data-hero="reel">🎬 오늘 릴스 보기</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-hero="quiz">❓ 퀴즈 풀기</button>' +
            '<button type="button" class="btn btn-ghost btn-sm" data-hero="done">' + (isDone ? '✓ 완료함' : '○ 완료 체크') + '</button>' +
          '</div>' +
        '</div>';
      hero.querySelector('[data-hero="reel"]').addEventListener('click', function () {
        setView('reels');
        var feed = $('feed');
        if (feed) feed.scrollTo({ top: 0, behavior: 'smooth' });
      });
      hero.querySelector('[data-hero="quiz"]').addEventListener('click', function () {
        S.quizSel = t.date;
        setView('quiz');
        renderQuiz();
      });
      hero.querySelector('[data-hero="done"]').addEventListener('click', function () {
        toggleDone(t.date);
      });
    } else {
      hero.innerHTML = '';
    }

    /* 66권 여정 */
    var now = stageOfToday();
    var stages = $('stages');
    if (stages) {
      var tp = parsePassage(t && t.passage);
      stages.innerHTML = (D.stages || []).map(function (st, i) {
        var hasToday = !!(tp && stageKeyOfBook(tp.a) === st.key);
        return '<button type="button" class="stage' + (st.key === now ? ' is-now' : '') + (hasToday ? ' has-today' : '') + '"' +
          ' data-stage="' + esc(st.key) + '" aria-label="' + esc('STEP ' + (i + 1) + ' ' + st.name + ' — 책 목록 열기') + '">' +
          '<span class="st-k">STEP ' + (i + 1) + '</span>' +
          '<span class="st-n">' + esc(st.name) + '</span>' +
          '<span class="st-s">' + esc(st.sub) + '</span>' +
          '<span class="st-b"><span>' + esc(st.books) + '</span><span class="st-arrow" aria-hidden="true">›</span></span>' +
        '</button>';
      }).join('');
      if (!stages.dataset.bound) {
        stages.dataset.bound = '1';
        stages.addEventListener('click', function (e) {
          var b = e.target.closest('[data-stage]');
          if (b) openSheet(b.getAttribute('data-stage'));
        });
      }
      var nowEl = stages.querySelector('.is-now');
      if (nowEl) {
        setTimeout(function () {
          try {
            var c = stages.getBoundingClientRect(), r = nowEl.getBoundingClientRect();
            if (c.width) stages.scrollLeft += (r.left - c.left) - (c.width - r.width) / 2;
          } catch (e) {}
        }, 60);
      }
    }
    var hint = $('stageHint');
    if (hint && t) hint.textContent = (stageObj(now) || {}).name + ' · ' + (t.passage || '').split(' ')[0];

    /* 매일성경 타임라인 */
    var list = $('dayList');
    if (list) {
      list.innerHTML = S.days.slice(0, 12).map(function (d) {
        var done = !!S.done[d.date];
        var hasQuiz = !!(D.quiz && D.quiz[d.date]);
        return '<div class="day' + (done ? ' is-done' : '') + '" data-date="' + esc(d.date) + '">' +
          '<button type="button" class="day-check" data-check="' + esc(d.date) + '" aria-pressed="' + done + '" aria-label="' + esc(d.label) + ' 완료 체크">✓</button>' +
          '<div class="day-body">' +
            '<p class="day-date">' + esc(d.label) + '</p>' +
            '<p class="day-pass">' + esc(d.passage) + '</p>' +
            '<p class="day-med">' + esc(d.meditation || '') + '</p>' +
          '</div>' +
          '<div class="day-links">' +
            '<button type="button" class="icon-btn" data-goto-reel="' + esc(d.date) + '" title="릴스 보기" aria-label="릴스 보기">🎬</button>' +
            '<button type="button" class="icon-btn" data-goto-quiz="' + esc(d.date) + '" title="퀴즈 풀기" aria-label="퀴즈 풀기"' + (hasQuiz ? '' : ' disabled') + '>❓</button>' +
          '</div>' +
        '</div>';
      }).join('');

      list.onclick = function (e) {
        var chk = e.target.closest('[data-check]');
        if (chk) { toggleDone(chk.getAttribute('data-check')); return; }
        var r = e.target.closest('[data-goto-reel]');
        if (r) {
          setView('reels');
          scrollToReelDate(r.getAttribute('data-goto-reel'));
          return;
        }
        var q = e.target.closest('[data-goto-quiz]');
        if (q && !q.disabled) {
          S.quizSel = q.getAttribute('data-goto-quiz');
          setView('quiz');
          renderQuiz();
        }
      };
    }

    var cnt = $('journeyCount');
    if (cnt) {
      var doneN = S.days.slice(0, 12).filter(function (d) { return S.done[d.date]; }).length;
      cnt.textContent = '최근 12일 중 ' + doneN + '일 완료';
    }

    /* 오늘 본문 전문 */
    var body = $('verseBody');
    if (body) {
      body.innerHTML = (TODAY.verses || []).map(function (v) {
        return '<div class="verse-line"><b>' + esc(v[0]) + '</b><span>' + esc(v[1]) + '</span></div>';
      }).join('');
    }
    var vs = $('verseSummary');
    if (vs) vs.textContent = (TODAY.passage || '본문') + ' · ' + (TODAY.verses || []).length + '절 펼치기';
  }

  function toggleDone(date) {
    if (!date) return;
    if (S.done[date]) delete S.done[date]; else S.done[date] = Date.now();
    lsSet('br_journey_done', S.done);
    renderJourney();
    toast(S.done[date] ? '오늘 본문을 완료로 표시했습니다' : '완료 표시를 해제했습니다');
  }

  function scrollToReelDate(date) {
    var el = document.querySelector('.reel[data-date="' + date + '"]');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* =========================================================
     2-b. 66권 여정 — 책·장·절 고르기 시트
     ========================================================= */
  var sheet = {
    open: false,
    stageKey: null,
    part: null,      /* { a, b, from, to } */
    chap: null,
    from: 1,
    to: 0,
    cache: {}        /* abbr → 본문 JSON */
  };

  function openSheet(key) {
    var st = stageObj(key);
    if (!st) return;
    var scrim = $('sheetScrim'), el = $('bookSheet');
    if (!scrim || !el) return;
    sheet.open = true;
    sheet.stageKey = key;
    sheet.part = null;
    sheet.chap = null;
    renderSheet();
    scrim.hidden = false;
    el.hidden = false;
    document.body.classList.add('sheet-open');
    requestAnimationFrame(function () {
      scrim.classList.add('is-on');
      el.classList.add('is-on');
    });
  }

  function closeSheet() {
    var scrim = $('sheetScrim'), el = $('bookSheet');
    if (!el || el.hidden) { sheet.open = false; return; }
    sheet.open = false;
    scrim.classList.remove('is-on');
    el.classList.remove('is-on');
    document.body.classList.remove('sheet-open');
    setTimeout(function () {
      if (!sheet.open) { scrim.hidden = true; el.hidden = true; }
    }, 240);
  }

  function renderSheet() {
    if (!sheet.open) return;
    var st = stageObj(sheet.stageKey);
    if (!st) return;
    var parts = stageParts(st);
    var nStep = (D.stages || []).indexOf(st) + 1;
    var back = $('sheetBack');
    if (back) back.hidden = !sheet.part;
    if (sheet.part) renderBookView(st, parts, nStep);
    else renderStageView(st, parts, nStep);
  }

  /* ① 단계 → 책 목록 */
  function renderStageView(st, parts, nStep) {
    var t = liveToday();
    var tp = parsePassage(t && t.passage);
    var todayPart = null;
    if (tp) parts.forEach(function (p) { if (p.a === tp.a) todayPart = p; });

    $('sheetKicker').textContent = 'STEP ' + nStep + ' · 66권 여정';
    $('sheetTitle').textContent = st.name;
    $('sheetSub').textContent = st.sub + ' · ' + st.books;

    var html = '';
    if (todayPart && t) {
      html += '<div class="today-card">' +
        '<p class="tc-k">오늘의 매일성경 · ' + esc(t.label || '') + '</p>' +
        '<p class="tc-p">' + esc(t.passage || '') + '</p>' +
        '<div class="tc-acts">' +
          '<button type="button" class="btn btn-gold btn-sm" data-today="reel">🎬 오늘 릴스 보기</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-today="studio">✨ 이 본문으로 쇼츠</button>' +
        '</div>' +
      '</div>';
    }

    var chTotal = parts.reduce(function (n, p) { return n + (p.to - p.from + 1); }, 0);
    html += '<p class="sheet-hint">' + parts.length + '권 · ' + chTotal + '장 — 책을 누르면 장을 고를 수 있습니다</p>';
    html += '<div class="bk-list">' + parts.map(function (p, i) {
      var total = p.to - p.from + 1;
      var nRead = readCount(p);
      var isToday = !!(tp && tp.a === p.a);
      var range = (p.from === 1 && p.to === p.b.ch) ? (p.b.ch + '장') : (p.from + '–' + p.to + '장');
      return '<button type="button" class="bk' + (isToday ? ' is-today' : '') + (nRead ? ' has-read' : '') + '" data-part="' + i + '">' +
        '<span class="bk-n">' + esc(p.b.n) + (isToday ? '<span class="bk-today">오늘</span>' : '') + '</span>' +
        '<span class="bk-m">' + range + (nRead ? ' · ' + nRead + '장 읽음' : '') + '</span>' +
        '<span class="bk-r" aria-hidden="true">›</span>' +
        (nRead ? '<span class="bk-bar" aria-hidden="true"><i style="width:' + Math.round(nRead / total * 100) + '%"></i></span>' : '') +
      '</button>';
    }).join('') + '</div>';

    $('sheetBody').innerHTML = html;
    var foot = $('sheetFoot');
    foot.hidden = true;
    foot.innerHTML = '';
  }

  /* ② 책 → 장 목록 */
  function renderBookView(st, parts, nStep) {
    var p = sheet.part;
    var total = p.to - p.from + 1;
    var nRead = readCount(p);
    var range = (p.from === 1 && p.to === p.b.ch) ? (p.b.ch + '장') : (p.from + '–' + p.to + '장');

    $('sheetKicker').textContent = 'STEP ' + nStep + ' · ' + st.name;
    $('sheetTitle').textContent = p.b.n;
    $('sheetSub').textContent = range + (nRead ? ' · ' + nRead + '장 읽음' : ' · 아직 읽음 표시 없음');

    var html = '';
    var days = daysForBook(p.a);
    if (days.length) {
      html += '<p class="sheet-hint">매일성경 릴스 · 이 책으로 올린 본문</p><div class="day-chips">' +
        days.slice(0, 8).map(function (d) {
          return '<button type="button" class="dchip" data-day="' + esc(d.date) + '">' +
            '<span class="dc-d">' + esc(String(d.label || '').replace(/\s*\(.*\)/, '')) + '</span>' +
            '<span class="dc-p">' + esc(d.passage || '') + '</span></button>';
        }).join('') + '</div>';
    }

    var tp = parsePassage((liveToday() || {}).passage);
    html += '<p class="sheet-hint">장을 눌러 고르세요 — 읽은 장은 금빛으로 남습니다</p><div class="chap-grid">';
    for (var c = p.from; c <= p.to; c++) {
      var cls = 'chap';
      if (isRead(p.a, c)) cls += ' is-read';
      if (sheet.chap === c) cls += ' is-on';
      if (tp && tp.a === p.a && c >= tp.c1 && c <= (tp.c2 || tp.c1)) cls += ' is-today';
      html += '<button type="button" class="' + cls + '" data-chap="' + c + '" aria-label="' + esc(p.b.n + ' ' + c + '장') + '">' + c + '</button>';
    }
    html += '</div>';

    $('sheetBody').innerHTML = html;
    renderPick();
  }

  /* ③ 고른 장 — 절 범위 · 쇼츠 · 릴스 · 읽음 체크 */
  function renderPick() {
    var foot = $('sheetFoot');
    var p = sheet.part;
    if (!p) { foot.hidden = true; return; }
    if (!sheet.chap) {
      foot.hidden = false;
      foot.innerHTML = '<p class="pick-empty">장을 누르면 쇼츠 만들기 · 릴스 · 읽음 체크가 나타납니다</p>';
      return;
    }
    var c = sheet.chap;
    var nv = (p.b.v && p.b.v[c - 1]) || 0;
    if (!sheet.to || sheet.to > nv) sheet.to = nv;
    if (sheet.from < 1) sheet.from = 1;
    if (sheet.from > sheet.to) sheet.from = 1;

    function opts(sel) {
      var s = '';
      for (var i = 1; i <= nv; i++) s += '<option value="' + i + '"' + (i === sel ? ' selected' : '') + '>' + i + '절</option>';
      return s;
    }
    var done = isRead(p.a, c);
    var days = daysForChapter(p.a, c);
    var dayLabel = days.length ? String(days[0].label || '').replace(/\s*\(.*\)/, '') : '';

    foot.hidden = false;
    foot.innerHTML =
      '<div class="pick-top">' +
        '<div class="pick-t"><b>' + esc(p.b.n) + ' ' + c + (p.a === 'sl' ? '편' : '장') + '</b>' +
          '<span>' + nv + '절 · 개역한글</span></div>' +
        '<button type="button" class="pick-read' + (done ? ' is-on' : '') + '" data-read="1" aria-pressed="' + done + '">' +
          (done ? '✓ 읽음' : '○ 읽음 체크') + '</button>' +
      '</div>' +
      '<div class="pick-range"><span>절</span>' +
        '<select id="pickFrom" aria-label="시작 절">' + opts(sheet.from) + '</select>' +
        '<span>–</span>' +
        '<select id="pickTo" aria-label="끝 절">' + opts(sheet.to) + '</select>' +
        '<span class="pick-n" id="pickN">' + (sheet.to - sheet.from + 1) + '절 선택</span>' +
      '</div>' +
      '<div class="pick-acts">' +
        '<button type="button" class="btn btn-gold btn-sm" data-act="studio">✨ 쇼츠 만들기</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-act="reel"' + (days.length ? '' : ' disabled') + '>' +
          (days.length ? '🎬 ' + esc(dayLabel) + ' 릴스' : '🎬 이 장의 릴스 없음') + '</button>' +
      '</div>';
  }

  function openBookPart(i) {
    var st = stageObj(sheet.stageKey);
    var parts = stageParts(st);
    var p = parts[i];
    if (!p) return;
    sheet.part = p;
    sheet.chap = null;
    /* 오늘 본문이 이 책(의 장 범위)에 있으면 그 장을 미리 골라 둡니다 */
    var tp = parsePassage((liveToday() || {}).passage);
    if (tp && tp.a === p.a && tp.c1 && tp.c1 >= p.from && tp.c1 <= p.to) selectChapValue(tp.c1);
    renderSheet();
  }

  function selectChapValue(c) {
    sheet.chap = c;
    var nv = (sheet.part && sheet.part.b.v && sheet.part.b.v[c - 1]) || 0;
    sheet.from = 1;
    sheet.to = nv;
  }

  function toggleRead() {
    var p = sheet.part;
    if (!p || !sheet.chap) return;
    var k = readKey(p.a, sheet.chap);
    var label = p.b.n + ' ' + sheet.chap + (p.a === 'sl' ? '편' : '장');
    if (S.bookRead[k]) { delete S.bookRead[k]; toast('읽음 표시를 해제했습니다'); }
    else { S.bookRead[k] = Date.now(); toast(label + '을 읽음으로 표시했습니다'); }
    lsSet('br_book_read', S.bookRead);
    renderSheet();
  }

  /* ── 매일성경 본문과 책·장 연결 ─────────────────────── */
  function daysForBook(a) {
    var rec = BOOK_BY[a];
    if (!rec) return [];
    var n = rec.b.n;
    return S.days.filter(function (d) {
      return String(d.passage || '').replace(/\s+/g, ' ').indexOf(n) === 0;
    });
  }
  function daysForChapter(a, chap) {
    return daysForBook(a).filter(function (d) {
      var s = String(d.passage || '').replace(/\s+/g, ' ').slice(BOOK_BY[a].b.n.length);
      var nums = s.match(/\d+(?=\s*:)/g) || [];
      if (!nums.length) return false;
      var c1 = Number(nums[0]), c2 = Number(nums[nums.length - 1]);
      return chap >= c1 && chap <= c2;
    });
  }

  function jumpToDay(date) {
    if (!date) return;
    closeSheet();
    setView('reels');
    setTimeout(function () {
      var el = document.querySelector('.reel[data-date="' + date + '"]');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      else toast('이 본문은 아직 릴스가 없습니다');
    }, 170);
  }

  /* ── 스튜디오로 본문 넘기기 ─────────────────────────── */
  function applyStudio(ref, lines, msg) {
    var fRef = $('fRef'), fTitle = $('fTitle'), fBody = $('fBody');
    if (!fRef || !fBody) return;
    fRef.value = ref;
    if (fTitle) fTitle.value = '';
    fBody.value = lines.join('\n');
    closeSheet();
    setView('studio');
    toast(msg);
  }

  function bookText(a) {
    if (sheet.cache[a]) return Promise.resolve(sheet.cache[a]);
    return fetch('data/books/' + a + '.json').then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    }).then(function (j) { sheet.cache[a] = j; return j; });
  }

  function fillStudio(a, chap, from, to) {
    var rec = BOOK_BY[a];
    if (!rec) return;
    var b = rec.b;
    bookText(a).then(function (txt) {
      var vs = (txt.c && txt.c[chap - 1]) || [];
      if (!vs.length) { toast('본문을 찾지 못했습니다'); return; }
      from = Math.max(1, Math.min(from || 1, vs.length));
      to = Math.max(from, Math.min(to || vs.length, vs.length));
      var capped = false;
      if (to - from + 1 > 6) { to = from + 5; capped = true; }
      var lines = vs.slice(from - 1, to).map(cleanVerse);
      var whole = (to - from + 1) === vs.length;
      var ref = b.n + ' ' + chap + (whole ? (a === 'sl' ? '편' : '장') : ':' + from + '-' + to);
      applyStudio(ref, lines, ref + ' 본문을 쇼츠 스튜디오에 넣었습니다' + (capped ? ' · 6절까지' : ''));
    }).catch(function () {
      toast('본문을 불러오지 못했습니다 · 잠시 뒤 다시 시도해 주세요');
    });
  }

  function fillStudioToday() {
    var t = liveToday() || {};
    var pass = t.passage || TODAY.passage || '';
    if (TODAY.date && TODAY.date === t.date && (TODAY.verses || []).length) {
      var lines = TODAY.verses.slice(0, 6).map(function (v) { return cleanVerse(v[1]); });
      applyStudio(pass, lines, '오늘 본문을 쇼츠 스튜디오에 넣었습니다 · 개역개정');
      return;
    }
    var pp = parsePassage(pass);
    if (!pp) { toast('앞에 오늘 본문이 없습니다'); return; }
    var nv = (pp.book.v && pp.book.v[pp.c1 - 1]) || 0;
    fillStudio(pp.a, pp.c1, 1, nv);
  }

  function wireSheet() {
    var el = $('bookSheet');
    if (!el || el.dataset.bound) return;
    el.dataset.bound = '1';
    var scrim = $('sheetScrim');
    if (scrim) scrim.addEventListener('click', closeSheet);
    $('sheetClose').addEventListener('click', closeSheet);
    $('sheetBack').addEventListener('click', function () {
      sheet.part = null;
      sheet.chap = null;
      renderSheet();
    });

    $('sheetBody').addEventListener('click', function (e) {
      var bk = e.target.closest('[data-part]');
      if (bk) { openBookPart(Number(bk.getAttribute('data-part'))); return; }
      var ch = e.target.closest('[data-chap]');
      if (ch) { selectChapValue(Number(ch.getAttribute('data-chap'))); renderSheet(); return; }
      var td = e.target.closest('[data-today]');
      if (td) {
        if (td.getAttribute('data-today') === 'reel') jumpToDay((liveToday() || {}).date);
        else fillStudioToday();
        return;
      }
      var dc = e.target.closest('[data-day]');
      if (dc) jumpToDay(dc.getAttribute('data-day'));
    });

    $('sheetFoot').addEventListener('click', function (e) {
      if (e.target.closest('[data-read]')) { toggleRead(); return; }
      var b = e.target.closest('[data-act]');
      if (!b || b.disabled || !sheet.part || !sheet.chap) return;
      var act = b.getAttribute('data-act');
      if (act === 'studio') {
        fillStudio(sheet.part.a, sheet.chap, sheet.from, sheet.to);
      } else if (act === 'reel') {
        var days = daysForChapter(sheet.part.a, sheet.chap);
        if (days.length) jumpToDay(days[0].date);
      }
    });

    $('sheetFoot').addEventListener('change', function (e) {
      if (e.target.id === 'pickFrom') {
        sheet.from = Number(e.target.value);
        if (sheet.from > sheet.to) { sheet.to = sheet.from; var t2 = $('pickTo'); if (t2) t2.value = String(sheet.to); }
      } else if (e.target.id === 'pickTo') {
        sheet.to = Number(e.target.value);
        if (sheet.to < sheet.from) { sheet.from = sheet.to; var f2 = $('pickFrom'); if (f2) f2.value = String(sheet.from); }
      } else { return; }
      var n = $('pickN');
      if (n) n.textContent = (sheet.to - sheet.from + 1) + '절 선택';
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && sheet.open) closeSheet();
    });
  }

  /* =========================================================
     3. 퀴즈
     ========================================================= */
  function renderQuiz() {
    var chips = $('quizChips');
    var box = $('quizBox');
    if (!chips || !box) return;
    var dates = Object.keys(D.quiz || {}).sort().reverse();
    if (!dates.length) { box.innerHTML = '<p class="note">퀴즈 준비 중입니다.</p>'; return; }

    if (!S.quizSel || dates.indexOf(S.quizSel) === -1) S.quizSel = dates[0];

    function dayOf(d) {
      for (var i = 0; i < S.days.length; i++) if (S.days[i].date === d) return S.days[i];
      return null;
    }

    chips.innerHTML = dates.map(function (d) {
      var day = dayOf(d);
      var label = day ? day.label.replace(/\s*\(.*\)/, '') : d.slice(5).replace('-', '/');
      return '<button type="button" class="chip' + (d === S.quizSel ? ' is-on' : '') + '" role="tab" data-q="' + d + '" aria-selected="' + (d === S.quizSel) + '">' + esc(label) + '</button>';
    }).join('');
    chips.onclick = function (e) {
      var b = e.target.closest('[data-q]');
      if (!b) return;
      S.quizSel = b.getAttribute('data-q');
      renderQuiz();
    };

    var qs = D.quiz[S.quizSel] || [];
    var ans = S.quizAns[S.quizSel] || (S.quizAns[S.quizSel] = {});
    var day = dayOf(S.quizSel);
    var rightN = 0, wrongList = [];
    qs.forEach(function (q, i) {
      if (ans[i] === q.c) rightN++;
      else if (ans[i] != null) wrongList.push({ i: i, q: q });
    });
    var answered = Object.keys(ans).length;

    var html = '<div class="quiz-score">' +
      '<span class="num">' + rightN + '<small> / ' + qs.length + '</small></span>' +
      '<span class="txt"><b>' + esc(day ? day.passage : S.quizSel) + '</b><br>' +
      (answered === qs.length ? (wrongList.length ? '틀린 문제는 아래 오답 복습에 모았습니다' : '모두 맞혔습니다. 말씀이 손에 붙었습니다') : '보기를 눌러 답을 고르세요') +
      '</span></div>';

    html += qs.map(function (q, i) {
      var picked = ans[i];
      var opts = q.a.map(function (label, oi) {
        var cls = 'opt';
        var mark = '';
        if (picked != null) {
          if (oi === q.c) { cls += ' is-right'; mark = '✓'; }
          else if (oi === picked) { cls += ' is-wrong'; mark = '✕'; }
        }
        return '<button type="button" class="' + cls + '" data-q="' + i + '" data-o="' + oi + '"' + (picked != null ? ' disabled' : '') + '>' +
          '<span class="mark" aria-hidden="true">' + mark + '</span><span>' + esc(label) + '</span></button>';
      }).join('');
      return '<div class="q">' +
        '<div class="q-head"><span class="q-num">' + (i + 1) + '</span><p class="q-text">' + esc(q.q) + '</p></div>' +
        '<div class="q-opts">' + opts + '</div>' +
        (picked != null ? '<div class="q-why">' + esc(q.t) + '</div>' : '') +
      '</div>';
    }).join('');

    if (wrongList.length) {
      html += '<div class="section-h"><h3>오답 복습</h3><span>' + wrongList.length + '문항</span></div>' +
        '<div class="card">' + wrongList.map(function (w) {
          return '<p class="q-text" style="margin:0 0 6px">· ' + esc(w.q.q) + '</p>' +
            '<p class="q-why" style="margin:0 0 12px">정답: ' + esc(w.q.a[w.q.c]) + ' — ' + esc(w.q.t) + '</p>';
        }).join('') +
        '<button type="button" class="btn btn-ghost btn-sm" data-retry="1">↺ 오답만 다시 풀기</button></div>';
    }

    box.innerHTML = html;
    box.onclick = function (e) {
      var retry = e.target.closest('[data-retry]');
      if (retry) {
        wrongList.forEach(function (w) { delete S.quizAns[S.quizSel][w.i]; });
        lsSet('br_quiz_ans', S.quizAns);
        renderQuiz();
        return;
      }
      var b = e.target.closest('.opt');
      if (!b || b.disabled) return;
      var qi = Number(b.getAttribute('data-q')), oi = Number(b.getAttribute('data-o'));
      S.quizAns[S.quizSel][qi] = oi;
      lsSet('br_quiz_ans', S.quizAns);
      if (oi === qs[qi].c) toast('정답입니다');
      renderQuiz();
      if (oi === qs[qi].c) {
        var box2 = $('quizBox');
        var el = box2.querySelectorAll('.q-why')[qi];
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    };
  }

  /* =========================================================
     4. 스튜디오
     ========================================================= */
  var studio = {
    raf: 0,
    t0: 0,
    recording: false,
    blobURL: null,
    lastFile: null,
    theme: 'dawn',
    style: 'serif',
    speed: 'normal'
  };

  function fillSelects() {
    var styleSel = $('fStyle'), speedSel = $('fSpeed'), themeRow = $('themeRow');
    if (styleSel) {
      styleSel.innerHTML = Object.keys(D.styles).map(function (k) {
        return '<option value="' + k + '">' + esc(D.styles[k].name) + '</option>';
      }).join('');
      styleSel.value = studio.style;
    }
    if (speedSel) {
      speedSel.innerHTML = Object.keys(D.speeds).map(function (k) {
        return '<option value="' + k + '">' + esc(D.speeds[k].name) + ' · ' + D.speeds[k].total + '초</option>';
      }).join('');
      speedSel.value = studio.speed;
    }
    if (themeRow) {
      themeRow.innerHTML = Object.keys(D.themes).map(function (k) {
        var th = D.themes[k];
        return '<button type="button" class="theme-pick' + (k === studio.theme ? ' is-on' : '') + '" data-theme="' + k + '">' +
          '<span aria-hidden="true">' + th.icon + '</span>' + esc(th.name) + '</button>';
      }).join('');
      themeRow.onclick = function (e) {
        var b = e.target.closest('[data-theme]');
        if (!b) return;
        studio.theme = b.getAttribute('data-theme');
        Array.prototype.forEach.call(themeRow.children, function (c) {
          c.classList.toggle('is-on', c.getAttribute('data-theme') === studio.theme);
        });
      };
    }
  }

  function readForm() {
    var ref = ($('fRef').value || '').trim();
    var title = ($('fTitle').value || '').trim();
    var body = ($('fBody').value || '').replace(/\r/g, '');
    var lines = body.split('\n').map(function (l) { return l.trim(); }).filter(function (l) { return l.length; });
    var style = $('fStyle').value || 'serif';
    var speed = $('fSpeed').value || 'normal';
    var dur = (D.speeds[speed] || D.speeds.normal).total;
    return {
      ref: ref || '본문',
      title: title,
      lines: lines.length ? lines : ['본문을 입력해 주세요'],
      theme: studio.theme,
      style: style,
      speed: speed,
      dur: dur
    };
  }

  function paintPreviewLoop() {
    var cv = $('studioCanvas');
    if (!cv) return;
    var ctx = cv.getContext('2d');
    cancelAnimationFrame(studio.raf);
    studio.t0 = performance.now();
    var cfg = readForm();
    cfg._parts = makeParticles(cfg.ref + cfg.title + cfg.theme, 150);
    function frame(now) {
      if (studio.recording) return;
      var t = (now - studio.t0) / 1000;
      var tt = t % (cfg.dur + 1.6);
      if (tt > cfg.dur) tt = cfg.dur;
      drawScene(ctx, cv.width, cv.height, tt, cfg, cfg.dur);
      var bar = $('prevBar');
      if (bar) bar.style.width = Math.min(100, (tt / cfg.dur) * 100).toFixed(1) + '%';
      studio.raf = requestAnimationFrame(frame);
    }
    studio.raf = requestAnimationFrame(frame);
    var meta = $('prevMeta');
    if (meta) meta.textContent = '9:16 · 1080×1920 · ' + (D.themes[cfg.theme] || {}).name;
    var dEl = $('prevDur');
    if (dEl) dEl.textContent = cfg.dur + '초';
  }

  function pickMime() {
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return '';
    var cands = [
      'video/mp4;codecs=avc1.42E01E',
      'video/mp4',
      'video/webm;codecs=vp9',
      'video/webm;codecs=vp8',
      'video/webm'
    ];
    for (var i = 0; i < cands.length; i++) {
      try { if (MediaRecorder.isTypeSupported(cands[i])) return cands[i]; } catch (e) {}
    }
    return '';
  }

  function setRecUI(on) {
    var badge = $('recBadge');
    if (badge) badge.classList.toggle('is-on', on);
    var btn = $('genBtn');
    if (btn) {
      btn.disabled = on;
      btn.textContent = on ? '● 렌더링 중…' : '🎬 쇼츠 즉시 생성';
    }
  }

  function generate() {
    if (studio.recording) return;
    var cv = $('studioCanvas');
    var video = $('studioVideo');
    if (!cv) return;

    var cfg = readForm();
    var mime = pickMime();

    if (!mime) {
      toast('이 브라우저는 영상 녹화를 지원하지 않습니다 — 아래 방법으로 저장해 보세요');
      var a = document.createElement('a');
      a.href = cv.toDataURL('image/png');
      a.download = 'bible-reels-' + (cfg.ref || 'scene').replace(/[^\w가-힣]+/g, '-') + '.png';
      a.click();
      return;
    }

    studio.recording = true;
    cancelAnimationFrame(studio.raf);
    setRecUI(true);
    if (video) { video.hidden = true; video.removeAttribute('src'); }
    cv.hidden = false;

    var ctx = cv.getContext('2d');
    cfg._parts = cfg._parts || makeParticles(cfg.ref + cfg.title + cfg.theme, 150);
    var dur = cfg.dur;
    var chunks = [];
    var rec;
    try {
      var stream = cv.captureStream(30);
      rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 7000000 });
    } catch (err) {
      studio.recording = false;
      setRecUI(false);
      toast('녹화를 시작하지 못했습니다: ' + err.message);
      return;
    }
    rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };

    var stopped = new Promise(function (resolve) {
      rec.onstop = function () { resolve(); };
    });

    rec.start(120);
    var t0 = performance.now();

    function loop(now) {
      var t = (now - t0) / 1000;
      var tt = Math.min(t, dur);
      drawScene(ctx, cv.width, cv.height, tt, cfg, dur);
      var bar = $('prevBar');
      if (bar) bar.style.width = Math.min(100, (tt / dur) * 100).toFixed(1) + '%';
      if (t < dur + 0.12) {
        requestAnimationFrame(loop);
      }
    }
    requestAnimationFrame(loop);

    setTimeout(function () { try { rec.stop(); } catch (e) {} }, (dur + 0.5) * 1000);

    stopped.then(function () {
      studio.recording = false;
      setRecUI(false);
      if (!chunks.length) { toast('영상을 만들지 못했습니다. 다시 시도해 주세요'); paintPreviewLoop(); return; }
      var type = chunks[0].type || mime;
      var blob = new Blob(chunks, { type: type });
      if (studio.blobURL) URL.revokeObjectURL(studio.blobURL);
      studio.blobURL = URL.createObjectURL(blob);
      var ext = type.indexOf('mp4') !== -1 ? 'mp4' : 'webm';
      studio.lastFile = {
        name: 'bible-reels-' + (cfg.ref || 'scene').replace(/[^\w가-힣]+/g, '-') + '-' + Date.now() + '.' + ext,
        type: type,
        size: blob.size
      };
      if (video) {
        video.src = studio.blobURL;
        video.hidden = false;
        video.controls = true;
        video.loop = true;
        video.play().catch(function () {});
      }
      var dl = $('dlBtn');
      if (dl) {
        dl.href = studio.blobURL;
        dl.download = studio.lastFile.name;
        dl.hidden = false;
      }
      var add = $('addBtn');
      if (add) add.disabled = false;

      var meta = $('prevMeta');
      if (meta) meta.textContent = '생성 완료 · ' + (blob.size / 1048576).toFixed(1) + 'MB · ' + ext.toUpperCase();
      toast('쇼츠가 만들어졌습니다 · ' + (blob.size / 1048576).toFixed(1) + 'MB');
      studio.lastCfg = cfg;
    });
  }

  function addToMyReels() {
    var cv = $('studioCanvas');
    if (!studio.lastCfg) { toast('먼저 쇼츠를 만들어 주세요'); return; }
    var cfg = studio.lastCfg;
    var id = 'my-' + Date.now().toString(36);
    var d = new Date();
    var rec = {
      id: id,
      ref: cfg.ref,
      title: cfg.title,
      lines: cfg.lines,
      theme: cfg.theme,
      style: cfg.style,
      speed: cfg.speed,
      dur: cfg.dur,
      date: TODAY.date || '',
      createdLabel: d.getMonth() + 1 + '월 ' + d.getDate() + '일',
      created: Date.now()
    };
    S.myReels.unshift(rec);
    S.myReels = S.myReels.slice(0, 30);
    try {
      lsSet('br_my_reels', S.myReels);
    } catch (e) {
      S.myReels = S.myReels.slice(0, 5);
      toast('저장 공간이 부족해 최근 5편만 남겼습니다');
    }
    buildFeed();
    setView('reels');
    setTimeout(function () {
      var el = document.querySelector('.reel[data-id="' + id + '"]');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 120);
    toast('내 릴스에 추가했습니다');
  }

  function copyRequest() {
    var cfg = readForm();
    var th = (D.themes[cfg.theme] || {}).name || cfg.theme;
    var st = (D.styles[cfg.style] || {}).name || cfg.style;
    var sp = (D.speeds[cfg.speed] || {}).name || cfg.speed;
    var txt =
      '하베스터, Bible Reels 쇼츠 하나 부탁해.\n\n' +
      '· 장절: ' + cfg.ref + '\n' +
      '· 제목: ' + (cfg.title || '(제목 없음)') + '\n' +
      '· 본문(개역개정):\n' + cfg.lines.join('\n') + '\n' +
      '· 비주얼 테마: ' + th + '\n' +
      '· 자막 스타일: ' + st + ' · 재생 속도: ' + sp + ' (약 ' + cfg.dur + '초)\n\n' +
      '요청: 이 본문을 9:16 1080×1920 세로 영상으로 만들어 줘. ' + th + ' 분위기의 AI 시네마틱 영상에 말씀 자막을 얹고, 일레븐랩스 성우 낭독까지 넣어서. ' +
      '완성본은 hmm-deploy/bible-reels/reels/에 넣고 릴스 피드에 올려 줘.';

    function fallbackCopy() {
      var ta = document.createElement('textarea');
      ta.value = txt;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); toast('요청 문구를 복사했습니다'); }
      catch (e) { toast('복사가 막혔습니다. 문구를 직접 선택해 주세요'); }
      document.body.removeChild(ta);
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () {
        toast('하베스터 AI 쇼츠 요청 문구를 복사했습니다');
      }).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }
  }

  /* =========================================================
     탭 · 라우팅
     ========================================================= */
  function setView(key) {
    if (!key) return;
    S.view = key;
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (t) {
      var on = t.getAttribute('data-view') === key;
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-selected', String(on));
    });
    Array.prototype.forEach.call(document.querySelectorAll('.view'), function (v) {
      v.classList.toggle('is-on', v.id === 'view-' + key);
    });
    if (key === 'reels') {
      var el = S.activeReel;
      var v = el && el.querySelector('video');
      if (v) v.play().catch(function () {});
      if (!el) {
        var first = document.querySelector('.reel');
        if (first) activateReel(first);
      }
    } else {
      stopCanvasReel();
      Array.prototype.forEach.call(document.querySelectorAll('.reel video'), function (v) {
        try { v.pause(); } catch (e) {}
      });
    }
    if (key === 'journey') renderJourney();
    if (key === 'quiz') renderQuiz();
    if (key === 'studio') paintPreviewLoop();
    try { history.replaceState(null, '', '#' + key); } catch (e) {}
  }

  function initTabs() {
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (t) {
      t.addEventListener('click', function () { setView(t.getAttribute('data-view')); });
    });
    /* 주소의 #해시가 바뀌면 그 화면으로 (뒤로/앞으로 포함) */
    window.addEventListener('hashchange', function () {
      var h = (location.hash || '').replace('#', '');
      if (!h) return;
      if (/^20\d\d-\d\d-\d\d$/.test(h)) {
        S.quizSel = h;
        setView('quiz');
        renderQuiz();
      } else if (['reels', 'journey', 'quiz', 'studio'].indexOf(h) !== -1 && h !== S.view) {
        setView(h);
      }
    });
    var sync = $('syncBtn');
    if (sync) {
      sync.addEventListener('click', function () {
        toast('매일성경 최신 본문을 확인합니다…');
        syncDailyWord(true).then(function () {
          toast(S.sync.ok ? '매일성경 최신 본문을 불러왔습니다' : '연동에 실패해 예비 목록을 보여 줍니다');
        });
      });
    }
    var gen = $('genBtn');
    if (gen) gen.addEventListener('click', generate);
    var add = $('addBtn');
    if (add) add.addEventListener('click', addToMyReels);
    var copy = $('copyBtn');
    if (copy) copy.addEventListener('click', copyRequest);
    ['fRef', 'fTitle', 'fBody'].forEach(function (id) {
      var el = $(id);
      if (el) el.addEventListener('input', function () {
        if (!studio.recording) paintPreviewLoop();
      });
    });
    var st = $('fStyle'), sp = $('fSpeed');
    if (st) st.addEventListener('change', function () { studio.style = st.value; if (!studio.recording) paintPreviewLoop(); });
    if (sp) sp.addEventListener('change', function () { studio.speed = sp.value; if (!studio.recording) paintPreviewLoop(); });
  }

  /* =========================================================
     시작
     ========================================================= */
  function boot() {
    fillSelects();
    paintSync();
    buildFeed();
    wireVideoProgress();
    wireSheet();
    renderJourney();
    renderQuiz();
    initTabs();

    var hash = (location.hash || '').replace('#', '');
    if (hash && /^20\d\d-\d\d-\d\d$/.test(hash)) {
      S.quizSel = hash;
      setView('quiz');
      renderQuiz();
    } else if (hash && ['reels', 'journey', 'quiz', 'studio'].indexOf(hash) !== -1) {
      setView(hash);
    } else {
      setView('reels');
    }

    /* 첫 릴스 자동 재생 */
    setTimeout(function () {
      var first = document.querySelector('.reel');
      if (first) activateReel(first);
    }, 260);

    /* 매일성경 자동 연동 */
    syncDailyWord(false);

    /* 글꼴 준비되면 캔버스 다시 */
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        if (S.view === 'studio') paintPreviewLoop();
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
