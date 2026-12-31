-- One row per student, skill and mock, also when two tabs send the result at once.
-- Before it: the select must return nothing, or the index cannot be made.
--   select user_id, skill, source_id, count(*) from band_score_history
--   where source = 'mock_test' and source_id is not null group by 1, 2, 3 having count(*) > 1;
-- To undo: drop index if exists band_history_one_per_mock;
create unique index if not exists band_history_one_per_mock
  on band_score_history (user_id, skill, source_id)
  where source = 'mock_test' and source_id is not null;
