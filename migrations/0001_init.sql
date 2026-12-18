-- BondX Folio, Phase 1 schema

CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT,
  picture TEXT,
  google_sub TEXT UNIQUE,
  created_at INTEGER NOT NULL,
  last_login INTEGER
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_user ON sessions(user_id);

CREATE TABLE magic_links (
  token_hash TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  next TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER
);

CREATE TABLE templates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  video TEXT,              -- default video manifest JSON, or NULL for the gradient fallback
  thumb TEXT,
  sort INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL
);

CREATE TABLE sites (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  user_id TEXT NOT NULL REFERENCES users(id),
  template TEXT NOT NULL DEFAULT 'clinic',
  config TEXT NOT NULL,                  -- the site config JSON
  limits TEXT,                           -- per-site limit overrides JSON, or NULL
  status TEXT NOT NULL DEFAULT 'draft',  -- draft | live | disabled
  tg_chat_id TEXT,
  tg_link_token TEXT UNIQUE,
  notify TEXT NOT NULL DEFAULT '{"telegram":true,"email":false,"events":{"lead":true}}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  published_at INTEGER
);
CREATE INDEX sites_user ON sites(user_id);

CREATE TABLE media (
  key TEXT PRIMARY KEY,
  site_id TEXT,                 -- NULL for admin media (template videos, promo)
  user_id TEXT,
  kind TEXT NOT NULL,           -- image | video | promo
  grp TEXT,                     -- video id for video segments
  type TEXT NOT NULL,           -- content type
  size INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX media_site ON media(site_id);

CREATE TABLE leads (
  id TEXT PRIMARY KEY,
  site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  interest TEXT,
  via TEXT,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'new',  -- new | called | booked | cancelled
  ip_hash TEXT,
  tg_message_id TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX leads_site ON leads(site_id, created_at);
CREATE INDEX leads_ip ON leads(ip_hash, created_at);

CREATE TABLE visits (
  site_id TEXT NOT NULL,
  day TEXT NOT NULL,     -- YYYY-MM-DD
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (site_id, day)
);

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Leads for BondX itself ("more space" and the services upsell)
CREATE TABLE bondx_leads (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,    -- space | services
  site_id TEXT,
  user_id TEXT,
  email TEXT,
  phone TEXT,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  created_at INTEGER NOT NULL
);

INSERT INTO templates (id, name, video, thumb, sort, active, updated_at)
VALUES ('clinic', 'عيادة بالفيديو', NULL, NULL, 0, 1, 0);
