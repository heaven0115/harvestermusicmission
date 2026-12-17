# 🌱 교회 사역 도구 나눔방 (share-kit)

개척교회·선교지·작은 교회 목회자에게 그대로 건네는 무료 사역 도구 모음입니다.
주소: https://heaven0115.github.io/harvestermusicmission/share-kit/

- 설치·가입·서버 없이 **파일 하나(.html)** 로 동작합니다.
- 모든 예시는 가상 교회 **은혜샘교회 / 홍길동 목사** 입니다. 실제 교인 정보·입장 코드·Supabase 키는 넣지 않습니다.
- 입력은 각 기기의 브라우저 저장소(localStorage)에만 남습니다.

## 도구 7종 (`files/`)

| 파일 | 도구 | 원본 |
| --- | --- | --- |
| `share-absence.html` | 주일 출석·결석·심방 체크 | (기존) |
| `share-choir.html` | 찬양대·소그룹 관리 | (기존) |
| `share-directory.html` | 교회 교적부 | (기존) |
| `share-cafe.html` | 교회 카페 주문·픽업 | (기존) |
| `share-pastoral-calendar.html` | 하베스터 목회 달력 (2026–2031, 18개국 절기) | `pastoral-calendar/` |
| `share-bible-guide.html` | 성경 길잡이 (66권·536장·플랜·지도) | `bible-guide/` |
| `share-fellowship-qr.html` | 전도회 소통방 & 월례회 QR 출석 | `fellowship-4/` · `fellowship-common/` |

`index.html`의 마지막 타일은 `../church-web/`(주보·홈페이지 스튜디오)로 이어집니다.

## 다시 만들 때 (목회 달력 · 성경 길잡이)

두 파일은 원본 앱을 **단일 HTML로 합쳐서** 만듭니다. 원본을 고친 뒤:

```bash
python3 /workspace/work_share_kit/build.py
```

- `build.py`가 `pastoral-calendar/` · `bible-guide/` · `fellowship-common/vendor/qrcode.min.js`를 읽어
  `share-kit/files/`에 세 파일을 다시 씁니다.
- 목회 달력은 2026–2031년, 한국 공휴일·24절기·전통 명절·주요 기념일 + 18개국 절기만 넣어 245KB로 줄였습니다
  (`hmm-deploy/pastoral-calendar`는 2026–2100 전체, 2.6MB).
- 저장 키는 개인 앱과 섞이지 않게 `hsk:`(목회 달력) · `shfb4:`(전도회) · `bg_`(성경 길잡이)를 씁니다.
- 전도회 QR 화면 원본은 `work_share_kit/fellowship_share_src.html`이고, 빌드할 때 QR 라이브러리(qrcode.min.js)를 인라인합니다.

## 배포

```bash
git add share-kit && git commit -m "🌱 나눔방: ..." && git push
```

GitHub Actions `pages build and deployment`가 성공하면 라이브에 반영됩니다. 파일을 고치면 `index.html`의
`?v=YYYYMMDDx` 캐시 버스터도 함께 올려 주세요.
