-- Messages from the contact form on bondxtech.net, and a few profile fields.
CREATE TABLE contact_messages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  topic TEXT NOT NULL DEFAULT 'other',  -- site | services | more_sites | other
  message TEXT,
  lang TEXT,
  user_id TEXT,
  ip_hash TEXT,
  status TEXT NOT NULL DEFAULT 'new',   -- new | done
  created_at INTEGER NOT NULL
);
CREATE INDEX contact_created ON contact_messages(created_at);
CREATE INDEX contact_ip ON contact_messages(ip_hash, created_at);

ALTER TABLE users ADD COLUMN phone TEXT;
ALTER TABLE users ADD COLUMN clinic TEXT;
