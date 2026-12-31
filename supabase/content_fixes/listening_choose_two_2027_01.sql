-- Four "choose TWO" pairs in two Listening tests were stored in a form the page and the
-- marking don't know, so all 8 answers were always wrong. Same letters, the usual form:
-- the first row holds the options and the first letter, the second row the other letter.
-- Students' saved attempts are not touched. Running it twice changes nothing.
do $fix$
declare p record; n int := 0;
begin
  for p in
    select a.id first_id, b.id second_id, a.question_number n1, b.question_number n2, split_part(a.correct_answer, ',', 1) l1, split_part(a.correct_answer, ',', 2) l2,
           (select jsonb_object_agg(c ->> 'key', c ->> 'text') from jsonb_array_elements(a.options -> 'choices') c) choices
    from public.questions a join public.questions b on b.section_id = a.section_id and b.question_number = a.question_number + 1
    where a.options ->> 'format' = 'multi' and b.options ->> 'format' = 'multi_ref' and a.correct_answer = b.correct_answer and a.correct_answer ~ '^[A-E],[A-E]$'
  loop
    update public.questions set correct_answer = p.l1, options = p.choices || jsonb_build_object('multi', true, 'linked_pair', p.n2, 'select_count', 2) where id = p.first_id;
    update public.questions set correct_answer = p.l2, options = jsonb_build_object('multi', true, 'linked_pair', p.n1, 'hidden_label', true, 'select_count', 2) where id = p.second_id;
    n := n + 1;
  end loop;
  if n not in (0, 4) then raise exception 'expected 4 pairs, found %', n; end if;
end $fix$;
