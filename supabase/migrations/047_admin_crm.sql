-- 047: CRM inside the admin panel.
--   * crm_notes: the admin's private notes about a student.
--   * admin_crm_students(): one row per student with everything the CRM list
--     needs (activity counts, last activity, best band, Telegram, access) and a
--     computed lifecycle status. Pass p_user to get a single student.
-- Both are service-role only: the admin API reads them after getAdminUser().

create table if not exists crm_notes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles(id) on delete cascade,
  author_id  uuid references profiles(id) on delete set null,
  body       text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index if not exists idx_crm_notes_user_time on crm_notes(user_id, created_at desc);

-- RLS on with no policies: nobody but the service role can read or write.
alter table crm_notes enable row level security;
revoke all on crm_notes from anon, authenticated;

create or replace function admin_crm_students(p_user uuid default null)
returns table (
  id                      uuid,
  email                   text,
  full_name               text,
  created_at              timestamptz,
  email_confirmed_at      timestamptz,
  last_sign_in_at         timestamptz,
  last_activity_at        timestamptz,
  tests_done              bigint,
  writing_done            bigint,
  speaking_done           bigint,
  best_band               numeric,
  target_band             numeric,
  country                 text,
  preferred_language      text,
  telegram_linked         boolean,
  subscription_status     text,
  subscription_expires_at timestamptz,
  lifetime_access         boolean,
  subscription_plan       text,
  subscription_source     text,
  has_paid                boolean,
  is_admin                boolean,
  notes_count             bigint,
  status                  text
)
language sql
stable
security definer
set search_path = public, auth
as $$
  with a as (
    select user_id, count(*) filter (where completed_at is not null) n,
           max(coalesce(completed_at, started_at)) last_at, max(band_score) best
    from user_attempts where p_user is null or user_id = p_user group by user_id
  ), w as (
    select user_id, count(*) n, max(created_at) last_at, max(band_score) best
    from writing_submissions where p_user is null or user_id = p_user group by user_id
  ), s as (
    select user_id, count(*) n, max(created_at) last_at, max(band_score) best
    from speaking_submissions where p_user is null or user_id = p_user group by user_id
  ), e as (
    select user_id, max(created_at) last_at
    from user_events where p_user is null or user_id = p_user group by user_id
  ), nt as (
    select user_id, count(*) n from crm_notes where p_user is null or user_id = p_user group by user_id
  ), base as (
    select
      u.id, u.email::text email, p.full_name, u.created_at, u.email_confirmed_at, u.last_sign_in_at,
      nullif(greatest(
        coalesce(a.last_at, '-infinity'), coalesce(w.last_at, '-infinity'),
        coalesce(s.last_at, '-infinity'), coalesce(e.last_at, '-infinity')
      ), '-infinity'::timestamptz) last_activity_at,
      coalesce(a.n, 0) tests_done, coalesce(w.n, 0) writing_done, coalesce(s.n, 0) speaking_done,
      greatest(a.best, w.best, s.best) best_band,
      p.target_band_score target_band, p.country, p.preferred_language,
      (t.linked_at is not null and t.paused_at is null) telegram_linked,
      p.subscription_status::text subscription_status, p.subscription_expires_at,
      p.lifetime_access, p.subscription_plan, p.subscription_source, p.has_paid, p.is_admin,
      coalesce(nt.n, 0) notes_count,
      (p.lifetime_access or (p.subscription_expires_at is not null and p.subscription_expires_at > now())) has_access
    from auth.users u
    join public.profiles p on p.id = u.id
    left join a on a.user_id = u.id
    left join w on w.user_id = u.id
    left join s on s.user_id = u.id
    left join e on e.user_id = u.id
    left join nt on nt.user_id = u.id
    left join public.telegram_links t on t.user_id = u.id
    where p_user is null or u.id = p_user
  )
  select
    id, email, full_name, created_at, email_confirmed_at, last_sign_in_at, last_activity_at,
    tests_done, writing_done, speaking_done, best_band, target_band, country, preferred_language,
    coalesce(telegram_linked, false), subscription_status, subscription_expires_at, lifetime_access,
    subscription_plan, subscription_source, has_paid, is_admin, notes_count,
    case
      when has_access and coalesce(subscription_source, '') = 'admin' and not has_paid then 'gifted'
      when has_access then 'paying'
      when has_paid then 'churned'
      when email_confirmed_at is null then 'unconfirmed'
      when tests_done + writing_done + speaking_done = 0 then 'idle'
      when last_activity_at >= now() - interval '7 days' then 'active'
      when last_activity_at >= now() - interval '21 days' then 'cooling'
      else 'lost'
    end
  from base
  order by created_at desc
$$;

revoke all on function admin_crm_students(uuid) from public, anon, authenticated;
grant execute on function admin_crm_students(uuid) to service_role;
