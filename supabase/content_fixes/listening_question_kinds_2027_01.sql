-- The kind of a Listening question (question_subtype) picks the drill it goes to and the
-- weak spot it counts for. 157 questions carried the kind of another block of their test,
-- or none: "matching" drills began with ordinary A/B/C questions, and the gap-fill drill was
-- all matching. The kind now follows from how the question is stored.
-- Students' answers are not touched. Running it twice changes nothing.
do $fix$
declare n int;
begin
  update public.questions q set question_subtype = k.kind
  from (
    select x.id, case when x.options ? 'matching_pool' or x.options ->> 'format' in ('matching_pool', 'matching_pool_ref') then 'matching'
                      else 'multiple_choice' end kind
    from public.questions x join public.test_sections s on s.id = x.section_id join public.tests t on t.id = s.test_id
    where t.type = 'listening' and (x.question_type = 'multiple_choice' or x.options ->> 'format' in ('matching_pool', 'matching_pool_ref'))
  ) k
  where q.id = k.id and q.question_subtype is distinct from k.kind;
  get diagnostics n = row_count;
  if n not in (0, 157) then raise exception 'expected 157 questions, found %', n; end if;
end $fix$;
