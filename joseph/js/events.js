/* =========================================================
   요셉의 창고 — events (이벤트 · 입장 · 가져오기/백업 · 초기화)
   ========================================================= */
'use strict';

var toastTimer = 0;
function toast(msg) {
  var el = $('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2600);
}

function focusFirstInModal() {
  setTimeout(function () {
    var el = document.querySelector('#modalRoot input:not([type=hidden]):not([type=checkbox]), #modalRoot select, #modalRoot textarea');
    if (el) { try { el.focus({ preventScroll: true }); } catch (e) { try { el.focus(); } catch (e2) {} } }
  }, 40);
}
function closeModal() {
  var wasDetail = ui.modal && ui.modal.type === 'itemdetail';
  ui.modal = null;
  resetReceiptDraft();
  if (wasDetail) clearHashItem();
  renderModal();
  if (ui.unlocked) render();
}
function openModal(m) {
  ui.modal = m;
  renderModal();
  focusFirstInModal();
}

/* ===================== 해시 딥링크 (#item=ID) ===================== */
function clearHashItem() {
  if (/item=/.test(location.hash || '')) {
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { try { location.hash = ''; } catch (e2) {} }
  }
}
function handleHash() {
  var mh = /[#&]item=([^&]+)/.exec(location.hash || '');
  if (!mh) return;
  var id = decodeURIComponent(mh[1]);
  if (!ui.unlocked || !state) { ui.pendingHashItem = id; return; }
  var it = (state.items || []).filter(function (x) { return String(x.id).toLowerCase() === id.toLowerCase(); })[0];
  if (!it) { toast(t('toast.noItem', { id: id })); return; }
  if ((ROLE_TABS[ui.role] || []).indexOf('inventory') < 0) { toast(t('toast.roleDenied')); return; }
  ui.tab = 'inventory'; ui.inv = 'items';
  ui.modal = { type: 'itemdetail', id: it.id };
  renderAll();
}

/* ===================== 입장 / 잠금 ===================== */
function setLockMsg(msg) {
  var m = $('lockMsg'); if (m) m.textContent = msg || '';
}
function shakeLock() {
  var c = $('lockCard'); if (!c) return;
  c.classList.remove('lock-shake');
  void c.offsetWidth;
  c.classList.add('lock-shake');
  setTimeout(function () { if (c) c.classList.remove('lock-shake'); }, 450);
}
function enterApp(mode, role) {
  ui.demo = mode === 'demo';
  ui.role = role || (mode === 'demo' ? 'admin' : 'pastor');
  state = loadStateFrom(storageKey());
  if (!state) { state = sampleData(); state.isSample = true; saveState(); }
  ui.unlocked = true; ui.modal = null; ui.photoDraft = null; ui.receiptDraft = ''; ui.receiptName = ''; ui.receiptType = '';
  ui.tab = 'dashboard'; ui.fin = 'ledger'; ui.adm = 'members'; ui.inv = 'items';
  ui.finQ = ''; ui.finType = ''; ui.finCat = ''; ui.finMonth = ''; ui.finReceipt = '';
  ui.attDate = recentSunday();
  ui.repYear = currentYear(); ui.repMonth = currentMonth(); ui.stmYear = currentYear(); ui.stmDonor = '';
  ui.check = { date: todayStr(), payee: '', amount: '', memo: '', no: '', sign: (state.settings && state.settings.signer) || '' };
  setSession(mode === 'demo' ? 'demo' : 'real', ui.role);
  renderAll();
  handleHash();
}
function lockApp() {
  clearSession();
  ui.unlocked = false; ui.modal = null; state = null; ui.pendingHashItem = null; ui.photoDraft = null;
  resetReceiptDraft();
  renderAll();
  var lc = $('lockCode');
  if (lc) setTimeout(function () { try { lc.focus(); } catch (e) {} }, 80);
}
function tryLock() {
  var inp = $('lockCode'), btn = $('lockSubmit');
  if (!inp) return;
  var code = inp.value.trim();
  if (!code) { setLockMsg(t('lock.err')); shakeLock(); return; }
  if (btn) btn.disabled = true;
  setLockMsg(t('lock.checking'));
  setTimeout(function () {
    var h = sha256Hex(code);
    if (h === HASH_ROLE_ADMIN) { enterApp('real', 'admin'); return; }
    if (h === HASH_ROLE_PASTOR) { enterApp('real', 'pastor'); return; }
    if (btn) btn.disabled = false;
    setLockMsg(t('lock.err'));
    shakeLock();
    inp.value = '';
    try { inp.focus(); } catch (e) {}
  }, 30);
}

/* ===================== 설정값 (언어 · 글씨 크기) ===================== */
function setLang(lang) {
  if (lang !== 'ko' && lang !== 'en') return;
  ui.lang = lang;
  savePrefs();
  var wasLocked = !ui.unlocked;
  renderAll();
  if (wasLocked) {
    var lc = $('lockCode');
    if (lc) setTimeout(function () { try { lc.focus(); } catch (e) {} }, 60);
  }
}
function cycleFs() {
  ui.fs = ui.fs === 'md' ? 'lg' : ui.fs === 'lg' ? 'xl' : 'md';
  savePrefs();
  document.documentElement.setAttribute('data-fs', ui.fs);
  renderTopbar();
  renderMain();
  renderModal();
}

/* ===================== 목록만 다시 그리기 ===================== */
function updateFin() {
  var s = $('finSummary'); if (s) s.innerHTML = finSummaryHtml();
  var l = $('finList'); if (l) l.innerHTML = finListHtml();
}
function updateMem() {
  var l = $('memList'); if (l) l.innerHTML = memListHtml();
  var c = $('memCount'); if (c) c.textContent = t('mem.count', { n: memFiltered().length }) + ' · ' + t('mem.rosterTitle');
}
function updateInv() {
  var l = $('invList'); if (l) l.innerHTML = invListHtml();
}

/* ===================== 수표 미리보기 갱신 ===================== */
function collectCheck() {
  var map = { chkDate: 'date', chkPayee: 'payee', chkAmount: 'amount', chkMemo: 'memo', chkNo: 'no', chkSign: 'sign' };
  Object.keys(map).forEach(function (id) {
    var el = $(id);
    if (el) ui.check[map[id]] = el.value;
  });
}
function setText(id, txt) { var el = $(id); if (el) el.textContent = txt; }
function updateCheckPreview() {
  var amt = parseAmount(ui.check.amount);
  var words = (!isNaN(amt) && amt > 0) ? amountToWords(amt) : t('chk.wordsPh');
  setText('ckWords', words);
  setText('ckAmount', money(isNaN(amt) ? 0 : amt));
  setText('ckDate', fmtDate(ui.check.date));
  setText('ckNo', ui.check.no || '—');
  setText('ckPayee', ui.check.payee || '');
  setText('ckMemo', ui.check.memo || '');
  setText('ckSign', ui.check.sign || (state && state.settings && state.settings.signer) || '');
}

/* ===================== 값 읽기 헬퍼 ===================== */
function fv(id) { var el = $(id); return el ? String(el.value == null ? '' : el.value) : ''; }
function captureTxDraft() {
  return {
    type: fv('txType'), date: fv('txDate'), category: fv('txCat'), amount: fv('txAmount'),
    name: fv('txName'), method: fv('txMethod'), checkNo: fv('txCheckNo'), memo: fv('txMemo')
  };
}
function resetReceiptDraft() {
  ui.receiptDraft = ''; ui.receiptName = ''; ui.receiptType = '';
}
function setReceiptDraftFromTx(tx) {
  ui.receiptDraft = tx && tx.receipt ? tx.receipt : '';
  ui.receiptName = tx && tx.receiptName ? tx.receiptName : '';
  ui.receiptType = tx && tx.receiptType ? tx.receiptType : (ui.receiptDraft ? (/^data:application\/pdf/.test(ui.receiptDraft) ? 'pdf' : 'image') : '');
}
function updateBatchTotal() {
  var total = 0, count = 0;
  var inputs = document.querySelectorAll('[data-batch-amt]');
  for (var i = 0; i < inputs.length; i++) {
    var raw = String(inputs[i].value || '').trim();
    if (!raw) continue;
    var amt = parseAmount(raw);
    if (!isNaN(amt) && amt > 0) { total += amt; count++; }
  }
  total = Math.round(total * 100) / 100;
  var tEl = $('btTotal'); if (tEl) tEl.textContent = money(total);
  var cEl = $('btCount'); if (cEl) cEl.textContent = t('batch.count', { n: count });
}

/* ===================== 클릭 ===================== */
function onClick(e) {
  var el = e.target.closest ? e.target.closest('[data-act]') : null;
  if (!el) return;
  var act = el.getAttribute('data-act');

  if (act === 'modal-back') { if (e.target === el) closeModal(); return; }

  switch (act) {
    case 'lang': setLang(el.getAttribute('data-lang')); break;
    case 'cur':
      (function () {
        var c = el.getAttribute('data-cur') === 'KRW' ? 'KRW' : 'USD';
        if (ui.cur === c) return;
        ui.cur = c;
        savePrefs();
        renderAll();
        toast(t(ui.cur === 'KRW' ? 'cur.switchedKrw' : 'cur.switchedUsd'));
      })();
      break;
    case 'fs-cycle': cycleFs(); break;
    case 'demo-enter': enterApp('demo', 'admin'); break;
    case 'lock': case 'demo-exit': lockApp(); break;
    case 'settings': openModal({ type: 'settings' }); break;
    case 'modal-close': closeModal(); break;

    case 'tab':
      ui.tab = el.getAttribute('data-tab');
      ui.modal = null; clearHashItem();
      renderAll();
      try { window.scrollTo(0, 0); } catch (er) {}
      break;
    case 'fin-sub':
      if ((ROLE_TABS[ui.role] || []).indexOf('finance') < 0) { toast(t('toast.roleDenied')); break; }
      ui.fin = el.getAttribute('data-key'); ui.modal = null; clearHashItem(); render(); break;
    case 'adm-sub':
      ui.adm = el.getAttribute('data-key'); ui.modal = null; clearHashItem(); render(); break;
    case 'inv-sub':
      if ((ROLE_TABS[ui.role] || []).indexOf('inventory') < 0) { toast(t('toast.roleDenied')); break; }
      ui.inv = el.getAttribute('data-key'); ui.modal = null; clearHashItem(); render(); break;
    case 'go-fin':
      if ((ROLE_TABS[ui.role] || []).indexOf('finance') < 0) { toast(t('toast.roleDenied')); break; }
      ui.tab = 'finance'; ui.fin = el.getAttribute('data-sub'); clearHashItem(); renderAll(); try { window.scrollTo(0, 0); } catch (er) {}
      break;
    case 'go-inv':
      if ((ROLE_TABS[ui.role] || []).indexOf('inventory') < 0) { toast(t('toast.roleDenied')); break; }
      ui.tab = 'inventory'; ui.inv = el.getAttribute('data-sub'); clearHashItem(); renderAll(); try { window.scrollTo(0, 0); } catch (er) {}
      break;
    case 'go-adm':
      ui.tab = 'admin'; ui.adm = el.getAttribute('data-sub'); clearHashItem(); renderAll(); try { window.scrollTo(0, 0); } catch (er) {}
      break;

    /* 재정 */
    case 'open-tx':
      resetReceiptDraft();
      openModal({ type: 'tx', id: '', defaultType: el.getAttribute('data-type') || 'income' });
      break;
    case 'edit-tx':
      (function () {
        var etx = findTx(el.getAttribute('data-id'));
        setReceiptDraftFromTx(etx);
        openModal({ type: 'tx', id: el.getAttribute('data-id') });
      })();
      break;
    case 'open-batch': openModal({ type: 'batch' }); break;
    case 'view-receipt': openModal({ type: 'receipt', id: el.getAttribute('data-id') }); break;
    case 'receipt-remove':
      (function () {
        resetReceiptDraft();
        paintReceiptPreview();
      })();
      break;
    case 'go-fin-receipt':
      if ((ROLE_TABS[ui.role] || []).indexOf('finance') < 0) { toast(t('toast.roleDenied')); break; }
      ui.tab = 'finance'; ui.fin = 'ledger'; ui.finType = 'expense'; ui.finCat = ''; ui.finMonth = ''; ui.finQ = ''; ui.finReceipt = 'missing';
      ui.modal = null; clearHashItem(); renderAll(); try { window.scrollTo(0, 0); } catch (er) {}
      break;
    case 'del-tx': openModal({ type: 'reason', action: 'delete', id: el.getAttribute('data-id') }); break;
    case 'print-report': doPrint(buildReportPrint()); break;
    case 'csv-report': downloadReportCsv(); break;
    case 'print-stmt':
      (function () {
        var donors = donorsForYear(ui.stmYear);
        var d = donors.filter(function (x) { return x.name === ui.stmDonor; })[0] || donors[0];
        if (d) doPrint(buildStatementPrint(d));
      })();
      break;
    case 'print-stmt-all': if (donorsForYear(ui.stmYear).length) doPrint(buildAllStatementsPrint()); break;
    case 'print-check': doPrint(buildCheckPrint()); break;
    case 'rec-clear':
      state.bank = { statementBalance: null, imported: [], fileName: '', importedAt: '' };
      saveState(); render(); break;

    /* 행정 */
    case 'mem-view': ui.memView = el.getAttribute('data-view'); render(); break;
    case 'open-member': openModal({ type: 'member', id: '' }); break;
    case 'edit-member': openModal({ type: 'member', id: el.getAttribute('data-id') }); break;
    case 'del-member':
      if (!window.confirm(t('mem.delConfirm'))) break;
      (function () {
        var id = el.getAttribute('data-id');
        state.members = (state.members || []).filter(function (x) { return x.id !== id; });
        if (state.attendance) {
          Object.keys(state.attendance).forEach(function (d) { if (state.attendance[d]) delete state.attendance[d][id]; });
        }
        saveState(); render(); toast(t('audit.deleted'));
      })();
      break;
    case 'att-toggle':
      (function () {
        var id = el.getAttribute('data-id');
        var date = ui.attDate || todayStr();
        if (!state.attendance) state.attendance = {};
        if (!state.attendance[date]) state.attendance[date] = {};
        var cur = state.attendance[date][id] || '';
        var next = cur === '' ? 'present' : cur === 'present' ? 'absent' : '';
        if (next === '') delete state.attendance[date][id];
        else state.attendance[date][id] = next;
        saveState(); render();
      })();
      break;
    case 'att-all':
      (function () {
        var date = ui.attDate || todayStr();
        if (!state.attendance) state.attendance = {};
        state.attendance[date] = {};
        (state.members || []).forEach(function (m) { state.attendance[date][m.id] = 'present'; });
        saveState(); render();
      })();
      break;
    case 'att-clear':
      (function () {
        var date = ui.attDate || todayStr();
        if (state.attendance) delete state.attendance[date];
        saveState(); render();
      })();
      break;
    case 'print-roster': doPrint(buildRosterPrint()); break;
    case 'open-visit': openModal({ type: 'visit', id: '' }); break;
    case 'edit-visit': openModal({ type: 'visit', id: el.getAttribute('data-id') }); break;
    case 'del-visit':
      if (!window.confirm(t('vis.delConfirm'))) break;
      (function () {
        var id = el.getAttribute('data-id');
        state.visitations = (state.visitations || []).filter(function (x) { return x.id !== id; });
        saveState(); render(); toast(t('audit.deleted'));
      })();
      break;

    /* 물품 */
    case 'open-item': ui.photoDraft = ''; openModal({ type: 'itemform', id: '' }); break;
    case 'edit-item':
      (function () {
        var it = findItem(el.getAttribute('data-id'));
        if (!it) return;
        ui.photoDraft = it.photo || '';
        openModal({ type: 'itemform', id: it.id });
      })();
      break;
    case 'del-item':
      if (!window.confirm(t('inv.delConfirm'))) break;
      (function () {
        var id = el.getAttribute('data-id');
        state.items = (state.items || []).filter(function (x) { return x.id !== id; });
        state.loans = (state.loans || []).filter(function (x) { return x.itemId !== id; });
        state.maintenance = (state.maintenance || []).filter(function (x) { return x.itemId !== id; });
        saveState(); ui.modal = null; renderAll(); toast(t('audit.deleted'));
      })();
      break;
    case 'item-detail':
      openModal({ type: 'itemdetail', id: el.getAttribute('data-id') });
      break;
    case 'open-loan': openModal({ type: 'loan', itemId: el.getAttribute('data-item') || '', reopenItem: el.getAttribute('data-item') || null }); break;
    case 'return-loan':
      (function () {
        var id = el.getAttribute('data-id');
        var l = (state.loans || []).filter(function (x) { return x.id === id; })[0];
        if (!l) return;
        l.returnDate = todayStr();
        saveState();
        if (ui.modal && ui.modal.type === 'itemdetail') { render(); renderModal(); }
        else render();
        toast(t('tx.saved'));
      })();
      break;
    case 'del-loan':
      if (!window.confirm(t('inv.delLoanConfirm'))) break;
      (function () {
        var id = el.getAttribute('data-id');
        state.loans = (state.loans || []).filter(function (x) { return x.id !== id; });
        saveState();
        if (ui.modal && ui.modal.type === 'itemdetail') { render(); renderModal(); }
        else render();
      })();
      break;
    case 'open-maint': openModal({ type: 'maint', itemId: el.getAttribute('data-item') || '', reopenItem: el.getAttribute('data-item') || null }); break;
    case 'del-maint':
      if (!window.confirm(t('inv.delMaintConfirm'))) break;
      (function () {
        var id = el.getAttribute('data-id');
        state.maintenance = (state.maintenance || []).filter(function (x) { return x.id !== id; });
        saveState(); render();
      })();
      break;
    case 'print-label':
      (function () {
        var it = findItem(el.getAttribute('data-id'));
        if (it) doPrint(buildLabelsPrint([it]));
      })();
      break;
    case 'print-labels-all': doPrint(buildLabelsPrint(state.items || [])); break;

    /* 파일 선택 · 템플릿 · 백업 */
    case 'pick':
      (function () {
        var tg = $(el.getAttribute('data-target'));
        if (tg) { try { tg.value = ''; } catch (er) {} tg.click(); }
      })();
      break;
    case 'tpl-fin': downloadCsv('joseph_finance_template.csv', [ui.lang === 'en' ? FIN_HEAD_EN : FIN_HEAD_KO]); break;
    case 'tpl-mem': downloadCsv('joseph_members_template.csv', [ui.lang === 'en' ? MEM_HEAD_EN : MEM_HEAD_KO]); break;
    case 'tpl-inv': downloadCsv('joseph_items_template.csv', [ui.lang === 'en' ? INV_HEAD_EN : INV_HEAD_KO]); break;
    case 'backup-json': downloadBackup(); break;
    case 'sample-clear': clearSample(); break;
    case 'sample-load':
      if (!window.confirm(t('set.confirmSample'))) break;
      state = sampleData(); saveState(); ui.modal = null; renderAll(); toast(t('set.sampleLoaded'));
      break;
    case 'wipe':
      if (!window.confirm(t('set.confirmWipe'))) break;
      state = emptyState(false); saveState(); ui.modal = null; renderAll(); toast(t('set.wiped'));
      break;
    case 'photo-remove':
      (function () {
        ui.photoDraft = '';
        var pv = $('iPhotoPreview');
        if (pv) pv.innerHTML = '<span style="font-size:1.8rem;opacity:.6">📦</span>';
        var rb = $('btnPhotoRemove');
        if (rb) rb.hidden = true;
      })();
      break;
    default: break;
  }
}

/* ===================== 입력 (조합 깨짐 방지용 부분 갱신) ===================== */
function onInput(e) {
  var el = e.target;
  if (!el || !el.id) return;
  if (el.id === 'finSearch') { ui.finQ = el.value; updateFin(); return; }
  if (el.id === 'memSearch') { ui.memQ = el.value; updateMem(); return; }
  if (el.id === 'invSearch') { ui.invQ = el.value; updateInv(); return; }
  if (el.id === 'chkDate' || el.id === 'chkPayee' || el.id === 'chkAmount' || el.id === 'chkMemo' || el.id === 'chkNo' || el.id === 'chkSign') {
    collectCheck();
    updateCheckPreview();
    return;
  }
  if (el.hasAttribute && el.hasAttribute('data-batch-amt')) { updateBatchTotal(); return; }
}

/* ===================== 변경 ===================== */
function onChange(e) {
  var el = e.target;
  if (!el) return;

  if (el.id === 'roleSelect') {
    ui.role = el.value;
    ensureTab();
    setSession(ui.demo ? 'demo' : 'real', ui.role);
    ui.modal = null;
    renderAll();
    return;
  }
  if (el.id === 'fileFinCsv') { importFinanceCsv(el.files && el.files[0]); el.value = ''; return; }
  if (el.id === 'fileMemCsv') { importMembersCsv(el.files && el.files[0]); el.value = ''; return; }
  if (el.id === 'fileInvCsv') { importItemsCsv(el.files && el.files[0]); el.value = ''; return; }
  if (el.id === 'fileBankCsv') { importBankCsv(el.files && el.files[0]); el.value = ''; return; }
  if (el.id === 'fileRestore') { restoreBackup(el.files && el.files[0]); el.value = ''; return; }
  if (el.id === 'filePhoto') { processPhoto(el.files && el.files[0]); el.value = ''; return; }
  if (el.id === 'txReceiptFile') { processReceiptFile(el.files && el.files[0]); el.value = ''; return; }

  if (el.hasAttribute && el.hasAttribute('data-setting')) {
    if (state && state.settings) {
      state.settings[el.getAttribute('data-setting')] = el.value.trim();
      saveState();
    }
    if (!(ui.modal && ui.modal.type === 'settings')) render();
    return;
  }
  var ch = el.getAttribute && el.getAttribute('data-change');
  if (!ch) return;
  switch (ch) {
    case 'fin-type': ui.finType = el.value; ui.finCat = ''; if (ui.finType === 'income') ui.finReceipt = ''; render(); break;
    case 'fin-cat': ui.finCat = el.value; updateFin(); break;
    case 'fin-month': ui.finMonth = el.value; updateFin(); break;
    case 'fin-receipt': ui.finReceipt = el.value; updateFin(); break;
    case 'rep-mode': ui.repMode = el.value; render(); break;
    case 'rep-year': ui.repYear = +el.value; render(); break;
    case 'rep-month': ui.repMonth = el.value; render(); break;
    case 'stm-year': ui.stmYear = +el.value; ui.stmDonor = ''; render(); break;
    case 'stm-donor': ui.stmDonor = el.value; render(); break;
    case 'rec-toggle':
      (function () {
        var tx = findTx(el.getAttribute('data-id'));
        if (!tx) return;
        tx.reconciled = !!el.checked;
        tx.updatedAt = new Date().toISOString();
        saveState(); render();
      })();
      break;
    case 'rec-bank':
      (function () {
        var v = String(el.value || '').trim();
        if (!v) state.bank.statementBalance = null;
        else { var a = parseAmount(v); state.bank.statementBalance = isNaN(a) ? null : a; }
        saveState(); render();
      })();
      break;
    case 'tax-toggle':
      (function () {
        var id = el.getAttribute('data-id');
        if (el.checked) taxDoneMap()[id] = todayStr(); else delete taxDoneMap()[id];
        saveState(); render();
      })();
      break;
    case 'att-date': ui.attDate = el.value || todayStr(); render(); break;
    case 'inv-cat': ui.invCat = el.value; updateInv(); break;
    case 'tx-type':
      (function () {
        if (!ui.modal) return;
        ui.modal.draft = captureTxDraft();
        ui.modal.defaultType = el.value;
        renderModal();
        var amtEl = $('txAmount'); if (amtEl) setTimeout(function () { try { amtEl.focus(); } catch (er) {} }, 20);
      })();
      break;
    default: break;
  }
}

/* ===================== 제출 (폼) ===================== */
function onSubmit(e) {
  if (e.target && e.target.id === 'lockForm') {
    e.preventDefault();
    tryLock();
    return;
  }
  var f = e.target && e.target.closest ? e.target.closest('form[data-form]') : null;
  if (!f) return;
  e.preventDefault();
  var kind = f.getAttribute('data-form');

  if (kind === 'tx') {
    var id = f.getAttribute('data-id');
    var type = fv('txType');
    var date = fv('txDate');
    var category = fv('txCat');
    var amount = parseAmount(fv('txAmount'));
    var name = fv('txName').trim();
    var method = fv('txMethod') || 'Cash';
    var checkNo = fv('txCheckNo').trim();
    var memo = fv('txMemo').trim();
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !category || isNaN(amount) || amount <= 0) {
      toast(t('tx.required')); return;
    }
    var catT = catTypeOf(category);
    var rcpt = catT === 'expense' && ui.receiptDraft
      ? { receipt: ui.receiptDraft, receiptName: ui.receiptName || '', receiptType: ui.receiptType || 'image' }
      : { receipt: '', receiptName: '', receiptType: '' };
    var newVals = { date: date, type: catT, category: category, amount: amount, name: name, method: method, checkNo: checkNo, memo: memo, receipt: rcpt.receipt, receiptName: rcpt.receiptName, receiptType: rcpt.receiptType };
    if (id) {
      var old = findTx(id);
      if (!old) { closeModal(); return; }
      var by = fv('txBy').trim();
      var reason = fv('txReason').trim();
      var disp = {
        date: function (v) { return fmtDate(v); }, category: function (v) { return catLabel(v); },
        amount: function (v) { return money(v); }, method: function (v) { return pmLabel(v); },
        type: function (v) { return v === 'income' ? t('fin.income') : t('fin.expense'); },
        receipt: function (v) { return v ? t('rc.present') : t('rc.absent'); }
      };
      var changes = [];
      ['date', 'type', 'category', 'amount', 'name', 'method', 'checkNo', 'memo', 'receipt'].forEach(function (k) {
        var a = old[k], b = newVals[k];
        var same = (k === 'amount') ? (Math.abs(Number(a) - Number(b)) < 0.005) : (String(a == null ? '' : a) === String(b == null ? '' : b));
        if (!same) changes.push({ f: k, a: disp[k] ? disp[k](a) : String(a == null ? '' : a), b: disp[k] ? disp[k](b) : String(b == null ? '' : b) });
      });
      if (!changes.length) { resetReceiptDraft(); closeModal(); return; }
      if (!by || !reason) { toast(t('audit.required')); return; }
      var snap = {};
      Object.keys(newVals).forEach(function (k) { snap[k] = old[k]; });
      state.audit.push({ id: uid('au_'), at: new Date().toISOString(), action: 'edit', txId: id, summary: txSummary(old), by: by, reason: reason, changes: changes });
      try { localStorage.setItem('joseph_last_modifier', by); } catch (er) {}
      Object.keys(newVals).forEach(function (k) { old[k] = newVals[k]; });
      old.updatedAt = new Date().toISOString();
      if (!saveState()) {
        Object.keys(snap).forEach(function (k) { old[k] = snap[k]; });
        state.audit.pop();
        toast(t('rc.saveFailed'));
        return;
      }
      resetReceiptDraft(); closeModal(); toast(t('audit.updated'));
    } else {
      var rec = {
        id: uid('tx_'), date: date, type: catT, category: category, amount: amount, name: name,
        method: method, checkNo: checkNo, memo: memo, reconciled: false,
        receipt: rcpt.receipt, receiptName: rcpt.receiptName, receiptType: rcpt.receiptType,
        createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
      };
      state.transactions.push(rec);
      if (!saveState()) { state.transactions.pop(); toast(t('rc.saveFailed')); return; }
      resetReceiptDraft(); closeModal(); toast(t('tx.saved'));
    }
    return;
  }

  if (kind === 'batch') {
    var bDate = fv('btDate');
    if (!bDate || !/^\d{4}-\d{2}-\d{2}$/.test(bDate)) { toast(t('batch.required')); return; }
    var bName = fv('btName').trim();
    var bMethod = fv('btMethod') || 'Cash';
    var bCheckNo = fv('btCheckNo').trim();
    var bMemo = fv('btMemo').trim();
    var bInputs = f.querySelectorAll('[data-batch-amt]');
    var amounts = {}, bad = false;
    for (var bi = 0; bi < bInputs.length; bi++) {
      var binp = bInputs[bi];
      var braw = String(binp.value || '').trim();
      if (!braw) continue;
      var bamt = parseAmount(braw);
      if (isNaN(bamt) || bamt < 0) { bad = true; break; }
      if (bamt <= 0) continue;
      var bcat = binp.getAttribute('data-batch-amt');
      if (bcat === 'other') bcat = fv('btCatOther') || 'other_in';
      if (INCOME_CATS.indexOf(bcat) < 0) bcat = 'other_in';
      amounts[bcat] = Math.round(((amounts[bcat] || 0) + bamt) * 100) / 100;
    }
    if (bad) { toast(t('batch.badAmount')); return; }
    var bCats = Object.keys(amounts);
    if (!bCats.length) { toast(t('batch.required')); return; }
    var batchId = uid('bt_');
    var bNow = new Date().toISOString();
    var bItems = [];
    bCats.forEach(function (c) {
      var brec = {
        id: uid('tx_'), date: bDate, type: 'income', category: c, amount: amounts[c], name: bName,
        method: bMethod, checkNo: bCheckNo, memo: bMemo, reconciled: false, batchId: batchId,
        receipt: '', receiptName: '', receiptType: '', createdAt: bNow, updatedAt: bNow
      };
      state.transactions.push(brec);
      bItems.push({ category: c, amount: amounts[c], txId: brec.id });
    });
    var bTotal = Math.round(bItems.reduce(function (a, it) { return a + it.amount; }, 0) * 100) / 100;
    state.audit.push({
      id: uid('au_'), at: bNow, action: 'batch', batchId: batchId,
      txIds: bItems.map(function (it) { return it.txId; }),
      summary: (bName ? bName + ' · ' : '') + t('batch.count', { n: bItems.length }) + ' · ' + money(bTotal) + ' · ' + bDate,
      by: bName || t('batch.auditBy'), reason: t('batch.auditReason', { id: batchId }), changes: [], items: bItems
    });
    if (!saveState()) {
      state.transactions = state.transactions.filter(function (x) { return x.batchId !== batchId; });
      state.audit.pop();
      toast(t('rc.saveFailed'));
      return;
    }
    closeModal(); toast(t('batch.saved', { n: bItems.length }));
    return;
  }

  if (kind === 'reason') {
    var rid = f.getAttribute('data-id');
    var rtx = findTx(rid);
    if (!rtx) { closeModal(); return; }
    var rby = fv('rsBy').trim();
    var rreason = fv('rsReason').trim();
    if (!rby || !rreason) { toast(t('audit.required')); return; }
    state.audit.push({ id: uid('au_'), at: new Date().toISOString(), action: 'delete', txId: rid, summary: txSummary(rtx), by: rby, reason: rreason, changes: [] });
    try { localStorage.setItem('joseph_last_modifier', rby); } catch (er) {}
    state.transactions = (state.transactions || []).filter(function (x) { return x.id !== rid; });
    saveState(); closeModal(); toast(t('audit.deleted'));
    return;
  }

  if (kind === 'member') {
    var mid = f.getAttribute('data-id');
    var mname = fv('mmName').trim();
    if (!mname) { toast(L('이름을 입력해 주세요.', 'Please enter a name.')); return; }
    var mbdayRaw = fv('mmBirthday').trim();
    var mbday = '';
    if (mbdayRaw) {
      mbday = parseDateStr(mbdayRaw);
      if (!mbday) { toast(t('bday.badDate')); return; }
    }
    var mbcal = fv('mmBirthCal') === 'lunar' ? 'lunar' : 'solar';
    var mrec = {
      name: mname, nameEn: fv('mmNameEn').trim(), family: fv('mmFamily').trim(), position: fv('mmPosition') || 'member',
      community: fv('mmCommunity').trim(), phone: fv('mmPhone').trim(), birthday: mbday, birthCal: mbcal,
      email: fv('mmEmail').trim(), address: fv('mmAddress').trim(), memo: fv('mmMemo').trim()
    };
    if (mid) {
      var mm = findMember(mid);
      if (mm) Object.keys(mrec).forEach(function (k) { mm[k] = mrec[k]; });
    } else {
      mrec.id = uid('m_');
      state.members.push(mrec);
    }
    saveState(); closeModal(); toast(t('mem.saved'));
    return;
  }

  if (kind === 'visit') {
    var vid = f.getAttribute('data-id');
    var vdate = fv('vDate'), vmember = fv('vMember').trim();
    if (!vdate || !vmember) { toast(L('날짜와 교인을 입력해 주세요.', 'Please enter date and member.')); return; }
    var vrec = {
      date: vdate, member: vmember, vtype: fv('vType') || 'visit', content: fv('vContent').trim(),
      prayer: fv('vPrayer').trim(), isPrivate: !!($('vPrivate') && $('vPrivate').checked), author: fv('vAuthor').trim()
    };
    if (vid) {
      var vv = findVisit(vid);
      if (vv) Object.keys(vrec).forEach(function (k) { vv[k] = vrec[k]; });
    } else {
      vrec.id = uid('v_');
      state.visitations.push(vrec);
    }
    saveState(); closeModal(); toast(t('mem.saved'));
    return;
  }

  if (kind === 'item') {
    var iid = f.getAttribute('data-id');
    var iname = fv('iName').trim();
    if (!iname) { toast(L('물품명을 입력해 주세요.', 'Please enter an item name.')); return; }
    var vRaw = fv('iValue').trim();
    var ival = vRaw === '' ? '' : parseAmount(vRaw);
    if (vRaw !== '' && (isNaN(ival) || ival < 0)) { toast(L('금액이 올바르지 않습니다.', 'Invalid value.')); return; }
    var irec = {
      name: iname, category: fv('iCat') || 'other', location: fv('iLoc').trim(), serial: fv('iSerial').trim(),
      purchaseDate: fv('iPDate'), value: ival, notes: fv('iNotes').trim(), photo: ui.photoDraft || ''
    };
    if (iid) {
      var it = findItem(iid);
      if (it) Object.keys(irec).forEach(function (k) { it[k] = irec[k]; });
    } else {
      irec.id = nextItemId();
      irec.createdAt = new Date().toISOString();
      state.items.push(irec);
    }
    ui.photoDraft = null;
    saveState(); closeModal(); toast(t('tx.saved'));
    return;
  }

  if (kind === 'loan') {
    var itemId = fv('lItem'), borrower = fv('lBorrower').trim(), loanDate = fv('lLoanDate');
    if (!itemId || !borrower || !loanDate) { toast(t('inv.borrowerReq')); return; }
    state.loans.push({ id: uid('l_'), itemId: itemId, borrower: borrower, loanDate: loanDate, dueDate: fv('lDueDate'), returnDate: '', note: fv('lNote').trim() });
    saveState();
    var reopen = null;
    if (ui.modal && ui.modal.reopenItem) reopen = ui.modal.reopenItem;
    ui.modal = null;
    if (reopen) { ui.modal = { type: 'itemdetail', id: reopen }; render(); renderModal(); }
    else { render(); renderModal(); }
    toast(t('tx.saved'));
    return;
  }

  if (kind === 'maint') {
    var mItem = fv('mItem'), mContent = fv('mContent').trim();
    if (!mItem || !mContent) { toast(t('inv.maintReq')); return; }
    var cRaw = fv('mCost').trim();
    var mCost = cRaw === '' ? 0 : parseAmount(cRaw);
    if (isNaN(mCost) || mCost < 0) mCost = 0;
    state.maintenance.push({ id: uid('mt_'), itemId: mItem, date: fv('mDate') || todayStr(), content: mContent, cost: mCost, vendor: fv('mVendor').trim() });
    saveState();
    var reopenM = (ui.modal && ui.modal.reopenItem) || null;
    ui.modal = null;
    if (reopenM) ui.modal = { type: 'itemdetail', id: reopenM };
    render(); renderModal();
    toast(t('tx.saved'));
    return;
  }

  if (kind === 'settings') {
    ['churchKo', 'churchEn', 'address', 'ein', 'signer', 'signerTitle'].forEach(function (k) {
      var el = f.querySelector('[data-setting="' + k + '"]');
      if (el) state.settings[k] = el.value.trim();
    });
    saveState(); closeModal(); toast(t('set.saved'));
    return;
  }
}

/* ===================== 파일 읽기 ===================== */
function readFileText(file, cb) {
  try {
    var fr = new FileReader();
    fr.onload = function () { cb(String(fr.result || '')); };
    fr.onerror = function () { cb(''); };
    fr.readAsText(file, 'utf-8');
  } catch (e) { cb(''); }
}
function showImport(result) {
  ui.modal = { type: 'import', result: result };
  render();
  renderModal();
  if (result.errors && result.errors.length) toast(t('toast.importedErr', { n: result.added, m: result.errors.length }));
  else toast(t('toast.imported', { n: result.added }));
}

/* --- 재정 CSV --- */
function importFinanceCsv(file) {
  if (!file) return;
  readFileText(file, function (text) {
    var result = { kind: 'fin', added: 0, errors: [] };
    var rows = parseCSV(text);
    if (!rows.length) { result.errors.push({ row: 0, msg: t('csv.empty') }); showImport(result); return; }
    var hm = headerMap(rows[0]);
    var ci = {
      date: findCol(hm, ['date', '날짜', '일자', '거래일']),
      type: findCol(hm, ['type', '구분', '종류']),
      category: findCol(hm, ['category', '항목', '분류']),
      amount: findCol(hm, ['amount', '금액']),
      name: findCol(hm, ['name', '이름', '헌금자', '수취처', '이름수취처']),
      method: findCol(hm, ['method', '결제수단', '수단']),
      checkNo: findCol(hm, ['checkno', '수표번호', '수표']),
      memo: findCol(hm, ['memo', '메모', '비고'])
    };
    if (ci.date < 0 || ci.type < 0 || ci.category < 0 || ci.amount < 0) {
      result.errors.push({ row: 1, msg: t('csv.noHeader') });
      showImport(result); return;
    }
    var added = [];
    for (var i = 1; i < rows.length; i++) {
      var r = rows[i], sheetRow = i + 1;
      var get = function (idx) { return idx >= 0 && r[idx] != null ? String(r[idx]).trim() : ''; };
      var date = parseDateStr(get(ci.date));
      if (!date) { result.errors.push({ row: sheetRow, msg: L('날짜 형식이 올바르지 않습니다: ', 'Invalid date: ') + "'" + get(ci.date) + "'" }); continue; }
      var cat = matchCategory(get(ci.category));
      if (!cat) { result.errors.push({ row: sheetRow, msg: L('알 수 없는 항목: ', 'Unknown category: ') + "'" + get(ci.category) + "'" }); continue; }
      var catT = catTypeOf(cat);
      var typeRaw = get(ci.type);
      if (typeRaw) {
        var tm = matchAlias(TYPE_ALIAS, typeRaw, '');
        if (!tm) { result.errors.push({ row: sheetRow, msg: L('구분은 수입/지출만 가능합니다: ', 'Type must be income/expense: ') + "'" + typeRaw + "'" }); continue; }
        if (tm !== catT) { result.errors.push({ row: sheetRow, msg: L('구분과 항목이 맞지 않습니다: ', 'Type does not match category: ') + "'" + get(ci.category) + "'" }); continue; }
      }
      var amt = parseAmount(get(ci.amount));
      if (isNaN(amt) || amt <= 0) { result.errors.push({ row: sheetRow, msg: L('금액이 올바르지 않습니다: ', 'Invalid amount: ') + "'" + get(ci.amount) + "'" }); continue; }
      var method = 'Cash', methodRaw = get(ci.method);
      if (methodRaw) {
        var mm = matchMethod(methodRaw);
        if (!mm) { result.errors.push({ row: sheetRow, msg: L('결제수단은 Cash/Check/Zelle/Card: ', 'Method must be Cash/Check/Zelle/Card: ') + "'" + methodRaw + "'" }); continue; }
        method = mm;
      }
      added.push({
        id: uid('tx_'), date: date, type: catT, category: cat, amount: amt, name: get(ci.name),
        method: method, checkNo: get(ci.checkNo), memo: get(ci.memo), reconciled: false,
        createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
      });
    }
    added.forEach(function (x) { state.transactions.push(x); });
    result.added = added.length;
    if (result.added) saveState();
    showImport(result);
  });
}

/* --- 교인 CSV --- */
function importMembersCsv(file) {
  if (!file) return;
  readFileText(file, function (text) {
    var result = { kind: 'mem', added: 0, errors: [] };
    var rows = parseCSV(text);
    if (!rows.length) { result.errors.push({ row: 0, msg: t('csv.empty') }); showImport(result); return; }
    var hm = headerMap(rows[0]);
    var ci = {
      name: findCol(hm, ['name', '이름', '성명']),
      nameEn: findCol(hm, ['nameen', '영문명', '영어이름']),
      family: findCol(hm, ['family', '가족', '가정']),
      position: findCol(hm, ['position', '직분']),
      community: findCol(hm, ['community', '목장', '공동체', '목장공동체']),
      phone: findCol(hm, ['phone', '연락처', '전화', '전화번호']),
      birthday: findCol(hm, ['birthday', '생년월일']),
      email: findCol(hm, ['email', '이메일', '메일']),
      address: findCol(hm, ['address', '주소']),
      memo: findCol(hm, ['memo', '메모', '비고'])
    };
    if (ci.name < 0) { result.errors.push({ row: 1, msg: t('csv.noHeader') }); showImport(result); return; }
    var added = [];
    for (var i = 1; i < rows.length; i++) {
      var r = rows[i], sheetRow = i + 1;
      var get = function (idx) { return idx >= 0 && r[idx] != null ? String(r[idx]).trim() : ''; };
      var name = get(ci.name);
      if (!name) { result.errors.push({ row: sheetRow, msg: L('이름이 비어 있습니다.', 'Name is required.') }); continue; }
      var posRaw = get(ci.position);
      var pos = matchPosition(posRaw);
      if (!pos) { result.errors.push({ row: sheetRow, msg: L('알 수 없는 직분: ', 'Unknown position: ') + "'" + posRaw + "'" }); continue; }
      added.push({
        id: uid('m_'), name: name, nameEn: get(ci.nameEn), family: get(ci.family), position: pos,
        community: get(ci.community), phone: get(ci.phone), birthday: get(ci.birthday), birthCal: 'solar',
        email: get(ci.email), address: get(ci.address), memo: get(ci.memo)
      });
    }
    added.forEach(function (x) { state.members.push(x); });
    result.added = added.length;
    if (result.added) saveState();
    showImport(result);
  });
}

/* --- 물품 CSV --- */
function importItemsCsv(file) {
  if (!file) return;
  readFileText(file, function (text) {
    var result = { kind: 'inv', added: 0, errors: [] };
    var rows = parseCSV(text);
    if (!rows.length) { result.errors.push({ row: 0, msg: t('csv.empty') }); showImport(result); return; }
    var hm = headerMap(rows[0]);
    var ci = {
      name: findCol(hm, ['name', '물품명', '이름', '품명']),
      category: findCol(hm, ['category', '분류', '항목']),
      location: findCol(hm, ['location', '보관위치', '위치', '장소']),
      serial: findCol(hm, ['serial', '일련번호']),
      purchaseDate: findCol(hm, ['purchasedate', '구입일', '구입날짜']),
      value: findCol(hm, ['value', '금액', '구입가']),
      notes: findCol(hm, ['notes', '메모', '비고'])
    };
    if (ci.name < 0) { result.errors.push({ row: 1, msg: t('csv.noHeader') }); showImport(result); return; }
    for (var i = 1; i < rows.length; i++) {
      var r = rows[i], sheetRow = i + 1;
      var get = function (idx) { return idx >= 0 && r[idx] != null ? String(r[idx]).trim() : ''; };
      var name = get(ci.name);
      if (!name) { result.errors.push({ row: sheetRow, msg: L('물품명이 비어 있습니다.', 'Item name is required.') }); continue; }
      var catRaw = get(ci.category);
      var cat = matchInvCat(catRaw);
      if (!cat) { result.errors.push({ row: sheetRow, msg: L('알 수 없는 분류: ', 'Unknown category: ') + "'" + catRaw + "'" }); continue; }
      var pdRaw = get(ci.purchaseDate), pd = '';
      if (pdRaw) { pd = parseDateStr(pdRaw); if (!pd) { result.errors.push({ row: sheetRow, msg: L('구입일 형식이 올바르지 않습니다: ', 'Invalid purchase date: ') + "'" + pdRaw + "'" }); continue; } }
      var vRaw = get(ci.value), value = '';
      if (vRaw) { value = parseAmount(vRaw); if (isNaN(value) || value < 0) { result.errors.push({ row: sheetRow, msg: L('금액이 올바르지 않습니다: ', 'Invalid value: ') + "'" + vRaw + "'" }); continue; } }
      state.items.push({
        id: nextItemId(), name: name, category: cat, location: get(ci.location), serial: get(ci.serial),
        purchaseDate: pd, value: value, notes: get(ci.notes), photo: '', createdAt: new Date().toISOString()
      });
      result.added++;
    }
    if (result.added) saveState();
    showImport(result);
  });
}

/* --- 은행 명세 CSV --- */
function importBankCsv(file) {
  if (!file) return;
  readFileText(file, function (text) {
    var rows = parseCSV(text);
    if (!rows.length) { toast(t('csv.empty')); return; }
    var hm = headerMap(rows[0]);
    var ci = {
      date: findCol(hm, ['date', '날짜', '거래일']),
      desc: findCol(hm, ['description', 'desc', 'memo', '적요', '내용', '거래내용']),
      amount: findCol(hm, ['amount', '금액']),
      debit: findCol(hm, ['debit', '출금', '인출']),
      credit: findCol(hm, ['credit', '입금', '예금'])
    };
    if (ci.date < 0 || (ci.amount < 0 && ci.debit < 0 && ci.credit < 0)) { toast(t('csv.noHeader')); return; }
    var lines = [];
    for (var i = 1; i < rows.length; i++) {
      var r = rows[i];
      var get = function (idx) { return idx >= 0 && r[idx] != null ? String(r[idx]).trim() : ''; };
      var date = parseDateStr(get(ci.date));
      if (!date) continue;
      var amt;
      if (ci.amount >= 0) amt = parseAmount(get(ci.amount));
      else {
        var cr = parseAmount(get(ci.credit)); var db = parseAmount(get(ci.debit));
        amt = (isNaN(cr) ? 0 : cr) - (isNaN(db) ? 0 : db);
      }
      if (isNaN(amt)) continue;
      lines.push({ date: date, description: get(ci.desc), amount: Math.round(amt * 100) / 100 });
    }
    if (!lines.length) { toast(t('csv.empty')); return; }
    if (!state.bank) state.bank = { statementBalance: null, imported: [], fileName: '', importedAt: '' };
    state.bank.imported = lines;
    state.bank.fileName = file.name || 'bank.csv';
    state.bank.importedAt = new Date().toISOString();
    if (state.bank.statementBalance == null) {
      state.bank.statementBalance = Math.round(lines.reduce(function (a, l) { return a + l.amount; }, 0) * 100) / 100;
    }
    saveState(); render();
    toast(t('toast.imported', { n: lines.length }));
  });
}

/* --- 사진 (Canvas 리사이즈) --- */
function processPhoto(file) {
  if (!file) return;
  try {
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        try {
          var MAX = 720;
          var w = img.naturalWidth || img.width || 720, h = img.naturalHeight || img.height || 540;
          var sc = Math.min(1, MAX / Math.max(w, h));
          var cw = Math.max(1, Math.round(w * sc)), ch = Math.max(1, Math.round(h * sc));
          var cv = document.createElement('canvas');
          cv.width = cw; cv.height = ch;
          var ctx = cv.getContext('2d');
          ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, cw, ch);
          ctx.drawImage(img, 0, 0, cw, ch);
          ui.photoDraft = cv.toDataURL('image/jpeg', 0.72);
          var pv = $('iPhotoPreview');
          if (pv) pv.innerHTML = '<img src="' + ui.photoDraft + '" alt="" style="width:100%;height:100%;object-fit:cover">';
          var rb = $('btnPhotoRemove');
          if (rb) rb.hidden = false;
        } catch (err) { toast(t('toast.photoFail')); }
      };
      img.onerror = function () { toast(t('toast.photoFail')); };
      img.src = String(fr.result || '');
    };
    fr.onerror = function () { toast(t('toast.photoFail')); };
    fr.readAsDataURL(file);
  } catch (e) { toast(t('toast.photoFail')); }
}

/* --- 영수증 (사진 Canvas 리사이즈 900px JPEG 0.78 / 작은 PDF만 base64) --- */
var RECEIPT_PDF_MAX = 350 * 1024;
function processReceiptFile(file) {
  if (!file) return;
  var name = file.name || '';
  var isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(name);
  var isImg = /^image\//.test(file.type || '') || /\.(jpe?g|png|gif|webp|bmp|heic|heif)$/i.test(name);
  if (isPdf) {
    if (file.size > RECEIPT_PDF_MAX) { toast(t('rc.pdfTooBig', { kb: Math.round(file.size / 1024) })); return; }
    try {
      var frp = new FileReader();
      frp.onload = function () {
        ui.receiptDraft = String(frp.result || '');
        ui.receiptName = name || 'receipt.pdf';
        ui.receiptType = 'pdf';
        paintReceiptPreview();
        toast(t('rc.attached'));
      };
      frp.onerror = function () { toast(t('rc.fail')); };
      frp.readAsDataURL(file);
    } catch (e) { toast(t('rc.fail')); }
    return;
  }
  if (!isImg) { toast(t('rc.badType')); return; }
  try {
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        try {
          var MAX = 900;
          var w = img.naturalWidth || img.width || 900, h = img.naturalHeight || img.height || 600;
          var sc = Math.min(1, MAX / Math.max(w, h));
          var cw = Math.max(1, Math.round(w * sc)), ch = Math.max(1, Math.round(h * sc));
          var cv = document.createElement('canvas');
          cv.width = cw; cv.height = ch;
          var ctx = cv.getContext('2d');
          ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, cw, ch);
          ctx.drawImage(img, 0, 0, cw, ch);
          ui.receiptDraft = cv.toDataURL('image/jpeg', 0.78);
          ui.receiptName = name || 'receipt.jpg';
          ui.receiptType = 'image';
          paintReceiptPreview();
          toast(t('rc.attached'));
        } catch (err) { toast(t('rc.fail')); }
      };
      img.onerror = function () { toast(t('rc.fail')); };
      img.src = String(fr.result || '');
    };
    fr.onerror = function () { toast(t('rc.fail')); };
    fr.readAsDataURL(file);
  } catch (e) { toast(t('rc.fail')); }
}

/* ===================== 백업 · 복원 · 샘플 ===================== */
function downloadBackup() {
  var payload = { app: APP_ID, version: 1, exportedAt: new Date().toISOString(), data: state };
  var now = new Date();
  var name = 'joseph-backup-' + todayStr().replace(/-/g, '') + '-' + pad2(now.getHours()) + pad2(now.getMinutes()) + '.json';
  downloadFile(name, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
  toast(t('set.backupDone'));
}
function restoreBackup(file) {
  if (!file) return;
  readFileText(file, function (text) {
    try {
      var obj = JSON.parse(text);
      var data = obj && obj.data ? obj.data : obj;
      if (!data || !Array.isArray(data.transactions) || !Array.isArray(data.members) || !Array.isArray(data.items)) {
        toast(t('set.badFile')); return;
      }
      if (!window.confirm(t('set.confirmRestore'))) return;
      state = normalizeState(data);
      saveState(); ui.modal = null; renderAll(); toast(t('set.restored'));
    } catch (e) { toast(t('set.badFile')); }
  });
}
function clearSample() {
  state = emptyState(false);
  saveState(); ui.modal = null; renderAll();
  toast(t('set.sampleCleared'));
}
function downloadReportCsv() {
  if (ui.repMode === 'annual') {
    var ar = annualReport(ui.repYear);
    var rows = [ui.lang === 'en' ? ['Month', 'Income', 'Expenses', 'Balance'] : ['월', '수입', '지출', '잔액']];
    ar.months.forEach(function (r) { rows.push([r.m, r.inc.toFixed(2), r.exp.toFixed(2), r.bal.toFixed(2)]); });
    rows.push([t('rep.total'), ar.inc.toFixed(2), ar.exp.toFixed(2), ar.net.toFixed(2)]);
    downloadCsv('joseph_report_' + ui.repYear + '.csv', rows);
  } else {
    var mr = monthlyReport(ui.repMonth);
    var rows2 = [ui.lang === 'en' ? ['Category', 'Type', 'Count', 'Amount'] : ['항목', '구분', '건수', '금액']];
    mr.incCats.forEach(function (r) { rows2.push([catLabel(r.cat), t('fin.income'), r.count, r.amount.toFixed(2)]); });
    mr.expCats.forEach(function (r) { rows2.push([catLabel(r.cat), t('fin.expense'), r.count, r.amount.toFixed(2)]); });
    rows2.push([t('rep.totalIncome'), t('fin.income'), '', mr.inc.toFixed(2)]);
    rows2.push([t('rep.totalExpense'), t('fin.expense'), '', mr.exp.toFixed(2)]);
    rows2.push([t('rep.closing'), '', '', mr.net.toFixed(2)]);
    downloadCsv('joseph_report_' + ui.repMonth + '.csv', rows2);
  }
}

/* ===================== 초기화 ===================== */
function bind() {
  document.addEventListener('click', onClick);
  document.addEventListener('input', onInput);
  document.addEventListener('change', onChange);
  document.addEventListener('submit', onSubmit);
  window.addEventListener('hashchange', function () {
    if (ui.unlocked) handleHash();
  });
  window.addEventListener('hm:visit-stats', function (e) { paintVisit(e && e.detail); });
}
function init() {
  document.documentElement.setAttribute('data-fs', ui.fs);
  var sess = getSession();
  if (sess) {
    ui.demo = sess.mode === 'demo';
    ui.role = sess.role;
    state = loadStateFrom(storageKey());
    if (!state) { state = sampleData(); state.isSample = true; saveState(); }
    ui.unlocked = true;
    ui.attDate = recentSunday();
    ui.check.sign = (state.settings && state.settings.signer) || '';
  }
  bind();
  renderAll();
  if (ui.unlocked) {
    handleHash();
  } else {
    var lc = $('lockCode');
    if (lc) setTimeout(function () { try { lc.focus(); } catch (e) {} }, 200);
  }
  setTimeout(function () {
    if (window.__hmAppVisitStats) paintVisit(window.__hmAppVisitStats);
  }, 1500);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
