-- ============================================================================
-- Chef Pop (스냅팝 90) — 전용 Supabase 스키마 (Option A)
-- ----------------------------------------------------------------------------
-- 기존 pac-baby가 사용하는 public 스키마와 100% 격리된 `chef_pop` 스키마를 생성합니다.
--
-- [적용 순서 — Supabase Dashboard]
-- 1. SQL Editor → New query → 이 파일 전체를 붙여넣고 Run 실행
-- 2. Project Settings → API → Exposed schemas 목록에 `chef_pop` 추가 후 Save
--    (기존 `public`, `graphql_public` 등은 그대로 유지하고 `chef_pop`만 추가)
-- 3. GitHub 저장소 Settings → Secrets and variables → Actions에 아래 2개 추가:
--    - VITE_SUPABASE_URL      (Project Settings → API → Project URL)
--    - VITE_SUPABASE_ANON_KEY (Project Settings → API → anon public key)
-- ============================================================================

create schema if not exists chef_pop;

-- 스키마 사용 권한 부여 (PostgREST API 접근용)
grant usage on schema chef_pop to anon, authenticated, service_role;
alter default privileges in schema chef_pop
  grant select on tables to anon, authenticated;
alter default privileges in schema chef_pop
  grant all on tables to service_role;
alter default privileges in schema chef_pop
  grant usage, select on sequences to anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 1. 플레이어 프로필 (로그인 없이 기기별 UUID + 닉네임)
-- ----------------------------------------------------------------------------
create table if not exists chef_pop.players (
  id uuid primary key,
  nickname text not null default '익명 셰프'
    check (char_length(btrim(nickname)) between 1 and 16),
  best_score integer not null default 0 check (best_score >= 0),
  total_games integer not null default 0 check (total_games >= 0),
  total_recipes integer not null default 0 check (total_recipes >= 0),
  last_played_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. 공유 시드 대결방 (카톡 초청장 / 도전장 동일 보드 대결)
-- ----------------------------------------------------------------------------
create table if not exists chef_pop.battle_rooms (
  seed bigint primary key check (seed > 0),
  theme_id text not null check (theme_id in ('banchan', 'tanghulu', 'cocktail')),
  difficulty_id text not null check (difficulty_id in ('mild', 'spicy', 'buldak', 'hell')),
  battle_sub_mode text not null check (battle_sub_mode in ('1v1', '2v2', '3v3', 'coop')),
  host_player_id uuid references chef_pop.players(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. 게임 플레이 기록
-- ----------------------------------------------------------------------------
create table if not exists chef_pop.game_records (
  id bigserial primary key,
  player_id uuid not null references chef_pop.players(id) on delete cascade,
  nickname text not null check (char_length(btrim(nickname)) between 1 and 16),
  theme_id text not null check (theme_id in ('banchan', 'tanghulu', 'cocktail')),
  difficulty_id text not null check (difficulty_id in ('mild', 'spicy', 'buldak', 'hell')),
  play_mode text not null check (play_mode in ('solo', 'battle')),
  battle_sub_mode text not null check (battle_sub_mode in ('1v1', '2v2', '3v3', 'coop')),
  seed bigint not null check (seed > 0),
  score integer not null check (score >= 0 and score <= 5000000),
  recipes_completed integer not null default 0 check (recipes_completed >= 0 and recipes_completed <= 500),
  max_combo integer not null default 0 check (max_combo >= 0 and max_combo <= 500),
  popped_count integer not null default 0 check (popped_count >= 0 and popped_count <= 10000),
  dropped_count integer not null default 0 check (dropped_count >= 0 and dropped_count <= 10000),
  played_seconds integer not null default 0 check (played_seconds >= 0 and played_seconds <= 600),
  end_reason text not null default '',
  completed_recipe_ids text[] not null default '{}',
  created_at timestamptz not null default now()
);

create index if not exists idx_chef_pop_records_leaderboard
  on chef_pop.game_records (theme_id, difficulty_id, score desc, created_at desc);

create index if not exists idx_chef_pop_records_seed
  on chef_pop.game_records (seed, score desc, created_at asc);

create index if not exists idx_chef_pop_records_player
  on chef_pop.game_records (player_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 4. 레시피 도감 수집 기록
-- ----------------------------------------------------------------------------
create table if not exists chef_pop.recipe_collection (
  player_id uuid not null references chef_pop.players(id) on delete cascade,
  theme_id text not null check (theme_id in ('banchan', 'tanghulu', 'cocktail')),
  recipe_id text not null check (char_length(recipe_id) between 1 and 64),
  completed_count integer not null default 1 check (completed_count >= 1),
  first_completed_at timestamptz not null default now(),
  last_completed_at timestamptz not null default now(),
  primary key (player_id, theme_id, recipe_id)
);

-- ----------------------------------------------------------------------------
-- 5. RLS (Row Level Security) — 읽기는 공개, 쓰기는 검증된 RPC 함수만 허용
-- ----------------------------------------------------------------------------
alter table chef_pop.players enable row level security;
alter table chef_pop.battle_rooms enable row level security;
alter table chef_pop.game_records enable row level security;
alter table chef_pop.recipe_collection enable row level security;

drop policy if exists "chef_pop_players_select" on chef_pop.players;
create policy "chef_pop_players_select"
  on chef_pop.players for select
  to anon, authenticated
  using (true);

drop policy if exists "chef_pop_battle_rooms_select" on chef_pop.battle_rooms;
create policy "chef_pop_battle_rooms_select"
  on chef_pop.battle_rooms for select
  to anon, authenticated
  using (true);

drop policy if exists "chef_pop_game_records_select" on chef_pop.game_records;
create policy "chef_pop_game_records_select"
  on chef_pop.game_records for select
  to anon, authenticated
  using (true);

drop policy if exists "chef_pop_recipe_collection_select" on chef_pop.recipe_collection;
create policy "chef_pop_recipe_collection_select"
  on chef_pop.recipe_collection for select
  to anon, authenticated
  using (true);

-- 기존 테이블에도 SELECT 권한 보장
grant select on all tables in schema chef_pop to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 6. RPC 함수: 닉네임 저장/갱신
-- ----------------------------------------------------------------------------
create or replace function chef_pop.upsert_player(
  p_player_id uuid,
  p_nickname text
)
returns chef_pop.players
language plpgsql
security definer
set search_path = chef_pop, pg_temp
as $$
declare
  v_clean_name text;
  v_player chef_pop.players;
begin
  v_clean_name := left(coalesce(nullif(btrim(p_nickname), ''), '익명 셰프'), 16);

  insert into chef_pop.players (id, nickname, last_played_at)
  values (p_player_id, v_clean_name, now())
  on conflict (id) do update
    set nickname = excluded.nickname,
        last_played_at = now()
  returning * into v_player;

  return v_player;
end;
$$;

-- ----------------------------------------------------------------------------
-- 7. RPC 함수: 게임 종료 기록 저장 + 도감 업데이트 + 순위 계산
-- ----------------------------------------------------------------------------
create or replace function chef_pop.submit_game_record(
  p_player_id uuid,
  p_nickname text,
  p_theme_id text,
  p_difficulty_id text,
  p_play_mode text,
  p_battle_sub_mode text,
  p_seed bigint,
  p_score integer,
  p_recipes_completed integer,
  p_max_combo integer,
  p_popped_count integer,
  p_dropped_count integer,
  p_played_seconds integer,
  p_end_reason text default '',
  p_completed_recipe_ids text[] default '{}'
)
returns table (
  record_id bigint,
  player_best_score integer,
  board_rank integer,
  seed_rank integer,
  seed_total_players integer
)
language plpgsql
security definer
set search_path = chef_pop, pg_temp
as $$
declare
  v_clean_name text;
  v_record_id bigint;
  v_best_score integer;
  v_board_rank integer;
  v_seed_rank integer;
  v_seed_total integer;
  v_recipe_id text;
begin
  v_clean_name := left(coalesce(nullif(btrim(p_nickname), ''), '익명 셰프'), 16);

  -- 1) 플레이어 정보 생성/갱신
  insert into chef_pop.players (id, nickname, best_score, total_games, total_recipes, last_played_at)
  values (
    p_player_id,
    v_clean_name,
    greatest(0, p_score),
    1,
    greatest(0, p_recipes_completed),
    now()
  )
  on conflict (id) do update
    set nickname = excluded.nickname,
        best_score = greatest(chef_pop.players.best_score, excluded.best_score),
        total_games = chef_pop.players.total_games + 1,
        total_recipes = chef_pop.players.total_recipes + excluded.total_recipes,
        last_played_at = now()
  returning chef_pop.players.best_score into v_best_score;

  -- 2) 대결 모드라면 대결방 등록 (이미 있으면 유지)
  if p_play_mode = 'battle' then
    insert into chef_pop.battle_rooms (seed, theme_id, difficulty_id, battle_sub_mode, host_player_id)
    values (p_seed, p_theme_id, p_difficulty_id, p_battle_sub_mode, p_player_id)
    on conflict (seed) do nothing;
  end if;

  -- 3) 게임 기록 저장
  insert into chef_pop.game_records (
    player_id,
    nickname,
    theme_id,
    difficulty_id,
    play_mode,
    battle_sub_mode,
    seed,
    score,
    recipes_completed,
    max_combo,
    popped_count,
    dropped_count,
    played_seconds,
    end_reason,
    completed_recipe_ids
  )
  values (
    p_player_id,
    v_clean_name,
    p_theme_id,
    p_difficulty_id,
    p_play_mode,
    p_battle_sub_mode,
    p_seed,
    greatest(0, least(p_score, 5000000)),
    greatest(0, least(p_recipes_completed, 500)),
    greatest(0, least(p_max_combo, 500)),
    greatest(0, least(p_popped_count, 10000)),
    greatest(0, least(p_dropped_count, 10000)),
    greatest(0, least(p_played_seconds, 600)),
    left(coalesce(p_end_reason, ''), 64),
    coalesce(p_completed_recipe_ids, '{}')
  )
  returning id into v_record_id;

  -- 4) 완성한 레시피 도감 누적
  if p_completed_recipe_ids is not null and array_length(p_completed_recipe_ids, 1) > 0 then
    foreach v_recipe_id in array p_completed_recipe_ids loop
      if v_recipe_id is not null and btrim(v_recipe_id) <> '' then
        insert into chef_pop.recipe_collection (player_id, theme_id, recipe_id, completed_count, last_completed_at)
        values (p_player_id, p_theme_id, left(btrim(v_recipe_id), 64), 1, now())
        on conflict (player_id, theme_id, recipe_id) do update
          set completed_count = chef_pop.recipe_collection.completed_count + 1,
              last_completed_at = now();
      end if;
    end loop;
  end if;

  -- 5) 동일 테마 + 난도 전체 리더보드 내 최고점 기준 순위 계산
  with best_per_player as (
    select player_id, max(score) as best_score
    from chef_pop.game_records
    where theme_id = p_theme_id
      and difficulty_id = p_difficulty_id
    group by player_id
  )
  select count(*)::integer + 1
  into v_board_rank
  from best_per_player
  where best_score > p_score;

  -- 6) 동일 시드 대결방 내 순위 계산
  with best_per_seed_player as (
    select player_id, max(score) as best_score
    from chef_pop.game_records
    where seed = p_seed
    group by player_id
  )
  select
    (select count(*)::integer + 1 from best_per_seed_player where best_score > p_score),
    (select count(*)::integer from best_per_seed_player)
  into v_seed_rank, v_seed_total;

  return query
  select v_record_id, v_best_score, v_board_rank, v_seed_rank, v_seed_total;
end;
$$;

-- ----------------------------------------------------------------------------
-- 8. RPC 함수: 테마 + 난도별 TOP 랭킹 (플레이어당 최고 점수 1건)
-- ----------------------------------------------------------------------------
create or replace function chef_pop.get_leaderboard(
  p_theme_id text,
  p_difficulty_id text,
  p_limit integer default 10
)
returns table (
  rank_no integer,
  player_id uuid,
  nickname text,
  score integer,
  recipes_completed integer,
  max_combo integer,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = chef_pop, pg_temp
as $$
  with ranked_per_player as (
    select distinct on (gr.player_id)
      gr.player_id,
      gr.nickname,
      gr.score,
      gr.recipes_completed,
      gr.max_combo,
      gr.created_at
    from chef_pop.game_records gr
    where gr.theme_id = p_theme_id
      and gr.difficulty_id = p_difficulty_id
    order by gr.player_id, gr.score desc, gr.created_at asc
  )
  select
    row_number() over (order by r.score desc, r.created_at asc)::integer as rank_no,
    r.player_id,
    r.nickname,
    r.score,
    r.recipes_completed,
    r.max_combo,
    r.created_at
  from ranked_per_player r
  order by r.score desc, r.created_at asc
  limit greatest(1, least(coalesce(p_limit, 10), 50));
$$;

-- ----------------------------------------------------------------------------
-- 9. RPC 함수: 공유 시드(#seed) 대결방 실시간 순위표
-- ----------------------------------------------------------------------------
create or replace function chef_pop.get_seed_ranking(
  p_seed bigint,
  p_limit integer default 20
)
returns table (
  rank_no integer,
  player_id uuid,
  nickname text,
  score integer,
  recipes_completed integer,
  max_combo integer,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = chef_pop, pg_temp
as $$
  with ranked_per_player as (
    select distinct on (gr.player_id)
      gr.player_id,
      gr.nickname,
      gr.score,
      gr.recipes_completed,
      gr.max_combo,
      gr.created_at
    from chef_pop.game_records gr
    where gr.seed = p_seed
    order by gr.player_id, gr.score desc, gr.created_at asc
  )
  select
    row_number() over (order by r.score desc, r.created_at asc)::integer as rank_no,
    r.player_id,
    r.nickname,
    r.score,
    r.recipes_completed,
    r.max_combo,
    r.created_at
  from ranked_per_player r
  order by r.score desc, r.created_at asc
  limit greatest(1, least(coalesce(p_limit, 20), 50));
$$;

-- RPC 실행 권한 부여
grant execute on function chef_pop.upsert_player(uuid, text) to anon, authenticated;
grant execute on function chef_pop.submit_game_record(
  uuid, text, text, text, text, text, bigint, integer, integer, integer, integer, integer, integer, text, text[]
) to anon, authenticated;
grant execute on function chef_pop.get_leaderboard(text, text, integer) to anon, authenticated;
grant execute on function chef_pop.get_seed_ranking(bigint, integer) to anon, authenticated;
