'use strict';

/* =========================================================
   므두셀라 티칭 — app.js
   1) 자료 모델 · 샘플 · 저장소
   2) 프롬프트 · 응답 파싱 · API 호출
   3) 차트 · 화면 렌더링 · 이벤트
   ========================================================= */

const STORE_KEY = 'methuselah-teaching.v1';

/* ---------- 10가지 평가 항목 ---------- */
const ITEMS = [
  { key: 'context',   ko: '성경 문맥',     short: '문맥',     area: 'theology',  areaKo: '신학·말씀',
    aliases: ['성경 문맥', '문맥', 'context', 'biblical context', '성경적 문맥'] },
  { key: 'exegesis',  ko: '강해 충실도',   short: '강해',     area: 'theology',  areaKo: '신학·말씀',
    aliases: ['강해 충실도', '강해', 'exegesis', 'exegetical fidelity', '본문 충실도'] },
  { key: 'christ',    ko: '그리스도 중심', short: '그리스도', area: 'theology',  areaKo: '신학·말씀',
    aliases: ['그리스도 중심', '그리스도', 'christ', 'christ-centered', 'christ centered'] },
  { key: 'gospel',    ko: '복음과 은혜',   short: '복음',     area: 'theology',  areaKo: '신학·말씀',
    aliases: ['복음과 은혜', '복음', 'gospel', 'gospel and grace', '은혜'] },
  { key: 'doctrine',  ko: '교리 건전성',   short: '교리',     area: 'theology',  areaKo: '신학·말씀',
    aliases: ['교리 건전성', '교리', 'doctrine', 'doctrinal soundness'] },
  { key: 'logic',     ko: '논리 흐름',     short: '논리',     area: 'delivery',  areaKo: '전달·목회',
    aliases: ['논리 흐름', '논리', 'logic', 'logical flow', '구조'] },
  { key: 'empathy',   ko: '공감과 적용',   short: '공감',     area: 'delivery',  areaKo: '전달·목회',
    aliases: ['공감과 적용', '공감', '적용', 'empathy', 'application', 'empathy and application'] },
  { key: 'safety',    ko: '정서 안전',     short: '정서',     area: 'delivery',  areaKo: '전달·목회',
    aliases: ['정서 안전', '정서', 'safety', 'emotional safety'] },
  { key: 'authority', ko: '권위와 소통',   short: '권위',     area: 'delivery',  areaKo: '전달·목회',
    aliases: ['권위와 소통', '권위', 'authority', 'authority and communication', '소통'] },
  { key: 'language',  ko: '언어와 예화',   short: '언어',     area: 'delivery',  areaKo: '전달·목회',
    aliases: ['언어와 예화', '언어', '예화', 'language', 'language and illustration'] }
];

const ITEM_BY_KEY = {};
ITEMS.forEach(function (it) { ITEM_BY_KEY[it.key] = it; });

const FORMATS = {
  auto: {
    label: '자동 판별',
    intro: '설교 형식을 먼저 판별한 뒤, 그 형식의 기준으로 평가합니다.',
    criteria: [
      '본문의 구조와 설교의 구조가 어떻게 대응하는지 먼저 판별합니다.',
      '대지·원포인트·연속 강해·주제 설교 중 어느 형식인지 근거와 함께 밝힙니다.',
      '판별된 형식의 기준을 적용하되, 형식이 본문을 누르고 있지는 않은지 함께 봅니다.'
    ]
  },
  expository: {
    label: '대지 설교',
    intro: '본문에서 뽑아낸 두세 개의 대지가 병렬 구조를 이루는 설교입니다.',
    criteria: [
      '대지가 본문에서 나왔는가, 설교자의 아이디어에서 나왔는가.',
      '대지들이 서로 같은 층위에서 병렬을 이루는가.',
      '각 대지가 본문의 문맥을 벗어나지 않고 전개되는가.',
      '서론과 결론이 대지들을 하나의 메시지로 묶는가.'
    ]
  },
  onepoint: {
    label: '원포인트 설교',
    intro: '하나의 중심 명제가 설교 전체를 관통하는 설교입니다.',
    criteria: [
      '중심 명제가 한 문장으로 분명한가.',
      '모든 문단이 그 명제로 수렴하는가, 곁길로 새는가.',
      '명제가 본문에서 정당하게 도출되었는가.',
      '반복이 지루함이 아니라 기억을 돕는 방식으로 쓰였는가.'
    ]
  },
  series: {
    label: '연속 강해',
    intro: '한 성경 책을 절 단위로 이어 가며 강해하는 설교입니다.',
    criteria: [
      '이번 본문의 앞뒤 문맥이 설교에 드러나는가.',
      '절 단위의 관찰이 본문 순서를 존중하는가.',
      '이전 주 설교와 다음 주 본문으로 자연스럽게 이어지는가.',
      '한 절에 머물면서도 책 전체의 메시지와 연결되는가.'
    ]
  },
  topical: {
    label: '주제 설교',
    intro: '하나의 주제를 중심으로 여러 본문을 불러오는 설교입니다.',
    criteria: [
      '주제가 성경 전체의 흐름 안에 자리 잡고 있는가.',
      '인용한 각 본문의 문맥을 존중하는가(문맥을 찢어 인용하지 않았는가).',
      '본문들이 주제를 위해 짜깁기되지 않고 각자 제자리에 있는가.',
      '주제가 복음과 그리스도로 수렴하는가.'
    ]
  }
};

/* ---------- 작은 도구들 ---------- */
function $(sel, root) { return (root || document).querySelector(sel); }
function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

function esc(value) {
  return String(value === null || value === undefined ? '' : value).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function uid(prefix) {
  return (prefix || 's') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/* ---------- 리터럴 \n 정리 ----------
   iOS에서 ChatGPT 응답을 복사하면 줄바꿈이 두 번 이스케이프되어,
   JSON을 풀어도 문자열 안에 "\\n" 두 글자가 남는다.
   문맥을 보아 실제 줄바꿈 또는 공백으로 되돌린다. */
const LIT_SENTENCE_END = /[.?!…:;。？！]/;
const LIT_CLOSERS = /[)"'”’」』\]]/;
const LIT_WORD_CHAR = /[0-9A-Za-z가-힣]/;

function cleanLiteralNewlines(input) {
  if (input === null || input === undefined) return '';
  const s = String(input);
  if (s.indexOf('\\') === -1) return s;

  return s.replace(/(?:\\+r\\+n|\\+n|\\+r)+/g, function (match, offset, whole) {
    const before = whole.slice(0, offset).replace(/\s+$/, '');
    const after = whole.slice(offset + match.length).replace(/^\s+/, '');
    const breaks = (match.match(/n/gi) || []).length || 1;
    if (breaks >= 2) return '\n\n';   // 문단 나눔은 그대로 살립니다.

    if (!before || !after) return '\n';

    let prev = before.slice(-1);
    if (LIT_CLOSERS.test(prev)) {
      const inner = before.slice(0, -1).replace(/\s+$/, '');
      if (LIT_SENTENCE_END.test(inner.slice(-1))) return '\n';
    }
    if (LIT_SENTENCE_END.test(prev)) return '\n';

    const next = after.slice(0, 1);
    if (LIT_WORD_CHAR.test(prev) && LIT_WORD_CHAR.test(next)) {
      // "않습니\\n다."처럼 뒤에 한 글자 토막만 남은 경우는 끊긴 단어로 보고 붙입니다.
      const nextWord = (after.match(/^[0-9A-Za-z가-힣]+/) || [''])[0];
      if (nextWord.length <= 1) return '';
    }
    return ' ';
  });
}

function cleanStringsDeep(value) {
  if (typeof value === 'string') return cleanLiteralNewlines(value);
  if (Array.isArray(value)) return value.map(cleanStringsDeep);
  if (value && typeof value === 'object') {
    const out = {};
    Object.keys(value).forEach(function (k) { out[k] = cleanStringsDeep(value[k]); });
    return out;
  }
  return value;
}

/* 저장된 자료(설교·표현)의 문자열을 한 번 정리합니다. */
function cleanStateText(s) {
  if (!s) return s;
  (s.sermons || []).forEach(function (sermon) {
    if (!sermon) return;
    ['title', 'scripture', 'preacher', 'text'].forEach(function (k) {
      if (typeof sermon[k] === 'string') sermon[k] = cleanLiteralNewlines(sermon[k]);
    });
    if (sermon.analysis) sermon.analysis = cleanStringsDeep(sermon.analysis);
  });
  (s.expressions || []).forEach(function (e) {
    if (!e) return;
    ['text', 'note', 'source'].forEach(function (k) {
      if (typeof e[k] === 'string') e[k] = cleanLiteralNewlines(e[k]);
    });
  });
  return s;
}

function todayISO() {
  const d = new Date();
  const p = function (n) { return String(n).padStart(2, '0'); };
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

function fmtDate(iso) {
  if (!iso) return '날짜 없음';
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return String(iso);
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return m[1] + '년 ' + Number(m[2]) + '월 ' + Number(m[3]) + '일 (' + WEEKDAYS[d.getDay()] + ')';
}

function shortDate(iso) {
  if (!iso) return '';
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? (Number(m[2]) + '.' + m[3]) : String(iso);
}

function clamp(n, lo, hi) { return Math.min(hi, Math.max(lo, n)); }

function round1(n) { return Math.round(n * 10) / 10; }

function numberToScore(v) {
  let n = parseFloat(String(v).replace(/[^\d.\-]/g, ''));
  if (!isFinite(n)) return null;
  if (n > 10) {
    if (n <= 100) n = n / 10; else return null;
  }
  return clamp(Math.round(n * 10) / 10, 0, 10);
}

function totalOf(analysis) {
  if (!analysis || !analysis.scores) return 0;
  let sum = 0;
  ITEMS.forEach(function (it) { sum += Number(analysis.scores[it.key] || 0); });
  return Math.round(sum);
}

function areaAverage(analysis, area) {
  if (!analysis || !analysis.scores) return 0;
  const keys = ITEMS.filter(function (it) { return it.area === area; });
  if (!keys.length) return 0;
  let sum = 0;
  keys.forEach(function (it) { sum += Number(analysis.scores[it.key] || 0); });
  return round1(sum / keys.length);
}

function scoreClass(n) { return n < 6 ? 'low' : (n < 8 ? 'mid' : ''); }

function formatLabel(sermon) {
  const key = (sermon.analysis && sermon.analysis.formatDetected) ? null : sermon.format;
  if (sermon.analysis && sermon.analysis.formatDetected) return sermon.analysis.formatDetected;
  return (FORMATS[sermon.format] || FORMATS.auto).label;
}

/* ---------- 저장소 ---------- */
let state = null;
let currentReportTab = 'coaching';
let uiMode = 'free';
let settingsProvider = 'openai';
let libFilter = 'all';
let libQuery = '';
let libSort = 'date-desc';
let rewriteTarget = null;

function emptyState() {
  return {
    version: 1,
    sermons: [],
    expressions: [],
    settings: {
      provider: 'openai',
      openaiKey: '',
      openaiModel: 'gpt-4o-mini',
      anthropicKey: '',
      anthropicModel: 'claude-sonnet-4-5',
      rememberKey: true
    },
    currentId: null,
    study: { steps: {}, redteam: { text: '', checks: {}, memos: {}, summary: '' } },
    ui: {}
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.sermons)) return repairPerfectState(cleanStateText(migrateState(parsed)));
    }
  } catch (e) {
    console.warn('저장된 자료를 읽지 못했습니다.', e);
  }
  return sampleState();
}

function migrateState(s) {
  const base = emptyState();
  const out = Object.assign(base, s);
  out.settings = Object.assign(base.settings, s.settings || {});
  out.sermons = (s.sermons || []).map(function (x) {
    x.analysis = x.analysis || { scores: {}, notes: {}, goodPoints: [], weakPoints: [], conversions: {}, translations: [] };
    return x;
  });
  out.expressions = s.expressions || [];
  out.version = 1;
  return out;
}

function saveState(silent) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(persistPayload()));
    if (!silent) flashSaved();
  } catch (e) {
    toast('저장 공간이 부족해 저장하지 못했습니다.', true);
  }
}

let saveTimer = null;
function flashSaved() {
  const el = $('#save-indicator');
  if (!el) return;
  el.textContent = '저장됨';
  el.classList.add('is-saving');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(function () {
    el.textContent = '자동 저장됨';
    el.classList.remove('is-saving');
  }, 1400);
}

function getSermon(id) {
  return state.sermons.find(function (s) { return s.id === id; }) || null;
}

function currentSermon() {
  return getSermon(state.currentId);
}

function mySermons() {
  return state.sermons.filter(function (s) { return s.preacherRole === 'me'; });
}

function referenceSermons() {
  return state.sermons.filter(function (s) { return s.isReference; });
}

/* ---------- 토스트 ---------- */
let toastTimer = null;
function toast(msg, isError) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = msg;
  el.hidden = false;
  el.classList.toggle('err', !!isError);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { el.hidden = true; }, 3600);
}

/* ---------- 샘플 설교 원고 ---------- */
const SAMPLE_A_TEXT = '오늘 우리가 읽은 시편 23편은 다윗이 자기 인생의 한복판에서 고백한 노래입니다. 다윗은 "여호와는 나의 목자시니 내게 부족함이 없으리로다"라고 시작합니다. 목자라는 말은 우리에게는 다소 낯설지만, 다윗에게는 자기 삶의 가장 정확한 언어였습니다.\n\n첫째, 목자는 양의 부족함을 채우시는 분입니다. "그가 나를 푸른 초장에 누이시며 쉴 만한 물가로 인도하시는도다." 양은 스스로 먹이를 찾지 못합니다. 목자가 데려가야만 먹습니다. 우리도 마찬가지입니다. 우리의 영혼은 스스로 만족할 수 없습니다.\n\n둘째, 목자는 길을 아시는 분입니다. "내가 사망의 음침한 골짜기로 다닐지라도 해를 두려워하지 않을 것은 주께서 나와 함께 하심이라." 다윗은 골짜기를 피하지 않았습니다. 골짜기 가운데서도 함께하시는 목자를 보았습니다. 우리 회개하지 않은 사람들은 골짜기를 만나면 먼저 하나님을 의심합니다. 그래서 우리는 회개가 필요합니다. 회개하지 않으면 축복도 감당할 수 없습니다.\n\n셋째, 목자는 끝까지 인도하시는 분입니다. "주께서 내 원수의 목전에서 내게 상을 차려 주시고 기름을 내 머리에 부으셨으니 내 잔이 넘치나이다." 원수 앞에서 차려 주신 상은 사면이 아니라 승리의 식탁입니다. "내 평생에 선하심과 인자하심이 반드시 나를 따르리니 내가 여호와의 집에 영원히 살리로다."\n\n그러므로 이 시편은 위로의 노래이면서 동시에 소명의 노래입니다. 우리는 양이면서 동시에 목자가 되어야 합니다. 이번 주 우리의 가정과 목장에서 누군가의 목자가 되어 주십시오. 그리고 그 목자가 되기 전에 먼저 회개하십시오.';

const SAMPLE_B_TEXT = '빌립보서 4장 4절은 이렇게 시작합니다. "주 안에서 항상 기뻐하라. 내가 다시 말하노니 기뻐하라." 사도 바울은 기쁨을 권면합니다. 권면이라는 말에 주목해야 합니다. 기쁨은 감정이지만, 여기서 기쁨은 감정에 머물지 않고 명령입니다.\n\n바울이 이 편지를 쓸 때 그는 감옥에 있었습니다. 감옥에서 기뻐하라고 쓴 편지가 빌립보서입니다. 이것이 이 본문의 핵심입니다. 바울의 기쁨은 상황이 아니라 주를 향해 있었습니다. "주 안에서"라는 말이 이 명령의 조건이며 근거입니다.\n\n그렇다면 어떻게 기뻐할 수 있습니까? 바울은 세 가지를 제안합니다. 첫째, 관용하십시오. "너희 관용을 모든 사람에게 알게 하라. 주께서 가까우시니라." 둘째, 염려를 기도로 바꾸십시오. "아무 것도 염려하지 말고 다만 모든 일에 기도와 간구로 너희 구할 것을 감사함으로 하나님께 아뢰라." 셋째, 생각을 지키십시오. "참되고 경건하며 의로운 것들을 생각하라."\n\n마지막으로 바울은 약속을 줍니다. "그리하면 모든 지각에 뛰어난 하나님의 평강이 그리스도 예수 안에서 너희 마음과 생각을 지키시리라." 기쁨은 우리가 만들어내는 것이 아니라 주 안에서 주어지는 것입니다.\n\n이번 주, 감정이 아닌 근거로 기뻐하십시오. 상황이 아니라 주를 보십시오.';

const SAMPLE_C_TEXT = 'If God is for us, who can be against us? Paul asks this question not as a slogan but as the conclusion of an argument that began in Romans 5. He has already traced the unbroken chain: foreknown, called, justified, glorified. Notice the past tense. Our glorification is spoken of as already accomplished, because the God who promised it cannot fail.\n\nThe question "who can be against us?" is not a denial of opposition. Paul knew opposition. He lists it in verse 35: tribulation, distress, persecution, famine, nakedness, danger, and sword. He is not pretending that suffering is small. He is saying that none of it can sever the love of Christ.\n\nHere is the heart of the passage. God did not spare his own Son. That is the measure of his commitment. "He who did not spare his own Son but gave him up for us all, how will he not also with him graciously give us all things?" The cross is not merely the demonstration of love; it is the guarantee of every other gift.\n\nWho shall bring any charge against God\'s elect? It is God who justifies. Who is to condemn? Christ Jesus is the one who died, and more than that, was raised, and is at the right hand of God, interceding for us. Our security does not rest on the strength of our love for God but on the finished work and ongoing intercession of Christ.\n\nThen Paul reaches his climax: nothing in all creation can separate us from the love of God in Christ Jesus our Lord. He does not say nothing will hurt us. He says nothing will separate us. The Christian life is not a promise of safety from pain but a promise of union with Christ in pain. Preach this to yourself before you preach it to anyone else.';

/* ---------- 샘플 자료 ---------- */
function sampleState() {
  const s = emptyState();
  const aScores = { context: 8, exegesis: 7, christ: 5, gospel: 6, doctrine: 7, logic: 6, empathy: 5, safety: 4, authority: 7, language: 8 };
  const bScores = { context: 8, exegesis: 8, christ: 7, gospel: 8, doctrine: 8, logic: 7, empathy: 7, safety: 8, authority: 6, language: 5 };
  const cScores = { context: 9, exegesis: 9, christ: 9, gospel: 9, doctrine: 9, logic: 8, empathy: 8, safety: 8, authority: 9, language: 8 };

  s.sermons = [
    {
      id: 'sample-me-1',
      title: '광야의 목자, 우리의 목자',
      preacherRole: 'me',
      preacher: '유효석',
      date: '2026-10-05',
      scripture: '시편 23:1-6',
      language: 'ko',
      inputType: 'manuscript',
      youtubeUrl: '',
      format: 'expository',
      isReference: false,
      createdAt: '2026-10-05T21:40:00.000Z',
      text: SAMPLE_A_TEXT,
      analysis: {
        scores: aScores,
        notes: {
          context: '1절의 "부족함이 없으리로다"를 2절의 초장과 물가 이미지와 연결해 문맥 안에서 읽었습니다.',
          exegesis: '골짜기, 상, 기름, 잔을 본문 순서대로 다루었습니다. 다만 "인도하시는"의 원어 뉘앙스는 더 짚을 수 있습니다.',
          christ: '그리스도를 향한 연결이 마지막 적용에 머물러, 설교의 중심축이 되지 못했습니다.',
          gospel: '5절의 상을 승리의 식탁으로 읽은 부분이 복음의 정서를 잘 살렸습니다.',
          doctrine: '목자의 인도와 성도의 회개를 다룬 진술은 건전합니다. 다만 회개의 필요성을 단정적 표현으로 좁혔습니다.',
          logic: '세 대지의 구조는 분명하나, 결론의 "소명"이 본문에서 준비되지 않았습니다.',
          empathy: '"회개하지 않은 사람들"이라는 표현이 회중을 정죄하는 인상으로 닿을 수 있습니다.',
          safety: '골짜기를 지나는 성도의 정서를 정죄로 먼저 만나지 않도록 정서적 안전을 점검할 필요가 있습니다.',
          authority: '본문을 대하는 태도는 경건하고, 설교자 자신의 목소리도 분명합니다.',
          language: '푸른 초장, 잔, 기름 같은 본문 이미지를 살려 언어가 맑습니다.'
        },
        summary: '시편 23편의 목자 이미지를 세 대지로 충실히 따라간 설교입니다. 본문 인용과 이미지 해석이 정확하고 언어도 맑습니다. 다만 골짜기에서 흔들리는 회중을 정죄하는 표현을 걷어 내고, "작은 목자"의 적용 앞에 그리스도를 먼저 세우면 복음의 무게중심이 바로 서겠습니다.',
        formatDetected: '대지 설교',
        formatReason: '세 개의 병렬 대지("채우시는", "아시는", "인도하시는")가 본문 순서를 따라 배열되어 있습니다.',
        goodPoints: [
          { item: 'context', quote: '그가 나를 푸른 초장에 누이시며 쉴 만한 물가로 인도하시는도다.', reason: '본문의 목자 이미지를 자기 언어로 바꾸지 않고 본문 그대로 인용하며, 1절의 "부족함이 없으리로다"와 2절의 "누이시며"를 이어 설명합니다. 문맥 안에서 이미지를 해석하고 있습니다.' },
          { item: 'exegesis', quote: '다윗은 골짜기를 피하지 않았습니다. 골짜기 가운데서도 함께하시는 목자를 보았습니다.', reason: '사망의 음침한 골짜기를 "피하지 않은 자리"로 읽어 낸 것이 본문 주석으로 정확합니다. 시편 23편의 중심이 골짜기를 지나가는 목자의 동행임을 놓치지 않았습니다.' },
          { item: 'gospel', quote: '원수 앞에서 차려 주신 상은 사면이 아니라 승리의 식탁입니다.', reason: '5절의 "원수의 목전에서"를 단순한 보호가 아니라 승리와 회복의 이미지로 읽었습니다. 복음의 정서가 살아 있습니다.' }
        ],
        weakPoints: [
          {
            item: 'empathy',
            quote: '우리 회개하지 않은 사람들은 골짜기를 만나면 먼저 하나님을 의심합니다.',
            issue: '회중을 "회개하지 않은 사람들"로 묶어 규정하면, 골짜기에서 흔들리는 성도의 마음에 정죄가 먼저 닿습니다. 본문은 골짜기에서 의심한 사람이 아니라 동행하시는 목자를 보라고 말합니다.',
            method: '"우리"를 설교자 자신에게 먼저 적용하고, 의심을 죄로 단정하기보다 그 자리에서 붙드시는 목자의 신실함으로 초점을 옮기십시오.',
            rewrite: '"골짜기를 만나면 우리 마음은 먼저 흔들립니다. 저도 그렇습니다. 그러나 다윗은 그 흔들림 가운데서도 함께하시는 목자를 보았습니다."',
            practice: '이번 주 설교 준비 때 정죄하는 문장마다 "이 말이 골짜기 한복판에 있는 성도에게 어떻게 들릴까"를 소리 내어 점검해 보십시오.'
          },
          {
            item: 'logic',
            quote: '그러므로 이 시편은 위로의 노래이면서 동시에 소명의 노래입니다.',
            issue: '"그러므로"로 결론을 이끌지만, 본문 어디에서 소명이 나오는지 앞의 세 대지가 준비하지 못했습니다. 위로에서 소명으로 건너뛰는 느낌이 있습니다.',
            method: '세 번째 대지에서 "영원히 살리로다"의 고백이 어떻게 이웃을 향한 책임으로 이어지는지 한 문장으로 연결한 뒤 결론을 여십시오.',
            rewrite: '"영원히 여호와의 집에 산다는 고백은 나만의 안식이 아닙니다. 그 집의 목자가 되라는 부르심입니다."',
            practice: '결론을 쓰기 전에 "그러므로" 앞에 놓인 근거를 한 문장으로 적어 보고, 그 근거가 본문에 있는지 표시해 보십시오.'
          },
          {
            item: 'christ',
            quote: '우리는 양이면서 동시에 목자가 되어야 합니다.',
            issue: '성도의 적용이 곧바로 목자의 역할로 넘어가면서, 우리를 대신해 목자가 되신 그리스도가 흐려집니다. 설교의 무게가 윤리적 결단으로 기웁니다.',
            method: '요한복음 10장의 선한 목자, 곧 양을 위해 목숨을 버리신 그리스도를 먼저 세우고, 그 목자 아래서 우리가 작은 목자가 된다는 순서로 바꾸십시오.',
            rewrite: '"우리가 목자가 되기 전에, 우리에게는 목자가 계십니다. 양을 위해 목숨을 버리신 그 목자가 우리를 먼저 먹이십니다. 그 사랑에서 자라난 사람이 작은 목자가 됩니다."',
            practice: '모든 적용 문장 앞에 "그리스도께서 먼저 하신 일"을 한 줄 적는 습관을 붙여 보십시오.'
          }
        ],
        rewriteHealthy: '',
        conversions: {},
        translations: [],
        lessons: [],
        expressionsGood: [],
        expressionsAvoid: ['회개하지 않은 사람들은 골짜기를 만나면 먼저 하나님을 의심합니다.']
      }
    },
    {
      id: 'sample-me-2',
      title: '기뻐하라, 다시 말하노니',
      preacherRole: 'me',
      preacher: '유효석',
      date: '2026-11-16',
      scripture: '빌립보서 4:4-9',
      language: 'ko',
      inputType: 'manuscript',
      youtubeUrl: '',
      format: 'onepoint',
      isReference: false,
      createdAt: '2026-11-16T21:20:00.000Z',
      text: SAMPLE_B_TEXT,
      analysis: {
        scores: bScores,
        notes: {
          context: '4절의 명령을 5~9절의 흐름 안에서 읽었습니다. 옥중 서신이라는 상황도 본문의 무게로 삼았습니다.',
          exegesis: '관용, 기도, 생각이라는 세 자리를 본문 순서대로 짚었습니다. 다만 "세 가지"가 본문 구조인지 설교자의 정리인지 밝히지 않았습니다.',
          christ: '"주 안에서"가 반복되지만 그리스도의 인격과 사역이 설교의 중심 인물로 서지는 않습니다.',
          gospel: '기쁨의 근거를 우리의 결단이 아니라 주 안에서 주어지는 선물로 돌린 점이 좋습니다.',
          doctrine: '기쁨과 평강, 기도의 관계를 다룬 진술은 건전합니다.',
          logic: '세 항목이 하나의 평강으로 모이는 연결이 약해, 마지막 약속이 갑자기 도착합니다.',
          empathy: '적용이 명령으로 끝나, 지금 기쁘지 않은 성도의 첫걸음이 보이지 않습니다.',
          safety: '"기뻐하라"는 명령이 상처를 누르지 않도록 정서적 배려가 더 필요합니다.',
          authority: '설교자의 확신은 분명하나, 사도적 권위와 설교자의 권위를 구분하는 문장이 있으면 더 좋겠습니다.',
          language: '본문 인용은 정확하나 예화가 거의 없어 추상적인 문장이 남습니다.'
        },
        summary: '"주 안에서"라는 본문의 근거를 붙들고 기쁨을 명령으로 읽어 낸 설교입니다. 옥중 서신이라는 상황을 살린 점과 마지막에 기쁨을 선물로 돌린 점이 좋습니다. 다만 세 항목이 하나의 평강으로 모이는 연결을 세우고, 기쁘지 않은 성도가 실제로 딛을 첫걸음을 그려 주면 적용이 살아납니다.',
        formatDetected: '원포인트 설교',
        formatReason: '본문의 한 명령("주 안에서 기뻐하라")이 끝까지 중심을 잡고, 세 항목이 그 명령 아래 배열되어 있습니다.',
        goodPoints: [
          { item: 'exegesis', quote: '바울이 이 편지를 쓸 때 그는 감옥에 있었습니다. 감옥에서 기뻐하라고 쓴 편지가 빌립보서입니다.', reason: '빌립보서의 옥중 서신 성격을 본문의 무게로 삼았습니다. "주 안에서"라는 조건이 상황과 대조된다는 점을 정확히 짚었습니다.' },
          { item: 'context', quote: '사도 바울은 기쁨을 권면합니다. 권면이라는 말에 주목해야 합니다.', reason: '4절의 명령형을 "권면"으로 읽으며 원문의 어조를 살폈습니다. 감정과 명령을 구분한 것이 본문 이해의 출발점입니다.' },
          { item: 'gospel', quote: '기쁨은 우리가 만들어내는 것이 아니라 주 안에서 주어지는 것입니다.', reason: '마지막에 기쁨의 근거를 우리의 결단이 아니라 주 안에서 주어지는 선물로 돌립니다. 복음의 방향이 맞습니다.' }
        ],
        weakPoints: [
          {
            item: 'empathy',
            quote: '이번 주, 감정이 아닌 근거로 기뻐하십시오.',
            issue: '적용이 명령으로 끝나, 기쁘지 않은 채로 이 자리에 앉아 있는 성도가 어떻게 첫걸음을 뗄지 보이지 않습니다.',
            method: '한 주의 구체적인 장면(새벽 기도, 식탁, 병상)을 하나 골라 그 자리에서 기도로 바꾸는 방법을 예로 드십시오.',
            rewrite: '"이번 주 마음이 무거운 아침이 오거든, 그 감정을 부정하지 말고 그대로 가지고 4절을 읽어 보십시오. 기쁨은 그 자리에서 시작됩니다."',
            practice: '적용마다 "오늘 저녁 이 말씀을 붙들 사람의 이름"을 하나 떠올려 그 사람에게 들리도록 문장을 바꿔 보십시오.'
          },
          {
            item: 'logic',
            quote: '바울은 세 가지를 제안합니다.',
            issue: '본문에 없는 "세 가지" 틀이 4~9절의 흐름을 나눕니다. 관용·기도·생각은 본문 순서이지만, 설교자의 분류임을 밝히지 않으면 본문 구조로 오해됩니다.',
            method: '세 가지를 말할 때 "본문을 따라 세 자리로 나누어 보면"이라고 밝히고, 세 항목이 어떻게 하나의 평강으로 모이는지 마지막에 연결하십시오.',
            rewrite: '"본문의 흐름을 따라 세 자리를 짚어 보겠습니다. 관용, 기도, 생각 — 이 셋은 따로 서지 않고 하나의 평강으로 모입니다."',
            practice: '설교 개요를 만들 때 각 대지 옆에 근거 절을 적고, 본문에 없는 틀에는 "설교자의 정리"라고 표시해 보십시오.'
          },
          {
            item: 'language',
            quote: '셋째, 생각을 지키십시오.',
            issue: '세 항목 중 마지막만 예화 없이 지나갑니다. "생각을 지킨다"는 말이 추상적으로 남습니다.',
            method: '8절의 목록을 하루의 장면으로 옮긴 짧은 예를 하나 붙이십시오. 밤에 떠오르는 걱정을 적어 두고 8절로 걸러 내는 연습 같은 것입니다.',
            rewrite: '"잠들기 전 오늘 떠오른 생각을 세 가지 적어 보십시오. 그리고 8절의 기준으로 하나씩 물어 보십시오. 이것이 생각을 지키는 일입니다."',
            practice: '추상 명사(생각, 평강, 관용)가 나올 때마다 "이것을 오늘 어떻게 알아볼 수 있나"를 적어 두는 연습을 해 보십시오.'
          }
        ],
        rewriteHealthy: '',
        conversions: {},
        translations: [],
        lessons: [],
        expressionsGood: [],
        expressionsAvoid: []
      }
    },
    {
      id: 'sample-ref-1',
      title: 'Nothing Can Separate',
      preacherRole: 'other',
      preacher: 'Rev. Daniel Cho',
      date: '2026-09-21',
      scripture: '로마서 8:31-39',
      language: 'en',
      inputType: 'manuscript',
      youtubeUrl: '',
      format: 'series',
      isReference: true,
      createdAt: '2026-09-21T19:00:00.000Z',
      text: SAMPLE_C_TEXT,
      analysis: {
        scores: cScores,
        notes: {
          context: '로마서 5장부터 이어진 논증의 결론으로 8:31을 읽습니다.',
          exegesis: '예정-소명-칭의-영화의 사슬과 35절의 고난 목록을 본문 순서대로 다룹니다.',
          christ: '그리스도의 죽으심·부활·중보가 성도의 안전의 근거로 자리 잡습니다.',
          gospel: '복음의 약속을 안전이 아니라 연합으로 정확히 구분합니다.',
          doctrine: '칭의와 견인의 교리가 본문에 붙어 있습니다.',
          logic: '논증의 각 단계가 앞 단계에 기대는 구조를 드러냅니다.',
          empathy: '고통을 부정하지 않지만, 적용이 설교자 자신에게 머뭅니다.',
          safety: '고난 가운데 있는 성도를 배려하는 어조입니다.',
          authority: '본문의 권위와 설교자의 확신이 구분되어 있습니다.',
          language: '짧은 대구와 반복이 기억을 돕습니다.'
        },
        summary: '로마서 8장의 논증을 끝까지 따라가며, 성도의 안전이 우리 사랑의 강도가 아니라 그리스도의 완성된 사역에 있다는 것을 분명히 세운 설교입니다. 고난을 부정하지 않으면서도 끊을 수 없는 사랑으로 초점을 옮기는 균형이 좋습니다.',
        formatDetected: '연속 강해',
        formatReason: '로마서 8장의 절 단위 논증을 순서대로 따라가며, 앞 문맥(5장)과의 연결을 명시합니다.',
        goodPoints: [
          { item: 'exegesis', quote: 'He has already traced the unbroken chain: foreknown, called, justified, glorified. Notice the past tense.', reason: '로마서 8:30의 사슬을 순서대로 짚고, "영화롭게 하셨다"는 과거 시제의 의미를 본문 논리로 설명합니다.' },
          { item: 'christ', quote: 'Our security does not rest on the strength of our love for God but on the finished work and ongoing intercession of Christ.', reason: '성도의 안전을 자기 사랑의 강도가 아니라 그리스도의 완성된 사역과 현재의 중보에 둡니다. 복음의 근거가 정확합니다.' },
          { item: 'language', quote: 'He does not say nothing will hurt us. He says nothing will separate us.', reason: '짧은 대구로 본문의 약속을 오해 없이 구분합니다. 회중이 기억할 수 있는 문장입니다.' }
        ],
        weakPoints: [
          {
            item: 'empathy',
            quote: 'Preach this to yourself before you preach it to anyone else.',
            issue: '적용이 설교자 자신에게 머물러, 고난 가운데 있는 회중이 이 본문을 어떻게 붙들지 구체적으로 보이지 않습니다.',
            method: '35절의 고난 목록을 오늘 회중의 언어로 다시 적고, 그 자리에서 이 본문을 어떻게 읽을지 한 문단 더하십시오.',
            rewrite: 'When the phone call comes at midnight, you will not need a new argument. You will need this sentence: nothing can separate you.',
            practice: '설교 마지막에 "이 본문을 다음 주에 붙들 사람"을 한 사람 떠올려 그 사람에게 말하듯 적용을 쓰십시오.'
          }
        ],
        rewriteHealthy: '',
        conversions: {},
        translations: [
          { original: 'If God is for us, who can be against us?', korean: '하나님이 우리를 위하시면 누가 우리를 대적하겠습니까?' },
          { original: 'He has already traced the unbroken chain: foreknown, called, justified, glorified.', korean: '그는 이미 끊어지지 않는 사슬을 따라가 보았습니다. 미리 아심, 부르심, 의롭다 하심, 영화롭게 하심입니다.' },
          { original: 'Notice the past tense.', korean: '과거 시제에 주목하십시오.' },
          { original: 'The question is not a denial of opposition.', korean: '이 질문은 대적이 없다는 부정이 아닙니다.' },
          { original: 'He is saying that none of it can sever the love of Christ.', korean: '그는 그 어느 것도 그리스도의 사랑을 끊을 수 없다고 말하는 것입니다.' },
          { original: 'God did not spare his own Son.', korean: '하나님은 자기 아들을 아끼지 않으셨습니다.' },
          { original: 'The cross is not merely the demonstration of love; it is the guarantee of every other gift.', korean: '십자가는 사랑의 시연에 그치지 않고, 다른 모든 선물의 보증입니다.' },
          { original: 'Our security does not rest on the strength of our love for God but on the finished work and ongoing intercession of Christ.', korean: '우리의 안전은 하나님을 향한 우리 사랑의 강도가 아니라, 그리스도의 완성된 사역과 지금도 이어지는 중보에 있습니다.' },
          { original: 'He does not say nothing will hurt us. He says nothing will separate us.', korean: '그는 아무것도 우리를 상하게 하지 않는다고 말하지 않습니다. 아무것도 우리를 갈라놓지 못한다고 말합니다.' },
          { original: 'Preach this to yourself before you preach it to anyone else.', korean: '다른 누구에게 전하기 전에, 먼저 자기 자신에게 이 말씀을 전하십시오.' }
        ],
        lessons: [
          '본문의 논증 구조를 따라가며 각 단계가 앞 단계에 어떻게 기대는지 명시합니다.',
          '고난을 부정하지 않고, 고난 가운데서도 끊을 수 없는 사랑으로 초점을 옮깁니다.',
          '짧은 대구와 반복으로 핵심 문장을 회중의 기억에 남깁니다.',
          '적용을 설교자 자신에게 먼저 적용한 뒤 회중에게 건넵니다.'
        ],
        expressionsGood: [
          'Our security does not rest on the strength of our love for God but on the finished work and ongoing intercession of Christ.',
          'He does not say nothing will hurt us. He says nothing will separate us.'
        ],
        expressionsAvoid: []
      }
    }
  ];

  s.expressions = [
    { id: 'sample-ex-1', kind: 'good', text: '은혜는 우리가 하나님을 향해 걸어간 거리가 아니라, 하나님이 우리를 향해 걸어오신 거리로 측정됩니다.', note: '복음의 방향을 뒤집지 않는 표현', source: '직접 추가', createdAt: '2026-11-02T10:00:00.000Z' },
    { id: 'sample-ex-2', kind: 'good', text: '기도는 하나님을 내 뜻에 맞추는 일이 아니라, 내 마음을 하나님의 뜻에 맞추는 일입니다.', note: '기도를 수단이 아닌 관계로 놓는 문장', source: '직접 추가', createdAt: '2026-11-09T10:00:00.000Z' },
    { id: 'sample-ex-3', kind: 'avoid', text: '하나님을 믿으면 모든 문제가 해결됩니다.', note: '복음의 약속을 성공과 문제 해결로 축소할 위험', source: '직접 추가', createdAt: '2026-11-09T10:05:00.000Z' },
    { id: 'sample-ex-4', kind: 'avoid', text: '여러분만 잘하면 됩니다.', note: '은혜를 인간의 결단으로 대체하는 표현', source: '직접 추가', createdAt: '2026-11-12T10:00:00.000Z' }
  ];

  s.currentId = 'sample-me-2';
  return s;
}

/* 초기 상태 로드 (샘플 정의 이후 실행) */
state = loadState();

/* =========================================================
   2) 프롬프트 · 응답 파싱 · API
   ========================================================= */

const ITEM_DEFINITIONS = {
  context: '본문의 앞뒤 문맥, 성경 책 전체의 흐름, 장르(시가서·서신·복음서 등) 안에서 본문을 읽었는가. 문맥을 찢어 인용하지 않았는가.',
  exegesis: '본문의 단어·구문·논리를 얼마나 충실히 따라갔는가. 본문이 실제로 말하는 것과 설교자가 말하는 것이 일치하는가.',
  christ: '본문에서 그리스도와 복음의 성취가 어떻게 드러나는가. 비약 없이 본문에서 그리스도로 가는 다리가 놓였는가.',
  gospel: '은혜와 복음이 인간의 결단·윤리보다 앞서는가. 설교의 무게가 율법주의나 도덕주의로 기울지 않았는가.',
  doctrine: '교리적으로 건전한가. 성경적 하나님·인간·구원론에 어긋나는 주장이나 편향이 없는가.',
  logic: '논리 흐름과 구조. 서론-본론-결론, 대지 사이의 연결, 결론이 본문에서 준비되었는가.',
  empathy: '회중의 실제 삶에 공감하고 구체적으로 적용했는가. 적용이 명령으로만 끝나지 않았는가.',
  safety: '정죄·낙인·공포 조장 없이 정서적으로 안전한가. 상처 입은 성도에게 어떻게 들릴지 고려했는가.',
  authority: '본문의 권위와 설교자의 권위를 구분하는가. 확신 있게 그러나 소통하며 전하는가.',
  language: '언어가 명료하고 아름다운가. 예화가 적절하고 기억에 남는가. 추상적 표현에 머물지 않았는가.'
};

function formatCriteriaText(format) {
  const f = FORMATS[format] || FORMATS.auto;
  return f.label + ' — ' + f.criteria.map(function (c, i) { return '(' + (i + 1) + ') ' + c; }).join(' ');
}

function sermonInfoBlock(input) {
  const langLabel = input.language === 'en' ? '영어 (문장별 한글 번역 필요)' : '한국어';
  const typeLabel = input.inputType === 'youtube' ? '유튜브 대본' : '설교 원고';
  const roleLabel = input.preacherRole === 'other' ? '다른 설교자' : '내 설교';
  return [
    '- 제목: ' + (input.title || '(없음)'),
    '- 설교자 구분: ' + roleLabel + (input.preacher ? ' / 이름: ' + input.preacher : ''),
    '- 설교 날짜: ' + (input.date || '(없음)'),
    '- 성경 본문: ' + (input.scripture || '(없음)'),
    '- 언어: ' + langLabel,
    '- 입력 유형: ' + typeLabel + (input.youtubeUrl ? ' / URL: ' + input.youtubeUrl : ''),
    '- 요청한 설교 형식: ' + (FORMATS[input.format] || FORMATS.auto).label
  ].join('\n');
}

function buildAnalysisPrompt(input) {
  const itemLines = ITEMS.map(function (it, i) {
    return '  ' + (i + 1) + '. ' + it.ko + ' — ' + ITEM_DEFINITIONS[it.key];
  }).join('\n');

  const needsTranslation = input.language === 'en';

  return [
    '당신은 30년 경력의 설교 코치입니다. 개혁주의·복음주의 신학에 뿌리를 두고, 강해 설교와 목회적 적용에 능숙합니다.',
    '아래 설교를 읽고 열 가지 항목으로 냉정하고 구체적으로 평가해 주십시오. 칭찬을 위해 점수를 올리지 말고, 정확함을 위해 근거를 남기십시오.',
    '',
    '[설교 정보]',
    sermonInfoBlock(input),
    '',
    '[설교 형식 판별 기준]',
    formatCriteriaText(input.format),
    '  형식이 "자동 판별"로 요청된 경우에도, 반드시 위 네 형식 중 하나로 판별해 format_detected에 적고 그 근거를 format_reason에 쓰십시오.',
    '',
    '[평가 항목 — 각 0점에서 10점]',
    itemLines,
    '',
    '[점수 기준]',
    '  9~10: 탁월함. 이 수준이면 다른 설교자에게 본보기로 보여 줄 수 있음.',
    '  7~8: 양호함. 설교로 온전히 기능하나 더 깊어질 여지가 있음.',
    '  5~6: 보통. 핵심은 있으나 뚜렷한 개선점이 있음.',
    '  3~4: 미흡함. 설교의 목적을 흔드는 문제가 있음.',
    '  0~2: 심각함. 본문과 어긋나거나 회중에게 해가 될 수 있음.',
    '  항목별 점수는 정수 또는 소수점 한 자리까지 쓰십시오(예: 7.5). 점수를 후하게 주지 마십시오.',
    '',
    '[근거 인용 규칙 — 매우 중요]',
    '  - quote에는 반드시 [설교 본문] 안에 있는 문장을 "한 글자도 바꾸지 않고" 그대로 복사해 넣으십시오. 요약하거나 다듬지 마십시오.',
    '  - 인용은 10자 이상 80자 이내의 한두 문장으로 고르십시오.',
    '  - 잘한 점 3개 이상, 아쉬운 점 3개 이상을 제시하되, 서로 다른 문장을 인용하십시오.',
    '  - 아쉬운 점은 반드시 원문에서 실제로 찾을 수 있는 문장이어야 합니다.',
    '',
    '[코칭 원칙]',
    '  - 아쉬운 점은 "무엇이 문제인가(issue) → 어떻게 고칠까(method) → 고쳐 쓴 예(rewrite) → 다음 설교를 위한 연습(practice)" 순서로 쓰십시오.',
    '  - rewrite는 설교자가 바로 쓸 수 있는 실제 문장으로 쓰십시오. 평가자가 아니라 동역자처럼 쓰십시오.',
    '  - 신학적으로 민감한 지적은 반드시 성경적 근거와 함께 정중하게 쓰십시오.',
    needsTranslation
      ? '  - 이 설교는 영어입니다. 본문의 핵심 문장 8~12개를 골라 원문과 한글 번역을 문장 단위로 대조해 verse_translations에 넣으십시오. 번역은 설교의 어조를 살린 자연스러운 한국어로 하십시오.'
      : '  - 한국어 설교이므로 verse_translations는 빈 배열([])로 두십시오.',
    '',
    '[다시 쓰기 — 100점 기준]',
    '  - rewrite_healthy에는 이 설교를 "건강한 설교"로 다시 쓴 원고를 넣으십시오. 원문의 좋은 문장은 살리고, 아쉬운 점을 고친 완성된 설교 원고여야 합니다.',
    '  - 이 원고는 열 가지 항목 모두 10점(총 100점)을 받을 수 있는 수준을 목표로 쓰십시오. 위에서 감점한 항목의 약점(정죄하는 표현, 본문에서 준비되지 않은 결론, 그리스도와 복음의 부재 등)이 실제로 사라지도록 고치고, 점수만 올리려고 분량을 늘리지 마십시오.',
    '  - 분량은 900~1600자(영어는 500~800단어)로, 서론-본론-결론이 있는 실제 설교 형태로 쓰십시오.',
    '',
    '[출력 형식]',
    '아래 JSON 객체 하나만 출력하십시오. 인사말, 설명, JSON 앞뒤의 다른 텍스트는 쓰지 마십시오. 코드블록을 쓰더라도 JSON만 넣으십시오.',
    '{',
    '  "format_detected": "대지 설교 | 원포인트 설교 | 연속 강해 | 주제 설교 중 하나",',
    '  "format_reason": "판별 근거 1~2문장",',
    '  "summary": "총평 3~5문장. 강점과 가장 중요한 개선점을 함께.",',
    '  "scores": {',
    '    "성경 문맥": 0, "강해 충실도": 0, "그리스도 중심": 0, "복음과 은혜": 0, "교리 건전성": 0,',
    '    "논리 흐름": 0, "공감과 적용": 0, "정서 안전": 0, "권위와 소통": 0, "언어와 예화": 0',
    '  },',
    '  "score_notes": { "성경 문맥": "한 문장 근거", "강해 충실도": "…", "그리스도 중심": "…", "복음과 은혜": "…", "교리 건전성": "…", "논리 흐름": "…", "공감과 적용": "…", "정서 안전": "…", "권위와 소통": "…", "언어와 예화": "…" },',
    '  "good_points": [ { "item": "항목명", "quote": "원문 그대로", "reason": "왜 잘했는지 2~3문장" } ],',
    '  "weak_points": [ { "item": "항목명", "quote": "원문 그대로", "issue": "무엇이 문제인가", "method": "어떻게 고칠까", "rewrite": "고쳐 쓴 예", "practice": "다음 설교 준비 연습 과제" } ],',
    '  "rewrite_healthy": { "title": "다시 쓴 설교 제목", "text": "다시 쓴 설교 원고 전문" },',
    '  "verse_translations": [ { "original": "영어 원문 문장", "korean": "한글 번역" } ],',
    '  "expressions_good": ["은혜와 복음을 잘 전한 표현 2~4개"],',
    '  "expressions_avoid": ["피해야 할·주의할 표현 2~4개"]',
    '}',
    '',
    '[설교 본문]',
    '"""',
    input.text,
    '"""',
    '',
    '이제 위 형식의 JSON만 출력하십시오.'
  ].join('\n');
}

function buildRewritePrompt(sermon, mode) {
  const analysis = sermon.analysis || {};
  const summary = analysis.summary || '';
  const weakLines = (analysis.weakPoints || []).map(function (w, i) {
    return '  ' + (i + 1) + '. [' + itemKo(w.item) + '] 문제: ' + (w.issue || '') + ' / 고칠 방향: ' + (w.method || '') + ' / 예시: ' + (w.rewrite || '');
  }).join('\n');

  const targetText = mode === 'healthy'
    ? '이 설교를 "건강한 설교"로 다시 써 주십시오.'
    : '이 설교를 "' + (FORMATS[mode.replace('format:', '')] || FORMATS.expository).label + '" 형식으로 다시 써 주십시오.';

  return [
    '당신은 30년 경력의 설교 코치이며, 설교자의 목소리를 살려 원고를 다듬는 편집자입니다.',
    targetText,
    '',
    '[조건]',
    '  - 원문의 좋은 문장과 설교자의 어조는 살리고, 아래 지적된 문제는 실제로 고치십시오.',
    '  - 본문의 문맥을 벗어나지 말고, 그리스도와 복음을 중심에 두십시오.',
    '  - 회중이 바로 들을 수 있는 완성된 설교 원고로 쓰십시오(900~1600자).',
    '  - 형식을 바꾸는 경우, 해당 형식의 구조(대지의 병렬, 하나의 명제, 절별 진행, 주제 수렴)를 실제로 따르십시오.',
    '  - 평가·설명·머리말 없이 설교 원고만 출력하십시오. 제목을 첫 줄에 쓰고 빈 줄 뒤에 본문을 쓰십시오.',
    '',
    '[설교 정보]',
    sermonInfoBlock(sermon),
    '',
    '[설교 본문]',
    '"""',
    sermon.text,
    '"""',
    '',
    '[코칭 요약]',
    summary,
    '',
    '[고칠 지점]',
    weakLines || '  (없음)',
    '',
    '이제 다시 쓴 설교 원고만 출력하십시오.'
  ].join('\n');
}

/* ---------- 100점 보완 원고 프롬프트 ---------- */
function buildPerfectPrompt(sermon) {
  const a = sermon.analysis || {};
  const scores = a.scores || {};
  const notes = a.notes || {};
  const total = totalOf(a);

  const scoreLines = ITEMS.map(function (it, i) {
    const v = Number(scores[it.key] || 0);
    const note = String(notes[it.key] || '').trim();
    return '  ' + (i + 1) + '. ' + it.ko + ' — ' + v + '점 / 10' +
      (v < 10 ? ' (감점 ' + round1(10 - v) + '점)' : ' (만점)') +
      (note ? '\n     · 감점 이유: ' + note : '');
  }).join('\n');

  const weakLines = (a.weakPoints || []).map(function (w, i) {
    return '  ' + (i + 1) + '. [' + (itemKo(w.item) || '지적') + '] 문제: ' + (w.issue || '') +
      (w.quote ? ' / 지적된 문장: "' + w.quote + '"' : '') +
      (w.method ? ' / 고칠 방향: ' + w.method : '') +
      (w.rewrite ? ' / 참고 예시: ' + w.rewrite : '');
  }).join('\n');

  const goodLines = (a.goodPoints || []).map(function (g, i) {
    return '  ' + (i + 1) + '. [' + (itemKo(g.item) || '좋은 점') + '] ' + (g.quote ? '"' + g.quote + '" — ' : '') + (g.reason || '');
  }).join('\n');

  return [
    '당신은 30년 경력의 설교 코치이며, 설교 원고를 강단에서 바로 읽을 수 있게 고쳐 주는 편집자입니다.',
    '아래 설교는 열 가지 항목으로 채점되어 현재 ' + total + '점(100점 만점)입니다. 이 설교를 다시 써서 열 가지 항목 모두 10점, 총 100점을 받을 수 있는 강단 설교 원고로 만들어 주십시오.',
    '',
    '[지켜야 할 것]',
    '  - 원문의 좋은 문장, 설교자의 어조, 본문에서 얻은 통찰은 그대로 살리십시오. 새 설교를 쓰지 말고 이 설교를 고쳐 쓰십시오.',
    '  - 점수를 올리려고 분량만 늘리지 마십시오. 감점된 항목의 약점이 실제로 사라져야 합니다.',
    '  - 본문(성경)의 문맥을 벗어나지 말고, 그리스도와 복음을 설교의 중심에 두십시오.',
    '  - 회중을 정죄하거나 겁주는 표현은 걷어 내고, 상처 입은 성도에게도 안전하게 들리는 문장으로 고치십시오.',
    '  - 10점을 받을 수 없다고 판단되는 항목이 있으면, 무엇이 부족한지 how에 솔직히 적으십시오. 점수를 위해 과장하지 마십시오.',
    '  - 원고는 서론-본론-결론이 있는 실제 설교 형태로, 1400~2200자(영어는 700~1100단어)로 쓰십시오.',
    '  - 강단에서 소리 내어 읽기 좋은 문장으로 쓰고, 소제목·머리말·평가는 원고에 넣지 마십시오.',
    '',
    '[설교 정보]',
    sermonInfoBlock(sermon),
    '',
    '[현재 점수 — 총 ' + total + '점 / 100점]',
    scoreLines,
    '',
    '[지금 잘한 점 — 반드시 살릴 것]',
    goodLines || '  (기록 없음)',
    '',
    '[감점된 지점 — 반드시 고칠 것]',
    weakLines || '  (기록 없음)',
    '',
    a.summary ? '[코칭 총평]\n' + a.summary + '\n' : '',
    '[설교 원문]',
    '"""',
    sermon.text,
    '"""',
    '',
    '[출력 형식]',
    '아래 JSON 객체 하나만 출력하십시오. 인사말·설명·코드블록 밖의 글은 쓰지 마십시오.',
    '{',
    '  "title": "고쳐 쓴 설교 제목",',
    '  "text": "100점을 목표로 고쳐 쓴 설교 원고 전문(문단은 \\n\\n으로 구분)",',
    '  "items": [',
    '    { "item": "성경 문맥", "how": "이 항목을 10점 수준으로 어떻게 고쳤는지 1~2문장" },',
    '    { "item": "강해 충실도", "how": "…" },',
    '    { "item": "그리스도 중심", "how": "…" },',
    '    { "item": "복음과 은혜", "how": "…" },',
    '    { "item": "교리 건전성", "how": "…" },',
    '    { "item": "논리 흐름", "how": "…" },',
    '    { "item": "공감과 적용", "how": "…" },',
    '    { "item": "정서 안전", "how": "…" },',
    '    { "item": "권위와 소통", "how": "…" },',
    '    { "item": "언어와 예화", "how": "…" }',
    '  ],',
    '  "summary": "이번 보완에서 가장 크게 달라진 점 2~4문장"',
    '}',
    '',
    '이제 위 JSON만 출력하십시오.'
  ].join('\n');
}

function itemKo(key) {
  return ITEM_BY_KEY[key] ? ITEM_BY_KEY[key].ko : (key || '');
}

function itemKey(name) {
  if (!name) return null;
  if (ITEM_BY_KEY[name]) return name;
  const raw = String(name).trim().toLowerCase();
  for (let i = 0; i < ITEMS.length; i++) {
    const it = ITEMS[i];
    if (it.ko.toLowerCase() === raw || String(it.short).toLowerCase() === raw) return it.key;
    for (let j = 0; j < it.aliases.length; j++) {
      if (it.aliases[j].toLowerCase() === raw) return it.key;
    }
  }
  for (let i = 0; i < ITEMS.length; i++) {
    const it = ITEMS[i];
    for (let j = 0; j < it.aliases.length; j++) {
      if (raw.indexOf(it.aliases[j].toLowerCase()) !== -1) return it.key;
    }
  }
  return null;
}

/* ---------- 응답 파싱 ---------- */
function escapeControlInJsonStrings(str) {
  let out = '';
  let inStr = false;
  let esc = false;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (esc) {
      out += ch;
      esc = false;
      continue;
    }
    if (ch === '\\') {
      out += ch;
      if (inStr) esc = true;
      continue;
    }
    if (ch === '"') {
      inStr = !inStr;
      out += ch;
      continue;
    }
    if (inStr) {
      if (ch === '\n') { out += '\\n'; continue; }
      if (ch === '\r') { out += '\\r'; continue; }
      if (ch === '\t') { out += '\\t'; continue; }
      const code = ch.charCodeAt(0);
      if (code < 0x20) { out += ' '; continue; }
    }
    out += ch;
  }
  return out;
}

function repairJsonBrackets(str) {
  const stack = [];
  let inStr = false;
  let esc = false;
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (esc) { out += ch; esc = false; continue; }
    if (ch === '\\') { out += ch; if (inStr) esc = true; continue; }
    if (ch === '"') { inStr = !inStr; out += ch; continue; }
    if (!inStr) {
      if (ch === '{' || ch === '[') {
        stack.push(ch === '{' ? '}' : ']');
        out += ch;
        continue;
      }
      if (ch === '}' || ch === ']') {
        if (stack.length && stack[stack.length - 1] !== ch) {
          while (stack.length && stack[stack.length - 1] !== ch) {
            out += stack.pop();
          }
        }
        if (stack.length && stack[stack.length - 1] === ch) {
          stack.pop();
          out += ch;
        }
        continue;
      }
    }
    out += ch;
  }
  if (inStr) out += '"';
  out = out.replace(/,\s*$/, '');
  while (stack.length) out += stack.pop();
  return out;
}

function normalizeMarkdownEscapesOutsideStrings(str) {
  let out = '';
  let inStr = false;
  let esc = false;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (esc) { out += ch; esc = false; continue; }
    if (ch === '\\') {
      if (inStr) {
        out += ch;
        esc = true;
      } else {
        const next = str[i + 1];
        if (next === '[' || next === ']' || next === '{' || next === '}' || next === '_' || next === '*') {
          continue; // 마크다운 백슬래시 제거
        }
        out += ch;
      }
      continue;
    }
    if (ch === '"') { inStr = !inStr; out += ch; continue; }
    out += ch;
  }
  return out;
}

function fixMissingArrayBrackets(str) {
  // 예: "expressions_good": "a", "b", "c", "expressions_avoid": "x", "y" }
  return str.replace(
    /("[^"\\]+"\s*:\s*)((?:"(?:\\.|[^"\\])*"\s*,\s*)+"(?:\\.|[^"\\])*")(?=\s*,\s*"[^"\\]+"\s*:|\s*})/g,
    '$1[$2]'
  );
}

/* ---------- 괄호 없는 값 나열 복구 ----------
   ChatGPT가 종종 `"items": { … }, { … }, { … }`처럼 배열 대괄호를 빼고
   객체를 쉼표로 죽 나열합니다. 어떤 키든 그런 나열을 찾아 [ ]로 감쌉니다. */
function matchJsonBraceEnd(s, start) {
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < s.length; i++) {
    const ch = s[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') { inStr = true; continue; }
    if (ch === '{' || ch === '[') { depth++; continue; }
    if (ch === '}' || ch === ']') {
      depth--;
      if (depth === 0) return i;
      if (depth < 0) return -1;
    }
  }
  return -1;
}

function wrapBareJsonRuns(str) {
  const s = String(str || '');
  const inserts = [];
  let inStr = false;
  let esc = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inStr) {
      if (esc) { esc = false; continue; }
      if (ch === '\\') { esc = true; continue; }
      if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') { inStr = true; continue; }
    if (ch !== ':') continue;
    let j = i + 1;
    while (j < s.length && /\s/.test(s[j])) j++;
    if (s[j] !== '{') continue;
    const starts = [];
    let k = j;
    let endPos = -1;
    while (k < s.length && s[k] === '{') {
      const close = matchJsonBraceEnd(s, k);
      if (close < 0) break;
      starts.push(k);
      let n = close + 1;
      while (n < s.length && /\s/.test(s[n])) n++;
      if (s[n] === ',') {
        let m = n + 1;
        while (m < s.length && /\s/.test(s[m])) m++;
        if (s[m] === '{') { k = m; continue; }
      }
      endPos = close;
      break;
    }
    if (starts.length >= 2 && endPos > 0) {
      inserts.push({ pos: starts[0], text: '[' });
      inserts.push({ pos: endPos + 1, text: ']' });
      i = endPos;
    }
  }
  if (!inserts.length) return s;
  inserts.sort(function (a, b) { return b.pos - a.pos; });
  let out = s;
  inserts.forEach(function (ins) {
    out = out.slice(0, ins.pos) + ins.text + out.slice(ins.pos);
  });
  return out;
}

/* ---------- 둥근 따옴표(스마트 따옴표) 정리 ----------
   아이패드·아이폰에서 복사한 응답은 JSON 구조를 감싸는 따옴표까지 둥근 따옴표
   (“ ” ‘ ’)로 바뀌어 옵니다. 문자열 값 안에도 “두려워하지 말라”처럼 둥근 따옴표가
   섞이기 때문에, 예전처럼 전부 "로 바꾸면 문자열이 그 자리에서 끊겨 구문이 깨집니다.
   그래서 구조 경계(키/값의 시작과 끝)에 있는 둥근 따옴표만 "로 바꾸고,
   문자열 안쪽의 둥근 따옴표는 글자 그대로 남깁니다. */
const SMART_QUOTE_CHARS = '\u201C\u201D\u201E\u201F\u2018\u2019\u201A\u201B';
const SMART_QUOTE_RE = /[\u201C\u201D\u201E\u201F\u2018\u2019\u201A\u201B]/;

function isSmartQuoteChar(ch) {
  return !!ch && SMART_QUOTE_CHARS.indexOf(ch) !== -1;
}

/* 따옴표 뒤에 `:` `,` `}` `]` 또는 입력 끝이 오면 그 따옴표는 문자열의 끝이다.
   문자열 값 속의 “인용구”는 뒤에 글자가 이어지므로 내용으로 남는다. */
function smartQuoteEndsString(s, i) {
  let j = i + 1;
  while (j < s.length) {
    const ch = s[j];
    if (ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') { j++; continue; }
    break;
  }
  if (j >= s.length) return true;
  const next = s[j];
  return next === ':' || next === ',' || next === '}' || next === ']';
}

function normalizeSmartJsonQuotes(input) {
  const s = String(input == null ? '' : input);
  if (!SMART_QUOTE_RE.test(s)) return s;
  let out = '';
  let inStr = false;
  let esc = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (esc) { out += ch; esc = false; continue; }
    if (ch === '\\') { out += ch; if (inStr) esc = true; continue; }
    const smart = isSmartQuoteChar(ch);
    if (!inStr) {
      // 문자열 밖에서는 따옴표가 곧 구조 경계다.
      if (ch === '"') { inStr = true; out += ch; continue; }
      if (smart) { inStr = true; out += '"'; continue; }
      out += ch;
      continue;
    }
    // 문자열 안: 경계로 보이는 따옴표만 닫는 따옴표로 바꾼다.
    if (ch === '"' || smart) {
      if (smartQuoteEndsString(s, i)) { inStr = false; out += '"'; continue; }
      // 값 안의 인용부호 — 둥근 따옴표는 그대로, ASCII 따옴표는 이스케이프
      out += (ch === '"') ? '\\"' : ch;
      continue;
    }
    out += ch;
  }
  if (inStr) out += '"'; // 닫히지 않은 문자열 보정
  return out;
}

function jsonParseVariants(src) {
  const out = [];
  const mdFixed = normalizeMarkdownEscapesOutsideStrings(src)
    .replace(/:\s*,/g, ': null,')
    .replace(/:\s*}/g, ': null}')
    .replace(/,\s*([}\]])/g, '$1');
  const escapedSafe = wrapBareJsonRuns(escapeControlInJsonStrings(mdFixed))
    .replace(/,\s*([}\]])/g, '$1')
    .replace(/\bTrue\b/g, 'true')
    .replace(/\bFalse\b/g, 'false')
    .replace(/\bNone\b/g, 'null');
  const smartBase = normalizeMarkdownEscapesOutsideStrings(src)
    .replace(/:\s*,/g, ': null,')
    .replace(/:\s*}/g, ': null}');
  const smartFixed = fixMissingArrayBrackets(wrapBareJsonRuns(escapeControlInJsonStrings(smartBase)))
    .replace(/,\s*([}\]])/g, '$1')
    .replace(/\bTrue\b/g, 'true')
    .replace(/\bFalse\b/g, 'false')
    .replace(/\bNone\b/g, 'null');
  const smartWrapped = wrapBareJsonRuns(escapeControlInJsonStrings(smartBase))
    .replace(/,\s*([}\]])/g, '$1');
  out.push(src, mdFixed, escapedSafe, repairJsonBrackets(escapedSafe), smartWrapped,
    repairJsonBrackets(smartWrapped), smartFixed, repairJsonBrackets(smartFixed));
  return out;
}

function tryParseJsonCandidate(raw) {
  if (!raw) return null;
  const base = String(raw).replace(/^\uFEFF/, '');
  // 1) 문맥에 맞게 둥근 따옴표를 정리한 후보 → 2) 원문 그대로 → 3) 예전 방식(전부 "로 치환)
  const sources = [
    normalizeSmartJsonQuotes(base),
    base,
    base.replace(/[\u201C\u201D]/g, '"')
  ];
  const candidates = [];
  const seen = {};
  sources.forEach(function (src) {
    jsonParseVariants(src).forEach(function (cand) {
      if (typeof cand !== 'string' || seen[cand]) return;
      seen[cand] = 1;
      candidates.push(cand);
    });
  });
  for (let i = 0; i < candidates.length; i++) {
    try {
      const obj = JSON.parse(candidates[i]);
      if (obj && typeof obj === 'object') return obj;
    } catch (e) { /* 다음 시도 */ }
  }
  return null;
}

function extractJson(text) {
  if (!text) return null;
  const src = String(text).trim();
  const candidates = [];

  // 1) 모든 코드블록(닫힌 것 + 닫히지 않은 마지막 블록 포함)
  const fenceRegex = /```(?:json|JSON)?\s*([\s\S]*?)```/g;
  let m;
  while ((m = fenceRegex.exec(src)) !== null) {
    if (m[1]) candidates.push(m[1].trim());
  }
  const openFence = src.match(/```(?:json|JSON)?\s*([\s\S]*)$/);
  if (openFence && openFence[1]) candidates.push(openFence[1].trim());

  // 2) 전체에서 첫 { ~ 마지막 } (또는 끝까지)
  const first = src.indexOf('{');
  const last = src.lastIndexOf('}');
  if (first >= 0 && last > first) candidates.push(src.slice(first, last + 1));
  if (first >= 0) candidates.push(src.slice(first));
  candidates.push(src);

  // 뒤쪽 후보(실제 응답 쪽)부터 시도하되, 점수/코칭 키가 있는 객체를 우선
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    const f = c.indexOf('{');
    const l = c.lastIndexOf('}');
    const sliced = (f >= 0 && l > f) ? c.slice(f, l + 1) : c;
    const parsed = tryParseJsonCandidate(sliced) || tryParseJsonCandidate(c);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
  }
  return null;
}

function pick(obj, keys) {
  if (!obj || typeof obj !== 'object') return undefined;
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '') return obj[k];
  }
  return undefined;
}

function normalizeAnalysis(raw, input) {
  if (!raw || typeof raw !== 'object') throw new Error('응답에서 JSON 객체를 찾지 못했습니다.');

  const scores = {};
  const notes = {};
  ITEMS.forEach(function (it) { scores[it.key] = 0; notes[it.key] = ''; });

  let rawScores = pick(raw, ['scores', 'score', '점수', '항목별 점수', 'item_scores']);
  if (Array.isArray(rawScores)) {
    const asObj = {};
    rawScores.forEach(function (entry) {
      if (!entry || typeof entry !== 'object') return;
      const name = pick(entry, ['item', 'name', '항목', '항목명']);
      const val = pick(entry, ['score', 'value', '점수']);
      if (name) asObj[name] = val;
    });
    rawScores = asObj;
  }
  if (rawScores && typeof rawScores === 'object') {
    Object.keys(rawScores).forEach(function (name) {
      const key = itemKey(name);
      if (!key) return;
      const val = numberToScore(rawScores[name]);
      if (val !== null) scores[key] = val;
    });
  }
  // 일부 모델이 최상위에 항목 점수를 흩어 놓는 경우
  ITEMS.forEach(function (it) {
    if (scores[it.key]) return;
    const direct = pick(raw, [it.ko, it.key]);
    if (direct !== undefined) {
      const val = numberToScore(direct);
      if (val !== null) scores[it.key] = val;
    }
  });

  let rawNotes = pick(raw, ['score_notes', 'notes', '점수 근거', '항목별 근거', 'comments']);
  if (rawNotes && typeof rawNotes === 'object') {
    Object.keys(rawNotes).forEach(function (name) {
      const key = itemKey(name);
      if (key && rawNotes[name]) notes[key] = String(rawNotes[name]);
    });
  }

  const goodPoints = normalizeGood(raw);
  const weakPoints = normalizeWeak(raw);

  let rewriteHealthy = '';
  const rawRewrite = pick(raw, ['rewrite_healthy', 'rewrite', '다시 쓰기', 'rewritten', 'healthy_rewrite']);
  if (rawRewrite) {
    if (typeof rawRewrite === 'string') rewriteHealthy = rawRewrite;
    else rewriteHealthy = String(pick(rawRewrite, ['text', '본문', 'content', '설교']) || '');
  }

  let translations = [];
  const rawTrans = pick(raw, ['verse_translations', 'translations', '번역', '문장별 번역', 'translation']);
  if (Array.isArray(rawTrans)) {
    translations = rawTrans.map(function (t) {
      if (typeof t === 'string') {
        const parts = t.split(/\s*(?:→|->|—|\|)\s*/);
        return { original: parts[0] || t, korean: parts[1] || '' };
      }
      if (t && typeof t === 'object') {
        return {
          original: String(pick(t, ['original', '원문', 'en', 'source', 'sentence']) || ''),
          korean: String(pick(t, ['korean', '번역', 'ko', 'translation', '한글']) || '')
        };
      }
      return null;
    }).filter(function (t) { return t && (t.original || t.korean); });
  }

  function strList(v) {
    if (!v) return [];
    if (!Array.isArray(v)) v = [v];
    return v.map(function (x) {
      if (typeof x === 'string') return x;
      if (x && typeof x === 'object') return String(pick(x, ['text', '표현', 'quote', 'expression']) || '');
      return '';
    }).filter(Boolean);
  }

  const lessons = strList(pick(raw, ['lessons', '배울 점', 'takeaways']));

  const out = {
    scores: scores,
    notes: notes,
    summary: String(pick(raw, ['summary', '총평', 'overall', 'overview']) || ''),
    formatDetected: String(pick(raw, ['format_detected', 'format', '설교 형식', 'detected_format']) || (FORMATS[input.format] || FORMATS.auto).label),
    formatReason: String(pick(raw, ['format_reason', '형식 판별 근거', 'format_notes']) || ''),
    goodPoints: goodPoints,
    weakPoints: weakPoints,
    rewriteHealthy: rewriteHealthy,
    conversions: {},
    translations: translations,
    lessons: lessons,
    expressionsGood: strList(pick(raw, ['expressions_good', '좋은 표현'])),
    expressionsAvoid: strList(pick(raw, ['expressions_avoid', '주의할 표현', '피해야 할 표현']))
  };

  const allZero = ITEMS.every(function (it) { return !scores[it.key]; });
  if (allZero) throw new Error('응답에서 항목별 점수를 찾지 못했습니다. scores 항목이 있는지 확인해 주세요.');

  return cleanStringsDeep(out);
}

function normalizeGood(raw) {
  let list = pick(raw, ['good_points', 'goodPoints', '잘한 점', 'strengths', '강점']);
  if (!list && Array.isArray(pick(raw, ['good']))) list = pick(raw, ['good']);
  if (!list) return [];
  if (!Array.isArray(list)) list = [list];
  return list.map(function (p) {
    if (typeof p === 'string') return { item: null, quote: p, reason: '' };
    if (!p || typeof p !== 'object') return null;
    return {
      item: itemKey(pick(p, ['item', '항목', 'category', 'area'])),
      quote: String(pick(p, ['quote', '문장', 'sentence', 'evidence', '근거']) || ''),
      reason: String(pick(p, ['reason', '이유', 'why', 'comment', '코멘트']) || '')
    };
  }).filter(function (p) { return p && (p.quote || p.reason); });
}

function normalizeWeak(raw) {
  let list = pick(raw, ['weak_points', 'weakPoints', '아쉬운 점', 'improvements', '개선점']);
  if (!list && Array.isArray(pick(raw, ['weak']))) list = pick(raw, ['weak']);
  if (!list) return [];
  if (!Array.isArray(list)) list = [list];
  return list.map(function (p) {
    if (typeof p === 'string') return { item: null, quote: p, issue: '', method: '', rewrite: '', practice: '' };
    if (!p || typeof p !== 'object') return null;
    return {
      item: itemKey(pick(p, ['item', '항목', 'category', 'area'])),
      quote: String(pick(p, ['quote', '문장', 'sentence', 'evidence', '근거']) || ''),
      issue: String(pick(p, ['issue', '문제', 'problem', 'what']) || ''),
      method: String(pick(p, ['method', '방법', 'how', 'how_to_fix', 'solution']) || ''),
      rewrite: String(pick(p, ['rewrite', '고쳐 쓴 예', 'example', 'better']) || ''),
      practice: String(pick(p, ['practice', '연습', 'exercise', 'drill']) || '')
    };
  }).filter(function (p) { return p && (p.quote || p.issue); });
}

/* ---------- 100점 보완 원고 파싱 ---------- */

/* JSON이 날것으로 남았는지 판별 (스마트 따옴표 포함) */
function looksLikeJsonBlob(text) {
  if (!text) return false;
  const s = String(text).replace(/[\u201C\u201D\u201E\u201F\u2018\u2019]/g, '"');
  if (!/"\s*(?:items|title|text|summary|how|item)\s*"\s*:/.test(s)) return false;
  return s.indexOf('{') !== -1;
}

/* 값 문자열의 끝인지 확인: 뒤에 `, "다음키":` 또는 `}` `, {` `, [`가 오면 끝으로 본다. */
function jsonishValueBoundary(s, i) {
  const tail = s.slice(i + 1);
  if (!tail.trim()) return true;
  return /^\s*(?:,\s*"[^"\\\n]{1,40}"\s*:|,\s*[\[{]|\})/.test(tail.slice(0, 200));
}

/* 따옴표로 시작하는 문자열을 읽는다. 문자열 안의 실제 줄바꿈도 그대로 담는다. */
function readJsonishString(s, start) {
  let i = start + 1;
  let out = '';
  while (i < s.length) {
    const ch = s[i];
    if (ch === '\\') {
      const next = s[i + 1];
      if (next === 'n') out += '\n';
      else if (next === 't') out += '\t';
      else if (next === 'r') out += '\r';
      else if (next === '"') out += '"';
      else if (next === '\\') out += '\\';
      else if (next === '/') out += '/';
      else if (next === 'u') {
        const hex = s.slice(i + 2, i + 6);
        if (/^[0-9a-fA-F]{4}$/.test(hex)) {
          out += String.fromCharCode(parseInt(hex, 16));
          i += 6;
          continue;
        }
        out += 'u';
      } else out += (next === undefined ? '' : next);
      i += 2;
      continue;
    }
    if (ch === '"') {
      if (jsonishValueBoundary(s, i)) return { value: out, end: i + 1 };
      out += '"';
      i++;
      continue;
    }
    out += ch;
    i++;
  }
  return { value: out, end: s.length };
}

function jsonishKeyString(s, keys) {
  for (let k = 0; k < keys.length; k++) {
    let re;
    try { re = new RegExp('"' + keys[k] + '"\\s*:\\s*"'); } catch (e) { continue; }
    const m = re.exec(s);
    if (!m) continue;
    const res = readJsonishString(s, m.index + m[0].length - 1);
    if (res && String(res.value).trim()) return String(res.value);
  }
  return '';
}

function jsonishItemRows(s) {
  const rows = [];
  const startM = /"items"\s*:\s*/i.exec(s);
  if (!startM) return rows;
  let region = s.slice(startM.index + startM[0].length);
  const sumM = /"summary"\s*:/i.exec(region);
  if (sumM) region = region.slice(0, sumM.index);
  const nameRe = /"item"\s*:\s*"/gi;
  let m;
  while ((m = nameRe.exec(region)) !== null) {
    const nameRes = readJsonishString(region, m.index + m[0].length - 1);
    const name = String(nameRes.value || '').trim();
    let how = '';
    let endAt = nameRes.end;
    const after = region.slice(nameRes.end, nameRes.end + 240);
    const howM = /"how"\s*:\s*"/i.exec(after);
    if (howM) {
      const howRes = readJsonishString(region, nameRes.end + howM.index + howM[0].length - 1);
      how = String(howRes.value || '').trim();
      endAt = Math.max(endAt, howRes.end);
    }
    const key = itemKey(name);
    if (name || how) rows.push({ item: key || null, name: key ? itemKo(key) : name, how: how });
    nameRe.lastIndex = Math.max(nameRe.lastIndex, endAt);
  }
  return rows;
}

/* JSON 파싱이 실패해도 title/text/items 값을 문자열에서 직접 뽑아낸다. */
function extractPerfectJsonish(raw) {
  // 구조 경계의 둥근 따옴표만 "로 바꾸고, 값 안의 “인용구”는 그대로 둔다.
  const s = normalizeSmartJsonQuotes(raw);
  const out = { title: '', text: '', summary: '', items: [] };
  if (s.indexOf('{') === -1) return out;
  out.title = jsonishKeyString(s, ['title', '제목']);
  out.text = jsonishKeyString(s, ['text', 'manuscript', 'sermon_text', '설교원고', '설교_원고', '원고', '본문']);
  out.summary = jsonishKeyString(s, ['summary', '총평', '보완 요약']);
  out.items = jsonishItemRows(s);
  if (looksLikeJsonBlob(out.text)) out.text = '';
  if (looksLikeJsonBlob(out.title)) out.title = '';
  return out;
}

/* 저장된 100점 원고에 날것 JSON이 섞여 있으면 순수 원고로 되살린다. */
function repairPerfect(pf) {
  if (!pf) return;
  const text = String(pf.text || '');
  const badTitle = looksLikeJsonBlob(pf.title);
  if (!looksLikeJsonBlob(text) && !badTitle) return;
  const j = extractPerfectJsonish(text || String(pf.title || ''));
  if (j.text && !looksLikeJsonBlob(j.text)) pf.text = tidyPerfectText(cleanLiteralNewlines(j.text));
  const curTitle = String(pf.title || '').trim();
  if (j.title && (!curTitle || badTitle || /원고|보완/.test(curTitle))) pf.title = cleanLiteralNewlines(j.title);
  if (!pf.summary && j.summary) pf.summary = cleanLiteralNewlines(j.summary);
  if ((!pf.items || !pf.items.length) && j.items.length) pf.items = j.items;
}

function repairPerfectState(s) {
  (s.sermons || []).forEach(function (sermon) {
    const pf = sermon && sermon.analysis && sermon.analysis.perfect;
    if (pf) repairPerfect(pf);
  });
  return s;
}

function perfectOf(s) {
  return (s && s.analysis && s.analysis.perfect) || null;
}

function perfectScoreSum(analysis) {
  let sum = 0;
  ITEMS.forEach(function (it) { sum += Number(((analysis || {}).scores || {})[it.key] || 0); });
  return round1(sum);
}

function perfectGaps(analysis) {
  return ITEMS.map(function (it) {
    return { it: it, v: Number(((analysis || {}).scores || {})[it.key] || 0) };
  }).filter(function (x) { return x.v < 10; })
    .sort(function (x, y) { return x.v - y.v; });
}

function tidyPerfectText(text) {
  return String(text || '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[\u200b\u200c\u200d\ufeff]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalizePerfectItems(raw) {
  let list = pick(raw, ['items', 'supplements', 'changes', 'item_notes', '보완_내역', '보완내역', '보완 포인트']);
  const rows = [];
  const push = function (name, how) {
    const key = itemKey(name);
    const label = key ? itemKo(key) : String(name || '').trim();
    const body = String(how === undefined || how === null ? '' : how).trim();
    if (!label && !body) return;
    rows.push({ item: key || null, name: label, how: body });
  };

  if (Array.isArray(list)) {
    list.forEach(function (entry) {
      if (entry === null || entry === undefined) return;
      if (typeof entry === 'string') {
        const m = entry.match(/^\s*([^:：—–]{2,20})\s*[:：—–]\s*([\s\S]+)$/);
        if (m) push(m[1], m[2]);
        return;
      }
      if (typeof entry !== 'object') return;
      push(
        pick(entry, ['item', 'name', '항목', '항목명', 'category', 'area']),
        pick(entry, ['how', 'note', 'change', 'fix', 'detail', 'description', 'reason', 'text', '설명', '보완', '고친 내용'])
      );
    });
  } else if (list && typeof list === 'object') {
    const singleKeys = ['item', 'name', '항목', '항목명', 'how', 'note', 'note_text', '설명', '보완'];
    const isSingleEntry = singleKeys.some(function (k) { return Object.prototype.hasOwnProperty.call(list, k); });
    if (isSingleEntry) {
      push(
        pick(list, ['item', 'name', '항목', '항목명']),
        pick(list, ['how', 'note', 'change', 'fix', 'detail', 'description', '설명', '보완'])
      );
      return rows;
    }
    Object.keys(list).forEach(function (name) {
      const v = list[name];
      if (!name || name === '_note' || name === '_설명') return;
      if (typeof v === 'string' || typeof v === 'number') push(name, v);
      else if (v && typeof v === 'object') push(name, pick(v, ['how', 'note', '설명', 'text']));
    });
  }
  return rows;
}

function parsePerfectPlain(raw, sermon) {
  let text = String(raw || '').replace(/\r\n?/g, '\n').trim();
  text = text.replace(/^\s*```[a-zA-Z]*[^\n]*\n/, '').replace(/\n?```\s*$/, '').trim();

  const out = { title: '', text: '', summary: '', items: [] };
  const lines = text.split('\n');

  // 앞쪽의 제목 줄을 분리합니다.
  for (let i = 0; i < Math.min(4, lines.length); i++) {
    const t = lines[i].trim();
    if (!t) continue;
    let m = t.match(/^(?:설교\s*)?제목\s*[:：]\s*(.+)$/);
    if (m) {
      out.title = m[1].trim();
      lines.splice(i, 1);
    } else if (/^#{1,3}\s*\S/.test(t) && t.replace(/^#+\s*/, '').length <= 60) {
      out.title = t.replace(/^#+\s*/, '').trim();
      lines.splice(i, 1);
    }
    break;
  }

  // 뒤쪽의 보완 내역 구역을 떼어 냅니다.
  const noteStart = /^[\[【]?\s*(?:보완\s*내역|보완\s*포인트|항목별\s*보완(?:\s*설명)?|보완\s*설명|어떻게\s*고쳤|고친\s*내용)\s*[\]】]?\s*[:：]?\s*$/i;
  let cut = -1;
  for (let i = lines.length - 1; i >= 0; i--) {
    if (noteStart.test(lines[i].trim())) { cut = i; break; }
  }
  let bodyLines = lines;
  let noteLines = [];
  if (cut >= 0) {
    bodyLines = lines.slice(0, cut);
    noteLines = lines.slice(cut + 1);
  }

  noteLines.forEach(function (line) {
    const t = line.trim().replace(/^[-*•·]\s*/, '').replace(/^\d+[.)]\s*/, '').replace(/^\*\*|\*\*$/g, '');
    if (!t) return;
    const m = t.match(/^([^:：—–]{2,20})\s*[:：—–]\s*([\s\S]+)$/);
    if (m) {
      const key = itemKey(m[1]);
      out.items.push({ item: key || null, name: key ? itemKo(key) : m[1].trim(), how: m[2].trim() });
    }
  });

  out.text = tidyPerfectText(bodyLines.join('\n').replace(/^[-=_*\s]{3,}$/gm, ''));
  if (!out.title) {
    const firstLine = (bodyLines.find(function (l) { return l.trim(); }) || '').trim().replace(/^[#*"]+|[#*"]+$/g, '');
    if (firstLine && firstLine.length <= 40 && !/[.!?。]$/.test(firstLine)) out.title = firstLine;
  }
  return out;
}

function normalizePerfect(raw, sermon) {
  const a = (sermon && sermon.analysis) || {};
  const out = {
    title: '',
    text: '',
    items: [],
    summary: '',
    scoreBefore: perfectScoreSum(a),
    createdAt: new Date().toISOString()
  };

  let obj = null;
  if (raw && typeof raw === 'object') obj = raw;
  else if (typeof raw === 'string') obj = extractJson(raw);

  if (obj) {
    let text = pick(obj, ['text', 'manuscript', 'sermon_text', 'content', 'body', 'rewritten', '원고', '설교원고', '설교_원고', '본문']);
    if (text && typeof text === 'object') text = pick(text, ['text', '본문', 'content']);
    if (typeof text === 'string') out.text = text.trim();
    out.title = String(pick(obj, ['title', '제목', 'rewritten_title', 'new_title']) || '').trim();
    out.summary = String(pick(obj, ['summary', '총평', 'overview', 'note', '보완 요약']) || '').trim();
    out.items = normalizePerfectItems(obj);
  }

  // JSON 구조가 남은 날것 응답(파싱 실패·부분 실패)은 문자열에서 직접 뽑아냅니다.
  // 원고 text에 "items"나 JSON 기호가 절대 섞이지 않도록 하는 방어선입니다.
  const rawStr = typeof raw === 'string' ? raw : '';
  const jsonish = rawStr ? extractPerfectJsonish(rawStr) : null;
  if (jsonish && jsonish.text) {
    const needText = !out.text || looksLikeJsonBlob(out.text) || out.text.replace(/\s/g, '').length < 40;
    if (needText) {
      out.text = jsonish.text;
      if (jsonish.title) out.title = jsonish.title;
      if (jsonish.summary && !out.summary) out.summary = jsonish.summary;
      if (jsonish.items.length && !out.items.length) out.items = jsonish.items;
    } else if (!out.items.length && jsonish.items.length) {
      out.items = jsonish.items;
    }
  }

  if (!out.text) {
    const plain = parsePerfectPlain(typeof raw === 'string' ? raw : '', sermon);
    out.text = plain.text;
    if (!out.title) out.title = plain.title;
    if (!out.summary) out.summary = plain.summary;
    if (!out.items.length) out.items = plain.items;
  }

  // 마지막 방어: 그래도 JSON 찌꺼기가 남아 있으면 원고로 쓰지 않습니다.
  if (looksLikeJsonBlob(out.text)) out.text = '';

  out.text = tidyPerfectText(cleanLiteralNewlines(out.text));
  out.title = cleanLiteralNewlines(out.title);
  out.summary = cleanLiteralNewlines(out.summary);
  out.items = out.items.map(function (r) {
    return { item: r.item, name: cleanLiteralNewlines(r.name), how: cleanLiteralNewlines(r.how) };
  });
  if (!out.text || out.text.replace(/\s/g, '').length < 80) {
    throw new Error('응답에서 설교 원고를 찾지 못했습니다. 원고 전문이 들어 있게 다시 붙여넣어 주세요.');
  }
  if (!out.title) out.title = String((sermon && sermon.title) || '설교') + ' (100점 보완 원고)';
  out.title = out.title.replace(/^#{1,6}\s*/, '').replace(/^["'“”‘’]+|["'“”‘’]+$/g, '').trim();
  return out;
}

/* ---------- 설교 객체 만들기 ---------- */
function makeSermonFromInput(input, analysis) {
  return {
    id: uid('s'),
    title: input.title || '제목 없는 설교',
    preacherRole: input.preacherRole || 'me',
    preacher: input.preacher || (input.preacherRole === 'me' ? '유효석' : ''),
    date: input.date || todayISO(),
    scripture: input.scripture || '',
    language: input.language || 'ko',
    inputType: input.inputType || 'manuscript',
    youtubeUrl: input.youtubeUrl || '',
    format: input.format || 'auto',
    isReference: false,
    createdAt: new Date().toISOString(),
    text: input.text || '',
    analysis: analysis
  };
}

/* ---------- API ---------- */
function activeProvider() {
  return state.settings.provider === 'anthropic' ? 'anthropic' : 'openai';
}

function apiKeyFor(provider) {
  return provider === 'anthropic' ? (state.settings.anthropicKey || '') : (state.settings.openaiKey || '');
}

function apiModelFor(provider) {
  return provider === 'anthropic'
    ? (state.settings.anthropicModel || 'claude-sonnet-4-5')
    : (state.settings.openaiModel || 'gpt-4o-mini');
}

async function callAI(prompt, opts) {
  const options = opts || {};
  const provider = options.provider || activeProvider();
  const key = apiKeyFor(provider);
  if (!key) throw new Error('API 키가 없습니다. 설정에서 키를 입력해 주세요.');

  if (provider === 'anthropic') {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify({
        model: apiModelFor('anthropic'),
        max_tokens: options.maxTokens || 8000,
        temperature: 0.3,
        system: options.system || '당신은 한국어로 답하는 설교 코치입니다.',
        messages: [{ role: 'user', content: prompt }]
      })
    });
    const data = await res.json().catch(function () { return null; });
    if (!res.ok) {
      const msg = data && data.error && data.error.message ? data.error.message : ('HTTP ' + res.status);
      throw new Error('Anthropic 오류: ' + msg);
    }
    if (!data || !Array.isArray(data.content)) throw new Error('Anthropic 응답을 읽지 못했습니다.');
    return data.content.map(function (c) { return c.text || ''; }).join('\n');
  }

  const body = {
    model: apiModelFor('openai'),
    temperature: 0.3,
    messages: [
      { role: 'system', content: options.system || '당신은 한국어로 답하는 설교 코치입니다.' },
      { role: 'user', content: prompt }
    ]
  };
  if (options.json !== false) body.response_format = { type: 'json_object' };
  if (options.maxTokens) body.max_tokens = options.maxTokens;

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(function () { return null; });
  if (!res.ok) {
    const msg = data && data.error && data.error.message ? data.error.message : ('HTTP ' + res.status);
    throw new Error('OpenAI 오류: ' + msg);
  }
  if (!data || !data.choices || !data.choices[0]) throw new Error('OpenAI 응답을 읽지 못했습니다.');
  return data.choices[0].message.content || '';
}

async function testApiConnection() {
  const provider = activeProvider();
  const key = apiKeyFor(provider);
  if (!key) throw new Error('먼저 API 키를 입력해 주세요.');
  if (provider === 'anthropic') {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify({
        model: apiModelFor('anthropic'),
        max_tokens: 8,
        messages: [{ role: 'user', content: '연결 확인. "확인"이라고만 답하세요.' }]
      })
    });
    const data = await res.json().catch(function () { return null; });
    if (!res.ok) {
      const msg = data && data.error && data.error.message ? data.error.message : ('HTTP ' + res.status);
      throw new Error('Anthropic: ' + msg);
    }
    return 'Anthropic 연결 확인됨 · ' + apiModelFor('anthropic');
  }
  const res = await fetch('https://api.openai.com/v1/models', {
    headers: { authorization: 'Bearer ' + key }
  });
  if (!res.ok) {
    const data = await res.json().catch(function () { return null; });
    const msg = data && data.error && data.error.message ? data.error.message : ('HTTP ' + res.status);
    throw new Error('OpenAI: ' + msg);
  }
  return 'OpenAI 연결 확인됨 · ' + apiModelFor('openai');
}

/* =========================================================
   3) 차트 (인라인 SVG)
   ========================================================= */

function scoreArray(analysis) {
  return ITEMS.map(function (it) { return Number((analysis.scores || {})[it.key] || 0); });
}

function radarSVG(scores, opts) {
  opts = opts || {};
  const W = 460, H = 400, cx = 230, cy = 198, R = 122, n = ITEMS.length;
  const ang = function (i) { return -Math.PI / 2 + i * 2 * Math.PI / n; };
  const pt = function (i, val) {
    const a = ang(i), rr = R * clamp(val, 0, 10) / 10;
    return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)];
  };
  const poly = function (vals) {
    return vals.map(function (v, i) {
      const p = pt(i, v);
      return p[0].toFixed(1) + ',' + p[1].toFixed(1);
    }).join(' ');
  };

  let out = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="열 가지 항목 레이더 차트">';
  [2, 4, 6, 8, 10].forEach(function (v) {
    out += '<polygon points="' + poly(ITEMS.map(function () { return v; })) + '" fill="' + (v === 10 ? '#fbf7ec' : 'none') + '" stroke="#e3dbc9" stroke-width="1"/>';
  });
  ITEMS.forEach(function (it, i) {
    const p = pt(i, 10);
    out += '<line x1="' + cx + '" y1="' + cy + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) + '" stroke="#e8e1d2" stroke-width="1"/>';
  });
  if (opts.second) {
    out += '<polygon points="' + poly(opts.second.map(function (v) { return clamp(v, 0, 10); })) + '" fill="rgba(122,35,51,.10)" stroke="#7a2333" stroke-width="2" stroke-dasharray="6 4"/>';
  }
  out += '<polygon points="' + poly(scores) + '" fill="rgba(29,44,71,.16)" stroke="#1d2c47" stroke-width="2.4"/>';
  scores.forEach(function (v, i) {
    const p = pt(i, v);
    out += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="3.6" fill="#1d2c47"/>';
  });
  ITEMS.forEach(function (it, i) {
    const a = ang(i);
    const lx = cx + (R + 27) * Math.cos(a);
    const ly = cy + (R + 27) * Math.sin(a);
    const cosv = Math.cos(a), sinv = Math.sin(a);
    const anchor = cosv > 0.25 ? 'start' : (cosv < -0.25 ? 'end' : 'middle');
    const dy = sinv < -0.9 ? -8 : (sinv > 0.9 ? 14 : 0);
    out += '<text x="' + lx.toFixed(1) + '" y="' + (ly + dy).toFixed(1) + '" text-anchor="' + anchor + '" font-size="14" fill="#3d4654" font-family="Pretendard, Apple SD Gothic Neo, sans-serif">' + esc(it.short) + '</text>';
    out += '<text x="' + lx.toFixed(1) + '" y="' + (ly + dy + 17).toFixed(1) + '" text-anchor="' + anchor + '" font-size="14" font-weight="700" fill="#1d2c47" font-family="Georgia, serif">' + scores[i] + '</text>';
  });
  out += '</svg>';
  return out;
}

function gaugeSVG(total) {
  const r = 54, c = 2 * Math.PI * r;
  const frac = clamp(total, 0, 100) / 100;
  const color = total >= 80 ? '#2f6b47' : (total >= 60 ? '#a8823c' : '#7a2333');
  return '<div class="gauge-ring"><svg viewBox="0 0 130 130" aria-hidden="true">' +
    '<circle cx="65" cy="65" r="' + r + '" fill="none" stroke="#e7dfcf" stroke-width="11"/>' +
    '<circle cx="65" cy="65" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="11" stroke-linecap="round" stroke-dasharray="' + (c * frac).toFixed(1) + ' ' + c.toFixed(1) + '"/>' +
    '</svg><div class="gauge-num"><b>' + total + '</b><span>/ 100점</span></div></div>';
}

function lineChartSVG(series, labels) {
  const W = 700, H = 330;
  const pad = { l: 46, r: 26, t: 26, b: 54 };
  const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
  const n = labels.length;
  const X = function (i) { return n <= 1 ? pad.l + iw / 2 : pad.l + iw * i / (n - 1); };
  const Y = function (v) { return pad.t + ih * (1 - clamp(v, 0, 100) / 100); };

  let out = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="날짜별 성장 그래프">';
  for (let v = 0; v <= 100; v += 20) {
    const y = Y(v);
    out += '<line x1="' + pad.l + '" y1="' + y.toFixed(1) + '" x2="' + (W - pad.r) + '" y2="' + y.toFixed(1) + '" stroke="' + (v === 0 ? '#c9c0ad' : '#e8e1d2') + '" stroke-width="1"/>';
    out += '<text x="' + (pad.l - 8) + '" y="' + (y + 4).toFixed(1) + '" text-anchor="end" font-size="12" fill="#8a8578" font-family="sans-serif">' + v + '</text>';
  }
  labels.forEach(function (lb, i) {
    out += '<text x="' + X(i).toFixed(1) + '" y="' + (H - pad.b + 24) + '" text-anchor="middle" font-size="12" fill="#6b6f78" font-family="sans-serif">' + esc(lb) + '</text>';
  });
  series.forEach(function (se) {
    const pts = se.values.map(function (v, i) { return X(i).toFixed(1) + ',' + Y(v).toFixed(1); }).join(' ');
    out += '<polyline points="' + pts + '" fill="none" stroke="' + se.color + '" stroke-width="' + (se.width || 2.6) + '" stroke-linejoin="round" stroke-linecap="round"' + (se.dash ? ' stroke-dasharray="6 5"' : '') + '/>';
    se.values.forEach(function (v, i) {
      out += '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(v).toFixed(1) + '" r="' + (se.r || 4) + '" fill="' + se.color + '"/>';
      if (se.labelPoints) {
        out += '<text x="' + X(i).toFixed(1) + '" y="' + (Y(v) - 11).toFixed(1) + '" text-anchor="middle" font-size="12" font-weight="700" fill="' + se.color + '" font-family="Georgia, serif">' + v + '</text>';
      }
    });
  });
  out += '</svg>';
  return out;
}

/* =========================================================
   4) 화면 렌더링
   ========================================================= */

function renderAll() {
  updateModeUI();
  renderReport();
  renderLibrary();
  renderGrowth();
  renderCompare();
  renderExpressions();
  renderStudy();
}

/* ---------- 리포트 ---------- */
function renderReport() {
  const s = currentSermon();
  const empty = $('#report-empty');
  const body = $('#report-body');
  if (!empty || !body) return;
  if (!s || !s.analysis) {
    empty.hidden = false;
    body.hidden = true;
    return;
  }
  empty.hidden = true;
  body.hidden = false;

  const a = s.analysis;
  $('#rp-eyebrow').textContent = (s.preacherRole === 'me' ? '내 설교' : '다른 설교자') + ' · ' + fmtDate(s.date);
  $('#rp-title').textContent = s.title;
  $('#rp-meta').textContent = [s.scripture, s.preacher].filter(Boolean).join(' · ');

  const badges = [];
  badges.push('<span class="badge">' + esc(a.formatDetected || (FORMATS[s.format] || FORMATS.auto).label) + '</span>');
  badges.push('<span class="badge">' + (s.language === 'en' ? '영어 설교' : '한국어 설교') + '</span>');
  badges.push('<span class="badge">' + (s.inputType === 'youtube' ? '유튜브 대본' : '설교 원고') + '</span>');
  if (s.youtubeUrl && /^https?:\/\//i.test(s.youtubeUrl)) {
    badges.push('<a class="badge" href="' + esc(s.youtubeUrl) + '" target="_blank" rel="noopener noreferrer">유튜브 원본 ↗</a>');
  }
  if (s.isReference) badges.push('<span class="badge ref">기준 설교</span>');
  $('#rp-badges').innerHTML = badges.join('');

  $('#rp-gauge').innerHTML = gaugeSVG(totalOf(a));

  renderCoaching(s);
  renderHighlight(s);
  renderRewritePanel(s);
  renderTranslate(s);
  renderPerfect(s);
}

function renderCoaching(s) {
  const a = s.analysis;
  const total = totalOf(a);
  const theologyAvg = Math.round(areaAverage(a, 'theology') * 10);
  const deliveryAvg = Math.round(areaAverage(a, 'delivery') * 10);

  const scoreRows = ITEMS.map(function (it) {
    const v = Number(a.scores[it.key] || 0);
    return '<li class="score-item">' +
      '<div class="score-line">' +
        '<span class="score-name">' + esc(it.ko) + '</span>' +
        '<span class="score-area">' + esc(it.areaKo) + '</span>' +
        '<span class="score-val">' + v + '<span> / 10 · ' + Math.round(v * 10) + '점</span></span>' +
      '</div>' +
      '<div class="score-bar" role="img" aria-label="' + esc(it.ko) + ' ' + v + '점"><i class="' + scoreClass(v) + '" style="width:' + (v * 10) + '%"></i></div>' +
      (a.notes[it.key] ? '<p class="score-note">' + esc(a.notes[it.key]) + '</p>' : '') +
    '</li>';
  }).join('');

  const goodHTML = (a.goodPoints && a.goodPoints.length)
    ? '<ul class="point-list">' + a.goodPoints.map(function (p, i) { return goodPointHTML(s, p, i); }).join('') + '</ul>'
    : '<div class="empty-mini">기록된 잘한 점이 없습니다.</div>';

  const weakHTML = (a.weakPoints && a.weakPoints.length)
    ? '<ul class="point-list">' + a.weakPoints.map(function (p, i) { return weakPointHTML(s, p, i); }).join('') + '</ul>'
    : '<div class="empty-mini">기록된 아쉬운 점이 없습니다.</div>';

  let exprCard = '';
  const eg = a.expressionsGood || [], ea = a.expressionsAvoid || [];
  if (eg.length || ea.length) {
    exprCard = '<div class="card report-card"><h3>이 설교에서 건진 표현 <span class="sub">한 번 누르면 표현 모음에 담깁니다</span></h3>' +
      (eg.length ? '<p class="score-note" style="margin-bottom:.4rem">은혜와 복음을 잘 전한 표현</p>' + eg.map(function (t) {
        return '<div class="expr-item" style="margin-bottom:.5rem"><q>' + esc(t) + '</q><div class="expr-item-foot"><span class="expr-source">건져 올린 표현</span><button class="btn btn-ghost btn-small" data-save-expr="good" data-expr-text="' + esc(t) + '">담기</button></div></div>';
      }).join('') : '') +
      (ea.length ? '<p class="score-note" style="margin:.8rem 0 .4rem">피해야 할 · 주의할 표현</p>' + ea.map(function (t) {
        return '<div class="expr-item" style="margin-bottom:.5rem;border-left-color:var(--warn)"><q>' + esc(t) + '</q><div class="expr-item-foot"><span class="expr-source">주의할 표현</span><button class="btn btn-ghost btn-small" data-save-expr="avoid" data-expr-text="' + esc(t) + '">담기</button></div></div>';
      }).join('') : '') +
      '</div>';
  }

  $('#rpanel-coaching').innerHTML =
    '<div class="card report-card">' +
      '<h3>총평</h3>' +
      '<p class="summary-text">' + esc(a.summary || '총평이 없습니다.') + '</p>' +
      (a.formatReason ? '<p class="score-note" style="margin-top:.8rem"><strong>' + esc(a.formatDetected || '') + '</strong> — ' + esc(a.formatReason) + '</p>' : '') +
    '</div>' +

    '<div class="card report-card">' +
      '<h3>열 가지 항목 <span class="sub">신학·말씀 ' + theologyAvg + '점 · 전달·목회 ' + deliveryAvg + '점 · 총점 ' + total + '점</span></h3>' +
      '<div class="chart-wrap">' + radarSVG(scoreArray(a)) + '</div>' +
      '<ul class="score-list">' + scoreRows + '</ul>' +
    '</div>' +

    '<div class="card report-card">' +
      '<h3>잘한 점 <span class="sub">근거 문장과 이유</span></h3>' + goodHTML +
    '</div>' +

    '<div class="card report-card">' +
      '<h3>아쉬운 점 <span class="sub">문제 · 고칠 방법 · 고쳐 쓴 예 · 연습 과제</span></h3>' + weakHTML +
    '</div>' + exprCard;
}

function pointTag(kind, index) {
  return '<span class="point-tag">' + (kind === 'good' ? '잘한 점 ' + (index + 1) : '점검 ' + (index + 1)) + '</span>';
}

function goodPointHTML(s, p, i) {
  return '<li class="point good">' +
    '<div class="point-head">' + pointTag('good', i) + (p.item ? '<span class="point-item">' + esc(itemKo(p.item)) + '</span>' : '') + '</div>' +
    (p.quote ? '<blockquote class="quote">' + esc(p.quote) + '</blockquote>' : '') +
    '<div class="point-body">' + esc(p.reason || '') + '</div>' +
    '<div class="point-actions">' +
      '<button class="btn btn-ghost btn-small" data-save-expr="good" data-expr-text="' + esc(p.quote || p.reason || '') + '">표현 모음에 담기</button>' +
      (p.quote ? '<button class="btn btn-ghost btn-small" data-copy-point="good:' + i + '">문장 복사</button>' : '') +
    '</div>' +
  '</li>';
}

function weakPointHTML(s, p, i) {
  const rows = [];
  if (p.issue) rows.push('<dt>문제</dt><dd>' + esc(p.issue) + '</dd>');
  if (p.method) rows.push('<dt>써볼 방법</dt><dd>' + esc(p.method) + '</dd>');
  if (p.rewrite) rows.push('<dt>고쳐 쓴 예</dt><dd><span class="quote" style="display:block">' + esc(p.rewrite) + '</span></dd>');
  if (p.practice) rows.push('<dt>연습 과제</dt><dd>' + esc(p.practice) + '</dd>');
  return '<li class="point weak">' +
    '<div class="point-head">' + pointTag('weak', i) + (p.item ? '<span class="point-item">' + esc(itemKo(p.item)) + '</span>' : '') + '</div>' +
    (p.quote ? '<blockquote class="quote">' + esc(p.quote) + '</blockquote>' : '') +
    '<div class="point-body"><dl>' + rows.join('') + '</dl></div>' +
    '<div class="point-actions">' +
      '<button class="btn btn-ghost btn-small" data-save-expr="avoid" data-expr-text="' + esc(p.quote || p.issue || '') + '">주의 표현으로 담기</button>' +
      (p.rewrite ? '<button class="btn btn-ghost btn-small" data-copy-point="weak:' + i + '">고친 예 복사</button>' : '') +
    '</div>' +
  '</li>';
}

/* ---------- 원문 하이라이트 ---------- */
function isSkippable(ch) {
  if (/\s/.test(ch)) return true;
  return '.,!?;:\'"()[]{}<>·…~-—–_/\\`“”‘’'.indexOf(ch) !== -1;
}

function normalizeForMatch(text) {
  let out = '';
  const map = [];
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (isSkippable(ch)) continue;
    out += ch.toLowerCase();
    map.push(i);
  }
  return { text: out, map: map };
}

function locateQuote(full, quote) {
  if (!quote || !full) return null;
  const q = String(quote).trim().replace(/^["'“”‘’]+|["'“”‘’]+$/g, '');
  if (!q) return null;
  const exact = full.indexOf(q);
  if (exact >= 0) return { start: exact, end: exact + q.length };

  const nf = normalizeForMatch(full);
  const nq = normalizeForMatch(q).text;
  if (!nq) return null;
  const ni = nf.text.indexOf(nq);
  if (ni >= 0) return { start: nf.map[ni], end: nf.map[ni + nq.length - 1] + 1 };

  let lo = 6, hi = nq.length, best = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (nf.text.indexOf(nq.slice(0, mid)) >= 0) { best = mid; lo = mid + 1; } else { hi = mid - 1; }
  }
  if (best >= 12) {
    const i2 = nf.text.indexOf(nq.slice(0, best));
    return { start: nf.map[i2], end: nf.map[i2 + best - 1] + 1 };
  }
  lo = 6; hi = nq.length; best = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const sub = nq.slice(nq.length - mid);
    if (nf.text.indexOf(sub) >= 0) { best = mid; lo = mid + 1; } else { hi = mid - 1; }
  }
  if (best >= 12) {
    const sub = nq.slice(nq.length - best);
    const i2 = nf.text.indexOf(sub);
    return { start: nf.map[i2], end: nf.map[i2 + best - 1] + 1 };
  }
  return null;
}

function buildHighlights(s) {
  const text = s.text || '';
  const a = s.analysis || {};
  const ranges = [];
  const unmatched = [];

  (a.goodPoints || []).forEach(function (p, i) {
    const r = locateQuote(text, p.quote);
    if (r) ranges.push({ start: r.start, end: r.end, kind: 'good', index: i, point: p });
    else if (p.quote) unmatched.push({ kind: 'good', index: i, point: p });
  });
  (a.weakPoints || []).forEach(function (p, i) {
    const r = locateQuote(text, p.quote);
    if (r) ranges.push({ start: r.start, end: r.end, kind: 'weak', index: i, point: p });
    else if (p.quote) unmatched.push({ kind: 'weak', index: i, point: p });
  });

  ranges.sort(function (x, y) { return x.start - y.start || y.end - x.end; });
  const kept = [];
  let lastEnd = -1;
  ranges.forEach(function (r) {
    if (r.start >= lastEnd) { kept.push(r); lastEnd = r.end; }
  });

  let html = '';
  let pos = 0;
  kept.forEach(function (r) {
    if (r.start > pos) html += esc(text.slice(pos, r.start));
    const label = (r.kind === 'good' ? 'G' : 'W') + (r.index + 1);
    html += '<mark class="hl ' + r.kind + '" data-kind="' + r.kind + '" data-index="' + r.index + '" tabindex="0" role="button" title="' + esc(itemKo(r.point.item) || (r.kind === 'good' ? '잘한 점' : '점검할 점')) + '">' +
      esc(text.slice(r.start, r.end)) + '<sup>' + label + '</sup></mark>';
    pos = r.end;
  });
  if (pos < text.length) html += esc(text.slice(pos));

  return { html: html, unmatched: unmatched, kept: kept };
}

function renderHighlight(s) {
  const built = buildHighlights(s);
  $('#rpanel-highlight').innerHTML =
    '<div class="card report-card">' +
      '<h3>원문 하이라이트 <span class="sub">색이 있는 문장을 누르면 코멘트가 열립니다</span></h3>' +
      '<div class="legend">' +
        '<span><i class="swatch good"></i> 잘한 문장</span>' +
        '<span><i class="swatch weak"></i> 점검할 문장</span>' +
      '</div>' +
      '<div class="highlight-layout">' +
        '<div class="text-view" id="highlight-text">' + (built.html || '<span style="color:#8a8578">본문이 없습니다.</span>') + '</div>' +
        '<div class="comment-panel" id="comment-panel">' +
          '<div class="comment-card"><h4>안내</h4><p>' +
            (built.kept.length ? '초록·주황으로 표시된 문장을 눌러 주세요. 오른쪽에 그 문장에 대한 코멘트와 고쳐 쓴 예가 나타납니다.' : '원문에서 근거 문장을 찾지 못했습니다. 코칭 리포트의 인용을 확인해 주세요.') +
          '</p></div>' +
        '</div>' +
      '</div>' +
      (built.unmatched.length ? '<p class="unmatched-note">원문에서 정확히 찾지 못한 인용 ' + built.unmatched.length + '건은 코칭 리포트에 그대로 남아 있습니다.</p>' : '') +
    '</div>';
}

function showComment(kind, index) {
  const s = currentSermon();
  if (!s) return;
  const list = kind === 'good' ? s.analysis.goodPoints : s.analysis.weakPoints;
  const p = list && list[index];
  if (!p) return;

  $$('mark.hl').forEach(function (m) { m.classList.remove('is-active'); });
  const sel = 'mark.hl[data-kind="' + kind + '"][data-index="' + index + '"]';
  const mark = document.querySelector(sel);
  if (mark) mark.classList.add('is-active');

  const panel = $('#comment-panel');
  if (!panel) return;
  let inner = '';
  if (kind === 'good') {
    inner = '<div class="comment-card good">' +
      '<h4>잘한 문장 · ' + esc(itemKo(p.item) || '칭찬') + '</h4>' +
      (p.quote ? '<blockquote class="quote">' + esc(p.quote) + '</blockquote>' : '') +
      '<p>' + esc(p.reason || '') + '</p>' +
      '<button class="btn btn-ghost btn-small" data-save-expr="good" data-expr-text="' + esc(p.quote || p.reason || '') + '">표현 모음에 담기</button>' +
    '</div>';
  } else {
    inner = '<div class="comment-card weak">' +
      '<h4>점검할 문장 · ' + esc(itemKo(p.item) || '개선') + '</h4>' +
      (p.quote ? '<blockquote class="quote">' + esc(p.quote) + '</blockquote>' : '') +
      (p.issue ? '<p><strong>문제</strong> — ' + esc(p.issue) + '</p>' : '') +
      (p.method ? '<p><strong>써볼 방법</strong> — ' + esc(p.method) + '</p>' : '') +
      (p.rewrite ? '<p><strong>고쳐 쓴 예</strong></p><blockquote class="quote">' + esc(p.rewrite) + '</blockquote>' : '') +
      (p.practice ? '<p><strong>연습</strong> — ' + esc(p.practice) + '</p>' : '') +
    '</div>';
  }
  panel.innerHTML = inner;
}

/* ---------- 다시 쓰기 · 형식 변환 ---------- */
function renderRewritePanel(s) {
  const a = s.analysis || {};
  const canApi = !!apiKeyFor(activeProvider());
  const label = canApi ? ('AI로 실행 (' + apiModelFor(activeProvider()) + ')') : '다시 쓰기 프롬프트 복사';
  const copyBtn = canApi ? '<button class="btn btn-outline" data-copy-rewrite="healthy">프롬프트만 복사</button>' : '';
  const fmtOptions = ['expository', 'onepoint', 'series', 'topical'].map(function (k) {
    return '<option value="' + k + '">' + FORMATS[k].label + '</option>';
  }).join('');

  $('#rpanel-rewrite').innerHTML =
    '<div class="card report-card">' +
      '<h3>건강한 설교로 다시 쓰기 <span class="sub">코칭을 반영한 완성 원고</span></h3>' +
      '<p class="score-note">아쉬운 점을 고치고 좋은 문장은 살린 새 원고를 받아 봅니다. 무료 모드에서는 프롬프트를 복사해 AI에 붙여넣고 결과를 다시 붙여넣으세요.</p>' +
      '<div class="btn-row">' +
        '<button class="btn btn-primary" data-rewrite="healthy">' + label + '</button>' +
        copyBtn +
      '</div>' +
      '<div class="status" id="rewrite-status"></div>' +
    '</div>' +

    '<div class="card report-card">' +
      '<h3>형식 바꿔 써보기 <span class="sub">대지 · 원포인트 · 연속 강해 · 주제</span></h3>' +
      '<div class="convert-row">' +
        '<select id="convert-format" aria-label="바꿀 설교 형식">' + fmtOptions + '</select>' +
        '<button class="btn btn-primary" data-rewrite="format">' + (canApi ? 'AI로 실행' : '형식 변환 프롬프트 복사') + '</button>' +
        (canApi ? '<button class="btn btn-outline" data-copy-rewrite="format">프롬프트만 복사</button>' : '') +
      '</div>' +
      '<div class="status" id="convert-status"></div>' +
    '</div>' +

    '<div class="card report-card" id="rewrite-paste-card" hidden>' +
      '<h3>결과 붙여넣기 <span class="sub" id="rewrite-paste-label"></span></h3>' +
      '<p class="score-note">복사한 프롬프트를 ChatGPT·Claude에 붙여넣고, 돌아온 원고를 아래에 그대로 붙여넣으세요.</p>' +
      '<textarea id="rewrite-paste" rows="8" placeholder="다시 쓴 설교 원고 전문을 붙여넣으세요."></textarea>' +
      '<div class="btn-row">' +
        '<button class="btn btn-primary" data-save-rewrite-paste="1">이 원고 저장</button>' +
        '<button class="btn btn-ghost" data-cancel-rewrite-paste="1">닫기</button>' +
      '</div>' +
    '</div>' +

    '<div id="rewrite-results">' + rewriteResultsHTML(s) + '</div>';
}

function rewriteResultsHTML(s) {
  const a = s.analysis || {};
  let out = '';
  const actions = function (key) {
    return '<div class="btn-row">' +
      '<button class="btn btn-primary btn-small" data-dl="docx" data-doc="' + esc(key) + '">📄 워드(.docx)</button>' +
      '<button class="btn btn-outline btn-small" data-print-doc="' + esc(key) + '">🖨️ PDF 저장 / 인쇄</button>' +
      '<button class="btn btn-outline btn-small" data-dl="txt" data-doc="' + esc(key) + '">📝 텍스트(.txt)</button>' +
      '<button class="btn btn-outline btn-small" data-copy-block="' + esc(key) + '">📋 복사</button>' +
      '<button class="btn btn-ghost btn-small" data-del-block="' + esc(key) + '">지우기</button>' +
    '</div>';
  };
  if (a.rewriteHealthy) {
    out += '<div class="card report-card rewrite-block"><h4>건강한 설교로 다시 쓴 원고</h4>' +
      '<div class="rewrite-text">' + esc(a.rewriteHealthy) + '</div>' +
      actions('healthy') + '</div>';
  }
  Object.keys(a.conversions || {}).forEach(function (k) {
    const text = a.conversions[k];
    if (!text) return;
    const name = (FORMATS[k] || {}).label || k;
    out += '<div class="card report-card rewrite-block"><h4>' + esc(name) + ' 형식으로 다시 쓴 원고</h4>' +
      '<div class="rewrite-text">' + esc(text) + '</div>' +
      actions('format:' + k) + '</div>';
  });
  if (!out) out = '<div class="empty-mini">아직 다시 쓴 원고가 없습니다.</div>';
  return out;
}

function saveRewriteResult(s, mode, text) {
  text = cleanLiteralNewlines(String(text || '')).trim();
  if (!text) { toast('원고가 비어 있습니다.', true); return; }
  s.analysis = s.analysis || {};
  if (mode === 'healthy') s.analysis.rewriteHealthy = text;
  else s.analysis.conversions = s.analysis.conversions || {}, s.analysis.conversions[mode.replace('format:', '')] = text;
  saveState();
  $('#rewrite-results').innerHTML = rewriteResultsHTML(s);
  $('#rewrite-status').innerHTML = '<span class="status ok">저장했습니다.</span>';
  toast('다시 쓴 원고를 저장했습니다.');
}

async function doRewrite(kind, forcePrompt) {
  const s = currentSermon();
  if (!s) return;
  const formatKey = kind === 'format' ? (($('#convert-format') || {}).value || 'expository') : null;
  const mode = kind === 'format' ? 'format:' + formatKey : 'healthy';
  const prompt = buildRewritePrompt(s, mode);
  const canApi = !!apiKeyFor(activeProvider());
  const statusEl = $(kind === 'format' ? '#convert-status' : '#rewrite-status');

  if (forcePrompt || !canApi) {
    await copyText(prompt, '다시 쓰기 프롬프트를 복사했습니다.');
    rewriteTarget = mode;
    const card = $('#rewrite-paste-card');
    if (card) {
      card.hidden = false;
      $('#rewrite-paste-label').textContent = mode === 'healthy' ? '건강한 설교' : ((FORMATS[formatKey] || {}).label || '');
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const ta = $('#rewrite-paste');
      if (ta) ta.focus();
    }
    return;
  }

  if (statusEl) statusEl.innerHTML = '<span class="spinner"></span>AI가 원고를 쓰고 있습니다. 잠시 기다려 주세요.';
  try {
    const out = await callAI(prompt, { json: false, maxTokens: 4000 });
    saveRewriteResult(s, mode, String(out || '').trim());
    if (statusEl) statusEl.textContent = '';
  } catch (err) {
    if (statusEl) statusEl.innerHTML = '<span class="err">' + esc(err.message) + '</span>';
    toast(err.message, true);
  }
}

/* ---------- 번역 대조 ---------- */
function renderTranslate(s) {
  const a = s.analysis || {};
  const list = a.translations || [];
  let inner;
  if (!list.length) {
    inner = '<div class="empty-mini">' + (s.language === 'en'
      ? '문장별 번역이 없습니다. 영어 설교를 분석하면 원문과 한글 번역이 문장 단위로 함께 저장됩니다.'
      : '한국어 설교입니다. 영어 설교를 분석하면 이 탭에 문장별 원문 ↔ 한글 번역 대조가 나타납니다.') + '</div>';
  } else {
    inner = '<table class="translate-table"><thead><tr><th>원문</th><th>한글 번역</th></tr></thead><tbody>' +
      list.map(function (t) {
        return '<tr><td class="orig">' + esc(t.original) + '</td><td>' + esc(t.korean) + '</td></tr>';
      }).join('') +
      '</tbody></table>';
  }
  $('#rpanel-translate').innerHTML =
    '<div class="card report-card">' +
      '<h3>문장별 번역 대조 <span class="sub">' + list.length + '문장</span></h3>' + inner +
    '</div>';
}

/* ---------- 100점 보완 원고 ---------- */
let perfectDraft = '';
let perfectPasteOpen = false;

function renderPerfect(s) {
  const host = $('#rpanel-perfect');
  if (!host) return;
  const a = s.analysis || {};
  const now = perfectScoreSum(a);
  const gain = round1(100 - now);
  const gaps = perfectGaps(a);
  const hasKey = !!apiKeyFor(activeProvider());

  const gapHTML = gaps.length
    ? gaps.map(function (x) {
        return '<span class="gap-badge' + (x.v < 7 ? ' is-low' : '') + '">' +
          '<b>' + esc(x.it.ko) + '</b><em>' + x.v + '점</em><i>−' + round1(10 - x.v) + '</i></span>';
      }).join('')
    : '<span class="gap-badge is-full">열 항목 모두 10점 — 이미 100점입니다</span>';

  const summaryCard =
    '<div class="card report-card perfect-summary">' +
      '<h3>100점까지 <span class="sub">감점된 항목만 다시 써서 100점을 채웁니다</span></h3>' +
      '<div class="perfect-meter">' +
        '<div class="pm-box"><span>현재 점수</span><b>' + now + '</b><small>/ 100</small></div>' +
        '<div class="pm-arrow" aria-hidden="true">→</div>' +
        '<div class="pm-box is-goal"><span>보완 목표</span><b>100</b><small>/ 100</small></div>' +
        (gain > 0 ? '<div class="pm-gain">+' + gain + '점</div>' : '') +
      '</div>' +
      '<p class="perfect-gap-label">10점 미만으로 감점된 항목 <strong>' + gaps.length + '개</strong>' +
        (gaps.length ? ' — 점수가 낮은 항목부터 보완합니다.' : '') + '</p>' +
      '<div class="perfect-gap-badges">' + gapHTML + '</div>' +
    '</div>';

  const createCard =
    '<div class="card report-card perfect-create">' +
      '<h3>100점 보완 원고 만들기 <span class="sub">무료 모드 · API 키 모드 모두</span></h3>' +
      '<p class="score-note">' + (hasKey
        ? esc(apiModelFor(activeProvider())) + ' 모델로 바로 만들 수 있습니다. 프롬프트를 복사해 ChatGPT·Claude에 붙여넣는 무료 모드도 그대로 쓸 수 있습니다.'
        : 'API 키가 없어도 됩니다. <strong>100점 보완 프롬프트 복사</strong>를 눌러 ChatGPT·Claude에 붙여넣고, 돌아온 응답을 그대로 붙여넣으면 저장됩니다.') + '</p>' +
      '<div class="btn-row">' +
        (hasKey ? '<button class="btn btn-primary" type="button" data-perfect="api">💯 100점 원고 바로 만들기</button>' : '') +
        '<button class="btn ' + (hasKey ? 'btn-outline' : 'btn-primary') + '" type="button" data-perfect="prompt">💯 100점 보완 프롬프트 복사</button>' +
        '<a class="btn btn-outline" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">ChatGPT 바로 열기 ↗</a>' +
        '<a class="btn btn-outline" href="https://claude.ai/new" target="_blank" rel="noopener noreferrer">Claude 바로 열기 ↗</a>' +
      '</div>' +
      '<div class="status" id="perfect-status" role="status" aria-live="polite"></div>' +
      '<div class="perfect-paste" id="perfect-paste-card"' + (perfectPasteOpen ? '' : ' hidden') + '>' +
        '<label class="field field-full">' +
          '<span class="field-label">AI 응답 붙여넣기 <span class="opt">JSON · 일반 텍스트 모두 됩니다</span></span>' +
          '<textarea id="perfect-paste" rows="9" placeholder="ChatGPT·Claude가 돌려준 응답을 그대로 붙여넣으세요. JSON이면 항목별 보완 포인트까지 카드로 정리됩니다.">' + esc(perfectDraft) + '</textarea>' +
        '</label>' +
        '<div class="btn-row">' +
          '<button class="btn btn-primary" type="button" data-perfect="save">100점 원고 저장</button>' +
          '<label class="btn btn-outline file-btn">JSON 파일 열기<input type="file" id="perfect-file" accept=".json,.txt,application/json,text/plain" hidden></label>' +
          '<button class="btn btn-ghost" type="button" data-perfect="cancel">닫기</button>' +
        '</div>' +
      '</div>' +
    '</div>';

  host.innerHTML = summaryCard + createCard + '<div id="perfect-result">' + perfectResultHTML(s) + '</div>';
}

function perfectResultHTML(s) {
  const pf = perfectOf(s);
  if (!pf || !pf.text) {
    const a = s.analysis || {};
    return '<div class="empty-mini perfect-empty">' +
      '<strong>💯 아직 100점 보완 원고가 없습니다.</strong>' +
      '<span class="score-note">위에서 프롬프트를 복사해 붙여넣거나, API 키가 있으면 <strong>100점 원고 바로 만들기</strong>를 누르면 여기에 원고가 나타납니다.</span>' +
      (a.rewriteHealthy ? '<span class="score-note">「다시 쓰기 · 형식 변환」의 <strong>건강한 설교 원고</strong>는 아쉬운 점을 고친 원고이지, 열 항목 모두 10점을 목표로 다시 쓴 100점 원고가 아닙니다.</span>' : '') +
      '</div>';
  }

  const body = trimLeadTitle(pf.text, pf.title);
  const metaLine = [s.scripture, fmtDate(s.date), s.preacher].filter(Boolean).join(' · ');
  const before = typeof pf.scoreBefore === 'number' ? pf.scoreBefore : perfectScoreSum(s.analysis);

  let itemsHTML;
  if (pf.items && pf.items.length) {
    itemsHTML = '<ul class="perfect-items">' + pf.items.map(function (r) {
      const old = r.item && s.analysis && s.analysis.scores ? Number(s.analysis.scores[r.item] || 0) : null;
      return '<li class="perfect-item">' +
        '<div class="pi-head">' +
          '<span class="pi-name">' + esc(r.name || itemKo(r.item) || '보완') + '</span>' +
          (old !== null ? '<span class="pi-score"><b>' + old + '</b> → <b>10</b></span>' : '') +
        '</div>' +
        (r.how ? '<p class="pi-how">' + esc(r.how) + '</p>' : '') +
      '</li>';
    }).join('') + '</ul>';
  } else {
    itemsHTML = '<div class="empty-mini">이 응답에는 항목별 보완 설명이 들어 있지 않습니다. 원고는 아래에 그대로 저장했습니다.</div>';
  }

  return '<div class="card manuscript-card" id="perfect-manuscript">' +
      '<div class="ms-head">' +
        '<span class="ms-eyebrow">💯 100점 보완 원고 · ' + before + '점 → 100점 목표</span>' +
        '<h2 class="ms-title">' + esc(pf.title) + '</h2>' +
        (metaLine ? '<p class="ms-meta">' + esc(metaLine) + '</p>' : '') +
      '</div>' +
      '<div class="ms-body">' + esc(body) + '</div>' +
      '<div class="btn-row ms-actions no-print">' +
        '<button class="btn btn-primary" type="button" data-dl="docx" data-doc="perfect">📄 워드(.docx) 다운로드</button>' +
        '<button class="btn btn-outline" type="button" data-print-doc="perfect">🖨️ PDF 저장 / 인쇄</button>' +
        '<button class="btn btn-outline" type="button" data-dl="txt" data-doc="perfect">📝 텍스트(.txt) 다운로드</button>' +
        '<button class="btn btn-outline" type="button" data-copy-doc="perfect">📋 원고 복사</button>' +
        '<button class="btn btn-ghost" type="button" data-del-perfect="1">지우기</button>' +
      '</div>' +
      '<p class="ms-foot">이 화면의 원고를 그대로 내려받습니다 · 본문 18pt · 맑은 고딕' + (pf.createdAt ? ' · ' + esc(fmtDate(pf.createdAt)) + ' 저장' : '') + '</p>' +
    '</div>' +
    '<div class="card report-card">' +
      '<h3>보완 내역 <span class="sub">감점 항목을 어떻게 10점 수준으로 고쳤는지</span></h3>' +
      (pf.summary ? '<p class="summary-text">' + esc(pf.summary) + '</p>' : '') +
      itemsHTML +
    '</div>';
}

/* ---------- 내려받기 · 인쇄 ---------- */
function safeFileName(name) {
  const out = String(name || '설교원고')
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 60);
  return out || '설교원고';
}

function trimLeadTitle(body, title) {
  const text = String(body || '').replace(/\r\n?/g, '\n');
  const lines = text.split('\n');
  let i = 0;
  while (i < lines.length && !lines[i].trim()) i++;
  if (i >= lines.length) return text.trim();
  const norm = function (v) { return String(v || '').replace(/[\s"'“”‘’·:.,!?()\[\]]/g, ''); };
  const first = norm(lines[i].trim().replace(/^#{1,6}\s*/, '').replace(/^["'“”]+|["'“”]+$/g, ''));
  const t = norm(title);
  if (first && t && (first === t || (first.length >= 6 && t.indexOf(first) !== -1) || (t.length >= 6 && first.indexOf(t) !== -1))) {
    lines.splice(i, 1);
    return lines.join('\n').replace(/^\n+/, '').trim();
  }
  return text.trim();
}

function manuscriptFor(s, key) {
  if (!s) return null;
  const a = s.analysis || {};
  const meta = [s.scripture, fmtDate(s.date), s.preacher].filter(Boolean).join(' · ');
  const base = String(s.title || '설교');
  let title = '';
  let body = '';
  let label = '';
  let tag = '';

  if (key === 'perfect') {
    const pf = perfectOf(s);
    if (!pf || !pf.text) return null;
    title = pf.title || (base + ' (100점 보완 원고)');
    body = trimLeadTitle(pf.text, pf.title || base);
    label = '💯 100점 보완 원고';
    tag = '100점보완원고';
  } else if (key === 'healthy') {
    if (!a.rewriteHealthy) return null;
    title = base + ' (다시 쓴 원고)';
    body = trimLeadTitle(a.rewriteHealthy, base);
    label = '다시 쓴 설교 원고';
    tag = '다시쓴원고';
  } else if (key.indexOf('format:') === 0) {
    const k = key.slice(7);
    const text = (a.conversions || {})[k];
    if (!text) return null;
    const fl = (FORMATS[k] || {}).label || k;
    title = base + ' (' + fl + ') ';
    title = title.trim();
    body = trimLeadTitle(text, base);
    label = fl + ' 설교 원고';
    tag = fl.replace(/\s+/g, '');
  } else {
    return null;
  }

  return {
    title: title,
    body: body,
    meta: meta,
    label: label,
    fileBase: tag + '_' + safeFileName(base) + (s.date ? '_' + String(s.date).slice(0, 10) : '')
  };
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 6000);
}

function downloadManuscript(s, key, fmt) {
  const doc = manuscriptFor(s, key);
  if (!doc) { toast('내려받을 원고가 없습니다.', true); return; }

  if (fmt === 'docx') {
    if (!window.DocxLite || typeof window.DocxLite.makeDocx !== 'function') {
      toast('워드 생성기를 불러오지 못했습니다. 페이지를 새로 고친 뒤 다시 시도해 주세요.', true);
      return;
    }
    let bytes;
    try {
      bytes = window.DocxLite.makeDocx({ title: doc.title, meta: doc.meta, body: doc.body, subject: doc.label, creator: '므두셀라 티칭' });
    } catch (err) {
      toast('워드 파일을 만들지 못했습니다: ' + (err && err.message ? err.message : '알 수 없는 오류'), true);
      return;
    }
    downloadBlob(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }), doc.fileBase + '.docx');
    toast('워드(.docx) 파일로 내려받았습니다.');
    return;
  }

  if (fmt === 'txt') {
    const text = doc.title + '\n' + (doc.meta ? doc.meta + '\n' : '') + '\n' + doc.body + '\n';
    downloadBlob(new Blob(['\ufeff' + text], { type: 'text/plain;charset=utf-8' }), doc.fileBase + '.txt');
    toast('텍스트(.txt) 파일로 내려받았습니다.');
  }
}

/* ================= PDF 저장 / 인쇄 =================
   아이패드·아이폰에서 홈 화면에 추가해 쓰는 웹앱(PWA standalone)은 window.print()가
   브라우저 차원에서 막혀 인쇄 창이 열리지 않습니다. 일반 iOS Safari도 setTimeout 안에서
   부른 print()는 사용자 제스처가 풀려 무시됩니다. 그래서
     · 일반 브라우저: 클릭 안에서 곧바로 window.print() (지연 호출 없음)
     · 홈 화면 웹앱: 화면에 보이는 원고를 그대로 그려 A4 쪽으로 나눈 PDF 파일을 만들어 저장·공유
   합니다. 쪽 경계는 실제로 그려진 그림에서 글줄 사이 빈 줄을 찾아 끊기 때문에 글자가
   반쯤 잘리거나 다음 쪽에 겹치지 않습니다(「사역의 한 주」와 같은 방식). */
const PDF_PAGE_W = 680;    /* A4 본문 폭 180mm (96dpi) */
const PDF_PAGE_H = 990;    /* A4 본문 높이 263mm (96dpi) */
const PDF_INK_LEVEL = 190; /* 이보다 어두운 픽셀을 글자로 본다(테두리·바탕색은 넘김) */
const PDF_LIBS = {};
let pdfBusy = false;

function isStandaloneApp() {
  try {
    if (window.navigator && window.navigator.standalone === true) return true;
    if (!window.matchMedia) return false;
    const qs = ['(display-mode: standalone)', '(display-mode: fullscreen)', '(display-mode: minimal-ui)'];
    for (let i = 0; i < qs.length; i++) {
      try { if (window.matchMedia(qs[i]).matches) return true; } catch (e) { /* 무시 */ }
    }
  } catch (e) { /* 무시 */ }
  return false;
}

function pdfLoadScript(key, url) {
  if (PDF_LIBS[key]) return PDF_LIBS[key];
  PDF_LIBS[key] = new Promise(function (resolve, reject) {
    const s = document.createElement('script');
    s.src = url;
    s.async = true;
    s.onload = function () { resolve(true); };
    s.onerror = function () { delete PDF_LIBS[key]; reject(new Error('PDF 도구를 불러오지 못했습니다')); };
    document.head.appendChild(s);
  });
  return PDF_LIBS[key];
}

function ensurePdfLibs() {
  const jobs = [];
  if (!window.html2canvas) jobs.push(pdfLoadScript('h2c', 'vendor/html2canvas.min.js?v=1.4.1'));
  if (!(window.jspdf && window.jspdf.jsPDF)) jobs.push(pdfLoadScript('jspdf', 'vendor/jspdf.umd.min.js?v=2.5.2'));
  return Promise.all(jobs).then(function () {
    if (!window.html2canvas) throw new Error('PDF 도구를 불러오지 못했습니다');
    if (!(window.jspdf && window.jspdf.jsPDF)) throw new Error('PDF 도구를 불러오지 못했습니다');
  });
}

function pdfFontsReady() {
  return new Promise(function (resolve) {
    let done = false;
    const go = function () { if (!done) { done = true; resolve(); } };
    try {
      if (document.fonts && document.fonts.ready && document.fonts.ready.then) document.fonts.ready.then(go, go);
      else go();
    } catch (e) { go(); }
    setTimeout(go, 3000);
  });
}

/* ---- 쪽 경계 ----
   글줄 한가운데가 잘리지 않도록, 실제로 그려진 그림(canvas)에서 글자 줄을 찾아
   글줄 사이 빈 줄에서 자른다. 그림과 자르는 자리가 같은 그림이라 배치가 몇 픽셀
   어긋나도 쪽 끝에서 글자가 반쯤 잘리지 않는다. */
function pdfInkRows(canvas) {
  const w = canvas.width;
  const h = canvas.height;
  let data = null;
  try {
    data = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  } catch (e) { return null; }
  const ink = new Uint8Array(h);
  const stepX = w > 900 ? 2 : 1;
  for (let y = 0; y < h; y++) {
    const off = y * w * 4;
    for (let x = 0; x < w; x += stepX) {
      const p = off + x * 4;
      if (data[p] < PDF_INK_LEVEL || data[p + 1] < PDF_INK_LEVEL || data[p + 2] < PDF_INK_LEVEL) { ink[y] = 1; break; }
    }
  }
  return { ink: ink };
}

/* 제목이 쪽 끝에 홀로 남지 않도록 제목 자리를 미리 재 둔다(문서 위 기준 CSS px) */
function pdfKeepRanges(rootEl) {
  const base = rootEl.getBoundingClientRect().top;
  const out = [];
  const heads = rootEl.querySelectorAll('.print-title, .print-eyebrow, .ms-title, #rp-title, h1, h2, h3');
  for (let i = 0; i < heads.length; i++) {
    const r = heads[i].getBoundingClientRect();
    if (!r.height) continue;
    out.push([Math.round(r.top - base) - 4, Math.round(r.bottom - base) + 96]);
  }
  return out;
}

function pdfBlocked(list, y) {
  if (!list) return false;
  for (let i = 0; i < list.length; i++) {
    if (y >= list[i][0] && y <= list[i][1]) return true;
  }
  return false;
}

/* 그려진 쪽(canvas px)에서 다음 쪽 시작 지점을 찾는다 */
function pdfCutRow(rows, scale, start, pageH, keep) {
  const inkRows = rows.ink || rows;
  const h = inkRows.length;
  if (!h) return h;
  const minGap = Math.max(5, Math.round(6 * scale));   /* 글줄 사이 최소 빈 줄 */
  let y = h - 1;
  while (y >= 0 && !inkRows[y]) y--;
  const lastInk = y;
  if (lastInk < 0) return h;                            /* 빈 쪽 */
  if (lastInk < h - minGap) return h;                   /* 아래가 비어 있으면 그대로 */
  /* 위로 올라가며 빈 줄(구간)을 모은다 — 넓은 구간(문단 사이)을 먼저 고른다 */
  const limit = Math.max(0, lastInk - Math.round(pageH * 0.55 * scale));
  const bands = [];
  let run = 0;
  for (let i = lastInk; i >= limit; i--) {
    if (!inkRows[i]) { run += 1; continue; }
    if (run >= minGap) bands.push({ mid: i + Math.round(run / 2), width: run });
    run = 0;
  }
  if (run >= minGap) bands.push({ mid: limit + Math.round(run / 2), width: run });
  if (!bands.length) return h;
  const widths = bands.map(function (b) { return b.width; }).sort(function (a, b) { return a - b; });
  const median = widths[Math.floor(widths.length / 2)];
  const wideLimit = Math.max(minGap, Math.round(median * 1.15));
  let lowest = 0;
  for (let n = 0; n < bands.length; n++) if (bands[n].mid > lowest) lowest = bands[n].mid;
  const nearLimit = lowest - Math.round(70 * scale);
  const near = bands.filter(function (b) { return b.mid >= nearLimit && b.width >= wideLimit; });
  near.sort(function (a, b) { return b.mid - a.mid; });
  const startCss = start;
  for (let k = 0; k < near.length; k++) {
    const pos = startCss + near[k].mid / scale;
    if (pos > startCss + pageH * 0.45 && !pdfBlocked(keep, pos)) return near[k].mid;
  }
  if (near.length) return near[0].mid;
  /* 넓은 빈 줄이 없으면 글자가 잘리지 않는 쪽 끝에 가장 가까운 빈 줄 */
  return Math.round(lowest);
}

function pdfCropCanvas(canvas, keepCssPx, pageW) {
  const scale = canvas.width / pageW;
  const h = Math.max(1, Math.min(canvas.height, Math.round(keepCssPx * scale)));
  if (h >= canvas.height - 1) return canvas;
  const out = document.createElement('canvas');
  out.width = canvas.width;
  out.height = h;
  try { out.getContext('2d').drawImage(canvas, 0, 0); } catch (e) { return canvas; }
  return out;
}

function pdfRenderPages(rootEl, o) {
  o = o || {};
  const pageW = o.pageW || PDF_PAGE_W;
  const pageH = o.pageH || PDF_PAGE_H;
  const pages = [];
  let start = 0;
  let guard = 0;
  const total = Math.ceil(rootEl.getBoundingClientRect().height) || 1;
  let keep = null;
  const step = function () {
    guard += 1;
    if (guard > 300) return Promise.resolve(pages);
    const left = total - start;
    if (left <= 4) return Promise.resolve(pages);
    const lastPage = (left <= pageH);
    /* 마지막 쪽은 배치가 조금 길어도 끝까지 담기도록 여유를 둔다 */
    const hPx = lastPage ? (left + 140) : pageH;
    if (o.onStep) o.onStep(pages.length + 1, Math.max(pages.length + 1, Math.ceil(total / pageH)));
    const page = document.createElement('div');
    page.className = 'pdf-sheet';
    page.setAttribute('aria-hidden', 'true');
    page.style.cssText = 'position:relative;width:' + pageW + 'px;height:' + hPx +
      'px;overflow:hidden;background:#fff;';
    const inner = document.createElement('div');
    inner.style.cssText = 'position:absolute;left:0;top:' + (-start) + 'px;width:' + pageW + 'px;background:#fff;';
    inner.appendChild(rootEl.cloneNode(true));
    page.appendChild(inner);
    document.body.appendChild(page);
    if (!keep) keep = pdfKeepRanges(rootEl);
    return window.html2canvas(page, {
      scale: 2, backgroundColor: '#ffffff', useCORS: true, logging: false,
      width: pageW, height: hPx, windowWidth: 1024, windowHeight: 1200, scrollX: 0, scrollY: 0
    }).then(function (canvas) {
      if (page.parentNode) page.parentNode.removeChild(page);
      const scale = canvas.width / pageW;
      const rows = pdfInkRows(canvas);
      let cutRow = 0;
      if (rows) {
        if (lastPage) {
          let y2 = rows.ink.length - 1;
          while (y2 >= 0 && !rows.ink[y2]) y2--;
          cutRow = (y2 < 0) ? rows.ink.length : Math.min(rows.ink.length, y2 + Math.round(8 * scale));
        } else {
          cutRow = pdfCutRow(rows, scale, start, pageH, keep);
          if (cutRow >= canvas.height - 1) cutRow = canvas.height;
        }
      }
      const keptCss = cutRow ? (cutRow / scale) : hPx;
      const cropped = pdfCropCanvas(canvas, Math.max(8, keptCss), pageW);
      /* 글자가 하나도 없는 쪽(카드 테두리만 남은 쪽)은 넣지 않는다 */
      const croppedRows = pdfInkRows(cropped);
      let hasInk = true;
      if (croppedRows) {
        hasInk = false;
        for (let r = 0; r < croppedRows.ink.length; r++) { if (croppedRows.ink[r]) { hasInk = true; break; } }
      }
      if (hasInk || !pages.length) pages.push(cropped);
      start = start + Math.max(8, keptCss);
      return step();
    }, function (err) {
      if (page.parentNode) page.parentNode.removeChild(page);
      throw err;
    });
  };
  return step();
}

function pdfBuild(canvases, pageW) {
  const JsPDF = window.jspdf.jsPDF;
  const pdf = new JsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
  const left = 15;
  const top = 16;
  const bw = 180;   /* A4 210mm - 좌우 여백 15mm */
  for (let i = 0; i < canvases.length; i++) {
    if (i) pdf.addPage();
    const bh = canvases[i].height * (bw / canvases[i].width);
    pdf.addImage(canvases[i].toDataURL('image/jpeg', 0.95), 'JPEG', left, top, bw, bh, 'p' + i, 'FAST');
  }
  return pdf;
}

function pdfFileName(rootEl) {
  const h = rootEl ? (rootEl.querySelector('.print-title') || rootEl.querySelector('#rp-title') || rootEl.querySelector('.ms-title') || rootEl.querySelector('h1, h2')) : null;
  let t = h ? String(h.textContent || '') : '';
  t = t.replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ').trim();
  if (!t) t = '설교원고';
  return safeFileName(t) + '.pdf';
}

/* 내려받기 / 공유 */
function pdfDownload(blob, name) {
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      if (a.parentNode) a.parentNode.removeChild(a);
      URL.revokeObjectURL(url);
    }, 4000);
    toast('PDF를 저장했습니다 · ' + name);
  } catch (e) {
    toast('PDF를 저장하지 못했습니다 — 「PDF 저장 / 공유」를 눌러 주세요.', true);
  }
}

function pdfSaveBlob(blob, name) {
  let file = null;
  try { file = new File([blob], name, { type: 'application/pdf' }); } catch (e) { file = null; }
  let can = false;
  if (file && navigator.share && navigator.canShare) {
    try { can = navigator.canShare({ files: [file] }); } catch (e) { can = false; }
  }
  if (can) {
    navigator.share({ files: [file], title: name }).then(function () {
      toast('PDF를 내보냈습니다 · ' + name);
    }, function (err) {
      if (err && err.name === 'AbortError') return;
      pdfDownload(blob, name);
    });
    return;
  }
  pdfDownload(blob, name);
}

/* 안내 줄은 누른 버튼 바로 아래에 붙인다 */
function pdfNoteFor(btn) {
  let note = null;
  const anchor = btn ? (btn.closest('.btn-row') || btn.parentNode) : null;
  if (anchor && anchor.parentNode) {
    const kids = anchor.parentNode.children;
    for (let i = 0; i < kids.length; i++) {
      if (kids[i].hasAttribute && kids[i].hasAttribute('data-pdf-note')) { note = kids[i]; break; }
    }
  }
  if (!note) {
    note = document.createElement('div');
    note.className = 'pdf-note';
    note.setAttribute('data-pdf-note', '');
    note.innerHTML = '<span data-pdf-note-txt></span>' +
      '<button type="button" class="btn btn-primary btn-small" data-pdf-save hidden>PDF 저장 / 공유</button>' +
      '<button type="button" class="btn btn-outline btn-small" data-pdf-again hidden>다시 만들기</button>';
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(note, anchor.nextSibling);
    else document.body.appendChild(note);
  }
  return note;
}

/* o: { btn, pageW, pageH, name, strip:[선택자], autoSave } */
function exportPdfFromPage(rootEl, o) {
  o = o || {};
  if (!rootEl) { toast('내보낼 원고가 없습니다.', true); return; }
  if (pdfBusy) { toast('PDF를 만드는 중입니다 — 조금만 기다려 주세요'); return; }
  const btn = o.btn || null;
  const btnHTML = btn ? btn.innerHTML : '';
  const note = pdfNoteFor(btn);
  const txt = note.querySelector('[data-pdf-note-txt]');
  const saveBtn = note.querySelector('[data-pdf-save]');
  const againBtn = note.querySelector('[data-pdf-again]');
  const pageW = o.pageW || PDF_PAGE_W;
  const pageH = o.pageH || Math.round(pageW * (PDF_PAGE_H / PDF_PAGE_W));
  const name = o.name || pdfFileName(rootEl);
  let stage = null;
  pdfBusy = true;
  note.hidden = false;
  note.className = 'pdf-note';
  saveBtn.hidden = true;
  againBtn.hidden = true;
  txt.textContent = 'PDF를 만드는 준비 중…';
  if (btn) { btn.disabled = true; btn.innerHTML = 'PDF 만드는 중…'; }
  const cleanStage = function () {
    if (stage && stage.parentNode) stage.parentNode.removeChild(stage);
    stage = null;
  };
  const restore = function () {
    pdfBusy = false;
    if (btn) { btn.disabled = false; btn.innerHTML = btnHTML; }
  };

  ensurePdfLibs().then(pdfFontsReady).then(function () {
    stage = document.createElement('div');
    stage.className = 'pdf-stage';
    stage.setAttribute('aria-hidden', 'true');
    const clone = rootEl.cloneNode(true);
    if (clone.hasAttribute && clone.hasAttribute('hidden')) clone.removeAttribute('hidden');
    /* 안내 줄·버튼처럼 종이에 찍히면 안 되는 것 */
    const strip = ['.pdf-note', '[data-pdf-note]'].concat(o.strip || []);
    for (let i = 0; i < strip.length; i++) {
      const junk = clone.querySelectorAll(strip[i]);
      for (let j = 0; j < junk.length; j++) if (junk[j].parentNode) junk[j].parentNode.removeChild(junk[j]);
    }
    clone.style.width = pageW + 'px';
    /* 높이를 잴 때와 그릴 때의 서식이 같아야 쪽 수가 어긋나지 않는다.
       .pdf-sheet 안에 넣어 인쇄용 서식(18pt·pre-wrap)을 그대로 적용한다. */
    const sheet = document.createElement('div');
    sheet.className = 'pdf-sheet';
    sheet.style.width = pageW + 'px';
    sheet.appendChild(clone);
    stage.appendChild(sheet);
    document.body.appendChild(stage);
    return new Promise(function (resolve) { setTimeout(resolve, 40); }).then(function () {
      if (!Math.ceil(clone.getBoundingClientRect().height)) throw new Error('문서 높이를 재지 못했습니다');
      return pdfRenderPages(clone, {
        pageW: pageW, pageH: pageH,
        onStep: function (i, n) { txt.textContent = 'PDF 만드는 중… ' + i + '/' + n + '쪽'; }
      });
    });
  }).then(function (pages) {
    cleanStage();
    const blob = pdfBuild(pages, pageW).output('blob');
    const kb = Math.round(blob.size / 1024);
    const sizeTxt = kb >= 1024 ? (kb / 1024).toFixed(1) + 'MB' : kb + 'KB';
    restore();
    note.className = 'pdf-note ok';
    txt.textContent = 'PDF ' + pages.length + '쪽 · ' + sizeTxt + ' 파일을 만들었습니다. ' +
      '아래 「PDF 저장 / 공유」를 누르면 파일로 저장하거나 다른 앱으로 보낼 수 있습니다.';
    saveBtn.hidden = false;
    againBtn.hidden = false;
    saveBtn.onclick = function () { pdfSaveBlob(blob, name); };
    againBtn.onclick = function () { exportPdfFromPage(rootEl, o); };
    /* 홈 화면 웹앱은 저장·공유에 사용자 손길이 필요하므로 위 버튼을 눌렀을 때만 내보낸다 */
    if (o.autoSave !== false && !isStandaloneApp()) pdfSaveBlob(blob, name);
    toast('PDF ' + pages.length + '쪽을 만들었습니다 · ' + name);
  }).catch(function (err) {
    cleanStage();
    restore();
    note.className = 'pdf-note err';
    txt.textContent = 'PDF를 만들지 못했습니다 — 다시 시도해 주세요.' +
      (err && err.message ? ' (' + err.message + ')' : '');
    againBtn.hidden = false;
    againBtn.onclick = function () { exportPdfFromPage(rootEl, o); };
  });
}

/* 인쇄 창은 클릭 안에서 곧바로 부른다(iOS Safari는 지연 호출을 무시한다) */
function printPageNow(onFail) {
  if (typeof window.print !== 'function') { if (onFail) onFail(); return; }
  try {
    window.print();
  } catch (e) {
    if (onFail) onFail();
  }
}

function printManuscriptFor(s, key, opts) {
  opts = opts || {};
  const doc = manuscriptFor(s, key);
  if (!doc) { toast('인쇄할 원고가 없습니다.', true); return; }
  const host = $('#print-doc');
  if (!host) return;
  host.innerHTML = '<div class="print-page">' +
    '<p class="print-eyebrow">' + esc(doc.label) + '</p>' +
    '<h1 class="print-title">' + esc(doc.title) + '</h1>' +
    (doc.meta ? '<p class="print-meta">' + esc(doc.meta) + '</p>' : '') +
    '<div class="print-body">' + esc(doc.body) + '</div>' +
  '</div>';
  const pageEl = host.querySelector('.print-page');
  const pdfOpts = function () {
    return { btn: opts.btn || null, name: safeFileName(doc.fileBase) + '.pdf' };
  };

  /* 홈 화면 웹앱(PWA)은 인쇄 창 자체가 열리지 않으므로 PDF 파일로 만든다 */
  if (opts.forcePdf || isStandaloneApp() || typeof window.print !== 'function') {
    exportPdfFromPage(pageEl, pdfOpts());
    return;
  }

  document.body.classList.add('is-printing-doc');
  const clear = function () {
    document.body.classList.remove('is-printing-doc');
    window.removeEventListener('afterprint', clear);
  };
  window.addEventListener('afterprint', clear);
  setTimeout(clear, 60000);
  printPageNow(function () {
    clear();
    exportPdfFromPage(pageEl, pdfOpts());
  });
}

/* 리포트 화면 인쇄(홈 화면 웹앱에서는 A4 PDF로) */
function printReportPage() {
  const panel = $('#report-body');
  if (!panel) { toast('먼저 설교를 분석해 주세요.', true); return; }
  const w = Math.round(panel.getBoundingClientRect().width) || PDF_PAGE_W;
  const opts = function () {
    return {
      btn: $('#btn-print'),
      pageW: Math.max(PDF_PAGE_W, w),
      strip: ['.report-tabs', '.no-print'],
      name: pdfFileName(panel)
    };
  };
  if (isStandaloneApp() || typeof window.print !== 'function') {
    exportPdfFromPage(panel, opts());
    return;
  }
  printPageNow(function () { exportPdfFromPage(panel, opts()); });
}

function handlePerfectAction(action) {
  const s = currentSermon();
  if (!s) return;

  if (action === 'prompt') {
    const prompt = buildPerfectPrompt(s);
    const card = $('#perfect-paste-card');
    perfectPasteOpen = true;
    if (card) {
      card.hidden = false;
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    copyText(prompt, '100점 보완 프롬프트를 복사했습니다. ChatGPT·Claude에 붙여넣으세요.').then(function (ok) {
      setStatus('#perfect-status', ok
        ? '프롬프트가 복사되었습니다. AI의 응답을 아래에 붙여넣고 <strong>[100점 원고 저장]</strong>을 누르세요.'
        : '프롬프트를 복사하지 못했습니다. 다시 눌러 주세요.', ok ? 'ok' : 'err');
      const ta = $('#perfect-paste');
      if (ok && ta) ta.focus();
    });
    return;
  }

  if (action === 'cancel') {
    perfectPasteOpen = false;
    perfectDraft = '';
    const card = $('#perfect-paste-card');
    if (card) card.hidden = true;
    return;
  }

  if (action === 'save') { savePerfectFromPaste(); return; }
  if (action === 'api') { runPerfectApi(); return; }
}

function savePerfect(s, perfect) {
  s.analysis = s.analysis || {};
  s.analysis.perfect = perfect;
  saveState();
  renderPerfect(s);
  const host = $('#perfect-manuscript');
  if (host) host.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function savePerfectFromPaste() {
  const s = currentSermon();
  if (!s) return;
  const ta = $('#perfect-paste');
  const raw = (ta ? ta.value : perfectDraft).trim();
  if (!raw) { setStatus('#perfect-status', 'AI의 응답을 먼저 아래에 붙여넣어 주세요.', 'err'); return; }
  let perfect;
  try {
    perfect = normalizePerfect(raw, s);
  } catch (err) {
    setStatus('#perfect-status', esc(err.message), 'err');
    return;
  }
  perfectDraft = '';
  perfectPasteOpen = false;
  savePerfect(s, perfect);
  setStatus('#perfect-status', '100점 원고를 저장했습니다 — ' + esc(perfect.title), 'ok');
  toast('100점 보완 원고를 저장했습니다.');
}

async function runPerfectApi() {
  const s = currentSermon();
  if (!s) return;
  if (!apiKeyFor(activeProvider())) {
    toast('설정에서 API 키를 먼저 입력해 주세요.', true);
    openSettings();
    return;
  }
  setStatus('#perfect-status', '<span class="spinner"></span>' + esc(apiModelFor(activeProvider())) + ' 모델이 100점 원고를 쓰고 있습니다. 1~2분 걸릴 수 있습니다.', 'busy');
  try {
    const raw = await callAI(buildPerfectPrompt(s), { json: true, maxTokens: 6000 });
    const perfect = normalizePerfect(raw, s);
    savePerfect(s, perfect);
    setStatus('#perfect-status', '100점 보완 원고를 저장했습니다. 아래에서 바로 내려받을 수 있습니다.', 'ok');
    toast('100점 보완 원고를 만들었습니다.');
  } catch (err) {
    setStatus('#perfect-status', esc(err.message), 'err');
    toast(err.message, true);
  }
}

/* ---------- 서재 ---------- */
function filteredSermons() {
  let list = state.sermons.slice();
  if (libFilter === 'me') list = list.filter(function (s) { return s.preacherRole === 'me'; });
  if (libFilter === 'other') list = list.filter(function (s) { return s.preacherRole !== 'me'; });
  if (libQuery) {
    const q = libQuery.toLowerCase();
    list = list.filter(function (s) {
      return ((s.title || '') + ' ' + (s.scripture || '') + ' ' + (s.preacher || '') + ' ' + (s.text || '')).toLowerCase().indexOf(q) !== -1;
    });
  }
  list.sort(function (a, b) {
    if (libSort === 'score-desc') return totalOf(b.analysis) - totalOf(a.analysis);
    if (libSort === 'date-asc') return String(a.date).localeCompare(String(b.date));
    return String(b.date).localeCompare(String(a.date));
  });
  return list;
}

function renderLibrary() {
  const host = $('#library-list');
  if (!host) return;
  const list = filteredSermons();
  if (!list.length) {
    host.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><div class="empty-mark">◇</div><h2>해당하는 설교가 없습니다</h2><p>검색어나 필터를 바꾸거나, 새 설교를 분석해 보세요.</p></div>';
    return;
  }
  host.innerHTML = list.map(function (s) {
    const a = s.analysis || {};
    const total = totalOf(a);
    const excerpt = (s.text || '').replace(/\s+/g, ' ').slice(0, 90);
    return '<article class="sermon-card' + (s.isReference ? ' is-reference' : '') + '">' +
      '<div class="card-top">' +
        '<h3>' + esc(s.title) + '</h3>' +
        '<div class="mini-score">' + total + '<small>점</small></div>' +
      '</div>' +
      '<div class="sermon-meta">' +
        '<span>' + fmtDate(s.date) + '</span>' +
        '<span>' + esc(s.scripture || '본문 미기재') + '</span>' +
        '<span>' + (s.preacherRole === 'me' ? '내 설교' : esc(s.preacher || '다른 설교자')) + '</span>' +
      '</div>' +
      '<div class="sermon-meta"><span class="badge">' + esc((a.formatDetected || (FORMATS[s.format] || FORMATS.auto).label)) + '</span>' +
        (s.isReference ? '<span class="badge ref">기준 설교</span>' : '') + '</div>' +
      '<p class="sermon-excerpt">' + esc(excerpt) + '…</p>' +
      '<div class="card-foot">' +
        '<button class="btn btn-primary btn-small" data-open="' + s.id + '">리포트 열기</button>' +
        '<button class="btn btn-outline btn-small" data-ref="' + s.id + '">' + (s.isReference ? '기준 해제' : '기준 설교로 지정') + '</button>' +
        '<button class="btn btn-ghost btn-small" data-del="' + s.id + '">삭제</button>' +
      '</div>' +
    '</article>';
  }).join('');
}

/* ---------- 성장 그래프 ---------- */
function renderGrowth() {
  const card = $('#growth-card');
  const insight = $('#growth-insight');
  if (!card) return;
  const mine = mySermons().filter(function (s) { return s.analysis; })
    .sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });

  if (!mine.length) {
    card.innerHTML = '<div class="empty-mini">내 설교를 두 편 이상 분석하면 성장 그래프가 그려집니다.</div>';
    insight.innerHTML = '';
    return;
  }

  const labels = mine.map(function (s) { return shortDate(s.date); });
  const series = [
    { label: '총점', color: '#1d2c47', values: mine.map(function (s) { return totalOf(s.analysis); }), labelPoints: mine.length <= 8 },
    { label: '신학·말씀 평균', color: '#a8823c', dash: true, values: mine.map(function (s) { return Math.round(areaAverage(s.analysis, 'theology') * 10); }) },
    { label: '전달·목회 평균', color: '#7a2333', dash: true, values: mine.map(function (s) { return Math.round(areaAverage(s.analysis, 'delivery') * 10); }) }
  ];

  card.innerHTML = '<div class="line-chart">' + lineChartSVG(series, labels) + '</div>' +
    '<div class="chart-legend">' + series.map(function (se) {
      return '<span><i style="background:' + se.color + '"></i>' + se.label + '</span>';
    }).join('') + '</div>';

  const first = mine[0], last = mine[mine.length - 1];
  const delta = totalOf(last.analysis) - totalOf(first.analysis);

  const avgByItem = ITEMS.map(function (it) {
    let sum = 0;
    mine.forEach(function (s) { sum += Number(s.analysis.scores[it.key] || 0); });
    return { it: it, avg: round1(sum / mine.length) };
  }).sort(function (a, b) { return b.avg - a.avg; });

  const strongest = avgByItem[0], weakest = avgByItem[avgByItem.length - 1];

  let changeText;
  if (mine.length === 1) changeText = '첫 설교가 기록되었습니다. 다음 설교를 분석하면 변화가 보입니다.';
  else if (delta > 0) changeText = '처음 설교보다 총점이 ' + delta + '점 올랐습니다.';
  else if (delta < 0) changeText = '처음 설교보다 총점이 ' + Math.abs(delta) + '점 내려갔습니다. 어느 항목이 흔들렸는지 살펴보세요.';
  else changeText = '처음 설교와 총점이 같습니다. 항목별 변화를 함께 보세요.';

  insight.innerHTML =
    '<h3>지금 내 설교의 자리</h3>' +
    '<div class="insight-grid">' +
      '<div class="insight-box"><b>' + totalOf(last.analysis) + '</b><span>최근 설교 총점 · ' + esc(last.title) + '</span></div>' +
      '<div class="insight-box"><b>' + (delta > 0 ? '+' : '') + delta + '</b><span>처음 설교 대비 총점 변화</span></div>' +
      '<div class="insight-box"><b>' + avgByItem[0].avg + '</b><span>가장 강한 항목 · ' + esc(strongest.it.ko) + '</span></div>' +
      '<div class="insight-box"><b>' + avgByItem[avgByItem.length - 1].avg + '</b><span>가장 머무는 항목 · ' + esc(weakest.it.ko) + '</span></div>' +
    '</div>' +
    '<p class="score-note" style="margin-top:1rem">' + esc(changeText) + ' 평균 ' + mine.length + '편 기준이며, 다음 설교에서 ' + esc(weakest.it.ko) + ' 항목을 한 가지 연습 과제로 잡아 보시면 좋겠습니다.</p>';
}

/* ---------- 기준 설교자 비교 ---------- */
let compareRefId = null;
let compareMineId = null;

function renderCompare() {
  const refSel = $('#cmp-reference');
  const mineSel = $('#cmp-mine');
  const body = $('#compare-body');
  if (!refSel || !mineSel || !body) return;

  const refPool = state.sermons.filter(function (s) {
    return s.analysis && (s.isReference || s.preacherRole !== 'me');
  });
  const minePool = mySermons().filter(function (s) { return s.analysis; });

  if (!refPool.length || !minePool.length) {
    refSel.innerHTML = '<option value="">기준 설교 없음</option>';
    mineSel.innerHTML = '<option value="">내 설교 없음</option>';
    body.innerHTML = '<div class="empty-state"><div class="empty-mark">⇄</div><h2>비교할 설교가 아직 없습니다</h2>' +
      '<p>서재에 내 설교와 다른 설교자(기준) 설교가 각각 한 편 이상 있어야 합니다. 서재에서 다른 설교자를 분석하고 <strong>기준 설교로 지정</strong>해 보세요.</p>' +
      '<div class="btn-row center"><button class="btn btn-primary" data-goto="library">설교 서재로</button><button class="btn btn-outline" data-goto="analyze">새 설교 분석</button></div></div>';
    return;
  }

  if (!compareRefId || !refPool.some(function (s) { return s.id === compareRefId; })) compareRefId = refPool[0].id;
  if (!compareMineId || !minePool.some(function (s) { return s.id === compareMineId; })) compareMineId = minePool[minePool.length - 1].id;

  refSel.innerHTML = refPool.map(function (s) {
    return '<option value="' + s.id + '"' + (s.id === compareRefId ? ' selected' : '') + '>' + esc(s.title) + ' · ' + esc(s.preacher || '다른 설교자') + ' (' + fmtDate(s.date) + ')</option>';
  }).join('');
  mineSel.innerHTML = minePool.map(function (s) {
    return '<option value="' + s.id + '"' + (s.id === compareMineId ? ' selected' : '') + '>' + esc(s.title) + ' (' + fmtDate(s.date) + ')</option>';
  }).join('');

  const ref = getSermon(compareRefId);
  const mine = getSermon(compareMineId);
  if (!ref || !mine) return;

  const rows = ITEMS.map(function (it) {
    const m = Number(mine.analysis.scores[it.key] || 0);
    const r = Number(ref.analysis.scores[it.key] || 0);
    const d = round1(m - r);
    const cls = d > 0 ? 'diff-up' : (d < 0 ? 'diff-down' : 'diff-zero');
    const txt = d > 0 ? '+' + d : String(d);
    return '<tr><td>' + esc(it.ko) + '</td><td class="num">' + m + '</td><td class="num">' + r + '</td><td class="num ' + cls + '">' + txt + '</td></tr>';
  }).join('');

  const gaps = ITEMS.map(function (it) {
    return { it: it, diff: round1(Number(mine.analysis.scores[it.key] || 0) - Number(ref.analysis.scores[it.key] || 0)) };
  });
  const behind = gaps.filter(function (g) { return g.diff < 0; }).sort(function (a, b) { return a.diff - b.diff; }).slice(0, 3);
  const ahead = gaps.filter(function (g) { return g.diff > 0; }).sort(function (a, b) { return b.diff - a.diff; }).slice(0, 3);

  const refLessons = (ref.analysis.lessons || []);
  let lessonInner = '';
  if (refLessons.length) {
    lessonInner = '<ul class="lesson-list">' + refLessons.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>';
  } else if (behind.length) {
    lessonInner = '<p>' + behind.map(function (g) { return esc(g.it.ko) + '(' + g.diff + ')'; }).join(', ') +
      ' 항목에서 기준 설교가 앞서 있습니다. 그 항목의 기준 설교 문장을 다시 읽어 보세요.</p>';
  } else {
    lessonInner = '<p>이 설교에서는 기준 설교보다 낮은 항목이 없습니다. 기준 설교의 다른 설교를 골라 비교해 보세요.</p>';
  }

  body.innerHTML =
    '<div class="compare-grid">' +
      '<div>' +
        '<div class="cmp-heads">' +
          '<div><b>' + esc(mine.title) + '</b>내 설교 · 총점 ' + totalOf(mine.analysis) + '점</div>' +
          '<div style="text-align:right"><b>' + esc(ref.title) + '</b>' + esc(ref.preacher || '기준 설교자') + ' · 총점 ' + totalOf(ref.analysis) + '점</div>' +
        '</div>' +
        '<div class="chart-wrap">' + radarSVG(scoreArray(mine.analysis), { second: scoreArray(ref.analysis) }) + '</div>' +
        '<div class="chart-legend">' +
          '<span><i style="background:#1d2c47"></i>내 설교</span>' +
          '<span><i style="background:#7a2333"></i>기준 설교</span>' +
        '</div>' +
      '</div>' +
      '<div>' +
        '<table class="cmp-table"><thead><tr><th>항목</th><th>내 설교</th><th>기준</th><th>차이</th></tr></thead><tbody>' + rows + '</tbody></table>' +
        '<div style="margin-top:1.2rem">' +
          '<h3 style="font-size:1.1rem">배울 점 요약</h3>' + lessonInner +
          (ahead.length ? '<p class="score-note" style="margin-top:.7rem">내가 앞선 항목: ' + ahead.map(function (g) { return esc(g.it.ko) + '(+' + g.diff + ')'; }).join(', ') + '</p>' : '') +
          (behind.length ? '<p class="score-note">보완할 항목: ' + behind.map(function (g) { return esc(g.it.ko) + '(' + g.diff + ')'; }).join(', ') + '</p>' : '') +
        '</div>' +
      '</div>' +
    '</div>';
}

/* ---------- 표현 모음 ---------- */
function renderExpressions() {
  const goodHost = $('#expr-list-good');
  const avoidHost = $('#expr-list-avoid');
  if (!goodHost || !avoidHost) return;
  const good = state.expressions.filter(function (e) { return e.kind === 'good'; });
  const avoid = state.expressions.filter(function (e) { return e.kind !== 'good'; });

  function itemHTML(e) {
    return '<div class="expr-item">' +
      '<q>' + esc(e.text) + '</q>' +
      (e.note ? '<div class="expr-note">' + esc(e.note) + '</div>' : '') +
      '<div class="expr-item-foot"><span class="expr-source">' + esc(e.source || '직접 추가') + '</span>' +
      '<button class="expr-del" data-expr-del="' + e.id + '" aria-label="삭제">삭제</button></div>' +
    '</div>';
  }

  goodHost.innerHTML = good.length ? good.map(itemHTML).join('') : '<div class="empty-mini">아직 담은 표현이 없습니다.</div>';
  avoidHost.innerHTML = avoid.length ? avoid.map(itemHTML).join('') : '<div class="empty-mini">아직 담은 표현이 없습니다.</div>';
}

/* ---------- 모드 · 설정 ---------- */
function updateModeUI() {
  $$('.mode-btn').forEach(function (b) { b.classList.toggle('is-active', b.dataset.mode === uiMode); });
  const free = $('#free-panel'), api = $('#api-panel');
  if (free) free.hidden = uiMode !== 'free';
  if (api) api.hidden = uiMode !== 'api';
  const hint = $('#api-hint');
  const key = apiKeyFor(activeProvider());
  const runBtn = $('#btn-run-api');
  if (runBtn) runBtn.disabled = !key;
  if (hint) {
    hint.textContent = key
      ? (activeProvider() === 'anthropic' ? 'Anthropic ' : 'OpenAI ') + apiModelFor(activeProvider()) + ' 모델로 분석합니다. 키는 이 브라우저에만 저장되어 있습니다.'
      : '설정에서 API 키를 입력하면 원클릭 분석이 활성화됩니다. 키는 이 브라우저에만 저장되고, 분석할 때 선택한 AI 제공자에게만 직접 전송됩니다.';
  }
}

function persistPayload() {
  const copy = JSON.parse(JSON.stringify(state));
  if (!copy.settings.rememberKey) {
    copy.settings.openaiKey = '';
    copy.settings.anthropicKey = '';
  }
  return copy;
}

/* =========================================================
   5) 입력 · 실행 · 이벤트
   ========================================================= */

/* 복사 — 아이패드·홈 화면 웹앱에서도 확실히 되도록
   ① 예전 방식(execCommand)을 손가락이 닿은 그 순간에 먼저 시도하고
   ② 그것이 막히면 clipboard API를 쓴다.
   clipboard API는 홈 화면 웹앱에서 약속이 끝나지 않아(응답 없음) 화면이
   아무 반응도 없는 것처럼 보일 수 있어 시간 제한을 둔다. */
function legacyCopy(text) {
  let ok = false;
  let ta = null;
  try {
    ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.setAttribute('aria-hidden', 'true');
    ta.setAttribute('inputmode', 'none');
    ta.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;padding:0;' +
      'border:0;opacity:0;font-size:16px;resize:none;';
    document.body.appendChild(ta);
    const sel = window.getSelection ? window.getSelection() : null;
    const saved = sel && sel.rangeCount > 0 ? sel.getRangeAt(0) : null;
    ta.select();
    try { ta.setSelectionRange(0, text.length); } catch (e) { /* 무시 */ }
    ok = document.execCommand('copy');
    if (sel) {
      sel.removeAllRanges();
      if (saved) { try { sel.addRange(saved); } catch (e) { /* 무시 */ } }
    }
  } catch (e) {
    ok = false;
  }
  if (ta && ta.parentNode) ta.parentNode.removeChild(ta);
  return !!ok;
}

function withTimeout(promise, ms) {
  return new Promise(function (resolve, reject) {
    let done = false;
    const timer = setTimeout(function () {
      if (done) return;
      done = true;
      reject(new Error('timeout'));
    }, ms);
    Promise.resolve(promise).then(function (v) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(v);
    }, function (e) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      reject(e);
    });
  });
}

async function copyText(text, okMsg) {
  if (legacyCopy(text)) {
    toast(okMsg || '복사했습니다.');
    return true;
  }
  try {
    if (!(navigator.clipboard && navigator.clipboard.writeText)) throw new Error('no clipboard');
    await withTimeout(navigator.clipboard.writeText(text), 1500);
    toast(okMsg || '복사했습니다.');
    return true;
  } catch (e) {
    toast('복사하지 못했습니다. 화면의 글을 길게 눌러 전체 선택해 복사해 주세요.', true);
    return false;
  }
}

/* 「분석 준비하기」 버튼 바로 아래에 결과를 알려 준다(iPad에서 화면 아래 알림이
   키보드에 가려 보이지 않던 문제 대응) */
function setGoStatus(msg, cls) {
  const el = $('#go-status');
  if (!el) return;
  el.className = 'status go-status' + (cls ? ' ' + cls : '');
  el.innerHTML = msg || '';
}

/* 만들어진 프롬프트를 화면에도 보여 준다 — 복사가 막혀도 직접 골라 복사할 수 있다 */
function revealPrompt(prompt) {
  const box = $('#prompt-preview');
  const out = $('#prompt-out');
  const count = $('#prompt-count');
  const selBtn = $('#btn-select-prompt');
  if (out) out.value = prompt;
  if (count) count.textContent = prompt.length.toLocaleString('ko-KR') + '자';
  if (box) box.hidden = false;
  if (selBtn) selBtn.hidden = false;
  return box;
}

function scrollToEl(el, block) {
  if (!el) return;
  const where = block || 'start';
  try { el.scrollIntoView({ behavior: 'smooth', block: where }); }
  catch (e) { try { el.scrollIntoView(); } catch (e2) { /* 무시 */ } }
}

function setStatus(sel, msg, cls) {
  const el = $(sel);
  if (!el) return;
  el.className = 'status' + (cls ? ' ' + cls : '');
  el.innerHTML = msg;
}

function collectInput() {
  const title = ($('#f-title').value || '').trim();
  const text = ($('#f-text').value || '').trim();
  if (!title) {
    toast('설교 제목을 입력해 주세요.', true);
    setGoStatus('설교 제목을 입력해 주세요 — 맨 위 「설교 제목」 칸이 비어 있습니다.', 'err');
    const el = $('#f-title');
    if (el) { el.focus(); scrollToEl(el, 'center'); }
    return null;
  }
  if (text.length < 80) {
    toast('설교 본문을 80자 이상 붙여넣어 주세요.', true);
    setGoStatus('설교 본문이 ' + text.length + '자입니다 — 80자 이상 붙여넣어 주세요.', 'err');
    const el2 = $('#f-text');
    if (el2) { el2.focus(); scrollToEl(el2, 'center'); }
    return null;
  }
  setGoStatus('', '');
  return {
    title: title,
    text: text,
    preacherRole: $('#f-role').value,
    preacher: ($('#f-preacher').value || '').trim(),
    date: $('#f-date').value || todayISO(),
    scripture: ($('#f-scripture').value || '').trim(),
    language: $('#f-language').value,
    inputType: $('#f-inputtype').value,
    youtubeUrl: ($('#f-youtube').value || '').trim(),
    format: $('#f-format').value
  };
}

function updateFormatGuide() {
  const sel = $('#f-format');
  const host = $('#format-guide');
  if (!sel || !host) return;
  const f = FORMATS[sel.value] || FORMATS.auto;
  host.innerHTML = '<h4>' + esc(f.label) + ' 평가 기준</h4><p>' + esc(f.intro) + '</p><ul>' +
    f.criteria.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>';
}

let goBusy = false;

async function copyAnalysisPrompt() {
  if (goBusy) return false;
  const input = collectInput();
  if (!input) return false;
  goBusy = true;
  const prompt = buildAnalysisPrompt(input);
  revealPrompt(prompt);
  setGoStatus('프롬프트를 만들었습니다. 복사하는 중…', 'busy');
  let ok = false;
  try {
    ok = await copyText(prompt, '분석용 프롬프트를 복사했습니다. ChatGPT·Claude에 붙여넣으세요.');
  } catch (e) {
    ok = false;
  } finally {
    goBusy = false;
  }
  if (ok) {
    setStatus('#parse-status', '프롬프트가 복사되었습니다. AI의 응답을 아래에 붙여넣고 <strong>[결과 불러오기 &amp; 저장]</strong>을 누르세요.', 'ok');
    setGoStatus('프롬프트를 복사했습니다. 「ChatGPT 바로 열기」를 눌러 붙여넣으세요.', 'ok');
  } else {
    setGoStatus('복사가 막힌 브라우저입니다. 아래 「만들어진 프롬프트」를 길게 눌러 전체 선택 → 복사하세요.', 'err');
  }
  scrollToEl($('#prompt-preview'));
  return ok;
}

/* 「분석 준비하기」 — 폼 전송(submit)이 아니라 버튼 자체의 click으로도 동작한다.
   iOS 홈 화면 웹앱에서 submit이 먹히지 않는 경우를 피하려고 버튼은 type="button"이다. */
function goAnalyze() {
  if (uiMode === 'api') { runApiAnalysis(); return; }
  copyAnalysisPrompt();
}

function applyRawAnalysis(input, raw, statusSel) {
  const parsed = extractJson(raw);
  if (!parsed) {
    setStatus(statusSel, '응답에서 JSON을 찾지 못했습니다. AI가 돌려준 응답 전체를 그대로 붙여넣었는지 확인해 주세요.', 'err');
    return false;
  }
  let analysis;
  try {
    analysis = normalizeAnalysis(parsed, input);
  } catch (err) {
    setStatus(statusSel, esc(err.message), 'err');
    return false;
  }
  const sermon = makeSermonFromInput(input, analysis);
  state.sermons.push(sermon);
  state.currentId = sermon.id;
  saveState();
  setStatus(statusSel, '저장했습니다 — 총점 ' + totalOf(analysis) + '점. 리포트로 이동합니다.', 'ok');
  $('#paste-response').value = '';
  activateTab('report');
  setReportTab('coaching');
  renderAll();
  toast('분석 결과를 저장했습니다 · 총점 ' + totalOf(analysis) + '점');
  return true;
}

function importFromPaste() {
  const input = collectInput();
  if (!input) return;
  const raw = ($('#paste-response').value || '').trim();
  if (!raw) {
    setStatus('#parse-status', 'AI의 응답을 먼저 아래에 붙여넣어 주세요.', 'err');
    return;
  }
  applyRawAnalysis(input, raw, '#parse-status');
}

async function runApiAnalysis() {
  const input = collectInput();
  if (!input) return;
  if (!apiKeyFor(activeProvider())) {
    toast('설정에서 API 키를 먼저 입력해 주세요.', true);
    openSettings();
    return;
  }
  const btn = $('#btn-run-api');
  if (btn) btn.disabled = true;
  setStatus('#api-status', '<span class="spinner"></span>' + esc(apiModelFor(activeProvider())) + ' 모델로 분석 중입니다. 1~2분 걸릴 수 있습니다.', 'busy');
  try {
    const rawText = await callAI(buildAnalysisPrompt(input), { maxTokens: 8000 });
    const parsed = extractJson(rawText);
    if (!parsed) throw new Error('응답에서 JSON을 해석하지 못했습니다. 다시 시도해 주세요.');
    const analysis = normalizeAnalysis(parsed, input);
    const sermon = makeSermonFromInput(input, analysis);
    state.sermons.push(sermon);
    state.currentId = sermon.id;
    saveState();
    setStatus('#api-status', '분석 완료 — 총점 ' + totalOf(analysis) + '점. 리포트로 이동합니다.', 'ok');
    activateTab('report');
    setReportTab('coaching');
    renderAll();
    toast('분석 결과를 저장했습니다 · 총점 ' + totalOf(analysis) + '점');
  } catch (err) {
    setStatus('#api-status', esc(err.message), 'err');
    toast(err.message, true);
  } finally {
    if (btn) btn.disabled = false;
  }
}

function activateTab(name) {
  $$('.tab').forEach(function (t) { t.classList.toggle('is-active', t.dataset.tab === name); });
  $$('.panel').forEach(function (p) { p.classList.toggle('is-active', p.id === 'tab-' + name); });
  if (name === 'report') renderReport();
  if (name === 'library') renderLibrary();
  if (name === 'growth') renderGrowth();
  if (name === 'compare') renderCompare();
  if (name === 'expressions') renderExpressions();
  if (name === 'study') renderStudy();
  if (name === 'analyze') updateModeUI();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function setReportTab(name) {
  currentReportTab = name;
  $$('.rtab').forEach(function (b) { b.classList.toggle('is-active', b.dataset.rtab === name); });
  $$('.rpanel').forEach(function (p) { p.classList.toggle('is-active', p.id === 'rpanel-' + name); });
  if (document.body) document.body.classList.toggle('is-perfect-tab', name === 'perfect');
}

function addExpression(kind, text, source) {
  text = (text || '').trim();
  if (!text) { toast('담을 표현이 비어 있습니다.', true); return; }
  const exists = state.expressions.some(function (e) { return e.kind === kind && e.text === text; });
  if (exists) { toast('이미 담겨 있는 표현입니다.'); return; }
  state.expressions.unshift({
    id: uid('ex'),
    kind: kind === 'good' ? 'good' : 'avoid',
    text: text,
    note: '',
    source: source ? ('설교 · ' + source) : '리포트',
    createdAt: new Date().toISOString()
  });
  saveState();
  renderExpressions();
  toast(kind === 'good' ? '은혜의 표현으로 담았습니다.' : '주의할 표현으로 담았습니다.');
}

function toggleReference(id) {
  const s = getSermon(id);
  if (!s) return;
  if (s.isReference) {
    s.isReference = false;
    toast('기준 지정을 해제했습니다.');
  } else {
    state.sermons.forEach(function (x) { x.isReference = false; });
    s.isReference = true;
    compareRefId = s.id;
    toast('「' + s.title + '」을(를) 기준 설교로 지정했습니다.');
  }
  saveState();
  renderAll();
}

function deleteSermon(id) {
  const s = getSermon(id);
  if (!s) return;
  if (!confirm('「' + s.title + '」 설교를 서재에서 삭제할까요? 되돌릴 수 없습니다.')) return;
  state.sermons = state.sermons.filter(function (x) { return x.id !== id; });
  if (state.currentId === id) {
    state.currentId = state.sermons.length ? state.sermons[state.sermons.length - 1].id : null;
  }
  saveState();
  renderAll();
  toast('삭제했습니다.');
}

function deleteBlock(kind) {
  const s = currentSermon();
  if (!s) return;
  if (!confirm('이 원고를 지울까요? 다시 생성할 수 있습니다.')) return;
  if (kind === 'healthy') s.analysis.rewriteHealthy = '';
  else s.analysis.conversions[kind.replace('format:', '')] = '';
  saveState();
  $('#rewrite-results').innerHTML = rewriteResultsHTML(s);
  toast('지웠습니다.');
}

/* ---------- 설정 ---------- */
function openSettings() {
  const st = state.settings;
  $('#set-openai-key').value = st.openaiKey || '';
  $('#set-openai-model').value = st.openaiModel || 'gpt-4o-mini';
  $('#set-anthropic-key').value = st.anthropicKey || '';
  $('#set-anthropic-model').value = st.anthropicModel || 'claude-sonnet-4-5';
  $('#set-remember-key').checked = st.rememberKey !== false;
  settingsProvider = st.provider || 'openai';
  updateProviderUI();
  $('#modal-settings').hidden = false;
  document.body.style.overflow = 'hidden';
  setStatus('#settings-status', '', '');
}

function closeSettings() {
  $('#modal-settings').hidden = true;
  document.body.style.overflow = '';
}

function updateProviderUI() {
  $$('.seg-btn').forEach(function (b) { b.classList.toggle('is-active', b.dataset.provider === settingsProvider); });
  const o = $('#provider-openai'), a = $('#provider-anthropic');
  if (o) o.hidden = settingsProvider !== 'openai';
  if (a) a.hidden = settingsProvider !== 'anthropic';
}

function readSettingsForm() {
  const st = state.settings;
  st.provider = settingsProvider;
  st.openaiKey = ($('#set-openai-key').value || '').trim();
  st.openaiModel = ($('#set-openai-model').value || '').trim() || 'gpt-4o-mini';
  st.anthropicKey = ($('#set-anthropic-key').value || '').trim();
  st.anthropicModel = ($('#set-anthropic-model').value || '').trim() || 'claude-sonnet-4-5';
  st.rememberKey = $('#set-remember-key').checked;
}

function saveSettings() {
  readSettingsForm();
  saveState();
  updateModeUI();
  renderReport();
  if (typeof rtSyncAiUi === 'function') rtSyncAiUi();
  setStatus('#settings-status', '설정을 저장했습니다. 키는 이 브라우저에만 보관됩니다.', 'ok');
  toast('설정을 저장했습니다.');
}

async function testApi() {
  readSettingsForm();
  const provider = settingsProvider;
  if (!apiKeyFor(provider)) {
    setStatus('#settings-status', 'API 키를 먼저 입력해 주세요.', 'err');
    return;
  }
  setStatus('#settings-status', '<span class="spinner"></span>연결을 확인하는 중입니다.', 'busy');
  try {
    const msg = await testApiConnection();
    setStatus('#settings-status', esc(msg), 'ok');
  } catch (err) {
    setStatus('#settings-status', esc(err.message) + ' — 키와 모델 이름을 확인해 주세요. 브라우저에서 직접 호출이 막히는 경우도 있습니다.', 'err');
  }
}

/* ---------- 백업 · 복원 ---------- */
function exportData() {
  const data = {
    app: 'methuselah-teaching',
    version: 1,
    exportedAt: new Date().toISOString(),
    sermons: state.sermons,
    expressions: state.expressions,
    settings: {
      provider: state.settings.provider,
      openaiModel: state.settings.openaiModel,
      anthropicModel: state.settings.anthropicModel
    }
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'methuselah-teaching-' + todayISO() + '.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  toast('JSON 파일로 내보냈습니다.');
  setStatus('#data-status', '설교 ' + state.sermons.length + '편, 표현 ' + state.expressions.length + '개를 내보냈습니다.', 'ok');
}

function importDataFromFile(file) {
  const reader = new FileReader();
  reader.onload = function () {
    try {
      const data = JSON.parse(String(reader.result));
      let sermons = Array.isArray(data) ? data : (data.sermons || []);
      if (!Array.isArray(sermons)) throw new Error('파일에서 설교 목록을 찾지 못했습니다.');
      sermons = sermons.filter(function (s) { return s && s.id && s.analysis; }).map(function (s) {
        s.analysis = Object.assign({ scores: {}, notes: {}, goodPoints: [], weakPoints: [], conversions: {}, translations: [] }, s.analysis);
        return s;
      });
      if (!sermons.length) throw new Error('가져올 설교가 없습니다.');
      if (!confirm('지금 서재의 자료를 가져온 파일(' + sermons.length + '편)로 대체합니다. 계속할까요?')) return;
      state.sermons = sermons;
      state.expressions = Array.isArray(data.expressions) ? data.expressions : [];
      if (data.settings) {
        state.settings.provider = data.settings.provider || state.settings.provider;
        state.settings.openaiModel = data.settings.openaiModel || state.settings.openaiModel;
        state.settings.anthropicModel = data.settings.anthropicModel || state.settings.anthropicModel;
      }
      state.currentId = sermons[0].id;
      saveState();
      renderAll();
      setStatus('#data-status', sermons.length + '편의 설교와 ' + state.expressions.length + '개의 표현을 가져왔습니다.', 'ok');
      toast('자료를 가져왔습니다.');
    } catch (err) {
      setStatus('#data-status', '가져오지 못했습니다: ' + esc(err.message), 'err');
    }
  };
  reader.readAsText(file);
}

function restoreSamples() {
  if (!confirm('샘플 데이터로 되돌립니다. 지금 서재의 자료는 사라집니다. 계속할까요?')) return;
  state = sampleState();
  saveState();
  renderAll();
  setStatus('#data-status', '샘플 데이터 3편과 표현 모음을 복원했습니다.', 'ok');
  toast('샘플 데이터를 복원했습니다.');
}

function resetAll() {
  if (!confirm('서재의 모든 설교와 표현을 지웁니다. 이 작업은 되돌릴 수 없습니다. 계속할까요?')) return;
  const settings = state.settings;
  state = emptyState();
  state.settings = settings;
  state.currentId = null;
  compareRefId = null;
  compareMineId = null;
  saveState();
  renderAll();
  setStatus('#data-status', '모든 자료를 비웠습니다.', 'ok');
  toast('모든 자료를 비웠습니다.');
}

/* =========================================================
   파일 업로드 → 본문 추출 (PDF · DOCX · TXT · MD)
   PDF: pdf.js (한국어 CMap 포함, teaching/vendor/)
   DOCX: mammoth (teaching/vendor/)
   ========================================================= */
const VENDOR_VERSION = '20261126c';
const UPLOAD_MAX_BYTES = 25 * 1024 * 1024;
const UPLOAD_KINDS = { pdf: 'PDF', docx: '워드(.docx)', txt: '텍스트', md: '텍스트' };
const LEGACY_HINTS = {
  doc: '구형 워드 파일(<code>.doc</code>)은 바로 읽지 못합니다. Word에서 <strong>.docx</strong>로 저장해 올려 주세요.',
  hwp: '한글 파일(<code>.hwp</code>)은 지원하지 않습니다. 한글에서 <strong>PDF</strong>로 저장해 올려 주세요.',
  hwpx: '한글 파일(<code>.hwpx</code>)은 지원하지 않습니다. 한글에서 <strong>PDF</strong>로 저장해 올려 주세요.',
  odt: 'ODT 파일은 지원하지 않습니다. Word에서 <strong>.docx</strong> 또는 <strong>.pdf</strong>로 저장해 올려 주세요.',
  rtf: 'RTF 파일은 지원하지 않습니다. Word에서 <strong>.docx</strong> 또는 <strong>.pdf</strong>로 저장해 올려 주세요.'
};

let pdfLibPromise = null;
let mammothLibPromise = null;
let uploadBusy = false;

function loadScriptOnce(src) {
  return new Promise(function (resolve, reject) {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = function () { resolve(); };
    s.onerror = function () { reject(new Error('스크립트를 불러오지 못했습니다: ' + src)); };
    document.head.appendChild(s);
  });
}

function ensurePdfLib() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  if (!pdfLibPromise) {
    pdfLibPromise = loadScriptOnce('vendor/pdf.min.js?v=' + VENDOR_VERSION).then(function () {
      if (!window.pdfjsLib) throw new Error('PDF 엔진을 초기화하지 못했습니다.');
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdf.worker.min.js?v=' + VENDOR_VERSION;
      return window.pdfjsLib;
    }).catch(function (err) { pdfLibPromise = null; throw err; });
  }
  return pdfLibPromise;
}

function ensureMammothLib() {
  if (window.mammoth) return Promise.resolve(window.mammoth);
  if (!mammothLibPromise) {
    mammothLibPromise = loadScriptOnce('vendor/mammoth.browser.min.js?v=' + VENDOR_VERSION).then(function () {
      if (!window.mammoth) throw new Error('워드 문서 엔진을 초기화하지 못했습니다.');
      return window.mammoth;
    }).catch(function (err) { mammothLibPromise = null; throw err; });
  }
  return mammothLibPromise;
}

function fileExt(name) {
  const m = String(name || '').toLowerCase().match(/\.([a-z0-9]+)$/);
  return m ? m[1] : '';
}

function formatBytes(n) {
  if (!n && n !== 0) return '';
  if (n < 1024) return n + 'B';
  if (n < 1024 * 1024) return Math.round(n / 1024) + 'KB';
  return (Math.round(n / (1024 * 1024) * 10) / 10) + 'MB';
}

function setUploadStatus(kind, html) {
  const el = $('#upload-status');
  if (!el) return;
  if (!kind) {
    el.hidden = true;
    el.className = 'upload-status';
    el.innerHTML = '';
    return;
  }
  el.hidden = false;
  el.className = 'upload-status ' + kind;
  el.innerHTML = html;
}

function tidyText(text) {
  return String(text || '')
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[\u200b\u200c\u200d\ufeff]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

function countParagraphs(text) {
  return String(text || '').split(/\n{2,}/).filter(function (p) { return p.trim().length > 0; }).length;
}

/* PDF 한 페이지의 텍스트 조각을 y좌표로 줄을 묶고, x좌표 순서로 이어 붙입니다. */
function pdfLinesFromItems(items) {
  const rows = [];
  (items || []).forEach(function (it) {
    if (!it || typeof it.str !== 'string') return;
    const tr = it.transform || [1, 0, 0, 1, 0, 0];
    const x = Number(tr[4]) || 0;
    const y = Number(tr[5]) || 0;
    const h = Math.abs(Number(tr[3])) || Number(it.height) || 10;
    let row = null;
    for (let i = rows.length - 1; i >= 0 && i >= rows.length - 8; i--) {
      if (Math.abs(rows[i].y - y) <= Math.max(2.4, h * 0.42)) { row = rows[i]; break; }
    }
    if (!row) {
      row = { y: y, h: h, items: [] };
      rows.push(row);
    }
    row.items.push({ x: x, w: Number(it.width) || 0, h: h, str: it.str });
  });

  rows.sort(function (a, b) { return b.y - a.y; });
  return rows.map(function (row) {
    const parts = row.items.slice().sort(function (a, b) { return a.x - b.x; });
    let line = '';
    let prev = null;
    parts.forEach(function (p) {
      if (prev) {
        const gap = p.x - (prev.x + prev.w);
        const em = Math.max(4, p.h || prev.h || 10);
        if (gap > em * 0.3 && line && !/\s$/.test(line) && !/^\s/.test(p.str)) line += ' ';
      }
      line += p.str;
      prev = p;
    });
    return line.replace(/[ \t]+$/g, '').replace(/^[ \t]+/g, '');
  });
}

function isPageNumberLine(line) {
  return /^[\s\-–—·|]*\d{1,4}\s*(\/\s*\d{1,4})?[\s\-–—·|]*$/.test(String(line || ''));
}

function headerSignature(line) {
  return String(line || '').replace(/\d+/g, '#').replace(/\s+/g, ' ').trim();
}

/* 머리말·바닥글(페이지 번호가 붙은 반복 제목)을 걷어 냅니다. */
function stripRunningHeaders(pages) {
  if (!pages.length) return pages;

  const edgeIndexes = function (lines) {
    const out = [];
    for (let i = 0; i < Math.min(2, lines.length); i++) out.push(i);
    for (let i = Math.max(0, lines.length - 3); i < lines.length; i++) {
      if (out.indexOf(i) < 0) out.push(i);
    }
    return out;
  };

  const counts = {};
  if (pages.length >= 3) {
    pages.forEach(function (lines) {
      const seen = {};
      edgeIndexes(lines).forEach(function (i) {
        const sig = headerSignature(lines[i]);
        if (!sig || sig.length < 2 || seen[sig]) return;
        seen[sig] = true;
        counts[sig] = (counts[sig] || 0) + 1;
      });
    });
  }
  const threshold = Math.max(3, Math.ceil(pages.length * 0.6));
  const running = {};
  Object.keys(counts).forEach(function (sig) {
    if (counts[sig] >= threshold) running[sig] = true;
  });

  return pages.map(function (lines) {
    const edges = edgeIndexes(lines);
    return lines.filter(function (line, i) {
      const trimmed = String(line || '').trim();
      if (!trimmed) return true;
      const atEdge = edges.indexOf(i) >= 0;
      if (!atEdge) return true;
      if (isPageNumberLine(trimmed)) return false;
      if (running[headerSignature(trimmed)]) return false;
      return true;
    });
  });
}

async function extractPdfText(file) {
  const lib = await ensurePdfLib();
  const data = new Uint8Array(await file.arrayBuffer());
  const task = lib.getDocument({
    data: data,
    cMapUrl: 'vendor/cmaps/',
    cMapPacked: true,
    isEvalSupported: false,
    useSystemFonts: false
  });
  let doc;
  try {
    doc = await task.promise;
  } catch (err) {
    const name = (err && err.name) || '';
    if (name === 'PasswordException') {
      throw new Error('암호가 걸린 PDF입니다. 암호를 풀어 저장한 뒤 다시 올려 주세요.');
    }
    if (name === 'InvalidPDFException') {
      throw new Error('PDF 파일을 읽지 못했습니다. 파일이 손상되었거나 PDF가 아닐 수 있습니다.');
    }
    throw new Error('PDF를 여는 중 문제가 생겼습니다. 페이지를 새로 고친 뒤 다시 시도해 주세요.');
  }

  const pageLines = [];
  const total = doc.numPages;
  for (let p = 1; p <= total; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    pageLines.push(pdfLinesFromItems(content.items));
    page.cleanup();
  }
  try { await task.destroy(); } catch (e) { /* 이미 정리됨 */ }

  const text = stripRunningHeaders(pageLines)
    .map(function (lines) { return lines.join('\n'); })
    .join('\n\n');

  return { text: tidyText(text), pages: total };
}

function htmlBlocksToText(html) {
  const box = document.createElement('div');
  box.innerHTML = String(html || '')
    .replace(/<img\b[^>]*>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/t[dh]>/gi, '\t')
    .replace(/<\/(p|div|h[1-6]|li|blockquote|pre|tr|table|section)>/gi, '\n\n');
  return String(box.textContent || '').replace(/\t+\n/g, '\n');
}

async function extractDocxText(file) {
  const lib = await ensureMammothLib();
  const arrayBuffer = await file.arrayBuffer();
  const result = await lib.convertToHtml({ arrayBuffer: arrayBuffer });
  const text = tidyText(htmlBlocksToText(result && result.value));
  return { text: text };
}

async function extractPlainText(file) {
  let raw = '';
  if (typeof file.text === 'function') {
    raw = await file.text();
  } else {
    raw = await new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || '')); };
      reader.onerror = function () { reject(new Error('파일을 읽지 못했습니다.')); };
      reader.readAsText(file, 'utf-8');
    });
  }
  return { text: tidyText(raw) };
}

/* 파일명에서 설교 제목을 추정합니다.
   예) 2026-11-26_이사야40장1-11절_10분설교원고_18pt.pdf → 이사야40장1-11절 10분설교원고 */
function guessTitleFromName(name) {
  let base = String(name || '').replace(/\.[^.]+$/, '');
  base = base.replace(/^\s*\d{4}[-_.]\d{1,2}[-_.]\d{1,2}\s*[-_.]?\s*/, '');
  base = base.replace(/[_]+/g, ' ');
  base = base.replace(/\s*[\(\[（【]\s*(?:최종|수정|rev|final)\s*[\d.]*\s*[\)\]）】]/gi, ' ');
  base = base.replace(/\b\d+(?:\.\d+)?\s*pt\b/gi, ' ');
  base = base.replace(/\s{2,}/g, ' ').replace(/^[\s\-_.]+|[\s\-_.]+$/g, '').trim();
  return base;
}

function fillSermonForm(text, file) {
  const ta = $('#f-text');
  if (!ta) return { ok: false, titleFilled: false };
  const existing = String(ta.value || '').trim();
  if (existing && existing !== text) {
    const go = window.confirm('설교 본문 입력창에 이미 글이 있습니다.\n\n파일에서 읽은 내용으로 바꿀까요?\n(취소하면 지금 쓰신 글이 그대로 남습니다.)');
    if (!go) return { ok: false, titleFilled: false };
  }
  ta.value = text;
  ta.dispatchEvent(new Event('input', { bubbles: true }));

  let titleFilled = false;
  const titleEl = $('#f-title');
  if (titleEl && !String(titleEl.value || '').trim()) {
    const guess = guessTitleFromName(file && file.name);
    if (guess) { titleEl.value = guess; titleFilled = true; }
  }
  return { ok: true, titleFilled: titleFilled };
}

async function handleSermonFile(file) {
  if (!file || uploadBusy) return;
  const ext = fileExt(file.name);
  const name = String(file.name || '파일');

  if (LEGACY_HINTS[ext]) {
    setUploadStatus('err', '⚠ ' + LEGACY_HINTS[ext] + '<span class="file-chip">선택한 파일: ' + esc(name) + '</span>');
    toast('이 파일 형식은 바로 읽지 못합니다. 안내를 확인해 주세요.', true);
    return;
  }
  if (!UPLOAD_KINDS[ext]) {
    setUploadStatus('err', '⚠ 지원하지 않는 파일 형식입니다' + (ext ? '(<code>.' + esc(ext) + '</code>)' : '') + '. <strong>PDF · DOCX · TXT · MD</strong> 파일을 올려 주세요.<span class="file-chip">선택한 파일: ' + esc(name) + '</span>');
    toast('PDF · DOCX · TXT · MD 파일을 올려 주세요.', true);
    return;
  }
  if (!file.size) {
    setUploadStatus('err', '⚠ 파일이 비어 있습니다(0바이트). 다른 파일을 올려 주세요.<span class="file-chip">선택한 파일: ' + esc(name) + '</span>');
    return;
  }
  if (file.size > UPLOAD_MAX_BYTES) {
    setUploadStatus('err', '⚠ 파일이 너무 큽니다(' + formatBytes(file.size) + '). 25MB 이하 파일을 올려 주세요.');
    return;
  }

  uploadBusy = true;
  const zone = $('#dropzone');
  if (zone) { zone.classList.add('is-busy'); zone.setAttribute('aria-busy', 'true'); }
  setUploadStatus('busy', '<span class="spinner"></span><strong>' + esc(name) + '</strong> 읽는 중…' + (ext === 'pdf' ? ' PDF는 페이지 수에 따라 몇 초 걸릴 수 있습니다.' : ''));

  try {
    let parsed;
    if (ext === 'pdf') parsed = await extractPdfText(file);
    else if (ext === 'docx') parsed = await extractDocxText(file);
    else parsed = await extractPlainText(file);

    const text = String(parsed.text || '');
    if (text.replace(/\s/g, '').length < 20) {
      const hint = ext === 'pdf'
        ? 'PDF에서 글자를 찾지 못했습니다. 스캔한 사진 PDF이거나 암호가 걸린 파일일 수 있습니다. 원본 문서에서 PDF로 다시 저장해 올려 주세요.'
        : '파일에서 글자를 찾지 못했습니다. 내용이 들어 있는 파일인지 확인해 주세요.';
      setUploadStatus('err', '⚠ ' + hint + '<span class="file-chip">선택한 파일: ' + esc(name) + '</span>');
      toast('파일에서 본문을 찾지 못했습니다.', true);
      return;
    }

    const res = fillSermonForm(text, file);
    if (!res.ok) {
      setUploadStatus('', '');
      toast('지금 쓰신 본문을 그대로 두었습니다.');
      return;
    }

    const parts = ['✅ <strong>' + esc(UPLOAD_KINDS[ext]) + '</strong> 파일에서 <strong>' + text.length.toLocaleString('ko-KR') + '자</strong>를 불러와 본문에 채웠습니다'];
    const meta = [];
    if (parsed.pages) meta.push(parsed.pages.toLocaleString('ko-KR') + '쪽');
    if (ext !== 'pdf') {
      const paras = countParagraphs(text);
      if (paras > 1) meta.push(paras.toLocaleString('ko-KR') + '문단');
    }
    let html = parts.join('') + (meta.length ? ' <span style="font-weight:600">(' + meta.join(' · ') + ')</span>' : '') + '.';
    if (res.titleFilled) html += '<span class="file-chip">제목도 파일명에서 채웠습니다 — 필요하면 고쳐 주세요.</span>';
    html += '<span class="file-chip">' + esc(name) + ' · ' + formatBytes(file.size) + '</span>';
    setUploadStatus('ok', html);
    toast('파일에서 본문을 불러왔습니다.');
  } catch (err) {
    const msg = (err && err.message) ? err.message : '파일을 읽는 중 문제가 생겼습니다.';
    setUploadStatus('err', '⚠ ' + esc(msg) + '<span class="file-chip">선택한 파일: ' + esc(name) + '</span>');
    toast('파일을 읽지 못했습니다.', true);
  } finally {
    uploadBusy = false;
    if (zone) { zone.classList.remove('is-busy'); zone.removeAttribute('aria-busy'); }
  }
}

/* =========================================================
   설교 연구 — 12단계 체크리스트 · 레드팀 4역할
   ========================================================= */

/* 첫 줄은 언제나 "본문을 세 번 소리 내어 읽고 기도했는가".
   해석 도구보다 무릎이 먼저라는 순서를 목록 자체에 새겨 둔다. */
const STUDY_STEPS = [
  { id: 'pray', no: '준비', first: true, title: '본문을 세 번 소리 내어 읽고 기도했는가',
    desc: '해석보다 먼저 무릎입니다. 세 번 읽는 동안 마음에 걸린 한 문장을 적어 두세요. 그것이 이 설교의 씨앗입니다.' },
  { id: 'congregation', no: '01', title: '회중 프로필 (익명)',
    desc: '이 말씀을 들을 사람을 익명으로 그려 봅니다. 나이·형편·지난주에 겪은 일까지. 이름과 병명은 적지 않습니다.' },
  { id: 'translations', no: '02', title: '번역 3종 비교',
    desc: '개역개정·새번역·ESV(또는 NIV)를 나란히 놓고, 번역마다 달라지는 낱말에 표시를 합니다.' },
  { id: 'original', no: '03', title: '원어 확인',
    desc: '히브리어·헬라어 핵심 낱말 3~5개의 사전 뜻과 문법 형태를 확인합니다. 어원으로 새 뜻을 만들지 않습니다.' },
  { id: 'interlinear', no: '04', title: '인터리니어 · 번역 노트',
    desc: 'STEP Bible 인터리니어와 NET Bible 번역 노트로, 그 번역이 왜 그렇게 되었는지 확인합니다.' },
  { id: 'commentary', no: '05', title: '주석 비교',
    desc: 'Bible Hub 주석 3종 이상을 읽고 공통 해석 / 쟁점 / 내 설교의 판단을 나누어 적습니다.' },
  { id: 'history', no: '06', title: '역사 · 지리 배경',
    desc: '본문의 시대·장소·풍습을 확인합니다. 찾은 자료마다 A~D 신뢰 등급을 붙입니다.' },
  { id: 'scholar', no: '07', title: '학술 자료',
    desc: 'Google Scholar에서 본문을 다룬 연구 2~3편을 읽습니다. 논지가 다른 편을 하나는 꼭 넣습니다.' },
  { id: 'bibliography', no: '08', title: '서지 검증',
    desc: '인용할 책·논문이 실재하는지 Crossref(DOI)와 WorldCat(판본)으로 확인합니다.' },
  { id: 'illustration', no: '09', title: '예화 검증',
    desc: '모든 예화에 초록/노랑/빨강 등급을 붙입니다. 초록만 사실로 말하고, 빨강은 씁니다.' },
  { id: 'application', no: '10', title: '회중 적용',
    desc: '오늘 이 사람이 걸을 한 걸음을 씁니다. "기도하십시오"에서 멈추지 않습니다.' },
  { id: 'bigidea', no: '11', title: 'Big Idea · 3대지',
    desc: '한 문장(25단어 안팎)과 근거 절, 그리고 세 대지를 만듭니다. 후보 3개를 나란히 놓고 고릅니다.' },
  { id: 'redteam', no: '12', title: '레드팀으로 다시 읽기',
    desc: '초안을 네 역할(주해·사실·목회·복음)로 다시 읽고, 고칠 곳을 적습니다. 아래 「레드팀 4역할 점검」에서 합니다.' }
];

const STUDY_TOOLS = [
  { name: '대한성서공회', tag: '본문', url: 'https://www.bskorea.or.kr/', use: '개역개정 본문 확인 · 인용 범위 안내' },
  { name: 'STEP Bible', tag: '원어', url: 'https://www.stepbible.org/?interface=ko', use: '원어 · 인터리니어 · 번역 비교 (한국어 화면)' },
  { name: 'Bible Hub', tag: '주석', url: 'https://biblehub.com/commentaries/', use: '주석 30여 종을 한 절에 나란히' },
  { name: 'NET Bible', tag: '번역 노트', url: 'https://netbible.org/', use: '번역 노트 · 본문 비평 (무료 계정)' },
  { name: 'Google Scholar', tag: '학술', url: 'https://scholar.google.com/', use: '본문 연구 논문 검색' },
  { name: 'Crossref', tag: '서지', url: 'https://search.crossref.org/', use: 'DOI로 논문 실재 확인' },
  { name: 'WorldCat', tag: '서지', url: 'https://search.worldcat.org/', use: '판본 · 도서관 소장 확인' }
];

const STUDY_RULES = [
  { title: '원어는 번역 검증용, 어원 설교 금지',
    body: '원어는 "이 번역이 왜 이렇게 되었나"를 확인하는 도구입니다. 낱말의 어원을 풀어 본문에 없는 뜻을 만드는 설교(예: "루아흐에 바람 뜻이 있으니 갈렙은 성령의 바람을 탄 사람")는 본문이 하지 않는 말입니다.' },
  { title: '역사 자료는 A~D 등급',
    body: 'A는 원자료·발굴 보고, B는 학계 다수 견해, C는 추정, D는 근거 없음. A만 단정하고, B는 "학자들은 ~로 봅니다"로 말하며, D는 설교에서 뺍니다.' },
  { title: '예화는 초록 / 노랑 / 빨강',
    body: '초록은 원자료 2곳 이상, 노랑은 출처 하나이거나 불확실, 빨강은 확인되지 않음. 빨강을 사실처럼 말하지 않고, 지어낸 교인 이야기는 쓰지 않습니다.' },
  { title: '레드팀 4역할',
    body: '주해 편집자(본문에서 벗어났는가) · 사실 검증자(근거가 있는가) · 목회적 청중(상처가 되는가) · 복음 중심 편집자(그리스도 없이도 성립하는가). 네 역할로 초안을 다시 읽습니다.' }
];

const REDTEAM_ROLES = [
  { id: 'exegete', badge: '주', name: '주해 편집자', sub: '본문에서 벗어나지 않았는가',
    items: [
      '본문의 앞뒤 문맥(장·단락)을 벗어난 인용이 없다',
      '대지가 본문의 구조에서 나왔고, 설교자의 아이디어를 본문에 얹지 않았다',
      '원어 해석이 번역 검증 수준을 넘어 어원 설교가 되지 않았다',
      '인용한 절 번호와 문장이 실제 본문과 일치한다',
      '본문이 말하지 않은 것을 단정하지 않았다(특히 "하나님이 ~하실 것입니다")'
    ] },
  { id: 'fact', badge: '사', name: '사실 검증자', sub: '말한 것에 근거가 있는가',
    items: [
      '역사·지리·풍습 주장마다 출처와 등급(A~D)이 적혀 있다',
      '인물·연도·지명·수치가 원자료와 맞는다',
      '인용한 학자·책·논문이 실재하고, 그 문맥에서 쓰였다',
      '모든 예화가 초록/노랑/빨강 등급을 거쳤고, 빨강을 사실로 말하지 않았다',
      '인용한 성경 본문이 개역개정과 글자까지 맞다'
    ] },
  { id: 'pastor', badge: '목', name: '목회적 청중', sub: '이 사람에게 상처가 되지 않는가',
    items: [
      '오늘 회중의 실제 자리(병·재정·가족·일)에 닿는다',
      '정죄가 은혜보다 앞서지 않는다',
      '상처가 될 표현(정치·세대·성별·직분)이 없다',
      '결론에 오늘 걸을 수 있는 한 걸음이 있다',
      '초등학생도 알아들을 문장으로 말한다'
    ] },
  { id: 'gospel', badge: '복', name: '복음 중심 편집자', sub: '그리스도 없이도 성립하지 않는가',
    items: [
      '그리스도 없이도 성립하는 도덕 훈시가 아니다',
      '복음이 결론의 장식이 아니라 설교의 출발점이다',
      '회개의 자리와 믿음의 자리가 모두 있다',
      '하나님의 은혜가 우리의 행위보다 앞선다',
      '마지막에 아멘으로 응답할 수 있다'
    ] }
];

/* =========================================================
   레드팀 AI 자동 점검 — 무료 모드(프롬프트 복사) · API 키 모드
   ========================================================= */

const RT_ROLE_HINTS = {
  exegete: ['주해'],
  fact: ['사실', '검증'],
  pastor: ['목회'],
  gospel: ['복음']
};

function rtHasKey() { return !!apiKeyFor(activeProvider()); }
function rtProviderLabel() { return activeProvider() === 'anthropic' ? 'Anthropic Claude' : 'OpenAI'; }
function rtStr(v) { return v == null ? '' : String(v).trim(); }
function rtNormText(s) { return rtStr(s).replace(/[\s"'“”‘’·:.,!?()[\]{}<>]/g, ''); }

/* 레드팀 점검을 AI에 요청하는 프롬프트. 4역할 20개 항목을 그대로 싣고,
   항목별 true/false와 역할별 고칠 점(근거·절 번호 포함)을 JSON으로 받는다. */
function buildRedteamPrompt(text) {
  const roleBlocks = REDTEAM_ROLES.map(function (r) {
    return '■ ' + r.name + ' (' + r.id + ') — ' + r.sub + '\n' +
      r.items.map(function (t, i) { return '  ' + (i + 1) + ') ' + t; }).join('\n');
  }).join('\n\n');

  return [
    '당신은 30년 경력의 설교 편집자이며, 초안을 네 역할로 다시 읽는 레드팀입니다.',
    '아래 설교 원고를 읽고, 역할별 점검 항목마다 "이 원고가 그 항목을 충족하는가"를 냉정하게 판정해 주십시오.',
    '',
    '[판정 규칙]',
    '  - true = 원고가 그 항목을 실제로 충족한다(통과).',
    '  - false = 충족하지 못한다. 고칠 곳이 있다.',
    '  - 호의로 true를 주지 마십시오. 원고 안에서 근거를 찾지 못하면 false로 두고, 무엇이 없는지 note에 적으십시오.',
    '  - 항목 순서는 아래에 적힌 순서 그대로이며, checks 배열의 길이는 역할마다 정확히 5입니다.',
    '',
    '[역할과 항목]',
    roleBlocks,
    '',
    '[note 작성 규칙 — 매우 중요]',
    '  - 역할마다 note 하나에 고칠 점을 모아 적으십시오.',
    '  - 각 지적은 "문단·대지 번호 + 원고의 실제 문장(짧게 인용) + 무엇이 문제인지 + 어떻게 고칠지" 순서로 쓰십시오.',
    '    예) "3대지 첫 문장 「...」 — 인용한 절이 15절인데 원고에는 14절로 적혀 있습니다. 14:15로 고치십시오."',
    '  - 원고에 없는 문장이나 사건을 지어내지 마십시오. 근거를 찾지 못한 항목은 "확인 필요: …"로 적으십시오.',
    '  - 고칠 점이 없는 역할은 note에 "고칠 점 없음"이라고만 쓰십시오.',
    '  - note는 줄바꿈으로 나눈 2~6개의 짧은 지적으로 쓰고, 역할마다 600자 이내로 쓰십시오.',
    '',
    '[출력 형식]',
    '아래 JSON 객체 하나만 출력하십시오. 인사말·설명·JSON 앞뒤의 다른 글은 쓰지 마십시오.',
    '코드블록을 쓰더라도 JSON만 넣으십시오.',
    '{',
    '  "roles": [',
    '    { "id": "exegete", "checks": [true, false, true, true, true], "note": "…" },',
    '    { "id": "fact", "checks": [true, true, true, true, true], "note": "…" },',
    '    { "id": "pastor", "checks": [true, true, true, true, true], "note": "…" },',
    '    { "id": "gospel", "checks": [true, true, true, true, true], "note": "…" }',
    '  ],',
    '  "summary": "초안 전체를 한두 문장으로 평한 총평"',
    '}',
    '',
    '[설교 원고]',
    '"""',
    text,
    '"""',
    '',
    '이제 위 형식의 JSON만 출력하십시오.'
  ].join('\n');
}

function rtBool(v) {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return v !== 0;
  if (v && typeof v === 'object') {
    const inner = pick(v, ['checked', 'check', 'ok', 'pass', 'passed', 'result', 'value', '통과', '점검']);
    if (inner === undefined) return null;
    return rtBool(inner);
  }
  const s = rtStr(v).toLowerCase();
  if (!s) return null;
  if (['true', 'yes', 'y', '1', 'o', 'ok', 'pass', 'passed', 'checked', '통과', '충족', '✓', '✔'].indexOf(s) >= 0) return true;
  if (['false', 'no', 'n', '0', 'x', 'fail', 'failed', 'unchecked', '미통과', '미충족', '없음'].indexOf(s) >= 0) return false;
  return null;
}

/* AI 응답에서 역할 묶음을 꺼낸다. {roles:[…]} · {roles:{…}} · {exegete:{…}} 등을 모두 받는다. */
function rtRoleEntries(parsed) {
  const out = [];
  const push = function (key, val) {
    if (val && typeof val === 'object') out.push({ key: rtStr(key), val: val });
  };
  [parsed.roles, parsed.redteam, parsed.red_team, parsed.result, parsed['결과'], parsed['역할'], parsed.role_results]
    .forEach(function (c) {
      if (Array.isArray(c)) {
        c.forEach(function (v, i) {
          const key = (v && (v.id || v.role || v.name || v.key)) || ('#' + i);
          push(key, v);
        });
      } else if (c && typeof c === 'object') {
        Object.keys(c).forEach(function (k) { push(k, c[k]); });
      }
    });
  if (!out.length && parsed && typeof parsed === 'object') {
    Object.keys(parsed).forEach(function (k) {
      const v = parsed[k];
      if (!v || typeof v !== 'object' || Array.isArray(v)) return;
      if (pick(v, ['checks', 'checked', 'checklist', 'items', 'results', 'note', 'memo', '고칠 점']) === undefined) return;
      push(k, v);
    });
  }
  return out;
}

function rtEntryText(entry) {
  const v = entry.val || {};
  return [entry.key, v.id, v.key, v.role, v.roleId, v.name, v.title, v.label, v.badge, v['역할']]
    .map(rtStr).filter(Boolean).join(' | ').toLowerCase();
}

function rtPickRoleEntry(entries, role, used) {
  const idLower = role.id.toLowerCase();
  for (let i = 0; i < entries.length; i++) {
    if (used.indexOf(i) !== -1) continue;
    const v = entries[i].val || {};
    const ids = [entries[i].key, v.id, v.key, v.role, v.roleId].map(rtStr).map(function (s) { return s.toLowerCase(); });
    if (ids.indexOf(idLower) !== -1) return i;
  }
  for (let i = 0; i < entries.length; i++) {
    if (used.indexOf(i) !== -1) continue;
    const txt = rtEntryText(entries[i]);
    if (txt.indexOf(role.name.toLowerCase()) !== -1 || txt.indexOf(role.sub.toLowerCase()) !== -1) return i;
  }
  const hints = RT_ROLE_HINTS[role.id] || [];
  for (let i = 0; i < entries.length; i++) {
    if (used.indexOf(i) !== -1) continue;
    const txt = rtEntryText(entries[i]);
    if (hints.some(function (h) { return txt.indexOf(h) !== -1; })) return i;
  }
  return -1;
}

function rtChecksFrom(entry, role) {
  const v = entry.val;
  let src = Array.isArray(v) ? v : pick(v, ['checks', 'check', 'checked', 'checklist', 'items', 'results', 'judgements', '판정', '항목', '점검']);
  if (src === undefined) return null;
  const out = [];
  if (Array.isArray(src)) {
    src.forEach(function (x) { out.push(rtBool(x)); });
    return out.length ? out : null;
  }
  if (src && typeof src === 'object') {
    Object.keys(src).forEach(function (k) {
      const idx = Number(k);
      if (!isNaN(idx) && String(idx).trim() === String(k).trim()) { out[idx] = rtBool(src[k]); return; }
      const at = role.items.findIndex(function (t) { return rtNormText(t) === rtNormText(k); });
      if (at >= 0) out[at] = rtBool(src[k]);
    });
    return out.length ? out : null;
  }
  if (typeof src === 'string') {
    const parts = src.split(/[,/\s]+/).filter(Boolean);
    parts.forEach(function (x) { out.push(rtBool(x)); });
    return out.length ? out : null;
  }
  return null;
}

function rtNoteFrom(entry) {
  const v = entry.val;
  let n = Array.isArray(v) ? v : pick(v, ['note', 'notes', 'memo', 'comment', 'comments', 'fixes', 'fix', '고칠 점', '고칠점', '메모', '지적', '지적사항']);
  if (n === undefined) return '';
  if (Array.isArray(n)) {
    return n.map(function (x) {
      if (typeof x === 'string') return '· ' + x.trim();
      if (x && typeof x === 'object') {
        const body = pick(x, ['text', 'note', 'memo', 'issue', 'fix', 'comment', '내용']);
        const where = pick(x, ['item', 'where', 'index', 'item_index', '위치']);
        const txt = rtStr(body);
        if (!txt) return '';
        return '· ' + (where !== undefined ? '[' + rtStr(where) + '] ' : '') + txt;
      }
      return '';
    }).filter(Boolean).join('\n');
  }
  if (n && typeof n === 'object') {
    return Object.keys(n).map(function (k) {
      const t = rtStr(n[k]);
      return t ? '· ' + k + ': ' + t : '';
    }).filter(Boolean).join('\n');
  }
  return rtStr(n);
}

function rtItemNotesFrom(entry) {
  const v = entry.val;
  const items = Array.isArray(v) ? v : (v && Array.isArray(v.items) ? v.items : null);
  if (!items) return '';
  return items.map(function (x, i) {
    if (!x || typeof x !== 'object') return '';
    const t = rtStr(pick(x, ['note', 'memo', 'issue', 'fix', 'comment', 'text']));
    if (!t) return '';
    const where = pick(x, ['item', 'where', 'index']);
    return '· ' + (where !== undefined ? '[' + rtStr(where) + '] ' : '') + t;
  }).filter(Boolean).join('\n');
}

function setRtAiStatus(msg, cls) {
  setStatus('#rt-ai-status', msg, cls);
}

/* AI가 돌려준 JSON을 20개 체크박스·역할 메모에 반영한다. */
function applyRedteamResult(rawText, statusSel, opts) {
  const setSt = function (msg, cls) {
    if (statusSel && statusSel !== '#rt-ai-status') setStatus(statusSel, msg, cls);
    else setRtAiStatus(msg, cls);
  };
  const parsed = extractJson(rawText);
  if (!parsed) {
    setSt('응답에서 JSON을 찾지 못했습니다. AI가 돌려준 응답 전체를 그대로 붙여넣었는지 확인해 주세요.', 'err');
    return false;
  }
  const entries = rtRoleEntries(parsed);
  if (!entries.length) {
    setSt('응답에서 네 역할(주해·사실·목회·복음)을 찾지 못했습니다. 프롬프트의 출력 형식대로 다시 받아 주세요.', 'err');
    return false;
  }

  const rt = studyState().redteam;
  const used = [];
  const found = {};
  REDTEAM_ROLES.forEach(function (role) {
    const idx = rtPickRoleEntry(entries, role, used);
    if (idx < 0) return;
    used.push(idx);
    const entry = entries[idx];
    const checks = rtChecksFrom(entry, role);
    let note = rtNoteFrom(entry);
    if (!note) note = rtItemNotesFrom(entry);
    found[role.id] = { checks: checks, note: note };
  });
  if (!Object.keys(found).length) {
    setSt('응답에서 네 역할(주해·사실·목회·복음)을 찾지 못했습니다. 프롬프트의 출력 형식대로 다시 받아 주세요.', 'err');
    return false;
  }

  const hasExisting = rtDoneCount() > 0 || REDTEAM_ROLES.some(function (r) { return rtStr(rt.memos[r.id]); });
  if (hasExisting && !(opts && opts.force)) {
    const ok = window.confirm('이미 체크했거나 적어 둔 메모가 있습니다. AI 결과로 바꿀까요?\n(설교 원고는 그대로 두고, 체크와 메모만 바꿉니다)');
    if (!ok) { setSt('적용을 취소했습니다. 기존 체크와 메모를 그대로 두었습니다.', ''); return false; }
  }

  let passed = 0, failed = 0, memoRoles = 0;
  REDTEAM_ROLES.forEach(function (role) {
    const r = found[role.id];
    if (!r) return;
    if (r.checks) {
      role.items.forEach(function (_, i) {
        if (i >= r.checks.length) return;
        const b = r.checks[i];
        if (b === null || b === undefined) return;
        const key = role.id + ':' + i;
        if (b) { rt.checks[key] = true; passed++; }
        else { delete rt.checks[key]; failed++; }
      });
    }
    if (r.note) { rt.memos[role.id] = r.note; memoRoles++; }
  });

  const summary = rtStr(pick(parsed, ['summary', '총평', 'overview', 'overall', 'comment']));
  if (summary) rt.summary = summary;

  saveState();
  renderRedteam();

  const missing = REDTEAM_ROLES.length - Object.keys(found).length;
  const msg = 'AI 점검을 반영했습니다 — 통과 ' + passed + '개 · 고칠 항목 ' + failed + '개' +
    (memoRoles ? ' · 메모 ' + memoRoles + '개 역할' : '') +
    (missing ? ' (' + missing + '개 역할은 응답에서 찾지 못했습니다)' : '');
  setSt(esc(msg), missing ? 'busy' : 'ok');
  toast('레드팀 점검을 반영했습니다 · 통과 ' + passed + ' / ' + (passed + failed) + ' 항목');
  scrollToEl($('#redteam-roles'), 'start');
  return true;
}

function revealRtPrompt(prompt) {
  const out = $('#rt-prompt-out');
  const count = $('#rt-prompt-count');
  const box = $('#rt-prompt-preview');
  const selBtn = $('#btn-rt-select-prompt');
  if (out) out.value = prompt;
  if (count) count.textContent = prompt.length.toLocaleString('ko-KR') + '자';
  if (box) box.hidden = false;
  if (selBtn) selBtn.hidden = false;
  return box;
}

async function copyRedteamPrompt() {
  const text = rtStr(studyState().redteam.text);
  if (text.length < 80) {
    setRtAiStatus('점검할 설교 원고가 ' + text.length + '자입니다 — 위 「점검할 설교 원고」에 원고 전문을 먼저 붙여넣어 주세요.', 'err');
    toast('설교 원고를 먼저 붙여넣어 주세요.', true);
    const el = $('#redteam-text');
    if (el) { el.focus(); scrollToEl(el, 'center'); }
    return;
  }
  const prompt = buildRedteamPrompt(text);
  revealRtPrompt(prompt);
  setRtAiStatus('프롬프트를 만드는 중입니다…', 'busy');
  let ok = false;
  try {
    ok = await copyText(prompt, '레드팀 점검 프롬프트를 복사했습니다. ChatGPT·Claude에 붙여 넣으세요.');
  } catch (e) { ok = false; }
  if (ok) {
    setRtAiStatus('프롬프트를 복사했습니다. ChatGPT·Claude에 붙여 넣고, 돌아온 JSON을 아래에 붙여넣은 뒤 「점검 결과 적용」을 누르세요.', 'ok');
  } else {
    setRtAiStatus('복사가 막힌 브라우저입니다. 아래 「만들어진 프롬프트」를 길게 눌러 전체 선택 → 복사하세요.', 'err');
  }
  scrollToEl($('#rt-prompt-preview'), 'center');
}

function applyRedteamFromPaste() {
  const el = $('#redteam-paste');
  const raw = el ? (el.value || '').trim() : '';
  if (!raw) {
    setRtAiStatus('AI 응답(JSON)을 먼저 아래에 붙여넣어 주세요.', 'err');
    toast('붙여넣은 응답이 없습니다.', true);
    if (el) { el.focus(); scrollToEl(el, 'center'); }
    return;
  }
  const ok = applyRedteamResult(raw, '#rt-ai-status');
  if (ok && el) el.value = '';
}

let rtAiBusy = false;

async function runRedteamAI() {
  if (rtAiBusy) return;
  const rt = studyState().redteam;
  const text = rtStr(rt.text);
  if (text.length < 80) {
    setRtAiStatus('점검할 설교 원고가 ' + text.length + '자입니다 — 위 「점검할 설교 원고」에 원고 전문을 먼저 붙여넣어 주세요.', 'err');
    toast('설교 원고를 먼저 붙여넣어 주세요.', true);
    const el = $('#redteam-text');
    if (el) { el.focus(); scrollToEl(el, 'center'); }
    return;
  }
  if (!rtHasKey()) {
    setRtAiStatus('API 키가 없습니다 — 설정에서 키를 넣거나, 위 <b>무료 모드</b>로 프롬프트를 복사해 ChatGPT·Claude에 붙여 넣으세요.', 'err');
    toast('API 키가 없어 무료 모드로 안내합니다.', true);
    scrollToEl($('#btn-rt-prompt'), 'center');
    return;
  }

  rtAiBusy = true;
  const btn = $('#btn-rt-api');
  const btnText = btn ? btn.textContent : '';
  if (btn) { btn.disabled = true; btn.textContent = '점검하는 중…'; }
  setRtAiStatus('<span class="spinner"></span>' + rtProviderLabel() + '가 초안을 네 역할로 읽는 중입니다. 원고가 길면 30초쯤 걸립니다.', 'busy');
  try {
    const out = await callAI(buildRedteamPrompt(text), { json: true, maxTokens: 3000 });
    applyRedteamResult(out, '#rt-ai-status');
  } catch (err) {
    const msg = (err && err.message) ? err.message : 'AI 점검에 실패했습니다.';
    setRtAiStatus(esc('AI 점검에 실패했습니다 — ' + msg) + ' 무료 모드로 진행하시려면 「레드팀 점검 프롬프트 복사」를 누르세요.', 'err');
    toast('AI 점검에 실패했습니다.', true);
  } finally {
    rtAiBusy = false;
    if (btn) { btn.disabled = false; btn.textContent = btnText || 'AI로 바로 레드팀 점검'; }
  }
}

/* 키가 있는지에 따라 API 모드 안내 문구를 바꾼다. */
function rtSyncAiUi() {
  const hint = $('#rt-api-hint');
  if (!hint) return;
  if (rtHasKey()) {
    hint.innerHTML = rtProviderLabel() + ' API 키가 저장되어 있습니다. 버튼 한 번으로 20개 항목과 역할별 메모를 채웁니다.';
  } else {
    hint.innerHTML = 'API 키가 없습니다 — 위 <b>무료 모드</b>로 프롬프트를 복사해 ChatGPT·Claude에 붙여 넣으세요. 키를 넣으려면 「API 키 설정 열기」.';
  }
}

function studyState() {
  if (!state.study || typeof state.study !== 'object') state.study = {};
  const st = state.study;
  if (!st.steps || typeof st.steps !== 'object') st.steps = {};
  if (!st.redteam || typeof st.redteam !== 'object') st.redteam = {};
  const rt = st.redteam;
  if (typeof rt.text !== 'string') rt.text = '';
  if (!rt.checks || typeof rt.checks !== 'object') rt.checks = {};
  if (!rt.memos || typeof rt.memos !== 'object') rt.memos = {};
  if (typeof rt.summary !== 'string') rt.summary = '';
  return st;
}

let studySaveTimer = null;
function scheduleStudySave() {
  clearTimeout(studySaveTimer);
  studySaveTimer = setTimeout(function () { saveState(); }, 600);
}

function studyDoneCount() {
  const st = studyState();
  return STUDY_STEPS.filter(function (s) { return !!st.steps[s.id]; }).length;
}
function rtDoneCount() {
  const rt = studyState().redteam;
  let n = 0;
  REDTEAM_ROLES.forEach(function (r) {
    r.items.forEach(function (_, i) { if (rt.checks[r.id + ':' + i]) n++; });
  });
  return n;
}
function rtTotalCount() {
  return REDTEAM_ROLES.reduce(function (n, r) { return n + r.items.length; }, 0);
}

function renderStudy() {
  const st = studyState();
  const done = studyDoneCount(), total = STUDY_STEPS.length;
  const doneEl = $('#study-done');
  if (doneEl) doneEl.textContent = String(done);
  const totalEl = $('#study-total');
  if (totalEl) totalEl.textContent = String(total);
  const fill = $('#study-bar-fill');
  if (fill) fill.style.width = Math.round(done / total * 100) + '%';

  const next = STUDY_STEPS.filter(function (s) { return !st.steps[s.id]; })[0] || null;
  const nextEl = $('#study-next');
  if (nextEl) {
    nextEl.innerHTML = next
      ? '다음 단계 · <b>' + esc(next.no + ' ' + next.title) + '</b>'
      : '열두 단계를 모두 지나왔습니다. 이제 <b>레드팀 4역할</b>로 초안을 다시 읽어 보세요.';
  }

  const list = $('#study-checklist');
  if (list) {
    list.innerHTML = '<p class="study-sub" style="padding:0 1.15rem;margin-top:.85rem">체크하는 대로 이 브라우저에 자동 저장됩니다. 설교를 바꾸어도 이어서 보시려면 「체크 초기화」로 새 준비를 시작하세요.</p>' +
      STUDY_STEPS.map(function (s) {
        const on = !!st.steps[s.id];
        const cls = 'study-step' + (on ? ' is-done' : '') + (next && next.id === s.id ? ' is-next' : '') + (s.first ? ' is-first' : '');
        return '<label class="' + cls + '">' +
          '<input type="checkbox" data-study-check="' + s.id + '"' + (on ? ' checked' : '') + '>' +
          '<span class="sbox" aria-hidden="true"></span>' +
          '<span class="stitle"><span class="sno">' + esc(s.no) + '</span>' + esc(s.title) + '</span>' +
          '<span class="sdesc">' + esc(s.desc) + '</span>' +
        '</label>';
      }).join('');
  }

  const tools = $('#study-tools');
  if (tools) {
    tools.innerHTML = '<h3>무료 검증 도구</h3><p class="study-sub">열두 단계는 모두 무료 도구로 돌 수 있습니다. 유료 주석 구독은 필요하지 않습니다.</p>' +
      '<div class="study-tools">' + STUDY_TOOLS.map(function (t) {
        return '<a class="study-tool" href="' + esc(t.url) + '" target="_blank" rel="noopener noreferrer">' +
          '<b>' + esc(t.name) + '</b><span>' + esc(t.use) + '</span><i>' + esc(t.tag) + '</i></a>';
      }).join('') + '</div>';
  }

  const rules = $('#study-rules');
  if (rules) {
    rules.innerHTML = '<h3>꼭 지킬 네 가지</h3><p class="study-sub">이 네 가지가 무너지면 12단계를 다 돌아도 설교가 상합니다.</p>' +
      '<div class="study-rules">' + STUDY_RULES.map(function (r) {
        return '<div class="study-rule"><b>' + esc(r.title) + '</b><p>' + esc(r.body) + '</p></div>';
      }).join('') + '</div>';
  }

  renderRedteam();
}

function renderRedteam() {
  const rt = studyState().redteam;
  const doneEl = $('#rt-done');
  if (doneEl) doneEl.textContent = String(rtDoneCount());
  const totalEl = $('#rt-total');
  if (totalEl) totalEl.textContent = String(rtTotalCount());

  const textEl = $('#redteam-text');
  if (textEl && textEl.value !== rt.text && document.activeElement !== textEl) textEl.value = rt.text;
  const cnt = $('#redteam-count');
  if (cnt) cnt.textContent = (rt.text || '').length.toLocaleString('ko-KR') + '자';

  const sumEl = $('#rt-summary');
  if (sumEl) {
    const s = rtStr(rt.summary);
    sumEl.hidden = !s;
    sumEl.innerHTML = s ? '<b>AI 총평</b>' + esc(s) : '';
  }
  rtSyncAiUi();

  const host = $('#redteam-roles');
  if (!host) return;
  host.innerHTML = REDTEAM_ROLES.map(function (r) {
    const items = r.items.map(function (txt, i) {
      const key = r.id + ':' + i;
      return '<label class="redteam-item">' +
        '<input type="checkbox" data-rt-check="' + key + '"' + (rt.checks[key] ? ' checked' : '') + '>' +
        '<span class="rbox" aria-hidden="true"></span>' +
        '<span class="rtxt">' + esc(txt) + '</span></label>';
    }).join('');
    return '<div class="redteam-card">' +
      '<div class="redteam-head"><span class="redteam-badge" aria-hidden="true">' + esc(r.badge) + '</span>' +
        '<div><h3>' + esc(r.name) + '</h3><p>' + esc(r.sub) + '</p></div></div>' +
      '<div class="redteam-items">' + items + '</div>' +
      '<label class="rt-memo">고칠 점 · 메모<textarea data-rt-memo="' + r.id + '" rows="3" placeholder="예) 2대지의 인용 절이 14절이 아니라 15절입니다">' + esc(rt.memos[r.id] || '') + '</textarea></label>' +
    '</div>';
  }).join('');
}

function setStudyTab(name) {
  $$('.study-tab').forEach(function (b) { b.classList.toggle('is-active', b.dataset.studyTab === name); });
  $$('.study-panel').forEach(function (p) { p.classList.toggle('is-active', p.id === 'study-panel-' + name); });
}

function studySheetText() {
  const st = studyState();
  const s = currentSermon();
  const L = [];
  L.push('설교 연구 12단계 · 레드팀 점검');
  if (s) L.push('설교 · ' + (s.title || '제목 없음') + ' / ' + (s.scripture || '본문 미정'));
  L.push('기록일 · ' + fmtDate(todayISO()));
  L.push('');
  L.push('[ 12단계 ]');
  STUDY_STEPS.forEach(function (x) {
    L.push((st.steps[x.id] ? '[✓] ' : '[  ] ') + x.no + '. ' + x.title);
  });
  L.push('');
  L.push('[ 레드팀 4역할 ] ' + rtDoneCount() + ' / ' + rtTotalCount() + ' 항목 점검');
  REDTEAM_ROLES.forEach(function (r) {
    let n = 0;
    r.items.forEach(function (_, i) { if (st.redteam.checks[r.id + ':' + i]) n++; });
    L.push('');
    L.push('■ ' + r.name + ' (' + n + '/' + r.items.length + ') — ' + r.sub);
    r.items.forEach(function (txt, i) {
      L.push('  ' + (st.redteam.checks[r.id + ':' + i] ? '[✓] ' : '[  ] ') + txt);
    });
    const memo = (st.redteam.memos[r.id] || '').trim();
    if (memo) L.push('  · 고칠 점: ' + memo.replace(/\n/g, ' / '));
  });
  return L.join('\n');
}

function printStudySheet() {
  const host = $('#print-doc');
  if (!host) return;
  const s = currentSermon();
  const title = s && s.title ? s.title + ' · 설교 연구 노트' : '설교 연구 노트';
  const meta = (s ? (s.scripture || '본문 미정') + '  ·  ' : '') + fmtDate(todayISO()) + '  ·  므두셀라 티칭';
  host.innerHTML = '<div class="print-page">' +
    '<p class="print-eyebrow">설교 연구 · 레드팀</p>' +
    '<h1 class="print-title">' + esc(title) + '</h1>' +
    '<p class="print-meta">' + esc(meta) + '</p>' +
    '<div class="print-body">' + esc(studySheetText()) + '</div>' +
  '</div>';
  const pageEl = host.querySelector('.print-page');
  const name = safeFileName(title) + '.pdf';
  if (isStandaloneApp() || typeof window.print !== 'function') {
    exportPdfFromPage(pageEl, { name: name });
    return;
  }
  document.body.classList.add('is-printing-doc');
  const clear = function () {
    document.body.classList.remove('is-printing-doc');
    window.removeEventListener('afterprint', clear);
  };
  window.addEventListener('afterprint', clear);
  setTimeout(clear, 60000);
  printPageNow(function () { clear(); exportPdfFromPage(pageEl, { name: name }); });
}

function resetStudySteps() {
  if (!window.confirm('12단계 체크를 모두 지우고 새 준비를 시작할까요?')) return;
  studyState().steps = {};
  saveState();
  renderStudy();
  toast('12단계 체크를 지웠습니다');
}
function resetRedteam() {
  if (!window.confirm('레드팀 체크와 메모를 모두 지울까요? 설교 원고는 그대로 둡니다.')) return;
  const rt = studyState().redteam;
  rt.checks = {}; rt.memos = {}; rt.summary = '';
  saveState();
  renderRedteam();
  toast('레드팀 체크를 지웠습니다');
}

/* ---------- 이벤트 ---------- */
function bindEvents() {
  document.addEventListener('click', function (ev) {
    const t = ev.target;
    if (!t || !t.closest) return;

    const tab = t.closest('.tab');
    if (tab) { activateTab(tab.dataset.tab); return; }

    const goto = t.closest('[data-goto]');
    if (goto) { activateTab(goto.dataset.goto); return; }

    const rtab = t.closest('.rtab[data-rtab]');
    if (rtab) { setReportTab(rtab.dataset.rtab); return; }

    const stab = t.closest('.study-tab[data-study-tab]');
    if (stab) { setStudyTab(stab.dataset.studyTab); return; }

    if (t.closest('#btn-study-print') || t.closest('#btn-redteam-print')) { printStudySheet(); return; }
    if (t.closest('#btn-study-reset')) { resetStudySteps(); return; }
    if (t.closest('#btn-redteam-reset')) { resetRedteam(); return; }
    if (t.closest('#btn-redteam-copy')) { copyText(studySheetText(), '점검표를 복사했습니다.'); return; }
    if (t.closest('#btn-rt-prompt')) { copyRedteamPrompt(); return; }
    if (t.closest('#btn-rt-apply')) { applyRedteamFromPaste(); return; }
    if (t.closest('#btn-rt-api')) { runRedteamAI(); return; }
    if (t.closest('#btn-rt-select-prompt')) {
      const out = $('#rt-prompt-out');
      if (out) {
        try { out.focus(); out.select(); out.setSelectionRange(0, out.value.length); } catch (e) { /* 무시 */ }
        setRtAiStatus('프롬프트를 전체 선택했습니다. 길게 눌러 「복사」를 누르세요.', 'ok');
      }
      return;
    }

    const mark = t.closest('mark.hl');
    if (mark) { showComment(mark.dataset.kind, Number(mark.dataset.index)); return; }

    const saveExpr = t.closest('[data-save-expr]');
    if (saveExpr) {
      const s = currentSermon();
      addExpression(saveExpr.dataset.saveExpr, saveExpr.dataset.exprText, s ? s.title : '');
      return;
    }

    const copyPoint = t.closest('[data-copy-point]');
    if (copyPoint) {
      const s = currentSermon();
      if (!s) return;
      const parts = String(copyPoint.dataset.copyPoint).split(':');
      const list = parts[0] === 'good' ? s.analysis.goodPoints : s.analysis.weakPoints;
      const p = list && list[Number(parts[1])];
      const text = p ? (parts[0] === 'good' ? p.quote : (p.rewrite || p.method || p.issue)) : '';
      if (text) copyText(text, '문장을 복사했습니다.');
      return;
    }

    const rw = t.closest('[data-rewrite]');
    if (rw) { doRewrite(rw.dataset.rewrite, false); return; }

    const cr = t.closest('[data-copy-rewrite]');
    if (cr) { doRewrite(cr.dataset.copyRewrite, true); return; }

    const sp = t.closest('[data-save-rewrite-paste]');
    if (sp) {
      const s = currentSermon();
      const ta = $('#rewrite-paste');
      const val = ta ? ta.value.trim() : '';
      if (!s) return;
      if (!val) { toast('붙여넣은 원고가 없습니다.', true); return; }
      if (!rewriteTarget) rewriteTarget = 'healthy';
      saveRewriteResult(s, rewriteTarget, val);
      if (ta) ta.value = '';
      const card = $('#rewrite-paste-card');
      if (card) card.hidden = true;
      return;
    }

    const cp = t.closest('[data-cancel-rewrite-paste]');
    if (cp) {
      const card = $('#rewrite-paste-card');
      if (card) card.hidden = true;
      return;
    }

    const copyBlock = t.closest('[data-copy-block]');
    if (copyBlock) {
      const s = currentSermon();
      if (!s) return;
      const kind = copyBlock.dataset.copyBlock;
      const text = kind === 'healthy' ? s.analysis.rewriteHealthy : (s.analysis.conversions || {})[kind.replace('format:', '')];
      if (text) copyText(text, '원고를 복사했습니다.');
      return;
    }

    const delBlock = t.closest('[data-del-block]');
    if (delBlock) { deleteBlock(delBlock.dataset.delBlock); return; }

    const perf = t.closest('[data-perfect]');
    if (perf) { handlePerfectAction(perf.dataset.perfect); return; }

    const delPerfect = t.closest('[data-del-perfect]');
    if (delPerfect) {
      const s = currentSermon();
      if (!s || !perfectOf(s)) return;
      if (!confirm('100점 보완 원고를 지울까요? 다시 만들 수 있습니다.')) return;
      delete s.analysis.perfect;
      saveState();
      renderPerfect(s);
      toast('100점 보완 원고를 지웠습니다.');
      return;
    }

    const dlBtn = t.closest('[data-dl]');
    if (dlBtn) { downloadManuscript(currentSermon(), dlBtn.dataset.doc, dlBtn.dataset.dl); return; }

    const printDoc = t.closest('[data-print-doc]');
    if (printDoc) { printManuscriptFor(currentSermon(), printDoc.dataset.printDoc, { btn: printDoc }); return; }

    const copyDoc = t.closest('[data-copy-doc]');
    if (copyDoc) {
      const m = manuscriptFor(currentSermon(), copyDoc.dataset.copyDoc);
      if (m) copyText(m.title + '\n' + (m.meta ? m.meta + '\n' : '') + '\n' + m.body, '원고를 복사했습니다.');
      return;
    }

    const open = t.closest('[data-open]');
    if (open) {
      state.currentId = open.dataset.open;
      saveState(true);
      activateTab('report');
      setReportTab('coaching');
      renderReport();
      return;
    }

    const ref = t.closest('[data-ref]');
    if (ref) { toggleReference(ref.dataset.ref); return; }

    const del = t.closest('[data-del]');
    if (del) { deleteSermon(del.dataset.del); return; }

    const exprDel = t.closest('[data-expr-del]');
    if (exprDel) {
      if (!confirm('이 표현을 표현 모음에서 지울까요?')) return;
      state.expressions = state.expressions.filter(function (e) { return e.id !== exprDel.dataset.exprDel; });
      saveState();
      renderExpressions();
      toast('표현을 지웠습니다.');
      return;
    }

    const modeBtn = t.closest('.mode-btn');
    if (modeBtn) { uiMode = modeBtn.dataset.mode; updateModeUI(); return; }

    const seg = t.closest('.seg-btn');
    if (seg) { settingsProvider = seg.dataset.provider; updateProviderUI(); return; }

    if (t.closest('#btn-settings') || t.closest('[data-open-settings]') || t.closest('#btn-open-settings')) {
      openSettings();
      return;
    }

    if (t.closest('[data-close-modal]')) { closeSettings(); return; }
  });

  document.addEventListener('input', function (ev) {
    const t = ev.target;
    if (t && t.id === 'perfect-paste') perfectDraft = t.value;
  });

  document.addEventListener('change', function (ev) {
    const t = ev.target;
    if (!t || t.id !== 'perfect-file') return;
    const f = t.files && t.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = function () {
      const text = String(reader.result || '');
      perfectDraft = text;
      const ta = $('#perfect-paste');
      if (ta) ta.value = text;
      setStatus('#perfect-status', '파일을 불러왔습니다. <strong>[100점 원고 저장]</strong>을 누르세요.', 'ok');
    };
    reader.readAsText(f);
    t.value = '';
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') {
      const modal = $('#modal-settings');
      if (modal && !modal.hidden) closeSettings();
      return;
    }
    const t = ev.target;
    if (t && t.matches && t.matches('mark.hl') && (ev.key === 'Enter' || ev.key === ' ')) {
      ev.preventDefault();
      showComment(t.dataset.kind, Number(t.dataset.index));
    }
  });

  const form = $('#sermon-form');
  if (form) {
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      goAnalyze();
    });
  }

  /* 버튼 자체의 click — submit 이벤트가 오지 않는 환경(iOS 홈 화면 웹앱)도 여기서 처리 */
  const goBtn = $('#btn-go-free');
  if (goBtn) {
    goBtn.addEventListener('click', function (ev) {
      ev.preventDefault();
      goAnalyze();
    });
  }

  const textEl = $('#f-text');
  if (textEl) {
    textEl.addEventListener('input', function () {
      const n = textEl.value.length;
      const el = $('#char-count');
      if (el) el.textContent = n.toLocaleString('ko-KR') + '자';
    });
  }

  /* ----- 설교 파일 업로드 ----- */
  const fileSermon = $('#file-sermon');
  if (fileSermon) {
    fileSermon.addEventListener('change', function () {
      const f = fileSermon.files && fileSermon.files[0];
      fileSermon.value = '';
      if (f) handleSermonFile(f);
    });
  }

  const dropzone = $('#dropzone');
  if (dropzone) {
    dropzone.addEventListener('click', function (ev) {
      if (ev.target === fileSermon) return;
      if (uploadBusy || !fileSermon) return;
      fileSermon.click();
    });
    dropzone.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Spacebar') {
        ev.preventDefault();
        if (!uploadBusy && fileSermon) fileSermon.click();
      }
    });
    ['dragenter', 'dragover'].forEach(function (type) {
      dropzone.addEventListener(type, function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'copy';
        if (!uploadBusy) dropzone.classList.add('is-drag');
      });
    });
    dropzone.addEventListener('dragleave', function (ev) {
      ev.preventDefault();
      if (ev.relatedTarget && dropzone.contains(ev.relatedTarget)) return;
      dropzone.classList.remove('is-drag');
    });
    dropzone.addEventListener('drop', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      dropzone.classList.remove('is-drag');
      const dt = ev.dataTransfer;
      const f = dt && dt.files && dt.files[0];
      if (f) handleSermonFile(f);
    });
  }

  /* 파일을 창 밖에 잘못 떨어뜨렸을 때 페이지가 파일로 이동하지 않도록 막습니다. */
  ['dragover', 'drop'].forEach(function (type) {
    document.addEventListener(type, function (ev) {
      const types = ev.dataTransfer && ev.dataTransfer.types;
      if (!types) return;
      const hasFiles = Array.prototype.indexOf.call(types, 'Files') >= 0;
      if (hasFiles) ev.preventDefault();
    });
  });

  const fmt = $('#f-format');
  if (fmt) fmt.addEventListener('change', updateFormatGuide);

  const role = $('#f-role');
  if (role) {
    role.addEventListener('change', function () {
      const p = $('#f-preacher');
      if (!p) return;
      if (role.value === 'me' && !p.value) p.placeholder = '예) 유효석';
      else p.placeholder = '예) 다른 설교자 이름';
    });
  }

  const btnCopy = $('#btn-copy-prompt');
  if (btnCopy) btnCopy.addEventListener('click', copyAnalysisPrompt);

  const btnSelectPrompt = $('#btn-select-prompt');
  if (btnSelectPrompt) {
    btnSelectPrompt.addEventListener('click', function () {
      const out = $('#prompt-out');
      if (!out) return;
      try { out.focus(); out.select(); out.setSelectionRange(0, out.value.length); } catch (e) { /* 무시 */ }
      setGoStatus('프롬프트를 전체 선택했습니다. 길게 눌러 「복사」를 누르세요.', 'ok');
    });
  }

  const btnImport = $('#btn-import-json');
  if (btnImport) btnImport.addEventListener('click', importFromPaste);

  const fileJson = $('#file-json');
  if (fileJson) {
    fileJson.addEventListener('change', function () {
      const f = fileJson.files && fileJson.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = function () { $('#paste-response').value = String(reader.result || ''); toast('파일을 불러왔습니다. [결과 불러오기 & 저장]을 누르세요.'); };
      reader.readAsText(f);
      fileJson.value = '';
    });
  }

  const btnRun = $('#btn-run-api');
  if (btnRun) btnRun.addEventListener('click', runApiAnalysis);

  /* 레드팀 점검 결과 JSON 파일 — 아이패드에서 ChatGPT 응답을 파일로 저장해 열 때 */
  const rtFile = $('#rt-file-json');
  if (rtFile) {
    rtFile.addEventListener('change', function () {
      const f = rtFile.files && rtFile.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = function () {
        const el = $('#redteam-paste');
        if (el) el.value = String(reader.result || '');
        setRtAiStatus('파일을 불러왔습니다. 「점검 결과 적용」을 누르세요.', 'ok');
        toast('파일을 불러왔습니다.');
      };
      reader.onerror = function () { setRtAiStatus('파일을 읽지 못했습니다.', 'err'); };
      reader.readAsText(f);
      rtFile.value = '';
    });
  }

  const btnClear = $('#btn-clear-form');
  if (btnClear) {
    btnClear.addEventListener('click', function () {
      ['#f-title', '#f-preacher', '#f-scripture', '#f-youtube', '#f-text', '#paste-response'].forEach(function (sel) {
        const el = $(sel); if (el) el.value = '';
      });
      $('#f-date').value = todayISO();
      $('#f-format').value = 'auto';
      updateFormatGuide();
      $('#char-count').textContent = '0자';
      setStatus('#parse-status', '', '');
      setGoStatus('', '');
      const pbox = $('#prompt-preview');
      if (pbox) pbox.hidden = true;
      const pout = $('#prompt-out');
      if (pout) pout.value = '';
      const psel = $('#btn-select-prompt');
      if (psel) psel.hidden = true;
      setUploadStatus('', '');
      toast('입력을 비웠습니다.');
    });
  }

  /* 설교 연구 — 체크·메모는 누르는 즉시 저장한다 */
  document.addEventListener('change', function (ev) {
    const t = ev.target;
    if (!t || !t.dataset) return;
    if (t.dataset.studyCheck) {
      const st = studyState();
      if (t.checked) st.steps[t.dataset.studyCheck] = true;
      else delete st.steps[t.dataset.studyCheck];
      saveState();
      const label = t.closest('.study-step');
      if (label) label.classList.toggle('is-done', !!t.checked);
      const done = studyDoneCount(), total = STUDY_STEPS.length;
      const dEl = $('#study-done'); if (dEl) dEl.textContent = String(done);
      const f = $('#study-bar-fill'); if (f) f.style.width = Math.round(done / total * 100) + '%';
      const next = STUDY_STEPS.filter(function (s) { return !st.steps[s.id]; })[0] || null;
      $$('.study-step').forEach(function (el) {
        const id = el.querySelector('input') ? el.querySelector('input').dataset.studyCheck : '';
        el.classList.toggle('is-next', !!next && next.id === id);
      });
      const nextEl = $('#study-next');
      if (nextEl) nextEl.innerHTML = next ? '다음 단계 · <b>' + esc(next.no + ' ' + next.title) + '</b>' : '열두 단계를 모두 지나왔습니다. 이제 <b>레드팀 4역할</b>로 초안을 다시 읽어 보세요.';
      return;
    }
    if (t.dataset.rtCheck) {
      const rt = studyState().redteam;
      if (t.checked) rt.checks[t.dataset.rtCheck] = true;
      else delete rt.checks[t.dataset.rtCheck];
      saveState();
      const dEl = $('#rt-done'); if (dEl) dEl.textContent = String(rtDoneCount());
      return;
    }
  });

  document.addEventListener('input', function (ev) {
    const t = ev.target;
    if (!t || !t.dataset) return;
    if (t.id === 'redteam-text') {
      studyState().redteam.text = t.value;
      const c = $('#redteam-count');
      if (c) c.textContent = t.value.length.toLocaleString('ko-KR') + '자';
      scheduleStudySave();
      return;
    }
    if (t.dataset.rtMemo) {
      studyState().redteam.memos[t.dataset.rtMemo] = t.value;
      scheduleStudySave();
    }
  });

  const btnPrint = $('#btn-print');
  if (btnPrint) {
    btnPrint.addEventListener('click', function () {
      activateTab('report');
      setReportTab('coaching');
      printReportPage();
    });
  }

  const btnSaveSettings = $('#btn-save-settings');
  if (btnSaveSettings) btnSaveSettings.addEventListener('click', saveSettings);

  const btnTest = $('#btn-test-api');
  if (btnTest) btnTest.addEventListener('click', testApi);

  const btnExport = $('#btn-export');
  if (btnExport) btnExport.addEventListener('click', exportData);

  const importFile = $('#import-file');
  if (importFile) {
    importFile.addEventListener('change', function () {
      const f = importFile.files && importFile.files[0];
      if (f) importDataFromFile(f);
      importFile.value = '';
    });
  }

  const btnSamples = $('#btn-restore-samples');
  if (btnSamples) btnSamples.addEventListener('click', restoreSamples);

  const btnReset = $('#btn-reset-all');
  if (btnReset) btnReset.addEventListener('click', resetAll);

  const search = $('#lib-search');
  if (search) {
    search.addEventListener('input', function () {
      libQuery = search.value.trim();
      renderLibrary();
    });
  }

  const sort = $('#lib-sort');
  if (sort) {
    sort.addEventListener('change', function () {
      libSort = sort.value;
      renderLibrary();
    });
  }

  $$('.chip[data-filter]').forEach(function (chip) {
    chip.addEventListener('click', function () {
      libFilter = chip.dataset.filter;
      $$('.chip[data-filter]').forEach(function (c) { c.classList.toggle('is-active', c === chip); });
      renderLibrary();
    });
  });

  const cmpRef = $('#cmp-reference');
  if (cmpRef) cmpRef.addEventListener('change', function () { compareRefId = cmpRef.value; renderCompare(); });

  const cmpMine = $('#cmp-mine');
  if (cmpMine) cmpMine.addEventListener('change', function () { compareMineId = cmpMine.value; renderCompare(); });

  const exprForm = $('#expr-form');
  if (exprForm) {
    exprForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      const text = $('#expr-text').value.trim();
      const kind = $('#expr-kind').value;
      const note = $('#expr-note').value.trim();
      if (!text) { toast('표현을 입력해 주세요.', true); $('#expr-text').focus(); return; }
      const exists = state.expressions.some(function (e) { return e.kind === kind && e.text === text; });
      if (exists) { toast('이미 담겨 있는 표현입니다.'); return; }
      state.expressions.unshift({ id: uid('ex'), kind: kind, text: text, note: note, source: '직접 추가', createdAt: new Date().toISOString() });
      saveState();
      renderExpressions();
      $('#expr-text').value = '';
      $('#expr-note').value = '';
      toast('표현 모음에 담았습니다.');
    });
  }
}

/* ---------- 시작 ---------- */
function init() {
  const dateEl = $('#f-date');
  if (dateEl && !dateEl.value) dateEl.value = todayISO();
  updateFormatGuide();
  bindEvents();
  renderAll();
  setReportTab('coaching');
  if (state.currentId && getSermon(state.currentId)) {
    // 서재에서 이어 보던 설교는 리포트 탭에서 열린다.
  }
}

init();
