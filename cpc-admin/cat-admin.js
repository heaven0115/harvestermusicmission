/* cat-admin.js — 📅 연말·연간 행정
   행사계획표 · 위원회 조정 · 제직 확인 · 교사 임명 · 찬양대 임명
   실제 교인 명단은 코드에 넣지 않습니다. 빈 양식으로 시작해 앱에서 채웁니다. */
(function () {
  const { esc, get, set, uid, clone, lines } = window.CPC;
  const UI = window.UI;
  const MONTHS = ['1월', '2월', '3월', '4월', '5월', '6월', '7월', '8월', '9월', '10월', '11월', '12월'];
  const YEAR = () => String(get('admin.year') || '2026');

  /* ── 공통 ─────────────────────────────────── */
  function inp(path, value, opts) {
    opts = opts || {};
    return `<input type="text" class="${opts.cls || 'ct-in'}" data-path="${path}" value="${esc(value)}"
      placeholder="${esc(opts.ph || '')}"${opts.rr ? ' data-rerender="1"' : ''}${opts.live === false ? ' data-live="off"' : ''}>`;
  }
  function ta(path, value, opts) {
    opts = opts || {};
    return `<textarea class="ct-in ${opts.cls || ''}" data-path="${path}" rows="${opts.rows || 1}"
      placeholder="${esc(opts.ph || '')}">${esc(value)}</textarea>`;
  }
  /* 연도 입력칸 + 1년 이동 단추(▼ 1년 전 / ▲ 1년 후) */
  function yearRow(path, value, opts) {
    opts = opts || {};
    return `<div class="yr-row">
      <button type="button" class="yr-btn" data-act="yearStep" data-ypath="${path}" data-d="-1" title="1년 전" aria-label="1년 전">▼</button>
      <input type="text" class="ct-in yr-in" data-path="${path}" value="${esc(value)}" placeholder="2026" inputmode="numeric"${opts.rr ? ' data-rerender="1"' : ''}>
      <button type="button" class="yr-btn" data-act="yearStep" data-ypath="${path}" data-d="1" title="1년 후" aria-label="1년 후">▲</button>
    </div>`;
  }
  function xbtn(act, attrs, title) {
    return `<button type="button" class="ct-x" data-act="${act}" ${attrs || ''} title="${esc(title || '삭제')}" aria-label="${esc(title || '삭제')}">✕</button>`;
  }
  function mvbtns(prefix, attrs) {
    return `<span class="ct-mv">
      <button type="button" data-act="${prefix}Up" ${attrs} title="위로">↑</button>
      <button type="button" data-act="${prefix}Down" ${attrs} title="아래로">↓</button>
    </span>`;
  }
  /* 행정 연도(admin.year)를 바꾸면 위원회·교사 제목의 4자리 연도를 같이 바꿔 적는다.
     카드 전체를 다시 쓰지 않고 원본 줄의 첫 줄(제목)만 고치므로, 사용자가 쓴 팀·이름 줄의
     모양(쉼표·띄어쓰기)이 바뀌지 않는다. 행사계획표처럼 카드를 아직 안 만든 탭에서도 반영된다. */
  function applyYear(v) {
    const c = get('admin.committees');
    if (Array.isArray(c) && c.length && /20\d\d/.test(String(c[0]))) {
      c[0] = String(c[0]).replace(/20\d\d/, v);
    }
    const t = get('admin.teachers');
    if (Array.isArray(t) && t.length && /20\d\d/.test(String(t[0]))) {
      t[0] = String(t[0]).replace(/20\d\d/, v);
    }
    const T = get('admin.ctree');
    if (T && typeof T === 'object' && typeof T.title === 'string') {
      T.title = T.title.replace(/20\d\d/, v);
      T.src = hashLines(Array.isArray(c) ? c : []);
    }
    const TT = get('admin.ttree');
    if (TT && typeof TT === 'object' && typeof TT.title === 'string') {
      TT.title = TT.title.replace(/20\d\d/, v);
      TT.src = hashLines(Array.isArray(t) ? t : []);
    }
  }

  /* ── 1. 행사계획표 (기존) ─────────────────── */
  function eventsFiltered() {
    const f = get('admin.filter') || {};
    let list = get('admin.events') || [];
    if (f.month && f.month !== 'all') list = list.filter(e => e.month === f.month);
    if (f.q && f.q.trim()) {
      const q = f.q.trim();
      list = list.filter(e => (String(e.event) + String(e.school) + String(e.date)).includes(q));
    }
    return list;
  }

  function editorEvent() {
    const f = get('admin.filter') || (set('admin.filter', { month: 'all', q: '' }), get('admin.filter'));
    const rows = eventsFiltered();
    const sel = get('admin.eventSel');
    const all = get('admin.events') || [];
    const idx = all.findIndex(e => e.id === sel);
    return `
    ${UI.section('행사계획표', `
      <label class="field" style="max-width:220px"><span class="field-label">연도 (행사계획표·위원회·교사 임명에 함께 쓰입니다)</span>${yearRow('admin.year', get('admin.year') || '2026')}</label>
      <div class="filter-row">
        <select data-path="admin.filter.month" data-rerender="1">
          <option value="all" ${f.month === 'all' ? 'selected' : ''}>전체 월</option>
          ${MONTHS.map(m => `<option value="${m}" ${f.month === m ? 'selected' : ''}>${m}</option>`).join('')}
        </select>
        <input type="text" data-path="admin.filter.q" data-rerender="1" value="${esc(f.q || '')}" placeholder="행사 검색">
      </div>
      <div class="hint">행을 누르면 아래에서 수정할 수 있습니다. 총 ${all.length}건.</div>
    `, { aside: rows.length + '건' })}
    ${idx >= 0 ? UI.section('선택한 행사 수정', `
      ${UI.grid(3, UI.f('월', `admin.events.${idx}.month`) + UI.f('날짜', `admin.events.${idx}.date`) + UI.f('교회학교', `admin.events.${idx}.school`))}
      ${UI.f('교회행사', `admin.events.${idx}.event`)}
      <div class="row"><button class="btn sm" data-set="admin.eventSel" data-value="">닫기</button></div>
    `) : ''}
    ${UI.section('목록', `
      <div style="overflow:auto">
      <table class="list-table">
        <thead><tr><th>월</th><th>날짜</th><th>교회행사</th><th>교회학교</th></tr></thead>
        <tbody>
        ${rows.map(e => {
          const i = all.findIndex(x => x.id === e.id);
          return `<tr data-set="admin.eventSel" data-value="${e.id}" class="${e.id === sel ? 'on' : ''}" style="cursor:pointer">
            <td>${esc(e.month)}</td><td style="white-space:nowrap">${esc(e.date)}</td>
            <td><b>${esc(e.event)}</b></td><td style="font-size:12px">${esc(e.school)}</td></tr>`;
        }).join('') || '<tr><td colspan="4" class="empty">해당 행사가 없습니다</td></tr>'}
        </tbody>
      </table></div>
      <div style="margin-top:8px">${UI.addBtn('admin.events', { id: '', month: '1월', date: '', event: '', school: '' }, '행사 추가')}</div>
    `)}
    ${UI.section('내보내기', `<div class="row">
      <button class="btn" data-act="csvEvents">CSV 내려받기</button>
      <button class="btn" data-act="xlsxEvents">XLSX 내려받기</button>
    </div>`)}`;
  }

  function previewEvent() {
    const rows = eventsFiltered();
    const per = 26;
    const pages = [];
    for (let i = 0; i < Math.max(1, Math.ceil(rows.length / per)); i++) {
      const part = rows.slice(i * per, (i + 1) * per);
      pages.push({
        cls: 'pg-portrait',
        html: `<div style="padding:2mm">
          <div class="adm-h" style="font-size:18pt">${esc(get('admin.year') || '2026')} 교회 행사계획</div>
          <table class="adm-table">
            <thead><tr><th style="width:12%">월</th><th style="width:20%">날짜</th><th>교회행사</th><th style="width:26%">교회학교</th></tr></thead>
            <tbody>${part.map(e => `<tr><td class="c">${esc(e.month)}</td><td class="c">${esc(e.date)}</td><td>${esc(e.event)}</td><td>${esc(e.school)}</td></tr>`).join('')}</tbody>
          </table>
        </div>`
      });
    }
    return pages;
  }

  /* ── 2. 위원회 조직 ───────────────────────────
     저장은 지금처럼 admin.committees(줄 배열) 하나만 쓴다.
     화면에서는 그 줄을 위원회 · 팀 · 이름으로 나눠 카드로 보여 주고,
     카드에서 고치면 곧바로 줄 배열로 다시 적어 넣는다. */
  function hashLines(a) {
    const s = (Array.isArray(a) ? a : []).join('\n');
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return s.length + ':' + h;
  }
  function memberText(m) {
    const r = String((m && m.r) || '').trim();
    const n = String((m && m.n) || '').trim();
    if (!r) return n;
    if (!n) return r;
    return (r.charAt(0) === '(' || r.charAt(0) === '（' || /[:：]$/.test(r))
      ? r.replace(/[:：]$/, '') + ' ' + n
      : r + ': ' + n;
  }
  function parseMember(piece) {
    const p = String(piece || '').trim();
    if (!p) return null;
    const m = p.match(/^([^:：]{1,24})[:：]\s*(.+)$/);
    if (m) return { r: m[1].trim(), n: m[2].trim() };
    const pm = p.match(/^(\([^)]*\)|（[^）]*）)\s*(.+)$/);
    if (pm) return { r: pm[1].trim(), n: pm[2].trim() };
    return { r: '', n: p };
  }
  function parseMemberText(rest) {
    const out = [];
    String(rest == null ? '' : rest).split(/\t+/).forEach(seg => {
      /* 쉼표로 이름을 나누되, ‘제5,6전도회’처럼 숫자로 이어지는 토막은 앞말에 붙인다 */
      const pieces = [];
      seg.split(/[,、]/).forEach(piece0 => {
        const piece = piece0.replace(/\s+$/, '').replace(/^\s+/, '');
        if (!piece) return;
        if (pieces.length && /^[0-9]/.test(piece)) pieces[pieces.length - 1] += ',' + piece;
        else pieces.push(piece);
      });
      pieces.forEach(piece => {
        const parts = piece.split(/\s{2,}/).filter(Boolean);
        const merged = [];
        parts.forEach(p => {
          if (p.length <= 1 && merged.length) merged[merged.length - 1] += ' ' + p;
          else merged.push(p);
        });
        merged.forEach(p => { const m = parseMember(p); if (m) out.push(m); });
      });
    });
    return out;
  }
  function parseCommittees(linesArr) {
    const arr = (Array.isArray(linesArr) ? linesArr : [])
      .map(l => String(l == null ? '' : l)).filter(l => l.trim() !== '');
    const T = { title: '', groups: [], extras: [] };
    let g = null, c = null, lastTeam = null;
    function getGroup() {
      if (!g) { g = { title: '', head: '', committees: [], extras: [] }; T.groups.push(g); }
      return g;
    }
    function getComm() {
      const gg = getGroup();
      if (!c) { c = { title: '', head: '', blocks: [] }; gg.committees.push(c); }
      return c;
    }
    arr.forEach((line, idx) => {
      const t = line.trim();
      if (!t) return;
      /* 첫 줄 제목 */
      if (idx === 0 && !T.groups.length && !/[–—‑]/.test(t) && t.indexOf(':') < 0) {
        T.title = t;
        return;
      }
      /* 제1위원회: 황경원 위원장 */
      if (/^제\s*\d+\s*위원회/.test(t)) {
        const p = t.split(':');
        g = { title: p[0].trim(), head: p.slice(1).join(':').trim(), committees: [], extras: [] };
        T.groups.push(g); c = null; lastTeam = null;
        return;
      }
      /* 설명 줄 */
      if (/^[-–—•]\s+/.test(t)) {
        const cc = c || getComm();
        cc.blocks.push({ t: 'desc', v: t.replace(/^[-–—•]\s+/, '') });
        lastTeam = null;
        return;
      }
      /* 위원회 머리글 — ‘ – ’ 로 위원회와 위원장을 나눈 줄 */
      const dm = line.match(/^(.+?)\s+[–—‑-]\s+(.+)$/);
      if (dm) {
        const gg = getGroup();
        c = { title: dm[1].trim(), head: dm[2].trim(), blocks: [] };
        gg.committees.push(c); lastTeam = null;
        return;
      }
      /* 이름만 있는 머리글 (예: 안내/헌금팀) */
      if (t.indexOf(':') < 0 && /[팀부실]$/.test(t)) {
        const gg = getGroup();
        c = { title: t, head: '', blocks: [] };
        gg.committees.push(c); lastTeam = null;
        return;
      }
      /* 팀 줄 — ‘팀장: 이름 …’ */
      if (t.indexOf(':') >= 0) {
        const cc = getComm();
        let left = t.slice(0, t.indexOf(':')).trim();
        let right = t.slice(t.indexOf(':') + 1);
        const tabi = left.search(/\t/);
        if (tabi >= 0) { right = left.slice(tabi) + ':' + right; left = left.slice(0, tabi).trim(); }
        const team = { t: 'team', title: left, members: parseMemberText(right) };
        cc.blocks.push(team); lastTeam = team;
        return;
      }
      /* 앞 팀에 이어지는 이름 줄 */
      if (lastTeam) {
        parseMemberText(t).forEach(mm => lastTeam.members.push(mm));
        return;
      }
      const cc = getComm();
      cc.blocks.push({ t: 'extra', v: t });
    });
    return T;
  }
  function serializeCommittees(T) {
    const out = [];
    if (T.title) out.push(T.title);
    (T.extras || []).forEach(v => out.push(v));
    (T.groups || []).forEach(g => {
      if (g.title) out.push(g.title + (g.head ? ': ' + String(g.head).trim() : ''));
      (g.extras || []).forEach(v => out.push(v));
      (g.committees || []).forEach(c => {
        const title = String(c.title || '').trim(), head = String(c.head || '').trim();
        if (title || head) out.push(head ? (title ? title + ' – ' + head : head) : title);
        (c.blocks || []).forEach(b => {
          if (b.t === 'desc') out.push('- ' + String(b.v || '').trim());
          else if (b.t === 'team') {
            const body = (b.members || []).map(memberText).filter(Boolean).join(', ');
            const tt = String(b.title || '').trim();
            if (tt || body) out.push(tt ? (body ? tt + ': ' + body : tt + ':') : body);
          } else if (String(b.v || '').trim()) out.push(String(b.v).trim());
        });
      });
    });
    return out;
  }
  function ctree() {
    const list = get('admin.committees') || [];
    const h = hashLines(list);
    let T = get('admin.ctree');
    if (!T || typeof T !== 'object' || Array.isArray(T) || !Array.isArray(T.groups) || T.src !== h) {
      const keepText = !!(T && T.textMode);
      T = parseCommittees(list);
      T.src = h;
      T.textMode = keepText;
      set('admin.ctree', T);
    }
    if (typeof T.textMode !== 'boolean') T.textMode = false;
    return T;
  }
  function syncCommittees(T) {
    const arr = serializeCommittees(T);
    set('admin.committees', arr);
    T.src = hashLines(arr);
  }

  function editorCommittee() {
    const T = ctree();
    const year = YEAR();
    const head = UI.section('연도 · 제목', `
      ${UI.grid(2, `<label class="field"><span class="field-label">연도</span>${yearRow('admin.year', year)}</label>` + inp('admin.ctree.title', T.title, { cls: 'ct-in', ph: year + '년 CPC 위원회 조직' }))}
      <div class="row" style="margin-top:2px">
        <button type="button" class="btn sm ghost" data-act="ctTextOn">전체 텍스트로 일괄 편집</button>
        <button type="button" class="btn sm" data-act="ctGroupAdd">＋ 위원회(제1·2…) 추가</button>
        <button type="button" class="btn sm ghost" data-act="restoreSeed" data-v="committee">↺ 2026 원본으로 되돌리기</button>
      </div>
    `, { note: '카드에서 이름·팀·위원회를 고치면 아래 ‘전체 텍스트’와 미리보기·PDF·DOCX에 그대로 반영됩니다.' });

    if (T.textMode) {
      return head + UI.section('위원회 조직 · 전체 텍스트', `
        ${UI.ta('한 줄에 하나씩 (원본 문서 순서 그대로)', 'admin.committees', { rows: 22, mono: true, array: true })}
        <div class="hint">${(get('admin.committees') || []).length}줄. 다 고친 뒤 ‘카드로 보기’를 누르면 다시 카드로 나눕니다.</div>
        <div class="row" style="margin-top:8px"><button type="button" class="btn sm" data-act="ctTextOff">카드로 보기</button></div>
      `);
    }

    const groups = T.groups.map((g, gi) => {
      const comms = g.committees.map((c, ci) => {
        const blocks = c.blocks.map((b, bi) => {
          const base = `admin.ctree.groups.${gi}.committees.${ci}.blocks.${bi}`;
          if (b.t === 'desc') {
            return `<div class="ct-desc">
              ${ta(base + '.v', b.v, { rows: 1, cls: 'ct-desc-in', ph: '설명 (예: 예배 전후 강단 및 예배실 준비와 뒷정리를 담당한다.)' })}
              ${xbtn('ctBlockDel', `data-g="${gi}" data-c="${ci}" data-b="${bi}"`, '설명 삭제')}
            </div>`;
          }
          if (b.t === 'team') {
            const mems = (b.members || []).map((m, mi) => `<span class="ct-mem">
              ${inp(base + '.members.' + mi + '.r', m.r, { cls: 'ct-in ct-role', ph: '직책' })}
              ${inp(base + '.members.' + mi + '.n', m.n, { cls: 'ct-in ct-name', ph: '이름' })}
              ${xbtn('ctMemDel', `data-g="${gi}" data-c="${ci}" data-b="${bi}" data-m="${mi}"`, '이 이름 삭제')}
            </span>`).join('');
            return `<div class="ct-team">
              <div class="ct-team-head">
                ${inp(base + '.title', b.title, { cls: 'ct-in ct-team-title', ph: '팀 이름 (예: 안내/헌금팀)' })}
                ${mvbtns('ctBlock', `data-g="${gi}" data-c="${ci}" data-b="${bi}"`)}
                ${xbtn('ctBlockDel', `data-g="${gi}" data-c="${ci}" data-b="${bi}"`, '팀 삭제')}
              </div>
              <div class="ct-mems">${mems}
                <button type="button" class="ct-add" data-act="ctMemAdd" data-g="${gi}" data-c="${ci}" data-b="${bi}">＋ 이름</button>
              </div>
            </div>`;
          }
          return `<div class="ct-desc">
            ${inp(base + '.v', b.v, { cls: 'ct-in' })}
            ${xbtn('ctBlockDel', `data-g="${gi}" data-c="${ci}" data-b="${bi}"`, '줄 삭제')}
          </div>`;
        }).join('');
        return `<div class="ct-comm">
          <div class="ct-comm-head">
            ${inp(`admin.ctree.groups.${gi}.committees.${ci}.title`, c.title, { cls: 'ct-in ct-comm-title', ph: '위원회 이름 (예: 예배위원회)' })}
            ${inp(`admin.ctree.groups.${gi}.committees.${ci}.head`, c.head, { cls: 'ct-in ct-comm-sub', ph: '위원장: ○○○, 교역자: ○○○' })}
            ${mvbtns('ctComm', `data-g="${gi}" data-c="${ci}"`)}
            ${xbtn('ctCommDel', `data-g="${gi}" data-c="${ci}"`, '위원회 삭제')}
          </div>
          ${blocks}
          <div class="ct-addrow">
            <button type="button" class="ct-add" data-act="ctTeamAdd" data-g="${gi}" data-c="${ci}">＋ 팀</button>
            <button type="button" class="ct-add" data-act="ctDescAdd" data-g="${gi}" data-c="${ci}">＋ 설명</button>
          </div>
        </div>`;
      }).join('');
      return `<div class="ct-group">
        <div class="ct-group-head">
          <span class="ct-group-no">${gi + 1}</span>
          ${inp(`admin.ctree.groups.${gi}.title`, g.title, { cls: 'ct-in ct-group-title', ph: '제1위원회' })}
          ${inp(`admin.ctree.groups.${gi}.head`, g.head, { cls: 'ct-in ct-group-sub', ph: '황경원 위원장' })}
          ${mvbtns('ctGroup', `data-g="${gi}"`)}
          ${xbtn('ctGroupDel', `data-g="${gi}"`, '위원회 묶음 삭제')}
        </div>
        ${comms || '<div class="note">이 묶음에 아직 위원회가 없습니다. 아래 ‘＋ 위원회’로 추가하세요.</div>'}
        <div class="ct-addrow"><button type="button" class="ct-add" data-act="ctCommAdd" data-g="${gi}">＋ 위원회</button></div>
      </div>`;
    }).join('');

    return head + UI.section('위원회 · 팀 · 위원', `
      ${groups || '<div class="note">위원회 자료가 비어 있습니다. ‘＋ 위원회(제1·2…) 추가’로 시작하거나 전체 텍스트에 붙여넣으세요.</div>'}
      <div class="hint" style="margin-top:8px">총 ${T.groups.length}묶음 · ${T.groups.reduce((n, g) => n + g.committees.length, 0)}위원회 · ${T.groups.reduce((n, g) => n + g.committees.reduce((k, c) => k + c.blocks.filter(b => b.t === 'team').length, 0), 0)}팀 · ${(get('admin.committees') || []).length}줄</div>
    `, { note: '‘직책’ 칸은 그대로 두고 ‘이름’ 칸만 바꾸면 됩니다. 예) 직책 ‘1부예배 팀장’ + 이름 ‘홍길동’ → ‘1부예배 팀장: 홍길동’' });
  }

  function stripTitle(list, title) {
    const l = (list || []).slice();
    if (l.length && String(l[0]).replace(/\s/g, '').includes(String(title).replace(/\s/g, '').slice(-6))) l.shift();
    return l;
  }
  function previewCommittee() {
    const T = ctree();
    const list = stripTitle(get('admin.committees'), '위원회 조직');
    const per = 84;
    const pages = [];
    for (let i = 0; i < Math.max(1, Math.ceil(list.length / per)); i++) {
      const part = list.slice(i * per, (i + 1) * per);
      pages.push({
        cls: 'pg-portrait',
        html: `<div style="padding:2mm 4mm">
          <div class="adm-h">${esc(T.title || (YEAR() + '년 CPC 위원회 조직'))}${i ? ' (' + (i + 1) + ')' : ''}</div>
          <div class="adm-line" style="font-size:9.3pt;line-height:1.45;column-count:2;column-gap:8mm">
            ${part.map(t => `<div style="${/^제\s*\d+\s*위원회/.test(t) ? 'font-weight:700;margin-top:2mm' : (t.startsWith('-') ? 'font-size:8.6pt;color:#333' : (t.includes(' – ') ? 'font-weight:700;margin-top:1.5mm' : ''))}">${esc(t)}</div>`).join('')}
          </div>
        </div>`
      });
    }
    return pages;
  }

  /* ── 3. 교사 임명 ─────────────────────────────
     저장은 지금처럼 admin.teachers(줄 배열) 하나만 쓴다.
     화면에서는 그 줄을 부서 · 직책 · 교사 · TA 로 나눠 카드로 보여 주고,
     카드에서 고치면 곧바로 줄 배열로 다시 적어 넣는다. */
  function tname(t) {
    const s = String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
    /* ‘최   진’처럼 자간을 맞추려고 넣은 칸은 ‘최진’으로 붙인다. 영어 이름(John Lee)은 그대로 */
    if (/^[가-힣 ]{2,5}$/.test(s) && s.indexOf(' ') > 0) return s.replace(/ /g, '');
    return s;
  }
  function tnames(s) {
    return String(s == null ? '' : s).split(/[,、]/).map(tname).filter(Boolean);
  }
  function parseTeachers(list) {
    const arr = (Array.isArray(list) ? list : [])
      .map(l => String(l == null ? '' : l).replace(/\s+/g, ' ').trim()).filter(Boolean);
    const T = { title: '', blocks: [] };
    let b = null, target = null;
    arr.forEach((line, idx) => {
      if (idx === 0 && line.charAt(0) !== '[') { T.title = line; return; }
      const m = line.match(/^\[([^\]]+)\]\s*(.*)$/);
      if (m) {
        b = { title: m[1].trim(), heads: [], teachers: [], tas: [], extras: [] };
        T.blocks.push(b); target = null;
        const rest = m[2] || '';
        rest.split(/\s*(?=(?:부장|부감|행정|총무|부서기|교역자)\s*[:：])/).forEach(seg => {
          const h = seg.match(/^(부장|부감|행정|총무|부서기|교역자)\s*[:：]\s*(.*)$/);
          if (h) b.heads.push({ r: h[1], n: h[2].replace(/^[,\s]+/, '').trim() });
          else if (seg.trim()) b.extras.push(seg.trim());
        });
        return;
      }
      if (!b) return;
      const mt = line.match(/^교사\s*[:：]\s*(.*)$/);
      if (mt) { b.teachers = b.teachers.concat(tnames(mt[1])); target = b.teachers; return; }
      const mta = line.match(/^\(TA\)\s*(.*)$/i);
      if (mta) { b.tas = b.tas.concat(tnames(mta[1])); target = b.tas; return; }
      if (target && target !== b.extras) { tnames(line).forEach(n => target.push(n)); return; }
      b.extras.push(line);
    });
    return T;
  }
  function serializeTeachers(T) {
    const out = [];
    if (T.title) out.push(T.title);
    (T.blocks || []).forEach(b => {
      const head = (b.heads || []).filter(h => String(h.r || '').trim() || String(h.n || '').trim())
        .map(h => (String(h.r || '').trim() + ': ' + String(h.n || '').trim()).trim()).join(' ');
      out.push('[' + String(b.title || '').trim() + ']' + (head ? ' ' + head : ''));
      (b.extras || []).forEach(v => { if (String(v || '').trim()) out.push(String(v).trim()); });
      const tt = (b.teachers || []).map(tname).filter(Boolean);
      const ta = (b.tas || []).map(tname).filter(Boolean);
      if (tt.length) out.push('교사: ' + tt.join(', '));
      if (ta.length) out.push('(TA) ' + ta.join(', '));
    });
    return out;
  }
  function ttree() {
    const list = get('admin.teachers') || [];
    const h = hashLines(list);
    let T = get('admin.ttree');
    if (!T || typeof T !== 'object' || Array.isArray(T) || !Array.isArray(T.blocks) || T.src !== h) {
      const keepText = !!(T && T.textMode);
      T = parseTeachers(list);
      T.src = h;
      T.textMode = keepText;
      set('admin.ttree', T);
    }
    if (typeof T.textMode !== 'boolean') T.textMode = false;
    return T;
  }
  function syncTeachers(T) {
    const arr = serializeTeachers(T);
    set('admin.teachers', arr);
    T.src = hashLines(arr);
  }

  function editorTeacher() {
    const T = ttree();
    const head = UI.section('연도 · 제목', `
      ${UI.grid(2, `<label class="field"><span class="field-label">연도</span>${yearRow('admin.year', YEAR())}</label>` + inp('admin.ttree.title', T.title, { cls: 'ct-in', ph: YEAR() + '년 교사 임명' }))}
      <div class="row" style="margin-top:6px">
        <button type="button" class="btn sm ghost" data-act="ttTextOn">전체 텍스트로 일괄 편집</button>
        <button type="button" class="btn sm" data-act="ttBlockAdd">＋ 부서 추가</button>
        <button type="button" class="btn sm ghost" data-act="restoreSeed" data-v="teacher">↺ 2026 원본으로 되돌리기</button>
      </div>
    `, { note: '부서 · 직책 · 교사 · TA 이름을 카드에서 그 자리에서 더하고 지웁니다. 고친 내용은 아래 전체 텍스트와 미리보기·PDF·DOCX에 그대로 반영됩니다.' });

    if (T.textMode) {
      return head + UI.section('교사 임명 · 전체 텍스트', `
        ${UI.ta('한 줄에 하나씩 ([부서] 표기로 구분)', 'admin.teachers', { rows: 20, mono: true, array: true })}
        <div class="hint">${(get('admin.teachers') || []).length}줄. ‘[영아부]’처럼 대괄호로 시작하는 줄이 새 부서가 됩니다. 다 고친 뒤 ‘카드로 보기’를 누르면 다시 카드로 나눕니다.</div>
        <div class="row" style="margin-top:8px"><button type="button" class="btn sm" data-act="ttTextOff">카드로 보기</button></div>
      `);
    }

    const cards = (T.blocks || []).map((b, bi) => {
      const base = `admin.ttree.blocks.${bi}`;
      const heads = (b.heads || []).map((x, hi) => `<span class="ct-mem">
        ${inp(base + '.heads.' + hi + '.r', x.r, { cls: 'ct-in ct-role', ph: '직책' })}
        ${inp(base + '.heads.' + hi + '.n', x.n, { cls: 'ct-in ct-name', ph: '이름' })}
        ${xbtn('ttHeadDel', `data-b="${bi}" data-h="${hi}"`, '이 직책 삭제')}
      </span>`).join('');
      const extras = (b.extras || []).map((v, ei) => `<div class="ct-desc">
        ${inp(base + '.extras.' + ei, v, { cls: 'ct-in' })}
        ${xbtn('ttExtraDel', `data-b="${bi}" data-e="${ei}"`, '줄 삭제')}
      </div>`).join('');
      const mems = (arr, key, kind, label) => (arr || []).map((n, mi) => `<span class="ct-mem">
        ${inp(base + '.' + key + '.' + mi, n, { cls: 'ct-in ct-name', ph: label })}
        ${xbtn('ttMemDel', `data-b="${bi}" data-k="${kind}" data-m="${mi}"`, '이 이름 삭제')}
      </span>`).join('');
      return `<div class="ct-group">
        <div class="ct-group-head">
          <span class="ct-group-no">${bi + 1}</span>
          ${inp(base + '.title', b.title, { cls: 'ct-in ct-group-title', ph: '부서 이름 (예: 영아부)' })}
          ${mvbtns('ttBlock', `data-b="${bi}"`)}
          ${xbtn('ttBlockDel', `data-b="${bi}"`, '이 부서 삭제')}
        </div>
        <div class="ct-leaders"><span class="ct-lb">직책</span>${heads}
          <button type="button" class="ct-add" data-act="ttHeadAdd" data-b="${bi}">＋ 직책</button>
        </div>
        ${extras}
        <div class="ct-part">
          <div class="ct-part-head"><b class="ct-part-title">교사 <span class="ct-cnt">${(b.teachers || []).length}명</span></b>
            <button type="button" class="ct-add" data-act="ttMemAdd" data-b="${bi}" data-k="teachers">＋ 교사</button></div>
          <div class="ct-mems">${mems(b.teachers, 'teachers', 'teachers', '교사 이름')}</div>
        </div>
        <div class="ct-part">
          <div class="ct-part-head"><b class="ct-part-title">TA <span class="ct-cnt">${(b.tas || []).length}명</span></b>
            <button type="button" class="ct-add" data-act="ttMemAdd" data-b="${bi}" data-k="tas">＋ TA</button></div>
          <div class="ct-mems">${mems(b.tas, 'tas', 'tas', 'TA 이름')}</div>
        </div>
        <div class="ct-addrow"><button type="button" class="ct-add" data-act="ttExtraAdd" data-b="${bi}">＋ 글줄</button></div>
      </div>`;
    }).join('');

    return head + UI.section('부서 (' + (T.blocks || []).length + '개)', `
      ${cards || '<div class="note">교사 명단이 비어 있습니다. ‘＋ 부서 추가’로 시작하거나 전체 텍스트에 붙여넣으세요.</div>'}
      <div class="hint" style="margin-top:8px">총 ${(T.blocks || []).length}부서 · 교사 ${(T.blocks || []).reduce((n, b) => n + (b.teachers || []).length, 0)}명 · TA ${(T.blocks || []).reduce((n, b) => n + (b.tas || []).length, 0)}명 · ${(get('admin.teachers') || []).length}줄</div>
    `, { note: '‘직책’ 칸은 ‘부장·부감·행정’처럼 두고 ‘이름’ 칸만 바꾸면 됩니다. 이름은 띄어쓰기 없이 쓰시면 그대로 인쇄됩니다.' });
  }
  function previewTeacher() {
    const tlist = stripTitle(get('admin.teachers'), '교사 임명');
    const blocks = [];
    let cur = null;
    tlist.forEach((t, i) => {
      if (t.startsWith('[')) { cur = { title: t.replace(/[\[\]]/g, ''), lines: [] }; blocks.push(cur); }
      else if (cur) cur.lines.push(t);
      else if (!blocks.length) { blocks.push({ title: '', lines: [t] }); }
      else blocks[0].lines.push(t);
    });
    return [{
      cls: 'pg-portrait',
      html: `<div style="padding:2mm 4mm">
        <div class="adm-h">${esc(YEAR())}년 교사 임명</div>
        ${blocks.map(b => `<div style="margin-bottom:3.4mm">
          <div class="adm-t" style="margin:0 0 1mm">[${esc(b.title)}]</div>
          <div style="font-size:9.4pt;line-height:1.5">${b.lines.map(t => `<div>${esc(t)}</div>`).join('')}</div></div>`).join('')}
      </div>`
    }];
  }

  /* ── 4. 제직 확인 ───────────────────────────── */
  const OFFICES = ['시무장로', '은퇴장로', '협동장로', '안수집사', '은퇴안수집사', '협동안수집사', '명예권사', '서리집사(남)', '서리집사(여)'];
  const OSTATUS = ['유지', '신임', '은퇴', '이명·제외'];

  /* ── 만 65세 이상 안수집사 → 은퇴안수집사 자동 이동 ──────────────
     · 기준: 그 해 12월 31일 기준 만 65세 이상 = birthYear <= targetYear - 65
       (2026년이면 1961년생 이하, 2027년이면 1962년생 이하)
     · 생년월일은 제직 데이터의 birth(교인명부에서 옮겨 둔 값)를 먼저 보고, 없으면
       교적부(/directory/) 명부를 비동기로 한 번 받아 이름으로 찾는다(cat-vcard.js 와 같은 방식). */
  const DIR_SRC = '../directory/data.enc.json';
  let DIRB = null, DIRBUSY = false;
  const normName = (s) => String(s == null ? '' : s).replace(/\s+/g, '');
  function validBirth(b) {
    const s = String(b || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
    if (s.slice(0, 4) === '0000' || s.slice(5, 7) === '00' || s.slice(8, 10) === '00') return '';
    return s;
  }
  function birthYearOf(p, fill) {
    let b = validBirth(p && p.birth);
    if (!b && DIRB) {
      const list = DIRB[normName(p && p.name)] || [];
      if (list.length) { b = list[0]; if (fill && p) p.birth = b; }
    }
    return b ? parseInt(b.slice(0, 4), 10) : 0;
  }
  function deaconsNeedBirth(o) {
    if (!o || !Array.isArray(o.people) || DIRB) return false;
    return o.people.some(p => p && p.office === '안수집사' && !validBirth(p.birth));
  }
  function b64d(s) {
    const bin = atob(s), n = bin.length, out = new Uint8Array(n);
    for (let i = 0; i < n; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  async function decryptDir(blob, pass) {
    const km = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: b64d(blob.salt), iterations: blob.iter, hash: 'SHA-256' },
      km, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64d(blob.iv), tagLength: 128 }, key, b64d(blob.ct));
    return new TextDecoder().decode(plain);
  }
  function loadBirths() {
    if (DIRB || DIRBUSY) return;
    if (!window.CPC_PASS || !(window.crypto && window.crypto.subtle)) { DIRB = {}; return; }
    DIRBUSY = true;
    (async () => {
      try {
        const res = await fetch(DIR_SRC, { cache: 'no-store', credentials: 'omit' });
        if (!res.ok) throw new Error('http:' + res.status);
        const arr = JSON.parse(await decryptDir(await res.json(), window.CPC_PASS));
        const map = {};
        (Array.isArray(arr) ? arr : []).forEach(m => {
          const b = validBirth(m && m.b), n = normName(m && m.n);
          if (!b || !n) return;
          (map[n] || (map[n] = [])).push(b);
        });
        DIRB = map;
      } catch (e) { DIRB = {}; }
      DIRBUSY = false;
      try {
        const o = odata();
        const moved = promoteDeaconsOver65(o, false);
        if (moved.length) { window.CPC.renderEditor(); window.CPC.renderPreview(); }
      } catch (e) { }
    })();
  }
  /* 만 65세 이상 안수집사를 은퇴안수집사로 옮긴다. 옮긴 이름들을 돌려준다. */
  function promoteDeaconsOver65(o, silent) {
    const moved = [];
    if (!o || !Array.isArray(o.people)) return moved;
    const targetYear = parseInt(o.year, 10) || 2026;
    const limit = targetYear - 65;
    o.people.forEach(p => {
      if (!p || typeof p !== 'object' || p.office !== '안수집사') return;
      const by = birthYearOf(p, true);
      if (!by || by > limit) return;
      p.office = '은퇴안수집사';
      moved.push(String(p.name || '').trim() || '(이름 없음)');
    });
    if (!moved.length) return moved;
    if (!Array.isArray(o.offices)) o.offices = OFFICES.slice();
    if (o.offices.indexOf('은퇴안수집사') < 0) {
      const at = o.offices.indexOf('안수집사');
      o.offices.splice(at < 0 ? o.offices.length : at + 1, 0, '은퇴안수집사');
    }
    try { save0(); } catch (e) { }
    if (!silent) {
      window.CPC.toast('만 65세 이상 안수집사 ' + moved.length + '명(' + moved.join(', ') +
        ')을 은퇴안수집사로 이동했습니다', 'ok', 5000);
    }
    return moved;
  }

  function odata() {
    let o = get('admin.officers');
    if (!o || typeof o !== 'object' || Array.isArray(o)) {
      o = { year: YEAR(), office: OFFICES[0], status: 'all', q: '', people: [] };
      set('admin.officers', o);
    }
    if (!Array.isArray(o.offices) || !o.offices.length) o.offices = OFFICES.slice();
    if (!Array.isArray(o.people)) o.people = [];
    if (!o.office || o.offices.indexOf(o.office) < 0) o.office = o.offices[0];
    if (!o.status) o.status = 'all';
    if (!o.year) o.year = YEAR();
    if (typeof o.clerk !== 'string') o.clerk = '';
    o.people.forEach(p => {
      if (!p || typeof p !== 'object' || Array.isArray(p)) p = {};
      if (p.status === undefined || OSTATUS.indexOf(p.status) < 0) p.status = '유지';
      if (p.office === undefined) p.office = o.office;
      if (p.name === undefined) p.name = '';
      if (p.note === undefined) p.note = '';
    });
    return o;
  }
  function officeCount(o, name) { return o.people.filter(p => p.office === name).length; }
  function oRows(o, office, status, q) {
    const out = [];
    o.people.forEach((p, i) => {
      if (p.office !== office) return;
      if (status && status !== 'all' && p.status !== status) return;
      if (q && String(p.name + ' ' + p.note).indexOf(q) < 0) return;
      out.push({ p, i });
    });
    return out;
  }
  function statusChip(st) {
    const k = st === '신임' ? 'done' : st === '은퇴' ? 'warn' : st === '이명·제외' ? 'today' : '';
    return `<span class="chip ${k}">${esc(st)}</span>`;
  }

  function editorOfficer() {
    const o = odata();
    /* 탭에 들어올 때 · 연도가 바뀔 때마다 만 65세 이상 안수집사를 은퇴안수집사로 정리 */
    promoteDeaconsOver65(o, false);
    if (deaconsNeedBirth(o)) loadBirths();
    const q = String(o.q || '').trim();
    const rows = oRows(o, o.office, o.status, q);
    const chips = o.offices.map(name =>
      `<button type="button" class="tag ${o.office === name ? 'on' : ''}" data-act="oOffice" data-v="${esc(name)}">${esc(name)} <b>${officeCount(o, name)}</b></button>`
    ).join('');
    const stChips = ['all'].concat(OSTATUS).map(st =>
      `<button type="button" class="tag sm ${o.status === st ? 'on' : ''}" data-act="oStatus" data-v="${esc(st)}">${st === 'all' ? '전체 상태' : esc(st)}</button>`
    ).join('');
    const rowHtml = rows.map(({ p, i }, k) => `<div class="o-row">
      <div class="o-line1">
        <span class="o-no">${k + 1}</span>
        <input type="text" class="ct-in o-name" data-path="admin.officers.people.${i}.name" value="${esc(p.name)}" placeholder="이름">
        ${xbtn('del', `data-list="admin.officers.people" data-index="${i}"`, '이 사람 삭제')}
      </div>
      <div class="o-line2">
        <label class="o-f"><span>직분</span><select data-path="admin.officers.people.${i}.office" data-rerender="1">
          ${o.offices.map(nn => `<option value="${esc(nn)}" ${p.office === nn ? 'selected' : ''}>${esc(nn)}</option>`).join('')}
        </select></label>
        <label class="o-f"><span>비고</span><input type="text" data-path="admin.officers.people.${i}.note" value="${esc(p.note)}" placeholder="비고"></label>
      </div>
      <div class="o-line3">${OSTATUS.map(st => `<button type="button" class="ost ${p.status === st ? 'on s-' + OSTATUS.indexOf(st) : ''}" data-act="oSet" data-index="${i}" data-v="${esc(st)}">${esc(st)}</button>`).join('')}</div>
    </div>`).join('');

    const totals = OSTATUS.map(st => `<span class="chip ${st === '신임' ? 'done' : st === '은퇴' ? 'warn' : st === '이명·제외' ? 'today' : ''}">${esc(st)} ${o.people.filter(p => p.status === st).length}</span>`).join(' ');

    return `
    ${UI.section('연말 제직 확인', `
      ${UI.grid(2, `<label class="field"><span class="field-label">연도</span>${yearRow('admin.officers.year', o.year, { rr: true })}</label>` + '<div></div>')}
      <label class="field" style="margin-top:6px"><span class="field-label">제직서기 · 부서기 (명단 위에 한 줄로 인쇄됩니다)</span>
        <input type="text" class="ct-in" data-path="admin.officers.clerk" value="${esc(o.clerk)}" placeholder="제직서기: ○○○ 집사 · 부서기: ○○○ 집사"></label>
      <label class="field" style="margin-top:6px"><span class="field-label">찾기</span>
        <input type="text" data-path="admin.officers.q" data-rerender-typing="1" value="${esc(o.q || '')}" placeholder="이름·비고 검색"></label>
      <div class="tagbar">${chips}</div>
      <div class="tagbar" style="margin-top:6px">${stChips}</div>
      <div class="hint" style="margin-top:8px">전체 ${o.people.length}명 · ${totals}</div>
      <div class="row" style="margin-top:8px">
        <button type="button" class="btn sm" data-act="oPromote65">🔄 만 65세 이상 안수집사 → 은퇴안수집사 정리</button>
        <button type="button" class="btn sm ghost" data-act="restoreSeed" data-v="officer">↺ 2026 원본 명단으로 되돌리기</button>
      </div>
    `, { note: '직분을 눌러 그 직분만 보고, 이름·직분·상태·비고를 그 자리에서 고칩니다. 직분을 바꾸면 그 직분 목록으로 옮겨집니다.' })}
    ${UI.section(o.office + ' · ' + rows.length + '명', `
      ${rows.length ? `<div class="o-list">${rowHtml}</div>` : `<div class="note">${esc(o.office)} 명단이 비어 있습니다. 아래 ‘＋ ${esc(o.office)} 추가’로 한 명씩 넣거나 명단을 붙여넣으세요.</div>`}
      <div class="row" style="margin-top:8px">
        <button type="button" class="btn sm" data-act="oAdd" data-v="${esc(o.office)}">＋ ${esc(o.office)} 추가</button>
      </div>
    `)}
    ${UI.section('명단 붙여넣기', `
      <label class="field"><span class="field-label">한 줄에 ‘직분, 이름’ 또는 ‘[직분]’ 아래에 이름만</span>
        <textarea id="offBulk" rows="6" spellcheck="false" placeholder="[시무장로]&#10;홍길동, 김철수&#10;[은퇴장로]&#10;이영희&#10;안수집사, 박민수"></textarea></label>
      <div class="row">
        <button type="button" class="btn sm primary" data-act="oBulkFill">명단으로 채우기</button>
        <button type="button" class="btn sm ghost" data-act="oBulkAppend">＋ 명단 끝에 추가</button>
      </div>
      <div class="hint" style="margin-top:6px">직분 이름은 위 9가지로 맞춰 주세요. 쉼표·줄바꿈·탭으로 나눈 이름을 알아서 읽습니다.</div>
    `)}
    ${UI.section('내보내기', `<div class="row">
      <button type="button" class="btn" data-act="oCSV">CSV 내려받기</button>
      <button type="button" class="btn" data-act="oXLSX">XLSX 내려받기</button>
    </div>`, { note: '위쪽 미리보기 · PDF 저장 · DOCX 저장 · 인쇄도 그대로 쓸 수 있습니다. 연도별로 파일 이름이 붙습니다.' })}`;
  }

  function officerPages(onlyOffice) {
    const o = odata();
    const COLS = 4, CAP = 27; /* 4단 × 27줄 */
    const pages = [];
    let rows = [];
    function flush() {
      if (!rows.length) return;
      const body = rows.map(r => r.header
        ? `<tr><td colspan="${COLS}" class="off-ofc">${esc(r.header)}</td></tr>`
        : '<tr>' + r.cells.map(c => `<td>${c}</td>`).join('') + '</tr>').join('');
      pages.push({
        cls: 'pg-portrait',
        html: `<div style="padding:2mm 4mm">
          <div class="adm-h" style="font-size:16pt">${esc(o.year)}년 제직 명단${pages.length ? ' (계속)' : ''}</div>
          ${(!pages.length && o.clerk) ? '<div style="text-align:center;font-size:8.6pt;margin:-1mm 0 2mm">' + esc(o.clerk) + '</div>' : ''}
          <table class="adm-table off-print"><tbody>${body}</tbody></table>
          <div style="margin-top:3mm;font-size:8pt;color:#555">유지 표시는 생략 · 신임 / 은퇴 / 이명·제외는 이름 뒤에 표시</div>
        </div>`
      });
      rows = [];
    }
    o.offices.forEach(office => {
      if (onlyOffice && office !== onlyOffice) return;
      const list = o.people.filter(p => p.office === office);
      if (!list.length) return;
      if (rows.length + 1 + Math.ceil(list.length / COLS) > CAP) flush();
      rows.push({ header: office + ' (' + list.length + '명)' });
      const cols = [[], [], [], []];
      list.forEach((p, k) => cols[k % COLS].push(p));
      const n = Math.ceil(list.length / COLS);
      for (let r = 0; r < n; r++) {
        if (rows.length >= CAP) flush();
        rows.push({
          cells: cols.map(c => {
            const p = c[r];
            if (!p) return '';
            const mark = p.status && p.status !== '유지' ? `<span class="st">${esc(p.status)}</span>` : '';
            return esc(p.name) + mark + (p.note ? `<span class="nt"> ${esc(p.note)}</span>` : '');
          })
        });
      }
    });
    flush();
    if (!pages.length) {
      pages.push({
        cls: 'pg-portrait',
        html: `<div style="padding:8mm 6mm"><div class="adm-h">${esc(o.year)}년 제직 명단</div>
          <div style="font-size:10pt;line-height:1.7">아직 등록된 제직이 없습니다. 앱의 ‘제직 확인’에서 이름을 추가하거나 명단을 붙여넣으세요.</div></div>`
      });
    }
    return pages;
  }

  /* ── 5. 찬양대 임명 ─────────────────────────── */
  function partTpl(names) {
    return (names || ['Soprano', 'Alto', 'Tenor', 'Bass']).map(n => ({ name: n, members: [] }));
  }
  function choirTpl() {
    const base = ['1부 찬양대', '2부 찬양대', '3부 찬양대'].map(n => ({
      id: uid('ct'), name: n,
      leaders: [{ r: '지휘', n: '' }, { r: '반주', n: '' }, { r: '대장', n: '' }, { r: '총무', n: '' }],
      parts: partTpl()
    }));
    base.push({
      id: uid('ct'), name: '경배와 찬양팀',
      leaders: [{ r: '대장', n: '' }, { r: '총무', n: '' }],
      parts: partTpl(['Vocal', 'Keyboard', 'Drum', 'Saxophone', 'Elec Guitar', 'Bass Guitar'])
    });
    return base;
  }
  function cdata() {
    let c = get('admin.choir');
    if (!c || typeof c !== 'object' || Array.isArray(c)) {
      c = { year: YEAR(), teams: choirTpl() };
      set('admin.choir', c);
    }
    if (!Array.isArray(c.teams) || !c.teams.length) c.teams = choirTpl();
    if (!c.year) c.year = YEAR();
    c.teams.forEach(t => {
      if (!Array.isArray(t.leaders)) t.leaders = [{ r: '지휘', n: '' }, { r: '반주', n: '' }, { r: '대장', n: '' }, { r: '총무', n: '' }];
      if (!Array.isArray(t.parts)) t.parts = partTpl();
      t.parts.forEach(p => { if (!Array.isArray(p.members)) p.members = []; });
    });
    return c;
  }

  function editorChoir() {
    const C = cdata();
    const teams = C.teams.map((t, ti) => {
      const leaders = t.leaders.map((l, li) => `<span class="ct-mem">
        ${inp(`admin.choir.teams.${ti}.leaders.${li}.r`, l.r, { cls: 'ct-in ct-role', ph: '직책' })}
        ${inp(`admin.choir.teams.${ti}.leaders.${li}.n`, l.n, { cls: 'ct-in ct-name', ph: '이름' })}
        ${xbtn('chLeaderDel', `data-t="${ti}" data-l="${li}"`, '이 직책 삭제')}
      </span>`).join('');
      const parts = t.parts.map((p, pi) => {
        const mems = p.members.map((nm, mi) => `<span class="ct-mem">
          ${inp(`admin.choir.teams.${ti}.parts.${pi}.members.${mi}`, nm, { cls: 'ct-in ct-name', ph: '이름' })}
          ${xbtn('chMemDel', `data-t="${ti}" data-p="${pi}" data-m="${mi}"`, '이 이름 삭제')}
        </span>`).join('');
        return `<div class="ct-part">
          <div class="ct-part-head">
            ${inp(`admin.choir.teams.${ti}.parts.${pi}.name`, p.name, { cls: 'ct-in ct-part-title', ph: '파트 (예: Soprano)' })}
            <span class="ct-cnt">${p.members.length}명</span>
            ${xbtn('chPartDel', `data-t="${ti}" data-p="${pi}"`, '이 파트 삭제')}
          </div>
          <div class="ct-mems">${mems}
            <button type="button" class="ct-add" data-act="chMemAdd" data-t="${ti}" data-p="${pi}">＋ 이름</button>
          </div>
        </div>`;
      }).join('');
      return `<div class="ct-group">
        <div class="ct-group-head">
          <span class="ct-group-no">${ti + 1}</span>
          ${inp(`admin.choir.teams.${ti}.name`, t.name, { cls: 'ct-in ct-group-title', ph: '찬양대 이름' })}
          ${mvbtns('chTeam', `data-t="${ti}"`)}
          ${xbtn('chTeamDel', `data-t="${ti}"`, '이 찬양대 삭제')}
        </div>
        <div class="ct-leaders"><span class="ct-lb">임원</span>${leaders}
          <button type="button" class="ct-add" data-act="chLeaderAdd" data-t="${ti}">＋ 직책</button>
        </div>
        ${parts}
        <div class="ct-addrow"><button type="button" class="ct-add" data-act="chPartAdd" data-t="${ti}">＋ 파트</button></div>
      </div>`;
    }).join('');

    return `
    ${UI.section('연도', UI.grid(2, `<label class="field"><span class="field-label">연도</span>${yearRow('admin.choir.year', C.year)}</label>` + '<div></div>') +
      `<div class="row" style="margin-top:6px"><button type="button" class="btn sm ghost" data-act="restoreSeed" data-v="choir">↺ 2026 원본으로 되돌리기</button></div>`,
      { note: '찬양대 · 임원 · 파트 · 이름을 그 자리에서 더하고 지웁니다. 빈 칸은 인쇄에 나오지 않습니다.' })}
    ${UI.section('찬양대 (' + C.teams.length + '팀)', teams + `
      <div class="row" style="margin-top:8px"><button type="button" class="btn sm" data-act="chTeamAdd">＋ 찬양대 추가</button></div>
    `)}
    ${UI.section('명단 붙여넣기', `
      <label class="field"><span class="field-label">원본 문서를 그대로 붙여넣으세요 — ‘[1부 찬양대] 지휘: ○○○ …’ 형식</span>
        <textarea id="choirBulk" rows="7" spellcheck="false" placeholder="[1부 찬양대]&#9;지휘: 홍길동&#9;반주: 김반주&#9;대장: 이대장&#9;총무: 박총무&#10;&#9;Soprano:&#9;가수1 가수2 가수3&#10;&#9;Alto:&#9;가수4 가수5"></textarea></label>
      <div class="row">
        <button type="button" class="btn sm primary" data-act="chBulkFill">명단으로 채우기</button>
        <button type="button" class="btn sm ghost" data-act="chBulkAppend">＋ 팀으로 추가</button>
      </div>
      <div class="hint" style="margin-top:6px">‘[ ]’ 안의 이름이 같은 찬양대를 찾아 채우고, 없으면 새로 만듭니다. 이름은 띄어쓰기·쉼표로 나눠 읽습니다.</div>
    `)}`;
  }

  function choirPages() {
    const C = cdata();
    const pages = C.teams.map((t, i) => {
      const leaders = (t.leaders || []).filter(l => String(l.n || '').trim() || String(l.r || '').trim())
        .map(l => `<span class="ch-l"><b>${esc(l.r || '')}</b>${l.r ? ' : ' : ''}${esc(l.n || '')}</span>`).join('');
      const parts = (t.parts || []).filter(p => (p.members || []).some(m => String(m).trim()) || String(p.name || '').trim())
        .map(p => `<div class="ch-part"><div class="ch-part-n">${esc(p.name || '')}</div>
          <div class="ch-part-m">${(p.members || []).filter(m => String(m).trim()).map(m => esc(m)).join('　')}</div></div>`).join('');
      return {
        cls: 'pg-portrait',
        html: `<div style="padding:3mm 5mm">
          <div class="adm-h" style="font-size:14pt">${esc(C.year)}년 찬양대 임명</div>
          <div class="ch-team-h">${esc(t.name || '')}</div>
          <div class="ch-leaders">${leaders || '<span class="ch-l" style="color:#777">임원을 입력하세요</span>'}</div>
          <div class="ch-parts">${parts || '<div style="font-size:9.5pt;color:#777">파트 명단을 입력하세요</div>'}</div>
          ${i === 0 ? '' : ''}
        </div>`
      };
    });
    if (!pages.length) pages.push({ cls: 'pg-portrait', html: '<div style="padding:8mm"><div class="adm-h">찬양대 임명</div><div>찬양대를 추가하세요.</div></div>' });
    return pages;
  }

  function parseChoirBulk(text) {
    const out = [];
    let cur = null;
    String(text || '').split('\n').forEach(raw => {
      const line = raw.replace(/\s+$/, '');
      if (!line.trim()) return;
      const tm = line.match(/^\s*\[([^\]]+)\]/);
      if (tm) {
        const rest = line.slice(line.indexOf(']') + 1);
        cur = { name: tm[1].trim(), leaders: [], parts: [] };
        out.push(cur);
        if (rest.trim()) addLeaderParts(cur, rest);
        return;
      }
      /* 첫머리의 문서 제목 줄은 건너뛴다 */
      if (!cur && line.indexOf(':') < 0 && line.indexOf('：') < 0) return;
      if (!cur) { cur = { name: '', leaders: [], parts: [] }; out.push(cur); }
      addLeaderParts(cur, line);
    });
    return out.filter(t => t.name || t.leaders.length || t.parts.length);
  }
  function splitNames(rest) {
    const out = [];
    let run = [];
    String(rest).split(/[\s,、]+/).map(s => s.trim()).filter(Boolean).forEach(tok => {
      if (tok.length <= 1) { run.push(tok); return; }
      if (run.length) { out.push(run.join(' ')); run = []; }
      out.push(tok);
    });
    if (run.length) out.push(run.join(' '));
    return out;
  }
  function addLeaderParts(team, text) {
    const segs = String(text).split(/\t+/).map(s => s.trim());
    let pending = '';
    segs.forEach(seg => {
      if (!seg) return;
      const m = seg.match(/^([^:：]{1,20})[:：]\s*(.*)$/);
      if (!m) {
        if (pending) { pushChoirPart(team, pending, splitNames(seg)); pending = ''; }
        return;
      }
      const label = m[1].trim();
      const rest = m[2].trim();
      if (/^(지휘|반주|대장|총무|부대장|부총무|간사|회계)$/.test(label)) {
        if (rest) team.leaders.push({ r: label, n: rest });
        else pending = label;
        return;
      }
      if (rest) { pushChoirPart(team, label, splitNames(rest)); pending = ''; }
      else pending = label;
    });
  }
  function pushChoirPart(team, label, names) {
    if (/^(지휘|반주|대장|총무|부대장|부총무|간사|회계)$/.test(label)) {
      (names || []).forEach(n => team.leaders.push({ r: label, n }));
      return;
    }
    let part = team.parts.filter(p => p.name === label)[0];
    if (!part) { part = { name: label, members: [] }; team.parts.push(part); }
    (names || []).forEach(n => part.members.push(n));
  }

  function docxByTab(sub) {
    DX.reset();
    if (sub.id === 'committee') {
      const T = ctree();
      const list = stripTitle(get('admin.committees'), '위원회 조직');
      const P = [DX.p(T.title || (YEAR() + '년 CPC 위원회 조직'), { align: 'center', sz: 18, b: true, after: 300 })];
      list.forEach(t => {
        const bold = /^제\s*\d+\s*위원회/.test(t) || t.includes(' – ');
        P.push(DX.p(t, { sz: bold ? 11 : 10, b: bold, before: bold ? 140 : 0, line: 250 }));
      });
      return DX.build({ body: P.join(''), title: YEAR() + ' 위원회조직', defaultSz: 10, sect: { w: 8.5, h: 11, margins: [0.6, 0.7, 0.6, 0.7], cols: 2, space: 0.8 } });
    }
    if (sub.id === 'teacher') {
      const tlist = stripTitle(get('admin.teachers'), '교사 임명');
      const P = [DX.p(YEAR() + '년 교사 임명', { align: 'center', sz: 18, b: true, after: 300 })];
      tlist.forEach(t => {
        const isHead = t.startsWith('[');
        P.push(DX.p(t, { sz: isHead ? 12 : 10, b: isHead, before: isHead ? 160 : 0, line: 260 }));
      });
      return DX.build({ body: P.join(''), title: YEAR() + ' 교사 임명', defaultSz: 10, sect: { w: 8.5, h: 11, margins: [1.0, 0.7, 0.7, 0.7] } });
    }
    if (sub.id === 'officer') {
      const o = odata();
      const P = [DX.p(o.year + '년 제직 명단', { align: 'center', sz: 18, b: true, after: 240 })];
      if (o.clerk) P.push(DX.p(o.clerk, { align: 'center', sz: 9, color: '444444', after: 160 }));
      o.offices.forEach(office => {
        const list = o.people.filter(p => p.office === office);
        if (!list.length) return;
        P.push(DX.p(office + ' (' + list.length + '명)', { sz: 12, b: true, before: 200, after: 60 }));
        const cols = [[], [], [], []];
        list.forEach((p, k) => cols[k % 4].push(p));
        const rows = [];
        const n = Math.ceil(list.length / 4);
        for (let r = 0; r < n; r++) {
          rows.push({ cells: cols.map(c => {
            const p = c[r];
            if (!p) return { t: '', sz: 9 };
            return { t: p.name + (p.status && p.status !== '유지' ? ' (' + p.status + ')' : '') + (p.note ? ' ' + p.note : ''), sz: 9 };
          }) });
        }
        P.push(DX.table(rows, { widths: [4.2, 4.2, 4.2, 4.2], border: 'none', sz: 9, pad: 20 }));
      });
      return DX.build({ body: P.join(''), title: o.year + ' 제직 명단', defaultSz: 10, sect: { w: 8.5, h: 11, margins: [0.7, 0.8, 0.7, 0.8] } });
    }
    if (sub.id === 'choir') {
      const C = cdata();
      const blocks = C.teams.map(t => {
        const P = [];
        P.push(DX.p(C.year + '년 찬양대 임명', { align: 'center', sz: 16, color: '555555', after: 200 }));
        P.push(DX.p(t.name || '', { align: 'center', sz: 20, b: true, after: 160 }));
        const leaders = (t.leaders || []).filter(l => String(l.n || '').trim()).map(l => l.r + ': ' + l.n).join('    ');
        if (leaders) P.push(DX.p(leaders, { align: 'center', sz: 11, b: true, after: 200 }));
        (t.parts || []).forEach(p => {
          const names = (p.members || []).filter(m => String(m).trim()).join(', ');
          if (!names && !p.name) return;
          P.push(DX.p([DX.runs(p.name + ':  ', { b: true, sz: 10.5 }), DX.runs(names, { sz: 10.5 })], { line: 300, before: 80 }));
        });
        return P.join('');
      });
      return DX.build({ body: blocks.join(DX.pageBreak()), title: C.year + ' 찬양대 임명', defaultSz: 10.5, sect: { w: 8.5, h: 11, margins: [0.9, 0.9, 0.8, 0.9] } });
    }
    const rows = eventsFiltered();
    const P = [DX.p((get('admin.year') || '2026') + ' 교회 행사계획', { align: 'center', sz: 18, b: true, after: 240 })];
    P.push(DX.table([{ header: true, cells: ['월', '날짜', '교회행사', '교회학교'].map(t => ({ t, sz: 9, b: true, align: 'center', shd: 'ECECEC' })) }]
      .concat(rows.map(e => ({ cells: [
        { t: e.month, sz: 9, align: 'center' }, { t: e.date, sz: 9, align: 'center' }, { t: e.event, sz: 9 }, { t: e.school, sz: 9 }
      ] }))), { widths: [1.4, 3.0, 7.0, 6.4], border: 'single', sz: 9, pad: 30 }));
    return DX.build({ body: P.join(''), title: YEAR() + ' 행사계획', defaultSz: 9, sect: { w: 8.5, h: 11, margins: [0.6, 0.6, 0.6, 0.6] } });
  }

  function exportCSV() {
    const rows = eventsFiltered();
    const head = ['월', '날짜', '교회행사', '교회학교'];
    const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const csv = '\uFEFF' + [head].concat(rows.map(r => [r.month, r.date, r.event, r.school])).map(r => r.map(q).join(',')).join('\r\n');
    window.CPC.download(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'CPC_' + YEAR() + '행사계획.csv');
    window.CPC.toast('CSV를 저장했습니다', 'ok');
  }
  function officerCSV() {
    const o = odata();
    const q = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const rows = [['연도', '직분', '성명', '연말확인', '비고']];
    o.offices.forEach(office => o.people.forEach(p => {
      if (p.office === office) rows.push([o.year, office, p.name, p.status, p.note]);
    }));
    const csv = '\uFEFF' + rows.map(r => r.map(q).join(',')).join('\r\n');
    window.CPC.download(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'CPC_' + o.year + '제직명단.csv');
    window.CPC.toast('CSV를 저장했습니다', 'ok');
  }
  function officerXLSX() {
    const o = odata();
    const rows = [['연도', '직분', '성명', '연말확인', '비고']];
    o.offices.forEach(office => o.people.forEach(p => {
      if (p.office === office) rows.push([o.year, office, p.name, p.status, p.note]);
    }));
    window.CPC.xlsx([{ name: '제직명단', rows }], 'CPC_' + o.year + '제직명단.xlsx');
  }

  /* ── 등록 ─────────────────────────────────── */
  window.CPC.register({
    id: 'admin', icon: '📅', name: '연말·연간 행정', pageCls: 'pg-portrait',
    tabs: [
      { id: 'event', label: '행사계획표' },
      { id: 'committee', label: '위원회 조정' },
      { id: 'officer', label: '제직 확인' },
      { id: 'teacher', label: '교사 임명' },
      { id: 'choir', label: '찬양대 임명' }
    ],
    hint: '해마다 되풀이되는 행사·조직·제직·임명을 고칩니다.',
    promoteOver65: promoteDeaconsOver65,
    previewTitle(sub) {
      return { event: '행사계획표', committee: '위원회 조직', officer: '제직 명단', teacher: '교사 임명', choir: '찬양대 임명' }[sub.id];
    },
    editor(sub) {
      if (sub.id === 'committee') return editorCommittee();
      if (sub.id === 'officer') return editorOfficer();
      if (sub.id === 'teacher') return editorTeacher();
      if (sub.id === 'choir') return editorChoir();
      return editorEvent();
    },
    preview(sub) {
      if (sub.id === 'committee') return previewCommittee();
      if (sub.id === 'officer') return officerPages();
      if (sub.id === 'teacher') return previewTeacher();
      if (sub.id === 'choir') return choirPages();
      return previewEvent();
    },
    pdfName(sub) {
      const y = sub.id === 'officer' ? (get('admin.officers.year') || YEAR()) : sub.id === 'choir' ? (get('admin.choir.year') || YEAR()) : YEAR();
      return 'CPC_' + y + ({ event: '행사계획표', committee: '위원회조직', officer: '제직명단', teacher: '교사임명', choir: '찬양대임명' }[sub.id] || '행정');
    },
    docxName(sub) { return this.pdfName(sub); },
    docx(sub) { return docxByTab(sub); },
    action(act, btn) {
      const d = (btn && btn.dataset) || {};
      const gi = d.g != null ? parseInt(d.g, 10) : -1;
      const ci = d.c != null ? parseInt(d.c, 10) : -1;
      const bi = d.b != null ? parseInt(d.b, 10) : -1;
      const mi = d.m != null ? parseInt(d.m, 10) : -1;
      const ti = d.t != null ? parseInt(d.t, 10) : -1;
      const pi = d.p != null ? parseInt(d.p, 10) : -1;
      const li = d.l != null ? parseInt(d.l, 10) : -1;

      /* ── 연도 1년 이동 (▼ 1년 전 / ▲ 1년 후) ── */
      if (act === 'yearStep') {
        const path = d.ypath || 'admin.year';
        const cur = parseInt(get(path), 10) || 2026;
        const step = parseInt(d.d, 10) || 0;
        const next = String(cur + step);
        window.CPC.set(path, next);
        if (path === 'admin.year') applyYear(next);
        save0();
        return true;
      }

      /* ── 위원회 카드 ── */
      const T = () => ctree();
      const grp = (t, i) => (t.groups || [])[i];
      const cmm = (t, g, c) => ((t.groups || [])[g] || { committees: [] }).committees[c];
      const blk = (t, g, c, b) => (cmm(t, g, c).blocks || [])[b];
      let t2;
      if (act === 'ctTextOn') { t2 = T(); t2.textMode = true; return true; }
      if (act === 'ctTextOff') { t2 = T(); t2.textMode = false; delete get('admin').ctree; set('admin.ctree', Object.assign(parseCommittees(get('admin.committees') || []), { textMode: false, src: hashLines(get('admin.committees') || []) })); return true; }
      if (act === 'ctGroupAdd') {
        t2 = T();
        t2.groups.push({ title: '제' + (t2.groups.length + 1) + '위원회', head: '', committees: [], extras: [] });
        syncCommittees(t2); return true;
      }
      if (act === 'ctGroupDel' && gi >= 0) {
        t2 = T();
        if (!window.confirm('이 위원회 묶음과 그 안의 팀·이름을 모두 지울까요?')) return false;
        t2.groups.splice(gi, 1); syncCommittees(t2); return true;
      }
      if ((act === 'ctGroupUp' || act === 'ctGroupDown') && gi >= 0) {
        t2 = T();
        const to = act === 'ctGroupUp' ? gi - 1 : gi + 1;
        if (to < 0 || to >= t2.groups.length) return false;
        const x = t2.groups.splice(gi, 1)[0]; t2.groups.splice(to, 0, x); syncCommittees(t2); return true;
      }
      if (act === 'ctCommAdd' && gi >= 0) {
        t2 = T();
        grp(t2, gi).committees.push({ title: '새 위원회', head: '', blocks: [] });
        syncCommittees(t2); return true;
      }
      if (act === 'ctCommDel' && gi >= 0 && ci >= 0) {
        t2 = T();
        if (!window.confirm('이 위원회를 지울까요?')) return false;
        grp(t2, gi).committees.splice(ci, 1); syncCommittees(t2); return true;
      }
      if ((act === 'ctCommUp' || act === 'ctCommDown') && gi >= 0 && ci >= 0) {
        t2 = T();
        const arr = grp(t2, gi).committees;
        const to = act === 'ctCommUp' ? ci - 1 : ci + 1;
        if (to < 0 || to >= arr.length) return false;
        const x = arr.splice(ci, 1)[0]; arr.splice(to, 0, x); syncCommittees(t2); return true;
      }
      if (act === 'ctTeamAdd' && gi >= 0 && ci >= 0) {
        t2 = T();
        cmm(t2, gi, ci).blocks.push({ t: 'team', title: '새 팀', members: [] });
        syncCommittees(t2); return true;
      }
      if (act === 'ctDescAdd' && gi >= 0 && ci >= 0) {
        t2 = T();
        cmm(t2, gi, ci).blocks.push({ t: 'desc', v: '' });
        syncCommittees(t2); return true;
      }
      if (act === 'ctBlockDel' && gi >= 0 && ci >= 0 && bi >= 0) {
        t2 = T();
        cmm(t2, gi, ci).blocks.splice(bi, 1); syncCommittees(t2); return true;
      }
      if ((act === 'ctBlockUp' || act === 'ctBlockDown') && gi >= 0 && ci >= 0 && bi >= 0) {
        t2 = T();
        const arr = cmm(t2, gi, ci).blocks;
        const to = act === 'ctBlockUp' ? bi - 1 : bi + 1;
        if (to < 0 || to >= arr.length) return false;
        const x = arr.splice(bi, 1)[0]; arr.splice(to, 0, x); syncCommittees(t2); return true;
      }
      if (act === 'ctMemAdd' && gi >= 0 && ci >= 0 && bi >= 0) {
        t2 = T();
        blk(t2, gi, ci, bi).members.push({ r: '', n: '' });
        syncCommittees(t2); return true;
      }
      if (act === 'ctMemDel' && mi >= 0) {
        t2 = T();
        blk(t2, gi, ci, bi).members.splice(mi, 1); syncCommittees(t2); return true;
      }

      /* ── 교사 카드 ── */
      const TT = () => ttree();
      const ttb = (t, b) => (t.blocks || [])[b];
      const bi2 = d.b != null ? parseInt(d.b, 10) : -1;
      const hi = d.h != null ? parseInt(d.h, 10) : -1;
      const ei = d.e != null ? parseInt(d.e, 10) : -1;
      let t3;
      if (act === 'ttTextOn') { t3 = TT(); t3.textMode = true; return true; }
      if (act === 'ttTextOff') {
        const arr = get('admin.teachers') || [];
        set('admin.ttree', Object.assign(parseTeachers(arr), { textMode: false, src: hashLines(arr) }));
        return true;
      }
      if (act === 'ttBlockAdd') {
        t3 = TT();
        t3.blocks.push({ title: '새 부서', heads: [], teachers: [], tas: [], extras: [] });
        syncTeachers(t3); return true;
      }
      if (act === 'ttBlockDel' && bi2 >= 0) {
        t3 = TT();
        if (!window.confirm('이 부서와 그 안의 교사·TA 이름을 모두 지울까요?')) return false;
        t3.blocks.splice(bi2, 1); syncTeachers(t3); return true;
      }
      if ((act === 'ttBlockUp' || act === 'ttBlockDown') && bi2 >= 0) {
        t3 = TT();
        const to = act === 'ttBlockUp' ? bi2 - 1 : bi2 + 1;
        if (to < 0 || to >= t3.blocks.length) return false;
        const x = t3.blocks.splice(bi2, 1)[0]; t3.blocks.splice(to, 0, x); syncTeachers(t3); return true;
      }
      if (act === 'ttHeadAdd' && bi2 >= 0) {
        t3 = TT();
        ttb(t3, bi2).heads.push({ r: '부장', n: '' }); syncTeachers(t3); return true;
      }
      if (act === 'ttHeadDel' && bi2 >= 0 && hi >= 0) {
        t3 = TT();
        ttb(t3, bi2).heads.splice(hi, 1); syncTeachers(t3); return true;
      }
      if (act === 'ttMemAdd' && bi2 >= 0) {
        t3 = TT();
        const k = d.k === 'tas' ? 'tas' : 'teachers';
        ttb(t3, bi2)[k].push(''); syncTeachers(t3); return true;
      }
      if (act === 'ttMemDel' && bi2 >= 0 && mi >= 0) {
        t3 = TT();
        const k = d.k === 'tas' ? 'tas' : 'teachers';
        ttb(t3, bi2)[k].splice(mi, 1); syncTeachers(t3); return true;
      }
      if (act === 'ttExtraAdd' && bi2 >= 0) {
        t3 = TT();
        ttb(t3, bi2).extras.push(''); syncTeachers(t3); return true;
      }
      if (act === 'ttExtraDel' && bi2 >= 0 && ei >= 0) {
        t3 = TT();
        ttb(t3, bi2).extras.splice(ei, 1); syncTeachers(t3); return true;
      }

      /* ── 2026 원본(암호문 속 초기값)으로 되돌리기 ── */
      if (act === 'restoreSeed') {
        const which = d.v;
        /* templates.js 의 SEED 에는 위원회·교사만 있으므로, 제직·찬양대는 암호문 원본(_seed_data)에서 */
        const s1 = (window.CPC_SEED || {}).admin || {};
        const s2 = window.CPC_SEED_DATA || {};   /* _seed_data 는 평평한 구조 */
        const seed = {
          committees: s1.committees || s2.committees || [],
          teachers: s1.teachers || s2.teachers || [],
          officers: s1.officers || s2.officers || null,
          choir: s1.choir || s2.choir || null
        };
        const label = { committee: '위원회 조직', teacher: '교사 임명', officer: '제직 명단', choir: '찬양대 임명' }[which] || '';
        if (!label) return false;
        if (!window.confirm('「2026 원본 문서」의 ' + label + '(으)로 되돌릴까요?\n이 화면에서 고친 내용은 지워집니다.')) return false;
        if (which === 'committee') {
          const arr = clone(seed.committees || []);
          set('admin.committees', arr);
          set('admin.ctree', Object.assign(parseCommittees(arr), { textMode: false, src: hashLines(arr) }));
        } else if (which === 'teacher') {
          const arr = clone(seed.teachers || []);
          set('admin.teachers', arr);
          set('admin.ttree', Object.assign(parseTeachers(arr), { textMode: false, src: hashLines(arr) }));
        } else if (which === 'officer') {
          const keep = get('admin.officers') || {};
          const fr = clone(seed.officers || {});
          if (keep.year) fr.year = keep.year;
          if (keep.office && (fr.offices || []).indexOf(keep.office) >= 0) fr.office = keep.office;
          fr.status = 'all'; fr.q = '';
          set('admin.officers', fr);
        } else if (which === 'choir') {
          const keep = get('admin.choir') || {};
          const ch = clone(seed.choir || {});
          if (keep.year) ch.year = keep.year;
          set('admin.choir', ch);
        }
        save0();
        window.CPC.toast(label + ' — 2026 원본으로 되돌렸습니다', 'ok');
        return true;
      }

      /* ── 제직 ── */
      const o = () => odata();
      if (act === 'oOffice') { const O = o(); O.office = d.v; save0(); return true; }
      if (act === 'oStatus') { const O = o(); O.status = d.v; save0(); return true; }
      if (act === 'oSet' && d.index != null) {
        const O = o(); const i = parseInt(d.index, 10);
        if (O.people[i]) O.people[i].status = d.v; save0(); return true;
      }
      if (act === 'oAdd') {
        const O = o();
        O.people.push({ id: uid('of'), office: d.v || O.office, name: '', status: '유지', note: '' });
        O.office = d.v || O.office;
        save0(); return true;
      }
      if (act === 'oBulkFill' || act === 'oBulkAppend') {
        const box = document.getElementById('offBulk');
        const parsed = parseOfficerBulk(box ? box.value : '', o().offices);
        if (!parsed.length) { window.CPC.toast('붙여넣은 명단에서 이름을 찾지 못했습니다', 'err', 2800); return false; }
        const O = o();
        const added = parsed.map(p => ({ id: uid('of'), office: p.office, name: p.name, status: p.status || '유지', note: p.note || '' }));
        O.people = (act === 'oBulkFill') ? added : O.people.concat(added);
        save0();
        window.CPC.toast(added.length + '명을 ' + (act === 'oBulkFill' ? '명단으로 채웠습니다' : '추가했습니다'), 'ok');
        return true;
      }
      if (act === 'oCSV') { officerCSV(); return true; }
      if (act === 'oXLSX') { officerXLSX(); return true; }
      if (act === 'oPromote65') {
        const O = o();
        const moved = promoteDeaconsOver65(O, true);
        if (!moved.length) window.CPC.toast('만 65세 이상 안수집사가 없습니다 (생년월일이 있는 분만 판별합니다)', '', 3200);
        else window.CPC.toast('만 65세 이상 안수집사 ' + moved.length + '명(' + moved.join(', ') +
          ')을 은퇴안수집사로 이동했습니다', 'ok', 5000);
        return true;
      }

      /* ── 찬양대 ── */
      const C = () => cdata();
      if (act === 'chTeamAdd') {
        const ch = C();
        ch.teams.push({ id: uid('ct'), name: '새 찬양대', leaders: [{ r: '지휘', n: '' }, { r: '반주', n: '' }, { r: '대장', n: '' }, { r: '총무', n: '' }], parts: partTpl() });
        save0(); return true;
      }
      if (act === 'chTeamDel' && ti >= 0) {
        const ch = C();
        if (!window.confirm('이 찬양대를 지울까요?')) return false;
        ch.teams.splice(ti, 1); save0(); return true;
      }
      if ((act === 'chTeamUp' || act === 'chTeamDown') && ti >= 0) {
        const ch = C();
        const to = act === 'chTeamUp' ? ti - 1 : ti + 1;
        if (to < 0 || to >= ch.teams.length) return false;
        const x = ch.teams.splice(ti, 1)[0]; ch.teams.splice(to, 0, x); save0(); return true;
      }
      if (act === 'chLeaderAdd' && ti >= 0) { C().teams[ti].leaders.push({ r: '', n: '' }); save0(); return true; }
      if (act === 'chLeaderDel' && ti >= 0 && li >= 0) { C().teams[ti].leaders.splice(li, 1); save0(); return true; }
      if (act === 'chPartAdd' && ti >= 0) { C().teams[ti].parts.push({ name: '', members: [] }); save0(); return true; }
      if (act === 'chPartDel' && ti >= 0 && pi >= 0) { C().teams[ti].parts.splice(pi, 1); save0(); return true; }
      if (act === 'chMemAdd' && ti >= 0 && pi >= 0) { C().teams[ti].parts[pi].members.push(''); save0(); return true; }
      if (act === 'chMemDel' && ti >= 0 && pi >= 0 && mi >= 0) { C().teams[ti].parts[pi].members.splice(mi, 1); save0(); return true; }
      if (act === 'chBulkFill' || act === 'chBulkAppend') {
        const box = document.getElementById('choirBulk');
        const parsed = parseChoirBulk(box ? box.value : '');
        if (!parsed.length) { window.CPC.toast('붙여넣은 내용에서 찬양대를 찾지 못했습니다', 'err', 2800); return false; }
        const ch = C();
        parsed.forEach(p => {
          const found = ch.teams.filter(t => t.name === p.name)[0];
          if (act === 'chBulkFill' && found) {
            if (p.leaders.length) found.leaders = p.leaders;
            if (p.parts.length) found.parts = p.parts;
          } else {
            ch.teams.push({ id: uid('ct'), name: p.name || '새 찬양대', leaders: p.leaders.length ? p.leaders : [], parts: p.parts.length ? p.parts : partTpl() });
          }
        });
        save0();
        window.CPC.toast('찬양대 ' + parsed.length + '팀을 ' + (act === 'chBulkFill' ? '채웠습니다' : '추가했습니다'), 'ok');
        return true;
      }

      /* ── 행사 ── */
      if (act === 'csvEvents') { exportCSV(); return true; }
      if (act === 'xlsxEvents') {
        const rows = eventsFiltered();
        window.CPC.xlsx([{ name: '행사계획', rows: [['월', '날짜', '교회행사', '교회학교']].concat(rows.map(r => [r.month, r.date, r.event, r.school])) }], 'CPC_' + YEAR() + '행사계획.xlsx');
        return true;
      }
      return false;
    }
  });
  function save0() { try { window.CPC.save(); } catch (e) { } }

  function parseOfficerBulk(text, offices) {
    const out = [];
    let cur = '';
    const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
    const matchOffice = (s) => {
      const t = norm(s);
      if (!t) return '';
      const direct = offices.filter(o => t === o)[0];
      if (direct) return direct;
      /* ‘은퇴안수집사 (12명)’처럼 뒤에 인원이 붙어도 가장 긴 직분 이름으로 맞춘다 */
      const tflat = t.replace(/\s/g, '');
      const hits = offices.filter(o => tflat.indexOf(o.replace(/\s/g, '')) >= 0 ||
        (tflat.length >= 2 && o.replace(/\s/g, '').indexOf(tflat) >= 0));
      if (!hits.length) return '';
      hits.sort((a, b) => b.length - a.length);
      return hits[0];
    };
    let started = false;
    String(text || '').split('\n').forEach(raw => {
      let line = raw.replace(/\t/g, ' ').trim();
      if (!line) return;
      const br = line.match(/^\[([^\]]+)\]\s*(.*)$/);
      if (br) {
        let of = '';
        if (/[,、]/.test(br[1])) {
          const parts2 = br[1].split(/[,、]/);
          const of2 = matchOffice(parts2[0]);
          if (of2) { of = of2; line = parts2.slice(1).join(',').trim() + (br[2] ? ', ' + br[2].trim() : ''); }
        }
        if (!of) { of = matchOffice(br[1]); line = br[2].trim(); }
        if (of) { cur = of; started = true; }
        if (!line) return;
      }
      if (!started) {
        const of0 = matchOffice(line);
        if (of0 && !/[,、]/.test(line)) { cur = of0; started = true; return; }
        if (!of0) return; /* 첫 직분 머리글 전의 문서 제목 줄 */
      }
      const cm = line.match(/^([^,:：]{2,14})[,:：]\s*(.+)$/);
      if (cm && matchOffice(cm[1])) {
        cur = matchOffice(cm[1]);
        line = cm[2];
      } else if (/[:：]/.test(line) && !/^\s*\(/.test(line)) {
        /* 직분 이름이 아닌 머리글(예: ‘제직서기: …’)은 사람으로 읽지 않는다 */
        return;
      }
      const of = cur || offices[0];
      line.split(/[,、]/).forEach(name => {
        const n = norm(name);
        if (!n) return;
        if (matchOffice(n) && n.length <= 10) return;
        out.push({ office: of, name: n });
      });
    });
    return out;
  }

  /* 제직·찬양대 입력은 core의 공통 입력 처리로 저장되고, 미리보기는 자동으로 다시 그려진다.
     위원회 카드 입력은 줄 배열로 바로 옮겨 적는다. */
  document.addEventListener('input', function (e) {
    const el = e.target;
    if (!el || !el.dataset || !el.dataset.path) return;
    const p = el.dataset.path;
    if (p === 'admin.committees') { delete (window.CPC.S.data.admin || {}).ctree; return; }
    if (p === 'admin.teachers') { delete (window.CPC.S.data.admin || {}).ttree; return; }
    if (p.indexOf('admin.ttree.') === 0) {
      window.CPC.set(p, el.value);
      const TT = get('admin.ttree');
      if (TT && window.CPC.S.data.admin) {
        const arr = serializeTeachers(TT);
        window.CPC.S.data.admin.teachers = arr;
        TT.src = hashLines(arr);
      }
      return;
    }
    if (p.indexOf('admin.ctree.') !== 0 && p !== 'admin.year' && p !== 'admin.officers.year' && p !== 'admin.choir.year') return;
    const v = el.type === 'checkbox' ? el.checked : el.value;
    window.CPC.set(p, v);
    if (p === 'admin.year') applyYear(v);
    if (p.indexOf('admin.ctree.') === 0) {
      const T = get('admin.ctree');
      if (T) {
        const arr = serializeCommittees(T);
        window.CPC.S.data.admin.committees = arr;
        T.src = hashLines(arr);
      }
    }
  }, true);
})();
