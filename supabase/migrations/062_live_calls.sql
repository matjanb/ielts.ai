-- Voice calls that are running, with the time each must end: the server hangs them up
-- (lib/openai/liveCalls.server.ts). Only the server reads and writes it.
-- To undo: drop table public.live_calls;
create table if not exists public.live_calls (
  call_id    text primary key,
  user_id    uuid not null,   -- no link to profiles: the call must end even if the account is deleted meanwhile
  ends_at    timestamptz not null,
  created_at timestamptz not null default now()
);
alter table public.live_calls drop constraint if exists live_calls_user_id_fkey;
create index if not exists live_calls_user_idx on public.live_calls (user_id);
create index if not exists live_calls_ends_idx on public.live_calls (ends_at);
alter table public.live_calls enable row level security;
revoke all on public.live_calls from anon, authenticated;
grant select, insert, delete on public.live_calls to service_role;

-- Students who paid before migration 058 have no row there. Without it a failed renewal
-- of an old subscription is not found when they buy a new one under another email.
insert into public.paddle_customers (user_id, customer_id)
select id, stripe_customer_id from public.profiles where stripe_customer_id like 'ctm\_%'
on conflict do nothing;
