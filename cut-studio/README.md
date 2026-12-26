# 하베스터 컷 스튜디오 (cut-studio)

브라우저 안에서만 영상을 처리하는 무료 웹 편집 도구 — 무음 자동 컷 · 음량 -14 LUFS 정규화 · 직접 구간 자르기 · 배속 · 해상도 선택 → MP4/SRT 다운로드.

- 주소: https://heaven0115.github.io/harvestermusicmission/cut-studio/
- 버전 태그: `?v=20261226a`
- 로그인 · 서버 업로드 · 설치 없음. 모든 처리는 방문자의 브라우저에서 이뤄진다.

## 동작 구조

- `index.html` — 단일 파일 앱 (UI + 편집 로직). 초기 화면은 즉시 열리고, **처음 편집 버튼을 누를 때만** ffmpeg.wasm 엔진을 받는다.
- `vendor/ffmpeg.js` · `vendor/814.ffmpeg.js` — `@ffmpeg/ffmpeg@0.12.6` UMD 래퍼/워커 (MIT). 같은 폴더에서 상대 경로로 워커를 찾는다.
- `vendor/util.js` — `@ffmpeg/util@0.12.1` UMD (MIT).
- `vendor/core/ffmpeg-core.js` · `.wasm` — `@ffmpeg/core@0.12.6` **단일 스레드** 코어 (MIT).
  GitHub Pages 는 COOP/COEP 헤더를 보낼 수 없어 `SharedArrayBuffer` 가 없으므로 멀티스레드(`-mt`) 코어는 쓰지 않는다.

### 엔진 파일을 받는 순서 (자동 폴백)
1. jsDelivr CDN `https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/umd`
2. unpkg CDN `https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd`
3. 이 사이트 내장 `vendor/core/`

받은 JS/WASM 은 Blob URL 로 감싸 `ffmpeg.load({ coreURL, wasmURL })` 에 넘긴다 (CORS·워커 오류 없음).

## 편집 파이프라인

컷은 `trim/concat` 대신 **한 번에 흘려보내며 버리는 `select`/`aselect`** 필터로 처리한다 (wasm 메모리 한도에서 긴 영상도 버티게).

```
[0:v]select='not(between(t,S,E))*...',setpts=N/FRAME_RATE/TB[vcat]
[0:a]aselect='not(between(t,S,E))*...',asetpts=N/SR/TB[acat]
[vcat]scale=…,format=yuv420p[vout]
[acat]atempo=…,loudnorm=I=-14:TP=-1.5:LRA=11,aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo[aout]
```

- 출력: `libx264 -preset ultrafast -crf 23` · `aac 128k` · `-movflags +faststart`
- ffmpeg 5.1 (wasm) 은 `loudnorm` 뒤 채널 레이아웃이 비어 AAC 연결이 실패하므로 `aformat=…channel_layouts=stereo` 를 반드시 붙인다.
- 소리 트랙이 없는 영상은 자동으로 무음(오디오) 필터를 뺀다.
- 진행률: ffmpeg `progress` 이벤트 + 로그의 `time=` 값을 함께 사용.

## 테스트

로컬 검증은 Playwright Chromium 으로 실제 파일(`60.6초 1080×1920 MP4`)을 올려
무음 찾기(22.95s~23.71s, 48.41s~49.16s) → MP4 만들기 → 다운로드 → 공유용 경량 MP4 까지 확인했다.
결과: 60.6초 → 59.0초 · 1080×1920 · -14 LUFS(측정 -13.7) · 43초 소요(헤드리스) · 공유용 720×1280 4.5MB.
