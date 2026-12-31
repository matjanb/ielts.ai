-- Every Paddle customer that ever paid for an account. profiles.stripe_customer_id
-- holds one, but a payment under another email makes a second one: without it the end
-- of one subscription could close Pro while the other is paid, and deleting the
-- account could leave the other one charging.
-- Only the server reads and writes it. To undo: drop table public.paddle_customers;
create table if not exists public.paddle_customers (
  user_id     uuid not null references public.profiles(id) on delete cascade,
  customer_id text not null,
  created_at  timestamptz not null default now(),
  primary key (user_id, customer_id)
);
alter table public.paddle_customers enable row level security;
revoke all on public.paddle_customers from anon, authenticated;
grant select, insert on public.paddle_customers to service_role;
