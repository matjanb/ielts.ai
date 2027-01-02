-- Every minute: if a voice call has run over its time, ask the site to hang it up.
-- Replace SITE with the address of the site this database belongs to. Needs migration 062.
-- To undo: select cron.unschedule('end-voice-calls');
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('end-voice-calls', '* * * * *', $job$
  select net.http_post(url := 'SITE/api/agent/end-calls', body := '{}'::jsonb)
  where exists (select 1 from public.live_calls where ends_at < now())
$job$);
