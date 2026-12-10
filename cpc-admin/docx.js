/* docx.js — 브라우저에서 Word(.docx) 생성 (JSZip 기반 OOXML) */
window.DX = (function () {
  const CM = 567; // 1cm = 567 twips
  const EMU = 360000; // 1cm = 360000 EMU
  const FONT_DEFAULT = '산돌다솔 L';
  let FONT = FONT_DEFAULT;
  let IMGS = [];

  function reset() { IMGS = []; FONT = FONT_DEFAULT; }
  function setFont(f) { if (f) FONT = f; }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/\u0000/g, '');
  }
  function cm(v) { return Math.round(v * CM); }

  /* ── 런 ───────────────────────────────────── */
  function runs(text, o) {
    o = o || {};
    const rPr = [];
    if (o.rFonts !== false) rPr.push(`<w:rFonts w:ascii="${o.font || FONT}" w:hAnsi="${o.font || FONT}" w:eastAsia="${o.font || FONT}" w:cs="${o.font || FONT}"/>`);
    if (o.b) rPr.push('<w:b/><w:bCs/>');
    if (o.i) rPr.push('<w:i/>');
    if (o.color) rPr.push(`<w:color w:val="${o.color}"/>`);
    if (o.spacing) rPr.push(`<w:spacing w:val="${Math.round(o.spacing * 20)}"/>`);
    if (o.sz) rPr.push(`<w:sz w:val="${Math.round(o.sz * 2)}"/><w:szCs w:val="${Math.round(o.sz * 2)}"/>`);
    if (o.u) rPr.push('<w:u w:val="single"/>');
    const pieces = String(text == null ? '' : text).split('\n');
    let inner = '';
    pieces.forEach((t, i) => {
      if (i) inner += '<w:br/>';
      String(t).split('\t').forEach((seg, j) => {
        if (j) inner += '<w:tab/>';
        if (seg !== '') inner += `<w:t xml:space="preserve">${esc(seg)}</w:t>`;
      });
    });
    if (!inner) inner = '<w:t xml:space="preserve"></w:t>';
    return `<w:r>${rPr.length ? '<w:rPr>' + rPr.join('') + '</w:rPr>' : ''}${inner}</w:r>`;
  }

  /* ── 문단 ─────────────────────────────────── */
  function p(content, o) {
    o = o || {};
    const pPr = [];
    if (o.keepNext) pPr.push('<w:keepNext/>');
    if (o.border) pPr.push(`<w:pBdr><w:bottom w:val="${o.border.val || 'single'}" w:sz="${o.border.sz || 6}" w:space="1" w:color="000000"/></w:pBdr>`);
    if (o.tabs) pPr.push(`<w:tabs>${o.tabs.map(t => `<w:tab w:val="${t.align || 'left'}" w:leader="${t.leader || 'none'}" w:pos="${Math.round((t.pos || 0) * CM)}"/>`).join('')}</w:tabs>`);
    if (o.hanging != null) pPr.push(`<w:ind w:left="${Math.round((o.indent || 0) * CM)}" w:hanging="${Math.round(o.hanging * CM)}"/>`);
    const sp = [];
    if (o.before != null) sp.push(`w:before="${o.before}"`);
    if (o.after != null) sp.push(`w:after="${o.after}"`);
    if (o.line) sp.push(`w:line="${o.line}" w:lineRule="${o.lineRule || 'auto'}"`);
    if (sp.length) pPr.push(`<w:spacing ${sp.join(' ')}/>`);
    if (o.indent != null) pPr.push(`<w:ind w:left="${o.indent}" ${o.first != null ? 'w:firstLine="' + o.first + '"' : ''}/>`);
    if (o.align) pPr.push(`<w:jc w:val="${o.align}"/>`);
    if (o.sectPr) pPr.push(o.sectPr);
    let body;
    if (Array.isArray(content)) body = content.join('');
    else if (o.runs) body = content;
    else body = runs(content, o);
    return `<w:p>${pPr.length ? '<w:pPr>' + pPr.join('') + '</w:pPr>' : ''}${body}</w:p>`;
  }
  function empty(o) { return p('', o); }

  /* ── 표 ───────────────────────────────────── */
  function cell(c, ctx) {
    if (typeof c === 'string' || typeof c === 'number') c = { t: c };
    const tcPr = [];
    const w = c.w != null ? c.w : (ctx.widths ? ctx.widths[ctx.colIndex] : null);
    if (w != null) tcPr.push(`<w:tcW w:w="${cm(w)}" w:type="dxa"/>`);
    if (c.span) tcPr.push(`<w:gridSpan w:val="${c.span}"/>`);
    if (c.vmerge === 'restart') tcPr.push('<w:vMerge w:val="restart"/>');
    else if (c.vmerge === 'continue') tcPr.push('<w:vMerge/>');
    if (c.borders === false) tcPr.push('<w:tcBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/></w:tcBorders>');
    if (c.edges) {
      const eg = Object.keys(c.edges).map(k => {
        const v = c.edges[k];
        return `<w:${k} w:val="${v ? (v[0] || 'single') : 'nil'}" w:sz="${v ? (v[1] || 4) : 0}" w:space="0" w:color="000000"/>`;
      }).join('');
      tcPr.push(`<w:tcBorders>${eg}</w:tcBorders>`);
    }
    if (c.shd) tcPr.push(`<w:shd w:val="clear" w:color="auto" w:fill="${c.shd}"/>`);
    const pad = ctx.pad != null ? ctx.pad : 40;
    tcPr.push(`<w:tcMar><w:top w:w="${pad}" w:type="dxa"/><w:bottom w:w="${pad}" w:type="dxa"/><w:left w:w="${pad}" w:type="dxa"/><w:right w:w="${pad}" w:type="dxa"/></w:tcMar>`);
    tcPr.push(`<w:vAlign w:val="${c.valign || ctx.valign || 'center'}"/>`);

    let paras;
    if (c.paras) paras = c.paras;
    else {
      const sz = c.sz || ctx.sz || 9;
      const al = c.align || ctx.align || 'left';
      const txt = c.t == null ? '' : String(c.t);
      const ls = txt.split('\n');
      paras = ls.map(t => p(t, { align: al, sz, b: c.b, line: c.line || ctx.line, spacing: c.spacing, after: 0, before: 0, rFonts: c.rFonts, indent: c.indent, hanging: c.hanging, tabs: c.tabs }));
    }
    return `<w:tc>${tcPr.length ? '<w:tcPr>' + tcPr.join('') + '</w:tcPr>' : ''}${paras.join('') || p('')}</w:tc>`;
  }

  function table(rows, o) {
    o = o || {};
    const widths = o.widths || null;
    const ctx = { widths, sz: o.sz || 9, align: o.align, pad: o.pad, valign: o.valign, line: o.line };
    const grid = widths ? `<w:tblGrid>${widths.map(w => `<w:gridCol w:w="${cm(w)}"/>`).join('')}</w:tblGrid>` : '';
    let borders = '';
    const bs = o.border === 'none' ? 'nil' : (o.border === 'dashed' ? 'dotted' : (o.border === 'double' ? 'double' : 'single'));
    const inside = o.inside === false ? 'nil' : bs;
    if (o.border === 'none') {
      borders = '<w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders>';
    } else {
      const sz = o.borderSz || 4;
      borders = `<w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(k =>
        `<w:${k} w:val="${(k.startsWith('inside') ? inside : bs)}" w:sz="${sz}" w:space="0" w:color="000000"/>`).join('')}</w:tblBorders>`;
    }
    const tblPr = `<w:tblPr><w:tblW w:w="${widths ? cm(widths.reduce((a, b) => a + b, 0)) : 0}" w:type="${widths ? 'dxa' : 'auto'}"/>
      ${borders}<w:tblLayout w:type="fixed"/>
      <w:tblCellMar><w:top w:w="${o.pad != null ? o.pad : 40}" w:type="dxa"/><w:left w:w="${o.pad != null ? o.pad : 40}" w:type="dxa"/><w:bottom w:w="${o.pad != null ? o.pad : 40}" w:type="dxa"/><w:right w:w="${o.pad != null ? o.pad : 40}" w:type="dxa"/></w:tblCellMar>
      </w:tblPr>`;
    const body = rows.map(row => {
      const trPr = [];
      if (row.h) trPr.push(`<w:trHeight w:val="${row.h}" w:hRule="${row.hRule || 'atLeast'}"/>`);
      if (row.header) trPr.push('<w:tblHeader/>');
      if (row.noSplit) trPr.push('<w:cantSplit/>');
      const cells = row.cells || row;
      let col = 0;
      const tcs = cells.map(c => {
        const out = cell(c, Object.assign({}, ctx, { colIndex: col }));
        const span = (typeof c === 'object' && c.span) ? c.span : 1;
        col += span;
        return out;
      }).join('');
      return `<w:tr>${trPr.length ? '<w:trPr>' + trPr.join('') + '</w:trPr>' : ''}${tcs}</w:tr>`;
    }).join('');
    return `<w:tbl>${tblPr}${grid}${body}</w:tbl>`;
  }

  /* ── 구분 ─────────────────────────────────── */
  function colBreak() { return `<w:p><w:r><w:br w:type="column"/></w:r></w:p>`; }
  function pageBreak() { return `<w:p><w:r><w:br w:type="page"/></w:r></w:p>`; }
  function dots(n) { return '…'.repeat(n || 40); }

  /* ── 그림 ─────────────────────────────────── */
  function img(dataUrl, wcm, hcm, opts) {
    opts = opts || {};
    const b64 = String(dataUrl).split(',')[1];
    const idx = IMGS.length + 1;
    const name = 'image' + idx + '.png';
    IMGS.push({ name, b64 });
    const cx = Math.round(wcm * EMU), cy = Math.round(hcm * EMU);
    return `<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">
      <wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${idx}" name="img${idx}"/>
      <a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
      <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
      <pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
      <pic:nvPicPr><pic:cNvPr id="${idx}" name="img${idx}"/><pic:cNvPicPr/></pic:nvPicPr>
      <pic:blipFill><a:blip r:embed="rIdImg${idx}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
      <pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>
      <a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>
      </pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
  }

  /* ── 패키지 ───────────────────────────────── */
  const CONTENT_TYPES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Default Extension="png" ContentType="image/png"/>
<Default Extension="jpeg" ContentType="image/jpeg"/>
<Default Extension="jpg" ContentType="image/jpeg"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>`;

  const ROOT_RELS = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>`;

  function stylesXml(defaultSz) {
    const sz = Math.round((defaultSz || 9) * 2);
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults>
<w:rPrDefault><w:rPr><w:rFonts w:ascii="${FONT}" w:hAnsi="${FONT}" w:eastAsia="${FONT}" w:cs="${FONT}"/><w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/><w:lang w:val="ko-KR" w:eastAsia="ko-KR"/></w:rPr></w:rPrDefault>
<w:pPrDefault><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:widowControl w:val="0"/></w:pPr></w:pPrDefault>
</w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>
<w:style w:type="table" w:default="1" w:styleId="TableNormal"><w:name w:val="Normal Table"/><w:tblPr><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="40" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="40" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style>
</w:styles>`;
  }

  function sectXml(s) {
    const w = Math.round(s.w * 1440), h = Math.round(s.h * 1440); // inch
    const m = s.margins || [1, 1, 1, 1]; // top,right,bottom,left inch
    const cols = s.cols && s.cols > 1
      ? `<w:cols w:num="${s.cols}" w:space="${Math.round((s.space || 1) * 1440)}" w:equalWidth="1"/>`
      : '<w:cols w:space="425"/>';
    return `<w:sectPr><w:pgSz w:w="${w}" w:h="${h}"${s.landscape ? ' w:orient="landscape"' : ''}/>
      <w:pgMar w:top="${Math.round(m[0] * 1440)}" w:right="${Math.round(m[1] * 1440)}" w:bottom="${Math.round(m[2] * 1440)}" w:left="${Math.round(m[3] * 1440)}" w:header="720" w:footer="720" w:gutter="0"/>
      ${cols}<w:docGrid w:linePitch="240"/></w:sectPr>`;
  }

  async function build(opt) {
    opt = opt || {};
    const s = opt.sect || { w: 8.5, h: 11, landscape: false, margins: [1, 1, 1, 1] };
    const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
 xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
 xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
 xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"
 xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
<w:body>${opt.body}${sectXml(s)}</w:body></w:document>`;

    let rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`;
    IMGS.forEach((im, i) => {
      rels += `<Relationship Id="rIdImg${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${im.name}"/>`;
    });
    rels += '</Relationships>';

    const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    const core = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<dc:title>${esc(opt.title || 'CPC 행정 도우미')}</dc:title><dc:creator>${esc(opt.author || '세리토스장로교회')}</dc:creator>
<cp:lastModifiedBy>CPC 행정 도우미</cp:lastModifiedBy><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created>
<dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`;
    const app = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>CPC 행정 도우미</Application><Company>Cerritos Presbyterian Church</Company></Properties>`;

    const zip = new JSZip();
    zip.file('[Content_Types].xml', CONTENT_TYPES);
    zip.file('_rels/.rels', ROOT_RELS);
    zip.file('word/document.xml', doc);
    zip.file('word/styles.xml', stylesXml(opt.defaultSz));
    zip.file('word/_rels/document.xml.rels', rels);
    zip.file('docProps/core.xml', core);
    zip.file('docProps/app.xml', app);
    IMGS.forEach(im => zip.file('word/media/' + im.name, im.b64, { base64: true }));
    return zip.generateAsync({
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    });
  }

  return { reset, setFont, p, empty, runs, table, cell, colBreak, pageBreak, dots, img, build, cm, esc, FONT };
})();
