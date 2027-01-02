-- Keys of Listening questions that the recording contradicts, and keys that refused a right answer.
--   Test 2 Q25, Q26, Q28: the heels were "stained with mud and grass" (E), one boot was "a much
--     lighter shade" (B), a finger went through a worn sole (C).
--   Test 10 Q28: "disagreements and tension between teenagers and their parents" is B, family problems.
--   Test 3 Q3: the key let "three" through for 3.30 and refused "half past three".
--   Test 14 Q9 "in ten days", Test 16 Q1, Test 12 Q34, Test 15 Q39, Test 16 Q31: both forms fit the gap.
-- Students' answers are not touched. Running it twice changes nothing.
do $fix$
declare f record; n int;
begin
  for f in select * from (values
    (2, 3, 25, 'B', 'E'), (2, 3, 26, 'E', 'B'), (2, 3, 28, 'F', 'C'), (10, 3, 28, 'C', 'B'),
    (3, 1, 3, '3.30/three thirty/half 3/three', '3.30 // three thirty // half three // half past three'),
    (14, 1, 9, 'ten', 'ten (days)'), (16, 1, 1, '28th', '28(th)'),
    (12, 4, 34, 'rock', 'rock(s)'), (15, 4, 39, 'style', 'style(s)'), (16, 4, 31, 'spice', 'spice(s)')
  ) v(test, section, number, was, now) loop
    update public.questions q set correct_answer = f.now
    from public.test_sections s join public.tests t on t.id = s.test_id
    where s.id = q.section_id and t.type = 'listening' and t.title = 'Listening Test ' || f.test
      and s.section_number = f.section and q.question_number = f.number and q.correct_answer in (f.was, f.now);
    get diagnostics n = row_count;
    if n <> 1 then raise exception 'Test % Q%: expected one question, found %', f.test, f.number, n; end if;
  end loop;
end $fix$;
