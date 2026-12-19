// JSON API for the editor, the dashboard, the public sites and the admin panel.
import type { Env, SiteRow, User } from './env';
import { currentUser, sitesPerUser } from './auth';
import { DEFAULT_LIMITS, IMAGE_SLACK, INSTRUCTIONS, MAX_PROMO_BYTES, MAX_SEGMENT_BYTES, PALETTES, demoConfig, type Limits } from './defaults';
import {
  LIMIT_MESSAGES, LimitError, configMediaKeys, effectiveLimits, getSiteBySlug, globalLimits, sanitizeConfig, siteMode, siteUrl, siteUsage,
} from './sites';
import { store } from './store';
import { botUsername, notifyLead } from './telegram';
import { handleTgAdmin } from './tgadmin';
import { appOrigin, err, getSetting, isAdmin, json, now, putSetting, randomId, readJson, sha256, slugProblem } from './util';

const LEAD_STATUSES = ['new', 'called', 'booked', 'cancelled'];
const IMAGE_TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/svg+xml': 'svg' };

type Ctx = { env: Env; req: Request; url: URL; exec: ExecutionContext };

function limitErr(e: unknown): Response {
  if (e instanceof LimitError) return err(413, 'limit_' + e.what, (LIMIT_MESSAGES[e.what] || 'وصلت للحد الأقصى.') + ' عايز مساحة أكتر؟ كلم BondX');
  throw e;
}

async function requireUser(c: Ctx): Promise<User | Response> {
  const u = await currentUser(c.env, c.req);
  return u ?? err(401, 'login_required', 'لازم تسجّل دخول الأول.');
}

/** The signed-in owner's site (or any site for an admin). */
async function ownSite(c: Ctx, u: User, slug: string): Promise<SiteRow | Response> {
  const s = await getSiteBySlug(c.env, slug);
  if (!s || (s.user_id !== u.id && !isAdmin(c.env, u.email))) return err(404, 'not_found', 'الموقع مش موجود.');
  return s;
}

async function siteSummary(c: Ctx, s: SiteRow) {
  const limits = await effectiveLimits(c.env, s);
  const usage = await siteUsage(c.env, s.id);
  let notify: any = {};
  try { notify = JSON.parse(s.notify); } catch { /* defaults */ }
  const leads = await c.env.DB.prepare("SELECT COUNT(*) AS n, SUM(status = 'new') AS fresh FROM leads WHERE site_id = ?").bind(s.id).first<{ n: number; fresh: number }>();
  const visits = await c.env.DB.prepare('SELECT COALESCE(SUM(n),0) AS n FROM visits WHERE site_id = ?').bind(s.id).first<{ n: number }>();
  return {
    slug: s.slug,
    status: s.status,
    url: siteUrl(c.env, s.slug, appOrigin(c.env, c.url)),
    config: JSON.parse(s.config),
    limits,
    usage: { bytes: usage.bytes, videos: usage.videos },
    notify,
    telegram: { linked: !!s.tg_chat_id, available: !!c.env.TG_BOT_TOKEN },
    email: { available: !!c.env.SEND_EMAIL },
    leads: { total: leads?.n ?? 0, fresh: leads?.fresh ?? 0 },
    visits: visits?.n ?? 0,
    published_at: s.published_at,
    updated_at: s.updated_at,
  };
}

/** Delete media the site no longer uses. Recent uploads are kept in case another tab is mid-publish. */
async function collectGarbage(env: Env, siteId: string, cfg: any, keepAfter: number): Promise<void> {
  const used = configMediaKeys(cfg);
  const rows = await env.DB.prepare('SELECT key FROM media WHERE site_id = ? AND created_at < ?').bind(siteId, keepAfter).all<{ key: string }>();
  const dead = rows.results.map(r => r.key).filter(k => !used.has(k));
  if (!dead.length) return;
  await store(env).delete(dead);
  for (let i = 0; i < dead.length; i += 50) {
    const part = dead.slice(i, i + 50);
    await env.DB.prepare(`DELETE FROM media WHERE key IN (${part.map(() => '?').join(',')})`).bind(...part).run();
  }
}

async function deleteSiteEverything(env: Env, s: SiteRow): Promise<void> {
  const rows = await env.DB.prepare('SELECT key FROM media WHERE site_id = ?').bind(s.id).all<{ key: string }>();
  await store(env).delete(rows.results.map(r => r.key));
  await env.DB.batch([
    env.DB.prepare('DELETE FROM media WHERE site_id = ?').bind(s.id),
    env.DB.prepare('DELETE FROM leads WHERE site_id = ?').bind(s.id),
    env.DB.prepare('DELETE FROM visits WHERE site_id = ?').bind(s.id),
    env.DB.prepare('DELETE FROM sites WHERE id = ?').bind(s.id),
  ]);
}

async function publicInfo(c: Ctx) {
  const templates = await c.env.DB.prepare('SELECT id, name, video, thumb FROM templates WHERE active = 1 ORDER BY sort').all<any>();
  return {
    palettes: PALETTES,
    instructions: INSTRUCTIONS,
    demo: { ar: demoConfig('ar'), en: demoConfig('en') },
    limits: await globalLimits(c.env),
    templates: templates.results.map(t => ({ ...t, video: t.video ? JSON.parse(t.video) : null })),
    promo: await getSetting<string | null>(c.env, 'promo_video', null),
    siteMode: siteMode(c.env),
    rootDomain: c.env.ROOT_DOMAIN,
    appHost: c.env.APP_HOST,
  };
}

// ---------------- media upload ----------------

async function uploadMedia(c: Ctx, owner: { siteId: string | null; userId: string; prefix: string; limits: Limits | null }): Promise<Response> {
  const kind = c.url.searchParams.get('kind') || 'image';
  const type = (c.req.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  const len = Number(c.req.headers.get('content-length') || 0);
  const limits = owner.limits;
  let key: string;
  let grp: string | null = null;
  let max: number;

  if (kind === 'image') {
    if (!IMAGE_TYPES[type]) return err(415, 'bad_type', 'الصورة لازم تكون JPG أو PNG أو WebP أو SVG.');
    max = (limits?.imageKB ?? DEFAULT_LIMITS.imageKB) * 1024 * IMAGE_SLACK;
    key = `${owner.prefix}/i/${randomId(12)}.${IMAGE_TYPES[type]}`;
  } else if (kind === 'video') {
    grp = c.url.searchParams.get('grp') || '';
    const n = c.url.searchParams.get('n') || '';
    if (!/^[A-Za-z0-9_-]{8,32}$/.test(grp) || !/^\d{1,3}$/.test(n)) return err(400, 'bad_segment');
    max = MAX_SEGMENT_BYTES;
    key = `${owner.prefix}/v/${grp}/${n}.seg`;
  } else if (kind === 'promo' && !owner.siteId) {
    if (!/^video\/(mp4|webm)$/.test(type)) return err(415, 'bad_type', 'MP4 أو WebM بس.');
    max = MAX_PROMO_BYTES;
    key = `${owner.prefix}/p/${randomId(12)}.${type.endsWith('webm') ? 'webm' : 'mp4'}`;
  } else {
    return err(400, 'bad_kind');
  }
  if (len > max) return limitErr(new LimitError(kind === 'image' ? 'image' : 'storage'));
  const data = await c.req.arrayBuffer();
  if (data.byteLength > max || data.byteLength === 0) return limitErr(new LimitError(kind === 'image' ? 'image' : 'storage'));

  if (owner.siteId && limits) {
    const site = { id: owner.siteId };
    if (kind === 'video') {
      // Drop abandoned uploads first, then count videos other than this one that are still in use.
      const s = await c.env.DB.prepare('SELECT config FROM sites WHERE id = ?').bind(site.id).first<{ config: string }>();
      const used = configMediaKeys(JSON.parse(s?.config || '{}'));
      const others = await c.env.DB.prepare("SELECT DISTINCT grp FROM media WHERE site_id = ? AND kind = 'video' AND grp != ?").bind(site.id, grp).all<{ grp: string }>();
      for (const o of others.results) {
        const keys = await c.env.DB.prepare('SELECT key FROM media WHERE site_id = ? AND grp = ?').bind(site.id, o.grp).all<{ key: string }>();
        const inUse = keys.results.some(k => used.has(k.key));
        if (!inUse && Number(c.url.searchParams.get('n')) === 0) {
          await store(c.env).delete(keys.results.map(k => k.key));
          await c.env.DB.prepare('DELETE FROM media WHERE site_id = ? AND grp = ?').bind(site.id, o.grp).run();
        }
      }
      const liveVideos = await c.env.DB.prepare("SELECT COUNT(DISTINCT grp) AS n FROM media WHERE site_id = ? AND kind = 'video' AND grp != ?").bind(site.id, grp).first<{ n: number }>();
      // One video in use plus the one replacing it is allowed while publishing.
      if ((liveVideos?.n ?? 0) > limits.videos) return limitErr(new LimitError('videos'));
    }
    // Storage counts the new video instead of the one it replaces.
    const u = await siteUsage(c.env, site.id);
    const thisGrp = grp
      ? (await c.env.DB.prepare('SELECT COALESCE(SUM(size),0) AS n FROM media WHERE site_id = ? AND grp = ?').bind(site.id, grp).first<{ n: number }>())?.n ?? 0
      : 0;
    const projected = kind === 'video' ? u.bytes - u.videoBytes + thisGrp + data.byteLength : u.bytes + data.byteLength;
    if (projected > limits.storageMB * 1024 * 1024) return limitErr(new LimitError('storage'));
  }

  await store(c.env).put(key, data, kind === 'video' ? 'application/octet-stream' : type);
  await c.env.DB.prepare('INSERT OR REPLACE INTO media (key, site_id, user_id, kind, grp, type, size, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(key, owner.siteId, owner.userId, kind, grp, type, data.byteLength, now()).run();
  return json({ url: `/m/${key}`, size: data.byteLength });
}

// ---------------- leads ----------------

async function createLead(c: Ctx): Promise<Response> {
  const b = await readJson<any>(c.req, 16 * 1024);
  if (!b) return err(400, 'bad_request');
  // Honeypot: real people never fill the hidden "website" field. Pretend it worked.
  if (b.website) return json({ ok: true });
  const name = String(b.name || '').trim().slice(0, 80);
  const phone = String(b.phone || '').replace(/[\s\-()]/g, '');
  const email = String(b.email || '').trim().slice(0, 120);
  if (name.length < 2) return err(400, 'bad_name', 'اكتب اسمك لو سمحت.');
  if (!/^\+?\d{8,15}$/.test(phone)) return err(400, 'bad_phone', 'اكتب رقم الموبايل أرقام بس.');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err(400, 'bad_email', 'الإيميل ده شكله ناقص.');

  const site = await getSiteBySlug(c.env, String(b.slug || ''));
  if (!site || site.status !== 'live') return err(404, 'not_found');

  const ip = c.req.headers.get('cf-connecting-ip') || 'local';
  const ipHash = await sha256(ip + '|' + new Date().toISOString().slice(0, 10));
  const recent = await c.env.DB.prepare('SELECT COUNT(*) AS n FROM leads WHERE ip_hash = ? AND created_at > ?')
    .bind(ipHash, now() - 10 * 60e3).first<{ n: number }>();
  if ((recent?.n ?? 0) >= 5) return err(429, 'too_many', 'بعتّ طلبات كتير، جرّب كمان شوية.');

  const lead = {
    id: randomId(10), name, phone, email,
    interest: String(b.interest || '').slice(0, 80),
    via: String(b.via || '').slice(0, 40),
    note: String(b.note || '').slice(0, 1000),
    status: 'new',
  };
  await c.env.DB.prepare('INSERT INTO leads (id, site_id, name, phone, email, interest, via, note, status, ip_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .bind(lead.id, site.id, name, phone, email || null, lead.interest, lead.via, lead.note, 'new', ipHash, now(), now()).run();
  c.exec.waitUntil(notifyLead(c.env, site, lead).catch(() => undefined));
  c.exec.waitUntil(emailLead(c.env, site, lead).catch(() => undefined));
  return json({ ok: true });
}

/** Email fallback. Off unless a send_email binding named SEND_EMAIL exists. */
async function emailLead(env: Env, site: SiteRow, l: { name: string; phone: string; interest: string; note: string }): Promise<void> {
  if (!env.SEND_EMAIL) return;
  let notify: any = {};
  try { notify = JSON.parse(site.notify); } catch { /* defaults */ }
  if (!notify.email || notify.events?.lead === false) return;
  const owner = await env.DB.prepare('SELECT email FROM users WHERE id = ?').bind(site.user_id).first<{ email: string }>();
  if (!owner) return;
  const { EmailMessage } = await import('cloudflare:email');
  const from = env.EMAIL_FROM || `hello@${env.ROOT_DOMAIN}`;
  const raw = [
    `From: BondX <${from}>`, `To: <${owner.email}>`, 'Reply-To: contact@bondxtech.com',
    `Subject: =?UTF-8?B?${btoa(unescape(encodeURIComponent('حجز جديد: ' + l.name)))}?=`,
    `Message-ID: <${randomId(12)}@${env.ROOT_DOMAIN}>`, `Date: ${new Date().toUTCString()}`,
    'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: 8bit', '',
    `الاسم: ${l.name}`, `الموبايل: ${l.phone}`, `العلاج: ${l.interest}`, `ملاحظة: ${l.note}`, '',
    `https://${env.APP_HOST}/dashboard`,
  ].join('\r\n');
  await env.SEND_EMAIL.send(new EmailMessage(from, owner.email, raw));
}

// ---------------- router ----------------

export async function handleApi(env: Env, req: Request, url: URL, exec: ExecutionContext): Promise<Response> {
  const c: Ctx = { env, req, url, exec };
  const p = url.pathname;
  const m = req.method;

  // Cookie-authenticated writes must come from our own pages.
  if (m !== 'GET' && m !== 'HEAD') {
    const origin = req.headers.get('origin');
    if (!origin || origin !== url.origin) return err(403, 'bad_origin');
  }

  if (p === '/api/public' && m === 'GET') return json(await publicInfo(c));
  if (p === '/api/lead' && m === 'POST') return createLead(c);

  if (p === '/api/slug-check' && m === 'GET') {
    const slug = (url.searchParams.get('slug') || '').toLowerCase();
    const problem = slugProblem(slug);
    if (problem) return json({ ok: false, message: problem });
    const taken = await getSiteBySlug(env, slug);
    return json(taken ? { ok: false, message: 'الاسم ده مستخدم، جرّب اسم تاني.' } : { ok: true });
  }

  // ---------- everything below needs a signed-in user ----------
  const u = await requireUser(c);
  if (u instanceof Response) return u;

  if (p.startsWith('/api/admin/')) {
    if (!isAdmin(env, u.email)) return err(403, 'forbidden');
    return handleAdmin(c, u);
  }

  // ---------- the signed-in user's own profile ----------
  if (p === '/api/me' && m === 'GET') {
    return json({ user: { id: u.id, email: u.email, name: u.name, picture: u.picture, phone: u.phone ?? '', clinic: u.clinic ?? '' } });
  }
  if (p === '/api/me' && m === 'PUT') {
    const b = await readJson<any>(req, 8 * 1024);
    const name = String(b?.name ?? '').trim().slice(0, 80);
    const phone = String(b?.phone ?? '').replace(/[^\d+ ]/g, '').trim().slice(0, 20);
    const clinic = String(b?.clinic ?? '').trim().slice(0, 100);
    if (name.length < 2) return err(400, 'bad_name', 'اكتب اسمك (حرفين على الأقل).');
    if (phone && !/^\+?\d[\d ]{7,18}$/.test(phone)) return err(400, 'bad_phone', 'رقم الموبايل مش مظبوط.');
    await env.DB.prepare('UPDATE users SET name = ?, phone = ?, clinic = ? WHERE id = ?').bind(name, phone || null, clinic || null, u.id).run();
    return json({ ok: true });
  }
  if (p === '/api/me/avatar' && (m === 'POST' || m === 'DELETE')) {
    const old = u.picture && u.picture.startsWith('/m/u/') ? u.picture.slice(3) : null;
    let pic: string | null = null;
    if (m === 'POST') {
      const type = (req.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      const ext = ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as Record<string, string>)[type];
      if (!ext) return err(415, 'bad_type', 'الصورة لازم تكون JPG أو PNG أو WebP.');
      const data = await req.arrayBuffer();
      if (!data.byteLength || data.byteLength > 400 * 1024) return err(413, 'too_big', 'الصورة كبيرة، جرّب صورة أصغر.');
      const key = `u/${u.id}/${randomId(10)}.${ext}`;
      await store(env).put(key, data, type);
      await env.DB.prepare('INSERT INTO media (key, site_id, user_id, kind, type, size, created_at) VALUES (?, NULL, ?, ?, ?, ?, ?)').bind(key, u.id, 'avatar', type, data.byteLength, now()).run();
      pic = '/m/' + key;
    }
    await env.DB.prepare('UPDATE users SET picture = ? WHERE id = ?').bind(pic, u.id).run();
    if (old) {
      await store(env).delete([old]).catch(() => undefined);
      await env.DB.prepare('DELETE FROM media WHERE key = ?').bind(old).run();
    }
    return json({ picture: pic });
  }

  if (p === '/api/sites' && m === 'GET') {
    const rows = await env.DB.prepare('SELECT * FROM sites WHERE user_id = ? ORDER BY created_at DESC').bind(u.id).all<SiteRow>();
    return json({ sites: await Promise.all(rows.results.map(s => siteSummary(c, s))) });
  }

  if (p === '/api/sites' && m === 'POST') {
    const b = await readJson<any>(req);
    const slug = String(b?.slug || '').toLowerCase();
    const problem = slugProblem(slug);
    if (problem) return err(400, 'bad_slug', problem);
    const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM sites WHERE user_id = ?').bind(u.id).first<{ n: number }>();
    const max = await sitesPerUser(env);
    if ((count?.n ?? 0) >= max && !isAdmin(env, u.email)) {
      return err(403, 'too_many_sites', max === 1
        ? 'حسابك فيه موقع واحد، وده الحد المتاح دلوقتي. لو محتاج موقع تاني كلمنا ونظبطهولك.'
        : `حسابك وصل للحد المتاح (${max} مواقع). لو محتاج أكتر كلمنا ونظبطهولك.`);
    }
    let cfg;
    try { cfg = sanitizeConfig(b?.config, await globalLimits(env)); } catch (e) { return limitErr(e); }
    // Media is uploaded after the site exists, so the new site starts without the draft's local files.
    cfg.video = null;
    const id = randomId(12);
    try {
      await env.DB.prepare('INSERT INTO sites (id, slug, user_id, template, config, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(id, slug, u.id, cfg.template, JSON.stringify(cfg), 'draft', now(), now()).run();
    } catch {
      return err(409, 'slug_taken', 'الاسم ده مستخدم، جرّب اسم تاني.');
    }
    const s = await getSiteBySlug(env, slug);
    return json(await siteSummary(c, s!), 201);
  }

  const sm = /^\/api\/sites\/([a-z0-9-]{3,32})(?:\/([a-z]+))?$/.exec(p);
  if (sm) {
    const s = await ownSite(c, u, sm[1]);
    if (s instanceof Response) return s;
    const sub = sm[2] || '';

    if (!sub && m === 'GET') return json(await siteSummary(c, s));

    if (!sub && m === 'PUT') {
      const started = now();
      const b = await readJson<any>(req);
      if (!b) return err(400, 'bad_request');
      const limits = await effectiveLimits(env, s);
      let cfg;
      try { cfg = sanitizeConfig(b.config, limits); } catch (e) { return limitErr(e); }
      if (!cfg.clinic.name || !cfg.clinic.phone) return err(400, 'missing', 'اسم العيادة والتليفون لازم يتكتبوا.');
      // Every referenced media key must belong to this site.
      const keys = [...configMediaKeys(cfg)];
      for (let i = 0; i < keys.length; i += 50) {
        const part = keys.slice(i, i + 50);
        const r = await env.DB.prepare(`SELECT COUNT(*) AS n FROM media WHERE site_id = ? AND key IN (${part.map(() => '?').join(',')})`).bind(s.id, ...part).first<{ n: number }>();
        if ((r?.n ?? 0) !== part.length) return err(400, 'bad_media', 'في ملف مش متسجل للموقع ده. جرّب ترفعه تاني.');
      }
      const status = s.status === 'disabled' ? 'disabled' : b.publish ? 'live' : s.status;
      await env.DB.prepare('UPDATE sites SET config = ?, status = ?, updated_at = ?, published_at = CASE WHEN ? = 1 THEN ? ELSE published_at END WHERE id = ?')
        .bind(JSON.stringify(cfg), status, now(), b.publish ? 1 : 0, now(), s.id).run();
      exec.waitUntil(collectGarbage(env, s.id, cfg, started - 10 * 60e3).catch(() => undefined));
      return json(await siteSummary(c, (await getSiteBySlug(env, s.slug))!));
    }

    if (sub === 'media' && m === 'POST') {
      if (s.status === 'disabled') return err(403, 'disabled', 'الموقع ده متوقف.');
      return uploadMedia(c, { siteId: s.id, userId: u.id, prefix: `s/${s.id}`, limits: await effectiveLimits(env, s) });
    }

    if (sub === 'leads' && m === 'GET') {
      const rows = await env.DB.prepare('SELECT id, name, phone, email, interest, via, note, status, created_at FROM leads WHERE site_id = ? ORDER BY created_at DESC LIMIT 500').bind(s.id).all();
      return json({ leads: rows.results });
    }

    if (sub === 'notify' && m === 'PUT') {
      const b = await readJson<any>(req);
      const n = { telegram: b?.telegram !== false, email: !!b?.email, events: { lead: b?.events?.lead !== false } };
      await env.DB.prepare('UPDATE sites SET notify = ?, updated_at = ? WHERE id = ?').bind(JSON.stringify(n), now(), s.id).run();
      return json({ notify: n });
    }

    if (sub === 'telegram' && m === 'POST') {
      const bot = await botUsername(env);
      if (!bot) return err(503, 'tg_off', 'تليجرام لسه مش متظبط عندنا. جرّب كمان شوية.');
      const token = randomId(18);
      await env.DB.prepare('UPDATE sites SET tg_link_token = ?, updated_at = ? WHERE id = ?').bind(token, now(), s.id).run();
      return json({ link: `https://t.me/${bot}?start=${token}` });
    }

    if (sub === 'telegram' && m === 'DELETE') {
      await env.DB.prepare('UPDATE sites SET tg_chat_id = NULL, tg_link_token = NULL, updated_at = ? WHERE id = ?').bind(now(), s.id).run();
      return json({ ok: true });
    }

    if (sub === 'telegramstatus' && m === 'GET') {
      return json({ linked: !!s.tg_chat_id });
    }

    if (!sub && m === 'DELETE') {
      await deleteSiteEverything(env, s);
      return json({ ok: true });
    }
  }

  const lm = /^\/api\/leads\/([A-Za-z0-9_-]{6,32})$/.exec(p);
  if (lm && m === 'PATCH') {
    const b = await readJson<any>(req);
    if (!LEAD_STATUSES.includes(b?.status)) return err(400, 'bad_status');
    const r = await env.DB.prepare('UPDATE leads SET status = ?, updated_at = ? WHERE id = ? AND site_id IN (SELECT id FROM sites WHERE user_id = ?)')
      .bind(b.status, now(), lm[1], u.id).run();
    if (!r.meta.changes) return err(404, 'not_found');
    return json({ ok: true });
  }

  if (p === '/api/bondx-lead' && m === 'POST') {
    const b = await readJson<any>(req, 8 * 1024);
    const kind = b?.kind === 'services' ? 'services' : 'space';
    const s = b?.slug ? await getSiteBySlug(env, String(b.slug)) : null;
    const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM bondx_leads WHERE user_id = ? AND kind = ? AND created_at > ?')
      .bind(u.id, kind, now() - 864e5).first<{ n: number }>();
    if ((recent?.n ?? 0) === 0) {
      let phone = String(b?.phone || '').slice(0, 30);
      if (!phone && s) { try { phone = JSON.parse(s.config)?.clinic?.phone || ''; } catch { /* ignore */ } }
      await env.DB.prepare('INSERT INTO bondx_leads (id, kind, site_id, user_id, email, phone, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(randomId(10), kind, s && s.user_id === u.id ? s.id : null, u.id, u.email, phone, String(b?.note || '').slice(0, 500), now()).run();
    }
    return json({ ok: true, message: 'وصلنا طلبك، فريق BondX هيكلمك قريب.' });
  }

  return err(404, 'not_found');
}

// ---------------- admin ----------------

async function handleAdmin(c: Ctx, u: User): Promise<Response> {
  const { env, req, url } = c;
  const p = url.pathname.slice('/api/admin'.length);
  const m = req.method;

  if (p === '/stats' && m === 'GET') {
    const q = (sql: string) => env.DB.prepare(sql).first<{ n: number }>().then(r => r?.n ?? 0);
    const since = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
    return json({
      sites: await q('SELECT COUNT(*) AS n FROM sites'),
      live: await q("SELECT COUNT(*) AS n FROM sites WHERE status = 'live'"),
      users: await q('SELECT COUNT(*) AS n FROM users'),
      leads: await q('SELECT COUNT(*) AS n FROM leads'),
      leads30: await q(`SELECT COUNT(*) AS n FROM leads WHERE created_at > ${Date.now() - 30 * 864e5}`),
      visits: await q('SELECT COALESCE(SUM(n),0) AS n FROM visits'),
      visits30: await env.DB.prepare('SELECT COALESCE(SUM(n),0) AS n FROM visits WHERE day >= ?').bind(since).first<{ n: number }>().then(r => r?.n ?? 0),
      bondxLeads: await q("SELECT COUNT(*) AS n FROM bondx_leads WHERE status = 'new'"),
      storageBytes: await q('SELECT COALESCE(SUM(size),0) AS n FROM media'),
      store: env.MEDIA ? 'r2' : 'kv',
      siteMode: siteMode(env),
      telegram: !!env.TG_BOT_TOKEN,
      email: !!env.SEND_EMAIL,
    });
  }

  if (p === '/sites' && m === 'GET') {
    const rows = await env.DB.prepare(`
      SELECT s.id, s.slug, s.status, s.limits, s.created_at, s.updated_at, s.published_at, s.tg_chat_id IS NOT NULL AS tg,
        json_extract(s.config, '$.clinic.name') AS name, json_extract(s.config, '$.clinic.phone') AS phone, u.email,
        (SELECT COUNT(*) FROM leads l WHERE l.site_id = s.id) AS leads,
        (SELECT COALESCE(SUM(n),0) FROM visits v WHERE v.site_id = s.id) AS visits,
        (SELECT COALESCE(SUM(size),0) FROM media md WHERE md.site_id = s.id) AS bytes
      FROM sites s JOIN users u ON u.id = s.user_id ORDER BY s.created_at DESC LIMIT 1000`).all<any>();
    const origin = appOrigin(env, url);
    const g = await globalLimits(env);
    return json({ sites: rows.results.map(r => {
      const limits = r.limits ? JSON.parse(r.limits) : null;
      return { ...r, limits, storageMB: typeof limits?.storageMB === 'number' ? limits.storageMB : g.storageMB, url: siteUrl(env, r.slug, origin) };
    }) });
  }

  const sm = /^\/sites\/([a-z0-9-]{3,32})$/.exec(p);
  if (sm) {
    const s = await getSiteBySlug(env, sm[1]);
    if (!s) return err(404, 'not_found');
    if (m === 'PATCH') {
      const b = await readJson<any>(req);
      if (b?.status && ['live', 'disabled', 'draft'].includes(b.status)) {
        await env.DB.prepare('UPDATE sites SET status = ?, updated_at = ? WHERE id = ?').bind(b.status, now(), s.id).run();
      }
      if (b && 'limits' in b) {
        let lim: Record<string, number> | null = null;
        if (b.limits && typeof b.limits === 'object') {
          lim = {};
          for (const k of Object.keys(DEFAULT_LIMITS)) {
            const v = b.limits[k];
            if (v !== '' && v != null && Number.isFinite(Number(v)) && Number(v) >= 0) lim[k] = Number(v);
          }
          if (!Object.keys(lim).length) lim = null;
        }
        await env.DB.prepare('UPDATE sites SET limits = ?, updated_at = ? WHERE id = ?').bind(lim ? JSON.stringify(lim) : null, now(), s.id).run();
      }
      return json({ ok: true });
    }
    if (m === 'DELETE') {
      await deleteSiteEverything(env, s);
      return json({ ok: true });
    }
  }

  if (p === '/settings' && m === 'GET') {
    return json({
      limits: await globalLimits(env), defaults: DEFAULT_LIMITS, promo: await getSetting<string | null>(env, 'promo_video', null),
      sitesPerUser: await sitesPerUser(env), contact: await getSetting(env, 'contact', { whatsapp: '', email: '', telegram: '' }),
    });
  }
  if (p === '/settings' && m === 'PUT') {
    const b = await readJson<any>(req);
    if (b?.limits && typeof b.limits === 'object') {
      const lim: Record<string, number> = {};
      for (const k of Object.keys(DEFAULT_LIMITS)) {
        const v = Number(b.limits[k]);
        if (Number.isFinite(v) && v >= 0) lim[k] = v;
      }
      await putSetting(env, 'limits', lim);
    }
    if (b && 'sitesPerUser' in b) {
      const n = Number(b.sitesPerUser);
      if (Number.isInteger(n) && n >= 1 && n <= 50) await putSetting(env, 'sites_per_user', n);
    }
    if (b?.contact && typeof b.contact === 'object') {
      // Shown on bondxtech.net. Plain values only; the page builds the links.
      const wa = String(b.contact.whatsapp || '').replace(/[^\d]/g, '').slice(0, 15);
      const email = String(b.contact.email || '').trim().slice(0, 120);
      const telegram = String(b.contact.telegram || '').trim().replace(/^@|^https:\/\/t\.me\//, '').slice(0, 40);
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err(400, 'bad_email', 'الإيميل مش مظبوط.');
      if (telegram && !/^[A-Za-z0-9_]{4,40}$/.test(telegram)) return err(400, 'bad_telegram', 'يوزر تليجرام مش مظبوط.');
      await putSetting(env, 'contact', { whatsapp: wa, email, telegram });
    }
    if (b && 'promo' in b) {
      const v = b.promo;
      if (v === null || v === '') await env.DB.prepare("DELETE FROM settings WHERE key = 'promo_video'").run();
      else if (typeof v === 'string' && /^(\/m\/[A-Za-z0-9_\-/.]+|https:\/\/[^\s"'<>]+)$/.test(v)) await putSetting(env, 'promo_video', v);
    }
    return json({ ok: true });
  }

  if (p === '/media' && m === 'POST') {
    const kind = url.searchParams.get('kind');
    const tpl = url.searchParams.get('template') || 'clinic';
    if (!/^[a-z0-9-]{2,32}$/.test(tpl)) return err(400, 'bad_template');
    return uploadMedia(c, { siteId: null, userId: u.id, prefix: kind === 'promo' ? 'admin' : `t/${tpl}`, limits: null });
  }

  if (p === '/contact' && m === 'GET') {
    const rows = await env.DB.prepare('SELECT c.*, u.email AS user_email FROM contact_messages c LEFT JOIN users u ON u.id = c.user_id ORDER BY c.created_at DESC LIMIT 500').all();
    return json({ messages: rows.results });
  }
  const cm = /^\/contact\/([A-Za-z0-9_-]{6,32})$/.exec(p);
  if (cm && m === 'PATCH') {
    const b = await readJson<any>(req);
    if (!['new', 'done'].includes(b?.status)) return err(400, 'bad_status');
    await env.DB.prepare('UPDATE contact_messages SET status = ? WHERE id = ?').bind(b.status, cm[1]).run();
    return json({ ok: true });
  }

  if (p === '/bondx-leads' && m === 'GET') {
    const rows = await env.DB.prepare(`SELECT b.*, s.slug FROM bondx_leads b LEFT JOIN sites s ON s.id = b.site_id ORDER BY b.created_at DESC LIMIT 500`).all();
    return json({ leads: rows.results });
  }
  const bm = /^\/bondx-leads\/([A-Za-z0-9_-]{6,32})$/.exec(p);
  if (bm && m === 'PATCH') {
    const b = await readJson<any>(req);
    if (!['new', 'contacted', 'done'].includes(b?.status)) return err(400, 'bad_status');
    await env.DB.prepare('UPDATE bondx_leads SET status = ? WHERE id = ?').bind(b.status, bm[1]).run();
    return json({ ok: true });
  }

  if (p === '/templates' && m === 'GET') {
    const rows = await env.DB.prepare('SELECT * FROM templates ORDER BY sort').all<any>();
    return json({ templates: rows.results.map(t => ({ ...t, video: t.video ? JSON.parse(t.video) : null })) });
  }
  const tm = /^\/templates\/([a-z0-9-]{2,32})$/.exec(p);
  if (tm && m === 'PUT') {
    const b = await readJson<any>(req);
    const row = await env.DB.prepare('SELECT id FROM templates WHERE id = ?').bind(tm[1]).first();
    if (!row) return err(404, 'not_found');
    if (typeof b?.name === 'string' && b.name.trim()) await env.DB.prepare('UPDATE templates SET name = ?, updated_at = ? WHERE id = ?').bind(b.name.trim().slice(0, 80), now(), tm[1]).run();
    if (b && 'active' in b) await env.DB.prepare('UPDATE templates SET active = ?, updated_at = ? WHERE id = ?').bind(b.active ? 1 : 0, now(), tm[1]).run();
    if (b && 'video' in b) {
      let v: any = null;
      if (b.video) {
        try { v = sanitizeConfig({ video: b.video }, { ...DEFAULT_LIMITS, frames: 360 }).video; } catch (e) { return limitErr(e); }
        if (!v || !v.segments.every((s: any) => s.url.startsWith(`/m/t/${tm[1]}/`))) return err(400, 'bad_video');
      }
      await env.DB.prepare('UPDATE templates SET video = ?, updated_at = ? WHERE id = ?').bind(v ? JSON.stringify(v) : null, now(), tm[1]).run();
    }
    return json({ ok: true });
  }

  if (p === '/telegram' || p === '/tg' || p.startsWith('/tg/')) return handleTgAdmin(env, req, url, u, p === '/telegram' && m === 'GET' ? '/tg' : p);

  return err(404, 'not_found');
}
