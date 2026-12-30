/* =========================================================
   요셉의 창고 — views (화면 렌더링 · QR · 인쇄 문서)
   ========================================================= */
'use strict';

function L(ko, en) { return ui.lang === 'en' ? en : ko; }
function enCat(id) { return (I18N.en['cat.' + id] || id); }
function enPm(m) { return (I18N.en['pm.' + String(m || 'cash').toLowerCase()] || m); }
function fmtMonth(ym) {
  var m = /^(\d{4})-(\d{2})$/.exec(String(ym || ''));
  if (!m) return String(ym || '');
  return ui.lang === 'en' ? (MON_EN[+m[2] - 1] + ' ' + m[1]) : (m[1] + '년 ' + (+m[2]) + '월');
}
function enDate(ymd) {
  var d = parseYMD(ymd);
  if (!d) return '';
  return MON_EN[d.getUTCMonth()] + ' ' + d.getUTCDate() + ', ' + d.getUTCFullYear();
}
function canSeePrivate() { return ui.role === 'admin' || ui.role === 'pastor'; }

/* ===================== QR (vendor, SVG 벡터) ===================== */
function qrSvg(text, px) {
  if (typeof window.qrcode !== 'function') {
    return '<div class="qr-fail">QR unavailable</div>';
  }
  try {
    var qr = window.qrcode(0, 'M');
    qr.addData(String(text));
    qr.make();
    var n = qr.getModuleCount();
    var m = 2, tot = n + m * 2;
    var seg = '';
    for (var r = 0; r < n; r++) {
      var c = 0;
      while (c < n) {
        if (!qr.isDark(r, c)) { c++; continue; }
        var start = c;
        while (c < n && qr.isDark(r, c)) c++;
        var len = c - start;
        seg += 'M' + (start + m) + ' ' + (r + m) + 'h' + len + 'v1h-' + len + 'z';
      }
    }
    var size = px || 120;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + tot + ' ' + tot + '" width="' + size + '" height="' + size + '" shape-rendering="crispEdges" role="img" aria-label="QR code">' +
      '<rect width="' + tot + '" height="' + tot + '" fill="#ffffff"/><path d="' + seg + '" fill="#111111"/></svg>';
  } catch (e) {
    return '<div class="qr-fail">QR error</div>';
  }
}

/* ===================== 잠금 화면 ===================== */
function renderLock() {
  var el = $('lockScreen');
  if (!el) return;
  if (ui.unlocked) { el.hidden = true; el.innerHTML = ''; return; }
  el.hidden = false;
  el.innerHTML =
    '<div class="lock-corner">' +
      '<button type="button" data-act="lang" data-lang="ko" class="' + (ui.lang === 'ko' ? 'on' : '') + '">한</button>' +
      '<button type="button" data-act="lang" data-lang="en" class="' + (ui.lang === 'en' ? 'on' : '') + '">EN</button>' +
    '</div>' +
    '<div class="lock-card" id="lockCard">' +
      '<div class="lock-mark" aria-hidden="true">🌾</div>' +
      '<h1>' + esc(t('app.name')) + '</h1>' +
      '<div class="lock-en">' + esc(t('app.en')) + '</div>' +
      '<p class="lock-sub">' + esc(t('lock.sub')) + '</p>' +
      '<form class="lock-form" id="lockForm" autocomplete="off" novalidate>' +
        '<label for="lockCode">' + esc(t('lock.code')) + '</label>' +
        '<div class="lock-field">' +
          '<input id="lockCode" type="password" inputmode="numeric" maxlength="16" autocomplete="current-password" placeholder="' + esc(t('lock.ph')) + '" aria-label="' + esc(t('lock.code')) + '">' +
        '</div>' +
        '<button class="lock-btn" id="lockSubmit" type="submit">' + esc(t('lock.open')) + '</button>' +
        '<p class="lock-msg" id="lockMsg" role="status" aria-live="polite"></p>' +
      '</form>' +
      '<div class="lock-demo-wrap">' +
        '<button type="button" class="lock-demo" data-act="demo-enter">' + esc(t('lock.demo')) + '</button>' +
        '<p class="lock-demo-hint">' + esc(t('lock.demoHint')) + '</p>' +
      '</div>' +
      '<p class="lock-note">' + esc(t('lock.note')) + '</p>' +
    '</div>';
}

/* ===================== 상단 바 · 탭 ===================== */
function paintVisit(d) {
  d = d || window.__hmAppVisitStats;
  var tEl = $('visitToday'), nEl = $('visitTotal');
  if (!tEl || !nEl) return;
  if (!d) { tEl.textContent = '–'; nEl.textContent = '–'; return; }
  function fmt(n) { try { return Number(n || 0).toLocaleString('en-US'); } catch (e) { return String(Number(n || 0)); } }
  tEl.textContent = d.today_visits == null ? '–' : fmt(d.today_visits);
  nEl.textContent = d.total_visits == null ? '–' : fmt(d.total_visits);
}

function renderTopbar() {
  var el = $('topbar');
  if (!el) return;
  if (!ui.unlocked) { el.hidden = true; el.innerHTML = ''; return; }
  el.hidden = false;
  var fsLabel = t('fs.' + ui.fs);
  var roleOpts = ROLES.map(function (r) {
    return '<option value="' + r + '"' + (ui.role === r ? ' selected' : '') + '>' + esc(roleLabel(r)) + '</option>';
  }).join('');
  el.innerHTML =
    '<div class="topbar-in">' +
      '<div class="brand">' +
        '<div class="brand-ico" aria-hidden="true">🌾</div>' +
        '<div class="brand-text"><h1>' + esc(t('app.name')) + '</h1><p>' + esc(t('app.tag')) + '</p></div>' +
      '</div>' +
      '<div class="utils">' +
        '<div class="seg cur-seg" id="curSeg" role="group" aria-label="' + esc(t('cur.label')) + '" title="' + esc(t('cur.label')) + '">' +
          '<button type="button" data-act="cur" data-cur="USD" class="' + (ui.cur === 'USD' ? 'on' : '') + '" aria-pressed="' + (ui.cur === 'USD') + '" title="' + esc(t('cur.usd')) + '">$</button>' +
          '<button type="button" data-act="cur" data-cur="KRW" class="' + (ui.cur === 'KRW' ? 'on' : '') + '" aria-pressed="' + (ui.cur === 'KRW') + '" title="' + esc(t('cur.krw')) + '">₩</button>' +
        '</div>' +
        '<div class="seg" role="group" aria-label="Language">' +
          '<button type="button" data-act="lang" data-lang="ko" class="' + (ui.lang === 'ko' ? 'on' : '') + '" aria-pressed="' + (ui.lang === 'ko') + '">한</button>' +
          '<button type="button" data-act="lang" data-lang="en" class="' + (ui.lang === 'en' ? 'on' : '') + '" aria-pressed="' + (ui.lang === 'en') + '">EN</button>' +
        '</div>' +
        '<button type="button" class="hbtn" data-act="fs-cycle" title="' + esc(t('fs.btn', { v: fsLabel })) + '">Aa ' + esc(fsLabel) + '</button>' +
        '<select class="hsel" id="roleSelect" aria-label="' + esc(t('role.label')) + '" title="' + esc(t('role.label')) + '">' + roleOpts + '</select>' +
        '<span class="visit" id="visitBadge" title="' + esc(t('visit.title')) + '"><span aria-hidden="true">👥</span> ' +
          esc(t('visit.today')) + ' <b id="visitToday">–</b> · ' + esc(t('visit.total')) + ' <b id="visitTotal">–</b></span>' +
        '<button type="button" class="hbtn" data-act="settings">⚙️ ' + esc(t('btn.settings')) + '</button>' +
        '<button type="button" class="hbtn" data-act="lock">🔒 ' + esc(t('btn.lock')) + '</button>' +
      '</div>' +
    '</div>';
  paintVisit(window.__hmAppVisitStats);
}

var TAB_META = [
  { key: 'dashboard', ico: '🏠' },
  { key: 'finance', ico: '💰' },
  { key: 'admin', ico: '👥' },
  { key: 'inventory', ico: '📦' }
];
function ensureTab() {
  var allowed = ROLE_TABS[ui.role] || ROLE_TABS.admin;
  if (allowed.indexOf(ui.tab) < 0) ui.tab = 'dashboard';
}
function renderTabs() {
  var el = $('tabbar');
  if (!el) return;
  if (!ui.unlocked) { el.hidden = true; el.innerHTML = ''; return; }
  el.hidden = false;
  ensureTab();
  var allowed = ROLE_TABS[ui.role] || ROLE_TABS.admin;
  var html = '<div class="tabbar-in" role="tablist">';
  TAB_META.forEach(function (tb) {
    if (allowed.indexOf(tb.key) < 0) return;
    html += '<button type="button" role="tab" class="tab' + (ui.tab === tb.key ? ' on' : '') + '" data-act="tab" data-tab="' + tb.key + '" aria-selected="' + (ui.tab === tb.key) + '">' +
      '<span class="ico" aria-hidden="true">' + tb.ico + '</span><span class="lbl">' + esc(t('nav.' + tb.key)) + '</span></button>';
  });
  html += '</div>';
  el.innerHTML = html;
}

function renderMain() {
  var el = $('main');
  if (!el) return;
  if (!ui.unlocked || !state) { el.hidden = true; el.innerHTML = ''; return; }
  el.hidden = false;
  ensureTab();
  var html = '';
  if (ui.demo) {
    html += '<div class="banner demo"><span>🧪 ' + esc(t('banner.demo')) + '</span><button type="button" class="btn sm" data-act="demo-exit">' + esc(t('banner.demoExit')) + '</button></div>';
  } else if (state.isSample) {
    html += '<div class="banner"><span>📋 ' + esc(t('banner.sample')) + '</span><button type="button" class="btn sm gold" data-act="sample-clear">' + esc(t('banner.sampleClear')) + '</button></div>';
  }
  if (ui.tab === 'dashboard') html += dashboardView();
  else if (ui.tab === 'finance') html += financeView();
  else if (ui.tab === 'admin') html += adminView();
  else if (ui.tab === 'inventory') html += inventoryView();
  el.innerHTML = html;
}

function render() {
  document.documentElement.setAttribute('data-fs', ui.fs);
  document.body.classList.toggle('locked', !ui.unlocked);
  renderLock();
  renderTopbar();
  renderTabs();
  renderMain();
  renderModal();
}
function renderAll() { render(); }

/* ===================== 대시보드 ===================== */
function quickActionHtml() {
  return '<div class="card">' +
    '<div class="card-h"><h3>' + esc(t('dash.quick')) + '</h3></div>' +
    '<div class="qa-grid">' +
      '<button type="button" class="qa" data-act="open-tx" data-type="income"><span class="qi">💰</span>' + esc(t('qa.addIncome')) + '</button>' +
      '<button type="button" class="qa" data-act="open-batch"><span class="qi">📋</span>' + esc(t('fin.batchBtn')) + '</button>' +
      '<button type="button" class="qa" data-act="open-item"><span class="qi">📦</span>' + esc(t('qa.addItem')) + '</button>' +
      (ui.cur !== 'KRW' ? '<button type="button" class="qa" data-act="go-fin" data-sub="statements"><span class="qi">📄</span>' + esc(t('qa.statements')) + '</button>' : '') +
      '<button type="button" class="qa" data-act="go-inv" data-sub="labels"><span class="qi">🔳</span>' + esc(t('qa.qr')) + '</button>' +
    '</div></div>';
}

function deadlineRowHtml(d) {
  var today = todayStr();
  var diff = dayDiff(today, d.date);
  var due;
  if (diff < 0) due = '<span class="badge danger">' + esc(t('dash.overdueDays', { n: -diff })) + '</span>';
  else if (diff === 0) due = '<span class="badge warn">' + esc(t('dash.dueToday')) + '</span>';
  else due = '<span class="badge ' + (diff <= 30 ? 'gold' : 'navy') + '">' + esc(t('dash.dueIn', { n: diff })) + '</span>';
  var title = d.t[ui.lang] || d.t.ko;
  var desc = d.d[ui.lang] || d.d.ko;
  return '<div class="mini-item" data-deadline="' + esc(d.id) + '">' +
    '<div class="mi-top"><span>' + esc(fmtDate(d.date, true)) + ' · ' + esc(title) + '</span>' + due + '</div>' +
    '<div class="tiny muted mt6">' + esc(desc) + '</div></div>';
}

function fmtShortMD(ymd) {
  var d = parseYMD(ymd);
  if (!d) return String(ymd || '');
  if (ui.lang === 'en') return MON_EN[d.getUTCMonth()] + ' ' + d.getUTCDate();
  return pad2(d.getUTCMonth() + 1) + '.' + pad2(d.getUTCDate());
}
function todoCardHtml() {
  var missing = receiptMissingCount();
  var care = attendanceCare();
  var openLoans = (state.loans || []).filter(function (l) { return !l.returnDate; });
  var overdue = openLoans.filter(loanOverdue).length;
  var items = [];
  items.push('<button type="button" class="todo-item ' + (missing ? 'warn' : 'ok') + '" id="todoReceipt" data-act="go-fin-receipt">' +
    '<span class="ti-ico" aria-hidden="true">📎</span>' +
    '<span class="ti-main"><b>' + esc(t('rc.missingShort')) + ' <span class="ti-num">' + missing + '</span></b></span>' +
    '<span class="ti-go">' + esc(t('dash.todoOpen')) + '</span></button>');
  items.push('<button type="button" class="todo-item ' + ((care.streak.length + care.first.length) ? 'warn' : 'ok') + '" id="todoCare" data-act="go-adm" data-sub="attendance">' +
    '<span class="ti-ico" aria-hidden="true">🫂</span>' +
    '<span class="ti-main"><b>' + esc(t('dash.todoCare')) + ' <span class="ti-num">' + (care.streak.length + care.first.length) + '</span></b>' +
      '<span class="ti-sub">' + esc(t('dash.todoCareLine', { a: care.streak.length, b: care.first.length, c: care.returned.length })) + '</span></span>' +
    '<span class="ti-go">' + esc(t('dash.todoOpen')) + '</span></button>');
  if (overdue > 0) {
    items.push('<button type="button" class="todo-item warn" id="todoOverdue" data-act="go-inv" data-sub="loans">' +
      '<span class="ti-ico" aria-hidden="true">📦</span>' +
      '<span class="ti-main"><b>' + esc(t('dash.todoOverdue')) + ' <span class="ti-num">' + overdue + '</span></b></span>' +
      '<span class="ti-go">' + esc(t('dash.todoOpen')) + '</span></button>');
  }
  return '<div class="card" id="todoCard"><div class="card-h"><h3>✅ ' + esc(t('dash.todoTitle')) + '</h3></div>' +
    '<div class="todo-list">' + items.join('') + '</div></div>';
}
function upcomingBirthdayCardHtml() {
  var up = upcomingBirthdays(30);
  var html = '<div class="card" id="bdayCard"><div class="card-h"><h3>🎂 ' + esc(t('bday.cardTitle')) + '</h3>' +
    '<button type="button" class="btn sm ghost" data-act="go-adm" data-sub="members">' + esc(t('bday.memberLink')) + '</button></div>';
  if (!up.length) return html + '<div class="empty">' + esc(t('bday.none')) + '</div></div>';
  html += '<div class="bday-list">' + up.map(function (u) {
    var m = u.member, info = u.info;
    var dLabel = fmtDate(info.solar, true);
    var sub = info.lunar
      ? t('bday.toSolar', { l: m.birthday, s: dLabel })
      : t('bday.solarText', { s: dLabel }) + ' · ' + t('bday.ageYear', { y: info.birth.y });
    var dday = info.days === 0 ? t('bday.today') : t('bday.dday', { n: info.days });
    return '<div class="bday-item" data-bday="' + esc(m.id) + '" data-days="' + info.days + '">' +
      '<div class="bday-mark" aria-hidden="true">' + (info.lunar ? '🌙' : '🎂') + '</div>' +
      '<div class="bday-main"><div class="bday-name"><b>' + esc(m.name) + '</b> <span class="badge gold">' + esc(posLabel(m.position)) + '</span>' +
        (info.lunar ? ' <span class="badge navy">' + esc(t('bday.lunar')) + '</span>' : '') + '</div>' +
        '<div class="bday-sub">' + esc(sub) + '</div></div>' +
      '<span class="badge ' + (info.days <= 7 ? 'gold' : 'navy') + ' bday-dday">' + esc(dday) + '</span>' +
    '</div>';
  }).join('') + '</div></div>';
  return html;
}

function dashboardView() {
  var all = state.transactions || [];
  var curM = currentMonth();
  var monthTx = all.filter(function (x) { return monthOf(x.date) === curM; });
  if (!monthTx.length && all.length) {
    var ms = monthsFromData();
    if (ms.length) {
      curM = ms[0];
      monthTx = all.filter(function (x) { return monthOf(x.date) === curM; });
    }
  }
  var inc = sumTx(monthTx, 'income');
  var exp = sumTx(monthTx, 'expense');
  var net = Math.round((inc - exp) * 100) / 100;
  var allNet = Math.round((sumTx(all, 'income') - sumTx(all, 'expense')) * 100) / 100;
  var mLabel = fmtMonth(curM);

  var html = '';
  html += '<div class="kpis">' +
    '<div class="kpi inc"><div class="k-lbl">' + esc(t('dash.incomeMonth')) + ' · ' + esc(mLabel) + '</div><div class="k-val" id="kpiIncome">' + money(inc) + '</div><div class="k-sub">' + esc(t('fin.totalIncome')) + '</div></div>' +
    '<div class="kpi exp"><div class="k-lbl">' + esc(t('dash.expenseMonth')) + ' · ' + esc(mLabel) + '</div><div class="k-val" id="kpiExpense">' + money(exp) + '</div><div class="k-sub">' + esc(t('fin.totalExpense')) + '</div></div>' +
    '<div class="kpi bal"><div class="k-lbl">' + esc(t('dash.balanceMonth')) + '</div><div class="k-val" id="kpiNet">' + money(net) + '</div><div class="k-sub">' + esc(t('dash.allBalance')) + ' ' + money(allNet) + '</div></div>' +
    '</div>';

  html += quickActionHtml();
  if (ui.cur === 'KRW') html += '<div class="banner cur-banner" id="krwBanner">🇰🇷 ' + esc(t('cur.krwBanner')) + '</div>';
  html += todoCardHtml();
  html += upcomingBirthdayCardHtml();

  var recent = txListSorted(all).slice(0, 5);
  html += '<div class="card"><div class="card-h"><h3>🧾 ' + esc(t('dash.recent')) + '</h3>' +
    '<button type="button" class="btn sm ghost" data-act="go-fin" data-sub="ledger">' + esc(t('dash.viewLedger')) + '</button></div>';
  if (!recent.length) html += '<div class="empty">' + esc(t('dash.noTx')) + '</div>';
  else {
    html += '<div class="tx-list">' + recent.map(function (x) { return txRowHtml(x, true); }).join('') + '</div>';
  }
  html += '</div>';

  if (ui.cur !== 'KRW') {
    var up = upcomingDeadlines(4);
    html += '<div class="card"><div class="card-h"><h3>📅 ' + esc(t('dash.taxUpcoming')) + '</h3>' +
      '<button type="button" class="btn sm ghost" data-act="go-fin" data-sub="tax">' + esc(t('dash.viewTax')) + '</button></div>';
    if (!up.length) html += '<div class="empty">' + esc(t('dash.taxNone')) + '</div>';
    else html += '<div class="mini-list">' + up.map(deadlineRowHtml).join('') + '</div>';
    html += '</div>';
  }

  /* 물품 현황 */
  var items = state.items || [];
  var openLoans = (state.loans || []).filter(function (l) { return !l.returnDate; });
  var overdueLoans = openLoans.filter(loanOverdue);
  html += '<div class="card"><div class="card-h"><h3>📦 ' + esc(t('dash.invSummary')) + '</h3>' +
    '<button type="button" class="btn sm ghost" data-act="go-inv" data-sub="items">' + esc(t('nav.inventory')) + ' →</button></div>' +
    '<div class="row">' +
      '<span class="badge navy">' + esc(t('dash.invTotal', { n: items.length })) + '</span>' +
      '<span class="badge ' + (openLoans.length ? 'warn' : 'ok') + '">' + esc(t('dash.invLoaned', { n: openLoans.length })) + '</span>' +
      '<span class="badge ' + (overdueLoans.length ? 'danger' : 'ok') + '">' + esc(t('dash.invOverdue', { n: overdueLoans.length })) + '</span>' +
    '</div></div>';

  /* 교회 웹앱 바로가기 */
  html += '<div class="card"><div class="card-h"><h3>⛪ ' + esc(t('dash.churchApps')) + '</h3></div>' +
    '<div class="ext-grid">' +
      '<a class="ext" href="../directory/"><span class="ei" aria-hidden="true">🗂️</span><span><b>' + esc(t('dash.extDirectory')) + '</b><span>' + esc(t('dash.extDirectoryD')) + '</span></span></a>' +
      '<a class="ext" href="../soon/"><span class="ei" aria-hidden="true">🏘️</span><span><b>' + esc(t('dash.extSoon')) + '</b><span>' + esc(t('dash.extSoonD')) + '</span></span></a>' +
      '<a class="ext" href="../report/"><span class="ei" aria-hidden="true">📋</span><span><b>' + esc(t('dash.extReport')) + '</b><span>' + esc(t('dash.extReportD')) + '</span></span></a>' +
    '</div></div>';

  html += '<p class="small muted" style="text-align:center;margin:2px 0 6px">🔒 ' + esc(t('banner.savedLocal')) + ' · JSON ▲▼</p>';
  return html;
}

/* ===================== 재정 (Finance) ===================== */
var FIN_TABS = ['ledger', 'report', 'statements', 'check', 'reconcile', 'tax', 'audit'];
function visibleFinTabs() {
  if (ui.cur === 'KRW') return FIN_TABS.filter(function (k) { return US_ONLY_FIN_TABS.indexOf(k) < 0; });
  return FIN_TABS.slice();
}
function financeView() {
  var tabs = visibleFinTabs();
  if (tabs.indexOf(ui.fin) < 0) ui.fin = 'ledger';
  var html = '<div class="subnav" role="tablist" id="finSubnav">' + tabs.map(function (k) {
    return '<button type="button" class="chip' + (ui.fin === k ? ' on' : '') + '" data-act="fin-sub" data-key="' + k + '">' + esc(t('fin.tab.' + k)) + '</button>';
  }).join('') + '</div>';
  if (ui.cur === 'KRW') html += '<p class="tiny muted us-note" id="usHiddenNote">🇺🇸 ' + esc(t('cur.usHidden')) + '</p>';
  if (ui.fin === 'ledger') html += finLedgerView();
  else if (ui.fin === 'report') html += finReportView();
  else if (ui.fin === 'statements') html += finStatementsView();
  else if (ui.fin === 'check') html += finCheckView();
  else if (ui.fin === 'reconcile') html += finReconcileView();
  else if (ui.fin === 'tax') html += finTaxView();
  else if (ui.fin === 'audit') html += finAuditView();
  return html;
}

/* --- 장부 --- */
function filteredTx() {
  var q = String(ui.finQ || '').trim().toLowerCase();
  return txListSorted(state.transactions).filter(function (x) {
    if (ui.finType && x.type !== ui.finType) return false;
    if (ui.finCat && x.category !== ui.finCat) return false;
    if (ui.finMonth && monthOf(x.date) !== ui.finMonth) return false;
    if (ui.finReceipt === 'missing' && !(x.type === 'expense' && !x.receipt)) return false;
    if (ui.finReceipt === 'has' && !x.receipt) return false;
    if (!q) return true;
    var hay = [x.date, monthOf(x.date), catLabel(x.category), x.name, x.memo, x.checkNo, pmLabel(x.method), x.method, String(x.amount), money(x.amount), moneyPlain(x.amount)].join(' ').toLowerCase();
    return hay.indexOf(q) >= 0;
  });
}
function finSummaryHtml() {
  var list = filteredTx();
  var inc = sumTx(list, 'income'), exp = sumTx(list, 'expense');
  return '<span class="badge navy">' + esc(t('fin.count', { n: list.length })) + '</span> ' +
    '<span class="badge ok">' + esc(t('fin.totalIncome')) + ' <b>' + money(inc) + '</b></span> ' +
    '<span class="badge danger">' + esc(t('fin.totalExpense')) + ' <b>' + money(exp) + '</b></span> ' +
    '<span class="badge gold">' + esc(t('fin.net')) + ' <b>' + money(inc - exp) + '</b></span>';
}
function finListHtml() {
  var list = filteredTx();
  if (!list.length) return '<div class="empty">' + esc(t('fin.noMatch')) + '</div>';
  return '<div class="tx-list" id="finTxList">' + list.map(function (x) { return txRowHtml(x, false); }).join('') + '</div>';
}
function finLedgerView() {
  var cats = (ui.finType ? catList(ui.finType) : INCOME_CATS.concat(EXPENSE_CATS));
  var months = monthsFromData();
  var catOpts = '<option value="">' + esc(t('fin.catAll')) + '</option>' + cats.map(function (c) {
    return '<option value="' + c + '"' + (ui.finCat === c ? ' selected' : '') + '>' + esc(catLabel(c)) + '</option>';
  }).join('');
  var monthOpts = '<option value="">' + esc(t('fin.monthAll')) + '</option>' + months.map(function (m) {
    return '<option value="' + m + '"' + (ui.finMonth === m ? ' selected' : '') + '>' + esc(fmtMonth(m)) + '</option>';
  }).join('');
  var auditCount = (state.audit || []).length;
  return '<div class="card">' +
    '<div class="toolbar">' +
      '<input id="finSearch" class="input search" type="search" value="' + esc(ui.finQ) + '" placeholder="' + esc(t('fin.searchPh')) + '" autocomplete="off">' +
      '<select id="finType" class="input" data-change="fin-type" aria-label="' + esc(t('tx.type')) + '">' +
        '<option value=""' + (ui.finType === '' ? ' selected' : '') + '>' + esc(t('fin.all')) + '</option>' +
        '<option value="income"' + (ui.finType === 'income' ? ' selected' : '') + '>' + esc(t('fin.income')) + '</option>' +
        '<option value="expense"' + (ui.finType === 'expense' ? ' selected' : '') + '>' + esc(t('fin.expense')) + '</option>' +
      '</select>' +
      '<select id="finCat" class="input" data-change="fin-cat" aria-label="' + esc(t('tx.category')) + '">' + catOpts + '</select>' +
      '<select id="finMonth" class="input" data-change="fin-month" aria-label="' + esc(t('rep.month')) + '">' + monthOpts + '</select>' +
      '<select id="finReceipt" class="input" data-change="fin-receipt" aria-label="' + esc(t('rc.filter')) + '">' +
        '<option value=""' + (ui.finReceipt === '' ? ' selected' : '') + '>' + esc(t('rc.filter')) + ': ' + esc(t('rc.filterAll')) + '</option>' +
        '<option value="missing"' + (ui.finReceipt === 'missing' ? ' selected' : '') + '>' + esc(t('rc.filter')) + ': ' + esc(t('rc.filterMissing')) + '</option>' +
        '<option value="has"' + (ui.finReceipt === 'has' ? ' selected' : '') + '>' + esc(t('rc.filter')) + ': ' + esc(t('rc.filterHas')) + '</option>' +
      '</select>' +
      '<button type="button" class="btn primary" data-act="open-tx" data-type="income">' + esc(t('fin.addTx')) + '</button>' +
      '<button type="button" class="btn gold" id="btnBatch" data-act="open-batch">' + esc(t('fin.batchBtn')) + '</button>' +
      '<button type="button" class="btn" data-act="tpl-fin">' + esc(t('fin.tpl')) + '</button>' +
      '<button type="button" class="btn" data-act="pick" data-target="fileFinCsv">' + esc(t('fin.import')) + '</button>' +
    '</div>' +
    '<div class="row" id="finSummary" style="margin-bottom:10px">' + finSummaryHtml() + '</div>' +
    '<div id="finList">' + finListHtml() + '</div>' +
    '<div class="row between mt10">' +
      '<button type="button" class="btn sm ghost" data-act="fin-sub" data-key="audit">📝 ' + esc(t('fin.auditLink', { n: auditCount })) + '</button>' +
      '<span class="tiny muted">' + esc(t('csv.finCols')) + '</span>' +
    '</div>' +
  '</div>';
}
function txRowHtml(x, compact) {
  var inc = x.type === 'income';
  var meta = [pmLabel(x.method), x.checkNo ? ('#' + x.checkNo) : '', x.memo || ''].filter(Boolean).join(' · ');
  var recBadge = x.reconciled
    ? '<span class="badge ok">✓ ' + esc(t('fin.reconciled')) + '</span>'
    : '<span class="badge">' + esc(t('fin.unreconciled')) + '</span>';
  var rcBadge = '';
  if (!inc) {
    if (x.receipt) rcBadge = ' <button type="button" class="badge ok rc-badge" data-act="view-receipt" data-id="' + esc(x.id) + '" title="' + esc(t('rc.viewTitle')) + '">📎 ' + esc(t('rc.badge')) + '</button>';
    else rcBadge = ' <button type="button" class="badge warn rc-badge" data-act="edit-tx" data-id="' + esc(x.id) + '" title="' + esc(t('rc.attach')) + '">' + esc(t('rc.none')) + '</button>';
  }
  var batchBadge = x.batchId ? ' <span class="badge navy">' + esc(t('batch.badge')) + '</span>' : '';
  return '<div class="tx-row' + (compact ? ' small-row' : '') + '" data-tx="' + esc(x.id) + '" data-amount="' + esc(moneyPlain(x.amount)) + '">' +
    '<div class="tx-date">' + esc(fmtDate(x.date)) + '</div>' +
    '<div class="tx-main">' +
      '<div class="tx-title"><span class="badge ' + (inc ? 'ok' : 'danger') + '">' + esc(catLabel(x.category)) + '</span>' +
        '<span>' + esc(x.name || '—') + '</span>' + recBadge + rcBadge + batchBadge + '</div>' +
      (meta ? '<div class="tx-memo">' + esc(meta) + '</div>' : '') +
    '</div>' +
    '<div class="tx-amt ' + (inc ? 'inc' : 'exp') + '">' + (inc ? '+' : '−') + money(x.amount) + '</div>' +
    (compact ? '' : '<div class="tx-acts">' +
      '<button type="button" class="btn sm" data-act="edit-tx" data-id="' + esc(x.id) + '">' + esc(t('btn.edit')) + '</button>' +
      '<button type="button" class="btn sm danger" data-act="del-tx" data-id="' + esc(x.id) + '">' + esc(t('btn.delete')) + '</button>' +
    '</div>') +
  '</div>';
}

/* --- 제직회 보고서 --- */
function monthlyReport(ym) {
  var list = txListSorted(state.transactions).filter(function (x) { return monthOf(x.date) === ym; });
  var incCats = INCOME_CATS.map(function (c) {
    var arr = list.filter(function (x) { return x.type === 'income' && x.category === c; });
    return { cat: c, count: arr.length, amount: sumTx(arr, 'income') };
  }).filter(function (r) { return r.count > 0; });
  var expCats = EXPENSE_CATS.map(function (c) {
    var arr = list.filter(function (x) { return x.type === 'expense' && x.category === c; });
    return { cat: c, count: arr.length, amount: sumTx(arr, 'expense') };
  }).filter(function (r) { return r.count > 0; });
  var inc = sumTx(list, 'income'), exp = sumTx(list, 'expense');
  return { ym: ym, list: list, incCats: incCats, expCats: expCats, inc: inc, exp: exp, net: Math.round((inc - exp) * 100) / 100, count: list.length };
}
function annualReport(year) {
  var list = (state.transactions || []).filter(function (x) { return String(x.date || '').slice(0, 4) === String(year); });
  var months = [];
  for (var m = 1; m <= 12; m++) {
    var mx = list.filter(function (x) { return +String(x.date || '').slice(5, 7) === m; });
    var mi = sumTx(mx, 'income'), me = sumTx(mx, 'expense');
    months.push({ m: m, inc: mi, exp: me, bal: Math.round((mi - me) * 100) / 100, count: mx.length });
  }
  var incCats = INCOME_CATS.map(function (c) {
    var arr = list.filter(function (x) { return x.type === 'income' && x.category === c; });
    return { cat: c, count: arr.length, amount: sumTx(arr, 'income') };
  }).filter(function (r) { return r.count > 0; });
  var expCats = EXPENSE_CATS.map(function (c) {
    var arr = list.filter(function (x) { return x.type === 'expense' && x.category === c; });
    return { cat: c, count: arr.length, amount: sumTx(arr, 'expense') };
  }).filter(function (r) { return r.count > 0; });
  var inc = sumTx(list, 'income'), exp = sumTx(list, 'expense');
  return { year: year, list: list, months: months, incCats: incCats, expCats: expCats, inc: inc, exp: exp, net: Math.round((inc - exp) * 100) / 100, count: list.length };
}
function catTableHtml(rows, totalLabel, total) {
  if (!rows.length) return '<div class="empty">' + esc(t('rep.noData')) + '</div>';
  return '<div class="table-wrap"><table class="tbl"><thead><tr><th>' + esc(t('rep.category')) + '</th><th class="num">' + esc(t('rep.count')) + '</th><th class="num">' + esc(t('rep.amount')) + '</th></tr></thead><tbody>' +
    rows.map(function (r) {
      return '<tr><td>' + esc(catLabel(r.cat)) + '</td><td class="num">' + r.count + '</td><td class="num">' + money(r.amount) + '</td></tr>';
    }).join('') +
    '<tr class="total"><td>' + esc(totalLabel) + '</td><td class="num">' + rows.reduce(function (a, r) { return a + r.count; }, 0) + '</td><td class="num">' + money(total) + '</td></tr>' +
    '</tbody></table></div>';
}
function finReportView() {
  var years = yearsFromData();
  if (years.indexOf(String(ui.repYear)) < 0) ui.repYear = +years[0];
  if (monthOf(ui.repMonth) !== String(ui.repYear)) ui.repMonth = ui.repYear + '-12';
  if (ui.repMode !== 'annual') ui.repMode = 'month';
  var yearOpts = years.map(function (y) { return '<option value="' + y + '"' + (String(ui.repYear) === String(y) ? ' selected' : '') + '>' + y + '</option>'; }).join('');
  var mSel = ui.repMonth.slice(5, 7);
  var monthOpts = '';
  for (var m = 1; m <= 12; m++) monthOpts += '<option value="' + ui.repYear + '-' + pad2(m) + '"' + (+mSel === m ? ' selected' : '') + '>' + (+m) + (ui.lang === 'en' ? ' (' + MON_EN[m - 1] + ')' : '월') + '</option>';

  var body = '';
  if (ui.repMode === 'annual') {
    var ar = annualReport(ui.repYear);
    var rows = ar.months.map(function (r) {
      return '<tr><td>' + r.m + (ui.lang === 'en' ? ' (' + MON_EN[r.m - 1] + ')' : '월') + '</td><td class="num">' + money(r.inc) + '</td><td class="num">' + money(r.exp) + '</td><td class="num">' + money(r.bal) + '</td></tr>';
    }).join('');
    body += '<div class="table-wrap"><table class="tbl" id="repTable"><thead><tr><th>' + esc(t('rep.monthCol')) + '</th><th class="num">' + esc(t('rep.income')) + '</th><th class="num">' + esc(t('rep.expense')) + '</th><th class="num">' + esc(t('rep.balance')) + '</th></tr></thead><tbody>' +
      rows +
      '<tr class="total"><td>' + esc(t('rep.total')) + '</td><td class="num">' + money(ar.inc) + '</td><td class="num">' + money(ar.exp) + '</td><td class="num" id="repNet">' + money(ar.net) + '</td></tr>' +
      '</tbody></table></div>' +
      '<h4 class="sec-title">' + esc(t('rep.incomeByCat')) + '</h4>' + catTableHtml(ar.incCats, t('rep.totalIncome'), ar.inc) +
      '<h4 class="sec-title">' + esc(t('rep.expenseByCat')) + '</h4>' + catTableHtml(ar.expCats, t('rep.totalExpense'), ar.exp);
  } else {
    var mr = monthlyReport(ui.repMonth);
    body += '<div class="row" style="margin-bottom:8px"><span class="badge navy">' + esc(fmtMonth(ui.repMonth)) + '</span>' +
      '<span class="badge ok">' + esc(t('rep.totalIncome')) + ' ' + money(mr.inc) + '</span>' +
      '<span class="badge danger">' + esc(t('rep.totalExpense')) + ' ' + money(mr.exp) + '</span>' +
      '<span class="badge gold">' + esc(t('rep.closing')) + ' ' + money(mr.net) + '</span></div>' +
      '<h4 class="sec-title">' + esc(t('rep.incomeByCat')) + '</h4>' + catTableHtml(mr.incCats, t('rep.totalIncome'), mr.inc) +
      '<h4 class="sec-title">' + esc(t('rep.expenseByCat')) + '</h4>' + catTableHtml(mr.expCats, t('rep.totalExpense'), mr.exp) +
      '<div class="table-wrap mt10"><table class="tbl"><tbody><tr class="total"><td>' + esc(t('rep.closing')) + '</td><td class="num" id="repNet">' + money(mr.net) + '</td></tr></tbody></table></div>';
  }

  return '<div class="card">' +
    '<div class="toolbar">' +
      '<select id="repMode" class="input" data-change="rep-mode" aria-label="' + esc(t('rep.mode')) + '">' +
        '<option value="month"' + (ui.repMode === 'month' ? ' selected' : '') + '>' + esc(t('rep.monthly')) + '</option>' +
        '<option value="annual"' + (ui.repMode === 'annual' ? ' selected' : '') + '>' + esc(t('rep.annual')) + '</option>' +
      '</select>' +
      '<select id="repYear" class="input" data-change="rep-year" aria-label="' + esc(t('rep.year')) + '">' + yearOpts + '</select>' +
      (ui.repMode === 'month' ? '<select id="repMonth" class="input" data-change="rep-month" aria-label="' + esc(t('rep.month')) + '">' + monthOpts + '</select>' : '') +
      '<button type="button" class="btn primary" data-act="print-report">' + esc(t('rep.print')) + '</button>' +
      '<button type="button" class="btn" data-act="csv-report">' + esc(t('rep.csv')) + '</button>' +
    '</div>' +
    body +
    '<p class="tiny muted mt10">' + esc(t('rep.signNote')) + ' · ' + esc(t('rep.generated')) + ' ' + esc(fmtDate(todayStr())) + '</p>' +
  '</div>';
}

/* --- 영문 기부금 영수증 --- */
function statementBody(d) {
  var s = state.settings || {};
  var year = ui.stmYear;
  var demoMark = (state.isSample || ui.demo) ? '<div class="sp-demo">' + esc(t('stm.sampleMark')) + '</div>' : '';
  var rows = (d.entries || []).map(function (x) {
    var ref = [x.checkNo ? ('#' + x.checkNo) : '', x.memo || ''].filter(Boolean).join(' ');
    return '<tr><td>' + esc(enDate(x.date)) + '</td><td>' + esc(enCat(x.category)) + '</td><td>' + esc(enPm(x.method)) + '</td><td>' + esc(ref || '—') + '</td><td class="num">' + money(x.amount) + '</td></tr>';
  }).join('');
  return demoMark +
    '<div class="sp-church">' + esc(s.churchEn || '[Church English Name]') + '</div>' +
    '<div class="sp-addr">' + esc(s.address || '[Church Address]') + '</div>' +
    '<div class="sp-addr">EIN: ' + esc(s.ein || '[EIN]') + ' · 501(c)(3) tax-exempt organization</div>' +
    '<div class="sp-title">OFFICIAL YEAR-END CONTRIBUTION STATEMENT — TAX YEAR ' + esc(year) + '</div>' +
    '<div class="sp-row"><span><b>Contributor:</b> ' + esc(d.name) + '</span><span><b>Statement date:</b> ' + esc(enDate(todayStr())) + '</span></div>' +
    '<table><thead><tr><th>Date</th><th>Category</th><th>Payment</th><th>Ref / Check</th><th class="num">Amount</th></tr></thead><tbody>' + rows + '</tbody></table>' +
    '<div class="sp-total"><span>Total Contributions</span><span>' + money(d.total) + '</span></div>' +
    '<div class="sp-notes">Thank you for your generous support.<br>No goods or services were provided in exchange for these contributions.<br>' +
      esc(s.churchEn || '[Church]') + ' is a 501(c)(3) tax-exempt organization. Contributions are deductible to the extent allowed by law. Please retain this statement for your tax records.</div>' +
    '<div class="sp-sign"><span>Thank you —<br>' + esc(s.churchEn || '') + '</span>' +
      '<span class="sp-sigline">' + esc(s.signer || '') + '<br>' + esc(s.signerTitle || '') + '</span></div>';
}
function stmInput(field, label, placeholder) {
  var s = state.settings || {};
  return '<div class="field"><label for="stm_' + field + '">' + esc(label) + '</label>' +
    '<input class="input" id="stm_' + field + '" data-setting="' + field + '" type="text" inputmode="text" value="' + esc(s[field] || '') + '" placeholder="' + esc(placeholder || '') + '"></div>';
}
function finStatementsView() {
  var years = yearsFromData();
  if (years.indexOf(String(ui.stmYear)) < 0) ui.stmYear = +years[0];
  var donors = donorsForYear(ui.stmYear);
  if (!donors.length) ui.stmDonor = '';
  else if (!ui.stmDonor || !donors.some(function (d) { return d.name === ui.stmDonor; })) ui.stmDonor = donors[0].name;
  var sel = donors.filter(function (d) { return d.name === ui.stmDonor; })[0] || null;
  var yearOpts = years.map(function (y) { return '<option value="' + y + '"' + (String(ui.stmYear) === String(y) ? ' selected' : '') + '>' + y + '</option>'; }).join('');
  var donorOpts = donors.map(function (d) {
    return '<option value="' + esc(d.name) + '"' + (d.name === ui.stmDonor ? ' selected' : '') + '>' + esc(d.name) + ' · ' + money(d.total) + '</option>';
  }).join('');

  var html = '<div class="card">' +
    '<div class="toolbar">' +
      '<select id="stmYear" class="input" data-change="stm-year" aria-label="' + esc(t('stm.year')) + '">' + yearOpts + '</select>' +
      (donors.length ? '<select id="stmDonorSel" class="input" data-change="stm-donor" aria-label="' + esc(t('stm.previewSel')) + '" style="min-width:11rem">' + donorOpts + '</select>' : '') +
      '<button type="button" class="btn primary" data-act="print-stmt-all"' + (donors.length ? '' : ' disabled') + '>' + esc(t('stm.printAll', { n: donors.length })) + '</button>' +
    '</div>' +
    '<h4 class="sec-title">' + esc(t('stm.churchInfo')) + '</h4>' +
    '<div class="form-grid">' +
      stmInput('churchKo', t('stm.churchKo'), '세리토스장로교회') +
      stmInput('churchEn', t('stm.churchEn'), 'Cerritos Korean Church') +
      '<div class="field full"><label for="stm_address">' + esc(t('stm.address')) + '</label><input class="input" id="stm_address" data-setting="address" type="text" inputmode="text" value="' + esc(state.settings.address || '') + '" placeholder="Street, City, CA ZIP"></div>' +
      stmInput('ein', t('stm.ein'), '00-0000000') +
      stmInput('signer', t('stm.signer'), 'Rev. ...') +
      stmInput('signerTitle', t('stm.signerTitle'), 'Senior Pastor') +
    '</div>' +
    '<p class="tiny muted mt6">' + esc(t('stm.hint')) + '</p>' +
  '</div>';

  html += '<div class="card"><div class="card-h"><h3>📊 ' + esc(t('stm.donors')) + ' · ' + esc(ui.stmYear) + '</h3></div>';
  if (!donors.length) html += '<div class="empty">' + esc(t('stm.noDonors')) + '</div>';
  else {
    html += '<div class="table-wrap"><table class="tbl fit" id="stmDonorTable"><thead><tr><th>' + esc(t('stm.donor')) + '</th><th class="num">' + esc(t('stm.total')) + '</th></tr></thead><tbody>' +
      donors.map(function (d) {
        return '<tr><td>' + esc(d.name) + '</td><td class="num">' + money(d.total) + '</td></tr>';
      }).join('') +
      '<tr class="total"><td>' + esc(t('stm.total')) + ' (' + donors.length + ')</td><td class="num">' + money(donors.reduce(function (a, d) { return a + d.total; }, 0)) + '</td></tr>' +
      '</tbody></table></div>';
  }
  html += '</div>';

  html += '<div class="card"><div class="card-h"><h3>📄 ' + esc(t('stm.preview')) + '</h3>' +
    (sel ? '<button type="button" class="btn" data-act="print-stmt">' + esc(t('stm.printOne')) + '</button>' : '') + '</div>';
  if (sel) html += '<div class="stmt-paper" id="stmtPreview">' + statementBody(sel) + '</div>';
  else html += '<div class="empty">' + esc(t('stm.noDonors')) + '</div>';
  html += '</div>';
  return html;
}

/* --- 수표 인쇄 --- */
function checkWords() {
  var amt = parseAmount(ui.check.amount);
  if (isNaN(amt) || amt <= 0) return '';
  return amountToWords(amt);
}
function checkPreviewHtml() {
  var amt = parseAmount(ui.check.amount);
  var words = isNaN(amt) || amt <= 0 ? '' : amountToWords(amt);
  var sign = ui.check.sign || (state.settings && state.settings.signer) || '';
  return '<div class="check-paper" id="checkPaper">' +
    '<div class="ck-top"><span id="ckChurch">' + esc((state.settings && state.settings.churchKo) || '') + '</span>' +
      '<span><span class="ck-lbl">No.</span> <span id="ckNo">' + esc(ui.check.no || '—') + '</span> · <span id="ckDate">' + esc(fmtDate(ui.check.date)) + '</span></span></div>' +
    '<div class="ck-line"><span class="ck-lbl">' + esc(t('chk.payTo')) + '</span><span class="ck-payee" id="ckPayee">' + esc(ui.check.payee || '') + '</span></div>' +
    '<div class="ck-line"><span class="ck-lbl">' + esc(t('chk.amountBox')) + '</span><span class="ck-words" id="ckWords">' + esc(words || t('chk.wordsPh')) + '</span>' +
      '<span class="ck-amt-box" id="ckAmount">' + money(isNaN(amt) ? 0 : amt) + '</span></div>' +
    '<div class="ck-line"><span class="ck-lbl">' + esc(t('chk.memoLine')) + '</span><span class="ck-memo" id="ckMemo">' + esc(ui.check.memo || '') + '</span></div>' +
    '<div class="ck-sign"><span class="ck-lbl">' + esc(t('chk.signLine')) + '</span><span class="sig-line" id="ckSign">' + esc(sign) + '</span></div>' +
  '</div>';
}
function finCheckView() {
  if (!ui.check.sign && state.settings && state.settings.signer) ui.check.sign = state.settings.signer;
  return '<div class="card">' +
    '<div class="card-h"><h3>🖊 ' + esc(t('chk.title')) + '</h3></div>' +
    '<div class="form-grid">' +
      '<div class="field"><label for="chkDate">' + esc(t('chk.date')) + '</label><input class="input" id="chkDate" type="date" value="' + esc(ui.check.date) + '"></div>' +
      '<div class="field"><label for="chkNo">' + esc(t('chk.no')) + '</label><input class="input" id="chkNo" type="text" inputmode="numeric" value="' + esc(ui.check.no) + '" placeholder="1001"></div>' +
      '<div class="field full"><label for="chkPayee">' + esc(t('chk.payee')) + '</label><input class="input" id="chkPayee" type="text" inputmode="text" value="' + esc(ui.check.payee) + '" placeholder="Staff Stipend"></div>' +
      '<div class="field"><label for="chkAmount">' + esc(t('chk.amount')) + '</label><input class="input" id="chkAmount" type="text" inputmode="decimal" value="' + esc(ui.check.amount) + '" placeholder="1250.00"></div>' +
      '<div class="field"><label for="chkMemo">' + esc(t('chk.memo')) + '</label><input class="input" id="chkMemo" type="text" inputmode="text" value="' + esc(ui.check.memo) + '" placeholder="December stipend"></div>' +
      '<div class="field full"><label for="chkSign">' + esc(t('chk.sign')) + '</label><input class="input" id="chkSign" type="text" inputmode="text" value="' + esc(ui.check.sign) + '"></div>' +
    '</div>' +
    '<p class="tiny muted mt6">' + esc(t('chk.wordsHint')) + '</p>' +
  '</div>' +
  '<div class="card">' +
    '<div class="card-h"><h3>👁 ' + esc(t('stm.preview')) + '</h3><button type="button" class="btn primary" data-act="print-check">' + esc(t('chk.print')) + '</button></div>' +
    checkPreviewHtml() +
  '</div>';
}

/* --- 은행 대조 --- */
function recStats() {
  var txs = state.transactions || [];
  var rec = txs.filter(function (x) { return x.reconciled; });
  var cleared = Math.round((sumTx(rec, 'income') - sumTx(rec, 'expense')) * 100) / 100;
  var ledgerBal = Math.round((sumTx(txs, 'income') - sumTx(txs, 'expense')) * 100) / 100;
  var bank = state.bank || {};
  var imports = bank.imported || [];
  var linesTotal = Math.round(imports.reduce(function (a, l) { return a + Number(l.amount || 0); }, 0) * 100) / 100;
  var bankBal = bank.statementBalance;
  var diff = bankBal == null ? null : Math.round((Number(bankBal) - cleared) * 100) / 100;
  var match = recAutoMatch();
  var unmatchedBank = match.filter(function (r) { return !r.matchedTx; }).length;
  return { txs: txs, recCount: rec.length, unrec: txs.length - rec.length, cleared: cleared, ledgerBal: ledgerBal, imports: imports, linesTotal: linesTotal, bankBal: bankBal, diff: diff, match: match, unmatchedBank: unmatchedBank };
}
function recAutoMatch() {
  var lines = (state.bank && state.bank.imported) || [];
  var txs = state.transactions || [];
  var used = {};
  return lines.map(function (l) {
    var want = l.amount >= 0 ? 'income' : 'expense';
    var absAmt = Math.abs(Number(l.amount || 0));
    var best = null, bestGap = 999;
    for (var j = 0; j < txs.length; j++) {
      var x = txs[j];
      if (used[x.id]) continue;
      if (x.type !== want) continue;
      if (Math.abs(Number(x.amount) - absAmt) > 0.005) continue;
      var gap = Math.abs(dayDiff(x.date, l.date));
      if (gap > 3) continue;
      if (gap < bestGap) { bestGap = gap; best = x; }
    }
    if (best) { used[best.id] = 1; return { line: l, matchedTx: best.id }; }
    return { line: l, matchedTx: null };
  });
}
function finReconcileView() {
  var st = recStats();
  var diffCls = st.diff == null ? '' : (Math.abs(st.diff) < 0.005 ? 'ok' : 'danger');
  var diffText = st.diff == null ? '—' : (money(st.diff) + ' · ' + (Math.abs(st.diff) < 0.005 ? t('rec.balanced') : t('rec.notBalanced')));
  var html = '<div class="card">' +
    '<div class="card-h"><h3>🏦 ' + esc(t('rec.title')) + '</h3></div>' +
    '<p class="small muted">' + esc(t('rec.desc')) + '</p>' +
    '<div class="att-stats mt10" style="grid-template-columns:repeat(auto-fit,minmax(8rem,1fr))">' +
      '<div class="att-stat"><b id="recUnrec">' + st.unrec + '</b><span>' + esc(t('rec.unrec')) + '</span></div>' +
      '<div class="att-stat"><b id="recCleared">' + money(st.cleared) + '</b><span>' + esc(t('rec.cleared')) + '</span></div>' +
      '<div class="att-stat"><b>' + money(st.ledgerBal) + '</b><span>' + esc(t('rec.ledgerBal')) + '</span></div>' +
      '<div class="att-stat ' + diffCls + '"><b id="recDiff">' + esc(diffText) + '</b><span>' + esc(t('rec.diff')) + '</span></div>' +
    '</div>' +
    '<div class="toolbar mt10">' +
      '<button type="button" class="btn" data-act="pick" data-target="fileBankCsv">' + esc(t('rec.upload')) + '</button>' +
      '<div class="field grow" style="max-width:14rem"><label for="recBankBal">' + esc(t('rec.bankBal')) + '</label>' +
        '<input class="input" id="recBankBal" type="text" inputmode="decimal" data-change="rec-bank" value="' + (st.bankBal == null ? '' : esc(String(st.bankBal))) + '" placeholder="' + esc(t('rec.bankBalPh')) + '"></div>' +
      (state.bank && (state.bank.imported || []).length ? '<button type="button" class="btn sm danger" data-act="rec-clear">' + esc(t('rec.clearBank')) + '</button>' : '') +
    '</div>' +
    '<p class="tiny muted">' + esc(t('rec.uploadHint')) + '</p>' +
  '</div>';

  if (st.imports.length) {
    html += '<div class="card"><div class="card-h"><h3>📑 ' + esc(t('rec.bankList')) + '</h3>' +
      '<span class="tiny muted">' + esc(state.bank.fileName || '') + ' · ' + esc(t('rec.lines', { n: st.imports.length })) + ' · ' + esc(t('rec.lineSum')) + ' ' + money(st.linesTotal) + (st.unmatchedBank ? ' · <b>' + esc(t('rec.unmatchedBank', { n: st.unmatchedBank })) + '</b>' : '') + '</span></div>' +
      '<div class="mini-list">' + st.match.map(function (r) {
        var l = r.line;
        return '<div class="mini-item"><div class="mi-top"><span>' + esc(fmtDate(l.date)) + ' · ' + esc(l.description || '—') + '</span>' +
          '<span>' + money(l.amount) + ' ' + (r.matchedTx ? '<span class="badge ok">✓ ' + esc(t('rec.matched')) + '</span>' : '<span class="badge warn">' + esc(t('rec.unmatched')) + '</span>') + '</span></div></div>';
      }).join('') + '</div></div>';
  } else {
    html += '<div class="card"><div class="empty">' + esc(t('rec.noLines')) + '</div></div>';
  }

  var txs = txListSorted(state.transactions);
  html += '<div class="card"><div class="card-h"><h3>✅ ' + esc(t('rec.txList')) + '</h3></div>';
  if (!txs.length) html += '<div class="empty">' + esc(t('dash.noTx')) + '</div>';
  else {
    html += '<div class="tx-list">' + txs.map(function (x) {
      var inc = x.type === 'income';
      return '<label class="tx-row" style="cursor:pointer">' +
        '<div class="tx-date">' + esc(fmtDate(x.date)) + '</div>' +
        '<div class="tx-main"><div class="tx-title"><span class="badge ' + (inc ? 'ok' : 'danger') + '">' + esc(catLabel(x.category)) + '</span><span>' + esc(x.name || '—') + '</span></div>' +
          (x.memo ? '<div class="tx-memo">' + esc(x.memo) + '</div>' : '') + '</div>' +
        '<div class="tx-amt ' + (inc ? 'inc' : 'exp') + '">' + (inc ? '+' : '−') + money(x.amount) + '</div>' +
        '<div class="tx-acts"><span class="checkline" style="font-size:.78rem"><input type="checkbox" data-change="rec-toggle" data-id="' + esc(x.id) + '"' + (x.reconciled ? ' checked' : '') + '> ' + esc(t('fin.reconciled')) + '</span></div>' +
      '</label>';
    }).join('') + '</div>';
  }
  html += '</div>';
  return html;
}

/* --- 세금 일정 --- */
function taxDueBadge(d) {
  var done = taxDoneMap()[d.id];
  if (done) return '<span class="badge ok">✓ ' + esc(t('tax.done')) + (done !== true ? ' ' + esc(fmtDate(String(done).slice(0, 10))) : '') + '</span>';
  var diff = dayDiff(todayStr(), d.date);
  if (diff < 0) return '<span class="badge">' + (ui.lang === 'en' ? 'past' : '지남') + '</span>';
  if (diff === 0) return '<span class="badge warn">' + esc(t('dash.dueToday')) + '</span>';
  if (diff <= 45) return '<span class="badge gold">' + esc(t('dash.dueIn', { n: diff })) + '</span>';
  return '<span class="badge navy">' + esc(t('dash.dueIn', { n: diff })) + '</span>';
}
function finTaxView() {
  var groups = {};
  DEADLINES.forEach(function (d) { var y = d.date.slice(0, 4); (groups[y] = groups[y] || []).push(d); });
  var html = '<div class="card"><div class="card-h"><h3>🗓 ' + esc(t('tax.title')) + '</h3></div>' +
    '<p class="small muted">' + esc(t('tax.note')) + '</p></div>';
  Object.keys(groups).sort().forEach(function (y) {
    html += '<div class="card"><div class="card-h"><h3>' + esc(y) + '</h3></div><div class="mini-list">';
    groups[y].forEach(function (d) {
      var done = !!taxDoneMap()[d.id];
      var title = (d.t[ui.lang] || d.t.ko), desc = (d.d[ui.lang] || d.d.ko);
      html += '<label class="mini-item" data-tax="' + esc(d.id) + '" style="display:flex;gap:.55rem;align-items:flex-start;cursor:pointer' + (done ? ';opacity:.62' : '') + '">' +
        '<input type="checkbox" data-change="tax-toggle" data-id="' + esc(d.id) + '"' + (done ? ' checked' : '') + ' style="width:1.15rem;height:1.15rem;margin-top:.15rem;accent-color:var(--navy);flex:0 0 auto">' +
        '<span style="min-width:0;flex:1">' +
          '<span class="mi-top"><span style="' + (done ? 'text-decoration:line-through' : '') + '">' + esc(fmtDate(d.date, true)) + ' · ' + esc(title) + '</span>' + taxDueBadge(d) + '</span>' +
          '<span class="tiny muted" style="display:block;margin-top:3px">' + esc(desc) + '</span>' +
        '</span></label>';
    });
    html += '</div></div>';
  });
  return html;
}

/* --- 수정 이력 --- */
function auditFieldLabel(f) {
  var map = {
    amount: t('rep.amount'), date: t('tx.date'), category: t('tx.category'), name: t('tx.name'),
    method: t('tx.method'), checkNo: t('tx.checkNo'), memo: t('tx.memo'), type: t('tx.type'), reconciled: t('fin.reconciled'),
    receipt: t('rc.label')
  };
  return map[f] || f;
}
function finAuditView() {
  var list = (state.audit || []).slice().sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
  var html = '<div class="card"><div class="card-h"><h3>📝 ' + esc(t('audit.title')) + '</h3>' +
    '<span class="badge navy">' + list.length + '</span></div>' +
    '<p class="small muted">' + esc(t('audit.desc')) + '</p></div>';
  if (!list.length) return html + '<div class="card"><div class="empty">' + esc(t('audit.empty')) + '</div></div>';
  html += '<div class="card"><div class="vis-list">';
  list.forEach(function (a) {
    var isDel = a.action === 'delete';
    var isBatch = a.action === 'batch';
    var actionLabel = isDel ? t('audit.actionDelete') : isBatch ? t('audit.actionBatch') : t('audit.actionEdit');
    var badgeCls = isDel ? 'danger' : isBatch ? 'navy' : 'gold';
    html += '<div class="vis-card" data-audit="' + esc(a.id) + '"' + (a.batchId ? ' data-batch="' + esc(a.batchId) + '"' : '') + '>' +
      '<div class="vis-head"><span class="badge ' + badgeCls + '">' + esc(actionLabel) + '</span>' +
        '<span>' + esc(a.summary || '') + '</span></div>' +
      '<div class="tiny muted mt6">' + esc(fmtDateTime(a.at)) + ' · ' + esc(t('audit.modifier')) + ': <b>' + esc(a.by || '') + '</b></div>' +
      '<div class="vis-body">' + esc(t('audit.reason')) + ': ' + esc(a.reason || '') + '</div>' +
      ((a.items && a.items.length) ? '<div class="vis-prayer">' + a.items.map(function (it) {
        return '<div>' + esc(catLabel(it.category)) + ' · <b>' + esc(money(it.amount)) + '</b></div>';
      }).join('') + '</div>' : '') +
      ((a.changes && a.changes.length) ? '<div class="vis-prayer">' + a.changes.map(function (c) {
        return '<div>' + esc(auditFieldLabel(c.f)) + ': <b>' + esc(c.a) + '</b> → <b>' + esc(c.b) + '</b></div>';
      }).join('') + '</div>' : '') +
    '</div>';
  });
  html += '</div></div>';
  return html;
}

/* ===================== 행정 (Administration) ===================== */
var ADM_TABS = ['members', 'attendance', 'visits'];
function adminView() {
  if (ADM_TABS.indexOf(ui.adm) < 0) ui.adm = 'members';
  var html = '<div class="subnav" role="tablist">' + ADM_TABS.map(function (k) {
    return '<button type="button" class="chip' + (ui.adm === k ? ' on' : '') + '" data-act="adm-sub" data-key="' + k + '">' + esc(t('adm.tab.' + k)) + '</button>';
  }).join('') + '</div>';
  if (ui.adm === 'members') html += admMembersView();
  else if (ui.adm === 'attendance') html += admAttendanceView();
  else if (ui.adm === 'visits') html += admVisitsView();
  return html;
}
function admExtLinksCard() {
  return '<div class="card"><div class="card-h"><h3>⛪ ' + esc(t('adm.extLinks')) + '</h3></div>' +
    '<div class="ext-grid" style="grid-template-columns:repeat(auto-fit,minmax(12rem,1fr))">' +
      '<a class="ext" href="../directory/"><span class="ei" aria-hidden="true">🗂️</span><span><b>' + esc(t('dash.extDirectory')) + '</b><span>' + esc(t('dash.extDirectoryD')) + '</span></span></a>' +
      '<a class="ext" href="../soon/"><span class="ei" aria-hidden="true">🏘️</span><span><b>' + esc(t('dash.extSoon')) + '</b><span>' + esc(t('dash.extSoonD')) + '</span></span></a>' +
    '</div></div>';
}
function memFiltered() {
  var q = String(ui.memQ || '').trim().toLowerCase();
  return (state.members || []).filter(function (m) {
    if (!q) return true;
    var hay = [m.name, m.nameEn, m.family, m.community, m.phone, m.email, m.birthday, posLabel(m.position)].join(' ').toLowerCase();
    return hay.indexOf(q) >= 0;
  });
}
function memCardHtml(m) {
  var initial = String(m.name || '?').trim().charAt(0) || '?';
  var meta = [m.community, m.family].filter(Boolean).join(' · ');
  return '<div class="mcard" data-member="' + esc(m.id) + '">' +
    '<div class="mavatar" aria-hidden="true">' + esc(initial) + '</div>' +
    '<div style="min-width:0;flex:1">' +
      '<div class="m-name">' + esc(m.name) + ' <span class="badge gold">' + esc(posLabel(m.position)) + '</span></div>' +
      (m.nameEn ? '<div class="m-en">' + esc(m.nameEn) + '</div>' : '') +
      (meta ? '<div class="m-meta">' + esc(meta) + '</div>' : '') +
      (m.phone ? '<div class="m-meta">📞 ' + esc(m.phone) + '</div>' : '') +
      (m.birthday ? '<div class="m-meta">🎂 ' + esc(memberBirthdayText(m)) + '</div>' : '') +
      (m.email ? '<div class="m-meta">✉️ ' + esc(m.email) + '</div>' : '') +
      '<div class="m-acts">' +
        '<button type="button" class="btn sm" data-act="edit-member" data-id="' + esc(m.id) + '">' + esc(t('btn.edit')) + '</button>' +
        '<button type="button" class="btn sm danger" data-act="del-member" data-id="' + esc(m.id) + '">' + esc(t('btn.delete')) + '</button>' +
      '</div>' +
    '</div>' +
  '</div>';
}
function memListHtml() {
  var list = memFiltered();
  if (!(state.members || []).length) return '<div class="empty">' + esc(t('mem.empty')) + '</div>';
  if (!list.length) return '<div class="empty">' + esc(t('fin.noMatch')) + '</div>';
  if (ui.memView === 'card') {
    return '<div class="member-grid" id="memCards">' + list.map(memCardHtml).join('') + '</div>';
  }
  return '<div class="table-wrap"><table class="tbl" id="memTable"><thead><tr>' +
    '<th>' + esc(t('mem.name')) + '</th><th>' + esc(t('mem.family')) + '</th><th>' + esc(t('mem.position')) + '</th>' +
    '<th>' + esc(t('mem.community')) + '</th><th>' + esc(t('mem.phone')) + '</th><th>' + esc(t('mem.birthday')) + '</th><th></th>' +
    '</tr></thead><tbody>' +
    list.map(function (m) {
      return '<tr data-member="' + esc(m.id) + '">' +
        '<td><b>' + esc(m.name) + '</b>' + (m.nameEn ? '<div class="tiny muted">' + esc(m.nameEn) + '</div>' : '') + '</td>' +
        '<td>' + esc(m.family || '') + '</td>' +
        '<td><span class="badge gold">' + esc(posLabel(m.position)) + '</span></td>' +
        '<td>' + esc(m.community || '') + '</td>' +
        '<td style="white-space:nowrap">' + esc(m.phone || '') + '</td>' +
        '<td style="white-space:nowrap">' + esc(memberBirthdayText(m)) + '</td>' +
        '<td style="white-space:nowrap"><button type="button" class="btn sm" data-act="edit-member" data-id="' + esc(m.id) + '">' + esc(t('btn.edit')) + '</button> ' +
          '<button type="button" class="btn sm danger" data-act="del-member" data-id="' + esc(m.id) + '">' + esc(t('btn.delete')) + '</button></td>' +
      '</tr>';
    }).join('') +
    '</tbody></table></div>';
}
function admMembersView() {
  return '<div class="card">' +
    '<div class="toolbar">' +
      '<input id="memSearch" class="input search" type="search" value="' + esc(ui.memQ) + '" placeholder="' + esc(t('mem.searchPh')) + '" autocomplete="off">' +
      '<div class="seg" style="border-color:var(--line);background:#F3EEE1" role="group">' +
        '<button type="button" data-act="mem-view" data-view="table" class="' + (ui.memView === 'table' ? 'on' : '') + '" style="color:' + (ui.memView === 'table' ? '#1A1405' : '#5C6675') + '">' + esc(t('mem.viewTable')) + '</button>' +
        '<button type="button" data-act="mem-view" data-view="card" class="' + (ui.memView === 'card' ? 'on' : '') + '" style="color:' + (ui.memView === 'card' ? '#1A1405' : '#5C6675') + '">' + esc(t('mem.viewCard')) + '</button>' +
      '</div>' +
      '<button type="button" class="btn primary" data-act="open-member">' + esc(t('mem.add')) + '</button>' +
      '<button type="button" class="btn" data-act="tpl-mem">' + esc(t('mem.tpl')) + '</button>' +
      '<button type="button" class="btn" data-act="pick" data-target="fileMemCsv">' + esc(t('mem.import')) + '</button>' +
      '<button type="button" class="btn" data-act="print-roster">' + esc(t('mem.roster')) + '</button>' +
    '</div>' +
    '<p class="small muted mb10" id="memCount">' + esc(t('mem.count', { n: memFiltered().length })) + ' · ' + esc(t('mem.rosterTitle')) + '</p>' +
    '<div id="memList">' + memListHtml() + '</div>' +
  '</div>' + admExtLinksCard();
}

/* --- 출석 --- */
function attRecord(date) {
  var rec = state.attendance && state.attendance[date];
  return rec && typeof rec === 'object' ? rec : {};
}
function attStats(date) {
  var rec = attRecord(date);
  var p = 0, a = 0;
  (state.members || []).forEach(function (m) {
    if (rec[m.id] === 'present') p++;
    else if (rec[m.id] === 'absent') a++;
  });
  var total = (state.members || []).length;
  var rate = (p + a) ? Math.round((p / (p + a)) * 100) : 0;
  return { p: p, a: a, un: total - p - a, total: total, rate: rate };
}
function attendanceCareCardHtml() {
  var care = attendanceCare();
  if (!care.latest) return '';
  function listHtml(list, inner) {
    if (!list.length) return '<div class="care-empty tiny muted">' + esc(t('att.careNone')) + '</div>';
    return list.map(inner).join('');
  }
  return '<div class="card care-card" id="attCare">' +
    '<div class="card-h"><h3>🫂 ' + esc(t('att.careTitle')) + '</h3>' +
      '<span class="badge navy" id="careBasis">' + esc(t('att.careBasis', { d: fmtDate(care.latest, true) })) + ' · ' + esc(t('att.careCount', { n: care.dates })) + '</span></div>' +
    '<div class="care-grid">' +
      '<div class="care-col streak" id="careStreak" data-count="' + care.streak.length + '">' +
        '<div class="care-head"><span>🔴 ' + esc(t('att.careStreak')) + '</span><span class="badge danger">' + care.streak.length + '</span></div>' +
        '<div class="care-sub tiny muted">' + esc(t('att.careStreakSub')) + '</div>' +
        '<div class="care-list">' + listHtml(care.streak, function (s) {
          return '<div class="care-chip" data-member="' + esc(s.id) + '"><b>' + esc(s.name) + '</b>' +
            '<span>' + esc(t('att.careWeeks', { n: s.weeks })) + (s.lastPresent ? ' · ' + esc(t('att.careLast', { d: fmtShortMD(s.lastPresent) })) : '') + '</span></div>';
        }) + '</div>' +
      '</div>' +
      '<div class="care-col first" id="careFirst" data-count="' + care.first.length + '">' +
        '<div class="care-head"><span>🟡 ' + esc(t('att.careFirst')) + '</span><span class="badge warn">' + care.first.length + '</span></div>' +
        '<div class="care-sub tiny muted">' + esc(t('att.careFirstSub')) + '</div>' +
        '<div class="care-list">' + listHtml(care.first, function (s) {
          return '<div class="care-chip" data-member="' + esc(s.id) + '"><b>' + esc(s.name) + '</b>' +
            '<span>' + (s.prevDate ? esc(t('att.carePrev', { d: fmtShortMD(s.prevDate) })) : '') + '</span></div>';
        }) + '</div>' +
      '</div>' +
      '<div class="care-col returned" id="careReturned" data-count="' + care.returned.length + '">' +
        '<div class="care-head"><span>🟢 ' + esc(t('att.careReturned')) + '</span><span class="badge ok">' + care.returned.length + '</span></div>' +
        '<div class="care-sub tiny muted">' + esc(t('att.careReturnedSub')) + '</div>' +
        '<div class="care-list">' + listHtml(care.returned, function (s) {
          return '<div class="care-chip" data-member="' + esc(s.id) + '"><b>' + esc(s.name) + '</b>' +
            '<span>' + esc(t('att.careBackWeeks', { n: s.weeks })) + '</span></div>';
        }) + '</div>' +
      '</div>' +
    '</div></div>';
}
function admAttendanceView() {
  var date = ui.attDate || todayStr();
  var rec = attRecord(date);
  var st = attStats(date);
  var members = state.members || [];
  var html = '<div class="card">' +
    '<div class="toolbar">' +
      '<div class="field" style="min-width:10rem"><label for="attDate">' + esc(t('att.date')) + '</label><input class="input" id="attDate" type="date" value="' + esc(date) + '" data-change="att-date"></div>' +
      '<button type="button" class="btn" data-act="att-all">✅ ' + esc(t('att.all')) + '</button>' +
      '<button type="button" class="btn" data-act="att-clear">↺ ' + esc(t('att.clear')) + '</button>' +
    '</div>' +
    '<p class="small muted mb10">' + esc(t('att.hint')) + ' · ' + esc(fmtDate(date, true)) + '</p>' +
    '<div class="att-stats">' +
      '<div class="att-stat ok"><b id="attPresent">' + st.p + '</b><span>' + esc(t('att.present')) + '</span></div>' +
      '<div class="att-stat danger"><b id="attAbsent">' + st.a + '</b><span>' + esc(t('att.absent')) + '</span></div>' +
      '<div class="att-stat"><b id="attUnset">' + st.un + '</b><span>' + esc(t('att.unset')) + '</span></div>' +
      '<div class="att-stat"><b id="attRate">' + st.rate + '%</b><span>' + esc(t('att.rate')) + '</span></div>' +
    '</div>';
  html += attendanceCareCardHtml();
  if (!members.length) html += '<div class="empty">' + esc(t('att.none')) + '</div>';
  else {
    html += '<div class="att-grid">' + members.map(function (m) {
      var v = rec[m.id] || '';
      var cls = v === 'present' ? ' present' : v === 'absent' ? ' absent' : '';
      var mark = v === 'present' ? '✓ ' + t('att.present') : v === 'absent' ? '✕ ' + t('att.absent') : t('att.unset');
      return '<button type="button" class="att-btn' + cls + '" data-act="att-toggle" data-id="' + esc(m.id) + '" aria-pressed="' + (v !== '' ? 'true' : 'false') + '">' +
        '<b>' + esc(m.name) + '</b><span>' + esc(mark) + '</span></button>';
    }).join('') + '</div>';
  }
  html += '</div>';
  return html;
}

/* --- 심방 · 기도제목 --- */
function admVisitsView() {
  var list = (state.visitations || []).slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
  var privCount = list.filter(function (v) { return v.isPrivate; }).length;
  var html = '<div class="card">' +
    '<div class="toolbar">' +
      '<button type="button" class="btn primary" data-act="open-visit">' + esc(t('vis.add')) + '</button>' +
      '<span class="badge navy">' + list.length + '</span>' +
      (privCount ? '<span class="badge gold">' + esc(t('vis.privateCount', { n: privCount })) + '</span>' : '') +
    '</div>';
  if (!list.length) {
    html += '<div class="empty">' + esc(t('vis.empty')) + '</div></div>';
  } else {
    html += '<div class="vis-list">';
    list.forEach(function (v) {
      html += '<div class="vis-card" data-visit="' + esc(v.id) + '"' + (v.isPrivate ? ' data-private="1"' : '') + '>';
      if (v.isPrivate && !canSeePrivate()) {
        html += '<div class="vis-head"><span class="badge gold">' + esc(t('vis.private')) + '</span><span>' + esc(fmtDate(v.date)) + '</span></div>' +
          '<div class="vis-locked">🔒 ' + esc(t('vis.locked')) + '</div>';
      } else {
        html += '<div class="vis-head"><span>' + esc(fmtDate(v.date)) + '</span><span class="badge navy">' + esc(vtypeLabel(v.vtype)) + '</span>' +
          '<span>' + esc(v.member || '') + '</span>' + (v.isPrivate ? '<span class="badge gold">' + esc(t('vis.private')) + '</span>' : '') + '</div>' +
          (v.content ? '<div class="vis-body">' + esc(v.content) + '</div>' : '') +
          (v.prayer ? '<div class="vis-prayer"><b>🙏 ' + esc(t('vis.prayer')) + '</b> · ' + esc(v.prayer) + '</div>' : '') +
          '<div class="row between mt6"><span class="tiny muted">' + esc(t('vis.author')) + ': ' + esc(v.author || '—') + '</span>' +
            '<span class="row" style="gap:5px">' +
              '<button type="button" class="btn sm" data-act="edit-visit" data-id="' + esc(v.id) + '">' + esc(t('btn.edit')) + '</button>' +
              '<button type="button" class="btn sm danger" data-act="del-visit" data-id="' + esc(v.id) + '">' + esc(t('btn.delete')) + '</button>' +
            '</span></div>';
      }
      html += '</div>';
    });
    html += '</div></div>';
  }
  return html + admExtLinksCard();
}

/* ===================== 물품 (Inventory) ===================== */
var INV_TABS = ['items', 'loans', 'maint', 'labels'];
function inventoryView() {
  if (INV_TABS.indexOf(ui.inv) < 0) ui.inv = 'items';
  var html = '<div class="subnav" role="tablist">' + INV_TABS.map(function (k) {
    return '<button type="button" class="chip' + (ui.inv === k ? ' on' : '') + '" data-act="inv-sub" data-key="' + k + '">' + esc(t('inv.tab.' + k)) + '</button>';
  }).join('') + '</div>';
  if (ui.inv === 'items') html += invItemsView();
  else if (ui.inv === 'loans') html += invLoansView();
  else if (ui.inv === 'maint') html += invMaintView();
  else if (ui.inv === 'labels') html += invLabelsView();
  return html;
}
function invFiltered() {
  var q = String(ui.invQ || '').trim().toLowerCase();
  return (state.items || []).filter(function (it) {
    if (ui.invCat && it.category !== ui.invCat) return false;
    if (!q) return true;
    var hay = [it.name, it.id, it.location, it.serial, it.notes, invCatLabel(it.category)].join(' ').toLowerCase();
    return hay.indexOf(q) >= 0;
  });
}
function itemStatusBadge(it) {
  var open = itemOpenLoan(it.id);
  if (open) {
    if (loanOverdue(open)) return '<span class="badge danger">⚠ ' + esc(t('inv.statusOverdue')) + ' · ' + esc(t('inv.due')) + ' ' + esc(fmtDate(open.dueDate)) + '</span>';
    return '<span class="badge warn">' + esc(t('inv.statusLoaned')) + ' · ' + esc(t('inv.due')) + ' ' + esc(fmtDate(open.dueDate)) + '</span>';
  }
  return '<span class="badge ok">' + esc(t('inv.statusAvailable')) + '</span>';
}
function invCardHtml(it) {
  var open = itemOpenLoan(it.id);
  return '<div class="inv-card" data-item="' + esc(it.id) + '">' +
    '<div class="inv-photo">' + (it.photo ? '<img src="' + esc(it.photo) + '" alt="' + esc(it.name) + '">' : '<span class="ph-ico" aria-hidden="true">' + (INV_CAT_ICON[it.category] || '📦') + '</span>') + '</div>' +
    '<div class="inv-body">' +
      '<div class="inv-name"><span>' + esc(it.name) + '</span><span class="badge navy">' + esc(it.id) + '</span></div>' +
      '<div class="inv-meta">' + esc(invCatLabel(it.category)) + (it.location ? ' · ' + esc(it.location) : '') + '</div>' +
      '<div>' + itemStatusBadge(it) + '</div>' +
      (open ? '<div class="inv-meta">👤 ' + esc(open.borrower || '') + '</div>' : '') +
      '<div class="inv-acts">' +
        '<button type="button" class="btn sm primary" data-act="item-detail" data-id="' + esc(it.id) + '">' + esc(t('inv.detail')) + ' · QR</button>' +
        '<button type="button" class="btn sm" data-act="edit-item" data-id="' + esc(it.id) + '">' + esc(t('btn.edit')) + '</button>' +
        '<button type="button" class="btn sm danger" data-act="del-item" data-id="' + esc(it.id) + '">' + esc(t('btn.delete')) + '</button>' +
      '</div>' +
    '</div>' +
  '</div>';
}
function invListHtml() {
  var list = invFiltered();
  if (!(state.items || []).length) return '<div class="empty">' + esc(t('inv.empty')) + '</div>';
  if (!list.length) return '<div class="empty">' + esc(t('fin.noMatch')) + '</div>';
  return '<div class="inv-grid" id="invCards">' + list.map(invCardHtml).join('') + '</div>';
}
function invItemsView() {
  var catOpts = '<option value="">' + esc(t('fin.catAll')) + '</option>' + INV_CATS.map(function (c) {
    return '<option value="' + c + '"' + (ui.invCat === c ? ' selected' : '') + '>' + esc(invCatLabel(c)) + '</option>';
  }).join('');
  return '<div class="card">' +
    '<div class="toolbar">' +
      '<input id="invSearch" class="input search" type="search" value="' + esc(ui.invQ) + '" placeholder="' + esc(t('inv.searchPh')) + '" autocomplete="off">' +
      '<select id="invCat" class="input" data-change="inv-cat" aria-label="' + esc(t('inv.category')) + '">' + catOpts + '</select>' +
      '<button type="button" class="btn primary" data-act="open-item">' + esc(t('inv.add')) + '</button>' +
      '<button type="button" class="btn" data-act="tpl-inv">' + esc(t('inv.tpl')) + '</button>' +
      '<button type="button" class="btn" data-act="pick" data-target="fileInvCsv">' + esc(t('inv.import')) + '</button>' +
    '</div>' +
    '<div id="invList">' + invListHtml() + '</div>' +
  '</div>';
}
function sortedLoans() {
  var list = (state.loans || []).slice();
  list.sort(function (a, b) {
    var ao = a.returnDate ? 1 : 0, bo = b.returnDate ? 1 : 0;
    if (ao !== bo) return ao - bo;
    if (!ao) return String(a.dueDate || '').localeCompare(String(b.dueDate || ''));
    return String(b.loanDate || '').localeCompare(String(a.loanDate || ''));
  });
  return list;
}
function invLoansView() {
  var list = sortedLoans();
  var open = list.filter(function (l) { return !l.returnDate; });
  var over = open.filter(loanOverdue);
  var html = '<div class="card">' +
    '<div class="toolbar">' +
      '<button type="button" class="btn primary" data-act="open-loan">' + esc(t('inv.loanAdd')) + '</button>' +
      '<span class="badge warn">' + esc(t('inv.openLoans', { n: open.length })) + '</span>' +
      '<span class="badge ' + (over.length ? 'danger' : 'ok') + '">' + esc(over.length ? t('inv.overdueLoans', { n: over.length }) : t('inv.noOverdue')) + '</span>' +
    '</div>';
  if (!list.length) html += '<div class="empty">' + esc(t('inv.noLoans')) + '</div></div>';
  else {
    html += '<div class="mini-list">';
    list.forEach(function (l) {
      var it = (state.items || []).filter(function (x) { return x.id === l.itemId; })[0];
      var isOver = loanOverdue(l);
      html += '<div class="mini-item" data-loan="' + esc(l.id) + '">' +
        '<div class="mi-top"><span>' + esc(it ? it.name : l.itemId) + ' <span class="badge navy">' + esc(l.itemId) + '</span></span>' +
          (l.returnDate ? '<span class="badge ok">' + esc(t('inv.returned')) + ' ' + esc(fmtDate(l.returnDate)) + '</span>'
            : isOver ? '<span class="badge danger">⚠ ' + esc(t('inv.overdue')) + ' ' + esc(fmtDate(l.dueDate)) + '</span>'
            : '<span class="badge warn">' + esc(t('inv.due')) + ' ' + esc(fmtDate(l.dueDate)) + '</span>') + '</div>' +
        '<div class="tiny muted mt6">👤 ' + esc(l.borrower || '') + ' · ' + esc(t('inv.loanDate')) + ' ' + esc(fmtDate(l.loanDate)) + (l.note ? ' · ' + esc(l.note) : '') + '</div>' +
        '<div class="row mt6" style="justify-content:flex-end">' +
          (!l.returnDate ? '<button type="button" class="btn sm primary" data-act="return-loan" data-id="' + esc(l.id) + '">' + esc(t('inv.return')) + '</button>' : '') +
          '<button type="button" class="btn sm danger" data-act="del-loan" data-id="' + esc(l.id) + '">' + esc(t('btn.delete')) + '</button>' +
        '</div>' +
      '</div>';
    });
    html += '</div></div>';
  }
  return html;
}
function invMaintView() {
  var list = (state.maintenance || []).slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
  var html = '<div class="card">' +
    '<div class="toolbar"><button type="button" class="btn primary" data-act="open-maint">' + esc(t('inv.maintAdd')) + '</button>' +
      '<span class="badge navy">' + list.length + '</span></div>';
  if (!list.length) html += '<div class="empty">' + esc(t('inv.noMaint')) + '</div></div>';
  else {
    html += '<div class="mini-list">';
    list.forEach(function (m) {
      var it = (state.items || []).filter(function (x) { return x.id === m.itemId; })[0];
      html += '<div class="mini-item" data-maint="' + esc(m.id) + '">' +
        '<div class="mi-top"><span>' + esc(fmtDate(m.date)) + ' · ' + esc(it ? it.name : m.itemId) + ' <span class="badge navy">' + esc(m.itemId) + '</span></span>' +
          '<span>' + money(m.cost || 0) + '</span></div>' +
        '<div class="tiny muted mt6">' + esc(m.content || '') + (m.vendor ? ' · ' + esc(m.vendor) : '') + '</div>' +
        '<div class="row mt6" style="justify-content:flex-end"><button type="button" class="btn sm danger" data-act="del-maint" data-id="' + esc(m.id) + '">' + esc(t('btn.delete')) + '</button></div>' +
      '</div>';
    });
    html += '</div></div>';
  }
  return html;
}
function labelCardHtml(it) {
  var church = (state.settings && (state.settings.churchKo || state.settings.churchEn)) || '';
  return '<div class="label-card" data-label="' + esc(it.id) + '">' +
    '<div class="qr">' + qrSvg(itemUrl(it.id), 72) + '</div>' +
    '<div class="lc-info">' +
      '<div class="lc-church">' + esc(church) + '</div>' +
      '<div class="lc-name">' + esc(it.name) + '</div>' +
      '<div class="lc-id">' + esc(it.id) + '</div>' +
      '<div class="lc-loc">' + esc(it.location || invCatLabel(it.category)) + '</div>' +
      '<div class="lc-scan">' + esc(t('inv.scan')) + '</div>' +
      '<div class="mt6"><button type="button" class="btn sm" data-act="print-label" data-id="' + esc(it.id) + '">' + esc(t('inv.printLabel')) + '</button></div>' +
    '</div>' +
  '</div>';
}
function invLabelsView() {
  var items = state.items || [];
  var html = '<div class="card">' +
    '<div class="card-h"><h3>🔳 ' + esc(t('inv.qrLabel')) + ' · ' + items.length + '</h3>' +
      '<button type="button" class="btn primary" data-act="print-labels-all"' + (items.length ? '' : ' disabled') + '>' + esc(t('inv.printAllLabels', { n: items.length })) + '</button></div>' +
    '<p class="small muted">' + esc(t('inv.qrPrintHint')) + '</p>' +
    (items.length ? '' : '<div class="empty mt10">' + esc(t('inv.empty')) + '</div>') +
  '</div>';
  if (items.length) {
    html += '<div class="card"><div class="label-grid" id="labelGrid">' + items.map(labelCardHtml).join('') + '</div></div>';
  }
  return html;
}

/* ===================== 모달 ===================== */
function modalHead(title) {
  return '<div class="modal-h"><h3>' + esc(title) + '</h3><button type="button" class="xbtn" data-act="modal-close" aria-label="' + esc(t('btn.close')) + '">✕</button></div>';
}
function modalFoot(submitLabel, extra) {
  return '<div class="modal-f">' + (extra || '') +
    '<button type="button" class="btn" data-act="modal-close">' + esc(t('btn.cancel')) + '</button>' +
    '<button type="submit" class="btn primary">' + esc(submitLabel || t('btn.save')) + '</button></div>';
}
function optList(values, selected, labelFn) {
  return values.map(function (v) {
    return '<option value="' + esc(v) + '"' + (String(selected) === String(v) ? ' selected' : '') + '>' + esc(labelFn ? labelFn(v) : v) + '</option>';
  }).join('');
}
function findTx(id) { return (state.transactions || []).filter(function (x) { return x.id === id; })[0] || null; }
function findMember(id) { return (state.members || []).filter(function (x) { return x.id === id; })[0] || null; }
function findVisit(id) { return (state.visitations || []).filter(function (x) { return x.id === id; })[0] || null; }
function findItem(id) { return (state.items || []).filter(function (x) { return x.id === id; })[0] || null; }

function modalTx(m) {
  var tx = m.id ? findTx(m.id) : null;
  var d = m.draft || {};
  var has = function (k) { return Object.prototype.hasOwnProperty.call(d, k); };
  var type = has('type') ? d.type : (m.defaultType || (tx ? tx.type : 'income'));
  var cats = catList(type);
  var category = has('category') ? d.category : (tx ? tx.category : cats[0]);
  if (cats.indexOf(category) < 0) category = cats[0];
  var v = function (k, fb) {
    if (has(k)) return d[k];
    if (tx && tx[k] != null) return tx[k];
    return fb == null ? '' : fb;
  };
  var lastMod = '';
  try { lastMod = localStorage.getItem('joseph_last_modifier') || ''; } catch (e) { lastMod = ''; }
  var isEdit = !!tx;
  return '<form data-form="tx" data-id="' + esc(tx ? tx.id : '') + '" novalidate>' +
    modalHead(isEdit ? t('tx.modalEdit') : t('tx.modalAdd')) +
    '<div class="modal-b">' +
      '<div class="form-grid">' +
        '<div class="field"><label for="txType">' + esc(t('tx.type')) + '</label><select class="input" id="txType" data-change="tx-type">' +
          '<option value="income"' + (type === 'income' ? ' selected' : '') + '>' + esc(t('fin.income')) + '</option>' +
          '<option value="expense"' + (type === 'expense' ? ' selected' : '') + '>' + esc(t('fin.expense')) + '</option></select></div>' +
        '<div class="field"><label for="txDate">' + esc(t('tx.date')) + '</label><input class="input" id="txDate" type="date" value="' + esc(v('date', todayStr())) + '"></div>' +
        '<div class="field"><label for="txCat">' + esc(t('tx.category')) + '</label><select class="input" id="txCat">' + optList(cats, category, catLabel) + '</select></div>' +
        '<div class="field"><label for="txAmount">' + esc(t('tx.amount')) + '</label><input class="input" id="txAmount" type="text" inputmode="decimal" value="' + esc(v('amount', '') === '' ? '' : String(v('amount', ''))) + '" placeholder="0.00"></div>' +
        '<div class="field full"><label for="txName">' + esc(t('tx.name')) + '</label><input class="input" id="txName" type="text" inputmode="text" value="' + esc(v('name', '')) + '" placeholder="' + esc(L('김가상', 'John Sample')) + '"></div>' +
        '<div class="field"><label for="txMethod">' + esc(t('tx.method')) + '</label><select class="input" id="txMethod">' + optList(METHODS, v('method', 'Cash'), pmLabel) + '</select></div>' +
        '<div class="field"><label for="txCheckNo">' + esc(t('tx.checkNo')) + '</label><input class="input" id="txCheckNo" type="text" inputmode="numeric" value="' + esc(v('checkNo', '')) + '" placeholder="1001"></div>' +
        '<div class="field full"><label for="txMemo">' + esc(t('tx.memo')) + '</label><input class="input" id="txMemo" type="text" inputmode="text" value="' + esc(v('memo', '')) + '"></div>' +
        (type === 'expense' ?
          '<div class="field full" id="txReceiptField"><label>' + esc(t('rc.label')) + '</label>' +
            '<div class="row" style="align-items:flex-start">' +
              '<div id="txReceiptPreview" class="receipt-pv">' + receiptPreviewInner() + '</div>' +
              '<div class="row" style="flex:1;min-width:10rem">' +
                '<button type="button" class="btn sm" data-act="pick" data-target="txReceiptFile">' + esc(t('rc.attach')) + '</button>' +
                '<button type="button" class="btn sm danger" id="btnReceiptRemove" data-act="receipt-remove"' + (ui.receiptDraft ? '' : ' hidden') + '>' + esc(t('rc.remove')) + '</button>' +
                '<span class="tiny muted" style="flex-basis:100%">' + esc(t('rc.hint')) + '</span>' +
              '</div>' +
            '</div>' +
            '<input type="file" id="txReceiptFile" accept="image/*,application/pdf" hidden>' +
          '</div>' : '') +
      '</div>' +
      (isEdit ?
        '<div class="set-block mt10" style="background:var(--gold-soft);border-color:var(--gold-line)">' +
          '<h4>📝 ' + esc(t('audit.title')) + ' — ' + esc(t('audit.required')) + '</h4>' +
          '<div class="form-grid">' +
            '<div class="field"><label for="txBy">' + esc(t('audit.modifier')) + ' *</label><input class="input" id="txBy" type="text" inputmode="text" value="' + esc(lastMod) + '" placeholder="' + esc(t('audit.modifierPh')) + '"></div>' +
            '<div class="field"><label for="txReason">' + esc(t('audit.reason')) + ' *</label><input class="input" id="txReason" type="text" inputmode="text" value="" placeholder="' + esc(t('audit.reasonPh')) + '"></div>' +
          '</div>' +
        '</div>' : '') +
    '</div>' +
    modalFoot() +
  '</form>';
}

function receiptPreviewInner() {
  if (!ui.receiptDraft) return '<span class="rp-empty" aria-hidden="true">🧾</span>';
  if (ui.receiptType === 'pdf') return '<span class="rp-pdf" aria-hidden="true">📄</span>';
  return '<img src="' + esc(ui.receiptDraft) + '" alt="">';
}
function paintReceiptPreview() {
  var pv = $('txReceiptPreview');
  if (pv) pv.innerHTML = receiptPreviewInner();
  var rb = $('btnReceiptRemove');
  if (rb) rb.hidden = !ui.receiptDraft;
}

var BATCH_MAIN_CATS = ['tithe', 'sunday', 'thanks', 'mission', 'building'];
function batchNames() {
  var seen = {}, out = [];
  (state.transactions || []).forEach(function (x) {
    if (x.type === 'income') { var n = String(x.name || '').trim(); if (n && !seen[n]) { seen[n] = 1; out.push(n); } }
  });
  (state.members || []).forEach(function (m) {
    var n = String(m.name || '').trim(); if (n && !seen[n]) { seen[n] = 1; out.push(n); }
  });
  return out;
}
function modalBatch() {
  var names = batchNames().map(function (n) { return '<option value="' + esc(n) + '"></option>'; }).join('');
  var rows = BATCH_MAIN_CATS.map(function (c) {
    return '<div class="batch-row"><label for="btAmt_' + c + '">' + esc(catLabel(c)) + '</label>' +
      '<input class="input" id="btAmt_' + c + '" data-batch-amt="' + c + '" type="text" inputmode="decimal" value="" placeholder="0.00" autocomplete="off"></div>';
  }).join('');
  rows += '<div class="batch-row other"><label for="btAmt_other">' + esc(t('batch.other')) + '</label>' +
    '<div class="batch-other-wrap">' +
      '<select class="input" id="btCatOther" aria-label="' + esc(t('batch.other')) + '">' + optList(INCOME_CATS, 'other_in', catLabel) + '</select>' +
      '<input class="input" id="btAmt_other" data-batch-amt="other" type="text" inputmode="decimal" value="" placeholder="0.00" autocomplete="off">' +
    '</div></div>';
  return '<form data-form="batch" novalidate>' +
    modalHead(t('batch.title')) +
    '<div class="modal-b">' +
      '<p class="small muted mb10">' + esc(t('batch.hint')) + '</p>' +
      '<div class="form-grid">' +
        '<div class="field"><label for="btDate">' + esc(t('batch.date')) + '</label><input class="input" id="btDate" type="date" value="' + esc(todayStr()) + '"></div>' +
        '<div class="field"><label for="btName">' + esc(t('batch.giver')) + '</label><input class="input" id="btName" type="text" inputmode="text" list="btNameL" value="" autocomplete="off"><datalist id="btNameL">' + names + '</datalist></div>' +
        '<div class="field"><label for="btMethod">' + esc(t('tx.method')) + '</label><select class="input" id="btMethod">' + optList(METHODS, 'Cash', pmLabel) + '</select></div>' +
        '<div class="field"><label for="btCheckNo">' + esc(t('tx.checkNo')) + '</label><input class="input" id="btCheckNo" type="text" inputmode="numeric" value="" placeholder="1001"></div>' +
        '<div class="field full"><label for="btMemo">' + esc(t('tx.memo')) + '</label><input class="input" id="btMemo" type="text" inputmode="text" value=""></div>' +
      '</div>' +
      '<div class="batch-box mt10" id="batchBox">' +
        '<div class="batch-rows">' + rows + '</div>' +
        '<div class="batch-total" id="btTotalRow"><span>' + esc(t('batch.total')) + '</span>' +
          '<span><span class="tiny muted" id="btCount">' + esc(t('batch.count', { n: 0 })) + '</span> <b id="btTotal">' + money(0) + '</b></span></div>' +
      '</div>' +
    '</div>' +
    modalFoot(t('batch.save')) +
  '</form>';
}
function modalReceipt(m) {
  var tx = findTx(m.id);
  if (!tx || !tx.receipt) return '';
  var isPdf = tx.receiptType === 'pdf' || /^data:application\/pdf/.test(tx.receipt);
  var name = tx.receiptName || (isPdf ? 'receipt.pdf' : 'receipt.jpg');
  var body;
  if (isPdf) {
    body = '<div class="receipt-pdf-box">' +
      '<iframe class="receipt-frame" src="' + esc(tx.receipt) + '" title="' + esc(name) + '"></iframe>' +
      '<p class="tiny muted mt6">' + esc(t('rc.pdfHint')) + '</p></div>';
  } else {
    body = '<img class="receipt-full" src="' + esc(tx.receipt) + '" alt="' + esc(t('rc.label')) + '">';
  }
  return modalHead('📎 ' + t('rc.viewTitle') + ' — ' + txSummary(tx)) +
    '<div class="modal-b">' +
      '<div class="row between mb10"><span class="badge ' + (isPdf ? 'navy' : 'gold') + '">' + (isPdf ? '📄 PDF' : '🖼 사진') + '</span>' +
        '<span class="tiny muted" style="word-break:break-all">' + esc(name) + '</span></div>' +
      body +
    '</div>' +
    '<div class="modal-f">' +
      '<a class="btn primary" href="' + esc(tx.receipt) + '" download="' + esc(name) + '">' + esc(t('rc.download')) + '</a>' +
      '<button type="button" class="btn" data-act="modal-close">' + esc(t('btn.close')) + '</button>' +
    '</div>';
}

function modalReason(m) {
  var tx = findTx(m.id);
  if (!tx) return '';
  var lastMod = '';
  try { lastMod = localStorage.getItem('joseph_last_modifier') || ''; } catch (e) { lastMod = ''; }
  return '<form data-form="reason" data-id="' + esc(tx.id) + '" data-action="' + esc(m.action) + '" novalidate>' +
    modalHead(t('audit.reasonTitle', { action: t('audit.actionDelete') })) +
    '<div class="modal-b">' +
      '<div class="mini-item"><div class="mi-top"><span>' + esc(txSummary(tx)) + '</span></div></div>' +
      '<div class="form-grid mt10">' +
        '<div class="field"><label for="rsBy">' + esc(t('audit.modifier')) + ' *</label><input class="input" id="rsBy" type="text" inputmode="text" value="' + esc(lastMod) + '" placeholder="' + esc(t('audit.modifierPh')) + '"></div>' +
        '<div class="field"><label for="rsReason">' + esc(t('audit.reason')) + ' *</label><input class="input" id="rsReason" type="text" inputmode="text" value="" placeholder="' + esc(t('audit.reasonPh')) + '"></div>' +
      '</div>' +
    '</div>' +
    '<div class="modal-f"><button type="button" class="btn" data-act="modal-close">' + esc(t('btn.cancel')) + '</button>' +
      '<button type="submit" class="btn danger">' + esc(t('btn.delete')) + '</button></div>' +
  '</form>';
}
function txSummary(x) {
  return catLabel(x.category) + ' ' + money(x.amount) + ' · ' + x.date + ' · ' + (x.name || '—');
}

function modalMember(m) {
  var mb = m.id ? findMember(m.id) : null;
  var val = function (k) { return mb ? (mb[k] || '') : ''; };
  var comms = [];
  (state.members || []).forEach(function (x) { if (x.community && comms.indexOf(x.community) < 0) comms.push(x.community); });
  return '<form data-form="member" data-id="' + esc(mb ? mb.id : '') + '" novalidate>' +
    modalHead(mb ? t('mem.modalEdit') : t('mem.modalAdd')) +
    '<div class="modal-b"><div class="form-grid">' +
      '<div class="field"><label for="mmName">' + esc(t('mem.name')) + ' *</label><input class="input" id="mmName" type="text" inputmode="text" value="' + esc(val('name')) + '"></div>' +
      '<div class="field"><label for="mmNameEn">' + esc(t('mem.nameEn')) + '</label><input class="input" id="mmNameEn" type="text" inputmode="text" value="' + esc(val('nameEn')) + '"></div>' +
      '<div class="field"><label for="mmFamily">' + esc(t('mem.family')) + '</label><input class="input" id="mmFamily" type="text" inputmode="text" value="' + esc(val('family')) + '"></div>' +
      '<div class="field"><label for="mmPosition">' + esc(t('mem.position')) + '</label><select class="input" id="mmPosition">' + optList(POSITIONS, mb ? mb.position : 'member', posLabel) + '</select></div>' +
      '<div class="field"><label for="mmCommunity">' + esc(t('mem.community')) + '</label><input class="input" id="mmCommunity" type="text" inputmode="text" list="mmCommL" value="' + esc(val('community')) + '">' +
        '<datalist id="mmCommL">' + comms.map(function (c) { return '<option value="' + esc(c) + '"></option>'; }).join('') + '</datalist></div>' +
      '<div class="field"><label for="mmPhone">' + esc(t('mem.phone')) + '</label><input class="input" id="mmPhone" type="text" inputmode="text" value="' + esc(val('phone')) + '" placeholder="555-0101"></div>' +
      '<div class="field"><label for="mmBirthday">' + esc(t('mem.birthday')) + '</label>' +
        '<div class="bday-row">' +
          '<select class="input" id="mmBirthCal" aria-label="' + esc(t('bday.birthCal')) + '">' +
            '<option value="solar"' + ((mb ? mb.birthCal : 'solar') !== 'lunar' ? ' selected' : '') + '>' + esc(t('bday.solar')) + '</option>' +
            '<option value="lunar"' + ((mb && mb.birthCal === 'lunar') ? ' selected' : '') + '>' + esc(t('bday.lunar')) + '</option>' +
          '</select>' +
          '<input class="input grow" id="mmBirthday" type="text" inputmode="text" value="' + esc(val('birthday')) + '" placeholder="1980-05-12">' +
        '</div>' +
        '<span class="hint">' + esc(t('bday.hint')) + '</span></div>' +
      '<div class="field"><label for="mmEmail">' + esc(t('mem.email')) + '</label><input class="input" id="mmEmail" type="text" inputmode="text" value="' + esc(val('email')) + '"></div>' +
      '<div class="field full"><label for="mmAddress">' + esc(t('mem.address')) + '</label><input class="input" id="mmAddress" type="text" inputmode="text" value="' + esc(val('address')) + '"></div>' +
      '<div class="field full"><label for="mmMemo">' + esc(t('mem.memo')) + '</label><input class="input" id="mmMemo" type="text" inputmode="text" value="' + esc(val('memo')) + '"></div>' +
    '</div></div>' + modalFoot() +
  '</form>';
}

function modalVisit(m) {
  var vs = m.id ? findVisit(m.id) : null;
  var val = function (k, fb) { return vs && vs[k] != null ? vs[k] : (fb == null ? '' : fb); };
  var mOpts = (state.members || []).map(function (x) { return '<option value="' + esc(x.name) + '"></option>'; }).join('');
  var author = val('author', (state.settings && state.settings.signer) || '');
  return '<form data-form="visit" data-id="' + esc(vs ? vs.id : '') + '" novalidate>' +
    modalHead(vs ? t('vis.modalEdit') : t('vis.modalAdd')) +
    '<div class="modal-b"><div class="form-grid">' +
      '<div class="field"><label for="vDate">' + esc(t('vis.date')) + '</label><input class="input" id="vDate" type="date" value="' + esc(val('date', todayStr())) + '"></div>' +
      '<div class="field"><label for="vType">' + esc(t('vis.type')) + '</label><select class="input" id="vType">' + optList(VTYPES, val('vtype', 'visit'), vtypeLabel) + '</select></div>' +
      '<div class="field"><label for="vMember">' + esc(t('vis.member')) + '</label><input class="input" id="vMember" type="text" inputmode="text" list="vMemL" value="' + esc(val('member')) + '">' +
        '<datalist id="vMemL">' + mOpts + '</datalist></div>' +
      '<div class="field"><label for="vAuthor">' + esc(t('vis.author')) + '</label><input class="input" id="vAuthor" type="text" inputmode="text" value="' + esc(author) + '"></div>' +
      '<div class="field full"><label for="vContent">' + esc(t('vis.content')) + '</label><textarea class="input" id="vContent" rows="3">' + esc(val('content')) + '</textarea></div>' +
      '<div class="field full"><label for="vPrayer">' + esc(t('vis.prayer')) + '</label><textarea class="input" id="vPrayer" rows="2">' + esc(val('prayer')) + '</textarea></div>' +
      '<div class="field full"><label class="checkline"><input type="checkbox" id="vPrivate"' + (vs && vs.isPrivate ? ' checked' : '') + '> ' + esc(t('vis.isPrivate')) + '</label></div>' +
    '</div></div>' + modalFoot() +
  '</form>';
}

function modalItemForm(m) {
  var it = m.id ? findItem(m.id) : null;
  var val = function (k, fb) { return it && it[k] != null ? it[k] : (fb == null ? '' : fb); };
  var photo = ui.photoDraft != null ? ui.photoDraft : (it ? (it.photo || '') : '');
  return '<form data-form="item" data-id="' + esc(it ? it.id : '') + '" novalidate>' +
    modalHead(it ? t('inv.modalEdit') : t('inv.modalAdd')) +
    '<div class="modal-b"><div class="form-grid">' +
      '<div class="field full"><label for="iName">' + esc(t('inv.name')) + ' *</label><input class="input" id="iName" type="text" inputmode="text" value="' + esc(val('name')) + '"></div>' +
      '<div class="field"><label for="iCat">' + esc(t('inv.category')) + '</label><select class="input" id="iCat">' + optList(INV_CATS, val('category', 'other'), invCatLabel) + '</select></div>' +
      '<div class="field"><label for="iLoc">' + esc(t('inv.location')) + '</label><input class="input" id="iLoc" type="text" inputmode="text" value="' + esc(val('location')) + '"></div>' +
      '<div class="field"><label for="iSerial">' + esc(t('inv.serial')) + '</label><input class="input" id="iSerial" type="text" inputmode="text" value="' + esc(val('serial')) + '"></div>' +
      '<div class="field"><label for="iPDate">' + esc(t('inv.purchaseDate')) + '</label><input class="input" id="iPDate" type="date" value="' + esc(val('purchaseDate')) + '"></div>' +
      '<div class="field"><label for="iValue">' + esc(t('inv.value')) + '</label><input class="input" id="iValue" type="text" inputmode="decimal" value="' + esc(val('value', '')) + '" placeholder="0.00"></div>' +
      '<div class="field full"><label for="iNotes">' + esc(t('inv.notes')) + '</label><textarea class="input" id="iNotes" rows="2">' + esc(val('notes')) + '</textarea></div>' +
      '<div class="field full"><label>' + esc(t('inv.photo')) + '</label>' +
        '<div class="row" style="align-items:flex-start">' +
          '<div id="iPhotoPreview" style="width:7.5rem;height:5.6rem;border:1px solid var(--line);border-radius:10px;background:#F1ECDF;overflow:hidden;display:flex;align-items:center;justify-content:center;flex:0 0 auto">' +
            (photo ? '<img src="' + esc(photo) + '" alt="" style="width:100%;height:100%;object-fit:cover">' : '<span style="font-size:1.8rem;opacity:.6">' + (INV_CAT_ICON[val('category', 'other')] || '📦') + '</span>') +
          '</div>' +
          '<div class="row">' +
            '<button type="button" class="btn sm" data-act="pick" data-target="filePhoto">' + esc(t('inv.photoAdd')) + '</button>' +
            '<button type="button" class="btn sm danger" id="btnPhotoRemove" data-act="photo-remove"' + (photo ? '' : ' hidden') + '>' + esc(t('inv.photoRemove')) + '</button>' +
            '<span class="tiny muted" style="flex-basis:100%">' + esc(t('inv.photoHint')) + '</span>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div></div>' + modalFoot() +
  '</form>';
}

function modalLoan(m) {
  var items = state.items || [];
  if (!items.length) return '';
  var sel = m.itemId || items[0].id;
  var itemOpts = items.map(function (it) {
    return '<option value="' + esc(it.id) + '"' + (it.id === sel ? ' selected' : '') + '>' + esc(it.name) + ' (' + esc(it.id) + ')</option>';
  }).join('');
  return '<form data-form="loan" novalidate>' +
    modalHead(t('inv.loanModal')) +
    '<div class="modal-b"><div class="form-grid">' +
      '<div class="field full"><label for="lItem">' + esc(t('inv.itemSelect')) + ' *</label><select class="input" id="lItem">' + itemOpts + '</select></div>' +
      '<div class="field"><label for="lBorrower">' + esc(t('inv.borrower')) + ' *</label><input class="input" id="lBorrower" type="text" inputmode="text" value=""></div>' +
      '<div class="field"><label for="lLoanDate">' + esc(t('inv.loanDate')) + ' *</label><input class="input" id="lLoanDate" type="date" value="' + esc(todayStr()) + '"></div>' +
      '<div class="field"><label for="lDueDate">' + esc(t('inv.returnDue')) + '</label><input class="input" id="lDueDate" type="date" value="' + esc(addDays(todayStr(), 7)) + '"></div>' +
      '<div class="field"><label for="lNote">' + esc(t('inv.notes')) + '</label><input class="input" id="lNote" type="text" inputmode="text" value=""></div>' +
    '</div></div>' + modalFoot() +
  '</form>';
}

function modalMaint(m) {
  var items = state.items || [];
  if (!items.length) return '';
  var sel = m.itemId || items[0].id;
  var itemOpts = items.map(function (it) {
    return '<option value="' + esc(it.id) + '"' + (it.id === sel ? ' selected' : '') + '>' + esc(it.name) + ' (' + esc(it.id) + ')</option>';
  }).join('');
  return '<form data-form="maint" novalidate>' +
    modalHead(t('inv.maintAdd')) +
    '<div class="modal-b"><div class="form-grid">' +
      '<div class="field full"><label for="mItem">' + esc(t('inv.itemSelect')) + ' *</label><select class="input" id="mItem">' + itemOpts + '</select></div>' +
      '<div class="field"><label for="mDate">' + esc(t('tx.date')) + '</label><input class="input" id="mDate" type="date" value="' + esc(todayStr()) + '"></div>' +
      '<div class="field"><label for="mCost">' + esc(t('inv.maintCost')) + '</label><input class="input" id="mCost" type="text" inputmode="decimal" value="" placeholder="0.00"></div>' +
      '<div class="field full"><label for="mContent">' + esc(t('inv.maintContent')) + ' *</label><input class="input" id="mContent" type="text" inputmode="text" value=""></div>' +
      '<div class="field full"><label for="mVendor">' + esc(t('inv.maintVendor')) + '</label><input class="input" id="mVendor" type="text" inputmode="text" value=""></div>' +
    '</div></div>' + modalFoot() +
  '</form>';
}

function modalItemDetail(m) {
  var it = findItem(m.id);
  if (!it) return '';
  var open = itemOpenLoan(it.id);
  var loans = itemLoans(it.id).sort(function (a, b) { return String(b.loanDate).localeCompare(String(a.loanDate)); });
  var maints = itemMaint(it.id);
  var url = itemUrl(it.id);
  var cat = state.isSample || ui.demo;
  var html = modalHead(it.name + ' · ' + it.id) +
    '<div class="modal-b">' +
      (it.photo ? '<img class="detail-photo" src="' + esc(it.photo) + '" alt="' + esc(it.name) + '">' : '') +
      '<div class="row" style="align-items:flex-start;gap:.9rem">' +
        '<div style="flex:0 0 auto;text-align:center">' +
          '<div class="qr-box" id="detailQr" style="width:118px;height:118px">' + qrSvg(url, 118) + '</div>' +
          '<div class="tiny muted mt6">' + esc(t('inv.itemId')) + '<br><b>' + esc(it.id) + '</b></div>' +
        '</div>' +
        '<dl class="kv grow">' +
          '<dt>' + esc(t('inv.name')) + '</dt><dd><b>' + esc(it.name) + '</b></dd>' +
          '<dt>' + esc(t('inv.category')) + '</dt><dd>' + esc(invCatLabel(it.category)) + '</dd>' +
          '<dt>' + esc(t('inv.location')) + '</dt><dd>' + esc(it.location || '—') + '</dd>' +
          '<dt>' + esc(t('inv.status')) + '</dt><dd id="detailStatus">' + itemStatusBadge(it) + '</dd>' +
          '<dt>' + esc(t('inv.serial')) + '</dt><dd>' + esc(it.serial || '—') + '</dd>' +
          '<dt>' + esc(t('inv.purchaseDate')) + '</dt><dd>' + esc(it.purchaseDate ? fmtDate(it.purchaseDate) : '—') + '</dd>' +
          '<dt>' + esc(t('inv.value')) + '</dt><dd>' + (it.value ? money(it.value) : '—') + '</dd>' +
          '<dt>' + esc(t('inv.notes')) + '</dt><dd>' + esc(it.notes || '—') + '</dd>' +
        '</dl>' +
      '</div>' +
      '<p class="tiny muted mt6">' + esc(t('inv.qrDeepHint')) + ' <code>' + esc(url) + '</code></p>' +
      (open ?
        '<div class="set-block mt10" style="background:var(--warn-bg);border-color:#E2C08B">' +
          '<h4>📤 ' + esc(t('inv.statusLoaned')) + ' — ' + esc(open.borrower || '') + ' · ' + esc(t('inv.due')) + ' ' + esc(fmtDate(open.dueDate)) + '</h4>' +
          '<div class="row between"><span class="small">' + esc(open.note || '') + '</span>' +
            '<button type="button" class="btn sm primary" data-act="return-loan" data-id="' + esc(open.id) + '">' + esc(t('inv.return')) + '</button></div>' +
        '</div>' : '') +
      '<div class="row between" style="margin-top:.6rem"><h4 class="sec-title" style="margin:0;border:0">📤 ' + esc(t('inv.tab.loans')) + '</h4>' +
        '<button type="button" class="btn sm" data-act="open-loan" data-item="' + esc(it.id) + '">' + esc(t('inv.loanAdd')) + '</button></div>' +
      (loans.length ? '<div class="mini-list">' + loans.map(function (l) {
        return '<div class="mini-item"><div class="mi-top"><span>' + esc(l.borrower || '') + ' · ' + esc(fmtDate(l.loanDate)) + ' → ' + esc(l.dueDate ? fmtDate(l.dueDate) : '—') + '</span>' +
          (l.returnDate ? '<span class="badge ok">' + esc(t('inv.returned')) + ' ' + esc(fmtDate(l.returnDate)) + '</span>' : (loanOverdue(l) ? '<span class="badge danger">' + esc(t('inv.overdue')) + '</span>' : '<span class="badge warn">' + esc(t('inv.statusLoaned')) + '</span>')) + '</div>' +
          (l.note ? '<div class="tiny muted mt6">' + esc(l.note) + '</div>' : '') + '</div>';
      }).join('') + '</div>' : '<div class="empty" style="padding:.6rem">' + esc(t('inv.noLoans')) + '</div>') +
      '<div class="row between" style="margin-top:.8rem"><h4 class="sec-title" style="margin:0;border:0">🔧 ' + esc(t('inv.tab.maint')) + '</h4>' +
        '<button type="button" class="btn sm" data-act="open-maint" data-item="' + esc(it.id) + '">' + esc(t('inv.maintAdd')) + '</button></div>' +
      (maints.length ? '<div class="mini-list">' + maints.map(function (mt) {
        return '<div class="mini-item"><div class="mi-top"><span>' + esc(fmtDate(mt.date)) + ' · ' + esc(mt.content) + '</span><span>' + money(mt.cost || 0) + '</span></div>' +
          (mt.vendor ? '<div class="tiny muted mt6">' + esc(mt.vendor) + '</div>' : '') + '</div>';
      }).join('') + '</div>' : '<div class="empty" style="padding:.6rem">' + esc(t('inv.noMaint')) + '</div>') +
    '</div>' +
    '<div class="modal-f">' +
      '<button type="button" class="btn" data-act="print-label" data-id="' + esc(it.id) + '">🖨 ' + esc(t('inv.printLabel')) + '</button>' +
      '<button type="button" class="btn" data-act="edit-item" data-id="' + esc(it.id) + '">' + esc(t('btn.edit')) + '</button>' +
      '<button type="button" class="btn primary" data-act="modal-close">' + esc(t('btn.close')) + '</button>' +
    '</div>';
  return html;
}

function modalImport(m) {
  var r = m.result || { kind: '', added: 0, errors: [] };
  var cols = r.kind === 'fin' ? t('csv.finCols') : r.kind === 'mem' ? t('csv.memCols') : t('csv.invCols');
  return modalHead(t('csv.resultTitle')) +
    '<div class="modal-b">' +
      '<div class="row" style="margin-bottom:8px"><span class="badge ok">' + esc(t('csv.added', { n: r.added })) + '</span>' +
        '<span class="badge ' + ((r.errors || []).length ? 'danger' : 'ok') + '">' + ((r.errors || []).length ? esc(t('csv.errors', { n: r.errors.length })) : esc(t('csv.noErrors'))) + '</span></div>' +
      '<p class="small muted">' + esc(t('csv.merged')) + '</p>' +
      ((r.errors || []).length ? '<h4 class="sec-title">' + esc(t('csv.errList')) + '</h4><div class="vis-list">' + r.errors.map(function (er) {
        return '<div class="mini-item"><div class="mi-top"><span class="badge danger">' + esc(t('csv.row', { n: er.row })) + '</span><span>' + esc(er.msg) + '</span></div></div>';
      }).join('') + '</div>' : '') +
      '<p class="tiny muted mt10">' + esc(cols) + '</p>' +
    '</div>' +
    '<div class="modal-f"><button type="button" class="btn primary" data-act="modal-close">' + esc(t('btn.close')) + '</button></div>';
}

function modalSettings() {
  var s = state.settings || {};
  var bytes = 0;
  try { bytes = (localStorage.getItem(storageKey()) || '').length; } catch (e) { bytes = 0; }
  var sizeTxt = bytes > 1024 ? (bytes / 1024).toFixed(1) + ' KB' : bytes + ' B';
  function sf(id, key, label) {
    return '<div class="field"><label for="' + id + '">' + esc(label) + '</label><input class="input" id="' + id + '" data-setting="' + key + '" type="text" inputmode="text" value="' + esc(s[key] || '') + '"></div>';
  }
  return '<form data-form="settings" novalidate>' +
    modalHead(t('set.title')) +
    '<div class="modal-b">' +
      '<div class="set-block">' +
        '<h4>💾 ' + esc(t('set.storageTitle')) + '</h4>' +
        '<p class="small muted">' + esc(t('set.storageBody')) + '</p>' +
        '<div class="row mt6">' +
          '<span class="badge navy">' + esc(t('set.mode')) + ': ' + esc(ui.demo ? t('set.modeDemo') : t('set.modeReal')) + '</span>' +
          '<span class="badge gold">' + esc(t('set.role')) + ': ' + esc(roleLabel(ui.role)) + '</span>' +
          '<span class="badge">' + esc(t('set.size')) + ': ' + esc(sizeTxt) + '</span>' +
          '<span class="badge">' + esc(t('set.version')) + ': ' + esc(APP_VERSION) + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="set-block" id="setCurrency">' +
        '<h4>💱 ' + esc(t('cur.label')) + '</h4>' +
        '<div class="row">' +
          '<button type="button" class="btn sm' + (ui.cur === 'USD' ? ' primary' : '') + '" data-act="cur" data-cur="USD">$ USD</button>' +
          '<button type="button" class="btn sm' + (ui.cur === 'KRW' ? ' primary' : '') + '" data-act="cur" data-cur="KRW">₩ KRW</button>' +
        '</div>' +
        '<p class="tiny muted mt6">' + esc(t('cur.note')) + '<br>' + esc(t('cur.usHidden')) + '</p>' +
      '</div>' +
      '<div class="set-block">' +
        '<h4>⛪ ' + esc(t('set.churchTitle')) + '</h4>' +
        '<div class="form-grid">' +
          sf('setChurchKo', 'churchKo', t('set.churchKo')) +
          sf('setChurchEn', 'churchEn', t('set.churchEn')) +
          '<div class="field full"><label for="setAddress">' + esc(t('set.address')) + '</label><input class="input" id="setAddress" data-setting="address" type="text" inputmode="text" value="' + esc(s.address || '') + '"></div>' +
          sf('setEin', 'ein', t('set.ein')) +
          sf('setSigner', 'signer', t('set.signer')) +
          sf('setSignerTitle', 'signerTitle', t('set.signerTitle')) +
        '</div>' +
      '</div>' +
      '<div class="set-block">' +
        '<h4>🗄 ' + esc(t('set.dataTitle')) + '</h4>' +
        '<div class="row">' +
          '<button type="button" class="btn" data-act="backup-json">' + esc(t('set.backup')) + '</button>' +
          '<button type="button" class="btn" data-act="pick" data-target="fileRestore">' + esc(t('set.restore')) + '</button>' +
          (state.isSample ? '<button type="button" class="btn gold" data-act="sample-clear">' + esc(t('set.sampleClear')) + '</button>' : '') +
          '<button type="button" class="btn" data-act="sample-load">' + esc(t('set.sampleLoad')) + '</button>' +
          '<button type="button" class="btn danger" data-act="wipe">' + esc(t('set.wipe')) + '</button>' +
        '</div>' +
        '<p class="tiny muted mt6">' + esc(t('set.restoreHint')) + '</p>' +
      '</div>' +
      '<div class="set-block">' +
        '<h4>📊 ' + esc(t('set.tplTitle')) + '</h4>' +
        '<div class="row">' +
          '<button type="button" class="btn sm" data-act="tpl-fin">' + esc(t('mem.tpl')) + ' · ' + esc(t('nav.finance')) + '</button>' +
          '<button type="button" class="btn sm" data-act="tpl-mem">' + esc(t('mem.tpl')) + ' · ' + esc(t('nav.admin')) + '</button>' +
          '<button type="button" class="btn sm" data-act="tpl-inv">' + esc(t('mem.tpl')) + ' · ' + esc(t('nav.inventory')) + '</button>' +
        '</div>' +
        '<p class="tiny muted mt6">' + esc(t('csv.tplHint')) + '</p>' +
      '</div>' +
    '</div>' +
    '<div class="modal-f"><button type="button" class="btn" data-act="modal-close">' + esc(t('btn.cancel')) + '</button>' +
      '<button type="submit" class="btn primary">' + esc(t('btn.save')) + '</button></div>' +
  '</form>';
}

function renderModal() {
  var root = $('modalRoot');
  if (!root) return;
  if (!ui.modal || !ui.unlocked) { root.innerHTML = ''; return; }
  var m = ui.modal, inner = '', wide = false;
  if (m.type === 'tx') inner = modalTx(m);
  else if (m.type === 'batch') inner = modalBatch();
  else if (m.type === 'receipt') { inner = modalReceipt(m); wide = true; }
  else if (m.type === 'reason') inner = modalReason(m);
  else if (m.type === 'member') inner = modalMember(m);
  else if (m.type === 'visit') inner = modalVisit(m);
  else if (m.type === 'itemform') inner = modalItemForm(m);
  else if (m.type === 'loan') inner = modalLoan(m);
  else if (m.type === 'maint') inner = modalMaint(m);
  else if (m.type === 'itemdetail') { inner = modalItemDetail(m); wide = true; }
  else if (m.type === 'import') inner = modalImport(m);
  else if (m.type === 'settings') inner = modalSettings();
  if (!inner) { root.innerHTML = ''; return; }
  root.innerHTML = '<div class="modal-back" data-act="modal-back"><div class="modal' + (wide ? ' wide' : '') + '" role="dialog" aria-modal="true">' + inner + '</div></div>';
}

/* ===================== 인쇄 문서 ===================== */
function doPrint(html) {
  var pr = $('printRoot');
  if (!pr) return;
  pr.innerHTML = html;
  window.setTimeout(function () {
    try { window.print(); } catch (e) { /* ignore */ }
  }, 60);
}
function printHead(title, period) {
  var s = state.settings || {};
  return '<div class="pr-meta"><div><b>' + esc(s.churchKo || s.churchEn || '') + (s.churchEn ? ' · ' + esc(s.churchEn) : '') + '</b></div>' +
    '<div>' + esc(t('rep.period')) + ': ' + esc(period || '') + ' · ' + esc(t('rep.generated')) + ': ' + esc(fmtDate(todayStr())) + '</div></div>';
}
function buildReportPrint() {
  var s = state.settings || {};
  var html = '<div class="pr-doc">';
  if (ui.repMode === 'annual') {
    var ar = annualReport(ui.repYear);
    html += '<h1>' + esc(t('rep.title')) + ' — ' + esc(ui.repYear) + ' ' + esc(t('rep.annual')) + '</h1>' +
      printHead('', ui.repYear + ' (' + t('rep.annual') + ')') +
      '<h2>' + esc(t('rep.modeAnnual')) + '</h2>' +
      '<table><thead><tr><th>' + esc(t('rep.monthCol')) + '</th><th class="num">' + esc(t('rep.income')) + '</th><th class="num">' + esc(t('rep.expense')) + '</th><th class="num">' + esc(t('rep.balance')) + '</th></tr></thead><tbody>' +
      ar.months.map(function (r) {
        return '<tr><td>' + r.m + (ui.lang === 'en' ? ' (' + MON_EN[r.m - 1] + ')' : '월') + '</td><td class="num">' + money(r.inc) + '</td><td class="num">' + money(r.exp) + '</td><td class="num">' + money(r.bal) + '</td></tr>';
      }).join('') +
      '<tr class="total"><td>' + esc(t('rep.total')) + '</td><td class="num">' + money(ar.inc) + '</td><td class="num">' + money(ar.exp) + '</td><td class="num">' + money(ar.net) + '</td></tr></tbody></table>' +
      '<h2>' + esc(t('rep.incomeByCat')) + '</h2>' + printCatTable(ar.incCats, t('rep.totalIncome'), ar.inc) +
      '<h2>' + esc(t('rep.expenseByCat')) + '</h2>' + printCatTable(ar.expCats, t('rep.totalExpense'), ar.exp);
  } else {
    var mr = monthlyReport(ui.repMonth);
    html += '<h1>' + esc(t('rep.title')) + ' — ' + esc(fmtMonth(ui.repMonth)) + '</h1>' +
      printHead('', fmtMonth(ui.repMonth) + ' (' + t('rep.monthly') + ')') +
      '<h2>' + esc(t('rep.incomeByCat')) + '</h2>' + printCatTable(mr.incCats, t('rep.totalIncome'), mr.inc) +
      '<h2>' + esc(t('rep.expenseByCat')) + '</h2>' + printCatTable(mr.expCats, t('rep.totalExpense'), mr.exp) +
      '<table><tbody><tr class="total"><td>' + esc(t('rep.closing')) + '</td><td class="num">' + money(mr.net) + '</td></tr></tbody></table>';
  }
  html += '<p class="pr-sign">' + esc(t('rep.signNote')) + (s.churchKo ? ' — ' + esc(s.churchKo) : '') + '</p>' +
    '<div class="pr-foot">' + esc(t('app.name')) + ' · ' + esc(t('app.en')) + (state.isSample || ui.demo ? ' · SAMPLE — DEMO DATA' : '') + '</div></div>';
  return html;
}
function printCatTable(rows, totalLabel, total) {
  if (!rows.length) return '<p>' + esc(t('rep.noData')) + '</p>';
  return '<table><thead><tr><th>' + esc(t('rep.category')) + '</th><th class="num">' + esc(t('rep.count')) + '</th><th class="num">' + esc(t('rep.amount')) + '</th></tr></thead><tbody>' +
    rows.map(function (r) { return '<tr><td>' + esc(catLabel(r.cat)) + '</td><td class="num">' + r.count + '</td><td class="num">' + money(r.amount) + '</td></tr>'; }).join('') +
    '<tr class="total"><td>' + esc(totalLabel) + '</td><td class="num">' + rows.reduce(function (a, r) { return a + r.count; }, 0) + '</td><td class="num">' + money(total) + '</td></tr></tbody></table>';
}
function buildStatementPrint(d) {
  return '<div class="pr-page"><div class="pr-stmt">' + statementBody(d) + '</div></div>';
}
function buildAllStatementsPrint() {
  var donors = donorsForYear(ui.stmYear);
  return donors.map(buildStatementPrint).join('');
}
function buildCheckPrint() {
  var amt = parseAmount(ui.check.amount);
  var ok = !isNaN(amt) && amt >= 0;
  var words = ok ? amountToWords(amt) : '';
  var sign = ui.check.sign || (state.settings && state.settings.signer) || '';
  var s = state.settings || {};
  return '<div class="pr-check">' +
    '<div class="ck-top"><span>' + esc(s.churchEn || s.churchKo || '') + '</span>' +
      '<span>No. ' + esc(ui.check.no || '') + ' · ' + esc(fmtDate(ui.check.date)) + '</span></div>' +
    '<div class="ck-line"><span class="ck-lbl">PAY TO THE ORDER OF</span><span class="ck-payee">' + esc(ui.check.payee || '') + '</span></div>' +
    '<div class="ck-line"><span class="ck-lbl">AMOUNT</span><span class="ck-words">' + esc(words) + '</span><span class="ck-amt-box">' + money(ok ? amt : 0) + '</span></div>' +
    '<div class="ck-line"><span class="ck-lbl">MEMO</span><span class="ck-memo">' + esc(ui.check.memo || '') + '</span></div>' +
    '<div class="ck-sign"><span class="ck-lbl">SIGNATURE</span><span class="sig-line">' + esc(sign) + '</span></div>' +
  '</div>';
}
function buildLabelsPrint(items) {
  var church = (state.settings && (state.settings.churchKo || state.settings.churchEn)) || '';
  return '<div class="pr-labels">' + (items || []).map(function (it) {
    return '<div class="pr-label"><div class="qr">' + qrSvg(itemUrl(it.id), 70) + '</div>' +
      '<div><div class="lc-church">' + esc(church) + '</div><div class="lc-name">' + esc(it.name) + '</div>' +
      '<div class="lc-id">' + esc(it.id) + '</div><div class="lc-loc">' + esc(it.location || invCatLabel(it.category)) + '</div>' +
      '<div class="lc-scan">' + esc(t('inv.scan')) + '</div></div></div>';
  }).join('') + '</div>';
}
function buildRosterPrint() {
  var s = state.settings || {};
  var list = (state.members || []).slice().sort(function (a, b) {
    return String(a.community || '').localeCompare(String(b.community || '')) || String(a.name || '').localeCompare(String(b.name || ''));
  });
  return '<div class="pr-doc"><h1>' + esc(t('mem.rosterTitle')) + ' — ' + esc(s.churchKo || s.churchEn || '') + '</h1>' +
    printHead('', fmtDate(todayStr()) + ' · ' + t('mem.count', { n: list.length })) +
    '<div class="pr-roster">' + list.map(function (m) {
      return '<div class="pr-mcard">' +
        '<div class="pm-name">' + esc(m.name) + ' <span style="font-weight:600;font-size:8.5pt;color:#6b7280">' + esc(posLabel(m.position)) + '</span></div>' +
        (m.nameEn ? '<div class="pm-en">' + esc(m.nameEn) + '</div>' : '') +
        '<div class="pm-line">' + esc([m.community, m.family].filter(Boolean).join(' · ')) + '</div>' +
        (m.phone ? '<div class="pm-line">☎ ' + esc(m.phone) + '</div>' : '') +
        (m.birthday ? '<div class="pm-line">🎂 ' + esc(memberBirthdayText(m)) + '</div>' : '') +
        (m.email ? '<div class="pm-line">✉ ' + esc(m.email) + '</div>' : '') +
        (m.address ? '<div class="pm-line">' + esc(m.address) + '</div>' : '') +
      '</div>';
    }).join('') + '</div>' +
    '<div class="pr-foot">' + esc(t('app.name')) + ' · ' + esc(t('app.en')) + (state.isSample || ui.demo ? ' · SAMPLE — DEMO DATA' : '') + '</div></div>';
}
