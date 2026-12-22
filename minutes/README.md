# 🎙️ 사역자 회의록 (minutes)

세리토스장로교회 사역자 회의용 단독 웹앱.
**녹음 → 받아쓰기 → 5대 항목 회의록 정리 → 지난 회의록 보관·공유·인쇄**까지 한 화면에서 합니다.

- 라이브: https://heaven0115.github.io/harvestermusicmission/minutes/?v=20261222a
- 4전도회 소통방 연동: https://heaven0115.github.io/harvestermusicmission/fellowship-4/ → `🎙️ 회의록` 탭
- 9전도회 소통방 연동: https://heaven0115.github.io/harvestermusicmission/fellowship-9/ → `🎙️ 회의록` 탭
- 사역 통합 포털: https://heaven0115.github.io/harvestermusicmission/ → 「사역자 회의록」

## 화면과 기능

1. **회의 녹음** — `● 녹음 시작 / ⏸ 일시정지 / ▶ 계속 녹음 / ⏹ 녹음 종료`, 실시간 경과 시간(`MM:SS` / `HH:MM:SS`), 음량 막대(`AnalyserNode`), 실시간 받아쓰기 미리보기(`SpeechRecognition`, ko-KR, 미지원 브라우저는 조용히 넘어감).
   - iOS Safari 는 `audio/mp4`, Chrome 계열은 `audio/webm;codecs=opus` 를 자동 선택합니다.
   - `📁 오디오 파일 불러오기` 로 아이폰 음성 메모(m4a)·mp3·wav 를 불러올 수도 있습니다. 불러오거나 녹음한 오디오는 `<audio controls>` 로 미리 듣고 `💾 오디오 파일 저장` 으로 내려받습니다.
2. **자동 받아쓰기·정리** — 녹음이 끝나면 바로 파이프라인이 시작됩니다.
   - ⚙️ 설정에 **Apps Script URL** 또는 **내 Gemini API 키**가 있으면 오디오(base64)를 Gemini 로 보내 `transcript`(전체 받아쓰기 원문)와 구조화 JSON 을 받아 회의록에 채웁니다.
   - 연결 전에는 실시간 받아쓰기 결과(또는 직접 붙여넣은 원문)를 **로컬 정리 엔진**이 키워드로 5대 항목에 나눕니다. 원문을 고친 뒤 `✨ 회의록으로 정리` 를 다시 누르면 새로 정리됩니다.
3. **회의록 5대 항목(모두 편집 가능)** — 제목·모임 분류(`사역자`/`4전도회`/`9전도회`/`기타`)·날짜·참석자 / **안건별 논의**(안건 제목+상세) / **결정사항** / **담당자·마감일**(담당자·할 일·마감일 표) / **기도제목** / 접어 둔 **전체 받아쓰기 원문**.
4. **지난 회의록** — `localStorage` 자동 보관, 분류 필터(`전체`/`사역자`/`4전도회`/`9전도회`/`기타`)와 검색, 다시 열기·수정·삭제(인앱 확인 모달), `📋 복사해서 공유`(카톡·문자용 텍스트, iOS 폴백 포함), `📤 공유`(`navigator.share`), `.md`/`.txt` 저장, JSON 백업·복원(둥근 따옴표 `“ ”` 자동 정규화), **US Letter 인쇄/PDF**(`@page{size:Letter;margin:0.5in}`, 8.5×11in — A4 아님).
5. **주소 파라미터** — `?room=cpc4`(`4전도회` 자동 선택), `?room=cpc9`(`9전도회`), `?room=staff`(`사역자`), `?embed=1`(전도회 소통방 iframe용 — 상단바·푸터 숨김, 높이를 부모에 알림).

## 앱 설정 (⚙️)

| 항목 | 설명 |
| --- | --- |
| 모임 분류 기본값 | 새 회의록의 기본 분류 |
| Apps Script 웹앱 URL (선택) | 비워 두면 아래 「배포된 백엔드」의 기본 URL 을 씁니다. 이 기기에 다른 URL 을 넣으면 그 값이 우선합니다 |
| 내 Gemini API 키 (선택) | **이 기기 브라우저 localStorage 에만** 저장되고 받아쓰기 요청 때만 Google Gemini 로 전송됩니다. 저장소·서버에는 저장되지 않습니다. |

## 배포된 백엔드 (2026-12-22)

- Apps Script 프로젝트: **CPC 사역자 회의록 백엔드** (소유 계정 `heaven0115@gmail.com`, script id `1hao6DKoasZsxbdFYpJIRoaimRHag0ePtBOmLXNbK8LKzTu2UMqa0HeVU`)
- 웹 앱 URL (`/exec`) — `app.js` 의 `DEFAULT_API_URL` 에 기본값으로 들어 있음:
  `https://script.google.com/macros/s/AKfycbxiziO48kWyB-4pbDQlLz9VFFOOPxTvJtZvkeevuhvBqGYQkFchIDBXnCpixyqEDWGA/exec`
- 배포: 웹 앱 · 다음 사용자로 실행 **나** · 액세스 권한 **모든 사용자** · 버전 1 (2026-12-22 14:31 ET)
- 스크립트 속성: **`GEMINI_API_KEY`** (AI Studio · 프로젝트 `CPC Minutes` 에서 만든 키) — 등록 여부는 `?action=ping` 의 `hasKey` 로 확인. (선택: `GEMINI_MODEL`)
- 코드나 URL 을 바꿔 새 버전을 배포해 `/exec` 주소가 바뀌면 `minutes/app.js` 의 `DEFAULT_API_URL` 도 함께 고칩니다.

## Apps Script 백엔드 (`gas/code.gs`) — 새로 배포할 때

1. https://script.google.com → 새 프로젝트 → `gas/code.gs` 전체 붙여넣기.
2. 프로젝트 설정 → 스크립트 속성에 **`GEMINI_API_KEY`** 추가(값은 본인 Gemini API 키). (선택: `GEMINI_MODEL`)
3. [배포] → [새 배포] → 유형 **웹 앱** · 실행 계정 **나** · 액세스 권한 **모든 사용자**.
4. 나온 `/exec` 주소를 `app.js` 의 `DEFAULT_API_URL` 에 넣거나, 앱 ⚙️ 설정의 **Apps Script 웹앱 URL** 에 붙여넣고 저장.

동작: `ping`(상태 확인), `transcribeMinutes`(오디오 base64 → Gemini `generateContent`, JSON 스키마 출력, 모델 폴백). 키가 없으면 `{ok:false, code:'no_api_key'}` 를 돌려주고 앱은 로컬 정리 안내로 이어집니다. **백엔드는 오디오·회의록을 시트나 드라이브에 저장하지 않습니다.**

## 연동 지점

- `fellowship-common/app.js` 의 `TABS` 에 `{ id:'minutes', label:'회의록', icon:'🎙️' }` — `renderMinutes()` 가 `../minutes/?embed=1&room=cpc4|cpc9` iframe 과 「단독 앱 열기」 버튼을 그립니다. 같은 origin 이라 `localStorage` 가 단독 앱과 100% 공유됩니다.
- `portal.js` 의 `TOOLS` 에 「사역자 회의록」 등록.
- `../portal-nav.js` 포함(하단 알약 내비게이션).

## 파일

`index.html` · `styles.css` · `app.js` · `manifest.webmanifest` · `icon-180.png` · `icon-192.png` · `icon-512.png` · `gas/code.gs` · `README.md`
