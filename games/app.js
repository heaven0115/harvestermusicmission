/* 교회 레크레이션 게임 · app.js
   정적 웹앱 · localStorage 저장 · 외부 라이브러리 없음 */
(function () {
  "use strict";

  var GAMES = window.CHURCH_GAMES || [];
  var LS = {
    scores: "churchGames.scores.v1",
    sound: "churchGames.sound.v1",
    custom: "churchGames.custom.v1",
    preset: "churchGames.preset.v1",
    presetByGame: "churchGames.timerByGame.v1",
    bingo: "churchGames.bingo.v1"
  };
  var TEAMS = ["A", "B", "C", "D"];

  /* 📱 실시간 폰 퀴즈: ?mode=play 이면 성도님 폰 참여 화면, 기본은 사회자 화면 */
  var QS = (function () { try { return new URLSearchParams(window.location.search || ""); } catch (e) { return null; } })();
  var PLAY = !!(QS && QS.get("mode") === "play");
  var CLOUD = window.GAMES_CLOUD || null;
  var SHARE_BASE = "https://heaven0115.github.io/harvestermusicmission/games/?mode=play";

  /* ---------------------------------------------------------------- helpers */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function shuffleArr(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }
  function read(key, fallback) {
    try { var raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; }
    catch (e) { return fallback; }
  }
  function write(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function syllableCount(s) {
    var m = String(s).match(/[\uac00-\ud7a3]/g);
    return m ? m.length : 0;
  }
  /* 빙고는 엔진을 함께 씁니다: type === "bingo" 또는 id가 bingo로 시작 */
  function isBingoId(id) { return !!id && (id === "bingo" || String(id).indexOf("bingo") === 0); }
  function isBingoGame(g) { return !!(g && (g.type === "bingo" || isBingoId(g.id))); }
  /* 4지선다 터치 게임(보기 4개 중 하나를 탭해 바로 채점) — 기존 choice·emoji_quiz + 2026-12-23 추가 5종 */
  function isChoiceGame(gid) { return gid === "choice" || gid === "emoji_quiz" || gid === "praise_emoji" || gid === "quote" || gid === "assoc" || gid === "nonsense" || gid === "church_trivia"; }
  /* 두뇌 기억력 퀴즈: 짝 하나의 열쇠 값(해시) */
  function memPairKey(p) { return answerHash(p[0] + "=" + p[1]); }
  function memCanonical(pairs) {
    return pairs.map(function (p) { return [p[0], p[1]].sort().join("="); }).sort().join("|");
  }
  var CHO_LIST = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
  function chosungOf(s) {
    var out = "";
    String(s == null ? "" : s).split("").forEach(function (ch) {
      var code = ch.charCodeAt(0) - 0xAC00;
      if (code >= 0 && code <= 11171) out += CHO_LIST.charAt(Math.floor(code / 588));
      else if (/[\u3131-\u318e]/.test(ch)) out += ch;
    });
    return out;
  }
  function shuffledOrder(n) {
    var a = [];
    for (var i = 0; i < n; i++) a.push(i);
    for (var t = 0; t < 12; t++) {
      shuffleArr(a);
      var same = true;
      for (var k = 0; k < n; k++) if (a[k] !== k) { same = false; break; }
      if (!same) break;
    }
    return a;
  }
  function matchCanonical(pairs) {
    return pairs.map(function (p) { return p[0] + "=" + p[1]; }).sort().join("|");
  }
  function matchAnswerHash(pairs) { return answerHash(matchCanonical(pairs)); }
  var toastTimer = null;
  function toast(msg) {
    var el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2000);
  }

  /* ---------------------------------------------------------------- sound */
  var Sound = (function () {
    var ctx = null;
    var on = read(LS.sound, true);
    function ac() {
      if (!ctx) {
        var C = window.AudioContext || window.webkitAudioContext;
        if (!C) return null;
        ctx = new C();
      }
      if (ctx.state === "suspended") { try { ctx.resume(); } catch (e) {} }
      return ctx;
    }
    function tone(freq, dur, type, gain, delay) {
      if (!on) return;
      var c = ac();
      if (!c) return;
      var t0 = c.currentTime + (delay || 0);
      var osc = c.createOscillator();
      var g = c.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain || 0.06, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g); g.connect(c.destination);
      osc.start(t0); osc.stop(t0 + dur + 0.02);
    }
    return {
      isOn: function () { return on; },
      set: function (v) { on = !!v; write(LS.sound, on); },
      toggle: function () { on = !on; write(LS.sound, on); if (on) tone(720, 0.07, "triangle", 0.05); return on; },
      click: function () { tone(640, 0.045, "triangle", 0.035); },
      pop: function () { tone(760, 0.07, "sine", 0.05); tone(1180, 0.08, "sine", 0.035, 0.05); },
      tick: function () { tone(1046, 0.045, "square", 0.025); },
      success: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, 0.16, "sine", 0.07, i * 0.085); }); },
      fail: function () { tone(200, 0.22, "sawtooth", 0.045); tone(150, 0.3, "sawtooth", 0.04, 0.12); },
      buzz: function () { tone(170, 0.55, "sawtooth", 0.07); tone(120, 0.6, "sawtooth", 0.05, 0.05); }
    };
  })();

  /* ---------------------------------------------------------------- timer */
  var TIMER_MIN = 5;
  var TIMER_MAX = 600;
  function clampSec(sec) {
    var n = Math.round(Number(sec));
    if (!isFinite(n) || isNaN(n)) return 30;
    return Math.max(TIMER_MIN, Math.min(TIMER_MAX, n));
  }
  function secLabel(sec) {
    var s = Math.round(sec);
    if (s < 60) return s + "초";
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m + "분" + (r ? " " + r + "초" : "");
  }
  function timerMap() {
    var m = read(LS.presetByGame, null);
    return (m && typeof m === "object") ? m : {};
  }
  var Timer = {
    duration: clampSec(read(LS.preset, 30)),
    remaining: clampSec(read(LS.preset, 30)),
    endAt: 0,
    running: false,
    handle: null,
    lastBeep: -1,
    gameId: null,
    custom: false,
    /* 화면의 숫자 입력칸·칩·게임 안 시작 버튼 글자를 지금 시간에 맞춥니다. */
    syncUI: function () {
      var chips = $$("#timerbar [data-sec]");
      var matched = false;
      chips.forEach(function (b) {
        var on = Number(b.dataset.sec) === Timer.duration;
        if (on) matched = true;
        b.classList.toggle("is-on", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      var input = $("#timer-input");
      if (input && document.activeElement !== input && input.value !== String(Timer.duration)) {
        input.value = String(Timer.duration);
      }
      var custom = $(".timer-custom");
      if (custom && !matched) custom.classList.add("is-on");
      else if (custom) custom.classList.remove("is-on");
      $$("[data-timer-label]").forEach(function (el) {
        el.textContent = "⏱ " + secLabel(Timer.duration) + " 시작";
      });
      /* 게임 화면 안의 시간 표시(줄줄이 말해요 배지·부제)도 함께 맞춥니다. */
      var g = state && state.game;
      if (g && VIEWS && VIEWS[g.id] && (g.id === "relay" || g.id === "charades")) {
        var it = state.items[state.idx];
        var subEl = $("#stage-sub");
        if (subEl && it) subEl.textContent = VIEWS[g.id].sub(it);
        var badge = $("#relay-sec");
        if (badge) badge.textContent = secLabel(Timer.duration) + " 안에";
      }
    },
    /* 시간만 바꿉니다. 돌아가는 중이면 남은 시간은 그대로 둡니다. */
    apply: function (sec, remember) {
      this.duration = clampSec(sec);
      if (!this.running) this.remaining = this.duration;
      if (remember !== false && this.gameId) {
        var map = timerMap();
        map[this.gameId] = this.duration;
        write(LS.presetByGame, map);
        this.custom = true;
      }
      write(LS.preset, this.duration);
      this.syncUI();
      this.paint();
    },
    set: function (sec, remember) {
      this.running = false;
      this.stopLoop();
      this.apply(sec, remember);
      this.remaining = this.duration;
      this.lastBeep = -1;
      this.paint();
    },
    nudge: function (delta) {
      this.set(this.duration + delta);
    },
    /* 게임을 열 때: 그 게임에서 마지막에 고른 시간이 있으면 그대로 씁니다. */
    loadForGame: function (gameId, fallbackSec) {
      this.gameId = gameId || null;
      var map = timerMap();
      var saved = (gameId && typeof map[gameId] === "number") ? map[gameId] : null;
      this.custom = saved !== null;
      this.set(saved === null ? fallbackSec : saved, false);
    },
    reset: function () {
      this.running = false;
      this.stopLoop();
      this.remaining = this.duration;
      this.lastBeep = -1;
      this.paint();
    },
    start: function () {
      if (this.running) return;
      if (this.remaining <= 0.05) this.remaining = this.duration;
      this.endAt = Date.now() + this.remaining * 1000;
      this.running = true;
      this.lastBeep = -1;
      var self = this;
      this.stopLoop();
      this.handle = setInterval(function () { self.step(); }, 100);
      Sound.click();
      this.paint();
    },
    pause: function () {
      if (!this.running) return;
      this.remaining = Math.max(0, (this.endAt - Date.now()) / 1000);
      this.running = false;
      this.stopLoop();
      this.paint();
    },
    toggle: function () { this.running ? this.pause() : this.start(); },
    stopLoop: function () { if (this.handle) { clearInterval(this.handle); this.handle = null; } },
    step: function () {
      var left = (this.endAt - Date.now()) / 1000;
      if (left <= 0) {
        this.remaining = 0;
        this.running = false;
        this.stopLoop();
        this.paint();
        Sound.buzz();
        toast("⏰ 시간 종료!");
        return;
      }
      this.remaining = left;
      var s = Math.ceil(left);
      if (s <= 3 && s !== this.lastBeep) { this.lastBeep = s; Sound.tick(); }
      this.paint();
    },
    paint: function () {
      var bar = $("#timerbar");
      if (!bar) return;
      var left = Math.max(0, this.remaining);
      var mm = Math.floor(left / 60);
      var ss = Math.floor(left % 60);
      $("#timer-time").textContent = pad(mm) + ":" + pad(ss);
      var pct = this.duration > 0 ? Math.max(0, Math.min(100, (left / this.duration) * 100)) : 0;
      $("#timer-fill").style.width = pct + "%";
      bar.classList.toggle("is-running", this.running);
      bar.classList.toggle("is-low", left <= 5.4 && left > 0);
      $("#timer-toggle").textContent = this.running ? "❚❚ 멈춤" : "▶ 시작";
      $$("#timerbar [data-sec]").forEach(function (b) {
        b.classList.toggle("is-on", Number(b.dataset.sec) === Timer.duration);
      });
    }
  };

  /* ---------------------------------------------------------------- state */
  var state = {
    game: null,
    items: [],
    idx: 0,
    revealed: false,
    extra: {},
    scores: read(LS.scores, { A: 0, B: 0, C: 0, D: 0 }),
    custom: read(LS.custom, {})
  };
  TEAMS.forEach(function (t) { if (typeof state.scores[t] !== "number") state.scores[t] = 0; });

  function currentGame() { return state.game; }
  function totalItems() { return GAMES.reduce(function (n, g) { return n + g.items.length; }, 0); }
  function itemsFor(game) {
    var custom = state.custom && state.custom[game.id];
    if (Array.isArray(custom) && custom.length) return custom.slice();
    return game.items.slice();
  }
  function isCustom(game) {
    var c = state.custom && state.custom[game.id];
    return Array.isArray(c) && c.length > 0;
  }

  /* ---------------------------------------------------------------- home */
  function cardHTML(g, i) {
    var isBingo = isBingoGame(g);
    var countLabel = isBingo ? ((g.words || []).length + "낱말") : (g.items.length + "문제");
    return '<a class="game-card tone-' + g.tone + '" href="#/g/' + g.id + '" aria-label="' + esc(g.title) + ', ' + countLabel + '">' +
      '<div class="gc-eyebrow"><span>GAME ' + pad(i + 1) + '</span><span class="gc-count">' + countLabel + '</span></div>' +
      '<div class="gc-body">' +
        '<span class="gc-emoji" aria-hidden="true">' + g.emoji + '</span>' +
        '<h3>' + esc(g.title) + '</h3>' +
        '<p>' + esc(g.tagline) + '</p>' +
      '</div>' +
      '<span class="gc-arrow" aria-hidden="true">→</span>' +
    '</a>';
  }

  function openHome() {
    state.game = null;
    state.items = [];
    document.body.classList.add("has-panel");
    $("#btn-back").hidden = true;
    $("#btn-edit").hidden = true;
    $("#timerbar").hidden = true;
    $("#dock").hidden = true;
    $("#app-title").textContent = "교회 레크레이션 게임";
    $("#app-sub").textContent = GAMES.length + "가지 게임 · " + totalItems() + "문제";
    document.title = "교회 레크레이션 게임 · " + GAMES.length + "종";
    $("#view").className = "view";
    $("#view").innerHTML =
      '<section class="hero">' +
        '<span class="hero-kicker">교회 수련회 · 야유회 · 절기 행사</span>' +
        '<h1>말씀과 웃음이 함께하는<br><em>레크레이션 게임 ' + GAMES.length + '종</em></h1>' +
        '<p class="hero-sub">' + GAMES.length + '가지 게임 · ' + totalItems() + '문제 · 타이머 · 팀 점수판 · 정답 공개까지 한 화면에</p>' +
        '<div class="hero-tips">' +
          '<span><b>⛶ 전체화면</b> 프로젝터에 크게</span>' +
          '<span><b>⏱ 타이머</b> 원하는 시간으로</span>' +
          '<span><b>🏆 점수판</b> A~D팀 자동 저장</span>' +
        '</div>' +
      '</section>' +
      '<section class="grid">' + GAMES.map(cardHTML).join("") + '</section>' +
      '<section class="home-note">' +
        '<h3>이렇게 쓰세요</h3>' +
        '<ul>' +
          '<li>게임을 고르면 바로 시작됩니다. <b>→</b> 다음 문제, <b>←</b> 이전 문제, <b>정답 보기</b>로 답을 공개하세요.</li>' +
          '<li>프로젝터에서는 오른쪽 위 <b>⛶</b>로 전체화면을 켜면 글씨가 더 커집니다. (<b>F</b> 키)</li>' +
          '<li>타이머 시간은 위쪽 <b>15초·30초·60초·2분</b> 단추나 <b>−10초/+10초</b>, <b>초 칸에 직접 입력</b>해서 정합니다(5초~10분). 시간은 게임마다 기억됩니다. <b>▶ 시작</b> 또는 스페이스바로 시작/멈춤.</li>' +
          '<li><b>🏆 점수판</b>에서 팀별 점수를 더하고 빼면 이 기기에 자동 저장됩니다.</li>' +
          '<li><b>📱 실시간 폰 퀴즈</b>를 켜면 성도님이 각자 폰으로 정답을 보내고, 맞힌 순서대로 <b>🏆 실시간 정답자 순위</b>가 이 화면에 뜹니다. (<b>🔗 참여 링크 복사</b>로 링크를 나눠 주세요)</li>' +
          '<li><b>✎ 문제 편집</b>에서 우리 교회에 맞는 문제를 더하거나 고칠 수 있습니다. (이 브라우저에 저장)</li>' +
        '</ul>' +
      '</section>';
    closePanel();
    renderPanel();
    window.scrollTo({ top: 0 });
    quizHomeShown();
  }

  /* ---------------------------------------------------------------- game open */
  function openGame(id) {
    var game = null;
    for (var i = 0; i < GAMES.length; i++) if (GAMES[i].id === id) game = GAMES[i];
    if (!game) { location.hash = "#/"; return; }
    if (isBingoGame(game)) { openBingo(game); return; }
    quizQuestionChanged();
    state.game = game;
    state.items = itemsFor(game);
    /* 🎴 행동 지령 카드: 열 때마다 카드 덱을 섞어, 다음 카드 뽑기가 새 미션이 되게 합니다 */
    if (game.id === "action_card") shuffleArr(state.items);
    state.idx = 0;
    state.revealed = false;
    state.extra = {};
    document.body.classList.add("has-panel");
    $("#btn-back").hidden = false;
    $("#btn-edit").hidden = false;
    $("#timerbar").hidden = false;
    $("#dock").hidden = false;
    $("#app-title").textContent = game.title;
    $("#app-sub").textContent = (isCustom(game) ? "내가 만든 문제 · " : "") + state.items.length + "문제";
    document.title = game.title + " · 교회 레크레이션";
    $("#view").className = "view view-game tone-" + game.tone;
    var relaySec = Number(state.items[0] && state.items[0].sec) || 15;
    Timer.loadForGame(game.id, game.id === "charades" ? 60 : (game.id === "relay" ? relaySec : (game.id === "action_card" ? (relaySec || 20) : 30)));
    renderGame();
    renderPanel();
    window.scrollTo({ top: 0 });
  }

  /* ---------------------------------------------------------------- views */
  var VIEWS = {
    /* 1. 글자수 눈치게임 */
    shadow: {
      sub: function (item) { return item.cat + " · " + item.len + "글자"; },
      body: function (item) {
        var answers = state.revealed
          ? '<div class="answer-box"><h4>이런 답이 있어요</h4><div class="chips">' +
            item.answers.map(function (a) { return '<span class="chip answer">' + esc(a) + '</span>'; }).join("") +
            '</div></div>'
          : "";
        return '<div class="shadow">' +
            '<span class="badge badge-lg">' + esc(item.cat) + '</span>' +
            '<div class="big-num">' + item.len + '<small>글자</small></div>' +
            '<p class="lead">' + item.len + '글자 제시어를 말해 보세요. 이미 나온 말은 다시 쓸 수 없어요.</p>' +
          '</div>' + answers +
          '<div class="judge">' +
            '<input id="judge-input" type="text" placeholder="말한 낱말을 적으면 글자수를 세어 드려요" autocomplete="off" enterkeyhint="done" aria-label="말한 낱말">' +
            '<button class="btn btn-primary" id="judge-btn" type="button">글자수 확인</button>' +
            '<div class="judge-result" id="judge-result" aria-live="polite"></div>' +
          '</div>';
      },
      after: function (item) {
        var input = $("#judge-input");
        var out = $("#judge-result");
        var run = function () {
          var v = input.value.trim();
          if (!v) { input.focus(); return; }
          var n = syllableCount(v);
          if (n === 0) {
            out.className = "judge-result no";
            out.textContent = "한글로 적어 주세요.";
            return;
          }
          if (n === item.len) {
            out.className = "judge-result ok";
            out.textContent = "정답! " + n + "글자입니다. 👏";
            Sound.success();
          } else {
            out.className = "judge-result no";
            out.textContent = "아쉽습니다. " + n + "글자예요. (" + item.len + "글자가 필요해요)";
            Sound.fail();
          }
        };
        if ($("#judge-btn")) $("#judge-btn").addEventListener("click", run);
        if (input) {
          input.addEventListener("keydown", function (e) {
            if (e.key === "Enter") { e.preventDefault(); run(); }
            e.stopPropagation();
          });
        }
      }
    },

    /* 2. 줄줄이 말해요 */
    relay: {
      sub: function (item) { return item.topic + " · " + secLabel(Timer.duration); },
      body: function (item) {
        var ex = state.extra;
        if (typeof ex.relayCount !== "number") ex.relayCount = 0;
        var answers = state.revealed
          ? '<div class="answer-box"><h4>이런 답이 있어요</h4><div class="chips">' +
            item.hint.split(",").map(function (a) { return '<span class="chip answer">' + esc(a.trim()) + '</span>'; }).join("") +
            '</div></div>'
          : "";
        return '<span class="badge badge-lg" id="relay-sec">' + esc(secLabel(Timer.duration)) + ' 안에</span>' +
          '<div class="giant-prompt">' + esc(item.topic) + '</div>' +
          '<p class="lead">팀원이 돌아가며 하나씩! 막히면 거기서 끝납니다.</p>' +
          '<div class="counter">' +
            '<button type="button" data-act="cnt-minus" aria-label="개수 줄이기">−</button>' +
            '<div><b id="relay-count">' + ex.relayCount + '</b><span>개</span></div>' +
            '<button type="button" data-act="cnt-plus" aria-label="개수 늘리기">+</button>' +
          '</div>' +
          '<div class="charade-actions"><button class="btn btn-primary btn-lg" type="button" data-act="start-timer" data-timer-label>⏱ ' + secLabel(Timer.duration) + ' 시작</button></div>' +
          answers;
      }
    },

    /* 3. 이어 말하기 */
    chain: {
      sub: function (item) { return item.kind + (item.ref ? " · " + item.ref : ""); },
      body: function (item) {
        var kindClass = item.kind === "성경" ? "성경 구절" : item.kind;
        return '<span class="badge badge-lg">' + esc(kindClass) + '</span>' +
          '<div class="giant-prompt">' + esc(item.prompt) + '</div>' +
          '<p class="chain-arrow">↓ 이어서 말해 보세요</p>' +
          (state.revealed
            ? '<div class="answer-box"><h4>정답</h4><p class="answer-line">' + esc(item.answer) + '</p>' +
              (item.ref ? '<p class="ref">' + esc(item.ref) + ' (개역개정)</p>' : '') + '</div>'
            : '<p class="lead">앞말을 듣고 뒷말을 맞히는 게임입니다. 정답 보기(<b>R</b>)로 확인하세요.</p>');
      }
    },

    /* 4. 절대음감 */
    pitch: {
      sub: function (item) { return item.dir + " 읽기 · 한 글자만"; },
      body: function (item) {
        var chars = item.text.split("").map(function (c) {
          if (c === " ") return '<span class="pitch-ch space"> </span>';
          var isTarget = state.revealed && c === item.target;
          return '<span class="pitch-ch' + (isTarget ? " is-target" : "") + '">' + esc(c) + '</span>';
        }).join("");
        return '<span class="badge badge-lg">' + esc(item.dir) + ' 읽기</span>' +
          '<div class="pitch-line" aria-label="' + esc(item.text) + '">' + chars + '</div>' +
          (state.revealed
            ? '<div class="answer-box"><h4>바뀐 글자</h4><p class="answer-line">' + esc(item.target) + '</p>' +
              '<p class="ref">“' + esc(item.target) + '”만 ' + esc(item.dir) + ' 읽으면 됩니다.</p></div>'
            : '<p class="lead">문장을 읽되 <b>한 글자만</b> 음을 ' + esc(item.dir === "높게" ? "높여" : "낮춰") + ' 읽습니다. 듣는 사람은 어느 글자인지 맞힙니다.</p>');
      }
    },

    /* 5. 텔레파시 */
    telepathy: {
      sub: function (item) { return "제시어 · 같은 답이면 성공"; },
      body: function (item) {
        return '<span class="badge badge-lg">제시어</span>' +
          '<div class="giant-word">' + esc(item.word) + '</div>' +
          '<p class="lead">팀원이 동시에 떠오르는 단어를 외치거나 같은 동작을 합니다. 답이 같으면 성공!</p>' +
          (state.revealed
            ? '<div class="answer-box"><h4>사람들이 자주 말하는 답</h4><div class="chips">' +
              item.hint.split(",").map(function (a) { return '<span class="chip answer">' + esc(a.trim()) + '</span>'; }).join("") +
              '</div></div>'
            : "") +
          '<div class="award-row"><span>성공한 팀에 점수 주기</span>' +
            TEAMS.map(function (t) { return '<button type="button" data-act="award" data-team="' + t + '">' + t + '팀 +1</button>'; }).join("") +
          '</div>';
      }
    },

    /* 6. 몸으로 말해요 */
    charades: {
      sub: function (item) { return item.cat + " · " + secLabel(Timer.duration); },
      body: function (item) {
        var ex = state.extra;
        if (typeof ex.ok !== "number") ex.ok = 0;
        if (typeof ex.pass !== "number") ex.pass = 0;
        return '<span class="badge badge-lg">' + esc(item.cat) + '</span>' +
          '<div class="giant-word">' + esc(item.word) + '</div>' +
          (state.revealed ? '<p class="lead">힌트: ' + esc(item.tip) + '</p>' : '<p class="lead">한 사람이 몸짓으로 설명하고, 팀이 맞힙니다.</p>') +
          '<div class="round-tally">' +
            '<div><b id="ok-count">' + ex.ok + '</b><span>성공</span></div>' +
            '<div><b id="pass-count">' + ex.pass + '</b><span>패스</span></div>' +
          '</div>' +
          '<div class="charade-actions">' +
            '<button class="btn btn-ok btn-lg" type="button" data-act="ok">✅ 성공 (+1)</button>' +
            '<button class="btn btn-pass btn-lg" type="button" data-act="pass">⏭ 패스</button>' +
            '<button class="btn btn-primary btn-lg" type="button" data-act="start-timer" data-timer-label>⏱ ' + secLabel(Timer.duration) + ' 시작</button>' +
          '</div>';
      }
    },

    /* 7. 행동지령 퀴즈 */
    orders: {
      sub: function (item) { return "9글자 조합 · 숨은 지령"; },
      body: function (item) {
        var ex = state.extra;
        var answer = item.answer.replace(/\s/g, "");
        if (!Array.isArray(ex.pick)) ex.pick = [];
        var slots = answer.split("").map(function (ch, i) {
          var t = ex.pick[i];
          var filled = (typeof t === "number");
          return '<span class="slot' + (filled ? " filled" : "") + '">' +
            (filled ? esc(item.tiles[t]) : "") + '</span>';
        }).join("");
        var tiles = item.tiles.map(function (ch, i) {
          var used = ex.pick.indexOf(i) !== -1;
          return '<button class="tile' + (used ? " is-used" : "") + '" type="button" data-tile="' + i + '"' +
            (used ? ' disabled aria-disabled="true"' : "") + '>' + esc(ch) + '</button>';
        }).join("");
        return '<div class="orders">' +
          '<div class="orders-main">' +
            '<div class="orders-hint">💡 ' + (ex.showHint ? esc(item.hint) : "힌트가 필요하면 아래 <b>힌트</b> 버튼을 누르세요.") + '</div>' +
            '<div class="slots" aria-label="조합한 글자">' + slots + '</div>' +
            '<div class="orders-actions">' +
              '<button class="btn" type="button" data-act="undo">⌫ 한 글자</button>' +
              '<button class="btn" type="button" data-act="clear">↺ 다시</button>' +
              '<button class="btn" type="button" data-act="hint">💡 힌트</button>' +
              '<button class="btn btn-primary" type="button" data-act="check">확인</button>' +
            '</div>' +
            '<div class="orders-msg' + (ex.msgKind ? " " + ex.msgKind : "") + '" id="orders-msg" aria-live="polite">' + esc(ex.msg || "") + '</div>' +
            (state.revealed
              ? '<div class="answer-box"><h4>숨은 지령</h4><p class="answer-line">' + esc(item.answer) + '</p><p class="ref">' + esc(item.note) + '</p></div>'
              : "") +
          '</div>' +
          '<div class="orders-board"><div class="tiles">' + tiles + '</div></div>' +
        '</div>';
      },
      after: function () { /* delegation handles it */ }
    },

    /* 8. 스피드 문장완성 */
    speed: {
      sub: function (item) { return "세로줄 · " + item.rows.length + "줄"; },
      body: function (item) {
        var rows = item.rows.map(function (r) {
          var idx = r.w.indexOf(r.c);
          var word;
          if (idx < 0) {
            word = esc(r.w);
          } else {
            word = esc(r.w.slice(0, idx)) +
              '<span class="br">(</span><span class="hl">' + esc(r.c) + '</span><span class="br">)</span>' +
              esc(r.w.slice(idx + 1));
          }
          return '<div class="speed-row">' +
              '<span class="speed-word">' + word + '</span>' +
              '<span class="speed-mark' + (state.revealed ? " on" : "") + '">' + (state.revealed ? esc(r.c) : "?") + '</span>' +
            '</div>';
        }).join("");
        return '<div class="speed">' + rows + '</div>' +
          (state.revealed
            ? '<div class="speed-answer"><p class="lead">세로줄을 읽으면</p><p class="answer-line">' + esc(item.answer) + '</p><p class="ref">' + esc(item.ref) + '</p></div>'
            : '<p class="lead">괄호 안 글자를 위에서 아래로 이어 읽으면 한 문장이 됩니다. 가장 먼저 외치는 팀이 승리!</p>');
      }
    },

    /* 9. 성경 빈칸 퀴즈 */
    blank: {
      sub: function (item) { return item.ref + " · 빈칸 " + item.answers.length + "개"; },
      body: function (item) {
        var ex = state.extra;
        if (!Array.isArray(ex.picks) || ex.picks.length !== item.answers.length) {
          ex.picks = item.answers.map(function () { return null; });
          ex.bankOn = ex.bankOn || false;
          ex.checked = false;
        }
        var parts = item.verse.split("{}");
        var html = "";
        parts.forEach(function (p, i) {
          html += esc(p);
          if (i < item.answers.length) {
            var bi = ex.picks[i];
            var w = (bi === null || bi === undefined) ? "" : item.bank[bi];
            var cls = "blank";
            if (!w) cls += " empty";
            if (state.revealed) {
              w = item.answers[i];
              cls += " ok";
            } else if (ex.checked && w) {
              cls += (w === item.answers[i] ? " ok" : " no");
            }
            html += '<span class="' + cls + '" data-blank="' + i + '" role="button" tabindex="0" aria-label="빈칸 ' + (i + 1) + '">' +
              (w ? esc(w) : "&nbsp;") + '</span>';
          }
        });
        var bank = ex.bankOn
          ? '<div class="bank">' + item.bank.map(function (w, i) {
              var used = ex.picks.indexOf(i) !== -1;
              return '<button type="button" data-word="' + i + '"' + (used ? ' class="used" disabled' : '') + '>' + esc(w) + '</button>';
            }).join("") + '</div>'
          : '<p class="lead">기억나는 대로 말해 보세요. 단어가 필요하면 <b>보기</b>를 누르세요.</p>';
        return '<div class="blank-head"><span class="badge badge-lg">' + esc(item.ref) + '</span><span class="blank-tag">개역개정</span></div>' +
          '<p class="verse">' + html + '</p>' +
          bank +
          '<div class="blank-actions">' +
            '<button class="btn" type="button" data-act="bank-toggle">' + (ex.bankOn ? "보기 숨기기" : "보기") + '</button>' +
            '<button class="btn" type="button" data-act="blank-reset">↺ 다시</button>' +
            '<button class="btn btn-primary" type="button" data-act="blank-check">확인</button>' +
          '</div>' +
          '<div class="blank-msg' + (ex.msgKind ? " " + ex.msgKind : "") + '" id="blank-msg" aria-live="polite">' + esc(ex.msg || "") + '</div>';
      }
    },

    /* 10. ⭕❌ 성경 O/X 퀴즈 (어른용 터치) */
    ox: {
      sub: function (item) { return "O/X · " + (item.ref || "성경"); },
      body: function (item) {
        var ans = item.a
          ? '<div class="ox-answer is-o"><span class="ox-big">⭕</span><b>맞다 (O)</b></div>'
          : '<div class="ox-answer is-x"><span class="ox-big">❌</span><b>아니다 (X)</b></div>';
        return '<span class="badge badge-lg">⭕ 맞다 / ❌ 아니다</span>' +
          '<div class="giant-prompt ox-q">' + esc(item.q) + '</div>' +
          (state.revealed
            ? ans + '<div class="answer-box"><h4>정답 · ' + (item.a ? "O" : "X") + '</h4>' +
                '<p class="answer-line">' + esc(item.note) + '</p>' +
                '<p class="ref">' + esc(item.ref) + ' (개역개정)</p></div>'
            : '<p class="lead">성도님 폰에 <b>⭕ 맞다 / ❌ 아니다</b> 두 버튼이 뜹니다. 탭 한 번으로 바로 채점! 정답 공개는 <b>정답 보기 (R)</b>.</p>');
      }
    },

    /* 11. 🔢 성경 터치 사지선다 (어른용 터치) */
    choice: {
      sub: function (item) { return "4지선다 · " + (item.ref || "성경"); },
      body: function (item) { return choiceHostHTML(item, ""); }
    },

    /* 12. 🃏 성경 짝맞추기 터치 (어른용 터치) */
    match: {
      sub: function (item) { return (item.title || "4쌍 짝맞추기") + " · " + item.pairs.length + "쌍"; },
      body: function (item) {
        var n = item.pairs.length;
        if (!Array.isArray(state.extra.matchOrder) || state.extra.matchOrder.length !== n) state.extra.matchOrder = shuffledOrder(n);
        var order = state.extra.matchOrder;
        var ll = item.leftLabel || "왼쪽", rl = item.rightLabel || "오른쪽";
        var lefts = item.pairs.map(function (p) { return '<span class="match-chip is-left">' + esc(p[0]) + '</span>'; }).join("");
        var rights = order.map(function (k) { return '<span class="match-chip is-right">' + esc(item.pairs[k][1]) + '</span>'; }).join("");
        var answer = state.revealed
          ? '<div class="answer-box"><h4>정답 짝</h4>' +
            item.pairs.map(function (p) { return '<p class="match-pair"><b>' + esc(p[0]) + '</b><span>↔</span>' + esc(p[1]) + '</p>'; }).join("") +
            '<p class="ref">' + esc(item.note || "") + '</p></div>'
          : '<p class="lead">성도님 폰에서 왼쪽 타일을 누르고 짝이 맞는 오른쪽 타일을 누르면 한 쌍이 잠깁니다. 4쌍을 모두 맞히면 자동으로 순위 등록!</p>';
        return '<span class="badge badge-lg">🃏 4쌍 짝맞추기 · ' + esc(item.title || "") + '</span>' +
          '<div class="match-board">' +
            '<div class="match-col"><h5>' + esc(ll) + '</h5>' + lefts + '</div>' +
            '<div class="match-col"><h5>' + esc(rl) + '</h5>' + rights + '</div>' +
          '</div>' + answer;
      }
    },

    /* 13. 🔠 성경 초성 퀴즈 (청장년) */
    chosung: {
      sub: function (item) { return (item.cat || "성경 초성") + " · " + item.answer.replace(/\s/g, "").length + "글자"; },
      body: function (item) {
        var tiles = item.chosung.split("").map(function (c) { return '<span class="cho-tile">' + esc(c) + '</span>'; }).join("");
        return '<span class="badge badge-lg">' + esc(item.cat || "성경 초성") + ' · ' + item.answer.replace(/\s/g, "").length + '글자</span>' +
          '<div class="cho-line" aria-label="초성 ' + esc(item.chosung.split("").join(" ")) + '">' + tiles + '</div>' +
          '<p class="cho-hint">💡 ' + esc(item.hint) + (item.ref ? ' · ' + esc(item.ref) : '') + '</p>' +
          (state.revealed
            ? '<div class="answer-box"><h4>정답</h4><p class="answer-line">' + esc(item.answer) + '</p>' +
              (item.ref ? '<p class="ref">' + esc(item.ref) + ' (개역개정)</p>' : '') + '</div>'
            : '<p class="lead">폰에서 초성을 보고 답을 입력합니다. 정확히 맞히면 선착순 순위 등록!</p>');
      }
    },

    /* 14. 😂 성경 이모지 퀴즈 (청장년 · 4지선다 터치) */
    emoji_quiz: {
      sub: function (item) { return "이모지 퀴즈 · 4지선다"; },
      body: function (item) {
        var top = '<div class="emoji-stage" aria-label="이모지 조합">' + esc(item.emoji) + '</div>' +
          (item.hint ? '<p class="lead emoji-hint">💡 ' + esc(item.hint) + '</p>' : '');
        return top + choiceHostHTML(item, "", true);
      }
    },

    /* 15. ⚡ 성경 타임라인 순서 터치 (청장년) */
    timeline: {
      sub: function (item) { return (item.title || "성경 역사") + " · 4개 사건"; },
      body: function (item) {
        var n = item.events.length;
        if (!Array.isArray(state.extra.tlOrder) || state.extra.tlOrder.length !== n) state.extra.tlOrder = shuffledOrder(n);
        var order = state.extra.tlOrder;
        if (state.revealed) {
          return '<span class="badge badge-lg">⚡ ' + esc(item.title || "") + '</span>' +
            '<div class="tl-host-list">' + item.events.map(function (ev, i) {
              return '<div class="tl-host-card is-correct"><span class="tl-host-num">' + (i + 1) + '</span><span>' + esc(ev) + '</span></div>';
            }).join("") + '</div>' +
            (item.ref ? '<p class="ref tl-host-ref">' + esc(item.ref) + '</p>' : '');
        }
        return '<span class="badge badge-lg">⚡ ' + esc(item.title || "") + '</span>' +
          '<div class="tl-host-list">' + order.map(function (k) {
            return '<div class="tl-host-card"><span class="tl-host-dot">•</span><span>' + esc(item.events[k]) + '</span></div>';
          }).join("") + '</div>' +
          '<p class="lead">성도님 폰에 사건 4개가 뒤섞여 나옵니다. 일어난 순서대로 <b>1 → 2 → 3 → 4</b> 탭하면 자동 채점·선착순 순위 등록!</p>';
      }
    },

    /* 20. 🎶 찬양 이모지 퀴즈 (4지선다 터치) */
    praise_emoji: {
      sub: function (item) { return "찬양 이모지 · 4지선다"; },
      body: function (item) {
        var top = '<div class="emoji-stage" aria-label="찬양 이모지 조합">' + esc(item.emoji) + '</div>' +
          (item.hint ? '<p class="lead emoji-hint">💡 ' + esc(item.hint) + '</p>' : '');
        return top + choiceHostHTML(item, "", true);
      }
    },

    /* 21. 💬 성경인물 명대사 퀴즈 (4지선다 터치) */
    quote: {
      sub: function () { return "명대사 · 4지선다"; },
      body: function (item) {
        return '<span class="badge badge-lg">💬 이 말을 한 사람은?</span>' +
          '<blockquote class="quote-stage"><span class="quote-mark" aria-hidden="true">“</span>' + esc(item.quote) + '<span class="quote-mark" aria-hidden="true">”</span></blockquote>' +
          choiceHostHTML(item, "", true);
      }
    },

    /* 22. 🔍 성경책 연상 퀴즈 (4지선다 터치) */
    assoc: {
      sub: function (item) { return "연상 낱말 " + (item.clues || []).length + "개 · 성경책"; },
      body: function (item) {
        var clues = '<div class="clue-wrap">' + (item.clues || []).map(function (c, i) {
          return '<span class="clue-chip"><i>' + (i + 1) + '</i>' + esc(c) + '</span>';
        }).join("") + '</div>';
        return '<span class="badge badge-lg">🔍 이 성경책은?</span>' + clues + choiceHostHTML(item, "", true);
      }
    },

    /* 23. 🤪 교회 넌센스퀴즈 (4지선다 터치) */
    nonsense: {
      sub: function () { return "넌센스 · 4지선다"; },
      body: function (item) { return choiceHostHTML(item, "", true); }
    },

    /* 24. ⛪ 교회 상식 퀴즈 (4지선다 터치) */
    church_trivia: {
      sub: function () { return "교회 상식 · 4지선다"; },
      body: function (item) { return choiceHostHTML(item, "", true); }
    },

    /* 25. 🎴 행동 지령 카드 뽑기 (지령 카드 + 타이머) */
    action_card: {
      sub: function (item) { return (item.cat || "지령") + " · " + secLabel(Number(item.sec) || 20); },
      body: function (item) {
        var sec = Number(item.sec) || 20;
        return '<div class="directive">' +
          '<div class="directive-top"><span class="badge badge-lg">🎴 ' + esc(item.cat || "행동 지령") + '</span>' +
            '<span class="directive-no">지령 카드 ' + (state.idx + 1) + ' / ' + state.items.length + '</span></div>' +
          '<div class="directive-card"><span class="directive-corner" aria-hidden="true">🎴</span>' +
            '<p class="directive-lead">지금 바로 이 지령을 수행하세요!</p>' +
            '<div class="giant-word directive-word">' + esc(item.mission) + '</div>' +
            '<p class="directive-time">⏱ ' + secLabel(sec) + ' 안에</p></div>' +
          '<div class="charade-actions">' +
            '<button class="btn btn-primary btn-lg" type="button" data-act="start-timer" data-sec="' + sec + '">⏱ ' + secLabel(sec) + ' 시작</button>' +
            '<button class="btn btn-lg" type="button" data-act="draw-card">🎴 다음 지령 카드 뽑기</button>' +
          '</div>' +
          (state.revealed
            ? '<div class="answer-box"><h4>지령 팁</h4><p class="answer-line">' + esc(item.tip || "") + '</p></div>'
            : '<p class="lead">성도님 폰에도 같은 지령 카드가 뜽니다. 수행을 마친 성도님이 폰의 <b>✅ 완료!</b>를 누르면 순위판에 도착 순서대로 올라갑니다.</p>') +
        '</div>';
      }
    },

    /* 26. 🧠 두뇌 기억력 퀴즈 (카드 6쌍 뒤집어 맞히기) */
    memory_game: {
      sub: function (item) { return (item.theme || "기억력") + " · " + (item.pairs || []).length + "쌍"; },
      body: function (item) {
        var n = (item.pairs || []).length * 2;
        var backs = "";
        for (var i = 0; i < n; i++) backs += '<span class="mem-back" aria-hidden="true">?</span>';
        var pairs = state.revealed
          ? '<div class="answer-box"><h4>이번 판의 짝</h4><div class="chips">' + (item.pairs || []).map(function (p) {
              return '<span class="chip answer">' + esc(p[0]) + ' ↔ ' + esc(p[1]) + '</span>';
            }).join("") + '</div>' + (item.note ? '<p class="ref">' + esc(item.note) + '</p>' : '') + '</div>'
          : '';
        return '<span class="badge badge-lg">🧠 ' + esc(item.theme || "기억력") + ' · ' + (item.pairs || []).length + '쌍</span>' +
          '<div class="mem-board-host" aria-label="뒤집힌 카드 ' + n + '장">' + backs + '</div>' +
          (state.revealed ? pairs
            : '<p class="lead">성도님 폰에 카드 ' + n + '장이 섞여 나옵니다. 두 장씩 뒤집어 <b>' + (item.pairs || []).length + '쌍</b>을 모두 맞히면 자동으로 순위 등록! 정답 보기(<b>R</b>)로 짝을 확인하세요.</p>');
      }
    }
  };

  function choiceHostHTML(item, extraTop, compact) {
    var opts = item.options.map(function (o, i) {
      var cls = "choice-opt";
      if (state.revealed && i === item.answer) cls += " is-answer";
      if (state.revealed && i !== item.answer) cls += " is-dim";
      return '<div class="' + cls + '"><b>' + (i + 1) + '</b><span>' + esc(o) + '</span>' +
        (state.revealed && i === item.answer ? '<em>정답</em>' : '') + '</div>';
    }).join("");
    var q = item.q ? '<div class="giant-prompt choice-q">' + esc(item.q) + '</div>' : "";
    return (extraTop || "") + q +
      '<div class="choice-grid' + (compact ? " is-compact" : "") + '">' + opts + '</div>' +
      (state.revealed
        ? '<div class="answer-box"><h4>정답은 ' + (item.answer + 1) + '번 · ' + esc(item.options[item.answer]) + '</h4>' +
          (item.ref ? '<p class="ref">' + esc(item.ref) + (item.refPlain ? '' : ' (개역개정)') + '</p>' : '') +
          (item.note ? '<p class="answer-line">' + esc(item.note) + '</p>' : '') + '</div>'
        : '<p class="lead">성도님 폰의 1~4번 큰 카드를 탭하면 바로 채점·순위 등록!</p>');
  }

  /* ---------------------------------------------------------------- render */
  function renderGame() {
    var game = state.game;
    if (!game) return;
    if (isBingoGame(game)) { renderBingoHost(); quizAfterRender(); return; }
    var view = VIEWS[game.id];
    if (!state.items.length) {
      $("#view").innerHTML = '<p class="lead">문제가 없습니다. <b>✎ 문제 편집</b>에서 문제를 추가해 주세요.</p>';
      return;
    }
    if (state.idx >= state.items.length) state.idx = 0;
    if (state.idx < 0) state.idx = state.items.length - 1;
    var item = state.items[state.idx];
    $("#view").innerHTML =
      '<div class="stage-wrap">' +
        '<section class="stage tone-' + game.tone + '">' +
          '<header class="stage-head">' +
            '<span class="stage-emoji" aria-hidden="true">' + game.emoji + '</span>' +
            '<div class="stage-titles"><h2>' + esc(game.title) + '</h2><p id="stage-sub">' + esc(view.sub(item)) + '</p></div>' +
            '<span class="stage-count">' + (state.idx + 1) + ' / ' + state.items.length + '</span>' +
          '</header>' +
          '<div class="stage-body">' + view.body(item) + '</div>' +
        '</section>' +
        '<p class="stage-howto">' + esc(game.howto) + '</p>' +
      '</div>';
    if (view.after) view.after(item);
    renderDock();
    quizAfterRender();
  }

  function renderDock() {
    var revealLabel = state.revealed ? "정답 숨기기" : "정답 보기";
    $("#dock-inner").innerHTML =
      '<div class="dock-nav">' +
        '<button class="ibtn" type="button" data-act="prev" title="이전 문제 (←)" aria-label="이전 문제">←</button>' +
        '<button class="ibtn" type="button" data-act="next" title="다음 문제 (→)" aria-label="다음 문제">→</button>' +
        '<button class="ibtn" type="button" data-act="shuffle" title="순서 섞기 (S)" aria-label="순서 섞기">🔀</button>' +
      '</div>' +
      '<button class="btn btn-reveal dock-reveal" type="button" data-act="reveal">' + revealLabel + '<kbd>R</kbd></button>' +
      '<button class="dock-score" type="button" data-act="panel" title="점수판 열기" aria-label="점수판 열기">' +
        TEAMS.map(function (t) { return '<span><i>' + t + '</i><b>' + state.scores[t] + '</b></span>'; }).join("") +
      '</button>';
  }

  /* 줄줄이 말해요처럼 문제마다 권장 시간이 다른 게임은,
     사용자가 직접 시간을 고르지 않았을 때만 문제의 시간을 따라갑니다.
     새 문제로 넘어가면 타이머는 정해 둔 시간으로 되돌립니다(돌아가는 중이면 그대로). */
  function syncItemTimer() {
    if (!state.game) return;
    if (state.game.id === "relay" && !Timer.custom) {
      var it = state.items[state.idx];
      Timer.apply(Number(it && it.sec) || 15, false);
    }
    if (state.game.id === "action_card" && !Timer.custom) {
      var itc = state.items[state.idx];
      Timer.apply(Number(itc && itc.sec) || 20, false);
    }
    if (!Timer.running) Timer.reset();
  }

  function next() {
    if (!state.game || isBingoGame(state.game)) return;
    state.revealed = false;
    state.extra = {};
    state.idx = state.idx + 1;
    if (state.idx >= state.items.length) { state.idx = 0; toast("마지막 문제였습니다. 처음으로 돌아갑니다."); }
    quizQuestionChanged();
    syncItemTimer();
    Sound.click();
    renderGame();
  }
  function prev() {
    if (!state.game || isBingoGame(state.game)) return;
    state.revealed = false;
    state.extra = {};
    state.idx = state.idx - 1;
    if (state.idx < 0) { state.idx = state.items.length - 1; toast("마지막 문제로 이동했습니다."); }
    quizQuestionChanged();
    syncItemTimer();
    Sound.click();
    renderGame();
  }
  function shuffleItems() {
    if (!state.game || isBingoGame(state.game)) return;
    shuffleArr(state.items);
    state.idx = 0;
    state.revealed = false;
    state.extra = {};
    quizQuestionChanged();
    syncItemTimer();
    Sound.pop();
    toast("문제 순서를 섞었습니다.");
    renderGame();
  }
  function toggleReveal() {
    if (!state.game || isBingoGame(state.game)) return;
    state.revealed = !state.revealed;
    Sound.pop();
    renderGame();
  }
  function go(delta) { delta > 0 ? next() : prev(); }

  /* ---------------------------------------------------------------- panel */
  function renderPanel() {
    var panel = $("#panel");
    panel.innerHTML =
      '<div class="panel-inner">' +
        '<div class="panel-head"><h3>🏆 팀 점수판</h3>' +
          '<button class="btn" type="button" data-act="score-reset" style="padding:6px 12px;font-size:.78rem">초기화</button>' +
          '<button class="ibtn panel-close" type="button" data-act="panel-close" aria-label="점수판 닫기">✕</button>' +
        '</div>' +
        '<div class="teams">' +
          TEAMS.map(function (t) {
            return '<div class="team" data-team="' + t + '">' +
              '<span class="team-dot" aria-hidden="true"></span>' +
              '<span class="team-name">' + t + '팀</span>' +
              '<button class="step" type="button" data-act="score-minus" data-team="' + t + '" aria-label="' + t + '팀 1점 빼기">−</button>' +
              '<span class="team-score" aria-live="polite">' + state.scores[t] + '</span>' +
              '<button class="step plus" type="button" data-act="score-plus" data-team="' + t + '" aria-label="' + t + '팀 1점 더하기">+</button>' +
            '</div>';
          }).join("") +
        '</div>' +
        '<div class="panel-foot">' +
          '<p>점수는 이 기기에 자동 저장됩니다. 다음에 열어도 그대로 남아 있어요.</p>' +
          '<div class="keys">' +
            '<div><kbd>Space</kbd><span>타이머 시작 / 멈춤</span></div>' +
            '<div><kbd>←</kbd><kbd>→</kbd><span>이전 / 다음 문제</span></div>' +
            '<div><kbd>R</kbd><span>정답 보기</span></div>' +
            '<div><kbd>S</kbd><span>문제 섞기</span></div>' +
            '<div><kbd>F</kbd><span>전체화면</span></div>' +
          '</div>' +
        '</div>' +
      '</div>';
  }
  function openPanel() {
    $("#panel").classList.add("is-open");
    $("#scrim").hidden = false;
    document.body.classList.add("panel-open");
  }
  function closePanel() {
    $("#panel").classList.remove("is-open");
    $("#scrim").hidden = true;
    document.body.classList.remove("panel-open");
  }
  function addScore(team, delta) {
    if (TEAMS.indexOf(team) === -1) return;
    state.scores[team] = Math.max(0, (state.scores[team] || 0) + delta);
    write(LS.scores, state.scores);
    renderPanel();
    renderDock();
    delta > 0 ? Sound.pop() : Sound.click();
  }

  /* ---------------------------------------------------------------- actions */
  function onAction(act, el) {
    var game = state.game;
    if (!game && act !== "panel" && act !== "panel-close" && act !== "score-plus" && act !== "score-minus" && act !== "score-reset" && act !== "quiz-clear") return;
    var item = state.items[state.idx];
    switch (act) {
      case "prev": prev(); return;
      case "next": next(); return;
      case "shuffle": shuffleItems(); return;
      case "reveal": toggleReveal(); return;
      case "panel": openPanel(); return;
      case "panel-close": closePanel(); return;
      case "score-plus": addScore(el.dataset.team, 1); return;
      case "score-minus": addScore(el.dataset.team, -1); return;
      case "score-reset":
        TEAMS.forEach(function (t) { state.scores[t] = 0; });
        write(LS.scores, state.scores);
        renderPanel(); renderDock();
        toast("점수를 모두 0으로 되돌렸습니다.");
        Sound.click();
        return;
      case "award":
        addScore(el.dataset.team, 1);
        toast(el.dataset.team + "팀 +1점!");
        return;
      case "start-timer":
        if (el.dataset.sec) Timer.set(Number(el.dataset.sec));
        else Timer.reset();
        Timer.start();
        return;
      case "cnt-plus":
        state.extra.relayCount = (state.extra.relayCount || 0) + 1;
        Sound.pop();
        renderGame();
        return;
      case "cnt-minus":
        state.extra.relayCount = Math.max(0, (state.extra.relayCount || 0) - 1);
        Sound.click();
        renderGame();
        return;
      case "ok":
        state.extra.ok = (state.extra.ok || 0) + 1;
        Sound.success();
        toast("성공! 다음 단어로 넘어갑니다.");
        state.revealed = false;
        state.idx = (state.idx + 1) % state.items.length;
        renderGame();
        return;
      case "pass":
        state.extra.pass = (state.extra.pass || 0) + 1;
        Sound.click();
        state.revealed = false;
        state.idx = (state.idx + 1) % state.items.length;
        renderGame();
        return;
      case "hint":
        state.extra.showHint = true;
        Sound.click();
        renderGame();
        return;
      case "undo":
        if (Array.isArray(state.extra.pick) && state.extra.pick.length) state.extra.pick.pop();
        state.extra.msg = "";
        state.extra.msgKind = "";
        Sound.click();
        renderGame();
        return;
      case "clear":
        state.extra.pick = [];
        state.extra.msg = "";
        state.extra.msgKind = "";
        Sound.click();
        renderGame();
        return;
      case "check": checkOrders(item); return;
      case "bank-toggle":
        state.extra.bankOn = !state.extra.bankOn;
        Sound.click();
        renderGame();
        return;
      case "blank-reset":
        state.extra.picks = item.answers.map(function () { return null; });
        state.extra.checked = false;
        state.extra.msg = "";
        state.extra.msgKind = "";
        Sound.click();
        renderGame();
        return;
      case "blank-check": checkBlank(item); return;
      case "quiz-clear": quizClearRanks(); return;
      case "bingo-draw": bingoDraw(); return;
      case "bingo-restart": bingoRestart(); return;
      case "bingo-size": bingoSetSize(Number(el.dataset.size)); return;
      case "bingo-target": bingoSetTarget(Number(el.dataset.lines)); return;
      case "draw-card":
        Sound.pop();
        next();
        toast("🎴 새 지령 카드를 뽑았습니다.");
        return;
      default: return;
    }
  }

  function checkOrders(item) {
    var ex = state.extra;
    var answer = item.answer.replace(/\s/g, "");
    var picked = (ex.pick || []).map(function (i) { return item.tiles[i]; }).join("");
    if (picked.length < answer.length) {
      ex.msg = "글자를 더 골라 보세요. (" + picked.length + "/" + answer.length + ")";
      ex.msgKind = "no";
      Sound.fail();
      renderGame();
      return;
    }
    if (picked === answer) {
      ex.msg = "정답입니다! 🎉 " + item.answer;
      ex.msgKind = "ok";
      Sound.success();
      renderGame();
    } else {
      ex.msg = "아쉽습니다. 다시 조합해 보세요.";
      ex.msgKind = "no";
      Sound.fail();
      renderGame();
      var slots = $(".slots");
      if (slots) {
        slots.classList.add("shake");
        setTimeout(function () { slots.classList.remove("shake"); }, 360);
      }
    }
  }

  function checkBlank(item) {
    var ex = state.extra;
    var picks = ex.picks || [];
    var filled = picks.filter(function (p) { return p !== null && p !== undefined; }).length;
    if (filled < item.answers.length) {
      ex.msg = "빈칸 " + (item.answers.length - filled) + "개가 남았습니다.";
      ex.msgKind = "no";
      Sound.fail();
      renderGame();
      return;
    }
    var correct = picks.every(function (bi, i) { return item.bank[bi] === item.answers[i]; });
    ex.checked = true;
    if (correct) {
      ex.msg = "모두 정답입니다! 🎉";
      ex.msgKind = "ok";
      Sound.success();
    } else {
      ex.msg = "빨간 빈칸을 다시 확인해 보세요.";
      ex.msgKind = "no";
      Sound.fail();
    }
    renderGame();
  }

  /* ---------------------------------------------------------------- editor */
  var VALIDATORS = {
    shadow: function (it) {
      return typeof it.cat === "string" && it.cat.length > 0 &&
        Number(it.len) > 0 &&
        Array.isArray(it.answers) && it.answers.length > 0 &&
        it.answers.every(function (a) {
          return typeof a === "string" && syllableCount(a) === Number(it.len);
        }) ? "" : "각 답의 글자수가 len과 같아야 합니다. (예: len 2 → 모세, 다윗)";
    },
    relay: function (it) {
      return typeof it.topic === "string" && it.topic.length > 0 && Number(it.sec) > 0 && typeof it.hint === "string"
        ? "" : "topic, sec(초), hint(쉼표로 구분한 예시)가 필요합니다.";
    },
    chain: function (it) {
      return typeof it.prompt === "string" && it.prompt.length > 0 && typeof it.answer === "string" && it.answer.length > 0
        ? "" : "prompt(앞말)와 answer(뒷말)가 필요합니다.";
    },
    pitch: function (it) {
      return typeof it.text === "string" && typeof it.target === "string" && it.target.length === 1 && it.text.indexOf(it.target) !== -1
        ? "" : "text 안에 target 글자가 들어 있어야 합니다. dir은 '높게' 또는 '낮게'.";
    },
    telepathy: function (it) {
      return typeof it.word === "string" && it.word.length > 0 && typeof it.hint === "string"
        ? "" : "word(제시어)와 hint(쉼표로 구분한 예시 답)가 필요합니다.";
    },
    charades: function (it) {
      return typeof it.word === "string" && it.word.length > 0 && typeof it.cat === "string"
        ? "" : "word(제시어)와 cat(분류)가 필요합니다.";
    },
    orders: function (it) {
      var ok = typeof it.answer === "string" && it.answer.length > 0 &&
        Array.isArray(it.tiles) && it.tiles.length === 9 &&
        it.tiles.every(function (t) { return typeof t === "string" && t.length === 1; }) &&
        typeof it.hint === "string";
      if (!ok) return "answer, hint, 그리고 한 글자씩 담은 tiles 9개가 필요합니다.";
      var need = it.answer.replace(/\s/g, "").split("");
      var pool = it.tiles.slice();
      for (var i = 0; i < need.length; i++) {
        var k = pool.indexOf(need[i]);
        if (k === -1) return "tiles에 정답 글자가 모두 들어 있어야 합니다.";
        pool.splice(k, 1);
      }
      return "";
    },
    speed: function (it) {
      var ok = typeof it.answer === "string" && Array.isArray(it.rows) && it.rows.length > 0 &&
        it.rows.every(function (r) { return r && typeof r.w === "string" && typeof r.c === "string" && r.w.indexOf(r.c) !== -1; });
      if (!ok) return "rows의 각 단어(w)에 글자(c)가 들어 있어야 합니다.";
      var joined = it.rows.map(function (r) { return r.c; }).join("").replace(/\s/g, "");
      return joined === it.answer.replace(/\s/g, "") ? "" : "rows의 글자를 이어 붙이면 answer와 같아야 합니다.";
    },
    blank: function (it) {
      var bl = typeof it.verse === "string" ? (it.verse.match(/\{\}/g) || []).length : 0;
      if (typeof it.ref !== "string" || !it.ref) return "ref(장절)가 필요합니다.";
      if (!Array.isArray(it.answers) || bl !== it.answers.length) return "verse의 {} 개수와 answers 개수가 같아야 합니다.";
      if (!Array.isArray(it.bank) || it.bank.length < it.answers.length) return "bank(보기 단어)가 answers보다 적습니다.";
      return "";
    },
    ox: function (it) {
      return (typeof it.q === "string" && it.q.length > 0 && typeof it.a === "boolean" && typeof it.ref === "string")
        ? "" : "q(질문), a(true/false), ref(장절), note(해설)가 필요합니다.";
    },
    choice: function (it) {
      return (typeof it.q === "string" && it.q.length > 0 && Array.isArray(it.options) && it.options.length === 4 &&
        Number(it.answer) >= 0 && Number(it.answer) < 4)
        ? "" : "q(질문), options(보기 4개), answer(정답 번호 0~3), ref(장절)가 필요합니다.";
    },
    emoji_quiz: function (it) {
      return (typeof it.emoji === "string" && it.emoji.length > 0 && Array.isArray(it.options) && it.options.length === 4 &&
        Number(it.answer) >= 0 && Number(it.answer) < 4)
        ? "" : "emoji, options(보기 4개), answer(정답 번호 0~3), note(해설)가 필요합니다.";
    },
    chosung: function (it) {
      var answers = (Array.isArray(it.answers) && it.answers.length) ? it.answers : [it.answer];
      var ok = typeof it.answer === "string" && it.answer.length > 0 && typeof it.chosung === "string" &&
        answers.every(function (a) { return chosungOf(a) === it.chosung; });
      return ok ? "" : "chosung(띄어쓰기 없이)은 answer(정답)의 초성과 같아야 합니다.";
    },
    match: function (it) {
      if (!Array.isArray(it.pairs) || it.pairs.length !== 4) return "pairs에 4쌍 [왼쪽, 오른쪽]이 필요합니다.";
      var seen = {};
      for (var i = 0; i < it.pairs.length; i++) {
        var p = it.pairs[i];
        if (!Array.isArray(p) || p.length !== 2 || typeof p[0] !== "string" || typeof p[1] !== "string" || !p[0] || !p[1]) return "각 쌍은 [왼쪽, 오른쪽] 두 글자열이어야 합니다.";
        var k1 = normAnswer(p[0]), k2 = normAnswer(p[1]);
        if (seen[k1] || seen[k2]) return "한 문제 안에서 타일 글자가 겹치면 안 됩니다.";
        seen[k1] = 1; seen[k2] = 1;
      }
      return "";
    },
    timeline: function (it) {
      return (Array.isArray(it.events) && it.events.length === 4 &&
        it.events.every(function (e) { return typeof e === "string" && e.length > 0; }))
        ? "" : "events에 일어난 순서대로 사건 4개가 필요합니다.";
    },
    praise_emoji: function (it) {
      return (typeof it.emoji === "string" && it.emoji.length > 0 && Array.isArray(it.options) && it.options.length === 4 &&
        Number(it.answer) >= 0 && Number(it.answer) < 4)
        ? "" : "emoji(이모지), hint(힌트), options(보기 4개), answer(정답 번호 0~3), ref·note(해설)가 필요합니다.";
    },
    quote: function (it) {
      return (typeof it.quote === "string" && it.quote.length > 0 && Array.isArray(it.options) && it.options.length === 4 &&
        Number(it.answer) >= 0 && Number(it.answer) < 4)
        ? "" : "quote(명대사), options(보기 4개), answer(정답 번호 0~3), ref(장절), note(해설)가 필요합니다.";
    },
    assoc: function (it) {
      return (Array.isArray(it.clues) && it.clues.length >= 2 && Array.isArray(it.options) && it.options.length === 4 &&
        Number(it.answer) >= 0 && Number(it.answer) < 4)
        ? "" : "clues(연상 낱말 2개 이상), options(보기 4개), answer(정답 번호 0~3), ref, note가 필요합니다.";
    },
    nonsense: function (it) {
      return (typeof it.q === "string" && it.q.length > 0 && Array.isArray(it.options) && it.options.length === 4 &&
        Number(it.answer) >= 0 && Number(it.answer) < 4)
        ? "" : "q(질문), options(보기 4개), answer(정답 번호 0~3), note(해설)가 필요합니다.";
    },
    church_trivia: function (it) {
      return (typeof it.q === "string" && it.q.length > 0 && Array.isArray(it.options) && it.options.length === 4 &&
        Number(it.answer) >= 0 && Number(it.answer) < 4)
        ? "" : "q(질문), options(보기 4개), answer(정답 번호 0~3), ref, note(해설)가 필요합니다.";
    },
    action_card: function (it) {
      return (typeof it.mission === "string" && it.mission.length > 0 && Number(it.sec) > 0)
        ? "" : "cat(분류), mission(지령), tip(팁), sec(제한 시간 초)가 필요합니다.";
    },
    memory_game: function (it) {
      if (!Array.isArray(it.pairs) || it.pairs.length < 3) return "pairs에 [카드1, 카드2] 짝이 3개 이상 필요합니다.";
      var seen = {};
      for (var i = 0; i < it.pairs.length; i++) {
        var p = it.pairs[i];
        if (!Array.isArray(p) || p.length !== 2 || typeof p[0] !== "string" || typeof p[1] !== "string" || !p[0] || !p[1]) return "각 쌍은 [카드1, 카드2] 두 글자열이어야 합니다.";
        if (seen[p[0]] || seen[p[1]]) return "한 판 안에서 카드 내용이 겹치면 안 됩니다.";
        seen[p[0]] = 1; seen[p[1]] = 1;
      }
      return "";
    }
  };

  function openEditor() {
    var game = state.game;
    if (!game) return;
    var custom = isCustom(game);
    var current = custom ? state.custom[game.id] : game.items;
    var sample = JSON.parse(JSON.stringify(game.items[0]));
    var hintText = {
      shadow: "cat(분류), len(글자수), answers(정답 배열)",
      relay: "topic(주제), sec(제한 시간), hint(예시 답, 쉼표 구분)",
      chain: "kind(속담/성경), prompt(앞말), answer(뒷말), ref(참고 장절)",
      pitch: "text(문장), target(바꿀 한 글자), dir(\"높게\" 또는 \"낮게\")",
      telepathy: "word(제시어), hint(예시 답, 쉼표 구분)",
      charades: "cat(분류), word(제시어), tip(힌트)",
      orders: "answer(지령), hint(힌트), note(설명), tiles(글자 9개)",
      speed: "answer(문장), ref(장절), rows[{c:글자, w:단어}]",
      blank: "ref(장절), verse({}로 빈칸), answers([]), bank(보기 단어[])",
      ox: "q(질문), a(true/false), ref(장절), note(해설)",
      choice: "q(질문), options([보기 4개]), answer(정답 번호 0~3), ref(장절)",
      emoji_quiz: "emoji, hint(힌트), options([보기 4개]), answer(정답 번호 0~3), note(해설)",
      chosung: "chosung(초성), cat(분류), hint(힌트), answer(정답), answers([정답]), ref(장절)",
      match: "title(제목), leftLabel, rightLabel, pairs([[왼쪽, 오른쪽] × 4]), note(해설)",
      timeline: "title(제목), events(일어난 순서대로 사건 4개), ref(참고)",
      praise_emoji: "emoji(이모지), hint(힌트), options([보기 4개]), answer(정답 번호 0~3), ref(출처), note(해설)",
      quote: "quote(명대사), options([보기 4개]), answer(정답 번호 0~3), ref(장절), note(해설)",
      assoc: "clues([연상 낱말]), options([보기 4개]), answer(정답 번호 0~3), ref(성경책), note(해설)",
      nonsense: "q(질문), options([보기 4개]), answer(정답 번호 0~3), note(해설)",
      church_trivia: "q(질문), options([보기 4개]), answer(정답 번호 0~3), ref, note(해설)",
      action_card: "cat(분류), mission(지령), tip(팁), sec(제한 시간 초)",
      memory_game: "theme(제목), pairs([[카드1, 카드2] × 3~6쌍]), note(해설)"
    }[game.id];
    var modal = $("#modal");
    modal.hidden = false;
    modal.innerHTML =
      '<div class="modal-card" role="dialog" aria-modal="true" aria-label="문제 편집">' +
        '<div class="modal-head"><h3>✎ ' + esc(game.title) + ' 문제 편집</h3>' +
          '<button class="ibtn" type="button" data-act="modal-close" aria-label="닫기">✕</button></div>' +
        '<div class="modal-body">' +
          '<p>지금 <b>' + current.length + '문제</b>' + (custom ? " (내가 만든 문제)" : " (기본 문제)") + '입니다. 형식: <code>' + esc(hintText) + '</code></p>' +
          '<p>아래 목록을 고쳐 저장하면 이 브라우저에 저장되고, 바로 게임에 쓰입니다. 기본 문제로 되돌릴 수도 있습니다.</p>' +
          '<textarea class="editor" id="editor-json" spellcheck="false">' + esc(JSON.stringify(current, null, 2)) + '</textarea>' +
          '<div class="modal-msg" id="editor-msg" aria-live="polite"></div>' +
        '</div>' +
        '<div class="modal-foot">' +
          '<button class="btn" type="button" data-act="editor-sample">＋ 예시 한 문제 추가</button>' +
          '<span class="spacer"></span>' +
          '<button class="btn" type="button" data-act="editor-restore">기본 문제로 되돌리기</button>' +
          '<button class="btn btn-primary" type="button" data-act="editor-save">저장</button>' +
        '</div>' +
      '</div>';
    var ta = $("#editor-json");
    modal.querySelector('[data-act="editor-sample"]').addEventListener("click", function () {
      try {
        var arr = JSON.parse(ta.value);
        if (!Array.isArray(arr)) throw new Error("배열이 아닙니다");
        arr.push(sample);
        ta.value = JSON.stringify(arr, null, 2);
        setEditorMsg("예시 문제를 목록 끝에 넣었습니다. 내용을 고쳐 저장하세요.", true);
      } catch (e) {
        setEditorMsg("목록을 읽지 못했습니다: " + e.message, false);
      }
    });
    modal.querySelector('[data-act="editor-save"]').addEventListener("click", function () { saveEditor(ta); });
    modal.querySelector('[data-act="editor-restore"]').addEventListener("click", function () {
      delete state.custom[game.id];
      write(LS.custom, state.custom);
      state.items = game.items.slice();
      state.idx = 0;
      state.revealed = false;
      state.extra = {};
      closeModal();
      renderGame();
      toast("기본 문제로 되돌렸습니다.");
    });
    ta.focus();
  }

  function setEditorMsg(msg, ok) {
    var el = $("#editor-msg");
    if (!el) return;
    el.textContent = msg;
    el.className = "modal-msg" + (ok ? " ok" : "");
  }

  function saveEditor(ta) {
    var game = state.game;
    if (!game) return;
    var arr;
    try {
      arr = JSON.parse(ta.value);
    } catch (e) {
      setEditorMsg("JSON 형식이 아닙니다: " + e.message, false);
      return;
    }
    if (!Array.isArray(arr) || !arr.length) {
      setEditorMsg("문제가 하나 이상 있는 배열이어야 합니다.", false);
      return;
    }
    var validate = VALIDATORS[game.id];
    for (var i = 0; i < arr.length; i++) {
      var msg = validate ? validate(arr[i]) : "";
      if (msg) {
        setEditorMsg((i + 1) + "번째 문제: " + msg, false);
        return;
      }
    }
    state.custom[game.id] = arr;
    write(LS.custom, state.custom);
    state.items = arr.slice();
    state.idx = 0;
    state.revealed = false;
    state.extra = {};
    closeModal();
    $("#app-sub").textContent = "내가 만든 문제 · " + state.items.length + "문제";
    renderGame();
    toast(state.items.length + "문제를 저장했습니다.");
    Sound.success();
  }

  function closeModal() {
    var modal = $("#modal");
    modal.hidden = true;
    modal.innerHTML = "";
  }

  /* ---------------------------------------------------------------- fullscreen */
  function toggleFs() {
    var el = document.documentElement;
    var isFs = document.fullscreenElement || document.webkitFullscreenElement;
    if (!isFs) {
      var req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (req) {
        var p = req.call(el);
        if (p && p.catch) p.catch(function () { fakeFs(true); });
      } else {
        fakeFs(true);
        toast("화면을 가로로 돌리면 더 크게 보입니다.");
      }
    } else {
      var exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) exit.call(document);
    }
  }
  function fakeFs(on) {
    document.body.classList.toggle("is-fs", on);
    $("#btn-fs").textContent = on ? "⤡" : "⛶";
    if (on) toast("전체화면 느낌으로 크게 보기 (Esc로 해제)");
  }

  /* ==========================================================================
     📱 실시간 폰 퀴즈 · 🎯 성경 빙고
     ---------- ---------------------------------------------------------------
     · 사회자 화면(기본 /games/) ↔ 성도님 폰(?mode=play)
     · 전송: BroadcastChannel('hm_games_quiz') + Supabase Realtime Broadcast
       (realtime:hm-games-quiz) — 같은 메시지를 두 길로 보내고 id로 중복을 거릅니다.
     · 자동 채점: 정답은 보내지 않고 정규화 비교용 해시만 폰에 내려줍니다.
     · 순위는 사회자 화면이 authoritative — 먼저 도착한 정답부터 1등, 2등…
     ========================================================================== */

  /* ---------------------------------------------------------------- quiz utils */
  function normAnswer(s) {
    var t = String(s == null ? "" : s);
    try { if (t.normalize) t = t.normalize("NFKC"); } catch (e) {}
    t = t.toLowerCase();
    /* 공백·문장부호·특수문자 무시: 한글(완성/자모)·영문·숫자만 남깁니다 */
    return t.replace(/[^0-9a-z\uac00-\ud7a3\u3131-\u318e]/g, "");
  }
  function hashRaw(str) {
    var s = String(str == null ? "" : str);
    var h1 = 0x811c9dc5, h2 = 0x9e3779b9;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      h1 ^= c; h1 = Math.imul(h1, 0x01000193);
      h2 = Math.imul(h2 ^ c, 0x85ebca6b); h2 ^= h2 >>> 13;
    }
    return ("00000000" + (h1 >>> 0).toString(16)).slice(-8) + ("00000000" + (h2 >>> 0).toString(16)).slice(-8);
  }
  function answerHash(s) { return hashRaw(normAnswer(s)); }
  function uniqArr(a) { var o = {}, r = []; a.forEach(function (x) { if (!o[x]) { o[x] = 1; r.push(x); } }); return r; }
  function uid8() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function cleanName(s) { return String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, 12); }
  function rankMedal(n) { return n === 1 ? "🥇" : n === 2 ? "🥈" : n === 3 ? "🥉" : "🏅"; }
  function fmtMs(ms) {
    ms = Math.max(0, Number(ms) || 0);
    var s = ms / 1000;
    if (s < 60) return s.toFixed(1) + "초";
    var m = Math.floor(s / 60);
    var r = s - m * 60;
    return m + "분 " + (r < 10 ? "0" : "") + r.toFixed(1) + "초";
  }
  function ssRead(key) { try { var raw = sessionStorage.getItem(key); return raw ? JSON.parse(raw) : null; } catch (e) { return null; } }
  function ssWrite(key, val) { try { sessionStorage.setItem(key, JSON.stringify(val)); } catch (e) {} }
  function countBingoLines(marks, n) {
    if (!Array.isArray(marks) || marks.length !== n * n) return 0;
    var lines = 0, r, c, i, ok;
    for (r = 0; r < n; r++) { ok = true; for (c = 0; c < n; c++) if (!marks[r * n + c]) ok = false; if (ok) lines++; }
    for (c = 0; c < n; c++) { ok = true; for (r = 0; r < n; r++) if (!marks[r * n + c]) ok = false; if (ok) lines++; }
    ok = true; for (i = 0; i < n; i++) if (!marks[i * n + i]) ok = false; if (ok) lines++;
    ok = true; for (i = 0; i < n; i++) if (!marks[i * n + (n - 1 - i)]) ok = false; if (ok) lines++;
    return lines;
  }
  /* 빙고 게임 데이터(낱말 풀) — 지금 고른 빙고 게임의 낱말을 씁니다. */
  function bingoGame() {
    if (state.game && isBingoGame(state.game)) return state.game;
    for (var i = 0; i < GAMES.length; i++) if (isBingoGame(GAMES[i])) return GAMES[i];
    return null;
  }
  function bingoPool() {
    var g = state.game && isBingoGame(state.game) ? state.game : bingoGame();
    return (g && Array.isArray(g.words) && g.words.length) ? g.words.slice() : [];
  }
  /* 빙고판의 목표 줄 수를 맞혔을 때 칠해진 칸의 줄 수 */
  var BINGO_LS = LS.bingo;

  /* ---------------------------------------------------------------- realtime transport */
  var SELF_ID = (function () {
    if (PLAY) {
      try {
        var k = "churchGames.playerId.v1";
        var id = sessionStorage.getItem(k);
        if (!id) { id = "p-" + uid8(); sessionStorage.setItem(k, id); }
        return id;
      } catch (e) { return "p-" + uid8(); }
    }
    return "h-" + uid8();
  })();

  var RT = {
    inited: false, bc: null, ws: null, joined: false, topic: "", channel: "",
    ref: 0, seq: 0, hb: 0, retry: 0, tryAt: 0, seen: {}, seenQ: []
  };

  function roomName() {
    var r = "";
    try { r = String((QS && QS.get("room")) || "").toLowerCase().replace(/[^a-z0-9_-]/g, "-").slice(0, 30); } catch (e) {}
    return r;
  }
  function markSeen(id) {
    if (!id || RT.seen[id]) return false;
    RT.seen[id] = 1; RT.seenQ.push(id);
    if (RT.seenQ.length > 500) { delete RT.seen[RT.seenQ.shift()]; }
    return true;
  }
  function rtSend(type, payload) {
    var msg = { id: SELF_ID + "-" + (++RT.seq) + "-" + Date.now().toString(36), from: SELF_ID, type: type, payload: payload || {}, at: Date.now() };
    markSeen(msg.id);
    if (RT.bc) { try { RT.bc.postMessage({ __hmq: 1, msg: msg }); } catch (e) {} }
    if (RT.ws && RT.joined && RT.ws.readyState === 1) {
      try {
        RT.ws.send(JSON.stringify({ topic: RT.topic, event: "broadcast", payload: { type: type, payload: msg }, ref: String(++RT.ref) }));
      } catch (e) {}
    }
  }

  function cloudConnect() {
    var C = CLOUD || {};
    if (!C.url || !C.key) { updateConnUI(); return; }
    if (!RT.topic) return;
    var now = Date.now();
    if (RT.tryAt && now - RT.tryAt < 4000) return;   /* 잦은 재연결 방지 */
    RT.tryAt = now;
    try { if (RT.ws) { RT.ws.onclose = null; RT.ws.close(); } } catch (e) {}
    RT.joined = false;
    var url = String(C.url).replace(/^https/, "wss") + "/realtime/v1/websocket?apikey=" + encodeURIComponent(C.key) + "&vsn=1.0.0";
    var ws;
    try { ws = new WebSocket(url); } catch (e) { updateConnUI(); return; }
    RT.ws = ws;

    ws.onopen = function () {
      RT.retry = 0;
      ws.send(JSON.stringify({
        topic: RT.topic, event: "phx_join",
        payload: { config: { broadcast: { ack: false, self: false }, presence: { key: "" }, private: false } },
        ref: String(++RT.ref)
      }));
      clearInterval(RT.hb);
      RT.hb = setInterval(function () {
        if (ws.readyState === 1) ws.send(JSON.stringify({ topic: "phoenix", event: "heartbeat", payload: {}, ref: String(++RT.ref) }));
      }, 20000);
    };

    ws.onmessage = function (ev) {
      var m;
      try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.event === "phx_reply" && m.payload && m.payload.status === "ok" && !RT.joined) {
        RT.joined = true;
        updateConnUI();
        onRtJoined();
        return;
      }
      if (m.event === "broadcast" && m.payload && m.payload.type) {
        var inner = m.payload.payload;
        if (inner && inner.id) handleRtMsg(inner, "ws");
      }
    };

    ws.onclose = function () {
      RT.joined = false;
      clearInterval(RT.hb);
      updateConnUI();
      RT.retry = Math.min(RT.retry + 1, 6);
      setTimeout(cloudConnect, Math.min(1500 * RT.retry, 12000));
    };
    ws.onerror = function () { /* onclose 가 다시 연결합니다 */ };
  }

  function rtRevive() {
    if (document.visibilityState && document.visibilityState !== "visible") return;
    if (!PLAY && !HostQ.on) return;
    if (!RT.inited) return;
    if (!RT.joined) cloudConnect();
    else if (PLAY) playerRequestSync();
  }

  function rtInitOnce() {
    if (RT.inited) return;
    RT.inited = true;
    var C = CLOUD || {};
    var room = roomName();
    RT.topic = (C.topic || "realtime:hm-games-quiz") + (room ? "-" + room : "");
    RT.channel = (C.channel || "hm_games_quiz") + (room ? "-" + room : "");
    try {
      if ("BroadcastChannel" in window) {
        RT.bc = new BroadcastChannel(RT.channel);
        RT.bc.onmessage = function (ev) {
          var d = ev.data;
          if (d && d.__hmq && d.msg) handleRtMsg(d.msg, "bc");
        };
      }
    } catch (e) { RT.bc = null; }
    updateConnUI();
    if (C.url && C.key) cloudConnect();
    setInterval(rtRevive, 30000);
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) return;
      if (PLAY) { if (!RT.joined) cloudConnect(); else playerRequestSync(); }
      else rtRevive();
    });
  }

  function onRtJoined() {
    if (PLAY) { playerRequestSync(); return; }
    if (HostQ.on) hostSendCurrent();
  }

  function connState() { return RT.joined ? "on" : (RT.inited ? "connecting" : "off"); }
  function connLabel() {
    if (RT.joined) return "🟢 연결됨";
    if (RT.inited) return "🟡 연결 중…";
    return "⚪ 오프라인";
  }
  function updateConnUI() {
    var st = $("#quiz-status");
    if (st) { st.textContent = connLabel(); st.dataset.state = connState(); }
    var pl = $("#pl-conn");
    if (pl) { pl.textContent = connLabel(); pl.dataset.state = connState(); }
  }

  /* ---------------------------------------------------------------- messages */
  function handleRtMsg(msg, via) {
    if (!msg || !msg.type) return;
    if (msg.id) { if (!markSeen(msg.id)) return; }
    if (msg.from === SELF_ID) return;
    if (PLAY) {
      if (msg.type === "quiz-state") playerHandleState(msg.payload);
      else if (msg.type === "quiz-rank") playerHandleRank(msg.payload);
      return;
    }
    if (!HostQ.on) return;
    if (msg.type === "sync-request") { hostSendCurrent(); }
    else if (msg.type === "quiz-answer") { hostHandleAnswer(msg.payload); }
    else if (msg.type === "bingo-claim") { hostHandleBingoClaim(msg.payload); }
  }

  /* ================================================================== HOST */
  var HostQ = { on: false, ranks: [], roundId: "", startedAt: 0, key: "", forceNew: false, wasActive: false };
  var Bingo = {
    gridSize: 4, targetLines: 2, roundId: "", startedAt: 0,
    calledWords: [], ranks: [], forcePublish: false
  };

  function currentGameIsBingo() { return isBingoGame(state.game); }

  function loadBingoPrefs() {
    var p = read(BINGO_LS, null);
    if (p && typeof p === "object") {
      if (p.gridSize === 4 || p.gridSize === 5) Bingo.gridSize = p.gridSize;
      if (p.targetLines === 1 || p.targetLines === 2 || p.targetLines === 3) Bingo.targetLines = p.targetLines;
    }
    if (Bingo.gridSize * Bingo.gridSize > bingoPool().length) Bingo.gridSize = 4;
  }
  function saveBingoPrefs() { write(BINGO_LS, { gridSize: Bingo.gridSize, targetLines: Bingo.targetLines }); }
  function startBingoRound() {
    Bingo.roundId = SELF_ID + "-" + uid8();
    Bingo.startedAt = Date.now();
    Bingo.calledWords = [];
    Bingo.ranks = [];
    Bingo.forcePublish = true;
  }

  function openBingo(game) {
    state.game = game;
    state.items = [];
    state.idx = 0;
    state.revealed = false;
    state.extra = {};
    Timer.running = false; Timer.stopLoop();
    document.body.classList.add("has-panel");
    $("#btn-back").hidden = false;
    $("#btn-edit").hidden = true;
    $("#timerbar").hidden = true;
    $("#dock").hidden = true;
    $("#app-title").textContent = game.title;
    $("#app-sub").textContent = "성도님 폰 빙고판 · " + bingoPool().length + "낱말";
    document.title = game.title + " · 교회 레크레이션";
    $("#view").className = "view view-game tone-" + game.tone;
    loadBingoPrefs();
    startBingoRound();
    renderGame();
    renderPanel();
    window.scrollTo({ top: 0 });
  }

  function renderBingoHost() {
    var game = state.game;
    if (!game || !isBingoGame(game)) return;
    var pool = bingoPool();
    var called = Bingo.calledWords;
    var latest = called.length ? called[called.length - 1] : "";
    $("#view").innerHTML =
      '<div class="stage-wrap bingo-host">' +
        '<section class="stage tone-' + game.tone + '">' +
          '<header class="stage-head">' +
            '<span class="stage-emoji" aria-hidden="true">' + game.emoji + '</span>' +
            '<div class="stage-titles"><h2>' + esc(game.title) + '</h2><p>' + Bingo.gridSize + '×' + Bingo.gridSize + ' 빙고판 · 목표 ' + Bingo.targetLines + '줄</p></div>' +
            '<span class="stage-count">뽑은 낱말 ' + called.length + ' / ' + pool.length + '</span>' +
          '</header>' +
          '<div class="stage-body bingo-body">' +
            '<div class="bingo-controls">' +
              '<div class="bingo-optgroup"><span class="bingo-optlabel">빙고판 크기</span><div class="bingo-pills" role="group" aria-label="빙고판 크기">' +
                [4, 5].map(function (n) {
                  var on = Bingo.gridSize === n;
                  return '<button type="button" class="chip bingo-opt' + (on ? ' is-on' : '') + '" data-act="bingo-size" data-size="' + n + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + n + '×' + n + '</button>';
                }).join('') +
              '</div></div>' +
              '<div class="bingo-optgroup"><span class="bingo-optlabel">목표 빙고 줄 수</span><div class="bingo-pills" role="group" aria-label="목표 빙고 줄 수">' +
                [1, 2, 3].map(function (n) {
                  var on = Bingo.targetLines === n;
                  return '<button type="button" class="chip bingo-opt' + (on ? ' is-on' : '') + '" data-act="bingo-target" data-lines="' + n + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + n + '줄</button>';
                }).join('') +
              '</div></div>' +
            '</div>' +
            '<div class="bingo-draw-row">' +
              '<button class="btn btn-primary btn-lg bingo-draw" type="button" data-act="bingo-draw">🎲 다음 단어 뽑기</button>' +
              '<button class="btn btn-lg" type="button" data-act="bingo-restart">🔄 새 빙고판 시작</button>' +
            '</div>' +
            '<div class="bingo-latest' + (latest ? '' : ' is-empty') + '" aria-live="polite">' +
              (latest
                ? '<span class="bingo-latest-tag">📣 방금 뽑은 낱말</span><b class="bingo-latest-word">' + esc(latest) + '</b>'
                : '<span class="bingo-latest-tag">아직 뽑은 낱말이 없습니다 — 🎲 다음 단어 뽑기를 눌러 주세요</span>') +
            '</div>' +
            '<div class="bingo-called">' +
              (called.length
                ? called.map(function (w, i) {
                    var isNew = i === called.length - 1;
                    return '<span class="bingo-word' + (isNew ? ' is-new' : '') + '"><i>' + (i + 1) + '</i>' + esc(w) + '</span>';
                  }).join('')
                : '<span class="bingo-called-empty">뽑은 낱말이 여기에 차곡차곡 쌓입니다.</span>') +
            '</div>' +
            '<p class="lead bingo-note">성도님은 폰에 나온 자기 빙고판에서 뽑힌 낱말을 터치해 체크합니다. 목표 ' + Bingo.targetLines + '줄을 먼저 채우면 아래 <b>🏆 실시간 정답자 순위</b>에 도착한 순서대로 올라옵니다.</p>' +
          '</div>' +
        '</section>' +
        '<p class="stage-howto">' + esc(game.howto) + '</p>' +
      '</div>';
    if (HostQ.on) { ensureRankPanel(); renderRankPanel(); }
  }

  function bingoDraw() {
    if (!Bingo.roundId) startBingoRound();
    var pool = bingoPool();
    var called = Bingo.calledWords;
    var remaining = pool.filter(function (w) { return called.indexOf(w) === -1; });
    if (!remaining.length) { toast("낱말을 모두 뽑았습니다. 🔄 새 빙고판 시작을 눌러 주세요."); return; }
    var w = remaining[Math.floor(Math.random() * remaining.length)];
    Bingo.calledWords.push(w);
    Sound.pop();
    renderBingoHost();
    if (HostQ.on) hostSendCurrent();
    toast("📣 " + w);
  }
  function bingoRestart() {
    startBingoRound();
    renderGame();
    toast("새 빙고판을 시작했습니다. 성도님 폰에 새 빙고판이 만들어집니다.");
    Sound.pop();
  }
  function bingoSetSize(n) {
    if (n !== 4 && n !== 5) return;
    if (n === Bingo.gridSize) return;
    Bingo.gridSize = n;
    saveBingoPrefs();
    startBingoRound();
    renderGame();
    toast(n + "×" + n + " 빙고판으로 새로 시작합니다.");
    Sound.pop();
  }
  function bingoSetTarget(n) {
    if (n !== 1 && n !== 2 && n !== 3) return;
    if (n === Bingo.targetLines) return;
    Bingo.targetLines = n;
    saveBingoPrefs();
    startBingoRound();
    renderGame();
    toast("목표 " + n + "줄 빙고로 새로 시작합니다.");
    Sound.pop();
  }

  /* ---- 현재 문제를 폰에 내려줄 모양으로 (정답은 해시로만) ---- */
  function buildItemForPlayer(gameId, item) {
    if (!item) return null;
    if (gameId === "chain") return { kind: item.kind, prompt: item.prompt, hashes: [answerHash(item.answer)] };
    if (gameId === "shadow") return { cat: item.cat, len: item.len, hashes: uniqArr((item.answers || []).map(answerHash)) };
    if (gameId === "speed") return { rows: (item.rows || []).map(function (r) { return { c: r.c, w: r.w }; }), hashes: [answerHash(item.answer)] };
    if (gameId === "orders") return { tiles: (item.tiles || []).slice(), len: String(item.answer || "").replace(/\s/g, "").length, hashes: [answerHash(item.answer)] };
    if (gameId === "blank") return { ref: item.ref, verse: item.verse, bank: (item.bank || []).slice(), blanks: (item.answers || []).length, hashes: (item.answers || []).map(answerHash) };
    if (gameId === "ox") return { q: item.q, hashes: [answerHash(item.a ? "O" : "X")] };
    if (gameId === "choice") return { q: item.q, options: (item.options || []).slice(), hashes: [answerHash(item.options[item.answer])] };
    if (gameId === "emoji_quiz") return { emoji: item.emoji, hint: item.hint || "", options: (item.options || []).slice(), hashes: [answerHash(item.options[item.answer])] };
    if (gameId === "chosung") {
      var cAns = (Array.isArray(item.answers) && item.answers.length) ? item.answers : [item.answer];
      return { chosung: item.chosung, cat: item.cat || "", hint: item.hint || "", ref: item.ref || "", len: String(item.answer || "").replace(/\s/g, "").length, hashes: uniqArr(cAns.map(answerHash)) };
    }
    if (gameId === "match") {
      var n = (item.pairs || []).length;
      var order = (Array.isArray(state.extra.matchOrder) && state.extra.matchOrder.length === n) ? state.extra.matchOrder : shuffledOrder(n);
      return {
        title: item.title || "", leftLabel: item.leftLabel || "왼쪽", rightLabel: item.rightLabel || "오른쪽",
        left: item.pairs.map(function (p) { return { t: p[0], h: answerHash(p[1]) }; }),
        right: order.map(function (k) { return { t: item.pairs[k][1] }; }),
        hashes: [matchAnswerHash(item.pairs)]
      };
    }
    if (gameId === "timeline") {
      var m = (item.events || []).length;
      var tl = (Array.isArray(state.extra.tlOrder) && state.extra.tlOrder.length === m) ? state.extra.tlOrder : shuffledOrder(m);
      return { title: item.title || "", events: tl.map(function (k) { return item.events[k]; }), hashes: [answerHash(item.events.join(""))] };
    }
    if (gameId === "praise_emoji") return { emoji: item.emoji, hint: item.hint || "", options: (item.options || []).slice(), hashes: [answerHash(item.options[item.answer])] };
    if (gameId === "quote") return { quote: item.quote, options: (item.options || []).slice(), hashes: [answerHash(item.options[item.answer])] };
    if (gameId === "assoc") return { clues: (item.clues || []).slice(), options: (item.options || []).slice(), hashes: [answerHash(item.options[item.answer])] };
    if (gameId === "nonsense" || gameId === "church_trivia") return { q: item.q, options: (item.options || []).slice(), hashes: [answerHash(item.options[item.answer])] };
    if (gameId === "action_card") return { cat: item.cat || "", mission: item.mission, sec: Number(item.sec) || 20, hashes: [answerHash("완료")] };
    if (gameId === "memory_game") {
      var cards = [];
      (item.pairs || []).forEach(function (p) {
        var k = memPairKey(p);
        cards.push({ t: p[0], k: k, s: 0 });
        cards.push({ t: p[1], k: k, s: 1 });
      });
      return { theme: item.theme || "기억력", cards: cards, hashes: [answerHash(memCanonical(item.pairs || []))] };
    }
    return null;
  }

  function buildHostState() {
    if (!state.game) return { active: false };
    if (currentGameIsBingo()) {
      var bg = state.game;
      return {
        active: true, mode: "bingo", roundId: Bingo.roundId, startedAt: Bingo.startedAt,
        gameId: bg.id, gameTitle: bg.title, gameEmoji: bg.emoji, gameTone: bg.tone,
        bingo: { gridSize: Bingo.gridSize, targetLines: Bingo.targetLines, words: bingoPool(), calledWords: Bingo.calledWords.slice() }
      };
    }
    if (!state.items.length) return { active: false };
    var game = state.game, item = state.items[state.idx];
    var pi = buildItemForPlayer(game.id, item);
    return {
      active: true, mode: "quiz", roundId: HostQ.roundId, startedAt: HostQ.startedAt,
      gameId: game.id, gameTitle: game.title, gameEmoji: game.emoji, gameTone: game.tone,
      questionIdx: state.idx, questionTotal: state.items.length,
      playable: !!pi, item: pi
    };
  }

  function ensureRound() {
    if (!state.game || !state.items.length) return false;
    var game = state.game, item = state.items[state.idx];
    var key = game.id + ":" + state.idx + ":" + hashRaw(JSON.stringify(item));
    if (HostQ.forceNew || key !== HostQ.key) {
      HostQ.forceNew = false;
      HostQ.key = key;
      HostQ.roundId = SELF_ID + "-" + uid8();
      HostQ.startedAt = Date.now();
      HostQ.ranks = [];
      return true;
    }
    return false;
  }

  function currentRankPayload() {
    if (currentGameIsBingo()) return { mode: "bingo", roundId: Bingo.roundId, ranks: Bingo.ranks };
    return { mode: "quiz", roundId: HostQ.roundId, ranks: HostQ.ranks };
  }

  function hostSendCurrent() {
    if (!HostQ.on) return;
    var st = buildHostState();
    rtSend("quiz-state", st);
    if (st && st.active) rtSend("quiz-rank", currentRankPayload());
    renderRankPanel();
  }

  function hostAfterRender(force) {
    if (!HostQ.on) return;
    if (currentGameIsBingo()) {
      ensureRankPanel();
      renderRankPanel();
      if (force || Bingo.forcePublish) { Bingo.forcePublish = false; hostSendCurrent(); }
      return;
    }
    if (!state.game || !state.items.length) {
      HostQ.key = ""; HostQ.roundId = ""; HostQ.ranks = []; HostQ.forceNew = true;
      ensureRankPanel();
      renderRankPanel();
      if (force || HostQ.wasActive) rtSend("quiz-state", { active: false });
      HostQ.wasActive = false;
      return;
    }
    var changed = ensureRound();
    ensureRankPanel();
    renderRankPanel();
    if (changed || force) { HostQ.wasActive = true; hostSendCurrent(); }
  }

  /* renderGame() 끝에서 불립니다 (문제 바뀜 → 폰에 바로 반영) */
  function quizAfterRender() {
    if (typeof HostQ === "undefined" || !HostQ) return;
    if (currentGameIsBingo()) {
      if (!HostQ.on) return;
      ensureRankPanel();
      renderRankPanel();
      if (Bingo.forcePublish) { Bingo.forcePublish = false; hostSendCurrent(); }
      return;
    }
    if (!HostQ.on) return;
    hostAfterRender(false);
  }
  function quizQuestionChanged() { if (typeof HostQ !== "undefined" && HostQ) HostQ.forceNew = true; }
  function quizHomeShown() {
    if (typeof HostQ === "undefined" || !HostQ || !HostQ.on) return;
    var was = HostQ.wasActive;
    HostQ.wasActive = false;
    HostQ.key = ""; HostQ.roundId = ""; HostQ.ranks = []; HostQ.forceNew = true;
    ensureRankPanel();
    renderRankPanel();
    if (was) rtSend("quiz-state", { active: false });
  }

  function ensureRankPanel() {
    var view = $("#view");
    if (!view) return null;
    var el = $("#rank-panel");
    if (!el) {
      el = document.createElement("section");
      el.id = "rank-panel";
      el.setAttribute("aria-label", "실시간 정답자 순위");
      var wrap = view.querySelector(".stage-wrap");
      if (wrap && wrap.parentNode) wrap.parentNode.insertBefore(el, wrap.nextSibling);
      else view.insertBefore(el, view.firstChild);
    }
    el.className = "rank-panel tone-" + (state.game ? state.game.tone : "mint");
    updateRankLayout();
    return el;
  }
  function removeRankPanel() { var el = $("#rank-panel"); if (el && el.parentNode) el.parentNode.removeChild(el); updateRankLayout(); }
  function updateRankLayout() {
    var v = $("#view");
    if (v) v.classList.toggle("has-rank", !!$("#rank-panel"));
  }

  function renderRankPanel() {
    var el = $("#rank-panel");
    if (!el) return;
    var isBingo = currentGameIsBingo();
    var st = buildHostState();
    var head, sub, ranks, emptyText, countTag;
    if (isBingo) {
      head = (st.gameEmoji || "🎯") + " " + (st.gameTitle || "빙고") + " · " + Bingo.gridSize + "×" + Bingo.gridSize + " · 목표 " + Bingo.targetLines + "줄";
      sub = "폰에서 목표 " + Bingo.targetLines + "줄을 먼저 채운 성도님부터 여기에 올라옵니다. (뽑은 낱말 " + Bingo.calledWords.length + "개)";
      ranks = Bingo.ranks;
      countTag = "BINGO ";
      emptyText = "아직 빙고를 완성한 성도님이 없습니다. 폰에서 목표 " + Bingo.targetLines + "줄을 채우면 도착한 순서대로 여기에 나타납니다.";
    } else if (st && st.active) {
      head = st.gameEmoji + " " + st.gameTitle + " · " + (st.questionIdx + 1) + " / " + st.questionTotal;
      sub = st.playable ? "성도님 폰으로 정답을 보내면 빠른 순서대로 여기에 올라옵니다." : "이 게임은 현장에서 직접 하는 게임이에요. 폰에는 안내만 보입니다.";
      ranks = HostQ.ranks;
      countTag = "정답 ";
      emptyText = "아직 정답자가 없습니다. 성도님이 폰으로 정답을 보내면 1등부터 여기에 나타납니다.";
    } else {
      head = "게임을 고르세요";
      sub = "성도님 폰은 사회자가 게임을 고르면 바로 문제를 받습니다.";
      ranks = [];
      countTag = "";
      emptyText = "아직 순위가 없습니다.";
    }
    el.className = "rank-panel tone-" + (state.game ? state.game.tone : "mint");
    var rows = ranks.map(function (r, i) {
      var rk = r.rank || (i + 1);
      var cls = "rank-row" + (rk === 1 ? " is-1" : rk === 2 ? " is-2" : rk === 3 ? " is-3" : "");
      var extra = isBingo ? '<span class="rank-lines">' + (Number(r.lines) || 0) + '줄</span>' : '';
      return '<li class="' + cls + '">' +
        '<span class="rank-medal" aria-hidden="true">' + rankMedal(rk) + '</span>' +
        '<span class="rank-pos">' + rk + '등</span>' +
        '<span class="rank-name">' + esc(r.name) + '</span>' + extra +
        '<span class="rank-time">' + esc(fmtMs(r.ms)) + '</span>' +
      '</li>';
    }).join("");
    el.innerHTML =
      '<div class="rank-head">' +
        '<h3>🏆 실시간 정답자 순위</h3>' +
        (countTag ? '<span class="rank-count">' + countTag + '<b>' + ranks.length + '</b>명</span>' : '') +
        '<button class="btn rank-clear" type="button" data-act="quiz-clear">🔄 순위 비우기</button>' +
      '</div>' +
      '<p class="rank-title">' + esc(head) + '</p>' +
      '<p class="rank-sub">' + esc(sub) + '</p>' +
      (rows ? '<ol class="rank-list">' + rows + '</ol>' : '<p class="rank-empty">' + esc(emptyText) + '</p>');
  }

  function hostHandleAnswer(p) {
    if (!p || currentGameIsBingo() || !state.game) return;
    if (p.roundId !== HostQ.roundId) return;
    var id = String(p.id || "").trim().slice(0, 40);
    if (!id) return;
    for (var i = 0; i < HostQ.ranks.length; i++) {
      if (HostQ.ranks[i].id === id) { rtSend("quiz-rank", currentRankPayload()); return; }
    }
    var game = state.game, item = state.items[state.idx];
    var pi = buildItemForPlayer(game.id, item);
    if (!pi) return;
    var ok = false;
    if (game.id === "blank") {
      ok = Array.isArray(p.parts) && p.parts.length === pi.hashes.length &&
        p.parts.every(function (h, k) { return typeof h === "string" && h === pi.hashes[k]; });
    } else {
      ok = typeof p.h === "string" && pi.hashes.indexOf(p.h) !== -1;
    }
    if (!ok) return;
    var rec = { id: id, name: cleanName(p.name) || "성도", ms: Math.max(0, Date.now() - HostQ.startedAt), rank: HostQ.ranks.length + 1 };
    HostQ.ranks.push(rec);
    renderRankPanel();
    if (rec.rank === 1) Sound.pop(); else Sound.click();
    toast(rankMedal(rec.rank) + " " + rec.name + "님 정답! " + fmtMs(rec.ms));
    rtSend("quiz-rank", currentRankPayload());
  }

  function hostHandleBingoClaim(p) {
    if (!p || !currentGameIsBingo() || !state.game) return;
    if (p.roundId !== Bingo.roundId) return;
    var id = String(p.id || "").trim().slice(0, 40);
    if (!id) return;
    for (var i = 0; i < Bingo.ranks.length; i++) {
      if (Bingo.ranks[i].id === id) { rtSend("quiz-rank", currentRankPayload()); return; }
    }
    var n = Bingo.gridSize;
    var marks = Array.isArray(p.marks) ? p.marks : [];
    if (marks.length !== n * n) return;
    var lines = countBingoLines(marks, n);
    if (lines < Bingo.targetLines) return;
    var rec = { id: id, name: cleanName(p.name) || "성도", ms: Math.max(0, Date.now() - Bingo.startedAt), lines: lines, rank: Bingo.ranks.length + 1 };
    Bingo.ranks.push(rec);
    renderRankPanel();
    if (rec.rank === 1) Sound.pop(); else Sound.click();
    toast(rankMedal(rec.rank) + " " + rec.name + "님 BINGO! " + fmtMs(rec.ms));
    rtSend("quiz-rank", currentRankPayload());
  }

  function quizClearRanks() {
    if (currentGameIsBingo()) {
      Bingo.ranks = [];
      if (HostQ.on) hostSendCurrent(); else renderRankPanel();
      toast("BINGO 순위를 비웠습니다.");
    } else {
      if (HostQ.on) {
        HostQ.ranks = [];
        HostQ.roundId = SELF_ID + "-" + uid8();
        HostQ.startedAt = Date.now();
        hostSendCurrent();
      }
      toast("순위를 비웠습니다. 같은 문제로 다시 받습니다.");
    }
    Sound.click();
  }

  function hostSetQuiz(on) {
    HostQ.on = !!on;
    var btn = $("#btn-quiz"), live = $("#quiz-live"), stateEl = $("#quiz-toggle-state");
    if (btn) { btn.classList.toggle("is-on", HostQ.on); btn.setAttribute("aria-pressed", HostQ.on ? "true" : "false"); }
    if (stateEl) stateEl.textContent = HostQ.on ? "켜짐" : "꺼짐";
    if (live) live.hidden = !HostQ.on;
    HostQ.ranks = []; HostQ.roundId = ""; HostQ.key = ""; HostQ.forceNew = true;
    HostQ.wasActive = false;
    if (HostQ.on) {
      rtInitOnce();
      updateConnUI();
      Bingo.forcePublish = currentGameIsBingo();
      hostAfterRender(true);
      toast("📱 실시간 폰 퀴즈를 켰습니다. 성도님은 🔗 참여 링크로 들어오세요.");
      Sound.pop();
    } else {
      if (RT.inited) rtSend("quiz-state", { active: false });
      Bingo.ranks = []; Bingo.forcePublish = false;
      removeRankPanel();
      updateConnUI();
      toast("실시간 폰 퀴즈를 껐습니다.");
    }
  }

  function shareLink() {
    var room = roomName();
    return SHARE_BASE + (room ? "&room=" + encodeURIComponent(room) : "");
  }
  function copyShareLink() {
    var link = shareLink();
    function fallback() {
      var ok = false;
      try {
        var ta = document.createElement("textarea");
        ta.value = link; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.left = "-9999px";
        document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, link.length);
        ok = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch (e) { ok = false; }
      toast(ok ? "🔗 참여 링크를 복사했습니다." : "참여 링크: " + link);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(link).then(function () { toast("🔗 참여 링크를 복사했습니다."); }, fallback);
    } else fallback();
  }

  function quizHostInit() {
    loadBingoPrefs();
    var btn = $("#btn-quiz");
    if (btn) btn.addEventListener("click", function () { hostSetQuiz(!HostQ.on); });
    var cp = $("#btn-quiz-link");
    if (cp) cp.addEventListener("click", copyShareLink);
    updateConnUI();
  }

  /* ================================================================== PLAYER */
  var PLS = { name: "churchGames.playerName.v1", board: "churchGames.bingoBoard.v1" };
  var P = {
    id: SELF_ID, name: "", state: null, roundId: "", solved: false, pending: false, rank: 0, ms: 0,
    fb: null, draft: "", orderText: "", blankPicks: [], blankTyped: "", bingo: null, retryTimer: null,
    oxWrong: null, choiceWrong: {}, match: null, timeline: [], mem: null, memTimer: null
  };

  function saveName() { try { localStorage.setItem(PLS.name, P.name || ""); } catch (e) {} }
  function playerRequestSync() { rtSend("sync-request", { name: P.name || "" }); }
  function resetDrafts() {
    P.draft = ""; P.orderText = ""; P.blankPicks = []; P.blankTyped = "";
    P.oxWrong = null; P.choiceWrong = {}; P.match = null; P.timeline = [];
    clearTimeout(P.memTimer); P.mem = null;
  }

  function initPlayer() {
    document.body.classList.add("mode-play");
    try { P.name = (localStorage.getItem(PLS.name) || "").slice(0, 12); } catch (e) {}
    /* 소통방처럼 ?name=... 또는 #name=... 로 들어오면 이름을 미리 채워 줍니다. */
    try {
      var pre = (QS && QS.get("name")) || "";
      if (!pre) {
        var hm = String(window.location.hash || "").match(/[#&]name=([^&]+)/);
        if (hm) { try { pre = decodeURIComponent(hm[1].replace(/\+/g, " ")); } catch (e) { pre = hm[1]; } }
      }
      pre = cleanName(pre);
      if (pre) { P.name = pre; saveName(); }
    } catch (e) {}
    var host = document.createElement("div");
    host.id = "player";
    host.className = "player";
    document.body.appendChild(host);
    document.title = "폰으로 퀴즈 참여 · 교회 레크레이션";
    initPlayerEvents();
    renderPlayer();
    rtInitOnce();
    playerRequestSync();
  }

  function renderPlayer() {
    var root = $("#player");
    if (!root) return;
    var st = P.state;
    var tone = (st && st.gameTone) ? st.gameTone : "mint";
    root.innerHTML =
      '<div class="pl-wrap tone-' + esc(tone) + '">' +
        '<header class="pl-head">' +
          '<div class="pl-brand"><span aria-hidden="true">🎮</span> 교회 레크레이션 <small>폰 참여</small></div>' +
          '<span class="pl-conn" id="pl-conn" data-state="' + connState() + '">' + connLabel() + '</span>' +
        '</header>' +
        '<div class="pl-namebar">' +
          '<label for="pl-name">🙋 내 이름</label>' +
          '<input id="pl-name" type="text" maxlength="12" autocomplete="off" placeholder="이름을 적어 주세요" value="' + esc(P.name) + '">' +
        '</div>' +
        '<main class="pl-card">' + playerCardHTML() + '</main>' +
        '<p class="pl-foot">정답은 먼저 보낸 순서대로! 사회자 화면 🏆 순위판에 바로 올라갑니다.</p>' +
      '</div>';
  }

  function playerCardHTML() {
    var st = P.state;
    if (!st || !st.active) return playerWaitingHTML();
    if (st.mode === "bingo" || isBingoId(st.gameId)) return playerBingoHTML(st);
    if (!st.playable || !st.item) return playerLiveOnlyHTML(st);
    if (P.solved) return playerSolvedHTML(st);
    return playerQuestionHTML(st);
  }

  function playerWaitingHTML() {
    return '<div class="pl-wait">' +
      '<div class="pl-wait-emoji" aria-hidden="true">☕</div>' +
      '<p class="pl-wait-text">사회자가 문제를 띄우면 바로 여기에 나타납니다 ☕</p>' +
      '<p class="pl-wait-sub">잠시만 기다려 주세요…</p>' +
    '</div>';
  }

  function playerLiveOnlyHTML(st) {
    return '<div class="pl-qhead">' +
        '<span class="pl-qemoji" aria-hidden="true">' + esc(st.gameEmoji || "🎮") + '</span>' +
        '<div><h2>' + esc(st.gameTitle || "게임") + '</h2><p>현장 게임</p></div>' +
      '</div>' +
      '<div class="pl-liveonly">' +
        '<div class="pl-liveonly-emoji" aria-hidden="true">🎤</div>' +
        '<h3>현장에서 직접 말하고 움직이는 게임이에요!</h3>' +
        '<p>이 게임은 사회자 화면을 보며 현장에서 함께 즐겨 주세요. 폰으로는 답을 받지 않아요.</p>' +
      '</div>';
  }

  function feedbackHTML() {
    var fb = P.fb;
    return '<div class="pl-feedback' + (fb ? " " + fb.kind : "") + '" id="pl-feedback" aria-live="polite"' + (fb ? "" : " hidden") + '>' + (fb ? esc(fb.text) : "") + '</div>';
  }

  function playerQuestionHTML(st) {
    var gid = st.gameId, item = st.item;
    var head = '<div class="pl-qhead">' +
        '<span class="pl-qemoji" aria-hidden="true">' + esc(st.gameEmoji || "🎮") + '</span>' +
        '<div><h2>' + esc(st.gameTitle || "") + '</h2><p>' + ((Number(st.questionIdx) || 0) + 1) + ' / ' + (st.questionTotal || 0) + '</p></div>' +
      '</div>';
    var body = "";
    if (gid === "chain") {
      body =
        '<div class="pl-prompt-wrap">' +
          '<span class="pl-badge">' + esc(item.kind === "성경" ? "성경 구절" : item.kind) + '</span>' +
          '<div class="pl-prompt">' + esc(item.prompt) + '</div>' +
          '<p class="pl-arrow">↓ 이어서 말해 보세요</p>' +
        '</div>' +
        '<div class="pl-inputrow">' +
          '<input id="pl-answer" class="pl-input" type="text" placeholder="뒷말을 입력하세요" autocomplete="off" enterkeyhint="send" value="' + esc(P.draft) + '">' +
          '<button class="pl-send" id="pl-submit" type="button">정답 보내기</button>' +
        '</div>';
    } else if (gid === "shadow") {
      body =
        '<div class="pl-shadow">' +
          '<span class="pl-badge">' + esc(item.cat) + '</span>' +
          '<div class="pl-big-num">' + esc(item.len) + '<small>글자</small></div>' +
          '<p class="pl-lead">' + esc(item.cat) + ' — ' + esc(item.len) + '글자 낱말을 입력해 보세요.</p>' +
        '</div>' +
        '<div class="pl-inputrow">' +
          '<input id="pl-answer" class="pl-input" type="text" placeholder="' + esc(item.len + "글자 낱말") + '" autocomplete="off" enterkeyhint="send" value="' + esc(P.draft) + '">' +
          '<button class="pl-send" id="pl-submit" type="button">정답 보내기</button>' +
        '</div>';
    } else if (gid === "speed") {
      var rows = (item.rows || []).map(function (r) {
        var idx = r.w.indexOf(r.c);
        var word;
        if (idx < 0) word = esc(r.w);
        else word = esc(r.w.slice(0, idx)) + '<span class="pl-br">(</span><span class="hl">' + esc(r.c) + '</span><span class="pl-br">)</span>' + esc(r.w.slice(idx + 1));
        return '<div class="pl-speed-row"><span class="pl-speed-word">' + word + '</span><span class="pl-speed-mark">?</span></div>';
      }).join("");
      body =
        '<div class="pl-speed">' + rows + '</div>' +
        '<p class="pl-lead">괄호 안 글자를 위에서 아래로 이으면 한 문장이 돼요.</p>' +
        '<div class="pl-inputrow">' +
          '<input id="pl-answer" class="pl-input" type="text" placeholder="완성된 문장을 입력하세요" autocomplete="off" enterkeyhint="send" value="' + esc(P.draft) + '">' +
          '<button class="pl-send" id="pl-submit" type="button">정답 보내기</button>' +
        '</div>';
    } else if (gid === "orders") {
      var used = usedTileMap(P.orderText, item.tiles || []);
      var tiles = (item.tiles || []).map(function (ch, i) {
        var u = !!used[i];
        return '<button class="pl-tile' + (u ? " is-used" : "") + '" type="button" data-pl-tile="' + i + '"' + (u ? ' disabled aria-disabled="true"' : '') + '>' + esc(ch) + '</button>';
      }).join("");
      body =
        '<div class="pl-orders">' +
          '<span class="pl-badge">' + esc(item.len) + '글자 조합 · 숨은 지령</span>' +
          '<p class="pl-lead">글자판을 눌러 숨은 지령을 완성하세요. 직접 입력도 됩니다.</p>' +
          '<input id="pl-orders-input" class="pl-input pl-orders-input" type="text" placeholder="글자를 조합해 보세요" autocomplete="off" enterkeyhint="send" value="' + esc(P.orderText) + '">' +
          '<div class="pl-tiles">' + tiles + '</div>' +
          '<div class="pl-tools">' +
            '<button class="pl-mini" type="button" id="pl-orders-back">⌫ 한 글자</button>' +
            '<button class="pl-mini" type="button" id="pl-orders-clear">↺ 다시</button>' +
            '<button class="pl-send" id="pl-submit" type="button">정답 보내기</button>' +
          '</div>' +
        '</div>';
    } else if (gid === "blank") {
      var parts = String(item.verse || "").split("{}");
      var verse = "";
      parts.forEach(function (p, i) {
        verse += esc(p);
        if (i < item.blanks) {
          var bi = P.blankPicks[i];
          var w = (bi === null || bi === undefined) ? "" : item.bank[bi];
          verse += '<button type="button" class="pl-slot' + (w ? " filled" : " empty") + '" data-pl-slot="' + i + '" aria-label="빈칸 ' + (i + 1) + '">' + (w ? esc(w) : "빈칸 " + (i + 1)) + '</button>';
        }
      });
      var bank = (item.bank || []).map(function (w, i) {
        var usedChip = P.blankPicks.indexOf(i) !== -1;
        return '<button type="button" class="pl-chip' + (usedChip ? " used" : "") + '" data-pl-chip="' + i + '"' + (usedChip ? ' disabled aria-disabled="true"' : '') + '>' + esc(w) + '</button>';
      }).join("");
      body =
        '<div class="pl-blank">' +
          '<div class="pl-blank-head"><span class="pl-badge">' + esc(item.ref) + '</span><span class="pl-tag">개역개정</span></div>' +
          '<p class="pl-verse">' + verse + '</p>' +
          '<div class="pl-bank">' + bank + '</div>' +
          '<input id="pl-blank-typed" class="pl-input" type="text" placeholder="또는 직접 입력 (빈칸 ' + item.blanks + '개, 쉼표로 구분)" autocomplete="off" enterkeyhint="send" value="' + esc(P.blankTyped) + '">' +
          '<div class="pl-tools">' +
            '<button class="pl-mini" type="button" id="pl-blank-reset">↺ 다시</button>' +
            '<button class="pl-send" id="pl-submit" type="button">정답 보내기</button>' +
          '</div>' +
          '<p class="pl-tip">빈칸을 누르면 지워집니다.</p>' +
        '</div>';
    } else if (gid === "ox") {
      var wrongOx = P.oxWrong;
      body =
        '<div class="pl-prompt-wrap">' +
          '<span class="pl-badge">⭕ 맞다 / ❌ 아니다</span>' +
          '<div class="pl-prompt">' + esc(item.q) + '</div>' +
        '</div>' +
        '<div class="pl-touch-grid two">' +
          '<button type="button" class="pl-touch-btn ox-o' + (wrongOx === "o" ? " is-wrong" : "") + '" data-pl-ox="o">' +
            '<span class="pl-touch-emoji">⭕</span><span class="pl-touch-label">맞다</span></button>' +
          '<button type="button" class="pl-touch-btn ox-x' + (wrongOx === "x" ? " is-wrong" : "") + '" data-pl-ox="x">' +
            '<span class="pl-touch-emoji">❌</span><span class="pl-touch-label">아니다</span></button>' +
        '</div>' +
        '<p class="pl-tip">버튼을 한 번 탭하면 바로 채점됩니다.</p>';
    } else if (isChoiceGame(gid)) {
      var wrongMap = P.choiceWrong || {};
      var optsHtml = (item.options || []).map(function (o, i) {
        var cls = "pl-touch-btn choice" + (wrongMap[i] ? " is-wrong" : "");
        return '<button type="button" class="' + cls + '" data-pl-choice="' + i + '"' + (wrongMap[i] ? ' aria-disabled="true"' : '') + '>' +
          '<b class="pl-choice-num">' + (i + 1) + '</b><span class="pl-choice-text">' + esc(o) + '</span></button>';
      }).join("");
      var leadHtml;
      if (gid === "emoji_quiz" || gid === "praise_emoji") {
        leadHtml = '<div class="pl-emoji-stage" aria-label="이모지 조합">' + esc(item.emoji) + '</div>' +
          (item.hint ? '<p class="pl-lead pl-emoji-hint">💡 ' + esc(item.hint) + '</p>' : '');
      } else if (gid === "quote") {
        leadHtml = '<div class="pl-prompt-wrap"><span class="pl-badge">💬 이 말을 한 사람은?</span>' +
          '<div class="pl-quote">“' + esc(item.quote) + '”</div></div>';
      } else if (gid === "assoc") {
        leadHtml = '<div class="pl-prompt-wrap"><span class="pl-badge">🔍 이 성경책은?</span>' +
          '<div class="pl-clues">' + (item.clues || []).map(function (c) { return '<span class="pl-clue">' + esc(c) + '</span>'; }).join("") + '</div></div>';
      } else {
        leadHtml = '<div class="pl-prompt-wrap"><span class="pl-badge">' + (gid === "nonsense" ? "🤪 넌센스 퀴즈" : gid === "church_trivia" ? "⛪ 교회 상식" : "1~4번 중 하나를 탭!") + '</span>' +
          '<div class="pl-prompt">' + esc(item.q) + '</div></div>';
      }
      body = leadHtml +
        '<div class="pl-touch-grid choice-grid">' + optsHtml + '</div>' +
        '<p class="pl-tip">보기 카드를 한 번 탭하면 바로 채점됩니다.</p>';
    } else if (gid === "action_card") {
      body =
        '<div class="pl-directive">' +
          '<span class="pl-badge">🎴 ' + esc(item.cat || "행동 지령") + ' · ' + esc(item.sec) + '초</span>' +
          '<p class="pl-lead">사회자가 뽑은 지령 카드예요! 지금 바로 수행하세요.</p>' +
          '<div class="pl-directive-card">' + esc(item.mission) + '</div>' +
        '</div>' +
        '<button type="button" class="pl-send pl-action-done" id="pl-action-done">✅ 완료! (먼저 누르면 1등)</button>' +
        '<p class="pl-tip">수행을 마친 뒤 누르세요. 사회자 화면 순위판에 도착한 순서대로 올라갑니다.</p>';
    } else if (gid === "memory_game") {
      if (!P.mem || P.mem.roundId !== st.roundId) initMemory(st);
      var mem = P.mem;
      var memCards = item.cards || [];
      var matchedCards = Object.keys(mem.matched).length;
      var memCells = mem.order.map(function (ci) {
        var c = memCards[ci] || { t: "" };
        var isOpen = mem.open.indexOf(ci) !== -1;
        var isMatched = !!mem.matched[ci];
        var show = isOpen || isMatched;
        var cls = "pl-mem-card" + (show ? " is-open" : "") + (isMatched ? " is-matched" : "") + (c.s === 0 ? " is-side-a" : " is-side-b");
        return '<button type="button" class="' + cls + '" data-pl-mem="' + ci + '"' + (isMatched ? ' disabled aria-disabled="true"' : '') + (show ? '' : ' aria-label="뒤집힌 카드"') + '>' +
          (show ? '<span class="pl-mem-face">' + esc(c.t) + '</span>' : '<span class="pl-mem-back" aria-hidden="true">🧠</span>') + '</button>';
      }).join("");
      body =
        '<div class="pl-prompt-wrap"><span class="pl-badge">🧠 ' + esc(item.theme || "기억력") + ' · ' + (memCards.length / 2) + '쌍</span>' +
          '<p class="pl-lead">카드 두 장을 눌러 뒤집으세요. 같은 짝이면 그대로 열리고, 다르면 다시 덮여요.</p></div>' +
        '<div class="pl-mem-status">맞힌 짝 <b>' + Math.floor(matchedCards / 2) + ' / ' + (memCards.length / 2) + '</b> · 뒤집은 횟수 <b>' + mem.flips + '</b></div>' +
        '<div class="pl-mem-grid" role="group" aria-label="기억력 카드 ' + memCards.length + '장">' + memCells + '</div>' +
        '<p class="pl-tip">' + (memCards.length / 2) + '쌍을 모두 맞히면 자동으로 순위 등록!</p>';
    } else if (gid === "chosung") {
      var chTiles = String(item.chosung || "").split("").map(function (c) { return '<span class="pl-cho-tile">' + esc(c) + '</span>'; }).join("");
      body =
        '<div class="pl-cho-wrap">' +
          '<span class="pl-badge">' + esc(item.cat || "성경 초성") + ' · ' + esc(item.len || 0) + '글자</span>' +
          '<div class="pl-cho-line">' + chTiles + '</div>' +
          '<p class="pl-lead">💡 ' + esc(item.hint || "") + '</p>' +
          (item.ref ? '<p class="pl-ref">' + esc(item.ref) + ' (개역개정)</p>' : '') +
        '</div>' +
        '<div class="pl-inputrow">' +
          '<input id="pl-answer" class="pl-input pl-input-big" type="text" placeholder="초성에 맞는 답을 입력하세요" autocomplete="off" enterkeyhint="send" value="' + esc(P.draft) + '">' +
          '<button class="pl-send" id="pl-submit" type="button">정답 보내기</button>' +
        '</div>';
    } else if (gid === "match") {
      if (!P.match) P.match = { sel: null, matched: {} };
      var mt = P.match;
      var matchedRight = {};
      Object.keys(mt.matched).forEach(function (lk) { matchedRight[mt.matched[lk]] = true; });
      var leftTiles = (item.left || []).map(function (t, i) {
        var done = mt.matched[i] !== undefined;
        var cls = "pl-match-tile" + (done ? " is-matched" : (mt.sel === i ? " is-sel" : ""));
        return '<button type="button" class="' + cls + '" data-pl-left="' + i + '"' + (done ? ' disabled aria-disabled="true"' : '') + '>' + esc(t.t) + (done ? ' <i>✓</i>' : '') + '</button>';
      }).join("");
      var rightTiles = (item.right || []).map(function (t, i) {
        var done = !!matchedRight[i];
        var cls = "pl-match-tile" + (done ? " is-matched" : "");
        return '<button type="button" class="' + cls + '" data-pl-right="' + i + '"' + (done ? ' disabled aria-disabled="true"' : '') + '>' + esc(t.t) + (done ? ' <i>✓</i>' : '') + '</button>';
      }).join("");
      var doneCnt = Object.keys(mt.matched).length;
      body =
        '<div class="pl-match-progress">맞힌 짝 <b>' + doneCnt + ' / ' + (item.left || []).length + '</b>' +
          (mt.sel !== null && mt.sel !== undefined ? ' · <span>이제 오른쪽 타일을 탭하세요</span>' : '') + '</div>' +
        '<div class="pl-match-grid">' +
          '<div class="pl-match-col"><h4>' + esc(item.leftLabel || "왼쪽") + '</h4>' + leftTiles + '</div>' +
          '<div class="pl-match-col"><h4>' + esc(item.rightLabel || "오른쪽") + '</h4>' + rightTiles + '</div>' +
        '</div>' +
        '<p class="pl-tip">왼쪽 타일을 누르고 짝이 맞는 오른쪽 타일을 누르세요. 틀리면 다시 고르면 돼요.</p>';
    } else if (gid === "timeline") {
      var picks = P.timeline || [];
      var evs = item.events || [];
      var cards = evs.map(function (t, i) {
        var pos = picks.indexOf(i);
        return '<button type="button" class="pl-tl-card' + (pos !== -1 ? " is-picked" : "") + '" data-pl-tl="' + i + '"' +
          ' aria-pressed="' + (pos !== -1 ? 'true' : 'false') + '">' +
          '<span class="pl-tl-num">' + (pos !== -1 ? (pos + 1) : "?") + '</span>' +
          '<span class="pl-tl-text">' + esc(t) + '</span></button>';
      }).join("");
      body =
        '<div class="pl-prompt-wrap"><span class="pl-badge">⚡ ' + esc(item.title || "성경 사건") + '</span>' +
          '<p class="pl-lead">일어난 순서대로 <b>1 → 2 → 3 → 4</b> 탭하세요. 다시 누르면 취소됩니다.</p></div>' +
        '<div class="pl-tl-list">' + cards + '</div>' +
        '<div class="pl-tl-status">' + picks.length + ' / ' + evs.length + ' 선택' + (picks.length === evs.length ? ' · 채점!' : '') + '</div>';
    }
    return head + body + feedbackHTML();
  }

  function playerSolvedHTML(st) {
    var rankTxt = P.rank ? (rankMedal(P.rank) + " " + P.rank + "등") : "⏳ 순위 확인 중…";
    var timeTxt = (P.rank && P.ms) ? fmtMs(P.ms) : "";
    return '<div class="pl-qhead">' +
        '<span class="pl-qemoji" aria-hidden="true">' + esc(st.gameEmoji || "🎮") + '</span>' +
        '<div><h2>' + esc(st.gameTitle || "") + '</h2><p>' + ((Number(st.questionIdx) || 0) + 1) + ' / ' + (st.questionTotal || 0) + '</p></div>' +
      '</div>' +
      '<div class="pl-solved">' +
        '<div class="pl-solved-emoji" aria-hidden="true">🎉</div>' +
        '<h2 class="pl-solved-title">정답입니다!</h2>' +
        '<div class="pl-rank-big' + (P.rank ? ' has-rank' : '') + '" id="pl-rank-big">' + rankTxt + '</div>' +
        (timeTxt ? '<p class="pl-solved-time">' + esc(timeTxt) + ' 만에 정답!</p>' : '<p class="pl-solved-time">사회자 화면에서 순위를 매기는 중이에요…</p>') +
        '<p class="pl-solved-note">다음 문제는 사회자가 띄워 드립니다. 이 화면 그대로 기다려 주세요.</p>' +
      '</div>';
  }

  function playerBingoHTML(st) {
    var b = P.bingo;
    if (!b) return playerWaitingHTML();
    var n = b.gridSize;
    var called = (st.bingo && st.bingo.calledWords) || [];
    var calledSet = {};
    called.forEach(function (w) { calledSet[w] = 1; });
    var latest = called.length ? called[called.length - 1] : "";
    var lines = countBingoLines(b.marks, n);
    b.lines = lines;
    var target = b.targetLines;
    var cells = b.board.map(function (w, i) {
      var cls = "pl-cell";
      if (b.marks[i]) cls += " marked";
      if (calledSet[w]) cls += " called";
      if (String(w).length >= 5) cls += " is-long";
      if (String(w).length >= 9) cls += " is-xlong";
      return '<button type="button" class="' + cls + '" data-pl-cell="' + i + '" aria-pressed="' + (b.marks[i] ? "true" : "false") + '">' + esc(w) + '</button>';
    }).join("");
    var banner = "";
    if (b.claimed) {
      var rankTxt = b.rank ? (rankMedal(b.rank) + " " + b.rank + "등") : "⏳ 순위 확인 중…";
      banner = '<div class="pl-bingo-banner">' +
          '<div class="pl-bingo-emoji" aria-hidden="true">🎉</div>' +
          '<h2>BINGO!</h2>' +
          '<div class="pl-rank-big' + (b.rank ? ' has-rank' : '') + '">' + rankTxt + '</div>' +
          '<p class="pl-solved-time">' + (b.rank && b.ms ? esc(fmtMs(b.ms)) + ' 만에 완성!' : '사회자 화면에서 순위를 매기는 중이에요…') + '</p>' +
        '</div>';
    }
    return '<div class="pl-qhead">' +
        '<span class="pl-qemoji" aria-hidden="true">' + esc(st.gameEmoji || "🎯") + '</span>' +
        '<div><h2>' + esc(st.gameTitle || "빙고") + '</h2><p>' + n + '×' + n + ' 빙고판 · 목표 ' + target + '줄</p></div>' +
      '</div>' +
      '<div class="pl-called">' +
        (latest ? '<div class="pl-called-latest">📣 방금 부른 낱말 <b>' + esc(latest) + '</b></div>' : '<div class="pl-called-latest is-empty">사회자가 낱말을 뽑으면 여기에 보여요</div>') +
        (called.length ? '<div class="pl-called-chips">' + called.slice().reverse().map(function (w) { return '<span class="pl-called-chip">' + esc(w) + '</span>'; }).join("") + '</div>' : '') +
      '</div>' +
      banner +
      '<div class="pl-bingo-status">내 빙고: <b>' + lines + '줄</b> <span>/ 목표 ' + target + '줄</span></div>' +
      '<div class="pl-bingo-grid cols-' + n + '" role="group" aria-label="내 빙고판 ' + n + '×' + n + '">' + cells + '</div>' +
      '<p class="pl-tip">뽑힌 낱말은 금색 테두리로 표시돼요. 사회자가 부른 낱말을 터치해 체크하고, 목표 ' + target + '줄을 채우면 자동으로 BINGO!</p>';
  }

  /* ---- player: 받기 ---- */
  function loadOrMakeBoard(roundId, n, words) {
    var saved = ssRead(PLS.board);
    if (saved && saved.roundId === roundId && saved.gridSize === n &&
        Array.isArray(saved.board) && saved.board.length === n * n) {
      var marks = [];
      for (var i = 0; i < n * n; i++) marks.push(!!(saved.marks && saved.marks[i]));
      return {
        roundId: roundId, gridSize: n, board: saved.board.slice(), marks: marks,
        claimed: !!saved.claimed, rank: Number(saved.rank) || 0, ms: Number(saved.ms) || 0,
        targetLines: 2, calledWords: [], lines: countBingoLines(marks, n)
      };
    }
    var board = shuffleArr(words.slice()).slice(0, n * n);
    var marks2 = [];
    for (var k = 0; k < n * n; k++) marks2.push(false);
    return { roundId: roundId, gridSize: n, board: board, marks: marks2, claimed: false, rank: 0, ms: 0, targetLines: 2, calledWords: [], lines: 0 };
  }
  function saveBoard() {
    if (!P.bingo) return;
    ssWrite(PLS.board, { roundId: P.bingo.roundId, gridSize: P.bingo.gridSize, board: P.bingo.board, marks: P.bingo.marks, claimed: P.bingo.claimed, rank: P.bingo.rank, ms: P.bingo.ms });
  }

  function playerHandleState(st) {
    if (!st || typeof st !== "object") return;
    if (!st.active) {
      if (!P.state) return;
      P.state = null; P.roundId = ""; P.solved = false; P.pending = false; P.rank = 0; P.ms = 0; P.fb = null;
      P.bingo = null; resetDrafts(); clearTimeout(P.retryTimer);
      renderPlayer();
      return;
    }
    if (st.mode === "bingo" || isBingoId(st.gameId)) {
      var b = st.bingo || {};
      var n = (b.gridSize === 5) ? 5 : 4;
      var words = Array.isArray(b.words) ? b.words : [];
      if (words.length < n * n) return;
      if (!P.bingo || P.bingo.roundId !== st.roundId || P.bingo.gridSize !== n) {
        P.bingo = loadOrMakeBoard(st.roundId, n, words);
      }
      P.bingo.targetLines = (b.targetLines === 1 || b.targetLines === 3) ? b.targetLines : 2;
      P.bingo.calledWords = Array.isArray(b.calledWords) ? b.calledWords.slice() : [];
      P.state = st; P.roundId = st.roundId; P.solved = false; P.pending = false; P.fb = null;
      saveBoard();
      renderPlayer();
      maybeBingoClaim();
      return;
    }
    if (st.roundId === P.roundId && P.state && P.state.mode !== "bingo") return;   /* 같은 문제는 그대로 */
    P.state = st; P.roundId = st.roundId; P.solved = false; P.pending = false; P.rank = 0; P.ms = 0; P.fb = null;
    P.bingo = null;
    resetDrafts(); clearTimeout(P.retryTimer);
    renderPlayer();
  }

  function playerHandleRank(p) {
    if (!p || !p.roundId) return;
    var ranks = Array.isArray(p.ranks) ? p.ranks : [];
    if (P.bingo && p.roundId === P.bingo.roundId) {
      var mineB = null;
      ranks.forEach(function (r) { if (r && r.id === P.id) mineB = r; });
      if (mineB && (P.bingo.rank !== mineB.rank || P.bingo.ms !== mineB.ms)) {
        P.bingo.rank = mineB.rank; P.bingo.ms = mineB.ms; P.bingo.claimed = true;
        saveBoard(); renderPlayer();
      }
      return;
    }
    if (P.state && P.state.mode !== "bingo" && p.roundId === P.roundId) {
      var mine = null;
      ranks.forEach(function (r) { if (r && r.id === P.id) mine = r; });
      if (mine && (P.rank !== mine.rank || P.ms !== mine.ms)) {
        P.rank = mine.rank; P.ms = mine.ms; P.pending = false;
        renderPlayer();
      }
    }
  }

  /* ---- player: 보내기 ---- */
  function usedTileMap(text, tiles) {
    var used = {};
    var chars = String(text || "").split("");
    var avail = tiles.slice();
    for (var k = 0; k < chars.length; k++) {
      var hit = avail.indexOf(chars[k]);
      if (hit === -1) return {};   /* 직접 입력한 글자가 글자판에 없으면 표시하지 않음 */
      used[hit] = true;
      avail[hit] = null;
    }
    return used;
  }
  function parseBlankTyped(txt, n) {
    txt = String(txt || "").trim();
    if (!txt) return null;
    var parts;
    if (/[,，\n]/.test(txt)) parts = txt.split(/[,，\n]+/);
    else if (n > 1) parts = txt.split(/\s+/);
    else parts = [txt];
    parts = parts.map(function (s) { return s.trim(); }).filter(function (s) { return s.length > 0; });
    return parts.length === n ? parts : null;
  }
  function checkBlankPlayer(item) {
    var parts = [];
    var typed = String(P.blankTyped || "").trim();
    if (typed) {
      var parsed = parseBlankTyped(typed, item.blanks);
      if (!parsed) return { ok: false, error: "빈칸 " + item.blanks + "개를 순서대로 적어 주세요 (쉼표로 구분)" };
      parts = parsed;
    } else {
      for (var i = 0; i < item.blanks; i++) {
        var bi = P.blankPicks[i];
        if (bi === null || bi === undefined) return { ok: false, error: "빈칸 " + (i + 1) + "번을 채워 주세요" };
        parts.push(item.bank[bi]);
      }
    }
    var hashes = parts.map(function (w) { return hashRaw(normAnswer(w)); });
    var ok = hashes.length === item.hashes.length && hashes.every(function (h, k) { return h === item.hashes[k]; });
    return { ok: ok, parts: hashes };
  }

  function updateFeedback(shake) {
    var el = $("#pl-feedback");
    if (!el) return;
    var fb = P.fb;
    el.hidden = !fb;
    el.className = "pl-feedback" + (fb ? " " + fb.kind : "");
    el.textContent = fb ? fb.text : "";
    if (shake) {
      el.classList.remove("shake");
      void el.offsetWidth;
      el.classList.add("shake");
    }
  }
  function clearWrongFeedback() {
    if (P.fb && P.fb.kind !== "ok") { P.fb = null; updateFeedback(); }
  }

  /* 이름 확인 (매 탭마다 필요) */
  function requirePlayerName() {
    var nameEl = $("#pl-name");
    var nm = cleanName(nameEl ? nameEl.value : P.name);
    if (!nm) {
      P.fb = { kind: "warn", text: "먼저 이름을 적어 주세요 🙂" };
      return null;
    }
    P.name = nm; saveName();
    return nm;
  }
  function shakePlayerFeedback() {
    var el = $("#pl-feedback");
    if (!el) return;
    el.classList.remove("shake");
    void el.offsetWidth;
    el.classList.add("shake");
  }
  /* 정답을 보내고 “정답입니다!” 화면으로 */
  function markSolvedAndSend(payload) {
    var st = P.state;
    if (!st) return;
    P.solved = true; P.pending = true; P.rank = 0; P.ms = 0; P.fb = null;
    Sound.success();
    rtSend("quiz-answer", payload);
    renderPlayer();
    clearTimeout(P.retryTimer);
    P.retryTimer = setTimeout(function () { if (P.solved && P.pending && !P.rank) rtSend("quiz-answer", payload); }, 2500);
  }

  function playerSubmit() {
    var st = P.state;
    if (!st || !st.active || !st.playable || !st.item || P.solved) return;
    if (st.mode === "bingo" || isBingoId(st.gameId)) return;
    var nm = requirePlayerName();
    if (!nm) { updateFeedback(); var ne = $("#pl-name"); if (ne) ne.focus(); return; }
    var gid = st.gameId, item = st.item;
    var res;
    if (gid === "blank") {
      res = checkBlankPlayer(item);
      if (res.error) { P.fb = { kind: "warn", text: res.error }; updateFeedback(); return; }
    } else {
      var raw = (gid === "orders")
        ? (($("#pl-orders-input") && $("#pl-orders-input").value) || P.orderText || "")
        : (($("#pl-answer") && $("#pl-answer").value) || "");
      var norm = normAnswer(raw);
      if (!norm) { P.fb = { kind: "warn", text: "답을 적어 주세요 ✏️" }; updateFeedback(); return; }
      var h = hashRaw(norm);
      res = { ok: item.hashes.indexOf(h) !== -1, h: h };
    }
    if (!res.ok) {
      P.fb = { kind: "no", text: "😅 아쉬워요! 다시 도전해 보세요" };
      updateFeedback(true);
      Sound.fail();
      return;
    }
    var payload = { roundId: st.roundId, id: P.id, name: P.name };
    if (gid === "blank") payload.parts = res.parts; else payload.h = res.h;
    markSolvedAndSend(payload);
  }

  /* ---- player: 어른용 터치 게임 (O/X · 사지선다 · 짝맞추기 · 타임라인) ---- */
  function playerOxTap(val) {
    var st = P.state;
    if (!st || st.gameId !== "ox" || !st.item || P.solved) return;
    if (!requirePlayerName()) { renderPlayer(); shakePlayerFeedback(); return; }
    var h = hashRaw(normAnswer(val === "o" ? "O" : "X"));
    if (st.item.hashes.indexOf(h) !== -1) {
      markSolvedAndSend({ roundId: st.roundId, id: P.id, name: P.name, h: h });
      return;
    }
    P.oxWrong = val;
    P.fb = { kind: "no", text: "😅 아쉬워요! 다시 한번 생각해 보세요" };
    Sound.fail();
    renderPlayer();
    shakePlayerFeedback();
  }
  function playerChoiceTap(i) {
    var st = P.state;
    if (!st || !isChoiceGame(st.gameId) || !st.item || P.solved) return;
    var opts = st.item.options || [];
    if (i < 0 || i >= opts.length) return;
    if (P.choiceWrong && P.choiceWrong[i]) return;
    if (!requirePlayerName()) { renderPlayer(); shakePlayerFeedback(); return; }
    var h = hashRaw(normAnswer(opts[i]));
    if (st.item.hashes.indexOf(h) !== -1) {
      markSolvedAndSend({ roundId: st.roundId, id: P.id, name: P.name, h: h });
      return;
    }
    P.choiceWrong = P.choiceWrong || {};
    P.choiceWrong[i] = true;
    P.fb = { kind: "no", text: "😅 아쉬워요! 다시 골라 보세요" };
    Sound.fail();
    renderPlayer();
    shakePlayerFeedback();
  }
  /* 🎴 행동 지령 카드: 수행을 마치고 ‘완료!’를 누르면 사회자 순위판에 도착 순서대로 등록 */
  function playerActionDone() {
    var st = P.state;
    if (!st || st.gameId !== "action_card" || !st.item || P.solved) return;
    if (!requirePlayerName()) { renderPlayer(); shakePlayerFeedback(); return; }
    var h = hashRaw(normAnswer("완료"));
    if ((st.item.hashes || []).indexOf(h) === -1) return;
    markSolvedAndSend({ roundId: st.roundId, id: P.id, name: P.name, h: h });
  }
  /* 🧠 두뇌 기억력 퀴즈: 폰에 카드 12장을 섞어 놓고 두 장씩 뒤집어 짝을 맞춥니다 */
  function initMemory(st) {
    var cards = ((st && st.item && st.item.cards) || []).slice();
    var order = [];
    for (var i = 0; i < cards.length; i++) order.push(i);
    for (var t = 0; t < 8; t++) {
      shuffleArr(order);
      var same = true;
      for (var k = 0; k < order.length; k++) if (order[k] !== k) { same = false; break; }
      if (!same) break;
    }
    clearTimeout(P.memTimer);
    P.mem = { roundId: st.roundId, order: order, open: [], matched: {}, flips: 0, lock: false };
  }
  function playerMemTap(ci) {
    var st = P.state;
    if (!st || st.gameId !== "memory_game" || !st.item || P.solved) return;
    if (!P.mem || P.mem.roundId !== st.roundId) initMemory(st);
    var mem = P.mem;
    var cards = st.item.cards || [];
    if (mem.lock || mem.matched[ci] || mem.open.indexOf(ci) !== -1) return;
    if (typeof cards[ci] !== "object") return;
    mem.open.push(ci);
    Sound.click();
    if (mem.open.length < 2) { renderPlayer(); return; }
    if (!requirePlayerName()) {
      mem.open.pop();
      renderPlayer();
      shakePlayerFeedback();
      return;
    }
    mem.flips++;
    var a = mem.open[0], b = mem.open[1];
    if (cards[a].k === cards[b].k) {
      mem.matched[a] = true; mem.matched[b] = true;
      mem.open = [];
      Sound.pop();
      if (Object.keys(mem.matched).length >= cards.length) {
        var groups = {};
        Object.keys(mem.matched).forEach(function (ix) {
          var c = cards[Number(ix)];
          (groups[c.k] = groups[c.k] || []).push(c.t);
        });
        var canon = Object.keys(groups).map(function (k) { return groups[k].slice().sort().join("="); }).sort().join("|");
        var h = answerHash(canon);
        if ((st.item.hashes || []).indexOf(h) !== -1) {
          markSolvedAndSend({ roundId: st.roundId, id: P.id, name: P.name, h: h });
          return;
        }
      }
      renderPlayer();
      return;
    }
    mem.lock = true;
    renderPlayer();
    clearTimeout(P.memTimer);
    P.memTimer = setTimeout(function () {
      if (!P.mem) return;
      P.mem.open = []; P.mem.lock = false;
      renderPlayer();
    }, 800);
  }
  function playerMatchTap(side, i) {
    var st = P.state;
    if (!st || st.gameId !== "match" || !st.item || P.solved) return;
    var item = st.item;
    if (!P.match) P.match = { sel: null, matched: {} };
    var mt = P.match;
    if (side === "left") {
      if (mt.matched[i] !== undefined) return;
      mt.sel = (mt.sel === i) ? null : i;
      P.fb = null;
      Sound.click();
      renderPlayer();
      return;
    }
    if (mt.sel === null || mt.sel === undefined) {
      P.fb = { kind: "warn", text: "먼저 " + (item.leftLabel || "왼쪽") + " 타일을 누르세요" };
      renderPlayer();
      return;
    }
    var used = {};
    Object.keys(mt.matched).forEach(function (k) { used[mt.matched[k]] = true; });
    if (used[i]) return;
    if (!requirePlayerName()) { renderPlayer(); shakePlayerFeedback(); return; }
    var l = mt.sel;
    var rightT = (item.right[i] || {}).t || "";
    var rightHash = hashRaw(normAnswer(rightT));
    if ((item.left[l] || {}).h === rightHash) {
      mt.matched[l] = i;
      mt.sel = null;
      P.fb = null;
      Sound.pop();
      var doneCnt = Object.keys(mt.matched).length;
      if (doneCnt >= (item.left || []).length) {
        var canon = Object.keys(mt.matched).map(function (li) { return item.left[li].t + "=" + item.right[mt.matched[li]].t; }).sort().join("|");
        var hh = answerHash(canon);
        if ((item.hashes || []).indexOf(hh) === -1) { renderPlayer(); return; }
        markSolvedAndSend({ roundId: st.roundId, id: P.id, name: P.name, h: hh });
        return;
      }
      renderPlayer();
      return;
    }
    mt.sel = null;
    P.fb = { kind: "no", text: "😅 짝이 아니에요! 다시 골라 보세요" };
    Sound.fail();
    renderPlayer();
    shakePlayerFeedback();
  }
  function playerTimelineTap(i) {
    var st = P.state;
    if (!st || st.gameId !== "timeline" || !st.item || P.solved) return;
    var evs = st.item.events || [];
    if (i < 0 || i >= evs.length) return;
    if (!Array.isArray(P.timeline)) P.timeline = [];
    var pos = P.timeline.indexOf(i);
    if (pos !== -1) {
      P.timeline.splice(pos, 1);
      P.fb = null;
      Sound.click();
      renderPlayer();
      return;
    }
    if (P.timeline.length >= evs.length) return;
    P.timeline.push(i);
    P.fb = null;
    Sound.pop();
    if (P.timeline.length === evs.length) {
      var nm = cleanName($("#pl-name") ? $("#pl-name").value : P.name);
      if (!nm) {
        P.timeline.pop();
        P.fb = { kind: "warn", text: "먼저 이름을 적어 주세요 🙂" };
        renderPlayer();
        return;
      }
      P.name = nm; saveName();
      var seq = P.timeline.map(function (k) { return evs[k]; }).join("");
      var h = answerHash(seq);
      if ((st.item.hashes || []).indexOf(h) !== -1) {
        markSolvedAndSend({ roundId: st.roundId, id: P.id, name: P.name, h: h });
        return;
      }
      P.timeline = [];
      P.fb = { kind: "no", text: "😅 순서가 달라요! 다시 차례대로 눌러 보세요" };
      Sound.fail();
      renderPlayer();
      shakePlayerFeedback();
      return;
    }
    renderPlayer();
  }

  /* ---- player: 빙고 ---- */
  function sendBingoClaim() {
    var b = P.bingo; if (!b) return;
    rtSend("bingo-claim", {
      roundId: b.roundId, id: P.id, name: P.name || "성도", gridSize: b.gridSize, lines: b.lines,
      marks: b.marks.map(function (m) { return !!m; })
    });
  }
  function maybeBingoClaim() {
    var b = P.bingo;
    if (!b || b.claimed) return;
    b.lines = countBingoLines(b.marks, b.gridSize);
    if (b.lines >= b.targetLines) claimBingo();
  }
  function claimBingo() {
    var b = P.bingo;
    if (!b || b.claimed) return;
    var nameEl = $("#pl-name");
    P.name = cleanName((nameEl && nameEl.value) || P.name) || "성도";
    saveName();
    b.claimed = true; b.rank = 0; b.ms = 0;
    saveBoard();
    Sound.success();
    sendBingoClaim();
    renderPlayer();
    clearTimeout(P.retryTimer);
    P.retryTimer = setTimeout(function () { if (P.bingo && P.bingo.claimed && !P.bingo.rank) sendBingoClaim(); }, 2500);
  }
  function playerCellTap(i) {
    var st = P.state;
    if (!st || !isBingoId(st.gameId)) return;
    var b = P.bingo;
    if (!b || i < 0 || i >= b.marks.length) return;
    b.marks[i] = !b.marks[i];
    b.lines = countBingoLines(b.marks, b.gridSize);
    Sound.click();
    saveBoard();
    if (!b.claimed && b.lines >= b.targetLines) { claimBingo(); return; }
    renderPlayer();
  }

  /* ---- player: 글자판·빈칸 보조 ---- */
  function syncOrdersUI() {
    var st = P.state;
    if (!st || st.gameId !== "orders" || !st.item) return;
    var input = $("#pl-orders-input");
    if (input && input.value !== P.orderText) input.value = P.orderText;
    var used = usedTileMap(P.orderText, st.item.tiles || []);
    $$("[data-pl-tile]").forEach(function (b) {
      var i = Number(b.dataset.plTile);
      var u = !!used[i];
      b.classList.toggle("is-used", u);
      b.disabled = u;
      if (u) b.setAttribute("aria-disabled", "true"); else b.removeAttribute("aria-disabled");
    });
  }
  function playerTileTap(i) {
    var st = P.state;
    if (!st || !st.item) return;
    var tiles = st.item.tiles || [];
    if (typeof tiles[i] !== "string") return;
    if (P.orderText.length >= 24) return;
    P.orderText += tiles[i];
    Sound.pop();
    syncOrdersUI();
    clearWrongFeedback();
  }
  function orderBack() {
    if (!P.orderText) return;
    P.orderText = P.orderText.slice(0, -1);
    syncOrdersUI();
  }
  function playerChipTap(i) {
    var st = P.state;
    if (!st || !st.item || st.gameId !== "blank") return;
    var bank = st.item.bank || [];
    if (i < 0 || i >= bank.length) return;
    if (P.blankPicks.indexOf(i) !== -1) return;
    var slot = -1;
    for (var k = 0; k < st.item.blanks; k++) {
      if (P.blankPicks[k] === undefined || P.blankPicks[k] === null) { slot = k; break; }
    }
    if (slot === -1) { P.fb = { kind: "warn", text: "빈칸이 모두 찼습니다. 빈칸을 눌러 지우세요." }; updateFeedback(); return; }
    P.blankPicks[slot] = i;
    P.blankTyped = "";
    Sound.pop();
    P.fb = null;
    renderPlayer();
  }
  function playerSlotTap(i) {
    if (P.blankPicks[i] === undefined || P.blankPicks[i] === null) return;
    P.blankPicks[i] = null;
    Sound.click();
    renderPlayer();
  }

  /* ---- player: 이벤트 (위임) ---- */
  function initPlayerEvents() {
    var root = $("#player");
    if (!root) return;
    root.addEventListener("click", function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      var cell = t.closest("[data-pl-cell]");
      if (cell) { playerCellTap(Number(cell.dataset.plCell)); return; }
      var oxBtn = t.closest("[data-pl-ox]");
      if (oxBtn) { playerOxTap(oxBtn.dataset.plOx); return; }
      var chBtn = t.closest("[data-pl-choice]");
      if (chBtn) { playerChoiceTap(Number(chBtn.dataset.plChoice)); return; }
      var lBtn = t.closest("[data-pl-left]");
      if (lBtn) { playerMatchTap("left", Number(lBtn.dataset.plLeft)); return; }
      var rBtn = t.closest("[data-pl-right]");
      if (rBtn) { playerMatchTap("right", Number(rBtn.dataset.plRight)); return; }
      var tlBtn = t.closest("[data-pl-tl]");
      if (tlBtn) { playerTimelineTap(Number(tlBtn.dataset.plTl)); return; }
      var memBtn = t.closest("[data-pl-mem]");
      if (memBtn) { playerMemTap(Number(memBtn.dataset.plMem)); return; }
      var tile = t.closest("[data-pl-tile]");
      if (tile && P.state && P.state.gameId === "orders") { playerTileTap(Number(tile.dataset.plTile)); return; }
      var chip = t.closest("[data-pl-chip]");
      if (chip && P.state && P.state.gameId === "blank") { playerChipTap(Number(chip.dataset.plChip)); return; }
      var slot = t.closest("[data-pl-slot]");
      if (slot && P.state && P.state.gameId === "blank") { playerSlotTap(Number(slot.dataset.plSlot)); return; }
      if (t.closest("#pl-submit")) { playerSubmit(); return; }
      if (t.closest("#pl-action-done")) { playerActionDone(); return; }
      if (t.closest("#pl-orders-back")) { orderBack(); return; }
      if (t.closest("#pl-orders-clear")) { P.orderText = ""; syncOrdersUI(); return; }
      if (t.closest("#pl-blank-reset")) { P.blankPicks = []; P.blankTyped = ""; P.fb = null; renderPlayer(); return; }
    });
    root.addEventListener("input", function (e) {
      var t = e.target;
      if (!t || !t.id) return;
      if (t.id === "pl-name") { P.name = String(t.value || "").slice(0, 12).trim(); saveName(); return; }
      if (t.id === "pl-answer") { P.draft = t.value; clearWrongFeedback(); return; }
      if (t.id === "pl-orders-input") { P.orderText = t.value; syncOrdersUI(); clearWrongFeedback(); return; }
      if (t.id === "pl-blank-typed") { P.blankTyped = t.value; clearWrongFeedback(); return; }
    });
    root.addEventListener("keydown", function (e) {
      var t = e.target;
      if (e.key !== "Enter" || !t) return;
      if (t.id === "pl-answer" || t.id === "pl-orders-input" || t.id === "pl-blank-typed") {
        e.preventDefault();
        playerSubmit();
      }
    });
  }

  /* ---------------------------------------------------------------- events */
  document.addEventListener("click", function (e) {
    var el = e.target.closest ? e.target.closest("[data-act]") : null;
    if (el) {
      var act = el.dataset.act;
      if (act === "modal-close") { closeModal(); return; }
      if (act.indexOf("editor-") === 0) return;
      onAction(act, el);
      return;
    }
    var tile = e.target.closest ? e.target.closest("[data-tile]") : null;
    if (tile) {
      var game = state.game;
      if (!game || game.id !== "orders") return;
      var item = state.items[state.idx];
      var idx = Number(tile.dataset.tile);
      var answerLen = item.answer.replace(/\s/g, "").length;
      state.extra.pick = state.extra.pick || [];
      if (state.extra.pick.indexOf(idx) === -1 && state.extra.pick.length < answerLen) {
        state.extra.pick.push(idx);
        state.extra.msg = "";
        state.extra.msgKind = "";
        Sound.pop();
        renderGame();
      }
      return;
    }
    var word = e.target.closest ? e.target.closest("[data-word]") : null;
    if (word) {
      var g2 = state.game;
      if (!g2 || g2.id !== "blank") return;
      var it2 = state.items[state.idx];
      var bi = Number(word.dataset.word);
      var picks = state.extra.picks || [];
      if (picks.indexOf(bi) !== -1) return;
      var slot = picks.indexOf(null);
      if (slot === -1) { toast("빈칸이 모두 찼습니다. 하나를 눌러 지우세요."); return; }
      picks[slot] = bi;
      state.extra.picks = picks;
      state.extra.checked = false;
      state.extra.msg = "";
      Sound.pop();
      renderGame();
      return;
    }
    var blank = e.target.closest ? e.target.closest("[data-blank]") : null;
    if (blank) {
      var g3 = state.game;
      if (!g3 || g3.id !== "blank") return;
      var i3 = Number(blank.dataset.blank);
      if (state.extra.picks) {
        state.extra.picks[i3] = null;
        state.extra.checked = false;
        state.extra.msg = "";
        Sound.click();
        renderGame();
      }
      return;
    }
  });

  document.addEventListener("keydown", function (e) {
    var t = e.target;
    if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === " ") { e.preventDefault(); if (state.game && !isBingoGame(state.game)) Timer.toggle(); }
    else if (e.key === "ArrowRight") { if (state.game) { e.preventDefault(); next(); } }
    else if (e.key === "ArrowLeft") { if (state.game) { e.preventDefault(); prev(); } }
    else if (e.key === "r" || e.key === "R") { if (state.game) toggleReveal(); }
    else if (e.key === "s" || e.key === "S") { if (state.game) shuffleItems(); }
    else if (e.key === "f" || e.key === "F") { toggleFs(); }
    else if (e.key === "Escape") {
      if (!$("#modal").hidden) closeModal();
      else if (document.body.classList.contains("is-fs")) fakeFs(false);
      else closePanel();
    }
  });

  $("#timer-toggle").addEventListener("click", function () { if (state.game) Timer.toggle(); });
  $("#timer-reset").addEventListener("click", function () { Timer.reset(); Sound.click(); });
  $$("#timerbar [data-sec]").forEach(function (b) {
    b.addEventListener("click", function () { Timer.set(Number(b.dataset.sec)); Sound.click(); });
  });
  $$("#timerbar [data-step]").forEach(function (b) {
    b.addEventListener("click", function () { Timer.nudge(Number(b.dataset.step)); Sound.click(); });
  });

  /* 시간 직접 입력: 엔터·입력칸 밖 누름·값 변경 시 바로 적용 (5~600초) */
  var timerInput = $("#timer-input");
  function commitTimerInput() {
    if (!timerInput) return;
    var digits = String(timerInput.value).replace(/[^0-9]/g, "");
    var v = digits ? parseInt(digits, 10) : NaN;
    if (!digits || !isFinite(v)) { Timer.syncUI(); return; }
    var target = clampSec(v);
    if (target !== v) {
      toast("타이머는 " + TIMER_MIN + "초부터 " + TIMER_MAX + "초(10분)까지입니다.");
    }
    if (target === Timer.duration) { Timer.syncUI(); return; }
    Timer.set(target);
    Sound.click();
  }
  if (timerInput) {
    timerInput.addEventListener("input", function () {
      this.value = String(this.value).replace(/[^0-9]/g, "").slice(0, 3);
    });
    timerInput.addEventListener("keydown", function (e) {
      e.stopPropagation();
      if (e.key === "Enter") { e.preventDefault(); commitTimerInput(); this.blur(); }
    });
    timerInput.addEventListener("change", commitTimerInput);
    timerInput.addEventListener("blur", commitTimerInput);
    timerInput.addEventListener("focus", function () { this.select(); });
  }
  $("#timer-clock").addEventListener("click", function () {
    if (!timerInput) return;
    timerInput.focus();
    timerInput.select();
  });
  $("#btn-back").addEventListener("click", function () { location.hash = "#/"; });
  $("#btn-sound").addEventListener("click", function () {
    var on = Sound.toggle();
    this.textContent = on ? "🔊" : "🔇";
    this.setAttribute("aria-pressed", on ? "true" : "false");
  });
  $("#btn-edit").addEventListener("click", openEditor);
  $("#btn-panel").addEventListener("click", function () {
    if ($("#panel").classList.contains("is-open")) closePanel(); else openPanel();
  });
  $("#btn-fs").addEventListener("click", toggleFs);
  $("#scrim").addEventListener("click", closePanel);
  document.addEventListener("fullscreenchange", function () {
    var on = !!document.fullscreenElement;
    document.body.classList.toggle("is-fs", on);
    $("#btn-fs").textContent = on ? "⤡" : "⛶";
  });

  /* ---------------------------------------------------------------- router */
  function route() {
    var h = location.hash || "#/";
    var m = h.match(/^#\/g\/([a-z0-9_]+)/);
    if (m) {
      openGame(m[1]);
    } else {
      openHome();
    }
  }

  function init() {
    if (PLAY) {
      try { Timer.stopLoop(); } catch (e) {}
      initPlayer();
      return;
    }
    document.body.classList.add("has-panel");
    if (!GAMES.length) {
      $("#view").innerHTML = '<p class="lead">게임 데이터를 불러오지 못했습니다. data.js를 확인해 주세요.</p>';
      return;
    }
    $("#btn-sound").textContent = Sound.isOn() ? "🔊" : "🔇";
    $("#btn-sound").setAttribute("aria-pressed", Sound.isOn() ? "true" : "false");
    Timer.paint();
    Timer.syncUI();
    renderPanel();
    quizHostInit();
    window.addEventListener("hashchange", route);
    route();
  }

  init();
})();
