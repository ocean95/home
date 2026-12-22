# 백엔드 기획서: 주말 국내 관광지 탐색 + 익명 게시판

## 1. 목표

- 지금 화면이 쓰는 데이터 모양에 맞춰 Python FastAPI 백엔드를 만든다.
- 관광지 정보는 한국관광공사 API에서 가져와 **우리 DB에 저장**하고 거기서 보여 준다.
- 로그인 없이 쓰는 **익명 자유게시판**을 추가한다. 글에는 관광지를 태그할 수 있다.

## 2. 확정한 결정

| 항목 | 결정 |
|---|---|
| 게시판 형태 | 자유게시판 하나 + 관광지 태그(선택) |
| 수정·삭제 | 브라우저 자동 인식 (비밀번호 없음) |
| 게시판 기능 | 글, 댓글 |
| 작성자 이름 | 브라우저마다 자동 닉네임 |
| 스팸 대응 | 도배 제한 + 관리자 삭제 |
| 관광지 데이터 | DB에 주기적으로 저장 |
| 배포 | 프론트 Cloudflare Pages, API Render, DB Supabase(PostgreSQL) |

**이번 범위에서 제외:** 회원가입·로그인, 추천, 신고, 사진 첨부, 대댓글, 결제.

## 3. 전체 구조

```
브라우저 ── Cloudflare Pages (React)
   │
   └── /api ──> Render (FastAPI) ──> Supabase (PostgreSQL)
                      │                      ▲
                      │ 상세 첫 조회 때      │ 하루 한 번 동기화
                      ▼                      │
                 한국관광공사 API <── GitHub Actions 예약 작업
```

- 관광공사 인증키는 Render와 GitHub Actions의 비밀 값에만 둔다.
- 지금의 Node 중계 코드(`server/tour.js`, `functions/`)는 FastAPI로 옮긴 뒤 삭제한다.

## 4. 프론트엔드에 맞춘 데이터

현재 화면이 쓰는 필드를 그대로 응답 형식으로 정한다. 주소(`/api/spots`, `/api/spot`)도 유지해 프론트 수정을 줄인다.

### 4.1 목록 항목 (카드)

| 응답 필드 | 타입 | 화면에서 쓰는 곳 | 원본 (관광공사) |
|---|---|---|---|
| `id` | number | 상세 주소 `#/spot/{id}` | `contentid` |
| `name` | string | 카드 표지판, 상세 제목 | `title` |
| `region` | string | 지역 필터, 카드 | `lDongRegnCd`를 6개 묶음으로 변환 |
| `place` | string | 카드의 시·군·구 | `addr1`의 두 번째 단어 |
| `cat` | string | 카테고리 필터, 대체 이미지 | 분류 코드 변환 |
| `desc` | string | 카드 설명 | `addr1` |
| `image` | string | 카드·상세 사진 (없으면 대체 이미지) | `firstimage`, `firstimage2` |
| `imageType` | string | `Type3`이면 사진을 자르지 않음 | `cpyrhtDivCd` |

- `region`: 수도권, 강원, 충청, 전라, 경상, 제주
- `cat`: 자연, 바다, 역사·문화, 체험, 먹거리, 관광지(분류가 안 될 때)

### 4.2 상세 추가 필드

| 응답 필드 | 타입 | 원본 |
|---|---|---|
| `desc` | string | `detailCommon2.overview` (목록의 `desc`를 대체) |
| `address` | string | `addr1` + `addr2` |
| `tel` | string | `tel` |
| `homepage` | string | `homepage`에서 주소만 추출 |
| `info` | `[[라벨, 값]]` | `detailIntro2`의 이용 시간, 쉬는 날, 주차 등 |

샘플 데이터의 `plan`(당일치기 코스)은 원본에 없으므로 DB에 넣지 않는다.

## 5. DB 설계

테이블은 `spots`, `sync_state`, `visitors`, `posts`, `comments`, `rate_events` 6개다. 열, 제약, 인덱스, 생성 SQL은 [DB 테이블 설계서](DB_SCHEMA.md)에 정리한다.

## 6. API 설계

### 6.1 관광지

| 메서드 | 주소 | 설명 |
|---|---|---|
| GET | `/api/spots?region=&category=&page=` | 12개씩. `{ items, total, hasMore }` |
| GET | `/api/spot?id=` | 상세. 4.1 + 4.2 |

### 6.2 게시판

| 메서드 | 주소 | 설명 | 토큰 |
|---|---|---|---|
| POST | `/api/visitors` | 토큰과 닉네임 발급 | - |
| GET | `/api/posts?page=&spot_id=` | 최신순 20개, 댓글 수 포함 | 선택 |
| GET | `/api/posts/{id}` | 글과 댓글 | 선택 |
| POST | `/api/posts` | 글 쓰기 | 필요 |
| PATCH | `/api/posts/{id}` | 내 글 수정 | 필요 |
| DELETE | `/api/posts/{id}` | 내 글 삭제 | 필요 |
| POST | `/api/posts/{id}/comments` | 댓글 쓰기 | 필요 |
| PATCH | `/api/comments/{id}` | 내 댓글 수정 | 필요 |
| DELETE | `/api/comments/{id}` | 내 댓글 삭제 | 필요 |

### 6.3 관리자

| 메서드 | 주소 | 설명 |
|---|---|---|
| DELETE | `/api/admin/posts/{id}` | 글 숨김 |
| DELETE | `/api/admin/comments/{id}` | 댓글 숨김 |

`X-Admin-Key` 헤더가 서버의 `ADMIN_KEY`와 같아야 한다. 관리자 화면은 만들지 않고 `/docs`에서 호출한다.

### 6.4 글 응답 예시

```json
{
  "id": 12,
  "title": "주말에 다녀왔어요",
  "body": "오전에 가면 한산해요.",
  "nickname": "조용한 여행자 27",
  "spot": { "id": 1001, "name": "예시 관광지" },
  "mine": true,
  "commentCount": 3,
  "createdAt": "2026-12-22T09:00:00Z"
}
```

`mine`이 true일 때만 화면에 수정·삭제 버튼을 보여 준다. 권한 검사는 서버에서 한다.

## 7. 익명 식별과 보안

- **식별:** 첫 글쓰기 때 토큰을 발급해 `localStorage`에 저장하고 `Authorization: Bearer` 헤더로 보낸다.
- **한계:** 브라우저 저장소를 지우거나 다른 기기를 쓰면 예전 글을 수정·삭제할 수 없다. 글쓰기 화면에 이 사실을 안내한다.
- **도배 제한(초안):** 글은 1분에 1개, 댓글은 10초에 1개, 토큰 발급은 IP당 1시간에 5개. 토큰을 새로 받아 우회하지 못하도록 IP 기준도 함께 센다.
- **입력:** 길이는 서버에서 검사한다. 본문은 HTML로 해석하지 않고 글자로만 보여 준다.
- **CORS:** Cloudflare 주소와 로컬 개발 주소만 허용한다.
- **DB:** 테이블은 FastAPI만 접근한다. Supabase의 공개 API로 읽히지 않도록 모든 테이블에 RLS를 켜고 공개 정책을 두지 않는다.
- **비밀 값:** `DATABASE_URL`, `TOUR_API_KEY`, `ADMIN_KEY`, `IP_HASH_SALT`는 저장소에 올리지 않는다.

## 8. 관광 데이터 동기화

개발계정 한도(1,000)를 넘지 않는 것이 기준이다.

1. **처음 한 번:** `areaBasedList2`를 한 번에 많은 건수(`numOfRows`)로 호출해 관광지(12)와 음식점(39) 목록을 저장한다.
2. **매일:** `areaBasedSyncList2`로 바뀐 항목만 반영한다. 내려간 항목은 `visible=false`로 둔다.
3. **상세:** 전부 미리 받지 않는다. 누군가 처음 열 때 `detailCommon2`, `detailIntro2`를 호출해 저장하고, 원본이 수정되면 다시 받는다.

상세 수집에 실패하면 목록 정보만이라도 보여 준다.

## 9. 화면 변경

| 화면 | 주소 | 내용 |
|---|---|---|
| 게시판 목록 | `#/board` | 최신 글, 글쓰기 버튼, 더 보기 |
| 글쓰기·수정 | `#/board/new`, `#/board/{id}/edit` | 제목, 본문, 관광지 태그 |
| 글 상세 | `#/board/{id}` | 본문, 댓글 |
| 관광지 상세 (추가) | `#/spot/{id}` | 이 관광지를 태그한 글, "글 남기기" 버튼 |

- 상단에 `여행지` / `게시판` 이동 메뉴를 둔다.
- API 주소는 `VITE_API_BASE_URL`로 설정하고, 개발 중에는 Vite 프록시로 `localhost:8000`에 연결한다.
- 태그는 관광지 상세의 "글 남기기"로 자동 선택한다. 글쓰기 화면의 관광지 검색은 다음 버전으로 미룬다.

## 10. 폴더 구조

```
backend/
  app/
    main.py          # 앱, CORS
    config.py        # 환경변수
    db.py            # 연결
    models.py        # 테이블 (SQLAlchemy)
    schemas.py       # 요청·응답 (Pydantic)
    routers/         # spots.py, posts.py, comments.py, admin.py
    services/        # tour_api.py, sync.py, rate_limit.py, nickname.py
  migrations/        # Alembic
  tests/
  requirements-local.txt
  .env.example
```

### 구현하면서 바꾼 점

- 마이그레이션 도구(Alembic) 대신 `backend/sql/schema.sql`로 테이블을 만든다.
- 동기화는 `areaBasedSyncList2` 대신 전체 목록을 다시 받는다. 30회 안팎이라 한도 안이고 더 단순하다.
- 화면 파일은 `frontend/`에 둔다. 하루 한 번 자동 동기화(GitHub Actions)는 배포 때 추가한다.

## 11. 작업 순서

| 단계 | 내용 | 완료 기준 |
|---|---|---|
| 1 | FastAPI 골격, 로컬 DB, 테이블 | `/docs`가 열리고 마이그레이션 성공 |
| 2 | 관광 데이터 동기화, 관광지 API | 지금 화면이 FastAPI 데이터로 동작 |
| 3 | 게시판 API, 도배 제한, 관리자 삭제 | 테스트 통과 (남의 글 수정은 403) |
| 4 | 게시판 화면 | 쓰기, 수정, 삭제, 댓글이 브라우저에서 동작 |
| 5 | Supabase, Render, Cloudflare 배포 | 공개 주소에서 1~4 확인 |

## 12. 확인이 필요한 것

- **확인됨(2026-12-22):** 분류 코드 자연 NA, 역사 HS, 문화 VE, 체험 EX. 시도 코드는 세종 36110, 전남광주통합특별시 12.
- **바다:** 지금은 `해수욕장` 키워드 검색이다. `NA02`(하천·해양)는 하천도 포함하므로, DB 분류 규칙은 따로 정한다.
- **무료 요금제:** Render 무료 서버는 한동안 요청이 없으면 잠들어 첫 응답이 느리다. Supabase 무료 프로젝트도 오래 쓰지 않으면 일시 정지될 수 있다. 배포 전에 현재 조건을 확인한다.
