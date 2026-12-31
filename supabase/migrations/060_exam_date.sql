-- The student's exam day, set in Settings. Until now only a rough answer from the
-- first questions was known ("within a month"), and it never came closer with time.
-- Null: not set, the rough answer is used as before.
-- To undo: alter table public.profiles drop column exam_date;
alter table public.profiles add column if not exists exam_date date;
grant update (exam_date) on public.profiles to authenticated;
