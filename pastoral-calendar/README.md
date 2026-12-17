# 📅 하베스터 목회 달력 (pastoral-calendar)

세리토스 장로교회 유효석 목사의 목회 달력 웹앱입니다. 피클 미니앱
`mini_pastoral_calendar/`와 같은 소스·같은 데이터를 씁니다.

- 주소: https://heaven0115.github.io/harvestermusicmission/pastoral-calendar/
- 포털: 사역 통합 포털 33번째 도구(교적·심방·행정) — `portal.js`의 `TOOLS` 참고
- 공통 내비: `../portal-nav.js` (목사님 기기 전용 `<🏠 메인>` 바 + `app_visits` 방문자 집계)

## 무엇이 들어 있나

| 파일 | 내용 |
| --- | --- |
| `index.html` | 화면 뼈대(월간 그리드·목록·시트·인쇄 루트) |
| `styles.css` | 네이비·골드·미색 테마, 모바일/와이드/다크, 인쇄(Letter·타블로이드) |
| `app.js` | 달력 계산·일정·메모·설정·국가 선택·인쇄·사본 저장 |
| `data/almanac.js` | 2026–2100 음력·24절기·한국 공휴일·교단 교회력(침례교/장로교/감리교/개신교 공통) |
| `data/world.js` | 208개국·지역 공휴일(연도별 압축 문자열) + 1,762개 항목 이름 라벨 |

데이터는 `downloads/pastoral_calendar_ref/목회달력.html`(원본)에서 **데이터 표만** 추출한 것입니다.
폰트(base64)·렌더링 코드·UI는 가져오지 않았고 화면은 새로 작성했습니다.
추출·동기화 스크립트는 `/workspace/work_pastoral_calendar/`에 있습니다.

## 저장(localStorage) 키 — 기능별 분리

| 키 | 내용 |
| --- | --- |
| `hpc:settings` | 교회·목사·표어·성구·교단·표시 절기·테마 12색·용지 |
| `hpc:countries` | 선택한 나라·지역 코드 목록 |
| `hpc:note:YYYY-MM` | 그 달의 기도 제목·목회 메모 |
| `hpc:event:<id>` | 일정 1건(반복 규칙·제외 회차 포함) |
| `hpc:church:YYYY` | 그 해 교회력 직접 수정(removed·added·edited) |
| `hpc:last-view` | 마지막으로 보던 연·월 |

로드할 때 저장값을 덮어쓰지 않습니다. 사용자가 고친 항목만 그 키에 씁니다.

## 고칠 때

1. `mini_pastoral_calendar/`에서 고치고 → `python3 work_pastoral_calendar/build_webapp.py`로 이 폴더에 동기화
2. `mini-app update <id> --file mini_pastoral_calendar/index.html --seen <marker>` 로 미니앱 반영
3. `git add -A && git commit && git push` → GitHub Actions(pages build and deployment) 확인
