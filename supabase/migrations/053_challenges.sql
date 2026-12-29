-- 053_challenges.sql
-- "Challenge a friend": one student makes a code, a friend enters it, both take
-- the same Reading or Listening test and see each other's score.

set lock_timeout = '5s';

create table if not exists challenges (
  id           uuid primary key default gen_random_uuid(),
  code         text not null unique,
  test_id      uuid not null references tests(id) on delete cascade,
  creator_id   uuid not null references profiles(id) on delete cascade,
  opponent_id  uuid references profiles(id) on delete set null,
  created_at   timestamptz not null default now(),
  check (opponent_id is distinct from creator_id)
);

create index if not exists idx_challenges_creator  on challenges (creator_id, created_at desc);
create index if not exists idx_challenges_opponent on challenges (opponent_id, created_at desc);

-- Server only: each side must see the other's score, which row rules cannot give
-- without opening other people's attempts. /api/challenge does the checks.
alter table challenges enable row level security;
revoke all on table challenges from anon, authenticated;
grant all on table challenges to service_role;
