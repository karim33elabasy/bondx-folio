// Server-side rendering: the site page (config, SEO tags, Dentist JSON-LD), instruction pages and printable QR cards.
import type { Env, SiteRow } from './env';
import { PALETTES } from './defaults';
import { qrSvg } from './qr';
import { LAYOUTS, siteUrl } from './sites';
import { appOrigin, esc, html, scriptJson } from './util';

const BOT_RE = /bot|crawl|spider|slurp|facebookexternalhit|whatsapp|telegram|preview|lighthouse|headless/i;

// ---------- theme (kept in step with public/js/site.js) ----------
function hexToRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function lum(h: string): number {
  const f = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
  const [r, g, b] = hexToRgb(h);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
function mix(a: string, b: string, t: number): string {
  const x = hexToRgb(a), y = hexToRgb(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
export function themeVars(cfg: any): Record<string, string> {
  const p = PALETTES.find(x => x.id === cfg?.look?.palette) || PALETTES[0];
  const bg = p.bg;
  const accent = /^#[0-9a-fA-F]{6}$/.test(cfg?.look?.accent || '') ? cfg.look.accent : p.accent;
  const light = lum(bg) > 0.5;
  const ink = light ? '#1A1020' : '#EEF1FF';
  return {
    '--bg': bg,
    '--panel': mix(bg, ink, light ? 0.05 : 0.07),
    '--ink': ink,
    '--mute': mix(ink, bg, 0.38),
    '--line': light ? 'rgba(26,16,32,.14)' : 'rgba(238,241,255,.14)',
    '--accent': accent,
    '--cyan': mix(accent, ink, 0.35),
    '--on-accent': lum(accent) > 0.45 ? '#0B0E1A' : '#FFFFFF',
  };
}
const cssVars = (v: Record<string, string>) => `:root{${Object.entries(v).map(([k, x]) => `${k}:${x}`).join(';')}}`;

async function templateHtml(env: Env, origin: string, name = 'clinic'): Promise<string> {
  const r = await env.ASSETS.fetch(new Request(`${origin}/t/${name}.html`));
  if (!r.ok) throw new Error('template missing: ' + name);
  return r.text();
}

async function templateVideo(env: Env, id: string): Promise<any> {
  // A layout without its own video borrows the default one.
  const r = await env.DB.prepare("SELECT id, video FROM templates WHERE id IN (?, 'clinic') AND video IS NOT NULL").bind(id).all<{ id: string; video: string }>();
  const t = r.results.find(x => x.id === id) || r.results[0];
  return t?.video ? JSON.parse(t.video) : null;
}

function waNumber(cfg: any): string {
  let n = String(cfg?.clinic?.whatsapp || cfg?.clinic?.phone || '').replace(/[^\d]/g, '');
  // Egyptian local numbers (01xxxxxxxxx) become international for wa.me
  if (/^01\d{9}$/.test(n)) n = '2' + n;
  return n;
}

export interface RenderOpts {
  base: string;        // '' on a site host, '/s/<slug>' on the app host
  mode: 'live' | 'edit';
  url: string;         // canonical URL of the site
  page?: string;       // slug of an extra page
}

export async function renderSite(env: Env, req: Request, site: SiteRow | null, opts: RenderOpts, exec?: ExecutionContext): Promise<Response> {
  const origin = new URL(req.url).origin;
  const cfg = site ? JSON.parse(site.config) : null;
  const tplVideo = await templateVideo(env, cfg?.template || 'clinic');
  let tpl = await templateHtml(env, origin, 'clinic');

  const page = opts.page ? (cfg?.pages || []).find((x: any) => x.slug === opts.page) : null;
  const name = page ? `${page.title} · ${cfg?.clinic?.name || ''}` : cfg?.clinic?.name || 'BondX';
  const desc = cfg ? [cfg.hero?.title, cfg.about?.text].filter(Boolean).join(' ').slice(0, 160) : 'موقع عيادتك بفيديو بالسكرول';
  const logo = cfg?.clinic?.logo ? origin + cfg.clinic.logo : '';
  const vars = themeVars(cfg);

  let head = `<title>${esc(name)}</title>\n<meta name="description" content="${esc(desc)}">\n<meta name="theme-color" content="${vars['--bg']}">\n<style id="theme">${cssVars(vars)}</style>\n`;
  if (opts.mode === 'live' && cfg) {
    head += `<link rel="canonical" href="${esc(opts.url)}">\n<meta property="og:type" content="website">\n<meta property="og:title" content="${esc(name)}">\n<meta property="og:description" content="${esc(desc)}">\n<meta property="og:url" content="${esc(opts.url)}">\n`;
    if (logo) head += `<meta property="og:image" content="${esc(logo)}">\n<link rel="icon" href="${esc(cfg.clinic.logo)}">\n`;
    const ld: any = {
      '@context': 'https://schema.org',
      '@type': 'Dentist',
      name,
      url: opts.url,
      telephone: cfg.clinic.phone || undefined,
      address: cfg.clinic.address ? { '@type': 'PostalAddress', streetAddress: cfg.clinic.address } : undefined,
      image: logo || undefined,
      openingHours: cfg.hours?.text || undefined,
      sameAs: [cfg.clinic.facebook, cfg.clinic.instagram, cfg.clinic.tiktok].filter(Boolean),
    };
    head += `<script type="application/ld+json">${scriptJson(ld)}</script>\n`;
  } else {
    head += '<meta name="robots" content="noindex">\n';
  }
  if (!logo) head += '<link rel="icon" type="image/png" href="/favicon-32.png">\n';

  const boot = {
    mode: opts.mode,
    slug: site?.slug || null,
    base: opts.base,
    url: opts.url,
    config: cfg,
    page: page ? page.slug : null,
    templateVideo: tplVideo,
    palettes: PALETTES,
    wa: waNumber(cfg),
  };
  // A readable fallback for crawlers and no-JS visitors.
  const noscript = cfg
    ? `<noscript><div style="padding:24px"><h1>${esc(name)}</h1><p>${esc(cfg.hero?.title || '')}</p><p>${esc(cfg.clinic.address || '')}</p>${cfg.clinic.phone ? `<p><a href="tel:${esc(cfg.clinic.phone)}">${esc(cfg.clinic.phone)}</a></p>` : ''}</div></noscript>`
    : '';
  let scripts = `<script id="boot" type="application/json">${scriptJson(boot)}</script>\n`;
  scripts += '<script src="/js/player.js?v=2"></script>\n<script src="/js/site.js?v=5"></script>\n';
  if (opts.mode === 'edit') {
    head += '<link rel="stylesheet" href="/css/editor.css?v=11">\n<link rel="stylesheet" href="/css/acct.css?v=4">\n<link rel="stylesheet" href="/css/bo.css?v=1">\n';
    scripts += '<script src="/js/common.js?v=4"></script>\n<script src="/js/idb.js?v=1"></script>\n<script src="/js/encoder.js?v=2"></script>\n<script src="/js/builder.js?v=2"></script>\n<script src="/js/bo.js?v=1"></script>\n<script src="/js/editor.js?v=12"></script>\n';
  }
  tpl = tpl.replace('<!--HEAD-->', head).replace('<!--NOSCRIPT-->', noscript).replace('<!--BOOT-->', scripts);
  const layout = LAYOUTS.includes(cfg?.template) ? cfg.template : 'clinic';
  tpl = tpl.replace('<html lang="ar" dir="rtl">', cfg?.lang === 'en' ? `<html lang="en" dir="ltr" class="tpl-${layout}">` : `<html lang="ar" dir="rtl" class="tpl-${layout}">`);

  if (opts.mode === 'live' && site && exec && !BOT_RE.test(req.headers.get('user-agent') || '') && req.headers.get('purpose') !== 'prefetch') {
    const day = new Date().toISOString().slice(0, 10);
    exec.waitUntil(env.DB.prepare('INSERT INTO visits (site_id, day, n) VALUES (?, ?, 1) ON CONFLICT(site_id, day) DO UPDATE SET n = n + 1').bind(site.id, day).run().then(() => undefined, () => undefined));
  }

  return html(tpl, 200, {
    'cache-control': opts.mode === 'live' ? 'public, max-age=0, must-revalidate' : 'no-store',
    'content-security-policy': "default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob: https:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'self'; connect-src 'self' blob:; frame-src 'self' https://www.google.com https://www.youtube-nocookie.com; worker-src 'self' blob:; base-uri 'none'; form-action 'self'",
  });
}

// ---------- instruction pages and printable cards ----------

function pageShell(cfg: any, title: string, body: string, extraCss = ''): string {
  const vars = themeVars(cfg);
  const lang = cfg?.lang === 'en' ? 'en' : 'ar';
  return `<!DOCTYPE html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(title)}</title><meta name="theme-color" content="${vars['--bg']}">
${cfg?.clinic?.logo ? `<link rel="icon" href="${esc(cfg.clinic.logo)}">` : '<link rel="icon" type="image/png" href="/favicon-32.png">'}
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Alexandria:wght@500;600;700&family=IBM+Plex+Sans+Arabic:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/css/q.css?v=3"><style>${cssVars(vars)}${extraCss}</style></head><body>${body}</body></html>`;
}

const T = (cfg: any, ar: string, en: string) => (cfg?.lang === 'en' ? en : ar);

export function renderInstruction(env: Env, site: SiteRow, id: string, opts: { base: string; url: string }): Response {
  const cfg = JSON.parse(site.config);
  const item = (cfg.instructions?.items || []).find((x: any) => x.id === id);
  if (!item) return notFoundPage(cfg);
  const phone = cfg.clinic.phone;
  const wa = waNumber(cfg);
  const lines = String(item.body || '').split('\n').map((s: string) => s.trim()).filter(Boolean);
  const body = `
<header class="qh"><a href="${esc(opts.base || '/')}" class="brand">${cfg.clinic.logo ? `<img src="${esc(cfg.clinic.logo)}" alt="">` : ''}<span>${esc(cfg.clinic.name)}</span></a></header>
<main class="qm">
  <p class="eyebrow">${T(cfg, 'تعليمات بعد الزيارة', 'After your visit')}</p>
  <h1>${esc(item.title)}</h1>
  <ol class="steps">${lines.map((l: string) => `<li>${esc(l)}</li>`).join('')}</ol>
  <div class="acts">
    ${phone ? `<a class="btn" href="tel:${esc(phone)}">${T(cfg, 'اتصل بالعيادة', 'Call the clinic')}</a>` : ''}
    ${wa ? `<a class="btn wa" href="https://wa.me/${wa}?text=${encodeURIComponent(T(cfg, 'أهلًا، عندي سؤال عن: ', 'Hi, I have a question about: ') + item.title)}" target="_blank" rel="noopener">${T(cfg, 'اسأل على واتساب', 'Ask on WhatsApp')}</a>` : ''}
  </div>
  <p class="fine">${T(cfg, 'التعليمات دي عامة. لو عندك أي حاجة مش طبيعية كلم العيادة على طول.', 'These are general instructions. If anything feels wrong, call the clinic right away.')}</p>
</main>
<footer class="qf"><a href="${esc(opts.base || '/')}">${esc(cfg.clinic.name)}</a> · <a class="made" href="https://bondxtech.com" target="_blank" rel="noopener"><i></i>Made with <b>BondX Folio</b></a></footer>`;
  return html(pageShell(cfg, `${item.title} · ${cfg.clinic.name}`, body), 200, { 'cache-control': 'public, max-age=0, must-revalidate' });
}

export function renderCard(env: Env, site: SiteRow, id: string, opts: { url: string }): Response {
  const cfg = JSON.parse(site.config);
  const item = (cfg.instructions?.items || []).find((x: any) => x.id === id);
  if (!item) return notFoundPage(cfg);
  const link = `${opts.url}/q/${item.id}`;
  const svg = qrSvg(link, { fg: '#000', bg: '#fff', margin: 2 });
  const body = `
<div class="noprint bar"><button class="btn" onclick="print()">${T(cfg, 'اطبع الكارت', 'Print card')}</button></div>
<div class="cards">${Array.from({ length: 4 }, () => `
  <article class="card">
    <div class="ct">${cfg.clinic.logo ? `<img src="${esc(cfg.clinic.logo)}" alt="">` : ''}<b>${esc(cfg.clinic.name)}</b></div>
    <div class="qr">${svg}</div>
    <h2>${esc(item.title)}</h2>
    <p>${T(cfg, 'صوّر الكود بكاميرا موبايلك علشان تشوف التعليمات', 'Scan with your phone camera to read the instructions')}</p>
    ${cfg.clinic.phone ? `<p class="ph">${esc(cfg.clinic.phone)}</p>` : ''}
  </article>`).join('')}
</div>`;
  return html(pageShell(cfg, `${item.title} · QR`, body, `body{background:#f4f4f6;color:#111}`), 200, { 'cache-control': 'no-store' });
}

export function notFoundPage(cfg?: any): Response {
  const body = `<main class="qm nf"><div class="nf-code" aria-hidden="true">404</div><h1>${T(cfg, 'الصفحة دي مش موجودة', 'Page not found')}</h1><p class="fine">${T(cfg, 'يمكن اللينك اتغير أو اتكتب غلط.', 'The link may have changed or been mistyped.')}</p><a class="btn" href="/">${T(cfg, 'ارجع للرئيسية', 'Go home')}</a></main>`;
  return html(pageShell(cfg, '404', body), 404);
}

export function disabledPage(): Response {
  const body = `<main class="qm nf"><div class="nf-code nf-pause" aria-hidden="true">II</div><h1>الموقع ده متوقف مؤقتًا</h1><p class="fine">لو إنت صاحب الموقع، كلّم BondX.</p><a class="btn" href="https://bondxtech.net">BondX</a></main>`;
  return html(pageShell(null, 'متوقف', body), 410);
}

export { siteUrl, appOrigin };
