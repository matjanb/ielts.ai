-- 046_server_only_tables_and_admin_log.sql
-- 1) Tables that only the server touches (service role) get no rights at all
--    for the public key. RLS without policies already hides their rows; this
--    removes the table-level rights too, so a forgotten policy later can't open them.
-- 2) A log of every admin action (who, what, to whom, when), readable only by
--    the server, so a misuse of the admin panel leaves a trace.

do $$
declare t text;
begin
  foreach t in array array[
    'anon_checker_usage', 'funnel_events', 'promo_codes', 'promo_redemptions',
    'telegram_broadcasts', 'telegram_links', 'user_attribution', 'processed_webhooks'
  ] loop
    if to_regclass('public.' || t) is not null then
      execute format('revoke all on public.%I from anon, authenticated', t);
      execute format('alter table public.%I enable row level security', t);
    end if;
  end loop;
end $$;

create table if not exists public.admin_audit_log (
  id          bigint generated always as identity primary key,
  admin_id    uuid not null,
  action      text not null,
  target_id   text,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists admin_audit_log_created_idx on public.admin_audit_log (created_at desc);
alter table public.admin_audit_log enable row level security;
revoke all on public.admin_audit_log from anon, authenticated;

-- 3) Speaking recordings: only audio, at most 20 MB a file, so the upload
--    folder cannot be used to store anything else or to run up storage costs.
update storage.buckets
set file_size_limit = 20 * 1024 * 1024,
    allowed_mime_types = array['audio/wav', 'audio/x-wav', 'audio/wave', 'audio/webm', 'audio/mpeg', 'audio/mp4', 'audio/ogg']
where id = 'speaking-audio';
