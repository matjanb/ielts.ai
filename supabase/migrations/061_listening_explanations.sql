-- Listening gets explanations too. "quotes" then holds the sentence or two of the
-- recording that prove the answer (never the whole text), and audio_from says at which
-- second of the section's recording they begin, for the "listen from here" button.
-- Null for Reading. To undo: alter table public.question_explanations drop column audio_from;
alter table public.question_explanations add column if not exists audio_from numeric(6, 1) check (audio_from >= 0);
