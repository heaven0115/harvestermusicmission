# CPC 늘푸른 대학 통합 웹앱

세리토스 장로교회 「늘푸른 대학」의 등록 신청서 · 입구 출석 QR · 반별 명단 · 매일성경 묵상 누적을 한 화면에서 다루는 웹앱입니다.

- 주소: https://heaven0115.github.io/harvestermusicmission/evergreen/
- 관리자 코드(기본): `cpc8811` — 앱 설정 화면에서 바꿀 수 있습니다.

## 어르신 화면 (잠금 없이 열림)

| 화면 | 주소 | 쓰임 |
| --- | --- | --- |
| 등록 신청서 | `?mode=register` | QR을 찍으면 바로 신청서 작성 → 제출 |
| 오늘 출석 | `?mode=checkin` | 입구 QR → 이름(사진) 눌러 출석, 첫 출석 뒤에는 원터치 |
| 매일성경 | `?mode=bible` | 오늘의 매일성경 링크 + 하루 1회 묵상 체크 + 기간별 누적 순위 |

## 목사님·관리자 화면 (코드 필요)

`?mode=admin` 또는 홈의 「목사님 · 관리자」 → 코드 입력

- **신청서**: 목록·검색·반/회비 필터, 상세 보기, 수정, 회비 완납/미납, 사진 등록, 삭제, 신청서+영수증 PDF/Word
- **반별 명단**: 반마다 사진 포함 명단, 전체/반별 인쇄·PDF·Word
- **출석부**: 날짜를 골라 이름을 눌러 출석 켜고 끄기(자동 저장), 출석부 PDF/Word
- **매일성경**: 이번 달/6개월/1년/전체 누적표, 선물 대상자, 인쇄·PDF·Word
- **QR 코드**: 신청서·출석·매일성경 QR, 큰 화면 보기(입구 태블릿), 인쇄
- **설정**: 학기명·기간·요일·시간·장소·회비·담당자(총무/학감)·반 목록·관리자 코드·선물 기준

## 자료 구조 (Google Sheets: `CPC_늘푸른대학_DB`)

| 시트 | 내용 |
| --- | --- |
| 설정 | B1 = 앱 설정 JSON(학기·회비·담당자·반·관리자 코드), B2 = 사진 버전 |
| 학생명단 | id, 이름, 생년월일, 출석교회, 주소, 전화, 비상연락, 반, 회비완납, 회비금액, 납부일, 메모, 서명, 사진ID, 썸네일, 등록·수정일 |
| 출석 | 날짜, 학생ID, 이름, 반, 시각, 방법, 기록자 |
| 매일성경 | 날짜, 학생ID, 이름, 시각, 방법 |

- 사진 원본(400px JPEG)은 Drive `CPC_늘푸른대학_사진` 폴더에, 목록용 썸네일(140px)은 학생명단 시트에 저장합니다.
- 날짜는 시트가 날짜로 바꾸지 않도록 글자로 저장합니다(작은따옴표 처리).

## 백엔드 (Google Apps Script)

- 프로젝트: `CPC 늘푸른대학 웹앱 백엔드` (heaven0115@ilovecpc.com, 시트에 붙은 스크립트)
- 소스: `gas/code.gs` — 고친 뒤에는 시트 → 확장 프로그램 → Apps Script 에 붙여넣고 **배포 관리 → 수정 → 새 버전 → 배포** 로 반영합니다.
- 배포 설정: 다음 사용자로 실행 `나`, 액세스 권한 `모든 사용자`
- 웹앱 주소(프론트의 `API_URL`): `https://script.google.com/macros/s/AKfycbz5KuqQROrwZoOrge_dsWbDwjl1C3gXw618ronwwky4aqVDHg9REcXeaFsNwuIgklT-Eg/exec`

## 파일

- `index.html`, `styles.css`, `app.js` — 화면과 동작
- `vendor/` — QR 생성, Word(docx-lite), PDF(html2canvas + jsPDF)
- `gas/code.gs` — Apps Script 백엔드 소스
- `manifest.webmanifest`, `icon-*.png` — 홈 화면에 추가(PWA)

## 인쇄·PDF 기준

- PDF는 **US Letter**(가로 문서는 Letter 가로)로 만듭니다.
- PWA(홈 화면 추가)에서는 「PDF 저장」이 파일로 내려받고, Safari 인쇄는 「인쇄」 버튼을 씁니다.
