# ☕ 하베스터 모임 주문 노트 (order-note)

여러 사람이 커피숍·식당에서 주문할 때 **사람별·메뉴별 주문을 빠르게 받아적고**,
가게마다 **메뉴판 사진을 찍어 올리면 메뉴가 자동으로 업데이트**되는 모임 주문 노트 웹앱입니다.

- 주소: https://heaven0115.github.io/harvestermusicmission/order-note/
- 성도님 주문 링크(폰): https://heaven0115.github.io/harvestermusicmission/order-note/?store=gaius-coffee&view=member
- 포털: 사역 통합 포털 **35번째 도구**(모임·공동체) — `portal.js`의 `TOOLS` 참고
- 공통 내비: `../portal-nav.js` (목사님 기기 전용 `<🏠 메인>` 바 + `app_visits` 방문자 집계 — 앱 ID `order-note`)

## 무엇이 들어 있나

| 파일 | 내용 |
| --- | --- |
| `index.html` | 화면 뼈대(마스트헤드·주문 노트·주문서·메뉴판 스캔·메뉴 관리·탭바) |
| `styles.css` | 종이·에스프레소·카라멜 카페 테마, 글씨 크기 3단(보통/크게/아주 크게), 글꼴 3종(고딕/명조/고운돋움), 모바일·데스크톱 |
| `app.js` | 저장·주문·주문서·OCR(메뉴판 스캔)·메뉴 편집·가게 관리·JSON 백업/복원 |

## 기능

### 1. 📝 주문 노트
- **가게 선택**: `☕ Gaius Coffee`(연말 교회 커피 대접용 무료 프리셋 — 메뉴값 대신 `☕ 무료 대접` 표시), `☕ CAFE Bleu BAKERY`(실제 메뉴판), `☕ 기본 카페 메뉴`, `🍽️ 기본 식당 메뉴`, `＋ 새 가게 추가`
- **사람 추가/선택**: 이름 입력 + 최근 사람 칩 + `＋ 익명 (1번…)`. 사람 칩을 누르면 그 사람이 주문할 차례(활성)가 되고, 활성 칩에서 이름 바꾸기 ✏️·빼기 ✕. **이름 칸에 이름을 적은 채로 메뉴를 바로 탭해도 그 이름으로 자동 추가·주문**되며, Enter로도 이름이 추가됩니다
- **옵션 원터치**: 온도(`🧊 아이스` / `🔥 핫`) · 사이즈(`S`/`M`/`L`) · 커스텀 칩 12종(`디카페인`, `샷 추가`, `연하게`, `얼음 적게`, `오트밀크`, `아몬드밀크`, `두유`, `시럽 적게`, `덜 달게`, `휘핑 빼기`, `To-Go`, `매장`) · 직접 메모. 고른 옵션은 다음에 탭하는 메뉴에 붙습니다(`↺ 옵션 비우기`). **☕ Gaius Coffee에서는 옵션 패널(`#optPanel`)을 숨기고 옵션을 비워** 1️⃣ 사람 → 2️⃣ 메뉴 로 바로 고를 수 있습니다(다른 가게는 3️⃣ 메뉴)
- **메뉴 탭 → 주문 추가**: 같은 사람·같은 메뉴·같은 옵션이면 수량이 자동 합산. 품절 메뉴는 `Sold Out` 배지와 함께 비활성·흐리게 표시, 분류 칩으로 메뉴를 좁혀 보기
- **🚫 품절(Sold Out) 설정**: 메뉴 패널 헤더의 버튼을 켜면 메뉴 버튼을 탭할 때 주문 대신 `item.out`(품절)이 토글됩니다(🛠 메뉴 관리의 품절 토글과 같은 데이터). 다시 누르면 일반 주문 모드로
- **＋ 메뉴 추가(빠른 추가)**: `메뉴를 탭하세요`(`3️⃣`, ☕ Gaius Coffee는 `2️⃣`) 헤더의 `＋ 메뉴 추가` 버튼 → 패널 안에 인라인 입력창이 열리고 이름만 적고 `추가`(또는 Enter)를 누르면 기본 분류 `커피`·가격 `0`으로 즉시 메뉴에 추가됩니다(☕ Gaius Coffee는 실시간 브로드캐스트되어 성도님 폰에도 바로 반영)
- **🔗 성도님 주문 링크 복사**: ☕ Gaius Coffee를 보는 목사님 기기(일반 주소)에만 보이는 작은 버튼 — 위 성도님 주문 링크를 클립보드에 복사합니다
- 하단 `📋 주문서 보기 · N잔 · 금액` 플로팅 버튼(무료 대접 가게는 `☕ 무료 대접`)

### 2. 📋 주문서 (카운터 제시용)
- **⏱ 주문 순서대로 모드**: 먼저 주문한 순서(`at` 오름차순)대로 `1번, 2번, 3번…` — 순번·주문 시각(HH:MM)·주문자·메뉴(＋옵션/메모)·수량 −/＋·전달 완료 체크·빼기. `☕ Gaius Coffee`에서는 이 보기가 기본
- **🧾 메뉴별 합계 모드**: 같은 메뉴·옵션끼리 묶어 `아이스 아메리카노 (L) × 3` + 단가·총액·누가 몇 잔인지까지. 총 잔수·총 예상 금액 표시
- **👥 사람별 보기 모드**: 사람별 내역 + 받기/전달 완료 체크박스(☑ 모두 전달), 수량 −/＋, 빼기
- `📋 카톡/문자 복사`: 현재 보기 모드에 따라 `[주문 순서대로]` 또는 `[사람별]` + `[메뉴별 합계]` + `총 N잔 · 금액` 텍스트 복사
- `🧹 새 주문 시작 (초기화)`

### 3. 📷 메뉴판 스캔 (사진 → OCR → 메뉴 업데이트)
- 가게별로 `📷 메뉴판 찍기`(`capture="environment"`) / `🖼️ 사진 선택 (여러 장)`
- `Tesseract.js 5.1.0` (`kor+eng`)로 글자 인식 — 진행률 표시
- **두 단계 전처리**: 흑백 + 명암 대비 늘이기(2%~98%) → 세로 칸 자동 분리(글자 없는 세로 여백 찾기: `COFFEE | TEA | MILK | COOLERS`) → 칸마다 적응 이진화(지역 평균) → 확대(약 650px 폭) → `PSM 6`
- **한 줄 다중 메뉴 추출**: `House ...... 3.50`, `$12.50`, `12,000원`, `5.5` 같은 점선 리더·달러/원화 가격 패턴 인식. 점선 리더 제거, 가격 뒤 빨린 숫자 보정, 괄호 부제(`Honey Yuzu (꿀 유자)`, `Summer Midnight (Lemon + Peach)`) 병합, 달러 메뉴의 `550 → 5.50` 소수점 보정
- 결과는 **편집 가능한 리스트**(체크·이름·분류·가격 수정, 행 추가·삭제, 모두 체크/해제, 기존 메뉴와 비교 배지 `새 메뉴`/`기존 메뉴 5.50 → 6.00`)
- `✅ 선택한 메뉴(N)로 「가게」 업데이트`: 새 메뉴 추가 + 같은 이름(괄호 설명 무시) 기존 메뉴는 가격·분류 갱신(체크박스로 끄기), 원화 가격이 많으면 가게 통화를 자동으로 ₩로 전환
- `읽은 글자 그대로 보기` (접어 둔 디버그)

### 4. 🛠 메뉴 관리
- 가게 이름 저장, 통화(`$ 달러` / `₩ 원`), 가게 삭제, 새 가게 추가, 기본 프리셋 되돌리기
- 메뉴 추가(이름·분류·가격), 메뉴별 **품절** 토글 · **`🙈 숨김` / `👁 보이기`** 토글 · ✏️ 편집(이름·분류·가격) · 🗑 삭제
- **`🙈 숨김`**: 그날만 빼고 싶은 메뉴를 숨기면 `📝 주문 노트`와 성도님 주문 화면(`?view=member`) 모두에서 그 메뉴가 **아예 보이지 않습니다**(분류에 메뉴가 다 숨겨지면 분류 제목도 감춤, 전부 숨기면 `표시할 메뉴가 없어요 · 메뉴 관리에서 보이게 켜 주세요`). 숨긴 메뉴는 🛠 메뉴 관리에서 `🙈 숨김` 배지·흐린 표시로 남고 `👁 보이기`를 누르면 다시 나타납니다. 이미 들어온 주문서에는 영향이 없습니다
  - ☕ Gaius Coffee는 `gaius_menu` 스키마 변경 없이 `cat` 앞에 `HIDDEN::` 접두사를 붙여 저장(`HIDDEN::커피`)하고 읽을 때 되돌립니다. `upsert_menu` RPC(PIN 확인) 성공 후에만 반영되며 `menu-sync`·`sync-state`로 성도님 폰에도 즉시 전달됩니다
- `⬇ JSON 백업 내려받기` / `⬆ JSON 복원(합치기·새로 바꾸기)`

### 5. 노안 대비 & 방문자 수
- 상단 **글씨 크기 보통 / 크게 / 아주 크게**(html font-size 배율, `localStorage`에 기억)
- **글꼴 고딕 / 명조 / 고운돋움** 전환
- `portal-nav.js` 방문자 집계(오늘·누적) — 목사님 기기의 `<🏠 메인>` 바에서만 표시

### 6. ☕ Gaius Coffee 실시간 주문 (성도님 폰 ↔ 목사님 기기)
- **실시간 동기화**: `☕ Gaius Coffee` 전용 채널 — 같은 브라우저는 `BroadcastChannel('hm_order_note_gaius')` 즉시, 다른 기기는 Supabase Realtime Broadcast `realtime:hm-order-gaius`(WebSocket, 공개 publishable key = `index.html`의 `window.HM_ORDER_CLOUD`)로 1초 안에
  - 주문: `order-add` · `order-update`(수량·전달 체크·이름 변경) · `order-del` · `order-reset`. 받는 기기는 `id` 기준으로 중복 없이 병합하고(최신 변경 시각 `u`) 새 주문이 들어오면 `☕ 새 주문: 홍길동 · 바닐라 라떼` 토스트를 띄웁니다
  - 메뉴·품절·숨김: 목사님 기기에서 메뉴 추가·수정·삭제·`Sold Out` 토글·`🙈 숨김`/`👁 보이기` → `menu-sync`로 성도님 폰에도 즉시 반영
  - 입장 시: 채널에 들어오면 `sync-request` → 열려 있는 기기가 `sync-state`(현재 메뉴·품절·주문·사람)로 응답해 최신 상태를 맞춥니다
  - 상단(글씨 크기·글꼴 옆)에 작은 연결 상태 표시: `🟢 실시간 연결됨` / `🟡 연결 중…` (끊기면 자동 재연결·heartbeat 20초·화면 복귀 시 재동기화)
- **성도님 주문 링크 `?store=gaius-coffee&view=member`**
  - `?store=gaius-coffee`: 그 가게를 자동 선택
  - `?view=member`: **성도님 주문 전용 모드** — 가게 선택 칩(`store-row`), `📷 메뉴판 스캔`·`🛠 메뉴 관리` 탭, `🚫 품절(Sold Out) 설정`, `＋ 메뉴 추가`, `🔗 성도님 주문 링크 복사`, `🧹 새 주문 시작(초기화)`를 숨기고 상단에 `☕ 이름을 적고 원하시는 커피를 눌러 주세요 · 실시간으로 접수됩니다` 안내를 띄웁니다. 주문서는 읽기 전용(체크·수량·빼기 없음)이라 성도님이 다른 주문을 건드릴 수 없습니다
  - 성도님이 이름을 적고 메뉴를 탭하면 본인 폰에도 바로 보이고, 목사님 기기(일반 주소)의 `📋 주문서` → `⏱ 주문 순서대로`에 모든 성도님의 주문이 들어온 순서대로 쌓입니다
- **목사님 기기(일반 주소)**의 기존 기능(다른 가게, 스캔, 메뉴 관리, 품절 설정, 주문 순서대로 보기)은 그대로이고, `☕ Gaius Coffee` 화면에 `🔗 성도님 주문 링크 복사` 버튼이 함께 보입니다

### 7. ☕ Gaius Coffee 영구 저장 (Supabase DB · `cpc-fellowship` 프로젝트)
실시간 Broadcast 에 더해 같은 Supabase(`ucjatlhehtxsynvjvrwb`)의 테이블·RPC 로 주문·메뉴를 보존합니다 — **목사님 기기가 꺼져 있어도 주문이 남고, 성도님 폰이 언제 접속해도 DB에서 최신 상태를 받아옵니다.**

| 대상 | 방식 | 내용 |
| --- | --- | --- |
| `GET /rest/v1/gaius_menu?order=sort_order.asc` | anon 읽기 | 메뉴·품절·숨김(`cat`의 `HIDDEN::` 접두사). **0행이면 앱 기본 5종 유지** |
| `GET /rest/v1/gaius_orders?order=created_at_ms.asc` | anon 읽기 | 주문(주문 순서대로) |
| `POST /rest/v1/gaius_orders` | anon 주문 등록 | 성도님 폰(과 목사님 기기)에서 새 주문을 한 줄씩 저장 — 실패하면 `pendingOrders`에 두고 20초마다·`online` 때 다시 POST |
| `POST /rest/v1/rpc/gaius_admin` | 관리자 PIN | `{ p_pin, p_action, p_payload }` — `verify_pin` · `seed_menus`(items) · `upsert_menu` · `toggle_menu_out` · `delete_menu` · `toggle_order_done` · `update_order_qty`(0 이하 삭제) · `delete_order` · `clear_orders` |

- **초기 로드**: `☕ Gaius Coffee`를 고르거나 `?store=gaius-coffee&view=member` 로 열면 DB의 `gaius_menu`·`gaius_orders`를 GET 해 반영합니다(다른 탭에서 돌아올 때도 다시 읽음). DB 메뉴가 0행이면 기본 5종 그대로
- **관리자 PIN (인앱 모달)**: 앱 코드에는 PIN이 없습니다. 목사님 기기(일반 주소)에서 메뉴 추가·수정·삭제·품절·전달 체크·수량·주문 빼기·사람 빼기·초기화를 할 때 저장된 PIN 이 없으면 **인앱 PIN 모달**(`#pinModal`, `input[type="password"][inputmode="numeric"]` · Enter 제출 · Escape/배경 탭 닫기 · 틀리면 모달 안에 오류 표시)을 띄워 `verify_pin` 으로 확인하고 `localStorage('hm_order_note_gaius_pin')` 에 저장해 재사용합니다. `window.prompt`·`window.confirm` 은 쓰지 않습니다(iOS PWA·인앱 브라우저 대응). 취소하거나 확인이 실패하면 **로컬 주문·메뉴를 먼저 지우거나 바꾸지 않고** 그대로 둔 채 안내 토스트를 띄웁니다. PIN 확인을 취소한 뒤에도 다음 동작 때 모달이 다시 나타납니다(영구 차단 플래그 없음). **`?view=member` 성도 모드에서는 PIN을 묻지도 RPC를 부르지도 않습니다**
- **DB 반영 성공 뒤에만 로컬 반영**: ☕ Gaius Coffee 주문의 빼기(`del-order`)·사람 빼기(`del-person`)·수량 −/＋(`update_order_qty`, 0이 되면 삭제)·전달 체크(`toggle_order_done`)·모두 전달·새 주문 시작(`clear_orders`)과 메뉴 관리 작업(`upsert_menu`·`delete_menu`·`toggle_menu_out`·`seed_menus`)은 `ensureGaiusPin()` → `gaius_admin` RPC 성공을 기다린 뒤에야 로컬 상태를 바꾸고 `save()`·`render()`·`publish`/`publishMenu` 합니다
- **삭제 tombstone (60초)**: 지운 주문 ID 를 `deletedOrderIds` Map 에 60초 기록해, 늦게 도착한 `gaius_orders` 재조회(`gaiusApplyDbOrders`)나 다른 기기의 `sync-state` 가 방금 지운 주문을 되살리지 못하게 막습니다
- **🔐 DB 관리자 인증 배지**: 일반 모드(`?view=member` 아님) 상단에 `🔐 DB 관리자 인증됨` / `🔒 관리자 인증 필요 (누르면 PIN 입력)` 작은 배지를 두어, 이 기기에 저장된 관리자 PIN 이 있는지 바로 보고 눌러서 미리 입력하거나 다시 확인할 수 있습니다
- **인앱 확인·입력 모달**: `resetOrder`·사람 빼기·가게 삭제·프리셋 되돌리기·메뉴 삭제·백업 새로 바꾸기는 인앱 확인 모달(`#confirmModal`), 이름·가게 이름 입력은 인앱 글자 입력 모달(`#textModal`)을 씁니다
- DB 메뉴가 비어 있을 때 첫 메뉴 변경은 먼저 `seed_menus`(현재 메뉴 목록) 후 작업 RPC를 부릅니다
- `gaius_orders` 행은 `{ id, person_name, menu_id, menu_name, temp, size, tags(jsonb), memo, qty, done, created_at_ms }` — DB에서 읽은 주문은 `person_name` 으로 사람을 찾고(`db:이름`), 주문마다 한 행이라 같은 메뉴를 두 번 탭하면 별도 주문으로 들어갑니다(목사님 기기에서 수량 ＋/− 로 합칠 수 있음)
- 주문 초기화(`clear_orders`)는 `gaiusResetAt` 도 기록해 다른 기기의 옛 주문이 `sync-state` 로 되살아나지 않게 합니다

## 기본 프리셋 가게

| 가게 | 분류 | 메뉴 수 |
| --- | --- | --- |
| ☕ Gaius Coffee (무료 대접 · KRW 0) | 커피 5 (`핫 아메리카노`, `아이스 아메리카노`, `핫 헤이즐럿 라떼`, `아이스 헤이즐럿 라떼`, `드립커피`) | 5 |
| ☕ CAFE Bleu BAKERY (USD) | COFFEE 12 · Add-ons 3 · TEA 10 · MILK 8 · COOLERS 5 | 38 |
| ☕ 기본 카페 메뉴 (USD) | 커피 10 · 티·논커피 11 · 베이커리·사이드 7 | 28 |
| 🍽️ 기본 식당 메뉴 (KRW) | 식사 9 · 사이드·음료 2 | 11 |

기존 사용자의 `localStorage`에 `gaius-coffee` 프리셋이 없으면 `loadState()`가 다른 가게·주문을 그대로 둔 채 자동으로 추가합니다(사용자가 일부러 지운 프리셋은 `dismissedPresets`에 기록되어 되살아나지 않음).

## 저장(localStorage) 키

| 키 | 내용 |
| --- | --- |
| `hm_order_note_v1` | `{ v, app, savedAt, stores: [{id,name,currency,preset,menuAt,items:[{id,name,price,cat,out}]}], curStoreId, people: [{id,name}], orders: [...(u: 마지막 변경 시각)], recentPeople, dismissedPresets, gaiusResetAt }` |
| `hm_order_note_fs` | 글씨 크기 `md` / `lg` / `xl` |
| `hm_order_note_font` | 글꼴 `sans` / `serif` / `round` |
| `hm_order_note_gaius_pin` | ☕ Gaius Coffee 관리자 PIN (`verify_pin` 으로 확인 후 저장 — 앱 코드에는 없음) |

## 외부 연결

- `Tesseract.js 5.1.0` · `tesseract.js-core 5.1.1` · 학습 데이터 `tessdata.projectnaptha.com/4.0.0` (OCR — 첫 사용 때만 불러옴)
- Pretendard / Noto Serif KR / Gowun Dodum 글꼴 CDN
- Supabase `ucjatlhehtxsynvjvrwb` 공개 anon 키 — 방문자 집계(`portal-nav.js`) 전용
- Supabase Realtime Broadcast WebSocket `wss://ucjatlhehtxsynvjvrwb.supabase.co/realtime/v1/websocket` — `☕ Gaius Coffee` 실시간 주문 채널 `realtime:hm-order-gaius` (공개 publishable key)
- Supabase REST/RPC `https://ucjatlhehtxsynvjvrwb.supabase.co/rest/v1/` — `gaius_menu` · `gaius_orders` (anon GET·`gaius_orders` POST) · `rpc/gaius_admin` (관리자 PIN) — ☕ Gaius Coffee 영구 저장
- `BroadcastChannel('hm_order_note_gaius')` — 같은 브라우저의 여러 탭 즉시 동기화

## 테스트용 훅

`window.__ON` — `state`, `parseMenuText`, `priceOfToken`, `normName`, `buildOcrCanvas`, `detectColumns`, `cutRegion`, `adaptiveBinarize`, `finalizeOcrResults`, `isMember`, `device`, `rt`, `gaiusStore`, `publish`, `gaiusDb`, `deletedOrderIds` (화면 동작에는 쓰이지 않음)

## 실시간 동기화 메시지 (Supabase Realtime Broadcast / `realtime:hm-order-gaius`)

| type | payload | 뜻 |
| --- | --- | --- |
| `order-add` | `{ order, person }` | 새 주문 추가 |
| `order-update` | `{ order }` | 수량·전달 완료·주문자 이름 변경 (`u` 최신일 때만 반영) |
| `order-del` | `{ id }` 또는 `{ ids, personId }` | 주문 삭제(사람 빼기 포함) |
| `order-reset` | `{ storeId, resetAt }` | 주문 전체 초기화 |
| `menu-sync` | `{ storeId, menuAt, items, name, currency }` | 메뉴·품절 상태 전체 동기화 |
| `sync-request` | `{}` | 입장한 기기가 현재 상태 요청 |
| `sync-state` | `{ to, storeId, menuAt, items, orders, people }` | 요청한 기기(`to`)에 현재 상태 응답 |
