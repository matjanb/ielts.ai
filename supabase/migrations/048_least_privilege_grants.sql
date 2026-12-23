-- 048_least_privilege_grants.sql
-- Found by testing the dev site as an ordinary user: the public key still had
-- table-level write rights on tables that only the server writes, and on old
-- tables the site no longer uses (test_results, test_sessions, test_answers),
-- where a user could add rows with any score. RLS policies stopped most of it;
-- this takes the rights away too, so a future policy mistake can't open them.
-- Reads are unchanged: SELECT stays, filtered by the existing RLS policies.

do $$
declare t text;
begin
  -- Written only by the server (service role) or never written at all.
  foreach t in array array[
    'tests', 'test_sections', 'questions', 'test_questions', 'mock_tests',
    'vocabulary_decks', 'vocabulary_words', 'resources',
    'ai_usage', 'user_events', 'agent_messages',
    'test_results', 'test_sessions', 'test_answers'
  ] loop
    if to_regclass('public.' || t) is not null then
      execute format('revoke insert, update, delete on public.%I from anon, authenticated', t);
    end if;
  end loop;

  -- TRUNCATE ignores RLS. The REST API cannot call it, but nobody outside the
  -- server needs it either, on any table.
  for t in select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind = 'r' loop
    execute format('revoke truncate, references, trigger on public.%I from anon, authenticated', t);
  end loop;
end $$;
