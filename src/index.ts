// BondX Folio: one Worker for the app (app.bondxtech.net), the doctor sites and the API.
import { handleContact, renderWww } from './www';
import type { Env, SiteRow } from './env';
import { currentUser, handleAuth } from './auth';
import { handleApi } from './api';
import { qrSvg, safeColor } from './qr';
import { disabledPage, notFoundPage, renderCard, renderInstruction, renderSite } from './render';
import { getSiteBySlug, siteMode, siteUrl } from './sites';
import { serveMedia } from './store';
import { handleWebhook } from './telegram';
import { appOrigin, err, isAdmin, isLocal, redirect } from './util';

function isAppHost(env: Env, url: URL): boolean {
  return url.hostname === env.APP_HOST || isLocal(url) || url.hostname.endsWith('.workers.dev');
}

/** <slug>.bondxtech.net -> slug */
function hostSlug(env: Env, url: URL): string | null {
  const suffix = '.' + env.ROOT_DOMAIN;
  if (!url.hostname.endsWith(suffix)) return null;
  const s = url.hostname.slice(0, -suffix.length);
  return /^[a-z0-9-]{3,32}$/.test(s) ? s : null;
}

async function serveAsset(env: Env, req: Request, path: string): Promise<Response> {
  const u = new URL(req.url);
  u.pathname = path;
  u.search = '';
  return env.ASSETS.fetch(new Request(u.toString(), { headers: req.headers }));
}

function qr(env: Env, url: URL): Response {
  const d = url.searchParams.get('d') || '';
  let ok = false;
  try {
    const t = new URL(d);
    ok = t.protocol === 'https:' && (t.hostname === env.APP_HOST || t.hostname.endsWith('.' + env.ROOT_DOMAIN))
      || (isLocal(url) && t.origin === url.origin);
  } catch { /* not a URL */ }
  if (!ok || d.length > 300) return err(400, 'bad_qr');
  return new Response(qrSvg(d, { fg: safeColor(url.searchParams.get('fg'), '#000000'), bg: safeColor(url.searchParams.get('bg'), '#ffffff') }), {
    headers: { 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=86400', 'x-content-type-options': 'nosniff' },
  });
}

/** Routes inside one doctor site. `rest` is the path after the site root, starting with '/' or empty. */
async function siteRoutes(env: Env, req: Request, url: URL, exec: ExecutionContext, site: SiteRow | null, base: string, rest: string): Promise<Response> {
  if (!site) return notFoundPage();
  if (site.status === 'disabled') return disabledPage();
  if (site.status !== 'live') {
    // Drafts are visible only to their owner (and admins).
    const u = await currentUser(env, req);
    if (!u || (u.id !== site.user_id && !isAdmin(env, u.email))) return notFoundPage();
  }
  const canonical = siteUrl(env, site.slug, appOrigin(env, url));
  if (rest === '' || rest === '/') return renderSite(env, req, site, { base, mode: 'live', url: canonical }, exec);
  const pg = /^\/p\/([a-z0-9-]{1,30})\/?$/.exec(rest);
  if (pg) {
    const cfg = JSON.parse(site.config);
    const page = (cfg.pages || []).find((x: any) => x.slug === pg[1] && x.on !== false);
    if (!page) return notFoundPage(cfg);
    return renderSite(env, req, site, { base, mode: 'live', url: `${canonical}/p/${page.slug}`, page: page.slug }, exec);
  }
  const q = /^\/q\/([a-z0-9-]{1,40})(\/card)?\/?$/.exec(rest);
  if (q) return q[2] ? renderCard(env, site, q[1], { url: canonical }) : renderInstruction(env, site, q[1], { base, url: canonical });
  return notFoundPage(JSON.parse(site.config));
}

const WWW_ASSET = /^\/(css\/(?:www|bx|brand)\.css|js\/www\.js|img\/ph\/[a-z-]+\.svg|brand\/[a-z0-9-]+\.(?:png|svg)|bo\/[a-z0-9-]+\.(?:webp|png|jpg|mp4|webm)|favicon\.ico|favicon-32\.png|apple-touch-icon\.png|site\.webmanifest|robots\.txt)$/;

/** Static video with byte-range support: Safari on iPhone will not play a video unless the server answers Range with 206. */
async function rangedAsset(env: Env, req: Request): Promise<Response> {
  const r = await env.ASSETS.fetch(new Request(req.url, { method: 'GET' }));
  if (!r.ok) return r;
  const buf = await r.arrayBuffer();
  const size = buf.byteLength;
  const h = new Headers(r.headers);
  h.set('accept-ranges', 'bytes');
  h.set('cache-control', 'public, max-age=86400');
  h.delete('content-length');
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || '');
  if (!m || (!m[1] && !m[2])) return new Response(req.method === 'HEAD' ? null : buf, { status: 200, headers: h });
  let start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  let end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (start >= size || start > end) { h.set('content-range', `bytes */${size}`); return new Response(null, { status: 416, headers: h }); }
  h.set('content-range', `bytes ${start}-${end}/${size}`);
  return new Response(req.method === 'HEAD' ? null : buf.slice(start, end + 1), { status: 206, headers: h });
}

async function wwwRoutes(env: Env, req: Request, url: URL, app: string, prefix = ''): Promise<Response> {
  const p = url.pathname;
  if (p === '/' || p === '/en' || p === '/en/') return renderWww(env, url, p === '/' ? 'ar' : 'en', app, prefix);
  if (p === '/api/contact') return handleContact(env, req, url);
  if (WWW_ASSET.test(p)) return prefix ? redirect(p) : p.endsWith('.mp4') ? rangedAsset(env, req) : env.ASSETS.fetch(req);
  // Static design preview (not linked anywhere, noindex).
  if (p === '/testing') return redirect(`${prefix}/testing/`, 301);
  if (p.startsWith('/testing/') && (req.method === 'GET' || req.method === 'HEAD')) {
    const ap = p.endsWith('/') ? p + 'index.html' : p;
    if (!/^\/testing\/[a-z0-9/_.-]+$/.test(ap) || ap.includes('..')) return new Response('Not found', { status: 404 });
    const r = await env.ASSETS.fetch(new Request(new URL(ap, url.origin), req));
    const h = new Headers(r.headers);
    h.set('x-robots-tag', 'noindex, nofollow');
    h.set('cache-control', 'no-cache');
    return new Response(r.body, { status: r.status, headers: h });
  }
  // Anything else belongs to the app (old links, /edit, /dashboard ...).
  return redirect(`${app}${p}${url.search}`, 302);
}

async function route(req: Request, env: Env, exec: ExecutionContext): Promise<Response> {
  const url = new URL(req.url);
  const p = url.pathname;

  // Shared by every host
  if (p.startsWith('/m/') && (req.method === 'GET' || req.method === 'HEAD')) return serveMedia(env, p.slice(3), req);

  // bondxtech.net is the company site; www goes there. The app itself stays on APP_HOST, one origin, so
  // sign-in and the video waiting in the browser keep working.
  if (url.hostname === 'www.' + env.ROOT_DOMAIN) return redirect(`https://${env.ROOT_DOMAIN}${p}${url.search}`, 301);
  if (url.hostname === env.ROOT_DOMAIN) return wwwRoutes(env, req, url, `https://${env.APP_HOST}`);
  // While developing, the company site is at /www on localhost.
  if (isLocal(url) && (p === '/www' || p.startsWith('/www/'))) {
    const u2 = new URL(url); u2.pathname = p.slice(4) || '/';
    return wwwRoutes(env, req, u2, url.origin, '/www');
  }
  if (p === '/api/lead') return handleApi(env, req, url, exec);

  const slug = !isAppHost(env, url) ? hostSlug(env, url) : null;
  if (slug) {
    // A doctor site on its own subdomain. Static files (/js, /css, /t ...) come from the assets.
    if (p === '/' || p.startsWith('/q/') || p.startsWith('/p/')) return siteRoutes(env, req, url, exec, await getSiteBySlug(env, slug), '', p);
    if (p.startsWith('/api/') || p.startsWith('/s/') || p === '/edit' || p.startsWith('/admin') || p.startsWith('/dashboard')) {
      return redirect(`https://${env.APP_HOST}${p}${url.search}`);
    }
    return env.ASSETS.fetch(req);
  }
  if (!isAppHost(env, url)) return env.ASSETS.fetch(req);

  // ---------- app host ----------
  if (p.startsWith('/api/auth/')) {
    const r = await handleAuth(env, req, url);
    if (r) return r;
  }
  if (p.startsWith('/api/')) return handleApi(env, req, url, exec);
  if (p === '/tg/webhook' && req.method === 'POST') return handleWebhook(env, req);
  if (p === '/qr.svg') return qr(env, url);

  const s = /^\/s\/([a-z0-9-]{3,32})(\/.*)?$/.exec(p);
  if (s) {
    if (siteMode(env) === 'host' && !isLocal(url) && url.hostname === env.APP_HOST) {
      return redirect(`https://${s[1]}.${env.ROOT_DOMAIN}${s[2] || '/'}`, 301);
    }
    return siteRoutes(env, req, url, exec, await getSiteBySlug(env, s[1]), `/s/${s[1]}`, s[2] || '');
  }

  if (p === '/edit' || /^\/edit\/[a-z0-9-]{3,32}$/.test(p)) {
    const editSlug = p.split('/')[2];
    if (editSlug) {
      const u = await currentUser(env, req);
      if (!u) return redirect(`/api/auth/google?next=${encodeURIComponent(p)}`);
      const site = await getSiteBySlug(env, editSlug);
      if (!site || (site.user_id !== u.id && !isAdmin(env, u.email))) return notFoundPage();
    }
    return renderSite(env, req, null, { base: '', mode: 'edit', url: '' });
  }

  if (p === '/dashboard') {
    const u = await currentUser(env, req);
    if (!u) return redirect('/?login=1&next=/dashboard');
    return serveAsset(env, req, '/dashboard.html');
  }
  if (p === '/admin') {
    const u = await currentUser(env, req);
    if (!u) return redirect('/api/auth/google?next=/admin');
    if (!isAdmin(env, u.email)) return new Response('Forbidden', { status: 403 });
    return serveAsset(env, req, '/admin.html');
  }
  if (p === '/') return serveAsset(env, req, '/index.html');
  if (p === '/index.html' || p === '/dashboard.html' || p === '/admin.html' || /^\/t\/.*\.html$/.test(p)) return notFoundPage();

  const r = await env.ASSETS.fetch(req);
  return r.status === 404 ? notFoundPage() : r;
}

export default {
  async fetch(req: Request, env: Env, exec: ExecutionContext): Promise<Response> {
    try {
      return await route(req, env, exec);
    } catch (e) {
      console.error('unhandled', (e as Error)?.stack || e);
      return err(500, 'server_error', 'حصلت مشكلة عندنا، جرّب تاني.');
    }
  },
} satisfies ExportedHandler<Env>;
