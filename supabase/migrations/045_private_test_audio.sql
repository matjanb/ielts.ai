-- 045_private_test_audio.sql
-- Apply BEFORE the code that signs audio links: storage signs a link only for a
-- file that the student may read. The old code is not affected.
-- The bucket itself is closed by 055, after the code.
drop policy if exists "Read audio of open tests" on storage.objects;
create policy "Read audio of open tests" on storage.objects
  for select to authenticated using (
    bucket_id = 'test-audio' and exists (
      select 1 from public.test_sections s
      where s.audio_url like '%/test-audio/' || storage.objects.name
        and public.can_open_test(s.test_id)
    )
  );
