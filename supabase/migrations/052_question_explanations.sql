-- 052_question_explanations.sql
-- Why an answer is right, for the "Work on your mistakes" button after a test.
-- Written in advance and stored, so opening it costs nothing.
--
-- Only the server reads this table: /api/attempts/[id]/results gives the rows to
-- the owner of an attempt that has been handed in. The rows themselves are
-- loaded from supabase/seed_explanations.
--
-- quotes: whole sentences of the passage, letter for letter; empty for NOT GIVEN
-- note:   { en, ru, kz, uz, kg }

create table if not exists public.question_explanations (
  question_id uuid primary key references public.questions(id) on delete cascade,
  quotes      text[] not null default '{}',
  note        jsonb not null check (jsonb_typeof(note) = 'object' and note ? 'en')
);
alter table public.question_explanations enable row level security;
revoke all on public.question_explanations from anon, authenticated;
