-- 049_neutral_test_titles.sql
-- Test titles carried another publisher's brand. Give every Listening, Reading
-- and Writing test a neutral title with its place in the list: "Reading Test 7".
--
-- Only `title` changes. The id (attempts and results point to it), created_at
-- (the order of the list) and is_free (the first three free tests) stay as they
-- are, so students keep their history. Safe to run again: the number comes from
-- the same order the site uses.
--
-- Undo: titles are display text only; the previous ones are in the seed files
-- before this commit.

update public.tests t
   set title = n.title
  from (
    select id,
           initcap(type::text) || ' Test ' ||
             row_number() over (partition by type order by created_at, id) as title
      from public.tests
     where type::text in ('listening', 'reading', 'writing')
  ) n
 where n.id = t.id
   and t.title is distinct from n.title;
