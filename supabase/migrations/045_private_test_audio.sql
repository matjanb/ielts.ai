-- 045_private_test_audio.sql
-- Apply right AFTER the code that signs audio links is live: the old code plays
-- the public links, which stop working once the bucket is private.

-- Listening audio: no more public links. The site asks for a short-lived
-- signed link, which storage only signs when the test is open to this user.
update storage.buckets set public = false where id = 'test-audio';
drop policy if exists "Read audio of open tests" on storage.objects;
create policy "Read audio of open tests" on storage.objects
  for select to authenticated using (
    bucket_id = 'test-audio' and exists (
      select 1 from public.test_sections s
      where s.audio_url like '%/test-audio/' || storage.objects.name
        and public.can_open_test(s.test_id)
    )
  );
