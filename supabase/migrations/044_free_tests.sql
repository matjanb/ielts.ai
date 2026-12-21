-- 044_free_tests.sql
-- The first three Reading and the first three Listening tests are free; every
-- other test is for subscribers only. Until now the paywall lived only in the
-- page: any signed-in account could read every test and passage straight from
-- the database with the public key, and the Listening audio was public.

alter table tests add column if not exists is_free boolean not null default false;
grant select (is_free) on tests to anon, authenticated;

update tests set is_free = true
where id in (
  select id from (
    select id, row_number() over (partition by type order by created_at, id) as n
    from tests where type in ('reading', 'listening')
  ) ranked where n <= 3
);

-- Mirrors lib/subscription.ts: lifetime access, or a paid period that has not ended.
create or replace function public.has_active_subscription()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from profiles
    where id = auth.uid()
      and (lifetime_access is true or subscription_expires_at > now())
  )
$$;

-- A test's content is open when it is free, the user subscribes, it is not a
-- Reading/Listening test (Writing prompts stay open), or the user already
-- finished it (past results keep their questions; only the server marks an
-- attempt completed).
create or replace function public.can_open_test(p_test_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from tests t
    where t.id = p_test_id
      and (t.is_free or t.type not in ('reading', 'listening') or public.has_active_subscription()
           or exists (select 1 from user_attempts a
                      where a.test_id = t.id and a.user_id = auth.uid() and a.completed_at is not null))
  )
$$;

revoke all on function public.has_active_subscription() from public, anon;
revoke all on function public.can_open_test(uuid) from public, anon;
grant execute on function public.has_active_subscription() to authenticated;
grant execute on function public.can_open_test(uuid) to authenticated;

drop policy if exists "Authenticated can read test sections" on test_sections;
create policy "Read sections of open tests" on test_sections
  for select to authenticated using (public.can_open_test(test_id));

drop policy if exists "Authenticated can read questions" on questions;
create policy "Read questions of open tests" on questions
  for select to authenticated using (
    exists (select 1 from test_sections s where s.id = questions.section_id and public.can_open_test(s.test_id))
  );
