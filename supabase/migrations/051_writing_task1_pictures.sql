-- 051_writing_task1_pictures.sql
-- Writing Tests 4 and 6 showed the picture of another test under Task 1: dance
-- classes had the figure of test 5 (urban population), US incomes the one of
-- test 7 (library plan). The right files are already in storage. The rows are
-- found by the text of the task, and only the wrong link is replaced.
--
-- Undo: writingtest4.png -> writingtest5.png, writingtest6.png -> writingtest7.png
-- in the same two rows.
update public.questions
   set image_url = replace(image_url, '/writingtest5.png', '/writingtest4.png')
 where question_type = 'essay' and image_url like '%/writingtest5.png'
   and question_text like 'The charts below give information on the location and types of dance classes%';

update public.questions
   set image_url = replace(image_url, '/writingtest7.png', '/writingtest6.png')
 where question_type = 'essay' and image_url like '%/writingtest7.png'
   and question_text like 'The chart below shows the number of households in the US by their annual income%';
