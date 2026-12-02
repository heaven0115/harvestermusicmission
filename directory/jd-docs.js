(function () {
  'use strict';

  /* ============================================================
     하베스터 교적부 — 전도회 양식 (매년 수정 · PDF · Word · 인쇄)
     ============================================================ */

  var LS_KEY = 'harvester_jd_docs_v1';

  // 회장단 이름은 공개 저장소에 두지 않습니다.
  // 잠금을 풀 때 같은 비밀번호로 푼 officers.enc.json(jd2026)이 setEncryptedDefaults()로 들어옵니다.
  var DEFAULT_ROWS = [];
  var ENC_DEFAULTS = null;

  function cloneDefault() {
    return {
      title: '2026전도회 연령 및 회장단',
      rows: DEFAULT_ROWS.map(function (r) {
        return { group: r.group, years: r.years, chair: r.chair, vice: r.vice, pastor: r.pastor };
      }),
      badge: '1전도회 회장',
      name: '',
      nameSize: 108
    };
  }

  function cloneObj(o) { return JSON.parse(JSON.stringify(o)); }

  function defaultsNow() {
    return ENC_DEFAULTS ? cloneObj(ENC_DEFAULTS) : cloneDefault();
  }

  // 잠금 해제 후 불러온 jd2026 기본값을 메모리에만 담아 둡니다(저장소에는 쓰지 않음).
  function setEncryptedDefaults(jd2026) {
    if (!jd2026 || !Array.isArray(jd2026.rows)) return;
    ENC_DEFAULTS = {
      title: String(jd2026.title || '2026전도회 연령 및 회장단'),
      rows: jd2026.rows.map(function (r) {
        return {
          group: String(r.group || ''),
          years: String(r.years || ''),
          chair: String(r.chair || ''),
          vice: String(r.vice || ''),
          pastor: String(r.pastor || '')
        };
      }),
      badge: String(jd2026.badge || '1전도회 회장'),
      name: String(jd2026.name || ''),
      nameSize: Number(jd2026.nameSize) || 108
    };
    var saved = null;
    try { saved = localStorage.getItem(LS_KEY); } catch (e) {}
    if (!saved || !state.rows || !state.rows.length) {
      state = cloneObj(ENC_DEFAULTS);
      var box = document.getElementById('v-jdform');
      if (containerRef && box && box.classList.contains('on')) render(containerRef);
    }
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (!raw) return cloneDefault();
      var obj = JSON.parse(raw);
      if (!obj || !Array.isArray(obj.rows) || !obj.rows.length) return cloneDefault();
      return {
        title: String(obj.title || '2026전도회 연령 및 회장단'),
        rows: obj.rows.map(function (r) {
          return {
            group: String(r.group || ''),
            years: String(r.years || ''),
            chair: String(r.chair || ''),
            vice: String(r.vice || ''),
            pastor: String(r.pastor || '')
          };
        }),
        badge: String(obj.badge || '1전도회 회장'),
        name: String(obj.name || ''),
        nameSize: Number(obj.nameSize) || 108
      };
    } catch (e) {
      return cloneDefault();
    }
  }

  var state = loadState();
  var host = {};
  var busy = false;
  var bound = false;
  var containerRef = null;
  var logoCache = {};

  function saveState() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function xmlEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c];
    });
  }

  function toast(msg) {
    if (host.toast) host.toast(msg);
  }

  function isStandalone() {
    if (host.isStandaloneApp) return host.isStandaloneApp();
    return !!(window.navigator.standalone ||
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches));
  }

  function ymd() {
    var d = new Date();
    var p = function (n) { return n < 10 ? '0' + n : '' + n; };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  /* ---------- Asset loading ---------- */
  function loadAssetBytes(path) {
    if (logoCache[path]) return Promise.resolve(logoCache[path]);
    return fetch(path, { cache: 'force-cache' }).then(function (r) {
      if (!r.ok) throw new Error('Asset load failed: ' + path);
      return r.arrayBuffer();
    }).then(function (buf) {
      var u8 = new Uint8Array(buf);
      logoCache[path] = u8;
      return u8;
    });
  }

  function bytesToDataUrl(u8, mime) {
    var bin = '';
    for (var i = 0; i < u8.length; i += 8192) {
      bin += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
    }
    return 'data:' + mime + ';base64,' + btoa(bin);
  }

  /* ---------- Minimal ZIP (Store + CRC32) for DOCX ---------- */
  var CRC_TABLE = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function utf8(str) { return new TextEncoder().encode(str); }

  function concatU8(arrays) {
    var total = 0, i;
    for (i = 0; i < arrays.length; i++) total += arrays[i].length;
    var out = new Uint8Array(total), off = 0;
    for (i = 0; i < arrays.length; i++) { out.set(arrays[i], off); off += arrays[i].length; }
    return out;
  }

  function buildZip(files) {
    var d = new Date();
    var time = ((d.getHours() & 31) << 11) | ((d.getMinutes() & 63) << 5) | (Math.floor(d.getSeconds() / 2) & 31);
    var date = (((d.getFullYear() - 1980) & 127) << 9) | (((d.getMonth() + 1) & 15) << 5) | (d.getDate() & 31);
    var chunks = [], central = [], offset = 0;

    files.forEach(function (f) {
      var name = utf8(f.name);
      var data = f.data instanceof Uint8Array ? f.data : utf8(String(f.data));
      var crc = crc32(data);
      var local = new Uint8Array(30 + name.length);
      var lv = new DataView(local.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);
      lv.setUint16(8, 0, true);
      lv.setUint16(10, time, true);
      lv.setUint16(12, date, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, data.length, true);
      lv.setUint32(22, data.length, true);
      lv.setUint16(26, name.length, true);
      lv.setUint16(28, 0, true);
      local.set(name, 30);
      chunks.push(local, data);

      var cd = new Uint8Array(46 + name.length);
      var cv = new DataView(cd.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, 0, true);
      cv.setUint16(12, time, true);
      cv.setUint16(14, date, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, data.length, true);
      cv.setUint32(24, data.length, true);
      cv.setUint16(28, name.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      cd.set(name, 46);
      central.push(cd);
      offset += local.length + data.length;
    });

    var cdBytes = concatU8(central);
    var end = new Uint8Array(22);
    var ev = new DataView(end.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, cdBytes.length, true);
    ev.setUint32(16, offset, true);
    ev.setUint16(20, 0, true);
    return concatU8(chunks.concat([cdBytes, end]));
  }

  /* ---------- Print / PDF Sheet HTML ---------- */
  function tableSheetHTML(logoDataUrl) {
    var rowsHtml = state.rows.map(function (r) {
      var viceLines = String(r.vice || '').split(/\r?\n/).map(esc).join('<br>');
      return '<tr>' +
        '<td>' + esc(r.group) + '</td>' +
        '<td>' + esc(r.years) + '</td>' +
        '<td>' + esc(r.chair) + '</td>' +
        '<td>' + viceLines + '</td>' +
        '<td>' + esc(r.pastor) + '</td>' +
      '</tr>';
    }).join('');
    return '<div class="jdp-page jdp-table-page">' +
      '<div class="jdp-title-wrap"><span class="jdp-title">' + esc(state.title) + '</span></div>' +
      '<table class="jdp-tbl">' +
        '<thead><tr><th>전도회</th><th>년도</th><th>회장</th><th>부회장</th><th>담당교역자</th></tr></thead>' +
        '<tbody>' + rowsHtml + '</tbody>' +
      '</table>' +
      '<div class="jdp-logo-row">' +
        (logoDataUrl ? '<img src="' + logoDataUrl + '" alt="세리토스장로교회" class="jdp-logo">' : '') +
      '</div>' +
    '</div>';
  }

  function nameFontSizeFor(text, base) {
    var len = String(text || '').replace(/\s+/g, '').length;
    var sz = Number(base) || 108;
    if (len >= 9) sz = Math.min(sz, 68);
    else if (len >= 7) sz = Math.min(sz, 82);
    else if (len === 6) sz = Math.min(sz, 94);
    return sz;
  }

  function plateSheetHTML(badge, name, nameSize, whiteLogoUrl) {
    var fsz = nameFontSizeFor(name, nameSize);
    return '<div class="jdp-page jdp-plate-page">' +
      '<div class="jdp-plate-inner">' +
        '<div class="jdp-bar-top"></div>' +
        '<div class="jdp-plate-mid">' +
          '<div class="jdp-badge">' + esc(badge) + '</div>' +
          '<div class="jdp-name" style="font-size:' + fsz + 'px">' + esc(name) + '</div>' +
        '</div>' +
        '<div class="jdp-bar-bot">' +
          (whiteLogoUrl ? '<img src="' + whiteLogoUrl + '" alt="세리토스장로교회" class="jdp-wlogo">' : '') +
        '</div>' +
      '</div>' +
    '</div>';
  }

  function getAllChairPlates() {
    return state.rows.map(function (r, idx) {
      var m = String(r.group || '').match(/^\s*(\d+)/);
      var num = m ? m[1] : String(idx + 1);
      return {
        badge: num + '전도회 회장',
        name: String(r.chair || '').replace(/\s+/g, '') || '미정'
      };
    });
  }

  function getAllVicePlates() {
    var list = [];
    state.rows.forEach(function (r, idx) {
      var m = String(r.group || '').match(/^\s*(\d+)/);
      var num = m ? m[1] : String(idx + 1);
      String(r.vice || '').split(/\r?\n/).forEach(function (ln) {
        var clean = ln.replace(/\s+/g, '');
        if (clean) {
          list.push({ badge: num + '전도회 부회장', name: clean });
        }
      });
    });
    return list;
  }

  /* ---------- Save / Share helpers ---------- */
  function saveBlob(blob, filename, mime) {
    var file = null;
    try { file = new File([blob], filename, { type: mime }); } catch (e) { file = null; }
    if (isStandalone() && file && navigator.share && navigator.canShare) {
      try {
        if (navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], title: filename }).then(function () {
            toast('파일을 내보냈습니다 · ' + filename);
          }, function (err) {
            if (err && err.name === 'AbortError') return;
            triggerDownload(blob, filename);
          });
          return;
        }
      } catch (e) {}
    }
    triggerDownload(blob, filename);
  }

  function triggerDownload(blob, filename) {
    try {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = filename; a.rel = 'noopener';
      document.body.appendChild(a); a.click();
      setTimeout(function () {
        if (a.parentNode) a.parentNode.removeChild(a);
        URL.revokeObjectURL(url);
      }, 4000);
      toast('저장했습니다 · ' + filename);
    } catch (e) {
      toast('저장에 실패했습니다');
    }
  }

  /* ---------- PDF Export (US Letter Portrait) ---------- */
  function exportPdf(kind) {
    if (busy) { toast('변환 중입니다 — 잠시만 기다려 주세요'); return; }
    if (!host.ensurePdfLibs) { toast('PDF 도구를 찾을 수 없습니다'); return; }
    busy = true;
    var viceList = kind === 'viceAll' ? getAllVicePlates() : [];
    var label = kind === 'table' ? '전도회 연령 및 회장단 표' :
                (kind === 'plates9' ? '전도회 회장 명패 전체(9장)' :
                (kind === 'viceAll' ? ('전도회 부회장 명패 전체(' + viceList.length + '장)') : '전도회 명패'));
    var fname = kind === 'table' ? (state.title.replace(/[\\/:*?"<>|\s]+/g, '_') + '.pdf') :
                (kind === 'plates9' ? ('전도회_회장_명패_전체_' + ymd() + '.pdf') :
                (kind === 'viceAll' ? ('전도회_부회장_명패_전체_' + ymd() + '.pdf') :
                (String(state.badge + '_' + state.name).replace(/[\\/:*?"<>|\s]+/g, '_') + '.pdf')));

    if (host.openDlg) {
      host.openDlg('<h3>' + esc(label) + ' PDF</h3><p id="jdpMsg">Letter 세로 PDF를 만드는 중입니다…</p>' +
        '<div class="dlg-actions"><button class="ghost" data-dlg="close">닫기</button></div>');
    }

    var stage = document.createElement('div');
    stage.className = 'jdp-stage';
    var assetJobs = kind === 'table'
      ? loadAssetBytes('cpc-logo.jpeg').then(function (u8) { return bytesToDataUrl(u8, 'image/jpeg'); })
      : loadAssetBytes('cpc-logo-white.png').then(function (u8) { return bytesToDataUrl(u8, 'image/png'); });

    var canvases = [];
    Promise.all([host.ensurePdfLibs(), assetJobs]).then(function (res) {
      var logoUrl = res[1];
      if (kind === 'table') {
        stage.innerHTML = tableSheetHTML(logoUrl);
      } else if (kind === 'plates9') {
        stage.innerHTML = getAllChairPlates().map(function (p) {
          return plateSheetHTML(p.badge, p.name, state.nameSize, logoUrl);
        }).join('');
      } else if (kind === 'viceAll') {
        stage.innerHTML = viceList.map(function (p) {
          return plateSheetHTML(p.badge, p.name, state.nameSize, logoUrl);
        }).join('');
      } else {
        stage.innerHTML = plateSheetHTML(state.badge, state.name, state.nameSize, logoUrl);
      }
      document.body.appendChild(stage);

      var pages = stage.querySelectorAll('.jdp-page');
      var chain = Promise.resolve();
      for (var i = 0; i < pages.length; i++) {
        (function (el, idx, total) {
          chain = chain.then(function () {
            var m = document.getElementById('jdpMsg');
            if (m) m.textContent = 'PDF 생성 중… (' + (idx + 1) + '/' + total + '쪽)';
            return window.html2canvas(el, {
              scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false,
              width: 816, height: 1056, windowWidth: 1024, windowHeight: 1200, scrollX: 0, scrollY: 0
            }).then(function (c) { canvases.push(c); });
          });
        })(pages[i], i, pages.length);
      }
      return chain;
    }).then(function () {
      var JsPDF = window.jspdf.jsPDF;
      var pdf = new JsPDF({ unit: 'mm', format: 'letter', orientation: 'portrait', compress: true });
      for (var i = 0; i < canvases.length; i++) {
        if (i) pdf.addPage('letter', 'portrait');
        pdf.addImage(canvases[i].toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, 215.9, 279.4, 'jp' + i, 'FAST');
      }
      var blob = pdf.output('blob');
      if (stage.parentNode) stage.parentNode.removeChild(stage);
      busy = false;
      window.__JD_LAST_FILE__ = { blob: blob, name: fname, mime: 'application/pdf' };
      var kb = Math.round(blob.size / 1024);
      var sz = kb >= 1024 ? (kb / 1024).toFixed(1) + 'MB' : kb + 'KB';
      if (host.openDlg) {
        host.openDlg('<h3>' + esc(label) + ' PDF</h3>' +
          '<p>Letter 세로 <b>' + canvases.length + '쪽</b> (' + sz + ') PDF를 만들었습니다.</p>' +
          '<div class="dlg-actions"><button class="primary" data-dlg="jddownload">PDF 저장 / 공유</button>' +
          '<button class="ghost" data-dlg="close">닫기</button></div>');
      }
      if (!isStandalone()) saveBlob(blob, fname, 'application/pdf');
    })['catch'](function (err) {
      if (stage.parentNode) stage.parentNode.removeChild(stage);
      busy = false;
      toast('PDF 생성 오류: ' + (err && err.message ? err.message : '알 수 없음'));
    });
  }

  /* ---------- Print (Sync window.print in normal browser, PDF in standalone) ---------- */
  function printDoc(kind) {
    if (isStandalone()) {
      exportPdf(kind);
      return;
    }
    var area = document.getElementById('jd-print-area');
    if (!area) return;
    var assetJobs = kind === 'table'
      ? loadAssetBytes('cpc-logo.jpeg').then(function (u8) { return bytesToDataUrl(u8, 'image/jpeg'); })
      : loadAssetBytes('cpc-logo-white.png').then(function (u8) { return bytesToDataUrl(u8, 'image/png'); });

    assetJobs.then(function (logoUrl) {
      if (kind === 'table') {
        area.innerHTML = tableSheetHTML(logoUrl);
      } else if (kind === 'plates9') {
        area.innerHTML = getAllChairPlates().map(function (p) {
          return plateSheetHTML(p.badge, p.name, state.nameSize, logoUrl);
        }).join('');
      } else if (kind === 'viceAll') {
        area.innerHTML = getAllVicePlates().map(function (p) {
          return plateSheetHTML(p.badge, p.name, state.nameSize, logoUrl);
        }).join('');
      } else {
        area.innerHTML = plateSheetHTML(state.badge, state.name, state.nameSize, logoUrl);
      }
      document.body.classList.add('jd-printing');
      var done = false;
      function cleanup() {
        if (done) return;
        done = true;
        window.removeEventListener('afterprint', cleanup);
        document.removeEventListener('afterprint', cleanup);
        setTimeout(function () {
          document.body.classList.remove('jd-printing');
          area.innerHTML = '';
        }, 300);
      }
      window.addEventListener('afterprint', cleanup);
      document.addEventListener('afterprint', cleanup);
      try {
        window.print();
      } catch (e) {
        cleanup();
        exportPdf(kind);
      }
    });
  }

  /* ---------- Word (.docx) Export ---------- */
  function docxImageBlock(rId, cx, cy, name) {
    return '<w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">' +
      '<wp:extent cx="' + cx + '" cy="' + cy + '"/>' +
      '<wp:docPr id="1" name="' + xmlEsc(name) + '"/>' +
      '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">' +
        '<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
          '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
            '<pic:nvPicPr><pic:cNvPr id="0" name="' + xmlEsc(name) + '"/><pic:cNvPicPr/></pic:nvPicPr>' +
            '<pic:blipFill><a:blip r:embed="' + rId + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>' +
            '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm>' +
              '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>' +
          '</pic:pic>' +
        '</a:graphicData>' +
      '</a:graphic>' +
    '</wp:inline></w:drawing>';
  }

  function docxRun(text, opts) {
    opts = opts || {};
    var sz = (opts.pt || 13) * 2;
    var font = opts.font || '맑은 고딕';
    var color = opts.color ? '<w:color w:val="' + opts.color + '"/>' : '';
    var bold = opts.bold ? '<w:b/><w:bCs/>' : '';
    var u = opts.underline ? '<w:u w:val="single"/>' : '';
    var lines = String(text == null ? '' : text).split(/\r?\n/);
    var inner = lines.map(function (ln, idx) {
      return (idx ? '<w:br/>' : '') + '<w:t xml:space="preserve">' + xmlEsc(ln) + '</w:t>';
    }).join('');
    return '<w:r><w:rPr><w:rFonts w:ascii="' + font + '" w:eastAsia="' + font + '" w:hAnsi="' + font + '"/>' +
      bold + u + color + '<w:sz w:val="' + sz + '"/><w:szCs w:val="' + sz + '"/></w:rPr>' + inner + '</w:r>';
  }

  function exportDocx(kind) {
    if (busy) { toast('변환 중입니다 — 잠시만 기다려 주세요'); return; }
    busy = true;
    var fname = kind === 'table' ? (state.title.replace(/[\\/:*?"<>|\s]+/g, '_') + '.docx') :
                (kind === 'plates9' ? ('전도회_회장_명패_전체_' + ymd() + '.docx') :
                (kind === 'viceAll' ? ('전도회_부회장_명패_전체_' + ymd() + '.docx') :
                (String(state.badge + '_' + state.name).replace(/[\\/:*?"<>|\s]+/g, '_') + '.docx')));

    var assetPath = kind === 'table' ? 'cpc-logo.jpeg' : 'cpc-logo-white.png';
    var imgExt = kind === 'table' ? 'jpeg' : 'png';
    var imgMime = kind === 'table' ? 'image/jpeg' : 'image/png';
    var mediaName = 'word/media/logo.' + imgExt;

    loadAssetBytes(assetPath).then(function (imgBytes) {
      var bodyXml = '';
      if (kind === 'table') {
        var widths = [1750, 1750, 1950, 2250, 1960]; // total 9660 dxa (~6.7in inside 0.9in margins)
        var grid = widths.map(function (w) { return '<w:gridCol w:w="' + w + '"/>'; }).join('');
        var tblBorders = '<w:tblBorders>' +
          '<w:top w:val="double" w:sz="6" w:space="0" w:color="222222"/>' +
          '<w:bottom w:val="double" w:sz="6" w:space="0" w:color="222222"/>' +
          '<w:left w:val="single" w:sz="6" w:space="0" w:color="333333"/>' +
          '<w:right w:val="single" w:sz="6" w:space="0" w:color="333333"/>' +
          '<w:insideH w:val="single" w:sz="4" w:space="0" w:color="555555"/>' +
          '<w:insideV w:val="single" w:sz="4" w:space="0" w:color="555555"/>' +
        '</w:tblBorders>';

        function cellXml(txt, w, isHead) {
          var bBot = isHead ? '<w:tcBorders><w:bottom w:val="double" w:sz="6" w:space="0" w:color="222222"/></w:tcBorders>' : '';
          var pad = '<w:tcMar><w:top w:w="130" w:type="dxa"/><w:bottom w:w="130" w:type="dxa"/>' +
                    '<w:left w:w="90" w:type="dxa"/><w:right w:w="90" w:type="dxa"/></w:tcMar>';
          return '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' + bBot + pad +
            '<w:vAlign w:val="center"/></w:tcPr>' +
            '<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="0" w:after="0" w:line="276" w:lineRule="auto"/></w:pPr>' +
            docxRun(txt, { pt: isHead ? 13 : 12.5, bold: isHead }) + '</w:p></w:tc>';
        }

        var headRow = '<w:tr><w:trPr><w:tblHeader/></w:trPr>' +
          ['전도회', '년도', '회장', '부회장', '담당교역자'].map(function (h, i) {
            return cellXml(h, widths[i], true);
          }).join('') + '</w:tr>';

        var dataRows = state.rows.map(function (r) {
          return '<w:tr>' +
            cellXml(r.group, widths[0], false) +
            cellXml(r.years, widths[1], false) +
            cellXml(r.chair, widths[2], false) +
            cellXml(r.vice, widths[3], false) +
            cellXml(r.pastor, widths[4], false) +
          '</w:tr>';
        }).join('');

        bodyXml =
          '<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="200" w:after="400"/></w:pPr>' +
            docxRun(state.title, { pt: 22, bold: true, underline: true }) +
          '</w:p>' +
          '<w:tbl><w:tblPr><w:tblW w:w="9660" w:type="dxa"/><w:jc w:val="center"/>' + tblBorders + '</w:tblPr>' +
            '<w:tblGrid>' + grid + '</w:tblGrid>' +
            headRow + dataRows +
          '</w:tbl>' +
          '<w:p><w:pPr><w:jc w:val="right"/><w:spacing w:before="280" w:after="0"/></w:pPr>' +
            '<w:r>' + docxImageBlock('rId1', 2160000, 728000, 'cpc-logo') + '</w:r>' +
          '</w:p>' +
          '<w:sectPr><w:pgSz w:w="12240" w:h="15840"/>' +
            '<w:pgMar w:top="1080" w:right="1290" w:bottom="900" w:left="1290"/></w:sectPr>';
      } else {
        var plates = (kind === 'plates9') ? getAllChairPlates() :
                     ((kind === 'viceAll') ? getAllVicePlates() : [{ badge: state.badge, name: state.name }]);
        var pageBlocks = plates.map(function (p, idx) {
          var fsz = Math.round(nameFontSizeFor(p.name, state.nameSize) * 0.72);
          var barTop = '<w:tbl><w:tblPr><w:tblW w:w="12240" w:type="dxa"/></w:tblPr>' +
            '<w:tblGrid><w:gridCol w:w="12240"/></w:tblGrid>' +
            '<w:tr><w:trPr><w:trHeight w:val="560" w:hRule="exact"/></w:trPr>' +
              '<w:tc><w:tcPr><w:tcW w:w="12240" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="4B62AC"/></w:tcPr>' +
              '<w:p><w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr></w:p></w:tc></w:tr></w:tbl>';

          var badgeTbl = '<w:tbl><w:tblPr><w:tblW w:w="6800" w:type="dxa"/><w:jc w:val="center"/></w:tblPr>' +
            '<w:tblGrid><w:gridCol w:w="6800"/></w:tblGrid>' +
            '<w:tr><w:trPr><w:trHeight w:val="820" w:hRule="atLeast"/></w:trPr>' +
              '<w:tc><w:tcPr><w:tcW w:w="6800" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="4B62AC"/>' +
              '<w:vAlign w:val="center"/><w:tcMar><w:top w:w="120" w:type="dxa"/><w:bottom w:w="120" w:type="dxa"/></w:tcMar></w:tcPr>' +
              '<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="0" w:after="0"/></w:pPr>' +
                docxRun(p.badge, { pt: 28, bold: true, color: 'FFFFFF' }) +
              '</w:p></w:tc></w:tr></w:tbl>';

          var namePara = '<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="460" w:after="900"/></w:pPr>' +
            docxRun(p.name, { pt: fsz, bold: true, color: '111111' }) +
          '</w:p>';

          var barBot = '<w:tbl><w:tblPr><w:tblW w:w="12240" w:type="dxa"/></w:tblPr>' +
            '<w:tblGrid><w:gridCol w:w="12240"/></w:tblGrid>' +
            '<w:tr><w:trPr><w:trHeight w:val="680" w:hRule="exact"/></w:trPr>' +
              '<w:tc><w:tcPr><w:tcW w:w="12240" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="4B62AC"/>' +
              '<w:vAlign w:val="center"/><w:tcMar><w:right w:w="320" w:type="dxa"/></w:tcMar></w:tcPr>' +
              '<w:p><w:pPr><w:jc w:val="right"/><w:spacing w:before="0" w:after="0"/></w:pPr>' +
                '<w:r>' + docxImageBlock('rId1', 1180000, 398000, 'cpc-logo-white') + '</w:r>' +
              '</w:p></w:tc></w:tr></w:tbl>';

          var spacer = '<w:p><w:pPr><w:spacing w:before="4600" w:after="400"/></w:pPr></w:p>';
          var brk = idx < plates.length - 1 ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' : '';
          return spacer + barTop + '<w:p><w:pPr><w:spacing w:before="360" w:after="0"/></w:pPr></w:p>' +
            badgeTbl + namePara + barBot + brk;
        }).join('');

        bodyXml = pageBlocks +
          '<w:sectPr><w:pgSz w:w="12240" w:h="15840"/>' +
          '<w:pgMar w:top="0" w:right="0" w:bottom="0" w:left="0"/></w:sectPr>';
      }

      var contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/contenttypes">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Default Extension="' + imgExt + '" ContentType="' + imgMime + '"/>' +
        '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
        '</Types>';

      var rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
        '</Relationships>';

      var docRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/logo.' + imgExt + '"/>' +
        '</Relationships>';

      var documentXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" ' +
        'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ' +
        'xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">' +
        '<w:body>' + bodyXml + '</w:body></w:document>';

      var zipBytes = buildZip([
        { name: '[Content_Types].xml', data: contentTypes },
        { name: '_rels/.rels', data: rootRels },
        { name: 'word/_rels/document.xml.rels', data: docRels },
        { name: 'word/document.xml', data: documentXml },
        { name: mediaName, data: imgBytes }
      ]);

      var mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      var blob = new Blob([zipBytes], { type: mime });
      busy = false;
      window.__JD_LAST_FILE__ = { blob: blob, name: fname, mime: mime };
      if (isStandalone() && host.openDlg) {
        host.openDlg('<h3>Word(.docx) 파일 준비 완료</h3>' +
          '<p><b>' + esc(fname) + '</b> 파일을 만들었습니다. 아래 버튼을 눌러 저장하거나 공유하세요.</p>' +
          '<div class="dlg-actions"><button class="primary" data-dlg="jddownload">Word 파일 저장 / 공유</button>' +
          '<button class="ghost" data-dlg="close">닫기</button></div>');
      } else {
        saveBlob(blob, fname, mime);
      }
    })['catch'](function (err) {
      busy = false;
      toast('Word 생성 오류: ' + (err && err.message ? err.message : '알 수 없음'));
    });
  }

  /* ---------- UI Render ---------- */
  function bumpYear(delta) {
    state.title = String(state.title || '').replace(/\b(20\d{2})\b/g, function (_, y) {
      return String(Number(y) + delta);
    });
    state.rows.forEach(function (r) {
      r.years = String(r.years || '').replace(/\b(19\d{2}|20\d{2})\b/g, function (_, y) {
        return String(Number(y) + delta);
      });
    });
    saveState();
    render(containerRef);
    toast((delta > 0 ? '+1년' : '-1년') + ' 연도를 반영했습니다');
  }

  function renderPreviewPlate() {
    var box = document.getElementById('jdpPreviewBox');
    if (!box) return;
    var fsz = Math.round(nameFontSizeFor(state.name, state.nameSize) * 0.42);
    box.innerHTML =
      '<div class="jdp-pv-bar"></div>' +
      '<div class="jdp-pv-mid">' +
        '<div class="jdp-pv-badge">' + esc(state.badge || ' ') + '</div>' +
        '<div class="jdp-pv-name" style="font-size:' + fsz + 'px">' + esc(state.name || ' ') + '</div>' +
      '</div>' +
      '<div class="jdp-pv-bar bot"><img src="cpc-logo-white.png" alt="세리토스장로교회"></div>';
  }

  function buildQuickChipsHtml() {
    var curBadge = String(state.badge || '').trim();
    var curName = String(state.name || '').replace(/\s+/g, '');
    var chairHtml = state.rows.map(function (r, idx) {
      var m = String(r.group || '').match(/^\s*(\d+)/);
      var num = m ? m[1] : String(idx + 1);
      var b = num + '전도회 회장';
      var n = String(r.chair || '').replace(/\s+/g, '');
      var act = (curBadge === b && curName === n) ? ' active' : '';
      return '<button type="button" class="jdf-chip' + act + '" data-jdbadge="' + esc(b) + '" data-jdname="' + esc(n) + '">' +
        esc(num + '전도회 · ' + (r.chair || '미정')) + '</button>';
    }).join('');

    var viceHtml = '';
    state.rows.forEach(function (r, idx) {
      var m = String(r.group || '').match(/^\s*(\d+)/);
      var num = m ? m[1] : String(idx + 1);
      var b = num + '전도회 부회장';
      String(r.vice || '').split(/\r?\n/).forEach(function (ln) {
        var raw = ln.trim();
        if (!raw) return;
        var n = raw.replace(/\s+/g, '');
        var act = (curBadge === b && curName === n) ? ' active' : '';
        viceHtml += '<button type="button" class="jdf-chip vice' + act + '" data-jdbadge="' + esc(b) + '" data-jdname="' + esc(n) + '">' +
          esc(num + '전도회 · ' + raw) + '</button>';
      });
    });

    return '<div class="jdf-chiprow"><span class="jdf-chiplbl">회장</span>' + chairHtml + '</div>' +
      '<div class="jdf-chiprow"><span class="jdf-chiplbl vice">부회장</span>' + viceHtml + '</div>';
  }

  function renderQuickChips() {
    var box = document.getElementById('jdfChipGroup');
    if (box) box.innerHTML = buildQuickChipsHtml();
  }

  function render(el) {
    if (!el) return;
    containerRef = el;

    var tableRows = state.rows.map(function (r, idx) {
      return '<tr data-r="' + idx + '">' +
        '<td><input type="text" class="jdf-in" data-field="group" value="' + esc(r.group) + '" aria-label="전도회"></td>' +
        '<td><input type="text" class="jdf-in" data-field="years" value="' + esc(r.years) + '" aria-label="년도"></td>' +
        '<td><input type="text" class="jdf-in" data-field="chair" value="' + esc(r.chair) + '" aria-label="회장"></td>' +
        '<td><textarea class="jdf-ta" data-field="vice" rows="2" aria-label="부회장">' + esc(r.vice) + '</textarea></td>' +
        '<td><input type="text" class="jdf-in" data-field="pastor" value="' + esc(r.pastor) + '" aria-label="담당교역자"></td>' +
        '<td class="jdf-delcell"><button type="button" class="jdf-del" data-jddel="' + idx + '" aria-label="행 삭제">×</button></td>' +
      '</tr>';
    }).join('');

    el.innerHTML =
      '<div class="sec-head"><h2>전도회 양식 · 출력</h2><p>매년 수정해 PDF · Word(.docx) · 인쇄로 바로 출력할 수 있습니다 (수정 즉시 자동 저장)</p></div>' +

      '<div class="jdf-card">' +
        '<div class="jdf-top">' +
          '<label class="jdf-titlelbl"><span>문서 제목 (연도)</span>' +
            '<input type="text" id="jdfTitle" class="jdf-titlein" value="' + esc(state.title) + '">' +
          '</label>' +
          '<div class="jdf-topbtns">' +
            '<button type="button" class="jdf-btn" data-jdact="yearPlus">+1년 올리기</button>' +
            '<button type="button" class="jdf-btn ghost" data-jdact="yearMinus">-1년</button>' +
            '<button type="button" class="jdf-btn ghost" data-jdact="reset">2026 초기값</button>' +
          '</div>' +
        '</div>' +

        '<h3 class="jdf-sub">1. 전도회 연령 및 회장단 표</h3>' +
        '<div class="jdf-tblwrap">' +
          '<table class="jdf-tbl">' +
            '<thead><tr><th>전도회</th><th>년도</th><th>회장</th><th>부회장 (줄바꿈 가능)</th><th>담당교역자</th><th></th></tr></thead>' +
            '<tbody>' + tableRows + '</tbody>' +
          '</table>' +
        '</div>' +
        '<div class="jdf-actions">' +
          '<button type="button" class="jdf-btn ghost" data-jdact="addRow">＋ 행 추가</button>' +
          '<div class="jdf-spacer"></div>' +
          '<button type="button" class="jdf-btn" data-jdact="printTable">🖨️ 표 인쇄</button>' +
          '<button type="button" class="jdf-btn primary" data-jdact="pdfTable">📄 표 PDF</button>' +
          '<button type="button" class="jdf-btn word" data-jdact="docxTable">📘 표 Word(.docx)</button>' +
        '</div>' +
      '</div>' +

      '<div class="jdf-card">' +
        '<h3 class="jdf-sub">2. 전도회 회장·부회장 명패 (표지)</h3>' +
        '<p class="jdf-hint">아래 <b>회장 · 부회장</b> 버튼을 누르면 바로 채워지고, 직접 수정해서 1장 또는 전체를 출력할 수 있습니다.</p>' +
        '<div class="jdf-chipgroup" id="jdfChipGroup">' + buildQuickChipsHtml() + '</div>' +
        '<div class="jdf-plategrid">' +
          '<div class="jdf-plateform">' +
            '<label><span>상단 직책 배지</span><input type="text" id="jdfBadge" value="' + esc(state.badge) + '" placeholder="예: 1전도회 회장"></label>' +
            '<label><span>이름 (큰 글씨)</span><input type="text" id="jdfName" value="' + esc(state.name) + '" placeholder="이름을 입력하세요"></label>' +
            '<label><span>이름 글자 크기 (' + state.nameSize + 'pt)</span><input type="range" id="jdfSize" min="64" max="126" value="' + state.nameSize + '"></label>' +
            '<div class="jdf-actions wrap">' +
              '<button type="button" class="jdf-btn" data-jdact="printPlate">🖨️ 이 명패 인쇄</button>' +
              '<button type="button" class="jdf-btn primary" data-jdact="pdfPlate">📄 이 명패 PDF</button>' +
              '<button type="button" class="jdf-btn word" data-jdact="docxPlate">📘 이 명패 Word</button>' +
            '</div>' +
            '<div class="jdf-actions wrap" style="margin-top:8px;padding-top:10px;border-top:1px dashed var(--line)">' +
              '<button type="button" class="jdf-btn primary" data-jdact="pdfAll">📄 회장 전체(9장) PDF</button>' +
              '<button type="button" class="jdf-btn word" data-jdact="docxAll">📘 회장 전체 Word(.docx)</button>' +
              '<button type="button" class="jdf-btn primary" data-jdact="pdfViceAll">📄 부회장 전체 PDF</button>' +
              '<button type="button" class="jdf-btn word" data-jdact="docxViceAll">📘 부회장 전체 Word(.docx)</button>' +
            '</div>' +
          '</div>' +
          '<div class="jdf-pvwrap"><div class="jdp-pv" id="jdpPreviewBox"></div></div>' +
        '</div>' +
      '</div>';

    renderPreviewPlate();
  }

  function bind() {
    if (bound) return;
    bound = true;

    document.addEventListener('input', function (e) {
      var t = e.target;
      if (!t.closest || !t.closest('#v-jdform')) return;
      if (t.id === 'jdfTitle') { state.title = t.value; saveState(); return; }
      if (t.id === 'jdfBadge') { state.badge = t.value; saveState(); renderPreviewPlate(); renderQuickChips(); return; }
      if (t.id === 'jdfName') { state.name = t.value; saveState(); renderPreviewPlate(); renderQuickChips(); return; }
      if (t.id === 'jdfSize') {
        state.nameSize = Number(t.value) || 108;
        var lbl = t.previousElementSibling;
        if (lbl) lbl.textContent = '이름 글자 크기 (' + state.nameSize + 'pt)';
        saveState();
        renderPreviewPlate();
        return;
      }
      var tr = t.closest('tr[data-r]');
      if (tr && t.dataset.field) {
        var idx = +tr.dataset.r;
        if (state.rows[idx]) {
          state.rows[idx][t.dataset.field] = t.value;
          saveState();
          if (t.dataset.field === 'group' || t.dataset.field === 'chair' || t.dataset.field === 'vice') {
            renderQuickChips();
          }
        }
      }
    });

    document.addEventListener('click', function (e) {
      var t = e.target;
      var dlgBtn = t.closest ? t.closest('[data-dlg="jddownload"]') : null;
      if (dlgBtn && window.__JD_LAST_FILE__) {
        var lf = window.__JD_LAST_FILE__;
        saveBlob(lf.blob, lf.name, lf.mime);
        return;
      }

      if (!t.closest || !t.closest('#v-jdform')) return;

      var chip = t.closest('[data-jdbadge]');
      if (chip) {
        state.badge = chip.dataset.jdbadge || '';
        state.name = chip.dataset.jdname || '';
        saveState();
        var bi = document.getElementById('jdfBadge');
        var ni = document.getElementById('jdfName');
        if (bi) bi.value = state.badge;
        if (ni) ni.value = state.name;
        renderPreviewPlate();
        renderQuickChips();
        return;
      }

      var del = t.closest('[data-jddel]');
      if (del) {
        var di = +del.dataset.jddel;
        if (state.rows.length <= 1) { toast('최소 1개 행은 남겨 두어야 합니다'); return; }
        state.rows.splice(di, 1);
        saveState();
        render(containerRef);
        return;
      }

      var actEl = t.closest('[data-jdact]');
      if (!actEl) return;
      var act = actEl.dataset.jdact;
      if (act === 'yearPlus') { bumpYear(1); return; }
      if (act === 'yearMinus') { bumpYear(-1); return; }
      if (act === 'reset') {
        if (!window.confirm('2026년 기본 표와 명패 값으로 되돌릴까요?')) return;
        state = defaultsNow();
        saveState();
        render(containerRef);
        toast('2026년 초기값으로 복원했습니다');
        return;
      }
      if (act === 'addRow') {
        state.rows.push({ group: '', years: '', chair: '', vice: '', pastor: '' });
        saveState();
        render(containerRef);
        return;
      }
      if (act === 'printTable') { printDoc('table'); return; }
      if (act === 'pdfTable') { exportPdf('table'); return; }
      if (act === 'docxTable') { exportDocx('table'); return; }
      if (act === 'printPlate') { printDoc('plate'); return; }
      if (act === 'pdfPlate') { exportPdf('plate'); return; }
      if (act === 'docxPlate') { exportDocx('plate'); return; }
      if (act === 'pdfAll') { exportPdf('plates9'); return; }
      if (act === 'docxAll') { exportDocx('plates9'); return; }
      if (act === 'pdfViceAll') { exportPdf('viceAll'); return; }
      if (act === 'docxViceAll') { exportDocx('viceAll'); return; }
    });
  }

  window.HarvesterJdDocs = {
    init: function (h) { host = h || {}; bind(); },
    render: render,
    setEncryptedDefaults: setEncryptedDefaults,
    exportData: function () { return state; },
    importData: function (d) {
      if (d && Array.isArray(d.rows) && d.rows.length) {
        state = d;
        saveState();
        if (containerRef && document.getElementById('v-jdform').classList.contains('on')) render(containerRef);
      }
    }
  };
})();
