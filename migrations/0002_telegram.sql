-- Everyone who talks to the bot privately (broadcast audience, search paging state).
CREATE TABLE IF NOT EXISTS tg_users (
  chat_id     TEXT PRIMARY KEY,
  username    TEXT,
  first_name  TEXT,
  started_at  INTEGER NOT NULL,
  last_seen   INTEGER NOT NULL,
  blocked     INTEGER NOT NULL DEFAULT 0,
  last_query  TEXT
);
CREATE INDEX IF NOT EXISTS tg_users_active ON tg_users(blocked, chat_id);

-- Index of the library channel so the bot can search it.
CREATE TABLE IF NOT EXISTS channel_posts (
  chat_id     TEXT NOT NULL,
  message_id  INTEGER NOT NULL,
  title       TEXT NOT NULL,
  text        TEXT NOT NULL,
  norm        TEXT NOT NULL,
  kind        TEXT NOT NULL,
  date        INTEGER NOT NULL,
  PRIMARY KEY (chat_id, message_id)
);
CREATE INDEX IF NOT EXISTS channel_posts_date ON channel_posts(chat_id, message_id DESC);

-- Broadcasts sent from the admin panel, sent in small steps.
CREATE TABLE IF NOT EXISTS tg_broadcasts (
  id          TEXT PRIMARY KEY,
  target      TEXT NOT NULL,
  text        TEXT NOT NULL,
  button      TEXT,
  html        INTEGER NOT NULL DEFAULT 0,
  cursor      TEXT NOT NULL DEFAULT '',
  sent        INTEGER NOT NULL DEFAULT 0,
  failed      INTEGER NOT NULL DEFAULT 0,
  total       INTEGER NOT NULL DEFAULT 0,
  done        INTEGER NOT NULL DEFAULT 0,
  created_by  TEXT NOT NULL,
  created_at  INTEGER NOT NULL
);
