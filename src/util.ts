import type { Env } from './env';

export const now = () => Date.now();

export function randomId(bytes = 16): string {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return b64url(a);
}

export function b64url(a: Uint8Array): string {
  let s = '';
  for (const b of a) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function sha256(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return b64url(new Uint8Array(d));
}

/** Constant-time string compare, for secrets. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

const SEC_HEADERS: Record<string, string> = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
};

export function json(data: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...SEC_HEADERS, ...headers },
  });
}

export function err(status: number, code: string, message?: string): Response {
  return json({ error: code, message: message ?? code }, status);
}

export function html(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8', ...SEC_HEADERS, ...headers },
  });
}

export function redirect(location: string, status = 302, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers: { location, ...headers } });
}

export function esc(s: unknown): string {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

/** JSON safe to drop inside a <script> tag. */
export function scriptJson(v: unknown): string {
  return JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

export function cookie(req: Request, name: string): string | null {
  const h = req.headers.get('cookie');
  if (!h) return null;
  for (const part of h.split(/;\s*/)) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i) === name) return decodeURIComponent(part.slice(i + 1));
  }
  return null;
}

export function setCookie(name: string, value: string, opts: { maxAge?: number; secure: boolean; path?: string }): string {
  let c = `${name}=${encodeURIComponent(value)}; Path=${opts.path ?? '/'}; HttpOnly; SameSite=Lax`;
  if (opts.secure) c += '; Secure';
  if (opts.maxAge !== undefined) c += `; Max-Age=${opts.maxAge}`;
  return c;
}

export const isSecure = (url: URL) => url.protocol === 'https:';

export async function readJson<T = any>(req: Request, max = 512 * 1024): Promise<T | null> {
  const len = Number(req.headers.get('content-length') || 0);
  if (len > max) return null;
  try {
    const t = await req.text();
    if (t.length > max) return null;
    return JSON.parse(t) as T;
  } catch {
    return null;
  }
}

export function adminEmails(env: Env): string[] {
  return (env.ADMIN_EMAILS || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
}

export function isAdmin(env: Env, email: string | undefined | null): boolean {
  return !!email && adminEmails(env).includes(email.toLowerCase());
}

/** The app's own origin for this request: localhost while developing, APP_HOST in production. */
export function appOrigin(env: Env, url: URL): string {
  if (isLocal(url) || url.hostname.endsWith('.workers.dev')) return url.origin;
  return `https://${env.APP_HOST}`;
}

export const isLocal = (url: URL) => url.hostname === 'localhost' || url.hostname === '127.0.0.1';

export async function getSetting<T>(env: Env, key: string, fallback: T): Promise<T> {
  const r = await env.DB.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first<{ value: string }>();
  if (!r) return fallback;
  try {
    return JSON.parse(r.value) as T;
  } catch {
    return fallback;
  }
}

export async function putSetting(env: Env, key: string, value: unknown): Promise<void> {
  await env.DB.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .bind(key, JSON.stringify(value)).run();
}

export const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,30}[a-z0-9])$/;
export const RESERVED_SLUGS = new Set(['app', 'admin', 'www', 'media', 'mail', 'api', 'notify']);

export function slugProblem(slug: string): string | null {
  if (!SLUG_RE.test(slug)) return 'الاسم لازم يكون من 3 لـ 32 حرف إنجليزي صغير أو رقم أو شرطة، ومايبدأش ولا يخلصش بشرطة.';
  if (slug.includes('--')) return 'ماينفعش شرطتين ورا بعض.';
  if (RESERVED_SLUGS.has(slug)) return 'الاسم ده محجوز، جرّب اسم تاني.';
  return null;
}
