-- A Thinking note can answer a post elsewhere: in_reply_to holds that post's
-- URL, rendered as u-in-reply-to above the note and sent a webmention when the
-- note is published. NULL for every other note.
--
-- Apply before deploying the code that reads it: CONTENT_COLUMNS.thinking
-- (scripts/lib/content-rows.mjs) selects it, so the build and the live
-- overlay both fail on a database without the column.
ALTER TABLE thinking_posts ADD COLUMN in_reply_to TEXT;
