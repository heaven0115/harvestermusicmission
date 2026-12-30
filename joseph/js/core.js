/* =========================================================
   요셉의 창고 · Joseph's Storehouse — core (i18n, data, utils)
   교회 재정 · 행정 · 물품 통합 관리
   ========================================================= */
'use strict';

var LS_REAL = 'joseph_store_v1';
var LS_DEMO = 'joseph_demo_v1';
var LS_PREFS = 'joseph_prefs_v1';
var SS_SESSION = 'joseph_session_v1';
var APP_ID = 'joseph-storehouse';
var APP_VERSION = '1.0 · 2026-12-30';

/* 입장 코드는 평문 없이 SHA-256 다이제스트만 보관합니다. */
var HASH_ROLE_ADMIN = '5335c1c78b99ea77b73cc03f735adc472835dc47c10e553d20f6e7ba338c0da3';
var HASH_ROLE_PASTOR = '0d27e8f5ec37358c91ac9319126c11fb6d9d9661d5a9af5d63647f26835ac634';

var ROLE_TABS = {
  admin: ['dashboard', 'finance', 'admin', 'inventory'],
  pastor: ['dashboard', 'finance', 'admin', 'inventory'],
  finance: ['dashboard', 'finance', 'admin'],
  inventory: ['dashboard', 'admin', 'inventory']
};
var ROLES = ['admin', 'pastor', 'finance', 'inventory'];

var INCOME_CATS = ['tithe', 'sunday', 'thanks', 'mission', 'building', 'other_in'];
var EXPENSE_CATS = ['salary', 'facility', 'ministry', 'missions', 'education', 'event', 'other_out'];
var METHODS = ['Cash', 'Check', 'Zelle', 'Card'];
var POSITIONS = ['pastor', 'elder', 'kwon', 'deacon', 'member', 'other'];
var INV_CATS = ['vehicle', 'audio', 'video', 'instrument', 'office', 'kitchen', 'other'];
var INV_CAT_ICON = { vehicle: '🚐', audio: '🔊', video: '📽️', instrument: '🎹', office: '💻', kitchen: '☕', other: '📦' };
var VTYPES = ['visit', 'call', 'meeting', 'hospital', 'other'];

/* ===================== i18n ===================== */
var I18N = {
  ko: {
    'app.name': '요셉의 창고',
    'app.en': "Joseph's Storehouse",
    'app.tag': '교회 재정 · 행정 · 물품 통합 관리',
    'nav.dashboard': '대시보드', 'nav.finance': '재정', 'nav.admin': '행정', 'nav.inventory': '물품',

    'lock.sub': '교회의 재정·행정·물품을 한곳에서 관리합니다',
    'lock.code': '입장 코드', 'lock.ph': '입장 코드',
    'lock.open': '열기', 'lock.checking': '확인 중…',
    'lock.err': '코드가 맞지 않습니다. 다시 시도해 주세요.',
    'lock.demo': '체험 모드로 둘러보기',
    'lock.demoHint': '가상 샘플 데이터로 모든 기능을 체험합니다',
    'lock.note': '입력·편집한 데이터는 이 브라우저(localStorage)에만 저장됩니다. JSON 백업/복원으로 다른 기기·브라우저로 옮길 수 있습니다.',

    'role.label': '역할', 'role.admin': '전체 관리자', 'role.pastor': '목회자', 'role.finance': '재정부', 'role.inventory': '물품 담당',
    'fs.btn': '글씨 {v}', 'fs.md': '보통', 'fs.lg': '크게', 'fs.xl': '특대',
    'visit.title': '이 앱의 오늘·누적 방문자 수 (한국 시간 기준)',
    'visit.today': '오늘', 'visit.total': '누적',
    'btn.settings': '설정', 'btn.lock': '잠그기',
    'btn.save': '저장', 'btn.cancel': '취소', 'btn.close': '닫기', 'btn.edit': '수정', 'btn.delete': '삭제',
    'btn.print': '🖨 인쇄 · PDF', 'btn.add': '추가', 'btn.open': '열기', 'btn.yes': '예', 'btn.continue': '계속',

    'banner.demo': '체험 모드 — 가상 샘플 데이터로 둘러보는 중입니다.',
    'banner.demoExit': '체험 종료',
    'banner.sample': '지금은 가상 샘플 데이터입니다. 실제 데이터를 입력하기 전에 샘플을 비우고 시작하세요.',
    'banner.sampleClear': '샘플 비우기',
    'banner.savedLocal': '이 브라우저(localStorage)에만 저장됩니다',

    'dash.incomeMonth': '이번 달 수입', 'dash.expenseMonth': '이번 달 지출', 'dash.balanceMonth': '이번 달 잔액',
    'dash.allBalance': '전체 누적 잔액',
    'dash.recent': '최근 거래', 'dash.viewLedger': '장부 열기 →',
    'dash.noTx': '아직 거래가 없습니다. "+ 헌금 입력"으로 첫 거래를 추가해 보세요.',
    'dash.taxUpcoming': '다가오는 세금 마감일', 'dash.viewTax': '전체 세금 일정 →',
    'dash.dueIn': 'D-{n}', 'dash.dueToday': 'D-DAY', 'dash.overdueDays': '{n}일 지남',
    'dash.quick': '빠른 실행',
    'qa.addIncome': '＋ 헌금 입력', 'qa.addItem': '＋ 물품 등록', 'qa.statements': '영문 영수증', 'qa.qr': 'QR 라벨',
    'dash.churchApps': '교회 웹앱 바로가기',
    'dash.extDirectory': '세리토스장로교회 교적부', 'dash.extDirectoryD': '교인 명부 · 심방 기록 · 전도회 분류',
    'dash.extSoon': 'CPC 공동체 · 결석자', 'dash.extSoonD': '공동체(순) 명부 · 결석자 · 문자',
    'dash.extReport': '사역보고서', 'dash.extReportD': '주일 제출용 사역보고서',
    'dash.invSummary': '물품 현황', 'dash.invLoaned': '대여 중 {n}건', 'dash.invOverdue': '연체 {n}건', 'dash.invTotal': '전체 {n}점',
    'dash.taxNone': '예정된 마감일이 없습니다', 'dash.taxAllDone': '모든 일정을 완료로 표시했습니다',

    'fin.tab.ledger': '장부', 'fin.tab.report': '제직회 보고서', 'fin.tab.statements': '영문 영수증',
    'fin.tab.check': '수표 인쇄', 'fin.tab.reconcile': '은행 대조', 'fin.tab.tax': '세금 일정', 'fin.tab.audit': '수정 이력',
    'fin.searchPh': '금액 · 이름 · 메모 · 항목 · 월 검색',
    'fin.all': '전체', 'fin.income': '수입', 'fin.expense': '지출',
    'fin.addTx': '＋ 거래 입력', 'fin.tpl': '⬇ CSV 템플릿', 'fin.import': '⬆ CSV 가져오기',
    'fin.count': '{n}건', 'fin.totalIncome': '수입 합계', 'fin.totalExpense': '지출 합계', 'fin.net': '잔액',
    'fin.noMatch': '조건에 맞는 거래가 없습니다.',
    'fin.reconciled': '대조 완료', 'fin.unreconciled': '미대조', 'fin.auditLink': '수정 이력 {n}건',
    'fin.monthAll': '전체 월', 'fin.catAll': '전체 항목',

    'tx.modalAdd': '거래 입력', 'tx.modalEdit': '거래 수정',
    'tx.type': '구분', 'tx.date': '날짜', 'tx.category': '항목', 'tx.amount': '금액 (USD)',
    'tx.name': '이름 (헌금자 · 수취처)', 'tx.method': '결제수단', 'tx.checkNo': '수표번호', 'tx.memo': '메모',
    'tx.required': '날짜·항목·금액을 올바르게 입력해 주세요.',
    'tx.saved': '저장했습니다.',

    'pm.cash': '현금 (Cash)', 'pm.check': '수표 (Check)', 'pm.zelle': 'Zelle', 'pm.card': '카드 (Card)',
    'cat.tithe': '십일조', 'cat.sunday': '주일헌금', 'cat.thanks': '감사헌금', 'cat.mission': '선교헌금', 'cat.building': '건축헌금', 'cat.other_in': '기타 수입',
    'cat.salary': '사례비', 'cat.facility': '시설관리', 'cat.ministry': '사역비', 'cat.missions': '선교지원', 'cat.education': '교육비', 'cat.event': '행사비', 'cat.other_out': '기타 지출',

    'audit.reasonTitle': '{action} — 수정자와 사유', 'audit.actionEdit': '수정', 'audit.actionDelete': '삭제',
    'audit.modifier': '수정자', 'audit.reason': '사유',
    'audit.modifierPh': '이름 (예: 재정부 담당)', 'audit.reasonPh': '변경·삭제 사유 (필수)',
    'audit.required': '수정자와 사유를 모두 입력해 주세요.',
    'audit.deleted': '삭제했습니다.', 'audit.updated': '수정했습니다.',
    'audit.title': '수정 이력 (Audit Log)',
    'audit.desc': '확정된 거래를 수정·삭제하면 수정자·일시·사유가 기록됩니다.',
    'audit.empty': '아직 수정·삭제 이력이 없습니다.',
    'audit.editedTx': '거래 수정', 'audit.deletedTx': '거래 삭제',

    'rep.title': '제직회 재정 보고서', 'rep.mode': '보고서 구분', 'rep.monthly': '월간', 'rep.annual': '연간',
    'rep.year': '연도', 'rep.month': '월',
    'rep.incomeByCat': '수입 항목별 합계', 'rep.expenseByCat': '지출 항목별 합계',
    'rep.category': '항목', 'rep.count': '건수', 'rep.amount': '금액',
    'rep.totalIncome': '수입 총계', 'rep.totalExpense': '지출 총계', 'rep.closing': '잔액 (수입 − 지출)',
    'rep.monthCol': '월', 'rep.balance': '잔액', 'rep.total': '합계',
    'rep.print': '🖨 보고서 인쇄', 'rep.csv': '⬇ CSV 다운로드',
    'rep.period': '기간', 'rep.generated': '작성일', 'rep.signNote': '이상 제직회에 보고합니다.',
    'rep.noData': '이 기간의 거래가 없습니다.', 'rep.modeAnnual': '연간 현황', 'rep.modeMonthly': '월간 현황',

    'stm.title': '연말 영문 기부금 영수증 (IRS 501(c)(3))',
    'stm.year': '결산 연도', 'stm.churchInfo': '교회 정보 (영수증 머리말 · 화면에서 바로 수정)',
    'stm.churchKo': '교회 이름 (한글)', 'stm.churchEn': '교회 영문명', 'stm.address': '주소', 'stm.ein': 'EIN',
    'stm.signer': '담당자', 'stm.signerTitle': '직함',
    'stm.donors': '헌금자별 연간 합계', 'stm.donor': '헌금자', 'stm.total': '합계',
    'stm.preview': '미리보기', 'stm.previewSel': '미리보기 교인',
    'stm.printAll': '🖨 전체 일괄 인쇄 ({n}명)', 'stm.printOne': '🖨 이 교인 인쇄',
    'stm.noDonors': '이 연도의 헌금 기록이 없습니다.',
    'stm.hint': '교회 정보 입력칸은 바꾸는 즉시 이 브라우저에 저장됩니다.',
    'stm.sampleMark': 'SAMPLE — DEMO DATA',

    'chk.title': '교회 수표 인쇄 미리보기',
    'chk.date': '날짜', 'chk.payee': '수취인 (Pay to the order of)', 'chk.amount': '금액 (숫자)',
    'chk.memo': '메모', 'chk.no': '수표번호', 'chk.sign': '서명자 이름',
    'chk.wordsHint': '숫자를 입력하면 영문 금액이 자동으로 변환됩니다. 예: 1,250.00 → One thousand two hundred fifty and 00/100',
    'chk.print': '🖨 수표 인쇄',
    'chk.payTo': 'PAY TO THE ORDER OF', 'chk.amountBox': 'AMOUNT', 'chk.memoLine': 'MEMO', 'chk.signLine': 'SIGNATURE',
    'chk.wordsPh': '금액을 입력하면 영문 금액이 여기에 표시됩니다.',
    'chk.zero': 'Zero and 00/100',

    'rec.title': '은행 거래 대조 (Reconciliation)',
    'rec.desc': '은행 명세 CSV를 올리거나, 장부 거래를 건별로 "대조 완료"로 표시하세요.',
    'rec.unrec': '미대조 거래', 'rec.cleared': '대조 완료 잔액', 'rec.ledgerBal': '장부 잔액',
    'rec.bankBal': '은행 명세 잔액', 'rec.diff': '차액 (은행 − 대조 완료)',
    'rec.upload': '⬆ 은행 명세 CSV 업로드', 'rec.uploadHint': 'CSV 열: date, description, amount (입금 +, 출금 −) 또는 debit/credit',
    'rec.file': '업로드 파일', 'rec.lines': '{n}줄', 'rec.lineSum': '명세 합계',
    'rec.clearBank': '명세 지우기', 'rec.bankList': '은행 명세 내역',
    'rec.matched': '일치', 'rec.unmatched': '미확인',
    'rec.txList': '장부 거래 — 대조 완료 체크', 'rec.bankBalPh': '은행 잔액 (선택)',
    'rec.noLines': '업로드된 은행 명세가 없습니다.',
    'rec.unmatchedBank': '장부에 없는 은행 거래 {n}건', 'rec.balanced': '일치', 'rec.notBalanced': '차액 있음',

    'tax.title': '미국 연방·캘리포니아 세금 마감일 (2026–2027)',
    'tax.note': 'IRS·캘리포니아 일정 참고용입니다. 주말이면 다음 영업일로 순연되며, 실제 신고·납부는 세무 전문가와 확인하세요. 체크하면 완료로 기록됩니다.',
    'tax.done': '완료',

    'adm.tab.members': '교인 명부', 'adm.tab.attendance': '출석 체크', 'adm.tab.visits': '심방 · 기도제목',
    'adm.extLinks': '기존 교적부 · 공동체 앱',
    'mem.searchPh': '이름 · 영문명 · 가족 · 목장 · 연락처 검색',
    'mem.add': '＋ 교인 등록', 'mem.tpl': '⬇ CSV 템플릿', 'mem.import': '⬆ CSV 가져오기',
    'mem.roster': '🖨 전교인 요람 인쇄', 'mem.viewTable': '표', 'mem.viewCard': '카드(요람)',
    'mem.name': '이름', 'mem.nameEn': '영문명', 'mem.family': '가족', 'mem.position': '직분',
    'mem.community': '목장 · 공동체', 'mem.phone': '연락처', 'mem.birthday': '생년월일',
    'mem.email': '이메일', 'mem.address': '주소', 'mem.memo': '메모',
    'mem.count': '전교인 {n}명', 'mem.empty': '등록된 교인이 없습니다.',
    'mem.rosterTitle': '전교인 요람', 'mem.saved': '저장했습니다.', 'mem.modalAdd': '교인 등록', 'mem.modalEdit': '교인 수정',
    'mem.delConfirm': '이 교인을 명부에서 삭제할까요?',
    'pos.pastor': '목사', 'pos.elder': '장로', 'pos.kwon': '권사', 'pos.deacon': '집사', 'pos.member': '성도', 'pos.other': '기타',

    'att.title': '원탭 출석 체크', 'att.date': '예배 날짜',
    'att.present': '출석', 'att.absent': '결석', 'att.unset': '미체크', 'att.rate': '출석률',
    'att.hint': '이름을 누를 때마다 미체크 → 출석 → 결석 순서로 바뀝니다.',
    'att.all': '모두 출석', 'att.clear': '이 날 초기화', 'att.none': '교인을 먼저 등록해 주세요.',

    'vis.add': '＋ 심방 기록', 'vis.private': '🔒 목회자 전용 비공개',
    'vis.locked': '목회자 전용 비공개 기록입니다. 현재 역할에서는 볼 수 없습니다.',
    'vis.lockedPrayer': '🔒 비공개 기도제목',
    'vis.date': '날짜', 'vis.member': '교인', 'vis.type': '종류', 'vis.content': '심방 내용',
    'vis.prayer': '기도제목', 'vis.isPrivate': '목회자 전용 비공개로 표시',
    'vis.author': '기록자', 'vis.empty': '아직 심방 기록이 없습니다.',
    'vis.privateCount': '비공개 {n}건', 'vis.modalAdd': '심방 기록 추가', 'vis.modalEdit': '심방 기록 수정',
    'vis.delConfirm': '이 심방 기록을 삭제할까요?',
    'vtype.visit': '심방', 'vtype.call': '전화', 'vtype.meeting': '면담', 'vtype.hospital': '병원', 'vtype.other': '기타',

    'inv.tab.items': '물품 목록', 'inv.tab.loans': '대여 · 반납', 'inv.tab.maint': '수리 · 점검', 'inv.tab.labels': 'QR 라벨',
    'inv.searchPh': '이름 · 위치 · 일련번호 · 메모 검색',
    'inv.add': '＋ 물품 등록', 'inv.tpl': '⬇ CSV 템플릿', 'inv.import': '⬆ CSV 가져오기',
    'inv.name': '물품명', 'inv.category': '분류', 'inv.location': '보관 위치', 'inv.serial': '일련번호',
    'inv.purchaseDate': '구입일', 'inv.value': '구입가 (USD)', 'inv.notes': '메모',
    'inv.photo': '사진', 'inv.photoAdd': '📷 사진 선택', 'inv.photoRemove': '사진 삭제',
    'inv.photoHint': '사진은 최대 720px로 줄여 이 브라우저에 저장합니다.',
    'inv.statusAvailable': '보관 중', 'inv.statusLoaned': '대여 중', 'inv.statusOverdue': '대여 중 · 연체',
    'inv.due': '반납 예정', 'inv.borrower': '대여자', 'inv.detail': '상세', 'inv.qr': 'QR', 'inv.status': '상태',
    'inv.qrLabel': 'QR 라벨', 'inv.printLabel': '라벨 인쇄',
    'inv.printAllLabels': '🖨 전체 라벨 인쇄 ({n}장)', 'inv.scan': '스캔하여 물품 상세 확인',
    'inv.loanAdd': '＋ 대여 등록', 'inv.loanDate': '대여일', 'inv.returnDue': '반납 예정일',
    'inv.return': '반납 처리', 'inv.returned': '반납 완료', 'inv.returnedOn': '반납일',
    'inv.noLoans': '대여 기록이 없습니다.', 'inv.maintAdd': '＋ 수리 · 점검 기록',
    'inv.maintContent': '내용', 'inv.maintCost': '비용 (USD)', 'inv.maintVendor': '업체',
    'inv.noMaint': '수리 · 점검 기록이 없습니다.', 'inv.empty': '등록된 물품이 없습니다.',
    'inv.loanModal': '대여 등록', 'inv.itemSelect': '물품', 'inv.overdue': '연체',
    'inv.openLoans': '대여 중 {n}건', 'inv.overdueLoans': '연체 {n}건', 'inv.noOverdue': '연체 없음',
    'inv.borrowerReq': '물품·대여자·대여일을 입력해 주세요.', 'inv.maintReq': '물품과 내용을 입력해 주세요.',
    'inv.modalAdd': '물품 등록', 'inv.modalEdit': '물품 수정', 'inv.delConfirm': '이 물품을 삭제할까요? 대여·수리 기록도 함께 삭제됩니다.',
    'inv.cat.vehicle': '차량', 'inv.cat.audio': '음향', 'inv.cat.video': '영상', 'inv.cat.instrument': '악기',
    'inv.cat.office': '사무', 'inv.cat.kitchen': '주방', 'inv.cat.other': '기타',
    'inv.itemId': '물품 ID', 'inv.qrDeepHint': 'QR을 찍으면 이 주소로 열립니다: ', 'inv.qrPrintHint': '라벨 인쇄 시 QR이 선명하게 출력됩니다.',
    'inv.delLoanConfirm': '이 대여 기록을 삭제할까요?', 'inv.delMaintConfirm': '이 수리·점검 기록을 삭제할까요?',

    'csv.tpl': 'CSV 템플릿 다운로드', 'csv.import': 'CSV 가져오기',
    'csv.resultTitle': 'CSV 가져오기 결과', 'csv.added': '{n}건 추가', 'csv.errors': '오류 {n}건',
    'csv.noErrors': '오류 없음', 'csv.errList': '오류 내역', 'csv.row': '{n}행',
    'csv.merged': '기존 데이터를 보존하고 새 항목만 추가했습니다.',
    'csv.empty': '파일이 비어 있거나 읽을 수 없습니다.', 'csv.noHeader': '헤더(첫 줄)를 읽을 수 없습니다.',
    'csv.finCols': '날짜, 구분(수입/지출), 항목, 금액, 이름, 결제수단(Cash/Check/Zelle/Card), 수표번호, 메모',
    'csv.memCols': '이름, 영문명, 가족, 직분, 목장, 연락처, 생년월일, 이메일, 주소, 메모',
    'csv.invCols': '물품명, 분류, 보관 위치, 일련번호, 구입일, 금액, 메모',
    'csv.tplHint': '템플릿을 내려받아 채운 뒤 "CSV 가져오기"로 올려 주세요. 기존 데이터는 보존되고 새 행만 추가됩니다.',

    'set.title': '설정', 'set.storageTitle': '저장 방식 안내',
    'set.storageBody': '입력·편집한 데이터는 이 브라우저의 localStorage에만 저장됩니다. 다른 기기·다른 사람과 실시간으로 공유되지 않으므로, 기기를 바꿀 때는 아래 JSON 백업을 내려받아 복원하세요. (기기 간 공유는 추후 서버(Supabase) 연동으로 확장할 수 있습니다.)',
    'set.churchTitle': '교회 정보 (보고서 · 영수증)', 'set.churchKo': '교회 이름 (한글)', 'set.churchEn': '교회 영문명',
    'set.address': '주소', 'set.ein': 'EIN', 'set.signer': '담당자 이름', 'set.signerTitle': '담당자 직함',
    'set.dataTitle': '데이터 관리', 'set.backup': '⬇ JSON 백업 다운로드', 'set.restore': '⬆ JSON 복원',
    'set.restoreHint': '복원하면 현재 데이터가 백업 파일 내용으로 바뀝니다.',
    'set.sampleClear': '샘플 데이터 비우기', 'set.sampleLoad': '샘플 데이터 불러오기', 'set.wipe': '모든 데이터 지우기',
    'set.restored': '복원했습니다.', 'set.badFile': '올바른 백업 파일이 아닙니다.',
    'set.confirmWipe': '모든 데이터를 지웁니다. 계속할까요?', 'set.confirmRestore': '현재 데이터를 백업 파일로 바꿉니다. 계속할까요?',
    'set.confirmSample': '지금 데이터가 가상 샘플 데이터로 바뀝니다. 계속할까요?',
    'set.size': '현재 저장 크기', 'set.mode': '현재 모드', 'set.modeDemo': '체험 모드 (가상 샘플)', 'set.modeReal': '정식 입장',
    'set.role': '현재 역할', 'set.version': '버전', 'set.saved': '설정을 저장했습니다.',
    'set.tplTitle': 'CSV 템플릿 · 가져오기', 'set.sampleCleared': '샘플 데이터를 비웠습니다. 실제 데이터를 입력해 주세요.',
    'set.wiped': '모든 데이터를 지웠습니다.', 'set.sampleLoaded': '샘플 데이터를 불러왔습니다.',
    'set.backupDone': '백업 파일을 내려받았습니다.',

    'toast.storageFull': '저장 공간이 부족합니다. 사진 수를 줄여 주세요.',
    'toast.photoFail': '사진을 처리하지 못했습니다.',
    'toast.noItem': '해당 물품을 찾을 수 없습니다: {id}',
    'toast.roleDenied': '현재 역할에서는 이 메뉴를 볼 수 없습니다.',
    'toast.imported': '{n}건을 추가했습니다.',
    'toast.importedErr': '{n}건 추가 · 오류 {m}건',
    'confirm.no': '취소'
  },
  en: {
    'app.name': "Joseph's Storehouse",
    'app.en': "JOSEPH'S STOREHOUSE",
    'app.tag': 'Church Finance · Admin · Inventory',
    'nav.dashboard': 'Dashboard', 'nav.finance': 'Finance', 'nav.admin': 'Admin', 'nav.inventory': 'Inventory',

    'lock.sub': 'Manage church finance, administration, and inventory in one place',
    'lock.code': 'Access code', 'lock.ph': 'Enter access code',
    'lock.open': 'Unlock', 'lock.checking': 'Checking…',
    'lock.err': 'Incorrect code. Please try again.',
    'lock.demo': 'Explore in demo mode',
    'lock.demoHint': 'Try every feature with virtual sample data',
    'lock.note': 'Data you enter is stored only in this browser (localStorage). Use JSON backup/restore to move it to another device or browser.',

    'role.label': 'Role', 'role.admin': 'Full Admin', 'role.pastor': 'Pastor', 'role.finance': 'Finance', 'role.inventory': 'Inventory',
    'fs.btn': 'Text {v}', 'fs.md': 'Normal', 'fs.lg': 'Large', 'fs.xl': 'XL',
    'visit.title': 'Today · total visits for this app (KST)',
    'visit.today': 'Today', 'visit.total': 'Total',
    'btn.settings': 'Settings', 'btn.lock': 'Lock',
    'btn.save': 'Save', 'btn.cancel': 'Cancel', 'btn.close': 'Close', 'btn.edit': 'Edit', 'btn.delete': 'Delete',
    'btn.print': '🖨 Print · PDF', 'btn.add': 'Add', 'btn.open': 'Open', 'btn.yes': 'Yes', 'btn.continue': 'Continue',

    'banner.demo': 'Demo mode — exploring with virtual sample data.',
    'banner.demoExit': 'Exit demo',
    'banner.sample': 'This is virtual sample data. Clear the sample before entering real data.',
    'banner.sampleClear': 'Clear sample',
    'banner.savedLocal': 'Saved only in this browser (localStorage)',

    'dash.incomeMonth': 'Income this month', 'dash.expenseMonth': 'Expenses this month', 'dash.balanceMonth': 'Net this month',
    'dash.allBalance': 'All-time balance',
    'dash.recent': 'Recent transactions', 'dash.viewLedger': 'Open ledger →',
    'dash.noTx': 'No transactions yet. Add your first entry with "+ New offering".',
    'dash.taxUpcoming': 'Upcoming tax deadlines', 'dash.viewTax': 'Full tax calendar →',
    'dash.dueIn': 'D-{n}', 'dash.dueToday': 'D-DAY', 'dash.overdueDays': '{n}d overdue',
    'dash.quick': 'Quick actions',
    'qa.addIncome': '+ New offering', 'qa.addItem': '+ Add item', 'qa.statements': 'Statements', 'qa.qr': 'QR labels',
    'dash.churchApps': 'Church web apps',
    'dash.extDirectory': 'Cerritos Church Directory', 'dash.extDirectoryD': 'Members · visitations · fellowships',
    'dash.extSoon': 'CPC Communities · Absentees', 'dash.extSoonD': 'Community rosters · absentees · SMS',
    'dash.extReport': 'Ministry Report', 'dash.extReportD': 'Weekly ministry report',
    'dash.invSummary': 'Inventory status', 'dash.invLoaned': '{n} on loan', 'dash.invOverdue': '{n} overdue', 'dash.invTotal': '{n} items total',
    'dash.taxNone': 'No upcoming deadlines', 'dash.taxAllDone': 'All deadlines are marked done',

    'fin.tab.ledger': 'Ledger', 'fin.tab.report': 'Board Report', 'fin.tab.statements': 'Statements',
    'fin.tab.check': 'Check Print', 'fin.tab.reconcile': 'Reconciliation', 'fin.tab.tax': 'Tax Calendar', 'fin.tab.audit': 'Audit Log',
    'fin.searchPh': 'Search amount, name, memo, category, month',
    'fin.all': 'All', 'fin.income': 'Income', 'fin.expense': 'Expense',
    'fin.addTx': '+ New transaction', 'fin.tpl': '⬇ CSV template', 'fin.import': '⬆ Import CSV',
    'fin.count': '{n}', 'fin.totalIncome': 'Total income', 'fin.totalExpense': 'Total expenses', 'fin.net': 'Net',
    'fin.noMatch': 'No matching transactions.',
    'fin.reconciled': 'Reconciled', 'fin.unreconciled': 'Unreconciled', 'fin.auditLink': 'Audit log ({n})',
    'fin.monthAll': 'All months', 'fin.catAll': 'All categories',

    'tx.modalAdd': 'New transaction', 'tx.modalEdit': 'Edit transaction',
    'tx.type': 'Type', 'tx.date': 'Date', 'tx.category': 'Category', 'tx.amount': 'Amount (USD)',
    'tx.name': 'Name (donor / payee)', 'tx.method': 'Payment method', 'tx.checkNo': 'Check no.', 'tx.memo': 'Memo',
    'tx.required': 'Please enter a valid date, category, and amount.',
    'tx.saved': 'Saved.',

    'pm.cash': 'Cash', 'pm.check': 'Check', 'pm.zelle': 'Zelle', 'pm.card': 'Card',
    'cat.tithe': 'Tithe', 'cat.sunday': 'Sunday Offering', 'cat.thanks': 'Thanksgiving Offering', 'cat.mission': 'Missions Offering', 'cat.building': 'Building Fund', 'cat.other_in': 'Other Income',
    'cat.salary': 'Stipends', 'cat.facility': 'Facilities', 'cat.ministry': 'Ministry', 'cat.missions': 'Mission Support', 'cat.education': 'Education', 'cat.event': 'Events', 'cat.other_out': 'Other Expense',

    'audit.reasonTitle': '{action} — modifier & reason', 'audit.actionEdit': 'Edit', 'audit.actionDelete': 'Delete',
    'audit.modifier': 'Modified by', 'audit.reason': 'Reason',
    'audit.modifierPh': 'Name (e.g., Finance team)', 'audit.reasonPh': 'Reason for change (required)',
    'audit.required': 'Enter both modifier and reason.',
    'audit.deleted': 'Deleted.', 'audit.updated': 'Updated.',
    'audit.title': 'Audit Log',
    'audit.desc': 'Editing or deleting a transaction records who, when, and why.',
    'audit.empty': 'No edit/delete history yet.',
    'audit.editedTx': 'Transaction edited', 'audit.deletedTx': 'Transaction deleted',

    'rep.title': 'Finance Report for Church Board', 'rep.mode': 'Report type', 'rep.monthly': 'Monthly', 'rep.annual': 'Annual',
    'rep.year': 'Year', 'rep.month': 'Month',
    'rep.incomeByCat': 'Income by Category', 'rep.expenseByCat': 'Expenses by Category',
    'rep.category': 'Category', 'rep.count': 'Count', 'rep.amount': 'Amount',
    'rep.totalIncome': 'Total Income', 'rep.totalExpense': 'Total Expenses', 'rep.closing': 'Net (Income − Expenses)',
    'rep.monthCol': 'Month', 'rep.balance': 'Balance', 'rep.total': 'Total',
    'rep.print': '🖨 Print report', 'rep.csv': '⬇ Download CSV',
    'rep.period': 'Period', 'rep.generated': 'Generated', 'rep.signNote': 'Respectfully submitted to the Church Board.',
    'rep.noData': 'No transactions in this period.', 'rep.modeAnnual': 'Annual summary', 'rep.modeMonthly': 'Monthly summary',

    'stm.title': 'Year-End Contribution Statements (IRS 501(c)(3))',
    'stm.year': 'Tax year', 'stm.churchInfo': 'Church information (statement header — editable here)',
    'stm.churchKo': 'Church name (Korean)', 'stm.churchEn': 'Church name (English)', 'stm.address': 'Address', 'stm.ein': 'EIN',
    'stm.signer': 'Signer', 'stm.signerTitle': 'Title',
    'stm.donors': 'Annual total by donor', 'stm.donor': 'Contributor', 'stm.total': 'Total',
    'stm.preview': 'Preview', 'stm.previewSel': 'Preview donor',
    'stm.printAll': '🖨 Print all ({n})', 'stm.printOne': '🖨 Print this statement',
    'stm.noDonors': 'No contribution records for this year.',
    'stm.hint': 'Changes to church information are saved to this browser immediately.',
    'stm.sampleMark': 'SAMPLE — DEMO DATA',

    'chk.title': 'Church Check Print Preview',
    'chk.date': 'Date', 'chk.payee': 'Pay to the order of', 'chk.amount': 'Amount (numeric)',
    'chk.memo': 'Memo', 'chk.no': 'Check no.', 'chk.sign': 'Signer name',
    'chk.wordsHint': 'Enter a number to convert it to English words. e.g. 1,250.00 → One thousand two hundred fifty and 00/100',
    'chk.print': '🖨 Print check',
    'chk.payTo': 'PAY TO THE ORDER OF', 'chk.amountBox': 'AMOUNT', 'chk.memoLine': 'MEMO', 'chk.signLine': 'SIGNATURE',
    'chk.wordsPh': 'Enter an amount to see it in English words.',
    'chk.zero': 'Zero and 00/100',

    'rec.title': 'Bank Reconciliation',
    'rec.desc': 'Upload a bank CSV or mark ledger transactions as "reconciled" one by one.',
    'rec.unrec': 'Unreconciled', 'rec.cleared': 'Cleared balance', 'rec.ledgerBal': 'Ledger balance',
    'rec.bankBal': 'Statement balance', 'rec.diff': 'Difference (bank − cleared)',
    'rec.upload': '⬆ Upload bank CSV', 'rec.uploadHint': 'CSV columns: date, description, amount (+ deposit, − withdrawal) or debit/credit',
    'rec.file': 'Uploaded file', 'rec.lines': '{n} lines', 'rec.lineSum': 'Statement lines total',
    'rec.clearBank': 'Clear statement', 'rec.bankList': 'Bank statement lines',
    'rec.matched': 'Matched', 'rec.unmatched': 'Unmatched',
    'rec.txList': 'Ledger transactions — reconciliation check', 'rec.bankBalPh': 'Bank balance (optional)',
    'rec.noLines': 'No bank statement uploaded.',
    'rec.unmatchedBank': '{n} bank lines not found in ledger', 'rec.balanced': 'Balanced', 'rec.notBalanced': 'Out of balance',

    'tax.title': 'US Federal & California Tax Deadlines (2026–2027)',
    'tax.note': 'For reference only. Weekend deadlines roll to the next business day; confirm with a tax professional. Check to mark complete.',
    'tax.done': 'Done',

    'adm.tab.members': 'Members', 'adm.tab.attendance': 'Attendance', 'adm.tab.visits': 'Visits & Prayer',
    'adm.extLinks': 'Existing directory & community apps',
    'mem.searchPh': 'Search name, family, community, phone',
    'mem.add': '+ Add member', 'mem.tpl': '⬇ CSV template', 'mem.import': '⬆ Import CSV',
    'mem.roster': '🖨 Print directory', 'mem.viewTable': 'Table', 'mem.viewCard': 'Cards',
    'mem.name': 'Name', 'mem.nameEn': 'English name', 'mem.family': 'Family', 'mem.position': 'Position',
    'mem.community': 'Community', 'mem.phone': 'Phone', 'mem.birthday': 'Birthday',
    'mem.email': 'Email', 'mem.address': 'Address', 'mem.memo': 'Notes',
    'mem.count': '{n} members', 'mem.empty': 'No members yet.',
    'mem.rosterTitle': 'Church Directory', 'mem.saved': 'Saved.', 'mem.modalAdd': 'Add member', 'mem.modalEdit': 'Edit member',
    'mem.delConfirm': 'Remove this member from the directory?',
    'pos.pastor': 'Pastor', 'pos.elder': 'Elder', 'pos.kwon': 'Deaconess', 'pos.deacon': 'Deacon', 'pos.member': 'Member', 'pos.other': 'Other',

    'att.title': 'One-Tap Attendance', 'att.date': 'Service date',
    'att.present': 'Present', 'att.absent': 'Absent', 'att.unset': 'Not checked', 'att.rate': 'Attendance rate',
    'att.hint': 'Tap a name to cycle Not checked → Present → Absent.',
    'att.all': 'All present', 'att.clear': 'Clear this date', 'att.none': 'Add members first.',

    'vis.add': '+ New visit record', 'vis.private': '🔒 Pastor-only private',
    'vis.locked': 'Private record — not visible in your current role.',
    'vis.lockedPrayer': '🔒 Private prayer request',
    'vis.date': 'Date', 'vis.member': 'Member', 'vis.type': 'Type', 'vis.content': 'Summary',
    'vis.prayer': 'Prayer request', 'vis.isPrivate': 'Mark as pastor-only private',
    'vis.author': 'Recorded by', 'vis.empty': 'No visit records yet.',
    'vis.privateCount': '{n} private', 'vis.modalAdd': 'Add visit record', 'vis.modalEdit': 'Edit visit record',
    'vis.delConfirm': 'Delete this visit record?',
    'vtype.visit': 'Visit', 'vtype.call': 'Phone call', 'vtype.meeting': 'Meeting', 'vtype.hospital': 'Hospital', 'vtype.other': 'Other',

    'inv.tab.items': 'Items', 'inv.tab.loans': 'Loans', 'inv.tab.maint': 'Maintenance', 'inv.tab.labels': 'QR Labels',
    'inv.searchPh': 'Search name, location, serial, notes',
    'inv.add': '+ Add item', 'inv.tpl': '⬇ CSV template', 'inv.import': '⬆ Import CSV',
    'inv.name': 'Item name', 'inv.category': 'Category', 'inv.location': 'Location', 'inv.serial': 'Serial no.',
    'inv.purchaseDate': 'Purchase date', 'inv.value': 'Value (USD)', 'inv.notes': 'Notes',
    'inv.photo': 'Photo', 'inv.photoAdd': '📷 Choose photo', 'inv.photoRemove': 'Remove photo',
    'inv.photoHint': 'Photos are resized (max 720px) and stored in this browser.',
    'inv.statusAvailable': 'Available', 'inv.statusLoaned': 'On loan', 'inv.statusOverdue': 'On loan · Overdue',
    'inv.due': 'Due', 'inv.borrower': 'Borrower', 'inv.detail': 'Details', 'inv.qr': 'QR', 'inv.status': 'Status',
    'inv.qrLabel': 'QR label', 'inv.printLabel': 'Print label',
    'inv.printAllLabels': '🖨 Print all labels ({n})', 'inv.scan': 'Scan to view item details',
    'inv.loanAdd': '+ New loan', 'inv.loanDate': 'Loan date', 'inv.returnDue': 'Due date',
    'inv.return': 'Mark returned', 'inv.returned': 'Returned', 'inv.returnedOn': 'Returned on',
    'inv.noLoans': 'No loan records.', 'inv.maintAdd': '+ Maintenance record',
    'inv.maintContent': 'Description', 'inv.maintCost': 'Cost (USD)', 'inv.maintVendor': 'Vendor',
    'inv.noMaint': 'No maintenance records.', 'inv.empty': 'No items yet.',
    'inv.loanModal': 'New loan', 'inv.itemSelect': 'Item', 'inv.overdue': 'Overdue',
    'inv.openLoans': '{n} on loan', 'inv.overdueLoans': '{n} overdue', 'inv.noOverdue': 'No overdue',
    'inv.borrowerReq': 'Please enter item, borrower, and loan date.', 'inv.maintReq': 'Please select an item and enter a description.',
    'inv.modalAdd': 'Add item', 'inv.modalEdit': 'Edit item', 'inv.delConfirm': 'Delete this item? Its loan and maintenance records will also be removed.',
    'inv.cat.vehicle': 'Vehicle', 'inv.cat.audio': 'Audio', 'inv.cat.video': 'Video', 'inv.cat.instrument': 'Instrument',
    'inv.cat.office': 'Office', 'inv.cat.kitchen': 'Kitchen', 'inv.cat.other': 'Other',
    'inv.itemId': 'Item ID', 'inv.qrDeepHint': 'Scanning this QR opens: ', 'inv.qrPrintHint': 'QR prints crisp because it is vector SVG.',
    'inv.delLoanConfirm': 'Delete this loan record?', 'inv.delMaintConfirm': 'Delete this maintenance record?',

    'csv.tpl': 'Download CSV template', 'csv.import': 'Import CSV',
    'csv.resultTitle': 'CSV import result', 'csv.added': '{n} added', 'csv.errors': '{n} errors',
    'csv.noErrors': 'No errors', 'csv.errList': 'Errors', 'csv.row': 'Row {n}',
    'csv.merged': 'Existing data was preserved; only new rows were added.',
    'csv.empty': 'The file is empty or unreadable.', 'csv.noHeader': 'Could not read the header row.',
    'csv.finCols': 'date, type (income/expense), category, amount, name, method (Cash/Check/Zelle/Card), checkNo, memo',
    'csv.memCols': 'name, nameEn, family, position, community, phone, birthday, email, address, memo',
    'csv.invCols': 'name, category, location, serial, purchaseDate, value, notes',
    'csv.tplHint': 'Download the template, fill it in, then use "Import CSV". Existing data is kept and only new rows are added.',

    'set.title': 'Settings', 'set.storageTitle': 'Where data is stored',
    'set.storageBody': "All data is stored only in this browser's localStorage and is not shared across devices in real time. Use JSON backup/restore to move devices. (Server sync via Supabase can be added later.)",
    'set.churchTitle': 'Church information (reports & statements)', 'set.churchKo': 'Church name (Korean)', 'set.churchEn': 'Church name (English)',
    'set.address': 'Address', 'set.ein': 'EIN', 'set.signer': 'Signer name', 'set.signerTitle': 'Signer title',
    'set.dataTitle': 'Data management', 'set.backup': '⬇ Download JSON backup', 'set.restore': '⬆ Restore JSON',
    'set.restoreHint': 'Restoring replaces current data with the backup file.',
    'set.sampleClear': 'Clear sample data', 'set.sampleLoad': 'Load sample data', 'set.wipe': 'Erase all data',
    'set.restored': 'Restored.', 'set.badFile': 'Not a valid backup file.',
    'set.confirmWipe': 'This erases all data. Continue?', 'set.confirmRestore': 'This replaces current data with the backup. Continue?',
    'set.confirmSample': 'Current data will be replaced with virtual sample data. Continue?',
    'set.size': 'Storage used', 'set.mode': 'Mode', 'set.modeDemo': 'Demo mode (virtual sample)', 'set.modeReal': 'Regular access',
    'set.role': 'Current role', 'set.version': 'Version', 'set.saved': 'Settings saved.',
    'set.tplTitle': 'CSV templates & import', 'set.sampleCleared': 'Sample data cleared. You can now enter real data.',
    'set.wiped': 'All data erased.', 'set.sampleLoaded': 'Sample data loaded.',
    'set.backupDone': 'Backup file downloaded.',

    'toast.storageFull': 'Storage is full. Try fewer photos.',
    'toast.photoFail': 'Could not process the photo.',
    'toast.noItem': 'Item not found: {id}',
    'toast.roleDenied': 'Your current role cannot access that menu.',
    'toast.imported': '{n} rows added.',
    'toast.importedErr': '{n} added · {m} errors',
    'confirm.no': 'Cancel'
  }
};

/* ===================== 세금 마감일 ===================== */
function dl(id, date, koT, enT, koD, enD) {
  return { id: id, date: date, t: { ko: koT, en: enT }, d: { ko: koD, en: enD } };
}
var DEADLINES = [
  dl('est-2026-q4', '2026-01-15', '4분기 예상 세금 납부 (Form 990-W)', 'Q4 Estimated Tax (Form 990-W)', '2025년 4분기 연방 예상세금 납부', 'Q4 2025 federal estimated tax'),
  dl('w2-2026', '2026-02-02', 'W-2 · 1099-NEC 발급 및 제출', 'W-2 · 1099-NEC to recipients & SSA/IRS', '수령자 발급·SSA/IRS 제출 (1/31 주말 → 2/2 순연)', 'Recipient copies & SSA/IRS filing (Jan 31 → Feb 2)'),
  dl('f941-2026-q4', '2026-02-02', 'Form 941 — 4분기 근로세 신고', 'Form 941 — Q4 payroll tax', '2025년 4분기 연방 원천세 신고 (1/31 → 2/2)', 'Q4 2025 federal payroll tax return (Jan 31 → Feb 2)'),
  dl('cade9-2026-q4', '2026-02-02', '캘리포니아 DE 9 / DE 9C — 4분기', 'California DE 9 / DE 9C — Q4', 'EDD 4분기 임금·원천세 신고 (1/31 → 2/2)', 'EDD Q4 wage & withholding report (Jan 31 → Feb 2)'),
  dl('est-2026-q1', '2026-04-15', '1분기 예상 세금 납부 (Form 990-W)', 'Q1 Estimated Tax (Form 990-W)', '2026년 1분기 연방 예상세금 납부', 'Q1 2026 federal estimated tax'),
  dl('f941-2026-q1', '2026-04-30', 'Form 941 — 1분기 근로세 신고', 'Form 941 — Q1 payroll tax', '2026년 1분기 연방 원천세 신고', 'Q1 2026 federal payroll tax return'),
  dl('cade9-2026-q1', '2026-04-30', '캘리포니아 DE 9 / DE 9C — 1분기', 'California DE 9 / DE 9C — Q1', 'EDD 1분기 임금·원천세 신고', 'EDD Q1 wage & withholding report'),
  dl('f990-2026', '2026-05-15', 'Form 990 / 990-EZ · CA Form 199', 'Form 990 / 990-EZ · CA Form 199', '2025 회계연도 연방 면세단체 연차보고서·캘리포니아 보고', 'FY 2025 federal exempt-org return & California report'),
  dl('est-2026-q2', '2026-06-15', '2분기 예상 세금 납부 (Form 990-W)', 'Q2 Estimated Tax (Form 990-W)', '2026년 2분기 연방 예상세금 납부', 'Q2 2026 federal estimated tax'),
  dl('f941-2026-q2', '2026-07-31', 'Form 941 — 2분기 근로세 신고', 'Form 941 — Q2 payroll tax', '2026년 2분기 연방 원천세 신고', 'Q2 2026 federal payroll tax return'),
  dl('cade9-2026-q2', '2026-07-31', '캘리포니아 DE 9 / DE 9C — 2분기', 'California DE 9 / DE 9C — Q2', 'EDD 2분기 임금·원천세 신고', 'EDD Q2 wage & withholding report'),
  dl('est-2026-q3', '2026-09-15', '3분기 예상 세금 납부 (Form 990-W)', 'Q3 Estimated Tax (Form 990-W)', '2026년 3분기 연방 예상세금 납부', 'Q3 2026 federal estimated tax'),
  dl('f941-2026-q3', '2026-10-30', 'Form 941 — 3분기 근로세 신고', 'Form 941 — Q3 payroll tax', '2026년 3분기 연방 원천세 신고 (10/31 주말 → 10/30)', 'Q3 2026 federal payroll tax return (Oct 31 → Oct 30)'),
  dl('cade9-2026-q3', '2026-10-30', '캘리포니아 DE 9 / DE 9C — 3분기', 'California DE 9 / DE 9C — Q3', 'EDD 3분기 임금·원천세 신고 (10/31 → 10/30)', 'EDD Q3 wage & withholding report (Oct 31 → Oct 30)'),
  dl('f990ext-2026', '2026-11-16', 'Form 990 연장 마감 · 990-N e-Postcard', 'Extended Form 990 · 990-N e-Postcard', '2025 회계연도 연장 신고 마감 (11/15 일요일 → 11/16)', 'FY 2025 extended return deadline (Nov 15 Sun → Nov 16)'),
  dl('est-2027-q4', '2027-01-15', '4분기 예상 세금 납부 (Form 990-W)', 'Q4 Estimated Tax (Form 990-W)', '2026년 4분기 연방 예상세금 납부', 'Q4 2026 federal estimated tax'),
  dl('w2-2027', '2027-02-01', 'W-2 · 1099-NEC 발급 및 제출', 'W-2 · 1099-NEC to recipients & SSA/IRS', '수령자 발급·SSA/IRS 제출 (1/31 일요일 → 2/1)', 'Recipient copies & SSA/IRS filing (Jan 31 Sun → Feb 1)'),
  dl('f941-2027-q4', '2027-02-01', 'Form 941 — 4분기 근로세 신고', 'Form 941 — Q4 payroll tax', '2026년 4분기 연방 원천세 신고 (1/31 → 2/1)', 'Q4 2026 federal payroll tax return (Jan 31 → Feb 1)'),
  dl('cade9-2027-q4', '2027-02-01', '캘리포니아 DE 9 / DE 9C — 4분기', 'California DE 9 / DE 9C — Q4', 'EDD 4분기 임금·원천세 신고 (1/31 → 2/1)', 'EDD Q4 wage & withholding report (Jan 31 → Feb 1)'),
  dl('est-2027-q1', '2027-04-15', '1분기 예상 세금 납부 (Form 990-W)', 'Q1 Estimated Tax (Form 990-W)', '2027년 1분기 연방 예상세금 납부', 'Q1 2027 federal estimated tax'),
  dl('f941-2027-q1', '2027-04-30', 'Form 941 — 1분기 근로세 신고', 'Form 941 — Q1 payroll tax', '2027년 1분기 연방 원천세 신고', 'Q1 2027 federal payroll tax return'),
  dl('cade9-2027-q1', '2027-04-30', '캘리포니아 DE 9 / DE 9C — 1분기', 'California DE 9 / DE 9C — Q1', 'EDD 1분기 임금·원천세 신고', 'EDD Q1 wage & withholding report'),
  dl('f990-2027', '2027-05-17', 'Form 990 / 990-EZ · CA Form 199', 'Form 990 / 990-EZ · CA Form 199', '2026 회계연도 연방 면세단체 연차보고서·캘리포니아 보고 (5/15 토요일 → 5/17)', 'FY 2026 federal exempt-org return & California report (May 15 Sat → May 17)'),
  dl('est-2027-q2', '2027-06-15', '2분기 예상 세금 납부 (Form 990-W)', 'Q2 Estimated Tax (Form 990-W)', '2027년 2분기 연방 예상세금 납부', 'Q2 2027 federal estimated tax'),
  dl('f941-2027-q2', '2027-07-30', 'Form 941 — 2분기 근로세 신고', 'Form 941 — Q2 payroll tax', '2027년 2분기 연방 원천세 신고 (7/31 토요일 → 7/30)', 'Q2 2027 federal payroll tax return (Jul 31 Sat → Jul 30)'),
  dl('cade9-2027-q2', '2027-07-30', '캘리포니아 DE 9 / DE 9C — 2분기', 'California DE 9 / DE 9C — Q2', 'EDD 2분기 임금·원천세 신고 (7/31 → 7/30)', 'EDD Q2 wage & withholding report (Jul 31 → Jul 30)'),
  dl('est-2027-q3', '2027-09-15', '3분기 예상 세금 납부 (Form 990-W)', 'Q3 Estimated Tax (Form 990-W)', '2027년 3분기 연방 예상세금 납부', 'Q3 2027 federal estimated tax'),
  dl('f941-2027-q3', '2027-11-01', 'Form 941 — 3분기 근로세 신고', 'Form 941 — Q3 payroll tax', '2027년 3분기 연방 원천세 신고 (10/31 일요일 → 11/1)', 'Q3 2027 federal payroll tax return (Oct 31 Sun → Nov 1)'),
  dl('cade9-2027-q3', '2027-11-01', '캘리포니아 DE 9 / DE 9C — 3분기', 'California DE 9 / DE 9C — Q3', 'EDD 3분기 임금·원천세 신고 (10/31 → 11/1)', 'EDD Q3 wage & withholding report (Oct 31 → Nov 1)'),
  dl('f990ext-2027', '2027-11-15', 'Form 990 연장 마감 · 990-N e-Postcard', 'Extended Form 990 · 990-N e-Postcard', '2026 회계연도 연장 신고 마감', 'FY 2026 extended return deadline')
];

/* ===================== 상태 & UI ===================== */
var prefs = { lang: 'ko', fs: 'md' };
try {
  var _p = JSON.parse(localStorage.getItem(LS_PREFS) || '{}');
  if (_p && (_p.lang === 'ko' || _p.lang === 'en')) prefs.lang = _p.lang;
  if (_p && (_p.fs === 'md' || _p.fs === 'lg' || _p.fs === 'xl')) prefs.fs = _p.fs;
} catch (e) { /* ignore */ }

function recentSunday() {
  var d = new Date();
  var day = d.getDay(); /* 0 Sun */
  d.setDate(d.getDate() - day);
  return dateToStr(d);
}
function currentYear() { return new Date().getFullYear(); }
function currentMonth() { var d = new Date(); return currentYear() + '-' + pad2(d.getMonth() + 1); }

var ui = {
  lang: prefs.lang, fs: prefs.fs, role: 'admin', demo: false, unlocked: false,
  tab: 'dashboard', fin: 'ledger', adm: 'members', inv: 'items',
  finQ: '', finType: '', finCat: '', finMonth: '',
  memQ: '', memView: 'table', invQ: '', invCat: '',
  attDate: recentSunday(),
  repMode: 'month', repYear: currentYear(), repMonth: currentMonth(),
  stmYear: currentYear(), stmDonor: '',
  check: { date: todayStr(), payee: '', amount: '', memo: '', no: '', sign: '' },
  modal: null, importResult: null, photoDraft: null, _focus: null,
  pendingItem: null, pendingHashItem: null
};
var state = null;

function t(k, p) {
  var d = I18N[ui.lang] || I18N.ko;
  var s = d[k];
  if (s == null) s = I18N.ko[k];
  if (s == null) s = k;
  if (p) {
    for (var x in p) {
      if (Object.prototype.hasOwnProperty.call(p, x)) s = s.split('{' + x + '}').join(String(p[x]));
    }
  }
  return s;
}
function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function $(id) { return document.getElementById(id); }
function pad2(n) { return (n < 10 ? '0' : '') + n; }
function dateToStr(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function todayStr() { return dateToStr(new Date()); }
function parseYMD(s) {
  var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(s || ''));
  if (!m) return null;
  var y = +m[1], mo = +m[2], d = +m[3];
  var dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return dt;
}
function validYMD(y, m, d) {
  var dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return '';
  return y + '-' + pad2(m) + '-' + pad2(d);
}
function parseDateStr(s) {
  s = String(s || '').trim();
  if (!s) return '';
  var m = /^(\d{4})[.\-\/](\d{1,2})[.\-\/](\d{1,2})$/.exec(s);
  if (m) return validYMD(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (m) return validYMD(+m[3], +m[1], +m[2]);
  return '';
}
function dayDiff(fromYMD, toYMD) {
  var a = parseYMD(fromYMD), b = parseYMD(toYMD);
  if (!a || !b) return 0;
  return Math.round((b - a) / 86400000);
}
function monthOf(ymd) { return String(ymd || '').slice(0, 7); }
function addDays(ymd, n) {
  var d = parseYMD(ymd); if (!d) return ymd;
  d.setUTCDate(d.getUTCDate() + n);
  return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
}
var WEEK_KO = ['일', '월', '화', '수', '목', '금', '토'];
var MON_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function fmtDate(ymd, withWeek) {
  var d = parseYMD(ymd);
  if (!d) return String(ymd || '');
  var y = d.getUTCFullYear(), m = d.getUTCMonth() + 1, dd = d.getUTCDate();
  if (ui.lang === 'en') {
    var s = MON_EN[m - 1] + ' ' + dd + ', ' + y;
    if (withWeek) s += ' (' + ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()] + ')';
    return s;
  }
  var k = y + '.' + pad2(m) + '.' + pad2(dd);
  if (withWeek) k += ' (' + WEEK_KO[d.getUTCDay()] + ')';
  return k;
}
function fmtDateTime(iso) {
  var d = new Date(iso);
  if (isNaN(d.getTime())) return String(iso || '');
  var y = d.getFullYear(), m = d.getMonth() + 1, dd = d.getDate(), hh = d.getHours(), mm = d.getMinutes();
  if (ui.lang === 'en') return MON_EN[m - 1] + ' ' + dd + ', ' + y + ' ' + pad2(hh) + ':' + pad2(mm);
  return y + '.' + pad2(m) + '.' + pad2(dd) + ' ' + pad2(hh) + ':' + pad2(mm);
}
function money(n) {
  var v = Number(n || 0);
  if (!isFinite(v)) v = 0;
  var neg = v < 0; v = Math.abs(v);
  var s = v.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return (neg ? '-' : '') + '$' + s;
}
function moneyPlain(n) {
  var v = Number(n || 0);
  if (!isFinite(v)) v = 0;
  return v.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
function parseAmount(s) {
  s = String(s == null ? '' : s).trim().replace(/[$,\s]/g, '');
  if (!s) return NaN;
  if (/^\(.*\)$/.test(s)) s = '-' + s.slice(1, -1);
  if (!/^-?\d+(\.\d+)?$/.test(s)) return NaN;
  return Math.round(parseFloat(s) * 100) / 100;
}
function uid(prefix) {
  return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
function todayYMDLocal() { return todayStr(); }

/* 라벨 헬퍼 */
function catLabel(id) { return t('cat.' + id); }
function isIncomeCat(id) { return INCOME_CATS.indexOf(id) >= 0; }
function isExpenseCat(id) { return EXPENSE_CATS.indexOf(id) >= 0; }
function catList(type) { return type === 'income' ? INCOME_CATS : EXPENSE_CATS; }
function pmLabel(m) { return t('pm.' + String(m || 'cash').toLowerCase()); }
function posLabel(p) { return t('pos.' + p); }
function invCatLabel(c) { return t('inv.cat.' + c); }
function vtypeLabel(v) { return t('vtype.' + v); }
function roleLabel(r) { return t('role.' + r); }
function catTypeOf(id) { return isIncomeCat(id) ? 'income' : 'expense'; }

/* ===================== SHA-256 (평문 저장 없이 다이제스트 비교) ===================== */
function sha256Hex(str) {
  var K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];
  var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  var text = String(str == null ? '' : str);
  var bytes = [], i, c;
  for (i = 0; i < text.length; i++) {
    c = text.charCodeAt(i);
    if (c < 0x80) bytes.push(c);
    else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0xd800 || c >= 0xe000) bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else {
      c = 0x10000 + (((c & 0x3ff) << 10) | (text.charCodeAt(++i) & 0x3ff));
      bytes.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
  }
  var bitLen = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  bytes.push(0, 0, 0, 0, (bitLen >>> 24) & 255, (bitLen >>> 16) & 255, (bitLen >>> 8) & 255, bitLen & 255);
  function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }
  var w = new Array(64), a, b, cc, d, e, f, g, h, t1, t2, j;
  for (i = 0; i < bytes.length; i += 64) {
    for (j = 0; j < 16; j++) {
      w[j] = (bytes[i + j * 4] << 24) | (bytes[i + j * 4 + 1] << 16) | (bytes[i + j * 4 + 2] << 8) | bytes[i + j * 4 + 3];
    }
    for (j = 16; j < 64; j++) {
      var s0 = rotr(w[j - 15], 7) ^ rotr(w[j - 15], 18) ^ (w[j - 15] >>> 3);
      var s1 = rotr(w[j - 2], 17) ^ rotr(w[j - 2], 19) ^ (w[j - 2] >>> 10);
      w[j] = (w[j - 16] + s0 + w[j - 7] + s1) | 0;
    }
    a = H[0]; b = H[1]; cc = H[2]; d = H[3]; e = H[4]; f = H[5]; g = H[6]; h = H[7];
    for (j = 0; j < 64; j++) {
      var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      var ch = (e & f) ^ (~e & g);
      t1 = (h + S1 + ch + K[j] + w[j]) | 0;
      var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      var mj = (a & b) ^ (a & cc) ^ (b & cc);
      t2 = (S0 + mj) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0;
      d = cc; cc = b; b = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + cc) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  var out = '';
  for (i = 0; i < 8; i++) out += ('00000000' + (H[i] >>> 0).toString(16)).slice(-8);
  return out;
}

/* ===================== 금액 영문 변환 ===================== */
function numberToWords(n) {
  n = Math.floor(Math.abs(Number(n) || 0));
  if (n === 0) return 'Zero';
  var ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  var tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  function under1000(x) {
    var out = [];
    if (x >= 100) { out.push(ones[Math.floor(x / 100)] + ' Hundred'); x %= 100; }
    if (x >= 20) { out.push(tens[Math.floor(x / 10)] + (x % 10 ? ' ' + ones[x % 10] : '')); }
    else if (x > 0) out.push(ones[x]);
    return out.join(' ');
  }
  var scales = ['', 'Thousand', 'Million', 'Billion', 'Trillion'];
  var parts = [], i = 0;
  while (n > 0) {
    var chunk = n % 1000;
    if (chunk) parts.unshift(under1000(chunk) + (scales[i] ? ' ' + scales[i] : ''));
    n = Math.floor(n / 1000); i++;
  }
  return parts.join(' ').trim();
}
function amountToWords(amount) {
  var num = Math.round((Number(amount) || 0) * 100);
  if (!isFinite(num) || num < 0) return '';
  var dollars = Math.floor(num / 100), cents = num % 100;
  var w = numberToWords(dollars);
  w = w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  return w + ' and ' + pad2(cents) + '/100';
}

/* ===================== CSV ===================== */
function csvCell(v) {
  v = v == null ? '' : String(v);
  return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
}
function csvText(rows) { return rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n'); }
function downloadFile(name, text, mime) {
  try {
    var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); if (a.parentNode) a.parentNode.removeChild(a); }, 600);
  } catch (e) { toast('다운로드 실패'); }
}
function downloadCsv(name, rows) { downloadFile(name, '\ufeff' + csvText(rows), 'text/csv;charset=utf-8'); }
function parseCSV(text) {
  text = String(text || '').replace(/^\ufeff/, '');
  var rows = [], row = [], cur = '', q = false;
  for (var i = 0; i < text.length; i++) {
    var ch = text[i];
    if (q) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cur += '"'; i++; } else q = false;
      } else cur += ch;
    } else {
      if (ch === '"') q = true;
      else if (ch === ',') { row.push(cur); cur = ''; }
      else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else if (ch === '\r') { /* skip */ }
      else cur += ch;
    }
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(function (r) { return r.some(function (c) { return String(c).trim() !== ''; }); });
}
function normKey(s) {
  return String(s == null ? '' : s).trim().toLowerCase()
    .replace(/\(.*?\)/g, '').replace(/[\s_\-·\/.[\]]/g, '');
}

var FIN_HEAD_KO = ['날짜', '구분', '항목', '금액', '이름', '결제수단', '수표번호', '메모'];
var FIN_HEAD_EN = ['date', 'type', 'category', 'amount', 'name', 'method', 'checkNo', 'memo'];
var MEM_HEAD_KO = ['이름', '영문명', '가족', '직분', '목장', '연락처', '생년월일', '이메일', '주소', '메모'];
var MEM_HEAD_EN = ['name', 'nameEn', 'family', 'position', 'community', 'phone', 'birthday', 'email', 'address', 'memo'];
var INV_HEAD_KO = ['물품명', '분류', '보관위치', '일련번호', '구입일', '금액', '메모'];
var INV_HEAD_EN = ['name', 'category', 'location', 'serial', 'purchaseDate', 'value', 'notes'];

function findCol(map, names) {
  for (var i = 0; i < names.length; i++) {
    var k = normKey(names[i]);
    if (Object.prototype.hasOwnProperty.call(map, k)) return map[k];
  }
  return -1;
}
function headerMap(header) {
  var m = {};
  for (var i = 0; i < header.length; i++) {
    var k = normKey(header[i]);
    if (k && !Object.prototype.hasOwnProperty.call(m, k)) m[k] = i;
  }
  return m;
}

var TYPE_ALIAS = { income: ['income', '수입', '입금', 'in'], expense: ['expense', '지출', '출금', 'out', 'exp'] };
var METHOD_ALIAS = { Cash: ['cash', '현금'], Check: ['check', '수표'], Zelle: ['zelle', '젤레'], Card: ['card', '카드', 'credit', '신용카드'] };
var POS_ALIAS = { pastor: ['pastor', '목사'], elder: ['elder', '장로'], kwon: ['kwon', '권사', 'deaconess'], deacon: ['deacon', '집사'], member: ['member', '성도', '교인', '평신도'], other: ['other', '기타'] };

function matchAlias(aliases, val, fallback) {
  var v = normKey(val);
  if (!v) return fallback == null ? '' : fallback;
  for (var key in aliases) {
    if (!Object.prototype.hasOwnProperty.call(aliases, key)) continue;
    var arr = aliases[key];
    for (var i = 0; i < arr.length; i++) if (normKey(arr[i]) === v) return key;
  }
  return null;
}
function matchCategory(val) {
  var v = normKey(val);
  if (!v) return '';
  var all = INCOME_CATS.concat(EXPENSE_CATS);
  for (var i = 0; i < all.length; i++) {
    var id = all[i];
    if (normKey(id) === v) return id;
    if (normKey(t('cat.' + id)) === v) return id;
    /* 다른 언어 라벨도 허용 */
    for (var lang in I18N) {
      if (Object.prototype.hasOwnProperty.call(I18N, lang)) {
        var lbl = I18N[lang]['cat.' + id];
        if (lbl && normKey(lbl) === v) return id;
      }
    }
  }
  return null;
}
function matchInvCat(val) {
  var v = normKey(val);
  if (!v) return 'other';
  for (var i = 0; i < INV_CATS.length; i++) {
    var id = INV_CATS[i];
    if (normKey(id) === v) return id;
    for (var lang in I18N) {
      if (Object.prototype.hasOwnProperty.call(I18N, lang)) {
        var lbl = I18N[lang]['inv.cat.' + id];
        if (lbl && normKey(lbl) === v) return id;
      }
    }
  }
  return null;
}
function matchMethod(val) {
  var v = normKey(val);
  if (!v) return 'Cash';
  var m = matchAlias(METHOD_ALIAS, val, '');
  return m || '';
}
function matchPosition(val) {
  var v = normKey(val);
  if (!v) return 'member';
  var m = matchAlias(POS_ALIAS, val, '');
  return m || '';
}

/* ===================== 상태 기본값 · 샘플 ===================== */
function emptyState(isSample) {
  return {
    version: 1, isSample: !!isSample,
    settings: {
      churchKo: '세리토스장로교회', churchEn: '', address: '', ein: '', signer: '', signerTitle: 'Senior Pastor'
    },
    transactions: [], members: [], attendance: {}, visitations: [],
    items: [], loans: [], maintenance: [], audit: [], taxDone: {},
    bank: { statementBalance: null, imported: [], fileName: '', importedAt: '' },
    updatedAt: new Date().toISOString()
  };
}
function normalizeState(raw) {
  var s = emptyState(false);
  if (!raw || typeof raw !== 'object') return s;
  s.version = raw.version || 1;
  s.isSample = !!raw.isSample;
  if (raw.settings && typeof raw.settings === 'object') {
    for (var k in s.settings) {
      if (Object.prototype.hasOwnProperty.call(s.settings, k) && typeof raw.settings[k] === 'string') s.settings[k] = raw.settings[k];
    }
  }
  ['transactions', 'members', 'visitations', 'items', 'loans', 'maintenance', 'audit'].forEach(function (f) {
    if (Array.isArray(raw[f])) s[f] = raw[f];
  });
  if (raw.attendance && typeof raw.attendance === 'object') s.attendance = raw.attendance;
  if (raw.taxDone && typeof raw.taxDone === 'object') s.taxDone = raw.taxDone;
  if (raw.bank && typeof raw.bank === 'object') {
    s.bank.statementBalance = raw.bank.statementBalance == null ? null : Number(raw.bank.statementBalance);
    s.bank.imported = Array.isArray(raw.bank.imported) ? raw.bank.imported : [];
    s.bank.fileName = raw.bank.fileName || '';
    s.bank.importedAt = raw.bank.importedAt || '';
  }
  s.updatedAt = raw.updatedAt || new Date().toISOString();
  return s;
}

function sampleData() {
  var s = emptyState(true);
  s.settings = {
    churchKo: '세리토스장로교회 (샘플)',
    churchEn: 'Sample Community Church',
    address: '1234 Demo Avenue, Cerritos, CA 90703',
    ein: '00-0000000',
    signer: 'Rev. Sample',
    signerTitle: 'Senior Pastor'
  };
  var seq = 0;
  function tx(date, type, category, amount, name, method, checkNo, memo) {
    seq++;
    s.transactions.push({
      id: 'tx_sample_' + pad2(seq),
      date: date, type: type, category: category, amount: amount,
      name: name || '', method: method || 'Cash', checkNo: checkNo || '', memo: memo || '',
      reconciled: date < '2026-11-01',
      createdAt: date + 'T10:00:00', updatedAt: date + 'T10:00:00'
    });
  }
  /* 수입 — 2026년 1월~12월 (모두 가상 인물) */
  tx('2026-01-11', 'income', 'sunday', 1120, '김가상', 'Cash', '', '1월 둘째 주일');
  tx('2026-01-18', 'income', 'tithe', 900, '이예시', 'Check', '1001', '');
  tx('2026-01-25', 'income', 'sunday', 1180, '박샘플', 'Zelle', '', '');
  tx('2026-02-15', 'income', 'tithe', 1500, '최데모', 'Zelle', '', '');
  tx('2026-03-08', 'income', 'sunday', 1250, '김가상', 'Cash', '', '');
  tx('2026-03-22', 'income', 'thanks', 600, '정모형', 'Check', '1010', '봄 감사');
  tx('2026-04-12', 'income', 'sunday', 1310, 'Grace Demo', 'Card', '', '');
  tx('2026-04-19', 'income', 'tithe', 1000, '이예시', 'Check', '1014', '');
  tx('2026-05-10', 'income', 'building', 3000, 'John Sample', 'Check', '1020', '건축 헌금');
  tx('2026-05-17', 'income', 'sunday', 1290, '박샘플', 'Cash', '', '');
  tx('2026-06-14', 'income', 'mission', 450, '한가온', 'Cash', '', '');
  tx('2026-06-21', 'income', 'tithe', 1400, '최데모', 'Zelle', '', '');
  tx('2026-07-12', 'income', 'sunday', 1360, '김가상', 'Cash', '', '');
  tx('2026-08-16', 'income', 'tithe', 1200, '이예시', 'Check', '1031', '');
  tx('2026-08-23', 'income', 'sunday', 1380, 'Grace Demo', 'Card', '', '');
  tx('2026-09-13', 'income', 'thanks', 550, '정모형', 'Check', '1035', '추수 감사');
  tx('2026-09-20', 'income', 'sunday', 1420, '박샘플', 'Zelle', '', '');
  tx('2026-10-11', 'income', 'mission', 400, '한가온', 'Cash', '', '');
  tx('2026-10-18', 'income', 'tithe', 1550, '최데모', 'Zelle', '', '');
  tx('2026-10-25', 'income', 'sunday', 1480, 'John Sample', 'Card', '', '');
  tx('2026-11-08', 'income', 'sunday', 1080, '김가상', 'Cash', '', '');
  tx('2026-11-15', 'income', 'tithe', 1200, '이예시', 'Check', '1040', '');
  tx('2026-11-22', 'income', 'sunday', 1220, '박샘플', 'Cash', '', '');
  tx('2026-11-29', 'income', 'thanks', 500, '정모형', 'Check', '1045', '');
  tx('2026-12-06', 'income', 'sunday', 1250, '김가상', 'Cash', '', '');
  tx('2026-12-06', 'income', 'tithe', 800, '이예시', 'Check', '1042', '');
  tx('2026-12-13', 'income', 'sunday', 980, '박샘플', 'Cash', '', '');
  tx('2026-12-13', 'income', 'tithe', 1500, '최데모', 'Zelle', '', '');
  tx('2026-12-20', 'income', 'thanks', 500, '정모형', 'Check', '1051', '');
  tx('2026-12-20', 'income', 'mission', 300, '한가온', 'Cash', '', '');
  tx('2026-12-24', 'income', 'building', 2000, 'John Sample', 'Check', '1055', '성탄 감사');
  tx('2026-12-27', 'income', 'sunday', 1120, 'Grace Demo', 'Zelle', '', '');
  tx('2026-12-27', 'income', 'tithe', 1000, '김가상', 'Card', '', '');
  /* 지출 */
  tx('2026-01-31', 'expense', 'salary', 2400, 'Staff Stipend', 'Check', '2001', '1월 사례비');
  tx('2026-02-28', 'expense', 'facility', 380, 'Demo Utilities', 'Card', '', '');
  tx('2026-03-31', 'expense', 'salary', 2400, 'Staff Stipend', 'Check', '2002', '');
  tx('2026-04-15', 'expense', 'ministry', 220, 'Demo Office Supply', 'Card', '', '');
  tx('2026-05-31', 'expense', 'missions', 500, 'Global Mission Fund', 'Zelle', '', '');
  tx('2026-06-30', 'expense', 'salary', 2400, 'Staff Stipend', 'Check', '2003', '');
  tx('2026-07-20', 'expense', 'education', 300, 'VBS Supplies', 'Card', '', '여름 성경학교');
  tx('2026-08-31', 'expense', 'facility', 450, 'Demo Utilities', 'Card', '', '');
  tx('2026-09-30', 'expense', 'salary', 2400, 'Staff Stipend', 'Check', '2004', '');
  tx('2026-10-18', 'expense', 'event', 280, 'Fall Festival', 'Cash', '', '');
  tx('2026-11-30', 'expense', 'salary', 2400, 'Staff Stipend', 'Check', '2005', '');
  tx('2026-12-05', 'expense', 'salary', 2400, 'Staff Stipend', 'Check', '3001', '12월 사례비');
  tx('2026-12-08', 'expense', 'facility', 420, 'Demo Utilities', 'Card', '', '');
  tx('2026-12-15', 'expense', 'ministry', 260, 'Demo Office Supply', 'Card', '', '');
  tx('2026-12-18', 'expense', 'missions', 500, 'Global Mission Fund', 'Zelle', '', '');

  var mems = [
    ['m_s01', '김가상', 'Kim Gasang', '김가상 가정', 'elder', '1목장', '555-0101', '1975-03-12', 'gasang.kim@example.com', '101 Demo St, Cerritos, CA 90703', '샘플 데이터'],
    ['m_s02', '이예시', 'Lee Yesi', '이예시 가정', 'kwon', '1목장', '555-0102', '1978-08-21', 'yesi.lee@example.com', '102 Demo St, Cerritos, CA 90703', ''],
    ['m_s03', '박샘플', 'Park Sample', '박샘플 가정', 'member', '2목장', '555-0103', '1985-01-30', '', '103 Demo St, Cerritos, CA 90703', ''],
    ['m_s04', '최데모', 'Choi Demo', '최데모 가정', 'deacon', '2목장', '555-0104', '1982-11-05', '', '104 Demo St, Cerritos, CA 90703', ''],
    ['m_s05', '정모형', 'Jung Mohyeong', '정모형 가정', 'member', '3목장', '555-0105', '1990-06-17', '', '105 Demo St, Cerritos, CA 90703', ''],
    ['m_s06', '한가온', 'Han Gaon', '한가온 가정', 'kwon', '3목장', '555-0106', '1972-09-09', '', '106 Demo St, Cerritos, CA 90703', ''],
    ['m_s07', 'John Sample', 'John Sample', 'Sample Family', 'member', '1목장', '555-0107', '1988-04-02', 'john.sample@example.com', '107 Demo St, Cerritos, CA 90703', ''],
    ['m_s08', 'Grace Demo', 'Grace Demo', 'Demo Family', 'member', '2목장', '555-0108', '1992-12-25', '', '108 Demo St, Cerritos, CA 90703', ''],
    ['m_s09', '오가족', 'Oh Gajok', '오가족 가정', 'elder', '3목장', '555-0109', '1968-02-14', '', '109 Demo St, Cerritos, CA 90703', ''],
    ['m_s10', '서나눔', 'Seo Nanum', '서나눔 가정', 'member', '1목장', '555-0110', '1995-07-07', '', '110 Demo St, Cerritos, CA 90703', '']
  ];
  mems.forEach(function (r) {
    s.members.push({ id: r[0], name: r[1], nameEn: r[2], family: r[3], position: r[4], community: r[5], phone: r[6], birthday: r[7], email: r[8], address: r[9], memo: r[10] });
  });
  s.attendance['2026-12-27'] = { m_s01: 'present', m_s02: 'present', m_s03: 'absent', m_s04: 'present', m_s05: 'present', m_s06: 'absent', m_s07: 'present', m_s08: 'present', m_s09: 'present' };
  s.attendance['2026-12-20'] = { m_s01: 'present', m_s02: 'present', m_s03: 'present', m_s04: 'absent', m_s05: 'present', m_s06: 'present', m_s07: 'present', m_s08: 'absent', m_s09: 'present', m_s10: 'present' };

  s.visitations.push(
    { id: 'v_s01', date: '2026-12-18', member: '박샘플', vtype: 'hospital', content: '병원 심방 — 수술 후 회복 중, 가족과 함께 기도함. (가상 샘플)', prayer: '빠른 회복과 통증 완화를 위해 기도합니다.', isPrivate: false, author: 'Demo Pastor' },
    { id: 'v_s02', date: '2026-12-10', member: '정모형', vtype: 'visit', content: '가정 심방 — 자녀 교육과 교회 정착 이야기 나눔. (가상 샘플)', prayer: '자녀들의 학교 적응을 위해.', isPrivate: false, author: 'Demo Pastor' },
    { id: 'v_s03', date: '2026-12-05', member: '한가온', vtype: 'call', content: '상담 내용은 비공개입니다. (가상 샘플)', prayer: '가정의 어려운 상황 가운데 평안과 회복을 위해 기도합니다.', isPrivate: true, author: 'Demo Pastor' }
  );

  var items = [
    ['IT-0001', '교회 밴 (Church Van)', 'vehicle', '주차장 B-1', 'DEMO-VAN-01', '2024-03-15', 28000, '청년부·심방용 12인승 (가상 샘플)'],
    ['IT-0002', '프로젝터 (Projector)', 'video', '본당 미디어실', 'DEMO-PRJ-02', '2025-06-01', 1200, ''],
    ['IT-0003', '무선 마이크 세트', 'audio', '본당 음향실', 'DEMO-MIC-03', '2025-02-10', 650, '핸드헬드 4채널'],
    ['IT-0004', '전자 피아노 (Digital Piano)', 'instrument', '소예배실', 'DEMO-PNO-04', '2023-11-20', 1500, ''],
    ['IT-0005', '커피 머신 (Coffee Maker)', 'kitchen', '친교실', '', '2025-09-05', 380, '주일 친교용'],
    ['IT-0006', '노트북 (Laptop)', 'office', '사무실', 'DEMO-NB-06', '2024-08-12', 900, '행정용']
  ];
  items.forEach(function (r) {
    s.items.push({ id: r[0], name: r[1], category: r[2], location: r[3], serial: r[4], purchaseDate: r[5], value: r[6], notes: r[7], photo: '' });
  });
  s.loans.push(
    { id: 'l_s01', itemId: 'IT-0001', borrower: '김가상', loanDate: '2026-12-26', dueDate: '2026-12-29', returnDate: '', note: '청년부 수련회 픽업 (가상 샘플)' },
    { id: 'l_s02', itemId: 'IT-0003', borrower: '박샘플', loanDate: '2026-12-13', dueDate: '2026-12-14', returnDate: '2026-12-14', note: '주일 예배 사용' }
  );
  s.maintenance.push(
    { id: 'mt_s01', itemId: 'IT-0001', date: '2026-11-10', content: '엔진 오일 · 필터 교체', cost: 85, vendor: 'Demo Auto Shop' },
    { id: 'mt_s02', itemId: 'IT-0002', date: '2026-10-02', content: '램프 모듈 점검', cost: 0, vendor: 'Demo Electronics' },
    { id: 'mt_s03', itemId: 'IT-0004', date: '2026-09-20', content: '건반 이물 청소', cost: 60, vendor: 'Demo Piano Service' }
  );
  s.audit.push({
    id: 'au_s01', at: '2026-12-21T09:30:00', action: 'edit', txId: 'tx_sample_27',
    summary: '주일헌금 $980.00 · 2026-12-13 · 박샘플', by: 'Demo Finance', reason: '헌금 봉투 금액 확인 후 정정 (가상 샘플)',
    changes: [{ f: 'amount', a: '$980.00', b: '$1,080.00' }]
  });
  s.taxDone['est-2026-q3'] = '2026-09-14';
  s.taxDone['f941-2026-q3'] = '2026-10-29';
  s.taxDone['cade9-2026-q3'] = '2026-10-29';
  return s;
}

/* ===================== 저장 / 불러오기 ===================== */
function storageKey() { return ui.demo ? LS_DEMO : LS_REAL; }
function saveState() {
  if (!state) return false;
  state.updatedAt = new Date().toISOString();
  try {
    localStorage.setItem(storageKey(), JSON.stringify(state));
    return true;
  } catch (e) {
    toast(t('toast.storageFull'));
    return false;
  }
}
function loadStateFrom(key) {
  try {
    var raw = localStorage.getItem(key);
    if (!raw) return null;
    return normalizeState(JSON.parse(raw));
  } catch (e) { return null; }
}
function savePrefs() {
  try { localStorage.setItem(LS_PREFS, JSON.stringify({ lang: ui.lang, fs: ui.fs })); } catch (e) { /* ignore */ }
}
function getSession() {
  try {
    var s = JSON.parse(sessionStorage.getItem(SS_SESSION) || 'null');
    if (s && s.mode && ROLES.indexOf(s.role) >= 0) return s;
  } catch (e) { /* ignore */ }
  return null;
}
function setSession(mode, role) {
  try { sessionStorage.setItem(SS_SESSION, JSON.stringify({ mode: mode, role: role })); } catch (e) { /* ignore */ }
}
function clearSession() {
  try { sessionStorage.removeItem(SS_SESSION); } catch (e) { /* ignore */ }
}

/* ===================== 도메인 헬퍼 ===================== */
function txListSorted(list) {
  return (list || []).slice().sort(function (a, b) {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
  });
}
function sumTx(list, type) {
  var s = 0;
  (list || []).forEach(function (x) { if (!type || x.type === type) s += Number(x.amount || 0); });
  return Math.round(s * 100) / 100;
}
function itemLoans(itemId) { return (state.loans || []).filter(function (l) { return l.itemId === itemId; }); }
function itemOpenLoan(itemId) {
  return (state.loans || []).filter(function (l) { return l.itemId === itemId && !l.returnDate; })
    .sort(function (a, b) { return String(b.loanDate).localeCompare(String(a.loanDate)); })[0] || null;
}
function itemMaint(itemId) {
  return (state.maintenance || []).filter(function (m) { return m.itemId === itemId; })
    .sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
}
function loanOverdue(l) { return l && !l.returnDate && l.dueDate && l.dueDate < todayStr(); }
function nextItemId() {
  var max = 0;
  (state.items || []).forEach(function (it) {
    var m = /^IT-(\d+)$/i.exec(it.id || '');
    if (m) max = Math.max(max, parseInt(m[1], 10));
  });
  return 'IT-' + ('000' + (max + 1)).slice(-4);
}
function itemUrl(id) {
  var base = location.origin + location.pathname.replace(/index\.html?$/i, '');
  if (base.charAt(base.length - 1) !== '/') base += '/';
  return base + '#item=' + encodeURIComponent(id);
}
function yearsFromData() {
  var set = {};
  (state.transactions || []).forEach(function (x) { var y = String(x.date || '').slice(0, 4); if (y) set[y] = 1; });
  set[String(currentYear())] = 1;
  return Object.keys(set).sort().reverse();
}
function monthsFromData() {
  var set = {};
  (state.transactions || []).forEach(function (x) { var m = monthOf(x.date); if (m) set[m] = 1; });
  return Object.keys(set).sort().reverse();
}
function donorsForYear(year) {
  var map = {}, list = [];
  (state.transactions || []).forEach(function (x) {
    if (x.type !== 'income') return;
    if (String(x.date || '').slice(0, 4) !== String(year)) return;
    var name = String(x.name || '').trim();
    if (!name) return;
    if (!map[name]) { map[name] = { name: name, total: 0, entries: [] }; list.push(map[name]); }
    map[name].total = Math.round((map[name].total + Number(x.amount || 0)) * 100) / 100;
    map[name].entries.push(x);
  });
  list.forEach(function (d) {
    d.entries.sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
  });
  list.sort(function (a, b) { return b.total - a.total; });
  return list;
}
function taxDoneMap() { return state.taxDone || (state.taxDone = {}); }
function upcomingDeadlines(limit) {
  var today = todayStr();
  var list = DEADLINES.filter(function (d) { return !taxDoneMap()[d.id] && d.date >= today; })
    .sort(function (a, b) { return a.date.localeCompare(b.date); });
  return limit ? list.slice(0, limit) : list;
}
