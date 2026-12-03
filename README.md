# LIVEBUS HP type03 — B안 "ROUTE"

`2026_AF_livebusHP` 의 B안(`b.html`)을 2026-12-03 에 따로 떼어 온 프로젝트.
원본 폴더는 건드리지 않았고, 이후 B안 작업은 이 폴더에서 한다.

## 실행

```
npm install
npm run dev
```

터미널에 표시되는 주소(예: http://localhost:5173/)로 연다. 메인 페이지가 곧 B안이다.

## 파일

| 경로 | 내용 | 원본 |
| --- | --- | --- |
| `index.html` | 페이지 구조 | `b.html` (내용 그대로, 이름만 변경) |
| `src/b/main.js` | 동작 | 그대로 |
| `src/b/viz.js` | 정류장 01~04 인터랙티브 그림 | 그대로 |
| `src/b/style.css` | 모양 | 그대로 |
| `src/service-preview/copy.js` | 서비스 설명 문구 (`SERVICE_COPY` 사용) | 그대로 |
| `src/assets/Icon.svg` | 티커 아이콘 | 그대로 |
| `src/showcase/assets/{bms,bit,bis}.mp4` | 카드 영상 3개 (1080×1080, 8초, 소리 없음). 힉스필드(Kling 4.0) 생성본을 후처리: BIT 는 빈 화면에 도착 안내 화면 합성, BIS 는 깨진 글자 제거, BMS 는 이음매 없는 반복 | 2026-12-03 새로 만듦 |
| `src/showcase/assets/*-poster.jpg` | 영상이 뜨기 전·동작 줄이기에서 보이는 대기 이미지 | 2026-12-03 새로 만듦 |
| `src/showcase/assets/{bis,bit,bms}.jpg` | 이전 카드 사진. 지금은 쓰지 않음 (지워도 됨) | 그대로 |
| `src/showcase/fonts/` | Poppins 400·500 | 그대로 |

## 원본과 다른 점

- `b.html` → `index.html` (주소 끝에 `/b.html` 을 붙이지 않아도 된다)
- `vite.config.js`: 입력이 하나라 기본 설정으로 줄였다
- `package.json`: 이름만 `livebus-hp-type03`
