# 🖍️ 하베스터 나만의 주석 (my-commentary)

책을 읽다 **밑줄 친 쪽 사진**을 올리면 글자를 읽어(OCR) **성경 구절·주제 태그**를 자동으로 채워 주고,
설교를 준비할 때 **성경 본문별(구약·신약 66권) · 주제별 · 책별**로 꺼내 보는 주석 노트 웹앱입니다.

- 주소: https://heaven0115.github.io/harvestermusicmission/my-commentary/
- 포털: 사역 통합 포털 34번째 도구(설교·말씀·미디어) — `portal.js`의 `TOOLS` 참고
- 공통 내비: `../portal-nav.js` (목사님 기기 전용 `<🏠 메인>` 바 + `app_visits` 방문자 집계 — 앱 ID `my-commentary`)

## 무엇이 들어 있나

| 파일 | 내용 |
| --- | --- |
| `index.html` | 화면 뼈대(마스트헤드·검색·모드 탭·카드 목록·편집/상세/동기화 모달) |
| `styles.css` | 아이보리·다크 네이비·골드 서재 테마, 글씨 크기 3단(보통/크게/아주 크게), 다크 화면, 모바일/데스크톱 |
| `app.js` | 저장·검색·필터·성경 66권 구절 파싱·주제 추출·OCR·인용 복사·편집·백업·동기화 |
| `schema-commentary.sql` | ☁️ 클라우드 주석함용 Supabase SQL(관리자가 한 번 실행 — 그 전에는 앱이 조용히 「준비 안 됨」 안내) |

## 기능

1. **밑줄 사진 → 글자 읽기(OCR)**
   - 📷 카메라 촬영(`capture="environment"`) · 🖼️ 사진첩 선택
   - 브라우저에서 최대 1400px·JPEG로 줄여 보관하고 미리보기
   - `Tesseract.js`(CDN, `kor+eng`)로 글자 추출 · 진행률 표시 · 언제든 그만두고 직접 입력
   - 읽은 글자에서 **성경 구절**(66권 전체 이름 + 표준 약어, `장:절`, `장`, `편`)과 **주제 태그**(은혜·믿음·기도·십자가 등 36가지)를 자동으로 찾아 입력칸에 채움
2. **설교 준비용 꺼내 보기**
   - 통합 검색(밑줄·책 제목·저자·쪽수·성경 구절·주제·메모)
   - 전체 / 성경 본문별(구약·신약 66권) / 주제별 / 책별
   - 카드마다 **📋 설교문 인용 복사** — `[책 제목, 저자, p.OO] "밑줄 내용" (관련 본문)`
   - 카드를 누르면 책 사진 크게 보기·인용 형식 확인, 화면에서 바로 편집·삭제
   - 처음 방문자를 위한 샘플 주석 3건(이사야·로마서·시편) — 언제든 수정·삭제 가능
3. **모바일·PC 연동 및 백업**
   - 기본은 이 브라우저의 `localStorage` 저장
   - ⬇ JSON 내보내기 / ⬆ JSON 불러오기(합치기·새로 바꾸기)
   - 📋 **동기화 코드**(LZString 압축 `HMC1:…`) — 폰에서 만들어 PC에서 붙여넣기, 또는 `#code=` 링크·QR(짧은 코드)
   - ☁️ **클라우드 주석함** — 개인 주석함 코드(영문·숫자 6자 이상) 기반. 공개 Supabase 설정은 anon 키만 쓰며, 테이블·RPC는 `schema-commentary.sql`을 Supabase SQL Editor에서 실행해야 켜집니다. 실행 전에는 앱이 「아직 개설되지 않음」 안내를 조용히 보여 주고 동기화 코드를 권합니다.
4. **노안 대비 & 방문자 수**
   - 상단 **글씨 크기 보통 / 크게 / 아주 크게** (html font-size 배율, `localStorage`에 기억)
   - ☾/☀ 밝은/어두운 화면
   - `portal-nav.js` 방문자 집계(오늘·누적 배지)

## 저장(localStorage) 키

| 키 | 내용 |
| --- | --- |
| `hm_my_commentary_v1` | `{ v, app, savedAt, notes: [...] }` — 주석 전체(사진 data URL 포함) |
| `hm_my_commentary_fs` | 글씨 크기 `md` / `lg` / `xl` |
| `hm_my_commentary_theme` | `light` / `dark` |
| `hm_my_commentary_cloudkey` | 마지막으로 쓴 개인 주석함 코드(클라우드가 켜졌을 때) |

기기 저장 공간이 차면 그 주석의 사진만 빼고 글을 저장하며 안내를 띄웁니다.

## 외부 연결

- `Tesseract.js 5.1.0` · `tesseract.js-core 5.1.1` · 학습 데이터 `tessdata.projectnaptha.com/4.0.0` (OCR — 첫 사용 때만 불러옴)
- `lz-string 1.5.0` · `qrcode-generator 1.4.4` (동기화 코드 압축 · QR)
- Supabase `ucjatlhehtxsynvjvrwb` 공개 anon 키 — 방문자 집계(`portal-nav.js`)와 클라우드 주석함 RPC 전용
