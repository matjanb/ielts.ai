-- 043_lock_scores.sql
-- Scores are written only by the server (service role) after grading. Until now
-- a signed-in user could, with the public key, insert or edit their own essay
-- and Speaking results, and backdate study time to fake a streak.
-- The site never writes these tables from the browser, so nothing it does stops working.

revoke insert, update, delete on writing_submissions  from anon, authenticated;
revoke insert, update, delete on speaking_submissions from anon, authenticated;
revoke insert, update, delete on speaking_turns       from anon, authenticated;
revoke insert, update, delete on band_score_history   from anon, authenticated;

drop policy if exists "Users can insert own writing"    on writing_submissions;
drop policy if exists "Users can update own writing"    on writing_submissions;
drop policy if exists "Users can insert own speaking"   on speaking_submissions;
drop policy if exists "Users can update own speaking"   on speaking_submissions;
drop policy if exists "Users insert own speaking turns" on speaking_turns;
drop policy if exists "Users can insert own band scores" on band_score_history;

-- Practice drills still log their minutes from the browser, but only for now
-- (created_at keeps its default) and only a sane length.
revoke insert, update, delete on study_sessions from anon, authenticated;
grant insert (user_id, skill, activity_type, duration_minutes) on study_sessions to authenticated;
alter table study_sessions drop constraint if exists study_sessions_duration_sane;
alter table study_sessions add constraint study_sessions_duration_sane
  check (duration_minutes is null or duration_minutes between 0 and 240);
