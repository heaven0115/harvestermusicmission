# 전도회 모임 보고서 (fellowship-report)

세리토스장로교회 **1~9전도회 정기모임 보고서** 작성·제출 앱입니다.
서기가 자기 전도회를 눌러 들어가 작성·임시저장하고, 오리지날 양식 그대로 **인쇄 · PDF · Word(.docx)** 로 저장하거나 목사님께 제출합니다.
제출된 보고서는 **담당자 코드를 서버(Apps Script)에서 확인한 경우에만** 열람됩니다.

- 앱 주소: https://heaven0115.github.io/harvestermusicmission/fellowship-report/
- 백엔드: Google Sheet **`CPC_전도회_모임보고서_DB`** + Apps Script 웹앱
- 스프레드시트 ID: `1GfMsI0m2i8ZiuFlECZI-GB_y3oJ5jv_G8SSxUH7e_ko`

## 구성

| 파일 | 설명 |
| --- | --- |
| `index.html` | 화면 틀(헤더·본문·인쇄 영역) |
| `app.js` | 홈(1~9전도회)·작성·미리보기·인쇄/PDF·Word·제출·담당자 열람 |
| `styles.css` | 모바일 UI + 오리지날 정기모임 보고서 용지(Letter 816×1056px) |
| `cpc-logo.jpeg` | 보고서 하단 로고 |
| `gas/code.gs` | Apps Script 백엔드 소스(시트에 붙은 스크립트와 동일) |

## 백엔드 API (Apps Script)

| action | 권한 | 하는 일 |
| --- | --- | --- |
| `ping` | 공개 | 상태 확인 |
| `submit` | 공개 | 보고서 1건을 `reports` 시트에 추가. **저장된 목록·내용은 반환하지 않음** |
| `ocrReport` | 공개 | 손글씨 보고서 사진(base64)을 Gemini API로 읽어 칸별 JSON(`fields`)만 돌려줌. **사진·결과를 저장하지 않음** |
| `list` | 담당자 코드 | 보고서 목록·내용 반환 |
| `markRead` | 담당자 코드 | 열람 표시 |
| `delete` | 담당자 코드 | 보고서 1건 삭제 |

## 손글씨 사진 자동 기입 (`ocrReport`)

작성 화면 상단의 **📷 손글씨 사진으로 자동 기입** 버튼을 누르고 보고서를 찍은 사진을 고르면,
브라우저 캔버스에서 긴 변 최대 `1600px` · JPEG 품질 `0.82` 로 줄여 `API_URL` 로
`{ action: 'ocrReport', imageBase64, mimeType: 'image/jpeg' }` 를 POST 합니다.
백엔드가 Gemini API(`generateContent`, `responseMimeType: application/json`)로 다음 키를 읽어
`{ ok: true, fields: { fellowship, month, day, year, chair, secretary, social, prayer, preacher, place, attendees, nextMeeting, memberNews, plan, finance, etc }, model }` 를 반환하고,
읽히지 않는 칸은 `""` 로 둡니다. 앱은 비어 있지 않은 칸만 폼에 채웁니다(이미 적힌 칸이 다르면 빈 칸만 채우기 / 모두 덮어쓰기 선택).

- **`GEMINI_API_KEY` 스크립트 속성**: Apps Script 편집기 → **프로젝트 설정(⚙️) → 스크립트 속성 → 속성 추가**에서 `GEMINI_API_KEY` = Gemini API 키를 넣습니다. 키가 없으면 `no_api_key` 를 돌려주고 앱이 안내 문구를 표시합니다. **키는 저장소·코드·커밋 메시지 어디에도 적지 않습니다.**
- (선택) `GEMINI_MODEL` 속성으로 첫 번째 모델을 바꿀 수 있습니다. 지정이 없으면 `gemini-3.8-flash → gemini-3.5-flash-lite → gemini-3.1-flash-lite → gemini-flash-latest → gemini-2.5-flash` 순서로 시도하고, 모두 실패하면 `rate_limit` / `ocr_failed` / `gemini_error` 를 돌려줍니다.
- 백엔드가 아직 새 버전이 아니면 `unknown_action` 이 돌아오고 앱이 "백엔드 업데이트·API 키 설정 후 바로 작동합니다" 안내를 보여 줍니다.

담당자 코드는 **공개 저장소에 두지 않습니다**. 스프레드시트 `settings` 탭의 `B1`(config JSON)에만 있으며, 서버가 매 요청마다 비교합니다.
코드를 바꾸려면 `settings!B1` 의 `adminCode` 값을 고치면 됩니다(새 배포 불필요).

## 시트 구조

- `reports`: `id, submittedAt, fellowship, month, day, year, author, chair, secretary, social, prayer, preacher, place, attendees, nextMeeting, memberNews, plan, finance, etc, is_read, read_at`
- `settings`: `A1=config`, `B1={ "church": "...", "title": "...", "adminCode": "..." }`

## 백엔드 수정·재배포 절차

1. `gas/code.gs` 수정 → 스프레드시트에서 **확장 프로그램 → Apps Script** 로 열어 코드 전체를 붙여넣고 저장(Ctrl+S)
2. **프로젝트 설정(⚙️) → 스크립트 속성**에 `GEMINI_API_KEY` 가 있는지 확인(없으면 추가)
3. **배포 → 배포 관리 → (연필) 편집 → 버전: 새 버전 → 배포**
4. 웹앱 설정: **다음 사용자로 실행: 나**, **액세스 권한: 모든 사용자**
5. 배포 URL(`/exec`)이 바뀌면 `app.js` 의 `API_URL` 을 새 주소로 바꿔 푸시

## 캐시

정적 파일은 `?v=YYYYMMDDx` 쿼리로 캐시를 갱신합니다. 수정 시 `index.html` 의 css/js/manifest 쿼리와 `app.js` 를 함께 올려 주세요.
