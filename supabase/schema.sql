-- ============================================================================
-- Chef Pop (스냅팝 90) — 전용 Supabase 스키마 (Option A + 공정 대결 룰 v2)
-- ----------------------------------------------------------------------------
-- 기존 pac-baby가 사용하는 public 스키마와 100% 격리된 `chef_pop` 스키마입니다.
--
-- [공정 대결 룰 요약]
-- 1. 도전 횟수: 방장이 방 생성 시 선택 (1회 단판 / 3회 도전 / 무제한=0)
--    - 게임 시작 시점(start_battle_attempt)에 횟수 1회 선차감 → 새로고침 리셋 꼼수 차단
-- 2. 점수 집계: 방장이 방 생성 시 선택 (최고점=best / 평균점=avg / 마지막 점수=last)
--    - 1~2회만 플레이하고 멈춰도 실제 제출 횟수 기준으로 공정 집계
--    - 동점 타이브레이커: ① 완성 요리 수 DESC → ② 최대 콤보 DESC → ③ 먼저 제출 ASC
-- 3. 마감 시간: 방장이 방 생성 시 선택 (10분 / 1시간 / 24시간 / 72시간)
--    - 마감 시각 이후 시작 불가, 마감 직전 시작한 판은 120초 완주 유예 후 자동 잠금
-- 4. 팀전(2:2, 3:3) & 협동전(coop):
--    - 팀전은 레드/블루 팀 선택 + 정원(2명/3명) 서버 검증 + 팀 평균 점수로 인원 비대칭 방지
--    - 협동전은 전원 점수 합산 + 완성 요리 합산으로 공동 미션 등급 산출 + MVP 순위 표시
-- 5. 기록 영속 기준:
--    - 전체 랭킹(game_records), 플레이어(players), 레시피 도감(recipe_collection): 영구 보관
--    - 대결방 상세 시도(battle_attempts): 마감 후 30일 보관 후 prune_expired_battle_details()로 정리
--    - 대결방 최종 승패 요약(battle_rooms.final_summary): 영구 보관
--
-- [적용 순서 — Supabase Dashboard]
-- 1. SQL Editor → New query → 이 파일 전체를 붙여넣고 Run 실행
-- 2. Project Settings → API → Exposed schemas 목록에 `chef_pop` 추가 후 Save
-- 3. GitHub 저장소 Secrets에 VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY 등록
-- ============================================================================

create schema if not exists chef_pop;

grant usage on schema chef_pop to anon, authenticated, service_role;
alter default privileges in schema chef_pop
  grant select on tables to anon, authenticated;
alter default privileges in schema chef_pop
  grant all on tables to service_role;
alter default privileges in schema chef_pop
  grant usage, select on sequences to anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 1. 플레이어 프로필 (영구 보관)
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
-- 2. 카톡 공정 대결방 (메타 + 최종 요약 영구 보관)
-- ----------------------------------------------------------------------------
create table if not exists chef_pop.battle_rooms (
  room_code text primary key check (char_length(room_code) between 4 and 24),
  seed bigint not null check (seed > 0),
  theme_id text not null check (theme_id in ('banchan', 'tanghulu', 'cocktail')),
  difficulty_id text not null check (difficulty_id in ('mild', 'spicy', 'buldak', 'hell')),
  battle_sub_mode text not null check (battle_sub_mode in ('1v1', '2v2', '3v3', 'coop')),
  max_attempts integer not null default 3 check (max_attempts in (0, 1, 3)),
  scoring_mode text not null default 'best' check (scoring_mode in ('best', 'avg', 'last')),
  duration_minutes integer not null default 1440 check (duration_minutes in (10, 60, 1440, 4320)),
  host_player_id uuid references chef_pop.players(id) on delete set null,
  host_nickname text not null default '방장',
  status text not null default 'open' check (status in ('open', 'closed')),
  starts_at timestamptz not null default now(),
  expires_at timestamptz not null,
  final_summary jsonb null,
  details_pruned_at timestamptz null,
  created_at timestamptz not null default now()
);

create index if not exists idx_chef_pop_battle_rooms_expires
  on chef_pop.battle_rooms (expires_at);

create index if not exists idx_chef_pop_battle_rooms_seed
  on chef_pop.battle_rooms (seed);

-- ----------------------------------------------------------------------------
-- 3. 대결방 시도 상세 기록 (마감 후 30일 보관 후 정리 대상)
-- ----------------------------------------------------------------------------
create table if not exists chef_pop.battle_attempts (
  id bigserial primary key,
  room_code text not null references chef_pop.battle_rooms(room_code) on delete cascade,
  player_id uuid not null references chef_pop.players(id) on delete cascade,
  nickname text not null check (char_length(btrim(nickname)) between 1 and 16),
  team text null check (team is null or team in ('red', 'blue')),
  attempt_no integer not null check (attempt_no >= 1),
  status text not null default 'started' check (status in ('started', 'completed')),
  score integer null check (score is null or (score >= 0 and score <= 5000000)),
  recipes_completed integer not null default 0 check (recipes_completed >= 0 and recipes_completed <= 500),
  max_combo integer not null default 0 check (max_combo >= 0 and max_combo <= 500),
  popped_count integer not null default 0 check (popped_count >= 0 and popped_count <= 10000),
  dropped_count integer not null default 0 check (dropped_count >= 0 and dropped_count <= 10000),
  played_seconds integer not null default 0 check (played_seconds >= 0 and played_seconds <= 600),
  end_reason text not null default '',
  started_at timestamptz not null default now(),
  submitted_at timestamptz null,
  unique (room_code, player_id, attempt_no)
);

create index if not exists idx_chef_pop_battle_attempts_room
  on chef_pop.battle_attempts (room_code, player_id, attempt_no);

create index if not exists idx_chef_pop_battle_attempts_room_status
  on chef_pop.battle_attempts (room_code, status, submitted_at);

-- ----------------------------------------------------------------------------
-- 4. 전체 게임 플레이 기록 (영구 보관 — 전체 리더보드 및 내 기록)
-- ----------------------------------------------------------------------------
create table if not exists chef_pop.game_records (
  id bigserial primary key,
  player_id uuid not null references chef_pop.players(id) on delete cascade,
  nickname text not null check (char_length(btrim(nickname)) between 1 and 16),
  theme_id text not null check (theme_id in ('banchan', 'tanghulu', 'cocktail')),
  difficulty_id text not null check (difficulty_id in ('mild', 'spicy', 'buldak', 'hell')),
  play_mode text not null check (play_mode in ('solo', 'battle')),
  battle_sub_mode text not null check (battle_sub_mode in ('1v1', '2v2', '3v3', 'coop')),
  room_code text null references chef_pop.battle_rooms(room_code) on delete set null,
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
-- 5. 레시피 도감 수집 기록 (영구 보관)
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
-- 6. RLS (Row Level Security) — 읽기는 공개, 쓰기는 검증된 RPC 함수만 허용
-- ----------------------------------------------------------------------------
alter table chef_pop.players enable row level security;
alter table chef_pop.battle_rooms enable row level security;
alter table chef_pop.battle_attempts enable row level security;
alter table chef_pop.game_records enable row level security;
alter table chef_pop.recipe_collection enable row level security;

drop policy if exists "chef_pop_players_select" on chef_pop.players;
create policy "chef_pop_players_select"
  on chef_pop.players for select to anon, authenticated using (true);

drop policy if exists "chef_pop_battle_rooms_select" on chef_pop.battle_rooms;
create policy "chef_pop_battle_rooms_select"
  on chef_pop.battle_rooms for select to anon, authenticated using (true);

drop policy if exists "chef_pop_battle_attempts_select" on chef_pop.battle_attempts;
create policy "chef_pop_battle_attempts_select"
  on chef_pop.battle_attempts for select to anon, authenticated using (true);

drop policy if exists "chef_pop_game_records_select" on chef_pop.game_records;
create policy "chef_pop_game_records_select"
  on chef_pop.game_records for select to anon, authenticated using (true);

drop policy if exists "chef_pop_recipe_collection_select" on chef_pop.recipe_collection;
create policy "chef_pop_recipe_collection_select"
  on chef_pop.recipe_collection for select to anon, authenticated using (true);

grant select on all tables in schema chef_pop to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 7. RPC: 닉네임 중복 검사 + 즉시 수정 (과거 기록·대결방까지 일괄 소급 반영)
-- ----------------------------------------------------------------------------
drop function if exists chef_pop.upsert_player(uuid, text);

create or replace function chef_pop.upsert_player(
  p_player_id uuid,
  p_nickname text
)
returns table (
  ok boolean,
  nickname text,
  reason text
)
language plpgsql
security definer
set search_path = chef_pop, pg_temp
as $$
declare
  v_clean_name text;
  v_dup_exists boolean := false;
  v_current_name text;
begin
  v_clean_name := left(coalesce(nullif(btrim(p_nickname), ''), '익명 셰프'), 16);

  -- 다른 플레이어가 이미 사용 중인 닉네임인지 검사 (대소문자·앞뒤 공백 무시)
  if v_clean_name <> '익명 셰프' then
    select exists(
      select 1
      from chef_pop.players p
      where p.id <> p_player_id
        and lower(btrim(p.nickname)) = lower(v_clean_name)
    )
    into v_dup_exists;
  end if;

  if v_dup_exists then
    select p.nickname into v_current_name
    from chef_pop.players p
    where p.id = p_player_id;

    return query select false, coalesce(v_current_name, ''), 'DUPLICATE_NICKNAME';
    return;
  end if;

  insert into chef_pop.players (id, nickname, last_played_at)
  values (p_player_id, v_clean_name, now())
  on conflict (id) do update
    set nickname = excluded.nickname,
        last_played_at = now();

  -- 기존 플레이 기록 · 대결방 시도 · 방장 표시 이름까지 즉시 소급 반영
  update chef_pop.game_records as gr
  set nickname = v_clean_name
  where gr.player_id = p_player_id
    and gr.nickname <> v_clean_name;

  update chef_pop.battle_attempts as ba
  set nickname = v_clean_name
  where ba.player_id = p_player_id
    and ba.nickname <> v_clean_name;

  update chef_pop.battle_rooms as br
  set host_nickname = v_clean_name
  where br.host_player_id = p_player_id
    and br.host_nickname <> v_clean_name;

  return query select true, v_clean_name, null::text;
end;
$$;

-- ----------------------------------------------------------------------------
-- 8. RPC: 공정 대결방 생성 (방장 룰 확정)
-- ----------------------------------------------------------------------------
create or replace function chef_pop.create_battle_room(
  p_room_code text,
  p_seed bigint,
  p_theme_id text,
  p_difficulty_id text,
  p_battle_sub_mode text,
  p_max_attempts integer,
  p_scoring_mode text,
  p_duration_minutes integer,
  p_host_player_id uuid,
  p_host_nickname text
)
returns chef_pop.battle_rooms
language plpgsql
security definer
set search_path = chef_pop, pg_temp
as $$
declare
  v_code text;
  v_clean_name text;
  v_room chef_pop.battle_rooms;
begin
  v_code := upper(left(btrim(p_room_code), 24));
  v_clean_name := left(coalesce(nullif(btrim(p_host_nickname), ''), '방장'), 16);

  insert into chef_pop.players (id, nickname, last_played_at)
  values (p_host_player_id, v_clean_name, now())
  on conflict (id) do update
    set nickname = excluded.nickname,
        last_played_at = now();

  insert into chef_pop.battle_rooms (
    room_code,
    seed,
    theme_id,
    difficulty_id,
    battle_sub_mode,
    max_attempts,
    scoring_mode,
    duration_minutes,
    host_player_id,
    host_nickname,
    status,
    starts_at,
    expires_at
  )
  values (
    v_code,
    p_seed,
    p_theme_id,
    p_difficulty_id,
    p_battle_sub_mode,
    case when p_max_attempts in (0, 1, 3) then p_max_attempts else 3 end,
    case when p_scoring_mode in ('best', 'avg', 'last') then p_scoring_mode else 'best' end,
    case when p_duration_minutes in (10, 60, 1440, 4320) then p_duration_minutes else 1440 end,
    p_host_player_id,
    v_clean_name,
    'open',
    now(),
    now() + make_interval(mins => case when p_duration_minutes in (10, 60, 1440, 4320) then p_duration_minutes else 1440 end)
  )
  on conflict (room_code) do nothing;

  select * into v_room from chef_pop.battle_rooms where room_code = v_code;
  return v_room;
end;
$$;

-- ----------------------------------------------------------------------------
-- 9. 내부 집계 헬퍼 + RPC: 대결방 실시간/확정 스코어보드
-- ----------------------------------------------------------------------------
create or replace function chef_pop.get_battle_room_scoreboard(
  p_room_code text
)
returns jsonb
language plpgsql
security definer
set search_path = chef_pop, pg_temp
as $$
declare
  v_code text := upper(left(btrim(p_room_code), 24));
  v_room chef_pop.battle_rooms;
  v_is_expired boolean;
  v_players jsonb;
  v_teams jsonb := null;
  v_coop jsonb := null;
  v_capacity integer := 0;
  v_red_count integer := 0;
  v_blue_count integer := 0;
  v_red_sum integer := 0;
  v_blue_sum integer := 0;
  v_red_avg integer := 0;
  v_blue_avg integer := 0;
  v_team_winner text := 'pending';
  v_coop_score integer := 0;
  v_coop_recipes integer := 0;
  v_coop_players integer := 0;
  v_coop_tier text := '도전 중';
  v_coop_next integer := 15000;
  v_result jsonb;
begin
  select * into v_room from chef_pop.battle_rooms where room_code = v_code;
  if not found then
    return null;
  end if;

  v_is_expired := (v_room.status = 'closed' or now() >= v_room.expires_at);

  -- 30일 경과로 상세가 정리된 방은 영구 보관된 final_summary 반환
  if v_room.details_pruned_at is not null and v_room.final_summary is not null then
    return v_room.final_summary;
  end if;

  with per_player_base as (
    select
      ba.player_id,
      (array_agg(ba.nickname order by ba.attempt_no desc))[1] as nickname,
      (array_agg(ba.team order by ba.attempt_no asc) filter (where ba.team is not null))[1] as team,
      count(*)::integer as attempts_used,
      count(*) filter (where ba.status = 'completed')::integer as attempts_completed,
      coalesce(max(ba.score) filter (where ba.status = 'completed'), 0)::integer as best_score,
      coalesce(round(avg(ba.score) filter (where ba.status = 'completed')), 0)::integer as avg_score,
      coalesce(
        (array_agg(ba.score order by ba.attempt_no desc) filter (where ba.status = 'completed'))[1],
        0
      )::integer as last_score,
      coalesce(max(ba.recipes_completed) filter (where ba.status = 'completed'), 0)::integer as best_recipes,
      coalesce(sum(ba.recipes_completed) filter (where ba.status = 'completed'), 0)::integer as sum_recipes,
      coalesce(max(ba.max_combo) filter (where ba.status = 'completed'), 0)::integer as max_combo,
      min(ba.submitted_at) filter (where ba.status = 'completed') as first_submitted_at,
      max(ba.submitted_at) filter (where ba.status = 'completed') as last_submitted_at
    from chef_pop.battle_attempts ba
    where ba.room_code = v_code
    group by ba.player_id
  ),
  scored as (
    select
      p.*,
      case v_room.scoring_mode
        when 'avg' then p.avg_score
        when 'last' then p.last_score
        else p.best_score
      end as counted_score
    from per_player_base p
  ),
  ranked as (
    select
      row_number() over (
        order by
          (attempts_completed > 0) desc,
          counted_score desc,
          best_recipes desc,
          max_combo desc,
          first_submitted_at asc nulls last
      )::integer as rank_no,
      *
    from scored
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'rankNo', r.rank_no,
        'playerId', r.player_id,
        'nickname', r.nickname,
        'team', r.team,
        'countedScore', r.counted_score,
        'bestScore', r.best_score,
        'avgScore', r.avg_score,
        'lastScore', r.last_score,
        'attemptsUsed', r.attempts_used,
        'attemptsCompleted', r.attempts_completed,
        'recipesCompleted', r.best_recipes,
        'maxCombo', r.max_combo,
        'lastSubmittedAt', r.last_submitted_at
      )
      order by r.rank_no
    ),
    '[]'::jsonb
  )
  into v_players
  from ranked r;

  -- 팀전 (2:2 / 3:3) 집계: 인원 비대칭 시에도 공정하도록 팀 평균 점수 기준 판정 + 총점 병기
  if v_room.battle_sub_mode in ('2v2', '3v3') then
    v_capacity := case when v_room.battle_sub_mode = '2v2' then 2 else 3 end;

    select
      count(*) filter (where elem->>'team' = 'red')::integer,
      count(*) filter (where elem->>'team' = 'blue')::integer,
      coalesce(sum((elem->>'countedScore')::integer) filter (where elem->>'team' = 'red' and (elem->>'attemptsCompleted')::integer > 0), 0)::integer,
      coalesce(sum((elem->>'countedScore')::integer) filter (where elem->>'team' = 'blue' and (elem->>'attemptsCompleted')::integer > 0), 0)::integer,
      coalesce(round(avg((elem->>'countedScore')::integer) filter (where elem->>'team' = 'red' and (elem->>'attemptsCompleted')::integer > 0)), 0)::integer,
      coalesce(round(avg((elem->>'countedScore')::integer) filter (where elem->>'team' = 'blue' and (elem->>'attemptsCompleted')::integer > 0)), 0)::integer
    into v_red_count, v_blue_count, v_red_sum, v_blue_sum, v_red_avg, v_blue_avg
    from jsonb_array_elements(v_players) as elem;

    if v_red_count > 0 and v_blue_count > 0 then
      if v_red_avg > v_blue_avg then
        v_team_winner := 'red';
      elsif v_blue_avg > v_red_avg then
        v_team_winner := 'blue';
      elsif v_red_sum > v_blue_sum then
        v_team_winner := 'red';
      elsif v_blue_sum > v_red_sum then
        v_team_winner := 'blue';
      else
        v_team_winner := 'draw';
      end if;
    end if;

    v_teams := jsonb_build_object(
      'capacity', v_capacity,
      'red', jsonb_build_object('count', v_red_count, 'sumScore', v_red_sum, 'avgScore', v_red_avg),
      'blue', jsonb_build_object('count', v_blue_count, 'sumScore', v_blue_sum, 'avgScore', v_blue_avg),
      'winner', v_team_winner
    );
  end if;

  -- 단체전(협동전) 집계: 전원 합산 점수 & 요리 총합 → 공동 등급 달성
  if v_room.battle_sub_mode = 'coop' then
    select
      coalesce(sum((elem->>'countedScore')::integer) filter (where (elem->>'attemptsCompleted')::integer > 0), 0)::integer,
      coalesce(sum((elem->>'recipesCompleted')::integer) filter (where (elem->>'attemptsCompleted')::integer > 0), 0)::integer,
      count(*) filter (where (elem->>'attemptsCompleted')::integer > 0)::integer
    into v_coop_score, v_coop_recipes, v_coop_players
    from jsonb_array_elements(v_players) as elem;

    if v_coop_score >= 100000 then
      v_coop_tier := '👑 요리 장인';
      v_coop_next := 100000;
    elsif v_coop_score >= 60000 then
      v_coop_tier := '🥇 골드 주방';
      v_coop_next := 100000;
    elsif v_coop_score >= 35000 then
      v_coop_tier := '🥈 실버 주방';
      v_coop_next := 60000;
    elsif v_coop_score >= 15000 then
      v_coop_tier := '🥉 브론즈 주방';
      v_coop_next := 35000;
    else
      v_coop_tier := '🔥 미션 도전 중';
      v_coop_next := 15000;
    end if;

    v_coop := jsonb_build_object(
      'totalScore', v_coop_score,
      'totalRecipes', v_coop_recipes,
      'participantCount', v_coop_players,
      'tier', v_coop_tier,
      'nextTarget', v_coop_next
    );
  end if;

  v_result := jsonb_build_object(
    'room', jsonb_build_object(
      'roomCode', v_room.room_code,
      'seed', v_room.seed,
      'themeId', v_room.theme_id,
      'difficultyId', v_room.difficulty_id,
      'battleSubMode', v_room.battle_sub_mode,
      'maxAttempts', v_room.max_attempts,
      'scoringMode', v_room.scoring_mode,
      'durationMinutes', v_room.duration_minutes,
      'hostNickname', v_room.host_nickname,
      'status', case when v_is_expired then 'closed' else 'open' end,
      'isExpired', v_is_expired,
      'startsAt', v_room.starts_at,
      'expiresAt', v_room.expires_at,
      'detailsPrunedAt', v_room.details_pruned_at
    ),
    'players', v_players,
    'teams', v_teams,
    'coop', v_coop
  );

  -- 마감된 방이면 최종 승패 요약을 영구 스냅샷으로 확정 저장
  if v_is_expired and (v_room.status <> 'closed' or v_room.final_summary is null) then
    update chef_pop.battle_rooms
    set status = 'closed',
        final_summary = v_result
    where room_code = v_code;
  end if;

  return v_result;
end;
$$;

-- ----------------------------------------------------------------------------
-- 10. RPC: 대결방 도전 시작 (횟수 선차감 + 마감/팀 정원 검증 → 리셋 꼼수 차단)
-- ----------------------------------------------------------------------------
create or replace function chef_pop.start_battle_attempt(
  p_room_code text,
  p_player_id uuid,
  p_nickname text,
  p_team text default null
)
returns table (
  ok boolean,
  attempt_id bigint,
  attempt_no integer,
  max_attempts integer,
  remaining_after integer,
  assigned_team text,
  expires_at timestamptz,
  reject_reason text
)
language plpgsql
security definer
set search_path = chef_pop, pg_temp
as $$
declare
  v_code text := upper(left(btrim(p_room_code), 24));
  v_clean_name text := left(coalesce(nullif(btrim(p_nickname), ''), '익명 셰프'), 16);
  v_room chef_pop.battle_rooms;
  v_used integer := 0;
  v_existing_team text := null;
  v_team text := null;
  v_team_cap integer := 0;
  v_team_members integer := 0;
  v_new_id bigint;
begin
  select * into v_room from chef_pop.battle_rooms where room_code = v_code for update;
  if not found then
    return query select false, null::bigint, 0, 0, 0, null::text, null::timestamptz, 'ROOM_NOT_FOUND';
    return;
  end if;

  -- 마감 시간 검사
  if v_room.status = 'closed' or now() >= v_room.expires_at then
    perform chef_pop.get_battle_room_scoreboard(v_code);
    return query select false, null::bigint, 0, v_room.max_attempts, 0, null::text, v_room.expires_at, 'ROOM_EXPIRED';
    return;
  end if;

  -- 플레이어 프로필 갱신
  insert into chef_pop.players (id, nickname, last_played_at)
  values (p_player_id, v_clean_name, now())
  on conflict (id) do update
    set nickname = excluded.nickname,
        last_played_at = now();

  -- 기존 시도 횟수 및 기존 소속 팀 확인
  select
    count(*)::integer,
    (array_agg(ba.team order by ba.attempt_no asc) filter (where ba.team is not null))[1]
  into v_used, v_existing_team
  from chef_pop.battle_attempts ba
  where ba.room_code = v_code
    and ba.player_id = p_player_id;

  -- 도전 횟수 초과 검증 (0 = 무제한)
  if v_room.max_attempts > 0 and v_used >= v_room.max_attempts then
    return query select false, null::bigint, v_used, v_room.max_attempts, 0, v_existing_team, v_room.expires_at, 'ATTEMPTS_EXHAUSTED';
    return;
  end if;

  -- 팀전(2:2, 3:3) 팀 배정 및 정원 검증 (한 번 선택한 팀은 고정)
  if v_room.battle_sub_mode in ('2v2', '3v3') then
    v_team_cap := case when v_room.battle_sub_mode = '2v2' then 2 else 3 end;
    if v_existing_team is not null then
      v_team := v_existing_team;
    else
      v_team := case when p_team in ('red', 'blue') then p_team else 'red' end;
      select count(distinct ba.player_id)::integer
      into v_team_members
      from chef_pop.battle_attempts ba
      where ba.room_code = v_code
        and ba.team = v_team
        and ba.player_id <> p_player_id;

      if v_team_members >= v_team_cap then
        return query select false, null::bigint, v_used, v_room.max_attempts,
          case when v_room.max_attempts = 0 then 999 else greatest(0, v_room.max_attempts - v_used) end,
          null::text, v_room.expires_at, 'TEAM_FULL';
        return;
      end if;
    end if;
  end if;

  -- 도전 1회 선차감 등록 (중도 새로고침 꼼수 방지)
  insert into chef_pop.battle_attempts (
    room_code, player_id, nickname, team, attempt_no, status, started_at
  )
  values (
    v_code, p_player_id, v_clean_name, v_team, v_used + 1, 'started', now()
  )
  returning id into v_new_id;

  return query select
    true,
    v_new_id,
    v_used + 1,
    v_room.max_attempts,
    case when v_room.max_attempts = 0 then 999 else greatest(0, v_room.max_attempts - (v_used + 1)) end,
    v_team,
    v_room.expires_at,
    null::text;
end;
$$;

-- ----------------------------------------------------------------------------
-- 11. RPC: 게임 종료 기록 저장 (영구 랭킹 + 도감 + 대결방 점수 확정)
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
  p_completed_recipe_ids text[] default '{}',
  p_room_code text default null,
  p_attempt_id bigint default null,
  p_team text default null
)
returns table (
  record_id bigint,
  player_best_score integer,
  board_rank integer,
  seed_rank integer,
  seed_total_players integer,
  room_accepted boolean,
  room_reject_reason text,
  room_counted_score integer,
  room_rank integer,
  room_total_players integer
)
language plpgsql
security definer
set search_path = chef_pop, pg_temp
as $$
declare
  v_clean_name text := left(coalesce(nullif(btrim(p_nickname), ''), '익명 셰프'), 16);
  v_clamped_score integer := greatest(0, least(p_score, 5000000));
  v_clamped_recipes integer := greatest(0, least(p_recipes_completed, 500));
  v_clamped_combo integer := greatest(0, least(p_max_combo, 500));
  v_clamped_popped integer := greatest(0, least(p_popped_count, 10000));
  v_clamped_dropped integer := greatest(0, least(p_dropped_count, 10000));
  v_clamped_sec integer := greatest(0, least(p_played_seconds, 600));
  v_record_id bigint;
  v_best_score integer;
  v_board_rank integer;
  v_seed_rank integer;
  v_seed_total integer;
  v_recipe_id text;
  v_code text := case when p_room_code is not null and btrim(p_room_code) <> '' then upper(left(btrim(p_room_code), 24)) else null end;
  v_room chef_pop.battle_rooms;
  v_room_accepted boolean := false;
  v_room_reject text := null;
  v_room_counted integer := null;
  v_room_rank integer := null;
  v_room_total integer := null;
  v_board jsonb;
  v_updated_count integer := 0;
  v_used integer := 0;
begin
  -- 1) 플레이어 정보 생성/갱신 (영구)
  insert into chef_pop.players (id, nickname, best_score, total_games, total_recipes, last_played_at)
  values (p_player_id, v_clean_name, v_clamped_score, 1, v_clamped_recipes, now())
  on conflict (id) do update
    set nickname = excluded.nickname,
        best_score = greatest(chef_pop.players.best_score, excluded.best_score),
        total_games = chef_pop.players.total_games + 1,
        total_recipes = chef_pop.players.total_recipes + excluded.total_recipes,
        last_played_at = now()
  returning chef_pop.players.best_score into v_best_score;

  -- 2) 대결방 시도 제출 처리 (마감 유예 120초 포함 검증)
  if v_code is not null then
    select * into v_room from chef_pop.battle_rooms where room_code = v_code;
    if not found then
      v_room_reject := 'ROOM_NOT_FOUND';
    elsif now() > v_room.expires_at + interval '120 seconds' then
      v_room_reject := 'ROOM_EXPIRED';
      perform chef_pop.get_battle_room_scoreboard(v_code);
    else
      if p_attempt_id is not null then
        update chef_pop.battle_attempts
        set nickname = v_clean_name,
            status = 'completed',
            score = v_clamped_score,
            recipes_completed = v_clamped_recipes,
            max_combo = v_clamped_combo,
            popped_count = v_clamped_popped,
            dropped_count = v_clamped_dropped,
            played_seconds = v_clamped_sec,
            end_reason = left(coalesce(p_end_reason, ''), 64),
            submitted_at = now()
        where id = p_attempt_id
          and room_code = v_code
          and player_id = p_player_id
          and status = 'started';
        get diagnostics v_updated_count = row_count;
      end if;

      -- 사전 예약 토큰이 없었을 경우(예: 오프라인 시작 후 온라인 복귀) 잔여 횟수 내 안전 저장
      if v_updated_count = 0 then
        select count(*)::integer into v_used
        from chef_pop.battle_attempts
        where room_code = v_code and player_id = p_player_id;

        if v_room.max_attempts = 0 or v_used < v_room.max_attempts then
          insert into chef_pop.battle_attempts (
            room_code, player_id, nickname, team, attempt_no, status,
            score, recipes_completed, max_combo, popped_count, dropped_count,
            played_seconds, end_reason, started_at, submitted_at
          )
          values (
            v_code, p_player_id, v_clean_name,
            case when v_room.battle_sub_mode in ('2v2', '3v3') and p_team in ('red', 'blue') then p_team else null end,
            v_used + 1, 'completed',
            v_clamped_score, v_clamped_recipes, v_clamped_combo, v_clamped_popped, v_clamped_dropped,
            v_clamped_sec, left(coalesce(p_end_reason, ''), 64), now(), now()
          );
          v_room_accepted := true;
        else
          v_room_reject := 'ATTEMPTS_EXHAUSTED';
        end if;
      else
        v_room_accepted := true;
      end if;

      v_board := chef_pop.get_battle_room_scoreboard(v_code);
      if v_board is not null then
        select
          (elem->>'countedScore')::integer,
          (elem->>'rankNo')::integer
        into v_room_counted, v_room_rank
        from jsonb_array_elements(v_board->'players') as elem
        where (elem->>'playerId')::uuid = p_player_id
        limit 1;

        v_room_total := jsonb_array_length(v_board->'players');
      end if;
    end if;
  end if;

  -- 3) 전체 게임 기록 저장 (영구)
  insert into chef_pop.game_records (
    player_id, nickname, theme_id, difficulty_id, play_mode, battle_sub_mode,
    room_code, seed, score, recipes_completed, max_combo, popped_count, dropped_count,
    played_seconds, end_reason, completed_recipe_ids
  )
  values (
    p_player_id, v_clean_name, p_theme_id, p_difficulty_id, p_play_mode, p_battle_sub_mode,
    case when v_room.room_code is not null then v_room.room_code else null end,
    p_seed, v_clamped_score, v_clamped_recipes, v_clamped_combo, v_clamped_popped, v_clamped_dropped,
    v_clamped_sec, left(coalesce(p_end_reason, ''), 64), coalesce(p_completed_recipe_ids, '{}')
  )
  returning id into v_record_id;

  -- 4) 완성 레시피 도감 누적 (영구)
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

  -- 5) 전체 리더보드 순위 계산
  with best_per_player as (
    select player_id, max(score) as best_score
    from chef_pop.game_records
    where theme_id = p_theme_id and difficulty_id = p_difficulty_id
    group by player_id
  )
  select count(*)::integer + 1
  into v_board_rank
  from best_per_player
  where best_score > v_clamped_score;

  -- 6) 동일 시드 순위 계산
  with best_per_seed_player as (
    select player_id, max(score) as best_score
    from chef_pop.game_records
    where seed = p_seed
    group by player_id
  )
  select
    (select count(*)::integer + 1 from best_per_seed_player where best_score > v_clamped_score),
    (select count(*)::integer from best_per_seed_player)
  into v_seed_rank, v_seed_total;

  return query
  select
    v_record_id,
    v_best_score,
    v_board_rank,
    v_seed_rank,
    v_seed_total,
    v_room_accepted,
    v_room_reject,
    v_room_counted,
    v_room_rank,
    v_room_total;
end;
$$;

-- ----------------------------------------------------------------------------
-- 12. RPC: 전체 랭킹 / 시드 랭킹 / 30일 경과 대결방 상세 정리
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
      gr.player_id, gr.nickname, gr.score, gr.recipes_completed, gr.max_combo, gr.created_at
    from chef_pop.game_records gr
    where gr.theme_id = p_theme_id and gr.difficulty_id = p_difficulty_id
    order by gr.player_id, gr.score desc, gr.recipes_completed desc, gr.max_combo desc, gr.created_at asc
  )
  select
    row_number() over (order by r.score desc, r.recipes_completed desc, r.max_combo desc, r.created_at asc)::integer as rank_no,
    r.player_id, r.nickname, r.score, r.recipes_completed, r.max_combo, r.created_at
  from ranked_per_player r
  order by r.score desc, r.recipes_completed desc, r.max_combo desc, r.created_at asc
  limit greatest(1, least(coalesce(p_limit, 10), 50));
$$;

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
      gr.player_id, gr.nickname, gr.score, gr.recipes_completed, gr.max_combo, gr.created_at
    from chef_pop.game_records gr
    where gr.seed = p_seed
    order by gr.player_id, gr.score desc, gr.recipes_completed desc, gr.max_combo desc, gr.created_at asc
  )
  select
    row_number() over (order by r.score desc, r.recipes_completed desc, r.max_combo desc, r.created_at asc)::integer as rank_no,
    r.player_id, r.nickname, r.score, r.recipes_completed, r.max_combo, r.created_at
  from ranked_per_player r
  order by r.score desc, r.recipes_completed desc, r.max_combo desc, r.created_at asc
  limit greatest(1, least(coalesce(p_limit, 20), 50));
$$;

-- 마감 후 30일 경과한 대결방의 최종 요약(final_summary)을 영구 스냅샷 후 상세 시도(battle_attempts) 정리
create or replace function chef_pop.prune_expired_battle_details(
  p_retention_days integer default 30
)
returns integer
language plpgsql
security definer
set search_path = chef_pop, pg_temp
as $$
declare
  v_room record;
  v_deleted integer := 0;
  v_step integer := 0;
begin
  for v_room in
    select room_code
    from chef_pop.battle_rooms
    where details_pruned_at is null
      and expires_at < now() - make_interval(days => greatest(1, coalesce(p_retention_days, 30)))
  loop
    perform chef_pop.get_battle_room_scoreboard(v_room.room_code);
    delete from chef_pop.battle_attempts where room_code = v_room.room_code;
    get diagnostics v_step = row_count;
    v_deleted := v_deleted + v_step;

    update chef_pop.battle_rooms
    set status = 'closed',
        details_pruned_at = now()
    where room_code = v_room.room_code;
  end loop;

  return v_deleted;
end;
$$;

-- RPC 실행 권한 부여
grant execute on function chef_pop.upsert_player(uuid, text) to anon, authenticated;
grant execute on function chef_pop.create_battle_room(
  text, bigint, text, text, text, integer, text, integer, uuid, text
) to anon, authenticated;
grant execute on function chef_pop.get_battle_room_scoreboard(text) to anon, authenticated;
grant execute on function chef_pop.start_battle_attempt(text, uuid, text, text) to anon, authenticated;
grant execute on function chef_pop.submit_game_record(
  uuid, text, text, text, text, text, bigint, integer, integer, integer, integer, integer, integer, text, text[], text, bigint, text
) to anon, authenticated;
grant execute on function chef_pop.get_leaderboard(text, text, integer) to anon, authenticated;
grant execute on function chef_pop.get_seed_ranking(bigint, integer) to anon, authenticated;
