-- test_questions and mock_tests are old generated tests that no page uses, yet every
-- signed-in student could read them, answers included. The rows stay.
-- To undo: grant select on both to authenticated.
revoke all on public.test_questions, public.mock_tests from anon, authenticated;
-- A visitor without an account never touches these; row level security already stops it.
revoke all on public.diagnostic_data, public.onboarding_data, public.study_plans, public.user_vocabulary from anon;
