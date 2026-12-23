-- 050_writing_samples.sql
-- Two model answers to every Writing task, at band 6.0 and at band 7.5, with the
-- 3-5 places that make the difference. Written by ielts.camp, stored ready so a
-- view costs nothing.
--
-- Only the server reads this table: /api/writing/samples gives a pair to a
-- student who has handed in an essay on the same task. The rows themselves are
-- loaded from supabase/seed_writing_samples.
--
-- points: [{ criterion: task|coherence|lexical|grammar, low, high, note: {en,ru,kz,uz,kg} }]
-- where low and high are exact quotes from the two answers.

create table if not exists public.writing_samples (
  question_id uuid primary key references public.questions(id) on delete cascade,
  low         text not null,
  high        text not null,
  points      jsonb not null check (jsonb_typeof(points) = 'array')
);
alter table public.writing_samples enable row level security;
revoke all on public.writing_samples from anon, authenticated;
