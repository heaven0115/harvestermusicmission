/* =========================================================
   하베스터 워십플로우 · 움직이는 예배 배경 엔진
   AI 크레딧 0원 — <canvas> 2D 실시간 애니메이션 5종
   (안개 능선 / 아침 햇살 / 따뜻한 보케 / 노을 하늘 / 비 오는 창가)
   내 사진 합성 + 빛 강도 · 색조 · 속도 · 어둡게 조절
   ========================================================= */
(function () {
  'use strict';

  var PRESETS = [
    { id: 'mist', name: '안개 능선', emoji: '🌫️' },
    { id: 'sunrise', name: '아침 햇살', emoji: '🌅' },
    { id: 'bokeh', name: '따뜻한 보케', emoji: '✨' },
    { id: 'sunset', name: '노을 하늘', emoji: '🌇' },
    { id: 'rain', name: '비 오는 창가', emoji: '🌧️' }
  ];

  function clamp(v, a, b) { v = Number(v); if (!isFinite(v)) v = a; return Math.max(a, Math.min(b, v)); }
  function rnd(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  function makeCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.max(2, Math.round(w));
    c.height = Math.max(2, Math.round(h));
    return c;
  }

  /* ── 프리셋별 그리기 ─────────────────────────────────────── */
  function drawMist(ctx, W, H, t) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#06101f');
    g.addColorStop(0.45, '#0d2540');
    g.addColorStop(1, '#1a4258');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    /* 별 */
    for (var s = 0; s < 70; s++) {
      var sx = rnd(s) * W, sy = rnd(s + 300) * H * 0.42;
      var sa = 0.25 + 0.55 * Math.abs(Math.sin(t * (0.5 + rnd(s + 9)) + s));
      ctx.fillStyle = 'rgba(220,235,255,' + (sa * 0.7).toFixed(3) + ')';
      ctx.fillRect(sx, sy, 1.6, 1.6);
    }
    /* 달빛 */
    var mg = ctx.createRadialGradient(W * 0.72, H * 0.2, 0, W * 0.72, H * 0.2, W * 0.28);
    mg.addColorStop(0, 'rgba(190,220,255,0.28)');
    mg.addColorStop(1, 'rgba(190,220,255,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(0, 0, W, H);

    /* 안개 띠 */
    for (var i = 0; i < 9; i++) {
      var span = W + 600;
      var fx = ((t * (10 + i * 4) * (i % 2 ? 1 : -0.7) + i * 220) % span + span) % span - 300;
      var fy = H * (0.42 + i * 0.052) + Math.sin(t * 0.3 + i) * 8;
      var fg = ctx.createRadialGradient(fx, fy, 0, fx, fy, W * 0.24);
      fg.addColorStop(0, 'rgba(170,205,230,0.085)');
      fg.addColorStop(1, 'rgba(170,205,230,0)');
      ctx.save(); ctx.translate(fx, fy); ctx.scale(1, 0.16); ctx.translate(-fx, -fy);
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.arc(fx, fy, W * 0.24, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    /* 겹겹 능선 */
    for (var L = 0; L < 4; L++) {
      var baseY = H * (0.5 + L * 0.13);
      var amp = H * (0.075 + L * 0.02);
      var phase = t * (0.05 + L * 0.012) * (L % 2 ? -1 : 1) + L * 1.9;
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (var x = 0; x <= W; x += Math.max(4, W / 96)) {
        var nx = x / W;
        var y = baseY
          + Math.sin(nx * 3.1 + phase + L) * amp
          + Math.sin(nx * 7.7 + phase * 1.7 + L * 2) * amp * 0.38
          + Math.sin(nx * 15.3 + phase * 0.6) * amp * 0.12;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      var shade = 13 + L * 6;
      ctx.fillStyle = 'hsl(214, 42%, ' + shade + '%)';
      ctx.fill();
    }
    /* 아래쪽 짙은 안개 */
    var bg = ctx.createLinearGradient(0, H * 0.72, 0, H);
    bg.addColorStop(0, 'rgba(8,18,32,0)');
    bg.addColorStop(1, 'rgba(8,18,32,0.72)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, H * 0.72, W, H * 0.28);
  }

  function drawSunrise(ctx, W, H, t) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#081a3a');
    g.addColorStop(0.38, '#1f3a6c');
    g.addColorStop(0.62, '#b8565c');
    g.addColorStop(0.76, '#f08b3c');
    g.addColorStop(0.86, '#ffd48a');
    g.addColorStop(1, '#ffb75e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    var sunX = W * 0.5, sunY = H * (0.69 + Math.sin(t * 0.16) * 0.012), sunR = H * 0.085;
    /* 햇살 */
    ctx.save();
    ctx.translate(sunX, sunY);
    ctx.rotate(t * 0.035);
    for (var r = 0; r < 14; r++) {
      var ang = r * (Math.PI * 2 / 14);
      var len = H * (0.75 + 0.18 * Math.sin(t * 0.4 + r * 1.3));
      var wdt = 0.045 + 0.02 * Math.sin(t * 0.5 + r);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang - wdt) * len, Math.sin(ang - wdt) * len);
      ctx.lineTo(Math.cos(ang + wdt) * len, Math.sin(ang + wdt) * len);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,214,140,0.065)';
      ctx.fill();
    }
    ctx.restore();
    /* 해 */
    var glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, H * 0.6);
    glow.addColorStop(0, 'rgba(255,238,190,0.95)');
    glow.addColorStop(0.08, 'rgba(255,205,110,0.7)');
    glow.addColorStop(0.35, 'rgba(255,170,80,0.22)');
    glow.addColorStop(1, 'rgba(255,150,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sunX, sunY, H * 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff6d8';
    ctx.beginPath(); ctx.arc(sunX, sunY, sunR * (1 + 0.02 * Math.sin(t * 0.9)), 0, Math.PI * 2); ctx.fill();

    /* 구름 띠 */
    for (var c = 0; c < 6; c++) {
      var cx = ((t * (8 + c * 3) + c * W * 0.23) % (W + 500)) - 250;
      var cy = H * (0.3 + c * 0.065);
      var cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, W * 0.2);
      cg.addColorStop(0, 'rgba(255,180,130,' + (0.10 + 0.05 * (c % 2)) + ')');
      cg.addColorStop(1, 'rgba(255,180,130,0)');
      ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 0.22); ctx.translate(-cx, -cy);
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.arc(cx, cy, W * 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    /* 산 실루엣 */
    for (var L = 0; L < 2; L++) {
      var baseY = H * (0.82 + L * 0.08);
      var amp = H * (0.06 - L * 0.02);
      ctx.beginPath(); ctx.moveTo(0, H);
      for (var x = 0; x <= W; x += Math.max(4, W / 80)) {
        var nx = x / W;
        ctx.lineTo(x, baseY + Math.sin(nx * 4.2 + L * 2.1) * amp + Math.sin(nx * 9.3 + L) * amp * 0.4);
      }
      ctx.lineTo(W, H); ctx.closePath();
      ctx.fillStyle = L === 0 ? 'rgba(38,28,48,0.82)' : 'rgba(18,14,30,0.96)';
      ctx.fill();
    }
  }

  function drawBokeh(ctx, W, H, t) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#150c07');
    g.addColorStop(0.55, '#2a1509');
    g.addColorStop(1, '#0b0604');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    var warm = [
      [255, 196, 110], [255, 224, 170], [255, 156, 80], [255, 210, 130], [255, 178, 120]
    ];
    for (var i = 0; i < 30; i++) {
      var r = H * (0.025 + rnd(i + 20) * 0.095);
      var x = rnd(i) * W + Math.sin(t * 0.2 + i) * W * 0.012;
      var speed = 9 + rnd(i + 90) * 20;
      var y = ((rnd(i + 50) * (H + 200) - t * speed) % (H + 200) + (H + 200)) % (H + 200) - 100;
      var col = warm[i % warm.length];
      var base = 0.055 + rnd(i + 70) * 0.085;
      var a = base * (0.65 + 0.35 * Math.sin(t * (0.7 + rnd(i + 33)) + i));
      var rg = ctx.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',' + a.toFixed(3) + ')');
      rg.addColorStop(0.72, 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',' + (a * 0.65).toFixed(3) + ')');
      rg.addColorStop(1, 'rgba(' + col[0] + ',' + col[1] + ',' + col[2] + ',0)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
    /* 떠다니는 작은 먼지 */
    for (var d = 0; d < 46; d++) {
      var dx = ((rnd(d + 400) * W + t * (8 + rnd(d) * 18)) % W);
      var dy = ((rnd(d + 800) * H - t * (4 + rnd(d + 11) * 10)) % H + H) % H;
      ctx.fillStyle = 'rgba(255,225,170,' + (0.10 + 0.20 * Math.abs(Math.sin(t + d))).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(dx, dy, 1 + rnd(d + 5) * 1.6, 0, Math.PI * 2); ctx.fill();
    }
    /* 아래쪽 따뜻한 바람 */
    var vg = ctx.createLinearGradient(0, H * 0.6, 0, H);
    vg.addColorStop(0, 'rgba(10,5,2,0)');
    vg.addColorStop(1, 'rgba(10,5,2,0.55)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, H * 0.6, W, H * 0.4);
  }

  function drawSunset(ctx, W, H, t) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1a1440');
    g.addColorStop(0.32, '#4c2a6e');
    g.addColorStop(0.55, '#a6446f');
    g.addColorStop(0.72, '#e9695a');
    g.addColorStop(0.84, '#ffb05c');
    g.addColorStop(1, '#ffd693');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    /* 별 */
    for (var s = 0; s < 40; s++) {
      var sx = rnd(s + 11) * W, sy = rnd(s + 77) * H * 0.32;
      ctx.fillStyle = 'rgba(255,235,255,' + (0.15 + 0.45 * Math.abs(Math.sin(t * 0.6 + s))).toFixed(3) + ')';
      ctx.fillRect(sx, sy, 1.5, 1.5);
    }
    var sunX = W * 0.52, sunY = H * (0.72 + Math.sin(t * 0.1) * 0.02), sunR = H * 0.1;
    var glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, H * 0.58);
    glow.addColorStop(0, 'rgba(255,238,190,0.95)');
    glow.addColorStop(0.12, 'rgba(255,190,110,0.62)');
    glow.addColorStop(0.5, 'rgba(255,130,90,0.2)');
    glow.addColorStop(1, 'rgba(255,120,80,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sunX, sunY, H * 0.58, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,240,200,0.95)';
    ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2); ctx.fill();

    /* 노을 구름 */
    for (var i = 0; i < 11; i++) {
      var cy = H * (0.18 + i * 0.052);
      var cx = ((t * (6 + i * 2.2) * (i % 2 ? 1 : -1) + i * 310) % (W + 700) + (W + 700)) % (W + 700) - 350;
      var rx = W * (0.14 + rnd(i + 30) * 0.16), ry = H * (0.012 + rnd(i + 60) * 0.02);
      var cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx);
      var top = i < 4;
      cg.addColorStop(0, top ? 'rgba(120,90,180,0.22)' : 'rgba(255,170,130,0.24)');
      cg.addColorStop(1, 'rgba(255,170,130,0)');
      ctx.save(); ctx.translate(cx, cy); ctx.scale(1, ry / rx); ctx.translate(-cx, -cy);
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.arc(cx, cy, rx, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    /* 지평선 언덕 */
    ctx.beginPath(); ctx.moveTo(0, H);
    for (var x = 0; x <= W; x += Math.max(4, W / 80)) {
      var nx = x / W;
      ctx.lineTo(x, H * 0.9 + Math.sin(nx * 3.7 + 1.2) * H * 0.035 + Math.sin(nx * 8.1) * H * 0.012);
    }
    ctx.lineTo(W, H); ctx.closePath();
    ctx.fillStyle = 'rgba(20,12,38,0.94)';
    ctx.fill();
  }

  function drawRain(ctx, W, H, t) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#081521');
    g.addColorStop(0.5, '#122a38');
    g.addColorStop(1, '#080f16');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    /* 창밖 흐릿한 불빛 */
    var lights = [[0.2, 0.7, 0.12, [255, 190, 100]], [0.78, 0.62, 0.16, [255, 170, 90]], [0.5, 0.8, 0.1, [120, 190, 255]], [0.9, 0.42, 0.09, [255, 210, 150]], [0.08, 0.45, 0.08, [160, 200, 255]]];
    lights.forEach(function (L, i) {
      var lx = W * (L[0] + 0.015 * Math.sin(t * 0.2 + i)), ly = H * L[1], lr = W * L[2];
      var lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, lr);
      lg.addColorStop(0, 'rgba(' + L[3].join(',') + ',0.19)');
      lg.addColorStop(1, 'rgba(' + L[3].join(',') + ',0)');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.arc(lx, ly, lr, 0, Math.PI * 2); ctx.fill();
    });

    /* 빗줄기 */
    ctx.lineCap = 'round';
    for (var i = 0; i < 150; i++) {
      var speed = 620 + rnd(i + 5) * 700;
      var x = rnd(i) * (W + 200) - 100;
      var y = ((rnd(i + 40) * (H + 160) + t * speed) % (H + 160)) - 80;
      var len = 18 + rnd(i + 21) * 44;
      var alpha = 0.08 + rnd(i + 61) * 0.22;
      ctx.strokeStyle = 'rgba(200,228,255,' + alpha.toFixed(3) + ')';
      ctx.lineWidth = 0.8 + rnd(i + 81);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - len * 0.22, y + len);
      ctx.stroke();
    }

    /* 유리창 물방울 */
    for (var d = 0; d < 34; d++) {
      var dx = rnd(d + 200) * W;
      var dy = ((rnd(d + 260) * H + t * (6 + rnd(d + 300) * 14)) % H);
      var dr = 2 + rnd(d + 330) * 6;
      var dg = ctx.createRadialGradient(dx - dr * 0.3, dy - dr * 0.35, 0, dx, dy, dr);
      dg.addColorStop(0, 'rgba(235,248,255,0.42)');
      dg.addColorStop(0.5, 'rgba(170,205,235,0.16)');
      dg.addColorStop(1, 'rgba(120,160,200,0.03)');
      ctx.fillStyle = dg;
      ctx.beginPath(); ctx.ellipse(dx, dy, dr * 0.85, dr * 1.15, 0, 0, Math.PI * 2); ctx.fill();
      /* 아래로 흐르는 자국 */
      if (rnd(d + 400) > 0.55) {
        ctx.strokeStyle = 'rgba(200,228,255,0.08)';
        ctx.lineWidth = dr * 0.5;
        ctx.beginPath(); ctx.moveTo(dx, dy); ctx.lineTo(dx + Math.sin(t + d) * 2, dy - dr * 3.2); ctx.stroke();
      }
    }
    /* 창틀 실루엣 */
    ctx.fillStyle = 'rgba(5,10,16,0.55)';
    ctx.fillRect(W * 0.495, 0, W * 0.01, H);
    ctx.fillRect(0, H * 0.36, W, H * 0.008);
    /* 김이 서린 느낌 */
    var fg = ctx.createLinearGradient(0, 0, 0, H * 0.3);
    fg.addColorStop(0, 'rgba(190,220,240,0.10)');
    fg.addColorStop(1, 'rgba(190,220,240,0)');
    ctx.fillStyle = fg;
    ctx.fillRect(0, 0, W, H * 0.3);
  }

  var DRAWERS = { mist: drawMist, sunrise: drawSunrise, bokeh: drawBokeh, sunset: drawSunset, rain: drawRain };

  function drawPhoto(ctx, W, H, state, t, img) {
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    if (!iw || !ih) return false;
    var zoom = 1.06 + 0.035 * Math.sin(t * 0.12);
    var scale = Math.max(W / iw, H / ih) * zoom;
    var dw = iw * scale, dh = ih * scale;
    var dx = (W - dw) / 2 + Math.sin(t * 0.07) * W * 0.012;
    var dy = (H - dh) / 2 + Math.cos(t * 0.05) * H * 0.01;
    ctx.drawImage(img, dx, dy, dw, dh);
    return true;
  }

  /**
   * 한 프레임 그리기
   * state: { preset, photoUrl, photoImg, light(0.3~1.9), hue(-180~180), dim(0~0.9), speed }
   */
  function renderFrame(ctx, W, H, state, t) {
    state = state || {};
    var preset = DRAWERS[state.preset] ? state.preset : 'mist';
    var light = clamp(state.light == null ? 1 : state.light, 0.25, 2);
    var hue = clamp(state.hue == null ? 0 : state.hue, -180, 180);
    var dim = clamp(state.dim == null ? 0.35 : state.dim, 0, 0.92);

    ctx.save();
    ctx.clearRect(0, 0, W, H);
    var filterStr = 'brightness(' + light.toFixed(3) + ') hue-rotate(' + hue.toFixed(1) + 'deg)';
    var hasFilter = typeof ctx.filter === 'string';
    if (hasFilter) ctx.filter = filterStr;

    var drawnPhoto = false;
    if (state.photoImg) {
      try { drawnPhoto = drawPhoto(ctx, W, H, state, t, state.photoImg); } catch (e) { drawnPhoto = false; }
    }
    if (!drawnPhoto) {
      (DRAWERS[preset] || drawMist)(ctx, W, H, t);
    }
    if (hasFilter) ctx.filter = 'none';

    /* 비네트 */
    var vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.max(W, H) * 0.78);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.34)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, W, H);

    /* 어둡게(오버레이) */
    if (dim > 0) {
      ctx.fillStyle = 'rgba(2,5,12,' + dim.toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  /**
   * 애니메이션 컨트롤러
   * @param canvas  대상 캔버스
   * @param getState () => state  (매 프레임 읽음)
   */
  function create(canvas, getState) {
    var raf = 0, last = 0, time = 0, running = false, W = 0, H = 0;
    function resize() {
      var r = canvas.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      var w = Math.max(2, Math.round((r.width || canvas.clientWidth || 640) * dpr));
      var h = Math.max(2, Math.round((r.height || canvas.clientHeight || 360) * dpr));
      /* 큰 화면은 최대 1920 폭으로 제한해 부드럽게 */
      var cap = 1920;
      if (w > cap) { h = Math.round(h * cap / w); w = cap; }
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      W = canvas.width; H = canvas.height;
    }
    function frame(now) {
      if (!running) return;
      if (!last) last = now;
      var dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      var st = getState() || {};
      var sp = st.speed == null ? 1 : clamp(st.speed, 0, 3);
      time += dt * sp;
      resize();
      var ctx = canvas.getContext('2d');
      renderFrame(ctx, W, H, st, time);
      raf = requestAnimationFrame(frame);
    }
    function start() {
      if (running) return;
      running = true; last = 0;
      resize();
      raf = requestAnimationFrame(frame);
    }
    function stop() {
      running = false;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    }
    function drawOnce(tSec) {
      resize();
      renderFrame(canvas.getContext('2d'), W, H, getState() || {}, tSec || 0);
    }
    return { start: start, stop: stop, drawOnce: drawOnce, resize: resize, canvas: canvas };
  }

  /* 이미지 로더 (dataURL → HTMLImageElement, 캐시) */
  var imgCache = {};
  function loadImage(url) {
    if (!url) return Promise.resolve(null);
    if (imgCache[url]) return Promise.resolve(imgCache[url]);
    return new Promise(function (resolve) {
      var im = new Image();
      im.onload = function () { imgCache[url] = im; resolve(im); };
      im.onerror = function () { resolve(null); };
      im.src = url;
    });
  }

  window.WFBackground = {
    PRESETS: PRESETS,
    create: create,
    renderFrame: renderFrame,
    loadImage: loadImage,
    makeCanvas: makeCanvas
  };
})();
