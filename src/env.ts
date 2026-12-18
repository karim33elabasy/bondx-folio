export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  MEDIA?: R2Bucket;
  MEDIA_KV?: KVNamespace;
  SEND_EMAIL?: SendEmail;

  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET?: string;
  TG_BOT_TOKEN?: string;
  TG_WEBHOOK_SECRET?: string;
  ADMIN_EMAILS: string;
  APP_HOST: string;
  ROOT_DOMAIN: string;
  /** "path" serves sites at APP_HOST/s/<slug>; "host" serves them at <slug>.ROOT_DOMAIN */
  SITE_MODE?: string;
  EMAIL_FROM?: string;
}

export interface User {
  id: string;
  email: string;
  name: string | null;
  picture: string | null;
  phone?: string | null;
  clinic?: string | null;
}

export interface SiteRow {
  id: string;
  slug: string;
  user_id: string;
  template: string;
  config: string;
  limits: string | null;
  status: string;
  tg_chat_id: string | null;
  tg_link_token: string | null;
  notify: string;
  created_at: number;
  updated_at: number;
  published_at: number | null;
}
