-- docs/DB_SCHEMA.md의 생성 SQL과 같습니다.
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
