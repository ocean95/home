# home

주말 국내 관광지 탐색 서비스입니다. 공공 관광정보를 지역과 카테고리로 좁혀 당일치기 갈 곳을 고릅니다. 기획 내용은 [PRD.md](PRD.md)에 있습니다.

## 폴더

| 폴더 | 내용 |
|---|---|
| `frontend/` | React + Vite 화면 |
| `backend/` | FastAPI, 관광 데이터 동기화, 익명 게시판 |
| `docs/` | [백엔드 기획서](docs/BACKEND_PLAN.md), [DB 설계서](docs/DB_SCHEMA.md) |

## 처음 한 번 (PowerShell)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python -m pip install -r requirements.txt
Copy-Item .env.example .env   # .env가 없을 때만. TOUR_API_KEY를 넣습니다.
.\.venv\Scripts\python -m app.services.sync
cd ..\frontend
npm install
```

## 실행

터미널 두 개를 씁니다.

```powershell
cd backend; .\.venv\Scripts\python -m uvicorn app.main:app --reload --port 8000
```

```powershell
cd frontend; npm run dev
```

- 화면: http://localhost:5173
- API 문서: http://localhost:8000/docs

## Supabase 연결

1. Supabase에서 프로젝트를 만듭니다.
2. `backend`에서 `.\.venv\Scripts\python set_db_url.py`를 실행해 **Connect → Session pooler** 주소와 DB 비밀번호를 입력합니다. 접속에 성공하면 `backend/.env`에 저장됩니다.
3. `backend`에서 `.\.venv\Scripts\python -m app.services.sync`를 실행합니다. 테이블을 만들고(RLS 켬) 관광지를 저장합니다.
4. 백엔드를 다시 시작하고 http://localhost:8000/api/health 가 `postgresql`인지 확인합니다.

## 검사

```powershell
cd backend; .\.venv\Scripts\python -m pytest -q
```

```powershell
cd frontend; npm run lint; npm run build
```

## 배포 (아직 하지 않음)

Cloudflare Pages는 Root directory를 `frontend`로 바꾸고 `VITE_API_BASE_URL`에 백엔드 주소를 넣어야 합니다. 백엔드는 Render에 올리고 `CORS_ORIGINS`에 Pages 주소를 넣습니다.

## 참고

- `.env` 파일은 `.gitignore`로 제외되어 저장소에 올라가지 않습니다.
- `frontend/src/data/spots.js`의 샘플은 백엔드를 쓸 수 없을 때의 대체 데이터입니다.
