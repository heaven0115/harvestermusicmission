/* 시간수당 청구 — 시간당 페이(시급) × 총 근무 시간 자동 계산 도우미
   암호화 자료(data.enc.json)는 그대로 두고, 화면을 그릴 때 시급 칸을 덧붙이고
   「Security Guard 시간수당 청구」 템플릿의 청구 금액을 자동으로 채웁니다. */
window.HandoverWage = (function () {
  'use strict';

  var RATE_KEY = '__rate';
  var RATE_LABEL = '시간당 페이 (시급)';
  var RATE_DEFAULT = '$18.00';

  /* "20시간", "15.5 시간", "$18.00", "1,234.5"처럼 섞여 있어도 숫자만 뽑아 냅니다. */
  function parseNum(v) {
    if (v == null) return NaN;
    var s = String(v).replace(/,/g, '').replace(/\s/g, '');
    var m = s.match(/-?\d+(?:\.\d+)?/);
    if (!m) return NaN;
    var n = parseFloat(m[0]);
    return isFinite(n) ? n : NaN;
  }

  /* 금액 표기: $360.00 / $1,234.50 */
  function money(n) {
    if (!isFinite(n)) return '';
    n = Math.round(n * 100) / 100;
    var s = Math.abs(n).toFixed(2).split('.');
    s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (n < 0 ? '-$' : '$') + s.join('.');
  }

  function moneyFrom(v) {
    var n = parseNum(v);
    return isFinite(n) ? money(n) : '';
  }

  function isWageTemplate(t) {
    return !!t && /시간\s*수당|시간당\s*페이|시급/.test(String(t.name || ''));
  }

  /* 템플릿에서 근무 시간 칸과 청구 금액 칸을 찾아 시급 칸 규격을 만듭니다. */
  function findSpec(t) {
    if (!isWageTemplate(t)) return null;
    var fields = t.fields || [];
    var hours = null, amount = null;
    fields.forEach(function (fd) {
      var label = String((fd && fd[1]) || '');
      if (!hours && /근무\s*시간|총\s*시간|시간\s*합계/.test(label) && !/페이|시급/.test(label)) hours = fd;
      if (!amount && /청구\s*금액|청구액|청구\s*금|금액/.test(label)) amount = fd;
    });
    if (!hours || !amount || hours[0] === amount[0]) return null;
    var used = {};
    fields.forEach(function (fd) { used[fd[0]] = true; });
    var key = RATE_KEY;
    while (used[key]) key += '_';
    return {
      templateId: t.id,
      hoursKey: hours[0],
      amountKey: amount[0],
      rateKey: key,
      amountIndex: fields.indexOf(amount),
      rateSeed: RATE_DEFAULT
    };
  }

  /* 원래 칸 목록에 시급 칸을 '청구 금액' 바로 앞에 끼워 넣은 새 목록 */
  function withRateField(fields, spec) {
    if (!spec) return fields || [];
    var out = (fields || []).slice();
    var at = spec.amountIndex >= 0 ? spec.amountIndex : out.length;
    out.splice(at, 0, [spec.rateKey, RATE_LABEL, 'rate', spec.rateSeed]);
    return out;
  }

  /* 완성 문구에 "· 시간당 페이: $18.00" 줄을 청구 금액 앞에 넣습니다. */
  function insertRateLine(text, rateValue) {
    var m = moneyFrom(rateValue);
    if (!m) return String(text == null ? '' : text);
    var s = String(text == null ? '' : text);
    if (s.indexOf('시간당 페이') !== -1) return s;
    var line = '· 시간당 페이: ' + m;
    var idx = s.search(/청구\s*금액|청구액/);
    if (idx < 0) return s ? s + '\n' + line : line;
    var start = s.lastIndexOf('\n', idx - 1) + 1;
    if (start === 0) return s + '\n' + line; /* 한 줄짜리 문구면 끝에 덧붙입니다 */
    return s.slice(0, start) + line + '\n' + s.slice(start);
  }

  return {
    RATE_LABEL: RATE_LABEL,
    RATE_DEFAULT: RATE_DEFAULT,
    parseNum: parseNum,
    money: money,
    moneyFrom: moneyFrom,
    isWageTemplate: isWageTemplate,
    findSpec: findSpec,
    withRateField: withRateField,
    insertRateLine: insertRateLine
  };
})();
