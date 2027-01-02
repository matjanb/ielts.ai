-- Every minute: if a voice call has run over its time, ask the site to hang it up.
-- Replace SITE with the address of the site this database belongs to. Needs migration 062.
-- To undo: select cron.unschedule('end-voice-calls'), cron.unschedule('trim-cron-log');
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('end-voice-calls', '* * * * *', $job$
  select net.http_post(url := 'SITE/api/agent/end-calls', body := '{}'::jsonb)
  where exists (select 1 from public.live_calls where ends_at < now())
$job$);
-- Every run leaves a row in the log of pg_cron, which never empties it.
select cron.schedule('trim-cron-log', '30 3 * * *', $job$
  delete from cron.job_run_details where end_time < now() - interval '7 days'
$job$);
