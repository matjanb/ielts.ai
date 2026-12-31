-- The cabinet reads a student's finished tests on every open. The table had only
-- its primary key, so each of those reads went through every attempt of everybody.
create index if not exists idx_user_attempts_user
  on public.user_attempts (user_id, completed_at desc);

-- can_open_test (044) looks for a finished attempt on the test, once per row it checks.
create index if not exists idx_user_attempts_user_test
  on public.user_attempts (user_id, test_id) where completed_at is not null;
