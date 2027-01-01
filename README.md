# Harvester Ministry · 사역 통합 포털

세리토스장로교회 유효석 목사의 사역 도구 30개를 한 화면에 모은 소개·체험 포털입니다.

- 배포 주소: https://heaven0115.github.io/harvestermusicmission/
- 정적 파일만 사용합니다 (`index.html`, `portal.css`, `portal.js`). 빌드 과정 없음, 추가 비용 없음.
- 대외 공개 가능한 소개·체험 페이지만 담습니다. 교인 개인정보, 비밀번호/PIN, API 키, 비공개 문서는 넣지 않습니다.
- 검색 노출을 막기 위해 `noindex, nofollow` 로봇 메타 태그를 두었습니다.

## 구성

| 구역 | 내용 |
| --- | --- |
| 히어로 | 사역 소개, 핵심 수치(설교 404편 · 색인 13,764권 · 매일 콘텐츠 5종 · 웹앱 30개) |
| 결과물 체험 | 최신 매일성경 설교(2026-12-31 이사야 66:1–24)로 만든 카드뉴스 5장 · 본문 주해 · 강단 18pt 요약 · 쇼츠·팟캐스트 · 소그룹 교재 5단계 |
| 사역 흐름 | 주간 원고 → 매일 자동 발행 → 교회 행정·교인 연결, 이번 주 본문 흐름 |
| 내 사역 도구 | 30개 앱 런처 (분야 필터 + 이름·설명 검색) |

## 폴더

- `weekly/` — 「사역의 한 주」 주간 보드·설교 서재 (기존 루트 앱을 옮긴 곳)
- `archive/`, `full/` — 설교 아카이브 데이터와 원고 본문·원어 이미지 (`weekly/`가 `../`로 읽습니다)
- `hub/` — 교회 사역 앱 안내판. 하위 앱들의 「사역의 한 주」 링크는 `../weekly/`를 가리킵니다.
- `word-guide/` — 「성경원어 분석자료 안내」 (원작: 목사의 서재 · 프레드릭턴한인교회 윤명중 목사, 21쪽 소책자). 단원 1~8, 약어·용어 색인 54항목을 한 화면에 담았습니다.
- `bookshelf/` — 「내 원드라이브 서재」. 원드라이브에 모은 PDF 8,817권(스캔북 4,655 + 주석·신서 4,162, 373.1GB)을 표지 책장으로 보여 주고, 책을 고르면 「원드라이브에서 PDF 열기」로 원문이 바로 열립니다. 독서 상태·별점·메모는 브라우저(localStorage)에만 저장됩니다. 목록 데이터는 `bookshelf/books.js`(`ONEDRIVE_BOOKS`, `ONEDRIVE_LIBRARY_STATS`)입니다.
- `worshipflow/` — 「하베스터 워십플로우」 (2027-01-01). 예배 준비부터 현장 송출까지 100% 무료·무제한 웹앱. 예배 순서표(주보 붙여넣기 자동 파싱·역할 필터·시각 자동 계산·인쇄), 찬양·송폼 라이브러리, 설교·성경 빠른 슬라이드, 진짜 `.pptx` 내보내기(PptxGenJS, `vendor/pptxgen.bundle.js`), 현장 송출 창(`?mode=live`)·무대 프롬프터(`?mode=stage`, BroadcastChannel+localStorage 동기화), canvas 움직이는 배경 5종(PNG·WebM 저장), 달력 일정·JSON 백업. 데이터는 `localStorage.harvester_worshipflow_v1`, 방문자 집계는 `portal-nav.js`(app_id `worshipflow`).
- `choir-ppt/` — 「찬양대 가사 PPT 스튜디오」. 유튜브 링크(제목·썸네일 자동)와 가사만 넣으면 원본 양식 그대로(10.00×5.62in·40pt 굵은 두 줄·가운데 정렬) `.pptx`를 브라우저에서 만듭니다. 원본 양식은 `choir-ppt/template.pptx`, 생성은 `vendor/jszip.min.js`. 슬라이드는 `localStorage`와 `#fill=` 링크(UTF-8 Base64URL)로 오갑니다. 🔍 **가사 검색**(`lrclib.net` API — 유튜브 제목에서 곡명을 정제해 최대 4개 검색어로 찾고, 결과 패널에서 누르면 가사 입력·슬라이드까지 자동 반영. 손으로 넣은 가사는 `localStorage.choir_ppt_lyric_cache_v1`에 남겨 다음 검색에서 '내 기록'으로 먼저 보여 줌. 없으면 구글 검색·직접 붙여넣기 안내)과 📚 **곡 보관함**(`localStorage.choir_ppt_library_v1`, 저장·덮어쓰기·불러오기·삭제·검색)이 있습니다.
- ☁️ **교회 공용 곡 보관함**(`choir-ppt/index.html`, 2026-12-12): Supabase `cpc-fellowship`(`ucjatlhehtxsynvjvrwb`)의 `public.choir_ppt_songs` + RPC 3종(`list_choir_songs`·`save_choir_song`·`delete_choir_song`). 테이블은 RLS로 anon 직접 접근을 막고 RPC로만 읽고 씁니다(삭제는 담당자 코드 `0420`). 곡마다 제목·제목 정규화 키·예배일·부·유튜브 주소·채널·썸네일·가사 원문·슬라이드 배열(jsonb)·올린 사람·수정 시각을 저장하고, 화면의 「📚 곡 보관함」은 기본 탭이 「☁️ 교회 공용 보관함」, 옆 탭이 「📱 내 기기 보관함」입니다. 유튜브 「불러오기」와 「🔍 가사 검색」은 LRCLIB보다 공용 보관함을 먼저 조회해, 이미 올려둔 곡이면 저장된 슬라이드 짜임새 그대로 채웁니다. SQL 원문은 `work/choir_songs/choir_ppt_songs.sql`, 첫 곡은 「영원한 주 찬양하여라!」(2026-12-27 · 2부 · 19장).
- `hosanna/` — 「호산나 어린이 합창단 · 오케스트라」. 한/영 전환, 단원·보호자 명부(합창단/오케스트라 필터·검색·JSON/CSV 가져오기·내보내기), 연습일별 출석/결석/지각과 결석 사유, 간식 당번표, 유튜브·오디오 연습 음원 임베드. 모든 기록은 브라우저(localStorage)에만 저장되고 예시 단원 5명이 들어 있습니다.
- `cafe/` — 「교회 카페 주문·픽업」 (2026-12-13). 사진 한 장으로 메뉴 등록(브라우저에서 420px JPEG로 줄여 저장)·한 번에 품절 토글·주문 번호 발급·픽업 호출, 그리고 태블릿/TV용 대형 번호판(`?mode=display`, 전체화면·알림음). 폰과 TV는 Supabase Realtime 공개 채널(`realtime:cafe-<기기 연결 이름>`, 표는 만들지 않고 broadcast만 사용)로 이어지고, 같은 브라우저 안에서는 `BroadcastChannel`·`localStorage`로 즉시 연동됩니다. 메뉴·주문은 각 기기 `localStorage.cafe_state_v1`에 남습니다. 다른 교회에 나눌 단일 HTML은 `share-kit/files/share-cafe.html`(= `downloads/교회카페_주문픽업_단일HTML.html`, `tools/build_cafe_single.py`로 생성).
- `church-web/` — 「하베스터 주보·홈페이지 스튜디오」. 대화형 빌더(8단계)·실시간 미리보기·단독 `index.html` 내보내기, 올인원 교회 홈페이지(`?view=site`), 주보 텍스트 자동 정리. 샘플 데이터는 세리토스 장로교회이며 브라우저(localStorage)에만 저장됩니다.

## 데이터

포털의 결과물 체험은 `hmm-deploy/portal-latest.json` 과 `daily-word/data.json` 을 브라우저에서 불러와 최신 날짜로 다시 그립니다(불러오지 못하면 `portal.js` 의 기본값으로 그립니다).

- `portal-latest.json` — `showcase`(설교 한 편: 날짜·본문·제목·주해·강단 요약·소그룹 교재·블로그), `headlines`(날짜별 설교 제목), `cardnews`(날짜별 카드뉴스 5장 이미지 경로). 날짜를 올릴 때는 `showcase` 와 `cardnews` 를 함께 맞춥니다.
- `showcase/<날짜>/card_01.jpg`~`card_05.jpg` — `downloads/매일성경_카드뉴스_<날짜>/card_01.png`~`card_05.png` 를 900×1125 JPEG(약 180~220KB)로 줄인 것.
- `daily-word/data.json` — 「이번 주 본문 흐름」(한국 시간 기준 이번 주, 오늘/이번 편 강조), 결과물 체험 머리말, 쇼츠·팟캐스트 링크가 이 데이터를 따라 자동으로 바뀝니다.
