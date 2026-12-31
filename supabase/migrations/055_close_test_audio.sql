-- Apply only when a free and a paid Listening test play from a signed link on the
-- live site: the public links stop working here. To undo: public = true.
update storage.buckets set public = false where id = 'test-audio';
