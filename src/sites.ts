// Site helpers: URLs, limits, usage and config sanitising.
import type { Env, SiteRow } from './env';
import { DEFAULT_LIMITS, INSTRUCTIONS, PALETTES, SECTION_IDS, type Limits } from './defaults';
import { getSetting } from './util';

export function siteMode(env: Env): 'host' | 'path' {
  return env.SITE_MODE === 'host' ? 'host' : 'path';
}

export function siteUrl(env: Env, slug: string, origin?: string): string {
  if (origin && !origin.startsWith('https://' + env.APP_HOST)) return `${origin}/s/${slug}`;
  return siteMode(env) === 'host' ? `https://${slug}.${env.ROOT_DOMAIN}` : `https://${env.APP_HOST}/s/${slug}`;
}

export async function globalLimits(env: Env): Promise<Limits> {
  return { ...DEFAULT_LIMITS, ...(await getSetting<Partial<Limits>>(env, 'limits', {})) };
}

export async function effectiveLimits(env: Env, site: Pick<SiteRow, 'limits'>): Promise<Limits> {
  const g = await globalLimits(env);
  let o: Partial<Limits> = {};
  try { o = site.limits ? JSON.parse(site.limits) : {}; } catch { /* keep defaults */ }
  const out = { ...g };
  for (const k of Object.keys(DEFAULT_LIMITS) as (keyof Limits)[]) {
    if (typeof o[k] === 'number' && o[k]! >= 0) out[k] = o[k]!;
  }
  return out;
}

export async function siteUsage(env: Env, siteId: string): Promise<{ bytes: number; videoBytes: number; videos: number }> {
  const r = await env.DB.prepare(
    "SELECT COALESCE(SUM(size),0) AS bytes, COALESCE(SUM(CASE WHEN kind = 'video' THEN size END),0) AS videoBytes, COUNT(DISTINCT CASE WHEN kind = 'video' THEN grp END) AS videos FROM media WHERE site_id = ?"
  ).bind(siteId).first<{ bytes: number; videoBytes: number; videos: number }>();
  return { bytes: r?.bytes ?? 0, videoBytes: r?.videoBytes ?? 0, videos: r?.videos ?? 0 };
}

export async function getSiteBySlug(env: Env, slug: string): Promise<SiteRow | null> {
  return env.DB.prepare('SELECT * FROM sites WHERE slug = ?').bind(slug).first<SiteRow>();
}

// ---------------- config sanitising ----------------

const str = (v: unknown, max: number): string => (typeof v === 'string' ? v : v == null ? '' : String(v)).slice(0, max);
const num = (v: unknown, lo: number, hi: number, d: number): number => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d;
};
const arr = (v: unknown): any[] => (Array.isArray(v) ? v : []);
const color = (v: unknown): string => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : '');
/** Media references must point at our own /m/ store. */
const mediaUrl = (v: unknown): string => (typeof v === 'string' && /^\/m\/[A-Za-z0-9_\-/.]{8,200}$/.test(v) && !v.includes('..') ? v : '');
const link = (v: unknown): string => {
  const s = str(v, 300).trim();
  return /^https:\/\/[^\s<>"']+$/.test(s) ? s : '';
};
const phone = (v: unknown): string => str(v, 30).replace(/[^\d+]/g, '');

export class LimitError extends Error {
  constructor(public what: string) { super(what); }
}

function sanitizeVideo(v: any, limits: Limits): object | null {
  if (!v || typeof v !== 'object') return null;
  const count = Math.floor(num(v.count, 0, 100000, 0));
  if (count < 2) return null;
  if (count > limits.frames) throw new LimitError('frames');
  // A slideshow made from photos says how many it holds. (Video length is enforced in the browser, so sites
  // published before the limit existed still save.)
  const photos = v.photos == null ? 0 : Math.floor(num(v.photos, 0, 1000, 0));
  if (photos > (limits.photos ?? 12)) throw new LimitError('photos');
  const segments = arr(v.segments).slice(0, 200).map(s => ({
    url: mediaUrl(s?.url),
    from: Math.floor(num(s?.from, 0, count, 0)),
    count: Math.floor(num(s?.count, 1, count, 1)),
  })).filter(s => s.url);
  if (!segments.length) return null;
  return {
    w: Math.floor(num(v.w, 1, 8000, 1280)),
    h: Math.floor(num(v.h, 1, 8000, 720)),
    dur: num(v.dur, 0, 3600, 0),
    count,
    segments,
    poster: mediaUrl(v.poster),
    ...(photos ? { photos } : {}),
  };
}

// ---------- page builder: free sections made of elements ----------

const CUSTOM_ID = /^c[a-z0-9]{4,16}$/;
const PAGE_ID = /^p[a-z0-9]{4,16}$/;
const width = (v: unknown) => (v === 'full' ? 'full' : '');

/** Where a builder button may point. */
function buttonLink(v: unknown): string {
  const s = str(v, 300).trim();
  if (['#booking', '#top', 'wa', 'tel'].includes(s)) return s;
  if (/^page:p[a-z0-9]{4,16}$/.test(s)) return s;
  return link(s);
}

/** A YouTube link (any common form) to its video id. */
export function youtubeId(v: unknown): string {
  const s = str(v, 300).trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  const m = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/.exec(s);
  return m ? m[1] : '';
}

const pick = <T extends string>(v: unknown, opts: readonly T[], d: T): T => (opts.includes(v as T) ? (v as T) : d);
const ALIGN = ['', 'start', 'center', 'end'] as const;

function sanitizeItem(x: any): any | null {
  if (!x || typeof x !== 'object') return null;
  const w = width(x.w);
  const al = pick(x.al, ALIGN, '');
  switch (x.t) {
    case 'heading': return { t: 'heading', text: str(x.text, 200), size: pick(x.size, ['l', 'm', 's'] as const, 'l'), al, w };
    case 'text': return { t: 'text', text: str(x.text, 3000), size: pick(x.size, ['m', 'l', 's'] as const, 'm'), al, w };
    case 'image': return { t: 'image', src: mediaUrl(x.src), caption: str(x.caption, 140), shape: pick(x.shape, ['r', 'sq', 'c'] as const, 'r'), ratio: pick(x.ratio, ['auto', '1', '43', '169'] as const, 'auto'), al, w };
    case 'button': return { t: 'button', text: str(x.text, 40), link: buttonLink(x.link), style: x.style === 'ghost' ? 'ghost' : 'pri', size: pick(x.size, ['m', 'l'] as const, 'm'), blk: x.blk === true, al, w };
    case 'divider': return { t: 'divider', w: 'full' };
    case 'spacer': return { t: 'spacer', h: Math.round(num(x.h, 8, 200, 40)), w: 'full' };
    case 'video': return { t: 'video', yt: youtubeId(x.yt || x.url), w };
    case 'quote': return { t: 'quote', text: str(x.text, 600), name: str(x.name, 80), stars: x.stars !== false, al, w };
    case 'card': return { t: 'card', src: mediaUrl(x.src), title: str(x.title, 100), text: str(x.text, 600), al, w };
  }
  return null;
}

function sanitizeCustom(s: any, limits: Limits): any {
  const items = arr(s.items).map(sanitizeItem).filter(Boolean);
  if (items.length > limits.items) throw new LimitError('items');
  return {
    id: s.id,
    on: s.on !== false,
    kind: 'custom',
    name: str(s.name, 60),
    cols: [1, 2, 3].includes(Number(s.cols)) ? Number(s.cols) : 1,
    bg: ['none', 'panel', 'accent', 'image'].includes(s.bg) ? s.bg : 'none',
    bgImg: mediaUrl(s.bgImg),
    align: s.align === 'center' ? 'center' : 'start',
    items,
  };
}

const isCustom = (s: any) => s?.kind === 'custom' && typeof s.id === 'string' && CUSTOM_ID.test(s.id);

/** Site layouts the renderer knows. Kept in step with src/render.ts and public/js/site.js. */
export const LAYOUTS = ['clinic', 'editorial', 'atelier'];

export function sanitizeConfig(input: any, limits: Limits): any {
  const c = input && typeof input === 'object' ? input : {};
  const lang = c.lang === 'en' ? 'en' : 'ar';
  const clinic = c.clinic || {};
  const look = c.look || {};
  const palette = PALETTES.some(p => p.id === look.palette) ? look.palette : 'midnight';

  const seenSections = new Set<string>();
  const sections = arr(c.sections)
    .filter(s => (SECTION_IDS.includes(s?.id) || isCustom(s)) && !seenSections.has(s.id) && seenSections.add(s.id))
    .map(s => (isCustom(s) ? sanitizeCustom(s, limits) : { id: s.id, on: !!s.on }));
  for (const id of SECTION_IDS) if (!seenSections.has(id)) sections.push({ id, on: false });
  if (sections.filter(s => s.kind === 'custom').length > limits.sections) throw new LimitError('sections');

  // Extra pages: only builder sections, each page has its own short address /p/<slug>.
  const seenPages = new Set<string>(), seenSlugs = new Set<string>();
  const pages = arr(c.pages).filter(p => typeof p?.id === 'string' && PAGE_ID.test(p.id) && !seenPages.has(p.id) && seenPages.add(p.id)).map(p => {
    let slug = str(p.slug, 30).toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'page';
    const base = slug; let n = 2;
    while (seenSlugs.has(slug)) slug = `${base}-${n++}`;
    seenSlugs.add(slug);
    const ps = arr(p.sections).filter(s => isCustom(s) && !seenSections.has(s.id) && seenSections.add(s.id)).map(s => sanitizeCustom(s, limits));
    if (ps.length > limits.sections) throw new LimitError('sections');
    return { id: p.id, slug, title: str(p.title, 60) || slug, on: p.on !== false, sections: ps };
  });
  if (pages.length > limits.pages) throw new LimitError('pages');

  const beforeafter = arr(c.beforeafter).map(x => ({ before: mediaUrl(x?.before), after: mediaUrl(x?.after), title: str(x?.title, 120) }))
    .filter(x => x.before && x.after);
  if (beforeafter.length > limits.beforeafter) throw new LimitError('beforeafter');
  const portfolio = arr(c.portfolio).map(x => ({ src: mediaUrl(x?.src), cat: str(x?.cat, 60) })).filter(x => x.src);
  if (portfolio.length > limits.portfolio) throw new LimitError('portfolio');

  const seenIds = new Set<string>();
  const items = arr(c.instructions?.items).map(x => {
    let id = str(x?.id, 40).toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '') || 'note';
    let n = 2;
    const base = id;
    while (seenIds.has(id)) id = `${base}-${n++}`;
    seenIds.add(id);
    return { id, title: str(x?.title, 120), body: str(x?.body, 4000) };
  }).filter(x => x.title || x.body);
  if (items.length > limits.instructions) throw new LimitError('instructions');

  return {
    v: 1,
    template: LAYOUTS.includes(input?.template) ? input.template : 'clinic',
    lang,
    clinic: {
      name: str(clinic.name, 100).trim(),
      phone: phone(clinic.phone),
      whatsapp: phone(clinic.whatsapp),
      address: str(clinic.address, 200),
      logo: mediaUrl(clinic.logo),
      doctor: str(clinic.doctor, 100),
      email: str(clinic.email, 120),
      facebook: link(clinic.facebook),
      instagram: link(clinic.instagram),
      tiktok: link(clinic.tiktok),
    },
    look: {
      palette,
      accent: color(look.accent),
      speed: num(look.speed, 10, 80, 30),
      smooth: num(look.smooth, 1, 10, 6),
      fit: ['auto', 'fill', 'whole'].includes(look.fit) ? look.fit : 'auto',
      quality: num(look.quality, 60, 360, 240),
    },
    video: sanitizeVideo(c.video, limits),
    captions: arr(c.captions).slice(0, 8).map(s => str(s, 120)).filter(Boolean),
    sections,
    hero: { eyebrow: str(c.hero?.eyebrow, 100), title: str(c.hero?.title, 160), sub: str(c.hero?.sub, 400), cta: str(c.hero?.cta, 40) },
    about: {
      title: str(c.about?.title, 120),
      text: str(c.about?.text, 2000),
      team: arr(c.about?.team).slice(0, 12).map(t => ({ name: str(t?.name, 80), role: str(t?.role, 80), photo: mediaUrl(t?.photo) })),
    },
    services: arr(c.services).slice(0, 30).map(s => ({ name: str(s?.name, 80), desc: str(s?.desc, 200), price: str(s?.price, 60) })),
    beforeafter,
    portfolio,
    testimonials: arr(c.testimonials).slice(0, 20).map(t => ({ text: str(t?.text, 500), name: str(t?.name, 60), meta: str(t?.meta, 60) })),
    faq: arr(c.faq).slice(0, 30).map(f => ({ q: str(f?.q, 200), a: str(f?.a, 1000) })),
    hours: { text: str(c.hours?.text, 300), map: c.hours?.map !== false },
    booking: {
      title: str(c.booking?.title, 160),
      sub: str(c.booking?.sub, 300),
      interests: arr(c.booking?.interests).slice(0, 12).map(s => str(s, 60)).filter(Boolean),
    },
    instructions: { public: !!c.instructions?.public, items },
    pages,
  };
}

/** All /m/ keys a config refers to, so unused media can be cleaned up later. */
export function configMediaKeys(cfg: any): Set<string> {
  const keys = new Set<string>();
  const add = (u: string) => { if (u && u.startsWith('/m/')) keys.add(u.slice(3)); };
  add(cfg?.clinic?.logo);
  for (const t of cfg?.about?.team || []) add(t.photo);
  for (const b of cfg?.beforeafter || []) { add(b.before); add(b.after); }
  for (const p of cfg?.portfolio || []) add(p.src);
  for (const s of cfg?.video?.segments || []) add(s.url);
  const secs = [...(cfg?.sections || []), ...(cfg?.pages || []).flatMap((p: any) => p.sections || [])];
  for (const sec of secs) {
    if (sec?.kind !== 'custom') continue;
    add(sec.bgImg);
    for (const it of sec.items || []) add(it.src);
  }
  if (cfg?.video?.poster) add(cfg.video.poster);
  return keys;
}

export function defaultInstructions(lang: 'ar' | 'en') {
  return INSTRUCTIONS[lang];
}

export const LIMIT_MESSAGES: Record<string, string> = {
  frames: 'الفيديو فيه فريمات أكتر من المسموح.',
  photos: 'عدد الصور أكتر من المسموح.',
  beforeafter: 'وصلت للحد الأقصى لحالات قبل وبعد.',
  portfolio: 'وصلت للحد الأقصى لصور الأعمال.',
  instructions: 'وصلت للحد الأقصى للتعليمات.',
  storage: 'المساحة خلصت.',
  image: 'الصورة كبيرة، صغّرها شوية.',
  videos: 'مسموح بفيديو واحد بس.',
  pages: 'وصلت للحد الأقصى لعدد الصفحات.',
  sections: 'وصلت للحد الأقصى لعدد السكاشن في الصفحة.',
  items: 'وصلت للحد الأقصى لعدد العناصر في السكشن.',
};
