// Hand-written Google OAuth (authorization code flow with a state cookie) and email magic links.
import type { Env, User } from './env';
import { appOrigin, cookie, err, isAdmin, isSecure, json, now, randomId, readJson, redirect, setCookie, sha256 } from './util';

const SESSION_COOKIE = 'bx_s';
const STATE_COOKIE = 'bx_st';
const SESSION_DAYS = 30;

/** Only same-app relative paths are allowed as a post-login destination. */
function safeNext(n: string | null | undefined): string {
  if (!n || !n.startsWith('/') || n.startsWith('//') || n.startsWith('/\\')) return '/dashboard';
  return n.slice(0, 300);
}

export async function currentUser(env: Env, req: Request): Promise<User | null> {
  const tok = cookie(req, SESSION_COOKIE);
  if (!tok || tok.length > 100) return null;
  const h = await sha256(tok);
  const r = await env.DB.prepare(
    'SELECT u.id, u.email, u.name, u.picture, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?'
  ).bind(h).first<User & { expires_at: number }>();
  if (!r || r.expires_at < now()) return null;
  return { id: r.id, email: r.email, name: r.name, picture: r.picture };
}

async function startSession(env: Env, userId: string, url: URL): Promise<string> {
  const tok = randomId(32);
  const t = now();
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .bind(await sha256(tok), userId, t, t + SESSION_DAYS * 864e5).run();
  await env.DB.prepare('UPDATE users SET last_login = ? WHERE id = ?').bind(t, userId).run();
  // Old sessions are cleaned up lazily, one small batch per login.
  await env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(t).run();
  return setCookie(SESSION_COOKIE, tok, { maxAge: SESSION_DAYS * 86400, secure: isSecure(url) });
}

async function upsertUser(env: Env, email: string, name: string | null, picture: string | null, sub: string | null): Promise<string> {
  email = email.toLowerCase();
  const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first<{ id: string }>();
  if (existing) {
    await env.DB.prepare('UPDATE users SET name = COALESCE(?, name), picture = COALESCE(?, picture), google_sub = COALESCE(google_sub, ?) WHERE id = ?')
      .bind(name, picture, sub, existing.id).run();
    return existing.id;
  }
  const id = randomId(12);
  await env.DB.prepare('INSERT INTO users (id, email, name, picture, google_sub, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(id, email, name, picture, sub, now()).run();
  return id;
}

function redirectUri(env: Env, url: URL): string {
  return `${appOrigin(env, url)}/api/auth/callback/google`;
}

export async function handleAuth(env: Env, req: Request, url: URL): Promise<Response | null> {
  const p = url.pathname;

  if (p === '/api/auth/google' && req.method === 'GET') {
    if (!env.GOOGLE_CLIENT_SECRET) return err(503, 'google_not_configured', 'تسجيل الدخول بجوجل مش متظبط لسه.');
    const state = randomId(24);
    const next = safeNext(url.searchParams.get('next'));
    const q = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      redirect_uri: redirectUri(env, url),
      response_type: 'code',
      scope: 'openid email profile',
      state,
      prompt: 'select_account',
    });
    return redirect(`https://accounts.google.com/o/oauth2/v2/auth?${q}`, 302, {
      'set-cookie': setCookie(STATE_COOKIE, `${state}|${next}`, { maxAge: 600, secure: isSecure(url), path: '/api/auth' }),
    });
  }

  if (p === '/api/auth/callback/google' && req.method === 'GET') {
    const raw = cookie(req, STATE_COOKIE) || '';
    const [state, next] = [raw.slice(0, raw.indexOf('|')), raw.slice(raw.indexOf('|') + 1)];
    const clear = setCookie(STATE_COOKIE, '', { maxAge: 0, secure: isSecure(url), path: '/api/auth' });
    const code = url.searchParams.get('code');
    if (!state || state !== url.searchParams.get('state') || !code) {
      return redirect('/?login=failed', 302, { 'set-cookie': clear });
    }
    const tr = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET || '',
        redirect_uri: redirectUri(env, url),
        grant_type: 'authorization_code',
      }),
    });
    if (!tr.ok) return redirect('/?login=failed', 302, { 'set-cookie': clear });
    const tok = await tr.json<{ id_token?: string }>();
    // The ID token came straight from Google over TLS, so its claims are trusted after these checks.
    const claims = decodeJwt(tok.id_token || '');
    if (!claims || claims.aud !== env.GOOGLE_CLIENT_ID || !['accounts.google.com', 'https://accounts.google.com'].includes(claims.iss)
      || !claims.email || claims.email_verified === false || claims.exp * 1000 < now()) {
      return redirect('/?login=failed', 302, { 'set-cookie': clear });
    }
    const uid = await upsertUser(env, claims.email, claims.name ?? null, claims.picture ?? null, claims.sub ?? null);
    const h = new Headers({ location: safeNext(next) });
    h.append('set-cookie', clear);
    h.append('set-cookie', await startSession(env, uid, url));
    return new Response(null, { status: 302, headers: h });
  }

  if (p === '/api/auth/email' && req.method === 'POST') {
    if (!env.SEND_EMAIL) return err(503, 'email_off', 'الدخول بالإيميل مش شغال لسه، ادخل بجوجل.');
    const b = await readJson<{ email?: string; next?: string }>(req);
    const email = String(b?.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return err(400, 'bad_email', 'الإيميل ده شكله غلط.');
    const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM magic_links WHERE email = ? AND created_at > ?')
      .bind(email, now() - 15 * 60e3).first<{ n: number }>();
    if ((recent?.n ?? 0) >= 3) return err(429, 'too_many', 'استنى شوية وجرّب تاني.');
    const tok = randomId(32);
    await env.DB.prepare('INSERT INTO magic_links (token_hash, email, next, created_at, expires_at) VALUES (?, ?, ?, ?, ?)')
      .bind(await sha256(tok), email, safeNext(b?.next), now(), now() + 20 * 60e3).run();
    const link = `${appOrigin(env, url)}/api/auth/magic?t=${tok}`;
    await sendMagicEmail(env, email, link);
    return json({ ok: true });
  }

  if (p === '/api/auth/magic' && req.method === 'GET') {
    const tok = url.searchParams.get('t') || '';
    const h = await sha256(tok);
    const r = await env.DB.prepare('SELECT email, next, expires_at, used_at FROM magic_links WHERE token_hash = ?').bind(h)
      .first<{ email: string; next: string; expires_at: number; used_at: number | null }>();
    if (!r || r.used_at || r.expires_at < now()) return redirect('/?login=expired');
    await env.DB.prepare('UPDATE magic_links SET used_at = ? WHERE token_hash = ?').bind(now(), h).run();
    const uid = await upsertUser(env, r.email, null, null, null);
    return redirect(safeNext(r.next), 302, { 'set-cookie': await startSession(env, uid, url) });
  }

  if (p === '/api/auth/logout' && req.method === 'POST') {
    const tok = cookie(req, SESSION_COOKIE);
    if (tok) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(tok)).run();
    return json({ ok: true }, 200, { 'set-cookie': setCookie(SESSION_COOKIE, '', { maxAge: 0, secure: isSecure(url) }) });
  }

  if (p === '/api/auth/me' && req.method === 'GET') {
    const u = await currentUser(env, req);
    return json({
      user: u ? { ...u, admin: isAdmin(env, u.email) } : null,
      methods: { google: !!env.GOOGLE_CLIENT_SECRET, email: !!env.SEND_EMAIL },
    });
  }

  return null;
}

interface Claims { aud: string; iss: string; sub?: string; email?: string; email_verified?: boolean; name?: string; picture?: string; exp: number; }

function decodeJwt(t: string): Claims | null {
  const parts = t.split('.');
  if (parts.length !== 3) return null;
  try {
    const s = atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(s, c => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as Claims;
  } catch {
    return null;
  }
}

async function sendMagicEmail(env: Env, to: string, link: string): Promise<void> {
  const { EmailMessage } = await import('cloudflare:email');
  const from = env.EMAIL_FROM || `hello@${env.ROOT_DOMAIN}`;
  const body = [
    `From: BondX <${from}>`,
    `To: <${to}>`,
    `Reply-To: contact@bondxtech.com`,
    `Subject: =?UTF-8?B?${btoa(unescape(encodeURIComponent('رابط الدخول لـ BondX')))}?=`,
    `Message-ID: <${randomId(12)}@${env.ROOT_DOMAIN}>`,
    `Date: ${new Date().toUTCString()}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
    '',
    'اضغط على الرابط ده علشان تدخل حسابك في BondX. الرابط شغال 20 دقيقة ومرة واحدة بس:',
    '',
    link,
    '',
    'لو مش انت اللي طلبته، تجاهل الإيميل ده.',
  ].join('\r\n');
  await env.SEND_EMAIL!.send(new EmailMessage(from, to, body));
}
