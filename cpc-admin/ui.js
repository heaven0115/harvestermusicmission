/* ui.js — 편집 폼 위젯 */
window.UI = (function () {
  const esc = window.CPC.esc;
  const g = window.CPC.get;

  function val(path) {
    const v = g(path);
    return v == null ? '' : v;
  }
  function f(label, path, opts) {
    opts = opts || {};
    const v = val(path);
    return `<label class="field"><span class="field-label">${esc(label)}</span>
      <input type="${opts.type || 'text'}" data-path="${path}" value="${esc(v)}"
        placeholder="${esc(opts.ph || '')}" ${opts.live === false ? 'data-live="off"' : ''} ${opts.list ? 'list="' + opts.list + '"' : ''}>
    </label>`;
  }
  function ta(label, path, opts) {
    opts = opts || {};
    return `<label class="field"><span class="field-label">${esc(label)}${opts.hint ? ' · ' + esc(opts.hint) : ''}</span>
      <textarea data-path="${path}" rows="${opts.rows || 3}" placeholder="${esc(opts.ph || '')}"
        spellcheck="false" ${opts.array ? 'data-array="1"' : ''} ${opts.mono ? 'style="font-family:ui-monospace,Menlo,monospace;font-size:13px"' : ''}>${esc(Array.isArray(val(path)) ? val(path).join('\n') : val(path))}</textarea>
    </label>`;
  }
  function sel(label, path, pairs, opts) {
    opts = opts || {};
    const v = String(val(path));
    return `<label class="field"><span class="field-label">${esc(label)}</span>
      <select data-path="${path}" ${opts.rerender ? 'data-rerender="1"' : ''}>
        ${pairs.map(p => {
          const value = Array.isArray(p) ? p[0] : p;
          const text = Array.isArray(p) ? p[1] : p;
          return `<option value="${esc(value)}" ${String(value) === v ? 'selected' : ''}>${esc(text)}</option>`;
        }).join('')}
      </select></label>`;
  }
  function chk(label, path, opts) {
    opts = opts || {};
    return `<label class="check"><input type="checkbox" data-path="${path}" ${val(path) ? 'checked' : ''} ${opts.rerender ? 'data-rerender="1"' : ''}><span>${esc(label)}</span></label>`;
  }
  function grid(n, inner) {
    return `<div class="grid${n}">${inner}</div>`;
  }
  function section(title, inner, opts) {
    opts = opts || {};
    return `<div class="section" ${opts.id ? 'id="' + opts.id + '"' : ''}>
      <div class="section-head"><h3>${esc(title)}</h3>${opts.aside ? '<span class="muted">' + opts.aside + '</span>' : ''}</div>
      ${opts.note ? '<div class="note" style="margin-bottom:9px">' + opts.note + '</div>' : ''}
      ${inner}</div>`;
  }
  function itemHead(index, listPath, item, opts) {
    opts = opts || {};
    const json = esc(JSON.stringify(item || {}));
    return `<div class="item-head">
      <span class="item-no">${index + 1}</span>
      <span class="grow">${opts.label ? esc(opts.label) : ''}</span>
      <span class="item-actions">
        <button type="button" data-act="up" data-list="${listPath}" data-index="${index}" title="위로">↑</button>
        <button type="button" data-act="down" data-list="${listPath}" data-index="${index}" title="아래로">↓</button>
        <button type="button" data-act="copy" data-list="${listPath}" data-index="${index}" title="복사">⧉</button>
        <button type="button" class="del" data-act="del" data-list="${listPath}" data-index="${index}" title="삭제">✕</button>
      </span>
    </div>`;
  }
  function addBtn(listPath, item, label) {
    return `<button type="button" class="btn block" data-act="add" data-list="${listPath}" data-item="${esc(JSON.stringify(item || {}))}">＋ ${esc(label || '항목 추가')}</button>`;
  }
  function rep(listPath, arr, renderRow, opts) {
    opts = opts || {};
    const items = (Array.isArray(arr) ? arr : []).map((it, i) =>
      `<div class="item">${itemHead(i, listPath, it, { label: opts.label ? opts.label(it, i) : '' })}${renderRow(it, i)}</div>`
    ).join('');
    return `<div class="items">${items}</div><div style="margin-top:8px">${addBtn(listPath, opts.fresh, opts.addLabel)}</div>`;
  }

  /* 목록형 표 (장례 1주기 등) */
  function chip(text, kind) { return `<span class="chip ${kind || ''}">${esc(text)}</span>`; }

  return { f, ta, sel, chk, grid, section, itemHead, addBtn, rep, chip, val };
})();
