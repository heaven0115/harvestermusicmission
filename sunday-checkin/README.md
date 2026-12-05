# 세리토스 장로교회 · 주일 QR 출석체크 통합 웹앱

교인 2,584명 전체가 주일에 본당·로비 입구 QR을 찍어 이름을 눌러 출석하고,
목사님·교역자는 실시간 출석 현황과 자동 결석자 명단으로 심방·연락을 챙기는 웹앱입니다.

- 주소: https://heaven0115.github.io/harvestermusicmission/sunday-checkin/
- 관리자 코드(기본): `cpc8811` — 들어간 뒤 **설정**에서 바꿀 수 있습니다.

## 화면

| 화면 | 주소 | 쓰임 |
| --- | --- | --- |
| 성도 출석 | `/sunday-checkin/` 또는 `?mode=checkin` | QR을 찍으면 바로 열림 · 예배(1·2·3부) 선택 → 이름 검색 → 본인 확인 → 출석 완료 |
| 원터치 | 같은 화면 상단 | 한 번 출석한 기기는 "OOO님 바로 출석 체크하기" 버튼이 뜹니다 |
| 관리자 | `?mode=admin` | 코드 입력 후 출석 현황 · 결석자 · 출석부 · QR · 설정 |
| 입구 큰 화면 | `?mode=screen&service=2` | 태블릿·모니터에 QR을 크게 띄웁니다 |

관리자 화면은 주소로 바로 열 수도 있습니다 — `?mode=admin&tab=absent&comm=생명&soon=2순`
(탭: `dash`·`absent`·`roster`·`qr`·`settings`, 필터: `comm`·`dist`·`soon`). 즐겨찾기에 두고 쓰기 좋습니다.

출석 현황 탭은 60초마다 스스로 새로 고칩니다.

## 성도 화면에서 절대 나가지 않는 정보

성도 화면(잠금 없음)이 돌려주는 것은 **이름 · 공동체 · 교구 · 순 · 직분** 뿐입니다.
전화번호 · 주소 · 생년월일 · 이메일은 관리자 코드가 맞을 때만 서버가 돌려줍니다.
교인 명부는 공개 GitHub 저장소에 두지 않고 Google Sheet(`CPC_주일출석_DB`)에만 있습니다.

## 자료 구조 (Google Sheet `CPC_주일출석_DB`)

| 시트 | 내용 |
| --- | --- |
| `members` | id, 이름, 성별, 직분, 교인번호, 생년월일, 공동체, 교구, 순, 순장, 교회학교, 전도회, 연락처1·2, 이메일, 주소, 최근심방일, 비고 (2,584명) |
| `attendance` | date, service(1·2·3), memberId, 이름, 공동체, 교구, 순, 시각, 방법, 기록자 |
| `notes` | date, memberId, 이름, 연락(Y/N), 심방(Y/N), 메모, 수정시각 |
| `settings` | B1 = 앱 설정 JSON(교회 이름·인사 문구·예배 이름/시간·관리자 코드) |

날짜는 시트가 날짜로 바꿔 버리지 않도록 글자로 저장합니다.

## 백엔드 (Google Apps Script)

- 프로젝트: **CPC 주일출석 웹앱 백엔드** (heaven0115@ilovecpc.com, 시트에 붙은 스크립트)
- 소스: `gas/code.gs` — 고친 뒤에는 시트 → 확장 프로그램 → Apps Script 에 붙여넣고
  **배포 → 배포 관리 → 수정 → 새 버전 → 배포** 로 반영합니다.
- 배포 설정: 다음 사용자로 실행 `나`, 액세스 권한 `모든 사용자`
- 웹앱 주소(프론트 `app.js`의 `API_URL`):
  `https://script.google.com/macros/s/AKfycbz_sKL2k7_-Rgwa5DbAdFLKgEPkp0yWBvU9JS-IaURkn7hufv4vDUesJuwuJgfv-Q6P/exec`

### API

| action | 인증 | 하는 일 |
| --- | --- | --- |
| `today` | 없음 | 오늘 날짜 · 예배별 출석 인원 · 설정(공개 항목) |
| `search&q=` | 없음 | 이름 검색 → id, 이름, 공동체, 교구, 순, 직분만 |
| `checkin` | 없음 | 오늘 날짜로 출석 기록(같은 예배는 중복 저장 안 함) |
| `admin&token=&d=` | 관리자 | 교인 전체(연락처 포함) · 예배별 출석 · 결석자 · 메모 · 공동체/교구/순 통계 |
| `toggle` | 관리자 | 수동 출석 켜기/끄기 |
| `note` | 관리자 | 결석자 연락·심방 체크와 메모 저장 |
| `saveCfg` | 관리자 | 교회 이름·인사 문구·예배 이름/시간·관리자 코드 변경 |
| `clearDay` | 관리자 | 그 주일 기록 전체 삭제(시험 기록 정리용) |

## 파일

- `index.html`, `styles.css`, `app.js` — 화면과 동작
- `vendor/` — QR(qrcode), PDF(html2canvas + jsPDF), Word(docx-lite)
- `gas/code.gs` — Apps Script 백엔드 소스
- `manifest.webmanifest`, `icon-*.png` — 홈 화면에 추가(PWA)

## 내보내기 기준

- **PDF**: US Letter 세로, 표를 이미지로 떠서 여러 쪽으로 나눕니다. 「PDF 18pt」는 큰 글씨용입니다.
- **Word(.docx)**: docx-lite로 표를 그대로 만듭니다.
- **CSV**: 엑셀에서 바로 열리도록 UTF-8 BOM을 붙입니다.
- 아이폰(PWA)에서는 파일을 공유 시트로 내보내고, 일반 브라우저에서는 내려받습니다.
