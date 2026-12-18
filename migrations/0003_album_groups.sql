-- Albums: every part of a media group is stored so the bot can send the whole lecture.
ALTER TABLE channel_posts ADD COLUMN grp TEXT;
CREATE INDEX IF NOT EXISTS channel_posts_grp ON channel_posts(chat_id, grp);
