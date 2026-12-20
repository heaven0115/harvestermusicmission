/* =====================================================================
   세리토스장로교회 교적부 — 성도 사진 등록 (directory/photo-submit/)
   · 로그인 없이 이름 · 전화번호 뒷 4자리 · 사진을 제출합니다.
   · 사진은 240px 정사각 JPEG(품질 0.72) dataURL 로 줄여서 올립니다.
   · Supabase anon 은 INSERT 만 가능하고, 교적부 명단은 이 페이지에서 불러오지 않습니다.
   ===================================================================== */
(function () {
  'use strict';

  var SB_URL = 'https://ucjatlhehtxsynvjvrwb.supabase.co';
  var SB_KEY = 'sb_publishable_Mbq-EqecF3uvYA3XBj8JHw_SpRd4gpD';
  var TABLE_URL = SB_URL + '/rest/v1/directory_photo_submissions';
  var PHOTO_SIDE = 240;
  var PHOTO_QUALITY = 0.72;
  var MAX_SOURCE_BYTES = 25 * 1024 * 1024;

  var $ = function (id) { return document.getElementById(id); };
  var formCard = $('formCard'), doneCard = $('doneCard'), form = $('photoForm');
  var nameEl = $('memberName'), phoneEl = $('phoneLast4');
  var preview = $('preview'), msgEl = $('formMsg'), submitBtn = $('submitBtn');
  var fileLibrary = $('fileLibrary'), fileCamera = $('fileCamera');
  var doneMsg = $('doneMsg'), againBtn = $('againBtn');

  var state = { dataUrl: '', busy: false, processing: false };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function setMsg(t, kind) {
    msgEl.textContent = t || '';
    msgEl.className = 'form-msg' + (kind ? ' ' + kind : '');
  }
  function cleanName() {
    return String(nameEl.value || '').replace(/\s+/g, ' ').trim();
  }
  function cleanLast4() {
    return String(phoneEl.value || '').replace(/[^0-9]/g, '').slice(0, 4);
  }
  function updateButton() {
    var ok = !!cleanName() && !!state.dataUrl && !state.busy && !state.processing;
    submitBtn.disabled = !ok;
    submitBtn.textContent = state.busy ? '올리는 중…' : (state.processing ? '사진 준비 중…' : '사진 올리기');
  }

  /* ---------- 이미지 처리: EXIF 방향 보정 + 240px 정사각 JPEG ---------- */
  function drawToDataUrl(source, w, h) {
    var side = Math.min(w, h);
    if (!side) throw new Error('empty');
    var sx = Math.round((w - side) / 2), sy = Math.round((h - side) / 2);
    var c = document.createElement('canvas');
    c.width = PHOTO_SIDE; c.height = PHOTO_SIDE;
    var g = c.getContext('2d');
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, PHOTO_SIDE, PHOTO_SIDE);
    g.drawImage(source, sx, sy, side, side, 0, 0, PHOTO_SIDE, PHOTO_SIDE);
    var q = PHOTO_QUALITY;
    var data = c.toDataURL('image/jpeg', q);
    while (data.length > 240000 && q > 0.4) {
      q -= 0.08;
      data = c.toDataURL('image/jpeg', q);
    }
    if (!data || data.indexOf('data:image/jpeg;base64,') !== 0) throw new Error('encode');
    return data;
  }
  function loadViaImage(file) {
    return new Promise(function (resolve, reject) {
      var url = null;
      try { url = URL.createObjectURL(file); } catch (e) { reject(e); return; }
      var img = new Image();
      img.onload = function () {
        try {
          var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
          var data = drawToDataUrl(img, w, h);
          try { URL.revokeObjectURL(url); } catch (e2) {}
          resolve(data);
        } catch (e) {
          try { URL.revokeObjectURL(url); } catch (e2) {}
          reject(e);
        }
      };
      img.onerror = function () {
        try { URL.revokeObjectURL(url); } catch (e2) {}
        reject(new Error('decode'));
      };
      img.decoding = 'async';
      img.src = url;
    });
  }
  async function shrinkImage(file) {
    /* createImageBitmap(..., {imageOrientation:'from-image'}) 는 JPEG EXIF 방향을 반영해 디코딩합니다.
       지원하지 않는 브라우저에서는 <img> 로 불러와(요즘 브라우저는 EXIF 방향을 자동 반영) 같은 방식으로 그립니다. */
    if (typeof window.createImageBitmap === 'function') {
      try {
        var bmp = await window.createImageBitmap(file, { imageOrientation: 'from-image' });
        try {
          var data = drawToDataUrl(bmp, bmp.width, bmp.height);
          if (bmp.close) bmp.close();
          return data;
        } catch (e) {
          if (bmp.close) bmp.close();
          throw e;
        }
      } catch (e1) {
        /* 아래 <img> 경로로 다시 시도 */
      }
    }
    return loadViaImage(file);
  }
  function showPreview(dataUrl) {
    preview.innerHTML = '';
    var img = document.createElement('img');
    img.src = dataUrl;
    img.alt = '고른 사진 미리보기';
    preview.appendChild(img);
    preview.classList.add('has-img');
  }
  function clearPreview() {
    preview.classList.remove('has-img');
    preview.innerHTML = '<span class="preview-empty">사진을<br>올려 주세요</span>';
  }

  function processFile(file) {
    if (!file) return;
    var typeOk = /^image\//i.test(file.type || '') ||
      /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(file.name || '');
    if (!typeOk) { setMsg('사진 파일을 골라 주세요.'); return; }
    if (file.size > MAX_SOURCE_BYTES) { setMsg('사진이 너무 큽니다. 25MB 이하 사진을 골라 주세요.'); return; }
    state.processing = true;
    state.dataUrl = '';
    updateButton();
    setMsg('사진을 준비하고 있습니다…', 'info');
    shrinkImage(file).then(function (data) {
      state.processing = false;
      state.dataUrl = data;
      showPreview(data);
      setMsg('사진이 준비되었습니다. 아래 [사진 올리기]를 눌러 주세요.', 'ok');
      updateButton();
    }).catch(function () {
      state.processing = false;
      state.dataUrl = '';
      clearPreview();
      setMsg('이 사진은 열 수 없습니다. 다른 사진으로 다시 골라 주세요.');
      updateButton();
    });
  }

  /* ---------- events ---------- */
  nameEl.addEventListener('input', function () { if (msgEl.className.indexOf('ok') >= 0) setMsg(''); updateButton(); });
  phoneEl.addEventListener('input', function () {
    var d = cleanLast4();
    if (phoneEl.value !== d) phoneEl.value = d;
    setMsg('');
  });
  $('pickLibrary').addEventListener('click', function () {
    if (state.processing || state.busy) return;
    try { fileLibrary.value = ''; } catch (e) {}
    fileLibrary.click();
  });
  $('pickCamera').addEventListener('click', function () {
    if (state.processing || state.busy) return;
    try { fileCamera.value = ''; } catch (e) {}
    fileCamera.click();
  });
  fileLibrary.addEventListener('change', function () {
    var f = fileLibrary.files && fileLibrary.files[0];
    if (f) processFile(f);
  });
  fileCamera.addEventListener('change', function () {
    var f = fileCamera.files && fileCamera.files[0];
    if (f) processFile(f);
  });

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    if (state.busy || state.processing) return;
    var name = cleanName();
    var last4 = cleanLast4();
    if (!name) { setMsg('성함을 적어 주세요.'); nameEl.focus(); return; }
    if (name.length > 40) { setMsg('성함은 40자 이내로 적어 주세요.'); nameEl.focus(); return; }
    if (last4 && last4.length !== 4) { setMsg('전화번호 뒷 4자리를 숫자 4자리로 적어 주세요.'); phoneEl.focus(); return; }
    if (!state.dataUrl) { setMsg('사진을 먼저 골라 주세요.'); return; }

    state.busy = true;
    updateButton();
    setMsg('사진을 올리고 있습니다…', 'info');
    try {
      var res = await fetch(TABLE_URL, {
        method: 'POST',
        headers: {
          'apikey': SB_KEY,
          'Authorization': 'Bearer ' + SB_KEY,
          'Content-Type': 'application/json',
          'Prefer': 'return=minimal'
        },
        body: JSON.stringify({
          member_name: name,
          phone_last4: last4,
          photo_data_url: state.dataUrl
        })
      });
      if (!res.ok) {
        var detail = '';
        try { detail = await res.text(); } catch (e2) {}
        throw new Error('http:' + res.status + ':' + detail.slice(0, 200));
      }
      state.busy = false;
      showDone(name);
    } catch (err) {
      state.busy = false;
      updateButton();
      setMsg('사진을 올리지 못했습니다. 인터넷 연결을 확인하시고 다시 한 번 눌러 주세요.');
    }
  });

  function showDone(name) {
    doneMsg.innerHTML = '<b>' + esc(name) + '</b> 님 사진이 교적부로 전달되었습니다.<br>담당 교역자가 확인한 뒤 교적부에 반영합니다.';
    formCard.hidden = true;
    doneCard.hidden = false;
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
  }
  againBtn.addEventListener('click', function () {
    state.dataUrl = '';
    state.busy = false;
    state.processing = false;
    nameEl.value = '';
    phoneEl.value = '';
    try { fileLibrary.value = ''; } catch (e) {}
    try { fileCamera.value = ''; } catch (e) {}
    clearPreview();
    setMsg('');
    updateButton();
    doneCard.hidden = true;
    formCard.hidden = false;
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
    setTimeout(function () { try { nameEl.focus(); } catch (e) {} }, 60);
  });

  updateButton();
})();
