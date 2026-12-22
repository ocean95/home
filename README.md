# home

주말 국내 관광지 탐색 서비스입니다. 공공 관광정보를 지역과 카테고리로 좁혀 당일치기 갈 곳을 고릅니다. 기획 내용은 [PRD.md](PRD.md)에 있습니다.

## 시작하기

```bash
git clone https://github.com/ocean95/home.git
cd home
npm install
npm run dev
```

브라우저에서 `http://localhost:5173`을 엽니다.

## 관광정보 API 설정

목록과 상세는 한국관광공사 국문 관광정보 서비스(GW)를 서버에서 중계해 가져옵니다. 키가 없으면 샘플 데이터를 보여 줍니다.

- 로컬: `.env.example`을 `.env.local`로 복사하고 `TOUR_API_KEY`에 일반 인증키(Decoding)를 넣습니다.
- Cloudflare Pages: 프로젝트 설정의 변수에 `TOUR_API_KEY`를 Secret으로 추가하고 다시 배포합니다.

## 명령어

| 명령어 | 설명 |
|---|---|
| `npm run dev` | 개발 서버 실행 |
| `npm run build` | 배포용 파일을 `dist/`에 생성 |
| `npm run preview` | 빌드 결과 미리 보기 |
| `npm run lint` | 코드 검사 |

## Cloudflare Pages 배포

GitHub 저장소를 연결하면 `main`에 푸시할 때마다 자동으로 배포됩니다.

| 설정 | 값 |
|---|---|
| Framework preset | `None` 또는 `Vite` |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Production branch | `main` |
| Node 버전 | `.node-version` 파일(22)을 따름 |

## 참고

- 환경설정 비밀 파일(`.env` 등)과 임시 파일은 `.gitignore`로 제외되어 저장소에 올라가지 않습니다.
- `src/data/spots.js`의 샘플은 API를 쓸 수 없을 때의 대체 데이터입니다.
