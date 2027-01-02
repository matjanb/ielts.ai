-- Keys of Listening questions that the recording contradicts, and keys that refused a right answer.
--   Test 2 Q25, Q26, Q28: the heels were "stained with mud and grass" (E), one boot was "a much
--     lighter shade" (B), a finger went through a worn sole (C).
--   Test 10 Q28: "disagreements and tension between teenagers and their parents" is B, family problems.
--   Test 3 Q3: the key let "three" through for 3.30 and refused "half past three".
--   Test 14 Q9 "in ten days", Test 16 Q1, Test 12 Q34, Test 15 Q39, Test 16 Q31: both forms fit the gap.
-- Found by id: the titles of these tests differ between the dev and the live database.
-- Students' answers are not touched. Running it twice changes nothing.
do $fix$
declare f record; n int;
begin
  for f in select * from (values
    ('92de73c7-e558-41ca-82c3-f78ab8c92d9b'::uuid, 'Test 2 Q25', 'B', 'E'),
    ('467f2d0a-b5c8-4233-9f57-60a31320acbf'::uuid, 'Test 2 Q26', 'E', 'B'),
    ('43e16d0f-4e15-4942-9173-3e7db06aa0ec'::uuid, 'Test 2 Q28', 'F', 'C'),
    ('e916eadf-5e9f-4130-9fbc-0bda7266b91e'::uuid, 'Test 10 Q28', 'C', 'B'),
    ('e3b4095c-253a-4d21-aaae-5552456905e1'::uuid, 'Test 3 Q3', '3.30/three thirty/half 3/three', '3.30 // three thirty // half three // half past three'),
    ('45c56ac8-07e9-47eb-b40f-79ffd8bc759d'::uuid, 'Test 14 Q9', 'ten', 'ten (days)'),
    ('4d3c2a78-a25c-458d-950d-dcb77dc77266'::uuid, 'Test 16 Q1', '28th', '28(th)'),
    ('4ad8e896-da4b-450c-8cec-fc55a19d6d51'::uuid, 'Test 12 Q34', 'rock', 'rock(s)'),
    ('f79d99ad-3602-495e-8e59-b543f16423ed'::uuid, 'Test 15 Q39', 'style', 'style(s)'),
    ('87dc110a-c4fe-45dd-9e4b-f49009b8becb'::uuid, 'Test 16 Q31', 'spice', 'spice(s)')
  ) v(id, name, was, now) loop
    update public.questions set correct_answer = f.now where id = f.id and correct_answer in (f.was, f.now);
    get diagnostics n = row_count;
    if n <> 1 then raise exception '%: expected one question, found %', f.name, n; end if;
  end loop;
end $fix$;
