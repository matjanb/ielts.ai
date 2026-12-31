-- An essay checked on /essay-checker before sign-up waits here, already graded, and
-- moves into the account when the student opens it there. Without it the page promises a full breakdown that is
-- nowhere to be found, and a second grading would cost a second OpenAI call.
-- The browser holds a random token in an httpOnly cookie, the table only its hash.
-- What nobody claims is deleted after 7 days.
-- Only the server reads and writes it. To undo: drop function
-- public.claim_guest_essays(text, uuid); drop table public.guest_essays;
create table if not exists public.guest_essays (
  id         uuid primary key default gen_random_uuid(),
  token_hash text not null,
  essay      jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists guest_essays_token on public.guest_essays (token_hash);
create index if not exists guest_essays_created on public.guest_essays (created_at);
alter table public.guest_essays enable row level security;
revoke all on public.guest_essays from anon, authenticated;
grant select, insert, delete on public.guest_essays to service_role;

-- One statement: an essay is either still waiting or in the account, never lost
-- between the two and never in it twice.
create or replace function public.claim_guest_essays(p_token_hash text, p_user uuid)
returns setof uuid
language sql
security invoker
set search_path = ''
as $$
  with moved as (
    delete from public.guest_essays
    where token_hash = p_token_hash and created_at > now() - interval '7 days'
    returning essay, created_at
  ), saved as (
    insert into public.writing_submissions
      (user_id, created_at, task_type, prompt, content, word_count, band_score,
       task_achievement, coherence_cohesion, lexical_resource, grammatical_accuracy, ai_feedback)
    select p_user, m.created_at, e.task_type, e.prompt, e.content, e.word_count, e.band_score,
       e.task_achievement, e.coherence_cohesion, e.lexical_resource, e.grammatical_accuracy, e.ai_feedback
    from moved m cross join lateral jsonb_populate_record(null::public.writing_submissions, m.essay) e
    returning id, created_at
  )
  select id from saved order by created_at desc;
$$;
revoke all on function public.claim_guest_essays(text, uuid) from public, anon, authenticated;
grant execute on function public.claim_guest_essays(text, uuid) to service_role;
