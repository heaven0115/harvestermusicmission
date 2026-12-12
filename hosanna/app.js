/* =========================================================
   호산나 어린이 찬양대 · 오케스트라  (KO / EN)
   harvestermusicmission/hosanna/app.js  ·  v20261212b
   · 입장 번호(네 자리, SHA-256 비교) 잠금 → 부서(찬양대 / 오케스트라) 선택
   · 2026–2027 실제 단원 명부 · 연습 일정 · 간식 당번 · 학부모회(PTA) 안내 탑재
   · 모든 기록은 이 기기 브라우저(localStorage)에만 저장됩니다.
   ========================================================= */
(function () {
  'use strict';

  var LS_KEY = 'hosanna_v1';
  var LS_DEPT = 'hosanna_dept';
  var LS_OPEN = 'hosanna_open';        /* 이 탭(세션)에서 입장 번호를 통과했는지 */
  var DATA_VERSION = 3;                /* v3: 실제 2026–2027 명부·일정·간식 탑재 */
  /* 입장 번호 7979 의 SHA-256 — 평문을 코드에 남기지 않는다 */
  var PIN_HASH = '83e35ecb553ab49c80d163541253ca5161b6d6e6ebbbac2e77a72a6e90da15d6';
  var didMigrate = false;

  /* ── 번역 사전 ────────────────────────────────────────── */
  var I18N = {
    'app.name': { ko: '호산나 어린이 찬양대 · 오케스트라', en: 'Hosanna Kids Choir & Orchestra' },
    'app.sub': { ko: '세리토스장로교회 · 한/영', en: 'Cerritos Presbyterian Church · KO/EN' },

    /* ── 입장 게이트 ── */
    'gate.church': { ko: '세리토스장로교회 어린이 사역', en: 'Cerritos Presbyterian Church · Kids' },
    'gate.title': { ko: '호산나', en: 'Hosanna' },
    'gate.sub': { ko: '어린이 찬양대 · 오케스트라', en: 'Kids Choir & Orchestra' },
    'gate.q': { ko: '어느 부서로 들어갈까요?', en: 'Which group are you joining?' },
    'gate.choir': { ko: '호산나 어린이 찬양대', en: 'Hosanna Kids Choir' },
    'gate.choirSub': { ko: '소프라노 · 알토 · 유니슨', en: 'Soprano · Alto · Unison' },
    'gate.orchestra': { ko: '호산나 오케스트라', en: 'Hosanna Kids Orchestra' },
    'gate.orchSub': {
      ko: '바이올린 · 비올라 · 첼로 · 플루트 · 클라리넷 · 트럼펫 · 피아노',
      en: 'Violin · Viola · Cello · Flute · Clarinet · Trumpet · Piano'
    },
    'gate.foot': { ko: '명부 · 연습 출결 · 간식 당번 · 연습 음원 — 한/영', en: 'Roster · Attendance · Snack duty · Audio — KO/EN' },
    'gate.recent': { ko: '지난번에 들어간 부서: {n}', en: 'Last time you entered: {n}' },
    'gate.recentShort': { ko: '최근', en: 'Recent' },
    'gate.switch': { ko: '부서 변경', en: 'Switch group' },

    'nav.members': { ko: '단원·보호자', en: 'Members' },
    'nav.attendance': { ko: '연습 출결', en: 'Attendance' },
    'nav.snack': { ko: '간식 당번', en: 'Snack Duty' },
    'nav.audio': { ko: '연습 음원', en: 'Practice Audio' },

    'members.notice': {
      ko: '이 기기 브라우저에만 저장됩니다. 초기화와 백업(내보내기)이 가능합니다.',
      en: 'Saved only in this browser on this device. You can reset or back it up anytime.'
    },
    'members.sampleNotice': {
      ko: '연습용 예시 단원입니다. 실제 단원으로 바꾸거나 샘플을 지우세요.',
      en: 'These are practice sample members. Replace them with real members or clear the samples.'
    },
    'members.clearSamples': { ko: '샘플 지우기', en: 'Clear samples' },
    'members.searchPh': { ko: '이름·부모님 검색', en: 'Name or parent' },
    'members.searchAria': { ko: '단원 검색', en: 'Search members' },
    'members.add': { ko: '단원 추가', en: 'Add member' },
    'members.exportJson': { ko: 'JSON 백업', en: 'JSON backup' },
    'members.exportCsv': { ko: 'CSV 내보내기', en: 'Export CSV' },
    'members.import': { ko: '가져오기', en: 'Import' },
    'members.reset': { ko: '이 부서 초기화', en: 'Reset this group' },
    'members.count': { ko: '{g} 단원 {n}명', en: '{g} · {n} members' },
    'members.emptyTitle': { ko: '아직 단원이 없습니다', en: 'No members yet' },
    'members.emptyBody': { ko: '단원 추가를 눌러 아이와 부모님 정보를 넣어 주세요.', en: 'Tap Add member to enter a child and parent.' },
    'members.emptySearch': { ko: '검색 결과가 없습니다. 다른 낱말로 찾아보세요.', en: 'No matches. Try another word.' },
    'members.deleteTitle': { ko: '단원을 삭제할까요?', en: 'Delete this member?' },
    'members.deleteMsg': { ko: '이 단원을 명부에서 지웁니다. 이 단원의 출결 기록도 함께 지워집니다.', en: 'This member is removed from the roster, and their attendance records are removed too.' },

    'filter.all': { ko: '전체', en: 'All' },
    'filter.choir': { ko: '합창단', en: 'Choir' },
    'filter.orchestra': { ko: '오케스트라', en: 'Orchestra' },

    'group.choir': { ko: '찬양대', en: 'Choir' },
    'group.orchestra': { ko: '오케스트라', en: 'Orchestra' },
    'group.choirFull': { ko: '찬양대 (Choir)', en: 'Choir' },
    'group.orchFull': { ko: '오케스트라 (Orchestra)', en: 'Orchestra' },
    'group.common': { ko: '공통 (두 부서)', en: 'Both groups' },

    'label.parent': { ko: '부모님', en: 'Parent' },
    'label.address': { ko: '주소', en: 'Address' },
    'label.phone': { ko: '연락처', en: 'Phone' },
    'label.memo': { ko: '메모', en: 'Notes' },
    'label.group': { ko: '소속', en: 'Group' },
    'label.part': { ko: '파트', en: 'Part' },
    'sample.badge': { ko: '샘플', en: 'Sample' },

    'act.edit': { ko: '수정', en: 'Edit' },
    'act.delete': { ko: '삭제', en: 'Delete' },
    'act.cancel': { ko: '취소', en: 'Cancel' },
    'act.save': { ko: '저장', en: 'Save' },
    'act.call': { ko: '전화', en: 'Call' },
    'act.sms': { ko: '문자', en: 'Text' },
    'act.close': { ko: '닫기', en: 'Close' },

    'form.addMember': { ko: '단원 추가', en: 'Add member' },
    'form.editMember': { ko: '단원 수정', en: 'Edit member' },
    'form.addPractice': { ko: '연습일 추가', en: 'Add practice date' },
    'form.addSnack': { ko: '간식 당번 추가', en: 'Add snack duty' },
    'form.editSnack': { ko: '간식 당번 수정', en: 'Edit snack duty' },
    'form.addSong': { ko: '연습 음원 추가', en: 'Add practice audio' },
    'form.editSong': { ko: '연습 음원 수정', en: 'Edit practice audio' },

    'f.nameKo': { ko: '한글 이름', en: 'Korean name' },
    'f.nameEn': { ko: '영문 이름', en: 'English name' },
    'f.group': { ko: '소속', en: 'Group' },
    'f.part': { ko: '파트 · 악기', en: 'Part · instrument' },
    'f.parent': { ko: '부모님 성함', en: 'Parent name' },
    'f.address': { ko: '주소', en: 'Address' },
    'f.phone': { ko: '연락처', en: 'Phone' },
    'f.memo': { ko: '특이사항 · 메모', en: 'Notes' },
    'f.optional': { ko: '(선택)', en: '(optional)' },
    'ph.nameKo': { ko: '예: 김하나', en: 'e.g. Hannah Kim' },
    'ph.nameEn': { ko: 'e.g. Hannah Kim', en: 'e.g. Hannah Kim' },
    'ph.parent': { ko: '예: Grace Kim', en: 'e.g. Grace Kim' },
    'ph.memo': { ko: '알레르기, 악기 사이즈, 준비물', en: 'Allergies, instrument size, what to bring' },
    'ph.practiceNote': { ko: '예: 특별 연습 · 10시', en: 'e.g. Special practice · 10:00' },
    'ph.snackFamily': { ko: '예: Hannah Kim의 어머니', en: "e.g. Hannah's mother" },
    'ph.snackMenu': { ko: '예: 컵케이크와 주스 · 땅콩 알레르기 주의', en: 'e.g. Cupcakes and juice · peanut allergy' },
    'ph.songMemo': { ko: '예: 1절부터 2절까지, 알토는 2절부터', en: 'e.g. verses 1–2, altos from verse 2' },

    'err.name': { ko: '이름을 하나 이상 입력해 주세요.', en: 'Please enter at least one name.' },
    'err.date': { ko: '연습 날짜를 골라 주세요.', en: 'Please choose a practice date.' },
    'err.dateDup': { ko: '같은 날짜의 연습일이 이미 있습니다.', en: 'That practice date already exists.' },
    'err.family': { ko: '당번 가정이나 부모님 성함을 적어 주세요.', en: 'Please enter the family or parent on duty.' },
    'err.songTitle': { ko: '곡명을 하나 이상 적어 주세요.', en: 'Please enter a song title.' },
    'err.songSource': { ko: '유튜브 주소나 오디오 파일을 하나 넣어 주세요.', en: 'Add a YouTube link or an audio file.' },
    'err.yt': { ko: '유튜브 주소에서 영상 ID를 찾지 못했습니다.', en: "Couldn't find a video ID in that YouTube link." },

    'att.hint': { ko: '결석을 누르면 결석 사유를 바로 적을 수 있습니다.', en: 'Tap Absent to record the reason right away.' },
    'att.addPractice': { ko: '연습일 추가', en: 'Add practice date' },
    'att.noPractice': { ko: '연습일이 없습니다. “연습일 추가”를 눌러 주세요.', en: 'No practice dates yet. Tap “Add practice date”.' },
    'att.noMembers': { ko: '{g} 단원이 없습니다. 단원을 먼저 추가해 주세요.', en: 'No members in {g} yet. Add members first.' },
    'att.absentTitle': { ko: '결석자', en: 'Absent' },
    'att.none': { ko: '없음', en: 'None' },
    'att.unset': { ko: '미정', en: 'Not set' },
    'att.present': { ko: '출석', en: 'Present' },
    'att.absent': { ko: '결석', en: 'Absent' },
    'att.late': { ko: '지각', en: 'Late' },
    'att.noReason': { ko: '사유 미기입', en: 'No reason yet' },
    'att.deletePractice': { ko: '연습일 삭제', en: 'Delete date' },
    'att.deleteTitle': { ko: '연습일을 삭제할까요?', en: 'Delete this practice date?' },
    'att.deleteMsg': { ko: '이 날짜의 출결 기록과 간식 당번도 함께 지워집니다.', en: 'Attendance records and snack duty for this date will also be removed.' },
    'att.practiceNote': { ko: '연습', en: 'Practice' },

    'reason.label': { ko: '결석 사유', en: 'Absence reason' },
    'reason.sick': { ko: '아픔', en: 'Sick' },
    'reason.family': { ko: '가족 일정', en: 'Family' },
    'reason.school': { ko: '학교·학원', en: 'School' },
    'reason.travel': { ko: '여행', en: 'Travel' },
    'reason.other': { ko: '기타', en: 'Other' },
    'reason.note': { ko: '사유 메모 (선택)', en: 'Reason note (optional)' },

    'practice.date': { ko: '연습 날짜', en: 'Practice date' },
    'practice.note': { ko: '메모', en: 'Note' },
    'practice.delete': { ko: '연습일 삭제', en: 'Delete date' },

    'snack.notice': {
      ko: '연습 날짜별로 당번 가정과 메뉴를 적어 두면 준비 상황까지 한눈에 보입니다.',
      en: 'Note the family on duty and the menu for each practice date.'
    },
    'snack.add': { ko: '간식 당번 추가', en: 'Add snack duty' },
    'snack.practice': { ko: '연습일', en: 'Practice date' },
    'snack.family': { ko: '당번 가정 · 부모님', en: 'Family or parent on duty' },
    'snack.menu': { ko: '간식 메뉴 · 메모', en: 'Snack menu & notes' },
    'snack.done': { ko: '준비 완료', en: 'Ready' },
    'snack.emptyDay': { ko: '이 날짜에는 간식 당번이 아직 없습니다.', en: 'No snack duty for this date yet.' },
    'snack.deleteTitle': { ko: '간식 당번을 삭제할까요?', en: 'Delete this snack duty?' },
    'snack.deleteMsg': { ko: '이 항목이 목록에서 지워집니다.', en: 'This entry will be removed from the list.' },
    'snack.noPractice': { ko: '연습일을 먼저 추가해 주세요.', en: 'Add a practice date first.' },

    'audio.notice': { ko: '유튜브 주소만 붙여 넣으면 앱 안에서 바로 재생됩니다.', en: 'Paste a YouTube link and play it right here.' },
    'audio.add': { ko: '연습 음원 추가', en: 'Add practice audio' },
    'audio.localNote': {
      ko: '로컬 오디오 파일은 이 화면을 닫으면 사라집니다 — 다시 열면 파일을 다시 골라야 합니다.',
      en: 'Local audio files disappear when this page closes — choose the file again after reopening.'
    },
    'audio.titleKo': { ko: '곡명 (한글)', en: 'Title (Korean)' },
    'audio.titleEn': { ko: '곡명 (영문)', en: 'Title (English)' },
    'audio.part': { ko: '대상 파트', en: 'Target part' },
    'audio.all': { ko: '전체', en: 'All' },
    'audio.ytUrl': { ko: '유튜브 주소', en: 'YouTube link' },
    'audio.ytHint': { ko: 'youtube.com/watch?v=, youtu.be/, shorts/ 주소 모두 됩니다.', en: 'watch?v=, youtu.be and shorts/ links all work.' },
    'audio.audioUrl': { ko: '오디오 파일 주소', en: 'Audio file URL' },
    'audio.local': { ko: '로컬 오디오 파일', en: 'Local audio file' },
    'audio.memo': { ko: '메모', en: 'Notes' },
    'audio.play': { ko: '재생', en: 'Play' },
    'audio.openYt': { ko: '유튜브에서 열기', en: 'Open on YouTube' },
    'audio.empty': { ko: '연습 음원이 아직 없습니다. “연습 음원 추가”로 유튜브 주소를 넣어 보세요.', en: 'No practice audio yet. Tap “Add practice audio” and paste a YouTube link.' },
    'audio.untitled': { ko: '제목 없는 음원', en: 'Untitled audio' },
    'audio.deleteTitle': { ko: '연습 음원을 삭제할까요?', en: 'Delete this practice audio?' },
    'audio.deleteMsg': { ko: '이 음원이 목록에서 지워집니다.', en: 'This audio will be removed from the list.' },

    'imp.title': { ko: '명부 가져오기', en: 'Import roster' },
    'imp.file': { ko: '파일 선택 (JSON · CSV)', en: 'Choose file (JSON · CSV)' },
    'imp.paste': { ko: '또는 여기에 붙여넣기', en: 'or paste here' },
    'imp.mode': { ko: '가져오기 방식', en: 'Import mode' },
    'imp.append': { ko: '명부에 추가', en: 'Append to roster' },
    'imp.replace': { ko: '이 부서 명부를 지우고 교체', en: 'Replace this group’s roster' },
    'imp.full': { ko: '전체 복원 (두 부서 모두)', en: 'Full restore (both groups)' },
    'imp.hint': {
      ko: 'JSON과 CSV 모두 됩니다. 소속(부서) 열이 없는 파일은 지금 보고 있는 부서로 들어갑니다. 아이폰에서 복사한 둥근 따옴표(“ ”)도 자동으로 맞춥니다.',
      en: 'JSON or CSV. Files with no group column go into the group you are viewing now. Curly quotes (“ ”) from iPhone copy-paste are normalized automatically.'
    },
    'imp.doImport': { ko: '가져오기', en: 'Import' },
    'imp.nothing': { ko: '가져올 내용이 없습니다.', en: 'Nothing to import.' },
    'imp.done': { ko: '{n}명을 가져왔습니다.', en: 'Imported {n} members.' },
    'imp.fail': { ko: '가져오지 못했습니다. 형식을 확인해 주세요.', en: 'Could not import. Please check the format.' },

    'reset.title': { ko: '{g} 기록을 초기화할까요?', en: 'Reset {g} records?' },
    'reset.msg': {
      ko: '{g}의 단원·출결·간식·음원이 지워지고 2026–2027 기본 명부로 돌아갑니다. 다른 부서 기록은 그대로 남습니다. 먼저 JSON 백업을 받아 두세요.',
      en: 'Members, attendance, snacks and audio for {g} will be erased and the 2026–2027 roster restored. The other group is left as it is. Back up as JSON first.'
    },
    'reset.done': { ko: '초기화했습니다.', en: 'Reset complete.' },
    'samples.done': { ko: '예시 단원을 지웠습니다.', en: 'Sample members cleared.' },
    'toast.saved': { ko: '저장했습니다.', en: 'Saved.' },
    'toast.moved': { ko: '저장했습니다. {g} 부서로 옮겼습니다.', en: 'Saved. Moved to {g}.' },
    'toast.dept': { ko: '{g}로 들어갔습니다.', en: 'Entered {g}.' },
    'toast.deleted': { ko: '삭제했습니다.', en: 'Deleted.' },
    'toast.practiceAdded': { ko: '연습일을 추가했습니다.', en: 'Practice date added.' },
    'toast.exported': { ko: '파일을 내보냈습니다.', en: 'File exported.' },

    /* ── 입장 번호 잠금 ── */
    'lock.docTitle': { ko: '호산나 · 입장 번호', en: 'Hosanna · Entry code' },
    'lock.title': { ko: '호산나', en: 'Hosanna' },
    'lock.sub': { ko: '어린이 찬양대 · 오케스트라', en: 'Kids Choir & Orchestra' },
    'lock.head': { ko: '입장 번호', en: 'Entry code' },
    'lock.lead': { ko: '선생님·학부형께 안내받은 네 자리 번호를 입력해 주세요.', en: 'Enter the 4-digit code from your teacher or the choir office.' },
    'lock.aria': { ko: '입장 번호 4자리', en: '4-digit entry code' },
    'lock.go': { ko: '들어가기', en: 'Enter' },
    'lock.err': { ko: '번호가 맞지 않습니다. 다시 확인해 주세요.', en: 'That code does not match. Please check and try again.' },
    'lock.errLen': { ko: '숫자 네 자리를 입력해 주세요.', en: 'Please enter all four digits.' },
    'lock.foot': { ko: '한 번 넣으면 이 탭에서는 다시 묻지 않습니다.', en: 'Asked once per browser tab.' },

    /* ── 안내 탭 ── */
    'nav.info': { ko: '안내', en: 'Info' },
    'info.lead': { ko: '담당 · 지휘 · 맘팀', en: 'Leadership · Conductors · Moms' },
    'info.events': { ko: '2026–2027 주요 일정', en: '2026–2027 Key Dates' },
    'info.notes': { ko: '준비 · 안내사항', en: 'What to Bring · Good to Know' },
    'info.snack': { ko: '간식 준비 안내', en: 'Snack Duty Guide' },
    'info.policy': { ko: '방침', en: 'Policy' },
    'info.roles': { ko: '역할', en: 'Role' },
    'info.src': {
      ko: '2026–2027 호산나 명부·연습 일정을 교회 엑셀에서 그대로 옮겼습니다. 이 기기에서 직접 고칠 수 있습니다.',
      en: 'Roster and practice schedule copied from the church workbook. Everything can be edited on this device.'
    },

    /* ── 명부 추가 정보 ── */
    'label.grade': { ko: '학년', en: 'Grade' },
    'label.dob': { ko: '생년월일', en: 'Birthday' },
    'label.email': { ko: '이메일', en: 'Email' },
    'label.lunch': { ko: '점심 당번', en: 'Lunch duty' },
    'label.siblings': { ko: '형제·자매', en: 'Siblings' },
    'gender.m': { ko: '남', en: 'Boy' },
    'gender.f': { ko: '여', en: 'Girl' },
    'f.grade': { ko: '학년', en: 'Grade' },
    'f.gender': { ko: '성별', en: 'Gender' },
    'f.dob': { ko: '생년월일', en: 'Birthday' },
    'f.email': { ko: '이메일', en: 'Email' },
    'f.genderNone': { ko: '—', en: '—' },
    'snack.family2': { ko: '당번 가정 2', en: 'Second family' },
    'snack.open': { ko: '모집 중', en: 'OPEN' },

    /* ── 연습·행사 이름 ── */
    'event.practice': { ko: '연습', en: 'Practice' },
    'event.cantata': { ko: '칸타타', en: 'Cantata' },
    'event.xmas': { ko: '성탄 특송', en: 'Christmas' },
    'event.extra': { ko: '추가 연습', en: 'Extra practice' },
    'event.dress': { ko: '총연습', en: 'Dress rehearsal' },
    'event.concert': { ko: '정기연주회', en: 'Concert' },
    'event.palm': { ko: '종려주일', en: 'Palm Sunday' }
  };

  var REASONS = ['sick', 'family', 'school', 'travel', 'other'];
  var PARTS = {
    choir: ['Soprano', 'Alto', 'Unison'],
    orchestra: ['Violin', 'Viola', 'Cello', 'Double Bass', 'Flute', 'Clarinet', 'Trumpet', 'Piano', 'Percussion']
  };
  /* 파트·악기는 영문 토큰으로 저장하고 화면에만 한글 이름을 보여 준다(기존 기록 호환) */
  var PART_LABELS = {
    Soprano: { ko: '소프라노' }, Alto: { ko: '알토' }, Unison: { ko: '유니슨' },
    Tenor: { ko: '테너' }, Bass: { ko: '베이스' },
    Violin: { ko: '바이올린' }, Viola: { ko: '비올라' }, Cello: { ko: '첼로' },
    'Double Bass': { ko: '더블베이스' }, Flute: { ko: '플루트' }, Clarinet: { ko: '클라리넷' },
    Trumpet: { ko: '트럼펫' }, Piano: { ko: '피아노' }, Percussion: { ko: '퍼커션' }
  };

  /* ── 2026–2027 호산나 명부 (교회 엑셀 「Basic Info」 시트 그대로) ── */
  var ROSTER = [
    { id: 'hos01', nameEn: 'JUWON TJIOE', nameKo: '주원 TJIOE', group: 'choir', grade: 1, gender: 'M', dob: '2020-02-03', parent: 'Jung Sun Kwon (Chloe)', phone: '(714) 495-5526', email: 'chloek1980@naver.com', lunchFall: '2025-11-02', lunchSpring: '2026-03-01', siblings: 'Juwon, Hawon Tjioe' },
    { id: 'hos02', nameEn: 'ABIGAIL CHANG', nameKo: '장은지', group: 'choir', grade: 1, gender: 'F', dob: '2020-02-05', parent: 'Jayne', phone: '(562) 525-9904', email: 'jayne.w.lee@gmail.com' },
    { id: 'hos03', nameEn: 'ANDERSON', group: 'choir', grade: 1, gender: 'M', memo: '명부에 이름만 있어 성명·생년월일·보호자 확인이 필요합니다.' },
    { id: 'hos04', nameEn: 'Elaine Jung', nameKo: '정이레', group: 'choir', grade: 1, gender: 'F', dob: '2020-07-29', parent: '김혜지', phone: '(213) 663-7415', email: 'hegikim35@gmail.com' },
    { id: 'hos05', nameEn: 'ARORA KIM', nameKo: '김인경', group: 'choir', grade: 2, gender: 'F', dob: '2018-11-22', parent: 'Hailey Kim', phone: '(858) 210-1106', email: 'invu1023@gmail.com', lunchFall: '2025-07-20', lunchSpring: '2026-01-18' },
    { id: 'hos06', nameEn: 'GIO LEE', nameKo: '이지오', group: 'choir', grade: 2, gender: 'M', dob: '2019-06-28', parent: '이현경', phone: '(415) 830-0377', email: 'Hannahindavis@gmail.com', lunchFall: '2025-11-16' },
    { id: 'hos07', nameEn: 'Kywan Kim', nameKo: '김해원', group: 'choir', grade: 2, gender: 'M', dob: '2018-12-04', parent: 'Susun Kim', phone: '(310) 744-5009', email: 'nssun47@hotmail.com' },
    { id: 'hos08', nameEn: 'ALENA PARK', nameKo: '박지연', group: 'choir', grade: 2, gender: 'F', dob: '2019-07-14', parent: 'Jennifer Park', phone: '(323) 807-0865', email: 'john_jen2013@yahoo.com' },
    { id: 'hos09', nameEn: 'MADELINE LEE', nameKo: '이연지', group: 'choir', grade: 2, gender: 'F', dob: '2018-11-26', parent: 'Jihye Lee', phone: '(551) 574-7565', email: 'amyjh09@gmail.com', lunchFall: '2025-08-03', lunchSpring: '2026-03-29', siblings: 'Madeline, Evelyn, Addison Lee' },
    { id: 'hos10', nameEn: 'AUBREY SHIN', nameKo: '신보배', group: 'choir', grade: 3, gender: 'F', dob: '2018-07-06', parent: 'Hannah Kang', phone: '(213) 545-4178', email: 'tuliplover36@gmail.com', lunchFall: '2025-09-21', lunchSpring: '2026-02-01' },
    { id: 'hos11', nameEn: 'BENJAMIN PARK', nameKo: '박민준', group: 'choir', grade: 3, gender: 'M', dob: '2018-02-23', parent: '박여경', phone: '(562) 714-0378', email: 'euniicecho@gmail.com', lunchFall: '2025-08-31', lunchSpring: '2026-04-05' },
    { id: 'hos12', nameEn: 'GIA PARK', nameKo: '박지아', group: 'choir', grade: 3, gender: 'F', dob: '2018-04-22', parent: 'Naery Cho', phone: '(562) 762-5864', email: 'naeryppisooni@yahoo.com', lunchFall: '2025-09-21', lunchSpring: '2026-02-01' },
    { id: 'hos13', nameEn: 'ZOEY JUNG', nameKo: '정소이', group: 'choir', grade: 3, gender: 'F', dob: '2018-08-04', parent: '김혜지', phone: '(213) 663-7415', email: 'hegikim35@gmail.com', lunchFall: '2025-12-21', lunchSpring: '2026-05-17' },
    { id: 'hos14', nameEn: 'CAMERON KANG', nameKo: '강찬율', group: 'choir', grade: 4, gender: 'M', dob: '2017-04-19', parent: 'Bomi Park', phone: '(714) 336-3640', email: 'pianobomi@hotmail.com', siblings: 'Cameron, Aileen Kang' },
    { id: 'hos15', nameEn: 'HAWON TJIOE', nameKo: '하원 TJIOE', group: 'choir', grade: 4, gender: 'M', dob: '2017-02-21', parent: 'Jung Sun Kwon (Chloe)', phone: '(714) 495-5526', email: 'chloek1980@naver.com', lunchFall: '2025-11-02', lunchSpring: '2026-03-01', siblings: 'Juwon, Hawon Tjioe' },
    { id: 'hos16', nameEn: 'JASON HAN', nameKo: '한태희', group: 'choir', grade: 4, gender: 'M', dob: '2017-08-30', parent: 'Miyeon Kim', phone: '(714) 791-8695', email: 'mook1127@gmail.com', lunchFall: '2025-11-02', lunchSpring: '2026-05-17', siblings: 'Jason, Jacob Han' },
    { id: 'hos17', nameEn: 'ELIZA PARK', nameKo: '박지혜', group: 'choir', grade: 4, gender: 'F', dob: '2017-04-12', parent: 'Jennifer Park', phone: '(323) 807-0865', email: 'john_jen2013@yahoo.com' },
    { id: 'hos18', nameEn: 'CHIARA KIM', nameKo: '김인애', group: 'choir', grade: 4, gender: 'F', dob: '2016-12-04', parent: 'Hailey Kim', phone: '(858) 210-1106', email: 'invu1023@gmail.com', siblings: 'Aurora, Chiara, Cara Kim' },
    { id: 'hos19', nameEn: 'EVELYN LEE', nameKo: '이현지', group: 'choir', grade: 4, gender: 'F', dob: '2017-02-08', parent: 'Jihye Lee', phone: '(551) 574-7565', email: 'amyjh09@gmail.com', lunchFall: '2025-08-03', lunchSpring: '2026-03-29', siblings: 'Madeline, Evelyn, Addison Lee' },
    { id: 'hos20', nameEn: 'RYAN AHN', nameKo: '안상빈', group: 'choir', grade: 5, gender: 'M', dob: '2016-03-09', parent: 'Hana Ryu', phone: '(714) 737-7404', email: 'qthana1004@gmail.com', lunchFall: '2025-08-31', lunchSpring: '2026-04-05', siblings: 'Ryan, Jacey Ahn' },
    { id: 'hos21', nameEn: 'ADDISON LEE', nameKo: '이윤지', group: 'choir', grade: 6, gender: 'F', dob: '2015-04-23', parent: 'Jihye Lee', phone: '(551) 574-7565', email: 'amyjh09@gmail.com', lunchFall: '2025-08-03', lunchSpring: '2026-03-29', siblings: 'Madeline, Evelyn, Addison Lee' },
    { id: 'hos22', nameEn: 'AILEEN KANG', nameKo: '강소율', group: 'choir', grade: 6, gender: 'F', dob: '2015-12-16', parent: 'Bomi Park', phone: '(714) 336-3640', email: 'pianobomi@hotmail.com', siblings: 'Cameron, Aileen Kang' },
    { id: 'hos23', nameEn: 'AUDREY JUNG', nameKo: '정아연', group: 'choir', grade: 6, gender: 'F', dob: '2014-11-24', parent: 'Seul Kee Noh', phone: '(310) 972-8408', email: 'futureglory023@gmail.com', lunchFall: '2025-07-20' },
    { id: 'hos24', nameEn: 'GWEN KIM', nameKo: '김채원', group: 'choir', grade: 6, gender: 'F', dob: '2015-08-05', parent: 'Susun Kim', phone: '(310) 744-5009', email: 'nssun47@hotmail.com', lunchFall: '2025-11-16', lunchSpring: '2026-04-19' },
    { id: 'hos25', nameEn: 'JOELLE SHINTOKKO', nameKo: '신태희', group: 'choir', grade: 6, gender: 'F', dob: '2015-08-07', parent: 'David Shin/ Bona Tokko', phone: '(310) 339-7209', email: 'tbonbonita@gmail.com', lunchFall: '2025-11-02', lunchSpring: '2026-03-15', siblings: 'Joelle, Joshua Shintokko' },
    { id: 'hos26', nameEn: 'CARA KIM', nameKo: '김인영', group: 'choir', grade: 6, gender: 'F', dob: '2015-04-03', parent: 'Hailey Kim', phone: '(858) 210-1106', email: 'invu1023@gmail.com', lunchFall: '2025-07-20', lunchSpring: '2026-01-18', siblings: 'Aurora, Chiara, Cara Kim' },
    { id: 'hos27', nameEn: 'ISELLE PARK', nameKo: '박지은', group: 'choir', grade: 6, gender: 'F', dob: '2015-03-05', parent: 'Jennifer Park', phone: '(323) 807-0865', email: 'john_jen2013@yahoo.com', lunchFall: '2025-12-21' },
    { id: 'hos28', nameEn: 'AIDEN CHOI', nameKo: '최예현', group: 'choir', grade: 7, gender: 'M', dob: '2014-04-02', parent: 'Hyoseon Bang', phone: '(562) 549-0170', email: 'gytjs2266@gmail.com', lunchFall: '2025-11-02', lunchSpring: '2026-05-03' },
    { id: 'hos29', nameEn: 'JACEY AHN', nameKo: '안다예', group: 'choir', grade: 7, gender: 'F', dob: '2014-03-15', parent: 'Hana Ryu', phone: '(714) 737-7404', email: 'qthana1004@gmail.com', lunchFall: '2025-08-31', lunchSpring: '2026-04-05', siblings: 'Ryan, Jacey Ahn' },
    { id: 'hos30', nameEn: 'JACOB HAN', nameKo: '한준희', group: 'choir', grade: 7, gender: 'M', dob: '2014-07-17', parent: 'Miyeon Kim', phone: '(714) 791-8695', email: 'mook1127@gmail.com', lunchFall: '2025-11-02', lunchSpring: '2026-05-17', siblings: 'Jason, Jacob Han' },
    { id: 'hos31', nameEn: 'JUSTIN SHIN', nameKo: '신재민', group: 'choir', grade: 7, gender: 'M', dob: '2013-10-30', parent: '김은혜', phone: '(323) 229-5871', email: 'ehk1979@gmail.com' },
  ];

  /* ── 2026 가을 ~ 2027 봄 연습·행사 일정 + 간식 당번 (「Snack Sign Up」 시트) ── */
  var SNACK_SEED = [
    { date: '2026-08-16', event: 'practice', menu: 'Chicken', v1: 'Jihye Lee (Addison, Evelyn, Madeline)', v2: 'Hailey Kim (Arora, Chiara, Cara)' },
    { date: '2026-08-30', event: 'practice', menu: 'Panda Express', v1: 'Hyoseon Bang (Aiden Choi)', v2: '김은혜 (Justin Shin)' },
    { date: '2026-09-20', event: 'practice', menu: 'Pizza', v1: 'Jayne (Abigail)', v2: 'Miyeon Kim (Jacob/ Jason Han)' },
    { date: '2026-10-04', event: 'practice', menu: 'Chicken', v1: 'Hana Ryu (Jacey, Ryan)', v2: '박여경 (Benjamin)' },
    { date: '2026-10-18', event: 'practice', menu: 'Panda Express', v1: 'Susun Kim ( Kywan, Gwen)', v2: 'Seul Kee Noh (Audrey)' },
    { date: '2026-11-01', event: 'practice', menu: 'Chicken', v1: 'Bona Tokko (Joelle)', v2: 'OPEN' },
    { date: '2026-11-15', event: 'practice', menu: 'Pizza', v1: 'Chloe (Hwawon, Juwon)', v2: '' },
    { date: '2026-11-29', event: 'practice', menu: 'Thanksgiving Theme', v1: 'OPEN', v2: 'OPEN' },
    { date: '2026-12-06', event: 'practice', menu: 'Panda Express', v1: 'Hannah Kang (Aubrey S)', v2: 'Naery Cho (Gia)' },
    { date: '2026-12-13', event: 'cantata', menu: 'Chicken', v1: 'OPEN', v2: 'OPEN' },
    { date: '2026-12-20', event: 'practice', menu: 'Kimbap', v1: '김혜지 (Zoey & Elaine)', v2: '이현경 (Gio)' },
    { date: '2026-12-25', event: 'xmas', menu: 'Nugget', v1: 'OPEN', v2: 'OPEN' },
    { date: '2027-01-17', event: 'practice', menu: 'Chicken', v1: 'Miyeon Kim (Jacob/ Jason Han)', v2: 'Bona Tokko (Joelle)' },
    { date: '2027-01-31', event: 'practice', menu: 'Panda Express', v1: 'Naery Cho (Gia)', v2: 'Hannah Kang (Aubrey S)' },
    { date: '2027-02-07', event: 'practice', menu: 'Nugget / Snack / Juice', v1: 'OPEN', v2: 'OPEN' },
    { date: '2027-02-13', event: 'extra', menu: 'Spring Theme', v1: 'OPEN', v2: 'OPEN' },
    { date: '2027-02-20', event: 'dress', menu: 'Chicken', v1: 'OPEN', v2: 'OPEN' },
    { date: '2027-02-21', event: 'concert', menu: 'Panda Express', v1: 'Hyoseon Bang (Aiden Choi)', v2: '김은혜 (Justin Shin)' },
    { date: '2027-03-07', event: 'practice', menu: 'Pizza', v1: 'Hana Ryu (Jacey, Ryan)', v2: '박여경 (Benjamin)' },
    { date: '2027-03-21', event: 'palm', menu: 'Simple Snack / Juice', v1: 'Jayne (Abigail)', v2: 'OPEN' },
    { date: '2027-04-04', event: 'practice', menu: 'Chicken', v1: '김혜지 (Zoey & Elaine)', v2: 'OPEN' },
    { date: '2027-04-18', event: 'practice', menu: 'Chicken', v1: 'Susun Kim ( Kywan, Gwen)', v2: 'Seul Kee Noh (Audrey)' },
    { date: '2027-05-02', event: 'practice', menu: 'Panda Express', v1: '이현경 (Gio)', v2: 'OPEN' },
    { date: '2027-05-16', event: 'practice', menu: 'Chicken', v1: 'Jihye Lee (Addison, Evelyn, Madeline)', v2: 'Hailey Kim (Arora, Chiara, Cara)' },
  ];

  /* ── 학부모회(PTA) 안내 ── */
  var PTA_INFO = {
    leaders: [
      { roleKo: '담당 장로', roleEn: 'Elder', nameKo: '황경원 장로님', nameEn: 'Elder Kyungwon Hwang' },
      { roleKo: '단장', roleEn: 'Director', nameKo: '이지준 장로님', nameEn: 'Elder Jijun Lee' },
      { roleKo: '지휘', roleEn: 'Conductor', nameKo: '박보미 전도사님 (714-336-3640)', nameEn: 'Min. Bomi Park (714-336-3640)' },
      { roleKo: '지휘', roleEn: 'Conductor', nameKo: '강성진 전도사님', nameEn: 'Min. Sungjin Kang' },
      { roleKo: '반주', roleEn: 'Accompanist', nameKo: '유미영 사모님', nameEn: 'Mrs. Miyoung Ryu' },
      { roleKo: '호산나 맘팀', roleEn: 'Hosanna Moms', nameKo: '김미연 집사님 (광고·간식)', nameEn: 'Deaconess Miyeon Kim (PR · Snack)' },
      { roleKo: '호산나 맘팀', roleEn: 'Hosanna Moms', nameKo: '독고보나 집사님 (디자인)', nameEn: 'Deaconess Bona Tokko (Design)' },
      { roleKo: 'CPCYO 맘팀', roleEn: 'CPCYO Moms', nameKo: '노슬기 집사님 (총무) · 헤일리 김 집사님 · 류하나 집사님 · 김수선 집사님', nameEn: 'Deaconess Seulgi Noh (Coordinator) · Hailey Kim · Hana Ryu · Susun Kim' },
      { roleKo: 'CPCYO 선생님', roleEn: 'CPCYO Teachers', nameKo: 'Vn. 윤진영 · 한은혜 · Vc 유승민 · Fl. 박율기 · Cla. Alex Parlee', nameEn: 'Vn. Jinyoung Yoon · Eunhye Han · Vc Seungmin Yu · Fl. Yulgi Park · Cla. Alex Parlee' },
    ],
    events: [
      { date: '2026-08-02', ko: 'CPCYP Mini Concert · 호산나 첫 연습', en: 'CPCYP Mini Concert · First Hosanna practice', noteKo: '', noteEn: '' },
      { date: '2026-08-16', ko: '26-27 호산나 유니폼 사이즈 확인 · 작아진 유니폼·신발 나누기', en: 'Uniform size check · pass down outgrown uniforms & shoes', noteKo: '', noteEn: '' },
      { date: '2026-09-20', ko: '사진 촬영 (호산나 + CPCYO)', en: 'Photo day (Hosanna + CPCYO)', noteKo: '개인·그룹 샷 동시 진행', noteEn: 'individual & group shots' },
      { date: '2026-12-13', ko: '크리스마스 칸타타 (TBD)', en: 'Christmas Cantata (TBD)', noteKo: '', noteEn: '' },
      { date: '2026-12-25', ko: '성탄절 예배 특송', en: 'Christmas Day service anthem', noteKo: '호산나만', noteEn: 'Hosanna only' },
      { date: '2027-02-21', ko: '호산나 · CPCYO 제3회 정기연주회 (Sounds of Music)', en: '3rd Annual Concert (Sounds of Music)', noteKo: '전날 리허설에 학부모 발런티어 모두 참석', noteEn: 'all parent volunteers at the dress rehearsal' },
      { date: '2027-03-21', ko: '종려주일 찬양', en: 'Palm Sunday praise', noteKo: '호산나만', noteEn: 'Hosanna only' },
      { date: '2027-05-16', ko: '호산나 마지막 연습', en: 'Last Hosanna practice', noteKo: '', noteEn: '' },
    ],
    notes: [
      { ko: '개인 보면대(Music Stand)를 준비하고 바인더에 이름을 적고 곡마다 레이블링을 해 옵니다.', en: 'Bring your own music stand, write your name on the binder, and label each piece.' },
      { ko: '첫 연습 이후 추가되는 찬양곡 악보는 카톡방 공지 후 각자 집에서 출력해 가져옵니다.', en: 'Scores added after the first practice are announced in the KakaoTalk room; print them at home and bring them.' },
      { ko: '일정과 관련된 자세한 안내는 카톡방 공지를 참고해 주세요.', en: 'Check the KakaoTalk room for details on the schedule.' },
      { ko: 'CPCYO 악기 대여비 Violin $200 · Flute/Clarinet $200, Tuition $80.', en: 'CPCYO instrument rental: Violin $200 · Flute/Clarinet $200, Tuition $80.' },
    ],
    snackGuide: [
      { ko: '호산나 — 한 학기에 한 번, 두 분이 함께 준비합니다.', en: 'Hosanna — each family cooks once a semester; two families together.' },
      { ko: '각 연습 시 담당 부모님은 배식·정리 후 연습시간 동안 아이들 케어를 도와주세요.', en: 'On your day, serve, clean up, then help watch the children during practice.' },
      { ko: 'CPCYO — 오케스트라 팀에서 연습 간식을 도와줍니다. (간식비 교회 제공)', en: 'CPCYO — the orchestra team helps with practice snacks (provided by the church).' },
      { ko: '음료는 필수, 과일·과자는 선택입니다. OPEN 은 아직 당번이 비어 있다는 뜻입니다.', en: 'Drinks are required; fruit/snacks optional. OPEN means the slot is still empty.' },
    ],
    policy: [
      { ko: '모든 학생은 선생님·친구들과 좋고 존중하는 관계를 유지합니다.', en: 'All students keep a good, respectful relationship with teachers and friends.' },
      { ko: '욕설이나 폭력은 어떤 상황에서도 허용되지 않습니다.', en: 'Profanity or violence is not allowed under any circumstances.' },
      { ko: '시간을 지킵니다.', en: 'Being on time is required.' },
      { ko: '결석할 때는 미리 지휘자에게 알립니다.', en: 'Give the director prior notice for any absence.' },
      { ko: '지속적인 결석·지각·참여 부족, 관계 유지 실패 시 정지(Suspension) 정책이 적용됩니다.', en: 'Suspension policy applies for constant absence or tardiness, lack of participation, or failing to keep good relationships.' },
    ],
  };

  /* ── 상태 ─────────────────────────────────────────────── */
  var state = loadState();
  var editing = { member: null, snack: null, song: null };
  var confirmAction = null;
  var localAudio = {};       /* songId -> objectURL (이번 화면에서만) */
  var pendingLocal = null;   /* 새로 고른 로컬 오디오 */
  var importText = '';

  /* ── 작은 도구들 ──────────────────────────────────────── */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function T(key, vars) {
    var e = I18N[key];
    var s = e ? (e[state.lang] || e.ko) : key;
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
  }
  function uid() { return 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function deptOf(m) { return m && m.group === 'orchestra' ? 'orchestra' : 'choir'; }
  function groupLabel(g) { return T(g === 'orchestra' ? 'group.orchestra' : 'group.choir'); }
  function partLabel(p) {
    if (!p) return '';
    if (state.lang === 'en') return p;
    var l = PART_LABELS[p];
    return l ? l.ko : p;
  }
  function gradeLabel(g) {
    var n = parseInt(g, 10);
    if (!n) return '';
    if (state.lang === 'en') {
      var mod100 = n % 100, mod10 = n % 10;
      var suf = (mod100 > 10 && mod100 < 14) ? 'th' : (mod10 === 1 ? 'st' : mod10 === 2 ? 'nd' : mod10 === 3 ? 'rd' : 'th');
      return n + suf;
    }
    return n + '학년';
  }
  function genderLabel(g) {
    if (g === 'M') return T('gender.m');
    if (g === 'F') return T('gender.f');
    return '';
  }
  function fmtBirth(s) {
    if (!s) return '';
    var p = String(s).split('-');
    if (p.length < 3) return s;
    if (state.lang === 'en') {
      var Mo = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return (Mo[+p[1] - 1] || p[1]) + ' ' + (+p[2]) + ', ' + p[0];
    }
    return p[0] + '년 ' + (+p[1]) + '월 ' + (+p[2]) + '일';
  }
  function fmtDot(s) { return s ? String(s).replace(/-/g, '.') : ''; }
  function noteLabel(p) {
    var n = (p && p.note) ? String(p.note) : '';
    if (n.indexOf('event:') === 0) return T('event.' + n.slice(6));
    return n;
  }

  /* 이 기기에서 지난번에 들어간 부서 */
  function lastDept() {
    try { var v = localStorage.getItem(LS_DEPT); return v === 'orchestra' || v === 'choir' ? v : ''; } catch (e) { return ''; }
  }
  function rememberDept(g) {
    try { localStorage.setItem(LS_DEPT, g); } catch (e) {}
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function isoDate(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function todayISO() { var d = new Date(); d.setHours(12, 0, 0, 0); return isoDate(d); }
  function fmtDate(s) {
    if (!s) return '';
    var p = s.split('-');
    var d = new Date(+p[0], +p[1] - 1, +p[2], 12, 0, 0);
    try {
      return new Intl.DateTimeFormat(state.lang === 'en' ? 'en-US' : 'ko-KR',
        { month: 'short', day: 'numeric', weekday: 'short' }).format(d);
    } catch (e) { return s; }
  }
  function telHref(p) { return 'tel:' + String(p || '').replace(/[^0-9+]/g, ''); }
  function smsHref(p) { return 'sms:' + String(p || '').replace(/[^0-9+]/g, ''); }
  function mapHref(a) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(a); }
  function ytId(u) {
    if (!u) return '';
    var s = String(u).trim();
    var m = s.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/|v\/))([A-Za-z0-9_-]{6,})/);
    if (m) return m[1];
    if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
    return '';
  }

  /* ── 저장/불러오기 ────────────────────────────────────── */
  function cloneRoster() {
    return ROSTER.map(function (m) {
      var o = {};
      Object.keys(m).forEach(function (k) { o[k] = m[k]; });
      return o;
    });
  }

  function schedulePractices() {
    return SNACK_SEED.map(function (s) {
      return { id: 'p' + s.date, date: s.date, note: 'event:' + s.event };
    });
  }

  function seedSnacks(practices) {
    var byDate = {};
    SNACK_SEED.forEach(function (s) { byDate[s.date] = s; });
    return practices.map(function (p) {
      var s = byDate[p.date];
      if (!s) return null;
      return {
        id: 's' + s.date, practiceId: p.id, group: 'choir',
        family: s.v1, family2: s.v2, menu: s.menu, done: false
      };
    }).filter(Boolean);
  }

  function defaultState() {
    var practices = schedulePractices();
    return {
      lang: 'ko',
      tab: 'members',
      dept: '',
      group: 'all',
      practiceId: '',
      members: cloneRoster(),
      practices: practices,
      attendance: {},
      snacks: seedSnacks(practices),
      songs: []
    };
  }

  /* 이전 버전(v1·v2)의 예시 단원과 임시 연습일을 실제 명부로 바꾼다.
     사용자가 직접 넣거나 고친 단원·출결은 지우지 않는다. */
  function migrate(out, fromVersion) {
    if (fromVersion >= DATA_VERSION) return;
    didMigrate = true;

    /* 1) 예시 단원 제거 + 실제 명부 추가 (이름이 같은 단원은 건너뜀) */
    var sampleIds = {};
    out.members.forEach(function (m) { if (m.sample) sampleIds[m.id] = 1; });
    var haveNames = {};
    out.members.forEach(function (m) {
      if (!m.sample) haveNames[String(m.nameEn || m.nameKo || '').toLowerCase()] = 1;
    });
    out.members = out.members.filter(function (m) { return !m.sample; })
      .concat(cloneRoster().filter(function (m) {
        return !haveNames[String(m.nameEn || m.nameKo || '').toLowerCase()];
      }));

    /* 2) 사라진 예시 단원의 출결 기록 정리 */
    Object.keys(out.attendance).forEach(function (pid) {
      var day = out.attendance[pid];
      if (!day) return;
      Object.keys(day).forEach(function (mid) { if (sampleIds[mid]) delete day[mid]; });
    });

    /* 3) 연습일: 출결 기록이 있는 날짜는 그대로 두고, 나머지는 실제 일정으로 */
    var kept = [], keptDates = {}, oldByDate = {};
    out.practices.forEach(function (p) {
      oldByDate[p.date] = p;
      var day = out.attendance[p.id];
      if (day && Object.keys(day).length) { kept.push(p); keptDates[p.date] = 1; }
    });
    var fresh = schedulePractices().map(function (p) {
      var old = oldByDate[p.date];
      if (!old) return p;
      return { id: old.id, date: old.date, note: old.note || p.note };
    });
    kept.forEach(function (p) {
      if (!fresh.some(function (q) { return q.date === p.date; })) fresh.push(p);
    });
    out.practices = fresh.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });

    /* 4) 간식 당번: 실제 일정에 아직 없는 날짜만 채운다(직접 고친 항목은 유지) */
    var validPid = {};
    out.practices.forEach(function (p) { validPid[p.id] = 1; });
    out.snacks = out.snacks.filter(function (s) { return validPid[s.practiceId]; });
    var haveSnack = {};
    out.snacks.forEach(function (s) { haveSnack[s.practiceId] = 1; });
    seedSnacks(out.practices).forEach(function (s) {
      if (!haveSnack[s.practiceId]) out.snacks.push(s);
    });

    out.practiceId = '';
    try { localStorage.removeItem('hosanna_samples'); } catch (e) {}
  }

  function loadState() {
    var base = defaultState();
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (!raw) return base;
      var d = JSON.parse(raw);
      if (!d || typeof d !== 'object') return base;
      var out = {
        lang: d.lang === 'en' ? 'en' : 'ko',
        tab: ['members', 'attendance', 'snack', 'audio', 'info'].indexOf(d.tab) >= 0 ? d.tab : 'members',
        dept: d.dept === 'choir' || d.dept === 'orchestra' ? d.dept : '',
        group: ['all', 'choir', 'orchestra'].indexOf(d.group) >= 0 ? d.group : 'all',
        practiceId: d.practiceId || '',
        members: Array.isArray(d.members) ? d.members : base.members,
        practices: Array.isArray(d.practices) ? d.practices : base.practices,
        attendance: (d.attendance && typeof d.attendance === 'object') ? d.attendance : {},
        snacks: Array.isArray(d.snacks) ? d.snacks : [],
        songs: Array.isArray(d.songs) ? d.songs : []
      };
      migrate(out, d.version || 0);
      return out;
    } catch (e) { return base; }
  }

  function save() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify({
        version: DATA_VERSION,
        lang: state.lang, tab: state.tab, dept: state.dept, group: state.group, practiceId: state.practiceId,
        members: state.members, practices: state.practices,
        attendance: state.attendance, snacks: state.snacks, songs: state.songs
      }));
    } catch (e) { /* 저장 공간이 없으면 조용히 넘어감 */ }
  }

  /* ── 공통 UI ──────────────────────────────────────────── */
  function applyI18n() {
    document.documentElement.lang = state.lang;
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      el.textContent = T(el.getAttribute('data-i18n'));
    });
    document.querySelectorAll('[data-i18n-ph]').forEach(function (el) {
      el.setAttribute('placeholder', T(el.getAttribute('data-i18n-ph')));
    });
    document.querySelectorAll('[data-i18n-aria]').forEach(function (el) {
      el.setAttribute('aria-label', T(el.getAttribute('data-i18n-aria')));
    });
    /* 다른 언어로 함께 보여 주는 보조 줄 (게이트 카드의 영문/한글) */
    document.querySelectorAll('[data-alt-i18n]').forEach(function (el) {
      var e = I18N[el.getAttribute('data-alt-i18n')];
      if (e) el.textContent = e[state.lang === 'en' ? 'ko' : 'en'] || '';
    });
    document.querySelectorAll('.lang button').forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-lang') === state.lang ? 'true' : 'false');
    });
    fillGroupSelect();
  }

  function toast(msg) {
    var t = $('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('on'); }, 2400);
  }

  function openModal(id) {
    var m = $(id);
    if (!m) return;
    m.hidden = false;
    document.body.classList.add('modal-open');
    var f = m.querySelector('input:not([type="hidden"]):not([type="file"]), select, textarea');
    if (f) setTimeout(function () { try { f.focus(); } catch (e) {} }, 60);
  }
  function closeModal(id) {
    var m = $(id);
    if (m) m.hidden = true;
    if (!document.querySelector('.modal:not([hidden])')) document.body.classList.remove('modal-open');
  }
  function closeTopModal() {
    var open = document.querySelectorAll('.modal:not([hidden])');
    if (open.length) closeModal(open[open.length - 1].id);
  }

  function openConfirm(title, msg, okLabel, cb) {
    $('confirmTitle').textContent = title;
    $('confirmMsg').textContent = msg;
    $('confirmOk').textContent = okLabel || T('act.delete');
    confirmAction = cb;
    openModal('confirmModal');
  }

  /* ── 탭 ───────────────────────────────────────────────── */
  function setTab(tab) {
    state.tab = tab;
    document.querySelectorAll('.tab').forEach(function (b) {
      var on = b.getAttribute('data-tab') === tab;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });
    ['members', 'attendance', 'snack', 'audio', 'info'].forEach(function (t) {
      var p = $('panel-' + t);
      if (p) p.hidden = t !== tab;
    });
    save();
    if (tab === 'attendance') renderAttendance();
    if (tab === 'snack') renderSnacks();
    if (tab === 'audio') renderSongs();
    if (tab === 'info') renderInfo();
    if (tab === 'members') renderMembers();
  }

  /* ── 명부 ─────────────────────────────────────────────── */
  function memberName(m) {
    if (state.lang === 'en') return (m.nameEn || m.nameKo || '').trim();
    return (m.nameKo || m.nameEn || '').trim();
  }
  function altName(m) {
    var a = state.lang === 'en' ? m.nameKo : m.nameEn;
    if (!a) return '';
    return a.trim() === memberName(m) ? '' : a.trim();
  }
  function initial(m) { var n = memberName(m); return n ? n.charAt(0).toUpperCase() : '·'; }

  /* ── 부서(찬양대 / 오케스트라) 기준 ──────────────────── */
  function inDept(g) { return !g || g === 'common' || g === state.dept; }
  function deptMembers() {
    if (!state.dept) return state.members.slice();
    return state.members.filter(function (m) { return deptOf(m) === state.dept; });
  }
  function deptSongs() {
    return state.songs.filter(function (s) { return inDept(s.group); });
  }
  function deptSnacks(pid) {
    return state.snacks.filter(function (s) {
      if (pid && s.practiceId !== pid) return false;
      return inDept(s.group);
    });
  }

  function filteredMembers() {
    var q = ($('memberSearch') ? $('memberSearch').value : '').trim().toLowerCase();
    return deptMembers().filter(function (m) {
      if (!q) return true;
      var hay = [m.nameKo, m.nameEn, m.parent, m.phone, m.part, m.memo, m.address, m.email,
        m.grade, gradeLabel(m.grade), m.dob, m.siblings, m.lunchFall, m.lunchSpring,
        genderLabel(m.gender), groupLabel(m.group)].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }

  function renderMembers() {
    var mine = deptMembers();
    var g = state.dept || 'choir';

    $('memberCount').innerHTML = T('members.count', { g: groupLabel(g), n: mine.length })
      .replace(/(\d+)/g, '<b>$1</b>');

    $('sampleNotice').hidden = !mine.some(function (m) { return m.sample; });

    var list = filteredMembers();
    var box = $('memberList');

    if (!mine.length) {
      box.innerHTML = '<div class="empty"><span class="big" aria-hidden="true">' + (g === 'orchestra' ? '🎻' : '🎵') + '</span><strong>' + esc(T('members.emptyTitle')) +
        '</strong><br>' + esc(T('members.emptyBody')) +
        '<br><button type="button" class="btn gold" style="margin-top:12px" data-add-member>＋ ' + esc(T('members.add')) + '</button></div>';
      return;
    }
    if (!list.length) {
      box.innerHTML = '<div class="empty">' + esc(T('members.emptySearch')) + '</div>';
      return;
    }

    box.innerHTML = list.map(function (m) {
      var isOrch = m.group === 'orchestra';
      var rows = '';
      if (m.parent) rows += '<div class="row"><span class="k">' + esc(T('label.parent')) + '</span><span class="v">' + esc(m.parent) + '</span></div>';
      if (m.phone) rows += '<div class="row"><span class="k">' + esc(T('label.phone')) + '</span><span class="v"><a class="ph" href="' + esc(telHref(m.phone)) + '">' + esc(m.phone) + '</a></span></div>';
      var gradeTxt = [gradeLabel(m.grade), genderLabel(m.gender)].filter(Boolean).join(' · ');
      if (gradeTxt) rows += '<div class="row"><span class="k">' + esc(T('label.grade')) + '</span><span class="v">' + esc(gradeTxt) + '</span></div>';
      if (m.dob) rows += '<div class="row"><span class="k">' + esc(T('label.dob')) + '</span><span class="v">' + esc(fmtBirth(m.dob)) + '</span></div>';
      if (m.email) rows += '<div class="row"><span class="k">' + esc(T('label.email')) + '</span><span class="v"><a class="ph" href="mailto:' + esc(m.email) + '">' + esc(m.email) + '</a></span></div>';
      if (m.address) rows += '<div class="row"><span class="k">' + esc(T('label.address')) + '</span><span class="v"><a class="map" href="' + esc(mapHref(m.address)) + '" target="_blank" rel="noopener">' + esc(m.address) + '</a></span></div>';
      var lunchTxt = [fmtDot(m.lunchFall), fmtDot(m.lunchSpring)].filter(Boolean).join(' · ');
      if (lunchTxt) rows += '<div class="row"><span class="k">' + esc(T('label.lunch')) + '</span><span class="v">' + esc(lunchTxt) + '</span></div>';
      if (m.siblings) rows += '<div class="row"><span class="k">' + esc(T('label.siblings')) + '</span><span class="v">' + esc(m.siblings) + '</span></div>';
      if (m.memo) rows += '<div class="row"><span class="k">' + esc(T('label.memo')) + '</span><span class="v memo">' + esc(m.memo) + '</span></div>';

      return '<article class="member" data-id="' + esc(m.id) + '">' +
        '<div class="avatar' + (isOrch ? ' orchestra' : '') + '" aria-hidden="true">' + esc(initial(m)) + '</div>' +
        '<div style="min-width:0">' +
          '<div class="m-name"><strong>' + esc(memberName(m)) + '</strong>' +
            (altName(m) ? '<span class="alt">' + esc(altName(m)) + '</span>' : '') +
            '<span class="tag ' + (isOrch ? 'orchestra' : 'choir') + '">' + esc(groupLabel(m.group)) + '</span>' +
            (m.part ? '<span class="tag part">' + esc(partLabel(m.part)) + '</span>' : '') +
            (m.sample ? '<span class="tag sample">' + esc(T('sample.badge')) + '</span>' : '') +
          '</div>' +
          (rows ? '<div class="meta">' + rows + '</div>' : '') +
        '</div>' +
        '<div class="m-actions">' +
          (m.phone ? '<a class="btn tiny ghost" href="' + esc(telHref(m.phone)) + '">📞 ' + esc(T('act.call')) + '</a>' : '') +
          (m.phone ? '<a class="btn tiny ghost" href="' + esc(smsHref(m.phone)) + '">💬 ' + esc(T('act.sms')) + '</a>' : '') +
          '<button type="button" class="btn tiny ghost" data-act="edit">✏️ ' + esc(T('act.edit')) + '</button>' +
          '<button type="button" class="btn tiny danger" data-act="del">🗑 ' + esc(T('act.delete')) + '</button>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  function openMemberForm(id) {
    editing.member = id || null;
    var m = id ? state.members.filter(function (x) { return x.id === id; })[0] : null;
    $('memberModalTitle').textContent = m ? T('form.editMember') : T('form.addMember');
    $('fNameKo').value = m ? (m.nameKo || '') : '';
    $('fNameEn').value = m ? (m.nameEn || '') : '';
    $('fGroup').value = m ? (m.group === 'orchestra' ? 'orchestra' : 'choir') : (state.dept || 'choir');
    $('fPart').value = m ? (m.part || '') : '';
    $('fParent').value = m ? (m.parent || '') : '';
    $('fAddress').value = m ? (m.address || '') : '';
    $('fPhone').value = m ? (m.phone || '') : '';
    $('fGrade').value = (m && m.grade) ? m.grade : '';
    $('fGender').value = m && (m.gender === 'M' || m.gender === 'F') ? m.gender : '';
    $('fDob').value = m ? (m.dob || '') : '';
    $('fEmail').value = m ? (m.email || '') : '';
    $('fMemo').value = m ? (m.memo || '') : '';
    $('memberErr').textContent = '';
    updatePartList();
    openModal('memberModal');
  }

  function partsFor(g) {
    var used = {};
    state.members.forEach(function (m) { if (m.part) used[m.part] = 1; });
    return PARTS[g === 'orchestra' ? 'orchestra' : 'choir'].concat(Object.keys(used))
      .filter(function (v, i, a) { return a.indexOf(v) === i; });
  }

  function fillPartPick(datalistId, chipsId, inputId, g) {
    var sel = g === 'orchestra' ? 'orchestra' : 'choir';
    var dl = $(datalistId);
    if (dl) {
      dl.innerHTML = partsFor(sel).map(function (p) {
        return '<option value="' + esc(p) + '">' + esc(partLabel(p)) + '</option>';
      }).join('');
    }
    var box = $(chipsId);
    if (box) {
      var input = $(inputId);
      var cur = input ? input.value.trim() : '';
      box.innerHTML = PARTS[sel].map(function (p) {
        return '<button type="button" class="pchip" data-part="' + esc(p) + '" aria-pressed="' +
          (cur === p ? 'true' : 'false') + '">' + esc(partLabel(p)) + '</button>';
      }).join('');
    }
    var inp = $(inputId);
    if (inp) inp.setAttribute('placeholder', sel === 'orchestra' ? 'Violin / Cello' : 'Soprano / Alto');
  }

  function updatePartList() { fillPartPick('partList', 'partChips', 'fPart', $('fGroup').value); }
  function updateSongPartList() { fillPartPick('partList', 'sgPartChips', 'sgPart', $('sgGroup').value); }

  function updateParentList() {
    var seen = {};
    state.members.forEach(function (m) { if (m.parent) seen[m.parent] = 1; });
    $('parentList').innerHTML = Object.keys(seen).map(function (p) { return '<option value="' + esc(p) + '"></option>'; }).join('');
  }

  function fillGroupSelect() {
    var sel = $('fGroup');
    if (!sel) return;
    var v = sel.value || 'choir';
    sel.innerHTML = '<option value="choir">' + esc(T('group.choirFull')) + '</option>' +
                    '<option value="orchestra">' + esc(T('group.orchFull')) + '</option>';
    sel.value = v;
  }

  /* 간식·음원처럼 공통이 되는 항목의 부서 선택 */
  function fillGroupPick(sel, current) {
    if (!sel) return;
    var v = current;
    sel.innerHTML = '<option value="choir">' + esc(T('group.choirFull')) + '</option>' +
                    '<option value="orchestra">' + esc(T('group.orchFull')) + '</option>' +
                    '<option value="common">' + esc(T('group.common')) + '</option>';
    sel.value = (v === 'orchestra' || v === 'common') ? v : 'choir';
  }

  function saveMember(e) {
    e.preventDefault();
    var data = {
      nameKo: $('fNameKo').value.trim(),
      nameEn: $('fNameEn').value.trim(),
      group: $('fGroup').value === 'orchestra' ? 'orchestra' : 'choir',
      part: $('fPart').value.trim(),
      parent: $('fParent').value.trim(),
      address: $('fAddress').value.trim(),
      phone: $('fPhone').value.trim(),
      grade: parseInt($('fGrade').value, 10) || 0,
      gender: $('fGender').value === 'M' ? 'M' : ($('fGender').value === 'F' ? 'F' : ''),
      dob: $('fDob').value || '',
      email: $('fEmail').value.trim(),
      memo: $('fMemo').value.trim()
    };
    if (!data.nameKo && !data.nameEn) { $('memberErr').textContent = T('err.name'); return; }
    if (editing.member) {
      state.members = state.members.map(function (m) {
        if (m.id !== editing.member) return m;
        var keep = { id: m.id, sample: m.sample };
        return Object.assign({}, m, data, keep);
      });
    } else {
      state.members.push(Object.assign({ id: uid() }, data));
    }
    save();
    closeModal('memberModal');
    renderMembers();
    updateParentList();
    toast(data.group !== state.dept ? T('toast.moved', { g: groupLabel(data.group) }) : T('toast.saved'));
  }

  function deleteMember(id) {
    var m = state.members.filter(function (x) { return x.id === id; })[0];
    if (!m) return;
    openConfirm(T('members.deleteTitle') + ' · ' + memberName(m), T('members.deleteMsg'), T('act.delete'), function () {
      state.members = state.members.filter(function (x) { return x.id !== id; });
      Object.keys(state.attendance).forEach(function (pid) {
        if (state.attendance[pid]) delete state.attendance[pid][id];
      });
      save(); renderMembers(); renderAttendance(); renderSnacks();
      toast(T('toast.deleted'));
    });
  }

  /* ── 출결 ─────────────────────────────────────────────── */
  function sortedPractices() {
    return state.practices.slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
  }
  function currentPractice() {
    var ps = sortedPractices();
    if (!ps.length) return null;
    var found = ps.filter(function (p) { return p.id === state.practiceId; })[0];
    if (found) return found;
    var t = todayISO();
    var next = ps.filter(function (p) { return p.date >= t; })[0] || ps[ps.length - 1];
    state.practiceId = next.id;
    return next;
  }
  function attRecord(pid, mid) {
    var day = state.attendance[pid];
    return (day && day[mid]) || {};
  }
  function setAtt(pid, mid, key, val) {
    if (!state.attendance[pid]) state.attendance[pid] = {};
    if (!state.attendance[pid][mid]) state.attendance[pid][mid] = {};
    state.attendance[pid][mid][key] = val;
    save();
  }

  function renderAttendance() {
    var ps = sortedPractices();
    var cur = currentPractice();
    var chips = $('dateChips');

    if (!ps.length) {
      chips.innerHTML = '<span class="count" style="margin:6px 0">' + esc(T('att.noPractice')) + '</span>';
    } else {
      chips.innerHTML = ps.map(function (p) {
        var on = cur && p.id === cur.id;
        return '<button type="button" class="dchip" data-pid="' + esc(p.id) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
          '<span>' + esc(fmtDate(p.date)) + '</span>' +
          '<span class="d-sub">' + esc(noteLabel(p) || T('att.practiceNote')) + '</span>' +
        '</button>';
      }).join('');
    }

    $('delPractice').disabled = !cur;

    var sum = $('attSummary');
    var absentWrap = $('absentWrap');
    var listBox = $('attList');

    if (!cur) {
      sum.innerHTML = '';
      absentWrap.innerHTML = '';
      listBox.innerHTML = '<div class="empty">' + esc(T('att.noPractice')) + '</div>';
      return;
    }
    if (!deptMembers().length) {
      sum.innerHTML = '';
      absentWrap.innerHTML = '';
      listBox.innerHTML = '<div class="empty">' + esc(T('att.noMembers', { g: groupLabel(state.dept || 'choir') })) + '</div>';
      return;
    }

    var counts = { present: 0, absent: 0, late: 0, unset: 0 };
    var absentees = [];
    deptMembers().forEach(function (m) {
      var r = attRecord(cur.id, m.id);
      var s = r.s;
      if (s === 'present' || s === 'absent' || s === 'late') counts[s]++;
      else counts.unset++;
      if (s === 'absent') absentees.push({ m: m, r: r });
    });

    sum.innerHTML =
      '<span class="stat p">' + esc(T('att.present')) + ' <b>' + counts.present + '</b></span>' +
      '<span class="stat a">' + esc(T('att.absent')) + ' <b>' + counts.absent + '</b></span>' +
      '<span class="stat l">' + esc(T('att.late')) + ' <b>' + counts.late + '</b></span>' +
      '<span class="stat">' + esc(T('att.unset')) + ' <b>' + counts.unset + '</b></span>';

    if (absentees.length) {
      absentWrap.innerHTML = '<div class="absent-box"><h3>' + esc(T('att.absentTitle')) + ' · ' + absentees.length + '</h3><ul>' +
        absentees.map(function (a) {
          var why = a.r.r ? T('reason.' + a.r.r) : T('att.noReason');
          return '<li><strong>' + esc(memberName(a.m)) + '</strong> <span class="why">— ' + esc(why) +
            (a.r.n ? ' · ' + esc(a.r.n) : '') + '</span></li>';
        }).join('') + '</ul></div>';
    } else {
      absentWrap.innerHTML = '<div class="absent-box" style="border-color:var(--line)"><h3 style="color:var(--muted)">' +
        esc(T('att.absentTitle')) + '</h3><p class="none">' + esc(T('att.none')) + '</p></div>';
    }

    var rows = deptMembers().slice().sort(function (a, b) {
      return memberName(a).localeCompare(memberName(b), state.lang === 'en' ? 'en' : 'ko');
    }).map(function (m) {
      var r = attRecord(cur.id, m.id);
      var s = r.s || '';
      var reasonHtml = '';
      if (s === 'absent') {
        reasonHtml = '<div class="reason">' +
          '<span class="r-lab">' + esc(T('reason.label')) + '</span>' +
          '<div class="rchips">' + REASONS.map(function (k) {
            return '<button type="button" class="rchip" data-reason="' + k + '" aria-pressed="' + (r.r === k ? 'true' : 'false') + '">' + esc(T('reason.' + k)) + '</button>';
          }).join('') + '</div>' +
          '<input type="text" data-note maxlength="120" placeholder="' + esc(T('reason.note')) + '" value="' + esc(r.n || '') + '">' +
        '</div>';
      }
      return '<div class="att-row" data-mid="' + esc(m.id) + '">' +
        '<div class="att-who">' +
          '<div class="n">' + esc(memberName(m)) +
            (altName(m) ? ' <span class="alt">' + esc(altName(m)) + '</span>' : '') +
            (m.part ? ' <span class="tag part">' + esc(partLabel(m.part)) + '</span>' : '') +
          '</div>' +
          '<div class="sub">' + esc(groupLabel(m.group)) + '</div>' +
        '</div>' +
        '<div class="seg" role="group" aria-label="' + esc(memberName(m)) + '">' +
          '<button type="button" class="p" data-set="present" aria-pressed="' + (s === 'present' ? 'true' : 'false') + '">' + esc(T('att.present')) + '</button>' +
          '<button type="button" class="a" data-set="absent" aria-pressed="' + (s === 'absent' ? 'true' : 'false') + '">' + esc(T('att.absent')) + '</button>' +
          '<button type="button" class="l" data-set="late" aria-pressed="' + (s === 'late' ? 'true' : 'false') + '">' + esc(T('att.late')) + '</button>' +
        '</div>' +
        reasonHtml +
      '</div>';
    }).join('');

    listBox.innerHTML = rows;
  }

  function openPracticeForm() {
    $('pDate').value = '';
    $('pNote').value = '';
    $('practiceErr').textContent = '';
    openModal('practiceModal');
  }

  function savePractice(e) {
    e.preventDefault();
    var date = $('pDate').value;
    if (!date) { $('practiceErr').textContent = T('err.date'); return; }
    if (state.practices.some(function (p) { return p.date === date; })) { $('practiceErr').textContent = T('err.dateDup'); return; }
    var p = { id: uid(), date: date, note: $('pNote').value.trim() };
    state.practices.push(p);
    state.practiceId = p.id;
    save();
    closeModal('practiceModal');
    renderAttendance(); renderSnacks();
    toast(T('toast.practiceAdded'));
  }

  function deletePractice() {
    var cur = currentPractice();
    if (!cur) return;
    openConfirm(T('att.deleteTitle'), T('att.deleteMsg'), T('act.delete'), function () {
      state.practices = state.practices.filter(function (p) { return p.id !== cur.id; });
      delete state.attendance[cur.id];
      state.snacks = state.snacks.filter(function (s) { return s.practiceId !== cur.id; });
      state.practiceId = '';
      save();
      renderAttendance(); renderSnacks();
      toast(T('toast.deleted'));
    });
  }

  /* ── 간식 당번 ────────────────────────────────────────── */
  function volHtml(v, done) {
    var raw = String(v == null ? '' : v).trim();
    var open = !raw || raw.toUpperCase() === 'OPEN';
    return '<div class="fam' + (!open && done ? ' done' : '') + (open ? ' open' : '') + '">' +
      esc(open ? T('snack.open') : raw) + '</div>';
  }

  function renderSnacks() {
    var box = $('snackList');
    var ps = sortedPractices();
    if (!ps.length) {
      box.innerHTML = '<div class="empty"><span class="big" aria-hidden="true">🍪</span>' + esc(T('snack.noPractice')) + '</div>';
      return;
    }
    box.innerHTML = ps.map(function (p) {
      var items = deptSnacks(p.id);
      var body = items.length ? items.map(function (s) {
        return '<div class="snack-item" data-sid="' + esc(s.id) + '">' +
          '<input type="checkbox" class="chk" data-toggle="' + esc(s.id) + '"' + (s.done ? ' checked' : '') + ' aria-label="' + esc(T('snack.done')) + '">' +
          '<div style="min-width:0">' +
            volHtml(s.family, s.done) +
            (s.family2 ? volHtml(s.family2, s.done) : '') +
            (s.group === 'common' ? '<div class="fam2"><span class="tag common">' + esc(T('group.common')) + '</span></div>' : '') +
            (s.menu ? '<div class="menu">' + esc(s.menu) + '</div>' : '') +
          '</div>' +
          '<div class="acts">' +
            '<button type="button" class="btn tiny ghost" data-sact="edit" aria-label="' + esc(T('act.edit')) + '">✏️</button>' +
            '<button type="button" class="btn tiny danger" data-sact="del" aria-label="' + esc(T('act.delete')) + '">🗑</button>' +
          '</div>' +
        '</div>';
      }).join('') : '<div class="snack-empty">' + esc(T('snack.emptyDay')) + '</div>';

      return '<section class="card snack-day">' +
        '<div class="snack-head">' +
          '<div class="d">' + esc(fmtDate(p.date)) + (noteLabel(p) ? '<small>' + esc(noteLabel(p)) + '</small>' : '') + '</div>' +
          '<button type="button" class="btn tiny ghost" data-addsnack="' + esc(p.id) + '">＋ ' + esc(T('snack.add')) + '</button>' +
        '</div>' +
        '<div class="snack-body">' + body + '</div>' +
      '</section>';
    }).join('');
  }

  function openSnackForm(id, practiceId) {
    editing.snack = id || null;
    var s = id ? state.snacks.filter(function (x) { return x.id === id; })[0] : null;
    if (!state.practices.length) { toast(T('snack.noPractice')); setTab('attendance'); return; }
    $('snackModalTitle').textContent = s ? T('form.editSnack') : T('form.addSnack');
    var sel = $('sPractice');
    sel.innerHTML = sortedPractices().map(function (p) {
      return '<option value="' + esc(p.id) + '">' + esc(fmtDate(p.date) + (p.note ? ' · ' + p.note : '')) + '</option>';
    }).join('');
    var cur = currentPractice();
    sel.value = s ? s.practiceId : (practiceId || (cur ? cur.id : ''));
    $('sFamily').value = s ? (s.family || '') : '';
    $('sFamily2').value = s ? (s.family2 || '') : '';
    $('sMenu').value = s ? (s.menu || '') : '';
    $('sDone').checked = s ? !!s.done : false;
    fillGroupPick($('sGroup'), s ? (s.group || state.dept) : state.dept);
    $('snackErr').textContent = '';
    updateParentList();
    openModal('snackModal');
  }

  function saveSnack(e) {
    e.preventDefault();
    var data = {
      practiceId: $('sPractice').value,
      group: $('sGroup').value === 'orchestra' || $('sGroup').value === 'common' ? $('sGroup').value : 'choir',
      family: $('sFamily').value.trim(),
      family2: $('sFamily2').value.trim(),
      menu: $('sMenu').value.trim(),
      done: $('sDone').checked
    };
    if (!data.family) { $('snackErr').textContent = T('err.family'); return; }
    if (editing.snack) {
      state.snacks = state.snacks.map(function (s) {
        return s.id === editing.snack ? Object.assign({}, s, data) : s;
      });
    } else {
      state.snacks.push(Object.assign({ id: uid() }, data));
    }
    save();
    closeModal('snackModal');
    renderSnacks();
    toast(T('toast.saved'));
  }

  function deleteSnack(id) {
    openConfirm(T('snack.deleteTitle'), T('snack.deleteMsg'), T('act.delete'), function () {
      state.snacks = state.snacks.filter(function (s) { return s.id !== id; });
      save(); renderSnacks();
      toast(T('toast.deleted'));
    });
  }

  /* ── 연습 음원 ────────────────────────────────────────── */
  function songTitle(s) {
    if (state.lang === 'en') return (s.titleEn || s.titleKo || T('audio.untitled')).trim();
    return (s.titleKo || s.titleEn || T('audio.untitled')).trim();
  }
  function songAlt(s) {
    var a = state.lang === 'en' ? s.titleKo : s.titleEn;
    if (!a) return '';
    return a.trim() === songTitle(s) ? '' : a.trim();
  }

  function renderSongs() {
    var box = $('songGrid');
    var mine = deptSongs();
    if (!mine.length) {
      box.innerHTML = '<div class="empty" style="grid-column:1/-1"><span class="big" aria-hidden="true">🎧</span>' + esc(T('audio.empty')) + '</div>';
      return;
    }
    box.innerHTML = mine.map(function (s) {
      var frame = '';
      if (s.embed && s.yt) {
        frame = '<div class="frame"><iframe src="https://www.youtube-nocookie.com/embed/' + esc(s.yt) +
          '?rel=0&autoplay=1" title="' + esc(songTitle(s)) + '" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>';
      } else if (s.yt) {
        frame = '<div class="frame">' +
          '<img src="https://i.ytimg.com/vi/' + esc(s.yt) + '/mqdefault.jpg" alt="" loading="lazy" onerror="this.style.display=\'none\'">' +
          '<button type="button" class="play" data-play="' + esc(s.id) + '" aria-label="' + esc(T('audio.play') + ' · ' + songTitle(s)) + '"><span aria-hidden="true">▶</span></button>' +
        '</div>';
      } else {
        frame = '<div class="frame" style="background:linear-gradient(160deg,#1d3a5c,#0f2137)"><span style="font-size:30px" aria-hidden="true">🎵</span></div>';
      }

      var localUrl = localAudio[s.id] || '';
      var audio = '';
      if (s.audioUrl) audio = '<audio controls preload="none" src="' + esc(s.audioUrl) + '"></audio>';
      else if (localUrl) audio = '<audio controls preload="metadata" src="' + esc(localUrl) + '"></audio>';
      else if (s.localName) audio = '<p class="warn">' + esc(s.localName) + ' — ' + esc(T('audio.localNote')) + '</p>';

      return '<article class="card song" data-id="' + esc(s.id) + '">' +
        frame +
        '<div class="body">' +
          '<div class="t">' + esc(songTitle(s)) +
            (songAlt(s) ? ' <span class="alt">' + esc(songAlt(s)) + '</span>' : '') +
            (s.group === 'common' ? ' <span class="tag common">' + esc(T('group.common')) + '</span>' : '') +
            (s.part ? ' <span class="tag part">' + esc(s.part === 'all' ? T('audio.all') : partLabel(s.part)) + '</span>' : '') +
          '</div>' +
          (s.memo ? '<p class="memo">' + esc(s.memo) + '</p>' : '') +
          audio +
          '<div class="foot">' +
            (s.yt ? '<a class="btn tiny ghost" href="https://www.youtube.com/watch?v=' + esc(s.yt) + '" target="_blank" rel="noopener">▶ ' + esc(T('audio.openYt')) + '</a>' : '') +
            '<button type="button" class="btn tiny ghost" data-act="edit">✏️ ' + esc(T('act.edit')) + '</button>' +
            '<button type="button" class="btn tiny danger" data-act="del">🗑 ' + esc(T('act.delete')) + '</button>' +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  function openSongForm(id) {
    editing.song = id || null;
    var s = id ? state.songs.filter(function (x) { return x.id === id; })[0] : null;
    pendingLocal = null;
    $('songModalTitle').textContent = s ? T('form.editSong') : T('form.addSong');
    $('sgTitleKo').value = s ? (s.titleKo || '') : '';
    $('sgTitleEn').value = s ? (s.titleEn || '') : '';
    $('sgPart').value = s ? (s.part || '') : '';
    $('sgYt').value = s ? (s.ytUrl || '') : '';
    $('sgAudio').value = s ? (s.audioUrl || '') : '';
    $('sgMemo').value = s ? (s.memo || '') : '';
    $('sgLocal').value = '';
    $('songErr').textContent = '';
    fillGroupPick($('sgGroup'), s ? (s.group || state.dept) : state.dept);
    updateSongPartList();
    openModal('songModal');
  }

  function saveSong(e) {
    e.preventDefault();
    var titleKo = $('sgTitleKo').value.trim();
    var titleEn = $('sgTitleEn').value.trim();
    var ytUrl = $('sgYt').value.trim();
    var audioUrl = $('sgAudio').value.trim();
    var memo = $('sgMemo').value.trim();
    var part = $('sgPart').value.trim();
    var existing = editing.song ? state.songs.filter(function (x) { return x.id === editing.song; })[0] : null;

    if (!titleKo && !titleEn) { $('songErr').textContent = T('err.songTitle'); return; }
    var code = ytUrl ? ytId(ytUrl) : '';
    if (ytUrl && !code) { $('songErr').textContent = T('err.yt'); return; }
    if (!ytUrl && !audioUrl && !pendingLocal && !(existing && existing.localName)) {
      $('songErr').textContent = T('err.songSource'); return;
    }

    var data = {
      titleKo: titleKo, titleEn: titleEn, part: part,
      group: $('sgGroup').value === 'orchestra' || $('sgGroup').value === 'common' ? $('sgGroup').value : 'choir',
      ytUrl: ytUrl, yt: code, audioUrl: audioUrl, memo: memo
    };
    var id;
    if (existing) {
      id = existing.id;
      state.songs = state.songs.map(function (s) { return s.id === id ? Object.assign({}, s, data) : s; });
      if (pendingLocal) {
        state.songs = state.songs.map(function (s) { return s.id === id ? Object.assign({}, s, { localName: pendingLocal.name }) : s; });
        if (localAudio[id]) { try { URL.revokeObjectURL(localAudio[id]); } catch (er) {} }
        localAudio[id] = pendingLocal.url;
      }
    } else {
      id = uid();
      var song = Object.assign({ id: id }, data);
      if (pendingLocal) { song.localName = pendingLocal.name; localAudio[id] = pendingLocal.url; }
      state.songs.push(song);
    }
    pendingLocal = null;
    save();
    closeModal('songModal');
    renderSongs();
    toast(T('toast.saved'));
  }

  function deleteSong(id) {
    openConfirm(T('audio.deleteTitle'), T('audio.deleteMsg'), T('act.delete'), function () {
      state.songs = state.songs.filter(function (s) { return s.id !== id; });
      if (localAudio[id]) { try { URL.revokeObjectURL(localAudio[id]); } catch (e) {} delete localAudio[id]; }
      save(); renderSongs();
      toast(T('toast.deleted'));
    });
  }

  /* ── 내보내기 / 가져오기 ──────────────────────────────── */
  function download(name, text, mime) {
    try {
      var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { try { URL.revokeObjectURL(a.href); a.remove(); } catch (e) {} }, 2000);
      toast(T('toast.exported'));
    } catch (e) { toast(T('imp.fail')); }
  }

  function exportJSON() {
    var data = {
      app: 'hosanna-kids-choir-orchestra',
      version: DATA_VERSION,
      exportedAt: new Date().toISOString(),
      members: state.members,
      practices: state.practices,
      attendance: state.attendance,
      snacks: state.snacks,
      songs: state.songs.map(function (s) { return { id: s.id, group: s.group || 'common', titleKo: s.titleKo, titleEn: s.titleEn, part: s.part, ytUrl: s.ytUrl, yt: s.yt, audioUrl: s.audioUrl, memo: s.memo, localName: s.localName || '' }; })
    };
    download('hosanna-backup-' + todayISO() + '.json', JSON.stringify(data, null, 2), 'application/json;charset=utf-8');
  }

  function csvCell(v) {
    var s = String(v == null ? '' : v);
    if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function exportCSV() {
    var g = state.dept || 'choir';
    var head = ['nameKo', 'nameEn', 'group', 'part', 'parent', 'address', 'phone', 'memo'];
    var lines = [head.join(',')];
    deptMembers().forEach(function (m) {
      lines.push(head.map(function (k) { return csvCell(m[k]); }).join(','));
    });
    download('hosanna-' + g + '-' + todayISO() + '.csv', '\ufeff' + lines.join('\r\n'), 'text/csv;charset=utf-8');
  }

  /* JSON: iOS 복사·붙여넣기 둥근 따옴표 정규화 */
  function parseJsonLoose(text) {
    var raw = String(text || '').replace(/^\uFEFF/, '').trim();
    try { return JSON.parse(raw); } catch (e) {}
    var simple = raw.replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'").replace(/,\s*([}\]])/g, '$1');
    try { return JSON.parse(simple); } catch (e) {}
    /* 구조 경계만 정규화: 문자열 밖의 둥근 따옴표를 구분자로 본다 */
    var out = '', inStr = false, closer = '';
    for (var i = 0; i < raw.length; i++) {
      var c = raw.charAt(i);
      if (!inStr) {
        if (c === '\u201C') { out += '"'; inStr = true; closer = '\u201D'; }
        else if (c === '\u201D') { out += '"'; }
        else if (c === '"') { out += '"'; inStr = true; closer = '"'; }
        else out += c;
      } else {
        if (c === closer) { out += '"'; inStr = false; closer = ''; }
        else if (c === '\\') { out += c; i++; out += raw.charAt(i); }
        else if (c === '"') { out += '\\"'; }
        else if (c === '\n' || c === '\r') { out += '\\n'; }
        else out += c;
      }
    }
    try { return JSON.parse(out); } catch (e) { throw new Error('json'); }
  }

  function parseCSV(text) {
    var s = String(text || '').replace(/^\uFEFF/, '');
    var rows = [], row = [], cur = '', q = false;
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i);
      if (q) {
        if (c === '"') {
          if (s.charAt(i + 1) === '"') { cur += '"'; i++; }
          else q = false;
        } else cur += c;
      } else {
        if (c === '"') q = true;
        else if (c === ',') { row.push(cur); cur = ''; }
        else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
        else if (c === '\r') { /* skip */ }
        else cur += c;
      }
    }
    if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return String(x).trim() !== ''; }); });
  }

  var HEAD_MAP = {
    nameko: 'nameKo', '한글이름': 'nameKo', '이름': 'nameKo', '성명': 'nameKo', 'name': 'nameKo', 'kname': 'nameKo',
    nameen: 'nameEn', '영문이름': 'nameEn', 'english': 'nameEn', 'ename': 'nameEn',
    group: 'group', '소속': 'group', '구분': 'group',
    part: 'part', '파트': 'part', '악기': 'part', 'instrument': 'part',
    parent: 'parent', parentname: 'parent', '부모': 'parent', '부모님': 'parent', '보호자': 'parent',
    address: 'address', '주소': 'address',
    phone: 'phone', '연락처': 'phone', '전화': 'phone', '휴대폰': 'phone', 'phone number': 'phone',
    memo: 'memo', '메모': 'memo', '특이사항': 'memo', 'notes': 'memo', 'note': 'memo'
  };

  function normGroup(v) {
    var s = String(v || '').trim().toLowerCase();
    if (s.indexOf('orch') === 0 || s.indexOf('오케') === 0 || s.indexOf('악기') === 0) return 'orchestra';
    if (s.indexOf('합창') === 0 || s.indexOf('choir') === 0) return 'choir';
    return 'choir';
  }

  function normalizeMember(o, fallbackGroup) {
    if (!o || typeof o !== 'object') return null;
    var pick = function (keys) {
      for (var i = 0; i < keys.length; i++) {
        var v = o[keys[i]];
        if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim();
      }
      return '';
    };
    var gRaw = pick(['group', '소속', '구분']);
    var m = {
      id: uid(),
      nameKo: pick(['nameKo', 'nameko', '한글이름', '이름', '성명', 'korean', 'kname']),
      nameEn: pick(['nameEn', 'nameen', '영문이름', 'english', 'ename']),
      group: gRaw ? normGroup(gRaw) : (fallbackGroup === 'orchestra' ? 'orchestra' : 'choir'),
      part: pick(['part', '파트', '악기', 'instrument']),
      parent: pick(['parent', 'parentName', 'parentname', '부모님', '부모', '보호자']),
      address: pick(['address', '주소']),
      phone: pick(['phone', '연락처', '전화', '휴대폰', 'phoneNumber']),
      memo: pick(['memo', '메모', '특이사항', 'notes', 'note'])
    };
    if (!m.nameKo && !m.nameEn) return null;
    return m;
  }

  function membersFromCSV(text, fallbackGroup) {
    var rows = parseCSV(text);
    if (!rows.length) return [];
    var header = rows[0].map(function (h) { return String(h).trim(); });
    var keys = header.map(function (h) { return HEAD_MAP[h.toLowerCase().replace(/\s+/g, ' ')] || HEAD_MAP[h.replace(/\s/g, '')] || ''; });
    var hasHeader = keys.some(function (k) { return !!k; });
    var dataRows = hasHeader ? rows.slice(1) : rows;
    if (!hasHeader) keys = ['nameKo', 'nameEn', 'group', 'part', 'parent', 'address', 'phone', 'memo'];
    return dataRows.map(function (r) {
      var o = {};
      keys.forEach(function (k, i) { if (k) o[k] = r[i]; });
      return normalizeMember(o, fallbackGroup);
    }).filter(Boolean);
  }

  function membersFromJSON(text, fallbackGroup) {
    var data = parseJsonLoose(text);
    var arr = null;
    if (Array.isArray(data)) arr = data;
    else if (data && Array.isArray(data.members)) arr = data.members;
    else if (data && Array.isArray(data.data)) arr = data.data;
    else if (data && typeof data === 'object') arr = [data];
    if (!arr) return [];
    return arr.map(function (o) { return normalizeMember(o, fallbackGroup); }).filter(Boolean);
  }

  function doImport() {
    var text = ($('impText').value || '').trim() || importText;
    if (!text) { $('impErr').textContent = T('imp.nothing'); return; }
    var modeEl = document.querySelector('input[name="impMode"]:checked');
    var mode = modeEl ? modeEl.value : 'append';
    var fallback = state.dept || 'choir';
    try {
      var t = text.replace(/^\uFEFF/, '').trim();
      var isJson = t.charAt(0) === '[' || t.charAt(0) === '{';
      var imported = isJson ? membersFromJSON(t, fallback) : membersFromCSV(t, fallback);
      var full = null;
      if (isJson) {
        var parsed = parseJsonLoose(t);
        if (parsed && !Array.isArray(parsed) && (Array.isArray(parsed.practices) || parsed.attendance)) full = parsed;
      }
      if (!imported.length) { $('impErr').textContent = T('imp.nothing'); return; }

      if (mode === 'full' && full && Array.isArray(full.members)) {
        state.members = full.members.map(function (m) {
          var n = normalizeMember(m, fallback);
          if (!n) return null;
          if (m.id) n.id = m.id;
          return n;
        }).filter(Boolean);
        if (!state.members.length) state.members = imported;
        if (Array.isArray(full.practices)) state.practices = full.practices;
        if (full.attendance && typeof full.attendance === 'object') state.attendance = full.attendance;
        if (Array.isArray(full.snacks)) state.snacks = full.snacks;
        if (Array.isArray(full.songs)) state.songs = full.songs;
        state.practiceId = '';
      } else if (mode === 'replace') {
        /* 이 부서 명부만 교체 — 다른 부서 기록은 그대로 */
        var keep = state.members.filter(function (m) { return deptOf(m) !== fallback; });
        state.members = keep.concat(imported.map(function (m) { m.group = fallback; return m; }));
      } else {
        state.members = state.members.concat(imported);
      }
      save();
      closeModal('importModal');
      renderMembers(); renderAttendance(); renderSnacks(); renderSongs();
      updateParentList();
      toast(T('imp.done', { n: imported.length }));
    } catch (e) {
      $('impErr').textContent = T('imp.fail');
    }
  }

  /* ── 초기화 (지금 보고 있는 부서만) ───────────────────── */
  function resetAll() {
    var g = state.dept || 'choir';
    var lbl = groupLabel(g);
    openConfirm(T('reset.title', { g: lbl }), T('reset.msg', { g: lbl }), T('members.reset'), function () {
      var fresh = defaultState();
      var keepMembers = state.members.filter(function (m) { return deptOf(m) !== g; });
      var keepIds = {};
      keepMembers.forEach(function (m) { keepIds[m.id] = 1; });

      state.members = keepMembers.concat(fresh.members.filter(function (m) { return deptOf(m) === g; }));

      Object.keys(state.attendance).forEach(function (pid) {
        var day = state.attendance[pid];
        if (!day) return;
        Object.keys(day).forEach(function (mid) { if (!keepIds[mid]) delete day[mid]; });
      });

      function otherDept(x) { return (x.group === 'choir' || x.group === 'orchestra') && x.group !== g; }
      state.snacks = state.snacks.filter(otherDept);
      state.songs = state.songs.filter(otherDept);
      state.practiceId = '';
      save();
      applyI18n(); syncDeptUI(); setTab('members');
      renderMembers(); renderAttendance(); renderSnacks(); renderSongs();
      toast(T('reset.done'));
    });
  }

  /* ── 입장 게이트 (부서 선택) ──────────────────────────── */
  function setDocTitle() {
    document.title = state.dept
      ? groupLabel(state.dept) + ' · ' + T('gate.title')
      : T('app.name');
  }

  function updateGateRecent() {
    var el = $('gateRecent');
    var last = lastDept();
    if (el) {
      el.hidden = !last;
      el.textContent = last ? T('gate.recent', { n: groupLabel(last) }) : '';
    }
    document.querySelectorAll('.gate-card').forEach(function (c) {
      var on = !!last && c.getAttribute('data-enter') === last;
      c.classList.toggle('is-recent', on);
      if (on) c.setAttribute('data-recent', T('gate.recentShort'));
      else c.removeAttribute('data-recent');
    });
  }

  function syncDeptUI() {
    var g = state.dept === 'orchestra' ? 'orchestra' : 'choir';
    var pill = $('deptPill');
    if (pill) pill.className = 'dept-pill ' + g;
    if ($('deptIcon')) $('deptIcon').textContent = g === 'orchestra' ? '🎻' : '🎵';
    if ($('deptName')) $('deptName').textContent = groupLabel(g);
  }

  function showGate() {
    state.dept = '';
    document.body.classList.add('gate-open');
    if ($('gate')) $('gate').hidden = false;
    if ($('appShell')) $('appShell').hidden = true;
    updateGateRecent();
    try { window.scrollTo(0, 0); } catch (e) {}
    var first = document.querySelector('.gate-card');
    if (first) { try { first.focus({ preventScroll: true }); } catch (e) {} }
    setDocTitle();
  }

  function enterDept(g) {
    if (g !== 'choir' && g !== 'orchestra') { showGate(); return; }
    state.dept = g;
    rememberDept(g);
    save();
    document.body.classList.remove('gate-open');
    if ($('gate')) $('gate').hidden = true;
    if ($('appShell')) $('appShell').hidden = false;
    if ($('memberSearch')) $('memberSearch').value = '';
    applyI18n();
    syncDeptUI();
    setTab(state.tab || 'members');
    currentPractice();
    renderMembers(); renderAttendance(); renderSnacks(); renderSongs();
    setDocTitle();
    try { window.scrollTo(0, 0); } catch (e) {}
  }

  /* 부서 변경: 주소에 ?group=이 남아 있으면 지워 새로 고칠 때도 입장 화면이 나오게 */
  function switchDept() {
    try {
      var u = new URL(location.href);
      if (u.searchParams.has('group')) {
        u.searchParams.delete('group');
        history.replaceState(null, '', u.pathname + u.search + u.hash);
      }
    } catch (e) {}
    showGate();
  }

  /* ── 이벤트 연결 ──────────────────────────────────────── */
  function bind() {
    document.querySelectorAll('.lang button').forEach(function (b) {
      b.addEventListener('click', function () {
        state.lang = b.getAttribute('data-lang') === 'en' ? 'en' : 'ko';
        save();
        applyI18n();
        syncDeptUI();
        updateGateRecent();
        updatePartList();
        if ($('sgGroup')) updateSongPartList();
        fillGroupPick($('sGroup'), $('sGroup') ? ($('sGroup').value || state.dept) : '');
        renderMembers(); renderAttendance(); renderSnacks(); renderSongs();
        if (editing.member !== undefined) $('memberModalTitle').textContent = editing.member ? T('form.editMember') : T('form.addMember');
        if (editing.snack !== undefined) $('snackModalTitle').textContent = editing.snack ? T('form.editSnack') : T('form.addSnack');
        if (editing.song !== undefined) $('songModalTitle').textContent = editing.song ? T('form.editSong') : T('form.addSong');
      });
    });

    document.querySelectorAll('.tab').forEach(function (b) {
      b.addEventListener('click', function () { setTab(b.getAttribute('data-tab')); });
    });

    $('memberSearch').addEventListener('input', renderMembers);
    $('addMember').addEventListener('click', function () { openMemberForm(); });

    $('memberList').addEventListener('click', function (e) {
      var addBtn = e.target.closest('[data-add-member]');
      if (addBtn) { openMemberForm(); return; }
      var card = e.target.closest('.member');
      if (!card) return;
      var act = e.target.closest('[data-act]');
      if (!act) return;
      var id = card.getAttribute('data-id');
      if (act.getAttribute('data-act') === 'edit') openMemberForm(id);
      else deleteMember(id);
    });

    $('memberForm').addEventListener('submit', saveMember);
    $('fGroup').addEventListener('change', updatePartList);

    $('clearSamples').addEventListener('click', function () {
      state.members = state.members.filter(function (m) { return !m.sample || deptOf(m) !== (state.dept || 'choir'); });
      save(); renderMembers(); renderAttendance();
      toast(T('samples.done'));
    });

    $('expJson').addEventListener('click', exportJSON);
    $('expCsv').addEventListener('click', exportCSV);
    $('impOpen').addEventListener('click', function () {
      $('impErr').textContent = '';
      $('impText').value = '';
      $('impFile').value = '';
      importText = '';
      openModal('importModal');
    });
    $('resetAll').addEventListener('click', resetAll);

    $('impFile').addEventListener('change', function () {
      var f = this.files && this.files[0];
      if (!f) return;
      var reader = new FileReader();
      reader.onload = function () {
        importText = String(reader.result || '');
        $('impText').value = importText;
        $('impErr').textContent = '';
      };
      reader.readAsText(f, 'utf-8');
    });
    $('importForm').addEventListener('submit', function (e) { e.preventDefault(); doImport(); });

    $('addPractice').addEventListener('click', openPracticeForm);
    $('delPractice').addEventListener('click', deletePractice);
    $('practiceForm').addEventListener('submit', savePractice);

    $('dateChips').addEventListener('click', function (e) {
      var b = e.target.closest('[data-pid]');
      if (!b) return;
      state.practiceId = b.getAttribute('data-pid');
      save(); renderAttendance();
    });

    $('attList').addEventListener('click', function (e) {
      var row = e.target.closest('.att-row');
      if (!row) return;
      var mid = row.getAttribute('data-mid');
      var cur = currentPractice();
      if (!cur) return;
      var setBtn = e.target.closest('[data-set]');
      if (setBtn) {
        setAtt(cur.id, mid, 's', setBtn.getAttribute('data-set'));
        if (setBtn.getAttribute('data-set') !== 'absent') setAtt(cur.id, mid, 'r', '');
        renderAttendance();
        return;
      }
      var rBtn = e.target.closest('[data-reason]');
      if (rBtn) {
        var old = attRecord(cur.id, mid).r;
        setAtt(cur.id, mid, 'r', old === rBtn.getAttribute('data-reason') ? '' : rBtn.getAttribute('data-reason'));
        renderAttendance();
      }
    });

    $('attList').addEventListener('input', function (e) {
      var input = e.target.closest('[data-note]');
      if (!input) return;
      var row = input.closest('.att-row');
      var cur = currentPractice();
      if (!row || !cur) return;
      setAtt(cur.id, row.getAttribute('data-mid'), 'n', input.value);
    });

    $('addSnack').addEventListener('click', function () { openSnackForm(); });
    $('snackForm').addEventListener('submit', saveSnack);
    $('snackList').addEventListener('click', function (e) {
      var addBtn = e.target.closest('[data-addsnack]');
      if (addBtn) { openSnackForm(null, addBtn.getAttribute('data-addsnack')); return; }
      var item = e.target.closest('[data-sid]');
      if (!item) return;
      var act = e.target.closest('[data-sact]');
      if (!act) return;
      var id = item.getAttribute('data-sid');
      if (act.getAttribute('data-sact') === 'edit') openSnackForm(id);
      else deleteSnack(id);
    });
    $('snackList').addEventListener('change', function (e) {
      var chk = e.target.closest('[data-toggle]');
      if (!chk) return;
      var id = chk.getAttribute('data-toggle');
      state.snacks = state.snacks.map(function (s) { return s.id === id ? Object.assign({}, s, { done: chk.checked }) : s; });
      save(); renderSnacks();
    });

    $('addSong').addEventListener('click', function () { openSongForm(); });
    $('songForm').addEventListener('submit', saveSong);
    $('sgLocal').addEventListener('change', function () {
      var f = this.files && this.files[0];
      pendingLocal = f ? { name: f.name, url: URL.createObjectURL(f) } : null;
    });
    $('songGrid').addEventListener('click', function (e) {
      var play = e.target.closest('[data-play]');
      if (play) {
        var pid = play.getAttribute('data-play');
        state.songs = state.songs.map(function (s) { return s.id === pid ? Object.assign({}, s, { embed: true }) : s; });
        renderSongs();
        return;
      }
      var card = e.target.closest('.song');
      if (!card) return;
      var act = e.target.closest('[data-act]');
      if (!act) return;
      var id = card.getAttribute('data-id');
      if (act.getAttribute('data-act') === 'edit') openSongForm(id);
      else deleteSong(id);
    });

    document.querySelectorAll('[data-close]').forEach(function (b) {
      b.addEventListener('click', function () { closeModal(b.getAttribute('data-close')); });
    });
    document.querySelectorAll('.modal').forEach(function (m) {
      m.addEventListener('click', function (e) { if (e.target === m) closeModal(m.id); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeTopModal();
    });

    $('confirmCancel').addEventListener('click', function () { closeModal('confirmModal'); });
    $('confirmOk').addEventListener('click', function () {
      var cb = confirmAction;
      confirmAction = null;
      closeModal('confirmModal');
      if (cb) cb();
    });

    /* ── 입장 번호 잠금 ── */
    if ($('pinForm')) $('pinForm').addEventListener('submit', submitPin);
    if ($('pinInput')) {
      $('pinInput').addEventListener('input', function () {
        this.value = String(this.value || '').replace(/\D/g, '').slice(0, 4);
        var e = $('pinErr');
        if (e) e.textContent = '';
        if (this.value.length === 4) submitPin();
      });
    }

    /* ── 입장 게이트 · 부서 변경 ── */
    document.querySelectorAll('[data-enter]').forEach(function (b) {
      b.addEventListener('click', function () { enterDept(b.getAttribute('data-enter')); });
    });
    if ($('switchDept')) $('switchDept').addEventListener('click', switchDept);

    /* ── 파트·악기 빠른 선택 칩 ── */
    function bindPartChips(chipsId, inputId, updater) {
      var box = $(chipsId);
      if (!box) return;
      box.addEventListener('click', function (e) {
        var b = e.target.closest('[data-part]');
        if (!b) return;
        var inp = $(inputId);
        if (!inp) return;
        var val = b.getAttribute('data-part');
        inp.value = inp.value.trim() === val ? '' : val;
        updater();
      });
    }
    bindPartChips('partChips', 'fPart', updatePartList);
    bindPartChips('sgPartChips', 'sgPart', updateSongPartList);
    if ($('fPart')) $('fPart').addEventListener('input', updatePartList);
    if ($('sgPart')) $('sgPart').addEventListener('input', updateSongPartList);
    if ($('sgGroup')) $('sgGroup').addEventListener('change', updateSongPartList);
  }

  /* ── 안내 (PTA) ───────────────────────────────────────── */
  function infoList(items) {
    return items.map(function (x) {
      return '<li>' + esc(x) + '</li>';
    }).join('');
  }
  function renderInfo() {
    var box = $('infoBody');
    if (!box) return;
    var en = state.lang === 'en';

    var leaders = PTA_INFO.leaders.map(function (l) {
      return '<div class="info-row"><span class="info-role">' + esc(en ? l.roleEn : l.roleKo) + '</span>' +
        '<span class="info-val">' + esc(en ? l.nameEn : l.nameKo) + '</span></div>';
    }).join('');

    var events = PTA_INFO.events.map(function (e) {
      var p = e.date.split('-');
      var d = (en ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+p[1] - 1] + ' ' + (+p[2])
                  : (+p[1]) + '월 ' + (+p[2]) + '일');
      var note = en ? e.noteEn : e.noteKo;
      return '<div class="info-ev"><span class="d">' + esc(d) + '</span><span class="t">' +
        esc(en ? e.en : e.ko) + (note ? '<small>' + esc(note) + '</small>' : '') + '</span></div>';
    }).join('');

    function bullets(key) {
      return PTA_INFO[key].map(function (x) { return esc(en ? x.en : x.ko); });
    }

    box.innerHTML =
      '<div class="notice"><span class="ni" aria-hidden="true">📋</span><p>' + esc(T('info.src')) + '</p></div>' +
      '<section class="card info-card"><h3>' + esc(T('info.lead')) + '</h3>' +
        '<div class="info-rows">' + leaders + '</div></section>' +
      '<section class="card info-card"><h3>' + esc(T('info.events')) + '</h3>' +
        '<div class="info-events">' + events + '</div></section>' +
      '<section class="card info-card"><h3>' + esc(T('info.notes')) + '</h3><ul class="info-ul">' + infoList(bullets('notes')) + '</ul></section>' +
      '<section class="card info-card"><h3>' + esc(T('info.snack')) + '</h3><ul class="info-ul">' + infoList(bullets('snackGuide')) + '</ul></section>' +
      '<section class="card info-card"><h3>' + esc(T('info.policy')) + '</h3><ul class="info-ul">' + infoList(bullets('policy')) + '</ul></section>';
  }

  /* ── 입장 번호 잠금 (4자리 · SHA-256 비교) ─────────────── */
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

  function isUnlocked() {
    try { return sessionStorage.getItem(LS_OPEN) === '1'; } catch (e) { return false; }
  }

  function showLock() {
    document.body.classList.add('lock-open');
    if ($('lock')) $('lock').hidden = false;
    if ($('gate')) $('gate').hidden = true;
    if ($('appShell')) $('appShell').hidden = true;
    document.title = T('lock.docTitle');
    var inp = $('pinInput');
    if (inp) setTimeout(function () { try { inp.focus(); } catch (e) {} }, 90);
  }

  function hideLock() {
    document.body.classList.remove('lock-open');
    if ($('lock')) $('lock').hidden = true;
  }

  function pinFail(msgKey) {
    var e = $('pinErr');
    if (e) e.textContent = T(msgKey);
    var f = $('pinForm');
    if (f) { f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake'); }
    var inp = $('pinInput');
    if (inp) { inp.value = ''; try { inp.focus(); } catch (er) {} }
  }

  function submitPin(ev) {
    if (ev) ev.preventDefault();
    var inp = $('pinInput');
    var v = inp ? String(inp.value || '').replace(/\D/g, '') : '';
    if (v.length !== 4) { pinFail('lock.errLen'); return; }
    if (sha256Hex(v) !== PIN_HASH) { pinFail('lock.err'); return; }
    try { sessionStorage.setItem(LS_OPEN, '1'); } catch (e) {}
    var e2 = $('pinErr');
    if (e2) e2.textContent = '';
    if (inp) inp.value = '';
    hideLock();
    openFromUrlOrGate();
  }

  function openFromUrlOrGate() {
    hideLock();
    var urlGroup = '';
    try { urlGroup = new URLSearchParams(location.search).get('group') || ''; } catch (e) {}
    if (urlGroup === 'choir' || urlGroup === 'orchestra') enterDept(urlGroup);
    else showGate();

    setTab(state.tab || 'members');
    currentPractice();
    renderMembers(); renderAttendance(); renderSnacks(); renderSongs(); renderInfo();
  }

  /* ── 시작 ─────────────────────────────────────────────── */
  function init() {
    applyI18n();
    bind();
    fillGroupSelect();
    updateParentList();
    if (didMigrate) save();

    if (isUnlocked()) openFromUrlOrGate();
    else showLock();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
