# DB 테이블 설계서

[백엔드 기획서](BACKEND_PLAN.md)의 상세 설계다. 대상 DB는 Supabase(PostgreSQL)이다. 아직 어떤 DB에도 실행하지 않은 설계안이다.

## 1. 테이블 목록

| 테이블 | 용도 |
|---|---|
| `spots` | 관광공사에서 가져온 관광지 |
| `sync_state` | 동기화가 어디까지 됐는지 |
| `visitors` | 익명 작성자 |
| `posts` | 게시글 |
| `comments` | 댓글 |
| `rate_events` | 도배 제한용 기록 |

## 2. 관계도

```mermaid
erDiagram
    visitors ||--o{ posts : "쓴다"
    visitors ||--o{ comments : "쓴다"
    posts ||--o{ comments : "달린다"
    spots |o--o{ posts : "태그된다"
```

`sync_state`와 `rate_events`는 다른 테이블과 외래 키로 연결하지 않는다.

## 3. 테이블 정의

### 3.1 `spots`

| 열 | 타입 | 필수 | 기본값 | 설명 |
|---|---|---|---|---|
| `id` | bigint | PK | | 관광공사 `contentid` |
| `content_type_id` | smallint | O | | 12 관광지, 39 음식점 |
| `name` | text | O | | 이름 |
| `region` | text | O | | 지역 6개 묶음 |
| `place` | text | O | `''` | 시·군·구 |
| `category` | text | O | | 화면의 카테고리 |
| `address` | text | O | `''` | 주소 |
| `tel` | text | O | `''` | 전화 |
| `homepage` | text | O | `''` | 홈페이지 주소 |
| `overview` | text | O | `''` | 개요 |
| `image` | text | O | `''` | 대표 이미지 주소 |
| `image_type` | text | O | `''` | `Type1`, `Type3` |
| `info` | jsonb | O | `[]` | `[["쉬는 날","없음"]]` |
| `source_modified_at` | timestamptz | | | 원본 수정 시각 |
| `detail_fetched_at` | timestamptz | | | 상세를 받은 시각 |
| `visible` | boolean | O | `true` | 원본에서 내려가면 false |

상세를 다시 받는 조건: `detail_fetched_at`이 비었거나 `source_modified_at`보다 이전일 때.

### 3.2 `sync_state`

| 열 | 타입 | 설명 |
|---|---|---|
| `name` | text PK | 작업 이름. 예: `spots` |
| `synced_through` | date | 여기까지 반영함 |
| `last_run_at` | timestamptz | 마지막 실행 |
| `last_error` | text | 실패했을 때 사유 (인증키는 남기지 않음) |

### 3.3 `visitors`

| 열 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `id` | uuid | PK | 서버가 생성 |
| `token_hash` | text | O, 고유 | 토큰의 SHA-256. 원문은 저장하지 않음 |
| `nickname` | text | O | 자동 생성. 중복 허용 |
| `created_at` | timestamptz | O | 발급 시각 |

### 3.4 `posts`

| 열 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `id` | bigint | PK | 자동 증가 |
| `visitor_id` | uuid | O | 작성자 |
| `spot_id` | bigint | | 태그한 관광지 |
| `title` | text | O | 2~60자 |
| `body` | text | O | 1~2,000자 |
| `created_at` | timestamptz | O | 작성 |
| `updated_at` | timestamptz | | 수정. 수정할 때 서버가 기록 |
| `deleted_at` | timestamptz | | 삭제. 값이 있으면 숨김 |

### 3.5 `comments`

| 열 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `id` | bigint | PK | 자동 증가 |
| `post_id` | bigint | O | 글 |
| `visitor_id` | uuid | O | 작성자 |
| `body` | text | O | 1~500자 |
| `created_at` | timestamptz | O | 작성 |
| `updated_at` | timestamptz | | 수정 |
| `deleted_at` | timestamptz | | 삭제 |

### 3.6 `rate_events`

| 열 | 타입 | 필수 | 설명 |
|---|---|---|---|
| `id` | bigint | PK | 자동 증가 |
| `action` | text | O | `visitor`, `post`, `comment` |
| `ip_hash` | text | O | IP를 `IP_HASH_SALT`로 해시한 값 |
| `visitor_id` | uuid | | 토큰 발급 때는 비움 |
| `created_at` | timestamptz | O | 시각 |

하루가 지난 기록은 매일 동기화 작업에서 지운다.

## 4. 생성 SQL

```sql
create table spots (
  id                 bigint primary key,
  content_type_id    smallint not null,
  name               text not null,
  region             text not null check (region in ('수도권','강원','충청','전라','경상','제주')),
  place              text not null default '',
  category           text not null check (category in ('자연','바다','역사·문화','체험','먹거리','관광지')),
  address            text not null default '',
  tel                text not null default '',
  homepage           text not null default '',
  overview           text not null default '',
  image              text not null default '',
  image_type         text not null default '',
  info               jsonb not null default '[]',
  source_modified_at timestamptz,
  detail_fetched_at  timestamptz,
  visible            boolean not null default true
);

create table sync_state (
  name           text primary key,
  synced_through date,
  last_run_at    timestamptz,
  last_error     text
);

create table visitors (
  id         uuid primary key default gen_random_uuid(),
  token_hash text not null unique,
  nickname   text not null,
  created_at timestamptz not null default now()
);

create table posts (
  id         bigint generated always as identity primary key,
  visitor_id uuid not null references visitors (id),
  spot_id    bigint references spots (id) on delete set null,
  title      text not null check (char_length(title) between 2 and 60),
  body       text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  deleted_at timestamptz
);

create table comments (
  id         bigint generated always as identity primary key,
  post_id    bigint not null references posts (id) on delete cascade,
  visitor_id uuid not null references visitors (id),
  body       text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  deleted_at timestamptz
);

create table rate_events (
  id         bigint generated always as identity primary key,
  action     text not null check (action in ('visitor','post','comment')),
  ip_hash    text not null,
  visitor_id uuid,
  created_at timestamptz not null default now()
);

-- 인덱스
create index spots_filter_idx on spots (region, category, source_modified_at desc) where visible;
create index spots_category_idx on spots (category, source_modified_at desc) where visible;
create index posts_recent_idx on posts (created_at desc) where deleted_at is null;
create index posts_spot_idx on posts (spot_id, created_at desc) where deleted_at is null;
create index comments_post_idx on comments (post_id, created_at) where deleted_at is null;
create index rate_events_ip_idx on rate_events (ip_hash, action, created_at);
create index rate_events_visitor_idx on rate_events (visitor_id, action, created_at);

-- Supabase 공개 API 차단: RLS를 켜고 정책은 만들지 않는다.
alter table spots       enable row level security;
alter table sync_state  enable row level security;
alter table visitors    enable row level security;
alter table posts       enable row level security;
alter table comments    enable row level security;
alter table rate_events enable row level security;
```

FastAPI는 테이블 소유자 계정으로 접속하므로 RLS의 영향을 받지 않는다.

## 5. 규칙

- **삭제:** 글과 댓글은 행을 지우지 않고 `deleted_at`을 기록한다. 삭제한 글의 댓글은 함께 보이지 않는다.
- **권한:** 수정·삭제는 요청 토큰의 작성자와 `visitor_id`가 같을 때만 허용한다.
- **관광지:** 행을 지우지 않고 `visible=false`로 둔다. 태그된 글에는 이름이 계속 보이고, 상세 링크는 숨긴다.
- **시간:** 모두 UTC로 저장하고 화면에서 한국 시간으로 바꾼다.
- **댓글 수:** 열로 저장하지 않고 조회할 때 센다.

## 6. 자주 쓰는 조회

```sql
-- 관광지 목록 (전체 지역·카테고리면 해당 조건을 뺀다)
select * from spots
where visible and region = :region and category = :category
order by source_modified_at desc nulls last, id
limit 12 offset :offset;

-- 게시글 목록
select p.id, p.title, p.created_at, v.nickname, s.id as spot_id, s.name as spot_name,
       (select count(*) from comments c where c.post_id = p.id and c.deleted_at is null) as comment_count
from posts p
join visitors v on v.id = p.visitor_id
left join spots s on s.id = p.spot_id
where p.deleted_at is null
order by p.created_at desc
limit 20 offset :offset;
```
